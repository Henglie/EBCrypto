// Pure-JS interactive puzzle editor contracts for extended game, grid, and card solvers.
// Zero DOM, UI, registry, search, network, or solver dependencies.

export const EXT_PUZZLE_TEXT_LIMIT = 16384;

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function hasReservedOwnKey(o) {
  if (!o || typeof o !== 'object') return false;
  return Object.getOwnPropertyNames(o).some(k => RESERVED_KEYS.has(k));
}

function isRecord(o) {
  if (!o || typeof o !== 'object') return false;
  const proto = Object.getPrototypeOf(o);
  if (proto !== Object.prototype && proto !== null) return false;
  if (hasReservedOwnKey(o) || Object.getOwnPropertySymbols(o).length > 0) return false;
  return true;
}

const dense = a => Array.isArray(a) && !hasReservedOwnKey(a) && Array.from({ length: a.length }, (_, i) => own(a, i)).every(Boolean);

const exactKeys = (o, keys) => {
  if (!isRecord(o)) return false;
  const actual = Object.getOwnPropertyNames(o);
  return actual.length === keys.length && actual.every(k => !RESERVED_KEYS.has(k) && keys.includes(k));
};

const allowedKeys = (o, keys) => {
  if (!isRecord(o)) return false;
  return Object.getOwnPropertyNames(o).every(k => !RESERVED_KEYS.has(k) && keys.includes(k));
};

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return value;
}

function assertOptionalRecord(value, label) {
  if (value === undefined) return {};
  if (!isRecord(value)) fail('PUZZLE_SCHEMA', `Invalid ${label} object`);
  return value;
}

function extractParams(optionsOrParams) {
  const rec = assertOptionalRecord(optionsOrParams, 'options');
  if (own(rec, 'params')) {
    return assertOptionalRecord(rec.params, 'params');
  }
  return rec;
}

function normalizeDoc(text) {
  if (typeof text !== 'string' || !text.trim()) fail('PUZZLE_EMPTY', 'Paste puzzle input before importing');
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (source.length > EXT_PUZZLE_TEXT_LIMIT) fail('PUZZLE_LIMIT', 'Puzzle text exceeds 16 KiB');
  return source;
}

// ---------------------------------------------------------------------------
// Domain constants & pure visual metadata catalogs (zero DOM)
// ---------------------------------------------------------------------------

export const ANDROID_MIDPOINTS = Object.freeze({
  '1-3': 2, '3-1': 2,
  '1-7': 4, '7-1': 4,
  '3-9': 6, '9-3': 6,
  '7-9': 8, '9-7': 8,
  '1-9': 5, '9-1': 5,
  '3-7': 5, '7-3': 5,
  '2-8': 5, '8-2': 5,
  '4-6': 5, '6-4': 5,
});

const ANDROID_OUTPUT_MODES = Object.freeze(['validate', 'byte_array', 'sha1_hash']);
const COUNTDOWN_MODES = Object.freeze(['countdown', '24', 'mathador', 'krypto', 'allten']);
const COUNTDOWN_FRAC_MODES = Object.freeze(['non', 'oui']);
const COUNTDOWN_PALETTE = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 50, 75, 100]);

const HOLECALC_OPERATORS = Object.freeze(['+', '-', '*', '/']);
const HOLECALC_MODES = Object.freeze(['numbers', 'operators']);

const BIOLOGY_MODES = Object.freeze(['codon', 'translate', 'reverse', 'life']);
const BIOLOGY_AMINO_SET = new Set([...'ACDEFGHIKLMNPQRSTVWY*']);

export const TAROT_MAJOR_ARCANA = deepFreeze([
  { index: 0, roman: '0', name: 'The Fool', nameZh: '愚者', element: 'air', motif: 'cliff-sun', palette: { bg: '#FFF7ED', accent: '#D97706', ink: '#78350F' } },
  { index: 1, roman: 'I', name: 'The Magician', nameZh: '魔术师', element: 'air', motif: 'infinity-wand', palette: { bg: '#FEF2F2', accent: '#DC2626', ink: '#7F1D1D' } },
  { index: 2, roman: 'II', name: 'The High Priestess', nameZh: '女祭司', element: 'water', motif: 'crescent-pillars', palette: { bg: '#EFF6FF', accent: '#2563EB', ink: '#1E3A8A' } },
  { index: 3, roman: 'III', name: 'The Empress', nameZh: '皇后', element: 'earth', motif: 'crown-wheat', palette: { bg: '#ECFDF5', accent: '#059669', ink: '#064E3B' } },
  { index: 4, roman: 'IV', name: 'The Emperor', nameZh: '皇帝', element: 'fire', motif: 'throne-scepter', palette: { bg: '#FEF2F2', accent: '#B91C1C', ink: '#7F1D1D' } },
  { index: 5, roman: 'V', name: 'The Hierophant', nameZh: '教皇', element: 'earth', motif: 'crossed-keys', palette: { bg: '#F5F3FF', accent: '#6D28D9', ink: '#4C1D95' } },
  { index: 6, roman: 'VI', name: 'The Lovers', nameZh: '恋人', element: 'air', motif: 'twin-chalice', palette: { bg: '#FDF2F8', accent: '#DB2777', ink: '#831843' } },
  { index: 7, roman: 'VII', name: 'The Chariot', nameZh: '战车', element: 'water', motif: 'star-canopy', palette: { bg: '#EFF6FF', accent: '#1D4ED8', ink: '#1E3A8A' } },
  { index: 8, roman: 'VIII', name: 'Strength', nameZh: '力量', element: 'fire', motif: 'lion-lemniscate', palette: { bg: '#FFFBEB', accent: '#D97706', ink: '#78350F' } },
  { index: 9, roman: 'IX', name: 'The Hermit', nameZh: '隐士', element: 'earth', motif: 'lantern-star', palette: { bg: '#F8FAFC', accent: '#475569', ink: '#0F172A' } },
  { index: 10, roman: 'X', name: 'Wheel of Fortune', nameZh: '命运之轮', element: 'fire', motif: 'eight-spokes', palette: { bg: '#FEFCE8', accent: '#CA8A04', ink: '#713F12' } },
  { index: 11, roman: 'XI', name: 'Justice', nameZh: '正义', element: 'air', motif: 'scales-sword', palette: { bg: '#F0FDFA', accent: '#0D9488', ink: '#134E4A' } },
  { index: 12, roman: 'XII', name: 'The Hanged Man', nameZh: '倒吊人', element: 'water', motif: 'halo-tau', palette: { bg: '#EEF2FF', accent: '#4F46E5', ink: '#312E81' } },
  { index: 13, roman: 'XIII', name: 'Death', nameZh: '死神', element: 'water', motif: 'white-rose', palette: { bg: '#F4F4F5', accent: '#3F3F46', ink: '#18181B' } },
  { index: 14, roman: 'XIV', name: 'Temperance', nameZh: '节制', element: 'fire', motif: 'flowing-cups', palette: { bg: '#ECFEFF', accent: '#0891B2', ink: '#164E63' } },
  { index: 15, roman: 'XV', name: 'The Devil', nameZh: '恶魔', element: 'earth', motif: 'chains-torch', palette: { bg: '#FAF5FF', accent: '#7E22CE', ink: '#3B0764' } },
  { index: 16, roman: 'XVI', name: 'The Tower', nameZh: '高塔', element: 'fire', motif: 'lightning-crown', palette: { bg: '#FFF1F2', accent: '#E11D48', ink: '#881337' } },
  { index: 17, roman: 'XVII', name: 'The Star', nameZh: '星星', element: 'air', motif: 'eight-point-star', palette: { bg: '#F0F9FF', accent: '#0284C7', ink: '#0C4A6E' } },
  { index: 18, roman: 'XVIII', name: 'The Moon', nameZh: '月亮', element: 'water', motif: 'lunar-towers', palette: { bg: '#EEF2FF', accent: '#4338CA', ink: '#1E1B4B' } },
  { index: 19, roman: 'XIX', name: 'The Sun', nameZh: '太阳', element: 'fire', motif: 'radiant-sun', palette: { bg: '#FEFCE8', accent: '#EA580C', ink: '#7C2D12' } },
  { index: 20, roman: 'XX', name: 'Judgement', nameZh: '审判', element: 'fire', motif: 'trumpet-wings', palette: { bg: '#FDF4FF', accent: '#A21CAF', ink: '#4A044E' } },
  { index: 21, roman: 'XXI', name: 'The World', nameZh: '世界', element: 'earth', motif: 'laurel-wreath', palette: { bg: '#F0FDF4', accent: '#16A34A', ink: '#14532D' } },
]);

export const TAROT_MINOR_SUITS = Object.freeze(['Wands', 'Cups', 'Swords', 'Pentacles']);
export const TAROT_MINOR_SUITS_ZH = Object.freeze({ Wands: '权杖', Cups: '圣杯', Swords: '宝剑', Pentacles: '星币' });
export const TAROT_MINOR_RANKS = Object.freeze(['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Page', 'Knight', 'Queen', 'King']);

const TAROT_MAJOR_NAMES = Object.freeze(TAROT_MAJOR_ARCANA.map(c => c.name));
const TAROT_MAJOR_BY_LOWER = new Map(TAROT_MAJOR_ARCANA.map(c => [c.name.toLowerCase(), c.index]));

export const PLAYING_CARD_SUITS = Object.freeze(['S', 'H', 'D', 'C']);
export const PLAYING_CARD_RANKS = Object.freeze(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);
export const PLAYING_CARD_SUIT_SYMBOLS = Object.freeze({ S: '♠', H: '♥', D: '♦', C: '♣' });
const PLAYING_CARD_SYM_TO_SUIT = Object.freeze({ '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' });
const PLAYING_CARD_SUIT_META = deepFreeze({
  S: { code: 'S', symbol: '♠', color: 'black', hex: '#111827', nameEn: 'Spades', nameZh: '黑桃' },
  H: { code: 'H', symbol: '♥', color: 'red', hex: '#DC2626', nameEn: 'Hearts', nameZh: '红心' },
  D: { code: 'D', symbol: '♦', color: 'red', hex: '#DC2626', nameEn: 'Diamonds', nameZh: '方块' },
  C: { code: 'C', symbol: '♣', color: 'black', hex: '#111827', nameEn: 'Clubs', nameZh: '梅花' },
});

