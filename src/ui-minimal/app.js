/*
 * src/ui-minimal/app.js — Ultra-Minimal Native Browser Controls UI (极简原生模式)
 *
 * ARCHITECTURAL PURITY CONTRACT:
 * - ZERO React, ZERO TelegramUI, ZERO frameworks, ZERO build step.
 * - Imports EXCLUSIVELY `../engine/index.js` (`createToolboxEngine`).
 * - ZERO custom fonts, ZERO theme tokens, ZERO custom control skinning.
 * - 100% genuine native browser controls (<button>, <input>, <select>, <textarea>,
 *   <details>, <summary>, <fieldset>, <legend>, <dialog>, <table>, <progress>, <output>, <kbd>).
 * - Strictly XSS-safe: textContent + createElement DOM construction only.
 * - Clean error reporting via native <output>; zero colored emojis; mandatory native
 *   <dialog> consent before any online OCSP request or remote plugin load.
 */

import { createToolboxEngine } from "../engine/index.js";

const engine = createToolboxEngine();
const FAV_STORAGE_KEY = "ebctf_favorites";
const RECENT_STORAGE_KEY = "ebctf_recent_ops";
const MAX_FAVORITES = 200;
const MAX_RECENT = 12;
const QUICK_CTF_FALLBACK_OPS = ["base64", "base16", "url", "caesar", "aes", "sha256", "sm3", "sm4", "x509Parse"];
const TE = new TextEncoder();

// ============================================================
// Application State
// ============================================================
const state = {
  view: "home",
  opId: null,
  gmSection: "sm",
  pendingDraft: null,
  homeInput: "",
  homeFile: null,
  homeCrib: "",
  homeKey: "",
  homeStrength: "normal",
  homeRunning: false,
  homePaused: false,
  homeResults: [],
  homeFileReport: null,
  recipeInput: "",
  recipeFile: null,
  recipeSteps: [],
  recipeSeq: 1,
  quickConvInput: "",
  inspectInput: "",
  inspectOnlyInv: false,
  inspectOnlyNonAscii: false,
  allCat: "",
  allQuery: "",
  allShowAll: false,
  navFilter: "",
  navExpanded: new Set(),
  favorites: new Set(),
  recentOps: [],
  gmEvalState: null,
  gmEvalMod: null,
  gmEvalOpenDomains: null,
  activeBlobUrls: [],
  primaryAction: null,
  copyOutputAction: null,
  swapAction: null,
  activeCleanup: null,
};

// ============================================================
// Locale & DOM Utilities (Strictly XSS-safe, createElement + textContent only)
// ============================================================
function isZh() {
  try {
    return engine.i18n.isCnBaseLocale(engine.i18n.getLocale());
  } catch {
    return true;
  }
}

function L(zh, en) {
  return isZh() ? zh : en;
}

function clearNode(node) {
  if (node) node.replaceChildren();
}

function revokeBlobUrls() {
  while (state.activeBlobUrls.length) {
    const u = state.activeBlobUrls.pop();
    try { URL.revokeObjectURL(u); } catch { /* ignore */ }
  }
}

function el(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === "object") {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "className") {
        node.className = String(v);
      } else if (k === "textContent") {
        node.textContent = String(v);
      } else if (k === "value") {
        node.value = String(v);
      } else if (k === "checked") {
        node.checked = Boolean(v);
      } else if (k === "disabled") {
        node.disabled = Boolean(v);
      } else if (k === "readOnly") {
        node.readOnly = Boolean(v);
      } else if (k === "open") {
        node.open = Boolean(v);
      } else if (k === "hidden") {
        node.hidden = Boolean(v);
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  for (const child of children) {
    if (child === undefined || child === null || child === false) continue;
    if (Array.isArray(child)) {
      for (const sub of child) {
        if (sub !== undefined && sub !== null && sub !== false) {
          node.append(sub instanceof Node ? sub : document.createTextNode(String(sub)));
        }
      }
    } else {
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  }
  return node;
}

function fmtBytes(n) {
  const num = Number(n) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(2)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

async function copyText(text, statusEl = null) {
  const str = String(text ?? "");
  let ok = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(str);
      ok = true;
    }
  } catch { /* fallback below */ }
  if (!ok) {
    try {
      const ta = document.createElement("textarea");
      ta.value = str;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.append(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch {
      ok = false;
    }
  }
  if (statusEl) {
    statusEl.textContent = ok
      ? L(`已复制 (${str.length} 字符)`, `Copied (${str.length} chars)`)
      : L("复制失败，请手动选中复制", "Copy failed; please copy manually");
  }
  return ok;
}

function downloadData(data, fileName, mime = "application/octet-stream") {
  const blob = data instanceof Uint8Array
    ? new Blob([data], { type: mime })
    : new Blob([String(data ?? "")], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "ebcrypto-output.txt";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => {
    try { URL.revokeObjectURL(url); } catch { /* ignore */ }
  }, 1500);
}

async function readFileEntry(file) {
  const buf = await file.arrayBuffer();
  return {
    name: file.name || "input.bin",
    size: file.size || buf.byteLength,
    mime: file.type || "application/octet-stream",
    bytes: new Uint8Array(buf),
  };
}

// ============================================================
// Favorites & Recent Ops Persistence (shared localStorage keys)
// ============================================================
function resolveOpId(id) {
  if (typeof id !== "string" || !id || id.length > 128) return null;
  const op = engine.getOp(id);
  return op ? op.id : null;
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    const arr = JSON.parse(raw || "[]");
    if (Array.isArray(arr)) {
      state.favorites = new Set(arr.filter((x) => typeof x === "string" && x.length > 0 && x.length <= 128).slice(0, MAX_FAVORITES));
    }
  } catch {
    state.favorites = new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify([...state.favorites].slice(0, MAX_FAVORITES)));
  } catch { /* private mode fallback */ }
}

function toggleFavorite(opId) {
  if (!opId) return false;
  const canonical = resolveOpId(opId) || opId;
  let added;
  if (state.favorites.has(canonical)) {
    state.favorites.delete(canonical);
    added = false;
  } else {
    if (state.favorites.size >= MAX_FAVORITES) return false;
    state.favorites.add(canonical);
    added = true;
  }
  saveFavorites();
  renderQuickJumpSelect();
  renderSidebar();
  return added;
}

function loadRecentOps() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const arr = JSON.parse(raw || "[]");
    if (Array.isArray(arr)) {
      const seen = new Set();
      state.recentOps = [];
      for (const x of arr) {
        if (typeof x === "string" && x.length > 0 && x.length <= 128 && !seen.has(x)) {
          seen.add(x);
          state.recentOps.push(x);
          if (state.recentOps.length >= MAX_RECENT) break;
        }
      }
    }
  } catch {
    state.recentOps = [];
  }
}

function saveRecentOps() {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(state.recentOps.slice(0, MAX_RECENT)));
  } catch { /* private mode fallback */ }
}

function recordRecentOp(opId) {
  const canonical = resolveOpId(opId);
  if (!canonical) return;
  state.recentOps = [canonical, ...state.recentOps.filter((id) => id !== canonical)].slice(0, MAX_RECENT);
  saveRecentOps();
  renderQuickJumpSelect();
  renderSidebar();
}

function clearRecentOps() {
  state.recentOps = [];
  saveRecentOps();
  renderQuickJumpSelect();
  renderSidebar();
}

function getValidRecentIds() {
  const out = [];
  const seen = new Set();
  for (const rawId of state.recentOps) {
    const id = resolveOpId(rawId);
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function getValidFavoriteIds() {
  const out = [];
  const seen = new Set();
  for (const rawId of state.favorites) {
    const id = resolveOpId(rawId);
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function renderQuickJumpSelect() {
  const sel = document.getElementById("minQuickJump");
  if (!sel) return;
  clearNode(sel);
  sel.setAttribute("aria-label", L("快速跳转最近使用与收藏", "Quick jump: recent & favorites"));
  sel.append(el("option", { value: "" }, L("快速跳转（最近 / 收藏）...", "Quick Jump (Recent / Favorites)...")));

  const recentIds = getValidRecentIds();
  if (recentIds.length) {
    const grp = el("optgroup", { label: L(`最近使用 (${recentIds.length})`, `Recent (${recentIds.length})`) });
    for (const id of recentIds) {
      const op = engine.getOp(id);
      if (op) grp.append(el("option", { value: id }, `${engine.opName(op)} (${id})`));
    }
    sel.append(grp);
  }

  const favIds = getValidFavoriteIds();
  if (favIds.length) {
    const grp = el("optgroup", { label: L(`收藏夹 (${favIds.length})`, `Favorites (${favIds.length})`) });
    for (const id of favIds) {
      const op = engine.getOp(id);
      if (op) grp.append(el("option", { value: id }, `${engine.opName(op)} (${id})`));
    }
    sel.append(grp);
  }

  const hotIds = QUICK_CTF_FALLBACK_OPS.map((id) => resolveOpId(id)).filter(Boolean);
  if (hotIds.length) {
    const grp = el("optgroup", { label: L("常用 CTF 算子", "Common CTF Ops") });
    for (const id of hotIds) {
      const op = engine.getOp(id);
      if (op) grp.append(el("option", { value: id }, `${engine.opName(op)} (${id})`));
    }
    sel.append(grp);
  }

  sel.value = "";
}

function initQuickJumpSelect() {
  const sel = document.getElementById("minQuickJump");
  if (!sel) return;
  sel.addEventListener("change", () => {
    const id = sel.value;
    sel.value = "";
    if (id) navigateTo("#/op/" + encodeURIComponent(id));
  });
}

// ============================================================
// Mandatory Native <dialog> Network Consent Modal
// ============================================================
function openConsentDialog({ title, desc, details = [], confirmLabel, cancelLabel }) {
  const dlg = document.getElementById("minConsentDialog");
  const titleEl = document.getElementById("minConsentTitle");
  const descEl = document.getElementById("minConsentDesc");
  const dlEl = document.getElementById("minConsentDetails");
  const btnCancel = document.getElementById("minConsentCancel");
  const btnConfirm = document.getElementById("minConsentConfirm");

  if (!dlg || typeof dlg.showModal !== "function") {
    return Promise.resolve(false); // Fail-closed when <dialog> is unavailable
  }

  titleEl.textContent = title || L("确认联网请求", "Confirm Outbound Network Request");
  descEl.textContent = desc || "";
  clearNode(dlEl);
  for (const [k, v] of details) {
    dlEl.append(el("dt", null, k), el("dd", null, String(v ?? "")));
  }
  btnCancel.textContent = cancelLabel || L("取消（绝不发送）", "Cancel (Send Nothing)");
  btnConfirm.textContent = confirmLabel || L("确认发送本次请求", "Confirm & Send Request");

  return new Promise((resolve) => {
    let settled = false;
    const finish = (accepted) => {
      if (settled) return;
      settled = true;
      dlg.removeEventListener("close", onClose);
      dlg.removeEventListener("cancel", onCancel);
      resolve(accepted);
    };
    const onClose = () => finish(dlg.returnValue === "confirm");
    const onCancel = () => finish(false);

    dlg.addEventListener("close", onClose, { once: true });
    dlg.addEventListener("cancel", onCancel, { once: true });
    dlg.returnValue = "cancel";
    try {
      dlg.showModal();
    } catch {
      finish(false);
    }
  });
}

function openOcspConsentDialog(reqInfo) {
  return openConsentDialog({
    title: L("在线 OCSP 联网确认（默认离线）", "Online OCSP Network Consent (Offline by Default)"),
    desc: L(
      "您启用了在线 OCSP 吊销查询。点击「取消」或按 Esc 将不发出任何网络请求。",
      "Online OCSP revocation lookup is enabled. Clicking Cancel or pressing Esc sends ZERO network requests."
    ),
    details: [
      [L("目标 URL", "Target URL"), reqInfo?.url || ""],
      [L("请求方法", "HTTP Method"), reqInfo?.method || "POST"],
      [L("请求载荷摘要", "Payload Summary"), reqInfo?.payloadSummary || ""],
      [L("用途", "Purpose"), reqInfo?.purpose || ""],
      [L("隐私与安全提示", "Privacy & Risk Notice"), reqInfo?.riskNote || ""],
    ],
    cancelLabel: L("取消（0 联网请求）", "Cancel (0 Outbound Requests)"),
    confirmLabel: L("允许发送本次 OCSP 请求", "Allow This OCSP Request"),
  });
}

// ============================================================
// Hash Routing & Cross-UI Link Preservation
// ============================================================
function safeDecodeUriSegment(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseHash() {
  const raw = (location.hash || "").trim();
  if (!raw || raw === "#" || raw === "#/") {
    return { view: "home", opId: null, rawRoute: "home", fullHash: "#/home", query: new URLSearchParams() };
  }
  const bodyFull = raw.startsWith("#/") ? raw.slice(2) : raw.replace(/^#/, "");
  const qIdx = bodyFull.indexOf("?");
  const pathPart = qIdx >= 0 ? bodyFull.slice(0, qIdx) : bodyFull;
  const query = new URLSearchParams(qIdx >= 0 ? bodyFull.slice(qIdx + 1) : "");
  const cleanPath = pathPart.replace(/^\/+|\/+$/g, "");
  if (!cleanPath) {
    return { view: "home", opId: null, rawRoute: "home", fullHash: raw, query };
  }

  // Legacy #/op=<id> compatibility
  if (cleanPath.startsWith("op=")) {
    const id = safeDecodeUriSegment(cleanPath.slice(3));
    return id
      ? { view: "op", opId: id, rawRoute: "op", fullHash: raw, query }
      : { view: "unknown", opId: null, rawRoute: cleanPath, fullHash: raw, query };
  }

  const [seg0, ...rest] = cleanPath.split("/");
  if (seg0 === "op" && rest.length > 0) {
    const id = safeDecodeUriSegment(rest.join("/"));
    return { view: "op", opId: id, rawRoute: "op", fullHash: raw, query };
  }

  // Direct route parity & equivalent aliases
  if (seg0 === "gmhub") {
    return { view: "gm", opId: null, rawRoute: seg0, fullHash: raw, query, gmSection: query.get("section") || "sm" };
  }
  if (seg0 === "gmeval") {
    return { view: "gm", opId: null, rawRoute: seg0, fullHash: raw, query, gmSection: "eval" };
  }
  if (seg0 === "audit") {
    return { view: "gm", opId: null, rawRoute: seg0, fullHash: raw, query, gmSection: "audit" };
  }
  if (seg0 === "exhaust") {
    return { view: "home", opId: null, rawRoute: seg0, fullHash: raw, query };
  }

  const known = new Set(["home", "gm", "recipe", "quickconv", "inspect", "all", "plugins", "about"]);
  if (known.has(seg0)) {
    const gmSec = seg0 === "gm" ? query.get("section") : null;
    return { view: seg0, opId: null, rawRoute: seg0, fullHash: raw, query, gmSection: gmSec };
  }
  return { view: "unknown", opId: null, rawRoute: seg0, fullHash: raw, query };
}

function navigateTo(hash, draft = null) {
  if (draft) state.pendingDraft = draft;
  const target = hash.startsWith("#/") ? hash : "#/" + hash.replace(/^#?\/?/, "");
  if (location.hash === target) {
    applyRoute();
  } else {
    location.hash = target;
  }
}

function syncTelegramSwitchLink() {
  const link = document.getElementById("switchToTelegram");
  if (!link) return;
  const h = location.hash && location.hash.startsWith("#/") ? location.hash : "#/home";
  link.setAttribute("href", "index.html" + h);
}

function updateTopNavActive() {
  const nav = document.getElementById("minTopNav");
  if (!nav) return;
  for (const a of nav.querySelectorAll("a[data-route]")) {
    const r = a.getAttribute("data-route");
    if (r === state.view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

// ============================================================
// Header Chrome, Language Selector & Global Search Combobox
// ============================================================
function updateStaticChrome() {
  const brand = document.getElementById("minBrand");
  const ver = engine.version || "0.2.0-beta";
  const brandText = L(
    `码小妹 · EBCrypto v${ver} · 极简原生模式`,
    `EBCrypto v${ver} · Ultra-Minimal Native Mode`
  );
  if (brand) brand.textContent = brandText;
  document.title = brandText;

  const search = document.getElementById("minSearch");
  if (search) {
    search.placeholder = L(
      `搜索全部 ${engine.OPS.length} 算法（中文 / 英文 / 别名 / #标签）[Ctrl+K 或 /]`,
      `Search all ${engine.OPS.length} ops (zh / en / alias / #tag) [Ctrl+K or /]`
    );
    search.setAttribute("aria-label", L("搜索全部算法", "Search all operations"));
  }

  const navLabels = {
    home: L("首页一把梭", "Smart Decode"),
    gm: L("国密合规", "GM Compliance"),
    recipe: L("配方链", "Recipe"),
    quickconv: L("快速换算", "QuickConv"),
    inspect: L("字符分析", "Inspector"),
    all: L("全部算法", "All Ops"),
    plugins: L("扩展", "Plugins"),
    about: L("关于", "About"),
  };
  const topNav = document.getElementById("minTopNav");
  if (topNav) {
    for (const a of topNav.querySelectorAll("a[data-route]")) {
      const r = a.getAttribute("data-route");
      if (navLabels[r]) a.textContent = navLabels[r];
    }
  }

  const langLabel = document.getElementById("minLangLabel");
  if (langLabel) langLabel.textContent = L("语言", "Lang");

  const sw = document.getElementById("switchToTelegram");
  if (sw) sw.textContent = L("完整界面", "Full UI");

  const nf = document.getElementById("navFilter");
  if (nf) nf.placeholder = L("过滤侧栏分类与算法...", "Filter sidebar categories & ops...");

  const footer = document.getElementById("minFooterText");
  if (footer) {
    footer.textContent = L(
      `码小妹 · EBCrypto v${ver} — 零框架 / 零主题 / 零自定义字体 / 100% 浏览器原生控件 · 共 ${engine.OPS.length} 项算法`,
      `EBCrypto v${ver} — Zero Framework / Zero Theme / Zero Custom Fonts / 100% Native Browser Controls · ${engine.OPS.length} ops`
    );
  }

  const shortcuts = document.getElementById("minShortcuts");
  if (shortcuts) {
    clearNode(shortcuts);
    if (isZh()) {
      shortcuts.append(
        "快捷键：",
        el("kbd", null, "Ctrl+K"), " / ", el("kbd", null, "/"), " 搜索 · ",
        el("kbd", null, "Ctrl+Enter"), " 执行 · ",
        el("kbd", null, "Alt+C"), " 复制输出 · ",
        el("kbd", null, "Alt+S"), " 输出→输入 · ",
        el("kbd", null, "Esc"), " 关闭弹窗 / 退出搜索"
      );
    } else {
      shortcuts.append(
        "Shortcuts: ",
        el("kbd", null, "Ctrl+K"), " / ", el("kbd", null, "/"), " Search · ",
        el("kbd", null, "Ctrl+Enter"), " Run · ",
        el("kbd", null, "Alt+C"), " Copy Output · ",
        el("kbd", null, "Alt+S"), " Out→In · ",
        el("kbd", null, "Esc"), " Close / Blur Search"
      );
    }
  }

  renderQuickJumpSelect();
}

function initLanguageSelect() {
  const sel = document.getElementById("minLang");
  if (!sel) return;
  clearNode(sel);
  const meta = engine.i18n.LOCALE_META || { zh: { name: "中文" }, en: { name: "English" } };
  const cur = engine.i18n.getLocale();
  for (const [code, info] of Object.entries(meta)) {
    const opt = el("option", { value: code }, `${info.name} (${code})`);
    if (code === cur) opt.selected = true;
    sel.append(opt);
  }
  sel.addEventListener("change", async () => {
    const next = sel.value;
    await engine.i18n.setLocale(next);
    if (!engine.i18n.isCnBaseLocale(next)) {
      engine.edu.ensureEn();
    }
  });
}

function isModalDialogOpen() {
  const consent = document.getElementById("minConsentDialog");
  if (consent && consent.open) return true;
  try {
    return Boolean(document.querySelector("dialog[open]:modal"));
  } catch {
    return false;
  }
}

function initGlobalSearch() {
  const input = document.getElementById("minSearch");
  const panel = document.getElementById("minSearchResults");
  const wrap = document.getElementById("minSearchWrap");
  if (!input || !panel || !wrap) return;

  let hits = [];
  let activeIdx = -1;

  function isPanelOpen() {
    return Boolean(panel.open);
  }

  function openPanel() {
    if (!panel.open) panel.open = true;
    input.setAttribute("aria-expanded", "true");
  }

  function closePanel({ clear = false } = {}) {
    if (panel.open) panel.open = false;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeIdx = -1;
    if (clear) {
      hits = [];
      clearNode(panel);
    }
  }

  function highlightActive() {
    const items = panel.querySelectorAll(".min-search-item");
    let activeId = "";
    items.forEach((btn, i) => {
      const sel = i === activeIdx;
      btn.setAttribute("aria-selected", sel ? "true" : "false");
      if (sel) {
        activeId = btn.id || "";
        btn.scrollIntoView({ block: "nearest" });
      }
    });
    if (activeId) input.setAttribute("aria-activedescendant", activeId);
    else input.removeAttribute("aria-activedescendant");
  }

  function choose(idx) {
    const item = hits[idx];
    if (!item) return;
    closePanel({ clear: true });
    input.value = "";
    navigateTo("#/op/" + encodeURIComponent(item.id));
  }

  function makeOptionButton(item, idx, metaText) {
    return el(
      "button",
      {
        id: `minSearchOpt_${idx}`,
        type: "button",
        tabindex: "-1",
        className: "min-search-item",
        role: "option",
        "aria-selected": idx === 0 ? "true" : "false",
        onMousedown: (e) => {
          e.preventDefault();
          choose(idx);
        },
        onClick: (e) => {
          e.preventDefault();
          choose(idx);
        },
      },
      el("span", null, item.bilingualName || item.name),
      el("span", { className: "min-search-meta" }, metaText)
    );
  }

  function renderQuickSuggestions() {
    const recentIds = getValidRecentIds().slice(0, 6);
    const recentSet = new Set(recentIds);
    const favIds = getValidFavoriteIds().filter((id) => !recentSet.has(id)).slice(0, 6);

    hits = [];
    clearNode(panel);
    if (!recentIds.length && !favIds.length) {
      closePanel();
      return;
    }

    let idx = 0;
    if (recentIds.length) {
      panel.append(el("div", { className: "min-search-group-label" }, L("最近使用", "Recent Ops")));
      for (const id of recentIds) {
        const op = engine.getOp(id);
        if (!op) continue;
        const entry = { id, name: engine.opName(op), bilingualName: engine.opNameBi(op) };
        hits.push(entry);
        panel.append(makeOptionButton(entry, idx++, `${L("最近", "Recent")} · ${id}`));
      }
    }
    if (favIds.length) {
      panel.append(el("div", { className: "min-search-group-label" }, L("收藏夹", "Favorites")));
      for (const id of favIds) {
        const op = engine.getOp(id);
        if (!op) continue;
        const entry = { id, name: engine.opName(op), bilingualName: engine.opNameBi(op) };
        hits.push(entry);
        panel.append(makeOptionButton(entry, idx++, `${L("收藏", "Fav")} · ${id}`));
      }
    }

    if (!hits.length) {
      closePanel();
      return;
    }
    activeIdx = 0;
    openPanel();
    highlightActive();
  }

  function renderHits(query) {
    const q = query.trim();
    if (!q) {
      renderQuickSuggestions();
      return;
    }
    hits = engine.searchOps(q, { limit: 30 });
    clearNode(panel);
    if (!hits.length) {
      panel.append(el("div", { className: "min-search-group-label" }, L("未找到匹配算法", "No matching operations")));
      openPanel();
      activeIdx = -1;
      input.removeAttribute("aria-activedescendant");
      return;
    }
    activeIdx = 0;
    hits.forEach((item, idx) => {
      panel.append(makeOptionButton(item, idx, `${item.catName} · ${item.id}`));
    });
    openPanel();
    highlightActive();
  }

  input.addEventListener("input", () => renderHits(input.value));
  input.addEventListener("focus", () => {
    renderHits(input.value);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      if (!isPanelOpen()) renderHits(input.value);
      if (!hits.length) return;
      e.preventDefault();
      activeIdx = (activeIdx + 1) % hits.length;
      highlightActive();
    } else if (e.key === "ArrowUp") {
      if (!isPanelOpen()) renderHits(input.value);
      if (!hits.length) return;
      e.preventDefault();
      activeIdx = (activeIdx - 1 + hits.length) % hits.length;
      highlightActive();
    } else if (e.key === "Home" && hits.length && isPanelOpen()) {
      e.preventDefault();
      activeIdx = 0;
      highlightActive();
    } else if (e.key === "End" && hits.length && isPanelOpen()) {
      e.preventDefault();
      activeIdx = hits.length - 1;
      highlightActive();
    } else if (e.key === "Enter") {
      if (isPanelOpen() && hits.length) {
        e.preventDefault();
        choose(activeIdx >= 0 ? activeIdx : 0);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closePanel({ clear: true });
      input.blur();
    }
  });

  document.addEventListener("pointerdown", (e) => {
    if (!wrap.contains(e.target)) closePanel();
  });

  // Global keyboard shortcuts:
  // - Ctrl+K / Cmd+K or `/` (outside inputs): focus quick search & select text
  // - Ctrl+Enter / Cmd+Enter: run active view's primary action
  // - Alt+C: copy active view's output
  // - Alt+S: move output -> input on Op/Recipe view
  // - Escape: close active dialog or blur search & clear dropdown
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (isModalDialogOpen()) return; // Native modal <dialog> handles Escape via cancel event
      if (isPanelOpen() || document.activeElement === input) {
        e.preventDefault();
        closePanel({ clear: true });
        if (document.activeElement === input) input.blur();
        return;
      }
      const openDlg = document.querySelector("dialog[open]");
      if (openDlg) {
        e.preventDefault();
        try { openDlg.close("cancel"); } catch { openDlg.open = false; }
      }
      return;
    }

    if (isModalDialogOpen()) return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === "k" || e.key === "K" || e.code === "KeyK")) {
      e.preventDefault();
      input.focus();
      input.select();
      renderHits(input.value);
      return;
    }

    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const ae = document.activeElement;
      const tag = ae ? ae.tagName : "";
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT" && !(ae && ae.isContentEditable)) {
        e.preventDefault();
        input.focus();
        input.select();
        renderHits(input.value);
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key === "Enter") {
      if (typeof state.primaryAction === "function") {
        e.preventDefault();
        state.primaryAction();
      }
      return;
    }

    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "c" || e.key === "C" || e.code === "KeyC")) {
      if (typeof state.copyOutputAction === "function") {
        e.preventDefault();
        state.copyOutputAction();
      }
      return;
    }

    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "s" || e.key === "S" || e.code === "KeyS")) {
      if (typeof state.swapAction === "function") {
        e.preventDefault();
        state.swapAction();
      }
    }
  });
}

