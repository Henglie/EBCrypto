"""Real-browser acceptance for in-flow settings and Home hierarchy."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass  # Navigation can cancel a pending static response.


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    output = Path(args.output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'
    checks, errors = [], []

    def record(label):
        checks.append(label)

    def screenshot(page, name, target):
        page.locator('.workspace, .min-workspace').evaluate_all('(nodes)=>nodes.forEach(e=>e.scrollTop=0)')
        page.wait_for_timeout(450)
        assert target.evaluate('''e => {
          for(let n=e;n;n=n.parentElement) {
            const css=getComputedStyle(n);
            if(Number(css.opacity)<.99 || css.visibility==='hidden' || css.clipPath!=='none') return false;
          }
          return true;
        }'''), 'Screenshot must capture a fully visible settled region'
        page.screenshot(path=str(output.parent / name), full_page=True)

    def centered(trigger):
        return trigger.evaluate('''e => {
          const r=e.getBoundingClientRect(), p=e.parentElement.getBoundingClientRect();
          return Math.abs(r.x+r.width/2-p.x-p.width/2)<2;
        }''')

    def home_visuals(page):
        return page.evaluate('''() => {
          const noBorder=e => {
            const s=getComputedStyle(e);
            return ['Top','Right','Bottom','Left'].every(k=>parseFloat(s['border'+k+'Width'])===0);
          };
          const nodes=[...document.querySelectorAll('.magic-key,.mt575-box,.mt575-chip,.mt575-mode')];
          const buttons=[...document.querySelectorAll('.magic-settings-actions > button,.magic-row-actions > button')];
          const upload=document.querySelector('.home-studio .io-pane-tools button[title="上传文件"], .home-studio .io-pane-tools button[title="Upload file"]');
          const r=upload.getBoundingClientRect();
          return {borderless:nodes.length>3 && nodes.every(noBorder),
            naturalButtons:buttons.every(e=>e.getBoundingClientRect().width < e.parentElement.getBoundingClientRect().width-16),
            uploadVisible:r.left>=0 && r.right<=innerWidth && upload.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
            targetEditorVisible:document.querySelector('.mt575-in').getBoundingClientRect().width>80};
        }''')

    def settle(page, trigger, panel, expanded):
        assert trigger.get_attribute('aria-expanded') == str(expanded).lower()
        page.wait_for_function('''({id, expanded}) => {
          const panel = document.getElementById(id);
          return panel.hidden === !expanded && panel.inert === !expanded && !panel.style.clipPath;
        }''', arg={'id': panel.get_attribute('id'), 'expanded': expanded})

    def exercise(page, slot, trigger, label):
        panel = page.locator(f'[data-ui-slot="{slot}"]')
        assert trigger.evaluate('(e)=>e.tagName') == 'BUTTON'
        assert trigger.get_attribute('aria-controls') == panel.get_attribute('id')
        assert panel.get_attribute('role') == 'region'
        assert panel.get_attribute('aria-label')
        assert trigger.get_attribute('aria-haspopup') is None
        settle(page, trigger, panel, False)
        assert panel.is_hidden()
        record(label + ': collapsed semantics')
        trigger.focus()
        trigger.press('Enter')
        settle(page, trigger, panel, True)
        assert trigger.evaluate('(e)=>e===document.activeElement')
        assert panel.evaluate('''e => !['fixed','absolute'].includes(getComputedStyle(e).position)
          && e.parentElement !== document.body && getComputedStyle(e).boxShadow === 'none'
          && e.scrollHeight <= e.clientHeight + 1''')
        control = panel.locator('input:not([type="hidden"]):visible, select:visible, button:visible').first
        control.focus()
        control.press('Escape')
        settle(page, trigger, panel, False)
        assert trigger.evaluate('(e)=>e===document.activeElement')
        trigger.press('Space')
        settle(page, trigger, panel, True)
        panel.evaluate('(e)=>window.__settingsParent=e.parentElement')
        page.locator('h1, .op-title').first.click()
        settle(page, trigger, panel, True)
        assert panel.evaluate('(e)=>e.parentElement===window.__settingsParent')
        record(label + ': keyboard, focus, outside click and in-flow geometry')
        for _ in range(7):
            trigger.evaluate('(e)=>e.click()')
        settle(page, trigger, panel, False)
        trigger.click()
        settle(page, trigger, panel, True)
        control.focus()
        control.press('Shift+Tab')
        assert not panel.evaluate('(e)=>e.inert')
        trigger.click()
        settle(page, trigger, panel, False)
        record(label + ': interrupted toggles follow latest intent')
        return panel

    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=args.channel, headless=True)
            for locale in ['zh', 'en']:
                context = browser.new_context(service_workers='block', viewport={'width': 1440, 'height': 1000})
                context.add_init_script(f"if(location.protocol.startsWith('http')) localStorage.setItem('ebctf_locale','{locale}')")
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                for shell in ['index.html', 'minimal.html']:
                    label = f'{shell}/{locale}'
                    page.goto(base + shell + '#/home')
                    trigger = page.locator('[data-ui-slot="home-options-trigger"]')
                    trigger.wait_for()
                    assert trigger.inner_text().strip().startswith('解码设置' if locale == 'zh' else 'Decode settings')
                    assert page.locator('.home-tools, .home-tools-grid, .home-secondary-views').count() == 0
                    assert page.locator('text=更多工作方式').count() == 0
                    assert page.locator('[data-ui-slot="home-options"] > summary').count() == 0
                    panel = exercise(page, 'home-options', trigger, label + '/home')
                    key = panel.locator('.magic-key') if shell == 'index.html' else panel.locator('input').nth(1)
                    trigger.click()
                    settle(page, trigger, panel, True)
                    key.fill('retained-local-value')
                    key.evaluate('(e)=>window.__settingsControl=e')
                    trigger.click()
                    settle(page, trigger, panel, False)
                    trigger.click()
                    settle(page, trigger, panel, True)
                    assert key.input_value() == 'retained-local-value'
                    assert key.evaluate('(e)=>e===window.__settingsControl')
                    key.fill('')
                    trigger.click()
                    settle(page, trigger, panel, False)
                    upload = page.get_by_role('button', name='上传文件' if locale == 'zh' else 'Upload file', exact=True)
                    if shell == 'minimal.html':
                        upload = page.locator('[data-ui-slot="home-upload"]')
                    assert upload.count() == 1
                    assert upload.evaluate('(e)=>!e.textContent.trim() && !!e.querySelector("svg")')
                    assert upload.evaluate('(e)=>!!e.closest(".io-editor-frame, fieldset")')
                    with page.expect_file_chooser() as chooser:
                        upload.click()
                    assert chooser.value.is_multiple() is False
                    assert page.locator('input[type="file"]:visible').count() == 0
                    record(label + ': retained Home values, no duplicate navigation, toolbar file chooser')
                    screenshot(page, f'{shell}-{locale}-home-{args.channel}.png', trigger)

                    page.goto(base + shell + '#/op/base64?dir=decode')
                    page.locator('[data-ui-slot="input"]').wait_for()
                    trigger = page.locator('.op-advanced-trigger, .min-advanced-trigger')
                    assert trigger.inner_text().strip().startswith('高级设置' if locale == 'zh' else 'Advanced settings')
                    assert centered(trigger), label + ': advanced settings must be centered'
                    panel = exercise(page, 'advanced-settings', trigger, label + '/op')
                    trigger.click()
                    settle(page, trigger, panel, True)
                    custom = page.locator('#p_dict, #minp_base64_dict')
                    custom.fill('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/')
                    custom.evaluate('(e)=>window.__settingsControl=e')
                    trigger.click()
                    settle(page, trigger, panel, False)
                    trigger.click()
                    settle(page, trigger, panel, True)
                    assert custom.evaluate('(e)=>e===window.__settingsControl')
                    assert custom.input_value().endswith('89+/')
                    trigger.click()
                    settle(page, trigger, panel, False)
                    page.locator('[data-ui-slot="input"]').fill('SGVsbG8=')
                    page.wait_for_function("document.querySelector('[data-ui-slot=output]').value==='Hello'")
                    record(label + ': advanced values retained and Base64 real execution')
                    for width, direction, reduced, dark in [(1440, 'ltr', False, False), (390, 'ltr', False, True), (320, 'rtl', True, False)]:
                        page.set_viewport_size({'width': width, 'height': 1000 if width == 1440 else 844})
                        page.evaluate('''({direction, reduced, dark}) => {
                          document.documentElement.dir=direction;
                          document.documentElement.classList.toggle('reduce-motion', reduced);
                          document.documentElement.dataset.theme=dark?'dark':'light';
                        }''', {'direction': direction, 'reduced': reduced, 'dark': dark})
                        trigger.click()
                        settle(page, trigger, panel, True)
                        assert centered(trigger), (label, width, 'advanced settings alignment')
                        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (label, width)
                        assert panel.evaluate('(e)=>e.getBoundingClientRect().width <= innerWidth')
                        if shell == 'index.html':
                            assert custom.evaluate('''e => {
                              const r=e.getBoundingClientRect(), p=e.closest('.param').getBoundingClientRect();
                              return r.width > p.width*.8 && r.left >= p.left-1 && r.right <= p.right+1;
                            }'''), (label, width, 'parameter editor must occupy its own full-width row')
                        screenshot(page, f'{shell}-{locale}-op-{width}-{args.channel}.png', trigger)
                        trigger.click()
                        settle(page, trigger, panel, False)
                        page.goto(base + shell + '#/home')
                        home_trigger = page.locator('[data-ui-slot="home-options-trigger"]')
                        home_trigger.wait_for()
                        home_panel = page.locator('[data-ui-slot="home-options"]')
                        home_trigger.click()
                        settle(page, home_trigger, home_panel, True)
                        if shell == 'index.html':
                            visual = home_visuals(page)
                            if not all(visual.values()):
                                print(page.locator('.home-studio .io-pane-tools').evaluate('''e => ({
                                  width: e.clientWidth, scroll:e.scrollLeft, direction:getComputedStyle(e).direction,
                                  buttons:[...e.querySelectorAll('button')].map(b=>({label:b.title, rect:b.getBoundingClientRect().toJSON(),
                                    hit:document.elementFromPoint(b.getBoundingClientRect().x+b.offsetWidth/2,b.getBoundingClientRect().y+b.offsetHeight/2)?.outerHTML}))
                                })'''), flush=True)
                            assert all(visual.values()), (label, width, visual)
                            key = page.locator('.magic-key')
                            key.focus()
                            assert key.evaluate('(e)=>getComputedStyle(e).boxShadow==="none" && getComputedStyle(e).outlineStyle==="none"')
                            page.evaluate("document.documentElement.dataset.contrast='high'")
                            assert key.evaluate('(e)=>parseFloat(getComputedStyle(e).borderTopWidth)>0')
                            page.evaluate("delete document.documentElement.dataset.contrast")
                        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (label, 'home', width)
                        screenshot(page, f'{shell}-{locale}-home-open-{width}-{args.channel}.png', home_panel)
                        assert page.locator('[data-ui-slot="advanced-settings"]').count() == 0
                        record(label + f': {width}px {direction} reduced={reduced}, Home/op layout and route cleanup')
                        page.goto(base + shell + '#/op/base64?dir=decode')
                        page.locator('[data-ui-slot="input"]').wait_for()
                        trigger = page.locator('.op-advanced-trigger, .min-advanced-trigger')
                        panel = page.locator('[data-ui-slot="advanced-settings"]')
                    page.set_viewport_size({'width': 1440, 'height': 1000})
                    page.goto('about:blank')
                context.close()
            assert not errors, errors
            browser.close()
        report = {'verdict': 'PASS', 'channel': args.channel, 'checks': len(checks), 'results': checks, 'pageErrors': errors}
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps(report, ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
