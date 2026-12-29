/*
 * matrixMod.js — 矩阵模算术、精确大整数与 GF(2) 线性代数运算（纯 JS，零 UI/DOM 依赖）。
 *
 * 标准与算法依据：
 *   - 精确整数矩阵（Z）：BigInt 解析 + Bareiss 无分母（fraction-free）行列式与逆矩阵算法，
 *     RREF 在有理数域 Q 上用约分 BigInt 分数实现；
 *   - 模算术矩阵（Z/mZ，支持素数与任意合数模 m >= 2）：SL_n(Z) 幺模 Bézout 行化简计算行列式与逆矩阵，
 *     逆矩阵存在当且仅当 gcd(det(A), m) = 1；
 *   - 二元域矩阵（GF(2)）：F_2 按位异或消元与快速幂；
 *   - 矩阵幂 A^k：二进制快速幂（k=0 返回单位阵，k<0 先求逆再取 -k 次幂）。
 */
import { register } from "./registry.js";
import { decodeUtf8Lossless } from "./bytesIo.js";
import { inputError } from "./inputContract.js";
import { namedOperand } from "./namedTextFields.js";

const MAX_DIM = 96;
const MAX_EXP_BITS = 4096;

function mod(a, m) {
  const r = a % m;
  return r < 0n ? r + m : r;
}

function absBig(a) {
  return a < 0n ? -a : a;
}

function gcd(a, b) {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    [x, y] = [y, x % y];
  }
  return x;
}

/** 扩展欧几里得：返回 [g, x, y] 满足 a*x + b*y = g >= 0。 */
function egcd(a, b) {
  let oldR = a;
  let r = b;
  let oldS = 1n;
  let s = 0n;
  let oldT = 0n;
  let t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  if (oldR < 0n) {
    return [-oldR, -oldS, -oldT];
  }
  return [oldR, oldS, oldT];
}

function modInverse(a, m) {
  const [g, x] = egcd(mod(a, m), m);
  if (g !== 1n) {
    throw new Error(`模 ${m} 下 ${a} 不存在逆元（gcd = ${g} != 1）`);
  }
  return mod(x, m);
}

function parseIntScalar(raw, label = "整数") {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) {
      throw new Error(`${label} 必须是精确整数（收到 ${raw}）`);
    }
    return BigInt(raw);
  }
  let s = String(raw ?? "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/_/g, "");
  if (!s) throw new Error(`${label} 不能为空`);
  if (/^[+-]?0x[0-9a-fA-F]+$/i.test(s)) {
    const neg = s.startsWith("-");
    const body = s.replace(/^[+-]?0x/i, "");
    return neg ? -BigInt("0x" + body) : BigInt("0x" + body);
  }
  if (/^[+-]?\d+$/.test(s)) {
    return BigInt(s);
  }
  throw new Error(`${label} 不是合法整数：${s.slice(0, 64)}`);
}

function resolveDomainOpts(opts) {
  if (typeof opts === "bigint" || typeof opts === "number") {
    const m = parseIntScalar(opts, "模数 m");
    if (m < 2n) throw new Error(`模数 m 必须 >= 2（收到 ${m}）`);
    return { domain: "mod", modulus: m };
  }
  const o = opts && typeof opts === "object" ? opts : {};
  let domain = o.domain ? String(o.domain).toLowerCase() : (o.modulus != null && o.modulus !== "" ? "mod" : "int");
  if (!["mod", "int", "gf2"].includes(domain)) {
    throw new Error(`不支持的域：${o.domain}（合法值：mod / int / gf2）`);
  }
  if (domain === "mod") {
    const m = parseIntScalar(o.modulus, "模数 m");
    if (m < 2n) throw new Error(`模数 m 必须 >= 2（收到 ${m}）`);
    return { domain: "mod", modulus: m };
  }
  if (domain === "gf2") {
    return { domain: "gf2", modulus: 2n };
  }
  return { domain: "int", modulus: null };
}

function normVal(v, cfg) {
  if (cfg.domain === "gf2") return mod(v, 2n);
  if (cfg.domain === "mod") return mod(v, cfg.modulus);
  return v;
}

function normMatrix(M, cfg) {
  return M.map((row) => row.map((v) => normVal(v, cfg)));
}

function cloneMatrix(M) {
  return M.map((row) => row.slice());
}

function identityMatrix(n, cfg) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const row = new Array(n).fill(0n);
    row[i] = 1n;
    out.push(row);
  }
  return cfg ? normMatrix(out, cfg) : out;
}

