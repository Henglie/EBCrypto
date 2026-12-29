/*
 * shamir.js — Shamir 秘密共享（Shamir's Secret Sharing，cat:'crypto'）。
 *
 * 算法照 Adi Shamir 1979《How to Share a Secret》+ HAC §12.71，在 GF(2^8) 上逐字节
 * 实现（工业界 SSS 标准做法，如 HashiCorp Vault / sss 库），不编造：
 *
 * 分割（split，encode 方向）：
 *   秘密按 UTF-8 取字节。对每个字节 s：
 *     构造次数 (k-1) 的多项式 f(x) = s + a1·x + a2·x² + … + a_{k-1}·x^{k-1}
 *     系数 a1..a_{k-1} 用 crypto.getRandomValues 随机取（GF(256) 内）。
 *   对 x = 1,2,…,n 求 f(x)，得到 n 份分片；每份 = (x, 该字节在 x 处的值)。
 *   任意 k 份可还原，k-1 份得不到关于秘密的任何信息（信息论安全）。
 *
 * 合并（combine，decode 方向）：
 *   收集 ≥k 份分片，对每个字节位置用拉格朗日插值在 x=0 处求值：
 *     s = Σ_i y_i · Π_{j≠i} (x_j) / (x_j − x_i)   （全部在 GF(256) 上）
 *   得到常数项即原始字节。
 *
 * GF(2^8) 运算：约化多项式 0x11B（AES 域），生成元 0x03（3 是该域的本原元，
 *   幂遍历全部 255 个非零元）。exp/log 查表做乘除，减法即异或。
 *
 * 分片格式：每行一份 `x:hex`，x 为 1 字节十六进制（01..ff），hex 为该分片各字节值。
 *   首行带元信息注释 `# shamir k=<k> n=<n>`（合并时忽略以 # 开头的行）。
 *
 * 红线：
 * - 算法照原始方案 + HAC 实现，不编造。
 * - 随机系数用 crypto.getRandomValues，不用 Math.random（信息论安全前提）。
 * - 交付前跑往返测试（split→combine 复原，且任取 k 份均可还原、k-1 份不足）。
 * - 零外发：纯本地计算。
 * - core 层零 UI 依赖（仅 registry）。
 *
 * 契约：register({id, cat:"modern", name, desc, params, encode, decode})。
 */
import { register } from "./registry.js";
import { randomBytes as randBytes } from "./randSource.js"; // 统一随机源（默认档 system 逐字节零回归）

// ============================================================
// GF(2^8) 运算表（约化多项式 0x11B，生成元 0x03）
// ============================================================
const GF_EXP = new Uint8Array(256);
const GF_LOG = new Uint8Array(256);

// 无表乘法（俄罗斯农民乘法 + 0x1B 约化），仅用于建表
function gfMulRaw(a, b) {
  let p = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) p ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x1b; // x^8 ≡ x^4+x^3+x+1 (0x11B 去掉溢出的高位)
    b >>= 1;
  }
  return p & 0xff;
}

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x = gfMulRaw(x, 3); // 乘生成元 3
  }
  GF_EXP[255] = GF_EXP[0]; // 便于 (log+log) 不取模时索引
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] + GF_LOG[b]) % 255];
}

function gfDiv(a, b) {
  if (b === 0) throw new Error("GF(256) 除零");
  if (a === 0) return 0;
  return GF_EXP[(GF_LOG[a] - GF_LOG[b] + 255) % 255];
}

// ============================================================
// 多项式求值 / 拉格朗日插值
// ============================================================
// Horner 法在 GF(256) 上求 f(x)，coeffs[0] 为常数项（秘密字节）
function gfPolyEval(coeffs, x) {
  let acc = 0;
  for (let i = coeffs.length - 1; i >= 0; i--) {
    acc = gfMul(acc, x) ^ coeffs[i];
  }
  return acc & 0xff;
}

// 拉格朗日插值在 x=0 处求常数项。xs/ys 等长（同一字节位置的 k 份点）
function gfLagrangeAt0(xs, ys) {
  let secret = 0;
  for (let i = 0; i < xs.length; i++) {
    let num = 1;
    let den = 1;
    for (let j = 0; j < xs.length; j++) {
      if (j === i) continue;
      // 基多项式在 0 处：Π (0 - x_j) / (x_i - x_j) = Π x_j / (x_i ^ x_j)
      num = gfMul(num, xs[j]);
      den = gfMul(den, xs[i] ^ xs[j]);
    }
    secret ^= gfMul(ys[i], gfDiv(num, den));
  }
  return secret & 0xff;
}

