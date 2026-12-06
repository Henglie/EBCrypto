/*
 * ofdSealVerify.js — OFD / PDF 电子印章与签章离线验签（pure JS，零 UI 依赖，零外发）。
 *
 * 支持范围：
 *   1. OFD 电子印章（GB/T 33190-2016 + GM/T 0031-2014 v1 与 GB/T 38540-2020 v4）：
 *      - 纯 JS ZIP 解析（Stored / Deflate，复用 zipRepair + pcapDeep.inflateRaw）；
 *      - 遍历 OFD.xml → Signatures.xml → 每份 Signature.xml + SignedValue.dat；
 *      - 逐条校验 <Reference FileRef CheckMethod> 文件摘要（SM3 / SHA-256 / SHA-1 / SHA-384 / SHA-512）；
 *      - 校验 Signature.xml 原始字节与 SES_Signature.toSign.dataHash 一致；
 *      - 解析 v1（GM/T 0031-2014）与 v4（GB/T 38540-2020）SESeal / SES_Signature ASN.1 DER；
 *      - 验签 SESeal（制章人证书对 eSealInfo 原切片签名：SM2-with-SM3 / RSA / ECDSA）；
 *      - 验签 SES_Signature（签章人证书对 toSign 原切片签名）并核对 certList 授权（DER 证书或摘要列表）；
 *      - 校验印章有效期窗口（validStart <= signTime <= validEnd）与证书有效期/可选信任锚证书链；
 *      - 提取印章图像字节（PNG / SVG / GIF / JPG / BMP / OFD），输出可下载/预览产物。
 *   2. PDF 电子签章（ISO 32000-1 / ISO 32000-2 / PAdES / 国密 PDF）：
 *      - 扫描增量更新中的全部 /ByteRange [a b c d] 与 /Contents <hex> 签章字典；
 *      - 校验 ByteRange 区间合法性（从 0 起、/Contents 严格位于空洞 [a+b, c) 内、末签覆盖至文件尾）；
 *      - 切分精确 CMS/PKCS#7 TLV（校验尾部全 0 填充），复用 cmsVerify 验签 RSA / ECDSA / SM2-with-SM3；
 *      - 同时兼容在 /Contents 内直嵌 SES_Signature 的国密 PDF 签章；
 *      - 支持可选信任锚证书链验证（复用 x509Verify）。
 *   3. 独立 SignedValue.dat（SES_Signature）或 SESeal ASN.1 DER/Base64/Hex 检验与验签。
 *
 * 复用：sm2 / hashExt(sm3) / x509Verify / cmsVerify / zipRepair / pcapDeep / ecdsa /
 *       primeGen / bytesIo / shaExt / productResult / smModuleGate / limitGuard。
 */
import { register } from "./registry.js";
import { ensureSmModuleReady, sha256HexBytes } from "./smModuleGate.js";
import { sm3Bytes } from "./hashExt.js";
import { sm2Verify } from "./sm2.js";
import { ecdsaVerifyRaw, derToSig, hashToE } from "./ecdsa.js";
import { modPow } from "./primeGen.js";
import { inflateRaw } from "./pcapDeep.js";
import { findEocd, crc32Bytes } from "./zipRepair.js";
import { parseCertificate, verifyX509 } from "./x509Verify.js";
import { parseCmsDer, verifyParsedCms, parseCertificateBundle } from "./cmsVerify.js";
import { hexToBytes, bytesToHex, b64ToBytes, bytesToB64, decodeUtf8Lossy } from "./bytesIo.js";
import { sha1Hex, sha256Hex } from "./shaExt.js";
import { sniffImageMime } from "./productResult.js";
import { checkLimit, isLimitError } from "./limitGuard.js";

const TE = new TextEncoder();
const TD_LATIN1 = new TextDecoder("latin1");

const MAX_ZIP_ENTRIES = 10000;
const MAX_ZIP_ENTRY_SOFT = 64 * 1024 * 1024;
const MAX_ZIP_ENTRY_HARD = 256 * 1024 * 1024;
const MAX_ZIP_TOTAL_SOFT = 128 * 1024 * 1024;
const MAX_ZIP_TOTAL_HARD = 512 * 1024 * 1024;

export const SEAL_ERROR_CODES = Object.freeze({
  EMPTY_INPUT: "EMPTY_INPUT",
  FORMAT_ERROR: "FORMAT_ERROR",
  UNKNOWN_FORMAT: "UNKNOWN_FORMAT",
  ZIP_ERROR: "ZIP_ERROR",
  ZIP_CRC_ERROR: "ZIP_CRC_ERROR",
  XML_ERROR: "XML_ERROR",
  MISSING_SIGNATURES: "MISSING_SIGNATURES",
  MISSING_FILE_REF: "MISSING_FILE_REF",
  REFERENCE_DIGEST_MISMATCH: "REFERENCE_DIGEST_MISMATCH",
  DATA_HASH_MISMATCH: "DATA_HASH_MISMATCH",
  UNSUPPORTED_DIGEST_ALG: "UNSUPPORTED_DIGEST_ALG",
  UNSUPPORTED_SIG_ALG: "UNSUPPORTED_SIG_ALG",
  CERT_PARSE_ERROR: "CERT_PARSE_ERROR",
  SEAL_SIGNATURE_INVALID: "SEAL_SIGNATURE_INVALID",
  SIGNER_SIGNATURE_INVALID: "SIGNER_SIGNATURE_INVALID",
  UNAUTHORIZED_SIGNER: "UNAUTHORIZED_SIGNER",
  SEAL_EXPIRED: "SEAL_EXPIRED",
  SEAL_NOT_YET_VALID: "SEAL_NOT_YET_VALID",
  SEAL_VALIDITY_INVALID: "SEAL_VALIDITY_INVALID",
  CERT_EXPIRED: "CERT_EXPIRED",
  CERT_NOT_YET_VALID: "CERT_NOT_YET_VALID",
  TRUST_CHAIN_FAILED: "TRUST_CHAIN_FAILED",
  PDF_ERROR: "PDF_ERROR",
  PDF_BYTERANGE_INVALID: "PDF_BYTERANGE_INVALID",
  PDF_TRAILING_MODIFICATION: "PDF_TRAILING_MODIFICATION",
  CMS_ERROR: "CMS_ERROR",
  LIMIT_EXCEEDED: "LIMIT_EXCEEDED",
});

// ============================================================
// 基础字节与编码工具
// ============================================================

function ctEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function concatBytes(...parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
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
  if (x !== 0n) throw new Error("integer overflow for target byte length");
  return out;
}

function bitLength(v) {
  return v <= 0n ? 0 : v.toString(2).length;
}

function asciiStr(b) {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}

function derToPemCert(derBytes) {
  const b64 = bytesToB64(derBytes);
  const lines = [];
  for (let i = 0; i < b64.length; i += 64) lines.push(b64.slice(i, i + 64));
  return `-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----`;
}

function fmtUtcIso(ms) {
  if (!Number.isFinite(ms)) return "(invalid time)";
  try {
    return new Date(ms).toISOString().replace(".000Z", "Z");
  } catch {
    return String(ms);
  }
}

function rawBytesFromParam(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  if (b instanceof Uint8Array) return b;
  if (ArrayBuffer.isView(b)) return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  if (b instanceof ArrayBuffer) return new Uint8Array(b);
  return Uint8Array.from(b);
}

function looksBinaryPayload(u8) {
  if (!u8 || !u8.length) return false;
  if (u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4b) return true;
  if (u8[0] === 0x30) return true;
  const head = asciiStr(u8.subarray(0, Math.min(1024, u8.length)));
  if (head.includes("%PDF-")) return true;
  const sample = Math.min(256, u8.length);
  for (let i = 0; i < sample; i++) {
    const c = u8[i];
    if (c < 0x09 || (c > 0x0d && c < 0x20) || c >= 0x7f) return true;
  }
  return false;
}

function decodeTextToBytes(text) {
  const s = String(text == null ? "" : text);
  if (!s.trim()) return new Uint8Array(0);
  const head = s.slice(0, Math.min(1024, s.length));
  if (head.includes("%PDF-")) {
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    return out;
  }
  const stripped = s.trim().replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (stripped.length >= 4 && stripped.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(stripped)) {
    return hexToBytes(stripped);
  }
  const b64Clean = s.trim().replace(/\s+/g, "");
  if (b64Clean.length >= 4 && /^[A-Za-z0-9+/=_-]+$/.test(b64Clean)) {
    try {
      return b64ToBytes(b64Clean);
    } catch { /* fall through */ }
  }
  return TE.encode(s);
}

function coerceInputBytes(input, params = null) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (Array.isArray(input)) return Uint8Array.from(input);
  const rb = rawBytesFromParam(params);
  if (rb && rb.length) {
    if (looksBinaryPayload(rb)) return rb;
    const asText = decodeUtf8Lossy(rb);
    return decodeTextToBytes(asText);
  }
  if (typeof input === "string") return decodeTextToBytes(input);
  return new Uint8Array(0);
}

// ============================================================
// 摘要与签名算法表
// ============================================================

const HASH_ALGS = {
  sm3: {
    key: "sm3",
    label: "SM3",
    oid: "1.2.156.10197.1.401",
    len: 32,
    arcs: [1, 2, 156, 10197, 1, 401],
  },
  sha256: {
    key: "sha256",
    label: "SHA-256",
    webName: "SHA-256",
    oid: "2.16.840.1.101.3.4.2.1",
    len: 32,
    arcs: [2, 16, 840, 1, 101, 3, 4, 2, 1],
  },
  sha384: {
    key: "sha384",
    label: "SHA-384",
    webName: "SHA-384",
    oid: "2.16.840.1.101.3.4.2.2",
    len: 48,
    arcs: [2, 16, 840, 1, 101, 3, 4, 2, 2],
  },
  sha512: {
    key: "sha512",
    label: "SHA-512",
    webName: "SHA-512",
    oid: "2.16.840.1.101.3.4.2.3",
    len: 64,
    arcs: [2, 16, 840, 1, 101, 3, 4, 2, 3],
  },
  sha1: {
    key: "sha1",
    label: "SHA-1",
    webName: "SHA-1",
    oid: "1.3.14.3.2.26",
    len: 20,
    arcs: [1, 3, 14, 3, 2, 26],
  },
};

function normalizeHashAlg(raw) {
  const s = String(raw || "").trim().toLowerCase().replace(/^oid:/, "");
  if (s === "1.2.156.10197.1.401" || s === "sm3" || s === "sm-3") return HASH_ALGS.sm3;
  if (s === "2.16.840.1.101.3.4.2.1" || s === "sha256" || s === "sha-256" || s === "sha_256") return HASH_ALGS.sha256;
  if (s === "2.16.840.1.101.3.4.2.2" || s === "sha384" || s === "sha-384" || s === "sha_384") return HASH_ALGS.sha384;
  if (s === "2.16.840.1.101.3.4.2.3" || s === "sha512" || s === "sha-512" || s === "sha_512") return HASH_ALGS.sha512;
  if (s === "1.3.14.3.2.26" || s === "sha1" || s === "sha-1" || s === "sha_1") return HASH_ALGS.sha1;
  return null;
}

async function computeDigest(algInfo, data) {
  if (!algInfo) throw new Error("未知摘要算法");
  if (algInfo.key === "sm3") {
    await ensureSmModuleReady();
    return sm3Bytes(data);
  }
  if (globalThis.crypto && globalThis.crypto.subtle) {
    return new Uint8Array(await globalThis.crypto.subtle.digest(algInfo.webName, data));
  }
  if (algInfo.key === "sha1") return hexToBytes(sha1Hex(data));
  if (algInfo.key === "sha256") return hexToBytes(sha256Hex(data));
  throw new Error(`当前运行环境不支持 ${algInfo.label} 摘要`);
}

const SEAL_SIG_ALGS = {
  "1.2.156.10197.1.501": { kind: "sm2", hash: "sm3", label: "SM2-with-SM3" },
  "1.2.156.10197.1.301": { kind: "sm2", hash: "sm3", label: "SM2" },
  "1.2.156.10197.1.504": { kind: "rsa", hash: "sm3", label: "sm3WithRSAEncryption" },
  "1.2.840.113549.1.1.11": { kind: "rsa", hash: "sha256", label: "sha256WithRSAEncryption" },
  "1.2.840.113549.1.1.12": { kind: "rsa", hash: "sha384", label: "sha384WithRSAEncryption" },
  "1.2.840.113549.1.1.13": { kind: "rsa", hash: "sha512", label: "sha512WithRSAEncryption" },
  "1.2.840.10045.4.3.2": { kind: "ecdsa", hash: "sha256", label: "ecdsa-with-SHA256" },
  "1.2.840.10045.4.3.3": { kind: "ecdsa", hash: "sha384", label: "ecdsa-with-SHA384" },
  "1.2.840.10045.4.3.4": { kind: "ecdsa", hash: "sha512", label: "ecdsa-with-SHA512" },
};

function sigAlgLabel(oid) {
  return SEAL_SIG_ALGS[oid] ? `${SEAL_SIG_ALGS[oid].label} (${oid})` : `未知签名算法 (${oid})`;
}

// ============================================================
// ASN.1 DER / BER 解析（保留绝对字节偏移）
// ============================================================

const ASN1_TAG = Object.freeze({
  BOOLEAN: 0x01,
  INTEGER: 0x02,
  BIT_STRING: 0x03,
  OCTET_STRING: 0x04,
  NULL: 0x05,
  OID: 0x06,
  UTF8_STRING: 0x0c,
  NUMERIC_STRING: 0x12,
  PRINTABLE_STRING: 0x13,
  T61_STRING: 0x14,
  IA5_STRING: 0x16,
  UTC_TIME: 0x17,
  GENERALIZED_TIME: 0x18,
  VISIBLE_STRING: 0x1a,
  BMP_STRING: 0x1e,
  SEQUENCE: 0x30,
  SET: 0x31,
});

function readAsn1Tlv(u8, off, limit, path, { allowIndefinite = false, depth = 0 } = {}) {
  if (depth > 96) throw new Error(`${path}: ASN.1 嵌套层数超限`);
  if (off + 2 > limit) throw new Error(`${path}: 偏移 ${off} 处不足 2 字节（截断）`);
  const start = off;
  const tag = u8[off];
  if ((tag & 0x1f) === 0x1f) throw new Error(`${path}: 不支持多字节 ASN.1 tag (0x${tag.toString(16)})`);
  const constructed = (tag & 0x20) !== 0;
  let p = off + 1;
  const firstLen = u8[p++];
  if (firstLen === 0x80) {
    if (!allowIndefinite || !constructed) throw new Error(`${path}: DER 禁止不定长编码`);
    const children = [];
    let q = p;
    for (;;) {
      if (q + 2 > limit) throw new Error(`${path}: 不定长 TLV 缺少 EOC`);
      if (u8[q] === 0 && u8[q + 1] === 0) {
        q += 2;
        break;
      }
      const c = readAsn1Tlv(u8, q, limit, `${path}/${children.length}`, { allowIndefinite: true, depth: depth + 1 });
      children.push(c);
      q = c.end;
    }
    return { tag, start, valueStart: p, valueEnd: q - 2, end: q, value: u8.subarray(p, q - 2), raw: u8.subarray(start, q), children };
  }
  let len;
  if (firstLen < 0x80) {
    len = firstLen;
  } else {
    const n = firstLen & 0x7f;
    if (n === 0 || n > 4) throw new Error(`${path}: 长度字段非法 (n=${n})`);
    if (p + n > limit) throw new Error(`${path}: 长度字段截断`);
    if (!allowIndefinite && u8[p] === 0) throw new Error(`${path}: 非最短长度编码`);
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + u8[p + i];
    p += n;
    if (!allowIndefinite && len < 0x80) throw new Error(`${path}: 短长度误用长形式`);
  }
  if (p + len > limit) throw new Error(`${path}: 内容越界 (需 ${len} B，余 ${limit - p} B)`);
  const valueEnd = p + len;
  const node = {
    tag,
    start,
    valueStart: p,
    valueEnd,
    end: valueEnd,
    value: u8.subarray(p, valueEnd),
    raw: u8.subarray(start, valueEnd),
    children: null,
  };
  if (constructed) {
    const children = [];
    let q = p;
    while (q < valueEnd) {
      const c = readAsn1Tlv(u8, q, valueEnd, `${path}/${children.length}`, { allowIndefinite, depth: depth + 1 });
      children.push(c);
      q = c.end;
    }
    if (q !== valueEnd) throw new Error(`${path}: 构造节点长度不对齐`);
    node.children = children;
  }
  return node;
}

