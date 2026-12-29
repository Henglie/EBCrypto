/*
 * rsatoolExt.js — RSA 攻击扩展组（cat:'crypto'，run 型）。
 *
 * 覆盖（全部 run 单向，返回多行报告文本）：
 * - rsaDpDqLeak：dp/dq 泄露求 d（完整算法实现，核心攻击）
 * - rsaLsbOracle：LSB Oracle 攻击（真实现：①自带 m 的完整模拟；②粘贴 oracle 响应序列逐轮恢复 m）
 * - rsaBleichenbacher：Bleichenbacher PKCS#1 v1.5 padding oracle 攻击（真实现：serverKey 本地
 *   模拟 oracle 侧私钥 d / p,q，标准区间归约循环解出 m，带 maxS 护栏与进度节流）
 * - rsaCoppersmith：Coppersmith 小根攻击（真实现：Howgrave-Graham 构格 + BigInt LLL，
 *   落地 CTF 最常用 stereotyped message 场景——已知明文前缀/后缀 + 未知字节数恢复完整明文）
 * - rsaBonehDurfee：Boneh-Durfee 攻击提示（d < N^0.292 条件检查）
 *
 * 复用 rsatool.js 的纯算法：parseBigInts, egcd, bigGcd, crt, isqrt, iroot；
 * 复用 lllAttack.js 的 BigInt LLL（lllReduce，精确有理数 GSO）——不重造格归约。
 *
 * 算法依据：
 * - Howgrave-Graham 1997《Approximate integer common divisors》+ Coppersmith 1997
 *   《Small solutions to polynomial equations...》；格构造照 Boneh《Twenty Years of Attacks
 *   on the RSA Cryptosystem》§5 的单变量 small_roots 标准构型（n^{m-j}·f^j·x^i + f^m·x^i 平移）。
 * - LSB Oracle 照标准二分（Ritzenhofen / CTF 惯例）：c·2^{e·i} 逐轮查询，区间 [L,R) 对分。
 * - Bleichenbacher 照原论文 1998《Chosen ciphertext attacks against protocols based on the
 *   RSA encryption standard PKCS #1》Step 1/2a/2b/2c/3/4 区间归约。
 * - oracle 模拟侧恒等式：c'^d = (c·s^e)^d ≡ m·s (mod n)（gcd(s,n)=1 时），本地模拟只需
 *   一次 m=c^d mod n 预计算 + 每查询一次 BigInt 乘法，等价于逐次 modPow 解密（概率上
 *   gcd(s,n)≠1 的可能性 ~2^{-500}，最终以 m^e≡c mod n 校验兜底）。
 *
 * 【红线遵守】
 * - 纯前端零外发：纯 BigInt，浏览器/Node 均可跑，无 node 专属 API。
 * - 独立文件自注册：文件内 register，不改 main.js / i18n 主表。
 * - core 层零 UI 依赖（仅 import registry / rsatool / lllAttack）。
 *
 * 契约：register({ id, cat:"crypto", name, desc, params, run })，无 detect。
 */
import { register } from "./registry.js";
import { parseCryptoParams } from "./cryptoParamParser.js";
import {
  egcd,
  bigGcd,
  crt,
  isqrt,
  iroot,
} from "./rsatool.js";
import { lllReduce } from "./lllAttack.js";
import { modPow as fastModPow } from "./primeGen.js"; // 共享 Montgomery+窗口快路径

// ============ 通用工具 ============
function modPow(base, exp, mod) {
  if (mod === 1n) return exp > 0n ? 0n : 1n; // 保留原边界语义
  return fastModPow(base, exp, mod); // 底数归一化 / 负指数返回 1 与原实现一致
}

function modInverse(a, m) {
  const [g, x] = egcd(a, m);
  if (g !== 1n) throw new Error("模逆不存在: gcd=" + g);
  return ((x % m) + m) % m;
}

function isProbablePrime(n, rounds = 20) {
  if (n < 2n) return false;
  if (n === 2n || n === 3n) return true;
  if (n % 2n === 0n) return false;
 // Miller-Rabin
  let d = n - 1n, r = 0n;
  while (d % 2n === 0n) { d >>= 1n; r++; }
  const witnesses = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (let i = 0; i < Math.min(rounds, witnesses.length); i++) {
    const a = witnesses[i];
    if (a >= n) continue;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let j = 0n; j < r - 1n; j++) {
      x = (x * x) % n;
      if (x === n - 1n) { composite = false; break; }
    }
    if (composite) return false;
  }
  return true;
}

// BigInt 带符号整除：floor(a/b)（BigInt 原生 / 向 0 截断，负数需修正）
function divFloor(a, b) {
  const q = a / b;
  if (a % b !== 0n && (a < 0n) !== (b < 0n)) return q - 1n;
  return q;
}
// ceil(a/b)，b>0，a 可负
function divCeil(a, b) {
  if (a >= 0n) return (a + b - 1n) / b;
  return -((-a) / b);
}
// BigInt → 字节数组（MSB 优先，定长 k；不足左补零）
function bigToBytes(x, k) {
  const out = new Uint8Array(k);
  for (let i = k - 1; i >= 0; i--) { out[i] = Number(x & 0xffn); x >>= 8n; }
  return out;
}
// 字节数组 → BigInt（MSB 优先）
function bigFromBytes(bytes) {
  let x = 0n;
  for (const b of bytes) x = (x << 8n) | BigInt(b);
  return x;
}
function bytesToHexStr(b) {
  let s = "";
  for (const x of b) s += x.toString(16).padStart(2, "0");
  return s;
}
function bytesToUtf8Safe(b) {
  try { return new TextDecoder("utf-8", { fatal: false }).decode(b); }
  catch { return "(解码失败)"; }
}

// ============ 1. dp/dq 泄露求 d（完整实现） ============
/**
 * dp 泄露攻击：已知 e, n, dp = d mod (p-1) → 求 p → 求 d。
 * 原理：dp * e ≡ 1 (mod p-1) → dp*e - 1 = k*(p-1) for some k ∈ [1, e)
 * 遍历 k: p = (dp*e - 1)/k + 1，检查 p | n 且 p 是素数。
 * @param {bigint} e 公钥指数
 * @param {bigint} n 模数
 * @param {bigint} dp dp = d mod (p-1)
 * @returns {{p, q, d, k} | null}
 */
export function dpLeakFactor(e, n, dp) {
  const dpE = dp * e - 1n;
  for (let k = 1n; k < e; k++) {
    if (dpE % k !== 0n) continue;
    const pCandidate = dpE / k + 1n;
    if (pCandidate <= 1n || pCandidate >= n) continue;
    if (n % pCandidate === 0n) {
      const q = n / pCandidate;
      if (pCandidate * q === n) {
        const phi = (pCandidate - 1n) * (q - 1n);
        const d = modInverse(e, phi);
        return { p: pCandidate, q, d, k };
      }
    }
  }
  return null;
}

/**
 * dp + dq 泄露攻击：已知 e, n, dp, dq → 直接求 d（无需分解 n）。
 * 原理：d ≡ dp (mod p-1), d ≡ dq (mod q-1)，用 CRT 合并。
 * 但需要先知道 p, q。如果只有 dp 和 dq 而不知 p/q，先用 dp 泄露分解 n。
 * @param {bigint} e
 * @param {bigint} n
 * @param {bigint} dp
 * @param {bigint} dq
 * @returns {{p, q, d, dp, dq} | null}
 */
export function dpDqLeak(e, n, dp, dq) {
 // 先用 dp 泄露分解 n
  const factored = dpLeakFactor(e, n, dp);
  if (!factored) return null;
  const { p, q } = factored;
 // 验证 dq
  const d = modInverse(e, (p - 1n) * (q - 1n));
  const dqCheck = d % (q - 1n);
  return { p, q, d, dp, dq, dqValid: dqCheck === dq };
}

function runDpDqLeak(text, p) {
  const eStr = String((p && p.e) || "").trim();
  const nStr = String((p && p.n) || "").trim();
  const dpStr = String((p && p.dp) || "").trim();
  const dqStr = String((p && p.dq) || "").trim();
  if (!eStr || !nStr || !dpStr) return "需在参数框填入 e、n、dp（十进制，dq 可选；主输入框不再使用）";
  const e = BigInt(eStr), n = BigInt(nStr), dp = BigInt(dpStr);
  const dq = dqStr ? BigInt(dqStr) : undefined;
  let header = `dp/dq 泄露攻击\n  e  = ${e}\n  n  = ${n}\n  dp = ${dp}`;
  if (dq !== undefined) header += `\n  dq = ${dq}`;

  const result = dq !== undefined
    ? dpDqLeak(e, n, dp, dq)
    : dpLeakFactor(e, n, dp);

  if (!result) {
    return header + "\n\n攻击失败：遍历 k=1..e-1 未找到合法因子 p。\n可能 dp 不是 d mod (p-1)，或 e 过大。";
  }

  let lines = [header, "", "=== 攻击成功 ==="];
  lines.push(`  p = ${result.p}`);
  lines.push(`  q = ${result.q}`);
  lines.push(`  d = ${result.d}`);
  if (result.k !== undefined) lines.push(`  k = ${result.k} (dp*e-1 = k*(p-1))`);
  if (result.dqValid !== undefined) {
    lines.push(`  dq 验证: ${result.dqValid ? "通过 ✓" : "不通过 ✗ (dq 可能不对应此密钥)"}`);
  }
  lines.push("");
  lines.push("原理: dp*e ≡ 1 (mod p-1) → dp*e-1 = k*(p-1), k ∈ [1,e)");
  lines.push("     遍历 k 求 p = (dp*e-1)/k + 1，检查 p | n");
  return lines.join("\n");
}

function parseOracleBigInt(raw, label, { min = 0n, max = null, oddRequired = false } = {}) {
  const s = String(raw ?? "").trim();
  if (!s) throw new Error(`缺少${label}`);
  if (!/^(?:\d+|0x[0-9a-fA-F]+)$/i.test(s)) {
    throw new Error(`${label} 必须为非负整数（十进制或 0x 十六进制）`);
  }
  const val = BigInt(s);
  if (val < min) throw new Error(`${label} 必须 >= ${min}`);
  if (max !== null && val > max) throw new Error(`${label} 必须 < ${max + 1n}`);
  if (oddRequired && (val & 1n) === 0n) throw new Error(`${label} 必须为奇数（RSA 模数要求奇整数）`);
  return val;
}

function oracleProductError(code, message, text = message, json = {}) {
  return {
    status: "error",
    error: { code, message },
    text: String(text || message),
    json,
  };
}

// ============ 2. LSB Oracle 攻击（真实现） ============
function lsbOracleAttackCore(n, e, c, m, maxBits = 0) {
  const nBits = bigBitLen(n);
  const limit = maxBits > 0 ? Math.min(maxBits, nBits) : nBits;
  const twoE = modPow(2n, e, n);
  // 口径：第 i 轮（i≥1）响应 = LSB(m·2^i mod n) = floor(m·2^i/n) 的奇偶（n 奇）→ 决定第 i 次对分。
  // 第 0 轮响应 LSB(m) 本身不携带对分信息（floor(m/n)=0 恒），仅用于收尾修正/校验。
  // 恢复用精确网格：K_i = k_i 的二进制（b_1..b_i），m ∈ [n·K/2^N, n·(K+1)/2^N)，N=nBits-1。
  let cCur = c;
  let K = 0n;
  const steps = [];
  for (let i = 1; i < limit; i++) {
    cCur = (cCur * twoE) % n;
    // 模拟 oracle: Dec(cCur) = m * 2^i mod n 的最低位
    const shifted = (m * modPow(2n, BigInt(i), n)) % n;
    const bit = shifted & 1n;
    K = K * 2n + bit;
    if (i < 20 || i === limit - 1) {
      const lo = (n * K) >> BigInt(i);
      const hiC = ((n * (K + 1n)) + ((1n << BigInt(i)) - 1n)) >> BigInt(i);
      steps.push(`步骤 ${String(i).padStart(3)}: oracle(c*(2^e)^${i} mod n) → bit=${bit} | m ∈ [${lo}, ${hiC})`);
    } else if (i === 20) {
      steps.push("  ... (省略中间步骤) ...");
    }
  }
  // 终态：N = limit-1 次对分 → 精确网格 [ceil(n·K/2^N), floor((n·(K+1)-1)/2^N)]，结合 LSB(m) 与 m^e ≡ c 定夺
  const N2 = BigInt(Math.max(1, limit - 1));
  const pow2N = 1n << N2;
  const loExact = limit <= 1 ? 0n : divCeil(n * K, pow2N);
  const hiExact = limit <= 1 ? (n - 1n) : divFloor(n * (K + 1n) - 1n, pow2N);
  const lsb0 = m & 1n;
  let finalM = null;
  if (limit > 1) {
    for (let cand = loExact; cand <= hiExact; cand++) {
      if (cand >= 0n && cand < n && (cand & 1n) === lsb0 && modPow(cand, e, n) === c) {
        finalM = cand;
        break;
      }
    }
    if (finalM === null) {
      for (let cand = loExact; cand <= hiExact; cand++) {
        if (cand >= 0n && cand < n && modPow(cand, e, n) === c) {
          finalM = cand;
          break;
        }
      }
    }
  }
  const verified = finalM !== null && modPow(finalM, e, n) === c;
  const matched = finalM !== null && finalM === m && verified;
  const displayM = finalM !== null ? finalM : loExact;
  const lines = [
    "LSB Oracle 攻击（模拟模式，已知明文验证）",
    `  n = ${n}`,
    `  e = ${e}`,
    `  c = ${c}`,
    `  对分轮数: ${Math.max(0, limit - 1)}（响应序列含第 0 轮共 ${limit} 位）`,
    "",
    ...steps.slice(0, Math.min(steps.length, 25)),
    "",
    `恢复明文 m = ${displayM}`,
    `实际明文 m = ${m}`,
    `匹配: ${matched ? "✓ 成功" : "✗ 失败"}`,
    `校验: m^e mod n ${verified ? "≡ c ✓" : "≠ c ✗"}`,
    "",
    "原理: oracle(Dec(c')) 返回明文最低位。c' = c * 2^e mod n → Dec(c') = 2m mod n。",
    "     若 2m < n → LSB=0, m ∈ [0, n/2)；若 2m ≥ n → LSB=1, m ∈ [n/2, n)。",
    "     每次乘 2（密文乘 2^e），二分逼近明文区间，log2(n) 轮恢复全部位。",
  ];
  const text = lines.join("\n");
  if (!matched) {
    return oracleProductError(
      "RSA_LSB_SIM_FAILED",
      "模拟恢复结果与给定明文或 m^e mod n === c 校验不匹配",
      text,
      { mode: "simulate", matched: false, verified, rounds: limit },
    );
  }
  return {
    status: "ok",
    text,
    json: { mode: "simulate", matched: true, verified: true, rounds: limit },
  };
}

/**
 * RSA LSB Oracle 攻击（模拟模式：已知 m 时本地模拟 oracle，逐位恢复并验证）。
 * @param {bigint} n
 * @param {bigint} e
 * @param {bigint} c
 * @param {bigint} m 明文（模拟 oracle 用）
 * @param {number} maxBits 最多恢复位数
 * @returns {string} 多行报告
 */
export function lsbOracleAttack(n, e, c, m, maxBits = 0) {
  return lsbOracleAttackCore(n, e, c, m, maxBits).text;
}

