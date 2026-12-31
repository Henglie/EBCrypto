import importlib.util
import http.client
import json
import os
from pathlib import Path
import socket
import sys
import threading
import urllib.request
from unittest.mock import patch
from types import SimpleNamespace

root = Path(__file__).resolve().parents[2]
runtime_dir = root / "runtime"
spec = importlib.util.spec_from_file_location("runtime_services", runtime_dir / "runtime_services.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
service = module.McpService(str(root))
os.environ["EBCRYPTO_MCP_ENABLED"] = "true"
os.environ["EBCRYPTO_MCP_HOST"] = "127.0.0.1"
os.environ["EBCRYPTO_MCP_PORT"] = "0"
os.environ["EBCRYPTO_MCP_TOKEN"] = ""
checks = 0
try:
    for unused in range(2):
        state = service.start()
        assert state["state"] == "ready", state
        checks += 1
        url = state["url"]
        body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {
            "name": "ebctf_run_op", "arguments": {"opId": "base64", "direction": "decode", "input": "SGVsbG8="}}}).encode()
        req = urllib.request.Request(url, body, {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"})
        with urllib.request.urlopen(req, timeout=5) as response:
            assert "Hello" in response.read().decode()
        checks += 1
        port = int(url.split(":")[-1].split("/")[0])
        service.stop()
        sock = socket.socket()
        try:
            assert sock.connect_ex(("127.0.0.1", port)) != 0
        finally:
            sock.close()
        checks += 1
    assert service.start(False)["state"] == "disabled"
    assert service.process is None
    checks += 1
finally:
    service.stop()

# Exercise the real static listener; replace only the system browser handoff
# and hold MCP in initialization until the browser can already fetch the page.
sys.path.insert(0, str(runtime_dir))
sys.path.insert(0, str(root))
from GenericStart import Service, Handler, _QuietHTTPD

launcher = Service(0, False, False, False)
browser_ready = threading.Event()
handoff = []


def open_browser(url):
    conn = http.client.HTTPConnection('127.0.0.1', launcher.port, timeout=2)
    try:
        conn.request('GET', '/')
        response = conn.getresponse()
        handoff.append((url, response.status, response.read()))
    finally:
        conn.close()
        browser_ready.set()
    return True


def pending_mcp(enabled):
    assert enabled
    assert browser_ready.wait(3), 'Browser was not handed off while MCP initialization was pending'
    assert handoff == [('http://localhost:%d/' % launcher.port, 200, (root / 'index.html').read_bytes())]
    return {'state': 'disabled'}


try:
    with patch('webbrowser.open', side_effect=open_browser) as browser, patch.object(launcher.mcp, 'start', side_effect=pending_mcp):
        assert launcher.start(open_on_start=True)
        browser.assert_called_once()
        checks += 1
    with patch('webbrowser.open') as browser, patch.object(launcher.mcp, 'start', return_value={'state': 'disabled'}):
        assert launcher.start()  # Panel restart must not open a duplicate tab.
        launcher.no_open = True
        assert launcher.start(open_on_start=True)
        browser.assert_not_called()
        checks += 1
finally:
    launcher.stop_all()
# An optional bridge must not delay the browser. Its test listener is ephemeral.
launcher = Service(0, True, False, False, no_mcp=True)
browser_ready.clear()
handoff.clear()
def pending_bridge(origins):
    assert browser_ready.wait(3), 'Browser handoff waited for the optional bridge'
    assert handoff == [('http://localhost:%d/' % launcher.port, 200, (root / 'index.html').read_bytes())]
    return _QuietHTTPD(('127.0.0.1', 0), Handler)
try:
    with patch.dict(sys.modules, {'bridge': SimpleNamespace(create_extension_server=pending_bridge)}), patch('webbrowser.open', side_effect=open_browser):
        assert launcher.start(open_on_start=True)
        assert launcher.bridge_ok
        checks += 1
finally:
    launcher.stop_all()

handler = object.__new__(Handler)
with patch('mimetypes.guess_type', side_effect=AssertionError('MIME registry lookup on first-page asset')):
    for path, expected in [('index.html', 'text/html; charset=utf-8'), ('logo.png', 'image/png'), ('favicon.ico', 'image/vnd.microsoft.icon')]:
        assert handler.guess_type(path) == expected
        checks += 1
print(json.dumps({"result": "PASS", "checks": checks, "pythonMcpLifecycle": True, "actualOp": True,
                  "browserWhileMcpPending": True, "browserWhileBridgePending": True, "firstPageMimeNoRegistry": True}))