function parseDerRoot(u8, label = "ASN.1", opts = {}) {
  if (!(u8 instanceof Uint8Array) || u8.length === 0) throw new Error(`${label}: 输入为空`);
  const top = readAsn1Tlv(u8, 0, u8.length, label, opts);
  if (!opts.allowTrailing && top.end !== u8.length) {
    throw new Error(`${label}: 根 TLV 结束于 ${top.end}，存在 ${u8.length - top.end} 字节尾随数据`);
  }
  return top;
}

function decodeOidBytes(value, what = "OID") {
  if (!value || !value.length) throw new Error(`${what}: OID 为空`);
  const arcs = [];
  let v = 0;
  let started = false;
  for (const b of value) {
    if (!started && b === 0x80) throw new Error(`${what}: OID 含冗余前导 0x80`);
    started = true;
    v = v * 128 + (b & 0x7f);
    if (!(b & 0x80)) {
      arcs.push(v);
      v = 0;
      started = false;
    }
  }
  if (started) throw new Error(`${what}: OID base-128 截断`);
  const first = arcs.shift();
  const a0 = first < 40 ? 0 : first < 80 ? 1 : 2;
  const a1 = first < 40 ? first : first < 80 ? first - 40 : first - 80;
  return [a0, a1, ...arcs].join(".");
}

function encodeOidArcs(arcs) {
  const body = [arcs[0] * 40 + arcs[1]];
  for (let i = 2; i < arcs.length; i++) {
    let v = arcs[i];
    if (v < 0x80) {
      body.push(v);
    } else {
      const tmp = [];
      while (v > 0) {
        tmp.push(v & 0x7f);
        v = Math.floor(v / 128);
      }
      for (let j = tmp.length - 1; j >= 0; j--) {
        body.push(j > 0 ? (tmp[j] | 0x80) : tmp[j]);
      }
    }
  }
  return Uint8Array.from(body);
}

function encodeDerTlv(tag, payload) {
  const len = payload.length;
  let lenBytes;
  if (len < 0x80) {
    lenBytes = Uint8Array.of(len);
  } else {
    const tmp = [];
    let x = len;
    while (x > 0) {
      tmp.unshift(x & 0xff);
      x >>>= 8;
    }
    lenBytes = Uint8Array.of(0x80 | tmp.length, ...tmp);
  }
  return concatBytes(Uint8Array.of(tag), lenBytes, payload);
}

function readPositiveBigInt(node, what) {
  if (!node || node.tag !== ASN1_TAG.INTEGER) throw new Error(`${what} 不是 INTEGER`);
  if (!node.value.length) throw new Error(`${what} INTEGER 为空`);
  if (node.value[0] & 0x80) throw new Error(`${what} INTEGER 为负数`);
  return bytesToBigInt(node.value);
}

function readNonNegInt(node, what) {
  const v = readPositiveBigInt(node, what);
  if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`${what} 超出安全整数范围`);
  return Number(v);
}

function readBitStringPayload(node, what) {
  if (!node || node.tag !== ASN1_TAG.BIT_STRING) throw new Error(`${what} 不是 BIT STRING`);
  if (!node.value.length) throw new Error(`${what} BIT STRING 为空`);
  if (node.value[0] !== 0) throw new Error(`${what} BIT STRING unused bits = ${node.value[0]} (须为 0)`);
  return node.value.subarray(1);
}

function readOctetPayload(node, what) {
  if (!node || node.tag !== ASN1_TAG.OCTET_STRING) throw new Error(`${what} 不是 OCTET STRING`);
  return node.value;
}

function readDerBoolean(node, what) {
  if (!node || node.tag !== ASN1_TAG.BOOLEAN || node.value.length !== 1) {
    throw new Error(`${what} 不是合法 BOOLEAN`);
  }
  return node.value[0] !== 0x00;
}

function readAsn1Text(node, what) {
  if (!node) throw new Error(`${what} 缺失`);
  if (node.tag === ASN1_TAG.UTF8_STRING) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(node.value);
    } catch {
      throw new Error(`${what} UTF8String 编码非法`);
    }
  }
  if (node.tag === ASN1_TAG.BMP_STRING) {
    if (node.value.length % 2) throw new Error(`${what} BMPString 字节数为奇数`);
    let s = "";
    for (let i = 0; i < node.value.length; i += 2) {
      s += String.fromCharCode((node.value[i] << 8) | node.value[i + 1]);
    }
    return s;
  }
  if (
    node.tag === ASN1_TAG.IA5_STRING ||
    node.tag === ASN1_TAG.PRINTABLE_STRING ||
    node.tag === ASN1_TAG.NUMERIC_STRING ||
    node.tag === ASN1_TAG.VISIBLE_STRING ||
    node.tag === ASN1_TAG.T61_STRING
  ) {
    return asciiStr(node.value);
  }
  throw new Error(`${what} 不是字符串类型 (tag 0x${node.tag.toString(16)})`);
}

function parseTimeStringFlexible(raw, kind, what) {
  const s = String(raw || "").trim();
  // UTCTime: YYMMDDHHMM(SS)?(Z|[+-]HHMM)
  let m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})$/.exec(s);
  if (m && (kind === "UTCTime" || kind === "BIT_STRING")) {
    const yy = Number(m[1]);
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    let ms = Date.UTC(year, +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0);
    if (m[7] !== "Z") {
      const om = (+m[7].slice(1, 3) * 60 + +m[7].slice(3, 5)) * 60000;
      ms += m[7][0] === "+" ? -om : om;
    }
    return { ms, iso: fmtUtcIso(ms), raw: s, kind };
  }
  // GeneralizedTime: YYYYMMDDHHMMSS(.fff)?(Z|[+-]HHMM)?
  m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\.\d+)?(Z|[+-]\d{4})?$/.exec(s);
  if (m) {
    if (!m[8] && kind === "GeneralizedTime") {
      throw new Error(`${what} GeneralizedTime 缺少时区后缀 (Z 或 ±hhmm)`);
    }
    let ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    if (m[7]) ms += Math.round(parseFloat(m[7]) * 1000);
    if (m[8] && m[8] !== "Z") {
      const om = (+m[8].slice(1, 3) * 60 + +m[8].slice(3, 5)) * 60000;
      ms += m[8][0] === "+" ? -om : om;
    }
    return { ms, iso: fmtUtcIso(ms), raw: s, kind };
  }
  // ISO 8601 / space-separated inside BIT STRING (v1 timeInfo legacy)
  if (kind === "BIT_STRING") {
    const iso = s.replace(" ", "T");
    const parsed = Date.parse(/([Zz]|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : iso + "Z");
    if (!Number.isNaN(parsed)) {
      return { ms: parsed, iso: fmtUtcIso(parsed), raw: s, kind };
    }
  }
  throw new Error(`${what} 时间格式非法: ${JSON.stringify(s)}`);
}

function parseSealTimeNode(node, what, { allowBitString = false } = {}) {
  if (!node) throw new Error(`${what} 缺失`);
  if (node.tag === ASN1_TAG.UTC_TIME) {
    return parseTimeStringFlexible(asciiStr(node.value), "UTCTime", what);
  }
  if (node.tag === ASN1_TAG.GENERALIZED_TIME) {
    return parseTimeStringFlexible(asciiStr(node.value), "GeneralizedTime", what);
  }
  if (allowBitString && node.tag === ASN1_TAG.BIT_STRING) {
    const inner = readBitStringPayload(node, what);
    if (inner.length >= 2 && (inner[0] === ASN1_TAG.UTC_TIME || inner[0] === ASN1_TAG.GENERALIZED_TIME)) {
      try {
        const tlv = parseDerRoot(inner, `${what}.inner`);
        return parseSealTimeNode(tlv, what, { allowBitString: false });
      } catch { /* fall back to ASCII string inside BIT STRING */ }
    }
    return parseTimeStringFlexible(asciiStr(inner), "BIT_STRING", what);
  }
  if (allowBitString && node.tag === ASN1_TAG.OCTET_STRING) {
    return parseTimeStringFlexible(asciiStr(node.value), "BIT_STRING", what);
  }
  throw new Error(`${what} 时间标签非法 (tag 0x${node.tag.toString(16)})`);
}

// ============================================================
// SESeal & SES_Signature ASN.1 DER 解析（v1 GM/T 0031-2014 与 v4 GB/T 38540-2020）
// ============================================================

const PIC_MIME = {
  png: "image/png",
  svg: "image/svg+xml",
  gif: "image/gif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  bmp: "image/bmp",
  ofd: "application/ofd",
};

function parseSealHeader(node, what) {
  if (!node || node.tag !== ASN1_TAG.SEQUENCE || !node.children || node.children.length !== 3) {
    throw new Error(`${what}: SES_Header 必须为 3 字段 SEQUENCE { ID, version, Vid }`);
  }
  const id = readAsn1Text(node.children[0], `${what}.ID`);
  const version = readNonNegInt(node.children[1], `${what}.version`);
  const vid = readAsn1Text(node.children[2], `${what}.Vid`);
  return { id, version, vid };
}

function parseSealPicture(node, what) {
  if (!node || node.tag !== ASN1_TAG.SEQUENCE || !node.children || node.children.length !== 4) {
    throw new Error(`${what}: SES_ESPictrueInfo 必须为 4 字段 SEQUENCE { type, data, width, height }`);
  }
  const rawType = readAsn1Text(node.children[0], `${what}.type`).trim();
  const data = readOctetPayload(node.children[1], `${what}.data`);
  const width = readNonNegInt(node.children[2], `${what}.width`);
  const height = readNonNegInt(node.children[3], `${what}.height`);
  const typeLower = rawType.toLowerCase();
  const sniffed = sniffImageMime(data);
  const mime = PIC_MIME[typeLower] || sniffed || "application/octet-stream";
  const sha256 = sha256HexBytes(data);
  return {
    type: rawType.toUpperCase() || "BIN",
    mime,
    width,
    height,
    data: new Uint8Array(data),
    sha256,
  };
}

function parseSealProperty(node, expectedVersion, what) {
  if (!node || node.tag !== ASN1_TAG.SEQUENCE || !node.children) {
    throw new Error(`${what}: SES_ESPropertyInfo 不是 SEQUENCE`);
  }
  const ch = node.children;
  if (expectedVersion === 1) {
    if (ch.length !== 6) {
      throw new Error(`${what}: v1 SES_ESPropertyInfo 应含 6 个字段，实际 ${ch.length} 个`);
    }
    const type = readNonNegInt(ch[0], `${what}.type`);
    const name = readAsn1Text(ch[1], `${what}.name`);
    const listNode = ch[2];
    if (!listNode || listNode.tag !== ASN1_TAG.SEQUENCE) {
      throw new Error(`${what}.certList 不是 SEQUENCE`);
    }
    const certList = (listNode.children || []).map((c, idx) =>
      new Uint8Array(readOctetPayload(c, `${what}.certList[${idx}]`))
    );
    const createDate = parseSealTimeNode(ch[3], `${what}.createDate`);
    const validStart = parseSealTimeNode(ch[4], `${what}.validStart`);
    const validEnd = parseSealTimeNode(ch[5], `${what}.validEnd`);
    return { type, name, certListType: 1, certList, createDate, validStart, validEnd };
  }
  if (expectedVersion === 4) {
    if (ch.length !== 7) {
      throw new Error(`${what}: v4 SES_ESPropertyInfo 应含 7 个字段，实际 ${ch.length} 个`);
    }
    const type = readNonNegInt(ch[0], `${what}.type`);
    const name = readAsn1Text(ch[1], `${what}.name`);
    const certListType = readNonNegInt(ch[2], `${what}.certListType`);
    const listNode = ch[3];
    if (!listNode || listNode.tag !== ASN1_TAG.SEQUENCE) {
      throw new Error(`${what}.certList 不是 SEQUENCE`);
    }
    let certList;
    if (certListType === 1) {
      certList = (listNode.children || []).map((c, idx) =>
        new Uint8Array(readOctetPayload(c, `${what}.certList[${idx}]`))
      );
    } else if (certListType === 2) {
      certList = (listNode.children || []).map((c, idx) => {
        if (!c || c.tag !== ASN1_TAG.SEQUENCE || !c.children || c.children.length !== 2) {
          throw new Error(`${what}.certDigestList[${idx}] 不是 2 字段 SEQUENCE`);
        }
        const tNode = c.children[0];
        const digType = tNode.tag === ASN1_TAG.OID
          ? decodeOidBytes(tNode.value, `${what}.certDigestList[${idx}].type`)
          : readAsn1Text(tNode, `${what}.certDigestList[${idx}].type`);
        const val = new Uint8Array(readOctetPayload(c.children[1], `${what}.certDigestList[${idx}].value`));
        const algInfo = normalizeHashAlg(digType);
        return {
          type: digType,
          algKey: algInfo ? algInfo.key : null,
          value: val,
          valueHex: bytesToHex(val),
        };
      });
    } else {
      throw new Error(`${what}: 不支持的 certListType=${certListType}（规范仅定义 1=证书列表, 2=证书杂凑列表）`);
    }
    const createDate = parseSealTimeNode(ch[4], `${what}.createDate`);
    const validStart = parseSealTimeNode(ch[5], `${what}.validStart`);
    const validEnd = parseSealTimeNode(ch[6], `${what}.validEnd`);
    return { type, name, certListType, certList, createDate, validStart, validEnd };
  }
  throw new Error(`${what}: 不支持的印章版本 v${expectedVersion}`);
}

function parseExtDatas(node, what) {
  if (!node || node.tag !== ASN1_TAG.SEQUENCE) throw new Error(`${what}: extDatas 不是 SEQUENCE`);
  return (node.children || []).map((e, idx) => {
    if (!e || e.tag !== ASN1_TAG.SEQUENCE || !e.children || e.children.length !== 3 || e.children[0].tag !== ASN1_TAG.OID) {
      throw new Error(`${what}[${idx}] 不是 3 字段 ExtData SEQUENCE`);
    }
    const oid = decodeOidBytes(e.children[0].value, `${what}[${idx}].extnID`);
    const critical = readDerBoolean(e.children[1], `${what}[${idx}].critical`);
    const val = readOctetPayload(e.children[2], `${what}[${idx}].extnValue`);
    return { oid, critical, valueHex: bytesToHex(val) };
  });
}

function parseSeSealNode(top, fullBytes, label = "SESeal") {
  if (!top || top.tag !== ASN1_TAG.SEQUENCE || !top.children) {
    throw new Error(`${label}: 顶层不是 SEQUENCE`);
  }
  const ch = top.children;
  let version;
  let sealInfoNode;
  let certDer;
  let sigAlgOid;
  let signatureBytes;

  if (ch.length === 2) {
    version = 1;
    sealInfoNode = ch[0];
    const signInfoNode = ch[1];
    if (!signInfoNode || signInfoNode.tag !== ASN1_TAG.SEQUENCE || !signInfoNode.children || signInfoNode.children.length !== 3) {
      throw new Error(`${label}: v1 SES_SignInfo 必须为 3 字段 SEQUENCE`);
    }
    certDer = new Uint8Array(readOctetPayload(signInfoNode.children[0], `${label}.signInfo.cert`));
    if (signInfoNode.children[1].tag !== ASN1_TAG.OID) {
      throw new Error(`${label}.signInfo.signatureAlgorithm 不是 OID`);
    }
    sigAlgOid = decodeOidBytes(signInfoNode.children[1].value, `${label}.signInfo.signatureAlgorithm`);
    signatureBytes = new Uint8Array(readBitStringPayload(signInfoNode.children[2], `${label}.signInfo.signData`));
  } else if (ch.length === 4) {
    version = 4;
    sealInfoNode = ch[0];
    certDer = new Uint8Array(readOctetPayload(ch[1], `${label}.cert`));
    if (ch[2].tag !== ASN1_TAG.OID) {
      throw new Error(`${label}.signAlgID 不是 OID`);
    }
    sigAlgOid = decodeOidBytes(ch[2].value, `${label}.signAlgID`);
    signatureBytes = new Uint8Array(readBitStringPayload(ch[3], `${label}.signedValue`));
  } else {
    throw new Error(`${label}: 既非 v1 (2 字段) 亦非 v4 (4 字段) SESeal（实际 ${ch.length} 字段）`);
  }

  if (!sealInfoNode || sealInfoNode.tag !== ASN1_TAG.SEQUENCE || !sealInfoNode.children) {
    throw new Error(`${label}.eSealInfo 不是 SEQUENCE`);
  }
  const si = sealInfoNode.children;
  if (si.length < 4 || si.length > 5) {
    throw new Error(`${label}.eSealInfo 字段数非法（需 4 或 5，实际 ${si.length}）`);
  }
  const header = parseSealHeader(si[0], `${label}.header`);
  if (header.version !== version) {
    throw new Error(`${label}: SESeal 外层结构为 v${version}，但 header.version=${header.version}`);
  }
  const esID = readAsn1Text(si[1], `${label}.esID`);
  const property = parseSealProperty(si[2], version, `${label}.property`);
  const picture = parseSealPicture(si[3], `${label}.picture`);
  const extDatas = si[4] ? parseExtDatas(si[4], `${label}.extDatas`) : [];

  let cert = null;
  let certParseError = null;
  try {
    cert = parseCertificate(certDer, `${label} 制章人证书`);
  } catch (e) {
    certParseError = e && e.message ? e.message : String(e);
  }

  return {
    standard: version === 1 ? "GM/T 0031-2014" : "GB/T 38540-2020",
    version,
    der: fullBytes.slice(top.start, top.end),
    sealInfoDer: fullBytes.slice(sealInfoNode.start, sealInfoNode.end),
    header,
    esID,
    property,
    picture,
    extDatas,
    signInfo: {
      certDer,
      cert,
      certParseError,
      signatureAlgOid: sigAlgOid,
      signatureAlgLabel: sigAlgLabel(sigAlgOid),
      signatureBytes,
    },
  };
}

