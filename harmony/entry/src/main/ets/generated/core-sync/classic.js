/*
 * classic.js — 古典密码（cat:'classic'）。
 * 维吉尼亚、Gronsfeld、Beaufort、AutoKey、Porta、Playfair、Hill、仿射
 * FourSquare、Bifid、Trifid、Polybius、ADFGX/ADFGVX、列移位、Nihilist、GrayCode。
 *
 * 算法来源：复刻自 WhatsInYourClipboard 的 classicalCiphers.js / classicalGrid.js /
 * classicalExtra.js / ciphers.js（ISC License，鸣谢 Leon406/ToolsFx）。
 * 编码表照抄源码，不许编造。每个 encode/decode 用往返测试验证。
 */
import { register } from "./registry.js";

const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const AZ_NO_J = "ABCDEFGHIKLMNOPQRSTUVWXYZ"; // 25，无 J
const AZ_NO_K = "ABCDEFGHIJLMNOPQRSTUVWXYZ"; // 25，无 K
const ADFGX_MAP = "ADFGX";
const ADFGVX_MAP = "ADFGVX";
const TABLE_ADFGVX = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; // 36，6×6

const stripSpace = (s) => s.replace(/\s+/g, "");
const onlyLetters = (s) => s.replace(/[^a-zA-Z]/g, "");

// ============ Polybius 键控方阵（classicalGrid.js polyEncrypt/polyDecrypt） ============
function validatePolyTable(table, encMap) {
  const t = stripSpace(String(table == null ? "" : table)).toUpperCase();
  const expected = encMap.length * encMap.length;
  if (t.length !== expected) {
    throw new Error(`Polybius 码表长度须为 ${expected} 字符（当前 ${t.length} 字符）`);
  }
  if (new Set(t).size !== expected) {
    throw new Error("Polybius 码表不能包含重复字符");
  }
  return t;
}
function polyEncrypt(text, table = AZ_NO_J, encMap = "12345", rep) {
  const t = validatePolyTable(table, encMap);
  const map = {};
  for (let i = 0; i < t.length; i++) {
    map[t[i]] = encMap[Math.floor(i / encMap.length)] + encMap[i % encMap.length];
  }
  let s = text.toUpperCase();
  if (rep && rep[0]) s = s.split(rep[0]).join(rep[1]);
  return [...s].map((c) => map[c] ?? c).join("");
}
function polyDecrypt(text, table = AZ_NO_J, encMap = "12345") {
  const t = validatePolyTable(table, encMap);
  const map = {};
  for (let i = 0; i < t.length; i++) {
    map[encMap[Math.floor(i / encMap.length)] + encMap[i % encMap.length]] = t[i];
  }
  let sb = "", tmp = "";
  for (const c of text) {
    if (/[0-9a-zA-Z]/.test(c)) {
      if (tmp.length === 1) { tmp += c; sb += map[tmp] ?? tmp; tmp = ""; }
      else tmp = c;
    } else sb += c;
  }
  if (tmp.length === 1) {
    throw new Error(`Polybius 坐标串长度为奇数（末尾多余孤立坐标 ${JSON.stringify(tmp)}）`);
  }
  return sb;
}

// ============ 维吉尼亚（ciphers.js） ============
function vigenereEncode(text, key = "key") {
  const k = String(key == null ? "" : key).toLowerCase().replace(/[^a-z]/g, "");
  if (!k) throw new Error("维吉尼亚密钥不能为空且须至少包含 1 个英文字母 (A-Z)");
  let ki = 0;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    const shift = k.charCodeAt(ki % k.length) - 97;
    ki++;
    return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
  });
}
function vigenereDecode(text, key = "key") {
  const k = String(key == null ? "" : key).toLowerCase().replace(/[^a-z]/g, "");
  if (!k) throw new Error("维吉尼亚密钥不能为空且须至少包含 1 个英文字母 (A-Z)");
  let ki = 0;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    const shift = k.charCodeAt(ki % k.length) - 97;
    ki++;
    return String.fromCharCode(((c.charCodeAt(0) - base - shift + 26) % 26) + base);
  });
}

// ============ Gronsfeld（classicalCiphers.js，数字密钥维吉尼亚） ============
function gronsfeldEncode(text, key = "123456") {
  const shifts = key.replace(/\D/g, "").split("").map(Number);
  if (!shifts.length) return text;
  let idx = 0;
  return text.toUpperCase().replace(/[A-Z]/g, (ch) => {
    const out = AZ[(AZ.indexOf(ch) + shifts[idx % shifts.length]) % 26];
    idx++;
    return out;
  });
}
function gronsfeldDecode(text, key = "123456") {
  const shifts = key.replace(/\D/g, "").split("").map(Number);
  if (!shifts.length) return text;
  let idx = 0;
  return text.toUpperCase().replace(/[A-Z]/g, (ch) => {
    const out = AZ[(AZ.indexOf(ch) + 26 - shifts[idx % shifts.length]) % 26];
    idx++;
    return out;
  });
}

// ============ Beaufort（classicalCiphers.js，自反） ============
function beaufort(text, key = "FORTIFICATION") {
  const k = key.toUpperCase().replace(/[^A-Z]/g, "");
  if (!k) return text;
  let idx = 0;
  let out = "";
  for (const ch of text.toUpperCase()) {
    if (!/[A-Z]/.test(ch)) continue;
    out += AZ[(AZ.indexOf(k[idx % k.length]) - AZ.indexOf(ch) + 26) % 26];
    idx++;
  }
  return out;
}

// ============ AutoKey 自动密钥（classicalExtra.js） ============
function autoKeyEncode(text, keyword = "KEY") {
  const kw = keyword.toUpperCase().replace(/[^A-Z]/g, "") || "KEY";
  const stream = kw.split("");
  let ki = 0;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    const p = c.charCodeAt(0) - base;
    const k = AZ.indexOf(stream[ki]);
    stream.push(AZ[p]);
    ki++;
    return String.fromCharCode(base + ((p + k) % 26));
  });
}
function autoKeyDecode(text, keyword = "KEY") {
  const kw = keyword.toUpperCase().replace(/[^A-Z]/g, "") || "KEY";
  const stream = kw.split("");
  let ki = 0;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    const ct = c.charCodeAt(0) - base;
    const k = AZ.indexOf(stream[ki]);
    const p = (ct - k + 26) % 26;
    stream.push(AZ[p]);
    ki++;
    return String.fromCharCode(base + p);
  });
}

