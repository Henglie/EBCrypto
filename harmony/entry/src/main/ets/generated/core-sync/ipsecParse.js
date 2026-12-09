/*
 * ipsecParse.js — IKEv1 / IKEv2 / GM/T 0022-2014 / NAT-T / ESP / AH 报文解析器（cat:'forensic'，单向 run）。
 *
 * 规范依据：
 *   - RFC 2408 (ISAKMP) & RFC 2409 (IKEv1)：28 字节 ISAKMP 头、SA/Proposal/Transform 载荷链与 TV/TLV 属性
 *   - RFC 7296 (IKEv2)：IKE_SA_INIT / IKE_AUTH / CREATE_CHILD_SA / INFORMATIONAL 与载荷链（SA/KE/IDi/IDr/CERT/AUTH/Ni/Nr/N/D/V/TSi/TSr/SK）
 *   - GM/T 0022-2014《IPSec VPN 密码应用规范》：SM1 / SM4 / SM2 / SM3 / HMAC-SM3 算法与变换标识
 *   - RFC 3948 (NAT-T UDP 4500 Non-ESP Marker 0x00000000 与 UDP 封装 ESP)
 *   - RFC 4303 (ESP, IP 协议号 50) & RFC 4302 (AH, IP 协议号 51)
 *
 * 纯前端零 UI/DOM/网络依赖，可 Node / Worker 直跑。
 */
import { register } from "./registry.js";
import { bytesToHex, hexToBytes, b64ToBytes, decodeUtf8Lossy } from "./bytesIo.js";
import { detectFormat, parseContainer, dissectPacket, dissectIPv4, dissectIPv6, dissectUDP } from "./pcapParse.js";

// ============================================================
// 错误类型
// ============================================================
export class IpsecParseError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = "IpsecParseError";
    this.code = code;
    this.detail = detail;
  }
}

function fail(code, message, detail) {
  throw new IpsecParseError(code, message, detail);
}

// ============================================================
// 协议常量与词典
// ============================================================
const IKE_EXCHANGE_TYPES = Object.freeze({
  0: "NONE",
  1: "Base (IKEv1)",
  2: "Identity Protection / Main Mode (IKEv1)",
  3: "Authentication Only (IKEv1)",
  4: "Aggressive Mode (IKEv1)",
  5: "Informational (IKEv1)",
  32: "Quick Mode (IKEv1)",
  33: "New Group Mode (IKEv1)",
  34: "IKE_SA_INIT (IKEv2)",
  35: "IKE_AUTH (IKEv2)",
  36: "CREATE_CHILD_SA (IKEv2)",
  37: "INFORMATIONAL (IKEv2)",
});

const PAYLOAD_TYPES = Object.freeze({
  0: "NONE",
  1: "SA (IKEv1)",
  2: "Proposal (IKEv1)",
  3: "Transform (IKEv1)",
  4: "KE (IKEv1)",
  5: "ID (IKEv1)",
  6: "CERT (IKEv1)",
  7: "CERTREQ (IKEv1)",
  8: "HASH (IKEv1)",
  9: "SIG (IKEv1)",
  10: "NONCE (IKEv1)",
  11: "N / Notify (IKEv1)",
  12: "D / Delete (IKEv1)",
  13: "VID / Vendor ID (IKEv1)",
  20: "NAT-D (RFC 3947)",
  21: "NAT-OA (RFC 3947)",
  33: "SA (IKEv2)",
  34: "KE (IKEv2)",
  35: "IDi (IKEv2)",
  36: "IDr (IKEv2)",
  37: "CERT (IKEv2)",
  38: "CERTREQ (IKEv2)",
  39: "AUTH (IKEv2)",
  40: "Ni/Nr / Nonce (IKEv2)",
  41: "N / Notify (IKEv2)",
  42: "D / Delete (IKEv2)",
  43: "V / Vendor ID (IKEv2)",
  44: "TSi (IKEv2)",
  45: "TSr (IKEv2)",
  46: "SK / Encrypted & Authenticated (IKEv2)",
  47: "CP / Configuration (IKEv2)",
  48: "EAP (IKEv2)",
  53: "SKF / Encrypted Fragment (IKEv2)",
});

const PROTO_IDS = Object.freeze({
  1: "ISAKMP / IKE",
  2: "AH",
  3: "ESP",
  4: "IPCOMP",
});

const IKEV2_TRANS_TYPES = Object.freeze({
  1: "ENCR",
  2: "PRF",
  3: "INTEG",
  4: "DH",
  5: "ESN",
});

const IKEV2_ENCR_IDS = Object.freeze({
  1: "ENCR_DES_IV64",
  2: "ENCR_DES",
  3: "ENCR_3DES",
  11: "ENCR_NULL",
  12: "ENCR_AES_CBC",
  13: "ENCR_AES_CTR",
  14: "ENCR_AES_CCM_8",
  15: "ENCR_AES_CCM_12",
  16: "ENCR_AES_CCM_16",
  18: "ENCR_AES_GCM_8",
  19: "ENCR_AES_GCM_12",
  20: "ENCR_AES_GCM_16",
  23: "ENCR_CAMELLIA_CBC",
  28: "ENCR_CHACHA20_POLY1305",
  128: "ENCR_SM1_CBC (GM/T 0022-2014)",
  129: "ENCR_SM4_CBC (GM/T 0022-2014)",
  1024: "ENCR_SM1_CBC (GM/T 0022-2014)",
  1025: "ENCR_SM4_CBC (GM/T 0022-2014)",
  1026: "ENCR_SM4_GCM (GM/T 0022-2014)",
});

const IKEV2_PRF_IDS = Object.freeze({
  1: "PRF_HMAC_MD5",
  2: "PRF_HMAC_SHA1",
  4: "PRF_AES128_XCBC",
  5: "PRF_HMAC_SHA2_256",
  6: "PRF_HMAC_SHA2_384",
  7: "PRF_HMAC_SHA2_512",
  8: "PRF_AES128_CMAC",
  128: "PRF_HMAC_SM3 (GM/T 0022-2014)",
  1024: "PRF_HMAC_SM3 (GM/T 0022-2014)",
});

