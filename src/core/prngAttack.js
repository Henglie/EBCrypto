/*
 * prngAttack.js — PRNG 破解（LCG 参数恢复 +7 状态恢复，cat:'crypto'，run 型）。
 *
 * 定位：CTF crypto 高频题。Python random7）预测、glibc rand（LCG）参数恢复
 * 给定连续输出反推内部状态，预测/还原后续随机数。对应 ctf-wiki crypto/prng/。
 *
 * 两模式：
 * 1) LCG（线性同余）：x_{n+1} = (a*x_n + c) mod m
 * 给连续输出 ≥3 个，差分法恢复 a/c/m：
 * t_n = x_{n+1} - x_n
 * t_{n+1} = x_{n+2} - x_{n+1}
 * m = gcd(t_n, t_{n+1}, ...)（需 ≥5 输出才能稳定推 m；3 输出需用户给 m）
 * a = t_{n+1} * t_n^{-1} mod m
 * c = x_{n+1} - a*x_n mod m
 * 用户可选填 m（已知模数如 2^31 加速）；不填且 ≥5 输出则差值 gcd 推 m。
 * 2)7（Python random 标准引擎）：给定 624 个连续 32 位输出，逆向 temper
 * 恢复 624 字 state，再 forward 一轮（generate）输出第 625 个值。
 * temper: y^=y>>11; y^=(y<<7)&0x9d2c5680; y^=(y<<15)&0xefc60000; y^=y>>18
 * 逆向 4 步可恢复原 state。
 *
 * 红线：
 * - 算法层零 UI 依赖（仅 registry）。
 * - 零外发：纯本地 BigInt/位运算。
 * - 件内自注册（register(op)）。
 *
 * 契约：register({id, cat:'crypto', name, desc, params, run})。
 *
 * 参考：
 * - LCG 参数恢复：cryptopals Set 3 / ctf-wiki crypto/prng/introduction
 * -7 untemper：Python random 源码 + ctf-wiki crypto/prng/problem
 */
import { register } from "./registry.js";
import { hexToBytes, bytesToHex, b64ToBytes, decodeUtf8Lossless, bytesToEscapedText } from "./bytesIo.js";

// Microsoft UCRT rand(): state=214013*state+2531011, (state>>16)&32767.
// Taking rand()%256 hides the high eight seed bits for every future byte.
export function msvcrtRandomBytes(seed, length) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isInteger(length) || length < 0 || length > 4096) throw new Error("MSVCRT seed/length 越界");
  let state = seed >>> 0;
  return Uint8Array.from({ length }, () => { state = (Math.imul(state, 214013) + 2531011) >>> 0; return (state >>> 16) & 255; });
}
export function recoverMsvcrtBytes(input, { yearStart = 2020, yearEnd = 2030, predictBytes = 16 } = {}) {
  const bytes = typeof input === "string" ? hexToBytes(input.trim().replace(/^0x/i, "").replace(/\s+/g, "")) : input;
  if (!(bytes instanceof Uint8Array) || bytes.length < 6 || bytes.length > 256) throw new Error("MSVCRT 字节恢复需要6–256个连续 rand()%256 输出（hex）");
  yearStart = Number(yearStart); yearEnd = Number(yearEnd); predictBytes = Number(predictBytes);
  if (!Number.isInteger(yearStart) || !Number.isInteger(yearEnd) || yearStart < 1900 || yearEnd > 9999 || yearEnd < yearStart || yearEnd - yearStart > 200 || !Number.isInteger(predictBytes) || predictBytes < 0 || predictBytes > 256) throw new Error("日期范围最多200年，预测最多256B");
  const mask = 0xffffff, inverseA = Number(modInverse(214013n, 0x1000000n)), candidates = [];
  for (let low = 0; low <= 0xffff; low++) {
    const initial = (bytes[0] << 16) | low;
    let state = initial, valid = true;
    for (let i = 1; i < bytes.length; i++) { state = (Math.imul(state, 214013) + 2531011) & mask; if ((state >>> 16) !== bytes[i]) { valid = false; break; } }
    if (valid) {
      const seed24 = Math.imul((initial - 2531011) & mask, inverseA) & mask;
      candidates.push({ seed24, equivalentSeeds: 256, prediction: msvcrtRandomBytes(seed24, bytes.length + predictBytes).slice(bytes.length), dates: [] });
    }
  }
  for (let year = yearStart; year <= yearEnd; year++) for (let month = 1; month <= 12; month++) {
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    for (let day = 1; day <= days; day++) {
      const seed = year * 10000 + month * 100 + day, candidate = candidates.find(c => (seed & mask) === c.seed24);
      if (candidate) candidate.dates.push(seed);
    }
  }
  return candidates;
}

// ============================================================
// 通用工具
// ============================================================
function parseNumbers(text) {
 // 每行一个数字（十进制/hex 0x 前缀），空行/注释跳过
  const out = [];
  for (const line of String(text || "").split(/[\r\n]+/)) {
    const s = line.trim();
    if (!s || s.startsWith("#") || s.startsWith("//")) continue;
    let n;
    if (/^0x[0-9a-fA-F]+$/.test(s)) n = BigInt(s);
    else if (/^-?\d+$/.test(s)) n = BigInt(s);
    else continue; // 非数字行跳过
    out.push(n);
  }
  return out;
}

