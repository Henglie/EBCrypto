/*
 * eccAttacksExt.js — ECC 经典数学攻击与 Poly1305 Nonce 复用攻击套件（纯 JS BigInt，零 UI/DOM/网络依赖）。
 *
 * 包含 4 项确定性、带算力硬预算的密码学攻击原语与工具注册：
 *   1. eccSmartAttack      — Smart (1999) / Semaev (1998) / Satoh–Araki (1998) 反常曲线 (#E(F_p) = p)
 *                            p-adic Hensel 提升与形式群对数 O(log p) 求解 ECDLP。
 *   2. eccPohligHellman    — Pohlig–Hellman (1978) 光滑阶椭圆曲线子群分解、p 进提升与 CRT 求解 ECDLP。
 *   3. eccMovAttack        — Menezes–Okamoto–Vanstone (1993) Miller 算法 Weil / Reduced Tate 双线性配对
 *                            (支持嵌入度 k=1 与 k=2，含超奇异曲线 F_{p^2} = F_p[i]/(i^2+1)) 归约 ECDLP 至有限域 DLP。
 *   4. poly1305NonceReuse  — RFC 8439 §2.5/§2.6/§2.8 Poly1305 一次性密钥 (r, s) 复用攻击：
 *                            枚举进位差 k ∈ {-4..4}、在 F_{2^130-5}[x] 上确定性 Cantor–Zassenhaus 求全根、
 *                            按 RFC 8439 clamp 掩码筛选并经 poly1305Mac 验算恢复 (r, s) 与伪造任意目标消息 tag。
 *
 * 参考文献与标准：
 * - N. P. Smart, "The Discrete Logarithm Problem on Elliptic Curves of Trace One",
 *   Journal of Cryptology, 12(3):193–196, 1999.
 * - S. C. Pohlig & M. E. Hellman, "An Improved Algorithm for Computing Logarithms over GF(p)
 *   and Its Cryptographic Significance", IEEE Trans. Inf. Theory, 24(1):106–110, 1978.
 * - A. J. Menezes, T. Okamoto & S. A. Vanstone, "Reducing Elliptic Curve Logarithms to
 *   Logarithms in a Finite Field", IEEE Trans. Inf. Theory, 39(5):1639–1646, 1993.
 * - V. S. Miller, "The Weil Pairing, and Its Efficient Calculation",
 *   Journal of Cryptology, 17(4):235–261, 2004.
 * - Y. Nir & A. Langley, RFC 8439, "ChaCha20 and Poly1305 for IETF Protocols", May 2018.
 * - G. Procter, "A Security Analysis of the Composition of ChaCha20 and Poly1305", IACR ePrint 2014/613.
 *
 * 工程红线：
 * - 100% 纯 JS BigInt；零 DOM/UI/网络；零 Math.random()；不消耗 CSPRNG（全确定性）；
 * - 所有循环与分解/搜索/多项式度数均设硬预算上限；每条恢复结果均做群/MAC 数学复核。
 */

import { register } from "./registry.js";
import { HISTORICAL_CURVES } from "./historicalCurveData.js";
import { poly1305Mac } from "./poly1305.js";

// ============================================================
// 0. 预算上限与基础数论原语（100% 确定性 BigInt）
// ============================================================

const MAX_CURVE_BITS = 1024;
const DEFAULT_MAX_STEPS = 200000;
const HARD_MAX_STEPS = 1000000;
const DEFAULT_MAX_POLY_DEG = 512;
const HARD_MAX_POLY_DEG = 1024;

const P1305 = (1n << 130n) - 5n;
const TWO128 = 1n << 128n;
const POLY1305_CLAMP_MASK = 0x0ffffffc0ffffffc0ffffffc0fffffffn;

export function mod(a, m) {
  const r = a % m;
  return r < 0n ? r + m : r;
}

export function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export function egcd(a, b) {
  let oldR = a, r = b;
  let oldS = 1n, s = 0n;
  let oldT = 0n, t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  if (oldR < 0n) return [-oldR, -oldS, -oldT];
  return [oldR, oldS, oldT];
}

export function modInv(a, m) {
  if (m <= 0n) throw new Error("modInv: modulus must be positive");
  const [g, x] = egcd(mod(a, m), m);
  if (g !== 1n) throw new Error(`Modular inverse does not exist: gcd(${a}, ${m}) = ${g}`);
  return mod(x, m);
}

export function modPow(base, exp, m) {
  if (m === 1n) return 0n;
  if (exp < 0n) throw new Error("modPow: negative exponent");
  let result = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return result;
}