const IKEV2_INTEG_IDS = Object.freeze({
  0: "NONE",
  1: "AUTH_HMAC_MD5_96",
  2: "AUTH_HMAC_SHA1_96",
  5: "AUTH_AES_XCBC_96",
  12: "AUTH_HMAC_SHA2_256_128",
  13: "AUTH_HMAC_SHA2_384_192",
  14: "AUTH_HMAC_SHA2_512_256",
  128: "AUTH_HMAC_SM3 (GM/T 0022-2014)",
  1024: "AUTH_HMAC_SM3 (GM/T 0022-2014)",
});

const DH_GROUPS = Object.freeze({
  0: "NONE",
  1: "MODP-768",
  2: "MODP-1024",
  5: "MODP-1536",
  14: "MODP-2048",
  15: "MODP-3072",
  16: "MODP-4096",
  17: "MODP-6144",
  18: "MODP-8192",
  19: "ECP-256",
  20: "ECP-384",
  21: "ECP-521",
  31: "Curve25519",
  32: "Curve448",
  128: "SM2-256 ECC (GM/T 0022-2014)",
  1024: "SM2-256 ECC (GM/T 0022-2014)",
});

const IKEV1_ISAKMP_ENCR = Object.freeze({
  1: "DES-CBC",
  2: "IDEA-CBC",
  3: "Blowfish-CBC",
  4: "RC5-R16-B64-CBC",
  5: "3DES-CBC",
  6: "CAST-CBC",
  7: "AES-CBC",
  8: "Camellia-CBC",
  128: "SM1-CBC (GM/T 0022-2014)",
  129: "SM4-CBC (GM/T 0022-2014)",
  130: "ZUC (GM/T 0022-2014)",
});

const IKEV1_ISAKMP_HASH = Object.freeze({
  1: "MD5",
  2: "SHA-1",
  3: "Tiger",
  4: "SHA2-256",
  5: "SHA2-384",
  6: "SHA2-512",
  20: "SM3 (GM/T 0022-2014)",
  128: "SM3 (GM/T 0022-2014)",
});

const IKEV1_ISAKMP_AUTH = Object.freeze({
  1: "Pre-shared Key",
  2: "DSS Signatures",
  3: "RSA Signatures",
  4: "Encryption with RSA",
  5: "Revised Encryption with RSA",
  128: "SM2 Signature (GM/T 0022-2014)",
  129: "SM2 Encryption (GM/T 0022-2014)",
  65001: "XAUTH Pre-shared Key",
});

const IKEV1_ESP_TRANS = Object.freeze({
  2: "ESP_DES",
  3: "ESP_3DES",
  11: "ESP_NULL",
  12: "ESP_AES_CBC",
  13: "ESP_AES_CTR",
  20: "ESP_AES_GCM_16",
  128: "ESP_SM1_CBC (GM/T 0022-2014)",
  129: "ESP_SM4_CBC (GM/T 0022-2014)",
});

const IKEV1_AH_TRANS = Object.freeze({
  2: "AH_MD5",
  3: "AH_SHA",
  5: "AH_SHA256",
  6: "AH_SHA384",
  7: "AH_SHA512",
  128: "AH_HMAC_SM3 (GM/T 0022-2014)",
});

const IKEV1_IPSEC_AUTH_ATTR = Object.freeze({
  1: "HMAC-MD5",
  2: "HMAC-SHA1",
  5: "HMAC-SHA2-256",
  6: "HMAC-SHA2-384",
  7: "HMAC-SHA2-512",
  128: "HMAC-SM3 (GM/T 0022-2014)",
});

const ID_TYPES = Object.freeze({
  1: "ID_IPV4_ADDR",
  2: "ID_FQDN",
  3: "ID_RFC822_ADDR",
  5: "ID_IPV6_ADDR",
  9: "ID_DER_ASN1_DN",
  10: "ID_DER_ASN1_GN",
  11: "ID_KEY_ID",
});

const CERT_ENCODINGS = Object.freeze({
  1: "PKCS #7 wrapped X.509",
  2: "PGP Certificate",
  3: "DNS Signed Key",
  4: "X.509 Certificate - Signature",
  6: "Kerberos Token",
  7: "Certificate Revocation List (CRL)",
  8: "Authority Revocation List (ARL)",
  9: "SPKI Certificate",
  10: "X.509 Certificate - Attribute",
  11: "Raw RSA Key",
  12: "Hash and URL of X.509 certificate",
  13: "Hash and URL of X.509 bundle",
});

const AUTH_METHODS = Object.freeze({
  1: "RSA Digital Signature",
  2: "Shared Key Message Integrity Code",
  3: "DSS Digital Signature",
  9: "ECDSA SHA-256 on P-256",
  10: "ECDSA SHA-384 on P-384",
  11: "ECDSA SHA-512 on P-521",
  14: "Digital Signature (RFC 7427)",
  128: "SM2 Digital Signature (GM/T 0022-2014)",
});

const NOTIFY_TYPES = Object.freeze({
  1: "UNSUPPORTED_CRITICAL_PAYLOAD",
  4: "INVALID_IKE_SPI",
  5: "INVALID_MAJOR_VERSION",
  7: "INVALID_SYNTAX",
  9: "INVALID_MESSAGE_ID",
  11: "INVALID_SPI",
  14: "NO_PROPOSAL_CHOSEN",
  17: "INVALID_KE_PAYLOAD",
  24: "AUTHENTICATION_FAILED",
  34: "SINGLE_PAIR_REQUIRED",
  35: "NO_ADDITIONAL_SAS",
  36: "INTERNAL_ADDRESS_FAILURE",
  37: "FAILED_CP_REQUIRED",
  38: "TS_UNACCEPTABLE",
  39: "INVALID_SELECTORS",
  43: "TEMPORARY_FAILURE",
  44: "CHILD_SA_NOT_FOUND",
  16384: "INITIAL_CONTACT",
  16385: "SET_WINDOW_SIZE",
  16386: "ADDITIONAL_TS_POSSIBLE",
  16387: "IPCOMP_SUPPORTED",
  16388: "NAT_DETECTION_SOURCE_IP",
  16389: "NAT_DETECTION_DESTINATION_IP",
  16390: "COOKIE",
  16391: "USE_TRANSPORT_MODE",
  16392: "HTTP_CERT_LOOKUP_SUPPORTED",
  16393: "REKEY_SA",
  16394: "ESP_TFC_PADDING_NOT_SUPPORTED",
  16395: "NON_FIRST_FRAGMENTS_ALSO",
  16404: "SIGNATURE_HASH_ALGORITHMS (RFC 7427)",
  16430: "IKEV2_FRAGMENTATION_SUPPORTED (RFC 7383)",
  24578: "RESPONDER_LIFETIME (IKEv1)",
  36136: "R_U_THERE (DPD RFC 3706)",
  36137: "R_U_THERE_ACK (DPD RFC 3706)",
});

