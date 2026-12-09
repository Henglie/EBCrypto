// Pure-JS interactive visual editor contracts for physical, electronic, audio, color, barcode, and wheel tools.
// Zero DOM, UI, registry, search, network, or solver dependencies.

export const PHYSICAL_TOOL_TEXT_LIMIT = 65536;

export const PHYSICAL_TOOL_ARCHETYPES = Object.freeze([
  'electronic-color',
  'soroban-abacus',
  'dice-domino',
  'audio-keypad',
  'color-spectrum',
  'barcode-wheel',
]);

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

// ---------- Model 1: IEC 60062 Electronic Color Code Tables ----------

export const IEC_60062_COLORS = Object.freeze({
  black:  Object.freeze({ name: 'black',  hex: '#111827', digit: 0,    multExp: 0,    tolPct: null, tcrPpm: 250 }),
  brown:  Object.freeze({ name: 'brown',  hex: '#78350F', digit: 1,    multExp: 1,    tolPct: 1,    tcrPpm: 100 }),
  red:    Object.freeze({ name: 'red',    hex: '#DC2626', digit: 2,    multExp: 2,    tolPct: 2,    tcrPpm: 50 }),
  orange: Object.freeze({ name: 'orange', hex: '#EA580C', digit: 3,    multExp: 3,    tolPct: null, tcrPpm: 15 }),
  yellow: Object.freeze({ name: 'yellow', hex: '#EAB308', digit: 4,    multExp: 4,    tolPct: null, tcrPpm: 25 }),
  green:  Object.freeze({ name: 'green',  hex: '#16A34A', digit: 5,    multExp: 5,    tolPct: 0.5,  tcrPpm: 20 }),
  blue:   Object.freeze({ name: 'blue',   hex: '#2563EB', digit: 6,    multExp: 6,    tolPct: 0.25, tcrPpm: 10 }),
  violet: Object.freeze({ name: 'violet', hex: '#7C3AED', digit: 7,    multExp: 7,    tolPct: 0.1,  tcrPpm: 5 }),
  gray:   Object.freeze({ name: 'gray',   hex: '#6B7280', digit: 8,    multExp: 8,    tolPct: 0.05, tcrPpm: 1 }),
  white:  Object.freeze({ name: 'white',  hex: '#F9FAFB', digit: 9,    multExp: 9,    tolPct: null, tcrPpm: 1 }),
  gold:   Object.freeze({ name: 'gold',   hex: '#CA8A04', digit: null, multExp: -1,   tolPct: 5,    tcrPpm: null }),
  silver: Object.freeze({ name: 'silver', hex: '#9CA3AF', digit: null, multExp: -2,   tolPct: 10,   tcrPpm: null }),
  none:   Object.freeze({ name: 'none',   hex: 'transparent', digit: null, multExp: null, tolPct: 20, tcrPpm: null }),
});

const RESISTOR_DIGIT_COLORS = Object.freeze(['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white']);
const RESISTOR_MULT_COLORS = Object.freeze([...RESISTOR_DIGIT_COLORS, 'gold', 'silver']);
const RESISTOR_TOL_COLORS = Object.freeze(['brown', 'red', 'green', 'blue', 'violet', 'gray', 'gold', 'silver', 'none']);
const RESISTOR_TCR_COLORS = Object.freeze(['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white']);
const RESISTOR_ALIAS = Object.freeze({
  noir: 'black', brun: 'brown', marron: 'brown', rouge: 'red', jaune: 'yellow',
  vert: 'green', bleu: 'blue', gris: 'gray', grey: 'gray', blanc: 'white', or: 'gold', argent: 'silver',
});

const CAP_TOL_CODES = Object.freeze({
  '': Object.freeze({ letter: '', tolPct: null, color: 'none' }),
  J:  Object.freeze({ letter: 'J', tolPct: 5,  color: 'gold' }),
  K:  Object.freeze({ letter: 'K', tolPct: 10, color: 'silver' }),
  M:  Object.freeze({ letter: 'M', tolPct: 20, color: 'black' }),
  Z:  Object.freeze({ letter: 'Z', tolPct: 80, color: 'white' }),
});

// ---------- Model 3: Dice & Double-Six Domino Tables ----------

export const DICE_UNICODE = Object.freeze({ 1: '⚀', 2: '⚁', 3: '⚂', 4: '⚃', 5: '⚄', 6: '⚅' });
const DICE_FROM_UNICODE = Object.freeze({ '⚀': 1, '⚁': 2, '⚂': 3, '⚃': 4, '⚄': 5, '⚅': 6 });

const DOMINO_H_MAP = new Map();
const DOMINO_H_REV = new Map();
const DOMINO_V_MAP = new Map();
const DOMINO_V_REV = new Map();
for (let a = 0; a <= 6; a++) {
  for (let b = 0; b <= 6; b++) {
    const k = `${a}${b}`;
    const h = String.fromCodePoint(0x1f031 + a * 7 + b);
    const v = String.fromCodePoint(0x1f063 + a * 7 + b);
    DOMINO_H_MAP.set(k, h);
    DOMINO_H_REV.set(h, [a, b]);
    DOMINO_V_MAP.set(k, v);
    DOMINO_V_REV.set(v, [a, b]);
  }
}

export function dominoUnicode(a, b, orientation = 'horizontal') {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a > 6 || b < 0 || b > 6) {
    fail('PT_RANGE', 'Domino pips must be integers in 0..6');
  }
  const map = orientation === 'vertical' ? DOMINO_V_MAP : DOMINO_H_MAP;
  return map.get(`${a}${b}`);
}

// ---------- Model 4: 2-Octave Piano, Treble Staff & 4x4 DTMF Keypad ----------

const SHARP_NOTES = Object.freeze(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);
const FLAT_NOTES = Object.freeze(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']);
const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);
const SOLFEGGIO_NAMES = Object.freeze(['do', 're', 'mi', 'fa', 'sol', 'la', 'si']);
const SCALE_INTERVALS = Object.freeze([0, 2, 4, 5, 7, 9, 11]);
const KEY_TONIC_PC = Object.freeze({
  C: 0, G: 7, D: 2, A: 9, E: 4, B: 11, 'F#': 6,
  F: 5, Bb: 10, Eb: 3, Ab: 8, Db: 1, Gb: 6, Cb: 11,
});
const STAFF_DURATIONS = Object.freeze([1, 2, 4, 8, 16]);
const DIA_STEP = Object.freeze({ C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 });

export const DTMF_ROW_FREQS = Object.freeze([697, 770, 852, 941]);
export const DTMF_COL_FREQS = Object.freeze([1209, 1336, 1477, 1633]);
export const DTMF_KEYPAD_LAYOUT = Object.freeze([
  Object.freeze(['1', '2', '3', 'A']),
  Object.freeze(['4', '5', '6', 'B']),
  Object.freeze(['7', '8', '9', 'C']),
  Object.freeze(['*', '0', '#', 'D']),
]);
const DTMF_KEY_FREQ_MAP = Object.freeze((() => {
  const out = {};
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[DTMF_KEYPAD_LAYOUT[r][c]] = Object.freeze({
        key: DTMF_KEYPAD_LAYOUT[r][c],
        row: r,
        col: c,
        rowHz: DTMF_ROW_FREQS[r],
        colHz: DTMF_COL_FREQS[c],
      });
    }
  }
  return out;
})());

// ---------- Model 5: Color Channels & Optical Constants ----------

const SPEED_OF_LIGHT = 299792458;
const PLANCK_J_S = 6.62607015e-34;
const ELECTRON_VOLT_J = 1.602176634e-19;
const CSS_BASIC_COLORS = Object.freeze({
  black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], lime: [0, 255, 0],
  blue: [0, 0, 255], yellow: [255, 255, 0], cyan: [0, 255, 255], magenta: [255, 0, 255],
  silver: [192, 192, 192], gray: [128, 128, 128], maroon: [128, 0, 0], olive: [128, 128, 0],
  green: [0, 128, 0], purple: [128, 0, 128], teal: [0, 128, 128], navy: [0, 0, 128],
  orange: [255, 165, 0], gold: [255, 215, 0], coral: [255, 127, 80], crimson: [220, 20, 60],
  indigo: [75, 0, 130], violet: [238, 130, 238],
});

// ---------- Model 6: 1D Barcode & Mexican Army 4-Disk Wheel Tables ----------

const EAN_L = Object.freeze(['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']);
const EAN_R = Object.freeze(['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']);
const POSTNET_BITS = Object.freeze(['11000', '00011', '00101', '00110', '01001', '01010', '01100', '10001', '10010', '10100']);
const CADRAN_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CADRAN_BASE = Object.freeze([1, 27, 53, 79]);

// ---------- Canonical 15-Op Specifications ----------

