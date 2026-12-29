#!/usr/bin/env node
// Synchronize untranslated Chinese-base locale entries without creating translations.
// Compare the effective main + supplement dictionaries; preserve native text and technical names.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import zhMain from '../../src/i18n/zh.js';
import zhSupplement from '../../src/i18n/desc_supplement_zh.js';
import enMain from '../../src/i18n/en.js';
import enSupplement from '../../src/i18n/desc_supplement_en.js';

export const CN_LOCALES = ['bo', 'ug', 'mn-Mong', 'za-Latn'];
const zh = { ...zhMain, ...zhSupplement };
const en = { ...enMain, ...enSupplement };
// Reviewed stale English UI names which predate the current English main table.
const staleNames = new Map([
  ['op.rsaCoppersmith.name', 'RSA Coppersmith Hint'],
  ['op.asn1Parse.name', 'ASN.1 TLV Parser'],
  ['op.f5stego.name', 'F5 JPEG Steganography Extract'],
  ['op.xiangyue.name', 'XiangYue Full Decrypt'],
]);

export async function syncChineseBase({ check = true } = {}) {
  const results = [];
  for (const locale of CN_LOCALES) {
    const url = new URL(`../../src/i18n/locales/${locale}.js`, import.meta.url);
    const source = await readFile(url, 'utf8');
    const { default: dict } = await import(url.href + '?cn-base-check');
    const changes = [];
    const updated = source.replace(/^(\s*)("(?:[^"\\]|\\.)+"):\s*("(?:[^"\\]|\\.)*"),?\r?$/gm, (line, indent, keyLiteral, valueLiteral) => {
      const key = JSON.parse(keyLiteral), value = JSON.parse(valueLiteral);
      if (typeof zh[key] !== 'string' || !/[\u4e00-\u9fff]/.test(zh[key]) || zh[key] === value) return line;
      if (value !== en[key] && value !== enMain[key] && value !== staleNames.get(key)) return line;
      changes.push({ key, before: value, after: zh[key] });
      return `${indent}${keyLiteral}: ${JSON.stringify(zh[key])}${line.replace(/\r$/, '').endsWith(',') ? ',' : ''}${line.endsWith('\r') ? '\r' : ''}`;
    });
    // Refuse silent parser misses or duplicate-key edits before writing anything.
    const expected = Object.keys(dict).filter(key => typeof zh[key] === 'string' && /[\u4e00-\u9fff]/.test(zh[key]) && zh[key] !== dict[key] && (dict[key] === en[key] || dict[key] === enMain[key] || dict[key] === staleNames.get(key)));
    if (changes.length !== expected.length || expected.some(key => !changes.some(change => change.key === key))) {
      throw new Error(`${locale}: noncanonical or duplicate locale entries; manual review required`);
    }
    if (!check && updated !== source) await writeFile(url, updated);
    results.push({ locale, replacements: changes.length, changes });
  }
  return { verdict: check && results.some(result => result.replacements) ? 'FAIL' : 'PASS', mode: check ? 'check' : 'sync', results };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const report = await syncChineseBase({ check: !process.argv.includes('--write') });
  console.log(JSON.stringify(process.argv.includes('--details') ? report : { ...report, results: report.results.map(({ changes, ...result }) => result) }, null, 2));
  if (report.verdict !== 'PASS') process.exitCode = 1;
}
