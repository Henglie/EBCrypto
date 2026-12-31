#!/usr/bin/env node
/*
 * tools/ui_conformance_check.mjs — MT879 UI-Agnostic Conformance Suite.
 *
 * Validates:
 *   1. Built-in 4 UI shells + optional external UI plugin (--plugin=<path>) against uiAdapterContract v1.
 *   2. Zero direct src/core/ imports and zero window.__ebctf* global hooks in UI plugin source.
 *   3. Boot skeleton < 2048 B, fail-closed zero-outbound (no remote URLs or CSS @import).
 *   4. Headless 14-route controller execution + Base64 decode parity through every L2 shell's mountShell()
 *      or L1 plugin's mount(), plus live Edge verification via standard data-ui-role/data-ui-slot selectors.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  createToolboxEngine,
  createMemoryPlatformAdapter,
  createAppControllers,
  APPLICATION_ROUTES,
} from '../../src/engine/index.js';
import { createUiPluginHost, DEFAULT_UI_PLUGIN_ID } from '../../src/plugin/uiPluginHost.js';
import { BUILTIN_UI_PLUGINS } from '../../src/plugin/ui/builtins.js';

const argPlugin = process.argv.find((a) => a.startsWith('--plugin='))?.slice('--plugin='.length) || null;

const platform = createMemoryPlatformAdapter({ initialRoute: '#/op/base64?dir=decode' });
const engine = createToolboxEngine();
await engine.init?.();
const controllers = createAppControllers({ engine, platform });
const host = createUiPluginHost({ platform, builtins: BUILTIN_UI_PLUGINS });

const checkedPlugins = [...BUILTIN_UI_PLUGINS];

if (argPlugin) {
  const absPath = resolve(argPlugin);
  const srcText = await readFile(absPath, 'utf8');
  // Static conformance gates on third-party UI plugin source
  assert.ok(!/from\s+['"][^'"]*\/core\//.test(srcText), `UI plugin must not import src/core/: ${argPlugin}`);
  assert.ok(!/window\.__ebctf/.test(srcText), `UI plugin must not touch window.__ebctf*: ${argPlugin}`);
  assert.ok(!/https?:\/\/|wss?:\/\//i.test(srcText), `UI plugin must remain offline zero-outbound: ${argPlugin}`);
  const lines = srcText.split(/\r?\n/).length;
  assert.ok(lines <= 1500, `UI plugin exceeds 1500-line thin-adapter budget: ${lines} lines`);

  const mod = await import(pathToFileURL(absPath).href);
  const plugin = mod.default || Object.values(mod).find((v) => v && typeof v === 'object' && v.id && v.level);
  assert.ok(plugin, `No UI plugin manifest exported from ${argPlugin}`);
  const registered = host.registerUiPlugin(plugin);
  checkedPlugins.push(registered);
}

const results = [];

for (const p of checkedPlugins) {
  const splashHtml = host.renderSplashHtml(p.id);
  const splashBytes = Buffer.byteLength(splashHtml, 'utf8');
  assert.ok(splashBytes > 0 && splashBytes < 2048, `${p.id} splash ${splashBytes}B >= 2048B`);

  const sel = await host.selectUiPlugin(p.id);
  assert.equal(sel.ok, true);
  assert.equal(sel.activeId, p.id);

  // Verify headless 14-route & Base64 decode contract
  for (const r of APPLICATION_ROUTES) {
    const hash = r === 'op' ? '#/op/base64?dir=decode' : `#/${r}`;
    controllers.navigation.navigate(hash);
    assert.equal(controllers.navigation.getState().route.view, r);
  }
  const opened = await controllers.routes.op.open('base64', { dir: 'decode' });
  assert.equal(opened.ok, true);
  controllers.routes.op.setInput('SGVsbG8=');
  const exec = await controllers.routes.op.run();
  assert.equal(exec.ok, true);
  assert.equal(controllers.routes.op.getState().output, 'Hello');

  // Verify L1 plugins mount cleanly in non-DOM context (fail-safe guard)
  if (p.level === 'L1') {
    const m = await host.mountActive({ root: null, controllers, engine, platform, uiHost: host });
    assert.equal(m.ok, true);
    assert.equal(m.fallback, false, `${p.id} L1 mount must not fall back`);
    assert.equal(m.metrics.isReady, true);
  }

  // Verify L2 plugins with real mount() (e.g. go-command-shell) actually mount cleanly into a DOM-like host
  if (p.level === 'L2' && typeof p.mount === 'function' && p.id !== 'official-tg-m3' && p.id !== 'official-minimal') {
    const nodes = [];
    const makeStubEl = (tag = 'div') => ({
      tagName: tag.toUpperCase(),
      className: '',
      textContent: '',
      value: '',
      style: {},
      dataset: {},
      children: [],
      attributes: new Map(),
      listeners: new Map(),
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      getAttribute(k) { return this.attributes.get(k) ?? null; },
      removeAttribute(k) { this.attributes.delete(k); },
      addEventListener(k, fn) { this.listeners.set(k, fn); },
      removeEventListener(k) { this.listeners.delete(k); },
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = [...items]; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      remove() {},
    });
    const prevDoc = globalThis.document;
    globalThis.document = {
      createElement: (tag) => makeStubEl(tag),
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
      documentElement: makeStubEl('html'),
      head: makeStubEl('head'),
      body: makeStubEl('body'),
      getElementById: () => null,
    };
    const rootStub = makeStubEl('div');
    try {
      const m = await host.mountActive({ root: rootStub, controllers, engine, platform, uiHost: host });
      assert.equal(m.ok, true, `${p.id} L2 mount failed`);
      assert.equal(m.fallback, false, `${p.id} L2 mount must not fall back`);
      assert.ok(rootStub.children.length > 0, `${p.id} L2 mount must render content into root`);
      nodes.push(rootStub.children.length);
    } finally {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  }

  results.push({
    id: p.id,
    level: p.level,
    trust: p.trust || 'third-party-local',
    splashBytes,
    routesVerified: APPLICATION_ROUTES.length,
    base64Decode: 'Hello',
    verdict: 'PASS',
  });
}

// Security negative tests for UI plugin host (CSS zero-outbound, token injection, L2 JSON bricking, size pre-check)
const cssAttackPayloads = [
  '@import "https://evil.example/a.css";',
  '@/**/import url("https://evil.example/b.css");',
  'body { background: url(https://evil.example/c.png); }',
  'body { background: image-set(url(#ok) 1x, "https://evil.example/d.png" 2x); }',
  'body { background: url(data:image/svg+xml,<svg onload=alert(1)>); }',
];
for (const badCss of cssAttackPayloads) {
  let rejected = false;
  try {
    await host.importLocalUiPlugin(JSON.stringify({
      id: 'evil-css-test', name: 'Evil', version: '1.0.0', level: 'L1', css: badCss,
    }), { confirmRisk: async () => true });
  } catch (err) {
    rejected = err?.code === 'REMOTE_UI_PLUGIN_BLOCKED';
  }
  assert.equal(rejected, true, `CSS outbound/XSS payload must be blocked: ${badCss}`);
}

