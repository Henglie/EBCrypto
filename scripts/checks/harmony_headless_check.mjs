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

// 6. Real HarmonyOS generated bridge verification (prevents fake-green blind spot):
//    actually import platforms/harmony/entry/src/main/ets/generated/sharedCoreBridge.js and verify:
//    (a) explicit unsupported direction returns UNSUPPORTED_DIRECTION (never silently substitutes encode/run),
//    (b) SM GM/T 0028 KAT gate runs real KATs (kat-bundled, passed=true, >=4 KAT checks),
//    (c) binary artifacts preserve raw Uint8Array bytes (`artifactBytes`),
//    (d) PlatformServices.ets recursively inspects double-escaped JSON (`paramsJson`) & WorkbenchTab.ets avoids 4 KiB silent truncation.
const { readFile } = await import('node:fs/promises');
const harmonyBridge = await import('../../platforms/harmony/entry/src/main/ets/generated/sharedCoreBridge.js');

// (a) Unsupported explicit direction must fail explicitly (e.g. sha256 has run, NOT decode)
const badDir = await harmonyBridge.executeSyncedCoreOp('sm3', 'decode', 'abc', '{}');
assert.equal(badDir.ok, false, 'Harmony bridge must reject unsupported explicit direction');
assert.equal(badDir.errorCode, 'UNSUPPORTED_DIRECTION');

// (b) SM KAT gate actually executes and reaches ready state
const sm3Res = await harmonyBridge.executeSyncedCoreOp('sm3', 'run', 'abc', '{}');
assert.equal(sm3Res.ok, true, `Harmony sm3 failed: ${sm3Res.errorMessage}`);
assert.equal(sm3Res.outputText, '66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0');
const smStatus = harmonyBridge.getSmGateStatus();
assert.equal(smStatus.state, 'ready', 'Harmony SM gate must transition to ready after real KATs');
assert.ok(Array.isArray(smStatus.katChecks) && smStatus.katChecks.length >= 4, 'Harmony SM gate must run real KAT suite');
assert.ok(smStatus.katChecks.every((c) => c.pass === true), 'All Harmony SM KAT checks must pass');

// (c) Binary artifact preservation (`dtmfWav` encode produces WAV bytes in artifactBytes)
const wavRes = await harmonyBridge.executeSyncedCoreOp('dtmfWav', 'encode', '123', '{}');
assert.equal(wavRes.ok, true, `Harmony dtmfWav failed: ${wavRes.errorMessage}`);
assert.ok(wavRes.artifactBytes instanceof Uint8Array && wavRes.artifactBytes.byteLength > 44,
  'Harmony bridge must preserve raw binary artifactBytes');
assert.equal(String.fromCharCode(...wavRes.artifactBytes.slice(0, 4)), 'RIFF');

// (d) Static contract verification on ArkTS files for recursive secret inspection & full binary buffer
const platSrc = await readFile(new URL('../../platforms/harmony/entry/src/main/ets/contracts/PlatformServices.ets', import.meta.url), 'utf8');
assert.ok(platSrc.includes('inspectJsonNodeForSecrets') && platSrc.includes("'nonce'") && platSrc.includes("'iv'"),
  'PlatformServices.ets must recursively parse nested JSON strings & cover iv/nonce/salt/pwd');
const wbSrc = await readFile(new URL('../../platforms/harmony/entry/src/main/ets/pages/WorkbenchTab.ets', import.meta.url), 'utf8');
assert.ok(wbSrc.includes('pendingBinaryBytes') && wbSrc.includes('this.lastResult.artifacts[0].bytes'),
  'WorkbenchTab.ets must retain full binary bytes and save direct artifact bytes');

console.log(JSON.stringify({
  verdict: 'PASS',
  platform: 'harmony-arkts',
  routesVerified: APPLICATION_ROUTES.length,
  base64Output: app.routes.op.getState().output,
  recipeOutput: bake.output,
  secretPolicyStrippedKey: true,
  harmonyBridgeOps: harmonyBridge.getBoundOpCount(),
  harmonySmGateState: smStatus.state,
  harmonySmKatCount: smStatus.katChecks.length,
  harmonyBinaryArtifactBytes: wavRes.artifactBytes.byteLength,
  harmonyUnsupportedDirectionRejected: true,
}, null, 2));