export function isqrt(n) {
  if (n < 0n) throw new Error("isqrt: negative input");
  if (n < 2n) return n;
  const bits = n.toString(2).length;
  let x = 1n << BigInt((bits + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

const SMALL_PRIMES = [
  2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n,
  53n, 59n, 61n, 67n, 71n, 73n, 79n, 83n, 89n, 97n, 101n,
];
const MR_64_BASES = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];
const MR_LARGE_BASES = [
  2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n,
  31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n,
];

export function isProbablePrime(n) {
  if (n < 2n) return false;
  for (const sp of SMALL_PRIMES) {
    if (n === sp) return true;
    if (n % sp === 0n) return false;
  }
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  const bases = n < (1n << 64n) ? MR_64_BASES : MR_LARGE_BASES;
  for (const a of bases) {
    const base = a % n;
    if (base === 0n) continue;
    let x = modPow(base, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}

/**
 * 模素数 p 的平方根（Tonelli–Shanks；p ≡ 3 (mod 4) 走直接幂模快路径）。
 * 若非二次剩余返回 null。
 */
export function sqrtModPrime(a, p) {
  const n = mod(a, p);
  if (n === 0n) return 0n;
  if (p === 2n) return n;
  if (modPow(n, (p - 1n) >> 1n, p) !== 1n) return null;
  if ((p & 3n) === 3n) {
    const r = modPow(n, (p + 1n) >> 2n, p);
    return (r * r) % p === n ? r : null;
  }
  let q = p - 1n;
  let s = 0n;
  while ((q & 1n) === 0n) {
    q >>= 1n;
    s++;
  }
  let z = 2n;
  while (modPow(z, (p - 1n) >> 1n, p) !== p - 1n) z++;
  let m = s;
  let c = modPow(z, q, p);
  let t = modPow(n, q, p);
  let r = modPow(n, (q + 1n) >> 1n, p);
  while (t !== 1n) {
    let i = 1n;
    let tmp = (t * t) % p;
    while (tmp !== 1n) {
      tmp = (tmp * tmp) % p;
      i++;
      if (i >= m) return null;
    }
    const b = modPow(c, 1n << (m - i - 1n), p);
    m = i;
    c = (b * b) % p;
    t = (t * c) % p;
    r = (r * b) % p;
  }
  return (r * r) % p === n ? r : null;
}

/** 兼容一般同余系（允许模数存在公因子并校验相容性）的中国剩余定理。 */
export function crt(congruences) {
  if (!Array.isArray(congruences) || congruences.length === 0) {
    throw new Error("CRT: congruences array must be non-empty");
  }
  let R = 0n;
  let M = 1n;
  for (const item of congruences) {
    const r = mod(BigInt(item.r), BigInt(item.m));
    const m = BigInt(item.m);
    if (m <= 0n) throw new Error(`CRT: modulus must be positive (got ${m})`);
    const [g, x] = egcd(M, m);
    if ((r - R) % g !== 0n) {
      throw new Error(`CRT: incompatible congruences mod ${M} and mod ${m}`);
    }
    const mg = m / g;
    const step = mod(((r - R) / g) * x, mg);
    const lcm = (M / g) * m;
    R = mod(R + M * step, lcm);
    M = lcm;
  }
  return { r: R, m: M };
}

/**
 * 确定性整数分解（小素数试除 + Brent 改进 Pollard Rho 批量 GCD，带步数硬预算）。
 * 返回按素因子升序排列的 [[prime, exp], ...]。
 */
export function factorInteger(nInput, opts = {}) {
  let n = BigInt(nInput);
  if (n <= 0n) throw new Error(`factorInteger: n must be positive (got ${n})`);
  if (n === 1n) return [];
  const maxSteps = clampBudget(opts.maxRhoSteps ?? DEFAULT_MAX_STEPS, 1000, HARD_MAX_STEPS * 2);
  const counts = new Map();
  const addFactor = (p, e = 1) => counts.set(p, (counts.get(p) || 0) + e);

  // 1) 试除 2 与 3..10000 奇数
  while ((n & 1n) === 0n) {
    addFactor(2n);
    n >>= 1n;
  }
  for (let d = 3n; d <= 10000n && d * d <= n; d += 2n) {
    while (n % d === 0n) {
      addFactor(d);
      n /= d;
    }
  }
  if (n === 1n) return sortedFactorEntries(counts);

  // 2) 栈式分解（Miller-Rabin + 确定性 Brent-Pollard Rho）
  let stepsUsed = 0;
  const stack = [n];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === 1n) continue;
    if (isProbablePrime(cur)) {
      addFactor(cur);
      continue;
    }
    const s = isqrt(cur);
    if (s * s === cur) {
      stack.push(s, s);
      continue;
    }
    const factor = pollardRhoBrent(cur, maxSteps - stepsUsed, (delta) => {
      stepsUsed += delta;
    });
    if (factor === null || factor === 1n || factor === cur) {
      const partial = sortedFactorEntries(counts).map(([p, e]) => (e > 1 ? `${p}^${e}` : `${p}`)).join(" * ");
      throw new Error(
        `Factorization budget exceeded (${maxSteps} steps) on composite cofactor ${cur} (${cur.toString(2).length}-bit)` +
        (partial ? `; partial factors: ${partial}` : "") +
        `. Supply explicit 'factors' or increase maxSteps.`
      );
    }
    stack.push(factor, cur / factor);
  }
  return sortedFactorEntries(counts);
}

function sortedFactorEntries(counts) {
  return [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function pollardRhoBrent(n, budget, addSteps) {
  if ((n & 1n) === 0n) return 2n;
  if (budget <= 0) return null;
  let used = 0;
  for (let attempt = 1n; attempt <= 64n && used < budget; attempt++) {
    const c = (attempt * 2n + 1n) % n || 1n;
    let y = (attempt + 1n) % n || 2n;
    const m = 128;
    let g = 1n;
    let r = 1;
    let q = 1n;
    let x = y;
    let ys = y;
    const f = (v) => (v * v + c) % n;

    while (g === 1n && used < budget) {
      x = y;
      for (let i = 0; i < r && used < budget; i++) {
        y = f(y);
        used++;
      }
      let k = 0;
      while (k < r && g === 1n && used < budget) {
        ys = y;
        const lim = Math.min(m, r - k);
        for (let i = 0; i < lim && used < budget; i++) {
          y = f(y);
          const diff = x >= y ? x - y : y - x;
          q = (q * diff) % n;
          used++;
        }
        g = gcd(q, n);
        k += m;
      }
      r <<= 1;
    }
    if (g === n) {
      do {
        ys = f(ys);
        used++;
        const diff = x >= ys ? x - ys : ys - x;
        g = gcd(diff, n);
      } while (g === 1n && used < budget);
    }
    if (g > 1n && g < n) {
      addSteps(used);
      return g;
    }
  }
  addSteps(used);
  return null;
}

function clampBudget(val, min, max) {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

// ============================================================
// 1. 通用输入解析与短 Weierstrass 曲线算术（F_p）
// ============================================================

export function parseBigIntInput(val, name, { allowNegative = false } = {}) {
  if (typeof val === "bigint") {
    if (!allowNegative && val < 0n) throw new Error(`${name} must be non-negative`);
    return val;
  }
  if (typeof val === "number") {
    if (!Number.isInteger(val)) throw new Error(`${name} must be an integer`);
    const b = BigInt(val);
    if (!allowNegative && b < 0n) throw new Error(`${name} must be non-negative`);
    return b;
  }
  const s = String(val == null ? "" : val).trim().replace(/[\s_]+/g, "");
  if (!s) throw new Error(`Missing required integer parameter: ${name}`);
  let neg = false;
  let body = s;
  if (body.startsWith("-")) {
    neg = true;
    body = body.slice(1);
  } else if (body.startsWith("+")) {
    body = body.slice(1);
  }
  let out;
  if (/^0x[0-9a-fA-F]+$/.test(body)) {
    out = BigInt(body);
  } else if (/^[0-9]+$/.test(body)) {
    out = BigInt(body);
  } else if (/^[0-9a-fA-F]+$/.test(body) && /[a-fA-F]/.test(body)) {
    out = BigInt("0x" + body);
  } else {
    throw new Error(`Invalid integer for ${name}: "${String(val).slice(0, 64)}"`);
  }
  if (neg) out = -out;
  if (!allowNegative && out < 0n) throw new Error(`${name} must be non-negative`);
  return out;
}

export function parsePointInput(val, xFallback, yFallback, name, p) {
  if (val === null) return null;
  if (val && typeof val === "object" && !Array.isArray(val)) {
    if (val.infinity === true || val.isInfinity === true) return null;
    return {
      x: mod(parseBigIntInput(val.x, `${name}.x`, { allowNegative: true }), p),
      y: mod(parseBigIntInput(val.y, `${name}.y`, { allowNegative: true }), p),
    };
  }
  if (Array.isArray(val) && val.length === 2) {
    return {
      x: mod(parseBigIntInput(val[0], `${name}[0]`, { allowNegative: true }), p),
      y: mod(parseBigIntInput(val[1], `${name}[1]`, { allowNegative: true }), p),
    };
  }
  const s = String(val == null ? "" : val).trim();
  if (s) {
    if (/^(?:O|inf|infinity|\u221e)$/i.test(s)) return null;
    const cleaned = s.replace(/^[\(\[\s]+|[\)\]\s]+$/g, "");
    const parts = cleaned.split(/[\s,;:|]+/).filter(Boolean);
    if (parts.length !== 2) {
      throw new Error(`Point ${name} must have two coordinates "(x, y)" or "x,y", got "${s.slice(0, 64)}"`);
    }
    return {
      x: mod(parseBigIntInput(parts[0], `${name}.x`, { allowNegative: true }), p),
      y: mod(parseBigIntInput(parts[1], `${name}.y`, { allowNegative: true }), p),
    };
  }
  const xs = String(xFallback == null ? "" : xFallback).trim();
  const ys = String(yFallback == null ? "" : yFallback).trim();
  if (xs || ys) {
    if (/^(?:O|inf|infinity|\u221e)$/i.test(xs) && !ys) return null;
    return {
      x: mod(parseBigIntInput(xs, `${name}x`, { allowNegative: true }), p),
      y: mod(parseBigIntInput(ys, `${name}y`, { allowNegative: true }), p),
    };
  }
  throw new Error(`Missing required point ${name}`);
}

export function parseFactorList(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item, idx) => {
      if (Array.isArray(item) && item.length >= 1) {
        const p = parseBigIntInput(item[0], `factors[${idx}][0]`);
        const e = item.length >= 2 ? Number(item[1]) : 1;
        if (!Number.isInteger(e) || e <= 0) throw new Error(`Invalid exponent at factors[${idx}]`);
        return [p, e];
      }
      if (item && typeof item === "object") {
        const p = parseBigIntInput(item.p ?? item.prime, `factors[${idx}].p`);
        const e = Number(item.e ?? item.exp ?? 1);
        if (!Number.isInteger(e) || e <= 0) throw new Error(`Invalid exponent at factors[${idx}]`);
        return [p, e];
      }
      return [parseBigIntInput(item, `factors[${idx}]`), 1];
    });
  }
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return null;
  if (s.startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(s);
    } catch {
      throw new Error("Invalid JSON in factors parameter");
    }
    return parseFactorList(parsed);
  }
  const tokens = s.replace(/\s+[xX]\s+/g, " * ").split(/[\s*×,;]+/).filter(Boolean);
  if (!tokens.length) return null;
  const out = [];
  for (const tok of tokens) {
    const m = tok.match(/^([0-9]+|0x[0-9a-fA-F]+)(?:\^([0-9]+))?$/);
    if (!m) throw new Error(`Invalid factor token "${tok}" (expected format like "2^3 * 3 * 65537")`);
    const base = parseBigIntInput(m[1], "factor");
    const exp = m[2] ? Number(m[2]) : 1;
    if (!Number.isInteger(exp) || exp <= 0) throw new Error(`Invalid exponent in "${tok}"`);
    out.push([base, exp]);
  }
  return out;
}

export function ecValidateCurve(p, a, b) {
  if (p < 5n) throw new Error(`Curve prime modulus p must be >= 5 (got ${p})`);
  if (p.toString(2).length > MAX_CURVE_BITS) {
    throw new Error(`Prime modulus p exceeds ${MAX_CURVE_BITS}-bit safety budget (${p.toString(2).length} bits)`);
  }
  if (!isProbablePrime(p)) throw new Error(`Modulus p = ${p} is composite; prime field F_p required`);
  const am = mod(a, p);
  const bm = mod(b, p);
  const disc = mod(4n * modPow(am, 3n, p) + 27n * mod(bm * bm, p), p);
  if (disc === 0n) throw new Error("Singular elliptic curve: 4a^3 + 27b^2 ≡ 0 (mod p)");
  return { p, a: am, b: bm };
}

export function ecIsOnCurve(P, p, a, b) {
  if (P === null) return true;
  const lhs = mod(P.y * P.y, p);
  const rhs = mod(mod(P.x * P.x, p) * P.x + a * P.x + b, p);
  return lhs === rhs;
}

export function ecPointEq(P, Q) {
  if (P === null || Q === null) return P === Q;
  return P.x === Q.x && P.y === Q.y;
}

export function ecNeg(P, p) {
  if (P === null) return null;
  return { x: P.x, y: mod(-P.y, p) };
}

export function ecAdd(P, Q, a, p) {
  if (P === null) return Q;
  if (Q === null) return P;
  if (P.x === Q.x) {
    if (mod(P.y + Q.y, p) === 0n) return null;
    const lam = mod((3n * P.x * P.x + a) * modInv(2n * P.y, p), p);
    const x3 = mod(lam * lam - 2n * P.x, p);
    return { x: x3, y: mod(lam * (P.x - x3) - P.y, p) };
  }
  const lam = mod((Q.y - P.y) * modInv(Q.x - P.x, p), p);
  const x3 = mod(lam * lam - P.x - Q.x, p);
  return { x: x3, y: mod(lam * (P.x - x3) - P.y, p) };
}

function ecJacDouble(X1, Y1, Z1, a, m) {
  if (Z1 === 0n || Y1 === 0n) return [0n, 1n, 0n];
  const Y1sq = mod(Y1 * Y1, m);
  const S = mod(4n * X1 * Y1sq, m);
  const Z1sq = mod(Z1 * Z1, m);
  const Z1p4 = mod(Z1sq * Z1sq, m);
  const M = mod(3n * X1 * X1 + a * Z1p4, m);
  const X3 = mod(M * M - 2n * S, m);
  const Y3 = mod(M * (S - X3) - 8n * Y1sq * Y1sq, m);
  const Z3 = mod(2n * Y1 * Z1, m);
  return [X3, Y3, Z3];
}

function ecJacAddMixed(X1, Y1, Z1, x2, y2, a, m) {
  if (Z1 === 0n) return [x2, y2, 1n];
  const Z1sq = mod(Z1 * Z1, m);
  const U2 = mod(x2 * Z1sq, m);
  const S2 = mod(y2 * Z1sq * Z1, m);
  const H = mod(U2 - X1, m);
  const R = mod(S2 - Y1, m);
  if (H === 0n) {
    if (R === 0n) return ecJacDouble(X1, Y1, Z1, a, m);
    return [0n, 1n, 0n];
  }
  const H2 = mod(H * H, m);
  const H3 = mod(H2 * H, m);
  const U1H2 = mod(X1 * H2, m);
  const X3 = mod(R * R - H3 - 2n * U1H2, m);
  const Y3 = mod(R * (U1H2 - X3) - Y1 * H3, m);
  const Z3 = mod(Z1 * H, m);
  return [X3, Y3, Z3];
}

export function ecMul(kInput, P, a, p) {
  let k = BigInt(kInput);
  if (P === null || k === 0n) return null;
  let base = P;
  if (k < 0n) {
    base = ecNeg(P, p);
    k = -k;
  }
  if (k === 1n) return { x: base.x, y: base.y };
  const bits = k.toString(2);
  let X = base.x;
  let Y = base.y;
  let Z = 1n;
  for (let i = 1; i < bits.length; i++) {
    [X, Y, Z] = ecJacDouble(X, Y, Z, a, p);
    if (bits[i] === "1") {
      [X, Y, Z] = ecJacAddMixed(X, Y, Z, base.x, base.y, a, p);
    }
  }
  if (Z === 0n) return null;
  const zInv = modInv(Z, p);
  const zInv2 = mod(zInv * zInv, p);
  const zInv3 = mod(zInv2 * zInv, p);
  return { x: mod(X * zInv2, p), y: mod(Y * zInv3, p) };
}

function formatPoint(P, hex = false) {
  if (P === null) return "O (Infinity)";
  if (hex) return `(0x${P.x.toString(16)}, 0x${P.y.toString(16)})`;
  return `(${P.x.toString()}, ${P.y.toString()})`;
}

// ============================================================
// 2. 算法一：Smart (1999) 反常曲线攻击 (#E(F_p) = p)
// ============================================================

const SAFECURVES_ANOMALOUS = HISTORICAL_CURVES.find((c) => c.id === "SafeCurves-Anomalous");

// 经 Complex Multiplication (D = 11, j = -32768, 4p = 1 + 11 v^2) 构造并由 [p]G = O + Hasse 定理证明的 256-bit 反常曲线
export const ANOMALOUS_CURVE_PRESETS = Object.freeze({
  "safecurves-anomalous": Object.freeze({
    id: "safecurves-anomalous",
    label: "SafeCurves-Anomalous (204-bit)",
    p: SAFECURVES_ANOMALOUS ? SAFECURVES_ANOMALOUS.p : 0xb0000000000000000000000953000000000000000000001f9d7n,
    a: SAFECURVES_ANOMALOUS ? SAFECURVES_ANOMALOUS.a : 0x98d0fac687d6343eb1a1f595283eb1a1f58d0fac687d635f5e4n,
    b: SAFECURVES_ANOMALOUS ? SAFECURVES_ANOMALOUS.b : 0x4a1f58d0fac687d6343eb1a5e2d6343eb1a1f58d0fac688ab3fn,
    Gx: SAFECURVES_ANOMALOUS ? SAFECURVES_ANOMALOUS.Gx : 0x101efb35fd1963c4871a2d17edaafa7e249807f58f8705126c6n,
    Gy: SAFECURVES_ANOMALOUS ? SAFECURVES_ANOMALOUS.Gy : 0x22389a3954375834304ba1d509a97de6c07148ea7f5951b20e7n,
  }),
  "anomalous-256": Object.freeze({
    id: "anomalous-256",
    label: "CM(D=11) Anomalous-256 (256-bit)",
    p: 0xb0000000000000000000000000000b5ac00000000000000000000000002ee1b3n,
    a: 0xcbc14e5e0a72f05397829cbc14e5edcc5397829cbc14e5e0a72f0539786011fn,
    b: 0x87d6343eb1a1f58d0fac687d6343f3dd8d0fac687d6343eb1a1f58d0faeab6an,
    Gx: 0x1n,
    Gy: 0x6b270dad7c71c8832885a7d3ca20b775bbdb481429e9ccf8d4d6602eddb8e607n,
  }),
});

/** 将点 R = (x0, y0) ∈ E(F_p) 通过 Hensel 提升到 Ẽ: y^2 = x^3 + ã x + b̃ (mod p^2)。 */
function henselLiftPoint(R, p, p2, aLift, bLift) {
  if (R.y % p === 0n) {
    throw new Error("Smart attack: 2-torsion point (y ≡ 0 mod p) cannot occur on odd-prime anomalous curve");
  }
  const rhs = mod(mod(R.x * R.x, p2) * R.x + aLift * R.x + bLift, p2);
  const delta = mod(rhs - mod(R.y * R.y, p2), p2);
  if (delta % p !== 0n) {
    throw new Error("Hensel lift invariant failed: base point does not lie on E(F_p)");
  }
  const t = delta / p;
  const k = mod(t * modInv(2n * R.y, p), p);
  const yLift = mod(R.y + k * p, p2);
  if (mod(yLift * yLift, p2) !== rhs) {
    throw new Error("Hensel lift verification failed mod p^2");
  }
  return { x: R.x, y: yLift };
}

/**
 * 在 Z/p^2Z 上用雅可比坐标计算 [p-1]R̃：
 * MSB-first 展开 p-1 过程中每个中间和满足 1 ≤ k ≤ p-1，所有分母均与 p 互素，
 * 仅在末尾做一次 mod p^2 逆元即得仿射坐标 (x_{p-1}, y_{p-1}) mod p^2。
 * 再通过精确形式群恒等式 ψ([p]R̃)/p ≡ ((x_R - x_{p-1})/p) · (2 y_R)^{-1} (mod p) 计算 p-adic 对数。
 */
function smartFormalLogModP(R, p, p2, aLift, bLift) {
  const lifted = henselLiftPoint(R, p, p2, aLift, bLift);
  const k = p - 1n;
  const bits = k.toString(2);
  let X = lifted.x;
  let Y = lifted.y;
  let Z = 1n;
  for (let i = 1; i < bits.length; i++) {
    [X, Y, Z] = ecJacDouble(X, Y, Z, aLift, p2);
    if (bits[i] === "1") {
      [X, Y, Z] = ecJacAddMixed(X, Y, Z, lifted.x, lifted.y, aLift, p2);
    }
  }
  if (gcd(Z, p) !== 1n) {
    throw new Error("Smart attack: unexpected singularity mod p during [p-1]P lift (point order < p?)");
  }
  const zInv = modInv(Z, p2);
  const zInv2 = mod(zInv * zInv, p2);
  const zInv3 = mod(zInv2 * zInv, p2);
  const xPrev = mod(X * zInv2, p2);
  const yPrev = mod(Y * zInv3, p2);

  // [p]R = O (mod p) ⇒ [p-1]R ≡ -R = (x_R, -y_R) (mod p)
  if (mod(xPrev - lifted.x, p) !== 0n || mod(yPrev + lifted.y, p) !== 0n) {
    throw new Error("Smart attack: [p-1]R mod p != -R; curve/point is not anomalous");
  }
  const dx = mod(lifted.x - xPrev, p2);
  if (dx % p !== 0n) {
    throw new Error("Smart attack: internal lift alignment error (p does not divide dx)");
  }
  // ψ([p]R̃) = -x_3/y_3 ≡ (x_2 - x_1)/(y_2 - y_1) (mod p^2), where y_2 - y_1 ≡ 2 y_R (mod p)
  const phi = mod((dx / p) * modInv(2n * R.y, p), p);
  return { phi, lifted, xPrev, yPrev };
}

/**
 * Smart (1999) 反常椭圆曲线攻击：给定 #E(F_p) = p 与点 P, Q ∈ E(F_p)，
 * 在 O(log p) 时间内求解 d ∈ [0, p-1] 使 [d]P = Q，并做完整 [d]P == Q 校验。
 */
export function eccSmartAttack(opts = {}) {
  const t0 = Date.now();
  const presetKey = String(opts.preset || "custom").trim().toLowerCase();
  const preset = ANOMALOUS_CURVE_PRESETS[presetKey] || null;

  const nonEmpty = (v) => (v !== undefined && v !== null && (typeof v !== "string" || v.trim() !== "") ? v : undefined);
  const pRaw = nonEmpty(opts.p) ?? (preset ? preset.p : undefined);
  const aRaw = nonEmpty(opts.a) ?? (preset ? preset.a : undefined);
  const bRaw = nonEmpty(opts.b) ?? (preset ? preset.b : undefined);
  const p = parseBigIntInput(pRaw, "p");
  const a = mod(parseBigIntInput(aRaw, "a", { allowNegative: true }), p);
  const b = mod(parseBigIntInput(bRaw, "b", { allowNegative: true }), p);
  ecValidateCurve(p, a, b);

  const P = parsePointInput(
    nonEmpty(opts.P),
    nonEmpty(opts.Px) ?? nonEmpty(opts.Gx) ?? (preset ? preset.Gx : undefined),
    nonEmpty(opts.Py) ?? nonEmpty(opts.Gy) ?? (preset ? preset.Gy : undefined),
    "P",
    p
  );
  const Q = parsePointInput(opts.Q, opts.Qx, opts.Qy, "Q", p);

  if (P === null) throw new Error("Base point P cannot be the point at infinity O");
  if (!ecIsOnCurve(P, p, a, b)) throw new Error("Base point P does not lie on curve E(F_p)");
  if (!ecIsOnCurve(Q, p, a, b)) throw new Error("Target point Q does not lie on curve E(F_p)");

  // 严格校验反常条件：[p]P == O 且 [p]Q == O
  if (ecMul(p, P, a, p) !== null) {
    throw new Error("Curve/point is not anomalous: [p]P != O (Smart's attack requires #E(F_p) = p)");
  }
  if (Q !== null && ecMul(p, Q, a, p) !== null) {
    throw new Error("Target point Q does not satisfy [p]Q == O");
  }

  // 平凡边界快速处理
  if (Q === null) {
    return {
      ok: true,
      d: 0n,
      dHex: "0x0",
      p,
      a,
      b,
      pBits: p.toString(2).length,
      P,
      Q,
      liftOffset: [0, 0],
      phiP: 0n,
      phiQ: 0n,
      verified: true,
      elapsedMs: Date.now() - t0,
    };
  }
  if (ecPointEq(Q, P)) {
    return {
      ok: true,
      d: 1n,
      dHex: "0x1",
      p,
      a,
      b,
      pBits: p.toString(2).length,
      P,
      Q,
      liftOffset: [0, 0],
      phiP: 1n,
      phiQ: 1n,
      verified: true,
      elapsedMs: Date.now() - t0,
    };
  }
  if (ecPointEq(Q, ecNeg(P, p))) {
    const d = p - 1n;
    return {
      ok: true,
      d,
      dHex: "0x" + d.toString(16),
      p,
      a,
      b,
      pBits: p.toString(2).length,
      P,
      Q,
      liftOffset: [0, 0],
      phiP: 1n,
      phiQ: p - 1n,
      verified: true,
      elapsedMs: Date.now() - t0,
    };
  }

  const p2 = p * p;
  const maxAttempts = clampBudget(opts.maxLiftAttempts ?? 16, 1, 64);
  const liftPairs = [
    [0, 0], [0, 1], [1, 0], [1, 1], [0, 2], [2, 0], [1, 2], [2, 1],
    [0, 3], [3, 0], [2, 2], [1, 3], [3, 1], [2, 3], [3, 2], [3, 3],
  ];

  for (let idx = 0; idx < maxAttempts; idx++) {
    const [ca, cb] = idx < liftPairs.length ? liftPairs[idx] : [idx % 7, Math.floor(idx / 7) + 1];
    const aLift = mod(a + BigInt(ca) * p, p2);
    const bLift = mod(b + BigInt(cb) * p, p2);
    const logP = smartFormalLogModP(P, p, p2, aLift, bLift);
    if (logP.phi === 0n) {
      // 命中规范提升（canonical lift，[p]P̃ ∈ E_2(Q_p)），切换下一组确定性 (ca, cb)
      continue;
    }
    const logQ = smartFormalLogModP(Q, p, p2, aLift, bLift);
    const d = mod(logQ.phi * modInv(logP.phi, p), p);
    const check = ecMul(d, P, a, p);
    if (!ecPointEq(check, Q)) {
      throw new Error("Smart attack verification failed: [d]P != Q");
    }
    return {
      ok: true,
      d,
      dHex: "0x" + d.toString(16),
      p,
      a,
      b,
      pBits: p.toString(2).length,
      P,
      Q,
      liftOffset: [ca, cb],
      phiP: logP.phi,
      phiQ: logQ.phi,
      verified: true,
      elapsedMs: Date.now() - t0,
    };
  }
  throw new Error(`Smart attack failed to escape canonical lift within ${maxAttempts} deterministic lifts`);
}

// ============================================================
// 3. 算法二：Pohlig–Hellman 光滑阶 ECDLP 攻击
// ============================================================

function ecPointKey(P) {
  return P === null ? "O" : `${P.x.toString(36)},${P.y.toString(36)}`;
}

/** 素数阶子群上的大步小步法（BSGS，带硬预算）。 */
function ecBsgsPrimeOrder(G0, H, q, a, p, maxSteps) {
  if (H === null) return { d: 0n, method: "trivial", steps: 0 };
  if (ecPointEq(H, G0)) return { d: 1n, method: "trivial", steps: 1 };
  if (q <= 64n) {
    let cur = G0;
    for (let i = 1n; i < q; i++) {
      if (ecPointEq(cur, H)) return { d: i, method: "linear", steps: Number(i) };
      cur = ecAdd(cur, G0, a, p);
    }
    throw new Error(`Subgroup DLP failed: H not in <G0> of order ${q}`);
  }
  const m = isqrt(q) + 1n;
  if (m > BigInt(maxSteps)) return null;
  const mNum = Number(m);
  const table = new Map();
  let cur = null;
  for (let j = 0; j < mNum; j++) {
    const key = ecPointKey(cur);
    if (!table.has(key)) table.set(key, BigInt(j));
    cur = ecAdd(cur, G0, a, p);
  }
  const negStep = ecNeg(ecMul(m, G0, a, p), p);
  let gamma = H;
  for (let i = 0; i <= mNum; i++) {
    const hit = table.get(ecPointKey(gamma));
    if (hit !== undefined) {
      const cand = BigInt(i) * m + hit;
      if (cand < q && ecPointEq(ecMul(cand, G0, a, p), H)) {
        return { d: cand, method: "bsgs", steps: mNum + i };
      }
    }
    gamma = ecAdd(gamma, negStep, a, p);
  }
  throw new Error(`BSGS failed to find discrete log in prime-order subgroup q = ${q}`);
}

/**
 * 确定性 r-adding walk Pollard's Rho（零 Math.random()，Brent 判圈，带硬预算），
 * 用于素因子 √q 略超 BSGS 内存上限时作为后备求解器。
 */
function ecPollardRhoPrimeOrder(G0, H, q, a, p, maxSteps) {
  const R = 16;
  const stepA = [];
  const stepB = [];
  const stepP = [];
  // 确定性混合生成 R 组 (a_i, b_i) 与预计算点 [a_i]G0 + [b_i]H
  let seed = (q ^ 0x9e3779b97f4a7c15n) % q || 1n;
  for (let i = 0; i < R; i++) {
    seed = mod(seed * 6364136223846793005n + 1442695040888963407n + BigInt(i), q);
    const ai = seed || 1n;
    seed = mod(seed * 6364136223846793005n + 1442695040888963407n + BigInt(i + 17), q);
    const bi = seed || 1n;
    stepA.push(ai);
    stepB.push(bi);
    stepP.push(ecAdd(ecMul(ai, G0, a, p), ecMul(bi, H, a, p), a, p));
  }

  const walkStep = (st) => {
    const idx = st.P === null ? 0 : Number(st.P.x & 15n);
    return {
      P: ecAdd(st.P, stepP[idx], a, p),
      u: mod(st.u + stepA[idx], q),
      v: mod(st.v + stepB[idx], q),
    };
  };

  let used = 0;
  for (let trial = 1n; trial <= 8n && used < maxSteps; trial++) {
    let tort = { P: ecMul(trial, G0, a, p), u: mod(trial, q), v: 0n };
    let hare = walkStep(tort);
    used++;
    while (used < maxSteps) {
      if (ecPointEq(tort.P, hare.P)) {
        const dv = mod(tort.v - hare.v, q);
        if (dv !== 0n) {
          const du = mod(hare.u - tort.u, q);
          const cand = mod(du * modInv(dv, q), q);
          if (ecPointEq(ecMul(cand, G0, a, p), H)) {
            return { d: cand, method: "pollard-rho", steps: used };
          }
        }
        break;
      }
      tort = walkStep(tort);
      hare = walkStep(walkStep(hare));
      used += 3;
    }
  }
  return null;
}

/** 对小素域曲线（p <= 10^8）用 Hasse 区间 BSGS 确定点 G 的精确阶。 */
function computePointOrderSmall(G, a, p, maxSteps) {
  const s = isqrt(p);
  const lo = p + 1n - 2n * s;
  const hi = p + 1n + 2n * s;
  const span = hi - lo + 1n;
  const m = isqrt(span) + 1n;
  if (m > BigInt(maxSteps)) {
    throw new Error(`Order n is required for p > 10^8 (Hasse BSGS needs ${m} steps > budget ${maxSteps})`);
  }
  const mNum = Number(m);
  const table = new Map();
  let cur = null;
  for (let j = 0; j < mNum; j++) {
    const key = ecPointKey(cur);
    if (!table.has(key)) table.set(key, BigInt(j));
    cur = ecAdd(cur, G, a, p);
  }
  const step = ecMul(m, G, a, p);
  let acc = ecMul(lo, G, a, p);
  for (let i = 0; BigInt(i) * m <= span + m; i++) {
    const hit = table.get(ecPointKey(acc));
    if (hit !== undefined) {
      const cand = lo + BigInt(i) * m - hit;
      if (cand > 0n && ecMul(cand, G, a, p) === null) return cand;
    }
    acc = ecAdd(acc, step, a, p);
  }
  throw new Error("Failed to determine point order within Hasse interval");
}

/** 合并并规范化素因子分解表（若含合数自动继续分解）。 */
function normalizeFactorization(rawFactors, maxSteps) {
  const counts = new Map();
  for (const [base, exp] of rawFactors) {
    if (base < 2n) throw new Error(`Invalid prime factor ${base} (must be >= 2)`);
    if (isProbablePrime(base)) {
      counts.set(base, (counts.get(base) || 0) + exp);
    } else {
      const sub = factorInteger(base, { maxRhoSteps: maxSteps });
      for (const [sp, se] of sub) {
        counts.set(sp, (counts.get(sp) || 0) + se * exp);
      }
    }
  }
  return sortedFactorEntries(counts);
}

/** 将群阶倍数 n 精确缩减为点 G 的确切阶 ord(G) 及其素因子分解。 */
function exactPointOrder(G, n, factors, a, p) {
  if (ecMul(n, G, a, p) !== null) {
    throw new Error(`Invalid group order n = ${n}: [n]G != O`);
  }
  let ord = n;
  const out = [];
  for (const [q, e] of factors) {
    let remE = e;
    while (remE > 0 && ecMul(ord / q, G, a, p) === null) {
      ord /= q;
      remE--;
    }
    if (remE > 0) out.push([q, remE]);
  }
  return { ord, factors: out };
}

/**
 * Pohlig–Hellman 光滑阶 ECDLP 攻击：
 * 分解光滑阶 n = ∏ q_i^{e_i}，逐素数幂子群做 BSGS/Pollard-Rho + p-adic 提升，
 * 最后 CRT 合并并验证 [d]G == Q。
 */
export function eccPohligHellman(opts = {}) {
  const t0 = Date.now();
  const maxSteps = clampBudget(opts.maxSteps ?? DEFAULT_MAX_STEPS, 1000, HARD_MAX_STEPS);

  const p = parseBigIntInput(opts.p, "p");
  const a = mod(parseBigIntInput(opts.a, "a", { allowNegative: true }), p);
  const b = mod(parseBigIntInput(opts.b, "b", { allowNegative: true }), p);
  ecValidateCurve(p, a, b);

  const G = parsePointInput(opts.G ?? opts.P, opts.Gx ?? opts.Px, opts.Gy ?? opts.Py, "G", p);
  const Q = parsePointInput(opts.Q, opts.Qx, opts.Qy, "Q", p);
  if (G === null) throw new Error("Base point G cannot be the point at infinity O");
  if (!ecIsOnCurve(G, p, a, b)) throw new Error("Base point G does not lie on curve E(F_p)");
  if (!ecIsOnCurve(Q, p, a, b)) throw new Error("Target point Q does not lie on curve E(F_p)");

  const parsedFactors = opts.factors != null && String(opts.factors).trim() !== ""
    ? parseFactorList(opts.factors)
    : null;
  let n;
  let factors;
  if (parsedFactors) {
    factors = normalizeFactorization(parsedFactors, maxSteps);
    const prod = factors.reduce((acc, [q, e]) => acc * (q ** BigInt(e)), 1n);
    if (opts.n != null && String(opts.n).trim() !== "") {
      n = parseBigIntInput(opts.n, "n");
      if (prod !== n) {
        throw new Error(`Supplied factors product (${prod}) does not match supplied order n (${n})`);
      }
    } else {
      n = prod;
    }
  } else if (opts.n != null && String(opts.n).trim() !== "") {
    n = parseBigIntInput(opts.n, "n");
    if (n <= 0n) throw new Error("Order n must be positive");
    factors = factorInteger(n, { maxRhoSteps: maxSteps });
  } else if (p <= 100000000n) {
    n = computePointOrderSmall(G, a, p, maxSteps);
    factors = factorInteger(n, { maxRhoSteps: maxSteps });
  } else {
    throw new Error("Missing group order 'n' (or 'factors'); automatic Hasse order search is only enabled for p <= 10^8");
  }

  // 缩减到 G 的精确阶，防止余因子干扰子群投影
  const exact = exactPointOrder(G, n, factors, a, p);
  const nG = exact.ord;
  const gFactors = exact.factors;

  if (Q === null) {
    return {
      ok: true,
      d: 0n,
      dHex: "0x0",
      p,
      a,
      b,
      orderG: nG,
      factors: gFactors,
      subgroups: [],
      verified: true,
      elapsedMs: Date.now() - t0,
    };
  }
  if (ecMul(nG, Q, a, p) !== null) {
    throw new Error(`Target point Q is not in subgroup <G> of order ${nG}: [ord(G)]Q != O`);
  }

  const congruences = [];
  const subgroups = [];
  for (const [q, e] of gFactors) {
    const G0 = ecMul(nG / q, G, a, p);
    if (G0 === null) throw new Error(`Internal order error: [nG/q]G == O for q = ${q}`);
    let xk = 0n;
    let qPow = 1n;
    const digits = [];
    let methodUsed = "bsgs";
    let subSteps = 0;

    for (let j = 0; j < e; j++) {
      const shift = ecAdd(Q, ecNeg(ecMul(xk, G, a, p), p), a, p);
      const qNext = qPow * q;
      const Hj = ecMul(nG / qNext, shift, a, p);
      let solved = ecBsgsPrimeOrder(G0, Hj, q, a, p, maxSteps);
      if (!solved) {
        solved = ecPollardRhoPrimeOrder(G0, Hj, q, a, p, maxSteps);
      }
      if (!solved) {
        throw new Error(
          `Prime factor q = ${q} (${q.toString(2).length}-bit) exceeds BSGS/Pollard-Rho step budget (${maxSteps}); ` +
          `curve order is not smooth enough for configured maxSteps`
        );
      }
      digits.push(solved.d);
      methodUsed = solved.method;
      subSteps += solved.steps;
      xk += solved.d * qPow;
      qPow = qNext;
    }

    // 校验该素数幂子群同余
    const lhsSub = ecMul(nG / qPow, Q, a, p);
    const rhsSub = ecMul(xk, ecMul(nG / qPow, G, a, p), a, p);
    if (!ecPointEq(lhsSub, rhsSub)) {
      throw new Error(`Pohlig-Hellman subgroup verification failed for q^e = ${q}^${e}`);
    }
    congruences.push({ r: xk, m: qPow });
    subgroups.push({ q, e, modulus: qPow, residue: xk, digits, method: methodUsed, steps: subSteps });
  }

  const combined = crt(congruences);
  const d = mod(combined.r, nG);
  if (!ecPointEq(ecMul(d, G, a, p), Q)) {
    throw new Error("Pohlig-Hellman CRT verification failed: [d]G != Q");
  }

  return {
    ok: true,
    d,
    dHex: "0x" + d.toString(16),
    p,
    a,
    b,
    suppliedOrder: n,
    orderG: nG,
    factors: gFactors,
    subgroups,
    verified: true,
    elapsedMs: Date.now() - t0,
  };
}

// ============================================================
// 4. 算法三：MOV (1993) Miller 配对归约攻击 (k = 1, 2)
// ============================================================

/** 素域 F_p 统一域接口（用于 k = 1 Miller 配对）。 */
export function fpContext(p) {
  return {
    k: 1,
    p,
    zero: 0n,
    one: 1n,
    fromFp: (x) => mod(x, p),
    isZero: (x) => x === 0n,
    isOne: (x) => x === 1n,
    eq: (x, y) => x === y,
    add: (x, y) => mod(x + y, p),
    sub: (x, y) => mod(x - y, p),
    neg: (x) => (x === 0n ? 0n : p - x),
    mul: (x, y) => mod(x * y, p),
    sqr: (x) => mod(x * x, p),
    inv: (x) => modInv(x, p),
    pow: (x, e) => modPow(x, e, p),
    sqrt: (x) => sqrtModPrime(x, p),
    key: (x) => x.toString(36),
    format: (x) => x.toString(),
    desc: `F_p (p = ${p})`,
  };
}

/**
 * 二次扩域 F_{p^2} = F_p[u] / (u^2 - delta)：
 * 当 p ≡ 3 (mod 4) 时固定选 delta = -1 (mod p)，即标准 F_p[i]/(i^2 + 1)；
 * 当 p ≡ 1 (mod 4) 时确定性选取最小二次非剩余 delta。
 */
export function fp2Context(p) {
  let delta;
  let varName;
  if ((p & 3n) === 3n) {
    delta = p - 1n; // -1 mod p => i^2 + 1 = 0
    varName = "i";
  } else {
    delta = 2n;
    while (modPow(delta, (p - 1n) >> 1n, p) !== p - 1n) delta++;
    varName = "u";
  }
  const zero = [0n, 0n];
  const one = [1n, 0n];
  const add = (x, y) => [mod(x[0] + y[0], p), mod(x[1] + y[1], p)];
  const sub = (x, y) => [mod(x[0] - y[0], p), mod(x[1] - y[1], p)];
  const neg = (x) => [x[0] === 0n ? 0n : p - x[0], x[1] === 0n ? 0n : p - x[1]];
  const mul = (x, y) => [
    mod(x[0] * y[0] + mod(delta * x[1], p) * y[1], p),
    mod(x[0] * y[1] + x[1] * y[0], p),
  ];
  const sqr = (x) => [
    mod(x[0] * x[0] + mod(delta * x[1], p) * x[1], p),
    mod(2n * x[0] * x[1], p),
  ];
  const inv = (x) => {
    const norm = mod(x[0] * x[0] - mod(delta * x[1], p) * x[1], p);
    if (norm === 0n) throw new Error("F_{p^2}: division by zero");
    const invN = modInv(norm, p);
    return [mod(x[0] * invN, p), mod(-x[1] * invN, p)];
  };
  const pow = (x, eInput) => {
    let e = BigInt(eInput);
    if (e < 0n) {
      x = inv(x);
      e = -e;
    }
    let res = one;
    let base = x;
    while (e > 0n) {
      if (e & 1n) res = mul(res, base);
      base = sqr(base);
      e >>= 1n;
    }
    return res;
  };
  const sqrt = (x) => {
    const [c0, c1] = x;
    if (c0 === 0n && c1 === 0n) return zero;
    if (c1 === 0n) {
      const r0 = sqrtModPrime(c0, p);
      if (r0 !== null) return [r0, 0n];
      const r1 = sqrtModPrime(mod(c0 * modInv(delta, p), p), p);
      return r1 !== null ? [0n, r1] : null;
    }
    const norm = mod(c0 * c0 - mod(delta * c1, p) * c1, p);
    const s = sqrtModPrime(norm, p);
    if (s === null) return null;
    const inv2 = (p + 1n) >> 1n;
    let t = mod((c0 + s) * inv2, p);
    let rx = sqrtModPrime(t, p);
    if (rx === null || rx === 0n) {
      t = mod((c0 - s) * inv2, p);
      rx = sqrtModPrime(t, p);
      if (rx === null || rx === 0n) return null;
    }
    const ry = mod(c1 * modInv(2n * rx, p), p);
    const cand = [rx, ry];
    const sq = sqr(cand);
    return sq[0] === c0 && sq[1] === c1 ? cand : null;
  };

  return {
    k: 2,
    p,
    delta,
    varName,
    zero,
    one,
    fromFp: (x) => [mod(x, p), 0n],
    isZero: (x) => x[0] === 0n && x[1] === 0n,
    isOne: (x) => x[0] === 1n && x[1] === 0n,
    eq: (x, y) => x[0] === y[0] && x[1] === y[1],
    add,
    sub,
    neg,
    mul,
    sqr,
    inv,
    pow,
    sqrt,
    key: (x) => `${x[0].toString(36)}|${x[1].toString(36)}`,
    format: (x) => `${x[0]} + ${x[1]}*${varName}`,
    desc: varName === "i"
      ? `F_{p^2} = F_p[i]/(i^2 + 1)`
      : `F_{p^2} = F_p[u]/(u^2 - ${delta})`,
  };
}

function ecPtEqK(P, Q, K) {
  if (P === null || Q === null) return P === Q;
  return K.eq(P.x, Q.x) && K.eq(P.y, Q.y);
}

function ecNegK(P, K) {
  if (P === null) return null;
  return { x: P.x, y: K.neg(P.y) };
}

function ecAddK(P, Q, aK, K) {
  if (P === null) return Q;
  if (Q === null) return P;
  if (K.eq(P.x, Q.x)) {
    if (K.isZero(K.add(P.y, Q.y))) return null;
    const twoY = K.add(P.y, P.y);
    const threeX2 = K.add(K.add(K.sqr(P.x), K.sqr(P.x)), K.sqr(P.x));
    const lam = K.mul(K.add(threeX2, aK), K.inv(twoY));
    const x3 = K.sub(K.sub(K.sqr(lam), P.x), P.x);
    return { x: x3, y: K.sub(K.mul(lam, K.sub(P.x, x3)), P.y) };
  }
  const lam = K.mul(K.sub(Q.y, P.y), K.inv(K.sub(Q.x, P.x)));
  const x3 = K.sub(K.sub(K.sqr(lam), P.x), Q.x);
  return { x: x3, y: K.sub(K.mul(lam, K.sub(P.x, x3)), P.y) };
}

function ecMulK(kInput, P, aK, K) {
  let k = BigInt(kInput);
  if (P === null || k === 0n) return null;
  let base = P;
  if (k < 0n) {
    base = ecNegK(P, K);
    k = -k;
  }
  let res = null;
  let addend = base;
  while (k > 0n) {
    if (k & 1n) res = ecAddK(res, addend, aK, K);
    addend = ecAddK(addend, addend, aK, K);
    k >>= 1n;
  }
  return res;
}

/** 过 T1, T2 的直线函数 l_{T1,T2}(B) 在点 B 上的求值。 */
function evalLineK(T1, T2, B, aK, K) {
  if (T1 === null || T2 === null || B === null) return K.one;
  if (K.eq(T1.x, T2.x)) {
    if (K.isZero(K.add(T1.y, T2.y))) {
      // 垂线 x - x1
      return K.sub(B.x, T1.x);
    }
    // 切线 y - y1 - lam * (x - x1)
    const twoY = K.add(T1.y, T1.y);
    const x2 = K.sqr(T1.x);
    const threeX2 = K.add(K.add(x2, x2), x2);
    const lam = K.mul(K.add(threeX2, aK), K.inv(twoY));
    return K.sub(K.sub(B.y, T1.y), K.mul(lam, K.sub(B.x, T1.x)));
  }
  const lam = K.mul(K.sub(T2.y, T1.y), K.inv(K.sub(T2.x, T1.x)));
  return K.sub(K.sub(B.y, T1.y), K.mul(lam, K.sub(B.x, T1.x)));
}

/**
 * Miller 算法核心：计算满足 div(f_{n, A}) = n(A) - n(O) 的有理函数在 B 处的取值 f_{n, A}(B)。
 * 若中途遇到零点/极点返回 null。
 */
export function millerEval(nInput, A, B, aK, K) {
  const n = BigInt(nInput);
  if (n <= 0n) throw new Error("millerEval: n must be positive");
  if (A === null || B === null) return null;
  const bits = n.toString(2);
  let T = A;
  let f = K.one;
  for (let i = 1; i < bits.length; i++) {
    const lDbl = evalLineK(T, T, B, aK, K);
    if (K.isZero(lDbl)) return null;
    const T2 = ecAddK(T, T, aK, K);
    let vDbl = K.one;
    if (T2 !== null) {
      vDbl = K.sub(B.x, T2.x);
      if (K.isZero(vDbl)) return null;
    }
    f = K.mul(K.sqr(f), K.mul(lDbl, K.inv(vDbl)));
    T = T2;

    if (bits[i] === "1") {
      const lAdd = evalLineK(T, A, B, aK, K);
      if (K.isZero(lAdd)) return null;
      const T3 = ecAddK(T, A, aK, K);
      let vAdd = K.one;
      if (T3 !== null) {
        vAdd = K.sub(B.x, T3.x);
        if (K.isZero(vAdd)) return null;
      }
      f = K.mul(f, K.mul(lAdd, K.inv(vAdd)));
      T = T3;
    }
  }
  return f;
}

/**
 * Weil 配对 e_n(A, B)（Miller 2004 Theorem 1）：
 * 对线性无关的 A, B ∈ E(K)[n] 直接计算 (-1)^n · f_{n,A}(B) / f_{n,B}(A)；
 * 若发生除子支撑重合且提供偏移点 S，退回移位除子计算。
 */
export function weilPairing(nInput, A, B, aK, K, shiftS = null) {
  const n = BigInt(nInput);
  if (A === null || B === null || ecPtEqK(A, B, K)) return K.one;
  const fAB = millerEval(n, A, B, aK, K);
  const fBA = millerEval(n, B, A, aK, K);
  if (fAB !== null && fBA !== null && !K.isZero(fAB) && !K.isZero(fBA)) {
    let val = K.mul(fAB, K.inv(fBA));
    if ((n & 1n) === 1n) val = K.neg(val);
    return val;
  }
  if (shiftS !== null) {
    const BS = ecAddK(B, shiftS, aK, K);
    const negS = ecNegK(shiftS, K);
    const AS = ecAddK(A, negS, aK, K);
    const n1 = millerEval(n, A, BS, aK, K);
    const d1 = millerEval(n, A, shiftS, aK, K);
    const n2 = millerEval(n, B, AS, aK, K);
    const d2 = millerEval(n, B, negS, aK, K);
    if (n1 && d1 && n2 && d2 && !K.isZero(n1) && !K.isZero(d1) && !K.isZero(n2) && !K.isZero(d2)) {
      const top = K.mul(n1, K.inv(d1));
      const bot = K.mul(n2, K.inv(d2));
      return K.mul(top, K.inv(bot));
    }
  }
  return null;
}

/**
 * 约化 Tate 配对 e_T(A, B) = f_{n, A}(D_B)^((p^k - 1)/n) ∈ μ_n ⊂ K^*。
 */
export function tatePairing(nInput, A, B, aK, K, finalExp, shiftS = null) {
  const n = BigInt(nInput);
  if (A === null || B === null) return K.one;
  if (shiftS === null) {
    const fAB = millerEval(n, A, B, aK, K);
    if (fAB !== null && !K.isZero(fAB)) {
      return K.pow(fAB, finalExp);
    }
  }
  if (shiftS !== null) {
    const BS = ecAddK(B, shiftS, aK, K);
    const n1 = millerEval(n, A, BS, aK, K);
    const d1 = millerEval(n, A, shiftS, aK, K);
    if (n1 !== null && d1 !== null && !K.isZero(n1) && !K.isZero(d1)) {
      return K.pow(K.mul(n1, K.inv(d1)), finalExp);
    }
  }
  return null;
}

/** 在有限域乘法群 K^* 的已知阶子群中用 Pohlig-Hellman + BSGS 求解 g^d = h。 */
function fieldMulBsgs(g, h, q, K, maxSteps) {
  if (K.isOne(h)) return 0n;
  if (K.eq(g, h)) return 1n;
  if (q <= 64n) {
    let cur = g;
    for (let i = 1n; i < q; i++) {
      if (K.eq(cur, h)) return i;
      cur = K.mul(cur, g);
    }
    throw new Error(`Field DLP failed: target not in <g> of order ${q}`);
  }
  const m = isqrt(q) + 1n;
  if (m > BigInt(maxSteps)) {
    throw new Error(
      `Target field F_{p^${K.k}}^* prime subgroup order q = ${q} (${q.toString(2).length}-bit) ` +
      `needs sqrt(q) = ${m} BSGS steps > budget ${maxSteps}`
    );
  }
  const mNum = Number(m);
  const table = new Map();
  let cur = K.one;
  for (let j = 0; j < mNum; j++) {
    const key = K.key(cur);
    if (!table.has(key)) table.set(key, BigInt(j));
    cur = K.mul(cur, g);
  }
  const invStep = K.inv(K.pow(g, m));
  let gamma = h;
  for (let i = 0; i <= mNum; i++) {
    const hit = table.get(K.key(gamma));
    if (hit !== undefined) {
      const cand = BigInt(i) * m + hit;
      if (cand < q && K.eq(K.pow(g, cand), h)) return cand;
    }
    gamma = K.mul(gamma, invStep);
  }
  throw new Error(`Field BSGS failed to solve DLP for prime factor q = ${q}`);
}

function fieldMulDlp(g, h, ord, factors, K, maxSteps) {
  if (ord === 1n) return 0n;
  const congruences = [];
  for (const [q, e] of factors) {
    const g0 = K.pow(g, ord / q);
    let xk = 0n;
    let qPow = 1n;
    const gInv = K.inv(g);
    for (let j = 0; j < e; j++) {
      const qNext = qPow * q;
      const shifted = K.mul(h, K.pow(gInv, xk));
      const hj = K.pow(shifted, ord / qNext);
      const cj = fieldMulBsgs(g0, hj, q, K, maxSteps);
      xk += cj * qPow;
      qPow = qNext;
    }
    congruences.push({ r: xk, m: qPow });
  }
  const { r } = crt(congruences);
  const d = mod(r, ord);
  if (!K.eq(K.pow(g, d), h)) {
    throw new Error("Field DLP verification failed: mu1^d != mu2");
  }
  return d;
}

/** 计算域元素 mu (已知 mu^n = 1) 的确切阶与对应分解。 */
function exactFieldElementOrder(mu, n, factors, K) {
  if (!K.isOne(K.pow(mu, n))) return { ord: 0n, factors: [] };
  let ord = n;
  const out = [];
  for (const [q, e] of factors) {
    let rem = e;
    while (rem > 0 && K.isOne(K.pow(mu, ord / q))) {
      ord /= q;
      rem--;
    }
    if (rem > 0) out.push([q, rem]);
  }
  return { ord, factors: out };
}

/** 在 E(K) 上确定性采样非平凡点 R_0。 */
function sampleCurvePointsK(aK, bK, K, limit = 64) {
  const pts = [];
  if (K.k === 2) {
    for (let c1 = 1n; c1 <= 16n && pts.length < limit; c1++) {
      for (let c0 = 0n; c0 <= 16n && pts.length < limit; c0++) {
        const x = [c0 % K.p, c1 % K.p];
        const x2 = K.sqr(x);
        const rhs = K.add(K.add(K.mul(x2, x), K.mul(aK, x)), bK);
        const y = K.sqrt(rhs);
        if (y !== null && !K.isZero(y)) pts.push({ x, y });
      }
    }
  } else {
    for (let x = 0n; x < BigInt(limit * 8) && pts.length < limit; x++) {
      const xm = x % K.p;
      const rhs = K.add(K.add(K.mul(K.sqr(xm), xm), K.mul(aK, xm)), bK);
      const y = K.sqrt(rhs);
      if (y !== null && !K.isZero(y)) pts.push({ x: xm, y });
    }
  }
  return pts;
}

/** 检测超奇异畸变映射或 k=1 有理自同态，直接构造与 P 线性无关的 n 阶挠点 R。 */
function tryDistortionPoint(PK, a, b, p, K) {
  if (K.k === 2 && b === 0n && (p & 3n) === 3n) {
    // E: y^2 = x^3 + a*x over F_p (p ≡ 3 mod 4), F_{p^2} = F_p[i]/(i^2+1):
    // φ(x, y) = (-x, i*y)
    return { x: K.neg(PK.x), y: K.mul([0n, 1n], PK.y) };
  }
  if (K.k === 2 && a === 0n && p % 3n === 2n) {
    // E: y^2 = x^3 + b over F_p (p ≡ 2 mod 3):
    // 找三次本原单位根 ζ_3 ∈ F_{p^2}: ζ_3 = (-1 + sqrt(-3)) / 2
    const sqrtM3 = K.sqrt(K.fromFp(mod(-3n, p)));
    if (sqrtM3 !== null) {
      const inv2 = K.fromFp((p + 1n) >> 1n);
      const zeta3 = K.mul(K.add(K.fromFp(p - 1n), sqrtM3), inv2);
      if (!K.isOne(zeta3) && K.isOne(K.mul(K.sqr(zeta3), zeta3))) {
        return { x: K.mul(zeta3, PK.x), y: PK.y };
      }
    }
  }
  if (K.k === 1 && b === 0n && (p & 3n) === 1n) {
    // E: y^2 = x^3 + a*x over F_p (p ≡ 1 mod 4): sqrt(-1) ∈ F_p
    const iFp = sqrtModPrime(p - 1n, p);
    if (iFp !== null) {
      return { x: K.neg(PK.x), y: K.mul(iFp, PK.y) };
    }
  }
  return null;
}

/** 将 E(K) 上任意点 R（已知 [M]R = O）精确投影到 n-挠子群 E(K)[n]，避免 E(K)[n] ≅ (Z/nZ)^2 时误乘 M/n 归零。 */
function projectToNTorsionK(R, extOrder, n, nFactors, aK, K) {
  let mCoprime = extOrder;
  const nPrimes = [];
  for (const [q, e] of nFactors) {
    let f = 0;
    while (mCoprime % q === 0n) {
      mCoprime /= q;
      f++;
    }
    nPrimes.push([q, e, f]);
  }
  let pt = ecMulK(mCoprime, R, aK, K);
  if (pt === null) return null;
  // 此时 pt 的阶仅含 n 的素因子，求其精确阶再除掉超过 q^e 的多余幂次
  let ord = extOrder / mCoprime;
  let extraMul = 1n;
  for (const [q, e, f] of nPrimes) {
    let g = f;
    while (g > 0 && ecMulK(ord / q, pt, aK, K) === null) {
      ord /= q;
      g--;
    }
    if (g > e) {
      extraMul *= q ** BigInt(g - e);
    }
  }
  if (extraMul > 1n) pt = ecMulK(extraMul, pt, aK, K);
  if (pt === null || ecMulK(n, pt, aK, K) !== null) return null;
  return pt;
}

/**
 * MOV (Menezes–Okamoto–Vanstone, 1993) 配对归约攻击：
 * 使用真正的 Miller 算法（Weil 或 Reduced Tate 配对）在 F_{p^k} (k ∈ {1, 2}) 上将
 * ECDLP (P, Q) 映射为 μ_1 = e(P, R), μ_2 = e(Q, R) ∈ F_{p^k}^*，
 * 求解有限域乘法群 DLP 并验证 [d]P == Q。
 */
export function eccMovAttack(opts = {}) {
  const t0 = Date.now();
  const maxSteps = clampBudget(opts.maxSteps ?? DEFAULT_MAX_STEPS, 1000, HARD_MAX_STEPS);
  const pairingPref = String(opts.pairing || "auto").trim().toLowerCase();
  if (!["auto", "weil", "tate"].includes(pairingPref)) {
    throw new Error(`Unsupported pairing "${opts.pairing}" (expected "auto", "weil", or "tate")`);
  }

  const p = parseBigIntInput(opts.p, "p");
  const a = mod(parseBigIntInput(opts.a, "a", { allowNegative: true }), p);
  const b = mod(parseBigIntInput(opts.b, "b", { allowNegative: true }), p);
  ecValidateCurve(p, a, b);

  const P = parsePointInput(opts.P ?? opts.G, opts.Px ?? opts.Gx, opts.Py ?? opts.Gy, "P", p);
  const Q = parsePointInput(opts.Q, opts.Qx, opts.Qy, "Q", p);
  if (P === null) throw new Error("Base point P cannot be the point at infinity O");
  if (!ecIsOnCurve(P, p, a, b)) throw new Error("Base point P does not lie on curve E(F_p)");
  if (!ecIsOnCurve(Q, p, a, b)) throw new Error("Target point Q does not lie on curve E(F_p)");

  const isKnownSupersingular =
    (b === 0n && (p & 3n) === 3n) ||
    (a === 0n && p % 3n === 2n);

  let curveOrder = null;
  if (opts.curveOrder != null && String(opts.curveOrder).trim() !== "") {
    curveOrder = parseBigIntInput(opts.curveOrder, "curveOrder");
  } else if (isKnownSupersingular) {
    curveOrder = p + 1n;
  }

  let nInput;
  if (opts.n != null && String(opts.n).trim() !== "") {
    nInput = parseBigIntInput(opts.n, "n");
  } else if (curveOrder !== null) {
    nInput = curveOrder;
  } else if (p <= 100000000n) {
    nInput = computePointOrderSmall(P, a, p, maxSteps);
  } else {
    throw new Error("Missing base point order 'n' (cannot infer automatically for non-supersingular p > 10^8)");
  }

  const rawFactors = opts.factors != null && String(opts.factors).trim() !== ""
    ? normalizeFactorization(parseFactorList(opts.factors), maxSteps)
    : factorInteger(nInput, { maxRhoSteps: maxSteps });

  const exact = exactPointOrder(P, nInput, rawFactors, a, p);
  const n = exact.ord;
  const nFactors = exact.factors;

  if (n === 1n) throw new Error("Base point P has trivial order 1");
  if (gcd(n, p) !== 1n) {
    throw new Error(`Order n = ${n} is not coprime to p = ${p} (anomalous case; use eccSmartAttack instead)`);
  }
  if (Q === null) {
    return {
      ok: true,
      d: 0n,
      dHex: "0x0",
      p,
      a,
      b,
      n,
      embeddingDegree: (p - 1n) % n === 0n ? 1 : (p * p - 1n) % n === 0n ? 2 : -1,
      pairingUsed: pairingPref === "auto" ? "weil" : pairingPref,
      verified: true,
      elapsedMs: Date.now() - t0,
    };
  }
  if (ecMul(n, Q, a, p) !== null) {
    throw new Error(`Target point Q is not in subgroup <P> of order ${n}: [n]Q != O`);
  }

  // 计算嵌入度 k = ord_n(p)
  let k = -1;
  let pk = 1n;
  for (let cand = 1; cand <= 12; cand++) {
    pk = (pk * p) % n;
    if (pk === 1n) {
      k = cand;
      break;
    }
  }
  if (k !== 1 && k !== 2) {
    throw new Error(
      `MOV attack requires embedding degree k ∈ {1, 2}; observed k = ${k > 0 ? k : "> 12"} ` +
      `(curve is not vulnerable to k ≤ 2 pairing reduction)`
    );
  }

  const K = k === 1 ? fpContext(p) : fp2Context(p);
  const aK = K.fromFp(a);
  const bK = K.fromFp(b);
  const PK = { x: K.fromFp(P.x), y: K.fromFp(P.y) };
  const QK = { x: K.fromFp(Q.x), y: K.fromFp(Q.y) };
  const fieldOrder = k === 1 ? p - 1n : p * p - 1n;
  const finalExp = fieldOrder / n;

  // 若已知 #E(F_p) = N，由 Weil 定理得 #E(F_{p^2}) = N · (2p + 2 - N)
  const extGroupOrder = k === 1
    ? (curveOrder || null)
    : (curveOrder !== null ? curveOrder * (2n * p + 2n - curveOrder) : null);

  // 准备候选辅助点 R 列表与偏移点 S 列表
  const sampled = sampleCurvePointsK(aK, bK, K, 48);
  const distortionR = tryDistortionPoint(PK, a, b, p, K);
  const candidateRs = [];
  if (distortionR && ecMulK(n, distortionR, aK, K) === null && !ecPtEqK(distortionR, PK, K)) {
    candidateRs.push({ R: distortionR, source: "distortion-map", isNTorsion: true });
  }
  for (const pt of sampled) {
    if (ecPtEqK(pt, PK, K) || ecPtEqK(pt, ecNegK(PK, K), K)) continue;
    candidateRs.push({ R: pt, source: `sampled-${K.k === 2 ? "Fp2" : "Fp"}`, isNTorsion: false });
  }
  if (k === 1) {
    // k=1 循环群上 Tate 自配对 e_T(P, P) 可非退化
    candidateRs.push({ R: PK, source: "self-tate", isNTorsion: true });
  }

  const pairingOrder = pairingPref === "auto"
    ? (distortionR ? ["weil", "tate"] : ["tate", "weil"])
    : [pairingPref];

  const congruences = [];
  let coveredMod = 1n;
  let chosenPairing = null;
  let primaryTrace = null;

  for (const pMode of pairingOrder) {
    if (coveredMod === n) break;
    for (const item of candidateRs) {
      if (coveredMod === n) break;
      let R = item.R;
      if (pMode === "weil") {
        // Weil 配对要求 R ∈ E(K)[n]
        if (!item.isNTorsion) {
          if (extGroupOrder !== null && extGroupOrder % n === 0n) {
            const proj = projectToNTorsionK(R, extGroupOrder, n, nFactors, aK, K);
            if (proj === null) continue;
            R = proj;
          } else if (ecMulK(n, R, aK, K) !== null) {
            continue;
          }
        }
      }

      let mu1 = null;
      let mu2 = null;
      if (pMode === "weil") {
        mu1 = weilPairing(n, PK, R, aK, K, null);
        mu2 = mu1 ? weilPairing(n, QK, R, aK, K, null) : null;
        if (mu1 === null || mu2 === null) {
          for (const S of sampled) {
            mu1 = weilPairing(n, PK, R, aK, K, S);
            mu2 = mu1 ? weilPairing(n, QK, R, aK, K, S) : null;
            if (mu1 !== null && mu2 !== null) break;
          }
        }
      } else {
        mu1 = tatePairing(n, PK, R, aK, K, finalExp, null);
        mu2 = mu1 ? tatePairing(n, QK, R, aK, K, finalExp, null) : null;
        if (mu1 === null || mu2 === null) {
          for (const S of sampled) {
            mu1 = tatePairing(n, PK, R, aK, K, finalExp, S);
            mu2 = mu1 ? tatePairing(n, QK, R, aK, K, finalExp, S) : null;
            if (mu1 !== null && mu2 !== null) break;
          }
        }
      }

      if (mu1 === null || mu2 === null || K.isOne(mu1)) continue;
      const ordInfo = exactFieldElementOrder(mu1, n, nFactors, K);
      if (ordInfo.ord <= 1n) continue;
      // 跳过不能扩展已覆盖模数的新 R
      const newLcm = (coveredMod / gcd(coveredMod, ordInfo.ord)) * ordInfo.ord;
      if (newLcm === coveredMod) continue;

      const dPart = fieldMulDlp(mu1, mu2, ordInfo.ord, ordInfo.factors, K, maxSteps);
      congruences.push({ r: dPart, m: ordInfo.ord });
      coveredMod = newLcm;
      chosenPairing = pMode;
      if (!primaryTrace) {
        primaryTrace = {
          pairing: pMode,
          rSource: item.source,
          R: { x: K.format(R.x), y: K.format(R.y) },
          mu1: K.format(mu1),
          mu2: K.format(mu2),
          muOrder: ordInfo.ord,
        };
      }
    }
  }

  if (coveredMod !== n || congruences.length === 0) {
    throw new Error(
      `MOV ${pairingPref} pairing could not span full order n = ${n} (covered ${coveredMod}); ` +
      (pairingPref === "weil" && k === 1
        ? `note: if E(F_p)[n] is cyclic, try pairing="tate" or supply curveOrder.`
        : `supply curveOrder or try pairing="tate".`)
    );
  }

  const combined = crt(congruences);
  const d = mod(combined.r, n);
  if (!ecPointEq(ecMul(d, P, a, p), Q)) {
    throw new Error("MOV attack verification failed: [d]P != Q");
  }

  return {
    ok: true,
    d,
    dHex: "0x" + d.toString(16),
    p,
    a,
    b,
    n,
    embeddingDegree: k,
    fieldDesc: K.desc,
    pairingUsed: chosenPairing,
    trace: primaryTrace,
    congruencesCount: congruences.length,
    verified: true,
    elapsedMs: Date.now() - t0,
  };
}

// ============================================================
// 5. 算法四：Poly1305 Nonce 复用攻击（RFC 8439 密钥恢复与标签伪造）
// ============================================================

function hexToBytesStrict(val, name, expectedLen = null, allowEmpty = false) {
  let s = String(val == null ? "" : val).trim();
  s = s.replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (s === "") {
    if (allowEmpty) return new Uint8Array(0);
    throw new Error(`${name} cannot be empty (hex required)`);
  }
  if (!/^[0-9a-fA-F]+$/.test(s)) {
    throw new Error(`${name} contains non-hex characters`);
  }
  if (s.length % 2 !== 0) {
    throw new Error(`${name} hex length must be even (got ${s.length})`);
  }
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  if (expectedLen !== null && out.length !== expectedLen) {
    throw new Error(`${name} must be exactly ${expectedLen} bytes (${expectedLen * 2} hex), got ${out.length} bytes`);
  }
  return out;
}

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function leBytesToBigInt(bytes) {
  let v = 0n;
  for (let i = bytes.length - 1; i >= 0; i--) {
    v = (v << 8n) | BigInt(bytes[i]);
  }
  return v;
}

function bigIntToLe16Bytes(v) {
  const out = new Uint8Array(16);
  let x = v & (TWO128 - 1n);
  for (let i = 0; i < 16; i++) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

function le64Bytes(len) {
  const out = new Uint8Array(8);
  let v = BigInt(len);
  for (let i = 0; i < 8; i++) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

/** 构造 RFC 8439 §2.8 AEAD_CHACHA20_POLY1305 的 Poly1305 MAC 输入字节串。 */
export function poly1305BuildAeadMacData(aadBytes, ctBytes) {
  const aad = aadBytes instanceof Uint8Array ? aadBytes : new Uint8Array(aadBytes || []);
  const ct = ctBytes instanceof Uint8Array ? ctBytes : new Uint8Array(ctBytes || []);
  const aadPad = (16 - (aad.length % 16)) % 16;
  const ctPad = (16 - (ct.length % 16)) % 16;
  const buf = new Uint8Array(aad.length + aadPad + ct.length + ctPad + 16);
  let off = 0;
  buf.set(aad, off); off += aad.length + aadPad;
  buf.set(ct, off); off += ct.length + ctPad;
  buf.set(le64Bytes(aad.length), off); off += 8;
  buf.set(le64Bytes(ct.length), off);
  return buf;
}

/** 将消息字节按 RFC 8439 §2.5 拆块为多项式 P(x) = Σ c_i x^{q+1-i} ∈ F_{2^130-5}[x]。 */
export function poly1305MsgToPoly(msgBytes, maxDeg = HARD_MAX_POLY_DEG) {
  const msg = msgBytes instanceof Uint8Array ? msgBytes : new Uint8Array(msgBytes || []);
  const numBlocks = Math.ceil(msg.length / 16);
  if (numBlocks > maxDeg) {
    throw new Error(`Poly1305 message block count (${numBlocks}) exceeds safety budget (${maxDeg} blocks)`);
  }
  if (numBlocks === 0) return [];
  // poly[deg] 对应 x^deg 系数；常数项 poly[0] = 0
  const poly = new Array(numBlocks + 1).fill(0n);
  for (let b = 0; b < numBlocks; b++) {
    const start = b * 16;
    const end = Math.min(start + 16, msg.length);
    const slice = msg.subarray(start, end);
    const ci = (leBytesToBigInt(slice) + (1n << BigInt((end - start) * 8))) % P1305;
    poly[numBlocks - b] = ci;
  }
  return polyTrim(poly);
}

/** 在 r 处求值多项式 P(r) mod p（Horner 法）。 */
export function poly1305EvalPoly(poly, r, p = P1305) {
  let acc = 0n;
  for (let i = poly.length - 1; i >= 0; i--) {
    acc = (acc * r + poly[i]) % p;
  }
  return acc < 0n ? acc + p : acc;
}

// ---- F_p[x] 多项式运算与确定性 Cantor–Zassenhaus 全根求解器 ----

function polyTrim(a) {
  let hi = a.length - 1;
  while (hi >= 0 && a[hi] === 0n) hi--;
  return hi < 0 ? [] : a.slice(0, hi + 1);
}

function polySub(a, b, p) {
  const n = Math.max(a.length, b.length);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = mod((i < a.length ? a[i] : 0n) - (i < b.length ? b[i] : 0n), p);
  }
  return polyTrim(out);
}

function polyMakeMonic(a, p) {
  const t = polyTrim(a);
  if (t.length === 0) return [];
  const lead = t[t.length - 1];
  if (lead === 1n) return t;
  const invLead = modInv(lead, p);
  return t.map((c) => (c * invLead) % p);
}

function polyMul(a, b, p) {
  if (a.length === 0 || b.length === 0) return [];
  const out = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    if (ai === 0n) continue;
    for (let j = 0; j < b.length; j++) {
      out[i + j] = (out[i + j] + ai * b[j]) % p;
    }
  }
  return polyTrim(out);
}

function polyDivMod(a, b, p) {
  let r = polyTrim(a);
  const d = polyTrim(b);
  if (d.length === 0) throw new Error("Polynomial division by zero");
  const degD = d.length - 1;
  if (r.length - 1 < degD) return { q: [], r };
  const invLead = d[degD] === 1n ? 1n : modInv(d[degD], p);
  const q = new Array(r.length - degD).fill(0n);
  for (let i = r.length - 1; i >= degD; i--) {
    const c = r[i];
    if (c === 0n) continue;
    const factor = invLead === 1n ? c : (c * invLead) % p;
    q[i - degD] = factor;
    for (let j = 0; j <= degD; j++) {
      r[i - degD + j] = mod(r[i - degD + j] - factor * d[j], p);
    }
  }
  return { q: polyTrim(q), r: polyTrim(r) };
}

function polyGcd(a, b, p) {
  let x = polyTrim(a);
  let y = polyTrim(b);
  while (y.length > 0) {
    const { r } = polyDivMod(x, y, p);
    x = y;
    y = r;
  }
  return polyMakeMonic(x, p);
}

/** O(d) 计算 (P(x) · (x + shift)) mod modPoly（modPoly 为首一多项式）。 */
function polyMulLinearMod(P, shift, modPoly, p) {
  const deg = modPoly.length - 1;
  if (P.length === 0 || deg <= 0) return [];
  const res = new Array(deg + 1).fill(0n);
  for (let i = 0; i < P.length; i++) {
    if (shift !== 0n) res[i] = (res[i] + P[i] * shift) % p;
    res[i + 1] = (res[i + 1] + P[i]) % p;
  }
  const top = res[deg];
  if (top !== 0n) {
    for (let i = 0; i < deg; i++) {
      res[i] = mod(res[i] - top * modPoly[i], p);
    }
    res[deg] = 0n;
  }
  return polyTrim(res);
}

/** 计算 (x + shift)^exp mod modPoly（modPoly 为首一多项式，利用 O(d) 线性移位乘法加速）。 */
function polyPowLinearMod(shift, exp, modPoly, p) {
  const deg = modPoly.length - 1;
  if (deg <= 0) return [];
  if (deg === 1) {
    const root = mod(-modPoly[0], p);
    return [modPow(mod(root + shift, p), exp, p)];
  }
  const bits = exp.toString(2);
  let res = [mod(shift, p), 1n]; // x + shift
  for (let i = 1; i < bits.length; i++) {
    res = polyDivMod(polyMul(res, res, p), modPoly, p).r;
    if (bits[i] === "1") {
      res = polyMulLinearMod(res, shift, modPoly, p);
    }
  }
  return res;
}

/**
 * 确定性 Cantor–Zassenhaus 算法：求 f(x) ∈ F_p[x] 在 F_p 中的全部互异根。
 * 零 Math.random()；使用确定性 LCG 偏移序列 + 二次求根快路径。
 */
export function fpPolyRoots(fInput, p = P1305) {
  let f = polyMakeMonic(fInput, p);
  if (f.length <= 1) return [];
  const roots = new Set();

  // 1) 提取根 x = 0
  let zeroShift = 0;
  while (zeroShift < f.length && f[zeroShift] === 0n) zeroShift++;
  if (zeroShift > 0) {
    roots.add(0n);
    f = f.slice(zeroShift);
    if (f.length <= 1) return [...roots];
  }

  // 2) 一次多项式直接求解
  if (f.length === 2) {
    roots.add(mod(-f[0], p));
    return [...roots];
  }

  // 3) g(x) = gcd(f(x), x^p - x) 提取所有 F_p 一次因子的乘积（自动去重根）
  const xp = polyPowLinearMod(0n, p, f, p);
  const xpx = polySub(xp, [0n, 1n], p);
  let g = polyGcd(f, xpx, p);
  if (g.length <= 1) return [...roots];

  const halfP = (p - 1n) >> 1n;
  const queue = [g];
  let seed = 0x517cc1b727220a95n;
  let splitOps = 0;
  const MAX_SPLIT_OPS = 256;

  while (queue.length > 0) {
    const cur = polyMakeMonic(queue.pop(), p);
    const deg = cur.length - 1;
    if (deg <= 0) continue;
    if (deg === 1) {
      roots.add(mod(-cur[0], p));
      continue;
    }
    if (deg === 2) {
      // 首一二次式 x^2 + b x + c = 0 (mod p) 直接公式求根
      const c = cur[0];
      const b = cur[1];
      const disc = mod(b * b - 4n * c, p);
      const sq = sqrtModPrime(disc, p);
      if (sq !== null) {
        const inv2 = (p + 1n) >> 1n;
        roots.add(mod((-b + sq) * inv2, p));
        roots.add(mod((-b - sq) * inv2, p));
      }
      continue;
    }

    // deg >= 3：确定性 Cantor–Zassenhaus 分裂 gcd(cur, (x + a)^((p-1)/2) - 1)
    let split = false;
    while (splitOps < MAX_SPLIT_OPS) {
      splitOps++;
      seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 128n) - 1n);
      const shift = mod(seed + BigInt(splitOps), p);
      const pw = polyPowLinearMod(shift, halfP, cur, p);
      const h = polySub(pw, [1n], p);
      const d = polyGcd(cur, h, p);
      const degD = d.length - 1;
      if (degD > 0 && degD < deg) {
        const { q } = polyDivMod(cur, d, p);
        queue.push(d, polyMakeMonic(q, p));
        split = true;
        break;
      }
    }
    if (!split) {
      throw new Error(`Cantor-Zassenhaus splitting exceeded deterministic budget (${MAX_SPLIT_OPS})`);
    }
  }

  // 逐根回代验算
  const verifiedRoots = [];
  for (const r of roots) {
    if (poly1305EvalPoly(fInput, r, p) === 0n) {
      verifiedRoots.push(r);
    }
  }
  verifiedRoots.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  return verifiedRoots;
}

