/*
 * ocspTool.js — OCSP 消息解析 / PCAP 流量提取 / OCSP 请求构建 / 离线与授权在线吊销状态核验
 * （RFC 6960 / RFC 8954 / RFC 5280 / GM/T 0015-2021）。
 *
 * 能力覆盖：
 *   1) parseOcspMessage(bytes)：自动识别 OCSPRequest 与 OCSPResponse（ASN.1 DER），
 *      完整解析 responseStatus、BasicOCSPResponse、tbsResponseData（原始字节切片保真）、
 *      version、responderID（byName / byKey）、producedAt、SingleResponse 列表
 *      （certID hashAlgorithm/issuerNameHash/issuerKeyHash/serialNumber、
 *        certStatus good/revoked+revocationTime+reason/unknown、thisUpdate/nextUpdate）、
 *      responseExtensions（含 OCSP Nonce 1.3.6.1.5.5.7.48.1.2）、signatureAlgorithm、
 *      signature 及内嵌 responder 证书集合。
 *   2) extractOcspFromPcap(bytes)：基于 TCP 流重组从 PCAP / PCAPNG 提取明文 HTTP/1.x
 *      application/ocsp-request、application/ocsp-response 与 GET Base64-URL 请求；
 *      对加密 HTTPS/TLS 流显式提示「未解密无法解析」。
 *   3) buildOcspRequestDer(leafCertDer, issuerCertDer, hashAlg, nonceBytes?)：构造标准
 *      RFC 6960 OCSPRequest DER（支持 SHA-1 / SHA-256 / SHA-384 / SHA-512 / SM3）。
 *   4) verifyOcspResponseOffline(...)：离线验证 BasicOCSPResponse 对 tbsResponseData
 *      原切片的签名（RSA PKCS#1 v1.5、ECDSA P-256/384/521、Ed25519、SM2-with-SM3），
 *      校验 CertID 匹配、Responder 授权（直接由签发 CA 签发或持 id-kp-OCSPSigning
 *      1.3.6.1.5.5.7.3.9 EKU 的委派证书且由 CA 签名）、时间窗 thisUpdate <= at <= nextUpdate
 *      及可选信任锚链。
 *   5) checkCertRevocation(...)：默认 100% 离线核验 CRL（复用 x509Verify.js）与/或离线
 *      OCSP 响应；仅当显式开启 online 且注入 confirmNetwork(reqInfo) 回调返回 true 时
 *      才发起单次 OCSP HTTP 请求并验签返回响应（fail-closed：缺回调抛
 *      EBCTF_NETWORK_CONSENT_REQUIRED，拒绝抛 EBCTF_NETWORK_CONSENT_DENIED）。
 *
 * 零 UI/DOM 依赖，纯 ES module，node / Worker / 浏览器同源。
 */
import { register } from "./registry.js";
import {
  verifyX509,
  verifyCertSignature,
  parseCertificate,
  loadCertificates,
  X509VerifyError,
} from "./x509Verify.js";
import { sm3Bytes } from "./hashExt.js";
import { sha1Bytes } from "./hash.js";
import { CURVES, ecdsaVerifyRaw, derToSig, hashToE } from "./ecdsa.js";
import { sm2Verify } from "./sm2.js";
import { ensureSmModuleReady } from "./smModuleGate.js";
import {
  derEncode,
  derSeq,
  derInt,
  derOid,
  derNull,
  derOctetString,
  derToPem,
  bytesToBase64,
} from "./rsagen.js";
import { parseContainer, dissectPacket } from "./pcapParse.js";
import { reassembleFlows, reassembleDir, inflateRaw } from "./pcapDeep.js";
import { hexToBytes, bytesToHex, b64ToBytes, bytesToB64 } from "./bytesIo.js";

// ============================================================
// 错误类型与标准常量
// ============================================================
export const OCSP_ERROR_CODES = Object.freeze({
  FORMAT: "FORMAT_ERROR",
  UNKNOWN_ALG: "UNKNOWN_ALGORITHM",
  ALG_MISMATCH: "ALGORITHM_MISMATCH",
  OCSP_STATUS: "OCSP_STATUS_NOT_SUCCESSFUL",
  OCSP_SIGNATURE: "OCSP_SIGNATURE_INVALID",
  CERT_ID_MISMATCH: "CERT_ID_MISMATCH",
  ISSUER_MISMATCH: "ISSUER_MISMATCH",
  RESPONDER_NOT_FOUND: "RESPONDER_CERT_NOT_FOUND",
  RESPONDER_ID_MISMATCH: "RESPONDER_ID_MISMATCH",
  UNAUTHORIZED_RESPONDER: "UNAUTHORIZED_RESPONDER",
  RESPONDER_EXPIRED: "RESPONDER_CERT_EXPIRED",
  NOT_YET_VALID: "OCSP_NOT_YET_VALID",
  EXPIRED: "OCSP_EXPIRED",
  NONCE_MISMATCH: "OCSP_NONCE_MISMATCH",
  REVOKED: "REVOKED",
  STATUS_UNKNOWN: "OCSP_STATUS_UNKNOWN",
  CRL_SIG: "CRL_SIGNATURE_INVALID",
  NO_EVIDENCE: "NO_REVOCATION_EVIDENCE",
  ANCHOR_MISMATCH: "ANCHOR_MISMATCH",
  CHAIN_BROKEN: "CHAIN_BROKEN",
  NET_CONSENT_REQUIRED: "EBCTF_NETWORK_CONSENT_REQUIRED",
  NET_CONSENT_DENIED: "EBCTF_NETWORK_CONSENT_DENIED",
  URL_MISSING: "EBCTF_OCSP_URL_MISSING",
  URL_INVALID: "EBCTF_OCSP_URL_INVALID",
  FETCH_UNAVAILABLE: "EBCTF_FETCH_UNAVAILABLE",
  HTTP_ERROR: "EBCTF_OCSP_HTTP_ERROR",
});

export class OcspToolError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = "OcspToolError";
    this.code = code;
    this.extra = extra;
  }
}

const err = (code, message, extra) => new OcspToolError(code, message, extra);

const OID = Object.freeze({
  BASIC_OCSP: "1.3.6.1.5.5.7.48.1.1",
  OCSP_NONCE: "1.3.6.1.5.5.7.48.1.2",
  OCSP_CRL_REF: "1.3.6.1.5.5.7.48.1.3",
  OCSP_ACCEPT_RESPS: "1.3.6.1.5.5.7.48.1.4",
  OCSP_NOCHECK: "1.3.6.1.5.5.7.48.1.5",
  OCSP_ARCHIVE_CUTOFF: "1.3.6.1.5.5.7.48.1.6",
  OCSP_SERVICE_LOCATOR: "1.3.6.1.5.5.7.48.1.7",
  OCSP_SIGNING_EKU: "1.3.6.1.5.5.7.3.9",
  ANY_EKU: "2.5.29.37.0",
  EKU: "2.5.29.37",
  AIA: "1.3.6.1.5.5.7.1.1",
  AD_OCSP: "1.3.6.1.5.5.7.48.1",
  AD_CA_ISSUERS: "1.3.6.1.5.5.7.48.2",
  CRLDP: "2.5.29.31",
  SHA1: "1.3.14.3.2.26",
  SHA256: "2.16.840.1.101.3.4.2.1",
  SHA384: "2.16.840.1.101.3.4.2.2",
  SHA512: "2.16.840.1.101.3.4.2.3",
  SM3: "1.2.156.10197.1.401",
  RSA_SHA1: "1.2.840.113549.1.1.5",
  RSA_SHA256: "1.2.840.113549.1.1.11",
  RSA_SHA384: "1.2.840.113549.1.1.12",
  RSA_SHA512: "1.2.840.113549.1.1.13",
  ECDSA_SHA1: "1.2.840.10045.4.1",
  ECDSA_SHA256: "1.2.840.10045.4.3.2",
  ECDSA_SHA384: "1.2.840.10045.4.3.3",
  ECDSA_SHA512: "1.2.840.10045.4.3.4",
  ED25519: "1.3.101.112",
  SM2_SM3: "1.2.156.10197.1.501",
});

const HASH_META_BY_KEY = Object.freeze({
  sha1: { key: "sha1", oid: OID.SHA1, arcs: [1, 3, 14, 3, 2, 26], subtle: "SHA-1", label: "SHA-1" },
  sha256: { key: "sha256", oid: OID.SHA256, arcs: [2, 16, 840, 1, 101, 3, 4, 2, 1], subtle: "SHA-256", label: "SHA-256" },
  sha384: { key: "sha384", oid: OID.SHA384, arcs: [2, 16, 840, 1, 101, 3, 4, 2, 2], subtle: "SHA-384", label: "SHA-384" },
  sha512: { key: "sha512", oid: OID.SHA512, arcs: [2, 16, 840, 1, 101, 3, 4, 2, 3], subtle: "SHA-512", label: "SHA-512" },
  sm3: { key: "sm3", oid: OID.SM3, arcs: [1, 2, 156, 10197, 1, 401], subtle: null, label: "SM3" },
});

const HASH_META_BY_OID = Object.freeze({
  [OID.SHA1]: HASH_META_BY_KEY.sha1,
  [OID.SHA256]: HASH_META_BY_KEY.sha256,
  [OID.SHA384]: HASH_META_BY_KEY.sha384,
  [OID.SHA512]: HASH_META_BY_KEY.sha512,
  [OID.SM3]: HASH_META_BY_KEY.sm3,
});

const RESPONSE_STATUS_NAMES = Object.freeze({
  0: "successful",
  1: "malformedRequest",
  2: "internalError",
  3: "tryLater",
  5: "sigRequired",
  6: "unauthorized",
});

const CRL_REASON_NAMES = Object.freeze({
  0: "unspecified",
  1: "keyCompromise",
  2: "cACompromise",
  3: "affiliationChanged",
  4: "superseded",
  5: "cessationOfOperation",
  6: "certificateHold",
  8: "removeFromCRL",
  9: "privilegeWithdrawn",
  10: "aACompromise",
});

const SIG_ALG_NAMES = Object.freeze({
  [OID.RSA_SHA1]: "sha1WithRSAEncryption",
  [OID.RSA_SHA256]: "sha256WithRSAEncryption",
  [OID.RSA_SHA384]: "sha384WithRSAEncryption",
  [OID.RSA_SHA512]: "sha512WithRSAEncryption",
  [OID.ECDSA_SHA1]: "ecdsa-with-SHA1",
  [OID.ECDSA_SHA256]: "ecdsa-with-SHA256",
  [OID.ECDSA_SHA384]: "ecdsa-with-SHA384",
  [OID.ECDSA_SHA512]: "ecdsa-with-SHA512",
  [OID.ED25519]: "id-Ed25519",
  [OID.SM2_SM3]: "sm2-with-SM3",
});

const OCSP_EXT_NAMES = Object.freeze({
  [OID.OCSP_NONCE]: "id-pkix-ocsp-nonce",
  [OID.OCSP_CRL_REF]: "id-pkix-ocsp-crl",
  [OID.OCSP_ACCEPT_RESPS]: "id-pkix-ocsp-response",
  [OID.OCSP_NOCHECK]: "id-pkix-ocsp-nocheck",
  [OID.OCSP_ARCHIVE_CUTOFF]: "id-pkix-ocsp-archive-cutoff",
  [OID.OCSP_SERVICE_LOCATOR]: "id-pkix-ocsp-service-locator",
});

const DN_OID_LABELS = Object.freeze({
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "street",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "0.9.2342.19200300.100.1.1": "UID",
  "0.9.2342.19200300.100.1.25": "DC",
  "1.2.840.113549.1.9.1": "emailAddress",
});

const TAG = Object.freeze({
  BOOLEAN: 0x01,
  INTEGER: 0x02,
  BIT_STRING: 0x03,
  OCTET_STRING: 0x04,
  NULL: 0x05,
  OID: 0x06,
  ENUMERATED: 0x0a,
  UTF8: 0x0c,
  NUMERIC: 0x12,
  PRINTABLE: 0x13,
  T61: 0x14,
  IA5: 0x16,
  UTC_TIME: 0x17,
  GENERALIZED_TIME: 0x18,
  VISIBLE: 0x1a,
  UNIVERSAL: 0x1c,
  BMP: 0x1e,
  SEQUENCE: 0x30,
  SET: 0x31,
});

const UTF8_FATAL = new TextDecoder("utf-8", { fatal: true });
const TD_LATIN1 = new TextDecoder("latin1");

// ============================================================
// 基础字节与哈希工具
// ============================================================
function toUint8Array(input, label = "input") {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw err(OCSP_ERROR_CODES.FORMAT, `${label}: expected Uint8Array or ArrayBuffer`);
}

function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

function asciiStr(b) {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}

function wrapHexColon(hex) {
  const clean = String(hex || "").toUpperCase();
  const out = [];
  for (let i = 0; i < clean.length; i += 2) out.push(clean.slice(i, i + 2));
  return out.join(":");
}

function bytesToBigInt(b) {
  let v = 0n;
  for (const x of b) v = (v << 8n) | BigInt(x);
  return v;
}

function bigIntToBytes(v, len) {
  const out = new Uint8Array(len);
  let x = v;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  if (x !== 0n) throw err(OCSP_ERROR_CODES.FORMAT, "Integer exceeds target byte width");
  return out;
}

function modPow(base, exp, mod) {
  let b = base % mod;
  let e = exp;
  let r = 1n;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return r;
}

function normalizeHashAlg(hashAlg = "sha256") {
  const raw = String(hashAlg ?? "sha256").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const key = raw || "sha256";
  const meta = HASH_META_BY_KEY[key];
  if (!meta) {
    throw err(
      OCSP_ERROR_CODES.UNKNOWN_ALG,
      `Unsupported OCSP CertID hash algorithm: ${JSON.stringify(hashAlg)} (supported: sha1, sha256, sha384, sha512, sm3)`
    );
  }
  return meta;
}