// ============================================================
// Left Sidebar (Favorites + All 1,030+ Ops via native <details>)
// ============================================================
function renderSidebar() {
  const nav = document.getElementById("minSidebarNav");
  if (!nav) return;
  clearNode(nav);

  const filterRaw = state.navFilter.trim().toLowerCase();
  const activeOp = state.view === "op" ? state.opId : null;

  // 1. Recent Ops <details>
  const recentIds = getValidRecentIds();
  const recentDetails = el("details", { id: "navRecent", open: recentIds.length > 0 && !filterRaw });
  recentDetails.append(el("summary", null, `${L("最近使用", "Recent")} (${recentIds.length})`));
  if (!recentIds.length) {
    recentDetails.append(el("p", null, el("small", null, L("打开任意算法后自动记录最近使用。", "Recently opened ops appear here."))));
  } else {
    const ul = el("ul");
    for (const id of recentIds) {
      const op = engine.getOp(id);
      if (!op) continue;
      const name = engine.opName(op);
      if (filterRaw && !name.toLowerCase().includes(filterRaw) && !id.toLowerCase().includes(filterRaw)) continue;
      const a = el(
        "a",
        {
          href: "#/op/" + encodeURIComponent(id),
          "aria-current": activeOp === id ? "page" : null,
          title: id,
        },
        name
      );
      ul.append(el("li", null, a));
    }
    recentDetails.append(
      ul,
      el("div", { className: "min-row" },
        el("button", { type: "button", onClick: () => clearRecentOps() }, L("清空最近", "Clear Recent"))
      )
    );
  }
  nav.append(recentDetails);

  // 2. Favorites <details>
  const favIds = getValidFavoriteIds();
  const favDetails = el("details", { id: "navFavs", open: favIds.length > 0 && !filterRaw });
  favDetails.append(el("summary", null, `${L("收藏夹", "Favorites")} (${favIds.length})`));
  if (!favIds.length) {
    favDetails.append(el("p", null, el("small", null, L("暂无收藏，可在算法页点击「收藏」。", "No favorites yet."))));
  } else {
    const ul = el("ul");
    for (const id of favIds) {
      const op = engine.getOp(id);
      if (!op) continue;
      const name = engine.opName(op);
      if (filterRaw && !name.toLowerCase().includes(filterRaw) && !id.toLowerCase().includes(filterRaw)) continue;
      const a = el(
        "a",
        {
          href: "#/op/" + encodeURIComponent(id),
          "aria-current": activeOp === id ? "page" : null,
          title: id,
        },
        name
      );
      ul.append(el("li", null, a));
    }
    favDetails.append(ul);
  }
  nav.append(favDetails);

  // 3. Category tree from engine.getCatalogTree()
  const tree = engine.getCatalogTree();
  let matchedTotal = 0;

  for (const cat of tree) {
    const ops = filterRaw
      ? cat.ops.filter((o) =>
          o.name.toLowerCase().includes(filterRaw) ||
          o.id.toLowerCase().includes(filterRaw) ||
          cat.name.toLowerCase().includes(filterRaw)
        )
      : cat.ops;

    if (filterRaw && ops.length === 0) continue;
    matchedTotal += ops.length;

    const containsActive = Boolean(activeOp && ops.some((o) => o.id === activeOp));
    const shouldOpen = Boolean(filterRaw || containsActive || state.navExpanded.has(cat.id));

    const det = el("details", { open: shouldOpen });
    det.append(el("summary", null, `${cat.name} (${ops.length})`));

    let populated = false;
    const populateList = () => {
      if (populated) return;
      populated = true;
      const ul = el("ul");
      for (const o of ops) {
        const label = o.requiresBridge ? `${o.name} [${L("桥", "Bridge")}]` : o.name;
        const a = el(
          "a",
          {
            href: "#/op/" + encodeURIComponent(o.id),
            "aria-current": activeOp === o.id ? "page" : null,
            title: o.id,
          },
          label
        );
        ul.append(el("li", null, a));
      }
      det.append(ul);
    };

    if (shouldOpen) populateList();
    det.addEventListener("toggle", () => {
      if (det.open) {
        state.navExpanded.add(cat.id);
        populateList();
      } else {
        state.navExpanded.delete(cat.id);
      }
    });

    nav.append(det);
  }

  if (filterRaw && matchedTotal === 0) {
    nav.append(el("p", null, L("没有匹配的分类或算法。", "No matching categories or operations.")));
  }
}

// ============================================================
// View 1: #/home (首页 · 一把梭)
// ============================================================
function renderHomeView(main) {
  const savedCfg = engine.smart.loadLastConfig("text");
  if (savedCfg && savedCfg.level && ["fast", "normal", "enhanced", "extreme", "max"].includes(savedCfg.level)) {
    state.homeStrength = savedCfg.level;
  }

  main.append(
    el("h1", null, L("首页 · 一把梭智能解码", "Home · Smart Auto-Decode")),
    el("p", null, L(
      "粘贴密文/编码串或拖入文件，自动识别并尝试解码。快捷键 Ctrl+Enter 立即执行。",
      "Paste ciphertext/encoded text or drop a file to detect and decode automatically. Press Ctrl+Enter to run."
    ))
  );

  const inputTa = el("textarea", {
    id: "homeInput",
    rows: "6",
    spellcheck: "false",
    placeholder: L("在此粘贴待解码文本、Flag 密文或拖拽文件到此处...", "Paste ciphertext / encoded string here, or drop a file..."),
    value: state.homeInput,
    onInput: () => {
      state.homeInput = inputTa.value;
    },
  });

  const fileInput = el("input", {
    id: "homeFile",
    type: "file",
    onChange: async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      state.homeFile = await readFileEntry(f);
      updateFileStatus();
    },
  });

  const fileOut = el("output", { id: "homeFileStatus" });
  const btnClearFile = el("button", {
    type: "button",
    onClick: () => {
      state.homeFile = null;
      state.homeFileReport = null;
      fileInput.value = "";
      updateFileStatus();
    },
  }, L("清除文件", "Clear File"));

  function updateFileStatus() {
    if (state.homeFile) {
      fileOut.textContent = `${L("已载入文件", "Loaded file")}: ${state.homeFile.name} (${fmtBytes(state.homeFile.size)}, ${state.homeFile.mime})`;
      btnClearFile.disabled = false;
    } else {
      fileOut.textContent = L("当前为文本模式（未选择文件）", "Text mode (no file selected)");
      btnClearFile.disabled = true;
    }
  }
  updateFileStatus();

  // Drag & drop support
  const inputFieldset = el("fieldset", null, el("legend", null, L("输入（文本 / 文件）", "Input (Text / File)")));
  inputFieldset.addEventListener("dragover", (e) => { e.preventDefault(); });
  inputFieldset.addEventListener("drop", async (e) => {
    e.preventDefault();
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) {
      state.homeFile = await readFileEntry(f);
      updateFileStatus();
      runHomeAction();
    }
  });

  // CTF quick samples
  const samples = [
    { label: L("Base64 样例", "Base64"), text: "ZmxhZ3tlYmNyeXB0b19taW5pbWFsX25hdGl2ZX0=" },
    { label: L("Hex 样例", "Hex"), text: "666c61677b6865785f717569636b5f746573747d" },
    { label: L("凯撒 ROT13", "ROT13"), text: "synt{pnrfne_ebg13_qrpbqr}" },
    { label: L("摩尔斯电码", "Morse"), text: "..-. .-.. .- --. / .... . .-.. .-.. ---" },
    { label: L("URL 编码", "URL"), text: "flag%7Burl_decode_works%7D" },
    { label: L("双层 Base64", "Double B64"), text: btoa(btoa("flag{double_base64_ok}")) },
  ];
  const sampleRow = el("div", { className: "min-row" }, el("span", null, L("CTF 快速样例：", "CTF Samples:")));
  for (const s of samples) {
    sampleRow.append(el("button", {
      type: "button",
      onClick: () => {
        state.homeFile = null;
        fileInput.value = "";
        updateFileStatus();
        state.homeInput = s.text;
        inputTa.value = s.text;
        runHomeAction();
      },
    }, s.label));
  }

  inputFieldset.append(
    inputTa,
    el("div", { className: "min-row" }, el("label", null, L("选择文件：", "File: "), fileInput), btnClearFile, fileOut),
    sampleRow
  );
  main.append(inputFieldset);

  // Decode controls
  const strengthSel = el("select", {
    id: "homeStrength",
    onChange: () => {
      state.homeStrength = strengthSel.value;
      engine.smart.saveLastConfig({ level: state.homeStrength, customIds: [] }, "text");
    },
  },
    el("option", { value: "fast" }, L("快速 (fast · 秒解)", "Fast (Tier 1)")),
    el("option", { value: "normal" }, L("默认 (normal · 平衡)", "Normal (Balanced)")),
    el("option", { value: "enhanced" }, L("增强 (enhanced · 2层链)", "Enhanced (2-layer)")),
    el("option", { value: "extreme" }, L("极强 (extreme · 3层+暴力)", "Extreme (3-layer + Brute)")),
    el("option", { value: "max" }, L("最强 (max · 全量)", "Max (Full)"))
  );
  strengthSel.value = state.homeStrength;

  const cribIn = el("input", {
    id: "homeCrib",
    type: "text",
    value: state.homeCrib,
    placeholder: L("Crib 关键词，如 flag{", "Crib literal, e.g. flag{"),
    onInput: () => { state.homeCrib = cribIn.value; },
  });

  const keyIn = el("input", {
    id: "homeKey",
    type: "text",
    value: state.homeKey,
    placeholder: L("可选密钥 (AES/SM4/RC4/XOR)", "Optional key (AES/SM4/RC4/XOR)"),
    onInput: () => { state.homeKey = keyIn.value; },
  });

  const btnRun = el("button", { type: "button", id: "homeRun", onClick: () => runHomeAction() }, L("一键解码 (Ctrl+Enter)", "Smart Decode (Ctrl+Enter)"));
  const btnPause = el("button", {
    type: "button",
    id: "homePause",
    disabled: true,
    onClick: () => {
      if (!state.homeRunning) return;
      if (state.homePaused) {
        engine.smart.resumeMagic();
        state.homePaused = false;
        btnPause.textContent = L("暂停", "Pause");
        statusOut.textContent = L("已恢复解码...", "Resumed...");
      } else {
        engine.smart.pauseMagic();
        state.homePaused = true;
        btnPause.textContent = L("继续", "Resume");
        statusOut.textContent = L("已暂停（可点继续或取消）", "Paused (click Resume or Cancel)");
      }
    },
  }, L("暂停", "Pause"));
  const btnCancel = el("button", {
    type: "button",
    id: "homeCancel",
    disabled: true,
    onClick: () => {
      engine.smart.cancelMagic();
      state.homeRunning = false;
      state.homePaused = false;
      setBusy(false);
      statusOut.textContent = L("已取消解码任务。", "Decoding cancelled.");
    },
  }, L("取消", "Cancel"));
  const btnClear = el("button", {
    type: "button",
    onClick: () => {
      engine.smart.cancelMagic();
      state.homeInput = "";
      state.homeFile = null;
      state.homeResults = [];
      state.homeFileReport = null;
      inputTa.value = "";
      fileInput.value = "";
      updateFileStatus();
      clearNode(resultsHost);
      statusOut.textContent = L("已清空。", "Cleared.");
    },
  }, L("清空", "Clear"));

  const prog = el("progress", { id: "homeProgress", className: "min-progress", max: "100", value: "0", hidden: true });
  const statusOut = el("output", { id: "homeStatus" });

  main.append(
    el("fieldset", null,
      el("legend", null, L("解码配置与执行", "Decode Controls")),
      el("div", { className: "min-row" },
        el("label", { className: "min-inline-label" }, L("强度：", "Strength:"), strengthSel),
        el("label", { className: "min-inline-label" }, L("Crib：", "Crib:"), cribIn),
        el("label", { className: "min-inline-label" }, L("密钥：", "Key:"), keyIn)
      ),
      el("div", { className: "min-actions" }, btnRun, btnPause, btnCancel, btnClear),
      el("div", { className: "min-row" }, prog, statusOut)
    )
  );

  const resultsHost = el("div", { id: "homeResults" });
  main.append(resultsHost);

  function setBusy(busy) {
    state.homeRunning = busy;
    btnRun.disabled = busy;
    btnPause.disabled = !busy;
    btnCancel.disabled = !busy;
    prog.hidden = !busy;
    if (!busy) {
      state.homePaused = false;
      btnPause.textContent = L("暂停", "Pause");
    }
  }

  function renderTextCandidates(cands, isFinal) {
    clearNode(resultsHost);
    const fs = el("fieldset", null,
      el("legend", null, L(
        `解码候选结果（${cands.length} 条${isFinal ? "" : " · 流式更新中"}）`,
        `Decode Candidates (${cands.length}${isFinal ? "" : " · streaming"})`
      ))
    );
    if (!cands.length) {
      fs.append(el("p", null, L("暂未识别出更高置信度解码结果，可尝试提高强度档位或提供密钥/Crib。", "No high-confidence candidates found. Try a higher strength preset or provide a key/crib.")));
      resultsHost.append(fs);
      return;
    }

    const tbody = el("tbody");
    const showList = cands.slice(0, 60);
    showList.forEach((c, idx) => {
      const pct = `${Math.round((Number(c.confidence) || 0) * 100)}%`;
      const badges = [];
      if (c.matchesCrib) badges.push("[CRIB]");
      const chainText = Array.isArray(c.chain) ? c.chain.join(" -> ") : String(c.opId || "");
      const preview = String(c.result ?? "");
      const shown = preview.length > 400 ? preview.slice(0, 400) + ` ... (${preview.length} chars)` : preview;
      const primaryOpId = (c.steps && c.steps[0] && c.steps[0].opId) || c.opId || "";
      const primaryParams = (c.steps && c.steps[0] && c.steps[0].params) || c.params || {};

      const actionWrap = el("div", { className: "min-row" },
        el("button", {
          type: "button",
          onClick: () => copyText(preview, statusOut),
        }, L("复制", "Copy")),
        primaryOpId && engine.getOp(primaryOpId) ? el("button", {
          type: "button",
          onClick: () => {
            navigateTo("#/op/" + encodeURIComponent(primaryOpId), {
              opId: primaryOpId,
              input: state.homeInput,
              dir: "decode",
              params: primaryParams,
              autoRun: true,
            });
          },
        }, L("在算法页打开", "Open in Op")) : null,
        el("button", {
          type: "button",
          onClick: () => {
            state.homeFile = null;
            state.homeInput = preview;
            inputTa.value = preview;
            runHomeAction();
          },
        }, L("继续钻取", "Drill Down"))
      );

      tbody.append(el("tr", null,
        el("td", null, String(idx + 1)),
        el("td", null, `${pct}${badges.length ? " " + badges.join(" ") : ""}`),
        el("td", null, el("code", null, chainText)),
        el("td", null, el("pre", { className: "min-cell-pre" }, shown)),
        el("td", null, actionWrap)
      ));
    });

    const table = el("table", { className: "min-table" },
      el("thead", null, el("tr", null,
        el("th", null, "#"),
        el("th", null, L("置信度", "Conf")),
        el("th", null, L("解码链路", "Chain")),
        el("th", null, L("解码输出", "Output")),
        el("th", null, L("操作", "Actions"))
      )),
      tbody
    );
    fs.append(el("div", { className: "min-table-wrap" }, table));
    resultsHost.append(fs);
  }

  function renderFileReport(report) {
    clearNode(resultsHost);
    const fs = el("fieldset", null, el("legend", null, L("文件自动分析报告", "File Analysis Report")));
    fs.append(el("p", null,
      `${L("文件", "File")}: ${report.name} | ${fmtBytes(report.size)} | MIME: ${report.mime || "unknown"} | ${L("扩展名一致", "Ext Match")}: ${report.extConsistent ? L("是", "Yes") : L("否", "No")}`
    ));
    const sections = Array.isArray(report.sections) ? report.sections : [];
    if (!sections.length) {
      fs.append(el("p", null, L("未检出显著异常区段。", "No notable sections detected.")));
    } else {
      for (const sec of sections) {
        const tag = sec.level === "alert" ? "[ALERT]" : sec.level === "warn" ? "[WARN]" : "[INFO]";
        const det = el("details", { open: sec.level === "alert" || sec.level === "warn" },
          el("summary", null, `${tag} ${sec.title || sec.id}`),
          el("pre", null, String(sec.body || "")),
          el("div", { className: "min-row" },
            el("button", { type: "button", onClick: () => copyText(sec.body || "", statusOut) }, L("复制区段", "Copy Section"))
          )
        );
        fs.append(det);
      }
    }
    resultsHost.append(fs);
  }

  async function runHomeAction() {
    if (state.homeFile) {
      setBusy(true);
      prog.value = 30;
      statusOut.textContent = L("正在分析文件...", "Analyzing file...");
      try {
        const mod = await engine.smart.loadFileAnalysis();
        const report = await mod.analyzeFile(state.homeFile.bytes, state.homeFile.name);
        if (!resultsHost.isConnected) return;
        state.homeFileReport = report;
        prog.value = 100;
        statusOut.textContent = L(
          `文件分析完成：共 ${report.sections ? report.sections.length : 0} 个报告区段。`,
          `File analysis complete: ${report.sections ? report.sections.length : 0} sections.`
        );
        renderFileReport(report);
      } catch (err) {
        if (!resultsHost.isConnected) return;
        statusOut.textContent = `${L("文件分析失败", "File analysis failed")}: ${err?.message || String(err)}`;
      } finally {
        if (resultsHost.isConnected) setBusy(false);
        else state.homeRunning = false;
      }
      return;
    }

    const text = inputTa.value;
    state.homeInput = text;
    if (!text.trim()) {
      statusOut.textContent = L("请输入待解码文本或选择一个文件。", "Please enter text or select a file.");
      return;
    }

    const cfg = engine.smart.resolveDecodeConfig({ level: state.homeStrength, scope: "text" });
    // Main thread keeps ops as lazy stubs; only forward an allowOps whitelist when all ops are hydrated,
    // otherwise magicWorker evaluates its full candidate pool bounded by cfg.magic's strength preset.
    const hasLazyStubs = engine.OPS.some((o) => o && o.__stub);
    const allowOps = (!hasLazyStubs && cfg.allowOps) ? Array.from(cfg.allowOps) : null;
    const targetCfg = typeof engine.smart.loadTargetConfig === "function" ? engine.smart.loadTargetConfig() : null;
    const opts = {
      ...cfg.magic,
      ...(targetCfg && targetCfg.targets ? { targets: targetCfg.targets } : {}),
      allowOps,
      crib: state.homeCrib.trim() || null,
      key: state.homeKey.trim() || null,
      onProgress: (p) => {
        if (!p || !resultsHost.isConnected) return;
        const pct = Number.isFinite(p.percent) ? Math.max(0, Math.min(100, Math.round(p.percent))) : 0;
        prog.value = pct;
        statusOut.textContent = `${L("解码中", "Decoding")} [${p.phase || ""}] ${pct}% ${p.label ? "· " + p.label : ""}`;
      },
      onPartial: (parts) => {
        if (!resultsHost.isConnected) return;
        if (Array.isArray(parts) && parts.length) {
          state.homeResults = parts;
          renderTextCandidates(parts, false);
        }
      },
    };

    setBusy(true);
    prog.value = 5;
    statusOut.textContent = L("正在启动智能解码引擎...", "Starting smart decoder...");
    const t0 = performance.now();
    try {
      const cands = await engine.smart.runMagic(text, opts);
      if (!resultsHost.isConnected) return;
      state.homeResults = Array.isArray(cands) ? cands : [];
      const ms = Math.round((performance.now() - t0) * 10) / 10;
      statusOut.textContent = L(
        `解码完成：共 ${state.homeResults.length} 条候选（耗时 ${ms} ms）。`,
        `Done: ${state.homeResults.length} candidates (${ms} ms).`
      );
      renderTextCandidates(state.homeResults, true);
    } catch (err) {
      if (err && err.cancelled) return;
      if (!resultsHost.isConnected) return;
      statusOut.textContent = `${L("解码出错", "Decode error")}: ${err?.message || String(err)}`;
    } finally {
      if (resultsHost.isConnected) setBusy(false);
      else state.homeRunning = false;
    }
  }

  state.primaryAction = runHomeAction;
  state.copyOutputAction = () => {
    if (state.homeFileReport && Array.isArray(state.homeFileReport.sections) && state.homeFileReport.sections.length) {
      const text = state.homeFileReport.sections.map((s) => `## ${s.title || s.id}\n${s.body || ""}`).join("\n\n");
      copyText(text, statusOut);
      return;
    }
    if (state.homeResults && state.homeResults.length) {
      copyText(String(state.homeResults[0].result ?? ""), statusOut);
      return;
    }
    statusOut.textContent = L("当前无可复制的解码结果。", "No decode output to copy yet.");
  };

  // Restore cached results on revisit
  if (state.homeFileReport && state.homeFile) {
    renderFileReport(state.homeFileReport);
  } else if (state.homeResults.length) {
    renderTextCandidates(state.homeResults, true);
  }
}

