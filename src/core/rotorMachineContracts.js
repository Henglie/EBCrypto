// Pure-JS visual configuration contracts for 19 historical rotor and mechanical cipher machines.
// Zero DOM, UI, registry, solver, or network dependencies.

export const CONTRACT_SCHEMA_VERSION = 1;

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS10 = '0123456789';
const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function isPlainRecord(value) {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasReservedKey(obj) {
  return Object.keys(obj).some((k) => RESERVED_KEYS.has(k));
}

function makeIssue(code, field, message) {
  return { code, field, message };
}

export function rotorMachineError(code, field, message, errors = null) {
  const err = new Error(message);
  err.code = code;
  err.field = field;
  err.errors = Array.isArray(errors) ? errors : [makeIssue(code, field, message)];
  return err;
}

function throwFromErrors(errors) {
  const first = errors[0] || makeIssue('INVALID_CONFIG', '', 'Invalid machine configuration');
  throw rotorMachineError(first.code, first.field, first.message, errors);
}

function deepClone(value) {
  if (Array.isArray(value)) return value.map(deepClone);
  if (isPlainRecord(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = deepClone(v);
    return out;
  }
  return value;
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function mergeRawParams(rawParams, paramKeys, defaults) {
  if (rawParams === undefined) return deepClone(defaults);
  if (!isPlainRecord(rawParams) || hasReservedKey(rawParams)) {
    throw rotorMachineError('INVALID_PARAMS', '', 'Parameters must be a plain object without reserved keys');
  }
  const allowed = new Set(paramKeys);
  for (const key of Object.keys(rawParams)) {
    if (!allowed.has(key)) {
      throw rotorMachineError('UNKNOWN_PARAM', key, `Unknown parameter key "${key}"`);
    }
  }
  const merged = {};
  for (const key of paramKeys) {
    merged[key] = rawParams[key] === undefined ? deepClone(defaults[key]) : rawParams[key];
  }
  return merged;
}

function parseIntStrict(value, field, min, max, errors) {
  let n;
  if (typeof value === 'number') {
    n = value;
  } else if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    n = Number(value.trim());
  } else {
    errors.push(makeIssue('INVALID_INTEGER', field, `${field} must be an integer in ${min}..${max}`));
    return null;
  }
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(makeIssue('OUT_OF_RANGE', field, `${field} must be an integer in ${min}..${max}, got ${value}`));
    return null;
  }
  return n;
}

function validateIntInRange(value, field, min, max, errors) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    errors.push(makeIssue('INVALID_INTEGER', field, `${field} must be an integer`));
    return false;
  }
  if (value < min || value > max) {
    errors.push(makeIssue('OUT_OF_RANGE', field, `${field} must be between ${min} and ${max}, got ${value}`));
    return false;
  }
  return true;
}

function parseBoolStrict(value, field, errors) {
  if (typeof value === 'boolean') return value;
  errors.push(makeIssue('INVALID_BOOLEAN', field, `${field} must be a boolean`));
  return false;
}

function parseSingleLetter(value, field, errors) {
  if (typeof value !== 'string') {
    errors.push(makeIssue('INVALID_LETTER', field, `${field} must be a single A-Z letter`));
    return 'A';
  }
  const s = value.trim().toUpperCase();
  if (!/^[A-Z]$/.test(s)) {
    errors.push(makeIssue('INVALID_LETTER', field, `${field} must be a single A-Z letter, got "${value}"`));
    return 'A';
  }
  return s;
}

export function validateAlphabetPermutation(value, options = {}) {
  const alphabet = options.alphabet || AZ;
  const field = options.field || 'alphabet';
  const errors = [];
  if (typeof value !== 'string') {
    errors.push(makeIssue('INVALID_PERMUTATION', field, `${field} must be a string of ${alphabet.length} unique symbols`));
    return { valid: false, value: '', errors };
  }
  const normalized = options.preserveCase ? value.trim() : value.trim().toUpperCase();
  const chars = [...normalized];
  const allowed = new Set([...alphabet]);
  if (chars.length !== alphabet.length) {
    errors.push(
      makeIssue(
        'INVALID_PERMUTATION_LENGTH',
        field,
        `${field} must contain exactly ${alphabet.length} symbols, got ${chars.length}`,
      ),
    );
  }
  const seen = new Set();
  for (const ch of chars) {
    if (!allowed.has(ch)) {
      errors.push(makeIssue('INVALID_SYMBOL', field, `${field} contains unsupported symbol "${ch}"`));
      break;
    }
    if (seen.has(ch)) {
      errors.push(makeIssue('DUPLICATE_SYMBOL', field, `${field} contains duplicate symbol "${ch}"`));
      break;
    }
    seen.add(ch);
  }
  return { valid: errors.length === 0, value: normalized, errors };
}

/**
 * Plugboard and reflector involution pair validator.
 * Rejects self-loops (e.g. "AA"), duplicate plug letters (e.g. "AB BC" or "AB BA"),
 * malformed pair lengths, non-A-Z characters, and incomplete 13-pair reflectors when required.
 */
export function validatePlugboardPairs(input, options = {}) {
  const field = options.field || 'plugboard';
  const requireComplete = Boolean(options.requireComplete);
  const maxPairs = options.maxPairs ?? 13;
  const errors = [];
  let tokens = [];

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed !== '') {
      tokens = trimmed.split(/[\s,]+/).filter(Boolean);
    }
  } else if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i++) {
      if (typeof input[i] !== 'string') {
        errors.push(makeIssue('INVALID_PLUG_PAIR', `${field}[${i}]`, `${field} pair at index ${i} must be a string`));
      } else {
        tokens.push(input[i].trim());
      }
    }
  } else {
    errors.push(makeIssue('INVALID_PLUGBOARD', field, `${field} must be a string or array of 2-letter pairs`));
    return { valid: false, pairs: [], map: {}, errors };
  }

  const used = new Set();
  const pairs = [];
  const map = {};

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i].toUpperCase();
    if (!/^[A-Z]{2}$/.test(raw)) {
      errors.push(makeIssue('INVALID_PLUG_PAIR', field, `${field} pair "${tokens[i]}" must be exactly 2 A-Z letters`));
      continue;
    }
    const a = raw[0];
    const b = raw[1];
    if (a === b) {
      errors.push(makeIssue('PLUGBOARD_SELF_LOOP', field, `${field} cannot connect "${a}" to itself ("${raw}")`));
      continue;
    }
    if (used.has(a) || used.has(b)) {
      const dup = used.has(a) ? a : b;
      errors.push(makeIssue('PLUGBOARD_DUPLICATE_LETTER', field, `${field} letter "${dup}" is wired more than once ("${raw}")`));
      continue;
    }
    used.add(a);
    used.add(b);
    pairs.push(raw);
    map[a] = b;
    map[b] = a;
  }

  if (pairs.length > maxPairs) {
    errors.push(makeIssue('PLUGBOARD_TOO_MANY_PAIRS', field, `${field} supports at most ${maxPairs} pairs, got ${pairs.length}`));
  }
  if (requireComplete && errors.length === 0 && pairs.length !== 13) {
    errors.push(makeIssue('REFLECTOR_INCOMPLETE', field, `${field} must contain exactly 13 disjoint pairs covering A-Z, got ${pairs.length}`));
  }

  return { valid: errors.length === 0, pairs, map, errors };
}

function parseBitRow(raw, expectedLength, zeroChar, oneChar, field, errors) {
  if (typeof raw !== 'string') {
    errors.push(makeIssue('INVALID_PIN_ROW', field, `${field} must be a string of length ${expectedLength}`));
    return [];
  }
  const s = raw.replace(/\s+/g, '');
  if (s.length !== expectedLength) {
    errors.push(makeIssue('INVALID_PIN_LENGTH', field, `${field} must have length ${expectedLength}, got ${s.length}`));
    return [];
  }
  const zLow = zeroChar.toLowerCase();
  const oLow = oneChar.toLowerCase();
  const bits = new Array(expectedLength);
  for (let i = 0; i < expectedLength; i++) {
    const c = s[i].toLowerCase();
    if (c === zLow) bits[i] = 0;
    else if (c === oLow) bits[i] = 1;
    else {
      errors.push(makeIssue('INVALID_PIN_SYMBOL', field, `${field} contains invalid symbol "${s[i]}" (expected "${zeroChar}" or "${oneChar}")`));
      return [];
    }
  }
  return bits;
}

function validateBitArray(bits, expectedLength, field, errors) {
  if (!Array.isArray(bits) || bits.length !== expectedLength) {
    errors.push(makeIssue('INVALID_PIN_LENGTH', field, `${field} must be a bit array of length ${expectedLength}`));
    return false;
  }
  for (let i = 0; i < expectedLength; i++) {
    if (bits[i] !== 0 && bits[i] !== 1) {
      errors.push(makeIssue('INVALID_PIN_VALUE', `${field}[${i}]`, `${field}[${i}] must be 0 or 1`));
      return false;
    }
  }
  return true;
}

// ============================================================================
// 4 Visual Mechanical Panel Primitive Builders
// ============================================================================

export const PANEL_PRIMITIVES = Object.freeze({
  ROTOR_BANK: Object.freeze({
    id: 'rotor-bank',
    title: 'Multi-Rotor Bank & Plugboard Panel',
    opIds: Object.freeze(['enigma', 'enigmaCC', 'typex', 'sigaba', 'fialka', 'kl7', 'nema', 'hebern']),
  }),
  PIN_CAM_WHEEL: Object.freeze({
    id: 'pin-cam-wheel',
    title: 'Pin-Wheel & Cam-Wheel Panel',
    opIds: Object.freeze(['lorenz', 'colossus', 'm209', 'cx52', 'sg41']),
  }),
  STEPPING_SWITCH_SPLIT: Object.freeze({
    id: 'stepping-switch-split',
    title: 'Stepping Switch & 6-20 Split Board',
    opIds: Object.freeze(['purple']),
  }),
  CYLINDER_STRIP_DISK: Object.freeze({
    id: 'cylinder-strip-disk',
    title: 'Cylinder, Strip & Disk Arrangement Panel',
    opIds: Object.freeze(['jefferson', 'm138a', 'kryha', 'alberti', 'chaocipher']),
  }),
});

export function buildRotorBankVisual({ opId, machineType, banks, reflector, plugboard, options, summary }) {
  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
    opId,
    machineType,
    banks,
    reflector: reflector ?? null,
    plugboard: plugboard ?? null,
    options: options ?? {},
    summary,
  };
}

export function buildPinCamWheelVisual({ opId, machineType, wheels, drum, controls, summary }) {
  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    primitive: PANEL_PRIMITIVES.PIN_CAM_WHEEL.id,
    opId,
    machineType,
    wheels,
    drum: drum ?? null,
    controls: controls ?? {},
    summary,
  };
}

export function buildSteppingSwitchSplitVisual({ opId, machineType, switches, motion, splitBoard, summary }) {
  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    primitive: PANEL_PRIMITIVES.STEPPING_SWITCH_SPLIT.id,
    opId,
    machineType,
    switches,
    motion,
    splitBoard,
    summary,
  };
}

export function buildCylinderStripDiskVisual({ opId, machineType, layout, tracks, order, alignment, stepping, summary }) {
  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    primitive: PANEL_PRIMITIVES.CYLINDER_STRIP_DISK.id,
    opId,
    machineType,
    layout,
    tracks,
    order: order ?? null,
    alignment: alignment ?? {},
    stepping: stepping ?? null,
    summary,
  };
}

// ============================================================================
// Constants Mirroring Live Operation Specifications
// ============================================================================

const ENIGMA_ROTOR_POOL = Object.freeze(['I', 'II', 'III', 'IV', 'V']);
const ENIGMA_TURNOVER = Object.freeze({ I: 'Q', II: 'E', III: 'V', IV: 'J', V: 'Z' });
const ENIGMA_REFLECTORS = Object.freeze(['B', 'C']);

const ENIGMACC_ROTOR_POOL = Object.freeze(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'Beta', 'Gamma']);
const ENIGMACC_ROTOR_LOOKUP = Object.freeze(
  Object.fromEntries(ENIGMACC_ROTOR_POOL.map((r) => [r.toUpperCase(), r])),
);
const ENIGMACC_NOTCHES = Object.freeze({
  I: 'R', II: 'F', III: 'W', IV: 'K', V: 'A', VI: 'AN', VII: 'AN', VIII: 'AN', Beta: '', Gamma: '',
});
const ENIGMACC_REFLECTORS = Object.freeze(['B', 'C', 'B Thin', 'C Thin']);
const ENIGMACC_REFLECTOR_LOOKUP = Object.freeze(
  Object.fromEntries(ENIGMACC_REFLECTORS.map((r) => [r.toUpperCase(), r])),
);

const TYPEX_DEFAULT_ROTORS = [
  'MCYLPQUVRXGSAOWNBJEZDTFKHI<BFHNQUW|0|B|C',
  'KHWENRCBISXJQGOFMAPVYZDLTU<BFHNQUW|0|D|E',
  'BYPDZMGIKQCUSATREHOJNLFWXV<BFHNQUW|0|F|G',
  'ZANJCGDLVHIXOBRPMSWQUKFYET<BFHNQUW|1|H|I',
  'QXBGUTOVFCZPJIHSWERYNDAMLK<BFHNQUW|1|J|K',
].join('\n');
const TYPEX_DEFAULT_REFLECTOR = 'AN BC FG IE KD LU MH OR TS VZ WQ XJ YP';
const TYPEX_DEFAULT_PLUGBOARD = 'EHZTLCVKFRPQSYANBUIWOJXGMD';
const TYPEX_KEYBOARDS = Object.freeze(['None', 'Encrypt', 'Decrypt']);

const SIGABA_DEFAULT_CIPHER = [
  'BHKWECJDOVAYLFMITUGXRNSPZQ|1|G',
  'CDTAKGQOZXLVJYHSWMIBPRUNEF|0|L',
  'WAXHJZMBVDPOLTUYRCQFNSGKEI|0|I',
  'HUSCWIMJQXDALVGBFTOYZKRPNE|0|T',
  'RTLSMNKXFVWQUZGCHEJBYDAIPO|0|B',
].join('\n');
const SIGABA_DEFAULT_CONTROL = [
  'GHAQBRJWDMNZTSKLOUXYPFIECV|0|N',
  'VFLGEMTCXZIQDYAKRPBONHWSUJ|1|Q',
  'ZQCAYHRJNXPFLKIOTBUSVWMGDE|0|B',
  'EZVSWPCTULGAOFDJNBIYMXKQHR|0|J',
  'ELKSGDXMVYJUZNCAROQBPWHITF|0|R',
].join('\n');
const SIGABA_DEFAULT_INDEX = [
  '3891625740|3',
  '6297135408|1',
  '2389715064|8',
  '9264351708|6',
  '9573086142|6',
].join('\n');

const FIALKA_SERIES_OPTIONS = Object.freeze(['3K', '68', '6K', '5K']);
const FIALKA_CHARSET_OPTIONS = Object.freeze(['auto', 'cyrillic', 'latin', 'latin_cz']);
const FIALKA_CYRILLIC = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЫЬЮЯЙ';
const FIALKA_LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234';
const FIALKA_DEFAULT_POS = 'АААААААААА';

const KL7_ROTOR_POOL = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M']);
const KL7_ALPHA_RING = Object.freeze([
  'A', 'B', 'B+', 'C', 'D', 'E', 'E+', 'F', 'G', 'G+',
  'H', 'I', 'J', 'J+', 'K', 'L', 'M', 'M+', 'N', 'O',
  'O+', 'P', 'Q', 'R', 'R+', 'S', 'T', 'T+', 'U', 'V',
  'W', 'W+', 'X', 'Y', 'Z', 'Z+',
]);
const KL7_DEF_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890';
const KL7_KEYBOARDS = Object.freeze(['raw', 'kl7']);
const KL7_SLOT_ROLES = Object.freeze([
  'moving', 'moving', 'moving', 'stationary-wide', 'moving', 'moving', 'moving', 'moving',
]);

const NEMA_MODELS = Object.freeze(['war', 'training']);
const NEMA_DRIVE_POOL = Object.freeze([12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
const NEMA_CONTACT_POOL = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F']);
const NEMA_WINDOW_LABELS = Object.freeze(['UKW', 'S1', 'C1', 'S2', 'C2', 'S3', 'C3', 'S4', 'C4', 'ETW']);

const HEBERN_PRESETS = Object.freeze(['1-rotor', '3-rotor', '5-rotor', 'custom']);
const HEBERN_DEFAULT_ROTOR = 'UWYGADFPVZBECKMTHXSLRINQOJ';

const LORENZ_WHEEL_SPECS = Object.freeze([
  Object.freeze({ key: 'S1', label: 'Ψ1', group: 'psi', size: 43 }),
  Object.freeze({ key: 'S2', label: 'Ψ2', group: 'psi', size: 47 }),
  Object.freeze({ key: 'S3', label: 'Ψ3', group: 'psi', size: 51 }),
  Object.freeze({ key: 'S4', label: 'Ψ4', group: 'psi', size: 53 }),
  Object.freeze({ key: 'S5', label: 'Ψ5', group: 'psi', size: 59 }),
  Object.freeze({ key: 'M37', label: 'Μ37', group: 'motor', size: 37 }),
  Object.freeze({ key: 'M61', label: 'Μ61', group: 'motor', size: 61 }),
  Object.freeze({ key: 'X1', label: 'Χ1', group: 'chi', size: 41 }),
  Object.freeze({ key: 'X2', label: 'Χ2', group: 'chi', size: 31 }),
  Object.freeze({ key: 'X3', label: 'Χ3', group: 'chi', size: 29 }),
  Object.freeze({ key: 'X4', label: 'Χ4', group: 'chi', size: 26 }),
  Object.freeze({ key: 'X5', label: 'Χ5', group: 'chi', size: 23 }),
]);
const LORENZ_MODELS = Object.freeze(['SZ40', 'SZ42a', 'SZ42b']);
const LORENZ_PATTERNS = Object.freeze(['KH Pattern', 'ZMUG Pattern', 'BREAM Pattern', 'No Pattern', 'Custom']);
const LORENZ_IO_TYPES = Object.freeze(['Plaintext', 'ITA2']);
const LORENZ_ITA2_FORMATS = Object.freeze(['5/8/9', '+/-/.']);
const LORENZ_DEFAULT_STARTS = '1 1 1 1 1 1 1 1 1 1 1 1';
const LORENZ_DEFAULT_LUGS = LORENZ_WHEEL_SPECS.map((w) => '.'.repeat(w.size)).join('\n');

const COLOSSUS_PATTERNS = Object.freeze(['KH Pattern', 'ZMUG Pattern', 'BREAM Pattern']);
const COLOSSUS_QBUS_Z = Object.freeze(['', 'Z', 'ΔZ']);
const COLOSSUS_QBUS_CHI = Object.freeze(['', 'Χ', 'ΔΧ']);
const COLOSSUS_QBUS_PSI = Object.freeze(['', 'Ψ', 'ΔΨ']);
const COLOSSUS_LIMITATIONS = Object.freeze(['None', 'Χ2', 'Χ2 + P5', 'X2 + Ψ1', 'X2 + Ψ1 + P5']);
const COLOSSUS_LIMITATION_NORM = new Map(
  COLOSSUS_LIMITATIONS.map((opt) => [opt.replace(/X/g, 'Χ'), opt]),
);
const COLOSSUS_PROGRAMS = Object.freeze([
  'Letter Count',
  '1+2=. (1+2 Break In, Find X1,X2)',
  '4=5=/1=2 (Given X1,X2 find X4,X5)',
  '/,5,U (Count chars to find X3)',
  'Custom',
]);
const COLOSSUS_STEP_OPTIONS = Object.freeze([
  '', 'X1', 'X2', 'X3', 'X4', 'X5', 'M37', 'M61', 'S1', 'S2', 'S3', 'S4', 'S5',
]);
const COLOSSUS_EQUALS_OPTIONS = Object.freeze(['', '.', 'x']);
const COLOSSUS_MOTOR_OPTIONS = Object.freeze(['', 'x', '.']);

const M209_WHEEL_ALPHABETS = Object.freeze([
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  'ABCDEFGHIJKLMNOPQRSTUVWXY',
  'ABCDEFGHIJKLMNOPQRSTUVW',
  'ABCDEFGHIJKLMNOPQRSTU',
  'ABCDEFGHIJKLMNOPQRS',
  'ABCDEFGHIJKLMNOPQ',
]);
const M209_DEFAULT_PINS = [
  'ADEHIKLNORSVWY',
  'BCEFHJLMOQRTUX',
  'ACDGIKMNPRTVW',
  'BEFHIKLMPQRU',
  'ACDFGJLNPRS',
  'ABEFHKMOQ',
].join('\n');
const M209_DEFAULT_LUGS =
  '1-0 2-0 3-0 4-0 5-0 6-0 0-1 0-2 0-3 0-4 0-5 0-6 ' +
  '1-2 1-3 1-4 2-5 2-6 3-4 3-5 4-6 5-6 1-6 2-4 3-6 1-5 2-3 4-5';

const CX52_MODES = Object.freeze(['cx52', 'c52']);
const CX52_VALID_WHEEL_SIZES = Object.freeze([25, 26, 29, 31, 34, 37, 38, 41, 42, 43, 46, 47]);
const CX52_WHEEL_SET = new Set(CX52_VALID_WHEEL_SIZES);
const CX52_DEFAULT_WHEELS = '29 31 37 41 43 47';
const CX52_DEFAULT_PINS = [
  '10110010100110100101100101100',
  '0101100110100101101001100101101',
  '1100101011001011001010011010110010110',
  '01101001011001010110011010010110010110101',
  '1001101010011010010110100110010110100101100',
  '01011001011010011001010110010110100101100110101',
].join('\n');
const CX52_DEFAULT_LUGS = '13 7 3 2 1 1';
const CX52_DEFAULT_STEP_BARS = '1 1-2 1-2-3 1-2-3-4 1-2-3-4-5';
const CX52_DEFAULT_START = '1 1 1 1 1 1';

const SG41_LENS = Object.freeze([25, 25, 23, 23, 24, 24]);
const SG41_WEIGHTS = Object.freeze([1, 2, 4, 8, 10]);
const SG41_DIAL_LABELS = Object.freeze([
  Object.freeze([...'ABCDEFGHIKLMNOPQRSTUVWXYZ']),
  Object.freeze([...'ABCDEFGHIKLMNOPQRSTUVWXYZ']),
  Object.freeze([...'ABCDEFGHIKLMNOPQRSTUVWX']),
  Object.freeze([...'ABCDEFGHIKLMNOPQRSTUVWX']),
  Object.freeze(Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, '0'))),
  Object.freeze([
    '00', '02', '05', '07', '10', '12', '15', '17', '20', '22', '25', '27',
    '30', '32', '35', '37', '40', '42', '45', '47', '50', '52', '55', '57',
  ]),
]);
const SG41_DEFAULT_PINS = [
  '0001101011000100010001101',
  '0110100100001011100101100',
  '11001001000100100100010',
  '01001000111010001110010',
  '001001001010000101011010',
  '011001100110001011010100',
].join('\n');
const SG41_DEFAULT_START = 'A B C D 01 00';