function lsbOracleFromLogCore(n, e, c, oracleLog) {
  const nBits = bigBitLen(n);
  const rawLog = String(oracleLog ?? "");
  const compact = rawLog.replace(/\s+/g, "");
  const lines = [];
  lines.push("LSB Oracle 攻击（oracle 响应序列模式）");
  lines.push(`  n = ${n}`);
  lines.push(`  e = ${e}`);
  lines.push(`  c = ${c}`);

  if (!compact) {
    lines.push("  解析到响应位: 0 个（需要 " + nBits + " 轮）");
    lines.push("");
    lines.push("× 响应序列为空：请在 oracleLog 参数粘贴逐轮 oracle 响应（每轮一位 0/1，每行一轮）。");
    lines.push("  第 i 轮查询 = c·(2^e)^i mod n，响应 = 该密文解密结果的最低位。");
    lines.push(`  共需 ${nBits} 轮（n 的位长）。`);
    return oracleProductError(
      "RSA_LSB_EMPTY_LOG",
      `oracleLog 为空；需要 ${nBits} 轮 0/1 响应`,
      lines.join("\n"),
      { mode: "recover", parsedBits: 0, requiredRounds: nBits },
    );
  }

  if (!/^[01]+$/.test(compact)) {
    lines.push(`  解析失败：含非 0/1 字符（需要 ${nBits} 轮纯 0/1 响应）`);
    lines.push("");
    lines.push("× oracleLog 格式非法：仅允许 0、1 与空白分隔符（空格/换行）。");
    return oracleProductError(
      "RSA_LSB_INVALID_LOG",
      "oracleLog 含非 0/1 非法字符；仅允许 0、1 与空白分隔",
      lines.join("\n"),
      { mode: "recover", parsedBits: 0, requiredRounds: nBits },
    );
  }

  const bits = Array.from(compact, (ch) => BigInt(ch));
  lines.push(`  解析到响应位: ${bits.length} 个（需要 ${nBits} 轮）`);

  if (bits.length < nBits) {
    lines.push("");
    lines.push(`× 响应不足：需要 ${nBits} 轮（n 的位长），实际只有 ${bits.length} 轮，还差 ${nBits - bits.length} 轮。`);
    lines.push("  请补齐剩余轮次的 oracle 响应后再运行。");
    lines.push(`  第 ${bits.length} 轮（下一轮）查询密文 = c·(2^e)^${bits.length} mod n。`);
    return oracleProductError(
      "RSA_LSB_SHORT_LOG",
      `响应不足：需要 ${nBits} 轮（n 的位长），实际只有 ${bits.length} 轮，还差 ${nBits - bits.length} 轮`,
      lines.join("\n"),
      { mode: "recover", parsedBits: bits.length, requiredRounds: nBits, remainingRounds: nBits - bits.length },
    );
  }
  if (bits.length > nBits) {
    lines.push(`  响应多于需要，取前 ${nBits} 位（多余 ${bits.length - nBits} 位忽略）。`);
  }

  // 口径：响应第 i 个（i 从 0）= LSB(c·(2^i)^e mod n 的解密) = LSB(m·2^i mod n)。
  // i=0 → LSB(m)，不携带对分信息（floor(m/n)=0 恒），留作收尾修正；
  // i≥1 → floor(m·2^i/n) 的奇偶 → 依次决定第 i 次对分。
  // 恢复用精确网格：K = b_1..b_N 的二进制（N = nBits-1），m ∈ [n·K/2^N, n·(K+1)/2^N)（宽 <2），
  // 终态候选在整数闭区间 [ceil(n·K/2^N), floor((n·(K+1)-1)/2^N)] 内结合第 0 位奇偶 + m^e ≡ c 定夺。
  const twoE = modPow(2n, e, n);
  let cCur = c;
  let K = 0n;
  const shown = [];
  const N = nBits - 1;
  for (let i = 1; i <= N; i++) {
    cCur = (cCur * twoE) % n;
    const bit = bits[i];
    K = K * 2n + bit;
    if (i < 6 || i >= N - 2) {
      const lo = (n * K) >> BigInt(i);
      const hiC = ((n * (K + 1n)) + ((1n << BigInt(i)) - 1n)) >> BigInt(i);
      shown.push(`  轮 ${String(i).padStart(3)}: 查询 c·(2^e)^${i} mod n → 响应 ${bit} | m ∈ [${lo}, ${hiC})`);
    } else if (i === 6) {
      shown.push("  ...（中间轮次省略）...");
    }
  }
  const lsb0 = bits[0];
  const pow2N = 1n << BigInt(N);
  const loExact = N <= 0 ? 0n : divCeil(n * K, pow2N);
  const hiExact = N <= 0 ? (n - 1n) : divFloor(n * (K + 1n) - 1n, pow2N);
  let m = null;
  for (let cand = loExact; cand <= hiExact; cand++) {
    if (cand >= 0n && cand < n && (cand & 1n) === lsb0 && modPow(cand, e, n) === c) {
      m = cand;
      break;
    }
  }
  lines.push("");
  lines.push("● 二分过程（首尾采样）");
  lines.push(...shown);
  lines.push("");
  if (m !== null) {
    const k = Math.ceil(nBits / 8);
    const mb = bigToBytes(m, k);
    const recoveredDec = m.toString();
    const recoveredHex = "0x" + bytesToHexStr(mb);
    lines.push("=== 攻击成功 ===");
    lines.push(`恢复明文 m = ${recoveredDec}`);
    lines.push(`hex = ${recoveredHex}`);
    lines.push(`UTF-8 尝试: ${bytesToUtf8Safe(mb)}`);
    lines.push("校验: m^e mod n ≡ c ✓");
    lines.push("");
    lines.push("原理: 第 i 轮（i≥1）查询 c·(2^e)^i mod n，Dec = 2^i·m mod n，其最低位 = floor(2^i·m/n) 的奇偶，");
    lines.push("     给出 m 落在当前区间的上/下半区；第 0 轮响应 LSB(m) 用于终态奇偶修正。");
    return {
      status: "ok",
      text: lines.join("\n"),
      json: {
        mode: "recover",
        recoveredDec,
        recoveredHex,
        verified: true,
        rounds: nBits,
      },
    };
  }
  lines.push("× 二分完成但候选均未通过校验。");
  lines.push(`  终态精确网格区间 [${loExact}, ${hiExact}]`);
  lines.push("  请确认响应序列口径：第 i 个响应 = LSB(c·(2^i)^e mod n 的解密)，i 从 0 计（第 0 个 = c 本身的 LSB(m)）。");
  lines.push("");
  lines.push("原理: 第 i 轮（i≥1）查询 c·(2^e)^i mod n，Dec = 2^i·m mod n，其最低位 = floor(2^i·m/n) 的奇偶，");
  lines.push("     给出 m 落在当前区间的上/下半区；第 0 轮响应 LSB(m) 用于终态奇偶修正。");
  return oracleProductError(
    "RSA_LSB_VERIFY_FAILED",
    "二分恢复候选未通过 LSB(m) 与 m^e mod n === c 校验",
    lines.join("\n"),
    {
      mode: "recover",
      recoveredDec: null,
      recoveredHex: null,
      verified: false,
      rounds: nBits,
    },
  );
}

/**
 * LSB Oracle 攻击（真实模式：用户粘贴逐轮 oracle 响应序列）。
 * 响应序列 = 每轮一位 0/1（第 i 轮对应查询 c·(2^e)^i mod n 的解密最低位），
 * 支持每行一位或连续 0/1 串（解析时忽略空白）。
 * @param {bigint} n
 * @param {bigint} e
 * @param {bigint} c
 * @param {string} oracleLog 响应序列文本
 * @returns {string} 多行报告
 */
export function lsbOracleFromLog(n, e, c, oracleLog) {
  return lsbOracleFromLogCore(n, e, c, oracleLog).text;
}

function lsbOracleExplain(n, e, c) {
  const nBits = n !== null ? bigBitLen(n) : null;
  const lines = ["LSB Oracle 攻击"];
  if (n !== null) lines.push(`  n = ${n} (${nBits} bits)`);
  if (e !== null) lines.push(`  e = ${e}`);
  if (c !== null) lines.push(`  c = ${c}`);
  lines.push("");
  lines.push("两种用法（可通过 mode 显式切换 recover / simulate）：");
  lines.push(
    `  1. oracleLog（recover 模式）：粘贴逐轮 oracle 响应序列（每轮一位 0/1，每行一轮；连续 0/1 串亦可），` +
    (nBits !== null ? `\n     共需 ${nBits} 位（n 的位长）。` : "\n     共需 bitLen(n) 位。"),
  );
  lines.push("     第 i 个响应 = LSB(c·(2^e)^i mod n 的解密)，i 从 0 计：第 0 个 = LSB(m)，第 i≥1 个决定第 i 次区间对分。");
  lines.push("  2. m（simulate 模式）：仅用于本地测试时提供已知明文 m 模拟 oracle 并验证二分正确性（非模拟模式不读取也不回显 m）。");
  lines.push("");
  lines.push("原理：c' = c·2^e mod n → Dec(c') = 2m mod n；LSB(2m mod n) = floor(2m/n) 的奇偶 →");
  lines.push("     LSB=0 → m ∈ 下半区，LSB=1 → m ∈ 上半区。逐轮密文乘 2^e、区间对分，log2(n) 轮收敛。");
  return {
    status: "ok",
    text: lines.join("\n"),
    json: {
      mode: "explain",
      hasParams: Boolean(n !== null || e !== null || c !== null),
      modulusBits: nBits,
      requiredRounds: nBits,
      eProvided: e !== null,
      cProvided: c !== null,
    },
  };
}

function runLsbOracle(text, p) {
  const params = p && typeof p === "object" ? p : {};
  const hasMode = Object.prototype.hasOwnProperty.call(params, "mode") && params.mode !== undefined;
  const mode = hasMode ? params.mode : "auto";
  if (!["auto", "explain", "recover", "simulate"].includes(mode)) {
    return oracleProductError(
      "RSA_LSB_UNKNOWN_MODE",
      `未知运行模式: ${String(mode)}（允许 auto / explain / recover / simulate）`,
      `未知运行模式: ${String(mode)}（允许 auto / explain / recover / simulate）`,
      { mode: String(mode), errorCode: "RSA_LSB_UNKNOWN_MODE" },
    );
  }

  let maxBits = 0;
  if (params.maxBits !== undefined && params.maxBits !== "" && params.maxBits !== null) {
    const rawMaxBits = Number(params.maxBits);
    if (!Number.isFinite(rawMaxBits) || !Number.isInteger(rawMaxBits) || rawMaxBits < 0) {
      return oracleProductError(
        "RSA_LSB_INVALID_PARAMS",
        "maxBits 必须为非负整数（0 表示自动取 n 的位长）",
        "参数解析失败：maxBits 必须为非负整数",
        { mode, errorCode: "RSA_LSB_INVALID_PARAMS" },
      );
    }
    maxBits = rawMaxBits;
  }

  const nStr = String(params.n ?? "").trim();
  const eStr = String(params.e ?? "").trim();
  const cStr = String(params.c ?? "").trim();
  const mStr = String(params.m ?? "").trim();
  const logStr = String(params.oracleLog ?? "");

  if (mode === "explain") {
    let n = null, e = null, c = null;
    try {
      if (nStr) n = parseOracleBigInt(nStr, "模数 n", { min: 3n, oddRequired: true });
      if (eStr) e = parseOracleBigInt(eStr, "公钥指数 e", { min: 1n });
      if (cStr) c = parseOracleBigInt(cStr, "密文 c", { min: 0n, max: n !== null ? n - 1n : null });
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      return oracleProductError("RSA_LSB_INVALID_PARAMS", msg, `参数解析失败：${msg}`, { mode: "explain", errorCode: "RSA_LSB_INVALID_PARAMS" });
    }
    return lsbOracleExplain(n, e, c);
  }

  if (!nStr || !eStr || !cStr) {
    const msg = "需在参数框填入 n、e、c（十进制）；recover 模式需填 oracleLog，simulate 模式需填模拟明文 m";
    return oracleProductError("RSA_LSB_INVALID_PARAMS", msg, msg, { mode, errorCode: "RSA_LSB_INVALID_PARAMS" });
  }

  let n, e, c;
  try {
    n = parseOracleBigInt(nStr, "模数 n", { min: 3n, oddRequired: true });
    e = parseOracleBigInt(eStr, "公钥指数 e", { min: 1n });
    c = parseOracleBigInt(cStr, "密文 c", { min: 0n, max: n - 1n });
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    return oracleProductError("RSA_LSB_INVALID_PARAMS", msg, `参数解析失败：${msg}`, { mode, errorCode: "RSA_LSB_INVALID_PARAMS" });
  }

  if (mode === "recover") {
    return lsbOracleFromLogCore(n, e, c, logStr);
  }

  if (mode === "simulate") {
    if (!mStr) {
      return oracleProductError(
        "RSA_LSB_MISSING_M",
        "simulate 模式必须提供已知明文 m（仅用于本地模拟验证）",
        "simulate 模式缺少参数 m：请填入 0 <= m < n 且满足 m^e mod n === c 的明文整数",
        { mode: "simulate", matched: false, verified: false, rounds: 0 },
      );
    }
    let m;
    try {
      m = parseOracleBigInt(mStr, "模拟明文 m", { min: 0n });
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      return oracleProductError("RSA_LSB_INVALID_PARAMS", msg, `参数解析失败：${msg}`, { mode: "simulate", matched: false, verified: false, rounds: 0 });
    }
    if (m >= n || modPow(m, e, n) !== c) {
      return oracleProductError(
        "RSA_LSB_MISMATCH",
        "给定明文 m 不满足 0 <= m < n 且 m^e mod n === c",
        "simulate 前置校验失败：给定明文 m 不满足 0 <= m < n 且 m^e mod n === c。",
        { mode: "simulate", matched: false, verified: false, rounds: 0 },
      );
    }
    return lsbOracleAttackCore(n, e, c, m, maxBits);
  }

  // mode === "auto"：保留旧版自动分派，但非法/不足响应与不匹配明文均显式报 error
  if (logStr && logStr.trim()) {
    return lsbOracleFromLogCore(n, e, c, logStr);
  }
  if (mStr) {
    let m;
    try {
      m = parseOracleBigInt(mStr, "模拟明文 m", { min: 0n });
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      return oracleProductError("RSA_LSB_INVALID_PARAMS", msg, `参数解析失败：${msg}`, { mode: "simulate", matched: false, verified: false, rounds: 0 });
    }
    if (m >= n || modPow(m, e, n) !== c) {
      return oracleProductError(
        "RSA_LSB_MISMATCH",
        "给定明文 m 不满足 0 <= m < n 且 m^e mod n === c",
        "simulate 前置校验失败：给定明文 m 不满足 0 <= m < n 且 m^e mod n === c。",
        { mode: "simulate", matched: false, verified: false, rounds: 0 },
      );
    }
    return lsbOracleAttackCore(n, e, c, m, maxBits);
  }
  return lsbOracleExplain(n, e, c);
}

// ============ 3. Bleichenbacher 攻击（真实现：双角色本地模拟） ============
/**
 * PKCS#1 v1.5 padding 合法性判定（EM = 00 02 PS(≥8 非零) 00 M）。
 * @param {bigint} mm 待判定的「明文」（解密结果）
 * @param {number} k 模数字节长
 * @returns {boolean}
 */
function isPkcsV15(mm, k) {
  if (mm <= 0n) return false;
  const bytes = bigToBytes(mm, k);
  if (bytes[0] !== 0x00 || bytes[1] !== 0x02) return false;
  let j = 2;
  while (j < k && bytes[j] !== 0x00) {
    j++;
  }
  if (j >= k) return false;      // 没找到 00 分隔符
  return j - 2 >= 8;             // PS ≥ 8 字节且全非零
}

/**
 * 解析 serverKey（hex）：单个大数 = 私钥 d；含分隔符（, ; : 空白 / -）= p,q。
 * 错误消息绝不回显原始私钥或因子。
 * @returns {{d: bigint}}
 */
function parseServerKey(hexStr, n, e) {
  const trimmed = String(hexStr || "").trim();
  if (!trimmed) throw new Error("serverKey 为空");
  if (/[,;:\s-]/.test(trimmed)) {
    const parts = trimmed.split(/[,;:\s-]+/).filter(Boolean).map((part) => part.replace(/^0x/i, ""));
    if (parts.length !== 2) throw new Error("serverKey p,q 格式：需提供两个由逗号/分号/冒号分隔的 hex 素因子");
    if (!parts[0] || !parts[1] || !/^[0-9a-fA-F]+$/.test(parts[0]) || !/^[0-9a-fA-F]+$/.test(parts[1])) {
      throw new Error("serverKey p,q 含非法 hex 字符");
    }
    const p = BigInt("0x" + parts[0]);
    const q = BigInt("0x" + parts[1]);
    if (p <= 1n || q <= 1n || p * q !== n) throw new Error("p·q ≠ n：serverKey 与模数不匹配");
    const phi = (p - 1n) * (q - 1n);
    const d = modInverse(e, phi);
    if (d < 1n) throw new Error("派生私钥 d 非法");
    return { d };
  }
  const s = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
  if (!s || !/^[0-9a-fA-F]+$/.test(s)) throw new Error("serverKey 含非法 hex 字符");
  const d = BigInt("0x" + s);
  if (d < 1n) throw new Error("serverKey 私钥 d 必须 >= 1");
  return { d };
}

/**
 * 区间合并：按左端点排序后合并重叠/相邻区间。
 */
function mergeIntervals(list) {
  if (!list.length) return [];
  const sorted = list.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const out = [sorted[0].slice()];
  for (let i = 1; i < sorted.length; i++) {
    const [a, b] = sorted[i];
    const last = out[out.length - 1];
    if (a <= last[1] + 1n) { if (b > last[1]) last[1] = b; }
    else out.push([a, b]);
  }
  return out;
}

