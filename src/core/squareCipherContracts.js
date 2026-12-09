// Pure-JS visual grid, stencil mask, and transposition path contracts
// for 35 classical square, grille, and transposition ciphers.
// Zero DOM, UI, registry, search, network, or host dependencies.

export const SQUARE_CIPHER_CONTRACT_VERSION = 1;

export const SQUARE_CIPHER_PRIMITIVES = Object.freeze({
  KEYED_SQUARE: 'keyed-square',
  GRILLE_STENCIL: 'grille-stencil',
  TRANSPOSITION_GRID: 'transposition-grid',
});

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const AZ_NO_J = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
const AZ_NO_K = 'ABCDEFGHIJLMNOPQRSTUVWXYZ';
const AZ_NO_Q = 'ABCDEFGHIJKLMNOPRSTUVWXYZ';
const AZ_NO_Z = 'ABCDEFGHIJKLMNOPQRSTUVWXY';
const TABLE_ADFGVX = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const DIGRAFID_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#';
const DIGRAFID_G3 = Object.freeze([
  Object.freeze([1, 2, 3]),
  Object.freeze([4, 5, 6]),
  Object.freeze([7, 8, 9]),
]);
const DIGRAFID_P3 = new Map([
  [1, [0, 0]], [2, [0, 1]], [3, [0, 2]],
  [4, [1, 0]], [5, [1, 1]], [6, [1, 2]],
  [7, [2, 0]], [8, [2, 1]], [9, [2, 2]],
]);
const GRANDPRE_DEFAULT =
  'VOLUPTUEUXINQUIETUDEMAJESTUEUXOBLIGEANCEUNIFORMITETWICKENHAMINGOLSTADTEINSIEDELNRYMKIEWICZSHREWSBURY';
const SWAGMAN_DEFAULT_GRID = '1324341221434231';
const PHILLIPS_DEFAULT_GRID = 'DIAGOCBSLNEFHKMUTRQPVWXYZ';
const FOURSQUARE_DEF_KEY1 = 'ZGPTFOIHMUWDRCNYKEQAXVSBL';
const FOURSQUARE_DEF_KEY2 = 'MFNBDCRHSAXYOGVITUEWLQZKP';
const STRADDLE_DEF_HIGH = 'ATONESIR';
const STRADDLE_DEF_BLANKS = '26';
const STRADDLE_DEF_LOWER = 'BCDFGHJKLMPQUVWXYZ./';

const DEFAULT_RS44_STENCIL_ROWS = Object.freeze([
  '####.#####...##.##....##.',
  '.####.##.##.#.##.####....',
  '#....#.##.#..####.###.###',
  '##..####.###..#.##.##..#.',
  '#.#..##...#####.##.####..',
  '..##.#.######...#.##.##.#',
  '....#######.##.#..##.#.##',
  '.###.##...##.#..##..#####',
  '..####...###.####..####..',
  '##..#..##.##.#..#.##.####',
  '.##.#..#...###########...',
  '#..##.###..##..#.###..###',
  '##....###..###.####.##..#',
  '.#.##....##.#.########..#',
  '.#.#.####.#.#..#.#..#####',
  '#.##..#.##.###.##.#..###.',
  '#.##.#####....##.#..###.#',
  '###.##..##.#..#.#.###.##.',
  '..####.#..#...#.###.#####',
  '###..##.###.#.#..##.##..#',
  '###.#.#..##.##.#..##.###.',
  '##.####.#..#.###...#..###',
  '#..##..#.#.###.###.##..##',
  '.####...##.#####.##....##',
]);
const DEFAULT_RS44_STENCIL = DEFAULT_RS44_STENCIL_ROWS.join('\n');
const DEFAULT_RS44_COL_ORDER =
  '14,3,22,8,19,1,25,11,6,17,24,4,15,9,21,2,18,12,7,23,5,16,20,10,13';

const RS44_DIGRAPHS = Object.freeze(
  Array.from('abcde').flatMap((a) => Array.from('abcde').map((b) => a + b))
);

const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const isPlainObject = (val) =>
  !!val && typeof val === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(val));
const isDenseArray = (arr) =>
  Array.isArray(arr) && Array.from({ length: arr.length }, (_, i) => own(arr, i)).every(Boolean);

function contractError(code, message, extra = {}) {
  return Object.assign(new Error(message), { code, ...extra });
}

function fail(code, message, extra = {}) {
  throw contractError(code, message, extra);
}

function stripSpace(s) {
  return String(s ?? '').replace(/\s+/g, '');
}

function onlyLetters(s) {
  return String(s ?? '').replace(/[^A-Za-z]/g, '');
}

function groupBy5(str) {
  return str.replace(/(.{5})/g, '$1 ').trim();
}

// Deterministic FNV-1a + Mulberry32 PRNG matching live turning-grille and Cardan engines.
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rngFrom = (str) => mulberry32(fnv1a(String(str || '')));

function checkPlainNoReserved(obj, label) {
  if (!isPlainObject(obj)) fail('CONTRACT_SCHEMA', `${label} must be a plain object`);
  for (const k of Object.keys(obj)) {
    if (RESERVED_KEYS.has(k)) fail('CONTRACT_KEY', `Reserved key not allowed: ${k}`);
  }
}

function parseRawObject(raw, paramKeys, defaultParams) {
  let source = raw;
  if (typeof source === 'string') {
    const trimmed = source.trim();
    if (!trimmed) fail('CONTRACT_EMPTY', 'Serialized configuration string cannot be empty');
    try {
      source = JSON.parse(trimmed);
    } catch {
      fail('CONTRACT_PARSE', 'Serialized configuration must be a valid JSON object');
    }
  }
  if (source === undefined) source = {};
  checkPlainNoReserved(source, 'Configuration');

  // Accept either a previously parsed config ({ version, opId, params, ... }) or raw live params.
  let rawParams = source;
  let parsedMeta = null;
  if (own(source, 'params') && isPlainObject(source.params) && (own(source, 'opId') || own(source, 'version'))) {
    checkPlainNoReserved(source.params, 'Configuration params');
    rawParams = source.params;
    parsedMeta = source;
  }

  const allowed = new Set(paramKeys);
  for (const k of Object.keys(rawParams)) {
    if (!allowed.has(k)) {
      fail('CONTRACT_UNKNOWN_PARAM', `Unknown parameter key: ${k}`);
    }
  }

  const params = {};
  for (const k of paramKeys) {
    params[k] = own(rawParams, k) && rawParams[k] !== undefined ? rawParams[k] : defaultParams[k];
  }
  return { params, parsedMeta };
}

function pushErr(errors, code, field, message, details) {
  errors.push(details !== undefined ? { code, field, message, details } : { code, field, message });
}

function pushWarn(warnings, code, field, message, details) {
  warnings.push(details !== undefined ? { code, field, message, details } : { code, field, message });
}

function parseIntStrict(value) {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null;
  if (typeof value === 'string') {
    const t = value.trim();
    if (!/^[+-]?\d+$/.test(t)) return null;
    const n = Number(t);
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

// ============================================================================
// Primitive 1: Keyed Square / Polybius / Checkerboard / Tableau Utilities
// ============================================================================

/**
 * Inspect square/table character uniqueness, duplicate positions, and alphabet coverage.
 * @param {string|string[]} chars
 * @param {{ expectedLength?: number, expectedAlphabet?: string, allowDuplicates?: boolean, label?: string }} [options]
 */
export function checkSquareUniqueness(chars, options = {}) {
  const list = Array.isArray(chars) ? chars.map((c) => String(c)) : [...String(chars ?? '')];
  const expectedLength = options.expectedLength ?? (options.expectedAlphabet ? [...options.expectedAlphabet].length : list.length);
  const expectedAlphabet = options.expectedAlphabet != null ? [...String(options.expectedAlphabet)] : null;
  const allowDuplicates = options.allowDuplicates === true;

  const positionsByChar = new Map();
  for (let i = 0; i < list.length; i++) {
    const ch = list[i];
    if (!positionsByChar.has(ch)) positionsByChar.set(ch, []);
    positionsByChar.get(ch).push(i);
  }

  const duplicates = [];
  for (const [char, positions] of positionsByChar.entries()) {
    if (positions.length > 1) {
      duplicates.push({ char, count: positions.length, positions });
    }
  }

  const missing = [];
  const extra = [];
  if (expectedAlphabet) {
    const expSet = new Set(expectedAlphabet);
    for (const ch of expectedAlphabet) {
      if (!positionsByChar.has(ch)) missing.push(ch);
    }
    for (const ch of positionsByChar.keys()) {
      if (!expSet.has(ch)) extra.push(ch);
    }
  }

  const lengthOk = list.length === expectedLength;
  const uniqueOk = allowDuplicates ? true : duplicates.length === 0;
  const extraOk = extra.length === 0;
  const missingOk = allowDuplicates ? true : missing.length === 0;

  return {
    label: options.label || 'square',
    expectedLength,
    actualLength: list.length,
    uniqueCount: positionsByChar.size,
    allowDuplicates,
    duplicates,
    missing,
    extra,
    valid: lengthOk && uniqueOk && extraOk && missingOk,
  };
}

function buildMatrixFromFlat(chars, rows, cols) {
  const list = Array.isArray(chars) ? chars : [...String(chars ?? '')];
  const matrix = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(list[r * cols + c] ?? '');
    }
    matrix.push(row);
  }
  return matrix;
}

function makeSquareDescriptor({
  id,
  label,
  rows,
  cols,
  matrix,
  rowHeaders,
  colHeaders,
  aliases = {},
  homophonic = false,
}) {
  const charToCoord = {};
  const coordToChar = {};
  const allCoordsByChar = {};
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = matrix[r][c];
      if (ch === null || ch === undefined || ch === '') continue;
      const rowLabel = rowHeaders[r] ?? String(r + 1);
      const colLabel = colHeaders[c] ?? String(c + 1);
      const code = `${rowLabel}${colLabel}`;
      const entry = { row: r, col: c, rowLabel, colLabel, code };
      coordToChar[code] = ch;
      if (!own(charToCoord, ch)) charToCoord[ch] = entry;
      if (!own(allCoordsByChar, ch)) allCoordsByChar[ch] = [];
      allCoordsByChar[ch].push(entry);
    }
  }
  for (const [from, to] of Object.entries(aliases)) {
    if (own(charToCoord, to) && !own(charToCoord, from)) {
      charToCoord[from] = { ...charToCoord[to], aliasOf: to };
    }
  }
  return {
    id,
    label,
    rows,
    cols,
    rowHeaders: [...rowHeaders],
    colHeaders: [...colHeaders],
    matrix,
    aliases: { ...aliases },
    homophonic,
    charToCoord,
    coordToChar,
    ...(homophonic ? { allCoordsByChar } : {}),
  };
}

function baseAlpha25(mode) {
  if (mode === 'noq') return AZ_NO_Q;
  if (mode === 'noz') return AZ_NO_Z;
  return AZ_NO_J;
}

function normalizeLetters25(str, mode) {
  let s = String(str ?? '').toUpperCase();
  if (mode === 'noq') s = s.replace(/Q/g, '');
  else if (mode === 'noz') s = s.replace(/Z/g, '');
  else s = s.replace(/J/g, 'I');
  const alpha = baseAlpha25(mode);
  let out = '';
  for (const ch of s) if (alpha.includes(ch)) out += ch;
  return out;
}

function buildKeyedSquare25(keyword, mode) {
  const kw = normalizeLetters25(keyword, mode);
  const alpha = baseAlpha25(mode);
  let sq = '';
  const seen = new Set();
  for (const ch of kw + alpha) {
    if (!seen.has(ch)) {
      seen.add(ch);
      sq += ch;
    }
  }
  return sq;
}

function polyEncryptCore(text, table, encMap = '12345', rep = null) {
  const t = stripSpace(table).toUpperCase();
  const map = {};
  for (let i = 0; i < t.length; i++) {
    map[t[i]] = encMap[Math.floor(i / encMap.length)] + encMap[i % encMap.length];
  }
  let s = String(text ?? '').toUpperCase();
  if (rep && rep[0]) s = s.split(rep[0]).join(rep[1]);
  return [...s].map((c) => map[c] ?? c).join('');
}

function polyDecryptCore(text, table, encMap = '12345') {
  const t = stripSpace(table).toUpperCase();
  const map = {};
  for (let i = 0; i < t.length; i++) {
    map[encMap[Math.floor(i / encMap.length)] + encMap[i % encMap.length]] = t[i];
  }
  let sb = '';
  let tmp = '';
  for (const c of String(text ?? '')) {
    if (/[0-9a-zA-Z]/.test(c)) {
      if (tmp.length === 1) {
        tmp += c;
        sb += map[tmp] ?? tmp;
        tmp = '';
      } else {
        tmp = c;
      }
    } else {
      sb += c;
    }
  }
  return sb;
}

function classicPlayfairAlphabet(keyword) {
  const alpha = [...AZ_NO_J];
  const key = [...new Set(String(keyword ?? '').replace(/ /g, '').toUpperCase())];
  for (const c of key) {
    const i = alpha.indexOf(c);
    if (i !== -1) alpha.splice(i, 1);
  }
  return key.concat(alpha);
}

function classicNihilistTable(keyword) {
  const alpha = [...AZ_NO_J];
  const key = [...new Set(stripSpace(keyword).toUpperCase())];
  for (const c of key) {
    const i = alpha.indexOf(c);
    if (i !== -1) alpha.splice(i, 1);
  }
  return key.concat(alpha).join('');
}

function parse25OrKeywordGrid(spec) {
  const s = [...String(spec ?? '').toUpperCase()].filter((c) => c >= 'A' && c <= 'Z').join('');
  if (!s) return { ok: false, code: 'SQUARE_EMPTY', message: 'Grid or keyword must contain A-Z letters', square: '' };
  if (s.length > 25) {
    return {
      ok: false,
      code: 'SQUARE_LENGTH',
      message: `Grid specification cannot exceed 25 letters (received ${s.length})`,
      square: s,
    };
  }
  let square;
  if (s.length === 25) {
    square = s;
  } else {
    const seen = new Set();
    let out = '';
    for (const ch of s) {
      if (!seen.has(ch)) {
        seen.add(ch);
        out += ch;
      }
    }
    for (const ch of AZ_NO_J) {
      if (!seen.has(ch)) out += ch;
    }
    square = out;
  }
  const check = checkSquareUniqueness(square, { expectedLength: 25, label: 'grid' });
  if (!check.valid) {
    const code = check.duplicates.length > 0 ? 'SQUARE_DUPLICATE' : 'SQUARE_LENGTH';
    return {
      ok: false,
      code,
      message: check.duplicates.length > 0
        ? `Grid contains duplicate letters: ${check.duplicates.map((d) => d.char).join(', ')}`
        : `Grid expanded to ${square.length} unique letters; exactly 25 unique letters required`,
      square,
      check,
    };
  }
  return { ok: true, square, check };
}

function phillipsRowOrders() {
  const orders = [];
  let cur = [0, 1, 2, 3, 4];
  orders.push(cur.slice());
  const moveDown = (order, rowVal) => {
    const pos = order.indexOf(rowVal);
    const next = order.slice();
    next.splice(pos, 1);
    next.splice(pos + 1, 0, rowVal);
    return next;
  };
  for (let k = 0; k < 4; k++) {
    cur = moveDown(cur, 0);
    orders.push(cur.slice());
  }
  for (let k = 0; k < 3; k++) {
    cur = moveDown(cur, 1);
    orders.push(cur.slice());
  }
  return orders;
}

function slidefairTableRow(kind, k) {
  const row = [];
  for (let j = 0; j < 26; j++) {
    let v;
    if (kind === 'variant') v = j - k;
    else if (kind === 'beaufort') v = k - j;
    else v = j + k;
    row.push(((v % 26) + 26) % 26);
  }
  return row;
}

function parseMonomeRowKeys(spec) {
  const raw = String(spec ?? '').trim();
  const parts = raw.split(/[^\d]+/).filter(Boolean);
  if (parts.length !== 2) {
    return { ok: false, code: 'ROWKEYS_COUNT', message: `Expected 2 distinct row-key digits (found ${parts.length})` };
  }
  const ks = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 9) {
      return { ok: false, code: 'ROWKEYS_RANGE', message: `Row-key digit out of range 0..9: ${p}` };
    }
    ks.push(n);
  }
  if (ks[0] === ks[1]) {
    return { ok: false, code: 'ROWKEYS_DUPLICATE', message: `Row-key digits must be distinct (duplicate ${ks[0]})` };
  }
  return { ok: true, rowKeys: ks };
}

function buildMonomeBoard(keyword, rowKeys, gridMode) {
  const isBig = gridMode !== '3x8';
  const pool = isBig ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ *' : 'ABCDEFGHIKLMNOPQRSTVWXYZ';
  const merge = isBig ? {} : { J: 'I', U: 'V' };
  let alpha = '';
  const seen = new Set();
  for (const ch of String(keyword ?? '').toUpperCase()) {
    const c = merge[ch] || ch;
    if (pool.includes(c) && !seen.has(c)) {
      seen.add(c);
      alpha += c;
    }
  }
  for (const ch of pool) {
    if (!seen.has(ch)) alpha += ch;
  }
  const nonKey = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !rowKeys.includes(d));
  if (isBig) {
    const row0 = new Array(10).fill(null);
    nonKey.forEach((colDigit, idx) => {
      row0[colDigit] = alpha[idx];
    });
    const row1 = [...alpha.slice(8, 18)];
    const row2 = [...alpha.slice(18, 28)];
    return {
      rows: [
        { keyDigit: null, cells: [...alpha.slice(0, 8)], cols: nonKey },
        { keyDigit: rowKeys[0], cells: row1, cols: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
        { keyDigit: rowKeys[1], cells: row2, cols: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
      ],
      matrix: [row0, row1, row2],
      rowHeaders: ['', String(rowKeys[0]), String(rowKeys[1])],
      colHeaders: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
      alpha,
      merge,
      isBig: true,
    };
  }
  const row0 = [...alpha.slice(0, 8)];
  const row1 = [...alpha.slice(8, 16)];
  const row2 = [...alpha.slice(16, 24)];
  return {
    rows: [
      { keyDigit: null, cells: row0, cols: nonKey },
      { keyDigit: rowKeys[0], cells: row1, cols: nonKey },
      { keyDigit: rowKeys[1], cells: row2, cols: nonKey },
    ],
    matrix: [row0, row1, row2],
    rowHeaders: ['', String(rowKeys[0]), String(rowKeys[1])],
    colHeaders: nonKey.map(String),
    alpha,
    merge,
    isBig: false,
  };
}

// Bazeries English number-word conversion (British "and" form, matching live bazeries.js).
const BAZ_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const BAZ_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function bazWord0To99(n) {
  if (n < 20) return BAZ_ONES[n];
  const t = Math.floor(n / 10);
  const r = n % 10;
  return r ? `${BAZ_TENS[t]}-${BAZ_ONES[r]}` : BAZ_TENS[t];
}

function bazWord0To999(n) {
  if (n < 100) return bazWord0To99(n);
  const h = Math.floor(n / 100);
  const rest = n % 100;
  let s = `${BAZ_ONES[h]} hundred`;
  if (rest) s += ` and ${bazWord0To99(rest)}`;
  return s;
}

function bazNum2WordsEn(num) {
  let n = num;
  if (n === 0) return 'zero';
  const parts = [];
  for (const [unit, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) {
    if (n >= unit) {
      const q = Math.floor(n / unit);
      parts.push(`${bazWord0To999(q)} ${name}`);
      n %= unit;
    }
  }
  if (n >= 100) {
    parts.push(bazWord0To999(n));
  } else if (n > 0) {
    if (parts.length > 0) parts[parts.length - 1] += ` and ${bazWord0To99(n)}`;
    else parts.push(bazWord0To99(n));
  }
  return parts.join(', ');
}

function bazCleanWord(s) {
  return s.replace(/,/g, '').replace(/ and |-| /g, '');
}

function bazBuildMatrices(keyInt) {
  const alphaLow = AZ_NO_J.toLowerCase();
  const stdMatrix = Array.from({ length: 5 }, () => new Array(5));
  const stdIndices = {};
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 5; row++) {
      const ch = alphaLow[col * 5 + row];
      stdMatrix[row][col] = ch;
      stdIndices[ch] = [row, col];
    }
  }
  const word = bazCleanWord(bazNum2WordsEn(keyInt));
  let aux = '';
  for (const ch of word) if (!aux.includes(ch)) aux += ch;
  for (const ch of alphaLow) if (!aux.includes(ch)) aux += ch;
  const keyMatrix = Array.from({ length: 5 }, () => new Array(5));
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      keyMatrix[row][col] = aux[idx++];
    }
  }
  return { stdMatrix, stdIndices, keyMatrix, keyWord: word, keyFlat: aux };
}

