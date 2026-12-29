/*
 * coldWarHandCiphers.js — 冷战与二战手工 / 纸条 / 镂空网格 / 机械步进盘密码（cat:'classic'）。
 *
 * 包含 4 个历史密码算法，均严格按公开权威文献实现，纯前端零外发、100% 确定性、双向严格可逆：
 *
 * 1. secom — SECOM 冷战手工密码（VIC 同源族）
 *    - 权威来源：Dirk Rijmenants《Cipher Machines and Cryptology — SECOM Cipher》
 *      (https://www.ciphermachinesandcryptology.com/en/secom.htm，访问日期 2026-12-07)，
 *      交叉核验 kryptografie.de 与公开算例（口令 "MAKE NEW FRIENDS BUT KEEP THE OLD"）。
 *    - 算法：口令前 20 字母分两半排序编号（1..9, 0=10）→ 逐位模 10 相加得 10 位种子 →
 *      模 10 链式相加（lagged Fibonacci）扩展 50 位（5×10 块）→ 末行排序得 10 位表头 →
 *      三空位跨行棋盘（默认 ESTONIA，空位在第 3/6/9 格，下三行按行标指向列号循环填入剩余字母、
 *      空格 '*' 与数字 1..0）→ 用 (后半口令 + 棋盘表头) mod 10 作列序纵读 50 位块，从末行右起
 *      不重复累加 >9 得两换位宽度（例 12 与 11）→ 先标准列换位，再三角扰乱列换位。
 *
 * 2. rs44 — Rasterschlüssel 44（二战德军 1944 镂空网格换位密码）
 *    - 权威来源：Walter Fricke / OKW《Schlüsselanleitung zum Rasterschlüssel 44》(1944-03)，
 *      Dirk Rijmenants《Rasterschlüssel 44》(https://www.ciphermachinesandcryptology.com/en/rs44.htm，
 *      访问日期 2026-12-07) 与 Wikipedia《Rasterschlüssel 44》。
 *    - 算法：24×25（600 格）镂空模板，每行恰 10 个开放白格与 15 个遮蔽黑格（每张网格容量 240 字母）；
 *      行/列用 1..24 / 1..25 或历史双字母坐标 aa..ee 标记；明文从指定起始坐标（若遇黑格则右移至首个白格）
 *      逐行自左向右循环写入白格；列按随机列序 1..25 自上而下读出，首读列号可直接指定，也可按历史规程
 *      由发报分钟各位和 + 报文长度各位和从起始列右数推导。默认模板为平衡构造的演示日钥表（真实历史日钥
 *      每日更换，无唯一固定表），支持用户完全自定义网格与列序。
 *
 * 3. m138a — 美军 M-138-A / 海军 CSP-845 / CSP-1088 纸条密码装置（1935–1960s）
 *    - 权威来源：Crypto Museum (https://www.cryptomuseum.com/crypto/usa/m94/, .../m138/)、
 *      San Francisco Maritime National Park Association / USS Pampanito Archives
 *      (https://maritime.org/tech/csp845.htm, https://maritime.org/tech/csp488.htm)
 *      与 Wikipedia (M-138-A / M-94)，访问日期 2026-12-07。
 *    - 真实官方纸条表说明：战时 M-138-A / CSP-845 的 100 条机密纸条全表未在公开资料完整释放，
 *      但海军 CSP-1088 明确为装配美军 488 号官方字母表集（25 条，B1..Z25，与 M-94 / CSP-488 同源）
 *      的 M-138-A 纸条板。本实现内置全部 25 条经权威交叉核验的官方 488 号字母表（绝不杜撰），
 *      支持任意选条顺序（不重复，最多兼容自定义 30+ 条）、滑动列偏移 1..25 及自定义纸条集。
 *
 * 4. kryha — Kryha Standard / Liliput 机械步进密码盘（Alexander von Kryha, 1924）
 *    - 权威来源：NSA / William F. Friedman (1933) 与 Lambros D. Callimahos《Military Cryptanalytics Part III》、
 *      John Savard《The Kryha Cryptograph》(http://www.quadibloc.com/crypto/ro0205.htm)、
 *      Crypto Museum (https://www.cryptomuseum.com/crypto/kryha/) 及 Cryptologia 文献，访问日期 2026-12-07。
 *    - 算法：内外两圈 26 字母可替换环（外环明文、内环密文）配不规则步进控制轮；
 *      早期标准型固定 17 扇区齿轮（齿数 3,2,3,1,2,3,2,4,2,6,1,2,1,3,2,1,5 加机械固定偏置 +4），
 *      实效步进序列为 [7,6,7,5,6,7,6,8,6,10,5,6,5,7,6,5,9]，每圈总位移 111 ≡ 7 (mod 26)，
 *      因 gcd(111, 26) = 1，完整多表周期为 17×26 = 442。支持自定义内外环字母表与自定义扇区步进表
 *      （可用于模拟 52 孔可调螺钉版 Standard / Liliput）。
 *
 * 契约：register({id, metadataVersion:1, actionKind:"cipher", actionVerbs:{encode:"encrypt",decode:"decrypt"},
 *                 tags:["domain:cryptography","purpose:confidentiality","data:text"], cat:"classic", ...})。
 */
import { register } from "./registry.js";

const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";

function groupBy5(str) {
  return str.replace(/(.{5})/g, "$1 ").trim();
}

function validatePerm26(raw, label) {
  const s = String(raw == null ? "" : raw).toUpperCase().replace(/\s+/g, "");
  if (s.length !== 26 || !/^[A-Z]{26}$/.test(s) || new Set(s).size !== 26) {
    throw new Error(`${label}必须为 26 个互不相同的 A-Z 字母排列（当前长度 ${s.length}）。`);
  }
  return s;
}