export function parseSeSeal(derBytes) {
  const u8 = coerceInputBytes(derBytes);
  const top = parseDerRoot(u8, "SESeal");
  return parseSeSealNode(top, u8, "SESeal");
}

function parseSesSignatureNode(top, fullBytes, label = "SES_Signature") {
  if (!top || top.tag !== ASN1_TAG.SEQUENCE || !top.children) {
    throw new Error(`${label}: 顶层不是 SEQUENCE`);
  }
  const ch = top.children;
  let version;
  let toSignNode;
  let eseal;
  let timeInfo;
  let dataHash;
  let propertyInfo;
  let certDer;
  let sigAlgOid;
  let signatureBytes;
  let timeStamp = { present: false, bytes: null };

  if (ch.length === 2 && ch[1].tag === ASN1_TAG.BIT_STRING) {
    version = 1;
    toSignNode = ch[0];
    if (!toSignNode || toSignNode.tag !== ASN1_TAG.SEQUENCE || !toSignNode.children || toSignNode.children.length !== 7) {
      throw new Error(`${label}: v1 TBS_Sign 必须为 7 字段 SEQUENCE`);
    }
    const ts = toSignNode.children;
    const tbsVer = readNonNegInt(ts[0], `${label}.toSign.version`);
    if (tbsVer !== 1) throw new Error(`${label}: v1 结构中 TBS_Sign.version=${tbsVer} (应为 1)`);
    eseal = parseSeSealNode(ts[1], fullBytes, `${label}.toSign.eseal`);
    if (eseal.version !== 1) throw new Error(`${label}: v1 SES_Signature 内嵌了 v${eseal.version} SESeal`);
    timeInfo = parseSealTimeNode(ts[2], `${label}.toSign.timeInfo`, { allowBitString: true });
    dataHash = new Uint8Array(readBitStringPayload(ts[3], `${label}.toSign.dataHash`));
    propertyInfo = readAsn1Text(ts[4], `${label}.toSign.propertyInfo`);
    certDer = new Uint8Array(readOctetPayload(ts[5], `${label}.toSign.cert`));
    if (ts[6].tag !== ASN1_TAG.OID) throw new Error(`${label}.toSign.signatureAlgorithm 不是 OID`);
    sigAlgOid = decodeOidBytes(ts[6].value, `${label}.toSign.signatureAlgorithm`);
    signatureBytes = new Uint8Array(readBitStringPayload(ch[1], `${label}.signature`));
  } else if ((ch.length === 4 || ch.length === 5) && ch[1].tag === ASN1_TAG.OCTET_STRING && ch[2].tag === ASN1_TAG.OID && ch[3].tag === ASN1_TAG.BIT_STRING) {
    version = 4;
    toSignNode = ch[0];
    if (!toSignNode || toSignNode.tag !== ASN1_TAG.SEQUENCE || !toSignNode.children || toSignNode.children.length !== 5) {
      throw new Error(`${label}: v4 TBS_Sign 必须为 5 字段 SEQUENCE`);
    }
    const ts = toSignNode.children;
    const tbsVer = readNonNegInt(ts[0], `${label}.toSign.version`);
    if (tbsVer !== 4) throw new Error(`${label}: v4 结构中 TBS_Sign.version=${tbsVer} (应为 4)`);
    eseal = parseSeSealNode(ts[1], fullBytes, `${label}.toSign.eseal`);
    if (eseal.version !== 4) throw new Error(`${label}: v4 SES_Signature 内嵌了 v${eseal.version} SESeal`);
    timeInfo = parseSealTimeNode(ts[2], `${label}.toSign.timeInfo`, { allowBitString: true });
    dataHash = new Uint8Array(readBitStringPayload(ts[3], `${label}.toSign.dataHash`));
    propertyInfo = readAsn1Text(ts[4], `${label}.toSign.propertyInfo`);
    certDer = new Uint8Array(readOctetPayload(ch[1], `${label}.cert`));
    sigAlgOid = decodeOidBytes(ch[2].value, `${label}.signatureAlgID`);
    signatureBytes = new Uint8Array(readBitStringPayload(ch[3], `${label}.signature`));
    if (ch[4]) {
      if (ch[4].tag === 0x80) {
        if (!ch[4].value.length || ch[4].value[0] !== 0) {
          throw new Error(`${label}.timeStamp [0] IMPLICIT BIT STRING 非法`);
        }
        timeStamp = { present: true, bytes: new Uint8Array(ch[4].value.subarray(1)) };
      } else if (ch[4].tag === 0xa0 && ch[4].children && ch[4].children.length === 1) {
        timeStamp = { present: true, bytes: new Uint8Array(readBitStringPayload(ch[4].children[0], `${label}.timeStamp`)) };
      } else {
        throw new Error(`${label}.timeStamp 标签非法 (0x${ch[4].tag.toString(16)})`);
      }
    }
  } else {
    throw new Error(`${label}: 既非 v1 亦非 v4 SES_Signature 结构`);
  }

  let cert = null;
  let certParseError = null;
  try {
    cert = parseCertificate(certDer, `${label} 签章人证书`);
  } catch (e) {
    certParseError = e && e.message ? e.message : String(e);
  }

  return {
    standard: version === 1 ? "GM/T 0031-2014" : "GB/T 38540-2020",
    version,
    der: fullBytes.slice(top.start, top.end),
    toSignDer: fullBytes.slice(toSignNode.start, toSignNode.end),
    toSign: {
      version,
      eseal,
      timeInfo,
      dataHash,
      dataHashHex: bytesToHex(dataHash),
      propertyInfo,
    },
    certDer,
    cert,
    certParseError,
    signatureAlgOid: sigAlgOid,
    signatureAlgLabel: sigAlgLabel(sigAlgOid),
    signatureBytes,
    timeStamp,
  };
}

export function parseSesSignature(derBytes) {
  const u8 = coerceInputBytes(derBytes);
  const top = parseDerRoot(u8, "SES_Signature");
  return parseSesSignatureNode(top, u8, "SES_Signature");
}

// ============================================================
// 纯 JS ZIP 读取器（OFD 容器）
// ============================================================

const LFH_SIG = [0x50, 0x4b, 0x03, 0x04];
const CDH_SIG = [0x50, 0x4b, 0x01, 0x02];
const u16le = (b, o) => (b[o] | (b[o + 1] << 8)) >>> 0;
const u32le = (b, o) => ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0);

function isZipSig(b, o, sig) {
  if (o < 0 || o + sig.length > b.length) return false;
  for (let i = 0; i < sig.length; i++) if (b[o + i] !== sig[i]) return false;
  return true;
}

function decodeZipEntryName(raw, flags) {
  if (!raw || !raw.length) return "";
  if (flags & 0x0800) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch { /* fallback */ }
  }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch { /* fallback */ }
  return TD_LATIN1.decode(raw);
}

function normalizeZipPath(p) {
  return String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function hasUnsafePath(p) {
  if (/\u0000/.test(p)) return true;
  const segs = p.replace(/\\/g, "/").split("/");
  return segs.some((s) => s === "..");
}

function parseZipContainer(bytes, params = null) {
  if (!bytes || bytes.length < 22) {
    throw new Error("不是有效 ZIP/OFD 容器（长度不足 22 字节）");
  }
  const eocd = findEocd(bytes);
  if (eocd < 0) {
    throw new Error("未找到 ZIP EOCD (50 4B 05 06)，文件可能已损坏或截断");
  }
  const diskNo = u16le(bytes, eocd + 4);
  const cdDisk = u16le(bytes, eocd + 6);
  const count = u16le(bytes, eocd + 10);
  const cdSize = u32le(bytes, eocd + 12);
  const cdOff = u32le(bytes, eocd + 16);
  if (count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) {
    throw new Error("不支持 ZIP64 容器");
  }
  if (diskNo !== 0 || cdDisk !== 0) {
    throw new Error("不支持分卷 ZIP 容器");
  }
  if (count > MAX_ZIP_ENTRIES) {
    throw new Error(`ZIP 条目数 ${count} 超过上限 ${MAX_ZIP_ENTRIES}`);
  }
  if (cdOff + cdSize > bytes.length) {
    throw new Error("ZIP 中央目录偏移/大小越界（文件截断）");
  }
  let base = cdOff;
  if (!isZipSig(bytes, base, CDH_SIG)) {
    const guess = eocd - cdSize;
    if (guess >= 0 && isZipSig(bytes, guess, CDH_SIG)) base = guess;
    else throw new Error("ZIP 中央目录签名无效");
  }
  const prefixDelta = base - cdOff;
  const entries = [];
  const byPath = new Map();
  let totalOutTracked = 0;
  let p = base;

  for (let i = 0; i < count; i++) {
    if (p + 46 > bytes.length || !isZipSig(bytes, p, CDH_SIG)) {
      throw new Error(`ZIP 中央目录第 ${i + 1} 条损坏`);
    }
    const flags = u16le(bytes, p + 8);
    const method = u16le(bytes, p + 10);
    const crc = u32le(bytes, p + 16);
    const compSize = u32le(bytes, p + 20);
    const size = u32le(bytes, p + 24);
    const nameLen = u16le(bytes, p + 28);
    const extraLen = u16le(bytes, p + 30);
    const commentLen = u16le(bytes, p + 32);
    const lfhOff = u32le(bytes, p + 42) + prefixDelta;
    if (p + 46 + nameLen + extraLen + commentLen > bytes.length) {
      throw new Error(`ZIP 中央目录第 ${i + 1} 条越界`);
    }
    const rawName = decodeZipEntryName(bytes.subarray(p + 46, p + 46 + nameLen), flags);
    if (hasUnsafePath(rawName)) {
      throw new Error(`OFD 容器包含不安全路径条目: ${rawName}`);
    }
    const norm = normalizeZipPath(rawName);
    const isDir = rawName.endsWith("/");
    if (!isDir) {
      if (byPath.has(norm)) {
        throw new Error(`OFD 容器存在重复路径条目（拒绝路径遮蔽）: ${norm}`);
      }
      if (size > MAX_ZIP_ENTRY_SOFT) {
        checkLimit({
          scope: "ofdSealVerify.entrySize",
          actual: size,
          soft: MAX_ZIP_ENTRY_SOFT,
          hard: MAX_ZIP_ENTRY_HARD,
          params,
          label: `OFD 条目 ${norm}`,
          unit: " 字节",
        });
      }
      totalOutTracked += size;
      if (totalOutTracked > MAX_ZIP_TOTAL_SOFT) {
        checkLimit({
          scope: "ofdSealVerify.totalSize",
          actual: totalOutTracked,
          soft: MAX_ZIP_TOTAL_SOFT,
          hard: MAX_ZIP_TOTAL_HARD,
          params,
          label: "OFD 解压总量",
          unit: " 字节",
        });
      }
    }
    const entry = { index: i, rawName, path: norm, flags, method, crc, compSize, size, lfhOff, isDir };
    entries.push(entry);
    if (!isDir) byPath.set(norm, entry);
    p += 46 + nameLen + extraLen + commentLen;
  }

  function readEntryRaw(entryPath, { allowBadCrcForStored = false } = {}) {
    const norm = normalizeZipPath(entryPath);
    let entry = byPath.get(norm);
    if (!entry) {
      const lower = norm.toLowerCase();
      for (const [k, v] of byPath.entries()) {
        if (k.toLowerCase() === lower) { entry = v; break; }
      }
    }
    if (!entry) return null;
    const off = entry.lfhOff;
    if (off + 30 > bytes.length || !isZipSig(bytes, off, LFH_SIG)) {
      throw new Error(`条目 ${entry.path} 的本地文件头无效`);
    }
    const lfhNameLen = u16le(bytes, off + 26);
    const lfhExtraLen = u16le(bytes, off + 28);
    const dataStart = off + 30 + lfhNameLen + lfhExtraLen;
    if (dataStart + entry.compSize > bytes.length) {
      throw new Error(`条目 ${entry.path} 压缩数据截断越界`);
    }
    const comp = bytes.subarray(dataStart, dataStart + entry.compSize);
    let payload;
    if (entry.method === 0) {
      payload = new Uint8Array(comp);
    } else if (entry.method === 8) {
      payload = inflateRaw(comp, undefined, params);
    } else {
      throw new Error(`条目 ${entry.path} 使用不支持的压缩方法 ${entry.method}`);
    }
    if (payload.length !== entry.size) {
      throw new Error(`条目 ${entry.path} 解压长度 ${payload.length} ≠ 声明 ${entry.size}`);
    }
    const actualCrc = crc32Bytes(payload);
    const crcOk = actualCrc === (entry.crc >>> 0);
    if (!crcOk && !(allowBadCrcForStored && entry.method === 0)) {
      throw new Error(`条目 ${entry.path} CRC-32 校验失败 (0x${actualCrc.toString(16)} ≠ 0x${(entry.crc >>> 0).toString(16)})`);
    }
    return { entry, bytes: payload, crcOk, actualCrc };
  }

  return { entries, byPath, readEntryRaw };
}

// ============================================================
// 纯 JS 轻量 XML 解析器
// ============================================================

function unescapeXml(s) {
  return String(s || "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function xmlLocalName(qname) {
  const i = qname.lastIndexOf(":");
  return i < 0 ? qname : qname.slice(i + 1);
}

function parseXmlAttrs(attrStr) {
  const attrs = Object.create(null);
  const re = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    const val = unescapeXml(m[2] !== undefined ? m[2] : m[3]);
    attrs[m[1]] = val;
    attrs[xmlLocalName(m[1])] = val;
  }
  return attrs;
}

function parseXml(xmlBytes, label = "XML") {
  let text = new TextDecoder("utf-8", { fatal: true }).decode(xmlBytes);
  if (text.startsWith("\uFEFF")) text = text.slice(1);
  const root = { tag: "#root", localName: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  let pos = 0;
  const n = text.length;

  while (pos < n) {
    const lt = text.indexOf("<", pos);
    if (lt < 0) {
      const tail = text.slice(pos);
      if (tail.trim()) stack[stack.length - 1].text += unescapeXml(tail);
      break;
    }
    if (lt > pos) {
      const seg = text.slice(pos, lt);
      if (seg) stack[stack.length - 1].text += unescapeXml(seg);
    }
    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4);
      if (end < 0) throw new Error(`${label}: XML 注释未闭合`);
      pos = end + 3;
      continue;
    }
    if (text.startsWith("<?", lt)) {
      const end = text.indexOf("?>", lt + 2);
      if (end < 0) throw new Error(`${label}: XML 处理指令未闭合`);
      pos = end + 2;
      continue;
    }
    if (text.startsWith("<![CDATA[", lt)) {
      const end = text.indexOf("]]>", lt + 9);
      if (end < 0) throw new Error(`${label}: CDATA 未闭合`);
      stack[stack.length - 1].text += text.slice(lt + 9, end);
      pos = end + 3;
      continue;
    }
    if (text.startsWith("<!", lt)) {
      if (/^<!ENTITY\b/i.test(text.slice(lt, lt + 20))) {
        throw new Error(`${label}: 禁止 DTD ENTITY 声明`);
      }
      const end = text.indexOf(">", lt + 2);
      if (end < 0) throw new Error(`${label}: XML 声明未闭合`);
      pos = end + 1;
      continue;
    }
    if (text.startsWith("</", lt)) {
      const gt = text.indexOf(">", lt + 2);
      if (gt < 0) throw new Error(`${label}: 结束标签未闭合`);
      const closeTag = text.slice(lt + 2, gt).trim();
      const top = stack.pop();
      if (!top || top.tag === "#root" || xmlLocalName(top.tag) !== xmlLocalName(closeTag)) {
        throw new Error(`${label}: XML 标签不匹配 (期望 ${top ? top.tag : "无"}, 实际 /${closeTag})`);
      }
      pos = gt + 1;
      continue;
    }
    // Opening or self-closing tag (handle '>' inside quoted attribute strings)
    let gt = -1;
    let quote = null;
    for (let i = lt + 1; i < n; i++) {
      const ch = text[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        gt = i;
        break;
      }
    }
    if (gt < 0) throw new Error(`${label}: XML 标签未闭合`);
    let rawInner = text.slice(lt + 1, gt);
    const selfClose = rawInner.endsWith("/");
    if (selfClose) rawInner = rawInner.slice(0, -1);
    const sp = rawInner.search(/[\s\r\n\t]/);
    const qname = sp < 0 ? rawInner.trim() : rawInner.slice(0, sp).trim();
    const attrStr = sp < 0 ? "" : rawInner.slice(sp + 1);
    if (!qname) throw new Error(`${label}: 空 XML 标签名`);
    const elem = {
      tag: qname,
      localName: xmlLocalName(qname),
      attrs: parseXmlAttrs(attrStr),
      children: [],
      text: "",
    };
    stack[stack.length - 1].children.push(elem);
    if (!selfClose) stack.push(elem);
    pos = gt + 1;
  }
  if (stack.length !== 1) {
    throw new Error(`${label}: XML 存在未闭合标签 (${stack[stack.length - 1].tag})`);
  }
  if (!root.children.length) throw new Error(`${label}: XML 无根元素`);
  return root.children[0];
}