function digrafidBuildGrid(key, rows, cols) {
  const raw = String(key || DIGRAFID_ALPHA).toUpperCase().replace(/[^A-Z#]/g, '') + DIGRAFID_ALPHA;
  const uniq = [...new Set([...raw])].slice(0, rows * cols);
  return Array.from({ length: rows }, (_, r) => uniq.slice(r * cols, (r + 1) * cols));
}

// ============================================================================
// Primitive 2: Stencil / Turning Grille Mask Utilities
// ============================================================================

const rotCWCoord = (r, c, n) => [c, n - 1 - r];
const rotCCWCoord = (r, c, n) => [n - 1 - c, r];

function turningGrilleOrbitOf(r, c, n) {
  const seen = [];
  let cur = [r, c];
  for (let k = 0; k < 4; k++) {
    const key = cur[0] * n + cur[1];
    if (!seen.includes(key)) seen.push(key);
    cur = rotCWCoord(cur[0], cur[1], n);
  }
  return seen.sort((a, b) => a - b);
}

function turningGrilleCanonicalHoles(n) {
  const holes = new Set();
  const q = n >> 1;
  const lim = n % 2 ? q + 1 : q;
  for (let r = 0; r < lim; r++) {
    for (let c = 0; c < lim; c++) {
      if (n % 2 === 1 && r === q && c === q) continue;
      holes.add(turningGrilleOrbitOf(r, c, n)[0]);
    }
  }
  return holes;
}

function turningGrilleSeededHoles(n, seedText) {
  const rng = rngFrom(seedText);
  const holes = new Set();
  const seen = new Set();
  const q = n >> 1;
  const lim = n % 2 ? q + 1 : q;
  for (let r = 0; r < lim; r++) {
    for (let c = 0; c < lim; c++) {
      if (n % 2 === 1 && r === q && c === q) continue;
      const orb = turningGrilleOrbitOf(r, c, n);
      if (seen.has(orb[0])) continue;
      seen.add(orb[0]);
      holes.add(orb[Math.floor(rng() * orb.length)]);
    }
  }
  return holes;
}

function holesToBoolMatrix(n, holes) {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => holes.has(r * n + c))
  );
}

function boolMatrixToHoles(matrix) {
  const n = matrix.length;
  const holes = new Set();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) holes.add(r * n + c);
    }
  }
  return holes;
}

/**
 * Rotate an N×N boolean stencil matrix by 90 degrees ('cw' or 'ccw').
 */
export function rotateStencil90(matrix, dir = 'cw') {
  if (!isDenseArray(matrix) || !matrix.length || matrix.some((row) => !isDenseArray(row) || row.length !== matrix.length)) {
    fail('GRILLE_SHAPE', 'Stencil matrix must be a non-empty square N×N array');
  }
  if (dir !== 'cw' && dir !== 'ccw') {
    fail('GRILLE_DIR', `Rotation direction must be "cw" or "ccw" (got ${dir})`);
  }
  const n = matrix.length;
  const out = Array.from({ length: n }, () => new Array(n).fill(false));
  const step = dir === 'ccw' ? rotCCWCoord : rotCWCoord;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        const [nr, nc] = step(r, c, n);
        out[nr][nc] = true;
      }
    }
  }
  return out;
}

/**
 * Validate a turning-grille stencil across all four 90-degree rotations.
 * Detects center-cell errors (odd N), 4-quadrant overlaps, and incomplete coverage (<100%).
 * @param {number} n
 * @param {string|boolean[][]|Set<number>} maskOrMatrix
 * @param {'cw'|'ccw'} [dir='cw']
 */
export function validateTurningGrilleRotation(n, maskOrMatrix, dir = 'cw') {
  const errors = [];
  if (!Number.isInteger(n) || n < 2 || n > 12) {
    pushErr(errors, 'GRILLE_SIZE', 'n', `Grille size N must be an integer in 2..12 (got ${n})`);
    return {
      ok: false,
      valid: false,
      n,
      dir,
      errors,
      isComplete100Percent: false,
      coverageRatio: 0,
      overlaps: [],
      uncovered: [],
      centerBlocked: false,
      rotations: [],
      coverageCounts: [],
      orbits: [],
    };
  }
  if (dir !== 'cw' && dir !== 'ccw') {
    pushErr(errors, 'GRILLE_DIR', 'dir', `Rotation direction must be "cw" or "ccw" (got ${dir})`);
  }

  let matrix;
  if (typeof maskOrMatrix === 'string') {
    const trimmed = maskOrMatrix.trim();
    if (!trimmed) {
      matrix = holesToBoolMatrix(n, turningGrilleCanonicalHoles(n));
    } else if (/^seed:(.+)$/.test(trimmed)) {
      matrix = holesToBoolMatrix(n, turningGrilleSeededHoles(n, trimmed.slice(5)));
    } else {
      const compact = trimmed.replace(/\s+/g, '');
      if (compact.length !== n * n) {
        pushErr(
          errors,
          'GRILLE_MASK_LENGTH',
          'grille',
          `Grille mask must have ${n}×${n}=${n * n} cells (# hole, . solid), got ${compact.length}`
        );
      }
      const badChars = [...new Set([...compact].filter((ch) => ch !== '#' && ch !== '.'))];
      if (badChars.length > 0) {
        pushErr(
          errors,
          'GRILLE_MASK_CHAR',
          'grille',
          `Grille mask contains invalid symbol(s): ${badChars.join(', ')} (only # and . allowed)`
        );
      }
      if (errors.length > 0) {
        return {
          ok: false,
          valid: false,
          n,
          dir,
          errors,
          isComplete100Percent: false,
          coverageRatio: 0,
          overlaps: [],
          uncovered: [],
          centerBlocked: false,
          rotations: [],
          coverageCounts: [],
          orbits: [],
        };
      }
      matrix = Array.from({ length: n }, (_, r) =>
        Array.from({ length: n }, (_, c) => compact[r * n + c] === '#')
      );
    }
  } else if (maskOrMatrix instanceof Set) {
    matrix = holesToBoolMatrix(n, maskOrMatrix);
  } else if (isDenseArray(maskOrMatrix)) {
    if (maskOrMatrix.length !== n || maskOrMatrix.some((row) => !isDenseArray(row) || row.length !== n)) {
      pushErr(errors, 'GRILLE_SHAPE', 'grille', `Grille matrix must be ${n}×${n}`);
      return {
        ok: false,
        valid: false,
        n,
        dir,
        errors,
        isComplete100Percent: false,
        coverageRatio: 0,
        overlaps: [],
        uncovered: [],
        centerBlocked: false,
        rotations: [],
        coverageCounts: [],
        orbits: [],
      };
    }
    matrix = maskOrMatrix.map((row) => row.map((v) => Boolean(v)));
  } else {
    pushErr(errors, 'GRILLE_SCHEMA', 'grille', 'Grille mask must be a string, boolean matrix, or hole Set');
    return {
      ok: false,
      valid: false,
      n,
      dir,
      errors,
      isComplete100Percent: false,
      coverageRatio: 0,
      overlaps: [],
      uncovered: [],
      centerBlocked: false,
      rotations: [],
      coverageCounts: [],
      orbits: [],
    };
  }

  const centerIdx = n % 2 === 1 ? (n >> 1) * n + (n >> 1) : -1;
  const centerCoord = n % 2 === 1 ? [n >> 1, n >> 1] : null;
  const centerBlocked = centerCoord !== null && matrix[centerCoord[0]][centerCoord[1]] === true;
  if (centerBlocked) {
    pushErr(
      errors,
      'GRILLE_CENTER_HOLE',
      'grille',
      `Center cell (${centerCoord[0]},${centerCoord[1]}) of odd ${n}×${n} grille is fixed under 90° rotation and must remain solid (.)`
    );
  }

  const rotDir = dir === 'ccw' ? 'ccw' : 'cw';
  const rotations = [];
  let cur = matrix.map((row) => row.slice());
  for (let pass = 0; pass < 4; pass++) {
    const openCells = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (cur[r][c]) openCells.push([r, c]);
      }
    }
    rotations.push({
      pass,
      angleDeg: pass * 90,
      dir: rotDir,
      matrix: cur,
      openCells,
    });
    cur = rotateStencil90(cur, rotDir);
  }

  const coverageCounts = Array.from({ length: n }, () => new Array(n).fill(0));
  const coveredByPasses = Array.from({ length: n }, () => Array.from({ length: n }, () => []));
  for (const rot of rotations) {
    for (const [r, c] of rot.openCells) {
      coverageCounts[r][c]++;
      coveredByPasses[r][c].push(rot.pass);
    }
  }

  // Partition all non-center cells into disjoint 4-cell rotation orbits.
  const orbitMap = new Map();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      if (idx === centerIdx) continue;
      const orb = turningGrilleOrbitOf(r, c, n);
      const rep = orb[0];
      if (!orbitMap.has(rep)) {
        const holesInOrbit = orb.filter((cellIdx) => matrix[Math.floor(cellIdx / n)][cellIdx % n]);
        orbitMap.set(rep, {
          orbitId: rep,
          cells: orb.map((cellIdx) => [Math.floor(cellIdx / n), cellIdx % n]),
          holes: holesInOrbit.map((cellIdx) => [Math.floor(cellIdx / n), cellIdx % n]),
          holeCount: holesInOrbit.length,
          status: holesInOrbit.length === 1 ? 'valid' : holesInOrbit.length === 0 ? 'uncovered' : 'overlap',
        });
      }
    }
  }
  const orbits = [...orbitMap.values()];

  const overlaps = [];
  const uncovered = [];
  let coveredExactOnce = 0;
  let actualHoleCount = 0;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) actualHoleCount++;
      const idx = r * n + c;
      if (idx === centerIdx) continue;
      const orbId = turningGrilleOrbitOf(r, c, n)[0];
      const cnt = coverageCounts[r][c];
      if (cnt === 1) coveredExactOnce++;
      else if (cnt > 1) {
        overlaps.push({ row: r, col: c, count: cnt, passes: coveredByPasses[r][c], orbitId: orbId });
      } else {
        uncovered.push({ row: r, col: c, orbitId: orbId });
      }
    }
  }

  const expectedCoverableCells = n * n - (n % 2);
  const expectedHoleCount = expectedCoverableCells / 4;

  const overlappingOrbits = orbits.filter((o) => o.holeCount > 1);
  if (overlappingOrbits.length > 0) {
    pushErr(
      errors,
      'GRILLE_ROTATION_OVERLAP',
      'grille',
      `Detected 90° rotation overlap in ${overlappingOrbits.length} orbit(s) (${overlaps.length} cells covered more than once)`,
      { overlappingOrbits: overlappingOrbits.map((o) => o.orbitId), overlapCells: overlaps.length }
    );
  }

  const uncoveredOrbits = orbits.filter((o) => o.holeCount === 0);
  if (uncoveredOrbits.length > 0) {
    pushErr(
      errors,
      'GRILLE_INCOMPLETE_COVERAGE',
      'grille',
      `Incomplete 4-rotation coverage: ${uncoveredOrbits.length} orbit(s) (${uncovered.length} cells) never revealed`,
      { uncoveredOrbits: uncoveredOrbits.map((o) => o.orbitId), uncoveredCells: uncovered.length }
    );
  }

  const coverageRatio = expectedCoverableCells > 0 ? coveredExactOnce / expectedCoverableCells : 0;
  const isComplete100Percent =
    !centerBlocked &&
    overlaps.length === 0 &&
    uncovered.length === 0 &&
    coveredExactOnce === expectedCoverableCells;

  return {
    ok: errors.length === 0,
    valid: errors.length === 0,
    n,
    dir: rotDir,
    matrix,
    rotations,
    coverageCounts,
    orbits,
    overlaps,
    uncovered,
    centerCoord,
    centerBlocked,
    expectedHoleCount,
    actualHoleCount,
    expectedCoverableCells,
    coveredCells: coveredExactOnce,
    coverageRatio,
    isComplete100Percent,
    errors,
  };
}

function parseCardanMaskLayout(rawMask) {
  const normalized = String(rawMask ?? '').replace(/\r\n?/g, '\n');
  const rawLines = normalized
    .split('\n')
    .map((line) => line.replace(/\s+/g, ''))
    .filter((line) => line.length > 0);
  const compact = rawLines.join('');
  if (!compact) {
    return {
      ok: false,
      code: 'CARDAN_MASK_EMPTY',
      message: 'Cardan mask cannot be empty (use X for solid cells and _ for holes)',
      matrix: [],
      holes: [],
      totalCells: 0,
      solidCount: 0,
    };
  }
  const badChars = [...new Set([...compact].filter((ch) => ch !== '_' && ch !== 'X' && ch !== 'x'))];
  if (badChars.length > 0) {
    return {
      ok: false,
      code: 'CARDAN_MASK_CHAR',
      message: `Cardan mask contains invalid symbol(s): ${badChars.join(', ')} (only X and _ allowed)`,
      matrix: [],
      holes: [],
      totalCells: compact.length,
      solidCount: 0,
    };
  }
  const matrix = [];
  const holes = [];
  let linear = 0;
  for (let r = 0; r < rawLines.length; r++) {
    const row = [];
    for (let c = 0; c < rawLines[r].length; c++) {
      const isHole = rawLines[r][c] === '_';
      row.push(isHole);
      if (isHole) holes.push({ index: linear, row: r, col: c });
      linear++;
    }
    matrix.push(row);
  }
  if (holes.length === 0) {
    return {
      ok: false,
      code: 'CARDAN_NO_HOLES',
      message: 'Cardan mask must contain at least one hole (_)',
      matrix,
      holes,
      totalCells: linear,
      solidCount: linear,
    };
  }
  return {
    ok: true,
    matrix,
    rows: matrix.length,
    maxCols: Math.max(...matrix.map((r) => r.length)),
    rectangular: matrix.every((r) => r.length === matrix[0].length),
    holes,
    totalCells: linear,
    solidCount: linear - holes.length,
  };
}

function parseRs44StencilLayout(rawStencil) {
  const lines = String(rawStencil ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ''))
    .filter((line) => line.length > 0);
  if (lines.length < 2) {
    return { ok: false, code: 'RS44_STENCIL_ROWS', message: `RS44 stencil requires at least 2 rows (got ${lines.length})` };
  }
  const cols = lines[0].length;
  if (cols < 2) {
    return { ok: false, code: 'RS44_STENCIL_COLS', message: `RS44 stencil requires at least 2 columns (got ${cols})` };
  }
  const matrix = [];
  let openCount = 0;
  for (let r = 0; r < lines.length; r++) {
    if (lines[r].length !== cols) {
      return {
        ok: false,
        code: 'RS44_STENCIL_RECT',
        message: `RS44 stencil row ${r + 1} length ${lines[r].length} differs from column width ${cols}`,
      };
    }
    const row = new Array(cols);
    for (let c = 0; c < cols; c++) {
      const ch = lines[r][c];
      if (ch === '.' || ch === '0' || ch === 'O' || ch === 'o' || ch === '_') {
        row[c] = true;
        openCount++;
      } else if (ch === '#' || ch === '1' || ch === 'X' || ch === 'x') {
        row[c] = false;
      } else {
        return {
          ok: false,
          code: 'RS44_STENCIL_CHAR',
          message: `RS44 stencil contains invalid character "${ch}" (use . for open, # for blocked)`,
        };
      }
    }
    matrix.push(row);
  }
  if (openCount === 0) {
    return { ok: false, code: 'RS44_NO_OPEN', message: 'RS44 stencil must contain at least one open cell (.)' };
  }
  return { ok: true, matrix, rows: lines.length, cols, openCount };
}

function parseRs44ColOrderStrict(raw, cols) {
  const parts = String(raw ?? '')
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (parts.length !== cols) {
    return { ok: false, code: 'RS44_COLORDER_LENGTH', message: `RS44 column order must contain ${cols} numbers (got ${parts.length})` };
  }
  const seen = new Set();
  const order = [];
  for (const tok of parts) {
    if (!/^\d+$/.test(tok)) {
      return { ok: false, code: 'RS44_COLORDER_TOKEN', message: `Invalid RS44 column number "${tok}"` };
    }
    const n = Number(tok);
    if (!Number.isInteger(n) || n < 1 || n > cols) {
      return { ok: false, code: 'RS44_COLORDER_RANGE', message: `RS44 column number ${n} out of range 1..${cols}` };
    }
    if (seen.has(n)) {
      return { ok: false, code: 'RS44_COLORDER_DUP', message: `Duplicate RS44 column number ${n}` };
    }
    seen.add(n);
    order.push(n);
  }
  return { ok: true, order };
}

function parseRs44CoordStrict(raw, max, fieldName) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      return { ok: false, code: 'RS44_COORD_RANGE', message: `RS44 ${fieldName} ${n} out of range 1..${max}` };
    }
    return { ok: true, index: n - 1, label: String(n) };
  }
  const idx = RS44_DIGRAPHS.indexOf(s);
  if (idx >= 0 && idx < max) return { ok: true, index: idx, label: s };
  return { ok: false, code: 'RS44_COORD_INVALID', message: `Invalid RS44 ${fieldName} "${raw}"` };
}

function digitSum(n) {
  let s = 0;
  for (const ch of String(Math.abs(n))) s += Number(ch);
  return s;
}

// ============================================================================
// Primitive 3: Transposition Grid & Read-Out Path Utilities
// ============================================================================

/**
 * Stable alphabetical column readout order for a keyword.
 */
export function computeColumnOrder(key) {
  const clean = String(key ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!clean) return { key: '', order: [], ranks: [] };
  const pairs = [...clean].map((ch, i) => [ch, i]).sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]
  );
  const order = pairs.map(([, idx]) => idx);
  const ranks = new Array(clean.length);
  order.forEach((origCol, rankIdx) => {
    ranks[origCol] = rankIdx + 1;
  });
  return { key: clean, order, ranks };
}

/**
 * Myszkowski tied-letter rank array (identical letters share identical 1-based rank).
 */