function egcd(a, b) {
 // 扩展欧几里得：返回 [g, x, y] 使 a*x + b*y = g = gcd(|a|,|b|)
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  let oldR = a, r = b, oldS = 1n, s = 0n, oldT = 0n, t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  return [oldR, oldS, oldT];
}

function modInverse(a, m) {
 // a 在 mod m 下的逆，不存在返回 null
  const [g, x] = egcd(((a % m) + m) % m, m);
  if (g !== 1n) return null;
  return ((x % m) + m) % m;
}

function bigGcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) {
    [a, b] = [b, a % b];
  }
  return a;
}

// ============================================================
// LCG 参数恢复
// ============================================================
/**
 * 给定连续 LCG 输出 xs（≥3 个），可选填模数 m，恢复 (a, c, m)。
 * 返回 {a, c, m, nextPredict} 或抛错。
 *
 * 算法（二阶行列式差分法）：
 * t_n = x_{n+1} - x_n
 * u_n = t_{n+2} * t_n - t_{n+1}^2 ≡ 0 (mod m)
 * m = gcd(|u_0|, |u_1|, ..., |u_{k-4}|)（≥5 输出给出 ≥2 个 u_n；推荐 ≥6 输出以稳定消除多余倍数）
 * a = t_{i+1} * t_i^{-1} mod m
 * c = (x_1 - a * x_0) mod m
 *
 * 注意：二阶行列式 GCD 给出的 m 可能是真实 m 的整数倍（采样较少时）。
 * 用户给 m 更可靠。
 */
function lcgRecover(xs, knownM) {
  if (xs.length < 3) {
    throw new Error("LCG 恢复需至少 3 个连续输出（未填模数时需 ≥5 个，推荐 ≥6 个以稳定推模数）");
  }
  const diffs = [];
  for (let i = 0; i < xs.length - 1; i++) {
    diffs.push(xs[i + 1] - xs[i]);
  }

  let maxX = xs[0];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] > maxX) maxX = xs[i];
  }

  let m;
  if (knownM && knownM > 0n) {
    m = knownM;
  } else {
    // 二阶行列式 u_i = t_{i+2} * t_i - t_{i+1}^2 ≡ 0 (mod m)（需 ≥5 输出即 ≥4 差值，至少 2 个 u_i）
    if (diffs.length < 4) {
      throw new Error("未填模数且输出 < 5 个：至少需 5 个连续输出以构造 ≥2 个 u_i = t_{i+2}·t_i - t_{i+1}² 求 GCD 推模数，请补齐输出或填已知模数（如 2^31）");
    }
    let g = 0n;
    for (let i = 0; i <= diffs.length - 3; i++) {
      const u = diffs[i + 2] * diffs[i] - diffs[i + 1] * diffs[i + 1];
      const absU = u < 0n ? -u : u;
      if (absU > 0n) g = g === 0n ? absU : bigGcd(g, absU);
    }
    if (g === 0n) {
      throw new Error("二阶行列式 u_i = t_{i+2}·t_i - t_{i+1}² 全为 0（序列呈常数或等差），无法推导模数 m");
    }
    if (g <= 1n || (maxX >= 0n && g <= maxX)) {
      throw new Error(`推导出的 GCD = ${g} 不大于最大输出值 ${maxX}，输入可能并非纯 LCG 完整状态输出或存在截断，请检查输入或填写已知模数`);
    }
    m = g;
  }

  const normMod = (v, modVal) => ((v % modVal) + modVal) % modVal;
  const checkMismatches = (candA, candC, candM) => {
    const bad = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const expected = normMod(candA * xs[i] + candC, candM);
      if (expected !== xs[i + 1]) bad.push(i);
    }
    return bad;
  };

  // 求解 a：优先找与 m 互素的差值 t_i，计算 a = t_{i+1} * t_i^{-1} mod m
  let a = null;
  let c = null;
  let bestPair = null;
  for (let i = 0; i < diffs.length - 1; i++) {
    const ti = normMod(diffs[i], m);
    const ti1 = normMod(diffs[i + 1], m);
    if (ti === 0n) continue;
    const inv = modInverse(ti, m);
    if (inv !== null) {
      const candA = (ti1 * inv) % m;
      const candC = normMod(xs[1] - candA * xs[0], m);
      if (a === null) {
        a = candA;
        c = candC;
      }
      if (checkMismatches(candA, candC, m).length === 0) {
        a = candA;
        c = candC;
        break;
      }
    } else {
      const d = bigGcd(ti, m);
      if (!bestPair || d < bestPair.d) bestPair = { ti, ti1, d };
    }
  }

  // 若所有差值均与 m 不互素（如 d = gcd(t_i, m) > 1），当 d | t_{i+1} 且 d 较小时枚举同余解
  if (a === null && bestPair && bestPair.ti1 % bestPair.d === 0n && bestPair.d <= 4096n) {
    const { ti, ti1, d } = bestPair;
    const mReduced = m / d;
    const inv = modInverse(ti / d, mReduced);
    if (inv !== null) {
      const a0 = ((ti1 / d) * inv) % mReduced;
      for (let j = 0n; j < d; j++) {
        const candA = a0 + j * mReduced;
        const candC = normMod(xs[1] - candA * xs[0], m);
        if (a === null) {
          a = candA;
          c = candC;
        }
        if (checkMismatches(candA, candC, m).length === 0) {
          a = candA;
          c = candC;
          break;
        }
      }
    }
  }

  if (a === null) {
    throw new Error("所有相邻差值 t_i 在 mod m 下均不可逆（与模数不互素）。请核对输入或填正确模数。");
  }

  // 若未提供 m 且推出的是 m 的整数倍（k·m），利用残差 r_i = (a*x_i + c) - x_{i+1} 精炼消除多余倍数 k
  let mismatches = checkMismatches(a, c, m);
  if (!(knownM && knownM > 0n) && mismatches.length > 0) {
    let refined = m;
    for (let i = 0; i < xs.length - 1; i++) {
      const rem = a * xs[i] + c - xs[i + 1];
      const absRem = rem < 0n ? -rem : rem;
      if (absRem > 0n) refined = bigGcd(refined, absRem);
    }
    if (refined < m && refined > 1n && (maxX < 0n || refined > maxX)) {
      const refA = normMod(a, refined);
      const refC = normMod(c, refined);
      const refMis = checkMismatches(refA, refC, refined);
      if (refMis.length < mismatches.length) {
        m = refined;
        a = refA;
        c = refC;
        mismatches = refMis;
      }
    }
  }

  // 预测下一个
  const nextPredict = normMod(a * xs[xs.length - 1] + c, m);

  return { a, c, m, nextPredict, mismatches };
}

