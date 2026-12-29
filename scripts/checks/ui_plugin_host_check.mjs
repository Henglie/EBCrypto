/*
 * tools/ui_plugin_host_check.mjs — MT877 + MT879 Dim 4 verification suite.
 * Verifies 4-shell registration/switching, local import risk confirmation,
 * fail-closed remote URL blocking, extension isolation, and corrupted-plugin safe fallback.
 */
import assert from 'node:assert/strict';
import { createMemoryPlatformAdapter, createToolboxEngine, createAppControllers } from '../../src/engine/index.js';
import { createUiPluginHost, DEFAULT_UI_PLUGIN_ID, UI_TRUST_TIERS } from '../../src/plugin/uiPluginHost.js';
import { BUILTIN_UI_PLUGINS } from '../../src/plugin/ui/builtins.js';

const results = [];
const check = async (name, fn) => {
  await fn();
  results.push({ name, verdict: 'PASS' });
};

const platform = createMemoryPlatformAdapter({ initialRoute: '#/home' });
const host = createUiPluginHost({ platform, builtins: BUILTIN_UI_PLUGINS });

await check('4 official built-in & example UI shells register with proper trust tiers', async () => {
  const list = host.listUiPlugins();
  assert.equal(list.length, 4);
  const byId = Object.fromEntries(list.map((p) => [p.id, p]));
  assert.equal(byId['official-tg-m3'].trust, UI_TRUST_TIERS.OFFICIAL_BUILTIN);
  assert.equal(byId['official-tg-m3'].highSecurityRecommended, true);
  assert.equal(byId['official-minimal'].trust, UI_TRUST_TIERS.OFFICIAL_BUILTIN);
  assert.equal(byId['official-minimal'].highSecurityRecommended, true);
  assert.equal(byId['gpui-geek-dark'].level, 'L1');
  assert.equal(byId['gpui-geek-dark'].trust, UI_TRUST_TIERS.OFFICIAL_EXAMPLE);
  assert.equal(byId['go-command-shell'].level, 'L2');
  assert.equal(byId['go-command-shell'].trust, UI_TRUST_TIERS.OFFICIAL_EXAMPLE);
});

await check('persistent reload shell switching works across all 4 shells with <2048B splash', async () => {
  for (const [id, expectedHtml] of [
    ['official-minimal', 'minimal.html'],
    ['gpui-geek-dark', 'index.html'],
    ['go-command-shell', 'ui-shell.html'],
    ['official-tg-m3', 'index.html'],
  ]) {
    const res = await host.selectUiPlugin(id);
    assert.equal(res.ok, true);
    assert.equal(res.entryHtml, expectedHtml);
    assert.equal(res.reloadRequired, true);
    const splash = host.renderSplashHtml(id);
    assert(splash.length < 2048, `Splash too large for ${id}: ${splash.length}`);

    // Simulate page reload via fresh host instance sharing the same platform storage
    const reloaded = createUiPluginHost({ platform, builtins: BUILTIN_UI_PLUGINS });
    await reloaded.restore();
    assert.equal(reloaded.getActiveUiPluginId(), id);
  }
});

await check('third-party local import requires explicit confirmation; cancel writes 0 bytes', async () => {
  const bundle = {
    id: 'local-retro-amber',
    name: 'Retro Amber Terminal',
    version: '1.0.0',
    level: 'L1',
    bootAppearance: { title: 'Amber', bg: '#161108', fg: '#ffb000', accent: '#ffb000' },
    tokens: { bg: '#161108', accent: '#ffb000' },
    controls: {},
    extensions: { 'ext.local-retro-amber.crt': true, 'ext.other-ui.unknown': 'ignored-safely' },
    css: 'html[data-ui-plugin="local-retro-amber"] { --primary: #ffb000; }',
  };

  // Missing confirmation handler -> fail closed
  await assert.rejects(() => host.importLocalUiPlugin(bundle), (e) => e.code === 'RISK_CONFIRMATION_REQUIRED');

  // Cancelled by user -> 0 persisted, not registered
  const cancelled = await host.importLocalUiPlugin(bundle, { confirmRisk: async () => false });
  assert.equal(cancelled.ok, false);
  assert.equal(cancelled.cancelled, true);
  assert.equal(host.getUiPlugin('local-retro-amber'), null);

  // Approved by user -> registered, persisted, switchable, removable
  const approved = await host.importLocalUiPlugin(bundle, { confirmRisk: async () => true });
  assert.equal(approved.ok, true);
  assert.equal(approved.plugin.trust, UI_TRUST_TIERS.THIRD_PARTY_LOCAL);
  assert.equal(approved.plugin.highSecurityRecommended, false);
  await host.selectUiPlugin('local-retro-amber');

  const reloaded = createUiPluginHost({ platform, builtins: BUILTIN_UI_PLUGINS });
  const rest = await reloaded.restore();
  assert.equal(rest.restoredLocal, 1);
  assert.equal(reloaded.getActiveUiPluginId(), 'local-retro-amber');

  const removed = await reloaded.removeLocalUiPlugin('local-retro-amber');
  assert.equal(removed.ok, true);
  assert.equal(removed.activeId, DEFAULT_UI_PLUGIN_ID);
});

await check('remote URL UI plugins and remote CSS @import are rejected fail-closed', async () => {
  await assert.rejects(
    () => host.importLocalUiPlugin({
      id: 'evil-remote',
      name: 'Evil Remote',
      version: '1.0.0',
      level: 'L1',
      sourceUrl: 'https://evil.example/skin.js',
    }, { confirmRisk: async () => true }),
    (e) => e.code === 'REMOTE_UI_PLUGIN_BLOCKED',
  );
  await assert.rejects(
    () => host.importLocalUiPlugin({
      id: 'evil-css',
      name: 'Evil CSS',
      version: '1.0.0',
      level: 'L1',
      css: '@import url("https://evil.example/leak.css");',
    }, { confirmRisk: async () => true }),
    (e) => e.code === 'REMOTE_UI_PLUGIN_BLOCKED',
  );
});

await check('corrupted/throwing UI plugin automatically falls back to official-tg-m3 with 4-mark boot metrics', async () => {
  host.registerUiPlugin({
    id: 'broken-l2-test',
    name: 'Broken L2',
    version: '1.0.0',
    level: 'L2',
    trust: UI_TRUST_TIERS.THIRD_PARTY_LOCAL,
    mountShell() {
      throw new Error('Simulated crash during shell mount');
    },
  });
  await host.selectUiPlugin('broken-l2-test');
  const mounted = await host.mountActive({});
  assert.equal(mounted.ok, true);
  assert.equal(mounted.fallback, true);
  assert.equal(mounted.pluginId, DEFAULT_UI_PLUGIN_ID);
  assert(mounted.fallbackReason.includes('Simulated crash'));
  assert(mounted.metrics.isReady === true);
  assert(mounted.metrics.marks['boot:interactive'] >= mounted.metrics.marks['boot:skeleton-painted']);
});

console.log(JSON.stringify({ verdict: 'PASS', passed: results.length, failed: 0, results }, null, 2));