const KNOWN_VIDS = Object.freeze({
  "4a131c81070358455c5728f20e95452f": "RFC 3947 NAT-T",
  "90cb80913ebb696e086381b5ec427b1f": "draft-ietf-ipsec-nat-t-ike-02",
  "4485152d18b6bbcd0be8a8469579ddcc": "draft-ietf-ipsec-nat-t-ike-00",
  "afcad71368a1f1c96b8696fc77570100": "RFC 3706 Dead Peer Detection (DPD v1.0)",
  "4048b7d56ebce88525e7de7f00d6c2d3": "IKEv2 Fragmentation",
});

// ============================================================
// 基础读取辅助
// ============================================================
function u16be(b, i) { return ((b[i] << 8) | b[i + 1]) >>> 0; }
function u32be(b, i) { return (((b[i] * 0x1000000) >>> 0) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0; }
function hex2(n) { return (n & 0xFF).toString(16).toUpperCase().padStart(2, "0"); }
function fmtIPv4(b, i) { return `${b[i]}.${b[i + 1]}.${b[i + 2]}.${b[i + 3]}`; }

function asciiPreview(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    out += (b >= 0x20 && b <= 0x7E) ? String.fromCharCode(b) : ".";
  }
  return out;
}

function normalizeBytesArg(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) {
    const out = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) out[i] = input[i] & 0xFF;
    return out;
  }
  return null;
}

function decodeTextToBytes(raw, enc = "auto") {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) fail("IPSEC_EMPTY_INPUT", "空输入：请输入 IKE / ESP / AH 十六进制或 PCAP/PCAPNG 文件");
  const mode = String(enc || "auto").toLowerCase();
  const hexClean = s.replace(/(?:0x|\\x)/gi, " ").replace(/[\s:,\-]+/g, "");
  if (mode === "hex") {
    if (!/^[0-9a-fA-F]+$/.test(hexClean) || hexClean.length % 2 !== 0) {
      fail("IPSEC_INVALID_HEX", "输入不是合法偶数长度十六进制串");
    }
    return hexToBytes(hexClean);
  }
  if (mode === "base64") {
    try { return b64ToBytes(s); } catch (e) { fail("IPSEC_INVALID_BASE64", `输入不是合法 Base64: ${e.message}`); }
  }
  if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length >= 2) {
    if (hexClean.length % 2 !== 0) fail("IPSEC_ODD_HEX", `十六进制长度必须为偶数（当前 ${hexClean.length}）`);
    return hexToBytes(hexClean);
  }
  const compact = s.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/=_-]+$/.test(compact) && compact.length >= 8 && compact.length % 4 === 0) {
    try { return b64ToBytes(compact); } catch { /* fall through */ }
  }
  fail("IPSEC_INVALID_INPUT", "输入既不是合法 Hex 也不是合法 Base64 / 二进制字节");
}

// ============================================================
// TV/TLV 属性解析 (RFC 2408 §3.3 / RFC 7296 §3.3.5)
// ============================================================
function parseAttributes(buf, context, protoId) {
  const attrs = [];
  let pos = 0;
  while (pos < buf.length) {
    if (pos + 4 > buf.length) {
      fail("IPSEC_ATTR_TRUNCATED", "SA Transform 属性长度不足 4 字节");
    }
    const afType = u16be(buf, pos);
    const isTv = (afType & 0x8000) !== 0;
    const type = afType & 0x7FFF;
    let valInt = null;
    let valBytes;
    if (isTv) {
      valInt = u16be(buf, pos + 2);
      valBytes = buf.subarray(pos + 2, pos + 4);
      pos += 4;
    } else {
      const len = u16be(buf, pos + 2);
      if (pos + 4 + len > buf.length) {
        fail("IPSEC_ATTR_TRUNCATED", `TLV 属性 len=${len} 越界`);
      }
      valBytes = buf.subarray(pos + 4, pos + 4 + len);
      if (len <= 4) {
        valInt = 0;
        for (let i = 0; i < len; i++) valInt = valInt * 256 + valBytes[i];
      }
      pos += 4 + len;
    }

    let name = `Attr(${type})`;
    let valueDesc = valInt !== null ? String(valInt) : bytesToHex(valBytes, { upper: true });

    if (context === "ikev2") {
      if (type === 14) { name = "Key Length"; valueDesc = `${valInt} bits`; }
    } else if (protoId === 1) {
      // IKEv1 ISAKMP Phase 1
      if (type === 1) { name = "Encryption"; valueDesc = IKEV1_ISAKMP_ENCR[valInt] || `Encr(${valInt})`; }
      else if (type === 2) { name = "Hash"; valueDesc = IKEV1_ISAKMP_HASH[valInt] || `Hash(${valInt})`; }
      else if (type === 3) { name = "Auth Method"; valueDesc = IKEV1_ISAKMP_AUTH[valInt] || `Auth(${valInt})`; }
      else if (type === 4) { name = "Group"; valueDesc = DH_GROUPS[valInt] || `Group(${valInt})`; }
      else if (type === 5) { name = "Group Type"; valueDesc = ({ 1: "MODP", 2: "ECP", 3: "EC2N" }[valInt] || String(valInt)); }
      else if (type === 11) { name = "Life Type"; valueDesc = valInt === 1 ? "Seconds" : valInt === 2 ? "Kilobytes" : String(valInt); }
      else if (type === 12) { name = "Life Duration"; valueDesc = `${valInt}`; }
      else if (type === 14) { name = "Key Length"; valueDesc = `${valInt} bits`; }
    } else {
      // IKEv1 IPsec Phase 2 (ESP / AH)
      if (type === 1) { name = "SA Life Type"; valueDesc = valInt === 1 ? "Seconds" : valInt === 2 ? "Kilobytes" : String(valInt); }
      else if (type === 2) { name = "SA Life Duration"; valueDesc = `${valInt}`; }
      else if (type === 3) { name = "Group"; valueDesc = DH_GROUPS[valInt] || `Group(${valInt})`; }
      else if (type === 4) {
        name = "Encapsulation Mode";
        valueDesc = ({ 1: "Tunnel", 2: "Transport", 3: "UDP-Encapsulated Tunnel", 4: "UDP-Encapsulated Transport" }[valInt] || String(valInt));
      } else if (type === 5) {
        name = "Auth Algorithm";
        valueDesc = IKEV1_IPSEC_AUTH_ATTR[valInt] || `AuthAlg(${valInt})`;
      } else if (type === 6) {
        name = "Key Length";
        valueDesc = `${valInt} bits`;
      }
    }
    attrs.push({ type, name, format: isTv ? "TV" : "TLV", value: valInt, valueDesc });
  }
  return attrs;
}