async function computeDigest(hashMeta, bytes) {
  if (hashMeta.key === "sm3") {
    await ensureSmModuleReady();
    return sm3Bytes(bytes);
  }
  if (hashMeta.key === "sha1") {
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      try {
        return new Uint8Array(await subtle.digest("SHA-1", bytes));
      } catch {
        return sha1Bytes(bytes);
      }
    }
    return sha1Bytes(bytes);
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw err(OCSP_ERROR_CODES.FORMAT, `WebCrypto subtle.digest unavailable for ${hashMeta.label}`);
  }
  return new Uint8Array(await subtle.digest(hashMeta.subtle, bytes));
}

// ============================================================
// 严格 DER 解析（保留原始绝对偏移切片）
// ============================================================
const MAX_ASN1_DEPTH = 48;

function readTlv(u8, off, limit, path, depth = 0) {
  if (depth > MAX_ASN1_DEPTH) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: ASN.1 nesting exceeds ${MAX_ASN1_DEPTH}`);
  if (off + 2 > limit) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: truncated DER at offset ${off}`);
  const start = off;
  const tag = u8[off];
  if ((tag & 0x1f) === 0x1f) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${path}: multi-byte ASN.1 tag 0x${tag.toString(16)} unsupported`);
  }
  let p = off + 1;
  const lenByte = u8[p++];
  let len;
  if (lenByte < 0x80) {
    len = lenByte;
  } else if (lenByte === 0x80) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${path}: indefinite-length encoding forbidden in DER`);
  } else {
    const n = lenByte & 0x7f;
    if (n === 0 || n > 4) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: invalid DER length octets (${n})`);
    if (p + n > limit) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: truncated DER length field`);
    if (u8[p] === 0) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: non-minimal DER length (leading 0x00)`);
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + u8[p + i];
    p += n;
    if (len < 0x80) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: short length encoded in long form`);
  }
  if (p + len > limit) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${path}: length ${len} exceeds buffer (remaining ${limit - p})`);
  }
  const end = p + len;
  const node = {
    tag,
    start,
    valueStart: p,
    valueEnd: end,
    end,
    value: u8.subarray(p, end),
    raw: u8.subarray(start, end),
    children: null,
  };
  if (tag & 0x20) {
    const children = [];
    let q = p;
    while (q < end) {
      const child = readTlv(u8, q, end, `${path}/${children.length}`, depth + 1);
      children.push(child);
      q = child.end;
    }
    if (q !== end) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: constructed length mismatch`);
    node.children = children;
  }
  return node;
}

function decodeOid(value, path = "OID") {
  if (!value.length) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: empty OID`);
  const arcs = [];
  let v = 0;
  let started = false;
  for (const b of value) {
    if (!started && b === 0x80) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: redundant leading 0x80 in base-128`);
    started = true;
    v = v * 128 + (b & 0x7f);
    if (!(b & 0x80)) {
      arcs.push(v);
      v = 0;
      started = false;
    }
  }
  if (started) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: unterminated base-128 OID arc`);
  if (!arcs.length) throw err(OCSP_ERROR_CODES.FORMAT, `${path}: empty OID arcs`);
  const first = arcs.shift();
  let a0, a1;
  if (first < 40) { a0 = 0; a1 = first; }
  else if (first < 80) { a0 = 1; a1 = first - 40; }
  else { a0 = 2; a1 = first - 80; }
  return [a0, a1, ...arcs].join(".");
}

function readNonNegativeInt(node, what) {
  if (!node || node.tag !== TAG.INTEGER) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected INTEGER`);
  }
  if (!node.value.length) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: empty INTEGER`);
  if (node.value[0] & 0x80) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: negative INTEGER not allowed`);
  if (node.value.length > 1 && node.value[0] === 0 && (node.value[1] & 0x80) === 0) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: non-minimal INTEGER encoding`);
  }
  return bytesToBigInt(node.value);
}

function readEnumerated(node, what) {
  if (!node || node.tag !== TAG.ENUMERATED) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected ENUMERATED`);
  }
  if (!node.value.length) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: empty ENUMERATED`);
  if (node.value[0] & 0x80) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: negative ENUMERATED`);
  return Number(bytesToBigInt(node.value));
}

function readAlgId(node, what) {
  if (!node || node.tag !== TAG.SEQUENCE || !node.children || !node.children.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected AlgorithmIdentifier SEQUENCE`);
  }
  if (node.children.length > 2) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: AlgorithmIdentifier has >2 elements`);
  }
  if (node.children[0].tag !== TAG.OID) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: algorithm is not OID`);
  }
  const oid = decodeOid(node.children[0].value, what);
  return {
    oid,
    name: HASH_META_BY_OID[oid]?.label || SIG_ALG_NAMES[oid] || oid,
    params: node.children[1] || null,
    paramsHex: node.children[1] ? bytesToHex(node.children[1].raw) : null,
    raw: node.raw,
  };
}

function parseGeneralizedOrUtcTime(node, what, allowUtc = false) {
  if (!node) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: missing time field`);
  const raw = asciiStr(node.value);
  let ms;
  let off = "Z";
  if (node.tag === TAG.GENERALIZED_TIME) {
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\.\d+)?(Z|[+-]\d{4})$/.exec(raw);
    if (!m) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid GeneralizedTime ${JSON.stringify(raw)}`);
    off = m[8];
    ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    if (m[7]) ms += Math.round(parseFloat(m[7]) * 1000);
  } else if (allowUtc && node.tag === TAG.UTC_TIME) {
    const m = /^(\d{10}|\d{12})(Z|[+-]\d{4})$/.exec(raw);
    if (!m) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid UTCTime ${JSON.stringify(raw)}`);
    off = m[2];
    const d = m[1];
    const yy = Number(d.slice(0, 2));
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    ms = Date.UTC(year, +d.slice(2, 4) - 1, +d.slice(4, 6), +d.slice(6, 8), +d.slice(8, 10), d.length >= 12 ? +d.slice(10, 12) : 0);
  } else {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected GeneralizedTime (0x18), got 0x${node.tag.toString(16)}`);
  }
  if (off !== "Z") {
    const om = ((+off.slice(1, 3)) * 60 + (+off.slice(3, 5))) * 60000;
    ms += off[0] === "+" ? -om : om;
  }
  return { ms, iso: fmtUtc(ms), raw };
}

function fmtUtc(ms) {
  try {
    return new Date(ms).toISOString().replace(".000Z", "Z");
  } catch {
    return String(ms);
  }
}

function decodeDirectoryString(node) {
  const v = node.value;
  if (node.tag === TAG.UTF8) {
    try { return UTF8_FATAL.decode(v); } catch {
      throw err(OCSP_ERROR_CODES.FORMAT, "Invalid UTF8String in Name");
    }
  }
  if (node.tag === TAG.BMP) {
    if (v.length % 2) throw err(OCSP_ERROR_CODES.FORMAT, "Odd-length BMPString");
    let s = "";
    for (let i = 0; i < v.length; i += 2) s += String.fromCharCode((v[i] << 8) | v[i + 1]);
    return s;
  }
  if (node.tag === TAG.UNIVERSAL) {
    if (v.length % 4) throw err(OCSP_ERROR_CODES.FORMAT, "Invalid UniversalString length");
    let s = "";
    for (let i = 0; i < v.length; i += 4) {
      const cp = ((v[i] << 24) >>> 0) | (v[i + 1] << 16) | (v[i + 2] << 8) | v[i + 3];
      s += String.fromCodePoint(cp);
    }
    return s;
  }
  if ([TAG.PRINTABLE, TAG.IA5, TAG.NUMERIC, TAG.VISIBLE, TAG.T61].includes(node.tag)) {
    return asciiStr(v);
  }
  return "#" + bytesToHex(v);
}

function escapeDn(s) {
  return String(s)
    .replace(/\\/g, "\\\\")
    .replace(/,/g, "\\,")
    .replace(/\+/g, "\\+")
    .replace(/"/g, '\\"')
    .replace(/</g, "\\<")
    .replace(/>/g, "\\>")
    .replace(/;/g, "\\;")
    .replace(/^ /, "\\ ")
    .replace(/ $/, "\\ ");
}

function parseName(node, what) {
  if (!node || node.tag !== TAG.SEQUENCE || !node.children) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected Name RDNSequence`);
  }
  const rdns = node.children.map((set, si) => {
    if (set.tag !== TAG.SET || !set.children || !set.children.length) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid RDN SET #${si + 1}`);
    }
    return set.children.map((atv, ai) => {
      if (atv.tag !== TAG.SEQUENCE || !atv.children || atv.children.length !== 2 || atv.children[0].tag !== TAG.OID) {
        throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid AttributeTypeAndValue #${si + 1}.${ai + 1}`);
      }
      const oid = decodeOid(atv.children[0].value, `${what}.attrType`);
      const text = decodeDirectoryString(atv.children[1]);
      return {
        oid,
        text,
        norm: String(text).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim(),
      };
    });
  });
  const canon = rdns.map((attrs) => attrs.map((a) => `${a.oid}=${a.norm}`).sort().join("+")).join(",");
  const text = rdns.slice().reverse().map((attrs) =>
    attrs.map((a) => `${DN_OID_LABELS[a.oid] || a.oid}=${escapeDn(a.text)}`).join("+")
  ).join(", ");
  return { rdns, canon, text: text || "(empty DN)", der: node.raw };
}

function sameName(a, b) {
  if (!a || !b) return false;
  if (a.der && b.der && bytesEqual(a.der, b.der)) return true;
  return a.canon === b.canon;
}

// ============================================================
// OCSP 输入装载 & ASN.1 解析（RFC 6960 / GM/T 0015）
// ============================================================
function normalizeOcspBytes(input, label = "OCSP message") {
  if (input instanceof Uint8Array || ArrayBuffer.isView(input) || input instanceof ArrayBuffer) {
    const b = toUint8Array(input, label);
    if (!b.length) throw err(OCSP_ERROR_CODES.FORMAT, `${label}: empty byte input`);
    // If rawBytes carries ASCII PEM/Hex/Base64 text (not starting with DER SEQUENCE 0x30), decode as text
    if (b[0] !== 0x30) {
      let asciiOnly = true;
      const sample = Math.min(b.length, 256);
      for (let i = 0; i < sample; i++) {
        const c = b[i];
        if (!(c === 9 || c === 10 || c === 13 || (c >= 0x20 && c <= 0x7e))) {
          asciiOnly = false;
          break;
        }
      }
      if (asciiOnly) return normalizeOcspText(TD_LATIN1.decode(b), label);
    }
    return b;
  }
  return normalizeOcspText(input, label);
}

function normalizeOcspText(text, label = "OCSP message") {
  const raw = String(text == null ? "" : text).trim();
  if (!raw) throw err(OCSP_ERROR_CODES.FORMAT, `${label}: empty input`);
  if (raw.includes("-----BEGIN")) {
    const m = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(raw);
    if (!m) throw err(OCSP_ERROR_CODES.FORMAT, `${label}: incomplete PEM block`);
    if (!/^(OCSP REQUEST|OCSP RESPONSE)$/i.test(m[1].trim())) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${label}: unsupported PEM label ${m[1]}`);
    }
    return b64ToBytes(m[2]);
  }
  const compactHex = raw.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (/^[0-9a-fA-F]+$/.test(compactHex) && compactHex.length >= 4 && compactHex.length % 2 === 0) {
    return hexToBytes(compactHex);
  }
  // Base64 / Base64URL
  const compactB64 = raw.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(compactB64) && compactB64.length >= 4) {
    return b64ToBytes(compactB64);
  }
  throw err(OCSP_ERROR_CODES.FORMAT, `${label}: unrecognized format (expected DER bytes, Hex, Base64/Base64URL, or OCSP PEM)`);
}

function parseOcspExtensions(seqNode, what) {
  if (!seqNode || seqNode.tag !== TAG.SEQUENCE || !seqNode.children) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected Extensions SEQUENCE`);
  }
  const out = [];
  let nonceBytes = null;
  let nonceHex = null;
  for (let i = 0; i < seqNode.children.length; i++) {
    const ext = seqNode.children[i];
    if (!ext || ext.tag !== TAG.SEQUENCE || !ext.children || ext.children.length < 2 || ext.children.length > 3) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid Extension #${i + 1}`);
    }
    if (ext.children[0].tag !== TAG.OID) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}: Extension #${i + 1} extnID is not OID`);
    }
    const oid = decodeOid(ext.children[0].value, `${what}.extnID`);
    let j = 1;
    let critical = false;
    if (ext.children[j] && ext.children[j].tag === TAG.BOOLEAN) {
      const bv = ext.children[j].value;
      if (bv.length !== 1 || (bv[0] !== 0x00 && bv[0] !== 0xff)) {
        throw err(OCSP_ERROR_CODES.FORMAT, `${what}: Extension #${i + 1} non-DER BOOLEAN`);
      }
      critical = bv[0] === 0xff;
      j++;
    }
    if (!ext.children[j] || ext.children[j].tag !== TAG.OCTET_STRING || j + 1 !== ext.children.length) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}: Extension #${i + 1} invalid extnValue`);
    }
    const valueDer = ext.children[j].value;
    const item = {
      oid,
      name: OCSP_EXT_NAMES[oid] || oid,
      critical,
      valueDer,
      valueHex: bytesToHex(valueDer),
    };
    if (oid === OID.OCSP_NONCE) {
      // RFC 8954 §2.1: Nonce ::= OCTET STRING inside extnValue OCTET STRING; fallback to raw if legacy
      let innerNonce = valueDer;
      try {
        const inner = readTlv(valueDer, 0, valueDer.length, `${what}.nonce`);
        if (inner.tag === TAG.OCTET_STRING && inner.end === valueDer.length) {
          innerNonce = inner.value;
        }
      } catch {
        // Keep legacy raw extnValue bytes if not inner-wrapped
      }
      item.nonceBytes = innerNonce;
      item.nonceHex = bytesToHex(innerNonce);
      nonceBytes = innerNonce;
      nonceHex = item.nonceHex;
    }
    out.push(item);
  }
  return { extensions: out, nonceBytes, nonceHex };
}