// ============================================================
// 编解码工具
// ============================================================
const te = (s) => new TextEncoder().encode(s);
const td = (b) => new TextDecoder("utf-8", { fatal: false, ignoreBOM: true }).decode(new Uint8Array(b));

function byteHex(n) {
  return (n & 0xff).toString(16).padStart(2, "0");
}

function bytesToHex(bytes) {
  let s = "";
  for (const b of bytes) s += byteHex(b);
  return s;
}

function hexToBytes(s) {
  const clean = s.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length % 2) throw new Error("分片 hex 长度必须为偶数");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

// ============================================================
// GF(p) 自定义大素数域运算（精确 BigInt，Adi Shamir 1979）
// ============================================================
function modP(a, p) {
  const r = a % p;
  return r < 0n ? r + p : r;
}

function modInvP(a, p) {
  let oldR = modP(a, p), r = p;
  let oldS = 1n, s = 0n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) return null;
  return oldS < 0n ? oldS + p : oldS;
}

function parseBigIntToken(raw, label = "数值") {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) throw new Error(`${label} 非安全整数: ${raw}`);
    return BigInt(raw);
  }
  const s = String(raw ?? "").trim().replace(/_/g, "");
  if (!s) throw new Error(`${label} 不能为空`);
  const neg = s.startsWith("-");
  const body = (neg || s.startsWith("+")) ? s.slice(1).trim() : s;
  let val;
  if (/^0[xX][0-9a-fA-F]+$/.test(body)) {
    val = BigInt(body);
  } else if (/^\d+$/.test(body)) {
    val = BigInt(body);
  } else if (/^[0-9a-fA-F]+$/.test(body) && /[a-fA-F]/.test(body)) {
    val = BigInt("0x" + body);
  } else {
    throw new Error(`${label} 格式非法（支持十进制或 0x 十六进制）：${String(raw).slice(0, 48)}`);
  }
  return neg ? -val : val;
}

function randomBigIntBelow(p) {
  const bits = p.toString(2).length;
  const byteLen = Math.ceil(bits / 8);
  const excessBits = byteLen * 8 - bits;
  const topMask = excessBits === 0 ? 0xff : ((1 << (8 - excessBits)) - 1);
  while (true) {
    const buf = randBytes(byteLen);
    buf[0] &= topMask;
    let v = 0n;
    for (let i = 0; i < byteLen; i++) v = (v << 8n) | BigInt(buf[i]);
    if (v < p) return v;
  }
}

/** Horner 法在 GF(p) 上求 f(x) = Σ coeffs[i] * x^i mod p。 */
function primePolyEval(coeffs, x, p) {
  const xm = modP(x, p);
  let acc = 0n;
  for (let i = coeffs.length - 1; i >= 0; i--) {
    acc = modP(acc * xm + coeffs[i], p);
  }
  return acc;
}

/** GF(p) 拉格朗日插值在任意点 xTarget 处求值。points 为 [[x_i, y_i], ...]。 */
function primeLagrangeAt(points, xTarget, p) {
  const m = points.length;
  if (m < 1) throw new Error("GF(p) 插值至少需要 1 个点");
  const xt = modP(xTarget, p);
  let acc = 0n;
  for (let i = 0; i < m; i++) {
    const xi = modP(points[i][0], p);
    const yi = modP(points[i][1], p);
    let num = 1n;
    let den = 1n;
    for (let j = 0; j < m; j++) {
      if (j === i) continue;
      const xj = modP(points[j][0], p);
      num = modP(num * modP(xt - xj, p), p);
      den = modP(den * modP(xi - xj, p), p);
    }
    const inv = modInvP(den, p);
    if (inv === null) {
      throw new Error("GF(p) 拉格朗日插值失败：分母与 p 不互素（存在重复 x 坐标或 p 非素数）");
    }
    acc = modP(acc + modP(yi * modP(num * inv, p), p), p);
  }
  return acc;
}

/** GF(p) 拉格朗日插值求 f(0) mod p。 */
function primeLagrangeAt0(xs, ys, p) {
  if (xs.length !== ys.length || xs.length < 1) throw new Error("xs/ys 长度必须相等且非空");
  const pts = xs.map((x, i) => [x, ys[i]]);
  return primeLagrangeAt(pts, 0n, p);
}

