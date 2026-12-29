import assert from 'node:assert/strict';
import { APPLICATION_ROUTES, parseApplicationRoute, createViewOwnership } from '../../src/engine/applicationController.js';
import { stageOperationRecipe, takeOperationRecipe, createDisclosurePreference, isAdvancedParameter } from '../../src/engine/workbenchPresentation.js';
import { createMemoryPlatformAdapter } from '../../src/engine/platformAdapter.js';
let checks = 0;
for (const view of APPLICATION_ROUTES) {
  const hash = view === 'op' ? '#/op/base64?dir=encode&input=a%3Fb' : '#/' + view;
  const route = parseApplicationRoute(hash); assert.equal(route.view, view); checks++;
  if (view === 'op') { assert.equal(route.query.get('input'), 'a?b'); assert.equal(route.opId, 'base64'); }
}
for (const [input, expected] of [['', 'home'], ['#/', 'home'], ['#/references', 'all'], ['#/gmhub', 'gm'], ['#/op/hexView', 'inspect'], ['#/op/%ZZ', 'unknown']]) {
  assert.equal(parseApplicationRoute(input).view, expected); checks++;
}
const owner = createViewOwnership(); let disposed = 0;
const old = owner.begin(); old.own(() => disposed++); const next = owner.begin();
assert.equal(old.isCurrent(), false); assert.equal(next.isCurrent(), true); assert.equal(disposed, 1);
old.own(() => disposed++); assert.equal(disposed, 2); checks++;
const op = { id: 'fixture', params: [], encode: value => value };
const params = { mode: 'one', key: 'in-memory-only' };
stageOperationRecipe({ op, dir: 'encode', params, input: 'Hello' }); params.mode = 'two';
const handoff = takeOperationRecipe(); assert.equal(handoff.params.mode, 'one'); assert.equal(handoff.input, 'Hello');
assert.equal(takeOperationRecipe(), null); checks++;
const slots = { ...op, fieldsMode: 'slots', fields: [{ key: 'message', accepts: ['text'], mirrorParam: 'message' }] };
stageOperationRecipe({ op: slots, dir: 'encode', fields: { message: 'payload' } });
assert.equal(takeOperationRecipe().params.message, 'payload'); checks++;
assert.throws(() => stageOperationRecipe({ op: { ...op, requiresBridge: true }, dir: 'encode' })); checks++;
const platform = createMemoryPlatformAdapter();
const preference = createDisclosurePreference(platform); await preference.ready;
assert.equal(preference.get(), false); await preference.set(true);
const restored = createDisclosurePreference(platform); await restored.ready; assert.equal(restored.get(), true); checks++;
assert.throws(() => preference.set('false'), TypeError); checks++;
let resolveRead;
const late = createDisclosurePreference({ storage: { read: () => new Promise(resolve => { resolveRead = resolve; }), write: async () => {} } });
await Promise.resolve(); await late.set(true); resolveRead(false); await late.ready;
assert.equal(late.get(), true); checks++;
const byteOp = { ...op, acceptsBytes: true, textTransit: true, decode: value => value };
const bytes = new Uint8Array([0, 128, 255]);
stageOperationRecipe({ op: byteOp, dir: 'encode', params, rawBytes: bytes, fileName: 'fixture.bin' });
bytes[0] = 42;
assert.deepEqual([...takeOperationRecipe().file.bytes], [0, 128, 255]); checks++;
stageOperationRecipe({ op: byteOp, dir: 'decode', input: 'SGVsbG8=', rawBytes: new TextEncoder().encode('SGVsbG8=') });
const textTransit = takeOperationRecipe(); assert.equal(textTransit.input, 'SGVsbG8='); assert.equal(textTransit.file, null); checks++;
const joined = { ...op, fields: [{ key: 'first' }, { key: 'second' }], fieldsJoin: '\n' };
stageOperationRecipe({ op: joined, dir: 'encode', fields: { first: 'A', second: 'B' } });
assert.equal(takeOperationRecipe().input, 'A\nB'); checks++;
assert.throws(() => stageOperationRecipe({ op: joined, dir: 'encode', fields: { first: 'A\nB', second: 'C' } }), /separators/); checks++;
assert.equal(isAdvancedParameter({ id: 'base64' }, { key: 'dict' }), true);
assert.equal(isAdvancedParameter({ id: 'base64' }, { key: 'urlsafe' }), false);
assert.equal(isAdvancedParameter({ id: 'unreviewed' }, { key: 'key' }), false); checks++;
console.log(JSON.stringify({ verdict: 'PASS', checks }));