// ============================================================
// 1. SECOM 冷战手工密码（Dirk Rijmenants 规范）
// ============================================================

const SECOM_DEF = {
  phrase: "MAKE NEW FRIENDS BUT KEEP THE OLD",
  mnemonic: "ESTONIA",
};

/** 排序编号：字母按 A..Z，数字按 1..9 < 0（0 视为 10）；并列取先出现；第 10 位记 '0'。 */
function secomRank10(items, isDigit) {
  if (items.length !== 10) {
    throw new Error(`SECOM：排序序列长度须为 10（当前 ${items.length}）。`);
  }
  const indexed = [...items].map((ch, i) => [
    isDigit ? (ch === "0" ? 10 : Number(ch)) : ch.charCodeAt(0),
    i,
  ]);
  indexed.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  const out = new Array(10);
  indexed.forEach(([, orig], rankZero) => {
    out[orig] = String((rankZero + 1) % 10);
  });
  return out.join("");
}

function secomAddMod10(a, b) {
  let out = "";
  for (let i = 0; i < a.length; i++) {
    out += String((Number(a[i]) + Number(b[i])) % 10);
  }
  return out;
}

/** 模 10 链式相加（lagged Fibonacci）：从 10 位种子再生成 count 位（返回不含种子的 count 位）。 */
function secomChainAdd(seed10, count) {
  const d = [...seed10].map(Number);
  for (let i = 0; i < count; i++) {
    d.push((d[i] + d[i + 1]) % 10);
  }
  return d.slice(10).join("");
}

/** SECOM 密钥列序：1 < 2 < ... < 9 < 0（0 视为 10），并列取先出现。 */
function secomKeyOrder(keyDigits) {
  return [...keyDigits]
    .map((c, i) => [c === "0" ? 10 : Number(c), i])
    .sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]))
    .map(([, i]) => i);
}

/**
 * 从 50 位链式相加块右端向左取不重复数字累加至 > 9，依次得两重换位宽度 w1, w2。
 * （Rijmenants 规范：优先消耗末行，若极罕见情形末行不重复非零数字和不足则向左延续至前一行。）
 */
function secomDeriveWidths(block50) {
  const widths = [];
  let cursor = block50.length - 1;
  for (let pass = 0; pass < 2; pass++) {
    let sum = 0;
    const seen = new Set();
    while (sum <= 9 && cursor >= 0) {
      const ch = block50[cursor--];
      if (seen.has(ch)) continue;
      seen.add(ch);
      sum += Number(ch);
    }
    // 极端退化保护（如全零口令流），回退扫描非零位保证宽度 >= 10
    if (sum <= 9) {
      for (let i = block50.length - 1; i >= 0 && sum <= 9; i--) {
        const v = Number(block50[i]);
        if (v > 0) sum += v;
      }
    }
    if (sum <= 9) sum = 10 + pass;
    widths.push(sum);
  }
  if (widths[0] + widths[1] > block50.length) {
    throw new Error(`SECOM：派生换位宽度和（${widths[0]}+${widths[1]}）超过 50 位密钥流。`);
  }
  return widths;
}

/** SECOM 完整密钥派生（保留全部中间结果以便向量对拍）。 */
function deriveSecomKeys(phrase) {
  const letters = [...String(phrase == null ? "" : phrase).toUpperCase()].filter((c) => AZ.includes(c));
  if (letters.length < 20) {
    throw new Error(`SECOM：口令短语至少需要 20 个 A-Z 字母（当前 ${letters.length} 个）。`);
  }
  const h1 = letters.slice(0, 10).join("");
  const h2 = letters.slice(10, 20).join("");
  const e1 = secomRank10(h1, false);
  const e2 = secomRank10(h2, false);
  const seed = secomAddMod10(e1, e2);
  const block = secomChainAdd(seed, 50);
  const rows = [
    block.slice(0, 10),
    block.slice(10, 20),
    block.slice(20, 30),
    block.slice(30, 40),
    block.slice(40, 50),
  ];
  const topRow = secomRank10(rows[4], true);
  const blockKey = secomAddMod10(e2, topRow);
  const colOrder = secomKeyOrder(blockKey);
  let keyStream = "";
  for (const c of colOrder) {
    for (let r = 0; r < 5; r++) keyStream += block[r * 10 + c];
  }
  const widths = secomDeriveWidths(block);
  const k1 = keyStream.slice(0, widths[0]);
  const k2 = keyStream.slice(widths[0], widths[0] + widths[1]);
  return { h1, h2, e1, e2, seed, block, rows, topRow, blockKey, keyStream, widths, k1, k2 };
}

/**
 * 构造 SECOM 三空位跨行棋盘：
 * - 表头 = topRow（10 个互异数字）。
 * - 高频行：7 个互异字母（默认 ESTONIA）填入第 1,2,4,5,7,8,10 格，第 3,6,9 格（索引 2,5,8）留空。
 * - 空位正上方三个表头数字 p0, p1, p2 依次作下三行行标。
 * - 下三行内容分别为：前 10 个剩余字母、后 9 个剩余字母 + '*'（空格）、数字 '1234567890'。
 * - 每行从行标数字指向的列位置（1..9 对应列索引 0..8，0 对应第 10 列索引 9）起循环填入。
 */
