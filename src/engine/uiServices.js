/*
 * src/engine/uiServices.js — Zero-DOM explicit runtime service bridge.
 *
 * Replaces all legacy window.__ebctf* global hooks so UI components and plugins
 * consume host capabilities explicitly without touching globalThis/window.
 */

const noop = () => {};

export const uiServices = {
  t: (key) => key,
  opName: (op) => (op && (op.name || op.id)) || '',
  opNameBi: (op) => (op && (op.name || op.id)) || '',
  tParam: (s) => s,
  familyName: (key) => key,
  catName: (id) => id,
  isCnBase: () => {
    const docLang = globalThis.document?.documentElement?.lang;
    const lang = docLang || (globalThis.document ? globalThis.navigator?.language : '') || 'zh';
    return /^(zh|bo|ug|za-Latn|mn-Mong)/i.test(lang);
  },
  fallbackLocale: () => 'zh',
  getLang: () => 'zh',
  toast: noop,
  setThemePref: noop,
  getThemePref: () => 'system',
  toggleTheme: noop,
  getTheme: () => 'system',
  syncAccent: async () => ({ ok: false }),
  setAccent: noop,
  clearAccent: noop,
  resetAccentToOriginal: noop,
  getRuntime() { return this._runtime; },
  setRuntime(value) {
    this._runtime = value;
  },
  _runtime: null,
  recipeMagic: null,
};

export function configureUiServices(patch = {}) {
  if (!patch || typeof patch !== 'object') return uiServices;
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'runtime') uiServices._runtime = value;
    else if (value !== undefined) uiServices[key] = value;
  }
  return uiServices;
}

export function getUiRuntime() {
  return uiServices._runtime;
}
