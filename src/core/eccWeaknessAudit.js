/*
 * eccWeaknessAudit.js — ECC / SM2 密码弱点审计与攻击恢复模块（纯 JS，零 UI/DOM 依赖）。
 *
 * 覆盖曲线（6 条，均 h=1 素数阶短 Weierstrass）：
 *   sm2p256v1 (SM2), p224 (secp224r1), p256 (secp256r1), p384 (secp384r1),
 *   p521 (secp521r1), secp256k1
 *
 * 覆盖能力：
 *   1. 公钥提取（raw hex 02/03/04/x||y、Base64、PEM SPKI、X.509 证书 PEM/DER）
 *   2. 实时推荐（recommendEccAttacks）
 *   3. 8 类弱点审计与攻击恢复（analyzeEccWeaknesses）：
 *      - rrss_d            nonce 复用 k1 = k2 → 恢复私钥 d（ECDSA & SM2）
 *      - linear_k_d        仿射关联随机数 k2 = a*k1 + b → 恢复 d（ECDSA & SM2）
 *      - eess_d            SM2 缺省 r 的固定 k（r1 - r2 ≡ e1 - e2）→ 恢复 d
 *      - rsk_d             已知签名随机数 k → 恢复私钥 d（ECDSA & SM2）
 *      - rsd_k             已知私钥 d → 恢复签名随机数 k（ECDSA & SM2）
 *      - sm2_coop_attack   SM2 两方协同签名攻击（变体 A: k3=k2; 变体 B: rsd1_d2）
 *      - sm2_weak_k_brute  SM2 加密弱随机数 k 区间增量搜索（Q_{k+1}=Q_k+G）+ 解密验 C3
 *      - sm2_cipher_inspect SM2 密文容器结构诊断（DER vs raw、C1 在曲线校验、C1C3C2/C1C2C3、C3 长度）
 *
 * 标准依据：GB/T 32918.2/4/5-2016、GM/T 0009-2023、FIPS 186-5、SEC 1 v2、RFC 5280/5480。
 */

import { register } from "./registry.js";
import { sm3Bytes } from "./hashExt.js";
import { CURVE as SM2_CURVE, sm2Kdf, computeZa } from "./sm2.js";
import { CURVES as ECDSA_CURVES } from "./ecdsa.js";
import { POINT_CURVE_CATALOG } from "./curveCatalog.js";
import { ecPointAdd, ecPointDouble, ecToAffine, mod, modInverse } from "./ecdsaReuseK.js";
import { modPow } from "./primeGen.js";
import { Field } from "./lib/noble/abstract/modular.js";
import { sha224, sha256, sha384, sha512 } from "./lib/noble/hashes/sha2.js";
import { derDecode, derBytesToBigint } from "./rsagen.js";
import { parsePem, base64Decode, oidString } from "./pemkeys.js";
import { loadCertDer } from "./certparse.js";
import { parseAsn1 } from "./eccdetect.js";
import { hexToBytes, bytesToHex, decodeUtf8Lossless } from "./bytesIo.js";

// ============================================================
// 1. 曲线目录（严格复用仓库既有权威常量）
// ============================================================
const P224_CATALOG = POINT_CURVE_CATALOG.find((c) => c.id === "p224");
if (!P224_CATALOG) throw new Error("Missing p224 in curveCatalog");

const P224_SQRT_FIELD = Field(P224_CATALOG.p);

const CURVE_DEFS = Object.freeze({
  sm2p256v1: Object.freeze({
    id: "sm2p256v1",
    nameZh: "SM2 (sm2p256v1)",
    nameEn: "SM2 (sm2p256v1)",
    scheme: "sm2",
    oid: "1.2.156.10197.1.301",
    bits: 256,
    coordBytes: 32,
    orderBytes: 32,
    p: SM2_CURVE.p,
    a: SM2_CURVE.a,
    b: SM2_CURVE.b,
    n: SM2_CURVE.n,
    Gx: SM2_CURVE.Gx,
    Gy: SM2_CURVE.Gy,
    defaultHash: "sm3",
  }),
  p224: Object.freeze({
    id: "p224",
    nameZh: "NIST P-224 (secp224r1)",
    nameEn: "NIST P-224 (secp224r1)",
    scheme: "ecdsa",
    oid: "1.3.132.0.33",
    bits: 224,
    coordBytes: 28,
    orderBytes: 28,
    p: P224_CATALOG.p,
    a: P224_CATALOG.a,
    b: P224_CATALOG.b,
    n: P224_CATALOG.n,
    Gx: P224_CATALOG.Gx,
    Gy: P224_CATALOG.Gy,
    defaultHash: "sha224",
  }),
  p256: Object.freeze({
    id: "p256",
    nameZh: "NIST P-256 (secp256r1)",
    nameEn: "NIST P-256 (secp256r1)",
    scheme: "ecdsa",
    oid: "1.2.840.10045.3.1.7",
    bits: 256,
    coordBytes: 32,
    orderBytes: 32,
    p: ECDSA_CURVES.p256.p,
    a: ECDSA_CURVES.p256.a,
    b: ECDSA_CURVES.p256.b,
    n: ECDSA_CURVES.p256.n,
    Gx: ECDSA_CURVES.p256.Gx,
    Gy: ECDSA_CURVES.p256.Gy,
    defaultHash: "sha256",
  }),
  p384: Object.freeze({
    id: "p384",
    nameZh: "NIST P-384 (secp384r1)",
    nameEn: "NIST P-384 (secp384r1)",
    scheme: "ecdsa",
    oid: "1.3.132.0.34",
    bits: 384,
    coordBytes: 48,
    orderBytes: 48,
    p: ECDSA_CURVES.p384.p,
    a: ECDSA_CURVES.p384.a,
    b: ECDSA_CURVES.p384.b,
    n: ECDSA_CURVES.p384.n,
    Gx: ECDSA_CURVES.p384.Gx,
    Gy: ECDSA_CURVES.p384.Gy,
    defaultHash: "sha384",
  }),
  p521: Object.freeze({
    id: "p521",
    nameZh: "NIST P-521 (secp521r1)",
    nameEn: "NIST P-521 (secp521r1)",
    scheme: "ecdsa",
    oid: "1.3.132.0.35",
    bits: 521,
    coordBytes: 66,
    orderBytes: 66,
    p: ECDSA_CURVES.p521.p,
    a: ECDSA_CURVES.p521.a,
    b: ECDSA_CURVES.p521.b,
    n: ECDSA_CURVES.p521.n,
    Gx: ECDSA_CURVES.p521.Gx,
    Gy: ECDSA_CURVES.p521.Gy,
    defaultHash: "sha512",
  }),
  secp256k1: Object.freeze({
    id: "secp256k1",
    nameZh: "secp256k1",
    nameEn: "secp256k1",
    scheme: "ecdsa",
    oid: "1.3.132.0.10",
    bits: 256,
    coordBytes: 32,
    orderBytes: 32,
    p: ECDSA_CURVES.secp256k1.p,
    a: ECDSA_CURVES.secp256k1.a,
    b: ECDSA_CURVES.secp256k1.b,
    n: ECDSA_CURVES.secp256k1.n,
    Gx: ECDSA_CURVES.secp256k1.Gx,
    Gy: ECDSA_CURVES.secp256k1.Gy,
    defaultHash: "sha256",
  }),
});

export const SUPPORTED_CURVES = Object.freeze(Object.keys(CURVE_DEFS));

const CURVE_ALIAS_MAP = new Map([
  ["sm2", "sm2p256v1"],
  ["sm2p256v1", "sm2p256v1"],
  ["curvesm2", "sm2p256v1"],
  ["1.2.156.10197.1.301", "sm2p256v1"],
  ["p224", "p224"],
  ["p-224", "p224"],
  ["secp224r1", "p224"],
  ["nistp224", "p224"],
  ["1.3.132.0.33", "p224"],
  ["p256", "p256"],
  ["p-256", "p256"],
  ["secp256r1", "p256"],
  ["prime256v1", "p256"],
  ["nistp256", "p256"],
  ["1.2.840.10045.3.1.7", "p256"],
  ["p384", "p384"],
  ["p-384", "p384"],
  ["secp384r1", "p384"],
  ["nistp384", "p384"],
  ["1.3.132.0.34", "p384"],
  ["p521", "p521"],
  ["p-521", "p521"],
  ["secp521r1", "p521"],
  ["nistp521", "p521"],
  ["1.3.132.0.35", "p521"],
  ["secp256k1", "secp256k1"],
  ["1.3.132.0.10", "secp256k1"],
]);

const OID_TO_CURVE = Object.freeze({
  "1.2.156.10197.1.301": "sm2p256v1",
  "1.3.132.0.33": "p224",
  "1.2.840.10045.3.1.7": "p256",
  "1.3.132.0.34": "p384",
  "1.3.132.0.35": "p521",
  "1.3.132.0.10": "secp256k1",
});

export function resolveCurve(curveName) {
  if (curveName == null || String(curveName).trim() === "" || String(curveName).trim().toLowerCase() === "auto") {
    return null;
  }
  const norm = String(curveName).trim().toLowerCase().replace(/\s+/g, "");
  const id = CURVE_ALIAS_MAP.get(norm);
  if (!id) {
    throw new Error(`Unsupported curve "${curveName}". Supported: ${SUPPORTED_CURVES.join(", ")}`);
  }
  return CURVE_DEFS[id];
}

// ============================================================
// 2. 内部轻量参数解析工具（不依赖外部并行解析器）
// ============================================================
function isBlank(v) {
  return v === undefined || v === null || (typeof v === "string" && v.trim() === "");
}

function firstPresent(...vals) {
  for (const v of vals) {
    if (!isBlank(v)) return v;
  }
  return null;
}

function padHex(v, byteLen) {
  if (v < 0n) throw new Error("Cannot encode negative scalar as fixed-width hex");
  const hex = v.toString(16);
  const width = byteLen * 2;
  return hex.length >= width ? hex : hex.padStart(width, "0");
}

function bigToFixedBytes(v, byteLen) {
  const hex = padHex(v, byteLen);
  if (hex.length > byteLen * 2) throw new Error(`Scalar exceeds ${byteLen} bytes`);
  return hexToBytes(hex);
}

function bytesToBig(bytes) {
  let out = 0n;
  for (const b of bytes) out = (out << 8n) | BigInt(b);
  return out;
}

function concatBytes(...chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

function parseFlexibleBigInt(raw, label, numberFormat = "auto") {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) throw new Error(`${label}: unsafe or non-integer number`);
    return BigInt(raw);
  }
  const s0 = String(raw ?? "").trim();
  if (!s0) throw new Error(`${label}: missing value`);
  const neg = s0.startsWith("-");
  const body = neg ? s0.slice(1).trim() : s0;
  const compact = body.replace(/[\s:_]/g, "");
  if (!compact) throw new Error(`${label}: empty integer`);

  const fmt = String(numberFormat || "auto").toLowerCase();
  let val;
  if (fmt === "dec") {
    if (!/^[0-9]+$/.test(compact)) throw new Error(`${label}: invalid decimal integer "${s0}"`);
    val = BigInt(compact);
  } else if (fmt === "hex") {
    const clean = compact.replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`${label}: invalid hexadecimal integer "${s0}"`);
    val = BigInt("0x" + clean);
  } else {
    if (/^0x/i.test(compact)) {
      const clean = compact.slice(2);
      if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`${label}: invalid hex integer "${s0}"`);
      val = BigInt("0x" + clean);
    } else if (/^[0-9]+$/.test(compact)) {
      // Fixed-width hex values either start with leading zero (e.g. "000...01") or have exact curve byte-aligned length (28/32/48/66 bytes = 56/64/96/132 chars).
      if ((compact.length >= 2 && compact.startsWith("0")) || [56, 64, 96, 132].includes(compact.length)) {
        val = BigInt("0x" + compact);
      } else {
        val = BigInt(compact);
      }
    } else if (/^[0-9a-fA-F]+$/.test(compact)) {
      val = BigInt("0x" + compact);
    } else {
      throw new Error(`${label}: invalid integer "${s0}" (expected hex or decimal)`);
    }
  }
  return neg ? -val : val;
}

function parseOptionalScalar(raw, label, numberFormat = "auto") {
  if (isBlank(raw)) return null;
  return parseFlexibleBigInt(raw, label, numberFormat);
}

function decodeHexOrBase64Bytes(raw, label = "bytes") {
  if (raw instanceof Uint8Array) return raw;
  if (ArrayBuffer.isView(raw)) return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  if (Array.isArray(raw)) return Uint8Array.from(raw);
  const s = String(raw ?? "").trim();
  if (!s) throw new Error(`${label}: empty input`);
  const hexCandidate = s.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (hexCandidate.length >= 2 && hexCandidate.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hexCandidate)) {
    return hexToBytes(hexCandidate);
  }
  if (/^[A-Za-z0-9+/_=\s-]+$/.test(s)) {
    return base64Decode(s);
  }
  throw new Error(`${label}: expected even-length hex or valid Base64`);
}

function modSqrtPrime(a, p) {
  const x = mod(a, p);
  if (x === 0n) return 0n;
  if (p % 4n === 3n) {
    const r = modPow(x, (p + 1n) >> 2n, p);
    return mod(r * r, p) === x ? r : null;
  }
  if (p === P224_CATALOG.p) {
    try { return P224_SQRT_FIELD.sqrt(x); } catch { return null; }
  }
  try {
    const F = Field(p);
    const r = F.sqrt(x);
    return mod(r * r, p) === x ? r : null;
  } catch {
    return null;
  }
}

function batchModInverse(arr, p) {
  const n = arr.length;
  const out = new Array(n).fill(0n);
  if (n === 0) return out;
  const prefix = new Array(n);
  let acc = 1n;
  for (let i = 0; i < n; i++) {
    const v = mod(arr[i], p);
    prefix[i] = acc;
    if (v !== 0n) acc = (acc * v) % p;
  }
  let invAcc = acc === 0n ? 0n : modInverse(acc, p);
  for (let i = n - 1; i >= 0; i--) {
    const v = mod(arr[i], p);
    if (v === 0n) {
      out[i] = 0n;
    } else {
      out[i] = (invAcc * prefix[i]) % p;
      invAcc = (invAcc * v) % p;
    }
  }
  return out;
}