function buildSecomCheckerboard(topRow, mnemonic) {
  const mn = [...String(mnemonic == null ? "" : mnemonic).toUpperCase()].filter((c) => AZ.includes(c));
  if (mn.length !== 7 || new Set(mn).size !== 7) {
    throw new Error(`SECOM：高频字母须为 7 个互不相同的 A-Z 字母（当前 "${mnemonic}"）。`);
  }
  const blankCols = [2, 5, 8];
  const blankSet = new Set(blankCols);
  const prefixes = blankCols.map((c) => topRow[c]);
  const used = new Set(mn);
  const rest = [...AZ].filter((c) => !used.has(c)); // 19 个剩余字母
  const lowerSources = [
    rest.slice(0, 10),
    [...rest.slice(10), "*"], // '*' 表示单词间空格
    [..."1234567890"],
  ];

  const codeOf = new Map();
  const cellOf = new Map();
  const topCells = new Array(10).fill("");
  let mIdx = 0;
  for (let c = 0; c < 10; c++) {
    if (blankSet.has(c)) continue;
    const ch = mn[mIdx++];
    topCells[c] = ch;
    codeOf.set(ch, topRow[c]);
    cellOf.set(topRow[c], ch);
  }

  const lowerRows = [];
  for (let r = 0; r < 3; r++) {
    const prefix = prefixes[r];
    const startCol = prefix === "0" ? 9 : Number(prefix) - 1;
    const rowCells = new Array(10);
    for (let k = 0; k < 10; k++) {
      const col = (startCol + k) % 10;
      const sym = lowerSources[r][k];
      rowCells[col] = sym;
      const code = prefix + topRow[col];
      codeOf.set(sym, code);
      cellOf.set(code, sym);
    }
    lowerRows.push({ prefix, cells: rowCells });
  }
  return { topRow, prefixes, topCells, lowerRows, codeOf, cellOf };
}

function secomCheckerboardEncode(text, board) {
  const src = String(text == null ? "" : text).toUpperCase();
  let out = "";
  for (const ch of src) {
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      out += board.codeOf.get("*");
      continue;
    }
    if (ch === "*") {
      out += board.codeOf.get("*");
      continue;
    }
    if (!board.codeOf.has(ch)) {
      throw new Error(`SECOM：输入含不支持的字符 "${ch}"（仅支持 A-Z、0-9 与空格）。`);
    }
    out += board.codeOf.get(ch);
  }
  return out;
}

function secomCheckerboardDecode(digits, board) {
  let out = "";
  let i = 0;
  while (i < digits.length) {
    const one = digits[i];
    const sym1 = board.cellOf.get(one);
    if (sym1 != null) {
      out += sym1 === "*" ? " " : sym1;
      i += 1;
      continue;
    }
    if (i + 1 >= digits.length) {
      throw new Error(`SECOM：密文末尾出现未闭合的跨行前缀数字 "${one}"。`);
    }
    const two = digits.slice(i, i + 2);
    const sym2 = board.cellOf.get(two);
    if (sym2 == null) {
      throw new Error(`SECOM：密文在位置 ${i} 出现无效棋盘编码 "${two}"。`);
    }
    out += sym2 === "*" ? " " : sym2;
    i += 2;
  }
  return out;
}

/** SECOM 标准列换位（第一换位）。 */
function secomColumnarTranspose(digits, key, decode) {
  const n = digits.length;
  if (n === 0) return "";
  const W = key.length;
  const order = secomKeyOrder(key);
  const rows = Math.ceil(n / W);
  const lastLen = ((n - 1) % W) + 1;
  if (!decode) {
    const grid = Array.from({ length: rows }, () => new Array(W).fill(""));
    let p = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < W; c++) {
        if (p < n) grid[r][c] = digits[p++];
      }
    }
    let out = "";
    for (const c of order) {
      for (let r = 0; r < rows; r++) if (grid[r][c]) out += grid[r][c];
    }
    return out;
  }
  const grid = Array.from({ length: rows }, () => new Array(W).fill(""));
  let p = 0;
  for (const c of order) {
    const len = c < lastLen ? rows : rows - 1;
    for (let r = 0; r < len; r++) grid[r][c] = digits[p++];
  }
  let out = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < W; c++) if (grid[r][c]) out += grid[r][c];
  }
  return out;
}

/**
 * SECOM 三角扰乱列换位（第二换位）：
 * - 三角区 k（k=0,1,2...）：起点行 startRow，起点列 tCol = order[k % W]；
 *   在第 startRow+d 行（0 <= d < W - tCol）覆盖列 [tCol+d .. W-1]；
 *   每结束一个三角区后留 1 个完整常规行，再从 order[(k+1) % W] 开启下一个三角区。
 * - 加密：先逐行填常规区，再逐行填三角区；按密钥列序逐列自上而下读出。
 * - 解密：按密钥列序逐列填回有效格；先逐行读常规区，再逐行读三角区。
 */
function secomDisruptedTranspose(digits, key, decode) {
  const n = digits.length;
  if (n === 0) return "";
  const W = key.length;
  const order = secomKeyOrder(key);
  const rows = Math.ceil(n / W);
  const rowWidth = (r) => (r === rows - 1 ? n - (rows - 1) * W : W);

  // 预计算三角区掩码
  const isTri = Array.from({ length: rows }, () => new Array(W).fill(false));
  let startRow = 0;
  let triIdx = 0;
  while (startRow < rows) {
    const tCol = order[triIdx % W];
    const height = W - tCol;
    for (let d = 0; d < height && startRow + d < rows; d++) {
      for (let c = tCol + d; c < W; c++) {
        isTri[startRow + d][c] = true;
      }
    }
    startRow += height + 1; // 两个三角区之间隔一整行常规区
    triIdx++;
  }

  const normalCells = [];
  const triCells = [];
  for (let r = 0; r < rows; r++) {
    const rw = rowWidth(r);
    for (let c = 0; c < rw; c++) {
      if (isTri[r][c]) triCells.push([r, c]);
      else normalCells.push([r, c]);
    }
  }
  const fillOrder = normalCells.concat(triCells);

  if (!decode) {
    const grid = Array.from({ length: rows }, () => new Array(W).fill(""));
    for (let i = 0; i < n; i++) {
      const [r, c] = fillOrder[i];
      grid[r][c] = digits[i];
    }
    let out = "";
    for (const c of order) {
      for (let r = 0; r < rows; r++) if (grid[r][c]) out += grid[r][c];
    }
    return out;
  }

  const grid = Array.from({ length: rows }, () => new Array(W).fill(""));
  let p = 0;
  for (const c of order) {
    for (let r = 0; r < rows; r++) {
      if (c < rowWidth(r)) grid[r][c] = digits[p++];
    }
  }
  let out = "";
  for (const [r, c] of fillOrder) out += grid[r][c];
  return out;
}

