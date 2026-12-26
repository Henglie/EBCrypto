"""Same-machine UI timing comparison with read-only Git baseline overrides."""
import argparse
import hashlib
import json
import math
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

p = argparse.ArgumentParser()
p.add_argument('--base-url', default='http://127.0.0.1:8180/')
p.add_argument('--samples', type=int, default=5)
p.add_argument('--output', required=True)
args = p.parse_args()
root = Path(__file__).resolve().parents[1]
paths = ['src/main.js', 'src/ui-minimal/app.js', 'src/ui-minimal/lib/ctx.js', 'src/ui-minimal/views/opView.js']
baseline = {path: subprocess.check_output(['git', 'show', 'HEAD:' + path], cwd=root) for path in paths}
revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
hashes = {path: hashlib.sha256((root / path).read_bytes()).hexdigest() for path in paths + ['src/engine/workbenchController.js']}
samples, errors = [], []

def ready(page):
    page.locator('#ioIn').wait_for(timeout=30000)
    page.locator('#ioOut').wait_for()
    page.wait_for_function("document.querySelector('#ioIn').value !== undefined")

def summary(values):
    ordered = sorted(values)
    return {'p50': ordered[len(ordered) // 2], 'p95': ordered[math.ceil(len(ordered) * .95) - 1]}

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True)
    version = browser.version
    for shell in ['index.html', 'minimal.html']:
        for sample in range(args.samples):
            for label in ['git-baseline', 'current']:
                context = browser.new_context(service_workers='block', viewport={'width': 1440, 'height': 1000})
                context.add_init_script("localStorage.setItem('ebctf_locale','zh')")
                if label == 'git-baseline':
                    for path, content in baseline.items():
                        context.route('**/' + path, lambda route, request, body=content: route.fulfill(status=200, content_type='text/javascript', body=body))
                page = context.new_page()
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.goto(args.base_url + shell + '#/op/base64?dir=decode', wait_until='domcontentloaded')
                ready(page)
                cold = page.evaluate('performance.now()')
                page.locator('#ioIn').fill('SGVsbG8=')
                start = page.evaluate('performance.now()')
                page.locator('#ioIn').press('Control+Enter')
                page.wait_for_function("document.querySelector('#ioOut').value === 'Hello'")
                first = page.evaluate('performance.now()') - start
                page.reload(wait_until='domcontentloaded')
                ready(page)
                warm = page.evaluate('performance.now()')
                live = None
                if label == 'current':
                    start = page.evaluate('performance.now()')
                    page.locator('#ioIn').fill('V29ybGQ=')
                    page.wait_for_function("document.querySelector('#ioOut').value === 'World'")
                    live = page.evaluate('performance.now()') - start
                samples.append({'shell': shell, 'sample': sample, 'source': label, 'coldReadyMs': cold, 'warmReadyMs': warm, 'firstExplicitMs': first, 'liveBakeMs': live})
                context.close()
    browser.close()
assert not errors, errors
for path, digest in hashes.items():
    assert hashlib.sha256((root / path).read_bytes()).hexdigest() == digest, 'Source changed during comparison: ' + path
groups = {}
for shell in ['index.html', 'minimal.html']:
    for label in ['git-baseline', 'current']:
        values = [row for row in samples if row['shell'] == shell and row['source'] == label]
        groups[shell + ':' + label] = {key: summary([row[key] for row in values if row[key] is not None]) for key in ['coldReadyMs', 'warmReadyMs', 'firstExplicitMs', 'liveBakeMs'] if any(row[key] is not None for row in values)}
report = {'verdict': 'MEASURED', 'baselineRevision': revision, 'browser': version, 'samplesPerGroup': args.samples,
          'scope': 'Web UI files from Git HEAD served in memory against identical current dependencies; page navigation to mounted editors, not process launch or cold PWA install. Playwright polling included in elapsed time.',
          'sourceSha256': hashes, 'summary': groups, 'samples': samples, 'pageErrors': errors}
budgets = []
for shell in ['index.html', 'minimal.html']:
    before, after = groups[shell + ':git-baseline'], groups[shell + ':current']
    for key in ['coldReadyMs', 'warmReadyMs', 'firstExplicitMs']:
        limit = before[key]['p95'] * 1.2 + 50
        budgets.append({'shell': shell, 'metric': key, 'actualP95': after[key]['p95'], 'limitMs': limit, 'passed': after[key]['p95'] <= limit})
    budgets.append({'shell': shell, 'metric': 'liveBakeMs', 'actualP95': after['liveBakeMs']['p95'], 'limitMs': 400, 'passed': after['liveBakeMs']['p95'] <= 400})
report['budgets'] = budgets
report['verdict'] = 'PASS' if all(item['passed'] for item in budgets) else 'FAIL'
Path(args.output).write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps({'verdict': report['verdict'], 'summary': groups, 'pageErrors': errors}))
assert report['verdict'] == 'PASS', budgets