function bleichenbacherAttackCore(n, e, c, d, maxS) {
  const nBits = bigBitLen(n);
  const k = Math.ceil(nBits / 8);
  const maxSBig = BigInt(maxS);
  const lines = [];
  lines.push("Bleichenbacher PKCS#1 v1.5 Padding Oracle 攻击（双角色本地模拟）");
  lines.push(`  n = ${n} (${k} 字节)`);
  lines.push(`  e = ${e}`);
  lines.push(`  c = ${c}`);

  if (k < 12) {
    lines.push(`  maxS 护栏 = ${maxSBig} 次 oracle 查询`);
    lines.push("");
    lines.push(`× 模数长度过小（${k} 字节 < 12 字节）：无法满足 PKCS#1 v1.5 最小填充 0x00 02 + PS(>=8) + 0x00 + 明文。`);
    return oracleProductError(
      "RSA_BLEICHENBACHER_PRECONDITION",
      `模数长度 ${k} 字节过小（PKCS#1 v1.5 至少需要 12 字节）`,
      lines.join("\n"),
      { mode: "simulate", modulusBytes: k, preconditionOk: false },
    );
  }

  const B = 1n << BigInt(8 * (k - 2));
  lines.push(`  B = 2^(8·(${k}-2)) = 2^${8 * (k - 2)}`);
  lines.push(`  maxS 护栏 = ${maxSBig} 次 oracle 查询`);

  // oracle 侧：本地模拟私钥解密
  const m0 = modPow(c, d, n);
  const m0Ok = isPkcsV15(m0, k);
  lines.push(`  oracle 侧解密 c^d mod n ${m0Ok ? "是合法 PKCS#1 v1.5 padding ✓（攻击前提成立）" : "不是合法 PKCS#1 v1.5 padding ✗（m 不在 [2B,3B)，攻击无法收敛）"}`);
  if (!m0Ok) {
    lines.push("");
    lines.push("说明：Bleichenbacher 攻击要求原始明文本身 padding 合法（m ∈ [2B, 3B-1]）。");
    lines.push("      请用 0x0002||随机非零 PS(≥8)||0x00||message 构造合法密文再试。");
    return oracleProductError(
      "RSA_BLEICHENBACHER_PRECONDITION",
      "oracle 侧解密 c^d mod n 不满足 PKCS#1 v1.5 padding 前提（m 不在 [2B, 3B) 或格式非法）",
      lines.join("\n"),
      { mode: "simulate", modulusBytes: k, preconditionOk: false },
    );
  }
  // 模拟 oracle：查询 s → Dec(c·s^e) = m0·s mod n（精确恒等式，见文件头注释）
  const oracle = (s) => isPkcsV15((m0 * s) % n, k);

  let intervals = [[2n * B, 3n * B - 1n]];
  let s = 0n;
  let queries = 0;
  let round = 0;
  const sTrace = [];
  const progress = [];
  const PROGRESS_EVERY = 5000; // 查询节流：每 5000 次记录一条进度快照
  let lastQ = 0;
  let mFound = null;
  let aborted = false;

  while (true) {
    round++;
    // ---- Step 2：寻找下一个 s ----
    let sNew = null;
    if (round === 1 || intervals.length >= 2) {
      // Step 1 / 2b：从 ceil(n/3B)（首轮）或 s+1（多区间）线性扫描
      let cand = round === 1 ? divCeil(n, 3n * B) : s + 1n;
      while (true) {
        if (BigInt(queries) >= maxSBig) { aborted = true; break; }
        queries++;
        if (oracle(cand)) { sNew = cand; break; }
        cand += 1n;
      }
    } else {
      // Step 2c：单区间 [a,b]（a<b），按论文公式逐 r 扫描
      const [a, b] = intervals[0];
      let r = divCeil(2n * (b * s - 2n * B), n);
      outer:
      while (!aborted) {
        const lo = divCeil(2n * B + r * n, b);
        const hi = divFloor(3n * B - 1n + r * n, a);
        let cand = lo > s + 1n ? lo : s + 1n;
        for (; cand <= hi; cand++) {
          if (BigInt(queries) >= maxSBig) { aborted = true; break outer; }
          queries++;
          if (oracle(cand)) { sNew = cand; break outer; }
        }
        r++;
        if (r > 4n * B + 16n) break; // 病态防护（理论上到不了）
      }
    }
    if (aborted || sNew === null) break;
    s = sNew;
    if (sTrace.length < 8 || sTrace.length % 50 === 0) sTrace.push(s);

    // ---- Step 3：区间收缩 / 合并 ----
    const newIntervals = [];
    for (const [a, b] of intervals) {
      const rMin = divCeil(a * s - 3n * B + 1n, n);
      const rMax = divFloor(b * s - 2n * B, n);
      for (let r = rMin; r <= rMax; r++) {
        const lo = divCeil(2n * B + r * n, s);
        const hi = divFloor(3n * B - 1n + r * n, s);
        const na = a > lo ? a : lo;
        const nb = b < hi ? b : hi;
        if (na <= nb) newIntervals.push([na, nb]);
      }
    }
    intervals = mergeIntervals(newIntervals);
    if (!intervals.length) break; // 数学上不应发生（命中 s 的 r 必落在 rMin..rMax），保险
    let width = 0n;
    for (const [a, b] of intervals) width += b - a + 1n;

    // ---- Step 4：单点区间 → 解出 m ----
    if (intervals.length === 1 && intervals[0][0] === intervals[0][1]) {
      mFound = intervals[0][0];
      break;
    }
    if (queries - lastQ >= PROGRESS_EVERY) {
      progress.push({ round, q: queries, s, nInterval: intervals.length, width });
      lastQ = queries;
    }
  }

  lines.push("");
  lines.push("● s 轨迹（前 8 个 + 每 50 轮采样）");
  lines.push(`  ${sTrace.length ? sTrace.join(", ") : "(无)"}`);
  if (progress.length) {
    lines.push("");
    lines.push("● 进度快照（每 5000 次查询节流）");
    for (const pg of progress.slice(0, 6)) {
      lines.push(`  轮 ${pg.round} · 查询 ${pg.q} · s=${pg.s} · 区间数 ${pg.nInterval} · 区间总宽 ${pg.width}`);
    }
    if (progress.length > 6) lines.push(`  ...（共 ${progress.length} 条快照，略）`);
  }
  lines.push("");

  let resultStatus = "error";
  let resultError = null;
  let resultJson = null;

  if (mFound !== null) {
    // 最终校验：m^e ≡ c mod n
    const ok = modPow(mFound, e, n) === c;
    const mb = bigToBytes(mFound, k);
    const recoveredDec = mFound.toString();
    const recoveredHex = "0x" + bytesToHexStr(mb);
    lines.push(ok ? "=== 攻击成功 ===" : "=== 结束（校验未通过）===");
    lines.push(`轮数: ${round}`);
    lines.push(`oracle 查询总数: ${queries}`);
    lines.push(`最终区间: [${intervals[0][0]}, ${intervals[0][1]}]`);
    lines.push(`恢复明文 m = ${recoveredDec}`);
    lines.push(`hex = ${recoveredHex}`);
    lines.push(`UTF-8 尝试: ${bytesToUtf8Safe(mb)}`);
    lines.push(`校验: m^e mod n ${ok ? "≡ c ✓" : "≠ c ✗"}`);
    if (ok) {
      resultStatus = "ok";
      resultJson = {
        mode: "simulate",
        queries,
        rounds: round,
        converged: true,
        verified: true,
        recoveredDec,
        recoveredHex,
      };
    } else {
      resultStatus = "error";
      resultError = {
        code: "RSA_BLEICHENBACHER_VERIFY_FAILED",
        message: "收敛结果未通过 m^e mod n === c 校验（请确认 serverKey 与公钥匹配）",
      };
      resultJson = {
        mode: "simulate",
        queries,
        rounds: round,
        converged: true,
        verified: false,
      };
    }
  } else if (aborted) {
    lines.push(`× 达到 maxS 护栏（${maxSBig} 次查询），攻击中止。`);
    lines.push(`轮数: ${round} · 已用查询: ${queries} · 当前 s = ${s}`);
    lines.push(`当前区间（${intervals.length} 个）:`);
    for (const [a, b] of intervals.slice(0, 5)) lines.push(`  [${a}, ${b}] 宽 ${b - a + 1n}`);
    lines.push("建议：增大 maxS（1024-bit 通常需 ~2^20 次查询），或确认 oracle 侧私钥正确。");
    resultStatus = "timeout";
    resultError = {
      code: "RSA_BLEICHENBACHER_BUDGET",
      message: `达到 maxS 护栏（${maxSBig} 次查询），模拟在收敛前中止`,
    };
    resultJson = {
      mode: "simulate",
      queries,
      maxS: Number(maxSBig),
      rounds: round,
      converged: false,
      verified: false,
      intervalCount: intervals.length,
    };
  } else {
    lines.push(`× 循环异常终止（轮数 ${round}，查询 ${queries}）。`);
    resultStatus = "error";
    resultError = {
      code: "RSA_BLEICHENBACHER_FAILED",
      message: "Bleichenbacher 区间归约未收敛",
    };
    resultJson = {
      mode: "simulate",
      queries,
      rounds: round,
      converged: false,
      verified: false,
    };
  }

  lines.push("");
  lines.push("原理：oracle 只回答 padding 合法与否。构造 c' = c·s^e mod n 使 Dec(c') = m·s mod n 落在");
  lines.push("     [2B,3B) → 以 s 反解 m 的可行区间；Step 3 收缩合并区间，直到区间收缩为单点即 m。");
  return {
    status: resultStatus,
    ...(resultError ? { error: resultError } : {}),
    text: lines.join("\n"),
    json: resultJson,
  };
}

/**
 * Bleichenbacher 攻击主循环（标准 Step 1 / 2a / 2b / 2c / 3 / 4）。
 * oracle：本地模拟——m0 = c^d mod n 预计算一次，查询 s 的解密 = m0·s mod n
 * （恒等式 (c·s^e)^d ≡ m0·s mod n，gcd(s,n)=1 时精确成立）。
 * @returns {string} 多行报告
 */
export function bleichenbacherAttack(n, e, c, d, maxS) {
  return bleichenbacherAttackCore(n, e, c, d, maxS).text;
}

function bleichenbacherExplain(n, e, c) {
  const modulusBytes = n !== null ? Math.ceil(bigBitLen(n) / 8) : null;
  const bExponent = modulusBytes !== null && modulusBytes >= 2 ? 8 * (modulusBytes - 2) : null;
  const B = bExponent !== null ? (1n << BigInt(bExponent)) : null;
  const twoB = B !== null ? (2n * B).toString() : null;
  const threeBMinus1 = B !== null ? (3n * B - 1n).toString() : null;
  const maxMessageBytes = modulusBytes !== null ? modulusBytes - 11 : null;
  const preconditionEligible = modulusBytes !== null ? modulusBytes >= 12 : null;

  const lines = ["Bleichenbacher PKCS#1 v1.5 Padding Oracle 攻击"];
  if (n !== null) lines.push(`  n = ${n} (${modulusBytes} 字节)`);
  if (e !== null) lines.push(`  e = ${e}`);
  if (c !== null) lines.push(`  c = ${c}`);
  lines.push("");
  lines.push("本次仅输出 PKCS#1 v1.5 参数边界与攻击前提（不使用也不读取私钥）：");
  lines.push("  PKCS#1 v1.5 格式：0x00 02 <PS≥8字节非零> 0x00 <message>");
  if (modulusBytes !== null) {
    if (modulusBytes >= 2) {
      lines.push(`  B = 2^(8·(${modulusBytes}-2)) = 2^${bExponent}（padding 下界），初始明文区间 [2B, 3B-1]`);
    } else {
      lines.push(`  模数仅 ${modulusBytes} 字节（不足 2 字节，无法定义 PKCS#1 v1.5 B 边界）`);
    }
    lines.push(`  明文最大长度: ${maxMessageBytes} 字节${modulusBytes < 12 ? "（模数 < 12 字节，无法容纳最小合法 PKCS#1 v1.5 填充）" : ""}`);
  } else {
    lines.push("  B = 2^(8·(k-2))（k 为模数字节长），初始明文区间 [2B, 3B-1]，模数至少需 12 字节");
  }
  lines.push("");
  lines.push("本地模拟需在 simulate 模式并在 serverKey 填入 oracle 侧私钥（hex）：");
  lines.push("  · 私钥 d（单个 hex 大数），或");
  lines.push("  · p,q（两个 hex 数，逗号分隔）——自动算 d");
  lines.push("");
  lines.push("填入后本工具在本地运行标准 Bleichenbacher 区间归约循环（Step 1/2a/2b/2c/3/4）模拟解出 m：");
  lines.push("  s1 从 ceil(n/3B) 起线性扫描找 PKCS 合规 s；随后按论文公式收缩/合并区间；");
  lines.push("  区间收缩为单点即明文。maxS 护栏默认 100 万次查询防卡死，每 5000 次查询输出进度快照。");

  return {
    status: "ok",
    text: lines.join("\n"),
    json: {
      mode: "explain",
      modulusBytes,
      bExponent,
      twoB,
      threeBMinus1,
      maxMessageBytes,
      preconditionEligible,
    },
  };
}

function runBleichenbacher(text, p) {
  const params = p && typeof p === "object" ? p : {};
  const hasMode = Object.prototype.hasOwnProperty.call(params, "mode") && params.mode !== undefined;
  const mode = hasMode ? params.mode : "auto";
  if (!["auto", "explain", "simulate"].includes(mode)) {
    return oracleProductError(
      "RSA_BLEICHENBACHER_UNKNOWN_MODE",
      `未知运行模式: ${String(mode)}（允许 auto / explain / simulate）`,
      `未知运行模式: ${String(mode)}（允许 auto / explain / simulate）`,
      { mode: String(mode), errorCode: "RSA_BLEICHENBACHER_UNKNOWN_MODE" },
    );
  }

  const nStr = String(params.n ?? "").trim();
  const eStr = String(params.e ?? "").trim();
  const cStr = String(params.c ?? "").trim();
  const keyStr = String(params.serverKey ?? "").trim();

  if (mode === "explain") {
    if (keyStr) {
      const msg = "explain 模式仅做 PKCS#1 v1.5 前提分析，不接受也不使用 serverKey；如需本地模拟请切换 simulate 模式";
      return oracleProductError(
        "RSA_BLEICHENBACHER_KEY_CONFLICT",
        msg,
        msg,
        { mode: "explain", errorCode: "RSA_BLEICHENBACHER_KEY_CONFLICT" },
      );
    }
    let n = null, e = null, c = null;
    try {
      if (nStr) n = parseOracleBigInt(nStr, "模数 n", { min: 3n });
      if (eStr) e = parseOracleBigInt(eStr, "公钥指数 e", { min: 1n });
      if (cStr) c = parseOracleBigInt(cStr, "密文 c", { min: 0n, max: n !== null ? n - 1n : null });
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      return oracleProductError("RSA_BLEICHENBACHER_INVALID_PARAMS", msg, `参数解析失败：${msg}`, { mode: "explain", errorCode: "RSA_BLEICHENBACHER_INVALID_PARAMS" });
    }
    return bleichenbacherExplain(n, e, c);
  }

  if (!nStr || !eStr || !cStr) {
    const msg = "需在参数框填入 n、e、c（十进制）+ serverKey（hex：私钥 d，或 p,q 用逗号分隔）";
    return oracleProductError("RSA_BLEICHENBACHER_INVALID_PARAMS", msg, msg, { mode, errorCode: "RSA_BLEICHENBACHER_INVALID_PARAMS" });
  }

  let n, e, c;
  try {
    n = parseOracleBigInt(nStr, "模数 n", { min: 3n });
    e = parseOracleBigInt(eStr, "公钥指数 e", { min: 1n });
    c = parseOracleBigInt(cStr, "密文 c", { min: 0n, max: n - 1n });
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    return oracleProductError("RSA_BLEICHENBACHER_INVALID_PARAMS", msg, `参数解析失败：${msg}`, { mode, errorCode: "RSA_BLEICHENBACHER_INVALID_PARAMS" });
  }

  let maxS = 1000000;
  if (params.maxS !== undefined && params.maxS !== "" && params.maxS !== null) {
    const rawMaxS = Number(params.maxS);
    if (!Number.isFinite(rawMaxS) || !Number.isInteger(rawMaxS) || rawMaxS < 1) {
      return oracleProductError(
        "RSA_BLEICHENBACHER_INVALID_PARAMS",
        "maxS 必须为有限正整数（>= 1）",
        "参数解析失败：maxS 必须为有限正整数（>= 1）",
        { mode, errorCode: "RSA_BLEICHENBACHER_INVALID_PARAMS" },
      );
    }
    maxS = rawMaxS;
  }

  if (mode === "auto" && !keyStr) {
    return bleichenbacherExplain(n, e, c);
  }

  if (!keyStr) {
    const msg = "simulate 模式必须提供 serverKey（hex：私钥 d，或 p,q 逗号分隔）";
    return oracleProductError("RSA_BLEICHENBACHER_BAD_KEY", msg, msg, { mode: "simulate", errorCode: "RSA_BLEICHENBACHER_BAD_KEY" });
  }

  let d;
  try {
    ({ d } = parseServerKey(keyStr, n, e));
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    return oracleProductError(
      "RSA_BLEICHENBACHER_BAD_KEY",
      `serverKey 解析失败：${msg}`,
      `serverKey 解析失败：${msg}`,
      { mode: "simulate", errorCode: "RSA_BLEICHENBACHER_BAD_KEY" },
    );
  }

  return bleichenbacherAttackCore(n, e, c, d, BigInt(maxS));
}

