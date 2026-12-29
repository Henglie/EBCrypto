// Pure-JS interactive puzzle editor contracts for dCode game solvers.
// Zero DOM, UI, registry, search, network, or solver dependencies.
import {
  BOARD_PUZZLE_SPECS,
  BOARD_PUZZLE_PRESETS,
  defaultBoardPuzzleState,
  validateBoardPuzzleState,
  serializeBoardPuzzle,
  parseBoardPuzzle,
} from './gamePuzzleBoardContracts.js';
import {
  WORD_PUZZLE_SPECS,
  WORD_PUZZLE_PRESETS,
  countCryptarithmUniqueLetters,
  defaultWordPuzzleState,
  validateWordPuzzleState,
  serializeWordPuzzle,
  parseWordPuzzle,
  buildWordPuzzleInvocation,
  wordPuzzleError,
} from './gamePuzzleWordContracts.js';
import {
  EXT_PUZZLE_SPECS,
  EXT_PUZZLE_PRESETS,
  ANDROID_MIDPOINTS,
  TAROT_MAJOR_ARCANA,
  PLAYING_CARD_SUITS,
  PLAYING_CARD_RANKS,
  PLAYING_CARD_SUIT_SYMBOLS,
  stepAndroidPattern,
  inspectAndroidPattern,
  generateCanonicalMagicSquare,
  inspectMagicSquare,
  toggleBiologyLifeCell,
  toggleMazeCell,
  inspectMaze,
  describeTarotCard,
  describePlayingCard,
  describeSetCardSvg,
  defaultExtPuzzleState,
  validateExtPuzzleState,
  serializeExtPuzzle,
  parseExtPuzzle,
  buildExtPuzzleInvocation,
  extPuzzleError,
} from './gamePuzzleExtContracts.js';

export {
  countCryptarithmUniqueLetters,
  ANDROID_MIDPOINTS,
  TAROT_MAJOR_ARCANA,
  PLAYING_CARD_SUITS,
  PLAYING_CARD_RANKS,
  PLAYING_CARD_SUIT_SYMBOLS,
  stepAndroidPattern,
  inspectAndroidPattern,
  generateCanonicalMagicSquare,
  inspectMagicSquare,
  toggleBiologyLifeCell,
  toggleMazeCell,
  inspectMaze,
  describeTarotCard,
  describePlayingCard,
  describeSetCardSvg,
};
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
const allowedKeys = (o, keys) => {
  if (!isRecord(o)) return false;
  return Object.keys(o).every(k => !RESERVED_KEYS.has(k) && keys.includes(k));
};

const FEEDBACK_STATES = ['absent', 'present', 'correct'];
const FEEDBACK_TO_CHAR = { absent: '.', present: 'Y', correct: 'G' };
const CHAR_TO_FEEDBACK = { '.': 'absent', Y: 'present', G: 'correct' };

export const PUZZLE_SPECS = Object.freeze({
  minesweeper: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'minesweeper',
    archetype: 'grid',
    serialization: 'minesweeper-rows',
    minRows: 2,
    maxRows: 24,
    minCols: 2,
    maxCols: 24,
    maxCells: 400,
    defaultRows: 5,
    defaultCols: 5,
    modeParameter: 'mode',
  }),
  fillapix: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'fillapix',
    archetype: 'grid',
    serialization: 'fillapix-rows',
    minRows: 2,
    maxRows: 30,
    minCols: 2,
    maxCols: 30,
    maxCells: 900,
    defaultRows: 5,
    defaultCols: 5,
    centerParameter: 'center',
  }),
  boggle: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'boggle',
    archetype: 'grid',
    serialization: 'boggle-rows',
    minRows: 2,
    maxRows: 8,
    minCols: 2,
    maxCols: 8,
    maxCells: 64,
    defaultRows: 4,
    defaultCols: 4,
    langParameter: 'lang',
    minParameter: 'min',
  }),
  wordsearch: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'wordsearch',
    archetype: 'grid-wordlist',
    serialization: 'wordsearch-doc',
    minRows: 2,
    maxRows: 20,
    minCols: 2,
    maxCols: 20,
    maxCells: 400,
    defaultRows: 5,
    defaultCols: 5,
  }),
  crossword: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'crossword',
    archetype: 'grid-wordlist',
    serialization: 'crossword-doc',
    minRows: 2,
    maxRows: 20,
    minCols: 2,
    maxCols: 20,
    maxCells: 400,
    defaultRows: 5,
    defaultCols: 5,
    reuseParameter: 'reuse',
  }),
  wordle: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'wordle',
    archetype: 'tile-feedback',
    serialization: 'wordle-lines',
    minLength: 2,
    maxLength: 12,
    defaultLength: 5,
    maxRows: 20,
    langParameter: 'lang',
  }),
  motus: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'motus',
    archetype: 'tile-feedback',
    serialization: 'motus-doc',
    minLength: 2,
    maxLength: 15,
    defaultLength: 5,
    maxRows: 20,
    langParameter: 'lang',
  }),
  mastermind: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'mastermind',
    archetype: 'peg-history',
    serialization: 'mastermind-lines',
    minLength: 1,
    maxLength: 6,
    defaultLength: 4,
    minColors: 2,
    maxColors: 8,
    maxSpace: 1000000,
    maxRows: 30,
  }),
  spellingbee: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'spellingbee',
    archetype: 'honeycomb-7',
    serialization: 'spellingbee-doc',
    totalLetters: 7,
    centerParameter: 'center',
    langParameter: 'lang',
  }),
  letterboxed: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'letterboxed',
    archetype: 'letterbox-square',
    serialization: 'letterboxed-sides',
    lettersPerSide: 3,
    sideOrder: ['top', 'left', 'right', 'bottom'],
    langParameter: 'lang',
  }),
  ...BOARD_PUZZLE_SPECS,
  ...WORD_PUZZLE_SPECS,
  ...Object.fromEntries(Object.entries(EXT_PUZZLE_SPECS).filter(([k]) => k !== 'set')),
});

export const PUZZLE_GAME_IDS = Object.freeze(Object.keys(PUZZLE_SPECS));

const isBoardGame = (game) => own(BOARD_PUZZLE_SPECS, game);
const isWordGame = (game) => own(WORD_PUZZLE_SPECS, game);
const isExtGame = (game) => game !== 'set' && own(EXT_PUZZLE_SPECS, game);