// ============================================================
// SA Payload 解析 (IKEv1 vs IKEv2)
// ============================================================
function parseIkev1SaBody(body) {
  if (body.length < 8) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 SA 载荷不足 8 字节 (DOI+Situation)");
  const doi = u32be(body, 0);
  const situation = u32be(body, 4);
  const proposals = [];
  let pos = 8;
  while (pos < body.length) {
    if (pos + 8 > body.length) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 Proposal 载荷头被截断");
    const nextProp = body[pos];
    const propLen = u16be(body, pos + 2);
    if (propLen < 8 || pos + propLen > body.length) {
      fail("IPSEC_PAYLOAD_LENGTH_INVALID", `IKEv1 Proposal 长度 ${propLen} 非法或越界`);
    }
    const proposalNum = body[pos + 4];
    const protocolId = body[pos + 5];
    const spiSize = body[pos + 6];
    const numTransforms = body[pos + 7];
    if (8 + spiSize > propLen) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 Proposal SPI 越界");
    const spi = bytesToHex(body.subarray(pos + 8, pos + 8 + spiSize));

    const transforms = [];
    let tPos = pos + 8 + spiSize;
    const propEnd = pos + propLen;
    while (tPos < propEnd) {
      if (tPos + 8 > propEnd) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 Transform 载荷头被截断");
      const nextTrans = body[tPos];
      const transLen = u16be(body, tPos + 2);
      if (transLen < 8 || tPos + transLen > propEnd) {
        fail("IPSEC_PAYLOAD_LENGTH_INVALID", `IKEv1 Transform 长度 ${transLen} 非法或越界`);
      }
      const transNum = body[tPos + 4];
      const transId = body[tPos + 5];
      let transName = `Transform(${transId})`;
      if (protocolId === 1) transName = transId === 1 ? "KEY_IKE" : `ISAKMP(${transId})`;
      else if (protocolId === 2) transName = IKEV1_AH_TRANS[transId] || `AH(${transId})`;
      else if (protocolId === 3) transName = IKEV1_ESP_TRANS[transId] || `ESP(${transId})`;

      const attrs = parseAttributes(body.subarray(tPos + 8, tPos + transLen), "ikev1", protocolId);
      transforms.push({ transformNum: transNum, transformId: transId, transformName: transName, attributes: attrs });
      tPos += transLen;
      if (nextTrans === 0) break;
    }

    proposals.push({
      proposalNum,
      protocolId,
      protocolName: PROTO_IDS[protocolId] || `proto(${protocolId})`,
      spiSize,
      spi,
      numTransforms,
      transforms,
    });
    pos += propLen;
    if (nextProp === 0) break;
  }
  return { doi, doiName: doi === 1 ? "IPSEC (RFC 2407)" : `DOI(${doi})`, situation, proposals };
}

function parseIkev2SaBody(body) {
  const proposals = [];
  let pos = 0;
  while (pos < body.length) {
    if (pos + 8 > body.length) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 Proposal 子结构头不足 8 字节");
    const lastSubstruc = body[pos];
    const propLen = u16be(body, pos + 2);
    if (propLen < 8 || pos + propLen > body.length) {
      fail("IPSEC_PAYLOAD_LENGTH_INVALID", `IKEv2 Proposal 长度 ${propLen} 非法或越界`);
    }
    const proposalNum = body[pos + 4];
    const protocolId = body[pos + 5];
    const spiSize = body[pos + 6];
    const numTransforms = body[pos + 7];
    if (8 + spiSize > propLen) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 Proposal SPI 越界");
    const spi = bytesToHex(body.subarray(pos + 8, pos + 8 + spiSize));

    const transforms = [];
    let tPos = pos + 8 + spiSize;
    const propEnd = pos + propLen;
    for (let ti = 0; ti < numTransforms && tPos < propEnd; ti++) {
      if (tPos + 8 > propEnd) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 Transform 子结构头不足 8 字节");
      const tLast = body[tPos];
      const tLen = u16be(body, tPos + 2);
      if (tLen < 8 || tPos + tLen > propEnd) {
        fail("IPSEC_PAYLOAD_LENGTH_INVALID", `IKEv2 Transform 长度 ${tLen} 非法或越界`);
      }
      const transType = body[tPos + 4];
      const transId = u16be(body, tPos + 6);
      let transName = `ID(${transId})`;
      if (transType === 1) transName = IKEV2_ENCR_IDS[transId] || `ENCR(${transId})`;
      else if (transType === 2) transName = IKEV2_PRF_IDS[transId] || `PRF(${transId})`;
      else if (transType === 3) transName = IKEV2_INTEG_IDS[transId] || `INTEG(${transId})`;
      else if (transType === 4) transName = DH_GROUPS[transId] || `DH(${transId})`;
      else if (transType === 5) transName = transId === 1 ? "ESN" : "No ESN";

      const attrs = parseAttributes(body.subarray(tPos + 8, tPos + tLen), "ikev2", protocolId);
      transforms.push({
        transformType: transType,
        transformTypeName: IKEV2_TRANS_TYPES[transType] || `Type(${transType})`,
        transformId: transId,
        transformName: transName,
        attributes: attrs,
      });
      tPos += tLen;
      if (tLast === 0) break;
    }

    proposals.push({
      proposalNum,
      protocolId,
      protocolName: PROTO_IDS[protocolId] || `proto(${protocolId})`,
      spiSize,
      spi,
      numTransforms,
      transforms,
    });
    pos += propLen;
    if (lastSubstruc === 0) break;
  }
  return { proposals };
}