// ============ 4. Coppersmith 小根攻击（真实现：Howgrave-Graham + LLL） ============
// ---- 多项式工具：coeffs[i] = x^i 系数（BigInt），低次在前 ----
function polyTrim(a) {
  const r = a.slice();
  while (r.length && r[r.length - 1] === 0n) r.pop();
  return r;
}
function polyScale(a, c) { return a.map((x) => x * c); }
function polyAdd(a, b) {
  const r = new Array(Math.max(a.length, b.length)).fill(0n);
  for (let i = 0; i < a.length; i++) r[i] += a[i];
  for (let i = 0; i < b.length; i++) r[i] += b[i];
  return polyTrim(r);
}
function polyMul(a, b) {
  if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0n) continue;
    for (let j = 0; j < b.length; j++) r[i + j] += a[i] * b[j];
  }
  return polyTrim(r);
}
function polyDeriv(a) {
  const r = [];
  for (let i = 1; i < a.length; i++) r.push(a[i] * BigInt(i));
  return polyTrim(r);
}
function polyEval(a, x) {
  let s = 0n;
  for (let i = a.length - 1; i >= 0; i--) s = s * x + a[i];
  return s;
}

/** 伪余数（保号）：返回 lc(b)^iters · rem(a,b)，并把符号修正为「正倍数真余数」。 */
function polyPrem(a, b) {
  let r = polyTrim(a);
  const db = b.length - 1;
  if (db < 0) throw new Error("伪除法：除式为 0");
  const lb = b[db];
  let iters = 0;
  while (r.length - 1 >= db && r.length > 0) {
 // r ← lb·r − lc(r)·x^(deg r − db)·b（每次消去首项，次数严格下降）
    const lead = r[r.length - 1];
    r = polyScale(r, lb);
    const shift = r.length - 1 - db;
    const sub = polyScale(b, lead);
    for (let i = 0; i < sub.length; i++) r[i + shift] -= sub[i];
    r = polyTrim(r);
    iters++;
  }
 // r = lb^iters · rem(a,b)；lb<0 且 iters 奇数时整体再取负 → 恒为「正倍数真余数」
  if (lb < 0n && iters % 2 === 1) r = polyScale(r, -1n);
  return r;
}

/**
 * Sturm 链（带符号伪余数构造，序关系与标准 Sturm 序列等价）。
 * S0 = f（首项系数规整为正），S1 = f'，S_{i+1} = −prem(S_{i-1}, S_i)。
 */
function sturmChain(f) {
  let s0 = polyTrim(f);
  if (!s0.length) return [];
  if (s0[s0.length - 1] < 0n) s0 = polyScale(s0, -1n);
  const chain = [s0, polyTrim(polyDeriv(s0))];
  let guard = 0;
  while (guard++ < 512) {
    const last = chain[chain.length - 1];
    if (last.length <= 1) break; // 常数（含 0）终止
    const r = polyPrem(chain[chain.length - 2], last);
    const nxt = polyScale(r, -1n);
    if (!polyTrim(nxt).length) break;
    chain.push(polyTrim(nxt));
  }
  return chain;
}
/** Sturm 符号变化数（跳过 0 值） */
function sturmChanges(chain, x) {
  let prev = 0n, changes = 0;
  for (const p of chain) {
    const v = polyEval(p, x);
    if (v === 0n) continue;
    const sv = v < 0n ? -1n : 1n;
    if (prev !== 0n && sv !== prev) changes++;
    prev = sv;
  }
  return changes;
}
/**
 * 在整数区间 [lo, hi] 内隔离多项式（chain[0]）的整数根。
 * 返回候选整数（含端点零点），数量上限 maxRoots。
 */
function isolateIntegerRoots(chain, lo, hi, maxRoots) {
  const roots = [];
  if (!chain.length || !chain[0].length) return roots;
  const f0 = chain[0];
  const test = (x) => {
    if (x < lo || x > hi) return;
    if (polyEval(f0, x) === 0n && !roots.includes(x)) roots.push(x);
  };
  const rec = (a, b, depth) => {
    if (roots.length >= maxRoots || depth > 256) return;
    if (b - a <= 2n) {
      for (let x = a; x <= b; x++) test(x);
      return;
    }
    const va = sturmChanges(chain, a);
    const vb = sturmChanges(chain, b);
    if (va <= vb) return; // (a,b] 内无根
    const mid = (a + b) / 2n;
    rec(a, mid, depth + 1);
    rec(mid, b, depth + 1);
  };
  test(lo);
  rec(lo, hi, 0);
  test(hi);
  return roots;
}

/**
 * 依据 Howgrave-Graham 条件选格参数（m, t）：
 * 格基 g_{i,j} = n^{m-j}·x^i·f^j (j<m, i<δ) 与 h_i = x^i·f^m (i<t)，w = δm + t。
 * 条件：det^{1/w} < b^m/√w，其中 b = n^beta（根所在因子下界），det = n^{δm(m+1)/2}·X^{w(w-1)/2}。
 * 用浮点对数判定。另计入 LLL 近似因子 2^((w-1)/4)（Hermite 因子）——
 * m=1 的小格对「系数接近均匀 mod n」的多项式（如后缀场景首一化 f）实测不稳，
 * 保守判定会自动跳到 m=2（端到端验证实证：m=1 必败、m=2 稳过）。
 */
function pickLatticeParamsAll(nBits, d, lnX, beta, dimCap) {
  const lnN = Number(nBits) * Math.LN2;
  const lnB = beta * lnN;
  const lnLll = Math.LN2 / 4;
  const picks = [];
  for (let m = 1; m <= 64; m++) {
    for (const t of [0, 1, 2, 4, 8]) {
      const w = d * m + t;
      if (w < 2 || w > dimCap) continue;
      const logDet = (d * m * (m + 1) / 2) * lnN + (w * (w - 1) / 2) * lnX;
      const rhs = m * lnB - Math.log(w) / 2;
      if (logDet / w + (w - 1) * lnLll < rhs) picks.push({ m, t, w });
    }
  }
  picks.sort((a, b) => a.w - b.w);
  return picks;
}

/**
 * stereotyped message Coppersmith 攻击：
 * 已知明文前缀或后缀 + 未知字节数 u → 构造 f(x) = (已知部分 ± x)^e − c mod n，
 * Howgrave-Graham 构格 + BigInt LLL 求小根 x（|x| < X = 2^(8u)），恢复完整明文。
 * beta < 1 时支持根在 n 的因子 b ≥ n^beta 模意义下成立（命中即给出因子）。
 * @returns {string} 多行报告
 */
export function coppersmithStereotyped(n, e, c, prefixBytes, suffixBytes, unknownBytes, beta, dimCap, xMaxOverride) {
  const lines = [];
  const nBits = Number(n.toString(2).length);
  const d = Number(e); // 多项式次数 δ = e
  const X = xMaxOverride ? xMaxOverride : (1n << BigInt(8 * unknownBytes));
  const lnX = Number(X.toString(2).length) * Math.LN2;

  lines.push("Coppersmith 小根攻击 · stereotyped message（Howgrave-Graham 构格 + BigInt LLL）");
  lines.push(`  n = ${n} (${nBits} bits)`);
  lines.push(`  e = ${e}（多项式次数 δ = ${d}）`);
  lines.push(`  c = ${c}`);
  const u = Number(unknownBytes);
  lines.push(`  未知字节: ${u} → 根上界 X = 2^${8 * u}`);
  lines.push(`  beta = ${beta}（根所在因子下界 b ≥ n^beta；beta=1 即模 n）`);
  lines.push(`  理论界: X < n^(beta²/δ) = 2^${Math.floor(beta * beta * nBits / d)}`);

 // ---- 构造多项式 f(x) ----
  const hasPrefix = prefixBytes && prefixBytes.length > 0;
  const hasSuffix = suffixBytes && suffixBytes.length > 0;
  if (!hasPrefix && !hasSuffix) throw new Error("需在参数框提供已知明文前缀或后缀（支持单独或同时提供）");
  let f;      // 多项式系数（BigInt[], mod n，首一）
  let mPoly;  // 描述
  if (hasPrefix && !hasSuffix) {
    const A = bigFromBytes(prefixBytes) * (1n << BigInt(8 * u));
 // m = A + x → f = (A + x)^e − c
    const coefs = new Array(d + 1).fill(0n);
 // 二项式展开：C(e,i)·A^(e-i)·x^i
    let binom = 1n; // C(e,0)
    let aPow = 1n;
    const aPows = [];
    for (let i = 0; i <= d; i++) { aPows.push(aPow); aPow *= BigInt(A); }
    for (let i = 0; i <= d; i++) {
      coefs[i] = (binom * aPows[d - i]) % n;
      binom = binom * BigInt(d - i) / BigInt(i + 1);
    }
    coefs[0] = (coefs[0] - c) % n;
    f = polyTrim(coefs.map((x) => ((x % n) + n) % n));
    mPoly = `f(x) = (${A} + x)^${e} − c  (mod n)，m = 前缀·256^${u} + x`;
  } else {
    const suffShift = 1n << BigInt(8 * suffixBytes.length);
    const prefPart = hasPrefix ? bigFromBytes(prefixBytes) * (1n << BigInt(8 * (u + suffixBytes.length))) : 0n;
    const S = prefPart + bigFromBytes(suffixBytes);
 // m = K·x + S（纯后缀：prefPart=0；前后缀夹心：m = 前缀||x||后缀）
    const K = suffShift;
 // f_raw = (K·x + S)^e − c，首项系数 K^e 非首一 → 乘模逆规整
    const coefs = new Array(d + 1).fill(0n);
    let binom = 1n;
    let sPow = 1n;
    const sPows = [];
    for (let i = 0; i <= d; i++) { sPows.push(sPow); sPow = (sPow * S) % n; }
    let kPow = 1n;
    const kPows = [];
    for (let i = 0; i <= d; i++) { kPows.push(kPow); kPow = (kPow * K) % n; }
    for (let i = 0; i <= d; i++) {
      coefs[i] = (binom * sPows[d - i] % n) * kPows[i] % n;
      binom = binom * BigInt(d - i) / BigInt(i + 1); // C(e,i) 迭代（前缀分支同式）
    }
    coefs[0] = (coefs[0] - c) % n;
    const fRaw = polyTrim(coefs.map((x) => ((x % n) + n) % n));
    const inv = modInverse(fRaw[d], n);
    f = polyTrim(fRaw.map((x) => (x * inv) % n));
    mPoly = hasPrefix
      ? `f(x) = (256^${suffixBytes.length}·x + ${S})^${e} − c  (mod n)（已首一化），m = 前缀||x(${u}B)||后缀`
      : `f(x) = (256^${suffixBytes.length}·x + ${S})^${e} − c  (mod n)（已首一化），m = x·256^${suffixBytes.length} + 后缀`;
  }
  lines.push(`  ${mPoly}`);
  lines.push("");

  if (u === 0 || X === 1n) {
 // 未知部分为 0：直接验证
    const cand = hasPrefix && hasSuffix
      ? bigFromBytes(prefixBytes) * (1n << BigInt(8 * suffixBytes.length)) + bigFromBytes(suffixBytes)
      : hasPrefix ? bigFromBytes(prefixBytes) : bigFromBytes(suffixBytes);
    const ok = modPow(cand, e, n) === c;
    lines.push(ok ? `未知字节数为 0：直接验证 m=${cand}，m^e mod n ≡ c ✓` : "未知字节数为 0：验证未通过，检查输入");
    return lines.join("\n");
  }
  if (d < 2) throw new Error("e=1 时直接解线性方程（m=c），无需格攻击");
  if (d > 32) throw new Error(`e=${e} 过大：格维度 = δ·m 上限受限，单变量 Coppersmith 建议 e ≤ 16（大 e 请用 SageMath small_roots）`);

 // ---- 选格参数 ----
  const pickedList = pickLatticeParamsAll(nBits, d, lnX, beta, dimCap);
  if (!pickedList.length) {
    lines.push("× 无法构造满足 Howgrave-Graham 条件的格：根上界过大或格维度受限。");
    lines.push(`  当前 X = 2^${Number(X.toString(2).length)}，建议减小未知字节数、提高 dimCap，或 beta 更接近 1。`);
    return lines.join("\n");
  }

 // ---- 逐候选格升级重试（按维度 w 升序，最多 3 个）：H-G 判定是必要非充分，小维度格在
 // 「系数接近均匀 mod n」的多项式（如后缀场景首一化 f）上 LLL 实测可 miss——
 // 端到端验证卡实证 m=1,w=4 必败 / m=2,w=6 稳过，故逐候选重试。
 // LLL 耗时随维度指数涨（w=6≈17s、w=9≈10min 实测），3 个封顶防卡死。 ----
  let recovered = null;
  let factorFound = null;
  let triedRows = 0;
  let usedPick = pickedList[0];
  const triedDesc = [];
  for (const picked of pickedList.slice(0, 3)) {
    const { m, t, w } = picked;
    triedDesc.push(`m=${m},t=${t},w=${w}`);

 // ---- 构格：行 = 多项式系数 × X^k（g_{i,j} = n^{m-j}·x^i·f^j；h_i = x^i·f^m） ----
    const fPows = [polyTrim([1n])];
    for (let j = 1; j <= m; j++) fPows.push(polyTrim(polyMul(fPows[j - 1], f)));
    const rows = [];
    const polys = [];
    for (let j = 0; j < m; j++) {
      let mult = 1n;
      for (let z = 0; z < m - j; z++) mult *= n; // n^(m-j)
      for (let i = 0; i < d; i++) {
        const g = polyMul(fPows[j], zerosThenOne(i)); // x^i · f^j
        polys.push({ poly: g, mult });
      }
    }
    for (let i = 0; i < t; i++) {
      polys.push({ poly: polyMul(fPows[m], zerosThenOne(i)), mult: 1n });
    }
    for (const { poly, mult } of polys) {
      const row = new Array(w).fill(0n);
      for (let k2 = 0; k2 < poly.length && k2 < w; k2++) row[k2] = poly[k2] * X ** BigInt(k2) * mult;
      rows.push(row);
    }
    const basis = rows.map((r) => r.slice());
    lllReduce(basis, { n: 3n, d: 4n }, 200000);

 // ---- 从归约基各行读候选多项式，Sturm 找 [0,X] 内整数根并验证 ----
    triedRows = 0;
    for (const row of basis) {
      if (recovered !== null) break;
      if (triedRows++ >= 4) break;
 // 行向量 = coeffs(g(xX)) → g_k = row[k] / X^k（格组合保证整除）
      const g = [];
      let bad = false;
      for (let k2 = 0; k2 < w; k2++) {
        const den = X ** BigInt(k2);
        if (row[k2] % den !== 0n) { bad = true; break; }
        g.push(row[k2] / den);
      }
      if (bad) continue;
      const gp = polyTrim(g);
      if (gp.length < 2) continue; // 零/常数多项式
      const chain = sturmChain(gp);
      if (chain.length < 2) continue;
      const roots = isolateIntegerRoots(chain, 0n, X, 4);
      for (const x of roots) {
        // 还原完整明文并验证
        const fullM = hasPrefix && !hasSuffix
          ? bigFromBytes(prefixBytes) * (1n << BigInt(8 * u)) + x
          : (hasPrefix ? bigFromBytes(prefixBytes) * (1n << BigInt(8 * (u + suffixBytes.length))) : 0n)
            + x * (1n << BigInt(8 * suffixBytes.length))
            + bigFromBytes(suffixBytes);
        if (beta === 1) {
          if (modPow(fullM, e, n) === c) { recovered = { x, fullM }; usedPick = picked; break; }
        } else {
          const g2 = bigGcd(((modPow(fullM, e, n) - c) % n + n) % n, n);
          if (g2 > 1n && g2 < n) { recovered = { x, fullM }; factorFound = g2; usedPick = picked; break; }
        }
      }
    }
    if (recovered) break;
  }
  lines.push(`● 尝试格序列（Howgrave-Graham 条件过筛）: ${triedDesc.join(" → ")}`);
  const { w } = usedPick;

  lines.push("");
  if (recovered) {
    const k = Math.ceil(nBits / 8);
    const mb = bigToBytes(recovered.fullM, k);
    lines.push("=== 攻击成功 ===");
    lines.push(`小根 x = ${recovered.x} (0x${recovered.x.toString(16)})`);
    lines.push(`完整明文 m = ${recovered.fullM}`);
    lines.push(`hex = 0x${bytesToHexStr(mb)}`);
    lines.push(`UTF-8 尝试: ${bytesToUtf8Safe(mb)}`);
    if (factorFound) {
      lines.push(`beta<1 命中：gcd((m^e − c) mod n, n) = ${factorFound}`);
      lines.push(`  另一因子 = ${n / factorFound}`);
    } else {
      lines.push(`校验: m^e mod n ≡ c ✓`);
    }
    lines.push(`格: ${w}×${w}，LLL 归约后第 ${triedRows} 行（含）内命中`);
  } else {
    lines.push("× LLL 归约完成，但各短向量多项式在 [0, X] 内未找到通过验证的整数根。");
    lines.push(`  格: ${w}×${w} · 已尝试前 ${triedRows} 行 · X = 2^${Number(X.toString(2).length)}`);
    lines.push("  可能原因：未知部分超出可恢复界（X 应明显小于 n^(beta²/δ)）、已知前后缀有误、或 e 过大格维度不足。");
  }
  return lines.join("\n");
}

// 辅助：x^i 的系数向量
function zerosThenOne(i) {
  const a = new Array(i + 1).fill(0n);
  a[i] = 1n;
  return a;
}