function parseCoordPair(raw, label, numberFormat = "auto") {
  if (raw === undefined || raw === null) return null;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label}: expected [x, y] pair`);
    return [
      parseFlexibleBigInt(raw[0], `${label}.x`, numberFormat),
      parseFlexibleBigInt(raw[1], `${label}.y`, numberFormat),
    ];
  }
  if (typeof raw === "object") {
    const xr = raw.x ?? raw[0];
    const yr = raw.y ?? raw[1];
    if (isBlank(xr) || isBlank(yr)) throw new Error(`${label}: point object missing x/y`);
    return [
      parseFlexibleBigInt(xr, `${label}.x`, numberFormat),
      parseFlexibleBigInt(yr, `${label}.y`, numberFormat),
    ];
  }
  const s = String(raw).trim();
  if (!s) return null;
  const stripped = s.replace(/^\s*[\[(]\s*/, "").replace(/\s*[\])]\s*$/, "");
  const parts = stripped.split(/[,;]+/).map((t) => t.trim()).filter(Boolean);
  if (parts.length !== 2) throw new Error(`${label}: expected coordinate pair "(x, y)"`);
  return [
    parseFlexibleBigInt(parts[0], `${label}.x`, numberFormat),
    parseFlexibleBigInt(parts[1], `${label}.y`, numberFormat),
  ];
}

function parseCoordPairList(raw, label, numberFormat = "auto") {
  if (raw === undefined || raw === null) return [];
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!s) return [];
    const normalized = s.replace(/\(/g, "[").replace(/\)/g, "]");
    let parsed;
    try {
      parsed = parseBigIntSafeJson(normalized);
    } catch {
      return [parseCoordPair(s, label, numberFormat)];
    }
    return parseCoordPairList(parsed, label, numberFormat);
  }
  if (Array.isArray(raw)) {
    if (raw.length === 0) return [];
    if (raw.length === 2 && !Array.isArray(raw[0]) && typeof raw[0] !== "object") {
      return [parseCoordPair(raw, label, numberFormat)];
    }
    return raw.map((item, idx) => parseCoordPair(item, `${label}[${idx}]`, numberFormat));
  }
  return [parseCoordPair(raw, label, numberFormat)];
}

function bigToMinBytes(v) {
  if (v <= 0n) return new Uint8Array([0]);
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  return hexToBytes(hex);
}

function isPrintableAsciiBytes(u8) {
  if (!u8 || !u8.length) return false;
  for (let i = 0; i < u8.length; i++) {
    const b = u8[i];
    if (b < 0x20 || b > 0x7e) return false;
  }
  return true;
}

function parseBigIntSafeJson(text) {
  const safe = String(text).replace(
    /"(?:\\.|[^"\\])*"|(-?\b\d{16,}\b)(?=\s*[,}\]])/g,
    (m, num) => (num !== undefined ? `"${num}"` : m),
  );
  return JSON.parse(safe);
}

// ============================================================
// 3A. Twisted Edwards 曲线算术与 BSGS（a*x^2 + y^2 ≡ 1 + d*x^2*y^2 mod p）
// ============================================================
export function edwardsOnCurve(p, a, d, x, y) {
  const xm = mod(x, p);
  const ym = mod(y, p);
  const x2 = (xm * xm) % p;
  const y2 = (ym * ym) % p;
  const lhs = mod(a * x2 + y2, p);
  const rhs = mod(1n + ((d * x2) % p) * y2, p);
  return lhs === rhs;
}

export function edwardsNeg(p, P) {
  return [mod(-P[0], p), mod(P[1], p)];
}

export function edwardsAdd(p, a, d, P, Q) {
  const [x1, y1] = P;
  const [x2, y2] = Q;
  const x1y2 = (x1 * y2) % p;
  const y1x2 = (y1 * x2) % p;
  const y1y2 = (y1 * y2) % p;
  const x1x2 = (x1 * x2) % p;
  const t = (((d * x1x2) % p) * y1y2) % p;
  const denX = mod(1n + t, p);
  const denY = mod(1n - t, p);
  if (denX === 0n || denY === 0n) {
    throw new Error("Twisted Edwards affine addition hit zero denominator");
  }
  const x3 = mod((x1y2 + y1x2) * modInverse(denX, p), p);
  const y3 = mod((y1y2 - a * x1x2) * modInverse(denY, p), p);
  return [x3, y3];
}

function edToExt(P, p) {
  const x = mod(P[0], p);
  const y = mod(P[1], p);
  return [x, y, 1n, (x * y) % p];
}

function edExtAdd(P, Q, a, d, p) {
  const [X1, Y1, Z1, T1] = P;
  const [X2, Y2, Z2, T2] = Q;
  const A = (X1 * X2) % p;
  const B = (Y1 * Y2) % p;
  const C = (((T1 * d) % p) * T2) % p;
  const D = (Z1 * Z2) % p;
  const E = mod((X1 + Y1) * (X2 + Y2) - A - B, p);
  const F = mod(D - C, p);
  const G = mod(D + C, p);
  const H = mod(B - a * A, p);
  return [(E * F) % p, (G * H) % p, (F * G) % p, (E * H) % p];
}

function edExtDouble(P, a, p) {
  const [X1, Y1, Z1] = P;
  const A = (X1 * X1) % p;
  const B = (Y1 * Y1) % p;
  const C = (2n * Z1 * Z1) % p;
  const D = mod(a * A, p);
  const E = mod((X1 + Y1) * (X1 + Y1) - A - B, p);
  const G = mod(D + B, p);
  const F = mod(G - C, p);
  const H = mod(D - B, p);
  return [(E * F) % p, (G * H) % p, (F * G) % p, (E * H) % p];
}

function edExtToAffine(P, p) {
  const invZ = modInverse(P[2], p);
  return [(P[0] * invZ) % p, (P[1] * invZ) % p];
}

export function edwardsScalarMul(p, a, d, k, P) {
  let e = BigInt(k);
  let base = edToExt(P, p);
  if (e < 0n) {
    e = -e;
    base = [mod(-base[0], p), base[1], base[2], mod(-base[3], p)];
  }
  let R = [0n, 1n, 1n, 0n];
  while (e > 0n) {
    if (e & 1n) R = edExtAdd(R, base, a, d, p);
    e >>= 1n;
    if (e > 0n) base = edExtDouble(base, a, p);
  }
  return edExtToAffine(R, p);
}

export function edwardsBsgs(p, a, d, G, P, opts = {}) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const startK = opts.startK != null ? BigInt(opts.startK) : 0n;
  const endK = opts.endK != null ? BigInt(opts.endK) : null;
  const maxSteps = Math.max(16, Math.min(262144, Math.floor(Number(opts.maxSteps || 65536))));
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 20000;
  const signal = opts.signal;

  let mStep = maxSteps;
  let giantLimit = maxSteps;
  if (endK !== null) {
    const span = endK - startK + 1n;
    if (span <= 0n) return { ok: false, reason: "endK < startK", elapsedMs: 0 };
    const sq = Number(BigInt(Math.ceil(Math.sqrt(Number(span <= 9007199254740991n ? span : 9007199254740991n)))));
    mStep = Math.max(1, Math.min(maxSteps, sq));
    const gNeed = Number((span + BigInt(mStep) - 1n) / BigInt(mStep));
    giantLimit = Math.max(1, Math.min(maxSteps, gNeed));
  }

  const Gext = edToExt(G, p);
  const baby = new Map();
  const BATCH = 512;

  // Baby steps: j*G for j = 0 .. mStep-1
  let cur = [0n, 1n, 1n, 0n];
  for (let baseJ = 0; baseJ < mStep; baseJ += BATCH) {
    if (signal?.aborted) return { ok: false, cancelled: true, reason: "Aborted via AbortSignal", elapsedMs: Number((now() - t0).toFixed(2)) };
    if (now() - t0 > maxMs) return { ok: false, reason: `BSGS baby-step exceeded ${maxMs} ms budget`, elapsedMs: Number((now() - t0).toFixed(2)) };
    const cnt = Math.min(BATCH, mStep - baseJ);
    const pts = new Array(cnt);
    const zs = new Array(cnt);
    for (let t = 0; t < cnt; t++) {
      pts[t] = cur;
      zs[t] = cur[2];
      cur = edExtAdd(cur, Gext, a, d, p);
    }
    const invs = batchModInverse(zs, p);
    for (let t = 0; t < cnt; t++) {
      const invZ = invs[t];
      const x = (pts[t][0] * invZ) % p;
      const y = (pts[t][1] * invZ) % p;
      const key = `${x}:${y}`;
      if (!baby.has(key)) baby.set(key, baseJ + t);
    }
  }

  // Giant step = -mStep * G
  const negStep = [mod(-cur[0], p), cur[1], cur[2], mod(-cur[3], p)];
  let gamma = edToExt(P, p);
  if (startK > 0n) {
    const shiftPt = edwardsScalarMul(p, a, d, startK, G);
    gamma = edExtAdd(gamma, edToExt(edwardsNeg(p, shiftPt), p), a, d, p);
  }

  for (let baseI = 0; baseI < giantLimit; baseI += BATCH) {
    if (signal?.aborted) return { ok: false, cancelled: true, reason: "Aborted via AbortSignal", elapsedMs: Number((now() - t0).toFixed(2)) };
    if (now() - t0 > maxMs) return { ok: false, reason: `BSGS giant-step exceeded ${maxMs} ms budget`, elapsedMs: Number((now() - t0).toFixed(2)) };
    const cnt = Math.min(BATCH, giantLimit - baseI);
    const pts = new Array(cnt);
    const zs = new Array(cnt);
    for (let t = 0; t < cnt; t++) {
      pts[t] = gamma;
      zs[t] = gamma[2];
      gamma = edExtAdd(gamma, negStep, a, d, p);
    }
    const invs = batchModInverse(zs, p);
    for (let t = 0; t < cnt; t++) {
      const invZ = invs[t];
      const x = (pts[t][0] * invZ) % p;
      const y = (pts[t][1] * invZ) % p;
      const j = baby.get(`${x}:${y}`);
      if (j !== undefined) {
        const kCand = startK + BigInt(baseI + t) * BigInt(mStep) + BigInt(j);
        if (endK !== null && kCand > endK) continue;
        const chk = edwardsScalarMul(p, a, d, kCand, G);
        if (chk[0] === mod(P[0], p) && chk[1] === mod(P[1], p)) {
          return {
            ok: true,
            k: kCand,
            babySteps: mStep,
            giantSteps: baseI + t + 1,
            elapsedMs: Number((now() - t0).toFixed(2)),
          };
        }
      }
    }
  }

  return {
    ok: false,
    babySteps: mStep,
    giantSteps: giantLimit,
    elapsedMs: Number((now() - t0).toFixed(2)),
    reason: `k not found in Twisted Edwards BSGS range [${startK}, ${startK + BigInt(mStep) * BigInt(giantLimit) - 1n}]`,
  };
}

// ============================================================
// 3B. Weierstrass 快速 BSGS（Jacobian 混合加 + Montgomery 批量逆 + x 对称）
// ============================================================
function ecMixAddAffine(Q, Bx, By, a, p) {
  if (Q[2] === 0n) return [Bx, By, 1n];
  const [X1, Y1, Z1] = Q;
  const Z1Z1 = (Z1 * Z1) % p;
  const U2 = (Bx * Z1Z1) % p;
  const S2 = (By * Z1 % p) * Z1Z1 % p;
  if (X1 === U2) {
    if (Y1 !== S2) return [0n, 1n, 0n];
    return ecPointDouble(Q, a, p);
  }
  const H = mod(U2 - X1, p);
  const HH = (H * H) % p;
  const I = (4n * HH) % p;
  const J = (H * I) % p;
  const rr = mod(2n * (S2 - Y1), p);
  const V = (X1 * I) % p;
  const X3 = mod(rr * rr - J - 2n * V, p);
  const Y3 = mod(rr * (V - X3) - 2n * Y1 * J, p);
  const Z3 = mod(((Z1 + H) * (Z1 + H) - Z1Z1 - HH), p);
  return [X3, Y3, Z3];
}

function ecMulNoOrderMod(curve, k, Px = curve.Gx, Py = curve.Gy) {
  let e = BigInt(k);
  if (e === 0n) return null;
  let Qx = mod(Px, curve.p);
  let Qy = mod(Py, curve.p);
  if (e < 0n) {
    e = -e;
    Qy = mod(-Qy, curve.p);
  }
  let R = [0n, 1n, 0n];
  let Q = [Qx, Qy, 1n];
  while (e > 0n) {
    if (e & 1n) R = ecPointAdd(R, Q, curve.a, curve.p);
    e >>= 1n;
    if (e > 0n) Q = ecPointDouble(Q, curve.a, curve.p);
  }
  return ecToAffine(R, curve.p);
}

export function weierstrassBsgs(curve, target, opts = {}) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const { p, a, b, Gx, Gy } = curve;
  const startK = opts.startK != null ? BigInt(opts.startK) : 1n;
  const endK = opts.endK != null ? BigInt(opts.endK) : null;
  const maxSteps = Math.max(16, Math.min(131072, Math.floor(Number(opts.maxSteps || 65536))));
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 20000;
  const signal = opts.signal;

  // Target can be full point [Tx, Ty] or x-only scalar Tx (e.g. ECDSA r)
  let xOnly = false;
  let targetPt = null;
  let targetR = null;
  if (Array.isArray(target)) {
    targetPt = [mod(target[0], p), mod(target[1], p)];
    if (!onCurve(curve, targetPt[0], targetPt[1])) {
      return { ok: false, reason: "Target point is not on curve", elapsedMs: 0 };
    }
  } else {
    xOnly = true;
    targetR = mod(BigInt(target), curve.n || p);
    let candX = BigInt(target);
    let y = null;
    if (candX >= 0n && candX < p) {
      y = modSqrtPrime(candX * candX * candX + a * candX + b, p);
    }
    if (y === null && curve.n && candX + curve.n < p) {
      candX = candX + curve.n;
      y = modSqrtPrime(candX * candX * candX + a * candX + b, p);
    }
    if (y === null) {
      return { ok: false, reason: "Target x-coordinate does not lift to a valid curve point", elapsedMs: 0 };
    }
    targetPt = [candX, y];
  }

  // Because of x-symmetry (±j), each giant step covers 2*mStep values!
  // For span W, choose mStep ≈ ceil(sqrt(W / 2)) capped by maxSteps.
  let mStep = Math.min(maxSteps, xOnly ? 32768 : 65536);
  let giantLimit = maxSteps;
  if (endK !== null) {
    const span = endK - startK + 1n;
    if (span <= 0n) return { ok: false, reason: "endK < startK", elapsedMs: 0 };
    const halfSpan = span <= 18014398509481982n ? Number(span) / 2 : 9007199254740991;
    mStep = Math.max(1, Math.min(maxSteps, Math.ceil(Math.sqrt(halfSpan))));
    const gNeed = Number((span + BigInt(2 * mStep) - 1n) / BigInt(2 * mStep)) + 1;
    giantLimit = Math.max(1, Math.min(maxSteps, gNeed));
  } else if (opts.maxSteps) {
    mStep = maxSteps;
    giantLimit = maxSteps;
  }
  if (curve.n && curve.n > 4n && BigInt(2 * mStep) >= curve.n) {
    mStep = Math.max(1, Number((curve.n - 1n) / 2n));
  }

  const verifyCand = (kCand) => {
    if (kCand < startK) return false;
    if (endK !== null && kCand > endK) return false;
    if (curve.n && kCand >= curve.n) return false;
    const R = ecMulNoOrderMod(curve, kCand);
    if (!R) return false;
    if (xOnly) return mod(R[0], curve.n || p) === targetR;
    return R[0] === targetPt[0] && R[1] === targetPt[1];
  };

  // Baby steps: x([j]G) -> j for j = 0..mStep
  const baby = new Map();
  const BATCH = 512;
  let cur = [Gx, Gy, 1n]; // j = 1
  let lastPt = [Gx, Gy, 1n];

  for (let baseJ = 1; baseJ <= mStep; baseJ += BATCH) {
    if (signal?.aborted) return { ok: false, cancelled: true, reason: "Aborted via AbortSignal", elapsedMs: Number((now() - t0).toFixed(2)) };
    if (now() - t0 > maxMs) return { ok: false, reason: `BSGS baby-step exceeded ${maxMs} ms budget`, elapsedMs: Number((now() - t0).toFixed(2)) };
    const cnt = Math.min(BATCH, mStep - baseJ + 1);
    const pts = new Array(cnt);
    const zs = new Array(cnt);
    for (let t = 0; t < cnt; t++) {
      pts[t] = cur;
      zs[t] = cur[2];
      lastPt = cur;
      if (baseJ + t < mStep) cur = ecMixAddAffine(cur, Gx, Gy, a, p);
    }
    const invs = batchModInverse(zs, p);
    for (let t = 0; t < cnt; t++) {
      if (zs[t] === 0n) continue;
      const iz = invs[t];
      const x = (pts[t][0] * ((iz * iz) % p)) % p;
      if (!baby.has(x)) baby.set(x, baseJ + t);
    }
  }

  // Giant step = -[2*mStep]G (affine for fast mixed addition)
  const stepPt = ecToAffine(ecPointDouble(lastPt, a, p), p);
  if (!stepPt) {
    return { ok: false, reason: "Step point [2M]G hit point at infinity", elapsedMs: Number((now() - t0).toFixed(2)) };
  }
  const negStepX = stepPt[0];
  const negStepY = mod(-stepPt[1], p);
  const stepWidth = BigInt(2 * mStep);

  // Shift target by -startK * G so we search offset in [0, span-1]
  let basePos = [targetPt[0], targetPt[1], 1n];
  let baseNeg = [targetPt[0], mod(-targetPt[1], p), 1n];
  if (startK > 0n) {
    const sh = ecMulNoOrderMod(curve, startK);
    if (sh) {
      const shNegX = sh[0];
      const shNegY = mod(-sh[1], p);
      basePos = ecMixAddAffine(basePos, shNegX, shNegY, a, p);
      if (xOnly) baseNeg = ecMixAddAffine(baseNeg, shNegX, shNegY, a, p);
    }
  }

  let curPos = basePos;
  let curNeg = baseNeg;

  for (let baseI = 0; baseI < giantLimit; baseI += BATCH) {
    if (signal?.aborted) return { ok: false, cancelled: true, reason: "Aborted via AbortSignal", elapsedMs: Number((now() - t0).toFixed(2)) };
    if (now() - t0 > maxMs) return { ok: false, reason: `BSGS giant-step exceeded ${maxMs} ms budget`, elapsedMs: Number((now() - t0).toFixed(2)) };
    const cnt = Math.min(BATCH, giantLimit - baseI);
    const totalPts = xOnly ? cnt * 2 : cnt;
    const pts = new Array(totalPts);
    const zs = new Array(totalPts);
    const metaI = new Array(totalPts);

    for (let t = 0; t < cnt; t++) {
      const iVal = baseI + t;
      if (curPos[2] === 0n) {
        const k0 = startK + BigInt(iVal) * stepWidth;
        if (verifyCand(k0)) {
          return { ok: true, k: k0, babySteps: mStep, giantSteps: iVal + 1, elapsedMs: Number((now() - t0).toFixed(2)) };
        }
      }
      pts[t] = curPos;
      zs[t] = curPos[2];
      metaI[t] = iVal;
      curPos = ecMixAddAffine(curPos, negStepX, negStepY, a, p);

      if (xOnly) {
        if (curNeg[2] === 0n) {
          const k0 = startK + BigInt(iVal) * stepWidth;
          if (verifyCand(k0)) {
            return { ok: true, k: k0, babySteps: mStep, giantSteps: iVal + 1, elapsedMs: Number((now() - t0).toFixed(2)) };
          }
        }
        pts[cnt + t] = curNeg;
        zs[cnt + t] = curNeg[2];
        metaI[cnt + t] = iVal;
        curNeg = ecMixAddAffine(curNeg, negStepX, negStepY, a, p);
      }
    }

    const invs = batchModInverse(zs, p);
    for (let idx = 0; idx < totalPts; idx++) {
      if (zs[idx] === 0n) continue;
      const iz = invs[idx];
      const x = (pts[idx][0] * ((iz * iz) % p)) % p;
      const j = baby.get(x);
      if (j !== undefined) {
        const center = startK + BigInt(metaI[idx]) * stepWidth;
        for (const kCand of [center + BigInt(j), center - BigInt(j)]) {
          if (verifyCand(kCand)) {
            return {
              ok: true,
              k: kCand,
              babySteps: mStep,
              giantSteps: metaI[idx] + 1,
              elapsedMs: Number((now() - t0).toFixed(2)),
            };
          }
        }
      }
    }
  }

  const maxReached = endK !== null ? endK : (startK + BigInt(giantLimit) * stepWidth);
  return {
    ok: false,
    babySteps: mStep,
    giantSteps: giantLimit,
    elapsedMs: Number((now() - t0).toFixed(2)),
    reason: `k not found in Weierstrass BSGS range [${startK}, ${maxReached}]`,
  };
}

// ============================================================
// 3. 椭圆曲线点运算（统一 6 条短 Weierstrass 曲线）
// ============================================================
function onCurve(curve, x, y) {
  if (x < 0n || x >= curve.p || y < 0n || y >= curve.p) return false;
  const lhs = mod(y * y, curve.p);
  const rhs = mod(x * x * x + curve.a * x + curve.b, curve.p);
  return lhs === rhs;
}

function decompressPoint(curve, bytes) {
  const bl = curve.coordBytes;
  if (bytes.length !== 1 + bl || (bytes[0] !== 0x02 && bytes[0] !== 0x03)) {
    throw new Error(`Invalid compressed point length ${bytes.length} for ${curve.id}`);
  }
  const x = bytesToBig(bytes.subarray(1));
  if (x >= curve.p) throw new Error(`Point x-coordinate >= p on ${curve.id}`);
  const y2 = mod(x * x * x + curve.a * x + curve.b, curve.p);
  let y;
  if (curve.p % 4n === 3n) {
    y = modPow(y2, (curve.p + 1n) / 4n, curve.p);
  } else if (curve.id === "p224") {
    try {
      y = P224_SQRT_FIELD.sqrt(y2);
    } catch {
      throw new Error(`Compressed point x has no square root on ${curve.id}`);
    }
  } else {
    throw new Error(`Unsupported modular square root for ${curve.id}`);
  }
  if (mod(y * y, curve.p) !== y2) {
    throw new Error(`Compressed point is not on curve ${curve.id}`);
  }
  const odd = BigInt(bytes[0] & 1);
  if ((y & 1n) !== odd) y = curve.p - y;
  if ((y & 1n) !== odd) throw new Error(`Compressed point parity mismatch on ${curve.id}`);
  return [x, y];
}

function ecMulAffine(curve, k, Px = curve.Gx, Py = curve.Gy) {
  const kk = mod(k, curve.n);
  if (kk === 0n) return null;
  let R = [0n, 1n, 0n];
  let Q = [mod(Px, curve.p), mod(Py, curve.p), 1n];
  let e = kk;
  while (e > 0n) {
    if (e & 1n) R = ecPointAdd(R, Q, curve.a, curve.p);
    e >>= 1n;
    if (e > 0n) Q = ecPointDouble(Q, curve.a, curve.p);
  }
  return ecToAffine(R, curve.p);
}

function formatPointUncompressed(curve, x, y) {
  return "04" + padHex(x, curve.coordBytes) + padHex(y, curve.coordBytes);
}

function formatPointCompressed(curve, x, y) {
  return ((y & 1n) ? "03" : "02") + padHex(x, curve.coordBytes);
}

// ============================================================
// 4. 公钥提取（raw hex / Base64 / PEM SPKI / X.509 PEM/DER）
// ============================================================
const OID_EC_PUBLIC_KEY = "1.2.840.10045.2.1";

function parseSpkiDerNode(spkiNode, curveHint) {
  if (!spkiNode || spkiNode.tag !== 0x30 || !spkiNode.children || spkiNode.children.length !== 2) {
    throw new Error("Invalid SubjectPublicKeyInfo ASN.1 structure");
  }
  const [algNode, bitNode] = spkiNode.children;
  if (!algNode || algNode.tag !== 0x30 || !algNode.children || !algNode.children[0] || algNode.children[0].tag !== 0x06) {
    throw new Error("Invalid AlgorithmIdentifier in SubjectPublicKeyInfo");
  }
  if (!bitNode || bitNode.tag !== 0x03 || bitNode.value.length < 2) {
    throw new Error("Invalid subjectPublicKey BIT STRING");
  }
  if (bitNode.value[0] !== 0) {
    throw new Error(`Unsupported BIT STRING unused bits: ${bitNode.value[0]}`);
  }
  const algOid = oidString(algNode.children[0].value);
  let namedCurveOid = null;
  if (algOid === OID_EC_PUBLIC_KEY) {
    const paramNode = algNode.children[1];
    if (!paramNode || paramNode.tag !== 0x06) {
      throw new Error("EC SubjectPublicKeyInfo missing namedCurve OID");
    }
    namedCurveOid = oidString(paramNode.value);
  } else if (algOid === "1.2.156.10197.1.301") {
    namedCurveOid = algOid;
  } else {
    throw new Error(`Unsupported public key algorithm OID: ${algOid}`);
  }

  const detectedCurveId = OID_TO_CURVE[namedCurveOid];
  if (!detectedCurveId) {
    throw new Error(`Unsupported EC namedCurve OID: ${namedCurveOid}`);
  }
  const curve = CURVE_DEFS[detectedCurveId];
  if (curveHint && curveHint.id !== curve.id) {
    throw new Error(`Public key curve ${curve.id} conflicts with selected curve ${curveHint.id}`);
  }
  const ptBytes = bitNode.value.subarray(1);
  const [x, y] = parsePointBytes(ptBytes, curve, true);
  return { curve, x, y };
}

function parseCertificateDer(derBytes, curveHint) {
  const root = derDecode(derBytes);
  if (!root || root.tag !== 0x30 || !root.children || root.children.length !== 3) {
    throw new Error("Invalid X.509 Certificate structure");
  }
  const tbs = root.children[0];
  if (!tbs || tbs.tag !== 0x30 || !tbs.children || tbs.children.length < 6) {
    throw new Error("Invalid X.509 tbsCertificate structure");
  }
  let idx = 0;
  if (tbs.children[0].tag === 0xa0) idx = 1;
  const spkiNode = tbs.children[idx + 5];
  if (!spkiNode) throw new Error("X.509 certificate missing subjectPublicKeyInfo");
  return parseSpkiDerNode(spkiNode, curveHint);
}

function parsePointBytes(bytes, curve, allowRawXY = true) {
  const bl = curve.coordBytes;
  if (bytes.length === 1 + 2 * bl && bytes[0] === 0x04) {
    const x = bytesToBig(bytes.subarray(1, 1 + bl));
    const y = bytesToBig(bytes.subarray(1 + bl));
    if (!onCurve(curve, x, y)) throw new Error(`Public key point is not on curve ${curve.id}`);
    return [x, y];
  }
  if (bytes.length === 1 + bl && (bytes[0] === 0x02 || bytes[0] === 0x03)) {
    return decompressPoint(curve, bytes);
  }
  if (allowRawXY && bytes.length === 2 * bl) {
    const x = bytesToBig(bytes.subarray(0, bl));
    const y = bytesToBig(bytes.subarray(bl));
    if (!onCurve(curve, x, y)) throw new Error(`Raw x||y public key point is not on curve ${curve.id}`);
    return [x, y];
  }
  throw new Error(`Invalid EC point byte length ${bytes.length} for ${curve.id}`);
}

function inferCurveFromPointBytes(bytes) {
  const candidates = [];
  for (const id of SUPPORTED_CURVES) {
    const curve = CURVE_DEFS[id];
    try {
      const [x, y] = parsePointBytes(bytes, curve, true);
      candidates.push({ curve, x, y });
    } catch { /* try next curve */ }
  }
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    throw new Error(`Ambiguous public key point matches multiple curves (${candidates.map((c) => c.curve.id).join(", ")}); specify curve explicitly`);
  }
  throw new Error("Public key point did not match any supported curve");
}

function tryDerSpkiOrCert(derBytes, curveHint) {
  const root = derDecode(derBytes);
  if (!root || root.tag !== 0x30 || !root.children) throw new Error("ASN.1 top-level is not SEQUENCE");
  if (root.children.length === 3 && root.children[0].tag === 0x30 && root.children[1].tag === 0x30 && root.children[2].tag === 0x03) {
    return { ...parseCertificateDer(derBytes, curveHint), sourceFormat: "x509-der" };
  }
  if (root.children.length === 2 && root.children[0].tag === 0x30 && root.children[1].tag === 0x03) {
    return { ...parseSpkiDerNode(root, curveHint), sourceFormat: "spki-der" };
  }
  throw new Error("DER SEQUENCE is neither X.509 Certificate nor SubjectPublicKeyInfo");
}

/**
 * Extract & validate an EC/SM2 public key from raw hex, Base64, PEM SPKI,
 * X.509 PEM/DER, raw bytes, or coordinate object.
 */
export function extractPublicKey(rawPub, curveHint = null) {
  if (rawPub == null || (typeof rawPub === "string" && rawPub.trim() === "")) return null;
  const curveOpt = typeof curveHint === "string" ? resolveCurve(curveHint) : curveHint || null;

  if (typeof rawPub === "object" && !(rawPub instanceof Uint8Array) && !ArrayBuffer.isView(rawPub)) {
    const xRaw = rawPub.x ?? rawPub.pubX ?? rawPub.Qx;
    const yRaw = rawPub.y ?? rawPub.pubY ?? rawPub.Qy;
    if (isBlank(xRaw) || isBlank(yRaw)) throw new Error("Public key object must provide x and y");
    const x = parseFlexibleBigInt(xRaw, "pubkey.x");
    const y = parseFlexibleBigInt(yRaw, "pubkey.y");
    if (curveOpt) {
      if (!onCurve(curveOpt, x, y)) throw new Error(`Public key (x, y) is not on ${curveOpt.id}`);
      return {
        curve: curveOpt.id, x, y,
        compressedHex: formatPointCompressed(curveOpt, x, y),
        uncompressedHex: formatPointUncompressed(curveOpt, x, y),
        sourceFormat: "coordinates",
      };
    }
    const hits = SUPPORTED_CURVES.map((id) => CURVE_DEFS[id]).filter((c) => onCurve(c, x, y));
    if (hits.length !== 1) throw new Error("Unable to uniquely determine curve from (x, y); please select curve");
    return {
      curve: hits[0].id, x, y,
      compressedHex: formatPointCompressed(hits[0], x, y),
      uncompressedHex: formatPointUncompressed(hits[0], x, y),
      sourceFormat: "coordinates",
    };
  }

  if (rawPub instanceof Uint8Array || ArrayBuffer.isView(rawPub)) {
    const bytes = rawPub instanceof Uint8Array ? rawPub : new Uint8Array(rawPub.buffer, rawPub.byteOffset, rawPub.byteLength);
    if (bytes[0] === 0x30) {
      try {
        const res = tryDerSpkiOrCert(bytes, curveOpt);
        return {
          curve: res.curve.id, x: res.x, y: res.y,
          compressedHex: formatPointCompressed(res.curve, res.x, res.y),
          uncompressedHex: formatPointUncompressed(res.curve, res.x, res.y),
          sourceFormat: res.sourceFormat,
        };
      } catch (e) {
        if (!curveOpt) throw e;
      }
    }
    const hit = curveOpt
      ? { curve: curveOpt, ...(() => { const [x, y] = parsePointBytes(bytes, curveOpt, true); return { x, y }; })() }
      : inferCurveFromPointBytes(bytes);
    return {
      curve: hit.curve.id, x: hit.x, y: hit.y,
      compressedHex: formatPointCompressed(hit.curve, hit.x, hit.y),
      uncompressedHex: formatPointUncompressed(hit.curve, hit.x, hit.y),
      sourceFormat: "raw-bytes",
    };
  }

  const s = String(rawPub).trim();
  if (s.includes("-----BEGIN")) {
    const { label, der } = parsePem(s);
    if (label === "CERTIFICATE") {
      const { der: certDer } = loadCertDer(s);
      const res = parseCertificateDer(certDer, curveOpt);
      return {
        curve: res.curve.id, x: res.x, y: res.y,
        compressedHex: formatPointCompressed(res.curve, res.x, res.y),
        uncompressedHex: formatPointUncompressed(res.curve, res.x, res.y),
        sourceFormat: "x509-pem",
      };
    }
    if (label === "PUBLIC KEY") {
      const res = parseSpkiDerNode(derDecode(der), curveOpt);
      return {
        curve: res.curve.id, x: res.x, y: res.y,
        compressedHex: formatPointCompressed(res.curve, res.x, res.y),
        uncompressedHex: formatPointUncompressed(res.curve, res.x, res.y),
        sourceFormat: "spki-pem",
      };
    }
    throw new Error(`Unsupported PEM label "${label}" for public key extraction (expected PUBLIC KEY or CERTIFICATE)`);
  }

  // Coordinate pair "x,y" or "x;y"
  const pairMatch = s.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
  if (pairMatch.length === 2) {
    return extractPublicKey({ x: pairMatch[0], y: pairMatch[1] }, curveOpt);
  }

  // Try hex first if plausible
  const cleanHex = s.replace(/^0x/i, "").replace(/[\s:]/g, "");
  const looksHex = cleanHex.length >= 2 && cleanHex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(cleanHex);
  if (looksHex) {
    const bytes = hexToBytes(cleanHex);
    if (bytes[0] === 0x30) {
      try {
        const res = tryDerSpkiOrCert(bytes, curveOpt);
        return {
          curve: res.curve.id, x: res.x, y: res.y,
          compressedHex: formatPointCompressed(res.curve, res.x, res.y),
          uncompressedHex: formatPointUncompressed(res.curve, res.x, res.y),
          sourceFormat: res.sourceFormat,
        };
      } catch (derErr) {
        // Only fall through to raw point parsing if length matches a curve point encoding (e.g. 64B xy starting with 0x30)
        const isPointLen = curveOpt
          ? [2 * curveOpt.coordBytes, 1 + curveOpt.coordBytes, 1 + 2 * curveOpt.coordBytes].includes(bytes.length)
          : [56, 57, 29, 64, 65, 33, 96, 97, 49, 132, 133, 67].includes(bytes.length);
        if (!isPointLen) throw derErr;
      }
    }
    const hit = curveOpt
      ? { curve: curveOpt, ...(() => { const [x, y] = parsePointBytes(bytes, curveOpt, true); return { x, y }; })() }
      : inferCurveFromPointBytes(bytes);
    return {
      curve: hit.curve.id, x: hit.x, y: hit.y,
      compressedHex: formatPointCompressed(hit.curve, hit.x, hit.y),
      uncompressedHex: formatPointUncompressed(hit.curve, hit.x, hit.y),
      sourceFormat: bytes.length === 1 + hit.curve.coordBytes ? "hex-compressed"
        : bytes.length === 1 + 2 * hit.curve.coordBytes ? "hex-uncompressed" : "hex-raw-xy",
    };
  }

  // Try Base64 (SPKI DER, X.509 DER, or raw EC point bytes)
  const b64Bytes = base64Decode(s);
  if (b64Bytes[0] === 0x30) {
    try {
      const res = tryDerSpkiOrCert(b64Bytes, curveOpt);
      return {
        curve: res.curve.id, x: res.x, y: res.y,
        compressedHex: formatPointCompressed(res.curve, res.x, res.y),
        uncompressedHex: formatPointUncompressed(res.curve, res.x, res.y),
        sourceFormat: res.sourceFormat.replace("der", "base64"),
      };
    } catch (derErr) {
      const isPointLen = curveOpt
        ? [2 * curveOpt.coordBytes, 1 + curveOpt.coordBytes, 1 + 2 * curveOpt.coordBytes].includes(b64Bytes.length)
        : [56, 57, 29, 64, 65, 33, 96, 97, 49, 132, 133, 67].includes(b64Bytes.length);
      if (!isPointLen) throw derErr;
    }
  }
  const hit = curveOpt
    ? { curve: curveOpt, ...(() => { const [x, y] = parsePointBytes(b64Bytes, curveOpt, true); return { x, y }; })() }
    : inferCurveFromPointBytes(b64Bytes);
  return {
    curve: hit.curve.id, x: hit.x, y: hit.y,
    compressedHex: formatPointCompressed(hit.curve, hit.x, hit.y),
    uncompressedHex: formatPointUncompressed(hit.curve, hit.x, hit.y),
    sourceFormat: "base64-point",
  };
}

// ============================================================
// 5. 消息摘要 / 签名 / SM2 密文容器辅助
// ============================================================
function ecdsaHashMessageToInt(curve, msg, hashAlg) {
  const bytes = msg instanceof Uint8Array ? msg : new TextEncoder().encode(String(msg));
  const alg = String(hashAlg || curve.defaultHash).toLowerCase();
  const digest = alg === "sha224" ? sha224(bytes)
    : alg === "sha384" ? sha384(bytes)
    : alg === "sha512" ? sha512(bytes)
    : sha256(bytes);
  let v = bytesToBig(digest);
  const dBits = digest.length * 8;
  const nBits = curve.n.toString(2).length;
  if (dBits > nBits) v >>= BigInt(dBits - nBits);
  return v;
}

function sm2HashMessageToInt(msg, pubPoint, idaRaw) {
  if (!pubPoint) throw new Error("Computing SM2 digest e from raw message requires public key");
  const bytes = msg instanceof Uint8Array ? msg : new TextEncoder().encode(String(msg));
  const ida = idaRaw instanceof Uint8Array ? idaRaw : new TextEncoder().encode(String(idaRaw ?? "1234567812345678"));
  const za = computeZa(ida, pubPoint.x, pubPoint.y);
  return bytesToBig(sm3Bytes(concatBytes(za, bytes)));
}

function parseSignatureTuple(sigRaw, curve, numberFormat = "auto") {
  if (!sigRaw) return null;
  if (typeof sigRaw === "object" && !(sigRaw instanceof Uint8Array)) {
    return {
      r: parseOptionalScalar(sigRaw.r, "sig.r", numberFormat),
      s: parseOptionalScalar(sigRaw.s, "sig.s", numberFormat),
      z: parseOptionalScalar(sigRaw.z ?? sigRaw.e, "sig.z", numberFormat),
      msg: sigRaw.msg ?? sigRaw.m ?? null,
    };
  }
  const bytes = decodeHexOrBase64Bytes(sigRaw, "signature");
  if (bytes[0] === 0x30) {
    const root = derDecode(bytes);
    if (!root || root.tag !== 0x30 || !root.children || root.children.length !== 2) {
      throw new Error("Invalid DER signature structure");
    }
    if (root.children[0].tag !== 0x02 || root.children[1].tag !== 0x02) {
      throw new Error("Invalid DER signature INTEGER nodes");
    }
    return {
      r: derBytesToBigint(root.children[0].value),
      s: derBytesToBigint(root.children[1].value),
      z: null,
      msg: null,
    };
  }
  if (bytes.length === 2 * curve.orderBytes) {
    return {
      r: bytesToBig(bytes.subarray(0, curve.orderBytes)),
      s: bytesToBig(bytes.subarray(curve.orderBytes)),
      z: null,
      msg: null,
    };
  }
  throw new Error(`Unsupported signature encoding length ${bytes.length} for ${curve.id}`);
}

function parseSm2CipherContainer(rawCipher, opts = {}) {
  const bytes = decodeHexOrBase64Bytes(rawCipher, "ciphertext");
  const c1EncodingHint = String(opts.c1Encoding || "auto").toLowerCase();
  const orderHint = String(opts.cipherOrder || "auto").toLowerCase();
  const warnings = [];
  const flaws = [];

  // 1) Try ASN.1 DER SM2Cipher (GB/T 32918.5 / GM/T 0009): SEQ { X INTEGER, Y INTEGER, Hash OCTET STRING(32), CipherText OCTET STRING }
  if (bytes.length >= 2 && bytes[0] === 0x30) {
    let strictDer = true;
    let root = null;
    try {
      root = derDecode(bytes);
    } catch (e) {
      strictDer = false;
      try {
        root = parseAsn1(bytes);
        if (root.end !== bytes.length) flaws.push("trailing_der_bytes");
        warnings.push(`Non-canonical DER encoding: ${e.message}`);
      } catch {
        root = null;
      }
    }
    if (root && root.tag === 0x30 && root.children) {
      if (root.children.length === 4) {
        const [xNode, yNode, c3Node, c2Node] = root.children;
        if (xNode.tag === 0x02 && yNode.tag === 0x02 && c3Node.tag === 0x04 && c2Node.tag === 0x04) {
          let x, y;
          let xNeg = false, yNeg = false;
          try {
            x = derBytesToBigint(xNode.value);
            y = derBytesToBigint(yNode.value);
            if (x < 0n) { xNeg = true; flaws.push("negative_c1_x"); }
            if (y < 0n) { yNeg = true; flaws.push("negative_c1_y"); }
          } catch (err) {
            flaws.push("invalid_der_integer");
            warnings.push(`DER integer error: ${err.message}`);
          }
          const c3 = c3Node.value;
          const c2 = c2Node.value;
          if (c3.length !== 32) {
            flaws.push("invalid_c3_length");
            warnings.push(`DER C3 length is ${c3.length} bytes (expected 32 bytes for SM3)`);
          }
          if (c2.length === 0) {
            flaws.push("empty_c2");
            warnings.push("DER CipherText (C2) is empty (0 bytes)");
          }
          if (c3.length === 32 && c3.every((b) => b === 0)) {
            flaws.push("zero_c3");
            warnings.push("C3 digest is all zeros (unauthenticated or tampered)");
          }
          let c1Valid = false;
          if (!xNeg && !yNeg && x != null && y != null) {
            c1Valid = onCurve(CURVE_DEFS.sm2p256v1, x, y);
            if (!c1Valid) {
              flaws.push("invalid_c1_point");
              warnings.push("DER C1=(X,Y) is NOT on sm2p256v1");
            } else if (x === SM2_CURVE.Gx && y === SM2_CURVE.Gy) {
              flaws.push("weak_c1_eq_G");
              warnings.push("C1 equals base point G (trivial ephemeral k = 1)");
            }
          }
          return {
            container: strictDer ? "asn1-der" : "asn1-ber",
            c1Form: "der-integers",
            c1Valid,
            c1Point: c1Valid ? [x, y] : null,
            hasTail: true,
            c3Len: c3.length,
            c2Len: c2.length,
            orders: [{ order: "c1c3c2", c3, c2 }],
            warnings,
            flaws,
            totalBytes: bytes.length,
          };
        }
        flaws.push("malformed_der_sm2cipher");
        warnings.push("ASN.1 SEQUENCE does not match SM2Cipher {INTEGER, INTEGER, OCTET STRING, OCTET STRING}");
        return {
          container: "asn1-malformed",
          c1Form: "unknown",
          c1Valid: false,
          c1Point: null,
          hasTail: false,
          orders: [],
          warnings,
          flaws,
          totalBytes: bytes.length,
        };
      }
      if (strictDer || bytes.length < 64) {
        flaws.push("malformed_der_sm2cipher");
        warnings.push(`ASN.1 SEQUENCE has ${root.children.length} field(s), expected 4 for SM2Cipher`);
        return {
          container: "asn1-malformed",
          c1Form: "unknown",
          c1Valid: false,
          c1Point: null,
          hasTail: false,
          orders: [],
          warnings,
          flaws,
          totalBytes: bytes.length,
        };
      }
    }
  }

  // 2) Raw byte stream (04||x||y, 02/03||x, or x||y)
  const sm2 = CURVE_DEFS.sm2p256v1;
  let c1Start = 0;
  let c1Form = "unknown";
  let c1Valid = false;
  let c1Point = null;

  if ((c1EncodingHint === "auto" || c1EncodingHint === "04") && bytes.length >= 65 && bytes[0] === 0x04) {
    c1Start = 65;
    c1Form = "uncompressed-04";
    try {
      c1Point = parsePointBytes(bytes.subarray(0, 65), sm2, false);
      c1Valid = true;
    } catch (e) {
      flaws.push("invalid_c1_point");
      warnings.push(e.message);
    }
  } else if ((c1EncodingHint === "auto" || c1EncodingHint === "compressed") && bytes.length >= 33 && (bytes[0] === 0x02 || bytes[0] === 0x03)) {
    c1Start = 33;
    c1Form = `compressed-0${bytes[0]}`;
    warnings.push("Compressed C1 (02/03) detected; GB/T 32918.4 canonical raw format uses uncompressed 04||x||y");
    try {
      c1Point = parsePointBytes(bytes.subarray(0, 33), sm2, false);
      c1Valid = true;
    } catch (e) {
      flaws.push("invalid_c1_point");
      warnings.push(e.message);
    }
  } else if ((c1EncodingHint === "xy" || c1EncodingHint === "auto") && bytes.length >= 64) {
    c1Start = 64;
    c1Form = "raw-xy-64B";
    warnings.push("Missing 0x04 uncompressed point prefix (raw 64-byte x||y C1)");
    flaws.push("missing_04_prefix");
    try {
      c1Point = parsePointBytes(bytes.subarray(0, 64), sm2, true);
      c1Valid = true;
    } catch (e) {
      flaws.push("invalid_c1_point");
      warnings.push(e.message);
    }
  } else {
    flaws.push("truncated_or_unknown_c1");
    warnings.push(`Ciphertext too short (${bytes.length}B) or unrecognized C1 prefix 0x${bytes[0]?.toString(16).padStart(2, "0") ?? "??"}`);
  }

  if (c1Valid && c1Point[0] === sm2.Gx && c1Point[1] === sm2.Gy) {
    flaws.push("weak_c1_eq_G");
    warnings.push("C1 equals base point G (trivial ephemeral k = 1)");
  }

  const tail = c1Start > 0 ? bytes.subarray(c1Start) : new Uint8Array(0);
  const hasTail = tail.length > 0;
  const orders = [];
  let c3Len = null;
  let c2Len = null;

  if (hasTail) {
    if (tail.length < 32) {
      flaws.push("truncated_c3");
      warnings.push(`Tail after C1 is ${tail.length}B (< 32B required for SM3 C3 hash)`);
    } else {
      c3Len = 32;
      c2Len = tail.length - 32;
      if (c2Len === 0) {
        flaws.push("empty_c2");
        warnings.push("C2 ciphertext body is 0 bytes (empty plaintext; standard SM2 KDF rejects klen=0)");
      }
      const as132 = { order: "c1c3c2", c3: tail.subarray(0, 32), c2: tail.subarray(32) };
      const as123 = { order: "c1c2c3", c2: tail.subarray(0, tail.length - 32), c3: tail.subarray(tail.length - 32) };
      if (orderHint === "c1c3c2") orders.push(as132);
      else if (orderHint === "c1c2c3") orders.push(as123);
      else orders.push(as132, as123);

      for (const ord of orders) {
        if (ord.c3.every((b) => b === 0)) {
          flaws.push(`zero_c3_${ord.order}`);
          warnings.push(`Candidate ${ord.order.toUpperCase()} C3 is all zeros`);
        }
      }
      if (orderHint === "auto" && c2Len > 0) {
        warnings.push("Raw layout C1||C3||C2 (GB/T 32918.4) vs C1||C2||C3 (GM/T 0009-2023) cannot be definitively disambiguated without k or private key d");
      }
    }
  }

  return {
    container: "raw",
    c1Form,
    c1Valid,
    c1Point,
    hasTail,
    c3Len,
    c2Len,
    orders,
    warnings,
    flaws,
    totalBytes: bytes.length,
  };
}

// ============================================================
// 6. 参数归一化与实时推荐（recommendEccAttacks）
// ============================================================
const ATTACK_META = Object.freeze({
  edwards_elgamal_bsgs: { id: "edwards_elgamal_bsgs", nameZh: "Twisted Edwards BSGS 与 ElGamal 解密 (edwards_elgamal_bsgs)", nameEn: "Twisted Edwards BSGS & ElGamal Decryption (edwards_elgamal_bsgs)", basePriority: 96, opId: "eccWeaknessAudit" },
  rrss_d: { id: "rrss_d", nameZh: "Nonce 复用恢复私钥 (rrss_d)", nameEn: "Nonce Reuse Recovery (rrss_d)", basePriority: 100, opId: "sm2NonceRecover" },
  eess_d: { id: "eess_d", nameZh: "SM2 无 r 复用 k 攻击 (eess_d)", nameEn: "SM2 r-Omitted Nonce Reuse (eess_d)", basePriority: 95, opId: "sm2NonceRecover" },
  linear_k_d: { id: "linear_k_d", nameZh: "仿射关联 Nonce 攻击 (linear_k_d)", nameEn: "Affine Nonce Relation (linear_k_d)", basePriority: 90, opId: "sm2NonceRecover" },
  rsk_d: { id: "rsk_d", nameZh: "已知 Nonce k 求私钥 d (rsk_d)", nameEn: "Known Nonce k -> Private Key d (rsk_d)", basePriority: 88, opId: "sm2LeakedK" },
  rsd_k: { id: "rsd_k", nameZh: "已知私钥 d 求 Nonce k (rsd_k)", nameEn: "Known Private Key d -> Nonce k (rsd_k)", basePriority: 80, opId: "sm2LeakedK" },
  sm2_coop_attack: { id: "sm2_coop_attack", nameZh: "SM2 两方协同签名攻击 (sm2_coop_attack)", nameEn: "SM2 2-Party Collaborative Attack (sm2_coop_attack)", basePriority: 85, opId: "sm2CoopSign" },
  sm2_cipher_inspect: { id: "sm2_cipher_inspect", nameZh: "SM2 密文结构诊断 (sm2_cipher_inspect)", nameEn: "SM2 Ciphertext Structure Inspection (sm2_cipher_inspect)", basePriority: 70, opId: "sm2Cipher" },
  sm2_weak_k_brute: { id: "sm2_weak_k_brute", nameZh: "SM2 弱随机数 k 区间搜索 (sm2_weak_k_brute)", nameEn: "SM2 Weak Encryption Nonce Search (sm2_weak_k_brute)", basePriority: 60, opId: "sm2Cipher" },
  bsgs_weierstrass: { id: "bsgs_weierstrass", nameZh: "Weierstrass BSGS 小私钥/小 Nonce 求解 (bsgs_weierstrass)", nameEn: "Weierstrass BSGS Discrete Log Recovery (bsgs_weierstrass)", basePriority: 58, opId: "eccWeaknessAudit" },
});

const DEFAULT_EXEC_ORDER = [
  "edwards_elgamal_bsgs",
  "rsk_d",
  "rsd_k",
  "rrss_d",
  "eess_d",
  "linear_k_d",
  "sm2_coop_attack",
  "sm2_cipher_inspect",
  "sm2_weak_k_brute",
  "bsgs_weierstrass",
];

function normalizeAuditContext(rawInput = {}) {
  const src = rawInput && typeof rawInput === "object" ? rawInput : {};
  const numberFormat = String(src.numberFormat || "auto").toLowerCase();
  const modeLower = String(src.mode || "").trim().toLowerCase();
  const curveLower = String(src.curve || "").trim().toLowerCase();

  // Detect Twisted Edwards input: explicit mode/curve OR (p + d/edD + G without Weierstrass b)
  const isEdwardsInput = modeLower === "edwards_elgamal_bsgs"
    || curveLower.includes("edwards")
    || (!isBlank(src.edD) || !isBlank(src.edP))
    || (!isBlank(src.p) && isBlank(src.b) && (!isBlank(src.d) || !isBlank(src.edD)) && (src.G != null || (!isBlank(src.Gx) && !isBlank(src.Gy))));

  if (isEdwardsInput) {
    const edP = parseOptionalScalar(src.edP ?? src.p, "edwards.p", numberFormat);
    const edA = parseOptionalScalar(src.edA ?? src.a, "edwards.a", numberFormat) ?? 1n;
    const edD = parseOptionalScalar(src.edD ?? src.D ?? src.d, "edwards.d", numberFormat);
    const edG = parseCoordPair(src.G ?? (!isBlank(src.Gx) && !isBlank(src.Gy) ? [src.Gx, src.Gy] : null), "G", numberFormat);
    const edPub = parseCoordPair(src.P ?? src.Q ?? src.pubPoint ?? (!isBlank(src.Px) && !isBlank(src.Py) ? [src.Px, src.Py] : null), "P", numberFormat);
    const edC1 = parseCoordPair(src.C1 ?? src.c1 ?? (!isBlank(src.C1x) && !isBlank(src.C1y) ? [src.C1x, src.C1y] : null), "C1", numberFormat);
    const edC2List = parseCoordPairList(src.C2 ?? src.c2, "C2", numberFormat);
    const startK = parseOptionalScalar(src.startK, "startK", numberFormat) ?? 0n;
    const endK = parseOptionalScalar(src.endK, "endK", numberFormat);
    const maxSteps = !isBlank(src.maxSteps) ? Number(src.maxSteps) : 65536;
    const curve = {
      id: "twisted-edwards",
      nameZh: "Twisted Edwards",
      nameEn: "Twisted Edwards",
      scheme: "edwards",
      p: edP,
      a: edA,
      d: edD,
      bits: edP ? edP.toString(2).length : 0,
      coordBytes: edP ? Math.ceil(edP.toString(2).length / 8) : 4,
      orderBytes: edP ? Math.ceil(edP.toString(2).length / 8) : 4,
    };
    return {
      src, curve, numberFormat, isEdwards: true,
      edwards: { p: edP, a: edA, d: edD, G: edG, P: edPub, C1: edC1, C2: edC2List },
      pubInfo: null, pubError: null, pub1Info: null, pub2Info: null,
      r1: null, s1: null, z1: null, r2: null, s2: null, z2: null,
      m1Raw: null, explicitZ1: false,
      hasA: false, hasB: false, aCoef: null, bCoef: null,
      k: null, d: null, d1: null, k1Coop: null, k2Coop: null, k3Coop: null, s2Coop: null, s3Coop: null,
      rawCipher: null, hasCipher: false,
      cipherOrder: "auto", c1Encoding: "auto", coopFormula: "auto",
      startK, endK, maxSteps, bsgsRequested: true,
    };
  }

  // Detect Custom Weierstrass curve: p + b + G (or Gx, Gy)
  let curve = null;
  let isCustomWeierstrass = false;
  if (!isBlank(src.p) && !isBlank(src.b) && (src.G != null || (!isBlank(src.Gx) && !isBlank(src.Gy)))) {
    const cp = parseFlexibleBigInt(src.p, "p", numberFormat);
    const ca = parseOptionalScalar(src.a, "a", numberFormat) ?? 0n;
    const cb = parseFlexibleBigInt(src.b, "b", numberFormat);
    const cG = parseCoordPair(src.G ?? [src.Gx, src.Gy], "G", numberFormat);
    const cn = parseOptionalScalar(src.n ?? src.order, "n", numberFormat) ?? cp;
    const bits = cp.toString(2).length;
    curve = {
      id: "custom-weierstrass",
      nameZh: "Custom Weierstrass",
      nameEn: "Custom Weierstrass",
      scheme: "ecdsa",
      bits,
      coordBytes: Math.ceil(bits / 8),
      orderBytes: Math.ceil(cn.toString(2).length / 8),
      p: cp, a: ca, b: cb, n: cn, Gx: cG[0], Gy: cG[1],
      defaultHash: "sha256",
    };
    isCustomWeierstrass = true;
  } else {
    curve = resolveCurve(src.curve);
  }

  let pubInfo = null;
  let pubError = null;
  const rawPub = firstPresent(
    src.pubkey, src.publicKey, src.pub, src.P, src.Q,
    !isBlank(src.Qx) && !isBlank(src.Qy) ? { x: src.Qx, y: src.Qy } : null,
    !isBlank(src.Px) && !isBlank(src.Py) ? { x: src.Px, y: src.Py } : null,
    !isBlank(src.pubX) && !isBlank(src.pubY) ? { x: src.pubX, y: src.pubY } : null,
  );
  if (rawPub !== null && rawPub !== undefined && !(typeof rawPub === "string" && rawPub.trim() === "")) {
    try {
      if (Array.isArray(rawPub) && rawPub.length === 2) {
        pubInfo = extractPublicKey({ x: rawPub[0], y: rawPub[1] }, curve);
      } else {
        pubInfo = extractPublicKey(rawPub, curve);
      }
      if (!curve) curve = CURVE_DEFS[pubInfo.curve];
    } catch (e) {
      pubError = e.message;
    }
  }

  let pub1Info = null;
  const rawPub1 = src.pub1 ?? src.P1;
  if (!isBlank(rawPub1)) {
    try {
      pub1Info = extractPublicKey(rawPub1, curve || CURVE_DEFS.sm2p256v1);
      if (!curve) curve = CURVE_DEFS[pub1Info.curve];
    } catch { /* validated if coop uses it */ }
  }

  let pub2Info = null;
  const rawPub2 = src.pub2 ?? src.P2;
  if (!isBlank(rawPub2)) {
    try {
      pub2Info = extractPublicKey(rawPub2, curve || CURVE_DEFS.sm2p256v1);
      if (!curve) curve = CURVE_DEFS[pub2Info.curve];
    } catch { /* validated if coop uses it */ }
  }

  const rawCipher = firstPresent(src.ciphertext, src.cipher, src.ct, src.c1);
  const hasCipher = rawCipher instanceof Uint8Array
    ? rawCipher.length > 0
    : !isBlank(rawCipher);

  const hasCoopSignals = !isBlank(src.s3Coop) || !isBlank(src.coopS3) || !isBlank(src.s3)
    || !isBlank(src.s2Coop) || !isBlank(src.coopS2) || !isBlank(src.d1);

  // Peek scalar magnitudes if curve is still auto so P-384 / P-521 signatures don't mis-default to P-256
  if (!curve) {
    if (hasCipher || hasCoopSignals) curve = CURVE_DEFS.sm2p256v1;
    else if (!isBlank(src.e1) || !isBlank(src.e2) || !isBlank(src.e)) curve = CURVE_DEFS.sm2p256v1;
    else {
      const rPeek = parseOptionalScalar(firstPresent(src.r1, src.r), "r1", numberFormat);
      const sPeek = parseOptionalScalar(firstPresent(src.s1, src.s), "s1", numberFormat);
      const maxRS = (rPeek ?? 0n) > (sPeek ?? 0n) ? (rPeek ?? 0n) : (sPeek ?? 0n);
      if (maxRS > CURVE_DEFS.p256.n) {
        curve = maxRS < CURVE_DEFS.p384.n ? CURVE_DEFS.p384 : CURVE_DEFS.p521;
      } else {
        curve = CURVE_DEFS.p256;
      }
    }
  }

  if (!pubInfo && pubError && /^Ambiguous public key/.test(pubError)) {
    try {
      pubInfo = Array.isArray(rawPub) && rawPub.length === 2
        ? extractPublicKey({ x: rawPub[0], y: rawPub[1] }, curve)
        : extractPublicKey(rawPub, curve);
      pubError = null;
    } catch (e2) {
      pubError = e2.message;
    }
  }

  // Parse signature 1 & 2 (merge single-sig aliases r, s, z, e, sig1, sig2)
  const parsedSig1 = !isBlank(src.sig1) ? parseSignatureTuple(src.sig1, curve, numberFormat)
    : !isBlank(src.sig) ? parseSignatureTuple(src.sig, curve, numberFormat) : null;
  const parsedSig2 = !isBlank(src.sig2) ? parseSignatureTuple(src.sig2, curve, numberFormat) : null;

  const r1 = parseOptionalScalar(firstPresent(src.r1, src.r, parsedSig1?.r), "r1", numberFormat);
  const s1 = parseOptionalScalar(firstPresent(src.s1, src.s, parsedSig1?.s), "s1", numberFormat);
  const explicitZ1Raw = firstPresent(src.z1, src.e1, src.z, src.e, parsedSig1?.z);
  const explicitZ1 = !isBlank(explicitZ1Raw);
  let z1 = parseOptionalScalar(explicitZ1Raw, "z1/e1", numberFormat);
  const r2 = parseOptionalScalar(firstPresent(src.r2, parsedSig2?.r), "r2", numberFormat);
  const s2 = parseOptionalScalar(firstPresent(src.s2, parsedSig2?.s), "s2", numberFormat);
  let z2 = parseOptionalScalar(firstPresent(src.z2, src.e2, parsedSig2?.z), "z2/e2", numberFormat);

  const m1Raw = firstPresent(src.m1, src.msg1, src.message1, parsedSig1?.msg);
  const m2Raw = firstPresent(src.m2, src.msg2, src.message2, parsedSig2?.msg);
  if (z1 === null && !isBlank(m1Raw)) {
    if (curve.scheme === "ecdsa") z1 = ecdsaHashMessageToInt(curve, m1Raw, src.hashAlg);
    else if (pubInfo) z1 = sm2HashMessageToInt(m1Raw, pubInfo, src.id1 ?? src.ida);
  }
  if (z2 === null && !isBlank(m2Raw)) {
    if (curve.scheme === "ecdsa") z2 = ecdsaHashMessageToInt(curve, m2Raw, src.hashAlg);
    else if (pubInfo) z2 = sm2HashMessageToInt(m2Raw, pubInfo, src.id2 ?? src.ida);
  }

  const aRaw = isCustomWeierstrass ? null : src.a;
  const bRaw = isCustomWeierstrass ? null : src.b;
  const hasA = !isBlank(aRaw);
  const hasB = !isBlank(bRaw);
  const aCoef = hasA ? parseFlexibleBigInt(aRaw, "a", numberFormat) : (hasB ? 1n : null);
  const bCoef = hasB ? parseFlexibleBigInt(bRaw, "b", numberFormat) : (hasA ? 0n : null);

  const k = parseOptionalScalar(src.k, "k", numberFormat);
  const d = parseOptionalScalar(firstPresent(src.d, src.privKey), "d", numberFormat);
  const d1 = parseOptionalScalar(src.d1, "d1", numberFormat);
  const k1Coop = parseOptionalScalar(src.k1, "k1", numberFormat);
  const k2Coop = parseOptionalScalar(src.k2, "k2", numberFormat);
  const k3Coop = parseOptionalScalar(src.k3, "k3", numberFormat);

  const s3Coop = parseOptionalScalar(firstPresent(src.s3Coop, src.coopS3, src.s3), "s3", numberFormat);
  const s2Coop = parseOptionalScalar(
    firstPresent(src.s2Coop, src.coopS2, s3Coop !== null ? src.s2 : null),
    "s2Coop",
    numberFormat,
  );

  const startK = parseOptionalScalar(src.startK, "startK", numberFormat) ?? 1n;
  const endK = parseOptionalScalar(src.endK, "endK", numberFormat);
  const maxSteps = !isBlank(src.maxSteps) ? Number(src.maxSteps) : 65536;
  const bsgsRequested = modeLower === "bsgs_weierstrass" || !isBlank(src.maxSteps) || !isBlank(src.bsgsBits) || isCustomWeierstrass;

  return {
    src,
    curve,
    numberFormat,
    isEdwards: false,
    edwards: null,
    pubInfo,
    pubError,
    pub1Info,
    pub2Info,
    r1,
    s1,
    z1,
    r2,
    s2,
    z2,
    m1Raw,
    explicitZ1,
    hasA,
    hasB,
    aCoef,
    bCoef,
    k,
    d,
    d1,
    k1Coop,
    k2Coop,
    k3Coop,
    s2Coop,
    s3Coop,
    rawCipher,
    hasCipher,
    cipherOrder: String(src.cipherOrder || src.order || "auto").toLowerCase(),
    c1Encoding: String(src.c1Encoding || "auto").toLowerCase(),
    coopFormula: String(src.coopFormula || "auto").toLowerCase(),
    startK,
    endK,
    maxSteps,
    bsgsRequested,
  };
}

function buildMissing(pairs) {
  const missing = [];
  for (const [label, present] of pairs) {
    if (!present) missing.push(label);
  }
  return missing;
}

export function recommendEccAttacks(input = {}) {
  const ctx = normalizeAuditContext(input);
  const { curve, pubInfo, pubError, r1, s1, z1, r2, s2, z2, hasA, hasB, k, d, d1, s2Coop, s3Coop, hasCipher } = ctx;
  const n = curve.n;
  const advisories = [];

  if (pubError) advisories.push(`Public key warning: ${pubError}`);
  else if (pubInfo) advisories.push(`Public key parsed (${pubInfo.sourceFormat}) on ${curve.id}.`);

  const isSm2 = curve.scheme === "sm2";
  const effectiveR2 = r2 ?? (!isSm2 ? r1 : null);

  if (r1 !== null && r2 !== null) {
    if (!isSm2) {
      if (mod(r1, n) === mod(r2, n)) {
        advisories.push("r1 == r2 detected: strong indicator of ECDSA nonce reuse (k1 = k2).");
      } else {
        advisories.push("r1 != r2 on ECDSA: identical nonce reuse is unlikely; check linear_k_d (k2 = a*k1 + b).");
      }
    } else if (z1 !== null && z2 !== null) {
      if (mod(r1 - z1, n) === mod(r2 - z2, n)) {
        advisories.push("SM2 invariant r1 - e1 ≡ r2 - e2 (mod n) holds: strong indicator of SM2 nonce reuse (k1 = k2).");
      } else {
        advisories.push("r1 - e1 != r2 - e2 (mod n) on SM2: nonces differ; check linear_k_d (k2 = a*k1 + b).");
      }
    }
  }

  let cipherParsed = null;
  if (hasCipher) {
    try {
      cipherParsed = parseSm2CipherContainer(ctx.rawCipher, { cipherOrder: ctx.cipherOrder, c1Encoding: ctx.c1Encoding });
      for (const w of cipherParsed.warnings) advisories.push(`Ciphertext: ${w}`);
    } catch (e) {
      advisories.push(`Ciphertext warning: ${e.message}`);
    }
  }

  const attacks = [];

  // 1. rrss_d
  {
    const missing = isSm2
      ? buildMissing([["r1", r1 !== null], ["s1", s1 !== null], ["r2", r2 !== null], ["s2", s2 !== null]])
      : buildMissing([["r1", r1 !== null], ["s1", s1 !== null], ["z1", z1 !== null], ["s2", s2 !== null], ["z2", z2 !== null]]);
    let readiness = "missing_param";
    let priority = ATTACK_META.rrss_d.basePriority;
    let reason;
    if (missing.length === 0) {
      if (!isSm2 && mod(r1, n) === mod(effectiveR2, n) && mod(z1, n) !== mod(z2, n)) {
        readiness = "high_hit";
        priority = 110;
        reason = "Two ECDSA signatures share r with distinct digests z1 != z2.";
      } else if (isSm2 && z1 !== null && z2 !== null && mod(r1 - z1, n) === mod(r2 - z2, n)) {
        readiness = "high_hit";
        priority = 110;
        reason = "SM2 signatures satisfy r1 - e1 ≡ r2 - e2 (mod n).";
      } else if (isSm2 && z1 === null && z2 === null) {
        readiness = "ready";
        priority = 92;
        reason = "Two SM2 (r, s) pairs provided; supply e1/e2 or pubkey for full EC verification.";
      } else {
        readiness = "ready";
        priority = 45;
        reason = "Two signatures present, though r values do not show direct nonce reuse.";
      }
    } else {
      reason = `Missing ${missing.join(", ")} for nonce reuse recovery.`;
    }
    attacks.push({ ...ATTACK_META.rrss_d, readiness, priority, reason, ...(missing.length ? { missingParams: missing } : {}) });
  }

  // 2. eess_d
  {
    if (!isSm2) {
      attacks.push({
        ...ATTACK_META.eess_d,
        readiness: "missing_param",
        priority: 10,
        reason: "r-omitted fixed-k recovery (eess_d) applies to SM2 (r1 - r2 ≡ e1 - e2); ECDSA requires r.",
        missingParams: ["curve=sm2p256v1"],
      });
    } else {
      const missing = buildMissing([["e1", z1 !== null], ["s1", s1 !== null], ["e2", z2 !== null], ["s2", s2 !== null]]);
      let readiness = "missing_param";
      let priority = ATTACK_META.eess_d.basePriority;
      let reason;
      if (missing.length === 0) {
        if (r1 === null && r2 === null) {
          readiness = "high_hit";
          priority = 108;
          reason = "SM2 digests (e1, e2) and (s1, s2) provided without r; r1 - r2 ≡ e1 - e2 eliminates r.";
        } else {
          readiness = "ready";
          priority = 86;
          reason = "SM2 (e1, s1, e2, s2) available for r-independent reuse equation.";
        }
      } else {
        reason = `Missing ${missing.join(", ")} for SM2 eess_d recovery.`;
      }
      attacks.push({ ...ATTACK_META.eess_d, readiness, priority, reason, ...(missing.length ? { missingParams: missing } : {}) });
    }
  }

  // 3. linear_k_d
  {
    const missing = buildMissing([
      ["r1", r1 !== null], ["s1", s1 !== null], ["z1/e1", z1 !== null],
      ["r2", r2 !== null], ["s2", s2 !== null], ["z2/e2", z2 !== null],
      ["a or b", hasA || hasB],
    ]);
    let readiness = "missing_param";
    let priority = ATTACK_META.linear_k_d.basePriority;
    let reason;
    if (missing.length === 0) {
      readiness = "high_hit";
      priority = 104;
      reason = `Affine nonce relation k2 = ${ctx.aCoef}*k1 + ${ctx.bCoef} (mod n) ready for ${curve.id}.`;
    } else {
      reason = `Missing ${missing.join(", ")} for affine nonce relation k2 = a*k1 + b.`;
    }
    attacks.push({ ...ATTACK_META.linear_k_d, readiness, priority, reason, ...(missing.length ? { missingParams: missing } : {}) });
  }

  // 4. rsk_d
  {
    const missing = isSm2
      ? buildMissing([["r1", r1 !== null], ["s1", s1 !== null], ["k", k !== null]])
      : buildMissing([["r1", r1 !== null], ["s1", s1 !== null], ["z1", z1 !== null], ["k", k !== null]]);
    const readiness = missing.length === 0 ? "high_hit" : "missing_param";
    const priority = missing.length === 0 ? 112 : 25;
    const reason = missing.length === 0
      ? `Known nonce k ready to solve private key d directly on ${curve.id}.`
      : `Missing ${missing.join(", ")} for known-k key recovery.`;
    attacks.push({ ...ATTACK_META.rsk_d, readiness, priority, reason, ...(missing.length ? { missingParams: missing } : {}) });
  }

  // 5. rsd_k
  {
    const missing = isSm2
      ? buildMissing([["r1", r1 !== null], ["s1", s1 !== null], ["d", d !== null]])
      : buildMissing([["r1", r1 !== null], ["s1", s1 !== null], ["z1", z1 !== null], ["d", d !== null]]);
    const readiness = missing.length === 0 ? "high_hit" : "missing_param";
    const priority = missing.length === 0 ? 105 : 20;
    const reason = missing.length === 0
      ? `Known private key d ready to recover signing nonce k on ${curve.id}.`
      : `Missing ${missing.join(", ")} for nonce recovery from private key d.`;
    attacks.push({ ...ATTACK_META.rsd_k, readiness, priority, reason, ...(missing.length ? { missingParams: missing } : {}) });
  }

  // 6. sm2_coop_attack
  {
    if (!isSm2) {
      attacks.push({
        ...ATTACK_META.sm2_coop_attack,
        readiness: "missing_param",
        priority: 5,
        reason: "SM2 collaborative signing attack only applies to curve sm2p256v1.",
        missingParams: ["curve=sm2p256v1"],
      });
    } else {
      const varAReady = r1 !== null && s2Coop !== null && s3Coop !== null;
      const varBReady = d1 !== null && (d !== null || k !== null || (ctx.k1Coop !== null && ctx.k2Coop !== null && ctx.k3Coop !== null) || (r1 !== null && s1 !== null && r2 !== null && s2 !== null));
      let readiness = "missing_param";
      let priority = 18;
      let reason = "Provide (r, s2Coop, s3Coop) for Variant A (k3=k2) or (d1 + k/d) for Variant B (rsd1_d2).";
      let missingParams = ["r1 + s2Coop + s3Coop OR d1 + k"];
      if (varAReady || varBReady) {
        readiness = "high_hit";
        priority = 102;
        reason = varAReady
          ? "SM2 collaborative Variant A (k3=k2) inputs (r, s2Coop, s3Coop) ready."
          : "SM2 collaborative Variant B (rsd1_d2) inputs ready to derive server share d2.";
        missingParams = [];
      }
      attacks.push({ ...ATTACK_META.sm2_coop_attack, readiness, priority, reason, ...(missingParams.length ? { missingParams } : {}) });
    }
  }

  // 7. sm2_cipher_inspect
  {
    if (!isSm2 && !hasCipher) {
      attacks.push({
        ...ATTACK_META.sm2_cipher_inspect,
        readiness: "missing_param",
        priority: 12,
        reason: "SM2 ciphertext inspection requires SM2 ciphertext and curve sm2p256v1.",
        missingParams: ["ciphertext"],
      });
    } else if (hasCipher) {
      attacks.push({
        ...ATTACK_META.sm2_cipher_inspect,
        readiness: "high_hit",
        priority: 94,
        reason: cipherParsed ? `SM2 ${cipherParsed.container} ciphertext detected (${cipherParsed.totalBytes} bytes).` : "SM2 ciphertext supplied for structural inspection.",
      });
    } else {
      attacks.push({
        ...ATTACK_META.sm2_cipher_inspect,
        readiness: "missing_param",
        priority: 15,
        reason: "Missing SM2 ciphertext for structural inspection.",
        missingParams: ["ciphertext"],
      });
    }
  }

  // 8. sm2_weak_k_brute
  {
    if (!isSm2) {
      attacks.push({
        ...ATTACK_META.sm2_weak_k_brute,
        readiness: "missing_param",
        priority: 5,
        reason: "SM2 weak-k encryption search applies only to curve sm2p256v1.",
        missingParams: ["curve=sm2p256v1", "ciphertext/c1"],
      });
    } else if (hasCipher) {
      const c1EqG = cipherParsed?.flaws?.includes("weak_c1_eq_G");
      const readiness = (c1EqG || ctx.endK !== null) ? "high_hit" : "ready";
      const priority = c1EqG ? 109 : 65;
      const reason = c1EqG
        ? "C1 == G detected (k=1): immediate hit expected in weak-k search."
        : "SM2 ciphertext/C1 ready for bounded incremental [k]G search.";
      attacks.push({ ...ATTACK_META.sm2_weak_k_brute, readiness, priority, reason });
    } else {
      attacks.push({
        ...ATTACK_META.sm2_weak_k_brute,
        readiness: "missing_param",
        priority: 10,
        reason: "Missing SM2 ciphertext or C1 point for weak-k search.",
        missingParams: ["ciphertext/c1"],
      });
    }
  }

  // 9. edwards_elgamal_bsgs
  {
    const ed = ctx.edwards;
    const missing = !ctx.isEdwards
      ? ["p", "d", "G", "P"]
      : buildMissing([["p", ed?.p !== null], ["d", ed?.d !== null], ["G", ed?.G !== null], ["P", ed?.P !== null]]);
    const readiness = ctx.isEdwards && missing.length === 0 ? "high_hit" : "missing_param";
    const priority = readiness === "high_hit" ? 115 : 8;
    const reason = readiness === "high_hit"
      ? `Twisted Edwards (p=${ed.p}, a=${ed.a}, d=${ed.d}) ready for BSGS private key recovery${ed.C1 && ed.C2.length ? ` + ${ed.C2.length} ElGamal point decryption(s)` : ""}.`
      : `Missing ${missing.join(", ")} for Twisted Edwards BSGS / ElGamal attack.`;
    attacks.push({ ...ATTACK_META.edwards_elgamal_bsgs, readiness, priority, reason, ...(missing.length ? { missingParams: missing } : {}) });
  }

  // 10. bsgs_weierstrass
  {
    const hasTarget = !ctx.isEdwards && (r1 !== null || pubInfo !== null || hasCipher);
    const readiness = hasTarget ? (ctx.bsgsRequested ? "high_hit" : "ready") : "missing_param";
    const priority = readiness === "high_hit" ? 98 : hasTarget ? 55 : 10;
    const reason = hasTarget
      ? `Weierstrass BSGS ready on ${curve.id} (up to 2^32 range by default) for small nonce k or small private key d.`
      : "Requires target signature r1, public key point, or SM2 C1 on a Weierstrass curve.";
    attacks.push({ ...ATTACK_META.bsgs_weierstrass, readiness, priority, reason, ...(hasTarget ? [] : { missingParams: ["r1 or pubkey or C1"] }) });
  }

  const rank = { high_hit: 3, ready: 2, missing_param: 1 };
  attacks.sort((a, b) => (rank[b.readiness] - rank[a.readiness]) || (b.priority - a.priority));

  return {
    curve: curve.id,
    advisories,
    attacks,
  };
}

// ============================================================
// 7. 8 类攻击核心实现
// ============================================================
function verifyScalarRange(v, min, max, label) {
  if (v === null || v === undefined) return `${label} is missing`;
  if (v < min || v > max) return `${label} out of valid range [${min}, ${max}]`;
  return null;
}

function checkPubkeyMatch(curve, d, pubInfo) {
  if (!pubInfo) return { checked: false, matched: false, derivedPub: null };
  const derived = ecMulAffine(curve, d);
  if (!derived) return { checked: true, matched: false, derivedPub: null };
  const matched = derived[0] === pubInfo.x && derived[1] === pubInfo.y;
  return { checked: true, matched, derivedPub: derived };
}

function runRrssD(ctx) {
  const { curve, pubInfo, r1, s1, z1, r2, s2, z2 } = ctx;
  const n = curve.n;
  const isSm2 = curve.scheme === "sm2";

  if (!isSm2) {
    const rEff2 = r2 ?? r1;
    if (r1 === null || s1 === null || z1 === null || s2 === null || z2 === null) {
      return { status: "not_applicable", reason: "Requires (r1, s1, z1, s2, z2) for ECDSA nonce reuse." };
    }
    const err = verifyScalarRange(r1, 1n, n - 1n, "r1")
      || verifyScalarRange(rEff2, 1n, n - 1n, "r2")
      || verifyScalarRange(s1, 1n, n - 1n, "s1")
      || verifyScalarRange(s2, 1n, n - 1n, "s2");
    if (err) return { status: "not_applicable", reason: err };
    if (mod(r1, n) !== mod(rEff2, n)) {
      return { status: "not_applicable", reason: "r1 != r2 (mod n): signatures do not share the same k." };
    }

    const signPairs = [
      [s1, s2, "+s1,+s2"],
      [s1, mod(-s2, n), "+s1,-s2"],
      [mod(-s1, n), s2, "-s1,+s2"],
      [mod(-s1, n), mod(-s2, n), "-s1,-s2"],
    ];

    const candidates = [];
    for (const [S1, S2, tag] of signPairs) {
      const den = mod(S1 - S2, n);
      if (den === 0n) continue;
      const k = mod(mod(z1 - z2, n) * modInverse(den, n), n);
      if (k < 1n || k >= n) continue;
      const d = mod(mod(S1 * k - z1, n) * modInverse(r1, n), n);
      if (d < 1n || d >= n) continue;
      const R = ecMulAffine(curve, k);
      if (!R || mod(R[0], n) !== mod(r1, n)) continue;
      const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
      if (pubCheck.checked && !pubCheck.matched) continue;
      candidates.push({ k, d, tag, pubVerified: pubCheck.checked && pubCheck.matched });
    }

    if (!candidates.length) {
      return {
        status: "not_applicable",
        reason: mod(s1 - s2, n) === 0n && mod(z1 - z2, n) === 0n
          ? "Identical signatures and digests (s1=s2, z1=z2): degenerate system."
          : "No candidate (k, d) satisfied [k]G.x ≡ r (mod n) and optional public key verification.",
      };
    }
    const chosen = candidates[0];
    const flags = ["ec_point_verified"];
    if (chosen.pubVerified) flags.push("pubkey_verified");
    if (chosen.tag !== "+s1,+s2") flags.push("low_s_flipped");
    return {
      status: "verified_recovered",
      reason: `Recovered k and d via ECDSA nonce reuse (${chosen.tag}); [k]G.x ≡ r${chosen.pubVerified ? " and [d]G == P" : ""} verified.`,
      recovered: {
        d: padHex(chosen.d, curve.orderBytes),
        k: padHex(chosen.k, curve.orderBytes),
        verified: true,
        flags,
      },
    };
  }

  // SM2 nonce reuse
  if (r1 === null || s1 === null || r2 === null || s2 === null) {
    return { status: "not_applicable", reason: "Requires (r1, s1, r2, s2) for SM2 nonce reuse." };
  }
  const err = verifyScalarRange(r1, 1n, n - 1n, "r1")
    || verifyScalarRange(r2, 1n, n - 1n, "r2")
    || verifyScalarRange(s1, 1n, n - 1n, "s1")
    || verifyScalarRange(s2, 1n, n - 1n, "s2");
  if (err) return { status: "not_applicable", reason: err };

  if (z1 !== null && z2 !== null && mod(r1 - z1, n) !== mod(r2 - z2, n)) {
    return { status: "not_applicable", reason: "SM2 invariant r1 - e1 ≡ r2 - e2 (mod n) failed; signatures do not share k." };
  }

  const den = mod(s1 - s2 + r1 - r2, n);
  if (den === 0n) {
    return { status: "not_applicable", reason: "Degenerate SM2 equation: s1 - s2 + r1 - r2 ≡ 0 (mod n)." };
  }
  const d = mod(mod(s2 - s1, n) * modInverse(den, n), n);
  if (d < 1n || d >= n - 1n) {
    return { status: "not_applicable", reason: "Recovered SM2 d outside valid [1, n-2] range." };
  }
  const k = mod(s1 * (1n + d) + r1 * d, n);
  if (k < 1n || k >= n || mod(r1 + k, n) === 0n || mod(r2 + k, n) === 0n) {
    return { status: "not_applicable", reason: "Recovered SM2 k violates signature validity bounds." };
  }

  const R = ecMulAffine(curve, k);
  if (!R) return { status: "not_applicable", reason: "[k]G is point at infinity." };
  let ecVerified = false;
  if (z1 !== null && z2 !== null) {
    if (mod(z1 + R[0], n) !== r1 || mod(z2 + R[0], n) !== r2) {
      return { status: "not_applicable", reason: "Recovered (k, d) failed SM2 check r_i ≡ e_i + [k]G.x (mod n)." };
    }
    ecVerified = true;
  }
  const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
  if (pubCheck.checked && !pubCheck.matched) {
    return { status: "not_applicable", reason: "Recovered SM2 d does not match supplied public key ([d]G != P)." };
  }

  const flags = [];
  if (ecVerified) flags.push("ec_point_verified");
  if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
  const verified = ecVerified || (pubCheck.checked && pubCheck.matched);
  return {
    status: verified ? "verified_recovered" : "heuristic_warn",
    reason: verified
      ? "Recovered SM2 d and k via nonce reuse and verified against curve equations."
      : "Recovered SM2 d and k algebraically; supply e1/e2 or pubkey for curve verification.",
    recovered: {
      d: padHex(d, curve.orderBytes),
      k: padHex(k, curve.orderBytes),
      verified,
      flags,
    },
  };
}

function runEessD(ctx) {
  const { curve, pubInfo, r1, s1, z1, r2, s2, z2 } = ctx;
  if (curve.scheme !== "sm2") {
    return { status: "not_applicable", reason: "r-omitted eess_d formula applies only to SM2." };
  }
  if (z1 === null || s1 === null || z2 === null || s2 === null) {
    return { status: "not_applicable", reason: "Requires SM2 (e1, s1, e2, s2)." };
  }
  const n = curve.n;
  const err = verifyScalarRange(s1, 1n, n - 1n, "s1") || verifyScalarRange(s2, 1n, n - 1n, "s2");
  if (err) return { status: "not_applicable", reason: err };

  if (r1 !== null && r2 !== null && mod(r1 - r2, n) !== mod(z1 - z2, n)) {
    return { status: "not_applicable", reason: "Supplied r1, r2 violate r1 - r2 ≡ e1 - e2 (mod n)." };
  }

  const den = mod(s1 - s2 + z1 - z2, n);
  if (den === 0n) {
    return { status: "not_applicable", reason: "Degenerate SM2 eess_d equation: s1 - s2 + e1 - e2 ≡ 0 (mod n)." };
  }
  const d = mod(mod(s2 - s1, n) * modInverse(den, n), n);
  if (d < 1n || d >= n - 1n) {
    return { status: "not_applicable", reason: "Recovered SM2 d outside [1, n-2]." };
  }

  let k = null;
  let ecVerified = false;
  if (r1 !== null || r2 !== null) {
    const rUse = r1 !== null ? r1 : mod(r2 - z2 + z1, n);
    k = mod(s1 * (1n + d) + rUse * d, n);
    if (k < 1n || k >= n) return { status: "not_applicable", reason: "Derived k outside [1, n-1]." };
    const R = ecMulAffine(curve, k);
    if (!R || mod(z1 + R[0], n) !== rUse) {
      return { status: "not_applicable", reason: "Derived (k, d) failed SM2 check r1 ≡ e1 + [k]G.x (mod n)." };
    }
    ecVerified = true;
  }

  const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
  if (pubCheck.checked && !pubCheck.matched) {
    return { status: "not_applicable", reason: "Recovered SM2 d does not match supplied public key ([d]G != P)." };
  }

  const verified = ecVerified || (pubCheck.checked && pubCheck.matched);
  const flags = ["r_omitted_sm2_eess"];
  if (ecVerified) flags.push("ec_point_verified");
  if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
  return {
    status: verified ? "verified_recovered" : "heuristic_warn",
    reason: verified
      ? "Recovered SM2 d directly from (e1, s1, e2, s2) and verified on curve."
      : "Recovered SM2 d algebraically from (e1, s1, e2, s2); supply pubkey or r1 to verify on curve.",
    recovered: {
      d: padHex(d, curve.orderBytes),
      ...(k !== null ? { k: padHex(k, curve.orderBytes) } : {}),
      verified,
      flags,
    },
  };
}

function runLinearKD(ctx) {
  const { curve, pubInfo, r1, s1, z1, r2, s2, z2, aCoef, bCoef } = ctx;
  if (r1 === null || s1 === null || z1 === null || r2 === null || s2 === null || z2 === null || aCoef === null || bCoef === null) {
    return { status: "not_applicable", reason: "Requires (r1, s1, z1/e1, r2, s2, z2/e2, a, b) for affine nonce relation k2 = a*k1 + b." };
  }
  const n = curve.n;
  const err = verifyScalarRange(r1, 1n, n - 1n, "r1")
    || verifyScalarRange(s1, 1n, n - 1n, "s1")
    || verifyScalarRange(r2, 1n, n - 1n, "r2")
    || verifyScalarRange(s2, 1n, n - 1n, "s2");
  if (err) return { status: "not_applicable", reason: err };

  const a = mod(aCoef, n);
  const b = mod(bCoef, n);

  if (curve.scheme === "ecdsa") {
    const signPairs = [
      [s1, s2, "+s1,+s2"],
      [s1, mod(-s2, n), "+s1,-s2"],
      [mod(-s1, n), s2, "-s1,+s2"],
      [mod(-s1, n), mod(-s2, n), "-s1,-s2"],
    ];
    for (const [S1, S2, tag] of signPairs) {
      const den = mod(S1 * r2 - a * S2 * r1, n);
      if (den === 0n) continue;
      const num = mod(a * S2 * z1 - S1 * z2 + b * S1 * S2, n);
      const d = mod(num * modInverse(den, n), n);
      if (d < 1n || d >= n) continue;
      const k1 = mod(mod(z1 + r1 * d, n) * modInverse(S1, n), n);
      const k2 = mod(a * k1 + b, n);
      if (k1 < 1n || k1 >= n || k2 < 1n || k2 >= n) continue;
      const R1 = ecMulAffine(curve, k1);
      const R2 = ecMulAffine(curve, k2);
      if (!R1 || !R2 || mod(R1[0], n) !== mod(r1, n) || mod(R2[0], n) !== mod(r2, n)) continue;
      const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
      if (pubCheck.checked && !pubCheck.matched) continue;
      const flags = ["ec_point_verified", "affine_k_verified"];
      if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
      if (tag !== "+s1,+s2") flags.push("low_s_flipped");
      return {
        status: "verified_recovered",
        reason: `Recovered d, k1, k2 via ECDSA affine nonce relation (${tag}); verified [k1]G, [k2]G${pubCheck.matched ? ", and [d]G == P" : ""}.`,
        recovered: {
          d: padHex(d, curve.orderBytes),
          k: padHex(k1, curve.orderBytes),
          verified: true,
          flags,
        },
      };
    }
    return { status: "not_applicable", reason: "No solution satisfied ECDSA affine nonce relation k2 = a*k1 + b and curve equations." };
  }

  // SM2 affine nonce relation
  const den = mod(a * (r1 + s1) - r2 - s2, n);
  if (den === 0n) {
    return { status: "not_applicable", reason: "Degenerate SM2 affine nonce denominator a*(r1+s1) - r2 - s2 ≡ 0 (mod n)." };
  }
  const d = mod(mod(s2 - a * s1 - b, n) * modInverse(den, n), n);
  if (d < 1n || d >= n - 1n) {
    return { status: "not_applicable", reason: "Recovered SM2 d outside valid [1, n-2]." };
  }
  const k1 = mod(s1 * (1n + d) + r1 * d, n);
  const k2 = mod(a * k1 + b, n);
  if (k1 < 1n || k1 >= n || k2 < 1n || k2 >= n || mod(r1 + k1, n) === 0n || mod(r2 + k2, n) === 0n) {
    return { status: "not_applicable", reason: "Recovered SM2 nonces outside valid signature bounds." };
  }
  const R1 = ecMulAffine(curve, k1);
  const R2 = ecMulAffine(curve, k2);
  if (!R1 || !R2 || mod(z1 + R1[0], n) !== r1 || mod(z2 + R2[0], n) !== r2) {
    return { status: "not_applicable", reason: "Recovered SM2 (d, k1, k2) failed r_i ≡ e_i + [k_i]G.x (mod n)." };
  }
  const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
  if (pubCheck.checked && !pubCheck.matched) {
    return { status: "not_applicable", reason: "Recovered SM2 d does not match supplied public key ([d]G != P)." };
  }
  const flags = ["ec_point_verified", "affine_k_verified"];
  if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
  return {
    status: "verified_recovered",
    reason: `Recovered SM2 d, k1, k2 via affine nonce relation k2 = a*k1 + b; verified [k1]G, [k2]G${pubCheck.matched ? ", and [d]G == P" : ""}.`,
    recovered: {
      d: padHex(d, curve.orderBytes),
      k: padHex(k1, curve.orderBytes),
      verified: true,
      flags,
    },
  };
}

function runRskD(ctx) {
  const { curve, pubInfo, r1, s1, z1, k } = ctx;
  const n = curve.n;
  const isSm2 = curve.scheme === "sm2";
  if (r1 === null || s1 === null || k === null || (!isSm2 && z1 === null)) {
    return { status: "not_applicable", reason: isSm2 ? "Requires (r1, s1, k) for SM2 known-k recovery." : "Requires (r1, s1, z1, k) for ECDSA known-k recovery." };
  }
  const err = verifyScalarRange(r1, 1n, n - 1n, "r")
    || verifyScalarRange(s1, 1n, n - 1n, "s")
    || verifyScalarRange(k, 1n, n - 1n, "k");
  if (err) return { status: "not_applicable", reason: err };

  const R = ecMulAffine(curve, k);
  if (!R) return { status: "not_applicable", reason: "[k]G is point at infinity." };

  if (!isSm2) {
    if (mod(R[0], n) !== mod(r1, n)) {
      return { status: "not_applicable", reason: "Supplied k does not satisfy [k]G.x ≡ r (mod n)." };
    }
    const rInv = modInverse(r1, n);
    for (const [S, tag] of [[s1, "+s"], [mod(-s1, n), "-s"]]) {
      const d = mod(mod(S * k - z1, n) * rInv, n);
      if (d < 1n || d >= n) continue;
      const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
      if (pubCheck.checked && !pubCheck.matched) continue;
      const flags = ["ec_point_verified"];
      if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
      if (tag === "-s") flags.push("low_s_flipped");
      return {
        status: "verified_recovered",
        reason: `Recovered private key d from known k (${tag}); verified [k]G.x ≡ r${pubCheck.matched ? " and [d]G == P" : ""}.`,
        recovered: {
          d: padHex(d, curve.orderBytes),
          k: padHex(k, curve.orderBytes),
          verified: true,
          flags,
        },
      };
    }
    return { status: "not_applicable", reason: "Recovered d failed public key verification ([d]G != P)." };
  }

  // SM2 known k
  if (mod(r1 + k, n) === 0n) return { status: "not_applicable", reason: "r + k ≡ 0 (mod n) violates SM2 signature rule." };
  const den = mod(s1 + r1, n);
  if (den === 0n) return { status: "not_applicable", reason: "s + r ≡ 0 (mod n): degenerate equation." };
  const d = mod(mod(k - s1, n) * modInverse(den, n), n);
  if (d < 1n || d >= n - 1n) return { status: "not_applicable", reason: "Recovered SM2 d outside [1, n-2]." };

  let ecVerified = false;
  if (z1 !== null) {
    if (mod(z1 + R[0], n) !== r1) return { status: "not_applicable", reason: "Supplied k failed SM2 check r ≡ e + [k]G.x (mod n)." };
    ecVerified = true;
  }
  const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
  if (pubCheck.checked && !pubCheck.matched) {
    return { status: "not_applicable", reason: "Recovered SM2 d does not match supplied public key ([d]G != P)." };
  }
  const verified = ecVerified || (pubCheck.checked && pubCheck.matched);
  const flags = [];
  if (ecVerified) flags.push("ec_point_verified");
  if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
  return {
    status: verified ? "verified_recovered" : "heuristic_warn",
    reason: verified
      ? "Recovered SM2 private key d from known k and verified on curve."
      : "Recovered SM2 private key d algebraically; supply e1 or pubkey for curve verification.",
    recovered: {
      d: padHex(d, curve.orderBytes),
      k: padHex(k, curve.orderBytes),
      verified,
      flags,
    },
  };
}

function runRsdK(ctx) {
  const { curve, pubInfo, r1, s1, z1, d } = ctx;
  const n = curve.n;
  const isSm2 = curve.scheme === "sm2";
  if (r1 === null || s1 === null || d === null || (!isSm2 && z1 === null)) {
    return { status: "not_applicable", reason: isSm2 ? "Requires (r1, s1, d) for SM2 k recovery." : "Requires (r1, s1, z1, d) for ECDSA k recovery." };
  }
  const err = verifyScalarRange(r1, 1n, n - 1n, "r")
    || verifyScalarRange(s1, 1n, n - 1n, "s")
    || verifyScalarRange(d, 1n, isSm2 ? n - 2n : n - 1n, "d");
  if (err) return { status: "not_applicable", reason: err };

  const pubCheck = checkPubkeyMatch(curve, d, pubInfo);
  if (pubCheck.checked && !pubCheck.matched) {
    return { status: "not_applicable", reason: "Supplied private key d does not match supplied public key ([d]G != P)." };
  }

  if (!isSm2) {
    const k = mod(mod(z1 + r1 * d, n) * modInverse(s1, n), n);
    if (k < 1n || k >= n) return { status: "not_applicable", reason: "Derived k outside [1, n-1]." };
    const R = ecMulAffine(curve, k);
    if (!R || mod(R[0], n) !== mod(r1, n)) {
      return { status: "not_applicable", reason: "Derived k failed [k]G.x ≡ r (mod n)." };
    }
    const flags = ["ec_point_verified"];
    if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
    return {
      status: "verified_recovered",
      reason: "Recovered ECDSA nonce k from private key d and verified [k]G.x ≡ r.",
      recovered: {
        d: padHex(d, curve.orderBytes),
        k: padHex(k, curve.orderBytes),
        verified: true,
        flags,
      },
    };
  }

  // SM2: k = s(1 + d) + r*d mod n
  const k = mod(s1 * (1n + d) + r1 * d, n);
  if (k < 1n || k >= n || mod(r1 + k, n) === 0n) {
    return { status: "not_applicable", reason: "Derived SM2 k violates signature validity bounds." };
  }
  let ecVerified = false;
  if (z1 !== null) {
    const R = ecMulAffine(curve, k);
    if (!R || mod(z1 + R[0], n) !== r1) {
      return { status: "not_applicable", reason: "Derived SM2 k failed r ≡ e + [k]G.x (mod n)." };
    }
    ecVerified = true;
  }
  const verified = ecVerified || (pubCheck.checked && pubCheck.matched);
  const flags = [];
  if (ecVerified) flags.push("ec_point_verified");
  if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
  return {
    status: verified ? "verified_recovered" : "heuristic_warn",
    reason: verified
      ? "Recovered SM2 nonce k from private key d and verified on curve."
      : "Recovered SM2 nonce k algebraically; supply e1 or pubkey for curve verification.",
    recovered: {
      d: padHex(d, curve.orderBytes),
      k: padHex(k, curve.orderBytes),
      verified,
      flags,
    },
  };
}

function runSm2CoopAttack(ctx, priorRecovered) {
  const { curve, pubInfo, pub1Info, pub2Info, r1, s1, z1, k, d, d1, k1Coop, k2Coop, k3Coop, s2Coop, s3Coop, coopFormula } = ctx;
  if (curve.scheme !== "sm2") {
    return { status: "not_applicable", reason: "SM2 collaborative signing attack applies only to sm2p256v1." };
  }
  const n = curve.n;
  const sm2 = curve;

  // Variant A: k3 = k2 with server responses s2 = d2^{-1} * k3, s3 = d2^{-1} * (r + k2)
  // => s3 - s2 ≡ d2^{-1} * r (mod n) => d2 = r * (s3 - s2)^{-1} mod n
  // Also checks alternative convention s2 = d2 * k3, s3 = d2 * (r + k2) if pubkey + d1 disambiguates.
  if (r1 !== null && s2Coop !== null && s3Coop !== null) {
    const err = verifyScalarRange(r1, 1n, n - 1n, "r")
      || verifyScalarRange(s2Coop, 1n, n - 1n, "s2Coop")
      || verifyScalarRange(s3Coop, 1n, n - 1n, "s3Coop");
    if (err) return { status: "not_applicable", reason: err };
    const diff = mod(s3Coop - s2Coop, n);
    if (diff === 0n) return { status: "not_applicable", reason: "s3 - s2 ≡ 0 (mod n): cannot invert." };

    const d2InvForm = mod(r1 * modInverse(diff, n), n);
    const d2MulForm = mod(diff * modInverse(r1, n), n);

    const candidates = [];
    // Primary standard form: s2 = d2^{-1} k3, s3 = d2^{-1}(r+k2), total d = d1*d2 - 1 (i.e. 1+d = d1*d2)
    // and also allow 1+d = (d1*d2)^{-1} if pubkey matches
    if (d1 !== null) {
      candidates.push({ d2: d2InvForm, d: mod(d1 * d2InvForm - 1n, n), form: "inv_server_mul_key" });
      candidates.push({ d2: d2InvForm, d: mod(modInverse(mod(d1 * d2InvForm, n), n) - 1n, n), form: "inv_server_inv_key" });
      candidates.push({ d2: d2MulForm, d: mod(modInverse(mod(d1 * d2MulForm, n), n) - 1n, n), form: "mul_server_inv_key" });
      candidates.push({ d2: d2MulForm, d: mod(d1 * d2MulForm - 1n, n), form: "mul_server_mul_key" });
    } else {
      candidates.push({ d2: d2InvForm, d: null, form: "inv_server" });
    }

    let chosen = null;
    if (pubInfo || pub1Info || pub2Info) {
      for (const c of candidates) {
        if (pub2Info) {
          const P2 = ecMulAffine(sm2, c.d2);
          if (!P2 || P2[0] !== pub2Info.x || P2[1] !== pub2Info.y) continue;
        }
        if (c.d !== null && pubInfo) {
          if (c.d < 1n || c.d >= n - 1n) continue;
          const P = ecMulAffine(sm2, c.d);
          if (!P || P[0] !== pubInfo.x || P[1] !== pubInfo.y) continue;
        }
        if (pubInfo && pub1Info && c.d === null) {
          // Verify P = [d2]P1 - G <=> [d2]P1 - P == G
          const lhs = ecToAffine(ecPointAdd(
            (() => {
              const pt = ecMulAffine(sm2, c.d2, pub1Info.x, pub1Info.y);
              return pt ? [pt[0], pt[1], 1n] : [0n, 1n, 0n];
            })(),
            [pubInfo.x, mod(sm2.p - pubInfo.y, sm2.p), 1n],
            sm2.a, sm2.p,
          ), sm2.p);
          if (!lhs || lhs[0] !== sm2.Gx || lhs[1] !== sm2.Gy) continue;
        }
        chosen = c;
        break;
      }
      if (!chosen) {
        return { status: "not_applicable", reason: "SM2 collaborative k3=k2 candidate failed public key verification." };
      }
    } else {
      chosen = candidates[0];
    }

    const verified = Boolean((pubInfo && chosen.d !== null) || pub2Info || (pubInfo && pub1Info));
    const flags = ["coop_k3_eq_k2", chosen.form];
    if (verified) flags.push("pubkey_verified");
    return {
      status: verified ? "verified_recovered" : "heuristic_warn",
      reason: `Recovered server share d2 via SM2 collaborative k3 = k2 (${chosen.form})${verified ? "; verified against public key" : ""}.`,
      recovered: {
        ...(chosen.d !== null ? { d: padHex(chosen.d, sm2.orderBytes) } : {}),
        d2: padHex(chosen.d2, sm2.orderBytes),
        verified,
        flags,
      },
    };
  }

  // Variant B: rsd1_d2 — client share d1 + total key d (directly known, recovered earlier, or derived from (r, s, k))
  if (d1 !== null) {
    const errD1 = verifyScalarRange(d1, 1n, n - 1n, "d1");
    if (errD1) return { status: "not_applicable", reason: errD1 };

    let totalD = d ?? (priorRecovered?.d ? BigInt("0x" + priorRecovered.d) : null);
    let effectiveK = k;
    let ecVerified = Boolean(priorRecovered?.verified);

    if (totalD === null && ctx.r2 !== null && ctx.s2 !== null) {
      const subReuse = ctx.r1 !== null ? runRrssD(ctx) : runEessD(ctx);
      if (subReuse.recovered?.d) {
        totalD = BigInt("0x" + subReuse.recovered.d);
        if (effectiveK === null && subReuse.recovered.k) effectiveK = BigInt("0x" + subReuse.recovered.k);
        ecVerified = Boolean(subReuse.recovered.verified);
      }
    }

    if (totalD === null && k1Coop !== null && k2Coop !== null && k3Coop !== null) {
      effectiveK = mod(k1Coop * k3Coop + k2Coop, n);
    }
    if (totalD === null && effectiveK === null && k1Coop !== null && r1 !== null && z1 !== null) {
      // Only treat k1 as total k if [k1]G.x + e == r mod n (provable zero-blinding case)
      const R1 = ecMulAffine(sm2, k1Coop);
      if (R1 && mod(z1 + R1[0], n) === r1) effectiveK = k1Coop;
    }

    if (totalD === null && r1 !== null && s1 !== null && effectiveK !== null) {
      const den = mod(r1 + s1, n);
      if (den === 0n) return { status: "not_applicable", reason: "r + s ≡ 0 (mod n): cannot solve total key d." };
      totalD = mod(mod(effectiveK - s1, n) * modInverse(den, n), n);
      if (z1 !== null) {
        const R = ecMulAffine(sm2, effectiveK);
        if (!R || mod(z1 + R[0], n) !== r1) {
          return { status: "not_applicable", reason: "Supplied k does not satisfy SM2 signature equation for Variant B." };
        }
        ecVerified = true;
      }
    }

    if (totalD === null) {
      return {
        status: "not_applicable",
        reason: "SM2 collaborative Variant B (rsd1_d2) requires total d, nonce k (or k1/k2/k3), or prior key recovery alongside d1.",
      };
    }
    if (totalD < 1n || totalD >= n - 1n) {
      return { status: "not_applicable", reason: "Total SM2 key d outside [1, n-2]." };
    }

    const pubCheck = checkPubkeyMatch(sm2, totalD, pubInfo);
    if (pubCheck.checked && !pubCheck.matched) {
      return { status: "not_applicable", reason: "Total SM2 key d does not match supplied public key ([d]G != P)." };
    }

    // Two standard key-splitting equations:
    //   mul_minus_1: d = d1*d2 - 1  (1 + d ≡ d1*d2)        => d2 = (1 + d) * d1^{-1} mod n
    //   inv_minus_1: 1 + d ≡ (d1*d2)^{-1}                  => d2 = ((1 + d) * d1)^{-1} mod n
    const onePlusD = mod(1n + totalD, n);
    const d2Mul = mod(onePlusD * modInverse(d1, n), n);
    const d2Inv = modInverse(mod(onePlusD * d1, n), n);

    let chosenD2 = d2Mul;
    let formulaTag = "coop_d_eq_d1d2_minus_1";
    if (coopFormula === "inv_minus_1") {
      chosenD2 = d2Inv;
      formulaTag = "coop_1_plus_d_eq_inv_d1d2";
    } else if (pub2Info) {
      const P2mul = ecMulAffine(sm2, d2Mul);
      const P2inv = ecMulAffine(sm2, d2Inv);
      if (P2inv && P2inv[0] === pub2Info.x && P2inv[1] === pub2Info.y) {
        chosenD2 = d2Inv;
        formulaTag = "coop_1_plus_d_eq_inv_d1d2";
      } else if (!P2mul || P2mul[0] !== pub2Info.x || P2mul[1] !== pub2Info.y) {
        return { status: "not_applicable", reason: "Recovered d2 does not match supplied server public key share P2." };
      }
    }

    const verified = ecVerified || (pubCheck.checked && pubCheck.matched) || Boolean(pub2Info);
    const flags = ["coop_rsd1_d2", formulaTag];
    if (ecVerified) flags.push("ec_point_verified");
    if (pubCheck.checked && pubCheck.matched) flags.push("pubkey_verified");
    return {
      status: verified ? "verified_recovered" : "heuristic_warn",
      reason: `Recovered server share d2 from total d and client share d1 (${formulaTag})${verified ? "; verified [d]G == P" : ""}.`,
      recovered: {
        d: padHex(totalD, sm2.orderBytes),
        d2: padHex(chosenD2, sm2.orderBytes),
        ...(effectiveK !== null ? { k: padHex(effectiveK, sm2.orderBytes) } : {}),
        verified,
        flags,
      },
    };
  }

  return {
    status: "not_applicable",
    reason: "Missing SM2 collaborative signing parameters (need r, s2Coop, s3Coop or d1 + k/d).",
  };
}

function runSm2CipherInspect(ctx) {
  if (!ctx.hasCipher) {
    return { status: "not_applicable", reason: "No SM2 ciphertext provided." };
  }
  let parsed;
  try {
    parsed = parseSm2CipherContainer(ctx.rawCipher, { cipherOrder: ctx.cipherOrder, c1Encoding: ctx.c1Encoding });
  } catch (e) {
    return {
      status: "heuristic_warn",
      reason: `Ciphertext parse error: ${e.message}`,
      recovered: { verified: false, flags: ["invalid_ciphertext_encoding"] },
    };
  }
  const hasFatal = parsed.flaws.some((f) => [
    "invalid_c1_point", "truncated_or_unknown_c1", "truncated_c3", "invalid_c3_length",
    "malformed_der_sm2cipher", "negative_c1_x", "negative_c1_y", "invalid_der_integer",
    "zero_c3", "trailing_der_bytes",
  ].includes(f));

  const flags = [
    `container_${parsed.container}`,
    `c1_${parsed.c1Form}`,
    ...(parsed.c1Valid ? ["c1_on_curve"] : []),
    ...parsed.flaws,
  ];
  const layoutSummary = parsed.orders.map((o) => `${o.order.toUpperCase()}(C3=${o.c3.length}B,C2=${o.c2.length}B)`).join(" | ");
  const warnText = parsed.warnings.length ? ` Warnings: ${parsed.warnings.join("; ")}` : "";
  return {
    status: "heuristic_warn",
    fatalFlaw: hasFatal,
    reason: `Container=${parsed.container}, C1=${parsed.c1Form} (${parsed.c1Valid ? "valid on sm2p256v1" : "INVALID"})${layoutSummary ? `, layouts=[${layoutSummary}]` : ""}.${warnText}`,
    recovered: {
      verified: false,
      flags,
    },
  };
}

function sm2MixAddG(Q, Gx, Gy, a, p) {
  if (Q[2] === 0n) return [Gx, Gy, 1n];
  const [X1, Y1, Z1] = Q;
  const Z1Z1 = mod(Z1 * Z1, p);
  const U1 = X1;
  const U2 = mod(Gx * Z1Z1, p);
  const S1 = Y1;
  const S2 = mod(Gy * Z1 * Z1Z1, p);
  if (U1 === U2) {
    if (S1 !== S2) return [0n, 1n, 0n];
    return ecPointDouble(Q, a, p);
  }
  const H = mod(U2 - U1, p);
  const I = mod(4n * H * H, p);
  const J = mod(H * I, p);
  const rr = mod(2n * (S2 - S1), p);
  const V = mod(U1 * I, p);
  const X3 = mod(rr * rr - J - 2n * V, p);
  const Y3 = mod(rr * (V - X3) - 2n * S1 * J, p);
  const Z3 = mod((mod((Z1 + 1n) * (Z1 + 1n), p) - Z1Z1 - 1n) * H, p);
  return [X3, Y3, Z3];
}

function runEdwardsElgamalBsgs(ctx, signal) {
  if (!ctx.isEdwards || !ctx.edwards) {
    return { status: "not_applicable", reason: "No Twisted Edwards curve parameters (p, d, G, P) provided." };
  }
  const { p, a, d, G, P, C1, C2 } = ctx.edwards;
  if (p === null || d === null || !G || !P) {
    return { status: "not_applicable", reason: "Twisted Edwards BSGS requires p, d, base point G, and public key point P." };
  }
  if (!edwardsOnCurve(p, a, d, G[0], G[1])) {
    return { status: "not_applicable", reason: `Base point G=(${G[0]}, ${G[1]}) is not on Twisted Edwards curve (${a}*x^2 + y^2 ≡ 1 + ${d}*x^2*y^2 mod ${p}).` };
  }
  if (!edwardsOnCurve(p, a, d, P[0], P[1])) {
    return { status: "not_applicable", reason: `Public key point P=(${P[0]}, ${P[1]}) is not on Twisted Edwards curve.` };
  }

  const bsgsRes = edwardsBsgs(p, a, d, G, P, {
    startK: ctx.startK,
    endK: ctx.endK,
    maxSteps: ctx.maxSteps || 65536,
    signal,
  });
  if (bsgsRes.cancelled) {
    return { status: "cancelled", reason: bsgsRes.reason, recovered: { verified: false, flags: ["cancelled"] } };
  }
  if (!bsgsRes.ok) {
    return { status: "not_found_in_budget", reason: bsgsRes.reason, recovered: { verified: false, flags: ["not_found_in_budget"] } };
  }

  const k = bsgsRes.k;
  const recovered = {
    k: padHex(k, Math.max(4, ctx.curve.orderBytes)),
    kDec: k.toString(10),
    verified: true,
    flags: ["edwards_bsgs_verified"],
  };

  let decryptNote = "";
  if (C1 && C2.length > 0) {
    if (!edwardsOnCurve(p, a, d, C1[0], C1[1])) {
      return {
        status: "heuristic_warn",
        reason: `Recovered k = ${k}, but C1 is not on Twisted Edwards curve.`,
        recovered: { ...recovered, flags: [...recovered.flags, "invalid_c1_point"] },
      };
    }
    const shared = edwardsScalarMul(p, a, d, k, C1);
    const negShared = edwardsNeg(p, shared);
    const decPoints = [];
    const xCoords = [];
    for (let i = 0; i < C2.length; i++) {
      const M = edwardsAdd(p, a, d, C2[i], negShared);
      decPoints.push([M[0].toString(10), M[1].toString(10)]);
      xCoords.push(Number(M[0] <= 9007199254740991n ? M[0] : M[0].toString(10)));
    }
    recovered.sharedSecret = [shared[0].toString(10), shared[1].toString(10)];
    recovered.points = decPoints;
    recovered.xCoords = xCoords;
    recovered.flags.push("edwards_elgamal_decrypted");
    decryptNote = `; decrypted ${decPoints.length} ElGamal point(s), xCoords=[${xCoords.join(", ")}]`;
  }

  return {
    status: "verified_recovered",
    reason: `Twisted Edwards BSGS recovered k = ${k} (${bsgsRes.babySteps} baby, ${bsgsRes.giantSteps} giant, ${bsgsRes.elapsedMs} ms, k*G == P verified)${decryptNote}.`,
    recovered,
  };
}

function runBsgsWeierstrass(ctx, opts = {}) {
  if (ctx.isEdwards) {
    return { status: "not_applicable", reason: "Input uses Twisted Edwards curve; use edwards_elgamal_bsgs." };
  }
  const { curve, pubInfo, r1, s1, z1, d, m1Raw, explicitZ1, hasCipher } = ctx;
  const signal = opts.signal;
  const maxSteps = Math.max(16, Math.min(131072, Math.floor(Number(opts.maxSteps || ctx.maxSteps || 65536))));

  let target = null;
  let targetKind = null;
  let sm2Parsed = null;

  if (r1 !== null) {
    if (curve.scheme === "sm2") {
      if (z1 === null) {
        return { status: "not_applicable", reason: "SM2 signature BSGS requires digest e1/z1 alongside r1 to derive [k]G.x = (r1 - e1) mod n." };
      }
      target = mod(r1 - z1, curve.n);
      targetKind = "sm2_sig_k";
    } else {
      target = mod(r1, curve.n);
      targetKind = "ecdsa_sig_k";
    }
  } else if (hasCipher && curve.scheme === "sm2") {
    try {
      sm2Parsed = parseSm2CipherContainer(ctx.rawCipher, { cipherOrder: ctx.cipherOrder, c1Encoding: ctx.c1Encoding });
    } catch (e) {
      return { status: "not_applicable", reason: `Invalid SM2 ciphertext/C1: ${e.message}` };
    }
    if (!sm2Parsed.c1Valid || !sm2Parsed.c1Point) {
      return { status: "not_applicable", reason: "SM2 ciphertext C1 is not a valid curve point." };
    }
    target = sm2Parsed.c1Point;
    targetKind = "sm2_c1_k";
  } else if (pubInfo) {
    target = [pubInfo.x, pubInfo.y];
    targetKind = "pubkey_d";
  } else {
    return { status: "not_applicable", reason: "Requires signature r1, public key point, or SM2 C1 for Weierstrass BSGS." };
  }

  const bsgsRes = weierstrassBsgs(curve, target, {
    startK: ctx.startK,
    endK: ctx.endK,
    maxSteps,
    signal,
  });
  if (bsgsRes.cancelled) {
    return { status: "cancelled", reason: bsgsRes.reason, recovered: { verified: false, flags: ["cancelled"] } };
  }
  if (!bsgsRes.ok) {
    return { status: "not_found_in_budget", reason: bsgsRes.reason, recovered: { verified: false, flags: ["not_found_in_budget"] } };
  }

  const scalar = bsgsRes.k;
  const n = curve.n;

  if (targetKind === "pubkey_d") {
    return {
      status: "verified_recovered",
      reason: `Weierstrass BSGS on ${curve.id} recovered private key d = ${scalar} (${bsgsRes.elapsedMs} ms, [d]G == P verified).`,
      recovered: {
        d: padHex(scalar, curve.orderBytes),
        dDec: scalar.toString(10),
        verified: true,
        flags: ["bsgs_verified", "pubkey_verified"],
      },
    };
  }

  if (targetKind === "sm2_c1_k") {
    const recovered = {
      k: padHex(scalar, curve.orderBytes),
      kDec: scalar.toString(10),
      verified: true,
      flags: ["bsgs_verified", "c1_point_verified"],
    };
    if (ctx.pubInfo && sm2Parsed.hasTail && sm2Parsed.orders.length) {
      const S = ecMulAffine(curve, scalar, ctx.pubInfo.x, ctx.pubInfo.y);
      if (S) {
        const z = concatBytes(bigToFixedBytes(S[0], 32), bigToFixedBytes(S[1], 32));
        for (const ord of sm2Parsed.orders) {
          if (ord.c2.length === 0) continue;
          const t = sm2Kdf(z, ord.c2.length * 8);
          if (!t.some(Boolean)) continue;
          const m = new Uint8Array(ord.c2.length);
          for (let i = 0; i < ord.c2.length; i++) m[i] = ord.c2[i] ^ t[i];
          const u = sm3Bytes(concatBytes(z.subarray(0, 32), m, z.subarray(32)));
          let eq = true;
          for (let i = 0; i < 32; i++) if (u[i] !== ord.c3[i]) { eq = false; break; }
          if (eq) {
            recovered.plaintextHex = bytesToHex(m);
            const utf8 = decodeUtf8Lossless(m);
            if (utf8.ok) recovered.plaintextUtf8 = utf8.text;
            recovered.flags.push("c3_verified", `layout_${ord.order}`);
            break;
          }
        }
      }
    }
    return {
      status: "verified_recovered",
      reason: `Weierstrass BSGS on ${curve.id} recovered SM2 encryption nonce k = ${scalar} (${bsgsRes.elapsedMs} ms, [k]G == C1 verified).`,
      recovered,
    };
  }

  // Signature nonce k recovered (ecdsa_sig_k or sm2_sig_k)
  const recovered = {
    k: padHex(scalar, curve.orderBytes),
    kDec: scalar.toString(10),
    verified: true,
    flags: ["bsgs_verified", "ec_point_verified"],
  };
  let extraNote = "";

  if (targetKind === "sm2_sig_k" && s1 !== null) {
    const den = mod(s1 + r1, n);
    if (den !== 0n) {
      const dRec = mod(mod(scalar - s1, n) * modInverse(den, n), n);
      if (dRec >= 1n && dRec < n - 1n) {
        const pubCheck = checkPubkeyMatch(curve, dRec, pubInfo);
        if (!pubCheck.checked || pubCheck.matched) {
          recovered.d = padHex(dRec, curve.orderBytes);
          if (pubCheck.matched) recovered.flags.push("pubkey_verified");
          extraNote = ` and SM2 private key d`;
        }
      }
    }
  } else if (targetKind === "ecdsa_sig_k" && s1 !== null) {
    const halfBits = Math.floor(curve.bits / 2);
    const tryCompactPrintable = (val) => {
      if (val <= 0n || val.toString(2).length > halfBits) return null;
      const bytes = bigToMinBytes(val);
      if (isPrintableAsciiBytes(bytes)) {
        return { bytes, hex: bytesToHex(bytes), text: String.fromCharCode(...bytes) };
      }
      const dec = decodeUtf8Lossless(bytes);
      if (dec.ok && !bytes.includes(0x00) && bytes.length >= 4) {
        return { bytes, hex: bytesToHex(bytes), text: dec.text };
      }
      return null;
    };

    if (d !== null) {
      // Known private key d -> recover message scalar z = (s*k - r*d) mod n
      let zRec = mod(s1 * scalar - r1 * d, n);
      let decoded = tryCompactPrintable(zRec);
      if (!decoded) {
        const zNeg = mod((-s1) * scalar - r1 * d, n);
        const decNeg = tryCompactPrintable(zNeg);
        if (decNeg) { zRec = zNeg; decoded = decNeg; }
      }
      recovered.d = padHex(d, curve.orderBytes);
      recovered.z = zRec.toString(16);
      if (decoded) {
        recovered.plaintextHex = decoded.hex;
        recovered.plaintextUtf8 = decoded.text;
        recovered.flags.push("ecdsa_z_recovered");
        extraNote = ` and recovered z = ${JSON.stringify(decoded.text)}`;
      } else {
        extraNote = ` and recovered z = 0x${recovered.z}`;
      }
    } else {
      // Check if raw m1 string was actually used as private key d (e.g. d = bytes_to_long(m1), z = secret)
      let specialHit = false;
      if (!explicitZ1 && !isBlank(m1Raw) && !pubInfo) {
        const m1Bytes = m1Raw instanceof Uint8Array ? m1Raw : new TextEncoder().encode(String(m1Raw));
        const m1Int = bytesToBig(m1Bytes);
        if (m1Int > 0n && m1Int < n) {
          for (const S of [s1, mod(-s1, n)]) {
            const zCand = mod(S * scalar - r1 * m1Int, n);
            const dec = tryCompactPrintable(zCand);
            if (dec) {
              recovered.d = padHex(m1Int, curve.orderBytes);
              recovered.z = zCand.toString(16);
              recovered.plaintextHex = dec.hex;
              recovered.plaintextUtf8 = dec.text;
              recovered.flags.push("ecdsa_msg_part_recovered");
              extraNote = ` and recovered second part ${JSON.stringify(dec.text)} (using d = int(m1))`;
              specialHit = true;
              break;
            }
          }
          if (!specialHit) {
            const rInv = modInverse(r1, n);
            for (const S of [s1, mod(-s1, n)]) {
              const dCand = mod(mod(S * scalar - m1Int, n) * rInv, n);
              const dec = tryCompactPrintable(dCand);
              if (dec) {
                recovered.d = padHex(dCand, curve.orderBytes);
                recovered.plaintextHex = dec.hex;
                recovered.plaintextUtf8 = dec.text;
                recovered.flags.push("ecdsa_d_plaintext_recovered");
                extraNote = ` and recovered private key plaintext ${JSON.stringify(dec.text)} (using z = int(m1))`;
                specialHit = true;
                break;
              }
            }
          }
        }
      }
      if (!specialHit && z1 !== null) {
        const rInv = modInverse(r1, n);
        for (const [S, tag] of [[s1, "+s"], [mod(-s1, n), "-s"]]) {
          const dRec = mod(mod(S * scalar - z1, n) * rInv, n);
          if (dRec < 1n || dRec >= n) continue;
          const pubCheck = checkPubkeyMatch(curve, dRec, pubInfo);
          if (pubCheck.checked && !pubCheck.matched) continue;
          recovered.d = padHex(dRec, curve.orderBytes);
          if (pubCheck.matched) recovered.flags.push("pubkey_verified");
          if (tag === "-s") recovered.flags.push("low_s_flipped");
          extraNote = ` and derived private key d (${tag})`;
          break;
        }
      }
    }
  }

  return {
    status: "verified_recovered",
    reason: `Weierstrass BSGS on ${curve.id} recovered nonce k = ${scalar} (${bsgsRes.babySteps} baby, ${bsgsRes.giantSteps} giant, ${bsgsRes.elapsedMs} ms)${extraNote}.`,
    recovered,
  };
}

function runSm2WeakKBrute(ctx, maxKRange, signal) {
  if (ctx.curve.scheme !== "sm2") {
    return { status: "not_applicable", reason: "SM2 weak-k encryption search applies only to curve sm2p256v1." };
  }
  if (!ctx.hasCipher) {
    return { status: "not_applicable", reason: "No SM2 ciphertext or C1 point provided." };
  }
  let parsed;
  try {
    parsed = parseSm2CipherContainer(ctx.rawCipher, { cipherOrder: ctx.cipherOrder, c1Encoding: ctx.c1Encoding });
  } catch (e) {
    return { status: "not_applicable", reason: `Invalid ciphertext/C1: ${e.message}` };
  }
  if (!parsed.c1Valid || !parsed.c1Point) {
    return { status: "not_applicable", reason: "Ciphertext C1 is missing or not a valid point on sm2p256v1." };
  }

  const sm2 = CURVE_DEFS.sm2p256v1;
  const maxRangeCap = 4294967296;
  const rawMax = Math.floor(Number(maxKRange || 100000));
  const budget = Math.max(1, Math.min(maxRangeCap, Number.isFinite(rawMax) ? rawMax : 100000));
  const startK = ctx.startK;
  if (startK < 1n || startK >= sm2.n) {
    return { status: "not_applicable", reason: "startK must be in [1, n-1]." };
  }
  if (ctx.endK !== null && ctx.endK < startK) {
    return { status: "not_applicable", reason: "endK must be >= startK." };
  }

  let spanBig;
  if (ctx.endK !== null) {
    const req = ctx.endK - startK + 1n;
    if (budget === 100000 && req <= BigInt(maxRangeCap)) {
      spanBig = req;
    } else {
      spanBig = req < BigInt(budget) ? req : BigInt(budget);
    }
  } else {
    spanBig = BigInt(budget);
  }
  const [c1x, c1y] = parsed.c1Point;
  const { p, a, Gx, Gy } = sm2;

  let foundK = null;
  if (spanBig > 4096n) {
    const bsgsRes = weierstrassBsgs(sm2, parsed.c1Point, {
      startK,
      endK: startK + spanBig - 1n,
      maxSteps: Math.max(64, Math.min(65536, ctx.maxSteps || 65536)),
      signal,
    });
    if (bsgsRes.cancelled) {
      return {
        status: "cancelled",
        reason: `Weak-k BSGS search cancelled.`,
        recovered: { verified: false, flags: ["cancelled"] },
      };
    }
    if (bsgsRes.ok) foundK = bsgsRes.k;
  } else {
    const steps = Number(spanBig);
    let Q;
    if (startK === 1n) {
      Q = [Gx, Gy, 1n];
    } else {
      const startAffine = ecMulAffine(sm2, startK);
      Q = startAffine ? [startAffine[0], startAffine[1], 1n] : [0n, 1n, 0n];
    }

    for (let step = 0; step < steps; step++) {
      if ((step & 255) === 0 && signal?.aborted) {
        return {
          status: "cancelled",
          reason: `Weak-k brute force cancelled after ${step} step(s).`,
          recovered: { verified: false, flags: ["cancelled"] },
        };
      }
      if (Q[2] !== 0n) {
        const Z2 = mod(Q[2] * Q[2], p);
        if (mod(Q[0] - c1x * Z2, p) === 0n) {
          const Z3 = mod(Z2 * Q[2], p);
          if (mod(Q[1] - c1y * Z3, p) === 0n) {
            foundK = startK + BigInt(step);
            break;
          }
        }
      }
      if (step + 1 < steps) {
        Q = sm2MixAddG(Q, Gx, Gy, a, p);
      }
    }
  }

  if (foundK === null) {
    const reached = startK + spanBig - 1n;
    return {
      status: "not_found_in_budget",
      reason: `k not found in [${startK}, ${reached}] (budget=${spanBig}).`,
      recovered: { verified: false, flags: ["not_found_in_budget"] },
    };
  }

  // Exact scalar verification [k]G == C1
  const checkR = ecMulAffine(sm2, foundK);
  if (!checkR || checkR[0] !== c1x || checkR[1] !== c1y) {
    return { status: "not_found_in_budget", reason: "Internal point verification mismatch." };
  }

  const recovered = {
    k: padHex(foundK, sm2.orderBytes),
    verified: true,
    flags: ["c1_point_verified"],
  };

  if (ctx.pubInfo && parsed.hasTail && parsed.orders.length) {
    const S = ecMulAffine(sm2, foundK, ctx.pubInfo.x, ctx.pubInfo.y);
    if (!S) {
      return {
        status: "heuristic_warn",
        reason: `Recovered encryption nonce k = ${foundK}, but [k]P is point at infinity.`,
        recovered: { ...recovered, verified: false, flags: ["c1_point_verified", "k_pubkey_infinity"] },
      };
    }
    const z = concatBytes(bigToFixedBytes(S[0], 32), bigToFixedBytes(S[1], 32));
    let decrypted = null;
    for (const ord of parsed.orders) {
      if (ord.c2.length === 0) continue;
      const t = sm2Kdf(z, ord.c2.length * 8);
      if (!t.some(Boolean)) continue;
      const m = new Uint8Array(ord.c2.length);
      for (let i = 0; i < ord.c2.length; i++) m[i] = ord.c2[i] ^ t[i];
      const u = sm3Bytes(concatBytes(z.subarray(0, 32), m, z.subarray(32)));
      let eq = true;
      for (let i = 0; i < 32; i++) if (u[i] !== ord.c3[i]) { eq = false; break; }
      if (eq) {
        decrypted = { order: ord.order, bytes: m };
        break;
      }
    }
    if (decrypted) {
      recovered.plaintextHex = bytesToHex(decrypted.bytes);
      const utf8 = decodeUtf8Lossless(decrypted.bytes);
      if (utf8.ok) recovered.plaintextUtf8 = utf8.text;
      recovered.flags.push("c3_verified", `layout_${decrypted.order}`);
      return {
        status: "verified_recovered",
        reason: `Recovered weak encryption k = ${foundK} ([k]G == C1), decrypted ${decrypted.bytes.length}B (${decrypted.order.toUpperCase()}), and verified SM3 C3.`,
        recovered,
      };
    }
    return {
      status: "heuristic_warn",
      reason: `Recovered k = ${foundK} ([k]G == C1), but SM3 C3 verification failed with supplied public key.`,
      recovered: { ...recovered, verified: false, flags: ["c1_point_verified", "c3_mismatch"] },
    };
  }

  return {
    status: "verified_recovered",
    reason: `Recovered weak encryption nonce k = ${foundK} ([k]G == C1 verified)${parsed.hasTail ? "; supply pubkey to decrypt & verify C3" : " (C1-only input)"}.`,
    recovered,
  };
}

// ============================================================
// 8. 综合弱点审计入口（analyzeEccWeaknesses）
// ============================================================
export function analyzeEccWeaknesses(input = {}, opts = {}) {
  const ctx = normalizeAuditContext(input);
  if (ctx.pubError) {
    throw new Error(`Invalid public key: ${ctx.pubError}`);
  }

  const selected = Array.isArray(opts?.selectedAttacks) && opts.selectedAttacks.length
    ? opts.selectedAttacks.filter((id) => Object.hasOwn(ATTACK_META, id))
    : DEFAULT_EXEC_ORDER;
  if (Array.isArray(opts?.selectedAttacks) && opts.selectedAttacks.length && selected.length === 0) {
    throw new Error(`No valid attack IDs in selectedAttacks: ${opts.selectedAttacks.join(", ")}`);
  }

  const maxKRange = opts?.maxKRange ?? input?.maxKRange ?? 100000;
  const signal = opts?.signal;

  const diagnostics = [];
  const recovered = { flags: [] };
  let anyVerified = false;
  let anyHeuristicRecovered = false;
  let anyCancelled = false;
  let inspectHealthy = false;
  let inspectFatal = false;

  const mergeRecovered = (part) => {
    if (!part) return;
    if (part.d && !recovered.d) recovered.d = part.d;
    if (part.dDec && !recovered.dDec) recovered.dDec = part.dDec;
    if (part.d2 && !recovered.d2) recovered.d2 = part.d2;
    if (part.k && !recovered.k) recovered.k = part.k;
    if (part.kDec && !recovered.kDec) recovered.kDec = part.kDec;
    if (part.z && !recovered.z) recovered.z = part.z;
    if (part.sharedSecret && !recovered.sharedSecret) recovered.sharedSecret = part.sharedSecret;
    if (part.points && !recovered.points) recovered.points = part.points;
    if (part.xCoords && !recovered.xCoords) recovered.xCoords = part.xCoords;
    if (part.plaintextHex && !recovered.plaintextHex) recovered.plaintextHex = part.plaintextHex;
    if (part.plaintextUtf8 !== undefined && recovered.plaintextUtf8 === undefined) recovered.plaintextUtf8 = part.plaintextUtf8;
    if (part.verified !== undefined) {
      recovered.verified = Boolean(recovered.verified || part.verified);
    }
    if (Array.isArray(part.flags)) {
      for (const f of part.flags) if (!recovered.flags.includes(f)) recovered.flags.push(f);
    }
  };

  const explicitSelected = Array.isArray(opts?.selectedAttacks) && opts.selectedAttacks.length > 0;
  for (const attackId of selected) {
    const meta = ATTACK_META[attackId];
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const elapsed = () => Number(((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(3));

    if (signal?.aborted) {
      anyCancelled = true;
      if (!recovered.flags.includes("cancelled")) recovered.flags.push("cancelled");
      diagnostics.push({
        attackId,
        attackName: meta.nameEn,
        nameZh: meta.nameZh,
        nameEn: meta.nameEn,
        opId: meta.id === "rrss_d" && ctx.curve?.scheme !== "sm2" ? "ecdsaReuseK" : meta.opId,
        status: "cancelled",
        reason: "Aborted via AbortSignal.",
        elapsedMs: elapsed(),
      });
      continue;
    }

    // Skip redundant recovery once the same target scalar is already verified-recovered
    const dAlreadyVerified = Boolean(recovered.d && recovered.verified);
    const kAlreadyVerified = Boolean(recovered.k && recovered.verified);
    const d2AlreadyVerified = Boolean(recovered.d2 && recovered.verified);
    if (
      (["rsk_d", "rrss_d", "eess_d", "linear_k_d"].includes(attackId) && dAlreadyVerified)
      || (attackId === "rsd_k" && kAlreadyVerified && (ctx.d !== null || dAlreadyVerified))
      || (attackId === "sm2_coop_attack" && d2AlreadyVerified)
      || (attackId === "bsgs_weierstrass" && (kAlreadyVerified || dAlreadyVerified))
    ) {
      diagnostics.push({
        attackId,
        attackName: meta.nameEn,
        nameZh: meta.nameZh,
        nameEn: meta.nameEn,
        opId: meta.id === "rrss_d" && ctx.curve?.scheme !== "sm2" ? "ecdsaReuseK" : meta.opId,
        status: "skipped_recovered",
        reason: "Skipped because target secret was already recovered and verified.",
        elapsedMs: elapsed(),
      });
      continue;
    }

    let outcome;
    if (attackId === "edwards_elgamal_bsgs") outcome = runEdwardsElgamalBsgs(ctx, signal);
    else if (attackId === "rrss_d") outcome = runRrssD(ctx);
    else if (attackId === "eess_d") outcome = runEessD(ctx);
    else if (attackId === "linear_k_d") outcome = runLinearKD(ctx);
    else if (attackId === "rsk_d") outcome = runRskD(ctx);
    else if (attackId === "rsd_k") outcome = runRsdK(ctx);
    else if (attackId === "sm2_coop_attack") outcome = runSm2CoopAttack(ctx, recovered);
    else if (attackId === "sm2_cipher_inspect") outcome = runSm2CipherInspect(ctx);
    else if (attackId === "sm2_weak_k_brute") outcome = runSm2WeakKBrute(ctx, maxKRange, signal);
    else if (attackId === "bsgs_weierstrass") {
      if (!explicitSelected && !ctx.bsgsRequested) {
        outcome = { status: "not_applicable", reason: "BSGS not auto-triggered without bsgs_weierstrass mode or explicit maxSteps/custom curve." };
      } else {
        outcome = runBsgsWeierstrass(ctx, { maxSteps: opts?.maxSteps ?? ctx.maxSteps, signal });
      }
    }

    diagnostics.push({
      attackId,
      attackName: meta.nameEn,
      nameZh: meta.nameZh,
      nameEn: meta.nameEn,
      opId: meta.id === "rrss_d" && ctx.curve?.scheme !== "sm2" ? "ecdsaReuseK" : meta.opId,
      status: outcome.status,
      reason: outcome.reason,
      elapsedMs: elapsed(),
    });

    if (outcome.status === "cancelled") {
      anyCancelled = true;
      mergeRecovered(outcome.recovered);
    } else if (outcome.status === "verified_recovered") {
      anyVerified = true;
      mergeRecovered(outcome.recovered);
    } else if (outcome.status === "heuristic_warn") {
      if (attackId === "sm2_cipher_inspect") {
        if (outcome.fatalFlaw) inspectFatal = true;
        else inspectHealthy = true;
      } else if (outcome.recovered?.d || outcome.recovered?.d2 || outcome.recovered?.k) {
        anyHeuristicRecovered = true;
      }
      mergeRecovered(outcome.recovered);
    }
  }

  if (recovered.verified === undefined) {
    recovered.verified = anyVerified;
  }

  const ok = !anyCancelled && (anyVerified || anyHeuristicRecovered || (inspectHealthy && !inspectFatal));
  const summaryParts = [`curve=${ctx.curve.id}`];
  if (recovered.d) summaryParts.push(`recovered d=${recovered.d}`);
  if (recovered.d2) summaryParts.push(`recovered d2=${recovered.d2}`);
  if (recovered.k) summaryParts.push(`recovered k=${recovered.kDec ? `${recovered.kDec} (0x${recovered.k})` : recovered.k}`);
  if (recovered.xCoords?.length) summaryParts.push(`xCoords=[${recovered.xCoords.join(", ")}]`);
  if (recovered.plaintextUtf8 !== undefined) summaryParts.push(`plaintext=${JSON.stringify(recovered.plaintextUtf8)}`);
  else if (recovered.plaintextHex) summaryParts.push(`plaintextHex=${recovered.plaintextHex}`);
  if (!recovered.d && !recovered.d2 && !recovered.k && !recovered.plaintextHex) {
    const activeDiag = diagnostics.find((x) => x.status !== "not_applicable") || diagnostics[0];
    summaryParts.push(activeDiag ? `${activeDiag.attackId}:${activeDiag.status}` : "no applicable vectors");
  }

  return {
    ok,
    curve: ctx.curve.id,
    summary: summaryParts.join(" | "),
    diagnostics,
    recovered,
  };
}

// ============================================================
// 9. 注册规范 op（eccWeaknessAudit）
// ============================================================
const MODE_OPTIONS = [
  { value: "auto", label: "自动诊断与全部适用攻击", labelKey: "op.eccWeaknessAudit.mode.auto" },
  { value: "recommend", label: "仅生成攻击推荐", labelKey: "op.eccWeaknessAudit.mode.recommend" },
  { value: "rrss_d", label: "Nonce 复用 (rrss_d)", labelKey: "op.eccWeaknessAudit.mode.rrss_d" },
  { value: "linear_k_d", label: "仿射关联 Nonce (linear_k_d)", labelKey: "op.eccWeaknessAudit.mode.linear_k_d" },
  { value: "eess_d", label: "SM2 无 r 复用 k (eess_d)", labelKey: "op.eccWeaknessAudit.mode.eess_d" },
  { value: "rsk_d", label: "已知 k 求私钥 d (rsk_d)", labelKey: "op.eccWeaknessAudit.mode.rsk_d" },
  { value: "rsd_k", label: "已知私钥 d 求 k (rsd_k)", labelKey: "op.eccWeaknessAudit.mode.rsd_k" },
  { value: "sm2_coop_attack", label: "SM2 两方协同签名攻击", labelKey: "op.eccWeaknessAudit.mode.sm2_coop_attack" },
  { value: "sm2_weak_k_brute", label: "SM2 弱加密 k 搜索 (BSGS 加速)", labelKey: "op.eccWeaknessAudit.mode.sm2_weak_k_brute" },
  { value: "sm2_cipher_inspect", label: "SM2 密文结构诊断", labelKey: "op.eccWeaknessAudit.mode.sm2_cipher_inspect" },
  { value: "bsgs_weierstrass", label: "Weierstrass BSGS 小私钥/小 Nonce (bsgs_weierstrass)" },
  { value: "edwards_elgamal_bsgs", label: "Twisted Edwards BSGS 与 ElGamal 解密 (edwards_elgamal_bsgs)" },
];

const CURVE_SELECT_OPTIONS = [
  { value: "auto", label: "自动识别（由公钥/参数推断）", labelKey: "op.eccWeaknessAudit.curve.auto" },
  { value: "sm2p256v1", label: "SM2 (sm2p256v1)", labelKey: "op.eccWeaknessAudit.curve.sm2p256v1" },
  { value: "p224", label: "NIST P-224 (secp224r1)", labelKey: "op.eccWeaknessAudit.curve.p224" },
  { value: "p256", label: "NIST P-256 (secp256r1)", labelKey: "op.eccWeaknessAudit.curve.p256" },
  { value: "p384", label: "NIST P-384 (secp384r1)", labelKey: "op.eccWeaknessAudit.curve.p384" },
  { value: "p521", label: "NIST P-521 (secp521r1)", labelKey: "op.eccWeaknessAudit.curve.p521" },
  { value: "secp256k1", label: "secp256k1", labelKey: "op.eccWeaknessAudit.curve.secp256k1" },
];

function formatAuditReport(res, rec) {
  const lines = [
    "=== ECC / SM2 密码弱点审计报告 ===",
    `曲线 (Curve) : ${res.curve}`,
    `状态 (OK)    : ${res.ok ? "✓ PASS / 命中" : "✗ 未恢复或存在异常"}`,
    `摘要         : ${res.summary}`,
    "",
  ];
  if (rec?.advisories?.length) {
    lines.push("[参数线索与建议]");
    for (const a of rec.advisories) lines.push(`  - ${a}`);
    lines.push("");
  }
  if (res.recovered && (res.recovered.d || res.recovered.d2 || res.recovered.k || res.recovered.plaintextHex || res.recovered.xCoords?.length)) {
    lines.push("[恢复结果]");
    if (res.recovered.d) lines.push(`  私钥 d         = ${res.recovered.d}${res.recovered.dDec ? ` (dec: ${res.recovered.dDec})` : ""}`);
    if (res.recovered.d2) lines.push(`  服务端份额 d2  = ${res.recovered.d2}`);
    if (res.recovered.k) lines.push(`  随机数 k       = ${res.recovered.k}${res.recovered.kDec ? ` (dec: ${res.recovered.kDec})` : ""}`);
    if (res.recovered.z) lines.push(`  摘要/消息 z    = 0x${res.recovered.z}`);
    if (res.recovered.sharedSecret) lines.push(`  共享点 k*C1    = (${res.recovered.sharedSecret[0]}, ${res.recovered.sharedSecret[1]})`);
    if (res.recovered.xCoords?.length) lines.push(`  解密点 x 坐标  = [${res.recovered.xCoords.join(", ")}]`);
    if (res.recovered.points?.length) lines.push(`  解密点坐标     = ${res.recovered.points.map((pt) => `(${pt[0]}, ${pt[1]})`).join(", ")}`);
    if (res.recovered.plaintextHex) lines.push(`  明文 (Hex)     = ${res.recovered.plaintextHex}`);
    if (res.recovered.plaintextUtf8 !== undefined) lines.push(`  明文 (UTF-8)   = ${res.recovered.plaintextUtf8}`);
    lines.push(`  校验状态       = ${res.recovered.verified ? "已验证通过" : "启发式/未完整校验"}`);
    if (res.recovered.flags?.length) lines.push(`  标记           = ${res.recovered.flags.join(", ")}`);
    lines.push("");
  }
  lines.push("[分项诊断]");
  for (const diag of res.diagnostics) {
    lines.push(`  [${diag.status}] ${diag.attackId} (${diag.elapsedMs} ms) — ${diag.reason}`);
  }
  return lines.join("\n");
}

function formatRecommendReport(rec) {
  const lines = [
    "=== ECC / SM2 攻击推荐与参数完备度 ===",
    `曲线 (Curve) : ${rec.curve}`,
    "",
  ];
  if (rec.advisories.length) {
    lines.push("[实时线索]");
    for (const a of rec.advisories) lines.push(`  - ${a}`);
    lines.push("");
  }
  lines.push("[向量排序]");
  for (const a of rec.attacks) {
    const miss = a.missingParams?.length ? `（缺：${a.missingParams.join(", ")}）` : "";
    lines.push(`  [${a.readiness} · P${a.priority}] ${a.id} · ${a.nameZh}${miss} — ${a.reason}`);
  }
  return lines.join("\n");
}

function isNeutralDefaultParam(key, val) {
  if (isBlank(val)) return true;
  if (["mode", "curve", "numberFormat", "cipherOrder"].includes(key) && String(val).toLowerCase() === "auto") return true;
  if (key === "startK" && String(val).trim() === "1") return true;
  if (key === "maxKRange" && Number(val) === 100000) return true;
  if (key === "maxSteps" && Number(val) === 65536) return true;
  if (key === "outputFormat" && String(val) === "report") return true;
  return false;
}

function mergeJsonIntoParams(merged, json) {
  for (const [k, v] of Object.entries(json)) {
    if (isBlank(v)) continue;
    if (isNeutralDefaultParam(k, merged[k])) {
      merged[k] = v;
    } else if (String(merged[k]).trim() !== String(v).trim() && k !== "outputFormat") {
      throw new Error(`字段 ${k} 在主输入 JSON 与参数框中冲突`);
    }
  }
}

function eccWeaknessAuditRun(text, p = {}) {
  const params = { ...(p || {}) };
  const rawBytes = params.rawBytes instanceof Uint8Array ? params.rawBytes : null;
  const merged = { ...params };
  delete merged.rawBytes;
  delete merged.rawFileName;

  const trimmed = String(text ?? "").trim();
  if (rawBytes && rawBytes.length > 0) {
    const asText = decodeUtf8Lossless(rawBytes);
    if (asText.ok && asText.text.includes("-----BEGIN")) {
      if (isBlank(merged.pubkey)) merged.pubkey = asText.text;
    } else if (asText.ok && asText.text.trim().startsWith("{")) {
      let json;
      try { json = parseBigIntSafeJson(asText.text); }
      catch (e) { throw new Error(`主输入 JSON 解析失败：${e.message}`); }
      if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("输入 JSON 必须为对象");
      mergeJsonIntoParams(merged, json);
    } else if (["sm2_weak_k_brute", "sm2_cipher_inspect"].includes(merged.mode) && isBlank(merged.ciphertext)) {
      merged.ciphertext = rawBytes;
    } else if (isBlank(merged.pubkey) && isBlank(merged.ciphertext)) {
      try {
        extractPublicKey(rawBytes, merged.curve);
        merged.pubkey = rawBytes;
      } catch {
        merged.ciphertext = rawBytes;
      }
    } else if (isBlank(merged.ciphertext)) {
      merged.ciphertext = rawBytes;
    }
  } else if (trimmed) {
    if (trimmed.startsWith("{")) {
      let json;
      try { json = parseBigIntSafeJson(trimmed); }
      catch (e) { throw new Error(`主输入 JSON 解析失败：${e.message}`); }
      if (!json || typeof json !== "object" || Array.isArray(json)) {
        throw new Error("主输入 JSON 必须为键值对对象");
      }
      mergeJsonIntoParams(merged, json);
    } else if (trimmed.includes("-----BEGIN")) {
      if (isBlank(merged.pubkey)) merged.pubkey = trimmed;
    } else if (["sm2_weak_k_brute", "sm2_cipher_inspect"].includes(merged.mode) && isBlank(merged.ciphertext)) {
      merged.ciphertext = trimmed;
    } else if (isBlank(merged.ciphertext) && isBlank(merged.pubkey)) {
      try {
        extractPublicKey(trimmed, merged.curve);
        merged.pubkey = trimmed;
      } catch {
        merged.ciphertext = trimmed;
      }
    } else if (isBlank(merged.ciphertext)) {
      merged.ciphertext = trimmed;
    }
  }

  const mode = String(merged.mode || "auto");
  const outFmt = String(merged.outputFormat || "report");
  const rec = recommendEccAttacks(merged);

  if (mode === "recommend") {
    return outFmt === "json" ? JSON.stringify(rec, null, 2) : formatRecommendReport(rec);
  }

  const opts = {
    maxKRange: merged.maxKRange != null && String(merged.maxKRange).trim() !== "" ? Number(merged.maxKRange) : 100000,
    maxSteps: merged.maxSteps != null && String(merged.maxSteps).trim() !== "" ? Number(merged.maxSteps) : 65536,
    ...(mode !== "auto" ? { selectedAttacks: [mode] } : {}),
  };
  const res = analyzeEccWeaknesses(merged, opts);
  const textOut = outFmt === "json" ? JSON.stringify(res, null, 2) : formatAuditReport(res, rec);
  const hasSecretOut = Boolean(res.recovered?.d || res.recovered?.d2 || res.recovered?.k);
  return hasSecretOut ? { text: textOut, sensitive: true } : textOut;
}

register({
  id: "eccWeaknessAudit",
  cat: "crypto",
  family: "smAttacks",
  familyLabel: "eccWeaknessAudit",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "recover" },
  actionModes: [
    { when: { mode: "recommend" }, actionKind: "analyze", verbs: { run: "analyze" } },
    { when: { mode: "sm2_cipher_inspect" }, actionKind: "analyze", verbs: { run: "inspect" } },
  ],
  tags: ["domain:cryptography", "purpose:analysis", "math:number-theory"],
  io: "none",
  autoRun: false,
  name: "ECC / SM2 弱点审计与攻击恢复",
  desc: "针对 SM2、NIST P-224/P-256/P-384/P-521、secp256k1、自定义 Weierstrass 与 Twisted Edwards 曲线的签名与加密弱点统一审计：支持公钥提取（Hex/Base64/PEM SPKI/X.509）、实时推荐、nonce 复用（rrss_d/eess_d）、仿射 nonce（linear_k_d）、已知 k/d 互推（rsk_d/rsd_k）、SM2 协同签名攻击（k3=k2/rsd1_d2）、BSGS 离散对数求解（bsgs_weierstrass/edwards_elgamal_bsgs）、弱加密 k 加速搜索及密文结构诊断。",
  params: [
    { key: "mode", label: "审计模式", labelKey: "op.eccWeaknessAudit.param.mode", type: "select", default: "auto", options: MODE_OPTIONS },
    { key: "curve", label: "椭圆曲线", labelKey: "op.eccWeaknessAudit.param.curve", type: "select", default: "auto", options: CURVE_SELECT_OPTIONS },
    { key: "numberFormat", label: "整数输入格式", labelKey: "op.eccWeaknessAudit.param.numberFormat", type: "select", default: "auto", options: [
      { value: "auto", label: "自动识别 (0x/Hex/十进制)", labelKey: "op.eccWeaknessAudit.numberFormat.auto" },
      { value: "hex", label: "十六进制 (Hex)", labelKey: "op.eccWeaknessAudit.numberFormat.hex" },
      { value: "dec", label: "十进制 (Decimal)", labelKey: "op.eccWeaknessAudit.numberFormat.dec" },
    ] },
    { acceptFile: "text", key: "pubkey", label: "公钥 / X.509 证书（可选，用于交叉校验与解密）", labelKey: "op.eccWeaknessAudit.param.pubkey", type: "textarea", rows: 2, default: "", placeholder: "02/03/04 hex、Base64、SPKI PEM 或 X.509 证书 PEM/DER" },
    { key: "r1", label: "签名1 r1（或公共 r）", labelKey: "op.eccWeaknessAudit.param.r1", type: "text", default: "", placeholder: "hex 或十进制" },
    { key: "s1", label: "签名1 s1", labelKey: "op.eccWeaknessAudit.param.s1", type: "text", default: "", placeholder: "hex 或十进制" },
    { key: "z1", label: "签名1 摘要 z1 / e1", labelKey: "op.eccWeaknessAudit.param.z1", type: "text", default: "", placeholder: "消息哈希整数或 SM3(ZA||M)" },
    { key: "r2", label: "签名2 r2", labelKey: "op.eccWeaknessAudit.param.r2", type: "text", default: "", placeholder: "SM2 或 affine 必填；ECDSA 可留空默认同 r1" },
    { key: "s2", label: "签名2 s2", labelKey: "op.eccWeaknessAudit.param.s2", type: "text", default: "", placeholder: "hex 或十进制" },
    { key: "z2", label: "签名2 摘要 z2 / e2", labelKey: "op.eccWeaknessAudit.param.z2", type: "text", default: "", placeholder: "消息哈希整数或 SM3(ZA||M)" },
    { key: "a", label: "仿射系数 a (k2 = a*k1 + b)", labelKey: "op.eccWeaknessAudit.param.a", type: "text", default: "", placeholder: "linear_k_d 系数 a" },
    { key: "b", label: "仿射偏移 b (k2 = a*k1 + b)", labelKey: "op.eccWeaknessAudit.param.b", type: "text", default: "", placeholder: "linear_k_d 偏移 b" },
    { sensitive: true, key: "k", label: "已知签名随机数 k（rsk_d / coop）", labelKey: "op.eccWeaknessAudit.param.k", type: "text", default: "", placeholder: "已知的临时随机数 k" },
    { sensitive: true, key: "d", label: "已知私钥 d（rsd_k / coop）", labelKey: "op.eccWeaknessAudit.param.d", type: "text", default: "", placeholder: "已知长期私钥 d" },
    { sensitive: true, key: "d1", label: "SM2 协同客户端份额 d1", labelKey: "op.eccWeaknessAudit.param.d1", type: "text", default: "", placeholder: "sm2_coop_attack 客户端密钥份额 d1" },
    { key: "s2Coop", label: "SM2 协同服务端 s2", labelKey: "op.eccWeaknessAudit.param.s2Coop", type: "text", default: "", placeholder: "s2 = d2^-1 * k3 mod n" },
    { key: "s3Coop", label: "SM2 协同服务端 s3", labelKey: "op.eccWeaknessAudit.param.s3Coop", type: "text", default: "", placeholder: "s3 = d2^-1 * (r + k2) mod n" },
    { key: "ciphertext", label: "SM2 密文或 C1 点（Hex/Base64/DER）", labelKey: "op.eccWeaknessAudit.param.ciphertext", type: "textarea", rows: 2, default: "", placeholder: "C1C3C2 / C1C2C3 / ASN.1 DER 或 C1 点" },
    { key: "cipherOrder", label: "SM2 密文分量顺序", labelKey: "op.eccWeaknessAudit.param.cipherOrder", type: "select", default: "auto", options: [
      { value: "auto", label: "自动探测 (C1C3C2 / C1C2C3)", labelKey: "op.eccWeaknessAudit.cipherOrder.auto" },
      { value: "c1c3c2", label: "C1||C3||C2 (GB/T 32918.4)", labelKey: "op.eccWeaknessAudit.cipherOrder.c1c3c2" },
      { value: "c1c2c3", label: "C1||C2||C3 (GM/T 0009-2023)", labelKey: "op.eccWeaknessAudit.cipherOrder.c1c2c3" },
    ] },
    { key: "startK", label: "弱 k / BSGS 搜索起点 startK", labelKey: "op.eccWeaknessAudit.param.startK", type: "text", default: "1", placeholder: "默认 1" },
    { key: "endK", label: "弱 k / BSGS 搜索终点 endK（可选）", type: "text", default: "", placeholder: "留空按 maxKRange / maxSteps^2 上限" },
    { key: "maxKRange", label: "弱 k 搜索步数上限", labelKey: "op.eccWeaknessAudit.param.maxKRange", type: "number", default: 100000, min: 1, max: 4294967296 },
    { key: "maxSteps", label: "BSGS 单边步数上限 maxSteps", type: "number", default: 65536, min: 16, max: 131072, placeholder: "默认 65536（覆盖 2^32 范围）" },
    { key: "m1", label: "签名1 原文消息 m1（可选）", type: "text", default: "", placeholder: "原始字符串消息（ECDSA/BSGS 自动哈希或片段推导）" },
    { key: "outputFormat", label: "输出格式", labelKey: "op.eccWeaknessAudit.param.outputFormat", type: "select", default: "report", options: [
      { value: "report", label: "中文诊断报告", labelKey: "op.eccWeaknessAudit.outputFormat.report" },
      { value: "json", label: "结构化 JSON", labelKey: "op.eccWeaknessAudit.outputFormat.json" },
    ] },
  ],
  run: eccWeaknessAuditRun,
});
