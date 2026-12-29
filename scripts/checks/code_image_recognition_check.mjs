import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const option = (key, fallback) => process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : fallback;
const base = new URL(option('--base-url', 'http://127.0.0.1:8180/'));
assert(['localhost', '127.0.0.1'].includes(base.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: option('--channel', 'msedge') });
const errors = [], checks = [];
const check = (ok, name) => { assert(ok, name); checks.push(name); };
// The app may preload the registered scanner module. Reader startup and worker
// creation are the scan side effects measured during Gallery uploads.
const isScanner = url => /\/src\/core\/qrZxingWorker\.js$|\/public\/wasm\/zxing\//i.test(url.pathname);
const baseline = option('--baseline');
const oldCore = baseline ? execFileSync('git', ['show', `${baseline}:src/core/codeImageRecognize.js`],
  { env: { ...process.env, GIT_CONFIG_GLOBAL: 'NUL' } }) : null;

try {
  const fixtures = await browser.newContext({ serviceWorkers: 'block' });
  const source = await fixtures.newPage();
  await source.goto(new URL('public/icons/app-icon-192.png', base).href);
  const samples = await source.evaluate(async base => {
    const path = name => new URL(`src/core/${name}.js`, base).href;
    const { qrEncodeOp } = await import(path('qrcode'));
    await import(path('barcodeGen'));
    const { getOp } = await import(path('registry'));
    const { qrScanImage } = await import(path('qrscan'));
    const qrText = 'visual-gallery-qr-proof', barText = 'visual-gallery-128-proof';
    const pngOf = data => Array.from(Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0)));
    const qr = pngOf(JSON.parse(qrEncodeOp(qrText)).image);
    const bar = Array.from((await getOp('barcodeGen').run(barText, { sym: 'code128' })).files[0].bytes);
    return Promise.all([{ name: 'QR', bytes: qr, payload: qrText }, { name: 'Code128', bytes: bar, payload: barText }].map(async sample => ({
      ...sample, scan: await qrScanImage(new Uint8Array(sample.bytes), { formats: 'all' }),
    })));
  }, base.href);
  check(samples.every(s => s.scan === s.payload), 'explicit scanner reads both positive control fixtures');
  const chart = await source.request.get(new URL('public/codeimages/pigpen.webp', base).href);
  assert(chart.ok());
  const pigpen = await chart.body();
  await fixtures.close();

  for (const [entry, locale] of [['index.html', 'zh'], ['minimal.html', 'en']]) {
    const normal = entry === 'index.html';
    const ctx = await browser.newContext({ viewport: { width: normal ? 1366 : 390, height: 844 }, serviceWorkers: 'block' });
    const scannerRequests = [];
    await ctx.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (isScanner(url)) { scannerRequests.push(url.pathname); return route.abort(); }
      if (oldCore && url.pathname.endsWith('/src/core/codeImageRecognize.js')) {
        return route.fulfill({ body: oldCore, contentType: 'text/javascript' });
      }
      return route.continue();
    });
    await ctx.addInitScript(locale => localStorage.setItem('ebctf_locale', locale), locale);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(new URL(`${entry}#/codeimg`, base).href);
    const input = page.locator(normal ? '.ci-rec-file' : 'fieldset input[type=file]').first();
    await input.waitFor({ state: 'attached' });
    const upload = async (name, buffer, mimeType) => {
      await input.setInputFiles({ name, mimeType, buffer });
      if (normal) await page.locator('.ci-rec-preview img').waitFor();
      else await page.locator('.min-codeimg-result pre').waitFor({ state: 'attached' });
    };

    if (normal) {
      const drop = page.locator('.ci-rec-drop');
      await page.mouse.move(2, 2);
      const original = await drop.evaluate(n => getComputedStyle(n).backgroundColor);
      await drop.hover();
      await page.waitForFunction(color => getComputedStyle(document.querySelector('.ci-rec-drop')).backgroundColor !== color, original);
      const rect = await drop.boundingBox();
      assert(rect);
      await page.mouse.down();
      await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('.ci-rec-drop-ic')).scale) < .98);
      const pressed = await drop.boundingBox();
      check(JSON.stringify(rect) === JSON.stringify(pressed), 'hover and press do not change the upload target');
      await page.mouse.move(2, 2);
      await page.mouse.up();
      await page.waitForFunction(() => !document.querySelector('.ci-rec-drop').hasAttribute('data-m3-pressed') &&
        ['none', '1'].includes(getComputedStyle(document.querySelector('.ci-rec-drop-ic')).scale));
      await drop.focus();
      await page.keyboard.down('Space');
      check(await drop.getAttribute('data-m3-pressed') === 'true' && await drop.evaluate(n => n.matches(':focus-visible')),
        'gallery keyboard focus and press feedback');
      await page.keyboard.up('Space');
      check(await drop.getAttribute('data-m3-pressed') === null, 'gallery keyboard release clears feedback');
      const cancel = await drop.evaluate(n => {
        const event = type => new PointerEvent(type, { bubbles: true, pointerId: 87, pointerType: 'touch', button: 0 });
        n.dispatchEvent(event('pointerdown'));
        const pressed = n.hasAttribute('data-m3-pressed');
        n.dispatchEvent(event('pointercancel'));
        return pressed && !n.hasAttribute('data-m3-pressed');
      });
      check(cancel, 'gallery pointer cancellation clears pressed state');
      const reduced = await drop.evaluate(n => {
        document.documentElement.classList.add('reduce-motion');
        n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 91, pointerType: 'touch', button: 0 }));
        const glyph = getComputedStyle(n.querySelector('.ci-rec-drop-ic'));
        const noMotion = ['none', '1'].includes(glyph.scale) && parseFloat(glyph.transitionDuration) <= .001;
        n.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 91, pointerType: 'touch', button: 0 }));
        document.documentElement.classList.remove('reduce-motion');
        return noMotion;
      });
      check(reduced, 'gallery reduced-motion press does not scale the glyph');
    }

    for (const sample of samples) {
      await upload(`${sample.name}.png`, Buffer.from(sample.bytes), 'image/png');
      if (normal) {
        assert.equal(await page.locator('.ci-rec-name').textContent(), `${sample.name}.png`);
        assert.equal(await page.locator('.ci-rec-status').textContent(), '');
        assert.equal(await page.locator('.ci-rec-barcode, .ci-rec-hit').count(), 0);
        assert(!((await page.locator('.ci-rec-result').textContent()).includes(sample.payload)));
      } else {
        const result = JSON.parse(await page.locator('.min-codeimg-result pre').textContent());
        assert(!Object.hasOwn(result, 'barcodes'));
        assert(result.width > 0 && Array.isArray(result.candidates));
        assert(!(JSON.stringify(result).includes(sample.payload)));
      }
      check(scannerRequests.length === 0, `${entry}: ${sample.name} upload performed no scan and showed no payload: ${scannerRequests.join(', ')}`);
    }

    await upload('pigpen.webp', pigpen, 'image/webp');
    if (normal) await page.locator('.ci-rec-cand-name').filter({ hasText: /猪圈/ }).first().waitFor();
    else await page.locator('.min-codeimg-result strong').filter({ hasText: /pigpen/i }).first().waitFor();
    check(scannerRequests.length === 0, `${entry}: real chart still shows the pigpen candidate without a scanner`);
    await ctx.close();
  }
  check(errors.length === 0, `no page errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ verdict: 'PASS', browser: browser.version(), checks: checks.length, cases: checks }));
} finally { await browser.close(); }
