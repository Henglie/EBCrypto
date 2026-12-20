/*
 * src/ui-minimal/lib/ctx.js — Shared headless-bound UI helpers, sanitized drafts,
 * favorites, layout preferences, native <dialog> modals & Fail-Closed network consent.
 *
 * STRICT REDLINE: ZERO usage history persistence (agent.md §7.1).
 * Imports exclusively from the headless engine layer.
 */
import { createToolboxEngine } from "../../engine/index.js";
import { nodeViewEnabled, setNodeViewEnabled as setNodes, categoryVisible, operationVisible, routeVisible,
  ctfFeaturesHidden, setCtfFeaturesHidden, PRESENTATION_CHANGE } from '../../engine/presentationPreferences.js';
export { categoryVisible, operationVisible, routeVisible, ctfFeaturesHidden, setCtfFeaturesHidden, PRESENTATION_CHANGE };
export const visibleCatalog = () => engine.getCatalogTree().filter(categoryVisible);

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
  offlinePacks: "ebctf.offlinePacks.v1",
  reduceMotion: "ebctf.reduceMotion",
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
  return nodeViewEnabled();
}

export function setNodeViewEnabled(enabled) {
  setNodes(enabled);
}

/* ============ Reduced Motion Preference (shared key with Normal Edition) ============ */
export function getReduceMotion() {
  try { return localStorage.getItem(STORAGE_KEYS.reduceMotion) === "1"; } catch { return false; }
}

export function applyReduceMotion(on = getReduceMotion()) {
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.classList.toggle("reduce-motion", Boolean(on));
  }
}

export function setReduceMotion(on) {
  const v = Boolean(on);
  try { localStorage.setItem(STORAGE_KEYS.reduceMotion, v ? "1" : "0"); } catch { /* ignore */ }
  applyReduceMotion(v);
  return v;
}

/* ============ Home Pins (shared ebctf_home_pins_v1 typed keys with Normal Edition) ============ */
export const DEFAULT_HOME_PINS = Object.freeze([
  "view:recipe",
  "view:inspect",
  "view:quickconv",
  "view:all",
]);

export const HOME_PIN_VIEWS = Object.freeze({
  recipe: { route: "#/recipe", zh: "算法配方", en: "Recipe Pipeline" },
  inspect: { route: "#/inspect", zh: "万能分析器", en: "Universal Inspector" },
  quickconv: { route: "#/quickconv", zh: "速算转换器", en: "QuickConv" },
  codeimg: { route: "#/codeimg", zh: "编码图查询器", en: "Code Image Viewer" },
  all: { route: "#/all", zh: "全部算法", en: "All Operations" },
  gm: { route: "#/gm", zh: "商密工作台", en: "GM Workbench" },
  audit: { route: "#/audit", zh: "密码分析", en: "Crypto Audit" },
  gmeval: { route: "#/gmeval", zh: "密评自评估", en: "GM Eval" },
  nodes: { route: "#/nodes", zh: "节点流", en: "Node Graph" },
});

const LEGACY_PIN_MAP = Object.freeze({
  hex: "op:base16",
  recipe: "view:recipe",
  inspect: "view:inspect",
  quickconv: "view:quickconv",
  codeimg: "view:codeimg",
  all: "view:all",
  gm: "view:gm",
  audit: "view:audit",
  gmeval: "view:gmeval",
  nodes: "view:nodes",
});

export function normalizeHomePin(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith("view:")) {
    const key = s.slice(5);
    return HOME_PIN_VIEWS[key] ? `view:${key}` : null;
  }
  if (s.startsWith("op:")) {
    const id = engine.canonicalOpId(s.slice(3));
    return engine.getOp(id) ? `op:${id}` : null;
  }
  if (LEGACY_PIN_MAP[s]) return normalizeHomePin(LEGACY_PIN_MAP[s]);
  const canon = engine.canonicalOpId(s);
  if (engine.getOp(canon)) return `op:${canon}`;
  return null;
}

export function loadHomePins() {
  const raw = readStorage(STORAGE_KEYS.homePins, null);
  if (!Array.isArray(raw)) return [...DEFAULT_HOME_PINS];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const norm = normalizeHomePin(item);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

export function saveHomePins(list) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    const norm = normalizeHomePin(item);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  writeStorage(STORAGE_KEYS.homePins, out);
  return out;
}

