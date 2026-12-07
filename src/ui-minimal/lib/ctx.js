/*
 * src/ui-minimal/lib/ctx.js — Shared headless-bound UI helpers, sanitized drafts,
 * favorites, layout preferences, native <dialog> modals & Fail-Closed network consent.
 *
 * STRICT REDLINE: ZERO usage history persistence (agent.md §7.1).
 * Imports EXCLUSIVELY from ../../engine/index.js.
 */
import { createToolboxEngine } from "../../engine/index.js";

export const engine = createToolboxEngine();

export const STORAGE_KEYS = Object.freeze({
  favorites: "ebctf_favorites",
  navCollapsed: "ebctf_nav_collapsed",
  navWidth: "ebctf_min_nav_w",
  opLayout: "ebctf.opLayout",
  workbenchRatios: "ebctf.workbenchRatios",
  homePins: "ebctf_home_pins_v1",
  nodeViewEnabled: "ebcrypto-node-view-enabled",
  draftPrefix: "ebctf.min.draft.v1.",
  gmProjects: "ebctf_gm_projects_v1",
  gmEvalDraft: "ebctf_gmeval_draft_v1",
  glyphMaps: "ebctf.codeimage.glyphmaps",
});

export function isZh() {
  return engine.i18n.isCnBaseLocale(engine.i18n.getLocale());
}

export function L(zh, en) {
  return isZh() ? zh : en;
}

export function tKey(key, zhFallback, enFallback) {
  const v = engine.i18n.t(key);
  if (v !== key) return v;
  return isZh() ? zhFallback : (enFallback ?? zhFallback);
}

