/*
 * src/plugin/uiPluginRuntime.js — Browser-side UI Plugin Host singleton & boot coordinator.
 *
 * Bridges src/plugin/uiPluginHost.js + BUILTIN_UI_PLUGINS with index.html / envPanel.js.
 * Zero direct src/core/ imports; zero window.__ebctf* global hooks.
 */
import { createBrowserPlatformAdapter } from '../engine/platformAdapter.js';
import { createUiPluginHost, DEFAULT_UI_PLUGIN_ID, MINIMAL_UI_PLUGIN_ID } from './uiPluginHost.js';
import { BUILTIN_UI_PLUGINS } from './ui/builtins.js';

let _hostPromise = null;

/** Read-only desktop discovery. No bundle is imported or enabled by scanning. */
export async function discoverDesktopUiPlugins() {
  const invoke = globalThis.window?.__TAURI__?.core?.invoke;
  if (typeof invoke !== 'function') return [];
  const report = await invoke('desktop_discover_plugins');
  return (report.discovered || []).filter(p => p.kind === 'ui' && p.status === 'ok' && !p.duplicate);
}

export async function importDesktopUiPlugin(id, { confirmRisk } = {}) {
  const invoke = globalThis.window?.__TAURI__?.core?.invoke;
  if (typeof invoke !== 'function') throw new Error('DESKTOP_REQUIRED');
  const text = await invoke('desktop_read_ui_plugin', { id });
  const host = await getBrowserUiPluginHost();
  return host.importLocalUiPlugin(text, { confirmRisk });
}

export async function getBrowserUiPluginHost() {
  if (!_hostPromise) {
    _hostPromise = (async () => {
      const platform = createBrowserPlatformAdapter();
      const host = createUiPluginHost({ platform, builtins: BUILTIN_UI_PLUGINS });
      await host.restore();
      return host;
    })();
  }
  return _hostPromise;
}

export async function bootBrowserUiPlugin() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const host = await getBrowserUiPluginHost();
  const params = new URLSearchParams(location.search);
  const requested = params.get('uiPlugin');
  const stay = params.get('stay') === '1';

  if (requested && host.getUiPlugin(requested)) {
    await host.selectUiPlugin(requested);
    try {
      params.delete('uiPlugin');
      const qs = params.toString();
      const cleanUrl = location.pathname + (qs ? `?${qs}` : '') + (location.hash || '');
      history.replaceState(null, '', cleanUrl);
    } catch { /* ignore history restrictions */ }
  }

  // If the user explicitly returned to index.html from minimal.html / ui-shell.html (e.g. link or Back),
  // only reset alt-shell plugins (minimal / L2); preserve L1 skins (e.g. gpui-geek-dark) hosted on index.html.
  const ref = String(document.referrer || '');
  const returnedFromAltShell = !requested && /(?:\/|^)(?:minimal|ui-shell)\.html(?:[?#]|$)/i.test(ref);
  const currentActive = host.getActiveUiPlugin();
  if (returnedFromAltShell && currentActive && (currentActive.id === MINIMAL_UI_PLUGIN_ID || currentActive.level === 'L2')) {
    await host.selectUiPlugin(DEFAULT_UI_PLUGIN_ID);
  }

  const active = host.getActiveUiPlugin();
  if (!active || active.id === DEFAULT_UI_PLUGIN_ID) {
    document.documentElement.removeAttribute('data-ui-plugin');
    document.getElementById('ebctf-ui-plugin-style')?.remove();
    return { ok: true, pluginId: DEFAULT_UI_PLUGIN_ID, redirected: false };
  }

  const hash = location.hash || '#/home';
  if (!stay && active.id === MINIMAL_UI_PLUGIN_ID) {
    location.replace('minimal.html' + hash);
    return { ok: true, pluginId: active.id, redirected: true };
  }
  if (!stay && active.level === 'L2' && active.id !== DEFAULT_UI_PLUGIN_ID) {
    location.replace(`ui-shell.html?plugin=${encodeURIComponent(active.id)}${hash}`);
    return { ok: true, pluginId: active.id, redirected: true };
  }

  const res = await host.mountActive({ document, root: document.body, uiHost: host });
  document.documentElement.dataset.uiBootReady = String(Boolean(res.metrics?.isReady));
  return { ...res, redirected: false };
}

export async function switchBrowserUiPlugin(id) {
  const host = await getBrowserUiPluginHost();
  const res = await host.selectUiPlugin(id);
  const hash = location.hash || '#/home';
  if (res.entryHtml === 'minimal.html') {
    location.href = 'minimal.html' + hash;
    return res;
  }
  if (res.entryHtml === 'ui-shell.html') {
    location.href = `ui-shell.html?plugin=${encodeURIComponent(id)}${hash}`;
    return res;
  }
  // L1 or official-tg-m3 on index.html: persist + clean reload so boot appearance & tokens apply cleanly
  const targetUrl = new URL('index.html', location.href);
  targetUrl.hash = hash;
  if (location.pathname.endsWith('index.html') || location.pathname.endsWith('/')) {
    location.reload();
  } else {
    location.href = targetUrl.toString();
  }
  return res;
}