// ============================================================
// View 2: #/op/<id> (全量 1,030+ 算法通用工作台)
// ============================================================
function buildOpCsvSchema(spec, currentDir) {
  const dirOptions = spec.directions.map((d) => d.direction);
  const cols = [
    { key: "taskId", type: "text", required: true, sample: "task-1" },
    { key: "opId", type: "text", required: true, sample: spec.id },
    { key: "direction", type: "enum", options: dirOptions, sample: currentDir || spec.defaultDir },
    { key: "inputKind", type: "enum", options: ["text", "bytes"], sample: "text" },
    { key: "input", type: "text", sample: "hello" },
    { key: "encoding", type: "text", sample: "" },
  ];
  for (const p of spec.params) {
    if (p.hiddenByIoView || p.sensitive) continue;
    if (p.type === "select" && Array.isArray(p.options) && p.options.length) {
      const opts = p.options.map((o) => String(o.value));
      const def = opts.includes(String(p.default)) ? String(p.default) : opts[0];
      if (opts.includes("")) {
        cols.push({ key: "param." + p.key, type: "text", default: def, sample: def });
      } else {
        cols.push({ key: "param." + p.key, type: "enum", options: opts, default: def, sample: def });
      }
    } else if (p.type === "bool" || p.type === "checkbox") {
      const def = Boolean(p.default);
      cols.push({ key: "param." + p.key, type: "bool", default: def, sample: String(def) });
    } else if (p.type === "number") {
      const def = Number.isFinite(Number(p.default)) ? Number(p.default) : 0;
      cols.push({ key: "param." + p.key, type: "number", default: def, sample: String(def) });
    } else {
      const def = p.default != null ? String(p.default) : "";
      cols.push({ key: "param." + p.key, type: "text", default: def, sample: def });
    }
  }
  return { columns: cols };
}

function renderParamControl(p, paramValues, onChange, idPrefix = "param_") {
  const wrap = el("div", { className: p.type === "textarea" ? "min-field min-field-wide" : "min-field" });
  const inputId = idPrefix + p.key;

  if (p.type === "bool" || p.type === "checkbox") {
    const cb = el("input", {
      id: inputId,
      type: "checkbox",
      checked: Boolean(paramValues[p.key]),
      onChange: () => {
        paramValues[p.key] = cb.checked;
        if (onChange) onChange();
      },
    });
    wrap.append(el("label", { className: "min-inline-label", for: inputId }, cb, p.resolvedLabel || p.label || p.key));
    return wrap;
  }

  wrap.append(el("label", { for: inputId }, p.resolvedLabel || p.label || p.key));

  if (p.type === "select" && Array.isArray(p.options)) {
    const sel = el("select", {
      id: inputId,
      onChange: () => {
        paramValues[p.key] = sel.value;
        if (onChange) onChange();
      },
    });
    for (const o of p.options) {
      const opt = el("option", { value: String(o.value) }, String(o.label ?? o.value));
      if (String(paramValues[p.key] ?? p.default ?? "") === String(o.value)) opt.selected = true;
      sel.append(opt);
    }
    wrap.append(sel);
    return wrap;
  }

  if (p.type === "textarea") {
    const ta = el("textarea", {
      id: inputId,
      rows: String(p.rows || 3),
      spellcheck: "false",
      placeholder: p.placeholder || "",
      value: String(paramValues[p.key] ?? ""),
      onInput: () => {
        paramValues[p.key] = ta.value;
        if (onChange) onChange();
      },
    });
    wrap.append(ta);
    if (p.acceptFile) {
      const fileLoad = el("input", {
        type: "file",
        onChange: async () => {
          const f = fileLoad.files && fileLoad.files[0];
          if (!f) return;
          const text = await f.text();
          ta.value = text;
          paramValues[p.key] = text;
          if (onChange) onChange();
        },
      });
      wrap.append(el("label", { className: "min-inline-label" }, L("从文件载入：", "Load file:"), fileLoad));
    }
    return wrap;
  }

  if (p.sensitive) {
    const inp = el("input", {
      id: inputId,
      type: "password",
      autocomplete: "off",
      spellcheck: "false",
      placeholder: p.placeholder || "",
      value: String(paramValues[p.key] ?? ""),
      onInput: () => {
        paramValues[p.key] = inp.value;
        if (onChange) onChange();
      },
    });
    const showCb = el("input", {
      type: "checkbox",
      onChange: () => {
        inp.type = showCb.checked ? "text" : "password";
      },
    });
    wrap.append(
      el("div", { className: "min-password-row" },
        inp,
        el("label", { className: "min-inline-label" }, showCb, L("显示", "Show"))
      )
    );
    return wrap;
  }

  if (p.type === "number") {
    const inp = el("input", {
      id: inputId,
      type: "number",
      min: p.min != null ? String(p.min) : null,
      max: p.max != null ? String(p.max) : null,
      step: p.step != null ? String(p.step) : "any",
      placeholder: p.placeholder || "",
      value: paramValues[p.key] != null ? String(paramValues[p.key]) : "",
      onInput: () => {
        paramValues[p.key] = inp.value === "" ? "" : Number(inp.value);
        if (onChange) onChange();
      },
    });
    wrap.append(inp);
    return wrap;
  }

  const inp = el("input", {
    id: inputId,
    type: "text",
    spellcheck: "false",
    placeholder: p.placeholder || "",
    value: String(paramValues[p.key] ?? ""),
    onInput: () => {
      paramValues[p.key] = inp.value;
      if (onChange) onChange();
    },
  });
  wrap.append(inp);
  return wrap;
}