// ============ Porta（classicalCiphers.js，自反） ============
const PORTA_ROWS = {
  A: "NOPQRSTUVWXYZABCDEFGHIJKLM", B: "NOPQRSTUVWXYZABCDEFGHIJKLM",
  Y: "ZNOPQRSTUVWXYBCDEFGHIJKLMA", Z: "ZNOPQRSTUVWXYBCDEFGHIJKLMA",
  W: "YZNOPQRSTUVWXCDEFGHIJKLMAB", X: "YZNOPQRSTUVWXCDEFGHIJKLMAB",
  U: "XYZNOPQRSTUVWDEFGHIJKLMABC", V: "XYZNOPQRSTUVWDEFGHIJKLMABC",
  S: "WXYZNOPQRSTUVEFGHIJKLMABCD", T: "WXYZNOPQRSTUVEFGHIJKLMABCD",
  Q: "VWXYZNOPQRSTUFGHIJKLMABCDE", R: "VWXYZNOPQRSTUFGHIJKLMABCDE",
  O: "UVWXYZNOPQRSTGHIJKLMABCDEF", P: "UVWXYZNOPQRSTGHIJKLMABCDEF",
  M: "TUVWXYZNOPQRSHIJKLMABCDEFG", N: "TUVWXYZNOPQRSHIJKLMABCDEFG",
  K: "STUVWXYZNOPQRIJKLMABCDEFGH", L: "STUVWXYZNOPQRIJKLMABCDEFGH",
  I: "RSTUVWXYZNOPQJKLMABCDEFGHI", J: "RSTUVWXYZNOPQJKLMABCDEFGHI",
  G: "QRSTUVWXYZNOPKLMABCDEFGHIJ", H: "QRSTUVWXYZNOPKLMABCDEFGHIJ",
  E: "PQRSTUVWXYZNOLMABCDEFGHIJK", F: "PQRSTUVWXYZNOLMABCDEFGHIJK",
  C: "OPQRSTUVWXYZNMABCDEFGHIJKL", D: "OPQRSTUVWXYZNMABCDEFGHIJKL",
};
function porta(text, key = "FORTIFICATION") {
  const k = key.toUpperCase().replace(/[^A-Z]/g, "");
  if (!k) return text;
  let idx = 0;
  let out = "";
  for (const ch of text.toUpperCase()) {
    if (!/[A-Z]/.test(ch)) continue;
    const row = PORTA_ROWS[k[idx % k.length]];
    out += row[AZ.indexOf(ch)];
    idx++;
  }
  return out;
}

// ============ Playfair（classicalGrid.js，5×5 I/J 合并规范） ============
function playfairAlphabet(keyword) {
  const alpha = [...AZ_NO_J];
  const cleanKey = String(keyword == null ? "" : keyword)
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .replace(/J/g, "I");
  const key = [...new Set(cleanKey)];
  for (const c of key) { const i = alpha.indexOf(c); if (i !== -1) alpha.splice(i, 1); }
  return key.concat(alpha);
}
const pfCase = (resultChar, srcChar) =>
  /[a-z]/.test(srcChar) ? resultChar.toLowerCase() : resultChar.toUpperCase();
const pfPoint = (i) => [Math.floor(i / 5), i % 5];
function playfairEncode(text, keyword = "") {
  const alpha = playfairAlphabet(keyword);
  const clean = String(text == null ? "" : text)
    .replace(/[^A-Za-z]/g, "")
    .replace(/J/g, "I")
    .replace(/j/g, "i");
  // 按双字母组步进拆重（仅当同一双字母组内两字母相同时插入填充，避免跨组误插）
  const pairs = [];
  let idx = 0;
  while (idx < clean.length) {
    const a = clean[idx];
    if (idx + 1 >= clean.length) {
      const pad = a.toUpperCase() === "X" ? "Q" : "X";
      pairs.push([a, /[a-z]/.test(a) ? pad.toLowerCase() : pad]);
      idx += 1;
    } else if (a.toUpperCase() === clean[idx + 1].toUpperCase()) {
      const pad = a.toUpperCase() === "X" ? "Q" : "X";
      pairs.push([a, /[a-z]/.test(a) ? pad.toLowerCase() : pad]);
      idx += 1;
    } else {
      pairs.push([a, clean[idx + 1]]);
      idx += 2;
    }
  }
  let out = "";
  for (const [c1, c2] of pairs) {
    const [r1, col1] = pfPoint(alpha.indexOf(c1.toUpperCase()));
    const [r2, col2] = pfPoint(alpha.indexOf(c2.toUpperCase()));
    if (r1 === r2) {
      out += pfCase(alpha[5 * r1 + (col1 + 1) % 5], c1);
      out += pfCase(alpha[5 * r2 + (col2 + 1) % 5], c2);
    } else if (col1 === col2) {
      out += pfCase(alpha[5 * ((r1 + 1) % 5) + col1], c1);
      out += pfCase(alpha[5 * ((r2 + 1) % 5) + col2], c2);
    } else {
      out += pfCase(alpha[5 * r1 + col2], c1);
      out += pfCase(alpha[5 * r2 + col1], c2);
    }
  }
  return out;
}
function playfairDecode(text, keyword = "") {
  const alpha = playfairAlphabet(keyword);
  const s = String(text == null ? "" : text)
    .replace(/[^A-Za-z]/g, "")
    .replace(/J/g, "I")
    .replace(/j/g, "i");
  let out = "";
  for (let i = 0; i < s.length; i += 2) {
    const c1 = s[i], c2 = s[i + 1];
    if (c2 === undefined) { out += c1; break; }
    const [r1, col1] = pfPoint(alpha.indexOf(c1.toUpperCase()));
    const [r2, col2] = pfPoint(alpha.indexOf(c2.toUpperCase()));
    if (r1 === r2) {
      out += pfCase(alpha[5 * r1 + (col1 + 4) % 5], c1);
      out += pfCase(alpha[5 * r2 + (col2 + 4) % 5], c2);
    } else if (col1 === col2) {
      out += pfCase(alpha[5 * ((r1 + 4) % 5) + col1], c1);
      out += pfCase(alpha[5 * ((r2 + 4) % 5) + col2], c2);
    } else {
      out += pfCase(alpha[5 * r1 + col2], c1);
      out += pfCase(alpha[5 * r2 + col1], c2);
    }
  }
  return out.replace(/(\w)X\1/g, "$1$1");
}