export function computeMyszkowskiRanks(key) {
  const clean = String(key ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!clean) return { key: '', ranks: [], maxRank: 0 };
  const uniq = [...new Set(clean)].sort();
  const rankMap = new Map(uniq.map((c, i) => [c, i + 1]));
  const ranks = [...clean].map((c) => rankMap.get(c));
  return { key: clean, ranks, maxRank: uniq.length };
}

function railZigzagPattern(len, rails) {
  const pattern = new Array(len);
  let r = 0;
  let dir = 1;
  for (let i = 0; i < len; i++) {
    pattern[i] = r;
    if (r === 0) dir = 1;
    else if (r === rails - 1) dir = -1;
    r += dir;
  }
  return pattern;
}

function buildColumnarStage(text, key) {
  const { key: cleanKey, order, ranks } = computeColumnOrder(key);
  const cleanText = String(text ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  const cols = cleanKey.length;
  const rows = cleanText.length > 0 ? Math.ceil(cleanText.length / cols) : 0;
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(''));
  const writePath = [];
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols && idx < cleanText.length; c++) {
      grid[r][c] = cleanText[idx];
      writePath.push({ step: idx, row: r, col: c, char: cleanText[idx] });
      idx++;
    }
  }
  const readPath = [];
  let out = '';
  for (const colIdx of order) {
    for (let r = 0; r < rows; r++) {
      if (grid[r][colIdx]) {
        readPath.push({ step: readPath.length, row: r, col: colIdx, char: grid[r][colIdx] });
        out += grid[r][colIdx];
      }
    }
  }
  return {
    key: cleanKey,
    rows,
    cols,
    colHeaders: [...cleanKey],
    colRanks: ranks,
    readColOrder: order,
    grid,
    writePath,
    readPath,
    output: out,
  };
}

function parseAmscoCut(spec) {
  const raw = String(spec ?? '').trim();
  if (!raw) return { ok: false, code: 'AMSCO_CUT_EMPTY', message: 'AMSCO cut sequence cannot be empty' };
  if (/[^0-9,\s;]/.test(raw)) {
    return { ok: false, code: 'AMSCO_CUT_CHAR', message: `AMSCO cut sequence contains invalid characters: "${raw}"` };
  }
  const parts = raw.split(/[^0-9]+/).filter(Boolean);
  if (!parts.length) return { ok: false, code: 'AMSCO_CUT_EMPTY', message: 'AMSCO cut sequence cannot be empty' };
  const cut = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 1) {
      return { ok: false, code: 'AMSCO_CUT_VALUE', message: `AMSCO cut value must be a positive integer (got ${p})` };
    }
    cut.push(n);
  }
  return { ok: true, cut };
}

function parseRedefenceOrder(orderText, rails) {
  const s = String(orderText ?? '').trim();
  if (!s) return { ok: false, code: 'REDEFENCE_ORDER_EMPTY', message: 'Redefence order is empty' };
  const tokens = /[\s,;]/.test(s) ? s.split(/[\s,;]+/).filter(Boolean) : [...s];
  const nums = [];
  for (const t of tokens) {
    if (!/^\d+$/.test(t)) {
      return { ok: false, code: 'REDEFENCE_ORDER_TOKEN', message: `Invalid row number "${t}" in Redefence order` };
    }
    nums.push(Number(t));
  }
  if (nums.length !== rails) {
    return {
      ok: false,
      code: 'REDEFENCE_ORDER_LENGTH',
      message: `Redefence order length ${nums.length} does not match rail count ${rails}`,
    };
  }
  const seen = new Set();
  for (const x of nums) {
    if (x < 1 || x > rails) {
      return { ok: false, code: 'REDEFENCE_ORDER_RANGE', message: `Redefence row number ${x} out of range 1..${rails}` };
    }
    if (seen.has(x)) {
      return { ok: false, code: 'REDEFENCE_ORDER_DUP', message: `Duplicate row number ${x} in Redefence order` };
    }
    seen.add(x);
  }
  return { ok: true, order: nums };
}

function parseSwagmanLatinSquare(gridRaw) {
  const eff = String(gridRaw || SWAGMAN_DEFAULT_GRID).trim();
  const stripped = eff.replace(/\s+/g, '');
  if (!stripped || /[^1-9]/.test(stripped)) {
    return {
      ok: false,
      code: 'SWAGMAN_GRID_CHAR',
      message: 'Swagman Latin square must contain only digits 1..9 (whitespace allowed)',
    };
  }
  const n = Math.round(Math.sqrt(stripped.length));
  if (n < 2 || n > 9 || n * n !== stripped.length) {
    return {
      ok: false,
      code: 'SWAGMAN_GRID_SIZE',
      message: `Swagman Latin square must have N×N digits with N in 2..9 (got ${stripped.length})`,
    };
  }
  const matrix = [];
  for (let r = 0; r < n; r++) {
    matrix.push(stripped.slice(r * n, (r + 1) * n).split('').map(Number));
  }
  for (let r = 0; r < n; r++) {
    const s = new Set(matrix[r]);
    if (s.size !== n || matrix[r].some((v) => v < 1 || v > n)) {
      return {
        ok: false,
        code: 'SWAGMAN_LATIN_ROW',
        message: `Swagman row ${r + 1} is not a valid permutation of 1..${n}`,
      };
    }
  }
  for (let c = 0; c < n; c++) {
    const col = matrix.map((row) => row[c]);
    const s = new Set(col);
    if (s.size !== n || col.some((v) => v < 1 || v > n)) {
      return {
        ok: false,
        code: 'SWAGMAN_LATIN_COL',
        message: `Swagman column ${c + 1} is not a valid permutation of 1..${n}`,
      };
    }
  }
  return { ok: true, n, matrix, normalized: stripped };
}

// ============================================================================
// Definitions for ALL 35 Classical Square, Grille & Transposition Contracts
// ============================================================================

function deepFreeze(val) {
  if (!val || typeof val !== 'object' || Object.isFrozen(val)) return val;
  if (Array.isArray(val)) {
    for (const item of val) deepFreeze(item);
  } else {
    for (const key of Object.keys(val)) deepFreeze(val[key]);
  }
  return Object.freeze(val);
}

function makeContract(def) {
  const paramKeys = Object.freeze([...def.paramKeys]);
  const defaultParams = Object.freeze({ ...def.defaultParams });
  const exampleParams = Object.freeze({ ...(def.exampleParams || def.defaultParams) });
  const gridSpec = deepFreeze({ ...def.gridSpec });

  const parse = (raw) => {
    const { params, parsedMeta } = parseRawObject(raw, paramKeys, defaultParams);
    const parsed = def.parse(params, parsedMeta);
    return {
      version: SQUARE_CIPHER_CONTRACT_VERSION,
      opId: def.opId,
      primitive: def.primitive,
      params,
      ...parsed,
    };
  };

  const validate = (configOrParams) => {
    let config;
    try {
      config = parse(configOrParams);
    } catch (err) {
      return {
        ok: false,
        valid: false,
        opId: def.opId,
        primitive: def.primitive,
        errors: [{ code: err.code || 'CONTRACT_SCHEMA', field: null, message: err.message }],
        warnings: [],
        checks: {},
      };
    }
    const errors = [];
    const warnings = [];
    const checks = def.validate(config, errors, warnings) || {};
    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: def.opId,
      primitive: def.primitive,
      errors,
      warnings,
      checks,
    };
  };

  const serialize = (configOrParams, options = {}) => {
    const config = parse(configOrParams);
    const allowInvalid = Boolean(options && options.allowInvalid);
    if (!allowInvalid) {
      const report = validate(config);
      if (!report.ok) {
        fail(report.errors[0]?.code || 'CONTRACT_INVALID', report.errors[0]?.message || 'Invalid cipher configuration', {
          opId: def.opId,
          errors: report.errors,
          validation: report,
        });
      }
    }
    const rawOut = def.serialize ? def.serialize(config) : { ...config.params };
    const out = {};
    for (const k of paramKeys) {
      let v = own(rawOut, k) ? rawOut[k] : defaultParams[k];
      if (typeof defaultParams[k] === 'number' && typeof v === 'string') {
        const parsedNum = parseIntStrict(v);
        if (parsedNum !== null) v = parsedNum;
      }
      out[k] = v;
    }
    return out;
  };

  const preview = (input, params = {}, options = {}) => {
    const text = input == null ? '' : String(input);
    const config = parse(params);
    const validation = validate(config);
    const allowInvalid = Boolean(options && options.allowInvalid);
    if (!validation.ok && !allowInvalid) {
      fail(
        validation.errors[0]?.code || 'CONTRACT_INVALID',
        validation.errors[0]?.message || `Invalid configuration for ${def.opId}`,
        { opId: def.opId, errors: validation.errors, validation }
      );
    }
    const liveParams = def.serialize ? def.serialize(config) : { ...config.params };
    if (!validation.ok) {
      return {
        ok: false,
        opId: def.opId,
        primitive: def.primitive,
        params: liveParams,
        config,
        validation,
        previewOutput: null,
      };
    }
    const built = def.buildPreview(text, config, validation);
    return {
      ok: true,
      opId: def.opId,
      primitive: def.primitive,
      params: liveParams,
      config,
      validation,
      ...built,
    };
  };

  return Object.freeze({
    version: SQUARE_CIPHER_CONTRACT_VERSION,
    kind: 'square-cipher-visual',
    opId: def.opId,
    primitive: def.primitive,
    variant: def.variant,
    paramKeys,
    defaultParams,
    exampleParams,
    gridSpec,
    parseConfig: parse,
    serializeConfig: serialize,
    validateConfig: validate,
    buildPreview: preview,
  });
}

// Helper for 5x5 / 6x6 / 10x10 standard headers
const HEADERS_5 = Object.freeze(['1', '2', '3', '4', '5']);
const HEADERS_3 = Object.freeze(['1', '2', '3']);
const HEADERS_9 = Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
const HEADERS_ADFGX = Object.freeze(['A', 'D', 'F', 'G', 'X']);
const HEADERS_ADFGVX = Object.freeze(['A', 'D', 'F', 'G', 'V', 'X']);
const HEADERS_10 = Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);