const PURPLE_SIS_MOTIONS = Object.freeze({
  1: Object.freeze([1, 2, 3]),
  2: Object.freeze([1, 3, 2]),
  3: Object.freeze([2, 1, 3]),
  4: Object.freeze([2, 3, 1]),
  5: Object.freeze([3, 1, 2]),
  6: Object.freeze([3, 2, 1]),
});
const PURPLE_DEFAULT_SWITCHES = '1-1,1,1-12';
const PURPLE_DEFAULT_PLUGBOARD = 'AEIOUYBCDFGHJKLMNPQRSTVWXZ';

const JEFFERSON_DEFAULT_ORDER = '7,9,5,10,1,6,3,8,2,4';
const JEFFERSON_DEFAULT_DISKS = [
  'ZWAXJGDLUBVIQHKYPNTCRMOSFE',
  'KPBELNACZDTRXMJQOYHGVSFUWI',
  'BDMAIZVRNSJUWFHTEQGYXPLOCK',
  'RPLNDVHGFCUKTEBSXQYIZMJWAO',
  'IHFRLABEUOTSGJVDKCPMNZQWXY',
  'AMKGHIWPNYCJBFZDRUSLOQXVET',
  'GWTHSPYBXIZULVKMRAFDCEONJQ',
  'NOZUTWDCVRJLXKISEFAPMYGHBQ',
  'XPLTDSRFHENYVUBMCQWAOIKZGJ',
  'UDNAJFBOWTGVRSCZQKELMXYIHP',
].join('\n');

const M138A_DEFAULT_ORDER = '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25';
const M138A_DEFAULT_STRIPS = [
  'ABCEIGDJFVUYMHTQKZOLRXSPWN',
  'ACDEHFIJKTLMOUVYGZNPQXRWSB',
  'ADKOMJUBGEPHSCZINXFYQRTVWL',
  'AEDCBIFGJHLKMRUOQVPTNWYXZS',
  'AFNQUKDOPITJBRHCYSLWEMZVXG',
  'AGPOCIXLURNDYZHWBJSQFKVMET',
  'AHXJEZBNIKPVROGSYDULCFMQTW',
  'AIHPJOBWKCVFZLQERYNSUMGTDX',
  'AJDSKQOIVTZEFHGYUNLPMBXWCR',
  'AKELBDFJGHONMTPRQSVZUXYWIC',
  'ALTMSXVQPNOHUWDIZYCGKRFBEJ',
  'AMNFLHQGCUJTBYPZKXISRDVEWO',
  'ANCJILDHBMKGXUZTSWQYVORPFE',
  'AODWPKJVIUQHZCTXBLEGNYRSMF',
  'APBVHIYKSGUENTCXOWFQDRLJZM',
  'AQJNUBTGIMWZRVLXCSHDEOKFPY',
  'ARMYOFTHEUSZJXDPCWGQIBKLNV',
  'ASDMCNEQBOZPLGVJRKYTFUIWXH',
  'ATOJYLFXNGWHVCMIRBSEKUPDZQ',
  'AUTRZXQLYIOVBPESNHJWMDGFCK',
  'AVNKHRGOXEYBFSJMUDQCLZWTIP',
  'AWVSFDLIEBHKNRJQZGMXPUCOTY',
  'AXKWREVDTUFOYHMLSIQNJCPGBZ',
  'AYJPXMVKBQWUGLOSTECHNZFRID',
  'AZDNBUHYFWJLVGRCQMPSOEXTKI',
].join('\n');

const KRYHA_DEFAULT_SECTORS = '7,6,7,5,6,7,6,8,6,10,5,6,5,7,6,5,9';
const ALBERTI_DEFAULT_CIPHER = 'QWERTZUIOPASDFGHJKLYXCVBNM';
const CHAOCIPHER_DEFAULT_LEFT = 'HXUCZVAMDSLKPEFJRIGTWOBNYQ';
const CHAOCIPHER_DEFAULT_RIGHT = 'PTLNBQDEOYSFAVZKGJRIHWXUMC';

// ============================================================================
// Contract Builder Helper
// ============================================================================

function makeContract({ opId, primitive, paramKeys, defaults, spec, parse, validate, serialize, describe }) {
  const frozenKeys = Object.freeze([...paramKeys]);
  const frozenDefaults = Object.freeze(deepClone(defaults));
  const frozenSpec = Object.freeze(spec);

  function validateConfig(config) {
    if (!isPlainRecord(config) || hasReservedKey(config)) {
      return {
        valid: false,
        errors: [makeIssue('INVALID_CONFIG', '', 'Configuration must be a plain object without reserved keys')],
      };
    }
    const errors = [];
    validate(config, errors);
    return { valid: errors.length === 0, errors };
  }

  function parseParams(rawParams = {}) {
    const merged = mergeRawParams(rawParams, frozenKeys, frozenDefaults);
    const errors = [];
    const config = parse(merged, errors);
    if (errors.length > 0) throwFromErrors(errors);
    const check = validateConfig(config);
    if (!check.valid) throwFromErrors(check.errors);
    return config;
  }

  function serializeParams(config) {
    const check = validateConfig(config);
    if (!check.valid) throwFromErrors(check.errors);
    const out = serialize(config);
    const exact = {};
    for (const key of frozenKeys) exact[key] = out[key];
    return exact;
  }

  function describeVisualState(config) {
    const check = validateConfig(config);
    if (!check.valid) throwFromErrors(check.errors);
    return describe(config);
  }

  function defaultConfig() {
    return parseParams(frozenDefaults);
  }

  return Object.freeze({
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    opId,
    primitive,
    paramKeys: frozenKeys,
    defaults: frozenDefaults,
    spec: frozenSpec,
    defaultConfig,
    parseParams,
    validateConfig,
    serializeParams,
    describeVisualState,
  });
}

// ============================================================================
// Primitive 1 Helpers (Enigma / Typex / SIGABA / Fialka / KL-7 / NEMA / Hebern)
// ============================================================================

function parseEnigma3Setting(raw, field, errors) {
  if (typeof raw !== 'string') {
    errors.push(makeIssue('INVALID_SETTING', field, `${field} must be a string (e.g. "AAA" or "1 1 1")`));
    return ['A', 'A', 'A'];
  }
  const s = raw.trim().toUpperCase();
  if (!s) {
    errors.push(makeIssue('EMPTY_SETTING', field, `${field} cannot be empty`));
    return ['A', 'A', 'A'];
  }
  if (/\d/.test(s)) {
    const parts = s.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 3) {
      errors.push(makeIssue('INVALID_SETTING_COUNT', field, `${field} requires 3 entries, got ${parts.length}`));
      return ['A', 'A', 'A'];
    }
    const letters = [];
    for (const part of parts) {
      if (!/^\d+$/.test(part)) {
        errors.push(makeIssue('INVALID_SETTING_TOKEN', field, `${field} numeric token "${part}" is invalid`));
        return ['A', 'A', 'A'];
      }
      const n = Number(part);
      if (!Number.isInteger(n) || n < 1 || n > 26) {
        errors.push(makeIssue('OUT_OF_RANGE', field, `${field} value "${part}" must be in 1..26`));
        return ['A', 'A', 'A'];
      }
      letters.push(AZ[n - 1]);
    }
    return letters;
  }
  const compact = s.replace(/[\s,]+/g, '');
  if (!/^[A-Z]{3}$/.test(compact)) {
    errors.push(makeIssue('INVALID_SETTING', field, `${field} must be 3 A-Z letters or 3 integers in 1..26, got "${raw}"`));
    return ['A', 'A', 'A'];
  }
  return [...compact];
}

function validateEnigmaCCRotorSpec(value, field, errors, requireCanonical = false) {
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(makeIssue('INVALID_ROTOR', field, `${field} must be a rotor name or custom wiring`));
    return null;
  }
  const trimmed = value.trim();
  const named = ENIGMACC_ROTOR_LOOKUP[trimmed.toUpperCase()];
  if (named) {
    if (requireCanonical && trimmed !== named) {
      errors.push(makeIssue('INVALID_ROTOR', field, `${field} must use canonical rotor name "${named}", got "${value}"`));
      return null;
    }
    return { kind: 'named', canonical: named, notches: ENIGMACC_NOTCHES[named] };
  }

  const parts = trimmed.split('<');
  if (parts.length > 2) {
    errors.push(makeIssue('INVALID_ROTOR', field, `${field} has invalid custom rotor syntax "${value}"`));
    return null;
  }
  const perm = validateAlphabetPermutation(parts[0], { field });
  if (!perm.valid) {
    errors.push(...perm.errors);
    return null;
  }
  const steps = (parts[1] || '').toUpperCase();
  if (!/^[A-Z]{0,26}$/.test(steps) || new Set(steps).size !== steps.length) {
    errors.push(makeIssue('INVALID_NOTCHES', field, `${field} stepping notches must be unique A-Z letters`));
    return null;
  }
  const canonical = steps ? `${perm.value}<${steps}` : perm.value;
  if (requireCanonical && trimmed !== canonical) {
    errors.push(makeIssue('INVALID_ROTOR', field, `${field} custom wiring must be uppercase`));
    return null;
  }
  return {
    kind: 'custom',
    canonical,
    notches: steps,
  };
}

function parseBoolToken(raw, field, errors) {
  if (typeof raw === 'boolean') return raw;
  const s = String(raw == null ? '' : raw).trim().toLowerCase();
  if (s === '1' || s === 'true' || s === 'yes') return true;
  if (s === '0' || s === 'false' || s === 'no') return false;
  errors.push(makeIssue('INVALID_BOOLEAN', field, `${field} must be 0/1 or true/false, got "${raw}"`));
  return false;
}

function parseFialkaPosToken(tok, field, errors) {
  const s = String(tok).trim().toUpperCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isInteger(n) && n >= 1 && n <= 30) return n;
    errors.push(makeIssue('OUT_OF_RANGE', field, `${field} value "${tok}" must be in 1..30`));
    return 1;
  }
  if (s.length === 1) {
    const ci = FIALKA_CYRILLIC.indexOf(s);
    if (ci >= 0) return ci + 1;
    const li = FIALKA_LATIN.indexOf(s);
    if (li >= 0) return li + 1;
  }
  errors.push(makeIssue('INVALID_SYMBOL', field, `${field} token "${tok}" is not a valid 30-contact symbol`));
  return 1;
}

function parseFialka10Positions(raw, field, errors) {
  if (typeof raw !== 'string') {
    errors.push(makeIssue('INVALID_POSITIONS', field, `${field} must be a string of 10 positions`));
    return Array(10).fill(1);
  }
  const s = raw.trim().toUpperCase();
  if (!s) {
    errors.push(makeIssue('INVALID_POSITIONS', field, `${field} cannot be empty`));
    return Array(10).fill(1);
  }
  const tokens = /[\s,;]+/.test(s) ? s.split(/[\s,;]+/).filter(Boolean) : [...s];
  if (tokens.length !== 10) {
    errors.push(makeIssue('INVALID_POSITION_COUNT', field, `${field} requires 10 positions, got ${tokens.length}`));
    return Array(10).fill(1);
  }
  return tokens.map((tok, i) => parseFialkaPosToken(tok, `${field}[${i}]`, errors));
}

function tokenizeKl7Labels(raw) {
  const s = String(raw == null ? '' : raw).trim().toUpperCase();
  if (!s) return [];
  const rawParts = s.split(/[\s,;]+/).filter(Boolean);
  const out = [];
  for (const part of rawParts) {
    if (part === '-' || /^\d+$/.test(part)) {
      out.push(part);
      continue;
    }
    const subParts = part.split('-').filter(Boolean);
    for (const sub of subParts) {
      if (/^\d+$/.test(sub)) {
        out.push(sub);
        continue;
      }
      for (let i = 0; i < sub.length; i++) {
        const ch = sub[i];
        if (i + 1 < sub.length && sub[i + 1] === '+') {
          out.push(`${ch}+`);
          i++;
        } else {
          out.push(ch);
        }
      }
    }
  }
  return out;
}

function parseKl7Pos36(tok, field, errors) {
  const s = String(tok).trim().toUpperCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isInteger(n) && n >= 1 && n <= 36) return n;
    errors.push(makeIssue('OUT_OF_RANGE', field, `${field} value "${tok}" must be in 1..36`));
    return 1;
  }
  const idx = KL7_ALPHA_RING.indexOf(s);
  if (idx >= 0) return idx + 1;
  errors.push(makeIssue('INVALID_RING_LABEL', field, `${field} label "${tok}" must be 1..36 or A..Z+`));
  return 1;
}

function validateKl7CustomEntry(entry, idx, seenKeys, errors) {
  if (!isPlainRecord(entry) || hasReservedKey(entry)) {
    errors.push(makeIssue('INVALID_CUSTOM_WIRING', `customWirings[${idx}]`, 'Custom wiring entry must be a plain object'));
    return;
  }
  const key = typeof entry.key === 'string' ? entry.key.trim().toUpperCase() : '';
  const value = typeof entry.value === 'string' ? entry.value.trim().toUpperCase() : '';
  if (!key) {
    errors.push(makeIssue('INVALID_CUSTOM_WIRING', `customWirings[${idx}].key`, 'Custom wiring key cannot be empty'));
    return;
  }
  const canonicalKey = /^0?(1[01]|[1-9])$/.test(key) ? String(Number(key)).padStart(2, '0') : key;
  if (seenKeys.has(canonicalKey)) {
    errors.push(makeIssue('DUPLICATE_CUSTOM_WIRING', `customWirings[${idx}].key`, `Duplicate custom wiring key "${canonicalKey}"`));
    return;
  }
  seenKeys.add(canonicalKey);

  if (/^[A-M]$/.test(key)) {
    if (/[\s,;]+/.test(value)) {
      const toks = value.split(/[\s,;]+/).filter(Boolean);
      const nums = toks.map(Number);
      if (
        toks.length !== 36 ||
        toks.some((t) => !/^\d+$/.test(t)) ||
        nums.some((n) => !Number.isInteger(n) || n < 1 || n > 36) ||
        new Set(nums).size !== 36
      ) {
        errors.push(makeIssue('INVALID_CUSTOM_ROTOR', `customWirings[${idx}].value`, `Custom rotor ${key} must be a 1..36 permutation`));
      }
    } else {
      const check = validateAlphabetPermutation(value, { alphabet: KL7_DEF_ALPHABET, field: `customWirings[${idx}].value` });
      if (!check.valid) errors.push(...check.errors);
    }
  } else if (/^0?(1[01]|[1-9])$/.test(key)) {
    if (!/^[01]{36}$/.test(value)) {
      errors.push(makeIssue('INVALID_CUSTOM_NOTCH_RING', `customWirings[${idx}].value`, `Custom notch ring ${key} must be a 36-bit 0/1 string`));
    }
  } else if (key === 'P') {
    const check = validateAlphabetPermutation(value, { alphabet: KL7_DEF_ALPHABET, field: `customWirings[${idx}].value` });
    if (!check.valid) errors.push(...check.errors);
  } else {
    errors.push(makeIssue('INVALID_CUSTOM_WIRING_KEY', `customWirings[${idx}].key`, `Unsupported custom wiring key "${key}" (expected A..M, 01..11, or P)`));
  }
}

// ============================================================================
// Primitive 2 Helpers (Lorenz / Colossus / M-209 / CX-52 / SG-41)
// ============================================================================

function parseLorenzStarts(raw, errors) {
  if (typeof raw !== 'string') {
    errors.push(makeIssue('INVALID_STARTS', 'starts', 'starts must be a string of 12 wheel positions'));
    return LORENZ_WHEEL_SPECS.map(() => 1);
  }
  const parts = raw.trim().split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 12) {
    errors.push(makeIssue('INVALID_START_COUNT', 'starts', `starts requires 12 integers, got ${parts.length}`));
    return LORENZ_WHEEL_SPECS.map(() => 1);
  }
  return parts.map((part, idx) => {
    const spec = LORENZ_WHEEL_SPECS[idx];
    const n = parseIntStrict(part, `starts[${idx}] (${spec.key})`, 1, spec.size, errors);
    return n ?? 1;
  });
}

function validateLorenzStartsArray(starts, errors) {
  if (!Array.isArray(starts) || starts.length !== 12) {
    errors.push(makeIssue('INVALID_START_COUNT', 'starts', 'starts must be an array of 12 wheel start positions'));
    return;
  }
  for (let i = 0; i < 12; i++) {
    const spec = LORENZ_WHEEL_SPECS[i];
    validateIntInRange(starts[i], `starts[${i}] (${spec.key})`, 1, spec.size, errors);
  }
}

function parseColossusCondition(raw, field, errors) {
  if (typeof raw !== 'string') {
    errors.push(makeIssue('INVALID_CONDITION', field, `${field} must be a string`));
    return null;
  }
  const s = raw.trim();
  if (s === '') return null;
  const parts = s.split('|').map((p) => p.trim());
  if (parts.length !== 3) {
    errors.push(makeIssue('INVALID_CONDITION_FORMAT', field, `${field} must have format "5switches|negate|counter"`));
    return null;
  }
  const pat = parts[0];
  if (pat.length !== 5) {
    errors.push(makeIssue('INVALID_SWITCH_LENGTH', field, `${field} switches must have exactly 5 positions`));
    return null;
  }
  const switches = [];
  for (const ch of pat) {
    if (ch === '.' || ch === '0') switches.push('.');
    else if (ch === 'x' || ch === 'X' || ch === '1') switches.push('x');
    else if (ch === '-' || ch === '?' || ch === '_') switches.push('-');
    else {
      errors.push(makeIssue('INVALID_SWITCH_CHAR', field, `${field} contains invalid switch "${ch}"`));
      return null;
    }
  }
  const negRaw = parts[1].toLowerCase();
  let negate = false;
  if (['1', 'true', 'x', 'yes', 'on'].includes(negRaw)) negate = true;
  else if (['', '0', 'false', '.', 'no', 'off'].includes(negRaw)) negate = false;
  else errors.push(makeIssue('INVALID_BOOLEAN', `${field}.negate`, `${field} negate flag "${parts[1]}" is invalid`));

  const cntRaw = parts[2];
  let counter = '';
  if (cntRaw === '' || cntRaw === '0') {
    counter = '';
  } else if (/^[1-5]$/.test(cntRaw)) {
    counter = cntRaw;
  } else {
    errors.push(makeIssue('INVALID_COUNTER', `${field}.counter`, `${field} counter must be empty or 1..5, got "${cntRaw}"`));
  }
  return { switches, negate, counter };
}

function validateColossusConditionObj(cond, field, errors) {
  if (cond === null) return;
  if (!isPlainRecord(cond) || hasReservedKey(cond)) {
    errors.push(makeIssue('INVALID_CONDITION', field, `${field} must be null or a condition object`));
    return;
  }
  if (!Array.isArray(cond.switches) || cond.switches.length !== 5 || cond.switches.some((c) => !['.', 'x', '-'].includes(c))) {
    errors.push(makeIssue('INVALID_SWITCH_CHAR', `${field}.switches`, `${field}.switches must be 5 items in {., x, -}`));
  }
  if (typeof cond.negate !== 'boolean') {
    errors.push(makeIssue('INVALID_BOOLEAN', `${field}.negate`, `${field}.negate must be a boolean`));
  }
  if (typeof cond.counter !== 'string' || !['', '1', '2', '3', '4', '5'].includes(cond.counter)) {
    errors.push(makeIssue('INVALID_COUNTER', `${field}.counter`, `${field}.counter must be "" or "1".."5"`));
  }
}

function parseCx52BarSpec(token, field, errors) {
  const parts = token.split(/[-,+]/).filter(Boolean);
  if (parts.length === 0) {
    errors.push(makeIssue('INVALID_LUG_BAR', field, `${field} token "${token}" is empty`));
    return [];
  }
  const wheels = [];
  const seen = new Set();
  for (const p of parts) {
    if (!/^\d+$/.test(p)) {
      errors.push(makeIssue('INVALID_LUG_WHEEL', field, `${field} wheel "${p}" must be an integer in 0..6`));
      return [];
    }
    const v = Number(p);
    if (!Number.isInteger(v) || v < 0 || v > 6) {
      errors.push(makeIssue('OUT_OF_RANGE', field, `${field} wheel "${p}" must be in 0..6`));
      return [];
    }
    if (v >= 1) {
      if (seen.has(v)) {
        errors.push(makeIssue('DUPLICATE_LUG_WHEEL', field, `${field} bar "${token}" repeats wheel ${v}`));
        return [];
      }
      seen.add(v);
      wheels.push(v);
    }
  }
  return wheels;
}

// ============================================================================
// All 19 Machine Contracts
// ============================================================================