export const PHYSICAL_TOOL_SPECS = Object.freeze({
  'd4-resistor': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'd4-resistor',
    opId: 'dcode-extras-2026-10/d4-resistor',
    archetype: 'electronic-color',
    serialization: 'iec60062-resistor-bands',
    bandCounts: Object.freeze([3, 4, 5, 6]),
    defaultBands: 4,
    bandsParameter: 'bands',
  }),
  'd4-capacitor': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'd4-capacitor',
    opId: 'dcode-extras-2026-10/d4-capacitor',
    archetype: 'electronic-color',
    serialization: 'eia-capacitor-code',
    tolerances: Object.freeze(['', 'J', 'K', 'M', 'Z']),
  }),
  'num-soroban': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'num-soroban',
    opId: 'dcode-extras-2026-10/num-soroban',
    archetype: 'soroban-abacus',
    serialization: 'soroban-digits-or-ascii',
    minRods: 1,
    maxRods: 16,
    defaultRods: 4,
    heavenValue: 5,
    maxEarthBeads: 4,
    supportsDirections: Object.freeze(['encode', 'decode']),
  }),
  'num-dice': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'num-dice',
    opId: 'dcode-extras-2026-10/num-dice',
    archetype: 'dice-domino',
    serialization: 'dice-faces',
    minFace: 1,
    maxFace: 6,
    maxDice: 64,
    supportsDirections: Object.freeze(['encode', 'decode']),
  }),
  'num-domino': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'num-domino',
    opId: 'dcode-extras-2026-10/num-domino',
    archetype: 'dice-domino',
    serialization: 'domino-double-six',
    minPip: 0,
    maxPip: 6,
    maxTiles: 49,
    supportsDirections: Object.freeze(['encode', 'decode']),
    orientationParameter: 'orientation',
    pairFormatParameter: 'pairFormat',
  }),
  'music-notation': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'music-notation',
    opId: 'musicNotation',
    archetype: 'audio-keypad',
    serialization: 'music-single-note',
    minMidi: 0,
    maxMidi: 127,
    defaultBaseOctave: 4,
    supportsDirections: Object.freeze(['encode', 'decode']),
    fromParameter: 'from',
    toParameter: 'to',
    keyParameter: 'key',
    preferFlatParameter: 'preferFlat',
  }),
  'music-info': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'music-info',
    opId: 'musicInfo',
    archetype: 'audio-keypad',
    serialization: 'music-note-name',
    minMidi: 0,
    maxMidi: 127,
    defaultBaseOctave: 4,
    keyParameter: 'key',
    preferFlatParameter: 'preferFlat',
  }),
  'd3-midi': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'd3-midi',
    opId: 'dcode-extras-2026-10/d3-midi',
    archetype: 'audio-keypad',
    serialization: 'midi-note-or-file',
    minMidi: 0,
    maxMidi: 127,
    defaultBaseOctave: 4,
    modeParameter: 'mode',
  }),
  'e3-staff': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'e3-staff',
    opId: 'dcode-extras-2026-10/e3-staff',
    archetype: 'audio-keypad',
    serialization: 'staff-note-sequence',
    minNotes: 1,
    maxNotes: 200,
    minMidi: 12,
    maxMidi: 119,
    defaultBaseOctave: 4,
  }),
  'dtmf-wav': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'dtmf-wav',
    opId: 'dtmfWav',
    archetype: 'audio-keypad',
    serialization: 'dtmf-keys-or-wav',
    maxKeys: 128,
    supportsDirections: Object.freeze(['encode', 'decode']),
    toneMsParameter: 'toneMs',
    gapMsParameter: 'gapMs',
    ampParameter: 'amp',
  }),
  color: Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'color',
    opId: 'color',
    archetype: 'color-spectrum',
    serialization: 'color-format',
    supportsDirections: Object.freeze(['encode', 'decode']),
    fromParameter: 'from',
    toParameter: 'to',
    upperParameter: 'upper',
  }),
  'color-info': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'color-info',
    opId: 'colorInfo',
    archetype: 'color-spectrum',
    serialization: 'color-hex',
  }),
  'd2-color': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'd2-color',
    opId: 'dcode-extras-2026-10/d2-color',
    archetype: 'color-spectrum',
    serialization: 'color-spectrum-value',
    modeParameter: 'mode',
    valueParameter: 'value',
  }),
  'd4-barcode1d': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'd4-barcode1d',
    opId: 'dcode-extras-2026-10/d4-barcode1d',
    archetype: 'barcode-wheel',
    serialization: 'barcode1d-digits',
    symbologies: Object.freeze(['ean8', 'postnet', 'planet']),
    symParameter: 'sym',
    dataParameter: 'data',
  }),
  'd1-cadran': Object.freeze({
    version: 1,
    kind: 'physical-tool',
    tool: 'd1-cadran',
    opId: 'dcode-extras-2026-10/d1-cadran',
    archetype: 'barcode-wheel',
    serialization: 'cadran-4disk',
    diskCount: 4,
    supportsDirections: Object.freeze(['encode', 'decode']),
    keyParameter: 'key',
    diskParameter: 'disk',
  }),
});

export const PHYSICAL_TOOL_IDS = Object.freeze(Object.keys(PHYSICAL_TOOL_SPECS));

export const PHYSICAL_TOOL_OP_MAP = Object.freeze(
  Object.fromEntries(PHYSICAL_TOOL_IDS.map(k => [k, PHYSICAL_TOOL_SPECS[k].opId])),
);

export const PHYSICAL_TOOL_OP_IDS = Object.freeze(
  PHYSICAL_TOOL_IDS.map(k => PHYSICAL_TOOL_SPECS[k].opId),
);

export const PHYSICAL_TOOL_BY_OP_ID = Object.freeze(
  Object.fromEntries(PHYSICAL_TOOL_IDS.map(k => [PHYSICAL_TOOL_SPECS[k].opId, PHYSICAL_TOOL_SPECS[k]])),
);

function resolveSpec(specOrId) {
  if (typeof specOrId === 'string') {
    const byTool = own(PHYSICAL_TOOL_SPECS, specOrId) ? PHYSICAL_TOOL_SPECS[specOrId] : null;
    const byOp = !byTool && own(PHYSICAL_TOOL_BY_OP_ID, specOrId) ? PHYSICAL_TOOL_BY_OP_ID[specOrId] : null;
    const spec = byTool || byOp;
    if (!spec) fail('PT_TOOL', 'Unsupported physical tool contract: ' + specOrId);
    return structuredClone(spec);
  }
  if (isRecord(specOrId) && typeof specOrId.id === 'string' && own(PHYSICAL_TOOL_BY_OP_ID, specOrId.id)) {
    return structuredClone(PHYSICAL_TOOL_BY_OP_ID[specOrId.id]);
  }
  if (!isRecord(specOrId) || !own(PHYSICAL_TOOL_SPECS, specOrId.tool)) {
    fail('PT_SCHEMA', 'Invalid physical tool specification');
  }
  const expected = PHYSICAL_TOOL_SPECS[specOrId.tool];
  if (
    specOrId.version !== 1
    || specOrId.kind !== 'physical-tool'
    || specOrId.archetype !== expected.archetype
    || specOrId.serialization !== expected.serialization
    || specOrId.opId !== expected.opId
  ) {
    fail('PT_SCHEMA', 'Physical tool specification mismatch for ' + specOrId.tool);
  }
  return structuredClone(expected);
}

export function getPhysicalToolSpec(opOrId) {
  if (typeof opOrId === 'string') {
    if (own(PHYSICAL_TOOL_SPECS, opOrId)) return structuredClone(PHYSICAL_TOOL_SPECS[opOrId]);
    if (own(PHYSICAL_TOOL_BY_OP_ID, opOrId)) return structuredClone(PHYSICAL_TOOL_BY_OP_ID[opOrId]);
    return null;
  }
  if (isRecord(opOrId) && typeof opOrId.id === 'string' && own(PHYSICAL_TOOL_BY_OP_ID, opOrId.id)) {
    return structuredClone(PHYSICAL_TOOL_BY_OP_ID[opOrId.id]);
  }
  return null;
}

export function physicalToolDeclaration(op) {
  const raw = op?.inputEditor;
  if (raw === undefined) return null;
  if (!isRecord(raw) || raw.version !== 1 || raw.kind !== 'physical-tool' || typeof raw.tool !== 'string' || !own(PHYSICAL_TOOL_SPECS, raw.tool)) {
    fail('PT_SCHEMA', 'Invalid physical-tool inputEditor declaration');
  }
  const canonical = PHYSICAL_TOOL_SPECS[raw.tool];
  const keys = Object.keys(canonical);
  if (!allowedKeys(raw, keys) || raw.archetype !== canonical.archetype || raw.serialization !== canonical.serialization) {
    fail('PT_SCHEMA', 'Physical-tool declaration does not match canonical contract for ' + raw.tool);
  }
  if (typeof op?.id === 'string' && op.id !== canonical.opId) {
    fail('PT_SCHEMA', `Declaration tool "${raw.tool}" belongs to ${canonical.opId}, not ${op.id}`);
  }
  for (const k of keys) {
    if (own(raw, k) && JSON.stringify(raw[k]) !== JSON.stringify(canonical[k])) {
      fail('PT_SCHEMA', `Invalid declaration field "${k}" for ${raw.tool}`);
    }
  }
  const paramFields = [
    'bandsParameter', 'orientationParameter', 'pairFormatParameter', 'fromParameter',
    'toParameter', 'keyParameter', 'preferFlatParameter', 'modeParameter',
    'toneMsParameter', 'gapMsParameter', 'ampParameter', 'upperParameter',
    'valueParameter', 'symParameter', 'dataParameter', 'diskParameter',
  ];
  for (const field of paramFields) {
    if (canonical[field]) {
      const p = op.params?.find(item => item.key === canonical[field]);
      if (!p || p.sensitive) {
        fail('PT_PARAMETER', `Missing or invalid public parameter "${canonical[field]}"`);
      }
    }
  }
  return structuredClone(canonical);
}

function extractParams(optionsOrParams) {
  if (!isRecord(optionsOrParams)) return {};
  if (isRecord(optionsOrParams.params)) return optionsOrParams.params;
  return optionsOrParams;
}

function normalizeDoc(text) {
  if (typeof text !== 'string' || !text.trim()) fail('PT_EMPTY', 'Input text is empty');
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (source.length > PHYSICAL_TOOL_TEXT_LIMIT) fail('PT_LIMIT', 'Input text exceeds 64 KiB limit');
  return source;
}

// ---------- Model 1 Helpers: IEC 60062 Resistor & Capacitor ----------

function normalizeBandColor(raw) {
  const k = String(raw ?? '').trim().toLowerCase();
  return RESISTOR_ALIAS[k] || k;
}

export function formatOhms(ohms) {
  if (ohms >= 1e9) return `${Number((ohms / 1e9).toFixed(4))} GΩ`;
  if (ohms >= 1e6) return `${Number((ohms / 1e6).toFixed(4))} MΩ`;
  if (ohms >= 1e3) return `${Number((ohms / 1e3).toFixed(4))} kΩ`;
  return `${Number(ohms.toFixed(4))} Ω`;
}

export function evaluateResistorBands(state) {
  const clean = validatePhysicalToolState('d4-resistor', state);
  const { bandCount, bands } = clean;
  const sigCount = bandCount >= 5 ? 3 : 2;
  let sig = 0;
  for (let i = 0; i < sigCount; i++) sig = sig * 10 + IEC_60062_COLORS[bands[i]].digit;
  const multExp = IEC_60062_COLORS[bands[sigCount]].multExp;
  const ohms = sig * (10 ** multExp);
  const tolColor = bandCount === 3 ? 'none' : bands[sigCount + 1];
  const tolerancePct = IEC_60062_COLORS[tolColor].tolPct;
  const tempCoeffPpm = bandCount === 6 ? IEC_60062_COLORS[bands[5]].tcrPpm : null;
  return {
    bandCount,
    bands: [...bands],
    ohms,
    formattedOhms: formatOhms(ohms),
    tolerancePct,
    tempCoeffPpm,
  };
}

export function resistorFromOhms(ohms, bandCount = 4, tolerance = 'gold', tempCoeff = 'brown') {
  if (typeof ohms !== 'number' || !Number.isFinite(ohms) || ohms <= 0) {
    fail('PT_RANGE', 'Resistance value must be a positive finite number');
  }
  if (![3, 4, 5, 6].includes(bandCount)) fail('PT_SIZE', 'Band count must be 3, 4, 5, or 6');
  const sigCount = bandCount >= 5 ? 3 : 2;
  const hi = sigCount === 3 ? 1000 : 100;
  const lo = sigCount === 3 ? 100 : 10;
  let m = ohms;
  let exp = 0;
  while (m >= hi) { m /= 10; exp++; }
  while (m < lo) { m *= 10; exp--; }
  let rounded = Math.round(m);
  if (rounded >= hi) { rounded /= 10; exp++; }
  const multEntry = Object.values(IEC_60062_COLORS).find(c => c.multExp === exp);
  if (!multEntry) fail('PT_RANGE', `Resistance ${ohms} Ω multiplier 10^${exp} is outside IEC 60062 range`);
  const digitStr = String(rounded).padStart(sigCount, '0');
  const sigBands = [...digitStr].map(d => RESISTOR_DIGIT_COLORS[Number(d)]);
  const bands = [...sigBands, multEntry.name];
  if (bandCount >= 4) bands.push(normalizeBandColor(tolerance));
  if (bandCount === 6) bands.push(normalizeBandColor(tempCoeff));
  return validatePhysicalToolState('d4-resistor', { version: 1, tool: 'd4-resistor', bandCount, bands });
}