// ============================================================
//7 状态恢复（untemper + regenerate）
// ============================================================
// Python random 用7：32 位 state[624]，index 指针。每次输出走 temper。
// temper(y): y^=y>>11; y^=(y<<7)&0x9d2c5680; y^=(y<<15)&0xefc60000; y^=y>>18
// untemper 反向 4 步可从输出反推 state。

const MT_N = 624;
const MT_M = 397;
const MT_MATRIX_A = 0x9908b0dfn;
const MT_UPPER_MASK = 0x80000000n;
const MT_LOWER_MASK = 0x7fffffffn;

// 32 位掩码
const M32 = 0xffffffffn;

// 32 位左移
function shl32(x, n) {
  return (x << BigInt(n)) & M32;
}
// 32 位右移（无符号）
function shr32(x, n) {
  return (x & M32) >> BigInt(n);
}

// untemper：从输出 y 反推 state
function untemper(y) {
 // 步骤 4 反向：y ^= y >> 18（可逆：高位 18 位不变，低 14 位 = 低 14 ^ 高 18 中对应低 14）
  y = undoRightShiftXor(y, 18);
 // 步骤 3 反向：y ^= (y << 15) & 0xefc60000
  y = undoLeftShiftXorMask(y, 15, 0xefc60000n);
 // 步骤 2 反向：y ^= (y << 7) & 0x9d2c5680
  y = undoLeftShiftXorMask(y, 7, 0x9d2c5680n);
 // 步骤 1 反向：y ^= y >> 11
  y = undoRightShiftXor(y, 11);
  return y & M32;
}

// 反向 y = x ^ (x >> n) ——x 高 n 位 = y 高 n 位，逐位块往下推
function undoRightShiftXor(y, n) {
  let x = 0n;
 // 从最高位块往下：高 n 位不变，下一块 = y 块 ^ x 上一块对应位
 // 32 位，块大小 n
  x = y & M32;
 // 迭代处理：每轮把当前已知的高段往低位扩展 n 位
  let known = n; // 已知高 known 位
  while (known < 32) {
    const shift = n;
 // 下一段 n 位：x[32-known-shift .. 32-known-1] = y[...] ^ x[32-known .. 32-known+shift-1] 高位对应
 // 简化：x ^= (x >> n)，单次操作即可还原（因 x >> n 时高位已知部分参与异或）
    x = x ^ (shr32(x, shift));
    known += n;
  }
 // 上面迭代收敛后 x 应等于原 state（高 n 位不变 → 高 2n 位确定 → 高 3n 位确定 …）
 // 但单次异或只覆盖一段，多段需迭代。重写更稳的版本：
  return undoRightShiftXorStable(y, n);
}

// 稳定版：分段异或，每次扩展 n 位
function undoRightShiftXorStable(y, n) {
  let x = y & M32;
 // 高 n 位不变，每轮往下扩展 n 位
  for (let bit = n; bit < 32; bit += n) {
 // 取当前已知的高 bit 位的 x 值，右移 n 位，与 y 异或得到下一段
    const highPart = shr32(x, n);
    x = (y & M32) ^ highPart;
 // 但这只扩展一段；下一段需要用新 x 再算
  }
 // 上面单次不够，多次迭代：
  x = y & M32;
  let prev = x;
  for (let i = 0; i < Math.ceil(32 / n); i++) {
    prev = (y & M32) ^ shr32(prev, n);
  }
  return prev & M32;
}

// 反向 y = x ^ ((x << n) & mask) ——x 低 n 位 = y 低 n 位，逐段往上推
function undoLeftShiftXorMask(y, n, mask) {
  let x = y & M32;
  let prev = x;
  for (let i = 0; i < Math.ceil(32 / n); i++) {
    prev = (y & M32) ^ (shl32(prev, n) & mask);
  }
  return prev & M32;
}

/**
 *7 状态恢复：给 624 个连续 32 位输出，返回完整 state + 下一个输出。
 */
