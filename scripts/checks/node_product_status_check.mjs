import assert from 'node:assert/strict';
import { emptyGraph, createNode, createEdge, executeGraph } from '../../src/nodeview/core/index.js';

const definitions = new Map();
let calls = 0;
const registry = { getOp: id => definitions.get(id), defaultParams: () => ({}), inferIoMode: op => op.io };
const add = (id, result) => definitions.set(id, {
  id, name: id, io: 'none', params: [], producesFiles: true,
  run() { calls++; return result; },
});
const graph = id => ({
  ...emptyGraph(),
  nodes: [createNode({ id: 'producer', opId: id, direction: 'run' }), createNode({ id: 'consumer', opId: '@output' })],
  edges: [createEdge({ id: 'edge', from: { node: 'producer', port: 'out' }, to: { node: 'consumer', port: 'in' } })],
});
const files = [{ name: 'empty.bin', bytes: new Uint8Array() }, { name: 'binary.bin', bytes: Uint8Array.of(0, 128, 255) }];
const checked = [];

for (const status of ['error', 'cancelled', 'timeout', 'skipped']) {
  const id = 'product-' + status;
  add(id, { text: 'Incomplete extraction', status, error: { code: 'ENTRY_FAILURE', message: 'One member failed' }, files });
  const cache = new Map(); calls = 0;
  const first = await executeGraph(graph(id), { registry, cache });
  const second = await executeGraph(graph(id), { registry, cache });
  for (const result of [first, second]) {
    assert.equal(result.ok, false);
    assert.equal(result.nodes.producer.status, 'error');
    assert.equal(result.nodes.producer.error.code, 'ENTRY_FAILURE');
    assert.equal(result.nodes.consumer.status, 'blocked');
    assert.equal(result.outputs.has('consumer'), false);
    assert.deepEqual(result.outputs.get('producer').files.files.map(f => Array.from(f.bytes)), [[], [0, 128, 255]]);
  }
  assert.equal(calls, 2, 'Failed products must not be cached');
  assert.equal(cache.size, 0);
  checked.push(status + ': preserve files, block descendants, retry computation');
}

add('product-ok', { text: 'Complete', status: 'ok', files });
const cache = new Map(); calls = 0;
await executeGraph(graph('product-ok'), { registry, cache });
const success = await executeGraph(graph('product-ok'), { registry, cache });
assert(success.ok);
assert(success.nodes.producer.cached);
assert.equal(calls, 1);
assert.deepEqual(success.terminal.files.map(f => Array.from(f.bytes)), [[], [0, 128, 255]]);
checked.push('Successful products retain normal caching and every file');

add('product-partial', { text: 'Incomplete', status: 'error', files });
add('sibling', { status: 'active', count: 3 });
const branched = graph('product-partial');
branched.nodes.push(createNode({ id: 'independent', opId: 'sibling', direction: 'run' }));
const result = await executeGraph(branched, { registry });
assert.equal(result.nodes.producer.status, 'error');
assert.equal(result.nodes.independent.status, 'ok');
assert.equal(result.outputs.get('independent').out.text, JSON.stringify({ status: 'active', count: 3 }));
checked.push('Independent branches and domain JSON are not mistaken for execution failure');

console.log(JSON.stringify({ verdict: 'PASS', checked }));