function parseCertId(node, what) {
  if (!node || node.tag !== TAG.SEQUENCE || !node.children || node.children.length !== 4) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected CertID SEQUENCE (4 fields)`);
  }
  const [algNode, nameHashNode, keyHashNode, serialNode] = node.children;
  const hashAlgorithm = readAlgId(algNode, `${what}.hashAlgorithm`);
  if (nameHashNode.tag !== TAG.OCTET_STRING || !nameHashNode.value.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid issuerNameHash OCTET STRING`);
  }
  if (keyHashNode.tag !== TAG.OCTET_STRING || !keyHashNode.value.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid issuerKeyHash OCTET STRING`);
  }
  const serialNumber = readNonNegativeInt(serialNode, `${what}.serialNumber`);
  return {
    hashAlgorithm,
    issuerNameHashBytes: nameHashNode.value,
    issuerNameHash: bytesToHex(nameHashNode.value),
    issuerKeyHashBytes: keyHashNode.value,
    issuerKeyHash: bytesToHex(keyHashNode.value),
    serialNumber,
    serialHex: bytesToHex(serialNode.value),
  };
}

function parseEmbeddedCerts(seqNode, what) {
  if (!seqNode || seqNode.tag !== TAG.SEQUENCE || !seqNode.children) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: expected SEQUENCE OF Certificate`);
  }
  return seqNode.children.map((c, idx) => {
    try {
      return parseCertificate(c.raw, `${what}#${idx + 1}`);
    } catch (e) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what} certificate #${idx + 1} invalid: ${e.message}`);
    }
  });
}

function parseSingleResponse(node, what) {
  if (!node || node.tag !== TAG.SEQUENCE || !node.children || node.children.length < 3) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: invalid SingleResponse SEQUENCE`);
  }
  const certID = parseCertId(node.children[0], `${what}.certID`);
  const statusNode = node.children[1];
  let certStatus;
  if (statusNode.tag === 0x80) {
    if (statusNode.value.length !== 0) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}.certStatus.good must have length 0`);
    }
    certStatus = { status: "good", revocationTime: null, revocationReason: null };
  } else if (statusNode.tag === 0xa1) {
    if (!statusNode.children || statusNode.children.length < 1 || statusNode.children.length > 2) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}.certStatus.revoked invalid RevokedInfo`);
    }
    const revocationTime = parseGeneralizedOrUtcTime(statusNode.children[0], `${what}.revocationTime`, false);
    let revocationReason = null;
    if (statusNode.children[1]) {
      const rWrap = statusNode.children[1];
      if (rWrap.tag !== 0xa0 || !rWrap.children || rWrap.children.length !== 1) {
        throw err(OCSP_ERROR_CODES.FORMAT, `${what}.revocationReason must be [0] EXPLICIT CRLReason`);
      }
      const code = readEnumerated(rWrap.children[0], `${what}.revocationReason`);
      revocationReason = { code, name: CRL_REASON_NAMES[code] || `reason(${code})` };
    }
    certStatus = { status: "revoked", revocationTime, revocationReason };
  } else if (statusNode.tag === 0x82) {
    if (statusNode.value.length !== 0) {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}.certStatus.unknown must have length 0`);
    }
    certStatus = { status: "unknown", revocationTime: null, revocationReason: null };
  } else {
    throw err(OCSP_ERROR_CODES.FORMAT, `${what}: unknown certStatus tag 0x${statusNode.tag.toString(16)}`);
  }

  const thisUpdate = parseGeneralizedOrUtcTime(node.children[2], `${what}.thisUpdate`, false);
  let nextUpdate = null;
  let singleExtensions = [];
  for (let i = 3; i < node.children.length; i++) {
    const c = node.children[i];
    if (c.tag === 0xa0) {
      if (nextUpdate) throw err(OCSP_ERROR_CODES.FORMAT, `${what}: duplicate nextUpdate`);
      if (!c.children || c.children.length !== 1) {
        throw err(OCSP_ERROR_CODES.FORMAT, `${what}.nextUpdate [0] must wrap GeneralizedTime`);
      }
      nextUpdate = parseGeneralizedOrUtcTime(c.children[0], `${what}.nextUpdate`, false);
    } else if (c.tag === 0xa1) {
      if (!c.children || c.children.length !== 1) {
        throw err(OCSP_ERROR_CODES.FORMAT, `${what}.singleExtensions [1] invalid`);
      }
      singleExtensions = parseOcspExtensions(c.children[0], `${what}.singleExtensions`).extensions;
    } else {
      throw err(OCSP_ERROR_CODES.FORMAT, `${what}: unexpected SingleResponse field tag 0x${c.tag.toString(16)}`);
    }
  }
  return { certID, certStatus, thisUpdate, nextUpdate, singleExtensions };
}

function parseBasicOcspResponse(derBytes) {
  const top = readTlv(derBytes, 0, derBytes.length, "BasicOCSPResponse");
  if (top.end !== derBytes.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "BasicOCSPResponse has trailing bytes");
  }
  if (top.tag !== TAG.SEQUENCE || !top.children || top.children.length < 3 || top.children.length > 4) {
    throw err(OCSP_ERROR_CODES.FORMAT, "BasicOCSPResponse must be SEQUENCE(3..4)");
  }
  const [tbsNode, sigAlgNode, sigBitNode, certsWrap] = top.children;
  if (tbsNode.tag !== TAG.SEQUENCE || !tbsNode.children || tbsNode.children.length < 3) {
    throw err(OCSP_ERROR_CODES.FORMAT, "ResponseData (tbsResponseData) invalid SEQUENCE");
  }
  const tbsResponseDataDer = derBytes.slice(tbsNode.start, tbsNode.end);
  let idx = 0;
  let rawVersion = 0;
  if (tbsNode.children[0].tag === 0xa0) {
    const vWrap = tbsNode.children[0];
    if (!vWrap.children || vWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponseData.version [0] invalid");
    }
    rawVersion = Number(readNonNegativeInt(vWrap.children[0], "ResponseData.version"));
    idx = 1;
  }
  const respIdNode = tbsNode.children[idx];
  const producedNode = tbsNode.children[idx + 1];
  const responsesSeq = tbsNode.children[idx + 2];
  if (!respIdNode || !producedNode || !responsesSeq) {
    throw err(OCSP_ERROR_CODES.FORMAT, "ResponseData missing required fields (responderID / producedAt / responses)");
  }
  let responderID;
  if (respIdNode.tag === 0xa1) {
    if (!respIdNode.children || respIdNode.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponderID.byName [1] invalid");
    }
    responderID = { type: "byName", name: parseName(respIdNode.children[0], "ResponderID.byName") };
  } else if (respIdNode.tag === 0xa2) {
    if (!respIdNode.children || respIdNode.children.length !== 1 || respIdNode.children[0].tag !== TAG.OCTET_STRING) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponderID.byKey [2] must wrap OCTET STRING");
    }
    const keyHashBytes = respIdNode.children[0].value;
    if (!keyHashBytes.length) throw err(OCSP_ERROR_CODES.FORMAT, "ResponderID.byKey OCTET STRING empty");
    responderID = { type: "byKey", keyHashBytes, keyHashHex: bytesToHex(keyHashBytes) };
  } else {
    throw err(OCSP_ERROR_CODES.FORMAT, `ResponderID invalid tag 0x${respIdNode.tag.toString(16)}`);
  }

  const producedAt = parseGeneralizedOrUtcTime(producedNode, "ResponseData.producedAt", false);
  if (responsesSeq.tag !== TAG.SEQUENCE || !responsesSeq.children) {
    throw err(OCSP_ERROR_CODES.FORMAT, "ResponseData.responses must be SEQUENCE OF SingleResponse");
  }
  const responses = responsesSeq.children.map((sr, i) => parseSingleResponse(sr, `SingleResponse[${i}]`));

  let responseExtensions = [];
  let nonceBytes = null;
  let nonceHex = null;
  if (tbsNode.children.length > idx + 3) {
    if (tbsNode.children.length > idx + 4) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponseData has trailing fields");
    }
    const extWrap = tbsNode.children[idx + 3];
    if (extWrap.tag !== 0xa1 || !extWrap.children || extWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponseData.responseExtensions must be [1] EXPLICIT Extensions");
    }
    const parsedExt = parseOcspExtensions(extWrap.children[0], "responseExtensions");
    responseExtensions = parsedExt.extensions;
    nonceBytes = parsedExt.nonceBytes;
    nonceHex = parsedExt.nonceHex;
  }

  const signatureAlgorithm = readAlgId(sigAlgNode, "BasicOCSPResponse.signatureAlgorithm");
  if (!sigBitNode || sigBitNode.tag !== TAG.BIT_STRING || !sigBitNode.value.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "BasicOCSPResponse.signature must be non-empty BIT STRING");
  }
  if (sigBitNode.value[0] !== 0) {
    throw err(OCSP_ERROR_CODES.FORMAT, `BasicOCSPResponse.signature unused bits = ${sigBitNode.value[0]} (expected 0)`);
  }
  const signatureBytes = sigBitNode.value.slice(1);

  let certs = [];
  if (certsWrap) {
    if (certsWrap.tag !== 0xa0 || !certsWrap.children || certsWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "BasicOCSPResponse.certs must be [0] EXPLICIT SEQUENCE OF Certificate");
    }
    certs = parseEmbeddedCerts(certsWrap.children[0], "BasicOCSPResponse.certs");
  }

  return {
    der: derBytes,
    tbsResponseDataDer,
    tbsResponseData: {
      version: rawVersion + 1,
      rawVersion,
      responderID,
      producedAt,
      responses,
      responseExtensions,
    },
    nonceBytes,
    nonceHex,
    signatureAlgorithm,
    signatureBytes,
    signatureHex: bytesToHex(signatureBytes),
    certs,
  };
}

function parseOcspRequestNode(u8, top) {
  if (top.children.length < 1 || top.children.length > 2) {
    throw err(OCSP_ERROR_CODES.FORMAT, "OCSPRequest must have 1 or 2 elements");
  }
  const tbsNode = top.children[0];
  if (tbsNode.tag !== TAG.SEQUENCE || !tbsNode.children || !tbsNode.children.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "TBSRequest must be SEQUENCE");
  }
  const tbsRequestDer = u8.slice(tbsNode.start, tbsNode.end);
  let idx = 0;
  let rawVersion = 0;
  if (tbsNode.children[idx] && tbsNode.children[idx].tag === 0xa0) {
    const vWrap = tbsNode.children[idx];
    if (!vWrap.children || vWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "TBSRequest.version [0] invalid");
    }
    rawVersion = Number(readNonNegativeInt(vWrap.children[0], "TBSRequest.version"));
    idx++;
  }
  let requestorName = null;
  if (tbsNode.children[idx] && tbsNode.children[idx].tag === 0xa1) {
    const gnWrap = tbsNode.children[idx];
    if (!gnWrap.children || gnWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "TBSRequest.requestorName [1] invalid");
    }
    const gn = gnWrap.children[0];
    if (gn.tag === 0xa4 && gn.children && gn.children[0]) {
      requestorName = parseName(gn.children[0], "requestorName.directoryName").text;
    } else if (gn.tag === 0x81 || gn.tag === 0x82 || gn.tag === 0x86) {
      requestorName = asciiStr(gn.value);
    } else {
      requestorName = `GeneralName(0x${gn.tag.toString(16)}): ${bytesToHex(gn.value)}`;
    }
    idx++;
  }
  const reqListNode = tbsNode.children[idx];
  if (!reqListNode || reqListNode.tag !== TAG.SEQUENCE || !reqListNode.children || !reqListNode.children.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "TBSRequest.requestList must be non-empty SEQUENCE OF Request");
  }
  idx++;
  const requests = reqListNode.children.map((reqNode, ri) => {
    if (!reqNode || reqNode.tag !== TAG.SEQUENCE || !reqNode.children || reqNode.children.length < 1 || reqNode.children.length > 2) {
      throw err(OCSP_ERROR_CODES.FORMAT, `OCSPRequest.requestList[${ri}] invalid Request SEQUENCE`);
    }
    const certID = parseCertId(reqNode.children[0], `Request[${ri}].reqCert`);
    let singleRequestExtensions = [];
    if (reqNode.children[1]) {
      const sw = reqNode.children[1];
      if (sw.tag !== 0xa0 || !sw.children || sw.children.length !== 1) {
        throw err(OCSP_ERROR_CODES.FORMAT, `Request[${ri}].singleRequestExtensions [0] invalid`);
      }
      singleRequestExtensions = parseOcspExtensions(sw.children[0], `Request[${ri}].singleRequestExtensions`).extensions;
    }
    return { certID, singleRequestExtensions };
  });

  let requestExtensions = [];
  let nonceBytes = null;
  let nonceHex = null;
  if (tbsNode.children[idx]) {
    const rw = tbsNode.children[idx];
    if (rw.tag !== 0xa2 || !rw.children || rw.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "TBSRequest.requestExtensions must be [2] EXPLICIT Extensions");
    }
    const parsedExt = parseOcspExtensions(rw.children[0], "requestExtensions");
    requestExtensions = parsedExt.extensions;
    nonceBytes = parsedExt.nonceBytes;
    nonceHex = parsedExt.nonceHex;
    idx++;
  }
  if (idx !== tbsNode.children.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "TBSRequest contains unexpected trailing fields");
  }

  let signature = null;
  if (top.children[1]) {
    const sigWrap = top.children[1];
    if (sigWrap.tag !== 0xa0 || !sigWrap.children || sigWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "OCSPRequest.optionalSignature must be [0] EXPLICIT Signature");
    }
    const sigSeq = sigWrap.children[0];
    if (!sigSeq || sigSeq.tag !== TAG.SEQUENCE || !sigSeq.children || sigSeq.children.length < 2 || sigSeq.children.length > 3) {
      throw err(OCSP_ERROR_CODES.FORMAT, "OCSPRequest.Signature invalid SEQUENCE");
    }
    const signatureAlgorithm = readAlgId(sigSeq.children[0], "OCSPRequest.signatureAlgorithm");
    const sigBit = sigSeq.children[1];
    if (sigBit.tag !== TAG.BIT_STRING || !sigBit.value.length || sigBit.value[0] !== 0) {
      throw err(OCSP_ERROR_CODES.FORMAT, "OCSPRequest.signature invalid BIT STRING");
    }
    let certs = [];
    if (sigSeq.children[2]) {
      const cw = sigSeq.children[2];
      if (cw.tag !== 0xa0 || !cw.children || cw.children.length !== 1) {
        throw err(OCSP_ERROR_CODES.FORMAT, "OCSPRequest.Signature.certs [0] invalid");
      }
      certs = parseEmbeddedCerts(cw.children[0], "OCSPRequest.Signature.certs");
    }
    const signatureBytes = sigBit.value.slice(1);
    signature = {
      signatureAlgorithm,
      signatureBytes,
      signatureHex: bytesToHex(signatureBytes),
      certs,
    };
  }

  return {
    kind: "OCSPRequest",
    der: u8.slice(0, top.end),
    tbsRequestDer,
    tbsRequest: {
      version: rawVersion + 1,
      rawVersion,
      requestorName,
      requests,
      requestExtensions,
    },
    nonceBytes,
    nonceHex,
    signature,
  };
}