async function renderOpView(main, rawOpId, isStale = () => false) {
  main.append(el("p", null, L("正在加载算法模块...", "Loading operation module...")));

  try {
    await engine.ensureOp(rawOpId);
  } catch { /* getOpViewSpec handles missing op cleanly */ }

  if (isStale()) return;
  const spec = engine.getOpViewSpec(rawOpId);
  clearNode(main);

  if (!spec) {
    main.append(
      el("h1", null, L("未找到算法", "Operation Not Found")),
      el("p", null, `${L("未知算法 ID：", "Unknown operation ID: ")} ${rawOpId}`),
      el("div", { className: "min-actions" },
        el("a", { href: "#/all" }, L("查看全部算法", "Browse All Operations")),
        el("a", { href: "#/home" }, L("返回首页一把梭", "Back to Home"))
      )
    );
    return;
  }

  // Track recently used op (updates Quick-Jump + sidebar without disturbing main focus)
  recordRecentOp(spec.id);

  // Consume matching pendingDraft if any
  let draft = null;
  if (state.pendingDraft && state.pendingDraft.opId === spec.id) {
    draft = state.pendingDraft;
    state.pendingDraft = null;
  }

  let currentDir = draft && draft.dir && spec.directions.some((d) => d.direction === draft.dir)
    ? draft.dir
    : spec.defaultDir;
  const paramValues = { ...spec.defaultParams, ...(draft && draft.params ? draft.params : {}) };
  let inputFile = null;
  let lastResult = null;
  let inputView = (draft && draft.inputView) || "text";
  let inputCharset = "auto";
  let outputView = "text";
  let autoRun = !(spec.isExplicitRun || spec.isLazyRun);
  let liveTimer = null;
  let execSeq = 0;

  function scheduleLiveRun() {
    if (!autoRun) return;
    if (liveTimer) clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      liveTimer = null;
      if (!ioInTa.isConnected) return;
      if (ioInTa.value.length > 0 || inputFile) executeCurrent({ live: true });
    }, 120);
  }

  state.activeCleanup = () => {
    if (liveTimer) {
      clearTimeout(liveTimer);
      liveTimer = null;
    }
    execSeq++;
  };

  // Header & metadata
  const isFav = state.favorites.has(spec.id);
  const btnFav = el("button", {
    type: "button",
    onClick: () => {
      const added = toggleFavorite(spec.id);
      btnFav.textContent = added ? L("已收藏", "Favorited") : L("收藏", "Favorite");
    },
  }, isFav ? L("已收藏", "Favorited") : L("收藏", "Favorite"));

  main.append(
    el("div", { className: "min-row" },
      el("h1", null, spec.bilingualName || spec.name),
      el("code", null, spec.id),
      btnFav,
      el("a", {
        href: "#/all",
        onClick: () => { state.allCat = spec.cat; state.allQuery = ""; },
      }, `${L("分类", "Category")}: ${spec.catName}`)
    )
  );

  if (spec.desc) main.append(el("p", null, spec.desc));
  if (spec.tags && spec.tags.length) {
    main.append(el("p", null, el("small", null, `${L("标签", "Tags")}: ${spec.tags.join(" · ")}`)));
  }

  const notices = [];
  if (spec.requiresBridge) notices.push(L("[提示] 此算法依赖本地桥服务（需运行本地服务后执行）。", "[Notice] Requires local bridge service."));
  if (spec.isSecretOutput) notices.push(L("[安全] 输出包含敏感密钥材料，导出报告时将自动脱敏。", "[Security] Output contains sensitive key material and is auto-redacted in reports."));
  if (spec.isExplicitRun && spec.explicitRunHint) notices.push(`[${L("提示", "Hint")}] ${spec.explicitRunHint}`);
  for (const n of notices) main.append(el("p", null, el("strong", null, n)));

  // Family switcher
  if (spec.familyMembers && spec.familyMembers.length > 1) {
    const famSel = el("select", {
      id: "opFamilySelect",
      onChange: () => {
        if (famSel.value && famSel.value !== spec.id) {
          navigateTo("#/op/" + encodeURIComponent(famSel.value));
        }
      },
    });
    for (const m of spec.familyMembers) {
      const opt = el("option", { value: m.id }, `${m.name} (${m.familyLabel || m.id})`);
      if (m.id === spec.id) opt.selected = true;
      famSel.append(opt);
    }
    main.append(el("div", { className: "min-row" },
      el("label", { className: "min-inline-label", for: "opFamilySelect" },
        `${L("算法族切换", "Algorithm Family")} (${spec.familyName || spec.family}):`,
        famSel
      )
    ));
  }

  // Direction radio group (native <input type="radio">)
  const dirFs = el("fieldset", null, el("legend", null, L("操作方向", "Direction")));
  const dirRow = el("div", { className: "min-row" });
  for (const d of spec.directions) {
    const r = el("input", {
      type: "radio",
      name: "opDir",
      value: d.direction,
      checked: d.direction === currentDir,
      onChange: () => {
        if (!r.checked) return;
        currentDir = d.direction;
        renderParams();
        updateExecButtonLabel();
        scheduleLiveRun();
      },
    });
    dirRow.append(el("label", { className: "min-inline-label" }, r, `${d.label} (${d.direction})`));
  }
  dirFs.append(dirRow);
  main.append(dirFs);

  // Parameters fieldset
  const paramsFs = el("fieldset", null, el("legend", null, L("参数配置", "Parameters")));
  const paramsGrid = el("div", { className: "min-param-grid" });
  const btnResetParams = el("button", {
    type: "button",
    onClick: () => {
      Object.assign(paramValues, spec.defaultParams);
      renderParams();
      scheduleLiveRun();
    },
  }, L("重置默认参数", "Reset Defaults"));

  function renderParams() {
    clearNode(paramsGrid);
    const visible = spec.params.filter((p) => !p.hiddenByIoView && (!p.dir || p.dir === currentDir));
    if (!visible.length) {
      paramsFs.hidden = true;
      return;
    }
    paramsFs.hidden = false;
    for (const p of visible) {
      paramsGrid.append(renderParamControl(p, paramValues, scheduleLiveRun));
    }
  }
  paramsFs.append(paramsGrid, el("div", { className: "min-row" }, btnResetParams));
  main.append(paramsFs);
  renderParams();

  // Dual-pane IO
  const inViewOpts = [...new Set([...engine.io.VIEWS, ...(spec.extraInputViews || [])])];
  const outViewOpts = [...new Set([...engine.io.VIEWS, ...(spec.extraOutputViews || [])])];

  const ioInViewSel = el("select", {
    id: "ioInView",
    onChange: () => {
      inputView = ioInViewSel.value;
      scheduleLiveRun();
    },
  }, ...inViewOpts.map((v) => el("option", { value: v }, v)));
  ioInViewSel.value = inputView;

  const ioInCharsetSel = el("select", {
    id: "ioInCharset",
    onChange: () => {
      inputCharset = ioInCharsetSel.value;
      scheduleLiveRun();
    },
  },
    el("option", { value: "auto" }, "auto (UTF-8)"),
    ...engine.io.CHARSETS.map((c) => el("option", { value: c.label }, c.name))
  );

  const ioFileInput = el("input", {
    id: "ioFile",
    type: "file",
    onChange: async () => {
      const f = ioFileInput.files && ioFileInput.files[0];
      if (!f) return;
      inputFile = await readFileEntry(f);
      updateInStats();
      scheduleLiveRun();
    },
  });
  const btnClearInFile = el("button", {
    type: "button",
    onClick: () => {
      inputFile = null;
      ioFileInput.value = "";
      updateInStats();
    },
  }, L("清除文件", "Clear File"));

  const ioInTa = el("textarea", {
    id: "ioIn",
    rows: "10",
    spellcheck: "false",
    placeholder: L("输入文本、Hex/Base64，或拖拽文件到此...", "Enter text, hex/base64, or drop a file here..."),
    value: draft && draft.input != null ? String(draft.input) : "",
    onInput: () => {
      updateInStats();
      scheduleLiveRun();
    },
  });
  const ioInStats = el("output", { id: "ioInStats" });

  function updateInStats() {
    if (inputFile) {
      ioInStats.textContent = `${L("文件输入", "File")}: ${inputFile.name} (${fmtBytes(inputFile.size)})`;
      btnClearInFile.disabled = false;
    } else {
      const txt = ioInTa.value;
      const bytes = TE.encode(txt).length;
      ioInStats.textContent = `${L("字符", "Chars")}: ${[...txt].length} | UTF-8: ${fmtBytes(bytes)}`;
      btnClearInFile.disabled = true;
    }
  }
  updateInStats();

  const inFs = el("fieldset", null,
    el("legend", null, L("输入", "Input")),
    el("div", { className: "min-toolbar" },
      el("label", { className: "min-inline-label" }, L("视图：", "View:"), ioInViewSel),
      el("label", { className: "min-inline-label" }, L("字符集：", "Charset:"), ioInCharsetSel)
    ),
    el("div", { className: "min-toolbar" },
      el("label", { className: "min-inline-label" }, L("文件：", "File:"), ioFileInput),
      btnClearInFile
    ),
    ioInTa,
    el("div", { className: "min-row" }, ioInStats)
  );
  inFs.addEventListener("dragover", (e) => { e.preventDefault(); });
  inFs.addEventListener("drop", async (e) => {
    e.preventDefault();
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) {
      inputFile = await readFileEntry(f);
      updateInStats();
      scheduleLiveRun();
    }
  });

  // Output pane
  const ioOutViewSel = el("select", {
    id: "ioOutView",
    onChange: () => {
      outputView = ioOutViewSel.value;
      if (lastResult && lastResult.ok) executeCurrent();
    },
  }, ...outViewOpts.map((v) => el("option", { value: v }, v)));
  ioOutViewSel.value = outputView;

  const ioOutTa = el("textarea", {
    id: "ioOut",
    rows: "10",
    readOnly: true,
    spellcheck: "false",
    placeholder: L("执行结果显示在此...", "Execution output appears here..."),
  });
  const ioStatus = el("output", { id: "ioStatus" });
  const ioArtifacts = el("div", { id: "ioArtifacts" });

  function copyCurrentOutput() {
    if (!ioOutTa.value) {
      ioStatus.textContent = L("当前输出为空，无可复制内容。", "Output is empty; nothing to copy.");
      return;
    }
    copyText(ioOutTa.value, ioStatus);
  }

  const btnCopyOut = el("button", {
    type: "button",
    id: "btnCopyOut",
    title: "Alt+C",
    onClick: copyCurrentOutput,
  }, L("复制输出", "Copy Output"));
  const btnDlOut = el("button", {
    type: "button",
    id: "btnDlOut",
    onClick: () => {
      if (lastResult && lastResult.files && lastResult.files.length === 1 && !ioOutTa.value) {
        downloadData(lastResult.files[0].bytes, lastResult.files[0].name, lastResult.files[0].mime);
      } else if (ioOutTa.value) {
        downloadData(ioOutTa.value, `${spec.id}-output.txt`, "text/plain;charset=utf-8");
      } else {
        ioStatus.textContent = L("当前无可下载的输出。", "No output available to download.");
      }
    },
  }, L("下载输出", "Download Output"));

  const outFs = el("fieldset", null,
    el("legend", null, L("输出", "Output")),
    el("div", { className: "min-toolbar" },
      el("label", { className: "min-inline-label" }, L("视图：", "View:"), ioOutViewSel),
      btnCopyOut,
      btnDlOut
    ),
    ioOutTa,
    el("div", { className: "min-row" }, ioStatus),
    ioArtifacts
  );

  // Action bar
  const btnExec = el("button", { type: "button", id: "btnExec", title: "Ctrl+Enter", onClick: () => executeCurrent({ live: false }) });
  function updateExecButtonLabel() {
    const dObj = spec.directions.find((d) => d.direction === currentDir);
    const lbl = dObj ? dObj.label : L("执行", "Execute");
    btnExec.textContent = `${lbl} (Ctrl+Enter)`;
  }
  updateExecButtonLabel();

  function moveOutputToInput() {
    const next = ioOutTa.value;
    if (!next) {
      ioStatus.textContent = L("当前输出为空，无可送入输入的内容。", "Output is empty; nothing to move to input.");
      return;
    }
    ioInTa.value = next;
    inputFile = null;
    ioFileInput.value = "";
    updateInStats();
    ioStatus.textContent = L("已将输出送入输入。", "Moved output into input.");
    scheduleLiveRun();
  }

  const btnSwap = el("button", {
    type: "button",
    id: "btnSwap",
    title: "Alt+S",
    onClick: moveOutputToInput,
  }, L("输出→输入", "Output→Input"));

  const btnClear = el("button", {
    type: "button",
    id: "btnClear",
    onClick: () => {
      if (liveTimer) {
        clearTimeout(liveTimer);
        liveTimer = null;
      }
      execSeq++;
      ioInTa.value = "";
      ioOutTa.value = "";
      inputFile = null;
      ioFileInput.value = "";
      lastResult = null;
      clearNode(ioArtifacts);
      revokeBlobUrls();
      ioStatus.textContent = L("已清空。", "Cleared.");
      updateInStats();
    },
  }, L("清空", "Clear"));

  const btnExportMd = el("button", {
    type: "button",
    id: "btnExportMd",
    onClick: () => {
      if (!lastResult) {
        ioStatus.textContent = L("请先执行一次运算后再导出报告。", "Run the operation first before exporting a report.");
        return;
      }
      const rep = engine.buildOpReport({
        opId: spec.id,
        dir: currentDir,
        input: ioInTa.value,
        fileName: inputFile ? inputFile.name : "",
        params: { ...paramValues },
        result: lastResult,
      });
      downloadData(rep.markdown, rep.fileName, "text/markdown;charset=utf-8");
      ioStatus.textContent = `${L("已导出报告", "Exported report")}: ${rep.fileName}`;
    },
  }, L("导出报告 .md", "Export Report .md"));

  const autoRunChk = el("input", {
    type: "checkbox",
    checked: autoRun,
    onChange: () => {
      autoRun = autoRunChk.checked;
      if (autoRun) scheduleLiveRun();
    },
  });
  const autoRunLbl = el("label", { className: "min-inline-label" }, autoRunChk, L("即时执行", "Live run"));

  main.append(
    el("div", { className: "min-actions" }, btnExec, autoRunLbl, btnSwap, btnClear, btnExportMd),
    el("div", { className: "min-io-grid" }, inFs, outFs)
  );

  function renderArtifacts(res) {
    clearNode(ioArtifacts);
    revokeBlobUrls();

    const files = Array.isArray(res.files) ? res.files : [];
    if (files.length) {
      const afs = el("fieldset", null, el("legend", null, `${L("二进制产物", "Binary Artifacts")} (${files.length})`));
      for (const f of files) {
        const row = el("div", { className: "min-row" },
          el("code", null, f.name),
          el("span", null, `${f.mime} · ${fmtBytes(f.size)}`),
          el("button", { type: "button", onClick: () => downloadData(f.bytes, f.name, f.mime) }, `${L("下载", "Download")} ${f.name}`)
        );
        afs.append(row);
        if (f.previewPlan && f.previewPlan.allowed && f.bytes instanceof Uint8Array) {
          const url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime }));
          state.activeBlobUrls.push(url);
          afs.append(el("img", { src: url, alt: f.name, className: "min-preview-img" }));
        }
      }
      ioArtifacts.append(afs);
    }

    const media = Array.isArray(res.mediaPlan) ? res.mediaPlan : [];
    if (media.length) {
      const allowed = media.filter((m) => m && m.previewAllowed && typeof m.dataUrl === "string" && m.dataUrl.startsWith("data:image/"));
      if (allowed.length) {
        const mfs = el("fieldset", null, el("legend", null, L("内联图像预览", "Inline Image Preview")));
        for (const m of allowed) {
          mfs.append(el("img", { src: m.dataUrl, alt: m.mime || "preview", className: "min-preview-img" }));
        }
        ioArtifacts.append(mfs);
      }
    }
  }

  async function executeCurrent({ live = false } = {}) {
    const mySeq = ++execSeq;
    const execHadFocus = !live && document.activeElement === btnExec;
    if (live) {
      btnExec.setAttribute("aria-busy", "true");
    } else {
      btnExec.disabled = true;
    }
    ioStatus.textContent = L("正在执行...", "Running...");
    try {
      const execParams = { ...paramValues };
      // Fail-closed mandatory <dialog> consent if user runs online OCSP from generic op workbench
      if (spec.id === "certRevocationCheck" && execParams.online === true) {
        execParams.confirmNetwork = (reqInfo) => openOcspConsentDialog(reqInfo);
      }
      const res = await engine.executeOp(spec.id, {
        dir: currentDir,
        input: ioInTa.value,
        rawBytes: inputFile ? inputFile.bytes : null,
        fileName: inputFile ? inputFile.name : "",
        fileMime: inputFile ? inputFile.mime : "",
        params: execParams,
        inputView,
        inputCharset,
        outputView,
      });
      if (mySeq !== execSeq || !ioOutTa.isConnected) return;
      lastResult = res;
      if (res.ok) {
        ioOutTa.value = res.text;
        const warnText = res.warnings && res.warnings.length ? ` | ${L("警告", "Warnings")}: ${res.warnings.join("; ")}` : "";
        ioStatus.textContent = `[OK] ${res.elapsedMs} ms · ${L("输出", "Output")} ${res.text.length} ${L("字符", "chars")}${res.files.length ? ` · ${res.files.length} ${L("个文件", "files")}` : ""}${warnText}`;
        renderArtifacts(res);
      } else {
        ioOutTa.value = "";
        clearNode(ioArtifacts);
        ioStatus.textContent = `[ERR] (${res.elapsedMs} ms) ${res.error || L("执行失败", "Execution failed")}`;
      }
    } finally {
      if (mySeq === execSeq && btnExec.isConnected) {
        btnExec.removeAttribute("aria-busy");
        if (!live) {
          btnExec.disabled = false;
          if (execHadFocus) btnExec.focus();
        }
      }
    }
  }

  state.primaryAction = () => executeCurrent({ live: false });
  state.copyOutputAction = copyCurrentOutput;
  state.swapAction = moveOutputToInput;

  // CSV Batch Processing native <details>
  const csvDetails = el("details", null, el("summary", null, L("CSV 批量处理", "CSV Batch Processing")));
  const csvTa = el("textarea", {
    rows: "5",
    spellcheck: "false",
    placeholder: L("上传 CSV 文件或在此粘贴 RFC 4180 CSV 数据（先点「下载 CSV 模板」查看列格式）...", "Upload a CSV file or paste RFC 4180 CSV here (click Download CSV Template first)..."),
  });
  const csvFileIn = el("input", {
    type: "file",
    accept: ".csv,text/csv",
    onChange: async () => {
      const f = csvFileIn.files && csvFileIn.files[0];
      if (!f) return;
      csvTa.value = await f.text();
    },
  });
  const csvProg = el("progress", { className: "min-progress", max: "100", value: "0", hidden: true });
  const csvStatus = el("output");
  const csvResHost = el("div");
  let lastBatchResults = null;

  const btnCsvTemplate = el("button", {
    type: "button",
    onClick: () => {
      const schema = buildOpCsvSchema(spec, currentDir);
      const tpl = engine.batch.buildTemplate(schema);
      downloadData(tpl.csv, `${spec.id}-batch-template.csv`, "text/csv;charset=utf-8");
      if (!csvTa.value.trim()) csvTa.value = tpl.csv;
      csvStatus.textContent = L("已下载并预填 CSV 模板。", "CSV template downloaded and prefilled.");
    },
  }, L("下载 CSV 模板", "Download CSV Template"));

  const btnCsvExportCsv = el("button", {
    type: "button",
    disabled: true,
    onClick: () => {
      if (!lastBatchResults) return;
      const csvOut = engine.batch.resultsToCsv(lastBatchResults, { bom: true });
      downloadData(csvOut, `${spec.id}-batch-results.csv`, "text/csv;charset=utf-8");
    },
  }, L("导出结果 CSV", "Export CSV"));

  const btnCsvExportJson = el("button", {
    type: "button",
    disabled: true,
    onClick: () => {
      if (!lastBatchResults) return;
      const jsonOut = JSON.stringify(engine.batch.resultsToJson(lastBatchResults), null, 2);
      downloadData(jsonOut, `${spec.id}-batch-results.json`, "application/json;charset=utf-8");
    },
  }, L("导出结果 JSON", "Export JSON"));

  const btnCsvRun = el("button", {
    type: "button",
    onClick: async () => {
      const text = csvTa.value;
      if (!text.trim()) {
        csvStatus.textContent = L("请先上传或粘贴 CSV 数据。", "Please upload or paste CSV data first.");
        return;
      }
      clearNode(csvResHost);
      const schema = buildOpCsvSchema(spec, currentDir);
      let parsed;
      try {
        parsed = engine.batch.tasksFromCsv(text, schema);
      } catch (err) {
        csvStatus.textContent = `[ERR] ${err?.message || String(err)}`;
        return;
      }
      if (parsed.errors && parsed.errors.length) {
        csvStatus.textContent = L(`CSV 校验发现 ${parsed.errors.length} 处错误，已中止执行。`, `CSV validation found ${parsed.errors.length} errors.`);
        const ul = el("ul");
        for (const e of parsed.errors) ul.append(el("li", null, `[${e.code || "CSV"}] ${e.message}`));
        csvResHost.append(ul);
        return;
      }
      if (!parsed.tasks.length) {
        csvStatus.textContent = L("CSV 中没有可执行的数据行。", "No executable rows in CSV.");
        return;
      }

      btnCsvRun.disabled = true;
      csvProg.hidden = false;
      csvProg.value = 0;
      csvStatus.textContent = L(`正在执行 ${parsed.tasks.length} 条批任务...`, `Running ${parsed.tasks.length} batch tasks...`);

      const results = [];
      for (let i = 0; i < parsed.tasks.length; i++) {
        const task = parsed.tasks[i];
        const isBytes = task.input instanceof Uint8Array;
        const execParams = { ...(task.params || {}) };
        if (task.opId === "certRevocationCheck" && execParams.online === true) {
          execParams.confirmNetwork = (reqInfo) => openOcspConsentDialog(reqInfo);
        }
        const r = await engine.executeOp(task.opId, {
          dir: task.direction || currentDir,
          input: isBytes ? "" : String(task.input ?? ""),
          rawBytes: isBytes ? task.input : null,
          params: execParams,
          fields: task.fields,
        });
        results.push({
          schemaVersion: 1,
          taskId: task.taskId,
          opId: task.opId,
          attempt: 1,
          status: r.ok ? "ok" : "error",
          text: r.text || "",
          error: r.ok ? null : { code: "EXEC_ERROR", message: r.error || "Failed" },
          files: (r.files || []).map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes, size: f.size })),
        });
        csvProg.value = Math.round(((i + 1) / parsed.tasks.length) * 100);
      }

      lastBatchResults = results;
      btnCsvExportCsv.disabled = false;
      btnCsvExportJson.disabled = false;
      btnCsvRun.disabled = false;
      const okCount = results.filter((x) => x.status === "ok").length;
      csvStatus.textContent = L(
        `批量处理完成：成功 ${okCount} / ${results.length}。`,
        `Batch complete: ${okCount} / ${results.length} succeeded.`
      );

      const tbody = el("tbody");
      for (const r of results) {
        tbody.append(el("tr", null,
          el("td", null, r.taskId),
          el("td", null, r.status === "ok" ? "[OK]" : "[ERR]"),
          el("td", null, el("pre", { className: "min-cell-pre" }, r.status === "ok" ? r.text : (r.error?.message || "Error")))
        ));
      }
      csvResHost.append(el("div", { className: "min-table-wrap" },
        el("table", { className: "min-table" },
          el("thead", null, el("tr", null,
            el("th", null, "taskId"),
            el("th", null, L("状态", "Status")),
            el("th", null, L("输出 / 错误", "Output / Error"))
          )),
          tbody
        )
      ));
    },
  }, L("执行批量任务", "Run Batch"));

  csvDetails.append(
    el("div", { className: "min-row" }, btnCsvTemplate, el("label", { className: "min-inline-label" }, L("上传 CSV：", "Upload CSV:"), csvFileIn)),
    csvTa,
    el("div", { className: "min-actions" }, btnCsvRun, btnCsvExportCsv, btnCsvExportJson),
    el("div", { className: "min-row" }, csvProg, csvStatus),
    csvResHost
  );
  main.append(csvDetails);

  // Education Card native <details> (zero KaTeX / custom font dependency)
  const eduDetails = el("details", null, el("summary", null, L("算法科普与示例", "Algorithm Guide & Examples")));
  const eduBody = el("div", null, el("p", null, L("正在载入科普数据...", "Loading algorithm guide...")));
  eduDetails.append(eduBody);
  main.append(eduDetails);

  (async () => {
    try {
      await engine.edu.ready();
      if (!isZh()) await engine.edu.ensureEn();
      if (!eduBody.isConnected) return;
      const edu = engine.edu.getSync(spec.id, engine.i18n.getLocale());
      clearNode(eduBody);
      if (!edu) {
        eduBody.append(el("p", null, L("该算法暂无扩展科普条目，可参考上方算法说明与参数定义。", "No extended guide entry for this operation.")));
        return;
      }
      if (edu.what) eduBody.append(el("h3", null, L("简介", "Overview")), el("p", null, edu.what));
      if (edu.principle) {
        eduBody.append(el("h3", null, L("核心原理", "Principle")));
        for (const para of String(edu.principle).split(/\n\n+/)) {
          if (para.trim()) eduBody.append(el("p", null, para.trim()));
        }
      }
      if (edu.usage) eduBody.append(el("h3", null, L("使用说明", "Usage")), el("p", null, edu.usage));
      if (Array.isArray(edu.formulas) && edu.formulas.length) {
        eduBody.append(el("h3", null, L("公式表示", "Formulas")));
        for (const f of edu.formulas) {
          eduBody.append(
            el("pre", null, el("code", null, f.tex || String(f))),
            f.caption ? el("p", null, el("small", null, f.caption)) : null
          );
        }
      }
      if (Array.isArray(edu.tips) && edu.tips.length) {
        eduBody.append(
          el("h3", null, L("实战提示", "Practical Tips")),
          el("ul", null, ...edu.tips.map((tip) => el("li", null, tip)))
        );
      }
      if (Array.isArray(edu.examples) && edu.examples.length) {
        eduBody.append(el("h3", null, L("可运行示例", "Runnable Examples")));
        const tbody = el("tbody");
        for (const ex of edu.examples) {
          tbody.append(el("tr", null,
            el("td", null, el("code", null, String(ex.in ?? ""))),
            el("td", null, el("code", null, String(ex.param ?? "-"))),
            el("td", null, el("code", null, String(ex.out ?? ""))),
            el("td", null, String(ex.desc ?? "")),
            el("td", null, el("button", {
              type: "button",
              onClick: () => {
                ioInTa.value = String(ex.in ?? "");
                inputFile = null;
                ioFileInput.value = "";
                updateInStats();
                ioInTa.scrollIntoView({ behavior: "smooth", block: "center" });
                ioInTa.focus();
                scheduleLiveRun();
              },
            }, L("填入输入", "Fill Input")))
          ));
        }
        eduBody.append(el("div", { className: "min-table-wrap" },
          el("table", { className: "min-table" },
            el("thead", null, el("tr", null,
              el("th", null, L("输入", "Input")),
              el("th", null, L("参数说明", "Params")),
              el("th", null, L("预期输出", "Expected Output")),
              el("th", null, L("说明", "Note")),
              el("th", null, L("操作", "Action"))
            )),
            tbody
          )
        ));
      }
    } catch {
      if (eduBody.isConnected) {
        clearNode(eduBody);
        eduBody.append(el("p", null, L("科普数据暂不可用。", "Guide data unavailable.")));
      }
    }
  })();

  if (draft && draft.autoRun) {
    executeCurrent();
  }
}

// ============================================================
// View 3: #/gm (国密合规 — Commercial Crypto, PKI, Seals, Self-Test & GM/T 0115)
// ============================================================
function renderOpTable(opIds) {
  const tbody = el("tbody");
  for (const id of opIds) {
    const op = engine.getOp(id);
    if (!op) continue;
    tbody.append(el("tr", null,
      el("td", null, el("a", { href: "#/op/" + encodeURIComponent(id) }, engine.opNameBi(op))),
      el("td", null, el("code", null, id)),
      el("td", null, engine.opDesc(op)),
      el("td", null, el("button", { type: "button", onClick: () => navigateTo("#/op/" + encodeURIComponent(id)) }, L("打开", "Open")))
    ));
  }
  return el("div", { className: "min-table-wrap" },
    el("table", { className: "min-table" },
      el("thead", null, el("tr", null,
        el("th", null, L("算法名称", "Operation")),
        el("th", null, "ID"),
        el("th", null, L("功能说明", "Description")),
        el("th", null, L("入口", "Action"))
      )),
      tbody
    )
  );
}

