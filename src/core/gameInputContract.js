// Game editor data adapts to the existing named-row invocation carrier.
// No DOM, registry, search, network, or solver dependency.
import { normalizeInput, legacyInvocation, inputError } from './inputContract.js';
import { parseLatinGrid, latinMode } from './latinSquare.js';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const fail = (code, message) => { throw inputError(code, message); };
const isRecord = o => !!o && typeof o === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(o));
const dense = a => Array.isArray(a) && Array.from({ length: a.length }, (_, i) => own(a, i)).every(Boolean);
const exactKeys = (o, keys) => isRecord(o) && Object.keys(o).every(k => keys.includes(k));

export function gameInputDeclaration(op) {
  const raw = op?.inputEditor;
  if (raw === undefined) return null;
  if (!exactKeys(raw, ['version', 'kind', 'game', 'sizes', 'defaultSize', 'rowFields', 'serialization', 'empty', 'boxes', 'sizeParameter', 'modeParameter'])) fail('GAME_SCHEMA', 'Invalid game editor declaration');
  if (raw.version !== 1 || raw.kind !== 'game-grid' || !['sudoku', 'lightsout', 'taquin', 'latin', 'takuzu'].includes(raw.game)) fail('GAME_SCHEMA', 'Unsupported game editor');
  if (!dense(raw.sizes) || !raw.sizes.length || new Set(raw.sizes).size !== raw.sizes.length || raw.sizes.some(n => !Number.isSafeInteger(n) || n < 2 || n > 12) || !raw.sizes.includes(raw.defaultSize)) fail('GAME_SIZE', 'Invalid declared board sizes');
  if (!dense(raw.rowFields) || raw.rowFields.length < Math.max(...raw.sizes) || new Set(raw.rowFields).size !== raw.rowFields.length || raw.rowFields.some(k => typeof k !== 'string' || !k)) fail('GAME_FIELDS', 'Invalid board row fields');
  if (!Array.isArray(op.fields) || op.fieldsMode === 'slots' || op.fieldsJoin !== '\n' || op.fields.length !== raw.rowFields.length || op.fields.some((f, i) => f.key !== raw.rowFields[i])) fail('GAME_FIELDS', 'Declared rows must match the existing row adapter');
  if (raw.game === 'taquin') {
    if (raw.serialization !== 'space-integers' || raw.empty !== 0 || raw.sizes.some(n => ![3, 4, 5].includes(n))) fail('GAME_SCHEMA', 'Unsupported sliding-puzzle contract');
  } else if (raw.game === 'lightsout') {
    if (raw.serialization !== 'binary-rows' || raw.empty !== 0 || raw.sizes.some(n => n > 10)) fail('GAME_SCHEMA', 'Unsupported Lights Out contract');
  } else if (raw.game === 'takuzu') {
    if (raw.serialization !== 'takuzu-symbols' || raw.empty !== null || raw.sizes.some(n => n > 10 || n % 2)) fail('GAME_SCHEMA', 'Unsupported Takuzu contract');
  } else if (raw.game === 'latin') {
    if (raw.serialization !== 'latin-integers' || raw.empty !== 0 || raw.modeParameter !== 'mode' || raw.sizes.some(n => n > 12)) fail('GAME_SCHEMA', 'Unsupported Latin-square contract');
  } else {
    if (raw.serialization !== 'sudoku-symbols' || raw.empty !== 0 || !isRecord(raw.boxes)) fail('GAME_SCHEMA', 'Unsupported Sudoku contract');
    for (const n of raw.sizes) { const box = raw.boxes[n]; if (!dense(box) || box.length !== 2 || box.some(v => !Number.isSafeInteger(v) || v < 1) || box[0] * box[1] !== n || n % box[0] || n % box[1]) fail('GAME_SCHEMA', 'Invalid Sudoku box geometry'); }
  }
  if (raw.sizeParameter !== undefined) {
    const p = op.params?.find(p => p.key === raw.sizeParameter);
    if (!p || p.sensitive || !['text', 'number', 'select'].includes(p.type)) fail('GAME_PARAMETER', 'Invalid public size parameter');
  }
  if (raw.modeParameter !== undefined) {
    const p = op.params?.find(p => p.key === raw.modeParameter);
    if (raw.game !== 'latin' || !p || p.type !== 'select' || p.sensitive || !['auto','solve','generate'].every(value => p.options?.some(option => (option.value ?? option) === value))) fail('GAME_PARAMETER', 'Invalid Latin-square mode parameter');
  }
  return structuredClone(raw);
}

export function gameBoard(spec, size = spec.defaultSize, { cleared = false } = {}) {
  if (!spec.sizes.includes(size)) fail('GAME_SIZE', 'Unsupported board size');
  return { version: 1, game: spec.game, size, order: 'row-major', cells: Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => spec.game === 'takuzu' ? null : spec.game === 'taquin' ? cleared ? null : (r * size + c + 1) % (size * size) : 0)) };
}