function resolveSpec(specOrGame) {
  if (typeof specOrGame === 'string') {
    const spec = PUZZLE_SPECS[specOrGame];
    if (!spec) fail('PUZZLE_GAME', 'Unsupported puzzle game: ' + specOrGame);
    return structuredClone(spec);
  }
  if (!isRecord(specOrGame) || !own(PUZZLE_SPECS, specOrGame.game)) fail('PUZZLE_SCHEMA', 'Invalid puzzle specification');
  const expected = PUZZLE_SPECS[specOrGame.game];
  if (specOrGame.version !== 1 || specOrGame.kind !== 'game-puzzle' || specOrGame.archetype !== expected.archetype || specOrGame.serialization !== expected.serialization) {
    fail('PUZZLE_SCHEMA', 'Puzzle specification mismatch for ' + specOrGame.game);
  }
  return structuredClone(expected);
}

export function gamePuzzleDeclaration(op) {
  const raw = op?.inputEditor;
  if (raw === undefined) return null;
  if (!isRecord(raw) || raw.version !== 1 || raw.kind !== 'game-puzzle' || typeof raw.game !== 'string' || !own(PUZZLE_SPECS, raw.game)) {
    fail('PUZZLE_SCHEMA', 'Invalid game puzzle editor declaration');
  }
  const canonical = PUZZLE_SPECS[raw.game];
  const keys = Object.keys(canonical);
  if (!allowedKeys(raw, keys) || raw.archetype !== canonical.archetype || raw.serialization !== canonical.serialization) {
    fail('PUZZLE_SCHEMA', 'Puzzle editor declaration does not match canonical contract for ' + raw.game);
  }
  for (const k of keys) {
    if (own(raw, k) && JSON.stringify(raw[k]) !== JSON.stringify(canonical[k])) {
      fail('PUZZLE_SCHEMA', `Invalid declaration field "${k}" for ${raw.game}`);
    }
  }
  for (const paramKeyField of [
    'modeParameter', 'centerParameter', 'langParameter', 'minParameter', 'reuseParameter',
    'ruleParameter', 'budgetParameter', 'regionsParameter',
    'discsParameter', 'fromParameter', 'toParameter',
    'sumParameter', 'lenParameter', 'exclParameter',
    'patParameter', 'rackParameter', 'lettersParameter',
    'outputParameter', 'targetParameter', 'numsParameter', 'fracParameter',
    'nParameter', 'seqParameter', 'gridParameter', 'stepsParameter',
    'widthParameter', 'heightParameter',
  ]) {
    if (canonical[paramKeyField]) {
      const p = op.params?.find(item => item.key === canonical[paramKeyField]);
      if (!p || p.sensitive) fail('PUZZLE_PARAMETER', `Missing or invalid public parameter "${canonical[paramKeyField]}"`);
    }
  }
  return structuredClone(canonical);
}

function normalizeDoc(text) {
  if (typeof text !== 'string' || !text.trim()) fail('PUZZLE_EMPTY', 'Paste puzzle input before importing');
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (source.length > PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Puzzle text exceeds 16 KiB');
  return source;
}

function splitSections(source) {
  const parts = source.split(/^\s*={3,}\s*$/m);
  const main = (parts[0] ?? '').trim();
  const tail = parts.length > 1 ? parts.slice(1).join('\n').trim() : null;
  return { main, tail };
}

function parseWordList(tail) {
  if (!tail) return [];
  return tail.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

function checkDimensions(spec, rows, cols) {
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) fail('PUZZLE_SIZE', 'Grid dimensions must be integers');
  if (rows < spec.minRows || rows > spec.maxRows || cols < spec.minCols || cols > spec.maxCols) {
    fail('PUZZLE_SIZE', `Grid dimensions must be ${spec.minRows}..${spec.maxRows} rows by ${spec.minCols}..${spec.maxCols} cols`);
  }
  if (rows * cols > spec.maxCells) fail('PUZZLE_SIZE', `Grid cell count must not exceed ${spec.maxCells}`);
}

function validateGridMatrix(spec, state) {
  checkDimensions(spec, state.rows, state.cols);
  if (!dense(state.cells) || state.cells.length !== state.rows || state.cells.some(r => !dense(r) || r.length !== state.cols)) {
    fail('PUZZLE_SHAPE', `Board must contain ${state.rows} rows of ${state.cols} cells`);
  }
}

function countCrosswordSlots(cells) {
  const R = cells.length, C = cells[0].length;
  let slots = 0;
  for (let r = 0; r < R; r++) {
    let run = 0;
    for (let c = 0; c <= C; c++) {
      if (c < C && cells[r][c] !== '#') run++;
      else { if (run >= 2) slots++; run = 0; }
    }
  }
  for (let c = 0; c < C; c++) {
    let run = 0;
    for (let r = 0; r <= R; r++) {
      if (r < R && cells[r][c] !== '#') run++;
      else { if (run >= 2) slots++; run = 0; }
    }
  }
  return slots;
}

function countGridNeighbors(R, C, r, c, cells, includeSelf, blockedChar) {
  let count = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!includeSelf && dr === 0 && dc === 0) continue;
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= R || nc >= C) continue;
    if (blockedChar && cells[nr][nc] === blockedChar) continue;
    count++;
  }
  return count;
}