export function resolveHomePin(token) {
  const norm = normalizeHomePin(token);
  if (!norm) return null;
  if (norm.startsWith("view:")) {
    const key = norm.slice(5);
    const meta = HOME_PIN_VIEWS[key];
    return meta && routeVisible(key) ? { token: norm, kind: "view", id: key, label: L(meta.zh, meta.en), route: meta.route } : null;
  }
  const opId = norm.slice(3);
  const op = engine.getOp(opId);
  if (!operationVisible(op)) return null;
  return { token: norm, kind: "op", id: op.id, label: engine.opName(op), route: `#/op/${encodeURIComponent(op.id)}` };
}

/* ============ Text-vs-Binary File Detection (matches Normal UI main.js) ============ */
const BINARY_MAGIC_PREFIXES = [
  [0x89, 0x50, 0x4e, 0x47], // PNG
  [0xff, 0xd8, 0xff],       // JPEG
  [0x47, 0x49, 0x46, 0x38], // GIF
  [0x50, 0x4b, 0x03, 0x04], // ZIP/DOCX/JAR/OFD
  [0x1f, 0x8b],             // GZIP
  [0x37, 0x7a, 0xbc, 0xaf], // 7z
  [0x52, 0x61, 0x72, 0x21], // RAR
  [0x25, 0x50, 0x44, 0x46], // PDF
  [0x7f, 0x45, 0x4c, 0x46], // ELF
  [0x4d, 0x5a],             // PE/MZ
  [0x00, 0x61, 0x73, 0x6d], // WASM
  [0x4f, 0x67, 0x67, 0x53], // OGG
  [0x66, 0x4c, 0x61, 0x43], // FLAC
  [0x49, 0x44, 0x33],       // MP3 ID3
  [0x52, 0x49, 0x46, 0x46], // RIFF (WAV/WEBP/AVI)
  [0x42, 0x4d],             // BMP
  [0x42, 0x5a, 0x68],       // BZip2
  [0xfd, 0x37, 0x7a, 0x58], // XZ
  [0x28, 0xb5, 0x2f, 0xfd], // Zstd
  [0x53, 0x51, 0x4c, 0x69], // SQLite
];

const TEXT_EXT_RE = /\.(txt|md|markdown|json|jsonl|csv|tsv|xml|html|htm|css|js|mjs|cjs|ts|py|c|h|cpp|hpp|rs|go|java|sh|ps1|bat|log|ini|cfg|conf|yaml|yml|toml|pem|pub|asc|sql|svg|hex|b64)$/i;

export function isTextFile(bytes, fileName = "") {
  if (!(bytes instanceof Uint8Array)) return false;
  if (bytes.length === 0) return TEXT_EXT_RE.test(String(fileName || ""));
  for (const sig of BINARY_MAGIC_PREFIXES) {
    if (bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b)) return false;
  }
  const sampleLen = Math.min(bytes.length, 8192);
  const sample = bytes.subarray(0, sampleLen);
  for (let i = 0; i < sample.length; i++) {
    if (sample[i] === 0x00) return false;
  }
  let text = "";
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(sample);
  } catch {
    return false;
  }
  if (!text.length) return true;
  let printable = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === 0x09 || cp === 0x0a || cp === 0x0d || (cp >= 0x20 && cp !== 0x7f)) {
      printable++;
    }
  }
  const total = [...text].length || 1;
  const ratio = printable / total;
  if (ratio >= 0.85) return true;
  return TEXT_EXT_RE.test(String(fileName || "")) && ratio >= 0.7;
}

/* ============ Sanitized Workspace Drafts (authoritative secret-policy-v5) ============ */
export function canonicalDraftId(draftId) {
  const s = String(draftId || "");
  if (s.startsWith("op.")) return "op:" + s.slice(3);
  return s;
}