function parseOcspResponseNode(u8, top) {
  if (top.children.length < 1 || top.children.length > 2) {
    throw err(OCSP_ERROR_CODES.FORMAT, "OCSPResponse must have 1 or 2 elements");
  }
  const statusCode = readEnumerated(top.children[0], "OCSPResponse.responseStatus");
  const statusName = RESPONSE_STATUS_NAMES[statusCode];
  if (!statusName) {
    throw err(OCSP_ERROR_CODES.FORMAT, `OCSPResponse.responseStatus unknown ENUMERATED ${statusCode}`);
  }
  let responseType = null;
  let responseTypeName = null;
  let basicResponse = null;

  if (statusCode === 0) {
    const rbWrap = top.children[1];
    if (!rbWrap || rbWrap.tag !== 0xa0 || !rbWrap.children || rbWrap.children.length !== 1) {
      throw err(OCSP_ERROR_CODES.FORMAT, "OCSPResponse(successful) missing [0] EXPLICIT ResponseBytes");
    }
    const rbSeq = rbWrap.children[0];
    if (!rbSeq || rbSeq.tag !== TAG.SEQUENCE || !rbSeq.children || rbSeq.children.length !== 2) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponseBytes must be SEQUENCE { responseType, response }");
    }
    if (rbSeq.children[0].tag !== TAG.OID || rbSeq.children[1].tag !== TAG.OCTET_STRING) {
      throw err(OCSP_ERROR_CODES.FORMAT, "ResponseBytes invalid responseType/response");
    }
    responseType = decodeOid(rbSeq.children[0].value, "ResponseBytes.responseType");
    responseTypeName = responseType === OID.BASIC_OCSP ? "id-pkix-ocsp-basic" : responseType;
    if (responseType !== OID.BASIC_OCSP) {
      throw err(OCSP_ERROR_CODES.UNKNOWN_ALG, `Unsupported OCSP responseType OID ${responseType}`);
    }
    basicResponse = parseBasicOcspResponse(rbSeq.children[1].value);
  } else if (top.children[1]) {
    throw err(OCSP_ERROR_CODES.FORMAT, `OCSPResponse with status ${statusName} must not carry responseBytes`);
  }

  return {
    kind: "OCSPResponse",
    der: u8.slice(0, top.end),
    responseStatus: {
      code: statusCode,
      name: statusName,
      successful: statusCode === 0,
    },
    responseType,
    responseTypeName,
    basicResponse,
  };
}

/**
 * 解析 ASN.1 DER OCSP 消息，自动识别 OCSPRequest 与 OCSPResponse（RFC 6960 / GM/T 0015）。
 * @param {Uint8Array|ArrayBuffer|string} bytes
 */
export function parseOcspMessage(bytes) {
  const u8 = normalizeOcspBytes(bytes, "OCSP message");
  const top = readTlv(u8, 0, u8.length, "OCSP");
  if (top.end !== u8.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, `OCSP message ends at byte ${top.end}, trailing ${u8.length - top.end} bytes`);
  }
  if (top.tag !== TAG.SEQUENCE || !top.children || !top.children.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "Top-level OCSP ASN.1 structure must be a non-empty SEQUENCE");
  }
  const firstTag = top.children[0].tag;
  if (firstTag === TAG.ENUMERATED) {
    return parseOcspResponseNode(u8, top);
  }
  if (firstTag === TAG.SEQUENCE) {
    return parseOcspRequestNode(u8, top);
  }
  throw err(
    OCSP_ERROR_CODES.FORMAT,
    `Unrecognized OCSP ASN.1 layout: first element tag 0x${firstTag.toString(16)} (expected ENUMERATED for OCSPResponse or SEQUENCE for OCSPRequest)`
  );
}

// ============================================================
// PCAP / PCAPNG 提取 HTTP OCSP（RFC 6960 §A.1）
// ============================================================
function detectContainerMagic(bytes) {
  if (!bytes || bytes.length < 4) return null;
  const le = ((bytes[0]) | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] * 0x1000000)) >>> 0;
  if (le === 0xa1b2c3d4 || le === 0xd4c3b2a1 || le === 0xa1b2cd34 || le === 0x34cdb2a1) return "pcap";
  if (le === 0x0a0d0d0a) return "pcapng";
  return null;
}

function detectTlsRecord(bytes) {
  if (!bytes || bytes.length < 5) return null;
  const contentType = bytes[0];
  const major = bytes[1];
  const minor = bytes[2];
  if (contentType >= 0x14 && contentType <= 0x17 && major === 0x03 && minor <= 0x04) {
    const recLen = (bytes[3] << 8) | bytes[4];
    if (recLen > 0 && recLen <= 18432) {
      const types = { 0x14: "ChangeCipherSpec", 0x15: "Alert", 0x16: "Handshake", 0x17: "ApplicationData" };
      const versions = { 0: "SSL 3.0", 1: "TLS 1.0", 2: "TLS 1.1", 3: "TLS 1.2/1.3", 4: "TLS 1.3" };
      return {
        recordType: types[contentType] || `0x${contentType.toString(16)}`,
        tlsVersion: versions[minor] || `0x030${minor}`,
      };
    }
  }
  return null;
}

function indexOfCrlfCrlf(b, from) {
  for (let i = from; i + 3 < b.length; i++) {
    if (b[i] === 13 && b[i + 1] === 10 && b[i + 2] === 13 && b[i + 3] === 10) return i;
  }
  return -1;
}

