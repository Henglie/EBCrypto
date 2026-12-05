// Validate a development audit ledger without executing algorithm inputs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sorted = values => [...values].sort();
function unique(values, label) {
  assert(Array.isArray(values), label + ': expected array');
  assert.equal(new Set(values).size, values.length, label + ': duplicates');
}
function index(rows, key, label) {
  assert(Array.isArray(rows), label + ': expected rows');
  unique(rows.map(row => row[key]), label);
  return new Map(rows.map(row => [row[key], row]));
}

export async function currentOperationInventory(root = process.cwd()) {
  const moduleAt = path => import(pathToFileURL(resolve(root, path)).href);
  await moduleAt('src/core/registerAll.js');
  const { OPS, addCategory, canonicalOpId } = await moduleAt('src/core/registry.js');
  const { operationMetadata, operationTags } = await moduleAt('src/core/operationMetadata.js');
  const { BATCH_TASK_OPS } = await moduleAt('src/core/batchTaskContract.js');
  const official = [];
  const setup = (await moduleAt('addons/dcode-extras-2026-10/index.js')).default;
  await setup({ registerOp: op => official.push(op), addCategory, addMessages() {}, log() {} });
  const rows = [...OPS.map(op => ({ op, origin: 'main' })), ...official.map(op => ({ op, origin: 'official' }))]
    .map(({ op, origin }) => ({ id: op.id, origin, category: op.cat, family: op.family || null,
      tags: operationTags(op), actionStatus: operationMetadata(op).status, batchEnabled: BATCH_TASK_OPS.includes(op.id) }));
  unique(rows.map(row => row.id), 'live operation IDs');
  return { rows, canonicalOpId };
}