/** XSS-safe DOM builder (zero innerHTML). */
export function el(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === "object") {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class" || k === "className") {
        node.className = String(v);
      } else if (k === "textContent") {
        node.textContent = String(v);
      } else if (k === "style" && typeof v === "object") {
        Object.assign(node.style, v);
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === "checked" || k === "disabled" || k === "selected" || k === "open" || k === "readOnly" || k === "multiple" || k === "hidden") {
        node[k] = Boolean(v);
      } else if (k === "value" && (tag === "input" || tag === "textarea" || tag === "select" || tag === "option" || tag === "button")) {
        node.value = String(v);
      } else if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  const appendChild = (c) => {
    if (c == null || c === false || c === true) return;
    if (Array.isArray(c)) {
      for (const item of c) appendChild(item);
    } else if (c instanceof Node) {
      node.appendChild(c);
    } else {
      node.appendChild(document.createTextNode(String(c)));
    }
  };
  for (const c of children) appendChild(c);
  return node;
}

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function formatBytes(n) {
  const num = Number(n) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KiB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MiB`;
}

export async function copyText(text, btn = null) {
  const s = String(text ?? "");
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(s);
      ok = true;
    }
  } catch { /* fallback */ }
  if (!ok) {
    try {
      const ta = document.createElement("textarea");
      ta.value = s;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch { ok = false; }
  }
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = ok ? L("已复制 ✓", "Copied ✓") : L("复制失败", "Copy failed");
    setTimeout(() => { if (btn.isConnected) btn.textContent = orig; }, 1200);
  }
  return ok;
}

export function downloadBytes(bytes, fileName, mime = "application/octet-stream") {
  const blob = new Blob([bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "output.bin";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text, fileName, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([String(text ?? "")], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "output.txt";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ============ Favorites (shared ebctf_favorites key with Normal Edition) ============ */
export function getFavorites() {
  const arr = readStorage(STORAGE_KEYS.favorites, []);
  return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
}

export function isFavorite(opId) {
  return getFavorites().includes(opId);
}

export function toggleFavorite(opId) {
  const list = getFavorites();
  const idx = list.indexOf(opId);
  if (idx >= 0) list.splice(idx, 1);
  else list.unshift(opId);
  writeStorage(STORAGE_KEYS.favorites, list);
  return idx < 0;
}

/* ============ Op Layout Preference (shared ebctf.opLayout key) ============ */
export function getOpLayoutMode() {
  const raw = localStorage.getItem(STORAGE_KEYS.opLayout);
  if (raw === "traditional" || raw === "stack") return "traditional";
  return "adaptive";
}

export function setOpLayoutMode(mode) {
  const v = mode === "traditional" ? "traditional" : "adaptive";
  try { localStorage.setItem(STORAGE_KEYS.opLayout, v); } catch { /* ignore */ }
  return v;
}

/* ============ Node View Enabled Flag (shared key) ============ */
export function isNodeViewEnabled() {
  try { return localStorage.getItem(STORAGE_KEYS.nodeViewEnabled) !== "0"; } catch { return true; }
}

export function setNodeViewEnabled(enabled) {
  try { localStorage.setItem(STORAGE_KEYS.nodeViewEnabled, enabled ? "1" : "0"); } catch { /* ignore */ }
}

/* ============ Sanitized Workspace Drafts (respects secretPolicy) ============ */
export function saveSanitizedDraft(draftId, record, op = null) {
  try {
    let { value } = engine.secret.sanitizeDraftRecord(
      { ...record, id: draftId, updatedAt: Date.now() },
      {
        opId: op?.id || null,
        op,
        sensitiveKeys: (op?.params || []).filter((p) => p && (p.sensitive || p.type === "password")).map((p) => p.key),
      },
    );
    value = sanitizeMinimalDraft(draftId, value, op);
    if (value && typeof value.input === "string" && value.input.length > 65536) {
      value.input = value.input.slice(0, 65536);
    }
    localStorage.setItem(STORAGE_KEYS.draftPrefix + draftId, JSON.stringify(value));
  } catch { /* quota/private mode */ }
}

export function loadSanitizedDraft(draftId) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.draftPrefix + draftId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const migrated = engine.secret.migrateDraftRecord ? engine.secret.migrateDraftRecord(parsed) : parsed;
    // The shared migration returns {value,stripped}; this UI stores its flat
    // record separately from the main workbench's areas/meta carrier.
    const value = sanitizeMinimalDraft(draftId, migrated?.value || migrated);
    if (JSON.stringify(value) !== JSON.stringify(parsed)) localStorage.setItem(STORAGE_KEYS.draftPrefix + draftId, JSON.stringify(value));
    return value;
  } catch {
    return null;
  }
}

function sanitizeMinimalDraft(draftId, record, descriptor = null) {
  if (!record || !String(draftId).startsWith('op.')) return record;
  const opId = String(draftId).slice(3), op = descriptor || engine.getOp(opId);
  const value = { ...record };
  const sensitiveKeys = (op?.params || []).filter(param => param.sensitive || param.type === 'password').map(param => param.key);
  value.params = engine.secret.filterParams(opId, value.params || {}, sensitiveKeys).value;
  if (engine.secret.SECRET_INPUT_OPS.includes(opId)) { value.input = ''; value.fields = {}; }
  else if (value.fields) {
    value.fields = { ...value.fields };
    for (const field of op?.fields || []) if (field.sensitive === true) delete value.fields[field.key];
  }
  if (engine.secret.isResultSecretOp(opId, op)) {
    for (const key of ['output', 'files', 'lastResult', 'lastRun']) delete value[key];
  }
  return value;
}

export function clearAllDrafts() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(STORAGE_KEYS.draftPrefix) || k === STORAGE_KEYS.gmEvalDraft)) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) localStorage.removeItem(k);
    return toRemove.length;
  } catch {
    return 0;
  }
}

/* ============ Mandatory Fail-Closed Native Network Consent <dialog> ============ */
export function requestNetworkConsent({ title, description, targetUrl, outboundSummary, riskNote }) {
  const dlg = document.getElementById("minConsentDialog");
  if (!dlg) return Promise.resolve(false);
  const titleEl = document.getElementById("minConsentTitle");
  const descEl = document.getElementById("minConsentDesc");
  const dlEl = document.getElementById("minConsentDetails");
  const cancelBtn = document.getElementById("minConsentCancel");
  const confirmBtn = document.getElementById("minConsentConfirm");

  titleEl.textContent = title || L("确认联网请求", "Confirm Outbound Network Request");
  descEl.textContent = description || L(
    "本工具默认纯前端离线零外发。继续操作将向下列目标地址发起外部网络请求，请确认是否放行。",
    "This toolbox runs offline by default. Continuing will send an outbound network request to the target below.",
  );
  cancelBtn.textContent = L("取消（绝不发送）", "Cancel (Do Not Send)");
  confirmBtn.textContent = L("确认发送", "Confirm & Send");

  dlEl.replaceChildren(
    el("dt", null, L("目标地址", "Target URL")),
    el("dd", null, targetUrl || "(unknown)"),
    el("dt", null, L("外发内容", "Outbound Data")),
    el("dd", null, outboundSummary || L("仅必要协议参数", "Required protocol payload only")),
    el("dt", null, L("风险提示", "Risk Notice")),
    el("dd", null, riskNote || L("外部服务端可记录请求 IP、时间与发送字段；取消则零外发。", "The remote server may observe your IP, timestamp, and payload; cancelling sends zero bytes.")),
  );

  return new Promise((resolve) => {
    const onClose = () => {
      dlg.removeEventListener("close", onClose);
      resolve(dlg.returnValue === "confirm");
    };
    dlg.addEventListener("close", onClose);
    dlg.returnValue = "cancel";
    try { dlg.showModal(); } catch { resolve(false); }
  });
}

/* ============ Reusable Native Modal <dialog> ============ */
let _modalCleanup = null;

export function openModal(title, renderBody, onClose = null) {
  const dlg = document.getElementById("minModalDialog");
  const titleEl = document.getElementById("minModalTitle");
  const bodyEl = document.getElementById("minModalBody");
  const closeBtn = document.getElementById("minModalClose");
  if (!dlg || !bodyEl) return;

  if (_modalCleanup) { try { _modalCleanup(); } catch { /* ignore */ } _modalCleanup = null; }
  titleEl.textContent = String(title || "");
  bodyEl.replaceChildren();

  const close = () => { if (dlg.open) dlg.close(); };
  closeBtn.onclick = close;

  const ret = typeof renderBody === "function" ? renderBody(bodyEl, close) : null;
  if (typeof ret === "function") _modalCleanup = ret;

  const handleClose = () => {
    dlg.removeEventListener("close", handleClose);
    if (_modalCleanup) { try { _modalCleanup(); } catch { /* ignore */ } _modalCleanup = null; }
    if (typeof onClose === "function") onClose();
  };
  dlg.addEventListener("close", handleClose);
  if (!dlg.open) dlg.showModal();
  return close;
}

export function closeModal() {
  const dlg = document.getElementById("minModalDialog");
  if (dlg && dlg.open) dlg.close();
}

/* ============ App Runtime Bus ============ */
export const appState = {
  initInfo: null,
  route: { view: "home", opId: null, query: new URLSearchParams() },
  navRefresh: () => {},
  routeRefresh: () => {},
  topbarRefresh: () => {},
  recipeQuickAdd: null, // callback(opId) active when on #/recipe or #/nodes
};

export function navigate(hash) {
  const target = hash.startsWith("#") ? hash : "#" + hash;
  if (location.hash === target) {
    appState.routeRefresh();
  } else {
    location.hash = target;
  }
}