function secomEncode(text, p = {}) {
  const phrase = p && p.phrase != null ? p.phrase : SECOM_DEF.phrase;
  const mnemonic = p && p.mnemonic != null ? p.mnemonic : SECOM_DEF.mnemonic;
  const keys = deriveSecomKeys(phrase);
  const board = buildSecomCheckerboard(keys.topRow, mnemonic);
  const src = String(text == null ? "" : text);
  if (src.length === 0) return "";
  const plaincode = secomCheckerboardEncode(src, board);
  const t1 = secomColumnarTranspose(plaincode, keys.k1, false);
  const t2 = secomDisruptedTranspose(t1, keys.k2, false);
  return groupBy5(t2);
}

function secomDecode(text, p = {}) {
  const phrase = p && p.phrase != null ? p.phrase : SECOM_DEF.phrase;
  const mnemonic = p && p.mnemonic != null ? p.mnemonic : SECOM_DEF.mnemonic;
  const keys = deriveSecomKeys(phrase);
  const board = buildSecomCheckerboard(keys.topRow, mnemonic);
  const raw = String(text == null ? "" : text);
  if (raw.trim().length === 0) return "";
  for (const ch of raw) {
    if (!DIGITS.includes(ch) && !/\s/.test(ch)) {
      throw new Error(`SECOM：密文仅允许数字与空白（遇到 "${ch}"）。`);
    }
  }
  const digits = raw.replace(/\s+/g, "");
  const t1 = secomDisruptedTranspose(digits, keys.k2, true);
  const plaincode = secomColumnarTranspose(t1, keys.k1, true);
  return secomCheckerboardDecode(plaincode, board);
}

register({
  id: "secom",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "SECOM 冷战手工密码",
  desc: "VIC 同源冷战手写密码：20 字母口令模 10 链式相加派生密钥流 → 三空位 ESTONIA 跨行棋盘（支持字母/数字/空格）→ 标准列换位 + 三角扰乱双换位",
  params: [
    {
      sensitive: true,
      key: "phrase",
      label: "口令短语（≥20 字母）",
      type: "password",
      default: SECOM_DEF.phrase,
      placeholder: "至少 20 个英文字母，如 MAKE NEW FRIENDS BUT KEEP THE OLD",
    },
    {
      key: "mnemonic",
      label: "高频字母（7 个互异字母）",
      type: "text",
      default: SECOM_DEF.mnemonic,
      placeholder: "默认 ESTONIA",
    },
  ],
  encode: secomEncode,
  decode: secomDecode,
});

// ============================================================
// 2. RS44 — Rasterschlüssel 44（二战德军 1944 镂空网格密码）
// ============================================================

// 演示用标准 24×25 RS44 镂空网格（每行恰 10 个开放格 '.' 与 15 个遮蔽格 '#'，共 240 开放格，
// 每列 9..10 个开放格；真实历史日钥每日更换，用户可自定义完整网格与列序）。
const DEFAULT_RS44_STENCIL_ROWS = [
  "####.#####...##.##....##.",
  ".####.##.##.#.##.####....",
  "#....#.##.#..####.###.###",
  "##..####.###..#.##.##..#.",
  "#.#..##...#####.##.####..",
  "..##.#.######...#.##.##.#",
  "....#######.##.#..##.#.##",
  ".###.##...##.#..##..#####",
  "..####...###.####..####..",
  "##..#..##.##.#..#.##.####",
  ".##.#..#...###########...",
  "#..##.###..##..#.###..###",
  "##....###..###.####.##..#",
  ".#.##....##.#.########..#",
  ".#.#.####.#.#..#.#..#####",
  "#.##..#.##.###.##.#..###.",
  "#.##.#####....##.#..###.#",
  "###.##..##.#..#.#.###.##.",
  "..####.#..#...#.###.#####",
  "###..##.###.#.#..##.##..#",
  "###.#.#..##.##.#..##.###.",
  "##.####.#..#.###...#..###",
  "#..##..#.#.###.###.##..##",
  ".####...##.#####.##....##",
];
const DEFAULT_RS44_STENCIL = DEFAULT_RS44_STENCIL_ROWS.join("\n");
const DEFAULT_RS44_COL_ORDER = "14,3,22,8,19,1,25,11,6,17,24,4,15,9,21,2,18,12,7,23,5,16,20,10,13";

// 历史 RS44 双字母坐标表（a..e 组合共 25 个：aa=1 .. ed=24, ee=25）
const RS44_DIGRAPHS = [];
for (const a of "abcde") {
  for (const b of "abcde") RS44_DIGRAPHS.push(a + b);
}

