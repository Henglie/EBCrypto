import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

p = argparse.ArgumentParser()
p.add_argument('--channel', default='msedge')
p.add_argument('--base-url', default='http://127.0.0.1:8180/')
p.add_argument('--output', required=True)
args = p.parse_args()
results, errors = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel, headless=True)
    context = browser.new_context(service_workers='block', viewport={'width':1440,'height':1000})
    context.add_init_script("if(location.protocol.startsWith('http')) localStorage.setItem('ebctf_locale','zh')")
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    for shell in ['index.html', 'minimal.html']:
        page.goto(args.base_url + shell + '#/op/base64?dir=decode')
        page.locator('[data-ui-slot="input"]').wait_for()
        advanced = page.locator('[data-ui-slot="advanced-settings"]')
        assert advanced.is_hidden()
        assert not page.locator('[data-ui-slot="education"]').evaluate('(e)=>e.open')
        results.append(shell + ': advanced and education collapsed')
        custom = page.locator('#p_dict, #minp_base64_dict')
        assert not custom.is_visible()
        page.locator('.op-advanced-trigger, .min-advanced-trigger').click()
        page.wait_for_timeout(250)
        assert custom.is_visible()
        custom.fill('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/')
        page.locator('.op-advanced-trigger, .min-advanced-trigger').click()
        assert page.locator('[data-ui-slot="continue-recipe"]').count() == 0
        results.append(shell + ': optional parameters keyboard-reachable inside advanced settings')
        page.locator('[data-ui-slot="input"]').fill('SGVsbG8=')
        page.wait_for_function("document.querySelector('[data-ui-slot=output]').value==='Hello'")
        results.append(shell + ': optional parameters keyboard-reachable inside advanced settings')

        page.goto(args.base_url + shell + '#/op/diffTool?dir=run')
        page.locator('#fld_A, #minfld_diffTool_A').wait_for()
        page.locator('#fld_A, #minfld_diffTool_A').fill('line one\nline two')
        page.locator('#fld_B, #minfld_diffTool_B').fill('line one\nline two')
        page.locator('#fld_A, #minfld_diffTool_A').press('Control+Enter')
        page.wait_for_function("document.querySelector('[data-ui-slot=output]').value.length>0")
        assert page.locator('[data-ui-slot="continue-recipe"]').count() == 0
        results.append(shell + ': multiline peer fields execute without recipe handoff control')

        page.goto(args.base_url + shell + '#/op/base64')
        page.locator('[data-ui-slot="input"]').wait_for()
        pane = page.locator('[data-ui-slot="input"]')
        nav = page.locator('#sidenav') if shell == 'index.html' else page.locator('#minSidenav')
        ws = page.locator('#workspace') if shell == 'index.html' else page.locator('#minWorkspace')
        cfg = page.locator('.op-config') if shell == 'index.html' else page.locator('.min-op-config')
        before = pane.bounding_box()
        cfg_before = cfg.bounding_box() if cfg.count() else None
        toggle = page.locator('.nav-toggle') if shell == 'index.html' else page.locator('#minNavToggle')
        toggle.click()
        page.wait_for_timeout(450)
        after = pane.bounding_box()
        nav_box = nav.bounding_box()
        ws_box = ws.bounding_box()
        gap = ws_box['x'] - (nav_box['x'] + nav_box['width'])
        assert gap <= 16, (nav_box, ws_box, gap)
        assert after['width'] >= before['width'] - 1, (before, after)
        assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
        if cfg_before and cfg.count():
            cfg_after = cfg.bounding_box()
            assert cfg_after['width'] >= min(cfg_before['width'], 280) - 1, (cfg_before, cfg_after)
        results.append(shell + ': sidebar collapse leaves no dead gap and expands editor cleanly')
        education = page.locator('[data-ui-slot="education"]')
        education.locator('summary').click()
        page.get_by_role('checkbox', name='始终展开科普', exact=True).check()
        page.reload()
        page.locator('[data-ui-slot="input"]').wait_for()
        page.wait_for_function("document.querySelector('[data-ui-slot=education]').open")
        page.get_by_role('checkbox', name='始终展开科普', exact=True).uncheck()
        results.append(shell + ': education expansion preference survives reload')
        page.evaluate("dispatchEvent(new PageTransitionEvent('pagehide'))")
        page.wait_for_timeout(50)
        assert not errors, errors
        page.evaluate("dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))")
        page.locator('[data-ui-slot="input"]').wait_for()
        page.locator('[data-ui-slot="input"]').fill('V29ybGQ=')
        page.wait_for_function("document.querySelector('[data-ui-slot=output]').value==='World'")
        results.append(shell + ': restored page remains editable and automatic')
        page.reload()
        page.locator('[data-ui-slot="input"]').wait_for()
        results.append(shell + ': pagehide disposes workbench without errors')
        for direction in ['ltr', 'rtl']:
            page.evaluate('(dir)=>document.documentElement.dir=dir', direction)
            page.evaluate("document.documentElement.classList.add('reduce-motion')")
            toggle.click()
            page.wait_for_timeout(80)
            after = page.locator('[data-ui-slot="input"]').bounding_box()
            nav_box = nav.bounding_box()
            ws_box = ws.bounding_box()
            gap = (nav_box['x'] - (ws_box['x'] + ws_box['width'])) if direction == 'rtl' else (ws_box['x'] - (nav_box['x'] + nav_box['width']))
            assert gap <= 16, (direction, nav_box, ws_box, gap)
            assert after['width'] >= 260, (direction, after)
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 1'), direction
        page.evaluate("document.documentElement.dir='ltr'; document.documentElement.classList.remove('reduce-motion')")
        results.append(shell + ': LTR/RTL reduced-motion navigation keeps clean editor geometry without dead gap')
        page.screenshot(path=str(Path(args.output).with_name(shell.replace('.html','')+'-desktop-'+args.channel+'.png')), full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(250)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=str(Path(args.output).with_name(shell.replace('.html','')+'-disclosure-'+args.channel+'.png')), full_page=True)
        results.append(shell + ': 390px no horizontal overflow')
        page.set_viewport_size({'width':1440,'height':1000})
        page.goto(args.base_url + shell + '#/home')
        page.locator('[data-ui-slot="home-options-trigger"]').wait_for()
        assert page.locator('[data-ui-slot="home-options"]').is_hidden()
        page.locator('[data-ui-slot="home-options-trigger"]').click()
        assert page.locator('[data-ui-slot="home-options-trigger"]').get_attribute('aria-expanded') == 'true'
        results.append(shell + ': home options remain reachable in disclosure')
        if shell == 'minimal.html':
            page.evaluate('''async () => {
              const {engine}=await import('/src/ui-minimal/lib/ctx.js');
              const original=engine.ensureOp;
              engine.ensureOp=async id => {if(id==='caesar') await new Promise(resolve=>window.releaseView=resolve); return original(id);};
              location.hash='#/op/caesar';
            }''')
            page.wait_for_function("typeof window.releaseView==='function'")
            page.evaluate("location.hash='#/about'")
            page.wait_for_function("document.querySelector('#minWorkspace h1')?.textContent.includes('v0.2.0-beta')")
            page.evaluate("window.releaseView()")
            page.wait_for_timeout(300)
            assert page.locator('[data-ui-slot="input"]').count() == 0
            assert 'v0.2.0-beta' in page.locator('#minWorkspace h1').inner_text()
            results.append(shell + ': late operation load cannot replace a newer route')
        page.goto('about:blank')
    assert not errors, errors
    browser.close()
report = {'verdict':'PASS','checks':len(results),'results':results,'pageErrors':errors}
Path(args.output).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=False))