async function renderGmView(main, isStale = () => false) {
  main.append(
    el("h1", null, L("国密合规工作台（纯离线商密 / PKI / 密评）", "GM Cryptography & Compliance Workbench")),
    el("p", null, L(
      "覆盖商密算法（SM2/SM3/SM4/ZUC/SM9）、非对称与密钥、OFD/PDF 签章与 CRL/OCSP 吊销核验、GM/T 0005/0028 随机与自检、弱点诊断及 GB/T 39786 密评量化自评。",
      "Covers SM2/SM3/SM4/ZUC/SM9 algorithms, asymmetric/key tools, OFD/PDF seal & CRL/OCSP revocation, GM/T 0005/0028 randomness & self-test, weakness audits, and GB/T 39786 scoring."
    ))
  );

  const sections = [
    { id: "sm", label: L("商密算法 (SM2/SM3/SM4/ZUC/SM9)", "SM Algorithms (SM2/SM3/SM4/ZUC/SM9)") },
    { id: "asym", label: L("非对称与密钥", "Asymmetric & Keys") },
    { id: "cert", label: L("证书与签章 (OFD/OCSP)", "Certs & Seals (OFD/OCSP)") },
    { id: "rand", label: L("随机与自检 (0005/0028)", "Random & Self-Test (0005/0028)") },
    { id: "audit", label: L("弱点诊断", "Weakness Audit") },
    { id: "eval", label: L("密评自评", "GM/T 0115 Eval") },
    { id: "edu", label: L("国密科普", "GM Guides") },
  ];

  const sectionFs = el("fieldset", null, el("legend", null, L("国密合规分区", "Compliance Sections")));
  const radioRow = el("div", { className: "min-row" });
  const bodyHost = el("div", { id: "gmSectionBody" });
  let gmSecSeq = 0;

  const renderActiveSection = () => {
    const secSeq = ++gmSecSeq;
    return renderGmSection(bodyHost, () => isStale() || secSeq !== gmSecSeq || !bodyHost.isConnected);
  };

  for (const s of sections) {
    const r = el("input", {
      type: "radio",
      name: "gmSec",
      value: s.id,
      checked: state.gmSection === s.id,
      onChange: () => {
        if (!r.checked) return;
        state.gmSection = s.id;
        renderActiveSection();
      },
    });
    radioRow.append(el("label", { className: "min-inline-label" }, r, s.label));
  }
  sectionFs.append(radioRow);
  main.append(sectionFs, bodyHost);

  await renderActiveSection();
}

async function renderGmSection(host, isStale = () => false) {
  clearNode(host);
  state.primaryAction = null;
  state.copyOutputAction = null;

  if (state.gmSection === "sm") {
    await renderGmSectionSm(host, isStale);
  } else if (state.gmSection === "asym") {
    await renderGmSectionAsym(host, isStale);
  } else if (state.gmSection === "cert") {
    renderGmSectionCert(host);
  } else if (state.gmSection === "rand") {
    renderGmSectionRand(host);
  } else if (state.gmSection === "audit") {
    renderGmSectionAudit(host);
  } else if (state.gmSection === "eval") {
    await renderGmSectionEval(host, isStale);
  } else if (state.gmSection === "edu") {
    await renderGmSectionEdu(host, isStale);
  }
}

async function renderGmSectionSm(host, isStale = () => false) {
  host.append(el("h2", null, L("商密标准测试向量一键验证与预填", "Official Standard Test Vectors (Quick-Fill & Verify)")));
  const vecOut = el("pre", null, L("点击下方任意国标向量按钮，可立即验证并与标准期望值比对，或一键预填进对应算法工作台。", "Click any official standard vector below to verify inline against expected output, or prefill in the op workbench."));
  const vecStatus = el("output");
  state.copyOutputAction = () => copyText(vecOut.textContent || "", vecStatus);

  try {
    const std = await engine.gm.loadStandardsData();
    if (isStale()) return;
    const V = std.GM_STANDARD_VECTORS;
    const vectorDefs = [
      {
        label: isZh() ? V.sm3.abc.labelZh : V.sm3.abc.labelEn,
        std: V.sm3.abc.standard,
        opId: "sm3",
        dir: "run",
        input: V.sm3.abc.message,
        params: {},
        expected: V.sm3.abc.expectedHex,
      },
      {
        label: isZh() ? V.sm3.abcd64.labelZh : V.sm3.abcd64.labelEn,
        std: V.sm3.abcd64.standard,
        opId: "sm3",
        dir: "run",
        input: V.sm3.abcd64.message,
        params: {},
        expected: V.sm3.abcd64.expectedHex,
      },
      {
        label: isZh() ? V.sm4.ecb.labelZh : V.sm4.ecb.labelEn,
        std: V.sm4.ecb.standard,
        opId: "sm4",
        dir: "encode",
        input: V.sm4.ecb.plaintextHex,
        inputView: "hex",
        params: { mode: "ECB", padding: "none", key: V.sm4.ecb.key, keyEnc: "hex", outEnc: "hex" },
        expected: V.sm4.ecb.expectedCipherHex,
      },
      {
        label: isZh() ? V.sm4.cbc.labelZh : V.sm4.cbc.labelEn,
        std: V.sm4.cbc.standard,
        opId: "sm4",
        dir: "encode",
        input: V.sm4.cbc.plaintextHex,
        inputView: "hex",
        params: { mode: "CBC", padding: "none", key: V.sm4.cbc.key, keyEnc: "hex", iv: V.sm4.cbc.iv, ivEnc: "hex", outEnc: "hex" },
        expected: V.sm4.cbc.expectedCipherHex,
      },
      {
        label: isZh() ? V.sm4.gcm.labelZh : V.sm4.gcm.labelEn,
        std: V.sm4.gcm.standard,
        opId: "sm4",
        dir: "encode",
        input: V.sm4.gcm.plaintextHex,
        inputView: "hex",
        params: { mode: "GCM", padding: "none", key: V.sm4.gcm.key, keyEnc: "hex", iv: V.sm4.gcm.iv, ivEnc: "hex", aad: V.sm4.gcm.aad, aadEnc: "hex", tagLen: "128", includeIv: "off", outEnc: "hex" },
        expected: V.sm4.gcm.expectedCipherHex,
      },
      {
        label: isZh() ? V.zuc.zuc128.labelZh : V.zuc.zuc128.labelEn,
        std: V.zuc.zuc128.standard,
        opId: "zuc",
        dir: "encode",
        input: V.zuc.zuc128.plaintextHex,
        inputView: "hex",
        params: { key: V.zuc.zuc128.key, iv: V.zuc.zuc128.iv, outEnc: "hex" },
        expected: V.zuc.zuc128.expectedKeystreamHex,
      },
      {
        label: isZh() ? V.sm2.sign.labelZh : V.sm2.sign.labelEn,
        std: V.sm2.sign.standard,
        opId: "sm2Verify",
        dir: "run",
        input: V.sm2.sign.message,
        params: { pubX: V.sm2.sign.pubX, pubY: V.sm2.sign.pubY, ida: V.sm2.sign.ida, r: V.sm2.sign.expectedR, s: V.sm2.sign.expectedS, dataEnc: "utf8" },
        expected: null,
      },
      {
        label: isZh() ? V.sm2.encrypt.labelZh : V.sm2.encrypt.labelEn,
        std: V.sm2.encrypt.standard,
        opId: "sm2Cipher",
        dir: "decode",
        input: V.sm2.encrypt.expectedCipherHex,
        params: { privKey: V.sm2.encrypt.privKey, format: V.sm2.encrypt.format, c1Encoding: "04" },
        expected: V.sm2.encrypt.message,
      },
      {
        label: isZh() ? V.sm2.kex.labelZh : V.sm2.kex.labelEn,
        std: V.sm2.kex.standard,
        opId: "sm2KeyExchange",
        dir: "run",
        input: "",
        params: { privKey: V.sm2.kex.privA, privKeyB: V.sm2.kex.privB, ida: V.sm2.kex.ida, idaB: V.sm2.kex.idaB, klen: V.sm2.kex.klen },
        expected: null,
      },
      {
        label: isZh() ? V.sm9.sign.labelZh : V.sm9.sign.labelEn,
        std: V.sm9.sign.standard,
        opId: "sm9Verify",
        dir: "run",
        input: V.sm9.sign.message,
        params: { masterPub: V.sm9.sign.masterPub, uid: V.sm9.sign.uid, hid: V.sm9.sign.hid, sigH: V.sm9.sign.expectedH, sigS: V.sm9.sign.expectedS, dataEnc: "utf8" },
        expected: null,
      },
    ];

    const tbody = el("tbody");
    for (const v of vectorDefs) {
      tbody.append(el("tr", null,
        el("td", null, v.label),
        el("td", null, el("code", null, v.std)),
        el("td", null, el("div", { className: "min-row" },
          el("button", {
            type: "button",
            onClick: async () => {
              vecOut.textContent = L("正在执行标准向量验证...", "Running standard vector verification...");
              const res = await engine.executeOp(v.opId, {
                dir: v.dir,
                input: v.input,
                inputView: v.inputView || "text",
                params: v.params,
              });
              if (!res.ok) {
                vecOut.textContent = `[FAIL] ${v.label}\n${res.error}`;
                return;
              }
              const actual = res.text.trim();
              const matchLine = v.expected != null
                ? (actual.toLowerCase() === v.expected.toLowerCase()
                  ? `[PASS] ${L("输出与标准期望值 100% 字节一致", "Output matches official expected vector 100%")}`
                  : `[WARN] ${L("期望", "Expected")}: ${v.expected}`)
                : "[OK]";
              vecOut.textContent = [
                `${v.label} (${v.std}) — ${res.elapsedMs} ms`,
                matchLine,
                `${L("实测输出", "Actual Output")}:`,
                actual,
              ].join("\n");
            },
          }, L("验证向量", "Verify")),
          el("button", {
            type: "button",
            onClick: () => {
              navigateTo("#/op/" + encodeURIComponent(v.opId), {
                opId: v.opId,
                dir: v.dir,
                input: v.input,
                inputView: v.inputView || "text",
                params: { ...v.params },
                autoRun: false,
              });
            },
          }, L("预填工作台", "Fill Workbench"))
        ))
      ));
    }
    host.append(
      el("div", { className: "min-table-wrap" },
        el("table", { className: "min-table" },
          el("thead", null, el("tr", null,
            el("th", null, L("标准测试向量", "Standard Vector")),
            el("th", null, L("标准依据", "Standard")),
            el("th", null, L("快捷操作", "Actions"))
          )),
          tbody
        )
      ),
      el("div", { className: "min-row" }, vecStatus),
      vecOut
    );
  } catch (err) {
    if (isStale()) return;
    host.append(el("p", null, `${L("标准向量加载失败", "Failed to load standard vectors")}: ${err?.message || String(err)}`));
  }

  host.append(
    el("h2", null, L("全量商密算法入口", "All Commercial Cryptography Operations")),
    renderOpTable([
      "sm2KeyGen", "sm2Cipher", "sm2Sign", "sm2Verify", "sm2KeyExchange", "sm2CoopSign", "sm2ZeCalc",
      "sm3", "sm4", "cipherStepTrace", "zuc", "zucGxm", "zucMur",
      "sm9KeyGen", "sm9Sign", "sm9Verify", "sm9Cipher", "sm9KeyEncaps", "sm9KeyExchange",
    ])
  );
}

async function renderGmSectionAsym(host) {
  host.append(el("h2", null, L("X.509 证书 / SPKI 公钥快速提取", "X.509 / SPKI Public Key Extractor")));
  const pkTa = el("textarea", { rows: "5", spellcheck: "false", placeholder: "-----BEGIN CERTIFICATE----- / -----BEGIN PUBLIC KEY----- / JWK ..." });
  const pkStatus = el("output");
  const pkFile = el("input", {
    type: "file",
    onChange: async () => {
      const f = pkFile.files && pkFile.files[0];
      if (!f) return;
      const bytes = new Uint8Array(await f.arrayBuffer());
      const std = await engine.gm.loadStandardsData();
      const res = std.extractPublicKeyFromCert(bytes);
      pkOut.textContent = res.ok ? JSON.stringify(res, null, 2) : `[ERR] ${res.error}`;
    },
  });
  const pkOut = el("pre", null, L("粘贴 PEM/JWK 或上传 .cer/.crt/.pem/.der 文件进行提取。", "Paste PEM/JWK or upload a certificate/key file."));
  const runExtract = async () => {
    const std = await engine.gm.loadStandardsData();
    const res = std.extractPublicKeyFromCert(pkTa.value);
    pkOut.textContent = res.ok ? JSON.stringify(res, null, 2) : `[ERR] ${res.error}`;
  };
  const btnExtract = el("button", {
    type: "button",
    onClick: runExtract,
  }, L("提取公钥参数", "Extract Public Key"));

  state.primaryAction = runExtract;
  state.copyOutputAction = () => copyText(pkOut.textContent || "", pkStatus);

  host.append(
    el("fieldset", null,
      el("legend", null, L("证书 / 公钥解析", "Key / Cert Extraction")),
      pkTa,
      el("div", { className: "min-row" }, btnExtract, el("label", { className: "min-inline-label" }, L("上传文件：", "Upload:"), pkFile), pkStatus),
      pkOut
    ),
    el("h2", null, L("非对称算法与密钥格式转换", "Asymmetric & Key Format Operations")),
    renderOpTable([
      "classicDh", "rsaGenKeyPair", "rsaSign", "rsaVerify", "rsaOaepEnc", "rsaOaepDec", "rsa",
      "ecdsaKeyGen", "ecdsaSign", "ecdsaVerify", "ecdsaSigConvert", "ecdhP",
      "ed25519KeyGen", "ed25519Sign", "ed25519Verify", "ed448Sign", "ed448Verify",
      "dsaParamGen", "dsaSign", "dsaVerify", "keyFormatConvert", "eccPointCompress", "eccCalc",
    ])
  );
}

function renderGmSectionCert(host) {
  // 1. OFD / PDF Electronic Seal Offline Verification
  host.append(el("h2", null, L("OFD / PDF 电子签章离线验签 (GM/T 0031 / GB/T 38540)", "OFD / PDF Electronic Seal Offline Verification")));
  let sealFile = null;
  const sealFileIn = el("input", {
    type: "file",
    accept: ".ofd,.pdf,.dat,.der,.pem",
    onChange: async () => {
      const f = sealFileIn.files && sealFileIn.files[0];
      if (!f) return;
      sealFile = await readFileEntry(f);
      sealStatus.textContent = `${L("已选择文件", "Selected")}: ${sealFile.name} (${fmtBytes(sealFile.size)})`;
    },
  });
  const sealAnchorTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: L("可选：信任锚 CA 证书 PEM", "Optional: Trust Anchor CA Cert PEM") });
  const sealStatus = el("output");
  const sealOut = el("pre", null, L("上传 OFD / PDF / SignedValue.dat 文件后点击「离线验签」。", "Upload an OFD / PDF / SignedValue.dat file and click Verify Offline."));
  const sealArtifacts = el("div");

  const btnVerifySeal = el("button", {
    type: "button",
    onClick: async () => {
      if (!sealFile) {
        sealStatus.textContent = L("请先选择待验签的 OFD / PDF / 印章文件。", "Please select an OFD / PDF / seal file first.");
        return;
      }
      sealStatus.textContent = L("正在执行离线签章验签...", "Verifying electronic seal offline...");
      const res = await engine.executeOp("ofdSealVerify", {
        dir: "run",
        rawBytes: sealFile.bytes,
        fileName: sealFile.name,
        fileMime: sealFile.mime,
        params: { trustAnchor: sealAnchorTa.value },
      });
      clearNode(sealArtifacts);
      if (res.ok) {
        sealStatus.textContent = `[OK] ${res.elapsedMs} ms`;
        sealOut.textContent = res.text;
        for (const f of res.files || []) {
          sealArtifacts.append(el("div", { className: "min-row" },
            el("code", null, f.name),
            el("button", { type: "button", onClick: () => downloadData(f.bytes, f.name, f.mime) }, `${L("下载印章产物", "Download")} ${f.name}`)
          ));
          if (f.previewPlan && f.previewPlan.allowed) {
            const url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime }));
            state.activeBlobUrls.push(url);
            sealArtifacts.append(el("img", { src: url, alt: f.name, className: "min-preview-img" }));
          }
        }
      } else {
        sealStatus.textContent = `[ERR] ${res.error}`;
        sealOut.textContent = res.error || "";
      }
    },
  }, L("离线验签", "Verify Offline"));

  host.append(el("fieldset", null,
    el("legend", null, L("OFD / PDF 签章验证（100% 离线）", "OFD / PDF Seal Verification (100% Offline)")),
    el("div", { className: "min-row" }, el("label", { className: "min-inline-label" }, L("签章文件：", "Document:"), sealFileIn), btnVerifySeal, sealStatus),
    el("div", { className: "min-field" }, el("label", null, L("可选信任锚 CA 证书 PEM：", "Optional Trust Anchor CA PEM:")), sealAnchorTa),
    sealOut,
    sealArtifacts
  ));

  // 2. X.509 Certificate Revocation Check (Offline CRL/OCSP + Gated Online OCSP with mandatory native <dialog>)
  host.append(el("h2", null, L("证书吊销状态核验（默认 100% 离线 CRL / OCSP；在线需原生弹窗确认）", "Certificate Revocation Check (Offline CRL/OCSP; Gated Online OCSP)")));
  let leafBytes = null;
  const leafTa = el("textarea", { rows: "4", spellcheck: "false", placeholder: "-----BEGIN CERTIFICATE----- (叶子证书 PEM 或 DER hex)" });
  const leafFileIn = el("input", {
    type: "file",
    onChange: async () => {
      const f = leafFileIn.files && leafFileIn.files[0];
      if (!f) return;
      const entry = await readFileEntry(f);
      leafBytes = entry.bytes;
      ocspStatus.textContent = `${L("已载入叶子证书文件", "Loaded leaf cert")}: ${entry.name} (${fmtBytes(entry.size)})`;
    },
  });
  const issuerTa = el("textarea", { rows: "4", spellcheck: "false", placeholder: "-----BEGIN CERTIFICATE----- (签发者 CA 证书 PEM 或 DER hex)" });
  const crlTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: L("可选：离线 CRL (PEM 或 DER hex)", "Optional: Offline CRL (PEM or DER hex)") });
  const ocspRespTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: L("可选：离线 OCSPResponse (Base64 / Hex / PEM)", "Optional: Offline OCSPResponse (Base64 / Hex / PEM)") });
  const ocspUrlIn = el("input", { type: "url", placeholder: "http://ocsp.example.test/ocsp" });
  const ocspHashSel = el("select", null,
    el("option", { value: "sha256" }, "SHA-256"),
    el("option", { value: "sm3" }, "SM3 (GM/T 0015)"),
    el("option", { value: "sha1" }, "SHA-1"),
    el("option", { value: "sha384" }, "SHA-384"),
    el("option", { value: "sha512" }, "SHA-512")
  );
  const ocspOnlineCb = el("input", { id: "gmOcspOnline", type: "checkbox", checked: false });
  const ocspStatus = el("output", { id: "gmOcspStatus" });
  const ocspOut = el("pre", { id: "gmOcspOut" }, L("默认离线模式：0 联网请求。仅在勾选「启用在线 OCSP 查询」并在原生确认弹窗点击允许后才会外发请求。", "Offline by default (0 network requests). Outbound OCSP only occurs if enabled AND approved in the native consent dialog."));

  const runOcspCheck = async () => {
    ocspStatus.textContent = L("正在核验吊销状态...", "Checking certificate revocation...");
    const res = await engine.executeOp("certRevocationCheck", {
      dir: "run",
      input: leafTa.value,
      rawBytes: leafBytes,
      params: {
        issuerCert: issuerTa.value,
        crl: crlTa.value,
        ocspResponse: ocspRespTa.value,
        ocspUrl: ocspUrlIn.value,
        hashAlg: ocspHashSel.value,
        online: ocspOnlineCb.checked,
        confirmNetwork: (reqInfo) => openOcspConsentDialog(reqInfo),
      },
    });
    if (res.ok) {
      ocspStatus.textContent = `[OK] ${res.elapsedMs} ms`;
      ocspOut.textContent = res.text;
    } else {
      ocspStatus.textContent = `[ERR] ${res.error}`;
      ocspOut.textContent = res.error || "";
    }
  };

  const btnRunOcsp = el("button", {
    type: "button",
    id: "gmOcspRunBtn",
    onClick: runOcspCheck,
  }, L("执行吊销状态核验", "Run Revocation Check"));

  state.primaryAction = runOcspCheck;
  state.copyOutputAction = () => copyText(ocspOut.textContent || "", ocspStatus);

  host.append(el("fieldset", null,
    el("legend", null, L("CRL / OCSP 吊销核验", "CRL / OCSP Revocation")),
    el("div", { className: "min-param-grid" },
      el("div", { className: "min-field" },
        el("label", null, L("叶子证书 (PEM/DER)", "Leaf Certificate (PEM/DER)")),
        leafTa,
        el("label", { className: "min-inline-label" }, L("或上传文件：", "Or file:"), leafFileIn)
      ),
      el("div", { className: "min-field" },
        el("label", null, L("签发者 CA 证书 (PEM/DER)", "Issuer CA Certificate (PEM/DER)")),
        issuerTa
      ),
      el("div", { className: "min-field" },
        el("label", null, L("离线 CRL（可选）", "Offline CRL (optional)")),
        crlTa
      ),
      el("div", { className: "min-field" },
        el("label", null, L("离线 OCSPResponse（可选）", "Offline OCSPResponse (optional)")),
        ocspRespTa
      ),
      el("div", { className: "min-field" },
        el("label", null, L("在线 OCSP URL（留空读证书 AIA）", "Online OCSP URL (blank = AIA)")),
        ocspUrlIn
      ),
      el("div", { className: "min-field" },
        el("label", null, L("CertID 哈希算法", "CertID Hash")),
        ocspHashSel
      )
    ),
    el("div", { className: "min-row" },
      el("label", { className: "min-inline-label", for: "gmOcspOnline" },
        ocspOnlineCb,
        L("启用在线 OCSP 查询（默认关闭；发起前强制弹出原生确认框，取消则 0 外发请求）", "Enable Online OCSP Query (OFF by default; requires native dialog approval, Cancel = 0 requests)")
      )
    ),
    el("div", { className: "min-actions" }, btnRunOcsp, ocspStatus),
    ocspOut
  ));

  // 3. PKI Compliance Operations
  host.append(
    el("h2", null, L("X.509 证书、CMS 数字信封与时间戳合规工具", "X.509 Certificates, CMS & RFC 3161 Compliance")),
    renderOpTable([
      "x509Parse", "x509Verify", "certComplianceCheck", "certRevocationCheck",
      "certIssue", "certReplace", "cmsSignEnvelope", "cmsVerify", "timestampTokenParse", "ofdSealVerify",
    ])
  );
}

