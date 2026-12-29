/*
 * hnpBkzLattice.js — 精确 BigInt 格基归约 BKZ-β 与 256 位隐藏数问题（HNP）偏置 Nonce 格攻击。
 *
 * 两个独立算子（件内自注册，cat: "crypto"，零 DOM/UI/网络依赖，零 Math.random()，100% 确定性）：
 *   1. bkzReduce      — 精确 BigInt 基 + 自适应高精度 L² LLL + Schnorr–Euchner 剪枝枚举 BKZ-β（β ∈ [2, 24]）
 *   2. hnpLattice256  — 真实 256 位 ECDSA / SM2 / DSA 偏置 Nonce HNP 格求解器（MSB / LSB / 任意位窗）
 *
 * 权威算法与标准依据：
 *   - LLL / L² 格基归约：
 *       Lenstra, Lenstra & Lovász (Math. Ann. 261, 1982, pp. 515–534);
 *       Nguyen & Stehlé, "Floating-Point LLL Revisited" (EUROCRYPT 2005 / J. ACM 56(1), 2009).
 *   - BKZ-β 与 Schnorr–Euchner 枚举：
 *       Schnorr & Euchner, "Lattice Basis Reduction: Improved Practical Algorithms and Solving
 *       Subset Sum Problems" (Math. Prog. 66, 1994, pp. 181–199);
 *       Gama, Nguyen & Regev, "Lattice Enumeration using Extreme Pruning" (EUROCRYPT 2010);
 *       Chen & Nguyen, "BKZ 2.0: Better Lattice Security Estimates" (ASIACRYPT 2011).
 *   - 隐藏数问题（HNP）与偏置 Nonce 格攻击：
 *       Boneh & Venkatesan (CRYPTO 1996);
 *       Howgrave-Graham & Smart (Designs, Codes and Cryptography 23, 2001);
 *       Nguyen & Shparlinski (J. Cryptology 15, 2002);
 *       Breitner & Heninger, "Biased Nonce Sense" (FC 2019);
 *       Albrecht & Heninger, "On Bounded Distance Decoding with Predicate" (EUROCRYPT 2021).
 *   - 曲线与签名标准：
 *       secp256k1  — SEC 2 v2.0 §2.4.1
 *       P-256      — NIST SP 800-186 §3.2.1.3 (secp256r1)
 *       ECDSA/DSA  — FIPS 186-5 §6.4 / SEC 1 v2.0 §4.1
 *       SM2        — GB/T 32918.2-2016 §6.1（签名方程 s(1+d) ≡ k - r·d mod n）与 GB/T 32918.5-2017 附录 A（sm2p256v1）
 *
 * 工程契约：
 *   - 基向量与 Gram 矩阵全程采用精确 BigInt；浮点 GSO 使用统一位缩放（防 >512 位溢出 Infinity），
 *     一旦检测到有效位损失即自动切换自适应多精度定点 BigInt Cholesky GSO（无 Number.MAX_SAFE_INTEGER 截断）。
 *   - 硬预算保护（maxTours / maxNodes / maxSwaps / timeoutMs）：超时或达上限立即有序中止，
 *     返回已归约的合法幺模基与结构化预算元数据，绝不阻塞主线程或 Worker。
 *   - 私钥恢复后强制执行全量签名偏置方程 + 椭圆曲线点乘校验（d·G = Q 与签名点验证），杜绝误报。
 */

import { register } from "./registry.js";

// ============================================================
// 精确时间源（浏览器 / Worker / Node 通用）
// ============================================================
function nowMs() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

// ============================================================
// 基础 BigInt 数论工具
// ============================================================
function mod(a, m) {
  const r = a % m;
  return r < 0n ? r + m : r;
}

function bgcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function egcd(a, b) {
  let oldR = a, r = b;
  let oldS = 1n, s = 0n;
  let oldT = 0n, t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  return [oldR, oldS, oldT];
}

function modInverse(a, m) {
  const [g, x] = egcd(mod(a, m), m);
  if (g !== 1n) throw new Error(`模逆不存在：gcd(${a}, ${m}) = ${g}`);
  return mod(x, m);
}

function modPow(base, exp, m) {
  if (m === 1n) return 0n;
  let res = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return res;
}

function bitLen(v) {
  if (v === 0n) return 0;
  return (v < 0n ? -v : v).toString(2).length;
}

function byteLen(v) {
  return Math.max(1, (bitLen(v) + 7) >> 3);
}

/** 任意大非负 BigInt 的高精度连续 log2（永不因 >2^1024 溢出 Infinity）。 */
function log2BigInt(v) {
  if (v <= 0n) return -Infinity;
  const bl = v.toString(2).length;
  if (bl <= 53) return Math.log2(Number(v));
  const shift = bl - 53;
  const top = Number(v >> BigInt(shift));
  return shift + Math.log2(top);
}

/** 将 val * 2^(-rightShift) 无溢出/无下溢地转为 float64。 */
function bigIntScaledToFloat(val, rightShift) {
  if (val === 0n) return 0;
  const neg = val < 0n;
  const abs = neg ? -val : val;
  const bl = abs.toString(2).length;
  const shift = bl - 54;
  const top = shift > 0 ? Number(abs >> BigInt(shift)) : Number(abs) * Math.pow(2, -shift);
  let exp = shift - rightShift;
  let res = top;
  while (exp > 512) { res *= Math.pow(2, 512); exp -= 512; }
  while (exp < -512) { res *= Math.pow(2, -512); exp += 512; }
  res *= Math.pow(2, exp);
  return neg ? -res : res;
}

/**
 * 将有限 IEEE-754 float64 精确舍入为 BigInt。
 * 当 |x| >= 2^53 时直接按 IEEE-754 尾数与指数位解码，避免 JS Number.MAX_SAFE_INTEGER 精度错乱或字符串科学计数法异常。
 */
const _f64Buf = new ArrayBuffer(8);
const _f64View = new DataView(_f64Buf);
function floatToBigIntRound(x) {
  if (!Number.isFinite(x)) throw new Error("浮点系数非有限值，无法转为精确整数");
  const ax = Math.abs(x);
  if (ax < 9007199254740992) {
    return BigInt(Math.round(x));
  }
  _f64View.setFloat64(0, ax, false);
  const hi = _f64View.getUint32(0, false);
  const lo = _f64View.getUint32(4, false);
  const exp = ((hi >>> 20) & 0x7ff) - 1023;
  const mant = (BigInt((hi & 0xfffff) | 0x100000) << 32n) | BigInt(lo);
  const val = mant << BigInt(exp - 52);
  return x < 0 ? -val : val;
}

function roundDivBigInt(num, den) {
  if (den <= 0n) throw new Error("分母必须为正整数");
  if (num >= 0n) return (2n * num + den) / (2n * den);
  return -((2n * (-num) + den) / (2n * den));
}

function dotBig(u, v) {
  let s = 0n;
  for (let i = 0; i < u.length; i++) s += u[i] * v[i];
  return s;
}

/** 确定性 Miller-Rabin 素性检验（用于 custom 曲线模数校验，零随机性）。 */
function isProbablePrimeDet(n) {
  if (n < 2n) return false;
  const small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (const p of small) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n;
  let r = 0;
  while ((d & 1n) === 0n) { d >>= 1n; r++; }
  for (const a of small) {
    if (a >= n) continue;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let i = 1; i < r; i++) {
      x = (x * x) % n;
      if (x === n - 1n) { composite = false; break; }
    }
    if (composite) return false;
  }
  return true;
}

// ============================================================
// 内置 256 位曲线参数表（权威标准常量）
// ============================================================
const CURVE_PRESETS = Object.freeze({
  secp256k1: Object.freeze({
    id: "secp256k1",
    name: "secp256k1",
    std: "SEC 2 v2.0 §2.4.1",
    defaultScheme: "ecdsa",
    bitLen: 256,
    p: 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn,
    a: 0n,
    b: 7n,
    n: 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n,
    Gx: 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
    Gy: 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
  }),
  p256: Object.freeze({
    id: "p256",
    name: "P-256 (secp256r1)",
    std: "NIST SP 800-186 §3.2.1.3",
    defaultScheme: "ecdsa",
    bitLen: 256,
    p: 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn,
    a: 0xffffffff00000001000000000000000000000000fffffffffffffffffffffffcn,
    b: 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
    n: 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
    Gx: 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n,
    Gy: 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n,
  }),
  sm2p256v1: Object.freeze({
    id: "sm2p256v1",
    name: "SM2 (sm2p256v1)",
    std: "GB/T 32918.5-2017 Appendix A",
    defaultScheme: "sm2",
    bitLen: 256,
    p: 0xfffffffeffffffffffffffffffffffffffffffff00000000ffffffffffffffffn,
    a: 0xfffffffeffffffffffffffffffffffffffffffff00000000fffffffffffffffcn,
    b: 0x28e9fa9e9d9f5e344d5a9e4bcf6509a7f39789f515ab8f92ddbcbd414d940e93n,
    n: 0xfffffffeffffffffffffffffffffffff7203df6b21c6052b53bbf40939d54123n,
    Gx: 0x32c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7n,
    Gy: 0xbc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0n,
  }),
});

function resolveCurvePreset(name) {
  const key = String(name || "secp256k1").trim().toLowerCase();
  if (key === "secp256k1") return CURVE_PRESETS.secp256k1;
  if (key === "p256" || key === "p-256" || key === "secp256r1" || key === "nistp256" || key === "prime256v1") {
    return CURVE_PRESETS.p256;
  }
  if (key === "sm2p256v1" || key === "sm2") return CURVE_PRESETS.sm2p256v1;
  if (key === "custom") return null;
  throw new Error(`未知曲线预设：${name}（支持 secp256k1 / p256 / sm2p256v1 / custom）`);
}

// ============================================================
// 短 Weierstrass 曲线点运算（雅可比坐标 + wNAF 缓存表，供私钥与签名验证）
// ============================================================
function onCurve(x, y, c) {
  if (x < 0n || x >= c.p || y < 0n || y >= c.p) return false;
  return mod(y * y - (x * x * x + c.a * x + c.b), c.p) === 0n;
}

function jacDouble(P, a, p) {
  const [X1, Y1, Z1] = P;
  if (Z1 === 0n || Y1 === 0n) return [0n, 1n, 0n];
  const A = mod(X1 * X1, p);
  const B = mod(Y1 * Y1, p);
  const C = mod(B * B, p);
  const Z1sq = mod(Z1 * Z1, p);
  const D = mod(2n * (mod((X1 + B) * (X1 + B), p) - A - C), p);
  const E = mod(3n * A + a * mod(Z1sq * Z1sq, p), p);
  const F = mod(E * E, p);
  const X3 = mod(F - 2n * D, p);
  const Y3 = mod(E * (D - X3) - 8n * C, p);
  const Z3 = mod(2n * Y1 * Z1, p);
  return [X3, Y3, Z3];
}

function jacAdd(P, Q, a, p) {
  if (P[2] === 0n) return Q;
  if (Q[2] === 0n) return P;
  const [X1, Y1, Z1] = P;
  const [X2, Y2, Z2] = Q;
  const Z1Z1 = mod(Z1 * Z1, p);
  const Z2Z2 = mod(Z2 * Z2, p);
  const U1 = mod(X1 * Z2Z2, p);
  const U2 = mod(X2 * Z1Z1, p);
  const S1 = mod(Y1 * Z2 * Z2Z2, p);
  const S2 = mod(Y2 * Z1 * Z1Z1, p);
  if (U1 === U2) {
    if (S1 !== S2) return [0n, 1n, 0n];
    return jacDouble(P, a, p);
  }
  const H = mod(U2 - U1, p);
  const I = mod((2n * H) * (2n * H), p);
  const J = mod(H * I, p);
  const rr = mod(2n * (S2 - S1), p);
  const V = mod(U1 * I, p);
  const X3 = mod(rr * rr - J - 2n * V, p);
  const Y3 = mod(rr * (V - X3) - 2n * S1 * J, p);
  const Z3 = mod((mod((Z1 + Z2) * (Z1 + Z2), p) - Z1Z1 - Z2Z2) * H, p);
  return [X3, Y3, Z3];
}

