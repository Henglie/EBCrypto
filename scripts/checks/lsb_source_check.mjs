#!/usr/bin/env node
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extractLSB, lsbReport } from '../../src/core/lsbExtract.js';
import { extractBytes } from '../../src/core/bitsource.js';
const results = [];
function test(name, run) {
  try { run(); results.push({ name, verdict: 'PASS' }); }
  catch (error) { results.push({ name, verdict: 'FAIL', error: error.message }); }
}
// Isolate the previous extraction adapter only. Decoder/inflater code is not reexecuted.
const previous = execFileSync('git', ['show', 'HEAD:src/core/lsbExtract.js'], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
const block = previous.slice(previous.indexOf('const _CH_IDX'), previous.indexOf('function _previewBytes'));
const legacy = Function(`${block}; return extractLSB;`)();
test('independent MSB-first byte vector preserves payload', () => {
  const payload = new Uint8Array([0x41, 0x80, 0xff]);
  const samples = Uint8Array.from(Array.from({ length: 24 }, (_, i) => (payload[i >> 3] >> (7 - (i % 8))) & 1));
  assert.deepEqual(extractLSB(samples, 1, 'R'), payload);
});
test('independent channel order vector', () => {
  const samples = new Uint8Array([1, 0, 1, 0, 1, 0, 1, 0]);
  assert.deepEqual(extractLSB(samples, 2, 'RG'), new Uint8Array([0xaa]));
  assert.deepEqual(extractLSB(samples, 2, 'GR'), new Uint8Array([0x55]));
});
test('full channel/arrangement/limit/tail compatibility matrix', () => {
  for (const channels of [1, 2, 3, 4]) for (const count of [0, 1, 2, 7, 8, 9, 17, 127]) {
    const samples = Uint8Array.from({ length: count * channels + (channels > 1 ? channels - 1 : 0) }, (_, i) => (i * 73 + 19) & 255);
    for (const arrangement of ['RGB', 'BRG', 'RBG', 'BGR', 'GRB', 'GBR', 'RG0', 'R0B', '0GB', 'R00', '0G0', '00B', 'R', 'G', 'B', 'A', 'RGBA', 'RR', 'rgb', 'x0']) {
      for (const limit of [0, 1, 2, 50, 128, 1.5, Infinity]) assert.deepEqual(extractLSB(samples, channels, arrangement, limit), legacy(samples, channels, arrangement, limit), `${channels}/${count}/${arrangement}/${limit}`);
    }
  }
});
test('existing report stays consistent with legacy adapter', () => {
  for (const channels of [1, 2, 3, 4]) {
    const samples = Uint8Array.from({ length: 32 * channels }, (_, i) => (i * 11 + 3) & 255);
    const decoded = { width: 8, height: 4, channels, samples };
    const report = lsbReport(decoded, 8);
    for (const line of report.lines) {
      const colon = line.indexOf(':'), arrangement = line.slice(0, colon);
      const expected = [...legacy(samples, channels, arrangement, 8)].map(byte => byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '.').join('');
      assert.equal(line.slice(colon + 1), expected);
    }
  }
});
test('shared bit source supports explicit column scan and reverse byte bit order', () => {
  const source = { width: 2, height: 4, channels: 1, samples: new Uint8Array([1, 0, 1, 0, 0, 1, 0, 1]) };
  const select = [{ channel: 0, plane: 0 }];
  assert.deepEqual(extractBytes(source, { select, scan: 'col', bitOrder: 'msb' }).bytes, new Uint8Array([0xc3]));
  assert.deepEqual(extractBytes(source, { select, scan: 'row', bitOrder: 'lsb' }).bytes, new Uint8Array([0xa5]));
});
const report = { verdict: results.every(result => result.verdict === 'PASS') ? 'PASS' : 'FAIL', passed: results.filter(result => result.verdict === 'PASS').length, differentialCases: 4 * 8 * 20 * 7, results };
const out = process.argv.indexOf('--out');
if (out >= 0) await writeFile(process.argv[out + 1], JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.verdict !== 'PASS') process.exitCode = 1;
