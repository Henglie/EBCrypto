/*
 * keyFormatConvert.js — 非对称密钥格式自动识别与互转（纯 JS，零 UI/DOM 依赖）。
 *
 * 支持密钥类型：
 *   - RSA（PKCS#1 v2.2 / RFC 8017、PKCS#8 / RFC 5208、SPKI / RFC 5280、X.509、JWK / RFC 7518）
 *   - EC / SM2（sm2p256v1、P-256、P-384、P-521、secp256k1；SEC 1 / RFC 5915、PKCS#8、SPKI / RFC 5480、X.509、JWK、Raw）
 *   - Ed25519 / X25519（RFC 8410 PKCS#8 v1/v2 & SPKI、RFC 8037 OKP JWK、Raw 32B/64B）
 *
 * 支持输入/输出格式：
 *   - PEM（PUBLIC KEY / RSA PUBLIC KEY / PRIVATE KEY / RSA PRIVATE KEY / EC PRIVATE KEY / CERTIFICATE）
 *   - DER（hex / Base64 / Uint8Array 原字节）
 *   - JWK JSON（RFC 7517 / RFC 7518 / RFC 8037）
 *   - Raw Hex（EC / SM2 坐标点与标量；Ed25519 / X25519 原始密钥字节）
 */
import { register } from "./registry.js";
import {
  derEncode, derDecode, derInt, derSeq, derOid, derOctetString, derBitString,
  derBytesToBigint, bytesToBase64, derToPem,
  buildPkcs1PrivateDer, buildPkcs8PrivateDer, buildSpkiPublicDer,
} from "./rsagen.js";
import { parsePem, base64Decode, bytesToB64url, oidString } from "./pemkeys.js";
import { loadCertDer } from "./certparse.js";
import { ecMul, ecToAffine, modInverse } from "./ecdsaReuseK.js";
import { publicKey as ed25519Public } from "./ed25519.js";
import { x25519 } from "./x25519.js";
import { getEccCurve, compressEccPoint, decompressEccPoint, validateEccPoint } from "./eccPointTools.js";

const TE = new TextEncoder();
const TD_STRICT = new TextDecoder("utf-8", { fatal: true });

const OID_RSA = "1.2.840.113549.1.1.1";
const OID_EC_PUBLIC = "1.2.840.10045.2.1";
const OID_EC_PUBLIC_ARCS = [1, 2, 840, 10045, 2, 1];
const OID_SM2_SIGN = "1.2.156.10197.1.501";
const OID_ED25519 = "1.3.101.112";
const OID_ED25519_ARCS = [1, 3, 101, 112];
const OID_X25519 = "1.3.101.110";
const OID_X25519_ARCS = [1, 3, 101, 110];

const EC_SUPPORTED = [
  { key: "sm2p256v1", jwkCrv: "SM2", acceptCrvs: ["sm2", "sm2p256v1", "curvesm2"], oid: "1.2.156.10197.1.301", arcs: [1, 2, 156, 10197, 1, 301] },
  { key: "p256", jwkCrv: "P-256", acceptCrvs: ["p-256", "p256", "secp256r1", "prime256v1"], oid: "1.2.840.10045.3.1.7", arcs: [1, 2, 840, 10045, 3, 1, 7] },
  { key: "p384", jwkCrv: "P-384", acceptCrvs: ["p-384", "p384", "secp384r1"], oid: "1.3.132.0.34", arcs: [1, 3, 132, 0, 34] },
  { key: "p521", jwkCrv: "P-521", acceptCrvs: ["p-521", "p521", "secp521r1"], oid: "1.3.132.0.35", arcs: [1, 3, 132, 0, 35] },
  { key: "secp256k1", jwkCrv: "secp256k1", acceptCrvs: ["secp256k1"], oid: "1.3.132.0.10", arcs: [1, 3, 132, 0, 10] },
];

const EC_BY_OID = new Map(EC_SUPPORTED.map((c) => [c.oid, c]));
const EC_BY_NAME = new Map();
for (const c of EC_SUPPORTED) {
  EC_BY_NAME.set(c.key.toLowerCase(), c);
  EC_BY_NAME.set(c.jwkCrv.toLowerCase(), c);
  for (const a of c.acceptCrvs) EC_BY_NAME.set(a.toLowerCase(), c);
}

function bytesToHex(u8) {
  let s = "";
  for (const b of u8) s += b.toString(16).padStart(2, "0");
  return s;
}

function hexToBytesStrict(raw, label = "Hex") {
  const clean = String(raw ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!clean) throw new Error(`${label} 输入为空`);
  if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`${label} 含非十六进制字符`);
  if (clean.length % 2 !== 0) throw new Error(`${label} 十六进制长度 ${clean.length} 为奇数`);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToBig(u8) {
  let x = 0n;
  for (const b of u8) x = (x << 8n) | BigInt(b);
  return x;
}