export function sanitizeMinimalDraftRecord(draftId, record, descriptor = null) {
  if (!record || typeof record !== "object") return record;
  const canonicalId = canonicalDraftId(draftId);
  const opId = engine.secret.opIdFromDraftId(canonicalId);
  if (!opId) return { ...record, id: canonicalId };

  const op = descriptor || engine.getOp(opId);
  const sensitiveKeys = (op?.params || [])
    .filter((p) => p && (p.sensitive || p.type === "password"))
    .map((p) => p.key);
  const sensitiveFields = (op?.fields || [])
    .filter((f) => f && f.sensitive === true)
    .map((f) => f.key);
  const resultSecret = Boolean(engine.secret.isResultSecretOp(opId, op));

  const areas = [];
  if (typeof record.input === "string") {
    areas.push({ key: "ioIn", text: record.input });
  }
  if (typeof record.output === "string") {
    areas.push({ key: "ioOut", text: record.output });
  }
  const fieldEntries = record.fields && typeof record.fields === "object"
    ? Object.entries(record.fields)
    : [];
  for (const [fk, fv] of fieldEntries) {
    areas.push({ key: "fld_" + fk, text: typeof fv === "string" ? fv : "" });
  }

  const carrier = {
    id: canonicalId,
    updatedAt: record.updatedAt || Date.now(),
    meta: {
      params: record.params && typeof record.params === "object" ? record.params : {},
      sensitiveKeys,
      sensitiveFields,
      resultSecret,
      ...(record.lastMemo ? { lastMemo: record.lastMemo } : {}),
    },
    areas,
  };

  // Exact 1-arg secretPolicy.sanitizeDraftRecord(record) contract
  const { value: sanitized, stripped } = engine.secret.sanitizeDraftRecord(carrier);
  const out = {
    ...record,
    id: canonicalId,
    updatedAt: sanitized.updatedAt,
    secretPolicyVersion: engine.secret.policyVersion(),
    params: sanitized.meta?.params || {},
  };

  const areaMap = new Map((sanitized.areas || []).map((a) => [a.key, a.text]));
  if (typeof record.input === "string") {
    out.input = areaMap.get("ioIn") ?? "";
  }
  if (typeof record.output === "string") {
    out.output = areaMap.get("ioOut") ?? "";
  }
  if (fieldEntries.length) {
    const cleanFields = {};
    for (const [fk] of fieldEntries) {
      const cleaned = areaMap.get("fld_" + fk);
      const isSensField = engine.secret.isSensitiveFieldArea(opId, "fld_" + fk, sensitiveFields);
      if (!isSensField && typeof cleaned === "string") {
        cleanFields[fk] = cleaned;
      }
    }
    out.fields = cleanFields;
  }

  const strippedSecretConversion = opId === "jwkOkpImport" && stripped.some((s) =>
    s.path === "meta.params.jwk" || /^areas\[\d+\]\.text$/.test(s.path)
  );
  if (resultSecret || strippedSecretConversion) {
    for (const k of ["output", "files", "lastResult", "lastRun", "lastMemo"]) delete out[k];
  }
  if (typeof out.input === "string" && out.input.length > 65536) {
    out.input = out.input.slice(0, 65536);
  }
  return out;
}

export function saveSanitizedDraft(draftId, record, op = null) {
  try {
    const canonicalId = canonicalDraftId(draftId);
    const value = sanitizeMinimalDraftRecord(canonicalId, { ...record, updatedAt: Date.now() }, op);
    localStorage.setItem(STORAGE_KEYS.draftPrefix + canonicalId, JSON.stringify(value));
    if (canonicalId !== draftId) {
      try { localStorage.removeItem(STORAGE_KEYS.draftPrefix + draftId); } catch { /* ignore */ }
    }
  } catch { /* quota/private mode */ }
}

export function loadSanitizedDraft(draftId, op = null) {
  try {
    const canonicalId = canonicalDraftId(draftId);
    const legacyId = canonicalId.startsWith("op:") ? "op." + canonicalId.slice(3) : null;
    let raw = localStorage.getItem(STORAGE_KEYS.draftPrefix + canonicalId);
    let fromLegacy = false;
    if (!raw && legacyId) {
      raw = localStorage.getItem(STORAGE_KEYS.draftPrefix + legacyId);
      fromLegacy = Boolean(raw);
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const value = sanitizeMinimalDraftRecord(canonicalId, parsed, op);
    if (fromLegacy || JSON.stringify(value) !== JSON.stringify(parsed)) {
      localStorage.setItem(STORAGE_KEYS.draftPrefix + canonicalId, JSON.stringify(value));
      if (fromLegacy && legacyId) {
        try { localStorage.removeItem(STORAGE_KEYS.draftPrefix + legacyId); } catch { /* ignore */ }
      }
    }
    return value;
  } catch {
    return null;
  }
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