function xmlChildren(node, localName) {
  return (node && node.children ? node.children : []).filter((c) => c.localName === localName);
}

function xmlChild(node, localName) {
  return (node && node.children ? node.children : []).find((c) => c.localName === localName) || null;
}

function xmlDescendants(node, localName, out = []) {
  for (const c of (node && node.children ? node.children : [])) {
    if (c.localName === localName) out.push(c);
    xmlDescendants(c, localName, out);
  }
  return out;
}

function resolveOfdRefPath(ref, baseFilePath, zip) {
  const clean = String(ref || "").trim().replace(/\\/g, "/");
  if (!clean) return "";
  if (clean.startsWith("/")) return clean.replace(/^\/+/, "");
  const dir = baseFilePath && baseFilePath.includes("/") ? baseFilePath.slice(0, baseFilePath.lastIndexOf("/") + 1) : "";
  const rel = normalizeZipPath(dir + clean);
  if (zip.byPath.has(rel)) return rel;
  const fromRoot = normalizeZipPath(clean);
  if (zip.byPath.has(fromRoot)) return fromRoot;
  // Case-insensitive match
  for (const k of zip.byPath.keys()) {
    if (k.toLowerCase() === rel.toLowerCase()) return k;
    if (k.toLowerCase() === fromRoot.toLowerCase()) return k;
  }
  return rel || fromRoot;
}

// ============================================================
// 密码学验签原语（SM2-with-SM3 / RSA PKCS#1 v1.5 / ECDSA）
// ============================================================

function buildPkcs1DigestInfo(algInfo, digest) {
  const algId = encodeDerTlv(
    ASN1_TAG.SEQUENCE,
    concatBytes(encodeDerTlv(ASN1_TAG.OID, encodeOidArcs(algInfo.arcs)), encodeDerTlv(ASN1_TAG.NULL, new Uint8Array(0)))
  );
  const algIdNoNull = encodeDerTlv(ASN1_TAG.SEQUENCE, encodeDerTlv(ASN1_TAG.OID, encodeOidArcs(algInfo.arcs)));
  return [
    encodeDerTlv(ASN1_TAG.SEQUENCE, concatBytes(algId, encodeDerTlv(ASN1_TAG.OCTET_STRING, digest))),
    encodeDerTlv(ASN1_TAG.SEQUENCE, concatBytes(algIdNoNull, encodeDerTlv(ASN1_TAG.OCTET_STRING, digest))),
  ];
}

function buildPkcs1Em(digestInfo, k) {
  const psLen = k - digestInfo.length - 3;
  if (psLen < 8) throw new Error(`RSA 模数过短 (PS=${psLen} < 8)`);
  const em = new Uint8Array(k);
  em[0] = 0x00;
  em[1] = 0x01;
  em.fill(0xff, 2, 2 + psLen);
  em[2 + psLen] = 0x00;
  em.set(digestInfo, 3 + psLen);
  return em;
}

function parseSm2OrEcdsaSig(sigBytes, label) {
  try {
    const sigTlv = parseDerRoot(sigBytes, `${label} 签名`);
    if (sigTlv.tag === ASN1_TAG.SEQUENCE && sigTlv.children && sigTlv.children.length === 2) {
      const r = readPositiveBigInt(sigTlv.children[0], `${label}.r`);
      const s = readPositiveBigInt(sigTlv.children[1], `${label}.s`);
      return { r, s, encoding: "DER" };
    }
  } catch (e) {
    if (sigBytes.length === 64 && sigBytes[0] !== 0x30) {
      return {
        r: bytesToBigInt(sigBytes.subarray(0, 32)),
        s: bytesToBigInt(sigBytes.subarray(32, 64)),
        encoding: "raw64",
      };
    }
    throw e;
  }
  throw new Error(`${label} 签名不是 SEQUENCE{r, s}`);
}

async function verifySignatureOverBytes({ payload, signatureBytes, sigAlgOid, cert, label, sm2Id = "auto" }) {
  if (!cert) return { ok: false, code: SEAL_ERROR_CODES.CERT_PARSE_ERROR, reason: `${label}: 缺少或无法解析签名证书` };
  const alg = SEAL_SIG_ALGS[sigAlgOid];
  if (!alg) {
    return { ok: false, code: SEAL_ERROR_CODES.UNSUPPORTED_SIG_ALG, reason: `${label}: 不支持的签名算法 OID ${sigAlgOid}` };
  }
  if (alg.kind !== cert.publicKey.kind) {
    return {
      ok: false,
      code: SEAL_ERROR_CODES.UNSUPPORTED_SIG_ALG,
      reason: `${label}: 签名算法 ${alg.label} 与证书公钥类型 ${cert.publicKey.label} 不匹配`,
    };
  }

  if (alg.kind === "sm2") {
    await ensureSmModuleReady();
    let parsedSig;
    try {
      parsedSig = parseSm2OrEcdsaSig(signatureBytes, label);
    } catch (e) {
      return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: e.message };
    }
    const mode = String(sm2Id ?? "auto");
    const candidates = mode === "auto"
      ? [
          { label: "1234567812345678 (GM/T 0009)", bytes: TE.encode("1234567812345678") },
          { label: '"" (OpenSSL 3 default)', bytes: new Uint8Array(0) },
        ]
      : [{ label: mode === "" ? '""' : mode, bytes: TE.encode(mode) }];
    for (const cand of candidates) {
      if (sm2Verify(payload, parsedSig.r, parsedSig.s, cert.publicKey.Q[0], cert.publicKey.Q[1], cand.bytes)) {
        return { ok: true, alg: alg.label, sm2Id: cand.label, sigEncoding: parsedSig.encoding };
      }
    }
    return {
      ok: false,
      code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID,
      reason: `${label}: SM2-with-SM3 验签失败（尝试 ID: ${candidates.map((c) => c.label).join(" / ")}）`,
    };
  }

  const hashInfo = HASH_ALGS[alg.hash];
  const digest = await computeDigest(hashInfo, payload);

  if (alg.kind === "rsa") {
    const key = cert.publicKey;
    const k = Math.ceil(key.bits / 8);
    if (signatureBytes.length !== k) {
      return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: `${label}: RSA 签名长度 ${signatureBytes.length} ≠ ${k}` };
    }
    const s = bytesToBigInt(signatureBytes);
    if (s <= 0n || s >= key.n) {
      return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: `${label}: RSA 签名整数越界` };
    }
    const em = bigIntToBytes(modPow(s, key.e, key.n), k);
    for (const di of buildPkcs1DigestInfo(hashInfo, digest)) {
      if (ctEqual(em, buildPkcs1Em(di, k))) {
        return { ok: true, alg: alg.label, digestHex: bytesToHex(digest) };
      }
    }
    return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: `${label}: RSA PKCS#1 v1.5 验签失败` };
  }

  if (alg.kind === "ecdsa") {
    let sig;
    try {
      sig = derToSig(signatureBytes);
    } catch (e) {
      return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: `${label}: ECDSA DER 解析失败: ${e.message}` };
    }
    if (sig.trailing) {
      return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: `${label}: ECDSA DER 后存在尾随字节` };
    }
    const e = hashToE(digest, cert.publicKey.curveObj);
    const res = ecdsaVerifyRaw(cert.publicKey.curveObj, cert.publicKey.Q, sig.r, sig.s, e);
    if (!res.valid) {
      return { ok: false, code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID, reason: `${label}: ECDSA 验签失败: ${res.reason || "R.x mod n != r"}` };
    }
    return { ok: true, alg: alg.label, digestHex: bytesToHex(digest) };
  }

  return { ok: false, code: SEAL_ERROR_CODES.UNSUPPORTED_SIG_ALG, reason: `${label}: 不支持的算法族 ${alg.kind}` };
}

// ============================================================
// 证书与信任锚链验签辅助（复用 x509Verify.js）
// ============================================================

function resolveCheckTimestamp(atOpt, fallbackMs) {
  const raw = String(atOpt == null ? "" : atOpt).trim();
  if (!raw) {
    const ms = Number.isFinite(fallbackMs) ? fallbackMs : Date.now();
    return { explicit: false, ms, iso: fmtUtcIso(ms) };
  }
  if (/^\d{10}$/.test(raw)) {
    const ms = Number(raw) * 1000;
    return { explicit: true, ms, iso: fmtUtcIso(ms) };
  }
  if (/^\d{13}$/.test(raw)) {
    const ms = Number(raw);
    return { explicit: true, ms, iso: fmtUtcIso(ms) };
  }
  const ms = Date.parse(raw);
  if (Number.isNaN(ms)) throw new Error(`验证时刻参数 at 非法: ${JSON.stringify(raw)}`);
  return { explicit: true, ms, iso: fmtUtcIso(ms) };
}

async function verifyCertTrust({ leafDer, extraCertDers = [], label, anchor, atIso, atMs, sm2Id = "auto" }) {
  let cert;
  try {
    cert = parseCertificate(leafDer, label);
  } catch (e) {
    return {
      ok: false,
      trust: "UNTRUSTED",
      code: SEAL_ERROR_CODES.CERT_PARSE_ERROR,
      reason: `${label} 证书解析失败: ${e.message}`,
      cert: null,
    };
  }

  const extraDers = [];
  const seen = new Set([bytesToHex(leafDer)]);
  for (const d of extraCertDers) {
    if (!d || !d.length) continue;
    const h = bytesToHex(d);
    if (!seen.has(h)) {
      seen.add(h);
      extraDers.push(d);
    }
  }

  const anchorStr = String(anchor == null ? "" : anchor).trim();
  if (anchorStr) {
    const pemBundle = [derToPemCert(leafDer), ...extraDers.map(derToPemCert)].join("\n");
    const x509Res = await verifyX509(pemBundle, { anchor: anchorStr, at: atIso, leaf: 1, sm2Id });
    const anchored = x509Res.verdict === "PASS" && x509Res.trust === "ANCHORED";
    return {
      ok: anchored,
      trust: x509Res.trust,
      code: anchored ? null : (x509Res.errors[0]?.code || SEAL_ERROR_CODES.TRUST_CHAIN_FAILED),
      reason: anchored ? `${label} 已锚定信任根并通过链验签` : x509Res.errors.map((e) => `[${e.code}] ${e.message}`).join("；"),
      cert,
      x509Result: x509Res,
    };
  }

  // 无信任锚：检查证书自身有效期窗口，自签名证书则验证自签名
  if (atMs < cert.notBefore.ms) {
    return {
      ok: false,
      trust: "UNTRUSTED",
      code: SEAL_ERROR_CODES.CERT_NOT_YET_VALID,
      reason: `${label} 证书尚未生效 (notBefore=${fmtUtcIso(cert.notBefore.ms)}, checkAt=${fmtUtcIso(atMs)})`,
      cert,
    };
  }
  if (atMs > cert.notAfter.ms) {
    return {
      ok: false,
      trust: "UNTRUSTED",
      code: SEAL_ERROR_CODES.CERT_EXPIRED,
      reason: `${label} 证书已过期 (notAfter=${fmtUtcIso(cert.notAfter.ms)}, checkAt=${fmtUtcIso(atMs)})`,
      cert,
    };
  }
  if (cert.subject.canon === cert.issuer.canon) {
    const x509Self = await verifyX509(derToPemCert(leafDer), { at: atIso, leaf: 1, sm2Id });
    if (x509Self.verdict !== "PASS") {
      return {
        ok: false,
        trust: "UNTRUSTED",
        code: x509Self.errors[0]?.code || SEAL_ERROR_CODES.TRUST_CHAIN_FAILED,
        reason: `${label} 自签名验证失败: ${x509Self.errors.map((e) => e.message).join("；")}`,
        cert,
      };
    }
  }
  return {
    ok: true,
    trust: "UNTRUSTED",
    code: null,
    reason: `${label} 证书有效期通过（未提供信任锚，不判可信）`,
    cert,
  };
}

// ============================================================
// SESeal / SES_Signature 共享核验内核
// ============================================================

async function checkSignerAuthorized(signerCertDer, property, sm2Id) {
  const list = property.certList || [];
  if (!list.length) {
    return { ok: false, reason: "SESeal.property.certList 为空，未授权任何签章人证书" };
  }
  if (property.certListType === 1) {
    for (let i = 0; i < list.length; i++) {
      if (ctEqual(list[i], signerCertDer)) {
        return { ok: true, matchIndex: i, mode: "certDER" };
      }
    }
    return { ok: false, reason: `签章人证书不在 SESeal.certList（${list.length} 张授权证书）内` };
  }
  if (property.certListType === 2) {
    const cache = new Map();
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      const algInfo = normalizeHashAlg(entry.type);
      if (!algInfo) continue;
      let actual = cache.get(algInfo.key);
      if (!actual) {
        actual = await computeDigest(algInfo, signerCertDer);
        cache.set(algInfo.key, actual);
      }
      if (ctEqual(actual, entry.value)) {
        return { ok: true, matchIndex: i, mode: `certDigest(${algInfo.label})`, digestHex: bytesToHex(actual) };
      }
    }
    return {
      ok: false,
      reason: `签章人证书摘要不匹配 SESeal.certDigestList（${list.length} 项授权摘要）`,
      sm2Id,
    };
  }
  return { ok: false, reason: `不支持的 certListType=${property.certListType}` };
}

async function verifySealObject(eseal, opts = {}, checkTime) {
  const errors = [];
  const warnings = [];
  const sm2Id = opts.sm2Id ?? "auto";

  // 1. 制章人证书解析与印章签名验证
  if (eseal.signInfo.certParseError) {
    errors.push({
      code: SEAL_ERROR_CODES.CERT_PARSE_ERROR,
      component: "sealCert",
      message: `制章人证书解析失败: ${eseal.signInfo.certParseError}`,
    });
  }
  const sealSigCheck = await verifySignatureOverBytes({
    payload: eseal.sealInfoDer,
    signatureBytes: eseal.signInfo.signatureBytes,
    sigAlgOid: eseal.signInfo.signatureAlgOid,
    cert: eseal.signInfo.cert,
    label: "SESeal(eSealInfo)",
    sm2Id,
  });
  if (!sealSigCheck.ok) {
    errors.push({
      code: SEAL_ERROR_CODES.SEAL_SIGNATURE_INVALID,
      component: "sealSignature",
      message: sealSigCheck.reason,
    });
  }

  // 2. 印章有效期顺序与窗口校验
  const vs = eseal.property.validStart.ms;
  const ve = eseal.property.validEnd.ms;
  let validityCheck = { ok: true, validStart: fmtUtcIso(vs), validEnd: fmtUtcIso(ve), refTime: fmtUtcIso(checkTime.ms) };
  if (ve < vs) {
    validityCheck = { ...validityCheck, ok: false, code: SEAL_ERROR_CODES.SEAL_VALIDITY_INVALID, reason: `印章 validEnd (${fmtUtcIso(ve)}) 早于 validStart (${fmtUtcIso(vs)})` };
    errors.push({ code: SEAL_ERROR_CODES.SEAL_VALIDITY_INVALID, component: "sealValidity", message: validityCheck.reason });
  } else if (checkTime.ms < vs) {
    validityCheck = { ...validityCheck, ok: false, code: SEAL_ERROR_CODES.SEAL_NOT_YET_VALID, reason: `印章尚未生效：判定时刻 ${fmtUtcIso(checkTime.ms)} < validStart ${fmtUtcIso(vs)}` };
    errors.push({ code: SEAL_ERROR_CODES.SEAL_NOT_YET_VALID, component: "sealValidity", message: validityCheck.reason });
  } else if (checkTime.ms > ve) {
    validityCheck = { ...validityCheck, ok: false, code: SEAL_ERROR_CODES.SEAL_EXPIRED, reason: `印章已过期：判定时刻 ${fmtUtcIso(checkTime.ms)} > validEnd ${fmtUtcIso(ve)}` };
    errors.push({ code: SEAL_ERROR_CODES.SEAL_EXPIRED, component: "sealValidity", message: validityCheck.reason });
  }

  return { sealSigCheck, validityCheck, errors, warnings };
}

