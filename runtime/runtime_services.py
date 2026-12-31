"""Launcher-owned optional services. No network calls or installations on import."""
import ipaddress
import json
import os
import queue
import re
import shutil
import signal
import subprocess
import tempfile
import threading


MCP_HTTP_DEFAULTS = {
    "enabled": True,
    "host": "127.0.0.1",
    "port": 8182,
    "token": "",
    "workspace": ".",
    "timeoutMs": 30000,
}
_TOKEN_MIN_LAN = 16
_VISIBLE_ASCII_RE = re.compile(r"^[\x21-\x7e]*$")
_LOOPBACK_HOSTS = frozenset({"127.0.0.1", "::1"})


def is_private_ipv4(value):
    """RFC1918 / link-local / CGNAT IPv4 literals only; public hosts stay refused."""
    try:
        ip = ipaddress.IPv4Address(str(value))
    except ValueError:
        return False
    a, b, _, _ = ip.packed
    return (
        a == 10
        or (a == 172 and 16 <= b <= 31)
        or (a == 192 and b == 168)
        or (a == 169 and b == 254)
        or (a == 100 and 64 <= b <= 127)
    )


def _normalize_host(raw):
    if not isinstance(raw, str) or not raw.strip():
        raise ValueError("host must be 127.0.0.1, ::1, localhost, lan, or a private LAN IPv4 address")
    host = raw.strip()
    if host == "localhost":
        host = "127.0.0.1"
    if host in _LOOPBACK_HOSTS or host == "lan" or is_private_ipv4(host):
        return host
    raise ValueError("host must be 127.0.0.1, ::1, lan, or a private LAN IPv4 address (0.0.0.0 and public addresses are refused)")


def _parse_int_field(value, name, minimum, maximum):
    if isinstance(value, bool):
        raise ValueError("%s must be an integer in %d..%d" % (name, minimum, maximum))
    if isinstance(value, str) and value.isdigit():
        value = int(value)
    if not isinstance(value, int) or value < minimum or value > maximum:
        raise ValueError("%s must be an integer in %d..%d" % (name, minimum, maximum))
    return value


def validate_mcp_config(payload, existing_token="", existing_workspace="."):
    """Validate and normalize services.mcp payload with exact parity to mcp/http-server.mjs."""
    if not isinstance(payload, dict):
        raise ValueError("config payload must be a JSON object")
    enabled = payload.get("enabled", True)
    if not isinstance(enabled, bool):
        raise ValueError("enabled must be a boolean")
    host = _normalize_host(payload.get("host", MCP_HTTP_DEFAULTS["host"]))
    port = _parse_int_field(payload.get("port", MCP_HTTP_DEFAULTS["port"]), "port", 0, 65535)
    timeout_ms = _parse_int_field(payload.get("timeoutMs", MCP_HTTP_DEFAULTS["timeoutMs"]), "timeoutMs", 1, 120000)

    token_action = payload.get("tokenAction")
    if token_action is None:
        token_action = "set" if "token" in payload else "keep"
    if token_action not in ("keep", "set", "clear"):
        raise ValueError("tokenAction must be keep, set, or clear")
    if token_action == "clear":
        token = ""
    elif token_action == "keep":
        token = existing_token if isinstance(existing_token, str) else ""
    else:
        raw_token = payload.get("token", "")
        if not isinstance(raw_token, str) or len(raw_token) > 4096 or not _VISIBLE_ASCII_RE.match(raw_token):
            raise ValueError("token must be empty or visible ASCII (up to 4096 bytes)")
        token = raw_token

    server_mode = host not in _LOOPBACK_HOSTS
    if server_mode and token and len(token) < _TOKEN_MIN_LAN:
        raise ValueError("LAN mode token must be at least %d visible ASCII characters" % _TOKEN_MIN_LAN)

    workspace = existing_workspace if isinstance(existing_workspace, str) and existing_workspace else "."
    if "workspace" in payload and payload["workspace"] is not None:
        ws = payload["workspace"]
        if not isinstance(ws, str) or not ws.strip() or "\x00" in ws:
            raise ValueError("workspace must be a non-empty directory path")
        workspace = ws.strip()

    return {
        "enabled": enabled,
        "host": host,
        "port": port,
        "token": token,
        "workspace": workspace,
        "timeoutMs": timeout_ms,
    }