export function validateGameBoard(spec, board, { conflicts = true } = {}) {
  if (!exactKeys(board, ['version', 'game', 'size', 'order', 'cells']) || board.version !== 1 || board.game !== spec.game || board.order !== 'row-major' || !spec.sizes.includes(board.size)) fail('GAME_BOARD', 'Invalid board identity or size');
  const n = board.size;
  if (!dense(board.cells) || board.cells.length !== n || board.cells.some(row => !dense(row) || row.length !== n)) fail('GAME_SHAPE', 'Board must contain exactly N rows of N cells');
  const max = ['lightsout','takuzu'].includes(spec.game) ? 1 : spec.game === 'taquin' ? n * n - 1 : n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const value = board.cells[r][c];
    if (spec.game === 'takuzu' && value === null) continue;
    if (!Number.isInteger(value) || value < 0 || value > max) fail('GAME_CELL', `Cell ${r + 1},${c + 1} must be an integer in 0..${max}`);
  }
  if (spec.game === 'taquin' && new Set(board.cells.flat()).size !== n * n) fail('GAME_PERMUTATION', `Use every number 0..${max} exactly once`);
  if (conflicts && spec.game === 'takuzu') {
    const groups = [board.cells, Array.from({length:n},(_,c) => board.cells.map(row => row[c]))];
    for (const group of groups) {
      const completed = [];
      for (const values of group) {
        if (values.filter(v => v === 0).length > n/2 || values.filter(v => v === 1).length > n/2) fail('GAME_CONFLICT', 'Takuzu row or column contains too many equal digits');
        for (let i=0;i<n-2;i++) if (values[i] !== null && values[i] === values[i+1] && values[i] === values[i+2]) fail('GAME_CONFLICT', 'Takuzu cannot contain three equal adjacent digits');
        if (values.every(v => v !== null)) completed.push(values.join(''));
      }
      if (new Set(completed).size !== completed.length) fail('GAME_CONFLICT', 'Completed Takuzu rows and columns must be distinct');
    }
  }
  if (conflicts && spec.game === 'latin') {
    for (let i = 0; i < n; i++) for (const group of [board.cells[i], board.cells.map(row => row[i])]) { const values = group.filter(Boolean); if (new Set(values).size !== values.length) fail('GAME_CONFLICT', 'Duplicate Latin-square value in a row or column'); }
  }
  if (conflicts && spec.game === 'sudoku') {
    const [bh, bw] = spec.boxes[n], groups = [];
    for (let i = 0; i < n; i++) groups.push(board.cells[i], board.cells.map(row => row[i]));
    for (let r = 0; r < n; r += bh) for (let c = 0; c < n; c += bw) groups.push(board.cells.slice(r, r + bh).flatMap(row => row.slice(c, c + bw)));
    if (groups.some(values => { const filled = values.filter(Boolean); return new Set(filled).size !== filled.length; })) fail('GAME_CONFLICT', 'Duplicate Sudoku value in a row, column or box');
  }
  return board;
}

export function gameRowText(spec, board) {
  validateGameBoard(spec, board);
  if (spec.game === 'takuzu') return board.cells.map(row => row.map(value => value === null ? '.' : String(value)).join(''));
  return board.cells.map(row => ['space-integers', 'latin-integers'].includes(spec.serialization) ? row.join(' ') : row.map(v => spec.serialization === 'sudoku-symbols' ? v === 0 ? '.' : v < 10 ? String(v) : String.fromCharCode(55 + v) : String(v)).join(''));
}

