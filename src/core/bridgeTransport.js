// The desktop bridge has its own listener and a per-launch credential.
// Browser deployments keep the existing loopback URLs.
export async function fetchLocalBridge(url, options = {}) {
  if (globalThis.location?.origin !== "https://tauri.localhost") return fetch(url, options);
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
