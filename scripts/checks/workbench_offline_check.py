"""Warm-cache offline execution checks; does not claim a cold offline install."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

p = argparse.ArgumentParser()
p.add_argument('--base-url', default='http://127.0.0.1:8180/')
p.add_argument('--output', required=True)
args = p.parse_args()
results, errors = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True)
    context = browser.new_context()
    context.add_init_script("if (location.protocol.startsWith('http')) localStorage.setItem('ebctf_locale','zh')")
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    for shell in ['index.html', 'minimal.html']:
        page.goto(args.base_url + shell + '#/op/base64?dir=decode')
        page.locator('[data-ui-slot="input"]').wait_for(timeout=30000)
        page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=60000)
        page.wait_for_function("""async () => {
          const cache = await caches.match('/src/engine/workbenchController.js');
          return Boolean(cache);
        }""", timeout=60000)
        context.set_offline(True)
        page.reload()
        page.locator('[data-ui-slot="input"]').wait_for(timeout=30000)
        page.locator('[data-ui-slot="input"]').fill('SGVsbG8=')
        page.wait_for_function("document.querySelector('[data-ui-slot=output]')?.value === 'Hello'", timeout=15000)
        results.append(shell + ': offline reload and automatic decode')
        assert page.locator('[data-ui-slot="continue-recipe"]').count() == 0
        results.append(shell + ': offline decode without recipe handoff control')
        trigger = page.locator('.op-advanced-trigger, .min-advanced-trigger')
        trigger.click()
        assert trigger.get_attribute('aria-expanded') == 'true'
        page.locator('#p_dict, #minp_base64_dict').wait_for()
        trigger.click()
        assert trigger.get_attribute('aria-expanded') == 'false'
        results.append(shell + ': offline advanced disclosure opens and closes')
        context.set_offline(False)
    assert not errors, errors
    browser.close()
report = {'verdict': 'PASS', 'checks': len(results), 'results': results, 'pageErrors': errors, 'scope': 'Warm-cache offline reload, not first installation without network'}
Path(args.output).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report))