function parseMessageBytes(val, format, name, allowEmpty = false) {
  if (val instanceof Uint8Array) return val;
  if (format === "utf8" || format === "text") {
    const s = String(val == null ? "" : val);
    if (!allowEmpty && s.length === 0) throw new Error(`${name} cannot be empty`);
    return new TextEncoder().encode(s);
  }
  return hexToBytesStrict(val, name, null, allowEmpty);
}

/**
 * RFC 8439 Poly1305 Nonce 复用攻击（Forbidden Attack）：
 * 给定同一一次性密钥 (r, s) 下的两组 (msg1/ct1+aad1, tag1) 与 (msg2/ct2+aad2, tag2)，
 * 枚举 k ∈ {-4..4} 在 F_{2^130-5}[x] 上求全根、按 RFC 8439 clamp 掩码筛选并经 poly1305Mac 复核，
 * 恢复 (r, s) 并为任意目标消息伪造合法 16 字节 Poly1305 tag。
 */
export function poly1305NonceReuse(opts = {}) {
  const t0 = Date.now();
  const mode = String(opts.mode || "raw").trim().toLowerCase();
  if (mode !== "raw" && mode !== "aead") {
    throw new Error(`Unsupported mode "${opts.mode}" (expected "raw" or "aead")`);
  }
  const inputFormat = String(opts.inputFormat || "hex").trim().toLowerCase();
  if (!["hex", "utf8", "text"].includes(inputFormat)) {
    throw new Error(`Unsupported inputFormat "${opts.inputFormat}" (expected "hex" or "utf8")`);
  }
  const maxPolyDeg = clampBudget(opts.maxPolyDegree ?? DEFAULT_MAX_POLY_DEG, 4, HARD_MAX_POLY_DEG);

  const tag1 = opts.tag1 instanceof Uint8Array ? opts.tag1 : hexToBytesStrict(opts.tag1, "tag1", 16, false);
  const tag2 = opts.tag2 instanceof Uint8Array ? opts.tag2 : hexToBytesStrict(opts.tag2, "tag2", 16, false);
  if (tag1.length !== 16 || tag2.length !== 16) {
    throw new Error("tag1 and tag2 must each be exactly 16 bytes");
  }

  let M1, M2;
  let M3 = null, tag3 = null;
  let MTarget = null;

  if (mode === "raw") {
    M1 = parseMessageBytes(opts.msg1, inputFormat, "msg1", true);
    M2 = parseMessageBytes(opts.msg2, inputFormat, "msg2", true);
    if (opts.tag3 != null && String(opts.tag3).trim() !== "") {
      tag3 = opts.tag3 instanceof Uint8Array ? opts.tag3 : hexToBytesStrict(opts.tag3, "tag3", 16, false);
      M3 = parseMessageBytes(opts.msg3, inputFormat, "msg3", true);
    }
    if (opts.targetMsg != null && (opts.targetMsg instanceof Uint8Array || String(opts.targetMsg) !== "")) {
      MTarget = parseMessageBytes(opts.targetMsg, inputFormat, "targetMsg", true);
    }
  } else {
    const ct1 = opts.ct1 instanceof Uint8Array ? opts.ct1 : hexToBytesStrict(opts.ct1 ?? opts.msg1, "ct1", null, true);
    const aad1 = opts.aad1 instanceof Uint8Array ? opts.aad1 : hexToBytesStrict(opts.aad1, "aad1", null, true);
    const ct2 = opts.ct2 instanceof Uint8Array ? opts.ct2 : hexToBytesStrict(opts.ct2 ?? opts.msg2, "ct2", null, true);
    const aad2 = opts.aad2 instanceof Uint8Array ? opts.aad2 : hexToBytesStrict(opts.aad2, "aad2", null, true);
    M1 = poly1305BuildAeadMacData(aad1, ct1);
    M2 = poly1305BuildAeadMacData(aad2, ct2);
    if (opts.tag3 != null && String(opts.tag3).trim() !== "") {
      tag3 = opts.tag3 instanceof Uint8Array ? opts.tag3 : hexToBytesStrict(opts.tag3, "tag3", 16, false);
      const ct3 = opts.ct3 instanceof Uint8Array ? opts.ct3 : hexToBytesStrict(opts.ct3 ?? opts.msg3, "ct3", null, true);
      const aad3 = opts.aad3 instanceof Uint8Array ? opts.aad3 : hexToBytesStrict(opts.aad3, "aad3", null, true);
      M3 = poly1305BuildAeadMacData(aad3, ct3);
    }
    const hasTargetCt = opts.targetCt != null && (opts.targetCt instanceof Uint8Array || String(opts.targetCt).trim() !== "");
    const hasTargetAad = opts.targetAad != null && (opts.targetAad instanceof Uint8Array || String(opts.targetAad).trim() !== "");
    const hasTargetMsg = opts.targetMsg != null && (opts.targetMsg instanceof Uint8Array || String(opts.targetMsg).trim() !== "");
    if (hasTargetCt || hasTargetAad || hasTargetMsg) {
      const tCt = opts.targetCt instanceof Uint8Array
        ? opts.targetCt
        : hexToBytesStrict(opts.targetCt ?? opts.targetMsg, "targetCt", null, true);
      const tAad = opts.targetAad instanceof Uint8Array
        ? opts.targetAad
        : hexToBytesStrict(opts.targetAad, "targetAad", null, true);
      MTarget = poly1305BuildAeadMacData(tAad, tCt);
    }
  }

  const P1 = poly1305MsgToPoly(M1, maxPolyDeg);
  const P2 = poly1305MsgToPoly(M2, maxPolyDeg);
  const diffPoly = polySub(P1, P2, P1305);
  if (diffPoly.length <= 1) {
    throw new Error(
      "Message 1 and Message 2 yield identical Poly1305 polynomials (P1 - P2 ≡ 0); " +
      "two distinct messages under the same (r, s) are required to recover r"
    );
  }

  const t1 = leBytesToBigInt(tag1);
  const t2 = leBytesToBigInt(tag2);
  const seenKey = new Set();
  const candidates = [];
  let rootsScanned = 0;

  for (let k = -4; k <= 4; k++) {
    const rhs = mod(t1 - t2 + BigInt(k) * TWO128, P1305);
    const fk = diffPoly.slice();
    fk[0] = mod((fk[0] || 0n) - rhs, P1305);
    const roots = fpPolyRoots(fk, P1305);
    rootsScanned += roots.length;

    for (const r of roots) {
      // RFC 8439 §2.5 clamped-r mask check
      if (r >= TWO128 || (r & POLY1305_CLAMP_MASK) !== r) continue;
      const a1 = poly1305EvalPoly(P1, r, P1305);
      const s = mod(t1 - a1, TWO128);
      const rBytes = bigIntToLe16Bytes(r);
      const sBytes = bigIntToLe16Bytes(s);
      const otk = new Uint8Array(32);
      otk.set(rBytes, 0);
      otk.set(sBytes, 16);

      // 权威复核：使用项目现行 RFC 8439 poly1305Mac 验证两条 (及可选第三条) tag
      const check1 = poly1305Mac(M1, otk);
      const check2 = poly1305Mac(M2, otk);
      if (!bytesEqual(check1, tag1) || !bytesEqual(check2, tag2)) continue;
      if (M3 !== null && tag3 !== null) {
        if (!bytesEqual(poly1305Mac(M3, otk), tag3)) continue;
      }

      const rHex = bytesToHex(rBytes);
      const sHex = bytesToHex(sBytes);
      const otkHex = rHex + sHex;
      if (seenKey.has(otkHex)) continue;
      seenKey.add(otkHex);

      let forgedTag = null;
      let forgedTagHex = null;
      if (MTarget !== null) {
        forgedTag = poly1305Mac(MTarget, otk);
        // 双轨交叉验证：BigInt 多项式求值与 limb 实现 poly1305Mac 逐字节一致
        const PTarget = poly1305MsgToPoly(MTarget, maxPolyDeg);
        const aTarget = poly1305EvalPoly(PTarget, r, P1305);
        const tTargetBytes = bigIntToLe16Bytes(mod(aTarget + s, TWO128));
        if (!bytesEqual(forgedTag, tTargetBytes)) {
          throw new Error("Internal consistency error: forged tag mismatch between BigInt and poly1305Mac");
        }
        forgedTagHex = bytesToHex(forgedTag);
      }

      candidates.push({
        r,
        s,
        rHex,
        sHex,
        otkHex,
        carryK: k,
        forgedTagHex,
      });
    }
  }

  if (candidates.length === 0) {
    throw new Error(
      "No valid RFC 8439 clamped (r, s) key recovered: tags are tampered, mismatched, or produced under different one-time keys"
    );
  }

  const primary = candidates[0];
  return {
    ok: true,
    mode,
    polyDegree: diffPoly.length - 1,
    rootsScanned,
    candidates,
    r: primary.r,
    s: primary.s,
    rHex: primary.rHex,
    sHex: primary.sHex,
    otkHex: primary.otkHex,
    carryK: primary.carryK,
    forgedTagHex: primary.forgedTagHex,
    verified: true,
    elapsedMs: Date.now() - t0,
  };
}