/**
 * GF(p) 拉格朗日插值求完整多项式系数 coeffs[0..m-1]（f(x) = Σ coeffs[d] * x^d mod p）。
 * coeffs[0] 即 f(0) mod p，degree 为实际最高非零次项次数。
 */
function primeLagrangePoly(points, p) {
  const m = points.length;
  if (m < 1) throw new Error("GF(p) 插值至少需要 1 个点");
  const xs = points.map((pt) => modP(pt[0], p));
  const ys = points.map((pt) => modP(pt[1], p));

  // P(x) = Π (x - x_j) mod p，次数 m，长度 m + 1
  const full = new Array(m + 1).fill(0n);
  full[0] = 1n;
  for (let j = 0; j < m; j++) {
    const xj = xs[j];
    for (let d = j + 1; d >= 1; d--) {
      full[d] = modP(full[d - 1] - full[d] * xj, p);
    }
    full[0] = modP(-full[0] * xj, p);
  }

  const coeffs = new Array(m).fill(0n);
  const q = new Array(m).fill(0n);
  for (let i = 0; i < m; i++) {
    const xi = xs[i];
    let den = 1n;
    for (let j = 0; j < m; j++) {
      if (j === i) continue;
      den = modP(den * modP(xi - xs[j], p), p);
    }
    const inv = modInvP(den, p);
    if (inv === null) {
      throw new Error("GF(p) 拉格朗日插值失败：分母与 p 不互素（存在重复 x 坐标或 p 非素数）");
    }
    // 综合除法求 Q_i(x) = P(x) / (x - x_i) mod p
    let rem = full[m];
    q[m - 1] = rem;
    for (let d = m - 2; d >= 0; d--) {
      rem = modP(full[d + 1] + rem * xi, p);
      q[d] = rem;
    }
    const scale = modP(ys[i] * inv, p);
    for (let d = 0; d < m; d++) {
      coeffs[d] = modP(coeffs[d] + scale * q[d], p);
    }
  }

  let degree = 0;
  for (let d = m - 1; d >= 0; d--) {
    if (coeffs[d] !== 0n) { degree = d; break; }
  }
  return { coeffs, secret: coeffs[0], degree };
}

function parsePrimeShareLine(line) {
  let s = line.trim();
  if ((s.startsWith("(") && s.endsWith(")")) || (s.startsWith("[") && s.endsWith("]"))) {
    s = s.slice(1, -1).trim();
  }
  const kvMatch = s.match(/^x\s*=\s*([^\s,:;]+)\s*[,;:\s]+\s*y\s*=\s*([^\s,:;]+)$/i);
  if (kvMatch) {
    return { x: parseBigIntToken(kvMatch[1], "分片 x"), y: parseBigIntToken(kvMatch[2], "分片 y") };
  }
  const sepMatch = s.match(/^([^\s,:;]+)\s*[:,\s]\s*([^\s,:;]+)$/);
  if (!sepMatch) {
    throw new Error(`GF(p) 分片格式错误（支持 x:y、x,y、(x,y)）：${line.slice(0, 48)}`);
  }
  return { x: parseBigIntToken(sepMatch[1], "分片 x"), y: parseBigIntToken(sepMatch[2], "分片 y") };
}

function bigIntToPaddedHex(val, outBytes) {
  let raw = val.toString(16);
  if (raw.length % 2 !== 0) raw = "0" + raw;
  const minBytes = raw.length / 2;
  if (outBytes > 0) {
    const targetChars = outBytes * 2;
    return {
      hex: raw.length < targetChars ? raw.padStart(targetChars, "0") : raw,
      overflow: raw.length > targetChars,
      minBytes,
    };
  }
  return { hex: raw, overflow: false, minBytes };
}

function parseOutBytes(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return 0;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 4096) {
    throw new Error(`outBytes 须为 0..4096 的整数（收到 ${raw}）`);
  }
  return n;
}

