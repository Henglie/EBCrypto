"""Real packaged WebView2: external UI bundle discovery, consent, switching and chrome."""
import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import time
from urllib.request import build_opener, ProxyHandler

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--exe', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
opener = build_opener(ProxyHandler({}))
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=True)
pack = out / 'isolated-pack'
assert not pack.exists(), 'Use a fresh evidence directory'
pack.mkdir()
exe = pack / 'EBCrypto.exe'
shutil.copy2(args.exe, exe)
skin = pack / 'plugins/local-paper'
skin.mkdir(parents=True)
(skin / 'plugin.json').write_text(json.dumps({'id': 'local-paper', 'kind': 'ui', 'name': 'Local Paper', 'version': '1.0.0', 'apiVersion': 1, 'entry': 'skin.json'}), encoding='utf-8')
(skin / 'skin.json').write_text(json.dumps({'id': 'local-paper', 'name': 'Local Paper', 'version': '1.0.0', 'level': 'L1', 'tokens': {'ui-surface-bg': '#e9e1d5', 'bg': '#e9e1d5', 'ui-ink': '#29231d'}, 'bootAppearance': {'surface': '#e9e1d5', 'foreground': '#29231d', 'accent': '#8f3d33'}}), encoding='utf-8')
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
env = {**os.environ, 'LOCALAPPDATA': str(pack / 'LocalAppData'), 'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS': f'--remote-debugging-port={port}'}
process = subprocess.Popen([str(exe)], cwd=pack, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks, errors = [], []

def record(label):
    checks.append(label)
    print('PASS ' + label, flush=True)

try:
    deadline = time.monotonic() + 20
    while True:
        assert process.poll() is None, 'Candidate exited before first window'
        try:
            with opener.open(f'http://127.0.0.1:{port}/json/version', timeout=1) as response:
                endpoint = json.load(response)['webSocketDebuggerUrl']
            break
        except OSError:
            assert time.monotonic() < deadline, 'WebView2 debugging endpoint unavailable'
            time.sleep(.1)
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(endpoint)
        context = browser.contexts[0]
        page = context.pages[0]
        expect(page.get_by_role('button', name='一键开始', exact=True)).to_be_visible(timeout=15000)
        page.get_by_role('button', name='一键开始', exact=True).click()
        deadline = time.monotonic() + 20
        while True:
            pages = [p for p in context.pages if '/desktop-ui/' not in p.url and 'tauri.localhost' in p.url]
            if pages:
                page = pages[0]
                break
            assert time.monotonic() < deadline
            time.sleep(.1)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.locator('.home-input').wait_for(timeout=20000)
        record('Real EXE first-run handoff and embedded three-layer UI')
        page.locator('#btnFont').click()
        page.locator('#envDesktopUiPluginScan').click()
        choice = page.locator('[data-desktop-ui-plugin-id="local-paper"]')
        expect(choice).to_be_visible()
        record('External plugins/ UI bundle discovered by native IPC')
        before = page.evaluate('JSON.stringify({...localStorage})')
        choice.click()
        page.locator('#uiPluginRiskCancel').click()
        expect(page.locator('#uiPluginRiskMask')).to_have_count(0)
        assert page.evaluate('JSON.stringify({...localStorage})') == before
        assert not (pack / 'config/plugins.json').exists()
        record('Cancel consent leaves browser preferences and native ledger unchanged')
        choice.click()
        page.locator('#uiPluginRiskConfirm').click()
        imported = page.locator('#envUiPlugin_local-paper')
        expect(imported).to_be_visible()
        page.screenshot(path=out / 'external-imported.png')
        imported.click()
        page.locator('html[data-ui-plugin="local-paper"]').wait_for(timeout=20000)
        page.locator('.home-input').wait_for()
        record('Confirmed import persists and reloads into local UI skin')
        appearance = page.evaluate('''() => {
          const bar = getComputedStyle(document.querySelector('#desktop-chrome'));
          const topbar = getComputedStyle(document.querySelector('.topbar'));
          return {bar:bar.backgroundColor, topbar:topbar.backgroundColor, border:bar.borderBottomWidth, shadow:bar.boxShadow,
            controls:[...document.querySelectorAll('#desktop-chrome button')].map(n=>({width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height}))};
        }''')
        assert appearance['bar'] == appearance['topbar'] == 'rgb(233, 225, 213)', appearance
        assert appearance['border'] == '0px' and appearance['shadow'] == 'none'
        assert len(appearance['controls']) == 3 and all(c['width'] == 46 and c['height'] == 44 for c in appearance['controls'])
        page.screenshot(path=out / 'local-skin-titlebar.png')
        record('Native titlebar consumes skin surface tokens with full-height window controls')
        page.reload()
        page.locator('html[data-ui-plugin="local-paper"]').wait_for()
        record('Hard reload retains confirmed local UI selection')
        page.locator('#btnFont').click()
        page.locator('#envUiPlugin_official-tg-m3').click()
        page.locator('.home-input').wait_for()
        expect(page.locator('html')).not_to_have_attribute('data-ui-plugin', 'local-paper')
        record('Return to official UI removes local skin')
        assert not errors, errors
        page.screenshot(path=out / 'official-return.png')
        page.evaluate("window.__TAURI__.core.invoke('desktop_window_action',{action:'close'})")
        process.wait(timeout=10)
        (out / 'results.json').write_text(json.dumps({'verdict': 'PASS', 'checks': checks, 'appearance': appearance, 'errors': errors}, indent=2) + '\n', encoding='utf-8')
finally:
    if process.poll() is None:
        process.terminate()
        process.wait(timeout=10)
