/*
 * src/plugin/uiPluginHost.js — Host-agnostic UI Plugin Registry, Trust Tiers, Local Import & Persistent Reload Switcher.
 *
 * Strictly zero-DOM at module load; operates through PlatformAdapter or browser storage.
 * Enforces:
 *   - Trust tiers: official-builtin (high-security recommended), official-example, third-party-local.
 *   - Fail-closed offline boundary: remote URL UI plugins are rejected by default.
 *   - Explicit user risk confirmation before installing any third-party local UI plugin.
 *   - Automatic fail-safe fallback to 'official-tg-m3' on invalid manifest or mount failure.
 *   - Unified Boot Splash (<2048 B) appearance cache separated from interactive readiness (TTI).
 */
import {
  CONTRACT_VERSION,
  validateUiRendererAdapter,
  validateBootAppearance,
  sanitizeExtensions,
  renderUnifiedBootSkeleton,
  createBootMetrics,
} from '../engine/uiAdapterContract.js';

export const DEFAULT_UI_PLUGIN_ID = 'official-tg-m3';
export const MINIMAL_UI_PLUGIN_ID = 'official-minimal';
export const UI_TRUST_TIERS = Object.freeze({
  OFFICIAL_BUILTIN: 'official-builtin',
  OFFICIAL_EXAMPLE: 'official-example',
  THIRD_PARTY_LOCAL: 'third-party-local',
});

const KEY_ACTIVE = 'ui.activePlugin';
const KEY_BOOT = 'ui.bootAppearance';
const KEY_LOCAL_PLUGINS = 'ui.localPlugins';
const MAX_LOCAL_BUNDLE_BYTES = 512 * 1024;
const REMOTE_URL_RE = /(?:https?:|wss?:|ftp:|\/\/)/i;
const CSS_ESCAPE_RE = /\\([0-9a-fA-F]{1,6})\s?|\\([^\r\n\f0-9a-fA-F])/g;

function normalizeCssForAudit(cssText) {
  return String(cssText || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(CSS_ESCAPE_RE, (_, hex, ch) => {
      if (hex) {
        const cp = parseInt(hex, 16);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
      }
      return ch || "";
    });
}

function extractBalancedFuncArgs(css, fnRe) {
  const out = [];
  fnRe.lastIndex = 0;
  let m;
  while ((m = fnRe.exec(css)) !== null) {
    let depth = 1;
    let i = fnRe.lastIndex;
    let quote = "";
    const start = i;
    while (i < css.length && depth > 0) {
      const ch = css[i];
      if (quote) {
        if (ch === "\\") { i += 2; continue; }
        if (ch === quote) quote = "";
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === "(") depth++;
        else if (ch === ")") depth--;
      }
      i++;
    }
    out.push(css.slice(start, depth === 0 ? i - 1 : i));
  }
  return out;
}

