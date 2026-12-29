#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { syncChineseBase, CN_LOCALES } from '../build/sync_cn_locale_base.mjs';
import zhMain from '../../src/i18n/zh.js';
import zhSupplement from '../../src/i18n/desc_supplement_zh.js';
import enMain from '../../src/i18n/en.js';
import enSupplement from '../../src/i18n/desc_supplement_en.js';

const baseline = process.argv.includes('--baseline');
const zh = { ...zhMain, ...zhSupplement }, en = { ...enMain, ...enSupplement };
const results = [];
function test(name, callback) {
  try { callback(); results.push({ name, verdict: 'PASS' }); }
  catch (error) { results.push({ name, verdict: 'FAIL', reason: error.message }); }
}
const staticReport = await syncChineseBase();
test('static dictionaries contain no English placeholders', () => assert.equal(staticReport.verdict, 'PASS'));

const i18n = await import('../../src/i18n/index.js');
for (const locale of CN_LOCALES) {
  const { default: raw } = await import(`../../src/i18n/locales/${locale}.js`);
  const original = { ...raw };
  const dict = await i18n.ensureLoaded(locale);
  test(`${locale}: loaded effective dictionary has no English placeholders`, () => {
    assert(dict);
    const leaked = Object.keys(dict).filter(key => (dict[key] === en[key] || dict[key] === enMain[key]) && /[\u4e00-\u9fff]/.test(zh[key]) && zh[key] !== dict[key]);
    assert.equal(leaked.length, 0, `${leaked.length} placeholders; first: ${leaked[0]}`);
  });
  await i18n.setLocale(locale);
  test(`${locale}: operation names use Chinese base`, () => {
    for (const key of ['op.radixN.name', 'op.multilineBase64.name', 'op.jpgSizeRecover.name']) assert.equal(i18n.t(key), zh[key], key);
  });
  test(`${locale}: native entries remain intact`, () => {
    for (const [key, value] of Object.entries(original)) {
      if (value !== en[key]) assert.equal(dict[key], value, key);
    }
  });
  test(`${locale}: international names and missing-key fallback`, () => {
    assert.equal(i18n.t('op.base64.name'), 'Base64');
    assert.equal(i18n.t('ui.about.contribEasonn1'), original['ui.about.contribEasonn1'] ?? zh['ui.about.contribEasonn1']);
    assert.equal(i18n.t('nonexistent.cn-base-key'), 'nonexistent.cn-base-key');
    assert.equal(i18n.getDir(), locale === 'ug' ? 'rtl' : 'ltr');
  });
}

// Independent synthetic dictionaries exercise future placeholders, supplement precedence,
// native Latin text and preserved technical literals, even after static cleanup.
let source = await readFile(new URL('../../src/i18n/index.js', import.meta.url), 'utf8');
if (baseline) source = execFileSync('git', ['show', 'HEAD:src/i18n/index.js'], { encoding: 'utf8' });
const native = 'Vahcuengh boenz';
const fixtures = {
  './zh.js': { 'op.example.name': '示例名称', 'op.example.desc': '主表描述', 'op.old.desc': '旧主表描述', 'ui.example': '中文界面', 'op.base64.name': 'Base64', 'ui.native': '中文术语' },
  './desc_supplement_zh.js': { 'op.example.desc': '补充描述', 'op.old.desc': '新补充描述' },
  './en.js': { 'op.example.name': 'Example Name', 'op.example.desc': 'Main description', 'op.old.desc': 'Old description', 'ui.example': 'English interface', 'op.base64.name': 'Base64', 'ui.native': 'English term' },
  './desc_supplement_en.js': { 'op.example.desc': 'Supplement description', 'op.old.desc': 'New description' },
  './paramDict.en.js': {},
};
for (const locale of CN_LOCALES) fixtures[`./locales/${locale}.js`] = {
  'op.example.name': 'Example Name', 'op.example.desc': 'Supplement description', 'op.old.desc': 'Old description', 'ui.example': 'English interface', 'op.base64.name': 'Base64', 'ui.native': native,
};
source = source.replace('import zh from "./zh.js";', `const zh = ${JSON.stringify(fixtures['./zh.js'])};`)
  .replace('import supZh from "./desc_supplement_zh.js";', `const supZh = ${JSON.stringify(fixtures['./desc_supplement_zh.js'])};`)
  .replaceAll('import(', 'fixtureImport(');
source += `\nconst fixtures = ${JSON.stringify(fixtures)};\nasync function fixtureImport(path) { return { default: { ...fixtures[path] } }; }\n`;
const isolated = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
for (const locale of CN_LOCALES) {
  await isolated.setLocale(locale);
  test(`${locale}: new operation name placeholder is normalized`, () => assert.equal(isolated.t('op.example.name'), '示例名称'));
  test(`${locale}: effective supplement wins over main dictionaries`, () => assert.equal(isolated.t('op.example.desc'), '补充描述'));
  test(`${locale}: old main-table placeholder uses the effective supplement`, () => assert.equal(isolated.t('op.old.desc'), '新补充描述'));
  test(`${locale}: native Latin text and international names are preserved`, () => {
    assert.equal(isolated.t('ui.native'), native);
    assert.equal(isolated.t('op.base64.name'), 'Base64');
    assert.equal(isolated.t('ui.example'), '中文界面');
  });
}
const failures = results.filter(result => result.verdict === 'FAIL');
const report = { verdict: failures.length ? (baseline ? 'BASELINE_FAIL_REPRODUCED' : 'FAIL') : 'PASS', passed: results.length - failures.length, failed: failures.length, staticCounts: staticReport.results.map(({ locale, replacements }) => ({ locale, replacements })), results };
const outputIndex = process.argv.indexOf('--out');
if (outputIndex >= 0) await writeFile(process.argv[outputIndex + 1], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (baseline ? !failures.length : failures.length) process.exitCode = 1;
