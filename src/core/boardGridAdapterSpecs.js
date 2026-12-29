// Pure-JS interactive board-grid adapter specifications and bidirectional contracts
// for 29 grid, square, matrix, stencil, K-Map, and cellular/magic-square operations.
// Zero DOM, UI, registry, search, network, or host dependencies.

export const BOARD_GRID_CONTRACT_VERSION = 1;
export const BOARD_GRID_TEXT_LIMIT = 16384;

export const BOARD_GRID_PRIMITIVES = Object.freeze({
  KEYED_SQUARE: 'keyed-square',
  GRILLE_STENCIL: 'grille-stencil',
  TRANSPOSITION_GRID: 'transposition-grid',
  MATRIX_GRID: 'matrix-grid',
  KMAP_TRUTH: 'kmap-truth',
  MAGIC_GRID: 'magic-grid',
  LIFE_GRID_OR_SEQUENCE: 'life-grid-or-sequence',
});

export const BOARD_GRID_REUSE_MODULES = Object.freeze({
  SQUARE_CIPHER: 'squareCipherContracts',
  MATRIX_GRAPH: 'matrixGraphContracts',
  GAME_PUZZLE_EXT: 'gamePuzzleExtContracts',
  BOARD_GRID_STANDALONE: 'boardGridAdapterSpecs',
});

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function bgError(code, message, extra = {}) {
  return Object.assign(new Error(message), { code, ...extra });
}

function fail(code, message, extra = {}) {
  throw bgError(code, message, extra);
}

function hasReservedOwnKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.getOwnPropertyNames(obj).some((k) => RESERVED_KEYS.has(k));
}

function isPlainObject(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const proto = Object.getPrototypeOf(obj);
  if (proto !== Object.prototype && proto !== null) return false;
  if (hasReservedOwnKey(obj) || Object.getOwnPropertySymbols(obj).length > 0) return false;
  return true;
}

function isDenseArray(arr) {
  if (!Array.isArray(arr)) return false;
  if (hasReservedOwnKey(arr) || Object.getOwnPropertySymbols(arr).length > 0) return false;
  for (let i = 0; i < arr.length; i++) {
    if (!own(arr, i)) return false;
  }
  return true;
}

function assertSafeDeep(value, label = 'value', seen = new Set()) {
  if (value === null || value === undefined) return;
  const t = typeof value;
  if (t === 'string' || t === 'number' || t === 'boolean' || t === 'bigint') return;
  if (t !== 'object') fail('BG_SCHEMA', `${label} contains unsupported type "${t}"`);
  if (seen.has(value)) fail('BG_SCHEMA', `${label} contains circular reference`);
  seen.add(value);
  if (Array.isArray(value)) {
    if (!isDenseArray(value)) fail('BG_SCHEMA', `${label} must be a dense array without reserved or symbol keys`);
    for (let i = 0; i < value.length; i++) {
      assertSafeDeep(value[i], `${label}[${i}]`, seen);
    }
  } else {
    if (!isPlainObject(value)) fail('BG_SCHEMA', `${label} must be a plain object without reserved or symbol keys`);
    for (const key of Object.keys(value)) {
      assertSafeDeep(value[key], `${label}.${key}`, seen);
    }
  }
  seen.delete(value);
}

function assertOptionalRecord(value, label = 'options') {
  if (value === undefined) return {};
  assertSafeDeep(value, label);
  if (!isPlainObject(value)) fail('BG_SCHEMA', `${label} must be a plain object`);
  return value;
}

function exactKeys(obj, keys) {
  if (!isPlainObject(obj)) return false;
  const actual = Object.getOwnPropertyNames(obj);
  return actual.length === keys.length && actual.every((k) => !RESERVED_KEYS.has(k) && keys.includes(k));
}

function allowedKeys(obj, keys) {
  if (!isPlainObject(obj)) return false;
  return Object.getOwnPropertyNames(obj).every((k) => !RESERVED_KEYS.has(k) && keys.includes(k));
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return value;
}

function normalizeDoc(text, label = 'Input text') {
  if (typeof text !== 'string' || !text.trim()) fail('BG_EMPTY', `${label} cannot be empty`);
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (normalized.length > BOARD_GRID_TEXT_LIMIT) {
    fail('BG_LIMIT', `${label} exceeds ${BOARD_GRID_TEXT_LIMIT} byte limit`);
  }
  return normalized;
}

function parseIntStrict(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) ? value : null;
  if (typeof value === 'string') {
    const t = value.trim();
    if (!/^[+-]?\d+$/.test(t)) return null;
    const n = Number(t);
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

function pushErr(errors, code, field, message, details) {
  errors.push(details !== undefined ? { code, field, message, details } : { code, field, message });
}

function pushWarn(warnings, code, field, message, details) {
  warnings.push(details !== undefined ? { code, field, message, details } : { code, field, message });
}

// ============================================================================
// Domain Constants (zero DOM)
// ============================================================================

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const AZ_NO_J = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
const AZ_NO_K = 'ABCDEFGHIJLMNOPQRSTUVWXYZ';
const AZ_NO_Q = 'ABCDEFGHIJKLMNOPRSTUVWXYZ';
const AZ_NO_Z = 'ABCDEFGHIJKLMNOPQRSTUVWXY';
const TABLE_ADFGVX = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const DIGRAFID_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#';
const DIGRAFID_G3 = deepFreeze([
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
]);
const GRANDPRE_DEFAULT =
  'VOLUPTUEUXINQUIETUDEMAJESTUEUXOBLIGEANCEUNIFORMITETWICKENHAMINGOLSTADTEINSIEDELNRYMKIEWICZSHREWSBURY';
const SWAGMAN_DEFAULT_GRID = '1324341221434231';
const PHILLIPS_DEFAULT_GRID = 'DIAGOCBSLNEFHKMUTRQPVWXYZ';
const FOURSQUARE_DEF_KEY1 = 'ZGPTFOIHMUWDRCNYKEQAXVSBL';
const FOURSQUARE_DEF_KEY2 = 'MFNBDCRHSAXYOGVITUEWLQZKP';
const HILL_DEFAULT_KEY = 'GYBNQKURP';
const HILL_MIN_SIZE = 2;
const HILL_MAX_SIZE = 6;

const HEADERS_1_5 = Object.freeze(['1', '2', '3', '4', '5']);
const HEADERS_1_3 = Object.freeze(['1', '2', '3']);
const HEADERS_ADFGX = Object.freeze(['A', 'D', 'F', 'G', 'X']);
const HEADERS_ADFGVX = Object.freeze(['A', 'D', 'F', 'G', 'V', 'X']);
const HEADERS_GRANDPRE = Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);

const D2_MATRIX_MODES = Object.freeze([
  'add', 'sub', 'mul', 'div', 'scalar', 'power', 'transpose', 'trace',
  'det', 'inverse', 'rank', 'adjugate', 'cofactors', 'minors', 'nullspace',
  'echelon', 'lu', 'gramschmidt', 'norm', 'dot', 'cross', 'kronecker',
  'tensor', 'directsum', 'permanent', 'charpoly', 'passage',
]);
const D2_MATRIX_BINARY = new Set([
  'add', 'sub', 'mul', 'div', 'dot', 'cross', 'kronecker', 'tensor', 'directsum', 'passage',
]);
const D2_MATRIX_SQUARE = new Set([
  'power', 'trace', 'det', 'inverse', 'adjugate', 'cofactors', 'minors',
  'lu', 'permanent', 'charpoly', 'passage',
]);
const D2_EIGEN_MODES = Object.freeze(['values', 'vectors', 'espaces', 'spectral', 'diagonalize']);
const D2_BOOL_MODES = Object.freeze(['truth', 'minterms', 'maxterms', 'dual', 'karnaugh', 'simplify', 'eval']);
const CMAT_MODES = Object.freeze(['conj', 'adjoint']);
const BIOLOGY_MODES = Object.freeze(['codon', 'translate', 'reverse', 'life']);
const BIOLOGY_AMINO_SET = new Set([...'ACDEFGHIKLMNPQRSTVWY*']);
const KMAP_STATES = Object.freeze(['0', '1', 'X']);
const HILL_PADDING_MODES = Object.freeze(['x', 'repeat']);

// Deterministic FNV-1a + Mulberry32 matching live turningGrille.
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

function stripSpace(s) {
  return String(s ?? '').replace(/\s+/g, '');
}

function buildMatrixFromFlat(chars, rows, cols) {
  const list = Array.isArray(chars) ? chars : [...String(chars ?? '')];
  const out = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) row.push(list[r * cols + c] ?? '');
    out.push(row);
  }
  return out;
}

// ============================================================================
// Pure Utility 1: Keyed Square Inspection & Builders
// ============================================================================

export function checkSquareUniqueness(chars, options = {}) {
  const opts = assertOptionalRecord(options, 'options');
  const list = Array.isArray(chars) ? chars.map((c) => String(c)) : [...String(chars ?? '')];
  const expectedLength = opts.expectedLength ?? (opts.expectedAlphabet ? [...String(opts.expectedAlphabet)].length : list.length);
  const expectedAlphabet = opts.expectedAlphabet != null ? [...String(opts.expectedAlphabet)] : null;
  const allowDuplicates = opts.allowDuplicates === true;

  const positionsByChar = new Map();
  for (let i = 0; i < list.length; i++) {
    const ch = list[i];
    if (!positionsByChar.has(ch)) positionsByChar.set(ch, []);
    positionsByChar.get(ch).push(i);
  }

  const duplicates = [];
  for (const [char, positions] of positionsByChar.entries()) {
    if (positions.length > 1) duplicates.push({ char, count: positions.length, positions });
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

  const valid =
    list.length === expectedLength
    && (allowDuplicates || duplicates.length === 0)
    && extra.length === 0
    && (allowDuplicates || missing.length === 0);

  return {
    label: opts.label || 'square',
    expectedLength,
    actualLength: list.length,
    uniqueCount: positionsByChar.size,
    allowDuplicates,
    duplicates,
    missing,
    extra,
    valid,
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

function parse25OrKeywordGrid(spec) {
  const s = [...String(spec ?? '').toUpperCase()].filter((c) => c >= 'A' && c <= 'Z').join('');
  if (!s) return { ok: false, code: 'BG_EMPTY', message: 'Grid or keyword must contain A-Z letters', square: '' };
  if (s.length > 25) {
    return {
      ok: false,
      code: 'BG_SIZE',
      message: `Grid specification cannot exceed 25 letters (got ${s.length})`,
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
    return {
      ok: false,
      code: check.duplicates.length > 0 ? 'BG_DUPLICATE' : 'BG_SIZE',
      message: check.duplicates.length > 0
        ? `Grid contains duplicate letter(s): ${check.duplicates.map((d) => d.char).join(', ')}`
        : `Grid expanded to ${square.length} unique letters; exactly 25 required`,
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
  for (let k = 0; k < 4; k++) { cur = moveDown(cur, 0); orders.push(cur.slice()); }
  for (let k = 0; k < 3; k++) { cur = moveDown(cur, 1); orders.push(cur.slice()); }
  return orders;
}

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
  if (n >= 100) parts.push(bazWord0To999(n));
  else if (n > 0) {
    if (parts.length > 0) parts[parts.length - 1] += ` and ${bazWord0To99(n)}`;
    else parts.push(bazWord0To99(n));
  }
  return parts.join(', ');
}

function bazBuildMatrices(keyInt) {
  const alphaLow = AZ_NO_J.toLowerCase();
  const stdMatrix = Array.from({ length: 5 }, () => new Array(5));
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 5; row++) {
      stdMatrix[row][col] = alphaLow[col * 5 + row].toUpperCase();
    }
  }
  const word = bazNum2WordsEn(keyInt).replace(/,/g, '').replace(/ and |-| /g, '');
  let aux = '';
  for (const ch of word) if (!aux.includes(ch)) aux += ch;
  for (const ch of alphaLow) if (!aux.includes(ch)) aux += ch;
  const keyMatrix = Array.from({ length: 5 }, () => new Array(5));
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      keyMatrix[row][col] = aux[idx++].toUpperCase();
    }
  }
  return { stdMatrix, keyMatrix, keyWord: word };
}

function parseMonomeRowKeys(spec) {
  const parts = String(spec ?? '').trim().split(/[^\d]+/).filter(Boolean);
  if (parts.length !== 2) {
    return { ok: false, code: 'BG_PARAMETER', message: `Expected 2 distinct row-key digits (got ${parts.length})` };
  }
  const ks = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 9) {
      return { ok: false, code: 'BG_PARAMETER', message: `Row-key digit out of range 0..9: ${p}` };
    }
    ks.push(n);
  }
  if (ks[0] === ks[1]) {
    return { ok: false, code: 'BG_DUPLICATE', message: `Row-key digits must be distinct (duplicate ${ks[0]})` };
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
    nonKey.forEach((colDigit, idx) => { row0[colDigit] = alpha[idx]; });
    const row1 = [...alpha.slice(8, 18)];
    const row2 = [...alpha.slice(18, 28)];
    return {
      rows: 3,
      cols: 10,
      rowHeaders: ['', String(rowKeys[0]), String(rowKeys[1])],
      colHeaders: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
      cells: [row0, row1, row2],
    };
  }
  return {
    rows: 3,
    cols: 8,
    rowHeaders: ['', String(rowKeys[0]), String(rowKeys[1])],
    colHeaders: nonKey.map(String),
    cells: [[...alpha.slice(0, 8)], [...alpha.slice(8, 16)], [...alpha.slice(16, 24)]],
  };
}

function digrafidBuildGrid(key, rows, cols) {
  const raw = String(key || DIGRAFID_ALPHA).toUpperCase().replace(/[^A-Z#]/g, '') + DIGRAFID_ALPHA;
  const uniq = [...new Set([...raw])].slice(0, rows * cols);
  return Array.from({ length: rows }, (_, r) => uniq.slice(r * cols, (r + 1) * cols));
}

function parseSwagmanLatinSquare(gridSpec) {
  const raw = String(gridSpec ?? '').trim();
  const effective = raw || SWAGMAN_DEFAULT_GRID;
  if (/[^1-9\s,;|\r\n]/.test(effective)) {
    return { ok: false, code: 'BG_CELL', message: 'Swagman Latin square only accepts digits 1..9 and separators' };
  }
  const digits = effective.replace(/[^1-9]/g, '');
  const n = Math.round(Math.sqrt(digits.length));
  if (n < 2 || n > 9 || n * n !== digits.length) {
    return {
      ok: false,
      code: 'BG_SIZE',
      message: `Swagman Latin square requires N×N digits with N in 2..9 (got ${digits.length} digits)`,
    };
  }
  const matrix = [];
  for (let r = 0; r < n; r++) {
    const row = [...digits.slice(r * n, (r + 1) * n)].map(Number);
    for (let c = 0; c < n; c++) {
      if (row[c] < 1 || row[c] > n) {
        return {
          ok: false,
          code: 'BG_CELL',
          message: `Swagman cell (${r + 1},${c + 1}) value ${row[c]} is outside 1..${n}`,
        };
      }
    }
    if (new Set(row).size !== n) {
      return { ok: false, code: 'BG_LATIN', message: `Swagman row ${r + 1} is not a permutation of 1..${n}` };
    }
    matrix.push(row);
  }
  for (let c = 0; c < n; c++) {
    const col = matrix.map((row) => row[c]);
    if (new Set(col).size !== n) {
      return { ok: false, code: 'BG_LATIN', message: `Swagman column ${c + 1} is not a permutation of 1..${n}` };
    }
  }
  return { ok: true, n, matrix, canonical: digits };
}

// ============================================================================
// Pure Utility 2: Turning Grille Stencil & 90° Rotation Coverage Validator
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

function serializeBoolMask(matrix) {
  return matrix.map((row) => row.map((v) => (v ? '#' : '.')).join('')).join('\n');
}

export function validateTurningGrilleMask(n, maskOrMatrix, dir = 'cw') {
  const errors = [];
  if (!Number.isInteger(n) || n < 2 || n > 12) {
    pushErr(errors, 'BG_SIZE', 'n', `Grille size N must be an integer in 2..12 (got ${n})`);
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
      matrix: null,
    };
  }
  if (dir !== 'cw' && dir !== 'ccw') {
    pushErr(errors, 'BG_PARAMETER', 'dir', `Rotation direction must be "cw" or "ccw" (got "${dir}")`);
  }

  let matrix = null;
  let stencilMode = 'matrix';
  let seed = null;

  if (typeof maskOrMatrix === 'string') {
    const trimmed = maskOrMatrix.trim();
    if (!trimmed) {
      stencilMode = 'canonical';
      matrix = holesToBoolMatrix(n, turningGrilleCanonicalHoles(n));
    } else if (/^seed:(.+)$/.test(trimmed)) {
      stencilMode = 'seed';
      seed = trimmed.slice(5);
      matrix = holesToBoolMatrix(n, turningGrilleSeededHoles(n, seed));
    } else {
      const compact = trimmed.replace(/\s+/g, '');
      if (compact.length !== n * n) {
        pushErr(errors, 'BG_SIZE', 'grille', `Grille mask must have ${n}x${n}=${n * n} cells (# or .), got ${compact.length}`);
      }
      const badChars = [...new Set([...compact].filter((ch) => ch !== '#' && ch !== '.'))];
      if (badChars.length > 0) {
        pushErr(errors, 'BG_CELL', 'grille', `Grille mask contains invalid symbol(s): ${badChars.join(', ')}`);
      }
      if (errors.length === 0) {
        matrix = Array.from({ length: n }, (_, r) =>
          Array.from({ length: n }, (_, c) => compact[r * n + c] === '#')
        );
      }
    }
  } else if (isDenseArray(maskOrMatrix)) {
    if (maskOrMatrix.length !== n || maskOrMatrix.some((row) => !isDenseArray(row) || row.length !== n)) {
      pushErr(errors, 'BG_SHAPE', 'grille', `Grille matrix must be ${n}x${n}`);
    } else {
      matrix = [];
      for (let r = 0; r < n; r++) {
        const row = [];
        for (let c = 0; c < n; c++) {
          const cell = maskOrMatrix[r][c];
          if (typeof cell !== 'boolean') {
            pushErr(errors, 'BG_CELL', 'grille', `Grille cell (${r + 1},${c + 1}) must be a boolean`);
          }
          row.push(Boolean(cell));
        }
        matrix.push(row);
      }
    }
  } else {
    pushErr(errors, 'BG_SCHEMA', 'grille', 'Grille mask must be a string or N×N boolean matrix');
  }

  if (!matrix || errors.length > 0) {
    return {
      ok: false,
      valid: false,
      n,
      dir,
      stencilMode,
      seed,
      errors,
      isComplete100Percent: false,
      coverageRatio: 0,
      overlaps: [],
      uncovered: [],
      centerBlocked: false,
      matrix,
    };
  }

  const centerIdx = n % 2 === 1 ? (n >> 1) : -1;
  const centerBlocked = centerIdx >= 0 && matrix[centerIdx][centerIdx] === true;
  if (centerBlocked) {
    pushErr(errors, 'BG_GRILLE_CENTER', 'grille', `Center cell (${centerIdx},${centerIdx}) cannot be a hole for odd N=${n}`);
  }

  const stepFn = dir === 'ccw' ? rotCCWCoord : rotCWCoord;
  const coverage = Array.from({ length: n }, () => Array(n).fill(0));
  let cur = matrix.map((r) => r.slice());
  let holeCount = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (matrix[r][c]) holeCount++;

  for (let rot = 0; rot < 4; rot++) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (cur[r][c]) coverage[r][c]++;
      }
    }
    const next = Array.from({ length: n }, () => Array(n).fill(false));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (cur[r][c]) {
          const [nr, nc] = stepFn(r, c, n);
          next[nr][nc] = true;
        }
      }
    }
    cur = next;
  }

  const overlaps = [];
  const uncovered = [];
  let coveredUnique = 0;
  const totalPlayable = n * n - (n % 2);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (r === centerIdx && c === centerIdx) continue;
      const cnt = coverage[r][c];
      if (cnt >= 1) coveredUnique++;
      if (cnt > 1) overlaps.push({ row: r, col: c, count: cnt });
      if (cnt === 0) uncovered.push({ row: r, col: c });
    }
  }

  if (overlaps.length > 0) {
    pushErr(errors, 'BG_GRILLE_OVERLAP', 'grille', `Grille has ${overlaps.length} 90-degree rotation overlap cell(s)`);
  }
  if (uncovered.length > 0) {
    pushErr(errors, 'BG_GRILLE_COVERAGE', 'grille', `Grille leaves ${uncovered.length} cell(s) uncovered after 4 rotations`);
  }

  const coverageRatio = totalPlayable > 0 ? coveredUnique / totalPlayable : 0;
  const isComplete100Percent = !centerBlocked && overlaps.length === 0 && uncovered.length === 0 && errors.length === 0;
  return {
    ok: errors.length === 0,
    valid: errors.length === 0,
    n,
    dir,
    stencilMode,
    seed,
    actualHoleCount: holeCount,
    expectedHoleCount: totalPlayable / 4,
    isComplete100Percent,
    coverageRatio,
    overlaps,
    uncovered,
    centerBlocked,
    coverageCounts: coverage,
    matrix,
    errors,
  };
}

// ============================================================================
// Pure Utility 3: Hill Cipher Modular Matrix Arithmetic & Key Bridge
// ============================================================================

function gcdBigInt(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function egcdInvBigInt(a, m) {
  let oldR = ((a % m) + m) % m;
  let r = m;
  let oldS = 1n;
  let s = 0n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) return null;
  return ((oldS % m) + m) % m;
}