// 灵活大整数解析：支持十进制、0x/0b/0o 前缀、下划线/空格分隔及尾缀 L
function parseBigInput(raw, label) {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) throw new Error(`${label} 非安全整数`);
    return BigInt(raw);
  }
  let s = String(raw ?? "").trim();
  if (!s) throw new Error(`缺少参数 ${label}`);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  const clean = s.replace(/[\s_,]/g, "").replace(/[Ll]$/, "");
  if (!clean) throw new Error(`缺少参数 ${label}`);
  let sign = 1n;
  let body = clean;
  if (body.startsWith("+")) body = body.slice(1);
  else if (body.startsWith("-")) { sign = -1n; body = body.slice(1); }
  if (/^0[xX][0-9a-fA-F]+$/.test(body)) return sign * BigInt(body);
  if (/^0[bB][01]+$/.test(body)) return sign * BigInt(body);
  if (/^0[oO][0-7]+$/.test(body)) return sign * BigInt(body);
  if (/^\d+$/.test(body)) return sign * BigInt(body);
  if (/^[0-9a-fA-F]+$/.test(body) && /[a-fA-F]/.test(body)) return sign * BigInt("0x" + body);
  throw new Error(`${label} 格式非法：${s.slice(0, 40)}`);
}

function parseBigInputOpt(raw, label) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "string" && !raw.trim()) return null;
  return parseBigInput(raw, label);
}

function bigToMinBytes(v) {
  if (v <= 0n) return new Uint8Array([0]);
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function extractPrintableRuns(bytes, minLen = 6) {
  const runs = [];
  let cur = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 0x20 && b <= 0x7e) {
      cur += String.fromCharCode(b);
    } else {
      if (cur.length >= minLen) runs.push(cur);
      cur = "";
    }
  }
  if (cur.length >= minLen) runs.push(cur);
  return runs;
}

// ============================================================
// 高性能确定性 BigFloat LLL（用于高维 / 大数 Coppersmith 格归约）
// 算法依据：Lenstra-Lenstra-Lovász (1982) + Nguyen-Stehlé 浮点重正交思想，
// 结合下三角精确整数预归约 + 指数归一化 BigInt 浮点 + 周期性高精度 MGS 刷新。
// 纯 BigInt 实现，无 DOM、无随机源，带时间 / 迭代 / AbortSignal 三重护栏。
// ============================================================
const HEX_TOP_BITS = new Uint8Array(128);
for (let i = 1; i < 16; i++) {
  HEX_TOP_BITS[i.toString(16).charCodeAt(0)] = 32 - Math.clz32(i);
}
function fastBitLenPos(a) {
  const h = a.toString(16);
  return ((h.length - 1) << 2) + HEX_TOP_BITS[h.charCodeAt(0)];
}
function bigBitLen(x) {
  if (x === 0n) return 0;
  return fastBitLenPos(x < 0n ? -x : x);
}
function roundDivBig(a, b) {
  if (b < 0n) { a = -a; b = -b; }
  const neg = a < 0n;
  const abs = neg ? -a : a;
  const q = (abs + (b >> 1n)) / b;
  return neg ? -q : q;
}
function modNorm(a, m) {
  const r = a % m;
  return r < 0n ? r + m : r;
}

export function fastBigFloatLLL(inputBasis, opts = {}) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const dim = inputBasis.length;
  if (dim === 0) return { basis: [], finished: true, iter: 0, swaps: 0, elapsedMs: 0 };
  const cols = inputBasis[0].length;
  const B = inputBasis.map((r) => r.slice());

  const maxIter = Math.max(1000, Number(opts.maxIter || 150000));
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 15000;
  const shouldStop = typeof opts.shouldStop === "function" ? opts.shouldStop : () => false;
  const deltaNum = BigInt(opts.deltaNum || 3n);
  const deltaDen = BigInt(opts.deltaDen || 4n);

  // Detect lower-triangular square basis with non-zero diagonal
  let isLowerTri = dim === cols;
  if (isLowerTri) {
    outerTri:
    for (let i = 0; i < dim; i++) {
      if (B[i][i] === 0n) { isLowerTri = false; break; }
      for (let j = i + 1; j < cols; j++) {
        if (B[i][j] !== 0n) { isLowerTri = false; break outerTri; }
      }
    }
  }

  // Exact lower-triangular integer pre-reduction: reduces every |mu[i][j]| <= 0.5 at zero precision cost
  let minDiagBits = Infinity;
  let maxDiagBits = 0;
  if (isLowerTri) {
    for (let i = 0; i < dim; i++) {
      if (B[i][i] < 0n) {
        for (let c = 0; c <= i; c++) B[i][c] = -B[i][c];
      }
      const bl = bigBitLen(B[i][i]);
      if (bl < minDiagBits) minDiagBits = bl;
      if (bl > maxDiagBits) maxDiagBits = bl;
      for (let j = i - 1; j >= 0; j--) {
        const q = roundDivBig(B[i][j], B[j][j]);
        if (q !== 0n) {
          for (let c = 0; c <= j; c++) B[i][c] -= q * B[j][c];
        }
      }
    }
  } else {
    for (let i = 0; i < dim; i++) {
      let rowMax = 0;
      for (let c = 0; c < cols; c++) {
        const bl = bigBitLen(B[i][c]);
        if (bl > rowMax) rowMax = bl;
      }
      if (rowMax > 0) {
        if (rowMax < minDiagBits) minDiagBits = rowMax;
        if (rowMax > maxDiagBits) maxDiagBits = rowMax;
      }
    }
  }

  const spreadBits = Number.isFinite(minDiagBits) ? Math.max(0, maxDiagBits - minDiagBits) : 256;
  const P = opts.precisionBits
    ? Math.max(128, Math.min(2048, Number(opts.precisionBits)))
    : Math.max(384, Math.min(1024, Math.ceil((spreadBits * 0.75 + 128) / 64) * 64));
  const refreshEvery = Math.max(200, Number(opts.refreshEvery || 2500));
  const refreshBits = Math.max(P * 2, spreadBits + 256, 1024);

  const ZERO = { m: 0n, e: 0 };
  function makeBF(bits) {
    const shDivNum = bits + 8;
    const shDiv = BigInt(shDivNum);
    function norm(m, e) {
      if (m === 0n) return ZERO;
      const neg = m < 0n;
      let a = neg ? -m : m;
      const bl = fastBitLenPos(a);
      if (bl > bits) { const sh = bl - bits; a >>= BigInt(sh); e += sh; }
      else if (bl < bits) { const sh = bits - bl; a <<= BigInt(sh); e -= sh; }
      return { m: neg ? -a : a, e };
    }
    const fromBig = (x) => norm(x, 0);
    function add(a, b) {
      if (a.m === 0n) return b;
      if (b.m === 0n) return a;
      if (a.e < b.e) { const t = a; a = b; b = t; }
      const diff = a.e - b.e;
      if (diff > shDivNum) return a;
      return norm((a.m << BigInt(diff)) + b.m, b.e);
    }
    const sub = (a, b) => add(a, { m: -b.m, e: b.e });
    const mul = (a, b) => (a.m === 0n || b.m === 0n) ? ZERO : norm(a.m * b.m, a.e + b.e);
    function div(a, b) {
      if (a.m === 0n || b.m === 0n) return ZERO;
      return norm((a.m << shDiv) / b.m, a.e - b.e - shDivNum);
    }
    function round(a) {
      if (a.m === 0n) return 0n;
      if (a.e >= 0) return a.m << BigInt(a.e);
      const sh = -a.e;
      if (sh > bits + 2) return 0n;
      const neg = a.m < 0n;
      const abs = neg ? -a.m : a.m;
      const q = (abs + (1n << BigInt(sh - 1))) >> BigInt(sh);
      return neg ? -q : q;
    }
    const cmp = (a, b) => { const d = sub(a, b); return d.m < 0n ? -1 : d.m > 0n ? 1 : 0; };
    return { norm, fromBig, add, sub, mul, div, round, cmp };
  }

  const bf = makeBF(P);
  function computeMgsGso(mat, bits) {
    const hbf = makeBF(bits);
    const Bstar = new Array(dim);
    const muH = Array.from({ length: dim }, () => new Array(dim).fill(ZERO));
    const BnH = new Array(dim).fill(ZERO);
    const dot = (u, v) => {
      let s = ZERO;
      for (let c = 0; c < cols; c++) {
        if (u[c].m !== 0n && v[c].m !== 0n) s = hbf.add(s, hbf.mul(u[c], v[c]));
      }
      return s;
    };
    for (let i = 0; i < dim; i++) {
      const v = mat[i].map(hbf.fromBig);
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < i; j++) {
          const m = BnH[j].m === 0n ? ZERO : hbf.div(dot(v, Bstar[j]), BnH[j]);
          muH[i][j] = pass === 0 ? m : hbf.add(muH[i][j], m);
          if (m.m !== 0n) {
            const bsj = Bstar[j];
            for (let c = 0; c < cols; c++) {
              if (bsj[c].m !== 0n) v[c] = hbf.sub(v[c], hbf.mul(m, bsj[c]));
            }
          }
        }
      }
      Bstar[i] = v;
      BnH[i] = dot(v, v);
    }
    const muOut = Array.from({ length: dim }, (_, i) =>
      Array.from({ length: dim }, (_, j) => (j < i ? bf.norm(muH[i][j].m, muH[i][j].e) : ZERO))
    );
    const BnOut = BnH.map((x) => bf.norm(x.m, x.e));
    return { mu: muOut, Bn: BnOut };
  }

  let mu;
  let Bn;
  if (isLowerTri) {
    mu = Array.from({ length: dim }, () => new Array(dim).fill(ZERO));
    Bn = new Array(dim).fill(ZERO);
    for (let i = 0; i < dim; i++) {
      const di = bf.fromBig(B[i][i]);
      Bn[i] = bf.mul(di, di);
      for (let j = 0; j < i; j++) {
        mu[i][j] = bf.div(bf.fromBig(B[i][j]), bf.fromBig(B[j][j]));
      }
    }
  } else {
    ({ mu, Bn } = computeMgsGso(B, refreshBits));
  }

  const deltaBF = bf.div(bf.fromBig(deltaNum), bf.fromBig(deltaDen));
  let k = 1;
  let iter = 0;
  let swaps = 0;
  let aborted = false;

  while (k < dim && iter++ < maxIter) {
    if ((iter & 255) === 0 && (now() - t0 > maxMs || shouldStop())) {
      aborted = true;
      break;
    }
    let needRefresh = false;
    for (let j = k - 1; j >= 0; j--) {
      const q = bf.round(mu[k][j]);
      if (q === 0n) continue;
      const bk = B[k];
      const bj = B[j];
      for (let c = 0; c < cols; c++) bk[c] -= q * bj[c];
      if (bigBitLen(q) > P - 64) {
        needRefresh = true;
        break;
      }
      const qbf = bf.fromBig(q);
      for (let l = 0; l < j; l++) mu[k][l] = bf.sub(mu[k][l], bf.mul(qbf, mu[j][l]));
      mu[k][j] = bf.sub(mu[k][j], qbf);
    }
    if (needRefresh) {
      ({ mu, Bn } = computeMgsGso(B, refreshBits));
      continue;
    }
    const muk = mu[k][k - 1];
    const rhs = bf.mul(bf.sub(deltaBF, bf.mul(muk, muk)), Bn[k - 1]);
    if (Bn[k - 1].m === 0n || bf.cmp(Bn[k], rhs) >= 0) {
      k++;
    } else {
      swaps++;
      const tmp = B[k]; B[k] = B[k - 1]; B[k - 1] = tmp;
      const Bk1 = Bn[k - 1];
      const Bk = Bn[k];
      const Bnew = bf.add(Bk, bf.mul(bf.mul(muk, muk), Bk1));
      if (Bnew.m === 0n) {
        ({ mu, Bn } = computeMgsGso(B, refreshBits));
        k = Math.max(k - 1, 1);
        continue;
      }
      const newMuk = bf.div(bf.mul(muk, Bk1), Bnew);
      for (let j = 0; j < k - 1; j++) {
        const t = mu[k][j]; mu[k][j] = mu[k - 1][j]; mu[k - 1][j] = t;
      }
      mu[k][k - 1] = newMuk;
      Bn[k - 1] = Bnew;
      Bn[k] = bf.div(bf.mul(Bk1, Bk), Bnew);
      for (let i = k + 1; i < dim; i++) {
        const t = mu[i][k];
        const mik = bf.sub(mu[i][k - 1], bf.mul(muk, t));
        mu[i][k] = mik;
        mu[i][k - 1] = bf.add(t, bf.mul(newMuk, mik));
      }
      if (swaps % refreshEvery === 0) {
        ({ mu, Bn } = computeMgsGso(B, refreshBits));
      }
      k = Math.max(k - 1, 1);
    }
  }

  return {
    basis: B,
    finished: k === dim && !aborted,
    aborted,
    iter,
    swaps,
    precisionBits: P,
    elapsedMs: Number((now() - t0).toFixed(2)),
  };
}

// ============================================================
// 确定性 Cantor-Zassenhaus 模素数求根（毫秒级提取高次整系数多项式小整数根）
// 使用确定性公开大素数常量（M127 / P130 / P255 / M521）与确定性 LCG，零随机依赖。
// ============================================================
const ROOT_PRIMES = [
  { maxBits: 125, p: (1n << 127n) - 1n },
  { maxBits: 128, p: (1n << 130n) - 5n },
  { maxBits: 253, p: (1n << 255n) - 19n },
  { maxBits: 519, p: (1n << 521n) - 1n },
];

function polyTrimModP(a, p) {
  const r = a.map((c) => modNorm(c, p));
  while (r.length && r[r.length - 1] === 0n) r.pop();
  return r;
}
function polyMulModP(a, b, p) {
  if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0n) continue;
    for (let j = 0; j < b.length; j++) r[i + j] = (r[i + j] + a[i] * b[j]) % p;
  }
  return polyTrimModP(r, p);
}
function polyAddModP(a, b, p) {
  const L = Math.max(a.length, b.length);
  const r = new Array(L).fill(0n);
  for (let i = 0; i < L; i++) r[i] = modNorm((a[i] || 0n) + (b[i] || 0n), p);
  return polyTrimModP(r, p);
}
function polyDivRemModP(a, b, p) {
  let r = polyTrimModP(a, p);
  const db = b.length - 1;
  if (db < 0) return { q: [], r: [] };
  const invLc = modPow(b[db], p - 2n, p);
  const qLen = Math.max(0, r.length - db);
  const q = new Array(qLen).fill(0n);
  while (r.length - 1 >= db && r.length > 0) {
    const sh = r.length - 1 - db;
    const fac = (r[r.length - 1] * invLc) % p;
    q[sh] = fac;
    for (let i = 0; i <= db; i++) r[i + sh] = modNorm(r[i + sh] - fac * b[i], p);
    while (r.length && r[r.length - 1] === 0n) r.pop();
  }
  return { q: polyTrimModP(q, p), r };
}
function polyGcdModP(a, b, p) {
  let x = polyTrimModP(a, p);
  let y = polyTrimModP(b, p);
  while (y.length) {
    const rem = polyDivRemModP(x, y, p).r;
    x = y;
    y = rem;
  }
  if (x.length) {
    const inv = modPow(x[x.length - 1], p - 2n, p);
    x = x.map((c) => (c * inv) % p);
  }
  return x;
}
function polyPowModPolyP(base, exp, modPoly, p) {
  let res = [1n];
  let b = polyDivRemModP(base, modPoly, p).r;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = polyDivRemModP(polyMulModP(res, b, p), modPoly, p).r;
    e >>= 1n;
    if (e > 0n) b = polyDivRemModP(polyMulModP(b, b, p), modPoly, p).r;
  }
  return res;
}

export function polyRootsModPrime(polyZ, p) {
  let f = polyTrimModP(polyZ, p);
  if (f.length <= 1) return [];
  const roots = [];
  if (f[0] === 0n) {
    roots.push(0n);
    while (f.length && f[0] === 0n) f.shift();
  }
  if (f.length <= 1) return roots;
  const xp = polyPowModPolyP([0n, 1n], p, f, p);
  const xpx = polyAddModP(xp, [0n, p - 1n], p);
  const g = polyGcdModP(f, xpx, p);
  if (g.length <= 1) return roots;

  const stack = [g];
  let seed = 1n;
  let guard = 0;
  while (stack.length && guard++ < 512) {
    const cur = stack.pop();
    if (cur.length === 2) {
      roots.push(modNorm(-cur[0], p));
      continue;
    }
    let split = false;
    for (let tries = 0; tries < 64; tries++) {
      seed = (seed * 6364136223846793005n + 1442695040888963407n) % p;
      const h = polyPowModPolyP([seed, 1n], (p - 1n) >> 1n, cur, p);
      const h1 = polyAddModP(h, [p - 1n], p);
      const d = polyGcdModP(cur, h1, p);
      if (d.length > 1 && d.length < cur.length) {
        const q = polyDivRemModP(cur, d, p).q;
        stack.push(d, q);
        split = true;
        break;
      }
    }
    if (!split) break;
  }
  return roots;
}

