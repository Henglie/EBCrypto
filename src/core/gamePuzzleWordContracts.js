// Pure-JS interactive puzzle editor contracts for word, logic, number, and card solvers.
// Zero DOM, UI, registry, search, network, or solver dependencies.

export const WORD_PUZZLE_TEXT_LIMIT = 16384;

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

const HANOI_PEGS = Object.freeze(['A', 'B', 'C']);
const KAKURO_DIGITS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9]);
const CARD_RANKS = Object.freeze(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);
const CARD_SUITS = Object.freeze(['S', 'H', 'D', 'C']);
const SUIT_TO_SYM = Object.freeze({ S: '♠', H: '♥', D: '♦', C: '♣' });
const SYM_TO_SUIT = Object.freeze({ '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' });
const RANK_ALIAS = Object.freeze({ '1': 'A', V: 'J', D: 'Q', R: 'K' });

export const WORD_PUZZLE_SPECS = Object.freeze({
  cryptarithm: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'cryptarithm',
    archetype: 'equation-builder',
    serialization: 'cryptarithm-equation',
    operators: Object.freeze(['+', '-']),
    minTerms: 2,
    maxTerms: 10,
    maxWordLength: 15,
    maxUniqueLetters: 10,
    maxEquationLength: 512,
  }),
  hanoi: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'hanoi',
    archetype: 'hanoi-pegs',
    serialization: 'hanoi-params',
    minDiscs: 1,
    maxDiscs: 20,
    defaultDiscs: 3,
    pegs: HANOI_PEGS,
    discsParameter: 'n',
    fromParameter: 'from',
    toParameter: 'to',
  }),
  'kakuro-combo': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'kakuro-combo',
    archetype: 'kakuro-pad',
    serialization: 'kakuro-params',
    minSum: 1,
    maxSum: 45,
    minLen: 1,
    maxLen: 9,
    digits: KAKURO_DIGITS,
    sumParameter: 'sum',
    lenParameter: 'len',
    exclParameter: 'excl',
  }),
  pendu: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'pendu',
    archetype: 'pattern-slots',
    serialization: 'pendu-pattern',
    minLength: 2,
    maxLength: 12,
    defaultLength: 6,
    langParameter: 'lang',
    patParameter: 'pat',
  }),
  scrabble: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'scrabble',
    archetype: 'letter-rack',
    serialization: 'scrabble-rack',
    minTiles: 2,
    maxTiles: 12,
    maxWildcards: 2,
    allowWildcards: true,
    allowAccents: false,
    langParameter: 'lang',
    rackParameter: 'rack',
  }),
  longest: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'longest',
    archetype: 'letter-rack',
    serialization: 'longest-rack',
    minTiles: 3,
    maxTiles: 15,
    maxWildcards: 0,
    allowWildcards: false,
    allowAccents: true,
    langParameter: 'lang',
    lettersParameter: 'letters',
  }),
  wordfind: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'wordfind',
    archetype: 'letter-rack',
    serialization: 'wordfind-doc',
    minTiles: 2,
    maxTiles: 15,
    maxWildcards: 2,
    allowWildcards: true,
    allowAccents: true,
    supportsLengths: true,
    supportsWords: true,
    langParameter: 'lang',
  }),
  card: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'card',
    archetype: 'card-picker',
    serialization: 'card-token',
    ranks: CARD_RANKS,
    suits: CARD_SUITS,
    suitSymbols: SUIT_TO_SYM,
    modeParameter: 'mode',
  }),
});

export const WORD_PUZZLE_GAME_IDS = Object.freeze(Object.keys(WORD_PUZZLE_SPECS));

export const WORD_PUZZLE_OP_MAP = Object.freeze({
  cryptarithm: 'dcode-extras-2026-10/game-cryptarithm',
  hanoi: 'dcode-extras-2026-10/game-hanoi',
  'kakuro-combo': 'dcode-extras-2026-10/game-kakuro',
  pendu: 'dcode-extras-2026-10/lex-pendu',
  scrabble: 'dcode-extras-2026-10/lex-scrabble',
  longest: 'dcode-extras-2026-10/lex-longest',
  wordfind: 'dcode-extras-2026-10/d3-wordfind',
  card: 'dcode-extras-2026-10/d3-card',
});