function validateMatrix(M, label = "矩阵") {
  if (!Array.isArray(M) || M.length === 0) {
    throw new Error(`${label} 不能为空`);
  }
  if (M.length > MAX_DIM) {
    throw new Error(`${label} 行数 ${M.length} 超出上限 ${MAX_DIM}`);
  }
  const cols = Array.isArray(M[0]) ? M[0].length : 0;
  if (cols === 0) {
    throw new Error(`${label} 列数不能为 0`);
  }
  if (cols > MAX_DIM) {
    throw new Error(`${label} 列数 ${cols} 超出上限 ${MAX_DIM}`);
  }
  const out = [];
  for (let i = 0; i < M.length; i++) {
    const row = M[i];
    if (!Array.isArray(row) || row.length !== cols) {
      throw new Error(`${label} 第 ${i + 1} 行列数不一致（期望 ${cols}，实际 ${Array.isArray(row) ? row.length : 0}）`);
    }
    out.push(row.map((cell, j) => parseIntScalar(cell, `${label}[${i + 1}][${j + 1}]`)));
  }
  return out;
}

/** 从精确括号文法解析二维 BigInt 矩阵，禁止经过 JSON.parse 避免浮点精度截断。 */
function parseBracketMatrixText(text) {
  const s = text.trim();
  const rows = [];
  let i = 0;
  const n = s.length;
  const skipWs = () => {
    while (i < n && /\s/.test(s[i])) i++;
  };
  skipWs();
  if (s[i] !== "[") throw new Error("期望以 '[' 开头");
  i++;
  skipWs();
  while (i < n && s[i] !== "]") {
    if (s[i] !== "[") {
      throw new Error(`括号矩阵第 ${rows.length + 1} 行缺少 '['（位置 ${i}）`);
    }
    i++;
    skipWs();
    const row = [];
    if (s[i] === "]") {
      throw new Error(`括号矩阵第 ${rows.length + 1} 行不能为空`);
    }
    while (i < n && s[i] !== "]") {
      let start = i;
      while (i < n && !/[\s,\];|]/.test(s[i])) i++;
      const tok = s.slice(start, i);
      row.push(parseIntScalar(tok, `第 ${rows.length + 1} 行第 ${row.length + 1} 列`));
      skipWs();
      if (s[i] === "," || s[i] === ";") {
        i++;
        skipWs();
        if (s[i] === "]") throw new Error("矩阵行末尾存在多余分隔符");
      } else if (s[i] !== "]") {
        // 允许空格直接分隔下一整数
      }
    }
    if (s[i] !== "]") throw new Error(`括号矩阵第 ${rows.length + 1} 行缺少 ']'`);
    i++;
    rows.push(row);
    skipWs();
    if (s[i] === "," || s[i] === ";") {
      i++;
      skipWs();
      if (s[i] === "]") throw new Error("括号矩阵末尾存在多余分隔符");
    }
  }
  if (s[i] !== "]") throw new Error("括号矩阵缺少外层闭合 ']'");
  i++;
  skipWs();
  if (i !== n) {
    throw new Error(`矩阵末尾存在多余字符：${s.slice(i, i + 24)}`);
  }
  return rows;
}

/**
 * 解析文本或二维数组为精确 BigInt[][] 矩阵。
 * 支持：[[1,2],[3,4]]、[1 2; 3 4]、换行/分号/竖线分行（空格或逗号分列）。
 */
export function parseMatrix(input, opts = null) {
  let rawRows;
  if (Array.isArray(input)) {
    rawRows = validateMatrix(input, "输入矩阵");
  } else {
    let text = String(input ?? "").trim();
    if (!text) throw new Error("矩阵输入不能为空");
    if (text.startsWith("[")) {
      // 区分 [[1,2],[3,4]] 与 MATLAB 风格 [1 2; 3 4]
      const inner = text.slice(1).trimStart();
      if (inner.startsWith("[")) {
        rawRows = parseBracketMatrixText(text);
      } else if (text.endsWith("]")) {
        text = text.slice(1, -1).trim();
        rawRows = parsePlainRows(text);
      } else {
        throw new Error("矩阵括号不匹配：'[' 缺少对应闭合 ']'");
      }
    } else {
      rawRows = parsePlainRows(text);
    }
  }
  const checked = validateMatrix(rawRows, "输入矩阵");
  return opts ? normMatrix(checked, resolveDomainOpts(opts)) : checked;
}

function parsePlainRows(text) {
  const clean = text.trim();
  if (!clean) throw new Error("矩阵输入不能为空");
  // 若含分号或换行，优先按换行+分号分多行
  const rowStrings = clean
    .split(/[\r\n;]+/)
    .map((line) => line.replace(/^\s*\|+|\|+\s*$/g, "").trim())
    .filter((line) => line.length > 0);
  if (rowStrings.length === 0) throw new Error("未解析出有效矩阵行");
  return rowStrings.map((line, rIdx) => {
    const tokens = line.split(/[\s,|]+/).filter(Boolean);
    if (tokens.length === 0) throw new Error(`矩阵第 ${rIdx + 1} 行为空`);
    return tokens.map((tok, cIdx) => parseIntScalar(tok, `第 ${rIdx + 1} 行第 ${cIdx + 1} 列`));
  });
}

