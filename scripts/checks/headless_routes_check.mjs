/*
 * tools/headless_routes_check.mjs — Pure Node zero-DOM verification of all 14 application route controllers
 * and all 4 Tier C canvas state cores running strictly under MemoryPlatformAdapter.
 */
import assert from 'node:assert/strict';

// Poison browser globals so any hidden DOM / window / localStorage access fails immediately.
for (const key of ['window', 'document', 'localStorage', 'confirm']) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    get() {
      throw new Error(`Forbidden browser global accessed in headless layer: ${key}`);
    },
  });
}

import {
  APPLICATION_ROUTES,
  createToolboxEngine,
  createMemoryPlatformAdapter,
  createAppControllers,
  uiServices,
  configureUiServices,
} from '../../src/engine/index.js';
import { setCtfFeaturesHidden } from '../../src/engine/presentationPreferences.js';

const results = [];
const check = async (name, fn) => {
  await fn();
  results.push({ name, verdict: 'PASS' });
};

const engine = createToolboxEngine();
const platform = createMemoryPlatformAdapter({ initialRoute: '#/home' });
const app = createAppControllers({ engine, platform });

try {
  await check('all 14 APPLICATION_ROUTES have headless controller coverage', async () => {
    assert.equal(APPLICATION_ROUTES.length, 14);
    for (const r of APPLICATION_ROUTES) {
      assert(r in app.routes, `Missing headless controller for route: ${r}`);
    }
  });

  await check('navigationController: route transitions, catalog, search, and favorites via PlatformAdapter', async () => {
    await app.navigation.ready;
    const navRes = app.navigation.navigate('#/op/base64?dir=decode');
    assert.equal(navRes.ok, true);
    assert.equal(navRes.route.view, 'op');
    assert.equal(navRes.route.opId, 'base64');
    const catalog = app.navigation.getCatalog();
    assert(catalog.length > 10);
    const hits = app.navigation.search('base64');
    assert(hits.some((h) => h.id === 'base64'));
    assert.equal(await app.navigation.toggleFavorite('base64'), true);
    assert.equal(app.navigation.isFavorite('base64'), true);
    assert.equal(await app.navigation.toggleFavorite('base64'), false);
  });

  await check('navigationController: ctfFeaturesHidden keeps non-CTF #/op/<id> visible while masking CTF routes', async () => {
    setCtfFeaturesHidden(true);
    try {
      const okOp = app.navigation.navigate('#/op/base64');
      assert.equal(okOp.ok, true, 'Non-CTF op #/op/base64 must remain reachable when CTF features are hidden');
      const okSha = app.navigation.navigate('#/op/sha256');
      assert.equal(okSha.ok, true, 'Non-CTF op #/op/sha256 must remain reachable when CTF features are hidden');
      const maskedImg = app.navigation.navigate('#/codeimg');
      assert.equal(maskedImg.ok, false);
      assert.equal(maskedImg.reason, 'route-masked');
      const maskedCtfOp = app.navigation.navigate('#/op/pngChunkList');
      assert.equal(maskedCtfOp.ok, false);
      assert.equal(maskedCtfOp.reason, 'route-masked');
    } finally {
      setCtfFeaturesHidden(false);
    }
  });

  await check('operationController: consent callbacks invoke platform.consent.network and platform.consent.mainThread without TypeError', async () => {
    let networkCalled = 0;
    let mainThreadCalled = 0;
    const consentPlatform = createMemoryPlatformAdapter({
      initialRoute: '#/home',
      consent: {
        async network() { networkCalled++; return false; },
        async mainThread() { mainThreadCalled++; return true; },
      },
    });
    const fakeEngine = {
      ...engine,
      async executeOp(_opId, opts) {
        const netAllowed = await opts.confirmNetwork({ url: 'https://example.invalid' });
        const limitAllowed = await opts.confirmLimit('Confirm main thread');
        const customAllowed = await opts.confirmCustomMainThread('Confirm custom fallback');
        return { ok: true, text: `${netAllowed}:${limitAllowed}:${customAllowed}`, files: [], warnings: [] };
      },
    };
    const consentApp = createAppControllers({ engine: fakeEngine, platform: consentPlatform });
    try {
      await consentApp.routes.op.open('base64', { dir: 'encode', input: 'hi' });
      const res = await consentApp.routes.op.run();
      assert.equal(res.ok, true);
      assert.equal(res.text, 'false:true:true');
      assert.equal(networkCalled, 1);
      assert.equal(mainThreadCalled, 2);
    } finally {
      consentApp.dispose();
    }
  });

  await check('draftController: enforces secretPolicy & rejects recent-op history redline', async () => {
    const hist = await app.drafts.saveDraft('ebctf_recent_ops', { list: ['base64'] });
    assert.equal(hist.ok, false);
    assert.equal(hist.reason, 'no-history-redline');

    const saved = await app.drafts.saveDraft('op:base64', { opId: 'base64', input: 'SGVsbG8=', params: { urlsafe: false } });
    assert.equal(saved.ok, true);
    const loaded = await app.drafts.loadDraft('op:base64');
    assert.equal(loaded.input, 'SGVsbG8=');

    const secretSaved = await app.drafts.saveDraft('op:aes', { opId: 'aes', input: 'abc', params: { key: 'TOPSECRET', mode: 'CBC' } });
    assert.equal(secretSaved.ok, true);
    const secretLoaded = await app.drafts.loadDraft('op:aes');
    assert.equal(secretLoaded?.params?.key || '', '');
    assert.equal(secretLoaded?.params?.mode, 'CBC');
    await app.drafts.clearAllDrafts();
  });

  await check('Route #1 homeController: One-Key Smart Decode executes headlessly', async () => {
    app.routes.home.setInput('SGVsbG8gV29ybGQ=');
    const res = await app.routes.home.runDecode({ maxDepth: 1, timeBudget: 2000 });
    assert.equal(res.ok, true);
    assert(Array.isArray(res.candidates));
    app.routes.home.clear();
  });

  await check('Route #2 operationController: open, decode, chain, report & stage to recipe', async () => {
    const opened = await app.routes.op.open('base64', { dir: 'decode', input: 'SGVsbG8=' });
    assert.equal(opened.ok, true);
    assert(opened.partition.advanced.length >= 5, 'Base64 advanced params must be partitioned');
    const res = await app.routes.op.run();
    assert.equal(res.ok, true);
    assert.equal(app.routes.op.getState().output, 'Hello');
    const rep = app.routes.op.buildReport();
    assert(rep.markdown.includes('Hello'));
    const staged = app.routes.op.sendToRecipe();
    assert.equal(staged.route, '#/recipe');
  });

  await check('Routes #3 & #4 recipeController: handoff, multi-step bake, undo/redo, sanitized export & node graph core', async () => {
    const consumed = await app.routes.recipe.consumePendingHandoff();
    assert.equal(consumed.opId, 'base64');
    const baked1 = await app.routes.recipe.bake();
    assert.equal(baked1.ok, true);
    assert.equal(baked1.output, 'Hello');

    const addRes = await app.routes.recipe.addStep('base16', { dir: 'encode' });
    assert.equal(addRes.ok, true);
    const baked2 = await app.routes.recipe.bake();
    assert.equal(baked2.ok, true);
    assert.equal(baked2.output.replace(/\s+/g, '').toLowerCase(), '48656c6c6f');

    assert.equal(app.routes.recipe.undo(), true);
    assert.equal(app.routes.recipe.getState().steps.length, 1);
    assert.equal(app.routes.recipe.redo(), true);
    assert.equal(app.routes.recipe.getState().steps.length, 2);

    await app.routes.recipe.addStep('aes', { dir: 'encode', params: { key: 'TOPSECRETKEY1234', mode: 'CBC' } });
    const exported = JSON.parse(app.routes.recipe.exportJson({ includeInput: true }));
    assert.equal(exported.steps.length, 3);
    const aesStep = exported.steps[2];
    assert.equal(aesStep.opId, 'aes');
    assert.equal('value' in aesStep.params, false, 'exportJson must unwrap filterParams().value, not embed { value, stripped }');
    assert.equal('stripped' in aesStep.params, false, 'exportJson must not leak stripped metadata keys');
    assert.equal(aesStep.params.key, '', 'AES key must be blanked in exported JSON');
    assert.equal(aesStep.params.mode, 'CBC', 'Non-sensitive AES params must be preserved');

    const nodeCore = await app.routes.nodes.loadNodeGraphCore();
    assert(nodeCore && typeof nodeCore === 'object');
  });

  await check('Routes #5, #6, #7 gmController: sections, audit tabs, SM self-test and runGmEval', async () => {
    app.routes.gm.setSection('audit');
    app.routes.gm.setAuditTab('rsa');
    assert.equal(app.routes.gm.getState().section, 'audit');
    assert.equal(app.routes.gm.getState().auditTab, 'rsa');
    const st = await app.routes.gm.runSelfTest();
    assert.equal(st.ok, true);
    const evalRes = await app.routes.gm.runGmEval('', { preset: 'demo_l3', outputFormat: 'json' });
    assert.equal(evalRes.ok, true, `gmController.runGmEval failed: ${evalRes.error || ''}`);
    const parsedEval = JSON.parse(evalRes.text);
    assert(parsedEval && typeof parsedEval === 'object');
  });

  await check('Routes #8-#14 domain view controllers: inspect, codeimg, quickconv, all, plugins, tools, about', async () => {
    const ins = await app.routes.inspect.analyzeText('A\u200BB');
    assert(ins && typeof ins === 'object');

    const ciModel = await app.routes.codeimg.loadModel();
    assert(ciModel && typeof ciModel === 'object');

    const qc = app.routes.quickconv.convertNumber('255');
    assert.equal(qc.intConversions.hex.toLowerCase(), '0xff');

    const sections = app.routes.all.listSections('base64');
    assert(sections.length === 1 && sections[0].ops.some((o) => o.id === 'base64'));

    const packs = await app.routes.plugins.loadOfflinePacks();
    assert(packs && typeof packs === 'object');

    const catalog = await app.routes.tools.loadCatalog();
    assert(catalog && typeof catalog === 'object');

    const about = app.routes.about.getSummary();
    assert(about.operationCount > 1000 && typeof about.version === 'string');
  });

  await check('Tier C zero-style canvas state cores: ImageCanvasViewport, HexGridView, SymbolGridPad, NodeGraphCanvas', async () => {
    const img = app.tierC.createImageCanvasCore({ width: 320, height: 240 });
    assert.equal(img.setZoom(2).zoom, 2);
    assert.equal(img.panBy(10, -5).panX, 10);
    assert.equal(img.reset().zoom, 1);

    const hex = app.tierC.createHexGridCore(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    const rows = hex.sliceRows(0, 1);
    assert.equal(rows[0].hex, '89 50 4e 47');
    assert.equal(rows[0].ascii, '.PNG');

    const pad = app.tierC.createSymbolPadCore();
    pad.append('.-');
    pad.append('-...');
    assert.equal(pad.serialize(), '.- -...');
    assert.equal(pad.backspace(), '.-');

    const ng = app.tierC.createNodeGraphCore();
    const n1 = ng.addNode({ opId: 'base64' });
    const n2 = ng.addNode({ opId: 'hex' });
    assert.equal(ng.connect(n1.id, n2.id), true);
    assert.equal(ng.connect(n1.id, n1.id), false);
    assert.equal(ng.snapshot().edges.length, 1);
  });

  await check('uiServices operates without window globals', async () => {
    configureUiServices({ t: (k) => `tr:${k}`, runtime: 'headless' });
    assert.equal(uiServices.t('ui.edu.title'), 'tr:ui.edu.title');
    assert.equal(uiServices.getRuntime(), 'headless');
  });

  console.log(JSON.stringify({ verdict: 'PASS', passed: results.length, failed: 0, results }, null, 2));
} finally {
  app.dispose();
  await engine.edu.ready().catch(() => {});
}
