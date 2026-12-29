// Browser evidence for stylesheet ownership changes. Uses an isolated local server/profile.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const option = (name, fallback) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback;
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve(option('--output-dir', '资料/工程留存/MT876/styles-20261227/after'));
const compare = option('--compare', null);
const originalStyles = process.argv.includes('--original-styles');
const offline = process.argv.includes('--offline');
const channel = option('--channel', 'msedge');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const archive = resolve(root, '资料/工程留存/MT876/styles-20261227/source');
const originalManifest = originalStyles ? JSON.parse(await readFile(resolve(archive, 'manifest.json'), 'utf8')) : null;
const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/\/$/, '/index.html'));
    assert(path.startsWith(root.endsWith(sep) ? root : root + sep));
    const original = originalManifest && [...originalManifest.sourceFiles, ...(originalManifest.adapterSources || [])].find(row => resolve(root, row.path) === path);
    let body = await readFile(original ? resolve(archive, original.path.split('/').at(-1)) : path);
    if (originalStyles && path === resolve(root, 'index.html')) {
      body = Buffer.from(body.toString().replace(/<link rel="stylesheet" href="src\/ui\/(tokens|primitives|shell)\.css" \/>/g, '').replace('  <script type="module"', originalManifest.sourceFiles.map(row => `  <link rel="stylesheet" href="${row.path}" />`).join('\n') + '\n  <script type="module"'));
    }
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await stat(resolve(root, '资料/工程留存'));
await mkdir(out, { recursive: true });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await pw.chromium.launch({ headless: true, channel });
const errors = [], failedAssets = [], scenes = [];
const routes = [
  ['home', '#/home', '.home-input'],
  ['base64', '#/op/base64', '.op-data .io-area'],
  ['recipe', '#/recipe', '.recipe-workbench'],
  ['quickconv', '#/quickconv', '.qc-title'],
  ['all', '#/all', '.allops-head'],
  ['about', '#/about', '.about-title'],
  ['inspect', '#/inspect', '.uv-tabs'],
  ['codeimg', '#/codeimg', '.ci-view'],
  ['plugins', '#/plugins', '.plugin-page, .plugin-panel, .plugin-head'],
  ['tools', '#/tools', '.local-tools-page'],
  ['gm', '#/gm', '.gm-hub'],
  ['lovelypng', '#/op/lovelyPng', '.lpng-page'],
  ['stegsolve', '#/op/stegSolve', '.sspage'],
];
const properties = ['backgroundColor', 'color', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'boxShadow', 'fontSize', 'fontWeight', 'padding', 'gap', 'height', 'transform', 'transitionDuration'];
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400 && /\.(css|js)(?:\?|$)/.test(response.url())) failedAssets.push(response.url()); });
  await page.addInitScript(() => { localStorage.setItem('ebctf_locale', 'zh'); localStorage.setItem('ebctf_theme', 'light'); });
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) for (const [name, hash, ready] of routes) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(base + hash);
    await page.locator(ready).first().waitFor({ timeout: 20000 });
    await page.evaluate(theme => {
      document.documentElement.classList.add('reduce-motion');
      getComputedStyle(document.documentElement).getPropertyValue('--motion-scale');
      document.documentElement.dataset.theme = theme;
    }, theme);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    const sample = await page.evaluate(({ properties }) => {
      const selectors = ['.topbar', '.workspace', '.home-studio', '.home-input', '.op-config .op-params', '.op-data .io-area', '.act-btn.primary', '.switch', '.switch .track', '.switch .knob', '.m3-segmented', '.m3-segmented > button.on', '.recipe-workbench', '.qc-title', '.allops-head', '.lpng-page', '.lpng-page .lpng-btn', '.lpng-page .file-dropzone', '.gm-hub', '.gm-hub .gm-tabs', '.gm-hub .gm-card', '.sspage', '.sspage .sspage-drop', '.sspage .sspage-tab', '.sspage .sspage-btn'];
      const values = Object.fromEntries(selectors.flatMap(selector => {
        const node = document.querySelector(selector);
        if (!node) return [];
        const style = getComputedStyle(node);
        return [[selector, Object.fromEntries(properties.map(key => [key, style[key]]))]];
      }));
      return { values, overflow: document.documentElement.scrollWidth > innerWidth, theme: document.documentElement.dataset.theme };
    }, { properties });
    assert(!sample.overflow, `${name}/${width}/${theme}: horizontal overflow`);
    assert.equal(sample.theme, theme);
    const id = `${name}-${width}-${theme}`;
    await page.screenshot({ path: resolve(out, `${id}.png`), animations: 'disabled' });
    scenes.push({ id, ...sample });
  }
  await page.goto(base + '#/op/base64');
  await page.locator('.op-data .io-area').first().waitFor();
  await page.locator('#dirSeg > button').first().click();
  await page.locator('.op-data .io-area').first().fill('UI stylesheet check');
  await page.locator('.op-data .io-area').nth(1).filter({ hasText: 'VUkgc3R5bGVzaGVldCBjaGVjaw==' }).waitFor();
  const fieldFocus = await page.locator('.op-data .io-area').first().evaluate(node => {
    node.blur(); const before = getComputedStyle(node).backgroundColor;
    node.focus(); return { before, after: getComputedStyle(node).backgroundColor };
  });
  assert.equal(fieldFocus.before, fieldFocus.after, 'Editor focus retains the same inset surface');
  assert.deepEqual(errors, [], 'No browser page errors');
  assert.deepEqual(failedAssets, [], 'No missing CSS/JS assets');
  if (offline) {
    const cached = await browser.newContext({ serviceWorkers: 'allow' });
    const local = await cached.newPage();
    for (const entry of ['index.html', 'minimal.html']) {
      await local.goto(base + entry + '#/op/base64');
      await local.locator('[data-ui-slot="input"]').first().waitFor();
      await local.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      });
      await cached.setOffline(true);
      await local.reload();
      await local.locator('[data-ui-slot="input"]').first().waitFor();
      const response = await local.evaluate(async () => {
        const paths = ['src/ui/tokens.css', 'src/ui/primitives.css', 'src/ui/shell.css'];
        return Promise.all(paths.map(async path => { const response = await fetch(path); return [path, response.status, (await response.text()).length]; }));
      });
      assert(response.every(([, status, length]) => status === 200 && length > 1000), 'Three layers load from real SW cache offline');
      await cached.setOffline(false);
    }
    await cached.close();
  }
  if (compare) {
    const baseline = JSON.parse(await readFile(resolve(compare, 'results.json'), 'utf8'));
    const differences = [];
    for (let i = 0; i < scenes.length; i++) for (const [selector, values] of Object.entries(scenes[i].values)) {
      for (const [key, value] of Object.entries(values)) {
        const expected = baseline.scenes.find(scene => scene.id === scenes[i].id)?.values[selector]?.[key];
        if (value !== expected) differences.push({ scene: scenes[i].id, selector, key, expected, actual: value });
      }
    }
    await writeFile(resolve(out, 'differences.json'), JSON.stringify(differences, null, 2));
    assert.equal(differences.length, 0, `Computed appearance changed: ${JSON.stringify(differences.slice(0, 12))}`);
  }
  await writeFile(resolve(out, 'results.json'), JSON.stringify({ verdict: 'PASS', channel, scenes, fieldFocus, errors, failedAssets, compared: compare }, null, 2) + '\n');
  console.log(JSON.stringify({ verdict: 'PASS', channel, scenes: scenes.length, liveBake: true, editorFocusStable: true, compared: Boolean(compare) }));
} finally { await browser.close(); await new Promise(done => server.close(done)); }
