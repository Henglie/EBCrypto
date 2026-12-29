#!/usr/bin/env node
/*
 * tools/harmony_headless_check.mjs — MT878 HarmonyOS Headless Controller Parity Gate.
 *
 * Verifies that an ArkTS/HarmonyOS host implementing PlatformAdapter (zero DOM, zero browser globals)
 * can drive the exact same single-source headless engine & 14-route controllers as Web/Desktop.
 */
import assert from 'node:assert/strict';

// Remove DOM/browser globals to mirror real HarmonyOS ArkTS zero-DOM runtime
for (const k of ['window', 'document', 'localStorage', 'sessionStorage', 'confirm', 'alert']) {
  try { delete globalThis[k]; } catch {
    Object.defineProperty(globalThis, k, { configurable: true, value: undefined });
  }
}

const {
  createToolboxEngine,
  createAppControllers,
  createMemoryPlatformAdapter,
  validatePlatformAdapter,
  APPLICATION_ROUTES,
} = await import('../../src/engine/index.js');

function createHarmonyPlatformAdapter() {
  const adapter = createMemoryPlatformAdapter({
    initialRoute: '#/home',
    locale: 'zh-CN',
    capabilities: {
      clipboard: true,
      storage: true,
      worker: false,
      localBridge: false,
      files: true,
    },
  });
  validatePlatformAdapter(adapter);
  return adapter;
}

const platform = createHarmonyPlatformAdapter();
const engine = createToolboxEngine();
await engine.init?.();
const app = createAppControllers({ engine, platform });

// 1. All 14 routes navigable via HarmonyPlatformAdapter
for (const r of APPLICATION_ROUTES) {
  const hash = r === 'op' ? '#/op/base64?dir=decode' : `#/${r}`;
  app.navigation.navigate(hash);
  assert.equal(app.navigation.getState().route.view, r, `route ${r}`);
}

// 2. Operation execution (Base64 decode)
const opened = await app.routes.op.open('base64', { dir: 'decode' });
assert.equal(opened.ok, true);
app.routes.op.setInput('SGFybW9ueU9TIEhlYWRsZXNz');
const runRes = await app.routes.op.run();
assert.equal(runRes.ok, true);
assert.equal(app.routes.op.getState().output, 'HarmonyOS Headless');

// 3. Home smart decode
app.routes.home.setInput('SGVsbG8=');
const homeRes = await app.routes.home.runDecode({ maxDepth: 1, timeBudget: 1500 });
assert.ok(Array.isArray(homeRes.candidates));

// 4. Recipe multi-step bake
await app.routes.recipe.addStep('base64', { dir: 'encode' });
await app.routes.recipe.addStep('hex', { dir: 'encode' });
app.routes.recipe.setInput('HM');
const bake = await app.routes.recipe.bake();
assert.equal(bake.ok, true);
assert.ok(String(bake.output || '').length > 0);

// 5. Draft secretPolicy enforcement on Harmony KV storage
await app.drafts.saveDraft('op:sm4', { opId: 'sm4', input: 'secret', params: { key: '0123456789abcdef', mode: 'CBC' } });
const restored = await app.drafts.loadDraft('op:sm4');
assert.ok(!restored?.params?.key, 'sensitive SM4 key must never persist in Harmony KV');

console.log(JSON.stringify({
  verdict: 'PASS',
  platform: 'harmony-arkts',
  routesVerified: APPLICATION_ROUTES.length,
  base64Output: app.routes.op.getState().output,
  recipeOutput: bake.output,
  secretPolicyStrippedKey: true,
}, null, 2));