export function setResistorBand(state, index, color) {
  const clean = validatePhysicalToolState('d4-resistor', state);
  if (!Number.isInteger(index) || index < 0 || index >= clean.bandCount) {
    fail('PT_POSITION', 'Resistor band index is out of bounds');
  }
  const next = structuredClone(clean);
  next.bands[index] = normalizeBandColor(color);
  return validatePhysicalToolState('d4-resistor', next);
}

export function setResistorBandCount(state, bandCount) {
  const clean = validatePhysicalToolState('d4-resistor', state);
  if (![3, 4, 5, 6].includes(bandCount)) fail('PT_SIZE', 'Band count must be 3, 4, 5, or 6');
  const info = evaluateResistorBands(clean);
  const tol = clean.bandCount >= 4 ? clean.bands[clean.bandCount >= 5 ? 4 : 3] : 'gold';
  const tcr = clean.bandCount === 6 ? clean.bands[5] : 'brown';
  return resistorFromOhms(info.ohms, bandCount, tol, tcr);
}

export function evaluateCapacitor(state) {
  const clean = validatePhysicalToolState('d4-capacitor', state);
  const pf = (clean.digit1 * 10 + clean.digit2) * (10 ** clean.multiplier);
  const tolInfo = CAP_TOL_CODES[clean.tolerance];
  return {
    code: `${clean.digit1}${clean.digit2}${clean.multiplier}${clean.tolerance}`,
    picofarads: pf,
    nanofarads: pf / 1000,
    microfarads: pf / 1e6,
    tolerancePct: tolInfo.tolPct,
    bandColors: [
      RESISTOR_DIGIT_COLORS[clean.digit1],
      RESISTOR_DIGIT_COLORS[clean.digit2],
      RESISTOR_DIGIT_COLORS[clean.multiplier],
      tolInfo.color,
    ],
  };
}

export function setCapacitorBand(state, slot, value) {
  const clean = validatePhysicalToolState('d4-capacitor', state);
  const next = structuredClone(clean);
  if (slot === 'digit1' || slot === 'digit2' || slot === 'multiplier') {
    const col = typeof value === 'string' && own(IEC_60062_COLORS, normalizeBandColor(value))
      ? IEC_60062_COLORS[normalizeBandColor(value)].digit
      : value;
    if (!Number.isInteger(col)) fail('PT_CELL', `Invalid capacitor ${slot} value`);
    next[slot] = col;
  } else if (slot === 'tolerance') {
    next.tolerance = String(value ?? '').toUpperCase();
  } else {
    fail('PT_PARAMETER', 'Capacitor slot must be digit1, digit2, multiplier, or tolerance');
  }
  return validatePhysicalToolState('d4-capacitor', next);
}

// ---------- Model 2 Helpers: 1-Heaven + 4-Earth Bead Soroban Abacus ----------

export function sorobanValue(state) {
  const clean = validatePhysicalToolState('num-soroban', state);
  const digits = clean.columns.map(col => (col.heaven ? 5 : 0) + col.earth);
  return {
    digits,
    decimal: digits.join(''),
    numeric: BigInt(digits.join('')),
  };
}

export function sorobanToAscii(state) {
  const { digits } = sorobanValue(state);
  const w = digits.length;
  const bar = '━'.repeat(w * 4 + 1);
  const heaven = '|' + digits.map(d => (d >= 5 ? ' ●  ' : '    ')).join('|') + '|';
  const up = '|' + digits.map(d => ('●'.repeat(d % 5)).padEnd(4, ' ')).join('|') + '|';
  const down = '|' + digits.map(d => (' '.repeat(d % 5) + '●'.repeat(4 - (d % 5)))).join('|') + '|';
  return ['┌' + bar + '┐', heaven, bar, up, down, '└' + bar + '┘'].join('\n');
}

export function toggleSorobanHeaven(state, rodIndex) {
  const clean = validatePhysicalToolState('num-soroban', state);
  if (!Number.isInteger(rodIndex) || rodIndex < 0 || rodIndex >= clean.columns.length) {
    fail('PT_POSITION', 'Soroban rod index is out of bounds');
  }
  const next = structuredClone(clean);
  next.columns[rodIndex].heaven = !next.columns[rodIndex].heaven;
  return next;
}

export function setSorobanEarth(state, rodIndex, earthCount) {
  const clean = validatePhysicalToolState('num-soroban', state);
  if (!Number.isInteger(rodIndex) || rodIndex < 0 || rodIndex >= clean.columns.length) {
    fail('PT_POSITION', 'Soroban rod index is out of bounds');
  }
  if (!Number.isInteger(earthCount) || earthCount < 0 || earthCount > 4) {
    fail('PT_RANGE', 'Soroban earth bead count must be an integer in 0..4');
  }
  const next = structuredClone(clean);
  next.columns[rodIndex].earth = earthCount;
  return next;
}

export function resizeSorobanRods(state, rodCount) {
  const spec = PHYSICAL_TOOL_SPECS['num-soroban'];
  const clean = validatePhysicalToolState('num-soroban', state);
  if (!Number.isInteger(rodCount) || rodCount < spec.minRods || rodCount > spec.maxRods) {
    fail('PT_SIZE', `Soroban rod count must be in ${spec.minRods}..${spec.maxRods}`);
  }
  const next = structuredClone(clean);
  if (rodCount > next.columns.length) {
    const pad = Array.from({ length: rodCount - next.columns.length }, () => ({ heaven: false, earth: 0 }));
    next.columns = [...pad, ...next.columns];
  } else {
    next.columns = next.columns.slice(next.columns.length - rodCount);
  }
  return next;
}

// ---------- Model 3 Helpers: Dice & Double-Six Domino ----------

export function appendDie(state, face) {
  const clean = validatePhysicalToolState('num-dice', state);
  if (!Number.isInteger(face) || face < 1 || face > 6) fail('PT_RANGE', 'Die face must be an integer in 1..6');
  const next = structuredClone(clean);
  next.faces.push(face);
  return validatePhysicalToolState('num-dice', next);
}

export function setDieFace(state, index, face) {
  const clean = validatePhysicalToolState('num-dice', state);
  if (!Number.isInteger(index) || index < 0 || index >= clean.faces.length) fail('PT_POSITION', 'Die index out of bounds');
  if (!Number.isInteger(face) || face < 1 || face > 6) fail('PT_RANGE', 'Die face must be an integer in 1..6');
  const next = structuredClone(clean);
  next.faces[index] = face;
  return next;
}

export function removeDie(state, index) {
  const clean = validatePhysicalToolState('num-dice', state);
  if (!Number.isInteger(index) || index < 0 || index >= clean.faces.length) fail('PT_POSITION', 'Die index out of bounds');
  const next = structuredClone(clean);
  next.faces.splice(index, 1);
  return validatePhysicalToolState('num-dice', next);
}

export function appendDominoTile(state, a, b) {
  const clean = validatePhysicalToolState('num-domino', state);
  const next = structuredClone(clean);
  next.tiles.push({ a, b });
  return validatePhysicalToolState('num-domino', next);
}

export function flipDominoTile(state, index) {
  const clean = validatePhysicalToolState('num-domino', state);
  if (!Number.isInteger(index) || index < 0 || index >= clean.tiles.length) fail('PT_POSITION', 'Domino index out of bounds');
  const next = structuredClone(clean);
  const t = next.tiles[index];
  next.tiles[index] = { a: t.b, b: t.a };
  return next;
}

export function removeDominoTile(state, index) {
  const clean = validatePhysicalToolState('num-domino', state);
  if (!Number.isInteger(index) || index < 0 || index >= clean.tiles.length) fail('PT_POSITION', 'Domino index out of bounds');
  const next = structuredClone(clean);
  next.tiles.splice(index, 1);
  return validatePhysicalToolState('num-domino', next);
}

// ---------- Model 4 Helpers: 2-Octave Piano, Treble Staff, 4x4 DTMF ----------

export function midiToFrequencyHz(midi) {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) fail('PT_RANGE', 'MIDI note must be an integer in 0..127');
  return 440 * (2 ** ((midi - 69) / 12));
}

export function midiToNoteName(midi, preferFlat = false) {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) fail('PT_RANGE', 'MIDI note must be an integer in 0..127');
  const octave = Math.floor(midi / 12) - 1;
  const pc = midi % 12;
  return (preferFlat ? FLAT_NOTES[pc] : SHARP_NOTES[pc]) + octave;
}

export function noteNameToMidi(name) {
  const m = String(name ?? '').trim().match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
  if (!m) fail('PT_TOKEN', `Invalid note name: "${name}" (expected e.g. C4, F#5, Bb3)`);
  const basePc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()];
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const midi = (Number(m[3]) + 1) * 12 + basePc + acc;
  if (midi < 0 || midi > 127) fail('PT_RANGE', `Note "${name}" resolves to MIDI ${midi} outside 0..127`);
  return midi;
}

function midiToJianpu(midi, key = 'C') {
  if (!own(KEY_TONIC_PC, key)) fail('PT_PARAMETER', 'Unsupported musical key: ' + key);
  const tonicBase = 60 + KEY_TONIC_PC[key];
  let diff = midi - tonicBase;
  let octShift = 0;
  while (diff < 0) { diff += 12; octShift--; }
  while (diff >= 12) { diff -= 12; octShift++; }
  const degree = SCALE_INTERVALS.indexOf(diff);
  if (degree < 0) fail('PT_SCALE', `MIDI ${midi} (${midiToNoteName(midi)}) is not diatonic in ${key} major`);
  const marks = octShift > 0 ? "'".repeat(octShift) : octShift < 0 ? ','.repeat(-octShift) : '';
  return String(degree + 1) + marks;
}

function midiToSolfeggio(midi, key = 'C') {
  const jp = midiToJianpu(midi, key);
  return SOLFEGGIO_NAMES[Number(jp[0]) - 1] + jp.slice(1);
}