// ============================================================
// 6. Op 包装器与声明式注册（metadataVersion: 1, actionKind: "attack"）
// ============================================================

function parseJsonOrEmpty(text) {
  const s = String(text == null ? "" : text).trim();
  if (!s) return null;
  if (s.startsWith("{")) {
    try {
      const obj = JSON.parse(s);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
    } catch {
      throw new Error("Main input starts with '{' but is not valid JSON");
    }
  }
  return null;
}

function mergeOpts(text, params) {
  const fromText = parseJsonOrEmpty(text) || {};
  const merged = { ...fromText };
  for (const [k, v] of Object.entries(params || {})) {
    if (k === "preset" && v === "custom" && typeof fromText.preset === "string" && fromText.preset && fromText.preset !== "custom") {
      continue;
    }
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      merged[k] = v;
    } else if (!(k in merged)) {
      merged[k] = v;
    }
  }
  return merged;
}

function smartRun(text, p = {}) {
  const opts = mergeOpts(text, p);
  const res = eccSmartAttack(opts);
  if (opts.outputFormat === "json") {
    return JSON.stringify({
      ok: res.ok,
      attack: "eccSmartAttack",
      pBits: res.pBits,
      d: res.d.toString(),
      dHex: res.dHex,
      liftOffset: res.liftOffset,
      phiP: res.phiP.toString(),
      phiQ: res.phiQ.toString(),
      verified: res.verified,
    }, null, 2);
  }
  return [
    "Smart (1999) Anomalous Curve Attack (#E(F_p) = p)",
    `Prime p (${res.pBits}-bit): 0x${res.p.toString(16)}`,
    `Curve: y^2 = x^3 + 0x${res.a.toString(16)}*x + 0x${res.b.toString(16)}`,
    `Hensel Lift Offset (ca, cb): (${res.liftOffset[0]}, ${res.liftOffset[1]})`,
    `Formal Group Log phi(P) mod p: 0x${res.phiP.toString(16)}`,
    `Formal Group Log phi(Q) mod p: 0x${res.phiQ.toString(16)}`,
    `Recovered d (dec): ${res.d.toString()}`,
    `Recovered d (hex): ${res.dHex}`,
    `Verification [d]P == Q: ${res.verified ? "PASS" : "FAIL"}`,
  ].join("\n");
}