function mt19937Recover(outputs) {
  if (outputs.length < MT_N) {
    throw new Error("MT19937 恢复需 624 个连续 32 位输出（实给 " + outputs.length + "）");
  }
 // 把前 624 个输出 untemper 还原 state[0..623]
  const state = new Array(MT_N);
  for (let i = 0; i < MT_N; i++) {
    state[i] = untemper(outputs[i] & M32);
  }
 // 跑一次 generate（twist）得到下一轮 state，取 state[0] temper 作为第 625 个输出
 // generate: for i in 0..N: y = (state[i] & UPPER) | (state[(i+1)%N] & LOWER); state[i] = state[(i+M)%N] ^ (y>>1) ^ (y&1 ? MATRIX_A : 0)
  const nextState = new Array(MT_N);
  for (let i = 0; i < MT_N; i++) {
    const y = (state[i] & MT_UPPER_MASK) | (state[(i + 1) % MT_N] & MT_LOWER_MASK);
    nextState[i] = (state[(i + MT_M) % MT_N] ^ shr32(y, 1) ^ ((y & 1n) ? MT_MATRIX_A : 0n)) & M32;
  }
 // temper(nextState[0]) = 第 625 个输出
  const nextOut = temper(nextState[0]);
  return { state, nextState, nextOut };
}

function temper(y) {
  y = y & M32;
  y = y ^ shr32(y, 11);
  y = y ^ (shl32(y, 7) & 0x9d2c5680n);
  y = y ^ (shl32(y, 15) & 0xefc60000n);
  y = y ^ shr32(y, 18);
  return y & M32;
}

// ============================================================
// CPython MT19937（Modules/_randommodule.c: init_by_array）与时间窗口 XOR 爆破
// ============================================================
const PY_MT_BASE = (() => {
  const base = new Uint32Array(MT_N);
  base[0] = 19650218;
  for (let mti = 1; mti < MT_N; mti++) {
    const prev = base[mti - 1];
    base[mti] = (Math.imul(1812433253, prev ^ (prev >>> 30)) + mti) >>> 0;
  }
  return base;
})();

const PY_MT_MAG01 = new Uint32Array([0, 0x9908b0df]);
const PY_TE = new TextEncoder();

function intSeedToPyKey(seed) {
  let n = typeof seed === "bigint" ? seed : BigInt(seed);
  if (n < 0n) n = -n;
  if (n === 0n) return Uint32Array.of(0);
  const words = [];
  while (n > 0n) {
    words.push(Number(n & 0xffffffffn));
    n >>= 32n;
  }
  return Uint32Array.from(words);
}

function pyMtSeedInto(mt, key) {
  mt.set(PY_MT_BASE);
  let i = 1;
  let j = 0;
  const keyLen = key.length;
  let k = MT_N > keyLen ? MT_N : keyLen;
  for (; k > 0; k--) {
    const prev = mt[i - 1];
    mt[i] = ((mt[i] ^ Math.imul(prev ^ (prev >>> 30), 1664525)) + key[j] + j) >>> 0;
    i++;
    j++;
    if (i >= MT_N) {
      mt[0] = mt[MT_N - 1];
      i = 1;
    }
    if (j >= keyLen) j = 0;
  }
  for (k = MT_N - 1; k > 0; k--) {
    const prev = mt[i - 1];
    mt[i] = ((mt[i] ^ Math.imul(prev ^ (prev >>> 30), 1566083941)) - i) >>> 0;
    i++;
    if (i >= MT_N) {
      mt[0] = mt[MT_N - 1];
      i = 1;
    }
  }
  mt[0] = 0x80000000;
}

function pyMtTwist(mt) {
  let kk = 0;
  for (; kk < MT_N - MT_M; kk++) {
    const y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
    mt[kk] = (mt[kk + MT_M] ^ (y >>> 1) ^ PY_MT_MAG01[y & 1]) >>> 0;
  }
  for (; kk < MT_N - 1; kk++) {
    const y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
    mt[kk] = (mt[kk + (MT_M - MT_N)] ^ (y >>> 1) ^ PY_MT_MAG01[y & 1]) >>> 0;
  }
  const y = (mt[MT_N - 1] & 0x80000000) | (mt[0] & 0x7fffffff);
  mt[MT_N - 1] = (mt[MT_M - 1] ^ (y >>> 1) ^ PY_MT_MAG01[y & 1]) >>> 0;
}

function pyMtTemper32(y) {
  y ^= (y >>> 11);
  y ^= (y << 7) & 0x9d2c5680;
  y ^= (y << 15) & 0xefc60000;
  y ^= (y >>> 18);
  return y >>> 0;
}

/**
 * 创建与 CPython random.Random(seed) 逐位一致的 MT19937 实例（Modules/_randommodule.c）。
 * 支持任意非负/负整数（Number / BigInt），按小端 32-bit 字数组走 init_by_array（0 传 [0]）。
 */