/** GF(p) 秘密分割：支持十进制、0x 十六进制或 UTF-8 文本秘密。 */
function shamirPrimeSplit(text, p = {}) {
  const primeRaw = p.prime != null ? String(p.prime).trim() : "";
  if (!primeRaw) throw new Error("GF(p) 模式必须提供素数 prime（十进制或 0x 十六进制）");
  const prime = parseBigIntToken(primeRaw, "素数 p");
  if (prime < 3n) throw new Error("素数 p 必须 ≥ 3");

  let n = parseInt(p.n, 10);
  let k = parseInt(p.k, 10);
  if (!Number.isFinite(n)) n = 5;
  if (!Number.isFinite(k)) k = 3;
  if (k < 2) throw new Error("阈值 k 至少为 2");
  if (n < k) throw new Error(`分片数 n(${n}) 必须 ≥ 阈值 k(${k})`);
  if (n > 1000) throw new Error("GF(p) 分片数 n 最多 1000");
  if (BigInt(n) >= prime) throw new Error(`分片数 n(${n}) 必须严格小于素数 p`);

  const rawText = String(text ?? "").trim();
  if (!rawText) throw new Error("秘密不能为空");
  let secret;
  if (/^0[xX][0-9a-fA-F]+$/.test(rawText) || /^\d+$/.test(rawText)) {
    secret = parseBigIntToken(rawText, "秘密");
  } else {
    const bytes = te(String(text));
    secret = 0n;
    for (const b of bytes) secret = (secret << 8n) | BigInt(b);
  }
  if (secret < 0n || secret >= prime) {
    throw new Error(`秘密整数必须在 [0, p-1] 范围内（秘密位长 ${secret.toString(2).length} bit，p 位长 ${prime.toString(2).length} bit）`);
  }

  const coeffs = [secret];
  for (let i = 1; i < k; i++) coeffs.push(randomBigIntBelow(prime));

  const outBytes = parseOutBytes(p.outBytes);
  const pHex = prime.toString(16);
  const lines = [`# shamir-prime k=${k} n=${n} p=0x${pHex.length % 2 ? "0" + pHex : pHex}`];
  const shares = [];
  for (let x = 1; x <= n; x++) {
    const y = primePolyEval(coeffs, BigInt(x), prime);
    const { hex } = bigIntToPaddedHex(y, outBytes);
    shares.push({ x: BigInt(x), y, yHex: "0x" + hex });
    lines.push(`${x}:0x${hex}`);
  }
  return { prime, k, n, secret, coeffs, shares, text: lines.join("\n") };
}

