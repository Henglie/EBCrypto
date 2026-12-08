// Pure-JS interactive board and visual puzzle editor contracts.
// Zero DOM, UI, registry, search, network, or solver dependencies.

export const PUZZLE_TEXT_LIMIT = 16384;

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const isRecord = o => !!o && typeof o === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(o));
const dense = a => Array.isArray(a) && Array.from({ length: a.length }, (_, i) => own(a, i)).every(Boolean);
const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const exactKeys = (o, keys) => {
  if (!isRecord(o)) return false;
  const actual = Object.keys(o);
  return actual.length === keys.length && actual.every(k => !RESERVED_KEYS.has(k) && keys.includes(k));
};

const SUDOKU_BOX = Object.freeze({
  4: [2, 2],
  6: [2, 3],
  8: [2, 4],
  9: [3, 3],
  10: [2, 5],
  12: [3, 4],
  16: [4, 4],
});
const SUDOKU_NUM_CHARS = '123456789ABCDEFG';
const SUDOKU_ALPHA_CHARS = 'ABCDEFGHIJKLMNOP';
const CHESS_PIECES = new Set(['', 'P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k']);
const SET_COUNTS = new Set(['1', '2', '3']);
const SET_COLORS = new Set(['R', 'G', 'B', 'P']);
const SET_SHAPES = new Set(['S', 'D', 'O']);
const SET_SHADINGS = new Set(['S', 'E', 'H', 'O']);

export const BOARD_PUZZLE_SPECS = Object.freeze({
  tectonic: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'tectonic',
    archetype: 'region-grid',
    serialization: 'tectonic-doc',
    minSize: 2,
    maxSize: 12,
    defaultSize: 4,
    maxRegionSize: 9,
    ruleParameter: 'rule',
    budgetParameter: 'budget',
  }),
  'sudoku-regions': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'sudoku-regions',
    archetype: 'region-grid',
    serialization: 'sudoku-regions-doc',
    minSize: 2,
    maxSize: 16,
    defaultSize: 5,
  }),
  'sudoku-regions-e2': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'sudoku-regions-e2',
    archetype: 'region-grid',
    serialization: 'sudoku-regions-e2-rows',
    minSize: 4,
    maxSize: 16,
    defaultSize: 4,
    regionsParameter: 'regions',
  }),
  'fillapix-e2': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'fillapix-e2',
    archetype: 'grid',
    serialization: 'fillapix-e2-rows',
    minRows: 2,
    maxRows: 30,
    minCols: 2,
    maxCols: 30,
    maxCells: 900,
    defaultRows: 5,
    defaultCols: 5,
    squareOnly: true,
  }),
  'sudoku-n': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'sudoku-n',
    archetype: 'grid',
    serialization: 'sudoku-n-rows',
    minRows: 4,
    maxRows: 16,
    minCols: 4,
    maxCols: 16,
    maxCells: 256,
    defaultRows: 4,
    defaultCols: 4,
    allowedSizes: Object.freeze([4, 6, 8, 9, 10, 12, 16]),
    squareOnly: true,
  }),
  'kakuro-grid': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'kakuro-grid',
    archetype: 'kakuro-grid',
    serialization: 'kakuro-tokens',
    minRows: 3,
    maxRows: 20,
    minCols: 3,
    maxCols: 20,
    maxCells: 400,
    defaultRows: 4,
    defaultCols: 4,
  }),
  hexword: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'hexword',
    archetype: 'hex-grid-wordlist',
    serialization: 'hexword-doc',
    minRows: 2,
    maxRows: 12,
    minCols: 2,
    maxCols: 12,
    maxCells: 144,
    defaultRows: 3,
    defaultCols: 3,
    minParameter: 'min',
  }),
  chess: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'chess',
    archetype: 'chessboard',
    serialization: 'chess-notation',
    rows: 8,
    cols: 8,
    modeParameter: 'mode',
  }),
  set: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'set',
    archetype: 'set-cards',
    serialization: 'set-codes',
    minCards: 3,
    maxCards: 20,
    defaultCards: 12,
  }),
  jotto: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'jotto',
    archetype: 'count-history',
    serialization: 'jotto-doc',
    minLength: 2,
    maxLength: 15,
    defaultLength: 5,
    maxRows: 30,
    langParameter: 'lang',
  }),
});

export const BOARD_PUZZLE_GAME_IDS = Object.freeze(Object.keys(BOARD_PUZZLE_SPECS));

export const BOARD_PUZZLE_OP_MAP = Object.freeze({
  tectonic: 'dcode-extras-2026-10/e3-tectonic',
  'sudoku-regions': 'dcode-extras-2026-10/e3-sudoku-regions',
  'sudoku-regions-e2': 'dcode-extras-2026-10/e2-sudoku-regions',
  'fillapix-e2': 'dcode-extras-2026-10/e2-fillapix',
  'sudoku-n': 'dcode-extras-2026-10/d3-sudoku-n',
  'kakuro-grid': 'dcode-extras-2026-10/e3-kakuro',
  hexword: 'dcode-extras-2026-10/e3-hexword',
  chess: 'dcode-extras-2026-10/d3-chess',
  set: 'dcode-extras-2026-10/game-set',
  jotto: 'dcode-extras-2026-10/d3-jotto',
});

function resolveSpec(specOrGame) {
  if (typeof specOrGame === 'string') {
    const spec = BOARD_PUZZLE_SPECS[specOrGame];
    if (!spec) fail('PUZZLE_GAME', 'Unsupported puzzle game: ' + specOrGame);
    return structuredClone(spec);
  }
  if (!isRecord(specOrGame) || !own(BOARD_PUZZLE_SPECS, specOrGame.game)) fail('PUZZLE_SCHEMA', 'Invalid puzzle specification');
  const expected = BOARD_PUZZLE_SPECS[specOrGame.game];
  if (specOrGame.version !== 1 || specOrGame.kind !== 'game-puzzle' || specOrGame.archetype !== expected.archetype || specOrGame.serialization !== expected.serialization) {
    fail('PUZZLE_SCHEMA', 'Puzzle specification mismatch for ' + specOrGame.game);
  }
  return structuredClone(expected);
}

