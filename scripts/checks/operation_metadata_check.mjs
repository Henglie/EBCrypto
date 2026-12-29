// Structural metadata gate. Unreviewed legacy entries are reported explicitly;
// this does not execute or semantically audit every operation.
import assert from 'node:assert/strict';
import '../../src/core/registerAll.js';
import { OPS, CATEGORIES } from '../../src/core/registry.js';
import { getCryptoTraits } from '../../src/core/cryptoTraits.js';
import { CORE_OP_STUBS } from '../../src/core/lazyTables.generated.js';
import { operationMetadata, operationMetadataDeclaration, operationTags, validateOperationMetadata } from '../../src/core/operationMetadata.js';
import { operationOutputDeclaration } from '../../src/core/operationOutputs.js';
const stubs = new Map(CORE_OP_STUBS.map(stub => [stub.id, stub]));
let declared = 0;
for (const op of OPS) {
  validateOperationMetadata(op);
  const metadata = operationMetadata(op);
  if (metadata.status === 'declared') declared++;
  const stub = stubs.get(op.id); assert(stub, `Missing lazy stub: ${op.id}`);
  assert.deepEqual(stub.outputPorts || null, operationOutputDeclaration(op) && JSON.parse(JSON.stringify(operationOutputDeclaration(op))), `Lazy output declaration differs: ${op.id}`);
  const classification = { id:stub.id,cat:stub.cat,family:stub.family || undefined,...(stub.cryptoTags ? {cryptoTags:stub.cryptoTags}:{}),__stub:true,
    ...stub.operationMetadata,...getCryptoTraits(stub.id),availableDirections:stub.availableDirections || [],params:stub.actionParams || [] };
  assert.deepEqual(operationTags(classification), operationTags(op), `Lazy classification differs: ${op.id}`);
  if (metadata.tags.some(tag => tag === 'scope:education' || tag === 'scope:simulation')) {
    assert.equal(op.cat, 'teaching', `Educational scope is outside its category: ${op.id}`);
  }
  assert.deepEqual(stub.operationMetadata || {}, operationMetadataDeclaration(op), `Lazy declaration differs: ${op.id}`);
  if (stub.operationMetadata) {
    const view = { id:stub.id,cat:stub.cat,family:stub.family || undefined,__stub:true,...stub.operationMetadata,
      availableDirections:stub.availableDirections,params:stub.actionParams || [] };
    validateOperationMetadata(view);
    assert.deepEqual(operationMetadata(view).actions, metadata.actions, `Lazy action differs: ${op.id}`);
  }
}
assert.equal(CATEGORIES.filter(cat => !cat.plugin).at(-1)?.id, 'teaching', 'Teaching must close the built-in categories');
const teachingIndex = CATEGORIES.findIndex(cat => cat.id === 'teaching');
assert(CATEGORIES.every((cat, index) => !cat.plugin || index > teachingIndex), 'Extension categories must follow teaching');
console.log(JSON.stringify({ verdict:'PASS', operations:OPS.length, declared, unreviewed:OPS.length-declared,
  scope:'Main registry declarations, lazy/eager classification parity and educational category rule; not full semantic or port-adapter acceptance' }));
