/*
 * src/ui-minimal/dom.js — Thin native DOM & headless engine/controllers bootstrap.
 * Imports EXCLUSIVELY from ../engine/ (zero src/ui/*, zero src/core/*, zero fonts/themes).
 */
import {
  createToolboxEngine,
  createBrowserPlatformAdapter,
  createAppControllers,
  createDisclosurePreference,
} from '../engine/index.js';
import {
  PRESENTATION_CHANGE,
  ctfFeaturesHidden,
  setCtfFeaturesHidden,
  nodeViewEnabled,
  setNodeViewEnabled,
  categoryVisible,
  operationVisible,
  routeVisible,
} from '../engine/presentationPreferences.js';

export {
  PRESENTATION_CHANGE,
  ctfFeaturesHidden,
  setCtfFeaturesHidden,
  nodeViewEnabled,
  setNodeViewEnabled,
  categoryVisible,
  operationVisible,
  routeVisible,
};

export const platform = createBrowserPlatformAdapter();
export const engine = createToolboxEngine();
export const controllers = createAppControllers({ engine, platform });
export const disclosurePref = createDisclosurePreference(platform);

export const STORAGE_KEYS = Object.freeze({
  navCollapsed: 'ebctf_nav_collapsed',
  navWidth: 'ebctf_nav_width',
  reduceMotion: 'ebctf.reduceMotion',
  eduKeepOpen: 'ebctf.eduKeepOpen',
  activeUiPlugin: 'ui.activePlugin',
});

export const appState = {
  route: { view: 'home', opId: null, query: new URLSearchParams() },
  initInfo: null,
  disposeView: null,
  navRefresh: () => {},
  routeRefresh: () => {},
};

export function isCn() {
  return engine.i18n.isCnBaseLocale(engine.i18n.getLocale());
}

export function L(zh, en) {
  return isCn() ? zh : en;
}

export function tKey(key, zhFallback, enFallback) {
  try {
    const v = engine.i18n.t(key);
    if (v && v !== key) return v;
  } catch { /* fallback */ }
  return L(zhFallback, enFallback || zhFallback);
}

export function opTitle(op) {
  if (!op) return '';
  const k = `op.${op.id}.name`;
  const v = engine.i18n.t(k);
  return v && v !== k ? v : (op.name || op.id);
}

export function catTitle(cat) {
  if (!cat) return '';
  const k = `cat.${cat.id}`;
  const v = engine.i18n.t(k);
  return v && v !== k ? v : (cat.name || cat.id);
}

export function h(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return node;
}

export function navigate(hash) {
  controllers.navigation.navigate(hash);
}

export function applyReduceMotion() {
  try {
    document.documentElement.classList.toggle('reduce-motion', localStorage.getItem(STORAGE_KEYS.reduceMotion) === '1');
  } catch { /* ignore */ }
}

export function openModal(title, content) {
  const dlg = document.getElementById('minModalDialog');
  const tEl = document.getElementById('minModalTitle');
  const bEl = document.getElementById('minModalBody');
  const cBtn = document.getElementById('minModalClose');
  if (!dlg || !bEl) return;
  if (tEl) tEl.textContent = title;
  bEl.replaceChildren(...(Array.isArray(content) ? content : [content]));
  if (cBtn) cBtn.onclick = () => dlg.close();
  if (!dlg.open) dlg.showModal();
}

export function closeModal() {
  const dlg = document.getElementById('minModalDialog');
  if (dlg?.open) dlg.close();
}

export async function switchUiShell(pluginId, entryHtml) {
  try {
    localStorage.setItem(`ebctf.preferences.${STORAGE_KEYS.activeUiPlugin}`, JSON.stringify(pluginId));
  } catch { /* ignore */ }
  await platform.storage.write('preferences', STORAGE_KEYS.activeUiPlugin, pluginId);
  const hash = location.hash && location.hash.startsWith('#/') ? location.hash : '#/home';
  if (entryHtml === 'minimal.html') {
    location.reload();
    return;
  }
  if (entryHtml === 'ui-shell.html') {
    location.href = `ui-shell.html?plugin=${encodeURIComponent(pluginId)}${hash}`;
    return;
  }
  location.href = `index.html?uiPlugin=${encodeURIComponent(pluginId)}${hash}`;
}

export function formatBytes(text) {
  const bytes = new TextEncoder().encode(String(text || '')).length;
  return L(`${bytes} 字节 · ${bytes * 8} bit`, `${bytes} B · ${bytes * 8} bit`);
}
