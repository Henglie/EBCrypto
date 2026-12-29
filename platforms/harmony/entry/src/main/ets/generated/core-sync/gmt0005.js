/*
 * gmt0005.js — GM/T 0005-2021 随机性检测规范（15 项检测方法 + §6 样本集判定）。
 *
 * 标准依据：
 *   - GM/T 0005-2021《随机性检测规范》（国家密码管理局，替代 GM/T 0005-2012）
 *     §5.1–§5.15（15 项检测方法）、§6（样本通过率与 Q 值分布均匀性判定）、
 *     规范性附录 A（A.1 20,000 bit / A.2 1,000,000 bit / A.3 100,000,000 bit）、
 *     资料性附录 B（B.1–B.15 原理）、资料性附录 C（C.1–C.16 计算示例）。
 *
 * 关键规范细节（直接对照官方 29 页原文核定）：
 *   1. 输入位序：显式 MSB-first，支持指定有效位长 bitLength，不将字节末尾填充位静默计入统计。
 *   2. 正态类方法（M01/M05/M08/M09/M14/M15）：P = erfc(|V|/sqrt(2))，Q = 0.5 * erfc(V/sqrt(2))，
 *      Q 必须保留 V 的符号（V < 0 时 Q > 0.5，绝非 P/2）。
 *   3. M04 重叠子序列：产出两个独立检测项 P1=igamc(2^(m-2), delta1/2) 与 P2=igamc(2^(m-3), delta2/2)。
 *   4. M05 游程总数：V = (R - 2*n*pi*(1-pi)) / (2*sqrt(n)*pi*(1-pi))，pi*(1-pi) 在根号外；
 *      退化情形 pi ∈ {0, 1} 显式标 degenerate=true 且 P=0, Q=0，不伪造有限 V。
 *   5. M06 游程分布：按 2021 版采用经验总游程数 T = sum(b_i + g_i)，期望 T/2^(i+1) (i<k) 与 T/2^k (i=k)。
 *   6. M12 近似熵：P = igamc(2^(m-1), V/2)（卡方自由度 2^m，gamma 形状参数 2^(m-1)）。
 *   7. M13 线性复杂度：mu = m/2 + (9 + (-1)^(m+1))/36 - 2^(-m)*(m/3 + 2/9)（采用标准 (-1)^(m+1)）。
 *   8. M14 Maurer 通用统计：默认采用与附录 C.14 一致的 Coron/NIST L=6..16 标准常数表，
 *      同时支持 exactSeries=true 按 B.14 几何分布级数直算 E(L) 与 Var(log2 G)。
 *   9. M15 离散傅立叶：严格 n 点精确 DFT（Bluestein Chirp-Z O(n log n) 算法，无 2 次幂补零网格畸变），
 *      遍历全部 j ∈ [0, floor(n/2)-1] 共 n/2 个频点，不遗漏末频点。
 *  10. 诚实边界：单样本或有限样本统计通过仅表明未检出该类统计偏差，不构成密码学不可预测性或核准随机源证明。
 *
 * 纯前端、零 UI 依赖、无随机、无持久化，可独立摘取。
 */

const SQRT2 = Math.SQRT2;
const LN2 = Math.LN2;
const DFT_THRESHOLD_COEFF = 2.995732274; // GM/T 0005-2021 §5.15 / B.15: sqrt(2.995732274 * n)

// ============================================================
// 高精度特殊函数（IEEE-754 双精度 ~1e-14 级）
// ============================================================

/**
 * 互补误差函数 erfc(x) — W. J. Cody (1969) 有理切比雪夫逼近，全实轴约 15 位有效数字。
 */
export function erfc(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 0;
  if (x === -Infinity) return 2;
  const y = Math.abs(x);
  let res;
  if (y <= 0.46875) {
    const z = y * y;
    const p = [
      3.16112374387056560e00, 1.13864154151050156e02,
      3.77485237685302021e02, 3.20937758913846947e03,
      1.85777706184603153e-01,
    ];
    const q = [
      2.36012909523441209e01, 2.44024637934444173e02,
      1.28261652607737228e03, 2.84423683343917062e03,
    ];
    let xnum = p[4] * z;
    let xden = z;
    for (let i = 0; i < 3; i++) {
      xnum = (xnum + p[i]) * z;
      xden = (xden + q[i]) * z;
    }
    const erfVal = (y * (xnum + p[3])) / (xden + q[3]);
    return x < 0 ? 1 + erfVal : 1 - erfVal;
  } else if (y <= 4.0) {
    const p = [
      5.64188496988670089e-01, 8.88314979438837594e00,
      6.61191906371416295e01, 2.98635138197400131e02,
      8.81952221241769090e02, 1.71204761263407058e03,
      2.05107837782607147e03, 1.23033935479799725e03,
      2.15311535474403846e-08,
    ];
    const q = [
      1.57449261107098347e01, 1.17693950891312499e02,
      5.37181101862009858e02, 1.62138957456669019e03,
      3.29079923573345963e03, 4.36261909014324716e03,
      3.43936767414372164e03, 1.23033935480374942e03,
    ];
    let xnum = p[8] * y;
    let xden = y;
    for (let i = 0; i < 7; i++) {
      xnum = (xnum + p[i]) * y;
      xden = (xden + q[i]) * y;
    }
    res = (xnum + p[7]) / (xden + q[7]);
    const ysq = Math.floor(y * 16) / 16;
    const del = (y - ysq) * (y + ysq);
    res = Math.exp(-ysq * ysq) * Math.exp(-del) * res;
  } else if (y < 26.543) {
    const z = 1 / (y * y);
    const p = [
      3.05326634961232344e-01, 3.60344899949804439e-01,
      1.25781726111229246e-01, 1.60837851487422766e-02,
      6.58749161529837803e-04, 1.63153871373020978e-02,
    ];
    const q = [
      2.56852019228982242e00, 1.87295284992346047e00,
      5.27905102951428412e-01, 6.05183413124413191e-02,
      2.33520497626869185e-03,
    ];
    let xnum = p[5] * z;
    let xden = z;
    for (let i = 0; i < 4; i++) {
      xnum = (xnum + p[i]) * z;
      xden = (xden + q[i]) * z;
    }
    res = (z * (xnum + p[4])) / (xden + q[4]);
    res = (1 / Math.sqrt(Math.PI) - res) / y;
    const ysq = Math.floor(y * 16) / 16;
    const del = (y - ysq) * (y + ysq);
    res = Math.exp(-ysq * ysq) * Math.exp(-del) * res;
  } else {
    res = 0;
  }
  return x < 0 ? 2 - res : res;
}

/** 标准正态分布累积分布函数 Phi(x) = 0.5 * erfc(-x / sqrt(2)) */
export function normalCdf(x) {
  return 0.5 * erfc(-x / SQRT2);
}

/** GM/T 0005 正态类方法 P 与有符号 Q */
export function normalPQ(V) {
  if (!Number.isFinite(V)) {
    return { P: 0, Q: V > 0 ? 0 : 1 };
  }
  return {
    P: erfc(Math.abs(V) / SQRT2),
    Q: 0.5 * erfc(V / SQRT2),
  };
}