async function verifySesSignatureCore(sesSig, rawSignedDataBytes, declaredMethod, opts = {}) {
  const errors = [];
  const warnings = [];
  const sm2Id = opts.sm2Id ?? "auto";
  const signTime = sesSig.toSign.timeInfo;
  const certCheckTime = resolveCheckTimestamp(opts.at, signTime.ms);

  // 1. 印章 SESeal 自身验证（以 signTime 作为印章有效期判定时刻）
  const sealCheckTime = { explicit: false, ms: signTime.ms, iso: signTime.iso };
  const sealVerify = await verifySealObject(sesSig.toSign.eseal, opts, sealCheckTime);
  errors.push(...sealVerify.errors);
  warnings.push(...sealVerify.warnings);
  if (certCheckTime.explicit && (certCheckTime.ms < sesSig.toSign.eseal.property.validStart.ms || certCheckTime.ms > sesSig.toSign.eseal.property.validEnd.ms)) {
    warnings.push(`印章在签章时刻 ${signTime.iso} 有效，但已超出指定核验时刻 ${certCheckTime.iso} 的印章有效期`);
  }

  // 2. 签章人证书解析与 SES_Signature.signature 对 toSign 原切片验签
  if (sesSig.certParseError) {
    errors.push({
      code: SEAL_ERROR_CODES.CERT_PARSE_ERROR,
      component: "signerCert",
      message: `签章人证书解析失败: ${sesSig.certParseError}`,
    });
  }
  const signerSigCheck = await verifySignatureOverBytes({
    payload: sesSig.toSignDer,
    signatureBytes: sesSig.signatureBytes,
    sigAlgOid: sesSig.signatureAlgOid,
    cert: sesSig.cert,
    label: "SES_Signature(toSign)",
    sm2Id,
  });
  if (!signerSigCheck.ok) {
    errors.push({
      code: SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID,
      component: "signerSignature",
      message: signerSigCheck.reason,
    });
  }

  // 3. 签章人证书是否在 SESeal.certList 中授权
  const authCheck = await checkSignerAuthorized(sesSig.certDer, sesSig.toSign.eseal.property, sm2Id);
  if (!authCheck.ok) {
    errors.push({
      code: SEAL_ERROR_CODES.UNAUTHORIZED_SIGNER,
      component: "certList",
      message: authCheck.reason,
    });
  }

  // 4. dataHash 与原始被签数据（OFD Signature.xml 或 PDF signedBytes）核对
  let dataHashCheck = { checked: false, ok: null, reason: "独立 SignedValue.dat 模式（无外部 Signature.xml，未校验 dataHash 原文）" };
  if (rawSignedDataBytes != null) {
    const sigAlg = SEAL_SIG_ALGS[sesSig.signatureAlgOid];
    let hashInfo = sigAlg ? HASH_ALGS[sigAlg.hash] : null;
    if (!hashInfo && declaredMethod) hashInfo = normalizeHashAlg(declaredMethod);
    if (!hashInfo) {
      dataHashCheck = { checked: true, ok: false, reason: `无法确定 dataHash 摘要算法 (sigAlg=${sesSig.signatureAlgOid})` };
      errors.push({ code: SEAL_ERROR_CODES.UNSUPPORTED_DIGEST_ALG, component: "dataHash", message: dataHashCheck.reason });
    } else {
      if (declaredMethod) {
        const declNorm = String(declaredMethod).trim().toLowerCase().replace(/^oid:/, "");
        if (declNorm !== sesSig.signatureAlgOid.toLowerCase()) {
          const declHash = normalizeHashAlg(declaredMethod);
          const declSig = SEAL_SIG_ALGS[declNorm];
          if (declSig && declSig.kind !== (sigAlg && sigAlg.kind)) {
            errors.push({
              code: SEAL_ERROR_CODES.FORMAT_ERROR,
              component: "signatureMethod",
              message: `Signature.xml 声明 SignatureMethod=${declaredMethod} 与 SES_Signature 算法 ${sesSig.signatureAlgOid} 冲突`,
            });
          } else if (!declSig && declHash && declHash.key !== hashInfo.key) {
            errors.push({
              code: SEAL_ERROR_CODES.FORMAT_ERROR,
              component: "signatureMethod",
              message: `Signature.xml 声明摘要 ${declaredMethod} 与 SES_Signature 摘要 ${hashInfo.label} 冲突`,
            });
          }
        }
      }
      const actualDigest = await computeDigest(hashInfo, rawSignedDataBytes);
      const match = ctEqual(actualDigest, sesSig.toSign.dataHash);
      dataHashCheck = {
        checked: true,
        ok: match,
        alg: hashInfo.label,
        expectedHex: sesSig.toSign.dataHashHex,
        actualHex: bytesToHex(actualDigest),
        reason: match ? `dataHash (${hashInfo.label}) 匹配` : `dataHash (${hashInfo.label}) 不一致：期望 ${sesSig.toSign.dataHashHex}，实际 ${bytesToHex(actualDigest)}`,
      };
      if (!match) {
        errors.push({ code: SEAL_ERROR_CODES.DATA_HASH_MISMATCH, component: "dataHash", message: dataHashCheck.reason });
      }
    }
  }

  // 5. 证书有效期与可选信任锚证书链校验
  const extraCertDers = [];
  if (opts.certs) {
    try {
      const parsedExtras = await parseExtraCertsPem(opts.certs);
      for (const c of parsedExtras) extraCertDers.push(c.der);
    } catch (e) {
      errors.push({ code: SEAL_ERROR_CODES.CERT_PARSE_ERROR, component: "extraCerts", message: e.message });
    }
  }
  const sealMakerDers = [...extraCertDers];
  const signerExtras = [...extraCertDers];
  if (sesSig.toSign.eseal.signInfo.cert && sesSig.cert && sesSig.cert.issuer.canon === sesSig.toSign.eseal.signInfo.cert.subject.canon) {
    signerExtras.push(sesSig.toSign.eseal.signInfo.certDer);
  }
  const signerTrust = await verifyCertTrust({
    leafDer: sesSig.certDer,
    extraCertDers: signerExtras,
    label: "签章人",
    anchor: opts.anchor,
    atIso: certCheckTime.iso,
    atMs: certCheckTime.ms,
    sm2Id,
  });
  if (!signerTrust.ok) {
    errors.push({
      code: signerTrust.code || SEAL_ERROR_CODES.TRUST_CHAIN_FAILED,
      component: signerTrust.trust === "ANCHORED" || opts.anchor ? "trustChain" : "certValidity",
      message: signerTrust.reason,
    });
  }

  let sealMakerTrust = signerTrust;
  if (!ctEqual(sesSig.toSign.eseal.signInfo.certDer, sesSig.certDer)) {
    sealMakerTrust = await verifyCertTrust({
      leafDer: sesSig.toSign.eseal.signInfo.certDer,
      extraCertDers: sealMakerDers,
      label: "制章人",
      anchor: opts.anchor,
      atIso: certCheckTime.iso,
      atMs: certCheckTime.ms,
      sm2Id,
    });
    if (!sealMakerTrust.ok) {
      errors.push({
        code: sealMakerTrust.code || SEAL_ERROR_CODES.TRUST_CHAIN_FAILED,
        component: opts.anchor ? "trustChain" : "certValidity",
        message: sealMakerTrust.reason,
      });
    }
  }

  let trust = "UNTRUSTED";
  if (opts.anchor && String(opts.anchor).trim()) {
    trust = (signerTrust.trust === "ANCHORED" && sealMakerTrust.trust === "ANCHORED")
      ? "ANCHORED"
      : (signerTrust.trust === "MISMATCH" || sealMakerTrust.trust === "MISMATCH" ? "MISMATCH" : "UNTRUSTED");
  }

  return {
    standard: sesSig.standard,
    version: sesSig.version,
    trust,
    signTime: signTime.iso,
    checkTime: certCheckTime.iso,
    sealSigCheck: sealVerify.sealSigCheck,
    signerSigCheck,
    authCheck,
    validityCheck: sealVerify.validityCheck,
    dataHashCheck,
    signerTrust,
    sealMakerTrust,
    errors,
    warnings,
  };
}

async function parseExtraCertsPem(pemText) {
  const s = String(pemText || "").trim();
  if (!s) return [];
  const res = [];
  const re = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    const der = b64ToBytes(m[1].replace(/\s+/g, ""));
    res.push(parseCertificate(der, "补充证书"));
  }
  if (!res.length) throw new Error("补充证书参数未包含有效的 -----BEGIN CERTIFICATE----- 块");
  return res;
}

// ============================================================
// 1. OFD 电子印章验签（GB/T 33190-2016 + GM/T 0031 / GB/T 38540）
// ============================================================

