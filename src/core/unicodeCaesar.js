/**
 * Multilingual Caesar permutation, protocol v1 (not a modern security scheme).
 * Unicode 17.0.0 UCD Script / General_Category, UAX #24 and #44:
 * https://www.unicode.org/Public/17.0.0/ucd/
 * Rings use code point order, NOT locale collation. Marks are preserved verbatim.
 * Generated fixed data avoids host Unicode-version-dependent ciphertext.
 */
import { LETTER_RINGS, LETTER_RANGES, UNICODE_VERSION } from './unicodeCaesarData.generated.js';

export { UNICODE_VERSION };
export const MAX_TEXT_UNITS = 1048576;
export const MAX_ALPHABET_UNITS = 65536;
export const UNICODE_SCRIPTS = Object.freeze([...new Set(LETTER_RINGS.map(ring => ring.id.split(':')[0]))].sort());

const HAN_BMP_START = 0x4E00;
const HAN_BMP_END = 0x9FFF;
const HAN_BMP_SIZE = HAN_BMP_END - HAN_BMP_START + 1; // 20,992 contiguous Han:Lo code points (Unicode 17.0.0)

// Explicit, single-code-point alphabets. No folding of accents, final forms,
// ligatures, voiced/small kana or decomposed sequences: folding loses information.
const definitions = [
  ['zh', '中文汉字 / Han 全量 · Unicode 码位序', []],
  ['zh_bmp', '中文常用基本汉字 / Han BMP · 20,992 (U+4E00–U+9FFF)', []],
  ['en', '基础拉丁 / English · 26', ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz']],
  ['es', '西班牙语 / Español · 27', ['ABCDEFGHIJKLMNÑOPQRSTUVWXYZ', 'abcdefghijklmnñopqrstuvwxyz']],
  ['tr', '土耳其语 / Türkçe · 29', ['ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ', 'abcçdefgğhıijklmnoöprsştuüvyz']],
  ['ru', '俄语 / Русский · 33', ['АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ', 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя']],
  ['uk', '乌克兰语 / Українська · 33', ['АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ', 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя']],
  ['el', '希腊语 / Ελληνικά · 24', ['ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ', 'αβγδεζηθικλμνξοπρστυφχψω']],
  ['ar', '阿拉伯语 / العربية · 28', ['ابتثجحخدذرزسشصضطظعغفقكلمنهوي']],
  ['he', '希伯来语 / עברית · 22', ['אבגדהוזחטיכלמנסעפצקרשת']],
  ['fa', '波斯语 / فارسی · 32', ['ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی']],
  ['ja', '日语基本假名 / 日本語 · 46 + 46', ['あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん', 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン']],
];
export const LANGUAGE_ALPHABETS = Object.freeze(definitions.map(([id, label, rings]) =>
  Object.freeze({ id, label, rings: Object.freeze(rings) })));

function fail(code, message) {
  const error = new Error(message);
  error.code = `UNICODE_CAESAR_${code}`;
  throw error;
}

function validText(text, max, field) {
  if (typeof text !== 'string') fail('TYPE', `${field}: expected text / 必须为文本`);
  if (text.length > max) fail('LIMIT', `${field}: limit / 上限 ${max} UTF-16 units`);
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    if (cp >= 0xD800 && cp <= 0xDBFF) {
      const next = text.charCodeAt(++i);
      if (!(next >= 0xDC00 && next <= 0xDFFF)) fail('SURROGATE', `${field}: unpaired surrogate / 孤立代理项`);
    } else if (cp >= 0xDC00 && cp <= 0xDFFF) fail('SURROGATE', `${field}: unpaired surrogate / 孤立代理项`);
  }
}

function parseShift(value = 3) {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) fail('SHIFT', 'shift: expected a safe integer / 必须为安全整数');
    return BigInt(value);
  }
  if (typeof value === 'string' && value.length <= 1024 && /^[+-]?\d+$/.test(value)) return BigInt(value);
  fail('SHIFT', 'shift: expected a decimal integer (max 1024 characters) / 必须为十进制整数（最多1024字符）');
}

function compileRings(rings) {
  const index = new Map();
  const arrays = rings.map(ring => [...ring]);
  for (const chars of arrays) {
    if (chars.length < 2) fail('ALPHABET', 'Each ring needs at least 2 code points / 每环至少2个码点');
    for (let i = 0; i < chars.length; i++) {
      if (index.has(chars[i])) fail('DUPLICATE', 'Duplicate or overlapping alphabet character / 字母表字符重复或跨环重叠');
      index.set(chars[i], { chars, position: i });
    }
  }
  if (!arrays.length) fail('ALPHABET', 'Provide at least one alphabet ring / 请提供至少一个字符环');
  return index;
}

const languageIndexes = new Map();
function selectIndex(mode, params) {
  if (mode === 'custom') {
    const alphabet = params.alphabet ?? '';
    validText(alphabet, MAX_ALPHABET_UNITS, 'alphabet');
    // Lines are independent rings; whitespace inside a nonempty line is data.
    return compileRings(alphabet.split(/\r\n|\r|\n/).filter(line => line.length));
  }
  const id = params.language ?? 'en';
  const entry = LANGUAGE_ALPHABETS.find(item => item.id === id);
  if (!entry) fail('LANGUAGE', 'Unknown language preset / 未知语言预设');
  if (id === 'zh' || id === 'zh_bmp') return null; // Reuse fixed Han ranges / BMP arithmetic without expanding a large map.
  if (!languageIndexes.has(id)) languageIndexes.set(id, compileRings(entry.rings));
  return languageIndexes.get(id);
}

function unicodeRange(cp) {
  let lo = 0, hi = LETTER_RANGES.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const range = LETTER_RANGES[mid];
    if (cp < range[0]) hi = mid - 1;
    else if (cp > range[1]) lo = mid + 1;
    else return range;
  }
  return null;
}

function ringCodePoint(ring, position) {
  let lo = 0, hi = ring.ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const range = ring.ranges[mid];
    if (position < range[2]) hi = mid - 1;
    else if (position > range[2] + range[1] - range[0]) lo = mid + 1;
    else return range[0] + position - range[2];
  }
  fail('DATA', 'Invalid Unicode ring data / Unicode环数据损坏');
}

/** direction = 1 (encode) or -1 (decode); params are not mutated. O(n log r). */
export function unicodeCaesar(text, params = {}, direction = 1) {
  validText(text, MAX_TEXT_UNITS, 'text');
  if (!params || typeof params !== 'object' || Array.isArray(params)) fail('PARAMS', 'Expected parameters object / 参数必须为对象');
  if (direction !== 1 && direction !== -1) fail('DIRECTION', 'direction must be 1 or -1 / 方向必须为1或-1');
  const mode = params.mode ?? 'unicode';
  if (!['unicode', 'language', 'custom'].includes(mode)) fail('MODE', 'Unknown alphabet mode / 未知字母表模式');
  const shift = parseShift(params.shift) * BigInt(direction);
  const index = mode === 'unicode' ? null : selectIndex(mode, params);
  const isZhBmp = mode === 'language' && params.language === 'zh_bmp';
  const script = mode === 'unicode' ? (params.script ?? 'all') : params.language === 'zh' ? 'Han' : 'all';
  if (mode === 'unicode' && script !== 'all' && !UNICODE_SCRIPTS.includes(script)) fail('SCRIPT', 'Unknown Unicode script / 未知Unicode文字系统');
  const shifts = new Map();
  function delta(size) {
    if (!shifts.has(size)) shifts.set(size, Number((shift % BigInt(size) + BigInt(size)) % BigInt(size)));
    return shifts.get(size);
  }
  const output = [];
  for (const char of text) {
    if (isZhBmp) {
      const cp = char.codePointAt(0);
      if (cp < HAN_BMP_START || cp > HAN_BMP_END) { output.push(char); continue; }
      output.push(String.fromCodePoint(HAN_BMP_START + (cp - HAN_BMP_START + delta(HAN_BMP_SIZE)) % HAN_BMP_SIZE));
    } else if (index) {
      const found = index.get(char);
      output.push(found ? found.chars[(found.position + delta(found.chars.length)) % found.chars.length] : char);
    } else {
      const cp = char.codePointAt(0);
      const range = unicodeRange(cp);
      if (!range) { output.push(char); continue; }
      const ring = LETTER_RINGS[range[2]];
      if (script !== 'all' && !ring.id.startsWith(script + ':')) { output.push(char); continue; }
      const position = (range[3] + cp - range[0] + delta(ring.size)) % ring.size;
      output.push(String.fromCodePoint(ringCodePoint(ring, position)));
    }
  }
  return output.join('');
}

export const unicodeCaesarEncode = (text, params) => unicodeCaesar(text, params, 1);
export const unicodeCaesarDecode = (text, params) => unicodeCaesar(text, params, -1);