function parseJianpuToMidi(text, key = 'C') {
  if (!own(KEY_TONIC_PC, key)) fail('PT_PARAMETER', 'Unsupported musical key: ' + key);
  const m = String(text ?? '').trim().match(/^([1-7])([',]*)$/);
  if (!m) fail('PT_TOKEN', `Invalid jianpu token: "${text}"`);
  let oct = 4;
  for (const ch of m[2]) oct += ch === "'" ? 1 : -1;
  const midi = (oct + 1) * 12 + KEY_TONIC_PC[key] + SCALE_INTERVALS[Number(m[1]) - 1];
  if (midi < 0 || midi > 127) fail('PT_RANGE', 'MIDI out of 0..127 range');
  return midi;
}

function parseSolfeggioToMidi(text, key = 'C') {
  const m = String(text ?? '').trim().toLowerCase().match(/^(do|re|mi|fa|sol|la|si)([',]*)$/);
  if (!m) fail('PT_TOKEN', `Invalid solfeggio token: "${text}"`);
  const deg = SOLFEGGIO_NAMES.indexOf(m[1]) + 1;
  return parseJianpuToMidi(`${deg}${m[2]}`, key);
}

export function buildTwoOctavePiano(baseOctave = 4, preferFlat = false) {
  if (!Number.isInteger(baseOctave) || baseOctave < 0 || baseOctave > 7) {
    fail('PT_RANGE', 'Piano base octave must be an integer in 0..7');
  }
  const startMidi = (baseOctave + 1) * 12;
  const keys = [];
  for (let i = 0; i < 24; i++) {
    const midi = startMidi + i;
    if (midi > 127) break;
    const pc = midi % 12;
    keys.push({
      midi,
      noteName: midiToNoteName(midi, preferFlat),
      isBlack: BLACK_SEMITONES.has(pc),
      octave: Math.floor(midi / 12) - 1,
      semitone: pc,
      freqHz: Number(midiToFrequencyHz(midi).toFixed(3)),
    });
  }
  return keys;
}

export function staffPositionOf(midi, preferFlat = false) {
  const name = midiToNoteName(midi, preferFlat);
  const letter = name[0];
  const octave = Math.floor(midi / 12) - 1;
  const diatonicStep = octave * 7 + DIA_STEP[letter];
  // Treble staff lines: E4=30, G4=32, B4=34, D5=36, F5=38
  return {
    midi,
    noteName: name,
    letter,
    accidental: name.includes('#') ? '#' : name.includes('b') ? 'b' : '',
    octave,
    diatonicStep,
    onTrebleLine: [30, 32, 34, 36, 38].includes(diatonicStep),
  };
}

export function appendStaffNote(state, midi, duration = 4, accidental = 'sharp') {
  const clean = validatePhysicalToolState('e3-staff', state);
  const next = structuredClone(clean);
  next.notes.push({ midi, duration, accidental });
  return validatePhysicalToolState('e3-staff', next);
}

export function removeStaffNote(state, index) {
  const clean = validatePhysicalToolState('e3-staff', state);
  if (!Number.isInteger(index) || index < 0 || index >= clean.notes.length) {
    fail('PT_POSITION', 'Staff note index out of bounds');
  }
  const next = structuredClone(clean);
  next.notes.splice(index, 1);
  return validatePhysicalToolState('e3-staff', next);
}

export function dtmfKeyFrequencies(key) {
  const k = String(key ?? '').toUpperCase();
  const info = DTMF_KEY_FREQ_MAP[k];
  if (!info) fail('PT_TOKEN', `Invalid DTMF key: "${key}" (expected 0-9, A-D, *, #)`);
  return { ...info };
}

export function pressDtmfKey(state, key) {
  const clean = validatePhysicalToolState('dtmf-wav', state);
  const info = dtmfKeyFrequencies(key);
  const next = structuredClone(clean);
  next.keys.push(info.key);
  return validatePhysicalToolState('dtmf-wav', next);
}

export function backspaceDtmfKey(state) {
  const clean = validatePhysicalToolState('dtmf-wav', state);
  if (clean.keys.length <= 1) fail('PT_EMPTY', 'DTMF sequence must contain at least one key');
  const next = structuredClone(clean);
  next.keys.pop();
  return next;
}

// ---------- Model 5 Helpers: Color Channels & Visible Wavelength ----------

export function rgbToHex({ r, g, b }, upper = true) {
  const hex = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  return upper ? hex.toUpperCase() : hex.toLowerCase();
}

export function hexToRgb(text) {
  const m = String(text ?? '').trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) fail('PT_TOKEN', `Invalid hex color: "${text}"`);
  const s = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1];
  const n = parseInt(s, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
    if (h < 0) h += 360;
  }
  return { h: Number(h.toFixed(1)), s: Number((s * 100).toFixed(1)), l: Number((l * 100).toFixed(1)) };
}

export function rgbToHsv({ r, g, b }) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
    if (h < 0) h += 360;
  }
  return { h: Number(h.toFixed(1)), s: Number((s * 100).toFixed(1)), v: Number((max * 100).toFixed(1)) };
}

export function rgbToCmyk({ r, g, b }) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1 - 1e-12) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: Number((((1 - rn - k) / (1 - k)) * 100).toFixed(1)),
    m: Number((((1 - gn - k) / (1 - k)) * 100).toFixed(1)),
    y: Number((((1 - bn - k) / (1 - k)) * 100).toFixed(1)),
    k: Number((k * 100).toFixed(1)),
  };
}

export function wavelengthToApproxRgb(nm) {
  if (typeof nm !== 'number' || !Number.isFinite(nm) || nm <= 0) {
    fail('PT_RANGE', 'Wavelength must be a positive finite number in nm');
  }
  let r = 0, g = 0, b = 0;
  if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm >= 440 && nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm >= 490 && nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm >= 510 && nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm >= 580 && nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else if (nm >= 645 && nm <= 780) { r = 1; }
  let factor = 0;
  if (nm >= 380 && nm < 420) factor = 0.3 + 0.7 * (nm - 380) / 40;
  else if (nm >= 420 && nm <= 700) factor = 1;
  else if (nm > 700 && nm <= 780) factor = 0.3 + 0.7 * (780 - nm) / 80;
  const gamma = 0.8;
  const adj = c => (c <= 0 || factor <= 0 ? 0 : Math.round(255 * ((c * factor) ** gamma)));
  return { r: adj(r), g: adj(g), b: adj(b) };
}

export function setColorRgb(state, r, g, b) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'color-spectrum') fail('PT_TOOL', 'setColorRgb applies only to color-spectrum tools');
  const next = structuredClone(state);
  next.r = r;
  next.g = g;
  next.b = b;
  return validatePhysicalToolState(spec, next);
}

export function setColorWavelength(state, wavelengthNm) {
  const clean = validatePhysicalToolState('d2-color', state);
  if (typeof wavelengthNm !== 'number' || !Number.isFinite(wavelengthNm) || wavelengthNm <= 0) {
    fail('PT_RANGE', 'Wavelength must be a positive finite number in nm');
  }
  const freqHz = SPEED_OF_LIGHT / (wavelengthNm * 1e-9);
  const frequencyThz = Number((freqHz / 1e12).toFixed(6));
  const energyEv = Number(((PLANCK_J_S * freqHz) / ELECTRON_VOLT_J).toFixed(6));
  const rgb = wavelengthToApproxRgb(wavelengthNm);
  return validatePhysicalToolState('d2-color', {
    ...clean,
    ...rgb,
    wavelengthNm,
    frequencyThz,
    energyEv,
  });
}

// ---------- Model 6 Helpers: 1D Barcode & Mexican Army 4-Disk Wheel ----------