/** GF(p) 拉格朗日插值还原 + 多点交叉一致性验算。 */
function shamirPrimeCombine(text, p = {}) {
  const shares = [];
  const seenX = new Set();
  let headerK = 0;
  let headerPrime = "";
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) {
      const hm = line.match(/^#\s*shamir(?:-prime)?\b[^\r\n]*\bk=(\d+)/i);
      if (hm) headerK = parseInt(hm[1], 10);
      const pm = line.match(/\bp=(0[xX][0-9a-fA-F]+|\d+)/);
      if (pm) headerPrime = pm[1];
      continue;
    }
    shares.push(parsePrimeShareLine(line));
  }
  if (shares.length < 2) throw new Error("GF(p) 还原至少需要 2 份分片点");

  const primeRaw = (p.prime != null && String(p.prime).trim() !== "") ? String(p.prime).trim() : headerPrime;
  if (!primeRaw) throw new Error("GF(p) 模式必须提供素数 prime（十进制或 0x 十六进制）");
  const prime = parseBigIntToken(primeRaw, "素数 p");
  if (prime < 3n) throw new Error("素数 p 必须 ≥ 3");

  const points = [];
  for (const s of shares) {
    const xm = modP(s.x, prime);
    const ym = modP(s.y, prime);
    if (xm === 0n) throw new Error("分片 x mod p 不能为 0（0 为秘密所在位置）");
    const key = xm.toString();
    if (seenX.has(key)) throw new Error(`分片 x=${s.x.toString()} (mod p) 重复`);
    seenX.add(key);
    points.push([xm, ym]);
  }

  const paramK = parseInt(p.k, 10);
  const declaredK = headerK >= 2 ? headerK : (Number.isFinite(paramK) && paramK >= 2 ? paramK : 0);
  if (headerK >= 2 && points.length < headerK) {
    throw new Error(`shamir(GF(p))：分片不足——头部注明阈值 k=${headerK}，仅提供 ${points.length} 份`);
  }

  const poly = primeLagrangePoly(points, prime);
  const verifiedAll = points.every(([x, y]) => primePolyEval(poly.coeffs, x, prime) === y);

  let extraCheck = null;
  if (declaredK >= 2 && points.length > declaredK) {
    const basePoly = primeLagrangePoly(points.slice(0, declaredK), prime);
    const mismatchedIndices = [];
    for (let i = declaredK; i < points.length; i++) {
      const [xi, yi] = points[i];
      if (primePolyEval(basePoly.coeffs, xi, prime) !== yi) mismatchedIndices.push(i);
    }
    extraCheck = {
      declaredK,
      totalPoints: points.length,
      consistent: poly.degree < declaredK && mismatchedIndices.length === 0,
      actualDegree: poly.degree,
      mismatchedIndices,
      baseSecret: basePoly.secret,
    };
  }

  const outBytes = parseOutBytes(p.outBytes);
  const hexInfo = bigIntToPaddedHex(poly.secret, outBytes);

  // 可选可读 ASCII/UTF-8 视图（纯辅助信息）
  let asciiPreview = "";
  try {
    const bytes = hexToBytes(hexInfo.hex);
    let printable = bytes.length > 0;
    for (const b of bytes) {
      if (b < 0x20 || b > 0x7e) { printable = false; break; }
    }
    if (printable) asciiPreview = td(bytes);
  } catch { /* ignore */ }

  const outLines = [
    `=== Shamir GF(p) 拉格朗日插值还原 ===`,
    `Secret (dec): ${poly.secret.toString()}`,
    `Secret (hex): 0x${hexInfo.hex}`,
    `Hex (bare):   ${hexInfo.hex}`,
  ];
  if (hexInfo.overflow) {
    outLines.push(`⚠ 注意：实际秘密占 ${hexInfo.minBytes} 字节，大于指定 outBytes=${outBytes}，已按完整宽度输出。`);
  }
  if (asciiPreview) {
    outLines.push(`ASCII 预览:   ${asciiPreview}`);
  }
  outLines.push(
    `素数 p (${prime.toString(2).length} bit): ${prime.toString()}`,
    `点数: ${points.length} | 插值多项式次数: ${poly.degree} | 点回代验算: ${verifiedAll ? `PASS (${points.length}/${points.length})` : "FAIL"}`,
  );
  if (extraCheck) {
    if (extraCheck.consistent) {
      outLines.push(`多余点交叉校验 (k=${extraCheck.declaredK}, 共 ${extraCheck.totalPoints} 点): PASS（全部点严格共处于同一 <${extraCheck.declaredK} 次多项式）`);
    } else {
      outLines.push(
        `多余点交叉校验 (k=${extraCheck.declaredK}, 共 ${extraCheck.totalPoints} 点): MISMATCH（全点插值次数=${extraCheck.actualDegree} ≥ k=${extraCheck.declaredK}，` +
        `前 ${extraCheck.declaredK} 点插值在索引 [${extraCheck.mismatchedIndices.join(", ")}] 处不一致；若真实阈值即为 ${extraCheck.totalPoints}，上方 Secret 有效，否则存在损坏分片）`,
      );
    }
  }

  return {
    prime,
    points,
    coeffs: poly.coeffs,
    degree: poly.degree,
    secret: poly.secret,
    secretDec: poly.secret.toString(),
    secretHex: hexInfo.hex,
    secretHexPrefixed: "0x" + hexInfo.hex,
    verifiedAll,
    extraCheck,
    text: outLines.join("\n"),
  };
}

// ============================================================
// split（encode 方向）：秘密 → n 份分片，阈值 k
// ============================================================
function shamirSplit(text, p = {}) {
  if (p && p.field === "prime") {
    return shamirPrimeSplit(text, p).text;
  }
  const secret = te(text);
  if (secret.length === 0) throw new Error("秘密不能为空");
  let n = parseInt(p.n, 10);
  let k = parseInt(p.k, 10);
  if (!Number.isFinite(n)) n = 5;
  if (!Number.isFinite(k)) k = 3;
  if (k < 2) throw new Error("阈值 k 至少为 2");
  if (n < k) throw new Error(`分片数 n(${n}) 必须 ≥ 阈值 k(${k})`);
  if (n > 255) throw new Error("分片数 n 最多 255（GF(256) 上 x 取 1..255）");

  // 为每个 x（1..n）累积各字节值
  const shareBytes = [];
  for (let i = 0; i < n; i++) shareBytes.push(new Uint8Array(secret.length));

  // 逐字节构造多项式并在 x=1..n 求值
  const rnd = new Uint8Array(k - 1);
  for (let bi = 0; bi < secret.length; bi++) {
    const coeffs = new Uint8Array(k);
    coeffs[0] = secret[bi]; // 常数项 = 秘密字节
    rnd.set(randBytes(rnd.length)); // 随机高次系数（信息论安全）
    for (let c = 1; c < k; c++) coeffs[c] = rnd[c - 1];
    for (let x = 1; x <= n; x++) {
      shareBytes[x - 1][bi] = gfPolyEval(coeffs, x);
    }
  }

  const lines = [`# shamir k=${k} n=${n}（任取 ${k} 份分片可还原，少于 ${k} 份无法还原）`];
  for (let x = 1; x <= n; x++) {
    lines.push(`${byteHex(x)}:${bytesToHex(shareBytes[x - 1])}`);
  }
  return lines.join("\n");
}