export function validateState(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  if (isBoardGame(spec.game)) return validateBoardPuzzleState(spec.game, state, params);
  if (isWordGame(spec.game)) return validateWordPuzzleState(spec.game, state, params);
  if (isExtGame(spec.game)) return validateExtPuzzleState(spec.game, state, params);
  if (!isRecord(state) || state.version !== 1 || state.game !== spec.game) fail('PUZZLE_SCHEMA', 'Invalid puzzle state identity');

  if (spec.game === 'minesweeper') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells'])) fail('PUZZLE_SCHEMA', 'Invalid Minesweeper state keys');
    validateGridMatrix(spec, state);
    let clueCount = 0;
    for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
      const v = state.cells[r][c];
      if (typeof v !== 'string' || !/^(?:[0-8]|[.*#])$/.test(v)) fail('PUZZLE_CELL', `Cell (${r + 1},${c + 1}) must be '.', '*', '#', or '0'..'8'`);
      if (/^[0-8]$/.test(v)) {
        clueCount++;
        const avail = countGridNeighbors(state.rows, state.cols, r, c, state.cells, false, '#');
        if (Number(v) > avail) fail('PUZZLE_CELL', `Clue ${v} at (${r + 1},${c + 1}) exceeds open neighbor count (${avail})`);
      }
    }
    if (clueCount < 1) fail('PUZZLE_EMPTY', 'Minesweeper requires at least one numeric clue (0..8)');
    return state;
  }

  if (spec.game === 'fillapix') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells'])) fail('PUZZLE_SCHEMA', 'Invalid Fill-A-Pix state keys');
    validateGridMatrix(spec, state);
    const includeCenter = (params?.center ?? 'include') !== 'exclude';
    let clueCount = 0;
    for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
      const v = state.cells[r][c];
      if (typeof v !== 'string' || !/^(?:[0-9]|[.#])$/.test(v)) fail('PUZZLE_CELL', `Cell (${r + 1},${c + 1}) must be '.', '#', or '0'..'9'`);
      if (/^[0-9]$/.test(v)) {
        clueCount++;
        const maxWindow = countGridNeighbors(state.rows, state.cols, r, c, state.cells, includeCenter, null);
        if (Number(v) > maxWindow) fail('PUZZLE_CELL', `Clue ${v} at (${r + 1},${c + 1}) exceeds window size (${maxWindow})`);
      }
    }
    if (clueCount < 1) fail('PUZZLE_EMPTY', 'Fill-A-Pix requires at least one numeric clue (0..9)');
    return state;
  }

  if (spec.game === 'boggle') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Boggle state keys');
    validateGridMatrix(spec, state);
    for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
      const v = state.cells[r][c];
      if (typeof v !== 'string' || !/^[A-ZÀ-Ÿ]$/.test(v)) fail('PUZZLE_CELL', `Boggle cell (${r + 1},${c + 1}) must be a single uppercase letter`);
    }
    if (!dense(state.words) || state.words.length > 50000 || state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,64}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Optional Boggle words must be alphabetic words of length 2..64');
    }
    return state;
  }

  if (spec.game === 'wordsearch') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Word Search state keys');
    validateGridMatrix(spec, state);
    for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
      const v = state.cells[r][c];
      if (typeof v !== 'string' || !/^[0-9A-ZÀ-Ÿ]$/.test(v)) fail('PUZZLE_CELL', `Word Search cell (${r + 1},${c + 1}) must be a single letter or digit`);
    }
    if (!dense(state.words) || state.words.length < 1 || state.words.length > 500) {
      fail('PUZZLE_WORDS', 'Word Search requires 1..500 target words');
    }
    if (state.words.some(w => typeof w !== 'string' || !/^[0-9A-ZÀ-Ÿ]{2,40}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Each Word Search target must contain 2..40 letters or digits');
    }
    return state;
  }

  if (spec.game === 'crossword') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Crossword state keys');
    validateGridMatrix(spec, state);
    for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
      const v = state.cells[r][c];
      if (typeof v !== 'string' || !/^(?:[.#]|[A-Z])$/.test(v)) fail('PUZZLE_CELL', `Crossword cell (${r + 1},${c + 1}) must be '#', '.', or A..Z`);
    }
    if (countCrosswordSlots(state.cells) < 1) fail('PUZZLE_SHAPE', 'Crossword grid must contain at least one across or down slot of length >= 2');
    if (!dense(state.words) || state.words.length < 1 || state.words.length > 5000) {
      fail('PUZZLE_WORDS', 'Crossword requires 1..5000 candidate words');
    }
    if (state.words.some(w => typeof w !== 'string' || !/^[a-zA-Z]{2,20}$/.test(w))) {
      fail('PUZZLE_WORDS', 'Each Crossword candidate word must contain 2..20 ASCII letters');
    }
    return state;
  }

  if (spec.game === 'wordle') {
    if (!exactKeys(state, ['version', 'game', 'length', 'rows'])) fail('PUZZLE_SCHEMA', 'Invalid Wordle state keys');
    if (!Number.isInteger(state.length) || state.length < spec.minLength || state.length > spec.maxLength) {
      fail('PUZZLE_SIZE', `Wordle word length must be ${spec.minLength}..${spec.maxLength}`);
    }
    if (!dense(state.rows) || state.rows.length < 1 || state.rows.length > spec.maxRows) {
      fail('PUZZLE_SHAPE', `Wordle requires 1..${spec.maxRows} guess rows`);
    }
    for (let i = 0; i < state.rows.length; i++) {
      const row = state.rows[i];
      if (!exactKeys(row, ['guess', 'feedback'])) fail('PUZZLE_SCHEMA', `Wordle row ${i + 1} has invalid keys`);
      if (typeof row.guess !== 'string' || row.guess.length !== state.length || !/^[a-zà-ÿ]+$/i.test(row.guess)) {
        fail('PUZZLE_TOKEN', `Wordle row ${i + 1} guess must have ${state.length} letters`);
      }
      if (!dense(row.feedback) || row.feedback.length !== state.length || row.feedback.some(f => !FEEDBACK_STATES.includes(f))) {
        fail('PUZZLE_FEEDBACK', `Wordle row ${i + 1} feedback must have ${state.length} states (absent/present/correct)`);
      }
    }
    return state;
  }

  if (spec.game === 'motus') {
    if (!exactKeys(state, ['version', 'game', 'length', 'firstLetter', 'rows', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Motus state keys');
    if (!Number.isInteger(state.length) || state.length < spec.minLength || state.length > spec.maxLength) {
      fail('PUZZLE_SIZE', `Motus word length must be ${spec.minLength}..${spec.maxLength}`);
    }
    if (typeof state.firstLetter !== 'string' || !/^[a-zà-ÿ]$/i.test(state.firstLetter)) {
      fail('PUZZLE_TOKEN', 'Motus requires a single starting letter');
    }
    if (!dense(state.rows) || state.rows.length < 1 || state.rows.length > spec.maxRows) {
      fail('PUZZLE_SHAPE', `Motus requires 1..${spec.maxRows} guess rows`);
    }
    for (let i = 0; i < state.rows.length; i++) {
      const row = state.rows[i];
      if (!exactKeys(row, ['guess', 'feedback'])) fail('PUZZLE_SCHEMA', `Motus row ${i + 1} has invalid keys`);
      if (typeof row.guess !== 'string' || row.guess.length !== state.length || !/^[a-zà-ÿ]+$/i.test(row.guess)) {
        fail('PUZZLE_TOKEN', `Motus row ${i + 1} guess must have ${state.length} letters`);
      }
      if (!dense(row.feedback) || row.feedback.length !== state.length || row.feedback.some(f => !FEEDBACK_STATES.includes(f))) {
        fail('PUZZLE_FEEDBACK', `Motus row ${i + 1} feedback must have ${state.length} states (absent/present/correct)`);
      }
    }
    if (!dense(state.words) || state.words.length > 50000 || state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,30}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Optional Motus dictionary words must be alphabetic');
    }
    return state;
  }

  if (spec.game === 'mastermind') {
    if (!exactKeys(state, ['version', 'game', 'length', 'alphabet', 'rows'])) fail('PUZZLE_SCHEMA', 'Invalid Mastermind state keys');
    if (!Number.isInteger(state.length) || state.length < spec.minLength || state.length > spec.maxLength) {
      fail('PUZZLE_SIZE', `Mastermind code length must be ${spec.minLength}..${spec.maxLength}`);
    }
    if (!dense(state.alphabet) || state.alphabet.length < spec.minColors || state.alphabet.length > spec.maxColors) {
      fail('PUZZLE_SIZE', `Mastermind requires ${spec.minColors}..${spec.maxColors} peg colors`);
    }
    if (state.alphabet.some(c => typeof c !== 'string' || !/^[A-Z]$/.test(c))) {
      fail('PUZZLE_TOKEN', 'Mastermind color symbols must be single uppercase ASCII letters A..Z');
    }
    if (new Set(state.alphabet).size !== state.alphabet.length) fail('PUZZLE_DUPLICATE', 'Mastermind color symbols must be distinct');
    if (state.alphabet.length ** state.length > spec.maxSpace) fail('PUZZLE_LIMIT', 'Mastermind search space exceeds 1,000,000 combinations');
    if (!dense(state.rows) || state.rows.length < 1 || state.rows.length > spec.maxRows) {
      fail('PUZZLE_SHAPE', `Mastermind requires 1..${spec.maxRows} guess rows`);
    }
    const allowed = new Set(state.alphabet);
    for (let i = 0; i < state.rows.length; i++) {
      const row = state.rows[i];
      if (!exactKeys(row, ['guess', 'black', 'white'])) fail('PUZZLE_SCHEMA', `Mastermind row ${i + 1} has invalid keys`);
      if (!dense(row.guess) || row.guess.length !== state.length || row.guess.some(c => typeof c !== 'string' || !allowed.has(c))) {
        fail('PUZZLE_TOKEN', `Mastermind row ${i + 1} pegs must have length ${state.length} from the color alphabet`);
      }
      if (!Number.isInteger(row.black) || !Number.isInteger(row.white) || row.black < 0 || row.white < 0 || row.black + row.white > state.length) {
        fail('PUZZLE_FEEDBACK', `Mastermind row ${i + 1} exact/misplaced counts must be nonnegative and sum to <= ${state.length}`);
      }
    }
    return state;
  }

  if (spec.game === 'spellingbee') {
    if (!exactKeys(state, ['version', 'game', 'center', 'outer', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Spelling Bee state keys');
    if (typeof state.center !== 'string' || !/^[A-ZÀ-Ÿ]$/.test(state.center)) {
      fail('PUZZLE_CELL', 'Spelling Bee center must be a single uppercase letter');
    }
    if (!dense(state.outer) || state.outer.length !== 6 || state.outer.some(c => typeof c !== 'string' || !/^[A-ZÀ-Ÿ]$/.test(c))) {
      fail('PUZZLE_SHAPE', 'Spelling Bee requires exactly 6 outer uppercase letters');
    }
    if (new Set([state.center, ...state.outer]).size !== 7) {
      fail('PUZZLE_DUPLICATE', 'All 7 Spelling Bee honeycomb letters must be distinct');
    }
    if (!dense(state.words) || state.words.length > 50000 || state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,40}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Optional Spelling Bee words must be alphabetic');
    }
    return state;
  }

  if (spec.game === 'letterboxed') {
    if (!exactKeys(state, ['version', 'game', 'sides', 'words'])) fail('PUZZLE_SCHEMA', 'Invalid Letter Boxed state keys');
    if (!exactKeys(state.sides, ['top', 'right', 'bottom', 'left'])) fail('PUZZLE_SCHEMA', 'Letter Boxed sides must be top, right, bottom, left');
    const all = [];
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const letters = state.sides[side];
      if (!dense(letters) || letters.length !== 3 || letters.some(c => typeof c !== 'string' || !/^[A-ZÀ-Ÿ]$/.test(c))) {
        fail('PUZZLE_SHAPE', `Letter Boxed ${side} side must contain 3 uppercase letters`);
      }
      all.push(...letters);
    }
    if (new Set(all).size !== 12) fail('PUZZLE_DUPLICATE', 'All 12 Letter Boxed letters across the 4 sides must be distinct');
    if (!dense(state.words) || state.words.length > 50000 || state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,40}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Optional Letter Boxed words must be alphabetic');
    }
    return state;
  }

  fail('PUZZLE_GAME', 'Unsupported game');
}

export function serializeText(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  if (isBoardGame(spec.game)) return serializeBoardPuzzle(spec.game, state, params);
  if (isWordGame(spec.game)) return serializeWordPuzzle(spec.game, state, params);
  if (isExtGame(spec.game)) return serializeExtPuzzle(spec.game, state, params);
  validateState(spec, state, params);
  let out = '';

  if (spec.game === 'minesweeper' || spec.game === 'fillapix') {
    out = state.cells.map(row => row.join('')).join('\n');
  } else if (spec.game === 'boggle') {
    const grid = state.cells.map(row => row.join('')).join('\n');
    out = state.words.length ? `${grid}\n===\n${state.words.join('\n')}` : grid;
  } else if (spec.game === 'wordsearch' || spec.game === 'crossword') {
    out = `${state.cells.map(row => row.join('')).join('\n')}\n===\n${state.words.join('\n')}`;
  } else if (spec.game === 'wordle') {
    out = state.rows.map(r => `${r.guess.toLowerCase()}:${r.feedback.map(f => FEEDBACK_TO_CHAR[f]).join('')}`).join('\n');
  } else if (spec.game === 'motus') {
    const head = `${state.length} ${state.firstLetter.toLowerCase()}`;
    const body = state.rows.map(r => `${r.guess.toLowerCase()}:${r.feedback.map(f => FEEDBACK_TO_CHAR[f]).join('')}`).join('\n');
    out = state.words.length ? `${head}\n${body}\n===\n${state.words.join('\n')}` : `${head}\n${body}`;
  } else if (spec.game === 'mastermind') {
    const head = `${state.length} ${state.alphabet.join('')}`;
    const body = state.rows.map(r => `${r.guess.join('')}:${r.black},${r.white}`).join('\n');
    out = `${head}\n${body}`;
  } else if (spec.game === 'spellingbee') {
    const letters = (state.center + state.outer.join('')).toLowerCase();
    out = state.words.length ? `${letters}\n===\n${state.words.join('\n')}` : letters;
  } else if (spec.game === 'letterboxed') {
    // Field order matches legacy fieldPatches (top, left, right, bottom).
    const line = spec.sideOrder.map(s => state.sides[s].join('').toLowerCase()).join(' ');
    out = state.words.length ? `${line}\n===\n${state.words.join('\n')}` : line;
  }

  if (out.length > PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Serialized puzzle text exceeds 16 KiB');
  return out;
}

export function parseText(specOrGame, text, options = {}) {
  const spec = resolveSpec(specOrGame);
  if (isBoardGame(spec.game)) return parseBoardPuzzle(spec.game, text, options?.params || options);
  if (isWordGame(spec.game)) return parseWordPuzzle(spec.game, text, options);
  if (isExtGame(spec.game)) return parseExtPuzzle(spec.game, text, options);
  const source = normalizeDoc(text);
  const { main, tail } = splitSections(source);
  const params = options?.params || {};

  if (spec.game === 'minesweeper') {
    const lines = main.split('\n').map(l => l.replace(/[\s,]+/g, '')).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Minesweeper grid before importing');
    const cols = lines[0].length;
    if (lines.some(l => l.length !== cols)) fail('PUZZLE_SHAPE', 'All Minesweeper rows must have the same length');
    const cells = lines.map(l => [...l].map(ch => {
      if (/^[0-8]$/.test(ch)) return ch;
      if (/^[.?_]$/.test(ch)) return '.';
      if (/^[*Ff]$/.test(ch)) return '*';
      if (/^[#Xx]$/.test(ch)) return '#';
      fail('PUZZLE_TOKEN', `Unsupported Minesweeper symbol "${ch}"`);
    }));
    return validateState(spec, { version: 1, game: 'minesweeper', rows: cells.length, cols, cells }, params);
  }

  if (spec.game === 'fillapix') {
    const lines = main.split('\n').map(l => l.replace(/[\s,]+/g, '')).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Fill-A-Pix grid before importing');
    const cols = lines[0].length;
    if (lines.some(l => l.length !== cols)) fail('PUZZLE_SHAPE', 'All Fill-A-Pix rows must have the same length');
    const cells = lines.map(l => [...l].map(ch => {
      if (/^[0-9]$/.test(ch)) return ch;
      if (/^[.?_]$/.test(ch)) return '.';
      if (/^[#Xx]$/.test(ch)) return '#';
      fail('PUZZLE_TOKEN', `Unsupported Fill-A-Pix symbol "${ch}"`);
    }));
    return validateState(spec, { version: 1, game: 'fillapix', rows: cells.length, cols, cells }, params);
  }

  if (spec.game === 'boggle') {
    const lines = main.split('\n').map(l => l.replace(/[\s,]+/g, '').toUpperCase()).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Boggle grid before importing');
    const cols = lines[0].length;
    if (lines.some(l => l.length !== cols)) fail('PUZZLE_SHAPE', 'All Boggle rows must have the same length');
    const cells = lines.map(l => [...l]);
    const words = parseWordList(tail).map(w => w.toLowerCase());
    return validateState(spec, { version: 1, game: 'boggle', rows: cells.length, cols, cells, words }, params);
  }

  if (spec.game === 'wordsearch') {
    if (tail === null) fail('PUZZLE_WORDS', 'Word Search requires a === separator followed by target words');
    const lines = main.split('\n').map(l => l.replace(/[\s,]+/g, '').toUpperCase()).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Word Search grid before importing');
    const cols = lines[0].length;
    if (lines.some(l => l.length !== cols)) fail('PUZZLE_SHAPE', 'All Word Search rows must have the same length');
    const cells = lines.map(l => [...l]);
    const words = tail.split(/[\r\n,;]+/).map(w => w.trim().toUpperCase()).filter(Boolean);
    return validateState(spec, { version: 1, game: 'wordsearch', rows: cells.length, cols, cells, words }, params);
  }

  if (spec.game === 'crossword') {
    if (tail === null) fail('PUZZLE_WORDS', 'Crossword requires a === separator followed by candidate words');
    const lines = main.split('\n').map(l => l.replace(/[\s,]+/g, '')).filter(Boolean);
    if (!lines.length) fail('PUZZLE_EMPTY', 'Paste a Crossword grid before importing');
    const cols = lines[0].length;
    if (lines.some(l => l.length !== cols)) fail('PUZZLE_SHAPE', 'All Crossword rows must have the same length');
    const cells = lines.map(l => [...l].map(ch => (ch === '#' || ch === '.' ? ch : ch.toUpperCase())));
    const words = tail.split(/[\r\n,;]+/).map(w => w.trim().toUpperCase()).filter(Boolean);
    return validateState(spec, { version: 1, game: 'crossword', rows: cells.length, cols, cells, words }, params);
  }

  if (spec.game === 'wordle') {
    const lines = source.split('\n').map(l => l.trim()).filter(Boolean);
    const rows = lines.map(line => {
      const m = line.replace(/\s+/g, '').match(/^([a-zà-ÿ]+):([GY.]+)$/i);
      if (!m) fail('PUZZLE_TOKEN', `Invalid Wordle row "${line}"; expected word:GY...`);
      if (m[1].length !== m[2].length) fail('PUZZLE_SHAPE', `Guess and feedback lengths differ in "${line}"`);
      return {
        guess: m[1].toLowerCase(),
        feedback: [...m[2].toUpperCase()].map(ch => CHAR_TO_FEEDBACK[ch]),
      };
    });
    const length = rows[0].guess.length;
    return validateState(spec, { version: 1, game: 'wordle', length, rows }, params);
  }

  if (spec.game === 'motus') {
    const lines = main.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) fail('PUZZLE_SHAPE', 'Motus requires a "<length> <firstLetter>" header and at least one feedback row');
    const hm = lines[0].match(/^(\d+)\s+([a-zà-ÿ])$/i);
    if (!hm) fail('PUZZLE_TOKEN', 'Motus first line must be "<length> <firstLetter>" (e.g. 5 c)');
    const length = Number(hm[1]);
    const firstLetter = hm[2].toLowerCase();
    const rows = lines.slice(1).map(line => {
      const m = line.replace(/\s+/g, '').match(/^([a-zà-ÿ]+):([GY.]+)$/i);
      if (!m) fail('PUZZLE_TOKEN', `Invalid Motus row "${line}"; expected guess:GY...`);
      if (m[1].length !== length || m[2].length !== length) fail('PUZZLE_SHAPE', `Motus row "${line}" must have length ${length}`);
      return {
        guess: m[1].toLowerCase(),
        feedback: [...m[2].toUpperCase()].map(ch => CHAR_TO_FEEDBACK[ch]),
      };
    });
    const words = parseWordList(tail).map(w => w.toLowerCase());
    return validateState(spec, { version: 1, game: 'motus', length, firstLetter, rows, words }, params);
  }

  if (spec.game === 'mastermind') {
    const lines = main.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) fail('PUZZLE_SHAPE', 'Mastermind requires a "<length> <alphabet>" header and at least one turn row');
    const hm = lines[0].match(/^(\d+)\s+([A-Za-z]+)$/);
    if (!hm) fail('PUZZLE_TOKEN', 'Mastermind first line must be "<length> <alphabet>" (e.g. 4 RGBYOP)');
    const length = Number(hm[1]);
    const alphabet = [...hm[2].toUpperCase()];
    const rows = lines.slice(1).map(line => {
      const m = line.replace(/\s+/g, '').match(/^([A-Za-z]+):(\d+)[,;](\d+)$/);
      if (!m) fail('PUZZLE_TOKEN', `Invalid Mastermind row "${line}"; expected GUESS:black,white`);
      return {
        guess: [...m[1].toUpperCase()],
        black: Number(m[2]),
        white: Number(m[3]),
      };
    });
    return validateState(spec, { version: 1, game: 'mastermind', length, alphabet, rows }, params);
  }

  if (spec.game === 'spellingbee') {
    const firstLine = main.split('\n').map(l => l.trim()).filter(Boolean)[0] || '';
    const letters = [...firstLine.toUpperCase().replace(/[^A-ZÀ-Ÿ]/g, '')];
    if (letters.length !== 7) fail('PUZZLE_SHAPE', 'Spelling Bee requires exactly 7 letters (1 center + 6 outer)');
    const unique = [...new Set(letters)];
    if (unique.length !== 7) fail('PUZZLE_DUPLICATE', 'All 7 Spelling Bee letters must be distinct');
    const paramCenter = typeof options.center === 'string' ? options.center.trim().toUpperCase() : '';
    let center = unique[0];
    if (paramCenter) {
      if (!unique.includes(paramCenter)) fail('PUZZLE_PARAMETER', 'Center parameter must be one of the 7 honeycomb letters');
      center = paramCenter;
    }
    const outer = unique.filter(c => c !== center);
    const words = parseWordList(tail).map(w => w.toLowerCase());
    return validateState(spec, { version: 1, game: 'spellingbee', center, outer, words }, params);
  }

  if (spec.game === 'letterboxed') {
    const firstLine = main.split('\n').map(l => l.trim()).filter(Boolean)[0] || '';
    const groups = firstLine.split(/[\s,;/]+/).filter(Boolean).map(s => [...s.toUpperCase().replace(/[^A-ZÀ-Ÿ]/g, '')]);
    if (groups.length !== 4 || groups.some(g => g.length !== 3)) {
      fail('PUZZLE_SHAPE', 'Letter Boxed requires 4 space-separated sides of 3 letters each');
    }
    // Field order matches fieldPatches: top, left, right, bottom.
    const sides = {
      top: groups[0],
      left: groups[1],
      right: groups[2],
      bottom: groups[3],
    };
    const words = parseWordList(tail).map(w => w.toLowerCase());
    return validateState(spec, { version: 1, game: 'letterboxed', sides, words }, params);
  }

  fail('PUZZLE_GAME', 'Unsupported game');
}

export function createBlankState(specOrGame, options = {}) {
  const spec = resolveSpec(specOrGame);
  if (isBoardGame(spec.game)) return defaultBoardPuzzleState(spec.game, options?.params || options);
  if (isWordGame(spec.game)) return defaultWordPuzzleState(spec.game);
  if (isExtGame(spec.game)) return defaultExtPuzzleState(spec.game, options);
  if (spec.game === 'minesweeper' || spec.game === 'fillapix') {
    const rows = options.rows ?? spec.defaultRows;
    const cols = options.cols ?? spec.defaultCols;
    checkDimensions(spec, rows, cols);
    const cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => '.'));
    cells[0][0] = '0';
    return { version: 1, game: spec.game, rows, cols, cells };
  }
  if (spec.game === 'boggle') {
    const rows = options.rows ?? spec.defaultRows;
    const cols = options.cols ?? spec.defaultCols;
    checkDimensions(spec, rows, cols);
    const cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 'A'));
    return { version: 1, game: 'boggle', rows, cols, cells, words: [] };
  }
  if (spec.game === 'wordsearch') {
    const rows = options.rows ?? spec.defaultRows;
    const cols = options.cols ?? spec.defaultCols;
    checkDimensions(spec, rows, cols);
    const cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 'A'));
    return { version: 1, game: 'wordsearch', rows, cols, cells, words: ['AA'] };
  }
  if (spec.game === 'crossword') {
    const rows = options.rows ?? spec.defaultRows;
    const cols = options.cols ?? spec.defaultCols;
    checkDimensions(spec, rows, cols);
    const cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => '.'));
    return { version: 1, game: 'crossword', rows, cols, cells, words: ['AA'] };
  }
  if (spec.game === 'wordle') {
    const length = options.length ?? spec.defaultLength;
    if (!Number.isInteger(length) || length < spec.minLength || length > spec.maxLength) fail('PUZZLE_SIZE', 'Unsupported Wordle length');
    return {
      version: 1,
      game: 'wordle',
      length,
      rows: [{ guess: 'a'.repeat(length), feedback: Array.from({ length }, () => 'absent') }],
    };
  }
  if (spec.game === 'motus') {
    const length = options.length ?? spec.defaultLength;
    if (!Number.isInteger(length) || length < spec.minLength || length > spec.maxLength) fail('PUZZLE_SIZE', 'Unsupported Motus length');
    const first = String(options.firstLetter || 'c').toLowerCase();
    return {
      version: 1,
      game: 'motus',
      length,
      firstLetter: first,
      rows: [{ guess: first + 'a'.repeat(length - 1), feedback: ['correct', ...Array.from({ length: length - 1 }, () => 'absent')] }],
      words: [],
    };
  }
  if (spec.game === 'mastermind') {
    const length = options.length ?? spec.defaultLength;
    const alphabet = options.alphabet ? [...options.alphabet] : ['R', 'G', 'B', 'Y', 'O', 'P'];
    return validateState(spec, {
      version: 1,
      game: 'mastermind',
      length,
      alphabet,
      rows: [{ guess: Array.from({ length }, () => alphabet[0]), black: 0, white: 0 }],
    });
  }
  if (spec.game === 'spellingbee') {
    return { version: 1, game: 'spellingbee', center: 'A', outer: ['B', 'C', 'D', 'E', 'F', 'G'], words: [] };
  }
  if (spec.game === 'letterboxed') {
    return {
      version: 1,
      game: 'letterboxed',
      sides: { top: ['A', 'B', 'C'], right: ['D', 'E', 'F'], bottom: ['G', 'H', 'I'], left: ['J', 'K', 'L'] },
      words: [],
    };
  }
  fail('PUZZLE_GAME', 'Unsupported game');
}