export function findSmallIntegerRoots(polyZ, X, opts = {}) {
  const gp = polyTrim(polyZ);
  if (gp.length < 2) return [];
  const signed = opts.signed !== false;
  const lo = signed ? -X : 0n;
  const hi = X;

  if (gp.length === 2) {
    if (gp[1] !== 0n && gp[0] % gp[1] === 0n) {
      const r = -gp[0] / gp[1];
      if (r >= lo && r <= hi) return [r];
    }
    return [];
  }

  // Divide out content GCD so poly doesn't vanish mod prime P
  let content = 0n;
  for (const c of gp) {
    if (c !== 0n) content = content === 0n ? (c < 0n ? -c : c) : bigGcd(content, c < 0n ? -c : c);
    if (content === 1n) break;
  }
  const prim = content > 1n ? gp.map((c) => c / content) : gp;

  const xBits = bigBitLen(X);
  const candidates = ROOT_PRIMES.filter((entry) => entry.maxBits >= xBits);
  const found = [];
  for (const { p } of candidates.slice(0, 2)) {
    const fMod = polyTrimModP(prim, p);
    if (fMod.length < 2) continue;
    const modRoots = polyRootsModPrime(fMod, p);
    const halfP = p >> 1n;
    for (const r of modRoots) {
      const cand = r > halfP ? r - p : r;
      if (cand >= lo && cand <= hi && !found.includes(cand)) {
        if (polyEval(prim, cand) === 0n) found.push(cand);
      }
    }
    if (found.length) return found;
  }

  // Fallback to Sturm isolation for small-degree polynomials if X > 2^519
  if (prim.length <= 12) {
    const chain = sturmChain(prim);
    if (chain.length >= 2) return isolateIntegerRoots(chain, lo, hi, 8);
  }
  return found;
}

// ============================================================
// 4B. Coppersmith 素因子 p 高/低位泄露分解（factorP 模式，按比特数）
// ============================================================
function countTrailingZerosBig(v) {
  if (v <= 0n) return 0;
  let tz = 0;
  let tmp = v;
  while ((tmp & 1n) === 0n) { tz++; tmp >>= 1n; }
  return tz;
}

function pickFactorPLatticeParams(nBits, lnX, beta, dimCap) {
  const lnN = Number(nBits) * Math.LN2;
  const lnB = beta * lnN;
  const lnLll = Math.LN2 / 4;
  const picks = [];
  for (let m = 2; m <= 16; m++) {
    for (let t = 0; t <= m + 6; t++) {
      const w = m + t;
      if (w < 4 || w > dimCap) continue;
      const logDet = (m * (m + 1) / 2) * lnN + (w * (w - 1) / 2) * lnX;
      const rhs = m * lnB - Math.log(w) / 2;
      if (logDet / w + (w - 1) * lnLll < rhs) picks.push({ m, t, w });
    }
  }
  picks.sort((a, b) => a.w - b.w || a.m - b.m);
  return picks;
}

export function coppersmithFactorPCore(n, opts = {}) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const nBits = bigBitLen(n);
  const pBitsEst = opts.pBits ? Math.max(2, Math.floor(Number(opts.pBits))) : Math.ceil(nBits / 2);
  const rawBeta = Number(opts.beta);
  const beta = Number.isFinite(rawBeta) && rawBeta > 0.1 && rawBeta < 0.99 ? rawBeta : 0.49;
  const dimCap = Math.max(6, Math.min(32, Math.floor(Number(opts.dimCap || 20))));
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 15000;
  const checkAbort = typeof opts.checkAbort === "function" ? opts.checkAbort : () => false;

  const attempts = [];
  const pHigh = opts.pHigh ?? null;
  const pLow = opts.pLow ?? null;
  const uBitsRaw = opts.unknownBits !== undefined && opts.unknownBits !== null && String(opts.unknownBits).trim() !== ""
    ? Math.max(1, Math.floor(Number(opts.unknownBits)))
    : null;
  const xMaxOverride = opts.xMax && opts.xMax > 0n ? opts.xMax : null;

  if (pHigh !== null && pHigh > 0n) {
    const phBits = bigBitLen(pHigh);
    const tz = countTrailingZerosBig(pHigh);
    if (uBitsRaw !== null) {
      const X = xMaxOverride || (1n << BigInt(uBitsRaw));
      const looksShifted = phBits + uBitsRaw <= pBitsEst + 4 && tz < uBitsRaw;
      if (looksShifted) {
        const pKnown = pHigh << BigInt(uBitsRaw);
        attempts.push({ A: pKnown, X, modeTag: `pHigh << ${uBitsRaw}`, reconstructP: (x) => pKnown + x });
        if (phBits >= pBitsEst - 4) {
          attempts.push({ A: pHigh, X, modeTag: `pHigh (aligned)`, reconstructP: (x) => pHigh + x });
        }
      } else {
        attempts.push({ A: pHigh, X, modeTag: `pHigh (aligned)`, reconstructP: (x) => pHigh + x });
        if (phBits + uBitsRaw <= pBitsEst + 6) {
          const pKnown = pHigh << BigInt(uBitsRaw);
          attempts.push({ A: pKnown, X, modeTag: `pHigh << ${uBitsRaw}`, reconstructP: (x) => pKnown + x });
        }
      }
    } else {
      if (phBits < pBitsEst - 2 && tz < Math.max(8, pBitsEst - phBits)) {
        const kBase = Math.max(1, pBitsEst - phBits);
        const dkList = kBase <= Math.floor(nBits * 0.18)
          ? [0, -1, 1, -2, 2, -3, 3, -4, 4]
          : [0, -1, 1, -2, 2];
        for (const dk of dkList) {
          const k = kBase + dk;
          if (k > 0 && k < pBitsEst) {
            const pKnown = pHigh << BigInt(k);
            const X = xMaxOverride || (1n << BigInt(k));
            attempts.push({ A: pKnown, X, maxPicks: Math.abs(dk) <= 1 ? 2 : 1, modeTag: `pHigh << ${k}`, reconstructP: (x) => pKnown + x });
          }
        }
      }
      if (tz >= 8 || phBits >= pBitsEst - 4) {
        const uGuess = tz >= 8 ? tz : Math.max(8, Math.floor(pBitsEst * 0.4));
        const X = xMaxOverride || (1n << BigInt(uGuess));
        attempts.push({ A: pHigh, X, modeTag: `pHigh (aligned, ~${uGuess}b)`, reconstructP: (x) => pHigh + x });
      }
    }
  }

  if (pLow !== null && pLow >= 0n) {
    const kCandidates = new Set();
    if (uBitsRaw !== null && uBitsRaw < pBitsEst) kCandidates.add(pBitsEst - uBitsRaw);
    const plBits = bigBitLen(pLow);
    if (plBits > 0 && plBits < pBitsEst) {
      kCandidates.add(plBits);
      const byteAligned = Math.ceil(plBits / 8) * 8;
      if (byteAligned < pBitsEst) kCandidates.add(byteAligned);
    }
    for (const kBits of kCandidates) {
      if (kBits <= 0 || kBits >= pBitsEst) continue;
      const K = 1n << BigInt(kBits);
      const [g, invK] = egcd(modNorm(K, n), n);
      if (g !== 1n) continue;
      const A = modNorm(pLow * modNorm(invK, n), n);
      const X = xMaxOverride || (1n << BigInt(Math.max(1, pBitsEst - kBits + 1)));
      attempts.push({ A, X, modeTag: `pLow (known ${kBits} LSB)`, reconstructP: (x) => pLow + K * x });
    }
  }

  const triedDesc = [];
  for (const att of attempts) {
    if (checkAbort() || now() - t0 > maxMs) break;
    const lnX = Math.max(1, bigBitLen(att.X)) * Math.LN2;
    const picks = pickFactorPLatticeParams(nBits, lnX, beta, dimCap);
    const f = polyTrim([modNorm(att.A, n), 1n]); // monic f(x) = x + A (deg 1)

    for (const { m, t, w } of picks.slice(0, att.maxPicks || 3)) {
      if (checkAbort() || now() - t0 > maxMs) break;
      triedDesc.push(`${att.modeTag} [m=${m},t=${t},w=${w}]`);
      const fPows = [[1n]];
      for (let j = 1; j <= m; j++) fPows.push(polyMul(fPows[j - 1], f));

      const basis = [];
      for (let j = 0; j < m; j++) {
        const mult = n ** BigInt(m - j);
        const row = new Array(w).fill(0n);
        const poly = fPows[j];
        for (let k2 = 0; k2 < poly.length && k2 < w; k2++) {
          row[k2] = poly[k2] * (att.X ** BigInt(k2)) * mult;
        }
        basis.push(row);
      }
      for (let i = 0; i < t; i++) {
        const row = new Array(w).fill(0n);
        const poly = fPows[m];
        for (let k2 = 0; k2 < poly.length && k2 + i < w; k2++) {
          row[k2 + i] = poly[k2] * (att.X ** BigInt(k2 + i));
        }
        basis.push(row);
      }

      let reducedBasis;
      try {
        if (w <= 6 && nBits <= 256) {
          reducedBasis = basis.map((r) => r.slice());
          lllReduce(reducedBasis, { n: 3n, d: 4n }, 150000);
        } else {
          const remMs = Math.max(500, maxMs - (now() - t0));
          reducedBasis = fastBigFloatLLL(basis, { maxMs: remMs, shouldStop: checkAbort }).basis;
        }
      } catch {
        continue;
      }

      for (let rIdx = 0; rIdx < Math.min(4, reducedBasis.length); rIdx++) {
        if (checkAbort()) break;
        const row = reducedBasis[rIdx];
        const g = [];
        let okDiv = true;
        for (let k2 = 0; k2 < w; k2++) {
          const den = att.X ** BigInt(k2);
          if (row[k2] % den !== 0n) { okDiv = false; break; }
          g.push(row[k2] / den);
        }
        if (!okDiv) continue;
        const gp = polyTrim(g);
        if (gp.length < 2) continue;

        let roots = [];
        if (gp.length === 2) {
          if (gp[1] !== 0n && gp[0] % gp[1] === 0n) roots = [-gp[0] / gp[1]];
        } else {
          roots = findSmallIntegerRoots(gp, att.X, { signed: true });
          if (!roots.length && gp.length <= 6) {
            const chain = sturmChain(gp);
            if (chain.length >= 2) roots = isolateIntegerRoots(chain, -att.X, att.X, 6);
          }
        }

        for (const x0 of roots) {
          const pCand = att.reconstructP(x0);
          if (pCand > 1n && pCand < n && n % pCand === 0n) {
            return {
              ok: true,
              p: pCand,
              q: n / pCand,
              x0,
              dims: w,
              m,
              t,
              modeTag: att.modeTag,
              triedDesc,
              elapsedMs: Number((now() - t0).toFixed(2)),
            };
          }
          const gDiv = bigGcd(modNorm(x0 + att.A, n), n);
          if (gDiv > 1n && gDiv < n) {
            return {
              ok: true,
              p: gDiv,
              q: n / gDiv,
              x0,
              dims: w,
              m,
              t,
              modeTag: att.modeTag,
              triedDesc,
              elapsedMs: Number((now() - t0).toFixed(2)),
            };
          }
        }
      }
    }
  }
  return {
    ok: false,
    triedDesc,
    elapsedMs: Number((now() - t0).toFixed(2)),
    reason: attempts.length === 0 ? "未提供有效的 pHigh 或 pLow 参数" : "格归约完成但未在界内找到分解因子",
  };
}

export function coppersmithFactorPReport(n, opts = {}) {
  const nBits = bigBitLen(n);
  const res = coppersmithFactorPCore(n, opts);
  const lines = [
    "Coppersmith 小根攻击 · factorP（素因子 p 高/低位泄露格分解）",
    `  n = ${n} (${nBits} bits)`,
  ];
  if (opts.pHigh !== null && opts.pHigh !== undefined) lines.push(`  pHigh = 0x${opts.pHigh.toString(16)} (${bigBitLen(opts.pHigh)} bits)`);
  if (opts.pLow !== null && opts.pLow !== undefined) lines.push(`  pLow = 0x${opts.pLow.toString(16)} (${bigBitLen(opts.pLow)} bits)`);
  if (opts.unknownBits) lines.push(`  未知比特数 unknownBits = ${opts.unknownBits}`);
  if (opts.e) lines.push(`  e = ${opts.e}`);
  if (opts.c) lines.push(`  c = ${opts.c}`);
  lines.push(`● 尝试格序列: ${res.triedDesc.length ? res.triedDesc.join(" → ") : "(无满足 Howgrave-Graham 条件的候选)"}`);
  lines.push("");

  if (res.ok) {
    lines.push("=== 攻击成功 ===");
    lines.push(`命中模式: ${res.modeTag} · 格维 ${res.dims}×${res.dims} (m=${res.m}, t=${res.t}) · 耗时 ${res.elapsedMs} ms`);
    lines.push(`小根 x = ${res.x0} (0x${(res.x0 < 0n ? -res.x0 : res.x0).toString(16)})`);
    lines.push(`p = ${res.p}`);
    lines.push(`q = ${res.q}`);
    lines.push(`校验: p * q == n ✓`);
    if (opts.e && opts.c) {
      const phi = (res.p - 1n) * (res.q - 1n);
      if (bigGcd(opts.e, phi) === 1n) {
        const d = modInverse(opts.e, phi);
        const m = modPow(opts.c, d, n);
        const ok = modPow(m, opts.e, n) === modNorm(opts.c, n);
        const mb = bigToMinBytes(m);
        lines.push(`d = ${d}`);
        lines.push(`恢复明文 m = ${m}`);
        lines.push(`hex = 0x${bytesToHexStr(mb)}`);
        lines.push(`UTF-8 尝试: ${bytesToUtf8Safe(mb)}`);
        lines.push(`校验: m^e mod n ${ok ? "≡ c ✓" : "≠ c ✗"}`);
      } else {
        lines.push(`提示: gcd(e, φ(n)) = ${bigGcd(opts.e, phi)} > 1，无法直接求模逆 d`);
      }
    }
  } else {
    lines.push(`× 攻击未命中（${res.elapsedMs} ms）：${res.reason}`);
    lines.push("  建议检查 unknownBits / pBits / beta 是否准确，或提高 maxDim。");
  }
  return lines.join("\n");
}

// ============================================================
// 4C. Coppersmith Short Pad 攻击（e=3 结式 + 高效 BigFloat LLL + Franklin-Reiter GCD）
// 依据：Coppersmith 1996《Finding a Small Root of a Univariate Modular Equation》
//      + Franklin-Reiter 1996《A Linear Protocol Failure for RSA with Exponent Three》
// ============================================================
function polyModNTrim(a, n) {
  const r = a.map((c) => modNorm(c, n));
  while (r.length && r[r.length - 1] === 0n) r.pop();
  return r;
}
function polyMulModN(a, b, n) {
  if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0n) continue;
    for (let j = 0; j < b.length; j++) r[i + j] = (r[i + j] + a[i] * b[j]) % n;
  }
  return polyModNTrim(r, n);
}
function polyAddModN(a, b, n) {
  const L = Math.max(a.length, b.length);
  const r = new Array(L).fill(0n);
  for (let i = 0; i < L; i++) r[i] = modNorm((a[i] || 0n) + (b[i] || 0n), n);
  return polyModNTrim(r, n);
}
function polyEvalModN(poly, x, n) {
  let s = 0n;
  for (let i = poly.length - 1; i >= 0; i--) s = modNorm(s * x + poly[i], n);
  return s;
}
function franklinReiterCubeGcd(n, c1, c2, delta) {
  // g1(x) = x^3 - c1, g2(x) = (x + delta)^3 - c2
  const d = modNorm(delta, n);
  const d2 = (d * d) % n;
  const d3 = (d2 * d) % n;
  let a = polyModNTrim([modNorm(-c1, n), 0n, 0n, 1n], n);
  let b = polyModNTrim([modNorm(d3 - c2, n), modNorm(3n * d2, n), modNorm(3n * d, n), 1n], n);
  while (b.length > 1) {
    const db = b.length - 1;
    const [g, inv] = egcd(modNorm(b[db], n), n);
    if (g !== 1n) {
      if (g > 1n && g < n) return { ok: true, factor: g };
      return { ok: false };
    }
    const invLc = modNorm(inv, n);
    let r = a.slice();
    while (r.length - 1 >= db && r.length > 0) {
      const sh = r.length - 1 - db;
      const fac = (r[r.length - 1] * invLc) % n;
      for (let i = 0; i <= db; i++) r[i + sh] = modNorm(r[i + sh] - fac * b[i], n);
      while (r.length && r[r.length - 1] === 0n) r.pop();
    }
    a = b;
    b = r;
  }
  if (a.length === 2) {
    const [g, inv] = egcd(modNorm(a[1], n), n);
    if (g !== 1n) return g > 1n && g < n ? { ok: true, factor: g } : { ok: false };
    const m1 = modNorm(-a[0] * modNorm(inv, n), n);
    const m2 = modNorm(m1 + d, n);
    if (modPow(m1, 3n, n) === modNorm(c1, n) && modPow(m2, 3n, n) === modNorm(c2, n)) {
      return { ok: true, m1, m2 };
    }
  }
  return { ok: false };
}