/** log(Gamma(z)) — Lanczos 逼近 (g=7, 9 项) */
export function lgamma(z) {
  const coeff = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  }
  const zm = z - 1;
  let x = coeff[0];
  for (let i = 1; i < coeff.length; i++) x += coeff[i] / (zm + i);
  const t = zm + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * 正则化上不完全伽马函数 igamc(a, x) = Gamma(a, x) / Gamma(a)。
 * x < a + 1 时用级数求 igam 再 1 - igam；x >= a + 1 时用修正 Lentz 连分式。
 */
export function igamc(a, x) {
  if (Number.isNaN(a) || Number.isNaN(x) || a <= 0) return NaN;
  if (x <= 0) return 1;
  if (!Number.isFinite(x)) return 0;

  const EPS = 1e-15;
  const FPMIN = 1e-300;
  const logPrefix = a * Math.log(x) - x - lgamma(a);

  if (x < a + 1) {
    // 级数展开求 P(a, x)
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 10000; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    const p = sum * Math.exp(logPrefix);
    const q = 1 - p;
    return q < 0 ? 0 : q > 1 ? 1 : q;
  }

  // 修正 Lentz 连分式求 Q(a, x)
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 10000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  const q = Math.exp(logPrefix) * h;
  return q < 0 ? 0 : q > 1 ? 1 : q;
}

// ============================================================
// 位序列解包与输入校验（严格 MSB-first）
// ============================================================

/**
 * 将输入转为按 MSB-first 排列的 0/1 位数组（Uint8Array，每元素 0 或 1）。
 * @param {Uint8Array|string} input Uint8Array 字节串或仅含 0/1/空白的比特串
 * @param {{ bitLength?: number, strictPadding?: boolean }} [options]
 * @returns {{ bits: Uint8Array, bitLength: number, sourceBits: number, discardedPaddingBits: number }}
 */
export function unpackBits(input, options = {}) {
  const { bitLength, strictPadding = false } = options;

  if (typeof input === "string") {
    const clean = input.replace(/\s+/g, "");
    if (!clean.length) throw new Error("GM/T 0005: empty bit input");
    if (!/^[01]+$/.test(clean)) {
      throw new Error("GM/T 0005: bit string must contain only '0' and '1'");
    }
    const total = clean.length;
    const n = bitLength === undefined || bitLength === null ? total : bitLength;
    if (!Number.isSafeInteger(n) || n < 1 || n > total) {
      throw new Error(`GM/T 0005: invalid bitLength ${n} for ${total}-bit string`);
    }
    const bits = new Uint8Array(n);
    for (let i = 0; i < n; i++) bits[i] = clean.charCodeAt(i) - 48;
    return { bits, bitLength: n, sourceBits: total, discardedPaddingBits: total - n };
  }

  if (!(input instanceof Uint8Array)) {
    throw new Error("GM/T 0005: input must be Uint8Array or '0'/'1' bit string");
  }
  if (input.length === 0) throw new Error("GM/T 0005: empty byte input");
  const total = input.length * 8;
  const n = bitLength === undefined || bitLength === null ? total : bitLength;
  if (!Number.isSafeInteger(n) || n < 1 || n > total) {
    throw new Error(`GM/T 0005: invalid bitLength ${n} for ${input.length} bytes (${total} bits)`);
  }
  if (strictPadding && n < total) {
    const fullBytes = Math.floor(n / 8);
    const remBits = n % 8;
    if (remBits > 0) {
      const lowMask = (1 << (8 - remBits)) - 1;
      if (input[fullBytes] & lowMask) {
        throw new Error("GM/T 0005: unused low tail bits in last byte must be zero under strictPadding");
      }
    }
    for (let i = fullBytes + (remBits ? 1 : 0); i < input.length; i++) {
      if (input[i] !== 0) {
        throw new Error("GM/T 0005: trailing padding bytes beyond bitLength must be zero under strictPadding");
      }
    }
  }
  const bits = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    bits[i] = (input[i >> 3] >> (7 - (i & 7))) & 1;
  }
  return { bits, bitLength: n, sourceBits: total, discardedPaddingBits: total - n };
}

function normalizeBits(input, options) {
  if (input instanceof Uint8Array && options && options._alreadyUnpacked) {
    return input;
  }
  return unpackBits(input, options).bits;
}

function makeNotApplicable(method, clause, name, params, n, reason) {
  return {
    method,
    clause,
    name,
    params,
    n,
    applicable: false,
    reason,
    statistic: null,
    P: null,
    Q: null,
    pass: null,
  };
}

function makeResult(method, clause, name, params, n, statistic, P, Q, alpha = 0.01, extra = {}) {
  const pass = Number.isFinite(P) ? P >= alpha : false;
  return {
    method,
    clause,
    name,
    params,
    n,
    applicable: true,
    statistic,
    P,
    Q,
    pass,
    ...extra,
  };
}

// ============================================================
// 5.1 M01 单比特频数检测
// ============================================================
export function testM01Monobit(input, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  let ones = 0;
  for (let i = 0; i < n; i++) ones += bits[i];
  const S = 2 * ones - n;
  const V = S / Math.sqrt(n);
  const { P, Q } = normalPQ(V);
  return makeResult("M01", "5.1", "单比特频数检测", {}, n, V, P, Q, alpha, { S, ones });
}

// ============================================================
// 5.2 M02 块内频数检测
// ============================================================
export function testM02BlockFrequency(input, m, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(m) || m < 1) {
    return makeNotApplicable("M02", "5.2", "块内频数检测", { m }, n, "m must be a positive integer");
  }
  const N = Math.floor(n / m);
  if (N < 1) {
    return makeNotApplicable("M02", "5.2", "块内频数检测", { m }, n, `n=${n} < m=${m} (N=0)`);
  }
  let sumSq = 0;
  for (let i = 0; i < N; i++) {
    let ones = 0;
    const base = i * m;
    for (let j = 0; j < m; j++) ones += bits[base + j];
    const diff = ones / m - 0.5;
    sumSq += diff * diff;
  }
  const V = 4 * m * sumSq;
  const P = igamc(N / 2, V / 2);
  return makeResult("M02", "5.2", "块内频数检测", { m }, n, V, P, P, alpha, {
    N,
    discardedBits: n - N * m,
  });
}

// ============================================================
// 5.3 M03 扑克检测
// ============================================================
export function testM03Poker(input, m, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(m) || m < 1 || m > 20) {
    return makeNotApplicable("M03", "5.3", "扑克检测", { m }, n, "m must be an integer in 1..20");
  }
  const N = Math.floor(n / m);
  if (N < 1) {
    return makeNotApplicable("M03", "5.3", "扑克检测", { m }, n, `n=${n} < m=${m} (N=0)`);
  }
  const classes = 1 << m;
  const counts = new Uint32Array(classes);
  for (let i = 0; i < N; i++) {
    let v = 0;
    const base = i * m;
    for (let j = 0; j < m; j++) v = (v << 1) | bits[base + j];
    counts[v]++;
  }
  let sumSq = 0;
  for (let i = 0; i < classes; i++) {
    const c = counts[i];
    sumSq += c * c;
  }
  const V = (classes / N) * sumSq - N;
  const P = igamc((classes - 1) / 2, V / 2);
  return makeResult("M03", "5.3", "扑克检测", { m }, n, V, P, P, alpha, {
    N,
    discardedBits: n - N * m,
  });
}