class McpService:
    def __init__(self, root):
        self.root = os.path.realpath(root)
        self.process = None
        self.reader = None
        self._lock = threading.RLock()
        self._spawn_lock = threading.Lock()
        self._gen = 0
        self._cancel = None
        self._wake = None
        self.state = {"state": "stopped", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}

    def _config_file(self):
        file = os.environ.get("EBCRYPTO_CONFIG", "ebcrypto.config.json")
        if not os.path.isabs(file):
            file = os.path.join(self.root, file)
        return os.path.abspath(file)

    def _env_overrides(self):
        names = (
            "EBCRYPTO_MCP_ENABLED", "EBCRYPTO_MCP_HOST", "EBCRYPTO_MCP_PORT",
            "EBCRYPTO_MCP_TOKEN", "EBCRYPTO_MCP_WORKSPACE", "EBCRYPTO_MCP_TIMEOUT_MS",
            "EBCRYPTO_MCP_MAX_REQUEST_BYTES", "EBCRYPTO_MCP_MAX_PENDING",
        )
        return [name for name in names if os.environ.get(name) is not None]

    def _read_config_raw(self):
        path = self._config_file()
        exists = os.path.exists(path)
        config_error = ""
        file_mcp = {}
        doc = {}
        if exists:
            try:
                if os.path.getsize(path) > 65536:
                    config_error = "Configuration file exceeds 64 KiB limit"
                else:
                    with open(path, encoding="utf-8") as stream:
                        parsed = json.load(stream)
                    if not isinstance(parsed, dict):
                        config_error = "Configuration root must be a JSON object"
                    else:
                        doc = parsed
                        services = parsed.get("services")
                        if services is not None:
                            if not isinstance(services, dict):
                                config_error = "services must be a JSON object"
                            else:
                                raw_mcp = services.get("mcp")
                                if raw_mcp is not None:
                                    if not isinstance(raw_mcp, dict):
                                        config_error = "services.mcp must be a JSON object"
                                    else:
                                        file_mcp = dict(raw_mcp)
            except (OSError, ValueError) as exc:
                config_error = str(exc)

        merged = dict(MCP_HTTP_DEFAULTS)
        for key in ("enabled", "host", "port", "token", "workspace", "timeoutMs"):
            if key in file_mcp:
                merged[key] = file_mcp[key]

        # Reflect env overrides in effective view (matching mcp/http-server.mjs precedence)
        env_map = {
            "EBCRYPTO_MCP_ENABLED": "enabled",
            "EBCRYPTO_MCP_HOST": "host",
            "EBCRYPTO_MCP_PORT": "port",
            "EBCRYPTO_MCP_TOKEN": "token",
            "EBCRYPTO_MCP_WORKSPACE": "workspace",
            "EBCRYPTO_MCP_TIMEOUT_MS": "timeoutMs",
        }
        for env_key, cfg_key in env_map.items():
            val = os.environ.get(env_key)
            if val is None:
                continue
            if cfg_key == "enabled":
                if val in ("true", "1"):
                    merged[cfg_key] = True
                elif val in ("false", "0"):
                    merged[cfg_key] = False
            elif cfg_key in ("port", "timeoutMs"):
                if val.isdigit():
                    merged[cfg_key] = int(val)
            else:
                merged[cfg_key] = val

        return path, exists, doc, merged, config_error

    def _public_config(self, cfg):
        token = cfg.get("token") if isinstance(cfg.get("token"), str) else ""
        host = cfg.get("host", MCP_HTTP_DEFAULTS["host"])
        if host == "localhost":
            host = "127.0.0.1"
        return {
            "enabled": bool(cfg.get("enabled", True)),
            "host": str(host),
            "port": cfg.get("port", MCP_HTTP_DEFAULTS["port"]),
            "workspace": str(cfg.get("workspace", ".")),
            "timeoutMs": cfg.get("timeoutMs", MCP_HTTP_DEFAULTS["timeoutMs"]),
            "tokenConfigured": bool(token),
            "tokenLength": len(token),
        }

    def write_config(self, payload):
        with self._lock:
            path, exists, doc, merged, _ = self._read_config_raw()
            if os.path.islink(path):
                raise ValueError("Refusing to write configuration through a symbolic link")
            existing_token = ""
            if isinstance(doc.get("services"), dict) and isinstance(doc["services"].get("mcp"), dict):
                raw_t = doc["services"]["mcp"].get("token")
                if isinstance(raw_t, str):
                    existing_token = raw_t
            normalized = validate_mcp_config(
                payload,
                existing_token=existing_token,
                existing_workspace=merged.get("workspace", "."),
            )
            out_doc = dict(doc) if isinstance(doc, dict) else {}
            services = dict(out_doc.get("services")) if isinstance(out_doc.get("services"), dict) else {}
            existing_mcp = dict(services.get("mcp")) if isinstance(services.get("mcp"), dict) else {}
            existing_mcp.update(normalized)
            services["mcp"] = existing_mcp
            out_doc["services"] = services

            parent = os.path.dirname(path) or self.root
            os.makedirs(parent, exist_ok=True)
            fd, tmp_path = tempfile.mkstemp(prefix=".ebcrypto-cfg-", suffix=".tmp", dir=parent)
            try:
                with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
                    json.dump(out_doc, stream, ensure_ascii=False, indent=2)
                    stream.write("\n")
                os.replace(tmp_path, path)
            except Exception:
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass
                raise
            return self._public_config(normalized)

    def status(self, cli_no_mcp=False):
        with self._lock:
            path, exists, _, merged, config_error = self._read_config_raw()
            cur = dict(self.state)
            proc = self.process
            if cur.get("state") == "ready" and (proc is None or proc.poll() is not None):
                code = proc.returncode if proc is not None else None
                cur = {
                    "state": "unavailable",
                    "url": "",
                    "tokenRequired": False,
                    "tokenAuto": False,
                    "error": "MCP process exited unexpectedly (code %s)" % code if code is not None else "MCP process is no longer running",
                }
                self.state = dict(cur)
            node = shutil.which("node")
            script = os.path.join(self.root, "mcp", "launcher-service.mjs")
            rel_cfg = os.path.basename(path)
            try:
                rel = os.path.relpath(path, self.root)
                if not rel.startswith(".."):
                    rel_cfg = rel.replace("\\", "/")
            except ValueError:
                pass
            return {
                "ok": True,
                "writable": True,
                "launcher": "GenericStart.py",
                "state": cur.get("state", "stopped"),
                "url": cur.get("url", ""),
                "tokenRequired": bool(cur.get("tokenRequired", False)),
                "tokenAuto": bool(cur.get("tokenAuto", False)),
                "error": cur.get("error", ""),
                "nodeAvailable": bool(node and os.path.isfile(script)),
                "cliNoMcp": bool(cli_no_mcp),
                "projectRoot": self.root,
                "mcpServerPath": os.path.join(self.root, "mcp", "server.mjs"),
                "nodePath": node or "node",
                "config": self._public_config(merged),
                "configFile": rel_cfg,
                "configExists": bool(exists),
                "configError": config_error,
                "envOverrides": self._env_overrides(),
            }

    def _disabled(self):
        override = os.environ.get("EBCRYPTO_MCP_ENABLED")
        if override is not None:
            return override in ("0", "false")
        file = self._config_file()
        try:
            if os.path.getsize(file) > 65536:
                return False  # The Node validator reports the invalid configuration.
            with open(file, encoding="utf-8") as stream:
                data = json.load(stream)
            return data.get("services", {}).get("mcp", {}).get("enabled") is False
        except (OSError, ValueError, TypeError, AttributeError):
            return False

    @staticmethod
    def _terminate_process(process, wait_timeout=2.0):
        if process is None:
            return
        try:
            if process.stdin:
                try:
                    process.stdin.close()
                except OSError:
                    pass
            process.wait(timeout=wait_timeout)
        except (OSError, subprocess.TimeoutExpired):
            try:
                if os.name == "nt":
                    process.kill()
                else:
                    os.killpg(process.pid, signal.SIGKILL)
                process.wait(timeout=2)
            except (OSError, subprocess.TimeoutExpired):
                pass
        finally:
            if process.stdout:
                try:
                    process.stdout.close()
                except OSError:
                    pass

    def mark_starting(self, enabled=True):
        with self._lock:
            if not enabled or self._disabled():
                self.state = {"state": "disabled", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}
                return dict(self.state)
            node = shutil.which("node")
            script = os.path.join(self.root, "mcp", "launcher-service.mjs")
            if not node or not os.path.isfile(script):
                self.state = {"state": "unavailable", "url": "", "tokenRequired": False, "tokenAuto": False,
                              "error": "Node.js or MCP runtime files unavailable"}
                return dict(self.state)
            self.state = {"state": "starting", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}
            return dict(self.state)

    def start(self, enabled=True):
        with self._lock:
            self._gen += 1
            my_gen = self._gen
            prev_cancel, self._cancel = self._cancel, None
            prev_wake, self._wake = self._wake, None
            if prev_cancel is not None:
                prev_cancel.set()
            if prev_wake is not None:
                prev_wake.set()
            old_proc, self.process = self.process, None
            old_reader, self.reader = self.reader, None

            if not enabled or self._disabled():
                early = {"state": "disabled", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}
                self.state = dict(early)
                cancel = None
                wake = None
                node = None
                script = None
            else:
                node = shutil.which("node")
                script = os.path.join(self.root, "mcp", "launcher-service.mjs")
                if not node or not os.path.isfile(script):
                    early = {"state": "unavailable", "url": "", "tokenRequired": False, "tokenAuto": False,
                             "error": "Node.js or MCP runtime files unavailable"}
                    self.state = dict(early)
                    cancel = None
                    wake = None
                else:
                    early = None
                    cancel = threading.Event()
                    wake = threading.Event()
                    self._cancel = cancel
                    self._wake = wake
                    self.state = {"state": "starting", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}

        with self._spawn_lock:
            with self._lock:
                extra_proc = None
                if self.process is not None and self._gen == my_gen:
                    extra_proc, self.process = self.process, None
                superseded = self._gen != my_gen
            if old_proc is not None:
                self._terminate_process(old_proc, wait_timeout=0.5 if prev_cancel is not None else 2.0)
            if extra_proc is not None and extra_proc is not old_proc:
                self._terminate_process(extra_proc, wait_timeout=0.5)
            if old_reader is not None and old_reader is not threading.current_thread():
                old_reader.join(timeout=1)

            if early is not None or superseded or cancel.is_set():
                with self._lock:
                    return dict(self.state)

            env = {key: value for key, value in os.environ.items()
                   if key not in ("NODE_OPTIONS", "NODE_PATH", "PYTHONPATH", "PYTHONHOME")
                   and not key.startswith(("LD_", "DYLD_"))}
            options = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
            result_box = []
            try:
                proc = subprocess.Popen([node, script, "--root", self.root], cwd=self.root,
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env, **options)
            except OSError as error:
                with self._lock:
                    if self._gen == my_gen and not cancel.is_set():
                        self._cancel = None
                        self._wake = None
                        self.state = {"state": "unavailable", "url": "", "tokenRequired": False, "tokenAuto": False,
                                      "error": str(error) or "MCP startup failed"}
                    return dict(self.state)

            with self._lock:
                if self._gen != my_gen or cancel.is_set():
                    aborted = True
                else:
                    aborted = False
                    self.process = proc

            if aborted:
                self._terminate_process(proc, wait_timeout=0.5)
                with self._lock:
                    return dict(self.state)

            def ready_record():
                try:
                    line = proc.stdout.readline(4097)
                    if not line or len(line) > 4096:
                        raise ValueError("Invalid MCP ready record")
                    result_box.append(json.loads(line.decode("utf-8")))
                except (OSError, ValueError) as error:
                    result_box.append({"ok": False, "error": str(error)})
                finally:
                    wake.set()
                # Continue draining child stdout so the OS pipe buffer never fills and deadlocks the MCP subprocess.
                try:
                    while proc.stdout and proc.stdout.read(4096):
                        pass
                except OSError:
                    pass

            reader = threading.Thread(target=ready_record, name="mcp-ready", daemon=True)
            with self._lock:
                if self._gen == my_gen and not cancel.is_set():
                    self.reader = reader
            reader.start()

        wake.wait(timeout=8)

        to_kill = None
        reader_to_join = None
        with self._lock:
            if self._gen != my_gen or cancel.is_set():
                return dict(self.state)
            self._cancel = None
            self._wake = None
            try:
                if not result_box:
                    raise queue.Empty()
                ready = result_box[0]
                if not ready.get("ok"):
                    raise ValueError(ready.get("error", "MCP startup failed"))
                if not ready.get("enabled"):
                    to_kill, self.process = self.process, None
                    reader_to_join, self.reader = self.reader, None
                    self.state = {"state": "disabled", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}
                else:
                    self.state = {"state": "ready", "url": str(ready.get("url", "")),
                                  "tokenRequired": bool(ready.get("tokenRequired")),
                                  "tokenAuto": bool(ready.get("tokenAuto")),
                                  "error": ""}
            except (OSError, ValueError, queue.Empty) as error:
                to_kill, self.process = self.process, None
                reader_to_join, self.reader = self.reader, None
                self.state = {"state": "unavailable", "url": "", "tokenRequired": False, "tokenAuto": False,
                              "error": str(error) or "MCP startup timed out"}
            out = dict(self.state)

        if to_kill is not None:
            self._terminate_process(to_kill, wait_timeout=0.5)
        if reader_to_join is not None and reader_to_join is not threading.current_thread():
            reader_to_join.join(timeout=1)
        return out

    def stop(self):
        with self._lock:
            self._gen += 1
            cancel, self._cancel = self._cancel, None
            wake, self._wake = self._wake, None
            if cancel is not None:
                cancel.set()
            if wake is not None:
                wake.set()
            proc1, self.process = self.process, None
            reader1, self.reader = self.reader, None
            self.state = {"state": "stopped", "url": "", "tokenRequired": False, "tokenAuto": False, "error": ""}
        with self._spawn_lock:
            with self._lock:
                proc2, self.process = self.process, None
                reader2, self.reader = self.reader, None
        wait_t = 0.5 if cancel is not None else 2.0
        if proc1 is not None:
            self._terminate_process(proc1, wait_timeout=wait_t)
        if proc2 is not None and proc2 is not proc1:
            self._terminate_process(proc2, wait_timeout=wait_t)
        for reader in (reader1, reader2):
            if reader is not None and reader is not threading.current_thread():
                reader.join(timeout=1)