function bigintToMinBytes(v) {
  if (v < 0n) throw new Error("整数不能为负");
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  const trimmed = hex.replace(/^(00)+/, "") || "00";
  const out = new Uint8Array(trimmed.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function padBytes(v, len, label = "整数") {
  const b = bigintToMinBytes(v);
  if (b.length > len) throw new Error(`${label} 长度超出 ${len} 字节`);
  const out = new Uint8Array(len);
  out.set(b, len - b.length);
  return out;
}

function b64urlToBytes(raw, label = "base64url") {
  const s = String(raw ?? "").trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!s) throw new Error(`JWK 字段 ${label} 为空`);
  return base64Decode(s);
}

function jwkBigint(jwk, field) {
  if (jwk[field] == null || jwk[field] === "") return null;
  if (typeof jwk[field] !== "string") throw new Error(`JWK 字段 ${field} 必须为字符串`);
  const b = b64urlToBytes(jwk[field], field);
  if (b.length === 0) return 0n;
  return bytesToBig(b);
}

function expectNode(node, tag, desc) {
  if (!node || node.tag !== tag) {
    throw new Error(`ASN.1 结构错误：期望 ${desc} (tag 0x${tag.toString(16)})，实际 ${node ? "0x" + node.tag.toString(16) : "缺失"}`);
  }
}

function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

function okpDerivePub(crv, seed) {
  if (crv === "Ed25519") return ed25519Public(seed);
  if (crv === "X25519") {
    const base = new Uint8Array(32);
    base[0] = 9;
    return x25519(seed, base);
  }
  throw new Error(`未知 OKP 曲线：${crv}`);
}

function ecDerivePub(ecMeta, d) {
  const c = getEccCurve(ecMeta.key);
  if (d <= 0n || d >= c.n) {
    throw new Error(`${ecMeta.key} 私钥标量 d 越界（须满足 1 <= d < n）`);
  }
  const aff = ecToAffine(ecMul(d, c.Gx, c.Gy, c.a, c.p), c.p);
  if (!aff) throw new Error(`${ecMeta.key} d·G 得到无穷远点`);
  return aff;
}

function parseRsaPkcs1Public(seq) {
  expectNode(seq, 0x30, "RSAPublicKey SEQUENCE");
  if (!seq.children || seq.children.length !== 2) {
    throw new Error(`RSAPublicKey 字段数量错误（期望 2，实际 ${seq.children ? seq.children.length : 0}）`);
  }
  expectNode(seq.children[0], 0x02, "RSA modulus n");
  expectNode(seq.children[1], 0x02, "RSA publicExponent e");
  const n = derBytesToBigint(seq.children[0].value);
  const e = derBytesToBigint(seq.children[1].value);
  if (n <= 1n || e <= 1n) throw new Error("RSA 公钥 n 或 e 非法");
  return { n, e };
}

function parseRsaPkcs1PrivateSeq(seq) {
  expectNode(seq, 0x30, "RSAPrivateKey SEQUENCE");
  const ch = seq.children || [];
  if (ch.length < 9 || ch.length % 3 !== 0) {
    throw new Error(`PKCS#1 RSAPrivateKey 字段数错误（期望 9+，实际 ${ch.length}）`);
  }
  expectNode(ch[0], 0x02, "RSAPrivateKey version");
  const ver = derBytesToBigint(ch[0].value);
  if (ver !== 0n) {
    throw new Error(`不支持多素数 RSA 私钥（version=${ver}，仅支持两素数 version=0）`);
  }
  for (let i = 1; i < 9; i++) expectNode(ch[i], 0x02, `RSAPrivateKey[${i}]`);
  const n = derBytesToBigint(ch[1].value);
  const e = derBytesToBigint(ch[2].value);
  const d = derBytesToBigint(ch[3].value);
  const p = derBytesToBigint(ch[4].value);
  const q = derBytesToBigint(ch[5].value);
  const dp = derBytesToBigint(ch[6].value);
  const dq = derBytesToBigint(ch[7].value);
  const qinv = derBytesToBigint(ch[8].value);
  if (n <= 1n || p <= 1n || q <= 1n || p * q !== n) {
    throw new Error("RSA 私钥校验失败：p * q != n");
  }
  return { n, e, d, p, q, dp, dq, qinv };
}

function parseEcSec1Seq(seq, fallbackCurveMeta = null) {
  expectNode(seq, 0x30, "ECPrivateKey SEQUENCE");
  const ch = seq.children || [];
  if (ch.length < 2) throw new Error("SEC 1 ECPrivateKey 缺少必填字段");
  expectNode(ch[0], 0x02, "ECPrivateKey version");
  if (derBytesToBigint(ch[0].value) !== 1n) {
    throw new Error("SEC 1 ECPrivateKey version 必须为 1");
  }
  expectNode(ch[1], 0x04, "ECPrivateKey privateKey OCTET STRING");
  if (ch[1].value.length === 0) throw new Error("ECPrivateKey privateKey 不能为空");
  const d = bytesToBig(ch[1].value);
  let curveOid = null;
  let pubBytes = null;
  for (let i = 2; i < ch.length; i++) {
    const node = ch[i];
    if (node.tag === 0xA0) {
      const oidNode = node.children && node.children[0];
      expectNode(oidNode, 0x06, "ECPrivateKey [0] namedCurve OID");
      curveOid = oidString(oidNode.value);
    } else if (node.tag === 0xA1) {
      const bsNode = node.children && node.children[0];
      expectNode(bsNode, 0x03, "ECPrivateKey [1] publicKey BIT STRING");
      if (bsNode.value.length === 0 || bsNode.value[0] !== 0) {
        throw new Error("ECPrivateKey [1] BIT STRING unused-bits 非 0");
      }
      pubBytes = bsNode.value.subarray(1);
    }
  }
  if (curveOid && fallbackCurveMeta && curveOid !== fallbackCurveMeta.oid) {
    throw new Error(`EC 曲线 OID 冲突：外层 ${fallbackCurveMeta.oid}，内嵌 [0] 为 ${curveOid}`);
  }
  const curveMeta = curveOid ? EC_BY_OID.get(curveOid) : fallbackCurveMeta;
  if (!curveMeta) {
    throw new Error(curveOid ? `不支持的 EC 曲线 OID：${curveOid}` : "SEC 1 ECPrivateKey 缺少 [0] 曲线 OID");
  }
  const [px, py] = ecDerivePub(curveMeta, d);
  if (pubBytes) {
    const pt = validateEccPoint(curveMeta.key, pubBytes);
    if (pt.x !== px || pt.y !== py) {
      throw new Error(`${curveMeta.key} 私钥中携带的公钥与 d·G 不一致`);
    }
  }
  return { kty: "EC", curve: curveMeta, d, x: px, y: py };
}

function parseSpkiSeq(root, srcFormat = "spki_der") {
  expectNode(root, 0x30, "SubjectPublicKeyInfo SEQUENCE");
  const ch = root.children || [];
  if (ch.length !== 2) throw new Error("SubjectPublicKeyInfo 应包含 AlgorithmIdentifier 与 BIT STRING");
  expectNode(ch[0], 0x30, "SPKI AlgorithmIdentifier");
  expectNode(ch[1], 0x03, "SPKI subjectPublicKey BIT STRING");
  if (ch[1].value.length === 0 || ch[1].value[0] !== 0) {
    throw new Error("SPKI BIT STRING unused-bits 必须为 0");
  }
  const algKids = ch[0].children || [];
  if (!algKids.length) throw new Error("SPKI AlgorithmIdentifier 为空");
  expectNode(algKids[0], 0x06, "AlgorithmIdentifier OID");
  const algOid = oidString(algKids[0].value);
  const bitBytes = ch[1].value.subarray(1);

  if (algOid === OID_RSA) {
    const rsa = parseRsaPkcs1Public(derDecode(bitBytes));
    return { kty: "RSA", isPrivate: false, ...rsa, srcFormat, srcStructure: "spki" };
  }
  if (algOid === OID_ED25519 || algOid === OID_X25519) {
    if (bitBytes.length !== 32) {
      throw new Error(`${algOid === OID_ED25519 ? "Ed25519" : "X25519"} 公钥长度必须为 32 字节（收到 ${bitBytes.length}）`);
    }
    return {
      kty: "OKP",
      crv: algOid === OID_ED25519 ? "Ed25519" : "X25519",
      isPrivate: false,
      xBytes: bitBytes,
      srcFormat,
      srcStructure: "spki",
    };
  }
  if (algOid === OID_EC_PUBLIC || EC_BY_OID.has(algOid) || algOid === OID_SM2_SIGN) {
    let curveOid = null;
    if (algKids.length >= 2 && algKids[1].tag === 0x06) {
      curveOid = oidString(algKids[1].value);
    } else if (EC_BY_OID.has(algOid)) {
      curveOid = algOid;
    } else if (algOid === OID_SM2_SIGN) {
      curveOid = "1.2.156.10197.1.301";
    }
    if (!curveOid) throw new Error("EC SPKI 缺少曲线 OID");
    const curveMeta = EC_BY_OID.get(curveOid);
    if (!curveMeta) throw new Error(`不支持的 EC 曲线 OID：${curveOid}`);
    const pt = validateEccPoint(curveMeta.key, bitBytes);
    return { kty: "EC", curve: curveMeta, isPrivate: false, d: null, x: pt.x, y: pt.y, srcFormat, srcStructure: "spki" };
  }
  throw new Error(`不支持的公钥算法 OID：${algOid}`);
}

function parsePkcs8Seq(root, srcFormat = "pkcs8_der") {
  expectNode(root, 0x30, "PKCS#8 PrivateKeyInfo SEQUENCE");
  const ch = root.children || [];
  if (ch.length < 3) throw new Error("PKCS#8 PrivateKeyInfo 缺少字段");
  expectNode(ch[0], 0x02, "PKCS#8 version");
  const ver = derBytesToBigint(ch[0].value);
  if (ver !== 0n && ver !== 1n) throw new Error(`不支持的 PKCS#8 version=${ver}（仅支持 0/1）`);
  expectNode(ch[1], 0x30, "PKCS#8 AlgorithmIdentifier");
  expectNode(ch[2], 0x04, "PKCS#8 privateKey OCTET STRING");
  const algKids = ch[1].children || [];
  if (!algKids.length) throw new Error("PKCS#8 AlgorithmIdentifier 为空");
  expectNode(algKids[0], 0x06, "PKCS#8 OID");
  const algOid = oidString(algKids[0].value);
  const innerDer = ch[2].value;

  // 解析可选 RFC 5958 OneAsymmetricKey [1] 公钥（0x81 IMPLICIT 或 0xA1 EXPLICIT）
  let optionalPubBits = null;
  for (let i = 3; i < ch.length; i++) {
    if (ch[i].tag === 0x81 && ch[i].value.length > 0) {
      if (ch[i].value[0] !== 0) throw new Error("PKCS#8 [1] BIT STRING unused-bits 非 0");
      optionalPubBits = ch[i].value.subarray(1);
    } else if (ch[i].tag === 0xA1 && ch[i].children?.[0]?.tag === 0x03) {
      const bs = ch[i].children[0].value;
      if (bs.length === 0 || bs[0] !== 0) throw new Error("PKCS#8 [1] BIT STRING unused-bits 非 0");
      optionalPubBits = bs.subarray(1);
    }
  }

  if (algOid === OID_RSA) {
    const rsa = parseRsaPkcs1PrivateSeq(derDecode(innerDer));
    return { kty: "RSA", isPrivate: true, ...rsa, srcFormat, srcStructure: "pkcs8" };
  }
  if (algOid === OID_ED25519 || algOid === OID_X25519) {
    const crv = algOid === OID_ED25519 ? "Ed25519" : "X25519";
    const inner = derDecode(innerDer);
    expectNode(inner, 0x04, "OKP PKCS#8 内层 OCTET STRING (RFC 8410)");
    if (inner.value.length !== 32) {
      throw new Error(`${crv} 私钥长度必须为 32 字节（收到 ${inner.value.length}）`);
    }
    const seed = inner.value;
    const derivedPub = okpDerivePub(crv, seed);
    if (optionalPubBits && (optionalPubBits.length !== 32 || !bytesEqual(optionalPubBits, derivedPub))) {
      throw new Error(`${crv} PKCS#8 [1] 公钥与私钥派生公钥不一致`);
    }
    return { kty: "OKP", crv, isPrivate: true, dBytes: seed, xBytes: derivedPub, srcFormat, srcStructure: "pkcs8" };
  }
  if (algOid === OID_EC_PUBLIC || EC_BY_OID.has(algOid)) {
    let curveMeta = null;
    if (algKids.length >= 2 && algKids[1].tag === 0x06) {
      const curveOid = oidString(algKids[1].value);
      curveMeta = EC_BY_OID.get(curveOid);
      if (!curveMeta) throw new Error(`不支持的 EC 曲线 OID：${curveOid}`);
    } else if (EC_BY_OID.has(algOid)) {
      curveMeta = EC_BY_OID.get(algOid);
    }
    const parsedEc = parseEcSec1Seq(derDecode(innerDer), curveMeta);
    return { ...parsedEc, isPrivate: true, srcFormat, srcStructure: "pkcs8" };
  }
  throw new Error(`不支持的 PKCS#8 私钥算法 OID：${algOid}`);
}

function parseKeyDerInternal(derBytes, srcFormat = "der", expectedLabel = null) {
  const root = derDecode(derBytes);
  expectNode(root, 0x30, "DER 顶层 SEQUENCE");
  const ch = root.children || [];
  if (!ch.length) throw new Error("空 DER SEQUENCE");

  if (expectedLabel === "CERTIFICATE") {
    if (ch.length !== 3 || ch[0].tag !== 0x30 || ch[1].tag !== 0x30 || ch[2].tag !== 0x03) {
      throw new Error("无效的 X.509 CERTIFICATE 结构");
    }
    const tbs = ch[0].children || [];
    const idx = tbs[0]?.tag === 0xA0 ? 1 : 0;
    const spki = tbs[idx + 5];
    if (!spki) throw new Error("X.509 证书缺少 SubjectPublicKeyInfo");
    return parseSpkiSeq(spki, srcFormat);
  }
  if (expectedLabel === "RSA PUBLIC KEY") {
    const rsa = parseRsaPkcs1Public(root);
    return { kty: "RSA", isPrivate: false, ...rsa, srcFormat, srcStructure: "pkcs1" };
  }
  if (expectedLabel === "RSA PRIVATE KEY") {
    const rsa = parseRsaPkcs1PrivateSeq(root);
    return { kty: "RSA", isPrivate: true, ...rsa, srcFormat, srcStructure: "pkcs1" };
  }
  if (expectedLabel === "EC PRIVATE KEY") {
    const ec = parseEcSec1Seq(root);
    return { ...ec, isPrivate: true, srcFormat, srcStructure: "sec1" };
  }
  if (expectedLabel === "PUBLIC KEY") {
    return parseSpkiSeq(root, srcFormat);
  }
  if (expectedLabel === "PRIVATE KEY") {
    return parsePkcs8Seq(root, srcFormat);
  }

  // 自动结构判定（无 PEM 标签时）
  if (ch.length === 2 && ch[0].tag === 0x02 && ch[1].tag === 0x02) {
    const rsa = parseRsaPkcs1Public(root);
    return { kty: "RSA", isPrivate: false, ...rsa, srcFormat, srcStructure: "pkcs1" };
  }
  if (ch.length === 2 && ch[0].tag === 0x30 && ch[1].tag === 0x03) {
    return parseSpkiSeq(root, srcFormat);
  }
  if (ch.length >= 3 && ch[0].tag === 0x02 && ch[1].tag === 0x30 && ch[2].tag === 0x04) {
    return parsePkcs8Seq(root, srcFormat);
  }
  if (ch.length >= 9 && ch[0].tag === 0x02 && ch[1].tag === 0x02) {
    const rsa = parseRsaPkcs1PrivateSeq(root);
    return { kty: "RSA", isPrivate: true, ...rsa, srcFormat, srcStructure: "pkcs1" };
  }
  if (ch.length >= 2 && ch[0].tag === 0x02 && ch[1].tag === 0x04) {
    const ec = parseEcSec1Seq(root);
    return { ...ec, isPrivate: true, srcFormat, srcStructure: "sec1" };
  }
  if (ch.length === 3 && ch[0].tag === 0x30 && ch[1].tag === 0x30 && ch[2].tag === 0x03) {
    const tbs = ch[0].children || [];
    const idx = tbs[0]?.tag === 0xA0 ? 1 : 0;
    const spki = tbs[idx + 5];
    if (spki) return parseSpkiSeq(spki, `${srcFormat}_cert`);
  }
  throw new Error("无法识别的 ASN.1 DER 密钥/证书结构");
}

function parseJwkKey(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("JWK 必须是 JSON 对象");
  }
  const kty = obj.kty;
  if (kty === "RSA") {
    const n = jwkBigint(obj, "n");
    const e = jwkBigint(obj, "e");
    if (n == null || e == null || n <= 1n || e <= 1n) {
      throw new Error("RSA JWK 缺少合法的 n / e 参数");
    }
    const d = jwkBigint(obj, "d");
    if (d == null) {
      return { kty: "RSA", isPrivate: false, n, e, srcFormat: "jwk", srcStructure: "jwk" };
    }
    const p = jwkBigint(obj, "p");
    const q = jwkBigint(obj, "q");
    let dp = jwkBigint(obj, "dp");
    let dq = jwkBigint(obj, "dq");
    let qinv = jwkBigint(obj, "qi");
    if (p != null && q != null) {
      if (p * q !== n) throw new Error("RSA JWK 校验失败：p * q != n");
      if (dp == null) dp = d % (p - 1n);
      if (dq == null) dq = d % (q - 1n);
      if (qinv == null) qinv = modInverse(q, p);
    }
    return { kty: "RSA", isPrivate: true, n, e, d, p, q, dp, dq, qinv, srcFormat: "jwk", srcStructure: "jwk" };
  }
  if (kty === "EC") {
    const crvRaw = String(obj.crv || "").trim();
    const curveMeta = EC_BY_NAME.get(crvRaw.toLowerCase());
    if (!curveMeta) {
      throw new Error(`不支持的 EC JWK crv="${crvRaw}"（支持：SM2 / P-256 / P-384 / P-521 / secp256k1）`);
    }
    const bl = getEccCurve(curveMeta.key).byteLen;
    const xRaw = obj.x != null ? b64urlToBytes(obj.x, "x") : null;
    const yRaw = obj.y != null ? b64urlToBytes(obj.y, "y") : null;
    const dRaw = obj.d != null ? b64urlToBytes(obj.d, "d") : null;
    if (xRaw && xRaw.length > bl) throw new Error(`EC JWK x 长度超过 ${bl} 字节`);
    if (yRaw && yRaw.length > bl) throw new Error(`EC JWK y 长度超过 ${bl} 字节`);
    const d = dRaw ? bytesToBig(dRaw) : null;
    if (d == null && (!xRaw || !yRaw)) {
      throw new Error("EC JWK 必须提供公钥 (x, y) 或私钥 d");
    }
    let x = xRaw ? bytesToBig(xRaw) : null;
    let y = yRaw ? bytesToBig(yRaw) : null;
    if (d != null) {
      const [px, py] = ecDerivePub(curveMeta, d);
      if (x != null && y != null && (x !== px || y !== py)) {
        throw new Error(`${curveMeta.key} JWK 的公钥坐标 (x, y) 与私钥 d 不匹配`);
      }
      x = px;
      y = py;
    } else {
      validateEccPoint(curveMeta.key, { x, y });
    }
    return { kty: "EC", curve: curveMeta, isPrivate: d != null, d, x, y, srcFormat: "jwk", srcStructure: "jwk" };
  }
  if (kty === "OKP") {
    const crv = String(obj.crv || "").trim();
    if (crv !== "Ed25519" && crv !== "X25519") {
      throw new Error(`不支持的 OKP JWK crv="${crv}"（支持 Ed25519 / X25519）`);
    }
    if (obj.d == null) {
      if (obj.x == null) throw new Error("OKP JWK 缺少 x 公钥字段");
      const xBytes = b64urlToBytes(obj.x, "x");
      if (xBytes.length !== 32) throw new Error(`${crv} JWK x 必须为 32 字节（收到 ${xBytes.length}）`);
      return { kty: "OKP", crv, isPrivate: false, xBytes, srcFormat: "jwk", srcStructure: "jwk" };
    }
    const dBytes = b64urlToBytes(obj.d, "d");
    if (dBytes.length !== 32) throw new Error(`${crv} JWK d 必须为 32 字节（收到 ${dBytes.length}）`);
    const derived = okpDerivePub(crv, dBytes);
    if (obj.x != null) {
      const xBytes = b64urlToBytes(obj.x, "x");
      if (xBytes.length !== 32) throw new Error(`${crv} JWK x 必须为 32 字节（收到 ${xBytes.length}）`);
      if (!bytesEqual(derived, xBytes)) {
        throw new Error(`${crv} JWK 的 x 公钥与私钥 d 不一致`);
      }
    }
    return { kty: "OKP", crv, isPrivate: true, dBytes, xBytes: derived, srcFormat: "jwk", srcStructure: "jwk" };
  }
  throw new Error(`不支持的 JWK kty="${kty}"（支持 RSA / EC / OKP）`);
}

