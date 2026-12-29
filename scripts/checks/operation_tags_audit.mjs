// Canonical semantic tag vocabulary, i18n parity & axis coverage gate.
// Inspects ALL registered built-in and official extension operations (zero execution).
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BANNED_TAG_ALIASES = Object.freeze({
  'math:numbertheory': 'math:number-theory',
  'domain:math': 'domain:mathematics',
  'data:binary': 'data:bytes',
  'data:files': 'data:file',
  'domain:compression': 'domain:encoding (or domain:archive)',
  'purpose:education': 'scope:education',
  'purpose:simulation': 'scope:simulation',
});

export const SEMANTIC_AXES = Object.freeze(['domain', 'purpose', 'data', 'scope', 'math']);

function resolveRepoRoot(explicitRoot) {
  if (explicitRoot) return explicitRoot instanceof URL ? explicitRoot : pathToFileURL(resolve(explicitRoot) + '/');
  const localRoot = new URL('../../', import.meta.url);
  if (existsSync(new URL('src/core/registerAll.js', localRoot))) return localRoot;
  return pathToFileURL(resolve(process.cwd()) + '/');
}

export async function auditOperationTags({ rootDir = null, strict = true } = {}) {
  const root = resolveRepoRoot(rootDir);
  await import(new URL('src/core/registerAll.js', root).href);
  const { OPS, CATEGORIES } = await import(new URL('src/core/registry.js', root).href);
  const { operationMetadata, validateOperationMetadata } = await import(new URL('src/core/operationMetadata.js', root).href);
  const zh = (await import(new URL('src/i18n/zh.js', root).href)).default;
  const en = (await import(new URL('src/i18n/en.js', root).href)).default;

  const official = [];
  const loadingErrors = [];
  const loadAddon = (await import(new URL('addons/dcode-extras-2026-10/index.js', root).href)).default;
  await loadAddon({
    registerOp: op => official.push(op),
    addCategory() {},
    addMessages() {},
    log: message => { if (/failed:/i.test(message)) loadingErrors.push(message); },
  });
  if (loadingErrors.length) throw new Error('Official extension failed to load: ' + loadingErrors.join('; '));

  const pluginCats = new Set(CATEGORIES.filter(c => c.plugin).map(c => c.id));
  const usedTags = new Set();
  const bannedAliasHits = [];
  const declaredWithEmptyTags = [];
  const missingZhTags = new Set();
  const missingEnTags = new Set();
  const scopeCategoryViolations = [];
  const mainMissingDomain = [];
  const officialMissingDomain = [];

  let declaredOps = 0;
  let unreviewedOps = 0;
  let conditionalActionOps = 0;
  let opsWithSemanticTags = 0;

  const axisCoverage = {
    all: Object.fromEntries(SEMANTIC_AXES.map(a => [a, 0])),
    main: Object.fromEntries(SEMANTIC_AXES.map(a => [a, 0])),
    official: Object.fromEntries(SEMANTIC_AXES.map(a => [a, 0])),
  };

  const allOps = [
    ...OPS.map(op => ({ origin: 'main', op })),
    ...official.map(op => ({ origin: 'official', op })),
  ];
  assert.equal(new Set(allOps.map(x => x.op.id)).size, allOps.length, 'Duplicate operation IDs across main + official');

  for (const { origin, op } of allOps) {
    validateOperationMetadata(op);
    const meta = operationMetadata(op);
    if (meta.status === 'declared') declaredOps++;
    else unreviewedOps++;
    if (op.actionDefault === 'unreviewed') conditionalActionOps++;

    const rawTags = Array.isArray(op.tags) ? op.tags : [];
    if (op.metadataVersion && rawTags.length === 0) {
      declaredWithEmptyTags.push({ id: op.id, origin, cat: op.cat });
    }

    const effectiveTags = meta.tags;
    if (effectiveTags.length > 0) opsWithSemanticTags++;

    const axesPresent = new Set();
    for (const tag of effectiveTags) {
      usedTags.add(tag);
      const axis = tag.slice(0, tag.indexOf(':'));
      if (SEMANTIC_AXES.includes(axis)) axesPresent.add(axis);
      if (Object.prototype.hasOwnProperty.call(BANNED_TAG_ALIASES, tag)) {
        bannedAliasHits.push({ id: op.id, origin, tag, canonical: BANNED_TAG_ALIASES[tag] });
      }
      const i18nKey = 'tag.' + tag;
      if (!Object.prototype.hasOwnProperty.call(zh, i18nKey)) missingZhTags.add(tag);
      if (!Object.prototype.hasOwnProperty.call(en, i18nKey)) missingEnTags.add(tag);
    }

    for (const axis of axesPresent) {
      axisCoverage.all[axis]++;
      axisCoverage[origin][axis]++;
    }

    if (op.metadataVersion && !axesPresent.has('domain')) {
      const rec = { id: op.id, cat: op.cat, tags: rawTags };
      if (origin === 'main') mainMissingDomain.push(rec);
      else officialMissingDomain.push(rec);
    }

    if (origin === 'main' && !pluginCats.has(op.cat)
      && effectiveTags.some(t => t === 'scope:education' || t === 'scope:simulation')
      && op.cat !== 'teaching') {
      scopeCategoryViolations.push({ id: op.id, cat: op.cat });
    }
  }

  const report = {
    totalOps: allOps.length,
    mainOps: OPS.length,
    officialOps: official.length,
    declaredOps,
    unreviewedOps,
    conditionalActionOps,
    opsWithSemanticTags,
    uniqueSemanticTags: usedTags.size,
    axisCoverage,
    declaredWithEmptyTags,
    bannedAliasHits,
    missingZhTags: [...missingZhTags].sort(),
    missingEnTags: [...missingEnTags].sort(),
    scopeCategoryViolations,
    mainMissingDomain,
    officialMissingDomainCount: officialMissingDomain.length,
    officialMissingDomainIds: officialMissingDomain.map(x => x.id),
    scope: 'Canonical semantic tag vocabulary, i18n tag.<token> parity, banned alias gate, and honest axis coverage across main + official extension operations',
    verdict: 'PASS',
  };

  if (strict) {
    assert.deepEqual(declaredWithEmptyTags, [], `Declared ops with empty tags: ${JSON.stringify(declaredWithEmptyTags)}`);
    assert.deepEqual(bannedAliasHits, [], `Banned tag aliases found: ${JSON.stringify(bannedAliasHits)}`);
    assert.deepEqual([...missingZhTags], [], `Missing tag.* in zh.js: ${[...missingZhTags].join(', ')}`);
    assert.deepEqual([...missingEnTags], [], `Missing tag.* in en.js: ${[...missingEnTags].join(', ')}`);
    assert.deepEqual(scopeCategoryViolations, [], `Educational/simulation scope ops outside teaching: ${JSON.stringify(scopeCategoryViolations)}`);
    assert.deepEqual(mainMissingDomain, [], `Declared main ops missing domain:* tag: ${JSON.stringify(mainMissingDomain)}`);
  }

  return report;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const report = await auditOperationTags({ strict: true });
  console.log(JSON.stringify(report));
}