function parseRs44Stencil(raw) {
  const lines = String(raw == null ? "" : raw)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ""))
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error(`RS44：镂空网格至少需要 2 行（当前 ${lines.length} 行）。`);
  }
  const cols = lines[0].length;
  if (cols < 2) {
    throw new Error(`RS44：镂空网格每行至少需要 2 列（当前 ${cols} 列）。`);
  }
  const grid = [];
  let openCount = 0;
  for (let r = 0; r < lines.length; r++) {
    if (lines[r].length !== cols) {
      throw new Error(`RS44：镂空网格第 ${r + 1} 行长度 ${lines[r].length} 与首行 ${cols} 不一致。`);
    }
    const row = new Array(cols);
    for (let c = 0; c < cols; c++) {
      const ch = lines[r][c];
      if (ch === "." || ch === "0" || ch === "O" || ch === "o" || ch === "_") {
        row[c] = true;
        openCount++;
      } else if (ch === "#" || ch === "1" || ch === "X" || ch === "x") {
        row[c] = false;
      } else {
        throw new Error(`RS44：镂空网格含非法字符 "${ch}"（请用 '.' 表示开放白格，'#' 表示遮蔽黑格）。`);
      }
    }
    grid.push(row);
  }
  if (openCount === 0) {
    throw new Error("RS44：镂空网格不含任何开放格。");
  }
  return { grid, rows: lines.length, cols, openCount };
}

function parseRs44ColOrder(raw, cols) {
  const parts = String(raw == null ? "" : raw)
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (parts.length !== cols) {
    throw new Error(`RS44：列读出序须含 ${cols} 个数字（当前 ${parts.length} 个）。`);
  }
  const seen = new Set();
  const order = parts.map((tok) => {
    if (!/^\d+$/.test(tok)) throw new Error(`RS44：列号 "${tok}" 非正整数。`);
    const n = Number(tok);
    if (!Number.isInteger(n) || n < 1 || n > cols) {
      throw new Error(`RS44：列号 ${n} 越界（须在 1..${cols} 内）。`);
    }
    if (seen.has(n)) throw new Error(`RS44：列号 ${n} 重复。`);
    seen.add(n);
    return n;
  });
  return order;
}

function parseRs44Coord(raw, max, label) {
  const s = String(raw == null ? "1" : raw).trim().toLowerCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      throw new Error(`RS44：${label} ${n} 越界（须在 1..${max} 内）。`);
    }
    return n - 1;
  }
  const idx = RS44_DIGRAPHS.indexOf(s);
  if (idx >= 0 && idx < max) return idx;
  throw new Error(`RS44：${label} "${raw}" 非法（须为 1..${max} 或双字母坐标 aa..${RS44_DIGRAPHS[Math.min(max, 25) - 1]}）。`);
}

function digitSum(n) {
  let s = 0;
  for (const ch of String(Math.abs(n))) s += Number(ch);
  return s;
}

/** 按 RS44 规则收集自 (startRow, startCol) 起循环扫描全部开放白格坐标。 */
function rs44OpenSequence(stencil, startRow, startCol) {
  const { grid, rows, cols } = stencil;
  const total = rows * cols;
  const startLinear = startRow * cols + startCol;
  const seq = [];
  for (let step = 0; step < total; step++) {
    const pos = (startLinear + step) % total;
    const r = Math.floor(pos / cols);
    const c = pos % cols;
    if (grid[r][c]) seq.push([r, c]);
  }
  return seq;
}

/** 计算本块的首读列号（1..cols）：指定分钟时按 OKW 规程 (分钟各位和 + 块长各位和) 从起始列右数。 */
function rs44ResolveFirstColNum(colOrder, startCol, blockLen, readStart, minutesRaw) {
  const cols = colOrder.length;
  const minStr = String(minutesRaw == null ? "" : minutesRaw).trim();
  if (minStr !== "") {
    if (!/^\d+$/.test(minStr)) {
      throw new Error(`RS44：发报分钟须为 0..59 的整数（当前 "${minutesRaw}"）。`);
    }
    const mins = Number(minStr);
    if (!Number.isInteger(mins) || mins < 0 || mins > 59) {
      throw new Error(`RS44：发报分钟须在 0..59 范围内（当前 ${mins}）。`);
    }
    const shift = digitSum(mins) + digitSum(blockLen);
    const targetPhysCol = (startCol + shift) % cols;
    return colOrder[targetPhysCol];
  }
  const rs = Number(readStart);
  if (!Number.isInteger(rs) || rs < 1 || rs > cols) {
    throw new Error(`RS44：首读列号须为 1..${cols} 的整数（当前 "${readStart}"）。`);
  }
  return rs;
}

/** 对单个不超过网格容量（默认 240）的字母块做 RS44 加密或解密。 */
function rs44BlockProcess(letters, stencil, colOrder, startRow, startCol, readStart, minutesRaw, decode) {
  const { rows, cols } = stencil;
  const openSeq = rs44OpenSequence(stencil, startRow, startCol);
  const usedCells = openSeq.slice(0, letters.length);
  const occupied = Array.from({ length: rows }, () => new Array(cols).fill(false));
  for (const [r, c] of usedCells) occupied[r][c] = true;

  // 列号 1..cols → 物理列索引
  const physOfNum = new Array(cols + 1);
  for (let c = 0; c < cols; c++) physOfNum[colOrder[c]] = c;

  const firstNum = rs44ResolveFirstColNum(colOrder, startCol, letters.length, readStart, minutesRaw);
  const readCols = [];
  for (let k = 0; k < cols; k++) {
    const num = ((firstNum - 1 + k) % cols) + 1;
    readCols.push(physOfNum[num]);
  }

  const mat = Array.from({ length: rows }, () => new Array(cols).fill(""));
  if (!decode) {
    for (let i = 0; i < letters.length; i++) {
      const [r, c] = usedCells[i];
      mat[r][c] = letters[i];
    }
    let out = "";
    for (const c of readCols) {
      for (let r = 0; r < rows; r++) {
        if (occupied[r][c]) out += mat[r][c];
      }
    }
    return out;
  }

  let p = 0;
  for (const c of readCols) {
    for (let r = 0; r < rows; r++) {
      if (occupied[r][c]) mat[r][c] = letters[p++];
    }
  }
  let out = "";
  for (const [r, c] of usedCells) out += mat[r][c];
  return out;
}