function detectRawKey(bytes, ecCurveOpt = "auto", rawKeyKindOpt = "auto") {
  const curveOpt = String(ecCurveOpt || "auto").trim();
  const curveLower = curveOpt.toLowerCase();
  const kindOpt = String(rawKeyKindOpt || "auto").trim().toLowerCase();
  if (!["auto", "public", "private"].includes(kindOpt)) {
    throw new Error(`非法 rawKeyKind="${rawKeyKindOpt}"`);
  }

  if (curveLower === "ed25519" || curveLower === "x25519") {
    const okpCrv = curveLower === "ed25519" ? "Ed25519" : "X25519";
    if (bytes.length === 64 && okpCrv === "Ed25519") {
      const dBytes = bytes.subarray(0, 32);
      const xBytes = bytes.subarray(32, 64);
      const derived = okpDerivePub("Ed25519", dBytes);
      if (!bytesEqual(derived, xBytes)) {
        throw new Error("Ed25519 64B 裸私钥 (seed||pub) 一致性校验失败：前 32B 派生的公钥与后 32B 不匹配");
      }
      return { kty: "OKP", crv: "Ed25519", isPrivate: true, dBytes, xBytes, srcFormat: "raw", srcStructure: "raw" };
    }
    if (bytes.length !== 32) {
      throw new Error(`${okpCrv} 原始密钥长度必须为 32 字节（或 Ed25519 64B seed||pub，收到 ${bytes.length} B）`);
    }
    if (kindOpt === "private") {
      const xBytes = okpDerivePub(okpCrv, bytes);
      return { kty: "OKP", crv: okpCrv, isPrivate: true, dBytes: bytes, xBytes, srcFormat: "raw", srcStructure: "raw" };
    }
    if (kindOpt === "public") {
      return { kty: "OKP", crv: okpCrv, isPrivate: false, xBytes: bytes, srcFormat: "raw", srcStructure: "raw" };
    }
    throw new Error(`${okpCrv} 32 字节裸输入无法区分私钥与公钥，请将 rawKeyKind 设为 public 或 private`);
  }

  if (curveOpt !== "auto") {
    const ecMeta = EC_BY_NAME.get(curveOpt.toLowerCase());
    if (!ecMeta) throw new Error(`不支持的曲线选项：${curveOpt}`);
    const bl = getEccCurve(ecMeta.key).byteLen;
    if (bytes.length === bl) {
      if (kindOpt === "public") throw new Error(`${ecMeta.key} 公钥点至少需要 ${1 + bl} 字节（压缩）或 ${2 * bl} 字节`);
      const d = bytesToBig(bytes);
      const [x, y] = ecDerivePub(ecMeta, d);
      return { kty: "EC", curve: ecMeta, isPrivate: true, d, x, y, srcFormat: "raw", srcStructure: "raw" };
    }
    if (bytes.length === 1 + bl || bytes.length === 1 + 2 * bl || bytes.length === 2 * bl) {
      if (kindOpt === "private") throw new Error(`${ecMeta.key} 裸私钥标量须为 ${bl} 字节（收到 ${bytes.length} B）`);
      const pt = validateEccPoint(ecMeta.key, bytes);
      return { kty: "EC", curve: ecMeta, isPrivate: false, d: null, x: pt.x, y: pt.y, srcFormat: "raw", srcStructure: "raw" };
    }
    throw new Error(`${ecMeta.key} 裸字节长度 ${bytes.length} 不匹配（期望标量 ${bl}B、压缩 ${1 + bl}B、裸坐标 ${2 * bl}B 或非压缩 ${1 + 2 * bl}B）`);
  }

  // ecCurve === "auto"：仅在长度/曲线唯一可确定无歧义点时自动判别
  if ([1 + 48, 1 + 96].includes(bytes.length) && [0x02, 0x03, 0x04].includes(bytes[0])) {
    const p384 = EC_BY_NAME.get("p384");
    const pt = validateEccPoint(p384.key, bytes);
    return { kty: "EC", curve: p384, isPrivate: false, d: null, x: pt.x, y: pt.y, srcFormat: "raw", srcStructure: "raw" };
  }
  if ([1 + 66, 1 + 132].includes(bytes.length) && [0x02, 0x03, 0x04].includes(bytes[0])) {
    const p521 = EC_BY_NAME.get("p521");
    const pt = validateEccPoint(p521.key, bytes);
    return { kty: "EC", curve: p521, isPrivate: false, d: null, x: pt.x, y: pt.y, srcFormat: "raw", srcStructure: "raw" };
  }
  if ((bytes.length === 33 && (bytes[0] === 0x02 || bytes[0] === 0x03)) || (bytes.length === 65 && bytes[0] === 0x04)) {
    const matches = [];
    for (const key of ["sm2p256v1", "p256", "secp256k1"]) {
      try {
        const pt = validateEccPoint(key, bytes);
        matches.push({ meta: EC_BY_NAME.get(key), pt });
      } catch { /* 不在此曲线上 */ }
    }
    if (matches.length === 1) {
      const m = matches[0];
      return { kty: "EC", curve: m.meta, isPrivate: false, d: null, x: m.pt.x, y: m.pt.y, srcFormat: "raw", srcStructure: "raw" };
    }
    if (matches.length > 1) {
      throw new Error(`该裸公钥点同时满足多条曲线（${matches.map((x) => x.meta.key).join(", ")}），请显式指定 ecCurve`);
    }
  }
  throw new Error(`裸字节长度 ${bytes.length} 在自动曲线模式下无法唯一判定曲线与公钥/私钥身份，请显式选择 ecCurve（必要时指定 rawKeyKind）`);
}

