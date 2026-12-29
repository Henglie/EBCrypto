import assert from 'node:assert/strict';
import { operationOutputDeclaration, operationOutputValues } from '../../src/core/operationOutputs.js';
import { emptyGraph, createNode, createEdge, executeGraph, derivePorts } from '../../src/nodeview/core/index.js';
import { normalizeResult } from '../../src/nodeview/core/exec.js';
import '../../src/core/zipCreate.js';
import '../../src/core/zipExtract.js';
import * as live from '../../src/core/registry.js';

const results = [];
async function check(name, test) { try { await test(); results.push({ name, pass: true }); } catch (error) { results.push({ name, pass: false, error: error.stack }); } }
const specification = () => ({ version: 1, ports: [
  { key: 'summary', source: 'json', format: 'json' },
  { key: 'count', source: 'json', path: ['count'], format: 'text' },
  { key: 'payload', source: 'bytes', format: 'bytes', optional: true },
  { key: 'status', source: 'status', format: 'text' },
] });
const definitions = new Map();
const registry = { getOp: id => definitions.get(id), defaultParams: () => ({}), inferIoMode: op => op.io };
const bytes = Uint8Array.of(99, 0, 128, 255, 88);
let count = 0;
const producer = { id: 'producer', params: [], io: 'none', outputPorts: specification(), run() {
  count++; return { status: 'ok', text: 'report', json: { count: 0, bool: false, empty: null }, bytes: bytes.subarray(1, 4),
    files: [{ name: 'empty', bytes: [] }, { name: 'view', bytes: new DataView(bytes.buffer, 1, 3) }] };
} };
definitions.set('producer', producer);
function graph(ports) { return { ...emptyGraph(), nodes: [createNode({ id: 'p', opId: 'producer', direction: 'run' }), ...ports.map(port => createNode({ id: port, opId: '@output' }))],
  edges: ports.map(port => createEdge({ id: 'e-' + port, from: { node: 'p', port }, to: { node: port, port: 'in' } })) }; }