export async function verifyOfdSeal(input, opts = {}) {
  const bytes = coerceInputBytes(input, opts);
  const baseResult = {
    format: "ofd",
    verdict: "FAIL",
    ok: false,
    trust: "UNTRUSTED",
    signatures: [],
    images: [],
    errors: [],
    warnings: [],
  };
  if (!bytes.length) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.EMPTY_INPUT, component: "input", message: "输入为空" });
    return baseResult;
  }

  let zip;
  try {
    zip = parseZipContainer(bytes, opts);
  } catch (e) {
    if (isLimitError(e)) throw e;
    baseResult.errors.push({ code: SEAL_ERROR_CODES.ZIP_ERROR, component: "zip", message: e.message });
    return baseResult;
  }

  let ofdEntry;
  try {
    ofdEntry = zip.readEntryRaw("OFD.xml");
  } catch (e) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.ZIP_ERROR, component: "OFD.xml", message: e.message });
    return baseResult;
  }
  if (!ofdEntry) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.FORMAT_ERROR, component: "OFD.xml", message: "ZIP 归档中未找到 OFD.xml，不是有效 OFD 文档" });
    return baseResult;
  }

  let ofdRoot;
  try {
    ofdRoot = parseXml(ofdEntry.bytes, "OFD.xml");
  } catch (e) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.XML_ERROR, component: "OFD.xml", message: e.message });
    return baseResult;
  }

  const sigIndexPaths = [];
  for (const docBody of xmlChildren(ofdRoot, "DocBody")) {
    for (const sigNode of xmlChildren(docBody, "Signatures")) {
      const p = String(sigNode.text || "").trim();
      if (p) sigIndexPaths.push(resolveOfdRefPath(p, "OFD.xml", zip));
    }
  }
  if (!sigIndexPaths.length) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.MISSING_SIGNATURES, component: "Signatures", message: "OFD.xml 未声明 <Signatures> 索引（文档无电子签章）" });
    return baseResult;
  }

  const signaturesOut = [];
  const imagesOut = [];
  let allAnchored = true;
  let sawAnchor = !!(opts.anchor && String(opts.anchor).trim());

  for (const sigListPath of sigIndexPaths) {
    let sigListRaw;
    try {
      sigListRaw = zip.readEntryRaw(sigListPath);
    } catch (e) {
      baseResult.errors.push({ code: SEAL_ERROR_CODES.ZIP_ERROR, component: "Signatures.xml", message: e.message });
      continue;
    }
    if (!sigListRaw) {
      baseResult.errors.push({ code: SEAL_ERROR_CODES.MISSING_FILE_REF, component: "Signatures.xml", message: `未找到签名列表文件: ${sigListPath}` });
      continue;
    }

    let sigListRoot;
    try {
      sigListRoot = parseXml(sigListRaw.bytes, sigListPath);
    } catch (e) {
      baseResult.errors.push({ code: SEAL_ERROR_CODES.XML_ERROR, component: sigListPath, message: e.message });
      continue;
    }

    const sigRefs = xmlChildren(sigListRoot, "Signature");
    if (!sigRefs.length) {
      baseResult.errors.push({ code: SEAL_ERROR_CODES.MISSING_SIGNATURES, component: sigListPath, message: `${sigListPath} 不含任何 <Signature> 条目` });
      continue;
    }

    for (let idx = 0; idx < sigRefs.length; idx++) {
      const sRef = sigRefs[idx];
      const signId = sRef.attrs.ID || `#${idx + 1}`;
      const signType = sRef.attrs.Type || "Seal";
      let baseLoc = String(sRef.attrs.BaseLoc || "").trim();
      if (!baseLoc) {
        baseResult.errors.push({ code: SEAL_ERROR_CODES.XML_ERROR, component: "Signature", message: `Signature(${signId}) 缺少 BaseLoc 属性` });
        continue;
      }
      if (!/\.xml$/i.test(baseLoc)) {
        baseLoc = baseLoc.replace(/\/+$/, "") + "/Signature.xml";
      }
      const sigXmlPath = resolveOfdRefPath(baseLoc, sigListPath, zip);
      const sigRecord = {
        index: signaturesOut.length + 1,
        id: signId,
        type: signType,
        signatureXmlPath: sigXmlPath,
        signedValuePath: null,
        standard: null,
        version: null,
        ok: false,
        trust: "UNTRUSTED",
        references: [],
        errors: [],
        warnings: [],
      };

      let sigXmlRaw;
      try {
        sigXmlRaw = zip.readEntryRaw(sigXmlPath);
      } catch (e) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.ZIP_ERROR, component: "Signature.xml", message: e.message });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }
      if (!sigXmlRaw) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.MISSING_FILE_REF, component: "Signature.xml", message: `未找到 Signature.xml: ${sigXmlPath}` });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }

      let sigXmlRoot;
      try {
        sigXmlRoot = parseXml(sigXmlRaw.bytes, sigXmlPath);
      } catch (e) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.XML_ERROR, component: "Signature.xml", message: e.message });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }

      const signedInfoEl = xmlChild(sigXmlRoot, "SignedInfo");
      const signedValEl = xmlChild(sigXmlRoot, "SignedValue");
      if (!signedInfoEl || !signedValEl || !String(signedValEl.text || "").trim()) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.XML_ERROR, component: "Signature.xml", message: `${sigXmlPath} 缺少 <SignedInfo> 或 <SignedValue>` });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }

      const sigMethodEl = xmlChild(signedInfoEl, "SignatureMethod");
      const declaredMethod = sigMethodEl ? String(sigMethodEl.text || "").trim() : "";
      const sigDateEl = xmlChild(signedInfoEl, "SignatureDateTime");
      const sigDateTimeXml = sigDateEl ? String(sigDateEl.text || "").trim() : "";
      const referencesEl = xmlChild(signedInfoEl, "References");
      const defaultCheckMethod = (referencesEl && referencesEl.attrs.CheckMethod) || "1.2.156.10197.1.401";
      const refEls = referencesEl ? xmlChildren(referencesEl, "Reference") : [];

      if (!refEls.length) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.XML_ERROR, component: "reference", message: `${sigXmlPath} <References> 不含任何 <Reference> 条目` });
      }

      for (const rEl of refEls) {
        const fileRef = String(rEl.attrs.FileRef || "").trim();
        const checkMethodRaw = String(rEl.attrs.CheckMethod || defaultCheckMethod || "").trim();
        const checkValEl = xmlChild(rEl, "CheckValue");
        const checkValText = checkValEl ? String(checkValEl.text || "").trim() : "";
        const refPath = resolveOfdRefPath(fileRef, sigXmlPath, zip);
        const algInfo = normalizeHashAlg(checkMethodRaw);

        if (!fileRef) {
          const err = { code: SEAL_ERROR_CODES.XML_ERROR, component: "reference", message: "存在空 FileRef 属性的 <Reference>" };
          sigRecord.references.push({ fileRef, resolvedPath: "", checkMethod: checkMethodRaw, ok: false, reason: err.message });
          sigRecord.errors.push(err);
          continue;
        }
        if (!algInfo) {
          const err = { code: SEAL_ERROR_CODES.UNSUPPORTED_DIGEST_ALG, component: "reference", message: `Reference(${fileRef}) 使用不支持的摘要算法: ${checkMethodRaw}` };
          sigRecord.references.push({ fileRef, resolvedPath: refPath, checkMethod: checkMethodRaw, ok: false, reason: err.message });
          sigRecord.errors.push(err);
          continue;
        }
        let expectedDigest;
        try {
          expectedDigest = b64ToBytes(checkValText);
        } catch {
          const err = { code: SEAL_ERROR_CODES.XML_ERROR, component: "reference", message: `Reference(${fileRef}) CheckValue 不是合法 Base64` };
          sigRecord.references.push({ fileRef, resolvedPath: refPath, checkMethod: algInfo.label, ok: false, reason: err.message });
          sigRecord.errors.push(err);
          continue;
        }
        if (expectedDigest.length !== algInfo.len) {
          const err = { code: SEAL_ERROR_CODES.REFERENCE_DIGEST_MISMATCH, component: "reference", message: `Reference(${fileRef}) CheckValue 长度 ${expectedDigest.length} ≠ ${algInfo.label} 长度 ${algInfo.len}` };
          sigRecord.references.push({ fileRef, resolvedPath: refPath, checkMethod: algInfo.label, ok: false, reason: err.message });
          sigRecord.errors.push(err);
          continue;
        }

        let targetRaw;
        try {
          targetRaw = zip.readEntryRaw(refPath, { allowBadCrcForStored: true });
        } catch (e) {
          const err = { code: SEAL_ERROR_CODES.ZIP_ERROR, component: "reference", message: `读取 Reference(${fileRef}) 失败: ${e.message}` };
          sigRecord.references.push({ fileRef, resolvedPath: refPath, checkMethod: algInfo.label, ok: false, reason: err.message });
          sigRecord.errors.push(err);
          continue;
        }
        if (!targetRaw) {
          const err = { code: SEAL_ERROR_CODES.MISSING_FILE_REF, component: "reference", message: `Reference(${fileRef}) 指向的文件在 OFD 归档中缺失 (${refPath})` };
          sigRecord.references.push({ fileRef, resolvedPath: refPath, checkMethod: algInfo.label, ok: false, reason: err.message });
          sigRecord.errors.push(err);
          continue;
        }

        const actualDigest = await computeDigest(algInfo, targetRaw.bytes);
        const digestOk = ctEqual(actualDigest, expectedDigest);
        const crcNote = targetRaw.crcOk ? "" : "（且 ZIP CRC-32 校验失败）";
        const refOk = digestOk && targetRaw.crcOk;
        const reason = !digestOk
          ? `文件 ${fileRef} ${algInfo.label} 摘要不匹配：期望 ${bytesToHex(expectedDigest)}，实际 ${bytesToHex(actualDigest)}${crcNote}`
          : (!targetRaw.crcOk
            ? `文件 ${fileRef} ZIP CRC-32 校验失败`
            : `${algInfo.label} 摘要匹配`);
        sigRecord.references.push({
          fileRef,
          resolvedPath: refPath,
          checkMethod: algInfo.label,
          expectedHex: bytesToHex(expectedDigest),
          actualHex: bytesToHex(actualDigest),
          crcOk: targetRaw.crcOk,
          ok: refOk,
          reason,
        });
        if (!digestOk) {
          sigRecord.errors.push({ code: SEAL_ERROR_CODES.REFERENCE_DIGEST_MISMATCH, component: "reference", message: reason });
        } else if (!targetRaw.crcOk) {
          sigRecord.errors.push({ code: SEAL_ERROR_CODES.ZIP_CRC_ERROR, component: "zip", message: reason });
        }
      }

      const signedValPath = resolveOfdRefPath(String(signedValEl.text || "").trim(), sigXmlPath, zip);
      sigRecord.signedValuePath = signedValPath;
      let signedValRaw;
      try {
        signedValRaw = zip.readEntryRaw(signedValPath);
      } catch (e) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.ZIP_ERROR, component: "SignedValue.dat", message: e.message });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }
      if (!signedValRaw) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.MISSING_FILE_REF, component: "SignedValue.dat", message: `未找到签名值文件: ${signedValPath}` });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }

      let sesSig;
      try {
        sesSig = parseSesSignature(signedValRaw.bytes);
      } catch (e) {
        sigRecord.errors.push({ code: SEAL_ERROR_CODES.FORMAT_ERROR, component: "SignedValue.dat", message: `SES_Signature 解析失败: ${e.message}` });
        baseResult.errors.push(...sigRecord.errors);
        signaturesOut.push(sigRecord);
        continue;
      }

      const core = await verifySesSignatureCore(sesSig, sigXmlRaw.bytes, declaredMethod, opts);
      sigRecord.standard = sesSig.standard;
      sigRecord.version = sesSig.version;
      sigRecord.signatureDateTimeXml = sigDateTimeXml || null;
      sigRecord.sesSignature = sesSig;
      sigRecord.core = core;
      sigRecord.trust = core.trust;
      if (core.trust !== "ANCHORED") allAnchored = false;
      sigRecord.errors.push(...core.errors);
      sigRecord.warnings.push(...core.warnings);
      sigRecord.ok = sigRecord.errors.length === 0;
      baseResult.errors.push(...sigRecord.errors);
      baseResult.warnings.push(...sigRecord.warnings);
      signaturesOut.push(sigRecord);

      const pic = sesSig.toSign.eseal.picture;
      if (pic && pic.data && pic.data.length) {
        const ext = (pic.type || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        imagesOut.push({
          signatureId: signId,
          sealName: sesSig.toSign.eseal.property.name,
          esID: sesSig.toSign.eseal.esID,
          type: pic.type,
          mime: pic.mime,
          width: pic.width,
          height: pic.height,
          sha256: pic.sha256,
          bytes: pic.data,
          fileName: `ofd_seal_${signaturesOut.length}.${ext}`,
        });
      }
    }
  }

  baseResult.signatures = signaturesOut;
  baseResult.images = imagesOut;
  if (!signaturesOut.length && !baseResult.errors.length) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.MISSING_SIGNATURES, component: "Signatures", message: "未解析到任何有效 OFD 签名" });
  }
  baseResult.ok = signaturesOut.length > 0 && signaturesOut.every((s) => s.ok) && baseResult.errors.length === 0;
  baseResult.verdict = baseResult.ok ? "PASS" : "FAIL";
  if (sawAnchor) {
    baseResult.trust = allAnchored && signaturesOut.length > 0
      ? "ANCHORED"
      : (signaturesOut.some((s) => s.trust === "MISMATCH") ? "MISMATCH" : "UNTRUSTED");
  }
  return baseResult;
}

// ============================================================
// 2. PDF 电子签章离线验签（/ByteRange + /Contents CMS/SES）
// ============================================================

function findBytes(haystack, needle, from = 0) {
  const n = needle.length;
  if (!n) return from;
  const end = haystack.length - n;
  for (let i = from; i <= end; i++) {
    let j = 0;
    while (j < n && haystack[i + j] === needle[j]) j++;
    if (j === n) return i;
  }
  return -1;
}

function pdfHeaderOff(u8) {
  return findBytes(u8.subarray(0, Math.min(1024, u8.length)), TE.encode("%PDF-"), 0);
}

function pdfVersionAt(u8, off) {
  let s = "";
  for (let i = off + 5; i < u8.length && s.length < 8; i++) {
    const c = u8[i];
    if ((c >= 0x30 && c <= 0x39) || c === 0x2e) s += String.fromCharCode(c);
    else break;
  }
  return s || null;
}

function maskPdfStreamPayloads(u8) {
  // 将 stream...endstream 体替换为等长空格，防止扫描字典时误命中流内文本，同时保持所有文件偏移 1:1 不变
  const text = TD_LATIN1.decode(u8);
  const chars = text.split("");
  const streamKw = "stream";
  const endKw = "endstream";
  let pos = 0;
  while (pos < text.length) {
    const s = text.indexOf(streamKw, pos);
    if (s < 0) break;
    const prev = s === 0 ? "\n" : text[s - 1];
    const prevOk = prev === "\n" || prev === "\r" || prev === " " || prev === "\t" || prev === ">";
    let bodyStart = s + 6;
    if (!prevOk || bodyStart >= text.length) { pos = s + 6; continue; }
    if (text[bodyStart] === "\r") {
      bodyStart++;
      if (text[bodyStart] === "\n") bodyStart++;
    } else if (text[bodyStart] === "\n") {
      bodyStart++;
    } else {
      pos = s + 6;
      continue;
    }
    const e = text.indexOf(endKw, bodyStart);
    if (e < 0) break;
    for (let k = bodyStart; k < e; k++) chars[k] = " ";
    pos = e + 9;
  }
  return chars.join("");
}

function skipPdfWsAndComments(text, i) {
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === " " || c === "\t" || c === "\r" || c === "\n" || c === "\f" || c === "\0") {
      i++;
    } else if (c === "%") {
      while (i < n && text[i] !== "\r" && text[i] !== "\n") i++;
    } else {
      break;
    }
  }
  return i;
}

function readPdfDictSpan(text, startIdx) {
  const n = text.length;
  let depth = 0;
  let i = startIdx;
  while (i < n) {
    if (text[i] === "<" && text[i + 1] === "<") {
      depth++;
      i += 2;
      continue;
    }
    if (text[i] === ">" && text[i + 1] === ">") {
      depth--;
      i += 2;
      if (depth === 0) return { start: startIdx, end: i };
      continue;
    }
    if (text[i] === "(") {
      i++;
      let pDepth = 1;
      while (i < n && pDepth > 0) {
        if (text[i] === "\\") { i += 2; continue; }
        if (text[i] === "(") pDepth++;
        else if (text[i] === ")") pDepth--;
        i++;
      }
      continue;
    }
    if (text[i] === "<") {
      const endHex = text.indexOf(">", i + 1);
      if (endHex < 0) break;
      i = endHex + 1;
      continue;
    }
    if (text[i] === "%") {
      while (i < n && text[i] !== "\r" && text[i] !== "\n") i++;
      continue;
    }
    i++;
  }
  return null;
}

function readPdfLiteralString(text, startIdx) {
  const bytes = [];
  let i = startIdx + 1;
  let depth = 1;
  while (i < text.length && depth > 0) {
    const ch = text[i];
    if (ch === "\\") {
      i++;
      const esc = text[i];
      if (esc === "n") { bytes.push(10); i++; }
      else if (esc === "r") { bytes.push(13); i++; }
      else if (esc === "t") { bytes.push(9); i++; }
      else if (esc === "b") { bytes.push(8); i++; }
      else if (esc === "f") { bytes.push(12); i++; }
      else if (esc >= "0" && esc <= "7") {
        let oct = esc;
        if (text[i + 1] >= "0" && text[i + 1] <= "7") oct += text[++i];
        if (text[i + 1] >= "0" && text[i + 1] <= "7") oct += text[++i];
        bytes.push(parseInt(oct, 8) & 0xff);
        i++;
      } else if (esc === "\r") {
        i++;
        if (text[i] === "\n") i++;
      } else if (esc === "\n") {
        i++;
      } else {
        bytes.push(esc ? esc.charCodeAt(0) & 0xff : 0);
        i++;
      }
      continue;
    }
    if (ch === "(") { depth++; bytes.push(40); i++; continue; }
    if (ch === ")") {
      depth--;
      if (depth === 0) { i++; break; }
      bytes.push(41);
      i++;
      continue;
    }
    bytes.push(ch.charCodeAt(0) & 0xff);
    i++;
  }
  return { bytes: Uint8Array.from(bytes), text: TD_LATIN1.decode(Uint8Array.from(bytes)), end: i };
}

function readPdfDictEntries(text, span) {
  const entries = new Map();
  let i = span.start + 2;
  const end = span.end - 2;
  while (i < end) {
    i = skipPdfWsAndComments(text, i);
    if (i >= end) break;
    if (text[i] !== "/") { i++; continue; }
    let keyEnd = i + 1;
    while (keyEnd < end && !/[\s/<>\[\]()%]/.test(text[keyEnd])) keyEnd++;
    const key = text.slice(i + 1, keyEnd);
    i = skipPdfWsAndComments(text, keyEnd);
    if (i >= end) break;

    let val = null;
    if (text[i] === "<" && text[i + 1] === "<") {
      const sub = readPdfDictSpan(text, i);
      if (!sub) break;
      val = { kind: "dict", start: sub.start, end: sub.end, raw: text.slice(sub.start, sub.end) };
      i = sub.end;
    } else if (text[i] === "<") {
      const gt = text.indexOf(">", i + 1);
      if (gt < 0 || gt > end) break;
      val = { kind: "hex", start: i, end: gt + 1, raw: text.slice(i + 1, gt) };
      i = gt + 1;
    } else if (text[i] === "(") {
      const lit = readPdfLiteralString(text, i);
      val = { kind: "string", start: i, end: lit.end, bytes: lit.bytes, text: lit.text };
      i = lit.end;
    } else if (text[i] === "[") {
      let arrDepth = 1;
      let j = i + 1;
      while (j < end && arrDepth > 0) {
        if (text[j] === "[") arrDepth++;
        else if (text[j] === "]") arrDepth--;
        else if (text[j] === "(") { const l = readPdfLiteralString(text, j); j = l.end; continue; }
        j++;
      }
      val = { kind: "array", start: i, end: j, raw: text.slice(i + 1, j - 1) };
      i = j;
    } else if (text[i] === "/") {
      let nEnd = i + 1;
      while (nEnd < end && !/[\s/<>\[\]()%]/.test(text[nEnd])) nEnd++;
      val = { kind: "name", start: i, end: nEnd, name: text.slice(i + 1, nEnd) };
      i = nEnd;
    } else {
      let tEnd = i;
      while (tEnd < end && !/[\s/<>\[\]()%]/.test(text[tEnd])) tEnd++;
      val = { kind: "token", start: i, end: tEnd, raw: text.slice(i, tEnd) };
      i = tEnd;
    }
    if (!entries.has(key)) entries.set(key, val);
  }
  return entries;
}

function findPdfSignatureDicts(pdfBytes) {
  const masked = maskPdfStreamPayloads(pdfBytes);
  const sigs = [];
  const seenSpan = new Set();
  const re = /\/ByteRange\b/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    // 向前回溯找到包含当前 /ByteRange 的最内层 '<<'
    let pos = m.index - 1;
    let closeNest = 0;
    let dictStart = -1;
    while (pos >= 1) {
      if (masked[pos - 1] === ">" && masked[pos] === ">") {
        closeNest++;
        pos -= 2;
        continue;
      }
      if (masked[pos - 1] === "<" && masked[pos] === "<") {
        if (closeNest === 0) {
          dictStart = pos - 1;
          break;
        }
        closeNest--;
        pos -= 2;
        continue;
      }
      pos--;
    }
    if (dictStart < 0) continue;
    const span = readPdfDictSpan(masked, dictStart);
    if (!span) continue;
    const spanKey = `${span.start}:${span.end}`;
    if (seenSpan.has(spanKey)) continue;
    seenSpan.add(spanKey);

    const entries = readPdfDictEntries(masked, span);
    const brEntry = entries.get("ByteRange");
    const ctEntry = entries.get("Contents");
    if (!brEntry || !ctEntry) continue;
    sigs.push({ span, entries });
  }
  return sigs;
}