function detBigInt(mat) {
  const n = mat.length;
  if (n === 1) return mat[0][0];
  if (n === 2) return mat[0][0] * mat[1][1] - mat[0][1] * mat[1][0];
  // Exact fraction-free Bareiss elimination in BigInt (polynomial O(n^3), exact).
  const a = mat.map((row) => row.slice());
  let sign = 1n;
  let prevPivot = 1n;
  for (let k = 0; k < n - 1; k++) {
    if (a[k][k] === 0n) {
      let swapRow = -1;
      for (let i = k + 1; i < n; i++) {
        if (a[i][k] !== 0n) { swapRow = i; break; }
      }
      if (swapRow < 0) return 0n;
      [a[k], a[swapRow]] = [a[swapRow], a[k]];
      sign = -sign;
    }
    const pivot = a[k][k];
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++) {
        a[i][j] = (a[i][j] * pivot - a[i][k] * a[k][j]) / prevPivot;
      }
    }
    prevPivot = pivot;
  }
  return sign * a[n - 1][n - 1];
}

function submatrixBigInt(mat, skipR, skipC) {
  const out = [];
  for (let r = 0; r < mat.length; r++) {
    if (r === skipR) continue;
    const row = [];
    for (let c = 0; c < mat.length; c++) {
      if (c === skipC) continue;
      row.push(mat[r][c]);
    }
    out.push(row);
  }
  return out;
}

function parseHillAlphabet(alphabet) {
  if (typeof alphabet !== 'string') {
    fail('BG_PARAMETER', 'Hill alphabet must be a string');
  }
  if (alphabet === '') {
    return { custom: false, chars: [...AZ], modulus: 26, raw: '' };
  }
  // Do NOT trim custom alphabet: spaces may be intentional alphabet symbols.
  const chars = [...alphabet];
  if (chars.length < 2) {
    fail('BG_PARAMETER', 'Hill custom alphabet must contain at least 2 distinct characters');
  }
  if (chars.length > 512) {
    fail('BG_LIMIT', 'Hill custom alphabet cannot exceed 512 characters');
  }
  const seen = new Set();
  for (const ch of chars) {
    if (seen.has(ch)) {
      fail('BG_DUPLICATE', `Hill custom alphabet contains duplicate character "${ch}"`);
    }
    seen.add(ch);
  }
  return { custom: true, chars, modulus: chars.length, raw: alphabet };
}

export function inspectHillMatrix(matrix, alphabet = '') {
  assertSafeDeep(matrix, 'matrix');
  const alpha = parseHillAlphabet(alphabet);
  if (!isDenseArray(matrix) || matrix.length < HILL_MIN_SIZE || matrix.length > HILL_MAX_SIZE) {
    fail('BG_SIZE', `Hill matrix order N must be in ${HILL_MIN_SIZE}..${HILL_MAX_SIZE}`);
  }
  const n = matrix.length;
  const bigMat = [];
  const normMat = [];
  for (let r = 0; r < n; r++) {
    if (!isDenseArray(matrix[r]) || matrix[r].length !== n) {
      fail('BG_SHAPE', `Hill matrix must be square ${n}x${n}`);
    }
    const bigRow = [];
    const normRow = [];
    for (let c = 0; c < n; c++) {
      const v = parseIntStrict(matrix[r][c]);
      if (v === null || v < 0 || v >= alpha.modulus) {
        fail('BG_CELL', `Hill matrix cell (${r + 1},${c + 1}) must be an integer in 0..${alpha.modulus - 1}`);
      }
      bigRow.push(BigInt(v));
      normRow.push(v);
    }
    bigMat.push(bigRow);
    normMat.push(normRow);
  }
  const mBig = BigInt(alpha.modulus);
  const det = detBigInt(bigMat);
  const detMod = ((det % mBig) + mBig) % mBig;
  const g = gcdBigInt(detMod, mBig);
  const detInv = egcdInvBigInt(detMod, mBig);
  const invertible = g === 1n && detInv !== null;

  let inverseMatrix = null;
  if (invertible) {
    inverseMatrix = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        const sign = (i + j) % 2 === 0 ? 1n : -1n;
        const cof = sign * detBigInt(submatrixBigInt(bigMat, j, i));
        const entry = (((cof * detInv) % mBig) + mBig) % mBig;
        return Number(entry);
      })
    );
  }

  return {
    size: n,
    modulus: alpha.modulus,
    customAlphabet: alpha.custom,
    alphabet: alpha.raw,
    matrix: normMat,
    det: det.toString(),
    detMod: Number(detMod),
    gcd: Number(g),
    invertible,
    inverseMatrix,
  };
}

export function hillKeyToMatrix(key, alphabet = '') {
  if (typeof key !== 'string') fail('BG_PARAMETER', 'Hill key must be a string');
  const alpha = parseHillAlphabet(alphabet);

  if (alpha.custom) {
    const idxOf = new Map(alpha.chars.map((ch, i) => [ch, i]));
    const chars = [...key];
    if (!chars.length) fail('BG_EMPTY', 'Hill key cannot be empty');
    const nums = chars.map((ch) => {
      const idx = idxOf.get(ch);
      if (idx === undefined) fail('BG_CELL', `Hill key character "${ch}" is not in custom alphabet`);
      return idx;
    });
    const n = Math.round(Math.sqrt(nums.length));
    if (n * n !== nums.length || n < HILL_MIN_SIZE || n > HILL_MAX_SIZE) {
      fail('BG_SIZE', `Hill key length must be a perfect square N^2 with N in ${HILL_MIN_SIZE}..${HILL_MAX_SIZE} (got ${nums.length})`);
    }
    const matrix = Array.from({ length: n }, (_, r) => nums.slice(r * n, (r + 1) * n));
    return { matrix, size: n, keyFormat: 'alphabet', modulus: alpha.modulus };
  }

  const trimmed = key.trim();
  if (!trimmed) fail('BG_EMPTY', 'Hill key cannot be empty');
  const hasDigits = /\d/.test(trimmed);
  const hasLetters = /[A-Za-z]/.test(trimmed);

  if (hasDigits && hasLetters) {
    fail('BG_TOKEN', 'Hill key cannot mix numeric entries and A-Z letters in default mode');
  }

  if (hasDigits) {
    let body = trimmed;
    if (body.startsWith('[[') && body.endsWith(']]')) {
      body = body.slice(2, -2).replace(/\]\s*,\s*\[/g, '\n');
    }
    const tokens = body.replace(/[[\]]/g, ' ').split(/[\s,;]+/).filter(Boolean);
    const nums = tokens.map((tok) => {
      if (!/^\d+$/.test(tok)) {
        fail('BG_CELL', `Hill numeric key entry must be a non-negative integer 0..25 (got "${tok}")`);
      }
      const n = Number(tok);
      if (!Number.isSafeInteger(n) || n < 0 || n >= 26) {
        fail('BG_CELL', `Hill numeric key entry "${tok}" is out of range 0..25`);
      }
      return n;
    });
    const n = Math.round(Math.sqrt(nums.length));
    if (n * n !== nums.length || n < HILL_MIN_SIZE || n > HILL_MAX_SIZE) {
      fail('BG_SIZE', `Hill numeric key must contain N^2 integers with N in ${HILL_MIN_SIZE}..${HILL_MAX_SIZE} (got ${nums.length})`);
    }
    const matrix = Array.from({ length: n }, (_, r) => nums.slice(r * n, (r + 1) * n));
    return { matrix, size: n, keyFormat: 'numbers', modulus: 26 };
  }

  const clean = trimmed.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]+$/.test(clean)) {
    fail('BG_CELL', 'Hill letter key may only contain A-Z letters');
  }
  const nums = [...clean].map((ch) => ch.charCodeAt(0) - 65);
  const n = Math.round(Math.sqrt(nums.length));
  if (n * n !== nums.length || n < HILL_MIN_SIZE || n > HILL_MAX_SIZE) {
    fail('BG_SIZE', `Hill letter key length must be N^2 with N in ${HILL_MIN_SIZE}..${HILL_MAX_SIZE} (got ${nums.length})`);
  }
  const matrix = Array.from({ length: n }, (_, r) => nums.slice(r * n, (r + 1) * n));
  return { matrix, size: n, keyFormat: 'letters', modulus: 26 };
}

export function hillMatrixToKey(matrix, options = {}) {
  const opts = assertOptionalRecord(options, 'options');
  const alphabet = typeof opts.alphabet === 'string' ? opts.alphabet : '';
  const info = inspectHillMatrix(matrix, alphabet);
  const alpha = parseHillAlphabet(alphabet);
  const format = alpha.custom ? 'alphabet' : (opts.keyFormat || 'letters');
  if (format === 'alphabet') {
    return info.matrix.flat().map((v) => alpha.chars[v]).join('');
  }
  if (format === 'letters') {
    return info.matrix.flat().map((v) => AZ[v]).join('');
  }
  if (format === 'numbers') {
    return info.matrix.map((row) => row.join(' ')).join('\n');
  }
  fail('BG_PARAMETER', `Unsupported Hill keyFormat "${format}"`);
}

// ============================================================================
// Pure Utility 4: Numeric / Rational / Real / Complex / BigInt Matrix Parsers
// ============================================================================

function parseBigIntCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/_/g, '');
  if (!s) fail('BG_CELL', `${label} cannot be empty`);
  if (/^[+-]?0x[0-9a-f]+$/i.test(s)) {
    const neg = s.startsWith('-');
    const body = s.replace(/^[+-]?0x/i, '');
    return (neg ? -BigInt('0x' + body) : BigInt('0x' + body)).toString();
  }
  if (/^[+-]?\d+$/.test(s)) return BigInt(s).toString();
  fail('BG_CELL', `${label} must be an integer (got "${s}")`);
}

function parseRationalCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/−/g, '-');
  if (!s) fail('BG_CELL', `${label} cannot be empty`);
  const m = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (m) {
    const den = BigInt(m[2]);
    if (den === 0n) fail('BG_CELL', `${label} has zero denominator`);
    const num = BigInt(m[1]);
    return den < 0n ? `${-num}/${-den}` : (den === 1n ? num.toString() : `${num}/${den}`);
  }
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return s;
  fail('BG_CELL', `${label} must be an integer, decimal, or fraction a/b (got "${s}")`);
}

function parseRealCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/−/g, '-');
  if (!s) fail('BG_CELL', `${label} cannot be empty`);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) {
    fail('BG_CELL', `${label} must be a finite real number (got "${s}")`);
  }
  if (!Number.isFinite(Number(s))) fail('BG_CELL', `${label} is not a finite number`);
  return s;
}

function parseComplexCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/\s+/g, '').replace(/−/g, '-');
  if (!s) fail('BG_CELL', `${label} cannot be empty`);
  if (s === 'i' || s === '+i') return 'i';
  if (s === '-i') return '-i';
  if (/^[+-]?(?:\d+(?:\.\d+)?)$/.test(s)) {
    if (!Number.isFinite(Number(s))) fail('BG_CELL', `${label} is not finite`);
    return s;
  }
  if (/^[+-]?(?:\d+(?:\.\d+)?)i$/.test(s)) {
    if (!Number.isFinite(Number(s.slice(0, -1)))) fail('BG_CELL', `${label} is not finite`);
    return s;
  }
  const m = s.match(/^([+-]?\d+(?:\.\d+)?)([+-])(\d+(?:\.\d+)?)?i$/);
  if (m) {
    const re = Number(m[1]);
    const im = m[3] ? Number(m[3]) : 1;
    if (!Number.isFinite(re) || !Number.isFinite(im)) fail('BG_CELL', `${label} is not finite`);
    return `${m[1]}${m[2]}${m[3] || ''}i`;
  }
  fail('BG_CELL', `${label} must be a complex number such as 1+2i, -3i, or 4 (got "${s}")`);
}

function validateCellByType(cellType, raw, label) {
  if (cellType === 'bigint') return parseBigIntCell(raw, label);
  if (cellType === 'rational') return parseRationalCell(raw, label);
  if (cellType === 'real') return parseRealCell(raw, label);
  if (cellType === 'complex') return parseComplexCell(raw, label);
  fail('BG_SCHEMA', `Unsupported numeric cellType "${cellType}"`);
}

function validateNumericMatrixBlock(dims, cellType, cells, label) {
  if (!isDenseArray(cells) || cells.length < dims.minRows || cells.length > dims.maxRows) {
    fail('BG_SIZE', `${label} row count must be in ${dims.minRows}..${dims.maxRows}`);
  }
  const cols = isDenseArray(cells[0]) ? cells[0].length : 0;
  if (cols < dims.minCols || cols > dims.maxCols) {
    fail('BG_SIZE', `${label} column count must be in ${dims.minCols}..${dims.maxCols}`);
  }
  if (dims.squareOnly && cells.length !== cols) {
    fail('BG_SHAPE', `${label} must be square (got ${cells.length}x${cols})`);
  }
  const out = [];
  for (let r = 0; r < cells.length; r++) {
    if (!isDenseArray(cells[r]) || cells[r].length !== cols) {
      fail('BG_SHAPE', `${label} row ${r + 1} must contain exactly ${cols} columns`);
    }
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(validateCellByType(cellType, cells[r][c], `${label}[${r + 1},${c + 1}]`));
    }
    out.push(row);
  }
  return out;
}

function parseNumericMatrixText(dims, cellType, rawText, label = 'Matrix') {
  let body = normalizeDoc(rawText, label);
  if (body.startsWith('[[') && body.endsWith(']]')) {
    body = body.slice(2, -2).replace(/\]\s*,\s*\[/g, '\n');
  } else if (body.startsWith('[') && body.endsWith(']')) {
    body = body.slice(1, -1);
  }
  const lines = body.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) fail('BG_EMPTY', `${label} contains no rows`);
  const rawCells = lines.map((line) => {
    const cleaned = line.replace(/^\[/, '').replace(/\]$/, '').trim();
    if (!cleaned) fail('BG_SHAPE', `${label} row cannot be empty`);
    return cleaned.split(/[\s,\t]+/).filter(Boolean);
  });
  return validateNumericMatrixBlock(dims, cellType, rawCells, label);
}

function serializeNumericMatrixRows(cells) {
  return cells.map((row) => row.join(' ')).join('\n');
}

// ============================================================================
// Pure Utility 5: Gray-Code Karnaugh Map (2..4 variables) & Boolean Expr
// ============================================================================

function grayCode(n) {
  if (!Number.isInteger(n) || n < 0) fail('BG_SIZE', 'Gray code index must be a non-negative integer');
  return n ^ (n >> 1);
}

export function kmapLayout(varCount, customVars) {
  if (!Number.isInteger(varCount) || varCount < 2 || varCount > 4) {
    fail('BG_SIZE', 'Karnaugh map supports 2 to 4 variables');
  }
  const defaultNames = ['A', 'B', 'C', 'D'].slice(0, varCount);
  const vars = customVars ? [...customVars] : defaultNames;
  if (!isDenseArray(vars) || vars.length !== varCount || new Set(vars).size !== varCount || vars.some((v) => typeof v !== 'string' || !/^[A-Z]$/.test(v))) {
    fail('BG_KMAP', 'Karnaugh map variable names must be distinct uppercase letters A..Z');
  }
  const rowBitCount = varCount === 4 ? 2 : 1;
  const colBitCount = varCount - rowBitCount;
  const rowVars = vars.slice(0, rowBitCount);
  const colVars = vars.slice(rowBitCount);
  const rows = 1 << rowBitCount;
  const cols = 1 << colBitCount;
  const rowCodes = Array.from({ length: rows }, (_, r) => grayCode(r).toString(2).padStart(rowBitCount, '0'));
  const colCodes = Array.from({ length: cols }, (_, c) => grayCode(c).toString(2).padStart(colBitCount, '0'));
  const mintermAt = (r, c) => (grayCode(r) << colBitCount) | grayCode(c);
  const coordsOf = (m) => {
    const rb = m >> colBitCount;
    const cb = m & ((1 << colBitCount) - 1);
    const r = rowCodes.findIndex((code) => parseInt(code, 2) === rb);
    const c = colCodes.findIndex((code) => parseInt(code, 2) === cb);
    return [r, c];
  };
  return { varCount, vars, rowVars, colVars, rows, cols, rowCodes, colCodes, mintermAt, coordsOf };
}

function parseSimpleBoolExpr(src) {
  const normalized = String(src ?? '')
    .replace(/\bAND\b/gi, '&')
    .replace(/\bOR\b/gi, '|')
    .replace(/\bNOT\b/gi, '!')
    .replace(/\bXOR\b/gi, '^')
    .replace(/[∧·]/g, '&')
    .replace(/[∨+]/g, '|')
    .replace(/[¬~]/g, '!')
    .replace(/[⊕]/g, '^')
    .replace(/&&/g, '&')
    .replace(/\|\|/g, '|')
    .replace(/\s+/g, '')
    .toUpperCase();
  if (!normalized) fail('BG_EMPTY', 'Boolean expression cannot be empty');
  if (normalized.length > 500) fail('BG_LIMIT', 'Boolean expression exceeds 500 characters');
  const rawToks = normalized.match(/[A-Z]|[01]|[&|!^()]/g);
  if (!rawToks || rawToks.join('') !== normalized) {
    fail('BG_TOKEN', 'Boolean expression contains unsupported tokens');
  }
  const toks = [];
  const endsOp = (t) => /^[A-Z01]$/.test(t) || t === ')';
  const startsOp = (t) => /^[A-Z01]$/.test(t) || t === '(' || t === '!';
  for (const t of rawToks) {
    if (toks.length && endsOp(toks[toks.length - 1]) && startsOp(t)) toks.push('&');
    toks.push(t);
  }
  const vars = [...new Set(toks.filter((t) => /^[A-Z]$/.test(t)))].sort();
  const prec = { '!': 4, '&': 3, '^': 2, '|': 1 };
  const rpn = [];
  const stack = [];
  for (const t of toks) {
    if (/^[A-Z01]$/.test(t)) rpn.push(t);
    else if (t === '(') stack.push(t);
    else if (t === ')') {
      while (stack.length && stack[stack.length - 1] !== '(') rpn.push(stack.pop());
      if (!stack.length) fail('BG_TOKEN', 'Unbalanced parentheses in Boolean expression');
      stack.pop();
    } else if (t === '!') {
      stack.push(t);
    } else {
      while (stack.length && stack[stack.length - 1] !== '(' && prec[stack[stack.length - 1]] >= prec[t]) {
        rpn.push(stack.pop());
      }
      stack.push(t);
    }
  }
  while (stack.length) {
    const op = stack.pop();
    if (op === '(') fail('BG_TOKEN', 'Unbalanced parentheses in Boolean expression');
    rpn.push(op);
  }
  const evalWith = (env) => {
    const st = [];
    for (const t of rpn) {
      if (t === '0' || t === '1') st.push(Number(t));
      else if (/^[A-Z]$/.test(t)) st.push(env[t] ? 1 : 0);
      else if (t === '!') {
        if (!st.length) fail('BG_TOKEN', 'Missing operand for !');
        st.push(st.pop() ? 0 : 1);
      } else {
        if (st.length < 2) fail('BG_TOKEN', `Missing operand for ${t}`);
        const b = st.pop();
        const a = st.pop();
        st.push(t === '&' ? (a & b) : t === '|' ? (a | b) : (a ^ b));
      }
    }
    if (st.length !== 1) fail('BG_TOKEN', 'Malformed Boolean expression');
    return st[0] ? 1 : 0;
  };
  evalWith(Object.fromEntries(vars.map((v) => [v, 0])));
  return { vars, evalWith, normalized };
}

function qmMinimizeWithDontCares(ones, dontCares, vars) {
  const n = vars.length;
  const allOn = [...new Set([...ones, ...dontCares])].sort((a, b) => a - b);
  if (ones.length === 0) {
    return `(${vars[0]} & !${vars[0]})` + (vars.length > 1 ? ' & ' + vars.slice(1).join(' & ') : '');
  }
  if (allOn.length === (1 << n)) {
    return vars.map((v) => `(${v} | !${v})`).join(' & ');
  }
  let cubes = allOn.map((m) => m.toString(2).padStart(n, '0'));
  const primes = new Set();
  while (cubes.length) {
    const used = new Array(cubes.length).fill(false);
    const next = new Set();
    for (let i = 0; i < cubes.length; i++) {
      for (let j = i + 1; j < cubes.length; j++) {
        let diff = -1;
        let ok = true;
        for (let k = 0; k < n; k++) {
          if (cubes[i][k] !== cubes[j][k]) {
            if (diff >= 0) { ok = false; break; }
            diff = k;
          }
        }
        if (ok && diff >= 0) {
          used[i] = true;
          used[j] = true;
          next.add(cubes[i].slice(0, diff) + '-' + cubes[i].slice(diff + 1));
        }
      }
    }
    for (let i = 0; i < cubes.length; i++) if (!used[i]) primes.add(cubes[i]);
    cubes = [...next];
  }
  const covers = (cube, m) => {
    const bits = m.toString(2).padStart(n, '0');
    for (let k = 0; k < n; k++) if (cube[k] !== '-' && cube[k] !== bits[k]) return false;
    return true;
  };
  const primeList = [...primes].filter((p) => ones.some((m) => covers(p, m)));
  const uncovered = new Set(ones);
  const chosen = [];
  for (const m of [...uncovered]) {
    const hits = primeList.filter((p) => covers(p, m));
    if (hits.length === 1 && !chosen.includes(hits[0])) {
      chosen.push(hits[0]);
      for (const m2 of ones) if (covers(hits[0], m2)) uncovered.delete(m2);
    }
  }
  while (uncovered.size > 0) {
    let best = null;
    let bestScore = -1;
    let bestLits = Infinity;
    for (const p of primeList) {
      if (chosen.includes(p)) continue;
      let score = 0;
      for (const m of uncovered) if (covers(p, m)) score++;
      const lits = [...p].filter((c) => c !== '-').length;
      if (score > bestScore || (score === bestScore && lits < bestLits)) {
        best = p;
        bestScore = score;
        bestLits = lits;
      }
    }
    if (!best || bestScore === 0) break;
    chosen.push(best);
    for (const m of [...uncovered]) if (covers(best, m)) uncovered.delete(m);
  }
  const termToExpr = (cube) => {
    const lits = [];
    for (let k = 0; k < n; k++) {
      if (cube[k] === '1') lits.push(vars[k]);
      else if (cube[k] === '0') lits.push('!' + vars[k]);
    }
    if (!lits.length) return `(${vars[0]} | !${vars[0]})`;
    return lits.length === 1 ? lits[0] : '(' + lits.join(' & ') + ')';
  };
  return chosen.map(termToExpr).join(' | ');
}