function renderGmSectionRand(host) {
  // 1. GM/T 0028 SM Module Self-Test
  host.append(el("h2", null, L("GM/T 0028 商密模块软件级自检 (KAT + SHA-256 完整性)", "GM/T 0028 SM Module Self-Test (KAT + SHA-256 Integrity)")));
  const statusOut = el("output");
  const reportPre = el("pre");

  function refreshSmStatusText() {
    const snap = engine.gm.getSmModuleStatus();
    statusOut.textContent = `${L("当前状态机", "FSM State")}: ${String(snap.state || "uninitialized").toUpperCase()} | epoch=${snap.epoch ?? 0} | ${snap.verifiedAt || L("尚未执行", "Not yet run")}`;
  }
  refreshSmStatusText();

  async function triggerSelfTest(action) {
    statusOut.textContent = L("正在执行商密模块自检...", "Running SM module self-test...");
    const res = await engine.executeOp("smModuleSelfTest", {
      dir: "run",
      params: { action, outputFormat: "report" },
    });
    refreshSmStatusText();
    reportPre.textContent = res.ok ? res.text : `[ERR] ${res.error}`;
  }

  host.append(el("fieldset", null,
    el("legend", null, L("商密模块自检门禁 (GM/T 0028-2024)", "SM Module Self-Test Gate (GM/T 0028-2024)")),
    el("div", { className: "min-actions" },
      el("button", { type: "button", id: "gmSelfTestRun", onClick: () => triggerSelfTest("status") }, L("执行商密模块自检", "Run Module Self-Test")),
      el("button", { type: "button", id: "gmSelfTestRetest", onClick: () => triggerSelfTest("retest") }, L("强制重测 (Retest)", "Force Retest")),
      el("button", { type: "button", onClick: () => navigateTo("#/op/smModuleSelfTest") }, L("在算法页打开", "Open Op")),
      statusOut
    ),
    reportPre
  ));

  // 2. GM/T 0005-2021 Randomness Statistical Test
  host.append(el("h2", null, L("GM/T 0005-2021 随机性统计检测（15 项检测）", "GM/T 0005-2021 Randomness Statistical Test Suite")));
  let randFile = null;
  const randTa = el("textarea", { rows: "4", spellcheck: "false", placeholder: L("粘贴 0/1 比特串或 Hex 样本，或上传二进制随机样本文件（建议 >= 20,000 bits / 2,500 字节）...", "Paste 0/1 bitstring or hex, or upload binary sample (>= 20,000 bits / 2,500 bytes)...") });
  const randFileIn = el("input", {
    type: "file",
    onChange: async () => {
      const f = randFileIn.files && randFileIn.files[0];
      if (!f) return;
      randFile = await readFileEntry(f);
      randStatus.textContent = `${L("已载入样本", "Loaded sample")}: ${randFile.name} (${fmtBytes(randFile.size)})`;
    },
  });
  const randStatus = el("output");
  const randOut = el("pre");

  const btnGenSample = el("button", {
    type: "button",
    onClick: () => {
      const bytes = engine.rand.randomBytes(2500);
      randFile = { name: "csprng-20000bit.bin", size: bytes.length, mime: "application/octet-stream", bytes };
      randStatus.textContent = L("已使用 Web Crypto CSPRNG 生成 20,000 bit 测试样本。", "Generated 20,000-bit CSPRNG test sample.");
    },
  }, L("生成 20,000 bit 随机样本", "Generate 20,000-bit CSPRNG Sample"));

  const runRandTest = async () => {
    randStatus.textContent = L("正在执行 GM/T 0005 统计检测...", "Running GM/T 0005 tests...");
    const res = await engine.executeOp("gmt0005", {
      dir: "run",
      input: randTa.value,
      rawBytes: randFile ? randFile.bytes : null,
      fileName: randFile ? randFile.name : "",
    });
    if (res.ok) {
      randStatus.textContent = `[OK] ${res.elapsedMs} ms`;
      randOut.textContent = res.text;
    } else {
      randStatus.textContent = `[ERR] ${res.error}`;
      randOut.textContent = res.error || "";
    }
  };

  const btnRunRand = el("button", {
    type: "button",
    onClick: runRandTest,
  }, L("执行 GM/T 0005 检测", "Run GM/T 0005"));

  state.primaryAction = () => {
    if (randTa.value.trim() || randFile) runRandTest();
    else triggerSelfTest("status");
  };
  state.copyOutputAction = () => {
    const txt = randOut.textContent || reportPre.textContent || "";
    copyText(txt, randOut.textContent ? randStatus : statusOut);
  };

  host.append(el("fieldset", null,
    el("legend", null, L("GM/T 0005 随机性检测", "GM/T 0005 Randomness Testing")),
    randTa,
    el("div", { className: "min-row" },
      el("label", { className: "min-inline-label" }, L("样本文件：", "Sample File:"), randFileIn),
      btnGenSample,
      btnRunRand,
      el("button", { type: "button", onClick: () => navigateTo("#/op/gmt0005") }, L("完整参数工作台", "Full Workbench")),
      randStatus
    ),
    randOut
  ));
}

function renderGmSectionAudit(host) {
  host.append(el("h2", null, L("密码弱点快速诊断", "Cryptographic Weakness Quick Audit")));
  const auditSel = el("select", null,
    el("option", { value: "rsaWeaknessAudit" }, L("RSA 参数与弱点智能审计 (rsaWeaknessAudit)", "RSA Weakness Audit")),
    el("option", { value: "eccWeaknessAudit" }, L("ECC / SM2 弱点审计与恢复 (eccWeaknessAudit)", "ECC / SM2 Weakness Audit")),
    el("option", { value: "blockModeAudit" }, L("分组密码工作模式假设证伪 (blockModeAudit)", "Block Cipher Mode Audit"))
  );
  const auditTa = el("textarea", { rows: "5", spellcheck: "false", placeholder: L("粘贴 RSA n/e/c 参数、PEM 公钥、ECC/SM2 签名参数或分组密文样本...", "Paste RSA params / PEM, ECC/SM2 signatures, or block ciphertext samples...") });
  const auditStatus = el("output");
  const auditOut = el("pre");

  const runAudit = async () => {
    auditStatus.textContent = L("正在执行弱点审计...", "Running audit...");
    const res = await engine.executeOp(auditSel.value, { dir: "run", input: auditTa.value });
    auditStatus.textContent = res.ok ? `[OK] ${res.elapsedMs} ms` : `[ERR] ${res.error}`;
    auditOut.textContent = res.ok ? res.text : (res.error || "");
  };

  const btnRunAudit = el("button", {
    type: "button",
    onClick: runAudit,
  }, L("执行诊断", "Run Audit"));

  state.primaryAction = runAudit;
  state.copyOutputAction = () => copyText(auditOut.textContent || "", auditStatus);

  host.append(
    el("fieldset", null,
      el("legend", null, L("在线快速审计（100% 本地运算）", "Quick Local Audit")),
      el("div", { className: "min-row" },
        el("label", { className: "min-inline-label" }, L("审计引擎：", "Engine:"), auditSel),
        btnRunAudit,
        el("button", { type: "button", onClick: () => navigateTo("#/op/" + encodeURIComponent(auditSel.value), { opId: auditSel.value, input: auditTa.value }) }, L("打开完整工作台", "Open Full Workbench")),
        auditStatus
      ),
      auditTa,
      auditOut
    ),
    el("h2", null, L("全部密码弱点审计与攻防验证工具", "All Weakness Diagnostic Operations")),
    renderOpTable([
      "rsaWeaknessAudit", "eccWeaknessAudit", "blockModeAudit",
      "sm2NonceRecover", "sm2LeakedK", "sm2KnownPlaintext",
      "sm3LengthExtension", "sm4EcbCodebook", "sm4CbcBitflip",
      "sm4CtrReuse", "sm4GcmForgery", "zucNonceReuse",
    ])
  );
}

async function renderGmSectionEval(host, isStale = () => false) {
  host.append(el("h2", null, L("密评量化自评工作台（GB/T 39786-2021 & GM/T 0115-2021）", "GM/T 0115 Quantitative Compliance Assessment")));
  if (!state.gmEvalMod) {
    state.gmEvalMod = await engine.gm.loadGmEval();
  }
  if (isStale()) return;
  const mod = state.gmEvalMod;
  if (!state.gmEvalState) {
    state.gmEvalState = mod.getGmEvalPreset("demo_l3");
  }

  const levelSel = el("select", {
    onChange: () => {
      state.gmEvalState = mod.switchGmEvalLevel(state.gmEvalState, Number(levelSel.value));
      recalcAndRender();
    },
  },
    el("option", { value: "1" }, L("第一级 (Level 1)", "Level 1")),
    el("option", { value: "2" }, L("第二级 (Level 2)", "Level 2")),
    el("option", { value: "3" }, L("第三级 (Level 3)", "Level 3")),
    el("option", { value: "4" }, L("第四级 (Level 4)", "Level 4"))
  );
  levelSel.value = String(state.gmEvalState.level || 3);

  const presetSel = el("select", null,
    el("option", { value: "demo_l3" }, L("内置三级典型系统演示", "Demo Level 3 System")),
    el("option", { value: "compliant_l3" }, L("第三级全符合基准 (100分)", "Level 3 All-Compliant (100)")),
    el("option", { value: "compliant_l2" }, L("第二级全符合基准 (100分)", "Level 2 All-Compliant (100)")),
    el("option", { value: "compliant_l4" }, L("第四级全符合基准 (100分)", "Level 4 All-Compliant (100)")),
    el("option", { value: "high_risk_demo" }, L("高风险一票否决演示", "High-Risk Veto Demo")),
    el("option", { value: "blank" }, L("空白基线模板", "Blank Template"))
  );

  const btnApplyPreset = el("button", {
    type: "button",
    onClick: () => {
      const p = presetSel.value;
      const lv = Number(levelSel.value);
      state.gmEvalState = p === "blank" ? mod.getGmEvalTemplate(lv, { preset: "blank" }) : mod.getGmEvalPreset(p);
      levelSel.value = String(state.gmEvalState.level);
      sysNameIn.value = state.gmEvalState.systemName || "";
      recalcAndRender();
    },
  }, L("加载预设", "Load Preset"));

  const sysNameIn = el("input", {
    type: "text",
    value: state.gmEvalState.systemName || "",
    placeholder: L("被测信息系统名称", "System Name"),
    onInput: () => {
      state.gmEvalState.systemName = sysNameIn.value;
      updateSummaryOnly();
    },
  });

  const importFileIn = el("input", {
    type: "file",
    accept: ".json,application/json",
    onChange: async () => {
      const f = importFileIn.files && importFileIn.files[0];
      if (!f) return;
      try {
        state.gmEvalState = mod.importGmEvalJson(await f.text());
        levelSel.value = String(state.gmEvalState.level);
        sysNameIn.value = state.gmEvalState.systemName || "";
        recalcAndRender();
      } catch (err) {
        summaryOut.textContent = `[ERR] ${err?.message || String(err)}`;
      }
    },
  });

  const evalStatus = el("output");
  const summaryOut = el("pre");
  const domainsHost = el("div");
  state.copyOutputAction = () => copyText(summaryOut.textContent || "", evalStatus);

  const btnExpMd = el("button", {
    type: "button",
    onClick: () => {
      const res = mod.evaluateGmAssessment(state.gmEvalState);
      downloadData(mod.exportGmEvalMarkdown(res), `gm-eval-L${res.level}.md`, "text/markdown;charset=utf-8");
    },
  }, L("导出报告 .md", "Export .md"));

  const btnExpCsv = el("button", {
    type: "button",
    onClick: () => {
      const res = mod.evaluateGmAssessment(state.gmEvalState);
      downloadData(mod.exportGmEvalCsv(res), `gm-eval-L${res.level}.csv`, "text/csv;charset=utf-8");
    },
  }, L("导出评分表 .csv", "Export .csv"));

  const btnExpJson = el("button", {
    type: "button",
    onClick: () => {
      downloadData(mod.exportGmEvalJson(state.gmEvalState), `gm-eval-L${state.gmEvalState.level}.json`, "application/json;charset=utf-8");
    },
  }, L("导出工程 .json", "Export .json"));

  host.append(
    el("fieldset", null,
      el("legend", null, L("评估配置与导入导出", "Assessment Controls")),
      el("div", { className: "min-row" },
        el("label", { className: "min-inline-label" }, L("安全等级：", "Level:"), levelSel),
        el("label", { className: "min-inline-label" }, L("预设：", "Preset:"), presetSel),
        btnApplyPreset,
        el("label", { className: "min-inline-label" }, L("系统名称：", "System:"), sysNameIn)
      ),
      el("div", { className: "min-actions" },
        el("label", { className: "min-inline-label" }, L("导入工程 JSON：", "Import JSON:"), importFileIn),
        btnExpMd, btnExpCsv, btnExpJson, evalStatus
      )
    ),
    summaryOut,
    domainsHost
  );

  function updateSummaryOnly() {
    const res = mod.evaluateGmAssessment(state.gmEvalState);
    const lines = [
      `${L("综合结论", "Verdict")}: ${res.verdict} | ${L("量化总分", "Total Score")}: ${res.totalScore.toFixed(2)} / 100.00`,
      `${L("技术层面", "Technical")}: ${res.technicalScore.toFixed(2)} | ${L("管理层面", "Management")}: ${res.managementScore.toFixed(2)} | ${L("高风险项", "High Risk")}: ${res.highRiskCount}`,
      `${L("适用指标", "Applicable")}: ${res.summary.applicableIndicators}/${res.summary.totalIndicators} (${L("符合", "Pass")} ${res.summary.compliantCount}, ${L("部分符合", "Partial")} ${res.summary.partialCount}, ${L("不符合", "Fail")} ${res.summary.nonCompliantCount})`,
    ];
    if (res.highRiskNotice) lines.push(`${L("风险提示", "Notice")}: ${res.highRiskNotice}`);
    summaryOut.textContent = lines.join("\n");
    return res;
  }

  function recalcAndRender(focusKey = null) {
    const res = updateSummaryOnly();
    if (!state.gmEvalOpenDomains) {
      state.gmEvalOpenDomains = new Set(res.domains.filter((d) => d.order <= 4).map((d) => d.id || String(d.order)));
    }
    clearNode(domainsHost);

    for (const dom of res.domains) {
      const domKey = dom.id || String(dom.order);
      const det = el("details", { open: state.gmEvalOpenDomains.has(domKey) },
        el("summary", null,
          `${dom.order}. ${isZh() ? dom.name : dom.nameEn} (${L("得分", "Score")} ${dom.score.toFixed(2)} / ${dom.effectiveWeight.toFixed(1)}, ${dom.applicableCount}/${dom.totalIndicatorCount})`
        )
      );
      det.addEventListener("toggle", () => {
        if (det.open) state.gmEvalOpenDomains.add(domKey);
        else state.gmEvalOpenDomains.delete(domKey);
      });
      const tbody = el("tbody");
      for (const ind of dom.indicators) {
        const st = state.gmEvalState.indicators[ind.id];
        const appKey = `${ind.id}:app`;
        const appCb = el("input", {
          type: "checkbox",
          "data-eval-ctrl": appKey,
          checked: Boolean(st.applicable),
          onChange: () => {
            st.applicable = appCb.checked;
            recalcAndRender(appKey);
          },
        });

        let scoreControl;
        if (ind.kind === "technical") {
          const mkBit = (key, lbl) => {
            const ctrlKey = `${ind.id}:${key}`;
            const cb = el("input", {
              type: "checkbox",
              "data-eval-ctrl": ctrlKey,
              checked: Number(st[key]) === 1,
              disabled: !st.applicable,
              onChange: () => {
                st[key] = cb.checked ? 1 : 0;
                recalcAndRender(ctrlKey);
              },
            });
            return el("label", { className: "min-inline-label" }, cb, lbl);
          };
          scoreControl = el("div", { className: "min-row" }, mkBit("d", "D"), mkBit("a", "A"), mkBit("k", "K"));
        } else {
          const statusKey = `${ind.id}:status`;
          const msel = el("select", {
            "data-eval-ctrl": statusKey,
            disabled: !st.applicable,
            onChange: () => {
              st.status = msel.value;
              recalcAndRender(statusKey);
            },
          },
            el("option", { value: "compliant" }, L("符合 (1.0)", "Compliant (1.0)")),
            el("option", { value: "partial" }, L("部分符合 (0.5)", "Partial (0.5)")),
            el("option", { value: "non_compliant" }, L("不符合 (0.0)", "Non-Compliant (0.0)"))
          );
          msel.value = st.status || "non_compliant";
          scoreControl = msel;
        }

        tbody.append(el("tr", null,
          el("td", null, el("code", null, ind.clause)),
          el("td", null, `${isZh() ? ind.name : ind.nameEn}${ind.highRisk ? " [HIGH-RISK]" : ""}`),
          el("td", null, ind.modality),
          el("td", null, appCb),
          el("td", null, scoreControl),
          el("td", null, ind.applicable ? `${ind.finalScore.toFixed(2)} (${ind.verdict})` : L("不适用", "N/A"))
        ));
      }
      det.append(el("div", { className: "min-table-wrap" },
        el("table", { className: "min-table" },
          el("thead", null, el("tr", null,
            el("th", null, L("条款", "Clause")),
            el("th", null, L("指标", "Indicator")),
            el("th", null, L("要求", "Req")),
            el("th", null, L("适用", "App")),
            el("th", null, L("D/A/K 或状态", "D/A/K / Status")),
            el("th", null, L("分值与结论", "Score"))
          )),
          tbody
        )
      ));
      domainsHost.append(det);
    }

    if (focusKey) {
      const target = domainsHost.querySelector(`[data-eval-ctrl="${focusKey.replace(/"/g, '\\"')}"]`);
      if (target && !target.disabled) target.focus({ preventScroll: true });
    }
  }

  recalcAndRender();
}

async function renderGmSectionEdu(host, isStale = () => false) {
  host.append(el("h2", null, L("国密与商密合规专题科普（纯离线）", "GM Standards & Offline Topic Guides")));
  try {
    const std = await engine.gm.loadStandardsData();
    if (isStale()) return;
    const guides = std.GM_TOPIC_GUIDES || [];
    for (const g of guides) {
      const det = el("details", { open: g.id === "sm2" },
        el("summary", null, `${isZh() ? g.titleZh : g.titleEn} [${(g.standards || []).join(" / ")}]`),
        el("p", null, isZh() ? g.summaryZh : g.summaryEn)
      );
      // Keep GM topic quick links focused strictly on certificate & compliance ops
      const cleanOps = (g.opIds || []).filter((id) => id !== "ocspParse");
      if (cleanOps.length) {
        const row = el("div", { className: "min-row" }, el("strong", null, L("相关工具：", "Related Ops:")));
        for (const id of cleanOps) {
          const op = engine.getOp(id);
          if (!op) continue;
          row.append(el("a", { href: "#/op/" + encodeURIComponent(id) }, engine.opName(op)));
        }
        det.append(row);
      }
      host.append(det);
    }
  } catch (err) {
    host.append(el("p", null, `${L("科普专题加载失败", "Failed to load guides")}: ${err?.message || String(err)}`));
  }
}

