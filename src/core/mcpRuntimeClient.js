/*
 * mcpRuntimeClient.js — Pure client & config contract for local HTTP MCP runtime management.
 *
 * Strict boundaries:
 * - Zero UI / DOM dependencies (safe for Normal UI, Minimal UI, and headless tests).
 * - Zero outbound network calls: only probes same-origin `/api/runtime/mcp` when the page
 *   itself is served over local loopback HTTP (`127.0.0.1` / `localhost` / `[::1]`).
 * - Static deployments (HTTPS or plain static HTTP servers without the launcher API)
 *   resolve honestly to `{ writable: false, mode: "static" }` so UI never misrepresents
 *   copied JSON as live applied config.
 * - Never persists bearer tokens to localStorage or sessionStorage.
 */
import { systemBytes } from "./randSource.js";

/** The embedded Windows host uses native IPC, independently of any HTTP bridge. */
export function isDesktopRuntime(loc = globalThis.location, host = globalThis.__TAURI__) {
  return loc?.origin === "https://tauri.localhost" && typeof host?.core?.invoke === "function";
}

const DESKTOP_RUNTIME_TEXT = [
  {
    mode: "桌面端模式", details: "端口与维护", checking: "正在读取桌面运行状态…", error: "桌面运行管理失败", data: "数据目录",
    restart: "重启服务", stop: "停止服务", bridge_start: "启动本地桥", bridge_stop: "停止本地桥", inspect_port: "查找端口占用", release_port: "释放本程序端口",
    status: "刷新状态", workspace: "返回工作台", cleanup: "环境清理", exit: "退出桌面端", port: "端口", invalid: "端口须为 1–65535 的整数。",
    running: "运行中", stopped: "已停止", disabled: "已禁用", degraded: "不可用", absent: "未检测到运行文件", empty: "未发现 TCP 监听者",
    outside: "占用者是其他程序，未终止该进程。",
    manageInEnvironment: "服务管理已集成在「环境」面板。",
  },
  {
    mode: "Desktop mode", details: "Ports and maintenance", checking: "Reading desktop runtime status…", error: "Desktop management failed", data: "Data folder",
    restart: "Restart services", stop: "Stop services", bridge_start: "Start local bridge", bridge_stop: "Stop local bridge", inspect_port: "Find port listeners", release_port: "Release app-owned port",
    status: "Refresh status", workspace: "Back to workspace", cleanup: "Environment cleanup", exit: "Quit desktop app", port: "Port", invalid: "Enter an integer port from 1 to 65535.",
    running: "Running", stopped: "Stopped", disabled: "Disabled", degraded: "Unavailable", absent: "Runtime files not found", empty: "No TCP listeners found",
    outside: "Another program owns this port; it was not stopped.",
    manageInEnvironment: "Manage desktop services in Environment.",
  },
];
export const desktopRuntimeText = (zh) => DESKTOP_RUNTIME_TEXT[zh ? 0 : 1];

export async function desktopRuntimeAction(action, port = null) {
  if (!isDesktopRuntime()) throw new Error("DESKTOP_RUNTIME_UNAVAILABLE");
  const call = globalThis.__TAURI__.core.invoke;
  if (action === "workspace") return call("desktop_enter_tools");
  if (action === "cleanup") return call("desktop_show_cleanup");
  if (action === "exit") return call("desktop_window_action", { action: "close" });
  return call("desktop_runtime_action", { action, port });
}

export function describeDesktopRuntime(snapshot, labels) {
  const mcp = snapshot?.mcp || {};
  const bridge = snapshot?.bridge || {};
  const mcpState = mcp.state === "stopped" && !snapshot?.mcpSidecarAvailable ? labels.absent : labels[mcp.state] || labels.stopped;
  const bridgeState = bridge.running ? labels.running : !bridge.sidecarAvailable ? labels.absent : bridge.error ? labels.degraded : labels.stopped;
  const extra = (reason) => reason && !["OK", "NOT_STARTED", "STOPPED"].includes(reason) ? ` (${reason})` : "";
  const owners = Array.isArray(snapshot?.owners) ? snapshot.owners : null;
  return {
    bridgeRunning: bridge.running === true,
    bridgePort: bridge.port ?? null,
    dataRoot: snapshot?.dataRoot || "",
    hostVersion: `WebView2 ${snapshot?.webview2 || "—"} · Tauri ${snapshot?.tauri || "—"}`,
    lines: [
      `HTTP MCP: ${mcpState}${mcp.url ? ` · ${mcp.url}` : ""}${extra(mcp.reasonCode)}`,
      `Bridge${bridge.port ? ` 127.0.0.1:${bridge.port}` : ""}: ${bridgeState}${extra(bridge.error)}`,
      ...(owners === null ? [] : [owners.length ? owners.map(owner => `${owner.process || "—"} (PID ${owner.pid})`).join(" · ") : labels.empty]),
      ...(snapshot?.notice === "PORT_OWNED_EXTERNALLY" ? [labels.outside] : []),
    ],
  };
}

