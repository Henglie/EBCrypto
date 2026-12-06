/* Latin-square parsing and bounded completion. Each symbol occurs exactly once
 * per row and column; there is no Sudoku box constraint. Definition and cyclic
 * construction: https://www.dcode.fr/carre-latin . The solver uses minimum-domain
 * backtracking and returns one completion, without claiming uniqueness. */

const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };

export function parseLatinGrid(text) {
  const raw = String(text ?? "");
  if (raw.length > 8192) fail("LATIN_LIMIT", "拉丁方输入过长（最多 8192 字符）");
  const source = raw.trim();
  const lines = source.split(/\r?\n|;/).map(line => line.trim()).filter(Boolean);
  const n = lines.length;
  if (n < 2 || n > 12) fail("LATIN_SIZE", "需要 n×n 网格（n=2..12），空格用 _、. 或 0");
  const rows = lines.map(line => /[\s,]/.test(line) ? line.split(/[\s,]+/).filter(Boolean) : [...line]);
  if (!rows.every(row => row.length === n)) fail("LATIN_SHAPE", "需要 " + n + " 行 " + n + " 列；多位数字之间用空格或逗号分隔");
  const givens = rows.flat().filter(value => !["_", ".", "0"].includes(value));
  const alphabetic = givens.length > 0 && givens.every(value => /^[A-L]$/i.test(value));
  return rows.map(row => row.map(value => {
    if (["_", ".", "0"].includes(value)) return 0;
    let number;
    if (/^[A-L]$/i.test(value)) number = value.toUpperCase().charCodeAt(0) - (alphabetic ? 64 : 55);
    else if (/^(?:[1-9]|1[0-2])$/.test(value)) number = Number(value);
    else fail("LATIN_TOKEN", "拉丁方含非法符号「" + value + "」");
    if (number < 1 || number > n) fail("LATIN_VALUE", "拉丁方给定数字须为 1.." + n);
    return number;
  }));
}

export function completeLatinGrid(input, { maxNodes = 1000000 } = {}) {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 1 || maxNodes > 1000000) fail("LATIN_BUDGET", "搜索预算须为 1..1000000 的整数");
  const n = input?.length;
  if (!Array.isArray(input) || n < 2 || n > 12 || Array.from({ length: n }, (_, i) => input[i]).some(row => !Array.isArray(row) || row.length !== n)) fail("LATIN_SIZE", "拉丁方网格尺寸须为 2..12 阶");
  const grid = input.map(row => row.slice());
  const rowMask = new Uint16Array(n), columnMask = new Uint16Array(n);
  let empty = 0;
  for (let row = 0; row < n; row++) for (let column = 0; column < n; column++) {
    const value = grid[row][column];
    if (!Number.isInteger(value) || value < 0 || value > n) fail("LATIN_VALUE", "拉丁方给定数字须为 1.." + n + "，0 为空格");
    if (value === 0) { empty++; continue; }
    const bit = 1 << (value - 1);
    if ((rowMask[row] & bit) || (columnMask[column] & bit)) fail("LATIN_CONFLICT", "拉丁方给定数字在行或列内重复");
    rowMask[row] |= bit; columnMask[column] |= bit;
  }
  const all = (1 << n) - 1;
  let nodes = 0;
  function solve(left) {
    if (++nodes > maxNodes) fail("LATIN_BUDGET", "拉丁方搜索超限（" + maxNodes + " 个节点）");
    if (left === 0) return true;
    let selectedRow = -1, selectedColumn = -1, options = 0, smallest = n + 1;
    for (let row = 0; row < n; row++) for (let column = 0; column < n; column++) {
      if (grid[row][column] !== 0) continue;
      const available = all & ~(rowMask[row] | columnMask[column]);
      if (!available) return false;
      let count = 0;
      for (let bits = available; bits; bits &= bits - 1) count++;
      if (count < smallest) { selectedRow = row; selectedColumn = column; options = available; smallest = count; }
    }
    for (let bits = options; bits; bits &= bits - 1) {
      const bit = bits & -bits;
      grid[selectedRow][selectedColumn] = 32 - Math.clz32(bit);
      rowMask[selectedRow] |= bit; columnMask[selectedColumn] |= bit;
      if (solve(left - 1)) return true;
      rowMask[selectedRow] &= ~bit; columnMask[selectedColumn] &= ~bit;
      grid[selectedRow][selectedColumn] = 0;
    }
    return false;
  }
  return { grid: solve(empty) ? grid : null, empty, nodes };
}

export function latinMode(params = {}) {
  const mode = own(params, "mode") ? params.mode : "auto";
  if (!["auto", "solve", "generate"].includes(mode)) fail("LATIN_MODE", "模式必须是 auto、solve 或 generate");
  return mode;
}

export function runLatinSquare(text, params = {}) {
  const raw = String(text ?? "");
  if (raw.length > 8192) fail("LATIN_LIMIT", "拉丁方输入过长（最多 8192 字符）");
  const source = raw.trim(), mode = latinMode(params);
  const isGrid = /[\r\n\s_,.;]/.test(source) || /^[A-L]+$/i.test(source);
  if (mode === "solve" || mode === "auto" && isGrid) {
    const grid = parseLatinGrid(source), result = completeLatinGrid(grid, { maxNodes: params.budget === undefined ? 1000000 : Number(params.budget) });
    if (!result.grid) return "无解";
    return (result.empty ? `补全（${result.empty} 空格）：` : `有效拉丁方（${grid.length} 阶）：`) + "\n" + result.grid.map(row => row.join(grid.length < 10 ? "" : " ")).join("\n");
  }
  // Legacy callers omitted mode and preferred a truthy n parameter to input.
  const requested = mode === "auto" ? params.n || source : own(params, "n") ? params.n : source;
  const n = Number(requested);
  if (!Number.isInteger(n) || n < 2 || n > 26) fail("LATIN_SIZE", "给 n（2..26）生成循环拉丁方，或给 2..12 阶网格；空格用 _、. 或 0");
  const rows = Array.from({ length: n }, (_, row) => Array.from({ length: n }, (_, column) => {
    const value = ((row + column) % n) + 1;
    return n <= 9 ? String(value) : String.fromCharCode(64 + value);
  }).join(" "));
  return `循环拉丁方 L(i,j) = (i+j) mod ${n} + 1：\n${rows.join("\n")}`;
}
