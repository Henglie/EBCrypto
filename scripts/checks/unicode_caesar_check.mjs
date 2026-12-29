import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { unicodeCaesarEncode as enc, unicodeCaesarDecode as dec, LANGUAGE_ALPHABETS, MAX_TEXT_UNITS, MAX_ALPHABET_UNITS } from '../../src/core/unicodeCaesar.js';
import { LETTER_RINGS, LETTER_RANGES } from '../../src/core/unicodeCaesarData.generated.js';
import { getOp, defaultParams } from '../../src/core/registry.js';
import '../../src/core/unicodeCaesarOp.js';
import zh from '../../src/i18n/zh.js';
import en from '../../src/i18n/en.js';
import eduZh from '../../src/core/edu/edu-unicode-caesar.js';
import eduEn from '../../src/core/edu-en/edu-unicode-caesar.en.js';

const results = [];
function test(name, run) {
  try { run(); results.push({ name, verdict: 'PASS' }); }
  catch (error) { results.push({ name, verdict: 'FAIL', error: error.message }); }
}
const vectors = [
  ['ASCII explicit boundary', 'XYZ xyz', { shift: '3' }, 'ABC abc'],
  ['Russian alphabetical order', 'ЕЁЯ', { mode: 'language', language: 'ru', shift: 1 }, 'ЁЖА'],
  ['Japanese basic kana', 'あんアン', { mode: 'language', language: 'ja', shift: 1 }, 'いあイア'],
  ['Arabic basic order', 'اي', { mode: 'language', language: 'ar', shift: 1 }, 'با'],
  ['Spanish Ñ placement', 'NÑZ nñz', { mode: 'language', language: 'es', shift: 1 }, 'ÑOA ñoa'],
  ['Turkish dotted/dotless', 'IİZ ıiz', { mode: 'language', language: 'tr', shift: 1 }, 'İJA ija'],
  ['Custom disjoint rings', '丙γ', { mode: 'custom', alphabet: '甲乙丙\r\nαβγ', shift: 1 }, '甲α'],
  ['Custom space is data', 'a b', { mode: 'custom', alphabet: 'a b', shift: 1 }, ' ba'],
  ['Combining marks unchanged', 'a\u0301 1!\n😀', { shift: 1 }, 'b\u0301 1!\n😀'],
  ['Negative shift', 'Ab', { shift: -1 }, 'Za'],
  ['Chinese-only preset', '中文𠀀 Abあ', { mode: 'language', language: 'zh', shift: 1 }, '丮斈𠀁 Abあ'],
  ['Chinese BMP preset wrap & ext passthrough', '一鿿中文𠀀 Abあ', { mode: 'language', language: 'zh_bmp', shift: 1 }, '丁一丮斈𠀀 Abあ'],
  ['Chinese BMP negative wrap', '一鿿𠀀', { mode: 'language', language: 'zh_bmp', shift: -1 }, '鿿鿾𠀀'],
  ['Script dropdown restricts domain', 'Aあア', { script: 'Hiragana', shift: 1 }, 'Aぃア'],
  ['Big decimal shift', 'Az', { shift: '2600000000000000000000000000000000000001' }, 'Ba'],
];
for (const [name, input, params, output] of vectors) test(name, () => {
  assert.equal(enc(input, params), output);
  assert.equal(dec(output, params), input);
  assert.equal(dec(enc(input, params), params), input);
});
test('Every Unicode ring: exact successor/predecessor, period, supplementary characters', () => {
  let count = 0;
  for (const ring of LETTER_RINGS) {
    const chars = ring.ranges.flatMap(([start, end]) => Array.from({ length: end - start + 1 }, (_, i) => String.fromCodePoint(start + i)));
    assert.equal(chars.length, ring.size);
    const text = chars.join('');
    assert.equal(enc(text, { shift: 1 }), chars.slice(1).concat(chars[0]).join(''), ring.id);
    assert.equal(enc(text, { shift: -1 }), chars.slice(-1).concat(chars.slice(0, -1)).join(''), ring.id);
    assert.equal(enc(text, { shift: ring.size }), text, ring.id);
    assert.equal(dec(enc(text, { shift: '900719925474099312345' }), { shift: '900719925474099312345' }), text, ring.id);
    count += chars.length;
  }
  assert.equal(count, 145672);
});
test('Unicode range map: sorted disjoint and complete indexes', () => {
  let previous = -1, count = 0;
  for (const [start, end, ringIndex, offset] of LETTER_RANGES) {
    assert(start > previous && end >= start);
    assert.deepEqual(LETTER_RINGS[ringIndex].ranges.find(range => range[0] === start), [start, end, offset]);
    count += end - start + 1; previous = end;
  }
  assert.equal(count, 145672);
});
for (const preset of LANGUAGE_ALPHABETS) test(`Language ${preset.id}: all letters, wrap and excluded characters`, () => {
  if (preset.id === 'zh') { assert.equal(enc('中文A', { mode: 'language', language: 'zh', shift: 1 }), '丮斈A'); return; }
  if (preset.id === 'zh_bmp') {
    const bmp = Array.from({ length: 20992 }, (_, i) => String.fromCodePoint(0x4E00 + i));
    const text = bmp.join('');
    assert.equal(enc(text, { mode: 'language', language: 'zh_bmp', shift: 1 }), bmp.slice(1).concat(bmp[0]).join(''));
    assert.equal(enc(text, { mode: 'language', language: 'zh_bmp', shift: -1 }), bmp.slice(-1).concat(bmp.slice(0, -1)).join(''));
    assert.equal(enc(text, { mode: 'language', language: 'zh_bmp', shift: 20992 }), text);
    assert.equal(enc('𠀀Aあ1!', { mode: 'language', language: 'zh_bmp', shift: 12345 }), '𠀀Aあ1!');
    assert.equal(dec(enc(text, { mode: 'language', language: 'zh_bmp', shift: '900719925474099312345' }), { mode: 'language', language: 'zh_bmp', shift: '900719925474099312345' }), text);
    return;
  }
  for (const str of preset.rings) {
    const chars = [...str];
    assert.equal(enc(str, { mode: 'language', language: preset.id, shift: 1 }), chars.slice(1).concat(chars[0]).join(''));
    assert.equal(dec(enc(str + '!\n123😀', { mode: 'language', language: preset.id }), { mode: 'language', language: preset.id }), str + '!\n123😀');
  }
});
test('No lossy normalization or final-form folding', () => {
  assert.equal(enc('がゃｱ漢', { mode: 'language', language: 'ja', shift: 1 }), 'がゃｱ漢');
  assert.equal(enc('ςά', { mode: 'language', language: 'el' }), 'ςά');
  assert.equal(enc('ךםןףץ', { mode: 'language', language: 'he' }), 'ךםןףץ');
  assert.equal(enc('أإآةى', { mode: 'language', language: 'ar' }), 'أإآةى');
});
test('Mixed scripts retain per-script/category membership', () => {
  const text = '中文𠀀 あア ｱ Ελληνικά Русский العربية עברית हिन्दी 한국어 ᠮᠣᠩᠭᠣᠯ བོད་ 𓀀 𐌀 😀123';
  assert.equal(dec(enc(text), {}), text);
  assert.equal(enc('中文𠀀', { shift: 1 }), '丮斈𠀁');
});
test('Empty, zero and leading plus', () => {
  assert.equal(enc(''), ''); assert.equal(enc('汉字😀', { shift: 0 }), '汉字😀');
  assert.equal(enc('Z', { shift: '+0001' }), 'A');
});
const bad = [
  ['fraction', 'a', { shift: 0.5 }, 'SHIFT'], ['NaN', 'a', { shift: NaN }, 'SHIFT'],
  ['unsafe', 'a', { shift: 2 ** 53 }, 'SHIFT'], ['empty shift', '', { shift: '' }, 'SHIFT'],
  ['hex shift', 'a', { shift: '0x10' }, 'SHIFT'], ['oversize shift', '', { shift: '1'.repeat(1025) }, 'SHIFT'],
  ['unknown mode', '', { mode: 'unknown' }, 'MODE'], ['unknown language', '', { mode: 'language', language: 'xx' }, 'LANGUAGE'],
  ['unknown script', '', { script: 'not-a-script' }, 'SCRIPT'],
  ['empty ring', '', { mode: 'custom', alphabet: '' }, 'ALPHABET'],
  ['singleton ring', '', { mode: 'custom', alphabet: 'a' }, 'ALPHABET'],
  ['duplicate', '', { mode: 'custom', alphabet: 'aba' }, 'DUPLICATE'],
  ['overlap', '', { mode: 'custom', alphabet: 'ab\nbc' }, 'DUPLICATE'],
  ['unpaired high', '\uD800', {}, 'SURROGATE'], ['unpaired low', '\uDC00', {}, 'SURROGATE'],
  ['bad alphabet', '', { mode: 'custom', alphabet: 'a\uD800' }, 'SURROGATE'],
  ['text limit', 'a'.repeat(MAX_TEXT_UNITS + 1), {}, 'LIMIT'],
  ['alphabet limit', '', { mode: 'custom', alphabet: 'a'.repeat(MAX_ALPHABET_UNITS + 1) }, 'LIMIT'],
  ['non-text', 7, {}, 'TYPE'], ['null parameters', '', null, 'PARAMS'],
];
for (const [name, text, params, code] of bad) test(`Reject ${name}`, () => assert.throws(() => enc(text, params), { code: `UNICODE_CAESAR_${code}` }));
test('Legal text size upper bound', () => assert.equal(enc('A'.repeat(MAX_TEXT_UNITS), { shift: 1 }), 'B'.repeat(MAX_TEXT_UNITS)));
test('Legal alphabet size upper bound', () => {
  const alphabet = Array.from({ length: MAX_ALPHABET_UNITS / 2 }, (_, i) => String.fromCodePoint(0x20000 + i)).join('');
  assert.equal(dec(enc('𠀀', { mode: 'custom', alphabet }), { mode: 'custom', alphabet }), '𠀀');
});
test('Registry entry, defaults and bilingual parameter keys', () => {
  const op = getOp('unicodeCaesar');
  assert.equal(op.encode('XYZ', defaultParams(op)), 'ABC');
  for (const suffix of ['name', 'desc', ...op.params.flatMap(p => [`param.${p.key}`, ...(p.options || []).map(v => `param.${p.key}.${v.value}`)])]) {
    assert.equal(typeof zh[`op.unicodeCaesar.${suffix}`], 'string', suffix);
    assert.equal(typeof en[`op.unicodeCaesar.${suffix}`], 'string', suffix);
    if (suffix.startsWith('param.script.') || suffix.startsWith('param.language.') || suffix.startsWith('param.mode.')) {
      assert(/[\u4e00-\u9fff]/.test(zh[`op.unicodeCaesar.${suffix}`]), `zh label must include Chinese explanation: ${suffix}`);
    }
  }
  assert.equal(op.metadataVersion, 1); assert.equal(op.actionKind, 'cipher');
});
test('Bilingual EDU complete and aliases distinct', () => {
  for (const entry of [eduZh.unicodeCaesar, eduEn.unicodeCaesar]) {
    for (const key of ['what', 'principle', 'usage']) assert(entry[key].length > 40);
    assert.equal(new Set(entry.aka.map(s => s.toLowerCase())).size, entry.aka.length);
    assert(entry.aka.length >= 10); assert(entry.examples.length >= 3);
  }
});
const report = { verdict: results.every(r => r.verdict === 'PASS') ? 'PASS' : 'FAIL', tests: results.length, results };
if (process.argv.includes('--report')) await writeFile(process.argv[process.argv.indexOf('--report') + 1], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (results.some(r => r.verdict !== 'PASS')) process.exitCode = 1;