function assertSafePluginCss(cssText) {
  const norm = normalizeCssForAudit(cssText);
  if (/@import\b/i.test(norm)) {
    throw Object.assign(new Error('UI plugin CSS must not use @import (offline zero-outbound policy)'), { code: 'REMOTE_UI_PLUGIN_BLOCKED' });
  }
  const argsList = extractBalancedFuncArgs(norm, /\b(?:url|image-set|src)\s*\(/gi);
  for (const rawInner of argsList) {
    const inner = String(rawInner || "").trim();
    if (!inner || inner.startsWith("#")) continue;
    // Balanced scan catches nested `image-set(url(#a) 1x, "https://evil/x.png" 2x)` and unsafe data:/javascript: anywhere inside args.
    if (
      REMOTE_URL_RE.test(inner)
      || /\b(?:javascript|vbscript)\s*:/i.test(inner)
      || /\bdata\s*:(?!image\/(?:png|jpeg|webp|gif);base64,)/i.test(inner)
    ) {
      throw Object.assign(new Error('UI plugin CSS must not reference remote or unsafe URLs'), { code: 'REMOTE_UI_PLUGIN_BLOCKED' });
    }
  }
  if (/\b(?:expression\s*\(|-moz-binding\s*:|behavior\s*:)/i.test(norm)) {
    throw Object.assign(new Error('UI plugin CSS contains forbidden dynamic directive'), { code: 'REMOTE_UI_PLUGIN_BLOCKED' });
  }
}

function isSafeTokenValue(v) {
  if (typeof v !== 'string') return false;
  const trimmed = v.trim();
  if (!trimmed || trimmed.length > 256) return false;
  if (/[{};\\<>]/.test(trimmed) || /\/\*|\*\//.test(trimmed)) return false;
  const norm = normalizeCssForAudit(trimmed);
  if (REMOTE_URL_RE.test(norm) || /@import\b|\burl\s*\(|\bexpression\s*\(/i.test(norm)) return false;
  return true;
}

function inferDarkHex(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return false;
  const h = m[1].length === 3 ? m[1].split("").map(c => c + c).join("") : m[1];
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 0.45;
}

function normalizeTrust(trust) {
  return Object.values(UI_TRUST_TIERS).includes(trust) ? trust : UI_TRUST_TIERS.THIRD_PARTY_LOCAL;
}

function validateUiPluginManifest(plugin) {
  if (!plugin || typeof plugin !== 'object') {
    throw Object.assign(new Error('UI plugin manifest must be an object'), { code: 'INVALID_UI_PLUGIN' });
  }
  if (typeof plugin.id !== 'string' || !/^[a-z0-9-]{2,48}$/.test(plugin.id)) {
    throw Object.assign(new Error(`Invalid UI plugin id: ${String(plugin.id)}`), { code: 'INVALID_UI_PLUGIN_ID' });
  }
  if (typeof plugin.name !== 'string' || !plugin.name.trim()) {
    throw Object.assign(new Error(`UI plugin ${plugin.id} missing name`), { code: 'INVALID_UI_PLUGIN_NAME' });
  }
  if (typeof plugin.version !== 'string' || !plugin.version.trim()) {
    throw Object.assign(new Error(`UI plugin ${plugin.id} missing version`), { code: 'INVALID_UI_PLUGIN_VERSION' });
  }
  const level = plugin.level === 'L2' ? 'L2' : 'L1';
  if (level === 'L2' && typeof plugin.mount !== 'function' && typeof plugin.mountShell !== 'function' && !plugin.entryHtml) {
    throw Object.assign(
      new Error('Declarative JSON UI plugins must use level "L1" (L2 shells require an executable mount/entryHtml)'),
      { code: 'INVALID_UI_PLUGIN_LEVEL' },
    );
  }
  if (plugin.sourceUrl && REMOTE_URL_RE.test(String(plugin.sourceUrl).trim())) {
    throw Object.assign(new Error('Remote URL UI plugins are blocked by offline zero-outbound policy'), { code: 'REMOTE_UI_PLUGIN_BLOCKED' });
  }
  if (typeof plugin.css === 'string') {
    assertSafePluginCss(plugin.css);
  }
  const adapterToCheck = {
    contractVersion: plugin.contractVersion ?? CONTRACT_VERSION,
    pluginId: plugin.id,
    level: level === 'L1' ? 'controls' : 'shell',
    mount: typeof plugin.mount === 'function' ? plugin.mount : () => ({ unmount() {} }),
    updatePreferences: typeof plugin.updatePreferences === 'function' ? plugin.updatePreferences : () => {},
    dispose: typeof plugin.dispose === 'function' ? plugin.dispose : (typeof plugin.unmount === 'function' ? plugin.unmount : () => {}),
    ...(level === 'L1'
      ? { createControl: typeof plugin.createControl === 'function' ? plugin.createControl : () => null }
      : { renderView: typeof plugin.renderView === 'function' ? plugin.renderView : (typeof plugin.mountShell === 'function' ? plugin.mountShell : () => {}) }),
  };
  validateUiRendererAdapter(adapterToCheck);

  const rawBoot = plugin.bootAppearance || {};
  const normalizedBoot = {
    version: 1,
    pluginId: plugin.id,
    mode: rawBoot.mode || (rawBoot.bg && inferDarkHex(rawBoot.bg) ? 'dark' : 'light'),
    surface: rawBoot.surface || rawBoot.bg || '#faf7f3',
    foreground: rawBoot.foreground || rawBoot.fg || '#181613',
    accent: rawBoot.accent || '#8f3d33',
    label: rawBoot.label || rawBoot.title || 'Loading',
    indicator: rawBoot.indicator || 'bar',
  };
  const bootChecked = validateBootAppearance(normalizedBoot);
  const bootAppearance = bootChecked.appearance;
  const extResult = sanitizeExtensions(plugin.extensions || {});
  const extensions = extResult?.clean || extResult?.extensions || {};

  const declarativeMount = (typeof plugin.mount === 'function')
    ? plugin.mount
    : (() => {
      const id = plugin.id;
      const cssText = typeof plugin.css === 'string' ? plugin.css : '';
      const tokens = (plugin.tokens && typeof plugin.tokens === 'object') ? plugin.tokens : null;
      return () => {
        if (typeof document === 'undefined') return { unmount() {} };
        document.documentElement.setAttribute('data-ui-plugin', id);
        let tokenRules = '';
        if (tokens) {
          const decls = [];
          for (const [k, v] of Object.entries(tokens)) {
            if (!/^[a-zA-Z0-9_-]{1,48}$/.test(k) || !isSafeTokenValue(v)) continue;
            const cssVar = k.startsWith('--') ? k : '--' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
            decls.push(`${cssVar}: ${v.trim()};`);
          }
          if (decls.length) tokenRules = `html[data-ui-plugin="${id}"] { ${decls.join(' ')} }\n`;
        }
        let styleEl = document.getElementById('ebctf-ui-plugin-style');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'ebctf-ui-plugin-style';
          document.head.append(styleEl);
        }
        styleEl.textContent = tokenRules + cssText;
        return {
          unmount() {
            if (document.documentElement.getAttribute('data-ui-plugin') === id) {
              document.documentElement.removeAttribute('data-ui-plugin');
            }
            document.getElementById('ebctf-ui-plugin-style')?.remove();
          },
        };
      };
    })();

  return {
    ...plugin,
    mount: declarativeMount,
    contractVersion: CONTRACT_VERSION,
    level,
    trust: normalizeTrust(plugin.trust),
    highSecurityRecommended: plugin.trust === UI_TRUST_TIERS.OFFICIAL_BUILTIN,
    bootAppearance,
    extensions,
  };
}

export function createUiPluginHost({ platform, builtins = [] } = {}) {
  const registry = new Map();
  const localIds = new Set();
  const listeners = new Set();
  let activeId = DEFAULT_UI_PLUGIN_ID;
  let activeHandle = null;

  const emit = () => {
    const snapshot = { activeId, plugins: listUiPlugins() };
    for (const fn of listeners) {
      try { fn(snapshot); } catch { /* isolate subscriber */ }
    }
  };

  function registerUiPlugin(plugin) {
    const validated = validateUiPluginManifest(plugin);
    registry.set(validated.id, validated);
    return validated;
  }

  for (const item of builtins) registerUiPlugin(item);

  async function restore() {
    if (!platform?.storage) return { activeId, restoredLocal: 0 };
    let restoredLocal = 0;
    try {
      const savedLocal = await platform.storage.read('preferences', KEY_LOCAL_PLUGINS);
      if (Array.isArray(savedLocal)) {
        for (const raw of savedLocal) {
          try {
            const p = registerUiPlugin({ ...raw, trust: UI_TRUST_TIERS.THIRD_PARTY_LOCAL });
            localIds.add(p.id);
            restoredLocal++;
          } catch { /* ignore corrupted stored local plugin */ }
        }
      }
    } catch { /* storage unavailable */ }
    try {
      const savedActive = await platform.storage.read('preferences', KEY_ACTIVE);
      if (typeof savedActive === 'string' && registry.has(savedActive)) {
        activeId = savedActive;
      } else {
        activeId = DEFAULT_UI_PLUGIN_ID;
      }
    } catch {
      activeId = DEFAULT_UI_PLUGIN_ID;
    }
    emit();
    return { activeId, restoredLocal };
  }

  function listUiPlugins() {
    return [...registry.values()].map((p) => ({
      id: p.id,
      name: p.name,
      nameZh: p.nameZh || p.name,
      version: p.version,
      level: p.level,
      trust: p.trust,
      highSecurityRecommended: p.highSecurityRecommended,
      description: p.description || '',
      descriptionZh: p.descriptionZh || p.description || '',
      entryHtml: p.entryHtml || null,
      bootAppearance: p.bootAppearance,
      extensions: p.extensions,
      active: p.id === activeId,
      removable: localIds.has(p.id),
    }));
  }

  function getUiPlugin(id) {
    return registry.get(id) || null;
  }

  function getActiveUiPluginId() {
    return registry.has(activeId) ? activeId : DEFAULT_UI_PLUGIN_ID;
  }

  function getActiveUiPlugin() {
    return registry.get(getActiveUiPluginId()) || registry.get(DEFAULT_UI_PLUGIN_ID) || null;
  }

  async function selectUiPlugin(id) {
    if (!registry.has(id)) {
      throw Object.assign(new Error(`Unknown UI plugin: ${id}`), { code: 'UNKNOWN_UI_PLUGIN' });
    }
    const target = registry.get(id);
    activeId = target.id;
    if (platform?.storage) {
      await platform.storage.write('preferences', KEY_ACTIVE, target.id);
      await platform.storage.write('preferences', KEY_BOOT, target.bootAppearance);
    }
    emit();
    return {
      ok: true,
      activeId: target.id,
      entryHtml: target.entryHtml || (target.id === MINIMAL_UI_PLUGIN_ID ? 'minimal.html' : (target.level === 'L2' && target.id !== DEFAULT_UI_PLUGIN_ID ? 'ui-shell.html' : 'index.html')),
      reloadRequired: true,
      bootAppearance: target.bootAppearance,
    };
  }

  /**
   * Import a user local offline UI plugin bundle (JSON/object) with mandatory explicit risk confirmation.
   * Cancelling confirmation writes zero bytes and leaves active state untouched.
   */
  async function importLocalUiPlugin(bundle, { confirmRisk } = {}) {
    if (typeof bundle === 'string') {
      if (new TextEncoder().encode(bundle).length > MAX_LOCAL_BUNDLE_BYTES) {
        throw Object.assign(new Error('UI plugin bundle exceeds 512 KB limit'), { code: 'UI_PLUGIN_TOO_LARGE' });
      }
    }
    const raw = typeof bundle === 'string' ? JSON.parse(bundle) : bundle;
    if (typeof bundle !== 'string' && raw && typeof raw === 'object') {
      const approxBytes = new TextEncoder().encode(JSON.stringify(raw)).length;
      if (approxBytes > MAX_LOCAL_BUNDLE_BYTES) {
        throw Object.assign(new Error('UI plugin bundle exceeds 512 KB limit'), { code: 'UI_PLUGIN_TOO_LARGE' });
      }
    }
    const candidate = validateUiPluginManifest({
      ...raw,
      trust: UI_TRUST_TIERS.THIRD_PARTY_LOCAL,
    });
    if (registry.has(candidate.id) && !localIds.has(candidate.id)) {
      throw Object.assign(new Error(`Cannot override built-in UI plugin: ${candidate.id}`), { code: 'BUILTIN_PLUGIN_PROTECTED' });
    }
    if (typeof confirmRisk !== 'function') {
      throw Object.assign(new Error('Explicit risk confirmation handler is required for third-party UI plugins'), { code: 'RISK_CONFIRMATION_REQUIRED' });
    }
    const approved = await confirmRisk({
      pluginId: candidate.id,
      name: candidate.name,
      version: candidate.version,
      level: candidate.level,
      riskSummary: 'Third-party UI plugins can observe DOM inputs and screen state; high-security workflows should stay on Official Built-in UI or Minimal Native UI. Core secretPolicy and zero-outbound guards remain enforced by the host.',
    });
    if (!approved) {
      return { ok: false, cancelled: true, activeId };
    }
    registry.set(candidate.id, candidate);
    localIds.add(candidate.id);
    if (platform?.storage) {
      const serializable = [...localIds].map((id) => {
        const p = registry.get(id);
        return {
          id: p.id, name: p.name, nameZh: p.nameZh, version: p.version, level: p.level,
          description: p.description, descriptionZh: p.descriptionZh,
          css: p.css || '', tokens: p.tokens || {}, bootAppearance: p.bootAppearance, extensions: p.extensions,
        };
      });
      await platform.storage.write('preferences', KEY_LOCAL_PLUGINS, serializable);
    }
    emit();
    return { ok: true, cancelled: false, plugin: candidate };
  }

  async function removeLocalUiPlugin(id) {
    if (!localIds.has(id)) return { ok: false, reason: 'not-local' };
    const wasActive = activeId === id;
    localIds.delete(id);
    registry.delete(id);
    if (wasActive) {
      try { activeHandle?.unmount?.(); } catch { /* ignore unmount error */ }
      activeHandle = null;
      if (typeof document !== 'undefined') {
        if (document.documentElement.getAttribute('data-ui-plugin') === id) {
          document.documentElement.removeAttribute('data-ui-plugin');
        }
        document.getElementById('ebctf-ui-plugin-style')?.remove();
      }
      activeId = DEFAULT_UI_PLUGIN_ID;
      const defPlugin = registry.get(DEFAULT_UI_PLUGIN_ID);
      if (platform?.storage) {
        await platform.storage.write('preferences', KEY_ACTIVE, activeId);
        if (defPlugin?.bootAppearance) {
          await platform.storage.write('preferences', KEY_BOOT, defPlugin.bootAppearance);
        }
      }
    }
    if (platform?.storage) {
      const remaining = [...localIds].map((k) => {
        const p = registry.get(k);
        if (!p) return null;
        return {
          id: p.id, name: p.name, nameZh: p.nameZh, version: p.version, level: p.level,
          description: p.description, descriptionZh: p.descriptionZh,
          css: p.css || '', tokens: p.tokens || {}, bootAppearance: p.bootAppearance, extensions: p.extensions,
        };
      }).filter(Boolean);
      await platform.storage.write('preferences', KEY_LOCAL_PLUGINS, remaining);
    }
    emit();
    return { ok: true, activeId };
  }

  /**
   * Mount the active UI plugin with unified boot metrics and automatic fail-safe fallback to official-tg-m3.
   */
  async function mountActive(mountContext) {
    const metrics = createBootMetrics();
    const chosen = getActiveUiPlugin();
    const splash = renderUnifiedBootSkeleton(chosen?.bootAppearance);
    const splashHtml = typeof splash === 'string' ? splash : splash.html;
    metrics.mark('boot:skeleton-painted');
    try {
      if (activeHandle?.unmount) {
        try { await activeHandle.unmount(); } catch { /* ignore previous unmount error */ }
        activeHandle = null;
      }
      if (!chosen) throw new Error('No active UI plugin registered');
      const mountFn = chosen.level === 'L2' ? (chosen.mountShell || chosen.mount) : chosen.mount;
      activeHandle = await mountFn.call(chosen, mountContext, chosen);
      metrics.mark('boot:renderer-mounted');
      metrics.mark('boot:interactive');
      return { ok: true, pluginId: chosen.id, fallback: false, splashHtml, metrics: { marks: metrics.getMarks(), isReady: metrics.isReady() } };
    } catch (err) {
      // Automatic safe fallback to Official Built-in UI (#1)
      activeId = DEFAULT_UI_PLUGIN_ID;
      if (platform?.storage) {
        await platform.storage.write('preferences', KEY_ACTIVE, DEFAULT_UI_PLUGIN_ID).catch(() => {});
      }
      const fallbackPlugin = registry.get(DEFAULT_UI_PLUGIN_ID);
      if (fallbackPlugin && typeof fallbackPlugin.mount === 'function') {
        activeHandle = await fallbackPlugin.mount(mountContext, fallbackPlugin);
      }
      metrics.mark('boot:renderer-mounted');
      metrics.mark('boot:interactive');
      emit();
      return {
        ok: true,
        pluginId: DEFAULT_UI_PLUGIN_ID,
        fallback: true,
        fallbackReason: String(err?.message || err),
        splashHtml,
        metrics: { marks: metrics.getMarks(), isReady: metrics.isReady() },
      };
    }
  }

  return {
    registerUiPlugin,
    restore,
    listUiPlugins,
    getUiPlugin,
    getActiveUiPluginId,
    getActiveUiPlugin,
    selectUiPlugin,
    importLocalUiPlugin,
    removeLocalUiPlugin,
    mountActive,
    renderSplashHtml: (id = getActiveUiPluginId()) => {
      const s = renderUnifiedBootSkeleton(getUiPlugin(id)?.bootAppearance);
      return typeof s === 'string' ? s : s.html;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