export function validateAuditLedger(ledger, live, expectedCards) {
  assert.equal(ledger.schemaVersion, 1, 'Unsupported audit schema');
  const inventory = index(ledger.operations, 'id', 'operations');
  assert.deepEqual(sorted(inventory.keys()), sorted(live.map(row => row.id)), 'Operation inventory drift');
  for (const row of live) assert.deepEqual(inventory.get(row.id), row, 'Live classification drift: ' + row.id);
  const cards = index(ledger.cards, 'id', 'cards');
  assert.deepEqual(sorted(cards.keys()), sorted(expectedCards), 'Card universe changed');
  const axes = index(ledger.axes, 'id', 'axes');
  const sources = index(ledger.sources, 'id', 'sources');
  const receipts = index(ledger.receipts, 'id', 'receipts');
  for (const source of sources.values()) {
    assert(typeof source.path === 'string' && source.path, 'Missing source path');
    assert(/^[a-f0-9]{64}$/.test(source.sha256), 'Invalid source digest: ' + source.id);
  }
  for (const card of cards.values()) {
    unique(card.axes, 'Card axes: ' + card.id);
    card.axes.forEach(axis => assert(axes.has(axis), 'Unknown card axis: ' + axis));
    unique(card.operationIds, 'Card operations: ' + card.id);
    card.operationIds.forEach(id => assert(inventory.has(id), 'Unknown scoped operation: ' + id));
    assert(card.sources.length, 'Card needs its scope source: ' + card.id);
    unique(card.sources, 'Card sources: ' + card.id);
    card.sources.forEach(id => assert(sources.has(id), 'Missing card source: ' + id));
    assert(Array.isArray(card.originalIds) && Array.isArray(card.identityMap), 'Missing original scope: ' + card.id);
    assert.deepEqual(sorted(card.identityMap.map(row => row.originalId)), sorted(card.originalIds), 'Original scope lost: ' + card.id);
    assert.deepEqual(sorted(card.operationIds), sorted(new Set(card.identityMap.filter(row => row.opId).map(row => row.opId))), 'Expanded canonical scope: ' + card.id);
    for (const row of card.identityMap) {
      assert(['canonical', 'alias', 'non-operation', 'unresolved'].includes(row.kind), 'Invalid identity mapping');
      if (row.kind === 'canonical' || row.kind === 'alias') assert(card.operationIds.includes(row.opId), 'Canonical scope lost');
      else assert(row.opId === null && row.reason, 'Unresolved identity needs a reason');
    }
  }
  for (const receipt of receipts.values()) {
    assert(['evidence', 'candidate', 'integration', 'independent'].includes(receipt.stage), 'Invalid receipt stage');
    assert(sources.has(receipt.source), 'Missing receipt source');
    assert(cards.has(receipt.cardId), 'Unknown receipt card');
    receipt.operationIds.forEach(id => assert(inventory.has(id), 'Unknown receipt operation'));
    receipt.axes.forEach(axis => assert(axes.has(axis), 'Unknown receipt axis'));
    const authorCard = cards.get(receipt.cardId);
    assert(receipt.operationIds.every(id => authorCard.operationIds.includes(id)), 'Receipt exceeds card scope');
    assert(receipt.axes.every(axis => authorCard.axes.includes(axis)), 'Receipt exceeds card axes');
    assert(typeof receipt.actor === 'string' && receipt.actor, 'Receipt needs an author identity');
    assert(['PASS', 'FAIL', 'BLOCKED', 'UNTESTED'].includes(receipt.result), 'Receipt needs an explicit result');
    assert(sources.get(receipt.source).kind === 'execution-receipt', 'Receipt source must contain execution evidence');
  }
  const pairs = new Map();
  const totals = {};
  for (const row of ledger.assignments) {
    const key = row.opId + '\0' + row.axis;
    assert(!pairs.has(key), 'Duplicate active ownership: ' + row.opId + '/' + row.axis);
    pairs.set(key, row);
    assert(inventory.has(row.opId) && axes.has(row.axis), 'Unknown assignment subject');
    const owner = cards.get(row.ownerCard);
    assert(owner, 'Unknown assignment owner: ' + row.ownerCard);
    assert(['exact-scope', 'needs-scope'].includes(row.ownerKind), 'Invalid owner kind');
    if (row.ownerKind === 'exact-scope') {
      assert(owner.operationIds.includes(row.opId) && owner.axes.includes(row.axis), 'Owner exceeds frozen scope');
    } else {
      assert.equal(row.ownerCard, axes.get(row.axis).coordinator, 'Gap must have its declared coordinator');
      assert.equal(row.review.state, 'unreviewed', 'Unfrozen scope cannot be passed');
    }
    unique(row.sourceCards, 'Assignment source cards');
    row.sourceCards.forEach(id => assert(cards.has(id), 'Unknown supporting card'));
    const review = row.review;
    assert(['unreviewed', 'partial', 'verified', 'not-applicable'].includes(review.state), 'Invalid review state');
    for (const stage of ['evidence', 'candidate', 'integration', 'independent']) {
      unique(review[stage], 'Review receipts: ' + stage);
      for (const id of review[stage]) {
        const receipt = receipts.get(id);
        assert(receipt && receipt.stage === stage, 'Receipt stage mismatch');
        assert(receipt.operationIds.includes(row.opId) && receipt.axes.includes(row.axis), 'Receipt does not cover assignment');
      }
    }
    if (review.state === 'verified') {
      assert(review.integration.length && review.independent.length, 'Verified needs integration and independent evidence');
      const integrated = review.integration.map(id => receipts.get(id));
      const authors = [...review.candidate, ...review.integration].map(id => receipts.get(id).actor);
      assert(integrated.every(item => item.result === 'PASS'), 'Verified integration must pass');
      for (const id of review.independent) {
        const independent = receipts.get(id);
        assert.equal(independent.result, 'PASS', 'Verified independent review must pass');
        assert(!authors.includes(independent.actor), 'Independent reviewer cannot be the author or integrator');
        assert(integrated.every(item => item.source !== independent.source && sources.get(item.source).sha256 !== sources.get(independent.source).sha256), 'Independent evidence must differ');
      }
    }
    if (review.state === 'not-applicable') assert(review.evidence.length && review.reason, 'Inapplicable needs reason and evidence');
    if (review.state === 'partial') assert(review.evidence.length || review.integration.length, 'Partial needs scoped evidence');
    totals[row.axis] = (totals[row.axis] || 0) + 1;
  }
  for (const axis of axes.values()) {
    assert(cards.has(axis.coordinator), 'Unknown axis coordinator');
    assert(['all', 'official', 'linked'].includes(axis.coverage), 'Unknown coverage rule');
    for (const op of live) if (axis.coverage === 'all' || axis.coverage === 'official' && op.origin === 'official') {
      assert(pairs.has(op.id + '\0' + axis.id), 'Missing audit assignment: ' + op.id + '/' + axis.id);
    }
  }
  for (const card of cards.values()) for (const opId of card.operationIds) for (const axis of card.axes) {
    assert(pairs.has(opId + '\0' + axis), 'Missing linked audit assignment: ' + opId + '/' + axis);
    assert(pairs.get(opId + '\0' + axis).sourceCards.includes(card.id), 'Missing supporting scope card');
  }
  return { verdict: 'PASS', operations: inventory.size, cards: cards.size, axes: axes.size,
    assignments: pairs.size, sources: sources.size, receipts: receipts.size, byAxis: totals,
    limitation: 'Governance integrity only; no algorithm correctness, UI acceptance or node readiness is inferred.' };
}

