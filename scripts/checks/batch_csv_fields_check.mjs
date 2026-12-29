// Real CSV -> selected peer files/bytes -> input adapter -> comparison result.
import assert from 'node:assert/strict';
import '../../src/core/registerAll.js';
import { getOp } from '../../src/core/registry.js';
import { normalizeInput, legacyInvocation } from '../../src/core/inputContract.js';
import { tasksFromCsv, buildTemplate } from '../../src/core/batchCsv.js';
import { executeBatchTask } from '../../src/core/batchTaskExecution.js';
import { schemaForOp } from '../../src/ui/batchCsvSection.js';

const op = getOp('diffTool'), schema = schemaForOp(op), results = [];
const check = (name, run) => { run(); results.push(name); };
const files = new Map([
  ['samples/a.bin', { name: 'a.bin', mime: 'application/x-a', bytes: new Uint8Array([0, 255, 10, 13]) }],
  ['samples/b.bin', { name: 'b.bin', mime: 'application/x-b', bytes: new Uint8Array([0, 254, 10, 13]) }],
  ['empty.bin', { name: 'empty.bin', mime: 'application/octet-stream', bytes: new Uint8Array() }],
]);
const csv = (a, ak, ae, b, bk, be) => 'taskId,opId,direction,inputKind,input,field.A,fieldKind.A,fieldEncoding.A,field.B,fieldKind.B,fieldEncoding.B\r\n'
  + ['r1', 'diffTool', 'run', 'none', '', a, ak, ae, b, bk, be].map(x => '"' + x.replaceAll('"', '""') + '"').join(',') + '\r\n';
const parse = text => tasksFromCsv(text, schema, { files, ops: ['diffTool'] });
const parsed = parse(csv('samples/a.bin', 'file', '', 'samples/b.bin', 'file', ''));
check('Two file operands accepted', () => { assert.equal(parsed.errors.length, 0); assert.equal(parsed.tasks.length, 1); });
const normalized = normalizeInput(op, parsed.tasks[0]), invocation = legacyInvocation(op, normalized);
check('Operand A is exact bytes and metadata', () => assert.deepEqual(normalized.fields.A, { kind: 'bytes', value: files.get('samples/a.bin').bytes, name: 'a.bin', mime: 'application/x-a', path: 'samples/a.bin' }));
check('Operand B is independent bytes and metadata', () => assert.deepEqual(normalized.fields.B, { kind: 'bytes', value: files.get('samples/b.bin').bytes, name: 'b.bin', mime: 'application/x-b', path: 'samples/b.bin' }));
check('Primary remains absent', () => { assert.equal(normalized.inputKind, 'none'); assert.equal(invocation.input, ''); });
const batch = await executeBatchTask(parsed.tasks[0]);
check('Batch executes the actual two-file comparison', () => {
  const direct = op.run('', { mode: 'byte', fields: {
    A: { kind: 'bytes', value: new Uint8Array([0, 255, 10, 13]) },
    B: { kind: 'bytes', value: new Uint8Array([0, 254, 10, 13]) },
  } });
  assert.equal(batch.status, 'ok'); assert.equal(batch.text, direct); assert.deepEqual(batch.omitted, []);
});
const bytes = parse(csv('00ff0a0d', 'bytes', 'hex', 'AP4KDQ==', 'bytes', 'base64'));
check('Hex and Base64 are independent per field', () => {
  assert.equal(bytes.errors.length, 0); const value = normalizeInput(op, bytes.tasks[0]);
  assert.deepEqual(value.fields.A.value, normalized.fields.A.value); assert.deepEqual(value.fields.B.value, normalized.fields.B.value);
});
const bytesResult = await executeBatchTask(bytes.tasks[0]);
check('Equivalent file and encoded bytes executions match', () => assert.equal(bytesResult.text, batch.text));
check('Two operands may select the same file', () => { const r = parse(csv('empty.bin', 'file', '', 'empty.bin', 'file', '')); assert.equal(r.errors.length, 0); assert.equal(r.tasks[0].files.length, 1); });
check('Zero-length file is a supplied file', () => { const r = parse(csv('empty.bin', 'file', '', 'empty.bin', 'file', '')); assert.equal(normalizeInput(op, r.tasks[0]).fields.A.value.length, 0); });
for (const [name, text, code] of [
  ['Missing selected file', csv('missing.bin', 'file', '', 'empty.bin', 'file', ''), 'CSV_FILE_MISSING'],
  ['Absolute path', csv('C:/a.bin', 'file', '', 'empty.bin', 'file', ''), 'INPUT_PATH'],
  ['Traversal path', csv('../a.bin', 'file', '', 'empty.bin', 'file', ''), 'INPUT_PATH'],
  ['File is not an encoded text field', csv('empty.bin', 'file', 'hex', '', 'text', ''), 'CSV_FIELD_ENCODING'],
  ['Odd hex is rejected', csv('abc', 'bytes', 'hex', '', 'text', ''), 'CSV_HEX'],
  ['Bytes need an explicit encoding', csv('00', 'bytes', '', '', 'text', ''), 'CSV_ENCODING'],
  ['Malformed Base64', csv('!!!!', 'bytes', 'base64', '', 'text', ''), 'CSV_BASE64'],
  ['Literal text is not silently hex decoded', csv('00', 'text', 'hex', '', 'text', ''), 'CSV_FIELD_ENCODING'],
]) check(name, () => { const r = parse(text); assert.equal(r.tasks.length, 0); assert(r.errors.some(e => e.code === code), JSON.stringify(r.errors)); });
check('Legacy field columns stay literal text', () => {
  const r = parse('taskId,opId,field.A,field.B\r\nr1,diffTool,007,009\r\n');
  assert.equal(r.errors.length, 0); assert.deepEqual(r.tasks[0].fields, { A: '007', B: '009' });
});
check('An encoding column cannot conjure a missing operand', () => {
  const r = parse('taskId,opId,fieldEncoding.A\r\nr1,diffTool,hex\r\n');
  assert.equal(r.tasks.length, 0); assert(r.errors.some(e => e.code === 'CSV_FIELD_MISSING'));
});
check('Template still parses without user data or secrets', () => { const tpl = buildTemplate(schema); assert.equal(parse(tpl.csv).errors.length, 0); assert(tpl.csv.includes('fieldKind.A')); });
console.log(JSON.stringify({ verdict: 'PASS', checks: results.length, coverage: results }));