/** 自动识别并解析 PEM / DER(bytes/hex/base64) / JWK / Raw 密钥输入。 */
export function parseAnyKey(input, opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  if (input == null) throw new Error("密钥输入不能为空");

  if (input instanceof Uint8Array || ArrayBuffer.isView(input)) {
    const u8 = input instanceof Uint8Array ? input : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    if (u8.length === 0) throw new Error("密钥字节输入为空");
    try {
      const asText = TD_STRICT.decode(u8).trim();
      if (/^-----BEGIN\s+[A-Z0-9 ]+-----/.test(asText) || asText.startsWith("{")) {
        return parseAnyKey(asText, o);
      }
    } catch { /* 非 UTF-8 文本，继续按二进制 DER / Raw 处理 */ }
    if (u8[0] === 0x30) {
      try {
        return parseKeyDerInternal(u8, "der_bytes");
      } catch (e) {
        if (![32, 33, 48, 49, 64, 65, 66, 67, 96, 97, 132, 133].includes(u8.length)) throw e;
      }
    }
    return detectRawKey(u8, o.ecCurve, o.rawKeyKind);
  }

  if (typeof input === "object") {
    return parseJwkKey(input);
  }

  const raw = String(input).trim();
  if (!raw) throw new Error("密钥输入为空");

  if (/-----BEGIN\s+[A-Z0-9 ]+-----/.test(raw)) {
    if (/-----BEGIN\s+ENCRYPTED PRIVATE KEY-----/.test(raw) || /Proc-Type:\s*4,\s*ENCRYPTED/i.test(raw)) {
      throw new Error("检测到口令加密 PEM 私钥，暂不支持未解密的加密私钥转换；请先用 OpenSSL 解密为明文 PKCS#8/SEC1");
    }
    if (/-----BEGIN\s+CERTIFICATE-----/.test(raw)) {
      const { der } = loadCertDer(raw);
      return parseKeyDerInternal(der, "pem_certificate", "CERTIFICATE");
    }
    const { label, der } = parsePem(raw);
    return parseKeyDerInternal(der, "pem", label);
  }

  if (raw.startsWith("{")) {
    let jwk;
    try { jwk = JSON.parse(raw); } catch (e) { throw new Error(`JWK JSON 解析失败：${e.message}`); }
    return parseJwkKey(jwk);
  }

  const hexClean = raw.replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length % 2 === 0) {
    const bytes = hexToBytesStrict(hexClean, "Hex 密钥");
    if (bytes[0] === 0x30) {
      try {
        return parseKeyDerInternal(bytes, "der_hex");
      } catch (e) {
        if (![32, 33, 48, 49, 64, 65, 66, 67, 96, 97, 132, 133].includes(bytes.length)) throw e;
      }
    }
    return detectRawKey(bytes, o.ecCurve, o.rawKeyKind);
  }

  // 非纯十六进制，尝试按 Base64 DER 解析
  const cleanB64 = raw.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/=_-]+$/.test(cleanB64) && cleanB64.length >= 16) {
    const bytes = base64Decode(cleanB64.replace(/-/g, "+").replace(/_/g, "/"));
    return parseKeyDerInternal(bytes, "der_base64");
  }

  throw new Error("无法识别的密钥格式（支持 PEM / DER hex / DER Base64 / JWK JSON / Raw hex）");
}