const enigmaContract = makeContract({
  opId: 'enigma',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['rotors', 'reflector', 'ring', 'position', 'plugboard'],
  defaults: {
    rotors: 'I II III',
    reflector: 'B',
    ring: 'AAA',
    position: 'AAA',
    plugboard: '',
  },
  spec: {
    machineType: 'Enigma I (3-Rotor)',
    rotorCount: 3,
    rotorPool: ENIGMA_ROTOR_POOL,
    turnovers: ENIGMA_TURNOVER,
    reflectors: ENIGMA_REFLECTORS,
    maxPlugPairs: 13,
    selfReciprocal: true,
  },
  parse(raw, errors) {
    if (typeof raw.rotors !== 'string') {
      errors.push(makeIssue('INVALID_ROTORS', 'rotors', 'rotors must be a string'));
    }
    const rotorParts = typeof raw.rotors === 'string'
      ? raw.rotors.trim().toUpperCase().split(/[\s,]+/).filter(Boolean)
      : [];
    if (rotorParts.length !== 3) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', `Enigma requires exactly 3 rotors, got ${rotorParts.length}`));
    }
    const rings = parseEnigma3Setting(raw.ring, 'ring', errors);
    const windows = parseEnigma3Setting(raw.position, 'position', errors);
    const reflector = typeof raw.reflector === 'string' ? raw.reflector.trim().toUpperCase() : '';
    const plug = validatePlugboardPairs(raw.plugboard, { field: 'plugboard', maxPairs: 13 });
    if (!plug.valid) errors.push(...plug.errors);

    const slotNames = ['left', 'middle', 'right'];
    return {
      rotors: slotNames.map((slot, i) => ({
        slot,
        rotor: rotorParts[i] || '',
        ring: rings[i] || 'A',
        window: windows[i] || 'A',
      })),
      reflector,
      plugboardPairs: plug.pairs,
    };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.rotors) || cfg.rotors.length !== 3) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', 'Enigma requires exactly 3 rotor slots'));
    } else {
      const seenRotors = new Set();
      const expectedSlots = ['left', 'middle', 'right'];
      for (let i = 0; i < 3; i++) {
        const r = cfg.rotors[i];
        const prefix = `rotors[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (r.slot !== undefined && r.slot !== expectedSlots[i]) {
          errors.push(makeIssue('INVALID_SLOT_NAME', `${prefix}.slot`, `Expected slot "${expectedSlots[i]}", got "${r.slot}"`));
        }
        if (!ENIGMA_ROTOR_POOL.includes(r.rotor)) {
          errors.push(makeIssue('UNKNOWN_ROTOR', `${prefix}.rotor`, `Unknown Enigma rotor "${r.rotor}" (allowed: ${ENIGMA_ROTOR_POOL.join(', ')})`));
        } else if (seenRotors.has(r.rotor)) {
          errors.push(makeIssue('DUPLICATE_ROTOR', `${prefix}.rotor`, `Duplicate Enigma rotor "${r.rotor}"`));
        } else {
          seenRotors.add(r.rotor);
        }
        if (typeof r.ring !== 'string' || !/^[A-Z]$/.test(r.ring)) {
          errors.push(makeIssue('INVALID_RING', `${prefix}.ring`, `${prefix}.ring must be a single uppercase letter A-Z`));
        }
        if (typeof r.window !== 'string' || !/^[A-Z]$/.test(r.window)) {
          errors.push(makeIssue('INVALID_WINDOW', `${prefix}.window`, `${prefix}.window must be a single uppercase letter A-Z`));
        }
      }
    }
    if (!ENIGMA_REFLECTORS.includes(cfg.reflector)) {
      errors.push(makeIssue('UNKNOWN_REFLECTOR', 'reflector', `Unknown Enigma reflector "${cfg.reflector}" (allowed: B, C)`));
    }
    if (!Array.isArray(cfg.plugboardPairs)) {
      errors.push(makeIssue('INVALID_PLUGBOARD', 'plugboardPairs', 'plugboardPairs must be an array'));
    } else {
      const plug = validatePlugboardPairs(cfg.plugboardPairs, { field: 'plugboardPairs', maxPairs: 13 });
      if (!plug.valid) errors.push(...plug.errors);
    }
  },
  serialize(cfg) {
    return {
      rotors: cfg.rotors.map((r) => r.rotor).join(' '),
      reflector: cfg.reflector,
      ring: cfg.rotors.map((r) => r.ring).join(''),
      position: cfg.rotors.map((r) => r.window).join(''),
      plugboard: cfg.plugboardPairs.map((p) => p.trim().toUpperCase()).join(' '),
    };
  },
  describe(cfg) {
    const slots = cfg.rotors.map((r, index) => ({
      slot: ['left', 'middle', 'right'][index],
      index,
      rotor: r.rotor,
      ring: r.ring,
      ringIndex: AZ.indexOf(r.ring) + 1,
      window: r.window,
      windowIndex: AZ.indexOf(r.window) + 1,
      notches: ENIGMA_TURNOVER[r.rotor],
      active: true,
    }));
    const plug = validatePlugboardPairs(cfg.plugboardPairs, { field: 'plugboardPairs' });
    return buildRotorBankVisual({
      opId: 'enigma',
      machineType: 'Enigma I (3-Rotor)',
      banks: [{ id: 'main', label: 'Rotor Bank (Left -> Right)', contactCount: 26, slots }],
      reflector: { kind: 'named', value: cfg.reflector, label: `UKW-${cfg.reflector}` },
      plugboard: {
        kind: 'pairs',
        activeCount: cfg.plugboardPairs.length,
        maxPairs: 13,
        pairs: [...cfg.plugboardPairs],
        mapping: plug.map,
        isIdentity: cfg.plugboardPairs.length === 0,
      },
      options: { selfReciprocal: true },
      summary: `${slots.map((s) => s.rotor).join('-')} | Ring ${slots.map((s) => s.ring).join('')} | Win ${slots.map((s) => s.window).join('')} | UKW-${cfg.reflector} | ${cfg.plugboardPairs.length} plugs`,
    });
  },
});

const enigmaCCContract = makeContract({
  opId: 'enigmaCC',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: [
    'model', 'fourthRotor', 'fourthRing', 'fourthPos',
    'leftRotor', 'leftRing', 'leftPos',
    'middleRotor', 'middleRing', 'middlePos',
    'rightRotor', 'rightRing', 'rightPos',
    'reflector', 'plugboard', 'strictOutput',
  ],
  defaults: {
    model: '3-rotor',
    fourthRotor: 'Beta',
    fourthRing: 'A',
    fourthPos: 'A',
    leftRotor: 'I',
    leftRing: 'A',
    leftPos: 'A',
    middleRotor: 'II',
    middleRing: 'A',
    middlePos: 'A',
    rightRotor: 'III',
    rightRing: 'A',
    rightPos: 'A',
    reflector: 'B',
    plugboard: '',
    strictOutput: true,
  },
  spec: {
    machineType: 'Enigma M3 / M4 (3/4-Rotor)',
    models: Object.freeze(['3-rotor', '4-rotor']),
    rotorPool: ENIGMACC_ROTOR_POOL,
    reflectors: ENIGMACC_REFLECTORS,
    maxPlugPairs: 13,
    selfReciprocal: true,
  },
  parse(raw, errors) {
    const model = typeof raw.model === 'string' ? raw.model.trim() : '';
    const slotDefs = [
      { slot: 'fourth', rk: 'fourthRotor', gk: 'fourthRing', pk: 'fourthPos', active: model === '4-rotor' },
      { slot: 'left', rk: 'leftRotor', gk: 'leftRing', pk: 'leftPos', active: true },
      { slot: 'middle', rk: 'middleRotor', gk: 'middleRing', pk: 'middlePos', active: true },
      { slot: 'right', rk: 'rightRotor', gk: 'rightRing', pk: 'rightPos', active: true },
    ];
    const rotors = slotDefs.map((d) => {
      const parsedRotor = validateEnigmaCCRotorSpec(raw[d.rk], d.rk, errors);
      return {
        slot: d.slot,
        rotor: parsedRotor ? parsedRotor.canonical : String(raw[d.rk] ?? ''),
        ring: parseSingleLetter(raw[d.gk], d.gk, errors),
        window: parseSingleLetter(raw[d.pk], d.pk, errors),
        active: d.active,
      };
    });

    let reflector = '';
    if (typeof raw.reflector === 'string') {
      const trimmedRef = raw.reflector.trim();
      const named = ENIGMACC_REFLECTOR_LOOKUP[trimmedRef.toUpperCase()];
      if (named) {
        reflector = named;
      } else {
        const refPairs = validatePlugboardPairs(trimmedRef, { field: 'reflector', requireComplete: true });
        if (!refPairs.valid) errors.push(...refPairs.errors);
        reflector = refPairs.pairs.join(' ');
      }
    } else {
      errors.push(makeIssue('UNKNOWN_REFLECTOR', 'reflector', 'reflector must be a named reflector or 13 pairs'));
    }

    const plug = validatePlugboardPairs(raw.plugboard, { field: 'plugboard', maxPairs: 13 });
    if (!plug.valid) errors.push(...plug.errors);
    const strictOutput = parseBoolStrict(raw.strictOutput, 'strictOutput', errors);

    return {
      model,
      rotors,
      reflector,
      plugboardPairs: plug.pairs,
      strictOutput,
    };
  },
  validate(cfg, errors) {
    if (cfg.model !== '3-rotor' && cfg.model !== '4-rotor') {
      errors.push(makeIssue('INVALID_MODEL', 'model', `model must be "3-rotor" or "4-rotor", got "${cfg.model}"`));
    }
    if (!Array.isArray(cfg.rotors) || cfg.rotors.length !== 4) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', 'enigmaCC requires 4 rotor slot descriptors (fourth, left, middle, right)'));
    } else {
      const expectedSlots = ['fourth', 'left', 'middle', 'right'];
      const seenActiveNamed = new Set();
      for (let i = 0; i < 4; i++) {
        const r = cfg.rotors[i];
        const prefix = `rotors[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (r.slot !== undefined && r.slot !== expectedSlots[i]) {
          errors.push(makeIssue('INVALID_SLOT_NAME', `${prefix}.slot`, `Expected slot "${expectedSlots[i]}", got "${r.slot}"`));
        }
        const info = validateEnigmaCCRotorSpec(r.rotor, `${prefix}.rotor`, errors, true);
        const isActive = i === 0 ? cfg.model === '4-rotor' : true;
        if (r.active !== undefined && typeof r.active !== 'boolean') {
          errors.push(makeIssue('INVALID_BOOLEAN', `${prefix}.active`, `${prefix}.active must be a boolean`));
        } else if (r.active !== undefined && r.active !== isActive) {
          errors.push(makeIssue('SLOT_MODEL_MISMATCH', `${prefix}.active`, `${prefix}.active must be ${isActive} for model "${cfg.model}"`));
        }
        if (info && info.kind === 'named' && isActive) {
          if (seenActiveNamed.has(info.canonical)) {
            errors.push(makeIssue('DUPLICATE_ROTOR', `${prefix}.rotor`, `Duplicate active rotor "${info.canonical}"`));
          }
          seenActiveNamed.add(info.canonical);
        }
        if (typeof r.ring !== 'string' || !/^[A-Z]$/.test(r.ring)) {
          errors.push(makeIssue('INVALID_RING', `${prefix}.ring`, `${prefix}.ring must be a single uppercase letter A-Z`));
        }
        if (typeof r.window !== 'string' || !/^[A-Z]$/.test(r.window)) {
          errors.push(makeIssue('INVALID_WINDOW', `${prefix}.window`, `${prefix}.window must be a single uppercase letter A-Z`));
        }
      }
    }

    if (typeof cfg.reflector !== 'string' || !cfg.reflector.trim()) {
      errors.push(makeIssue('UNKNOWN_REFLECTOR', 'reflector', 'reflector is required'));
    } else if (!ENIGMACC_REFLECTORS.includes(cfg.reflector)) {
      const refCheck = validatePlugboardPairs(cfg.reflector, { field: 'reflector', requireComplete: true });
      if (!refCheck.valid) errors.push(...refCheck.errors);
    }

    if (!Array.isArray(cfg.plugboardPairs)) {
      errors.push(makeIssue('INVALID_PLUGBOARD', 'plugboardPairs', 'plugboardPairs must be an array'));
    } else {
      const plug = validatePlugboardPairs(cfg.plugboardPairs, { field: 'plugboardPairs', maxPairs: 13 });
      if (!plug.valid) errors.push(...plug.errors);
    }

    if (typeof cfg.strictOutput !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'strictOutput', 'strictOutput must be a boolean'));
    }
  },
  serialize(cfg) {
    const [fourth, left, middle, right] = cfg.rotors;
    return {
      model: cfg.model,
      fourthRotor: fourth.rotor,
      fourthRing: fourth.ring,
      fourthPos: fourth.window,
      leftRotor: left.rotor,
      leftRing: left.ring,
      leftPos: left.window,
      middleRotor: middle.rotor,
      middleRing: middle.ring,
      middlePos: middle.window,
      rightRotor: right.rotor,
      rightRing: right.ring,
      rightPos: right.window,
      reflector: ENIGMACC_REFLECTORS.includes(cfg.reflector)
        ? cfg.reflector
        : validatePlugboardPairs(cfg.reflector, { field: 'reflector', requireComplete: true }).pairs.join(' '),
      plugboard: cfg.plugboardPairs.map((p) => p.trim().toUpperCase()).join(' '),
      strictOutput: cfg.strictOutput,
    };
  },
  describe(cfg) {
    const slots = cfg.rotors.map((r, index) => {
      const active = index === 0 ? cfg.model === '4-rotor' : true;
      const named = ENIGMACC_ROTOR_LOOKUP[r.rotor.toUpperCase()];
      const notches = named ? ENIGMACC_NOTCHES[named] : (r.rotor.split('<')[1] || '');
      return {
        slot: ['fourth', 'left', 'middle', 'right'][index],
        index,
        rotor: r.rotor,
        ring: r.ring,
        ringIndex: AZ.indexOf(r.ring) + 1,
        window: r.window,
        windowIndex: AZ.indexOf(r.window) + 1,
        notches,
        active,
        stepping: index > 0,
      };
    });
    const activeSlots = slots.filter((s) => s.active);
    const plug = validatePlugboardPairs(cfg.plugboardPairs, { field: 'plugboardPairs' });
    const isNamedRef = ENIGMACC_REFLECTORS.includes(cfg.reflector);
    return buildRotorBankVisual({
      opId: 'enigmaCC',
      machineType: `Enigma ${cfg.model === '4-rotor' ? 'M4 (4-Rotor)' : 'M3 (3-Rotor)'}`,
      banks: [{ id: 'main', label: 'Rotor Bank (Left -> Right)', contactCount: 26, slots }],
      reflector: isNamedRef
        ? { kind: 'named', value: cfg.reflector, label: `UKW-${cfg.reflector}` }
        : { kind: 'pairs', value: cfg.reflector, pairs: cfg.reflector.split(/\s+/) },
      plugboard: {
        kind: 'pairs',
        activeCount: cfg.plugboardPairs.length,
        maxPairs: 13,
        pairs: [...cfg.plugboardPairs],
        mapping: plug.map,
        isIdentity: cfg.plugboardPairs.length === 0,
      },
      options: { model: cfg.model, strictOutput: cfg.strictOutput, selfReciprocal: true },
      summary: `${cfg.model} | ${activeSlots.map((s) => s.rotor).join('-')} | Ring ${activeSlots.map((s) => s.ring).join('')} | Win ${activeSlots.map((s) => s.window).join('')} | Ref ${cfg.reflector} | ${cfg.plugboardPairs.length} plugs`,
    });
  },
});