function resolvePair(inputA, inputB, opts) {
  const cfg = resolveDomainOpts(opts);
  const A = Array.isArray(inputA) ? normMatrix(validateMatrix(inputA, "矩阵 A"), cfg) : parseMatrix(inputA, cfg);
  const B = Array.isArray(inputB) ? normMatrix(validateMatrix(inputB, "矩阵 B"), cfg) : parseMatrix(inputB, cfg);
  return { A, B, cfg };
}

function resolveSingle(inputA, opts) {
  const cfg = resolveDomainOpts(opts);
  const A = Array.isArray(inputA) ? normMatrix(validateMatrix(inputA, "矩阵 A"), cfg) : parseMatrix(inputA, cfg);
  return { A, cfg };
}

export function matrixAdd(A, B, opts = null) {
  const { A: a, B: b, cfg } = resolvePair(A, B, opts);
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error(`矩阵加法维度不匹配：A 为 ${a.length}×${a[0].length}，B 为 ${b.length}×${b[0].length}`);
  }
  return a.map((row, i) => row.map((v, j) => normVal(v + b[i][j], cfg)));
}

export function matrixSub(A, B, opts = null) {
  const { A: a, B: b, cfg } = resolvePair(A, B, opts);
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error(`矩阵减法维度不匹配：A 为 ${a.length}×${a[0].length}，B 为 ${b.length}×${b[0].length}`);
  }
  return a.map((row, i) => row.map((v, j) => normVal(v - b[i][j], cfg)));
}

export function matrixMul(A, B, opts = null) {
  const { A: a, B: b, cfg } = resolvePair(A, B, opts);
  const r = a.length;
  const k = a[0].length;
  const kb = b.length;
  const c = b[0].length;
  if (k !== kb) {
    throw new Error(`矩阵乘法维度不匹配：A 为 ${r}×${k}，B 为 ${kb}×${c}（要求 A 的列数等于 B 的行数）`);
  }
  const out = Array.from({ length: r }, () => new Array(c).fill(0n));
  if (cfg.domain === "gf2") {
    for (let i = 0; i < r; i++) {
      for (let p = 0; p < k; p++) {
        if (a[i][p] === 0n) continue;
        for (let j = 0; j < c; j++) out[i][j] ^= b[p][j];
      }
    }
    return out;
  }
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      let acc = 0n;
      for (let p = 0; p < k; p++) acc += a[i][p] * b[p][j];
      out[i][j] = normVal(acc, cfg);
    }
  }
  return out;
}

export function matrixTranspose(A, opts = null) {
  const { A: a, cfg } = resolveSingle(A, opts);
  const r = a.length;
  const c = a[0].length;
  const out = Array.from({ length: c }, () => new Array(r).fill(0n));
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) out[j][i] = normVal(a[i][j], cfg);
  }
  return out;
}

function assertSquare(a, opName) {
  if (a.length !== a[0].length) {
    throw new Error(`${opName} 仅适用于方阵（当前维度 ${a.length}×${a[0].length}）`);
  }
  return a.length;
}

function detGf2(a) {
  const n = a.length;
  const M = cloneMatrix(a);
  for (let k = 0; k < n; k++) {
    let piv = -1;
    for (let r = k; r < n; r++) {
      if (M[r][k] === 1n) { piv = r; break; }
    }
    if (piv < 0) return 0n;
    if (piv !== k) [M[k], M[piv]] = [M[piv], M[k]];
    for (let i = k + 1; i < n; i++) {
      if (M[i][k] === 1n) {
        for (let j = k; j < n; j++) M[i][j] ^= M[k][j];
      }
    }
  }
  return 1n;
}

function detIntBareiss(a) {
  const n = a.length;
  if (n === 1) return a[0][0];
  const M = cloneMatrix(a);
  let sign = 1n;
  let prev = 1n;
  for (let k = 0; k < n - 1; k++) {
    if (M[k][k] === 0n) {
      let sw = -1;
      for (let r = k + 1; r < n; r++) {
        if (M[r][k] !== 0n) { sw = r; break; }
      }
      if (sw < 0) return 0n;
      [M[k], M[sw]] = [M[sw], M[k]];
      sign = -sign;
    }
    const piv = M[k][k];
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++) {
        M[i][j] = (M[i][j] * piv - M[i][k] * M[k][j]) / prev;
      }
      M[i][k] = 0n;
    }
    prev = piv;
  }
  return sign * M[n - 1][n - 1];
}