function buildEcSec1PrivateDer(parsed, withCurveOid, withPub = true) {
  const c = getEccCurve(parsed.curve.key);
  const dBytes = padBytes(parsed.d, c.byteLen, "EC 私钥");
  const kids = [derInt(1n), derOctetString(dBytes)];
  if (withCurveOid) kids.push({ tag: 0xA0, children: [derOid(parsed.curve.arcs)] });
  if (withPub) {
    const uncomp = compressEccPoint(parsed.curve.key, { x: parsed.x, y: parsed.y }).uncompressedBytes;
    kids.push({ tag: 0xA1, children: [derBitString(uncomp)] });
  }
  return derEncode(derSeq(...kids));
}

function buildEcPkcs8PrivateDer(parsed) {
  return derEncode(derSeq(
    derInt(0n),
    derSeq(derOid(OID_EC_PUBLIC_ARCS), derOid(parsed.curve.arcs)),
    derOctetString(buildEcSec1PrivateDer(parsed, false, true)),
  ));
}

function buildEcSpkiPublicDer(parsed) {
  const uncomp = compressEccPoint(parsed.curve.key, { x: parsed.x, y: parsed.y }).uncompressedBytes;
  return derEncode(derSeq(
    derSeq(derOid(OID_EC_PUBLIC_ARCS), derOid(parsed.curve.arcs)),
    derBitString(uncomp),
  ));
}