function pohligRun(text, p = {}) {
  const opts = mergeOpts(text, p);
  const res = eccPohligHellman(opts);
  if (opts.outputFormat === "json") {
    return JSON.stringify({
      ok: res.ok,
      attack: "eccPohligHellman",
      orderG: res.orderG.toString(),
      factors: res.factors.map(([q, e]) => [q.toString(), e]),
      subgroups: res.subgroups.map((s) => ({
        q: s.q.toString(),
        e: s.e,
        modulus: s.modulus.toString(),
        residue: s.residue.toString(),
        method: s.method,
      })),
      d: res.d.toString(),
      dHex: res.dHex,
      verified: res.verified,
    }, null, 2);
  }
  const facStr = res.factors.map(([q, e]) => (e > 1 ? `${q}^${e}` : `${q}`)).join(" * ");
  const lines = [
    "Pohlig-Hellman Smooth-Order ECDLP Attack",
    `Exact ord(G): ${res.orderG} = ${facStr}`,
    ...res.subgroups.map(
      (s) => `  d ≡ ${s.residue} (mod ${s.q}${s.e > 1 ? `^${s.e}` : ""} = ${s.modulus}) [${s.method}]`
    ),
    `Recovered d (dec): ${res.d.toString()}`,
    `Recovered d (hex): ${res.dHex}`,
    `Verification [d]G == Q: ${res.verified ? "PASS" : "FAIL"}`,
  ];
  return lines.join("\n");
}