function resolveSpec(specOrGame) {
  if (typeof specOrGame === 'string') {
    const spec = WORD_PUZZLE_SPECS[specOrGame];
    if (!spec) fail('PUZZLE_GAME', 'Unsupported word puzzle game: ' + specOrGame);
    return structuredClone(spec);
  }
  if (!isRecord(specOrGame) || !own(WORD_PUZZLE_SPECS, specOrGame.game)) {
    fail('PUZZLE_SCHEMA', 'Invalid word puzzle specification');
  }
  const expected = WORD_PUZZLE_SPECS[specOrGame.game];
  if (
    specOrGame.version !== 1
    || specOrGame.kind !== 'game-puzzle'
    || specOrGame.archetype !== expected.archetype
    || specOrGame.serialization !== expected.serialization
  ) {
    fail('PUZZLE_SCHEMA', 'Word puzzle specification mismatch for ' + specOrGame.game);
  }
  return structuredClone(expected);
}

export function wordPuzzleDeclaration(op) {
  const raw = op?.inputEditor;
  if (raw === undefined) return null;
  if (!isRecord(raw) || raw.version !== 1 || raw.kind !== 'game-puzzle' || typeof raw.game !== 'string' || !own(WORD_PUZZLE_SPECS, raw.game)) {
    fail('PUZZLE_SCHEMA', 'Invalid word puzzle editor declaration');
  }
  const canonical = WORD_PUZZLE_SPECS[raw.game];
  const keys = Object.keys(canonical);
  if (!allowedKeys(raw, keys) || raw.archetype !== canonical.archetype || raw.serialization !== canonical.serialization) {
    fail('PUZZLE_SCHEMA', 'Word puzzle declaration does not match canonical contract for ' + raw.game);
  }
  for (const k of keys) {
    if (own(raw, k) && JSON.stringify(raw[k]) !== JSON.stringify(canonical[k])) {
      fail('PUZZLE_SCHEMA', `Invalid declaration field "${k}" for ${raw.game}`);
    }
  }
  const paramFields = [
    'modeParameter', 'langParameter', 'discsParameter', 'fromParameter', 'toParameter',
    'sumParameter', 'lenParameter', 'exclParameter', 'patParameter', 'rackParameter', 'lettersParameter',
  ];
  for (const paramKeyField of paramFields) {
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
  if (source.length > WORD_PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Puzzle text exceeds 16 KiB');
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

export function countCryptarithmUniqueLetters(state) {
  if (!isRecord(state) || !dense(state.terms) || typeof state.result !== 'string') return 0;
  return new Set([...state.terms.join(''), ...state.result].filter(c => /^[A-Z]$/.test(c))).size;
}

export function validateWordPuzzleState(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  if (!isRecord(state) || state.version !== 1 || state.game !== spec.game) {
    fail('PUZZLE_SCHEMA', 'Invalid puzzle state identity');
  }

  if (spec.game === 'cryptarithm') {
    if (!exactKeys(state, ['version', 'game', 'terms', 'operator', 'result'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Cryptarithm state keys');
    }
    if (!spec.operators.includes(state.operator)) {
      fail('PUZZLE_TOKEN', 'Cryptarithm operator must be "+" or "-"');
    }
    if (!dense(state.terms) || state.terms.length < spec.minTerms || state.terms.length > spec.maxTerms) {
      fail('PUZZLE_SHAPE', `Cryptarithm requires ${spec.minTerms}..${spec.maxTerms} left-hand terms`);
    }
    for (let i = 0; i < state.terms.length; i++) {
      const term = state.terms[i];
      if (typeof term !== 'string' || !/^[A-Z]{1,15}$/.test(term)) {
        fail('PUZZLE_TOKEN', `Cryptarithm term ${i + 1} must be 1..15 uppercase ASCII letters`);
      }
    }
    if (typeof state.result !== 'string' || !/^[A-Z]{1,15}$/.test(state.result)) {
      fail('PUZZLE_TOKEN', 'Cryptarithm result must be 1..15 uppercase ASCII letters');
    }
    let sumBound = 0;
    for (const term of state.terms) {
      const bound = 10 ** term.length - 1;
      if (bound > Number.MAX_SAFE_INTEGER - sumBound) {
        fail('PUZZLE_LIMIT', 'Cryptarithm term bounds exceed exact integer precision');
      }
      sumBound += bound;
    }
    const eqLen = state.terms.join(state.operator).length + 1 + state.result.length;
    if (eqLen > spec.maxEquationLength) {
      fail('PUZZLE_LIMIT', `Cryptarithm equation exceeds ${spec.maxEquationLength} characters`);
    }
    const uniqueCount = countCryptarithmUniqueLetters(state);
    if (uniqueCount < 1 || uniqueCount > spec.maxUniqueLetters) {
      fail('PUZZLE_LIMIT', `Cryptarithm unique letters (${uniqueCount}) must be 1..${spec.maxUniqueLetters}`);
    }
    return state;
  }

  if (spec.game === 'hanoi') {
    if (!exactKeys(state, ['version', 'game', 'discs', 'from', 'to'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Tower of Hanoi state keys');
    }
    if (!Number.isInteger(state.discs) || state.discs < spec.minDiscs || state.discs > spec.maxDiscs) {
      fail('PUZZLE_SIZE', `Hanoi disc count must be an integer in ${spec.minDiscs}..${spec.maxDiscs}`);
    }
    if (typeof state.from !== 'string' || !HANOI_PEGS.includes(state.from)) {
      fail('PUZZLE_TOKEN', 'Hanoi source peg must be A, B, or C');
    }
    if (typeof state.to !== 'string' || !HANOI_PEGS.includes(state.to)) {
      fail('PUZZLE_TOKEN', 'Hanoi target peg must be A, B, or C');
    }
    if (state.from === state.to) {
      fail('PUZZLE_PARAMETER', 'Hanoi source and target pegs must differ');
    }
    return state;
  }

  if (spec.game === 'kakuro-combo') {
    if (!exactKeys(state, ['version', 'game', 'sum', 'len', 'excluded'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Kakuro combo state keys');
    }
    if (!Number.isInteger(state.sum) || state.sum < spec.minSum || state.sum > spec.maxSum) {
      fail('PUZZLE_SIZE', `Kakuro sum must be an integer in ${spec.minSum}..${spec.maxSum}`);
    }
    if (!Number.isInteger(state.len) || state.len < spec.minLen || state.len > spec.maxLen) {
      fail('PUZZLE_SIZE', `Kakuro cell count must be an integer in ${spec.minLen}..${spec.maxLen}`);
    }
    if (!dense(state.excluded) || state.excluded.length > 9 || state.excluded.some(d => !Number.isInteger(d) || d < 1 || d > 9)) {
      fail('PUZZLE_TOKEN', 'Kakuro excluded digits must be integers in 1..9');
    }
    if (new Set(state.excluded).size !== state.excluded.length) {
      fail('PUZZLE_DUPLICATE', 'Kakuro excluded digits must not contain duplicates');
    }
    return state;
  }

  if (spec.game === 'pendu') {
    if (!exactKeys(state, ['version', 'game', 'cells'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Pendu state keys');
    }
    if (!dense(state.cells) || state.cells.length < spec.minLength || state.cells.length > spec.maxLength) {
      fail('PUZZLE_SIZE', `Pendu pattern length must be ${spec.minLength}..${spec.maxLength}`);
    }
    for (let i = 0; i < state.cells.length; i++) {
      const ch = state.cells[i];
      if (typeof ch !== 'string' || (ch !== '' && !/^[a-zà-ÿ]$/.test(ch))) {
        fail('PUZZLE_CELL', `Pendu slot ${i + 1} must be empty "" or a lowercase letter a-zà-ÿ`);
      }
    }
    return state;
  }

  if (spec.game === 'scrabble') {
    if (!exactKeys(state, ['version', 'game', 'tiles'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Scrabble state keys');
    }
    if (!dense(state.tiles) || state.tiles.length < spec.minTiles || state.tiles.length > spec.maxTiles) {
      fail('PUZZLE_SIZE', `Scrabble rack must contain ${spec.minTiles}..${spec.maxTiles} tiles`);
    }
    let wilds = 0;
    for (let i = 0; i < state.tiles.length; i++) {
      const ch = state.tiles[i];
      if (typeof ch !== 'string' || !/^[a-z?]$/.test(ch)) {
        fail('PUZZLE_TOKEN', `Scrabble tile ${i + 1} must be lowercase a-z or "?"`);
      }
      if (ch === '?') wilds++;
    }
    if (wilds > spec.maxWildcards) {
      fail('PUZZLE_LIMIT', `Scrabble rack supports at most ${spec.maxWildcards} wildcard "?" tiles`);
    }
    return state;
  }

  if (spec.game === 'longest') {
    if (!exactKeys(state, ['version', 'game', 'tiles'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Longest Word state keys');
    }
    if (!dense(state.tiles) || state.tiles.length < spec.minTiles || state.tiles.length > spec.maxTiles) {
      fail('PUZZLE_SIZE', `Longest Word rack must contain ${spec.minTiles}..${spec.maxTiles} letters`);
    }
    for (let i = 0; i < state.tiles.length; i++) {
      const ch = state.tiles[i];
      if (typeof ch !== 'string' || !/^[a-zà-ÿ]$/.test(ch)) {
        fail('PUZZLE_TOKEN', `Longest Word tile ${i + 1} must be a lowercase letter a-zà-ÿ`);
      }
    }
    return state;
  }

  if (spec.game === 'wordfind') {
    if (!exactKeys(state, ['version', 'game', 'tiles', 'lengths', 'words'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Wordfind state keys');
    }
    if (!dense(state.tiles) || state.tiles.length < spec.minTiles || state.tiles.length > spec.maxTiles) {
      fail('PUZZLE_SIZE', `Wordfind rack must contain ${spec.minTiles}..${spec.maxTiles} tiles`);
    }
    let wilds = 0;
    for (let i = 0; i < state.tiles.length; i++) {
      const ch = state.tiles[i];
      if (typeof ch !== 'string' || !/^[a-zà-ÿ?]$/.test(ch)) {
        fail('PUZZLE_TOKEN', `Wordfind tile ${i + 1} must be lowercase a-zà-ÿ or "?"`);
      }
      if (ch === '?') wilds++;
    }
    if (wilds > spec.maxWildcards) {
      fail('PUZZLE_LIMIT', `Wordfind rack supports at most ${spec.maxWildcards} wildcard "?" tiles`);
    }
    if (!dense(state.lengths) || state.lengths.length > 14 || state.lengths.some(n => !Number.isInteger(n) || n < 2 || n > spec.maxTiles)) {
      fail('PUZZLE_SIZE', `Wordfind target lengths must be integers in 2..${spec.maxTiles}`);
    }
    if (new Set(state.lengths).size !== state.lengths.length) {
      fail('PUZZLE_DUPLICATE', 'Wordfind target lengths must be distinct');
    }
    if (!dense(state.words) || state.words.length > 50000 || state.words.some(w => typeof w !== 'string' || !/^[a-zà-ÿ]{2,40}$/i.test(w))) {
      fail('PUZZLE_WORDS', 'Optional Wordfind words must be alphabetic words of length 2..40');
    }
    return state;
  }

  if (spec.game === 'card') {
    if (!exactKeys(state, ['version', 'game', 'rank', 'suit', 'query'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Card Lookup state keys');
    }
    if (typeof state.rank !== 'string' || (state.rank !== '' && !CARD_RANKS.includes(state.rank))) {
      fail('PUZZLE_TOKEN', 'Card rank must be empty or A, 2..10, J, Q, K');
    }
    if (typeof state.suit !== 'string' || (state.suit !== '' && !CARD_SUITS.includes(state.suit))) {
      fail('PUZZLE_TOKEN', 'Card suit must be empty or S, H, D, C');
    }
    if (typeof state.query !== 'string' || state.query.length > 80 || /[\r\n]/.test(state.query)) {
      fail('PUZZLE_TOKEN', 'Card query must be a single line of at most 80 characters');
    }
    if ((state.rank !== '') !== (state.suit !== '')) {
      fail('PUZZLE_SHAPE', 'Card rank and suit must both be set or both be empty');
    }
    if (state.rank !== '' && state.query.trim() !== '') {
      fail('PUZZLE_SCHEMA', 'Card state cannot specify both rank/suit and free-text query');
    }
    if (state.rank === '' && state.query.trim() === '' && params?.mode !== 'list') {
      fail('PUZZLE_EMPTY', 'Select a card or enter a card query');
    }
    return state;
  }

  fail('PUZZLE_GAME', 'Unsupported word puzzle game');
}

export function serializeWordPuzzle(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  validateWordPuzzleState(spec, state, params);
  let out = '';

  if (spec.game === 'cryptarithm') {
    out = `${state.terms.join(state.operator)}=${state.result}`;
  } else if (spec.game === 'hanoi') {
    out = String(state.discs);
  } else if (spec.game === 'kakuro-combo') {
    out = String(state.sum);
  } else if (spec.game === 'pendu') {
    out = state.cells.map(c => (c === '' ? '.' : c)).join('');
  } else if (spec.game === 'scrabble' || spec.game === 'longest') {
    out = state.tiles.join('');
  } else if (spec.game === 'wordfind') {
    const rack = state.tiles.join('');
    const main = state.lengths.length ? `${rack}\n${state.lengths.join(',')}` : rack;
    out = state.words.length ? `${main}\n===\n${state.words.join('\n')}` : main;
  } else if (spec.game === 'card') {
    out = state.rank && state.suit ? `${state.rank}${SUIT_TO_SYM[state.suit]}` : state.query.trim();
  }

  if (out.length > WORD_PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Serialized puzzle text exceeds 16 KiB');
  return out;
}

export function parseWordPuzzle(specOrGame, text, options = {}) {
  const spec = resolveSpec(specOrGame);
  const params = isRecord(options?.params) ? options.params : {};

  if (spec.game === 'card') {
    if (typeof text !== 'string') fail('PUZZLE_SCHEMA', 'Card input must be a string');
    if (text.length > WORD_PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Puzzle text exceeds 16 KiB');
    const src = text.trim();
    if (!src) {
      if (params.mode === 'list') return { version: 1, game: 'card', rank: '', suit: '', query: '' };
      fail('PUZZLE_EMPTY', 'Paste a card token or query before importing');
    }
    const symM = src.match(/^([A1-9]|10|V|D|R|J|Q|K)\s*([♠♥♦♣])$/i);
    if (symM) {
      const rawRank = symM[1].toUpperCase();
      const rank = RANK_ALIAS[rawRank] || rawRank;
      const suit = SYM_TO_SUIT[symM[2]];
      return validateWordPuzzleState(spec, { version: 1, game: 'card', rank, suit, query: '' }, params);
    }
    return validateWordPuzzleState(spec, { version: 1, game: 'card', rank: '', suit: '', query: src }, params);
  }

  const source = normalizeDoc(text);
  const { main, tail } = splitSections(source);

  if (spec.game === 'cryptarithm') {
    const clean = source.replace(/\s+/g, '').toUpperCase();
    if (clean.length > spec.maxEquationLength) {
      fail('PUZZLE_LIMIT', `Cryptarithm equation exceeds ${spec.maxEquationLength} characters`);
    }
    const eqParts = clean.split('=');
    if (eqParts.length !== 2 || !eqParts[0] || !eqParts[1]) {
      fail('PUZZLE_TOKEN', 'Cryptarithm must match WORD+WORD=RESULT');
    }
    const [lhs, rhs] = eqParts;
    if (!/^[A-Z]+(?:[+\-][A-Z]+)+$/.test(lhs) || !/^[A-Z]+$/.test(rhs)) {
      fail('PUZZLE_TOKEN', 'Cryptarithm requires uppercase letter words joined by + or - on the left and a single word on the right');
    }
    const ops = [...new Set(lhs.match(/[+\-]/g))];
    if (ops.length !== 1) {
      fail('PUZZLE_SHAPE', 'Equation builder requires a single uniform operator (+ or -) across terms');
    }
    const operator = ops[0];
    const terms = lhs.split(operator);
    return validateWordPuzzleState(spec, { version: 1, game: 'cryptarithm', terms, operator, result: rhs }, params);
  }

  if (spec.game === 'hanoi') {
    const m = main.match(/^(\d+)(?:\s+([ABC])\s*(?:->|→|,|\s)\s*([ABC]))?$/i);
    if (!m) fail('PUZZLE_TOKEN', 'Hanoi input must be disc count (1..20) or "<discs> <from> <to>"');
    const discs = Number(m[1]);
    const from = (m[2] || String(params.from ?? options.from ?? 'A')).trim().toUpperCase() || 'A';
    const to = (m[3] || String(params.to ?? options.to ?? 'C')).trim().toUpperCase() || 'C';
    return validateWordPuzzleState(spec, { version: 1, game: 'hanoi', discs, from, to }, params);
  }

  if (spec.game === 'kakuro-combo') {
    const m = main.match(/^(\d+)(?:[\s/]+(\d+)(?:\s+[-!]?\s*(\d*))?)?$/);
    if (!m) fail('PUZZLE_TOKEN', 'Kakuro input must be "<sum>" or "<sum> <len> [excluded]"');
    const sum = Number(m[1]);
    const lenRaw = m[2] ?? (params.len !== undefined && String(params.len).trim() !== '' ? params.len : options.len);
    const len = lenRaw === undefined || String(lenRaw).trim() === '' ? 3 : Number(lenRaw);
    const exclStr = m[3] !== undefined ? m[3] : String(params.excl ?? options.excl ?? '');
    const excluded = [...new Set(exclStr.replace(/\D/g, '').split('').map(Number))].sort((a, b) => a - b);
    return validateWordPuzzleState(spec, { version: 1, game: 'kakuro-combo', sum, len, excluded }, params);
  }

  if (spec.game === 'pendu') {
    const clean = main.replace(/\s+/g, '').replace(/[?_]/g, '.').toLowerCase();
    if (!/^[a-zà-ÿ.]+$/.test(clean)) {
      fail('PUZZLE_TOKEN', 'Pendu pattern accepts only letters (a-zà-ÿ) and blank slots (.)');
    }
    const cells = [...clean].map(ch => (ch === '.' ? '' : ch));
    return validateWordPuzzleState(spec, { version: 1, game: 'pendu', cells }, params);
  }

  if (spec.game === 'scrabble') {
    const clean = main.replace(/[\s,;]+/g, '').toLowerCase();
    if (!/^[a-z?]+$/.test(clean)) {
      fail('PUZZLE_TOKEN', 'Scrabble rack accepts only ASCII letters a-z and "?" wildcards');
    }
    return validateWordPuzzleState(spec, { version: 1, game: 'scrabble', tiles: [...clean] }, params);
  }

  if (spec.game === 'longest') {
    const clean = main.replace(/[\s,;]+/g, '').toLowerCase();
    if (!/^[a-zà-ÿ]+$/.test(clean)) {
      fail('PUZZLE_TOKEN', 'Longest Word rack accepts only letters a-zà-ÿ');
    }
    return validateWordPuzzleState(spec, { version: 1, game: 'longest', tiles: [...clean] }, params);
  }

  if (spec.game === 'wordfind') {
    const lines = main.split('\n').map(l => l.trim()).filter(Boolean);
    const rack = (lines[0] || '').replace(/[\s,;]+/g, '').toLowerCase();
    if (!/^[a-zà-ÿ?]+$/.test(rack)) {
      fail('PUZZLE_TOKEN', 'Wordfind rack accepts only letters a-zà-ÿ and "?" wildcards');
    }
    const lengths = lines[1]
      ? lines[1].split(/[,\s]+/).filter(Boolean).map(tok => {
          if (!/^\d+$/.test(tok)) fail('PUZZLE_TOKEN', `Invalid Wordfind length "${tok}"`);
          return Number(tok);
        })
      : [];
    const words = parseWordList(tail).map(w => w.toLowerCase());
    return validateWordPuzzleState(spec, { version: 1, game: 'wordfind', tiles: [...rack], lengths, words }, params);
  }

  fail('PUZZLE_GAME', 'Unsupported word puzzle game');
}

export function defaultWordPuzzleState(specOrGame) {
  const spec = resolveSpec(specOrGame);
  if (spec.game === 'cryptarithm') {
    return { version: 1, game: 'cryptarithm', terms: ['SEND', 'MORE'], operator: '+', result: 'MONEY' };
  }
  if (spec.game === 'hanoi') {
    return { version: 1, game: 'hanoi', discs: 3, from: 'A', to: 'C' };
  }
  if (spec.game === 'kakuro-combo') {
    return { version: 1, game: 'kakuro-combo', sum: 17, len: 3, excluded: [] };
  }
  if (spec.game === 'pendu') {
    return { version: 1, game: 'pendu', cells: ['c', '', '', 'p', '', ''] };
  }
  if (spec.game === 'scrabble') {
    return { version: 1, game: 'scrabble', tiles: ['q', 'u', 'i', 'z'] };
  }
  if (spec.game === 'longest') {
    return { version: 1, game: 'longest', tiles: ['a', 'e', 'i', 'o', 'u', 'r', 's', 't'] };
  }
  if (spec.game === 'wordfind') {
    return { version: 1, game: 'wordfind', tiles: ['w', 'o', 'r', 'd', 's'], lengths: [], words: [] };
  }
  if (spec.game === 'card') {
    return { version: 1, game: 'card', rank: 'A', suit: 'S', query: '' };
  }
  fail('PUZZLE_GAME', 'Unsupported word puzzle game');
}

export const WORD_PUZZLE_PRESETS = Object.freeze({
  cryptarithm: Object.freeze([
    () => ({ version: 1, game: 'cryptarithm', terms: ['SEND', 'MORE'], operator: '+', result: 'MONEY' }),
    () => ({ version: 1, game: 'cryptarithm', terms: ['TWO', 'TWO'], operator: '+', result: 'FOUR' }),
  ]),
  hanoi: Object.freeze([
    () => ({ version: 1, game: 'hanoi', discs: 3, from: 'A', to: 'C' }),
    () => ({ version: 1, game: 'hanoi', discs: 4, from: 'B', to: 'A' }),
  ]),
  'kakuro-combo': Object.freeze([
    () => ({ version: 1, game: 'kakuro-combo', sum: 17, len: 3, excluded: [] }),
    () => ({ version: 1, game: 'kakuro-combo', sum: 12, len: 3, excluded: [1, 2] }),
  ]),
  pendu: Object.freeze([
    () => ({ version: 1, game: 'pendu', cells: ['q', '', '', 'z'] }),
    () => ({ version: 1, game: 'pendu', cells: ['c', '', '', 'p', '', ''] }),
  ]),
  scrabble: Object.freeze([
    () => ({ version: 1, game: 'scrabble', tiles: ['q', 'u', '?', 'z'] }),
    () => ({ version: 1, game: 'scrabble', tiles: ['a', 'e', 'i', 'r', 's', 't', '?'] }),
  ]),
  longest: Object.freeze([
    () => ({ version: 1, game: 'longest', tiles: ['a', 'e', 'i', 'o', 'u', 'r', 's', 't'] }),
    () => ({ version: 1, game: 'longest', tiles: ['c', 'o', 'm', 'p', 'u', 't', 'e', 'r', 's'] }),
  ]),
  wordfind: Object.freeze([
    () => ({ version: 1, game: 'wordfind', tiles: ['w', 'o', 'r', 'd', '?', 's'], lengths: [4, 5], words: [] }),
    () => ({ version: 1, game: 'wordfind', tiles: ['c', 'a', 't', 's'], lengths: [3, 4], words: ['cat', 'cats', 'act', 'acts', 'sat'] }),
  ]),
  card: Object.freeze([
    () => ({ version: 1, game: 'card', rank: 'Q', suit: 'H', query: '' }),
    () => ({ version: 1, game: 'card', rank: 'J', suit: 'H', query: '' }),
  ]),
});

export function buildWordPuzzleInvocation(op, state, params = {}) {
  const spec = wordPuzzleDeclaration(op);
  if (!spec) fail('PUZZLE_SCHEMA', 'Operation has no game-puzzle inputEditor declaration');
  const mergedParams = {};
  for (const p of op.params || []) {
    if (p.default !== undefined) mergedParams[p.key] = p.default;
  }
  if (isRecord(params)) {
    for (const [k, v] of Object.entries(params)) {
      if (!RESERVED_KEYS.has(k) && v !== undefined) mergedParams[k] = v;
    }
  }

  validateWordPuzzleState(spec, state, mergedParams);
  const text = serializeWordPuzzle(spec, state, mergedParams);

  if (spec.game === 'hanoi') {
    mergedParams.n = String(state.discs);
    mergedParams.from = state.from;
    mergedParams.to = state.to;
  } else if (spec.game === 'kakuro-combo') {
    mergedParams.sum = String(state.sum);
    mergedParams.len = String(state.len);
    mergedParams.excl = state.excluded.join('');
  } else if (spec.game === 'pendu') {
    mergedParams.pat = text;
  } else if (spec.game === 'scrabble') {
    mergedParams.rack = text;
  } else if (spec.game === 'longest') {
    mergedParams.letters = text;
  }

  const invocation = {
    schemaVersion: 1,
    opId: op.id,
    direction: 'run',
    inputKind: 'text',
    input: text,
    fields: {},
    params: structuredClone(mergedParams),
  };
  const call = {
    opId: op.id,
    direction: 'run',
    input: text,
    params: structuredClone(mergedParams),
  };
  return { text, params: structuredClone(mergedParams), fields: {}, invocation, call };
}

export function wordPuzzleError(error, locale = 'en') {
  if (locale !== 'zh') return error?.message || String(error);
  const map = {
    PUZZLE_SCHEMA: '谜题状态结构或声明格式无效。',
    PUZZLE_GAME: '不支持此谜题编辑器类型。',
    PUZZLE_EMPTY: '谜题输入为空或未选择有效目标。',
    PUZZLE_LIMIT: '谜题规模、通配数或字谜长度超出限制。',
    PUZZLE_SHAPE: '输入槽位、算式项数或字段配对不符合规则。',
    PUZZLE_SIZE: '数量或长度超出允许范围。',
    PUZZLE_CELL: '存在非法槽位字符。',
    PUZZLE_TOKEN: '输入中包含非法字符或格式不匹配。',
    PUZZLE_DUPLICATE: '目标长度或排除数字存在重复。',
    PUZZLE_WORDS: '自定义词表格式无效。',
    PUZZLE_PARAMETER: '参数配置冲突或非法。',
  };
  return map[error?.code] || error?.message || String(error);
}
