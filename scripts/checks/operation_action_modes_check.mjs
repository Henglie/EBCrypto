// Partial categorical declarations must not certify the legacy automatic path.
import assert from 'node:assert/strict';
import { operationMetadata, operationMetadataDeclaration, operationActionLabelKey,
  validateOperationMetadata } from '../../src/core/operationMetadata.js';

const cases = [];
function check(name, test) {
  try { test(); cases.push({ name, pass: true }); }
  catch (error) { cases.push({ name, pass: false, error: error.message }); }
}
const descriptor = () => ({ id: 'conditional-action', cat: 'classic', metadataVersion: 1,
  actionDefault: 'unreviewed',
  tags: ['domain:cryptography'],
  params: [{ key: 'mode', type: 'select', default: 'auto', options: ['auto', 'plain', 'encrypted'] }],
  actionModes: [
    { when: { mode: 'plain' }, actionKind: 'transform', verbs: { encode: 'embed', decode: 'extract' } },
    { when: { mode: 'encrypted' }, actionKind: 'cipher', verbs: { encode: 'encrypt', decode: 'decrypt' } },
  ], encode() {}, decode() {},
});
check('explicit opt-in validates', () => validateOperationMetadata(descriptor()));
check('automatic default stays unreviewed', () => {
  const result = operationMetadata(descriptor());
  assert.equal(result.status, 'unreviewed'); assert.equal(result.actionKind, null);
  assert.deepEqual(result.actions.map(x => x.verb), [null, null]);
  assert.deepEqual(result.classificationTags, ['category:classic', 'domain:cryptography']);
});
for (const [mode, kind, verbs] of [['plain', 'transform', ['embed', 'extract']], ['encrypted', 'cipher', ['encrypt', 'decrypt']]]) {
  check(`${mode} resolves complete semantics`, () => {
    const result = operationMetadata(descriptor(), { mode });
    assert.equal(result.status, 'declared'); assert.equal(result.actionKind, kind);
    assert.deepEqual(result.actions.map(x => x.verb), verbs);
    assert(result.classificationTags.includes(`action:${kind}`));
    assert.equal(operationActionLabelKey(descriptor(), 'decode', { mode }), `ui.action.${verbs[1]}`);
  });
}
check('unknown or explicit undefined does not inherit a reviewed mode', () => {
  for (const mode of ['other', undefined, '', 0, false]) assert.equal(operationMetadata(descriptor(), { mode }).status, 'unreviewed');
});
check('finite mode default can be reviewed', () => {
  const op = descriptor(); op.params[0].default = 'encrypted';
  assert.equal(operationMetadata(op).actionKind, 'cipher');
  assert.equal(operationMetadata(op, { mode: 'auto' }).status, 'unreviewed');
});
check('serialized declaration and lazy stub preserve automatic and explicit paths', () => {
  const op = descriptor(); const declaration = operationMetadataDeclaration(op);
  assert.equal(declaration.actionDefault, 'unreviewed');
  assert(!Object.hasOwn(declaration, 'actionKind')); assert(!Object.hasOwn(declaration, 'actionVerbs'));
  const stub = { id: op.id, cat: op.cat, params: op.params, __stub: true,
    availableDirections: ['encode', 'decode'], ...JSON.parse(JSON.stringify(declaration)) };
  validateOperationMetadata(stub);
  for (const mode of ['auto', 'plain', 'encrypted', 'unknown']) {
    assert.deepEqual(operationMetadata(stub, { mode }), operationMetadata(op, { mode }));
  }
});
check('ordinary declarations retain their existing semantics', () => {
  const op = descriptor(); delete op.actionDefault;
  op.actionKind = 'codec'; op.actionVerbs = { encode: 'encode', decode: 'decode' };
  assert.equal(operationMetadata(op).actionKind, 'codec');
  assert.equal(operationMetadata(op, { mode: 'encrypted' }).actionKind, 'cipher');
});
const invalid = [
  ['missing explicit opt-in', op => { delete op.actionDefault; }],
  ['unknown default status', op => { op.actionDefault = 'declared'; }],
  ['null default status', op => { op.actionDefault = null; }],
  ['conflicting base action', op => { op.actionKind = 'cipher'; op.actionVerbs = { encode: 'encrypt', decode: 'decrypt' }; }],
  ['null base action is not permitted', op => { op.actionKind = null; }],
  ['base verbs alone are not permitted', op => { op.actionVerbs = { encode: 'encrypt', decode: 'decrypt' }; }],
  ['missing mode list', op => { delete op.actionModes; }],
  ['empty mode list', op => { op.actionModes = []; }],
  ['mode missing kind', op => { delete op.actionModes[0].actionKind; }],
  ['mode incomplete verbs', op => { delete op.actionModes[0].verbs.decode; }],
  ['mode fake direction', op => { op.actionModes[0].verbs.run = 'run'; }],
  ['overlapping modes', op => { op.actionModes[1].when.mode = 'plain'; }],
  ['secret mode selector', op => { op.params[0].sensitive = true; }],
  ['free text mode selector', op => { op.params[0].type = 'text'; }],
  ['inherited opt-in', op => { delete op.actionDefault; Object.setPrototypeOf(op, { actionDefault: 'unreviewed' }); }],
  ['hidden opt-in', op => { Object.defineProperty(op, 'actionDefault', { value: 'unreviewed', enumerable: false }); }],
];
for (const [name, mutate] of invalid) check(`reject ${name}`, () => {
  const op = descriptor(); mutate(op); assert.throws(() => validateOperationMetadata(op), TypeError);
});
check('declaration accessor is rejected without execution', () => {
  const op = descriptor(); let calls = 0;
  Object.defineProperty(op, 'actionDefault', { enumerable: true, get() { calls++; return 'unreviewed'; } });
  assert.throws(() => validateOperationMetadata(op), TypeError); assert.equal(calls, 0);
});
check('runtime mode accessor is rejected without execution', () => {
  let calls = 0; const params = {};
  Object.defineProperty(params, 'mode', { enumerable: true, get() { calls++; return 'encrypted'; } });
  assert.throws(() => operationMetadata(descriptor(), params), TypeError); assert.equal(calls, 0);
});
check('unrelated secret value is never read', () => {
  let calls = 0; const params = { mode: 'plain' };
  Object.defineProperty(params, 'password', { enumerable: true, get() { calls++; throw Error('secret read'); } });
  assert.equal(operationMetadata(descriptor(), params).actionKind, 'transform'); assert.equal(calls, 0);
});
check('false and zero conditions remain distinct from missing', () => {
  const op = descriptor(); op.params = [{ key: 'mode', type: 'select', options: [false, 0, 'auto'], default: 'auto' }];
  op.actionModes[0].when.mode = false; op.actionModes[1].when.mode = 0;
  assert.equal(operationMetadata(op).status, 'unreviewed');
  assert.equal(operationMetadata(op, { mode: false }).actionKind, 'transform');
  assert.equal(operationMetadata(op, { mode: 0 }).actionKind, 'cipher');
});
const failed = cases.filter(c => !c.pass);
console.log(JSON.stringify({ verdict: failed.length ? 'FAIL' : 'PASS', checks: cases.length, failed: failed.length, cases }, null, 2));
if (failed.length) process.exitCode = 1;