// ============================================================
// 5.4 M04 重叠子序列检测（产出两个独立项 delta1 & delta2）
// ============================================================
function psiSq(bits, l) {
  if (l <= 0) return 0;
  const n = bits.length;
  const classes = 1 << l;
  const mask = classes - 1;
  const counts = new Uint32Array(classes);
  let v = 0;
  for (let i = 0; i < l; i++) v = (v << 1) | bits[i % n];
  counts[v]++;
  for (let i = 1; i < n; i++) {
    v = ((v << 1) & mask) | bits[(i + l - 1) % n];
    counts[v]++;
  }
  let sumSq = 0;
  for (let i = 0; i < classes; i++) {
    const c = counts[i];
    sumSq += c * c;
  }
  return (classes / n) * sumSq - n;
}

export function testM04OverlappingSubsequence(input, m, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(m) || m < 2 || m > 20) {
    return [
      makeNotApplicable("M04", "5.4", "重叠子序列检测 (ΔΨ²)", { m, stat: "delta1" }, n, "m must be integer in 2..20"),
      makeNotApplicable("M04", "5.4", "重叠子序列检测 (Δ²Ψ²)", { m, stat: "delta2" }, n, "m must be integer in 2..20"),
    ];
  }
  if (n < m) {
    return [
      makeNotApplicable("M04", "5.4", "重叠子序列检测 (ΔΨ²)", { m, stat: "delta1" }, n, `n=${n} < m=${m}`),
      makeNotApplicable("M04", "5.4", "重叠子序列检测 (Δ²Ψ²)", { m, stat: "delta2" }, n, `n=${n} < m=${m}`),
    ];
  }
  const pm = psiSq(bits, m);
  const pm1 = psiSq(bits, m - 1);
  const pm2 = m >= 3 ? psiSq(bits, m - 2) : 0;
  const delta1 = pm - pm1;
  const delta2 = pm - 2 * pm1 + pm2;
  const P1 = igamc(Math.pow(2, m - 2), delta1 / 2);
  const P2 = igamc(Math.pow(2, m - 3), delta2 / 2);
  return [
    makeResult("M04", "5.4", "重叠子序列检测 (ΔΨ²)", { m, stat: "delta1" }, n, delta1, P1, P1, alpha),
    makeResult("M04", "5.4", "重叠子序列检测 (Δ²Ψ²)", { m, stat: "delta2" }, n, delta2, P2, P2, alpha),
  ];
}

// ============================================================
// 5.5 M05 游程总数检测
// ============================================================
export function testM05RunsTotal(input, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  let ones = bits[0];
  let R = 1;
  for (let i = 1; i < n; i++) {
    ones += bits[i];
    if (bits[i] !== bits[i - 1]) R++;
  }
  const pi = ones / n;
  if (pi === 0 || pi === 1) {
    // 退化输入：分母 2*sqrt(n)*pi*(1-pi) = 0，显式记录不伪造有限 V
    return makeResult("M05", "5.5", "游程总数检测", {}, n, Infinity, 0, 0, alpha, {
      R,
      pi,
      degenerate: true,
      note: "Degenerate all-zero or all-one sequence: pi*(1-pi)=0",
    });
  }
  const denom = 2 * Math.sqrt(n) * pi * (1 - pi);
  const V = (R - 2 * n * pi * (1 - pi)) / denom;
  const { P, Q } = normalPQ(V);
  return makeResult("M05", "5.5", "游程总数检测", {}, n, V, P, Q, alpha, { R, pi });
}

// ============================================================
// 5.6 M06 游程分布检测（GM/T 0005-2021 经验总数 T 公式）
// ============================================================
export function testM06RunsDistribution(input, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  let k = 0;
  for (let i = 1; i <= 60; i++) {
    const ei = (n - i + 3) / Math.pow(2, i + 2);
    if (ei >= 5) k = i;
    else break;
  }
  if (k < 2) {
    return makeNotApplicable("M06", "5.6", "游程分布检测", {}, n, `n=${n} yields k=${k} < 2 (chi-square df 2k-2 requires k>=2)`);
  }
  const b = new Float64Array(k + 1); // 1-runs
  const g = new Float64Array(k + 1); // 0-runs
  let curBit = bits[0];
  let curLen = 1;
  for (let i = 1; i < n; i++) {
    if (bits[i] === curBit) {
      curLen++;
    } else {
      const idx = curLen >= k ? k : curLen;
      if (curBit === 1) b[idx]++;
      else g[idx]++;
      curBit = bits[i];
      curLen = 1;
    }
  }
  const lastIdx = curLen >= k ? k : curLen;
  if (curBit === 1) b[lastIdx]++;
  else g[lastIdx]++;

  let T = 0;
  for (let i = 1; i <= k; i++) T += b[i] + g[i];
  if (T === 0) {
    return makeNotApplicable("M06", "5.6", "游程分布检测", {}, n, "Total runs T=0");
  }
  let V = 0;
  for (let i = 1; i <= k; i++) {
    const exp = i < k ? T / Math.pow(2, i + 1) : T / Math.pow(2, k);
    const db = b[i] - exp;
    const dg = g[i] - exp;
    V += (db * db + dg * dg) / exp;
  }
  const P = igamc(k - 1, V / 2);
  return makeResult("M06", "5.6", "游程分布检测", {}, n, V, P, P, alpha, { k, T });
}

// ============================================================
// 5.7 M07 块内最大游程检测（ones / zeros 分别独立）
// ============================================================
const LONGEST_RUN_SPEC = Object.freeze({
  8: {
    minN: 128,
    K: 3,
    minBin: 1,
    pi: [0.2148, 0.3672, 0.2305, 0.1875],
  },
  128: {
    minN: 6272,
    K: 5,
    minBin: 4,
    pi: [0.1174, 0.2430, 0.2494, 0.1752, 0.1027, 0.1124],
  },
  10000: {
    minN: 750000,
    K: 6,
    minBin: 10,
    pi: [0.086632, 0.208201, 0.248419, 0.193913, 0.121458, 0.068011, 0.073366],
  },
});

export function testM07LongestRun(input, m, mode = "ones", options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  const spec = LONGEST_RUN_SPEC[m];
  const label = mode === "zeros" ? "块内最大 0 游程检测" : "块内最大 1 游程检测";
  if (!spec) {
    return makeNotApplicable("M07", "5.7", label, { m, mode }, n, `m=${m} unsupported; GM/T 0005-2021 specifies m ∈ {8, 128, 10000}`);
  }
  if (mode !== "ones" && mode !== "zeros") {
    return makeNotApplicable("M07", "5.7", label, { m, mode }, n, `invalid mode=${mode}`);
  }
  if (n < spec.minN) {
    return makeNotApplicable("M07", "5.7", label, { m, mode }, n, `n=${n} < minimum ${spec.minN} for m=${m}`);
  }
  const target = mode === "ones" ? 1 : 0;
  const N = Math.floor(n / m);
  const v = new Uint32Array(spec.K + 1);
  for (let blk = 0; blk < N; blk++) {
    let maxRun = 0;
    let cur = 0;
    const base = blk * m;
    for (let j = 0; j < m; j++) {
      if (bits[base + j] === target) {
        cur++;
        if (cur > maxRun) maxRun = cur;
      } else {
        cur = 0;
      }
    }
    let bin = maxRun - spec.minBin;
    if (bin < 0) bin = 0;
    else if (bin > spec.K) bin = spec.K;
    v[bin]++;
  }
  let V = 0;
  for (let i = 0; i <= spec.K; i++) {
    const exp = N * spec.pi[i];
    const d = v[i] - exp;
    V += (d * d) / exp;
  }
  const P = igamc(spec.K / 2, V / 2);
  return makeResult("M07", "5.7", label, { m, mode }, n, V, P, P, alpha, {
    N,
    discardedBits: n - N * m,
  });
}

