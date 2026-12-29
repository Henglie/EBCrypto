"""Local-only shared execution checks using installed browser channels."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://127.0.0.1:8180/')
parser.add_argument('--channel', default='msedge')
parser.add_argument('--locale', default='zh', choices=['zh', 'en'])
parser.add_argument('--output', required=True)
args = parser.parse_args()
results = []
errors = []

def output(page):
    return page.locator('[data-ui-slot="output"]').evaluate('(e) => e.value')

def expect_output(page, text):
    try:
        page.wait_for_function('(s) => document.querySelector(\'[data-ui-slot="output"]\')?.value === s', arg=text, timeout=15000)
    except Exception:
        print(json.dumps({'expected': text, 'actual': output(page), 'state': page.locator('[data-execution-state]').evaluate_all('(nodes) => nodes.map(n => ({state:n.dataset.executionState, reason:n.dataset.executionReason}))'), 'errors': errors}, ensure_ascii=False), flush=True)
        raise

def edit(page, text):
    page.locator('[data-ui-slot="input"]').fill(text)

def automatic(page, value):
    control = page.locator('[data-ui-slot="automatic-execution"]')
    if control.is_checked() != value:
        control.locator('xpath=ancestor::label[1]').click()
    assert control.is_checked() == value

def route(page, shell, op='base64', direction='decode'):
    page.goto('about:blank')
    page.goto(args.base_url + shell + '#/op/' + op + '?dir=' + direction)
    page.locator('[data-ui-slot="automatic-execution"]').wait_for(state='attached', timeout=30000)
    page.wait_for_timeout(150)

def check(name, fn):
    fn()
    results.append(name)
    print('PASS ' + name, flush=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel, headless=True)
    context = browser.new_context(service_workers='block', viewport={'width': 1440, 'height': 1000})
    context.add_init_script("if (location.protocol === 'http:' || location.protocol === 'https:') localStorage.setItem('ebctf_locale', " + json.dumps(args.locale) + ");")
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    for shell in ['index.html', 'minimal.html']:
        route(page, shell)
        automatic(page, True)

        def basic():
            edit(page, 'SGVsbG8=')
            expect_output(page, 'Hello')
            edit(page, 'V29ybGQ=')
            expect_output(page, 'World')
        check(shell + ': automatic input updates', basic)

        def parameter():
            route(page, shell, 'caesar', 'encode')
            if shell == 'index.html':
                page.locator('#dirSeg > button').first.click()
            else:
                page.locator('input[name="mindir_caesar"][value="encode"]').check()
            edit(page, 'Abc')
            expect_output(page, 'Def')
            shift = page.locator('#p_shift, #minp_caesar_shift')
            shift.fill('1')
            expect_output(page, 'Bcd')
            route(page, shell)
            edit(page, 'V29ybGQ=')
            expect_output(page, 'World')
        check(shell + ': parameter changes share debounce', parameter)

        def manual():
            automatic(page, False)
            edit(page, 'SGVsbG8=')
            page.wait_for_timeout(350)
            assert output(page) == 'World'
            page.locator('[data-ui-slot="input"]').press('Control+Enter')
            expect_output(page, 'Hello')
            automatic(page, True)
        check(shell + ': manual preference and keyboard execution', manual)

        def file_import():
            route(page, shell)
            automatic(page, False)
            edit(page, 'SGVsbG8=')
            page.locator('[data-ui-slot="input"]').press('Control+Enter')
            expect_output(page, 'Hello')
            page.locator('[data-ui-slot="input"]').evaluate("""e => {
              const dt = new DataTransfer();
              dt.items.add(new File(['V29ybGQ='], 'sample.txt', {type:'text/plain'}));
              e.dispatchEvent(new DragEvent('drop', {bubbles:true, cancelable:true, dataTransfer:dt}));
            }""")
            page.wait_for_timeout(350)
            assert output(page) == 'Hello'
            automatic(page, True)
            edit(page, 'V29ybGQ=')
            expect_output(page, 'World')
        check(shell + ': file import respects manual preference', file_import)

        def ime():
            edit(page, 'SGVsbG8=')
            expect_output(page, 'Hello')
            page.locator('[data-ui-slot="input"]').evaluate("""e => {
              e.dispatchEvent(new CompositionEvent('compositionstart', {bubbles:true}));
              e.value = 'V29ybGQ=';
              e.dispatchEvent(new InputEvent('input', {bubbles:true, isComposing:true}));
            }""")
            page.wait_for_timeout(350)
            assert output(page) == 'Hello'
            page.locator('[data-ui-slot="input"]').evaluate("e => e.dispatchEvent(new CompositionEvent('compositionend', {bubbles:true}))")
            expect_output(page, 'World')
        check(shell + ': IME waits for composition end', ime)

        def explicit():
            route(page, shell, 'unicodeCaesar', 'encode')
            edit(page, 'Hello')
            page.wait_for_timeout(350)
            assert output(page) == ''
            assert page.locator('[data-execution-state="manual"]').count() == 1
        check(shell + ': explicit operation stays manual', explicit)

        def auto_false():
            route(page, shell)
            edit(page, 'SGVsbG8=')
            expect_output(page, 'Hello')
            page.evaluate("""async () => {
              const { getOp } = await import('/src/core/registry.js');
              getOp('base64').autoRun = false;
            }""")
            edit(page, 'V29ybGQ=')
            page.wait_for_timeout(350)
            assert output(page) == 'Hello'
        check(shell + ': declared autoRun false is respected', auto_false)

        if shell == 'minimal.html':
            def output_reformat():
                route(page, shell)
                automatic(page, False)
                page.evaluate("""async () => {
                  const { getOp } = await import('/src/core/registry.js');
                  window.fixtureRunCount = 0;
                  getOp('base64').decode = () => { window.fixtureRunCount++; return {text:'Hello', bytes:new Uint8Array([72,101,108,108,111])}; };
                }""")
                edit(page, 'SGVsbG8=')
                page.locator('[data-ui-slot="input"]').press('Control+Enter')
                expect_output(page, 'Hello')
                before = page.evaluate('window.fixtureRunCount')
                page.locator('[data-ui-slot="advanced-settings"]').evaluate('(e)=>e.previousElementSibling.click()')
                page.locator('[data-io-view="output"]').select_option('hex')
                expect_output(page, '48656c6c6f')
                assert page.evaluate('window.fixtureRunCount') == before
                automatic(page, True)
            check('minimal.html: output reformat does not rerun operation', output_reformat)

        def large():
            route(page, shell)
            edit(page, 'SGVsbG8=')
            expect_output(page, 'Hello')
            edit(page, 'A' * (128 * 1024 + 1))
            page.wait_for_timeout(350)
            assert output(page) == 'Hello'
            assert page.locator('[data-execution-reason="input-budget"]').count() == 1
        check(shell + ': input budget preserves stale result', large)

        def dispose():
            edit(page, 'V29ybGQ=')
            page.evaluate("location.hash = '#/about'")
            page.wait_for_timeout(400)
            assert page.locator('[data-ui-slot="output"]').count() == 0
        check(shell + ': pending execution discarded on navigation', dispose)

        def stale():
            route(page, shell)
            page.evaluate("""async () => {
              const { getOp } = await import('/src/core/registry.js');
              const op = getOp('base64');
              const original = op.decode;
              op.decode = async (...args) => {
                const result = original(...args);
                await new Promise(r => setTimeout(r, args[0] === 'SGVsbG8=' ? 450 : 5));
                return result;
              };
            }""")
            edit(page, 'SGVsbG8=')
            page.wait_for_timeout(200)
            edit(page, 'V29ybGQ=')
            expect_output(page, 'World')
            page.wait_for_timeout(500)
            assert output(page) == 'World'
        check(shell + ': late async result cannot overwrite newer edit', stale)

        def narrow():
            route(page, shell)
            page.set_viewport_size({'width': 390, 'height': 844})
            page.wait_for_timeout(250)
            disclosure = page.locator('[data-ui-slot="automatic-execution"]').locator('xpath=ancestor::details[1]')
            if disclosure.count() and not disclosure.evaluate('(e) => e.open'):
                disclosure.locator('summary').first.click()
            page.locator('[data-ui-slot="automatic-execution"]').focus()
            page.wait_for_function("document.activeElement.dataset.uiSlot === 'automatic-execution'")
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            edit(page, 'SGVsbG8=')
            expect_output(page, 'Hello')
            page.screenshot(path=str(Path(args.output).with_name(shell.replace('.html', '') + '-' + args.channel + '.png')), full_page=True)
            page.set_viewport_size({'width': 1440, 'height': 1000})
        check(shell + ': narrow viewport keyboard and output', narrow)

    def shared_preference():
        automatic(page, False)
        route(page, 'index.html')
        assert not page.locator('[data-ui-slot="automatic-execution"]').is_checked()
        page.reload()
        page.locator('[data-ui-slot="automatic-execution"]').wait_for(state='attached')
        assert not page.locator('[data-ui-slot="automatic-execution"]').is_checked()
        automatic(page, True)
    check('preference survives shell switch and reload', shared_preference)
    assert errors == [], errors
    browser.close()

report = {'verdict': 'PASS', 'channel': args.channel, 'locale': args.locale, 'checks': len(results), 'results': results, 'pageErrors': errors}
Path(args.output).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=False))