export function kmapToBooleanExpr(state, options = {}) {
  const opts = assertOptionalRecord(options, 'options');
  assertSafeDeep(state, 'state');
  const layout = kmapLayout(state?.vars?.length, state?.vars);
  const ones = [];
  const dontCares = [];
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      const m = layout.mintermAt(r, c);
      if (state.cells[r][c] === '1') ones.push(m);
      else if (state.cells[r][c] === 'X') dontCares.push(m);
    }
  }
  ones.sort((a, b) => a - b);
  dontCares.sort((a, b) => a - b);
  const minimizedExpr = qmMinimizeWithDontCares(ones, dontCares, layout.vars);
  if (opts.minimized === true) return minimizedExpr;

  const parsedMin = parseSimpleBoolExpr(minimizedExpr);
  const total = 1 << layout.varCount;
  const covered = [];
  for (let m = 0; m < total; m++) {
    const env = {};
    for (let i = 0; i < layout.varCount; i++) env[layout.vars[i]] = (m >> (layout.varCount - 1 - i)) & 1;
    if (parsedMin.evalWith(env)) covered.push(m);
  }
  const vars = layout.vars;
  const n = vars.length;
  if (covered.length === 0) {
    return `(${vars[0]}&!${vars[0]})` + (n > 1 ? '&' + vars.slice(1).join('&') : '');
  }
  if (covered.length === total) {
    return vars.map((v) => `(${v}|!${v})`).join('&');
  }
  return covered.map((m) => {
    const lits = [];
    for (let i = 0; i < n; i++) {
      const bit = (m >> (n - 1 - i)) & 1;
      lits.push(bit ? vars[i] : '!' + vars[i]);
    }
    return '(' + lits.join('&') + ')';
  }).join('|');
}

export function cycleKmapCell(state, row, col) {
  const clean = assertValidBoardGrid('dcode-extras-2026-10/d2-boolean', state);
  const layout = kmapLayout(clean.vars.length, clean.vars);
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= layout.rows || col >= layout.cols) {
    fail('BG_POSITION', `K-Map cell (${row},${col}) out of bounds (${layout.rows}x${layout.cols})`);
  }
  const next = structuredClone(clean);
  const idx = KMAP_STATES.indexOf(next.cells[row][col]);
  next.cells[row][col] = KMAP_STATES[(idx + 1) % KMAP_STATES.length];
  return assertValidBoardGrid('dcode-extras-2026-10/d2-boolean', next);
}

function parseAssignmentString(assignStr) {
  const out = {};
  for (const part of String(assignStr ?? '').split(/[,;]+/)) {
    const m = part.trim().match(/^([A-Za-z])\s*=\s*([01])$/);
    if (m) out[m[1].toUpperCase()] = Number(m[2]);
  }
  return out;
}

function formatAssignmentString(vars, assignment) {
  return vars.map((v) => `${v}=${assignment[v] ? 1 : 0}`).join(',');
}

// ============================================================================
// Pure Utility 6: Magic Square Generator & Inspector (3..15)
// ============================================================================

export function generateCanonicalMagicSquare(n) {
  if (!Number.isInteger(n) || n < 3 || n > 15) {
    fail('BG_SIZE', 'Magic square order must be an integer in 3..15');
  }
  const grid = Array.from({ length: n }, () => Array(n).fill(0));
  if (n % 2 === 1) {
    let r = 0;
    let c = Math.floor(n / 2);
    for (let k = 1; k <= n * n; k++) {
      grid[r][c] = k;
      const nr = (r - 1 + n) % n;
      const nc = (c + 1) % n;
      if (grid[nr][nc]) r = (r + 1) % n;
      else { r = nr; c = nc; }
    }
  } else if (n % 4 === 0) {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) grid[r][c] = r * n + c + 1;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if ((r % 4 === c % 4) || ((r % 4) + (c % 4) === 3)) {
          grid[r][c] = n * n + 1 - grid[r][c];
        }
      }
    }
  } else {
    const m = n / 2;
    const k = (m - 1) / 2;
    const sub = generateCanonicalMagicSquare(m);
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < m; c++) {
        const v = sub[r][c];
        grid[r][c] = v;
        grid[r + m][c + m] = v + m * m;
        grid[r][c + m] = v + 2 * m * m;
        grid[r + m][c] = v + 3 * m * m;
      }
    }
    for (let r = 0; r < m; r++) {
      for (let j = 0; j < k; j++) {
        const col = r === k ? j + 1 : j;
        [grid[r][col], grid[r + m][col]] = [grid[r + m][col], grid[r][col]];
      }
    }
    for (let r = 0; r < m; r++) {
      for (let j = 0; j < k - 1; j++) {
        const col = n - 1 - j;
        [grid[r][col], grid[r + m][col]] = [grid[r + m][col], grid[r][col]];
      }
    }
  }
  return grid;
}

export function inspectMagicSquare(state) {
  const clean = assertValidBoardGrid('dcode-extras-2026-10/d2-magic-square', state);
  const n = clean.size;
  const magicConstant = (n * (n * n + 1)) / 2;
  const present = new Set();
  let filledCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = clean.cells[r][c];
      if (v !== null) {
        filledCount++;
        present.add(v);
      }
    }
  }
  const missing = [];
  for (let k = 1; k <= n * n; k++) if (!present.has(k)) missing.push(k);
  const rowSums = clean.cells.map((row) => (row.some((v) => v === null) ? null : row.reduce((a, b) => a + b, 0)));
  const colSums = Array.from({ length: n }, (_, c) => {
    const col = clean.cells.map((row) => row[c]);
    return col.some((v) => v === null) ? null : col.reduce((a, b) => a + b, 0);
  });
  const mainVals = Array.from({ length: n }, (_, i) => clean.cells[i][i]);
  const antiVals = Array.from({ length: n }, (_, i) => clean.cells[i][n - 1 - i]);
  const mainDiagSum = mainVals.some((v) => v === null) ? null : mainVals.reduce((a, b) => a + b, 0);
  const antiDiagSum = antiVals.some((v) => v === null) ? null : antiVals.reduce((a, b) => a + b, 0);
  const isComplete = filledCount === n * n;
  const isMagic = isComplete && missing.length === 0
    && rowSums.every((s) => s === magicConstant)
    && colSums.every((s) => s === magicConstant)
    && mainDiagSum === magicConstant
    && antiDiagSum === magicConstant;
  return {
    size: n,
    magicConstant,
    filledCount,
    isComplete,
    isMagic,
    rowSums,
    colSums,
    mainDiagSum,
    antiDiagSum,
    missing,
  };
}

// ============================================================================
// Canonical Specification Table (Exact 29 Board-Grid Operations)
// ============================================================================

function makeReuse(module, family, contractKey, primitive, delegated = true, rendererOwner = module) {
  return deepFreeze({
    module,
    family,
    contractKey,
    primitive,
    delegated,
    rendererOwner,
  });
}