// ============ Hill 希尔密码（O(n^3) 模高斯-约当求逆，支持任意整数模数 m≥2） ============
const HILL_MAX_DIM = 32;

function modInv(a, m) {
  const inv = egcdInv(a, m);
  return inv === null ? -1 : inv;
}

/* 扩展欧几里得模逆：存在返回 0..m-1，不存在返回 null（O(log m)，任意表长通用） */
function egcdInv(a, m) {
  let [old_r, r] = [((a % m) + m) % m, m];
  let [old_s, s] = [1, 0];
  while (r !== 0) {
    const q = Math.floor(old_r / r);
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }
  if (old_r !== 1) return null;
  return ((old_s % m) + m) % m;
}

/**
 * 模 m 矩阵求逆（O(n^3) 高斯-约当消元 + 合数模欧几里得列归约）。
 * 适用于素数模与合数模（如 Z_26 或任意自定义字母表长度 m≥2）。
 */
function invertMatrixMod(mat, m) {
  const n = mat.length;
  if (!Number.isInteger(n) || n < 1 || n > HILL_MAX_DIM) {
    throw new Error(`Hill: 矩阵维度须在 1..${HILL_MAX_DIM} 范围内（当前 ${n}）`);
  }
  if (!Number.isInteger(m) || m < 2) {
    throw new Error(`Hill: 模数须为 ≥2 的整数（当前 ${m}）`);
  }
  const aug = new Array(n);
  for (let i = 0; i < n; i++) {
    if (!Array.isArray(mat[i]) || mat[i].length !== n) {
      throw new Error("Hill: 密钥矩阵必须为方阵");
    }
    const row = new Array(2 * n).fill(0);
    for (let j = 0; j < n; j++) row[j] = ((mat[i][j] % m) + m) % m;
    row[n + i] = 1;
    aug[i] = row;
  }
  for (let col = 0; col < n; col++) {
    let pivot = -1;
    let pivotInv = null;
    for (let r = col; r < n; r++) {
      const inv = egcdInv(aug[r][col], m);
      if (inv !== null) { pivot = r; pivotInv = inv; break; }
    }
    if (pivot === -1) {
      for (;;) {
        let minVal = m;
        let minRow = -1;
        let nonZeroCount = 0;
        for (let r = col; r < n; r++) {
          const v = aug[r][col];
          if (v !== 0) {
            nonZeroCount++;
            if (v < minVal) { minVal = v; minRow = r; }
          }
        }
        if (nonZeroCount === 0) throw new Error("Hill: 密钥矩阵在 mod " + m + " 下不可逆");
        if (nonZeroCount === 1) {
          pivot = minRow;
          pivotInv = egcdInv(aug[pivot][col], m);
          if (pivotInv === null) throw new Error("Hill: 密钥矩阵在 mod " + m + " 下不可逆");
          break;
        }
        const prow = aug[minRow];
        for (let r = col; r < n; r++) {
          if (r === minRow || aug[r][col] === 0) continue;
          const q = Math.floor(aug[r][col] / minVal);
          const rrow = aug[r];
          for (let j = col; j < 2 * n; j++) {
            rrow[j] = (((rrow[j] - q * prow[j]) % m) + m) % m;
          }
        }
      }
    }
    if (pivot !== col) {
      const tmp = aug[col]; aug[col] = aug[pivot]; aug[pivot] = tmp;
    }
    const prow = aug[col];
    for (let j = col; j < 2 * n; j++) prow[j] = (prow[j] * pivotInv) % m;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      if (factor === 0) continue;
      const rrow = aug[r];
      for (let j = col; j < 2 * n; j++) {
        rrow[j] = (((rrow[j] - factor * prow[j]) % m) + m) % m;
      }
    }
  }
  const inv = new Array(n);
  for (let i = 0; i < n; i++) inv[i] = aug[i].slice(n);
  return inv;
}

function parseHillKey(key) {
  const s = String(key == null ? "" : key).trim();
  let nums;
  if (/\d/.test(s)) {
    const tokens = s.split(/[\s,;\[\](){}|]+/).filter(Boolean);
    nums = tokens.map((tok) => {
      if (!/^[+-]?\d+$/.test(tok)) throw new Error(`Hill: 非法数字矩阵项 ${JSON.stringify(tok)}`);
      const v = Number(tok);
      if (!Number.isSafeInteger(v)) throw new Error(`Hill: 矩阵项超出安全整数范围 ${tok}`);
      return v;
    });
  } else {
    nums = s.toUpperCase().replace(/[^A-Z]/g, "").split("").map((c) => AZ.indexOf(c));
  }
  const n = Math.round(Math.sqrt(nums.length));
  if (n * n !== nums.length || n < 2) throw new Error("Hill: 密钥长度须为完全平方数（≥4）");
  if (n > HILL_MAX_DIM) throw new Error(`Hill: 矩阵维度上限为 ${HILL_MAX_DIM}×${HILL_MAX_DIM}（当前 ${n}×${n}）`);
  const mat = [];
  for (let i = 0; i < n; i++) mat.push(nums.slice(i * n, i * n + n));
  return mat;
}
function hillApply(text, mat) {
  const n = mat.length;
  const letters = text.toUpperCase().replace(/[^A-Z]/g, "").split("").map((c) => AZ.indexOf(c));
  while (letters.length % n !== 0) letters.push(AZ.indexOf("X"));
  let out = "";
  for (let i = 0; i < letters.length; i += n) {
    const vec = letters.slice(i, i + n);
    for (let r = 0; r < n; r++) {
      let sum = 0;
      for (let c = 0; c < n; c++) sum += mat[r][c] * vec[c];
      out += AZ[((sum % 26) + 26) % 26];
    }
  }
  return out;
}
function hillEncode(text, key = "GYBNQKURP") {
  const mat = parseHillKey(key);
  // 编码前校验矩阵在 Z_26 可逆，拒绝奇异矩阵导致不可解密密文
  invertMatrixMod(mat, 26);
  return hillApply(text, mat);
}
function hillDecode(text, key = "GYBNQKURP") {
  return hillApply(text, invertMatrixMod(parseHillKey(key), 26));
}