export const SET_VISUAL_COUNTS = Object.freeze(['1', '2', '3']);
export const SET_VISUAL_COLORS = deepFreeze({
  R: { code: 'R', key: 'red', stroke: '#D92D20', fillSolid: '#D92D20', labelEn: 'red', labelZh: '红色' },
  G: { code: 'G', key: 'green', stroke: '#15803D', fillSolid: '#15803D', labelEn: 'green', labelZh: '绿色' },
  P: { code: 'P', key: 'purple', stroke: '#7C3AED', fillSolid: '#7C3AED', labelEn: 'purple', labelZh: '紫色' },
  B: { code: 'B', key: 'blue', stroke: '#2563EB', fillSolid: '#2563EB', labelEn: 'blue', labelZh: '蓝色' },
});
export const SET_VISUAL_SHAPES = deepFreeze({
  S: { code: 'S', key: 'squiggle', tag: 'path', labelEn: 'squiggle', pluralEn: 'squiggles', labelZh: '波浪' },
  D: { code: 'D', key: 'diamond', tag: 'polygon', labelEn: 'diamond', pluralEn: 'diamonds', labelZh: '菱形' },
  O: { code: 'O', key: 'oval', tag: 'rect', labelEn: 'oval', pluralEn: 'ovals', labelZh: '椭圆' },
});
export const SET_VISUAL_SHADINGS = deepFreeze({
  S: { code: 'S', key: 'solid', labelEn: 'solid', labelZh: '实心' },
  H: { code: 'H', key: 'striped', labelEn: 'striped', labelZh: '条纹' },
  E: { code: 'E', key: 'empty', labelEn: 'empty', labelZh: '空心' },
  O: { code: 'O', key: 'empty', labelEn: 'open', labelZh: '空心' },
});

const SET_COUNTS = new Set(['1', '2', '3']);
const SET_COLORS = new Set(['R', 'G', 'B', 'P']);
const SET_SHAPES = new Set(['S', 'D', 'O']);
const SET_SHADINGS = new Set(['S', 'E', 'H', 'O']);
const SET_CARD_VIEWBOX = Object.freeze({ x: 0, y: 0, width: 120, height: 180 });
const SET_SLOT_Y = deepFreeze({
  '1': [90],
  '2': [60, 120],
  '3': [42, 90, 138],
});

// ---------------------------------------------------------------------------
// Canonical Specifications (9 operations)
// ---------------------------------------------------------------------------

export const EXT_PUZZLE_SPECS = Object.freeze({
  'android-pattern': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'android-pattern',
    archetype: 'lockpad-3x3',
    serialization: 'android-pattern-digits',
    rows: 3,
    cols: 3,
    minLength: 1,
    maxLength: 9,
    digits: Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9]),
    outputParameter: 'output',
  }),
  countdown: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'countdown',
    archetype: 'number-tiles-target',
    serialization: 'countdown-tiles',
    minTiles: 1,
    maxTiles: 6,
    defaultTiles: 6,
    minTileValue: 0,
    maxTileValue: 1000000,
    minTarget: -1000000,
    maxTarget: 1000000,
    tilePalette: COUNTDOWN_PALETTE,
    modeParameter: 'mode',
    targetParameter: 'target',
    numsParameter: 'nums',
    fracParameter: 'frac',
  }),
  holecalc: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'holecalc',
    archetype: 'expression-slots',
    serialization: 'holecalc-equation',
    minHoles: 1,
    maxNumberHoles: 3,
    maxOperatorHoles: 6,
    maxSlotsPerSide: 64,
    operators: HOLECALC_OPERATORS,
    modeParameter: 'mode',
  }),
  'magic-square': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'magic-square',
    archetype: 'magic-grid',
    serialization: 'magic-square-rows',
    minSize: 3,
    maxSize: 15,
    defaultSize: 3,
    nParameter: 'n',
  }),
  biology: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'biology',
    archetype: 'life-grid-or-sequence',
    serialization: 'biology-mode-doc',
    modes: BIOLOGY_MODES,
    minRows: 2,
    maxRows: 40,
    minCols: 2,
    maxCols: 40,
    maxCells: 1600,
    defaultRows: 5,
    defaultCols: 5,
    minSteps: 0,
    maxSteps: 1000,
    modeParameter: 'mode',
    seqParameter: 'seq',
    gridParameter: 'grid',
    stepsParameter: 'steps',
  }),
  maze: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'maze',
    archetype: 'maze-grid',
    serialization: 'maze-ascii',
    minRows: 2,
    maxRows: 30,
    minCols: 2,
    maxCols: 30,
    maxCells: 900,
    defaultRows: 5,
    defaultCols: 5,
    widthParameter: 'w',
    heightParameter: 'h',
  }),
  tarot: Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'tarot',
    archetype: 'tarot-picker',
    serialization: 'tarot-card',
    majorCount: 22,
    totalCount: 78,
    minIndex: 0,
    maxIndex: 77,
    majorNames: TAROT_MAJOR_NAMES,
  }),
  'playing-cards': Object.freeze({
    version: 1,
    kind: 'game-puzzle',
    game: 'playing-cards',
    archetype: 'playing-card-matrix',
    serialization: 'playing-card-code',
    suits: PLAYING_CARD_SUITS,
    ranks: PLAYING_CARD_RANKS,
    suitSymbols: PLAYING_CARD_SUIT_SYMBOLS,
    deckSize: 52,
    minIndex: 0,
    maxIndex: 51,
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
    visualPicker: 'svg-descriptor',
    deckSize: 81,
    attributes: Object.freeze({
      count: Object.freeze(['1', '2', '3']),
      color: Object.freeze(['R', 'G', 'P']),
      colorAliases: Object.freeze(['R', 'G', 'B', 'P']),
      shape: Object.freeze(['S', 'D', 'O']),
      shading: Object.freeze(['S', 'H', 'E']),
      shadingAliases: Object.freeze(['S', 'E', 'H', 'O']),
    }),
  }),
});

export const EXT_PUZZLE_GAME_IDS = Object.freeze(Object.keys(EXT_PUZZLE_SPECS));

export const EXT_PUZZLE_OP_MAP = Object.freeze({
  'android-pattern': 'dcode-extras-2026-10/d4-android-pattern',
  countdown: 'dcode-extras-2026-10/d3-countdown',
  holecalc: 'dcode-extras-2026-10/d3-holecalc',
  'magic-square': 'dcode-extras-2026-10/d2-magic-square',
  biology: 'dcode-extras-2026-10/d2-biology',
  maze: 'dcode-extras-2026-10/d3-maze',
  tarot: 'dcode-extras-2026-10/d4-tarot',
  'playing-cards': 'dcode-extras-2026-10/d4-playing-cards',
  set: 'dcode-extras-2026-10/game-set',
});

const PARAM_KEY_FIELDS = Object.freeze([
  'outputParameter',
  'modeParameter',
  'targetParameter',
  'numsParameter',
  'fracParameter',
  'nParameter',
  'seqParameter',
  'gridParameter',
  'stepsParameter',
  'widthParameter',
  'heightParameter',
]);

function resolveSpec(specOrGame) {
  if (typeof specOrGame === 'string') {
    const spec = own(EXT_PUZZLE_SPECS, specOrGame) ? EXT_PUZZLE_SPECS[specOrGame] : null;
    if (!spec) fail('PUZZLE_GAME', 'Unsupported extended puzzle game: ' + specOrGame);
    return structuredClone(spec);
  }
  if (!isRecord(specOrGame) || typeof specOrGame.game !== 'string' || !own(EXT_PUZZLE_SPECS, specOrGame.game)) {
    fail('PUZZLE_SCHEMA', 'Invalid extended puzzle specification');
  }
  const expected = EXT_PUZZLE_SPECS[specOrGame.game];
  if (
    specOrGame.version !== 1
    || specOrGame.kind !== 'game-puzzle'
    || specOrGame.archetype !== expected.archetype
    || specOrGame.serialization !== expected.serialization
  ) {
    fail('PUZZLE_SCHEMA', 'Extended puzzle specification mismatch for ' + specOrGame.game);
  }
  const keys = Object.keys(expected);
  if (!allowedKeys(specOrGame, keys)) {
    fail('PUZZLE_SCHEMA', 'Unexpected keys in puzzle specification for ' + specOrGame.game);
  }
  for (const k of keys) {
    if (own(specOrGame, k) && JSON.stringify(specOrGame[k]) !== JSON.stringify(expected[k])) {
      fail('PUZZLE_SCHEMA', `Invalid specification field "${k}" for ${specOrGame.game}`);
    }
  }
  return structuredClone(expected);
}

export function extPuzzleDeclaration(op) {
  if (!op || typeof op !== 'object') fail('PUZZLE_SCHEMA', 'Invalid operation descriptor');
  const raw = op.inputEditor;
  if (raw === undefined) return null;
  if (!isRecord(raw) || raw.version !== 1 || raw.kind !== 'game-puzzle' || typeof raw.game !== 'string' || !own(EXT_PUZZLE_SPECS, raw.game)) {
    fail('PUZZLE_SCHEMA', 'Invalid extended puzzle editor declaration');
  }
  const canonical = EXT_PUZZLE_SPECS[raw.game];
  const keys = Object.keys(canonical);
  if (!allowedKeys(raw, keys) || raw.archetype !== canonical.archetype || raw.serialization !== canonical.serialization) {
    fail('PUZZLE_SCHEMA', 'Extended puzzle declaration does not match canonical contract for ' + raw.game);
  }
  for (const k of keys) {
    if (own(raw, k) && JSON.stringify(raw[k]) !== JSON.stringify(canonical[k])) {
      fail('PUZZLE_SCHEMA', `Invalid declaration field "${k}" for ${raw.game}`);
    }
  }
  for (const paramKeyField of PARAM_KEY_FIELDS) {
    if (canonical[paramKeyField]) {
      const p = Array.isArray(op.params) ? op.params.find(item => item && item.key === canonical[paramKeyField]) : null;
      if (!p || p.sensitive) {
        fail('PUZZLE_PARAMETER', `Missing or invalid public parameter "${canonical[paramKeyField]}"`);
      }
    }
  }
  return structuredClone(canonical);
}

// ---------------------------------------------------------------------------
// Domain Helpers (pure data & inspection, zero DOM)
// ---------------------------------------------------------------------------