const typexContract = makeContract({
  opId: 'typex',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['rotors', 'reflector', 'plugboard', 'keyboard', 'strict'],
  defaults: {
    rotors: TYPEX_DEFAULT_ROTORS,
    reflector: TYPEX_DEFAULT_REFLECTOR,
    plugboard: TYPEX_DEFAULT_PLUGBOARD,
    keyboard: 'None',
    strict: true,
  },
  spec: {
    machineType: 'Typex Mark 22 (5-Rotor)',
    rotorCount: 5,
    steppingRotors: 3,
    fixedStators: 2,
    keyboards: TYPEX_KEYBOARDS,
    selfReciprocal: true,
  },
  parse(raw, errors) {
    if (typeof raw.rotors !== 'string') {
      errors.push(makeIssue('INVALID_ROTORS', 'rotors', 'rotors must be a 5-line string'));
    }
    const lines = typeof raw.rotors === 'string'
      ? raw.rotors.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      : [];
    if (lines.length !== 5) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', `Typex requires 5 rotor lines, got ${lines.length}`));
    }
    const roles = ['stepping', 'stepping', 'stepping', 'fixed', 'fixed'];
    const slotNames = ['rotor1', 'rotor2', 'rotor3', 'stator1', 'stator2'];
    const rotors = lines.map((line, idx) => {
      const parts = line.split('|').map((s) => s.trim());
      if (parts.length !== 4) {
        errors.push(makeIssue('INVALID_ROTOR_LINE', `rotors[${idx}]`, `Typex rotor line ${idx + 1} must be wiring<notches|rev|ring|pos`));
        return { slot: slotNames[idx] || `rotor${idx + 1}`, role: roles[idx] || 'stepping', wiring: '', notches: '', reversed: false, ring: 'A', window: 'A' };
      }
      const [specPart, revRaw, ringRaw, posRaw] = parts;
      const specSplit = specPart.split('<');
      if (specSplit.length > 2) {
        errors.push(makeIssue('INVALID_ROTOR_LINE', `rotors[${idx}]`, `Typex rotor line ${idx + 1} has multiple "<" separators`));
      }
      const wiringCheck = validateAlphabetPermutation(specSplit[0] || '', { field: `rotors[${idx}].wiring` });
      if (!wiringCheck.valid) errors.push(...wiringCheck.errors);
      const notches = (specSplit[1] || '').trim().toUpperCase();
      if (!/^[A-Z]{0,26}$/.test(notches) || new Set(notches).size !== notches.length) {
        errors.push(makeIssue('INVALID_NOTCHES', `rotors[${idx}].notches`, `Typex rotor ${idx + 1} notches must be unique A-Z letters`));
      }
      const reversed = parseBoolToken(revRaw, `rotors[${idx}].reversed`, errors);
      const ring = parseSingleLetter(ringRaw, `rotors[${idx}].ring`, errors);
      const window = parseSingleLetter(posRaw, `rotors[${idx}].window`, errors);
      return {
        slot: slotNames[idx] || `rotor${idx + 1}`,
        role: roles[idx] || 'stepping',
        wiring: wiringCheck.value,
        notches,
        reversed,
        ring,
        window,
      };
    });

    const refCheck = validatePlugboardPairs(raw.reflector, { field: 'reflector', requireComplete: true });
    if (!refCheck.valid) errors.push(...refCheck.errors);

    let plugWiring = AZ;
    if (typeof raw.plugboard !== 'string') {
      errors.push(makeIssue('INVALID_PLUGBOARD', 'plugboard', 'Typex plugboard must be a 26-letter permutation or empty string'));
    } else if (raw.plugboard.trim() !== '') {
      const pCheck = validateAlphabetPermutation(raw.plugboard, { field: 'plugboard' });
      if (!pCheck.valid) errors.push(...pCheck.errors);
      plugWiring = pCheck.value;
    }

    const keyboard = typeof raw.keyboard === 'string' ? raw.keyboard.trim() : '';
    const strict = parseBoolStrict(raw.strict, 'strict', errors);

    return {
      rotors,
      reflectorPairs: refCheck.pairs,
      plugboardWiring: plugWiring,
      keyboard,
      strict,
    };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.rotors) || cfg.rotors.length !== 5) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', 'Typex requires exactly 5 rotors'));
    } else {
      for (let i = 0; i < 5; i++) {
        const r = cfg.rotors[i];
        const prefix = `rotors[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        const wCheck = validateAlphabetPermutation(r.wiring, { field: `${prefix}.wiring` });
        if (!wCheck.valid) errors.push(...wCheck.errors);
        if (typeof r.notches !== 'string' || !/^[A-Z]{0,26}$/.test(r.notches) || new Set(r.notches).size !== r.notches.length) {
          errors.push(makeIssue('INVALID_NOTCHES', `${prefix}.notches`, `${prefix}.notches must be 0..26 unique A-Z letters`));
        }
        if (typeof r.reversed !== 'boolean') {
          errors.push(makeIssue('INVALID_BOOLEAN', `${prefix}.reversed`, `${prefix}.reversed must be a boolean`));
        }
        if (typeof r.ring !== 'string' || !/^[A-Z]$/.test(r.ring)) {
          errors.push(makeIssue('INVALID_RING', `${prefix}.ring`, `${prefix}.ring must be A-Z`));
        }
        if (typeof r.window !== 'string' || !/^[A-Z]$/.test(r.window)) {
          errors.push(makeIssue('INVALID_WINDOW', `${prefix}.window`, `${prefix}.window must be A-Z`));
        }
      }
    }
    const refCheck = validatePlugboardPairs(cfg.reflectorPairs, { field: 'reflectorPairs', requireComplete: true });
    if (!refCheck.valid) errors.push(...refCheck.errors);
    const plugCheck = validateAlphabetPermutation(cfg.plugboardWiring, { field: 'plugboardWiring' });
    if (!plugCheck.valid) errors.push(...plugCheck.errors);
    if (!TYPEX_KEYBOARDS.includes(cfg.keyboard)) {
      errors.push(makeIssue('INVALID_KEYBOARD', 'keyboard', `keyboard must be one of ${TYPEX_KEYBOARDS.join(', ')}`));
    }
    if (typeof cfg.strict !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'strict', 'strict must be a boolean'));
    }
  },
  serialize(cfg) {
    return {
      rotors: cfg.rotors
        .map((r) => `${r.wiring.trim().toUpperCase()}<${r.notches.trim().toUpperCase()}|${r.reversed ? 1 : 0}|${r.ring}|${r.window}`)
        .join('\n'),
      reflector: cfg.reflectorPairs.map((p) => p.trim().toUpperCase()).join(' '),
      plugboard: cfg.plugboardWiring.trim().toUpperCase(),
      keyboard: cfg.keyboard,
      strict: cfg.strict,
    };
  },
  describe(cfg) {
    const slotNames = ['rotor1', 'rotor2', 'rotor3', 'stator1', 'stator2'];
    const slots = cfg.rotors.map((r, index) => ({
      slot: slotNames[index],
      index,
      role: index < 3 ? 'stepping' : 'fixed',
      wiring: r.wiring,
      notches: r.notches,
      notchCount: r.notches.length,
      reversed: r.reversed,
      ring: r.ring,
      window: r.window,
      active: true,
    }));
    const refCheck = validatePlugboardPairs(cfg.reflectorPairs, { field: 'reflectorPairs', requireComplete: true });
    return buildRotorBankVisual({
      opId: 'typex',
      machineType: 'Typex Mark 22 (5-Rotor)',
      banks: [{ id: 'main', label: '3 Stepping Rotors + 2 Fixed Stators', contactCount: 26, slots }],
      reflector: {
        kind: 'pairs',
        value: cfg.reflectorPairs.join(' '),
        pairs: [...cfg.reflectorPairs],
        mapping: refCheck.map,
      },
      plugboard: {
        kind: 'wiring',
        wiring: cfg.plugboardWiring,
        activeCount: [...cfg.plugboardWiring].filter((ch, i) => ch !== AZ[i]).length,
        isIdentity: cfg.plugboardWiring === AZ,
      },
      options: { keyboard: cfg.keyboard, strict: cfg.strict, selfReciprocal: true },
      summary: `5 Rotors (3 stepping + 2 fixed) | Win ${slots.map((s) => s.window).join('')} | Ref 13 pairs | Kbd ${cfg.keyboard}`,
    });
  },
});

const sigabaContract = makeContract({
  opId: 'sigaba',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['cipherRotors', 'controlRotors', 'indexRotors'],
  defaults: {
    cipherRotors: SIGABA_DEFAULT_CIPHER,
    controlRotors: SIGABA_DEFAULT_CONTROL,
    indexRotors: SIGABA_DEFAULT_INDEX,
  },
  spec: {
    machineType: 'SIGABA / ECM Mark II (15-Rotor)',
    cipherBankCount: 5,
    controlBankCount: 5,
    indexBankCount: 5,
    selfReciprocal: false,
  },
  parse(raw, errors) {
    const parseCRBank = (text, field) => {
      if (typeof text !== 'string') {
        errors.push(makeIssue('INVALID_ROTOR_BANK', field, `${field} must be a 5-line string`));
        return [];
      }
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length !== 5) {
        errors.push(makeIssue('INVALID_ROTOR_COUNT', field, `${field} requires 5 lines, got ${lines.length}`));
      }
      return lines.map((line, idx) => {
        const parts = line.split('|').map((s) => s.trim());
        if (parts.length !== 3) {
          errors.push(makeIssue('INVALID_ROTOR_LINE', `${field}[${idx}]`, `${field}[${idx}] must have format wiring|rev|pos`));
          return { wiring: '', reversed: false, window: 'A' };
        }
        const perm = validateAlphabetPermutation(parts[0], { field: `${field}[${idx}].wiring` });
        if (!perm.valid) errors.push(...perm.errors);
        const reversed = parseBoolToken(parts[1], `${field}[${idx}].reversed`, errors);
        const window = parseSingleLetter(parts[2], `${field}[${idx}].window`, errors);
        return { wiring: perm.value, reversed, window };
      });
    };

    const parseIndexBank = (text, field) => {
      if (typeof text !== 'string') {
        errors.push(makeIssue('INVALID_ROTOR_BANK', field, `${field} must be a 5-line string`));
        return [];
      }
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length !== 5) {
        errors.push(makeIssue('INVALID_ROTOR_COUNT', field, `${field} requires 5 lines, got ${lines.length}`));
      }
      return lines.map((line, idx) => {
        const parts = line.split('|').map((s) => s.trim());
        if (parts.length !== 2) {
          errors.push(makeIssue('INVALID_ROTOR_LINE', `${field}[${idx}]`, `${field}[${idx}] must have format digits|pos`));
          return { wiring: '', window: 0 };
        }
        const perm = validateAlphabetPermutation(parts[0], { alphabet: DIGITS10, field: `${field}[${idx}].wiring` });
        if (!perm.valid) errors.push(...perm.errors);
        const window = parseIntStrict(parts[1], `${field}[${idx}].window`, 0, 9, errors);
        return { wiring: perm.value, window: window ?? 0 };
      });
    };

    return {
      cipherRotors: parseCRBank(raw.cipherRotors, 'cipherRotors'),
      controlRotors: parseCRBank(raw.controlRotors, 'controlRotors'),
      indexRotors: parseIndexBank(raw.indexRotors, 'indexRotors'),
    };
  },
  validate(cfg, errors) {
    for (const field of ['cipherRotors', 'controlRotors']) {
      const bank = cfg[field];
      if (!Array.isArray(bank) || bank.length !== 5) {
        errors.push(makeIssue('INVALID_ROTOR_COUNT', field, `${field} must contain exactly 5 rotors`));
        continue;
      }
      for (let i = 0; i < 5; i++) {
        const r = bank[i];
        const prefix = `${field}[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        const perm = validateAlphabetPermutation(r.wiring, { field: `${prefix}.wiring` });
        if (!perm.valid) errors.push(...perm.errors);
        if (typeof r.reversed !== 'boolean') {
          errors.push(makeIssue('INVALID_BOOLEAN', `${prefix}.reversed`, `${prefix}.reversed must be a boolean`));
        }
        if (typeof r.window !== 'string' || !/^[A-Z]$/.test(r.window)) {
          errors.push(makeIssue('INVALID_WINDOW', `${prefix}.window`, `${prefix}.window must be a single letter A-Z`));
        }
      }
    }
    if (!Array.isArray(cfg.indexRotors) || cfg.indexRotors.length !== 5) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'indexRotors', 'indexRotors must contain exactly 5 rotors'));
    } else {
      for (let i = 0; i < 5; i++) {
        const r = cfg.indexRotors[i];
        const prefix = `indexRotors[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        const perm = validateAlphabetPermutation(r.wiring, { alphabet: DIGITS10, field: `${prefix}.wiring` });
        if (!perm.valid) errors.push(...perm.errors);
        validateIntInRange(r.window, `${prefix}.window`, 0, 9, errors);
      }
    }
  },
  serialize(cfg) {
    return {
      cipherRotors: cfg.cipherRotors.map((r) => `${r.wiring}|${r.reversed ? 1 : 0}|${r.window}`).join('\n'),
      controlRotors: cfg.controlRotors.map((r) => `${r.wiring}|${r.reversed ? 1 : 0}|${r.window}`).join('\n'),
      indexRotors: cfg.indexRotors.map((r) => `${r.wiring}|${r.window}`).join('\n'),
    };
  },
  describe(cfg) {
    const cipherSlots = cfg.cipherRotors.map((r, i) => ({
      slot: `C${i + 1}`, index: i, wiring: r.wiring, reversed: r.reversed, window: r.window, active: true,
    }));
    const controlSlots = cfg.controlRotors.map((r, i) => ({
      slot: `K${i + 1}`, index: i, wiring: r.wiring, reversed: r.reversed, window: r.window, active: true,
    }));
    const indexSlots = cfg.indexRotors.map((r, i) => ({
      slot: `I${i + 1}`, index: i, wiring: r.wiring, window: r.window, active: true,
    }));
    return buildRotorBankVisual({
      opId: 'sigaba',
      machineType: 'SIGABA / ECM Mark II (15-Rotor)',
      banks: [
        { id: 'cipher', label: 'Cipher Rotor Bank (5 × 26)', contactCount: 26, slots: cipherSlots },
        { id: 'control', label: 'Control Rotor Bank (5 × 26)', contactCount: 26, slots: controlSlots },
        { id: 'index', label: 'Index Rotor Bank (5 × 10)', contactCount: 10, slots: indexSlots },
      ],
      reflector: null,
      plugboard: null,
      options: { selfReciprocal: false, nonReflecting: true },
      summary: `Cipher ${cipherSlots.map((s) => s.window).join('')} | Control ${controlSlots.map((s) => s.window).join('')} | Index ${indexSlots.map((s) => s.window).join('')}`,
    });
  },
});

const fialkaContract = makeContract({
  opId: 'fialka',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['series', 'charset', 'rotorOrder', 'startPos', 'ringSettings', 'coreSettings', 'card', 'strict'],
  defaults: {
    series: '3K',
    charset: 'auto',
    rotorOrder: '1 2 3 4 5 6 7 8 9 10',
    startPos: FIALKA_DEFAULT_POS,
    ringSettings: FIALKA_DEFAULT_POS,
    coreSettings: '',
    card: '',
    strict: false,
  },
  spec: {
    machineType: 'Fialka M-125 (10-Rotor, 30-Contact)',
    rotorCount: 10,
    contactCount: 30,
    seriesOptions: FIALKA_SERIES_OPTIONS,
    charsetOptions: FIALKA_CHARSET_OPTIONS,
    cyrillicAlphabet: FIALKA_CYRILLIC,
    latinAlphabet: FIALKA_LATIN,
    selfReciprocal: false,
  },
  parse(raw, errors) {
    const series = typeof raw.series === 'string' ? raw.series.trim().toUpperCase() : '';
    const charset = typeof raw.charset === 'string' ? raw.charset.trim().toLowerCase() : '';

    const rotorOrder = [];
    if (typeof raw.rotorOrder !== 'string' || !raw.rotorOrder.trim()) {
      errors.push(makeIssue('INVALID_ROTOR_ORDER', 'rotorOrder', 'rotorOrder must specify 10 distinct rotors (1..10)'));
    } else {
      const s = raw.rotorOrder.trim().toUpperCase();
      const tokens = /[\s,;]+/.test(s) ? s.split(/[\s,;]+/).filter(Boolean) : [...s];
      if (tokens.length !== 10) {
        errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotorOrder', `Fialka requires 10 rotors, got ${tokens.length}`));
      }
      for (const tok of tokens) {
        let num = -1;
        if (/^\d+$/.test(tok)) {
          const n = Number(tok);
          if (n >= 1 && n <= 10) num = n;
        } else if (tok.length === 1) {
          const ci = FIALKA_CYRILLIC.slice(0, 10).indexOf(tok);
          if (ci >= 0) num = ci + 1;
          else {
            const li = 'ABCDEFGHIJ'.indexOf(tok);
            if (li >= 0) num = li + 1;
          }
        }
        if (num < 1) {
          errors.push(makeIssue('UNKNOWN_ROTOR', 'rotorOrder', `Invalid Fialka rotor token "${tok}" (expected 1..10, А..К, or A..J)`));
        } else {
          rotorOrder.push(num);
        }
      }
    }

    const startPositions = parseFialka10Positions(raw.startPos, 'startPos', errors);
    const ringPositions = parseFialka10Positions(raw.ringSettings, 'ringSettings', errors);

    const coreSettings = [];
    if (typeof raw.coreSettings !== 'string') {
      errors.push(makeIssue('INVALID_CORE_SETTINGS', 'coreSettings', 'coreSettings must be a string'));
    } else if (raw.coreSettings.trim() !== '') {
      const toks = raw.coreSettings.trim().split(/[\s,;]+/).filter(Boolean);
      if (toks.length !== 10) {
        errors.push(makeIssue('INVALID_CORE_COUNT', 'coreSettings', `coreSettings must be empty or 10 entries, got ${toks.length}`));
      } else {
        for (let i = 0; i < 10; i++) {
          const parts = toks[i].split(':');
          if (parts.length !== 3) {
            errors.push(makeIssue('INVALID_CORE_FORMAT', `coreSettings[${i}]`, `Expected core:side:offset, got "${toks[i]}"`));
            continue;
          }
          const core = parseIntStrict(parts[0], `coreSettings[${i}].core`, 1, 10, errors);
          const side = parseIntStrict(parts[1], `coreSettings[${i}].side`, 1, 2, errors);
          const offset = parseFialkaPosToken(parts[2], `coreSettings[${i}].offset`, errors);
          coreSettings.push({ core: core ?? 1, side: side ?? 1, offset });
        }
      }
    }

    let card = null;
    if (typeof raw.card !== 'string') {
      errors.push(makeIssue('INVALID_CARD', 'card', 'card must be a string'));
    } else if (raw.card.trim() !== '') {
      const cs = raw.card.trim().toUpperCase();
      const toks = /[\s,;]+/.test(cs) ? cs.split(/[\s,;]+/).filter(Boolean) : [...cs];
      if (toks.length !== 30) {
        errors.push(makeIssue('INVALID_CARD_LENGTH', 'card', `Fialka punch card requires 30 contacts, got ${toks.length}`));
      } else {
        card = toks.map((t, idx) => parseFialkaPosToken(t, `card[${idx}]`, errors));
      }
    }

    const strict = parseBoolStrict(raw.strict, 'strict', errors);

    return {
      series,
      charset,
      rotors: Array.from({ length: 10 }, (_, i) => ({
        slot: i + 1,
        rotor: rotorOrder[i] ?? 0,
        window: startPositions[i] ?? 1,
        ring: ringPositions[i] ?? 1,
      })),
      coreSettings,
      card,
      strict,
    };
  },
  validate(cfg, errors) {
    if (!FIALKA_SERIES_OPTIONS.includes(cfg.series)) {
      errors.push(makeIssue('INVALID_SERIES', 'series', `Unknown Fialka series "${cfg.series}"`));
    }
    if (!FIALKA_CHARSET_OPTIONS.includes(cfg.charset)) {
      errors.push(makeIssue('INVALID_CHARSET', 'charset', `Unknown Fialka charset "${cfg.charset}"`));
    }
    if (!Array.isArray(cfg.rotors) || cfg.rotors.length !== 10) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', 'Fialka requires exactly 10 rotor slots'));
    } else {
      const seen = new Set();
      for (let i = 0; i < 10; i++) {
        const r = cfg.rotors[i];
        const prefix = `rotors[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (validateIntInRange(r.rotor, `${prefix}.rotor`, 1, 10, errors)) {
          if (seen.has(r.rotor)) {
            errors.push(makeIssue('DUPLICATE_ROTOR', `${prefix}.rotor`, `Duplicate Fialka rotor ${r.rotor}`));
          }
          seen.add(r.rotor);
        }
        validateIntInRange(r.window, `${prefix}.window`, 1, 30, errors);
        validateIntInRange(r.ring, `${prefix}.ring`, 1, 30, errors);
      }
    }
    if (!Array.isArray(cfg.coreSettings)) {
      errors.push(makeIssue('INVALID_CORE_SETTINGS', 'coreSettings', 'coreSettings must be an array'));
    } else if (cfg.coreSettings.length !== 0 && cfg.coreSettings.length !== 10) {
      errors.push(makeIssue('INVALID_CORE_COUNT', 'coreSettings', `coreSettings must be empty or have 10 items, got ${cfg.coreSettings.length}`));
    } else if (cfg.coreSettings.length === 10) {
      const seenCores = new Set();
      for (let i = 0; i < 10; i++) {
        const c = cfg.coreSettings[i];
        const prefix = `coreSettings[${i}]`;
        if (!isPlainRecord(c) || hasReservedKey(c)) {
          errors.push(makeIssue('INVALID_CORE_FORMAT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (validateIntInRange(c.core, `${prefix}.core`, 1, 10, errors)) {
          if (seenCores.has(c.core)) {
            errors.push(makeIssue('DUPLICATE_CORE', `${prefix}.core`, `Duplicate Fialka core ${c.core}`));
          }
          seenCores.add(c.core);
        }
        validateIntInRange(c.side, `${prefix}.side`, 1, 2, errors);
        validateIntInRange(c.offset, `${prefix}.offset`, 1, 30, errors);
      }
    }
    if (cfg.card !== null) {
      if (!Array.isArray(cfg.card) || cfg.card.length !== 30) {
        errors.push(makeIssue('INVALID_CARD_LENGTH', 'card', 'card must be null or a 30-element permutation of 1..30'));
      } else {
        const seen = new Set();
        for (let i = 0; i < 30; i++) {
          if (validateIntInRange(cfg.card[i], `card[${i}]`, 1, 30, errors)) {
            if (seen.has(cfg.card[i])) {
              errors.push(makeIssue('DUPLICATE_CARD_CONTACT', `card[${i}]`, `Punch card contact ${cfg.card[i]} is duplicated`));
              break;
            }
            seen.add(cfg.card[i]);
          }
        }
      }
    }
    if (typeof cfg.strict !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'strict', 'strict must be a boolean'));
    }
  },
  serialize(cfg) {
    return {
      series: cfg.series,
      charset: cfg.charset,
      rotorOrder: cfg.rotors.map((r) => r.rotor).join(' '),
      startPos: cfg.rotors.map((r) => FIALKA_CYRILLIC[r.window - 1]).join(''),
      ringSettings: cfg.rotors.map((r) => FIALKA_CYRILLIC[r.ring - 1]).join(''),
      coreSettings: cfg.coreSettings.map((c) => `${c.core}:${c.side}:${c.offset}`).join(' '),
      card: cfg.card ? cfg.card.map((v) => FIALKA_CYRILLIC[v - 1]).join('') : '',
      strict: cfg.strict,
    };
  },
  describe(cfg) {
    const slots = cfg.rotors.map((r, index) => ({
      slot: `R${index + 1}`,
      index,
      rotor: r.rotor,
      stepDirection: index % 2 === 1 ? 'backward' : 'forward',
      alwaysSteps: index === 1 || index === 8,
      windowIndex: r.window,
      windowCyrillic: FIALKA_CYRILLIC[r.window - 1],
      windowLatin: FIALKA_LATIN[r.window - 1],
      ringIndex: r.ring,
      ringCyrillic: FIALKA_CYRILLIC[r.ring - 1],
      coreOverride: cfg.coreSettings[index] ? deepClone(cfg.coreSettings[index]) : null,
      active: true,
    }));
    return buildRotorBankVisual({
      opId: 'fialka',
      machineType: `Fialka M-125 (Series ${cfg.series})`,
      banks: [{ id: 'main', label: '10 Alternating-Step Rotors (30-Contact)', contactCount: 30, slots }],
      reflector: {
        kind: 'fixed',
        value: 'Magic Circuit',
        note: '13 pairs + self-encrypting contact 13 + 3-point cycle (16-18-24)',
      },
      plugboard: {
        kind: 'punch-card',
        activeCount: cfg.card ? cfg.card.filter((v, i) => v !== i + 1).length : 0,
        contacts: 30,
        isIdentity: cfg.card === null,
        wiring: cfg.card ? cfg.card.map((v) => FIALKA_CYRILLIC[v - 1]).join('') : FIALKA_CYRILLIC,
      },
      options: {
        series: cfg.series,
        charset: cfg.charset,
        strict: cfg.strict,
        hasCoreOverrides: cfg.coreSettings.length === 10,
        selfReciprocal: false,
      },
      summary: `Series ${cfg.series} | Order ${cfg.rotors.map((r) => r.rotor).join('-')} | Win ${cfg.rotors.map((r) => FIALKA_LATIN[r.window - 1]).join('')} | Card ${cfg.card ? 'Custom' : 'Test Triangle'}`,
    });
  },
});