// ============ Hill 自定义字母表（：模数=表长，密钥同表解析） ============
/* 自定义字母表解析：非空、码点级无重复 */
function parseAlphabet(s) {
  const alpha = [...String(s)];
  if (alpha.length < 2) throw new Error("Hill: 字母表至少 2 个字符");
  const seen = new Set();
  for (const ch of alpha) {
    if (seen.has(ch)) throw new Error("Hill: 字母表含重复字符「" + ch + "」");
    seen.add(ch);
  }
  return alpha;
}

/* 自定义表矩阵求逆：复用 O(n^3) 模高斯-约当求逆 */
function invertMatrixModCustom(mat, m) {
  return invertMatrixMod(mat, m);
}

function hillCustomApply(text, mat, alpha, padMode) {
  const n = mat.length;
  const m = alpha.length;
  const idxOf = new Map(alpha.map((ch, i) => [ch, i]));
  const letters = [...String(text)].filter((ch) => idxOf.has(ch)).map((ch) => idxOf.get(ch));
  if (padMode === "repeat") {
    const pad = letters.length > 0 ? letters[letters.length - 1] : 0;
    while (letters.length % n !== 0) letters.push(pad);
  } else { /* "x"：补表内 'X'，表无 'X' 补表末字符（对齐参照页无 X 表可用） */
    const pad = idxOf.has("X") ? idxOf.get("X") : m - 1;
    while (letters.length % n !== 0) letters.push(pad);
  }
  let out = "";
  for (let i = 0; i < letters.length; i += n) {
    const vec = letters.slice(i, i + n);
    for (let r = 0; r < n; r++) {
      let sum = 0;
      for (let c = 0; c < n; c++) sum += mat[r][c] * vec[c];
      out += alpha[((sum % m) + m) % m];
    }
  }
  return out;
}

/* 自定义表密钥解析：逐字符查表（数字/字母/标点一视同仁），表外字符报错 */
function parseHillKeyCustom(key, alpha) {
  const idxOf = new Map(alpha.map((ch, i) => [ch, i]));
  const nums = [...String(key)].map((ch) => {
    const v = idxOf.get(ch);
    if (v === undefined) throw new Error("Hill: 密钥字符「" + ch + "」不在字母表内");
    return v;
  });
  const n = Math.round(Math.sqrt(nums.length));
  if (n * n !== nums.length || n < 2) throw new Error("Hill: 密钥长度须为完全平方数（≥4）");
  if (n > HILL_MAX_DIM) throw new Error(`Hill: 矩阵维度上限为 ${HILL_MAX_DIM}×${HILL_MAX_DIM}（当前 ${n}×${n}）`);
  const mat = [];
  for (let i = 0; i < n; i++) mat.push(nums.slice(i * n, i * n + n));
  return mat;
}

function hillEncodeEx(text, key, opts) {
  const alpha = parseAlphabet(opts.alphabet);
  const mat = parseHillKeyCustom(key, alpha);
  invertMatrixModCustom(mat, alpha.length);
  return hillCustomApply(text, mat, alpha, opts.padMode);
}
function hillDecodeEx(text, key, opts) {
  const alpha = parseAlphabet(opts.alphabet);
  return hillCustomApply(text, invertMatrixModCustom(parseHillKeyCustom(key, alpha), alpha.length), alpha, opts.padMode);
}

// ============ 仿射（ciphers.js） ============
function assertAffineParams(a, b) {
  if (!Number.isSafeInteger(a)) throw new Error(`仿射: 参数 a 须为整数（当前 ${a}）`);
  if (!Number.isSafeInteger(b)) throw new Error(`仿射: 参数 b 须为整数（当前 ${b}）`);
  const aInv = modInv(a, 26);
  if (aInv < 0) throw new Error("仿射: a 与 26 不互质");
  return aInv;
}
function affineEncode(text, a = 5, b = 8) {
  assertAffineParams(a, b);
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    const x = c.charCodeAt(0) - base;
 // 正规化取模：b 为负/超界时 ((n%26)+26)%26 保证落在 0..25
    return String.fromCharCode((((a * x + b) % 26) + 26) % 26 + base);
  });
}
function affineDecode(text, a = 5, b = 8) {
  const aInv = assertAffineParams(a, b);
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    const y = c.charCodeAt(0) - base;
 // 正规化取模，不再依赖硬编码 +26*10 偏移（b 超过 260 会失效）
    return String.fromCharCode((((aInv * (y - b)) % 26) + 26) % 26 + base);
  });
}

// ============ Bifid（classicalGrid.js） ============
function bifidEncode(text, key = AZ_NO_J, period = 5) {
  const poly = polyEncrypt(onlyLetters(text), key);
  let mixed = "";
  for (let i = 0; i < poly.length; i += period * 2) {
    const chunk = poly.slice(i, i + period * 2);
    let even = "", odd = "";
    for (let j = 0; j < chunk.length; j++) (j % 2 === 0 ? (even += chunk[j]) : (odd += chunk[j]));
    mixed += even + odd;
  }
  return polyDecrypt(mixed, key);
}
function bifidDecode(text, key = AZ_NO_J, period = 5) {
  const poly = polyEncrypt(onlyLetters(text), key);
  let mixed = "";
  for (let i = 0; i < poly.length; i += period * 2) {
    const chunk = poly.slice(i, i + period * 2);
    const half = chunk.length / 2;
    const acc = new Array(chunk.length);
    for (let j = 0; j < chunk.length; j++) {
      if (j < half) acc[j * 2] = chunk[j];
      else acc[(j - half) * 2 + 1] = chunk[j];
    }
    mixed += acc.join("");
  }
  return polyDecrypt(mixed, key);
}