function extractParams(optionsOrParams) {
  if (!isRecord(optionsOrParams)) return {};
  if (isRecord(optionsOrParams.params)) return optionsOrParams.params;
  return optionsOrParams;
}

function normalizeDoc(text) {
  if (typeof text !== 'string' || !text.trim()) fail('PUZZLE_EMPTY', 'Paste puzzle input before importing');
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (source.length > PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Puzzle text exceeds 16 KiB');
  return source;
}

function splitSectionsExact(source) {
  const parts = source.split(/^\s*={3,}\s*$/m);
  return {
    count: parts.length,
    main: (parts[0] ?? '').trim(),
    tail: parts.length > 1 ? parts.slice(1).join('\n').trim() : null,
  };
}

function parseWordList(tail) {
  if (!tail) return [];
  return tail.split(/[\r\n,;]+/).map(w => w.trim()).filter(Boolean);
}

function checkSquareOrRect(spec, rows, cols) {
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) fail('PUZZLE_SIZE', 'Grid dimensions must be integers');
  if (rows < spec.minRows || rows > spec.maxRows || cols < spec.minCols || cols > spec.maxCols) {
    fail('PUZZLE_SIZE', `Grid dimensions must be ${spec.minRows}..${spec.maxRows} rows by ${spec.minCols}..${spec.maxCols} cols`);
  }
  if (spec.squareOnly && rows !== cols) fail('PUZZLE_SHAPE', 'Grid must be square (rows === cols)');
  if (spec.allowedSizes && !spec.allowedSizes.includes(rows)) {
    fail('PUZZLE_SIZE', `Grid size must be one of ${spec.allowedSizes.join(', ')}`);
  }
  if (rows * cols > spec.maxCells) fail('PUZZLE_SIZE', `Grid cell count must not exceed ${spec.maxCells}`);
}

function validateGridMatrix(spec, state) {
  checkSquareOrRect(spec, state.rows, state.cols);
  if (!dense(state.cells) || state.cells.length !== state.rows || state.cells.some(r => !dense(r) || r.length !== state.cols)) {
    fail('PUZZLE_SHAPE', `Board must contain ${state.rows} rows of ${state.cols} cells`);
  }
}

function validateRegionSquare(spec, state) {
  if (!exactKeys(state, ['version', 'game', 'size', 'regions', 'clues'])) {
    fail('PUZZLE_SCHEMA', `Invalid ${spec.game} state keys`);
  }
  const n = state.size;
  if (!Number.isInteger(n) || n < spec.minSize || n > spec.maxSize) {
    fail('PUZZLE_SIZE', `Grid size must be an integer in ${spec.minSize}..${spec.maxSize}`);
  }
  if (!dense(state.regions) || state.regions.length !== n || state.regions.some(r => !dense(r) || r.length !== n)) {
    fail('PUZZLE_SHAPE', `Region map must be ${n}x${n}`);
  }
  if (!dense(state.clues) || state.clues.length !== n || state.clues.some(r => !dense(r) || r.length !== n)) {
    fail('PUZZLE_SHAPE', `Clue grid must be ${n}x${n}`);
  }
  const counts = new Map();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const id = state.regions[r][c];
      if (typeof id !== 'string' || !/^[0-9A-Za-z]$/.test(id)) {
        fail('PUZZLE_CELL', `Region ID at (${r + 1},${c + 1}) must be a single alphanumeric character`);
      }
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  return counts;
}

function defaultBoxRegions(n) {
  const box = SUDOKU_BOX[n];
  if (!box) return null;
  const [bh, bw] = box;
  const ids = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => ids[Math.floor(r / bh) * (n / bw) + Math.floor(c / bw)])
  );
}

function countWindowCells(n, r, c) {
  let count = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n) count++;
    }
  }
  return count;
}

function validateKakuroState(spec, state) {
  if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells'])) fail('PUZZLE_SCHEMA', 'Invalid Kakuro state keys');
  validateGridMatrix(spec, state);
  const R = state.rows;
  const C = state.cols;
  const isWhite = Array.from({ length: R }, () => Array(C).fill(false));
  const clues = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const cell = state.cells[r][c];
      if (cell === '.') {
        isWhite[r][c] = true;
      } else if (cell === '#') {
        isWhite[r][c] = false;
      } else if (isRecord(cell) && exactKeys(cell, ['across', 'down'])) {
        const a = cell.across;
        const d = cell.down;
        const aOk = a === null || (Number.isInteger(a) && a >= 1 && a <= 45);
        const dOk = d === null || (Number.isInteger(d) && d >= 1 && d <= 45);
        if (!aOk || !dOk || (a === null && d === null)) {
          fail('PUZZLE_CELL', `Kakuro clue at (${r + 1},${c + 1}) must specify positive across and/or down sums (1..45)`);
        }
        clues.push({ r, c, across: a, down: d });
      } else {
        fail('PUZZLE_CELL', `Kakuro cell (${r + 1},${c + 1}) must be '#', '.', or { across, down }`);
      }
    }
  }

  const covered = new Set();
  let whiteCount = 0;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (isWhite[r][c]) whiteCount++;
  if (whiteCount < 1) fail('PUZZLE_EMPTY', 'Kakuro grid must contain at least one playable cell');

  for (const cl of clues) {
    if (cl.across !== null) {
      const run = [];
      for (let c = cl.c + 1; c < C && isWhite[cl.r][c]; c++) run.push(`${cl.r},${c}`);
      if (!run.length) fail('PUZZLE_SHAPE', `Kakuro across clue at (${cl.r + 1},${cl.c + 1}) has no playable cells to its right`);
      if (run.length > 9) fail('PUZZLE_SHAPE', `Kakuro across run at (${cl.r + 1},${cl.c + 1}) exceeds 9 cells`);
      const min = (run.length * (run.length + 1)) / 2;
      const max = ((19 - run.length) * run.length) / 2;
      if (cl.across < min || cl.across > max) {
        fail('PUZZLE_CELL', `Kakuro across sum ${cl.across} at (${cl.r + 1},${cl.c + 1}) must be in ${min}..${max}`);
      }
      for (const k of run) covered.add(k);
    }
    if (cl.down !== null) {
      const run = [];
      for (let r = cl.r + 1; r < R && isWhite[r][cl.c]; r++) run.push(`${r},${cl.c}`);
      if (!run.length) fail('PUZZLE_SHAPE', `Kakuro down clue at (${cl.r + 1},${cl.c + 1}) has no playable cells below it`);
      if (run.length > 9) fail('PUZZLE_SHAPE', `Kakuro down run at (${cl.r + 1},${cl.c + 1}) exceeds 9 cells`);
      const min = (run.length * (run.length + 1)) / 2;
      const max = ((19 - run.length) * run.length) / 2;
      if (cl.down < min || cl.down > max) {
        fail('PUZZLE_CELL', `Kakuro down sum ${cl.down} at (${cl.r + 1},${cl.c + 1}) must be in ${min}..${max}`);
      }
      for (const k of run) covered.add(k);
    }
  }
  if (covered.size !== whiteCount) {
    fail('PUZZLE_SHAPE', 'Every Kakuro playable cell must be covered by at least one across or down clue');
  }
  return state;
}