const RAW_SPEC_LIST = [
  // 1. adfgvx
  {
    opId: 'adfgvx',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'adfgvx', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'square-params-6x6',
    paramKeys: ['table', 'key'],
    defaultParams: { table: TABLE_ADFGVX, key: 'BATTLE' },
    paramContract: {
      table: { type: 'text', default: TABLE_ADFGVX, length: 36, unique: true },
      key: { type: 'text', default: 'BATTLE', required: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 6, cols: 6, minRows: 6, maxRows: 6, minCols: 6, maxCols: 6, squareOnly: true, totalCells: 36,
    },
    cellConstraints: {
      cellType: 'alnum', alphabet: TABLE_ADFGVX, unique: true, allowDuplicates: false, nullable: false, editable: true,
      rowHeaders: HEADERS_ADFGVX, colHeaders: HEADERS_ADFGVX,
    },
  },
  // 2. adfgx
  {
    opId: 'adfgx',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'adfgx', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'square-params-5x5',
    paramKeys: ['table', 'key'],
    defaultParams: { table: AZ_NO_J, key: 'BATTLE' },
    paramContract: {
      table: { type: 'text', default: AZ_NO_J, length: 25, unique: true },
      key: { type: 'text', default: 'BATTLE', required: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_ADFGX, colHeaders: HEADERS_ADFGX,
    },
  },
  // 3. bazeries
  {
    opId: 'bazeries',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'bazeries', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'bazeries-dual-square',
    paramKeys: ['key'],
    defaultParams: { key: '81257' },
    paramContract: {
      key: { type: 'text', default: '81257', pattern: '^[1-9]+$', required: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 2, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 4. bifid
  {
    opId: 'bifid',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'bifid', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'square-params-5x5',
    paramKeys: ['key', 'period'],
    defaultParams: { key: AZ_NO_J, period: 5 },
    paramContract: {
      key: { type: 'text', default: AZ_NO_J, length: 25, unique: true },
      period: { type: 'number', default: 5, min: 1, max: 10000, integer: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 5. collon
  {
    opId: 'collon',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'collon', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'square-params-5x5',
    paramKeys: ['grid', 'series'],
    defaultParams: { grid: AZ_NO_J, series: 2 },
    paramContract: {
      grid: { type: 'text', default: AZ_NO_J, maxLength: 25, required: true },
      series: { type: 'number', default: 2, min: 1, max: 10000, integer: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ, unique: true, allowDuplicates: false, nullable: false, editable: true,
      supportsKeywordExpansion: true,
    },
  },
  // 6. dcode-extras-2026-10/d1-grandpre
  {
    opId: 'dcode-extras-2026-10/d1-grandpre',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'dcode-extras-2026-10/d1-grandpre', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'square-params-10x10',
    paramKeys: ['grid'],
    defaultParams: { grid: '' },
    paramContract: {
      grid: { type: 'text', default: '', length: 100, allowEmptyDefault: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 10, cols: 10, minRows: 10, maxRows: 10, minCols: 10, maxCols: 10, squareOnly: true, totalCells: 100,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ, unique: false, allowDuplicates: true, homophonic: true, nullable: false, editable: true,
      rowHeaders: HEADERS_GRANDPRE, colHeaders: HEADERS_GRANDPRE,
    },
  },
  // 7. dcode-extras-2026-10/d1-playfair
  {
    opId: 'dcode-extras-2026-10/d1-playfair',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'dcode-extras-2026-10/d1-playfair', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'playfair-keyed-5x5',
    paramKeys: ['key', 'cleanup'],
    defaultParams: { key: '', cleanup: true },
    paramContract: {
      key: { type: 'text', default: '', allowEmptyDefault: true },
      cleanup: { type: 'bool', default: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 8. dcode-extras-2026-10/d1-swagman
  {
    opId: 'dcode-extras-2026-10/d1-swagman',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.TRANSPOSITION_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'dcode-extras-2026-10/d1-swagman', BOARD_GRID_PRIMITIVES.TRANSPOSITION_GRID),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'swagman-latin-square',
    paramKeys: ['grid', 'pad', 'strip'],
    defaultParams: { grid: '', pad: '', strip: true },
    paramContract: {
      grid: { type: 'text', default: '', allowEmptyDefault: true },
      pad: { type: 'text', default: '', maxLength: 1 },
      strip: { type: 'bool', default: true },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 2, maxRows: 9, minCols: 2, maxCols: 9, defaultRows: 4, defaultCols: 4, squareOnly: true, latinSquare: true,
    },
    cellConstraints: {
      cellType: 'latin-digit', minValue: 1, maxValue: 9, latinSquare: true, nullable: false, editable: true,
    },
  },
  // 9. dcode-extras-2026-10/d2-biology
  {
    opId: 'dcode-extras-2026-10/d2-biology',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.GAME_PUZZLE_EXT, 'game-puzzle', 'biology', BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE),
    bindingTarget: 'hybrid',
    usesSlots: false,
    directions: ['run'],
    serialization: 'biology-mode-doc',
    paramKeys: ['mode', 'seq', 'grid', 'steps'],
    defaultParams: { mode: 'codon', seq: '', grid: '', steps: '' },
    paramContract: {
      mode: { type: 'select', default: 'codon', options: BIOLOGY_MODES },
      seq: { type: 'text', default: '' },
      grid: { type: 'text', default: '' },
      steps: { type: 'text', default: '', min: 0, max: 1000 },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 2, maxRows: 40, minCols: 2, maxCols: 40, maxCells: 1600, defaultRows: 5, defaultCols: 5, squareOnly: false, supportsSequenceMode: true,
    },
    cellConstraints: {
      cellType: 'binary', allowedValues: [0, 1], serializedSymbols: { 0: '.', 1: '#' }, nullable: false, editable: true,
      modes: BIOLOGY_MODES, minSteps: 0, maxSteps: 1000,
    },
  },
  // 10. dcode-extras-2026-10/d2-boolean
  {
    opId: 'dcode-extras-2026-10/d2-boolean',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KMAP_TRUTH,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'd2-boolean', BOARD_GRID_PRIMITIVES.KMAP_TRUTH),
    bindingTarget: 'hybrid',
    usesSlots: false,
    directions: ['run'],
    serialization: 'boolean-expr-d2',
    paramKeys: ['mode', 'expr', 'assign'],
    defaultParams: { mode: 'truth', expr: '', assign: '' },
    paramContract: {
      mode: { type: 'select', default: 'truth', options: D2_BOOL_MODES },
      expr: { type: 'text', default: '' },
      assign: { type: 'text', default: '' },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minVars: 2, maxVars: 4, defaultVars: 3, minRows: 2, maxRows: 4, minCols: 2, maxCols: 4, defaultRows: 2, defaultCols: 4, squareOnly: false, grayCodeOrdered: true,
    },
    cellConstraints: {
      cellType: 'tri-state', allowedValues: KMAP_STATES, supportsDontCare: true, nullable: false, editable: true,
    },
  },
  // 11. dcode-extras-2026-10/d2-eigen
  {
    opId: 'dcode-extras-2026-10/d2-eigen',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'd2-eigen', BOARD_GRID_PRIMITIVES.MATRIX_GRID),
    bindingTarget: 'hybrid',
    usesSlots: false,
    directions: ['run'],
    serialization: 'rational-square-lines',
    paramKeys: ['mode', 'm'],
    defaultParams: { mode: 'values', m: '' },
    paramContract: {
      mode: { type: 'select', default: 'values', options: D2_EIGEN_MODES },
      m: { type: 'text', default: '' },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 1, maxRows: 12, minCols: 1, maxCols: 12, defaultRows: 2, defaultCols: 2, squareOnly: true,
    },
    cellConstraints: {
      cellType: 'rational', nullable: false, editable: true, zeroDenominatorForbidden: true,
    },
  },
  // 12. dcode-extras-2026-10/d2-magic-square
  {
    opId: 'dcode-extras-2026-10/d2-magic-square',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.GAME_PUZZLE_EXT, 'game-puzzle', 'magic-square', BOARD_GRID_PRIMITIVES.MAGIC_GRID),
    bindingTarget: 'hybrid',
    usesSlots: false,
    directions: ['run'],
    serialization: 'magic-square-rows',
    paramKeys: ['n'],
    defaultParams: { n: '' },
    paramContract: {
      n: { type: 'text', default: '', min: 3, max: 15 },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 3, maxRows: 15, minCols: 3, maxCols: 15, defaultRows: 3, defaultCols: 3, squareOnly: true,
    },
    cellConstraints: {
      cellType: 'magic-int', minValue: 1, maxValueFormula: 'n*n', unique: true, nullable: true, editable: true, magicSumCheck: true,
    },
  },
  // 13. dcode-extras-2026-10/d2-matrix
  {
    opId: 'dcode-extras-2026-10/d2-matrix',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'd2-matrix', BOARD_GRID_PRIMITIVES.MATRIX_GRID),
    bindingTarget: 'hybrid',
    usesSlots: true,
    directions: ['run'],
    serialization: 'rational-matrix-slots',
    paramKeys: ['mode', 'm', 'm2', 'scalar', 'power'],
    defaultParams: { mode: 'det', m: '', m2: '', scalar: '', power: '' },
    paramContract: {
      mode: { type: 'select', default: 'det', options: D2_MATRIX_MODES },
      m: { type: 'text', default: '' },
      m2: { type: 'text', default: '' },
      scalar: { type: 'text', default: '' },
      power: { type: 'text', default: '' },
    },
    gridDimensions: {
      fixed: false, gridCount: 2, supportsSecondGrid: true, minRows: 1, maxRows: 12, minCols: 1, maxCols: 12, defaultRows: 2, defaultCols: 2, squareOnly: false,
    },
    cellConstraints: {
      cellType: 'rational', nullable: false, editable: true, zeroDenominatorForbidden: true,
      binaryModes: [...D2_MATRIX_BINARY], squareModes: [...D2_MATRIX_SQUARE],
    },
  },
  // 14. dcode-extras-2026-10/e2-cmatconj
  {
    opId: 'dcode-extras-2026-10/e2-cmatconj',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'e2-cmatconj', BOARD_GRID_PRIMITIVES.MATRIX_GRID),
    bindingTarget: 'input',
    usesSlots: false,
    directions: ['run'],
    serialization: 'complex-matrix-lines',
    paramKeys: ['mode'],
    defaultParams: { mode: 'conj' },
    paramContract: {
      mode: { type: 'select', default: 'conj', options: CMAT_MODES },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 1, maxRows: 16, minCols: 1, maxCols: 16, defaultRows: 2, defaultCols: 2, squareOnly: false,
    },
    cellConstraints: {
      cellType: 'complex', nullable: false, editable: true,
    },
  },
  // 15. dcode-extras-2026-10/e2-hermite
  {
    opId: 'dcode-extras-2026-10/e2-hermite',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'e2-hermite', BOARD_GRID_PRIMITIVES.MATRIX_GRID),
    bindingTarget: 'input',
    usesSlots: false,
    directions: ['run'],
    serialization: 'bigint-matrix-lines',
    paramKeys: [],
    defaultParams: {},
    paramContract: {},
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 1, maxRows: 16, minCols: 1, maxCols: 16, defaultRows: 2, defaultCols: 3, squareOnly: false,
    },
    cellConstraints: {
      cellType: 'bigint', nullable: false, editable: true,
    },
  },
  // 16. dcode-extras-2026-10/e2-schur
  {
    opId: 'dcode-extras-2026-10/e2-schur',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'e2-schur', BOARD_GRID_PRIMITIVES.MATRIX_GRID),
    bindingTarget: 'input',
    usesSlots: false,
    directions: ['run'],
    serialization: 'real-square-lines',
    paramKeys: ['tol'],
    defaultParams: { tol: '' },
    paramContract: {
      tol: { type: 'text', default: '' },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 1, maxRows: 12, minCols: 1, maxCols: 12, defaultRows: 2, defaultCols: 2, squareOnly: true,
    },
    cellConstraints: {
      cellType: 'real', nullable: false, editable: true, finiteOnly: true,
    },
  },
  // 17. dcode-extras-2026-10/e2-trigonal
  {
    opId: 'dcode-extras-2026-10/e2-trigonal',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH, 'matrix-graph', 'e2-trigonal', BOARD_GRID_PRIMITIVES.MATRIX_GRID),
    bindingTarget: 'input',
    usesSlots: false,
    directions: ['run'],
    serialization: 'real-square-lines',
    paramKeys: [],
    defaultParams: {},
    paramContract: {},
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 1, maxRows: 12, minCols: 1, maxCols: 12, defaultRows: 2, defaultCols: 2, squareOnly: true,
    },
    cellConstraints: {
      cellType: 'real', nullable: false, editable: true, finiteOnly: true,
    },
  },
  // 18. dcode-extras-2026-10/e4-digrafid
  {
    opId: 'dcode-extras-2026-10/e4-digrafid',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'dcode-extras-2026-10/e4-digrafid', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'digrafid-triple-grid',
    paramKeys: ['text', 'grid1Key', 'grid2Key'],
    defaultParams: { text: '', grid1Key: '', grid2Key: '' },
    paramContract: {
      text: { type: 'text', default: '' },
      grid1Key: { type: 'text', default: '' },
      grid2Key: { type: 'text', default: '' },
    },
    gridDimensions: {
      fixed: true, gridCount: 3, shapes: [[3, 9], [3, 3], [9, 3]], minRows: 3, maxRows: 9, minCols: 3, maxCols: 9, squareOnly: false, totalCells: 27,
    },
    cellConstraints: {
      cellType: 'symbol', alphabet: DIGRAFID_ALPHA, unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
    },
  },
  // 19. foursquare
  {
    opId: 'foursquare',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'foursquare', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'foursquare-raw-5x5',
    paramKeys: ['key1', 'key2'],
    defaultParams: { key1: FOURSQUARE_DEF_KEY1, key2: FOURSQUARE_DEF_KEY2 },
    paramContract: {
      key1: { type: 'text', default: FOURSQUARE_DEF_KEY1, length: 25, unique: true },
      key2: { type: 'text', default: FOURSQUARE_DEF_KEY2, length: 25, unique: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 4, layout: '2x2', rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
      editableIndices: [1, 2],
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 20. hill (standalone contract completing key-matrix gap; reuses matrix-grid renderer!)
  {
    opId: 'hill',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
    reuseContract: makeReuse(
      BOARD_GRID_REUSE_MODULES.BOARD_GRID_STANDALONE,
      'board-grid',
      'hill',
      BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      false,
      BOARD_GRID_REUSE_MODULES.MATRIX_GRAPH,
    ),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'hill-key-matrix',
    paramKeys: ['key', 'alphabet', 'padding'],
    defaultParams: { key: HILL_DEFAULT_KEY, alphabet: '', padding: 'x' },
    paramContract: {
      key: { type: 'text', default: HILL_DEFAULT_KEY, required: true },
      alphabet: { type: 'text', default: '', preserveWhitespace: true },
      padding: { type: 'select', default: 'x', options: HILL_PADDING_MODES },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: HILL_MIN_SIZE, maxRows: HILL_MAX_SIZE, minCols: HILL_MIN_SIZE, maxCols: HILL_MAX_SIZE, defaultRows: 3, defaultCols: 3, squareOnly: true,
    },
    cellConstraints: {
      cellType: 'mod-int', minValue: 0, maxValueFormula: 'modulus-1', defaultModulus: 26, invertibleModM: true, nullable: false, editable: true,
      keyFormats: ['letters', 'numbers', 'alphabet'],
    },
  },
  // 21. monomeBinome
  {
    opId: 'monomeBinome',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'monomeBinome', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'monome-binome-checkerboard',
    paramKeys: ['keyword', 'rowkeys', 'grid'],
    defaultParams: { keyword: '', rowkeys: '3,7', grid: '3x10' },
    paramContract: {
      keyword: { type: 'text', default: '' },
      rowkeys: { type: 'text', default: '3,7', required: true },
      grid: { type: 'select', default: '3x10', options: ['3x10', '3x8'] },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, rows: 3, minRows: 3, maxRows: 3, minCols: 8, maxCols: 10, defaultRows: 3, defaultCols: 10, squareOnly: false,
      modeShapes: { '3x10': [3, 10], '3x8': [3, 8] },
    },
    cellConstraints: {
      cellType: 'symbol', unique: true, allowDuplicates: false, nullable: true, editable: false, derivedFromParams: true,
      rowKeyDigitRange: [0, 9], distinctRowKeyCount: 2,
    },
  },
  // 22. nihilistCipher
  {
    opId: 'nihilistCipher',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'nihilistCipher', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'nihilist-keyed-5x5',
    paramKeys: ['keyword', 'key'],
    defaultParams: { keyword: '', key: '' },
    paramContract: {
      keyword: { type: 'text', default: '' },
      key: { type: 'text', default: '', required: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 23. phillips
  {
    opId: 'phillips',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'phillips', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'phillips-8x-5x5',
    paramKeys: ['grid', 'period', 'rowShift', 'colShift'],
    defaultParams: { grid: PHILLIPS_DEFAULT_GRID, period: 5, rowShift: 1, colShift: 1 },
    paramContract: {
      grid: { type: 'text', default: PHILLIPS_DEFAULT_GRID, maxLength: 25, required: true },
      period: { type: 'number', default: 5, min: 1, max: 10000, integer: true },
      rowShift: { type: 'number', default: 1, min: -100, max: 100, integer: true },
      colShift: { type: 'number', default: 1, min: -100, max: 100, integer: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 8, baseGridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ, unique: true, allowDuplicates: false, nullable: false, editable: true,
      supportsKeywordExpansion: true, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 24. polybius
  {
    opId: 'polybius',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'polybius', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'square-params-5x5',
    paramKeys: ['table'],
    defaultParams: { table: AZ_NO_J },
    paramContract: {
      table: { type: 'text', default: AZ_NO_J, length: 25, unique: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, unique: true, allowDuplicates: false, nullable: false, editable: true,
      aliases: { J: 'I' }, rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 25. tapCode
  {
    opId: 'tapCode',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'tapCode', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'tap-code-5x5',
    paramKeys: ['merge', 'compat'],
    defaultParams: { merge: 'ij', compat: false },
    paramContract: {
      merge: { type: 'select', default: 'ij', options: ['ij', 'kc'] },
      compat: { type: 'bool', default: false },
    },
    gridDimensions: {
      fixed: true, gridCount: 1, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', alphabet: AZ_NO_J, alternateAlphabet: AZ_NO_K, unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
      rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 26. threeSquare
  {
    opId: 'threeSquare',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'threeSquare', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'three-square-5x5',
    paramKeys: ['key1', 'key2', 'key3', 'alphabet', 'pick'],
    defaultParams: { key1: 'ONE', key2: 'TWO', key3: 'THREE', alphabet: 'noz', pick: 'rotate' },
    paramContract: {
      key1: { type: 'text', default: 'ONE', required: true },
      key2: { type: 'text', default: 'TWO', required: true },
      key3: { type: 'text', default: 'THREE', required: true },
      alphabet: { type: 'select', default: 'noz', options: ['noz', 'ij', 'noq'] },
      pick: { type: 'select', default: 'rotate', options: ['rotate', 'top'] },
    },
    gridDimensions: {
      fixed: true, gridCount: 3, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
      rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
  // 27. trifid
  {
    opId: 'trifid',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'trifid', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'trifid-cube-3x3x3',
    paramKeys: ['key', 'period'],
    defaultParams: { key: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.', period: 5 },
    paramContract: {
      key: { type: 'text', default: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.', length: 27, unique: true },
      period: { type: 'number', default: 5, min: 1, max: 10000, integer: true },
    },
    gridDimensions: {
      fixed: true, gridCount: 3, cubeOrder: 3, rows: 3, cols: 3, minRows: 3, maxRows: 3, minCols: 3, maxCols: 3, squareOnly: true, totalCells: 27,
    },
    cellConstraints: {
      cellType: 'char', unique: true, allowDuplicates: false, nullable: false, editable: true,
      rowHeaders: HEADERS_1_3, colHeaders: HEADERS_1_3,
    },
  },
  // 28. turningGrille
  {
    opId: 'turningGrille',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.GRILLE_STENCIL,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'turningGrille', BOARD_GRID_PRIMITIVES.GRILLE_STENCIL),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'turning-grille-mask',
    paramKeys: ['n', 'grille', 'dir', 'padChar'],
    defaultParams: { n: 6, grille: '', dir: 'cw', padChar: 'X' },
    paramContract: {
      n: { type: 'number', default: 6, min: 2, max: 12, integer: true },
      grille: { type: 'textarea', default: '' },
      dir: { type: 'select', default: 'cw', options: ['cw', 'ccw'] },
      padChar: { type: 'text', default: 'X', maxLength: 1 },
    },
    gridDimensions: {
      fixed: false, gridCount: 1, minRows: 2, maxRows: 12, minCols: 2, maxCols: 12, defaultRows: 6, defaultCols: 6, squareOnly: true, rotationSteps: 4,
    },
    cellConstraints: {
      cellType: 'boolean', holeChar: '#', solidChar: '.', nullable: false, editable: true,
      rotationOrbitComplete: true, oddCenterSolid: true,
    },
  },
  // 29. twosquare
  {
    opId: 'twosquare',
    sharedPrimitive: BOARD_GRID_PRIMITIVES.KEYED_SQUARE,
    reuseContract: makeReuse(BOARD_GRID_REUSE_MODULES.SQUARE_CIPHER, 'square-cipher', 'twosquare', BOARD_GRID_PRIMITIVES.KEYED_SQUARE),
    bindingTarget: 'params',
    usesSlots: false,
    directions: ['encode', 'decode'],
    serialization: 'two-square-5x5',
    paramKeys: ['key1', 'key2', 'orientation', 'alphabet'],
    defaultParams: { key1: 'EXAMPLE', key2: 'KEYWORD', orientation: 'vertical', alphabet: 'ij' },
    paramContract: {
      key1: { type: 'text', default: 'EXAMPLE', required: true },
      key2: { type: 'text', default: 'KEYWORD', required: true },
      orientation: { type: 'select', default: 'vertical', options: ['vertical', 'horizontal'] },
      alphabet: { type: 'select', default: 'ij', options: ['ij', 'noq'] },
    },
    gridDimensions: {
      fixed: true, gridCount: 2, rows: 5, cols: 5, minRows: 5, maxRows: 5, minCols: 5, maxCols: 5, squareOnly: true, totalCells: 25,
    },
    cellConstraints: {
      cellType: 'letter', unique: true, allowDuplicates: false, nullable: false, editable: false, derivedFromParams: true,
      rowHeaders: HEADERS_1_5, colHeaders: HEADERS_1_5,
    },
  },
];

const _specMap = {};
for (const raw of RAW_SPEC_LIST) {
  _specMap[raw.opId] = deepFreeze({
    version: BOARD_GRID_CONTRACT_VERSION,
    kind: 'board-grid',
    ...raw,
  });
}

export const BOARD_GRID_ADAPTER_SPECS = Object.freeze(_specMap);
export const BOARD_GRID_OP_IDS = Object.freeze(RAW_SPEC_LIST.map((s) => s.opId));
export const BOARD_GRID_REUSE_MAP = Object.freeze(
  Object.fromEntries(RAW_SPEC_LIST.map((s) => [s.opId, s.reuseContract]))
);
export const BOARD_GRID_BY_PRIMITIVE = deepFreeze(
  Object.values(BOARD_GRID_PRIMITIVES).reduce((acc, prim) => {
    acc[prim] = RAW_SPEC_LIST.filter((s) => s.sharedPrimitive === prim).map((s) => s.opId);
    return acc;
  }, {})
);

export function hasBoardGridAdapter(opId) {
  return typeof opId === 'string' && own(BOARD_GRID_ADAPTER_SPECS, opId);
}

export function getBoardGridSpec(opOrId) {
  if (typeof opOrId === 'string') {
    return hasBoardGridAdapter(opOrId) ? structuredClone(BOARD_GRID_ADAPTER_SPECS[opOrId]) : null;
  }
  if (isPlainObject(opOrId) && typeof opOrId.id === 'string' && hasBoardGridAdapter(opOrId.id)) {
    return structuredClone(BOARD_GRID_ADAPTER_SPECS[opOrId.id]);
  }
  return null;
}

function resolveSpec(opOrId) {
  if (typeof opOrId === 'string') {
    if (!hasBoardGridAdapter(opOrId)) fail('BG_UNKNOWN', `Unsupported board-grid adapter op: ${opOrId}`);
    return BOARD_GRID_ADAPTER_SPECS[opOrId];
  }
  assertSafeDeep(opOrId, 'spec');
  if (isPlainObject(opOrId)) {
    if (typeof opOrId.opId === 'string' && hasBoardGridAdapter(opOrId.opId)) {
      const canonical = BOARD_GRID_ADAPTER_SPECS[opOrId.opId];
      if (own(opOrId, 'version') && opOrId.version !== BOARD_GRID_CONTRACT_VERSION) {
        fail('BG_SCHEMA', `Unsupported board-grid contract version: ${opOrId.version}`);
      }
      if (own(opOrId, 'kind') && opOrId.kind !== 'board-grid') {
        fail('BG_SCHEMA', `Invalid board-grid contract kind: ${opOrId.kind}`);
      }
      return canonical;
    }
    if (typeof opOrId.id === 'string' && hasBoardGridAdapter(opOrId.id)) {
      return BOARD_GRID_ADAPTER_SPECS[opOrId.id];
    }
  }
  fail('BG_SCHEMA', 'Invalid board-grid specification or operation identifier');
}

export function boardGridDeclaration(op) {
  if (!op || typeof op !== 'object') fail('BG_SCHEMA', 'Operation descriptor must be an object');
  const raw = op.inputEditor;
  if (raw === undefined) return null;
  assertSafeDeep(raw, 'inputEditor');
  if (!isPlainObject(raw) || raw.version !== 1 || raw.kind !== 'board-grid' || typeof raw.opId !== 'string' || !hasBoardGridAdapter(raw.opId)) {
    fail('BG_SCHEMA', 'Invalid board-grid inputEditor declaration');
  }
  const canonical = BOARD_GRID_ADAPTER_SPECS[raw.opId];
  if (typeof op.id === 'string' && op.id !== canonical.opId) {
    fail('BG_SCHEMA', `Declaration opId "${raw.opId}" does not match operation "${op.id}"`);
  }
  const allowed = Object.keys(canonical);
  if (!allowedKeys(raw, allowed) || raw.sharedPrimitive !== canonical.sharedPrimitive) {
    fail('BG_SCHEMA', `Board-grid declaration mismatch for ${raw.opId}`);
  }
  for (const key of allowed) {
    if (own(raw, key) && JSON.stringify(raw[key]) !== JSON.stringify(canonical[key])) {
      fail('BG_SCHEMA', `Invalid board-grid declaration field "${key}" for ${raw.opId}`);
    }
  }
  const liveParams = Array.isArray(op.params) ? op.params : [];
  for (const pKey of canonical.paramKeys) {
    const found = liveParams.find((p) => p && p.key === pKey);
    if (!found || found.sensitive) {
      fail('BG_PARAMETER', `Missing or sensitive parameter "${pKey}" on ${raw.opId}`);
    }
  }
  return structuredClone(canonical);
}

// ============================================================================
// Param-Bound Grid Builders & Validators (Keyed Square, Grille, Swagman, Hill)
// ============================================================================

function mergeCipherParams(spec, rawParams) {
  assertSafeDeep(rawParams, 'params');
  if (!isPlainObject(rawParams)) fail('BG_SCHEMA', `Parameters for ${spec.opId} must be a plain object`);
  const allowed = new Set(spec.paramKeys);
  for (const k of Object.keys(rawParams)) {
    if (!allowed.has(k)) fail('BG_PARAMETER', `Unknown parameter "${k}" for ${spec.opId}`);
  }
  const merged = {};
  for (const k of spec.paramKeys) {
    merged[k] = own(rawParams, k) && rawParams[k] !== undefined ? rawParams[k] : spec.defaultParams[k];
  }
  return merged;
}

function buildKeyedSquareStateFromParams(spec, params, errors, warnings) {
  const opId = spec.opId;
  const p = { ...params };
  let grids = [];
  const diagnostics = {};

  if (opId === 'polybius') {
    if (typeof p.table !== 'string') pushErr(errors, 'BG_PARAMETER', 'table', 'table must be a string');
    const clean = stripSpace(p.table).toUpperCase();
    const check = checkSquareUniqueness(clean, { expectedLength: 25, label: 'table' });
    diagnostics.uniqueness = check;
    if (clean.length !== 25) pushErr(errors, 'BG_SIZE', 'table', `Polybius table must have 25 characters (got ${clean.length})`);
    else if (check.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'table', `Polybius table has duplicate(s): ${check.duplicates.map((d) => d.char).join(', ')}`);
    else if (!/^[A-Z]{25}$/.test(clean)) pushErr(errors, 'BG_CELL', 'table', 'Polybius table must contain only A-Z letters');
    p.table = clean;
    grids = [{
      id: 'primary', label: 'Polybius 5×5', rows: 5, cols: 5,
      rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5],
      cells: buildMatrixFromFlat(clean.padEnd(25, ' '), 5, 5), editable: true,
    }];
  } else if (opId === 'adfgx') {
    if (typeof p.table !== 'string') pushErr(errors, 'BG_PARAMETER', 'table', 'table must be a string');
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'key must be a string');
    const clean = stripSpace(p.table).toUpperCase();
    const check = checkSquareUniqueness(clean, { expectedLength: 25, label: 'table' });
    diagnostics.uniqueness = check;
    if (clean.length !== 25) pushErr(errors, 'BG_SIZE', 'table', `ADFGX table must have 25 characters (got ${clean.length})`);
    else if (check.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'table', `ADFGX table has duplicate(s): ${check.duplicates.map((d) => d.char).join(', ')}`);
    else if (!/^[A-Z]{25}$/.test(clean)) pushErr(errors, 'BG_CELL', 'table', 'ADFGX table must contain only A-Z letters');
    const keyClean = String(p.key ?? '').trim();
    if (!keyClean) pushErr(errors, 'BG_EMPTY', 'key', 'ADFGX transposition key cannot be empty');
    p.table = clean;
    p.key = keyClean;
    grids = [{
      id: 'primary', label: 'ADFGX 5×5', rows: 5, cols: 5,
      rowHeaders: [...HEADERS_ADFGX], colHeaders: [...HEADERS_ADFGX],
      cells: buildMatrixFromFlat(clean.padEnd(25, ' '), 5, 5), editable: true,
    }];
  } else if (opId === 'adfgvx') {
    if (typeof p.table !== 'string') pushErr(errors, 'BG_PARAMETER', 'table', 'table must be a string');
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'key must be a string');
    const clean = stripSpace(p.table).toUpperCase();
    const check = checkSquareUniqueness(clean, { expectedLength: 36, expectedAlphabet: TABLE_ADFGVX, label: 'table' });
    diagnostics.uniqueness = check;
    if (clean.length !== 36) pushErr(errors, 'BG_SIZE', 'table', `ADFGVX table must have 36 characters (got ${clean.length})`);
    else if (check.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'table', `ADFGVX table has duplicate(s): ${check.duplicates.map((d) => d.char).join(', ')}`);
    else if (check.extra.length > 0) pushErr(errors, 'BG_CELL', 'table', `ADFGVX table has invalid char(s): ${check.extra.join(', ')}`);
    const keyClean = String(p.key ?? '').trim();
    if (!keyClean) pushErr(errors, 'BG_EMPTY', 'key', 'ADFGVX transposition key cannot be empty');
    p.table = clean;
    p.key = keyClean;
    grids = [{
      id: 'primary', label: 'ADFGVX 6×6', rows: 6, cols: 6,
      rowHeaders: [...HEADERS_ADFGVX], colHeaders: [...HEADERS_ADFGVX],
      cells: buildMatrixFromFlat(clean.padEnd(36, ' '), 6, 6), editable: true,
    }];
  } else if (opId === 'bifid') {
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'key must be a string');
    const clean = stripSpace(p.key).toUpperCase();
    const period = parseIntStrict(p.period);
    const check = checkSquareUniqueness(clean, { expectedLength: 25, label: 'key' });
    diagnostics.uniqueness = check;
    if (clean.length !== 25) pushErr(errors, 'BG_SIZE', 'key', `Bifid table must have 25 characters (got ${clean.length})`);
    else if (check.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'key', `Bifid table has duplicate(s): ${check.duplicates.map((d) => d.char).join(', ')}`);
    else if (!/^[A-Z]{25}$/.test(clean)) pushErr(errors, 'BG_CELL', 'key', 'Bifid table must contain only A-Z letters');
    if (period === null || period < 1 || period > 10000) pushErr(errors, 'BG_PARAMETER', 'period', `Bifid period must be an integer in 1..10000 (got ${p.period})`);
    p.key = clean;
    if (period !== null) p.period = period;
    grids = [{
      id: 'primary', label: 'Bifid 5×5', rows: 5, cols: 5,
      rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5],
      cells: buildMatrixFromFlat(clean.padEnd(25, ' '), 5, 5), editable: true,
    }];
  } else if (opId === 'trifid') {
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'key must be a string');
    const clean = String(p.key ?? '').toUpperCase();
    const period = parseIntStrict(p.period);
    const check = checkSquareUniqueness(clean, { expectedLength: 27, label: 'key' });
    diagnostics.uniqueness = check;
    if ([...clean].length !== 27) pushErr(errors, 'BG_SIZE', 'key', `Trifid key must have 27 characters (got ${[...clean].length})`);
    else if (check.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'key', `Trifid key has duplicate(s): ${check.duplicates.map((d) => d.char).join(', ')}`);
    if (period === null || period < 1 || period > 10000) pushErr(errors, 'BG_PARAMETER', 'period', `Trifid period must be an integer in 1..10000 (got ${p.period})`);
    p.key = clean;
    if (period !== null) p.period = period;
    const padded = [...clean];
    while (padded.length < 27) padded.push(' ');
    grids = [0, 1, 2].map((layer) => ({
      id: `layer-${layer + 1}`,
      label: `Layer ${layer + 1} (3×3)`,
      rows: 3,
      cols: 3,
      rowHeaders: [...HEADERS_1_3],
      colHeaders: [...HEADERS_1_3],
      cells: buildMatrixFromFlat(padded.slice(layer * 9, (layer + 1) * 9), 3, 3),
      editable: true,
    }));
  } else if (opId === 'foursquare') {
    if (typeof p.key1 !== 'string') pushErr(errors, 'BG_PARAMETER', 'key1', 'key1 must be a string');
    if (typeof p.key2 !== 'string') pushErr(errors, 'BG_PARAMETER', 'key2', 'key2 must be a string');
    const k1 = stripSpace(p.key1).toUpperCase();
    const k2 = stripSpace(p.key2).toUpperCase();
    const c1 = checkSquareUniqueness(k1, { expectedLength: 25, label: 'key1' });
    const c2 = checkSquareUniqueness(k2, { expectedLength: 25, label: 'key2' });
    diagnostics.uniqueness = { key1: c1, key2: c2 };
    if (k1.length !== 25 || !/^[A-Z]{25}$/.test(k1)) pushErr(errors, 'BG_SIZE', 'key1', `key1 must contain 25 A-Z letters (got ${k1.length})`);
    else if (c1.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'key1', `key1 has duplicate(s): ${c1.duplicates.map((d) => d.char).join(', ')}`);
    if (k2.length !== 25 || !/^[A-Z]{25}$/.test(k2)) pushErr(errors, 'BG_SIZE', 'key2', `key2 must contain 25 A-Z letters (got ${k2.length})`);
    else if (c2.duplicates.length > 0) pushErr(errors, 'BG_DUPLICATE', 'key2', `key2 has duplicate(s): ${c2.duplicates.map((d) => d.char).join(', ')}`);
    p.key1 = k1;
    p.key2 = k2;
    grids = [
      { id: 'upper-left', label: 'Plaintext UL (Standard)', rows: 5, cols: 5, rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5], cells: buildMatrixFromFlat(AZ_NO_J, 5, 5), editable: false },
      { id: 'upper-right', label: 'Ciphertext UR (key1)', rows: 5, cols: 5, rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5], cells: buildMatrixFromFlat(k1.padEnd(25, ' '), 5, 5), editable: true },
      { id: 'lower-left', label: 'Ciphertext LL (key2)', rows: 5, cols: 5, rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5], cells: buildMatrixFromFlat(k2.padEnd(25, ' '), 5, 5), editable: true },
      { id: 'lower-right', label: 'Plaintext LR (Standard)', rows: 5, cols: 5, rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5], cells: buildMatrixFromFlat(AZ_NO_J, 5, 5), editable: false },
    ];
  } else if (opId === 'collon') {
    if (typeof p.grid !== 'string') pushErr(errors, 'BG_PARAMETER', 'grid', 'grid must be a string');
    const parsed = parse25OrKeywordGrid(p.grid);
    const series = parseIntStrict(p.series);
    if (!parsed.ok) pushErr(errors, parsed.code, 'grid', parsed.message);
    if (series === null || series < 1 || series > 10000) pushErr(errors, 'BG_PARAMETER', 'series', `Collon series must be an integer in 1..10000 (got ${p.series})`);
    if (series !== null) p.series = series;
    const sq = parsed.ok ? parsed.square : AZ_NO_J;
    const mat = buildMatrixFromFlat(sq, 5, 5);
    grids = [{
      id: 'primary', label: 'Collon 5×5', rows: 5, cols: 5,
      rowHeaders: mat.map((row) => row[0]),
      colHeaders: mat[4].slice(),
      cells: mat,
      editable: true,
    }];
  } else if (opId === 'phillips') {
    if (typeof p.grid !== 'string') pushErr(errors, 'BG_PARAMETER', 'grid', 'grid must be a string');
    const parsed = parse25OrKeywordGrid(p.grid);
    const period = parseIntStrict(p.period);
    const rowShift = parseIntStrict(p.rowShift);
    const colShift = parseIntStrict(p.colShift);
    if (!parsed.ok) pushErr(errors, parsed.code, 'grid', parsed.message);
    if (period === null || period < 1 || period > 10000) pushErr(errors, 'BG_PARAMETER', 'period', `Phillips period must be an integer in 1..10000 (got ${p.period})`);
    if (rowShift === null || rowShift < -100 || rowShift > 100) pushErr(errors, 'BG_PARAMETER', 'rowShift', `Phillips rowShift must be an integer in -100..100 (got ${p.rowShift})`);
    if (colShift === null || colShift < -100 || colShift > 100) pushErr(errors, 'BG_PARAMETER', 'colShift', `Phillips colShift must be an integer in -100..100 (got ${p.colShift})`);
    if (period !== null) p.period = period;
    if (rowShift !== null) p.rowShift = rowShift;
    if (colShift !== null) p.colShift = colShift;
    const sq = parsed.ok ? parsed.square : PHILLIPS_DEFAULT_GRID;
    const orders = phillipsRowOrders();
    grids = orders.map((ord, idx) => ({
      id: `square-${idx + 1}`,
      label: `Phillips Square ${idx + 1}`,
      rows: 5,
      cols: 5,
      rowHeaders: [...HEADERS_1_5],
      colHeaders: [...HEADERS_1_5],
      cells: ord.map((r) => [...sq.slice(r * 5, r * 5 + 5)]),
      editable: idx === 0,
    }));
  } else if (opId === 'dcode-extras-2026-10/d1-grandpre') {
    if (typeof p.grid !== 'string') pushErr(errors, 'BG_PARAMETER', 'grid', 'grid must be a string');
    const raw = String(p.grid ?? '');
    const effective = raw.trim() ? raw.toUpperCase().replace(/[^A-Z]/g, '') : GRANDPRE_DEFAULT;
    if (effective.length !== 100) {
      pushErr(errors, 'BG_SIZE', 'grid', `Grandpre square requires exactly 100 A-Z letters (got ${effective.length})`);
    }
    diagnostics.homophonic = checkSquareUniqueness(effective, { expectedLength: 100, expectedAlphabet: AZ, allowDuplicates: true, label: 'grid' });
    grids = [{
      id: 'primary', label: 'Grandpre 10×10', rows: 10, cols: 10,
      rowHeaders: [...HEADERS_GRANDPRE], colHeaders: [...HEADERS_GRANDPRE],
      cells: buildMatrixFromFlat(effective.padEnd(100, ' '), 10, 10),
      editable: true,
    }];
  } else if (opId === 'dcode-extras-2026-10/d1-playfair') {
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'key must be a string');
    if (typeof p.cleanup !== 'boolean') pushErr(errors, 'BG_PARAMETER', 'cleanup', 'cleanup must be a boolean');
    const rawKey = String(p.key ?? '').trim();
    if (rawKey && !/[A-Za-z]/.test(rawKey)) {
      pushErr(errors, 'BG_CELL', 'key', 'Playfair keyword must contain at least one A-Z letter when provided');
    }
    const effectiveKey = rawKey || 'MONARCHY';
    const sq = buildKeyedSquare25(effectiveKey, 'ij');
    grids = [{
      id: 'primary', label: 'Playfair 5×5 (I/J)', rows: 5, cols: 5,
      rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5],
      cells: buildMatrixFromFlat(sq, 5, 5),
      editable: false,
    }];
  } else if (opId === 'bazeries') {
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'Bazeries key must be a string');
    const keyStr = String(p.key ?? '').trim();
    if (!keyStr || !/^[0-9]+$/.test(keyStr)) {
      pushErr(errors, 'BG_TOKEN', 'key', `Bazeries key must contain only digits 1..9 (got "${keyStr}")`);
    } else if (keyStr.includes('0')) {
      pushErr(errors, 'BG_CELL', 'key', 'Bazeries key cannot contain digit 0 (group length cannot be 0)');
    } else {
      const keyInt = Number(keyStr);
      if (!Number.isSafeInteger(keyInt) || keyInt < 1 || keyInt > 999999999999) {
        pushErr(errors, 'BG_SIZE', 'key', 'Bazeries numeric key must be a positive integer <= 999,999,999,999');
      } else {
        p.key = keyStr;
        const { stdMatrix, keyMatrix, keyWord } = bazBuildMatrices(keyInt);
        diagnostics.keyWord = keyWord;
        grids = [
          { id: 'standard', label: 'Standard 5×5 (Column-Major)', rows: 5, cols: 5, rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5], cells: stdMatrix, editable: false },
          { id: 'keyed', label: 'Keyed 5×5 (Row-Major)', rows: 5, cols: 5, rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5], cells: keyMatrix, editable: false },
        ];
      }
    }
  } else if (opId === 'dcode-extras-2026-10/e4-digrafid') {
    if (typeof p.text !== 'string') pushErr(errors, 'BG_PARAMETER', 'text', 'text must be a string');
    if (typeof p.grid1Key !== 'string') pushErr(errors, 'BG_PARAMETER', 'grid1Key', 'grid1Key must be a string');
    if (typeof p.grid2Key !== 'string') pushErr(errors, 'BG_PARAMETER', 'grid2Key', 'grid2Key must be a string');
    if (p.grid1Key.trim() && !/[A-Za-z#]/.test(p.grid1Key)) {
      pushErr(errors, 'BG_CELL', 'grid1Key', 'Digrafid grid1Key must contain A-Z or # characters when provided');
    }
    if (p.grid2Key.trim() && !/[A-Za-z#]/.test(p.grid2Key)) {
      pushErr(errors, 'BG_CELL', 'grid2Key', 'Digrafid grid2Key must contain A-Z or # characters when provided');
    }
    const g1 = digrafidBuildGrid(p.grid1Key, 3, 9);
    const g2 = digrafidBuildGrid(p.grid2Key, 9, 3);
    grids = [
      { id: 'grid1', label: 'Digrafid Grid 1 (3×9)', rows: 3, cols: 9, rowHeaders: ['1', '2', '3'], colHeaders: ['1', '2', '3', '4', '5', '6', '7', '8', '9'], cells: g1, editable: false },
      { id: 'center', label: 'Index Square (3×3)', rows: 3, cols: 3, rowHeaders: ['1', '2', '3'], colHeaders: ['1', '2', '3'], cells: DIGRAFID_G3.map((r) => [...r]), editable: false },
      { id: 'grid2', label: 'Digrafid Grid 2 (9×3)', rows: 9, cols: 3, rowHeaders: ['1', '2', '3', '4', '5', '6', '7', '8', '9'], colHeaders: ['1', '2', '3'], cells: g2, editable: false },
    ];
  } else if (opId === 'monomeBinome') {
    if (typeof p.keyword !== 'string') pushErr(errors, 'BG_PARAMETER', 'keyword', 'keyword must be a string');
    if (typeof p.rowkeys !== 'string') pushErr(errors, 'BG_PARAMETER', 'rowkeys', 'rowkeys must be a string');
    if (p.grid !== '3x10' && p.grid !== '3x8') pushErr(errors, 'BG_PARAMETER', 'grid', `grid must be "3x10" or "3x8" (got "${p.grid}")`);
    const rk = parseMonomeRowKeys(p.rowkeys);
    if (!rk.ok) {
      pushErr(errors, rk.code, 'rowkeys', rk.message);
    } else {
      const board = buildMonomeBoard(p.keyword, rk.rowKeys, p.grid);
      diagnostics.rowKeys = rk.rowKeys;
      grids = [{
        id: 'checkerboard',
        label: `Monome-Binome ${p.grid}`,
        rows: board.rows,
        cols: board.cols,
        rowHeaders: board.rowHeaders,
        colHeaders: board.colHeaders,
        cells: board.cells,
        editable: false,
      }];
    }
  } else if (opId === 'nihilistCipher') {
    if (typeof p.keyword !== 'string') pushErr(errors, 'BG_PARAMETER', 'keyword', 'keyword must be a string');
    if (typeof p.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'key', 'key must be a string');
    if (!/[A-Za-z]/.test(String(p.key ?? ''))) {
      pushErr(errors, 'BG_EMPTY', 'key', 'Nihilist additive key must contain at least one A-Z letter');
    }
    const sq = buildKeyedSquare25(p.keyword, 'ij');
    grids = [{
      id: 'primary', label: 'Nihilist Polybius 5×5', rows: 5, cols: 5,
      rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5],
      cells: buildMatrixFromFlat(sq, 5, 5),
      editable: false,
    }];
  } else if (opId === 'tapCode') {
    if (p.merge !== 'ij' && p.merge !== 'kc') pushErr(errors, 'BG_PARAMETER', 'merge', `merge must be "ij" or "kc" (got "${p.merge}")`);
    if (typeof p.compat !== 'boolean') pushErr(errors, 'BG_PARAMETER', 'compat', 'compat must be a boolean');
    const sq = p.merge === 'kc' ? AZ_NO_K : AZ_NO_J;
    grids = [{
      id: 'primary', label: p.merge === 'kc' ? 'Tap Code 5×5 (K→C)' : 'Tap Code 5×5 (I/J)', rows: 5, cols: 5,
      rowHeaders: [...HEADERS_1_5], colHeaders: [...HEADERS_1_5],
      cells: buildMatrixFromFlat(sq, 5, 5),
      editable: false,
    }];
  } else if (opId === 'threeSquare') {
    if (!['noz', 'ij', 'noq'].includes(p.alphabet)) pushErr(errors, 'BG_PARAMETER', 'alphabet', `alphabet must be "noz", "ij", or "noq" (got "${p.alphabet}")`);
    if (!['rotate', 'top'].includes(p.pick)) pushErr(errors, 'BG_PARAMETER', 'pick', `pick must be "rotate" or "top" (got "${p.pick}")`);
    for (const k of ['key1', 'key2', 'key3']) {
      if (typeof p[k] !== 'string') pushErr(errors, 'BG_PARAMETER', k, `${k} must be a string`);
      else if (['noz', 'ij', 'noq'].includes(p.alphabet) && !normalizeLetters25(p[k], p.alphabet)) {
        pushErr(errors, 'BG_EMPTY', k, `${k} must contain at least one letter from the "${p.alphabet}" alphabet`);
      }
    }
    if (['noz', 'ij', 'noq'].includes(p.alphabet)) {
      grids = ['key1', 'key2', 'key3'].map((k, idx) => ({
        id: `square-${idx + 1}`,
        label: `Square ${idx + 1} (${k})`,
        rows: 5,
        cols: 5,
        rowHeaders: [...HEADERS_1_5],
        colHeaders: [...HEADERS_1_5],
        cells: buildMatrixFromFlat(buildKeyedSquare25(p[k], p.alphabet), 5, 5),
        editable: false,
      }));
    }
  } else if (opId === 'twosquare') {
    if (!['vertical', 'horizontal'].includes(p.orientation)) pushErr(errors, 'BG_PARAMETER', 'orientation', `orientation must be "vertical" or "horizontal" (got "${p.orientation}")`);
    if (!['ij', 'noq'].includes(p.alphabet)) pushErr(errors, 'BG_PARAMETER', 'alphabet', `alphabet must be "ij" or "noq" (got "${p.alphabet}")`);
    for (const k of ['key1', 'key2']) {
      if (typeof p[k] !== 'string') pushErr(errors, 'BG_PARAMETER', k, `${k} must be a string`);
      else if (['ij', 'noq'].includes(p.alphabet) && !normalizeLetters25(p[k], p.alphabet)) {
        pushErr(errors, 'BG_EMPTY', k, `${k} must contain at least one letter from the "${p.alphabet}" alphabet`);
      }
    }
    if (['ij', 'noq'].includes(p.alphabet)) {
      grids = ['key1', 'key2'].map((k, idx) => ({
        id: `square-${idx + 1}`,
        label: idx === 0 ? 'Square 1 (Top/Left)' : 'Square 2 (Bottom/Right)',
        rows: 5,
        cols: 5,
        rowHeaders: [...HEADERS_1_5],
        colHeaders: [...HEADERS_1_5],
        cells: buildMatrixFromFlat(buildKeyedSquare25(p[k], p.alphabet), 5, 5),
        editable: false,
      }));
    }
  }

  return {
    state: {
      version: 1,
      kind: 'board-grid',
      opId,
      sharedPrimitive: spec.sharedPrimitive,
      params: p,
      grids,
    },
    diagnostics,
  };
}

function validateGridsConsistency(spec, incomingGrids, expectedGrids, errors) {
  if (!isDenseArray(incomingGrids) || incomingGrids.length !== expectedGrids.length) {
    pushErr(errors, 'BG_SHAPE', 'grids', `Expected ${expectedGrids.length} grid(s) for ${spec.opId}`);
    return;
  }
  for (let i = 0; i < expectedGrids.length; i++) {
    const inc = incomingGrids[i];
    const exp = expectedGrids[i];
    if (!isPlainObject(inc) || !isDenseArray(inc.cells)) {
      pushErr(errors, 'BG_SCHEMA', `grids[${i}]`, `Grid ${i + 1} must be a plain object with dense cells array`);
      return;
    }
    if (inc.rows !== exp.rows || inc.cols !== exp.cols || inc.cells.length !== exp.rows || inc.cells.some((r) => !isDenseArray(r) || r.length !== exp.cols)) {
      pushErr(errors, 'BG_SHAPE', `grids[${i}]`, `Grid ${i + 1} dimensions must be ${exp.rows}x${exp.cols}`);
      return;
    }
    for (let r = 0; r < exp.rows; r++) {
      for (let c = 0; c < exp.cols; c++) {
        if (inc.cells[r][c] !== exp.cells[r][c]) {
          pushErr(errors, 'BG_CONFLICT', `grids[${i}].cells[${r}][${c}]`, `Grid cell (${r + 1},${c + 1}) diverges from serialized parameters`);
          return;
        }
      }
    }
  }
}

// ============================================================================
// Core Unified Lifecycle: validate / assertValidBoardGrid / parse / serialize
// ============================================================================

export function validate(opId, stateOrRaw, options = {}) {
  const spec = resolveSpec(opId);
  const opts = assertOptionalRecord(options, 'options');
  assertSafeDeep(stateOrRaw, 'state');

  const errors = [];
  const warnings = [];
  const diagnostics = {};

  const pOpts = isPlainObject(opts.params) ? opts.params : opts;

  // --- Group 1: Keyed Square Ciphers (17 ops) ---
  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.KEYED_SQUARE) {
    if (!isPlainObject(stateOrRaw)) {
      pushErr(errors, 'BG_SCHEMA', 'state', `State for ${spec.opId} must be a plain object`);
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    let rawParams;
    let incomingGrids = null;
    if (own(stateOrRaw, 'params') && (own(stateOrRaw, 'opId') || own(stateOrRaw, 'version'))) {
      if (!exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'params', 'grids'])) {
        pushErr(errors, 'BG_SCHEMA', 'state', `Invalid keyed-square state keys for ${spec.opId}`);
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== spec.opId || stateOrRaw.sharedPrimitive !== spec.sharedPrimitive) {
        pushErr(errors, 'BG_SCHEMA', 'state', `State identity mismatch for ${spec.opId}`);
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      rawParams = stateOrRaw.params;
      incomingGrids = stateOrRaw.grids;
    } else {
      rawParams = stateOrRaw;
    }
    let merged;
    try {
      merged = mergeCipherParams(spec, rawParams);
    } catch (err) {
      pushErr(errors, err.code || 'BG_PARAMETER', 'params', err.message);
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    const built = buildKeyedSquareStateFromParams(spec, merged, errors, warnings);
    Object.assign(diagnostics, built.diagnostics);
    if (incomingGrids !== null && errors.length === 0) {
      validateGridsConsistency(spec, incomingGrids, built.state.grids, errors);
    }
    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics,
      state: errors.length === 0 ? built.state : null,
    };
  }

  // --- Group 2: Turning Grille Stencil (1 op) ---
  if (spec.opId === 'turningGrille') {
    if (!isPlainObject(stateOrRaw)) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'turningGrille state must be a plain object');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    let rawParams;
    let matrixOverride = null;
    if (own(stateOrRaw, 'params') && (own(stateOrRaw, 'opId') || own(stateOrRaw, 'version'))) {
      if (!exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'n', 'dir', 'padChar', 'stencilMode', 'seed', 'matrix', 'params'])) {
        pushErr(errors, 'BG_SCHEMA', 'state', 'Invalid turningGrille state keys');
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== 'turningGrille' || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.GRILLE_STENCIL) {
        pushErr(errors, 'BG_SCHEMA', 'state', 'turningGrille state identity mismatch');
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      rawParams = stateOrRaw.params;
      matrixOverride = stateOrRaw.matrix;
    } else {
      rawParams = stateOrRaw;
    }
    let merged;
    try {
      merged = mergeCipherParams(spec, rawParams);
    } catch (err) {
      pushErr(errors, err.code || 'BG_PARAMETER', 'params', err.message);
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    const n = parseIntStrict(own(stateOrRaw, 'n') && own(stateOrRaw, 'params') ? stateOrRaw.n : merged.n);
    const dir = String(own(stateOrRaw, 'dir') && own(stateOrRaw, 'params') ? stateOrRaw.dir : merged.dir);
    const padChar = String(own(stateOrRaw, 'padChar') && own(stateOrRaw, 'params') ? stateOrRaw.padChar : merged.padChar);
    if ([...padChar].length > 1) pushErr(errors, 'BG_PARAMETER', 'padChar', 'padChar must be at most 1 character');
    const maskInput = matrixOverride !== null ? matrixOverride : merged.grille;
    const report = validateTurningGrilleMask(n, maskInput, dir);
    diagnostics.rotationCoverage = report;
    for (const e of report.errors) errors.push(e);

    const stencilMode = own(stateOrRaw, 'stencilMode') && own(stateOrRaw, 'params') ? stateOrRaw.stencilMode : report.stencilMode;
    const seed = own(stateOrRaw, 'seed') && own(stateOrRaw, 'params') ? stateOrRaw.seed : report.seed;
    let serializedGrille = '';
    if (stencilMode === 'seed' && seed) serializedGrille = `seed:${seed}`;
    else if (stencilMode === 'canonical') serializedGrille = '';
    else if (report.matrix) serializedGrille = serializeBoolMask(report.matrix);

    const cleanState = report.matrix ? {
      version: 1,
      kind: 'board-grid',
      opId: 'turningGrille',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.GRILLE_STENCIL,
      n,
      dir,
      padChar: padChar || 'X',
      stencilMode,
      seed: stencilMode === 'seed' ? seed : null,
      matrix: report.matrix,
      params: { n, grille: serializedGrille, dir, padChar: padChar || 'X' },
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics,
      state: errors.length === 0 ? cleanState : null,
    };
  }

  // --- Group 3: Swagman Latin Square Transposition (1 op) ---
  if (spec.opId === 'dcode-extras-2026-10/d1-swagman') {
    if (!isPlainObject(stateOrRaw)) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'd1-swagman state must be a plain object');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    let rawParams;
    let incomingMatrix = null;
    if (own(stateOrRaw, 'params') && (own(stateOrRaw, 'opId') || own(stateOrRaw, 'version'))) {
      if (!exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'size', 'matrix', 'pad', 'strip', 'params'])) {
        pushErr(errors, 'BG_SCHEMA', 'state', 'Invalid d1-swagman state keys');
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== spec.opId || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.TRANSPOSITION_GRID) {
        pushErr(errors, 'BG_SCHEMA', 'state', 'd1-swagman state identity mismatch');
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      rawParams = stateOrRaw.params;
      incomingMatrix = stateOrRaw.matrix;
    } else {
      rawParams = stateOrRaw;
    }
    let merged;
    try {
      merged = mergeCipherParams(spec, rawParams);
    } catch (err) {
      pushErr(errors, err.code || 'BG_PARAMETER', 'params', err.message);
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    if (typeof merged.grid !== 'string') pushErr(errors, 'BG_PARAMETER', 'grid', 'grid must be a string');
    if (typeof merged.pad !== 'string' || [...merged.pad].length > 1) pushErr(errors, 'BG_PARAMETER', 'pad', 'pad must be empty or a single character');
    if (typeof merged.strip !== 'boolean') pushErr(errors, 'BG_PARAMETER', 'strip', 'strip must be a boolean');

    let gridSource = merged.grid;
    if (incomingMatrix !== null) {
      if (!isDenseArray(incomingMatrix) || incomingMatrix.length < 2 || incomingMatrix.length > 9 || incomingMatrix.some((r) => !isDenseArray(r) || r.length !== incomingMatrix.length)) {
        pushErr(errors, 'BG_SHAPE', 'matrix', 'Swagman matrix must be square NxN with N in 2..9');
      } else {
        const flat = [];
        for (let r = 0; r < incomingMatrix.length; r++) {
          for (let c = 0; c < incomingMatrix.length; c++) {
            const v = parseIntStrict(incomingMatrix[r][c]);
            if (v === null || v < 1 || v > incomingMatrix.length) {
              pushErr(errors, 'BG_CELL', 'matrix', `Swagman cell (${r + 1},${c + 1}) must be an integer in 1..${incomingMatrix.length}`);
            } else {
              flat.push(String(v));
            }
          }
        }
        if (errors.length === 0) gridSource = flat.join('');
      }
    }

    const parsed = parseSwagmanLatinSquare(gridSource);
    if (!parsed.ok) pushErr(errors, parsed.code, 'grid', parsed.message);
    diagnostics.latinSquare = parsed;

    const cleanState = errors.length === 0 ? {
      version: 1,
      kind: 'board-grid',
      opId: spec.opId,
      sharedPrimitive: BOARD_GRID_PRIMITIVES.TRANSPOSITION_GRID,
      size: parsed.n,
      matrix: parsed.matrix,
      pad: merged.pad,
      strip: merged.strip,
      params: { grid: merged.grid === '' && incomingMatrix === null ? '' : parsed.canonical, pad: merged.pad, strip: merged.strip },
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics,
      state: cleanState,
    };
  }

  // --- Group 4: Hill Cipher Modular Key Matrix (1 op — standalone contract!) ---
  if (spec.opId === 'hill') {
    if (!isPlainObject(stateOrRaw)) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'Hill state must be a plain object');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    let matrix = null;
    let alphabet = '';
    let padding = 'x';
    let keyFormat = 'letters';

    if (own(stateOrRaw, 'matrix') && (own(stateOrRaw, 'opId') || own(stateOrRaw, 'version'))) {
      if (!exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'size', 'modulus', 'keyFormat', 'matrix', 'alphabet', 'padding', 'params'])) {
        pushErr(errors, 'BG_SCHEMA', 'state', 'Invalid Hill state keys');
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== 'hill' || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
        pushErr(errors, 'BG_SCHEMA', 'state', 'Hill state identity mismatch');
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      matrix = stateOrRaw.matrix;
      alphabet = stateOrRaw.alphabet;
      padding = stateOrRaw.padding;
      keyFormat = stateOrRaw.keyFormat;
      if (typeof alphabet !== 'string') pushErr(errors, 'BG_PARAMETER', 'alphabet', 'alphabet must be a string');
      if (!HILL_PADDING_MODES.includes(padding)) pushErr(errors, 'BG_PARAMETER', 'padding', `padding must be "x" or "repeat" (got "${padding}")`);
      if (!['letters', 'numbers', 'alphabet'].includes(keyFormat)) pushErr(errors, 'BG_PARAMETER', 'keyFormat', `Unsupported Hill keyFormat "${keyFormat}"`);
      if (!isPlainObject(stateOrRaw.params) || !exactKeys(stateOrRaw.params, ['key', 'alphabet', 'padding'])) {
        pushErr(errors, 'BG_SCHEMA', 'params', 'Hill state.params must have exact keys key, alphabet, padding');
      } else {
        if (stateOrRaw.params.alphabet !== alphabet) pushErr(errors, 'BG_CONFLICT', 'params.alphabet', 'Hill state.params.alphabet conflicts with state.alphabet');
        if (stateOrRaw.params.padding !== padding) pushErr(errors, 'BG_CONFLICT', 'params.padding', 'Hill state.params.padding conflicts with state.padding');
        if (typeof stateOrRaw.params.key !== 'string') pushErr(errors, 'BG_PARAMETER', 'params.key', 'Hill state.params.key must be a string');
      }
    } else {
      let merged;
      try {
        merged = mergeCipherParams(spec, stateOrRaw);
      } catch (err) {
        pushErr(errors, err.code || 'BG_PARAMETER', 'params', err.message);
        return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
      }
      alphabet = merged.alphabet;
      padding = merged.padding;
      if (!HILL_PADDING_MODES.includes(padding)) {
        pushErr(errors, 'BG_PARAMETER', 'padding', `padding must be "x" or "repeat" (got "${padding}")`);
      }
      try {
        const parsedKey = hillKeyToMatrix(merged.key, alphabet);
        matrix = parsedKey.matrix;
        keyFormat = parsedKey.keyFormat;
      } catch (err) {
        pushErr(errors, err.code || 'BG_CELL', 'key', err.message);
      }
    }

    let info = null;
    if (errors.length === 0 && matrix !== null) {
      try {
        info = inspectHillMatrix(matrix, alphabet);
        diagnostics.hillMatrix = info;
        if (own(stateOrRaw, 'size') && stateOrRaw.size !== info.size) {
          pushErr(errors, 'BG_SHAPE', 'size', `Hill size ${stateOrRaw.size} does not match matrix order ${info.size}`);
        }
        if (own(stateOrRaw, 'modulus') && stateOrRaw.modulus !== info.modulus) {
          pushErr(errors, 'BG_PARAMETER', 'modulus', `Hill modulus ${stateOrRaw.modulus} does not match alphabet length ${info.modulus}`);
        }
        if (own(stateOrRaw, 'matrix') && own(stateOrRaw, 'params') && isPlainObject(stateOrRaw.params) && typeof stateOrRaw.params.key === 'string') {
          try {
            const keyMat = hillKeyToMatrix(stateOrRaw.params.key, alphabet);
            if (JSON.stringify(keyMat.matrix) !== JSON.stringify(info.matrix)) {
              pushErr(errors, 'BG_CONFLICT', 'params.key', 'Hill state.params.key does not match state.matrix');
            }
          } catch {
            pushErr(errors, 'BG_CONFLICT', 'params.key', 'Hill state.params.key cannot be parsed to match state.matrix');
          }
        }
        if (info.customAlphabet && keyFormat !== 'alphabet') {
          keyFormat = 'alphabet';
        }
        if (!info.customAlphabet && keyFormat === 'alphabet') {
          keyFormat = 'letters';
        }
        if (!info.invertible) {
          if (opts.allowSingular === true) {
            pushWarn(warnings, 'BG_SINGULAR', 'matrix', `Hill key matrix is non-invertible mod ${info.modulus} (det=${info.detMod}, gcd=${info.gcd})`);
          } else {
            pushErr(errors, 'BG_SINGULAR', 'matrix', `Hill key matrix is non-invertible mod ${info.modulus} (det=${info.detMod}, gcd(${info.detMod},${info.modulus})=${info.gcd} != 1)`);
          }
        }
      } catch (err) {
        pushErr(errors, err.code || 'BG_CELL', 'matrix', err.message);
      }
    }

    const cleanState = errors.length === 0 && info ? {
      version: 1,
      kind: 'board-grid',
      opId: 'hill',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      size: info.size,
      modulus: info.modulus,
      keyFormat,
      matrix: info.matrix,
      alphabet: info.alphabet,
      padding,
      params: {
        key: hillMatrixToKey(info.matrix, { alphabet: info.alphabet, keyFormat }),
        alphabet: info.alphabet,
        padding,
      },
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: 'hill',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      errors,
      warnings,
      diagnostics,
      state: cleanState,
    };
  }

  // --- Group 5: Numeric / Rational / Real / Complex / BigInt Matrix Grid (6 ops) ---
  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
    if (!isPlainObject(stateOrRaw)) {
      pushErr(errors, 'BG_SCHEMA', 'state', `Matrix state for ${spec.opId} must be a plain object`);
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    const expectedKeys = spec.gridDimensions.supportsSecondGrid
      ? ['version', 'kind', 'opId', 'sharedPrimitive', 'matrixA', 'matrixB']
      : ['version', 'kind', 'opId', 'sharedPrimitive', 'matrixA'];
    if (!exactKeys(stateOrRaw, expectedKeys) || stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== spec.opId || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
      pushErr(errors, 'BG_SCHEMA', 'state', `Invalid matrix state schema for ${spec.opId}`);
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }

    let matA = null;
    let matB = null;
    try {
      matA = validateNumericMatrixBlock(spec.gridDimensions, spec.cellConstraints.cellType, stateOrRaw.matrixA, 'matrixA');
    } catch (err) {
      pushErr(errors, err.code || 'BG_CELL', 'matrixA', err.message);
    }

    if (spec.gridDimensions.supportsSecondGrid && stateOrRaw.matrixB !== null && stateOrRaw.matrixB !== undefined) {
      try {
        matB = validateNumericMatrixBlock(spec.gridDimensions, spec.cellConstraints.cellType, stateOrRaw.matrixB, 'matrixB');
      } catch (err) {
        pushErr(errors, err.code || 'BG_CELL', 'matrixB', err.message);
      }
    }

    if (errors.length === 0 && matA) {
      if (spec.opId === 'dcode-extras-2026-10/d2-matrix') {
        const mode = String(pOpts.mode ?? 'det');
        if (!D2_MATRIX_MODES.includes(mode)) pushErr(errors, 'BG_PARAMETER', 'mode', `Unsupported d2-matrix mode: "${mode}"`);
        if (D2_MATRIX_SQUARE.has(mode) && matA.length !== matA[0].length) {
          pushErr(errors, 'BG_SHAPE', 'matrixA', `Mode "${mode}" requires a square matrixA`);
        }
        if (mode === 'power') {
          const k = parseIntStrict(pOpts.power === undefined || String(pOpts.power).trim() === '' ? '2' : pOpts.power);
          if (k === null || k < 0) pushErr(errors, 'BG_PARAMETER', 'power', 'Matrix power must be a non-negative integer');
        }
        if (mode === 'scalar' && pOpts.scalar !== undefined && String(pOpts.scalar).trim() !== '') {
          try { parseRationalCell(pOpts.scalar, 'scalar'); } catch (err) { pushErr(errors, err.code || 'BG_PARAMETER', 'scalar', err.message); }
        }
        if (D2_MATRIX_BINARY.has(mode)) {
          if (!matB) {
            pushErr(errors, 'BG_EMPTY', 'matrixB', `Binary mode "${mode}" requires matrixB`);
          } else if ((mode === 'add' || mode === 'sub') && (matA.length !== matB.length || matA[0].length !== matB[0].length)) {
            pushErr(errors, 'BG_SHAPE', 'matrixB', `Mode "${mode}" requires matching dimensions for matrixA and matrixB`);
          } else if (mode === 'mul' && matA[0].length !== matB.length) {
            pushErr(errors, 'BG_SHAPE', 'matrixB', `Matrix multiplication requires cols(A)=${matA[0].length} === rows(B)=${matB.length}`);
          } else if (mode === 'div' && (matB.length !== matB[0].length || matA[0].length !== matB.length)) {
            pushErr(errors, 'BG_SHAPE', 'matrixB', 'Matrix division requires square matrixB with rows(B) === cols(A)');
          } else if (mode === 'passage' && (matA.length !== matB.length || matB.length !== matB[0].length)) {
            pushErr(errors, 'BG_SHAPE', 'matrixB', 'Change-of-basis requires two square matrices of equal order');
          } else if (mode === 'cross') {
            const lenA = matA.length === 1 ? matA[0].length : matA[0].length === 1 ? matA.length : -1;
            const lenB = matB.length === 1 ? matB[0].length : matB[0].length === 1 ? matB.length : -1;
            if (lenA !== 3 || lenB !== 3) pushErr(errors, 'BG_SHAPE', 'matrixB', 'Cross product requires two 3D vectors');
          } else if (mode === 'dot') {
            const lenA = matA.length === 1 ? matA[0].length : matA[0].length === 1 ? matA.length : -1;
            const lenB = matB.length === 1 ? matB[0].length : matB[0].length === 1 ? matB.length : -1;
            if (lenA < 1 || lenA !== lenB) pushErr(errors, 'BG_SHAPE', 'matrixB', 'Dot product requires two vectors of identical length');
          }
        }
      } else if (spec.opId === 'dcode-extras-2026-10/d2-eigen') {
        const mode = String(pOpts.mode ?? 'values');
        if (!D2_EIGEN_MODES.includes(mode)) pushErr(errors, 'BG_PARAMETER', 'mode', `Unsupported d2-eigen mode: "${mode}"`);
      } else if (spec.opId === 'dcode-extras-2026-10/e2-cmatconj') {
        const mode = String(pOpts.mode ?? 'conj');
        if (!CMAT_MODES.includes(mode)) pushErr(errors, 'BG_PARAMETER', 'mode', `Unsupported e2-cmatconj mode: "${mode}"`);
      } else if (spec.opId === 'dcode-extras-2026-10/e2-schur') {
        if (pOpts.tol !== undefined && String(pOpts.tol).trim() !== '') {
          const tol = Number(pOpts.tol);
          if (!Number.isFinite(tol) || tol <= 0) pushErr(errors, 'BG_PARAMETER', 'tol', 'Schur tolerance must be a positive finite number');
        }
      }
    }

    const cleanState = errors.length === 0 ? {
      version: 1,
      kind: 'board-grid',
      opId: spec.opId,
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: matA,
      ...(spec.gridDimensions.supportsSecondGrid ? { matrixB: matB } : {}),
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics: matA ? { rows: matA.length, cols: matA[0].length } : {},
      state: cleanState,
    };
  }

  // --- Group 6: K-Map / Boolean Truth Grid (1 op: d2-boolean) ---
  if (spec.opId === 'dcode-extras-2026-10/d2-boolean') {
    if (!isPlainObject(stateOrRaw) || !exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'vars', 'cells', 'assignment'])) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'Invalid d2-boolean K-Map state schema');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== spec.opId || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.KMAP_TRUTH) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'd2-boolean state identity mismatch');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    let layout = null;
    try {
      layout = kmapLayout(stateOrRaw.vars?.length, stateOrRaw.vars);
    } catch (err) {
      pushErr(errors, err.code || 'BG_KMAP', 'vars', err.message);
    }
    let cells = null;
    if (layout) {
      if (!isDenseArray(stateOrRaw.cells) || stateOrRaw.cells.length !== layout.rows || stateOrRaw.cells.some((r) => !isDenseArray(r) || r.length !== layout.cols)) {
        pushErr(errors, 'BG_SHAPE', 'cells', `K-Map cells must form a ${layout.rows}x${layout.cols} Gray-code grid`);
      } else {
        cells = [];
        for (let r = 0; r < layout.rows; r++) {
          const row = [];
          for (let c = 0; c < layout.cols; c++) {
            const val = String(stateOrRaw.cells[r][c]).toUpperCase();
            if (!KMAP_STATES.includes(val)) pushErr(errors, 'BG_CELL', 'cells', `K-Map cell (${r + 1},${c + 1}) must be 0, 1, or X`);
            row.push(val);
          }
          cells.push(row);
        }
      }
    }
    const assignment = {};
    if (!isPlainObject(stateOrRaw.assignment)) {
      pushErr(errors, 'BG_SCHEMA', 'assignment', 'assignment must be a plain object');
    } else if (layout) {
      for (const k of Object.keys(stateOrRaw.assignment)) {
        if (!layout.vars.includes(k)) pushErr(errors, 'BG_PARAMETER', 'assignment', `Unknown assignment variable "${k}"`);
      }
      for (const v of layout.vars) {
        const val = own(stateOrRaw.assignment, v) ? stateOrRaw.assignment[v] : 0;
        if (val !== 0 && val !== 1) pushErr(errors, 'BG_CELL', 'assignment', `Assignment for ${v} must be 0 or 1`);
        assignment[v] = val;
      }
    }
    const mode = String(pOpts.mode ?? 'truth');
    if (!D2_BOOL_MODES.includes(mode)) pushErr(errors, 'BG_PARAMETER', 'mode', `Unsupported d2-boolean mode: "${mode}"`);

    const cleanState = errors.length === 0 ? {
      version: 1,
      kind: 'board-grid',
      opId: spec.opId,
      sharedPrimitive: BOARD_GRID_PRIMITIVES.KMAP_TRUTH,
      vars: [...layout.vars],
      cells,
      assignment,
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics: layout ? { rows: layout.rows, cols: layout.cols, rowCodes: layout.rowCodes, colCodes: layout.colCodes } : {},
      state: cleanState,
    };
  }

  // --- Group 7: Magic Square Grid (1 op: d2-magic-square) ---
  if (spec.opId === 'dcode-extras-2026-10/d2-magic-square') {
    if (!isPlainObject(stateOrRaw) || !exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'size', 'cells'])) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'Invalid d2-magic-square state schema');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== spec.opId || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.MAGIC_GRID) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'd2-magic-square state identity mismatch');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    const n = stateOrRaw.size;
    if (!Number.isInteger(n) || n < 3 || n > 15) {
      pushErr(errors, 'BG_SIZE', 'size', `Magic square order must be an integer in 3..15 (got ${n})`);
    }
    if (pOpts.n !== undefined && String(pOpts.n).trim() !== '') {
      const pn = parseIntStrict(pOpts.n);
      if (pn === null || pn !== n) pushErr(errors, 'BG_PARAMETER', 'n', `Parameter n="${pOpts.n}" conflicts with magic square order ${n}`);
    }
    let cells = null;
    if (errors.length === 0) {
      if (!isDenseArray(stateOrRaw.cells) || stateOrRaw.cells.length !== n || stateOrRaw.cells.some((r) => !isDenseArray(r) || r.length !== n)) {
        pushErr(errors, 'BG_SHAPE', 'cells', `Magic square must be an ${n}x${n} grid`);
      } else {
        const seen = new Set();
        const maxVal = n * n;
        cells = [];
        for (let r = 0; r < n; r++) {
          const row = [];
          for (let c = 0; c < n; c++) {
            const v = stateOrRaw.cells[r][c];
            if (v === null) {
              row.push(null);
            } else {
              if (!Number.isInteger(v) || v < 1 || v > maxVal) {
                pushErr(errors, 'BG_CELL', 'cells', `Magic square cell (${r + 1},${c + 1}) must be null or integer 1..${maxVal}`);
              } else if (seen.has(v)) {
                pushErr(errors, 'BG_DUPLICATE', 'cells', `Duplicate magic square value ${v} at (${r + 1},${c + 1})`);
              } else {
                seen.add(v);
              }
              row.push(v);
            }
          }
          cells.push(row);
        }
      }
    }
    const cleanState = errors.length === 0 ? {
      version: 1,
      kind: 'board-grid',
      opId: spec.opId,
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
      size: n,
      cells,
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics: Number.isInteger(n) ? { size: n, magicConstant: (n * (n * n + 1)) / 2 } : {},
      state: cleanState,
    };
  }

  // --- Group 8: Biology Life Grid / Sequence (1 op: d2-biology) ---
  if (spec.opId === 'dcode-extras-2026-10/d2-biology') {
    if (!isPlainObject(stateOrRaw) || !exactKeys(stateOrRaw, ['version', 'kind', 'opId', 'sharedPrimitive', 'mode', 'rows', 'cols', 'cells', 'steps', 'sequence'])) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'Invalid d2-biology state schema');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    if (stateOrRaw.version !== 1 || stateOrRaw.kind !== 'board-grid' || stateOrRaw.opId !== spec.opId || stateOrRaw.sharedPrimitive !== BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE) {
      pushErr(errors, 'BG_SCHEMA', 'state', 'd2-biology state identity mismatch');
      return { ok: false, valid: false, opId: spec.opId, sharedPrimitive: spec.sharedPrimitive, errors, warnings, diagnostics, state: null };
    }
    const mode = String(stateOrRaw.mode);
    if (!BIOLOGY_MODES.includes(mode)) pushErr(errors, 'BG_PARAMETER', 'mode', `Unsupported biology mode: "${mode}"`);
    if (pOpts.mode !== undefined && String(pOpts.mode).trim() !== '' && !BIOLOGY_MODES.includes(String(pOpts.mode))) {
      pushErr(errors, 'BG_PARAMETER', 'mode', `Unsupported biology parameter mode: "${pOpts.mode}"`);
    }
    const { rows, cols, steps } = stateOrRaw;
    if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 2 || rows > 40 || cols < 2 || cols > 40 || rows * cols > 1600) {
      pushErr(errors, 'BG_SIZE', 'cells', 'Biology Game of Life grid must be 2..40 by 2..40 (<= 1600 cells)');
    }
    if (!Number.isInteger(steps) || steps < 0 || steps > 1000) {
      pushErr(errors, 'BG_SIZE', 'steps', 'Biology Game of Life steps must be an integer in 0..1000');
    }
    let cells = null;
    if (Number.isInteger(rows) && Number.isInteger(cols)) {
      if (!isDenseArray(stateOrRaw.cells) || stateOrRaw.cells.length !== rows || stateOrRaw.cells.some((r) => !isDenseArray(r) || r.length !== cols)) {
        pushErr(errors, 'BG_SHAPE', 'cells', `Biology grid must contain ${rows}x${cols} cells`);
      } else {
        cells = [];
        for (let r = 0; r < rows; r++) {
          const row = [];
          for (let c = 0; c < cols; c++) {
            const v = stateOrRaw.cells[r][c];
            if (v !== 0 && v !== 1) pushErr(errors, 'BG_CELL', 'cells', `Life grid cell (${r + 1},${c + 1}) must be 0 or 1`);
            row.push(v);
          }
          cells.push(row);
        }
      }
    }
    if (typeof stateOrRaw.sequence !== 'string') {
      pushErr(errors, 'BG_PARAMETER', 'sequence', 'sequence must be a string');
    } else {
      const seq = stateOrRaw.sequence.trim().toUpperCase();
      const activeMode = (pOpts.mode && BIOLOGY_MODES.includes(String(pOpts.mode))) ? String(pOpts.mode) : mode;
      if (activeMode === 'codon' || activeMode === 'translate') {
        if (seq.length < 3) pushErr(errors, 'BG_SIZE', 'sequence', 'DNA/RNA sequence requires at least 3 bases');
        else if (!/^[ACGTU]+$/.test(seq)) pushErr(errors, 'BG_TOKEN', 'sequence', 'DNA/RNA sequence may only contain A, C, G, T, U');
      } else if (activeMode === 'reverse') {
        if (seq.length < 1) pushErr(errors, 'BG_EMPTY', 'sequence', 'Amino acid sequence cannot be empty');
        else if ([...seq].some((ch) => !BIOLOGY_AMINO_SET.has(ch))) {
          pushErr(errors, 'BG_TOKEN', 'sequence', 'Amino acid sequence contains invalid symbol');
        }
      }
    }

    const cleanState = errors.length === 0 ? {
      version: 1,
      kind: 'board-grid',
      opId: spec.opId,
      sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
      mode,
      rows,
      cols,
      cells,
      steps,
      sequence: stateOrRaw.sequence.trim().toUpperCase(),
    } : null;

    return {
      ok: errors.length === 0,
      valid: errors.length === 0,
      opId: spec.opId,
      sharedPrimitive: spec.sharedPrimitive,
      errors,
      warnings,
      diagnostics: { mode, rows, cols, steps },
      state: cleanState,
    };
  }

  fail('BG_UNKNOWN', `Unhandled board-grid op: ${spec.opId}`);
}