// ============================================================
// 5.8 M08 二元推导检测
// ============================================================
export function testM08BinaryDerivative(input, k, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(k) || k < 1 || k >= n) {
    return makeNotApplicable("M08", "5.8", "二元推导检测", { k }, n, `k=${k} must satisfy 1 <= k < n (${n})`);
  }
  // 复制到工作区并做 k 次相邻异或（长度每轮减 1）
  const cur = bits.slice();
  let len = n;
  for (let step = 0; step < k; step++) {
    len--;
    for (let i = 0; i < len; i++) cur[i] ^= cur[i + 1];
  }
  let ones = 0;
  for (let i = 0; i < len; i++) ones += cur[i];
  const S = 2 * ones - len;
  const V = S / Math.sqrt(len);
  const { P, Q } = normalPQ(V);
  return makeResult("M08", "5.8", "二元推导检测", { k }, n, V, P, Q, alpha, {
    derivedLength: len,
    S,
  });
}

// ============================================================
// 5.9 M09 自相关检测
// ============================================================
export function testM09Autocorrelation(input, d, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(d) || d < 1 || d >= n) {
    return makeNotApplicable("M09", "5.9", "自相关检测", { d }, n, `d=${d} must satisfy 1 <= d < n (${n})`);
  }
  const len = n - d;
  let Ad = 0;
  for (let i = 0; i < len; i++) Ad += bits[i] ^ bits[i + d];
  const V = (2 * (Ad - len / 2)) / Math.sqrt(len);
  const { P, Q } = normalPQ(V);
  return makeResult("M09", "5.9", "自相关检测", { d }, n, V, P, Q, alpha, { Ad, comparedBits: len });
}

// ============================================================
// 5.10 M10 矩阵秩检测（32x32 over GF(2)）
// ============================================================
function gf2Rank32(rows) {
  let rank = 0;
  for (let col = 31; col >= 0 && rank < 32; col--) {
    const bit = (1 << col) >>> 0;
    let pivot = -1;
    for (let r = rank; r < 32; r++) {
      if ((rows[r] & bit) !== 0) { pivot = r; break; }
    }
    if (pivot < 0) continue;
    if (pivot !== rank) {
      const tmp = rows[rank];
      rows[rank] = rows[pivot];
      rows[pivot] = tmp;
    }
    const pv = rows[rank];
    for (let r = rank + 1; r < 32; r++) {
      if ((rows[r] & bit) !== 0) rows[r] = (rows[r] ^ pv) >>> 0;
    }
    rank++;
  }
  return rank;
}

export function testM10MatrixRank(input, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  const N = Math.floor(n / 1024);
  if (N < 1) {
    return makeNotApplicable("M10", "5.10", "矩阵秩检测", { rows: 32, columns: 32 }, n, `n=${n} < 1024 (N=0)`);
  }
  const mat = new Uint32Array(32);
  let F32 = 0, F31 = 0;
  for (let m = 0; m < N; m++) {
    const base = m * 1024;
    for (let r = 0; r < 32; r++) {
      let row = 0;
      const rOff = base + r * 32;
      for (let c = 0; c < 32; c++) row = ((row << 1) | bits[rOff + c]) >>> 0;
      mat[r] = row;
    }
    const rk = gf2Rank32(mat);
    if (rk === 32) F32++;
    else if (rk === 31) F31++;
  }
  const FRest = N - F32 - F31;
  const p32 = 0.2888, p31 = 0.5776, pRest = 0.1336;
  const V =
    ((F32 - p32 * N) ** 2) / (p32 * N) +
    ((F31 - p31 * N) ** 2) / (p31 * N) +
    ((FRest - pRest * N) ** 2) / (pRest * N);
  const P = igamc(1, V / 2);
  return makeResult("M10", "5.10", "矩阵秩检测", { rows: 32, columns: 32 }, n, V, P, P, alpha, {
    N,
    F32,
    F31,
    FRest,
    discardedBits: n - N * 1024,
  });
}

// ============================================================
// 5.11 M11 累加和检测（forward / backward 独立）
// ============================================================
export function testM11CumulativeSums(input, mode = "forward", options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  const label = mode === "backward" ? "后向累加和检测" : "前向累加和检测";
  if (mode !== "forward" && mode !== "backward") {
    return makeNotApplicable("M11", "5.11", label, { mode }, n, `invalid mode=${mode}`);
  }
  let s = 0, z = 0;
  if (mode === "forward") {
    for (let i = 0; i < n; i++) {
      s += bits[i] === 1 ? 1 : -1;
      const a = s < 0 ? -s : s;
      if (a > z) z = a;
    }
  } else {
    for (let i = n - 1; i >= 0; i--) {
      s += bits[i] === 1 ? 1 : -1;
      const a = s < 0 ? -s : s;
      if (a > z) z = a;
    }
  }
  const sq = Math.sqrt(n);
  const a1 = Math.floor((-n / z + 1) / 4);
  const a2 = Math.floor((-n / z - 3) / 4);
  const b = Math.floor((n / z - 1) / 4);
  let sum1 = 0;
  for (let i = a1; i <= b; i++) {
    sum1 += normalCdf(((4 * i + 1) * z) / sq) - normalCdf(((4 * i - 1) * z) / sq);
  }
  let sum2 = 0;
  for (let i = a2; i <= b; i++) {
    sum2 += normalCdf(((4 * i + 3) * z) / sq) - normalCdf(((4 * i + 1) * z) / sq);
  }
  let P = 1 - sum1 + sum2;
  if (P < 0) P = 0;
  if (P > 1) P = 1;
  return makeResult("M11", "5.11", label, { mode }, n, z, P, P, alpha, { z });
}

// ============================================================
// 5.12 M12 近似熵检测
// ============================================================
function apEnPhi(bits, l) {
  const n = bits.length;
  const classes = 1 << l;
  const mask = classes - 1;
  const counts = new Uint32Array(classes);
  let v = 0;
  for (let i = 0; i < l; i++) v = (v << 1) | bits[i % n];
  counts[v]++;
  for (let i = 1; i < n; i++) {
    v = ((v << 1) & mask) | bits[(i + l - 1) % n];
    counts[v]++;
  }
  let phi = 0;
  for (let i = 0; i < classes; i++) {
    if (counts[i] > 0) {
      const c = counts[i] / n;
      phi += c * Math.log(c);
    }
  }
  return phi;
}