function buildShortPadResultantE3(n, c1, c2, d0) {
  // f(x) = ((d0 + x)^3 + c1 - c2)^3 + 27 * c1 * c2 * (d0 + x)^3 mod n (monic degree 9)
  const dPoly = [modNorm(d0, n), 1n];
  const d2 = polyMulModN(dPoly, dPoly, n);
  const d3 = polyMulModN(d2, dPoly, n);
  const t1 = polyAddModN(d3, [modNorm(c1 - c2, n)], n);
  const t1_2 = polyMulModN(t1, t1, n);
  const t1_3 = polyMulModN(t1_2, t1, n);
  const k27 = modNorm(27n * modNorm(c1, n) % n * modNorm(c2, n), n);
  const t2 = d3.map((co) => (k27 * co) % n);
  return polyAddModN(t1_3, t2, n);
}

function pickShortPadLatticeParams(nBits, padBits, dimCap, deg = 9, rootBits = padBits) {
  const picks = [];
  const maxM = deg === 3 ? 6 : 4;
  const maxT = deg === 3 ? 8 : 12;
  const minW = deg === 3 ? 4 : 10;
  for (let m = 1; m <= maxM; m++) {
    for (let t = 0; t <= maxT; t++) {
      const w = deg * m + t;
      if (w < minW || w > dimCap) continue;
      const logDetBits = (deg * m * (m + 1) / 2) * nBits + (w * (w - 1) / 2) * rootBits;
      const lhs = logDetBits / w + (w - 1) / 4;
      const rhs = m * nBits;
      const margin = rhs - lhs;
      if (margin > 0) picks.push({ m, t, w, margin });
    }
  }
  const safe = picks.filter((p) => p.margin >= 8).sort((a, b) => a.w - b.w || b.margin - a.margin);
  const tight = picks.filter((p) => p.margin < 8).sort((a, b) => a.w - b.w || b.margin - a.margin);
  return [...safe, ...tight];
}

function buildShortPadResultantY3(n, c1, c2) {
  // For d0 = 0, resultant is degree 3 in y = x^3: g(y) = (y + c1 - c2)^3 + 27*c1*c2*y mod n
  const diff = modNorm(c1 - c2, n);
  const t1 = [diff, 1n];
  const t1_2 = polyMulModN(t1, t1, n);
  const t1_3 = polyMulModN(t1_2, t1, n);
  const k27 = modNorm(27n * modNorm(c1, n) % n * modNorm(c2, n), n);
  return polyAddModN(t1_3, [0n, k27], n);
}

export function coppersmithShortPadCore(n, e, c1, c2, opts = {}) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  if (e !== 3n) {
    return { ok: false, reason: `Short Pad 结式攻击当前支持 e = 3（收到 e = ${e}）`, elapsedMs: 0 };
  }
  const nBits = bigBitLen(n);
  const d0 = opts.deltaBase !== undefined && opts.deltaBase !== null
    ? opts.deltaBase
    : opts.deltaShiftBits
      ? (1n << BigInt(Math.max(0, Math.floor(Number(opts.deltaShiftBits)))))
      : 0n;
  const xMaxOverride = opts.xMax && opts.xMax > 0n ? opts.xMax : null;
  const padBits = xMaxOverride
    ? Math.max(1, bigBitLen(xMaxOverride))
    : opts.padBits
      ? Math.max(1, Math.floor(Number(opts.padBits)))
      : Math.max(8, Math.min(64, Math.floor(nBits / 11)));
  const X = xMaxOverride || (1n << BigInt(padBits));
  const dimCap = Math.max(14, Math.min(36, Math.floor(Number(opts.dimCap || 24))));
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 15000;
  const checkAbort = typeof opts.checkAbort === "function" ? opts.checkAbort : () => false;

  const triedDesc = [];

  // Fast degree-3 substitution y = x^3 when d0 = 0 (3x smaller lattice, zero block decoupling)
  if (d0 === 0n) {
    const gPoly = buildShortPadResultantY3(n, c1, c2);
    const Y = X * X * X;
    const yBits = padBits * 3;
    const yPicks = pickShortPadLatticeParams(nBits, padBits, dimCap, 3, yBits);
    if (gPoly.length === 4 && yPicks.length) {
      const halfN = n >> 1n;
      const gC = gPoly.map((v) => (v > halfN ? v - n : v));
      const gPows = [[1n], gC];
      for (const pick of yPicks.slice(0, 3)) {
        if (checkAbort() || now() - t0 > maxMs) break;
        const { m, t, w } = pick;
        triedDesc.push(`y=x^3[m=${m},t=${t},w=${w}]`);
        while (gPows.length <= m) {
          const kPow = gPows.length;
          const modK = n ** BigInt(kPow);
          const halfK = modK >> 1n;
          const prod = polyMul(gPows[kPow - 1], gC).map((v) => {
            const r = modNorm(v, modK);
            return r > halfK ? r - modK : r;
          });
          gPows.push(prod);
        }
        const yPows = new Array(w);
        let yp = 1n;
        for (let c = 0; c < w; c++) { yPows[c] = yp; yp *= Y; }
        const basis = [];
        for (let i = 0; i < m; i++) {
          const nPow = n ** BigInt(m - i);
          const gp = gPows[i];
          for (let j = 0; j < 3; j++) {
            const row = new Array(w).fill(0n);
            for (let k2 = 0; k2 < gp.length && j + k2 < w; k2++) row[j + k2] = gp[k2] * nPow * yPows[j + k2];
            basis.push(row);
          }
        }
        const gm = gPows[m];
        for (let j = 0; j < t; j++) {
          const row = new Array(w).fill(0n);
          for (let k2 = 0; k2 < gm.length && j + k2 < w; k2++) row[j + k2] = gm[k2] * yPows[j + k2];
          basis.push(row);
        }
        const remMs = Math.max(500, maxMs - (now() - t0));
        const lllRes = fastBigFloatLLL(basis, { maxMs: remMs, maxIter: 120000, shouldStop: checkAbort });
        for (let rIdx = 0; rIdx < Math.min(6, lllRes.basis.length); rIdx++) {
          if (checkAbort()) break;
          const row = lllRes.basis[rIdx];
          const h = new Array(w);
          let okDiv = true;
          for (let c = 0; c < w; c++) {
            if (row[c] % yPows[c] !== 0n) { okDiv = false; break; }
            h[c] = row[c] / yPows[c];
          }
          if (!okDiv) continue;
          const hp = polyTrim(h);
          if (hp.length < 2) continue;
          const yRoots = findSmallIntegerRoots(hp, Y, { signed: true });
          for (const y0 of yRoots) {
            if (polyEvalModN(gPoly, y0, n) !== 0n) continue;
            const sign = y0 < 0n ? -1n : 1n;
            const absY = y0 < 0n ? -y0 : y0;
            const rCube = iroot(absY, 3n);
            if (rCube * rCube * rCube !== absY) continue;
            const x0 = sign * rCube;
            const delta = modNorm(x0, n);
            const fr = franklinReiterCubeGcd(n, c1, c2, delta);
            if (fr.ok) {
              const totalMs = Number((now() - t0).toFixed(2));
              if (fr.factor) {
                return { ok: true, factor: fr.factor, x0, delta, dims: w, m, t, swapped: false, lllMs: lllRes.elapsedMs, totalMs, triedDesc };
              }
              return { ok: true, x0, delta, m1: fr.m1, m2: fr.m2, dims: w, m, t, swapped: false, lllMs: lllRes.elapsedMs, totalMs, triedDesc };
            }
          }
        }
      }
    }
    return {
      ok: false,
      triedDesc,
      elapsedMs: Number((now() - t0).toFixed(2)),
      reason: yPicks.length
        ? "未在预算内找到满足结式的小根（请确认 e=3、padBits 合理且两密文同模短填充）"
        : `padBits=${padBits} 超出 e=3 Short Pad 理论界（约 nBits/9 = ${Math.floor(nBits / 9)} bits）或 dimCap=${dimCap} 过小`,
    };
  }

  const picks = pickShortPadLatticeParams(nBits, padBits, dimCap, 9, padBits);
  if (!picks.length) {
    return {
      ok: false,
      reason: `padBits=${padBits} 超出 e=3 Short Pad 理论界（约 nBits/9 = ${Math.floor(nBits / 9)} bits）或 dimCap=${dimCap} 过小`,
      elapsedMs: Number((now() - t0).toFixed(2)),
    };
  }

  const orders = [{ ca: c1, cb: c2, swapped: false }, { ca: c2, cb: c1, swapped: true }];
  for (const ord of orders) {
    if (checkAbort() || now() - t0 > maxMs) break;
    const fPoly = buildShortPadResultantE3(n, ord.ca, ord.cb, d0);
    if (fPoly.length !== 10) continue;

    // Centered polynomial powers f_c^i mod n^i
    const halfN = n >> 1n;
    const fC = fPoly.map((v) => (v > halfN ? v - n : v));
    const fPows = [[1n], fC];

    for (const pick of picks.slice(0, 2)) {
      if (checkAbort() || now() - t0 > maxMs) break;
      const { m, t, w } = pick;
      triedDesc.push(`m=${m},t=${t},w=${w}${ord.swapped ? "(swap)" : ""}`);

      while (fPows.length <= m) {
        const kPow = fPows.length;
        const modK = n ** BigInt(kPow);
        const halfK = modK >> 1n;
        const prod = polyMul(fPows[kPow - 1], fC).map((v) => {
          const r = modNorm(v, modK);
          return r > halfK ? r - modK : r;
        });
        fPows.push(prod);
      }

      const xPows = new Array(w);
      let xp = 1n;
      for (let c = 0; c < w; c++) { xPows[c] = xp; xp *= X; }

      const basis = [];
      for (let i = 0; i < m; i++) {
        const nPow = n ** BigInt(m - i);
        const fp = fPows[i];
        for (let j = 0; j < 9; j++) {
          const row = new Array(w).fill(0n);
          for (let k2 = 0; k2 < fp.length && j + k2 < w; k2++) {
            row[j + k2] = fp[k2] * nPow * xPows[j + k2];
          }
          basis.push(row);
        }
      }
      const fm = fPows[m];
      for (let j = 0; j < t; j++) {
        const row = new Array(w).fill(0n);
        for (let k2 = 0; k2 < fm.length && j + k2 < w; k2++) {
          row[j + k2] = fm[k2] * xPows[j + k2];
        }
        basis.push(row);
      }

      const remMs = Math.max(500, maxMs - (now() - t0));
      const lllRes = fastBigFloatLLL(basis, { maxMs: remMs, maxIter: 160000, shouldStop: checkAbort });

      for (let rIdx = 0; rIdx < Math.min(6, lllRes.basis.length); rIdx++) {
        if (checkAbort()) break;
        const row = lllRes.basis[rIdx];
        const g = new Array(w);
        let okDiv = true;
        for (let c = 0; c < w; c++) {
          if (row[c] % xPows[c] !== 0n) { okDiv = false; break; }
          g[c] = row[c] / xPows[c];
        }
        if (!okDiv) continue;
        const gp = polyTrim(g);
        if (gp.length < 2) continue;

        const roots = findSmallIntegerRoots(gp, X, { signed: true });
        for (const x0 of roots) {
          if (polyEvalModN(fPoly, x0, n) !== 0n) continue;
          const delta = modNorm(d0 + x0, n);
          const fr = franklinReiterCubeGcd(n, ord.ca, ord.cb, delta);
          if (fr.ok) {
            const totalMs = Number((now() - t0).toFixed(2));
            if (fr.factor) {
              return {
                ok: true,
                factor: fr.factor,
                x0,
                delta,
                dims: w,
                m,
                t,
                swapped: ord.swapped,
                lllMs: lllRes.elapsedMs,
                totalMs,
                triedDesc,
              };
            }
            return {
              ok: true,
              x0,
              delta,
              m1: ord.swapped ? fr.m2 : fr.m1,
              m2: ord.swapped ? fr.m1 : fr.m2,
              dims: w,
              m,
              t,
              swapped: ord.swapped,
              lllMs: lllRes.elapsedMs,
              totalMs,
              triedDesc,
            };
          }
        }
      }
    }
  }

  return {
    ok: false,
    triedDesc,
    elapsedMs: Number((now() - t0).toFixed(2)),
    reason: "未在预算内找到满足结式的小根（请确认 e=3、padBits 合理且两密文同模短填充）",
  };
}

export function coppersmithShortPadReport(n, e, c1, c2, opts = {}) {
  const nBits = bigBitLen(n);
  const res = coppersmithShortPadCore(n, e, c1, c2, opts);
  const lines = [
    "Coppersmith 小根攻击 · shortPad（e=3 结式 + BigFloat LLL + Franklin-Reiter 多项式 GCD）",
    `  n = ${n} (${nBits} bits)`,
    `  e = ${e}`,
    `  c1 = ${c1}`,
    `  c2 = ${c2}`,
  ];
  if (opts.deltaShiftBits) lines.push(`  已知高位差 deltaBase = 2^${opts.deltaShiftBits}`);
  else if (opts.deltaBase) lines.push(`  已知高位差 deltaBase = ${opts.deltaBase}`);
  if (opts.padBits) lines.push(`  未知短填充上界 padBits = ${opts.padBits} bits (X = 2^${opts.padBits})`);
  if (res.triedDesc?.length) lines.push(`● 尝试格序列: ${res.triedDesc.join(" → ")}`);
  lines.push("");

  if (res.ok) {
    lines.push("=== 攻击成功 ===");
    lines.push(`格维: ${res.dims}×${res.dims} (m=${res.m}, t=${res.t}) · LLL 耗时 ${res.lllMs} ms · 总耗时 ${res.totalMs} ms`);
    lines.push(`小根 x = ${res.x0}`);
    lines.push(`完整明文差 delta = ${res.delta} (0x${res.delta.toString(16)})`);
    if (res.factor) {
      lines.push(`意外分解出非平凡因子 p = ${res.factor}`);
      lines.push(`q = ${n / res.factor}`);
    } else {
      const m1b = bigToMinBytes(res.m1);
      const m2b = bigToMinBytes(res.m2);
      lines.push(`恢复明文 m1 = ${res.m1}`);
      lines.push(`m1 hex = 0x${bytesToHexStr(m1b)}`);
      lines.push(`m1 UTF-8 尝试: ${bytesToUtf8Safe(m1b)}`);
      const runs = extractPrintableRuns(m1b, 6);
      if (runs.length) lines.push(`m1 可打印片段: ${runs.join(" | ")}`);
      lines.push(`恢复明文 m2 = ${res.m2}`);
      lines.push(`m2 hex = 0x${bytesToHexStr(m2b)}`);
      lines.push(`校验: m1^3 ≡ c1 且 m2^3 ≡ c2 (mod n) ✓`);
    }
  } else {
    lines.push(`× 攻击未命中（${res.elapsedMs} ms）：${res.reason}`);
  }
  return lines.join("\n");
}

// 已知明文参数解析：UTF-8 字符串，或 0x 前缀 hex
function parseKnownBytes(str, label) {
  const s = String(str || "").trim();
  if (!s) return new Uint8Array(0);
  if (/^0x/i.test(s)) {
    const hex = s.slice(2).replace(/\s+/g, "");
    if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) throw new Error(`${label} hex 格式非法`);
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }
  return new TextEncoder().encode(s);
}

function extractCoppersmithFallbackFromText(text) {
  const s = String(text || "").trim();
  if (!s) return {};
  try {
    const parsed = parseCryptoParams(s);
    const v = parsed?.vars || {};
    const cList = Array.isArray(parsed?.ciphers) ? parsed.ciphers : [];
    const grp = Array.isArray(parsed?.groups) ? parsed.groups : [];
    const c1 = v.c ?? cList[0] ?? grp[0]?.c ?? null;
    const c2 = v.c2 ?? cList[1] ?? grp[1]?.c ?? null;
    return {
      n: v.n ?? grp[0]?.n ?? null,
      e: v.e ?? grp[0]?.e ?? null,
      c: c1,
      c2,
      pHigh: v.pHigh ?? null,
      pLow: v.pLow ?? null,
      unknownBits: v.unknownBits ?? null,
      pBits: v.pBits ?? null,
      padBits: v.padBits ?? null,
      deltaShiftBits: v.deltaShiftBits ?? null,
      deltaBase: v.deltaBase ?? null,
    };
  } catch {
    return {};
  }
}

function firstNonEmpty(...vals) {
  for (const v of vals) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && !v.trim()) continue;
    return v;
  }
  return undefined;
}