// ============================================================
// 单 Payload 解析
// ============================================================
function decodePayloadDetail(type, body, majorVersion) {
  if (type === 1) return parseIkev1SaBody(body);
  if (type === 33) return parseIkev2SaBody(body);

  if (type === 4 || type === 34) {
    // KE
    if (type === 34) {
      if (body.length < 4) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 KE 载荷不足 4 字节");
      const dhGroup = u16be(body, 0);
      const keData = body.subarray(4);
      return {
        dhGroup,
        dhGroupName: DH_GROUPS[dhGroup] || `Group(${dhGroup})`,
        keyDataLength: keData.length,
        keyDataHex: bytesToHex(keData),
      };
    }
    return { keyDataLength: body.length, keyDataHex: bytesToHex(body) };
  }

  if (type === 5 || type === 35 || type === 36) {
    // ID / IDi / IDr
    if (body.length < 4) fail("IPSEC_PAYLOAD_TRUNCATED", "ID 载荷不足 4 字节");
    const idType = body[0];
    const idData = body.subarray(4);
    let value;
    if (idType === 1 && idData.length === 4) value = fmtIPv4(idData, 0);
    else if (idType === 2 || idType === 3) value = decodeUtf8Lossy(idData);
    else value = bytesToHex(idData);
    return { idType, idTypeName: ID_TYPES[idType] || `Type(${idType})`, value, hex: bytesToHex(idData) };
  }

  if (type === 6 || type === 37 || type === 7 || type === 38) {
    // CERT / CERTREQ
    if (body.length < 1) fail("IPSEC_PAYLOAD_TRUNCATED", "CERT/CERTREQ 载荷为空");
    const encoding = body[0];
    const data = body.subarray(1);
    return {
      certEncoding: encoding,
      certEncodingName: CERT_ENCODINGS[encoding] || `Encoding(${encoding})`,
      dataLength: data.length,
      dataPreviewHex: bytesToHex(data.subarray(0, 32)),
    };
  }

  if (type === 39) {
    // IKEv2 AUTH
    if (body.length < 4) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 AUTH 载荷不足 4 字节");
    const authMethod = body[0];
    const authData = body.subarray(4);
    return {
      authMethod,
      authMethodName: AUTH_METHODS[authMethod] || `Method(${authMethod})`,
      authDataLength: authData.length,
      authDataHex: bytesToHex(authData),
    };
  }

  if (type === 10 || type === 40) {
    return { nonceLength: body.length, nonceHex: bytesToHex(body) };
  }

  if (type === 11 || type === 41) {
    // Notify
    if (majorVersion === 1) {
      if (body.length < 8) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 Notify 载荷不足 8 字节");
      const doi = u32be(body, 0);
      const protocolId = body[4];
      const spiSize = body[5];
      const notifyType = u16be(body, 6);
      if (8 + spiSize > body.length) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 Notify SPI 越界");
      return {
        doi,
        protocolId,
        protocolName: PROTO_IDS[protocolId] || `proto(${protocolId})`,
        spi: bytesToHex(body.subarray(8, 8 + spiSize)),
        notifyType,
        notifyName: NOTIFY_TYPES[notifyType] || `Notify(${notifyType})`,
        notifyDataHex: bytesToHex(body.subarray(8 + spiSize)),
      };
    }
    if (body.length < 4) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 Notify 载荷不足 4 字节");
    const protocolId = body[0];
    const spiSize = body[1];
    const notifyType = u16be(body, 2);
    if (4 + spiSize > body.length) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 Notify SPI 越界");
    return {
      protocolId,
      protocolName: PROTO_IDS[protocolId] || `proto(${protocolId})`,
      spi: bytesToHex(body.subarray(4, 4 + spiSize)),
      notifyType,
      notifyName: NOTIFY_TYPES[notifyType] || `Notify(${notifyType})`,
      notifyDataHex: bytesToHex(body.subarray(4 + spiSize)),
    };
  }

  if (type === 12 || type === 42) {
    // Delete
    if (majorVersion === 1) {
      if (body.length < 8) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv1 Delete 载荷不足 8 字节");
      const doi = u32be(body, 0);
      const protocolId = body[4];
      const spiSize = body[5];
      const numSpis = u16be(body, 6);
      const spis = [];
      let p = 8;
      for (let i = 0; i < numSpis && p + spiSize <= body.length; i++, p += spiSize) {
        spis.push(bytesToHex(body.subarray(p, p + spiSize)));
      }
      return { doi, protocolId, spiSize, numSpis, spis };
    }
    if (body.length < 4) fail("IPSEC_PAYLOAD_TRUNCATED", "IKEv2 Delete 载荷不足 4 字节");
    const protocolId = body[0];
    const spiSize = body[1];
    const numSpis = u16be(body, 2);
    const spis = [];
    let p = 4;
    for (let i = 0; i < numSpis && p + spiSize <= body.length; i++, p += spiSize) {
      spis.push(bytesToHex(body.subarray(p, p + spiSize)));
    }
    return { protocolId, protocolName: PROTO_IDS[protocolId] || `proto(${protocolId})`, spiSize, numSpis, spis };
  }

  if (type === 13 || type === 43) {
    const vidHex = bytesToHex(body);
    return {
      vendorIdHex: vidHex,
      vendorName: KNOWN_VIDS[vidHex] || null,
      ascii: asciiPreview(body),
    };
  }

  if (type === 44 || type === 45) {
    // TSi / TSr
    if (body.length < 4) fail("IPSEC_PAYLOAD_TRUNCATED", "Traffic Selector 载荷不足 4 字节");
    const numTs = body[0];
    const selectors = [];
    let p = 4;
    for (let i = 0; i < numTs && p + 8 <= body.length; i++) {
      const tsType = body[p];
      const ipProto = body[p + 1];
      const selLen = u16be(body, p + 2);
      if (selLen < 8 || p + selLen > body.length) fail("IPSEC_PAYLOAD_LENGTH_INVALID", `TS selector len=${selLen} 非法`);
      const startPort = u16be(body, p + 4);
      const endPort = u16be(body, p + 6);
      let startAddr = "";
      let endAddr = "";
      if (tsType === 7 && selLen >= 16) {
        startAddr = fmtIPv4(body, p + 8);
        endAddr = fmtIPv4(body, p + 12);
      } else {
        startAddr = bytesToHex(body.subarray(p + 8, p + selLen));
      }
      selectors.push({ tsType, ipProto, startPort, endPort, startAddr, endAddr });
      p += selLen;
    }
    return { numTs, selectors };
  }

  if (type === 46 || type === 53) {
    return {
      encryptedLength: body.length,
      note: "Encrypted and Authenticated payload (SK); requires SK_e / SK_a session keys to decrypt",
      previewHex: bytesToHex(body.subarray(0, 32)),
    };
  }

  return { length: body.length, hex: bytesToHex(body) };
}