const kl7Contract = makeContract({
  opId: 'kl7',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['rotors', 'alphaRings', 'notchRings', 'notchSets', 'startPos', 'keyboard', 'group5', 'customWirings'],
  defaults: {
    rotors: 'E H F L I A G B',
    alphaRings: '4 28 4 16 9 32 8 11',
    notchRings: '5 10 6 7 1 8 3',
    notchSets: 'C M+ E B E+ Y K',
    startPos: 'A A A A A A A',
    keyboard: 'raw',
    group5: false,
    customWirings: '',
  },
  spec: {
    machineType: 'TSEC/KL-7 (8-Rotor, 36-Contact Re-entry)',
    rotorCount: 8,
    stationarySlotIndex: 3,
    rotorPool: KL7_ROTOR_POOL,
    contactCount: 36,
    notchRingCount: 11,
    alphaRingLabels: KL7_ALPHA_RING,
    keyboards: KL7_KEYBOARDS,
    selfReciprocal: false,
  },
  parse(raw, errors) {
    const rotorNames = typeof raw.rotors === 'string'
      ? (/[\s,;]+/.test(raw.rotors.trim()) ? raw.rotors.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean) : [...raw.rotors.trim().toUpperCase()])
      : [];
    if (rotorNames.length !== 8) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', `KL-7 requires 8 rotors, got ${rotorNames.length}`));
    }

    const alphaToks = typeof raw.alphaRings === 'string' ? tokenizeKl7Labels(raw.alphaRings) : [];
    if (alphaToks.length !== 8) {
      errors.push(makeIssue('INVALID_RING_COUNT', 'alphaRings', `KL-7 alphaRings requires 8 positions, got ${alphaToks.length}`));
    }
    const alphaRings = alphaToks.map((t, i) => parseKl7Pos36(t, `alphaRings[${i}]`, errors));

    let notchToks = typeof raw.notchRings === 'string'
      ? raw.notchRings.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean)
      : [];
    if (notchToks.length === 8 && /^(-|0|W|N\/A)$/i.test(notchToks[3])) {
      notchToks = [...notchToks.slice(0, 3), ...notchToks.slice(4)];
    }
    if (notchToks.length !== 7) {
      errors.push(makeIssue('INVALID_NOTCH_COUNT', 'notchRings', `KL-7 notchRings requires 7 values (for moving slots), got ${notchToks.length}`));
    }
    const notchRings = notchToks.map((t, i) => parseIntStrict(t, `notchRings[${i}]`, 1, 11, errors) ?? 1);

    let nsToks = typeof raw.notchSets === 'string' ? tokenizeKl7Labels(raw.notchSets) : [];
    if (nsToks.length === 8 && nsToks[3] === '-') {
      nsToks = [...nsToks.slice(0, 3), ...nsToks.slice(4)];
    }
    if (nsToks.length !== 7) {
      errors.push(makeIssue('INVALID_NOTCH_SET_COUNT', 'notchSets', `KL-7 notchSets requires 7 labels, got ${nsToks.length}`));
    }
    const notchSets = nsToks.map((t, i) => KL7_ALPHA_RING[parseKl7Pos36(t, `notchSets[${i}]`, errors) - 1]);

    let stToks = typeof raw.startPos === 'string' ? tokenizeKl7Labels(raw.startPos) : [];
    if (stToks.length === 8 && stToks[3] === '-') {
      stToks = [...stToks.slice(0, 3), ...stToks.slice(4)];
    }
    if (stToks.length !== 7) {
      errors.push(makeIssue('INVALID_START_COUNT', 'startPos', `KL-7 startPos requires 7 labels, got ${stToks.length}`));
    }
    const startPos = stToks.map((t, i) => KL7_ALPHA_RING[parseKl7Pos36(t, `startPos[${i}]`, errors) - 1]);

    const keyboard = typeof raw.keyboard === 'string' ? raw.keyboard.trim().toLowerCase() : '';
    const group5 = parseBoolStrict(raw.group5, 'group5', errors);

    const customWirings = [];
    if (typeof raw.customWirings !== 'string') {
      errors.push(makeIssue('INVALID_CUSTOM_WIRING', 'customWirings', 'customWirings must be a string'));
    } else if (raw.customWirings.trim() !== '') {
      for (const rawLine of raw.customWirings.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) continue;
        const eq = line.indexOf('=');
        if (eq < 0) {
          errors.push(makeIssue('INVALID_CUSTOM_WIRING', 'customWirings', `Custom wiring line "${line}" is missing "="`));
          continue;
        }
        const key = line.slice(0, eq).trim().toUpperCase();
        const value = line.slice(eq + 1).trim().toUpperCase();
        const kind = key === 'P' ? 'endPlate' : (/^[A-M]$/.test(key) ? 'rotor' : 'notchRing');
        customWirings.push({ key, kind, value });
      }
    }

    const movingIndices = [0, 1, 2, 4, 5, 6, 7];
    const rotors = Array.from({ length: 8 }, (_, slotIdx) => {
      const mIdx = movingIndices.indexOf(slotIdx);
      const isStationary = slotIdx === 3;
      return {
        slot: slotIdx + 1,
        role: KL7_SLOT_ROLES[slotIdx],
        rotor: rotorNames[slotIdx] || '',
        alphaRing: alphaRings[slotIdx] ?? 1,
        notchRing: isStationary ? null : (notchRings[mIdx] ?? 1),
        notchSet: isStationary ? null : (notchSets[mIdx] ?? 'A'),
        window: isStationary ? null : (startPos[mIdx] ?? 'A'),
      };
    });

    return { rotors, keyboard, group5, customWirings };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.rotors) || cfg.rotors.length !== 8) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', 'KL-7 requires 8 rotor slots'));
    } else {
      const seenRotors = new Set();
      const seenNotches = new Set();
      for (let i = 0; i < 8; i++) {
        const r = cfg.rotors[i];
        const prefix = `rotors[${i}]`;
        if (!isPlainRecord(r) || hasReservedKey(r)) {
          errors.push(makeIssue('INVALID_ROTOR_SLOT', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (!KL7_ROTOR_POOL.includes(r.rotor)) {
          errors.push(makeIssue('UNKNOWN_ROTOR', `${prefix}.rotor`, `Unknown KL-7 rotor "${r.rotor}" (expected A..M)`));
        } else if (seenRotors.has(r.rotor)) {
          errors.push(makeIssue('DUPLICATE_ROTOR', `${prefix}.rotor`, `Duplicate KL-7 rotor "${r.rotor}"`));
        } else {
          seenRotors.add(r.rotor);
        }
        validateIntInRange(r.alphaRing, `${prefix}.alphaRing`, 1, 36, errors);

        if (i === 3) {
          if (r.notchRing !== null && r.notchRing !== undefined) {
            errors.push(makeIssue('STATIONARY_SLOT_ERROR', `${prefix}.notchRing`, 'Slot 4 is stationary and cannot hold a notch ring'));
          }
          if (r.notchSet !== null && r.notchSet !== undefined) {
            errors.push(makeIssue('STATIONARY_SLOT_ERROR', `${prefix}.notchSet`, 'Slot 4 is stationary and has no notchSet'));
          }
          if (r.window !== null && r.window !== undefined) {
            errors.push(makeIssue('STATIONARY_SLOT_ERROR', `${prefix}.window`, 'Slot 4 is stationary and has no window position'));
          }
        } else {
          if (validateIntInRange(r.notchRing, `${prefix}.notchRing`, 1, 11, errors)) {
            if (seenNotches.has(r.notchRing)) {
              errors.push(makeIssue('DUPLICATE_NOTCH_RING', `${prefix}.notchRing`, `Duplicate KL-7 notch ring ${r.notchRing}`));
            }
            seenNotches.add(r.notchRing);
          }
          if (typeof r.notchSet !== 'string' || !KL7_ALPHA_RING.includes(r.notchSet)) {
            errors.push(makeIssue('INVALID_RING_LABEL', `${prefix}.notchSet`, `${prefix}.notchSet "${r.notchSet}" is not a valid 36-position KL-7 label`));
          }
          if (typeof r.window !== 'string' || !KL7_ALPHA_RING.includes(r.window)) {
            errors.push(makeIssue('INVALID_RING_LABEL', `${prefix}.window`, `${prefix}.window "${r.window}" is not a valid 36-position KL-7 label`));
          }
        }
      }
    }
    if (!KL7_KEYBOARDS.includes(cfg.keyboard)) {
      errors.push(makeIssue('INVALID_KEYBOARD', 'keyboard', `KL-7 keyboard must be "raw" or "kl7", got "${cfg.keyboard}"`));
    }
    if (typeof cfg.group5 !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'group5', 'group5 must be a boolean'));
    }
    if (!Array.isArray(cfg.customWirings)) {
      errors.push(makeIssue('INVALID_CUSTOM_WIRING', 'customWirings', 'customWirings must be an array'));
    } else {
      const seenKeys = new Set();
      cfg.customWirings.forEach((entry, idx) => validateKl7CustomEntry(entry, idx, seenKeys, errors));
    }
  },
  serialize(cfg) {
    const moving = cfg.rotors.filter((_, idx) => idx !== 3);
    return {
      rotors: cfg.rotors.map((r) => r.rotor).join(' '),
      alphaRings: cfg.rotors.map((r) => r.alphaRing).join(' '),
      notchRings: moving.map((r) => r.notchRing).join(' '),
      notchSets: moving.map((r) => r.notchSet).join(' '),
      startPos: moving.map((r) => r.window).join(' '),
      keyboard: cfg.keyboard,
      group5: cfg.group5,
      customWirings: cfg.customWirings.map((e) => `${e.key}=${e.value}`).join('\n'),
    };
  },
  describe(cfg) {
    const slots = cfg.rotors.map((r, index) => ({
      slot: `L${index + 1}`,
      index,
      role: index === 3 ? 'stationary-wide' : 'moving',
      rotor: r.rotor,
      alphaRingIndex: r.alphaRing,
      alphaRingLabel: KL7_ALPHA_RING[r.alphaRing - 1],
      notchRing: r.notchRing,
      notchSet: r.notchSet,
      window: r.window,
      active: true,
    }));
    const movingWins = slots.filter((s) => s.role === 'moving').map((s) => s.window).join(' ');
    return buildRotorBankVisual({
      opId: 'kl7',
      machineType: 'TSEC/KL-7 (ADONIS / POLLUX)',
      banks: [{ id: 'basket', label: 'KLK-7 8-Rotor Basket (Slot 4 Stationary)', contactCount: 36, slots }],
      reflector: { kind: 'fixed', value: '10-Line Re-entry End Plate', note: '26 letter contacts + 10 re-entry loop contacts (up to 11 passes)' },
      plugboard: null,
      options: {
        keyboard: cfg.keyboard,
        group5: cfg.group5,
        customWiringCount: cfg.customWirings.length,
        selfReciprocal: false,
      },
      summary: `Rotors ${cfg.rotors.map((r) => r.rotor).join('')} | Notches ${slots.filter((s) => s.notchRing != null).map((s) => s.notchRing).join('-')} | Win ${movingWins} | ${cfg.keyboard}`,
    });
  },
});

const nemaContract = makeContract({
  opId: 'nema',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['model', 'rotors', 'key'],
  defaults: {
    model: 'war',
    rotors: '12-A 13-B 14-C 15-D',
    key: 'CRYPTOGRAP',
  },
  spec: {
    machineType: 'Swiss NEMA Model 45 / T-D',
    models: NEMA_MODELS,
    driveWheelPool: NEMA_DRIVE_POOL,
    contactWheelPool: NEMA_CONTACT_POOL,
    windowLabels: NEMA_WINDOW_LABELS,
    selfReciprocal: true,
  },
  parse(raw, errors) {
    const model = typeof raw.model === 'string' ? raw.model.trim().toLowerCase() : '';
    const toks = typeof raw.rotors === 'string'
      ? raw.rotors.toUpperCase().trim().split(/[\s/,;]+/).filter(Boolean)
      : [];
    if (toks.length !== 4) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', `NEMA requires 4 drive-contact pairs, got ${toks.length}`));
    }
    const pairs = toks.map((tok, idx) => {
      const m = tok.match(/^(\d{2})-?([A-F])$/);
      if (!m) {
        errors.push(makeIssue('INVALID_ROTOR_PAIR', `rotors[${idx}]`, `Invalid NEMA pair "${tok}" (expected e.g. 12-A)`));
        return { drive: 0, contact: '' };
      }
      return { drive: Number(m[1]), contact: m[2] };
    });

    const keyStr = typeof raw.key === 'string' ? raw.key.toUpperCase().replace(/\s+/g, '') : '';
    if (!/^[A-Z]{10}$/.test(keyStr)) {
      errors.push(makeIssue('INVALID_WINDOW_KEY', 'key', `NEMA external key must be 10 A-Z letters, got "${raw.key}"`));
    }
    const windows = /^[A-Z]{10}$/.test(keyStr) ? [...keyStr] : Array(10).fill('A');

    return { model, pairs, windows };
  },
  validate(cfg, errors) {
    if (!NEMA_MODELS.includes(cfg.model)) {
      errors.push(makeIssue('INVALID_MODEL', 'model', `NEMA model must be "war" or "training", got "${cfg.model}"`));
    }
    if (!Array.isArray(cfg.pairs) || cfg.pairs.length !== 4) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'pairs', 'NEMA requires 4 drive-contact rotor pairs'));
    } else {
      const usedD = new Set();
      const usedC = new Set();
      for (let i = 0; i < 4; i++) {
        const p = cfg.pairs[i];
        const prefix = `pairs[${i}]`;
        if (!isPlainRecord(p) || hasReservedKey(p)) {
          errors.push(makeIssue('INVALID_ROTOR_PAIR', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (!NEMA_DRIVE_POOL.includes(p.drive)) {
          errors.push(makeIssue('UNKNOWN_DRIVE_WHEEL', `${prefix}.drive`, `NEMA drive wheel "${p.drive}" must be in 12..21`));
        } else if (usedD.has(p.drive)) {
          errors.push(makeIssue('DUPLICATE_DRIVE_WHEEL', `${prefix}.drive`, `Duplicate NEMA drive wheel ${p.drive}`));
        } else {
          usedD.add(p.drive);
        }
        if (!NEMA_CONTACT_POOL.includes(p.contact)) {
          errors.push(makeIssue('UNKNOWN_CONTACT_WHEEL', `${prefix}.contact`, `NEMA contact wheel "${p.contact}" must be in A..F`));
        } else if (usedC.has(p.contact)) {
          errors.push(makeIssue('DUPLICATE_CONTACT_WHEEL', `${prefix}.contact`, `Duplicate NEMA contact wheel "${p.contact}"`));
        } else {
          usedC.add(p.contact);
        }
      }
    }
    if (!Array.isArray(cfg.windows) || cfg.windows.length !== 10 || cfg.windows.some((w) => typeof w !== 'string' || !/^[A-Z]$/.test(w))) {
      errors.push(makeIssue('INVALID_WINDOW_KEY', 'windows', 'NEMA windows must be 10 uppercase A-Z letters'));
    }
  },
  serialize(cfg) {
    return {
      model: cfg.model,
      rotors: cfg.pairs.map((p) => `${p.drive}-${p.contact}`).join(' '),
      key: cfg.windows.join(''),
    };
  },
  describe(cfg) {
    const redLeft = cfg.model === 'war' ? 22 : 23;
    const redRight = cfg.model === 'war' ? 1 : 2;
    const wheelSlots = NEMA_WINDOW_LABELS.map((label, idx) => {
      let kind = 'contact';
      let id = label;
      if (idx === 0) { kind = 'reflector'; id = 'UKW'; }
      else if (idx === 9) { kind = 'red-drive-etw'; id = `${redLeft}/${redRight}`; }
      else if (idx % 2 === 1) { kind = 'drive'; id = String(cfg.pairs[(idx - 1) / 2].drive); }
      else { kind = 'contact'; id = cfg.pairs[idx / 2 - 1].contact; }
      return { slot: label, index: idx, kind, rotor: id, window: cfg.windows[idx], active: true };
    });
    return buildRotorBankVisual({
      opId: 'nema',
      machineType: `Swiss NEMA (${cfg.model})`,
      banks: [{ id: 'ten-wheel', label: '10-Wheel Stack (UKW + 4 Drive/Contact Pairs + Red ETW)', contactCount: 26, slots: wheelSlots }],
      reflector: { kind: 'movable', value: 'UKW', window: cfg.windows[0] },
      plugboard: null,
      options: { model: cfg.model, redWheel: `${redLeft}/${redRight}`, selfReciprocal: true },
      summary: `${cfg.model} (${redLeft}/${redRight}) | ${cfg.pairs.map((p) => `${p.drive}-${p.contact}`).join(' ')} | Key ${cfg.windows.join('')}`,
    });
  },
});

const hebernContract = makeContract({
  opId: 'hebern',
  primitive: PANEL_PRIMITIVES.ROTOR_BANK.id,
  paramKeys: ['preset', 'key', 'rotors'],
  defaults: {
    preset: '1-rotor',
    key: 'A',
    rotors: HEBERN_DEFAULT_ROTOR,
  },
  spec: {
    machineType: 'Hebern Electric Rotor Machine',
    presets: HEBERN_PRESETS,
    minCustomRotors: 1,
    maxCustomRotors: 8,
    selfReciprocal: false,
  },
  parse(raw, errors) {
    const preset = typeof raw.preset === 'string' ? raw.preset.trim().toLowerCase() : '';
    const customRotors = [];
    if (typeof raw.rotors !== 'string') {
      errors.push(makeIssue('INVALID_ROTORS', 'rotors', 'rotors must be a string'));
    } else {
      const lines = raw.rotors.split(/[\r\n,;]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (lines.length === 0) {
        if (preset === 'custom') {
          errors.push(makeIssue('INVALID_ROTOR_COUNT', 'rotors', 'Hebern custom mode requires 1..8 rotor wirings'));
        } else {
          customRotors.push(HEBERN_DEFAULT_ROTOR);
        }
      } else {
        for (let i = 0; i < lines.length; i++) {
          const check = validateAlphabetPermutation(lines[i], { field: `rotors[${i}]` });
          if (!check.valid) errors.push(...check.errors);
          customRotors.push(check.value);
        }
      }
    }

    const expectedCount = preset === '1-rotor' ? 1
      : preset === '3-rotor' ? 3
      : preset === '5-rotor' ? 5
      : customRotors.length;

    const rawKey = typeof raw.key === 'string' ? raw.key.toUpperCase().replace(/\s+/g, '') : '';
    let windows = [];
    if (!/^[A-Z]+$/.test(rawKey)) {
      errors.push(makeIssue('INVALID_WINDOW_KEY', 'key', `Hebern key must contain only A-Z letters, got "${raw.key}"`));
    } else if (rawKey.length === 1 && expectedCount > 1) {
      windows = [rawKey, ...Array(expectedCount - 1).fill('A')];
    } else if (expectedCount > 0 && rawKey.length !== expectedCount) {
      errors.push(makeIssue('INVALID_WINDOW_COUNT', 'key', `Hebern key requires ${expectedCount} letters for preset "${preset}", got ${rawKey.length}`));
    } else {
      windows = [...rawKey];
    }

    return { preset, windows, customRotors };
  },
  validate(cfg, errors) {
    if (!HEBERN_PRESETS.includes(cfg.preset)) {
      errors.push(makeIssue('INVALID_PRESET', 'preset', `Unknown Hebern preset "${cfg.preset}"`));
      return;
    }
    if (!Array.isArray(cfg.customRotors) || cfg.customRotors.length < 1 || cfg.customRotors.length > 8) {
      errors.push(makeIssue('INVALID_ROTOR_COUNT', 'customRotors', 'customRotors must contain 1..8 valid 26-letter permutations'));
    } else {
      cfg.customRotors.forEach((w, idx) => {
        const check = validateAlphabetPermutation(w, { field: `customRotors[${idx}]` });
        if (!check.valid) errors.push(...check.errors);
      });
    }
    const expectedCount = cfg.preset === '1-rotor' ? 1
      : cfg.preset === '3-rotor' ? 3
      : cfg.preset === '5-rotor' ? 5
      : (Array.isArray(cfg.customRotors) ? cfg.customRotors.length : 0);
    if (!Array.isArray(cfg.windows) || cfg.windows.length !== expectedCount) {
      errors.push(makeIssue('INVALID_WINDOW_COUNT', 'windows', `Hebern "${cfg.preset}" requires ${expectedCount} window letters`));
    } else {
      cfg.windows.forEach((w, idx) => {
        if (typeof w !== 'string' || !/^[A-Z]$/.test(w)) {
          errors.push(makeIssue('INVALID_WINDOW', `windows[${idx}]`, `windows[${idx}] must be a single letter A-Z`));
        }
      });
    }
  },
  serialize(cfg) {
    return {
      preset: cfg.preset,
      key: cfg.windows.join(''),
      rotors: cfg.customRotors.join('\n'),
    };
  },
  describe(cfg) {
    const slots = cfg.windows.map((win, index) => ({
      slot: `R${index + 1}`,
      index,
      rotor: cfg.preset === 'custom' ? `Custom-${index + 1}` : `${cfg.preset}-R${index + 1}`,
      wiring: cfg.preset === 'custom' ? cfg.customRotors[index] : null,
      window: win,
      windowIndex: AZ.indexOf(win) + 1,
      active: true,
    }));
    return buildRotorBankVisual({
      opId: 'hebern',
      machineType: `Hebern Electric (${cfg.preset})`,
      banks: [{ id: 'odometer', label: 'Odometer Rotor Bank (Non-Reflecting)', contactCount: 26, slots }],
      reflector: null,
      plugboard: null,
      options: { preset: cfg.preset, rotorCount: slots.length, selfReciprocal: false },
      summary: `${cfg.preset} (${slots.length} rotors) | Key ${cfg.windows.join('')} | Non-reflecting`,
    });
  },
});

// ============================================================================
// Primitive 2 Contracts: Pin-Wheel / Cam-Wheel Panel
// ============================================================================

const lorenzContract = makeContract({
  opId: 'lorenz',
  primitive: PANEL_PRIMITIVES.PIN_CAM_WHEEL.id,
  paramKeys: ['model', 'pattern', 'kt', 'inputType', 'outputType', 'ita2Format', 'starts', 'customLugs'],
  defaults: {
    model: 'SZ40',
    pattern: 'KH Pattern',
    kt: false,
    inputType: 'Plaintext',
    outputType: 'Plaintext',
    ita2Format: '5/8/9',
    starts: LORENZ_DEFAULT_STARTS,
    customLugs: LORENZ_DEFAULT_LUGS,
  },
  spec: {
    machineType: 'Lorenz SZ40 / SZ42a / SZ42b (12-Cam-Wheel)',
    models: LORENZ_MODELS,
    patterns: LORENZ_PATTERNS,
    inputTypes: LORENZ_IO_TYPES,
    outputTypes: LORENZ_IO_TYPES,
    ita2Formats: LORENZ_ITA2_FORMATS,
    wheels: LORENZ_WHEEL_SPECS,
  },
  parse(raw, errors) {
    const model = typeof raw.model === 'string' ? raw.model.trim() : '';
    const pattern = typeof raw.pattern === 'string' ? raw.pattern.trim() : '';
    const kt = parseBoolStrict(raw.kt, 'kt', errors);
    const inputType = typeof raw.inputType === 'string' ? raw.inputType.trim() : '';
    const outputType = typeof raw.outputType === 'string' ? raw.outputType.trim() : '';
    const ita2Format = typeof raw.ita2Format === 'string' ? raw.ita2Format.trim() : '';
    const starts = parseLorenzStarts(raw.starts, errors);

    let customLugs = [];
    if (typeof raw.customLugs !== 'string') {
      errors.push(makeIssue('INVALID_CUSTOM_LUGS', 'customLugs', 'customLugs must be a 12-line string'));
    } else {
      const lines = raw.customLugs.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length !== 12) {
        errors.push(makeIssue('INVALID_CUSTOM_LUGS_COUNT', 'customLugs', `customLugs requires 12 lines, got ${lines.length}`));
      } else {
        customLugs = lines.map((line, i) => {
          const normalizedLine = pattern !== 'Custom' && i === 4 && line === '.'.repeat(60)
            ? '.'.repeat(59)
            : line;
          return parseBitRow(normalizedLine, LORENZ_WHEEL_SPECS[i].size, '.', 'x', `customLugs[${i}] (${LORENZ_WHEEL_SPECS[i].key})`, errors);
        });
      }
    }

    return { model, pattern, kt, inputType, outputType, ita2Format, starts, customLugs };
  },
  validate(cfg, errors) {
    if (!LORENZ_MODELS.includes(cfg.model)) {
      errors.push(makeIssue('INVALID_MODEL', 'model', `Unknown Lorenz model "${cfg.model}"`));
    }
    if (!LORENZ_PATTERNS.includes(cfg.pattern)) {
      errors.push(makeIssue('INVALID_PATTERN', 'pattern', `Unknown Lorenz pattern "${cfg.pattern}"`));
    }
    if (typeof cfg.kt !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'kt', 'kt must be a boolean'));
    }
    if (!LORENZ_IO_TYPES.includes(cfg.inputType)) {
      errors.push(makeIssue('INVALID_IO_TYPE', 'inputType', `Unknown inputType "${cfg.inputType}"`));
    }
    if (!LORENZ_IO_TYPES.includes(cfg.outputType)) {
      errors.push(makeIssue('INVALID_IO_TYPE', 'outputType', `Unknown outputType "${cfg.outputType}"`));
    }
    if (!LORENZ_ITA2_FORMATS.includes(cfg.ita2Format)) {
      errors.push(makeIssue('INVALID_ITA2_FORMAT', 'ita2Format', `Unknown ita2Format "${cfg.ita2Format}"`));
    }
    validateLorenzStartsArray(cfg.starts, errors);
    if (!Array.isArray(cfg.customLugs) || cfg.customLugs.length !== 12) {
      errors.push(makeIssue('INVALID_CUSTOM_LUGS_COUNT', 'customLugs', 'customLugs must be an array of 12 wheel bit arrays'));
    } else {
      for (let i = 0; i < 12; i++) {
        validateBitArray(cfg.customLugs[i], LORENZ_WHEEL_SPECS[i].size, `customLugs[${i}]`, errors);
      }
    }
  },
  serialize(cfg) {
    return {
      model: cfg.model,
      pattern: cfg.pattern,
      kt: cfg.kt,
      inputType: cfg.inputType,
      outputType: cfg.outputType,
      ita2Format: cfg.ita2Format,
      starts: cfg.starts.join(' '),
      customLugs: cfg.customLugs.map((bits) => bits.map((b) => (b ? 'x' : '.')).join('')).join('\n'),
    };
  },
  describe(cfg) {
    const wheels = LORENZ_WHEEL_SPECS.map((w, i) => ({
      id: w.key,
      label: w.label,
      group: w.group,
      size: w.size,
      startIndex: cfg.starts[i],
      startLabel: String(cfg.starts[i]),
      editablePins: cfg.pattern === 'Custom',
      activePinCount: cfg.pattern === 'Custom' ? cfg.customLugs[i].reduce((a, b) => a + b, 0) : null,
      pins: cfg.pattern === 'Custom' ? [...cfg.customLugs[i]] : null,
    }));
    return buildPinCamWheelVisual({
      opId: 'lorenz',
      machineType: `Lorenz ${cfg.model}`,
      wheels,
      drum: { kind: 'cam-preset', pattern: cfg.pattern, ktSwitch: cfg.kt },
      controls: {
        model: cfg.model,
        pattern: cfg.pattern,
        kt: cfg.kt,
        inputType: cfg.inputType,
        outputType: cfg.outputType,
        ita2Format: cfg.ita2Format,
      },
      summary: `${cfg.model} | ${cfg.pattern} | KT ${cfg.kt ? 'ON' : 'OFF'} | ${cfg.inputType}->${cfg.outputType} | Starts ${cfg.starts.join(' ')}`,
    });
  },
});