// ============ Trifid（classicalGrid.js） ============
function trifidSquareIndex(squares, ch) {
  const r = [0, 0, 0];
  squares.forEach((sq, idx) => {
    const p = sq.indexOf(ch);
    if (p !== -1) { r[0] = idx + 1; r[1] = Math.floor(p / 3) + 1; r[2] = (p % 3) + 1; }
  });
  return r.join("");
}
function trifidSquare(squares, sq, row, col) {
  return squares[sq - 1][col - 1 + 3 * (row - 1)];
}
function trifidKey(key) {
  const k = String(key || "").toUpperCase();
  if (k.length !== 27) throw new Error("Trifid 密钥须为 27 字符");
  return k;
}
function trifidEncode(text, key, period = 5) {
  const k = trifidKey(key);
  const squares = [k.slice(0, 9), k.slice(9, 18), k.slice(18, 27)];
 // 只保留在密钥表中的字符（不在表内的字符无坐标，跳过防止非法索引崩溃）。
  const keySet = new Set(k);
  const clean = [...text.toUpperCase()].filter((c) => keySet.has(c));
  const digits = clean.map((c) => trifidSquareIndex(squares, c)).join("");
  let mixed = "";
  for (let i = 0; i < digits.length; i += period * 3) {
    const chunk = digits.slice(i, i + period * 3);
    let a = "", b = "", c = "";
    for (let j = 0; j < chunk.length; j++) {
      if (j % 3 === 0) a += chunk[j]; else if (j % 3 === 1) b += chunk[j]; else c += chunk[j];
    }
    mixed += a + b + c;
  }
  let out = "";
  for (let i = 0; i + 3 <= mixed.length; i += 3) {
    const p = [+mixed[i], +mixed[i + 1], +mixed[i + 2]];
    out += trifidSquare(squares, p[0], p[1], p[2]);
  }
  return out;
}
function trifidDecode(text, key, period = 5) {
  const k = trifidKey(key);
  const squares = [k.slice(0, 9), k.slice(9, 18), k.slice(18, 27)];
  const keySet = new Set(k);
  const clean = [...text.toUpperCase()].filter((c) => keySet.has(c));
  const digits = clean.map((c) => trifidSquareIndex(squares, c)).join("");
  let mixed = "";
  for (let i = 0; i < digits.length; i += period * 3) {
    const chunk = digits.slice(i, i + period * 3);
    const third = chunk.length / 3;
    const acc = new Array(chunk.length);
    for (let j = 0; j < chunk.length; j++) {
      const s = Math.floor(j / third);
      const m = j % third;
      acc[m * 3 + s] = chunk[j];
    }
    mixed += acc.join("");
  }
  let out = "";
  for (let i = 0; i + 3 <= mixed.length; i += 3) {
    const p = [+mixed[i], +mixed[i + 1], +mixed[i + 2]];
    out += trifidSquare(squares, p[0], p[1], p[2]);
  }
  return out;
}