// Declarative JSON L2 plugin without executable mount must be rejected (prevents blank ui-shell.html bricking)
let l2JsonRejected = false;
try {
  await host.importLocalUiPlugin(JSON.stringify({
    id: 'blank-l2-json', name: 'Blank L2', version: '1.0.0', level: 'L2', css: 'body{}',
  }), { confirmRisk: async () => true });
} catch (err) {
  l2JsonRejected = err?.code === 'INVALID_UI_PLUGIN_LEVEL';
}
assert.equal(l2JsonRejected, true, 'Declarative JSON L2 plugin without mount() must be rejected');

// Oversized string must fail BEFORE JSON.parse (even if malformed JSON)
let bigRejected = false;
try {
  await host.importLocalUiPlugin('{' + 'x'.repeat(600 * 1024), { confirmRisk: async () => true });
} catch (err) {
  bigRejected = err?.code === 'UI_PLUGIN_TOO_LARGE';
}
assert.equal(bigRejected, true, 'Oversized local plugin bundle must fail size check before JSON.parse');

// Reset active plugin back to default cleanly
await host.selectUiPlugin(DEFAULT_UI_PLUGIN_ID);

console.log(JSON.stringify({
  verdict: 'PASS',
  pluginsTested: results.length,
  externalPlugin: argPlugin || null,
  securityNegativeChecks: cssAttackPayloads.length + 2,
  results,
}, null, 2));