export function computeEan8CheckDigit(d7) {
  if (!/^\d{7}$/.test(d7)) fail('PT_TOKEN', 'EAN-8 payload prefix must be exactly 7 digits');
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Number(d7[i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10;
}

export function computeBarcode1dPreview(state) {
  const clean = validatePhysicalToolState('d4-barcode1d', state);
  if (clean.sym === 'ean8') {
    const d7 = clean.digits.slice(0, 7);
    const checkDigit = computeEan8CheckDigit(d7);
    let modules = '101';
    for (let i = 0; i < 4; i++) modules += EAN_L[Number(d7[i])];
    modules += '01010';
    for (let i = 4; i < 7; i++) modules += EAN_R[Number(d7[i])];
    modules += EAN_R[checkDigit] + '101';
    return { sym: 'ean8', fullData: `${d7}${checkDigit}`, checkDigit, moduleCount: modules.length, modules };
  }
  const sum = [...clean.digits].reduce((acc, c) => acc + Number(c), 0);
  const checkDigit = (10 - (sum % 10)) % 10;
  const modules = '1' + [...(clean.digits + checkDigit)].map(d => POSTNET_BITS[Number(d)]).join('') + '1';
  return { sym: clean.sym, fullData: `${clean.digits}${checkDigit}`, checkDigit, moduleCount: modules.length, modules };
}

export function cadranKeyString(wheels, format = 'letters') {
  if (!dense(wheels) || wheels.length !== 4 || wheels.some(w => !Number.isInteger(w) || w < 0 || w > 25)) {
    fail('PT_WHEEL', 'Cadran wheels must be 4 integers in 0..25');
  }
  if (format === 'digits') {
    return wheels.map((w, d) => {
      const val = CADRAN_BASE[d] + w;
      if (d === 3 && val === 100) return '00';
      if (d === 3 && val > 100) fail('PT_WHEEL', `Disk 4 offset ${w} lands on blank slot ${val}`);
      return String(val).padStart(2, '0');
    }).join('');
  }
  return wheels.map(w => CADRAN_ALPHA[w]).join('');
}

export function parseCadranKeyToWheels(keyText) {
  const k = String(keyText ?? 'AAAA').trim().toUpperCase();
  if (/^\d{8}$/.test(k)) {
    return [0, 2, 4, 6].map((idx, d) => {
      const raw = Number(k.slice(idx, idx + 2));
      const v = d === 3 && raw === 0 ? 100 : raw;
      const hi = d === 3 ? 100 : CADRAN_BASE[d] + 25;
      if (v < CADRAN_BASE[d] || v > hi) fail('PT_WHEEL', `Disk ${d + 1} numeric key position "${k.slice(idx, idx + 2)}" is out of range`);
      return (v - CADRAN_BASE[d]) % 26;
    });
  }
  const letters = k.replace(/[^A-Z]/g, '');
  if (letters.length !== 4) fail('PT_WHEEL', 'Cadran key must be 4 letters A-Z or 8 digits');
  return [...letters].map(ch => CADRAN_ALPHA.indexOf(ch));
}

export function rotateCadranWheel(state, diskNumber, delta) {
  const clean = validatePhysicalToolState('d1-cadran', state);
  if (!Number.isInteger(diskNumber) || diskNumber < 1 || diskNumber > 4) {
    fail('PT_POSITION', 'Cadran diskNumber must be an integer in 1..4');
  }
  if (!Number.isInteger(delta)) fail('PT_RANGE', 'Wheel rotation delta must be an integer');
  const next = structuredClone(clean);
  next.wheels[diskNumber - 1] = ((next.wheels[diskNumber - 1] + delta) % 26 + 26) % 26;
  return next;
}

export function cadranWheelTable(wheels) {
  cadranKeyString(wheels, 'letters');
  return [...CADRAN_ALPHA].map((letter, idx) => {
    const codeFor = (d) => {
      const num = CADRAN_BASE[d] + ((idx - wheels[d]) % 26 + 26) % 26;
      if (d === 3 && num === 100) return '00';
      if (d === 3 && num > 100) return null;
      return String(num).padStart(2, '0');
    };
    return { letter, disk1: codeFor(0), disk2: codeFor(1), disk3: codeFor(2), disk4: codeFor(3) };
  });
}

// ---------- State Validation ----------

export function validatePhysicalToolState(specOrId, state, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  if (!isRecord(state) || state.version !== 1 || state.tool !== spec.tool) {
    fail('PT_SCHEMA', `Invalid state header for ${spec.tool}`);
  }

  if (spec.tool === 'd4-resistor') {
    if (!exactKeys(state, ['version', 'tool', 'bandCount', 'bands'])) {
      fail('PT_SCHEMA', 'Invalid resistor state keys');
    }
    if (!spec.bandCounts.includes(state.bandCount)) {
      fail('PT_SIZE', 'Resistor bandCount must be 3, 4, 5, or 6');
    }
    if (!dense(state.bands) || state.bands.length !== state.bandCount) {
      fail('PT_SHAPE', `Resistor requires exactly ${state.bandCount} color bands`);
    }
    const bands = state.bands.map(normalizeBandColor);
    const sigCount = state.bandCount >= 5 ? 3 : 2;
    for (let i = 0; i < sigCount; i++) {
      if (!RESISTOR_DIGIT_COLORS.includes(bands[i])) {
        fail('PT_CELL', `Significant digit band ${i + 1} has invalid color "${state.bands[i]}"`);
      }
    }
    if (!RESISTOR_MULT_COLORS.includes(bands[sigCount])) {
      fail('PT_CELL', `Multiplier band has invalid color "${state.bands[sigCount]}"`);
    }
    if (state.bandCount >= 4 && !RESISTOR_TOL_COLORS.includes(bands[sigCount + 1])) {
      fail('PT_CELL', `Tolerance band has invalid color "${state.bands[sigCount + 1]}"`);
    }
    if (state.bandCount === 6 && !RESISTOR_TCR_COLORS.includes(bands[5])) {
      fail('PT_CELL', `Temperature-coefficient band has invalid color "${state.bands[5]}"`);
    }
    return { version: 1, tool: spec.tool, bandCount: state.bandCount, bands };
  }

  if (spec.tool === 'd4-capacitor') {
    if (!exactKeys(state, ['version', 'tool', 'digit1', 'digit2', 'multiplier', 'tolerance'])) {
      fail('PT_SCHEMA', 'Invalid capacitor state keys');
    }
    for (const k of ['digit1', 'digit2', 'multiplier']) {
      if (!Number.isInteger(state[k]) || state[k] < 0 || state[k] > 9) {
        fail('PT_RANGE', `Capacitor ${k} must be an integer in 0..9`);
      }
    }
    const tol = String(state.tolerance ?? '').toUpperCase();
    if (!spec.tolerances.includes(tol)) {
      fail('PT_CELL', `Capacitor tolerance must be one of '', J, K, M, Z (received "${tol}")`);
    }
    return { version: 1, tool: spec.tool, digit1: state.digit1, digit2: state.digit2, multiplier: state.multiplier, tolerance: tol };
  }

  if (spec.tool === 'num-soroban') {
    if (!exactKeys(state, ['version', 'tool', 'columns'])) fail('PT_SCHEMA', 'Invalid Soroban state keys');
    if (!dense(state.columns) || state.columns.length < spec.minRods || state.columns.length > spec.maxRods) {
      fail('PT_SIZE', `Soroban requires ${spec.minRods}..${spec.maxRods} rods`);
    }
    const columns = state.columns.map((col, idx) => {
      if (!exactKeys(col, ['heaven', 'earth'])) fail('PT_SCHEMA', `Soroban rod ${idx + 1} must have exact keys heaven and earth`);
      if (typeof col.heaven !== 'boolean') fail('PT_CELL', `Soroban rod ${idx + 1} heaven bead must be boolean`);
      if (!Number.isInteger(col.earth) || col.earth < 0 || col.earth > 4) {
        fail('PT_RANGE', `Soroban rod ${idx + 1} earth beads must be an integer in 0..4`);
      }
      return { heaven: col.heaven, earth: col.earth };
    });
    return { version: 1, tool: spec.tool, columns };
  }

  if (spec.tool === 'num-dice') {
    if (!exactKeys(state, ['version', 'tool', 'faces'])) fail('PT_SCHEMA', 'Invalid dice state keys');
    if (!dense(state.faces) || state.faces.length < 1 || state.faces.length > spec.maxDice) {
      fail('PT_SIZE', `Dice sequence requires 1..${spec.maxDice} dice`);
    }
    const faces = state.faces.map((f, i) => {
      if (!Number.isInteger(f) || f < spec.minFace || f > spec.maxFace) {
        fail('PT_RANGE', `Die ${i + 1} face must be an integer in 1..6`);
      }
      return f;
    });
    return { version: 1, tool: spec.tool, faces };
  }

  if (spec.tool === 'num-domino') {
    if (!exactKeys(state, ['version', 'tool', 'tiles'])) fail('PT_SCHEMA', 'Invalid domino state keys');
    if (!dense(state.tiles) || state.tiles.length < 1 || state.tiles.length > spec.maxTiles) {
      fail('PT_SIZE', `Domino sequence requires 1..${spec.maxTiles} tiles`);
    }
    const orientation = String(p.orientation ?? 'horizontal');
    if (!['horizontal', 'vertical'].includes(orientation)) fail('PT_PARAMETER', 'Domino orientation must be horizontal or vertical');
    const pairFormat = String(p.pairFormat ?? 'short');
    if (!['short', 'dash', 'comma', 'slash'].includes(pairFormat)) fail('PT_PARAMETER', 'Unsupported domino pairFormat: ' + pairFormat);
    const tiles = state.tiles.map((t, i) => {
      if (!exactKeys(t, ['a', 'b'])) fail('PT_SCHEMA', `Domino tile ${i + 1} must have exact keys a and b`);
      if (!Number.isInteger(t.a) || !Number.isInteger(t.b) || t.a < 0 || t.a > 6 || t.b < 0 || t.b > 6) {
        fail('PT_RANGE', `Domino tile ${i + 1} pips must be integers in 0..6`);
      }
      return { a: t.a, b: t.b };
    });
    return { version: 1, tool: spec.tool, tiles };
  }

  if (spec.tool === 'music-notation' || spec.tool === 'music-info') {
    if (!exactKeys(state, ['version', 'tool', 'midi', 'accidental', 'baseOctave'])) {
      fail('PT_SCHEMA', `Invalid piano note state keys for ${spec.tool}`);
    }
    if (!Number.isInteger(state.midi) || state.midi < 0 || state.midi > 127) {
      fail('PT_RANGE', 'MIDI pitch must be an integer in 0..127');
    }
    if (!['sharp', 'flat'].includes(state.accidental)) fail('PT_CELL', 'accidental must be sharp or flat');
    if (!Number.isInteger(state.baseOctave) || state.baseOctave < 0 || state.baseOctave > 7) {
      fail('PT_RANGE', 'baseOctave must be an integer in 0..7');
    }
    const key = String(p.key ?? 'C');
    if (!own(KEY_TONIC_PC, key)) fail('PT_PARAMETER', 'Unsupported musical key: ' + key);
    if (spec.tool === 'music-notation') {
      const from = String(p.from ?? 'auto');
      const to = String(p.to ?? 'midi');
      if (!['auto', 'noteName', 'midi', 'jianpu', 'solfeggio'].includes(from)) fail('PT_PARAMETER', 'Unsupported source notation: ' + from);
      if (!['noteName', 'midi', 'jianpu', 'solfeggio'].includes(to)) fail('PT_PARAMETER', 'Unsupported target notation: ' + to);
      const dir = p.direction ?? 'encode';
      const activeFmt = dir === 'decode' ? to : from;
      if (activeFmt === 'jianpu' || activeFmt === 'solfeggio') {
        midiToJianpu(state.midi, key);
      }
      if ((dir === 'encode' && (to === 'jianpu' || to === 'solfeggio')) || (dir === 'decode' && (from === 'jianpu' || from === 'solfeggio'))) {
        midiToJianpu(state.midi, key);
      }
    }
    return { version: 1, tool: spec.tool, midi: state.midi, accidental: state.accidental, baseOctave: state.baseOctave };
  }

  if (spec.tool === 'd3-midi') {
    if (!exactKeys(state, ['version', 'tool', 'variant', 'midi', 'filePayload'])) {
      fail('PT_SCHEMA', 'Invalid d3-midi state keys');
    }
    const mode = String(p.mode ?? (state.variant === 'file' ? 'file' : 'note'));
    if (!['note', 'midi', 'freq', 'file'].includes(mode)) fail('PT_PARAMETER', 'Unsupported d3-midi mode: ' + mode);
    if (!['pitch', 'file'].includes(state.variant)) fail('PT_SCHEMA', 'd3-midi variant must be pitch or file');
    if (!Number.isInteger(state.midi) || state.midi < 0 || state.midi > 127) {
      fail('PT_RANGE', 'MIDI pitch must be an integer in 0..127');
    }
    const filePayload = String(state.filePayload ?? '').trim();
    if (mode === 'file') {
      if (!filePayload) fail('PT_EMPTY', 'MIDI file mode requires hex or base64 SMF payload');
      const compactHex = filePayload.replace(/[\s,]/g, '');
      const isHex = /^[0-9a-f]+$/i.test(compactHex) && compactHex.length >= 28 && compactHex.length % 2 === 0 && compactHex.toUpperCase().startsWith('4D546864');
      const isB64 = /^[A-Za-z0-9+/=_-]+$/.test(filePayload.replace(/\s+/g, '')) && filePayload.startsWith('TVRoZA');
      if (!isHex && !isB64) fail('PT_TOKEN', 'MIDI file payload must be valid SMF hex (4D546864...) or base64 (TVRoZA...)');
    }
    return { version: 1, tool: spec.tool, variant: mode === 'file' ? 'file' : 'pitch', midi: state.midi, filePayload };
  }

  if (spec.tool === 'e3-staff') {
    if (!exactKeys(state, ['version', 'tool', 'notes'])) fail('PT_SCHEMA', 'Invalid e3-staff state keys');
    if (!dense(state.notes) || state.notes.length < spec.minNotes || state.notes.length > spec.maxNotes) {
      fail('PT_SIZE', `Staff sequence requires ${spec.minNotes}..${spec.maxNotes} notes`);
    }
    const notes = state.notes.map((n, i) => {
      if (!exactKeys(n, ['midi', 'duration', 'accidental'])) {
        fail('PT_SCHEMA', `Staff note ${i + 1} must have exact keys midi, duration, accidental`);
      }
      if (!Number.isInteger(n.midi) || n.midi < spec.minMidi || n.midi > spec.maxMidi) {
        fail('PT_RANGE', `Staff note ${i + 1} MIDI must be in ${spec.minMidi}..${spec.maxMidi}`);
      }
      if (!STAFF_DURATIONS.includes(n.duration)) {
        fail('PT_CELL', `Staff note ${i + 1} duration must be 1, 2, 4, 8, or 16`);
      }
      if (!['sharp', 'flat'].includes(n.accidental)) {
        fail('PT_CELL', `Staff note ${i + 1} accidental must be sharp or flat`);
      }
      return { midi: n.midi, duration: n.duration, accidental: n.accidental };
    });
    return { version: 1, tool: spec.tool, notes };
  }

  if (spec.tool === 'dtmf-wav') {
    if (!exactKeys(state, ['version', 'tool', 'keys', 'wavPayload'])) fail('PT_SCHEMA', 'Invalid DTMF state keys');
    const dir = p.direction ?? 'encode';
    if (!dense(state.keys) || (dir === 'encode' && (state.keys.length < 1 || state.keys.length > spec.maxKeys))) {
      fail('PT_SIZE', `DTMF encode requires 1..${spec.maxKeys} keys`);
    }
    const keys = state.keys.map(k => dtmfKeyFrequencies(k).key);
    const wavPayload = String(state.wavPayload ?? '').trim();
    if (dir === 'decode' && !wavPayload) {
      fail('PT_EMPTY', 'DTMF decode requires a base64 or hex WAV payload');
    }
    if (p.toneMs !== undefined && (!Number.isFinite(Number(p.toneMs)) || Number(p.toneMs) < 20 || Number(p.toneMs) > 2000)) {
      fail('PT_PARAMETER', 'DTMF toneMs must be in 20..2000');
    }
    if (p.gapMs !== undefined && (!Number.isFinite(Number(p.gapMs)) || Number(p.gapMs) < 0 || Number(p.gapMs) > 2000)) {
      fail('PT_PARAMETER', 'DTMF gapMs must be in 0..2000');
    }
    if (p.amp !== undefined && (!Number.isFinite(Number(p.amp)) || Number(p.amp) < 0.05 || Number(p.amp) > 0.5)) {
      fail('PT_PARAMETER', 'DTMF amp must be in 0.05..0.5');
    }
    return { version: 1, tool: spec.tool, keys, wavPayload };
  }

  if (spec.tool === 'color' || spec.tool === 'color-info') {
    if (!exactKeys(state, ['version', 'tool', 'r', 'g', 'b'])) {
      fail('PT_SCHEMA', `Invalid color state keys for ${spec.tool}`);
    }
    for (const ch of ['r', 'g', 'b']) {
      if (!Number.isInteger(state[ch]) || state[ch] < 0 || state[ch] > 255) {
        fail('PT_RANGE', `Color channel ${ch} must be an integer in 0..255`);
      }
    }
    if (spec.tool === 'color') {
      const from = String(p.from ?? 'auto');
      const to = String(p.to ?? 'hex');
      const validFrom = ['auto', 'hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'int', 'cssname'];
      const validTo = ['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'int', 'cssname'];
      if (!validFrom.includes(from)) fail('PT_PARAMETER', 'Unsupported color source format: ' + from);
      if (!validTo.includes(to)) fail('PT_PARAMETER', 'Unsupported color target format: ' + to);
    }
    return { version: 1, tool: spec.tool, r: state.r, g: state.g, b: state.b };
  }

  if (spec.tool === 'd2-color') {
    if (!exactKeys(state, ['version', 'tool', 'r', 'g', 'b', 'wavelengthNm', 'frequencyThz', 'energyEv'])) {
      fail('PT_SCHEMA', 'Invalid d2-color spectrum state keys');
    }
    for (const ch of ['r', 'g', 'b']) {
      if (!Number.isInteger(state[ch]) || state[ch] < 0 || state[ch] > 255) {
        fail('PT_RANGE', `Color channel ${ch} must be an integer in 0..255`);
      }
    }
    for (const k of ['wavelengthNm', 'frequencyThz', 'energyEv']) {
      if (typeof state[k] !== 'number' || !Number.isFinite(state[k]) || state[k] <= 0) {
        fail('PT_RANGE', `${k} must be a positive finite number`);
      }
    }
    const mode = String(p.mode ?? 'wavelength');
    if (!['wavelength', 'frequency', 'energy', 'hex2rgb', 'rgb2hex', 'int2rgb', 'rgb2int'].includes(mode)) {
      fail('PT_PARAMETER', 'Unsupported d2-color mode: ' + mode);
    }
    return {
      version: 1,
      tool: spec.tool,
      r: state.r,
      g: state.g,
      b: state.b,
      wavelengthNm: state.wavelengthNm,
      frequencyThz: state.frequencyThz,
      energyEv: state.energyEv,
    };
  }

  if (spec.tool === 'd4-barcode1d') {
    if (!exactKeys(state, ['version', 'tool', 'sym', 'digits'])) fail('PT_SCHEMA', 'Invalid barcode1d state keys');
    const sym = String(p.sym ?? state.sym ?? 'ean8');
    if (!spec.symbologies.includes(sym)) fail('PT_PARAMETER', 'Unsupported barcode symbology: ' + sym);
    const digits = String(state.digits ?? '').replace(/\s+/g, '');
    if (sym === 'ean8') {
      if (!/^\d{7,8}$/.test(digits)) fail('PT_SHAPE', 'EAN-8 requires 7 or 8 decimal digits');
      const expectedCheck = computeEan8CheckDigit(digits.slice(0, 7));
      if (digits.length === 8 && Number(digits[7]) !== expectedCheck) {
        fail('PT_CHECKSUM', `EAN-8 check digit mismatch: expected ${expectedCheck}, got ${digits[7]}`);
      }
    } else {
      if (!/^\d{1,32}$/.test(digits)) fail('PT_SHAPE', `${sym.toUpperCase()} requires 1..32 decimal digits`);
    }
    return { version: 1, tool: spec.tool, sym, digits };
  }

  if (spec.tool === 'd1-cadran') {
    if (!exactKeys(state, ['version', 'tool', 'wheels', 'activeDisk', 'plaintext', 'cipherCodes'])) {
      fail('PT_SCHEMA', 'Invalid Cadran 4-disk wheel state keys');
    }
    cadranKeyString(state.wheels, 'letters');
    const activeDisk = p.disk !== undefined && String(p.disk).trim() !== '' ? Number(p.disk) : state.activeDisk;
    if (!Number.isInteger(activeDisk) || activeDisk < 1 || activeDisk > 4) {
      fail('PT_PARAMETER', 'Cadran activeDisk must be an integer in 1..4');
    }
    const dir = p.direction ?? 'encode';
    const plaintext = String(state.plaintext ?? '').toUpperCase().trim();
    if (dir === 'encode') {
      if (!plaintext || !/[A-Z]/.test(plaintext)) fail('PT_EMPTY', 'Cadran encode requires at least one letter A-Z');
      if (activeDisk === 4) {
        for (const ch of plaintext) {
          const idx = CADRAN_ALPHA.indexOf(ch);
          if (idx < 0) continue;
          const slot = CADRAN_BASE[3] + ((idx - state.wheels[3]) % 26 + 26) % 26;
          if (slot > 100) fail('PT_WHEEL', `Letter "${ch}" falls on blank disk-4 slot ${slot} (101-104); choose disks 1-3 or rotate disk 4`);
        }
      }
    }
    if (!dense(state.cipherCodes)) fail('PT_SCHEMA', 'cipherCodes must be an array');
    const cipherCodes = state.cipherCodes.map((raw, i) => {
      const tok = String(raw).trim();
      if (!/^\d{2,3}$/.test(tok)) fail('PT_TOKEN', `Cadran code ${i + 1} ("${tok}") must be 2-3 digits`);
      const n = Number(tok);
      if (n >= 101 && n <= 104) fail('PT_WHEEL', `Cadran code ${tok} is a blank disk-4 slot (101-104)`);
      if (!(tok === '00' || (n >= 1 && n <= 100))) fail('PT_RANGE', `Cadran code ${tok} is outside 01..100 / 00`);
      return tok;
    });
    if (dir === 'decode' && cipherCodes.length === 0) {
      fail('PT_EMPTY', 'Cadran decode requires at least one 2-digit code');
    }
    return {
      version: 1,
      tool: spec.tool,
      wheels: [...state.wheels],
      activeDisk,
      plaintext,
      cipherCodes,
    };
  }

  fail('PT_TOOL', 'Unsupported physical tool: ' + spec.tool);
}

// ---------- Serialization ----------

function formatColorValue(rgb, fmt, upper = true) {
  if (fmt === 'rgb') return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  if (fmt === 'hsl') {
    const h = rgbToHsl(rgb);
    return `hsl(${h.h}, ${h.s}%, ${h.l}%)`;
  }
  if (fmt === 'hsv') {
    const h = rgbToHsv(rgb);
    return `hsv(${h.h}, ${h.s}%, ${h.v}%)`;
  }
  if (fmt === 'cmyk') {
    const c = rgbToCmyk(rgb);
    return `cmyk(${c.c}%, ${c.m}%, ${c.y}%, ${c.k}%)`;
  }
  if (fmt === 'int') return String((rgb.r << 16) | (rgb.g << 8) | rgb.b);
  if (fmt === 'cssname') {
    const hit = Object.entries(CSS_BASIC_COLORS).find(([, v]) => v[0] === rgb.r && v[1] === rgb.g && v[2] === rgb.b);
    if (!hit) fail('PT_CELL', `RGB(${rgb.r},${rgb.g},${rgb.b}) has no exact basic CSS color name match`);
    return hit[0];
  }
  return rgbToHex(rgb, upper);
}

export function serializePhysicalTool(specOrId, state, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  const clean = validatePhysicalToolState(spec, state, p);

  if (spec.tool === 'd4-resistor') {
    if (clean.bandCount === 3) return `${clean.bands[0]} ${clean.bands[1]} ${clean.bands[2]} none`;
    if (clean.bandCount === 6) return clean.bands.slice(0, 5).join(' ');
    return clean.bands.join(' ');
  }

  if (spec.tool === 'd4-capacitor') {
    return `${clean.digit1}${clean.digit2}${clean.multiplier}${clean.tolerance}`;
  }

  if (spec.tool === 'num-soroban') {
    return p.direction === 'decode' ? sorobanToAscii(clean) : sorobanValue(clean).decimal;
  }

  if (spec.tool === 'num-dice') {
    return p.direction === 'decode'
      ? clean.faces.map(f => DICE_UNICODE[f]).join('')
      : clean.faces.join('');
  }

  if (spec.tool === 'num-domino') {
    const orientation = String(p.orientation ?? 'horizontal');
    return p.direction === 'decode'
      ? clean.tiles.map(t => dominoUnicode(t.a, t.b, orientation)).join('')
      : clean.tiles.map(t => `${t.a}${t.b}`).join('');
  }

  if (spec.tool === 'music-notation') {
    const dir = p.direction ?? 'encode';
    const fmt = dir === 'decode' ? String(p.to ?? 'midi') : String(p.from ?? 'auto');
    const key = String(p.key ?? 'C');
    const preferFlat = p.preferFlat === true || clean.accidental === 'flat';
    if (fmt === 'midi') return String(clean.midi);
    if (fmt === 'jianpu') return midiToJianpu(clean.midi, key);
    if (fmt === 'solfeggio') return midiToSolfeggio(clean.midi, key);
    return midiToNoteName(clean.midi, preferFlat);
  }

  if (spec.tool === 'music-info') {
    return midiToNoteName(clean.midi, p.preferFlat === true || clean.accidental === 'flat');
  }

  if (spec.tool === 'd3-midi') {
    const mode = String(p.mode ?? (clean.variant === 'file' ? 'file' : 'note'));
    if (mode === 'file') return clean.filePayload;
    if (mode === 'midi' || mode === 'freq') return String(clean.midi);
    return midiToNoteName(clean.midi, false);
  }

  if (spec.tool === 'e3-staff') {
    return clean.notes.map(n => {
      const name = midiToNoteName(n.midi, n.accidental === 'flat');
      return n.duration === 4 ? name : `${name}/${n.duration}`;
    }).join(' ');
  }

  if (spec.tool === 'dtmf-wav') {
    return p.direction === 'decode' ? clean.wavPayload : clean.keys.join('');
  }

  if (spec.tool === 'color') {
    const dir = p.direction ?? 'encode';
    const fmt = dir === 'decode' ? String(p.to ?? 'hex') : String(p.from ?? 'auto');
    return formatColorValue(clean, fmt === 'auto' ? 'hex' : fmt, p.upper !== false);
  }

  if (spec.tool === 'color-info') {
    return rgbToHex(clean, true);
  }

  if (spec.tool === 'd2-color') {
    const mode = String(p.mode ?? 'wavelength');
    if (mode === 'wavelength') return String(clean.wavelengthNm);
    if (mode === 'frequency') return String(clean.frequencyThz);
    if (mode === 'energy') return String(clean.energyEv);
    if (mode === 'hex2rgb') return rgbToHex(clean, true);
    if (mode === 'rgb2hex' || mode === 'rgb2int') return `${clean.r},${clean.g},${clean.b}`;
    if (mode === 'int2rgb') return String((clean.r << 16) | (clean.g << 8) | clean.b);
  }

  if (spec.tool === 'd4-barcode1d') {
    return clean.digits;
  }

  if (spec.tool === 'd1-cadran') {
    return p.direction === 'decode' ? clean.cipherCodes.join(' ') : clean.plaintext;
  }

  fail('PT_TOOL', 'Cannot serialize physical tool: ' + spec.tool);
}

// ---------- Parsing ----------

export function parsePhysicalTool(specOrId, text, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  const source = normalizeDoc(text);

  if (spec.tool === 'd4-resistor') {
    if (/^\d+(?:\.\d+)?$/.test(source)) {
      return resistorFromOhms(Number(source), 4);
    }
    const raw = source.toLowerCase().split(/[\s,;]+/).filter(Boolean).map(normalizeBandColor);
    if (raw.length === 4 && raw[3] === 'none') {
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, bandCount: 3, bands: raw.slice(0, 3) });
    }
    if (![3, 4, 5, 6].includes(raw.length)) fail('PT_SHAPE', 'Resistor input needs 3..6 color bands or positive resistance in ohms');
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, bandCount: raw.length, bands: raw });
  }

  if (spec.tool === 'd4-capacitor') {
    const m = source.toUpperCase().match(/^(\d)(\d)(\d)([JKMZ])?$/);
    if (!m) fail('PT_TOKEN', 'Capacitor code must be 3 digits plus optional tolerance J/K/M/Z');
    return validatePhysicalToolState(spec, {
      version: 1,
      tool: spec.tool,
      digit1: Number(m[1]),
      digit2: Number(m[2]),
      multiplier: Number(m[3]),
      tolerance: m[4] || '',
    });
  }

  if (spec.tool === 'num-soroban') {
    if (/^\d+$/.test(source)) {
      const columns = [...source].map(ch => {
        const d = Number(ch);
        return { heaven: d >= 5, earth: d % 5 };
      });
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, columns });
    }
    const lines = text.replace(/\r/g, '').split('\n').map(l => l.trimEnd()).filter(Boolean);
    const hi = lines.findIndex(l => l.includes('|'));
    const ui = lines.findIndex((l, idx) => idx > hi && l.includes('|'));
    if (hi < 0 || ui < 0) fail('PT_TOKEN', 'Invalid Soroban ASCII frame');
    const n = Math.floor((lines[hi].length - 1) / 5);
    if (n < 1) fail('PT_SHAPE', 'Soroban ASCII frame contains zero rods');
    const columns = [];
    for (let i = 0; i < n; i++) {
      const h = lines[hi].slice(i * 5 + 1, i * 5 + 5).includes('●');
      const e = [...lines[ui].slice(i * 5 + 1, i * 5 + 5)].filter(c => c === '●').length;
      columns.push({ heaven: h, earth: e });
    }
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, columns });
  }

  if (spec.tool === 'num-dice') {
    const chars = [...source.replace(/\s+/g, '')];
    const faces = chars.map(ch => {
      if (own(DICE_FROM_UNICODE, ch)) return DICE_FROM_UNICODE[ch];
      if (/^[1-6]$/.test(ch)) return Number(ch);
      fail('PT_TOKEN', `Unsupported die symbol "${ch}" (expected 1-6 or ⚀..⚅)`);
    });
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, faces });
  }

  if (spec.tool === 'num-domino') {
    const glyphs = [...source.replace(/\s+/g, '')];
    if (glyphs.every(g => DOMINO_H_REV.has(g) || DOMINO_V_REV.has(g))) {
      const tiles = glyphs.map(g => {
        const pair = DOMINO_H_REV.get(g) || DOMINO_V_REV.get(g);
        return { a: pair[0], b: pair[1] };
      });
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, tiles }, p);
    }
    if (/[-,/;]/.test(source)) {
      const toks = source.split(/[\s;]+/).filter(Boolean);
      const tiles = toks.map(tok => {
        const m = tok.match(/^([0-6])[-,/]?([0-6])$/);
        if (!m) fail('PT_TOKEN', `Invalid domino pair "${tok}"`);
        return { a: Number(m[1]), b: Number(m[2]) };
      });
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, tiles }, p);
    }
    const compact = source.replace(/\s+/g, '');
    if (compact.length % 2 !== 0 || !/^[0-6]+$/.test(compact)) {
      fail('PT_TOKEN', 'Domino digits must be even-length pairs of 0..6');
    }
    const tiles = [];
    for (let i = 0; i < compact.length; i += 2) {
      tiles.push({ a: Number(compact[i]), b: Number(compact[i + 1]) });
    }
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, tiles }, p);
  }

  if (spec.tool === 'music-notation' || spec.tool === 'music-info') {
    const key = String(p.key ?? 'C');
    let midi;
    let accidental = source.includes('b') && !/^(do|re|mi|fa|sol|la|si)/i.test(source) ? 'flat' : 'sharp';
    if (/^\d+$/.test(source)) {
      midi = Number(source);
      if (midi < 0 || midi > 127) fail('PT_RANGE', 'MIDI pitch must be in 0..127');
    } else if (/^[A-Ga-g][#b]?-?\d+$/.test(source)) {
      midi = noteNameToMidi(source);
    } else if (/^[1-7][',]*$/.test(source)) {
      midi = parseJianpuToMidi(source, key);
    } else if (/^(do|re|mi|fa|sol|la|si)[',]*$/i.test(source)) {
      midi = parseSolfeggioToMidi(source, key);
    } else {
      fail('PT_TOKEN', `Unrecognized musical notation: "${source}"`);
    }
    const baseOctave = Math.max(0, Math.min(7, Math.floor(midi / 12) - 1));
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, midi, accidental, baseOctave }, p);
  }

  if (spec.tool === 'd3-midi') {
    const mode = String(p.mode ?? 'note');
    if (mode === 'file') {
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, variant: 'file', midi: 69, filePayload: source }, p);
    }
    const midi = /^\d+$/.test(source) ? Number(source) : noteNameToMidi(source);
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, variant: 'pitch', midi, filePayload: '' }, p);
  }

  if (spec.tool === 'e3-staff') {
    const toks = source.split(/[\s,;|]+/).filter(Boolean);
    const notes = toks.map(tok => {
      const m = tok.match(/^([A-Ga-g][#b]?-?\d)(?:\/(1|2|4|8|16))?$/);
      if (!m) fail('PT_TOKEN', `Invalid staff note token: "${tok}"`);
      return {
        midi: noteNameToMidi(m[1]),
        duration: m[2] ? Number(m[2]) : 4,
        accidental: m[1].includes('b') ? 'flat' : 'sharp',
      };
    });
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, notes });
  }

  if (spec.tool === 'dtmf-wav') {
    if (p.direction === 'decode') {
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, keys: ['1'], wavPayload: source }, p);
    }
    const keys = [...source.toUpperCase().replace(/\s+/g, '')].map(ch => dtmfKeyFrequencies(ch).key);
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, keys, wavPayload: '' }, p);
  }

  if (spec.tool === 'color' || spec.tool === 'color-info') {
    let rgb;
    const low = source.toLowerCase();
    if (own(CSS_BASIC_COLORS, low)) {
      const [r, g, b] = CSS_BASIC_COLORS[low];
      rgb = { r, g, b };
    } else if (/^#?[0-9a-f]{6}$/i.test(source) || /^#[0-9a-f]{3}$/i.test(source)) {
      rgb = hexToRgb(source);
    } else if (/^\d+$/.test(source)) {
      const n = Number(source);
      if (!Number.isInteger(n) || n < 0 || n > 16777215) fail('PT_RANGE', 'Color integer must be in 0..16777215');
      rgb = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    } else {
      const m = source.match(/^(?:rgb\s*\(\s*)?(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)?$/i);
      if (!m) fail('PT_TOKEN', `Unsupported color text: "${source}"`);
      rgb = { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
    }
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, ...rgb }, p);
  }

  if (spec.tool === 'd2-color') {
    const mode = String(p.mode ?? 'wavelength');
    const base = PHYSICAL_TOOL_PRESETS['d2-color'][0]();
    if (mode === 'wavelength') return setColorWavelength(base, Number(source));
    if (mode === 'frequency') {
      const thz = Number(source);
      if (!(thz > 0)) fail('PT_RANGE', 'Frequency must be positive THz');
      const nm = (SPEED_OF_LIGHT / (thz * 1e12)) * 1e9;
      return validatePhysicalToolState(spec, { ...setColorWavelength(base, nm), frequencyThz: thz }, p);
    }
    if (mode === 'energy') {
      const ev = Number(source);
      if (!(ev > 0)) fail('PT_RANGE', 'Photon energy must be positive eV');
      const freq = (ev * ELECTRON_VOLT_J) / PLANCK_J_S;
      const nm = (SPEED_OF_LIGHT / freq) * 1e9;
      return validatePhysicalToolState(spec, { ...setColorWavelength(base, nm), energyEv: ev }, p);
    }
    if (mode === 'hex2rgb') return validatePhysicalToolState(spec, { ...base, ...hexToRgb(source) }, p);
    if (mode === 'int2rgb') {
      const n = Number(source);
      if (!Number.isInteger(n) || n < 0 || n > 16777215) fail('PT_RANGE', 'Color integer must be in 0..16777215');
      return validatePhysicalToolState(spec, { ...base, r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }, p);
    }
    const m = source.match(/^(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})$/);
    if (!m) fail('PT_TOKEN', 'RGB format must be r,g,b');
    return validatePhysicalToolState(spec, { ...base, r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) }, p);
  }

  if (spec.tool === 'd4-barcode1d') {
    const sym = String(p.sym ?? 'ean8');
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, sym, digits: source.replace(/\s+/g, '') }, p);
  }

  if (spec.tool === 'd1-cadran') {
    const wheels = parseCadranKeyToWheels(p.key ?? 'AAAA');
    const activeDisk = Number(p.disk ?? 1) || 1;
    if (p.direction === 'decode') {
      const toks = /\s/.test(source) ? source.split(/\s+/).filter(Boolean) : (source.match(/.{1,2}/g) || []);
      return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, wheels, activeDisk, plaintext: 'HELLO', cipherCodes: toks }, p);
    }
    return validatePhysicalToolState(spec, { version: 1, tool: spec.tool, wheels, activeDisk, plaintext: source.toUpperCase(), cipherCodes: ['08', '05', '12', '12', '15'] }, p);
  }

  fail('PT_TOOL', 'Cannot parse physical tool: ' + spec.tool);
}