export function assertValidBoardGrid(opId, stateOrRaw, options = {}) {
  const report = validate(opId, stateOrRaw, options);
  if (!report.ok) {
    const first = report.errors[0] || { code: 'BG_SCHEMA', message: `Invalid board-grid state for ${opId}` };
    fail(first.code, first.message, { errors: report.errors, opId: report.opId });
  }
  return report.state;
}

// ============================================================================
// Bidirectional parse() and serialize()
// ============================================================================

export function parse(opId, raw, options = {}) {
  const spec = resolveSpec(opId);
  const opts = assertOptionalRecord(options, 'options');
  const pOpts = isPlainObject(opts.params) ? opts.params : opts;

  // --- Param-bound cipher grids (20 ops: 17 keyed-square + turningGrille + d1-swagman + hill) ---
  if (spec.bindingTarget === 'params') {
    if (typeof raw === 'string') {
      const source = normalizeDoc(raw, `${spec.opId} configuration`);
      if (source.startsWith('{')) {
        let parsedJson;
        try {
          parsedJson = JSON.parse(source);
        } catch {
          fail('BG_PARSE', `Serialized ${spec.opId} configuration must be valid JSON`);
        }
        assertSafeDeep(parsedJson, 'json');
        return assertValidBoardGrid(spec.opId, parsedJson, opts);
      }
      // Support raw grid text convenience for direct-grid cipher ops & Hill numeric/letter matrix!
      if (spec.opId === 'hill') {
        const alphabet = typeof pOpts.alphabet === 'string' ? pOpts.alphabet : '';
        const padding = typeof pOpts.padding === 'string' ? pOpts.padding : 'x';
        return assertValidBoardGrid('hill', { key: source, alphabet, padding }, opts);
      }
      if (spec.opId === 'polybius') {
        return assertValidBoardGrid('polybius', { table: source.replace(/\s+/g, '') }, opts);
      }
      if (spec.opId === 'dcode-extras-2026-10/d1-grandpre') {
        return assertValidBoardGrid(spec.opId, { grid: source.replace(/\s+/g, '') }, opts);
      }
      if (spec.opId === 'dcode-extras-2026-10/d1-swagman') {
        return assertValidBoardGrid(spec.opId, { grid: source, pad: pOpts.pad ?? '', strip: pOpts.strip ?? true }, opts);
      }
      if (spec.opId === 'turningGrille') {
        const lines = source.split('\n').map((l) => l.trim()).filter(Boolean);
        const inferredN = parseIntStrict(pOpts.n) ?? lines.length;
        return assertValidBoardGrid('turningGrille', { n: inferredN, grille: source, dir: pOpts.dir ?? 'cw', padChar: pOpts.padChar ?? 'X' }, opts);
      }
      fail('BG_PARSE', `Serialized ${spec.opId} configuration string must be a valid JSON object`);
    }
    if (raw === undefined) {
      return defaultBoardGridState(spec.opId, opts);
    }
    return assertValidBoardGrid(spec.opId, raw, opts);
  }

  // --- Matrix Grid data ops (6 ops: d2-matrix, d2-eigen, e2-cmatconj, e2-hermite, e2-schur, e2-trigonal) ---
  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
    if (isPlainObject(raw) && own(raw, 'matrixA')) {
      return assertValidBoardGrid(spec.opId, raw, opts);
    }
    const matA = parseNumericMatrixText(spec.gridDimensions, spec.cellConstraints.cellType, raw, 'matrixA');
    if (spec.gridDimensions.supportsSecondGrid) {
      const m2Src = String(pOpts.m2 ?? '');
      const matB = m2Src.trim() ? parseNumericMatrixText(spec.gridDimensions, spec.cellConstraints.cellType, m2Src, 'matrixB') : null;
      return assertValidBoardGrid(spec.opId, {
        version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
        matrixA: matA, matrixB: matB,
      }, opts);
    }
    return assertValidBoardGrid(spec.opId, {
      version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: matA,
    }, opts);
  }

  // --- K-Map / Boolean Truth Grid (d2-boolean) ---
  if (spec.opId === 'dcode-extras-2026-10/d2-boolean') {
    if (isPlainObject(raw) && own(raw, 'cells')) {
      return assertValidBoardGrid(spec.opId, raw, opts);
    }
    const source = normalizeDoc(raw, 'Boolean expression or K-Map');
    const assignMap = parseAssignmentString(pOpts.assign ?? '');
    const km = source.match(/^KMAP\s+([A-Z](?:\s*,\s*[A-Z]){1,3})\s*:\s*(.+)$/is);
    if (km) {
      const vars = km[1].toUpperCase().split(',').map((v) => v.trim());
      const layout = kmapLayout(vars.length, vars);
      const rowTokens = km[2].split(/\n|\//).map((r) => r.trim()).filter(Boolean);
      if (rowTokens.length !== layout.rows) {
        fail('BG_SHAPE', `K-Map for ${vars.length} variables requires ${layout.rows} rows`);
      }
      const cells = rowTokens.map((row) => {
        const vals = row.split(/[\s,]+/).filter(Boolean).map((v) => v.toUpperCase());
        if (vals.length !== layout.cols) fail('BG_SHAPE', `Each K-Map row requires ${layout.cols} cells`);
        return vals;
      });
      const assignment = Object.fromEntries(vars.map((v) => [v, assignMap[v] ?? 0]));
      return assertValidBoardGrid(spec.opId, {
        version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.KMAP_TRUTH,
        vars, cells, assignment,
      }, opts);
    }
    const parsed = parseSimpleBoolExpr(source);
    if (parsed.vars.length < 2 || parsed.vars.length > 4) {
      fail('BG_SIZE', `Karnaugh map requires 2..4 Boolean variables (found ${parsed.vars.length})`);
    }
    const layout = kmapLayout(parsed.vars.length, parsed.vars);
    const cells = Array.from({ length: layout.rows }, () => Array(layout.cols).fill('0'));
    const total = 1 << layout.varCount;
    for (let m = 0; m < total; m++) {
      const env = {};
      for (let i = 0; i < layout.varCount; i++) env[layout.vars[i]] = (m >> (layout.varCount - 1 - i)) & 1;
      const [r, c] = layout.coordsOf(m);
      cells[r][c] = parsed.evalWith(env) ? '1' : '0';
    }
    const assignment = Object.fromEntries(layout.vars.map((v) => [v, assignMap[v] ?? 0]));
    return assertValidBoardGrid(spec.opId, {
      version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.KMAP_TRUTH,
      vars: [...layout.vars], cells, assignment,
    }, opts);
  }

  // --- Magic Square (d2-magic-square) ---
  if (spec.opId === 'dcode-extras-2026-10/d2-magic-square') {
    if (isPlainObject(raw) && own(raw, 'cells')) {
      return assertValidBoardGrid(spec.opId, raw, opts);
    }
    const source = normalizeDoc(raw, 'Magic square');
    if (/^\d+$/.test(source)) {
      const n = Number(source);
      const cells = generateCanonicalMagicSquare(n);
      return assertValidBoardGrid(spec.opId, {
        version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
        size: n, cells,
      }, opts);
    }
    const lines = source.split('\n').map((l) => l.trim()).filter(Boolean);
    const n = lines.length;
    if (n < 3 || n > 15) fail('BG_SIZE', `Magic square order must be 3..15 (got ${n})`);
    const cells = lines.map((line, r) => {
      const toks = line.split(/[\s,;]+/).filter(Boolean);
      if (toks.length !== n) fail('BG_SHAPE', `Magic square row ${r + 1} must have ${n} entries`);
      return toks.map((tok) => {
        if (tok === '.' || tok === '?' || tok === '_' || tok === '0') return null;
        if (!/^\d+$/.test(tok)) fail('BG_CELL', `Invalid magic square cell "${tok}"`);
        return Number(tok);
      });
    });
    return assertValidBoardGrid(spec.opId, {
      version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
      size: n, cells,
    }, opts);
  }

  // --- Biology Life Grid / Sequence (d2-biology) ---
  if (spec.opId === 'dcode-extras-2026-10/d2-biology') {
    if (isPlainObject(raw) && own(raw, 'cells')) {
      return assertValidBoardGrid(spec.opId, raw, opts);
    }
    const source = normalizeDoc(raw, 'Biology input');
    const explicitMode = typeof pOpts.mode === 'string' && pOpts.mode.trim() ? pOpts.mode.trim() : '';
    if (explicitMode && !BIOLOGY_MODES.includes(explicitMode)) {
      fail('BG_PARAMETER', `Unsupported biology mode "${explicitMode}"`);
    }
    const lines = source.split('\n').map((l) => l.trim()).filter(Boolean);
    const looksLikeLifeGrid = lines.length >= 2 && lines.every((l) => /^[.#01Oo]+$/.test(l));
    const mode = explicitMode || (looksLikeLifeGrid ? 'life' : 'codon');
    const steps = pOpts.steps !== undefined && String(pOpts.steps).trim() !== '' ? parseIntStrict(pOpts.steps) : 1;
    if (steps === null || steps < 0 || steps > 1000) fail('BG_SIZE', 'Biology steps must be an integer in 0..1000');

    const defaultGlider = [
      [0, 0, 0, 0, 0],
      [0, 0, 1, 0, 0],
      [0, 0, 0, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 0, 0, 0],
    ];

    if (mode === 'life') {
      if (lines.length < 2) fail('BG_SIZE', 'Life grid requires at least 2 rows');
      const cols = lines[0].length;
      if (lines.some((l) => l.length !== cols)) fail('BG_SHAPE', 'Life grid rows must have equal length');
      const cells = lines.map((l, r) => [...l].map((ch, c) => {
        if (ch === '#' || ch === '1' || ch === 'O' || ch === 'o') return 1;
        if (ch === '.' || ch === '0') return 0;
        fail('BG_CELL', `Invalid Life grid symbol "${ch}" at (${r + 1},${c + 1})`);
      }));
      return assertValidBoardGrid(spec.opId, {
        version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
        mode: 'life', rows: cells.length, cols, cells, steps, sequence: 'AUGGCCUUU',
      }, opts);
    }

    const seq = source.replace(/\s+/g, '').toUpperCase();
    return assertValidBoardGrid(spec.opId, {
      version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
      mode, rows: 5, cols: 5, cells: defaultGlider, steps, sequence: seq,
    }, opts);
  }

  fail('BG_UNKNOWN', `Unhandled board-grid parse for ${spec.opId}`);
}

export function serialize(opId, state, options = {}) {
  const spec = resolveSpec(opId);
  const opts = assertOptionalRecord(options, 'options');
  const clean = assertValidBoardGrid(spec.opId, state, opts);

  if (spec.bindingTarget === 'params') {
    const outParams = {};
    for (const k of spec.paramKeys) outParams[k] = clean.params[k];
    if (opts.format === 'json') return JSON.stringify(outParams);
    if (opts.format === 'grid') {
      if (spec.opId === 'hill') {
        return clean.matrix.map((row) => row.join(' ')).join('\n');
      }
      if (spec.opId === 'turningGrille') {
        return serializeBoolMask(clean.matrix);
      }
      if (spec.opId === 'dcode-extras-2026-10/d1-swagman') {
        return clean.matrix.map((row) => row.join('')).join('\n');
      }
      if (clean.grids && clean.grids[0]) {
        return clean.grids[0].cells.map((row) => row.map((c) => (c == null ? '.' : c)).join('')).join('\n');
      }
    }
    return outParams;
  }

  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
    return serializeNumericMatrixRows(clean.matrixA);
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-boolean') {
    return kmapToBooleanExpr(clean, { minimized: opts.minimized === true });
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-magic-square') {
    return clean.cells.map((row) => row.map((v) => (v === null ? '.' : String(v))).join(' ')).join('\n');
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-biology') {
    const activeMode = (opts.params?.mode && BIOLOGY_MODES.includes(opts.params.mode))
      ? opts.params.mode
      : (opts.mode && BIOLOGY_MODES.includes(opts.mode)) ? opts.mode : clean.mode;
    if (activeMode === 'life') {
      return clean.cells.map((row) => row.map((v) => (v ? '#' : '.')).join('')).join('\n');
    }
    return clean.sequence;
  }

  fail('BG_UNKNOWN', `Unhandled board-grid serialize for ${spec.opId}`);
}

// ============================================================================
// Pure Immutable Editing Helpers (zero DOM)
// ============================================================================

export function setBoardGridCell(state, row, col, value, options = {}) {
  assertSafeDeep(state, 'state');
  const opts = assertOptionalRecord(options, 'options');
  if (!isPlainObject(state) || typeof state.opId !== 'string' || !hasBoardGridAdapter(state.opId)) {
    fail('BG_SCHEMA', 'Invalid board-grid state');
  }
  const spec = BOARD_GRID_ADAPTER_SPECS[state.opId];
  const clean = assertValidBoardGrid(spec.opId, state, opts);

  if (spec.opId === 'hill') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.size || col >= clean.size) {
      fail('BG_POSITION', `Hill cell (${row},${col}) out of bounds for ${clean.size}x${clean.size} matrix`);
    }
    const next = structuredClone(clean);
    const v = parseIntStrict(value);
    if (v === null || v < 0 || v >= next.modulus) {
      fail('BG_CELL', `Hill cell value must be an integer in 0..${next.modulus - 1}`);
    }
    next.matrix[row][col] = v;
    next.params.key = hillMatrixToKey(next.matrix, { alphabet: next.alphabet, keyFormat: next.keyFormat });
    return assertValidBoardGrid('hill', next, opts);
  }

  if (spec.opId === 'turningGrille') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.n || col >= clean.n) {
      fail('BG_POSITION', `Turning grille cell (${row},${col}) out of bounds for ${clean.n}x${clean.n} stencil`);
    }
    const next = structuredClone(clean);
    next.matrix[row][col] = value === undefined ? !next.matrix[row][col] : Boolean(value);
    next.stencilMode = 'matrix';
    next.seed = null;
    next.params.grille = serializeBoolMask(next.matrix);
    return opts.allowInvalid ? next : assertValidBoardGrid('turningGrille', next, opts);
  }

  if (spec.opId === 'dcode-extras-2026-10/d1-swagman') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.size || col >= clean.size) {
      fail('BG_POSITION', `Swagman cell (${row},${col}) out of bounds for ${clean.size}x${clean.size}`);
    }
    const next = structuredClone(clean);
    next.matrix[row][col] = value;
    next.params.grid = next.matrix.flat().join('');
    return opts.allowInvalid ? next : assertValidBoardGrid(spec.opId, next, opts);
  }

  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
    const slot = opts.matrix === 'B' ? 'matrixB' : 'matrixA';
    const target = clean[slot];
    if (!target) fail('BG_EMPTY', `${slot} is not initialized`);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= target.length || col >= target[0].length) {
      fail('BG_POSITION', `Matrix cell (${row},${col}) out of bounds`);
    }
    const next = structuredClone(clean);
    next[slot][row][col] = validateCellByType(spec.cellConstraints.cellType, value, `${slot}[${row + 1},${col + 1}]`);
    return assertValidBoardGrid(spec.opId, next, opts);
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-boolean') {
    const layout = kmapLayout(clean.vars.length, clean.vars);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= layout.rows || col >= layout.cols) {
      fail('BG_POSITION', `K-Map cell (${row},${col}) out of bounds`);
    }
    const next = structuredClone(clean);
    next.cells[row][col] = String(value).toUpperCase();
    return assertValidBoardGrid(spec.opId, next, opts);
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-magic-square') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.size || col >= clean.size) {
      fail('BG_POSITION', `Magic square cell (${row},${col}) out of bounds`);
    }
    const next = structuredClone(clean);
    next.cells[row][col] = value;
    return assertValidBoardGrid(spec.opId, next, opts);
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-biology') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.rows || col >= clean.cols) {
      fail('BG_POSITION', `Life grid cell (${row},${col}) out of bounds`);
    }
    const next = structuredClone(clean);
    next.cells[row][col] = value === undefined ? (next.cells[row][col] ? 0 : 1) : value;
    return assertValidBoardGrid(spec.opId, next, opts);
  }

  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.KEYED_SQUARE) {
    const gIdx = opts.gridIndex ?? (spec.opId === 'foursquare' ? 1 : 0);
    if (!Number.isInteger(gIdx) || gIdx < 0 || gIdx >= clean.grids.length) {
      fail('BG_POSITION', `gridIndex ${gIdx} out of bounds`);
    }
    const g = clean.grids[gIdx];
    if (!g.editable) fail('BG_PARAMETER', `Grid ${gIdx} for ${spec.opId} is derived from parameters and not directly cell-editable`);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= g.rows || col >= g.cols) {
      fail('BG_POSITION', `Square cell (${row},${col}) out of bounds for ${g.rows}x${g.cols}`);
    }
    const next = structuredClone(clean);
    next.grids[gIdx].cells[row][col] = String(value).toUpperCase();
    const flat = next.grids[gIdx].cells.flat().join('');
    if (spec.opId === 'polybius' || spec.opId === 'adfgx' || spec.opId === 'adfgvx') next.params.table = flat;
    else if (spec.opId === 'bifid') next.params.key = flat;
    else if (spec.opId === 'trifid') next.params.key = next.grids.map((layer) => layer.cells.flat().join('')).join('');
    else if (spec.opId === 'collon' || spec.opId === 'phillips' || spec.opId === 'dcode-extras-2026-10/d1-grandpre') next.params.grid = flat;
    else if (spec.opId === 'foursquare') {
      if (gIdx === 1) next.params.key1 = flat;
      else if (gIdx === 2) next.params.key2 = flat;
    }
    if (spec.opId === 'phillips' || spec.opId === 'collon') {
      return assertValidBoardGrid(spec.opId, next.params, opts);
    }
    return assertValidBoardGrid(spec.opId, next, opts);
  }

  fail('BG_TOOL', `setBoardGridCell unsupported for ${spec.opId}`);
}

