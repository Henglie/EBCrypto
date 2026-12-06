import assert from 'node:assert/strict';
import { normalizeTaskResult } from '../src/core/batchTaskContract.js';
import { resultsToJson, collectArtifacts } from '../src/core/batchTaskExport.js';
const task = { taskId: 'result', opId: 'base64', attempt: 1 }, checks = [];
function check(name, run) { run(); checks.push(name); }
const source = new Uint8Array([9, 0, 255, 8]);
const result = normalizeTaskResult(task, { text: '00ff', bytes: source.subarray(1, 3), files: [
  { name: 'a.bin', mime: 'application/x-test', bytes: new Uint8Array([17]) },
  { name: 'b.bin', mime: 'application/x-test', bytes: new Uint8Array() },
] });
check('Exact primary byte range, independent text and all named files', () => {
  assert.deepEqual([...result.bytes], [0, 255]); assert.equal(result.text, '00ff');
  assert.deepEqual(result.files.map(f => [f.name, [...f.bytes]]), [['a.bin', [17]], ['b.bin', []]]);
  assert.equal(result.budget.usedBytes, 7); assert.equal(result.budget.usedFiles, 2);
});
check('Output does not alias source bytes', () => { source[1] = 42; assert.equal(result.bytes[0], 0); });
check('Pure byte products need no invented text', () => assert.deepEqual([...normalizeTaskResult(task, { bytes: [0, 255] }).bytes], [0, 255]));
check('Zero-length bytes remain a valid product', () => assert.equal(normalizeTaskResult(task, { text: '', bytes: [] }).bytes.length, 0));
check('JSON export retains independently reconstructable primary bytes', () => assert.deepEqual(resultsToJson([result]).results[0].bytes, { encoding: 'hex', value: '00ff' }));
check('File download list is distinct from the primary byte value', () => assert.deepEqual(collectArtifacts([result]).map(x => x.name), ['a.bin', 'b.bin']));
check('Structured output retained as structured JSON', () => {
  const r = normalizeTaskResult(task, { answer: 7, names: ['a', 'b'] });
  assert.deepEqual(resultsToJson([r]).results[0].json, { answer: 7, names: ['a', 'b'] });
});
for (const status of ['error', 'cancelled', 'timeout', 'skipped']) check(status + ' cannot become successful empty text', () => {
  const r = normalizeTaskResult(task, { text: '', files: [], status, error: { code: 'EXPLICIT', message: 'reason' } });
  assert.equal(r.status, status); assert.deepEqual(r.error, { code: 'EXPLICIT', message: 'reason' });
  const exported = resultsToJson([r]); assert.equal(exported.ok, 0); assert.equal(exported.failed, 1);
});
check('Failed text alone is not guessed from a glyph', () => assert.equal(normalizeTaskResult(task, 'error is literal text').status, 'ok'));
check('Mixed product budgets include primary bytes', () => {
  const r = normalizeTaskResult(task, { text: 'abc', bytes: [0, 1, 2] }, { limits: { maxTotalBytes: 5 } });
  assert.equal(r.status, 'error'); assert.equal(r.error.code, 'RESULT_INCOMPLETE'); assert.equal(r.bytes, undefined);
  assert.deepEqual(r.omitted, [{ kind: 'bytes', bytes: 3, reason: 'RESULT_BUDGET' }]);
});
for (const bytes of [7, [0, 256], [0, -1], [, 0]]) check('Invalid bytes cannot be silently retained: ' + String(bytes), () => assert.throws(() => normalizeTaskResult(task, { text: '', bytes })));
check('Null and undefined are not empty successful output', () => { assert.throws(() => normalizeTaskResult(task, null)); assert.throws(() => normalizeTaskResult(task, undefined)); });
check('Unknown product execution status is rejected', () => assert.throws(() => normalizeTaskResult(task, { text: '', status: 'banana' }), e => e.code === 'RESULT_STATUS'));
check('A sparse JSON array cannot hide a hole using another property', () => {
  const data = [1, ,]; data.foo = 1;
  assert.throws(() => normalizeTaskResult(task, { text: '', json: data }), e => e.code === 'RESULT_TYPE');
});
for (const status of ['error', 'cancelled', 'timeout', 'skipped']) check('Status-only ' + status + ' remains a failure', () => {
  const value = normalizeTaskResult(task, { status, error: { code: 'REASON', message: 'detail' } });
  assert.equal(value.status, status); assert.equal(value.error.code, 'REASON');
});
check('Compound structured output is retained and budgeted', () => {
  const value = normalizeTaskResult(task, { text: 'summary', json: { answer: 3 } });
  assert.deepEqual(value.json, { answer: 3 }); assert.equal(value.budget.usedBytes, 19);
  assert.equal(normalizeTaskResult(task, { text: '', json: { answer: 3 } }, { limits: { maxTotalBytes: 11 } }).status, 'error');
});
console.log(JSON.stringify({ verdict: 'PASS', checks: checks.length, coverage: checks }));