function concatChunks(chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

function readHttpChunked(b, start) {
  const chunks = [];
  let pos = start;
  let guard = 0;
  while (pos < b.length && guard++ < 100000) {
    let lineEnd = pos;
    while (lineEnd + 1 < b.length && !(b[lineEnd] === 13 && b[lineEnd + 1] === 10)) lineEnd++;
    const sizeStr = TD_LATIN1.decode(b.subarray(pos, lineEnd)).split(";")[0].trim();
    const size = parseInt(sizeStr, 16);
    pos = lineEnd + 2;
    if (Number.isNaN(size) || size === 0) break;
    const end = Math.min(b.length, pos + size);
    chunks.push(b.subarray(pos, end));
    pos = end + 2;
  }
  return { data: concatChunks(chunks), end: pos };
}

function tryDecompressHttpBody(bytes, encoding) {
  const enc = String(encoding || "").toLowerCase().trim();
  if (!enc || enc === "identity") return bytes;
  try {
    if (enc === "gzip" || enc === "x-gzip") {
      if (bytes.length < 18 || bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 8) return bytes;
      const flg = bytes[3];
      let off = 10;
      if (flg & 0x04) { const xlen = bytes[off] | (bytes[off + 1] << 8); off += 2 + xlen; }
      if (flg & 0x08) { while (off < bytes.length && bytes[off] !== 0) off++; off++; }
      if (flg & 0x10) { while (off < bytes.length && bytes[off] !== 0) off++; off++; }
      if (flg & 0x02) off += 2;
      return inflateRaw(bytes.subarray(off, bytes.length - 8));
    }
    if (enc === "deflate") {
      if (bytes.length >= 2 && (bytes[0] & 0x0f) === 8 && (((bytes[0] << 8) | bytes[1]) % 31 === 0)) {
        return inflateRaw(bytes.subarray(2, bytes.length - 4));
      }
      return inflateRaw(bytes);
    }
  } catch {
    return bytes;
  }
  return bytes;
}

function parseHttp1Messages(stream) {
  const msgs = [];
  let pos = 0;
  let guard = 0;
  while (pos < stream.length && guard++ < 2000) {
    while (pos < stream.length && (stream[pos] === 13 || stream[pos] === 10)) pos++;
    if (pos >= stream.length) break;
    const hend = indexOfCrlfCrlf(stream, pos);
    if (hend < 0) break;
    const headerText = TD_LATIN1.decode(stream.subarray(pos, hend));
    const hlines = headerText.split("\r\n");
    const startLine = hlines[0];
    let kind = null;
    if (/^HTTP\/\d/.test(startLine)) kind = "response";
    else if (/^[A-Z]+ \S+ HTTP\/\d/.test(startLine)) kind = "request";
    if (!kind) break;
    const headers = {};
    for (let i = 1; i < hlines.length; i++) {
      const idx = hlines[i].indexOf(":");
      if (idx > 0) headers[hlines[i].slice(0, idx).trim().toLowerCase()] = hlines[i].slice(idx + 1).trim();
    }
    const bodyStart = hend + 4;
    let bodyRaw;
    const te = (headers["transfer-encoding"] || "").toLowerCase();
    const cl = headers["content-length"];
    if (te.includes("chunked")) {
      const r = readHttpChunked(stream, bodyStart);
      bodyRaw = r.data;
      pos = r.end;
    } else if (cl !== undefined) {
      const n = parseInt(cl, 10) || 0;
      const end = Math.min(stream.length, bodyStart + n);
      bodyRaw = stream.subarray(bodyStart, end);
      pos = end;
    } else if (kind === "response") {
      const status = parseInt(startLine.split(" ")[1], 10);
      if (status === 204 || status === 304 || (status >= 100 && status < 200)) {
        bodyRaw = new Uint8Array(0);
        pos = bodyStart;
      } else {
        bodyRaw = stream.subarray(bodyStart);
        pos = stream.length;
      }
    } else {
      bodyRaw = new Uint8Array(0);
      pos = bodyStart;
    }
    const body = tryDecompressHttpBody(bodyRaw, headers["content-encoding"]);
    msgs.push({ kind, startLine, headers, body });
  }
  return msgs;
}

function tryDecodeGetOcspUrl(urlTarget) {
  // RFC 6960 §A.1.1: GET {url}/{url-encoding of base-64 encoding of DER OCSPRequest}
  const cleanUrl = String(urlTarget || "").split("#")[0].split("?")[0];
  const segments = cleanUrl.split("/").filter(Boolean);
  if (!segments.length) return null;
  const candidates = [segments[segments.length - 1]];
  if (segments.length >= 2) candidates.push(segments.slice(1).join("/"));
  for (const cand of candidates) {
    let decoded;
    try {
      decoded = decodeURIComponent(cand);
    } catch {
      decoded = cand;
    }
    const norm = decoded.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (norm.length < 16 || !/^[A-Za-z0-9+/]+={0,2}$/.test(norm)) continue;
    try {
      const der = b64ToBytes(norm);
      if (der.length < 8 || der[0] !== 0x30) continue;
      const parsed = parseOcspMessage(der);
      if (parsed.kind === "OCSPRequest") return { rawBytes: der, parsed };
    } catch {
      // Not an OCSP request segment
    }
  }
  return null;
}

/**
 * 从 PCAP / PCAPNG 提取明文 HTTP/1.x OCSP 请求与响应（含 GET Base64-URL）。
 * 加密 HTTPS/TLS 流会显式检出并注明无法在未解密情况下提取。
 * @param {Uint8Array|ArrayBuffer} bytes
 */
export function extractOcspFromPcap(bytes) {
  const u8 = bytes instanceof Uint8Array || ArrayBuffer.isView(bytes) || bytes instanceof ArrayBuffer
    ? toUint8Array(bytes, "PCAP/PCAPNG")
    : normalizeOcspText(bytes, "PCAP/PCAPNG");
  const container = parseContainer(u8);
  const dissected = container.packets.map((pkt) => {
    const lt = pkt.linkType !== undefined ? pkt.linkType : container.linkType;
    try { return dissectPacket(pkt, lt); } catch { return null; }
  }).filter(Boolean);

  const flows = reassembleFlows(dissected);
  const flowList = [...flows.values()].sort((a, b) => a.firstIndex - b.firstIndex);

  const ocspMessages = [];
  const encryptedTlsStreams = [];
  let httpMessageCount = 0;

  for (const flow of flowList) {
    for (const dir of flow.dirs.values()) {
      const { bytes: streamBytes } = reassembleDir(dir);
      if (!streamBytes.length) continue;
      const tlsInfo = detectTlsRecord(streamBytes);
      if (tlsInfo) {
        encryptedTlsStreams.push({
          flowLabel: `${dir.from} -> ${dir.to}`,
          ...tlsInfo,
          reason: "Encrypted TLS/HTTPS stream cannot be parsed for HTTP OCSP without TLS decryption keys.",
        });
        continue;
      }
      const httpMsgs = parseHttp1Messages(streamBytes);
      httpMessageCount += httpMsgs.length;
      for (const m of httpMsgs) {
        const ct = String(m.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
        const flowLabel = `${dir.from} -> ${dir.to}`;
        if (m.kind === "request") {
          const parts = m.startLine.split(" ");
          const method = parts[0] || "";
          const url = parts.slice(1, -1).join(" ");
          if (ct === "application/ocsp-request" && m.body.length) {
            let parsed = null;
            let parseError = null;
            try { parsed = parseOcspMessage(m.body); } catch (e) { parseError = e.message; }
            ocspMessages.push({
              index: ocspMessages.length + 1,
              transport: "HTTP POST",
              flowLabel,
              method,
              url,
              host: m.headers.host || "",
              contentType: m.headers["content-type"] || "",
              rawBytes: m.body,
              parsed,
              parseError,
            });
          } else if (method === "GET" && url) {
            const getHit = tryDecodeGetOcspUrl(url);
            if (getHit) {
              ocspMessages.push({
                index: ocspMessages.length + 1,
                transport: "HTTP GET (Base64-URL)",
                flowLabel,
                method,
                url,
                host: m.headers.host || "",
                contentType: m.headers["content-type"] || "(GET URL)",
                rawBytes: getHit.rawBytes,
                parsed: getHit.parsed,
                parseError: null,
              });
            }
          }
        } else if (m.kind === "response" && ct === "application/ocsp-response" && m.body.length) {
          const parts = m.startLine.split(" ");
          const statusCode = parseInt(parts[1], 10);
          let parsed = null;
          let parseError = null;
          try { parsed = parseOcspMessage(m.body); } catch (e) { parseError = e.message; }
          ocspMessages.push({
            index: ocspMessages.length + 1,
            transport: "HTTP Response",
            flowLabel,
            statusCode: Number.isNaN(statusCode) ? null : statusCode,
            contentType: m.headers["content-type"] || "",
            rawBytes: m.body,
            parsed,
            parseError,
          });
        }
      }
    }
  }

  const warnings = [];
  if (encryptedTlsStreams.length) {
    warnings.push(
      `Detected ${encryptedTlsStreams.length} encrypted TLS/HTTPS stream(s) (${encryptedTlsStreams.map((s) => `${s.flowLabel} [${s.tlsVersion} ${s.recordType}]`).join("; ")}); encrypted HTTPS streams cannot be parsed without decryption.`
    );
  }
  if (!ocspMessages.length && !encryptedTlsStreams.length) {
    warnings.push("No plaintext HTTP application/ocsp-request, application/ocsp-response, or GET Base64-URL OCSP messages were found in the capture.");
  }

  return {
    format: container.format,
    packetCount: container.packets.length,
    tcpFlowCount: flowList.length,
    httpMessageCount,
    encryptedTlsStreams,
    ocspMessages,
    warnings,
    httpsNote: "Encrypted HTTPS/TLS streams cannot be parsed without decryption.",
  };
}

// ============================================================
// 证书加载与扩展提取（AIA / CRLDP / EKU / KeyBits）
// ============================================================
function resolveSingleCert(input, label) {
  if (input && typeof input === "object" && !(input instanceof Uint8Array) && !ArrayBuffer.isView(input) && !(input instanceof ArrayBuffer)) {
    if (input.der && input.subject && input.publicKey) return input;
  }
  const certs = loadCertificates(input, label);
  if (!certs.length) throw err(OCSP_ERROR_CODES.FORMAT, `${label}: no certificate found`);
  return certs[0];
}

function resolveCertPool(input, label) {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input.flatMap((item, idx) => resolveCertPool(item, `${label}[${idx}]`));
  }
  if (input && typeof input === "object" && !(input instanceof Uint8Array) && !ArrayBuffer.isView(input) && !(input instanceof ArrayBuffer)) {
    if (input.der && input.subject && input.publicKey) return [input];
  }
  if (typeof input === "string" && !input.trim()) return [];
  if (input instanceof Uint8Array && !input.length) return [];
  return loadCertificates(input, label);
}

function getSpkiKeyBitStringValue(cert) {
  const spki = readTlv(cert.publicKey.spki, 0, cert.publicKey.spki.length, `${cert.label}.SPKI`);
  const bit = spki.children && spki.children[1];
  if (!bit || bit.tag !== TAG.BIT_STRING || !bit.value.length || bit.value[0] !== 0) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${cert.label}: invalid SPKI subjectPublicKey BIT STRING`);
  }
  return bit.value.subarray(1);
}

function extractCertEkuOids(cert) {
  const ext = cert.extensions.find((e) => e.oid === OID.EKU);
  if (!ext) return null;
  const seq = readTlv(ext.valueDer, 0, ext.valueDer.length, `${cert.label}.EKU`);
  if (seq.end !== ext.valueDer.length || seq.tag !== TAG.SEQUENCE || !seq.children) {
    throw err(OCSP_ERROR_CODES.FORMAT, `${cert.label}: invalid extKeyUsage extension`);
  }
  return seq.children.map((c, i) => {
    if (c.tag !== TAG.OID) throw err(OCSP_ERROR_CODES.FORMAT, `${cert.label}: EKU[${i}] is not OID`);
    return decodeOid(c.value, `${cert.label}.EKU[${i}]`);
  });
}

function hasOcspNoCheckExt(cert) {
  return cert.extensions.some((e) => e.oid === OID.OCSP_NOCHECK);
}

/**
 * 提取证书的 AIA（OCSP / caIssuers）与 CRLDistributionPoints URI 列表。
 */
export function extractCertCdpAndAia(certInput) {
  const cert = resolveSingleCert(certInput, "certificate");
  const ocspUrls = [];
  const caIssuersUrls = [];
  const crlUrls = [];

  const aia = cert.extensions.find((e) => e.oid === OID.AIA);
  if (aia) {
    try {
      const seq = readTlv(aia.valueDer, 0, aia.valueDer.length, "AIA");
      for (const ad of seq.children || []) {
        if (ad.tag === TAG.SEQUENCE && ad.children && ad.children.length === 2 && ad.children[0].tag === TAG.OID) {
          const method = decodeOid(ad.children[0].value, "AIA.accessMethod");
          const loc = ad.children[1];
          if (loc.tag === 0x86) {
            const uri = asciiStr(loc.value).trim();
            if (method === OID.AD_OCSP && uri) ocspUrls.push(uri);
            else if (method === OID.AD_CA_ISSUERS && uri) caIssuersUrls.push(uri);
          }
        }
      }
    } catch {
      // Ignore malformed optional display extension
    }
  }

  const crldp = cert.extensions.find((e) => e.oid === OID.CRLDP);
  if (crldp) {
    try {
      const seq = readTlv(crldp.valueDer, 0, crldp.valueDer.length, "CRLDP");
      for (const dp of seq.children || []) {
        if (dp.tag !== TAG.SEQUENCE || !dp.children) continue;
        for (const field of dp.children) {
          if (field.tag === 0xa0 && field.children) {
            for (const nameChoice of field.children) {
              if (nameChoice.tag === 0xa0 && nameChoice.children) {
                for (const gn of nameChoice.children) {
                  if (gn.tag === 0x86) {
                    const uri = asciiStr(gn.value).trim();
                    if (uri) crlUrls.push(uri);
                  }
                }
              }
            }
          }
        }
      }
    } catch {
      // Ignore malformed optional display extension
    }
  }

  return { ocspUrls, caIssuersUrls, crlUrls };
}

// ============================================================
// OCSPRequest DER 构建（RFC 6960 §4.1.1 / RFC 8954）
// ============================================================
function derCtxExplicit(tagNum, innerNode) {
  return { tag: 0xa0 | tagNum, children: [innerNode] };
}

/**
 * 构建符合 RFC 6960 的 OCSPRequest DER（CertID 支持 sha1/sha256/sha384/sha512/sm3，可选 nonceBytes）。
 * @param {Uint8Array|ArrayBuffer|string} leafCertDer
 * @param {Uint8Array|ArrayBuffer|string} issuerCertDer
 * @param {string} [hashAlg="sha256"]
 * @param {Uint8Array|string|null} [nonceBytes]
 * @returns {Promise<Uint8Array>}
 */
export async function buildOcspRequestDer(leafCertDer, issuerCertDer, hashAlg = "sha256", nonceBytes = null) {
  const leaf = resolveSingleCert(leafCertDer, "leafCert");
  const issuer = resolveSingleCert(issuerCertDer, "issuerCert");
  const meta = normalizeHashAlg(hashAlg);

  const issuerKeyBytes = getSpkiKeyBitStringValue(issuer);
  const issuerNameHash = await computeDigest(meta, issuer.subject.der);
  const issuerKeyHash = await computeDigest(meta, issuerKeyBytes);

  const certIdNode = derSeq(
    derSeq(derOid(meta.arcs), derNull()),
    derOctetString(issuerNameHash),
    derOctetString(issuerKeyHash),
    derInt(leaf.serial)
  );
  const requestNode = derSeq(certIdNode);
  const requestListNode = derSeq(requestNode);

  const tbsChildren = [requestListNode];
  if (nonceBytes != null) {
    let nb;
    if (typeof nonceBytes === "string") {
      const clean = nonceBytes.trim().replace(/^0x/i, "").replace(/[\s:]/g, "");
      if (clean) nb = hexToBytes(clean);
      else nb = new Uint8Array(0);
    } else {
      nb = toUint8Array(nonceBytes, "nonceBytes");
    }
    if (!nb.length) {
      throw err(OCSP_ERROR_CODES.FORMAT, "OCSP nonceBytes must be non-empty when supplied");
    }
    const nonceExtnValue = derEncode(derOctetString(nb));
    const nonceExt = derSeq(
      derOid([1, 3, 6, 1, 5, 5, 7, 48, 1, 2]),
      derOctetString(nonceExtnValue)
    );
    tbsChildren.push(derCtxExplicit(2, derSeq(nonceExt)));
  }

  const tbsRequest = { tag: TAG.SEQUENCE, children: tbsChildren };
  return derEncode(derSeq(tbsRequest));
}

// ============================================================
// BasicOCSPResponse 签名验证与授权核验（RFC 6960 §4.2.2）
// ============================================================
function resolveAtMs(raw) {
  if (raw == null || String(raw).trim() === "") return { ms: Date.now(), source: "current time" };
  const s = String(raw).trim();
  if (/^\d{10}$/.test(s)) return { ms: Number(s) * 1000, source: `epoch ${s}` };
  if (/^\d{13}$/.test(s)) return { ms: Number(s), source: `epoch ms ${s}` };
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) {
    throw err(OCSP_ERROR_CODES.FORMAT, `Invalid verification timestamp: ${JSON.stringify(s)}`);
  }
  return { ms, source: "specified" };
}

function buildPkcs1Sha1Em(digest, k) {
  const diPrefix = hexToBytes("3021300906052b0e03021a05000414");
  const psLen = k - diPrefix.length - digest.length - 3;
  if (psLen < 8) throw err(OCSP_ERROR_CODES.OCSP_SIGNATURE, "RSA modulus too short for PKCS#1 v1.5");
  const em = new Uint8Array(k);
  em[0] = 0x00;
  em[1] = 0x01;
  em.fill(0xff, 2, 2 + psLen);
  em[2 + psLen] = 0x00;
  em.set(diPrefix, 3 + psLen);
  em.set(digest, 3 + psLen + diPrefix.length);
  return em;
}

async function verifyOcspSignatureWithCert(basicResp, responderCert, sm2Id = "auto", warnings = []) {
  const sigAlg = basicResp.signatureAlgorithm;
  const sigBytes = basicResp.signatureBytes;
  const tbsDer = basicResp.tbsResponseDataDer;

  // Legacy SHA-1 RSA/ECDSA fallback (with explicit warning)
  if (sigAlg.oid === OID.RSA_SHA1) {
    if (responderCert.publicKey.kind !== "rsa") {
      throw err(OCSP_ERROR_CODES.ALG_MISMATCH, `Signature algorithm ${sigAlg.name} mismatches responder key ${responderCert.publicKey.label}`);
    }
    const key = responderCert.publicKey;
    const k = Math.ceil(key.bits / 8);
    if (sigBytes.length !== k) throw err(OCSP_ERROR_CODES.OCSP_SIGNATURE, "RSA-SHA1 signature length mismatch");
    const s = bytesToBigInt(sigBytes);
    if (s <= 0n || s >= key.n) throw err(OCSP_ERROR_CODES.OCSP_SIGNATURE, "RSA-SHA1 signature integer out of range");
    const em = bigIntToBytes(modPow(s, key.e, key.n), k);
    const digest = await computeDigest(HASH_META_BY_KEY.sha1, tbsDer);
    const expected = buildPkcs1Sha1Em(digest, k);
    if (!bytesEqual(em, expected)) {
      throw err(OCSP_ERROR_CODES.OCSP_SIGNATURE, "OCSP BasicOCSPResponse RSA-SHA1 signature verification failed");
    }
    warnings.push("Legacy SHA-1 signature algorithm (sha1WithRSAEncryption) used in OCSP response");
    return { alg: "RSA PKCS#1 v1.5 / SHA-1 (legacy)", sm2Id: null };
  }

  if (sigAlg.oid === OID.ECDSA_SHA1) {
    if (responderCert.publicKey.kind !== "ecdsa") {
      throw err(OCSP_ERROR_CODES.ALG_MISMATCH, `Signature algorithm ${sigAlg.name} mismatches responder key ${responderCert.publicKey.label}`);
    }
    const sig = derToSig(sigBytes);
    if (sig.trailing) throw err(OCSP_ERROR_CODES.OCSP_SIGNATURE, "ECDSA signature has trailing DER bytes");
    const digest = await computeDigest(HASH_META_BY_KEY.sha1, tbsDer);
    const e = hashToE(digest, responderCert.publicKey.curveObj);
    const vr = ecdsaVerifyRaw(responderCert.publicKey.curveObj, responderCert.publicKey.Q, sig.r, sig.s, e);
    if (!vr.valid) throw err(OCSP_ERROR_CODES.OCSP_SIGNATURE, `OCSP ECDSA-SHA1 signature invalid: ${vr.reason || "equation mismatch"}`);
    warnings.push("Legacy SHA-1 signature algorithm (ecdsa-with-SHA1) used in OCSP response");
    return { alg: `ECDSA ${responderCert.publicKey.curveName} / SHA-1 (legacy)`, sm2Id: null };
  }

  // Modern algorithms: RSA SHA-256/384/512, ECDSA P-256/384/521, Ed25519, SM2-with-SM3
  const synthetic = {
    label: "BasicOCSPResponse",
    tbsDer,
    tbsSigAlg: sigAlg,
    sigAlg,
    signature: sigBytes,
  };
  try {
    return await verifyCertSignature(synthetic, responderCert, { sm2Id });
  } catch (e) {
    if (e instanceof X509VerifyError) {
      const mapped = e.code === "ALGORITHM_MISMATCH" ? OCSP_ERROR_CODES.ALG_MISMATCH
        : e.code === "UNKNOWN_ALGORITHM" ? OCSP_ERROR_CODES.UNKNOWN_ALG
        : OCSP_ERROR_CODES.OCSP_SIGNATURE;
      throw err(mapped, e.message);
    }
    throw e;
  }
}

async function responderMatchesId(cert, responderID) {
  if (responderID.type === "byName") {
    return sameName(cert.subject, responderID.name);
  }
  const target = responderID.keyHashBytes;
  const keyBits = getSpkiKeyBitStringValue(cert);
  if (target.length === 20) {
    const h1 = await computeDigest(HASH_META_BY_KEY.sha1, keyBits);
    if (bytesEqual(h1, target)) return true;
  } else if (target.length === 32) {
    const hSm3 = await computeDigest(HASH_META_BY_KEY.sm3, keyBits);
    if (bytesEqual(hSm3, target)) return true;
    const h256 = await computeDigest(HASH_META_BY_KEY.sha256, keyBits);
    if (bytesEqual(h256, target)) return true;
  }
  if (cert.ski && cert.ski.toLowerCase() === responderID.keyHashHex.toLowerCase()) {
    return true;
  }
  return false;
}

async function checkResponderAuthorization(respCert, issuerCert, atMs, sm2Id) {
  // Case A: Issuer CA itself signs OCSP response directly
  if (bytesEqual(respCert.der, issuerCert.der)) {
    return { mode: "direct-issuer", authorized: true, ekuOids: extractCertEkuOids(respCert), nocheck: hasOcspNoCheckExt(respCert) };
  }
  // Case B: Delegated OCSP responder (RFC 6960 §4.2.2.2)
  if (!sameName(respCert.issuer, issuerCert.subject)) {
    throw err(
      OCSP_ERROR_CODES.UNAUTHORIZED_RESPONDER,
      `Responder certificate (${respCert.subject.text}) is not issued by target CA (${issuerCert.subject.text})`
    );
  }
  try {
    await verifyCertSignature(respCert, issuerCert, { sm2Id });
  } catch (e) {
    throw err(
      OCSP_ERROR_CODES.UNAUTHORIZED_RESPONDER,
      `Delegated responder certificate signature failed against issuer CA: ${e.message}`
    );
  }
  if (atMs < respCert.notBefore.ms || atMs > respCert.notAfter.ms) {
    throw err(
      OCSP_ERROR_CODES.RESPONDER_EXPIRED,
      `Delegated responder certificate outside validity period [${fmtUtc(respCert.notBefore.ms)} .. ${fmtUtc(respCert.notAfter.ms)}] at ${fmtUtc(atMs)}`
    );
  }
  const ekuOids = extractCertEkuOids(respCert);
  if (!ekuOids || !ekuOids.includes(OID.OCSP_SIGNING_EKU)) {
    throw err(
      OCSP_ERROR_CODES.UNAUTHORIZED_RESPONDER,
      `Delegated responder certificate lacks required ExtendedKeyUsage id-kp-OCSPSigning (${OID.OCSP_SIGNING_EKU})`
    );
  }
  if (respCert.keyUsage.present && !respCert.keyUsage.names.includes("digitalSignature") && !respCert.keyUsage.names.includes("nonRepudiation")) {
    throw err(
      OCSP_ERROR_CODES.UNAUTHORIZED_RESPONDER,
      `Delegated responder certificate KeyUsage (${respCert.keyUsage.names.join(", ")}) omits digitalSignature/nonRepudiation`
    );
  }
  return {
    mode: "delegated-ocsp-signing",
    authorized: true,
    ekuOids,
    nocheck: hasOcspNoCheckExt(respCert),
  };
}

/**
 * 离线验证 OCSPResponse：
 * - 验证 BasicOCSPResponse 对 tbsResponseData 原始 DER 切片的签名（RSA / ECDSA / Ed25519 / SM2-with-SM3）
 * - 验证 CertID 匹配目标 leafCert + issuerCert
 * - 验证 Responder 授权（同签发 CA 直接签发 或 CA 直签且含 id-kp-OCSPSigning EKU 1.3.6.1.5.5.7.3.9）
 * - 验证时间窗 thisUpdate <= at <= nextUpdate
 * - 可选验证 trustAnchor 信任链（复用 x509Verify.js）
 * - 报告 certStatus: good / revoked(+time+reason) / unknown
 */
export async function verifyOcspResponseOffline({
  responseBytes,
  leafCert,
  issuerCert,
  responderCert = null,
  trustAnchor = null,
  at = "",
  sm2Id = "auto",
  expectedNonce = null,
} = {}) {
  const errors = [];
  const warnings = [];
  const timeInfo = resolveAtMs(at);

  const leaf = resolveSingleCert(leafCert, "leafCert");
  const issuer = resolveSingleCert(issuerCert, "issuerCert");
  if (!sameName(leaf.issuer, issuer.subject)) {
    errors.push({
      code: OCSP_ERROR_CODES.ISSUER_MISMATCH,
      message: `Leaf issuer (${leaf.issuer.text}) does not match issuerCert subject (${issuer.subject.text})`,
    });
  }

  let parsedResp;
  try {
    parsedResp = parseOcspMessage(responseBytes);
  } catch (e) {
    return {
      verdict: "FAIL",
      ok: false,
      responseValid: false,
      certStatus: null,
      trust: "UNTRUSTED",
      at: { ms: timeInfo.ms, iso: fmtUtc(timeInfo.ms), source: timeInfo.source },
      errors: [{ code: e.code || OCSP_ERROR_CODES.FORMAT, message: e.message }],
      warnings,
      parsedResponse: null,
    };
  }

  if (parsedResp.kind !== "OCSPResponse") {
    return {
      verdict: "FAIL",
      ok: false,
      responseValid: false,
      certStatus: null,
      trust: "UNTRUSTED",
      at: { ms: timeInfo.ms, iso: fmtUtc(timeInfo.ms), source: timeInfo.source },
      errors: [{ code: OCSP_ERROR_CODES.FORMAT, message: `Expected OCSPResponse, got ${parsedResp.kind}` }],
      warnings,
      parsedResponse: parsedResp,
    };
  }

  if (!parsedResp.responseStatus.successful || !parsedResp.basicResponse) {
    errors.push({
      code: OCSP_ERROR_CODES.OCSP_STATUS,
      message: `OCSPResponse status is ${parsedResp.responseStatus.name} (${parsedResp.responseStatus.code}), not successful(0)`,
    });
    return {
      verdict: "FAIL",
      ok: false,
      responseValid: false,
      certStatus: null,
      trust: "UNTRUSTED",
      at: { ms: timeInfo.ms, iso: fmtUtc(timeInfo.ms), source: timeInfo.source },
      errors,
      warnings,
      parsedResponse: parsedResp,
    };
  }

  const basic = parsedResp.basicResponse;
  const tbs = basic.tbsResponseData;

  // Optional Nonce echo check
  if (expectedNonce != null) {
    const expBytes = typeof expectedNonce === "string"
      ? hexToBytes(expectedNonce.replace(/^0x/i, "").replace(/[\s:]/g, ""))
      : toUint8Array(expectedNonce, "expectedNonce");
    if (!basic.nonceBytes || !bytesEqual(basic.nonceBytes, expBytes)) {
      errors.push({
        code: OCSP_ERROR_CODES.NONCE_MISMATCH,
        message: "OCSP response nonce missing or does not match request nonce",
      });
    }
  }

  // Optional trustAnchor chain check over issuerCert (+ anchor)
  let trust = "UNTRUSTED";
  let anchorResult = null;
  if (trustAnchor && String(trustAnchor).trim()) {
    const poolPems = [derToPem("CERTIFICATE", issuer.der)];
    for (const c of basic.certs) poolPems.push(derToPem("CERTIFICATE", c.der));
    anchorResult = await verifyX509(poolPems.join("\n"), {
      anchor: trustAnchor,
      at: timeInfo.iso,
      leaf: 1,
      sm2Id,
    });
    trust = anchorResult.trust;
    if (anchorResult.verdict !== "PASS") {
      for (const ae of anchorResult.errors) {
        errors.push({ code: ae.code, message: `Trust chain: ${ae.message}` });
      }
    }
  }

  // Locate responder certificate matching responderID
  const explicitRespCerts = resolveCertPool(responderCert, "responderCert");
  const candidatePool = explicitRespCerts.length
    ? explicitRespCerts
    : [...basic.certs, issuer];

  let matchedResponder = null;
  for (const cand of candidatePool) {
    if (await responderMatchesId(cand, tbs.responderID)) {
      matchedResponder = cand;
      break;
    }
  }

  if (!matchedResponder) {
    errors.push({
      code: explicitRespCerts.length ? OCSP_ERROR_CODES.RESPONDER_ID_MISMATCH : OCSP_ERROR_CODES.RESPONDER_NOT_FOUND,
      message: explicitRespCerts.length
        ? "Provided responderCert does not match OCSPResponse responderID"
        : "No embedded or issuer certificate matches OCSPResponse responderID",
    });
  }

  let authInfo = null;
  let sigVerifyInfo = null;
  if (matchedResponder) {
    try {
      authInfo = await checkResponderAuthorization(matchedResponder, issuer, timeInfo.ms, sm2Id);
    } catch (e) {
      errors.push({ code: e.code || OCSP_ERROR_CODES.UNAUTHORIZED_RESPONDER, message: e.message });
    }
    try {
      sigVerifyInfo = await verifyOcspSignatureWithCert(basic, matchedResponder, sm2Id, warnings);
    } catch (e) {
      errors.push({ code: e.code || OCSP_ERROR_CODES.OCSP_SIGNATURE, message: e.message });
    }
  }

  // Match SingleResponse CertID against target (leaf, issuer)
  const issuerKeyBytes = getSpkiKeyBitStringValue(issuer);
  const digestCache = new Map();
  let matchedSingle = null;

  for (const sr of tbs.responses) {
    const hMeta = HASH_META_BY_OID[sr.certID.hashAlgorithm.oid];
    if (!hMeta) continue;
    let cached = digestCache.get(hMeta.key);
    if (!cached) {
      cached = {
        nameHash: await computeDigest(hMeta, issuer.subject.der),
        keyHash: await computeDigest(hMeta, issuerKeyBytes),
      };
      digestCache.set(hMeta.key, cached);
    }
    if (
      bytesEqual(sr.certID.issuerNameHashBytes, cached.nameHash) &&
      bytesEqual(sr.certID.issuerKeyHashBytes, cached.keyHash) &&
      sr.certID.serialNumber === leaf.serial
    ) {
      matchedSingle = sr;
      break;
    }
  }

  if (!matchedSingle) {
    errors.push({
      code: OCSP_ERROR_CODES.CERT_ID_MISMATCH,
      message: `No SingleResponse CertID matches leaf serial 0x${leaf.serialHex} under issuer ${issuer.subject.text}`,
    });
  }

  // Check thisUpdate <= at <= nextUpdate
  let freshnessOk = false;
  if (matchedSingle) {
    freshnessOk = true;
    if (timeInfo.ms < matchedSingle.thisUpdate.ms) {
      freshnessOk = false;
      errors.push({
        code: OCSP_ERROR_CODES.NOT_YET_VALID,
        message: `OCSP response thisUpdate (${matchedSingle.thisUpdate.iso}) is after verification time (${fmtUtc(timeInfo.ms)})`,
      });
    }
    if (matchedSingle.nextUpdate) {
      if (timeInfo.ms > matchedSingle.nextUpdate.ms) {
        freshnessOk = false;
        errors.push({
          code: OCSP_ERROR_CODES.EXPIRED,
          message: `OCSP response expired: nextUpdate (${matchedSingle.nextUpdate.iso}) < verification time (${fmtUtc(timeInfo.ms)})`,
        });
      }
    } else {
      warnings.push("SingleResponse omits nextUpdate (per RFC 6960 §4.2.2.1, newer status info may always be available)");
    }
  }

  const responseValid = errors.length === 0;
  const certStatus = matchedSingle ? matchedSingle.certStatus.status : null;
  const revocationTime = matchedSingle?.certStatus?.revocationTime || null;
  const revocationReason = matchedSingle?.certStatus?.revocationReason || null;

  if (responseValid && certStatus === "revoked") {
    errors.push({
      code: OCSP_ERROR_CODES.REVOKED,
      message: `Certificate serial 0x${leaf.serialHex} is REVOKED at ${revocationTime?.iso || "unknown"}${revocationReason ? ` (${revocationReason.name})` : ""}`,
    });
  } else if (responseValid && certStatus === "unknown") {
    errors.push({
      code: OCSP_ERROR_CODES.STATUS_UNKNOWN,
      message: `OCSP responder reported certStatus = unknown for serial 0x${leaf.serialHex}`,
    });
  }

  const ok = responseValid && certStatus === "good";
  return {
    verdict: ok ? "PASS" : "FAIL",
    ok,
    responseValid,
    certStatus,
    revocationTime,
    revocationReason,
    trust,
    at: { ms: timeInfo.ms, iso: fmtUtc(timeInfo.ms), source: timeInfo.source },
    responder: matchedResponder ? {
      subject: matchedResponder.subject.text,
      serialHex: matchedResponder.serialHex,
      authorization: authInfo,
      signature: sigVerifyInfo,
    } : null,
    matchedSingleResponse: matchedSingle,
    freshnessOk,
    anchorResult,
    errors,
    warnings,
    parsedResponse: parsedResp,
  };
}

// ============================================================
// 综合吊销核验（默认 100% 离线；在线需显式 online + confirmNetwork 同意）
// ============================================================
function normalizeHttpUrl(rawUrl) {
  const s = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!s) return null;
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    throw err(OCSP_ERROR_CODES.URL_INVALID, `Invalid OCSP URL: ${JSON.stringify(s)}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw err(OCSP_ERROR_CODES.URL_INVALID, `OCSP URL must use http: or https: protocol (got ${parsed.protocol})`);
  }
  return parsed.href;
}