// ============================================================
// combine（decode 方向）：≥k 份分片 → 还原秘密
// ============================================================
function shamirCombine(text, p = {}) {
  if (p && p.field === "prime") {
    return shamirPrimeCombine(text, p).text;
  }
  const shares = [];
  const seenX = new Set();
  let headerK = 0; // 头部注释声明的阈值 k（# shamir k=<k> n=<n>）
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) {
      const hm = line.match(/^#\s*shamir\s+k=(\d+)/);
      if (hm) headerK = parseInt(hm[1], 10);
      continue;
    }
    const m = line.match(/^([0-9a-fA-F]{1,2})\s*[:\-]\s*([0-9a-fA-F\s]+)$/);
    if (!m) throw new Error(`分片格式错误（应为 "x:hex"）：${line.slice(0, 40)}`);
    const x = parseInt(m[1], 16);
    if (x === 0) throw new Error("分片 x 不能为 0（0 是秘密位置，不可作为分片坐标）");
    if (seenX.has(x)) throw new Error(`分片 x=${byteHex(x)} 重复`);
    seenX.add(x);
    shares.push({ x, y: hexToBytes(m[2]) });
  }
  if (shares.length < 2) throw new Error("至少需要 2 份分片");
  if (headerK >= 2 && shares.length < headerK) {
    throw new Error(`shamir：分片不足——头部注明阈值 k=${headerK}，仅提供 ${shares.length} 份，少于 k 份无法还原秘密（强行插值只会得到错误结果）`);
  }
  const len = shares[0].y.length;
  for (const s of shares) {
    if (s.y.length !== len) throw new Error("各分片长度不一致（可能混入了不同秘密的分片）");
  }

  const xs = shares.map((s) => s.x);
  const secret = new Uint8Array(len);
  const ys = new Uint8Array(shares.length);
  for (let bi = 0; bi < len; bi++) {
    for (let i = 0; i < shares.length; i++) ys[i] = shares[i].y[bi];
    secret[bi] = gfLagrangeAt0(xs, ys);
  }
  return td(secret);
}

register({
  id: "shamir",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: {"encode":"split","decode":"recover"},
  tags: ["domain:cryptography","purpose:secret-sharing"],

  cat: "modern",
  name: "Shamir 秘密共享",
  desc: "Shamir's Secret Sharing：默认 GF(2^8) 逐字节域（每行 x:hex），另支持 GF(p) 自定义大素数域精确 BigInt 拉格朗日插值与多点交叉验算（每行 x:y / x,y / (x,y)，支持十进制与 0x 十六进制）。",
  params: [
    { key: "n", type: "number", label: "分片总数 n", default: 5, placeholder: "生成的分片份数（GF(256) 2..255）" },
    { key: "k", type: "number", label: "阈值 k", default: 3, placeholder: "还原所需最少份数（≥2 且 ≤n）" },
    {
      key: "field", type: "select", label: "有限域", default: "gf256",
      options: [
        { value: "gf256", label: "GF(2^8) 字节域（默认）" },
        { value: "prime", label: "GF(p) 自定义大素数域" },
      ],
    },
    { key: "prime", type: "text", label: "素数 p（GF(p) 模式）", default: "", placeholder: "十进制或 0x 十六进制大素数" },
    { key: "outBytes", type: "text", label: "输出字节宽度（GF(p) 可选）", default: "", placeholder: "如 32 输出 64 位 hex，留空自动最小字节" },
  ],
  encode: shamirSplit,
  decode: shamirCombine,
});

export {
  shamirSplit, shamirCombine, gfMul, gfDiv, gfPolyEval, gfLagrangeAt0,
  shamirPrimeSplit, shamirPrimeCombine, primePolyEval, primeLagrangeAt, primeLagrangeAt0, primeLagrangePoly,
};
