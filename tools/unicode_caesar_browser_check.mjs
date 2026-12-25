import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const option = (key, fallback) => process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : fallback;
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(option('--base-url', 'http://127.0.0.1:8180/'));
assert(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({ headless: true, channel: option('--channel', 'msedge') });
const checks = [];
try {
  for (const shell of ['index.html', 'minimal.html']) for (const locale of ['zh', 'en']) {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1366, height: 900 } });
    await context.addInitScript(locale => localStorage.setItem('ebctf_locale', locale), locale);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL(`${shell}#/op/unicodeCaesar?dir=encode`, base).href);
    await page.locator('#ioIn').waitFor();
    if (shell === 'index.html') await page.getByRole('button', { name: locale === 'zh' ? '加密' : 'Encrypt', exact: true }).first().click();
    else await page.locator('input[name="mindir_unicodeCaesar"][value="encode"]').check();
    const prefix = shell === 'index.html' ? '#p_' : '#minp_unicodeCaesar_';
    const run = page.locator('.io-actions .act-btn.primary, .min-op-data .act-btn.primary').first();
    async function setInput(text) {
      await page.locator('#ioIn').evaluate((node, value) => { node.value = value; node.dispatchEvent(new Event('input', { bubbles: true })); }, text);
    }
    async function result(text, expected) {
      await setInput(text); await run.click();
      try { await page.waitForFunction(expected => document.getElementById('ioOut')?.value === expected, expected, { timeout: 10000 }); }
      catch (error) { console.error(await page.evaluate(() => ({ input: document.getElementById('ioIn')?.value, output: document.getElementById('ioOut')?.value, buttons: [...document.querySelectorAll('button')].filter(n => /加密|解密|Encrypt|Decrypt/.test(n.textContent)).map(n => ({text:n.textContent,cls:n.className})), feedback: document.querySelector('.op-feedback')?.textContent }))); throw error; }
      checks.push({ shell, locale, input: text, output: expected });
    }
    await page.locator(prefix + 'mode').selectOption('unicode');
    const scriptOpts = await page.locator(prefix + 'script option').evaluateAll(nodes => nodes.map(n => ({ value: n.value, text: n.textContent || '' })));
    assert.equal(scriptOpts.length, 172);
    assert.equal(scriptOpts[0].value, 'all');
    assert.equal(scriptOpts[1].value, 'Han');
    for (const opt of scriptOpts) {
      if (locale === 'zh') assert(/[\u4e00-\u9fff]/.test(opt.text), `Missing Chinese script label: ${opt.value} -> ${opt.text}`);
      else assert(!opt.text.includes('_'), `Raw underscore script code in en: ${opt.value} -> ${opt.text}`);
    }
    await page.locator(prefix + 'shift').fill('3');
    await result('XYZ xyz', 'ABC abc');
    await page.locator(prefix + 'mode').selectOption('language');
    await page.locator(prefix + 'language').selectOption('ja');
    await page.locator(prefix + 'shift').fill('1');
    await result('あんアン', 'いあイア');
    await page.locator(prefix + 'language').selectOption('ar');
    await result('اي', 'با');
    await page.locator(prefix + 'language').selectOption('zh');
    await result('中文𠀀 A', '丮斈𠀁 A');
    await page.locator(prefix + 'mode').selectOption('custom');
    await page.locator(prefix + 'alphabet').fill('甲乙丙\nαβγ');
    await result('丙γ', '甲α');
    await page.waitForFunction(minimal => document.querySelectorAll(minimal ? '.min-math math' : '.katex').length >= 4, shell === 'minimal.html');
    const uiState = await page.evaluate(() => ({ katex: document.querySelectorAll('.katex').length, mathml: document.querySelectorAll('.min-math math').length, errors: document.querySelectorAll('.katex-error,.min-math-error').length }));
    assert.equal(uiState.errors, 0);
    // Inverse operation through the actual direction control.
    if (shell === 'index.html') await page.getByRole('button', { name: locale === 'zh' ? '解密' : 'Decrypt', exact: true }).first().click();
    else await page.locator('input[name="mindir_unicodeCaesar"][value="decode"]').check();
    await result('甲α', '丙γ');
    // Each documented example must override the previous custom mode and direction.
    const examples = page.locator(shell === 'index.html' ? '.edu-ex-try' : '.min-edu-card button').filter({ hasText: /填入并试跑|Fill & Run/ });
    for (const [index, expected] of ['ABC abc', '丁一𠀀', 'いあイア', 'ЁЖА'].entries()) {
      await examples.nth(index).click();
      await page.waitForFunction(expected => document.getElementById('ioOut')?.value === expected, expected);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    if (shell === 'index.html') {
      await page.locator('.op-mobile-settings').waitFor();
      await page.locator('.op-mobile-settings > summary').click();
    }
    assert(await page.locator(prefix + 'mode').isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const worker = await page.evaluate(async () => {
      const { runOpOffThread, forceCancelOpRun } = await import('./src/core/opRunClient.js');
      try { return await runOpOffThread('unicodeCaesar', 'ЕЁЯ', { mode: 'language', language: 'ru', shift: 1 }, { dir: 'encode', timeoutMs: 15000 }); }
      finally { forceCancelOpRun(); }
    });
    assert.equal(worker, 'ЁЖА');
    const failure = await page.evaluate(async () => {
      const { runOpOffThread, forceCancelOpRun } = await import('./src/core/opRunClient.js');
      try {
        await runOpOffThread('unicodeCaesar', 'A', { mode: 'custom', alphabet: 'aba' }, { dir: 'encode', timeoutMs: 15000 });
        return 'unexpected-success';
      } catch (error) { return error.code; }
      finally { forceCancelOpRun(); }
    });
    assert.equal(failure, 'UNICODE_CAESAR_DUPLICATE');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ shell, locale, uiState }));
    await context.close();
  }
  if (process.argv.includes('--offline')) {
    const context = await browser.newContext({ serviceWorkers: 'allow' });
    await context.addInitScript(() => localStorage.setItem('ebctf_locale', 'zh'));
    const page = await context.newPage();
    await page.goto(new URL('index.html#/op/unicodeCaesar', base).href);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await context.setOffline(true);
    for (const shell of ['index.html', 'minimal.html']) {
      await page.goto(new URL(`${shell}#/op/unicodeCaesar`, base).href);
      await page.locator('#ioIn').waitFor();
      const result = await page.evaluate(async () => {
        const { ensureOp } = await import('./src/core/lazyCore.js'); await ensureOp('unicodeCaesar');
        const { runOpOffThread, forceCancelOpRun } = await import('./src/core/opRunClient.js');
        try { return await runOpOffThread('unicodeCaesar', '中文𠀀', { shift: 1 }, { dir: 'encode', timeoutMs: 15000 }); }
        finally { forceCancelOpRun(); }
      });
      assert.equal(result, '丮斈𠀁');
      checks.push({ shell, offline: true, output: result });
    }
    await context.close();
  }
  const report = { verdict: 'PASS', channel: option('--channel', 'msedge'), tests: checks.length, checks };
  if (option('--report')) await writeFile(option('--report'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally { await browser.close(); }