function parsePdfDate(rawStr) {
  const s = String(rawStr || "").trim().replace(/^D:/, "");
  const m = /^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(Z|[+-]\d{2}'?\d{2}'?)?/.exec(s);
  if (!m) return null;
  const ms = Date.UTC(
    +m[1],
    m[2] ? +m[2] - 1 : 0,
    m[3] ? +m[3] : 1,
    m[4] ? +m[4] : 0,
    m[5] ? +m[5] : 0,
    m[6] ? +m[6] : 0
  );
  let adj = ms;
  if (m[7] && m[7] !== "Z") {
    const clean = m[7].replace(/'/g, "");
    const om = (+clean.slice(1, 3) * 60 + +clean.slice(3, 5)) * 60000;
    adj += clean[0] === "+" ? -om : om;
  }
  return { ms: adj, iso: fmtUtcIso(adj) };
}

function extractCmsSigningTime(cms) {
  try {
    // 搜索 SignerInfo.signedAttrs 中的 signingTime (1.2.840.113549.1.9.5)
    const top = parseDerRoot(cms.der, "CMS", { allowIndefinite: true });
    const sd = top.children[1].children[0];
    const signerSet = sd.children.find((c) => c.tag === 0x31 && c !== sd.children[1]);
    if (!signerSet || !signerSet.children) return null;
    for (const si of signerSet.children) {
      const sa = (si.children || []).find((c) => c.tag === 0xa0);
      if (!sa || !sa.children) continue;
      for (const attr of sa.children) {
        if (!attr.children || attr.children.length < 2 || attr.children[0].tag !== 0x06) continue;
        if (decodeOidBytes(attr.children[0].value) === "1.2.840.113549.1.9.5") {
          const valNode = attr.children[1].children && attr.children[1].children[0];
          if (valNode) return parseSealTimeNode(valNode, "signingTime");
        }
      }
    }
  } catch { /* ignore */ }
  return null;
}

export async function verifyPdfSignature(input, opts = {}) {
  const bytes = coerceInputBytes(input, opts);
  const baseResult = {
    format: "pdf",
    pdfVersion: null,
    verdict: "FAIL",
    ok: false,
    trust: "UNTRUSTED",
    signatures: [],
    errors: [],
    warnings: [],
  };
  if (!bytes.length) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.EMPTY_INPUT, component: "input", message: "输入为空" });
    return baseResult;
  }

  const hdrOff = pdfHeaderOff(bytes);
  if (hdrOff < 0) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.PDF_ERROR, component: "pdfHeader", message: "前 1024 字节内未找到 %PDF- 头" });
    return baseResult;
  }
  baseResult.pdfVersion = pdfVersionAt(bytes, hdrOff);

  const rawSigs = findPdfSignatureDicts(bytes);
  if (!rawSigs.length) {
    baseResult.errors.push({ code: SEAL_ERROR_CODES.MISSING_SIGNATURES, component: "pdfSignatures", message: "PDF 中未找到含 /ByteRange 与 /Contents 的签章字典" });
    return baseResult;
  }

  const extraCerts = [];
  if (opts.certs) {
    try {
      for (const c of parseCertificateBundle(opts.certs)) {
        extraCerts.push(c);
      }
    } catch (e) {
      baseResult.errors.push({ code: SEAL_ERROR_CODES.CERT_PARSE_ERROR, component: "extraCerts", message: e.message });
    }
  }

  const parsedItems = rawSigs.map((item, rawIdx) => {
    const br = item.entries.get("ByteRange");
    const nums = br.kind === "array" ? br.raw.trim().split(/\s+/).filter(Boolean).map(Number) : [];
    return { ...item, rawIdx, byteRange: nums };
  });

  // 按 ByteRange 结束位置（c + d）从小到大排序以对应增量更新修订序
  parsedItems.sort((x, y) => {
    const ex = x.byteRange.length === 4 ? (x.byteRange[2] + x.byteRange[3]) : 0;
    const ey = y.byteRange.length === 4 ? (y.byteRange[2] + y.byteRange[3]) : 0;
    return ex - ey;
  });

  let allAnchored = true;
  const sawAnchor = !!(opts.anchor && String(opts.anchor).trim());

  for (let idx = 0; idx < parsedItems.length; idx++) {
    const item = parsedItems[idx];
    const isLast = idx === parsedItems.length - 1;
    const { entries, byteRange } = item;
    const ct = entries.get("Contents");
    const typeName = entries.get("Type")?.name || "Sig";
    const filterName = entries.get("Filter")?.name || "-";
    const subFilterName = entries.get("SubFilter")?.name || "-";
    const signerName = entries.get("Name")?.text || null;
    const reasonText = entries.get("Reason")?.text || null;
    const mDate = entries.get("M")?.text ? parsePdfDate(entries.get("M").text) : null;

    const sigOut = {
      index: idx + 1,
      type: typeName,
      filter: filterName,
      subFilter: subFilterName,
      name: signerName,
      reason: reasonText,
      signingTimeM: mDate ? mDate.iso : null,
      byteRange,
      ok: false,
      trust: "UNTRUSTED",
      errors: [],
      warnings: [],
    };

    // 1. ByteRange 严格区间检验
    if (byteRange.length !== 4 || byteRange.some((v) => !Number.isInteger(v) || v < 0)) {
      sigOut.errors.push({ code: SEAL_ERROR_CODES.PDF_BYTERANGE_INVALID, component: "byteRange", message: `/ByteRange 不是 4 个非负整数: [${byteRange.join(" ")}]` });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }
    const [a, b, c, d] = byteRange;
    if (a !== 0 || b <= 0 || d <= 0 || a + b >= c || c + d > bytes.length) {
      sigOut.errors.push({
        code: SEAL_ERROR_CODES.PDF_BYTERANGE_INVALID,
        component: "byteRange",
        message: `/ByteRange [${a} ${b} ${c} ${d}] 越界或非标准区间（文件长 ${bytes.length}）`,
      });
    }
    if (ct.start < a + b || ct.end > c) {
      sigOut.errors.push({
        code: SEAL_ERROR_CODES.PDF_BYTERANGE_INVALID,
        component: "byteRange",
        message: `/Contents [${ct.start}, ${ct.end}) 未严格位于 ByteRange 空洞 [${a + b}, ${c}) 内`,
      });
    }
    if (isLast && c + d < bytes.length) {
      sigOut.errors.push({
        code: SEAL_ERROR_CODES.PDF_TRAILING_MODIFICATION,
        component: "byteRange",
        message: `末次签名只覆盖到偏移 ${c + d}，其后仍有 ${bytes.length - (c + d)} 字节未签名数据`,
      });
    }

    if (sigOut.errors.length) {
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }

    // 2. 解码 /Contents 并精确切分 DER/BER TLV（允许末尾全 0x00 填充）
    let contentsRaw;
    try {
      if (ct.kind === "hex") {
        const cleanHex = ct.raw.replace(/\s+/g, "");
        if (!cleanHex || cleanHex.length % 2 || !/^[0-9a-fA-F]+$/.test(cleanHex)) {
          throw new Error("/Contents hex 非法");
        }
        contentsRaw = hexToBytes(cleanHex);
      } else if (ct.kind === "string") {
        contentsRaw = ct.bytes;
      } else {
        throw new Error(`/Contents 类型非 hex/string (${ct.kind})`);
      }
    } catch (e) {
      sigOut.errors.push({ code: SEAL_ERROR_CODES.PDF_ERROR, component: "contents", message: e.message });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }

    let tlvTop;
    try {
      tlvTop = parseDerRoot(contentsRaw, `PDF Sig #${idx + 1} /Contents`, { allowIndefinite: true, allowTrailing: true });
    } catch (e) {
      sigOut.errors.push({ code: SEAL_ERROR_CODES.CMS_ERROR, component: "contents", message: `/Contents ASN.1 解析失败: ${e.message}` });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }
    for (let k = tlvTop.end; k < contentsRaw.length; k++) {
      if (contentsRaw[k] !== 0x00) {
        sigOut.errors.push({
          code: SEAL_ERROR_CODES.CMS_ERROR,
          component: "contents",
          message: `/Contents 在 ASN.1 结束偏移 ${tlvTop.end} 之后包含非零脏字节 (偏移 ${k}=0x${contentsRaw[k].toString(16)})`,
        });
        break;
      }
    }
    const derPayload = contentsRaw.subarray(0, tlvTop.end);
    const signedBytes = concatBytes(bytes.subarray(a, a + b), bytes.subarray(c, c + d));

    // 3. 判定 /Contents 是标准 CMS ContentInfo(signedData) 还是国密直嵌 SES_Signature
    let isCms = false;
    try {
      if (tlvTop.tag === ASN1_TAG.SEQUENCE && tlvTop.children && tlvTop.children.length >= 2 && tlvTop.children[0].tag === ASN1_TAG.OID) {
        isCms = decodeOidBytes(tlvTop.children[0].value) === "1.2.840.113549.1.7.2";
      }
    } catch { isCms = false; }

    if (!isCms) {
      let sesSig = null;
      try {
        sesSig = parseSesSignature(derPayload);
      } catch {
        sesSig = null;
      }
      if (sesSig) {
        const core = await verifySesSignatureCore(sesSig, signedBytes, null, opts);
        sigOut.kind = `SES_Signature (${sesSig.standard})`;
        sigOut.trust = core.trust;
        if (core.trust !== "ANCHORED") allAnchored = false;
        sigOut.sesSignature = sesSig;
        sigOut.core = core;
        sigOut.errors.push(...core.errors);
        sigOut.warnings.push(...core.warnings);
        sigOut.ok = sigOut.errors.length === 0;
        baseResult.errors.push(...sigOut.errors);
        baseResult.warnings.push(...sigOut.warnings);
        baseResult.signatures.push(sigOut);
        continue;
      }
      sigOut.errors.push({ code: SEAL_ERROR_CODES.CMS_ERROR, component: "cms", message: "/Contents 既非 CMS SignedData 亦非 SES_Signature" });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }

    // 4. CMS SignedData 验签（复用 cmsVerify.js）
    let cms;
    try {
      cms = parseCmsDer(derPayload);
    } catch (e) {
      sigOut.errors.push({ code: SEAL_ERROR_CODES.CMS_ERROR, component: "cms", message: `CMS 解析失败: ${e.message}` });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }

    if (subFilterName === "ETSI.RFC3161" || typeName === "DocTimeStamp") {
      sigOut.errors.push({ code: SEAL_ERROR_CODES.UNSUPPORTED_SIG_ALG, component: "cms", message: "暂不支持独立 RFC 3161 DocTimeStamp 令牌验签" });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }

    let cmsOpts = { extraCerts: [...extraCerts], requireSignedAttrs: true };
    if (subFilterName === "adbe.pkcs7.sha1" && cms.attached) {
      const sha1Actual = await computeDigest(HASH_ALGS.sha1, signedBytes);
      if (!ctEqual(sha1Actual, cms.eContent)) {
        sigOut.errors.push({
          code: SEAL_ERROR_CODES.DATA_HASH_MISMATCH,
          component: "cmsDigest",
          message: `adbe.pkcs7.sha1 内嵌 SHA-1 摘要不匹配 (期望 ${bytesToHex(sha1Actual)}, 实际 ${bytesToHex(cms.eContent)})`,
        });
      }
    } else {
      if (cms.attached) {
        sigOut.errors.push({ code: SEAL_ERROR_CODES.CMS_ERROR, component: "cms", message: `PDF ${subFilterName} 必须为 detached CMS，不允许内嵌 eContent` });
      }
      cmsOpts.detachedContent = signedBytes;
    }

    let cmsResult;
    try {
      cmsResult = await verifyParsedCms(cms, cmsOpts);
    } catch (e) {
      sigOut.errors.push({ code: SEAL_ERROR_CODES.CMS_ERROR, component: "cms", message: e.message });
      baseResult.errors.push(...sigOut.errors);
      baseResult.signatures.push(sigOut);
      continue;
    }

    sigOut.kind = "CMS/PKCS#7";
    sigOut.cmsResult = cmsResult;
    for (const sr of cmsResult.signers) {
      if (!sr.ok) {
        const isDigestFail = sr.errors.some((e) => e.includes("messageDigest") || e.includes("摘要不一致"));
        sigOut.errors.push({
          code: isDigestFail ? SEAL_ERROR_CODES.DATA_HASH_MISMATCH : SEAL_ERROR_CODES.SIGNER_SIGNATURE_INVALID,
          component: isDigestFail ? "byteRangeDigest" : "cmsSignature",
          message: `签名者 #${sr.index}: ${sr.reason}`,
        });
      }
    }

    // 5. 签名者证书链与信任锚检查（复用 x509Verify.js）
    const cmsSigningTime = extractCmsSigningTime(cms);
    const refMs = cmsSigningTime ? cmsSigningTime.ms : (mDate ? mDate.ms : Date.now());
    const certCheckTime = resolveCheckTimestamp(opts.at, refMs);
    sigOut.checkTime = certCheckTime.iso;
    if (cmsSigningTime) sigOut.cmsSigningTime = cmsSigningTime.iso;

    const allPoolDers = cms.certificates.map((c) => c.der);
    if (opts.certs) {
      try {
        for (const ec of await parseExtraCertsPem(opts.certs)) allPoolDers.push(ec.der);
      } catch { /* ignore */ }
    }
    const trustChecks = [];
    for (const sr of cmsResult.signers) {
      if (!sr.cert) {
        allAnchored = false;
        trustChecks.push({ ok: false, trust: "UNTRUSTED", reason: "缺少签名者证书" });
        continue;
      }
      const tr = await verifyCertTrust({
        leafDer: sr.cert.der,
        extraCertDers: allPoolDers,
        label: `PDF 签名者 #${sr.index}`,
        anchor: opts.anchor,
        atIso: certCheckTime.iso,
        atMs: certCheckTime.ms,
        sm2Id: opts.sm2Id ?? "auto",
      });
      trustChecks.push(tr);
      if (tr.trust !== "ANCHORED") allAnchored = false;
      if (!tr.ok) {
        sigOut.errors.push({
          code: tr.code || SEAL_ERROR_CODES.TRUST_CHAIN_FAILED,
          component: sawAnchor ? "trustChain" : "certValidity",
          message: tr.reason,
        });
      }
    }
    sigOut.trustChecks = trustChecks;
    if (sawAnchor) {
      sigOut.trust = trustChecks.length > 0 && trustChecks.every((t) => t.trust === "ANCHORED")
        ? "ANCHORED"
        : (trustChecks.some((t) => t.trust === "MISMATCH") ? "MISMATCH" : "UNTRUSTED");
    }

    sigOut.ok = sigOut.errors.length === 0;
    baseResult.errors.push(...sigOut.errors);
    baseResult.warnings.push(...sigOut.warnings);
    baseResult.signatures.push(sigOut);
  }

  baseResult.ok = baseResult.signatures.length > 0 && baseResult.signatures.every((s) => s.ok) && baseResult.errors.length === 0;
  baseResult.verdict = baseResult.ok ? "PASS" : "FAIL";
  if (sawAnchor) {
    baseResult.trust = allAnchored && baseResult.signatures.length > 0
      ? "ANCHORED"
      : (baseResult.signatures.some((s) => s.trust === "MISMATCH") ? "MISMATCH" : "UNTRUSTED");
  }
  return baseResult;
}

// ============================================================
// 3. 独立 SignedValue.dat / SESeal 检验与格式识别
// ============================================================

export function detectSealDocumentFormat(input, params = null) {
  const bytes = coerceInputBytes(input, params);
  if (!bytes.length) {
    return { format: "unknown", version: null, standard: null, detail: "空输入" };
  }
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      const zip = parseZipContainer(bytes);
      if (zip.byPath.has("OFD.xml") || Array.from(zip.byPath.keys()).some((k) => k.toLowerCase() === "ofd.xml")) {
        return { format: "ofd", version: null, standard: "GB/T 33190-2016", detail: `OFD 容器 (${zip.entries.length} 条目)` };
      }
      return { format: "unknown", version: null, standard: null, detail: "ZIP 归档不含 OFD.xml" };
    } catch (e) {
      return { format: "ofd", version: null, standard: "GB/T 33190-2016", detail: `疑似损坏的 ZIP/OFD 容器 (${e.message})` };
    }
  }
  const hdr = pdfHeaderOff(bytes);
  if (hdr >= 0) {
    const ver = pdfVersionAt(bytes, hdr);
    return { format: "pdf", version: ver, standard: "ISO 32000 / PAdES", detail: `PDF-${ver || "?"} 文档` };
  }
  if (bytes[0] === 0x30) {
    try {
      const sesSig = parseSesSignature(bytes);
      return {
        format: "ses_signature",
        version: sesSig.version,
        standard: sesSig.standard,
        detail: `${sesSig.standard} v${sesSig.version} SES_Signature (SignedValue.dat)`,
      };
    } catch { /* try SESeal */ }
    try {
      const seal = parseSeSeal(bytes);
      return {
        format: "seseal",
        version: seal.version,
        standard: seal.standard,
        detail: `${seal.standard} v${seal.version} SESeal`,
      };
    } catch { /* fall through */ }
  }
  return { format: "unknown", version: null, standard: null, detail: `未识别的格式 (${bytes.length} 字节)` };
}