const RAW_DEFINITIONS = [
  // ======================== GROUP 1: KEYED SQUARES (22 ops) ========================

  // 1. polybius
  {
    opId: 'polybius',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'polybius-5x5',
    paramKeys: ['table'],
    defaultParams: { table: AZ_NO_J },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, editableTable: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const normalized = stripSpace(params.table).toUpperCase();
      return { normalizedTable: normalized, matrix: buildMatrixFromFlat(normalized, 5, 5) };
    },
    validate(config, errors) {
      if (typeof config.params.table !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'table', 'table must be a string');
        return {};
      }
      const effective = stripSpace(config.params.table).toUpperCase();
      const squareCheck = checkSquareUniqueness(effective, { expectedLength: 25, label: 'table' });
      if (!squareCheck.valid) {
        if (squareCheck.duplicates.length > 0) {
          pushErr(errors, 'SQUARE_DUPLICATE', 'table', `Duplicate characters in 5×5 table: ${squareCheck.duplicates.map((d) => d.char).join(', ')}`, squareCheck);
        }
        if (squareCheck.actualLength !== 25) {
          pushErr(errors, 'SQUARE_LENGTH', 'table', `Polybius 5×5 table requires 25 characters (got ${squareCheck.actualLength})`, squareCheck);
        }
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const t = stripSpace(config.params.table || AZ_NO_J).toUpperCase();
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Polybius Square',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(t, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases: { J: 'I' },
      });
      const mappings = [];
      let out = '';
      for (const ch of input.toUpperCase()) {
        const mappedCh = ch === 'J' ? 'I' : ch;
        const coord = sq.charToCoord[mappedCh];
        if (coord) {
          out += coord.code;
          mappings.push({ input: ch, normalized: mappedCh, code: coord.code, row: coord.row, col: coord.col });
        } else {
          out += ch;
          mappings.push({ input: ch, normalized: ch, code: ch, passthrough: true });
        }
      }
      return { squares: [sq], mappings, previewOutput: out };
    },
  },

  // 2. playfair
  {
    opId: 'playfair',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'playfair-5x5',
    paramKeys: ['key'],
    defaultParams: { key: 'MONARCHY' },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const eff = String(params.key ?? '');
      const alpha = classicPlayfairAlphabet(eff);
      return { effectiveKey: eff, alpha, matrix: buildMatrixFromFlat(alpha.slice(0, 25), 5, 5) };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
        return {};
      }
      const eff = config.params.key;
      const stripped = eff.replace(/ /g, '').toUpperCase();
      if (!stripped) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'Playfair key cannot be empty');
      }
      if (/[^A-Z]/.test(stripped)) {
        pushErr(errors, 'KEY_CHAR', 'key', 'Playfair key must contain only ASCII letters and spaces');
      }
      const alpha = classicPlayfairAlphabet(eff);
      const squareCheck = checkSquareUniqueness(alpha, { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: 'playfair' });
      if (!squareCheck.valid) {
        pushErr(errors, 'SQUARE_OVERFLOW', 'key', 'Playfair 5×5 square must resolve to exactly 25 unique A-Z letters without J', squareCheck);
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const alpha = classicPlayfairAlphabet(config.params.key || 'MONARCHY');
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Playfair Square',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(alpha, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases: { J: 'I' },
      });
      const pfCase = (res, src) => (/[a-z]/.test(src) ? res.toLowerCase() : res.toUpperCase());
      let s = input
        .replace(/[^A-Za-z]/g, '')
        .replace(/J/g, 'I')
        .replace(/j/g, 'i')
        .replace(/(\w)\1/g, '$1X$1');
      if (s.length % 2 !== 0) s += 'X';
      let out = '';
      const digraphs = [];
      for (let i = 0; i < s.length; i += 2) {
        const c1 = s[i];
        const c2 = s[i + 1];
        const p1 = alpha.indexOf(c1.toUpperCase());
        const p2 = alpha.indexOf(c2.toUpperCase());
        const r1 = Math.floor(p1 / 5), col1 = p1 % 5;
        const r2 = Math.floor(p2 / 5), col2 = p2 % 5;
        let o1, o2, rule;
        if (r1 === r2) {
          rule = 'same-row';
          o1 = pfCase(alpha[5 * r2 + ((col1 + 1) % 5)], c2);
          o2 = pfCase(alpha[5 * r1 + ((col2 + 1) % 5)], c1);
        } else if (col1 === col2) {
          rule = 'same-col';
          o1 = pfCase(alpha[5 * ((r1 + 1) % 5) + col2], c1);
          o2 = pfCase(alpha[5 * ((r2 + 1) % 5) + col1], c2);
        } else {
          rule = 'rectangle';
          o1 = pfCase(alpha[5 * r1 + col2], c1);
          o2 = pfCase(alpha[5 * r2 + col1], c2);
        }
        out += o1 + o2;
        digraphs.push({ pair: c1 + c2, output: o1 + o2, rule, from: [[r1, col1], [r2, col2]] });
      }
      return { squares: [sq], digraphs, previewOutput: out };
    },
  },

  // 3. Playfair (I/J merged variant)
  {
    opId: 'dcode-extras-2026-10/d1-playfair',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'playfair-5x5-ij',
    paramKeys: ['key', 'cleanup'],
    defaultParams: { key: '', cleanup: true },
    exampleParams: { key: 'MONARCHY', cleanup: true },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const effKey = params.key || 'MONARCHY';
      const raw = onlyLetters(effKey).toUpperCase().replace(/J/g, 'I') + AZ_NO_J;
      const table = [...new Set([...raw])].slice(0, 25);
      return { effectiveKey: effKey, table, matrix: buildMatrixFromFlat(table, 5, 5) };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
      } else if (config.params.key.trim() !== '' && onlyLetters(config.params.key).length === 0) {
        pushErr(errors, 'KEY_LETTERS', 'key', 'Non-empty Playfair key must include at least one A-Z letter');
      }
      if (typeof config.params.cleanup !== 'boolean') {
        pushErr(errors, 'PARAM_TYPE', 'cleanup', 'cleanup must be a boolean');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: 'playfair' });
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const t = config.table;
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Playfair Square (I/J Merged)',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(t, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases: { J: 'I' },
      });
      const pos = new Map(t.map((c, i) => [c, [Math.floor(i / 5), i % 5]]));
      const s = onlyLetters(input).toUpperCase().replace(/J/g, 'I');
      const pairs = [];
      for (let i = 0; i < s.length;) {
        const a = s[i];
        const b = s[i + 1];
        if (b === undefined) {
          pairs.push([a, 'X']);
          break;
        }
        if (a === b) {
          pairs.push([a, 'X']);
          i++;
          continue;
        }
        pairs.push([a, b]);
        i += 2;
      }
      let out = '';
      const digraphs = [];
      for (const [a, b] of pairs) {
        const [ra, ca] = pos.get(a);
        const [rb, cb] = pos.get(b);
        let pairOut, rule;
        if (ra === rb) {
          rule = 'same-row';
          pairOut = t[ra * 5 + ((ca + 1) % 5)] + t[rb * 5 + ((cb + 1) % 5)];
        } else if (ca === cb) {
          rule = 'same-col';
          pairOut = t[((ra + 1) % 5) * 5 + ca] + t[((rb + 1) % 5) * 5 + cb];
        } else {
          rule = 'rectangle';
          pairOut = t[ra * 5 + cb] + t[rb * 5 + ca];
        }
        out += pairOut;
        digraphs.push({ pair: a + b, output: pairOut, rule, from: [[ra, ca], [rb, cb]] });
      }
      return { squares: [sq], digraphs, previewOutput: out };
    },
  },

  // 4. twosquare
  {
    opId: 'twosquare',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'two-square-5x5',
    paramKeys: ['key1', 'key2', 'orientation', 'alphabet'],
    defaultParams: { key1: 'EXAMPLE', key2: 'KEYWORD', orientation: 'vertical', alphabet: 'ij' },
    gridSpec: { squareCount: 2, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const alphaMode = params.alphabet || 'ij';
      const sq1 = buildKeyedSquare25(params.key1 || 'EXAMPLE', alphaMode);
      const sq2 = buildKeyedSquare25(params.key2 || 'KEYWORD', alphaMode);
      return { sq1, sq2 };
    },
    validate(config, errors) {
      const { key1, key2, orientation, alphabet } = config.params;
      if (typeof key1 !== 'string') pushErr(errors, 'PARAM_TYPE', 'key1', 'key1 must be a string');
      if (typeof key2 !== 'string') pushErr(errors, 'PARAM_TYPE', 'key2', 'key2 must be a string');
      if (!['vertical', 'horizontal'].includes(orientation)) {
        pushErr(errors, 'PARAM_ENUM', 'orientation', `orientation must be "vertical" or "horizontal" (got "${orientation}")`);
      }
      if (!['ij', 'noq'].includes(alphabet)) {
        pushErr(errors, 'PARAM_ENUM', 'alphabet', `alphabet must be "ij" or "noq" (got "${alphabet}")`);
      }
      const alpha = baseAlpha25(alphabet);
      if (typeof key1 === 'string' && normalizeLetters25(key1, alphabet).length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key1', 'key1 must contain at least one in-alphabet letter');
      }
      if (typeof key2 === 'string' && normalizeLetters25(key2, alphabet).length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key2', 'key2 must contain at least one in-alphabet letter');
      }
      const c1 = checkSquareUniqueness(config.sq1, { expectedLength: 25, expectedAlphabet: alpha, label: 'square1' });
      const c2 = checkSquareUniqueness(config.sq2, { expectedLength: 25, expectedAlphabet: alpha, label: 'square2' });
      return { squareChecks: [c1, c2] };
    },
    buildPreview(input, config) {
      const { orientation, alphabet } = config.params;
      const aliases = alphabet === 'ij' ? { J: 'I' } : {};
      const s1 = makeSquareDescriptor({
        id: 'square1',
        label: orientation === 'horizontal' ? 'Left Square (key1)' : 'Top Square (key1)',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.sq1, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases,
      });
      const s2 = makeSquareDescriptor({
        id: 'square2',
        label: orientation === 'horizontal' ? 'Right Square (key2)' : 'Bottom Square (key2)',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.sq2, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases,
      });
      let s = normalizeLetters25(input, alphabet);
      if (s.length % 2 !== 0) s += 'X';
      const horizontal = orientation === 'horizontal';
      let out = '';
      const digraphs = [];
      for (let i = 0; i < s.length; i += 2) {
        const ia = config.sq1.indexOf(s[i]);
        const ib = config.sq2.indexOf(s[i + 1]);
        const r1 = Math.floor(ia / 5), c1 = ia % 5;
        const r2 = Math.floor(ib / 5), c2 = ib % 5;
        let pairOut;
        if (horizontal) {
          pairOut = r1 === r2 ? s[i] + s[i + 1] : config.sq1[r2 * 5 + c1] + config.sq2[r1 * 5 + c2];
        } else {
          pairOut = c1 === c2 ? s[i] + s[i + 1] : config.sq1[r1 * 5 + c2] + config.sq2[r2 * 5 + c1];
        }
        out += pairOut;
        digraphs.push({ pair: s[i] + s[i + 1], output: pairOut, from: [[r1, c1], [r2, c2]] });
      }
      return { layout: horizontal ? '1x2' : '2x1', squares: [s1, s2], digraphs, previewOutput: out };
    },
  },

  // 5. threeSquare
  {
    opId: 'threeSquare',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'three-square-5x5',
    paramKeys: ['key1', 'key2', 'key3', 'alphabet', 'pick'],
    defaultParams: { key1: 'ONE', key2: 'TWO', key3: 'THREE', alphabet: 'noz', pick: 'rotate' },
    gridSpec: { squareCount: 3, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const mode = params.alphabet || 'noz';
      return {
        sq1: buildKeyedSquare25(params.key1, mode),
        sq2: buildKeyedSquare25(params.key2, mode),
        sq3: buildKeyedSquare25(params.key3, mode),
      };
    },
    validate(config, errors) {
      const { key1, key2, key3, alphabet, pick } = config.params;
      if (!['noz', 'ij', 'noq'].includes(alphabet)) {
        pushErr(errors, 'PARAM_ENUM', 'alphabet', `alphabet must be "noz", "ij", or "noq" (got "${alphabet}")`);
      }
      if (!['rotate', 'top'].includes(pick)) {
        pushErr(errors, 'PARAM_ENUM', 'pick', `pick must be "rotate" or "top" (got "${pick}")`);
      }
      for (const [kName, kVal] of [['key1', key1], ['key2', key2], ['key3', key3]]) {
        if (typeof kVal !== 'string' || normalizeLetters25(kVal, alphabet).length === 0) {
          pushErr(errors, 'KEY_REQUIRED', kName, `${kName} must contain at least one in-alphabet letter`);
        }
      }
      const alpha = baseAlpha25(alphabet);
      return {
        squareChecks: [
          checkSquareUniqueness(config.sq1, { expectedLength: 25, expectedAlphabet: alpha, label: 'square1' }),
          checkSquareUniqueness(config.sq2, { expectedLength: 25, expectedAlphabet: alpha, label: 'square2' }),
          checkSquareUniqueness(config.sq3, { expectedLength: 25, expectedAlphabet: alpha, label: 'square3' }),
        ],
      };
    },
    buildPreview(input, config) {
      const { alphabet, pick } = config.params;
      const aliases = alphabet === 'ij' ? { J: 'I' } : {};
      const squares = [
        makeSquareDescriptor({ id: 'square1', label: 'Square 1 (key1)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.sq1, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
        makeSquareDescriptor({ id: 'square2', label: 'Square 2 (key2)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.sq2, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
        makeSquareDescriptor({ id: 'square3', label: 'Square 3 (shared key3)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.sq3, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
      ];
      let s = normalizeLetters25(input, alphabet);
      if (s.length && s.length % 2 !== 0) s += 'X';
      let out = '';
      const trigrams = [];
      for (let i = 0; i < s.length; i += 2) {
        const ia = config.sq1.indexOf(s[i]);
        const ib = config.sq2.indexOf(s[i + 1]);
        const r1 = Math.floor(ia / 5), c1 = ia % 5;
        const r2 = Math.floor(ib / 5), c2 = ib % 5;
        const mid = config.sq3[r1 * 5 + c2];
        const k = pick === 'top' ? 0 : (i / 2) % 5;
        const tri = config.sq1[k * 5 + c1] + mid + config.sq2[r2 * 5 + k];
        out += tri;
        trigrams.push({ pair: s[i] + s[i + 1], output: tri, pickIndex: k, intersection: [r1, c2] });
      }
      return { layout: 'L-shape-3', squares, trigrams, previewOutput: out };
    },
  },

  // 6. foursquare
  {
    opId: 'foursquare',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'four-square-raw-5x5',
    paramKeys: ['key1', 'key2'],
    defaultParams: { key1: FOURSQUARE_DEF_KEY1, key2: FOURSQUARE_DEF_KEY2 },
    gridSpec: { squareCount: 4, layout: '2x2', rows: 5, cols: 5, size: 25, editableTable: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const k1 = onlyLetters(params.key1).toUpperCase();
      const k2 = onlyLetters(params.key2).toUpperCase();
      return { k1, k2 };
    },
    validate(config, errors) {
      const checks = [];
      for (const [field, val] of [['key1', config.params.key1], ['key2', config.params.key2]]) {
        if (typeof val !== 'string') {
          pushErr(errors, 'PARAM_TYPE', field, `${field} must be a string`);
          continue;
        }
        const cleaned = onlyLetters(val).toUpperCase();
        const check = checkSquareUniqueness(cleaned, { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: field });
        checks.push(check);
        if (!check.valid) {
          if (check.duplicates.length > 0) {
            pushErr(errors, 'SQUARE_DUPLICATE', field, `${field} contains duplicate letters: ${check.duplicates.map((d) => d.char).join(', ')}`, check);
          } else {
            pushErr(errors, 'SQUARE_LENGTH', field, `${field} must be a 25-letter permutation of A-Z without J (got ${cleaned.length})`, check);
          }
        }
      }
      return { squareChecks: checks };
    },
    buildPreview(input, config) {
      const k1 = config.k1;
      const k2 = config.k2;
      const plainSq = (id, label) =>
        makeSquareDescriptor({ id, label, rows: 5, cols: 5, matrix: buildMatrixFromFlat(AZ_NO_J, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases: { J: 'I' } });
      const squares = [
        plainSq('topLeft', 'Top-Left Plaintext'),
        makeSquareDescriptor({ id: 'topRight', label: 'Top-Right Cipher (key1)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(k1, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5 }),
        makeSquareDescriptor({ id: 'bottomLeft', label: 'Bottom-Left Cipher (key2)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(k2, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5 }),
        plainSq('bottomRight', 'Bottom-Right Plaintext'),
      ];
      let s = onlyLetters(input).toUpperCase().replace(/J/g, 'I');
      if (s.length % 2 !== 0) s += 'X';
      let out = '';
      const digraphs = [];
      for (let i = 0; i < s.length; i += 2) {
        const a = AZ_NO_J.indexOf(s[i]);
        const b = AZ_NO_J.indexOf(s[i + 1]);
        const ar = Math.floor(a / 5), ac = a % 5;
        const br = Math.floor(b / 5), bc = b % 5;
        const pairOut = k1[ar * 5 + bc] + k2[br * 5 + ac];
        out += pairOut;
        digraphs.push({ pair: s[i] + s[i + 1], output: pairOut, from: [[ar, ac], [br, bc]], to: [[ar, bc], [br, ac]] });
      }
      return { layout: '2x2', squares, digraphs, previewOutput: out };
    },
  },

  // 7. foursquarekw
  {
    opId: 'foursquarekw',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'four-square-keyword-5x5',
    paramKeys: ['key1', 'key2', 'alphabet'],
    defaultParams: { key1: 'EXAMPLE', key2: 'KEYWORD', alphabet: 'ij' },
    gridSpec: { squareCount: 4, layout: '2x2', rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const mode = params.alphabet || 'ij';
      const plain = baseAlpha25(mode);
      const sq1 = buildKeyedSquare25(params.key1 || 'EXAMPLE', mode);
      const sq2 = buildKeyedSquare25(params.key2 || 'KEYWORD', mode);
      return { plain, sq1, sq2 };
    },
    validate(config, errors) {
      const { key1, key2, alphabet } = config.params;
      if (typeof key1 !== 'string') pushErr(errors, 'PARAM_TYPE', 'key1', 'key1 must be a string');
      if (typeof key2 !== 'string') pushErr(errors, 'PARAM_TYPE', 'key2', 'key2 must be a string');
      if (!['ij', 'noq'].includes(alphabet)) {
        pushErr(errors, 'PARAM_ENUM', 'alphabet', `alphabet must be "ij" or "noq" (got "${alphabet}")`);
      }
      if (typeof key1 === 'string' && normalizeLetters25(key1, alphabet).length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key1', 'key1 must contain at least one in-alphabet letter');
      }
      if (typeof key2 === 'string' && normalizeLetters25(key2, alphabet).length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key2', 'key2 must contain at least one in-alphabet letter');
      }
      const alpha = baseAlpha25(alphabet);
      return {
        squareChecks: [
          checkSquareUniqueness(config.sq1, { expectedLength: 25, expectedAlphabet: alpha, label: 'key1' }),
          checkSquareUniqueness(config.sq2, { expectedLength: 25, expectedAlphabet: alpha, label: 'key2' }),
        ],
      };
    },
    buildPreview(input, config) {
      const { alphabet } = config.params;
      const aliases = alphabet === 'ij' ? { J: 'I' } : {};
      const squares = [
        makeSquareDescriptor({ id: 'topLeft', label: 'Top-Left Plaintext', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.plain, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
        makeSquareDescriptor({ id: 'topRight', label: 'Top-Right Cipher (key1)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.sq1, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
        makeSquareDescriptor({ id: 'bottomLeft', label: 'Bottom-Left Cipher (key2)', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.sq2, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
        makeSquareDescriptor({ id: 'bottomRight', label: 'Bottom-Right Plaintext', rows: 5, cols: 5, matrix: buildMatrixFromFlat(config.plain, 5, 5), rowHeaders: HEADERS_5, colHeaders: HEADERS_5, aliases }),
      ];
      let s = normalizeLetters25(input, alphabet);
      if (s.length % 2 !== 0) s += 'X';
      let out = '';
      const digraphs = [];
      for (let i = 0; i < s.length; i += 2) {
        const ia = config.plain.indexOf(s[i]);
        const ib = config.plain.indexOf(s[i + 1]);
        const r1 = Math.floor(ia / 5), c1 = ia % 5;
        const r2 = Math.floor(ib / 5), c2 = ib % 5;
        const pairOut = config.sq1[r1 * 5 + c2] + config.sq2[r2 * 5 + c1];
        out += pairOut;
        digraphs.push({ pair: s[i] + s[i + 1], output: pairOut, from: [[r1, c1], [r2, c2]], to: [[r1, c2], [r2, c1]] });
      }
      return { layout: '2x2', squares, digraphs, previewOutput: out };
    },
  },

  // 8. bifid
  {
    opId: 'bifid',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'bifid-5x5',
    paramKeys: ['key', 'period'],
    defaultParams: { key: AZ_NO_J, period: 5 },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, editableTable: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const table = stripSpace(params.key).toUpperCase();
      return { table, period: parseIntStrict(params.period) };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 25, label: 'key' });
      if (!squareCheck.valid) {
        if (squareCheck.duplicates.length > 0) {
          pushErr(errors, 'SQUARE_DUPLICATE', 'key', `Duplicate characters in Bifid 5×5 square: ${squareCheck.duplicates.map((d) => d.char).join(', ')}`, squareCheck);
        }
        if (squareCheck.actualLength !== 25) {
          pushErr(errors, 'SQUARE_LENGTH', 'key', `Bifid square requires 25 characters (got ${squareCheck.actualLength})`, squareCheck);
        }
      }
      if (config.period === null || config.period < 1) {
        pushErr(errors, 'PARAM_RANGE', 'period', `Bifid period must be a positive integer (got ${config.params.period})`);
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Bifid Square',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.table, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
      });
      const poly = polyEncryptCore(onlyLetters(input), config.table, '12345');
      const period = config.period;
      let mixed = '';
      const blocks = [];
      for (let i = 0; i < poly.length; i += period * 2) {
        const chunk = poly.slice(i, i + period * 2);
        let rowsStream = '';
        let colsStream = '';
        for (let j = 0; j < chunk.length; j++) {
          if (j % 2 === 0) rowsStream += chunk[j];
          else colsStream += chunk[j];
        }
        const combined = rowsStream + colsStream;
        mixed += combined;
        blocks.push({ rowsStream, colsStream, combined, output: polyDecryptCore(combined, config.table, '12345') });
      }
      return { squares: [sq], blocks, previewOutput: polyDecryptCore(mixed, config.table, '12345') };
    },
  },

  // 9. trifid
  {
    opId: 'trifid',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'trifid-3x3x3',
    paramKeys: ['key', 'period'],
    defaultParams: { key: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.', period: 5 },
    gridSpec: { squareCount: 3, rows: 3, cols: 3, size: 27, editableTable: true, rowHeaders: HEADERS_3, colHeaders: HEADERS_3 },
    parse(params) {
      const keyStr = String(params.key ?? '').toUpperCase();
      return { keyStr, period: parseIntStrict(params.period) };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
      }
      const eff = config.keyStr;
      const squareCheck = checkSquareUniqueness(eff, { expectedLength: 27, label: 'key' });
      if (!squareCheck.valid) {
        if (squareCheck.duplicates.length > 0) {
          pushErr(errors, 'SQUARE_DUPLICATE', 'key', `Duplicate characters in Trifid 27-char key: ${squareCheck.duplicates.map((d) => d.char).join(', ')}`, squareCheck);
        }
        if (squareCheck.actualLength !== 27) {
          pushErr(errors, 'SQUARE_LENGTH', 'key', `Trifid key requires exactly 27 characters (got ${squareCheck.actualLength})`, squareCheck);
        }
      }
      if (config.period === null || config.period < 1) {
        pushErr(errors, 'PARAM_RANGE', 'period', `Trifid period must be a positive integer (got ${config.params.period})`);
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const k = config.keyStr || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.';
      const layers = [k.slice(0, 9), k.slice(9, 18), k.slice(18, 27)];
      const squares = layers.map((layer, idx) =>
        makeSquareDescriptor({
          id: `layer${idx + 1}`,
          label: `Layer ${idx + 1} (3×3)`,
          rows: 3,
          cols: 3,
          matrix: buildMatrixFromFlat(layer, 3, 3),
          rowHeaders: HEADERS_3,
          colHeaders: HEADERS_3,
        })
      );
      const keySet = new Set(k);
      const clean = [...input.toUpperCase()].filter((c) => keySet.has(c));
      const coordOf = (ch) => {
        for (let l = 0; l < 3; l++) {
          const p = layers[l].indexOf(ch);
          if (p !== -1) return `${l + 1}${Math.floor(p / 3) + 1}${(p % 3) + 1}`;
        }
        return '000';
      };
      const digits = clean.map(coordOf).join('');
      const period = config.period;
      let mixed = '';
      const blocks = [];
      for (let i = 0; i < digits.length; i += period * 3) {
        const chunk = digits.slice(i, i + period * 3);
        let a = '', b = '', c = '';
        for (let j = 0; j < chunk.length; j++) {
          if (j % 3 === 0) a += chunk[j];
          else if (j % 3 === 1) b += chunk[j];
          else c += chunk[j];
        }
        mixed += a + b + c;
        blocks.push({ layerStream: a, rowStream: b, colStream: c });
      }
      let out = '';
      for (let i = 0; i + 3 <= mixed.length; i += 3) {
        const l = Number(mixed[i]) - 1;
        const r = Number(mixed[i + 1]) - 1;
        const c = Number(mixed[i + 2]) - 1;
        out += layers[l][r * 3 + c];
      }
      return { squares, blocks, previewOutput: out };
    },
  },

  // 10. Digrafid (3x9 + 3x3 + 9x3)
  {
    opId: 'dcode-extras-2026-10/e4-digrafid',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'digrafid-3x9-9x3',
    paramKeys: ['text', 'grid1Key', 'grid2Key'],
    defaultParams: { text: '', grid1Key: '', grid2Key: '' },
    gridSpec: { squareCount: 3, shapes: [[3, 9], [3, 3], [9, 3]], size: 27, keyed: true },
    parse(params) {
      const g1 = digrafidBuildGrid(params.grid1Key, 3, 9);
      const g2 = digrafidBuildGrid(params.grid2Key, 9, 3);
      return { g1, g2 };
    },
    validate(config, errors) {
      for (const field of ['text', 'grid1Key', 'grid2Key']) {
        if (typeof config.params[field] !== 'string') {
          pushErr(errors, 'PARAM_TYPE', field, `${field} must be a string`);
        }
      }
      for (const field of ['grid1Key', 'grid2Key']) {
        const v = config.params[field];
        if (typeof v === 'string' && v.trim() !== '' && v.toUpperCase().replace(/[^A-Z#]/g, '').length === 0) {
          pushErr(errors, 'KEY_CHARS', field, `Non-empty ${field} must contain at least one A-Z or # character`);
        }
      }
      const c1 = checkSquareUniqueness(config.g1.flat(), { expectedLength: 27, expectedAlphabet: DIGRAFID_ALPHA, label: 'grid1' });
      const c2 = checkSquareUniqueness(config.g2.flat(), { expectedLength: 27, expectedAlphabet: DIGRAFID_ALPHA, label: 'grid2' });
      return { squareChecks: [c1, c2] };
    },
    buildPreview(input, config) {
      const { g1, g2 } = config;
      const squares = [
        makeSquareDescriptor({ id: 'grid1', label: 'Grid 1 (3×9)', rows: 3, cols: 9, matrix: g1, rowHeaders: HEADERS_3, colHeaders: HEADERS_9 }),
        makeSquareDescriptor({ id: 'grid3', label: 'Center Number Grid (3×3)', rows: 3, cols: 3, matrix: DIGRAFID_G3.map((r) => r.map(String)), rowHeaders: HEADERS_3, colHeaders: HEADERS_3 }),
        makeSquareDescriptor({ id: 'grid2', label: 'Grid 2 (9×3)', rows: 9, cols: 3, matrix: g2, rowHeaders: HEADERS_9, colHeaders: HEADERS_3 }),
      ];
      const p1 = new Map();
      const p2 = new Map();
      g1.forEach((row, r) => row.forEach((ch, c) => p1.set(ch, [r, c])));
      g2.forEach((row, r) => row.forEach((ch, c) => p2.set(ch, [r, c])));
      let s = String(input).toUpperCase().replace(/[^A-Z#]/g, '');
      if (s.length) {
        while (s.length % 6 !== 0) s += '#';
      }
      let out = '';
      const blocks = [];
      for (let i = 0; i < s.length; i += 6) {
        const b = s.slice(i, i + 6);
        const trips = [];
        for (let j = 0; j < 6; j += 2) {
          const [r1, c1] = p1.get(b[j]);
          const [r2, c2] = p2.get(b[j + 1]);
          trips.push([c1 + 1, DIGRAFID_G3[r1][c2], r2 + 1]);
        }
        const cols = [0, 1, 2].map((k) => trips.map((t) => t[k]));
        let blockOut = '';
        for (const [x, y, z] of cols) {
          const [ly, cy] = DIGRAFID_P3.get(y);
          blockOut += g1[ly][x - 1] + g2[z - 1][cy];
        }
        out += blockOut;
        blocks.push({ inputBlock: b, triplets: trips, transposed: cols, outputBlock: blockOut });
      }
      return { squares, blocks, previewOutput: out };
    },
  },

  // 11. adfgx
  {
    opId: 'adfgx',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'adfgx-5x5',
    paramKeys: ['table', 'key'],
    defaultParams: { table: AZ_NO_J, key: 'BATTLE' },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, editableTable: true, rowHeaders: HEADERS_ADFGX, colHeaders: HEADERS_ADFGX },
    parse(params) {
      return {
        table: stripSpace(params.table).toUpperCase(),
        transpositionKey: [...new Set(String(params.key ?? ''))],
      };
    },
    validate(config, errors) {
      if (typeof config.params.table !== 'string') pushErr(errors, 'PARAM_TYPE', 'table', 'table must be a string');
      if (typeof config.params.key !== 'string' || !config.params.key.trim()) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'ADFGX transposition key must be a non-empty string');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 25, label: 'table' });
      if (!squareCheck.valid) {
        if (squareCheck.duplicates.length > 0) {
          pushErr(errors, 'SQUARE_DUPLICATE', 'table', `Duplicate characters in ADFGX 5×5 table: ${squareCheck.duplicates.map((d) => d.char).join(', ')}`, squareCheck);
        }
        if (squareCheck.actualLength !== 25) {
          pushErr(errors, 'SQUARE_LENGTH', 'table', `ADFGX 5×5 table requires 25 characters (got ${squareCheck.actualLength})`, squareCheck);
        }
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 ADFGX Square',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.table, 5, 5),
        rowHeaders: HEADERS_ADFGX,
        colHeaders: HEADERS_ADFGX,
        aliases: { J: 'I' },
      });
      const poly = polyEncryptCore(input, config.table, 'ADFGX', ['J', 'I']);
      const key = config.transpositionKey;
      const cols = key.map(() => []);
      for (let i = 0; i < poly.length; i++) cols[i % key.length].push(poly[i]);
      const order = key.map((c, i) => [c, i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      const out = order.map(([, i]) => cols[i].join('')).join('');
      return {
        squares: [sq],
        fractionated: poly,
        transposition: {
          keyChars: key,
          readColOrder: order.map(([, i]) => i),
          columns: cols,
        },
        previewOutput: out,
      };
    },
  },

  // 12. adfgvx
  {
    opId: 'adfgvx',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'adfgvx-6x6',
    paramKeys: ['table', 'key'],
    defaultParams: { table: TABLE_ADFGVX, key: 'BATTLE' },
    gridSpec: { squareCount: 1, rows: 6, cols: 6, size: 36, editableTable: true, rowHeaders: HEADERS_ADFGVX, colHeaders: HEADERS_ADFGVX },
    parse(params) {
      return {
        table: stripSpace(params.table).toUpperCase(),
        transpositionKey: [...new Set(String(params.key ?? ''))],
      };
    },
    validate(config, errors) {
      if (typeof config.params.table !== 'string') pushErr(errors, 'PARAM_TYPE', 'table', 'table must be a string');
      if (typeof config.params.key !== 'string' || !config.params.key.trim()) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'ADFGVX transposition key must be a non-empty string');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 36, label: 'table' });
      if (!squareCheck.valid) {
        if (squareCheck.duplicates.length > 0) {
          pushErr(errors, 'SQUARE_DUPLICATE', 'table', `Duplicate characters in ADFGVX 6×6 table: ${squareCheck.duplicates.map((d) => d.char).join(', ')}`, squareCheck);
        }
        if (squareCheck.actualLength !== 36) {
          pushErr(errors, 'SQUARE_LENGTH', 'table', `ADFGVX 6×6 table requires 36 characters (got ${squareCheck.actualLength})`, squareCheck);
        }
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '6×6 ADFGVX Square',
        rows: 6,
        cols: 6,
        matrix: buildMatrixFromFlat(config.table, 6, 6),
        rowHeaders: HEADERS_ADFGVX,
        colHeaders: HEADERS_ADFGVX,
      });
      const poly = polyEncryptCore(input, config.table, 'ADFGVX', ['', '']);
      const key = config.transpositionKey;
      const cols = key.map(() => []);
      for (let i = 0; i < poly.length; i++) cols[i % key.length].push(poly[i]);
      const order = key.map((c, i) => [c, i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      const out = order.map(([, i]) => cols[i].join('')).join('');
      return {
        squares: [sq],
        fractionated: poly,
        transposition: {
          keyChars: key,
          readColOrder: order.map(([, i]) => i),
          columns: cols,
        },
        previewOutput: out,
      };
    },
  },

  // 13. nihilist (keyed Polybius)
  {
    opId: 'nihilist',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'nihilist-polybius-5x5',
    paramKeys: ['key'],
    defaultParams: { key: 'KEY' },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const eff = String(params.key ?? '');
      const table = classicNihilistTable(eff);
      return { effectiveKey: eff, table };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
        return {};
      }
      const eff = config.params.key;
      const stripped = stripSpace(eff).toUpperCase();
      if (!stripped) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'Nihilist keyword cannot be empty');
      }
      if (/[^A-Z]/.test(stripped)) {
        pushErr(errors, 'KEY_CHAR', 'key', 'Nihilist keyword must contain only ASCII letters and whitespace');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: 'nihilist' });
      if (!squareCheck.valid) {
        pushErr(errors, 'SQUARE_OVERFLOW', 'key', 'Nihilist 5×5 square must resolve to 25 unique A-Z letters without J', squareCheck);
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Keyed Polybius Square',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.table, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
      });
      const out = polyEncryptCore(input, config.table, '12345');
      return { squares: [sq], previewOutput: out };
    },
  },

  // 14. nihilistCipher (Polybius + additive key)
  {
    opId: 'nihilistCipher',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'nihilist-additive-5x5',
    paramKeys: ['keyword', 'key'],
    defaultParams: { keyword: '', key: '' },
    exampleParams: { keyword: 'ZEBRAS', key: 'RUSSIAN' },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const table = buildKeyedSquare25(params.keyword || '', 'ij');
      return { table };
    },
    validate(config, errors) {
      if (typeof config.params.keyword !== 'string') pushErr(errors, 'PARAM_TYPE', 'keyword', 'keyword must be a string');
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
      } else if (normalizeLetters25(config.params.key, 'ij').length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'Nihilist additive key must contain at least one A-Z letter');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: 'square' });
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Nihilist Polybius Square',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.table, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases: { J: 'I' },
      });
      const toNums = (str) =>
        [...normalizeLetters25(str, 'ij')].map((ch) => {
          const c = sq.charToCoord[ch];
          return (c.row + 1) * 10 + (c.col + 1);
        });
      const ptNums = toNums(input);
      const keyNums = toNums(config.params.key);
      const sums = ptNums.map((n, i) => n + keyNums[i % keyNums.length]);
      return {
        squares: [sq],
        plaintextNumbers: ptNums,
        keyNumbers: keyNums,
        sums,
        previewOutput: sums.join(' '),
      };
    },
  },

  // 15. tapCode
  {
    opId: 'tapCode',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'tap-code-5x5',
    paramKeys: ['merge', 'compat'],
    defaultParams: { merge: 'ij', compat: false },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const isKc = params.merge === 'kc';
      const table = isKc ? AZ_NO_K : AZ_NO_J;
      return { table, aliases: isKc ? { K: 'C' } : { J: 'I' } };
    },
    validate(config, errors) {
      if (!['ij', 'kc'].includes(config.params.merge)) {
        pushErr(errors, 'PARAM_ENUM', 'merge', `merge must be "ij" or "kc" (got "${config.params.merge}")`);
      }
      if (typeof config.params.compat !== 'boolean') {
        pushErr(errors, 'PARAM_TYPE', 'compat', 'compat must be a boolean');
      }
      const squareCheck = checkSquareUniqueness(config.table, { expectedLength: 25, label: 'tapCode' });
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: config.params.merge === 'kc' ? '5×5 Tap Code (K→C)' : '5×5 Tap Code (I/J Merged)',
        rows: 5,
        cols: 5,
        matrix: buildMatrixFromFlat(config.table, 5, 5),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases: config.aliases,
      });
      const up = onlyLetters(input).toUpperCase();
      const taps = [...up].map((ch) => {
        const c = sq.charToCoord[ch];
        return {
          char: ch,
          code: c.code,
          row: c.row,
          col: c.col,
          dots: `${'.'.repeat(c.row + 1)} ${'.'.repeat(c.col + 1)}`,
        };
      });
      const out = taps.map((t) => t.code).join(config.params.compat ? '' : ' ');
      return { squares: [sq], taps, previewOutput: out };
    },
  },

  // 16. collon
  {
    opId: 'collon',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'collon-5x5',
    paramKeys: ['grid', 'series'],
    defaultParams: { grid: AZ_NO_J, series: 2 },
    gridSpec: { squareCount: 1, rows: 5, cols: 5, size: 25, editableTable: true },
    parse(params) {
      const res = parse25OrKeywordGrid(params.grid);
      return { gridResult: res, series: parseIntStrict(params.series) };
    },
    validate(config, errors) {
      if (typeof config.params.grid !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'grid', 'grid must be a string');
      } else if (!config.gridResult.ok) {
        pushErr(errors, config.gridResult.code, 'grid', config.gridResult.message, config.gridResult.check);
      }
      if (config.series === null || config.series < 1) {
        pushErr(errors, 'PARAM_RANGE', 'series', `Collon series length must be a positive integer (got ${config.params.series})`);
      }
      return { squareChecks: config.gridResult.check ? [config.gridResult.check] : [] };
    },
    buildPreview(input, config) {
      const mat = buildMatrixFromFlat(config.gridResult.square, 5, 5);
      const rowHeads = mat.map((r) => r[0]);
      const colTails = mat[4].slice();
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '5×5 Collon Square (Row-Head / Col-Tail)',
        rows: 5,
        cols: 5,
        matrix: mat,
        rowHeaders: rowHeads,
        colHeaders: colTails,
      });
      const letters = [...input.toUpperCase()].filter((c) => c >= 'A' && c <= 'Z');
      const N = config.series;
      let out = '';
      const seriesGroups = [];
      for (let i = 0; i < letters.length; i += N) {
        const chunk = letters.slice(i, i + N);
        let heads = '';
        let tails = '';
        for (const ch of chunk) {
          const coord = sq.charToCoord[ch];
          if (!coord) fail('COLLON_CHAR', `Character "${ch}" is not present in the 5×5 Collon square`);
          heads += mat[coord.row][0];
          tails += mat[4][coord.col];
        }
        out += heads + tails;
        seriesGroups.push({ letters: chunk.join(''), heads, tails, output: heads + tails });
      }
      return { squares: [sq], seriesGroups, previewOutput: out };
    },
  },

  // 17. slidefair
  {
    opId: 'slidefair',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'slidefair-tableau-26x26',
    paramKeys: ['keyword', 'table'],
    defaultParams: { keyword: 'DIGRAPH', table: 'vigenere' },
    gridSpec: { squareCount: 1, rows: 26, cols: 26, size: 676, keyed: true },
    parse(params) {
      const keyLetters = [...String(params.keyword ?? '').toUpperCase()].filter((c) => AZ.includes(c));
      return { keyLetters, tableKind: params.table };
    },
    validate(config, errors) {
      if (typeof config.params.keyword !== 'string' || config.keyLetters.length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'keyword', 'Slidefair keyword must contain at least one A-Z letter');
      }
      if (!['vigenere', 'variant', 'beaufort'].includes(config.tableKind)) {
        pushErr(errors, 'PARAM_ENUM', 'table', `Slidefair table must be "vigenere", "variant", or "beaufort" (got "${config.tableKind}")`);
      }
      const alphabetCheck = checkSquareUniqueness(AZ, { expectedLength: 26, expectedAlphabet: AZ, label: 'tableau-alphabet' });
      return { squareChecks: [alphabetCheck] };
    },
    buildPreview(input, config) {
      const kind = config.tableKind;
      const tableauMatrix = Array.from({ length: 26 }, (_, k) =>
        slidefairTableRow(kind, k).map((v) => AZ[v])
      );
      const sq = makeSquareDescriptor({
        id: 'tableau',
        label: `26×26 Slidefair Tableau (${kind})`,
        rows: 26,
        cols: 26,
        matrix: tableauMatrix,
        rowHeaders: [...AZ],
        colHeaders: [...AZ],
      });
      const activeKeyRows = config.keyLetters.map((kch) => ({
        keyChar: kch,
        rowIndex: AZ.indexOf(kch),
        row: tableauMatrix[AZ.indexOf(kch)],
      }));
      const letters = [...input.toUpperCase()].filter((c) => AZ.includes(c));
      if (letters.length % 2 === 1) letters.push('X');
      let out = '';
      const digraphs = [];
      for (let i = 0; i < letters.length; i += 2) {
        const keyChar = config.keyLetters[(i / 2) % config.keyLetters.length];
        const k = AZ.indexOf(keyChar);
        const row = slidefairTableRow(kind, k);
        const c1 = AZ.indexOf(letters[i]);
        const c2 = row.indexOf(AZ.indexOf(letters[i + 1]));
        let pairOut, rule;
        if (c1 === c2) {
          rule = 'same-col-right';
          const s = (c1 + 1) % 26;
          pairOut = AZ[s] + AZ[row[s]];
        } else {
          rule = 'rectangle';
          pairOut = AZ[c2] + AZ[row[c1]];
        }
        out += pairOut;
        digraphs.push({ pair: letters[i] + letters[i + 1], keyChar, output: pairOut, rule, cols: [c1, c2] });
      }
      return { squares: [sq], activeKeyRows, digraphs, previewOutput: out };
    },
  },

  // 18. phillips
  {
    opId: 'phillips',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'phillips-8x-5x5',
    paramKeys: ['grid', 'period', 'rowShift', 'colShift'],
    defaultParams: { grid: PHILLIPS_DEFAULT_GRID, period: 5, rowShift: 1, colShift: 1 },
    gridSpec: { squareCount: 8, rows: 5, cols: 5, size: 25, editableTable: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      return {
        gridResult: parse25OrKeywordGrid(params.grid),
        period: parseIntStrict(params.period),
        rowShift: parseIntStrict(params.rowShift),
        colShift: parseIntStrict(params.colShift),
      };
    },
    validate(config, errors) {
      if (typeof config.params.grid !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'grid', 'grid must be a string');
      } else if (!config.gridResult.ok) {
        pushErr(errors, config.gridResult.code, 'grid', config.gridResult.message, config.gridResult.check);
      }
      if (config.period === null || config.period < 1) {
        pushErr(errors, 'PARAM_RANGE', 'period', `Phillips period must be a positive integer (got ${config.params.period})`);
      }
      if (config.rowShift === null) {
        pushErr(errors, 'PARAM_TYPE', 'rowShift', `rowShift must be an integer (got ${config.params.rowShift})`);
      }
      if (config.colShift === null) {
        pushErr(errors, 'PARAM_TYPE', 'colShift', `colShift must be an integer (got ${config.params.colShift})`);
      }
      return { squareChecks: config.gridResult.check ? [config.gridResult.check] : [] };
    },
    buildPreview(input, config) {
      const base = config.gridResult.square;
      const orders = phillipsRowOrders();
      const squares = orders.map((ord, idx) => {
        const mat = ord.map((r) => [...base.slice(r * 5, r * 5 + 5)]);
        return makeSquareDescriptor({
          id: `square${idx + 1}`,
          label: `Phillips Square #${idx + 1}`,
          rows: 5,
          cols: 5,
          matrix: mat,
          rowHeaders: HEADERS_5,
          colHeaders: HEADERS_5,
        });
      });
      const letters = [...input.toUpperCase()].filter((c) => c >= 'A' && c <= 'Z');
      const T = config.period;
      const dr = config.rowShift;
      const dc = config.colShift;
      let out = '';
      const mappings = [];
      letters.forEach((ch, i) => {
        const sqIdx = Math.floor(i / T) % 8;
        const sq = squares[sqIdx];
        const coord = sq.charToCoord[ch];
        if (!coord) fail('PHILLIPS_CHAR', `Character "${ch}" is not present in the 25-letter Phillips square`);
        const nr = (((coord.row + dr) % 5) + 5) % 5;
        const nc = (((coord.col + dc) % 5) + 5) % 5;
        const outCh = sq.matrix[nr][nc];
        out += outCh;
        mappings.push({ index: i, squareIndex: sqIdx, input: ch, from: [coord.row, coord.col], to: [nr, nc], output: outCh });
      });
      return { squares, rowOrders: orders, mappings, previewOutput: out };
    },
  },

  // 19. monomeBinome
  {
    opId: 'monomeBinome',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'monome-binome-checkerboard',
    paramKeys: ['keyword', 'rowkeys', 'grid'],
    defaultParams: { keyword: '', rowkeys: '3,7', grid: '3x10' },
    gridSpec: { squareCount: 1, rows: 3, cols: 10, keyed: true },
    parse(params) {
      const rowKeyRes = parseMonomeRowKeys(params.rowkeys || '3,7');
      const gridMode = params.grid || '3x10';
      const board = rowKeyRes.ok ? buildMonomeBoard(params.keyword || '', rowKeyRes.rowKeys, gridMode) : null;
      return { rowKeyRes, gridMode, board };
    },
    validate(config, errors) {
      if (typeof config.params.keyword !== 'string') pushErr(errors, 'PARAM_TYPE', 'keyword', 'keyword must be a string');
      if (!['3x10', '3x8'].includes(config.gridMode)) {
        pushErr(errors, 'PARAM_ENUM', 'grid', `grid must be "3x10" or "3x8" (got "${config.gridMode}")`);
      }
      if (!config.rowKeyRes.ok) {
        pushErr(errors, config.rowKeyRes.code, 'rowkeys', config.rowKeyRes.message);
      }
      const checks = config.board
        ? [checkSquareUniqueness(config.board.alpha, { expectedLength: config.board.isBig ? 28 : 24, label: 'monomeBinome' })]
        : [];
      return { squareChecks: checks };
    },
    buildPreview(input, config) {
      const { board } = config;
      const sq = makeSquareDescriptor({
        id: 'checkerboard',
        label: `Monome-Binome (${config.gridMode})`,
        rows: 3,
        cols: board.colHeaders.length,
        matrix: board.matrix,
        rowHeaders: board.rowHeaders,
        colHeaders: board.colHeaders,
        aliases: board.merge,
      });
      const keep = (c) => (board.isBig ? AZ.includes(c) || c === ' ' || c === '*' : AZ.includes(c));
      const src = [...input.toUpperCase()].map((c) => board.merge[c] || c).filter(keep);
      let out = '';
      const mappings = [];
      for (const ch of src) {
        const coord = sq.charToCoord[ch];
        out += coord.code;
        mappings.push({ input: ch, code: coord.code, length: coord.code.length, row: coord.row, col: coord.col });
      }
      return { squares: [sq], rowKeys: config.rowKeyRes.rowKeys, mappings, previewOutput: out };
    },
  },

  // 20. straddleCheckerboard
  {
    opId: 'straddleCheckerboard',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'straddle-checkerboard-3x10',
    paramKeys: ['high', 'blanks', 'lower'],
    defaultParams: { high: STRADDLE_DEF_HIGH, blanks: STRADDLE_DEF_BLANKS, lower: STRADDLE_DEF_LOWER },
    gridSpec: { squareCount: 1, rows: 3, cols: 10, size: 28, editableTable: true },
    parse(params) {
      const high = String(params.high ?? STRADDLE_DEF_HIGH).toUpperCase().replace(/[^A-Z]/g, '');
      const blanks = String(params.blanks ?? STRADDLE_DEF_BLANKS).replace(/[^0-9]/g, '');
      const lower = String(params.lower ?? STRADDLE_DEF_LOWER).toUpperCase();
      return { high, blanks, lower };
    },
    validate(config, errors) {
      for (const f of ['high', 'blanks', 'lower']) {
        if (typeof config.params[f] !== 'string') pushErr(errors, 'PARAM_TYPE', f, `${f} must be a string`);
      }
      const { high, blanks, lower } = config;
      const highCheck = checkSquareUniqueness(high, { expectedLength: 8, label: 'high' });
      if (!highCheck.valid) {
        pushErr(
          errors,
          highCheck.duplicates.length > 0 ? 'SQUARE_DUPLICATE' : 'SQUARE_LENGTH',
          'high',
          'high must contain exactly 8 unique A-Z letters',
          highCheck
        );
      }
      if (blanks.length !== 2 || blanks[0] === blanks[1]) {
        pushErr(errors, 'BLANKS_INVALID', 'blanks', 'blanks must contain 2 distinct digits in 0..9');
      }
      if (lower.length !== 20) {
        pushErr(errors, 'SQUARE_LENGTH', 'lower', `lower must contain exactly 20 characters (got ${lower.length})`);
      }
      const combinedCheck = checkSquareUniqueness(high + lower, { expectedLength: 28, label: 'checkerboard' });
      if (combinedCheck.duplicates.length > 0) {
        pushErr(
          errors,
          'SQUARE_DUPLICATE',
          'lower',
          `Duplicate characters across checkerboard rows: ${combinedCheck.duplicates.map((d) => d.char).join(', ')}`,
          combinedCheck
        );
      }
      return { squareChecks: [highCheck, combinedCheck] };
    },
    buildPreview(input, config) {
      const { high, blanks, lower } = config;
      const blankCols = [Number(blanks[0]), Number(blanks[1])];
      const row0 = new Array(10).fill(null);
      let hi = 0;
      for (let col = 0; col < 10; col++) {
        if (!blankCols.includes(col)) row0[col] = high[hi++];
      }
      const row1 = [...lower.slice(0, 10)];
      const row2 = [...lower.slice(10, 20)];
      const sq = makeSquareDescriptor({
        id: 'checkerboard',
        label: '3×10 Straddling Checkerboard',
        rows: 3,
        cols: 10,
        matrix: [row0, row1, row2],
        rowHeaders: ['', blanks[0], blanks[1]],
        colHeaders: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
      });
      let out = '';
      const mappings = [];
      for (const ch of input.toUpperCase()) {
        const coord = sq.charToCoord[ch];
        if (coord) {
          out += coord.code;
          mappings.push({ input: ch, code: coord.code, row: coord.row, col: coord.col });
        }
      }
      return { squares: [sq], blankCols, mappings, previewOutput: out };
    },
  },

  // 21. bazeries
  {
    opId: 'bazeries',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'bazeries-dual-5x5',
    paramKeys: ['key'],
    defaultParams: { key: '81257' },
    gridSpec: { squareCount: 2, rows: 5, cols: 5, size: 25, keyed: true, rowHeaders: HEADERS_5, colHeaders: HEADERS_5 },
    parse(params) {
      const keyStr = String(params.key ?? '').trim();
      const validSyntax = /^[1-9]+$/.test(keyStr);
      const keyInt = validSyntax ? parseInt(keyStr, 10) : null;
      const mats = validSyntax && Number.isSafeInteger(keyInt) && keyInt <= 999999999999 ? bazBuildMatrices(keyInt) : null;
      return { keyStr, keyInt, mats };
    },
    validate(config, errors) {
      const { keyStr, keyInt, mats } = config;
      if (!/^[0-9]+$/.test(keyStr)) {
        pushErr(errors, 'KEY_NUMERIC', 'key', `Bazeries key must consist of digits 1..9 (got "${keyStr}")`);
        return {};
      }
      if (keyStr.includes('0')) {
        pushErr(errors, 'KEY_ZERO_DIGIT', 'key', 'Bazeries key cannot contain digit 0 (group sizes must be >= 1)');
        return {};
      }
      if (!Number.isSafeInteger(keyInt) || keyInt > 999999999999) {
        pushErr(errors, 'KEY_RANGE', 'key', 'Bazeries key exceeds supported numeric range (<= 999999999999)');
        return {};
      }
      const c1 = checkSquareUniqueness(mats.stdMatrix.flat().map((c) => c.toUpperCase()), { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: 'standardSquare' });
      const c2 = checkSquareUniqueness(mats.keyFlat.toUpperCase(), { expectedLength: 25, expectedAlphabet: AZ_NO_J, label: 'keySquare' });
      return { squareChecks: [c1, c2] };
    },
    buildPreview(input, config) {
      const { mats, keyStr } = config;
      const digitos = [...keyStr].map(Number);
      const stdSq = makeSquareDescriptor({
        id: 'standard',
        label: '5×5 Standard Square (Column-Major)',
        rows: 5,
        cols: 5,
        matrix: mats.stdMatrix.map((row) => row.map((c) => c.toUpperCase())),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
        aliases: { J: 'I' },
      });
      const keySq = makeSquareDescriptor({
        id: 'keyed',
        label: `5×5 Key Square (${mats.keyWord})`,
        rows: 5,
        cols: 5,
        matrix: mats.keyMatrix.map((row) => row.map((c) => c.toUpperCase())),
        rowHeaders: HEADERS_5,
        colHeaders: HEADERS_5,
      });
      const texto = input.replace(/ /g, '').toLowerCase().replace(/j/g, 'i');
      let reversed = '';
      const groups = [];
      let i = 0;
      let di = 0;
      while (i < texto.length) {
        const d = digitos[di % digitos.length];
        const chunk = texto.slice(i, i + d);
        const rev = [...chunk].reverse().join('');
        reversed += `${rev} `;
        groups.push({ size: d, original: chunk, reversed: rev });
        i += d;
        di++;
      }
      let out = '';
      for (const ch of reversed) {
        if (ch === ' ') out += ' ';
        else if (own(mats.stdIndices, ch)) {
          const [r, c] = mats.stdIndices[ch];
          out += mats.keyMatrix[r][c];
        } else {
          out += ch;
        }
      }
      return {
        squares: [stdSq, keySq],
        keyWord: mats.keyWord,
        groupSizes: digitos,
        groups,
        previewOutput: out,
      };
    },
  },

  // 22. Grandpre (10x10 homophonic square)
  {
    opId: 'dcode-extras-2026-10/d1-grandpre',
    primitive: SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE,
    variant: 'grandpre-10x10-homophonic',
    paramKeys: ['grid'],
    defaultParams: { grid: '' },
    exampleParams: { grid: GRANDPRE_DEFAULT },
    gridSpec: { squareCount: 1, rows: 10, cols: 10, size: 100, editableTable: true, homophonic: true, rowHeaders: HEADERS_10, colHeaders: HEADERS_10 },
    parse(params) {
      const effective = String(params.grid || GRANDPRE_DEFAULT).toUpperCase().replace(/[^A-Z]/g, '');
      return { effectiveGrid: effective, matrix: buildMatrixFromFlat(effective, 10, 10) };
    },
    validate(config, errors, warnings) {
      if (typeof config.params.grid !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'grid', 'grid must be a string');
        return {};
      }
      const squareCheck = checkSquareUniqueness(config.effectiveGrid, {
        expectedLength: 100,
        expectedAlphabet: AZ,
        allowDuplicates: true,
        label: 'grandpre-10x10',
      });
      if (squareCheck.actualLength !== 100) {
        pushErr(errors, 'SQUARE_LENGTH', 'grid', `Grandpré 10×10 square requires exactly 100 A-Z letters (got ${squareCheck.actualLength})`, squareCheck);
      }
      if (squareCheck.missing.length > 0) {
        pushWarn(warnings, 'SQUARE_MISSING_LETTERS', 'grid', `10×10 square omits alphabet letters: ${squareCheck.missing.join(', ')}`, { missing: squareCheck.missing });
      }
      return { squareChecks: [squareCheck] };
    },
    buildPreview(input, config) {
      const sq = makeSquareDescriptor({
        id: 'main',
        label: '10×10 Grandpré Homophonic Square',
        rows: 10,
        cols: 10,
        matrix: config.matrix,
        rowHeaders: HEADERS_10,
        colHeaders: HEADERS_10,
        homophonic: true,
      });
      const letters = onlyLetters(input).toUpperCase();
      const codes = [];
      const mappings = [];
      for (const ch of letters) {
        const primary = sq.charToCoord[ch];
        if (!primary) fail('GRANDPRE_MISSING_CHAR', `Letter "${ch}" is absent from the 10×10 Grandpré square`);
        codes.push(primary.code);
        mappings.push({
          input: ch,
          code: primary.code,
          row: primary.row,
          col: primary.col,
          homophoneCount: sq.allCoordsByChar[ch].length,
        });
      }
      return { squares: [sq], mappings, previewOutput: codes.join(' ') };
    },
  },

  // ======================== GROUP 2: GRILLE STENCILS (3 ops) ========================

  // 23. turningGrille
  {
    opId: 'turningGrille',
    primitive: SQUARE_CIPHER_PRIMITIVES.GRILLE_STENCIL,
    variant: 'turning-grille-rot90',
    paramKeys: ['n', 'grille', 'dir', 'padChar'],
    defaultParams: { n: 6, grille: '', dir: 'cw', padChar: 'X' },
    gridSpec: { minN: 2, maxN: 12, rotatable: true, rotationSteps: 4, holeChar: '#', solidChar: '.' },
    parse(params, parsedMeta) {
      const n = parseIntStrict(params.n);
      const rawGrille = typeof params.grille === 'string' ? params.grille : '';
      const trimmed = rawGrille.trim();
      let stencilMode = 'canonical';
      let seed = null;
      let matrix = null;

      if (parsedMeta && isDenseArray(parsedMeta.matrix)) {
        stencilMode = parsedMeta.stencilMode || 'matrix';
        seed = parsedMeta.seed ?? null;
        matrix = parsedMeta.matrix.map((row) => (Array.isArray(row) ? row.map(Boolean) : []));
      } else if (n !== null && n >= 2 && n <= 12) {
        if (!trimmed) {
          stencilMode = 'canonical';
          matrix = holesToBoolMatrix(n, turningGrilleCanonicalHoles(n));
        } else if (/^seed:(.+)$/.test(trimmed)) {
          stencilMode = 'seed';
          seed = trimmed.slice(5);
          matrix = holesToBoolMatrix(n, turningGrilleSeededHoles(n, seed));
        } else {
          stencilMode = 'matrix';
          const compact = trimmed.replace(/\s+/g, '');
          if (compact.length === n * n && /^[#.]+$/.test(compact)) {
            matrix = Array.from({ length: n }, (_, r) =>
              Array.from({ length: n }, (_, c) => compact[r * n + c] === '#')
            );
          }
        }
      }
      return { n, dir: params.dir, padChar: params.padChar, stencilMode, seed, matrix };
    },
    serialize(config) {
      let grilleStr = config.params.grille;
      if (config.stencilMode === 'canonical') {
        grilleStr = '';
      } else if (config.stencilMode === 'seed' && config.seed) {
        grilleStr = `seed:${config.seed}`;
      } else if (isDenseArray(config.matrix)) {
        grilleStr = config.matrix.map((row) => row.map((v) => (v ? '#' : '.')).join('')).join('\n');
      }
      return {
        n: config.n,
        grille: grilleStr,
        dir: config.dir,
        padChar: config.padChar,
      };
    },
    validate(config, errors) {
      if (typeof config.params.grille !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'grille', 'grille must be a string');
      }
      if (typeof config.params.padChar !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'padChar', 'padChar must be a string');
      }
      const source = config.stencilMode === 'matrix' && config.matrix ? config.matrix : config.params.grille;
      const rotationCoverage = validateTurningGrilleRotation(config.n, source, config.dir);
      for (const e of rotationCoverage.errors) errors.push(e);
      return { rotationCoverage };
    },
    buildPreview(input, config, validation) {
      const rot = validation.checks.rotationCoverage;
      const n = config.n;
      const capacity = rot.expectedCoverableCells;
      const chars = [...input];
      const pad = config.padChar || 'X';
      const truncated = chars.length > capacity;
      const working = chars.slice(0, capacity);
      while (working.length < capacity) working.push(pad);

      const grid = Array.from({ length: n }, () => new Array(n).fill(''));
      const writeOrder = Array.from({ length: n }, () => new Array(n).fill(-1));
      const passes = [];
      let idx = 0;
      for (const r of rot.rotations) {
        const cells = [];
        for (const [row, col] of r.openCells) {
          const ch = working[idx];
          const isPad = idx >= chars.length;
          grid[row][col] = ch;
          writeOrder[row][col] = idx;
          cells.push({ step: idx, row, col, char: ch, isPad });
          idx++;
        }
        passes.push({ pass: r.pass, angleDeg: r.angleDeg, cells });
      }
      const previewOutput = truncated ? null : grid.map((row) => row.join('')).join('');
      return {
        n,
        dir: config.dir,
        matrix: rot.matrix,
        rotations: rot.rotations,
        coverageCounts: rot.coverageCounts,
        rotationCoverage: rot,
        capacity,
        truncated,
        passes,
        writeOrder,
        filledGrid: grid,
        previewOutput,
      };
    },
  },

  // 24. cardanGrille
  {
    opId: 'cardanGrille',
    primitive: SQUARE_CIPHER_PRIMITIVES.GRILLE_STENCIL,
    variant: 'cardan-fixed-stencil',
    paramKeys: ['mode', 'mask', 'coverText', 'filler', 'seed', 'padChar'],
    defaultParams: { mode: 'fill', mask: '', coverText: '', filler: '', seed: 1, padChar: 'X' },
    exampleParams: { mode: 'fill', mask: 'X_XX\nXX_X\n_XXX\nXXX_', coverText: '', filler: '', seed: 1, padChar: 'X' },
    gridSpec: { rotatable: false, holeChar: '_', solidChar: 'X' },
    parse(params, parsedMeta) {
      let layout = parseCardanMaskLayout(params.mask);
      if (parsedMeta && isDenseArray(parsedMeta.matrix) && parsedMeta.matrix.length > 0) {
        const rebuiltMask = parsedMeta.matrix
          .map((row) => row.map((v) => (v ? '_' : 'X')).join(''))
          .join('\n');
        layout = parseCardanMaskLayout(rebuiltMask);
      }
      return {
        layout,
        matrix: layout.matrix,
        seedNum: Number(params.seed),
      };
    },
    serialize(config) {
      const maskStr =
        isDenseArray(config.matrix) && config.matrix.length > 0
          ? config.matrix.map((row) => row.map((v) => (v ? '_' : 'X')).join('')).join('\n')
          : config.params.mask;
      return {
        mode: config.params.mode,
        mask: maskStr,
        coverText: config.params.coverText,
        filler: config.params.filler,
        seed: config.params.seed,
        padChar: config.params.padChar,
      };
    },
    validate(config, errors) {
      const { mode, mask, coverText, filler, seed, padChar } = config.params;
      if (!['fill', 'hide'].includes(mode)) {
        pushErr(errors, 'PARAM_ENUM', 'mode', `Cardan mode must be "fill" or "hide" (got "${mode}")`);
      }
      if (typeof mask !== 'string') pushErr(errors, 'PARAM_TYPE', 'mask', 'mask must be a string');
      if (typeof coverText !== 'string') pushErr(errors, 'PARAM_TYPE', 'coverText', 'coverText must be a string');
      if (typeof filler !== 'string') pushErr(errors, 'PARAM_TYPE', 'filler', 'filler must be a string');
      if (typeof padChar !== 'string') pushErr(errors, 'PARAM_TYPE', 'padChar', 'padChar must be a string');
      if (typeof seed !== 'number' || !Number.isFinite(seed)) {
        pushErr(errors, 'PARAM_TYPE', 'seed', 'seed must be a finite number');
      }
      if (!config.layout.ok) {
        pushErr(errors, config.layout.code, 'mask', config.layout.message);
      } else if (mode === 'hide' && typeof coverText === 'string') {
        const flatCover = [...coverText.replace(/\r\n/g, '\n')].filter((c) => c !== '\n');
        if (flatCover.length < config.layout.solidCount) {
          pushErr(
            errors,
            'CARDAN_COVER_SHORT',
            'coverText',
            `Cover text requires at least ${config.layout.solidCount} non-newline characters (got ${flatCover.length})`
          );
        }
      }
      return {
        stencilCheck: {
          ok: config.layout.ok,
          totalCells: config.layout.totalCells,
          holeCount: config.layout.holes.length,
          solidCount: config.layout.solidCount,
          rectangular: Boolean(config.layout.rectangular),
        },
      };
    },
    buildPreview(input, config) {
      const { layout } = config;
      const { mode, coverText, filler, seed, padChar } = config.params;
      const secret = [...input];
      const holeIndices = layout.holes.map((h) => h.index);
      const holeSet = new Set(holeIndices);
      const len = layout.totalCells;
      const linear = new Array(len).fill('');
      const pad = padChar || 'X';
      const overflow = secret.length > holeIndices.length;

      if (mode === 'hide') {
        const flatCover = [...String(coverText).replace(/\r\n/g, '\n')].filter((c) => c !== '\n');
        let ci = 0;
        for (let i = 0; i < len; i++) {
          if (!holeSet.has(i)) linear[i] = flatCover[ci++];
        }
      } else {
        const fillerPool = filler ? [...filler] : null;
        const rng = fillerPool ? null : rngFrom(String(seed || 1));
        let fi = 0;
        for (let i = 0; i < len; i++) {
          if (!holeSet.has(i)) {
            linear[i] = fillerPool ? fillerPool[fi++ % fillerPool.length] : AZ[Math.floor(rng() * 26)];
          }
        }
      }

      holeIndices.forEach((h, i) => {
        linear[h] = i < secret.length ? secret[i] : pad;
      });

      const filledGrid = [];
      let cursor = 0;
      for (const row of layout.matrix) {
        const outRow = [];
        for (let c = 0; c < row.length; c++) {
          outRow.push({ char: linear[cursor], isHole: row[c], index: cursor });
          cursor++;
        }
        filledGrid.push(outRow);
      }

      return {
        matrix: layout.matrix,
        holes: layout.holes,
        capacity: holeIndices.length,
        solidCount: layout.solidCount,
        overflow,
        filledGrid,
        previewOutput: overflow ? null : linear.join(''),
      };
    },
  },

  // 25. rs44
  {
    opId: 'rs44',
    primitive: SQUARE_CIPHER_PRIMITIVES.GRILLE_STENCIL,
    variant: 'rs44-stencil-columnar',
    paramKeys: ['stencil', 'colOrder', 'startRow', 'startCol', 'readStart', 'minutes'],
    defaultParams: {
      stencil: DEFAULT_RS44_STENCIL,
      colOrder: DEFAULT_RS44_COL_ORDER,
      startRow: '1',
      startCol: '1',
      readStart: 1,
      minutes: '',
    },
    gridSpec: { defaultRows: 24, defaultCols: 25, rotatable: false, holeChar: '.', solidChar: '#' },
    parse(params, parsedMeta) {
      let stencilText = params.stencil;
      if (parsedMeta && isDenseArray(parsedMeta.matrix) && parsedMeta.matrix.length > 0) {
        stencilText = parsedMeta.matrix.map((row) => row.map((v) => (v ? '.' : '#')).join('')).join('\n');
      }
      const layout = parseRs44StencilLayout(stencilText);
      const colOrderRes = layout.ok ? parseRs44ColOrderStrict(params.colOrder, layout.cols) : null;
      const startRowRes = layout.ok ? parseRs44CoordStrict(params.startRow, layout.rows, 'startRow') : null;
      const startColRes = layout.ok ? parseRs44CoordStrict(params.startCol, layout.cols, 'startCol') : null;
      return {
        layout,
        matrix: layout.ok ? layout.matrix : [],
        colOrderRes,
        startRowRes,
        startColRes,
      };
    },
    serialize(config) {
      const stencilStr =
        isDenseArray(config.matrix) && config.matrix.length > 0
          ? config.matrix.map((row) => row.map((v) => (v ? '.' : '#')).join('')).join('\n')
          : config.params.stencil;
      return {
        stencil: stencilStr,
        colOrder: config.params.colOrder,
        startRow: config.params.startRow,
        startCol: config.params.startCol,
        readStart: config.params.readStart,
        minutes: config.params.minutes,
      };
    },
    validate(config, errors) {
      const { stencil, colOrder, startRow, startCol, readStart, minutes } = config.params;
      if (typeof stencil !== 'string') pushErr(errors, 'PARAM_TYPE', 'stencil', 'stencil must be a string');
      if (typeof colOrder !== 'string') pushErr(errors, 'PARAM_TYPE', 'colOrder', 'colOrder must be a string');
      if (typeof startRow !== 'string') pushErr(errors, 'PARAM_TYPE', 'startRow', 'startRow must be a string');
      if (typeof startCol !== 'string') pushErr(errors, 'PARAM_TYPE', 'startCol', 'startCol must be a string');
      if (typeof minutes !== 'string') pushErr(errors, 'PARAM_TYPE', 'minutes', 'minutes must be a string');

      if (!config.layout.ok) {
        pushErr(errors, config.layout.code, 'stencil', config.layout.message);
        return { stencilCheck: { ok: false } };
      }
      if (!config.colOrderRes.ok) pushErr(errors, config.colOrderRes.code, 'colOrder', config.colOrderRes.message);
      if (!config.startRowRes.ok) pushErr(errors, config.startRowRes.code, 'startRow', config.startRowRes.message);
      if (!config.startColRes.ok) pushErr(errors, config.startColRes.code, 'startCol', config.startColRes.message);

      const minTrim = typeof minutes === 'string' ? minutes.trim() : '';
      if (minTrim !== '') {
        if (!/^\d+$/.test(minTrim)) {
          pushErr(errors, 'RS44_MINUTES_INVALID', 'minutes', `RS44 minutes must be an integer 0..59 (got "${minutes}")`);
        } else {
          const mins = Number(minTrim);
          if (!Number.isInteger(mins) || mins < 0 || mins > 59) {
            pushErr(errors, 'RS44_MINUTES_RANGE', 'minutes', `RS44 minutes out of range 0..59 (got ${mins})`);
          }
        }
      } else {
        const rs = parseIntStrict(readStart);
        if (rs === null || rs < 1 || rs > config.layout.cols) {
          pushErr(errors, 'RS44_READSTART_RANGE', 'readStart', `RS44 readStart must be an integer 1..${config.layout.cols} (got ${readStart})`);
        }
      }

      return {
        stencilCheck: {
          ok: true,
          rows: config.layout.rows,
          cols: config.layout.cols,
          openCount: config.layout.openCount,
          blockedCount: config.layout.rows * config.layout.cols - config.layout.openCount,
        },
      };
    },
    buildPreview(input, config) {
      const { rows, cols, matrix, openCount } = config.layout;
      const colOrder = config.colOrderRes.order;
      const startRow = config.startRowRes.index;
      const startCol = config.startColRes.index;
      const readStart = parseIntStrict(config.params.readStart) ?? 1;
      const minutesRaw = String(config.params.minutes ?? '').trim();

      const total = rows * cols;
      const startLinear = startRow * cols + startCol;
      const openSeq = [];
      for (let step = 0; step < total; step++) {
        const pos = (startLinear + step) % total;
        const r = Math.floor(pos / cols);
        const c = pos % cols;
        if (matrix[r][c]) openSeq.push([r, c]);
      }

      const physOfNum = new Array(cols + 1);
      for (let c = 0; c < cols; c++) physOfNum[colOrder[c]] = c;

      const resolveFirstColNum = (blockLen) => {
        if (minutesRaw !== '') {
          const shift = digitSum(Number(minutesRaw)) + digitSum(blockLen);
          return colOrder[(startCol + shift) % cols];
        }
        return readStart;
      };

      const letters = [...input.toUpperCase()].filter((c) => AZ.includes(c)).join('');
      let rawOut = '';
      let firstBlockGrid = Array.from({ length: rows }, () => new Array(cols).fill(''));
      let firstBlockReadCols = [];
      let firstBlockFirstColNum = resolveFirstColNum(Math.min(letters.length, openCount));

      for (let off = 0; off < letters.length; off += openCount) {
        const chunk = letters.slice(off, off + openCount);
        const usedCells = openSeq.slice(0, chunk.length);
        const occupied = Array.from({ length: rows }, () => new Array(cols).fill(false));
        const mat = Array.from({ length: rows }, () => new Array(cols).fill(''));
        for (let i = 0; i < chunk.length; i++) {
          const [r, c] = usedCells[i];
          occupied[r][c] = true;
          mat[r][c] = chunk[i];
        }
        const firstNum = resolveFirstColNum(chunk.length);
        const readCols = [];
        for (let k = 0; k < cols; k++) {
          const num = ((firstNum - 1 + k) % cols) + 1;
          readCols.push(physOfNum[num]);
        }
        if (off === 0) {
          firstBlockGrid = mat;
          firstBlockReadCols = readCols;
          firstBlockFirstColNum = firstNum;
        }
        for (const c of readCols) {
          for (let r = 0; r < rows; r++) {
            if (occupied[r][c]) rawOut += mat[r][c];
          }
        }
      }

      return {
        rows,
        cols,
        matrix,
        openCount,
        colOrder,
        startCoord: [startRow, startCol],
        openSequence: openSeq,
        firstColNum: firstBlockFirstColNum,
        readColOrder: firstBlockReadCols,
        filledGrid: firstBlockGrid,
        previewOutput: letters.length ? groupBy5(rawOut) : '',
      };
    },
  },

  // ======================== GROUP 3: TRANSPOSITION GRIDS (10 ops) ========================

  // 26. railFence
  {
    opId: 'railFence',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'rail-fence',
    paramKeys: ['rails', 'mode', 'offset'],
    defaultParams: { rails: 2, mode: 'w', offset: 0 },
    gridSpec: { minRails: 2, maxRails: 64, modes: ['w', 'z'] },
    parse(params) {
      return {
        rails: parseIntStrict(params.rails),
        mode: String(params.mode ?? 'w').toLowerCase(),
        offset: parseIntStrict(params.offset),
      };
    },
    validate(config, errors) {
      if (config.rails === null || config.rails < 2 || config.rails > 64) {
        pushErr(errors, 'PARAM_RANGE', 'rails', `rails must be an integer in 2..64 (got ${config.params.rails})`);
      }
      if (config.mode !== 'w' && config.mode !== 'z') {
        pushErr(errors, 'PARAM_ENUM', 'mode', `mode must be "w" or "z" (got "${config.params.mode}")`);
      }
      if (config.offset === null || config.offset < 0 || config.offset > 64) {
        pushErr(errors, 'PARAM_RANGE', 'offset', `offset must be an integer in 0..64 (got ${config.params.offset})`);
      }
      if (config.mode === 'z' && config.offset !== null && config.offset !== 0) {
        pushErr(errors, 'RAIL_Z_OFFSET', 'offset', 'Z-mode rail fence does not support non-zero offset');
      }
      return { transpositionCheck: { ok: errors.length === 0, rails: config.rails, mode: config.mode, offset: config.offset } };
    },
    buildPreview(input, config) {
      const { rails, mode, offset } = config;
      const chars = [...input];
      if (rails >= chars.length) {
        const grid = [chars.slice()];
        const path = chars.map((ch, i) => ({ step: i, row: 0, col: i, char: ch }));
        return { rows: 1, cols: chars.length, grid, writePath: path, readPath: path, noop: true, previewOutput: input };
      }
      if (mode === 'z') {
        const cols = Math.ceil(chars.length / rails);
        const grid = Array.from({ length: rails }, () => new Array(cols).fill(''));
        const writePath = [];
        for (let i = 0; i < chars.length; i++) {
          const r = i % rails;
          const c = Math.floor(i / rails);
          grid[r][c] = chars[i];
          writePath.push({ step: i, row: r, col: c, char: chars[i] });
        }
        const readPath = [];
        let out = '';
        for (let r = 0; r < rails; r++) {
          for (let c = 0; c < cols; c++) {
            if (grid[r][c] !== '') {
              readPath.push({ step: readPath.length, row: r, col: c, char: grid[r][c] });
              out += grid[r][c];
            }
          }
        }
        return { rows: rails, cols, grid, writePath, readPath, previewOutput: out };
      }
      const totalCols = chars.length + offset;
      const pattern = railZigzagPattern(totalCols, rails);
      const grid = Array.from({ length: rails }, () => new Array(totalCols).fill(''));
      const writePath = [];
      for (let i = 0; i < chars.length; i++) {
        const col = offset + i;
        const row = pattern[col];
        grid[row][col] = chars[i];
        writePath.push({ step: i, row, col, char: chars[i] });
      }
      const readPath = [];
      let out = '';
      for (let r = 0; r < rails; r++) {
        for (let c = 0; c < totalCols; c++) {
          if (grid[r][c] !== '') {
            readPath.push({ step: readPath.length, row: r, col: c, char: grid[r][c] });
            out += grid[r][c];
          }
        }
      }
      return { rows: rails, cols: totalCols, offset, grid, writePath, readPath, previewOutput: out };
    },
  },

  // 27. redefence
  {
    opId: 'redefence',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'redefence-rail-order',
    paramKeys: ['rails', 'order', 'key'],
    defaultParams: { rails: 3, order: '', key: '' },
    gridSpec: { minRails: 2, maxRails: 64 },
    parse(params) {
      const hasOrder = typeof params.order === 'string' && params.order.trim() !== '';
      const hasKey = typeof params.key === 'string' && params.key.trim() !== '';
      return {
        rails: parseIntStrict(params.rails),
        hasOrder,
        hasKey,
        orderText: typeof params.order === 'string' ? params.order.trim() : '',
        keyText: typeof params.key === 'string' ? params.key.trim() : '',
      };
    },
    validate(config, errors) {
      if (typeof config.params.order !== 'string') pushErr(errors, 'PARAM_TYPE', 'order', 'order must be a string');
      if (typeof config.params.key !== 'string') pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
      if (config.hasOrder && config.hasKey) {
        pushErr(errors, 'REDEFENCE_CONFLICT', 'order', 'Specify either order or key, not both');
        return {};
      }
      if (config.hasKey) {
        const letters = config.keyText.toUpperCase().replace(/[^A-Z]/g, '');
        if (letters.length < 2 || letters.length > 64) {
          pushErr(errors, 'REDEFENCE_KEY_LEN', 'key', `Redefence key must contain 2..64 A-Z letters (got ${letters.length})`);
          return {};
        }
        const { order } = computeColumnOrder(letters);
        return { transpositionCheck: { ok: true, rails: letters.length, rowReadOrder: order.map((i) => i + 1) } };
      }
      if (config.rails === null || config.rails < 2 || config.rails > 64) {
        pushErr(errors, 'PARAM_RANGE', 'rails', `rails must be an integer in 2..64 (got ${config.params.rails})`);
        return {};
      }
      if (config.hasOrder) {
        const ord = parseRedefenceOrder(config.orderText, config.rails);
        if (!ord.ok) {
          pushErr(errors, ord.code, 'order', ord.message);
          return {};
        }
        return { transpositionCheck: { ok: true, rails: config.rails, rowReadOrder: ord.order } };
      }
      return {
        transpositionCheck: {
          ok: true,
          rails: config.rails,
          rowReadOrder: Array.from({ length: config.rails }, (_, i) => i + 1),
        },
      };
    },
    buildPreview(input, config, validation) {
      const { rails, rowReadOrder } = validation.checks.transpositionCheck;
      const len = input.length;
      if (len === 0 || rails >= len) {
        const grid = [[...input]];
        const path = [...input].map((ch, i) => ({ step: i, row: 0, col: i, char: ch }));
        return { rows: 1, cols: len, rowReadOrder, grid, writePath: path, readPath: path, noop: true, previewOutput: input };
      }
      const pattern = railZigzagPattern(len, rails);
      const grid = Array.from({ length: rails }, () => new Array(len).fill(''));
      const writePath = [];
      for (let i = 0; i < len; i++) {
        const r = pattern[i];
        grid[r][i] = input[i];
        writePath.push({ step: i, row: r, col: i, char: input[i] });
      }
      const readPath = [];
      let out = '';
      for (const rowOneBased of rowReadOrder) {
        const r = rowOneBased - 1;
        for (let c = 0; c < len; c++) {
          if (grid[r][c] !== '') {
            readPath.push({ step: readPath.length, row: r, col: c, char: grid[r][c] });
            out += grid[r][c];
          }
        }
      }
      return { rows: rails, cols: len, rowReadOrder, grid, writePath, readPath, previewOutput: out };
    },
  },

  // 28. scytale
  {
    opId: 'scytale',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'scytale-grid',
    paramKeys: ['column', 'keyMode', 'dcodePad', 'dcodeStrip', 'dcodeTrim'],
    defaultParams: { column: 2, keyMode: 'column', dcodePad: '|', dcodeStrip: false, dcodeTrim: false },
    gridSpec: { minColumns: 1, maxCells: 1000000 },
    parse(params) {
      return {
        column: parseIntStrict(params.column),
        keyMode: params.keyMode,
        padChar: params.dcodePad,
        strip: params.dcodeStrip,
        trim: params.dcodeTrim,
      };
    },
    validate(config, errors) {
      if (config.column === null || config.column < 1) {
        pushErr(errors, 'PARAM_RANGE', 'column', `Scytale column must be a positive integer (got ${config.params.column})`);
      }
      if (!['column', 'perCol'].includes(config.keyMode)) {
        pushErr(errors, 'PARAM_ENUM', 'keyMode', `keyMode must be "column" or "perCol" (got "${config.keyMode}")`);
      }
      if (!['|', '_'].includes(config.padChar)) {
        pushErr(errors, 'PARAM_ENUM', 'dcodePad', `Pad symbol must be "|" or "_" (got "${config.padChar}")`);
      }
      if (typeof config.strip !== 'boolean') pushErr(errors, 'PARAM_TYPE', 'dcodeStrip', 'Strip flag must be a boolean');
      if (typeof config.trim !== 'boolean') pushErr(errors, 'PARAM_TYPE', 'dcodeTrim', 'Trim flag must be a boolean');
      if ((config.strip || config.padChar !== '|') && config.keyMode === 'perCol') {
        pushErr(errors, 'SCYTALE_MODE_CONFLICT', 'keyMode', 'Strip or underscore pad options require keyMode="column"');
      }
      return { transpositionCheck: { ok: errors.length === 0, column: config.column, keyMode: config.keyMode } };
    },
    buildPreview(input, config) {
      const text = config.strip ? input.replace(/[^A-Za-z0-9]/g, '') : input;
      if (!text.length) {
        return { rows: 0, cols: config.column, grid: [], writePath: [], readPath: [], previewOutput: '' };
      }
      const cols = config.keyMode === 'perCol' ? Math.ceil(text.length / config.column) : config.column;
      const rows = Math.ceil(text.length / cols);
      if (rows * cols > 1000000) fail('SCYTALE_BUDGET', 'Scytale grid exceeds 1,000,000 cell limit');
      const pad = config.padChar || '|';
      const grid = Array.from({ length: rows }, () => new Array(cols).fill(pad));
      const writePath = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const isPad = idx >= text.length;
          const ch = isPad ? pad : text[idx];
          grid[r][c] = ch;
          writePath.push({ step: idx, row: r, col: c, char: ch, isPad });
        }
      }
      const readPath = [];
      let out = '';
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const isPad = r * cols + c >= text.length;
          readPath.push({ step: readPath.length, row: r, col: c, char: grid[r][c], isPad });
          out += grid[r][c];
        }
      }
      return { rows, cols, padChar: pad, grid, writePath, readPath, previewOutput: out };
    },
  },

  // 29. columnar
  {
    opId: 'columnar',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'columnar-single',
    paramKeys: ['key'],
    defaultParams: { key: 'ZEBRA' },
    gridSpec: { keyedColumns: true },
    parse(params) {
      const eff = String(params.key ?? '');
      return { effectiveKey: eff, orderInfo: computeColumnOrder(eff) };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
        return {};
      }
      if (config.orderInfo.key.length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'Columnar key must contain at least one A-Z letter');
      }
      return { transpositionCheck: { ok: errors.length === 0, cols: config.orderInfo.key.length, readColOrder: config.orderInfo.order } };
    },
    buildPreview(input, config) {
      const stage = buildColumnarStage(input, config.effectiveKey);
      return {
        rows: stage.rows,
        cols: stage.cols,
        colHeaders: stage.colHeaders,
        colRanks: stage.colRanks,
        readColOrder: stage.readColOrder,
        grid: stage.grid,
        writePath: stage.writePath,
        readPath: stage.readPath,
        previewOutput: stage.output,
      };
    },
  },

  // 30. doubleTrans
  {
    opId: 'doubleTrans',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'columnar-double',
    paramKeys: ['key1', 'key2'],
    defaultParams: { key1: 'BATTLE', key2: 'FIELD' },
    gridSpec: { keyedColumns: true, stageCount: 2 },
    parse(params) {
      const k1 = String(params.key1 ?? '');
      const k2 = String(params.key2 ?? '');
      return {
        key1: k1,
        key2: k2,
        order1: computeColumnOrder(k1),
        order2: computeColumnOrder(k2),
      };
    },
    validate(config, errors) {
      for (const [f, info] of [['key1', config.order1], ['key2', config.order2]]) {
        if (typeof config.params[f] !== 'string') {
          pushErr(errors, 'PARAM_TYPE', f, `${f} must be a string`);
        } else if (info.key.length === 0) {
          pushErr(errors, 'KEY_REQUIRED', f, `${f} must contain at least one A-Z letter`);
        }
      }
      return {
        transpositionCheck: {
          ok: errors.length === 0,
          stage1Cols: config.order1.key.length,
          stage2Cols: config.order2.key.length,
        },
      };
    },
    buildPreview(input, config) {
      const stage1 = buildColumnarStage(input, config.key1);
      const stage2 = buildColumnarStage(stage1.output, config.key2);
      return {
        stages: [stage1, stage2],
        intermediateOutput: stage1.output,
        rows: stage2.rows,
        cols: stage2.cols,
        colHeaders: stage2.colHeaders,
        colRanks: stage2.colRanks,
        readColOrder: stage2.readColOrder,
        grid: stage2.grid,
        writePath: stage2.writePath,
        readPath: stage2.readPath,
        previewOutput: stage2.output,
      };
    },
  },

  // 31. amsco
  {
    opId: 'amsco',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'amsco-diagonal-capacity',
    paramKeys: ['key', 'cut'],
    defaultParams: { key: 'CLE', cut: '1,2' },
    gridSpec: { keyedColumns: true, variableCellCapacity: true },
    parse(params) {
      return {
        orderInfo: computeColumnOrder(params.key),
        cutRes: parseAmscoCut(params.cut),
      };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string' || config.orderInfo.key.length === 0) {
        pushErr(errors, 'KEY_REQUIRED', 'key', 'AMSCO key must contain at least one A-Z letter');
      }
      if (typeof config.params.cut !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'cut', 'cut must be a string');
      } else if (!config.cutRes.ok) {
        pushErr(errors, config.cutRes.code, 'cut', config.cutRes.message);
      }
      return {
        transpositionCheck: {
          ok: errors.length === 0,
          cols: config.orderInfo.key.length,
          cut: config.cutRes.ok ? config.cutRes.cut : [],
          readColOrder: config.orderInfo.order,
        },
      };
    },
    buildPreview(input, config) {
      const { key: cleanKey, order, ranks } = config.orderInfo;
      const cut = config.cutRes.cut;
      const L = order.length;
      const letters = [...input.toUpperCase()].filter((c) => AZ.includes(c));
      const caps = [];
      let rem = letters.length;
      let r = 0, c = 0;
      while (rem > 0) {
        const cap = cut[(r + c) % cut.length];
        const take = Math.min(cap, rem);
        caps.push(take);
        rem -= take;
        c++;
        if (c === L) {
          c = 0;
          r++;
        }
      }
      const rows = caps.length > 0 ? Math.ceil(caps.length / L) : 0;
      const grid = Array.from({ length: rows }, () => new Array(L).fill(''));
      const cellCapacities = Array.from({ length: rows }, () => new Array(L).fill(0));
      const writePath = [];
      let pos = 0;
      for (let k = 0; k < caps.length; k++) {
        const rr = Math.floor(k / L);
        const cc = k % L;
        const chunk = letters.slice(pos, pos + caps[k]).join('');
        grid[rr][cc] = chunk;
        cellCapacities[rr][cc] = caps[k];
        writePath.push({ step: k, row: rr, col: cc, chunk, capacity: caps[k] });
        pos += caps[k];
      }
      const readPath = [];
      let out = '';
      for (const colIdx of order) {
        for (let rr = 0; rr < rows; rr++) {
          if (grid[rr][colIdx]) {
            readPath.push({ step: readPath.length, row: rr, col: colIdx, chunk: grid[rr][colIdx] });
            out += grid[rr][colIdx];
          }
        }
      }
      return {
        rows,
        cols: L,
        colHeaders: [...cleanKey],
        colRanks: ranks,
        readColOrder: order,
        cut,
        cellCapacities,
        grid,
        writePath,
        readPath,
        previewOutput: out,
      };
    },
  },

  // 32. Myszkowski tied-column transposition
  {
    opId: 'dcode-extras-2026-10/cipher-myszkowski',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'myszkowski-tied-columns',
    paramKeys: ['key'],
    defaultParams: { key: '' },
    exampleParams: { key: 'TOMATO' },
    gridSpec: { keyedColumns: true, minKeyLen: 2, maxKeyLen: 24, tiedColumnRowRead: true },
    parse(params) {
      return { rankInfo: computeMyszkowskiRanks(params.key) };
    },
    validate(config, errors) {
      if (typeof config.params.key !== 'string') {
        pushErr(errors, 'PARAM_TYPE', 'key', 'key must be a string');
        return {};
      }
      const len = config.rankInfo.key.length;
      if (len < 2 || len > 24) {
        pushErr(errors, 'KEY_LENGTH', 'key', `Myszkowski key must contain 2..24 A-Z letters (got ${len})`);
      }
      return {
        transpositionCheck: {
          ok: errors.length === 0,
          cols: len,
          ranks: config.rankInfo.ranks,
          maxRank: config.rankInfo.maxRank,
        },
      };
    },
    buildPreview(input, config) {
      const { key: cleanKey, ranks, maxRank } = config.rankInfo;
      const k = cleanKey.length;
      const rows = input.length > 0 ? Math.ceil(input.length / k) : 0;
      const grid = Array.from({ length: rows }, () => new Array(k).fill(null));
      const writePath = [];
      for (let i = 0; i < input.length; i++) {
        const rr = Math.floor(i / k);
        const cc = i % k;
        grid[rr][cc] = input[i];
        writePath.push({ step: i, row: rr, col: cc, char: input[i] });
      }
      const readPath = [];
      const rankGroups = [];
      let out = '';
      for (let rank = 1; rank <= maxRank; rank++) {
        const cols = ranks.map((x, idx) => (x === rank ? idx : -1)).filter((idx) => idx >= 0);
        const mode = cols.length === 1 ? 'vertical' : 'horizontal-tied';
        rankGroups.push({ rank, cols, mode });
        if (cols.length === 1) {
          for (let row = 0; row < rows; row++) {
            const ch = grid[row][cols[0]];
            if (ch !== null) {
              readPath.push({ step: readPath.length, row, col: cols[0], char: ch, rank });
              out += ch;
            }
          }
        } else {
          for (let row = 0; row < rows; row++) {
            for (const c of cols) {
              const ch = grid[row][c];
              if (ch !== null) {
                readPath.push({ step: readPath.length, row, col: c, char: ch, rank });
                out += ch;
              }
            }
          }
        }
      }
      return {
        rows,
        cols: k,
        colHeaders: [...cleanKey],
        colRanks: ranks,
        rankGroups,
        grid: grid.map((row) => row.map((cell) => (cell === null ? '' : cell))),
        writePath,
        readPath,
        previewOutput: out,
      };
    },
  },

  // 33. routeCipher
  {
    opId: 'routeCipher',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'route-cipher',
    paramKeys: ['cols', 'route'],
    defaultParams: { cols: 5, route: 'snake' },
    gridSpec: { minCols: 1, routes: ['snake', 'vertical'] },
    parse(params) {
      return { cols: parseIntStrict(params.cols), route: params.route };
    },
    validate(config, errors) {
      if (config.cols === null || config.cols < 1) {
        pushErr(errors, 'PARAM_RANGE', 'cols', `Route cipher cols must be a positive integer (got ${config.params.cols})`);
      }
      if (!['snake', 'vertical'].includes(config.route)) {
        pushErr(errors, 'PARAM_ENUM', 'route', `route must be "snake" or "vertical" (got "${config.route}")`);
      }
      return { transpositionCheck: { ok: errors.length === 0, cols: config.cols, route: config.route } };
    },
    buildPreview(input, config) {
      const { cols, route } = config;
      const len = input.length;
      if (len === 0) return { rows: 0, cols, route, grid: [], writePath: [], readPath: [], previewOutput: '' };
      const rows = Math.ceil(len / cols);
      const grid = Array.from({ length: rows }, () => new Array(cols).fill(''));
      const writePath = [];
      for (let i = 0; i < len; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        grid[r][c] = input[i];
        writePath.push({ step: i, row: r, col: c, char: input[i] });
      }
      const readPath = [];
      let out = '';
      if (cols === 1) {
        for (let r = 0; r < rows; r++) {
          readPath.push({ step: r, row: r, col: 0, char: grid[r][0] });
          out += grid[r][0];
        }
      } else {
        for (let c = 0; c < cols; c++) {
          const colCells = [];
          for (let r = 0; r < rows; r++) {
            const idx = r * cols + c;
            if (idx < len) colCells.push({ row: r, col: c, char: grid[r][c] });
          }
          if (route === 'snake' && c % 2 === 1) colCells.reverse();
          for (const cell of colCells) {
            readPath.push({ step: readPath.length, ...cell });
            out += cell.char;
          }
        }
      }
      return { rows, cols, route, grid, writePath, readPath, previewOutput: out };
    },
  },

  // 34. caesarBox
  {
    opId: 'caesarBox',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'caesar-box',
    paramKeys: ['height'],
    defaultParams: { height: 3 },
    gridSpec: { minHeight: 1 },
    parse(params) {
      return { height: parseIntStrict(params.height) };
    },
    validate(config, errors) {
      if (config.height === null || config.height < 1) {
        pushErr(errors, 'PARAM_RANGE', 'height', `Caesar Box height must be a positive integer (got ${config.params.height})`);
      }
      return { transpositionCheck: { ok: errors.length === 0, height: config.height } };
    },
    buildPreview(input, config) {
      const s = input.replace(/ /g, '');
      const h = config.height;
      if (!s.length) return { rows: 0, cols: h, grid: [], writePath: [], readPath: [], previewOutput: '' };
      const rows = Math.ceil(s.length / h);
      const grid = Array.from({ length: rows }, () => new Array(h).fill(''));
      const writePath = [];
      for (let i = 0; i < s.length; i++) {
        const r = Math.floor(i / h);
        const c = i % h;
        grid[r][c] = s[i];
        writePath.push({ step: i, row: r, col: c, char: s[i] });
      }
      const readPath = [];
      let out = '';
      for (let c = 0; c < h; c++) {
        for (let r = 0; r < rows; r++) {
          if (r * h + c < s.length) {
            readPath.push({ step: readPath.length, row: r, col: c, char: grid[r][c] });
            out += grid[r][c];
          }
        }
      }
      return { rows, cols: h, grid, writePath, readPath, previewOutput: out };
    },
  },

  // 35. Swagman Latin-square transposition
  {
    opId: 'dcode-extras-2026-10/d1-swagman',
    primitive: SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID,
    variant: 'swagman-latin-square',
    paramKeys: ['grid', 'pad', 'strip'],
    defaultParams: { grid: '', pad: '', strip: true },
    exampleParams: { grid: SWAGMAN_DEFAULT_GRID, pad: 'X', strip: true },
    gridSpec: { minN: 2, maxN: 9, latinSquareKey: true },
    parse(params) {
      const latinRes = parseSwagmanLatinSquare(params.grid);
      const padChar = String(params.pad || 'X').slice(0, 1) || 'X';
      return { latinRes, padChar };
    },
    validate(config, errors) {
      if (typeof config.params.grid !== 'string') pushErr(errors, 'PARAM_TYPE', 'grid', 'grid must be a string');
      if (typeof config.params.pad !== 'string') pushErr(errors, 'PARAM_TYPE', 'pad', 'pad must be a string');
      if (typeof config.params.strip !== 'boolean') pushErr(errors, 'PARAM_TYPE', 'strip', 'strip must be a boolean');
      if (!config.latinRes.ok) {
        pushErr(errors, config.latinRes.code, 'grid', config.latinRes.message);
      }
      return {
        transpositionCheck: {
          ok: config.latinRes.ok && errors.length === 0,
          n: config.latinRes.ok ? config.latinRes.n : null,
          latinSquare: config.latinRes.ok ? config.latinRes.matrix : null,
        },
      };
    },
    buildPreview(input, config) {
      const latin = config.latinRes.matrix;
      const n = config.latinRes.n;
      const padChar = config.padChar;
      const cleaned = input.replace(/\s+/g, '').toUpperCase();
      if (!cleaned) {
        return { rows: n, cols: 0, latinSquare: latin, grid: [], writePath: [], readPath: [], previewOutput: '' };
      }
      const padded = cleaned.padEnd(Math.ceil(cleaned.length / n) * n, padChar);
      const cols = padded.length / n;
      const grid = [];
      const writePath = [];
      for (let r = 0; r < n; r++) {
        const row = padded.slice(r * cols, (r + 1) * cols).split('');
        grid.push(row);
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          writePath.push({ step: idx, row: r, col: c, char: row[c], isPad: idx >= cleaned.length });
        }
      }
      const readPath = [];
      const colRowOrders = [];
      let out = '';
      for (let c = 0; c < cols; c++) {
        const order = Array.from({ length: n }, (_, r) => r).sort((a, b) => latin[a][c % n] - latin[b][c % n]);
        colRowOrders.push(order);
        for (const r of order) {
          readPath.push({ step: readPath.length, row: r, col: c, char: grid[r][c], keyValue: latin[r][c % n] });
          out += grid[r][c];
        }
      }
      return {
        rows: n,
        cols,
        padChar,
        latinSquare: latin,
        colRowOrders,
        grid,
        writePath,
        readPath,
        previewOutput: out,
      };
    },
  },
];