// ============================================================
// View 4: #/recipe (配方链)
// ============================================================
function renderRecipeView(main) {
  main.append(
    el("h1", null, L("配方链 (Pipeline)", "Recipe Pipeline")),
    el("p", null, L(
      "按顺序串联多个编解码/加解密步骤，单步可独立启用、调整参数与顺序。快捷键 Ctrl+Enter 执行。",
      "Chain multiple operations sequentially with per-step toggles, reordering, and parameters. Press Ctrl+Enter to execute."
    ))
  );

  // Add step panel
  const addSearch = el("input", {
    type: "search",
    placeholder: L("搜索并选择要添加的算法（如 base64, hex, url, aes, sha256）...", "Search an operation to add (e.g. base64, hex, url, aes, sha256)..."),
    spellcheck: "false",
  });
  const addSelect = el("select");

  function populateAddSelect(query) {
    clearNode(addSelect);
    const hits = engine.searchOps(query || "", { limit: 60 });
    for (const h of hits) {
      addSelect.append(el("option", { value: h.id }, `${h.name} (${h.id}) — ${h.catName}`));
    }
  }
  populateAddSelect("");
  addSearch.addEventListener("input", () => populateAddSelect(addSearch.value));

  async function addStepById(opId, preferredDir = null) {
    if (!opId) return;
    await engine.ensureOp(opId).catch(() => {});
    const spec = engine.getOpViewSpec(opId);
    if (!spec) return;
    const dir = preferredDir && spec.directions.some((d) => d.direction === preferredDir)
      ? preferredDir
      : spec.defaultDir;
    state.recipeSteps.push({
      uid: state.recipeSeq++,
      opId: spec.id,
      dir,
      enabled: true,
      params: { ...spec.defaultParams },
    });
    renderSteps();
  }

  const btnAdd = el("button", { type: "button", onClick: () => addStepById(addSelect.value) }, L("添加到末尾", "Add Step"));

  const presetRow = el("div", { className: "min-row" },
    el("span", null, L("常用配方：", "Quick Presets:")),
    el("button", {
      type: "button",
      onClick: async () => {
        state.recipeSteps = [];
        await addStepById("url", "decode");
        await addStepById("base64", "decode");
      },
    }, L("URL 解码 -> Base64 解码", "URL Decode -> Base64 Decode")),
    el("button", {
      type: "button",
      onClick: async () => {
        state.recipeSteps = [];
        await addStepById("base16", "decode");
        await addStepById("base64", "decode");
      },
    }, L("Hex 解码 -> Base64 解码", "Hex Decode -> Base64 Decode")),
    el("button", {
      type: "button",
      onClick: async () => {
        state.recipeSteps = [];
        await addStepById("base64", "encode");
        await addStepById("sha256", "run");
      },
    }, L("Base64 编码 -> SHA-256", "Base64 Encode -> SHA-256")),
    el("button", {
      type: "button",
      onClick: () => {
        state.recipeSteps = [];
        renderSteps();
      },
    }, L("清空全部步骤", "Clear All Steps"))
  );

  main.append(el("fieldset", null,
    el("legend", null, L("添加步骤", "Add Step")),
    el("div", { className: "min-row" }, addSearch, addSelect, btnAdd),
    presetRow
  ));

  const stepsHost = el("div", { id: "recipeStepsHost" });
  main.append(stepsHost);

  function renderSteps() {
    clearNode(stepsHost);
    if (!state.recipeSteps.length) {
      stepsHost.append(el("p", null, L("当前配方链为空，请从上方添加步骤或加载常用配方。", "No steps yet. Add a step or choose a preset above.")));
      return;
    }

    state.recipeSteps.forEach((step, idx) => {
      const spec = engine.getOpViewSpec(step.opId, step.params);
      if (!spec) return;

      const cbEnable = el("input", {
        type: "checkbox",
        checked: step.enabled !== false,
        onChange: () => { step.enabled = cbEnable.checked; },
      });

      const dirSel = el("select", {
        onChange: () => {
          step.dir = dirSel.value;
          renderSteps();
        },
      }, ...spec.directions.map((d) => el("option", { value: d.direction }, `${d.label} (${d.direction})`)));
      dirSel.value = step.dir;

      const fs = el("fieldset", null,
        el("legend", null, `${L("步骤", "Step")} #${idx + 1}: ${spec.name} (${spec.id})`),
        el("div", { className: "min-row" },
          el("label", { className: "min-inline-label" }, cbEnable, L("启用", "Enabled")),
          el("label", { className: "min-inline-label" }, L("方向：", "Direction:"), dirSel),
          el("button", {
            type: "button",
            disabled: idx === 0,
            onClick: () => {
              const tmp = state.recipeSteps[idx - 1];
              state.recipeSteps[idx - 1] = state.recipeSteps[idx];
              state.recipeSteps[idx] = tmp;
              renderSteps();
            },
          }, L("上移", "Up")),
          el("button", {
            type: "button",
            disabled: idx === state.recipeSteps.length - 1,
            onClick: () => {
              const tmp = state.recipeSteps[idx + 1];
              state.recipeSteps[idx + 1] = state.recipeSteps[idx];
              state.recipeSteps[idx] = tmp;
              renderSteps();
            },
          }, L("下移", "Down")),
          el("button", {
            type: "button",
            onClick: () => {
              state.recipeSteps.splice(idx, 1);
              renderSteps();
            },
          }, L("删除", "Remove")),
          el("a", { href: "#/op/" + encodeURIComponent(spec.id) }, L("打开单页", "Open Op"))
        )
      );

      const visParams = spec.params.filter((p) => !p.hiddenByIoView && (!p.dir || p.dir === step.dir));
      if (visParams.length) {
        const pDet = el("details", null, el("summary", null, `${L("步骤参数", "Step Parameters")} (${visParams.length})`));
        const pGrid = el("div", { className: "min-param-grid" });
        for (const p of visParams) pGrid.append(renderParamControl(p, step.params, null, `step_${step.uid}_`));
        pDet.append(pGrid);
        fs.append(pDet);
      }

      stepsHost.append(fs);
    });
  }
  renderSteps();

  // IO & trace
  const inTa = el("textarea", {
    id: "recipeIn",
    rows: "6",
    spellcheck: "false",
    value: state.recipeInput,
    placeholder: L("配方链输入文本...", "Pipeline input text..."),
    onInput: () => { state.recipeInput = inTa.value; },
  });
  const fileIn = el("input", {
    type: "file",
    onChange: async () => {
      const f = fileIn.files && fileIn.files[0];
      if (!f) return;
      state.recipeFile = await readFileEntry(f);
      statusOut.textContent = `${L("已载入文件", "Loaded file")}: ${state.recipeFile.name} (${fmtBytes(state.recipeFile.size)})`;
    },
  });
  const outTa = el("textarea", {
    id: "recipeOut",
    rows: "6",
    readOnly: true,
    spellcheck: "false",
    placeholder: L("最终输出显示在此...", "Final pipeline output appears here..."),
  });
  const statusOut = el("output");
  const traceHost = el("div");

  async function runRecipe() {
    if (!state.recipeSteps.length) {
      statusOut.textContent = L("请先添加至少一个步骤。", "Please add at least one step first.");
      return;
    }
    statusOut.textContent = L("正在执行配方链...", "Executing pipeline...");
    const runSteps = state.recipeSteps.map((s) => {
      const params = { ...(s.params || {}) };
      if (s.opId === "certRevocationCheck" && params.online === true) {
        params.confirmNetwork = (reqInfo) => openOcspConsentDialog(reqInfo);
      }
      return { opId: s.opId, dir: s.dir, enabled: s.enabled, params };
    });

    const res = await engine.runRecipeSteps(runSteps, inTa.value, {
      rawBytes: state.recipeFile ? state.recipeFile.bytes : null,
      fileName: state.recipeFile ? state.recipeFile.name : "",
    });
    outTa.value = res.finalOutput || "";
    statusOut.textContent = res.ok
      ? L(`[OK] 配方链执行完成（共 ${res.steps.length} 步）。`, `[OK] Pipeline finished (${res.steps.length} steps).`)
      : L(`[ERR] 在第 ${res.failedAt + 1} 步失败：${res.error}`, `[ERR] Failed at step ${res.failedAt + 1}: ${res.error}`);

    clearNode(traceHost);
    const tbody = el("tbody");
    for (const st of res.steps || []) {
      const stText = st.skipped ? L("跳过", "Skipped") : (st.ok ? "[OK]" : `[ERR] ${st.error || ""}`);
      const preview = String(st.output ?? "");
      const shown = preview.length > 300 ? preview.slice(0, 300) + "..." : preview;
      tbody.append(el("tr", null,
        el("td", null, String(st.index + 1)),
        el("td", null, `${st.name || st.opId} (${st.opId})`),
        el("td", null, st.dir || "-"),
        el("td", null, stText),
        el("td", null, st.elapsedMs != null ? `${st.elapsedMs} ms` : "-"),
        el("td", null, el("pre", { className: "min-cell-pre" }, shown)),
        el("td", null, el("button", { type: "button", onClick: () => copyText(preview, statusOut) }, L("复制", "Copy")))
      ));
    }
    traceHost.append(el("fieldset", null,
      el("legend", null, L("逐步骤执行跟踪表", "Step-by-Step Execution Trace")),
      el("div", { className: "min-table-wrap" },
        el("table", { className: "min-table" },
          el("thead", null, el("tr", null,
            el("th", null, "#"),
            el("th", null, L("算法", "Operation")),
            el("th", null, L("方向", "Dir")),
            el("th", null, L("状态", "Status")),
            el("th", null, L("耗时", "Time")),
            el("th", null, L("步骤输出", "Step Output")),
            el("th", null, L("操作", "Action"))
          )),
          tbody
        )
      )
    ));
  }

  state.primaryAction = runRecipe;
  state.copyOutputAction = () => {
    if (!outTa.value) {
      statusOut.textContent = L("当前最终输出为空，无可复制内容。", "Final output is empty; nothing to copy.");
      return;
    }
    copyText(outTa.value, statusOut);
  };
  state.swapAction = () => {
    if (!outTa.value) {
      statusOut.textContent = L("当前最终输出为空，无可送入输入的内容。", "Final output is empty; nothing to move to input.");
      return;
    }
    state.recipeInput = outTa.value;
    state.recipeFile = null;
    inTa.value = outTa.value;
    fileIn.value = "";
    statusOut.textContent = L("已将配方链输出送入输入。", "Moved pipeline output into input.");
  };

  main.append(
    el("div", { className: "min-actions" },
      el("button", { type: "button", onClick: runRecipe }, L("执行配方链 (Ctrl+Enter)", "Run Recipe (Ctrl+Enter)")),
      el("button", { type: "button", onClick: () => copyText(outTa.value, statusOut) }, L("复制最终输出", "Copy Output")),
      el("button", { type: "button", onClick: () => downloadData(outTa.value, "ebcrypto-recipe-output.txt", "text/plain;charset=utf-8") }, L("下载输出", "Download")),
      el("button", {
        type: "button",
        onClick: () => {
          state.recipeInput = "";
          state.recipeFile = null;
          inTa.value = "";
          outTa.value = "";
          fileIn.value = "";
          clearNode(traceHost);
          statusOut.textContent = L("已清空 IO。", "IO cleared.");
        },
      }, L("清空 IO", "Clear IO")),
      statusOut
    ),
    el("div", { className: "min-io-grid" },
      el("fieldset", null,
        el("legend", null, L("输入", "Input")),
        inTa,
        el("div", { className: "min-row" }, el("label", { className: "min-inline-label" }, L("或文件输入：", "Or File:"), fileIn))
      ),
      el("fieldset", null,
        el("legend", null, L("最终输出", "Final Output")),
        outTa
      )
    ),
    traceHost
  );
}

// ============================================================
// View 5: #/quickconv (快速换算)
// ============================================================
function renderQuickConvView(main) {
  main.append(
    el("h1", null, L("快速换算 (QuickConv)", "Quick Converter")),
    el("p", null, L("输入任意文本或整数（支持 0x/0b/0o/十进制），即时对照全格式编码与进制表示。", "Type any text or integer (0x/0b/0o/dec) for instant multi-format & radix conversions."))
  );

  const ta = el("textarea", {
    id: "qcInput",
    rows: "4",
    spellcheck: "false",
    value: state.quickConvInput,
    placeholder: L("输入任意字符串（如 flag{test} 或 0xdeadbeef 或 2026）...", "Enter any text or integer (e.g. flag{test}, 0xdeadbeef, 2026)..."),
  });
  const statsOut = el("output");
  const statusOut = el("output");
  const tableHost = el("div");

  let lastRows = [];
  function update() {
    state.quickConvInput = ta.value;
    const r = engine.quickConvert(ta.value);
    statsOut.textContent = `${L("字符数", "Chars")}: ${r.chars} | UTF-16: ${r.utf16Units} | UTF-8: ${r.utf8Bytes} B`;

    const rows = [
      [L("Hex (紧凑)", "Hex (Compact)"), r.hex],
      [L("Hex (空格分隔)", "Hex (Spaced)"), r.hexSpaced],
      ["Base64", r.base64],
      ["Base64URL", r.base64url],
      [L("二进制 (Binary)", "Binary"), r.binary],
      [L("十进制字节 (Decimal)", "Decimal Bytes"), r.decimalBytes],
      [L("八进制字节 (Octal)", "Octal Bytes"), r.octalBytes],
      [L("URL 编码", "URL Encoded"), r.urlEncoded],
      [L("Unicode 转义", "Unicode Escape"), r.unicodeEscape],
      [L("HTML 实体", "HTML Entities"), r.htmlEntities],
      [L("反转字符串", "Reversed"), r.reversed],
    ];
    if (r.intConversions) {
      rows.push(
        [L("整数 · 十进制 (Dec)", "Integer · Dec"), r.intConversions.dec],
        [L("整数 · 十六进制 (Hex)", "Integer · Hex"), r.intConversions.hex],
        [L("整数 · 二进制 (Bin)", "Integer · Bin"), r.intConversions.bin],
        [L("整数 · 八进制 (Oct)", "Integer · Oct"), r.intConversions.oct]
      );
    }
    lastRows = rows;

    const tbody = el("tbody");
    for (const [label, val] of rows) {
      tbody.append(el("tr", null,
        el("td", null, el("strong", null, label)),
        el("td", null, el("pre", { className: "min-cell-pre" }, val)),
        el("td", null, el("button", { type: "button", onClick: () => copyText(val, statusOut) }, L("复制", "Copy")))
      ));
    }

    clearNode(tableHost);
    tableHost.append(el("div", { className: "min-table-wrap" },
      el("table", { className: "min-table" },
        el("thead", null, el("tr", null,
          el("th", null, L("格式", "Format")),
          el("th", null, L("转换结果", "Value")),
          el("th", null, L("操作", "Action"))
        )),
        tbody
      )
    ));
  }

  ta.addEventListener("input", update);

  state.primaryAction = () => {
    update();
    statusOut.textContent = L("已刷新全格式换算结果。", "Conversions refreshed.");
  };
  state.copyOutputAction = () => {
    if (!ta.value) {
      statusOut.textContent = L("当前无输入可复制换算结果。", "Enter text first to copy conversions.");
      return;
    }
    const text = lastRows.map(([label, val]) => `${label}: ${val}`).join("\n");
    copyText(text, statusOut);
  };

  main.append(
    el("fieldset", null,
      el("legend", null, L("实时输入", "Live Input")),
      ta,
      el("div", { className: "min-row" },
        el("button", { type: "button", onClick: () => { ta.value = "flag{EBCrypto_2026}"; update(); } }, L("文本样例", "Text Sample")),
        el("button", { type: "button", onClick: () => { ta.value = "0xdeadbeef"; update(); } }, L("整数样例 (0xdeadbeef)", "Int Sample")),
        el("button", { type: "button", onClick: () => { ta.value = ""; update(); } }, L("清空", "Clear")),
        statsOut,
        statusOut
      )
    ),
    tableHost
  );

  update();
}

// ============================================================
// View 6: #/inspect (字符分析)
// ============================================================
function renderInspectView(main) {
  main.append(
    el("h1", null, L("字符与不可见码点分析 (Inspector)", "Character & Invisible Codepoint Inspector")),
    el("p", null, L("逐字符展示 Unicode 码点、UTF-8 与 UTF-16 编码，快速发现零宽字符、控制符与双向控制符。", "Inspect every Unicode codepoint, UTF-8/UTF-16 bytes, and detect zero-width or control characters."))
  );

  const ta = el("textarea", {
    id: "insInput",
    rows: "4",
    spellcheck: "false",
    value: state.inspectInput,
    placeholder: L("粘贴待检文本（支持零宽隐写字符、控制符、中文与 Emoji 码点检测）...", "Paste text to inspect codepoints, UTF-8, UTF-16, and invisible chars..."),
  });
  const cbInv = el("input", {
    id: "insOnlyInv",
    type: "checkbox",
    checked: state.inspectOnlyInv,
    onChange: () => { state.inspectOnlyInv = cbInv.checked; update(); },
  });
  const cbNonAscii = el("input", {
    id: "insOnlyNonAscii",
    type: "checkbox",
    checked: state.inspectOnlyNonAscii,
    onChange: () => { state.inspectOnlyNonAscii = cbNonAscii.checked; update(); },
  });
  const summaryOut = el("output");
  const statusOut = el("output");
  const tableHost = el("div");

  function update() {
    state.inspectInput = ta.value;
    const res = engine.inspectCharacters(ta.value);
    summaryOut.textContent = `${L("总字符", "Total")}: ${res.totalChars} | UTF-8: ${res.utf8Bytes} B | ${L("不可见字符", "Invisible")}: ${res.invisibleCount} | ${L("非 ASCII", "Non-ASCII")}: ${res.nonAsciiCount}${res.truncated ? " [>4096 truncated]" : ""}`;

    const items = res.items.filter((it) => {
      if (state.inspectOnlyInv && !it.isInvisible) return false;
      if (state.inspectOnlyNonAscii && it.decimal <= 0x7f) return false;
      return true;
    });

    const tbody = el("tbody");
    for (const it of items) {
      tbody.append(el("tr", null,
        el("td", null, String(it.index)),
        el("td", null, el("code", null, it.display)),
        el("td", null, el("code", null, it.codePoint)),
        el("td", null, String(it.decimal)),
        el("td", null, el("code", null, it.utf8)),
        el("td", null, el("code", null, it.utf16)),
        el("td", null, it.isInvisible ? L("是", "Yes") : "")
      ));
    }

    clearNode(tableHost);
    if (!items.length) {
      tableHost.append(el("p", null, L("当前筛选条件下无字符记录。", "No characters match current filters.")));
      return;
    }
    tableHost.append(el("div", { className: "min-table-wrap" },
      el("table", { className: "min-table" },
        el("thead", null, el("tr", null,
          el("th", null, L("索引", "Index")),
          el("th", null, L("字符", "Char")),
          el("th", null, L("码点", "CodePoint")),
          el("th", null, L("十进制", "Dec")),
          el("th", null, "UTF-8 (Hex)"),
          el("th", null, "UTF-16"),
          el("th", null, L("不可见", "Invisible"))
        )),
        tbody
      )
    ));
  }

  ta.addEventListener("input", update);

  state.primaryAction = () => {
    update();
    statusOut.textContent = L("已刷新字符码点分析。", "Character analysis refreshed.");
  };
  state.copyOutputAction = () => {
    if (!ta.value) {
      statusOut.textContent = L("当前无待复制的清洗结果。", "Enter text first to copy cleaned text.");
      return;
    }
    const res = engine.inspectCharacters(ta.value);
    const cleaned = res.items.filter((i) => !i.isInvisible).map((i) => i.char).join("");
    copyText(cleaned, statusOut);
  };

  main.append(
    el("fieldset", null,
      el("legend", null, L("待分析文本与筛选", "Text & Filters")),
      ta,
      el("div", { className: "min-row" },
        el("label", { className: "min-inline-label", for: "insOnlyInv" }, cbInv, L("仅显示不可见 / 控制字符", "Only invisible / control chars")),
        el("label", { className: "min-inline-label", for: "insOnlyNonAscii" }, cbNonAscii, L("仅显示非 ASCII 字符", "Only non-ASCII chars"))
      ),
      el("div", { className: "min-actions" },
        el("button", {
          type: "button",
          onClick: () => {
            ta.value = "flag\u200b{\u200czero_\u200dwidth\ufeff_国密}";
            update();
          },
        }, L("填入零宽隐写样例", "Insert Zero-Width Sample")),
        el("button", {
          type: "button",
          onClick: () => {
            const res = engine.inspectCharacters(ta.value);
            const cleaned = res.items.filter((i) => !i.isInvisible).map((i) => i.char).join("");
            copyText(cleaned, statusOut);
          },
        }, L("剥离不可见字符并复制", "Strip Invisible & Copy")),
        el("button", { type: "button", onClick: () => { ta.value = ""; update(); } }, L("清空", "Clear")),
        summaryOut,
        statusOut
      )
    ),
    tableHost
  );

  update();
}