function rs44Run(text, p = {}, decode = false) {
  const stencil = parseRs44Stencil(p && p.stencil != null ? p.stencil : DEFAULT_RS44_STENCIL);
  const colOrder = parseRs44ColOrder(p && p.colOrder != null ? p.colOrder : DEFAULT_RS44_COL_ORDER, stencil.cols);
  const startRow = parseRs44Coord(p && p.startRow != null ? p.startRow : "1", stencil.rows, "起始行");
  const startCol = parseRs44Coord(p && p.startCol != null ? p.startCol : "1", stencil.cols, "起始列");
  const readStart = p && p.readStart != null ? p.readStart : 1;
  const minutesRaw = p && p.minutes != null ? p.minutes : "";

  const src = String(text == null ? "" : text);
  if (src.trim().length === 0) return "";

  let letters;
  if (!decode) {
    letters = [...src.toUpperCase()].filter((c) => AZ.includes(c)).join("");
    if (letters.length === 0) {
      throw new Error("RS44：输入不含任何 A-Z 字母。");
    }
  } else {
    const cleaned = src.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]+$/.test(cleaned)) {
      throw new Error("RS44：密文仅允许 A-Z 字母与空白。");
    }
    letters = cleaned;
  }

  const cap = stencil.openCount;
  let result = "";
  for (let off = 0; off < letters.length; off += cap) {
    const chunk = letters.slice(off, off + cap);
    result += rs44BlockProcess(chunk, stencil, colOrder, startRow, startCol, readStart, minutesRaw, decode);
  }
  return decode ? result : groupBy5(result);
}

register({
  id: "rs44",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "RS44 镂空网格密码",
  desc: "二战德军 1944 Rasterschlüssel 44：24×25 镂空模板（每行 10 开放白格）自起始坐标循环填入，按日钥列序与可选发报分钟偏置纵列读出",
  params: [
    {
      key: "stencil",
      label: "镂空网格（.=开放 #=遮蔽，默认 24×25 演示表）",
      type: "textarea",
      default: DEFAULT_RS44_STENCIL,
    },
    {
      sensitive: true,
      key: "colOrder",
      label: "列读出序（1..N 排列，逗号分隔）",
      type: "text",
      default: DEFAULT_RS44_COL_ORDER,
    },
    {
      key: "startRow",
      label: "起始行（1..24 或双字母 aa..ed）",
      type: "text",
      default: "1",
    },
    {
      key: "startCol",
      label: "起始列（1..25 或双字母 aa..ee）",
      type: "text",
      default: "1",
    },
    {
      key: "readStart",
      label: "首读列号（1..25，未填发报分钟时生效）",
      type: "number",
      default: 1,
    },
    {
      key: "minutes",
      label: "发报分钟（0..59，留空按首读列号）",
      type: "text",
      default: "",
      placeholder: "留空直接用首读列号；填 0..59 按历史规程推导",
    },
  ],
  encode: (t, p) => rs44Run(t, p, false),
  decode: (t, p) => rs44Run(t, p, true),
});

// ============================================================
// 3. M-138-A / CSP-845 / CSP-1088 美军纸条密码装置
// ============================================================

// 真实官方美军信号兵团 / 海军 488 号字母表集（25 条，B1..Z25）：
// 原用于 M-94 / CSP-488 圆柱，并作为平铺纸条集（Alphabet Set No. 488）配发给
// M-138 / M-138-A / CSP-1088 纸条密码板。
// 来源交叉核验：Crypto Museum (cryptomuseum.com/crypto/usa/m94/)、
// USS Pampanito / maritime.org (csp488.htm / csp845.htm)、Wikipedia (M-94 / M-138-A)，2026-12-07。
const OFFICIAL_M138A_SET488_STRIPS = [
  "ABCEIGDJFVUYMHTQKZOLRXSPWN", // 01 / B1
  "ACDEHFIJKTLMOUVYGZNPQXRWSB", // 02 / C2
  "ADKOMJUBGEPHSCZINXFYQRTVWL", // 03 / D3
  "AEDCBIFGJHLKMRUOQVPTNWYXZS", // 04 / E4
  "AFNQUKDOPITJBRHCYSLWEMZVXG", // 05 / F5
  "AGPOCIXLURNDYZHWBJSQFKVMET", // 06 / G6
  "AHXJEZBNIKPVROGSYDULCFMQTW", // 07 / H7
  "AIHPJOBWKCVFZLQERYNSUMGTDX", // 08 / I8
  "AJDSKQOIVTZEFHGYUNLPMBXWCR", // 09 / J9
  "AKELBDFJGHONMTPRQSVZUXYWIC", // 10 / K10
  "ALTMSXVQPNOHUWDIZYCGKRFBEJ", // 11 / L11
  "AMNFLHQGCUJTBYPZKXISRDVEWO", // 12 / M12
  "ANCJILDHBMKGXUZTSWQYVORPFE", // 13 / N13
  "AODWPKJVIUQHZCTXBLEGNYRSMF", // 14 / O14
  "APBVHIYKSGUENTCXOWFQDRLJZM", // 15 / P15
  "AQJNUBTGIMWZRVLXCSHDEOKFPY", // 16 / Q16
  "ARMYOFTHEUSZJXDPCWGQIBKLNV", // 17 / R17 ("ARMY OF THE US")
  "ASDMCNEQBOZPLGVJRKYTFUIWXH", // 18 / S18
  "ATOJYLFXNGWHVCMIRBSEKUPDZQ", // 19 / T19
  "AUTRZXQLYIOVBPESNHJWMDGFCK", // 20 / U20
  "AVNKHRGOXEYBFSJMUDQCLZWTIP", // 21 / V21
  "AWVSFDLIEBHKNRJQZGMXPUCOTY", // 22 / W22
  "AXKWREVDTUFOYHMLSIQNJCPGBZ", // 23 / X23
  "AYJPXMVKBQWUGLOSTECHNZFRID", // 24 / Y24
  "AZDNBUHYFWJLVGRCQMPSOEXTKI", // 25 / Z25
];
const DEFAULT_M138A_STRIPS_TEXT = OFFICIAL_M138A_SET488_STRIPS.join("\n");
const DEFAULT_M138A_ORDER = Array.from({ length: 25 }, (_, i) => String(i + 1)).join(",");