const EXAMPLES = {
  minesweeper: [
    () => ({
      version: 1,
      game: 'minesweeper',
      rows: 5,
      cols: 5,
      cells: [
        ['1', '.', '1', '0', '0'],
        ['1', '2', '2', '1', '0'],
        ['0', '1', '.', '1', '0'],
        ['0', '1', '1', '1', '0'],
        ['0', '0', '0', '0', '0'],
      ],
    }),
    () => ({
      version: 1,
      game: 'minesweeper',
      rows: 4,
      cols: 4,
      cells: [
        ['1', '.', '1', '.'],
        ['1', '2', '2', '1'],
        ['0', '1', '*', '1'],
        ['0', '1', '1', '1'],
      ],
    }),
  ],
  fillapix: [
    () => ({
      version: 1,
      game: 'fillapix',
      rows: 3,
      cols: 3,
      cells: [
        ['3', '.', '3'],
        ['.', '5', '.'],
        ['1', '.', '1'],
      ],
    }),
    () => ({
      version: 1,
      game: 'fillapix',
      rows: 5,
      cols: 5,
      cells: [
        ['.', '2', '.', '2', '.'],
        ['2', '4', '5', '4', '2'],
        ['.', '5', '.', '5', '.'],
        ['2', '4', '5', '4', '2'],
        ['.', '2', '.', '2', '.'],
      ],
    }),
  ],
  boggle: [
    () => ({
      version: 1,
      game: 'boggle',
      rows: 4,
      cols: 4,
      cells: [
        ['C', 'A', 'T', 'S'],
        ['R', 'E', 'A', 'D'],
        ['B', 'L', 'O', 'G'],
        ['M', 'I', 'N', 'E'],
      ],
      words: [],
    }),
    () => ({
      version: 1,
      game: 'boggle',
      rows: 5,
      cols: 5,
      cells: [
        ['S', 'T', 'A', 'R', 'S'],
        ['P', 'L', 'A', 'N', 'E'],
        ['C', 'O', 'D', 'E', 'S'],
        ['T', 'R', 'A', 'I', 'N'],
        ['B', 'O', 'A', 'R', 'D'],
      ],
      words: [],
    }),
  ],
  wordsearch: [
    () => ({
      version: 1,
      game: 'wordsearch',
      rows: 5,
      cols: 5,
      cells: [
        ['C', 'A', 'T', 'X', 'Z'],
        ['D', 'O', 'G', 'R', 'Y'],
        ['B', 'I', 'R', 'D', 'K'],
        ['F', 'I', 'S', 'H', 'M'],
        ['S', 'T', 'A', 'R', 'P'],
      ],
      words: ['CAT', 'DOG', 'STAR', 'BIRD', 'FISH'],
    }),
    () => ({
      version: 1,
      game: 'wordsearch',
      rows: 4,
      cols: 4,
      cells: [
        ['W', 'O', 'R', 'D'],
        ['A', 'P', 'A', 'I'],
        ['V', 'E', 'T', 'C'],
        ['E', 'S', 'T', 'E'],
      ],
      words: ['WORD', 'WAVE', 'DICE', 'RAT'],
    }),
  ],
  crossword: [
    () => ({
      version: 1,
      game: 'crossword',
      rows: 3,
      cols: 3,
      cells: [
        ['C', '.', '.'],
        ['.', '#', '.'],
        ['.', '.', '.'],
      ],
      words: ['CAT', 'CAR', 'RAT', 'TOT'],
    }),
    () => ({
      version: 1,
      game: 'crossword',
      rows: 4,
      cols: 4,
      cells: [
        ['.', '.', '.', '#'],
        ['.', '#', '.', '.'],
        ['.', '.', '#', '.'],
        ['#', '.', '.', '.'],
      ],
      words: ['BOG', 'OH', 'DO', 'NET', 'BED', 'ON', 'GO', 'HAT'],
    }),
  ],
  wordle: [
    () => ({
      version: 1,
      game: 'wordle',
      length: 5,
      rows: [
        { guess: 'stare', feedback: ['absent', 'absent', 'present', 'absent', 'present'] },
        { guess: 'panel', feedback: ['absent', 'correct', 'present', 'correct', 'absent'] },
      ],
    }),
    () => ({
      version: 1,
      game: 'wordle',
      length: 5,
      rows: [
        { guess: 'crane', feedback: ['correct', 'present', 'correct', 'absent', 'absent'] },
      ],
    }),
  ],
  motus: [
    () => ({
      version: 1,
      game: 'motus',
      length: 5,
      firstLetter: 'c',
      rows: [
        { guess: 'crane', feedback: ['correct', 'absent', 'present', 'absent', 'absent'] },
      ],
      words: [],
    }),
    () => ({
      version: 1,
      game: 'motus',
      length: 6,
      firstLetter: 'p',
      rows: [
        { guess: 'planet', feedback: ['correct', 'absent', 'present', 'absent', 'present', 'absent'] },
      ],
      words: [],
    }),
  ],
  mastermind: [
    () => ({
      version: 1,
      game: 'mastermind',
      length: 4,
      alphabet: ['R', 'G', 'B', 'Y', 'O', 'P'],
      rows: [
        { guess: ['R', 'G', 'B', 'Y'], black: 1, white: 1 },
        { guess: ['R', 'O', 'P', 'G'], black: 2, white: 0 },
      ],
    }),
    () => ({
      version: 1,
      game: 'mastermind',
      length: 3,
      alphabet: ['R', 'G', 'B', 'Y'],
      rows: [
        { guess: ['R', 'G', 'B'], black: 2, white: 0 },
        { guess: ['R', 'Y', 'B'], black: 1, white: 0 },
      ],
    }),
  ],
  spellingbee: [
    () => ({
      version: 1,
      game: 'spellingbee',
      center: 'A',
      outer: ['C', 'E', 'L', 'P', 'S', 'T'],
      words: [],
    }),
    () => ({
      version: 1,
      game: 'spellingbee',
      center: 'O',
      outer: ['B', 'D', 'N', 'R', 'S', 'W'],
      words: [],
    }),
  ],
  letterboxed: [
    () => ({
      version: 1,
      game: 'letterboxed',
      sides: {
        top: ['T', 'L', 'A'],
        right: ['B', 'N', 'E'],
        bottom: ['O', 'I', 'R'],
        left: ['S', 'C', 'D'],
      },
      words: [],
    }),
    () => ({
      version: 1,
      game: 'letterboxed',
      sides: {
        top: ['R', 'M', 'E'],
        right: ['W', 'C', 'L'],
        bottom: ['A', 'O', 'G'],
        left: ['I', 'T', 'P'],
      },
      words: [],
    }),
  ],
};