function buildOkpPkcs8PrivateDer(parsed) {
  const arcs = parsed.crv === "Ed25519" ? OID_ED25519_ARCS : OID_X25519_ARCS;
  return derEncode(derSeq(
    derInt(0n),
    derSeq(derOid(arcs)),
    derOctetString(derEncode(derOctetString(parsed.dBytes))),
  ));
}

function buildOkpSpkiPublicDer(parsed) {
  const arcs = parsed.crv === "Ed25519" ? OID_ED25519_ARCS : OID_X25519_ARCS;
  return derEncode(derSeq(
    derSeq(derOid(arcs)),
    derBitString(parsed.xBytes),
  ));
}

function buildRsaPkcs1PublicDer(parsed) {
  return derEncode(derSeq(derInt(parsed.n), derInt(parsed.e)));
}

function toJwkObject(parsed, wantPublicOnly = false) {
  if (parsed.kty === "RSA") {
    const jwk = {
      kty: "RSA",
      n: bytesToB64url(bigintToMinBytes(parsed.n)),
      e: bytesToB64url(bigintToMinBytes(parsed.e)),
    };
    if (parsed.isPrivate && !wantPublicOnly) {
      jwk.d = bytesToB64url(bigintToMinBytes(parsed.d));
      if (parsed.p != null) jwk.p = bytesToB64url(bigintToMinBytes(parsed.p));
      if (parsed.q != null) jwk.q = bytesToB64url(bigintToMinBytes(parsed.q));
      if (parsed.dp != null) jwk.dp = bytesToB64url(bigintToMinBytes(parsed.dp));
      if (parsed.dq != null) jwk.dq = bytesToB64url(bigintToMinBytes(parsed.dq));
      if (parsed.qinv != null) jwk.qi = bytesToB64url(bigintToMinBytes(parsed.qinv));
    }
    return jwk;
  }
  if (parsed.kty === "EC") {
    const bl = getEccCurve(parsed.curve.key).byteLen;
    const jwk = {
      kty: "EC",
      crv: parsed.curve.jwkCrv,
      x: bytesToB64url(padBytes(parsed.x, bl, "x")),
      y: bytesToB64url(padBytes(parsed.y, bl, "y")),
    };
    if (parsed.isPrivate && !wantPublicOnly) {
      jwk.d = bytesToB64url(padBytes(parsed.d, bl, "d"));
    }
    return jwk;
  }
  if (parsed.kty === "OKP") {
    const jwk = { kty: "OKP", crv: parsed.crv, x: bytesToB64url(parsed.xBytes) };
    if (parsed.isPrivate && !wantPublicOnly) {
      jwk.d = bytesToB64url(parsed.dBytes);
    }
    return jwk;
  }
  throw new Error(`未知密钥类型：${parsed.kty}`);
}