/** 解析纸条集：每行一条（可选前导编号如 "01:" 或 "B1:"），支持 26 字母或实体 52 字母双印纸条。 */
function parseM138aStrips(raw) {
  const lines = String(raw == null ? "" : raw)
    .split(/[\r\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    throw new Error("M-138-A：纸条字母表为空，至少需要 1 条 26 字母排列。");
  }
  return lines.map((line, i) => {
    const stripped = line.replace(/^[A-Za-z0-9_-]{1,5}\s*[:|]\s*/, "").toUpperCase().replace(/\s+/g, "");
    let alpha = stripped;
    if (stripped.length === 52 && stripped.slice(0, 26) === stripped.slice(26)) {
      alpha = stripped.slice(0, 26);
    }
    return validatePerm26(alpha, `M-138-A 第 ${i + 1} 条纸条`);
  });
}

/** 解析选条顺序：接受 1..N 编号、零补齐 01..25 或历史标签 B1..Z25，禁止重复选同一条实体纸条。 */
function parseM138aOrder(raw, stripCount) {
  const toks = String(raw == null ? "" : raw)
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (toks.length === 0) {
    throw new Error("M-138-A：纸条序号顺序不能为空。");
  }
  const seen = new Set();
  return toks.map((tok) => {
    const up = tok.toUpperCase();
    let num;
    if (/^\d+$/.test(up)) {
      num = Number(up);
    } else if (/^[B-Z](\d{1,2})$/.test(up)) {
      num = Number(up.slice(1));
    } else {
      throw new Error(`M-138-A：无效纸条标识 "${tok}"（请填 1..${stripCount} 或 B1..Z25）。`);
    }
    if (!Number.isInteger(num) || num < 1 || num > stripCount) {
      throw new Error(`M-138-A：纸条编号 ${num} 越界（可用 1..${stripCount}）。`);
    }
    if (seen.has(num)) {
      throw new Error(`M-138-A：纸条编号 ${num} 重复（每条实体纸条只能装入槽位一次）。`);
    }
    seen.add(num);
    return num - 1;
  });
}

function m138aRun(text, p = {}, decode = false) {
  const strips = parseM138aStrips(p && p.strips != null ? p.strips : DEFAULT_M138A_STRIPS_TEXT);
  const order = parseM138aOrder(p && p.order != null ? p.order : DEFAULT_M138A_ORDER, strips.length);
  const offset = Number(p && p.offset != null ? p.offset : 5);
  if (!Number.isInteger(offset) || offset < 1 || offset > 25) {
    throw new Error(`M-138-A：滑动列偏移须为 1..25 的整数（当前 "${p && p.offset}"）。`);
  }
  const group5 = Boolean(p && p.group5);

  const src = String(text == null ? "" : text);
  if (src.trim().length === 0) return "";

  let letters;
  if (!decode) {
    letters = [...src.toUpperCase()].filter((c) => AZ.includes(c)).join("");
    if (letters.length === 0) throw new Error("M-138-A：输入不含任何 A-Z 字母。");
  } else {
    const cleaned = src.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]+$/.test(cleaned)) {
      throw new Error("M-138-A：密文仅允许 A-Z 字母与空白。");
    }
    letters = cleaned;
  }

  const slotCount = order.length;
  let out = "";
  for (let i = 0; i < letters.length; i++) {
    const strip = strips[order[i % slotCount]];
    const idx = strip.indexOf(letters[i]);
    const nextIdx = decode ? (idx - offset + 26) % 26 : (idx + offset) % 26;
    out += strip[nextIdx];
  }
  return !decode && group5 ? groupBy5(out) : out;
}

register({
  id: "m138a",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "M-138-A 美军纸条密码",
  desc: "美军 M-138-A / 海军 CSP-845 / CSP-1088 滑条密码装置：内置真实官方 488 号 25 条字母表，支持自定义选条排序、滑动列偏移 1..25 与自定义纸条集",
  params: [
    {
      sensitive: true,
      key: "order",
      label: "纸条顺序（1..N，逗号分隔，不可重复）",
      type: "text",
      default: DEFAULT_M138A_ORDER,
      placeholder: "如 17,4,12,1,25,8,19,3,14,22",
    },
    {
      key: "offset",
      label: "滑动列偏移（1..25）",
      type: "number",
      default: 5,
    },
    {
      key: "strips",
      label: "纸条字母表（每行 26 字母排列；默认官方 488 号 25 条）",
      type: "textarea",
      default: DEFAULT_M138A_STRIPS_TEXT,
    },
    {
      key: "group5",
      label: "加密输出按 5 字母分组",
      type: "bool",
      default: false,
    },
  ],
  encode: (t, p) => m138aRun(t, p, false),
  decode: (t, p) => m138aRun(t, p, true),
});

// ============================================================
// 4. Kryha Standard / Liliput 机械步进密码盘（1924）
// ============================================================

// 权威公开 Kryha Standard 经典 17 扇区步进序列（齿数 3,2,3,1,2,3,2,4,2,6,1,2,1,3,2,1,5 + 机械偏置 4）：
// 总位移 sum = 111 ≡ 7 (mod 26)，gcd(111, 26) = 1 → 完整周期 17×26 = 442。
// 来源：NSA / Callimahos、Quadibloc (ro0205.htm)、Crypto Museum、Cryptologia，访问日期 2026-12-07。
const KRYHA_STANDARD_17_STEPS = [7, 6, 7, 5, 6, 7, 6, 8, 6, 10, 5, 6, 5, 7, 6, 5, 9];
const DEFAULT_KRYHA_SECTORS = KRYHA_STANDARD_17_STEPS.join(",");