export function exampleState(specOrGame, variant = 0) {
  const spec = resolveSpec(specOrGame);
  if (isBoardGame(spec.game)) {
    const list = BOARD_PUZZLE_PRESETS[spec.game] || [];
    if (!list.length) return defaultBoardPuzzleState(spec.game);
    const idx = Number.isInteger(variant) && variant >= 0 && variant < list.length ? variant : 0;
    const item = list[idx];
    return typeof item === 'function' ? item() : structuredClone(item.state || item);
  }
  if (isWordGame(spec.game)) {
    const list = WORD_PUZZLE_PRESETS[spec.game] || [];
    if (!list.length) return defaultWordPuzzleState(spec.game);
    const idx = Number.isInteger(variant) && variant >= 0 && variant < list.length ? variant : 0;
    const item = list[idx];
    return typeof item === 'function' ? item() : structuredClone(item.state || item);
  }
  if (isExtGame(spec.game)) {
    const list = EXT_PUZZLE_PRESETS[spec.game] || [];
    if (!list.length) return defaultExtPuzzleState(spec.game);
    const idx = Number.isInteger(variant) && variant >= 0 && variant < list.length ? variant : 0;
    const item = list[idx];
    return typeof item === 'function' ? item() : structuredClone(item.state || item);
  }
  const list = EXAMPLES[spec.game];
  const idx = Number.isInteger(variant) && variant >= 0 && variant < list.length ? variant : 0;
  return list[idx]();
}