const _contractsMap = {};
for (const def of RAW_DEFINITIONS) {
  _contractsMap[def.opId] = makeContract(def);
}

export const SQUARE_CIPHER_CONTRACTS = Object.freeze(_contractsMap);
export const SQUARE_CIPHER_OP_IDS = Object.freeze(RAW_DEFINITIONS.map((d) => d.opId));
export const KEYED_SQUARE_OP_IDS = Object.freeze(
  RAW_DEFINITIONS.filter((d) => d.primitive === SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE).map((d) => d.opId)
);
export const GRILLE_STENCIL_OP_IDS = Object.freeze(
  RAW_DEFINITIONS.filter((d) => d.primitive === SQUARE_CIPHER_PRIMITIVES.GRILLE_STENCIL).map((d) => d.opId)
);
export const TRANSPOSITION_GRID_OP_IDS = Object.freeze(
  RAW_DEFINITIONS.filter((d) => d.primitive === SQUARE_CIPHER_PRIMITIVES.TRANSPOSITION_GRID).map((d) => d.opId)
);

export function hasSquareCipherContract(opId) {
  return typeof opId === 'string' && own(SQUARE_CIPHER_CONTRACTS, opId);
}

export function getSquareCipherContract(opId) {
  if (!hasSquareCipherContract(opId)) {
    fail('CONTRACT_UNKNOWN', `Unsupported square/grille/transposition cipher op: ${String(opId)}`);
  }
  return SQUARE_CIPHER_CONTRACTS[opId];
}