function normalizeCrlInputForX509(crl) {
  if (crl == null) return "";
  if (crl instanceof Uint8Array || ArrayBuffer.isView(crl) || crl instanceof ArrayBuffer) {
    const u8 = toUint8Array(crl, "CRL");
    if (!u8.length) return "";
    const head = asciiStr(u8.subarray(0, Math.min(64, u8.length))).trimStart();
    if (head.startsWith("-----BEGIN")) return TD_LATIN1.decode(u8);
    return bytesToHex(u8);
  }
  return String(crl).trim();
}

/**
 * 检查证书吊销状态：
 * - 默认 offline（online === false）：零网络请求；验证离线 CRL（复用 x509Verify.js）和/或离线 OCSPResponse。
 * - 在线模式（online === true）：必须注入 async confirmNetwork(reqInfo) 回调；
 *   缺失回调立即抛出 EBCTF_NETWORK_CONSENT_REQUIRED，拒绝则抛出 EBCTF_NETWORK_CONSENT_DENIED，
 *   绝不静默外发数据包。
 */
export async function checkCertRevocation({
  leafCert,
  issuerCert = null,
  crl = null,
  ocspResponse = null,
  ocspUrl = "",
  hashAlg = "sha256",
  at = "",
  sm2Id = "auto",
  online = false,
  confirmNetwork = null,
  fetchImpl = null,
  responderCert = null,
  trustAnchor = null,
  nonceBytes = null,
} = {}) {
  // 1. Fail-closed network consent redline check before any transport/URL resolution
  if (online === true && typeof confirmNetwork !== "function") {
    throw err(
      OCSP_ERROR_CODES.NET_CONSENT_REQUIRED,
      "EBCTF_NETWORK_CONSENT_REQUIRED: online OCSP check requires an explicit confirmNetwork(reqInfo) consent callback"
    );
  }

  const timeInfo = resolveAtMs(at);
  const leafPool = resolveCertPool(leafCert, "leafCert");
  if (!leafPool.length) {
    throw err(OCSP_ERROR_CODES.FORMAT, "leafCert is required");
  }
  const leaf = leafPool[0];

  const issuerPool = resolveCertPool(issuerCert, "issuerCert");
  let issuer = issuerPool[0] || null;
  if (!issuer && leafPool.length > 1) {
    issuer = leafPool.find((c, i) => i > 0 && sameName(c.subject, leaf.issuer)) || leafPool[1];
  }
  if (!issuer) {
    throw err(OCSP_ERROR_CODES.FORMAT, "issuerCert is required to verify CRL/OCSP revocation");
  }

  const { ocspUrls: aiaOcspUrls, caIssuersUrls, crlUrls } = extractCertCdpAndAia(leaf);
  const errors = [];
  const warnings = [];
  let trust = "UNTRUSTED";

  // 2. Offline CRL verification (reusing x509Verify.js)
  let crlResult = null;
  const crlText = normalizeCrlInputForX509(crl);
  if (crlText) {
    const seenCertHex = new Set();
    const bundlePems = [];
    for (const c of [leaf, ...issuerPool, ...leafPool.slice(1)]) {
      const k = bytesToHex(c.der);
      if (seenCertHex.has(k)) continue;
      seenCertHex.add(k);
      bundlePems.push(derToPem("CERTIFICATE", c.der));
    }
    const x509Res = await verifyX509(bundlePems.join("\n"), {
      anchor: trustAnchor || undefined,
      at: timeInfo.iso,
      leaf: 1,
      crl: crlText,
      sm2Id,
    });
    if (trustAnchor) trust = x509Res.trust;
    for (const w of x509Res.warnings || []) warnings.push(w);

    const crlChecks = x509Res.checks?.crl || [];
    const crlSigValid = crlChecks.length > 0 && crlChecks.every((c) => c.sigOk);
    const revokedHits = crlChecks.flatMap((c) => c.revokedHits || []);
    const crlErrors = (x509Res.errors || []).filter((e) => {
      // When no trustAnchor was supplied and issuer is an intermediate CA, do not treat missing parent root as CRL failure
      if (!trustAnchor && e.code === "CHAIN_BROKEN") {
        warnings.push(`Chain note (no trustAnchor supplied): ${e.message}`);
        return false;
      }
      return true;
    });
    for (const e of crlErrors) errors.push(e);

    crlResult = {
      checked: true,
      sigValid: crlSigValid,
      revoked: revokedHits.length > 0,
      revokedHits,
      checks: crlChecks,
      x509Verdict: x509Res.verdict,
      errors: crlErrors,
    };
  }

  // 3. Offline OCSPResponse verification (if provided)
  let ocspResult = null;
  if (ocspResponse != null && (typeof ocspResponse !== "string" || ocspResponse.trim() !== "")) {
    const hasBytes = (ocspResponse instanceof Uint8Array || ArrayBuffer.isView(ocspResponse) || ocspResponse instanceof ArrayBuffer)
      ? ocspResponse.byteLength > 0
      : true;
    if (hasBytes) {
      ocspResult = await verifyOcspResponseOffline({
        responseBytes: ocspResponse,
        leafCert: leaf,
        issuerCert: issuer,
        responderCert,
        trustAnchor,
        at: timeInfo.iso,
        sm2Id,
        expectedNonce: nonceBytes,
      });
      if (trustAnchor) trust = ocspResult.trust;
      for (const w of ocspResult.warnings) warnings.push(w);
      for (const e of ocspResult.errors) errors.push(e);
    }
  }

  // 4. Online OCSP query (STRICTLY gated by online === true AND confirmNetwork(reqInfo) === true)
  let onlineQuery = null;
  if (online === true) {
    const candidateUrl = (ocspUrl && String(ocspUrl).trim()) || aiaOcspUrls[0] || "";
    const validatedUrl = normalizeHttpUrl(candidateUrl);
    if (!validatedUrl) {
      throw err(
        OCSP_ERROR_CODES.URL_MISSING,
        "EBCTF_OCSP_URL_MISSING: no ocspUrl provided and leaf certificate has no HTTP(S) AIA id-ad-ocsp URI"
      );
    }

    const hashMeta = normalizeHashAlg(hashAlg);
    const reqDer = await buildOcspRequestDer(leaf, issuer, hashMeta.key, nonceBytes);
    const reqParsed = parseOcspMessage(reqDer);
    const cid = reqParsed.tbsRequest.requests[0].certID;
    const reqInfo = {
      url: validatedUrl,
      method: "POST",
      payloadSummary:
        `OCSPRequest DER (${reqDer.length} bytes, Content-Type: application/ocsp-request) | ` +
        `hash=${hashMeta.label}, serial=0x${cid.serialHex}, issuerNameHash=${cid.issuerNameHash.slice(0, 16)}…, issuerKeyHash=${cid.issuerKeyHash.slice(0, 16)}…`,
      purpose: "Query OCSP responder for live certificate revocation status (RFC 6960 / GM/T 0015)",
      riskNote:
        "Sending this request discloses your IP address, query timestamp, and the target certificate's issuer hashes and serial number to the remote OCSP responder.",
    };

    let consented = false;
    try {
      consented = (await confirmNetwork(reqInfo)) === true;
    } catch {
      consented = false;
    }
    if (!consented) {
      throw err(
        OCSP_ERROR_CODES.NET_CONSENT_DENIED,
        "EBCTF_NETWORK_CONSENT_DENIED: user declined outbound OCSP network request"
      );
    }

    const transport = typeof fetchImpl === "function"
      ? fetchImpl
      : (typeof globalThis.fetch === "function" ? globalThis.fetch.bind(globalThis) : null);
    if (!transport) {
      throw err(OCSP_ERROR_CODES.FETCH_UNAVAILABLE, "EBCTF_FETCH_UNAVAILABLE: no fetch implementation available");
    }

    const resp = await transport(validatedUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/ocsp-request",
        "Accept": "application/ocsp-response",
      },
      body: reqDer,
    });
    if (!resp || !resp.ok) {
      const code = resp ? `${resp.status} ${resp.statusText || ""}`.trim() : "no response";
      throw err(OCSP_ERROR_CODES.HTTP_ERROR, `OCSP HTTP request failed: ${code}`);
    }
    const respBytes = new Uint8Array(await resp.arrayBuffer());
    const onlineOcspRes = await verifyOcspResponseOffline({
      responseBytes: respBytes,
      leafCert: leaf,
      issuerCert: issuer,
      responderCert,
      trustAnchor,
      at: timeInfo.iso,
      sm2Id,
      expectedNonce: nonceBytes,
    });
    onlineQuery = {
      url: validatedUrl,
      method: "POST",
      requestBytes: reqDer.length,
      responseBytes: respBytes.length,
      hashAlg: hashMeta.key,
    };
    ocspResult = onlineOcspRes;
    if (trustAnchor) trust = onlineOcspRes.trust;
    for (const w of onlineOcspRes.warnings) warnings.push(w);
    for (const e of onlineOcspRes.errors) errors.push(e);
  }

  // 5. Aggregate final status & verdict (fail-closed if no revocation evidence was checked)
  if (!crlResult && !ocspResult) {
    errors.push({
      code: OCSP_ERROR_CODES.NO_EVIDENCE,
      message: "Offline mode: no CRL or OCSPResponse provided (and online query is disabled); cannot verify revocation status.",
    });
  }

  let status = "unknown";
  if ((crlResult && crlResult.revoked) || (ocspResult && ocspResult.responseValid && ocspResult.certStatus === "revoked")) {
    status = "revoked";
  } else if (errors.length === 0 && (
    (ocspResult && ocspResult.ok && ocspResult.certStatus === "good") ||
    (crlResult && crlResult.sigValid && !crlResult.revoked && (!ocspResult || (ocspResult.ok && ocspResult.certStatus === "good")))
  )) {
    status = "good";
  }

  const verdict = errors.length === 0 && status === "good" ? "PASS" : "FAIL";
  return {
    verdict,
    ok: verdict === "PASS",
    status,
    trust,
    online: online === true,
    at: { ms: timeInfo.ms, iso: fmtUtc(timeInfo.ms), source: timeInfo.source },
    leaf: { subject: leaf.subject.text, issuer: leaf.issuer.text, serialHex: leaf.serialHex },
    issuer: { subject: issuer.subject.text, serialHex: issuer.serialHex },
    aiaOcspUrls,
    caIssuersUrls,
    crlUrls,
    crlResult,
    ocspResult,
    onlineQuery,
    errors,
    warnings,
  };
}