export function cycleGridCell(specOrGame, state, row, col) {
  const spec = resolveSpec(specOrGame);
  const next = structuredClone(state);
  if (spec.game === 'minesweeper' || spec.game === 'fillapix' || spec.game === 'fillapix-e2' || spec.game === 'crossword') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= state.rows || col >= state.cols) {
      fail('PUZZLE_POSITION', 'Cell is outside the board');
    }
    const cur = next.cells[row][col];
    if (spec.game === 'minesweeper') {
      const order = ['.', '0', '1', '2', '3', '4', '5', '6', '7', '8', '*', '#'];
      next.cells[row][col] = order[(order.indexOf(cur) + 1) % order.length];
    } else if (spec.game === 'fillapix') {
      const order = ['.', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '#'];
      next.cells[row][col] = order[(order.indexOf(cur) + 1) % order.length];
    } else if (spec.game === 'fillapix-e2') {
      const order = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
      next.cells[row][col] = order[(order.indexOf(cur) + 1) % order.length];
    } else {
      next.cells[row][col] = cur === '.' ? '#' : '.';
    }
    return next;
  }
  if (spec.game === 'wordle' || spec.game === 'motus') {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= state.rows.length || col >= state.length) {
      fail('PUZZLE_POSITION', 'Tile is outside the feedback table');
    }
    const cur = next.rows[row].feedback[col];
    next.rows[row].feedback[col] = FEEDBACK_STATES[(FEEDBACK_STATES.indexOf(cur) + 1) % FEEDBACK_STATES.length];
    return next;
  }
  fail('PUZZLE_GAME', 'Cell cycling is not defined for ' + spec.game);
}