// ============ ADFGX / ADFGVX（classicalGrid.js） ============
function adfgxEncode(text, table, keyword, encMap, rep) {
  const key = [...new Set(keyword)];
  const poly = polyEncrypt(text, table, encMap, rep);
  const cols = key.map(() => []);
  for (let i = 0; i < poly.length; i++) cols[i % key.length].push(poly[i]);
  const order = key.map((c, i) => [c, i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return order.map(([, i]) => cols[i].join("")).join("");
}
function adfgxDecode(text, table, keyword, encMap) {
  const key = [...new Set(keyword)];
  const klen = key.length;
  const count = text.length % klen;
  const len = Math.floor(text.length / klen);
  const order = key.map((c, i) => [c, i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const colLenByOrig = key.map((_, i) => len + (i < count ? 1 : 0));
  const sortedColLens = order.map(([, i]) => colLenByOrig[i]);
  const slices = [];
  let pos = 0;
  for (const L of sortedColLens) { slices.push(text.slice(pos, pos + L)); pos += L; }
  const colByOrig = {};
  order.forEach(([, origI], k) => { colByOrig[origI] = slices[k]; });
  const out = new Array(text.length);
  const ptr = key.map(() => 0);
  for (let i = 0; i < text.length; i++) {
    const k = i % klen;
    out[i] = colByOrig[k][ptr[k]++];
  }
  return polyDecrypt(out.join(""), table, encMap);
}
const adfgxEnc = (text, table = AZ_NO_J, keyword = "KEY") =>
  adfgxEncode(text, table, keyword, ADFGX_MAP, ["J", "I"]);
const adfgxDec = (text, table = AZ_NO_J, keyword = "KEY") =>
  adfgxDecode(text, table, keyword, ADFGX_MAP);
const adfgvxEnc = (text, table = TABLE_ADFGVX, keyword = "KEY") =>
  adfgxEncode(text, table, keyword, ADFGVX_MAP, ["", ""]);
const adfgvxDec = (text, table = TABLE_ADFGVX, keyword = "KEY") =>
  adfgxDecode(text, table, keyword, ADFGVX_MAP);

// ============ Nihilist（classicalGrid.js，键控 Polybius 字母表） ============
function nihilistTable(keyword) {
  const alpha = [...AZ_NO_J];
  const cleanKey = String(keyword == null ? "" : keyword)
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .replace(/J/g, "I");
  const key = [...new Set(cleanKey)];
  for (const c of key) { const i = alpha.indexOf(c); if (i !== -1) alpha.splice(i, 1); }
  return key.concat(alpha).join("");
}
const nihilistEncode = (text, keyword = "KEY") => polyEncrypt(text, nihilistTable(keyword));
const nihilistDecode = (text, keyword = "KEY") => polyDecrypt(text, nihilistTable(keyword));

// ============ FourSquare（classicalGrid.js） ============
function fourSquareEncode(text, key1, key2) {
  const k1 = onlyLetters(key1).toUpperCase();
  const k2 = onlyLetters(key2).toUpperCase();
  if (k1.length !== 25 || k2.length !== 25) throw new Error("两个密钥须各为 25 字母");
  let s = onlyLetters(text).toUpperCase().replace(/J/g, "I");
  if (s.length % 2 !== 0) s += "X";
  let out = "";
  for (let i = 0; i < s.length; i += 2) {
    const a = AZ_NO_J.indexOf(s[i]), b = AZ_NO_J.indexOf(s[i + 1]);
    const ar = Math.floor(a / 5), ac = a % 5, br = Math.floor(b / 5), bc = b % 5;
    out += k1[ar * 5 + bc] + k2[br * 5 + ac];
  }
  return out;
}
function fourSquareDecode(text, key1, key2) {
  const k1 = onlyLetters(key1).toUpperCase();
  const k2 = onlyLetters(key2).toUpperCase();
  if (k1.length !== 25 || k2.length !== 25) throw new Error("两个密钥须各为 25 字母");
  let s = onlyLetters(text).toUpperCase().replace(/J/g, "I");
  if (s.length % 2 !== 0) s += "X";
  let out = "";
  for (let i = 0; i < s.length; i += 2) {
    const a = k1.indexOf(s[i]), b = k2.indexOf(s[i + 1]);
    const ar = Math.floor(a / 5), ac = a % 5, br = Math.floor(b / 5), bc = b % 5;
    out += AZ_NO_J[ar * 5 + bc] + AZ_NO_J[br * 5 + ac];
  }
  return out;
}

// ============ Polybius（classicalCiphers.js，5×5 J→I） ============
function polybiusEncode(text, table = AZ_NO_J, encMap = "12345") {
  const t = validatePolyTable(table, encMap);
  let out = "";
  for (const ch of text.toUpperCase()) {
    let c = ch;
    if (c === "J") c = "I";
    const i = t.indexOf(c);
    if (i === -1) { out += ch; continue; }
    out += `${encMap[Math.floor(i / encMap.length)]}${encMap[i % encMap.length]}`;
  }
  return out;
}
function polybiusDecode(text, table = AZ_NO_J, encMap = "12345") {
  return polyDecrypt(text, table, encMap);
}

// ============ 列移位 Columnar Transposition（自写，key 按字母顺序读列） ============
function columnarEncode(text, key = "ZEBRA") {
  const k = (key || "ZEBRA").toUpperCase().replace(/[^A-Z]/g, "");
  if (!k) return text;
  const clean = text.toUpperCase().replace(/[^A-Z]/g, "");
  const cols = k.length;
  const rows = Math.ceil(clean.length / cols);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(""));
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols && idx < clean.length; c++) grid[r][c] = clean[idx++];
  }
 // 稳定排序：相同字母按原位置
  const order = [...k].map((ch, i) => [ch, i]).sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]);
  let out = "";
  for (const [, origI] of order) {
    for (let r = 0; r < rows; r++) out += grid[r][origI] || "";
  }
  return out;
}
function columnarDecode(text, key = "ZEBRA") {
  const k = (key || "ZEBRA").toUpperCase().replace(/[^A-Z]/g, "");
  if (!k) return text;
  const cols = k.length;
  const total = text.length;
  const baseRows = Math.floor(total / cols);
  const extraCols = total % cols;
  const order = [...k].map((ch, i) => [ch, i]).sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]);
 // 列长按 origI 分配：encode 时按行填充，前 extraCols 个 origI 列多 1 字符
  const colLenByOrig = new Array(cols).fill(0);
  order.forEach(([, origI]) => {
    colLenByOrig[origI] = baseRows + (origI < extraCols ? 1 : 0);
  });
  const rows = Math.ceil(total / cols);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(""));
  let pos = 0;
  for (const [, origI] of order) {
    const len = colLenByOrig[origI];
    const colChars = text.slice(pos, pos + len);
    pos += len;
    for (let r = 0; r < len; r++) grid[r][origI] = colChars[r];
  }
  let out = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) if (grid[r][c]) out += grid[r][c];
  }
  return out;
}

// ============ GrayCode（classicalGrid.js，文本 ↔ 格雷码二进制串） ============
const teGray = (s) => [...new TextEncoder().encode(s)];
const tdGray = (b) => new TextDecoder("utf-8").decode(new Uint8Array(b));
function grayEncode(text) {
  const bin = teGray(text).map((b) => b.toString(2).padStart(8, "0")).join("");
  let out = "";
  for (let i = 0; i < bin.length; i++) {
    out += i === 0 ? bin[0] : String((+bin[i]) ^ (+bin[i - 1]));
  }
  return out;
}
function grayDecode(text) {
  const bin = text.replace(/[^01]/g, "");
  const n = bin.length;
  const bits = new Uint8Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const b = bin.charCodeAt(i) === 49 ? 1 : 0;
    prev = i === 0 ? b : (b ^ prev);
    bits[i] = prev;
  }
  const bytes = new Uint8Array(n >> 3);
  for (let i = 0; i < bytes.length; i++) {
    let v = 0;
    const off = i << 3;
    for (let k = 0; k < 8; k++) v = (v << 1) | bits[off + k];
    bytes[i] = v;
  }
  return tdGray(bytes);
}
// ---- num 模式：十进制数值 ↔ 格雷二进制串（迁移自 radix.js grayNum，算法字节级一致） ----
function grayNumEncodeC(text, bits) {
  const s = String(text).trim().replace(/^\+/, "");
  if (!s || !/^[0-9]+$/.test(s)) throw new Error("格雷码输入须为非负整数");
  const n = BigInt(s);
  const g = n ^ (n >> 1n);
  let bin = g.toString(2);
  if (bits && bits > 0) bin = bin.padStart(bits, "0");
  return bin;
}
function grayNumDecodeC(text) {
  const bin = String(text).trim().replace(/[^01]/g, "");
  if (!bin) throw new Error("无效二进制串");
  let g = 0n;
  for (const ch of bin) g = (g << 1n) | (ch === "1" ? 1n : 0n);
  let n = g;
  let shifted = g >> 1n;
  while (shifted > 0n) { n ^= shifted; shifted >>= 1n; }
  return n.toString(10);
}
// ---- bytes 模式：逐字节 g=b^(b>>1)，文本 ↔ Gray Hex（迁移自 bitops.js grayCodeBytes，算法字节级一致） ----
function grayBytesEncodeC(text) {
  const bytes = new TextEncoder().encode(String(text));
  let s = "";
  for (const b of bytes) {
    const g = (b ^ (b >>> 1)) & 0xff;
    s += g.toString(16).padStart(2, "0");
  }
  return s.toUpperCase();
}
function grayBytesDecodeC(text) {
  const s = String(text).trim().replace(/^0x/i, "").replace(/\s+/g, "");
  if (s.length === 0) return "";
  if (s.length % 2 !== 0) throw new Error("Hex 长度须为偶数：" + s.length);
  if (!/^[0-9a-fA-F]+$/.test(s)) throw new Error("非法 Hex 字符：" + s);
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) {
    let g = parseInt(s.substr(i * 2, 2), 16) & 0xff;
    g ^= g >>> 1; g ^= g >>> 2; g ^= g >>> 4;
    out[i] = g & 0xff;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(out);
}