function resolveKeyDerAndLabel(parsed, keyStructure = "auto") {
  const st = String(keyStructure || "auto").toLowerCase();
  if (!["auto", "pkcs8", "pkcs1", "sec1", "spki"].includes(st)) {
    throw new Error(`不支持的 keyStructure="${keyStructure}"`);
  }
  const forcePublic = st === "spki" || !parsed.isPrivate;

  if (parsed.kty === "RSA") {
    if (forcePublic) {
      if (st === "pkcs1") {
        return { der: buildRsaPkcs1PublicDer(parsed), label: "RSA PUBLIC KEY", isPrivateOut: false };
      }
      return { der: buildSpkiPublicDer({ n: parsed.n, e: parsed.e }), label: "PUBLIC KEY", isPrivateOut: false };
    }
    if (parsed.p == null || parsed.q == null || parsed.dp == null || parsed.dq == null || parsed.qinv == null) {
      throw new Error("RSA 私钥 JWK 缺少完整 p/q/dp/dq/qi CRT 参数，无法直接封装 PKCS#1 / PKCS#8 DER");
    }
    if (st === "sec1") throw new Error("RSA 密钥不支持 SEC 1 (EC PRIVATE KEY) 结构");
    if (st === "pkcs1") {
      return { der: buildPkcs1PrivateDer(parsed), label: "RSA PRIVATE KEY", isPrivateOut: true };
    }
    return { der: buildPkcs8PrivateDer(parsed), label: "PRIVATE KEY", isPrivateOut: true };
  }

  if (parsed.kty === "EC") {
    if (forcePublic) {
      if (st === "pkcs1" || st === "sec1") {
        throw new Error(`EC 公钥仅支持 SPKI (PUBLIC KEY)，不支持 ${st}`);
      }
      return { der: buildEcSpkiPublicDer(parsed), label: "PUBLIC KEY", isPrivateOut: false };
    }
    if (st === "pkcs1") throw new Error("EC 私钥不支持 PKCS#1（请使用 pkcs8 或 sec1）");
    if (st === "sec1") {
      return { der: buildEcSec1PrivateDer(parsed, true, true), label: "EC PRIVATE KEY", isPrivateOut: true };
    }
    return { der: buildEcPkcs8PrivateDer(parsed), label: "PRIVATE KEY", isPrivateOut: true };
  }

  if (parsed.kty === "OKP") {
    if (st === "pkcs1" || st === "sec1") {
      throw new Error(`${parsed.crv} (RFC 8410) 不支持 ${st} 结构，仅支持 PKCS#8 私钥与 SPKI 公钥`);
    }
    if (forcePublic) {
      return { der: buildOkpSpkiPublicDer(parsed), label: "PUBLIC KEY", isPrivateOut: false };
    }
    return { der: buildOkpPkcs8PrivateDer(parsed), label: "PRIVATE KEY", isPrivateOut: true };
  }
  throw new Error(`未知密钥类型：${parsed.kty}`);
}

/**
 * 转换任意非对称密钥到目标格式（pem / der_hex / der_base64 / jwk / raw_hex）。
 */
export function convertKeyFormat(input, targetFormat = "pem", opts = {}) {
  const fmt = String(targetFormat || "pem").toLowerCase();
  if (!["pem", "der_hex", "der_base64", "jwk", "raw_hex"].includes(fmt)) {
    throw new Error(`不支持的目标格式 targetFormat="${targetFormat}"（支持 pem / der_hex / der_base64 / jwk / raw_hex）`);
  }
  const o = opts && typeof opts === "object" ? opts : {};
  const parsed = parseAnyKey(input, o);
  const keyStructure = String(o.keyStructure || "auto").toLowerCase();
  const forcePublic = keyStructure === "spki";
  const sensitiveOut = Boolean(parsed.isPrivate && !forcePublic);

  const keyInfo = {
    kty: parsed.kty,
    curve: parsed.kty === "EC" ? parsed.curve.key : parsed.kty === "OKP" ? parsed.crv : null,
    bits: parsed.kty === "RSA" ? parsed.n.toString(2).length : parsed.kty === "EC" ? getEccCurve(parsed.curve.key).bits : 256,
    isPrivate: parsed.isPrivate,
    sensitiveOutput: sensitiveOut,
    srcFormat: parsed.srcFormat,
    srcStructure: parsed.srcStructure,
    targetFormat: fmt,
  };

  if (fmt === "jwk") {
    const jwk = toJwkObject(parsed, forcePublic);
    const output = JSON.stringify(jwk, null, 2);
    return {
      ...keyInfo,
      output,
      jwk,
      bytes: TE.encode(output + "\n"),
      fileExt: "jwk",
      mime: "application/jwk+json",
    };
  }

  if (fmt === "raw_hex") {
    if (parsed.kty === "RSA") {
      throw new Error("RSA 密钥由多分量 (n, e, d, ...) 构成，不支持单串 raw_hex 输出；请使用 pem / der_hex / der_base64 / jwk");
    }
    let rawBytes;
    if (parsed.kty === "EC") {
      const bl = getEccCurve(parsed.curve.key).byteLen;
      if (parsed.isPrivate && !forcePublic) {
        rawBytes = padBytes(parsed.d, bl, "EC 私钥");
      } else {
        rawBytes = compressEccPoint(parsed.curve.key, { x: parsed.x, y: parsed.y }).uncompressedBytes;
      }
    } else {
      rawBytes = parsed.isPrivate && !forcePublic ? parsed.dBytes : parsed.xBytes;
    }
    const output = bytesToHex(rawBytes);
    return {
      ...keyInfo,
      output,
      bytes: rawBytes,
      fileExt: "hex",
      mime: "text/plain",
    };
  }

  const { der, label } = resolveKeyDerAndLabel(parsed, keyStructure);
  if (fmt === "der_hex") {
    const output = bytesToHex(der);
    return {
      ...keyInfo,
      pemLabel: label,
      output,
      bytes: der,
      fileExt: "der",
      mime: "application/octet-stream",
    };
  }
  if (fmt === "der_base64") {
    const output = bytesToBase64(der);
    return {
      ...keyInfo,
      pemLabel: label,
      output,
      bytes: der,
      fileExt: "b64",
      mime: "text/plain",
    };
  }
  const pem = derToPem(label, der);
  return {
    ...keyInfo,
    pemLabel: label,
    output: pem,
    bytes: TE.encode(pem + "\n"),
    fileExt: "pem",
    mime: "application/x-pem-file",
  };
}