export function parseConfig(opId, raw) {
  return getSquareCipherContract(opId).parseConfig(raw);
}

export function serializeConfig(opId, config, options) {
  return getSquareCipherContract(opId).serializeConfig(config, options);
}

export function validateConfig(opId, configOrParams) {
  return getSquareCipherContract(opId).validateConfig(configOrParams);
}

export function buildPreview(opId, input, params, options) {
  return getSquareCipherContract(opId).buildPreview(input, params, options);
}

/**
 * Bidirectional coordinate mapper for any keyed-square cipher op.
 * Query accepts { char, squareIndex? } or { code, squareIndex? } or { row, col, squareIndex? }.
 */
export function mapSquareCoordinate(opId, params, query) {
  const contract = getSquareCipherContract(opId);
  if (contract.primitive !== SQUARE_CIPHER_PRIMITIVES.KEYED_SQUARE) {
    fail('CONTRACT_PRIMITIVE', `${opId} is not a keyed-square contract`);
  }
  checkPlainNoReserved(query, 'Coordinate query');
  const preview = contract.buildPreview('', params);
  const sqIdx = query.squareIndex ?? 0;
  if (!Number.isInteger(sqIdx) || sqIdx < 0 || sqIdx >= preview.squares.length) {
    fail('COORD_SQUARE', `squareIndex ${sqIdx} out of bounds (0..${preview.squares.length - 1})`);
  }
  const sq = preview.squares[sqIdx];

  if (own(query, 'char')) {
    const key = String(query.char).toUpperCase();
    const hit = sq.charToCoord[key];
    if (!hit) return { found: false, opId, squareIndex: sqIdx, queryChar: key };
    return {
      found: true,
      opId,
      squareIndex: sqIdx,
      char: hit.aliasOf || key,
      ...hit,
      ...(sq.homophonic && sq.allCoordsByChar[key] ? { allCoords: sq.allCoordsByChar[key] } : {}),
    };
  }

  if (own(query, 'code')) {
    const code = String(query.code).toUpperCase();
    const ch = sq.coordToChar[code];
    if (ch === undefined) return { found: false, opId, squareIndex: sqIdx, queryCode: code };
    const hit = sq.allCoordsByChar
      ? sq.allCoordsByChar[ch].find((e) => e.code === code)
      : sq.charToCoord[ch];
    return { found: true, opId, squareIndex: sqIdx, char: ch, ...hit };
  }

  if (own(query, 'row') && own(query, 'col')) {
    const { row, col } = query;
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= sq.rows || col < 0 || col >= sq.cols) {
      fail('COORD_BOUNDS', `Coordinate (${row}, ${col}) out of bounds for ${sq.rows}×${sq.cols} square`);
    }
    const ch = sq.matrix[row][col];
    const rowLabel = sq.rowHeaders[row];
    const colLabel = sq.colHeaders[col];
    return {
      found: ch !== null && ch !== '',
      opId,
      squareIndex: sqIdx,
      char: ch,
      row,
      col,
      rowLabel,
      colLabel,
      code: `${rowLabel}${colLabel}`,
    };
  }

  fail('COORD_QUERY', 'Coordinate query must specify char, code, or { row, col }');
}