// ============================================================
// 报告格式化与 op 执行入口
// ============================================================
function formatOcspMessageLines(parsed, prefix = "") {
  const out = [];
  if (parsed.kind === "OCSPRequest") {
    const r = parsed.tbsRequest;
    out.push(`${prefix}Type              : OCSPRequest (RFC 6960 / GM/T 0015)`);
    out.push(`${prefix}Version           : v${r.version} (0x${r.rawVersion.toString(16)})`);
    if (r.requestorName) out.push(`${prefix}Requestor Name    : ${r.requestorName}`);
    out.push(`${prefix}Request Count     : ${r.requests.length}`);
    r.requests.forEach((item, i) => {
      const c = item.certID;
      out.push(`${prefix}  [Request #${i + 1}]`);
      out.push(`${prefix}    Hash Algorithm  : ${c.hashAlgorithm.name} (${c.hashAlgorithm.oid})`);
      out.push(`${prefix}    Issuer NameHash : ${c.issuerNameHash.toUpperCase()}`);
      out.push(`${prefix}    Issuer KeyHash  : ${c.issuerKeyHash.toUpperCase()}`);
      out.push(`${prefix}    Serial Number   : 0x${c.serialHex.toUpperCase()} (${c.serialNumber})`);
    });
    if (r.requestExtensions.length) {
      out.push(`${prefix}Request Extensions:`);
      for (const ext of r.requestExtensions) {
        out.push(`${prefix}  - ${ext.name} (${ext.oid})${ext.critical ? " [critical]" : ""}: ${ext.nonceHex ? `nonce=${ext.nonceHex}` : ext.valueHex}`);
      }
    }
    if (parsed.signature) {
      out.push(`${prefix}Optional Signature: ${parsed.signature.signatureAlgorithm.name} (${parsed.signature.signatureBytes.length} bytes, ${parsed.signature.certs.length} embedded cert(s))`);
    }
    return out;
  }

  // OCSPResponse
  out.push(`${prefix}Type              : OCSPResponse (RFC 6960 / GM/T 0015)`);
  out.push(`${prefix}Response Status   : ${parsed.responseStatus.name} (0x${parsed.responseStatus.code.toString(16)})`);
  if (!parsed.basicResponse) return out;
  const b = parsed.basicResponse;
  const tbs = b.tbsResponseData;
  out.push(`${prefix}Response Type     : ${parsed.responseTypeName} (${parsed.responseType})`);
  out.push(`${prefix}Version           : v${tbs.version} (0x${tbs.rawVersion.toString(16)})`);
  out.push(
    tbs.responderID.type === "byName"
      ? `${prefix}Responder ID      : byName (${tbs.responderID.name.text})`
      : `${prefix}Responder ID      : byKey (${tbs.responderID.keyHashHex.toUpperCase()})`
  );
  out.push(`${prefix}Produced At       : ${tbs.producedAt.iso} (${tbs.producedAt.raw})`);
  out.push(`${prefix}SingleResponses   : ${tbs.responses.length}`);
  tbs.responses.forEach((sr, i) => {
    const c = sr.certID;
    out.push(`${prefix}  [Response #${i + 1}]`);
    out.push(`${prefix}    Hash Algorithm  : ${c.hashAlgorithm.name} (${c.hashAlgorithm.oid})`);
    out.push(`${prefix}    Issuer NameHash : ${c.issuerNameHash.toUpperCase()}`);
    out.push(`${prefix}    Issuer KeyHash  : ${c.issuerKeyHash.toUpperCase()}`);
    out.push(`${prefix}    Serial Number   : 0x${c.serialHex.toUpperCase()} (${c.serialNumber})`);
    out.push(`${prefix}    Cert Status     : ${sr.certStatus.status}`);
    if (sr.certStatus.status === "revoked") {
      out.push(`${prefix}    Revocation Time : ${sr.certStatus.revocationTime.iso} (${sr.certStatus.revocationTime.raw})`);
      if (sr.certStatus.revocationReason) {
        out.push(`${prefix}    RevocationReason: ${sr.certStatus.revocationReason.name} (0x${sr.certStatus.revocationReason.code.toString(16)})`);
      }
    }
    out.push(`${prefix}    This Update     : ${sr.thisUpdate.iso} (${sr.thisUpdate.raw})`);
    out.push(`${prefix}    Next Update     : ${sr.nextUpdate ? `${sr.nextUpdate.iso} (${sr.nextUpdate.raw})` : "(absent)"}`);
  });
  if (tbs.responseExtensions.length) {
    out.push(`${prefix}ResponseExtensions:`);
    for (const ext of tbs.responseExtensions) {
      out.push(`${prefix}  - ${ext.name} (${ext.oid})${ext.critical ? " [critical]" : ""}: ${ext.nonceHex ? `nonce=${ext.nonceHex}` : ext.valueHex}`);
    }
  }
  out.push(`${prefix}Signature Alg     : ${b.signatureAlgorithm.name} (${b.signatureAlgorithm.oid})`);
  out.push(`${prefix}Signature Value   : ${b.signatureBytes.length} bytes (${b.signatureHex.slice(0, 64)}${b.signatureHex.length > 64 ? "…" : ""})`);
  out.push(`${prefix}Embedded Certs    : ${b.certs.length}`);
  b.certs.forEach((c, i) => {
    out.push(`${prefix}  [Cert #${i + 1}] ${c.subject.text} | issuer=${c.issuer.text} | serial=0x${c.serialHex.toUpperCase()}`);
  });
  return out;
}