// ---- 注册 ----
const KEY_PARAM = { key: "key", type: "text", default: "key", label: "密钥" };
function regKey(id, name, desc, encode, decode, keyDefault, keyLabel) {
  register({
    id, cat: "classic", name, desc,
    metadataVersion: 1,
    actionKind: 'cipher',
    actionVerbs: { encode: 'encrypt', decode: 'decrypt' },
    tags: ['domain:cryptography', 'purpose:confidentiality'],
    params: [{ key: "key", label: keyLabel || "密钥", type: "text", default: keyDefault }],
    encode: (t, p) => encode(t, (p && p.key) || keyDefault),
    decode: (t, p) => decode(t, (p && p.key) || keyDefault),
  });
}

function parseAffineIntParam(p, key, defVal) {
  if (!p || p[key] === undefined || p[key] === null) return defVal;
  const raw = p[key];
  if (typeof raw === "boolean" || raw === "") throw new Error(`仿射: 参数 ${key} 须为整数`);
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!/^[+-]?\d+$/.test(s)) throw new Error(`仿射: 参数 ${key} 须为整数（当前 ${JSON.stringify(raw)}）`);
    return Number(s);
  }
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) throw new Error(`仿射: 参数 ${key} 须为整数（当前 ${JSON.stringify(raw)}）`);
  return n;
}

register({
  id: "vigenere", cat: "classic", name: "维吉尼亚", desc: "字母密钥加减移位",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality"],
  params: [{ key: "key", label: "字母密钥", type: "text", default: "key" }],
  encode: (t, p) => vigenereEncode(t, p && p.key !== undefined ? p.key : "key"),
  decode: (t, p) => vigenereDecode(t, p && p.key !== undefined ? p.key : "key"),
});
regKey("gronsfeld", "Gronsfeld", "数字密钥维吉尼亚", gronsfeldEncode, gronsfeldDecode, "123456", "数字密钥");
regKey("beaufort", "Beaufort", "自反（编解码同形）", beaufort, beaufort, "FORTIFICATION", "密钥");
regKey("autokey", "AutoKey 自动密钥", "密钥流=keyword+明文", autoKeyEncode, autoKeyDecode, "KEY", "keyword");
regKey("porta", "Porta", "自反（编解码同形）", porta, porta, "FORTIFICATION", "密钥");
regKey("playfair", "Playfair", "5×5 键控方阵", playfairEncode, playfairDecode, "MONARCHY", "keyword");
regKey("nihilist", "Nihilist 虚无党", "键控 Polybius", nihilistEncode, nihilistDecode, "KEY", "keyword");
regKey("columnar", "列移位", "按 key 字母顺序读列", columnarEncode, columnarDecode, "ZEBRA", "密钥（单词）");

register({
  id: "hill",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "Hill 希尔", desc: "矩阵加密（默认 mod 26；可自定义字母表，模数=表长，密钥同表解析，密钥须完全平方数）",
  params: [
    { key: "key", label: "密钥（数字或字母）", type: "text", default: "GYBNQKURP" },
    { key: "alphabet", label: "字母表（留空=26 大写默认；可自定义含空格/标点，如 abcdefghijklmnopqrstuvwxyz ,.）", type: "text", default: "" },
    { key: "padding", label: "填充（长度不足时）", type: "select", default: "x", options: [
      { value: "x", label: "补 X（默认表；自定义表无 X 则补表末字符）" },
      { value: "repeat", label: "重复明文末字符（yunser 参照页口径）" },
    ] },
  ],
  encode: (t, p) => {
    const key = p && p.key !== undefined && p.key !== null ? p.key : "GYBNQKURP";
    /* 不 trim：空格可能是字母表成员 */
    const alphabet = p && typeof p.alphabet === "string" ? p.alphabet : "";
    if (!alphabet) return hillEncode(t, key);
    return hillEncodeEx(t, key, { alphabet, padMode: p && p.padding === "repeat" ? "repeat" : "x" });
  },
  decode: (t, p) => {
    const key = p && p.key !== undefined && p.key !== null ? p.key : "GYBNQKURP";
    const alphabet = p && typeof p.alphabet === "string" ? p.alphabet : "";
    if (!alphabet) return hillDecode(t, key);
    return hillDecodeEx(t, key, { alphabet, padMode: p && p.padding === "repeat" ? "repeat" : "x" });
  },
});

register({
  id: "affine",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "仿射", desc: "c=(a·x+b) mod 26（a 与 26 互质，b=0 即乘法密码）",
  params: [
    { key: "a", label: "a", type: "number", default: 5 },
    { key: "b", label: "b", type: "number", default: 8 },
  ],
  encode: (t, p) => affineEncode(t, parseAffineIntParam(p, "a", 5), parseAffineIntParam(p, "b", 8)),
  decode: (t, p) => affineDecode(t, parseAffineIntParam(p, "a", 5), parseAffineIntParam(p, "b", 8)),
});