function ecToAffine(P, p) {
  if (P[2] === 0n) return null;
  const zinv = modInverse(P[2], p);
  const zinv2 = mod(zinv * zinv, p);
  return [mod(P[0] * zinv2, p), mod(P[1] * zinv2 * zinv, p)];
}

function wnafDigits(k, w) {
  const digits = [];
  const nw = 1n << BigInt(w);
  const half = nw >> 1n;
  let kk = k;
  while (kk > 0n) {
    let d = 0n;
    if (kk & 1n) {
      d = kk & (nw - 1n);
      if (d >= half) d -= nw;
      kk -= d;
    }
    digits.push(Number(d));
    kk >>= 1n;
  }
  return digits;
}

function precomputeOdd(Px, Py, a, p, w) {
  const count = 1 << (w - 2);
  const table = new Array(count);
  const base = [mod(Px, p), mod(Py, p), 1n];
  table[0] = base;
  if (count > 1) {
    const two = jacDouble(base, a, p);
    for (let i = 1; i < count; i++) table[i] = jacAdd(table[i - 1], two, a, p);
  }
  return table;
}

const _gTableCache = new Map();
function getGTable(c, w) {
  const key = `${c.p.toString(16)}|${c.a.toString(16)}|${c.Gx.toString(16)}|${c.Gy.toString(16)}|${w}`;
  let tbl = _gTableCache.get(key);
  if (tbl) return tbl;
  tbl = precomputeOdd(c.Gx, c.Gy, c.a, c.p, w);
  if (_gTableCache.size >= 8) _gTableCache.delete(_gTableCache.keys().next().value);
  _gTableCache.set(key, tbl);
  return tbl;
}

function ecMulBase(c, k) {
  if (k <= 0n) return null;
  const w = 5;
  const table = getGTable(c, w);
  const digits = wnafDigits(k, w);
  let R = [0n, 1n, 0n];
  for (let i = digits.length - 1; i >= 0; i--) {
    if (R[2] !== 0n) R = jacDouble(R, c.a, c.p);
    const d = digits[i];
    if (d > 0) R = jacAdd(R, table[(d - 1) >> 1], c.a, c.p);
    else if (d < 0) {
      const T = table[(-d - 1) >> 1];
      R = jacAdd(R, [T[0], mod(c.p - T[1], c.p), T[2]], c.a, c.p);
    }
  }
  return ecToAffine(R, c.p);
}

function bigIntToFixedHex(v, bytes) {
  return mod(v, 1n << BigInt(bytes * 8)).toString(16).padStart(bytes * 2, "0");
}

function fmtCompressed(P, c) {
  if (!P) return "";
  const bl = byteLen(c.p);
  return ((P[1] & 1n) ? "03" : "02") + bigIntToFixedHex(P[0], bl);
}

function fmtUncompressed(P, c) {
  if (!P) return "";
  const bl = byteLen(c.p);
  return "04" + bigIntToFixedHex(P[0], bl) + bigIntToFixedHex(P[1], bl);
}

function parsePublicKey(raw, c) {
  if (raw == null || raw === "") return null;
  if (!c || c.p == null || c.Gx == null) {
    throw new Error("公钥校验需要完整曲线域参数（p, a, b, Gx, Gy）");
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const x = parseBigIntAuto(raw.x ?? raw.Qx, "公钥 Qx");
    const y = parseBigIntAuto(raw.y ?? raw.Qy, "公钥 Qy");
    if (!onCurve(x, y, c)) throw new Error("公钥点 (Qx, Qy) 不在曲线上");
    return [x, y];
  }
  const s = String(raw).trim();
  if (!s) return null;
  // 逗号/分号/空白分隔的 (Qx, Qy)
  const parts = s.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 2) {
    const x = parseBigIntAuto(parts[0], "公钥 Qx");
    const y = parseBigIntAuto(parts[1], "公钥 Qy");
    if (!onCurve(x, y, c)) throw new Error("公钥点 (Qx, Qy) 不在曲线上");
    return [x, y];
  }
  const h = s.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (!/^[0-9a-f]+$/i.test(h)) throw new Error("公钥格式非法（支持 04||X||Y、02/03||X、X||Y 或 Qx,Qy）");
  const bl = byteLen(c.p);
  if (h.length === 4 * bl + 2 && /^04/i.test(h)) {
    const x = BigInt("0x" + h.slice(2, 2 + 2 * bl));
    const y = BigInt("0x" + h.slice(2 + 2 * bl));
    if (!onCurve(x, y, c)) throw new Error("非压缩公钥点不在曲线上");
    return [x, y];
  }
  if (h.length === 4 * bl) {
    const x = BigInt("0x" + h.slice(0, 2 * bl));
    const y = BigInt("0x" + h.slice(2 * bl));
    if (!onCurve(x, y, c)) throw new Error("公钥点 X||Y 不在曲线上");
    return [x, y];
  }
  if (h.length === 2 * bl + 2 && /^0[23]/i.test(h)) {
    if (c.p % 4n !== 3n) throw new Error("压缩公钥解压仅支持 p ≡ 3 (mod 4) 的素域（当前请改用 04||X||Y）");
    const odd = BigInt(parseInt(h.slice(0, 2), 16) & 1);
    const x = BigInt("0x" + h.slice(2));
    if (x >= c.p) throw new Error("压缩公钥 x 坐标超出素域 p");
    const y2 = mod(x * x * x + c.a * x + c.b, c.p);
    let y = modPow(y2, (c.p + 1n) / 4n, c.p);
    if (mod(y * y, c.p) !== y2) throw new Error("压缩公钥不在曲线上（无二次剩余 y）");
    if ((y & 1n) !== odd) y = mod(c.p - y, c.p);
    return [x, y];
  }
  throw new Error(`公钥 hex 长度不符（期望 ${4 * bl + 2}/${2 * bl + 2}/${4 * bl} hex 字符，实际 ${h.length}）`);
}

// ============================================================
// 通用解析辅助（BigInt / 矩阵 / 签名列表）
// ============================================================
function parseBigIntAuto(raw, label = "整数") {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) throw new Error(`${label} 非安全整数：${raw}`);
    return BigInt(raw);
  }
  const s = String(raw == null ? "" : raw).trim();
  if (!s) throw new Error(`缺少参数 ${label}`);
  const neg = s.startsWith("-");
  const u = neg ? s.slice(1) : s;
  let v;
  if (/^0x/i.test(u)) {
    if (u.length === 2 || !/^[0-9a-f]+$/i.test(u.slice(2))) {
      throw new Error(`${label} 含非法十六进制字符：${s}`);
    }
    v = BigInt(u);
  } else if (/^[0-9]+$/.test(u)) {
    v = BigInt(u);
  } else if (/^[0-9a-f]+$/i.test(u)) {
    v = BigInt("0x" + u);
  } else {
    throw new Error(`${label} 不是合法整数（支持十进制、0x hex 或含 a-f 的裸 hex）：${s}`);
  }
  return neg ? -v : v;
}