export function testM12ApproximateEntropy(input, m, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(m) || m < 1 || m > 19) {
    return makeNotApplicable("M12", "5.12", "近似熵检测", { m }, n, "m must be an integer in 1..19");
  }
  if (n < m + 1) {
    return makeNotApplicable("M12", "5.12", "近似熵检测", { m }, n, `n=${n} < m+1=${m + 1}`);
  }
  const phiM = apEnPhi(bits, m);
  const phiM1 = apEnPhi(bits, m + 1);
  const apEn = phiM - phiM1;
  const V = 2 * n * (LN2 - apEn);
  const P = igamc(Math.pow(2, m - 1), V / 2);
  return makeResult("M12", "5.12", "近似熵检测", { m }, n, V, P, P, alpha, { apEn });
}

// ============================================================
// 5.13 M13 线性复杂度检测（字打包 GF(2) Berlekamp-Massey + 标准 (-1)^(m+1) 均值）
// ============================================================
const LIN_COMP_PI = [0.010417, 0.031250, 0.125, 0.500, 0.250, 0.062500, 0.020833];

function berlekampMasseyGF2(bits, offset, len) {
  // 采用 32 位打包多项式向量，单块 m=1000 仅 32 个 uint32，比逐位快 ~25x
  const words = (len + 32) >>> 5;
  const C = new Uint32Array(words);
  const B = new Uint32Array(words);
  const T = new Uint32Array(words);
  // 同时维护按字逆序窗口 S_rev 或直接逐位算内积；为兼顾简洁与速度，
  // 打包最近 bits（用 Uint32Array 存反向前缀实现 O(L/32) 内积）
  const S = new Uint32Array(words);
  C[0] = 1;
  B[0] = 1;
  let L = 0;
  let mIdx = -1;

  for (let N = 0; N < len; N++) {
    // 将新比特 s_N 推入 S 的最低位，S 的第 j 位（0-indexed）即为 s_{N - j}
    const maxW = Math.min(words - 1, (N >>> 5) + 1);
    let carry = bits[offset + N];
    for (let w = 0; w <= maxW; w++) {
      const nextCarry = S[w] >>> 31;
      S[w] = ((S[w] << 1) | carry) >>> 0;
      carry = nextCarry;
    }

    // discrepancy d = popcount_parity(sum_{j=0..L} C_j * s_{N-j})
    let acc = 0;
    const limW = L >>> 5;
    for (let w = 0; w <= limW; w++) acc ^= (C[w] & S[w]);
    // parity of 32-bit acc
    acc ^= acc >>> 16;
    acc ^= acc >>> 8;
    acc ^= acc >>> 4;
    acc &= 0x0f;
    const d = (0x6996 >>> acc) & 1;

    if (d === 1) {
      const shift = N - mIdx;
      const wShift = shift >>> 5;
      const bShift = shift & 31;
      const needCopy = 2 * L <= N;
      const cWords = (L >>> 5) + 1;
      if (needCopy) {
        for (let w = 0; w < cWords; w++) T[w] = C[w];
      }
      // C ^= (B << shift)
      const bLim = Math.min(words - 1, ((N - 1) >>> 5) + 1);
      if (bShift === 0) {
        for (let w = 0; w + wShift < words && w <= bLim; w++) {
          C[w + wShift] ^= B[w];
        }
      } else {
        const inv = 32 - bShift;
        for (let w = 0; w <= bLim; w++) {
          const bw = B[w];
          if (bw === 0) continue;
          const dst = w + wShift;
          if (dst < words) C[dst] ^= (bw << bShift) >>> 0;
          if (dst + 1 < words) C[dst + 1] ^= bw >>> inv;
        }
      }
      if (needCopy) {
        for (let w = 0; w < words; w++) B[w] = w < cWords ? T[w] : 0;
        L = N + 1 - L;
        mIdx = N;
      }
    }
  }
  return L;
}

export function testM13LinearComplexity(input, m, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (!Number.isInteger(m) || m < 1) {
    return makeNotApplicable("M13", "5.13", "线性复杂度检测", { m }, n, "m must be a positive integer");
  }
  const N = Math.floor(n / m);
  if (N < 1) {
    return makeNotApplicable("M13", "5.13", "线性复杂度检测", { m }, n, `n=${n} < m=${m} (N=0)`);
  }
  // GM/T 0005-2021 §5.13.2 第三步：mu = m/2 + (9 + (-1)^(m+1))/36 - (m/3 + 2/9)/2^m
  const signM1 = (m + 1) % 2 === 0 ? 1 : -1;
  const signM = m % 2 === 0 ? 1 : -1;
  const mu = m / 2 + (9 + signM1) / 36 - Math.pow(2, -m) * (m / 3 + 2 / 9);
  const v = new Uint32Array(7);
  for (let i = 0; i < N; i++) {
    const Li = berlekampMasseyGF2(bits, i * m, m);
    const Ti = signM * (Li - mu) + 2 / 9;
    if (Ti <= -2.5) v[0]++;
    else if (Ti <= -1.5) v[1]++;
    else if (Ti <= -0.5) v[2]++;
    else if (Ti <= 0.5) v[3]++;
    else if (Ti <= 1.5) v[4]++;
    else if (Ti <= 2.5) v[5]++;
    else v[6]++;
  }
  let V = 0;
  for (let i = 0; i < 7; i++) {
    const exp = N * LIN_COMP_PI[i];
    const diff = v[i] - exp;
    V += (diff * diff) / exp;
  }
  const P = igamc(3, V / 2);
  return makeResult("M13", "5.13", "线性复杂度检测", { m }, n, V, P, P, alpha, {
    N,
    mu,
    bins: Array.from(v),
    discardedBits: n - N * m,
  });
}

// ============================================================
// 5.14 M14 Maurer 通用统计检测
// ============================================================
// Coron / NIST SP 800-22 标准表（与 GM/T 0005-2021 附录 C.14 数值逐位一致）
const MAURER_TABLE = Object.freeze({
  6:  { E: 5.2177052, variance: 2.954 },
  7:  { E: 6.1962507, variance: 3.125 },
  8:  { E: 7.1836656, variance: 3.238 },
  9:  { E: 8.1764248, variance: 3.311 },
  10: { E: 9.1723243, variance: 3.356 },
  11: { E: 10.170032, variance: 3.384 },
  12: { E: 11.168765, variance: 3.401 },
  13: { E: 12.168070, variance: 3.410 },
  14: { E: 13.167693, variance: 3.416 },
  15: { E: 14.167488, variance: 3.419 },
  16: { E: 15.167379, variance: 3.421 },
});

const maurerExactCache = new Map();
function maurerExactMoments(L) {
  if (maurerExactCache.has(L)) return maurerExactCache.get(L);
  const p = Math.pow(2, -L);
  const q = 1 - p;
  let E = 0, E2 = 0;
  let prob = p;
  for (let i = 1; i <= 5000000; i++) {
    const lg = Math.log2(i);
    E += prob * lg;
    E2 += prob * lg * lg;
    prob *= q;
    if (prob * lg * lg < 1e-18 && i > 10 / p) break;
  }
  const out = { E, variance: E2 - E * E };
  maurerExactCache.set(L, out);
  return out;
}

