/*
 * tlcpAnalyze.js — TLCP 1.1 (GM/T 0024 / GB/T 38636) 与 TLS 1.2/1.3 流量解析及已知密钥解密（cat:'forensic'）。
 *
 * 覆盖能力：
 *   1) 容器与流解析：支持 PCAP (LE/BE, 微秒/纳秒)、PCAPNG (SHB/IDB/EPB/SPB) 及原始 TLS/TLCP 记录字节流；
 *      对截断/损坏容器或记录做显式诊断，不静默放行。
 *   2) 协议与套件识别：TLCP 1.1 (0x0101)、TLS 1.0/1.1/1.2 (0x0301..0x0303)、TLS 1.3 (0x0304 / supported_versions 0x002B)；
 *      完整覆盖 GM/T 0024 / GB/T 38636 国密套件（ECDHE/ECC/IBC/RSA + SM4-CBC/GCM-SM3）、RFC 8998 (TLS_SM4_GCM/CCM_SM3) 及标准 TLS 套件。
 *   3) TLCP 双证书解析与合规核验：提取服务端 Certificate 消息中的签名证书（#1）与加密证书（#2）及附加 CA 链，
 *      汇总主体/签发者/序列号/公钥算法与曲线 OID/有效期/SHA-256 指纹，核验签名证书 digitalSignature 与加密证书 keyEncipherment/keyAgreement 合规性。
 *   4) 过滤与筛选：支持 srcIp / dstIp / port / sessionState (all|complete|incomplete) 过滤。
 *   5) 已知密钥离线解密：支持 NSS keylog (CLIENT_RANDOM)、masterSecret 或 preMasterSecret（含 EMS RFC 7627 自动握手摘要），
 *      派生会话密钥并认证解密 ECC_SM4_CBC_SM3 / ECDHE_SM4_CBC_SM3 / RSA_SM4_CBC_SM3（校验 HMAC-SM3 + TLS 填充）
 *      及 ECC_SM4_GCM_SM3 / ECDHE_SM4_GCM_SM3 / RSA_SM4_GCM_SM3（校验 13 字节 TLS AAD + 16 字节 GCM tag），
 *      以及 TLS 1.2 AES-128/256-GCM/CBC 套件；导出双向应用层明文产物。
 *
 * 纯 JS、零 UI/DOM 依赖、零外发、零随机数；仅复用仓内 pure-core 原语。
 */
import { register } from "./registry.js";
import {
  hexToBytes,
  bytesToHex,
  b64ToBytes,
  decodeUtf8Lossless,
  looksLikeText,
  bytesToEscapedText,
} from "./bytesIo.js";
import { inputToBytes, parseContainer, dissectPacket } from "./pcapParse.js";
import { reassembleFlows, reassembleDir } from "./pcapDeep.js";
import { sm4Decrypt, sm4GcmDecrypt } from "./modernExt.js";
import { aesDecrypt, aesGcmDecrypt } from "./modern.js";
import { parseCertificate } from "./x509Verify.js";
import { sha256HexBytes } from "./smModuleGate.js";
import {
  deriveTlsMasterSecret,
  deriveTlsKeyBlock,
  hmacHash,
  hashBytes,
} from "./tlsKeyDerive.js";

// ============================================================
// 常量与协议表
// ============================================================
export const TLS_RECORD_TYPES = Object.freeze({
  20: "ChangeCipherSpec",
  21: "Alert",
  22: "Handshake",
  23: "ApplicationData",
});

export const TLS_VERSIONS = Object.freeze({
  0x0101: "TLCP 1.1 (0x0101)",
  0x0300: "SSL 3.0 (0x0300)",
  0x0301: "TLS 1.0 (0x0301)",
  0x0302: "TLS 1.1 (0x0302)",
  0x0303: "TLS 1.2 (0x0303)",
  0x0304: "TLS 1.3 (0x0304)",
});

export const HANDSHAKE_TYPES = Object.freeze({
  0: "HelloRequest",
  1: "ClientHello",
  2: "ServerHello",
  4: "NewSessionTicket",
  8: "EncryptedExtensions",
  11: "Certificate",
  12: "ServerKeyExchange",
  13: "CertificateRequest",
  14: "ServerHelloDone",
  15: "CertificateVerify",
  16: "ClientKeyExchange",
  20: "Finished",
});