// ============================================================
// IKE / ESP / AH 报文解析函数
// ============================================================
export function parseIkeMessage(bytes, extraMeta = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (u8.length < 28) {
    fail("IPSEC_TRUNCATED", `IKE 报文不足 28 字节固定头（当前 ${u8.length} 字节）`);
  }
  const initiatorSpi = bytesToHex(u8.subarray(0, 8));
  const responderSpi = bytesToHex(u8.subarray(8, 16));
  const nextPayload = u8[16];
  const versionByte = u8[17];
  const majorVersion = (versionByte >> 4) & 0x0F;
  const minorVersion = versionByte & 0x0F;
  if (majorVersion !== 1 && majorVersion !== 2) {
    fail("IPSEC_INVALID_VERSION", `不支持的 IKE 主版本号: ${majorVersion}.${minorVersion} (byte=0x${hex2(versionByte)})`);
  }
  const exchangeType = u8[18];
  const flagsByte = u8[19];
  const messageId = u32be(u8, 20);
  const declaredLength = u32be(u8, 24);
  if (declaredLength < 28 || declaredLength > u8.length) {
    fail("IPSEC_LENGTH_MISMATCH", `IKE 头部 Length=${declaredLength} 字节，但可用数据为 ${u8.length} 字节`);
  }

  const flags = majorVersion === 1
    ? {
        encryption: (flagsByte & 0x01) !== 0,
        commit: (flagsByte & 0x02) !== 0,
        authOnly: (flagsByte & 0x04) !== 0,
      }
    : {
        initiator: (flagsByte & 0x08) !== 0,
        version: (flagsByte & 0x10) !== 0,
        response: (flagsByte & 0x20) !== 0,
      };

  const payloads = [];
  let encryptedBody = false;
  if (majorVersion === 1 && flags.encryption) {
    encryptedBody = true;
    payloads.push({
      type: nextPayload,
      typeName: PAYLOAD_TYPES[nextPayload] || `Payload(${nextPayload})`,
      encrypted: true,
      length: declaredLength - 28,
      detail: { note: "IKEv1 Encryption flag set; payload chain encrypted after 28B ISAKMP header" },
    });
  } else {
    let curType = nextPayload;
    let pos = 28;
    let guard = 0;
    while (curType !== 0) {
      if (++guard > 128) fail("IPSEC_PAYLOAD_LOOP", "IKE 载荷链超过 128 跳");
      if (pos + 4 > declaredLength) {
        fail("IPSEC_PAYLOAD_TRUNCATED", `偏移 ${pos} 处载荷头不足 4 字节 (declaredLength=${declaredLength})`);
      }
      const next = u8[pos];
      const critByte = u8[pos + 1];
      const payloadLen = u16be(u8, pos + 2);
      if (payloadLen < 4 || pos + payloadLen > declaredLength) {
        fail("IPSEC_PAYLOAD_LENGTH_INVALID", `载荷 ${PAYLOAD_TYPES[curType] || curType} 长度 ${payloadLen} 非法或超出报文边界 (${declaredLength})`);
      }
      const body = u8.subarray(pos + 4, pos + payloadLen);
      const detail = decodePayloadDetail(curType, body, majorVersion);
      payloads.push({
        type: curType,
        typeName: PAYLOAD_TYPES[curType] || `Payload(${curType})`,
        critical: majorVersion === 2 ? (critByte & 0x80) !== 0 : false,
        length: payloadLen,
        nextPayload: next,
        detail,
      });
      pos += payloadLen;
      curType = next;
    }
  }

  return {
    protocol: majorVersion === 1 ? "IKEv1" : "IKEv2",
    version: `${majorVersion}.${minorVersion}`,
    initiatorSpi,
    responderSpi,
    nextPayload,
    nextPayloadName: PAYLOAD_TYPES[nextPayload] || `Payload(${nextPayload})`,
    exchangeType,
    exchangeName: IKE_EXCHANGE_TYPES[exchangeType] || `Exchange(${exchangeType})`,
    flagsByte: `0x${hex2(flagsByte)}`,
    flags,
    messageId,
    declaredLength,
    encryptedBody,
    payloads,
    ...extraMeta,
  };
}

export function parseEspPacket(bytes, extraMeta = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (u8.length < 8) {
    fail("IPSEC_ESP_TRUNCATED", `ESP 报文不足 8 字节 (SPI + Seq)，实际 ${u8.length} 字节`);
  }
  const spi = bytesToHex(u8.subarray(0, 4));
  const sequenceNumber = u32be(u8, 4);
  const encryptedPayloadLength = u8.length - 8;
  return {
    protocol: "ESP",
    spi,
    sequenceNumber,
    totalLength: u8.length,
    encryptedPayloadLength,
    payloadPreviewHex: bytesToHex(u8.subarray(8, Math.min(u8.length, 40))),
    ...extraMeta,
  };
}