export function buildInvocation(op, state, params = {}) {
  const spec = gamePuzzleDeclaration(op);
  if (!spec) fail('PUZZLE_SCHEMA', 'Operation has no game-puzzle inputEditor declaration');
  if (isWordGame(spec.game)) return buildWordPuzzleInvocation(op, state, params);
  if (isExtGame(spec.game)) return buildExtPuzzleInvocation(op, state, params);
  const mergedParams = {};
  for (const p of op.params || []) {
    if (p.default !== undefined) mergedParams[p.key] = p.default;
  }
  if (isRecord(params)) {
    for (const [k, v] of Object.entries(params)) {
      if (!RESERVED_KEYS.has(k) && v !== undefined) mergedParams[k] = v;
    }
  }
  if (spec.game === 'spellingbee') {
    mergedParams.center = state.center.toLowerCase();
  }
  if (spec.game === 'sudoku-regions-e2' && Array.isArray(state.regions)) {
    mergedParams.regions = state.regions.map(row => row.join('')).join('\n');
  }

  validateState(spec, state, mergedParams);
  const text = serializeText(spec, state, mergedParams);

  let fields = {};
  let input = text;
  if (spec.game === 'letterboxed' && Array.isArray(op.fields) && state.words.length === 0) {
    fields = {
      top: state.sides.top.join('').toLowerCase(),
      left: state.sides.left.join('').toLowerCase(),
      right: state.sides.right.join('').toLowerCase(),
      bottom: state.sides.bottom.join('').toLowerCase(),
    };
    input = '';
  } else if (spec.game === 'set' && Array.isArray(op.fields) && Array.isArray(state.cards) && state.cards.length <= op.fields.length) {
    for (let i = 0; i < op.fields.length; i++) {
      const c = state.cards[i];
      fields[op.fields[i].key] = c ? `${c.count}${c.color}${c.shape}${c.shading}` : '';
    }
    input = '';
  }

  const requestFields = Object.fromEntries(
    Object.entries(fields).map(([k, value]) => [k, { kind: 'text', value }])
  );
  const invocation = {
    schemaVersion: 1,
    opId: op.id,
    direction: 'run',
    inputKind: 'text',
    input,
    fields: requestFields,
    params: structuredClone(mergedParams),
  };
  const call = {
    opId: op.id,
    direction: 'run',
    input: text,
    params: structuredClone(mergedParams),
  };
  return { text, params: structuredClone(mergedParams), fields, invocation, call };
}