// ---------- Presets & Defaults (All 15 Ops) ----------

// Minimal valid 1-track SMF MIDI (MThd + MTrk with single Middle C4 quarter note)
const SAMPLE_SMF_HEX = '4D546864000000060000000101E04D54726B0000000D00903C648360803C4000FF2F00';

export const PHYSICAL_TOOL_PRESETS = Object.freeze({
  'd4-resistor': Object.freeze([
    () => ({ version: 1, tool: 'd4-resistor', bandCount: 4, bands: ['brown', 'black', 'red', 'gold'] }),
    () => ({ version: 1, tool: 'd4-resistor', bandCount: 5, bands: ['yellow', 'violet', 'black', 'brown', 'brown'] }),
    () => ({ version: 1, tool: 'd4-resistor', bandCount: 6, bands: ['brown', 'black', 'black', 'red', 'brown', 'red'] }),
  ]),
  'd4-capacitor': Object.freeze([
    () => ({ version: 1, tool: 'd4-capacitor', digit1: 1, digit2: 0, multiplier: 4, tolerance: 'K' }),
    () => ({ version: 1, tool: 'd4-capacitor', digit1: 4, digit2: 7, multiplier: 2, tolerance: 'J' }),
  ]),
  'num-soroban': Object.freeze([
    () => ({
      version: 1,
      tool: 'num-soroban',
      columns: [
        { heaven: false, earth: 2 },
        { heaven: true, earth: 0 },
        { heaven: true, earth: 3 },
        { heaven: false, earth: 4 },
      ],
    }),
    () => ({
      version: 1,
      tool: 'num-soroban',
      columns: [
        { heaven: true, earth: 4 },
        { heaven: false, earth: 0 },
        { heaven: false, earth: 1 },
      ],
    }),
  ]),
  'num-dice': Object.freeze([
    () => ({ version: 1, tool: 'num-dice', faces: [1, 2, 3, 4, 5, 6] }),
    () => ({ version: 1, tool: 'num-dice', faces: [6, 1, 5, 2] }),
  ]),
  'num-domino': Object.freeze([
    () => ({ version: 1, tool: 'num-domino', tiles: [{ a: 0, b: 0 }, { a: 1, b: 6 }, { a: 6, b: 6 }] }),
    () => ({ version: 1, tool: 'num-domino', tiles: [{ a: 2, b: 4 }, { a: 3, b: 5 }] }),
  ]),
  'music-notation': Object.freeze([
    () => ({ version: 1, tool: 'music-notation', midi: 60, accidental: 'sharp', baseOctave: 4 }),
    () => ({ version: 1, tool: 'music-notation', midi: 69, accidental: 'sharp', baseOctave: 4 }),
  ]),
  'music-info': Object.freeze([
    () => ({ version: 1, tool: 'music-info', midi: 69, accidental: 'sharp', baseOctave: 4 }),
    () => ({ version: 1, tool: 'music-info', midi: 60, accidental: 'sharp', baseOctave: 4 }),
  ]),
  'd3-midi': Object.freeze([
    () => ({ version: 1, tool: 'd3-midi', variant: 'pitch', midi: 69, filePayload: '' }),
    () => ({ version: 1, tool: 'd3-midi', variant: 'file', midi: 60, filePayload: SAMPLE_SMF_HEX }),
  ]),
  'e3-staff': Object.freeze([
    () => ({
      version: 1,
      tool: 'e3-staff',
      notes: [
        { midi: 60, duration: 4, accidental: 'sharp' },
        { midi: 62, duration: 4, accidental: 'sharp' },
        { midi: 64, duration: 4, accidental: 'sharp' },
        { midi: 67, duration: 8, accidental: 'sharp' },
      ],
    }),
    () => ({
      version: 1,
      tool: 'e3-staff',
      notes: [
        { midi: 69, duration: 4, accidental: 'sharp' },
        { midi: 71, duration: 4, accidental: 'sharp' },
        { midi: 72, duration: 2, accidental: 'sharp' },
      ],
    }),
  ]),
  'dtmf-wav': Object.freeze([
    () => ({ version: 1, tool: 'dtmf-wav', keys: ['1', '2', '3', '#', 'A'], wavPayload: '' }),
    () => ({ version: 1, tool: 'dtmf-wav', keys: ['*', '0', '9', 'D'], wavPayload: '' }),
  ]),
  color: Object.freeze([
    () => ({ version: 1, tool: 'color', r: 37, g: 99, b: 235 }),
    () => ({ version: 1, tool: 'color', r: 255, g: 0, b: 0 }),
  ]),
  'color-info': Object.freeze([
    () => ({ version: 1, tool: 'color-info', r: 220, g: 20, b: 60 }),
    () => ({ version: 1, tool: 'color-info', r: 0, g: 128, b: 128 }),
  ]),
  'd2-color': Object.freeze([
    () => ({ version: 1, tool: 'd2-color', r: 0, g: 255, b: 146, wavelengthNm: 500, frequencyThz: 599.584916, energyEv: 2.479684 }),
    () => ({ version: 1, tool: 'd2-color', r: 255, g: 165, b: 0, wavelengthNm: 600, frequencyThz: 499.654097, energyEv: 2.066403 }),
  ]),
  'd4-barcode1d': Object.freeze([
    () => ({ version: 1, tool: 'd4-barcode1d', sym: 'ean8', digits: '96385074' }),
    () => ({ version: 1, tool: 'd4-barcode1d', sym: 'postnet', digits: '90210' }),
  ]),
  'd1-cadran': Object.freeze([
    () => ({ version: 1, tool: 'd1-cadran', wheels: [0, 0, 0, 0], activeDisk: 1, plaintext: 'HELLO', cipherCodes: ['08', '05', '12', '12', '15'] }),
    () => ({ version: 1, tool: 'd1-cadran', wheels: [3, 1, 2, 0], activeDisk: 2, plaintext: 'SIGNAL', cipherCodes: ['44', '34', '32', '39', '26', '37'] }),
  ]),
});

