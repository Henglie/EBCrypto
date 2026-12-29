import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const option = (name, fallback) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback;
const base = option('--base-url', 'http://127.0.0.1:8180/'), engine = option('--browser', 'chromium'), channel = option('--channel', undefined), shots = option('--screenshots-dir', undefined);
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await pw[engine].launch({ headless: true, ...(channel ? { channel } : {}) });
let checks = 0;
const check = (v, label) => { assert(v, label); checks++; };
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
  await context.route(/^https?:\/\/(?:127\.0\.0\.1|localhost):8181\//, route => route.abort());
  // Delay the entire application module graph. The static shell must still have
  // its final shape, with no body-wide hiding, loading-mask workaround, or
  // retired SVG continuous-corners runtime overhead.
  const app = await context.newPage(); app.on('pageerror', e => errors.push(e.message));
  await app.addInitScript(() => {
    localStorage.setItem('ebctf_locale', 'zh'); window.firstPaintFailures = []; window.firstPaintSeen = new Set();
    const sample = () => {
      for (const selector of ['.brand-icon', '.workspace', '.home-studio', '.home-input', '.env-panel', '.exp-dialog', '.op-config .op-params']) {
        for (const n of document.querySelectorAll(selector)) {
          const r = n.getBoundingClientRect(), s = getComputedStyle(n);
          if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || s.visibility === 'hidden') continue;
          firstPaintSeen.add(selector);
          if (n.hasAttribute('data-cc-rendered')) firstPaintFailures.push({ selector, reason: 'retired-svg-cc-active' });
        }
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  let releaseMain;
  const gate = new Promise(resolve => { releaseMain = resolve; });
  await app.route('**/src/main.js', async route => { await gate; await route.continue(); });
  await app.goto(new URL('#/home', base).href, { waitUntil: 'commit' });
  await app.locator('.topbar .brand-icon').waitFor({ state: 'visible' });
  check(await app.locator('.topbar').isVisible(), 'shell stays visible while main module is delayed');
  check(await app.evaluate(() => !document.documentElement.hidden && getComputedStyle(document.body).visibility === 'visible'), 'no whole-page hiding workaround');
  check(await app.evaluate(() => !window.__EBCTFContinuousCorners), 'retired continuous-corners SVG runtime is not loaded');
  releaseMain(); await app.locator('.home-studio').waitFor();
  await app.locator('#btnFont').click(); await app.locator('.env-panel').waitFor();
  await app.locator('#envMotionSpeed').focus(); await app.keyboard.press('Escape');
  await app.goto(new URL('#/op/chacha20Poly1305', base).href); await app.locator('.op-config > .op-params').waitFor();
  await app.locator('[data-param-expand]').first().click(); await app.locator('.exp-dialog').waitFor();
  await app.waitForTimeout(250);
  const evidence = await app.evaluate(() => ({ seen: [...firstPaintSeen], failures: firstPaintFailures }));
  check(evidence.seen.includes('.home-studio') && evidence.seen.includes('.env-panel') && evidence.seen.includes('.exp-dialog'), 'real initial and dynamic component frames observed');
  check(evidence.failures.length === 0, `no retired SVG continuous-corner frame: ${JSON.stringify(evidence)}`);
  if (shots) await app.screenshot({ path: join(shots, `first-paint-${engine}-app.png`) });

  const fast = await context.newPage(); fast.on('pageerror', e => errors.push(e.message));
  await fast.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined });
    window.sawStartupMask = false;
    new MutationObserver(records => {
      window.sawStartupMask ||= records.some(record => [...record.addedNodes].some(node => node.matches?.('.load-screen')));
    }).observe(document, { childList: true, subtree: true });
  });
  await fast.goto(new URL('#/home', base).href, { waitUntil: 'commit' });
  await fast.locator('.home-input').fill('ready without a mask');
  check(await fast.evaluate(() => !window.sawStartupMask), 'fast initialization never mounts a blocking mask');

  // Keep the real IndexedDB result pending, without touching draft contents.
  const slow = await context.newPage(); slow.on('pageerror', e => errors.push(e.message));
  await slow.addInitScript(() => {
    const descriptor = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'onsuccess');
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, ...args) {
      const req = open.call(this, name, ...args);
      if (name === 'ebctf-workspace-drafts') Object.defineProperty(req, 'onsuccess', {
        set(fn) { descriptor.set.call(this, event => { window.releaseDraftOpen = () => fn.call(this, event); }); },
      });
      return req;
    };
  });
  await slow.goto(new URL('#/home', base).href, { waitUntil: 'commit' });
  await slow.waitForFunction(() => typeof window.releaseDraftOpen === 'function');
  await slow.locator('.load-screen[role="status"]').waitFor({ timeout: 1500 });
  check(await slow.locator('.home-input').count() === 0, 'slow startup signals loading without rendering an unrestored workbench');
  await slow.evaluate(() => window.releaseDraftOpen());
  await slow.locator('.load-screen').waitFor({ state: 'detached' });
  await slow.locator('.home-input').fill('ready after restore');
  check(await slow.locator('.home-input').textContent() === 'ready after restore', 'slow startup releases the input after restore');
  check(errors.length === 0, `page errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ verdict: 'PASS', engine, checks, evidence, pageErrors: errors }));
} finally { await browser.close(); }
