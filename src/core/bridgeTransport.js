// The desktop bridge has its own listener and a per-launch credential.
// Browser deployments served by GenericStart.py fetch a same-origin per-session
// Bearer token from /api/runtime/bridge-token to block cross-port localhost:* CSRF.

let _browserBridgeToken = null;
let _browserTokenPromise = null;

async function getBrowserBridgeToken(forceRefresh = false) {
  if (!forceRefresh && _browserBridgeToken !== null) return _browserBridgeToken;
  if (!forceRefresh && _browserTokenPromise) return _browserTokenPromise;
  const origin = globalThis.location?.origin || "";
  if (!/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(origin)) {
    _browserBridgeToken = "";
    return "";
  }
  _browserTokenPromise = (async () => {
    try {
      const resp = await fetch(`${origin}/api/runtime/bridge-token`, {
        method: "GET",
        headers: { "X-EBCrypto-Local": "1" },
        credentials: "omit",
        cache: "no-store",
      });
      if (!resp.ok) {
        _browserBridgeToken = "";
        return "";
      }
      const data = await resp.json().catch(() => null);
      _browserBridgeToken = data && data.ok && typeof data.token === "string" ? data.token : "";
      return _browserBridgeToken;
    } catch {
      _browserBridgeToken = "";
      return "";
    } finally {
      _browserTokenPromise = null;
    }
  })();
  return _browserTokenPromise;
}

export async function fetchLocalBridge(url, options = {}) {
  if (globalThis.location?.origin === "https://tauri.localhost") {
    const target = new URL(url);
    if (!["http://127.0.0.1:8181", "http://localhost:8181"].includes(target.origin)
        || !/^\/api\/[a-z][a-z-]*(?:\/[a-z][a-z-]*)?$/.test(target.pathname) || target.search || target.hash) {
      throw new Error("INVALID_BRIDGE_REQUEST");
    }
    const invoke = globalThis.__TAURI__?.core?.invoke;
    if (!invoke) throw new Error("DESKTOP_RUNTIME_UNAVAILABLE");
    options.signal?.throwIfAborted();
    const { port, token } = await invoke("desktop_bridge_endpoint");
    options.signal?.throwIfAborted();
    if (!Number.isInteger(port) || port < 1 || port > 65535 || !/^[\w-]{43}$/.test(token)) {
      throw new Error("INVALID_BRIDGE_ENDPOINT");
    }
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(`http://127.0.0.1:${port}${target.pathname}`, {
      ...options, headers, mode: "cors", credentials: "omit", redirect: "error", cache: "no-store",
    });
  }

  let target = null;
  try { target = new URL(url, globalThis.location?.href || "http://127.0.0.1:8180/"); } catch { target = null; }
  const isLocalBridge = target && ["http://127.0.0.1:8181", "http://localhost:8181"].includes(target.origin);
  if (!isLocalBridge || target.pathname === "/api/health") {
    return fetch(url, options);
  }

  const token = await getBrowserBridgeToken(false);
  const headers = new Headers(options.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const resp = await fetch(url, { ...options, headers });
  // If GenericStart restarted with a rotated session token, refresh once and retry.
  if (resp.status === 401 && !options.signal?.aborted) {
    const fresh = await getBrowserBridgeToken(true);
    if (fresh && fresh !== token) {
      const retryHeaders = new Headers(options.headers);
      retryHeaders.set("Authorization", `Bearer ${fresh}`);
      return fetch(url, { ...options, headers: retryHeaders });
    }
  }
  return resp;
}