const colossusContract = makeContract({
  opId: 'colossus',
  primitive: PANEL_PRIMITIVES.PIN_CAM_WHEEL.id,
  paramKeys: [
    'pattern', 'qbusZ', 'qbusChi', 'qbusPsi', 'limitation', 'program',
    'cond1', 'cond2', 'cond3', 'condNegateAll',
    'addQ', 'addEquals', 'addCounter1', 'addNegateAll',
    'totalMotor', 'setTotal', 'fastStep', 'slowStep', 'starts',
  ],
  defaults: {
    pattern: 'KH Pattern',
    qbusZ: 'Z',
    qbusChi: '',
    qbusPsi: '',
    limitation: 'None',
    program: 'Letter Count',
    cond1: '',
    cond2: '',
    cond3: '',
    condNegateAll: false,
    addQ: '-----',
    addEquals: '',
    addCounter1: false,
    addNegateAll: false,
    totalMotor: '',
    setTotal: 0,
    fastStep: '',
    slowStep: '',
    starts: LORENZ_DEFAULT_STARTS,
  },
  spec: {
    machineType: 'Colossus Mark II Cryptanalytic Counter',
    patterns: COLOSSUS_PATTERNS,
    qbusZ: COLOSSUS_QBUS_Z,
    qbusChi: COLOSSUS_QBUS_CHI,
    qbusPsi: COLOSSUS_QBUS_PSI,
    limitations: COLOSSUS_LIMITATIONS,
    programs: COLOSSUS_PROGRAMS,
    stepOptions: COLOSSUS_STEP_OPTIONS,
    wheels: LORENZ_WHEEL_SPECS,
  },
  parse(raw, errors) {
    const pattern = typeof raw.pattern === 'string' ? raw.pattern.trim() : '';
    const qbusZ = typeof raw.qbusZ === 'string' ? raw.qbusZ.trim() : '';
    let qbusChi = typeof raw.qbusChi === 'string' ? raw.qbusChi.trim() : '';
    if (qbusChi === 'X') qbusChi = 'Χ';
    else if (qbusChi === 'ΔX') qbusChi = 'ΔΧ';
    const qbusPsi = typeof raw.qbusPsi === 'string' ? raw.qbusPsi.trim() : '';

    let limitation = typeof raw.limitation === 'string' ? raw.limitation.trim() : '';
    const normLim = COLOSSUS_LIMITATION_NORM.get(limitation.replace(/X/g, 'Χ'));
    if (normLim) limitation = normLim;

    const program = typeof raw.program === 'string' ? raw.program.trim() : '';
    const conditions = [
      parseColossusCondition(raw.cond1, 'cond1', errors),
      parseColossusCondition(raw.cond2, 'cond2', errors),
      parseColossusCondition(raw.cond3, 'cond3', errors),
    ];
    const condNegateAll = parseBoolStrict(raw.condNegateAll, 'condNegateAll', errors);

    let addQSwitches = ['-', '-', '-', '-', '-'];
    if (typeof raw.addQ !== 'string') {
      errors.push(makeIssue('INVALID_ADD_Q', 'addQ', 'addQ must be a 5-character string'));
    } else {
      const s = raw.addQ.trim();
      if (s === '') {
        addQSwitches = ['-', '-', '-', '-', '-'];
      } else if (s.length !== 5) {
        errors.push(makeIssue('INVALID_SWITCH_LENGTH', 'addQ', `addQ must be 5 switches (. x -), got length ${s.length}`));
      } else {
        addQSwitches = [];
        for (const ch of s) {
          if (ch === 'x' || ch === 'X' || ch === '1') addQSwitches.push('x');
          else if (ch === '.' || ch === '0') addQSwitches.push('.');
          else if (ch === '-' || ch === '?' || ch === '_') addQSwitches.push('-');
          else errors.push(makeIssue('INVALID_SWITCH_CHAR', 'addQ', `addQ contains invalid character "${ch}"`));
        }
      }
    }

    const addEquals = typeof raw.addEquals === 'string' ? raw.addEquals.trim() : '';
    const addCounter1 = parseBoolStrict(raw.addCounter1, 'addCounter1', errors);
    const addNegateAll = parseBoolStrict(raw.addNegateAll, 'addNegateAll', errors);
    const totalMotor = typeof raw.totalMotor === 'string' ? raw.totalMotor.trim() : '';
    const setTotal = parseIntStrict(raw.setTotal, 'setTotal', 0, 9999, errors) ?? 0;
    const fastStep = typeof raw.fastStep === 'string' ? raw.fastStep.trim() : '';
    const slowStep = typeof raw.slowStep === 'string' ? raw.slowStep.trim() : '';
    const starts = parseLorenzStarts(raw.starts, errors);

    return {
      pattern,
      qbus: { z: qbusZ, chi: qbusChi, psi: qbusPsi },
      limitation,
      program,
      conditions,
      condNegateAll,
      addition: {
        qSwitches: addQSwitches,
        equals: addEquals,
        counter1: addCounter1,
        negateAll: addNegateAll,
      },
      totalMotor,
      setTotal,
      fastStep,
      slowStep,
      starts,
    };
  },
  validate(cfg, errors) {
    if (!COLOSSUS_PATTERNS.includes(cfg.pattern)) {
      errors.push(makeIssue('INVALID_PATTERN', 'pattern', `Unknown Colossus pattern "${cfg.pattern}"`));
    }
    if (!isPlainRecord(cfg.qbus) || hasReservedKey(cfg.qbus)) {
      errors.push(makeIssue('INVALID_QBUS', 'qbus', 'qbus must be a plain object'));
    } else {
      if (!COLOSSUS_QBUS_Z.includes(cfg.qbus.z)) errors.push(makeIssue('INVALID_QBUS', 'qbus.z', `Invalid qbus.z "${cfg.qbus.z}"`));
      if (!COLOSSUS_QBUS_CHI.includes(cfg.qbus.chi)) errors.push(makeIssue('INVALID_QBUS', 'qbus.chi', `Invalid qbus.chi "${cfg.qbus.chi}"`));
      if (!COLOSSUS_QBUS_PSI.includes(cfg.qbus.psi)) errors.push(makeIssue('INVALID_QBUS', 'qbus.psi', `Invalid qbus.psi "${cfg.qbus.psi}"`));
    }
    if (!COLOSSUS_LIMITATIONS.includes(cfg.limitation)) {
      errors.push(makeIssue('INVALID_LIMITATION', 'limitation', `Unknown limitation "${cfg.limitation}"`));
    }
    if (!COLOSSUS_PROGRAMS.includes(cfg.program)) {
      errors.push(makeIssue('INVALID_PROGRAM', 'program', `Unknown Colossus program "${cfg.program}"`));
    }
    if (!Array.isArray(cfg.conditions) || cfg.conditions.length !== 3) {
      errors.push(makeIssue('INVALID_CONDITION', 'conditions', 'conditions must be an array of 3 rows'));
    } else {
      cfg.conditions.forEach((c, i) => validateColossusConditionObj(c, `conditions[${i}]`, errors));
    }
    if (typeof cfg.condNegateAll !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'condNegateAll', 'condNegateAll must be a boolean'));
    }
    if (!isPlainRecord(cfg.addition) || hasReservedKey(cfg.addition)) {
      errors.push(makeIssue('INVALID_ADDITION', 'addition', 'addition must be a plain object'));
    } else {
      if (
        !Array.isArray(cfg.addition.qSwitches) ||
        cfg.addition.qSwitches.length !== 5 ||
        cfg.addition.qSwitches.some((c) => !['.', 'x', '-'].includes(c))
      ) {
        errors.push(makeIssue('INVALID_SWITCH_CHAR', 'addition.qSwitches', 'addition.qSwitches must be 5 switches in {., x, -}'));
      }
      if (!COLOSSUS_EQUALS_OPTIONS.includes(cfg.addition.equals)) {
        errors.push(makeIssue('INVALID_ADD_EQUALS', 'addition.equals', `Invalid addition.equals "${cfg.addition.equals}"`));
      }
      if (typeof cfg.addition.counter1 !== 'boolean') {
        errors.push(makeIssue('INVALID_BOOLEAN', 'addition.counter1', 'addition.counter1 must be a boolean'));
      }
      if (typeof cfg.addition.negateAll !== 'boolean') {
        errors.push(makeIssue('INVALID_BOOLEAN', 'addition.negateAll', 'addition.negateAll must be a boolean'));
      }
    }
    if (!COLOSSUS_MOTOR_OPTIONS.includes(cfg.totalMotor)) {
      errors.push(makeIssue('INVALID_TOTAL_MOTOR', 'totalMotor', `Invalid totalMotor "${cfg.totalMotor}"`));
    }
    validateIntInRange(cfg.setTotal, 'setTotal', 0, 9999, errors);
    if (!COLOSSUS_STEP_OPTIONS.includes(cfg.fastStep)) {
      errors.push(makeIssue('INVALID_STEP_WHEEL', 'fastStep', `Invalid fastStep "${cfg.fastStep}"`));
    }
    if (!COLOSSUS_STEP_OPTIONS.includes(cfg.slowStep)) {
      errors.push(makeIssue('INVALID_STEP_WHEEL', 'slowStep', `Invalid slowStep "${cfg.slowStep}"`));
    }
    if (cfg.fastStep !== '' && cfg.slowStep !== '' && cfg.fastStep === cfg.slowStep) {
      errors.push(makeIssue('STEP_WHEEL_CONFLICT', 'slowStep', 'fastStep and slowStep cannot target the same wheel'));
    }
    validateLorenzStartsArray(cfg.starts, errors);
  },
  serialize(cfg) {
    const serCond = (c) => (c ? `${c.switches.join('')}|${c.negate ? 1 : 0}|${c.counter}` : '');
    return {
      pattern: cfg.pattern,
      qbusZ: cfg.qbus.z,
      qbusChi: cfg.qbus.chi,
      qbusPsi: cfg.qbus.psi,
      limitation: cfg.limitation,
      program: cfg.program,
      cond1: serCond(cfg.conditions[0]),
      cond2: serCond(cfg.conditions[1]),
      cond3: serCond(cfg.conditions[2]),
      condNegateAll: cfg.condNegateAll,
      addQ: cfg.addition.qSwitches.join(''),
      addEquals: cfg.addition.equals,
      addCounter1: cfg.addition.counter1,
      addNegateAll: cfg.addition.negateAll,
      totalMotor: cfg.totalMotor,
      setTotal: cfg.setTotal,
      fastStep: cfg.fastStep,
      slowStep: cfg.slowStep,
      starts: cfg.starts.join(' '),
    };
  },
  describe(cfg) {
    const wheels = LORENZ_WHEEL_SPECS.map((w, i) => ({
      id: w.key,
      label: w.label,
      group: w.group,
      size: w.size,
      startIndex: cfg.starts[i],
      startLabel: String(cfg.starts[i]),
      stepRole: cfg.fastStep === w.key ? 'fast' : (cfg.slowStep === w.key ? 'slow' : 'static'),
      editablePins: false,
    }));
    const activePassSize = (k) => (k ? (LORENZ_WHEEL_SPECS.find((w) => w.key === k)?.size ?? 1) : 1);
    const sweepRuns = activePassSize(cfg.fastStep) * activePassSize(cfg.slowStep);
    return buildPinCamWheelVisual({
      opId: 'colossus',
      machineType: 'Colossus Mark II Counter',
      wheels,
      drum: { kind: 'cam-preset', pattern: cfg.pattern, limitation: cfg.limitation },
      controls: {
        qbus: deepClone(cfg.qbus),
        program: cfg.program,
        conditions: deepClone(cfg.conditions),
        condNegateAll: cfg.condNegateAll,
        addition: deepClone(cfg.addition),
        totalMotor: cfg.totalMotor,
        setTotal: cfg.setTotal,
        fastStep: cfg.fastStep,
        slowStep: cfg.slowStep,
        sweepRuns,
      },
      summary: `${cfg.pattern} | ${cfg.program} | QBus(${cfg.qbus.z || '-'},${cfg.qbus.chi || '-'},${cfg.qbus.psi || '-'}) | Step ${cfg.fastStep || '-'}/${cfg.slowStep || '-'} (${sweepRuns} runs)`,
    });
  },
});