export function parseAhPacket(bytes, extraMeta = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (u8.length < 12) {
    fail("IPSEC_AH_TRUNCATED", `AH 报文不足 12 字节基本头，实际 ${u8.length} 字节`);
  }
  const nextHeader = u8[0];
  const payloadLenWords = u8[1];
  const totalHeaderBytes = (payloadLenWords + 2) * 4;
  if (totalHeaderBytes < 12 || totalHeaderBytes > u8.length) {
    fail("IPSEC_AH_LENGTH_MISMATCH", `AH 声明头长 ${totalHeaderBytes} 字节超出报文实际长度 ${u8.length} 字节`);
  }
  const reserved = u16be(u8, 2);
  const spi = bytesToHex(u8.subarray(4, 8));
  const sequenceNumber = u32be(u8, 8);
  const icvBytes = u8.subarray(12, totalHeaderBytes);
  return {
    protocol: "AH",
    nextHeader,
    payloadLenWords,
    totalHeaderBytes,
    reserved,
    spi,
    sequenceNumber,
    icvLength: icvBytes.length,
    icvHex: bytesToHex(icvBytes),
    upperPayloadLength: u8.length - totalHeaderBytes,
    ...extraMeta,
  };
}

function parseNattUdp4500(payload, extraMeta = {}) {
  if (payload.length === 1 && payload[0] === 0xFF) {
    return { protocol: "NAT-T Keepalive", length: 1, ...extraMeta };
  }
  if (payload.length >= 4 && u32be(payload, 0) === 0) {
    return parseIkeMessage(payload.subarray(4), { ...extraMeta, natT: true, nonEspMarker: "00000000" });
  }
  return parseEspPacket(payload, { ...extraMeta, natT: true, udpEncap: true });
}

// ============================================================
// 主入口：parseIpsecPacket(bytes, opts?)
// ============================================================
export function parseIpsecPacket(input, opts = {}) {
  const o = opts || {};
  const proto = String(o.proto || "auto").toLowerCase();
  let bytes = normalizeBytesArg(input);
  if (!bytes) {
    bytes = decodeTextToBytes(input, o.inputEnc || "auto");
  }
  if (!bytes || bytes.length === 0) fail("IPSEC_EMPTY_INPUT", "空字节输入");

  const fmt = detectFormat(bytes);
  if (fmt === "pcap" || fmt === "pcapng") {
    const container = parseContainer(bytes);
    const messages = [];
    for (const pkt of container.packets) {
      const lt = pkt.linkType !== undefined ? pkt.linkType : container.linkType;
      const d = dissectPacket(pkt, lt);
      const l3 = d.layers && d.layers.l3;
      const l4 = d.layers && d.layers.l4;
      if (!l3) continue;
      const flowMeta = {
        packetIndex: pkt.index,
        srcIp: l3.src || null,
        dstIp: l3.dst || null,
      };
      if (l4 && l4.type === "UDP" && (l4.srcPort === 500 || l4.dstPort === 500)) {
        messages.push(parseIkeMessage(l4.payload, { ...flowMeta, srcPort: l4.srcPort, dstPort: l4.dstPort }));
      } else if (l4 && l4.type === "UDP" && (l4.srcPort === 4500 || l4.dstPort === 4500)) {
        messages.push(parseNattUdp4500(l4.payload, { ...flowMeta, srcPort: l4.srcPort, dstPort: l4.dstPort }));
      } else if (l3.protocol === 50) {
        messages.push(parseEspPacket(l3.payload, flowMeta));
      } else if (l3.protocol === 51) {
        messages.push(parseAhPacket(l3.payload, flowMeta));
      }
    }
    if (messages.length === 0) {
      fail("IPSEC_NO_PACKETS_FOUND", `已在 ${fmt.toUpperCase()} 中扫描 ${container.packets.length} 个包，未发现 IKE(UDP 500/4500)、ESP(50) 或 AH(51) 流量`);
    }
    return {
      sourceType: fmt,
      totalPackets: container.packets.length,
      ipsecMessageCount: messages.length,
      messages,
    };
  }

  if (proto === "esp") {
    const msg = parseEspPacket(bytes);
    return { sourceType: "raw", ipsecMessageCount: 1, messages: [msg] };
  }
  if (proto === "ah") {
    const msg = parseAhPacket(bytes);
    return { sourceType: "raw", ipsecMessageCount: 1, messages: [msg] };
  }
  if (proto === "natt") {
    const msg = parseNattUdp4500(bytes);
    return { sourceType: "raw", ipsecMessageCount: 1, messages: [msg] };
  }
  if (proto === "ike") {
    const msg = parseIkeMessage(bytes);
    return { sourceType: "raw", ipsecMessageCount: 1, messages: [msg] };
  }
  if (proto !== "auto") {
    fail("IPSEC_INVALID_PROTO", `不支持的 proto 参数: ${proto}`);
  }

  // auto 识别原始单包：1) NAT-T 00000000 前导; 2) 裸 IPv4 包 (proto 50/51/UDP500/4500); 3) 裸 IPv6 包; 4) 裸 IKE
  if (bytes.length >= 4 && u32be(bytes, 0) === 0) {
    if (bytes.length === 4) fail("IPSEC_TRUNCATED", "NAT-T Non-ESP Marker 后无 IKE 载荷");
    const msg = parseIkeMessage(bytes.subarray(4), { natT: true, nonEspMarker: "00000000" });
    return { sourceType: "raw-natt", ipsecMessageCount: 1, messages: [msg] };
  }
  if (bytes.length >= 20 && (bytes[0] >> 4) === 4 && u16be(bytes, 2) === bytes.length) {
    const l3 = dissectIPv4(bytes);
    if (l3.ok) {
      if (l3.protocol === 50) return { sourceType: "raw-ipv4", ipsecMessageCount: 1, messages: [parseEspPacket(l3.payload, { srcIp: l3.src, dstIp: l3.dst })] };
      if (l3.protocol === 51) return { sourceType: "raw-ipv4", ipsecMessageCount: 1, messages: [parseAhPacket(l3.payload, { srcIp: l3.src, dstIp: l3.dst })] };
      if (l3.protocol === 17) {
        const l4 = dissectUDP(l3.payload);
        if (l4.ok && (l4.srcPort === 500 || l4.dstPort === 500)) {
          return { sourceType: "raw-ipv4", ipsecMessageCount: 1, messages: [parseIkeMessage(l4.payload, { srcIp: l3.src, dstIp: l3.dst, srcPort: l4.srcPort, dstPort: l4.dstPort })] };
        }
        if (l4.ok && (l4.srcPort === 4500 || l4.dstPort === 4500)) {
          return { sourceType: "raw-ipv4", ipsecMessageCount: 1, messages: [parseNattUdp4500(l4.payload, { srcIp: l3.src, dstIp: l3.dst, srcPort: l4.srcPort, dstPort: l4.dstPort })] };
        }
      }
    }
  }
  if (bytes.length >= 40 && (bytes[0] >> 4) === 6 && u16be(bytes, 4) + 40 === bytes.length) {
    const l3 = dissectIPv6(bytes);
    if (l3.ok) {
      if (l3.protocol === 50) return { sourceType: "raw-ipv6", ipsecMessageCount: 1, messages: [parseEspPacket(l3.payload, { srcIp: l3.src, dstIp: l3.dst })] };
      if (l3.protocol === 51) return { sourceType: "raw-ipv6", ipsecMessageCount: 1, messages: [parseAhPacket(l3.payload, { srcIp: l3.src, dstIp: l3.dst })] };
    }
  }

  const msg = parseIkeMessage(bytes);
  return { sourceType: "raw-ike", ipsecMessageCount: 1, messages: [msg] };
}