function runCoppersmith(text, p = {}) {
  const mode = String((p && p.mode) || "stereotyped").trim();
  const dimCap = Math.max(8, Math.min(48, Math.floor(Number((p && p.maxDim) || 32))));

  if (mode === "factorP") {
    const fb = extractCoppersmithFallbackFromText(text);
    let n, e, c, pHigh, pLow, xMax;
    try {
      n = parseBigInput(firstNonEmpty(p.n, fb.n), "模数 n");
      e = parseBigInputOpt(firstNonEmpty(p.e, fb.e), "公钥指数 e");
      c = parseBigInputOpt(firstNonEmpty(p.c, fb.c), "密文 c");
      pHigh = parseBigInputOpt(firstNonEmpty(p.pHigh, p.p_high, fb.pHigh), "p 高位 pHigh");
      pLow = parseBigInputOpt(firstNonEmpty(p.pLow, p.p_low, fb.pLow), "p 低位 pLow");
      xMax = parseBigInputOpt(p.xMax, "根上界 xMax");
    } catch (err) {
      return "参数解析失败：" + (err && err.message ? err.message : String(err));
    }
    if (pHigh === null && pLow === null) {
      return "factorP 模式需在参数框或输入框提供模数 n 以及素因子高位 pHigh 或低位 pLow（支持十进制或 0x 十六进制）";
    }
    const rawUnknownBits = firstNonEmpty(p.unknownBits, p.unknown_low_bits, p.unknown_high_bits, p.unknown_bits);
    const unknownBits = (rawUnknownBits !== undefined && Number(rawUnknownBits) > 0)
      ? Number(rawUnknownBits)
      : (fb.unknownBits !== null && fb.unknownBits !== undefined ? Number(fb.unknownBits) : undefined);
    const rawPBits = firstNonEmpty(p.pBits, p.p_bits);
    const pBits = (rawPBits !== undefined && Number(rawPBits) > 0)
      ? Number(rawPBits)
      : (fb.pBits !== null && fb.pBits !== undefined ? Number(fb.pBits) : undefined);
    const rawBeta = Number(p.beta);
    const beta = Number.isFinite(rawBeta) && rawBeta > 0.1 && rawBeta < 0.99 ? rawBeta : 0.49;
    try {
      return coppersmithFactorPReport(n, {
        pHigh, pLow, unknownBits, pBits, beta, xMax, dimCap, e, c,
        maxMs: p.maxMs,
      });
    } catch (err) {
      return "Coppersmith factorP 攻击失败：" + (err && err.message ? err.message : String(err));
    }
  }

  if (mode === "shortPad") {
    const fb = extractCoppersmithFallbackFromText(text);
    let n, e, c1, c2, deltaBase, xMax;
    try {
      n = parseBigInput(firstNonEmpty(p.n, fb.n), "模数 n");
      e = parseBigInputOpt(firstNonEmpty(p.e, fb.e), "公钥指数 e") ?? 3n;
      c1 = parseBigInput(firstNonEmpty(p.c, p.c1, fb.c), "密文 c1");
      c2 = parseBigInput(firstNonEmpty(p.c2, fb.c2), "密文 c2");
      deltaBase = parseBigInputOpt(firstNonEmpty(p.deltaBase, p.delta_base, p.d0, fb.deltaBase), "已知高位差 deltaBase");
      xMax = parseBigInputOpt(p.xMax, "根上界 xMax");
    } catch (err) {
      return "参数解析失败：" + (err && err.message ? err.message : String(err));
    }
    const rawDeltaShift = firstNonEmpty(p.deltaShiftBits, p.delta_shift_bits);
    const deltaShiftBits = (rawDeltaShift !== undefined && Number(rawDeltaShift) > 0)
      ? Number(rawDeltaShift)
      : (fb.deltaShiftBits !== null && fb.deltaShiftBits !== undefined ? Number(fb.deltaShiftBits) : undefined);
    const rawPadBits = firstNonEmpty(p.padBits, p.pad_bits, p.unknownBits);
    const padBits = (rawPadBits !== undefined && Number(rawPadBits) > 0)
      ? Number(rawPadBits)
      : (fb.padBits !== null && fb.padBits !== undefined ? Number(fb.padBits) : (fb.unknownBits !== null && fb.unknownBits !== undefined ? Number(fb.unknownBits) : undefined));
    try {
      return coppersmithShortPadReport(n, e, c1, c2, {
        deltaBase, deltaShiftBits, padBits, xMax, dimCap,
        maxMs: p.maxMs,
      });
    } catch (err) {
      return "Coppersmith Short Pad 攻击失败：" + (err && err.message ? err.message : String(err));
    }
  }

  // Default: stereotyped message mode (100% backward compatible, now also supporting 0x hex)
  const nStr = String((p && p.n) || "").trim();
  const eStr = String((p && p.e) || "").trim();
  const cStr = String((p && p.c) || "").trim();
  const prefixStr = String((p && p.knownPrefix) || "").trim();
  const suffixStr = String((p && p.knownSuffix) || "").trim();
  const unknownBytes = Math.max(0, Math.floor(Number((p && p.unknownBytes) || 0)));
  const beta = Math.min(1, Math.max(0.5, Number((p && p.beta) || 1)));
  const xMaxStr = String((p && p.xMax) || "").trim();
  if (!nStr || !eStr || !cStr) {
    return "需在参数框填入 n、e、c（十进制或 0x 十六进制）+ 已知前缀（或后缀）+ 未知字节数；这是 stereotyped message 攻击的必要输入";
  }
  let n, e, c, prefixBytes, suffixBytes, xMax = 0n;
  try {
    n = parseBigInput(nStr, "模数 n");
    e = parseBigInput(eStr, "公钥指数 e");
    c = parseBigInput(cStr, "密文 c");
    prefixBytes = parseKnownBytes(prefixStr, "已知前缀");
    suffixBytes = parseKnownBytes(suffixStr, "已知后缀");
    if (xMaxStr) xMax = parseBigInput(xMaxStr, "根上界 xMax");
  } catch (err) {
    return "参数解析失败：" + (err && err.message ? err.message : String(err));
  }
  try {
    return coppersmithStereotyped(n, e, c, prefixBytes, suffixBytes, unknownBytes, beta, dimCap, xMax);
  } catch (err) {
    return "Coppersmith 攻击失败：" + (err && err.message ? err.message : String(err));
  }
}

// ============ 5. Boneh-Durfee 提示 ============
function runBonehDurfee(text, p) {
  const nStr = String((p && p.n) || "").trim();
  const eStr = String((p && p.e) || "").trim();
  if (!nStr || !eStr) return "需在参数框填入 n、e（十进制；主输入框不再使用）";
  const n = BigInt(nStr), e = BigInt(eStr);
  const nBits = BigInt(n.toString(2).length);

 // d < N^0.292 条件检查
  const thresholdBits = Math.floor(Number(nBits) * 0.292);
  const threshold = 1n << BigInt(thresholdBits);

 // Wiener 条件：d < N^(1/4) ≈ N^0.25
  const wienerThreshold = Math.floor(Number(nBits) * 0.25);

  let lines = [
    "Boneh-Durfee 攻击提示",
    `  n = ${n} (${nBits} bits)`,
    `  e = ${e}`,
    "",
    "攻击条件：",
    "  Boneh-Durfee: d < N^0.292",
    `    阈值: d < 2^${thresholdBits}（约 ${Math.ceil(thresholdBits / 8)} 字节）`,
    `    若 d 小于此阈值 → 可用格方法恢复 d`,
    "",
    "  对比 Wiener 攻击（rsatool.js 已实现）：",
    `    Wiener 条件: d < N^0.25 = 2^${wienerThreshold}`,
    `    Boneh-Durfee 比 Wiener 覆盖范围更大（0.292 > 0.25）`,
    "",
    "方法概述：",
    "  1. ed ≡ 1 (mod φ(n)) → ed - 1 = kφ(n) → ed + k*(p+q-1) - kn = 1",
    "  2. 设 s = -(p+q), 则 e*d + k*(s-1) - k*n = 1（含 d, k, s 三变量）",
    "  3. 用 Coppersmith 多变量方法求小根 (d, k, s)",
    "  4. 从 s = -(p+q) 恢复 p+q，结合 n = p*q 分解 n",
    "",
    "注意：多变量 Coppersmith（Boneh-Durfee）本工具未实现，此 op 提供条件检查和方法说明。",
    "      单变量 Coppersmith 已在 rsaCoppersmith 落地（stereotyped message 场景）。",
    "      实际多变量攻击推荐使用 SageMath + defund/coppersmith 实现。",
    "      若 d < N^0.25，可直接用 rsatool.js 的 rsaWiener（连分数法）。",
  ];
  return lines.join("\n");
}

// ============ 注册 ============
register({
  id: "rsaDpDqLeak",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"attack"},
  tags: ["domain:cryptography"],
  family: "rsaatk", familyLabel: "dpdq", cat: "crypto", name: "RSA dp/dq 泄露求 d",
  desc: "已知 e, n, dp(=d mod p-1) → 分解 n 求 d；可选 dq 验证（参数框填 e/n/dp，十进制，dq 可选；主输入框不再使用）",
  params: [
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "十进制公钥指数" },
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制模数" },
    { key: "dp", label: "泄露的 dp", type: "text", default: "", placeholder: "dp = d mod (p-1)，十进制" },
    { key: "dq", label: "泄露的 dq（可选）", type: "text", default: "", placeholder: "dq = d mod (q-1)，留空跳过验证" },
  ],
  run: runDpDqLeak,
});

register({
  id: "rsaLsbOracle",
  metadataVersion: 1,
  actionDefault: "unreviewed",
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:number-theory"],
  actionModes: [
    { when: { mode: "explain" }, actionKind: "analyze", verbs: { run: "analyze" } },
    { when: { mode: "recover" }, actionKind: "attack", verbs: { run: "attack" } },
    { when: { mode: "simulate" }, actionKind: "analyze", verbs: { run: "simulate" } },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true },
      { key: "status", source: "status", format: "text" },
    ],
  },
  family: "rsaatk", familyLabel: "lsb", cat: "crypto", name: "RSA LSB Oracle 攻击",
  desc: "LSB Oracle 逐位二分恢复明文。显式模式：explain 讲原理前提、recover 用 oracleLog 恢复明文、simulate 用已知测试明文 m 本地模拟验证；auto 保留兼容自动分派。",
  params: [
    {
      key: "mode", label: "运行模式", type: "select", default: "auto",
      options: [
        { value: "auto", label: "auto（兼容自动分派）" },
        { value: "explain", label: "explain（原理与前提说明）" },
        { value: "recover", label: "recover（按 oracleLog 恢复明文）" },
        { value: "simulate", label: "simulate（已知测试明文 m 本地模拟）" },
      ],
    },
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制模数" },
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "十进制公钥指数" },
    { key: "c", label: "密文 c", type: "text", default: "", placeholder: "c = m^e mod n，十进制" },
    { key: "oracleLog", label: "oracle 响应序列（每轮一位 0/1，每行一轮）", type: "text", default: "", placeholder: "第 i 轮 = c·(2^e)^i mod n 的解密最低位；共需 n 的位长轮；连续 0/1 串亦可" },
    { key: "m", label: "模拟用测试明文 m（仅 simulate/auto 模拟分派读取，非模拟模式不读取不回显）", type: "text", default: "", placeholder: "仅本地模拟时填入已知明文验证（非模拟模式留空且绝不回显）" },
    { key: "maxBits", label: "最多恢复位数（0=自动 n 的位数）", type: "number", default: 0, placeholder: "0=自动" },
  ],
  run: runLsbOracle,
});

register({
  id: "rsaBleichenbacher",
  metadataVersion: 1,
  actionDefault: "unreviewed",
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:number-theory"],
  actionModes: [
    { when: { mode: "explain" }, actionKind: "analyze", verbs: { run: "analyze" } },
    { when: { mode: "simulate" }, actionKind: "analyze", verbs: { run: "simulate" } },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true },
      { key: "status", source: "status", format: "text" },
    ],
  },
  family: "rsaatk", familyLabel: "bleichenbacher", cat: "crypto", name: "RSA Bleichenbacher 攻击",
  desc: "PKCS#1 v1.5 padding oracle 区间归约攻击（本地模拟）：explain 输出前提与区间边界（拒绝 serverKey）；simulate 需在 serverKey 填 oracle 侧私钥（hex：d 或 p,q）本地模拟判定，maxS 护栏默认 100 万次查询。",
  params: [
    {
      key: "mode", label: "运行模式", type: "select", default: "auto",
      options: [
        { value: "auto", label: "auto（兼容自动分派）" },
        { value: "explain", label: "explain（PKCS#1 v1.5 前提与边界分析）" },
        { value: "simulate", label: "simulate（本地私钥模拟 padding oracle）" },
      ],
    },
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制模数" },
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "十进制公钥指数" },
    { key: "c", label: "密文 c", type: "text", default: "", placeholder: "c = m^e mod n（m 须为合法 PKCS#1 v1.5 padding），十进制" },
    { sensitive: true, key: "serverKey", label: "serverKey（oracle 侧私钥，hex）", type: "text", default: "", placeholder: "私钥 d 单个 hex 大数；或 p,q 两个 hex 逗号分隔" },
    { key: "maxS", label: "maxS 查询护栏", type: "number", default: 1000000, placeholder: "oracle 查询上限，防卡死（默认 100 万）" },
  ],
  run: runBleichenbacher,
});

register({
  id: "rsaCoppersmith",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"attack"},
  tags: ["domain:cryptography","math:lattice"],
  family: "rsaatk", familyLabel: "coppersmith", cat: "crypto", name: "RSA Coppersmith 小根攻击",
  desc: "单变量 Coppersmith 格攻击（Howgrave-Graham 构格 + LLL），支持三种模式：① stereotyped 已知明文前后缀；② factorP 素因子 p 高/低位按比特数泄露分解（可自动解密）；③ shortPad 同模 e=3 短填充结式 + Franklin-Reiter GCD；全部数值支持十进制与 0x 十六进制",
  params: [
    {
      key: "mode", label: "攻击模式", type: "select", default: "stereotyped",
      options: [
        { value: "stereotyped", label: "stereotyped（已知明文前后缀）" },
        { value: "factorP", label: "factorP（素因子 p 高/低位泄露分解）" },
        { value: "shortPad", label: "shortPad（e=3 短填充结式 + LLL）" },
      ],
    },
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制或 0x 十六进制（factorP/shortPad 也可直接粘贴 JSON/参数到主输入框）" },
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "十进制或 0x（stereotyped/shortPad 建议小指数如 3；factorP 可选用于自动解密）" },
    { key: "c", label: "密文 c / c1", type: "text", default: "", placeholder: "c = m^e mod n，十进制或 0x（factorP 可选）" },
    { key: "c2", label: "第二密文 c2（shortPad）", type: "text", default: "", placeholder: "shortPad 模式下的第二条同模密文，十进制或 0x" },
    { key: "pHigh", label: "素因子高位 pHigh（factorP）", type: "text", default: "", placeholder: "p 高位，十进制或 0x（右移截断值或已对齐高位均可）" },
    { key: "pLow", label: "素因子低位 pLow（factorP）", type: "text", default: "", placeholder: "p 低位，十进制或 0x" },
    { key: "unknownBits", label: "未知比特数（factorP）", type: "number", default: 0, placeholder: "按比特指定未知低/高位宽（如 27；0=自动估计）" },
    { key: "pBits", label: "素因子 p 位长（factorP 可选）", type: "number", default: 0, placeholder: "0=自动取 ⌈nBits/2⌉" },
    { key: "deltaShiftBits", label: "已知高位差位移（shortPad）", type: "number", default: 0, placeholder: "如 384 表示 deltaBase = 2^384（0=无高位差）" },
    { key: "deltaBase", label: "已知明文差基值 deltaBase（shortPad 可选）", type: "text", default: "", placeholder: "自定义十进制或 0x 基值，优先于 deltaShiftBits" },
    { key: "padBits", label: "未知短填充比特上界 padBits（shortPad）", type: "number", default: 0, placeholder: "如 64 表示 |x| < 2^64（0=按 nBits/11 自动估算）" },
    { key: "knownPrefix", label: "已知明文前缀（stereotyped，与后缀二选一）", type: "text", default: "", placeholder: "UTF-8 字符串或 0x 开头 hex" },
    { key: "knownSuffix", label: "已知明文后缀（stereotyped 可选）", type: "text", default: "", placeholder: "m = 未知||后缀 时填这里" },
    { key: "unknownBytes", label: "未知字节数（stereotyped）", type: "number", default: 8, placeholder: "未知部分长度（字节数）" },
    { key: "beta", label: "beta（根所在因子下界指数）", type: "number", default: 1, placeholder: "stereotyped 默认 1；factorP 填 0.45~0.5（留 1 自动按 0.49）" },
    { key: "xMax", label: "根上界 xMax（可选，十进制或 0x）", type: "text", default: "", placeholder: "留空按未知字节/比特数自动计算" },
    { key: "maxDim", label: "格维度上限 dimCap", type: "number", default: 32, placeholder: "8~48，防止 LLL 超时" },
  ],
  run: runCoppersmith,
});

register({
  id: "rsaBonehDurfee",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"analyze"},
  tags: ["domain:cryptography"],
  family: "rsaatk", familyLabel: "bonehdurfee", cat: "crypto", name: "RSA Boneh-Durfee 提示",
  desc: "d < N^0.292 条件检查 + 格攻击方法说明（参数框填 n/e，十进制；主输入框不再使用）",
  params: [
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制模数" },
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "十进制公钥指数" },
  ],
  run: runBonehDurfee,
});

export { modPow, modInverse, isProbablePrime };