export function defaultPhysicalToolState(specOrId, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  if (spec.tool === 'd3-midi' && p.mode === 'file') {
    return validatePhysicalToolState(spec, PHYSICAL_TOOL_PRESETS['d3-midi'][1](), p);
  }
  if (spec.tool === 'd4-barcode1d' && (p.sym === 'postnet' || p.sym === 'planet')) {
    return validatePhysicalToolState(spec, { ...PHYSICAL_TOOL_PRESETS['d4-barcode1d'][1](), sym: p.sym }, p);
  }
  return validatePhysicalToolState(spec, PHYSICAL_TOOL_PRESETS[spec.tool][0](), p);
}

// ---------- Invocation Builder ----------

export function buildPhysicalToolInvocation(op, state, params = {}, direction) {
  if (!isRecord(op) || typeof op.id !== 'string') fail('PT_SCHEMA', 'Operation metadata object is required');
  const spec = op.inputEditor?.kind === 'physical-tool'
    ? physicalToolDeclaration(op)
    : resolveSpec(op.id);

  const explicitParams = isRecord(params) ? params : {};
  const mergedParams = {};
  for (const p of op.params || []) {
    if (p.default !== undefined) mergedParams[p.key] = p.default;
  }
  for (const [k, v] of Object.entries(explicitParams)) {
    if (!RESERVED_KEYS.has(k) && v !== undefined) mergedParams[k] = v;
  }
  if (spec.tool === 'd1-cadran' && explicitParams.disk === undefined && Number.isInteger(state?.activeDisk)) {
    mergedParams.disk = String(state.activeDisk);
  }
  if (spec.tool === 'd4-barcode1d' && explicitParams.sym === undefined && typeof state?.sym === 'string') {
    mergedParams.sym = state.sym;
  }
  if (spec.tool === 'd3-midi' && explicitParams.mode === undefined && state?.variant === 'file') {
    mergedParams.mode = 'file';
  }

  const chosenDir = direction
    ?? (spec.supportsDirections ? spec.supportsDirections[0] : (typeof op.run === 'function' ? 'run' : 'encode'));
  if (!['run', 'encode', 'decode'].includes(chosenDir) || typeof op[chosenDir] !== 'function') {
    fail('PT_PARAMETER', `Unsupported direction "${chosenDir}" for ${op.id}`);
  }

  const validateParams = { ...mergedParams, direction: chosenDir };
  const clean = validatePhysicalToolState(spec, state, validateParams);
  const text = serializePhysicalTool(spec, clean, validateParams);

  const callParams = structuredClone(mergedParams);
  if (spec.tool === 'd4-resistor') {
    callParams.bands = text;
  } else if (spec.tool === 'd2-color') {
    callParams.value = text;
  } else if (spec.tool === 'd4-barcode1d') {
    callParams.sym = clean.sym;
    callParams.data = text;
  } else if (spec.tool === 'd1-cadran') {
    callParams.key = cadranKeyString(clean.wheels, 'letters');
    callParams.disk = String(clean.activeDisk);
  } else if (spec.tool === 'music-notation' || spec.tool === 'music-info') {
    if (params.preferFlat === undefined) callParams.preferFlat = clean.accidental === 'flat';
  }

  const invocation = {
    schemaVersion: 1,
    opId: op.id,
    direction: chosenDir,
    inputKind: 'text',
    input: text,
    fields: {},
    params: structuredClone(callParams),
  };

  const call = {
    opId: op.id,
    direction: chosenDir,
    input: text,
    params: structuredClone(callParams),
  };

  return { text, params: callParams, fields: {}, invocation, call };
}