function movRun(text, p = {}) {
  const opts = mergeOpts(text, p);
  const res = eccMovAttack(opts);
  if (opts.outputFormat === "json") {
    return JSON.stringify({
      ok: res.ok,
      attack: "eccMovAttack",
      embeddingDegree: res.embeddingDegree,
      field: res.fieldDesc,
      pairingUsed: res.pairingUsed,
      n: res.n.toString(),
      trace: res.trace ? { ...res.trace, muOrder: res.trace.muOrder.toString() } : null,
      d: res.d.toString(),
      dHex: res.dHex,
      verified: res.verified,
    }, null, 2);
  }
  const lines = [
    "MOV (1993) Miller Pairing Reduction Attack",
    `Embedding Degree k: ${res.embeddingDegree} (${res.fieldDesc})`,
    `Pairing: ${res.pairingUsed.toUpperCase()} (exact subgroup order n = ${res.n})`,
  ];
  if (res.trace) {
    lines.push(`Auxiliary R (${res.trace.rSource}): (${res.trace.R.x}, ${res.trace.R.y})`);
    lines.push(`mu1 = e(P, R): ${res.trace.mu1}`);
    lines.push(`mu2 = e(Q, R): ${res.trace.mu2}`);
  }
  lines.push(`Recovered d (dec): ${res.d.toString()}`);
  lines.push(`Recovered d (hex): ${res.dHex}`);
  lines.push(`Verification [d]P == Q: ${res.verified ? "PASS" : "FAIL"}`);
  return lines.join("\n");
}