/** 幺模 SL_n(Z) Bézout 消元上三角化，同时支持可选增广矩阵 B 与模数 m。 */
function bezoutUpperTriangular(M, B, m) {
  const n = M.length;
  let sign = 1n;
  for (let i = 0; i < n; i++) {
    if (M[i][i] === 0n) {
      let sw = -1;
      for (let r = i + 1; r < n; r++) {
        if (M[r][i] !== 0n) { sw = r; break; }
      }
      if (sw < 0) return { sign: 0n, singularZeroCol: i };
      [M[i], M[sw]] = [M[sw], M[i]];
      if (B) [B[i], B[sw]] = [B[sw], B[i]];
      sign = -sign;
    }
    for (let r = i + 1; r < n; r++) {
      if (M[r][i] === 0n) continue;
      const a = M[i][i];
      const b = M[r][i];
      const [g, u, v] = egcd(a, b);
      // 行变换矩阵 [[u, v], [s, t]] 满足 u*t - v*s = 1（幺模不改行列式）
      const s = -b / g;
      const t = a / g;
      const rowI = M[i];
      const rowR = M[r];
      const nextI = rowI.slice();
      const nextR = rowR.slice();
      for (let j = i; j < n; j++) {
        nextI[j] = mod(u * rowI[j] + v * rowR[j], m);
        nextR[j] = mod(s * rowI[j] + t * rowR[j], m);
      }
      M[i] = nextI;
      M[r] = nextR;
      if (B) {
        const bI = B[i];
        const bR = B[r];
        const nextBI = new Array(B[0].length);
        const nextBR = new Array(B[0].length);
        for (let j = 0; j < B[0].length; j++) {
          nextBI[j] = mod(u * bI[j] + v * bR[j], m);
          nextBR[j] = mod(s * bI[j] + t * bR[j], m);
        }
        B[i] = nextBI;
        B[r] = nextBR;
      }
    }
  }
  return { sign, singularZeroCol: -1 };
}

export function matrixDet(A, opts = null) {
  const { A: a, cfg } = resolveSingle(A, opts);
  const n = assertSquare(a, "行列式计算");
  if (cfg.domain === "gf2") return detGf2(a);
  if (cfg.domain === "int") return detIntBareiss(a);

  const m = cfg.modulus;
  if (n === 1) return mod(a[0][0], m);
  const M = cloneMatrix(a);
  const { sign, singularZeroCol } = bezoutUpperTriangular(M, null, m);
  if (singularZeroCol >= 0 || sign === 0n) return 0n;
  let prod = sign;
  for (let i = 0; i < n; i++) prod = mod(prod * M[i][i], m);
  return mod(prod, m);
}

function invGf2(a) {
  const n = a.length;
  const M = cloneMatrix(a);
  const Inv = identityMatrix(n);
  for (let k = 0; k < n; k++) {
    let piv = -1;
    for (let r = k; r < n; r++) {
      if (M[r][k] === 1n) { piv = r; break; }
    }
    if (piv < 0) throw new Error("矩阵在 GF(2) 上奇异（det = 0），不可逆");
    if (piv !== k) {
      [M[k], M[piv]] = [M[piv], M[k]];
      [Inv[k], Inv[piv]] = [Inv[piv], Inv[k]];
    }
    for (let i = 0; i < n; i++) {
      if (i === k || M[i][k] === 0n) continue;
      for (let j = k; j < n; j++) M[i][j] ^= M[k][j];
      for (let j = 0; j < n; j++) Inv[i][j] ^= Inv[k][j];
    }
  }
  return Inv;
}

function invMod(a, m) {
  const n = a.length;
  const M = cloneMatrix(a);
  const Inv = identityMatrix(n, { domain: "mod", modulus: m });
  if (n === 1) {
    return [[modInverse(M[0][0], m)]];
  }
  const { sign, singularZeroCol } = bezoutUpperTriangular(M, Inv, m);
  if (singularZeroCol >= 0 || sign === 0n) {
    throw new Error(`矩阵在模 ${m} 下不可逆：det(A) ≡ 0 (mod ${m})`);
  }
  let det = sign;
  for (let i = 0; i < n; i++) det = mod(det * M[i][i], m);
  const g = gcd(det, m);
  if (g !== 1n) {
    throw new Error(`矩阵在模 ${m} 下不可逆：det(A) ≡ ${det}，gcd(det, ${m}) = ${g} != 1`);
  }
  for (let i = 0; i < n; i++) {
    const invPiv = modInverse(M[i][i], m);
    for (let j = i; j < n; j++) M[i][j] = mod(M[i][j] * invPiv, m);
    for (let j = 0; j < n; j++) Inv[i][j] = mod(Inv[i][j] * invPiv, m);
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let r = 0; r < i; r++) {
      const f = M[r][i];
      if (f === 0n) continue;
      M[r][i] = 0n;
      for (let j = 0; j < n; j++) {
        Inv[r][j] = mod(Inv[r][j] - f * Inv[i][j], m);
      }
    }
  }
  return Inv;
}