export const MCP_HTTP_DEFAULTS = Object.freeze({
  enabled: true,
  host: "127.0.0.1",
  port: 8182,
  workspace: ".",
  timeoutMs: 30000,
});

export const MCP_LAN_TOKEN_MIN = 16;

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const VISIBLE_ASCII_RE = /^[\x21-\x7e]*$/;

/** RFC1918 / link-local / CGNAT IPv4 literals only; public hosts stay refused. */
export function isPrivateIPv4(value) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(value || "").trim());
  if (!m) return false;
  const parts = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  if (parts.some((n) => n < 0 || n > 255)) return false;
  const [a, b] = parts;
  return (
    a === 10
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 169 && b === 254)
    || (a === 100 && b >= 64 && b <= 127)
  );
}

export function isLoopbackHost(host) {
  const h = String(host || "").trim().toLowerCase();
  return h === "127.0.0.1" || h === "::1" || h === "localhost";
}

export function isLoopbackPageOrigin(loc = typeof location !== "undefined" ? location : null) {
  if (!loc || loc.protocol !== "http:") return false;
  return LOOPBACK_HOSTS.has(String(loc.hostname || "").toLowerCase());
}

const RUNTIME_COOKIE_NAME = "ebctf_runtime_api";

/**
 * True when the current local loopback page carries the launcher's port-matched
 * non-sensitive session marker cookie, avoiding spurious 404 probes on plain static hosts.
 */
export function hasLauncherRuntimeSignal(
  loc = typeof location !== "undefined" ? location : null,
  doc = typeof document !== "undefined" ? document : null,
) {
  if (!isLoopbackPageOrigin(loc) || !doc || typeof doc.cookie !== "string") return false;
  const expectedPort = String(loc.port || "80");
  for (const part of doc.cookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === RUNTIME_COOKIE_NAME && v === expectedPort) return true;
  }
  return false;
}

function clearStaleRuntimeSignal(doc = typeof document !== "undefined" ? document : null) {
  try {
    if (doc && typeof doc.cookie === "string") {
      doc.cookie = `${RUNTIME_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Strict`;
    }
  } catch { /* ignore */ }
}