export function puzzleError(error, locale = 'en') {
  if (locale !== 'zh') return error?.message || String(error);
  const wordMsg = wordPuzzleError(error, locale);
  if (wordMsg && wordMsg !== (error?.message || String(error))) return wordMsg;
  const extMsg = extPuzzleError(error, locale);
  if (extMsg && extMsg !== (error?.message || String(error))) return extMsg;
  const map = {
    PUZZLE_SCHEMA: '谜题状态结构或声明格式无效。',
    PUZZLE_GAME: '不支持此谜题编辑器类型。',
    PUZZLE_EMPTY: '谜题输入为空，或缺少必要数字线索。',
    PUZZLE_LIMIT: '谜题文本或搜索规模超出限制（上限 16 KiB / 1e6）。',
    PUZZLE_SHAPE: '行列尺寸、槽位或拼写长度不符合规则。',
    PUZZLE_SIZE: '棋盘或词长超出支持的尺寸范围。',
    PUZZLE_CELL: '存在非法格值，或数字线索超出邻域格数上限。',
    PUZZLE_TOKEN: '输入中包含非法字符或行格式不匹配。',
    PUZZLE_DUPLICATE: '字母或颜色存在重复，必须互不相同。',
    PUZZLE_FEEDBACK: '反馈状态或黑白计数非法。',
    PUZZLE_WORDS: '词表格式无效，或缺少 === 后的词表。',
    PUZZLE_PARAMETER: '参数值与盘面设置冲突或非法。',
    PUZZLE_POSITION: '目标格子坐标超出范围。',
  };
  return map[error?.code] || error?.message || String(error);
}