export function testM14MaurerUniversal(input, L = 7, Q = 1280, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const exactSeries = Boolean(options.exactSeries);
  const strictDomain = Boolean(options.strictDomain);
  const n = bits.length;
  if (!Number.isInteger(L) || L < 6 || L > 16) {
    return makeNotApplicable("M14", "5.14", "Maurer 通用统计检测", { L, Q }, n, "L must be integer in 6..16 (B.14 recommends L >= 6)");
  }
  if (!Number.isInteger(Q) || Q < 1) {
    return makeNotApplicable("M14", "5.14", "Maurer 通用统计检测", { L, Q }, n, "Q must be a positive integer");
  }
  const totalBlocks = Math.floor(n / L);
  const K = totalBlocks - Q;
  const minQ = 10 * (1 << L);
  const minK = 1000 * (1 << L);
  if (K < 1) {
    return makeNotApplicable("M14", "5.14", "Maurer 通用统计检测", { L, Q }, n, `n=${n} gives totalBlocks=${totalBlocks} <= Q=${Q} (K=${K})`);
  }
  if (strictDomain && (Q < minQ || K < minK)) {
    return makeNotApplicable(
      "M14", "5.14", "Maurer 通用统计检测", { L, Q }, n,
      `GM/T 0005-2021 B.14 requires Q>=${minQ} and K>=${minK} for L=${L} (got Q=${Q}, K=${K})`
    );
  }
  const table = new Int32Array(1 << L);
  for (let i = 1; i <= Q; i++) {
    let pat = 0;
    const base = (i - 1) * L;
    for (let j = 0; j < L; j++) pat = (pat << 1) | bits[base + j];
    table[pat] = i;
  }
  let sum = 0;
  for (let i = Q + 1; i <= Q + K; i++) {
    let pat = 0;
    const base = (i - 1) * L;
    for (let j = 0; j < L; j++) pat = (pat << 1) | bits[base + j];
    sum += Math.log2(i - table[pat]);
    table[pat] = i;
  }
  const fn = sum / K;
  const moments = exactSeries ? maurerExactMoments(L) : MAURER_TABLE[L];
  const c = 0.7 - 0.8 / L + ((4 + 32 / L) * Math.pow(K, -3 / L)) / 15;
  const sigma = c * Math.sqrt(moments.variance / K);
  const V = (fn - moments.E) / sigma;
  const { P, Q: Qval } = normalPQ(V);
  const domainWarning = (Q < minQ || K < minK)
    ? `Below B.14 normative recommendation (Q>=${minQ}, K>=${minK}); got Q=${Q}, K=${K}`
    : undefined;
  return makeResult("M14", "5.14", "Maurer 通用统计检测", { L, Q }, n, V, P, Qval, alpha, {
    K,
    fn,
    E: moments.E,
    variance: moments.variance,
    varianceSource: exactSeries ? "B.14-geometric-series" : "Coron-NIST-table-matching-C.14",
    sigma,
    discardedBits: n - totalBlocks * L,
    ...(domainWarning ? { domainWarning } : {}),
  });
}