await check('declared products route independently and cache without losing bytes or zero', async () => {
  const cache = new Map(); count = 0;
  for (let i = 0; i < 2; i++) {
    const result = await executeGraph(graph(['summary', 'count', 'payload', 'status', 'files']), { registry, cache });
    assert(result.ok, JSON.stringify(result.errors));
    assert.deepEqual(JSON.parse(result.outputs.get('summary').out.text), { count: 0, bool: false, empty: null });
    assert.equal(result.outputs.get('count').out.text, '0'); assert.equal(result.outputs.get('status').out.text, 'ok');
    assert.deepEqual([...result.outputs.get('payload').out.bytes], [0, 128, 255]);
    assert.deepEqual(result.outputs.get('files').out.files.map(file => [...file.bytes]), [[], [0, 128, 255]]);
  }
  assert.equal(count, 1);
});
for (const status of ['error', 'cancelled', 'timeout', 'skipped']) await check(`${status}: observable status, blocked payload, uncached failure`, async () => {
  let calls = 0;
  definitions.set('producer', { ...producer, run() { calls++; return { status, text: 'partial', json: { count: 1 }, files: [{ name: 'kept', bytes: [7] }] }; } });
  const cache = new Map();
  for (let i = 0; i < 2; i++) {
    const result = await executeGraph(graph(['summary', 'status', 'files']), { registry, cache });
    assert(!result.ok); assert.equal(result.nodes.summary.status, 'blocked'); assert.equal(result.nodes.files.status, 'blocked');
    assert.equal(result.nodes.status.status, 'ok'); assert.equal(result.outputs.get('status').out.text, status);
    assert.deepEqual([...result.outputs.get('p').files.files[0].bytes], [7]);
  }
  assert.equal(calls, 2); assert.equal(cache.size, 0);
});
await check('thrown error still has its declared status without invented payload', async () => {
  definitions.set('producer', { ...producer, run() { throw new Error('failed computation'); } });
  const result = await executeGraph(graph(['summary', 'status']), { registry });
  assert.equal(result.nodes.p.status, 'error'); assert.equal(result.nodes.summary.status, 'blocked');
  assert.equal(result.outputs.get('status').out.text, 'error'); assert(!result.outputs.get('p').summary);
});
await check('missing required result is an error and never cached', async () => {
  definitions.set('producer', { ...producer, run() { return { text: 'missing summary' }; } });
  const cache = new Map(); const result = await executeGraph(graph(['status']), { registry, cache });
  assert(!result.ok); assert.match(result.nodes.p.error.message, /required product/); assert.equal(cache.size, 0);
});
await check('JSON text does not silently stringify objects as ordinary text', () => {
  const op = { ...producer, outputPorts: { version: 1, ports: [{ key: 'value', source: 'json', format: 'text' }] } };
  assert.throws(() => operationOutputValues(op, 'run', { json: { data: 1 } }, { status: 'ok' }), /scalar/);
});
await check('getter JSON paths are rejected without execution', () => {
  let called = 0; const json = {};
  Object.defineProperty(json, 'count', { enumerable: true, get() { called++; return 0; } });
  assert.throws(() => operationOutputValues(producer, 'run', { json }, { status: 'ok' }), TypeError); assert.equal(called, 0);
});
await check('direction-scoped ports only appear in their declared direction', () => {
  const op = { ...producer, encode() {}, decode() {}, outputPorts: { version: 1, ports: [{ key: 'status', source: 'status', format: 'text', directions: ['decode'] }] } };
  definitions.set('producer', op);
  assert(!derivePorts('producer', { registry, direction: 'encode' }).outputs.some(port => port.name === 'status'));
  assert(derivePorts('producer', { registry, direction: 'decode' }).outputs.some(port => port.name === 'status'));
});
for (const [name, mutate] of [
  ['reserved output', p => { p.ports[0].key = 'out'; }], ['duplicate output', p => { p.ports[1].key = 'summary'; }],
  ['unknown source', p => { p.ports[0].source = 'password'; }], ['invalid source format', p => { p.ports[0].format = 'bytes'; }],
  ['prototype path', p => { p.ports[1].path = ['__proto__']; }], ['fractional path', p => { p.ports[1].path = [0.5]; }],
  ['fake direction', p => { p.ports[0].directions = ['encrypt']; }], ['unknown schema field', p => { p.bad = true; }],
]) await check('reject ' + name, () => { const p = specification(); mutate(p); assert.throws(() => operationOutputDeclaration({ ...producer, outputPorts: p }), TypeError); });
await check('legacy file result validates every byte, sparse entry and exact view', () => {
  assert.deepEqual([...normalizeResult({ files: [{ bytes: new DataView(bytes.buffer, 1, 3) }] }).files[0].bytes], [0, 128, 255]);
  for (const files of [[{ bytes: [256] }], [{ bytes: [-1] }], [{ bytes: [0.5] }], [{ bytes: new Array(1) }], new Array(1), {}]) assert.throws(() => normalizeResult({ files }));
  assert.deepEqual([...normalizeResult({ bytes: bytes.subarray(1, 4), text: 'report' }).out.bytes], [0, 128, 255]);
});
await check('real ZIP create and extract expose independent summary, entry and status', async () => {
  const input = createNode({ id: 'input', opId: '@input', params: { kind: 'text', value: '' } });
  const create = createNode({ id: 'zip', opId: 'zipCreate', direction: 'run', params: { inputEnc: 'utf8', filename: 'empty.bin', method: 'Stored' } });
  const extract = createNode({ id: 'extract', opId: 'zipExtract', direction: 'run' });
  const result = await executeGraph({ ...emptyGraph(), nodes: [input, create, extract], edges: [
    createEdge({ id: 'in', from: { node: 'input', port: 'out' }, to: { node: 'zip', port: 'in' } }),
    createEdge({ id: 'zip', from: { node: 'zip', port: 'files' }, to: { node: 'extract', port: 'in' } }),
  ] }, { registry: live });
  assert(result.ok, JSON.stringify(result.errors));
  assert.equal(JSON.parse(result.outputs.get('zip').summary.text).size, 0);
  assert.equal(JSON.parse(result.outputs.get('extract').summary.text).succeeded, 1);
  assert.equal(JSON.parse(result.outputs.get('extract').entries.text).length, 1);
  assert.equal(result.outputs.get('extract').files.files[0].bytes.length, 0);
  assert.equal(result.outputs.get('extract').status.text, 'ok');
});
const failed = results.filter(r => !r.pass);
console.log(JSON.stringify({ verdict: failed.length ? 'FAIL' : 'PASS', checks: results.length, failed: failed.length, results }, null, 2));
if (failed.length) process.exitCode = 1;