export function inspectAndroidPattern(path) {
  if (!dense(path) || path.length < 1 || path.length > 9) {
    fail('PUZZLE_SIZE', 'Android pattern path must contain 1..9 dots');
  }
  const seen = new Set();
  const duplicates = [];
  const skippedMidpoints = [];
  const coordinates = [];
  for (let i = 0; i < path.length; i++) {
    const d = path[i];
    if (!Number.isInteger(d) || d < 1 || d > 9) {
      fail('PUZZLE_TOKEN', `Android pattern dot at step ${i + 1} must be an integer 1..9`);
    }
    coordinates.push({ dot: d, col: ((d - 1) % 3) + 1, row: Math.floor((d - 1) / 3) + 1 });
    if (seen.has(d)) duplicates.push({ step: i + 1, dot: d });
    if (i > 0) {
      const prev = path[i - 1];
      const need = ANDROID_MIDPOINTS[`${prev}-${d}`];
      if (need && !seen.has(need)) {
        skippedMidpoints.push({ step: i + 1, from: prev, to: d, midpoint: need });
      }
    }
    seen.add(d);
  }
  const warnings = [
    ...duplicates.map(item => `Duplicate dot ${item.dot} at step ${item.step}`),
    ...skippedMidpoints.map(item => `Jump ${item.from}->${item.to} skips unvisited midpoint ${item.midpoint}`),
  ];
  return {
    valid: duplicates.length === 0 && skippedMidpoints.length === 0,
    coordinates,
    duplicates,
    skippedMidpoints,
    warnings,
  };
}

export function stepAndroidPattern(state, dot, options = {}) {
  const opts = assertOptionalRecord(options, 'options');
  validateExtPuzzleState('android-pattern', state);
  if (!Number.isInteger(dot) || dot < 1 || dot > 9) {
    fail('PUZZLE_TOKEN', 'Android lockpad dot must be an integer 1..9');
  }
  if (state.path.includes(dot)) {
    fail('PUZZLE_DUPLICATE', `Android pattern dot ${dot} is already visited`);
  }
  const nextPath = [...state.path];
  const prev = nextPath[nextPath.length - 1];
  const need = ANDROID_MIDPOINTS[`${prev}-${dot}`];
  let autoInserted = null;
  if (need && !nextPath.includes(need)) {
    if (opts.autoMidpoint === true) {
      nextPath.push(need);
      autoInserted = need;
    } else if (state.strictMidpoint) {
      fail('PUZZLE_RULE', `Cannot jump ${prev}->${dot} without visiting midpoint ${need}`);
    }
  }
  nextPath.push(dot);
  const next = {
    version: 1,
    game: 'android-pattern',
    path: nextPath,
    strictMidpoint: state.strictMidpoint,
  };
  validateExtPuzzleState('android-pattern', next);
  return { state: next, autoInserted, inspection: inspectAndroidPattern(nextPath) };
}

export function generateCanonicalMagicSquare(n) {
  if (!Number.isInteger(n) || n < 3 || n > 15) {
    fail('PUZZLE_SIZE', 'Magic square order must be an integer in 3..15');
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
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) grid[r][c] = r * n + c + 1;
    }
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
        const tmp = grid[r][col];
        grid[r][col] = grid[r + m][col];
        grid[r + m][col] = tmp;
      }
    }
    for (let r = 0; r < m; r++) {
      for (let j = 0; j < k - 1; j++) {
        const col = n - 1 - j;
        const tmp = grid[r][col];
        grid[r][col] = grid[r + m][col];
        grid[r + m][col] = tmp;
      }
    }
  }
  return grid;
}

export function inspectMagicSquare(state) {
  validateExtPuzzleState('magic-square', state);
  const n = state.size;
  const magicConstant = (n * (n * n + 1)) / 2;
  const present = new Set();
  let filledCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = state.cells[r][c];
      if (v !== null) {
        filledCount++;
        present.add(v);
      }
    }
  }
  const missing = [];
  for (let k = 1; k <= n * n; k++) {
    if (!present.has(k)) missing.push(k);
  }
  const rowSums = state.cells.map(row => (row.some(v => v === null) ? null : row.reduce((a, b) => a + b, 0)));
  const colSums = Array.from({ length: n }, (_, c) => {
    const col = state.cells.map(row => row[c]);
    return col.some(v => v === null) ? null : col.reduce((a, b) => a + b, 0);
  });
  const mainVals = Array.from({ length: n }, (_, i) => state.cells[i][i]);
  const antiVals = Array.from({ length: n }, (_, i) => state.cells[i][n - 1 - i]);
  const mainDiagSum = mainVals.some(v => v === null) ? null : mainVals.reduce((a, b) => a + b, 0);
  const antiDiagSum = antiVals.some(v => v === null) ? null : antiVals.reduce((a, b) => a + b, 0);
  const isComplete = filledCount === n * n;
  const isStandardDomain = isComplete && missing.length === 0;
  const isMagic = isStandardDomain
    && rowSums.every(s => s === magicConstant)
    && colSums.every(s => s === magicConstant)
    && mainDiagSum === magicConstant
    && antiDiagSum === magicConstant;
  return {
    size: n,
    magicConstant,
    filledCount,
    isComplete,
    isStandardDomain,
    isMagic,
    rowSums,
    colSums,
    mainDiagSum,
    antiDiagSum,
    missing,
  };
}

export function toggleBiologyLifeCell(state, row, col) {
  validateExtPuzzleState('biology', state);
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= state.rows || col >= state.cols) {
    fail('PUZZLE_POSITION', 'Cell is outside the Game of Life grid');
  }
  const next = structuredClone(state);
  next.cells[row][col] = next.cells[row][col] ? 0 : 1;
  return next;
}

export function toggleMazeCell(state, row, col) {
  validateExtPuzzleState('maze', state);
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= state.rows || col >= state.cols) {
    fail('PUZZLE_POSITION', 'Cell is outside the maze grid');
  }
  if ((row === state.start.row && col === state.start.col) || (row === state.end.row && col === state.end.col)) {
    fail('PUZZLE_CELL', 'Cannot place a wall on the maze start or end cell');
  }
  const next = structuredClone(state);
  next.cells[row][col] = next.cells[row][col] === '#' ? '.' : '#';
  return next;
}

export function inspectMaze(state) {
  validateExtPuzzleState('maze', state);
  const { rows, cols, cells, start, end } = state;
  let wallCount = 0;
  let openCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c] === '#') wallCount++;
      else openCount++;
    }
  }
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue = [[start.row, start.col]];
  dist[start.row][start.col] = 0;
  let head = 0;
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  while (head < queue.length) {
    const [r, c] = queue[head++];
    if (r === end.row && c === end.col) break;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nc >= 0 && nr < rows && nc < cols && cells[nr][nc] === '.' && dist[nr][nc] === -1) {
        dist[nr][nc] = dist[r][c] + 1;
        queue.push([nr, nc]);
      }
    }
  }
  const shortestPathLength = dist[end.row][end.col] >= 0 ? dist[end.row][end.col] : null;
  return {
    rows,
    cols,
    wallCount,
    openCount,
    reachable: shortestPathLength !== null,
    shortestPathLength,
  };
}

export function describeTarotCard(index) {
  if (!Number.isInteger(index) || index < 0 || index > 77) {
    fail('PUZZLE_SIZE', 'Tarot card index must be an integer in 0..77');
  }
  if (index < 22) {
    const major = TAROT_MAJOR_ARCANA[index];
    return deepFreeze({
      schemaVersion: 1,
      arcana: 'major',
      index: major.index,
      roman: major.roman,
      name: major.name,
      nameZh: major.nameZh,
      element: major.element,
      motif: major.motif,
      palette: { ...major.palette },
    });
  }
  const minorIdx = index - 22;
  const suit = TAROT_MINOR_SUITS[Math.floor(minorIdx / 14)];
  const rank = TAROT_MINOR_RANKS[minorIdx % 14];
  return deepFreeze({
    schemaVersion: 1,
    arcana: 'minor',
    index,
    suit,
    suitZh: TAROT_MINOR_SUITS_ZH[suit],
    rank,
    name: `${rank} of ${suit}`,
    nameZh: `${TAROT_MINOR_SUITS_ZH[suit]} ${rank}`,
  });
}

export function playingCardIndex(suit, rank) {
  const sIdx = PLAYING_CARD_SUITS.indexOf(suit);
  const rIdx = PLAYING_CARD_RANKS.indexOf(rank);
  if (sIdx < 0 || rIdx < 0) fail('PUZZLE_TOKEN', 'Playing card requires valid suit (S/H/D/C) and rank (A,2..10,J,Q,K)');
  return sIdx * 13 + rIdx;
}

export function playingCardFromIndex(index) {
  if (!Number.isInteger(index) || index < 0 || index > 51) {
    fail('PUZZLE_SIZE', 'Playing card index must be an integer in 0..51');
  }
  return {
    suit: PLAYING_CARD_SUITS[Math.floor(index / 13)],
    rank: PLAYING_CARD_RANKS[index % 13],
  };
}

export function describePlayingCard(suit, rank) {
  const index = playingCardIndex(suit, rank);
  const meta = PLAYING_CARD_SUIT_META[suit];
  return deepFreeze({
    schemaVersion: 1,
    index,
    code: `${rank}${suit}`,
    display: `${rank}${meta.symbol}`,
    suit,
    rank,
    symbol: meta.symbol,
    color: meta.color,
    hex: meta.hex,
    labelEn: `${rank} of ${meta.nameEn}`,
    labelZh: `${meta.nameZh} ${rank}`,
  });
}

function parseSingleSetCard(cardOrCode) {
  if (typeof cardOrCode === 'string') {
    const s = cardOrCode.trim().toUpperCase();
    if (!/^[123][RGBP][SDO][SEHO]$/.test(s)) {
      fail('PUZZLE_TOKEN', `Invalid Set card code "${cardOrCode}"; expected [123][RGBP][SDO][SEHO]`);
    }
    return { count: s[0], color: s[1], shape: s[2], shading: s[3] };
  }
  if (!exactKeys(cardOrCode, ['count', 'color', 'shape', 'shading'])) {
    fail('PUZZLE_SCHEMA', 'Set card must have exact keys count, color, shape, shading');
  }
  if (!SET_COUNTS.has(cardOrCode.count) || !SET_COLORS.has(cardOrCode.color) || !SET_SHAPES.has(cardOrCode.shape) || !SET_SHADINGS.has(cardOrCode.shading)) {
    fail('PUZZLE_TOKEN', 'Set card contains invalid attribute codes');
  }
  return {
    count: cardOrCode.count,
    color: cardOrCode.color,
    shape: cardOrCode.shape,
    shading: cardOrCode.shading,
  };
}