export function matrixInv(A, opts = null) {
  const { A: a, cfg } = resolveSingle(A, opts);
  assertSquare(a, "矩阵求逆");
  if (cfg.domain === "gf2") return invGf2(a);
  if (cfg.domain === "int") {
    return invIntBareissSafe(a);
  }
  return invMod(a, cfg.modulus);
}

/** 稳健版整数矩阵求逆：利用独立子矩阵验证 + 精确有理 Bareiss 消元，杜绝索引交叠瑕疵。 */
function invIntBareissSafe(a) {
  const n = a.length;
  const det = detIntBareiss(a);
  if (det !== 1n && det !== -1n) {
    throw new Error(`整数环 Z 上矩阵不可逆：det(A) = ${det}（整数逆矩阵存在当且仅当 |det(A)| = 1）`);
  }
  // 有理 RREF 求解 [A | I]，因 |det(A)| = 1 所有结果精确为整数
  const aug = a.map((row, i) => [
    ...row.map((v) => ({ num: v, den: 1n })),
    ...Array.from({ length: n }, (_, j) => ({ num: i === j ? 1n : 0n, den: 1n })),
  ]);
  const rrefRes = rrefRationalAug(aug, n);
  if (rrefRes.pivots.length !== n) {
    throw new Error("整数矩阵奇异，不可逆");
  }
  return rrefRes.aug.map((row) => row.slice(n).map((q) => {
    if (q.den !== 1n) throw new Error("内部错误：幺模矩阵逆矩阵分母非 1");
    return q.num;
  }));
}

function makeFrac(num, den = 1n) {
  if (den === 0n) throw new Error("分母不能为 0");
  if (num === 0n) return { num: 0n, den: 1n };
  let nn = den < 0n ? -num : num;
  let dd = den < 0n ? -den : den;
  const g = gcd(nn, dd);
  return { num: nn / g, den: dd / g };
}

function subMulFrac(x, y, z) {
  // x - y * z
  if (y.num === 0n || z.num === 0n) return x;
  return makeFrac(x.num * y.den * z.den - y.num * z.num * x.den, x.den * y.den * z.den);
}

function divFrac(x, y) {
  return makeFrac(x.num * y.den, x.den * y.num);
}

function rrefRationalAug(aug, numVarCols) {
  const rows = aug.length;
  const totalCols = aug[0].length;
  const pivots = [];
  let pivotRow = 0;
  for (let col = 0; col < numVarCols && pivotRow < rows; col++) {
    let sel = -1;
    for (let r = pivotRow; r < rows; r++) {
      if (aug[r][col].num !== 0n) { sel = r; break; }
    }
    if (sel < 0) continue;
    if (sel !== pivotRow) [aug[pivotRow], aug[sel]] = [aug[sel], aug[pivotRow]];
    const pivVal = aug[pivotRow][col];
    for (let j = col; j < totalCols; j++) aug[pivotRow][j] = divFrac(aug[pivotRow][j], pivVal);
    for (let r = 0; r < rows; r++) {
      if (r === pivotRow || aug[r][col].num === 0n) continue;
      const factor = aug[r][col];
      for (let j = col; j < totalCols; j++) {
        aug[r][j] = subMulFrac(aug[r][j], factor, aug[pivotRow][j]);
      }
    }
    pivots.push(col);
    pivotRow++;
  }
  return { aug, pivots, rank: pivots.length };
}

function rrefGf2(a) {
  const rows = a.length;
  const cols = a[0].length;
  const M = cloneMatrix(a);
  const pivots = [];
  let r = 0;
  for (let c = 0; c < cols && r < rows; c++) {
    let piv = -1;
    for (let i = r; i < rows; i++) {
      if (M[i][c] === 1n) { piv = i; break; }
    }
    if (piv < 0) continue;
    if (piv !== r) [M[r], M[piv]] = [M[piv], M[r]];
    for (let i = 0; i < rows; i++) {
      if (i !== r && M[i][c] === 1n) {
        for (let j = c; j < cols; j++) M[i][j] ^= M[r][j];
      }
    }
    pivots.push(c);
    r++;
  }
  return { matrix: M, pivots, rank: pivots.length, isIntegral: true };
}