function validateChessMoves(mode, moveText) {
  if (typeof moveText !== 'string' || moveText.length > PUZZLE_TEXT_LIMIT) {
    fail('PUZZLE_TOKEN', 'Chess moveText must be a bounded string');
  }
  const tokens = moveText.trim() ? moveText.trim().split(/[\s,;]+/).filter(Boolean) : [];
  if (mode === 'uci') {
    if (!tokens.length) fail('PUZZLE_EMPTY', 'Chess UCI mode requires at least one move');
    for (const mv of tokens) {
      if (!/^([a-h][1-8])([a-h][1-8])([qrbnQRBN])?$/.test(mv)) {
        fail('PUZZLE_TOKEN', `Invalid UCI move "${mv}"`);
      }
    }
  } else if (mode === 'san') {
    if (!tokens.length) fail('PUZZLE_EMPTY', 'Chess SAN mode requires at least one move');
    for (const mv of tokens) {
      const okCastle = /^O-O(-O)?[+#]?$/.test(mv);
      const okMove = /^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([QRBN]))?([+#])?$/.test(mv);
      if (!okCastle && !okMove) fail('PUZZLE_TOKEN', `Invalid SAN move "${mv}"`);
    }
  }
  return tokens;
}

export function validateBoardPuzzleState(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  if (!isRecord(state) || state.version !== 1 || state.game !== spec.game) fail('PUZZLE_SCHEMA', 'Invalid puzzle state identity');

  if (spec.game === 'tectonic') {
    const counts = validateRegionSquare(spec, state);
    for (const [id, sz] of counts) {
      if (sz > spec.maxRegionSize) fail('PUZZLE_SHAPE', `Tectonic region "${id}" has ${sz} cells (max ${spec.maxRegionSize})`);
    }
    const n = state.size;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const ch = state.clues[r][c];
        if (typeof ch !== 'string' || !/^(?:[1-9]|\.)$/.test(ch)) {
          fail('PUZZLE_CELL', `Tectonic clue (${r + 1},${c + 1}) must be '.' or '1'..'9'`);
        }
        if (ch !== '.') {
          const regionSz = counts.get(state.regions[r][c]);
          if (Number(ch) > regionSz) {
            fail('PUZZLE_CELL', `Tectonic clue ${ch} at (${r + 1},${c + 1}) exceeds region size (${regionSz})`);
          }
        }
      }
    }
    return state;
  }

  if (spec.game === 'sudoku-regions' || spec.game === 'sudoku-regions-e2') {
    const counts = validateRegionSquare(spec, state);
    const n = state.size;
    if (counts.size !== n || [...counts.values()].some(sz => sz !== n)) {
      fail('PUZZLE_SHAPE', `Region Sudoku requires exactly ${n} regions of ${n} cells each`);
    }
    const allowed = new Set(['.', ...SUDOKU_NUM_CHARS.slice(0, n)]);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const ch = state.clues[r][c];
        if (typeof ch !== 'string' || !allowed.has(ch)) {
          fail('PUZZLE_CELL', `Sudoku clue (${r + 1},${c + 1}) must be '.' or within 1..${n}`);
        }
      }
    }
    return state;
  }

  if (spec.game === 'fillapix-e2') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells'])) fail('PUZZLE_SCHEMA', 'Invalid Fill-A-Pix state keys');
    validateGridMatrix(spec, state);
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const v = state.cells[r][c];
        if (typeof v !== 'string' || !/^[0-9]$/.test(v)) {
          fail('PUZZLE_CELL', `Cell (${r + 1},${c + 1}) must be '0'..'9'`);
        }
        const maxWin = countWindowCells(state.rows, r, c);
        if (Number(v) > maxWin) {
          fail('PUZZLE_CELL', `Clue ${v} at (${r + 1},${c + 1}) exceeds window size (${maxWin})`);
        }
      }
    }
    return state;
  }

  if (spec.game === 'sudoku-n') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells'])) fail('PUZZLE_SCHEMA', 'Invalid Sudoku-N state keys');
    validateGridMatrix(spec, state);
    const n = state.rows;
    const flat = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = state.cells[r][c];
        if (typeof v !== 'string' || v.length !== 1) fail('PUZZLE_CELL', `Cell (${r + 1},${c + 1}) must be a single character`);
        flat.push(v);
      }
    }
    const nonEmpty = flat.filter(ch => ch !== '.').join('');
    const letterMode = /[A-Za-z]/.test(nonEmpty) && !/[1-9]/.test(nonEmpty);
    const charset = (letterMode ? SUDOKU_ALPHA_CHARS : SUDOKU_NUM_CHARS).slice(0, n);
    const allowed = new Set(['.', ...charset]);
    if (n === 10 && !letterMode) allowed.add('0');
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!allowed.has(state.cells[r][c])) {
          fail('PUZZLE_CELL', `Invalid Sudoku-N symbol "${state.cells[r][c]}" at (${r + 1},${c + 1}) for ${n}x${n}`);
        }
      }
    }
    return state;
  }

  if (spec.game === 'kakuro-grid') {
    return validateKakuroState(spec, state);
  }

  if (spec.game === 'hexword') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Hexword state keys');
    validateGridMatrix(spec, state);
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const v = state.cells[r][c];
        if (typeof v !== 'string' || !/^[A-ZÀ-Ÿ]$/.test(v)) {
          fail('PUZZLE_CELL', `Hexword cell (${r + 1},${c + 1}) must be a single uppercase letter`);
        }
      }
    }
    if (!dense(state.words) || state.words.length < 1 || state.words.length > 5000) {
      fail('PUZZLE_WORDS', 'Hexword requires 1..5000 target words');
    }
    if (state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,40}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Each Hexword target must contain 2..40 alphabetic letters');
    }
    return state;
  }

  if (spec.game === 'chess') {
    if (!exactKeys(state, ['version', 'game', 'board', 'turn', 'castling', 'enPassant', 'halfmove', 'fullmove', 'moveText'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Chess state keys');
    }
    if (!dense(state.board) || state.board.length !== 8 || state.board.some(r => !dense(r) || r.length !== 8)) {
      fail('PUZZLE_SHAPE', 'Chessboard must be an 8x8 matrix');
    }
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (typeof p !== 'string' || !CHESS_PIECES.has(p)) {
          fail('PUZZLE_CELL', `Invalid chess piece "${p}" at (${r + 1},${c + 1})`);
        }
      }
    }
    if (state.turn !== 'w' && state.turn !== 'b') fail('PUZZLE_TOKEN', 'Chess turn must be "w" or "b"');
    if (typeof state.castling !== 'string' || (!/^-$/.test(state.castling) && !/^(?!$)K?Q?k?q?$/.test(state.castling))) {
      fail('PUZZLE_TOKEN', 'Chess castling rights must be "-" or a subset of "KQkq"');
    }
    if (typeof state.enPassant !== 'string' || !/^(?:-|[a-h][36])$/.test(state.enPassant)) {
      fail('PUZZLE_TOKEN', 'Chess enPassant square must be "-" or [a-h][3|6]');
    }
    if (!Number.isInteger(state.halfmove) || state.halfmove < 0 || state.halfmove > 10000) {
      fail('PUZZLE_TOKEN', 'Chess halfmove clock must be a non-negative integer');
    }
    if (!Number.isInteger(state.fullmove) || state.fullmove < 1 || state.fullmove > 10000) {
      fail('PUZZLE_TOKEN', 'Chess fullmove counter must be a positive integer');
    }
    const mode = params?.mode ?? 'fen';
    if (!['fen', 'uci', 'san'].includes(mode)) fail('PUZZLE_PARAMETER', 'Chess mode must be fen, uci, or san');
    validateChessMoves(mode, state.moveText);
    return state;
  }

  if (spec.game === 'set') {
    if (!exactKeys(state, ['version', 'game', 'cards'])) fail('PUZZLE_SCHEMA', 'Invalid Set state keys');
    if (!dense(state.cards) || state.cards.length < spec.minCards || state.cards.length > spec.maxCards) {
      fail('PUZZLE_SIZE', `Set requires ${spec.minCards}..${spec.maxCards} cards`);
    }
    const seen = new Set();
    for (let i = 0; i < state.cards.length; i++) {
      const card = state.cards[i];
      if (!exactKeys(card, ['count', 'color', 'shape', 'shading'])) {
        fail('PUZZLE_SCHEMA', `Set card ${i + 1} has invalid keys`);
      }
      if (!SET_COUNTS.has(card.count) || !SET_COLORS.has(card.color) || !SET_SHAPES.has(card.shape) || !SET_SHADINGS.has(card.shading)) {
        fail('PUZZLE_TOKEN', `Set card ${i + 1} has invalid attributes`);
      }
      const code = `${card.count}${card.color}${card.shape}${card.shading}`;
      if (seen.has(code)) fail('PUZZLE_DUPLICATE', `Duplicate Set card "${code}"`);
      seen.add(code);
    }
    return state;
  }

  if (spec.game === 'jotto') {
    if (!exactKeys(state, ['version', 'game', 'length', 'rows', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Jotto state keys');
    if (!Number.isInteger(state.length) || state.length < spec.minLength || state.length > spec.maxLength) {
      fail('PUZZLE_SIZE', `Jotto word length must be ${spec.minLength}..${spec.maxLength}`);
    }
    if (!dense(state.rows) || state.rows.length < 1 || state.rows.length > spec.maxRows) {
      fail('PUZZLE_SHAPE', `Jotto requires 1..${spec.maxRows} guess rows`);
    }
    for (let i = 0; i < state.rows.length; i++) {
      const row = state.rows[i];
      if (!exactKeys(row, ['guess', 'count'])) fail('PUZZLE_SCHEMA', `Jotto row ${i + 1} has invalid keys`);
      if (typeof row.guess !== 'string' || row.guess.length !== state.length || !/^[a-zà-ÿ]+$/i.test(row.guess)) {
        fail('PUZZLE_TOKEN', `Jotto row ${i + 1} guess must have ${state.length} alphabetic letters`);
      }
      if (!Number.isInteger(row.count) || row.count < 0 || row.count > state.length) {
        fail('PUZZLE_FEEDBACK', `Jotto row ${i + 1} count must be 0..${state.length}`);
      }
    }
    if (!dense(state.words) || state.words.length > 50000 || state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,40}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Optional Jotto words must be alphabetic');
    }
    return state;
  }

  fail('PUZZLE_GAME', 'Unsupported game');
}

function serializeFenBoard(board) {
  return board.map(row => {
    let out = '';
    let empty = 0;
    for (const cell of row) {
      if (!cell) {
        empty++;
      } else {
        if (empty) { out += String(empty); empty = 0; }
        out += cell;
      }
    }
    if (empty) out += String(empty);
    return out;
  }).join('/');
}

export function serializeBoardPuzzle(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  validateBoardPuzzleState(spec, state, params);
  let out = '';

  if (spec.game === 'tectonic' || spec.game === 'sudoku-regions') {
    const reg = state.regions.map(r => r.join('')).join('\n');
    const clues = state.clues.map(r => r.join('')).join('\n');
    out = `${state.size}\n${reg}\n===\n${clues}`;
  } else if (spec.game === 'sudoku-regions-e2') {
    out = state.clues.map(r => r.join('')).join('\n');
  } else if (spec.game === 'fillapix-e2' || spec.game === 'sudoku-n') {
    out = state.cells.map(r => r.join('')).join('\n');
  } else if (spec.game === 'kakuro-grid') {
    out = state.cells.map(row => row.map(cell => {
      if (cell === '#' || cell === '.') return cell;
      return `${cell.across !== null ? 'A' + cell.across : ''}${cell.down !== null ? 'D' + cell.down : ''}`;
    }).join(' ')).join('\n');
  } else if (spec.game === 'hexword') {
    const grid = state.cells.map((row, r) => (r % 2 === 1 ? ' ' : '') + row.join(' ')).join('\n');
    out = `${grid}\n===\n${state.words.join('\n')}`;
  } else if (spec.game === 'chess') {
    const mode = params?.mode ?? 'fen';
    if (mode === 'fen') {
      out = `${serializeFenBoard(state.board)} ${state.turn} ${state.castling} ${state.enPassant} ${state.halfmove} ${state.fullmove}`;
    } else {
      out = state.moveText.trim().split(/[\s,;]+/).filter(Boolean).join(' ');
    }
  } else if (spec.game === 'set') {
    out = state.cards.map(c => `${c.count}${c.color}${c.shape}${c.shading}`).join(' ');
  } else if (spec.game === 'jotto') {
    const body = state.rows.map(r => `${r.guess.toLowerCase()}:${r.count}`).join('\n');
    out = state.words.length ? `${body}\n===\n${state.words.join('\n')}` : body;
  }

  if (out.length > PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Serialized puzzle text exceeds 16 KiB');
  return out;
}

function parseKakuroToken(tok) {
  if (tok === '.' || tok === '#') return tok;
  const ad = tok.match(/^(?:A(\d+))?(?:D(\d+))?$/i);
  if (ad && (ad[1] || ad[2])) {
    return {
      across: ad[1] ? Number(ad[1]) : null,
      down: ad[2] ? Number(ad[2]) : null,
    };
  }
  const slash = tok.match(/^(\d*)\\(\d*)$/);
  if (slash && (slash[1] || slash[2])) {
    return {
      across: slash[2] ? Number(slash[2]) : null,
      down: slash[1] ? Number(slash[1]) : null,
    };
  }
  fail('PUZZLE_TOKEN', `Unsupported Kakuro token "${tok}"`);
}

function parseFenText(fenLine) {
  const parts = fenLine.trim().split(/\s+/);
  if (parts.length !== 6) fail('PUZZLE_SHAPE', 'FEN must have exactly 6 space-separated fields');
  const [boardPart, turn, castling, enPassant, halfStr, fullStr] = parts;
  const ranks = boardPart.split('/');
  if (ranks.length !== 8) fail('PUZZLE_SHAPE', 'FEN board must contain 8 ranks');
  const board = ranks.map((rank, rIdx) => {
    const row = [];
    for (const ch of rank) {
      if (/^[1-8]$/.test(ch)) {
        for (let k = 0; k < Number(ch); k++) row.push('');
      } else if (CHESS_PIECES.has(ch) && ch !== '') {
        row.push(ch);
      } else {
        fail('PUZZLE_TOKEN', `Invalid FEN piece "${ch}" on rank ${8 - rIdx}`);
      }
    }
    if (row.length !== 8) fail('PUZZLE_SHAPE', `FEN rank ${8 - rIdx} does not expand to 8 squares`);
    return row;
  });
  if (!/^\d+$/.test(halfStr) || !/^\d+$/.test(fullStr)) fail('PUZZLE_TOKEN', 'FEN move clocks must be integers');
  return {
    board,
    turn,
    castling,
    enPassant,
    halfmove: Number(halfStr),
    fullmove: Number(fullStr),
    moveText: '',
  };
}

export function parseBoardPuzzle(specOrGame, text, optionsOrParams = {}) {
  const spec = resolveSpec(specOrGame);
  const source = normalizeDoc(text);
  const params = extractParams(optionsOrParams);
  const sec = splitSectionsExact(source);

  if (spec.game === 'tectonic') {
    if (sec.count !== 2 || !sec.main || !sec.tail) {
      fail('PUZZLE_SHAPE', 'Tectonic requires <size> + region rows, === separator, and clue rows');
    }
    const mainLines = sec.main.split('\n').map(l => l.trim()).filter(Boolean);
    const n = Number(mainLines[0]);
    if (!Number.isInteger(n) || mainLines.length !== n + 1) {
      fail('PUZZLE_SHAPE', 'Tectonic header must be <n> followed by n region rows');
    }
    const regions = mainLines.slice(1).map(l => [...l.replace(/[\s,]+/g, '')]);
    const tailLines = sec.tail.split('\n').map(l => l.trim()).filter(Boolean);
    if (tailLines.length !== n) fail('PUZZLE_SHAPE', `Tectonic requires ${n} clue rows after ===`);
    const clues = tailLines.map(l => [...l.replace(/[\s,]+/g, '')].map(ch => (ch === '_' || ch === '?' ? '.' : ch)));
    return validateBoardPuzzleState(spec, { version: 1, game: 'tectonic', size: n, regions, clues }, params);
  }

  if (spec.game === 'sudoku-regions') {
    if (sec.count !== 2 || !sec.main || !sec.tail) {
      fail('PUZZLE_SHAPE', 'Region Sudoku requires <size> + region rows, === separator, and clue rows');
    }
    const mainLines = sec.main.split('\n').map(l => l.trim()).filter(Boolean);
    const n = Number(mainLines[0]);
    if (!Number.isInteger(n) || mainLines.length !== n + 1) {
      fail('PUZZLE_SHAPE', 'Region Sudoku header must be <n> followed by n region rows');
    }
    const regions = mainLines.slice(1).map(l => [...l.replace(/[\s,]+/g, '')]);
    const tailLines = sec.tail.split('\n').map(l => l.trim()).filter(Boolean);
    if (tailLines.length !== n) fail('PUZZLE_SHAPE', `Region Sudoku requires ${n} clue rows after ===`);
    const clues = tailLines.map(l => [...l.replace(/[\s,]+/g, '')].map(ch => {
      if (ch === '.' || ch === '_' || ch === '?') return '.';
      if (ch === '0') return n >= 10 ? 'A' : '.';
      return ch.toUpperCase();
    }));
    return validateBoardPuzzleState(spec, { version: 1, game: 'sudoku-regions', size: n, regions, clues }, params);
  }

  if (spec.game === 'sudoku-regions-e2') {
    if (sec.count > 1) fail('PUZZLE_SHAPE', 'e2 region Sudoku takes clue rows only (regions belong in params.regions)');
    const lines = sec.main.split('\n').map(l => l.trim()).filter(Boolean);
    const n = lines.length;
    const clues = lines.map(l => {
      const tokens = /[\s,]/.test(l) ? l.split(/[\s,]+/).filter(Boolean) : [...l];
      return tokens.map(ch => {
        if (ch === '.' || ch === '0' || ch === '*' || ch === '?') return '.';
        return ch.toUpperCase();
      });
    });
    const rawRegions = typeof params.regions === 'string' ? params.regions.trim() : '';
    let regions;
    if (rawRegions) {
      const regLines = rawRegions.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
      if (regLines.length !== n) fail('PUZZLE_PARAMETER', `regions parameter must have ${n} rows`);
      regions = regLines.map(l => (/[\s,]/.test(l) ? l.split(/[\s,]+/).filter(Boolean) : [...l]));
    } else {
      regions = defaultBoxRegions(n);
      if (!regions) fail('PUZZLE_PARAMETER', `Size ${n}x${n} requires a regions parameter`);
    }
    return validateBoardPuzzleState(spec, { version: 1, game: 'sudoku-regions-e2', size: n, regions, clues }, params);
  }

  if (spec.game === 'fillapix-e2') {
    const lines = sec.main.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Fill-A-Pix grid before importing');
    const cells = lines.map(l => (/[\s,]/.test(l) ? l.split(/[\s,]+/).filter(Boolean) : [...l]));
    const cols = cells[0].length;
    if (cells.some(r => r.length !== cols)) fail('PUZZLE_SHAPE', 'All Fill-A-Pix rows must have the same length');
    return validateBoardPuzzleState(spec, { version: 1, game: 'fillapix-e2', rows: cells.length, cols, cells }, params);
  }

  if (spec.game === 'sudoku-n') {
    const lines = sec.main.split('\n').map(l => l.replace(/[\s,]+/g, '')).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Sudoku-N grid before importing');
    const n = lines.length;
    if (lines.some(l => l.length !== n)) fail('PUZZLE_SHAPE', `Sudoku-N requires ${n} rows of ${n} cells`);
    const joined = lines.join('');
    const hasNonZeroDigit = /[1-9]/.test(joined);
    const letterMode = /[A-Za-z]/.test(joined) && !hasNonZeroDigit;
    const cells = lines.map(l => [...l].map(ch => {
      if (ch === '.' || ch === '_' || ch === '?') return '.';
      if (ch === '0') return n === 10 && !letterMode ? (hasNonZeroDigit ? 'A' : '0') : '.';
      return ch.toUpperCase();
    }));
    return validateBoardPuzzleState(spec, { version: 1, game: 'sudoku-n', rows: n, cols: n, cells }, params);
  }

  if (spec.game === 'kakuro-grid') {
    const lines = sec.main.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Kakuro grid before importing');
    const rawRows = lines.map(l => l.split(/\s+/).filter(Boolean));
    const cols = rawRows[0].length;
    if (rawRows.some(r => r.length !== cols)) fail('PUZZLE_SHAPE', 'All Kakuro rows must have the same token count');
    const cells = rawRows.map(row => row.map(parseKakuroToken));
    return validateBoardPuzzleState(spec, { version: 1, game: 'kakuro-grid', rows: cells.length, cols, cells }, params);
  }

  if (spec.game === 'hexword') {
    if (sec.count < 2 || sec.tail === null) fail('PUZZLE_WORDS', 'Hexword requires a === separator followed by target words');
    const lines = sec.main.split('\n').map(l => l.replace(/[^A-Za-zÀ-ÿ]/g, '').toUpperCase()).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Hexword grid before importing');
    const cols = lines[0].length;
    if (lines.some(l => l.length !== cols)) fail('PUZZLE_SHAPE', 'All Hexword rows must have the same length');
    const cells = lines.map(l => [...l]);
    const words = parseWordList(sec.tail).map(w => w.toLowerCase());
    return validateBoardPuzzleState(spec, { version: 1, game: 'hexword', rows: cells.length, cols, cells, words }, params);
  }

  if (spec.game === 'chess') {
    const mode = params?.mode ?? 'fen';
    if (!['fen', 'uci', 'san'].includes(mode)) fail('PUZZLE_PARAMETER', 'Chess mode must be fen, uci, or san');
    if (mode === 'fen') {
      const firstLine = source.split('\n').map(l => l.trim()).filter(Boolean)[0] || '';
      const parsed = parseFenText(firstLine);
      return validateBoardPuzzleState(spec, { version: 1, game: 'chess', ...parsed }, params);
    }
    const base = defaultBoardPuzzleState('chess', { mode: 'fen' });
    const tokens = validateChessMoves(mode, source);
    base.moveText = tokens.join(' ');
    return validateBoardPuzzleState(spec, base, params);
  }

  if (spec.game === 'set') {
    const tokens = source.split(/[\s,;]+/).filter(Boolean);
    const cards = tokens.map(tok => {
      if (!/^[123][RGBP][SDO][SEHO]$/i.test(tok)) {
        fail('PUZZLE_TOKEN', `Invalid Set card code "${tok}"; expected [123][RGBP][SDO][SEHO]`);
      }
      return {
        count: tok[0],
        color: tok[1].toUpperCase(),
        shape: tok[2].toUpperCase(),
        shading: tok[3].toUpperCase(),
      };
    });
    return validateBoardPuzzleState(spec, { version: 1, game: 'set', cards }, params);
  }

  if (spec.game === 'jotto') {
    const lines = sec.main.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste Jotto guess rows before importing');
    const rows = lines.map(line => {
      const m = line.replace(/\s+/g, '').match(/^([a-zà-ÿ]+):(\d+)$/i);
      if (!m) fail('PUZZLE_TOKEN', `Invalid Jotto row "${line}"; expected word:count`);
      return { guess: m[1].toLowerCase(), count: Number(m[2]) };
    });
    const length = rows[0].guess.length;
    const words = parseWordList(sec.tail).map(w => w.toLowerCase());
    return validateBoardPuzzleState(spec, { version: 1, game: 'jotto', length, rows, words }, params);
  }

  fail('PUZZLE_GAME', 'Unsupported game');
}

function makeStartChessBoard() {
  return [
    ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
    ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
    ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'],
  ];
}

export const BOARD_PUZZLE_PRESETS = Object.freeze({
  tectonic: Object.freeze([
    () => ({
      version: 1,
      game: 'tectonic',
      size: 4,
      regions: [
        ['0', '0', '1', '1'],
        ['0', '0', '1', '1'],
        ['2', '2', '3', '3'],
        ['2', '2', '3', '3'],
      ],
      clues: [
        ['1', '.', '.', '2'],
        ['.', '4', '.', '.'],
        ['.', '.', '1', '.'],
        ['3', '.', '.', '4'],
      ],
    }),
    () => ({
      version: 1,
      game: 'tectonic',
      size: 6,
      regions: [
        ['0', '0', '0', '1', '1', '1'],
        ['0', '0', '0', '1', '1', '1'],
        ['2', '2', '2', '3', '3', '3'],
        ['2', '2', '2', '3', '3', '3'],
        ['4', '4', '4', '5', '5', '5'],
        ['4', '4', '4', '5', '5', '5'],
      ],
      clues: [
        ['1', '.', '.', '.', '.', '.'],
        ['.', '.', '6', '.', '.', '.'],
        ['.', '.', '.', '.', '6', '.'],
        ['.', '2', '.', '.', '.', '.'],
        ['.', '.', '.', '1', '.', '.'],
        ['.', '.', '.', '.', '.', '5'],
      ],
    }),
  ]),
  'sudoku-regions': Object.freeze([
    () => ({
      version: 1,
      game: 'sudoku-regions',
      size: 5,
      regions: [
        ['A', 'A', 'A', 'B', 'B'],
        ['A', 'A', 'B', 'B', 'C'],
        ['D', 'D', 'B', 'C', 'C'],
        ['D', 'D', 'E', 'C', 'C'],
        ['D', 'E', 'E', 'E', 'E'],
      ],
      clues: [
        ['1', '.', '.', '.', '5'],
        ['.', '5', '.', '.', '.'],
        ['.', '.', '2', '.', '.'],
        ['.', '.', '.', '1', '.'],
        ['5', '.', '.', '.', '1'],
      ],
    }),
    () => ({
      version: 1,
      game: 'sudoku-regions',
      size: 7,
      regions: [
        ['0', '0', '0', '0', '0', '0', '0'],
        ['1', '1', '1', '1', '1', '1', '1'],
        ['2', '2', '2', '2', '2', '2', '2'],
        ['3', '3', '3', '3', '3', '3', '3'],
        ['4', '4', '4', '4', '4', '4', '4'],
        ['5', '5', '5', '5', '5', '5', '5'],
        ['6', '6', '6', '6', '6', '6', '6'],
      ],
      clues: [
        ['.', '.', '.', '.', '.', '.', '.'],
        ['.', '.', '.', '.', '.', '.', '1'],
        ['.', '.', '.', '.', '.', '1', '2'],
        ['.', '.', '.', '.', '1', '2', '3'],
        ['.', '.', '.', '1', '2', '3', '4'],
        ['.', '.', '1', '2', '3', '4', '5'],
        ['.', '1', '2', '3', '4', '5', '6'],
      ],
    }),
  ]),
  'sudoku-regions-e2': Object.freeze([
    () => ({
      version: 1,
      game: 'sudoku-regions-e2',
      size: 4,
      regions: [
        ['A', 'A', 'B', 'B'],
        ['A', 'A', 'B', 'B'],
        ['C', 'C', 'D', 'D'],
        ['C', 'C', 'D', 'D'],
      ],
      clues: [
        ['1', '.', '.', '.'],
        ['.', '.', '.', '2'],
        ['.', '.', '.', '3'],
        ['4', '.', '.', '.'],
      ],
    }),
    () => ({
      version: 1,
      game: 'sudoku-regions-e2',
      size: 5,
      regions: [
        ['A', 'A', 'A', 'B', 'B'],
        ['A', 'A', 'B', 'B', 'C'],
        ['D', 'D', 'B', 'C', 'C'],
        ['D', 'D', 'E', 'C', 'C'],
        ['D', 'E', 'E', 'E', 'E'],
      ],
      clues: [
        ['1', '.', '.', '.', '5'],
        ['.', '5', '.', '.', '.'],
        ['.', '.', '2', '.', '.'],
        ['.', '.', '.', '1', '.'],
        ['5', '.', '.', '.', '1'],
      ],
    }),
  ]),
  'fillapix-e2': Object.freeze([
    () => ({
      version: 1,
      game: 'fillapix-e2',
      rows: 5,
      cols: 5,
      cells: [
        ['2', '2', '1', '0', '0'],
        ['2', '3', '2', '1', '0'],
        ['1', '2', '3', '2', '1'],
        ['0', '1', '2', '3', '2'],
        ['0', '0', '1', '2', '2'],
      ],
    }),
    () => ({
      version: 1,
      game: 'fillapix-e2',
      rows: 3,
      cols: 3,
      cells: [
        ['4', '6', '4'],
        ['6', '9', '6'],
        ['4', '6', '4'],
      ],
    }),
  ]),
  'sudoku-n': Object.freeze([
    () => ({
      version: 1,
      game: 'sudoku-n',
      rows: 4,
      cols: 4,
      cells: [
        ['1', '.', '3', '4'],
        ['.', '4', '.', '2'],
        ['2', '.', '4', '.'],
        ['.', '1', '.', '3'],
      ],
    }),
    () => ({
      version: 1,
      game: 'sudoku-n',
      rows: 9,
      cols: 9,
      cells: [
        ['E', 'C', '.', '.', 'G', '.', '.', '.', '.'],
        ['F', '.', '.', 'A', 'I', 'E', '.', '.', '.'],
        ['.', 'I', 'H', '.', '.', '.', '.', 'F', '.'],
        ['H', '.', '.', '.', 'F', '.', '.', '.', 'C'],
        ['D', '.', '.', 'H', '.', 'C', '.', '.', 'A'],
        ['G', '.', '.', '.', 'B', '.', '.', '.', 'F'],
        ['.', 'F', '.', '.', '.', '.', 'B', 'H', '.'],
        ['.', '.', '.', 'D', 'A', 'I', '.', '.', 'E'],
        ['.', '.', '.', '.', 'H', '.', '.', 'G', 'I'],
      ],
    }),
  ]),
  'kakuro-grid': Object.freeze([
    () => ({
      version: 1,
      game: 'kakuro-grid',
      rows: 4,
      cols: 4,
      cells: [
        ['#', '#', { across: null, down: 3 }, { across: null, down: 4 }],
        ['#', { across: 3, down: null }, '.', '.'],
        ['#', { across: 4, down: null }, '.', '.'],
        ['#', '#', '#', '#'],
      ],
    }),
    () => ({
      version: 1,
      game: 'kakuro-grid',
      rows: 4,
      cols: 4,
      cells: [
        ['#', { across: null, down: 4 }, { across: null, down: 8 }, '#'],
        [{ across: 3, down: null }, '.', '.', { across: null, down: 5 }],
        [{ across: 10, down: null }, '.', '.', '.'],
        ['#', { across: 4, down: null }, '.', '.'],
      ],
    }),
    () => ({
      version: 1,
      game: 'kakuro-grid',
      rows: 5,
      cols: 5,
      cells: [
        ['#', { across: null, down: 4 }, { across: null, down: 2 }, '#', '#'],
        [{ across: 3, down: null }, '.', '.', '#', '#'],
        ['#', '.', { across: 5, down: 4 }, '.', '.'],
        ['#', '#', '.', '#', '#'],
        ['#', '#', '.', '#', '#'],
      ],
    }),
  ]),
  hexword: Object.freeze([
    () => ({
      version: 1,
      game: 'hexword',
      rows: 3,
      cols: 3,
      cells: [
        ['C', 'A', 'T'],
        ['A', 'R', 'E'],
        ['D', 'O', 'G'],
      ],
      words: ['cat', 'are', 'dog', 'car', 'toe', 'rat'],
    }),
    () => ({
      version: 1,
      game: 'hexword',
      rows: 4,
      cols: 4,
      cells: [
        ['S', 'T', 'A', 'R'],
        ['P', 'L', 'A', 'N'],
        ['C', 'O', 'D', 'E'],
        ['M', 'I', 'N', 'T'],
      ],
      words: ['star', 'plan', 'code', 'mint', 'sand', 'tale'],
    }),
  ]),
  chess: Object.freeze([
    () => ({
      version: 1,
      game: 'chess',
      board: makeStartChessBoard(),
      turn: 'w',
      castling: 'KQkq',
      enPassant: '-',
      halfmove: 0,
      fullmove: 1,
      moveText: '',
    }),
    () => ({
      version: 1,
      game: 'chess',
      board: [
        ['r', '', 'b', 'q', 'k', 'b', 'n', 'r'],
        ['p', 'p', '', 'p', 'p', 'p', 'p', 'p'],
        ['', '', 'n', '', '', '', '', ''],
        ['', '', 'p', '', '', '', '', ''],
        ['', '', '', '', 'P', '', '', ''],
        ['', '', '', '', '', 'N', '', ''],
        ['P', 'P', 'P', 'P', '', 'P', 'P', 'P'],
        ['R', 'N', 'B', 'Q', 'K', 'B', '', 'R'],
      ],
      turn: 'w',
      castling: 'KQkq',
      enPassant: '-',
      halfmove: 2,
      fullmove: 3,
      moveText: '',
    }),
  ]),
  set: Object.freeze([
    () => ({
      version: 1,
      game: 'set',
      cards: [
        { count: '1', color: 'R', shape: 'S', shading: 'S' },
        { count: '2', color: 'G', shape: 'D', shading: 'E' },
        { count: '3', color: 'P', shape: 'O', shading: 'O' },
        { count: '1', color: 'R', shape: 'D', shading: 'E' },
        { count: '2', color: 'R', shape: 'O', shading: 'E' },
        { count: '3', color: 'R', shape: 'S', shading: 'E' },
        { count: '1', color: 'G', shape: 'O', shading: 'S' },
        { count: '2', color: 'G', shape: 'S', shading: 'O' },
        { count: '3', color: 'G', shape: 'D', shading: 'S' },
        { count: '1', color: 'P', shape: 'S', shading: 'E' },
        { count: '2', color: 'P', shape: 'D', shading: 'S' },
        { count: '3', color: 'P', shape: 'O', shading: 'H' },
      ],
    }),
    () => ({
      version: 1,
      game: 'set',
      cards: [
        { count: '1', color: 'R', shape: 'S', shading: 'S' },
        { count: '2', color: 'G', shape: 'D', shading: 'E' },
        { count: '3', color: 'P', shape: 'O', shading: 'H' },
      ],
    }),
  ]),
  jotto: Object.freeze([
    () => ({
      version: 1,
      game: 'jotto',
      length: 5,
      rows: [
        { guess: 'crane', count: 3 },
        { guess: 'plant', count: 2 },
      ],
      words: [],
    }),
    () => ({
      version: 1,
      game: 'jotto',
      length: 5,
      rows: [
        { guess: 'crane', count: 3 },
      ],
      words: ['crane', 'brain', 'store', 'plant'],
    }),
  ]),
});

export function defaultBoardPuzzleState(specOrGame, params = {}) {
  const spec = resolveSpec(specOrGame);
  if (spec.game === 'chess') {
    const mode = params?.mode ?? 'fen';
    const base = BOARD_PUZZLE_PRESETS.chess[0]();
    if (mode === 'uci') base.moveText = 'e2e4 e7e5 g1f3';
    else if (mode === 'san') base.moveText = 'e4 e5 Nf3';
    return validateBoardPuzzleState(spec, base, params);
  }
  const preset = BOARD_PUZZLE_PRESETS[spec.game][0]();
  return validateBoardPuzzleState(spec, preset, params);
}
