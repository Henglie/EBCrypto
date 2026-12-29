"""Final all-check gate for the Home/settings change; preserves every command log."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from settings_disclosure_browser import QuietHandler


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    output = Path(args.output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    node = shutil.which('node')
    assert node, 'Node executable required'
    environment = dict(os.environ, PYTHONIOENCODING='utf-8')
    environment.setdefault('PLAYWRIGHT_MODULE', str(Path(os.environ['APPDATA']) / 'npm/node_modules/playwright'))
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'
    results = []

    def fingerprint():
        paths = [root / 'src/main.js', root / 'index.html', root / 'minimal.html']
        for folder in ['src/ui', 'src/ui-minimal', 'src/engine', 'src/i18n']:
            paths.extend(path for path in (root / folder).rglob('*') if path.suffix in ['.js', '.css'])
        return {str(path.relative_to(root)): hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}

    baseline = fingerprint()

    def run(name, command):
        process = subprocess.run(command, cwd=root, env=environment, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180)
        log = output / (name + '.log')
        log.write_text(process.stdout + process.stderr, encoding='utf-8')
        results.append({'name': name, 'command': command, 'exitCode': process.returncode, 'log': log.name})
        print(('PASS ' if process.returncode == 0 else 'FAIL ') + name, flush=True)
        return process.returncode == 0

    try:
        for name in ['architecture_check', 'component_motion_check', 'workbench_controller_check', 'workbench_presentation_check']:
            run(name, [node, f'scripts/checks/{name}.mjs'])
        run('i18n', [node, '工具/_i18n_diff.mjs', 'en'])
        for channel in ['msedge', 'chrome']:
            run('settings-' + channel, [sys.executable, 'scripts/checks/settings_disclosure_browser.py', '--channel', channel, '--output', str(output / f'{channel}.json')])
            run('presentation-' + channel, [sys.executable, 'scripts/checks/workbench_presentation_browser.py', '--base-url', base, '--channel', channel, '--output', str(output / f'presentation-{channel}.json')])
        run('first-paint', [node, 'scripts/checks/first_paint_check.mjs', '--base-url', base, '--channel', 'msedge'])
        run('assets-generate-1', [node, 'scripts/build/gen_sw_assets.mjs'])
        generated = {name: hashlib.sha256((root / name).read_bytes()).hexdigest() for name in ['src/generated/sw-assets.js', 'src/generated/sw-packs.js', 'sw.js']}
        run('assets-generate-2', [node, 'scripts/build/gen_sw_assets.mjs'])
        same = all(hashlib.sha256((root / name).read_bytes()).hexdigest() == digest for name, digest in generated.items())
        results.append({'name': 'assets-idempotent', 'exitCode': 0 if same else 1, 'sha256': generated})
        run('asset-coverage', [node, 'scripts/checks/workbench_assets_check.mjs', '--output', str(output / 'assets.json')])
        run('warm-offline', [sys.executable, 'scripts/checks/workbench_offline_check.py', '--base-url', base, '--output', str(output / 'offline.json')])
        run('diff-whitespace', ['git', 'diff', '--check'])
        frozen = baseline == fingerprint()
        results.append({'name': 'source-freeze', 'exitCode': 0 if frozen else 1})
        report = {'verdict': 'PASS' if all(item['exitCode'] == 0 for item in results) else 'FAIL',
                  'scope': 'All checks for Home/settings disclosure; physical devices and human approval separate',
                  'commands': results, 'sourcesSha256': baseline}
        (output / 'gate.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({'verdict': report['verdict'], 'checks': len(results), 'report': str(output / 'gate.json')}, ensure_ascii=False))
        return 0 if report['verdict'] == 'PASS' else 1
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    sys.exit(main())