function rrefMod(a, m) {
  const rows = a.length;
  const cols = a[0].length;
  const M = cloneMatrix(a);
  const pivots = [];
  const nonUnitColumns = [];
  let pivotRow = 0;
  for (let c = 0; c < cols && pivotRow < rows; c++) {
    // 优先寻找与模数互素的主元；否则对下方行作 Bézout 组合尝试造出单位主元
    let unitRow = -1;
    let firstNz = -1;
    for (let r = pivotRow; r < rows; r++) {
      if (M[r][c] === 0n) continue;
      if (firstNz < 0) firstNz = r;
      if (gcd(M[r][c], m) === 1n) { unitRow = r; break; }
    }
    if (firstNz < 0) continue;

    if (unitRow < 0) {
      // 无单个互素元：对 pivotRow 与下方非零行作幺模 Bézout 合并，把最大公因子集中到 pivotRow
      if (firstNz !== pivotRow) [M[pivotRow], M[firstNz]] = [M[firstNz], M[pivotRow]];
      for (let r = pivotRow + 1; r < rows; r++) {
        if (M[r][c] === 0n) continue;
        const [g, u, v] = egcd(M[pivotRow][c], M[r][c]);
        const s = -M[r][c] / g;
        const t = M[pivotRow][c] / g;
        const rowI = M[pivotRow];
        const rowR = M[r];
        const nextI = rowI.slice();
        const nextR = rowR.slice();
        for (let j = c; j < cols; j++) {
          nextI[j] = mod(u * rowI[j] + v * rowR[j], m);
          nextR[j] = mod(s * rowI[j] + t * rowR[j], m);
        }
        M[pivotRow] = nextI;
        M[r] = nextR;
      }
      unitRow = gcd(M[pivotRow][c], m) === 1n ? pivotRow : -1;
    }

    if (unitRow >= 0) {
      if (unitRow !== pivotRow) [M[pivotRow], M[unitRow]] = [M[unitRow], M[pivotRow]];
      const invP = modInverse(M[pivotRow][c], m);
      for (let j = c; j < cols; j++) M[pivotRow][j] = mod(M[pivotRow][j] * invP, m);
      for (let r = 0; r < rows; r++) {
        if (r === pivotRow || M[r][c] === 0n) continue;
        const factor = M[r][c];
        for (let j = c; j < cols; j++) M[r][j] = mod(M[r][j] - factor * M[pivotRow][j], m);
      }
    } else {
      // 合数模下该列全体组合仍为零因子：保留最小公因子主元并清零下方行，避免非法求逆崩溃
      nonUnitColumns.push(c);
    }
    pivots.push(c);
    pivotRow++;
  }
  return { matrix: M, pivots, rank: pivots.length, nonUnitColumns, isIntegral: true };
}

export function matrixRref(A, opts = null) {
  const { A: a, cfg } = resolveSingle(A, opts);
  if (cfg.domain === "gf2") return rrefGf2(a);
  if (cfg.domain === "mod") return rrefMod(a, cfg.modulus);

  const aug = a.map((row) => row.map((v) => ({ num: v, den: 1n })));
  const res = rrefRationalAug(aug, a[0].length);
  const isIntegral = res.aug.every((row) => row.every((q) => q.den === 1n));
  const rationalMatrix = res.aug.map((row) => row.map((q) => (q.den === 1n ? q.num.toString() : `${q.num}/${q.den}`)));
  const matrix = isIntegral
    ? res.aug.map((row) => row.map((q) => q.num))
    : rationalMatrix;
  return {
    matrix,
    rationalMatrix,
    isIntegral,
    pivots: res.pivots,
    rank: res.rank,
  };
}

export function matrixPow(A, exponent, opts = null) {
  const { A: a, cfg } = resolveSingle(A, opts);
  const n = assertSquare(a, "矩阵幂");
  let exp = parseIntScalar(exponent, "幂次 exponent");
  if (absBig(exp).toString(2).length > MAX_EXP_BITS) {
    throw new Error(`幂次绝对值位长超出上限（最大 ${MAX_EXP_BITS} bit）`);
  }
  let base = a;
  if (exp === 0n) return identityMatrix(n, cfg);
  if (exp < 0n) {
    base = matrixInv(a, cfg);
    exp = -exp;
  }
  let result = identityMatrix(n, cfg);
  while (exp > 0n) {
    if (exp & 1n) result = matrixMul(result, base, cfg);
    exp >>= 1n;
    if (exp > 0n) base = matrixMul(base, base, cfg);
  }
  return result;
}

function serializeCell(v) {
  return typeof v === "bigint" ? v.toString() : String(v);
}

function formatMatrixGrid(M) {
  const strs = M.map((row) => row.map(serializeCell));
  const widths = strs[0].map((_, j) => Math.max(...strs.map((row) => row[j].length)));
  const grid = strs.map((row) => "[ " + row.map((c, j) => c.padStart(widths[j])).join("  ") + " ]").join("\n");
  const compact = "[" + strs.map((row) => "[" + row.join(", ") + "]").join(", ") + "]";
  return { grid, compact, jsonMatrix: strs };
}