// ============================================================
// 文本报告格式化
// ============================================================
export function formatIpsecReport(parsed) {
  const lines = [];
  lines.push(`=== IPsec / IKE / GM/T 0022-2014 报文解析 (${parsed.sourceType.toUpperCase()}) ===`);
  lines.push(`提取消息数: ${parsed.ipsecMessageCount}`);
  lines.push("");

  for (let i = 0; i < parsed.messages.length; i++) {
    const m = parsed.messages[i];
    const loc = m.packetIndex != null
      ? ` [Pkt #${m.packetIndex} ${m.srcIp}${m.srcPort ? ":" + m.srcPort : ""} -> ${m.dstIp}${m.dstPort ? ":" + m.dstPort : ""}]`
      : "";
    if (m.protocol === "ESP") {
      lines.push(`#${i + 1}${loc} ESP (IP Proto 50${m.udpEncap ? " / UDP-4500 NAT-T" : ""})`);
      lines.push(`  SPI=0x${m.spi}  Seq=${m.sequenceNumber}  EncryptedPayload=${m.encryptedPayloadLength} B`);
      lines.push("");
      continue;
    }
    if (m.protocol === "AH") {
      lines.push(`#${i + 1}${loc} AH (IP Proto 51)`);
      lines.push(`  SPI=0x${m.spi}  Seq=${m.sequenceNumber}  NextHeader=${m.nextHeader}  HeaderLen=${m.totalHeaderBytes} B  ICV(${m.icvLength} B)=${m.icvHex}`);
      lines.push("");
      continue;
    }
    if (m.protocol === "NAT-T Keepalive") {
      lines.push(`#${i + 1}${loc} NAT-T Keepalive (0xFF)`);
      lines.push("");
      continue;
    }
    lines.push(`#${i + 1}${loc} ${m.protocol} v${m.version} | ${m.exchangeName} | MsgID=${m.messageId} | Len=${m.declaredLength} B${m.natT ? " | NAT-T" : ""}`);
    lines.push(`  SPI_i=${m.initiatorSpi}  SPI_r=${m.responderSpi}  Flags=${m.flagsByte}`);
    for (const p of m.payloads) {
      lines.push(`  - Payload: ${p.typeName} (${p.length} B)${p.critical ? " [Critical]" : ""}`);
      if (p.detail && p.detail.proposals) {
        for (const prop of p.detail.proposals) {
          lines.push(`      Proposal #${prop.proposalNum}: ${prop.protocolName} SPI=${prop.spi || "(none)"}`);
          for (const tr of prop.transforms) {
            const attrStr = (tr.attributes || []).map((a) => `${a.name}=${a.valueDesc}`).join(", ");
            const head = tr.transformTypeName ? `${tr.transformTypeName}: ${tr.transformName}` : `Transform #${tr.transformNum}: ${tr.transformName}`;
            lines.push(`        * ${head}${attrStr ? ` [${attrStr}]` : ""}`);
          }
        }
      } else if (p.detail) {
        lines.push(`      ${JSON.stringify(p.detail)}`);
      }
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

function ipsecParseRun(text, p = {}) {
  const rb = normalizeBytesArg(p.rawBytes);
  const input = (rb && rb.length) ? rb : text;
  const parsed = parseIpsecPacket(input, {
    proto: p.proto || "auto",
    inputEnc: p.inputEnc || "auto",
  });
  if (p.outputFormat === "json") {
    return JSON.stringify(parsed, null, 2);
  }
  return formatIpsecReport(parsed);
}

register({
  id: "ipsecParse",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:analysis", "purpose:inspection", "data:bytes"],
  cat: "forensic",
  acceptsBytes: true,
  name: "IPsec / IKE / GM 0022 报文解析",
  desc: "解析 IKEv1 (RFC 2409)、IKEv2 (RFC 7296)、GM/T 0022-2014 国密 IPSec VPN（SM1/SM4/SM2/SM3）、NAT-T UDP 4500、ESP 与 AH 报文及 PCAP/PCAPNG 抓包",
  params: [
    {
      key: "proto",
      label: "协议模式",
      labelKey: "op.ipsecParse.param.proto",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别 (PCAP/NAT-T/IP/IKE)", labelKey: "op.ipsecParse.param.proto.auto" },
        { value: "ike", label: "IKEv1 / IKEv2 报文", labelKey: "op.ipsecParse.param.proto.ike" },
        { value: "natt", label: "NAT-T UDP 4500 载荷", labelKey: "op.ipsecParse.param.proto.natt" },
        { value: "esp", label: "ESP (IP Proto 50)", labelKey: "op.ipsecParse.param.proto.esp" },
        { value: "ah", label: "AH (IP Proto 51)", labelKey: "op.ipsecParse.param.proto.ah" },
      ],
    },
    {
      key: "inputEnc",
      label: "输入编码",
      labelKey: "op.ipsecParse.param.inputEnc",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别 (Hex/Base64/PCAP)", labelKey: "op.ipsecParse.param.inputEnc.auto" },
        { value: "hex", label: "Hex 十六进制", labelKey: "op.ipsecParse.param.inputEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.ipsecParse.param.inputEnc.base64" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.ipsecParse.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读解析报告", labelKey: "op.ipsecParse.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.ipsecParse.param.outputFormat.json" },
      ],
    },
  ],
  run: ipsecParseRun,
});