/** Generate a 192-bit base64url bearer token strictly from OS entropy (`systemBytes`). */
export function generateMcpToken() {
  const bytes = systemBytes(24);
  let raw = "";
  for (const b of bytes) raw += String.fromCharCode(b);
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Validate HTTP MCP form values with exact parity to `mcp/http-server.mjs` and `runtime_services.py`.
 * Returns `{ ok: true, value }` or `{ ok: false, error }`.
 */
export function validateMcpHttpForm(input = {}) {
  const enabled = Boolean(input.enabled);
  let host = String(input.host || MCP_HTTP_DEFAULTS.host).trim();
  if (host === "localhost") host = "127.0.0.1";
  if (!isLoopbackHost(host) && host !== "lan" && !isPrivateIPv4(host)) {
    return { ok: false, error: "host must be 127.0.0.1, ::1, lan, or a private LAN IPv4 address" };
  }
  const rawPort = input.port === "" || input.port === undefined || input.port === null
    ? MCP_HTTP_DEFAULTS.port
    : Number(input.port);
  if (!Number.isSafeInteger(rawPort) || rawPort < 0 || rawPort > 65535) {
    return { ok: false, error: "port must be an integer in 0..65535" };
  }
  const rawTimeout = input.timeoutMs === "" || input.timeoutMs === undefined || input.timeoutMs === null
    ? MCP_HTTP_DEFAULTS.timeoutMs
    : Number(input.timeoutMs);
  if (!Number.isSafeInteger(rawTimeout) || rawTimeout < 1 || rawTimeout > 120000) {
    return { ok: false, error: "timeoutMs must be an integer in 1..120000" };
  }
  const tokenAction = input.tokenAction || "set";
  if (!["keep", "set", "clear"].includes(tokenAction)) {
    return { ok: false, error: "invalid tokenAction" };
  }
  const token = tokenAction === "set" ? String(input.token || "") : "";
  if (tokenAction === "set") {
    if (token.length > 4096 || !VISIBLE_ASCII_RE.test(token)) {
      return { ok: false, error: "token must be empty or visible ASCII (up to 4096 bytes)" };
    }
  }
  const serverMode = !isLoopbackHost(host);
  if (serverMode && tokenAction === "set" && token.length > 0 && token.length < MCP_LAN_TOKEN_MIN) {
    return { ok: false, error: `LAN mode token must be at least ${MCP_LAN_TOKEN_MIN} visible ASCII characters` };
  }
  const workspace = typeof input.workspace === "string" && input.workspace.trim()
    ? input.workspace.trim()
    : MCP_HTTP_DEFAULTS.workspace;
  return {
    ok: true,
    value: {
      enabled,
      host,
      port: rawPort,
      timeoutMs: rawTimeout,
      workspace,
      tokenAction,
      ...(tokenAction === "set" ? { token } : {}),
    },
  };
}

/** Build the canonical `ebcrypto.config.json` fragment for copy/preview. */
export function buildMcpConfigJson({
  enabled = MCP_HTTP_DEFAULTS.enabled,
  host = MCP_HTTP_DEFAULTS.host,
  port = MCP_HTTP_DEFAULTS.port,
  token = "",
  workspace = MCP_HTTP_DEFAULTS.workspace,
  timeoutMs = MCP_HTTP_DEFAULTS.timeoutMs,
  tokenKeptPlaceholder = false,
} = {}) {
  const numPort = Number.isSafeInteger(Number(port)) ? Number(port) : MCP_HTTP_DEFAULTS.port;
  const numTimeout = Number.isSafeInteger(Number(timeoutMs)) ? Number(timeoutMs) : MCP_HTTP_DEFAULTS.timeoutMs;
  const displayToken = tokenKeptPlaceholder && !token ? "<KEEP_EXISTING_SAVED_TOKEN>" : String(token || "");
  return JSON.stringify({
    services: {
      mcp: {
        enabled: Boolean(enabled),
        host: String(host || MCP_HTTP_DEFAULTS.host),
        port: numPort,
        token: displayToken,
        workspace: String(workspace || MCP_HTTP_DEFAULTS.workspace),
        timeoutMs: numTimeout,
      },
    },
  }, null, 2);
}

/** Build a client connection JSON example for Streamable HTTP MCP clients (Claude Code / Cursor / Cline / Trae). */
export function buildMcpClientSnippet({
  url = "",
  host = MCP_HTTP_DEFAULTS.host,
  port = MCP_HTTP_DEFAULTS.port,
  token = "",
  tokenRequired = false,
} = {}) {
  const resolvedHost = host === "lan" ? "<LAN_IP>" : (host === "::1" ? "[::1]" : (host || "127.0.0.1"));
  const resolvedPort = Number.isSafeInteger(Number(port)) && Number(port) > 0 ? Number(port) : MCP_HTTP_DEFAULTS.port;
  const endpoint = url || `http://${resolvedHost}:${resolvedPort}/mcp`;
  const entry = {
    type: "http",
    url: endpoint,
  };
  if (token) {
    entry.headers = { Authorization: `Bearer ${token}` };
  } else if (tokenRequired || host === "lan") {
    entry.headers = { Authorization: "Bearer <YOUR_MCP_TOKEN>" };
  }
  return JSON.stringify({ mcpServers: { "ebctf-codebox-http": entry } }, null, 2);
}

/** Build a one-line Claude Code CLI command for Streamable HTTP MCP registration. */
export function buildClaudeCodeHttpCommand({
  url = "",
  host = MCP_HTTP_DEFAULTS.host,
  port = MCP_HTTP_DEFAULTS.port,
  token = "",
  tokenRequired = false,
} = {}) {
  const resolvedHost = host === "lan" ? "<LAN_IP>" : (host === "::1" ? "[::1]" : (host || "127.0.0.1"));
  const resolvedPort = Number.isSafeInteger(Number(port)) && Number(port) > 0 ? Number(port) : MCP_HTTP_DEFAULTS.port;
  const endpoint = url || `http://${resolvedHost}:${resolvedPort}/mcp`;
  const auth = token
    ? ` --header "Authorization: Bearer ${token}"`
    : (tokenRequired || host === "lan" ? ' --header "Authorization: Bearer <YOUR_MCP_TOKEN>"' : "");
  return `claude mcp add --transport http ebctf-codebox-http ${endpoint}${auth}`;
}

/** Resolve absolute mcp/server.mjs path from launcher metadata or user-supplied install directory. */
export function resolveMcpStdioServerPath({ installDir = "", serverPath = "" } = {}) {
  const explicit = String(serverPath || "").trim();
  if (explicit) return explicit;
  const dir = String(installDir || "").trim();
  if (!dir) return "<PROJECT_DIR>/mcp/server.mjs";
  const useBackslash = dir.includes("\\") || /^[A-Za-z]:/.test(dir);
  const sep = useBackslash ? "\\" : "/";
  const trimmed = dir.replace(/[\\/]+$/, "");
  if (/[\\/]mcp[\\/]server\.mjs$/i.test(trimmed)) return trimmed;
  if (/[\\/]mcp$/i.test(trimmed)) return `${trimmed}${sep}server.mjs`;
  return `${trimmed}${sep}mcp${sep}server.mjs`;
}

/** True when stdio server path is a concrete path rather than a placeholder. */
export function hasResolvedStdioPath({ installDir = "", serverPath = "" } = {}) {
  return Boolean(String(serverPath || "").trim() || String(installDir || "").trim());
}

/** Build canonical stdio MCP configuration object for Claude Code / Cursor / Cline / Claude Desktop. */
export function buildMcpStdioConfig({ installDir = "", serverPath = "", nodeCommand = "node" } = {}) {
  const cmd = String(nodeCommand || "").trim() || "node";
  return {
    mcpServers: {
      "ebctf-codebox": {
        command: cmd,
        args: [resolveMcpStdioServerPath({ installDir, serverPath })],
      },
    },
  };
}

export function staticRuntimeSnapshot() {
  return {
    ok: true,
    writable: false,
    mode: "static",
    launcher: "",
    state: "static",
    url: "",
    tokenRequired: false,
    tokenAuto: false,
    error: "",
    nodeAvailable: null,
    cliNoMcp: false,
    projectRoot: "",
    mcpServerPath: "",
    nodePath: "",
    config: {
      enabled: MCP_HTTP_DEFAULTS.enabled,
      host: MCP_HTTP_DEFAULTS.host,
      port: MCP_HTTP_DEFAULTS.port,
      workspace: MCP_HTTP_DEFAULTS.workspace,
      timeoutMs: MCP_HTTP_DEFAULTS.timeoutMs,
      tokenConfigured: false,
      tokenLength: 0,
    },
    configFile: "ebcrypto.config.json",
    configExists: false,
    configError: "",
    envOverrides: [],
  };
}

function normalizeServerSnapshot(raw) {
  if (!raw || typeof raw !== "object" || raw.writable !== true) return staticRuntimeSnapshot();
  const cfg = raw.config && typeof raw.config === "object" ? raw.config : {};
  return {
    ok: raw.ok !== false,
    writable: true,
    mode: "launcher",
    launcher: String(raw.launcher || "launcher"),
    state: String(raw.state || "stopped"),
    url: String(raw.url || ""),
    tokenRequired: Boolean(raw.tokenRequired),
    tokenAuto: Boolean(raw.tokenAuto),
    error: String(raw.error || ""),
    nodeAvailable: typeof raw.nodeAvailable === "boolean" ? raw.nodeAvailable : null,
    cliNoMcp: Boolean(raw.cliNoMcp),
    projectRoot: typeof raw.projectRoot === "string" ? raw.projectRoot : "",
    mcpServerPath: typeof raw.mcpServerPath === "string" ? raw.mcpServerPath : "",
    nodePath: typeof raw.nodePath === "string" ? raw.nodePath : "",
    saved: Boolean(raw.saved),
    applied: raw.applied !== false,
    restarted: Boolean(raw.restarted),
    config: {
      enabled: cfg.enabled !== false,
      host: String(cfg.host || MCP_HTTP_DEFAULTS.host),
      port: Number.isSafeInteger(Number(cfg.port)) ? Number(cfg.port) : MCP_HTTP_DEFAULTS.port,
      workspace: String(cfg.workspace || MCP_HTTP_DEFAULTS.workspace),
      timeoutMs: Number.isSafeInteger(Number(cfg.timeoutMs)) ? Number(cfg.timeoutMs) : MCP_HTTP_DEFAULTS.timeoutMs,
      tokenConfigured: Boolean(cfg.tokenConfigured),
      tokenLength: Number.isSafeInteger(Number(cfg.tokenLength)) ? Number(cfg.tokenLength) : 0,
    },
    configFile: String(raw.configFile || "ebcrypto.config.json"),
    configExists: Boolean(raw.configExists),
    configError: String(raw.configError || ""),
    envOverrides: Array.isArray(raw.envOverrides) ? raw.envOverrides.map(String) : [],
  };
}

/**
 * Probe same-origin `/api/runtime/mcp` on local loopback HTTP only.
 * Auto-probing requires the launcher's port-matched session cookie so plain static
 * servers suffer zero 404 console errors; pass `explicit: true` for manual re-probe.
 */
export async function fetchMcpRuntimeStatus({
  fetchImpl = typeof fetch === "function" ? fetch : null,
  loc = typeof location !== "undefined" ? location : null,
  doc = typeof document !== "undefined" ? document : null,
  explicit = false,
  timeoutMs = 2500,
} = {}) {
  if (isDesktopRuntime(loc)) {
    const mcp = await desktopRuntimeAction("status").then(snap => snap.mcp).catch(() => null);
    return { ...staticRuntimeSnapshot(), mode: "desktop", state: mcp?.running ? "ready" : mcp?.state === "degraded" ? "unavailable" : mcp?.state || "stopped",
      url: mcp?.url || "", tokenRequired: !!mcp?.tokenRequired, tokenAuto: !!mcp?.tokenAuto };
  }
  if (!fetchImpl || !isLoopbackPageOrigin(loc)) {
    return staticRuntimeSnapshot();
  }
  const usingDefaultFetch = typeof fetch === "function" && fetchImpl === fetch;
  if (!explicit && usingDefaultFetch && doc && !hasLauncherRuntimeSignal(loc, doc)) {
    return staticRuntimeSnapshot();
  }
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl("/api/runtime/mcp", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res.ok) {
      if (hasLauncherRuntimeSignal(loc, doc)) clearStaleRuntimeSignal(doc);
      return staticRuntimeSnapshot();
    }
    const ctype = String(res.headers?.get?.("content-type") || "").toLowerCase();
    if (!ctype.includes("application/json")) return staticRuntimeSnapshot();
    const data = await res.json();
    return normalizeServerSnapshot(data);
  } catch {
    return staticRuntimeSnapshot();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Save `services.mcp` via local launcher API and immediately restart/reconcile runtime state.
 */
export async function saveMcpRuntimeConfig(payload, {
  fetchImpl = typeof fetch === "function" ? fetch : null,
  loc = typeof location !== "undefined" ? location : null,
} = {}) {
  const checked = validateMcpHttpForm(payload);
  if (!checked.ok) throw new Error(checked.error);
  if (!fetchImpl || !isLoopbackPageOrigin(loc)) {
    throw new Error("Local launcher runtime API is not available in static deployment");
  }
  const res = await fetchImpl("/api/runtime/mcp/config", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json",
      "X-EBCrypto-Local": "1",
    },
    body: JSON.stringify(checked.value),
  });
  let data = null;
  try { data = await res.json(); } catch { /* handled below */ }
  if (!res.ok || !data || data.ok === false) {
    throw new Error((data && data.error) || `HTTP ${res.status}`);
  }
  return normalizeServerSnapshot(data);
}

/**
 * Restart controlled local HTTP MCP service via launcher API.
 */
export async function restartMcpRuntime({
  fetchImpl = typeof fetch === "function" ? fetch : null,
  loc = typeof location !== "undefined" ? location : null,
} = {}) {
  if (!fetchImpl || !isLoopbackPageOrigin(loc)) {
    throw new Error("Local launcher runtime API is not available in static deployment");
  }
  const res = await fetchImpl("/api/runtime/mcp/restart", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "X-EBCrypto-Local": "1",
    },
  });
  let data = null;
  try { data = await res.json(); } catch { /* handled below */ }
  if (!res.ok || !data || data.ok === false) {
    throw new Error((data && data.error) || `HTTP ${res.status}`);
  }
  return normalizeServerSnapshot(data);
}