/**
 * Pure clickable stencil cell toggle for turningGrille, cardanGrille, and rs44.
 * Returns updated structured config, serialized live params (draft-safe), and live validation report.
 */
export function toggleStencilCell(opId, configOrParams, row, col) {
  const contract = getSquareCipherContract(opId);
  if (contract.primitive !== SQUARE_CIPHER_PRIMITIVES.GRILLE_STENCIL) {
    fail('CONTRACT_PRIMITIVE', `${opId} is not a grille-stencil contract`);
  }
  const config = contract.parseConfig(configOrParams);
  if (!isDenseArray(config.matrix) || config.matrix.length === 0) {
    fail('STENCIL_EMPTY', `Cannot toggle cell on empty stencil for ${opId}`);
  }
  if (!Number.isInteger(row) || row < 0 || row >= config.matrix.length) {
    fail('STENCIL_BOUNDS', `Row ${row} out of bounds (0..${config.matrix.length - 1})`);
  }
  if (!Number.isInteger(col) || col < 0 || col >= config.matrix[row].length) {
    fail('STENCIL_BOUNDS', `Column ${col} out of bounds (0..${config.matrix[row].length - 1})`);
  }
  const nextMatrix = config.matrix.map((r) => r.slice());
  const before = Boolean(nextMatrix[row][col]);
  const after = !before;
  nextMatrix[row][col] = after;

  const draftConfig = {
    ...config,
    matrix: nextMatrix,
    ...(opId === 'turningGrille' ? { stencilMode: 'matrix', seed: null } : {}),
  };
  const params = contract.serializeConfig(draftConfig, { allowInvalid: true });
  const nextConfig = contract.parseConfig(params);
  const validation = contract.validateConfig(nextConfig);
  return {
    config: nextConfig,
    params,
    validation,
    changed: { row, col, before, after },
  };
}
