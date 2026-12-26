"""Read-only Git UI overrides: rendered control counts, not a whole-release comparison."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

p = argparse.ArgumentParser()
p.add_argument('--base-url', default='http://127.0.0.1:8180/')
p.add_argument('--output', required=True)
args = p.parse_args()
root = Path(__file__).resolve().parents[1]
paths = ['src/main.js', 'src/ui-minimal/app.js', 'src/ui-minimal/lib/ctx.js', 'src/ui-minimal/views/opView.js']
baseline = {path: subprocess.check_output(['git', 'show', 'HEAD:' + path], cwd=root) for path in paths}
results, errors = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True)
    for shell in ['index.html', 'minimal.html']:
        for source in ['git-baseline', 'current']:
            context = browser.new_context(service_workers='block', viewport={'width':1440, 'height':1000})
            context.add_init_script("if(location.protocol.startsWith('http')) localStorage.setItem('ebctf_locale','zh')")
            if source == 'git-baseline':
                for path, body in baseline.items():
                    context.route('**/' + path, lambda route, request, content=body: route.fulfill(status=200, content_type='text/javascript', body=content))
            page = context.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(args.base_url + shell + '#/op/base64?dir=decode')
            page.locator('#ioIn').wait_for()
            page.wait_for_timeout(300)
            counts = page.evaluate('''() => {
              const config = document.querySelector('.op-config, .min-op-config');
              const workspace = document.querySelector('.op-workbench, .min-op-workbench');
              const count = (host, viewport) => [...host.querySelectorAll('button,input,select,textarea,summary,[contenteditable=true]')].filter(e => {
                const r=e.getBoundingClientRect(), style=getComputedStyle(e);
                return e.checkVisibility({checkVisibilityCSS:true}) && r.width>0 && r.height>0 && style.visibility!=='hidden'
                  && (!viewport || r.top<innerHeight && r.bottom>0 && r.left<innerWidth && r.right>0);
              }).length;
              return {configuration:count(config,false), configurationFirstScreen:count(config,true), workbench:count(workspace,false), workbenchFirstScreen:count(workspace,true)};
            }''')
            results.append({'shell':shell, 'source':source, **counts})
            context.close()
    browser.close()
reductions = []
for shell in ['index.html', 'minimal.html']:
    before, after = [row for row in results if row['shell']==shell]
    reductions.append({'shell':shell, **{key:round((1-after[key]/before[key])*100,2) for key in ['configuration','configurationFirstScreen','workbench','workbenchFirstScreen']}})
report = {'verdict':'PASS' if not errors else 'FAIL', 'scope':'Base64 decode, default configuration, 1440x1000; four Git HEAD UI files against identical current dependencies/CSS. Counts exclude hidden disclosure contents; no whole-site reduction claim.',
          'baselineRevision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
          'currentSha256':{path:hashlib.sha256((root/path).read_bytes()).hexdigest() for path in paths},
          'counts':results, 'reductionPercent':reductions, 'pageErrors':errors}
Path(args.output).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
assert not errors, errors