export function createPythonMt19937(seed) {
  const mt = new Uint32Array(MT_N);
  pyMtSeedInto(mt, intSeedToPyKey(seed));
  let index = MT_N;

  function nextUint32() {
    if (index >= MT_N) {
      pyMtTwist(mt);
      index = 0;
    }
    return pyMtTemper32(mt[index++]);
  }

  function getrandbits(k) {
    if (!Number.isInteger(k) || k < 0) throw new Error("getrandbits 参数 k 必须为非负整数");
    if (k === 0) return 0;
    if (k <= 32) return (nextUint32() >>> (32 - k)) >>> 0;
    let remaining = k;
    let out = 0n;
    let shift = 0n;
    while (remaining > 0) {
      let r = nextUint32();
      if (remaining < 32) r = r >>> (32 - remaining);
      out |= BigInt(r) << shift;
      shift += 32n;
      remaining -= 32;
    }
    return out;
  }

  function getrandbits8() {
    return (nextUint32() >>> 24) & 0xff;
  }

  // CPython Lib/random.py: randint(0, 255) -> _randbelow_with_getrandbits(256)
  // bit_length(256) === 9，采用 9 位无偏拒绝采样。
  function randint255() {
    while (true) {
      const r = (nextUint32() >>> 23) & 0x1ff;
      if (r < 256) return r;
    }
  }

  // CPython Lib/random.py: randbytes(n) -> getrandbits(n * 8).to_bytes(n, 'little')
  function randbytes(n) {
    if (!Number.isInteger(n) || n < 0) throw new Error("randbytes 长度必须为非负整数");
    const out = new Uint8Array(n);
    let pos = 0;
    const fullWords = n >>> 2;
    for (let w = 0; w < fullWords; w++) {
      const r = nextUint32();
      out[pos++] = r & 0xff;
      out[pos++] = (r >>> 8) & 0xff;
      out[pos++] = (r >>> 16) & 0xff;
      out[pos++] = (r >>> 24) & 0xff;
    }
    const rem = n & 3;
    if (rem > 0) {
      const r = nextUint32() >>> (32 - rem * 8);
      for (let j = 0; j < rem; j++) out[pos++] = (r >>> (8 * j)) & 0xff;
    }
    return out;
  }

  function streamBytes(length, streamMode = "getrandbits8") {
    if (!Number.isInteger(length) || length < 0) throw new Error("流长度必须为非负整数");
    if (streamMode === "randbytes") return randbytes(length);
    const out = new Uint8Array(length);
    if (streamMode === "getrandbits8") {
      for (let i = 0; i < length; i++) out[i] = getrandbits8();
      return out;
    }
    if (streamMode === "randint255") {
      for (let i = 0; i < length; i++) out[i] = randint255();
      return out;
    }
    throw new Error("不支持的 streamMode: " + streamMode + "（支持 getrandbits8 / randint255 / randbytes）");
  }

  return { mt, nextUint32, getrandbits, getrandbits8, randint255, randbytes, streamBytes };
}

/** 快捷导出：生成 CPython random.seed(seed) 对应的前 length 字节密钥流。 */
export function pythonMt19937Stream(seed, length, streamMode = "getrandbits8") {
  return createPythonMt19937(seed).streamBytes(length, streamMode);
}

/**
 * 解析种子边界值：支持 Unix 整数时间戳（十进制 / 0x 十六进制）与常见日期时间字符串
 * （如 "2026-11-12 20:26"、"2026-11-12 20:26:37"、"2026-11-12T20:26:00+08:00"、"2026-11-12T12:26:00Z"）。
 */
export function parseSeedTimestamp(raw, label = "seed") {
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) throw new Error(`${label} 必须为安全整数`);
    return { value: raw, isDate: false, hasSeconds: true, hasTime: true };
  }
  if (typeof raw === "bigint") {
    const n = Number(raw);
    if (!Number.isSafeInteger(n)) throw new Error(`${label} 超出安全整数范围`);
    return { value: n, isDate: false, hasSeconds: true, hasTime: true };
  }
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (/^-?\d+$/.test(s)) {
    const n = Number(s);
    if (!Number.isSafeInteger(n)) throw new Error(`${label} 整数超出范围: ${s}`);
    return { value: n, isDate: false, hasSeconds: true, hasTime: true };
  }
  if (/^0[xX][0-9a-fA-F]+$/.test(s)) {
    const n = Number(BigInt(s));
    if (!Number.isSafeInteger(n)) throw new Error(`${label} 十六进制超出安全整数范围: ${s}`);
    return { value: n, isDate: false, hasSeconds: true, hasTime: true };
  }
  // 带时区偏移 / Z 的 ISO 格式直接交 Date.parse
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const ms = Date.parse(s.replace(" ", "T"));
    if (!Number.isFinite(ms)) throw new Error(`${label} 日期时间无法解析: ${s}`);
    const hasSeconds = /:\d{2}:\d{2}/.test(s);
    return { value: Math.floor(ms / 1000), isDate: true, hasSeconds, hasTime: true };
  }
  // 本地日期时间 YYYY-MM-DD[ HH:MM[:SS]] 或 YYYY/MM/DD[ HH:MM[:SS]]
  const dm = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (dm) {
    const y = Number(dm[1]), mo = Number(dm[2]), d = Number(dm[3]);
    const hasTime = dm[4] !== undefined;
    const h = hasTime ? Number(dm[4]) : 0;
    const mi = hasTime ? Number(dm[5]) : 0;
    const hasSeconds = dm[6] !== undefined;
    const sec = hasSeconds ? Number(dm[6]) : 0;
    const dt = new Date(y, mo - 1, d, h, mi, sec, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) {
      throw new Error(`${label} 日期无效: ${s}`);
    }
    return { value: Math.floor(dt.getTime() / 1000), isDate: true, hasSeconds, hasTime };
  }
  const fallbackMs = Date.parse(s);
  if (Number.isFinite(fallbackMs)) {
    return { value: Math.floor(fallbackMs / 1000), isDate: true, hasSeconds: /:\d{2}:\d{2}/.test(s), hasTime: /:/.test(s) };
  }
  throw new Error(`${label} 格式无法识别（支持 Unix 整数时间戳或日期时间如 2026-11-12 20:26）: ${s}`);
}