export function ocspParseRun(text, p = {}) {
  const rb = p?.rawBytes;
  const rawBytes = rb != null
    ? (rb instanceof Uint8Array ? rb : ArrayBuffer.isView(rb) ? new Uint8Array(rb.buffer, rb.byteOffset, rb.byteLength) : new Uint8Array(rb))
    : null;

  let bytes = null;
  if (rawBytes && rawBytes.length) {
    bytes = rawBytes;
  } else {
    const trimmed = String(text ?? "").trim();
    if (!trimmed) throw err(OCSP_ERROR_CODES.FORMAT, "Input is empty: provide OCSP DER/Hex/Base64/PEM or PCAP/PCAPNG capture");
    // Try PCAP/PCAPNG text hex/base64 detection first if magic matches
    const compactHex = trimmed.replace(/^0x/i, "").replace(/[\s:]/g, "");
    if (/^[0-9a-fA-F]+$/.test(compactHex) && compactHex.length >= 8 && compactHex.length % 2 === 0) {
      bytes = hexToBytes(compactHex);
    } else if (!trimmed.includes("-----BEGIN") && /^[A-Za-z0-9+/_=\s-]+$/.test(trimmed)) {
      bytes = b64ToBytes(trimmed);
    } else {
      bytes = normalizeOcspText(trimmed, "OCSP/PCAP input");
    }
  }

  const containerFmt = detectContainerMagic(bytes);
  if (containerFmt) {
    const cap = extractOcspFromPcap(bytes);
    const lines = [
      `OCSP Traffic Extraction (${cap.format.toUpperCase()}, ${cap.packetCount} packet(s), ${cap.tcpFlowCount} TCP flow(s), ${cap.httpMessageCount} HTTP message(s))`,
      `Extracted OCSP Messages: ${cap.ocspMessages.length}`,
      `Encrypted TLS/HTTPS Streams: ${cap.encryptedTlsStreams.length}`,
    ];
    if (cap.encryptedTlsStreams.length) {
      lines.push("", "[HTTPS / TLS Notice]");
      lines.push("Encrypted HTTPS/TLS streams cannot be parsed without decryption.");
      for (const s of cap.encryptedTlsStreams) {
        lines.push(`  - ${s.flowLabel} (${s.tlsVersion} ${s.recordType})`);
      }
    }
    const files = [];
    for (const msg of cap.ocspMessages) {
      lines.push("", `=== OCSP #${msg.index} [${msg.transport}] ${msg.flowLabel} ===`);
      if (msg.url) lines.push(`URL: ${msg.url}`);
      if (msg.host) lines.push(`Host: ${msg.host}`);
      if (msg.statusCode != null) lines.push(`HTTP Status: ${msg.statusCode}`);
      if (msg.contentType) lines.push(`Content-Type: ${msg.contentType}`);
      if (msg.parseError) {
        lines.push(`Parse Error: ${msg.parseError}`);
      } else if (msg.parsed) {
        lines.push(...formatOcspMessageLines(msg.parsed));
        const suffix = msg.parsed.kind === "OCSPRequest" ? "request.der" : "response.der";
        const mime = msg.parsed.kind === "OCSPRequest" ? "application/ocsp-request" : "application/ocsp-response";
        files.push({ name: `ocsp_${msg.index}_${suffix}`, mime, bytes: msg.rawBytes });
      }
    }
    if (cap.warnings.length) {
      lines.push("", "[Warnings]");
      cap.warnings.forEach((w, i) => lines.push(`  ${i + 1}. ${w}`));
    }
    return files.length ? { text: lines.join("\n"), files } : lines.join("\n");
  }

  const parsed = parseOcspMessage(bytes);
  const lines = formatOcspMessageLines(parsed);
  const fileName = parsed.kind === "OCSPRequest" ? "ocsp_request.der" : "ocsp_response.der";
  const mime = parsed.kind === "OCSPRequest" ? "application/ocsp-request" : "application/ocsp-response";
  return {
    text: lines.join("\n"),
    files: [{ name: fileName, mime, bytes: parsed.der }],
  };
}

export function formatRevocationReport(res) {
  const out = [
    "X.509 Certificate Revocation Check (RFC 6960 / RFC 5280 / GM/T 0015)",
    `Verdict           : ${res.verdict}`,
    `Revocation Status : ${res.status}`,
    `Trust             : ${res.trust}`,
    `Mode              : ${res.online ? "online (consent granted)" : "offline (zero network requests)"}`,
    `Verified At       : ${res.at.iso} (${res.at.source})`,
    "",
    `Leaf Certificate  : ${res.leaf.subject} (serial 0x${res.leaf.serialHex.toUpperCase()})`,
    `Issuer Certificate: ${res.issuer.subject} (serial 0x${res.issuer.serialHex.toUpperCase()})`,
    `AIA OCSP URLs     : ${res.aiaOcspUrls.length ? res.aiaOcspUrls.join(", ") : "(none)"}`,
    `CRL Dist Points   : ${res.crlUrls.length ? res.crlUrls.join(", ") : "(none)"}`,
  ];

  if (res.onlineQuery) {
    out.push("", "[Online OCSP Query]");
    out.push(`  URL             : ${res.onlineQuery.url}`);
    out.push(`  Method          : ${res.onlineQuery.method} (${res.onlineQuery.hashAlg})`);
    out.push(`  Bytes           : sent ${res.onlineQuery.requestBytes} B / received ${res.onlineQuery.responseBytes} B`);
  }

  if (res.crlResult) {
    out.push("", "[Offline CRL Verification]");
    out.push(`  CRL Signature   : ${res.crlResult.sigValid ? "VALID" : "INVALID"}`);
    out.push(`  Revoked Match   : ${res.crlResult.revoked ? "YES (REVOKED)" : "NO"}`);
  }

  if (res.ocspResult) {
    out.push("", "[OCSP Response Verification]");
    out.push(`  Response Valid  : ${res.ocspResult.responseValid ? "YES" : "NO"}`);
    out.push(`  Cert Status     : ${res.ocspResult.certStatus || "(unavailable)"}`);
    out.push(`  Freshness       : ${res.ocspResult.freshnessOk ? "VALID (thisUpdate <= at <= nextUpdate)" : "INVALID / UNCHECKED"}`);
    if (res.ocspResult.revocationTime) {
      out.push(`  Revocation Time : ${res.ocspResult.revocationTime.iso}`);
    }
    if (res.ocspResult.revocationReason) {
      out.push(`  RevocationReason: ${res.ocspResult.revocationReason.name} (0x${res.ocspResult.revocationReason.code.toString(16)})`);
    }
    if (res.ocspResult.responder) {
      out.push(`  Responder       : ${res.ocspResult.responder.subject} (${res.ocspResult.responder.authorization?.mode || "unknown"})`);
      if (res.ocspResult.responder.signature) {
        out.push(`  Signature       : ${res.ocspResult.responder.signature.alg}`);
      }
    }
  }

  if (res.errors.length) {
    out.push("", `[Errors] (${res.errors.length})`);
    res.errors.forEach((e, i) => out.push(`  ${i + 1}. [${e.code}] ${e.message}`));
  } else {
    out.push("", "[Errors] None");
  }

  if (res.warnings.length) {
    out.push("", `[Warnings] (${res.warnings.length})`);
    res.warnings.forEach((w, i) => out.push(`  ${i + 1}. ${w}`));
  }
  return out.join("\n");
}

export async function certRevocationCheckRun(text, p = {}) {
  const params = p || {};
  const rb = params.rawBytes;
  const rawBytes = rb != null
    ? (rb instanceof Uint8Array ? rb : ArrayBuffer.isView(rb) ? new Uint8Array(rb.buffer, rb.byteOffset, rb.byteLength) : new Uint8Array(rb))
    : null;
  const leafInput = (rawBytes && rawBytes.length) ? rawBytes : text;

  const res = await checkCertRevocation({
    leafCert: leafInput,
    issuerCert: params.issuerCert,
    crl: params.crl,
    ocspResponse: params.ocspResponse,
    ocspUrl: params.ocspUrl,
    hashAlg: params.hashAlg || "sha256",
    at: params.at || "",
    sm2Id: params.sm2Id ?? "auto",
    online: params.online === true,
    confirmNetwork: params.confirmNetwork,
    fetchImpl: params.fetchImpl,
    responderCert: params.responderCert,
    trustAnchor: params.trustAnchor,
    nonceBytes: params.nonceBytes,
  });
  return formatRevocationReport(res);
}

// ============================================================
// 注册 op 1: ocspParse & op 2: certRevocationCheck
// ============================================================
register({
  id: "ocspParse",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:cryptography", "purpose:analysis", "data:bytes"],
  cat: "asym",
  acceptsBytes: true,
  name: "OCSP 报文与流量解析",
  desc: "解析 ASN.1 DER/PEM/Hex/Base64 格式的 OCSPRequest 与 OCSPResponse（RFC 6960 / GM/T 0015），并支持从 PCAP/PCAPNG 提取明文 HTTP OCSP 请求（POST/GET Base64-URL）与响应；对加密 HTTPS 流显式标注无法未解密解析。",
  params: [],
  run: ocspParseRun,
});

register({
  id: "certRevocationCheck",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "verify" },
  tags: ["domain:cryptography", "purpose:authentication", "data:bytes"],
  cat: "asym",
  acceptsBytes: true,
  noAuto: true,
  autoRun: false,
  name: "证书吊销状态核验（CRL / OCSP）",
  desc: "默认 100% 离线核验 X.509 证书吊销状态：支持离线 CRL 验签与吊销比对、离线 BasicOCSPResponse 验签（RSA / ECDSA / Ed25519 / SM2-with-SM3）、Responder 授权（CA 直签或 id-kp-OCSPSigning EKU）及时间窗检查；在线 OCSP 查询默认关闭，开启时必须经联网确认弹窗同意后方可发送请求。",
  params: [
    {
      acceptFile: "text",
      key: "issuerCert",
      label: "签发者 CA 证书（PEM 或 DER hex）",
      labelKey: "param.certRevocationCheck.issuerCert",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- …",
    },
    {
      acceptFile: "text",
      key: "crl",
      label: "离线 CRL（可选，PEM 或 DER hex）",
      labelKey: "param.certRevocationCheck.crl",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN X509 CRL----- …",
    },
    {
      acceptFile: "text",
      key: "ocspResponse",
      label: "离线 OCSPResponse（可选，Base64 / Hex / PEM）",
      labelKey: "param.certRevocationCheck.ocspResponse",
      type: "textarea",
      default: "",
      placeholder: "MII... 或 3082...",
    },
    {
      key: "ocspUrl",
      label: "在线 OCSP URL（留空则尝试读取叶子证书 AIA）",
      labelKey: "param.certRevocationCheck.ocspUrl",
      type: "text",
      default: "",
      placeholder: "http://ocsp.example.test/ocsp",
    },
    {
      key: "hashAlg",
      label: "CertID 哈希算法",
      labelKey: "param.certRevocationCheck.hashAlg",
      type: "select",
      default: "sha256",
      options: [
        { value: "sha256", label: "SHA-256" },
        { value: "sm3", label: "SM3 (GM/T 0015)" },
        { value: "sha1", label: "SHA-1" },
        { value: "sha384", label: "SHA-384" },
        { value: "sha512", label: "SHA-512" },
      ],
    },
    {
      key: "at",
      label: "验证时刻（ISO 8601 / epoch 秒，留空=当前）",
      labelKey: "param.certRevocationCheck.at",
      type: "text",
      default: "",
      placeholder: "2026-12-05T08:00:00Z",
    },
    {
      key: "sm2Id",
      label: "SM2 签名者标识 ID（auto 自动匹配 GM/T 0009 与空 ID）",
      labelKey: "param.certRevocationCheck.sm2Id",
      type: "text",
      default: "auto",
    },
    {
      key: "online",
      label: "启用在线 OCSP 查询（默认关闭；必须通过联网确认回调）",
      labelKey: "param.certRevocationCheck.online",
      type: "bool",
      default: false,
    },
  ],
  run: certRevocationCheckRun,
});