const m209Contract = makeContract({
  opId: 'm209',
  primitive: PANEL_PRIMITIVES.PIN_CAM_WHEEL.id,
  paramKeys: ['pins', 'lugs', 'start'],
  defaults: {
    pins: M209_DEFAULT_PINS,
    lugs: M209_DEFAULT_LUGS,
    start: 'AAAAAA',
  },
  spec: {
    machineType: 'Hagelin M-209 (C-38) Pin-and-Lug Machine',
    wheelAlphabets: M209_WHEEL_ALPHABETS,
    wheelSizes: Object.freeze(M209_WHEEL_ALPHABETS.map((a) => a.length)),
    maxLugBars: 27,
    selfReciprocal: true,
  },
  parse(raw, errors) {
    const pinRows = typeof raw.pins === 'string' ? raw.pins.split(/\r?\n|[;/]/) : [];
    if (pinRows.length !== 6) {
      errors.push(makeIssue('INVALID_PIN_ROW_COUNT', 'pins', `M-209 requires 6 pin rows, got ${pinRows.length}`));
    }
    const startClean = typeof raw.start === 'string' ? raw.start.toUpperCase().replace(/\s+/g, '') : '';
    if (startClean.length !== 6) {
      errors.push(makeIssue('INVALID_START_COUNT', 'start', `M-209 start requires 6 wheel letters, got ${startClean.length}`));
    }

    const wheels = M209_WHEEL_ALPHABETS.map((alpha, i) => {
      const bits = new Array(alpha.length).fill(0);
      const rowText = (pinRows[i] || '').toUpperCase().replace(/\s+/g, '');
      const seen = new Set();
      if (rowText !== '-') {
        for (const ch of rowText) {
          const idx = alpha.indexOf(ch);
          if (idx < 0) {
            errors.push(makeIssue('INVALID_PIN_LETTER', `pins[${i}]`, `Wheel ${i + 1} pin "${ch}" is outside ${alpha[0]}..${alpha[alpha.length - 1]}`));
            continue;
          }
          if (seen.has(ch)) {
            errors.push(makeIssue('DUPLICATE_PIN_LETTER', `pins[${i}]`, `Wheel ${i + 1} repeats pin letter "${ch}"`));
            continue;
          }
          seen.add(ch);
          bits[idx] = 1;
        }
      }
      const st = startClean[i] || '';
      if (!alpha.includes(st)) {
        errors.push(makeIssue('INVALID_WHEEL_START', `start[${i}]`, `Wheel ${i + 1} start "${st}" is outside ${alpha[0]}..${alpha[alpha.length - 1]}`));
      }
      return {
        wheel: i + 1,
        start: alpha.includes(st) ? st : 'A',
        pins: bits,
      };
    });

    const lugs = [];
    if (typeof raw.lugs !== 'string' || !raw.lugs.trim()) {
      errors.push(makeIssue('INVALID_LUGS', 'lugs', 'M-209 lugs cannot be empty'));
    } else {
      const toks = raw.lugs.trim().split(/\s+/).filter(Boolean);
      if (toks.length > 27) {
        errors.push(makeIssue('TOO_MANY_LUG_BARS', 'lugs', `M-209 supports at most 27 lug bars, got ${toks.length}`));
      }
      for (let i = 0; i < toks.length; i++) {
        const parts = toks[i].split(/[-,]/);
        if (parts.length > 2 || parts.some((p) => !/^\d+$/.test(p))) {
          errors.push(makeIssue('INVALID_LUG_BAR', `lugs[${i}]`, `Invalid M-209 lug bar "${toks[i]}"`));
          continue;
        }
        const a = Number(parts[0]);
        const b = parts.length > 1 ? Number(parts[1]) : 0;
        if (a < 0 || a > 6 || b < 0 || b > 6) {
          errors.push(makeIssue('OUT_OF_RANGE', `lugs[${i}]`, `Lug bar "${toks[i]}" values must be in 0..6`));
          continue;
        }
        if (a > 0 && a === b) {
          errors.push(makeIssue('DUPLICATE_LUG_WHEEL', `lugs[${i}]`, `Lug bar "${toks[i]}" cannot place both lugs on wheel ${a}`));
          continue;
        }
        lugs.push([a, b]);
      }
    }

    return { wheels, lugs };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.wheels) || cfg.wheels.length !== 6) {
      errors.push(makeIssue('INVALID_WHEEL_COUNT', 'wheels', 'M-209 requires 6 wheels'));
    } else {
      for (let i = 0; i < 6; i++) {
        const w = cfg.wheels[i];
        const alpha = M209_WHEEL_ALPHABETS[i];
        const prefix = `wheels[${i}]`;
        if (!isPlainRecord(w) || hasReservedKey(w)) {
          errors.push(makeIssue('INVALID_WHEEL', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (typeof w.start !== 'string' || w.start.length !== 1 || !alpha.includes(w.start)) {
          errors.push(makeIssue('INVALID_WHEEL_START', `${prefix}.start`, `Wheel ${i + 1} start "${w.start}" must be in ${alpha[0]}..${alpha[alpha.length - 1]}`));
        }
        validateBitArray(w.pins, alpha.length, `${prefix}.pins`, errors);
      }
    }
    if (!Array.isArray(cfg.lugs) || cfg.lugs.length < 1 || cfg.lugs.length > 27) {
      errors.push(makeIssue('INVALID_LUG_COUNT', 'lugs', 'M-209 requires 1..27 lug bars'));
    } else {
      for (let i = 0; i < cfg.lugs.length; i++) {
        const bar = cfg.lugs[i];
        const prefix = `lugs[${i}]`;
        if (!Array.isArray(bar) || bar.length !== 2) {
          errors.push(makeIssue('INVALID_LUG_BAR', prefix, `${prefix} must be a [a, b] pair`));
          continue;
        }
        const okA = validateIntInRange(bar[0], `${prefix}[0]`, 0, 6, errors);
        const okB = validateIntInRange(bar[1], `${prefix}[1]`, 0, 6, errors);
        if (okA && okB && bar[0] > 0 && bar[0] === bar[1]) {
          errors.push(makeIssue('DUPLICATE_LUG_WHEEL', prefix, `Lug bar ${i + 1} cannot set both lugs to wheel ${bar[0]}`));
        }
      }
    }
  },
  serialize(cfg) {
    return {
      pins: cfg.wheels
        .map((w, i) => {
          const alpha = M209_WHEEL_ALPHABETS[i];
          let s = '';
          for (let j = 0; j < alpha.length; j++) if (w.pins[j]) s += alpha[j];
          return s || '-';
        })
        .join('\n'),
      lugs: cfg.lugs.map(([a, b]) => `${a}-${b}`).join(' '),
      start: cfg.wheels.map((w) => w.start).join(''),
    };
  },
  describe(cfg) {
    const wheels = cfg.wheels.map((w, i) => {
      const alpha = M209_WHEEL_ALPHABETS[i];
      const activeCount = w.pins.reduce((a, b) => a + b, 0);
      return {
        id: `W${i + 1}`,
        label: `Wheel ${i + 1} (${alpha.length})`,
        group: 'key-wheel',
        size: alpha.length,
        alphabet: alpha,
        startIndex: alpha.indexOf(w.start) + 1,
        startLabel: w.start,
        activePinCount: activeCount,
        pins: [...w.pins],
        editablePins: true,
      };
    });
    const lugCountsByWheel = [0, 0, 0, 0, 0, 0];
    for (const [a, b] of cfg.lugs) {
      if (a >= 1) lugCountsByWheel[a - 1]++;
      if (b >= 1) lugCountsByWheel[b - 1]++;
    }
    return buildPinCamWheelVisual({
      opId: 'm209',
      machineType: 'M-209 Pin-and-Lug Machine',
      wheels,
      drum: {
        kind: 'lug-bars',
        barCount: cfg.lugs.length,
        maxBars: 27,
        bars: cfg.lugs.map(([a, b]) => [a, b]),
        lugCountsByWheel,
      },
      controls: { selfReciprocal: true },
      summary: `Start ${cfg.wheels.map((w) => w.start).join('')} | Active Pins [${wheels.map((w) => w.activePinCount).join(',')}] | ${cfg.lugs.length} lug bars`,
    });
  },
});

const cx52Contract = makeContract({
  opId: 'cx52',
  primitive: PANEL_PRIMITIVES.PIN_CAM_WHEEL.id,
  paramKeys: ['mode', 'wheels', 'pins', 'lugs', 'stepBars', 'start', 'slide'],
  defaults: {
    mode: 'cx52',
    wheels: CX52_DEFAULT_WHEELS,
    pins: CX52_DEFAULT_PINS,
    lugs: CX52_DEFAULT_LUGS,
    stepBars: CX52_DEFAULT_STEP_BARS,
    start: CX52_DEFAULT_START,
    slide: 0,
  },
  spec: {
    machineType: 'Hagelin C-52 / CX-52 (6-Wheel, 32-Bar Drum)',
    modes: CX52_MODES,
    validWheelSizes: CX52_VALID_WHEEL_SIZES,
    maxCipherBars: 27,
    stepBarCount: 5,
    slideRange: Object.freeze([0, 25]),
    selfReciprocal: true,
  },
  parse(raw, errors) {
    const mode = typeof raw.mode === 'string' ? raw.mode.trim().toLowerCase() : '';
    const wheelToks = typeof raw.wheels === 'string'
      ? raw.wheels.trim().split(/[\s,;/-]+/).filter(Boolean)
      : [];
    if (wheelToks.length !== 6) {
      errors.push(makeIssue('INVALID_WHEEL_COUNT', 'wheels', `CX-52 requires 6 wheel sizes, got ${wheelToks.length}`));
    }
    const wheelSizes = wheelToks.map((t, i) => {
      if (!/^\d+$/.test(t)) {
        errors.push(makeIssue('INVALID_WHEEL_SIZE', `wheels[${i}]`, `Wheel ${i + 1} size "${t}" must be an integer`));
        return 29;
      }
      const n = Number(t);
      if (!CX52_WHEEL_SET.has(n)) {
        errors.push(makeIssue('INVALID_WHEEL_SIZE', `wheels[${i}]`, `Wheel ${i + 1} size ${n} is not in the authentic 12-wheel set`));
      }
      return n;
    });

    const pinRows = typeof raw.pins === 'string'
      ? raw.pins.split(/[\r\n/;]+/).map((s) => s.replace(/\s+/g, '')).filter(Boolean)
      : [];
    if (pinRows.length !== 6) {
      errors.push(makeIssue('INVALID_PIN_ROW_COUNT', 'pins', `CX-52 requires 6 pin rows, got ${pinRows.length}`));
    }

    const startToks = typeof raw.start === 'string'
      ? raw.start.trim().split(/[\s,;/-]+/).filter(Boolean)
      : [];
    if (startToks.length !== 6) {
      errors.push(makeIssue('INVALID_START_COUNT', 'start', `CX-52 requires 6 start positions, got ${startToks.length}`));
    }

    const wheels = Array.from({ length: 6 }, (_, i) => {
      const size = wheelSizes[i] ?? 29;
      const pins = pinRows[i] != null ? parseBitRow(pinRows[i], size, '0', '1', `pins[${i}]`, errors) : [];
      const start = startToks[i] != null ? (parseIntStrict(startToks[i], `start[${i}]`, 1, size, errors) ?? 1) : 1;
      return { wheel: i + 1, size, start, pins };
    });

    let lugMode = 'bars';
    let lugCounts = null;
    let cipherBars = [];
    if (typeof raw.lugs !== 'string' || !raw.lugs.trim()) {
      errors.push(makeIssue('INVALID_LUGS', 'lugs', 'CX-52 lugs cannot be empty'));
    } else {
      const toks = raw.lugs.trim().split(/\s+/).filter(Boolean);
      if (toks.length === 6 && toks.every((t) => /^\d+$/.test(t)) && toks.some((t) => Number(t) > 6)) {
        lugMode = 'counts';
        lugCounts = toks.map(Number);
        const sum = lugCounts.reduce((a, b) => a + b, 0);
        if (sum < 1 || sum > 27) {
          errors.push(makeIssue('INVALID_LUG_SUM', 'lugs', `CX-52 lug count sum must be in 1..27, got ${sum}`));
        } else {
          for (let w = 0; w < 6; w++) {
            for (let k = 0; k < lugCounts[w]; k++) cipherBars.push([w + 1]);
          }
        }
      } else {
        if (toks.length > 27) {
          errors.push(makeIssue('TOO_MANY_LUG_BARS', 'lugs', `CX-52 allows at most 27 cipher bars, got ${toks.length}`));
        }
        cipherBars = toks.map((t, i) => parseCx52BarSpec(t, `lugs[${i}]`, errors));
      }
    }

    let stepBars = [];
    if (typeof raw.stepBars !== 'string' || !raw.stepBars.trim()) {
      errors.push(makeIssue('INVALID_STEP_BARS', 'stepBars', 'CX-52 requires 5 stepping bars'));
    } else {
      const toks = raw.stepBars.trim().split(/\s+/).filter(Boolean);
      if (toks.length !== 5) {
        errors.push(makeIssue('INVALID_STEP_BAR_COUNT', 'stepBars', `CX-52 requires 5 stepping bars, got ${toks.length}`));
      }
      stepBars = toks.map((t, i) => parseCx52BarSpec(t, `stepBars[${i}]`, errors));
    }

    const slide = parseIntStrict(raw.slide, 'slide', 0, 25, errors) ?? 0;

    return { mode, wheels, lugMode, lugCounts, cipherBars, stepBars, slide };
  },
  validate(cfg, errors) {
    if (!CX52_MODES.includes(cfg.mode)) {
      errors.push(makeIssue('INVALID_MODE', 'mode', `CX-52 mode must be "cx52" or "c52", got "${cfg.mode}"`));
    }
    if (!Array.isArray(cfg.wheels) || cfg.wheels.length !== 6) {
      errors.push(makeIssue('INVALID_WHEEL_COUNT', 'wheels', 'CX-52 requires 6 wheels'));
    } else {
      for (let i = 0; i < 6; i++) {
        const w = cfg.wheels[i];
        const prefix = `wheels[${i}]`;
        if (!isPlainRecord(w) || hasReservedKey(w)) {
          errors.push(makeIssue('INVALID_WHEEL', prefix, `${prefix} must be a plain object`));
          continue;
        }
        if (typeof w.size !== 'number' || !CX52_WHEEL_SET.has(w.size)) {
          errors.push(makeIssue('INVALID_WHEEL_SIZE', `${prefix}.size`, `Wheel ${i + 1} size "${w.size}" is not in the authentic 12-wheel set`));
          continue;
        }
        validateIntInRange(w.start, `${prefix}.start`, 1, w.size, errors);
        validateBitArray(w.pins, w.size, `${prefix}.pins`, errors);
      }
    }
    if (cfg.lugMode !== 'counts' && cfg.lugMode !== 'bars') {
      errors.push(makeIssue('INVALID_LUG_MODE', 'lugMode', 'lugMode must be "counts" or "bars"'));
    } else if (cfg.lugMode === 'counts') {
      if (!Array.isArray(cfg.lugCounts) || cfg.lugCounts.length !== 6) {
        errors.push(makeIssue('INVALID_LUG_COUNTS', 'lugCounts', 'lugCounts must be an array of 6 non-negative integers'));
      } else {
        let sum = 0;
        for (let i = 0; i < 6; i++) {
          if (validateIntInRange(cfg.lugCounts[i], `lugCounts[${i}]`, 0, 27, errors)) {
            sum += cfg.lugCounts[i];
          }
        }
        if (sum < 1 || sum > 27) {
          errors.push(makeIssue('INVALID_LUG_SUM', 'lugCounts', `CX-52 lug count sum must be in 1..27, got ${sum}`));
        }
      }
    } else {
      if (!Array.isArray(cfg.cipherBars) || cfg.cipherBars.length < 1 || cfg.cipherBars.length > 27) {
        errors.push(makeIssue('INVALID_LUG_COUNT', 'cipherBars', 'cipherBars must contain 1..27 bars'));
      } else {
        cfg.cipherBars.forEach((bar, i) => {
          if (!Array.isArray(bar)) {
            errors.push(makeIssue('INVALID_LUG_BAR', `cipherBars[${i}]`, 'Each cipher bar must be an array of wheel numbers 1..6'));
            return;
          }
          const seen = new Set();
          bar.forEach((wNum, j) => {
            if (validateIntInRange(wNum, `cipherBars[${i}][${j}]`, 1, 6, errors)) {
              if (seen.has(wNum)) errors.push(makeIssue('DUPLICATE_LUG_WHEEL', `cipherBars[${i}]`, `Bar ${i + 1} repeats wheel ${wNum}`));
              seen.add(wNum);
            }
          });
        });
      }
    }
    if (!Array.isArray(cfg.stepBars) || cfg.stepBars.length !== 5) {
      errors.push(makeIssue('INVALID_STEP_BAR_COUNT', 'stepBars', 'stepBars must contain exactly 5 stepping bars'));
    } else {
      cfg.stepBars.forEach((bar, i) => {
        if (!Array.isArray(bar)) {
          errors.push(makeIssue('INVALID_STEP_BAR', `stepBars[${i}]`, 'Each step bar must be an array of wheel numbers 1..6'));
          return;
        }
        const seen = new Set();
        bar.forEach((wNum, j) => {
          if (validateIntInRange(wNum, `stepBars[${i}][${j}]`, 1, 6, errors)) {
            if (seen.has(wNum)) errors.push(makeIssue('DUPLICATE_LUG_WHEEL', `stepBars[${i}]`, `Step bar ${i + 1} repeats wheel ${wNum}`));
            seen.add(wNum);
          }
        });
      });
    }
    validateIntInRange(cfg.slide, 'slide', 0, 25, errors);
  },
  serialize(cfg) {
    let lugsStr;
    if (cfg.lugMode === 'counts' && Array.isArray(cfg.lugCounts)) {
      if (cfg.lugCounts.some((c) => c > 6)) {
        lugsStr = cfg.lugCounts.join(' ');
      } else {
        const expanded = [];
        for (let w = 0; w < 6; w++) {
          for (let k = 0; k < cfg.lugCounts[w]; k++) expanded.push(String(w + 1));
        }
        lugsStr = expanded.join(' ');
      }
    } else {
      lugsStr = cfg.cipherBars.map((bar) => (bar.length ? bar.join('-') : '0')).join(' ');
    }
    return {
      mode: cfg.mode,
      wheels: cfg.wheels.map((w) => w.size).join(' '),
      pins: cfg.wheels.map((w) => w.pins.join('')).join('\n'),
      lugs: lugsStr,
      stepBars: cfg.stepBars.map((bar) => (bar.length ? bar.join('-') : '0')).join(' '),
      start: cfg.wheels.map((w) => w.start).join(' '),
      slide: cfg.slide,
    };
  },
  describe(cfg) {
    const wheels = cfg.wheels.map((w, i) => ({
      id: `W${i + 1}`,
      label: `Wheel ${i + 1} (${w.size})`,
      group: 'pin-wheel',
      size: w.size,
      startIndex: w.start,
      startLabel: String(w.start),
      activePinCount: w.pins.reduce((a, b) => a + b, 0),
      pins: [...w.pins],
      editablePins: true,
    }));
    const activeBars = cfg.lugMode === 'counts'
      ? cfg.lugCounts.reduce((a, b) => a + b, 0)
      : cfg.cipherBars.length;
    return buildPinCamWheelVisual({
      opId: 'cx52',
      machineType: cfg.mode === 'cx52' ? 'Hagelin CX-52 (Irregular Stepping)' : 'Hagelin C-52 (Regular Stepping)',
      wheels,
      drum: {
        kind: 'dual-drum',
        lugMode: cfg.lugMode,
        cipherBarCount: activeBars,
        maxCipherBars: 27,
        lugCounts: cfg.lugCounts ? [...cfg.lugCounts] : null,
        cipherBars: cfg.cipherBars.map((b) => [...b]),
        stepBars: cfg.stepBars.map((b) => [...b]),
      },
      controls: { mode: cfg.mode, slide: cfg.slide, selfReciprocal: true },
      summary: `${cfg.mode.toUpperCase()} | Wheels [${cfg.wheels.map((w) => w.size).join(',')}] | Start [${cfg.wheels.map((w) => w.start).join(',')}] | ${activeBars} bars | Slide ${cfg.slide}`,
    });
  },
});

const sg41Contract = makeContract({
  opId: 'sg41',
  primitive: PANEL_PRIMITIVES.PIN_CAM_WHEEL.id,
  paramKeys: ['pins', 'start'],
  defaults: {
    pins: SG41_DEFAULT_PINS,
    start: SG41_DEFAULT_START,
  },
  spec: {
    machineType: 'Schlüsselgerät 41 (SG-41 / 6-Pinwheel)',
    wheelLengths: SG41_LENS,
    weights: SG41_WEIGHTS,
    dialLabels: SG41_DIAL_LABELS,
    selfReciprocal: true,
  },
  parse(raw, errors) {
    const pinRows = typeof raw.pins === 'string'
      ? raw.pins.split(/[\r\n/;]+/).map((s) => s.replace(/\s+/g, '')).filter(Boolean)
      : [];
    if (pinRows.length !== 6) {
      errors.push(makeIssue('INVALID_PIN_ROW_COUNT', 'pins', `SG-41 requires 6 pin rows, got ${pinRows.length}`));
    }
    const startToks = typeof raw.start === 'string'
      ? raw.start.toUpperCase().trim().split(/[\s,;/-]+/).filter(Boolean)
      : [];
    if (startToks.length !== 6) {
      errors.push(makeIssue('INVALID_START_COUNT', 'start', `SG-41 requires 6 start dial labels, got ${startToks.length}`));
    }

    const wheels = SG41_LENS.map((size, i) => {
      const pins = pinRows[i] != null ? parseBitRow(pinRows[i], size, '0', '1', `pins[${i}]`, errors) : [];
      const tok = startToks[i] || '';
      let canonicalStart = '';
      if (i < 4) {
        if (SG41_DIAL_LABELS[i].includes(tok)) canonicalStart = tok;
        else errors.push(makeIssue('INVALID_WHEEL_START', `start[${i}]`, `SG-41 wheel ${i + 1} start "${tok}" is invalid`));
      } else if (i === 4) {
        if (/^\d{1,2}$/.test(tok)) {
          const n = Number(tok);
          if (n >= 1 && n <= 24) canonicalStart = String(n).padStart(2, '0');
          else errors.push(makeIssue('OUT_OF_RANGE', 'start[4]', `SG-41 wheel 5 start "${tok}" must be 01..24`));
        } else {
          errors.push(makeIssue('INVALID_WHEEL_START', 'start[4]', `SG-41 wheel 5 start "${tok}" must be 01..24`));
        }
      } else {
        const padded = tok.length === 1 && /^\d$/.test(tok) ? `0${tok}` : tok;
        if (SG41_DIAL_LABELS[5].includes(padded)) {
          canonicalStart = padded;
        } else if (/^#\d{1,2}$/.test(tok)) {
          const n = Number(tok.slice(1));
          if (n >= 1 && n <= 24) canonicalStart = SG41_DIAL_LABELS[5][n - 1];
          else errors.push(makeIssue('OUT_OF_RANGE', 'start[5]', `SG-41 wheel 6 index "${tok}" must be #1..#24`));
        } else {
          errors.push(makeIssue('INVALID_WHEEL_START', 'start[5]', `SG-41 wheel 6 start "${tok}" is not a valid dial mark`));
        }
      }
      return { wheel: i + 1, start: canonicalStart || SG41_DIAL_LABELS[i][0], pins };
    });

    return { wheels };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.wheels) || cfg.wheels.length !== 6) {
      errors.push(makeIssue('INVALID_WHEEL_COUNT', 'wheels', 'SG-41 requires 6 pin wheels'));
      return;
    }
    for (let i = 0; i < 6; i++) {
      const w = cfg.wheels[i];
      const prefix = `wheels[${i}]`;
      if (!isPlainRecord(w) || hasReservedKey(w)) {
        errors.push(makeIssue('INVALID_WHEEL', prefix, `${prefix} must be a plain object`));
        continue;
      }
      if (typeof w.start !== 'string' || !SG41_DIAL_LABELS[i].includes(w.start)) {
        errors.push(makeIssue('INVALID_WHEEL_START', `${prefix}.start`, `SG-41 wheel ${i + 1} start "${w.start}" is not on its physical dial`));
      }
      validateBitArray(w.pins, SG41_LENS[i], `${prefix}.pins`, errors);
    }
  },
  serialize(cfg) {
    return {
      pins: cfg.wheels.map((w) => w.pins.join('')).join('\n'),
      start: cfg.wheels.map((w) => w.start).join(' '),
    };
  },
  describe(cfg) {
    const wheels = cfg.wheels.map((w, i) => ({
      id: `W${i + 1}`,
      label: i < 5 ? `Wheel ${i + 1} (weight ${SG41_WEIGHTS[i]})` : 'Wheel 6 (inverter)',
      group: i < 5 ? 'weighted-prn' : 'inverter',
      size: SG41_LENS[i],
      weight: i < 5 ? SG41_WEIGHTS[i] : null,
      invertsPrn: i === 5,
      startIndex: SG41_DIAL_LABELS[i].indexOf(w.start) + 1,
      startLabel: w.start,
      activePinCount: w.pins.reduce((a, b) => a + b, 0),
      pins: [...w.pins],
      editablePins: true,
    }));
    return buildPinCamWheelVisual({
      opId: 'sg41',
      machineType: 'Schlüsselgerät 41 (SG-41)',
      wheels,
      drum: { kind: 'weighted-prn', weights: [...SG41_WEIGHTS], inverterWheel: 6, stepOffset: -5, senseOffset: 8 },
      controls: { selfReciprocal: true },
      summary: `Start ${cfg.wheels.map((w) => w.start).join(' ')} | Active Pins [${wheels.map((w) => w.activePinCount).join(',')}]`,
    });
  },
});

// ============================================================================
// Primitive 3 Contract: Stepping Switch & 6-20 Split Board (PURPLE)
// ============================================================================

const purpleContract = makeContract({
  opId: 'purple',
  primitive: PANEL_PRIMITIVES.STEPPING_SWITCH_SPLIT.id,
  paramKeys: ['switches', 'plugboard'],
  defaults: {
    switches: PURPLE_DEFAULT_SWITCHES,
    plugboard: PURPLE_DEFAULT_PLUGBOARD,
  },
  spec: {
    machineType: 'Type 97 "PURPLE" Stepping-Switch Machine',
    switchPositions: 25,
    sixesCount: 6,
    twentiesCount: 20,
    sisMotions: PURPLE_SIS_MOTIONS,
    selfReciprocal: false,
  },
  parse(raw, errors) {
    let sixes = 1;
    let twenties = [1, 1, 1];
    let fast = 1;
    let middle = 2;
    let slow = 3;

    if (typeof raw.switches !== 'string') {
      errors.push(makeIssue('INVALID_SWITCHES', 'switches', 'switches must be a string'));
    } else {
      const s = raw.switches.trim().replace(/\s+/g, '');
      let m = s.match(/^(\d{1,2})-(\d{1,2}),(\d{1,2}),(\d{1,2})-([123]{2,3})$/);
      if (m) {
        sixes = Number(m[1]);
        twenties = [Number(m[2]), Number(m[3]), Number(m[4])];
        const mot = m[5].split('').map(Number);
        if (mot.length === 2) {
          if (mot[0] === mot[1]) {
            errors.push(makeIssue('DUPLICATE_MOTION_SPEED', 'switches', `Fast and middle switches cannot be identical ("${m[5]}")`));
          } else {
            fast = mot[0];
            middle = mot[1];
            slow = 6 - fast - middle;
          }
        } else if (new Set(mot).size !== 3) {
          errors.push(makeIssue('DUPLICATE_MOTION_SPEED', 'switches', `Motion order "${m[5]}" must be a permutation of 1, 2, 3`));
        } else {
          [fast, middle, slow] = mot;
        }
      } else {
        m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{1,2})-(\d{1,2})-([1-6])$/);
        if (!m) {
          errors.push(makeIssue('INVALID_SWITCH_FORMAT', 'switches', `Invalid PURPLE switches "${raw.switches}"`));
        } else {
          sixes = Number(m[1]);
          twenties = [Number(m[2]), Number(m[3]), Number(m[4])];
          [fast, middle, slow] = PURPLE_SIS_MOTIONS[Number(m[5])];
        }
      }
    }

    const plugCheck = validateAlphabetPermutation(
      typeof raw.plugboard === 'string' ? raw.plugboard.replace(/\s+/g, '') : raw.plugboard,
      { field: 'plugboard' },
    );
    if (!plugCheck.valid) errors.push(...plugCheck.errors);
    const full = plugCheck.valid ? plugCheck.value : PURPLE_DEFAULT_PLUGBOARD;

    return {
      switches: { sixes, twenties, fast, middle, slow },
      sixesAlphabet: full.slice(0, 6),
      twentiesAlphabet: full.slice(6),
    };
  },
  validate(cfg, errors) {
    if (!isPlainRecord(cfg.switches) || hasReservedKey(cfg.switches)) {
      errors.push(makeIssue('INVALID_SWITCHES', 'switches', 'switches must be a plain object'));
    } else {
      validateIntInRange(cfg.switches.sixes, 'switches.sixes', 1, 25, errors);
      if (!Array.isArray(cfg.switches.twenties) || cfg.switches.twenties.length !== 3) {
        errors.push(makeIssue('INVALID_TWENTIES_SWITCHES', 'switches.twenties', 'switches.twenties must contain 3 positions in 1..25'));
      } else {
        cfg.switches.twenties.forEach((v, i) => validateIntInRange(v, `switches.twenties[${i}]`, 1, 25, errors));
      }
      const fOk = validateIntInRange(cfg.switches.fast, 'switches.fast', 1, 3, errors);
      const mOk = validateIntInRange(cfg.switches.middle, 'switches.middle', 1, 3, errors);
      const sOk = validateIntInRange(cfg.switches.slow, 'switches.slow', 1, 3, errors);
      if (fOk && mOk && sOk && new Set([cfg.switches.fast, cfg.switches.middle, cfg.switches.slow]).size !== 3) {
        errors.push(makeIssue('DUPLICATE_MOTION_SPEED', 'switches', 'fast, middle, and slow must be a permutation of 1, 2, 3'));
      }
    }

    if (typeof cfg.sixesAlphabet !== 'string' || cfg.sixesAlphabet.length !== 6) {
      errors.push(makeIssue('INVALID_SPLIT_BOARD', 'sixesAlphabet', 'sixesAlphabet must contain exactly 6 uppercase A-Z letters'));
    }
    if (typeof cfg.twentiesAlphabet !== 'string' || cfg.twentiesAlphabet.length !== 20) {
      errors.push(makeIssue('INVALID_SPLIT_BOARD', 'twentiesAlphabet', 'twentiesAlphabet must contain exactly 20 uppercase A-Z letters'));
    }
    if (typeof cfg.sixesAlphabet === 'string' && typeof cfg.twentiesAlphabet === 'string') {
      const combined = cfg.sixesAlphabet + cfg.twentiesAlphabet;
      const perm = validateAlphabetPermutation(combined, { field: 'plugboard' });
      if (!perm.valid) errors.push(...perm.errors);
    }
  },
  serialize(cfg) {
    const sw = cfg.switches;
    return {
      switches: `${sw.sixes}-${sw.twenties.join(',')}-${sw.fast}${sw.middle}`,
      plugboard: `${cfg.sixesAlphabet}${cfg.twentiesAlphabet}`,
    };
  },
  describe(cfg) {
    const sw = cfg.switches;
    const roleFor = (n) => (sw.fast === n ? 'fast' : (sw.middle === n ? 'middle' : 'slow'));
    const sisEntry = Object.entries(PURPLE_SIS_MOTIONS).find(
      ([, arr]) => arr[0] === sw.fast && arr[1] === sw.middle && arr[2] === sw.slow,
    );
    const sisIndicator = sisEntry ? Number(sisEntry[0]) : 1;
    const switches = [
      { id: 'sixes', label: 'Sixes Switch', positions: 25, position: sw.sixes, role: 'always', channels: 6 },
      { id: 'twenties-1', label: 'Twenties #1', positions: 25, position: sw.twenties[0], role: roleFor(1), channels: 20 },
      { id: 'twenties-2', label: 'Twenties #2', positions: 25, position: sw.twenties[1], role: roleFor(2), channels: 20 },
      { id: 'twenties-3', label: 'Twenties #3', positions: 25, position: sw.twenties[2], role: roleFor(3), channels: 20 },
    ];
    return buildSteppingSwitchSplitVisual({
      opId: 'purple',
      machineType: 'Type 97 PURPLE',
      switches,
      motion: { fast: sw.fast, middle: sw.middle, slow: sw.slow, sisIndicator },
      splitBoard: {
        sixes: [...cfg.sixesAlphabet],
        twenties: [...cfg.twentiesAlphabet],
        fullAlphabet: `${cfg.sixesAlphabet}${cfg.twentiesAlphabet}`,
      },
      summary: `Sixes ${sw.sixes} | Twenties ${sw.twenties.join(',')} (F:${sw.fast} M:${sw.middle} S:${sw.slow}, SIS-${sisIndicator}) | 6-bank ${cfg.sixesAlphabet}`,
    });
  },
});