export function resizeBoardGrid(state, rows, cols, options = {}) {
  assertSafeDeep(state, 'state');
  const opts = assertOptionalRecord(options, 'options');
  if (!isPlainObject(state) || typeof state.opId !== 'string' || !hasBoardGridAdapter(state.opId)) {
    fail('BG_SCHEMA', 'Invalid board-grid state');
  }
  const spec = BOARD_GRID_ADAPTER_SPECS[state.opId];
  const dims = spec.gridDimensions;
  if (dims.fixed) fail('BG_SIZE', `${spec.opId} has fixed dimensions and cannot be resized`);
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) fail('BG_SIZE', 'rows and cols must be integers');
  if (rows < dims.minRows || rows > dims.maxRows || cols < dims.minCols || cols > dims.maxCols) {
    fail('BG_SIZE', `Dimensions (${rows}x${cols}) out of allowed range ${dims.minRows}..${dims.maxRows} x ${dims.minCols}..${dims.maxCols}`);
  }
  if (dims.squareOnly && rows !== cols) {
    fail('BG_SHAPE', `${spec.opId} requires square dimensions`);
  }

  const clean = assertValidBoardGrid(spec.opId, state, opts);

  if (spec.opId === 'hill') {
    // Resize to N×N identity matrix (always invertible mod m for any m >= 2).
    const mat = Array.from({ length: rows }, (_, r) => Array.from({ length: rows }, (_, c) => (r === c ? 1 : 0)));
    const next = {
      ...structuredClone(clean),
      size: rows,
      matrix: mat,
      params: {
        key: hillMatrixToKey(mat, { alphabet: clean.alphabet, keyFormat: clean.keyFormat }),
        alphabet: clean.alphabet,
        padding: clean.padding,
      },
    };
    return assertValidBoardGrid('hill', next, opts);
  }

  if (spec.opId === 'turningGrille') {
    return assertValidBoardGrid('turningGrille', { n: rows, grille: '', dir: clean.dir, padChar: clean.padChar });
  }

  if (spec.opId === 'dcode-extras-2026-10/d1-swagman') {
    const cyclic = Array.from({ length: rows }, (_, r) => Array.from({ length: rows }, (_, c) => ((r + c) % rows) + 1));
    return assertValidBoardGrid(spec.opId, { grid: cyclic.flat().join(''), pad: clean.pad, strip: clean.strip });
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-magic-square') {
    return assertValidBoardGrid(spec.opId, {
      version: 1, kind: 'board-grid', opId: spec.opId, sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
      size: rows, cells: generateCanonicalMagicSquare(rows),
    });
  }

  if (spec.opId === 'dcode-extras-2026-10/d2-biology') {
    if (rows * cols > dims.maxCells) fail('BG_SIZE', `Life grid exceeds ${dims.maxCells} cells`);
    const cells = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => (clean.cells[r]?.[c] ?? 0))
    );
    return assertValidBoardGrid(spec.opId, { ...structuredClone(clean), rows, cols, cells });
  }

  if (spec.sharedPrimitive === BOARD_GRID_PRIMITIVES.MATRIX_GRID) {
    const fill = opts.fill !== undefined ? validateCellByType(spec.cellConstraints.cellType, opts.fill, 'fill') : '0';
    const slot = opts.matrix === 'B' ? 'matrixB' : 'matrixA';
    const prev = clean[slot] || [];
    const resized = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => (prev[r]?.[c] !== undefined ? prev[r][c] : fill))
    );
    const next = structuredClone(clean);
    next[slot] = resized;
    return assertValidBoardGrid(spec.opId, next, opts);
  }

  fail('BG_SIZE', `Resize not supported for ${spec.opId}`);
}