function buildSetSquigglePath(cx, cy) {
  return [
    `M ${cx - 36} ${cy + 4}`,
    `C ${cx - 36} ${cy - 16}, ${cx - 14} ${cy - 18}, ${cx} ${cy - 8}`,
    `C ${cx + 12} ${cy + 1}, ${cx + 26} ${cy - 15}, ${cx + 36} ${cy - 6}`,
    `C ${cx + 40} ${cy + 4}, ${cx + 28} ${cy + 18}, ${cx + 12} ${cy + 14}`,
    `C ${cx - 2} ${cy + 10}, ${cx - 14} ${cy + 18}, ${cx - 28} ${cy + 14}`,
    `C ${cx - 36} ${cy + 11}, ${cx - 38} ${cy + 8}, ${cx - 36} ${cy + 4}`,
    'Z',
  ].join(' ');
}

function buildSetSymbolDescriptor(shapeCode, cx, cy, index, fill, stroke, strokeWidth) {
  const halfW = 38;
  const halfH = 17;
  if (shapeCode === 'O') {
    return {
      index,
      shape: 'oval',
      tag: 'rect',
      cx,
      cy,
      x: cx - halfW,
      y: cy - halfH,
      width: halfW * 2,
      height: halfH * 2,
      rx: halfH,
      ry: halfH,
      fill,
      stroke,
      strokeWidth,
    };
  }
  if (shapeCode === 'D') {
    return {
      index,
      shape: 'diamond',
      tag: 'polygon',
      cx,
      cy,
      width: halfW * 2,
      height: halfH * 2,
      points: `${cx},${cy - halfH} ${cx + halfW},${cy} ${cx},${cy + halfH} ${cx - halfW},${cy}`,
      fill,
      stroke,
      strokeWidth,
      strokeLinejoin: 'round',
    };
  }
  return {
    index,
    shape: 'squiggle',
    tag: 'path',
    cx,
    cy,
    width: halfW * 2,
    height: halfH * 2,
    d: buildSetSquigglePath(cx, cy),
    fill,
    stroke,
    strokeWidth,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
  };
}

export function describeSetCardSvg(cardOrCode) {
  const card = parseSingleSetCard(cardOrCode);
  const code = `${card.count}${card.color}${card.shape}${card.shading}`;
  const countNum = Number(card.count);
  const colorMeta = SET_VISUAL_COLORS[card.color];
  const shapeMeta = SET_VISUAL_SHAPES[card.shape];
  const shadingMeta = SET_VISUAL_SHADINGS[card.shading];
  const strokeWidth = 3.5;
  const patternId = shadingMeta.key === 'striped' ? `set-stripe-${card.color}` : null;
  const fill = shadingMeta.key === 'solid'
    ? colorMeta.fillSolid
    : shadingMeta.key === 'striped'
      ? `url(#${patternId})`
      : 'none';
  const defs = patternId
    ? [{
        tag: 'pattern',
        id: patternId,
        width: 6,
        height: 6,
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(45)',
        children: [{
          tag: 'line',
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 6,
          stroke: colorMeta.stroke,
          strokeWidth: 2,
        }],
      }]
    : [];
  const ys = SET_SLOT_Y[card.count];
  const symbols = ys.map((cy, idx) =>
    buildSetSymbolDescriptor(card.shape, 60, cy, idx, fill, colorMeta.stroke, strokeWidth)
  );
  const shapeWordEn = countNum === 1 ? shapeMeta.labelEn : shapeMeta.pluralEn;
  return deepFreeze({
    schemaVersion: 1,
    code,
    attributes: {
      count: countNum,
      countCode: card.count,
      color: colorMeta.key,
      colorCode: card.color,
      shape: shapeMeta.key,
      shapeCode: card.shape,
      shading: shadingMeta.key,
      shadingCode: card.shading,
    },
    viewBox: { ...SET_CARD_VIEWBOX },
    frame: {
      tag: 'rect',
      x: 4,
      y: 4,
      width: 112,
      height: 172,
      rx: 12,
      ry: 12,
      fill: '#FFFFFF',
      stroke: '#D0D7DE',
      strokeWidth: 2,
    },
    palette: {
      stroke: colorMeta.stroke,
      fill,
      patternId,
      strokeWidth,
      stripeAngle: shadingMeta.key === 'striped' ? 45 : null,
      stripeSpacing: shadingMeta.key === 'striped' ? 6 : null,
      cardBackground: '#FFFFFF',
      cardBorder: '#D0D7DE',
    },
    defs,
    symbols,
    accessibility: {
      labelEn: `${countNum} ${colorMeta.labelEn} ${shadingMeta.labelEn} ${shapeWordEn}`,
      labelZh: `${countNum} 个${colorMeta.labelZh}${shadingMeta.labelZh}${shapeMeta.labelZh}`,
    },
  });
}

export function buildSetDeckDescriptors(options = {}) {
  const opts = assertOptionalRecord(options, 'options');
  if (!allowedKeys(opts, ['colorThird', 'shadingEmpty'])) {
    fail('PUZZLE_SCHEMA', 'Unsupported options for Set visual deck');
  }
  const colorThird = opts.colorThird ?? 'P';
  const shadingEmpty = opts.shadingEmpty ?? 'E';
  if (colorThird !== 'P' && colorThird !== 'B') {
    fail('PUZZLE_PARAMETER', 'Set deck colorThird must be "P" or "B"');
  }
  if (shadingEmpty !== 'E' && shadingEmpty !== 'O') {
    fail('PUZZLE_PARAMETER', 'Set deck shadingEmpty must be "E" or "O"');
  }
  const colors = ['R', 'G', colorThird];
  const shapes = ['S', 'D', 'O'];
  const shadings = ['S', 'H', shadingEmpty];
  const deck = [];
  for (const count of SET_VISUAL_COUNTS) {
    for (const color of colors) {
      for (const shape of shapes) {
        for (const shading of shadings) {
          deck.push(describeSetCardSvg({ count, color, shape, shading }));
        }
      }
    }
  }
  return Object.freeze(deck);
}

export function describeSetTable(state) {
  validateExtPuzzleState('set', state);
  const cards = state.cards.map(c => describeSetCardSvg(c));
  const codes = cards.map(c => c.code);
  return deepFreeze({
    schemaVersion: 1,
    count: cards.length,
    minCards: EXT_PUZZLE_SPECS.set.minCards,
    maxCards: EXT_PUZZLE_SPECS.set.maxCards,
    remainingSlots: EXT_PUZZLE_SPECS.set.maxCards - cards.length,
    codes,
    cards,
  });
}

// ---------------------------------------------------------------------------
// Arithmetic slot syntax check for holecalc (mirrors solver grammar)
// ---------------------------------------------------------------------------

function checkHolecalcSyntax(slots, mode) {
  const raw = slots.map(slot => {
    if (slot.kind === 'hole') return mode === 'operators' ? '+' : '1';
    return slot.value;
  }).join('');
  const toks = raw.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!toks || toks.join('') !== raw) {
    fail('PUZZLE_TOKEN', 'Expression side contains unrecognized syntax');
  }
  let i = 0;
  const peek = () => toks[i];
  const eat = t => { if (toks[i] === t) { i++; return true; } return false; };
  const parseExpr = () => {
    parseTerm();
    while (peek() === '+' || peek() === '-') { i++; parseTerm(); }
  };
  const parseTerm = () => {
    parseFactor();
    while (peek() === '*' || peek() === '/') { i++; parseFactor(); }
  };
  const parseFactor = () => {
    if (eat('-')) { parseFactor(); return; }
    if (eat('(')) {
      parseExpr();
      if (!eat(')')) fail('PUZZLE_SHAPE', 'Unbalanced parentheses in expression');
      return;
    }
    const tok = toks[i++];
    if (!tok || !/^\d+(?:\.\d+)?$/.test(tok)) {
      fail('PUZZLE_SHAPE', 'Malformed arithmetic slot sequence');
    }
  };
  parseExpr();
  if (i !== toks.length) fail('PUZZLE_SHAPE', 'Trailing tokens in arithmetic expression');
}

function validateHolecalcSide(slots, sideName, maxSlots) {
  if (!dense(slots) || slots.length < 1 || slots.length > maxSlots) {
    fail('PUZZLE_SIZE', `Holecalc ${sideName} must contain 1..${maxSlots} slots`);
  }
  let depth = 0;
  let holes = 0;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (!exactKeys(slot, ['kind', 'value'])) {
      fail('PUZZLE_SCHEMA', `Holecalc ${sideName} slot ${i + 1} has invalid keys`);
    }
    if (typeof slot.value !== 'string') {
      fail('PUZZLE_TOKEN', `Holecalc ${sideName} slot ${i + 1} value must be a string`);
    }
    if (slot.kind === 'number') {
      if (!/^\d+(?:\.\d+)?$/.test(slot.value) || slot.value.length > 16) {
        fail('PUZZLE_TOKEN', `Holecalc ${sideName} slot ${i + 1} must be a valid number`);
      }
    } else if (slot.kind === 'op') {
      if (!HOLECALC_OPERATORS.includes(slot.value)) {
        fail('PUZZLE_TOKEN', `Holecalc ${sideName} slot ${i + 1} must be one of + - * /`);
      }
    } else if (slot.kind === 'paren') {
      if (slot.value === '(') depth++;
      else if (slot.value === ')') {
        depth--;
        if (depth < 0) fail('PUZZLE_SHAPE', `Unmatched ")" in holecalc ${sideName}`);
      } else {
        fail('PUZZLE_TOKEN', `Holecalc ${sideName} slot ${i + 1} paren must be "(" or ")"`);
      }
    } else if (slot.kind === 'hole') {
      if (slot.value !== '?') fail('PUZZLE_TOKEN', `Holecalc ${sideName} hole slot must have value "?"`);
      holes++;
    } else {
      fail('PUZZLE_TOKEN', `Unknown holecalc slot kind "${slot.kind}"`);
    }
  }
  if (depth !== 0) fail('PUZZLE_SHAPE', `Unbalanced parentheses in holecalc ${sideName}`);
  return holes;
}

function serializeHolecalcSide(slots) {
  let out = '';
  for (let i = 0; i < slots.length; i++) {
    const cur = slots[i];
    const prev = i > 0 ? slots[i - 1] : null;
    if (i > 0 && prev.value !== '(' && cur.value !== ')') out += ' ';
    out += cur.value;
  }
  return out;
}

function tokenizeHolecalcSide(rawSide) {
  const s = rawSide.trim();
  if (!s) fail('PUZZLE_EMPTY', 'Expression side cannot be empty');
  const rawTokens = s.match(/\d+(?:\.\d+)?|[+\-*/()?]|\S/g) || [];
  if (!rawTokens.length) fail('PUZZLE_EMPTY', 'Expression side cannot be empty');
  return rawTokens.map(tok => {
    if (/^\d+(?:\.\d+)?$/.test(tok)) return { kind: 'number', value: tok };
    if (HOLECALC_OPERATORS.includes(tok)) return { kind: 'op', value: tok };
    if (tok === '(' || tok === ')') return { kind: 'paren', value: tok };
    if (tok === '?') return { kind: 'hole', value: '?' };
    fail('PUZZLE_TOKEN', `Unsupported holecalc token "${tok}"`);
  });
}