export async function verifyStandaloneSeal(input, opts = {}) {
  const bytes = coerceInputBytes(input, opts);
  const det = detectSealDocumentFormat(bytes);
  if (!bytes.length) {
    return { format: "unknown", verdict: "FAIL", ok: false, trust: "UNTRUSTED", errors: [{ code: SEAL_ERROR_CODES.EMPTY_INPUT, component: "input", message: "输入为空" }], warnings: [], images: [] };
  }

  if (det.format === "ses_signature") {
    let sesSig;
    try {
      sesSig = parseSesSignature(bytes);
    } catch (e) {
      return { format: "ses_signature", verdict: "FAIL", ok: false, trust: "UNTRUSTED", errors: [{ code: SEAL_ERROR_CODES.FORMAT_ERROR, component: "SignedValue.dat", message: e.message }], warnings: [], images: [] };
    }
    const core = await verifySesSignatureCore(sesSig, null, null, opts);
    const pic = sesSig.toSign.eseal.picture;
    const images = pic && pic.data && pic.data.length ? [{
      signatureId: "standalone",
      sealName: sesSig.toSign.eseal.property.name,
      esID: sesSig.toSign.eseal.esID,
      type: pic.type,
      mime: pic.mime,
      width: pic.width,
      height: pic.height,
      sha256: pic.sha256,
      bytes: pic.data,
      fileName: `seal_standalone.${(pic.type || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin"}`,
    }] : [];
    const ok = core.errors.length === 0;
    return {
      format: "ses_signature",
      standard: sesSig.standard,
      version: sesSig.version,
      verdict: ok ? "PASS" : "FAIL",
      ok,
      trust: core.trust,
      sesSignature: sesSig,
      core,
      images,
      errors: core.errors,
      warnings: ["独立 SignedValue.dat 模式：未提供外部 Signature.xml，未校验 dataHash 与 OFD Reference 文件摘要", ...core.warnings],
    };
  }

  if (det.format === "seseal") {
    let seal;
    try {
      seal = parseSeSeal(bytes);
    } catch (e) {
      return { format: "seseal", verdict: "FAIL", ok: false, trust: "UNTRUSTED", errors: [{ code: SEAL_ERROR_CODES.FORMAT_ERROR, component: "SESeal", message: e.message }], warnings: [], images: [] };
    }
    const checkTime = resolveCheckTimestamp(opts.at, Date.now());
    const v = await verifySealObject(seal, opts, checkTime);
    const extraCertDers = opts.certs ? (await parseExtraCertsPem(opts.certs)).map((c) => c.der) : [];
    const makerTrust = await verifyCertTrust({
      leafDer: seal.signInfo.certDer,
      extraCertDers,
      label: "制章人",
      anchor: opts.anchor,
      atIso: checkTime.iso,
      atMs: checkTime.ms,
      sm2Id: opts.sm2Id ?? "auto",
    });
    const errors = [...v.errors];
    if (!makerTrust.ok) {
      errors.push({
        code: makerTrust.code || SEAL_ERROR_CODES.TRUST_CHAIN_FAILED,
        component: opts.anchor ? "trustChain" : "certValidity",
        message: makerTrust.reason,
      });
    }
    const pic = seal.picture;
    const images = pic && pic.data && pic.data.length ? [{
      signatureId: "seseal",
      sealName: seal.property.name,
      esID: seal.esID,
      type: pic.type,
      mime: pic.mime,
      width: pic.width,
      height: pic.height,
      sha256: pic.sha256,
      bytes: pic.data,
      fileName: `seseal_picture.${(pic.type || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin"}`,
    }] : [];
    const ok = errors.length === 0;
    return {
      format: "seseal",
      standard: seal.standard,
      version: seal.version,
      verdict: ok ? "PASS" : "FAIL",
      ok,
      trust: opts.anchor ? makerTrust.trust : "UNTRUSTED",
      seal,
      sealSigCheck: v.sealSigCheck,
      validityCheck: v.validityCheck,
      makerTrust,
      images,
      errors,
      warnings: ["独立 SESeal 模式：仅核验印章本体签名、制章人证书与印章有效期", ...v.warnings],
    };
  }

  return {
    format: "unknown",
    verdict: "FAIL",
    ok: false,
    trust: "UNTRUSTED",
    images: [],
    errors: [{ code: SEAL_ERROR_CODES.UNKNOWN_FORMAT, component: "format", message: det.detail || "输入既非 OFD/PDF，亦非可识别的 SES_Signature / SESeal ASN.1 DER" }],
    warnings: [],
  };
}

// ============================================================
// 报告格式化与统一 op 入口
// ============================================================

function formatSealDetailsLines(sesSig, core, indent = "  ") {
  const L = [];
  const seal = sesSig.toSign.eseal;
  const prop = seal.property;
  const pic = seal.picture;
  L.push(`${indent}规范版本   : ${sesSig.standard} (v${sesSig.version})`);
  L.push(`${indent}印章标识   : esID=${seal.esID}, 名称=${prop.name}, 类型=${prop.type}, Vid=${seal.header.vid}`);
  L.push(`${indent}印章有效期 : ${prop.validStart.iso} ~ ${prop.validEnd.iso}`);
  L.push(`${indent}签章时间   : ${sesSig.toSign.timeInfo.iso}`);
  L.push(`${indent}印章图像   : ${pic.type} (${pic.width}x${pic.height} mm, ${pic.data.length} B, SHA-256=${pic.sha256})`);
  L.push(`${indent}制章签名   : [${core.sealSigCheck.ok ? "PASS" : "FAIL"}] ${seal.signInfo.signatureAlgLabel}${core.sealSigCheck.sm2Id ? ` · SM2 ID=${core.sealSigCheck.sm2Id}` : ""}${core.sealSigCheck.ok ? "" : " — " + core.sealSigCheck.reason}`);
  L.push(`${indent}签章签名   : [${core.signerSigCheck.ok ? "PASS" : "FAIL"}] ${sesSig.signatureAlgLabel}${core.signerSigCheck.sm2Id ? ` · SM2 ID=${core.signerSigCheck.sm2Id}` : ""}${core.signerSigCheck.ok ? "" : " — " + core.signerSigCheck.reason}`);
  L.push(`${indent}签章人授权 : [${core.authCheck.ok ? "PASS" : "FAIL"}] certListType=${prop.certListType} (${prop.certList.length} 项)${core.authCheck.ok ? ` · 匹配 #${core.authCheck.matchIndex + 1} (${core.authCheck.mode})` : " — " + core.authCheck.reason}`);
  L.push(`${indent}印章时间窗 : [${core.validityCheck.ok ? "PASS" : "FAIL"}] ${core.validityCheck.ok ? "validStart <= signTime <= validEnd" : core.validityCheck.reason}`);
  L.push(`${indent}dataHash   : [${core.dataHashCheck.checked ? (core.dataHashCheck.ok ? "PASS" : "FAIL") : "SKIP"}] ${core.dataHashCheck.reason}`);
  if (sesSig.cert) {
    L.push(`${indent}签章人证书 : ${sesSig.cert.subject.text} (签发者: ${sesSig.cert.issuer.text}, 有效期 ${fmtUtcIso(sesSig.cert.notBefore.ms)} ~ ${fmtUtcIso(sesSig.cert.notAfter.ms)})`);
  }
  if (seal.signInfo.cert) {
    L.push(`${indent}制章人证书 : ${seal.signInfo.cert.subject.text} (签发者: ${seal.signInfo.cert.issuer.text})`);
  }
  L.push(`${indent}证书/信任链: [${core.signerTrust.ok && core.sealMakerTrust.ok ? "PASS" : "FAIL"}] trust=${core.trust} · ${core.signerTrust.reason}`);
  return L;
}

export function formatOfdSealReport(res) {
  const L = [];
  L.push("=== OFD 电子印章离线验签 (GB/T 33190-2016 / GM/T 0031-2014 / GB/T 38540-2020) ===");
  L.push(`验签结论 : ${res.verdict}`);
  L.push(`信任状态 : ${res.trust}`);
  L.push(`签章数量 : ${res.signatures.length}`);
  L.push("");
  for (const s of res.signatures) {
    L.push(`[签章 #${s.index}] ID=${s.id} (${s.type}) — ${s.ok ? "PASS" : "FAIL"}`);
    L.push(`  Signature.xml : ${s.signatureXmlPath}`);
    if (s.signedValuePath) L.push(`  SignedValue   : ${s.signedValuePath}`);
    if (s.references && s.references.length) {
      L.push(`  文件摘要 Reference (${s.references.length} 项):`);
      for (const r of s.references) {
        L.push(`    - [${r.ok ? "PASS" : "FAIL"}] ${r.fileRef} (${r.checkMethod}) — ${r.reason}`);
      }
    }
    if (s.sesSignature && s.core) {
      L.push(...formatSealDetailsLines(s.sesSignature, s.core, "  "));
    }
    if (s.errors.length) {
      L.push("  失败明细:");
      for (const e of s.errors) L.push(`    * [${e.code}/${e.component}] ${e.message}`);
    }
    L.push("");
  }
  if (res.errors.length && !res.signatures.length) {
    L.push("[错误]");
    for (const e of res.errors) L.push(`  - [${e.code}/${e.component}] ${e.message}`);
  }
  if (res.warnings.length) {
    L.push("[提示]");
    for (const w of res.warnings) L.push(`  - ${w}`);
  }
  return L.join("\n");
}

export function formatPdfSignatureReport(res) {
  const L = [];
  L.push("=== PDF 电子签章离线验签 (ISO 32000 / PAdES / CMS) ===");
  L.push(`PDF 版本 : ${res.pdfVersion || "?"}`);
  L.push(`验签结论 : ${res.verdict}`);
  L.push(`信任状态 : ${res.trust}`);
  L.push(`签章数量 : ${res.signatures.length}`);
  L.push("");
  for (const s of res.signatures) {
    L.push(`[签章 #${s.index}] ${s.kind || s.type} (Filter=${s.filter}, SubFilter=${s.subFilter}) — ${s.ok ? "PASS" : "FAIL"}`);
    L.push(`  ByteRange : [${s.byteRange.join(" ")}]`);
    if (s.name) L.push(`  Name      : ${s.name}`);
    if (s.reason) L.push(`  Reason    : ${s.reason}`);
    if (s.signingTimeM || s.cmsSigningTime) {
      L.push(`  签章时间  : ${s.cmsSigningTime || s.signingTimeM}`);
    }
    if (s.cmsResult) {
      for (const sr of s.cmsResult.signers) {
        L.push(`  Signer #${sr.index}: [${sr.ok ? "PASS" : "FAIL"}] ${sr.signatureAlgLabel} · 摘要=${sr.digestLabel} · ${sr.reason}`);
        if (sr.cert) {
          L.push(`    证书    : ${sr.cert.subject} (签发者: ${sr.cert.issuer}, 有效期 ${sr.cert.notBefore.text} ~ ${sr.cert.notAfter.text})`);
        }
      }
      if (s.trustChecks) {
        for (const t of s.trustChecks) {
          L.push(`  信任链    : [${t.ok ? "PASS" : "FAIL"}] trust=${t.trust} · ${t.reason}`);
        }
      }
    } else if (s.sesSignature && s.core) {
      L.push(...formatSealDetailsLines(s.sesSignature, s.core, "  "));
    }
    if (s.errors.length) {
      L.push("  失败明细:");
      for (const e of s.errors) L.push(`    * [${e.code}/${e.component}] ${e.message}`);
    }
    L.push("");
  }
  if (res.errors.length && !res.signatures.length) {
    L.push("[错误]");
    for (const e of res.errors) L.push(`  - [${e.code}/${e.component}] ${e.message}`);
  }
  if (res.warnings.length) {
    L.push("[提示]");
    for (const w of res.warnings) L.push(`  - ${w}`);
  }
  return L.join("\n");
}

export function formatStandaloneSealReport(res) {
  const L = [];
  L.push(`=== 独立印章对象离线验签 (${res.format}${res.standard ? " · " + res.standard : ""}) ===`);
  L.push(`验签结论 : ${res.verdict}`);
  L.push(`信任状态 : ${res.trust}`);
  L.push("");
  if (res.sesSignature && res.core) {
    L.push(...formatSealDetailsLines(res.sesSignature, res.core, ""));
  } else if (res.seal) {
    const s = res.seal;
    L.push(`规范版本   : ${s.standard} (v${s.version})`);
    L.push(`印章标识   : esID=${s.esID}, 名称=${s.property.name}, 类型=${s.property.type}, Vid=${s.header.vid}`);
    L.push(`授权列表   : certListType=${s.property.certListType} (${s.property.certList.length} 项)`);
    L.push(`印章图像   : ${s.picture.type} (${s.picture.width}x${s.picture.height} mm, ${s.picture.data.length} B, SHA-256=${s.picture.sha256})`);
    L.push(`制章签名   : [${res.sealSigCheck.ok ? "PASS" : "FAIL"}] ${s.signInfo.signatureAlgLabel}${res.sealSigCheck.ok ? "" : " — " + res.sealSigCheck.reason}`);
    L.push(`印章时间窗 : [${res.validityCheck.ok ? "PASS" : "FAIL"}] ${res.validityCheck.validStart} ~ ${res.validityCheck.validEnd}`);
    L.push(`制章人证书 : [${res.makerTrust.ok ? "PASS" : "FAIL"}] trust=${res.trust} · ${res.makerTrust.reason}`);
  }
  if (res.errors.length) {
    L.push("", "[错误]");
    for (const e of res.errors) L.push(`  - [${e.code}/${e.component}] ${e.message}`);
  }
  if (res.warnings.length) {
    L.push("", "[提示]");
    for (const w of res.warnings) L.push(`  - ${w}`);
  }
  return L.join("\n");
}

export async function ofdSealVerifyRun(input, p = {}) {
  const params = p || {};
  const bytes = coerceInputBytes(input, params);
  if (!bytes.length) {
    return [
      "=== OFD / PDF 电子印章离线验签 ===",
      "验签结论 : FAIL",
      "",
      "[错误] [EMPTY_INPUT/input] 输入为空：请拖入 OFD、PDF、SignedValue.dat 或 SESeal 文件（或粘贴 Base64 / Hex）。",
    ].join("\n");
  }

  const opts = {
    anchor: params.anchor,
    at: params.at,
    certs: params.certs,
    sm2Id: params.sm2Id || "auto",
  };
  const extractImages = params.extractImages !== false;
  const det = detectSealDocumentFormat(bytes);

  let res;
  let text;
  if (det.format === "ofd") {
    res = await verifyOfdSeal(bytes, opts);
    text = formatOfdSealReport(res);
  } else if (det.format === "pdf") {
    res = await verifyPdfSignature(bytes, opts);
    text = formatPdfSignatureReport(res);
  } else {
    res = await verifyStandaloneSeal(bytes, opts);
    text = formatStandaloneSealReport(res);
  }

  if (extractImages && res.images && res.images.length) {
    return {
      text,
      files: res.images.map((img) => ({
        name: img.fileName,
        mime: img.mime,
        bytes: img.bytes,
      })),
    };
  }
  return text;
}

register({
  id: "ofdSealVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "verify" },
  tags: ["domain:cryptography", "purpose:authentication", "data:bytes"],
  cat: "asym",
  name: "OFD / PDF 电子印章验签",
  desc: "离线验证 OFD 电子印章（GM/T 0031-2014 v1 与 GB/T 38540-2020 v4）、PDF 电子签章（/ByteRange + /Contents CMS，支持增量多签名）及独立 SignedValue.dat / SESeal DER。校验 Reference 文件摘要、Signature.xml dataHash、SESeal 制章签名、SES_Signature 签章签名、certList 授权、有效期与可选信任锚证书链，并提取印章图像。",
  acceptsBytes: true,
  noAuto: true,
  params: [
    {
      acceptFile: "text",
      key: "anchor",
      label: "信任锚（PEM 根证书或 SHA-256 指纹，留空则不判链信任）",
      labelKey: "param.ofdSealVerify.anchor",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- … 或 64 位 SHA-256 hex",
    },
    {
      key: "at",
      label: "验证时刻（ISO 8601 / epoch 秒，留空=签章时刻或当前）",
      labelKey: "param.ofdSealVerify.at",
      type: "text",
      default: "",
      placeholder: "2026-06-01T12:00:00Z",
    },
    {
      acceptFile: "text",
      key: "certs",
      label: "补充中间证书（PEM，可选）",
      labelKey: "param.ofdSealVerify.certs",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- …",
    },
    {
      key: "sm2Id",
      label: "SM2 签名者标识 ID（auto 自动匹配 GM/T 0009 与空 ID）",
      labelKey: "param.ofdSealVerify.sm2Id",
      type: "text",
      default: "auto",
    },
    {
      key: "extractImages",
      label: "提取印章图像为下载产物",
      labelKey: "param.ofdSealVerify.extractImages",
      type: "bool",
      default: true,
    },
  ],
  run: ofdSealVerifyRun,
});
