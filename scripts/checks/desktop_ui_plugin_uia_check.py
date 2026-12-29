"""Exercise external UI plugins through Windows UI Automation in the real EXE."""
import argparse
import ctypes
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

from PIL import ImageGrab, Image
import win32gui
import win32ui

root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('desktop_helpers', root / '资料/工程留存/T973/check_desktop_services.py')
helpers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helpers)
parser = argparse.ArgumentParser()
parser.add_argument('--exe', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=True)
pack = out / 'isolated-pack'
assert not pack.exists()
pack.mkdir()
exe = pack / 'EBCrypto.exe'
shutil.copy2(args.exe, exe)
skin = pack / 'plugins/local-paper'
skin.mkdir(parents=True)
(skin / 'plugin.json').write_text(json.dumps({'id': 'local-paper', 'kind': 'ui', 'name': 'Local Paper', 'version': '1.0.0', 'apiVersion': 1, 'entry': 'skin.json'}), encoding='utf-8')
(skin / 'skin.json').write_text(json.dumps({'id': 'local-paper', 'name': 'Local Paper', 'nameZh': '本地暖纸', 'version': '1.0.0', 'level': 'L1', 'tokens': {'ui-surface-bg': '#211b18', 'bg': '#211b18', 'on-surface': '#f3f0ed', 'on-surface-var': '#c2bdb8', 'ui-ink': '#f3f0ed'}}), encoding='utf-8')
process = subprocess.Popen([str(exe)], cwd=pack, env={**os.environ, 'LOCALAPPDATA': str(pack / 'LocalAppData')})
checks = []
def passed(text):
    checks.append(text)
    print('PASS ' + text, flush=True)
def click(hwnd, zh, en):
    helpers.button(hwnd, zh, en)
    time.sleep(.2)
def shot(hwnd, name):
    time.sleep(.3)
    _, _, width, height = win32gui.GetClientRect(hwnd)
    hwnd_dc = win32gui.GetWindowDC(hwnd)
    mfc_dc = win32ui.CreateDCFromHandle(hwnd_dc)
    save_dc = mfc_dc.CreateCompatibleDC()
    bitmap = win32ui.CreateBitmap()
    bitmap.CreateCompatibleBitmap(mfc_dc, width, height)
    save_dc.SelectObject(bitmap)
    # PW_CLIENTONLY (1) | PW_RENDERFULLCONTENT (2) = 3: captures real WebView2 DWM pixels without stealing user focus.
    ok = ctypes.windll.user32.PrintWindow(hwnd, save_dc.GetSafeHdc(), 3)
    if ok:
        bmpinfo = bitmap.GetInfo()
        bmpstr = bitmap.GetBitmapBits(True)
        img = Image.frombuffer('RGB', (bmpinfo['bmWidth'], bmpinfo['bmHeight']), bmpstr, 'raw', 'BGRX', 0, 1)
        img.save(out / name)
    win32gui.DeleteObject(bitmap.GetHandle())
    save_dc.DeleteDC()
    mfc_dc.DeleteDC()
    win32gui.ReleaseDC(hwnd, hwnd_dc)
    if not ok:
        left, top = win32gui.ClientToScreen(hwnd, (0, 0))
        ImageGrab.grab(bbox=(left, top, left + width, top + height), all_screens=True).save(out / name)
try:
    ctypes.windll.user32.SetProcessDPIAware()
    hwnd = helpers.first_run(process, 'EBCrypto')
    passed('Real release EXE first-run handoff')
    click(hwnd, '环境', 'Environment')
    click(hwnd, '扫描外置 plugins/ UI 插件', 'Scan External plugins/ UI Skins')
    helpers.ui(hwnd, r'Local Paper.*查看并导入|Local Paper.*Review and Import', control='Button')
    passed('Native discovery exposes external UI plugin')
    helpers.ui(hwnd, r'Local Paper.*查看并导入|Local Paper.*Review and Import', control='Button', click=True)
    click(hwnd, '取消（不写入任何数据）', 'Cancel (No Changes)')
    assert not (pack / 'config/plugins.json').exists()
    passed('Risk cancellation does not create native plugin ledger')
    helpers.ui(hwnd, r'Local Paper.*查看并导入|Local Paper.*Review and Import', control='Button', click=True)
    click(hwnd, '我已知晓风险并导入', 'I Understand, Import')
    helpers.ui(hwnd, r'本地暖纸.*第三方本地.*切换|Local Paper.*Local 3rd-Party.*Use', control='Button')
    shot(hwnd, 'external-imported.png')
    passed('Confirmed import adds selectable third-party UI')
    helpers.ui(hwnd, r'本地暖纸.*第三方本地.*切换|Local Paper.*Local 3rd-Party.*Use', control='Button', click=True)
    time.sleep(2)
    shot(hwnd, 'local-skin-titlebar.png')
    with Image.open(out / 'local-skin-titlebar.png') as image:
        # Native screenshot pixels, away from controls, text and rounded edges.
        assert image.getpixel((int(image.width * .4), 15))[:3] == (33, 27, 24)
        assert image.getpixel((int(image.width * .4), 80))[:3] == (33, 27, 24)
    passed('Confirmed UI skin reloads in real WebView2 window')
    click(hwnd, '环境', 'Environment')
    helpers.ui(hwnd, r'本地暖纸.*当前|Local Paper.*Active', control='Button')
    helpers.ui(hwnd, r'Telegram.*切换|Telegram.*Use', control='Button', click=True)
    time.sleep(2)
    shot(hwnd, 'official-return.png')
    passed('Return to official skin in real WebView2 window')
    click(hwnd, '关闭窗口', 'Close window')
    assert process.wait(timeout=10) == 0
    (out / 'results.json').write_text(json.dumps({'verdict': 'PASS', 'checks': checks, 'screenshots': ['external-imported.png', 'local-skin-titlebar.png', 'official-return.png']}, indent=2), encoding='utf-8')
finally:
    if process.poll() is None:
        process.terminate()
        process.wait(timeout=10)