// ---------------------------------------------------------------------------
// Core Contract: validate, serialize, parse
// ---------------------------------------------------------------------------

export function validateExtPuzzleState(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  const safeParams = assertOptionalRecord(params, 'params');
  if (!isRecord(state) || state.version !== 1 || state.game !== spec.game) {
    fail('PUZZLE_SCHEMA', 'Invalid extended puzzle state identity');
  }

  if (spec.game === 'android-pattern') {
    if (!exactKeys(state, ['version', 'game', 'path', 'strictMidpoint'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Android Pattern state keys');
    }
    if (typeof state.strictMidpoint !== 'boolean') {
      fail('PUZZLE_SCHEMA', 'Android Pattern strictMidpoint must be a boolean');
    }
    if (safeParams.output !== undefined && safeParams.output !== '' && !ANDROID_OUTPUT_MODES.includes(safeParams.output)) {
      fail('PUZZLE_PARAMETER', 'Android Pattern output parameter must be validate, byte_array, or sha1_hash');
    }
    const report = inspectAndroidPattern(state.path);
    if (report.duplicates.length > 0) {
      fail('PUZZLE_DUPLICATE', `Android Pattern cannot repeat dot ${report.duplicates[0].dot}`);
    }
    if (state.strictMidpoint && report.skippedMidpoints.length > 0) {
      const first = report.skippedMidpoints[0];
      fail('PUZZLE_RULE', `Android Pattern jump ${first.from}->${first.to} skips unvisited midpoint ${first.midpoint}`);
    }
    return state;
  }

  if (spec.game === 'countdown') {
    if (!exactKeys(state, ['version', 'game', 'tiles', 'target'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Countdown state keys');
    }
    if (!dense(state.tiles) || state.tiles.length < spec.minTiles || state.tiles.length > spec.maxTiles) {
      fail('PUZZLE_SIZE', `Countdown requires ${spec.minTiles}..${spec.maxTiles} number tiles`);
    }
    for (let i = 0; i < state.tiles.length; i++) {
      const v = state.tiles[i];
      if (!Number.isInteger(v) || v < spec.minTileValue || v > spec.maxTileValue) {
        fail('PUZZLE_TOKEN', `Countdown tile ${i + 1} must be an integer in ${spec.minTileValue}..${spec.maxTileValue}`);
      }
    }
    if (!Number.isInteger(state.target) || state.target < spec.minTarget || state.target > spec.maxTarget) {
      fail('PUZZLE_SIZE', `Countdown target must be an integer in ${spec.minTarget}..${spec.maxTarget}`);
    }
    const mode = safeParams.mode !== undefined && safeParams.mode !== '' ? safeParams.mode : 'countdown';
    if (!COUNTDOWN_MODES.includes(mode)) {
      fail('PUZZLE_PARAMETER', 'Countdown mode must be countdown, 24, mathador, krypto, or allten');
    }
    if (mode === 'allten' && state.tiles.length !== 4) {
      fail('PUZZLE_SHAPE', 'All Ten mode requires exactly 4 number tiles');
    }
    if (safeParams.frac !== undefined && safeParams.frac !== '' && !COUNTDOWN_FRAC_MODES.includes(safeParams.frac)) {
      fail('PUZZLE_PARAMETER', 'Countdown frac parameter must be non or oui');
    }
    return state;
  }

  if (spec.game === 'holecalc') {
    if (!exactKeys(state, ['version', 'game', 'lhs', 'rhs'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Holecalc state keys');
    }
    const mode = safeParams.mode !== undefined && safeParams.mode !== '' ? safeParams.mode : 'numbers';
    if (!HOLECALC_MODES.includes(mode)) {
      fail('PUZZLE_PARAMETER', 'Holecalc mode must be numbers or operators');
    }
    const lhsHoles = validateHolecalcSide(state.lhs, 'LHS', spec.maxSlotsPerSide);
    const rhsHoles = validateHolecalcSide(state.rhs, 'RHS', spec.maxSlotsPerSide);
    const totalHoles = lhsHoles + rhsHoles;
    if (totalHoles < spec.minHoles) {
      fail('PUZZLE_EMPTY', 'Holecalc requires at least one "?" blank slot');
    }
    const maxHoles = mode === 'operators' ? spec.maxOperatorHoles : spec.maxNumberHoles;
    if (totalHoles > maxHoles) {
      fail('PUZZLE_LIMIT', `Holecalc ${mode} mode supports at most ${maxHoles} blank slots`);
    }
    checkHolecalcSyntax(state.lhs, mode);
    checkHolecalcSyntax(state.rhs, mode);
    return state;
  }

  if (spec.game === 'magic-square') {
    if (!exactKeys(state, ['version', 'game', 'size', 'cells'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Magic Square state keys');
    }
    const n = state.size;
    if (!Number.isInteger(n) || n < spec.minSize || n > spec.maxSize) {
      fail('PUZZLE_SIZE', `Magic Square order must be an integer in ${spec.minSize}..${spec.maxSize}`);
    }
    if (!dense(state.cells) || state.cells.length !== n || state.cells.some(r => !dense(r) || r.length !== n)) {
      fail('PUZZLE_SHAPE', `Magic Square grid must be ${n}x${n}`);
    }
    const maxVal = n * n;
    const seen = new Set();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = state.cells[r][c];
        if (v === null) continue;
        if (!Number.isInteger(v) || v < 1 || v > maxVal) {
          fail('PUZZLE_CELL', `Magic Square cell (${r + 1},${c + 1}) must be null or an integer in 1..${maxVal}`);
        }
        if (seen.has(v)) {
          fail('PUZZLE_DUPLICATE', `Duplicate value ${v} in Magic Square grid`);
        }
        seen.add(v);
      }
    }
    if (safeParams.n !== undefined && String(safeParams.n).trim() !== '') {
      const pn = Number(String(safeParams.n).trim());
      if (!Number.isInteger(pn) || pn < spec.minSize || pn > spec.maxSize) {
        fail('PUZZLE_PARAMETER', `Magic Square parameter n must be an integer in ${spec.minSize}..${spec.maxSize}`);
      }
      if (pn !== n) {
        fail('PUZZLE_PARAMETER', 'Magic Square order parameter disagrees with grid size');
      }
    }
    return state;
  }

  if (spec.game === 'biology') {
    if (!exactKeys(state, ['version', 'game', 'mode', 'rows', 'cols', 'cells', 'steps', 'sequence'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Biology state keys');
    }
    if (!BIOLOGY_MODES.includes(state.mode)) {
      fail('PUZZLE_PARAMETER', 'Biology mode must be codon, translate, reverse, or life');
    }
    if (safeParams.mode !== undefined && safeParams.mode !== '' && !BIOLOGY_MODES.includes(safeParams.mode)) {
      fail('PUZZLE_PARAMETER', 'Biology mode parameter must be codon, translate, reverse, or life');
    }
    const activeMode = safeParams.mode !== undefined && safeParams.mode !== '' ? safeParams.mode : state.mode;
    if (!Number.isInteger(state.rows) || !Number.isInteger(state.cols)
      || state.rows < spec.minRows || state.rows > spec.maxRows
      || state.cols < spec.minCols || state.cols > spec.maxCols
      || state.rows * state.cols > spec.maxCells) {
      fail('PUZZLE_SIZE', `Game of Life grid must be ${spec.minRows}..${spec.maxRows} by ${spec.minCols}..${spec.maxCols}`);
    }
    if (!dense(state.cells) || state.cells.length !== state.rows || state.cells.some(r => !dense(r) || r.length !== state.cols)) {
      fail('PUZZLE_SHAPE', `Game of Life grid must contain ${state.rows} rows of ${state.cols} cells`);
    }
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const v = state.cells[r][c];
        if (v !== 0 && v !== 1) {
          fail('PUZZLE_CELL', `Game of Life cell (${r + 1},${c + 1}) must be binary 0 or 1`);
        }
      }
    }
    if (!Number.isInteger(state.steps) || state.steps < spec.minSteps || state.steps > spec.maxSteps) {
      fail('PUZZLE_SIZE', `Game of Life steps must be an integer in ${spec.minSteps}..${spec.maxSteps}`);
    }
    if (typeof state.sequence !== 'string' || state.sequence.length > EXT_PUZZLE_TEXT_LIMIT || /[\r\n]/.test(state.sequence)) {
      fail('PUZZLE_TOKEN', 'Biology sequence must be a bounded single-line string');
    }
    if (activeMode === 'codon' || activeMode === 'translate') {
      const cleaned = state.sequence.trim().replace(/[\s-]+/g, '').toUpperCase();
      if (!cleaned || !/^[ACGTU]+$/.test(cleaned)) {
        fail('PUZZLE_TOKEN', 'DNA/RNA sequence may only contain A, C, G, T, U bases');
      }
      if (cleaned.length < 3) {
        fail('PUZZLE_SIZE', 'DNA/RNA codon translation requires at least 3 nucleotide bases');
      }
    } else if (activeMode === 'reverse') {
      const cleaned = state.sequence.trim().replace(/\s+/g, '').toUpperCase();
      if (!cleaned) fail('PUZZLE_EMPTY', 'Amino acid sequence cannot be empty');
      for (const ch of cleaned) {
        if (!BIOLOGY_AMINO_SET.has(ch)) {
          fail('PUZZLE_TOKEN', `Unsupported amino acid symbol "${ch}"`);
        }
      }
    }
    return state;
  }

  if (spec.game === 'maze') {
    if (!exactKeys(state, ['version', 'game', 'rows', 'cols', 'cells', 'start', 'end'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Maze state keys');
    }
    if (!Number.isInteger(state.rows) || !Number.isInteger(state.cols)
      || state.rows < spec.minRows || state.rows > spec.maxRows
      || state.cols < spec.minCols || state.cols > spec.maxCols
      || state.rows * state.cols > spec.maxCells) {
      fail('PUZZLE_SIZE', `Maze dimensions must be ${spec.minRows}..${spec.maxRows} rows by ${spec.minCols}..${spec.maxCols} cols`);
    }
    if (!dense(state.cells) || state.cells.length !== state.rows || state.cells.some(r => !dense(r) || r.length !== state.cols)) {
      fail('PUZZLE_SHAPE', `Maze grid must contain ${state.rows} rows of ${state.cols} cells`);
    }
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const ch = state.cells[r][c];
        if (ch !== '.' && ch !== '#') {
          fail('PUZZLE_CELL', `Maze cell (${r + 1},${c + 1}) must be "." or "#"`);
        }
      }
    }
    for (const [label, pt] of [['start', state.start], ['end', state.end]]) {
      if (!exactKeys(pt, ['row', 'col'])) {
        fail('PUZZLE_SCHEMA', `Maze ${label} must have exact keys row and col`);
      }
      if (!Number.isInteger(pt.row) || !Number.isInteger(pt.col)
        || pt.row < 0 || pt.row >= state.rows || pt.col < 0 || pt.col >= state.cols) {
        fail('PUZZLE_POSITION', `Maze ${label} coordinate is outside the grid`);
      }
      if (state.cells[pt.row][pt.col] === '#') {
        fail('PUZZLE_CELL', `Maze ${label} cannot lie on a wall cell`);
      }
    }
    if (state.start.row === state.end.row && state.start.col === state.end.col) {
      fail('PUZZLE_DUPLICATE', 'Maze start and end coordinates must be distinct');
    }
    for (const [key, label] of [['w', 'width'], ['h', 'height']]) {
      if (safeParams[key] !== undefined && String(safeParams[key]).trim() !== '') {
        const v = Number(String(safeParams[key]).trim());
        if (!Number.isInteger(v) || v < 2 || v > 30) {
          fail('PUZZLE_PARAMETER', `Maze ${label} parameter must be an integer in 2..30`);
        }
      }
    }
    return state;
  }

  if (spec.game === 'tarot') {
    if (!exactKeys(state, ['version', 'game', 'arcana', 'index', 'outputFormat'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Tarot state keys');
    }
    if (state.arcana !== 'major' && state.arcana !== 'minor') {
      fail('PUZZLE_TOKEN', 'Tarot arcana must be "major" or "minor"');
    }
    if (state.outputFormat !== 'name' && state.outputFormat !== 'index') {
      fail('PUZZLE_TOKEN', 'Tarot outputFormat must be "name" or "index"');
    }
    if (!Number.isInteger(state.index) || state.index < spec.minIndex || state.index > spec.maxIndex) {
      fail('PUZZLE_SIZE', `Tarot card index must be an integer in ${spec.minIndex}..${spec.maxIndex}`);
    }
    if (state.arcana === 'major' && state.index >= spec.majorCount) {
      fail('PUZZLE_SHAPE', 'Major Arcana index must be in 0..21');
    }
    if (state.arcana === 'minor' && state.index < spec.majorCount) {
      fail('PUZZLE_SHAPE', 'Minor Arcana index must be in 22..77');
    }
    if (state.arcana === 'minor' && state.outputFormat === 'name') {
      fail('PUZZLE_SCHEMA', 'Minor Arcana cards must serialize by numeric index (22..77)');
    }
    return state;
  }

  if (spec.game === 'playing-cards') {
    if (!exactKeys(state, ['version', 'game', 'suit', 'rank', 'outputFormat'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Playing Cards state keys');
    }
    if (typeof state.suit !== 'string' || !PLAYING_CARD_SUITS.includes(state.suit)) {
      fail('PUZZLE_TOKEN', 'Playing card suit must be S, H, D, or C');
    }
    if (typeof state.rank !== 'string' || !PLAYING_CARD_RANKS.includes(state.rank)) {
      fail('PUZZLE_TOKEN', 'Playing card rank must be A, 2..10, J, Q, or K');
    }
    if (state.outputFormat !== 'code' && state.outputFormat !== 'index') {
      fail('PUZZLE_TOKEN', 'Playing card outputFormat must be "code" or "index"');
    }
    return state;
  }

  if (spec.game === 'set') {
    if (!exactKeys(state, ['version', 'game', 'cards'])) {
      fail('PUZZLE_SCHEMA', 'Invalid Set state keys');
    }
    if (!dense(state.cards) || state.cards.length < spec.minCards || state.cards.length > spec.maxCards) {
      fail('PUZZLE_SIZE', `Set requires ${spec.minCards}..${spec.maxCards} cards`);
    }
    const seen = new Set();
    for (let i = 0; i < state.cards.length; i++) {
      const card = parseSingleSetCard(state.cards[i]);
      const code = `${card.count}${card.color}${card.shape}${card.shading}`;
      if (seen.has(code)) fail('PUZZLE_DUPLICATE', `Duplicate Set card "${code}"`);
      seen.add(code);
    }
    return state;
  }

  fail('PUZZLE_GAME', 'Unsupported extended puzzle game');
}

export function serializeExtPuzzle(specOrGame, state, params = {}) {
  const spec = resolveSpec(specOrGame);
  const safeParams = assertOptionalRecord(params, 'params');
  validateExtPuzzleState(spec, state, safeParams);
  let out = '';

  if (spec.game === 'android-pattern') {
    out = state.path.join('');
  } else if (spec.game === 'countdown') {
    out = state.tiles.join(' ');
  } else if (spec.game === 'holecalc') {
    out = `${serializeHolecalcSide(state.lhs)} = ${serializeHolecalcSide(state.rhs)}`;
  } else if (spec.game === 'magic-square') {
    out = state.cells.map(row => row.map(v => (v === null ? '.' : String(v))).join(' ')).join('\n');
  } else if (spec.game === 'biology') {
    const activeMode = safeParams.mode !== undefined && safeParams.mode !== '' ? safeParams.mode : state.mode;
    if (activeMode === 'life') {
      out = state.cells.map(row => row.map(v => (v ? '#' : '.')).join('')).join('\n');
    } else {
      out = state.sequence.trim().replace(/\s+/g, '').toUpperCase();
    }
  } else if (spec.game === 'maze') {
    out = state.cells.map((row, r) => row.map((ch, c) => {
      if (r === state.start.row && c === state.start.col) return 'S';
      if (r === state.end.row && c === state.end.col) return 'E';
      return ch;
    }).join('')).join('\n');
  } else if (spec.game === 'tarot') {
    out = state.outputFormat === 'name' ? TAROT_MAJOR_ARCANA[state.index].name : String(state.index);
  } else if (spec.game === 'playing-cards') {
    out = state.outputFormat === 'index'
      ? String(playingCardIndex(state.suit, state.rank))
      : `${state.rank}${state.suit}`;
  } else if (spec.game === 'set') {
    out = state.cards.map(c => `${c.count}${c.color}${c.shape}${c.shading}`).join(' ');
  }

  if (out.length > EXT_PUZZLE_TEXT_LIMIT) {
    fail('PUZZLE_LIMIT', 'Serialized puzzle text exceeds 16 KiB');
  }
  return out;
}

function makeDefaultGliderCells() {
  return [
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 1, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 0, 0, 0],
  ];
}

export function parseExtPuzzle(specOrGame, text, options = {}) {
  const spec = resolveSpec(specOrGame);
  const opts = assertOptionalRecord(options, 'options');
  const params = extractParams(opts);
  const source = normalizeDoc(text);

  if (spec.game === 'android-pattern') {
    if (/[^1-9\s,;>→\-]/.test(source)) {
      fail('PUZZLE_TOKEN', 'Android pattern accepts only digits 1..9 and path separators');
    }
    const stripped = source.replace(/[\s,;>→\-]+/g, '');
    if (!stripped) fail('PUZZLE_EMPTY', 'Android pattern requires at least one digit in 1..9');
    const path = [...stripped].map(Number);
    const strictMidpoint = opts.strictMidpoint !== undefined ? opts.strictMidpoint : true;
    return validateExtPuzzleState(spec, { version: 1, game: 'android-pattern', path, strictMidpoint }, params);
  }

  if (spec.game === 'countdown') {
    let tilesPart = source;
    let inlineTarget = null;
    const arrowMatch = source.match(/^(.+?)(?:\s*(?:->|=>|→|=)\s*([+-]?\d+))$/);
    if (arrowMatch) {
      tilesPart = arrowMatch[1].trim();
      inlineTarget = Number(arrowMatch[2]);
    }
    const rawTokens = tilesPart.split(/[\s,;]+/).filter(Boolean);
    if (!rawTokens.length) fail('PUZZLE_EMPTY', 'Countdown requires 1..6 integer tiles');
    const tiles = rawTokens.map(tok => {
      if (!/^\d+$/.test(tok)) fail('PUZZLE_TOKEN', `Countdown tile "${tok}" must be a non-negative integer`);
      return Number(tok);
    });
    let target = 24;
    if (inlineTarget !== null) {
      target = inlineTarget;
    } else if (params.target !== undefined && String(params.target).trim() !== '') {
      const s = String(params.target).trim();
      if (!/^[+-]?\d+$/.test(s)) fail('PUZZLE_PARAMETER', `Countdown target "${s}" must be an integer`);
      target = Number(s);
    } else if (opts.target !== undefined && String(opts.target).trim() !== '') {
      const s = String(opts.target).trim();
      if (!/^[+-]?\d+$/.test(s)) fail('PUZZLE_PARAMETER', `Countdown target "${s}" must be an integer`);
      target = Number(s);
    }
    return validateExtPuzzleState(spec, { version: 1, game: 'countdown', tiles, target }, params);
  }

  if (spec.game === 'holecalc') {
    const normalized = source.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/？/g, '?');
    const parts = normalized.split('=');
    if (parts.length !== 2) {
      fail('PUZZLE_SHAPE', 'Holecalc equation must contain exactly one "="');
    }
    const lhs = tokenizeHolecalcSide(parts[0]);
    const rhs = tokenizeHolecalcSide(parts[1]);
    return validateExtPuzzleState(spec, { version: 1, game: 'holecalc', lhs, rhs }, params);
  }

  if (spec.game === 'magic-square') {
    if (/^[+-]?\d+$/.test(source)) {
      const n = Number(source);
      if (!Number.isInteger(n) || n < spec.minSize || n > spec.maxSize) {
        fail('PUZZLE_SIZE', `Magic Square order must be an integer in ${spec.minSize}..${spec.maxSize}`);
      }
      const cells = generateCanonicalMagicSquare(n);
      return validateExtPuzzleState(spec, { version: 1, game: 'magic-square', size: n, cells }, params);
    }
    const lines = source.split('\n').map(l => l.trim()).filter(Boolean);
    const n = lines.length;
    if (n < spec.minSize || n > spec.maxSize) {
      fail('PUZZLE_SIZE', `Magic Square grid must have ${spec.minSize}..${spec.maxSize} rows`);
    }
    const cells = lines.map((line, rIdx) => {
      const toks = line.split(/[\s,;]+/).filter(Boolean);
      if (toks.length !== n) {
        fail('PUZZLE_SHAPE', `Magic Square row ${rIdx + 1} must contain ${n} entries`);
      }
      return toks.map(tok => {
        if (tok === '.' || tok === '_' || tok === '?' || tok === '0') return null;
        if (!/^\d+$/.test(tok)) fail('PUZZLE_TOKEN', `Unsupported Magic Square cell "${tok}"`);
        return Number(tok);
      });
    });
    return validateExtPuzzleState(spec, { version: 1, game: 'magic-square', size: n, cells }, params);
  }

  if (spec.game === 'biology') {
    const rawMode = params.mode !== undefined && params.mode !== ''
      ? params.mode
      : (opts.mode !== undefined && opts.mode !== '' ? opts.mode : null);
    if (rawMode !== null && !BIOLOGY_MODES.includes(rawMode)) {
      fail('PUZZLE_PARAMETER', 'Biology mode must be codon, translate, reverse, or life');
    }
    const lines = source.split('\n').map(l => l.trim()).filter(Boolean);
    const looksLikeGrid = lines.length >= 2 && lines.every(l => /^[.#01O]+$/i.test(l));
    const mode = rawMode || (looksLikeGrid ? 'life' : 'codon');

    let steps = 1;
    const rawSteps = params.steps !== undefined && String(params.steps).trim() !== ''
      ? params.steps
      : opts.steps;
    if (rawSteps !== undefined && String(rawSteps).trim() !== '') {
      const s = String(rawSteps).trim();
      if (!/^\d+$/.test(s)) fail('PUZZLE_PARAMETER', 'Game of Life steps must be a non-negative integer');
      steps = Number(s);
    }

    if (mode === 'life') {
      if (lines.length < spec.minRows || lines.length > spec.maxRows) {
        fail('PUZZLE_SIZE', `Game of Life grid requires ${spec.minRows}..${spec.maxRows} rows`);
      }
      const cols = lines[0].length;
      if (lines.some(l => l.length !== cols)) {
        fail('PUZZLE_SHAPE', 'All Game of Life rows must have the same width');
      }
      const cells = lines.map(line => [...line].map(ch => {
        if (ch === '#' || ch === '1' || ch === 'O' || ch === 'o') return 1;
        if (ch === '.' || ch === '0') return 0;
        fail('PUZZLE_TOKEN', `Unsupported Game of Life cell symbol "${ch}"`);
      }));
      return validateExtPuzzleState(spec, {
        version: 1,
        game: 'biology',
        mode: 'life',
        rows: cells.length,
        cols,
        cells,
        steps,
        sequence: 'AUGGCCUUU',
      }, params);
    }

    const sequence = source.replace(/[\r\n\s]+/g, '').toUpperCase();
    return validateExtPuzzleState(spec, {
      version: 1,
      game: 'biology',
      mode,
      rows: 5,
      cols: 5,
      cells: makeDefaultGliderCells(),
      steps,
      sequence,
    }, params);
  }

  if (spec.game === 'maze') {
    const dimMatch = source.match(/^(\d+)(?:\s*[x×,\s]\s*(\d+))?$/i);
    if (dimMatch) {
      const cols = Number(dimMatch[1]);
      let rows = dimMatch[2] ? Number(dimMatch[2]) : cols;
      if (!dimMatch[2] && params.h !== undefined && String(params.h).trim() !== '') {
        const hs = String(params.h).trim();
        if (!/^\d+$/.test(hs)) fail('PUZZLE_PARAMETER', 'Maze height parameter must be an integer');
        rows = Number(hs);
      }
      if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < spec.minRows || rows > spec.maxRows || cols < spec.minCols || cols > spec.maxCols) {
        fail('PUZZLE_SIZE', `Maze dimensions must be ${spec.minRows}..${spec.maxRows} by ${spec.minCols}..${spec.maxCols}`);
      }
      const cells = Array.from({ length: rows }, () => Array(cols).fill('.'));
      return validateExtPuzzleState(spec, {
        version: 1,
        game: 'maze',
        rows,
        cols,
        cells,
        start: { row: 0, col: 0 },
        end: { row: rows - 1, col: cols - 1 },
      }, params);
    }

    let rawLines = text.replace(/\r\n?/g, '\n').split('\n');
    while (rawLines.length && !rawLines[0].trim()) rawLines.shift();
    while (rawLines.length && !rawLines[rawLines.length - 1].trim()) rawLines.pop();
    if (rawLines.length && /^\d+\s*[x×]\s*\d+\s+perfect\s+maze[：:]?$/i.test(rawLines[0].trim())) {
      rawLines = rawLines.slice(1);
    }
    if (rawLines.length < spec.minRows || rawLines.length > spec.maxRows) {
      fail('PUZZLE_SIZE', `Maze grid requires ${spec.minRows}..${spec.maxRows} rows`);
    }
    const cols = rawLines[0].length;
    if (rawLines.some(l => l.length !== cols)) {
      fail('PUZZLE_SHAPE', 'All Maze grid rows must have identical width');
    }
    let start = null;
    let end = null;
    const borderOpens = [];
    const allOpens = [];
    const cells = rawLines.map((line, r) => [...line].map((ch, c) => {
      if (ch === '#') return '#';
      if (ch === '.' || ch === ' ' || ch === '_') {
        allOpens.push({ row: r, col: c });
        if (r === 0 || c === 0 || r === rawLines.length - 1 || c === cols - 1) {
          borderOpens.push({ row: r, col: c });
        }
        return '.';
      }
      if (ch === 'S' || ch === 's') {
        if (start) fail('PUZZLE_DUPLICATE', 'Maze grid cannot define more than one start "S"');
        start = { row: r, col: c };
        return '.';
      }
      if (ch === 'E' || ch === 'e') {
        if (end) fail('PUZZLE_DUPLICATE', 'Maze grid cannot define more than one end "E"');
        end = { row: r, col: c };
        return '.';
      }
      fail('PUZZLE_TOKEN', `Unsupported Maze cell symbol "${ch}"`);
    }));
    if ((start && !end) || (!start && end)) {
      fail('PUZZLE_SHAPE', 'Maze grid must specify both "S" and "E", or omit both for border auto-detection');
    }
    if (!start && !end) {
      const pool = borderOpens.length >= 2 ? borderOpens : allOpens;
      if (pool.length < 2) fail('PUZZLE_SHAPE', 'Maze grid must have at least two open cells for start and end');
      start = pool[0];
      end = pool[pool.length - 1];
    }
    return validateExtPuzzleState(spec, {
      version: 1,
      game: 'maze',
      rows: cells.length,
      cols,
      cells,
      start,
      end,
    }, params);
  }

  if (spec.game === 'tarot') {
    if (/^[+-]?\d+$/.test(source)) {
      const n = Number(source);
      if (!Number.isInteger(n) || n < spec.minIndex || n > spec.maxIndex) {
        fail('PUZZLE_SIZE', `Tarot card index must be in ${spec.minIndex}..${spec.maxIndex}`);
      }
      return validateExtPuzzleState(spec, {
        version: 1,
        game: 'tarot',
        arcana: n < spec.majorCount ? 'major' : 'minor',
        index: n,
        outputFormat: 'index',
      }, params);
    }
    const normName = source.replace(/\s+/g, ' ').toLowerCase();
    const idx = TAROT_MAJOR_BY_LOWER.get(normName);
    if (idx === undefined) {
      fail('PUZZLE_TOKEN', `Unknown Tarot Major Arcana card "${source}"`);
    }
    return validateExtPuzzleState(spec, {
      version: 1,
      game: 'tarot',
      arcana: 'major',
      index: idx,
      outputFormat: 'name',
    }, params);
  }

  if (spec.game === 'playing-cards') {
    if (/^[+-]?\d+$/.test(source)) {
      const n = Number(source);
      if (!Number.isInteger(n) || n < spec.minIndex || n > spec.maxIndex) {
        fail('PUZZLE_SIZE', `Playing card index must be in ${spec.minIndex}..${spec.maxIndex}`);
      }
      const { suit, rank } = playingCardFromIndex(n);
      return validateExtPuzzleState(spec, {
        version: 1,
        game: 'playing-cards',
        suit,
        rank,
        outputFormat: 'index',
      }, params);
    }
    const m = source.match(/^(10|[2-9JQKA])\s*([SHDC♠♥♦♣])$/i);
    if (!m) {
      fail('PUZZLE_TOKEN', `Invalid playing card token "${source}"; expected e.g. AS, 10H, KD, or 0..51`);
    }
    const rank = m[1].toUpperCase();
    const rawSuit = m[2];
    const suit = PLAYING_CARD_SYM_TO_SUIT[rawSuit] || rawSuit.toUpperCase();
    return validateExtPuzzleState(spec, {
      version: 1,
      game: 'playing-cards',
      suit,
      rank,
      outputFormat: 'code',
    }, params);
  }

  if (spec.game === 'set') {
    const tokens = source.split(/[\s,;]+/).filter(Boolean);
    const cards = tokens.map(tok => parseSingleSetCard(tok));
    return validateExtPuzzleState(spec, { version: 1, game: 'set', cards }, params);
  }

  fail('PUZZLE_GAME', 'Unsupported extended puzzle game');
}

// ---------------------------------------------------------------------------
// Presets & Defaults
// ---------------------------------------------------------------------------

export const EXT_PUZZLE_PRESETS = Object.freeze({
  'android-pattern': Object.freeze([
    () => ({ version: 1, game: 'android-pattern', path: [1, 2, 3, 6, 9], strictMidpoint: true }),
    () => ({ version: 1, game: 'android-pattern', path: [2, 1, 3, 5, 7, 8, 9], strictMidpoint: true }),
    () => ({ version: 1, game: 'android-pattern', path: [1, 4, 7, 8, 9, 6, 3], strictMidpoint: true }),
  ]),
  countdown: Object.freeze([
    () => ({ version: 1, game: 'countdown', tiles: [100, 75, 50, 25, 6, 3], target: 475 }),
    () => ({ version: 1, game: 'countdown', tiles: [3, 3, 8, 8], target: 24 }),
    () => ({ version: 1, game: 'countdown', tiles: [1, 2, 3, 4], target: 24 }),
  ]),
  holecalc: Object.freeze([
    () => ({
      version: 1,
      game: 'holecalc',
      lhs: [
        { kind: 'number', value: '3' },
        { kind: 'op', value: '+' },
        { kind: 'hole', value: '?' },
      ],
      rhs: [{ kind: 'number', value: '7' }],
    }),
    () => ({
      version: 1,
      game: 'holecalc',
      lhs: [
        { kind: 'paren', value: '(' },
        { kind: 'hole', value: '?' },
        { kind: 'op', value: '+' },
        { kind: 'number', value: '2' },
        { kind: 'paren', value: ')' },
        { kind: 'op', value: '*' },
        { kind: 'hole', value: '?' },
      ],
      rhs: [{ kind: 'number', value: '20' }],
    }),
    () => ({
      version: 1,
      game: 'holecalc',
      lhs: [
        { kind: 'number', value: '3' },
        { kind: 'hole', value: '?' },
        { kind: 'number', value: '4' },
        { kind: 'hole', value: '?' },
        { kind: 'number', value: '2' },
      ],
      rhs: [{ kind: 'number', value: '14' }],
    }),
  ]),
  'magic-square': Object.freeze([
    () => ({ version: 1, game: 'magic-square', size: 3, cells: generateCanonicalMagicSquare(3) }),
    () => ({ version: 1, game: 'magic-square', size: 4, cells: generateCanonicalMagicSquare(4) }),
    () => ({ version: 1, game: 'magic-square', size: 5, cells: generateCanonicalMagicSquare(5) }),
  ]),
  biology: Object.freeze([
    () => ({
      version: 1,
      game: 'biology',
      mode: 'life',
      rows: 5,
      cols: 5,
      cells: makeDefaultGliderCells(),
      steps: 1,
      sequence: 'AUGGCCUUU',
    }),
    () => ({
      version: 1,
      game: 'biology',
      mode: 'codon',
      rows: 5,
      cols: 5,
      cells: makeDefaultGliderCells(),
      steps: 1,
      sequence: 'AUGGCCUUU',
    }),
    () => ({
      version: 1,
      game: 'biology',
      mode: 'reverse',
      rows: 5,
      cols: 5,
      cells: makeDefaultGliderCells(),
      steps: 1,
      sequence: 'MAF',
    }),
  ]),
  maze: Object.freeze([
    () => ({
      version: 1,
      game: 'maze',
      rows: 5,
      cols: 5,
      cells: [
        ['.', '.', '.', '#', '.'],
        ['.', '#', '.', '#', '.'],
        ['.', '#', '.', '.', '.'],
        ['.', '#', '#', '#', '.'],
        ['.', '.', '.', '.', '.'],
      ],
      start: { row: 0, col: 0 },
      end: { row: 4, col: 4 },
    }),
    () => ({
      version: 1,
      game: 'maze',
      rows: 4,
      cols: 6,
      cells: [
        ['.', '.', '#', '.', '.', '.'],
        ['#', '.', '#', '.', '#', '.'],
        ['.', '.', '.', '.', '#', '.'],
        ['.', '#', '#', '.', '.', '.'],
      ],
      start: { row: 0, col: 0 },
      end: { row: 3, col: 5 },
    }),
    () => ({
      version: 1,
      game: 'maze',
      rows: 3,
      cols: 3,
      cells: [
        ['.', '.', '.'],
        ['#', '#', '.'],
        ['.', '.', '.'],
      ],
      start: { row: 0, col: 0 },
      end: { row: 2, col: 0 },
    }),
  ]),
  tarot: Object.freeze([
    () => ({ version: 1, game: 'tarot', arcana: 'major', index: 0, outputFormat: 'name' }),
    () => ({ version: 1, game: 'tarot', arcana: 'major', index: 16, outputFormat: 'index' }),
    () => ({ version: 1, game: 'tarot', arcana: 'minor', index: 22, outputFormat: 'index' }),
  ]),
  'playing-cards': Object.freeze([
    () => ({ version: 1, game: 'playing-cards', suit: 'S', rank: 'A', outputFormat: 'code' }),
    () => ({ version: 1, game: 'playing-cards', suit: 'H', rank: '10', outputFormat: 'code' }),
    () => ({ version: 1, game: 'playing-cards', suit: 'C', rank: 'K', outputFormat: 'index' }),
  ]),
  set: Object.freeze([
    () => ({
      version: 1,
      game: 'set',
      cards: [
        { count: '1', color: 'R', shape: 'S', shading: 'S' },
        { count: '2', color: 'G', shape: 'D', shading: 'H' },
        { count: '3', color: 'P', shape: 'O', shading: 'E' },
        { count: '1', color: 'R', shape: 'D', shading: 'E' },
        { count: '2', color: 'R', shape: 'O', shading: 'E' },
        { count: '3', color: 'R', shape: 'S', shading: 'E' },
        { count: '1', color: 'G', shape: 'O', shading: 'S' },
        { count: '2', color: 'G', shape: 'S', shading: 'H' },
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
        { count: '2', color: 'G', shape: 'D', shading: 'H' },
        { count: '3', color: 'P', shape: 'O', shading: 'E' },
      ],
    }),
    () => ({
      version: 1,
      game: 'set',
      cards: [
        { count: '1', color: 'R', shape: 'O', shading: 'S' },
        { count: '1', color: 'G', shape: 'O', shading: 'H' },
        { count: '1', color: 'B', shape: 'O', shading: 'O' },
      ],
    }),
  ]),
});

export function defaultExtPuzzleState(specOrGame, optionsOrParams = {}) {
  const spec = resolveSpec(specOrGame);
  const params = extractParams(optionsOrParams);
  if (spec.game === 'biology') {
    const mode = params.mode && BIOLOGY_MODES.includes(params.mode) ? params.mode : 'life';
    const base = EXT_PUZZLE_PRESETS.biology[0]();
    base.mode = mode;
    if (mode === 'reverse') base.sequence = 'MAF';
    return validateExtPuzzleState(spec, base, params);
  }
  if (spec.game === 'holecalc' && params.mode === 'operators') {
    return validateExtPuzzleState(spec, EXT_PUZZLE_PRESETS.holecalc[2](), params);
  }
  if (spec.game === 'countdown' && params.mode === 'allten') {
    return validateExtPuzzleState(spec, EXT_PUZZLE_PRESETS.countdown[2](), params);
  }
  return validateExtPuzzleState(spec, EXT_PUZZLE_PRESETS[spec.game][0](), params);
}

export function exampleExtPuzzleState(specOrGame, variant = 0) {
  const spec = resolveSpec(specOrGame);
  const list = EXT_PUZZLE_PRESETS[spec.game];
  const idx = Number.isInteger(variant) && variant >= 0 && variant < list.length ? variant : 0;
  return list[idx]();
}

// ---------------------------------------------------------------------------
// Invocation Builder & Localized Errors
// ---------------------------------------------------------------------------

export function buildExtPuzzleInvocation(op, state, params = {}) {
  const spec = extPuzzleDeclaration(op);
  if (!spec) fail('PUZZLE_SCHEMA', 'Operation has no game-puzzle inputEditor declaration');
  const incomingParams = assertOptionalRecord(params, 'params');

  const mergedParams = {};
  for (const p of op.params || []) {
    if (p && typeof p.key === 'string' && !RESERVED_KEYS.has(p.key) && p.default !== undefined) {
      mergedParams[p.key] = p.default;
    }
  }
  for (const [k, v] of Object.entries(incomingParams)) {
    if (!RESERVED_KEYS.has(k) && v !== undefined) mergedParams[k] = v;
  }

  if (spec.game === 'magic-square' && isRecord(state) && Number.isInteger(state.size)) {
    mergedParams.n = String(state.size);
  } else if (spec.game === 'biology' && isRecord(state) && typeof state.mode === 'string') {
    if (!own(incomingParams, 'mode') || incomingParams.mode === undefined || incomingParams.mode === '') {
      mergedParams.mode = state.mode;
    }
  }

  validateExtPuzzleState(spec, state, mergedParams);
  const text = serializeExtPuzzle(spec, state, mergedParams);

  if (spec.game === 'countdown') {
    mergedParams.nums = text;
    mergedParams.target = String(state.target);
  } else if (spec.game === 'biology') {
    if (mergedParams.mode === 'life') {
      mergedParams.grid = text;
      mergedParams.steps = String(state.steps);
      mergedParams.seq = '';
    } else {
      mergedParams.seq = text;
      mergedParams.grid = '';
    }
  } else if (spec.game === 'maze') {
    mergedParams.w = String(state.cols);
    mergedParams.h = String(state.rows);
  }

  const fields = {};
  let input = text;
  if (spec.game === 'set' && Array.isArray(op.fields) && Array.isArray(state.cards) && state.cards.length <= op.fields.length) {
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

export function extPuzzleError(error, locale = 'en') {
  if (locale !== 'zh') return error?.message || String(error);
  const map = {
    PUZZLE_SCHEMA: '谜题状态结构或声明格式无效。',
    PUZZLE_GAME: '不支持此扩展谜题编辑器类型。',
    PUZZLE_EMPTY: '谜题输入为空或缺少必要槽位。',
    PUZZLE_LIMIT: '谜题规模或填空数量超出限制。',
    PUZZLE_SHAPE: '网格尺寸、括号匹配或字段组合不符合规则。',
    PUZZLE_SIZE: '阶数、数量或索引超出允许范围。',
    PUZZLE_CELL: '存在非法格值或起终点落在墙格上。',
    PUZZLE_TOKEN: '输入中包含非法字符或牌面记号。',
    PUZZLE_DUPLICATE: '节点、数字、起终点或卡牌存在重复。',
    PUZZLE_PARAMETER: '参数配置冲突或非法。',
    PUZZLE_POSITION: '目标格子坐标超出范围。',
    PUZZLE_RULE: '路径违反中间点规则（跳过了未经过的中间节点）。',
  };
  return map[error?.code] || error?.message || String(error);
}

// Contract aliases matching gamePuzzleContracts.js
export const PUZZLE_TEXT_LIMIT = EXT_PUZZLE_TEXT_LIMIT;
export const PUZZLE_SPECS = EXT_PUZZLE_SPECS;
export const PUZZLE_GAME_IDS = EXT_PUZZLE_GAME_IDS;
export const gamePuzzleDeclaration = extPuzzleDeclaration;
export const validateState = validateExtPuzzleState;
export const serializeText = serializeExtPuzzle;
export const parseText = parseExtPuzzle;
export const createBlankState = defaultExtPuzzleState;
export const exampleState = exampleExtPuzzleState;
export const buildInvocation = buildExtPuzzleInvocation;
export const puzzleError = extPuzzleError;