export function physicalToolError(error, locale = 'en') {
  if (locale !== 'zh') return error?.message || String(error);
  const map = {
    PT_SCHEMA: '物理/视觉工具状态结构或声明格式无效。',
    PT_TOOL: '不支持该物理/视觉工具编辑器类型。',
    PT_EMPTY: '输入序列、音频载荷或编码内容不能为空。',
    PT_LIMIT: '输入文本超出 64 KiB 上限。',
    PT_SHAPE: '色环数量、条码位数或算盘结构不符合规格。',
    PT_SIZE: '档数、骰子数、多米诺数或音符数超出允许范围。',
    PT_RANGE: '数值、点数、MIDI 音高、色道或波长超出允许区间。',
    PT_CELL: '存在非法色环名、误差字母或音符时值。',
    PT_TOKEN: '输入文本包含无法识别的符号或格式错误。',
    PT_PARAMETER: '参数值与当前物理工具模式冲突或非法。',
    PT_POSITION: '目标索引或轮盘编号超出范围。',
    PT_SCALE: '当前音高不在所选大调自然音阶内，无法转为简谱或唱名。',
    PT_CHECKSUM: '条码校验位不匹配。',
    PT_WHEEL: '墨西哥军密码盘密钥或 4 号盘空格位（101-104）非法。',
  };
  return map[error?.code] || error?.message || String(error);
}