// ============================================================
// View 7: #/all (全部算法 — 1,030+ ops)
// ============================================================
function renderAllView(main) {
  main.append(
    el("h1", null, `${L("全部算法目录", "All Operations")} (${engine.OPS.length})`),
    el("p", null, L("按分类或关键词（中/英文/别名/#标签）实时筛选全部已注册算法。", "Filter all registered operations by category, name, alias, or #tag."))
  );

  const tree = engine.getCatalogTree();
  const catSel = el("select", {
    id: "allCatSelect",
    onChange: () => {
      state.allCat = catSel.value;
      state.allShowAll = false;
      updateList();
    },
  },
    el("option", { value: "" }, `${L("全部分类", "All Categories")} (${engine.OPS.length})`),
    ...tree.map((c) => el("option", { value: c.id }, `${c.name} (${c.count})`))
  );
  catSel.value = state.allCat;

  const qInput = el("input", {
    id: "allSearchInput",
    type: "search",
    value: state.allQuery,
    placeholder: L("筛选算法名 / ID / 别名 / #标签...", "Filter by name / ID / alias / #tag..."),
    spellcheck: "false",
    onInput: () => {
      state.allQuery = qInput.value;
      state.allShowAll = false;
      updateList();
    },
  });
  const countOut = el("output");
  const listHost = el("div");

  main.append(
    el("div", { className: "min-row" },
      el("label", { className: "min-inline-label", for: "allCatSelect" }, L("分类：", "Category:"), catSel),
      el("label", { className: "min-inline-label", for: "allSearchInput" }, L("搜索：", "Search:"), qInput),
      el("button", {
        type: "button",
        onClick: () => {
          state.allCat = "";
          state.allQuery = "";
          state.allShowAll = false;
          catSel.value = "";
          qInput.value = "";
          updateList();
        },
      }, L("重置", "Reset")),
      countOut
    ),
    listHost
  );

  function updateList() {
    const items = engine.searchOps(state.allQuery, { limit: 0, catId: state.allCat || null });
    countOut.textContent = L(`匹配 ${items.length} / ${engine.OPS.length} 项算法`, `Matched ${items.length} / ${engine.OPS.length} ops`);

    clearNode(listHost);
    if (!items.length) {
      listHost.append(el("p", null, L("没有匹配的算法。", "No operations matched.")));
      return;
    }

    const slice = state.allShowAll ? items : items.slice(0, 200);
    const tbody = el("tbody");
    for (const item of slice) {
      const fav = state.favorites.has(item.id);
      const favBtn = el("button", {
        type: "button",
        onClick: () => {
          const added = toggleFavorite(item.id);
          favBtn.textContent = added ? L("已收藏", "Favorited") : L("收藏", "Fav");
        },
      }, fav ? L("已收藏", "Favorited") : L("收藏", "Fav"));

      tbody.append(el("tr", null,
        el("td", null, el("a", { href: "#/op/" + encodeURIComponent(item.id) }, item.bilingualName || item.name)),
        el("td", null, el("code", null, item.id)),
        el("td", null, item.catName),
        el("td", null, item.desc || ""),
        el("td", null, el("div", { className: "min-row" },
          el("a", { href: "#/op/" + encodeURIComponent(item.id) }, L("打开", "Open")),
          favBtn
        ))
      ));
    }

    listHost.append(el("div", { className: "min-table-wrap" },
      el("table", { className: "min-table" },
        el("thead", null, el("tr", null,
          el("th", null, L("算法名称", "Name")),
          el("th", null, "ID"),
          el("th", null, L("分类", "Category")),
          el("th", null, L("说明", "Description")),
          el("th", null, L("操作", "Actions"))
        )),
        tbody
      )
    ));

    if (!state.allShowAll && items.length > 200) {
      listHost.append(el("div", { className: "min-actions" },
        el("button", {
          type: "button",
          onClick: () => {
            state.allShowAll = true;
            updateList();
          },
        }, L(`显示全部 ${items.length} 项算法`, `Show All ${items.length} Operations`))
      ));
    }
  }

  updateList();
}

// ============================================================
// View 8A: #/plugins (扩展管理)
// ============================================================
async function renderPluginsView(main, isStale = () => false) {
  main.append(
    el("h1", null, L("扩展插件管理", "Plugin & Addon Manager")),
    el("p", null, L("动态挂载内置扩展包或本地/外部 ESM 插件，卸载时自动回收注册项。", "Dynamically toggle built-in addons or load local/remote ESM plugins with clean lifecycle teardown."))
  );

  const statusOut = el("output");
  const contentHost = el("div");
  main.append(el("div", { className: "min-row" }, statusOut), contentHost);

  let host;
  try {
    host = await engine.plugins.loadHost();
  } catch (err) {
    if (!isStale()) statusOut.textContent = `[ERR] ${err?.message || String(err)}`;
    return;
  }
  if (isStale()) return;

  function redraw() {
    clearNode(contentHost);
    const loaded = host.listPlugins();
    const loadedMap = new Map(loaded.map((p) => [p.id, p]));

    // Built-in addons
    const builtinFs = el("fieldset", null, el("legend", null, L("内置扩展包", "Built-in Addons")));
    const bTbody = el("tbody");
    for (const addon of engine.plugins.builtinAddons || []) {
      const isOn = loadedMap.has(addon.id);
      const btn = el("button", {
        type: "button",
        onClick: async () => {
          btn.disabled = true;
          try {
            if (isOn) {
              host.uninstall(addon.id);
              statusOut.textContent = L(`已停用扩展：${addon.id}`, `Disabled addon: ${addon.id}`);
            } else {
              await host.loadFromUrl(addon.url);
              statusOut.textContent = L(`已启用扩展：${addon.id}`, `Enabled addon: ${addon.id}`);
            }
            updateStaticChrome();
            renderSidebar();
            redraw();
          } catch (err) {
            statusOut.textContent = `[ERR] ${err?.message || String(err)}`;
            btn.disabled = false;
          }
        },
      }, isOn ? L("停用", "Disable") : L("启用", "Enable"));

      bTbody.append(el("tr", null,
        el("td", null, isZh() ? addon.name : (addon.nameEn || addon.name)),
        el("td", null, el("code", null, addon.id)),
        el("td", null, isOn ? L("已启用", "Enabled") : L("未启用", "Disabled")),
        el("td", null, btn)
      ));
    }
    builtinFs.append(el("div", { className: "min-table-wrap" },
      el("table", { className: "min-table" },
        el("thead", null, el("tr", null,
          el("th", null, L("名称", "Name")),
          el("th", null, "ID"),
          el("th", null, L("状态", "Status")),
          el("th", null, L("操作", "Action"))
        )),
        bTbody
      )
    ));
    contentHost.append(builtinFs);

    // Custom ESM URL loader (requires native <dialog> consent if remote origin)
    const urlIn = el("input", { type: "url", placeholder: "./addons/my-plugin/index.js" });
    const btnLoadUrl = el("button", {
      type: "button",
      onClick: async () => {
        const u = urlIn.value.trim();
        if (!u) return;
        try {
          let confirmed = false;
          if (host.isRemoteSource(u)) {
            confirmed = await openConsentDialog({
              title: L("远程扩展模块加载确认", "Remote Plugin Load Consent"),
              desc: L("您即将加载跨源外部 JavaScript 模块。外部代码将在当前页面权限内运行，请仅确认可信来源。", "You are loading a cross-origin ES module. Only approve trusted sources."),
              details: [[L("模块 URL", "Module URL"), u]],
              cancelLabel: L("取消加载", "Cancel"),
              confirmLabel: L("信任并加载", "Trust & Load"),
            });
            if (!confirmed) {
              statusOut.textContent = L("已取消远程插件加载。", "Remote plugin load cancelled.");
              return;
            }
          }
          await host.loadFromUrl(u, { confirmed });
          urlIn.value = "";
          statusOut.textContent = L("扩展加载成功。", "Plugin loaded.");
          updateStaticChrome();
          renderSidebar();
          redraw();
        } catch (err) {
          statusOut.textContent = `[ERR] ${err?.message || String(err)}`;
        }
      },
    }, L("加载扩展 URL", "Load Plugin URL"));

    contentHost.append(el("fieldset", null,
      el("legend", null, L("加载自定义 ESM 扩展", "Load Custom ESM Plugin")),
      el("div", { className: "min-row" }, urlIn, btnLoadUrl)
    ));

    // Loaded plugins list
    const loadedFs = el("fieldset", null, el("legend", null, `${L("当前已激活扩展", "Active Plugins")} (${loaded.length})`));
    if (!loaded.length) {
      loadedFs.append(el("p", null, L("当前未加载任何扩展插件。", "No active plugins.")));
    } else {
      const lTbody = el("tbody");
      for (const p of loaded) {
        lTbody.append(el("tr", null,
          el("td", null, p.name),
          el("td", null, el("code", null, p.id)),
          el("td", null, p.version),
          el("td", null, String((p.ops || []).length)),
          el("td", null, el("button", {
            type: "button",
            onClick: () => {
              host.uninstall(p.id);
              statusOut.textContent = L(`已卸载扩展：${p.id}`, `Uninstalled plugin: ${p.id}`);
              updateStaticChrome();
              renderSidebar();
              redraw();
            },
          }, L("卸载", "Uninstall")))
        ));
      }
      loadedFs.append(el("div", { className: "min-table-wrap" },
        el("table", { className: "min-table" },
          el("thead", null, el("tr", null,
            el("th", null, L("名称", "Name")),
            el("th", null, "ID"),
            el("th", null, L("版本", "Version")),
            el("th", null, L("新增算法数", "Ops Added")),
            el("th", null, L("操作", "Action"))
          )),
          lTbody
        )
      ));
    }
    contentHost.append(loadedFs);
  }

  redraw();
}

// ============================================================
// View 8B: #/about (关于与零 UI 耦合架构验证)
// ============================================================
async function renderAboutView(main, isStale = () => false) {
  let lic = engine.env.OPENSOURCE_LICENSE;
  try { lic = await engine.env.loadLicense(); } catch { /* fallback */ }
  let fp = "";
  try { fp = await engine.env.licensePublicKeyFingerprint(); } catch { /* ignore */ }
  if (isStale()) return;
  const smSnap = engine.gm.getSmModuleStatus();
  const sheets = Array.from(document.styleSheets || []).map((s) => s.href || "(inline)");

  main.append(
    el("h1", null, L("关于 · 码小妹 EBCrypto 极简原生模式", "About · EBCrypto Ultra-Minimal Native Mode")),
    el("fieldset", null,
      el("legend", null, L("版本与运行概览", "Version & Runtime Summary")),
      el("dl", { className: "min-kv-list" },
        el("dt", null, L("版本", "Version")),
        el("dd", null, `v${engine.version}`),
        el("dt", null, L("已注册算法与分类", "Registered Ops & Categories")),
        el("dd", null, `${engine.OPS.length} ops / ${engine.CATEGORIES.length} categories`),
        el("dt", null, L("当前语言与方向", "Locale & Direction")),
        el("dd", null, `${engine.i18n.getLocale()} (${engine.i18n.getDir()})`),
        el("dt", null, L("授权形态", "License")),
        el("dd", null, `${lic?.edition || lic?.type || "Open Source"} ${fp ? `(Key FP: ${fp.slice(0, 16)}...)` : ""}`),
        el("dt", null, L("商密自检状态 (GM/T 0028)", "SM Self-Test State (GM/T 0028)")),
        el("dd", null, `${String(smSnap.state || "uninitialized").toUpperCase()} (epoch=${smSnap.epoch ?? 0})`)
      )
    ),
    el("fieldset", null,
      el("legend", null, L("零 UI / 零字体耦合架构自检", "Zero-UI / Zero-Font Decoupling Self-Audit")),
      el("ul", null,
        el("li", null, L("唯一计算依赖：仅导入 src/engine/index.js (createToolboxEngine)，零 React / 零框架 / 零构建步骤。", "Exclusive engine import: src/engine/index.js (createToolboxEngine); zero React, zero frameworks, zero build step.")),
        el("li", null, `${L("当前页面加载的样式表", "Loaded stylesheets")} (${sheets.length}): ${sheets.join(", ") || "none"}`),
        el("li", null, L("自定义字体包 (fonts.css / 天珩字库 / Material Symbols / KaTeX)：0 个加载，100% 跟随浏览器原生字体与系统明暗配色 (color-scheme: light dark)。", "Custom fonts (fonts.css / icons / KaTeX): 0 loaded; 100% native browser fonts & OS color-scheme.")),
        el("li", null, L("纯前端零外发：除经原生 <dialog> 显式确认的在线 OCSP / 远程插件外，所有计算均在本地完成。", "100% local offline execution unless explicitly approved via native <dialog> consent."))
      )
    ),
    el("div", { className: "min-actions" },
      el("a", { href: "index.html#/about" }, L("切换到完整界面", "Switch to Full UI")),
      el("a", { href: "https://github.com/Henglie/EBCrypto", target: "_blank", rel: "noopener noreferrer" }, "GitHub · Henglie/EBCrypto")
    )
  );
}

// ============================================================
// View 8C: Graceful Unknown / Full-UI-Only Route Fallback
// ============================================================
function renderUnknownRouteView(main, routeInfo) {
  const seg = routeInfo?.rawRoute || "";
  const fullHash = routeInfo?.fullHash && routeInfo.fullHash.startsWith("#/") ? routeInfo.fullHash : "#/home";

  const knownFullUiRoutes = {
    nodes: {
      zhName: "节点画布工作台 (#/nodes)",
      enName: "Node Graph Workbench (#/nodes)",
      zhNote: "节点连线画布依赖图形化交互视图，极简原生模式推荐使用原生「配方链」串联多步算法，或直接切换至完整界面打开节点画布。",
      enNote: "The visual node graph requires full-UI canvas rendering. Use the native Recipe Pipeline here, or open the Node Graph directly in the Full UI.",
      alts: [
        { href: "#/recipe", label: L("打开原生配方链 (#/recipe)", "Open Native Recipe Pipeline (#/recipe)") },
        { href: "#/home", label: L("返回首页一把梭", "Back to Smart Decode") },
      ],
    },
    codeimg: {
      zhName: "图形编码图鉴 (#/codeimg)",
      enName: "Visual Cipher & Code Reference (#/codeimg)",
      zhNote: "图形编码对照图鉴面向完整视觉模式提供，极简原生模式可在「全部算法」中检索对应的符号/图形编解码算法，或切至完整界面查阅图鉴。",
      enNote: "The visual code chart gallery is provided in the Full UI. Browse symbol/visual cipher ops in All Operations or open the chart in the Full UI.",
      alts: [
        { href: "#/all", label: L("浏览全部算法目录 (#/all)", "Browse All Operations (#/all)") },
        { href: "#/home", label: L("返回首页一把梭", "Back to Smart Decode") },
      ],
    },
    references: {
      zhName: "编码参考对照表 (#/references)",
      enName: "Reference Tables (#/references)",
      zhNote: "参考对照表页面面向完整界面提供，极简原生模式可使用「快速换算」与「字符分析」实时查看编码与 Unicode 码点。",
      enNote: "Reference tables are available in the Full UI. Use QuickConv or Character Inspector here for live encoding and Unicode inspection.",
      alts: [
        { href: "#/quickconv", label: L("打开快速换算 (#/quickconv)", "Open QuickConv (#/quickconv)") },
        { href: "#/inspect", label: L("打开字符分析 (#/inspect)", "Open Inspector (#/inspect)") },
      ],
    },
    tools: {
      zhName: "本地工具管理 (#/tools)",
      enName: "Local Tools Manager (#/tools)",
      zhNote: "本地工具管理面板面向完整界面提供，极简原生模式可在「扩展」与「全部算法」中使用所有纯前端算法与已挂载扩展。",
      enNote: "The local tools panel is provided in the Full UI. Use Plugins or All Operations here for local pure-frontend ops and addons.",
      alts: [
        { href: "#/plugins", label: L("打开扩展管理 (#/plugins)", "Open Plugins (#/plugins)") },
        { href: "#/all", label: L("浏览全部算法 (#/all)", "Browse All Operations (#/all)") },
      ],
    },
  };

  const info = knownFullUiRoutes[seg] || null;
  const title = info
    ? L(`完整界面专属视图：${info.zhName}`, `Full-UI Route: ${info.enName}`)
    : L(`未识别的路由：#/${seg}`, `Unrecognized Route: #/${seg}`);
  const desc = info
    ? L(info.zhNote, info.enNote)
    : L(
      "极简原生模式暂未定义此路由。您可以点击下方链接在完整界面中打开相同路由，或跳转至等效原生页面。",
      "This route is not defined in Ultra-Minimal Native Mode. Open the exact route in the Full UI below, or jump to an equivalent native view."
    );

  const actions = el("div", { className: "min-actions" },
    el("a", { href: "index.html" + fullHash }, L("在完整界面打开此路由", "Open This Route in Full UI"))
  );
  const alts = info ? info.alts : [
    { href: "#/home", label: L("返回首页一把梭 (#/home)", "Back to Smart Decode (#/home)") },
    { href: "#/all", label: L("浏览全部算法 (#/all)", "Browse All Operations (#/all)") },
    { href: "#/gm", label: L("打开国密合规 (#/gm)", "Open GM Compliance (#/gm)") },
  ];
  for (const alt of alts) {
    actions.append(el("a", { href: alt.href }, alt.label));
  }

  main.append(
    el("h1", null, title),
    el("fieldset", null,
      el("legend", null, L("路由兼容提示", "Route Fallback")),
      el("p", null, desc),
      el("p", null, L("当前地址：", "Current hash: "), el("code", null, fullHash)),
      actions
    )
  );
}

// ============================================================
// Router & Bootstrap
// ============================================================
let _routeSeq = 0;

async function applyRoute() {
  const seq = ++_routeSeq;
  const isStale = () => seq !== _routeSeq;
  if (typeof state.activeCleanup === "function") {
    try { state.activeCleanup(); } catch { /* ignore */ }
  }
  state.activeCleanup = null;
  revokeBlobUrls();
  state.primaryAction = null;
  state.copyOutputAction = null;
  state.swapAction = null;

  const routeInfo = parseHash();
  const { view, opId, gmSection } = routeInfo;
  state.view = view;
  state.opId = opId;
  if (gmSection) {
    const mappedGm = gmSection === "docs" ? "edu" : gmSection;
    if (["sm", "asym", "cert", "rand", "audit", "eval", "edu"].includes(mappedGm)) {
      state.gmSection = mappedGm;
    }
  }

  syncTelegramSwitchLink();
  updateTopNavActive();
  renderSidebar();

  const main = document.getElementById("minMain");
  if (!main) return;
  clearNode(main);

  if (view === "home") {
    renderHomeView(main);
  } else if (view === "op" && opId) {
    await renderOpView(main, opId, isStale);
  } else if (view === "gm") {
    await renderGmView(main, isStale);
  } else if (view === "recipe") {
    renderRecipeView(main);
  } else if (view === "quickconv") {
    renderQuickConvView(main);
  } else if (view === "inspect") {
    renderInspectView(main);
  } else if (view === "all") {
    renderAllView(main);
  } else if (view === "plugins") {
    await renderPluginsView(main, isStale);
  } else if (view === "about") {
    await renderAboutView(main, isStale);
  } else {
    renderUnknownRouteView(main, routeInfo);
  }

  if (seq === _routeSeq) {
    main.scrollTop = 0;
  }
}

async function bootstrap() {
  loadFavorites();
  loadRecentOps();
  await engine.init();

  updateStaticChrome();
  initLanguageSelect();
  initQuickJumpSelect();
  initGlobalSearch();

  const navFilter = document.getElementById("navFilter");
  if (navFilter) {
    navFilter.addEventListener("input", () => {
      state.navFilter = navFilter.value;
      renderSidebar();
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key === FAV_STORAGE_KEY) {
      loadFavorites();
      renderQuickJumpSelect();
      renderSidebar();
    } else if (e.key === RECENT_STORAGE_KEY) {
      loadRecentOps();
      renderQuickJumpSelect();
      renderSidebar();
    }
  });

  engine.i18n.onLocaleChange(() => {
    const sel = document.getElementById("minLang");
    if (sel) sel.value = engine.i18n.getLocale();
    updateStaticChrome();
    renderSidebar();
    applyRoute();
  });

  window.addEventListener("hashchange", () => {
    applyRoute();
  });

  // Restore any previously enabled plugins in background (non-blocking)
  engine.plugins.loadHost().then((host) => {
    host.onPluginsChange(() => {
      updateStaticChrome();
      renderSidebar();
    });
    return host.restoreEnabled();
  }).catch(() => { /* ignore optional plugin host errors */ });

  if (!location.hash || location.hash === "#") {
    location.hash = "#/home";
  } else {
    await applyRoute();
  }
}

bootstrap();