register({
  id: "bifid",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "Bifid 双分", desc: "按 period 分组的 Polybius 转置",
  params: [
    { key: "key", label: "25 字母表", type: "text", default: AZ_NO_J },
    { key: "period", label: "周期", labelKey: "op.bifid.param.period", type: "number", default: 5 },
  ],
  encode: (t, p) => bifidEncode(t, (p && p.key) || AZ_NO_J, Number((p && p.period) || 5)),
  decode: (t, p) => bifidDecode(t, (p && p.key) || AZ_NO_J, Number((p && p.period) || 5)),
});

register({
  id: "trifid",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "Trifid 三分", desc: "3×3×3 方阵（key 须 27 字符）",
  params: [
    { key: "key", label: "27 字符密钥表", type: "text", default: "ABCDEFGHIJKLMNOPQRSTUVWXYZ." },
    { key: "period", label: "周期", labelKey: "op.trifid.param.period", type: "number", default: 5 },
  ],
  encode: (t, p) => trifidEncode(t, (p && p.key) || "ABCDEFGHIJKLMNOPQRSTUVWXYZ.", Number((p && p.period) || 5)),
  decode: (t, p) => trifidDecode(t, (p && p.key) || "ABCDEFGHIJKLMNOPQRSTUVWXYZ.", Number((p && p.period) || 5)),
});

register({
  id: "polybius", cat: "classic", name: "Polybius 方阵", desc: "5×5（J→I），字母↔坐标对",
  metadataVersion: 1, actionKind: 'cipher', actionVerbs: { encode: 'encrypt', decode: 'decrypt' },
  tags: ['domain:cryptography', 'purpose:confidentiality'],
  params: [{ key: "table", label: "25 字母表", type: "text", default: AZ_NO_J }],
  encode: (t, p) => polybiusEncode(t, p && p.table !== undefined && p.table !== null ? p.table : AZ_NO_J),
  decode: (t, p) => polybiusDecode(t, p && p.table !== undefined && p.table !== null ? p.table : AZ_NO_J),
});

register({
  id: "adfgx",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "ADFGX", desc: "Polybius + 列移位（5×5）",
  params: [
    { key: "table", label: "25 字母表", type: "text", default: AZ_NO_J },
    { key: "key", label: "列移位密钥", type: "text", default: "BATTLE" },
  ],
  encode: (t, p) => adfgxEnc(t, (p && p.table) || AZ_NO_J, (p && p.key) || "BATTLE"),
  decode: (t, p) => adfgxDec(t, (p && p.table) || AZ_NO_J, (p && p.key) || "BATTLE"),
});

register({
  id: "adfgvx",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "ADFGVX", desc: "Polybius + 列移位（6×6 含数字）",
  params: [
    { key: "table", label: "36 字母表", type: "text", default: TABLE_ADFGVX },
    { key: "key", label: "列移位密钥", type: "text", default: "BATTLE" },
  ],
  encode: (t, p) => adfgvxEnc(t, (p && p.table) || TABLE_ADFGVX, (p && p.key) || "BATTLE"),
  decode: (t, p) => adfgvxDec(t, (p && p.table) || TABLE_ADFGVX, (p && p.key) || "BATTLE"),
});

register({
  id: "foursquare",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "classic", name: "FourSquare 四方", desc: "双 25 字母密钥方阵",
  params: [
    { key: "key1", label: "密钥1（25 字母）", type: "text", default: "ZGPTFOIHMUWDRCNYKEQAXVSBL" },
    { key: "key2", label: "密钥2（25 字母）", type: "text", default: "MFNBDCRHSAXYOGVITUEWLQZKP" },
  ],
  encode: (t, p) => fourSquareEncode(t, (p && p.key1) || "ZGPTFOIHMUWDRCNYKEQAXVSBL", (p && p.key2) || "MFNBDCRHSAXYOGVITUEWLQZKP"),
  decode: (t, p) => fourSquareDecode(t, (p && p.key1) || "ZGPTFOIHMUWDRCNYKEQAXVSBL", (p && p.key2) || "MFNBDCRHSAXYOGVITUEWLQZKP"),
});

register({
  id: "graycode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: {"encode":"encode","decode":"decode"},
  tags: ["domain:encoding","data:number"], cat: "classic", name: "格雷码 GrayCode",
  desc: "格雷码 g=n^(n>>1) 三模式：text=文本↔比特格雷串；num=十进制数值↔格雷二进制串（带位宽）；bytes=逐字节 g=b^(b>>1)，文本↔Gray Hex。",
  params: [
    { key: "mode", label: "模式", type: "select", default: "text", options: [
      { value: "text", label: "文本 ↔ 格雷比特串" },
      { value: "num", label: "数值 ↔ 格雷二进制串" },
      { value: "bytes", label: "逐字节 ↔ Gray Hex" },
    ] },
    { key: "bits", label: "位宽（仅 num，补零对齐，0=不定宽）", type: "number", default: 0 },
  ],
  encode: (t, p) => {
    const mode = (p && p.mode) || "text";
    if (mode === "num") return grayNumEncodeC(t, Number((p && p.bits) || 0));
    if (mode === "bytes") return grayBytesEncodeC(t);
    return grayEncode(t);
  },
  decode: (t, p) => {
    const mode = (p && p.mode) || "text";
    if (mode === "num") return grayNumDecodeC(t);
    if (mode === "bytes") return grayBytesDecodeC(t);
    return grayDecode(t);
  },
});

export {
  vigenereEncode, vigenereDecode,
  gronsfeldEncode, gronsfeldDecode,
  beaufort, autoKeyEncode, autoKeyDecode, porta, PORTA_ROWS,
  playfairEncode, playfairDecode,
  hillEncode, hillDecode, parseHillKey, invertMatrixMod,
  affineEncode, affineDecode,
  bifidEncode, bifidDecode,
  trifidEncode, trifidDecode,
  polybiusEncode, polybiusDecode, polyEncrypt, polyDecrypt,
  adfgxEnc, adfgxDec, adfgvxEnc, adfgvxDec,
  nihilistEncode, nihilistDecode, nihilistTable,
  fourSquareEncode, fourSquareDecode,
  columnarEncode, columnarDecode,
  grayEncode, grayDecode,
  AZ_NO_J, AZ_NO_K, TABLE_ADFGVX,
};