// ============================================================================
// Presets (Default + Alternate States for ALL 29 Ops)
// ============================================================================

const makeLifeGlider = () => [
  [0, 0, 0, 0, 0],
  [0, 0, 1, 0, 0],
  [0, 0, 0, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0],
];

export const BOARD_GRID_PRESETS = Object.freeze({
  adfgvx: Object.freeze([
    () => parse('adfgvx', { table: TABLE_ADFGVX, key: 'BATTLE' }),
    () => parse('adfgvx', { table: 'PH0QG64MEA1YL2NOFDXKR3CVS5ZW7BJ9UTI8', key: 'CARGO' }),
  ]),
  adfgx: Object.freeze([
    () => parse('adfgx', { table: AZ_NO_J, key: 'BATTLE' }),
    () => parse('adfgx', { table: 'BTALPDHOZKQFVSNGICUXMREWY', key: 'CARGO' }),
  ]),
  bazeries: Object.freeze([
    () => parse('bazeries', { key: '81257' }),
    () => parse('bazeries', { key: '3752' }),
  ]),
  bifid: Object.freeze([
    () => parse('bifid', { key: 'BGWKZQPNDSIOAXEFCLUMTHYVR', period: 5 }),
    () => parse('bifid', { key: AZ_NO_J, period: 3 }),
  ]),
  collon: Object.freeze([
    () => parse('collon', { grid: AZ_NO_J, series: 2 }),
    () => parse('collon', { grid: 'KEYWORD', series: 3 }),
  ]),
  'dcode-extras-2026-10/d1-grandpre': Object.freeze([
    () => parse('dcode-extras-2026-10/d1-grandpre', { grid: '' }),
    () => parse('dcode-extras-2026-10/d1-grandpre', { grid: GRANDPRE_DEFAULT }),
  ]),
  'dcode-extras-2026-10/d1-playfair': Object.freeze([
    () => parse('dcode-extras-2026-10/d1-playfair', { key: '', cleanup: true }),
    () => parse('dcode-extras-2026-10/d1-playfair', { key: 'SECRETKEY', cleanup: true }),
  ]),
  'dcode-extras-2026-10/d1-swagman': Object.freeze([
    () => parse('dcode-extras-2026-10/d1-swagman', { grid: '', pad: '', strip: true }),
    () => parse('dcode-extras-2026-10/d1-swagman', { grid: '123231312', pad: 'Z', strip: true }),
  ]),
  'dcode-extras-2026-10/d2-biology': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-biology',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
      mode: 'life', rows: 5, cols: 5, cells: makeLifeGlider(), steps: 1, sequence: 'AUGGCCUUU',
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-biology',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
      mode: 'codon', rows: 5, cols: 5, cells: makeLifeGlider(), steps: 1, sequence: 'AUGGCCUUU',
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-biology',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.LIFE_GRID_OR_SEQUENCE,
      mode: 'reverse', rows: 5, cols: 5, cells: makeLifeGlider(), steps: 1, sequence: 'MAF',
    }),
  ]),
  'dcode-extras-2026-10/d2-boolean': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-boolean',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.KMAP_TRUTH,
      vars: ['A', 'B', 'C'],
      cells: [['0', '1', '1', '0'], ['0', '1', '1', '1']],
      assignment: { A: 1, B: 0, C: 1 },
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-boolean',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.KMAP_TRUTH,
      vars: ['A', 'B', 'C', 'D'],
      cells: [
        ['1', '1', '0', '0'],
        ['1', 'X', '0', '0'],
        ['0', '0', '1', '1'],
        ['0', '0', 'X', '1'],
      ],
      assignment: { A: 0, B: 0, C: 0, D: 0 },
    }),
  ]),
  'dcode-extras-2026-10/d2-eigen': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-eigen',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['2', '1'], ['1', '2']],
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-eigen',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['4', '0', '0'], ['0', '2', '1'], ['0', '1', '2']],
    }),
  ]),
  'dcode-extras-2026-10/d2-magic-square': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-magic-square',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
      size: 3, cells: generateCanonicalMagicSquare(3),
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-magic-square',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
      size: 4, cells: generateCanonicalMagicSquare(4),
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-magic-square',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MAGIC_GRID,
      size: 5, cells: generateCanonicalMagicSquare(5),
    }),
  ]),
  'dcode-extras-2026-10/d2-matrix': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-matrix',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['1', '2'], ['3', '4']],
      matrixB: [['0', '1'], ['1', '0']],
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/d2-matrix',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['1/2', '1'], ['1', '3']],
      matrixB: [['2', '0'], ['0', '2']],
    }),
  ]),
  'dcode-extras-2026-10/e2-cmatconj': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-cmatconj',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['1+2i', '3'], ['4-i', '-5i']],
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-cmatconj',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['i', '1-i'], ['2+3i', '0']],
    }),
  ]),
  'dcode-extras-2026-10/e2-hermite': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-hermite',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['2', '4', '4'], ['-6', '6', '12'], ['10', '-4', '-16']],
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-hermite',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['6', '9'], ['4', '6']],
    }),
  ]),
  'dcode-extras-2026-10/e2-schur': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-schur',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['3', '1'], ['1', '3']],
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-schur',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['0', '-1'], ['1', '0']],
    }),
  ]),
  'dcode-extras-2026-10/e2-trigonal': Object.freeze([
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-trigonal',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['0', '-1'], ['1', '0']],
    }),
    () => ({
      version: 1, kind: 'board-grid', opId: 'dcode-extras-2026-10/e2-trigonal',
      sharedPrimitive: BOARD_GRID_PRIMITIVES.MATRIX_GRID,
      matrixA: [['2', '1'], ['0', '3']],
    }),
  ]),
  'dcode-extras-2026-10/e4-digrafid': Object.freeze([
    () => parse('dcode-extras-2026-10/e4-digrafid', { text: '', grid1Key: '', grid2Key: '' }),
    () => parse('dcode-extras-2026-10/e4-digrafid', { text: '', grid1Key: 'KEYWORD', grid2Key: 'CIPHER' }),
  ]),
  foursquare: Object.freeze([
    () => parse('foursquare', { key1: FOURSQUARE_DEF_KEY1, key2: FOURSQUARE_DEF_KEY2 }),
    () => parse('foursquare', { key1: 'EXAMPLBCDFGHIKNOQRSTUVWYZ', key2: 'KEYWORDABCFGHILMNPQSTUVXZ' }),
  ]),
  hill: Object.freeze([
    () => parse('hill', { key: HILL_DEFAULT_KEY, alphabet: '', padding: 'x' }),
    () => parse('hill', { key: '3 3\n2 5', alphabet: '', padding: 'x' }),
    () => parse('hill', { key: 'bcdf', alphabet: 'abcdefghijklmnopqrstuvwxyz ,.', padding: 'repeat' }),
  ]),
  monomeBinome: Object.freeze([
    () => parse('monomeBinome', { keyword: '', rowkeys: '3,7', grid: '3x10' }),
    () => parse('monomeBinome', { keyword: 'SECRET', rowkeys: '2,8', grid: '3x8' }),
  ]),
  nihilistCipher: Object.freeze([
    () => parse('nihilistCipher', { keyword: 'ZEBRAS', key: 'RUSSIAN' }),
    () => parse('nihilistCipher', { keyword: 'CRYPTO', key: 'MATRIX' }),
  ]),
  phillips: Object.freeze([
    () => parse('phillips', { grid: PHILLIPS_DEFAULT_GRID, period: 5, rowShift: 1, colShift: 1 }),
    () => parse('phillips', { grid: 'KEYWORD', period: 4, rowShift: 2, colShift: -1 }),
  ]),
  polybius: Object.freeze([
    () => parse('polybius', { table: AZ_NO_J }),
    () => parse('polybius', { table: 'ZEBRACDFGHIKLMNOPQSTUVWXY' }),
  ]),
  tapCode: Object.freeze([
    () => parse('tapCode', { merge: 'ij', compat: false }),
    () => parse('tapCode', { merge: 'kc', compat: true }),
  ]),
  threeSquare: Object.freeze([
    () => parse('threeSquare', { key1: 'ONE', key2: 'TWO', key3: 'THREE', alphabet: 'noz', pick: 'rotate' }),
    () => parse('threeSquare', { key1: 'ALPHA', key2: 'BETA', key3: 'GAMMA', alphabet: 'ij', pick: 'top' }),
  ]),
  trifid: Object.freeze([
    () => parse('trifid', { key: 'EPSDUCVWYM.ZLKXNBTFGORIJHAQ', period: 5 }),
    () => parse('trifid', { key: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.', period: 5 }),
  ]),
  turningGrille: Object.freeze([
    () => parse('turningGrille', { n: 6, grille: '', dir: 'cw', padChar: 'X' }),
    () => parse('turningGrille', { n: 4, grille: 'seed:42', dir: 'ccw', padChar: 'Z' }),
    () => parse('turningGrille', { n: 4, grille: '#...\n...#\n..##\n....', dir: 'cw', padChar: 'X' }),
  ]),
  twosquare: Object.freeze([
    () => parse('twosquare', { key1: 'EXAMPLE', key2: 'KEYWORD', orientation: 'vertical', alphabet: 'ij' }),
    () => parse('twosquare', { key1: 'EXAMPLE', key2: 'KEYWORD', orientation: 'horizontal', alphabet: 'noq' }),
  ]),
});