function poly1305ReuseRun(text, p = {}) {
  const opts = mergeOpts(text, p);
  const res = poly1305NonceReuse(opts);
  if (opts.outputFormat === "json") {
    return JSON.stringify({
      ok: res.ok,
      attack: "poly1305NonceReuse",
      mode: res.mode,
      polyDegree: res.polyDegree,
      rootsScanned: res.rootsScanned,
      candidates: res.candidates.map((c) => ({
        rHex: c.rHex,
        sHex: c.sHex,
        otkHex: c.otkHex,
        carryK: c.carryK,
        forgedTagHex: c.forgedTagHex,
      })),
      rHex: res.rHex,
      sHex: res.sHex,
      otkHex: res.otkHex,
      forgedTagHex: res.forgedTagHex,
      verified: res.verified,
    }, null, 2);
  }
  const lines = [
    `Poly1305 Nonce-Reuse Key Recovery & Tag Forgery (RFC 8439, mode=${res.mode})`,
    `Polynomial degree mod (2^130-5): ${res.polyDegree} (roots scanned across k ∈ [-4..4]: ${res.rootsScanned})`,
    `Verified (r, s) candidates: ${res.candidates.length}`,
    `Recovered clamped r (16B LE hex): ${res.rHex}`,
    `Recovered pad s (16B LE hex): ${res.sHex}`,
    `Recovered one-time key r||s (32B hex): ${res.otkHex}`,
    `Carry difference k: ${res.carryK}`,
    `RFC 8439 poly1305Mac Verification (msg1 & msg2): ${res.verified ? "PASS" : "FAIL"}`,
  ];
  if (res.forgedTagHex !== null) {
    lines.push(`Forged Target Tag (16B hex): ${res.forgedTagHex}`);
  }
  if (res.candidates.length > 1) {
    lines.push("Additional valid clamped candidates (provide msg3/tag3 to disambiguate):");
    for (let i = 1; i < res.candidates.length; i++) {
      const c = res.candidates[i];
      lines.push(`  [${i}] r=${c.rHex} s=${c.sHex} k=${c.carryK}` + (c.forgedTagHex ? ` forged=${c.forgedTagHex}` : ""));
    }
  }
  return lines.join("\n");
}