export const TLCP_CIPHER_SUITES = Object.freeze({
  // GM/T 0024-2014 / GB/T 38636-2020 TLCP 1.1 国密套件
  0xe001: { name: "ECDHE_SM1_CBC_SM3", isTlcp: true, kex: "ECDHE", enc: "SM1-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: false, reason: "SM1 分组密码算法非公开标准且未内置" },
  0xe003: { name: "ECC_SM1_CBC_SM3", isTlcp: true, kex: "ECC", enc: "SM1-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: false, reason: "SM1 分组密码算法非公开标准且未内置" },
  0xe005: { name: "IBSDH_SM1_CBC_SM3", isTlcp: true, kex: "IBSDH", enc: "SM1-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: false, reason: "SM1 分组密码算法非公开标准且未内置" },
  0xe007: { name: "IBC_SM1_CBC_SM3", isTlcp: true, kex: "IBC", enc: "SM1-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: false, reason: "SM1 分组密码算法非公开标准且未内置" },
  0xe009: { name: "RSA_SM1_CBC_SM3", isTlcp: true, kex: "RSA", enc: "SM1-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: false, reason: "SM1 分组密码算法非公开标准且未内置" },
  0xe00a: { name: "RSA_SM1_CBC_SHA1", isTlcp: true, kex: "RSA", enc: "SM1-CBC", mode: "cbc", prfHash: "SM3", macHash: "SHA-1", encKeyLen: 16, macKeyLen: 20, fixedIvLen: 0, blockSize: 16, decryptable: false, reason: "SM1 分组密码算法非公开标准且未内置" },
  0xe011: { name: "ECDHE_SM4_CBC_SM3", isTlcp: true, kex: "ECDHE", enc: "SM4-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xe013: { name: "ECC_SM4_CBC_SM3", isTlcp: true, kex: "ECC", enc: "SM4-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xe015: { name: "IBSDH_SM4_CBC_SM3", isTlcp: true, kex: "IBSDH", enc: "SM4-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xe019: { name: "IBC_SM4_CBC_SM3", isTlcp: true, kex: "IBC", enc: "SM4-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xe01b: { name: "RSA_SM4_CBC_SM3", isTlcp: true, kex: "RSA", enc: "SM4-CBC", mode: "cbc", prfHash: "SM3", macHash: "SM3", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xe01c: { name: "RSA_SM4_CBC_SHA1", isTlcp: true, kex: "RSA", enc: "SM4-CBC", mode: "cbc", prfHash: "SM3", macHash: "SHA-1", encKeyLen: 16, macKeyLen: 20, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xe051: { name: "ECDHE_SM4_GCM_SM3", isTlcp: true, kex: "ECDHE", enc: "SM4-GCM", mode: "gcm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, blockSize: 16, decryptable: true },
  0xe053: { name: "ECC_SM4_GCM_SM3", isTlcp: true, kex: "ECC", enc: "SM4-GCM", mode: "gcm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, blockSize: 16, decryptable: true },
  0xe055: { name: "IBSDH_SM4_GCM_SM3", isTlcp: true, kex: "IBSDH", enc: "SM4-GCM", mode: "gcm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, blockSize: 16, decryptable: true },
  0xe059: { name: "IBC_SM4_GCM_SM3", isTlcp: true, kex: "IBC", enc: "SM4-GCM", mode: "gcm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, blockSize: 16, decryptable: true },
  0xe05b: { name: "RSA_SM4_GCM_SM3", isTlcp: true, kex: "RSA", enc: "SM4-GCM", mode: "gcm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, blockSize: 16, decryptable: true },
  0xe05c: { name: "RSA_SM4_GCM_SHA256", isTlcp: true, kex: "RSA", enc: "SM4-GCM", mode: "gcm", prfHash: "SHA-256", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, blockSize: 16, decryptable: true },

  // RFC 8998 TLS 1.3 SM4 套件
  0x00c6: { name: "TLS_SM4_GCM_SM3", isTlcp: false, isTls13: true, kex: "TLS13", enc: "SM4-GCM", mode: "gcm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 12, decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },
  0x00c7: { name: "TLS_SM4_CCM_SM3", isTlcp: false, isTls13: true, kex: "TLS13", enc: "SM4-CCM", mode: "ccm", prfHash: "SM3", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 12, decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },

  // 标准 TLS 1.2 套件
  0xc02b: { name: "TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256", isTlcp: false, kex: "ECDHE-ECDSA", enc: "AES-128-GCM", mode: "gcm", prfHash: "SHA-256", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, decryptable: true },
  0xc02c: { name: "TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384", isTlcp: false, kex: "ECDHE-ECDSA", enc: "AES-256-GCM", mode: "gcm", prfHash: "SHA-384", macHash: null, encKeyLen: 32, macKeyLen: 0, fixedIvLen: 4, decryptable: true },
  0xc02f: { name: "TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256", isTlcp: false, kex: "ECDHE-RSA", enc: "AES-128-GCM", mode: "gcm", prfHash: "SHA-256", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, decryptable: true },
  0xc030: { name: "TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384", isTlcp: false, kex: "ECDHE-RSA", enc: "AES-256-GCM", mode: "gcm", prfHash: "SHA-384", macHash: null, encKeyLen: 32, macKeyLen: 0, fixedIvLen: 4, decryptable: true },
  0x009c: { name: "TLS_RSA_WITH_AES_128_GCM_SHA256", isTlcp: false, kex: "RSA", enc: "AES-128-GCM", mode: "gcm", prfHash: "SHA-256", macHash: null, encKeyLen: 16, macKeyLen: 0, fixedIvLen: 4, decryptable: true },
  0x009d: { name: "TLS_RSA_WITH_AES_256_GCM_SHA384", isTlcp: false, kex: "RSA", enc: "AES-256-GCM", mode: "gcm", prfHash: "SHA-384", macHash: null, encKeyLen: 32, macKeyLen: 0, fixedIvLen: 4, decryptable: true },
  0xc023: { name: "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA256", isTlcp: false, kex: "ECDHE-ECDSA", enc: "AES-128-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-256", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xc024: { name: "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA384", isTlcp: false, kex: "ECDHE-ECDSA", enc: "AES-256-CBC", mode: "cbc", prfHash: "SHA-384", macHash: "SHA-384", encKeyLen: 32, macKeyLen: 48, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xc027: { name: "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256", isTlcp: false, kex: "ECDHE-RSA", enc: "AES-128-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-256", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xc028: { name: "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA384", isTlcp: false, kex: "ECDHE-RSA", enc: "AES-256-CBC", mode: "cbc", prfHash: "SHA-384", macHash: "SHA-384", encKeyLen: 32, macKeyLen: 48, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0x003c: { name: "TLS_RSA_WITH_AES_128_CBC_SHA256", isTlcp: false, kex: "RSA", enc: "AES-128-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-256", encKeyLen: 16, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0x003d: { name: "TLS_RSA_WITH_AES_256_CBC_SHA256", isTlcp: false, kex: "RSA", enc: "AES-256-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-256", encKeyLen: 32, macKeyLen: 32, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0x002f: { name: "TLS_RSA_WITH_AES_128_CBC_SHA", isTlcp: false, kex: "RSA", enc: "AES-128-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-1", encKeyLen: 16, macKeyLen: 20, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0x0035: { name: "TLS_RSA_WITH_AES_256_CBC_SHA", isTlcp: false, kex: "RSA", enc: "AES-256-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-1", encKeyLen: 32, macKeyLen: 20, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xc013: { name: "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA", isTlcp: false, kex: "ECDHE-RSA", enc: "AES-128-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-1", encKeyLen: 16, macKeyLen: 20, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xc014: { name: "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA", isTlcp: false, kex: "ECDHE-RSA", enc: "AES-256-CBC", mode: "cbc", prfHash: "SHA-256", macHash: "SHA-1", encKeyLen: 32, macKeyLen: 20, fixedIvLen: 0, blockSize: 16, decryptable: true },
  0xcca8: { name: "TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305_SHA256", isTlcp: false, kex: "ECDHE-RSA", enc: "ChaCha20-Poly1305", mode: "aead", prfHash: "SHA-256", decryptable: false, reason: "ChaCha20-Poly1305 TLS 记录解密未在本模块开启" },
  0xcca9: { name: "TLS_ECDHE_ECDSA_WITH_CHACHA20_POLY1305_SHA256", isTlcp: false, kex: "ECDHE-ECDSA", enc: "ChaCha20-Poly1305", mode: "aead", prfHash: "SHA-256", decryptable: false, reason: "ChaCha20-Poly1305 TLS 记录解密未在本模块开启" },

  // TLS 1.3 标准套件
  0x1301: { name: "TLS_AES_128_GCM_SHA256", isTlcp: false, isTls13: true, kex: "TLS13", enc: "AES-128-GCM", mode: "gcm", prfHash: "SHA-256", decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },
  0x1302: { name: "TLS_AES_256_GCM_SHA384", isTlcp: false, isTls13: true, kex: "TLS13", enc: "AES-256-GCM", mode: "gcm", prfHash: "SHA-384", decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },
  0x1303: { name: "TLS_CHACHA20_POLY1305_SHA256", isTlcp: false, isTls13: true, kex: "TLS13", enc: "ChaCha20-Poly1305", mode: "aead", prfHash: "SHA-256", decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },
  0x1304: { name: "TLS_AES_128_CCM_SHA256", isTlcp: false, isTls13: true, kex: "TLS13", enc: "AES-128-CCM", mode: "ccm", prfHash: "SHA-256", decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },
  0x1305: { name: "TLS_AES_128_CCM_8_SHA256", isTlcp: false, isTls13: true, kex: "TLS13", enc: "AES-128-CCM-8", mode: "ccm", prfHash: "SHA-256", decryptable: false, reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围" },
});

const OID_DISPLAY = Object.freeze({
  "1.2.156.10197.1.301": "SM2 (sm2p256v1)",
  "1.2.156.10197.1.401": "SM3",
  "1.2.156.10197.1.501": "SM2-with-SM3",
  "1.2.840.10045.2.1": "id-ecPublicKey",
  "1.2.840.10045.3.1.7": "P-256 (prime256v1)",
  "1.3.132.0.34": "P-384 (secp384r1)",
  "1.3.132.0.35": "P-521 (secp521r1)",
  "1.2.840.113549.1.1.1": "rsaEncryption",
  "1.2.840.113549.1.1.11": "sha256WithRSAEncryption",
  "1.2.840.113549.1.1.12": "sha384WithRSAEncryption",
  "1.2.840.113549.1.1.13": "sha512WithRSAEncryption",
  "1.2.840.10045.4.3.2": "ecdsa-with-SHA256",
  "1.2.840.10045.4.3.3": "ecdsa-with-SHA384",
  "1.3.101.112": "Ed25519",
});

// ============================================================
// 基础字节与格式检测工具
// ============================================================
function u16be(b, i) { return ((b[i] << 8) | b[i + 1]) >>> 0; }
function u24be(b, i) { return ((b[i] << 16) | (b[i + 1] << 8) | b[i + 2]) >>> 0; }
function u16le(b, i) { return (b[i] | (b[i + 1] << 8)) >>> 0; }
function u32le(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] * 0x1000000)) >>> 0; }
function u32be(b, i) { return (((b[i] * 0x1000000) >>> 0) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0; }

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

function ctEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function fmtVersion(v) {
  return TLS_VERSIONS[v] || `0x${v.toString(16).padStart(4, "0")}`;
}

function fmtSuite(cs) {
  const info = TLCP_CIPHER_SUITES[cs];
  const hex = `0x${cs.toString(16).padStart(4, "0")}`;
  return info ? `${info.name} (${hex})` : `未知套件 (${hex})`;
}

function suiteInfoOf(cs) {
  const known = TLCP_CIPHER_SUITES[cs];
  if (known) return { code: cs, ...known };
  if ((cs & 0xff00) === 0x1300) {
    return {
      code: cs,
      name: `TLS13_SUITE_0x${cs.toString(16).padStart(4, "0")}`,
      isTlcp: false,
      isTls13: true,
      decryptable: false,
      reason: "TLS 1.3 使用 HKDF 密钥调度，不在 TLS 1.2 / TLCP PRF 解密范围",
    };
  }
  if ((cs & 0xff00) === 0xe000) {
    return {
      code: cs,
      name: `TLCP_SUITE_0x${cs.toString(16).padStart(4, "0")}`,
      isTlcp: true,
      isTls13: false,
      decryptable: false,
      reason: "未登记 TLCP 套件，缺少加密参数映射",
    };
  }
  return {
    code: cs,
    name: `CIPHER_SUITE_0x${cs.toString(16).padStart(4, "0")}`,
    isTlcp: false,
    isTls13: false,
    decryptable: false,
    reason: "未收录套件，不支持自动解密",
  };
}

function normalizeBytesInput(input, opts = {}) {
  if (opts.rawBytes != null) {
    const rb = opts.rawBytes;
    if (rb instanceof Uint8Array) return rb;
    if (ArrayBuffer.isView(rb)) return new Uint8Array(rb.buffer, rb.byteOffset, rb.byteLength);
    if (rb instanceof ArrayBuffer) return new Uint8Array(rb);
    return Uint8Array.from(rb);
  }
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) return Uint8Array.from(input);
  const text = String(input == null ? "" : input);
  if (!text.trim()) return new Uint8Array(0);
  return inputToBytes(text, opts.inputEnc || "auto");
}

function parseOptionalHexOrBytes(val, name) {
  if (val == null) return null;
  if (val instanceof Uint8Array) return val.length ? val : null;
  if (val instanceof ArrayBuffer || ArrayBuffer.isView(val)) {
    const u8 = val instanceof ArrayBuffer ? new Uint8Array(val) : new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
    return u8.length ? u8 : null;
  }
  const s = String(val).trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) return null;
  if (!/^[0-9a-fA-F]+$/.test(s) || s.length % 2 !== 0) {
    throw new Error(`${name} 必须为偶数长度 Hex 字符串`);
  }
  return hexToBytes(s);
}

function asciiPreview(bytes, limit = 96) {
  const n = Math.min(bytes.length, limit);
  let out = "";
  for (let i = 0; i < n; i++) {
    const b = bytes[i];
    out += (b === 9 || b === 10 || b === 13 || (b >= 0x20 && b <= 0x7e)) ? String.fromCharCode(b) : ".";
  }
  return out;
}

function formatRecoveredPreview(bytes, limit = 400) {
  if (!bytes || !bytes.length) return "(空)";
  const slice = bytes.subarray(0, Math.min(bytes.length, limit));
  const suffix = bytes.length > limit ? ` …（共 ${bytes.length} 字节）` : "";
  if (looksLikeText(slice)) {
    const u = decodeUtf8Lossless(slice);
    if (u.ok) return u.text.replace(/\r/g, "\\r").replace(/\n/g, "\\n") + suffix;
  }
  return bytesToEscapedText(slice) + suffix;
}

// ============================================================
// TLS / TLCP 记录层与握手层解析
// ============================================================
function isValidRecordHeader(b, pos) {
  if (pos + 5 > b.length) return false;
  const type = b[pos];
  const ver = u16be(b, pos + 1);
  const len = u16be(b, pos + 3);
  if (type < 20 || type > 23) return false;
  if (!(ver === 0x0101 || (ver >= 0x0300 && ver <= 0x0304))) return false;
  if (len > 18432) return false;
  return true;
}

function parseExtensions(bytes) {
  const exts = [];
  let pos = 0;
  let truncated = false;
  while (pos + 4 <= bytes.length) {
    const type = u16be(bytes, pos);
    const len = u16be(bytes, pos + 2);
    pos += 4;
    if (pos + len > bytes.length) {
      truncated = true;
      break;
    }
    const data = bytes.subarray(pos, pos + len);
    pos += len;
    const rec = { type, len, data };
    if (type === 0x0000 && data.length >= 5) {
      const listLen = u16be(data, 0);
      let q = 2;
      const end = Math.min(data.length, 2 + listLen);
      const names = [];
      while (q + 3 <= end) {
        const ntype = data[q];
        const nlen = u16be(data, q + 1);
        q += 3;
        if (q + nlen > end) break;
        if (ntype === 0) {
          let s = "";
          for (let i = 0; i < nlen; i++) s += String.fromCharCode(data[q + i]);
          names.push(s);
        }
        q += nlen;
      }
      if (names.length) rec.sni = names[0];
    } else if (type === 0x0017) {
      rec.name = "extended_master_secret";
    } else if (type === 0x0016) {
      rec.name = "encrypt_then_mac";
    } else if (type === 0x002b) {
      rec.name = "supported_versions";
      if (data.length === 2) {
        rec.selectedVersion = u16be(data, 0);
      } else if (data.length >= 3 && data[0] + 1 <= data.length) {
        const versions = [];
        for (let i = 1; i + 1 < 1 + data[0]; i += 2) versions.push(u16be(data, i));
        rec.offeredVersions = versions;
      }
    } else if (type === 0x0010 && data.length >= 3) {
      const listLen = u16be(data, 0);
      let q = 2;
      const end = Math.min(data.length, 2 + listLen);
      const protos = [];
      while (q < end) {
        const plen = data[q++];
        if (q + plen > end) break;
        let s = "";
        for (let i = 0; i < plen; i++) s += String.fromCharCode(data[q + i]);
        protos.push(s);
        q += plen;
      }
      rec.alpn = protos;
    }
    exts.push(rec);
  }
  if (pos !== bytes.length) truncated = true;
  return { exts, truncated };
}

function parseClientHello(body) {
  if (body.length < 35) return { ok: false, error: "ClientHello 过短" };
  const legacyVersion = u16be(body, 0);
  const random = body.subarray(2, 34);
  let pos = 34;
  const sidLen = body[pos++];
  if (pos + sidLen + 2 > body.length) return { ok: false, error: "ClientHello session_id 截断" };
  const sessionId = body.subarray(pos, pos + sidLen);
  pos += sidLen;
  const csLen = u16be(body, pos);
  pos += 2;
  if (csLen % 2 !== 0 || pos + csLen + 1 > body.length) return { ok: false, error: "ClientHello cipher_suites 截断" };
  const cipherSuites = [];
  for (let i = 0; i < csLen; i += 2) cipherSuites.push(u16be(body, pos + i));
  pos += csLen;
  const compLen = body[pos++];
  if (pos + compLen > body.length) return { ok: false, error: "ClientHello compression_methods 截断" };
  pos += compLen;
  let extensions = [];
  let extTruncated = false;
  if (pos + 2 <= body.length) {
    const extLen = u16be(body, pos);
    pos += 2;
    const extSlice = body.subarray(pos, Math.min(body.length, pos + extLen));
    if (pos + extLen > body.length) extTruncated = true;
    const parsedExt = parseExtensions(extSlice);
    extensions = parsedExt.exts;
    if (parsedExt.truncated) extTruncated = true;
  }
  const sni = extensions.find((e) => e.sni)?.sni || null;
  const ems = extensions.some((e) => e.type === 0x0017);
  const etm = extensions.some((e) => e.type === 0x0016);
  const supVer = extensions.find((e) => e.type === 0x002b);
  const alpn = extensions.find((e) => e.alpn)?.alpn || null;
  return {
    ok: true,
    legacyVersion,
    random,
    randomHex: bytesToHex(random),
    sessionId,
    sessionIdHex: bytesToHex(sessionId),
    cipherSuites,
    extensions,
    sni,
    ems,
    etm,
    offeredVersions: supVer?.offeredVersions || null,
    alpn,
    extTruncated,
  };
}

function parseServerHello(body) {
  if (body.length < 38) return { ok: false, error: "ServerHello 过短" };
  const legacyVersion = u16be(body, 0);
  const random = body.subarray(2, 34);
  let pos = 34;
  const sidLen = body[pos++];
  if (pos + sidLen + 3 > body.length) return { ok: false, error: "ServerHello 字段截断" };
  const sessionId = body.subarray(pos, pos + sidLen);
  pos += sidLen;
  const cipherSuite = u16be(body, pos);
  pos += 2;
  const compressionMethod = body[pos++];
  let extensions = [];
  let extTruncated = false;
  if (pos + 2 <= body.length) {
    const extLen = u16be(body, pos);
    pos += 2;
    const extSlice = body.subarray(pos, Math.min(body.length, pos + extLen));
    if (pos + extLen > body.length) extTruncated = true;
    const parsedExt = parseExtensions(extSlice);
    extensions = parsedExt.exts;
    if (parsedExt.truncated) extTruncated = true;
  }
  const supVer = extensions.find((e) => e.type === 0x002b && e.selectedVersion != null);
  const negotiatedVersion = supVer ? supVer.selectedVersion : legacyVersion;
  const ems = extensions.some((e) => e.type === 0x0017);
  const etm = extensions.some((e) => e.type === 0x0016);
  const alpn = extensions.find((e) => e.alpn)?.alpn || null;
  return {
    ok: true,
    legacyVersion,
    negotiatedVersion,
    random,
    randomHex: bytesToHex(random),
    sessionId,
    sessionIdHex: bytesToHex(sessionId),
    cipherSuite,
    compressionMethod,
    extensions,
    ems,
    etm,
    alpn,
    extTruncated,
  };
}

function summarizeParsedCert(der, index, { isTlcp = false, isTls13 = false } = {}) {
  const sha256 = sha256HexBytes(der);
  const role = isTlcp
    ? (index === 0 ? "signing" : index === 1 ? "encryption" : "ca")
    : (index === 0 ? "leaf" : "ca");
  const roleLabel = role === "signing"
    ? "签名证书 (Signing Cert)"
    : role === "encryption"
      ? "加密证书 (Encryption Cert)"
      : role === "leaf"
        ? "服务器证书 (Leaf Cert)"
        : "CA 证书";

  try {
    const cert = parseCertificate(der, `Cert#${index + 1}`);
    const sigOid = cert.sigAlg?.oid || null;
    const spkiAlgName = cert.publicKey?.curveName || cert.publicKey?.label || cert.publicKey?.kind || "未知";
    const curveOid = cert.publicKey?.kind === "sm2"
      ? "1.2.156.10197.1.301"
      : cert.publicKey?.curveId === "p256"
        ? "1.2.840.10045.3.1.7"
        : cert.publicKey?.curveId === "p384"
          ? "1.3.132.0.34"
          : cert.publicKey?.curveId === "p521"
            ? "1.3.132.0.35"
            : null;
    return {
      ok: true,
      index,
      role,
      roleLabel,
      derLength: der.length,
      sha256,
      serialHex: cert.serialHex,
      subject: cert.subject?.text || "",
      issuer: cert.issuer?.text || "",
      sigAlgOid: sigOid,
      sigAlgLabel: sigOid ? (OID_DISPLAY[sigOid] || sigOid) : "未知",
      publicKeyKind: cert.publicKey?.kind || "unknown",
      publicKeyLabel: spkiAlgName,
      curveOid,
      publicKeyHex: cert.publicKey?.pointHex || null,
      rsaBits: cert.publicKey?.bits || null,
      notBeforeIso: new Date(cert.notBefore.ms).toISOString().replace(".000Z", "Z"),
      notAfterIso: new Date(cert.notAfter.ms).toISOString().replace(".000Z", "Z"),
      notBeforeMs: cert.notBefore.ms,
      notAfterMs: cert.notAfter.ms,
      keyUsage: {
        present: Boolean(cert.keyUsage?.present),
        critical: Boolean(cert.keyUsage?.critical),
        names: Array.isArray(cert.keyUsage?.names) ? [...cert.keyUsage.names] : [],
      },
      basicConstraints: cert.basicConstraints
        ? { present: cert.basicConstraints.present, ca: cert.basicConstraints.ca, pathLen: cert.basicConstraints.pathLen }
        : { present: false, ca: false, pathLen: null },
      der,
      isTls13,
    };
  } catch (e) {
    return {
      ok: false,
      index,
      role,
      roleLabel,
      derLength: der.length,
      sha256,
      error: e && e.message ? e.message : String(e),
      keyUsage: { present: false, critical: false, names: [] },
      der,
    };
  }
}

function parseCertificateMessage(body, { isTlcp = false, isTls13 = false } = {}) {
  if (body.length < 3) return { ok: false, error: "Certificate 消息过短", certs: [] };
  let pos = 0;
  let useTls13Layout = isTls13;
  if (!useTls13Layout && body.length >= 4) {
    const tls12Len = u24be(body, 0);
    const ctxLen = body[0];
    if (3 + tls12Len !== body.length && 1 + ctxLen + 3 <= body.length) {
      const tls13Len = u24be(body, 1 + ctxLen);
      if (1 + ctxLen + 3 + tls13Len === body.length) useTls13Layout = true;
    }
  }
  if (useTls13Layout) {
    const ctxLen = body[pos++];
    if (pos + ctxLen + 3 > body.length) return { ok: false, error: "TLS 1.3 Certificate context 截断", certs: [] };
    pos += ctxLen;
  }
  const listLen = u24be(body, pos);
  pos += 3;
  const end = Math.min(body.length, pos + listLen);
  const truncated = pos + listLen > body.length;
  const rawCerts = [];
  while (pos + 3 <= end) {
    const certLen = u24be(body, pos);
    pos += 3;
    if (pos + certLen > end) {
      return {
        ok: false,
        truncated: true,
        error: `证书条目截断（声明 ${certLen} 字节，剩余 ${end - pos} 字节）`,
        certs: rawCerts.map((der, idx) => summarizeParsedCert(der, idx, { isTlcp, isTls13: useTls13Layout })),
      };
    }
    const der = body.subarray(pos, pos + certLen);
    pos += certLen;
    if (useTls13Layout) {
      if (pos + 2 > end) break;
      const extLen = u16be(body, pos);
      pos += 2 + extLen;
    }
    rawCerts.push(der);
  }
  return {
    ok: !truncated,
    truncated,
    certs: rawCerts.map((der, idx) => summarizeParsedCert(der, idx, { isTlcp, isTls13: useTls13Layout })),
  };
}

function evaluateTlcpDoubleCertCompliance(certs) {
  const issues = [];
  if (!Array.isArray(certs) || certs.length === 0) {
    return {
      applicable: true,
      compliant: false,
      issues: ["未捕获服务端 Certificate 消息或证书列表为空"],
      signingCert: null,
      encryptionCert: null,
    };
  }
  const signingCert = certs[0] || null;
  const encryptionCert = certs[1] || null;

  if (!signingCert || !signingCert.ok) {
    issues.push(`签名证书（#1）解析失败${signingCert?.error ? "：" + signingCert.error : ""}`);
  } else {
    const ku = signingCert.keyUsage?.names || [];
    if (!signingCert.keyUsage?.present) {
      issues.push("签名证书（#1）缺少 KeyUsage 扩展");
    } else if (!ku.includes("digitalSignature")) {
      issues.push(`签名证书（#1）KeyUsage 缺少 digitalSignature（当前：${ku.join(", ") || "空"}）`);
    }
    if (ku.includes("keyEncipherment") && !ku.includes("digitalSignature")) {
      issues.push("签名证书（#1）仅含 keyEncipherment，疑似与加密证书错位");
    }
  }

  if (!encryptionCert) {
    issues.push("缺少加密证书（#2）：GM/T 0024 / GB/T 38636 TLCP 要求双证书（签名证书 + 加密证书）");
  } else if (!encryptionCert.ok) {
    issues.push(`加密证书（#2）解析失败${encryptionCert?.error ? "：" + encryptionCert.error : ""}`);
  } else {
    const ku = encryptionCert.keyUsage?.names || [];
    if (!encryptionCert.keyUsage?.present) {
      issues.push("加密证书（#2）缺少 KeyUsage 扩展");
    } else if (!ku.includes("keyEncipherment") && !ku.includes("keyAgreement")) {
      issues.push(`加密证书（#2）KeyUsage 缺少 keyEncipherment / keyAgreement（当前：${ku.join(", ") || "空"}）`);
    }
  }

  if (signingCert && encryptionCert && signingCert.sha256 === encryptionCert.sha256) {
    issues.push("签名证书（#1）与加密证书（#2）指纹完全相同，未落实双证书密钥分离");
  }

  return {
    applicable: true,
    compliant: issues.length === 0,
    issues,
    signingCert,
    encryptionCert,
  };
}

/**
 * 解析纯 TLS/TLCP 记录字节流（单向或原始记录流）。
 */
export function parseTlcpAndTlsRecords(input, opts = {}) {
  const bytes = normalizeBytesInput(input, opts);
  if (!bytes.length) {
    return {
      ok: false,
      errorCode: "EMPTY_INPUT",
      error: "输入为空，无法解析 TLS/TLCP 记录",
      records: [],
      handshakes: [],
      handshakeTranscript: new Uint8Array(0),
      alerts: [],
      partial: true,
      trailingBytes: 0,
    };
  }

  const records = [];
  let pos = 0;
  let ccsSeen = false;
  let invalidHeader = false;

  while (pos + 5 <= bytes.length) {
    if (!isValidRecordHeader(bytes, pos)) {
      invalidHeader = true;
      break;
    }
    const type = bytes[pos];
    const ver = u16be(bytes, pos + 1);
    const len = u16be(bytes, pos + 3);
    if (pos + 5 + len > bytes.length) {
      break; // 记录负载截断
    }
    const payload = bytes.subarray(pos + 5, pos + 5 + len);
    const encrypted = ccsSeen && type !== 20;
    records.push({
      index: records.length,
      type,
      typeName: TLS_RECORD_TYPES[type] || `type(${type})`,
      ver,
      versionName: fmtVersion(ver),
      length: len,
      offset: pos,
      payload,
      encrypted,
    });
    if (type === 20) ccsSeen = true;
    pos += 5 + len;
  }

  const partial = pos !== bytes.length;
  const trailingBytes = bytes.length - pos;
  if (records.length === 0) {
    return {
      ok: false,
      errorCode: invalidHeader ? "INVALID_RECORD_HEADER" : "TRUNCATED_RECORD",
      error: invalidHeader
        ? `偏移 ${pos} 处非有效 TLS/TLCP 记录头（首字节 0x${bytes[0].toString(16).padStart(2, "0")}）`
        : `TLS/TLCP 记录不完整（共 ${bytes.length} 字节）`,
      records: [],
      handshakes: [],
      handshakeTranscript: new Uint8Array(0),
      alerts: [],
      partial: true,
      trailingBytes: bytes.length,
    };
  }

  // 仅拼接 ChangeCipherSpec 之前的明文 Handshake 记录（CCS 后的 Finished 为密文，不可并入明文握手拆包）
  const plainHsChunks = [];
  for (const r of records) {
    if (r.type === 22 && !r.encrypted) plainHsChunks.push(r.payload);
  }
  const hsBuf = concatBytes(...plainHsChunks);
  const handshakes = [];
  const rawHsMsgs = [];
  let hPos = 0;
  let handshakeTruncated = false;

  while (hPos + 4 <= hsBuf.length) {
    const mtype = hsBuf[hPos];
    const mlen = u24be(hsBuf, hPos + 1);
    if (hPos + 4 + mlen > hsBuf.length) {
      handshakeTruncated = true;
      break;
    }
    const body = hsBuf.subarray(hPos + 4, hPos + 4 + mlen);
    const raw = hsBuf.subarray(hPos, hPos + 4 + mlen);
    rawHsMsgs.push(raw);
    const msg = {
      mtype,
      mtypeName: HANDSHAKE_TYPES[mtype] || `handshake(${mtype})`,
      length: mlen,
      body,
      raw,
    };
    if (mtype === 1) msg.parsed = parseClientHello(body);
    else if (mtype === 2) msg.parsed = parseServerHello(body);
    handshakes.push(msg);
    hPos += 4 + mlen;
  }
  if (hPos !== hsBuf.length) handshakeTruncated = true;

  // 若存在 ServerHello，可识别是否 TLCP / TLS1.3 后再精细解析 Certificate
  const shMsg = handshakes.find((m) => m.mtype === 2 && m.parsed?.ok);
  const chMsg = handshakes.find((m) => m.mtype === 1 && m.parsed?.ok);
  const negotiatedVersion = shMsg?.parsed?.negotiatedVersion || records[0]?.ver || null;
  const cipherSuite = shMsg?.parsed?.cipherSuite ?? null;
  const sInfo = cipherSuite != null ? suiteInfoOf(cipherSuite) : null;
  const isTlcp = Boolean(negotiatedVersion === 0x0101 || sInfo?.isTlcp || records.some((r) => r.ver === 0x0101));
  const isTls13 = Boolean(negotiatedVersion === 0x0304 || sInfo?.isTls13);

  for (const msg of handshakes) {
    if (msg.mtype === 11) {
      msg.parsed = parseCertificateMessage(msg.body, { isTlcp, isTls13 });
    }
  }

  const alerts = [];
  for (const r of records) {
    if (r.type === 21 && !r.encrypted && r.payload.length >= 2) {
      alerts.push({
        recordIndex: r.index,
        level: r.payload[0] === 2 ? "fatal" : r.payload[0] === 1 ? "warning" : `level(${r.payload[0]})`,
        description: r.payload[1],
      });
    }
  }

  return {
    ok: !partial && !handshakeTruncated,
    records,
    handshakes,
    handshakeTranscript: concatBytes(...rawHsMsgs),
    clientHello: chMsg?.parsed || null,
    serverHello: shMsg?.parsed || null,
    certificates: handshakes.filter((m) => m.mtype === 11).flatMap((m) => m.parsed?.certs || []),
    alerts,
    ccsSeen,
    partial,
    trailingBytes,
    handshakeTruncated,
    isTlcp,
    isTls13,
    negotiatedVersion,
    cipherSuite,
    cipherSuiteInfo: sInfo,
  };
}

// ============================================================
// Keylog 解析（NSS SSLKEYLOG）
// ============================================================
function parseKeylogText(text) {
  const byClientRandom = new Map();
  const pmsByClientRandom = new Map();
  let tls13Labels = false;
  for (const line of String(text || "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const parts = t.split(/\s+/);
    if (parts.length !== 3) continue;
    const tag = parts[0].toUpperCase();
    if (tag === "CLIENT_RANDOM" && /^[0-9a-fA-F]{64}$/.test(parts[1]) && /^[0-9a-fA-F]{96}$/.test(parts[2])) {
      byClientRandom.set(parts[1].toLowerCase(), parts[2].toLowerCase());
    } else if (tag === "PMS_CLIENT_RANDOM" && /^[0-9a-fA-F]{64}$/.test(parts[1]) && /^[0-9a-fA-F]{2,}$/.test(parts[2]) && parts[2].length % 2 === 0) {
      pmsByClientRandom.set(parts[1].toLowerCase(), parts[2].toLowerCase());
    } else if (tag !== "RSA") {
      tls13Labels = true;
    }
  }
  return { byClientRandom, pmsByClientRandom, tls13Labels };
}

// ============================================================
// 记录解密（CBC HMAC+TLS填充 & GCM 13B AAD + 16B Tag）
// ============================================================
function verifyAndUnpadTlsCbc(decrypted, macLen) {
  if (!decrypted || decrypted.length === 0) {
    return { ok: false, code: "INVALID_TLS_PADDING", error: "CBC 解密块为空" };
  }
  const padVal = decrypted[decrypted.length - 1];
  const padTotal = padVal + 1; // TLS/TLCP CBC 填充：末字节为 padding_length，共 (padding_length + 1) 字节且值均等于 padding_length
  let validPad = padTotal >= 1 && padTotal <= decrypted.length && (decrypted.length - padTotal) >= macLen ? 1 : 0;
  const checkStart = Math.max(0, decrypted.length - padTotal);
  for (let i = checkStart; i < decrypted.length; i++) {
    if (decrypted[i] !== padVal) validPad = 0;
  }
  if (!validPad) {
    return { ok: false, code: "INVALID_TLS_PADDING", error: `TLS/TLCP CBC 填充校验失败（padByte=0x${padVal.toString(16).padStart(2, "0")}）` };
  }
  const contentEnd = decrypted.length - padTotal - macLen;
  const plaintext = decrypted.subarray(0, contentEnd);
  const mac = decrypted.subarray(contentEnd, contentEnd + macLen);
  return { ok: true, plaintext, mac };
}

function buildTlsRecordMacInput(seqBig, type, ver, plainLen, data) {
  const hdr = new Uint8Array(13);
  for (let i = 0; i < 8; i++) hdr[i] = Number((seqBig >> BigInt(56 - i * 8)) & 0xffn);
  hdr[8] = type & 0xff;
  hdr[9] = (ver >> 8) & 0xff;
  hdr[10] = ver & 0xff;
  hdr[11] = (plainLen >> 8) & 0xff;
  hdr[12] = plainLen & 0xff;
  return data ? concatBytes(hdr, data) : hdr;
}

async function decryptRecordStream(recs, suite, writeKey, writeMacKey, writeIv, dirLabel) {
  const parts = [];
  const recordErrors = [];
  const stats = {
    totalRecords: recs.length,
    encryptedRecords: 0,
    appData: 0,
    decryptedAppData: 0,
    decryptedControl: 0,
    failed: 0,
  };
  let ccsSeen = false;
  let seq = 0n;
  let implicitCbcIv = writeIv && writeIv.length ? writeIv.slice() : null;

  for (const r of recs) {
    if (r.type === 20) {
      ccsSeen = true;
      seq = 0n;
      continue;
    }
    if (!ccsSeen) continue;
    stats.encryptedRecords++;
    if (r.type === 23) stats.appData++;

    const currentSeq = seq;
    seq++;

    if (suite.mode === "gcm") {
      if (r.payload.length < 24) {
        stats.failed++;
        recordErrors.push({
          dir: dirLabel,
          seq: Number(currentSeq),
          recordIndex: r.index,
          type: r.type,
          code: "RECORD_TOO_SHORT",
          error: `GCM 记录过短（${r.payload.length} 字节，至少需 24 字节 = 8B explicit_nonce + 16B tag）`,
        });
        continue;
      }
      const nonce = new Uint8Array(12);
      nonce.set(writeIv.subarray(0, 4), 0);
      nonce.set(r.payload.subarray(0, 8), 4);
      const ctWithTag = r.payload.subarray(8);
      const plainLen = ctWithTag.length - 16;
      const aad = buildTlsRecordMacInput(currentSeq, r.type, r.ver, plainLen, null);
      try {
        const pt = suite.enc.startsWith("SM4")
          ? sm4GcmDecrypt(ctWithTag, writeKey, nonce, aad, 16)
          : await aesGcmDecrypt(ctWithTag, writeKey, nonce, aad, { tagLen: 128 });
        if (r.type === 23) {
          parts.push(pt);
          stats.decryptedAppData++;
        } else {
          stats.decryptedControl++;
        }
      } catch (e) {
        stats.failed++;
        recordErrors.push({
          dir: dirLabel,
          seq: Number(currentSeq),
          recordIndex: r.index,
          type: r.type,
          code: "GCM_TAG_MISMATCH",
          error: e && e.message ? e.message : "GCM authentication tag mismatch",
        });
      }
      continue;
    }

    if (suite.mode === "cbc") {
      const bs = suite.blockSize || 16;
      const macLen = suite.macKeyLen;
      let iv;
      let ct;
      if (r.ver === 0x0301 && implicitCbcIv && implicitCbcIv.length === bs) {
        iv = implicitCbcIv;
        ct = r.payload;
      } else {
        if (r.payload.length < bs * 2) {
          stats.failed++;
          recordErrors.push({
            dir: dirLabel,
            seq: Number(currentSeq),
            recordIndex: r.index,
            type: r.type,
            code: "RECORD_TOO_SHORT",
            error: `CBC 记录过短（${r.payload.length} 字节，需 16B 显式 IV + 至少 1 密文块）`,
          });
          continue;
        }
        iv = r.payload.subarray(0, bs);
        ct = r.payload.subarray(bs);
      }
      if (ct.length === 0 || ct.length % bs !== 0) {
        stats.failed++;
        recordErrors.push({
          dir: dirLabel,
          seq: Number(currentSeq),
          recordIndex: r.index,
          type: r.type,
          code: "CBC_BLOCK_ALIGNMENT",
          error: `CBC 密文长度 ${ct.length} 非分组大小 ${bs} 的整数倍`,
        });
        continue;
      }
      let decrypted;
      try {
        decrypted = suite.enc.startsWith("SM4")
          ? sm4Decrypt(ct, writeKey, { mode: "CBC", iv, pad: false })
          : aesDecrypt(ct, writeKey, { mode: "CBC", iv, pad: false });
      } catch (e) {
        stats.failed++;
        recordErrors.push({
          dir: dirLabel,
          seq: Number(currentSeq),
          recordIndex: r.index,
          type: r.type,
          code: "CBC_DECRYPT_ERROR",
          error: e && e.message ? e.message : String(e),
        });
        continue;
      }
      if (r.ver === 0x0301 && implicitCbcIv) {
        implicitCbcIv = ct.subarray(ct.length - bs).slice();
      }
      const unpadded = verifyAndUnpadTlsCbc(decrypted, macLen);
      if (!unpadded.ok) {
        stats.failed++;
        recordErrors.push({
          dir: dirLabel,
          seq: Number(currentSeq),
          recordIndex: r.index,
          type: r.type,
          code: unpadded.code,
          error: unpadded.error,
        });
        continue;
      }
      const macInput = buildTlsRecordMacInput(currentSeq, r.type, r.ver, unpadded.plaintext.length, unpadded.plaintext);
      const expectedMac = hmacHash(suite.macHash, writeMacKey, macInput);
      if (!ctEqual(unpadded.mac, expectedMac)) {
        stats.failed++;
        recordErrors.push({
          dir: dirLabel,
          seq: Number(currentSeq),
          recordIndex: r.index,
          type: r.type,
          code: "MAC_MISMATCH",
          error: `${suite.macHash} MAC 校验失败（seq=${currentSeq}，密钥不匹配或密文被篡改）`,
        });
        continue;
      }
      if (r.type === 23) {
        parts.push(unpadded.plaintext);
        stats.decryptedAppData++;
      } else {
        stats.decryptedControl++;
      }
      continue;
    }
  }

  const merged = concatBytes(...parts);
  return {
    bytes: merged,
    hex: bytesToHex(merged),
    parts,
    stats,
    recordErrors,
  };
}

/**
 * 解密指定会话的应用层数据。
 * @param {object} session analyzeTlcpCapture 返回的会话对象
 * @param {object|string} keyMaterial { keylog?, masterSecret?, preMasterSecret?, handshakeMessages? }
 */
export async function decryptTlcpApplicationData(session, keyMaterial = {}) {
  if (!session || typeof session !== "object") {
    return { ok: false, errorCode: "INVALID_SESSION", error: "缺少有效会话对象" };
  }
  const km = typeof keyMaterial === "string"
    ? (/CLIENT_RANDOM|PMS_CLIENT_RANDOM/i.test(keyMaterial) ? { keylog: keyMaterial } : { masterSecret: keyMaterial })
    : (keyMaterial || {});

  const suite = session.cipherSuiteInfo || (session.cipherSuite != null ? suiteInfoOf(session.cipherSuite) : null);
  if (session.negotiatedVersion === 0x0304 || suite?.isTls13) {
    return {
      ok: false,
      errorCode: "TLS13_UNSUPPORTED",
      error: "TLS 1.3 使用 HKDF 多密钥期密钥调度，不适用 TLCP / TLS 1.2 PRF 离线解密",
    };
  }
  if (!suite || !suite.decryptable) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_CIPHER_SUITE",
      error: suite ? `${suite.name} 不在当前解密范围：${suite.reason || "不支持"}` : "未识别协商套件",
    };
  }
  if (!session.clientRandom || !session.serverRandom) {
    return {
      ok: false,
      errorCode: "INCOMPLETE_HANDSHAKE",
      error: "会话缺少 ClientHello 或 ServerHello 随机数，无法派生 key_block",
    };
  }

  let masterSecret = null;
  let keySource = null;

  const explicitMs = parseOptionalHexOrBytes(km.masterSecret, "masterSecret");
  const explicitPms = parseOptionalHexOrBytes(km.preMasterSecret, "preMasterSecret");
  const keylog = km.keylog ? parseKeylogText(km.keylog) : null;

  if (explicitMs) {
    if (explicitMs.length !== 48) {
      return {
        ok: false,
        errorCode: "INVALID_MASTER_SECRET",
        error: `masterSecret 须为 48 字节（96 hex），当前 ${explicitMs.length} 字节`,
      };
    }
    masterSecret = explicitMs;
    keySource = "masterSecret";
  } else if (keylog && keylog.byClientRandom.has(session.clientRandomHex)) {
    masterSecret = hexToBytes(keylog.byClientRandom.get(session.clientRandomHex));
    keySource = "keylog(CLIENT_RANDOM)";
  } else if (explicitPms || (keylog && keylog.pmsByClientRandom.has(session.clientRandomHex))) {
    const pmsBytes = explicitPms || hexToBytes(keylog.pmsByClientRandom.get(session.clientRandomHex));
    const hsBytes = parseOptionalHexOrBytes(km.handshakeMessages, "handshakeMessages") || session.handshakeTranscript;
    if (session.extendedMasterSecret && (!hsBytes || hsBytes.length === 0)) {
      return {
        ok: false,
        errorCode: "MISSING_EMS_TRANSCRIPT",
        error: "会话协商了 Extended Master Secret (0x0017)，但缺少握手消息记录以计算 session_hash",
      };
    }
    const msRes = deriveTlsMasterSecret({
      preMasterSecret: pmsBytes,
      clientRandom: session.clientRandom,
      serverRandom: session.serverRandom,
      handshakeMessages: session.extendedMasterSecret ? hsBytes : undefined,
      extended: Boolean(session.extendedMasterSecret),
      hashAlg: suite.prfHash,
    });
    masterSecret = msRes.masterSecret;
    keySource = explicitPms
      ? (session.extendedMasterSecret ? "preMasterSecret(EMS)" : "preMasterSecret")
      : "keylog(PMS_CLIENT_RANDOM)";
  } else {
    return {
      ok: false,
      errorCode: keylog ? "KEYLOG_NOT_FOUND" : "NO_KEY_MATERIAL",
      error: keylog
        ? `keylog 未命中本会话 client_random (${session.clientRandomHex})${keylog.tls13Labels ? "；注意已忽略 TLS 1.3 标签" : ""}`
        : "未提供可用密钥材料（keylog / masterSecret / preMasterSecret）",
    };
  }

  const ivLen = (session.negotiatedVersion === 0x0301 && suite.mode === "cbc")
    ? (suite.blockSize || 16)
    : (suite.fixedIvLen || 0);

  const kb = deriveTlsKeyBlock({
    masterSecret,
    clientRandom: session.clientRandom,
    serverRandom: session.serverRandom,
    hashAlg: suite.prfHash,
    suiteType: suite.mode,
    encKeyLen: suite.encKeyLen,
    macKeyLen: suite.macKeyLen,
    ivLen,
  });

  const c2s = await decryptRecordStream(
    session.cliRecs || [],
    suite,
    kb.clientWriteKey,
    kb.clientWriteMacKey,
    kb.clientWriteIv,
    "c2s"
  );
  const s2c = await decryptRecordStream(
    session.srvRecs || [],
    suite,
    kb.serverWriteKey,
    kb.serverWriteMacKey,
    kb.serverWriteIv,
    "s2c"
  );

  const totalAppData = c2s.stats.appData + s2c.stats.appData;
  const totalDecrypted = c2s.stats.decryptedAppData + s2c.stats.decryptedAppData;
  const totalFailed = c2s.stats.failed + s2c.stats.failed;
  const allErrors = [...c2s.recordErrors, ...s2c.recordErrors];

  let ok = false;
  let errorCode = null;
  let error = null;
  if (totalFailed > 0) {
    ok = false;
    errorCode = allErrors[0]?.code || "AUTHENTICATION_FAILED";
    error = `认证或填充校验失败（${totalFailed} 条记录被拒绝）：${allErrors[0]?.error || ""}；遵循认证前不发布明文原则已清零会话明文输出`;
    c2s.bytes = new Uint8Array(0);
    c2s.hex = "";
    c2s.parts = [];
    s2c.bytes = new Uint8Array(0);
    s2c.hex = "";
    s2c.parts = [];
  } else if (totalAppData === 0 && (c2s.stats.decryptedControl + s2c.stats.decryptedControl) === 0) {
    ok = false;
    errorCode = "NO_ENCRYPTED_RECORDS";
    error = "会话中未包含 ChangeCipherSpec 之后的加密记录";
  } else {
    ok = true;
  }

  return {
    ok,
    errorCode,
    error,
    keySource,
    masterSecretHex: bytesToHex(masterSecret),
    keyBlock: kb,
    c2s,
    s2c,
    totalAppData,
    totalDecrypted,
    totalFailed,
    errors: allErrors,
  };
}

// ============================================================
// PCAP / PCAPNG 容器完整性预检与会聚分析
// ============================================================
function inspectContainerTruncation(bytes, container) {
  if (!container) return { truncated: true, corrupt: true, code: "CORRUPT_PCAP", trailingBytes: bytes.length, reason: "容器解析失败" };
  if (container.format === "pcap") {
    const le = container.endian === "little";
    const rd32 = (i) => (le ? u32le(bytes, i) : u32be(bytes, i));
    let pos = 24;
    while (pos + 16 <= bytes.length) {
      const inclLen = rd32(pos + 8);
      if (inclLen > 262144) {
        return {
          truncated: true,
          corrupt: true,
          code: "CORRUPT_PCAP",
          trailingBytes: bytes.length - pos,
          reason: `第 ${container.packets.length + 1} 个数据包长度异常（incl_len=${inclLen} > 262144）`,
        };
      }
      if (pos + 16 + inclLen > bytes.length) {
        return {
          truncated: true,
          corrupt: false,
          code: "TRUNCATED_PCAP",
          trailingBytes: bytes.length - pos,
          reason: `第 ${container.packets.length + 1} 个数据包截断（偏移 ${pos}，声明 ${inclLen} 字节，剩余 ${bytes.length - pos - 16} 字节）`,
        };
      }
      pos += 16 + inclLen;
    }
    if (pos !== bytes.length) {
      return {
        truncated: true,
        corrupt: false,
        code: "TRUNCATED_PCAP",
        trailingBytes: bytes.length - pos,
        reason: `PCAP 末尾存在 ${bytes.length - pos} 字节不完整包记录头`,
      };
    }
    return { truncated: false, corrupt: false, code: null, trailingBytes: 0, reason: null };
  }
  if (container.format === "pcapng") {
    const le = container.endian === "little";
    const rd32 = (i) => (le ? u32le(bytes, i) : u32be(bytes, i));
    let pos = 0;
    while (pos + 12 <= bytes.length) {
      const totalLen = rd32(pos + 4);
      if (totalLen < 12 || totalLen % 4 !== 0) {
        return {
          truncated: true,
          corrupt: true,
          code: "CORRUPT_PCAP",
          trailingBytes: bytes.length - pos,
          reason: `PCAPNG 块长度非法（偏移 ${pos}，totalLen=${totalLen}）`,
        };
      }
      if (pos + totalLen > bytes.length) {
        return {
          truncated: true,
          corrupt: false,
          code: "TRUNCATED_PCAP",
          trailingBytes: bytes.length - pos,
          reason: `PCAPNG 块截断（偏移 ${pos}，totalLen=${totalLen}，剩余 ${bytes.length - pos} 字节）`,
        };
      }
      const endLen = rd32(pos + totalLen - 4);
      if (endLen !== totalLen) {
        return {
          truncated: true,
          corrupt: true,
          code: "CORRUPT_PCAP",
          trailingBytes: bytes.length - pos,
          reason: `PCAPNG 块尾长度校验不一致（偏移 ${pos}：头 ${totalLen} vs 尾 ${endLen}）`,
        };
      }
      pos += totalLen;
    }
    if (pos !== bytes.length) {
      return {
        truncated: true,
        corrupt: false,
        code: "TRUNCATED_PCAP",
        trailingBytes: bytes.length - pos,
        reason: `PCAPNG 末尾存在 ${bytes.length - pos} 字节残留数据`,
      };
    }
    return { truncated: false, corrupt: false, code: null, trailingBytes: 0, reason: null };
  }
  return { truncated: false, corrupt: false, code: null, trailingBytes: 0, reason: null };
}

function splitEndpoint(ep) {
  const idx = String(ep || "").lastIndexOf(":");
  if (idx < 0) return { ip: String(ep || ""), port: null };
  const p = parseInt(ep.slice(idx + 1), 10);
  return { ip: ep.slice(0, idx), port: Number.isFinite(p) ? p : null };
}

function buildHandshakeTranscript(hsCliMsgs, hsSrvMsgs) {
  // 按 TLS/TLCP 单次完整握手时序拼接（ClientHello → Server Flight → Client Post-CH Flight，不含 CCS 后密文 Finished）
  const chIndex = hsCliMsgs.findIndex((m) => m.mtype === 1);
  if (chIndex < 0) {
    const all = [...hsCliMsgs, ...hsSrvMsgs];
    return concatBytes(...all.map((m) => m.raw));
  }
  const ch = [hsCliMsgs[chIndex]];
  const cliAfter = hsCliMsgs.slice(chIndex + 1).filter((m) => m.mtype !== 20);
  const srvPre = hsSrvMsgs.filter((m) => m.mtype !== 20);
  return concatBytes(...ch.map((m) => m.raw), ...srvPre.map((m) => m.raw), ...cliAfter.map((m) => m.raw));
}

function buildSessionFromDirections(meta, dirCli, dirSrv, recsCli, recsSrv, parsedCli, parsedSrv) {
  const ch = parsedCli.clientHello || parsedSrv.clientHello || null;
  const sh = parsedSrv.serverHello || parsedCli.serverHello || null;
  const serverCerts = (parsedSrv.certificates && parsedSrv.certificates.length)
    ? parsedSrv.certificates
    : (parsedCli.certificates || []);

  const negotiatedVersion = sh?.negotiatedVersion
    || parsedSrv.negotiatedVersion
    || parsedCli.negotiatedVersion
    || recsSrv[0]?.ver
    || recsCli[0]?.ver
    || null;
  const cipherSuite = sh?.cipherSuite ?? null;
  const cipherSuiteInfo = cipherSuite != null ? suiteInfoOf(cipherSuite) : null;
  const isTlcp = Boolean(
    negotiatedVersion === 0x0101
    || cipherSuiteInfo?.isTlcp
    || recsCli.some((r) => r.ver === 0x0101)
    || recsSrv.some((r) => r.ver === 0x0101)
  );
  const isTls13 = Boolean(negotiatedVersion === 0x0304 || cipherSuiteInfo?.isTls13);
  const extendedMasterSecret = Boolean(ch?.ems && sh?.ems);

  // 重新基于会话层 isTlcp / isTls13 标记证书角色与合规判定
  const certMsg = parsedSrv.handshakes.find((m) => m.mtype === 11);
  const taggedCerts = certMsg
    ? parseCertificateMessage(certMsg.body, { isTlcp, isTls13 }).certs
    : serverCerts;

  const doubleCertCompliance = isTlcp
    ? evaluateTlcpDoubleCertCompliance(taggedCerts)
    : { applicable: false, compliant: null, issues: [], signingCert: null, encryptionCert: null };

  const hasCcsCli = Boolean(parsedCli.ccsSeen);
  const hasCcsSrv = Boolean(parsedSrv.ccsSeen);
  const hasAppData = recsCli.some((r) => r.type === 23) || recsSrv.some((r) => r.type === 23);
  const complete = Boolean(
    ch && sh && !parsedCli.partial && !parsedSrv.partial &&
    !parsedCli.handshakeTruncated && !parsedSrv.handshakeTruncated &&
    ((hasCcsCli && hasCcsSrv) || (isTls13 && hasAppData))
  );

  const handshakeTranscript = buildHandshakeTranscript(parsedCli.handshakes, parsedSrv.handshakes);

  return {
    ...meta,
    clientIp: dirCli.ip,
    clientPort: dirCli.port,
    serverIp: dirSrv.ip,
    serverPort: dirSrv.port,
    transport: meta.transport || "tcp",
    protocol: isTlcp ? "TLCP 1.1" : (isTls13 ? "TLS 1.3" : (negotiatedVersion ? fmtVersion(negotiatedVersion) : "TLS")),
    isTlcp,
    isTls13,
    negotiatedVersion,
    negotiatedVersionName: negotiatedVersion ? fmtVersion(negotiatedVersion) : "未知",
    cipherSuite,
    cipherSuiteHex: cipherSuite != null ? `0x${cipherSuite.toString(16).padStart(4, "0")}` : null,
    cipherSuiteName: cipherSuiteInfo ? cipherSuiteInfo.name : "未协商",
    cipherSuiteInfo,
    sni: ch?.sni || null,
    alpn: sh?.alpn || ch?.alpn || null,
    extendedMasterSecret,
    encryptThenMac: Boolean(ch?.etm && sh?.etm),
    clientRandom: ch?.random || null,
    clientRandomHex: ch?.randomHex || null,
    serverRandom: sh?.random || null,
    serverRandomHex: sh?.randomHex || null,
    certificates: taggedCerts,
    doubleCertCompliance,
    cliHandshakes: parsedCli.handshakes,
    srvHandshakes: parsedSrv.handshakes,
    handshakeTranscript,
    cliRecs: recsCli,
    srvRecs: recsSrv,
    alerts: [...parsedCli.alerts, ...parsedSrv.alerts],
    ccsCli: hasCcsCli,
    ccsSrv: hasCcsSrv,
    complete,
    sessionState: complete ? "complete" : "incomplete",
    truncated: Boolean(parsedCli.partial || parsedSrv.partial || parsedCli.handshakeTruncated || parsedSrv.handshakeTruncated),
    decryption: null,
  };
}

function matchesSessionFilter(sess, opts = {}) {
  const srcIp = String(opts.srcIp || "").trim();
  const dstIp = String(opts.dstIp || "").trim();
  const portRaw = opts.port != null ? String(opts.port).trim() : "";
  const port = portRaw ? Number(portRaw) : null;
  const state = String(opts.sessionState || "all").toLowerCase();

  if (portRaw && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error(`port 过滤参数无效：${portRaw}（须为 1..65535 整数）`);
  }
  if (!["all", "complete", "incomplete"].includes(state)) {
    throw new Error(`sessionState 过滤参数无效：${opts.sessionState}（须为 all / complete / incomplete）`);
  }

  if (srcIp && sess.clientIp !== srcIp) return false;
  if (dstIp && sess.serverIp !== dstIp) return false;
  if (port !== null && sess.clientPort !== port && sess.serverPort !== port) return false;
  if (state === "complete" && !sess.complete) return false;
  if (state === "incomplete" && sess.complete) return false;
  return true;
}

/**
 * 解析并分析 PCAP / PCAPNG 或原始 TLS/TLCP 记录流，支持过滤与已知密钥解密。
 */
export async function analyzeTlcpCapture(input, opts = {}) {
  const bytes = normalizeBytesInput(input, opts);
  if (!bytes.length) {
    return {
      ok: false,
      verdict: "FAIL",
      errorCode: "EMPTY_INPUT",
      error: "（空输入）请提供 PCAP / PCAPNG 或 TLS/TLCP 记录流数据",
      sessions: [],
      totalSessions: 0,
      warnings: [],
    };
  }

  const magicLe = bytes.length >= 4 ? u32le(bytes, 0) : 0;
  const isPcapOrNg = magicLe === 0xa1b2c3d4 || magicLe === 0xd4c3b2a1 ||
    magicLe === 0xa1b2cd34 || magicLe === 0x34cdb2a1 || magicLe === 0x0a0d0d0a;

  const warnings = [];
  let containerInfo = null;
  let allSessions = [];

  if (isPcapOrNg) {
    if (bytes.length < 24) {
      return {
        ok: false,
        verdict: "FAIL",
        errorCode: "TRUNCATED_PCAP",
        error: `输入过短（${bytes.length} 字节），不足 PCAP 全局头 24 字节`,
        sessions: [],
        totalSessions: 0,
        warnings: [],
      };
    }
    let container;
    try {
      container = parseContainer(bytes);
    } catch (e) {
      return {
        ok: false,
        verdict: "FAIL",
        errorCode: "CORRUPT_PCAP",
        error: `容器解析失败：${e && e.message ? e.message : String(e)}`,
        sessions: [],
        totalSessions: 0,
        warnings: [],
      };
    }
    const trunc = inspectContainerTruncation(bytes, container);
    containerInfo = {
      format: container.format,
      endian: container.endian,
      packetCount: container.packets.length,
      truncated: trunc.truncated,
      corrupt: trunc.corrupt,
      truncationCode: trunc.code,
      trailingBytes: trunc.trailingBytes,
      truncationReason: trunc.reason,
    };
    if (trunc.truncated) warnings.push(trunc.reason);
    if (container.packets.length === 0) {
      return {
        ok: false,
        verdict: "FAIL",
        errorCode: trunc.truncated ? (trunc.code || "TRUNCATED_PCAP") : "EMPTY_PCAP",
        error: trunc.truncated
          ? `PCAP/PCAPNG 已截断且无完整数据包（${trunc.reason}）`
          : "PCAP/PCAPNG 不包含任何数据包",
        container: containerInfo,
        sessions: [],
        totalSessions: 0,
        warnings,
      };
    }

    const dissected = container.packets.map((pkt) => {
      const lt = pkt.linkType !== undefined ? pkt.linkType : container.linkType;
      try { return dissectPacket(pkt, lt); } catch { return null; }
    }).filter(Boolean);

    const flows = reassembleFlows(dissected);
    if (flows.size === 0) {
      return {
        ok: false,
        verdict: "FAIL",
        errorCode: "NO_TCP_FLOWS",
        error: "未发现有效 TCP 流（TLCP / TLS 解析依赖 TCP 重组）",
        container: containerInfo,
        sessions: [],
        totalSessions: 0,
        warnings,
      };
    }

    const flowList = [];
    for (const [, flow] of flows) {
      const dirs = [];
      for (const [, dir] of flow.dirs) {
        const r = reassembleDir(dir, opts);
        const epFrom = splitEndpoint(dir.from);
        const epTo = splitEndpoint(dir.to);
        dirs.push({
          label: `${dir.from} → ${dir.to}`,
          from: dir.from,
          to: dir.to,
          ip: epFrom.ip,
          port: epFrom.port,
          peerIp: epTo.ip,
          peerPort: epTo.port,
          bytes: r.bytes,
          diag: r.diag,
        });
      }
      flowList.push({ a: flow.a, b: flow.b, dirs, firstIndex: flow.firstIndex });
    }
    flowList.sort((x, y) => x.firstIndex - y.firstIndex);

    for (const f of flowList) {
      const d0 = f.dirs[0] || { ip: splitEndpoint(f.a).ip, port: splitEndpoint(f.a).port, bytes: new Uint8Array(0) };
      const d1 = f.dirs[1] || { ip: splitEndpoint(f.b).ip, port: splitEndpoint(f.b).port, bytes: new Uint8Array(0) };
      const p0 = d0.bytes.length ? parseTlcpAndTlsRecords(d0.bytes) : { records: [], handshakes: [], alerts: [], partial: false, handshakeTruncated: false, ccsSeen: false };
      const p1 = d1.bytes.length ? parseTlcpAndTlsRecords(d1.bytes) : { records: [], handshakes: [], alerts: [], partial: false, handshakeTruncated: false, ccsSeen: false };

      if (p0.records.length === 0 && p1.records.length === 0) continue;

      let cliIdx = 0;
      if (p1.handshakes.some((m) => m.mtype === 1) || p0.handshakes.some((m) => m.mtype === 2)) {
        cliIdx = 1;
      }
      const dCli = cliIdx === 0 ? d0 : d1;
      const dSrv = cliIdx === 0 ? d1 : d0;
      const pCli = cliIdx === 0 ? p0 : p1;
      const pSrv = cliIdx === 0 ? p1 : p0;

      const sess = buildSessionFromDirections(
        {
          sessionIndex: allSessions.length,
          flowLabel: `${dCli.ip}:${dCli.port ?? "?"} ⇄ ${dSrv.ip}:${dSrv.port ?? "?"}`,
          transport: "tcp",
          tcpDiagnostics: {
            c2sGaps: dCli.diag?.gaps?.length || 0,
            s2cGaps: dSrv.diag?.gaps?.length || 0,
          },
        },
        { ip: dCli.ip, port: dCli.port },
        { ip: dSrv.ip, port: dSrv.port },
        pCli.records,
        pSrv.records,
        pCli,
        pSrv
      );
      allSessions.push(sess);
    }

    if (allSessions.length === 0) {
      return {
        ok: false,
        verdict: "FAIL",
        errorCode: "NO_TLS_TLCP_SESSIONS",
        error: "已重组 TCP 流，但未检测到有效 TLCP / TLS 记录结构",
        container: containerInfo,
        sessions: [],
        totalSessions: 0,
        warnings,
      };
    }
  } else {
    // 原始 TLS / TLCP 记录流（无 PCAP 封装）
    const parsed = parseTlcpAndTlsRecords(bytes);
    if (!parsed.records.length) {
      return {
        ok: false,
        verdict: "FAIL",
        errorCode: parsed.errorCode || "INVALID_INPUT",
        error: `非 PCAP/PCAPNG 容器，且非有效 TLS/TLCP 记录流：${parsed.error || "未知格式"}`,
        sessions: [],
        totalSessions: 0,
        warnings: [],
      };
    }
    containerInfo = {
      format: "raw-records",
      endian: "network",
      packetCount: parsed.records.length,
      truncated: parsed.partial || parsed.handshakeTruncated,
      corrupt: Boolean(parsed.trailingBytes > 0 && parsed.records.length > 0),
      truncationCode: parsed.handshakeTruncated ? "TRUNCATED_HANDSHAKE" : (parsed.partial ? "TRUNCATED_RECORD" : null),
      trailingBytes: parsed.trailingBytes,
      truncationReason: parsed.partial ? `原始记录流末尾截断（剩余 ${parsed.trailingBytes} 字节）` : null,
    };
    if (containerInfo.truncationReason) warnings.push(containerInfo.truncationReason);
    if (parsed.handshakeTruncated) warnings.push("原始记录流内握手消息截断");

    // 原始记录流通常为单向（如服务端握手或客户端流），按 rawDirection 归类以便展示与可选解密
    const emptyParsed = { records: [], handshakes: [], alerts: [], partial: false, handshakeTruncated: false, ccsSeen: false };
    const isCliSide = opts.rawDirection === "c2s" || (opts.rawDirection !== "s2c" && parsed.handshakes.some((m) => m.mtype === 1) && !parsed.handshakes.some((m) => m.mtype === 2));
    const sess = buildSessionFromDirections(
      {
        sessionIndex: 0,
        flowLabel: "raw-record-stream",
        transport: "raw-records",
      },
      { ip: "raw-client", port: null },
      { ip: "raw-server", port: null },
      isCliSide ? parsed.records : [],
      isCliSide ? [] : parsed.records,
      isCliSide ? parsed : emptyParsed,
      isCliSide ? emptyParsed : parsed
    );
    allSessions.push(sess);
  }

  const filteredSessions = allSessions.filter((s) => matchesSessionFilter(s, opts));

  const hasKeyMaterial = Boolean(
    (opts.keylog && String(opts.keylog).trim()) ||
    (opts.masterSecret && String(opts.masterSecret).trim()) ||
    (opts.preMasterSecret && String(opts.preMasterSecret).trim()) ||
    (opts.masterSecret instanceof Uint8Array && opts.masterSecret.length) ||
    (opts.preMasterSecret instanceof Uint8Array && opts.preMasterSecret.length)
  );

  let decryptedAny = false;
  let decryptionFailures = 0;
  if (hasKeyMaterial) {
    for (const sess of filteredSessions) {
      sess.decryption = await decryptTlcpApplicationData(sess, {
        keylog: opts.keylog,
        masterSecret: opts.masterSecret,
        preMasterSecret: opts.preMasterSecret,
        handshakeMessages: opts.handshakeMessages,
      });
      if (sess.decryption.ok) decryptedAny = true;
      else decryptionFailures++;
    }
  }

  const truncatedSessions = filteredSessions.some((s) => s.truncated);
  let errorCode = null;
  let error = null;
  if (filteredSessions.length === 0) {
    errorCode = "NO_MATCHING_SESSIONS";
    error = `过滤后命中 0 条会话（总计 ${allSessions.length} 条）`;
  } else if (containerInfo.truncated || truncatedSessions) {
    errorCode = containerInfo.truncationCode || "TRUNCATED_CAPTURE";
    error = containerInfo.truncationReason || "捕获流内存在截断的 TLS/TLCP 记录或握手消息";
  } else if (hasKeyMaterial && (!decryptedAny || decryptionFailures > 0)) {
    const failedSess = filteredSessions.find((s) => s.decryption && !s.decryption.ok);
    errorCode = failedSess?.decryption?.errorCode || "DECRYPTION_FAILED";
    error = failedSess?.decryption?.error || "密文解密失败";
  }

  const ok = !errorCode;
  return {
    ok,
    verdict: ok ? "PASS" : "FAIL",
    errorCode,
    error,
    container: containerInfo,
    totalSessions: allSessions.length,
    matchedSessions: filteredSessions.length,
    sessions: filteredSessions,
    hasKeyMaterial,
    decryptedAny,
    decryptionFailures,
    warnings,
  };
}

// ============================================================
// 报告格式化与 op 3 (tlcpAnalyze) 注册
// ============================================================
export function formatTlcpReport(res, previewBytes = 400) {
  if (!res.sessions || res.sessions.length === 0) {
    if (res.error) return `TLCP / TLS 流量分析失败 [${res.errorCode || "ERROR"}]: ${res.error}`;
    return `TLCP / TLS 流量分析：总计 ${res.totalSessions || 0} 条会话，过滤后命中 0 条会话。`;
  }

  const lines = [];
  const files = [];
  lines.push("=== TLCP / TLS 深度流量分析与双证书/密文还原 ===");
  lines.push(`结论      : ${res.verdict}${res.errorCode ? ` [${res.errorCode}]` : ""}${res.error && !res.ok ? ` — ${res.error}` : ""}`);
  lines.push(`容器格式  : ${res.container.format} (${res.container.endian}, 包/记录数 ${res.container.packetCount}${res.container.truncated ? ", ⚠ 存在截断" : ""})`);
  lines.push(`会话统计  : 共 ${res.totalSessions} 条 TLCP/TLS 会话，当前匹配 ${res.matchedSessions} 条`);
  for (const w of res.warnings || []) lines.push(`⚠ ${w}`);
  lines.push("");

  for (const s of res.sessions) {
    lines.push(`▼ 会话 #${s.sessionIndex}  ${s.flowLabel}  [${s.protocol}]  状态=${s.sessionState}${s.truncated ? " (truncated)" : ""}`);
    lines.push(`  协商版本  : ${s.negotiatedVersionName}`);
    lines.push(`  协商套件  : ${s.cipherSuite != null ? fmtSuite(s.cipherSuite) : "未知"}`);
    if (s.sni) lines.push(`  SNI       : ${s.sni}`);
    if (s.alpn) lines.push(`  ALPN      : ${s.alpn.join(", ")}`);
    lines.push(`  扩展摘要  : EMS(0x0017)=${s.extendedMasterSecret ? "是" : "否"}  ETM(0x0016)=${s.encryptThenMac ? "是" : "否"}`);
    if (s.clientRandomHex) lines.push(`  ClientRandom : ${s.clientRandomHex}`);
    if (s.serverRandomHex) lines.push(`  ServerRandom : ${s.serverRandomHex}`);

    // 双证书 / 证书列表摘要
    if (s.certificates.length > 0) {
      lines.push(`  服务端证书链 (${s.certificates.length} 张${s.isTlcp ? " · TLCP 双证书模型" : ""}):`);
      for (const c of s.certificates) {
        if (!c.ok) {
          lines.push(`    [${c.index + 1}] ${c.roleLabel} 解析失败: ${c.error} (SHA-256: ${c.sha256})`);
          continue;
        }
        lines.push(`    [${c.index + 1}] ${c.roleLabel}`);
        lines.push(`        Subject    : ${c.subject}`);
        lines.push(`        Issuer     : ${c.issuer}`);
        lines.push(`        PubKey/OID : ${c.publicKeyLabel}${c.curveOid ? ` (Curve OID ${c.curveOid})` : ""} · SigOID=${c.sigAlgLabel} (${c.sigAlgOid})`);
        lines.push(`        Validity   : ${c.notBeforeIso} ~ ${c.notAfterIso}`);
        lines.push(`        KeyUsage   : ${c.keyUsage.present ? c.keyUsage.names.join(", ") : "(未声明)"}${c.keyUsage.critical ? " [critical]" : ""}`);
        lines.push(`        SHA-256    : ${c.sha256}`);
      }
    } else {
      lines.push("  服务端证书链 : 未捕获");
    }

    if (s.doubleCertCompliance.applicable) {
      const dc = s.doubleCertCompliance;
      lines.push(`  TLCP 双证书合规性 : ${dc.compliant ? "PASS（签名证书含 digitalSignature，加密证书含 keyEncipherment/keyAgreement）" : "FAIL — " + dc.issues.join("；")}`);
    }

    lines.push(`  记录统计  : c2s ${s.cliRecs.length} 条 (CCS=${s.ccsCli ? "有" : "无"}) | s2c ${s.srvRecs.length} 条 (CCS=${s.ccsSrv ? "有" : "无"})`);
    if (s.alerts.length) {
      lines.push(`  Alert     : ${s.alerts.map((a) => `${a.level}(${a.description})`).join(", ")}`);
    }

    if (s.decryption) {
      const dec = s.decryption;
      if (!dec.ok) {
        lines.push(`  解密结果  : FAIL [${dec.errorCode}] ${dec.error}`);
      } else {
        const msFp = sha256HexBytes(hexToBytes(dec.masterSecretHex)).slice(0, 16);
        lines.push(`  解密来源  : ${dec.keySource} · master_secret SHA-256=${msFp}…`);
        lines.push(`  解密统计  : c2s app=${dec.c2s.stats.decryptedAppData}/${dec.c2s.stats.appData} (fail=${dec.c2s.stats.failed}) | s2c app=${dec.s2c.stats.decryptedAppData}/${dec.s2c.stats.appData} (fail=${dec.s2c.stats.failed})`);
        for (const [tag, dirObj] of [["c2s", dec.c2s], ["s2c", dec.s2c]]) {
          if (!dirObj.bytes.length) continue;
          lines.push(`    [${tag} 明文] ${dirObj.bytes.length} 字节 · preview: ${formatRecoveredPreview(dirObj.bytes, previewBytes)}`);
          files.push({
            name: `tlcp_session${s.sessionIndex}_${tag}.bin`,
            mime: "application/octet-stream",
            bytes: dirObj.bytes,
          });
        }
      }
    }
    lines.push("");
  }

  const text = lines.join("\n").trimEnd();
  return files.length ? { text, files } : text;
}

export async function tlcpAnalyzeRun(text, p = {}) {
  const res = await analyzeTlcpCapture(text, {
    rawBytes: p.rawBytes,
    inputEnc: p.inputEnc || "auto",
    srcIp: p.srcIp,
    dstIp: p.dstIp,
    port: p.port,
    sessionState: p.sessionState || "all",
    keylog: p.keylog,
    masterSecret: p.masterSecret,
    preMasterSecret: p.preMasterSecret,
    handshakeMessages: p.handshakeMessages,
  });
  const preview = parseInt(p.previewBytes, 10) || 400;
  return formatTlcpReport(res, preview);
}

register({
  id: "tlcpAnalyze",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:forensics", "purpose:analysis", "data:bytes"],
  cat: "forensic",
  acceptsBytes: true,
  name: "TLCP / TLS 流量解析与密钥解密",
  desc: "解析 PCAP/PCAPNG 或原始 TLS/TLCP 记录流：识别 TLCP 1.1 (0x0101) 与 TLS 1.2/1.3 握手与国密套件，提取 TLCP 签名证书与加密证书双证书并校验 KeyUsage 合规性，支持按 IP/端口/状态过滤，给定 keylog / masterSecret / preMasterSecret 后认证解密 ECC_SM4_CBC_SM3、ECC_SM4_GCM_SM3 与 TLS 1.2 AES-GCM/CBC 应用层明文",
  params: [
    { key: "inputEnc", label: "输入编码", labelKey: "param.tlcpAnalyze.inputEnc", type: "select", default: "auto", options: [
      { value: "auto", label: "自动识别 (Hex / Base64 / Raw)" },
      { value: "hex", label: "Hex 十六进制" },
      { value: "base64", label: "Base64" },
    ] },
    { key: "srcIp", label: "源 IP 过滤（可选）", labelKey: "param.tlcpAnalyze.srcIp", type: "text", default: "", placeholder: "如 10.0.0.1" },
    { key: "dstIp", label: "目的 IP 过滤（可选）", labelKey: "param.tlcpAnalyze.dstIp", type: "text", default: "", placeholder: "如 10.0.0.2" },
    { key: "port", label: "端口过滤（可选）", labelKey: "param.tlcpAnalyze.port", type: "text", default: "", placeholder: "如 443 / 8443" },
    { key: "sessionState", label: "会话状态过滤", labelKey: "param.tlcpAnalyze.sessionState", type: "select", default: "all", options: [
      { value: "all", label: "全部会话 (all)" },
      { value: "complete", label: "仅完整握手 (complete)" },
      { value: "incomplete", label: "仅不完整握手 (incomplete)" },
    ] },
    { sensitive: true, acceptFile: "text", key: "keylog", label: "keylog（NSS CLIENT_RANDOM 行，可选）", labelKey: "param.tlcpAnalyze.keylog", type: "textarea", default: "", placeholder: "CLIENT_RANDOM <64hex> <96hex>" },
    { sensitive: true, key: "masterSecret", label: "master_secret (96 hex，可选)", labelKey: "param.tlcpAnalyze.masterSecret", type: "text", default: "", placeholder: "48 字节主密钥 Hex" },
    { sensitive: true, key: "preMasterSecret", label: "pre_master_secret (hex，可选)", labelKey: "param.tlcpAnalyze.preMasterSecret", type: "text", default: "", placeholder: "预主密钥 Hex（支持 EMS 自动算 session_hash）" },
    { key: "previewBytes", label: "明文预览字节", labelKey: "param.tlcpAnalyze.previewBytes", type: "number", default: 400 },
  ],
  run: tlcpAnalyzeRun,
});