// ============================================================
// 5.15 M15 离散傅立叶检测（严格 n 点精确 DFT via Bluestein FFT）
// ============================================================
function fftRadix2(re, im, inverse) {
  const n = re.length;
  // 位反转置换
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >>> 1;
    for (; j & bit; bit >>>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    const half = len >>> 1;
    for (let i = 0; i < n; i += len) {
      let wRe = 1, wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

/**
 * 严格 n 点离散傅立叶变换 f_j = sum_{k=0}^{n-1} x_k * exp(+2*pi*i*k*j/n)
 * （注：实序列 x_k 下 +i 与 -i 共轭，幅值 |f_j| 完全相同）。
 * 2 的幂次直接 radix-2 FFT，其余任意正整数 n 采用 Bluestein Chirp-Z O(n log n) 精确计算。
 */
function exactNPointDftMagnitudesFirstHalf(bits) {
  const n = bits.length;
  const half = Math.floor(n / 2);
  const mags = new Float64Array(half);

  // 2 的幂次快路径
  if ((n & (n - 1)) === 0) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let k = 0; k < n; k++) re[k] = bits[k] === 1 ? 1 : -1;
    fftRadix2(re, im, false);
    for (let j = 0; j < half; j++) mags[j] = Math.hypot(re[j], im[j]);
    return mags;
  }

  // Bluestein 算法：令 M >= 2*n - 1 为 2 的幂次
  let M = 1;
  while (M < 2 * n - 1) M <<= 1;
  const cosTable = new Float64Array(n);
  const sinTable = new Float64Array(n);
  const twoN = 2 * n;
  for (let k = 0; k < n; k++) {
    // (k * k) % (2 * n) 用 BigInt 或双精精确模避免 k^2 溢出 2^53
    const kSqMod = Number((BigInt(k) * BigInt(k)) % BigInt(twoN));
    const angle = (Math.PI * kSqMod) / n;
    cosTable[k] = Math.cos(angle);
    sinTable[k] = Math.sin(angle);
  }
  const aRe = new Float64Array(M);
  const aIm = new Float64Array(M);
  const bRe = new Float64Array(M);
  const bIm = new Float64Array(M);
  for (let k = 0; k < n; k++) {
    const xk = bits[k] === 1 ? 1 : -1;
    aRe[k] = xk * cosTable[k];
    aIm[k] = -xk * sinTable[k];
  }
  bRe[0] = cosTable[0];
  bIm[0] = sinTable[0];
  for (let k = 1; k < n; k++) {
    bRe[k] = bRe[M - k] = cosTable[k];
    bIm[k] = bIm[M - k] = sinTable[k];
  }
  fftRadix2(aRe, aIm, false);
  fftRadix2(bRe, bIm, false);
  for (let i = 0; i < M; i++) {
    const r = aRe[i] * bRe[i] - aIm[i] * bIm[i];
    const imv = aRe[i] * bIm[i] + aIm[i] * bRe[i];
    aRe[i] = r;
    aIm[i] = imv;
  }
  fftRadix2(aRe, aIm, true);
  // |f_j| = |a_j * exp(-i*pi*j^2/n)| = |a_j|，因为 exp(-i*theta) 模长为 1
  for (let j = 0; j < half; j++) mags[j] = Math.hypot(aRe[j], aIm[j]);
  return mags;
}

const MAX_DFT_BITS = 4_000_000;

export function testM15DiscreteFourierTransform(input, options = {}) {
  const bits = normalizeBits(input, options);
  const alpha = options.alpha ?? 0.01;
  const n = bits.length;
  if (n < 2) {
    return makeNotApplicable("M15", "5.15", "离散傅立叶检测", {}, n, `n=${n} < 2`);
  }
  if (n > MAX_DFT_BITS) {
    return makeNotApplicable(
      "M15", "5.15", "离散傅立叶检测", {}, n,
      `n=${n} exceeds in-memory Bluestein DFT budget (${MAX_DFT_BITS} bits); split into <=1M-bit samples or run A1/A2`
    );
  }
  const half = Math.floor(n / 2);
  const T = Math.sqrt(DFT_THRESHOLD_COEFF * n);
  const mags = exactNPointDftMagnitudesFirstHalf(bits);
  let N1 = 0;
  for (let j = 0; j < half; j++) {
    if (mags[j] < T) N1++;
  }
  const N0 = 0.95 * (n / 2);
  const V = (N1 - N0) / Math.sqrt((0.95 * 0.05 * n) / 3.8);
  const { P, Q } = normalPQ(V);
  return makeResult("M15", "5.15", "离散傅立叶检测", {}, n, V, P, Q, alpha, {
    N0,
    N1,
    T,
    binsChecked: half,
    dftLength: n,
  });
}

// ============================================================
// 规范性附录 A 档位定义（表 A.1 / A.2 / A.3）
// ============================================================
export const GMT0005_PROFILES = Object.freeze({
  A1: {
    name: "Annex A.1 (20,000 bits)",
    normativeBits: 20000,
    notApplicable: [
      { method: "M10", clause: "5.10", name: "矩阵秩检测", reason: "GM/T 0005-2021 表 A.1（20,000 比特）不包含矩阵秩检测" },
      { method: "M13", clause: "5.13", name: "线性复杂度检测", reason: "GM/T 0005-2021 表 A.1（20,000 比特）不包含线性复杂度检测" },
      { method: "M14", clause: "5.14", name: "Maurer 通用统计检测", reason: "GM/T 0005-2021 表 A.1（20,000 比特）不包含 Maurer 通用统计检测" },
    ],
    tasks: [
      { method: "M01" },
      { method: "M02", m: 1000 },
      { method: "M03", m: 4 }, { method: "M03", m: 8 },
      { method: "M04", m: 3 }, { method: "M04", m: 5 },
      { method: "M05" },
      { method: "M06" },
      { method: "M07", m: 128, mode: "ones" }, { method: "M07", m: 128, mode: "zeros" },
      { method: "M08", k: 3 }, { method: "M08", k: 7 },
      { method: "M09", d: 2 }, { method: "M09", d: 8 }, { method: "M09", d: 16 },
      { method: "M11", mode: "forward" }, { method: "M11", mode: "backward" },
      { method: "M12", m: 2 }, { method: "M12", m: 5 },
      { method: "M15" },
    ],
  },
  A2: {
    name: "Annex A.2 (1,000,000 bits)",
    normativeBits: 1000000,
    notApplicable: [],
    tasks: [
      { method: "M01" },
      { method: "M02", m: 10000 },
      { method: "M03", m: 4 }, { method: "M03", m: 8 },
      { method: "M04", m: 3 }, { method: "M04", m: 5 },
      { method: "M05" },
      { method: "M06" },
      { method: "M07", m: 10000, mode: "ones" }, { method: "M07", m: 10000, mode: "zeros" },
      { method: "M08", k: 3 }, { method: "M08", k: 7 },
      { method: "M09", d: 1 }, { method: "M09", d: 2 }, { method: "M09", d: 8 }, { method: "M09", d: 16 },
      { method: "M10" },
      { method: "M11", mode: "forward" }, { method: "M11", mode: "backward" },
      { method: "M12", m: 2 }, { method: "M12", m: 5 },
      { method: "M13", m: 500 }, { method: "M13", m: 1000 },
      { method: "M14", L: 7, Q: 1280 },
      { method: "M15" },
    ],
  },
  A3: {
    name: "Annex A.3 (100,000,000 bits)",
    normativeBits: 100000000,
    notApplicable: [],
    tasks: [
      { method: "M01" },
      { method: "M02", m: 100000 },
      { method: "M03", m: 4 }, { method: "M03", m: 8 },
      { method: "M04", m: 3 }, { method: "M04", m: 5 }, { method: "M04", m: 7 },
      { method: "M05" },
      { method: "M06" },
      { method: "M07", m: 10000, mode: "ones" }, { method: "M07", m: 10000, mode: "zeros" },
      { method: "M08", k: 3 }, { method: "M08", k: 7 }, { method: "M08", k: 15 },
      { method: "M09", d: 1 }, { method: "M09", d: 2 }, { method: "M09", d: 8 }, { method: "M09", d: 16 }, { method: "M09", d: 32 },
      { method: "M10" },
      { method: "M11", mode: "forward" }, { method: "M11", mode: "backward" },
      { method: "M12", m: 5 }, { method: "M12", m: 7 },
      { method: "M13", m: 5000 },
      { method: "M14", L: 7, Q: 1280 },
      { method: "M15" },
    ],
  },
});

function runSingleTask(bits, task, opts) {
  const internalOpts = { ...opts, _alreadyUnpacked: true };
  switch (task.method) {
    case "M01": return [testM01Monobit(bits, internalOpts)];
    case "M02": return [testM02BlockFrequency(bits, task.m, internalOpts)];
    case "M03": return [testM03Poker(bits, task.m, internalOpts)];
    case "M04": return testM04OverlappingSubsequence(bits, task.m, internalOpts);
    case "M05": return [testM05RunsTotal(bits, internalOpts)];
    case "M06": return [testM06RunsDistribution(bits, internalOpts)];
    case "M07": return [testM07LongestRun(bits, task.m, task.mode, internalOpts)];
    case "M08": return [testM08BinaryDerivative(bits, task.k, internalOpts)];
    case "M09": return [testM09Autocorrelation(bits, task.d, internalOpts)];
    case "M10": return [testM10MatrixRank(bits, internalOpts)];
    case "M11": return [testM11CumulativeSums(bits, task.mode, internalOpts)];
    case "M12": return [testM12ApproximateEntropy(bits, task.m, internalOpts)];
    case "M13": return [testM13LinearComplexity(bits, task.m, internalOpts)];
    case "M14": return [testM14MaurerUniversal(bits, task.L, task.Q, internalOpts)];
    case "M15": return [testM15DiscreteFourierTransform(bits, internalOpts)];
    default:
      throw new Error(`GM/T 0005: unknown method ${task.method}`);
  }
}

/**
 * 运行单样本 GM/T 0005-2021 检测套件（支持 A1/A2/A3/auto 或单方法调试）。
 */
export function runGmt0005Suite(input, options = {}) {
  const {
    profile = "auto",
    method = "all",
    alpha = 0.01,
    bitLength,
    strictPadding = false,
    exactSeries = false,
    strictDomain = false,
    customParams = {},
  } = options;

  const unpacked = unpackBits(input, { bitLength, strictPadding });
  const { bits } = unpacked;
  const n = bits.length;

  let chosenProfile = profile;
  if (profile === "auto") {
    if (n >= 100000000) chosenProfile = "A3";
    else if (n >= 1000000) chosenProfile = "A2";
    else chosenProfile = "A1";
  }

  const runOpts = { alpha, exactSeries, strictDomain };
  const items = [];

  if (method !== "all") {
    const task = { method, ...customParams };
    if (method === "M02" && task.m === undefined) task.m = n >= 1000000 ? 10000 : (n >= 20000 ? 1000 : Math.max(10, Math.floor(n / 10)));
    if (method === "M03" && task.m === undefined) task.m = 4;
    if (method === "M04" && task.m === undefined) task.m = n >= 20000 ? 3 : 2;
    if (method === "M07") {
      if (task.m === undefined) task.m = n >= 750000 ? 10000 : (n >= 6272 ? 128 : 8);
      if (task.mode) {
        items.push(...runSingleTask(bits, task, runOpts));
      } else {
        items.push(...runSingleTask(bits, { ...task, mode: "ones" }, runOpts));
        items.push(...runSingleTask(bits, { ...task, mode: "zeros" }, runOpts));
      }
    } else if (method === "M08") {
      if (task.k === undefined) task.k = 3;
      items.push(...runSingleTask(bits, task, runOpts));
    } else if (method === "M09") {
      if (task.d === undefined) task.d = 1;
      items.push(...runSingleTask(bits, task, runOpts));
    } else if (method === "M11") {
      if (task.mode) {
        items.push(...runSingleTask(bits, task, runOpts));
      } else {
        items.push(...runSingleTask(bits, { ...task, mode: "forward" }, runOpts));
        items.push(...runSingleTask(bits, { ...task, mode: "backward" }, runOpts));
      }
    } else if (method === "M12") {
      if (task.m === undefined) task.m = 2;
      items.push(...runSingleTask(bits, task, runOpts));
    } else if (method === "M13") {
      if (task.m === undefined) task.m = n >= 1000000 ? 1000 : 500;
      items.push(...runSingleTask(bits, task, runOpts));
    } else if (method === "M14") {
      if (task.L === undefined) task.L = 7;
      if (task.Q === undefined) task.Q = 1280;
      items.push(...runSingleTask(bits, task, runOpts));
    } else {
      items.push(...runSingleTask(bits, task, runOpts));
    }
  } else {
    const spec = GMT0005_PROFILES[chosenProfile];
    if (!spec) throw new Error(`GM/T 0005: unknown profile ${chosenProfile}`);
    for (const task of spec.tasks) {
      items.push(...runSingleTask(bits, task, { ...runOpts, strictDomain: true }));
    }
    for (const na of spec.notApplicable) {
      items.push(makeNotApplicable(na.method, na.clause, na.name, {}, n, na.reason));
    }
  }

  let applicableCount = 0, passedCount = 0, failedCount = 0, notApplicableCount = 0;
  for (const it of items) {
    if (!it.applicable) notApplicableCount++;
    else {
      applicableCount++;
      if (it.pass) passedCount++;
      else failedCount++;
    }
  }

  const profileSpec = GMT0005_PROFILES[chosenProfile];
  const lengthMatchesNormative = profileSpec ? n >= profileSpec.normativeBits : false;
  const fullSuiteComplete = method !== "all" || (lengthMatchesNormative && notApplicableCount === 0);

  return {
    standard: "GM/T 0005-2021",
    bitOrder: "MSB-first",
    bitLength: n,
    sourceBits: unpacked.sourceBits,
    discardedPaddingBits: unpacked.discardedPaddingBits,
    profile: method === "all" ? chosenProfile : `single:${method}`,
    alpha,
    lengthMatchesNormative,
    incomplete: !fullSuiteComplete,
    items,
    applicableCount,
    passedCount,
    failedCount,
    notApplicableCount,
    singleSamplePass: fullSuiteComplete && applicableCount > 0 && failedCount === 0,
    scopeNotice: "Single-sample statistical pass does NOT prove cryptographic unpredictability or certified RNG compliance; GM/T 0005-2021 §6 requires evaluating a 1,000-sample set on both pass-rate (alpha=0.01) and Q-value uniformity (alpha_T=0.0001).",
  };
}

// ============================================================
// §6 样本集通过率判定（6.2）与 Q 值分布均匀性判定（6.3 / C.16）
// ============================================================

/**
 * §6.3 已知 10 分箱频数数组时的分布均匀性计算（可直接校验附录 C.16）。
 */
export function evaluateUniformityCounts(counts, alphaT = 0.0001) {
  if (!Array.isArray(counts) || counts.length < 2) {
    throw new Error("GM/T 0005 §6.3: counts must be an array of at least 2 bin frequencies");
  }
  const k = counts.length;
  let s = 0;
  for (const c of counts) {
    if (!Number.isInteger(c) || c < 0) throw new Error("GM/T 0005 §6.3: bin counts must be non-negative integers");
    s += c;
  }
  if (s <= 0) throw new Error("GM/T 0005 §6.3: total sample count s must be > 0");
  const expected = s / k;
  let V = 0;
  for (let i = 0; i < k; i++) {
    const d = counts[i] - expected;
    V += (d * d) / expected;
  }
  const P_T = igamc((k - 1) / 2, V / 2);
  return {
    s,
    k,
    counts: counts.slice(),
    V,
    P_T,
    alphaT,
    pass: P_T >= alphaT,
  };
}

/**
 * §6.2–§6.4 样本集总判定：对每个独立检测项目分别核验通过率与 10 分箱 Q 值均匀性。
 * @param {Array<{ key?: string, results: Array<{ P: number, Q: number }> }>} itemSeries
 * @param {{ alpha?: number, alphaT?: number, bins?: number }} [options]
 */
export function evaluateGmt0005SampleSet(itemSeries, options = {}) {
  const alpha = options.alpha ?? 0.01;
  const alphaT = options.alphaT ?? 0.0001;
  const bins = options.bins ?? 10;
  if (!Array.isArray(itemSeries) || itemSeries.length === 0) {
    throw new Error("GM/T 0005 §6: itemSeries must be a non-empty array");
  }

  const perItem = itemSeries.map((entry, idx) => {
    const res = entry.results || [];
    const s = res.length;
    if (s === 0) throw new Error(`GM/T 0005 §6: item ${entry.key ?? idx} has 0 samples`);
    const minPassFloat = s * (1 - alpha - 3 * Math.sqrt((alpha * (1 - alpha)) / s));
    const minPassCount = Math.ceil(minPassFloat);
    let passCount = 0;
    const hist = new Array(bins).fill(0);
    for (const r of res) {
      if (Number.isFinite(r.P) && r.P >= alpha) passCount++;
      const q = Number.isFinite(r.Q) ? Math.min(1, Math.max(0, r.Q)) : 0;
      let bin = Math.floor(q * bins);
      if (bin >= bins) bin = bins - 1;
      hist[bin]++;
    }
    const passRatePass = passCount >= minPassCount;
    const uniformity = evaluateUniformityCounts(hist, alphaT);
    return {
      key: entry.key ?? `item-${idx}`,
      sampleCount: s,
      passCount,
      minPassCount,
      passRate: passCount / s,
      passRatePass,
      uniformity,
      itemPass: passRatePass && uniformity.pass,
    };
  });

  const sampleCount = perItem[0].sampleCount;
  const normativeSampleCount = sampleCount === 1000;
  const insufficientSamples = sampleCount < bins;
  const incomplete = Boolean(options.incomplete) || insufficientSamples;
  const notes = [];
  if (options.incompleteReason) notes.push(String(options.incompleteReason));
  if (insufficientSamples) {
    notes.push(`Sample count s=${sampleCount} is smaller than uniformity bin count k=${bins}; chi-square uniformity test is invalid.`);
  }
  if (!normativeSampleCount) {
    notes.push(`Evaluated s=${sampleCount} samples; GM/T 0005-2021 §6 normative sample-set size is s=1000 (minimum pass >= 981).`);
  }
  return {
    standard: "GM/T 0005-2021 §6",
    alpha,
    alphaT,
    bins,
    sampleCount,
    normativeSampleCount,
    incomplete,
    overallPass: !incomplete && perItem.every((it) => it.itemPass),
    items: perItem,
    ...(notes.length ? { note: notes.join(" ") } : {}),
  };
}