export function defaultBoardGridState(opId, options = {}) {
  const spec = resolveSpec(opId);
  const opts = assertOptionalRecord(options, 'options');
  const p = isPlainObject(opts.params) ? opts.params : opts;
  if (spec.opId === 'dcode-extras-2026-10/d2-biology' && typeof p.mode === 'string' && BIOLOGY_MODES.includes(p.mode)) {
    const base = BOARD_GRID_PRESETS[spec.opId][0]();
    base.mode = p.mode;
    if (p.mode === 'reverse') base.sequence = 'MAF';
    return assertValidBoardGrid(spec.opId, base, opts);
  }
  return assertValidBoardGrid(spec.opId, BOARD_GRID_PRESETS[spec.opId][0](), opts);
}

export function exampleBoardGridState(opId, variant = 0) {
  const spec = resolveSpec(opId);
  const list = BOARD_GRID_PRESETS[spec.opId];
  const idx = Number.isInteger(variant) && variant >= 0 && variant < list.length ? variant : 0;
  return list[idx]();
}

// ============================================================================
// Unified Live Invocation Builder (100% compatible with inputContract.js)
// ============================================================================

export function buildBoardGridInvocation(op, state, options = {}) {
  if (!op || typeof op !== 'object' || typeof op.id !== 'string' || !hasBoardGridAdapter(op.id)) {
    fail('BG_SCHEMA', 'Valid registered board-grid operation descriptor required');
  }
  const opts = assertOptionalRecord(options, 'options');
  const spec = BOARD_GRID_ADAPTER_SPECS[op.id];
  const explicitParams = isPlainObject(opts.params) ? opts.params : {};

  const mergedParams = {};
  for (const p of op.params || []) {
    if (p && typeof p.key === 'string' && !RESERVED_KEYS.has(p.key) && p.default !== undefined) {
      mergedParams[p.key] = structuredClone(p.default);
    }
  }
  for (const [k, v] of Object.entries(explicitParams)) {
    if (!RESERVED_KEYS.has(k) && v !== undefined) mergedParams[k] = structuredClone(v);
  }

  const defaultDir = spec.directions[0];
  const direction = opts.direction ?? defaultDir;
  if (!spec.directions.includes(direction) || typeof op[direction] !== 'function') {
    fail('BG_PARAMETER', `Unsupported direction "${direction}" for ${op.id}`);
  }

  // Param-bound cipher ops (20 ops: 19 from squareCipher + hill)
  if (spec.bindingTarget === 'params') {
    const serializedParams = serialize(spec.opId, state);
    for (const k of spec.paramKeys) mergedParams[k] = serializedParams[k];
    const text = typeof opts.input === 'string' ? opts.input : '';
    const invocation = {
      schemaVersion: 1,
      opId: op.id,
      direction,
      inputKind: 'text',
      input: text,
      fields: {},
      params: structuredClone(mergedParams),
    };
    const call = {
      opId: op.id,
      direction,
      input: text,
      params: structuredClone(mergedParams),
    };
    return { text, params: structuredClone(mergedParams), fields: {}, invocation, call };
  }

  // Data-bound ops (9 ops: 6 matrix + d2-boolean + d2-magic-square + d2-biology)
  if (spec.opId === 'dcode-extras-2026-10/d2-magic-square' && isPlainObject(state) && Number.isInteger(state.size)) {
    mergedParams.n = String(state.size);
  } else if (spec.opId === 'dcode-extras-2026-10/d2-biology' && isPlainObject(state) && typeof state.mode === 'string') {
    if (!own(explicitParams, 'mode') || explicitParams.mode === undefined || explicitParams.mode === '') {
      mergedParams.mode = state.mode;
    }
  }

  const clean = assertValidBoardGrid(spec.opId, state, { params: mergedParams });
  const text = serialize(spec.opId, clean, { params: mergedParams });

  const fields = {};
  let primaryInput = text;
  const invocationParams = structuredClone(mergedParams);
  const callParams = structuredClone(mergedParams);

  if (spec.opId === 'dcode-extras-2026-10/d2-matrix') {
    const isBin = D2_MATRIX_BINARY.has(String(mergedParams.mode ?? 'det'));
    fields.m = text;
    if (isBin && clean.matrixB) fields.m2 = serializeNumericMatrixRows(clean.matrixB);
    primaryInput = '';
    invocationParams.m = '';
    invocationParams.m2 = '';
    callParams.m = fields.m;
    callParams.m2 = fields.m2 ?? '';
  } else if (spec.opId === 'dcode-extras-2026-10/d2-eigen') {
    invocationParams.m = text;
    callParams.m = text;
  } else if (spec.opId === 'dcode-extras-2026-10/d2-boolean') {
    const assign = formatAssignmentString(clean.vars, clean.assignment);
    invocationParams.expr = text;
    invocationParams.assign = assign;
    callParams.expr = text;
    callParams.assign = assign;
  } else if (spec.opId === 'dcode-extras-2026-10/d2-biology') {
    if (mergedParams.mode === 'life') {
      invocationParams.grid = text;
      invocationParams.steps = String(clean.steps);
      invocationParams.seq = '';
      callParams.grid = text;
      callParams.steps = String(clean.steps);
      callParams.seq = '';
    } else {
      invocationParams.seq = text;
      invocationParams.grid = '';
      callParams.seq = text;
      callParams.grid = '';
    }
  }

  const requestFields = Object.fromEntries(
    Object.entries(fields).map(([k, value]) => [k, { kind: 'text', value }])
  );
  const invocation = {
    schemaVersion: 1,
    opId: op.id,
    direction,
    inputKind: 'text',
    input: primaryInput,
    fields: requestFields,
    params: invocationParams,
  };
  const call = spec.usesSlots
    ? {
        opId: op.id,
        direction,
        input: '',
        params: { ...callParams, fields: structuredClone(requestFields) },
      }
    : {
        opId: op.id,
        direction,
        input: text,
        params: callParams,
      };
  return { text, params: callParams, fields, invocation, call };
}

// ============================================================================
// Per-Op Adapter Facade & Localized Error Formatter
// ============================================================================

const _adapterCache = {};
for (const opId of BOARD_GRID_OP_IDS) {
  const spec = BOARD_GRID_ADAPTER_SPECS[opId];
  _adapterCache[opId] = Object.freeze({
    ...spec,
    parse: (raw, options) => parse(opId, raw, options),
    serialize: (state, options) => serialize(opId, state, options),
    validate: (state, options) => validate(opId, state, options),
    assertValid: (state, options) => assertValidBoardGrid(opId, state, options),
    defaultState: (options) => defaultBoardGridState(opId, options),
    exampleState: (variant = 0) => exampleBoardGridState(opId, variant),
    buildInvocation: (op, state, options) => buildBoardGridInvocation(op, state, options),
  });
}

export const BOARD_GRID_ADAPTERS = Object.freeze(_adapterCache);

export function getBoardGridAdapter(opId) {
  if (!hasBoardGridAdapter(opId)) {
    fail('BG_UNKNOWN', `Unsupported board-grid adapter op: ${String(opId)}`);
  }
  return BOARD_GRID_ADAPTERS[opId];
}

export function boardGridError(error, locale = 'en') {
  if (locale !== 'zh') return error?.message || String(error);
  const map = {
    BG_UNKNOWN: '不支持该棋盘/矩阵/方阵适配器算子。',
    BG_SCHEMA: '棋盘/矩阵状态结构或声明格式无效，或包含非法保留键。',
    BG_KEY: '检测到禁止的保留键或原型污染尝试。',
    BG_PARSE: '序列化配置解析失败。',
    BG_EMPTY: '必填网格、密钥或矩阵数据为空。',
    BG_LIMIT: '输入文本或网格规模超出安全上限。',
    BG_SIZE: '网格行列数、阶数、变量数或密钥长度超出允许范围。',
    BG_SHAPE: '矩阵/方阵维度不匹配或不符合方阵/对齐要求。',
    BG_CELL: '单元格内容不符合字符集、数值域或格式约束。',
    BG_TOKEN: '输入文本包含非法记号或语法错误。',
    BG_DUPLICATE: '方阵、字母表、幻方或行键存在非法重复项。',
    BG_SINGULAR: 'Hill 密钥矩阵在当前模数下不可逆（行列式与模数不互质）。',
    BG_LATIN: 'Swagman 方阵违反拉丁方约束（行或列不是 1..N 排列）。',
    BG_GRILLE_CENTER: '奇数阶转动格栅中心格不可镂空。',
    BG_GRILLE_OVERLAP: '转动格栅在 90° 四次旋转中存在孔位重叠。',
    BG_GRILLE_COVERAGE: '转动格栅在 90° 四次旋转后未实现 100% 全覆盖。',
    BG_KMAP: '卡诺图变量名必须为 2..4 个互异大写字母。',
    BG_PARAMETER: '参数类型、取值范围或组合与算子合同冲突。',
    BG_POSITION: '目标单元格或子网格索引超出范围。',
    BG_CONFLICT: '网格单元与参数字段不一致。',
  };
  return map[error?.code] || error?.message || String(error);
}

// Explicit convenience aliases
export const parseBoardGrid = parse;
export const serializeBoardGrid = serialize;
export const validateBoardGrid = validate;