export async function checkAuditFile(file, root = process.cwd()) {
  const ledger = JSON.parse(await readFile(resolve(file), 'utf8'));
  function local(path) {
    assert(typeof path === 'string' && path && !isAbsolute(path), 'Source must be relative');
    const target = resolve(root, path), rel = relative(root, target);
    assert(!rel.startsWith('..') && !isAbsolute(rel), 'Source escapes repository');
    return target;
  }
  for (const source of ledger.sources) assert.equal(hash(await readFile(local(source.path))), source.sha256, 'Source drift: ' + source.path);
  const universe = ledger.sources.find(row => row.id === ledger.cardUniverseSource);
  assert(universe, 'Missing independent card universe');
  const frozen = JSON.parse(await readFile(local(universe.path), 'utf8'));
  const expected = frozen.cards.map(card => card.cardId);
  const sourceMap = new Map(ledger.sources.map(source => [source.id, source]));
  const { rows, canonicalOpId } = await currentOperationInventory(root);
  const liveIds = new Set(rows.map(row => row.id));
  for (const card of ledger.cards) {
    const original = frozen.cards.find(item => item.cardId === card.id);
    assert(original, 'Card outside frozen universe');
    assert.deepEqual(card.originalIds, original.scope.originalIds, 'Frozen scope changed: ' + card.id);
    assert.deepEqual(card.axes, original.auditAxes, 'Frozen axes changed: ' + card.id);
    const expectedScopeSources = original.scope.sourceFiles.length ? original.scope.sourceFiles : [{ path: frozen.boardSnapshot.path, sha256: frozen.boardSnapshot.sha256 }];
    for (const source of expectedScopeSources) {
      assert(card.sources.some(id => {
        const actual = sourceMap.get(id);
        return actual?.originPath === source.path && actual.sha256 === source.sha256;
      }), 'Card source is unrelated to its frozen scope: ' + card.id);
    }
  }
  for (const card of ledger.cards) for (const item of card.identityMap) {
    const current = liveIds.has(item.originalId) ? item.originalId : canonicalOpId(item.originalId);
    if (liveIds.has(current)) assert(item.kind === (current === item.originalId ? 'canonical' : 'alias') && item.opId === current, 'Known identity cannot be unresolved');
    if (item.kind === 'alias') assert.equal(canonicalOpId(item.originalId), item.opId, 'Alias drift: ' + item.originalId);
    if (item.kind === 'canonical') assert.equal(item.originalId, item.opId, 'Canonical ID changed');
  }
  const policy = sourceMap.get(ledger.policySource);
  assert(policy, 'Missing frozen audit policy');
  const rules = JSON.parse(await readFile(local(policy.path), 'utf8'));
  assert.deepEqual(ledger.axes.map(({ id, coordinator, coverage }) => ({ id, coordinator, coverage })), rules.axes, 'Audit coverage policy changed');
  for (const receipt of ledger.receipts) {
    const source = sourceMap.get(receipt.source);
    assert(source?.kind === 'execution-receipt', 'Receipt source is not execution evidence');
    const body = JSON.parse(await readFile(local(source.path), 'utf8'));
    assert.deepEqual(body, receipt, 'Receipt declaration differs from its execution record');
  }
  return validateAuditLedger(ledger, rows, expected);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    assert(process.argv[2], 'Usage: node tools/operation_audit_check.mjs <ledger.json>');
    console.log(JSON.stringify(await checkAuditFile(process.argv[2]), null, 2));
  } catch (error) {
    console.error(JSON.stringify({ verdict: 'FAIL', error: error.message }));
    process.exitCode = 1;
  }
}