// ============================================================================
// Primitive 4 Contracts: Cylinder / Strip / Disk Arrangement Panel
// ============================================================================

const jeffersonContract = makeContract({
  opId: 'jefferson',
  primitive: PANEL_PRIMITIVES.CYLINDER_STRIP_DISK.id,
  paramKeys: ['key', 'disks', 'offset'],
  defaults: {
    key: JEFFERSON_DEFAULT_ORDER,
    disks: JEFFERSON_DEFAULT_DISKS,
    offset: 6,
  },
  spec: {
    machineType: 'Jefferson / Bazeries Wheel Cylinder',
    layout: 'cylinder',
    offsetRange: Object.freeze([-25, 25]),
    alphabetSize: 26,
  },
  parse(raw, errors) {
    const diskLines = typeof raw.disks === 'string'
      ? raw.disks.split(/[\r\n,;]+/).map((s) => s.trim()).filter(Boolean)
      : [];
    if (diskLines.length === 0) {
      errors.push(makeIssue('EMPTY_DISKS', 'disks', 'Jefferson requires at least 1 disk permutation'));
    }
    const disks = diskLines.map((line, i) => {
      const check = validateAlphabetPermutation(line, { field: `disks[${i}]` });
      if (!check.valid) errors.push(...check.errors);
      return check.value;
    });

    const order = [];
    if (typeof raw.key !== 'string' || !raw.key.trim()) {
      errors.push(makeIssue('EMPTY_ORDER', 'key', 'Jefferson disk order key cannot be empty'));
    } else {
      const parts = raw.key.trim().split(/[\s,;]+/).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        if (!/^\d+$/.test(parts[i])) {
          errors.push(makeIssue('INVALID_DISK_INDEX', `key[${i}]`, `Disk index "${parts[i]}" must be a positive integer`));
          continue;
        }
        order.push(Number(parts[i]));
      }
    }

    const offset = parseIntStrict(raw.offset, 'offset', -25, 25, errors) ?? 0;

    return { disks, order, offset };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.disks) || cfg.disks.length === 0) {
      errors.push(makeIssue('EMPTY_DISKS', 'disks', 'disks must be a non-empty array of 26-letter permutations'));
    } else {
      cfg.disks.forEach((d, i) => {
        const check = validateAlphabetPermutation(d, { field: `disks[${i}]` });
        if (!check.valid) errors.push(...check.errors);
      });
    }
    const maxDisk = Array.isArray(cfg.disks) ? cfg.disks.length : 0;
    if (!Array.isArray(cfg.order) || cfg.order.length === 0) {
      errors.push(makeIssue('EMPTY_ORDER', 'order', 'order must be a non-empty array of distinct disk indices'));
    } else {
      const seen = new Set();
      cfg.order.forEach((n, i) => {
        if (validateIntInRange(n, `order[${i}]`, 1, Math.max(1, maxDisk), errors)) {
          if (seen.has(n)) {
            errors.push(makeIssue('DUPLICATE_DISK_INDEX', `order[${i}]`, `Disk #${n} is mounted more than once`));
          }
          seen.add(n);
        }
      });
    }
    validateIntInRange(cfg.offset, 'offset', -25, 25, errors);
  },
  serialize(cfg) {
    return {
      key: cfg.order.join(','),
      disks: cfg.disks.join('\n'),
      offset: cfg.offset,
    };
  },
  describe(cfg) {
    const activeSlotMap = new Map(cfg.order.map((diskNum, slotIdx) => [diskNum, slotIdx + 1]));
    const tracks = cfg.disks.map((alphabet, i) => ({
      index: i + 1,
      id: `D${i + 1}`,
      label: `Disk #${i + 1}`,
      alphabet,
      role: activeSlotMap.has(i + 1) ? 'mounted' : 'spare',
      activeSlot: activeSlotMap.get(i + 1) ?? null,
    }));
    return buildCylinderStripDiskVisual({
      opId: 'jefferson',
      machineType: 'Jefferson Cylinder',
      layout: 'cylinder',
      tracks,
      order: [...cfg.order],
      alignment: { offset: cfg.offset, blockSize: cfg.order.length },
      stepping: null,
      summary: `${cfg.order.length}/${cfg.disks.length} disks mounted [${cfg.order.join(',')}] | Offset ${cfg.offset >= 0 ? '+' : ''}${cfg.offset}`,
    });
  },
});

const m138aContract = makeContract({
  opId: 'm138a',
  primitive: PANEL_PRIMITIVES.CYLINDER_STRIP_DISK.id,
  paramKeys: ['order', 'offset', 'strips', 'group5'],
  defaults: {
    order: M138A_DEFAULT_ORDER,
    offset: 5,
    strips: M138A_DEFAULT_STRIPS,
    group5: false,
  },
  spec: {
    machineType: 'US Army M-138-A / CSP-845 Strip Cipher',
    layout: 'strip-board',
    offsetRange: Object.freeze([1, 25]),
    alphabetSize: 26,
  },
  parse(raw, errors) {
    const stripLines = typeof raw.strips === 'string'
      ? raw.strips.split(/[\r\n;]+/).map((l) => l.trim()).filter(Boolean)
      : [];
    if (stripLines.length === 0) {
      errors.push(makeIssue('EMPTY_STRIPS', 'strips', 'M-138-A requires at least 1 strip alphabet'));
    }
    const strips = stripLines.map((line, i) => {
      const stripped = line.replace(/^[A-Za-z0-9_-]{1,5}\s*[:|]\s*/, '').toUpperCase().replace(/\s+/g, '');
      const alpha = stripped.length === 52 && stripped.slice(0, 26) === stripped.slice(26)
        ? stripped.slice(0, 26)
        : stripped;
      const check = validateAlphabetPermutation(alpha, { field: `strips[${i}]` });
      if (!check.valid) errors.push(...check.errors);
      return check.value;
    });

    const order = [];
    if (typeof raw.order !== 'string' || !raw.order.trim()) {
      errors.push(makeIssue('EMPTY_ORDER', 'order', 'M-138-A strip order cannot be empty'));
    } else {
      const toks = raw.order.trim().split(/[\s,;]+/).filter(Boolean);
      for (let i = 0; i < toks.length; i++) {
        const up = toks[i].toUpperCase();
        let num = null;
        if (/^\d+$/.test(up)) num = Number(up);
        else if (/^[B-Z](\d{1,2})$/.test(up)) num = Number(up.slice(1));
        if (num === null || !Number.isInteger(num)) {
          errors.push(makeIssue('INVALID_STRIP_INDEX', `order[${i}]`, `Invalid M-138-A strip identifier "${toks[i]}"`));
        } else {
          order.push(num);
        }
      }
    }

    const offset = parseIntStrict(raw.offset, 'offset', 1, 25, errors) ?? 5;
    const group5 = parseBoolStrict(raw.group5, 'group5', errors);

    return { strips, order, offset, group5 };
  },
  validate(cfg, errors) {
    if (!Array.isArray(cfg.strips) || cfg.strips.length === 0) {
      errors.push(makeIssue('EMPTY_STRIPS', 'strips', 'strips must be a non-empty array of 26-letter permutations'));
    } else {
      cfg.strips.forEach((s, i) => {
        const check = validateAlphabetPermutation(s, { field: `strips[${i}]` });
        if (!check.valid) errors.push(...check.errors);
      });
    }
    const maxStrip = Array.isArray(cfg.strips) ? cfg.strips.length : 0;
    if (!Array.isArray(cfg.order) || cfg.order.length === 0) {
      errors.push(makeIssue('EMPTY_ORDER', 'order', 'order must be a non-empty array of distinct strip numbers'));
    } else {
      const seen = new Set();
      cfg.order.forEach((n, i) => {
        if (validateIntInRange(n, `order[${i}]`, 1, Math.max(1, maxStrip), errors)) {
          if (seen.has(n)) {
            errors.push(makeIssue('DUPLICATE_STRIP_INDEX', `order[${i}]`, `Strip #${n} cannot be placed in two slots`));
          }
          seen.add(n);
        }
      });
    }
    validateIntInRange(cfg.offset, 'offset', 1, 25, errors);
    if (typeof cfg.group5 !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'group5', 'group5 must be a boolean'));
    }
  },
  serialize(cfg) {
    return {
      order: cfg.order.join(','),
      offset: cfg.offset,
      strips: cfg.strips.join('\n'),
      group5: cfg.group5,
    };
  },
  describe(cfg) {
    const slotMap = new Map(cfg.order.map((stripNum, idx) => [stripNum, idx + 1]));
    const tracks = cfg.strips.map((alphabet, i) => ({
      index: i + 1,
      id: `S${String(i + 1).padStart(2, '0')}`,
      label: `Strip #${i + 1}`,
      alphabet,
      role: slotMap.has(i + 1) ? 'slotted' : 'unused',
      activeSlot: slotMap.get(i + 1) ?? null,
    }));
    return buildCylinderStripDiskVisual({
      opId: 'm138a',
      machineType: 'M-138-A Strip Board',
      layout: 'strip-board',
      tracks,
      order: [...cfg.order],
      alignment: { offset: cfg.offset, group5: cfg.group5, activeSlots: cfg.order.length },
      stepping: null,
      summary: `${cfg.order.length}/${cfg.strips.length} strips slotted | Column offset +${cfg.offset} | Group5 ${cfg.group5 ? 'ON' : 'OFF'}`,
    });
  },
});

const kryhaContract = makeContract({
  opId: 'kryha',
  primitive: PANEL_PRIMITIVES.CYLINDER_STRIP_DISK.id,
  paramKeys: ['outer', 'inner', 'sectors', 'startShift', 'startSector', 'stepBefore'],
  defaults: {
    outer: AZ,
    inner: AZ,
    sectors: KRYHA_DEFAULT_SECTORS,
    startShift: 0,
    startSector: 1,
    stepBefore: false,
  },
  spec: {
    machineType: 'Kryha Standard / Liliput Mechanical Cipher Disk',
    layout: 'concentric-stepped-disk',
    sectorStepRange: Object.freeze([1, 25]),
    shiftRange: Object.freeze([0, 25]),
  },
  parse(raw, errors) {
    const outerCheck = validateAlphabetPermutation(raw.outer, { field: 'outer' });
    if (!outerCheck.valid) errors.push(...outerCheck.errors);
    const innerCheck = validateAlphabetPermutation(raw.inner, { field: 'inner' });
    if (!innerCheck.valid) errors.push(...innerCheck.errors);

    const sectors = [];
    if (typeof raw.sectors !== 'string' || !raw.sectors.trim()) {
      errors.push(makeIssue('EMPTY_SECTORS', 'sectors', 'Kryha sectors cannot be empty'));
    } else {
      const toks = raw.sectors.trim().split(/[\s,;]+/).filter(Boolean);
      for (let i = 0; i < toks.length; i++) {
        const v = parseIntStrict(toks[i], `sectors[${i}]`, 1, 25, errors);
        if (v !== null) sectors.push(v);
      }
    }

    const startShift = parseIntStrict(raw.startShift, 'startShift', 0, 25, errors) ?? 0;
    const maxSec = Math.max(1, sectors.length);
    const startSector = parseIntStrict(raw.startSector, 'startSector', 1, maxSec, errors) ?? 1;
    const stepBefore = parseBoolStrict(raw.stepBefore, 'stepBefore', errors);

    return {
      outer: outerCheck.value,
      inner: innerCheck.value,
      sectors,
      startShift,
      startSector,
      stepBefore,
    };
  },
  validate(cfg, errors) {
    const outerCheck = validateAlphabetPermutation(cfg.outer, { field: 'outer' });
    if (!outerCheck.valid) errors.push(...outerCheck.errors);
    const innerCheck = validateAlphabetPermutation(cfg.inner, { field: 'inner' });
    if (!innerCheck.valid) errors.push(...innerCheck.errors);

    if (!Array.isArray(cfg.sectors) || cfg.sectors.length === 0) {
      errors.push(makeIssue('EMPTY_SECTORS', 'sectors', 'sectors must be a non-empty array of integers in 1..25'));
    } else {
      cfg.sectors.forEach((s, i) => validateIntInRange(s, `sectors[${i}]`, 1, 25, errors));
    }
    validateIntInRange(cfg.startShift, 'startShift', 0, 25, errors);
    const maxSec = Array.isArray(cfg.sectors) && cfg.sectors.length > 0 ? cfg.sectors.length : 1;
    validateIntInRange(cfg.startSector, 'startSector', 1, maxSec, errors);
    if (typeof cfg.stepBefore !== 'boolean') {
      errors.push(makeIssue('INVALID_BOOLEAN', 'stepBefore', 'stepBefore must be a boolean'));
    }
  },
  serialize(cfg) {
    return {
      outer: cfg.outer,
      inner: cfg.inner,
      sectors: cfg.sectors.join(','),
      startShift: cfg.startShift,
      startSector: cfg.startSector,
      stepBefore: cfg.stepBefore,
    };
  },
  describe(cfg) {
    const sum = cfg.sectors.reduce((a, b) => a + b, 0);
    const cyclePeriod = cfg.sectors.length * (26 / gcd(sum % 26, 26));
    const alignedInner = cfg.inner.slice(cfg.startShift) + cfg.inner.slice(0, cfg.startShift);
    return buildCylinderStripDiskVisual({
      opId: 'kryha',
      machineType: 'Kryha Stepped Cipher Disk',
      layout: 'concentric-stepped-disk',
      tracks: [
        { index: 1, id: 'outer', label: 'Outer Ring (Plaintext)', alphabet: cfg.outer, role: 'outer-fixed' },
        { index: 2, id: 'inner', label: 'Inner Ring (Ciphertext)', alphabet: cfg.inner, role: 'inner-stepping' },
      ],
      order: null,
      alignment: {
        startShift: cfg.startShift,
        alignedOuter: cfg.outer,
        alignedInner,
        anchorPair: `${cfg.outer[0]}->${alignedInner[0]}`,
      },
      stepping: {
        kind: 'irregular-sector-wheel',
        sectorCount: cfg.sectors.length,
        sectors: [...cfg.sectors],
        startSector: cfg.startSector,
        stepBefore: cfg.stepBefore,
        cyclePeriod,
      },
      summary: `${cfg.sectors.length} sectors (period ${cyclePeriod}) | Shift ${cfg.startShift} | Sector #${cfg.startSector} | ${cfg.stepBefore ? 'Step-Before' : 'Step-After'}`,
    });
  },
});

const albertiContract = makeContract({
  opId: 'alberti',
  primitive: PANEL_PRIMITIVES.CYLINDER_STRIP_DISK.id,
  paramKeys: ['cipherAlphabet', 'initialShift', 'periodicShift', 'period'],
  defaults: {
    cipherAlphabet: ALBERTI_DEFAULT_CIPHER,
    initialShift: 0,
    periodicShift: 0,
    period: 1,
  },
  spec: {
    machineType: 'Alberti Concentric Cipher Disk (1467)',
    layout: 'concentric-disk',
    outerAlphabet: AZ,
    shiftRange: Object.freeze([-25, 25]),
    periodRange: Object.freeze([1, 10000]),
  },
  parse(raw, errors) {
    const alphaCheck = validateAlphabetPermutation(raw.cipherAlphabet, { field: 'cipherAlphabet' });
    if (!alphaCheck.valid) errors.push(...alphaCheck.errors);
    const initialShift = parseIntStrict(raw.initialShift, 'initialShift', -25, 25, errors) ?? 0;
    const periodicShift = parseIntStrict(raw.periodicShift, 'periodicShift', -25, 25, errors) ?? 0;
    const period = parseIntStrict(raw.period, 'period', 1, 10000, errors) ?? 1;

    return {
      cipherAlphabet: alphaCheck.value,
      initialShift,
      periodicShift,
      period,
    };
  },
  validate(cfg, errors) {
    const alphaCheck = validateAlphabetPermutation(cfg.cipherAlphabet, { field: 'cipherAlphabet' });
    if (!alphaCheck.valid) errors.push(...alphaCheck.errors);
    validateIntInRange(cfg.initialShift, 'initialShift', -25, 25, errors);
    validateIntInRange(cfg.periodicShift, 'periodicShift', -25, 25, errors);
    validateIntInRange(cfg.period, 'period', 1, 10000, errors);
  },
  serialize(cfg) {
    return {
      cipherAlphabet: cfg.cipherAlphabet,
      initialShift: cfg.initialShift,
      periodicShift: cfg.periodicShift,
      period: cfg.period,
    };
  },
  describe(cfg) {
    const normShift = ((cfg.initialShift % 26) + 26) % 26;
    const alignedInner = cfg.cipherAlphabet.slice(normShift) + cfg.cipherAlphabet.slice(0, normShift);
    const cyclePeriod = cfg.periodicShift === 0
      ? 1
      : cfg.period * (26 / gcd(Math.abs(cfg.periodicShift) % 26, 26));
    return buildCylinderStripDiskVisual({
      opId: 'alberti',
      machineType: 'Alberti Cipher Disk',
      layout: 'concentric-disk',
      tracks: [
        { index: 1, id: 'outer', label: 'Outer Stationary Disk', alphabet: AZ, role: 'outer-fixed' },
        { index: 2, id: 'inner', label: 'Inner Movable Disk', alphabet: cfg.cipherAlphabet, role: 'inner-movable' },
      ],
      order: null,
      alignment: {
        initialShift: cfg.initialShift,
        normalizedShift: normShift,
        alignedOuter: AZ,
        alignedInner,
        anchorPair: `A->${alignedInner[0]}`,
      },
      stepping: {
        kind: cfg.periodicShift === 0 ? 'stationary' : 'periodic-rotation',
        periodicShift: cfg.periodicShift,
        period: cfg.period,
        cyclePeriod,
      },
      summary: `A->${alignedInner[0]} (shift ${cfg.initialShift}) | ${cfg.periodicShift === 0 ? 'Monoalphabetic' : `Rotate ${cfg.periodicShift >= 0 ? '+' : ''}${cfg.periodicShift} every ${cfg.period}`}`,
    });
  },
});

const chaocipherContract = makeContract({
  opId: 'chaocipher',
  primitive: PANEL_PRIMITIVES.CYLINDER_STRIP_DISK.id,
  paramKeys: ['left', 'right'],
  defaults: {
    left: CHAOCIPHER_DEFAULT_LEFT,
    right: CHAOCIPHER_DEFAULT_RIGHT,
  },
  spec: {
    machineType: 'Chaocipher Dual Dynamic Disks (Byrne 1918)',
    layout: 'dual-dynamic-disk',
    zenithIndex: 0,
    nadirIndex: 13,
    alphabetSize: 26,
  },
  parse(raw, errors) {
    const leftCheck = validateAlphabetPermutation(raw.left, { field: 'left' });
    if (!leftCheck.valid) errors.push(...leftCheck.errors);
    const rightCheck = validateAlphabetPermutation(raw.right, { field: 'right' });
    if (!rightCheck.valid) errors.push(...rightCheck.errors);
    return { left: leftCheck.value, right: rightCheck.value };
  },
  validate(cfg, errors) {
    const leftCheck = validateAlphabetPermutation(cfg.left, { field: 'left' });
    if (!leftCheck.valid) errors.push(...leftCheck.errors);
    const rightCheck = validateAlphabetPermutation(cfg.right, { field: 'right' });
    if (!rightCheck.valid) errors.push(...rightCheck.errors);
  },
  serialize(cfg) {
    return {
      left: cfg.left,
      right: cfg.right,
    };
  },
  describe(cfg) {
    return buildCylinderStripDiskVisual({
      opId: 'chaocipher',
      machineType: 'Chaocipher Dual Disks',
      layout: 'dual-dynamic-disk',
      tracks: [
        { index: 1, id: 'left', label: 'Left Disk (Ciphertext)', alphabet: cfg.left, role: 'ciphertext-dynamic' },
        { index: 2, id: 'right', label: 'Right Disk (Plaintext)', alphabet: cfg.right, role: 'plaintext-dynamic' },
      ],
      order: null,
      alignment: {
        zenithIndex: 0,
        nadirIndex: 13,
        zenithPair: `${cfg.right[0]}->${cfg.left[0]}`,
        nadirPair: `${cfg.right[13]}->${cfg.left[13]}`,
      },
      stepping: {
        kind: 'zenith-nadir-dynamic-permutation',
        zenithPosition: 1,
        nadirPosition: 14,
      },
      summary: `Zenith ${cfg.right[0]}->${cfg.left[0]} | Nadir ${cfg.right[13]}->${cfg.left[13]} | Dynamic per-letter permute`,
    });
  },
});

// ============================================================================
// Unified Contract Registry & Top-Level Helpers (Exactly 19 Ops)
// ============================================================================

export const ROTOR_MACHINE_CONTRACTS = Object.freeze({
  // Primitive 1: Multi-rotor selector + ring/window + reflector + plugboard (8 ops)
  enigma: enigmaContract,
  enigmaCC: enigmaCCContract,
  typex: typexContract,
  sigaba: sigabaContract,
  fialka: fialkaContract,
  kl7: kl7Contract,
  nema: nemaContract,
  hebern: hebernContract,

  // Primitive 2: Pin-wheel / cam-wheel panel (5 ops)
  lorenz: lorenzContract,
  colossus: colossusContract,
  m209: m209Contract,
  cx52: cx52Contract,
  sg41: sg41Contract,

  // Primitive 3: Stepping switch & 6-20 split board (1 op)
  purple: purpleContract,

  // Primitive 4: Cylinder / strip / disk arrangement panel (5 ops)
  jefferson: jeffersonContract,
  m138a: m138aContract,
  kryha: kryhaContract,
  alberti: albertiContract,
  chaocipher: chaocipherContract,
});

export const ROTOR_MACHINE_OP_IDS = Object.freeze(Object.keys(ROTOR_MACHINE_CONTRACTS));

export function hasRotorMachineContract(opId) {
  return typeof opId === 'string' && own(ROTOR_MACHINE_CONTRACTS, opId);
}

export function getRotorMachineContract(opId) {
  if (!hasRotorMachineContract(opId)) {
    throw rotorMachineError('UNKNOWN_OP', 'opId', `No rotor/mechanical machine contract registered for "${opId}"`);
  }
  return ROTOR_MACHINE_CONTRACTS[opId];
}

export function parseMachineParams(opId, rawParams = {}) {
  return getRotorMachineContract(opId).parseParams(rawParams);
}

export function validateMachineConfig(opId, config) {
  return getRotorMachineContract(opId).validateConfig(config);
}

export function serializeMachineParams(opId, config) {
  return getRotorMachineContract(opId).serializeParams(config);
}

export function describeMachineVisualState(opId, config) {
  return getRotorMachineContract(opId).describeVisualState(config);
}