register({
  id: "keyFormatConvert",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "convert" },
  tags: ["domain:cryptography", "domain:encoding", "data:structured"],
  acceptsBytes: true,
  cat: "asym",
  name: "非对称密钥格式全能互转",
  desc: "自动识别 PEM（SPKI / PKCS#8 / PKCS#1 / SEC 1 / X.509 证书）、DER（hex/Base64/字节）、JWK JSON 与 Raw hex，在各格式间无损转换；支持 RSA、SM2、P-256/384/521、secp256k1、Ed25519 与 X25519，可直连 OpenSSL 互操作。",
  params: [
    {
      key: "targetFormat",
      label: "目标格式",
      labelKey: "op.keyFormatConvert.param.targetFormat",
      type: "select",
      default: "pem",
      options: [
        { value: "pem", label: "PEM (RFC 7468)", labelKey: "op.keyFormatConvert.targetFormat.pem" },
        { value: "der_hex", label: "DER (Hex 十六进制)", labelKey: "op.keyFormatConvert.targetFormat.der_hex" },
        { value: "der_base64", label: "DER (Base64)", labelKey: "op.keyFormatConvert.targetFormat.der_base64" },
        { value: "jwk", label: "JWK JSON (RFC 7517)", labelKey: "op.keyFormatConvert.targetFormat.jwk" },
        { value: "raw_hex", label: "Raw Hex（EC/SM2/Ed25519/X25519）", labelKey: "op.keyFormatConvert.targetFormat.raw_hex" },
      ],
    },
    {
      key: "keyStructure",
      label: "PEM / DER 结构封装",
      labelKey: "op.keyFormatConvert.param.keyStructure",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动标准（私钥 PKCS#8 / 公钥 SPKI）", labelKey: "op.keyFormatConvert.keyStructure.auto" },
        { value: "pkcs8", label: "PKCS#8 私钥 (PRIVATE KEY)", labelKey: "op.keyFormatConvert.keyStructure.pkcs8" },
        { value: "pkcs1", label: "PKCS#1 RSA (RSA PRIVATE/PUBLIC KEY)", labelKey: "op.keyFormatConvert.keyStructure.pkcs1" },
        { value: "sec1", label: "SEC 1 传统 EC 私钥 (EC PRIVATE KEY)", labelKey: "op.keyFormatConvert.keyStructure.sec1" },
        { value: "spki", label: "SPKI 提取公钥 (PUBLIC KEY / 公钥视图)", labelKey: "op.keyFormatConvert.keyStructure.spki" },
      ],
    },
    {
      key: "ecCurve",
      label: "曲线提示（裸 hex 输入用）",
      labelKey: "op.keyFormatConvert.param.ecCurve",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别（PEM / DER / JWK 自动提取）", labelKey: "op.keyFormatConvert.ecCurve.auto" },
        { value: "sm2p256v1", label: "SM2 (sm2p256v1)", labelKey: "op.keyFormatConvert.ecCurve.sm2p256v1" },
        { value: "p256", label: "NIST P-256 (secp256r1)", labelKey: "op.keyFormatConvert.ecCurve.p256" },
        { value: "p384", label: "NIST P-384 (secp384r1)", labelKey: "op.keyFormatConvert.ecCurve.p384" },
        { value: "p521", label: "NIST P-521 (secp521r1)", labelKey: "op.keyFormatConvert.ecCurve.p521" },
        { value: "secp256k1", label: "secp256k1", labelKey: "op.keyFormatConvert.ecCurve.secp256k1" },
        { value: "Ed25519", label: "Ed25519", labelKey: "op.keyFormatConvert.ecCurve.Ed25519" },
        { value: "X25519", label: "X25519", labelKey: "op.keyFormatConvert.ecCurve.X25519" },
      ],
    },
    {
      key: "rawKeyKind",
      label: "裸密钥类型（32B OKP 用）",
      labelKey: "op.keyFormatConvert.param.rawKeyKind",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动区分", labelKey: "op.keyFormatConvert.rawKeyKind.auto" },
        { value: "public", label: "公钥", labelKey: "op.keyFormatConvert.rawKeyKind.public" },
        { value: "private", label: "私钥", labelKey: "op.keyFormatConvert.rawKeyKind.private" },
      ],
    },
    {
      key: "outputMode",
      label: "输出显示方式",
      labelKey: "op.keyFormatConvert.param.outputMode",
      type: "select",
      default: "value",
      options: [
        { value: "value", label: "直接输出目标格式文本（便串链）", labelKey: "op.keyFormatConvert.outputMode.value" },
        { value: "report", label: "包含解析元数据报告", labelKey: "op.keyFormatConvert.outputMode.report" },
      ],
    },
  ],
  run: (text, p = {}) => {
    const rawIn = p.rawBytes != null ? p.rawBytes : text;
    const res = convertKeyFormat(rawIn, p.targetFormat || "pem", {
      keyStructure: p.keyStructure || "auto",
      ecCurve: p.ecCurve || "auto",
      rawKeyKind: p.rawKeyKind || "auto",
    });
    const mode = String(p.outputMode || "value").toLowerCase();
    const roleTag = res.sensitiveOutput ? "private" : "public";
    const algTag = (res.curve || res.kty).toLowerCase().replace(/[^a-z0-9]+/g, "");
    const files = [{
      name: `${algTag}_${roleTag}.${res.fileExt}`,
      mime: res.mime,
      bytes: res.bytes,
    }];
    if (mode === "report") {
      const header = [
        `=== 密钥格式转换 (${res.kty}${res.curve ? " / " + res.curve : ""}, ${res.bits}-bit, ${res.sensitiveOutput ? "私钥 · ⚠ 敏感" : "公钥"}) ===`,
        `识别源格式 = ${res.srcFormat} (${res.srcStructure})`,
        `输出格式   = ${res.targetFormat}${res.pemLabel ? " [" + res.pemLabel + "]" : ""}`,
        "",
        res.output,
      ].join("\n");
      return { text: header, files, sensitive: res.sensitiveOutput };
    }
    return { text: res.output, files, sensitive: res.sensitiveOutput };
  },
});