register({
  id: "eccSmartAttack",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: [
    "domain:cryptography",
    "purpose:cryptanalysis",
    "purpose:recovery",
    "math:elliptic-curves",
    "math:number-theory",
  ],
  cat: "crypto",
  name: "ECC Smart 反常曲线攻击",
  desc: "Smart (1999) 反常曲线 (#E(F_p) = p) 攻击：将曲线与点 Hensel 提升至 Z/p^2Z，经形式群 p-adic 对数在 O(log p) 时间内求解 ECDLP 并验证 [d]P = Q；内置 204-bit SafeCurves-Anomalous 与 256-bit CM 反常曲线预设。",
  params: [
    {
      key: "preset",
      label: "曲线预设",
      labelKey: "op.eccSmartAttack.param.preset",
      type: "select",
      default: "custom",
      options: [
        { value: "custom", label: "自定义参数", labelKey: "op.eccSmartAttack.param.preset.custom" },
        { value: "safecurves-anomalous", label: "SafeCurves-Anomalous (204-bit)", labelKey: "op.eccSmartAttack.param.preset.safecurves-anomalous" },
        { value: "anomalous-256", label: "CM Anomalous-256 (256-bit)", labelKey: "op.eccSmartAttack.param.preset.anomalous-256" },
      ],
    },
    { key: "p", label: "素模数 p", labelKey: "op.eccSmartAttack.param.p", type: "text", default: "", placeholder: "十进制或 0x 十六进制素数" },
    { key: "a", label: "曲线系数 a", labelKey: "op.eccSmartAttack.param.a", type: "text", default: "", placeholder: "y^2 = x^3 + ax + b 中的 a" },
    { key: "b", label: "曲线系数 b", labelKey: "op.eccSmartAttack.param.b", type: "text", default: "", placeholder: "y^2 = x^3 + ax + b 中的 b" },
    { key: "P", label: "基点 P (x, y)", labelKey: "op.eccSmartAttack.param.P", type: "text", default: "", placeholder: "(Px, Py) 或 Px, Py" },
    { key: "Q", label: "目标点 Q (x, y)", labelKey: "op.eccSmartAttack.param.Q", type: "text", default: "", placeholder: "(Qx, Qy) 或 Qx, Qy" },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.eccSmartAttack.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读报告", labelKey: "op.eccSmartAttack.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.eccSmartAttack.param.outputFormat.json" },
      ],
    },
  ],
  run: smartRun,
});

register({
  id: "eccPohligHellman",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: [
    "domain:cryptography",
    "purpose:cryptanalysis",
    "purpose:recovery",
    "math:elliptic-curves",
    "math:number-theory",
  ],
  cat: "crypto",
  name: "ECC Pohlig-Hellman 光滑阶攻击",
  desc: "Pohlig-Hellman (1978) 光滑阶椭圆曲线离散对数攻击：自动试除与确定性 Brent-Pollard Rho 分解群阶 n，逐素数幂子群执行 BSGS/Pollard-Rho 与 p-adic 提升，CRT 合并还原 d 并验证 [d]G = Q。",
  params: [
    { key: "p", label: "素模数 p", labelKey: "op.eccPohligHellman.param.p", type: "text", default: "", placeholder: "十进制或 0x 十六进制素数" },
    { key: "a", label: "曲线系数 a", labelKey: "op.eccPohligHellman.param.a", type: "text", default: "", placeholder: "a" },
    { key: "b", label: "曲线系数 b", labelKey: "op.eccPohligHellman.param.b", type: "text", default: "", placeholder: "b" },
    { key: "G", label: "基点 G (x, y)", labelKey: "op.eccPohligHellman.param.G", type: "text", default: "", placeholder: "(Gx, Gy)" },
    { key: "Q", label: "目标点 Q (x, y)", labelKey: "op.eccPohligHellman.param.Q", type: "text", default: "", placeholder: "(Qx, Qy)" },
    { key: "n", label: "群/子群阶 n", labelKey: "op.eccPohligHellman.param.n", type: "text", default: "", placeholder: "群阶或 G 的阶（小素域可留空）" },
    { key: "factors", label: "素因子分解（可选）", labelKey: "op.eccPohligHellman.param.factors", type: "text", default: "", placeholder: "例如 2^2 * 3^2 * 5 * 1051" },
    { key: "maxSteps", label: "单子群步数上限", labelKey: "op.eccPohligHellman.param.maxSteps", type: "number", default: DEFAULT_MAX_STEPS },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.eccPohligHellman.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读报告", labelKey: "op.eccPohligHellman.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.eccPohligHellman.param.outputFormat.json" },
      ],
    },
  ],
  run: pohligRun,
});

register({
  id: "eccMovAttack",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: [
    "domain:cryptography",
    "purpose:cryptanalysis",
    "purpose:recovery",
    "math:elliptic-curves",
    "math:finite-field",
  ],
  cat: "crypto",
  name: "ECC MOV 配对归约攻击",
  desc: "Menezes-Okamoto-Vanstone (1993) 配对归约攻击：实现真实 Miller 算法计算 F_{p^k} (k=1,2) 上的 Weil / Reduced Tate 双线性配对，将 ECDLP 映射至 F_{p^k}^* 乘法群并用 Pohlig-Hellman/BSGS 求解，验证 [d]P = Q。",
  params: [
    { key: "p", label: "素模数 p", labelKey: "op.eccMovAttack.param.p", type: "text", default: "", placeholder: "十进制或 0x 十六进制素数" },
    { key: "a", label: "曲线系数 a", labelKey: "op.eccMovAttack.param.a", type: "text", default: "", placeholder: "a（例如超奇异 y^2 = x^3 + x 取 1）" },
    { key: "b", label: "曲线系数 b", labelKey: "op.eccMovAttack.param.b", type: "text", default: "", placeholder: "b（例如 0）" },
    { key: "P", label: "基点 P (x, y)", labelKey: "op.eccMovAttack.param.P", type: "text", default: "", placeholder: "(Px, Py)" },
    { key: "Q", label: "目标点 Q (x, y)", labelKey: "op.eccMovAttack.param.Q", type: "text", default: "", placeholder: "(Qx, Qy)" },
    { key: "n", label: "点 P 的阶 n", labelKey: "op.eccMovAttack.param.n", type: "text", default: "", placeholder: "P 的阶（超奇异可留空自动用 p+1 缩减）" },
    { key: "curveOrder", label: "完整群阶 #E(F_p)（可选）", labelKey: "op.eccMovAttack.param.curveOrder", type: "text", default: "", placeholder: "非超奇异曲线可选填以加速挠点投影" },
    {
      key: "pairing",
      label: "双线性配对类型",
      labelKey: "op.eccMovAttack.param.pairing",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动选择 (Weil / Tate)", labelKey: "op.eccMovAttack.param.pairing.auto" },
        { value: "weil", label: "Weil 配对 e_n(P, R)", labelKey: "op.eccMovAttack.param.pairing.weil" },
        { value: "tate", label: "约化 Tate 配对 e_T(P, R)", labelKey: "op.eccMovAttack.param.pairing.tate" },
      ],
    },
    { key: "maxSteps", label: "有限域 DLP 步数上限", labelKey: "op.eccMovAttack.param.maxSteps", type: "number", default: DEFAULT_MAX_STEPS },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.eccMovAttack.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读报告", labelKey: "op.eccMovAttack.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.eccMovAttack.param.outputFormat.json" },
      ],
    },
  ],
  run: movRun,
});

register({
  id: "poly1305NonceReuse",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: [
    "domain:cryptography",
    "purpose:cryptanalysis",
    "purpose:recovery",
    "math:finite-field",
    "math:algebra",
  ],
  cat: "crypto",
  name: "Poly1305 Nonce 复用密钥恢复与标签伪造",
  desc: "RFC 8439 Poly1305 / ChaCha20-Poly1305 Forbidden Attack：由同一 (r, s) 下的两组消息/密文与 tag 枚举进位差 k ∈ [-4..4]，在 F_{2^130-5}[x] 上确定性 Cantor-Zassenhaus 求全根、按 RFC 8439 clamp 掩码筛选并恢复 (r, s)，可为任意目标消息伪造通过 poly1305Mac 验证的合法 tag。",
  params: [
    {
      key: "mode",
      label: "输入封装模式",
      labelKey: "op.poly1305NonceReuse.param.mode",
      type: "select",
      default: "raw",
      options: [
        { value: "raw", label: "原始 Poly1305 (msg + tag)", labelKey: "op.poly1305NonceReuse.param.mode.raw" },
        { value: "aead", label: "ChaCha20-Poly1305 AEAD (AAD + CT + tag)", labelKey: "op.poly1305NonceReuse.param.mode.aead" },
      ],
    },
    {
      key: "inputFormat",
      label: "原始消息格式",
      labelKey: "op.poly1305NonceReuse.param.inputFormat",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "Hex 字节", labelKey: "op.poly1305NonceReuse.param.inputFormat.hex" },
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.poly1305NonceReuse.param.inputFormat.utf8" },
      ],
    },
    { key: "msg1", label: "消息 1 / 密文 1", labelKey: "op.poly1305NonceReuse.param.msg1", type: "text", default: "", placeholder: "raw 模式填 msg1；aead 模式填 ct1 hex" },
    { key: "aad1", label: "AAD 1（仅 AEAD，hex）", labelKey: "op.poly1305NonceReuse.param.aad1", type: "text", default: "", placeholder: "可空" },
    { key: "tag1", label: "Tag 1（16B hex）", labelKey: "op.poly1305NonceReuse.param.tag1", type: "text", default: "", placeholder: "32 位 hex" },
    { key: "msg2", label: "消息 2 / 密文 2", labelKey: "op.poly1305NonceReuse.param.msg2", type: "text", default: "", placeholder: "raw 模式填 msg2；aead 模式填 ct2 hex" },
    { key: "aad2", label: "AAD 2（仅 AEAD，hex）", labelKey: "op.poly1305NonceReuse.param.aad2", type: "text", default: "", placeholder: "可空" },
    { key: "tag2", label: "Tag 2（16B hex）", labelKey: "op.poly1305NonceReuse.param.tag2", type: "text", default: "", placeholder: "32 位 hex" },
    { key: "targetMsg", label: "目标消息 / 目标密文（可选）", labelKey: "op.poly1305NonceReuse.param.targetMsg", type: "text", default: "", placeholder: "填写后输出伪造 tag" },
    { key: "targetAad", label: "目标 AAD（仅 AEAD，hex）", labelKey: "op.poly1305NonceReuse.param.targetAad", type: "text", default: "", placeholder: "可空" },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.poly1305NonceReuse.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读报告", labelKey: "op.poly1305NonceReuse.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.poly1305NonceReuse.param.outputFormat.json" },
      ],
    },
  ],
  run: poly1305ReuseRun,
});
