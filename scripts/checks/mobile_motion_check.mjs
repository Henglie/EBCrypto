import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const arg = (key, fallback) => process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : fallback;
const base = new URL(arg('--base-url', 'http://127.0.0.1:8180/'));
assert(['127.0.0.1', 'localhost'].includes(base.hostname));
const shots = arg('--screenshots-dir');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: arg('--channel', 'msedge') });
const checks = [], pageErrors = [];
const check = (ok, label) => { assert(ok, label); checks.push(label); };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true,
    hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.route('**/*', route => {
    const dest = new URL(route.request().url());
    return dest.origin === base.origin ? route.continue() : route.abort();
  });
  await ctx.addInitScript(() => localStorage.setItem('ebctf_locale', 'en'));
  const page = await ctx.newPage();
  page.on('pageerror', error => pageErrors.push(error.message));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type,
    touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 1 }] });
  const tap = async locator => {
    const r = await locator.boundingBox(); assert(r, 'touch target has a visible box');
    await touch('touchStart', r.x + r.width / 2, r.y + r.height / 2);
    await touch('touchEnd');
  };
  const shot = name => shots && page.screenshot({ path: join(shots, `${name}.png`) });
  const go = async (route, until) => {
    await page.goto(new URL(`#/${route}`, base).href);
    if (until === '[data-param-expand]') {
      await page.locator('.op-mobile-settings').waitFor();
      await page.locator('.op-mobile-settings > summary').click();
    }
    await page.locator(until).first().waitFor();
  };
  const settled = selector => page.waitForFunction(s => !document.querySelector(s)?.style.willChange, selector);
  const translation = (target, axis) => page.locator(target).evaluate((node, axis) => {
    const transform = getComputedStyle(node).transform;
    return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform)[axis === 'x' ? 'm41' : 'm42'];
  }, axis);
  await go('home', '.home-input');
  await page.evaluate(() => window.__ebctfSetThemePref('dark'));
  const toggle = page.locator('#btnNavDrawer'), drawer = page.locator('#sidenav'), mask = page.locator('#navDrawerMask');
  const openDrawer = async (touchInput = false) => {
    await page.waitForFunction(() => !document.getElementById('navDrawerMask').classList.contains('show'));
    if (touchInput) await tap(toggle); else await toggle.press('Enter');
    await page.waitForFunction(() => document.getElementById('btnNavDrawer').getAttribute('aria-expanded') === 'true', null, { timeout: 3000 });
    await settled('#sidenav');
  };
  await openDrawer(true);
  check(await toggle.getAttribute('aria-expanded') === 'true' && await drawer.getAttribute('role') === 'dialog', 'drawer opens with dialog semantics');
  const x = 251, y = 235;
  await touch('touchStart', x, y);
  await touch('touchMove', x - 37, y + 1);
  check(Math.abs(await translation('#sidenav', 'x') + 37) <= 1, 'touch drawer follows the finger by 37 CSS pixels');
  await page.waitForTimeout(150);
  await touch('touchEnd');
  await settled('#sidenav');
  check(await toggle.getAttribute('aria-expanded') === 'true' && await translation('#sidenav', 'x') === 0, 'slow short swipe returns to open');
  await touch('touchStart', x, y); await touch('touchMove', x - 55, y);
  await touch('touchCancel'); await settled('#sidenav');
  check(await toggle.getAttribute('aria-expanded') === 'true' && await translation('#sidenav', 'x') === 0, 'pointer cancel releases without dismissing');
  await shot('mobile-drawer-dark');
  await touch('touchStart', x, y); await touch('touchMove', x - 10, y); await touch('touchMove', x - 48, y); await touch('touchEnd');
  await page.waitForFunction(() => document.getElementById('btnNavDrawer').getAttribute('aria-expanded') === 'false');
  await settled('#sidenav');
  check(await drawer.evaluate(n => n.inert) && !await mask.isVisible(), 'short fast fling dismisses and releases the scrim');

  await openDrawer();
  await touch('touchStart', x, y); await touch('touchMove', x - 46, y);
  await page.evaluate(() => document.documentElement.classList.add('reduce-motion'));
  await touch('touchCancel'); await settled('#sidenav');
  const reduced = { x: await translation('#sidenav', 'x'), expanded: await toggle.getAttribute('aria-expanded'),
    inline: await drawer.getAttribute('style'), cls: await page.locator('html').getAttribute('class') };
  check(reduced.x === 0 && reduced.expanded === 'true', `app reduced motion settles active drag: ${JSON.stringify(reduced)}`);
  await page.keyboard.press('Escape');
  check(await toggle.evaluate(n => n === document.activeElement) && !await mask.isVisible(), 'Escape restores drawer trigger focus');
  await page.evaluate(() => document.documentElement.classList.remove('reduce-motion'));

  await go('op/chacha20Poly1305', '[data-param-expand]');
  const expand = page.locator('[data-param-expand]').first();
  await expand.click();
  const dialog = page.locator('.exp-dialog');
  await dialog.waitFor(); await settled('.exp-dialog');
  const head = await dialog.locator('.exp-title').boundingBox();
  const sx = Math.round(head.x + 18), sy = Math.round(head.y + head.height / 2);
  await touch('touchStart', sx, sy); await touch('touchMove', sx, sy + 34);
  check(Math.abs(await translation('.exp-dialog', 'y') - 34) <= 1, 'modal handle follows vertical touch');
  await page.waitForTimeout(140); await touch('touchEnd'); await settled('.exp-dialog');
  check(await dialog.isVisible() && await translation('.exp-dialog', 'y') === 0, 'short modal drag returns to place');
  await shot('mobile-parameter-dialog');
  await touch('touchStart', sx, sy); await touch('touchMove', sx, sy + 115); await touch('touchEnd');
  await dialog.waitFor({ state: 'detached' });
  check(await expand.evaluate(n => n === document.activeElement), 'long modal swipe dismisses and restores focus');

  const search = page.locator('#opSearchInput');
  await search.fill('rot13');
  await page.locator('#opSearchPanel [data-opid="rot13"]').waitFor();
  check(await page.locator('#opSearchClear').getAttribute('aria-label') === 'Clear search', 'search has localized, focusable clear action');
  await page.locator('#opSearchClear').click();
  await page.waitForFunction(() => document.getElementById('opSearchInput').value === '', null, { timeout: 2500 });
  check(await search.inputValue() === '' && await search.evaluate(n => n === document.activeElement), 'clear empties in place and retains search focus');
  await search.fill('rOt13');
  await page.locator('#opSearchPanel [data-opid="rot13"]').waitFor();
  await settled('#opSearchPanel');
  check(await search.getAttribute('aria-expanded') === 'true', 'search update beats stale closing completion');
  await page.locator('#opSearchPanel [data-opid="rot13"]').click();
  await page.waitForURL('**/#/op/rot13');
  await page.locator('#ioIn').fill('uryyb'); await page.locator('.io-actions .primary').click();
  await page.waitForFunction(() => document.getElementById('ioOut')?.textContent === 'hello');
  checks.push('real narrow-screen search selection and calculation');

  await go('recipe', '.recipe-op-search-input');
  for (const id of ['rot13', 'base64', 'rot13']) {
    const picker = page.locator('.recipe-op-search-input');
    await picker.fill(id); await picker.press('ArrowDown'); await picker.press('Enter');
  }
  const rows = page.locator('#recipeChain > [data-uid]');
  check(await rows.count() === 3, 'recipe add goes through real picker');
  const mutation = await rows.nth(1).evaluate(row => {
    const previous = [...row.parentElement.querySelectorAll(':scope > [data-uid]')].map(n => n.dataset.uid);
    row.querySelector('.recipe-mini-btn:last-child').click();
    const survivors = [...document.querySelectorAll('#recipeChain > [data-uid]')];
    return { count: survivors.length, actual: survivors.map(n => n.dataset.uid), expected: [previous[0], previous[2]],
      animated: survivors.some(n => n.getAnimations().some(a => a.id === 'list-reflow')) };
  });
  check(mutation.count === 2 && mutation.actual.join() === mutation.expected.join() && mutation.animated,
    `recipe deletion moves the surviving stable row: ${JSON.stringify(mutation)}`);

  await go('op/lovelyPng', '[data-lp-samples]');
  await page.locator('[data-lp-samples]').click();
  await page.locator('[data-lp-sample]').first().click();
  const zoom = page.getByRole('button', { name: 'Expand Canvas View' });
  await zoom.click();
  const canvas = page.locator('canvas[data-swipe-dismiss]');
  await canvas.waitFor({ timeout: 6000 });
  const lightbox = page.locator('[role="dialog"]:has(canvas[data-swipe-dismiss])');
  await settled('[role="dialog"]:has(canvas[data-swipe-dismiss])');
  const cr = await canvas.boundingBox();
  const cx = Math.round(cr.x + cr.width / 2), cy = Math.round(cr.y + cr.height / 2);
  await touch('touchStart', cx, cy); await touch('touchMove', cx, cy + 105); await touch('touchEnd');
  await lightbox.waitFor({ state: 'detached' });
  check(await zoom.evaluate(n => n === document.activeElement), 'real workbench lightbox follows touch dismissal and restores its launcher');

  await go('all', '.allops-card');
  await page.locator('#workspace').evaluate(n => { n.scrollTop = 140; });
  await page.locator('.topbar[data-workspace-scrolled]').waitFor();
  await page.locator('#workspace').evaluate(n => { n.scrollTop = 0; });
  await page.locator('.topbar:not([data-workspace-scrolled])').waitFor();
  checks.push('scroll elevation follows the actual scroller');
  const paletteResult = await page.evaluate(async () => {
    const { THEME_VARIANTS } = await import('./src/ui/themePicker.js');
    const w = document.getElementById('workspace');
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const ids = ['system', 'light', 'dark', ...THEME_VARIANTS.map(x => x.id)];
    const results = [];
    for (const id of ids) {
      window.__ebctfSetThemePref(id); await frame();
      results.push({ id, applied: window.__ebctfGetThemePref() === id && (['system', 'light', 'dark'].includes(id)
        || document.documentElement.dataset.palette === id), width: w.scrollWidth, client: w.clientWidth });
    }
    return results;
  });
  check(paletteResult.every(p => p.applied && p.width <= p.client + 1), `all shipped base presets fit 390px: ${JSON.stringify(paletteResult.filter(p => !p.applied || p.width > p.client + 1))}`);
  await page.evaluate(() => window.__ebctfSetThemePref('light'));
  await openDrawer();
  const category = drawer.locator('.nav-item:has(.nav-caret)').first();
  if (await category.getAttribute('aria-expanded') === 'false') await category.click();
  await settled('#sidenav .nav-sub:not([hidden])');
  check(await drawer.locator('.nav-sub:not([hidden])').first().locator('.nav-subitem').count() > 1, 'visible category retains all operable rows and grouped surface');
  await shot('mobile-drawer-light');
  await page.keyboard.press('Escape'); await settled('#sidenav');
  check(pageErrors.length === 0, `no page exceptions: ${pageErrors.join('; ')}`);
  console.log(JSON.stringify({ verdict: 'PASS', browser: browser.version(), checks: checks.length, cases: checks,
    presets: paletteResult.length, pageErrors }));
} finally { await browser.close(); }