export function parseGameText(spec, text, { size } = {}) {
  if (typeof text !== 'string' || !text.trim()) fail('GAME_EMPTY', 'Paste a complete board before importing');
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (source.length > 16384) fail('GAME_LIMIT', 'Board text exceeds 16 KiB');
  let rows;
  if (spec.game === 'takuzu') {
    if (!/^[01_.\s,;/]+$/.test(source)) fail('GAME_TOKEN', 'Takuzu uses only 0, 1 and unknown cells . or _');
    let lines = source.replace(/[;/]/g, '\n').split('\n').map(line => line.replace(/[\s,]/g, '')).filter(Boolean);
    if (lines.length === 1) { const n = size ?? Math.sqrt(lines[0].length); if (!spec.sizes.includes(n) || lines[0].length !== n*n) fail('GAME_SHAPE', 'Compact Takuzu needs exactly N squared symbols'); lines = Array.from({length:n},(_,r) => lines[0].slice(r*n,(r+1)*n)); }
    const n = lines.length; if (!spec.sizes.includes(n) || size !== undefined && size !== n || lines.some(line => line.length !== n)) fail('GAME_SIZE', 'Takuzu needs an even square size from 2 to 10');
    rows = lines.map(line => [...line].map(value => value === '.' || value === '_' ? null : Number(value)));
    return validateGameBoard(spec, { version: 1, game: spec.game, size: n, order: 'row-major', cells: rows });
  }
  if (spec.game === 'latin') {
    try { rows = parseLatinGrid(source); } catch (error) { fail(error.code?.replace('LATIN_', 'GAME_') || 'GAME_TOKEN', error.message); }
    if (size !== undefined && size !== rows.length) fail('GAME_SIZE', 'Text board size is not supported');
    return validateGameBoard(spec, { version: 1, game: spec.game, size: rows.length, order: 'row-major', cells: rows });
  }
  if (spec.game === 'taquin') {
    if (/[^\d\s,/_]/.test(source)) fail('GAME_TOKEN', 'Tiles must be decimal integers; use 0 or _ for the empty tile');
    let tokens = source.replaceAll('/', ' ').replaceAll('_', '0').split(/[\s,]+/).filter(Boolean);
    if (tokens.length === 1 && /^[0-8]{9}$/.test(tokens[0])) tokens = [...tokens[0]];
    const n = Math.sqrt(tokens.length);
    if (!Number.isInteger(n) || !spec.sizes.includes(n) || size !== undefined && size !== n) fail('GAME_SHAPE', 'Tile count does not match a supported square board');
    rows = Array.from({ length: n }, (_, r) => tokens.slice(r * n, (r + 1) * n).map(Number));
  } else {
    const pattern = spec.game === 'lightsout' ? /^[01\s,/]+$/ : /^[0-9A-Ca-c_.\s,/]+$/;
    if (!pattern.test(source)) fail('GAME_TOKEN', 'Board contains an unsupported symbol');
    let lines = source.replaceAll('/', '\n').split('\n').map(line => line.trim()).filter(Boolean);
    if (lines.length === 1) {
      const compact = lines[0].replace(/[\s,]/g, '');
      const n = size ?? Math.sqrt(compact.length);
      if (!Number.isInteger(n) || !spec.sizes.includes(n) || compact.length !== n * n) fail('GAME_SHAPE', 'Compact board must contain exactly N squared symbols');
      lines = Array.from({ length: n }, (_, r) => compact.slice(r * n, (r + 1) * n));
    }
    const n = lines.length;
    if (!spec.sizes.includes(n) || size !== undefined && size !== n) fail('GAME_SIZE', 'Text board size is not supported');
    rows = lines.map(line => {
      const separated = line.split(/[\s,]+/).filter(Boolean);
      const tokens = separated.length === n ? separated : [...line.replace(/[\s,]/g, '')];
      if (tokens.length !== n) fail('GAME_SHAPE', 'Each row must contain exactly N cells');
      return tokens.map(token => {
        if (/^[._]$/.test(token)) return 0;
        if (/^[A-C]$/i.test(token)) return token.toUpperCase().charCodeAt(0) - 55;
        if (!/^\d+$/.test(token)) fail('GAME_TOKEN', 'Unsupported cell token');
        return Number(token);
      });
    });
  }
  return validateGameBoard(spec, { version: 1, game: spec.game, size: rows.length, order: 'row-major', cells: rows });
}

export function gameInputInvocation(op, board, params = {}) {
  const spec = gameInputDeclaration(op);
  if (spec.game === 'latin' && latinMode(params) === 'generate') return gameRowsInvocation(op, [], params);
  const rows = gameRowText(spec, board);
  if (spec.sizeParameter && params[spec.sizeParameter] != null && String(params[spec.sizeParameter]).trim() !== '') {
    const value = Number(params[spec.sizeParameter]);
    if (value !== 0 && value !== board.size) fail('GAME_PARAMETER', 'Board size and size parameter disagree');
  }
  return gameRowsInvocation(op, rows, params);
}

/** Explicit row carrier for existing text calls, including Latin legacy numeric generation. */
export function gameRowsInvocation(op, rows, params = {}) {
  const spec = gameInputDeclaration(op);
  if (!dense(rows) || rows.length > spec.rowFields.length || rows.some(row => typeof row !== 'string')) fail('GAME_FIELDS', 'Invalid text row carrier');
  const fields = Object.fromEntries(spec.rowFields.map((key, i) => [key, { kind: 'text', value: rows[i] ?? '' }]));
  const invocation = normalizeInput(op, { schemaVersion: 1, opId: op.id, direction: 'run', inputKind: 'text', input: '', fields, params });
  return { invocation, call: legacyInvocation(op, invocation) };
}

export function playGameCell(spec, board, row, column) {
  validateGameBoard(spec, board);
  const next = structuredClone(board), n = board.size;
  if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || column < 0 || row >= n || column >= n) fail('GAME_POSITION', 'Cell is outside the board');
  if (spec.game === 'lightsout') {
    for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) if (row + dr >= 0 && row + dr < n && column + dc >= 0 && column + dc < n) next.cells[row + dr][column + dc] ^= 1;
  } else if (spec.game === 'taquin') {
    const zero = board.cells.flat().indexOf(0), zr = Math.floor(zero / n), zc = zero % n;
    if (Math.abs(zr - row) + Math.abs(zc - column) !== 1) return { board: next, moved: false };
    next.cells[zr][zc] = board.cells[row][column]; next.cells[row][column] = 0;
  } else fail('GAME_PLAY', 'This editor does not define a click move');
  return { board: next, moved: true };
}