function parseKryhaSectors(raw) {
  const toks = String(raw == null ? "" : raw)
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (toks.length === 0) {
    throw new Error("Kryha：步进轮扇区表不能为空。");
  }
  return toks.map((t) => {
    if (!/^\d+$/.test(t)) throw new Error(`Kryha：扇区步进值 "${t}" 非正整数。`);
    const n = Number(t);
    if (!Number.isInteger(n) || n < 1 || n > 25) {
      throw new Error(`Kryha：扇区步进值 ${n} 越界（须在 1..25 内）。`);
    }
    return n;
  });
}

function kryhaPeriod(sectors) {
  const sum = sectors.reduce((a, b) => a + b, 0);
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(sum % 26, 26);
  return sectors.length * (26 / g);
}

function kryhaRun(text, p = {}, decode = false) {
  const outer = validatePerm26(p && p.outer != null ? p.outer : AZ, "Kryha 外环字母表");
  const inner = validatePerm26(p && p.inner != null ? p.inner : AZ, "Kryha 内环字母表");
  const sectors = parseKryhaSectors(p && p.sectors != null ? p.sectors : DEFAULT_KRYHA_SECTORS);

  const startShift = Number(p && p.startShift != null ? p.startShift : 0);
  if (!Number.isInteger(startShift) || startShift < 0 || startShift > 25) {
    throw new Error(`Kryha：初始环位偏移须为 0..25 的整数（当前 "${p && p.startShift}"）。`);
  }
  const startSector = Number(p && p.startSector != null ? p.startSector : 1);
  if (!Number.isInteger(startSector) || startSector < 1 || startSector > sectors.length) {
    throw new Error(`Kryha：起始扇区须为 1..${sectors.length} 的整数（当前 "${p && p.startSector}"）。`);
  }
  const stepBefore = Boolean(p && p.stepBefore);

  const src = String(text == null ? "" : text);
  if (src.length === 0) return "";

  let shift = startShift;
  let secIdx = startSector - 1;
  let out = "";
  for (const ch of src) {
    const up = ch.toUpperCase();
    if (!AZ.includes(up)) {
      // 非 A-Z 字符原样透传且不触发杠杆步进
      out += ch;
      continue;
    }
    if (stepBefore) {
      shift = (shift + sectors[secIdx]) % 26;
      secIdx = (secIdx + 1) % sectors.length;
    }
    if (!decode) {
      const pIdx = outer.indexOf(up);
      out += inner[(pIdx + shift) % 26];
    } else {
      const cIdx = inner.indexOf(up);
      out += outer[(cIdx - shift + 26) % 26];
    }
    if (!stepBefore) {
      shift = (shift + sectors[secIdx]) % 26;
      secIdx = (secIdx + 1) % sectors.length;
    }
  }
  return out;
}

register({
  id: "kryha",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "Kryha 机械步进密码盘",
  desc: "Alexander von Kryha (1924) Standard / Liliput 机械步进密码机：内外双 26 字母环配经典 17 扇区不规则控制轮（周期 442），支持自定义内外环与 52 孔可调扇区序列",
  params: [
    {
      key: "outer",
      label: "外环字母表（明文环，26 字母排列）",
      type: "text",
      default: AZ,
    },
    {
      sensitive: true,
      key: "inner",
      label: "内环字母表（密文环，26 字母排列）",
      type: "text",
      default: AZ,
    },
    {
      key: "sectors",
      label: "控制轮扇区步进表（默认经典 17 扇区）",
      type: "text",
      default: DEFAULT_KRYHA_SECTORS,
      placeholder: "逗号分隔 1..25 整数，默认 7,6,7,5,6,7,6,8,6,10,5,6,5,7,6,5,9",
    },
    {
      key: "startShift",
      label: "初始环位偏移（0..25）",
      type: "number",
      default: 0,
    },
    {
      key: "startSector",
      label: "起始扇区（1 起）",
      type: "number",
      default: 1,
    },
    {
      key: "stepBefore",
      label: "先步进再代换（默认代换后步进）",
      type: "bool",
      default: false,
    },
  ],
  encode: (t, p) => kryhaRun(t, p, false),
  decode: (t, p) => kryhaRun(t, p, true),
});

export {
  // SECOM
  SECOM_DEF,
  secomRank10,
  secomAddMod10,
  secomChainAdd,
  secomKeyOrder,
  secomDeriveWidths,
  deriveSecomKeys,
  buildSecomCheckerboard,
  secomCheckerboardEncode,
  secomCheckerboardDecode,
  secomColumnarTranspose,
  secomDisruptedTranspose,
  secomEncode,
  secomDecode,
  // RS44
  DEFAULT_RS44_STENCIL_ROWS,
  DEFAULT_RS44_STENCIL,
  DEFAULT_RS44_COL_ORDER,
  RS44_DIGRAPHS,
  parseRs44Stencil,
  parseRs44ColOrder,
  parseRs44Coord,
  rs44OpenSequence,
  rs44ResolveFirstColNum,
  rs44Run,
  // M-138-A
  OFFICIAL_M138A_SET488_STRIPS,
  DEFAULT_M138A_STRIPS_TEXT,
  DEFAULT_M138A_ORDER,
  parseM138aStrips,
  parseM138aOrder,
  m138aRun,
  // Kryha
  KRYHA_STANDARD_17_STEPS,
  DEFAULT_KRYHA_SECTORS,
  parseKryhaSectors,
  kryhaPeriod,
  kryhaRun,
};