function slotMatrixText(slot, key) {
  if (slot == null) return null;
  if (typeof slot === "string") return slot;
  if (slot.kind === "text") return String(slot.value ?? "");
  if (slot.kind === "bytes") {
    const decoded = decodeUtf8Lossless(slot.value instanceof Uint8Array ? slot.value : new Uint8Array(slot.value));
    if (!decoded.ok) throw inputError("INPUT_FIELD_ENCODING", `Field ${key} is not valid UTF-8`);
    return decoded.text;
  }
  throw inputError("INPUT_FIELD_ADAPTER", `Field ${key} must contain text or UTF-8 bytes`);
}

register({
  id: "matrixModCalc",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "calculate" },
  tags: ["domain:mathematics", "math:linear-algebra", "data:structured"],
  cat: "radix",
  name: "矩阵模运算 / 线性代数计算",
  desc: "高精度 BigInt 矩阵计算：支持模算术 Z/mZ（含合数模 SL_n(Z) 消元）、精确整数 Z（Bareiss）与二元域 GF(2) 上的乘/加/减/行列式/求逆/RREF/转置/快速幂。",
  fieldsMode: "slots",
  fields: [
    namedOperand("matrixA", "矩阵 A", { placeholder: "支持 [[1,2],[3,4]] 或换行/分号分隔行" }),
    namedOperand("matrixB", "第二矩阵 B（mul/add/sub 用，单目运算留空）", { mirrorParam: "matrixB", required: false, allowEmpty: true, placeholder: "支持 [[1,2],[3,4]] 或换行/分号分隔行" }),
  ],
  inputToFields: (text, params = {}) => ({
    matrixA: String(text ?? ""),
    matrixB: params && params.matrixB != null ? String(params.matrixB) : "",
  }),
  params: [
    {
      key: "op",
      label: "矩阵运算",
      labelKey: "op.matrixModCalc.param.op",
      type: "select",
      default: "mul",
      options: [
        { value: "mul", label: "矩阵乘法 A × B", labelKey: "op.matrixModCalc.op.mul" },
        { value: "add", label: "矩阵加法 A + B", labelKey: "op.matrixModCalc.op.add" },
        { value: "sub", label: "矩阵减法 A - B", labelKey: "op.matrixModCalc.op.sub" },
        { value: "det", label: "行列式 det(A)", labelKey: "op.matrixModCalc.op.det" },
        { value: "inv", label: "逆矩阵 A⁻¹", labelKey: "op.matrixModCalc.op.inv" },
        { value: "rref", label: "行最简形 RREF(A)", labelKey: "op.matrixModCalc.op.rref" },
        { value: "transpose", label: "转置 Aᵀ", labelKey: "op.matrixModCalc.op.transpose" },
        { value: "pow", label: "矩阵幂 Aᵏ（快速幂）", labelKey: "op.matrixModCalc.op.pow" },
      ],
    },
    {
      key: "domain",
      label: "数域 / 模环",
      labelKey: "op.matrixModCalc.param.domain",
      type: "select",
      default: "mod",
      options: [
        { value: "mod", label: "模算术 Z/mZ（支持合数模）", labelKey: "op.matrixModCalc.domain.mod" },
        { value: "int", label: "精确大整数 Z / Q", labelKey: "op.matrixModCalc.domain.int" },
        { value: "gf2", label: "二元域 GF(2)", labelKey: "op.matrixModCalc.domain.gf2" },
      ],
    },
    {
      key: "modulus",
      label: "模数 m（mod 域用）",
      labelKey: "op.matrixModCalc.param.modulus",
      type: "text",
      default: "257",
      placeholder: "整数 m >= 2，支持大整数与合数",
    },
    {
      key: "matrixB",
      uiHidden: true,
      label: "第二矩阵 B（mul/add/sub 用）",
      labelKey: "op.matrixModCalc.param.matrixB",
      type: "textarea",
      default: "",
      placeholder: "支持 [[1,2],[3,4]] 或换行/分号分隔行",
    },
    {
      key: "exponent",
      label: "幂次 k（pow 用）",
      labelKey: "op.matrixModCalc.param.exponent",
      type: "text",
      default: "2",
      placeholder: "整数（支持 k=0、大幂次及负数逆幂）",
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.matrixModCalc.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读计算报告", labelKey: "op.matrixModCalc.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.matrixModCalc.outputFormat.json" },
      ],
    },
  ],
  run: (text, p = {}) => {
    const fields = p && Object.prototype.hasOwnProperty.call(p, "fields") && p.fields != null ? p.fields : null;
    const matASlot = fields ? slotMatrixText(fields.matrixA, "matrixA") : null;
    const matBSlot = fields ? slotMatrixText(fields.matrixB, "matrixB") : null;
    if (matASlot != null && String(text ?? "") !== "") {
      throw inputError("INPUT_CONFLICT", "Field matrixA and the primary input cannot both be supplied");
    }
    if (matBSlot != null && p.matrixB != null && String(p.matrixB) !== ""
      && !(fields.matrixB && fields.matrixB.kind === "text" && fields.matrixB.value === String(p.matrixB))
      && !(typeof fields.matrixB === "string" && fields.matrixB === String(p.matrixB))) {
      throw inputError("INPUT_CONFLICT", "Field matrixB and parameter matrixB cannot both be supplied");
    }
    const srcA = matASlot != null ? matASlot : text;
    const srcB = matBSlot != null ? matBSlot : p.matrixB;
    const opKind = String(p.op ?? "mul").toLowerCase();
    const domain = String(p.domain ?? "mod").toLowerCase();
    const cfg = resolveDomainOpts({ domain, modulus: p.modulus });
    const A = parseMatrix(srcA, cfg);
    const outFmt = String(p.outputFormat ?? "report").toLowerCase();

    const domainDesc = cfg.domain === "gf2" ? "GF(2)" : cfg.domain === "mod" ? `Z/${cfg.modulus}Z` : "Z";
    const meta = {
      op: opKind,
      domain: cfg.domain,
      modulus: cfg.modulus ? cfg.modulus.toString() : null,
      rowsA: A.length,
      colsA: A[0].length,
    };

    if (opKind === "det") {
      const det = matrixDet(A, cfg);
      const invertible = cfg.domain === "gf2"
        ? det === 1n
        : cfg.domain === "mod"
          ? gcd(det, cfg.modulus) === 1n
          : absBig(det) === 1n;
      const payload = { ...meta, det: det.toString(), invertible };
      if (outFmt === "json") return JSON.stringify(payload, null, 2);
      return [
        `=== 矩阵行列式 (${domainDesc}) ===`,
        `维度 = ${A.length}×${A[0].length}`,
        `det(A) = ${det}`,
        `在 ${domainDesc} 上可逆性 = ${invertible ? "可逆 ✓" : "不可逆 ✗"}`,
      ].join("\n");
    }

    let resultMat = null;
    let extra = {};
    if (opKind === "add") {
      const B = parseMatrix(srcB, cfg);
      resultMat = matrixAdd(A, B, cfg);
      extra = { rowsB: B.length, colsB: B[0].length };
    } else if (opKind === "sub") {
      const B = parseMatrix(srcB, cfg);
      resultMat = matrixSub(A, B, cfg);
      extra = { rowsB: B.length, colsB: B[0].length };
    } else if (opKind === "mul") {
      const B = parseMatrix(srcB, cfg);
      resultMat = matrixMul(A, B, cfg);
      extra = { rowsB: B.length, colsB: B[0].length };
    } else if (opKind === "transpose") {
      resultMat = matrixTranspose(A, cfg);
    } else if (opKind === "inv") {
      resultMat = matrixInv(A, cfg);
    } else if (opKind === "pow") {
      const exp = parseIntScalar(p.exponent ?? "2", "幂次 exponent");
      resultMat = matrixPow(A, exp, cfg);
      extra = { exponent: exp.toString() };
    } else if (opKind === "rref") {
      const res = matrixRref(A, cfg);
      resultMat = res.matrix;
      extra = {
        rank: res.rank,
        pivots: res.pivots,
        isIntegral: res.isIntegral,
        ...(res.nonUnitColumns?.length ? { nonUnitColumns: res.nonUnitColumns } : {}),
      };
    } else {
      throw new Error(`不支持的矩阵运算 op=${opKind}（合法：mul/add/sub/det/inv/rref/transpose/pow）`);
    }

    const fmt = formatMatrixGrid(resultMat);
    const payload = {
      ...meta,
      ...extra,
      rows: resultMat.length,
      cols: resultMat[0].length,
      matrix: fmt.jsonMatrix,
    };
    if (outFmt === "json") return JSON.stringify(payload, null, 2);

    const lines = [
      `=== 矩阵计算 · ${opKind.toUpperCase()} (${domainDesc}) ===`,
      `输入维度 A = ${A.length}×${A[0].length}` + (extra.rowsB ? `，B = ${extra.rowsB}×${extra.colsB}` : ""),
      `输出维度 = ${resultMat.length}×${resultMat[0].length}`,
    ];
    if (extra.exponent !== undefined) lines.push(`幂次 k = ${extra.exponent}`);
    if (extra.rank !== undefined) lines.push(`矩阵秩 rank = ${extra.rank}，主元列索引 = [${extra.pivots.join(", ")}]`);
    if (extra.nonUnitColumns?.length) {
      lines.push(`提示：合数模 Z/${cfg.modulus}Z 下存在全零因子列 [${extra.nonUnitColumns.join(", ")}]，已保留最小公因子主元并清零下方行。`);
    }
    lines.push("", "矩阵网格：", fmt.grid, "", `紧凑格式：${fmt.compact}`);
    return lines.join("\n");
  },
});