function parsePrngCipherInput(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const s = String(input ?? "").trim();
  if (!s) throw new Error("密文输入不能为空（支持 Hex 或 Base64）");
  const cleanHex = s.replace(/^0[xX]/, "").replace(/\s+/g, "");
  if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length % 2 === 0) {
    return hexToBytes(cleanHex);
  }
  try {
    return b64ToBytes(s.replace(/\s+/g, ""));
  } catch {
    throw new Error("密文无法按 Hex（偶数长度）或 Base64 解析");
  }
}

function containsSubBytes(haystack, needle) {
  const nLen = needle.length;
  if (nLen === 0) return true;
  const limit = haystack.length - nLen;
  if (limit < 0) return false;
  const first = needle[0];
  outer: for (let i = 0; i <= limit; i++) {
    if (haystack[i] !== first) continue;
    for (let j = 1; j < nLen; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

function isAllPrintableAscii(buf) {
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i];
    if (!((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d)) return false;
  }
  return true;
}

/**
 * CPython MT19937 时间窗口种子 XOR 爆破。
 * 枚举 [seedStart, seedEnd] 内每个整数种子，按 streamMode 生成密钥流并与密文逐字节异或，
 * 按 crib（明文字串、/regex/flags 或空串全可打印 ASCII 筛选）命中候选。
 */
export function brutePythonMt19937Xor(cipherInput, opts = {}) {
  const cipher = parsePrngCipherInput(cipherInput);
  if (cipher.length === 0 || cipher.length > 65536) {
    throw new Error("密文长度须在 1..65536 字节之间");
  }
  const streamMode = String(opts.streamMode || "getrandbits8");
  if (!["getrandbits8", "randint255", "randbytes"].includes(streamMode)) {
    throw new Error("streamMode 仅支持 getrandbits8 / randint255 / randbytes");
  }
  const maxIterRaw = opts.maxIter == null || opts.maxIter === "" ? 100000 : Number(opts.maxIter);
  if (!Number.isInteger(maxIterRaw) || maxIterRaw < 1 || maxIterRaw > 1000000) {
    throw new Error("maxIter 必须为 1..1000000 的整数");
  }

  const startParsed = parseSeedTimestamp(opts.seedStart, "seedStart");
  if (!startParsed) {
    throw new Error("请填写起始种子或时间 seedStart（如 1794486360 或 2026-11-12 20:26）");
  }
  const endParsed = parseSeedTimestamp(opts.seedEnd, "seedEnd");
  let seedStart = startParsed.value;
  let seedEnd;
  if (!endParsed) {
    if (startParsed.isDate && !startParsed.hasTime) seedEnd = seedStart + 86399;
    else if (startParsed.isDate && !startParsed.hasSeconds) seedEnd = seedStart + 60;
    else seedEnd = seedStart + 60;
  } else {
    seedEnd = endParsed.value;
    if (endParsed.isDate && !endParsed.hasSeconds && seedEnd === seedStart) {
      seedEnd = endParsed.hasTime ? seedStart + 59 : seedStart + 86399;
    }
  }
  if (seedEnd < seedStart) {
    throw new Error(`时间窗口非法：seedEnd (${seedEnd}) 小于 seedStart (${seedStart})`);
  }
  const totalSeeds = seedEnd - seedStart + 1;
  if (totalSeeds > maxIterRaw) {
    throw new Error(`种子窗口共 ${totalSeeds} 个，超过 maxIter=${maxIterRaw} 护栏；请缩小时间范围或调高 maxIter（硬上限 1000000）`);
  }

  const cribStr = String(opts.crib ?? "");
  let matcher;
  if (!cribStr) {
    matcher = (plain) => isAllPrintableAscii(plain);
  } else {
    const rm = cribStr.match(/^\/(.+)\/([gimsuy]*)$/);
    if (rm) {
      let re;
      try {
        re = new RegExp(rm[1], rm[2].replace(/[gy]/g, ""));
      } catch (e) {
        throw new Error("crib 正则非法：" + (e.message || String(e)));
      }
      matcher = (plain) => {
        const dec = decodeUtf8Lossless(plain);
        return dec.ok && re.test(dec.text);
      };
    } else {
      const needle = PY_TE.encode(cribStr);
      matcher = (plain) => containsSubBytes(plain, needle);
    }
  }

  const maxMatches = Number.isInteger(opts.maxMatches) && opts.maxMatches > 0 ? opts.maxMatches : 50;
  const mt = new Uint32Array(MT_N);
  const key1 = new Uint32Array(1);
  const key2 = new Uint32Array(2);
  const ks = new Uint8Array(cipher.length);
  const plain = new Uint8Array(cipher.length);
  const matches = [];
  let truncated = false;

  const fillStream = (len) => {
    let idx = MT_N;
    const next32 = () => {
      if (idx >= MT_N) { pyMtTwist(mt); idx = 0; }
      return pyMtTemper32(mt[idx++]);
    };
    if (streamMode === "getrandbits8") {
      for (let i = 0; i < len; i++) ks[i] = (next32() >>> 24) & 0xff;
    } else if (streamMode === "randint255") {
      for (let i = 0; i < len; i++) {
        let r;
        do { r = (next32() >>> 23) & 0x1ff; } while (r >= 256);
        ks[i] = r;
      }
    } else {
      let pos = 0;
      const fullWords = len >>> 2;
      for (let w = 0; w < fullWords; w++) {
        const r = next32();
        ks[pos++] = r & 0xff;
        ks[pos++] = (r >>> 8) & 0xff;
        ks[pos++] = (r >>> 16) & 0xff;
        ks[pos++] = (r >>> 24) & 0xff;
      }
      const rem = len & 3;
      if (rem > 0) {
        const r = next32() >>> (32 - rem * 8);
        for (let j = 0; j < rem; j++) ks[pos++] = (r >>> (8 * j)) & 0xff;
      }
    }
  };

  for (let s = seedStart; s <= seedEnd; s++) {
    const absVal = s < 0 ? -s : s;
    if (absVal <= 0xffffffff) {
      key1[0] = absVal >>> 0;
      pyMtSeedInto(mt, key1);
    } else {
      key2[0] = absVal & 0xffffffff;
      key2[1] = Math.floor(absVal / 0x100000000) >>> 0;
      pyMtSeedInto(mt, key2);
    }
    fillStream(cipher.length);
    for (let i = 0; i < cipher.length; i++) plain[i] = cipher[i] ^ ks[i];
    if (matcher(plain)) {
      const dec = decodeUtf8Lossless(plain);
      const isoUtc = (s >= 0 && s <= 4102444800) ? new Date(s * 1000).toISOString() : "";
      matches.push({
        seed: s,
        isoUtc,
        plaintext: dec.ok ? dec.text : bytesToEscapedText(plain),
        plaintextBytes: plain.slice(),
        plaintextHex: bytesToHex(plain),
        keystreamHex: bytesToHex(ks),
      });
      if (matches.length >= maxMatches) {
        truncated = s < seedEnd;
        break;
      }
    }
  }

  return {
    checked: totalSeeds,
    seedStart,
    seedEnd,
    streamMode,
    cipherLen: cipher.length,
    crib: cribStr,
    truncated,
    matches,
  };
}

// ============================================================
// run：主入口
// ============================================================
function prngAttackRun(text, p) {
  const mode = (p && p.mode) || "lcg";
  if (mode === "msvcrtBytes") {
    const candidates = recoverMsvcrtBytes(text, p || {});
    return ["MSVCRT rand()%256 连续字节恢复 / Byte-output recovery", `候选 seed mod 2^24: ${candidates.length}`,
      ...candidates.flatMap(c => [`seed mod 2^24 = ${c.seed24} (0x${c.seed24.toString(16).padStart(6, "0")})`, `YYYYMMDD candidates = ${c.dates.join(", ") || "none in selected range"}`, `next bytes = ${bytesToHex(c.prediction)}`]),
      "每个低24位候选有256个不可区分的32位seed；只有日期等外部约束可进一步确定。不是glibc rand。"].join("\n");
  }
  if (mode === "pythonMt19937") {
    const res = brutePythonMt19937Xor(text, {
      streamMode: p && p.streamMode,
      seedStart: p && p.seedStart,
      seedEnd: p && p.seedEnd,
      crib: p && p.crib,
      maxIter: p && p.maxIter,
    });
    const out = [
      "=== Python random (MT19937 init_by_array) 时间窗口种子 XOR 爆破 ===",
      `窗口: [${res.seedStart}, ${res.seedEnd}]（共 ${res.checked} 个种子） | streamMode=${res.streamMode} | cipher=${res.cipherLen}B`,
      `匹配规则: ${res.crib ? res.crib : "全可打印 ASCII"} | 命中数: ${res.matches.length}${res.truncated ? "（已达返回上限）" : ""}`,
      "",
    ];
    if (res.matches.length === 0) {
      out.push("✗ 窗口内未找到匹配种子。请检查时间时区、streamMode（getrandbits8 / randint255 / randbytes）或放宽 crib。");
    } else {
      for (const m of res.matches) {
        out.push(`✓ seed = ${m.seed}${m.isoUtc ? ` (${m.isoUtc})` : ""}`);
        out.push(`  明文: ${m.plaintext}`);
        out.push(`  明文 Hex: ${m.plaintextHex}`);
        out.push(`  密钥流 Hex: ${m.keystreamHex}`);
      }
    }
    return out.join("\n");
  }
  const lines = [];
  lines.push("=== PRNG 破解（" + (mode === "lcg" ? "LCG 参数恢复" : "MT19937 状态恢复") + "） ===");
  lines.push("");

  const nums = parseNumbers(text);
  if (nums.length === 0) {
    lines.push("✗ 未解析到数字。每行一个十进制或 0x 十六进制数字（# 或 // 开头注释行可省略）。");
    return lines.join("\n");
  }
  lines.push("解析到 " + nums.length + " 个数字。");
  lines.push("");

  if (mode === "lcg") {
    const knownM = (p && p.modulus) ? String(p.modulus).trim() : "";
    let m = 0n;
    if (knownM) {
      if (/^0x[0-9a-fA-F]+$/.test(knownM)) m = BigInt(knownM);
      else if (/^\d+$/.test(knownM)) m = BigInt(knownM);
      else {
        lines.push("✗ 模数格式错误（需十进制或 0x 前缀十六进制）");
        return lines.join("\n");
      }
    }
    try {
      const r = lcgRecover(nums, m);
      lines.push("--- 恢复结果 ---");
      lines.push("a (乘数) = " + r.a.toString());
      lines.push("c (增量) = " + r.c.toString());
      lines.push("m (模数) = " + r.m.toString());
      lines.push("下一个预测值 = " + r.nextPredict.toString());
      if (r.mismatches.length > 0) {
        lines.push("");
        lines.push("⚠ 内部一致性检查：以下索引的输出与恢复参数不符（可能模数错或非纯 LCG）：");
        lines.push("  索引: " + r.mismatches.join(", "));
      } else {
        lines.push("");
        lines.push("✓ 内部一致性检查通过（所有输出均符合 x_{n+1} = (a*x_n + c) mod m）");
      }
      if (!knownM) {
        lines.push("");
        lines.push("⚠ 模数由二阶行列式 u_i = t_{i+2}·t_i - t_{i+1}² 的 GCD 推出，采样较少时可能是真实模数的整数倍。若结果异常请增加输出个数或填已知模数重试。");
        lines.push("  CTF 常见 LCG 模数：2^31 (glibc rand)、2^32、2^48、2^64。");
      }
    } catch (e) {
      lines.push("✗ " + (e.message || String(e)));
    }
    return lines.join("\n");
  }

  if (mode === "mt19937") {
    if (nums.length < MT_N) {
      lines.push("✗ MT19937 需 624 个连续 32 位输出，实给 " + nums.length + "。");
      lines.push("  Python random.getrandbits(32) 连续输出 624 个即可。");
      return lines.join("\n");
    }
    try {
      const r = mt19937Recover(nums);
      lines.push("--- 恢复结果 ---");
      lines.push("✓ 已从 624 个输出恢复内部 state（624 × 32 位）。");
      lines.push("下一个预测输出（第 625 个）= " + r.nextOut.toString());
      lines.push("");
      lines.push("state[0..3]（前 4 个 32 位状态，校验用）:");
      for (let i = 0; i < 4 && i < r.state.length; i++) {
        lines.push("  state[" + i + "] = 0x" + r.state[i].toString(16).padStart(8, "0"));
      }
      lines.push("");
      lines.push("说明: ");
      lines.push("  · Python random.getrandbits(32) 走 MT19937，624 输出为一周期。");
      lines.push("  · 624 输出后 state 自动 twist（generate），第 625 个即新周期首个输出。");
      lines.push("  · untemper 反向 4 步（11/7/15/18 移位）恢复原 state。");
    } catch (e) {
      lines.push("✗ " + (e.message || String(e)));
    }
    return lines.join("\n");
  }

  return "未知模式: " + mode;
}

// ============================================================
// 注册
// ============================================================
register({
  id: "prngAttack",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"attack"},
  tags: ["domain:security","purpose:cryptanalysis","data:text"],
  cat: "crypto",
  name: "PRNG 破解（LCG / MT19937）",
  desc: "LCG 参数恢复（差分法推 a/c/m，可填已知模数）+ MT19937 状态恢复（624 输出 untemper + 预测下一值）+ MSVCRT 字节截断恢复 + Python MT19937（init_by_array）时间窗口种子 XOR 爆破",
  params: [
    {
      key: "mode", label: "模式", type: "select", default: "lcg",
      options: [
        { value: "lcg", label: "LCG 完整状态输出参数恢复" },
        { value: "mt19937", label: "MT19937 状态恢复（Python random）" },
        { value: "msvcrtBytes", label: "MSVCRT rand()%256 字节截断／日期seed恢复" },
        { value: "pythonMt19937", label: "Python random (MT19937) 时间窗口种子 XOR 爆破" },
      ],
    },
    { key: "modulus", label: "已知模数 m（LCG 可选，留空自动推）", type: "text", default: "", placeholder: "如 2147483648 (2^31) 或 0x80000000，留空自动推" },
    { key: "yearStart", label: "日期seed起始年（MSVCRT）", type: "number", default: 2020 },
    { key: "yearEnd", label: "日期seed结束年（MSVCRT，最多200年）", type: "number", default: 2030 },
    { key: "predictBytes", label: "预测后续字节数（MSVCRT）", type: "number", default: 16, min: 0, max: 256 },
    {
      key: "streamMode", label: "Python 字节流方式（pythonMt19937）", type: "select", default: "getrandbits8",
      options: [
        { value: "getrandbits8", label: "getrandbits(8)（高 8 位）" },
        { value: "randint255", label: "randint(0, 255)（9 位拒绝采样）" },
        { value: "randbytes", label: "randbytes(n)（小端批量字节）" },
      ],
    },
    { key: "seedStart", label: "起始种子/时间（pythonMt19937）", type: "text", default: "", placeholder: "Unix 整数时间戳或日期如 2026-11-12 20:26" },
    { key: "seedEnd", label: "结束种子/时间（pythonMt19937，留空自动推 1 分钟）", type: "text", default: "", placeholder: "如 1794486420 或 2026-11-12 20:27" },
    { key: "crib", label: "目标明文匹配（pythonMt19937，支持 /regex/i）", type: "text", default: "flag{", placeholder: "如 flag{ 或 /CTF\\{.*\\}/i，留空按全可打印 ASCII 筛选" },
    { key: "maxIter", label: "最大枚举种子数护栏（pythonMt19937）", type: "number", default: 100000, min: 1, max: 1000000 },
  ],
  run: prngAttackRun,
});

export { lcgRecover, mt19937Recover, untemper, temper };