/** 解析文本整数矩阵（支持 JSON 二维数组、分号/换行分行，空格/逗号分列）。 */
function parseBasisMatrix(text) {
  const raw = String(text == null ? "" : text).trim();
  if (!raw) throw new Error("缺少格基矩阵输入");
  if (raw.startsWith("[")) {
    // 兼容 JSON 或 Python/Sage 风格 [[1, 2], [3, 4]]（含大整数，不能直接 JSON.parse 防精度丢失）
    const inner = raw.replace(/^\[\s*\[/, "").replace(/\]\s*\]$/, "");
    const rowStrs = inner.split(/\]\s*,\s*\[/);
    const M = rowStrs.map((rs, ri) => {
      const cells = rs.replace(/[\[\]]/g, "").trim().split(/[\s,]+/).filter(Boolean);
      if (!cells.length) throw new Error(`矩阵第 ${ri + 1} 行为空`);
      return cells.map((c, ci) => parseBigIntAuto(c.replace(/^["']|["']$/g, ""), `M[${ri}][${ci}]`));
    });
    return validateBasisMatrix(M);
  }
  const rowStrs = raw.split(/[;\r\n]+/).map((r) => r.trim()).filter((r) => r && !r.startsWith("#") && !r.startsWith("//"));
  if (!rowStrs.length) throw new Error("格基矩阵为空");
  const M = rowStrs.map((rs, ri) => {
    const clean = rs.replace(/^[\[\(]|[\]\)]$/g, "").trim();
    const cells = clean.split(/[\s,]+/).filter(Boolean);
    if (!cells.length) throw new Error(`矩阵第 ${ri + 1} 行为空`);
    return cells.map((c, ci) => parseBigIntAuto(c, `M[${ri}][${ci}]`));
  });
  return validateBasisMatrix(M);
}

function validateBasisMatrix(matrix, { maxRows = 160, maxCols = 256 } = {}) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    throw new Error("格基矩阵不能为空（至少需要 1 行）");
  }
  if (matrix.length > maxRows) {
    throw new Error(`格基矩阵行数 ${matrix.length} 超过安全上限 ${maxRows}`);
  }
  const cols = Array.isArray(matrix[0]) ? matrix[0].length : 0;
  if (cols === 0) throw new Error("格基矩阵列数不能为 0");
  if (cols > maxCols) {
    throw new Error(`格基矩阵列数 ${cols} 超过安全上限 ${maxCols}`);
  }
  const out = new Array(matrix.length);
  for (let i = 0; i < matrix.length; i++) {
    const row = matrix[i];
    if (!Array.isArray(row) || row.length !== cols) {
      throw new Error(`矩阵第 ${i + 1} 行列数不一致（期望 ${cols}，实际 ${Array.isArray(row) ? row.length : 0}）`);
    }
    const copy = new Array(cols);
    for (let j = 0; j < cols; j++) {
      copy[j] = typeof row[j] === "bigint" ? row[j] : parseBigIntAuto(row[j], `M[${i}][${j}]`);
    }
    out[i] = copy;
  }
  return out;
}

// ============================================================
// 核心引擎 A：精确 BigInt 基 + 自适应多精度 GSO L² LLL + BKZ-β
// ============================================================
function createLatticeState(inputBasis, options = {}) {
  const B = validateBasisMatrix(inputBasis, options);
  const nRows = B.length;
  const nCols = B[0].length;

  // 将初始零向量移至末尾，保证 0..activeRows-1 无显式零行
  let activeRows = nRows;
  for (let i = 0; i < activeRows; ) {
    let allZero = true;
    for (let j = 0; j < nCols; j++) {
      if (B[i][j] !== 0n) { allZero = false; break; }
    }
    if (allZero) {
      activeRows--;
      const tmp = B[i];
      B[i] = B[activeRows];
      B[activeRows] = tmp;
    } else {
      i++;
    }
  }

  // 精确 BigInt Gram 矩阵 G[i][j] = <B[i], B[j]>
  const G = Array.from({ length: nRows }, () => new Array(nRows).fill(0n));
  let maxDiagBits = 0;
  for (let i = 0; i < activeRows; i++) {
    for (let j = 0; j <= i; j++) {
      const v = dotBig(B[i], B[j]);
      G[i][j] = G[j][i] = v;
      if (i === j && v > 0n) {
        const bl = v.toString(2).length;
        if (bl > maxDiagBits) maxDiagBits = bl;
      }
    }
  }

  // 统一位缩放 shiftG：防止 >512 位整数平方在 float64 中溢出 Infinity
  let shiftG = Math.max(0, maxDiagBits - 900);
  let shiftBig = BigInt(shiftG);
  const toF = (v) => (shiftG === 0 ? Number(v) : Number(v >> shiftBig));

  const Gf = Array.from({ length: nRows }, (_, i) => {
    const row = new Float64Array(nRows);
    for (let j = 0; j < activeRows; j++) row[j] = toF(G[i][j]);
    return row;
  });

  const rF = Array.from({ length: nRows }, () => new Float64Array(nRows));
  const muF = Array.from({ length: nRows }, () => new Float64Array(nRows));
  const BnormF = new Float64Array(nRows);
  const badRow = new Uint8Array(nRows);

  const state = {
    B, G, Gf, rF, muF, BnormF, badRow,
    nRows, nCols, activeRows,
    shiftG, shiftBig,
    valid: 0,
    bigFallbacks: 0,
    lllSwaps: 0,
    bkzTours: 0,
    bkzInserts: 0,
    enumNodes: 0,
    budgetHit: false,
    budgetReason: null,
  };

  function rescaleFloatGram() {
    let mb = 0;
    for (let i = 0; i < state.activeRows; i++) {
      const bl = G[i][i] > 0n ? G[i][i].toString(2).length : 0;
      if (bl > mb) mb = bl;
    }
    const newShift = Math.max(0, mb - 900);
    if (newShift !== state.shiftG) {
      state.shiftG = newShift;
      state.shiftBig = BigInt(newShift);
      const sb = state.shiftBig;
      for (let i = 0; i < state.activeRows; i++) {
        for (let j = 0; j < state.activeRows; j++) {
          Gf[i][j] = newShift === 0 ? Number(G[i][j]) : Number(G[i][j] >> sb);
        }
      }
      state.valid = 0;
    }
  }

  function toFloatScaled(v) {
    return state.shiftG === 0 ? Number(v) : Number(v >> state.shiftBig);
  }

  function swapRows(a, b) {
    if (a === b) return;
    const tmpB = B[a]; B[a] = B[b]; B[b] = tmpB;
    const tmpG = G[a]; G[a] = G[b]; G[b] = tmpG;
    const tmpGf = Gf[a]; Gf[a] = Gf[b]; Gf[b] = tmpGf;
    const lim = state.activeRows;
    for (let i = 0; i < lim; i++) {
      const tg = G[i][a]; G[i][a] = G[i][b]; G[i][b] = tg;
      const tf = Gf[i][a]; Gf[i][a] = Gf[i][b]; Gf[i][b] = tf;
    }
    state.valid = Math.min(state.valid, Math.min(a, b));
  }

  /** 将线性相关归零后的第 k 行移出活跃基。 */
  function retireZeroRow(k) {
    const last = state.activeRows - 1;
    if (k !== last) swapRows(k, last);
    state.activeRows--;
    state.valid = Math.min(state.valid, k);
  }

  /**
   * 高精度定点 BigInt Cholesky GSO（用于抵御 256+ 位病态基在 float64 中的大数相消）。
   * 返回 { dependentRow: number }（-1 表示满秩，>=0 表示检测到精确线性相关行）。
   */
  function computeGsoBigUpTo(k, extraPrec = 0) {
    state.bigFallbacks++;
    let mb = 0;
    for (let i = 0; i <= k; i++) {
      const bl = G[i][i] > 0n ? G[i][i].toString(2).length : 0;
      if (bl > mb) mb = bl;
    }
    const Pn = Math.min(2048, Math.max(128, mb + 96 + extraPrec));
    const P = BigInt(Pn);
    const rB = Array.from({ length: k + 1 }, () => new Array(k + 1).fill(0n));
    const muB = Array.from({ length: k + 1 }, () => new Array(k + 1).fill(0n));

    for (let i = 0; i <= k; i++) {
      for (let j = 0; j < i; j++) {
        let s = G[i][j] << P;
        for (let t = 0; t < j; t++) s -= (muB[i][t] * rB[j][t]) >> P;
        rB[i][j] = s;
        muB[i][j] = (s << P) / rB[j][j];
      }
      let s = G[i][i] << P;
      for (let t = 0; t < i; t++) s -= (muB[i][t] * rB[i][t]) >> P;
      rB[i][i] = s;
      if (s <= 0n) {
        // 先尝试提高精度复核一次，区分“精度不足”与“真实线性相关”
        if (extraPrec === 0 && Pn < 2048) {
          return computeGsoBigUpTo(k, 384);
        }
        // 将已算出的精确 μ 回填至第 i 行，供调用方做 MLLL 约化或退位
        for (let a = 0; a <= i; a++) {
          for (let b = 0; b < a; b++) {
            rF[a][b] = bigIntScaledToFloat(rB[a][b], Pn + state.shiftG);
            muF[a][b] = bigIntScaledToFloat(muB[a][b], Pn);
          }
          BnormF[a] = rF[a][a] = a < i ? bigIntScaledToFloat(rB[a][a], Pn + state.shiftG) : 0;
          badRow[a] = 0;
        }
        state.valid = i;
        return { dependentRow: i, muRowBig: muB[i], precBits: Pn };
      }
    }

    for (let i = 0; i <= k; i++) {
      for (let j = 0; j < i; j++) {
        rF[i][j] = bigIntScaledToFloat(rB[i][j], Pn + state.shiftG);
        muF[i][j] = bigIntScaledToFloat(muB[i][j], Pn);
      }
      BnormF[i] = rF[i][i] = bigIntScaledToFloat(rB[i][i], Pn + state.shiftG);
      badRow[i] = 0;
    }
    state.valid = Math.max(state.valid, k + 1);
    return { dependentRow: -1, muRowBig: null, precBits: Pn };
  }

  /** 按需计算 0..k 的 GSO；float64 快速路径，遇精度衰减自动切换多精度 BigInt GSO。 */
  function ensureGso(k) {
    if (k < state.valid) return { dependentRow: -1 };
    for (let i = state.valid; i <= k; i++) {
      const Gi = Gf[i];
      const ri = rF[i];
      const mui = muF[i];
      for (let j = 0; j < i; j++) {
        const rj = rF[j];
        let s = Gi[j];
        for (let t = 0; t < j; t++) s -= mui[t] * rj[t];
        ri[j] = s;
        mui[j] = s / BnormF[j];
      }
      let s = Gi[i];
      let maxTerm = Math.abs(s);
      for (let t = 0; t < i; t++) {
        const term = mui[t] * ri[t];
        const at = Math.abs(term);
        if (at > maxTerm) maxTerm = at;
        s -= term;
      }
      ri[i] = s;
      BnormF[i] = s;
      if (!(s > maxTerm * 1e-6) || !Number.isFinite(s)) {
        badRow[i] = 1;
        if (i < k) {
          return computeGsoBigUpTo(k);
        }
      } else {
        badRow[i] = 0;
      }
    }
    state.valid = Math.max(state.valid, k + 1);
    return { dependentRow: -1 };
  }

  /** 对基向量 B[k] 执行精确 BigInt 减法 B[k] -= q * B[j]，同步增量更新 Gram 矩阵。 */
  function subtractMultiple(k, j, q) {
    if (q === 0n) return;
    const Bk = B[k];
    const Bj = B[j];
    for (let t = 0; t < nCols; t++) Bk[t] -= q * Bj[t];
    const gkj = G[k][j];
    const gjj = G[j][j];
    const newGkk = G[k][k] - 2n * q * gkj + q * q * gjj;
    G[k][k] = newGkk;
    const lim = state.activeRows;
    if (newGkk > 0n && newGkk.toString(2).length > state.shiftG + 950) {
      for (let t = 0; t < lim; t++) {
        if (t === k) continue;
        const v = G[k][t] - q * G[j][t];
        G[k][t] = G[t][k] = v;
      }
      rescaleFloatGram();
      return;
    }
    Gf[k][k] = toFloatScaled(newGkk);
    for (let t = 0; t < lim; t++) {
      if (t === k) continue;
      const v = G[k][t] - q * G[j][t];
      G[k][t] = G[t][k] = v;
      Gf[k][t] = Gf[t][k] = toFloatScaled(v);
    }
  }

  /** Babai / Nguyen–Stehlé L² 惰性 size-reduction（循环直至 |μ_{k,j}| <= 0.501）。 */
  function sizeReduceRow(k) {
    for (let pass = 0; pass < 24; pass++) {
      const dep = ensureGso(k);
      if (dep.dependentRow >= 0 && dep.dependentRow <= k) {
        // 用精确 BigInt μ 做一次精确 size-reduction（处理 MLLL 线性相关行）
        if (dep.dependentRow === k && dep.muRowBig) {
          const P = BigInt(dep.precBits);
          const ONE = 1n << P;
          for (let j = k - 1; j >= 0; j--) {
            const q = roundDivBigInt(dep.muRowBig[j], ONE);
            if (q !== 0n) subtractMultiple(k, j, q);
          }
          state.valid = Math.min(state.valid, k);
        }
        return dep.dependentRow;
      }
      let changed = false;
      const mui = muF[k];
      for (let j = k - 1; j >= 0; j--) {
        const mval = mui[j];
        if (!Number.isFinite(mval)) {
          computeGsoBigUpTo(k);
          changed = true;
          break;
        }
        if (Math.abs(mval) > 0.501) {
          const q = floatToBigIntRound(mval);
          if (q !== 0n) {
            changed = true;
            subtractMultiple(k, j, q);
            const qf = Number(q);
            if (Number.isFinite(qf)) {
              const muj = muF[j];
              for (let t = 0; t < j; t++) mui[t] -= qf * muj[t];
              mui[j] -= qf;
            } else {
              state.valid = Math.min(state.valid, k);
              break;
            }
          }
        }
      }
      if (!changed) break;
      state.valid = Math.min(state.valid, k);
    }
    return -1;
  }

  /** 在区段 [startK, endK] 上执行 L² LLL，严格遵守 maxSwaps 与 deadline 硬预算。 */
  function runLLL(startK, endK, delta, maxSwaps, deadline) {
    let k = Math.max(1, startK);
    let localIters = 0;
    while (k <= Math.min(endK, state.activeRows - 1)) {
      if ((++localIters & 0x3f) === 0 && nowMs() >= deadline) {
        state.budgetHit = true;
        state.budgetReason = "timeoutMs";
        return;
      }
      if (state.lllSwaps >= maxSwaps) {
        state.budgetHit = true;
        state.budgetReason = "maxSwaps";
        return;
      }
      const depRow = sizeReduceRow(k);
      if (G[k][k] === 0n) {
        retireZeroRow(k);
        k = Math.max(1, Math.min(k, state.activeRows - 1));
        continue;
      }
      if (depRow >= 0 && depRow < k) {
        retireZeroRow(depRow);
        k = Math.max(1, depRow);
        continue;
      }
      const gsoRes = ensureGso(k);
      if (gsoRes.dependentRow === k) {
        // B[k] 非零但正交分量为 0（如 [[2,0],[3,0]] → [[2,0],[1,0]]），强制向前交换
        swapRows(k - 1, k);
        state.lllSwaps++;
        k = Math.max(k - 1, 1);
        continue;
      }

      const mu = muF[k][k - 1];
      let lovaszOk;
      if (badRow[k] && BnormF[k] <= (delta - mu * mu) * BnormF[k - 1] * 0.5) {
        lovaszOk = false;
      } else if (badRow[k] || badRow[k - 1]) {
        const bigRes = computeGsoBigUpTo(k);
        if (bigRes.dependentRow === k) {
          lovaszOk = false;
        } else {
          const mu2 = muF[k][k - 1];
          lovaszOk = BnormF[k] >= (delta - mu2 * mu2) * BnormF[k - 1];
        }
      } else {
        lovaszOk = BnormF[k] >= (delta - mu * mu) * BnormF[k - 1];
      }

      if (lovaszOk) {
        if (badRow[k]) {
          const chk = computeGsoBigUpTo(k);
          if (chk.dependentRow === k) {
            swapRows(k - 1, k);
            state.lllSwaps++;
            k = Math.max(k - 1, 1);
            continue;
          }
        }
        k++;
      } else {
        swapRows(k - 1, k);
        state.lllSwaps++;
        k = Math.max(k - 1, 1);
      }
    }
  }

  /**
   * Schnorr–Euchner 投影块 SVP 枚举器（非递归迭代，支持严格无剪枝与凹函数安全剪枝）。
   * 求解 min_{v ∈ Z^L \ {0}} ||π_j(Σ v_t b_{j+t})||^2 < 0.99 * B_j。
   */
  function enumSVP(j, k, maxNodesBlock, maxNodesTotal, pruningMode, deadline) {
    ensureGso(k);
    if (badRow[j] || !(BnormF[j] > 0)) {
      const chk = computeGsoBigUpTo(k);
      if (chk.dependentRow >= 0) return { bestV: null, nodes: 0, hitBudget: false };
    }
    const L = k - j + 1;
    if (L < 2) return { bestV: null, nodes: 0, hitBudget: false };

    const Bloc = new Float64Array(L);
    const muloc = Array.from({ length: L }, () => new Float64Array(L));
    for (let a = 0; a < L; a++) {
      if (!(BnormF[j + a] > 0)) return { bestV: null, nodes: 0, hitBudget: false };
      Bloc[a] = BnormF[j + a];
      for (let b = 0; b < a; b++) muloc[a][b] = muF[j + a][j + b];
    }

    let R2 = 0.99 * Bloc[0];
    const prune = new Float64Array(L);
    const useGentle = pruningMode === "gentle" || (pruningMode === "auto" && L > 20);
    for (let t = 0; t < L; t++) {
      if (!useGentle) {
        prune[t] = 1.0;
      } else {
        // Gama–Nguyen–Regev 凹型安全剪枝：顶层保留 >= 0.55 下界，确保不误剪 v[L-1]=1
        const frac = (L - t) / L;
        prune[t] = Math.min(1.0, Math.max(0.55, Math.sqrt(frac) * 1.15));
      }
    }
    const bound = new Float64Array(L);
    for (let t = 0; t < L; t++) bound[t] = R2 * prune[t];

    const v = new Int32Array(L);
    const c = new Float64Array(L);
    const rho = new Float64Array(L + 1);
    const w = new Int32Array(L);
    const dir = new Int32Array(L);
    v[0] = 1;
    let lastNZ = 0;
    let t = 0;
    let nodes = 0;
    let bestV = null;
    let hitBudget = false;
    const nodeLimit = Math.min(maxNodesBlock, Math.max(0, maxNodesTotal - state.enumNodes));
    if (nodeLimit <= 0) {
      state.budgetHit = true;
      state.budgetReason = "maxNodes";
      return { bestV: null, nodes: 0, hitBudget: true };
    }

    while (true) {
      if (++nodes > nodeLimit) {
        if (state.enumNodes + nodes >= maxNodesTotal) {
          state.budgetHit = true;
          state.budgetReason = "maxNodes";
          hitBudget = true;
        }
        break;
      }
      if ((nodes & 0x3ff) === 0 && nowMs() >= deadline) {
        state.budgetHit = true;
        state.budgetReason = "timeoutMs";
        hitBudget = true;
        break;
      }
      const diff = v[t] - c[t];
      const rNew = rho[t + 1] + diff * diff * Bloc[t];
      rho[t] = rNew;

      if (rNew < bound[t] && !(t === 0 && lastNZ === 0)) {
        if (t === 0) {
          bestV = Array.from(v);
          R2 = rNew * 0.999999;
          for (let i = 0; i < L; i++) bound[i] = R2 * prune[i];
          t = 1;
          if (t >= L) break;
          if (t >= lastNZ) {
            lastNZ = t;
            v[t] += 1;
            c[t] = 0;
            rho[t + 1] = 0;
          } else {
            v[t] += dir[t] * w[t];
            dir[t] = -dir[t];
            w[t] += 1;
          }
        } else {
          t--;
          let ct = 0;
          for (let i = t + 1; i < L; i++) ct -= v[i] * muloc[i][t];
          c[t] = ct;
          const vt = Math.round(ct);
          v[t] = vt;
          w[t] = 1;
          dir[t] = vt > ct ? -1 : 1;
        }
      } else {
        t++;
        if (t === L) break;
        if (t >= lastNZ) {
          lastNZ = t;
          v[t] += 1;
          c[t] = 0;
          rho[t + 1] = 0;
        } else {
          v[t] += dir[t] * w[t];
          dir[t] = -dir[t];
          w[t] += 1;
        }
      }
    }

    state.enumNodes += nodes;
    return { bestV, nodes, hitBudget };
  }

  /**
   * 精确幺模基插入（扩展欧几里得消元补全 GL_L(Z)）：
   * 给定非零整数系数 u[0..L-1]，先约去 gcd 化为本原向量，再以初等行变换在块 B[j..j+L-1] 上
   * 将 Σ u_t B[j+t] 精确构造至位置 j，保持 det(L) 绝对不变且永不产生冗余线性相关行。
   */
  function insertPrimitive(j, uArr) {
    const L = uArr.length;
    // 确认非平凡（至少一个索引 >= 1 的系数非零）
    let nonTrivial = false;
    for (let i = 1; i < L; i++) {
      if (uArr[i] !== 0) { nonTrivial = true; break; }
    }
    if (!nonTrivial) return false;

    let g = 0n;
    const u = uArr.map((x) => {
      const bx = BigInt(x);
      g = bgcd(g, bx);
      return bx;
    });
    if (g === 0n) return false;
    if (g > 1n) {
      for (let i = 0; i < L; i++) u[i] /= g;
    }

    const touched = new Set();
    while (true) {
      let p = -1;
      let pAbs = null;
      let nz = 0;
      for (let i = 0; i < L; i++) {
        if (u[i] !== 0n) {
          nz++;
          const a = u[i] < 0n ? -u[i] : u[i];
          if (pAbs === null || a < pAbs) { pAbs = a; p = i; }
        }
      }
      if (nz <= 1) {
        if (p > 0) {
          const tmp = B[j]; B[j] = B[j + p]; B[j + p] = tmp;
          touched.add(j);
          touched.add(j + p);
        }
        break;
      }
      for (let q = 0; q < L; q++) {
        if (q === p || u[q] === 0n) continue;
        const c = u[q] / u[p];
        if (c === 0n) continue;
        u[q] -= c * u[p];
        const Bp = B[j + p];
        const Bq = B[j + q];
        for (let d = 0; d < nCols; d++) Bp[d] += c * Bq[d];
        touched.add(j + p);
      }
    }

    // 刷新受影响行的精确 Gram 矩阵（并按需重缩放 shiftG）
    const lim = state.activeRows;
    let needRescale = false;
    for (const idx of touched) {
      for (let i = 0; i < lim; i++) {
        const val = dotBig(B[idx], B[i]);
        G[idx][i] = G[i][idx] = val;
        if (idx === i && val > 0n && val.toString(2).length > state.shiftG + 950) {
          needRescale = true;
        }
      }
    }
    if (needRescale) {
      rescaleFloatGram();
    } else {
      for (const idx of touched) {
        for (let i = 0; i < lim; i++) {
          const vf = toFloatScaled(G[idx][i]);
          Gf[idx][i] = Gf[i][idx] = vf;
        }
      }
    }
    state.valid = Math.min(state.valid, j);
    state.bkzInserts++;
    return true;
  }

  /** 计算当前活跃基的精确几何指标：||b_0||、log2(det L) 与根 Hermite 因子 δ_0。 */
  function computeMetrics() {
    const r = state.activeRows;
    if (r === 0) {
      return {
        firstVectorNormSq: 0n,
        firstVectorLog2Norm: -Infinity,
        detLog2: -Infinity,
        rootHermiteFactor: NaN,
      };
    }
    ensureGso(r - 1);
    let anyBad = false;
    for (let i = 0; i < r; i++) {
      if (badRow[i] || !(BnormF[i] > 0)) { anyBad = true; break; }
    }
    if (anyBad) computeGsoBigUpTo(r - 1);

    const firstVectorNormSq = G[0][0];
    const firstVectorLog2Norm = 0.5 * log2BigInt(firstVectorNormSq);
    let detLog2 = 0;
    for (let i = 0; i < r; i++) {
      if (BnormF[i] > 0) {
        detLog2 += 0.5 * (Math.log2(BnormF[i]) + state.shiftG);
      }
    }
    const rootHermiteFactor = r > 0 && Number.isFinite(detLog2)
      ? Math.pow(2, (firstVectorLog2Norm - detLog2 / r) / r)
      : NaN;
    return { firstVectorNormSq, firstVectorLog2Norm, detLog2, rootHermiteFactor };
  }

  return {
    state,
    runLLL,
    enumSVP,
    insertPrimitive,
    computeMetrics,
    ensureGso,
  };
}

function validateReduceOptions(options = {}) {
  const betaRaw = options.beta == null ? 12 : Number(options.beta);
  if (!Number.isInteger(betaRaw) || betaRaw < 2 || betaRaw > 24) {
    throw new Error(`BKZ 块大小 beta 须为 [2, 24] 内的整数（当前：${options.beta}）`);
  }
  const deltaRaw = options.delta == null ? 0.99 : Number(options.delta);
  if (!Number.isFinite(deltaRaw) || deltaRaw <= 0.25 || deltaRaw >= 1.0) {
    throw new Error(`Lovász 参数 delta 须在 (0.25, 1) 内（当前：${options.delta}）`);
  }
  const maxTours = options.maxTours == null ? 20 : Number(options.maxTours);
  if (!Number.isInteger(maxTours) || maxTours < 1 || maxTours > 200) {
    throw new Error(`maxTours 须为 [1, 200] 内的整数（当前：${options.maxTours}）`);
  }
  const maxNodes = options.maxNodes == null ? 2_000_000 : Number(options.maxNodes);
  if (!Number.isInteger(maxNodes) || maxNodes < 1 || maxNodes > 50_000_000) {
    throw new Error(`maxNodes 须为 [1, 50000000] 内的整数（当前：${options.maxNodes}）`);
  }
  const maxNodesPerBlock = options.maxNodesPerBlock == null
    ? Math.min(maxNodes, 350_000)
    : Number(options.maxNodesPerBlock);
  if (!Number.isInteger(maxNodesPerBlock) || maxNodesPerBlock < 1 || maxNodesPerBlock > 50_000_000) {
    throw new Error(`maxNodesPerBlock 须为正整数（当前：${options.maxNodesPerBlock}）`);
  }
  const maxSwaps = options.maxSwaps == null ? 500_000 : Number(options.maxSwaps);
  if (!Number.isInteger(maxSwaps) || maxSwaps < 1 || maxSwaps > 5_000_000) {
    throw new Error(`maxSwaps 须为 [1, 5000000] 内的整数（当前：${options.maxSwaps}）`);
  }
  const timeoutMs = options.timeoutMs == null ? 15_000 : Number(options.timeoutMs);
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new Error(`timeoutMs 须为 [1, 120000] 内的数值（当前：${options.timeoutMs}）`);
  }
  const pruning = options.pruning || "auto";
  if (!["auto", "none", "gentle"].includes(pruning)) {
    throw new Error(`pruning 模式非法：${pruning}（支持 auto / none / gentle）`);
  }
  return {
    beta: betaRaw,
    delta: deltaRaw,
    maxTours,
    maxNodes,
    maxNodesPerBlock,
    maxSwaps,
    timeoutMs,
    pruning,
    progressive: Boolean(options.progressive),
    twoStageLll: options.twoStageLll !== false,
    onBasisUpdate: typeof options.onBasisUpdate === "function" ? options.onBasisUpdate : null,
  };
}

/**
 * 纯 JS 精确 BigInt L² LLL 归约（独立导出）。
 */
export function lllReduceBigInt(basis, options = {}) {
  return bkzReduce(basis, { ...options, beta: 2 });
}

/**
 * 纯 JS 精确 BigInt LLL + BKZ-β 格基归约核心（独立导出）。
 */
export function bkzReduce(basis, options = {}) {
  const cfg = validateReduceOptions(options);
  const t0 = nowMs();
  const deadline = t0 + cfg.timeoutMs;
  const ctx = createLatticeState(basis, options);
  const { state } = ctx;

  if (state.activeRows <= 1) {
    const metrics = ctx.computeMetrics();
    return {
      basis: state.B,
      rank: state.activeRows,
      rows: state.nRows,
      cols: state.nCols,
      beta: cfg.beta,
      delta: cfg.delta,
      pruning: cfg.pruning,
      lllSwaps: 0,
      bkzTours: 0,
      bkzInserts: 0,
      enumNodes: 0,
      bigFallbacks: state.bigFallbacks,
      firstVectorNormSq: metrics.firstVectorNormSq,
      firstVectorLog2Norm: metrics.firstVectorLog2Norm,
      lllFirstVectorLog2Norm: metrics.firstVectorLog2Norm,
      detLog2: metrics.detLog2,
      rootHermiteFactor: metrics.rootHermiteFactor,
      lllRootHermiteFactor: metrics.rootHermiteFactor,
      budgetHit: false,
      budgetReason: null,
      elapsedMs: +(nowMs() - t0).toFixed(2),
    };
  }

  // 第一阶段：两段式 L² LLL 预处理（0.75 快速去重排 → 目标 delta 精归约）
  if (cfg.twoStageLll && cfg.delta > 0.78) {
    ctx.runLLL(1, state.activeRows - 1, 0.75, cfg.maxSwaps, deadline);
  }
  if (!state.budgetHit) {
    ctx.runLLL(1, state.activeRows - 1, cfg.delta, cfg.maxSwaps, deadline);
  }

  const lllMetrics = ctx.computeMetrics();
  let stoppedEarly = false;

  if (cfg.onBasisUpdate && cfg.onBasisUpdate(state.B, { stage: "lll", beta: 2, tour: 0 })) {
    stoppedEarly = true;
    state.budgetReason = "earlyStop";
  }

  // 第二阶段：BKZ-β 轮次归约（支持固定 β 或渐进式 β 调度）
  if (!stoppedEarly && !state.budgetHit && cfg.beta > 2 && state.activeRows >= 2) {
    const targetBeta = Math.min(cfg.beta, state.activeRows);
    const schedule = [];
    if (cfg.progressive && targetBeta > 10) {
      const steps = [10, 14, 18, 22].filter((b) => b < targetBeta);
      let remainingTours = cfg.maxTours;
      for (const b of steps) {
        if (remainingTours <= 1) break;
        const t = Math.min(2, remainingTours - 1);
        schedule.push({ beta: b, tours: t });
        remainingTours -= t;
      }
      schedule.push({ beta: targetBeta, tours: Math.max(1, remainingTours) });
    } else {
      schedule.push({ beta: targetBeta, tours: cfg.maxTours });
    }

    let totalToursRan = 0;
    outer: for (const step of schedule) {
      for (let localTour = 1; localTour <= step.tours; localTour++) {
        if (totalToursRan >= cfg.maxTours) {
          state.budgetHit = true;
          state.budgetReason = "maxTours";
          break outer;
        }
        if (nowMs() >= deadline) {
          state.budgetHit = true;
          state.budgetReason = "timeoutMs";
          break outer;
        }
        totalToursRan++;
        state.bkzTours = totalToursRan;
        let tourChanged = false;

        for (let j = 0; j < state.activeRows - 1; j++) {
          if (state.budgetHit) break outer;
          const k = Math.min(j + step.beta - 1, state.activeRows - 1);
          const ev = ctx.enumSVP(j, k, cfg.maxNodesPerBlock, cfg.maxNodes, cfg.pruning, deadline);
          if (ev.bestV && ctx.insertPrimitive(j, ev.bestV)) {
            tourChanged = true;
            ctx.runLLL(Math.max(1, j), Math.min(k + 1, state.activeRows - 1), cfg.delta, cfg.maxSwaps, deadline);
            if (cfg.onBasisUpdate && cfg.onBasisUpdate(state.B, { stage: "bkz", beta: step.beta, tour: totalToursRan })) {
              stoppedEarly = true;
              state.budgetReason = "earlyStop";
              break outer;
            }
          }
          if (ev.hitBudget || state.budgetHit) break outer;
        }

        if (!tourChanged) break; // 本 β 档已收敛至不动点
      }
    }

    // 若跑满全部 maxTours 仍未收敛（非早停），标记预算触及 maxTours
    if (!stoppedEarly && !state.budgetHit && totalToursRan >= cfg.maxTours && cfg.maxTours > 0) {
      // 检查最后一轮是否仍有改动：仅在确有未收敛时可由调用方感知；若本轮收敛则上面已提前 break
      if (state.bkzInserts > 0 && schedule.length === 1 && totalToursRan === cfg.maxTours) {
        state.budgetHit = true;
        state.budgetReason = "maxTours";
      }
    }
  }

  const finalMetrics = ctx.computeMetrics();
  return {
    basis: state.B,
    rank: state.activeRows,
    rows: state.nRows,
    cols: state.nCols,
    beta: cfg.beta,
    delta: cfg.delta,
    pruning: cfg.pruning,
    lllSwaps: state.lllSwaps,
    bkzTours: state.bkzTours,
    bkzInserts: state.bkzInserts,
    enumNodes: state.enumNodes,
    bigFallbacks: state.bigFallbacks,
    firstVectorNormSq: finalMetrics.firstVectorNormSq,
    firstVectorLog2Norm: finalMetrics.firstVectorLog2Norm,
    lllFirstVectorLog2Norm: lllMetrics.firstVectorLog2Norm,
    detLog2: finalMetrics.detLog2,
    rootHermiteFactor: finalMetrics.rootHermiteFactor,
    lllRootHermiteFactor: lllMetrics.rootHermiteFactor,
    budgetHit: state.budgetHit,
    budgetReason: state.budgetReason,
    elapsedMs: +(nowMs() - t0).toFixed(2),
  };
}

// ============================================================
// 核心引擎 B：256 位 ECDSA / SM2 / DSA 偏置 Nonce HNP 格求解器
// ============================================================
function normalizeSignatures(rawSigs, n, scheme, defaultKnown) {
  if (!Array.isArray(rawSigs) || rawSigs.length < 2) {
    throw new Error("HNP 格攻击至少需要 2 条签名样本");
  }
  if (rawSigs.length > 120) {
    throw new Error(`签名样本数 ${rawSigs.length} 超过安全上限 120（防格维过大阻塞）`);
  }
  const out = [];
  for (let i = 0; i < rawSigs.length; i++) {
    const item = rawSigs[i];
    if (!item || typeof item !== "object") {
      throw new Error(`第 ${i + 1} 条签名格式非法（期望对象 { r, s, z? }）`);
    }
    const r = parseBigIntAuto(item.r, `sigs[${i}].r`);
    const s = parseBigIntAuto(item.s, `sigs[${i}].s`);
    if (r < 1n || r >= n) throw new Error(`sigs[${i}].r 越界（须在 [1, n-1] 内）`);
    if (s < 1n || s >= n) throw new Error(`sigs[${i}].s 越界（须在 [1, n-1] 内）`);

    let z = null;
    if (item.z != null && item.z !== "") z = parseBigIntAuto(item.z, `sigs[${i}].z`);
    else if (item.h != null && item.h !== "") z = parseBigIntAuto(item.h, `sigs[${i}].h`);
    else if (item.e != null && item.e !== "") z = parseBigIntAuto(item.e, `sigs[${i}].e`);

    if (scheme === "ecdsa" && z === null) {
      throw new Error(`ECDSA/DSA 模式下 sigs[${i}] 缺少消息哈希整数 z（或 h）`);
    }
    if (z !== null && z < 0n) throw new Error(`sigs[${i}].z 不能为负数`);

    const known = item.known != null && item.known !== ""
      ? parseBigIntAuto(item.known, `sigs[${i}].known`)
      : defaultKnown;
    if (known < 0n) throw new Error(`sigs[${i}].known 不能为负数`);

    out.push({ r, s, z, known });
  }
  return out;
}

/** 解析文本签名列表（支持 JSON 数组，或逐行 `r s z [known]` / SM2 `r s [e] [known]`）。 */
function parseSignaturesText(text, scheme) {
  const raw = String(text == null ? "" : text).trim();
  if (!raw) throw new Error("缺少签名样本输入");
  if (raw.startsWith("[")) {
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch (err) { throw new Error(`签名 JSON 解析失败：${err.message}`); }
    if (!Array.isArray(parsed)) throw new Error("签名 JSON 顶层须为数组");
    return parsed;
  }
  const lines = raw.split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
  if (lines.length < 2) throw new Error("至少需要 2 行签名（每行 `r s z` 或 SM2 `r s [e]`）");
  return lines.map((line, idx) => {
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (scheme === "sm2") {
      if (parts.length < 2 || parts.length > 4) {
        throw new Error(`第 ${idx + 1} 行 SM2 签名字段数非法（支持 2~4 列：r s [e] [known]，实际 ${parts.length}）`);
      }
      return {
        r: parts[0],
        s: parts[1],
        e: parts.length >= 3 ? parts[2] : null,
        known: parts.length >= 4 ? parts[3] : undefined,
      };
    }
    if (parts.length < 3 || parts.length > 4) {
      throw new Error(`第 ${idx + 1} 行 ECDSA 签名字段数非法（支持 3~4 列：r s z [known]，实际 ${parts.length}）`);
    }
    return {
      r: parts[0],
      s: parts[1],
      z: parts[2],
      known: parts.length >= 4 ? parts[3] : undefined,
    };
  });
}

/**
 * 构造 256 位偏置 Nonce HNP Kannan 嵌入格（含 B/2 居中平移与 AM-GM 最优嵌入权重 B/√12）。
 *
 * - ECDSA / DSA 线性同余：k_i ≡ (s_i⁻¹ r_i)·d + (s_i⁻¹ z_i) (mod n)
 * - SM2（GB/T 32918.2）线性同余：s_i(1+d) ≡ k_i - r_i·d ⇔ k_i ≡ (r_i + s_i)·d + s_i (mod n)
 *
 * 三种偏置模式：
 *   1. msb    — k_i = known_i · 2^(L-ℓ) + x_i, 0 ≤ x_i < 2^(L-ℓ)（消元 d → (m+1)×(m+1) 紧凑格）
 *   2. lsb    — k_i = x_i · 2^ℓ + known_i, 乘 2^(-ℓ) mod n（消元 d → (m+1)×(m+1) 紧凑格）
 *   3. window — k_i 位段 [bitOffset, bitOffset + knownBits - 1] 已知：
 *               当贴边（bitOffset=0 或 bitOffset+knownBits=L）时自动退化至 (m+1) 紧凑格；
 *               当位于中间位段（0 < bitOffset < L - knownBits）时构造精确 (2m+2)×(2m+2) 双段分裂 Kannan 格。
 */
export function buildHnpLattice(sigs, options = {}) {
  const curvePreset = resolveCurvePreset(options.curve || "secp256k1");
  let n;
  if (curvePreset) {
    n = curvePreset.n;
  } else {
    n = parseBigIntAuto(options.n, "自定义群阶 n");
    if (n < 5n || (n & 1n) === 0n) throw new Error("自定义模数 n 须为 ≥ 5 的奇素数");
    if (bitLen(n) > 521) throw new Error("自定义模数 n 位长上限 521 位");
    if (!isProbablePrimeDet(n)) throw new Error("自定义模数 n 未通过确定性素性检验（需素数阶群）");
  }

  const L = bitLen(n);
  const schemeRaw = String(options.scheme || "auto").trim().toLowerCase();
  const scheme = schemeRaw === "auto"
    ? (curvePreset ? curvePreset.defaultScheme : "ecdsa")
    : schemeRaw;
  if (scheme !== "ecdsa" && scheme !== "sm2" && scheme !== "dsa") {
    throw new Error(`未知签名体制：${options.scheme}（支持 auto / ecdsa / dsa / sm2）`);
  }
  const canonicalScheme = scheme === "dsa" ? "ecdsa" : scheme;

  const biasMode = String(options.biasMode || "msb").trim().toLowerCase();
  if (!["msb", "lsb", "window"].includes(biasMode)) {
    throw new Error(`未知偏置模式：${options.biasMode}（支持 msb / lsb / window）`);
  }

  const knownBits = Number(options.knownBits);
  if (!Number.isInteger(knownBits) || knownBits < 1 || knownBits >= L) {
    throw new Error(`knownBits 须为 [1, ${L - 1}] 内的整数（当前：${options.knownBits}）`);
  }

  let bitOffset;
  if (biasMode === "msb") {
    bitOffset = L - knownBits;
  } else if (biasMode === "lsb") {
    bitOffset = 0;
  } else {
    bitOffset = options.bitOffset == null ? 0 : Number(options.bitOffset);
    if (!Number.isInteger(bitOffset) || bitOffset < 0 || bitOffset + knownBits > L) {
      throw new Error(`bitOffset=${options.bitOffset} 与 knownBits=${knownBits} 越界（须满足 0 ≤ bitOffset 且 bitOffset + knownBits ≤ ${L}）`);
    }
  }

  const maxKnownVal = (1n << BigInt(knownBits)) - 1n;
  const defaultKnown = options.knownValue == null || options.knownValue === ""
    ? 0n
    : parseBigIntAuto(options.knownValue, "knownValue");
  if (defaultKnown < 0n || defaultKnown > maxKnownVal) {
    throw new Error(`knownValue=${defaultKnown} 超出 ${knownBits} 位无符号范围 [0, ${maxKnownVal}]`);
  }

  const normSigs = normalizeSignatures(sigs, n, canonicalScheme, defaultKnown);
  for (let i = 0; i < normSigs.length; i++) {
    if (normSigs[i].known > maxKnownVal) {
      throw new Error(`sigs[${i}].known=${normSigs[i].known} 超出 ${knownBits} 位范围`);
    }
  }

  // 计算每条签名的线性方程 k_i ≡ alpha_i * d + beta_i (mod n)
  const m = normSigs.length;
  const alpha = new Array(m);
  const beta = new Array(m);
  for (let i = 0; i < m; i++) {
    const sg = normSigs[i];
    if (canonicalScheme === "sm2") {
      const rps = mod(sg.r + sg.s, n);
      if (rps === 0n) throw new Error(`sigs[${i}] 的 (r + s) ≡ 0 (mod n)，不满足 SM2 合法签名条件`);
      alpha[i] = rps;
      beta[i] = sg.s;
    } else {
      const sInv = modInverse(sg.s, n);
      alpha[i] = mod(sInv * sg.r, n);
      beta[i] = mod(sInv * mod(sg.z, n), n);
    }
  }

  // 有效构造分派：贴边位窗自动退化至紧凑 (m+1) 消元格，中间位窗使用 (2m+2) 双段分裂格
  const effectiveLayout = bitOffset === L - knownBits
    ? "msb_elim"
    : bitOffset === 0
      ? "lsb_elim"
      : "window_split";

  if (effectiveLayout === "msb_elim" || effectiveLayout === "lsb_elim") {
    const isLsb = effectiveLayout === "lsb_elim";
    const invPowL = isLsb ? modInverse(1n << BigInt(knownBits), n) : 1n;
    const B_bound = isLsb
      ? (n + (1n << BigInt(knownBits)) - 1n) >> BigInt(knownBits)
      : (1n << BigInt(L - knownBits));
    const halfB = B_bound >> 1n;
    // AM-GM 最优 Kannan 权重 W_K = floor(B / sqrt(12)) ≈ 0.288675 * B
    const Wk = (B_bound * 288675n) / 1000000n || 1n;

    // 转化为 x_i ≡ tAlpha_i * d + tBeta_i (mod n)，0 <= x_i < B_bound
    const tAlpha = new Array(m);
    const tBeta = new Array(m);
    for (let i = 0; i < m; i++) {
      if (isLsb) {
        tAlpha[i] = mod(alpha[i] * invPowL, n);
        tBeta[i] = mod((beta[i] - normSigs[i].known) * invPowL, n);
      } else {
        tAlpha[i] = alpha[i];
        tBeta[i] = mod(beta[i] - (normSigs[i].known << BigInt(L - knownBits)), n);
      }
    }

    // 选取可逆主元签名（一般为 index 0）消元 d，得 (m+1)×(m+1) 格
    let pivot = -1;
    for (let i = 0; i < m; i++) {
      if (bgcd(tAlpha[i], n) === 1n) { pivot = i; break; }
    }
    if (pivot < 0) throw new Error("所有签名线性系数均与模数 n 不互素，无法消元");
    const aPivotInv = modInverse(tAlpha[pivot], n);

    const dim = m + 1;
    const basis = Array.from({ length: dim }, () => new Array(dim).fill(0n));
    let col = 0;
    for (let i = 0; i < m; i++) {
      if (i === pivot) continue;
      basis[col][col] = n;
      const Ai = mod(tAlpha[i] * aPivotInv, n);
      const Ci = mod(tBeta[i] - Ai * tBeta[pivot], n);
      const CiPrime = mod(Ai * halfB + Ci - halfB, n);
      basis[m - 1][col] = Ai;
      basis[m][col] = CiPrime;
      col++;
    }
    basis[m - 1][m - 1] = 1n;
    basis[m][m] = Wk;

    return {
      basis,
      dim,
      layout: effectiveLayout,
      n,
      L,
      curvePreset,
      scheme: canonicalScheme,
      biasMode,
      knownBits,
      bitOffset,
      normSigs,
      alpha,
      beta,
      Wk,
      halfB,
      pivot,
      aPivotInv,
      tBetaPivot: tBeta[pivot],
    };
  }

  // 中间位窗 (0 < bitOffset < L - knownBits)：精确 (2m+2)×(2m+2) 双段分裂居中 Kannan 格
  const w = bitOffset;
  const hiBits = L - w - knownBits;
  const Sw = 1n << BigInt(L - w);
  const Sh = 1n << BigInt(w + knownBits);
  const halfN = n >> 1n;
  const halfLo = 1n << BigInt(w - 1);
  const halfHi = 1n << BigInt(hiBits - 1);
  const powWL = 1n << BigInt(w + knownBits);
  const negPowWL = mod(-powWL, n);
  // 各坐标半宽均对齐 2^(L-1)，RMS = 2^(L-1)/sqrt(3) ≈ 0.57735 * 2^(L-1)
  const Sk = ((1n << BigInt(L - 1)) * 577350n) / 1000000n || 1n;

  const dim = 2 * m + 2;
  if (dim > 160) {
    throw new Error(`中间位窗分裂格维数 2m+2=${dim} 超过安全上限 160（请减少签名数至 ≤ 79）`);
  }
  const basis = Array.from({ length: dim }, () => new Array(dim).fill(0n));
  for (let i = 0; i < m; i++) {
    const knownShifted = normSigs[i].known << BigInt(w);
    const ci = mod(beta[i] + alpha[i] * halfN - knownShifted - halfLo - (halfHi << BigInt(w + knownBits)), n);
    basis[i][i] = Sw * n;
    basis[m + i][i] = Sw * negPowWL;
    basis[m + i][m + i] = Sh;
    basis[2 * m][i] = Sw * alpha[i];
    basis[2 * m + 1][i] = Sw * ci;
  }
  basis[2 * m][2 * m] = 1n;
  basis[2 * m + 1][2 * m + 1] = Sk;

  return {
    basis,
    dim,
    layout: effectiveLayout,
    n,
    L,
    curvePreset,
    scheme: canonicalScheme,
    biasMode,
    knownBits,
    bitOffset,
    normSigs,
    alpha,
    beta,
    Sk,
    halfN,
  };
}

/**
 * 零误报私钥校验：
 *   1. 标量域范围检验（ECDSA: [1, n-1]，SM2: [1, n-2]）；
 *   2. 全量 m 条签名的 nonce 偏置位段精确匹配校验（快速过滤假阳性）；
 *   3. 公钥点校验 d·G == Q（若提供公钥且具备曲线参数）；
 *   4. 曲线点签名验证（ECDSA: x(k_i·G) mod n == r_i；SM2 含 e_i 时: (e_i + x(k_i·G)) mod n == r_i）。
 */
export function verifyRecoveredPrivateKey(dCand, latticeCtx, pubPoint = null) {
  const { n, curvePreset, scheme, knownBits, bitOffset, normSigs, alpha, beta } = latticeCtx;
  const maxD = scheme === "sm2" ? n - 2n : n - 1n;
  if (dCand < 1n || dCand > maxD) {
    return { verified: false, pubKeyVerified: false, sigCurveVerifiedCount: 0, biasVerifiedCount: 0, totalSigs: normSigs.length };
  }

  const mask = (1n << BigInt(knownBits)) - 1n;
  const shift = BigInt(bitOffset);
  const nonces = new Array(normSigs.length);
  let biasVerifiedCount = 0;

  for (let i = 0; i < normSigs.length; i++) {
    const ki = mod(alpha[i] * dCand + beta[i], n);
    if (ki < 1n || ki >= n) {
      return { verified: false, pubKeyVerified: false, sigCurveVerifiedCount: 0, biasVerifiedCount, totalSigs: normSigs.length };
    }
    const extracted = (ki >> shift) & mask;
    if (extracted !== normSigs[i].known) {
      return { verified: false, pubKeyVerified: false, sigCurveVerifiedCount: 0, biasVerifiedCount, totalSigs: normSigs.length };
    }
    nonces[i] = ki;
    biasVerifiedCount++;
  }

  let derivedPub = null;
  let pubKeyVerified = false;
  let sigCurveVerifiedCount = 0;

  if (curvePreset) {
    derivedPub = ecMulBase(curvePreset, dCand);
    if (!derivedPub) {
      return { verified: false, pubKeyVerified: false, sigCurveVerifiedCount: 0, biasVerifiedCount, totalSigs: normSigs.length };
    }
    if (pubPoint) {
      if (derivedPub[0] !== pubPoint[0] || derivedPub[1] !== pubPoint[1]) {
        return { verified: false, pubKeyVerified: false, sigCurveVerifiedCount: 0, biasVerifiedCount, totalSigs: normSigs.length };
      }
      pubKeyVerified = true;
    }

    // 逐条做椭圆曲线点签名核验
    for (let i = 0; i < normSigs.length; i++) {
      const sg = normSigs[i];
      if (scheme === "ecdsa") {
        const R = ecMulBase(curvePreset, nonces[i]);
        if (!R || mod(R[0], n) !== sg.r) {
          return { verified: false, pubKeyVerified, sigCurveVerifiedCount, biasVerifiedCount, totalSigs: normSigs.length };
        }
        sigCurveVerifiedCount++;
      } else if (scheme === "sm2" && sg.z !== null) {
        const R = ecMulBase(curvePreset, nonces[i]);
        if (!R || mod(sg.z + R[0], n) !== sg.r) {
          return { verified: false, pubKeyVerified, sigCurveVerifiedCount, biasVerifiedCount, totalSigs: normSigs.length };
        }
        sigCurveVerifiedCount++;
      }
    }
  }

  return {
    verified: true,
    pubKeyVerified,
    sigCurveVerifiedCount,
    biasVerifiedCount,
    totalSigs: normSigs.length,
    derivedPub,
    nonces,
  };
}

/**
 * 真实 256 位 ECDSA / SM2 / DSA 偏置 Nonce HNP 格攻击求解器（独立导出）。
 */
export function hnpLattice256(sigs, options = {}) {
  const latticeCtx = buildHnpLattice(sigs, options);
  const pubPoint = options.pubKey ? parsePublicKey(options.pubKey, latticeCtx.curvePreset) : null;
  const m = latticeCtx.normSigs.length;

  let hit = null;
  let hitStage = "not_found";
  let hitBeta = 0;
  const testedCandidates = new Set();

  function scanBasis(B, meta) {
    for (let i = 0; i < B.length; i++) {
      const v = B[i];
      let dCand = null;
      if (latticeCtx.layout === "window_split") {
        const last = v[2 * m + 1];
        if (last !== latticeCtx.Sk && last !== -latticeCtx.Sk) continue;
        const sgn = last === latticeCtx.Sk ? 1n : -1n;
        dCand = mod(sgn * v[2 * m] + latticeCtx.halfN, latticeCtx.n);
      } else {
        const last = v[m];
        if (last !== latticeCtx.Wk && last !== -latticeCtx.Wk) continue;
        const sgn = last === latticeCtx.Wk ? 1n : -1n;
        const xPivot = sgn * v[m - 1] + latticeCtx.halfB;
        dCand = mod(latticeCtx.aPivotInv * (xPivot - latticeCtx.tBetaPivot), latticeCtx.n);
      }
      if (testedCandidates.has(dCand)) continue;
      testedCandidates.add(dCand);

      const ver = verifyRecoveredPrivateKey(dCand, latticeCtx, pubPoint);
      if (ver.verified) {
        hit = { d: dCand, row: i, verification: ver };
        hitStage = meta.stage;
        hitBeta = meta.beta;
        return true;
      }
    }
    return false;
  }

  const reduceRes = bkzReduce(latticeCtx.basis, {
    beta: options.beta == null ? 16 : options.beta,
    delta: options.delta == null ? 0.99 : options.delta,
    maxTours: options.maxTours == null ? 14 : options.maxTours,
    maxNodes: options.maxNodes == null ? 2_000_000 : options.maxNodes,
    maxNodesPerBlock: options.maxNodesPerBlock,
    maxSwaps: options.maxSwaps == null ? 500_000 : options.maxSwaps,
    timeoutMs: options.timeoutMs == null ? 15_000 : options.timeoutMs,
    pruning: options.pruning || "auto",
    progressive: options.progressive !== false,
    onBasisUpdate: scanBasis,
  });

  // 兜底扫一遍最终基（防止最后一步插入后恰好触发预算边界）
  if (!hit) {
    scanBasis(reduceRes.basis, { stage: reduceRes.bkzTours > 0 ? "bkz" : "lll", beta: reduceRes.bkzTours > 0 ? reduceRes.beta : 2 });
  }

  const nBytes = byteLen(latticeCtx.n);
  const pubInfo = hit && hit.verification.derivedPub && latticeCtx.curvePreset
    ? {
        x: hit.verification.derivedPub[0],
        y: hit.verification.derivedPub[1],
        compressed: fmtCompressed(hit.verification.derivedPub, latticeCtx.curvePreset),
        uncompressed: fmtUncompressed(hit.verification.derivedPub, latticeCtx.curvePreset),
      }
    : null;

  return {
    recovered: Boolean(hit),
    privateKey: hit ? hit.d : null,
    privateKeyHex: hit ? bigIntToFixedHex(hit.d, nBytes) : null,
    publicKey: pubInfo,
    hitRow: hit ? hit.row : -1,
    verification: hit
      ? {
          verified: true,
          pubKeyVerified: hit.verification.pubKeyVerified,
          sigCurveVerifiedCount: hit.verification.sigCurveVerifiedCount,
          biasVerifiedCount: hit.verification.biasVerifiedCount,
          totalSigs: hit.verification.totalSigs,
        }
      : {
          verified: false,
          pubKeyVerified: false,
          sigCurveVerifiedCount: 0,
          biasVerifiedCount: 0,
          totalSigs: m,
        },
    stage: hitStage,
    betaUsed: hit ? hitBeta : reduceRes.beta,
    latticeDim: latticeCtx.dim,
    layout: latticeCtx.layout,
    scheme: latticeCtx.scheme,
    curve: latticeCtx.curvePreset ? latticeCtx.curvePreset.id : "custom",
    biasMode: latticeCtx.biasMode,
    knownBits: latticeCtx.knownBits,
    bitOffset: latticeCtx.bitOffset,
    stats: {
      lllSwaps: reduceRes.lllSwaps,
      bkzTours: reduceRes.bkzTours,
      bkzInserts: reduceRes.bkzInserts,
      enumNodes: reduceRes.enumNodes,
      bigFallbacks: reduceRes.bigFallbacks,
      lllRootHermiteFactor: reduceRes.lllRootHermiteFactor,
      rootHermiteFactor: reduceRes.rootHermiteFactor,
      budgetHit: reduceRes.budgetHit,
      budgetReason: reduceRes.budgetReason,
      elapsedMs: reduceRes.elapsedMs,
    },
  };
}

// ============================================================
// UI / CLI / MCP 注册入口：bkzReduce & hnpLattice256
// ============================================================
function fmtVec(v) {
  return "[" + v.map((x) => x.toString()).join(", ") + "]";
}

function bkzReduceRun(text, p = {}) {
  const M = parseBasisMatrix(text);
  const res = bkzReduce(M, {
    beta: p.beta == null || p.beta === "" ? 12 : Number(p.beta),
    delta: p.delta == null || p.delta === "" ? 0.99 : Number(p.delta),
    pruning: p.pruning || "auto",
    maxTours: p.maxTours == null || p.maxTours === "" ? 12 : Number(p.maxTours),
    maxNodes: p.maxNodes == null || p.maxNodes === "" ? 1_000_000 : Number(p.maxNodes),
    timeoutMs: p.timeoutMs == null || p.timeoutMs === "" ? 10_000 : Number(p.timeoutMs),
    progressive: Boolean(p.progressive),
  });

  const lines = [
    `=== BKZ-${res.beta} 精确 BigInt 格基归约 ===`,
    `维数 = ${res.rows}×${res.cols}（有效秩 = ${res.rank}）   δ = ${res.delta}   剪枝 = ${res.pruning}`,
    `LLL 交换 = ${res.lllSwaps}   BKZ 轮次 = ${res.bkzTours}   插入 = ${res.bkzInserts}   枚举节点 = ${res.enumNodes}   高精度回退 = ${res.bigFallbacks}`,
    `首向量 log2(||b_0||) = ${Number.isFinite(res.firstVectorLog2Norm) ? res.firstVectorLog2Norm.toFixed(4) : "N/A"}（LLL 后 = ${Number.isFinite(res.lllFirstVectorLog2Norm) ? res.lllFirstVectorLog2Norm.toFixed(4) : "N/A"}）`,
    `根 Hermite 因子 δ_0 = ${Number.isFinite(res.rootHermiteFactor) ? res.rootHermiteFactor.toFixed(6) : "N/A"}（LLL 后 = ${Number.isFinite(res.lllRootHermiteFactor) ? res.lllRootHermiteFactor.toFixed(6) : "N/A"}）`,
    `耗时 = ${res.elapsedMs} ms   预算状态 = ${res.budgetHit ? `触发上限 (${res.budgetReason})` : "完成"}`,
    "",
    "● 最短非零基向量 b_0",
    res.rank > 0 ? `  ${fmtVec(res.basis[0])}` : "  (零格)",
    "",
    "● 归约后基（每行一个整数格向量）",
    ...res.basis.map((row) => `  ${fmtVec(row)}`),
  ];

  return {
    status: "ok",
    text: lines.join("\n"),
    json: {
      rows: res.rows,
      cols: res.cols,
      rank: res.rank,
      beta: res.beta,
      delta: res.delta,
      pruning: res.pruning,
      lllSwaps: res.lllSwaps,
      bkzTours: res.bkzTours,
      bkzInserts: res.bkzInserts,
      enumNodes: res.enumNodes,
      bigFallbacks: res.bigFallbacks,
      firstVectorLog2Norm: Number.isFinite(res.firstVectorLog2Norm) ? res.firstVectorLog2Norm : null,
      lllFirstVectorLog2Norm: Number.isFinite(res.lllFirstVectorLog2Norm) ? res.lllFirstVectorLog2Norm : null,
      detLog2: Number.isFinite(res.detLog2) ? res.detLog2 : null,
      rootHermiteFactor: Number.isFinite(res.rootHermiteFactor) ? res.rootHermiteFactor : null,
      lllRootHermiteFactor: Number.isFinite(res.lllRootHermiteFactor) ? res.lllRootHermiteFactor : null,
      budgetHit: res.budgetHit,
      budgetReason: res.budgetReason,
      elapsedMs: res.elapsedMs,
      shortestVector: res.rank > 0 ? res.basis[0].map((x) => x.toString()) : [],
      basis: res.basis.map((row) => row.map((x) => x.toString())),
    },
  };
}

function hnpLattice256Run(text, p = {}) {
  const curveName = p.curve || "secp256k1";
  const curvePreset = resolveCurvePreset(curveName);
  const schemeRaw = String(p.scheme || "auto").trim().toLowerCase();
  const effectiveScheme = schemeRaw === "auto"
    ? (curvePreset ? curvePreset.defaultScheme : "ecdsa")
    : (schemeRaw === "dsa" ? "ecdsa" : schemeRaw);
  const sigs = parseSignaturesText(text, effectiveScheme);

  const res = hnpLattice256(sigs, {
    curve: curveName,
    scheme: schemeRaw,
    n: p.n,
    biasMode: p.biasMode || "msb",
    knownBits: p.knownBits == null || p.knownBits === "" ? 8 : Number(p.knownBits),
    bitOffset: p.bitOffset == null || p.bitOffset === "" ? 0 : Number(p.bitOffset),
    knownValue: p.knownValue == null || p.knownValue === "" ? "0" : p.knownValue,
    pubKey: p.pubKey || "",
    beta: p.beta == null || p.beta === "" ? 16 : Number(p.beta),
    maxTours: p.maxTours == null || p.maxTours === "" ? 12 : Number(p.maxTours),
    maxNodes: p.maxNodes == null || p.maxNodes === "" ? 2_000_000 : Number(p.maxNodes),
    timeoutMs: p.timeoutMs == null || p.timeoutMs === "" ? 15_000 : Number(p.timeoutMs),
    progressive: true,
  });

  const lines = [
    `=== 256 位 HNP 偏置 Nonce 格攻击（${res.scheme.toUpperCase()} / ${res.curve}）===`,
    `偏置模式 = ${res.biasMode}（knownBits = ${res.knownBits}, bitOffset = ${res.bitOffset}）   样本数 = ${res.verification.totalSigs}   格维 = ${res.latticeDim} (${res.layout})`,
    `归约统计：LLL 交换 = ${res.stats.lllSwaps}，BKZ 轮次 = ${res.stats.bkzTours}，枚举节点 = ${res.stats.enumNodes}，耗时 = ${res.stats.elapsedMs} ms`,
    `预算状态 = ${res.stats.budgetHit ? `触发上限 (${res.stats.budgetReason})` : "正常结束"}`,
    "",
  ];

  if (res.recovered) {
    lines.push(`✓ 成功恢复并验证私钥 d（命中阶段：${res.stage.toUpperCase()}，β = ${res.betaUsed}，行 #${res.hitRow}）`);
    lines.push(`  d (hex) = 0x${res.privateKeyHex}`);
    lines.push(`  d (dec) = ${res.privateKey.toString()}`);
    if (res.publicKey) {
      lines.push(`  派生公钥（压缩）   = ${res.publicKey.compressed}`);
      lines.push(`  派生公钥（非压缩） = ${res.publicKey.uncompressed}`);
    }
    lines.push(
      `  校验详情：偏置校验 ${res.verification.biasVerifiedCount}/${res.verification.totalSigs}，` +
      `曲线点验签 ${res.verification.sigCurveVerifiedCount}/${res.verification.totalSigs}，` +
      `公钥匹配 ${res.verification.pubKeyVerified ? "已验证 (d·G = Q)" : "未提供公钥"}`
    );
  } else {
    lines.push("✗ 未在当前预算与块大小下恢复出通过验证的私钥 d。");
    lines.push("  建议：增加带偏置签名样本数、增大 BKZ 块大小 beta（最大 24）、或确认 curve/scheme/knownBits/bitOffset 与样本一致。");
  }

  return {
    status: "ok",
    text: lines.join("\n"),
    json: {
      recovered: res.recovered,
      privateKey: res.privateKeyHex || "",
      privateKeyDec: res.privateKey ? res.privateKey.toString() : "",
      publicKeyCompressed: res.publicKey ? res.publicKey.compressed : "",
      publicKeyUncompressed: res.publicKey ? res.publicKey.uncompressed : "",
      stage: res.stage,
      betaUsed: res.betaUsed,
      hitRow: res.hitRow,
      latticeDim: res.latticeDim,
      layout: res.layout,
      scheme: res.scheme,
      curve: res.curve,
      biasMode: res.biasMode,
      knownBits: res.knownBits,
      bitOffset: res.bitOffset,
      verification: res.verification,
      stats: {
        ...res.stats,
        lllRootHermiteFactor: Number.isFinite(res.stats.lllRootHermiteFactor) ? res.stats.lllRootHermiteFactor : null,
        rootHermiteFactor: Number.isFinite(res.stats.rootHermiteFactor) ? res.stats.rootHermiteFactor : null,
      },
    },
  };
}

register({
  id: "bkzReduce",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:lattice", "data:text"],
  cat: "crypto",
  name: "BKZ-β 精确 BigInt 格基归约",
  desc: "纯 JS 精确 BigInt 基 + 自适应多精度 L² LLL + Schnorr–Euchner 剪枝枚举 BKZ-β（β ∈ [2, 24]）；无 53 位浮点截断，带节点/轮次/超时硬预算与根 Hermite 因子统计。",
  params: [
    { key: "beta", labelKey: "op.bkzReduce.param.beta", label: "块大小 β (2..24)", type: "number", default: 12, placeholder: "2=LLL, 10..24=BKZ-β" },
    {
      key: "delta", labelKey: "op.bkzReduce.param.delta", label: "Lovász 参数 δ", type: "select", default: "0.99",
      options: [
        { value: "0.99", labelKey: "op.bkzReduce.param.delta.0.99", label: "0.99（强归约）" },
        { value: "0.75", labelKey: "op.bkzReduce.param.delta.0.75", label: "0.75（标准）" },
      ],
    },
    {
      key: "pruning", labelKey: "op.bkzReduce.param.pruning", label: "枚举剪枝策略", type: "select", default: "auto",
      options: [
        { value: "auto", labelKey: "op.bkzReduce.param.pruning.auto", label: "自动（β≤20 精确，β>20 温和凹剪枝）" },
        { value: "none", labelKey: "op.bkzReduce.param.pruning.none", label: "无剪枝（严格 SVP 枚举）" },
        { value: "gentle", labelKey: "op.bkzReduce.param.pruning.gentle", label: "温和凹剪枝（加速大块）" },
      ],
    },
    { key: "progressive", labelKey: "op.bkzReduce.param.progressive", label: "渐进式 β 预热", type: "bool", default: false },
    { key: "maxTours", labelKey: "op.bkzReduce.param.maxTours", label: "最大 BKZ 轮次", type: "number", default: 12, placeholder: "1..200" },
    { key: "maxNodes", labelKey: "op.bkzReduce.param.maxNodes", label: "枚举节点预算", type: "number", default: 1000000, placeholder: "硬上限防卡死" },
    { key: "timeoutMs", labelKey: "op.bkzReduce.param.timeoutMs", label: "超时上限 (ms)", type: "number", default: 10000, placeholder: "硬时间预算" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "归约结果 JSON", labelKey: "op.bkzReduce.port.summary" },
      { key: "shortestVector", source: "json", path: ["shortestVector"], format: "json", label: "最短向量 b_0", labelKey: "op.bkzReduce.port.shortestVector" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.bkzReduce.port.status" },
    ],
  },
  run: bkzReduceRun,
});

register({
  id: "hnpLattice256",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "recover" },
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:lattice", "math:number-theory", "data:text"],
  cat: "crypto",
  name: "256 位 HNP 偏置 Nonce 格攻击",
  desc: "基于居中 Kannan 嵌入与 LLL/BKZ-β 的真实 256 位 ECDSA / SM2 / DSA 偏置 Nonce 私钥恢复：支持 secp256k1、P-256、SM2（sm2p256v1）及自定义素数模数，覆盖 MSB / LSB / 任意位窗泄露，并强制执行曲线点验签与 d·G = Q 零误报校验。",
  params: [
    {
      key: "curve", labelKey: "op.hnpLattice256.param.curve", label: "曲线 / 群阶", type: "select", default: "secp256k1",
      options: [
        { value: "secp256k1", labelKey: "op.hnpLattice256.param.curve.secp256k1", label: "secp256k1（SEC 2 v2）" },
        { value: "p256", labelKey: "op.hnpLattice256.param.curve.p256", label: "P-256 / secp256r1（NIST）" },
        { value: "sm2p256v1", labelKey: "op.hnpLattice256.param.curve.sm2p256v1", label: "SM2 / sm2p256v1（GB/T 32918）" },
        { value: "custom", labelKey: "op.hnpLattice256.param.curve.custom", label: "自定义素数模数 n" },
      ],
    },
    {
      key: "scheme", labelKey: "op.hnpLattice256.param.scheme", label: "签名体制", type: "select", default: "auto",
      options: [
        { value: "auto", labelKey: "op.hnpLattice256.param.scheme.auto", label: "自动（按曲线默认）" },
        { value: "ecdsa", labelKey: "op.hnpLattice256.param.scheme.ecdsa", label: "ECDSA / DSA（s·k ≡ z + r·d）" },
        { value: "sm2", labelKey: "op.hnpLattice256.param.scheme.sm2", label: "SM2（s(1+d) ≡ k - r·d）" },
      ],
    },
    {
      key: "biasMode", labelKey: "op.hnpLattice256.param.biasMode", label: "Nonce 泄露位置", type: "select", default: "msb",
      options: [
        { value: "msb", labelKey: "op.hnpLattice256.param.biasMode.msb", label: "MSB 高位已知 / 置零" },
        { value: "lsb", labelKey: "op.hnpLattice256.param.biasMode.lsb", label: "LSB 低位已知 / 固定" },
        { value: "window", labelKey: "op.hnpLattice256.param.biasMode.window", label: "任意位窗 [bitOffset, bitOffset+knownBits)" },
      ],
    },
    { key: "knownBits", labelKey: "op.hnpLattice256.param.knownBits", label: "已知位数 ℓ", type: "number", default: 8, placeholder: "如 4..16" },
    { key: "bitOffset", labelKey: "op.hnpLattice256.param.bitOffset", label: "位窗起始偏移（window 模式）", type: "number", default: 0, placeholder: "0=LSB, 256-ℓ=MSB" },
    { key: "knownValue", labelKey: "op.hnpLattice256.param.knownValue", label: "默认已知位值（hex/dec）", type: "text", default: "0", placeholder: "通常为 0；每行第 4 列可覆盖" },
    { key: "pubKey", labelKey: "op.hnpLattice256.param.pubKey", label: "公钥 Q（可选，校验 d·G=Q）", type: "text", default: "", placeholder: "04||X||Y / 02|03||X / Qx,Qy" },
    { key: "n", labelKey: "op.hnpLattice256.param.n", label: "自定义模数 n（custom 用）", type: "text", default: "", placeholder: "素数阶 n（hex 或 dec）" },
    { key: "beta", labelKey: "op.hnpLattice256.param.beta", label: "BKZ 块大小 β (2..24)", type: "number", default: 16, placeholder: "2=仅 LLL，12..24=BKZ" },
    { key: "maxTours", labelKey: "op.hnpLattice256.param.maxTours", label: "最大 BKZ 轮次", type: "number", default: 12, placeholder: "1..200" },
    { key: "maxNodes", labelKey: "op.hnpLattice256.param.maxNodes", label: "枚举节点预算", type: "number", default: 2000000, placeholder: "硬上限防卡死" },
    { key: "timeoutMs", labelKey: "op.hnpLattice256.param.timeoutMs", label: "超时上限 (ms)", type: "number", default: 15000, placeholder: "硬时间预算" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "攻击结果 JSON", labelKey: "op.hnpLattice256.port.summary" },
      { key: "privateKey", source: "json", path: ["privateKey"], format: "text", optional: true, label: "恢复私钥 d (hex)", labelKey: "op.hnpLattice256.port.privateKey" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.hnpLattice256.port.status" },
    ],
  },
  run: hnpLattice256Run,
});

export {
  CURVE_PRESETS,
  bkzReduceRun,
  hnpLattice256Run,
  parseBasisMatrix,
  parseSignaturesText,
  parsePublicKey,
  ecMulBase,
  fmtCompressed,
  fmtUncompressed,
  mod,
  modInverse,
  log2BigInt,
  floatToBigIntRound,
};
