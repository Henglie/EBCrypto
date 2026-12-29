import { uiServices } from "../engine/uiServices.js";
// pluginPanel.js — 扩展 / MCP 管理页（独立路由 #/plugins，工作区内渲染，非弹窗）。
// 独立模块，自持轻量 el，经 uiServices.t 取 i18n，不反向 import main.js。
//
// 四大分区（一级标题 + 卡片）：
// 1. 扩展：列已加载扩展（op/解码贡献/AI 提供方计数）+ 停用/卸载；从 URL 加载新扩展；
//   内置参考扩展一键启用；配置导出 / 导入（已启用扩展源清单 JSON）。
// 2. 离线增强包：同一视觉分组内——批量操作（一键缓存全部 / 一键移除全部 + 批量状态）
//   与逐包明细（大小、已缓存、未缓存、失败、单项安装/移除）。
// 3. 天珩字库：首屏子集 + 全量四平面按需加载/状态。
// 4. MCP：导出工具箱能力清单（tools/resources JSON），供外部 MCP 客户端 / AI 接入。
//
// 零外发红线：MCP 只在本地 stdio/回调内跑，不自建监听；配置 JSON 只在本地读写。
// 离线包只在用户点击时从本站下载；本面板不属核心模块，SW 协议经离线包面板接线。

import {
  listPlugins, deactivate, uninstall, loadFromUrl, enableBuiltin, onPluginsChange,
  exportConfig, importConfig, isRemoteSource, isSupportedSource, listPendingRemote,
} from "../plugin/pluginHost.js";
import { exportManifest } from "../plugin/mcpBridge.js";
import {
  MCP_HTTP_DEFAULTS,
  generateMcpToken,
  validateMcpHttpForm,
  buildMcpConfigJson,
  buildMcpClientSnippet,
  buildClaudeCodeHttpCommand,
  buildMcpStdioConfig,
  hasResolvedStdioPath,
  fetchMcpRuntimeStatus,
  saveMcpRuntimeConfig,
  restartMcpRuntime,
} from "../engine/domains/platform.js";
import { isCnBaseLocale } from "../i18n/index.js";
// 离线增强包：数据/状态迁移在内核，本面板负责持久化与 SW 消息接线。
import { PACKS, packPlan, markInstalled, markFailed } from "../engine/domains/platform.js";
import { offlinePackPanel } from "./offlinePackPanel.js";
import { animateFeedback, enterSurface, setDisclosure } from "./expressiveMotion.js";
import { runControlAction } from "./controlFeedback.js";
import { writeClipboardText } from "./clipboard.js";
import { icon } from "./icons.js";
import { createNumberStepper } from "./sharedControls.js";
import { nodeViewExtensionControl } from "./nodeViewEntry.js";
import { ctfFeaturesHidden, setCtfFeaturesHidden } from '../engine/presentationPreferences.js';
// 天珩字库：复用 fontLoader.js 的平面加载/状态订阅，不复制逻辑。
import {
  allFontStatus, loadFontPlane, onFontStatusChange, humanSize,
} from "./fontLoader.js";

// ---- i18n：优先 window 主表（main.js 暴露 __ebctfT），回退本模块内置中文字典 ----
const _ZH = {
  // 离线增强包（原 envPanel 文案，迁移入口）
  "ui.env.packs": "离线增强包",
  "ui.env.packsNote": "可选能力包：WASM 引擎、天珩全量字库、界面语言包、英文科普。仅在你点击安装时从本站下载，不改变首屏预缓存，不上传任何数据。",
  "ui.env.packsUnsupported": "当前浏览器不支持 Service Worker，离线包不可用。",
  "ui.env.packsNoController": "离线服务尚未接管，请刷新页面后重试。",
  "ui.env.packsOffline": "当前处于离线状态，无法下载离线包；已安装的包仍可使用。",
  "ui.env.packsQuota": "配额不足：需要 {0}，当前可用 {1}。可先移除占空间较大的包或清理站点数据。",
  "ui.env.packsTimeout": "离线服务未响应（可能已休眠），请重试。",
  "ui.env.packsPartial": "部分安装：{0}/{1} 项失败，首个失败 {2} ({3})。已下载的条目已保留，可继续安装。",
  "ui.env.packsCachedMissing": "缓存中未找到该包，可能已被浏览器清理，请重新安装。",
  "ui.env.packsStatusFailed": "无法读取缓存状态：{0}",
  "ui.env.packsRemoved": "已移除 {0} 离线包。",
  "ui.env.packsPreparing": "准备中…",
  // 离线包面板内的键（offlinePackPanel 经 ctx.t 取）
  "ui.offlinePack.title": "离线包明细",
  "ui.offlinePack.install": "安装",
  "ui.offlinePack.continue": "继续安装",
  "ui.offlinePack.installing": "安装中…",
  "ui.offlinePack.remove": "移除",
  "ui.offlinePack.failed": "安装失败",
  "ui.offlinePack.offlineNow": "当前处于离线状态，以下能力取决于已安装的离线包。",
  "ui.offlinePack.allReady": "离线包齐全：断网后上述功能均可用。",
  "ui.offlinePack.degradedInCards": "有 {n} 个离线包未就绪，影响说明见对应卡片。",
  "ui.offlinePack.impact": "影响说明",
  "ui.offlinePack.installedVolume": "已装",
  "ui.offlinePack.totalVolume": "总计",
  "ui.offlinePack.state.installed": "已安装",
  "ui.offlinePack.state.partial": "部分安装",
  "ui.offlinePack.state.missing": "未安装",
  "ui.offlinePack.pack.wasm.name": "WASM 引擎",
  "ui.offlinePack.pack.fonts.name": "天珩全量字库",
  "ui.offlinePack.pack.locales.name": "界面语言包",
  "ui.offlinePack.pack.edu-en.name": "英文科普",
  "ui.offlinePack.pack.ocr.name": "OCR 中英文识别",
  "ui.offlinePack.degrade.ocr.fallback": "未安装时首次 OCR 会尝试在线取本地资产失败则明确报错，不静默降级；安装后可离线识别中英文。",
  "ui.offlinePack.degrade.wasm.fallback": "打开对应功能时提示「该功能依赖的离线包未安装」，并给出包体积与安装入口；纯 JS 操作与首屏功能不受影响。",
  "ui.offlinePack.degrade.fonts.fallback": "仅使用首屏子集字体，生僻字/扩展平面字符显示为缺字方框（tofu），文本内容本身不丢失。",
  "ui.offlinePack.degrade.locales.fallback": "界面回退到中文，语言菜单中该语言标注「未安装离线包」，不静默切成别的语言。",
  "ui.offlinePack.degrade.edu-en.fallback": "操作仍可执行，说明区回退中文科普；若中文条目也不存在则显示「英文科普未安装」。",
  // 新增：批量缓存 / 批量移除 / 字库管理
  "ui.ext.batchCacheTitle": "一键缓存所有离线包",
  "ui.ext.batchCacheNote": "串行下载并安装全部可选离线包，断网后完整可用。可随时取消；失败项会逐条列出，不会静默跳过。",
  "ui.ext.batchCacheBtn": "一键缓存所有离线包",
  "ui.ext.batchRemoveTitle": "一键移除离线包（只保留基础）",
  "ui.ext.batchRemoveNote": "移除全部可选离线包，只保留基础程序与首屏预缓存。可释放空间如下，操作不可撤销。",
  "ui.ext.batchRemoveBtn": "一键移除离线包",
  "ui.ext.batchRemoveConfirm": "确定移除全部离线包（只保留基础）？将释放约 {0}。此操作不可撤销。",
  // 结构分组标题（仅本地回退，不新增 i18n 键）
  "ui.ext.batchGroup": "批量操作",
  "ui.ext.batchWillFree": "将释放约 {0}",
  "ui.ext.batchNothingToCache": "全部离线包已缓存，无需操作。",
  "ui.ext.batchNothingToRemove": "当前没有可移除的离线包。",
  "ui.ext.batchRunning": "正在处理 {0}/{1}：{2}",
  "ui.ext.batchCurrent": "当前：{0} {1}",
  "ui.ext.batchCacheDone": "批量缓存完成：{0} 个成功，{1} 个失败。",
  "ui.ext.batchRemoveDone": "批量移除完成：已释放约 {0}。",
  "ui.ext.batchPartial": "以下离线包处理失败：",
  "ui.ext.batchCancel": "取消",
  "ui.ext.batchCancelled": "已取消（当前包完成后停止）。",
  "ui.ext.batchClose": "关闭",
  "ui.ext.fontsNote": "首屏子集默认已加载；全量四平面按需拉取，点击「加载」即刻补齐子集外生僻字。全部本地文件，零外发。",
  "ui.plugin.pendingRemote": "待确认的远程扩展",
  "ui.plugin.pendingRemoteNote": "以下远程扩展上次已启用，但本会话尚未确认。确认后本次会话可运行；刷新页面后需重新确认。",
  "ui.plugin.pendingConfirm": "确认并加载",
  "ui.plugin.pendingDeclined": "已跳过该远程扩展",
  "ui.env.fonts": "天珩字库",
  "ui.env.fontSubset": "首屏子集",
  "ui.env.fontSubsetNote": "已加载（秒开，覆盖 CTF 常用字 + GB2312）",
  "ui.env.fontLoaded": "已加载",
  "ui.env.fontLoading": "加载中…",
  "ui.env.fontIdle": "未加载",
  "ui.env.fontError": "加载失败",
  "ui.env.fontRetry": "重试",
  "ui.env.fontLoad": "加载",
  "ui.ext.fontsLoadAll": "加载全部平面",
};

function applyArgs(s, a) {
  for (let i = 0; i < a.length; i++) s = s.replace("{" + i + "}", String(a[i]));
  return s;
}
const T = (k, ...a) => {
  try {
    if (typeof window !== "undefined" && uiServices.t) {
      const v = uiServices.t(k, ...a);
      if (v && v !== k) return v;
    }
  } catch { /* 回退 */ }
  return applyArgs(_ZH[k] || k, a);
};
const toast = (m) => { try { uiServices.toast?.(m); } catch { /* 无 UI 忽略 */ } };

function fmtBytes(n) {
  if (!Number.isFinite(n) || n < 0) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / 1048576).toFixed(2)} MiB`;
}

// ---- 轻量 DOM 工具（与 envPanel.js 同形，自持零耦合）----
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    // 布尔属性：false 必须「不设属性」，true 设空串（与 main.js el() 一致）。
    else if (v === false) continue;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
}

function actionButton(label, glyph, attrs = {}) {
  const mark = el('span', { class: 'plugin-action-icon', 'data-control-icon': '', 'aria-hidden': 'true' });
  mark.innerHTML = icon(glyph);
  return el('button', { type: 'button', class: 'chip-btn plugin-action-button', ...attrs }, mark, el('span', { text: label }));
}

const actionStatus = () => el('p', { class: 'plugin-action-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });

let _off = null;            // onPluginsChange 取消订阅
let _pageObserver = null;   // 页面卸载解绑
let _offFont = null;        // fontLoader 状态订阅
let _extPacksPanel = null;  // 嵌入的离线包面板
let _packsReconciled = false;
// A requested extension mutation may outlive its page. New page instances
// observe the same owner until it settles, without duplicating host requests.
let _pluginAction = null;
let _pluginSection = null;

/**
 * 在工作区渲染扩展/MCP 独立页（main.js 的 renderWorkspace 调用）。
 * @param {HTMLElement} host 工作区容器
 */
export function renderPluginsPage(host) {
  teardown();
  const page = el("div", { class: "plugin-page", "data-role": "plugin-page" });
  host.append(page);

  // 头：标题 + 说明
  const head = el("div", { class: "plugin-page-head" },
    el("div", { class: "plugin-page-title" }, T("ui.plugin.title")),
    el("p", { class: "plugin-page-note" }, T("ui.plugin.note")),
  );

  // 一级分区：扩展 / 离线能力 / 字库 / MCP 接入。每组 = 一级标题 + 卡片内容。
  const makeGroup = (dataRole, titleId, title, ...body) => el("section", {
    class: "plugin-group", "data-role": dataRole, "aria-labelledby": titleId,
  }, el("h2", { class: "plugin-group-title", id: titleId }, title), ...body);

  const pluginsHost = el("div", { class: "plugin-sect-host", "data-role": "ext-plugins" });
  const offlineHost = el("div", { class: "plugin-sect-host", "data-role": "ext-offline" });
  const fontsHost = el("div", { class: "plugin-sect-host", "data-role": "ext-fonts" });
  const mcpHost = el("div", { class: "plugin-sect-host", "data-role": "ext-mcp" });

  page.append(
    head,
    makeGroup("ext-group-plugins", "plugin-grp-ext", T("ui.plugin.btn"), pluginsHost),
    makeGroup("ext-group-offline", "plugin-grp-offline", T("ui.env.packs"),
      el("p", { class: "plugin-group-note" }, T("ui.env.packsNote")), offlineHost),
    makeGroup("ext-group-fonts", "plugin-grp-fonts", T("ui.env.fonts"), fontsHost),
    makeGroup("ext-group-mcp", "plugin-grp-mcp", T("ui.plugin.mcpTitle"), mcpHost),
  );

  // Registry notifications update the lists, preserving the URL editor and the
  // current action. A multi-source import coalesces its notifications locally.
  const pluginSection = sectionPlugins();
  _pluginSection = pluginSection;
  const visibility = el('section', { class: 'plugin-sect', 'data-role': 'ctf-visibility' });
  const visibilityInput = el('input', { type: 'checkbox', role: 'switch', 'data-role': 'hide-ctf',
    'aria-label': T('ui.ext.hideCtf'), title: T('ui.ext.hideCtfHint') });
  visibilityInput.checked = ctfFeaturesHidden();
  visibilityInput.addEventListener('change', () => setCtfFeaturesHidden(visibilityInput.checked));
  const visibilityControl = el('label', { class: 'plugin-toggle-row', title: T('ui.ext.hideCtfHint') },
    el('span', { class: 'switch' }, visibilityInput, el('span', { class: 'track', 'aria-hidden': 'true' }), el('span', { class: 'knob', 'aria-hidden': 'true' })),
    el('span', {}, T('ui.ext.hideCtf')));
  visibility.append(el('h3', {}, T('ui.ext.workspaceContent')), visibilityControl);
  pluginsHost.append(nodeViewExtensionControl(), visibility, pluginSection);
  pluginSection.syncBusy();

  offlineHost.replaceChildren(sectionOfflinePacks());
  reconcileOnce();

  fontsHost.replaceChildren(sectionFonts());

  mcpHost.replaceChildren(sectionMcp());

  _off = onPluginsChange(() => pluginSection.refresh());
  _pageObserver = new MutationObserver(() => {
    if (page.isConnected && host.contains(page)) return;
    teardown();
  });
  _pageObserver.observe(document.body, { childList: true, subtree: true });
}

function teardown() {
  if (_off) { _off(); _off = null; }
  if (_offFont) { _offFont(); _offFont = null; }
  if (_pageObserver) { _pageObserver.disconnect(); _pageObserver = null; }
  _extPacksPanel = null;
  _packsReconciled = false;
  _batch = null;
  _batchHost = null;
  _pluginSection = null;
}

/* ========================================================================
 * 1. 扩展区（已装扩展 / 官方扩展 / URL 加载 / 配置）
 * ===================================================================== */

const OFFICIAL_FALLBACK = [{
  id: "dcode-extras-2026-10",
  name: "dCode 扩展包 Beta · 2026-12 · 493 op",
  version: "2026.12.0-beta.1",
  description: "dCode.fr 风格纯 JS 算法扩展包 Beta：988 个工具逐条入账，当前 493 op（含 2026-12 新增 84 项图形/Unicode 字母表与原图符号键盘双向编解码），所有生成/求解均有界。覆盖缺口见 COVERAGE.md。",
  url: "./addons/dcode-extras-2026-10/index.js",
  official: true,
}];

async function discoverAddonManifests() {
  let roots;
  try {
    const r = await fetch(new URL("addons/", document.baseURI), { cache: "no-store" });
    if (!r.ok) return [];
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    roots = [...doc.querySelectorAll("a[href]")]
      .map((a) => (a.getAttribute("href") || "").split("?")[0].split("#")[0])
      .filter((h) => h.endsWith("/") && !h.startsWith("..") && !h.startsWith("/"))
      .map((h) => decodeURIComponent(h.replace(/\/+$/, "").split("/").filter(Boolean).pop()))
      .filter((id) => /^[A-Za-z0-9._-]+$/.test(id));
  } catch {
    return [];
  }
  const out = [];
  for (const id of [...new Set(roots)]) {
    try {
      const url = new URL("addons/" + id + "/index.js", document.baseURI);
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) continue;
      const src = await r.text();
      const body = src.match(/export\s+const\s+manifest\s*=\s*\{([\s\S]*?)\n\};/);
      if (!body) continue;
      const field = (key) => {
        const m = body[1].match(new RegExp(key + "\\s*:\\s*['\"]([^'\"]*)['\"]"));
        return m ? m[1] : "";
      };
      const mid = field("id");
      if (mid !== id) continue;
      out.push({
        id: mid,
        name: field("name") || mid,
        version: field("version") || "?",
        description: field("description") || "",
        url: "./addons/" + id + "/index.js",
        official: true,
      });
    } catch {
    }
  }
  return out;
}
let _officialPromise = null;
function officialPlugins() {
  if (_officialPromise) return _officialPromise;
  _officialPromise = fetch(new URL("addons/official.json", document.baseURI))
    .then((r) => r.ok ? r.json() : null)
    .catch(() => null)
    .then(async (j) => {
      const declared = j && Array.isArray(j.plugins) && j.plugins.length ? j.plugins : OFFICIAL_FALLBACK;
      const extra = await discoverAddonManifests();
      const seen = new Set(declared.map((p) => p && p.id).filter(Boolean));
      return [...declared, ...extra.filter((p) => !seen.has(p.id))];
    });
  return _officialPromise;
}

function renderOfficial(host, installed, load, onReady) {
  host.textContent = "";
  host.append(el("h4", { class: "ext-sub-title" }, T("ui.plugin.official")),
    el("p", { class: "plugin-page-note" }, T("ui.plugin.officialNote")));
  officialPlugins().then((all) => {
    if (!host.isConnected) return;
    const active = new Set(installed.map((p) => p.id));
    const off = all.filter((p) => p && p.id && !active.has(p.id));
    if (!off.length) {
      host.append(el("p", { class: "plugin-empty" }, T("ui.plugin.officialEmpty")));
      enterSurface(host, 4, { duration: 150 });
      return;
    }
    for (const p of off) {
      const btn = actionButton(T('ui.plugin.enable'), 'extension', { class: 'chip-btn primary plugin-action-button', 'data-plugin-action': 'official' });
      btn.addEventListener('click', () => load(btn, p.url || `./addons/${p.id}/index.js`));
      const cnBase = typeof window !== 'undefined' && typeof uiServices.isCnBase === 'function' ? uiServices.isCnBase() : true;
      const nameKey = `ui.plugin.official.${p.id}.name`;
      const descKey = `ui.plugin.official.${p.id}.desc`;
      const nameLoc = T(nameKey);
      const descLoc = T(descKey);
      const dispName = nameLoc !== nameKey ? nameLoc : (!cnBase && p.nameEn ? p.nameEn : (p.name || p.id));
      const dispDesc = descLoc !== descKey ? descLoc : (!cnBase && p.descriptionEn ? p.descriptionEn : (p.description || p.id));
      host.append(el("div", { class: "plugin-item" },
        el("div", { class: "plugin-item-main" },
          el("span", { class: "plugin-item-name" }, `${dispName} `),
          el("span", { class: "plugin-item-ver" }, `v${p.version || "?"}`),
          el("div", { class: "plugin-item-meta" }, dispDesc),
        ),
        el("div", { class: "plugin-item-actions" }, btn),
      ));
    }
    enterSurface(host, 6, { duration: 165 });
    onReady();
  });
}

function sectionPlugins() {
  const box = el('div', { class: 'plugin-sect' });
  const lists = el('div', { class: 'plugin-lists' });
  const status = actionStatus();
  const urlInput = el('input', { class: 'plugin-input', type: 'text', placeholder: T('ui.plugin.urlPh'), 'aria-label': T('ui.plugin.urlPh'), spellcheck: 'false' });
  let refreshPending = false;
  const disabled = new Map();
  const loadFailure = error => T('ui.plugin.loadErr', error?.message || String(error));

  function syncBusy() {
    const active = !!_pluginAction;
    lists.setAttribute('aria-busy', String(active));
    if (active) {
      for (const node of box.querySelectorAll('[data-plugin-action]')) {
        if (node === _pluginAction.button) continue;
        if (!disabled.has(node)) disabled.set(node, node.disabled);
        node.disabled = true;
      }
      if (_pluginAction.owner !== box) {
        status.dataset.state = 'pending';
        updateText(status, T('ui.plugin.waitingAction'), true);
      }
    } else {
      for (const [node, value] of disabled) node.disabled = value;
      disabled.clear();
      if (status.dataset.state === 'pending') { status.textContent = ''; delete status.dataset.state; }
      if (refreshPending && box.isConnected) refresh();
    }
  }

  async function run(button, action, messages = {}) {
    if (_pluginAction || !box.isConnected) return false;
    const owner = { owner: box, button };
    _pluginAction = owner;
    syncBusy();
    try {
      return await runControlAction(button, action, { pending: T('ui.plugin.loading'), success: T('ui.plugin.loaded'),
        failure: loadFailure, status, notify: () => {}, ...messages });
    } finally {
      if (_pluginAction === owner) _pluginAction = null;
      if (_pluginSection === box) syncBusy();
      else _pluginSection?.syncBusy();
    }
  }

  function load(button, url, alwaysConfirm = false) {
    if (_pluginAction) return;
    if (!url) { urlInput.focus(); return; }
    return run(button, async () => {
      if (!isSupportedSource(url)) throw new Error(T('ui.plugin.sourceUnsupported'));
      const remote = isRemoteSource(url);
      if ((remote || alwaysConfirm) && !confirm(T('ui.plugin.urlConfirm', url))) return false;
      return loadFromUrl(url, { confirmed: remote || alwaysConfirm });
    });
  }

  function refresh(initial = false) {
    if (_pluginAction && !initial) { refreshPending = true; return; }
    refreshPending = false;
    const focused = document.activeElement;
    const restore = lists.contains(focused);
    const list = listPlugins();
    const installed = el('div', { class: 'plugin-installed' }, el('h3', { class: 'ext-sub-title' }, T('ui.plugin.installed')));
    if (!list.length) installed.append(el('p', { class: 'plugin-empty' }, T('ui.plugin.none')));
    for (const plugin of list) {
      const disable = actionButton(T('ui.plugin.disable'), 'extension', { 'data-plugin-action': 'disable' });
      const remove = actionButton(T('ui.plugin.uninstall'), 'delete', { class: 'chip-btn danger plugin-action-button', 'data-plugin-action': 'uninstall' });
      disable.addEventListener('click', () => run(disable, () => deactivate(plugin.id), { success: T('ui.plugin.disabled', plugin.name) }));
      remove.addEventListener('click', () => run(remove, () => uninstall(plugin.id), { success: T('ui.plugin.uninstalled', plugin.name) }));
      installed.append(el('div', { class: 'plugin-item', 'data-plugin-id': plugin.id },
        el('div', { class: 'plugin-item-main' },
          el('span', { class: 'plugin-item-name' }, plugin.name), el('span', { class: 'plugin-item-ver' }, `v${plugin.version}`),
          el('div', { class: 'plugin-item-meta' }, T('ui.plugin.counts', plugin.ops.length, plugin.decoders.length, plugin.aiProviders.length))),
        el('div', { class: 'plugin-item-actions' }, disable, remove)));
    }
    const official = el('div', { class: 'plugin-official' });
    const pending = el('div', { class: 'plugin-sect', 'data-role': 'ext-pending-remote' });
    const waiting = listPendingRemote(); pending.hidden = !waiting.length;
    if (waiting.length) pending.append(el('h4', { class: 'ext-sub-title' }, T('ui.plugin.pendingRemote')),
      el('p', { class: 'plugin-page-note' }, T('ui.plugin.pendingRemoteNote')));
    for (const plugin of waiting) {
      const button = actionButton(T('ui.plugin.pendingConfirm'), 'extension', { class: 'chip-btn primary plugin-action-button', 'data-plugin-action': 'pending' });
      button.addEventListener('click', () => load(button, plugin.url, true));
      pending.append(el('div', { class: 'plugin-item' }, el('div', { class: 'plugin-item-main' },
        el('span', { class: 'plugin-item-name' }, plugin.id), el('div', { class: 'plugin-item-meta' }, plugin.url)),
        el('div', { class: 'plugin-item-actions' }, button)));
    }
    lists.replaceChildren(installed, official, pending);
    if (!initial) enterSurface(lists, 4, { duration: 155 });
    renderOfficial(official, list, load, syncBusy);
    if (restore && document.activeElement === document.body) urlInput.focus({ preventScroll: true });
  }

  const loadButton = actionButton(T('ui.plugin.load'), 'extension', { class: 'chip-btn primary plugin-action-button', 'data-plugin-action': 'load' });
  loadButton.addEventListener('click', () => load(loadButton, urlInput.value.trim()));
  urlInput.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault(); load(loadButton, urlInput.value.trim());
  });
  const example = actionButton(T('ui.plugin.example'), 'extension', { 'data-plugin-action': 'example' });
  example.addEventListener('click', () => run(example, async () => {
    const module = await import('../plugin/examples/hello-cipher/index.js');
    if (!box.isConnected) return false;
    return enableBuiltin(module);
  }, { success: T('ui.plugin.exampleOn') }));
  const importButton = actionButton(T('ui.plugin.configImport'), 'cloud_upload', { 'data-plugin-action': 'import' });
  const fileInput = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  importButton.addEventListener('click', () => { if (!_pluginAction) fileInput.click(); });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]; if (!file) return;
    try {
      await run(importButton, async () => {
        const config = JSON.parse(await file.text());
        if (!box.isConnected) return false;
        if (!config || Array.isArray(config) || typeof config !== 'object' || !Array.isArray(config.enabled)
          || config.enabled.some(id => typeof id !== 'string')) throw new Error(T('ui.plugin.configInvalid'));
        const count = await importConfig(config, { confirm: url => box.isConnected && confirm(T('ui.plugin.urlConfirm', url)) });
        const active = new Set(listPlugins().map(plugin => plugin.id));
        const missing = [...new Set(config.enabled)].filter(id => !active.has(id));
        if (missing.length) throw Object.assign(new Error(T('ui.plugin.configPartial', count, missing.length)), { partial: true });
        return count;
      }, { pending: T('ui.plugin.configImporting'), success: count => T('ui.plugin.configImported', count),
        failure: error => error?.partial ? error.message : T('ui.plugin.configImportErr', error?.message || String(error)) });
    } finally { fileInput.value = ''; }
  });
  const exportButton = actionButton(T('ui.plugin.configExport'), 'download', { 'data-plugin-action': 'export' });
  exportButton.addEventListener('click', () => run(exportButton, () => {
    const blob = new Blob([JSON.stringify(exportConfig(), null, 2)], { type: 'application/json' });
    const link = el('a', { href: URL.createObjectURL(blob), download: 'ebctf-plugins-config.json' });
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }, { success: T('ui.plugin.configExported'), failure: error => T('ui.plugin.configExportErr', error?.message || String(error)) }));
  box.append(lists, el('div', { class: 'plugin-load-row' }, urlInput, loadButton), example,
    el('p', { class: 'plugin-empty' }, T('ui.plugin.configNote')),
    el('div', { class: 'plugin-load-row' }, exportButton, importButton, fileInput), status);
  box.refresh = refresh;
  box.syncBusy = syncBusy;
  refresh(true);
  return box;
}

/* ========================================================================
 * 2. 离线增强包 + 天珩字库（从 envPanel 迁入）
 * ===================================================================== */

const PACK_STATE_KEY = "ebctf.offlinePacks.v1";
const PACK_COMMAND_IDLE_MS = 30000;

function readOfflinePackState() {
  try {
    const raw = localStorage.getItem(PACK_STATE_KEY);
    if (!raw) return { installed: {}, errors: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("状态不是对象");
    const known = new Set(PACKS.map((p) => p.id));
    const rawInstalled = parsed.installed && typeof parsed.installed === "object" && !Array.isArray(parsed.installed)
      ? parsed.installed : {};
    const rawErrors = parsed.errors && typeof parsed.errors === "object" && !Array.isArray(parsed.errors)
      ? parsed.errors : {};
    let repaired = false;
    const installed = {};
    for (const [id, value] of Object.entries(rawInstalled)) {
      if (!known.has(id)) { repaired = true; continue; }
      if (value === true || (value && typeof value === "object" && Array.isArray(value.entries))) installed[id] = value;
      else repaired = true;
    }
    const errors = {};
    for (const [id, value] of Object.entries(rawErrors)) {
      if ((!known.has(id) && id !== "_state") || !value || typeof value !== "object" || typeof value.reason !== "string") {
        repaired = true;
        continue;
      }
      errors[id] = value;
    }
    if (repaired) {
      errors._state = { packId: "_state", reason: "本地离线包状态含无效条目，已忽略；如需彻底重置可点环境面板的「一键重置程序」。" };
    }
    return { ...parsed, installed, errors };
  } catch (e) {
    try { localStorage.removeItem(PACK_STATE_KEY); } catch { /* 隐私模式忽略 */ }
    return {
      installed: {},
      errors: { _state: { packId: "_state", reason: "本地状态损坏已重置：" + (e && e.message || e) } },
    };
  }
}

function writeOfflinePackState(next) {
  try { localStorage.setItem(PACK_STATE_KEY, JSON.stringify(next)); }
  catch (e) { console.error("[offline-packs] 状态写入失败：", e); }
}

function persistPackFailure(id, reason) {
  const next = markFailed(readOfflinePackState(), id, reason).state;
  writeOfflinePackState(next);
  if (_extPacksPanel) _extPacksPanel.refresh(next);
  return next;
}

// 向当前 SW 发一条带 MessageChannel 的命令；进度消息走 onMessage，终态由 Promise 返回。
function sendPackCommand(payload, onMessage) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !navigator.serviceWorker) {
      reject(new Error(T("ui.env.packsUnsupported")));
      return;
    }
    const controller = navigator.serviceWorker.controller;
    if (!controller) {
      reject(new Error(T("ui.env.packsNoController")));
      return;
    }
    const channel = new MessageChannel();
    let settled = false;
    let timer = null;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try { channel.port1.close(); } catch { /* 已关闭 */ }
      fn(value);
    };
    const touch = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => finish(reject, new Error(T("ui.env.packsTimeout"))), PACK_COMMAND_IDLE_MS);
    };
    channel.port1.onmessage = (event) => {
      const data = event.data || {};
      touch();
      try { if (onMessage) onMessage(data); } catch (e) { console.error("[offline-packs] 进度处理失败：", e); }
      if (data.type === "cache-pack-done" || data.type === "cache-pack-error"
        || data.type === "uncache-pack-done" || data.type === "pack-status") {
        finish(resolve, data);
      }
    };
    touch();
    try { controller.postMessage(payload, [channel.port2]); }
    catch (e) { finish(reject, e instanceof Error ? e : new Error(String(e))); }
  });
}

async function installOfflinePack(id, panel, onProgress) {
  const pack = PACKS.find((p) => p.id === id);
  if (!pack) throw new Error("未知离线包: " + id);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const reason = T("ui.env.packsOffline");
    persistPackFailure(id, reason);
    throw new Error(reason);
  }

  // 配额预检：估算失败不阻塞安装，但配额读数明确不足时不发起下载。
  let estimate = null;
  try {
    if (navigator.storage && typeof navigator.storage.estimate === "function") {
      estimate = await navigator.storage.estimate();
    }
  } catch (e) {
    console.warn("[offline-packs] 配额预检失败（继续尝试安装）：", e);
  }
  if (estimate) {
    const quota = Number(estimate.quota);
    const usage = Number(estimate.usage) || 0;
    if (Number.isFinite(quota) && quota > 0) {
      const available = Math.max(0, quota - usage);
      const need = pack.bytes * 1.1;
      if (available < need) {
        const reason = T("ui.env.packsQuota", fmtBytes(need), fmtBytes(available));
        persistPackFailure(id, reason);
        throw new Error(reason);
      }
    }
  }
  // 尽力申请持久化；Safari 会返回 false，不阻塞安装。
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch { /* 忽略 */ }

  if (panel && panel.setProgress) panel.setProgress(id, T("ui.env.packsPreparing"), 0);

  let result;
  try {
    result = await sendPackCommand({ type: "cache-pack", id, entries: pack.entries.map(e => e.name) }, (data) => {
      if (data.type === "cache-pack-progress") {
        const ratio = data.total ? data.done / data.total : 0;
        const text = `${data.done}/${data.total}（${fmtBytes(data.bytesDone || 0)}）`;
        if (panel && panel.setProgress) panel.setProgress(id, text, ratio);
        if (onProgress) onProgress({ text, ratio });
      }
    });
  } catch (e) {
    const reason = (e && e.message) || String(e);
    persistPackFailure(id, reason);
    if (panel && panel.setProgress) panel.setProgress(id, null);
    throw new Error(reason);
  }

  if (result.type === "cache-pack-done" && result.ok === true) {
    const next = markInstalled(readOfflinePackState(), id);
    writeOfflinePackState(next);
    if (panel) {
      if (panel.setProgress) panel.setProgress(id, null);
      panel.refresh(next);
    }
    return;
  }
  if (result.type === "cache-pack-done") {
    const failed = result.failed || [];
    const first = failed[0] || {};
    const reason = T("ui.env.packsPartial", failed.length, result.total, first.url || "?", first.status || first.reason || "?");
    persistPackFailure(id, reason);
    if (panel && panel.setProgress) panel.setProgress(id, null);
    throw new Error(reason);
  }
  const reason = result.reason || ("离线包安装返回未知消息：" + result.type);
  persistPackFailure(id, reason);
  if (panel && panel.setProgress) panel.setProgress(id, null);
  throw new Error(reason);
}

async function removeOfflinePack(id, panel) {
  let result;
  try {
    result = await sendPackCommand({ type: "uncache-pack", id });
  } catch (e) {
    const reason = (e && e.message) || String(e);
    persistPackFailure(id, reason);
    throw new Error(reason);
  }
  if (!result.ok) {
    const reason = result.reason || "移除离线包失败";
    persistPackFailure(id, reason);
    throw new Error(reason);
  }
  const current = readOfflinePackState();
  const installed = { ...current.installed };
  const errors = { ...current.errors };
  delete installed[id];
  delete errors[id];
  const next = { ...current, installed, errors };
  writeOfflinePackState(next);
  if (panel) panel.refresh(next);
  try {
    const pack = PACKS.find((p) => p.id === id);
    if (uiServices.toast) uiServices.toast(T("ui.env.packsRemoved", pack ? (T(`ui.offlinePack.pack.${pack.id}.name`) || pack.id) : id));
  } catch { /* toast 不可用不影响移除结果 */ }
}

// 以 Cache API 为准对账：localStorage 只记用户意图，不能当作已装判据。
async function reconcileOfflinePackStatuses(panel) {
  for (const pack of PACKS) {
    let status;
    try {
      status = await sendPackCommand({ type: "pack-status", id: pack.id });
    } catch (e) {
      if (panel) panel.refresh(markFailed(readOfflinePackState(), pack.id, T("ui.env.packsStatusFailed", (e && e.message) || e)).state);
      continue;
    }
    if (!status || status.ok === false) {
      const reason = status && status.reason ? status.reason : "未知错误";
      if (panel) panel.refresh(markFailed(readOfflinePackState(), pack.id, T("ui.env.packsStatusFailed", reason)).state);
      continue;
    }
    const names = new Set(status.cached || []);
    const entries = pack.entries.filter((e) => names.has(e.name));
    const current = readOfflinePackState();
    const claimed = current.installed && current.installed[pack.id];
    if (entries.length === 0) {
      if (claimed) {
        const next = markFailed(current, pack.id, T("ui.env.packsCachedMissing")).state;
        writeOfflinePackState(next);
        if (panel) panel.refresh(next);
      }
      continue;
    }
    const bytes = entries.reduce((n, e) => n + e.bytes, 0);
    const errors = { ...current.errors };
    delete errors[pack.id];
    const next = {
      ...current,
      installed: { ...current.installed, [pack.id]: { entries: entries.map((e) => e.name), bytes } },
      errors,
    };
    writeOfflinePackState(next);
    if (panel) panel.refresh(next);
  }
}

function reconcileOnce() {
  if (_packsReconciled || !_extPacksPanel) return;
  _packsReconciled = true;
  reconcileOfflinePackStatuses(_extPacksPanel).catch(() => { /* 对账失败不阻塞页面 */ });
}

// ---- 批量缓存 / 批量移除状态 ----
let _batch = null; // { kind, total, index, currentId, cancelled, done, failures:[{id,reason}], packText, packRatio, freed }

function currentInstalledBytes() {
  const plan = packPlan(readOfflinePackState());
  return plan.packs.reduce((n, p) => (p.state === "missing" ? n : n + p.installedBytes), 0);
}

let _batchHost = null;
const batchViews = new WeakMap();
function updateText(node, value, feedback = false) {
  if (node.textContent === value) return;
  node.textContent = value;
  if (feedback && value) animateFeedback(node);
}

function createBatchStatus(host) {
  const text = el('div', { class: 'ext-batch-text', role: 'status', 'aria-atomic': 'true' });
  const sub = el('div', { class: 'ext-batch-sub' });
  const fill = el('div', { class: 'ext-progress-fill' });
  const meter = el('div', { class: 'ext-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill);
  const hint = el('p', { class: 'ext-batch-hint', hidden: true });
  const failures = el('ul', { class: 'ext-fail-list' });
  const failureBlock = el('div', { hidden: true }, el('p', { class: 'ext-batch-fail-title', text: T('ui.ext.batchPartial') }), failures);
  const action = el('button', { class: 'ext-btn ghost', type: 'button' });
  const wrap = el('div', { class: 'ext-batch-status', 'data-role': 'batch-status' }, text, sub, meter, hint, failureBlock, action);
  const view = { wrap, text, sub, meter, fill, hint, failureBlock, failures, action, batch: null, failureCount: 0, restoreFocus: false };
  action.addEventListener('click', () => {
    if (!_batch) return;
    if (_batch.done) {
      const trigger = host.closest('.ext-offline')?.querySelector(`[data-action="batch-${_batch.kind === 'cache' ? 'cache' : 'remove'}"]`);
      if (action === document.activeElement) trigger?.focus({ preventScroll: true });
      _batch = null;
    } else {
      view.restoreFocus = action === document.activeElement;
      _batch.cancelled = true;
    }
    renderBatch();
  });
  host.append(wrap); batchViews.set(host, view);
  return view;
}

function renderBatch() {
  if (!_batchHost) return;
  const scope = _batchHost.closest(".ext-offline");
  const batchBusy = !!_batch && !_batch.done;
  _extPacksPanel?.setBusy(batchBusy);
  const busy = batchBusy || !!_extPacksPanel?.busy;
  const focused = document.activeElement;
  for (const b of scope?.querySelectorAll("[data-action='batch-cache'],[data-action='batch-remove']") || []) {
    b.disabled = busy;
    b.setAttribute('aria-busy', String(batchBusy && b.dataset.action === `batch-${_batch.kind === 'cache' ? 'cache' : 'remove'}`));
  }
  // 释放空间读数随缓存/移除实时刷新。
  const freeNode = scope?.querySelector("[data-role='ext-will-free']");
  if (freeNode) freeNode.textContent = T("ui.ext.batchWillFree", fmtBytes(currentInstalledBytes()));
  if (!_batch) {
    if (_batchHost.dataset.expanded === 'true') { _batchHost.dataset.expanded = 'false'; setDisclosure(_batchHost, false); }
    return;
  }
  const view = batchViews.get(_batchHost) || createBatchStatus(_batchHost);
  const changed = view.batch !== _batch;
  if (changed) { view.batch = _batch; view.failureCount = 0; view.failures.replaceChildren(); view.restoreFocus = false; }
  view.wrap.dataset.kind = _batch.kind;
  const label = T(_batch.kind === 'cache' ? 'ui.ext.batchCacheTitle' : 'ui.ext.batchRemoveTitle');
  const cur = _batch.currentId ? T(`ui.offlinePack.pack.${_batch.currentId}.name`) : '';
  view.text.className = _batch.done ? 'ext-batch-result' : 'ext-batch-text';
  updateText(view.text, !_batch.done ? T('ui.ext.batchRunning', Math.min(_batch.index + 1, _batch.total), _batch.total, label)
    : _batch.kind === 'cache' ? T('ui.ext.batchCacheDone', Math.max(0, _batch.index - _batch.failures.length), _batch.failures.length)
    : T('ui.ext.batchRemoveDone', fmtBytes(_batch.freed || 0)), true);
  view.sub.hidden = !cur;
  updateText(view.sub, cur ? T('ui.ext.batchCurrent', cur, _batch.packText || '') : '');
  view.meter.hidden = _batch.done;
  const ratio = Math.max(0, Math.min(1, Number.isFinite(_batch.packRatio) ? _batch.packRatio : 0));
  view.meter.setAttribute('aria-label', cur || label);
  view.meter.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  view.fill.style.transform = `scaleX(${ratio})`;
  view.hint.hidden = !_batch.cancelled;
  updateText(view.hint, _batch.cancelled ? T('ui.ext.batchCancelled') : '');
  view.failureBlock.hidden = !_batch.done || !_batch.failures.length;
  for (const failure of _batch.failures.slice(view.failureCount)) {
    view.failures.append(el('li', { class: 'ext-fail-item', 'data-pack-id': failure.id },
      el('strong', { text: T(`ui.offlinePack.pack.${failure.id}.name`) }), el('span', { text: '：' + failure.reason })));
  }
  view.failureCount = _batch.failures.length;
  view.action.dataset.action = _batch.done ? 'batch-close' : 'batch-cancel';
  updateText(view.action, T(_batch.done ? 'ui.ext.batchClose' : 'ui.ext.batchCancel'));
  view.action.disabled = !_batch.done && _batch.cancelled;
  if (_batchHost.dataset.expanded !== 'true') { _batchHost.dataset.expanded = 'true'; setDisclosure(_batchHost, true); }
  if ((focused?.matches?.('[data-action="batch-cache"], [data-action="batch-remove"]') && batchBusy)
    || (view.restoreFocus && _batch.done && document.activeElement === document.body)) view.action.focus({ preventScroll: true });
}

async function runBatchCache(panel) {
  if ((_batch && !_batch.done) || panel?.busy) return;
  const plan = packPlan(readOfflinePackState());
  const targets = plan.packs.filter((p) => p.state !== "installed").map((p) => p.id);
  if (!targets.length) { toast(T("ui.ext.batchNothingToCache")); return; }
  const batch = { kind: "cache", total: targets.length, index: 0, currentId: null, cancelled: false, done: false, failures: [], packText: "", packRatio: 0 };
  _batch = batch;
  renderBatch();
  for (const id of targets) {
    if (batch.cancelled || _batch !== batch) break;
    batch.currentId = id;
    batch.packText = "";
    batch.packRatio = 0;
    renderBatch();
    try {
      await installOfflinePack(id, panel, ({ text, ratio }) => {
        batch.packText = text;
        batch.packRatio = ratio;
        if (_batch === batch) renderBatch();
      });
    } catch (e) {
      batch.failures.push({ id, reason: (e && e.message) ? e.message : String(e) });
    }
    batch.index++;
    if (_batch === batch) renderBatch();
  }
  batch.done = true;
  batch.currentId = null;
  if (_batch === batch) renderBatch();
}

async function runBatchRemove(panel) {
  if ((_batch && !_batch.done) || panel?.busy) return;
  const plan = packPlan(readOfflinePackState());
  const targets = plan.packs.filter((p) => p.state !== "missing");
  const freed = targets.reduce((n, p) => n + p.installedBytes, 0);
  if (!targets.length) { toast(T("ui.ext.batchNothingToRemove")); return; }
  if (!confirm(T("ui.ext.batchRemoveConfirm", fmtBytes(freed)))) return;
  const batch = { kind: "remove", total: targets.length, index: 0, currentId: null, cancelled: false, done: false, failures: [], freed: 0, packText: "", packRatio: 0 };
  _batch = batch;
  renderBatch();
  for (const p of targets) {
    if (batch.cancelled || _batch !== batch) break;
    batch.currentId = p.id;
    renderBatch();
    try {
      await removeOfflinePack(p.id, panel);
      batch.freed += p.installedBytes;
    } catch (e) {
      batch.failures.push({ id: p.id, reason: (e && e.message) ? e.message : String(e) });
    }
    batch.index++;
    if (_batch === batch) renderBatch();
  }
  batch.done = true;
  batch.currentId = null;
  if (_batch === batch) renderBatch();
}

function sectionOfflinePacks() {
  // 离线能力：批量操作与逐包明细同一视觉分组（外层 plugin-group 已给标题 + 说明）。
  const box = el("div", { class: "plugin-sect ext-offline", "data-role": "ext-offline-sect" });

  // ① 批量操作子组：一键缓存 + 一键移除 + 批量状态
  const batchGroup = el("div", { class: "plugin-subgroup", "data-role": "ext-batch-group" },
    el("h3", { class: "ext-sub-title" }, T("ui.ext.batchGroup")),
  );

  // 一键缓存所有离线包
  const cacheCard = el("div", { class: "ext-card", "data-role": "ext-batch-cache" },
    el("div", { class: "ext-card-body" },
      el("div", { class: "ext-card-title" }, T("ui.ext.batchCacheTitle")),
      el("p", { class: "ext-card-note" }, T("ui.ext.batchCacheNote")),
    ),
    el("button", { class: "ext-btn primary", type: "button", "data-action": "batch-cache",
      onclick: () => runBatchCache(_extPacksPanel) }, T("ui.ext.batchCacheBtn")),
  );

  // 一键移除离线包（只保留基础）
  const removeCard = el("div", { class: "ext-card", "data-role": "ext-batch-remove" },
    el("div", { class: "ext-card-body" },
      el("div", { class: "ext-card-title" }, T("ui.ext.batchRemoveTitle")),
      el("p", { class: "ext-card-note" }, T("ui.ext.batchRemoveNote")),
      el("p", { class: "ext-card-freed", "data-role": "ext-will-free" }, T("ui.ext.batchWillFree", fmtBytes(currentInstalledBytes()))),
    ),
    el("button", { class: "ext-btn danger", type: "button", "data-action": "batch-remove",
      onclick: () => runBatchRemove(_extPacksPanel) }, T("ui.ext.batchRemoveBtn")),
  );

  // 批量状态区（进度 / 结果 / 失败原因）
  _batchHost = el("div", { class: "ext-batch-host", "data-role": "ext-batch-host", hidden: true });
  batchGroup.append(cacheCard, removeCard, _batchHost);

  // ② 逐包明细子组（标题「离线包明细」由 offlinePackPanel 承担，避免与批量卡重复）
  const detailGroup = el("div", { class: "plugin-subgroup", "data-role": "ext-detail-group" });
  let panel = null;
  try {
    panel = offlinePackPanel({
      state: readOfflinePackState(),
      offline: typeof navigator !== "undefined" && navigator.onLine === false,
      t: T,
      onInstall: (id) => installOfflinePack(id, panel),
      onRemove: (id) => removeOfflinePack(id, panel),
      onBusyChange: renderBatch,
    });
    _extPacksPanel = panel;
    detailGroup.append(panel);
  } catch (e) {
    _extPacksPanel = null;
    detailGroup.append(el("div", { class: "env-error", role: "alert" },
      T("ui.offlinePack.loadFail", (e && e.message) || e)));
  }

  box.append(batchGroup, detailGroup);
  return box;
}

function sectionFonts() {
  // 字库：一级标题由 ext-group-fonts 提供，这里只保留说明 + 平面行。
  const sec = el("div", { class: "ext-sect ext-fonts", "data-role": "ext-fonts-sect" },
    el("p", { class: "plugin-group-note" }, T("ui.ext.fontsNote")),
  );
  const list = el("div", { class: "ext-font-list" });
  sec.append(list);
  const isCn = typeof window !== "undefined" && typeof uiServices.isCnBase === "function"
    ? uiServices.isCnBase()
    : String(document.documentElement && document.documentElement.getAttribute("lang") || "").toLowerCase().startsWith("zh");
  const rows = new Map();
  list.append(el('div', { class: 'ext-font-row subset' },
    el('div', { class: 'ext-font-main' },
      el('div', { class: 'ext-font-name' }, T('ui.env.fontSubset'), el('span', { class: 'ext-font-size' }, '1.5 MB')),
      el('div', { class: 'ext-font-desc' }, T('ui.env.fontSubsetNote'))),
    el('span', { class: 'ext-font-badge loaded' }, T('ui.env.fontLoaded'))));
  const paint = () => {
    for (const p of allFontStatus()) {
      const st = p.status;
      let view = rows.get(p.id);
      if (!view) {
        const status = el('span', { class: 'ext-font-status', role: 'status', 'aria-atomic': 'true' });
        const btn = el('button', { class: 'ext-font-btn', type: 'button', 'data-action': 'font-load', 'data-plane': p.id }, status);
        const fLabelKey = `ui.font.plane.${p.id}.label`;
        const fDescKey = `ui.font.plane.${p.id}.desc`;
        const fLabel = T(fLabelKey);
        const fDesc = T(fDescKey);
        const row = el('div', { class: 'ext-font-row', 'data-plane': p.id },
          el('div', { class: 'ext-font-main' },
            el('div', { class: 'ext-font-name' }, fLabel !== fLabelKey ? fLabel : (isCn ? p.label : p.labelEn), el('span', { class: 'ext-font-size' }, humanSize(p.bytes))),
            el('div', { class: 'ext-font-desc' }, fDesc !== fDescKey ? fDesc : (isCn ? p.desc : p.descEn))), btn);
        view = { row, btn, status };
        rows.set(p.id, view); list.append(row);
        btn.addEventListener('click', () => {
          const focused = btn === document.activeElement;
          loadFontPlane(p.id).finally(() => {
            if (focused && btn.isConnected && !btn.disabled && document.activeElement === document.body) btn.focus({ preventScroll: true });
          });
        });
      }
      view.row.dataset.state = st;
      view.btn.disabled = st === 'loaded' || st === 'loading';
      view.btn.classList.toggle('loaded', st === 'loaded');
      view.btn.classList.toggle('error', st === 'error');
      view.btn.setAttribute('aria-busy', String(st === 'loading'));
      updateText(view.status, st === "loaded" ? T("ui.env.fontLoaded")
        : st === "loading" ? T("ui.env.fontLoading")
        : st === "error" ? T("ui.env.fontRetry")
        : T("ui.env.fontLoad"), true);
    }
  };
  if (_offFont) { _offFont(); _offFont = null; }
  _offFont = onFontStatusChange(paint);
  paint();
  return sec;
}

/* ========================================================================
 * 3. MCP 区
 * ===================================================================== */
function sectionMcp() {
  // MCP：一级标题由 ext-group-mcp 提供，这里只保留说明 + 方式一（连接版）+ 方式二（描述版）+ 最简提示词。
  const box = el("div", { class: "plugin-sect" });
  box.append(
    el("p", { class: "plugin-empty" }, T("ui.plugin.mcpNote")),
  );

  // ---- 方式一：连接版 MCP（真实状态 + 本地启动器受控配置写入 / 静态部署只读复制）----
  let runtime = null;
  let tokenClearRequested = false;
  let formHydrated = false;
  let busy = false;

  const statusBadge = el("span", { class: "plugin-mcp-badge", "data-state": "checking" }, T("ui.plugin.mcpStateChecking"));
  const statusDetail = el("div", { class: "plugin-mcp-detail" });
  const statusMeta = el("div", { class: "plugin-mcp-meta" });
  const statusBanner = el("div", {
    class: "plugin-mcp-status-card",
    "data-role": "mcp-runtime-status",
    "data-mcp-mode": "checking",
    "data-mcp-state": "checking",
    role: "status",
    "aria-live": "polite",
  },
    el("div", { class: "plugin-mcp-status-head" },
      el("span", { class: "plugin-mcp-status-label" }, T("ui.plugin.mcpHttpStatusLabel")),
      statusBadge,
    ),
    statusDetail,
    statusMeta,
  );

  const httpEnabled = el("input", { type: "checkbox", "data-mcp-field": "enabled" });
  httpEnabled.checked = true;
  const httpHost = el("select", { class: "plugin-input", "data-mcp-field": "host" },
    el("option", { value: "127.0.0.1" }, T("ui.plugin.mcpHttpLocal")),
    el("option", { value: "lan" }, T("ui.plugin.mcpHttpLan")),
  );
  const portStepper = createNumberStepper({
    value: MCP_HTTP_DEFAULTS.port,
    min: 0,
    max: 65535,
    step: 1,
    className: "plugin-port-input",
    ariaLabel: T("ui.plugin.mcpHttpPort"),
    attrs: { "data-mcp-field": "port" },
  });
  const httpPort = portStepper.input;
  const httpToken = el("input", {
    class: "plugin-input",
    type: "password",
    placeholder: T("ui.plugin.mcpTokenPh"),
    autocomplete: "off",
    "data-mcp-field": "token",
  });
  const tokenHint = el("p", { class: "plugin-mcp-token-hint", hidden: true });
  const clearTokenBtn = el("button", {
    class: "chip-btn",
    type: "button",
    hidden: true,
    "data-action": "clear-mcp-token",
  }, T("ui.plugin.mcpTokenClear"));
  const genTokenBtn = el("button", {
    class: "chip-btn",
    type: "button",
    "data-action": "gen-mcp-token",
  }, T("ui.plugin.mcpTokenGen"));
  const endpointInput = el("input", {
    class: "plugin-input",
    type: "text",
    readonly: "readonly",
    spellcheck: "false",
    dir: "ltr",
    "data-role": "mcp-endpoint-url",
    "aria-label": T("ui.plugin.mcpEndpointLabel"),
  });
  const copyUrlBtn = actionButton(T("ui.plugin.mcpUrlCopy"), "content_copy", {
    class: "chip-btn plugin-action-button",
    "data-action": "copy-mcp-url",
  });
  const endpointHint = el("p", { class: "plugin-mcp-token-hint" }, T("ui.plugin.mcpEndpointHint"));

  const clientSnippet = el("textarea", {
    class: "plugin-prompt",
    rows: "8",
    readonly: "readonly",
    spellcheck: "false",
    dir: "ltr",
    "data-role": "mcp-client-snippet",
    "aria-label": T("ui.plugin.mcpClientTitle"),
  });
  const copyClientBtn = actionButton(T("ui.plugin.mcpClientCopy"), "content_copy", {
    class: "chip-btn primary plugin-action-button",
    "data-action": "copy-mcp-client",
  });
  const copyCcCmdBtn = actionButton(T("ui.plugin.mcpCcCmdCopy"), "terminal", {
    class: "chip-btn plugin-action-button",
    "data-action": "copy-mcp-cc-cmd",
  });
  const clientStatus = actionStatus();

  const httpConfig = el("textarea", {
    class: "plugin-prompt",
    rows: "9",
    readonly: "readonly",
    spellcheck: "false",
    dir: "ltr",
    "data-role": "mcp-config-draft",
  });
  const httpStatus = actionStatus();
  const applyBtn = actionButton(T("ui.plugin.mcpApply"), "check", {
    class: "chip-btn primary plugin-action-button",
    "data-action": "apply-mcp-http",
    hidden: true,
  });
  const restartBtn = actionButton(T("ui.plugin.mcpRestart"), "refresh", {
    class: "chip-btn plugin-action-button",
    "data-action": "restart-mcp-http",
    hidden: true,
  });
  const refreshBtn = actionButton(T("ui.plugin.mcpRefresh"), "refresh", {
    class: "chip-btn plugin-action-button",
    "data-action": "refresh-mcp-http",
    hidden: true,
  });
  const copyHttp = actionButton(T("ui.plugin.mcpHttpCopy"), "content_copy", {
    class: "chip-btn plugin-action-button",
    "data-action": "copy-mcp-http",
  });

  const currentTokenAction = () => {
    if (httpToken.value.length > 0) return "set";
    if (runtime?.writable && runtime.config?.tokenConfigured) {
      return tokenClearRequested ? "clear" : "keep";
    }
    return "set";
  };

  const updateTokenHint = () => {
    const saved = Boolean(runtime?.writable && runtime.config?.tokenConfigured);
    clearTokenBtn.hidden = !saved;
    if (!saved) {
      tokenHint.hidden = true;
      tokenHint.textContent = "";
      return;
    }
    clearTokenBtn.textContent = tokenClearRequested ? T("ui.plugin.mcpTokenKeep") : T("ui.plugin.mcpTokenClear");
    tokenHint.hidden = false;
    tokenHint.textContent = tokenClearRequested
      ? T("ui.plugin.mcpTokenClearedHint")
      : T("ui.plugin.mcpTokenSavedHint", runtime.config.tokenLength || 0);
  };

  let updateStdioPreview = () => {};

  const currentClientParams = () => {
    const parsedPort = /^\d+$/.test(String(httpPort.value).trim())
      ? Number(httpPort.value)
      : MCP_HTTP_DEFAULTS.port;
    const matchesRuntime = Boolean(
      runtime?.state === "ready"
      && runtime.url
      && (!runtime.config || (runtime.config.host === httpHost.value && Number(runtime.config.port) === parsedPort)),
    );
    const tokenRequired = Boolean(
      (runtime?.tokenRequired && !tokenClearRequested)
      || (runtime?.writable && runtime.config?.tokenConfigured && !tokenClearRequested),
    );
    return {
      url: matchesRuntime ? runtime.url : "",
      host: httpHost.value,
      port: parsedPort,
      token: httpToken.value,
      tokenRequired,
    };
  };

  const updateHttpConfig = () => {
    const parsedPort = /^\d+$/.test(String(httpPort.value).trim())
      ? Number(httpPort.value)
      : MCP_HTTP_DEFAULTS.port;
    const kept = currentTokenAction() === "keep";
    const clientParams = currentClientParams();
    const resolvedHost = clientParams.host === "lan" ? "<LAN_IP>" : (clientParams.host === "::1" ? "[::1]" : (clientParams.host || "127.0.0.1"));
    endpointInput.value = clientParams.url || `http://${resolvedHost}:${clientParams.port}/mcp`;
    clientSnippet.value = buildMcpClientSnippet(clientParams);
    httpConfig.value = buildMcpConfigJson({
      enabled: httpEnabled.checked,
      host: httpHost.value,
      port: parsedPort,
      token: httpToken.value,
      workspace: runtime?.config?.workspace || MCP_HTTP_DEFAULTS.workspace,
      timeoutMs: runtime?.config?.timeoutMs || MCP_HTTP_DEFAULTS.timeoutMs,
      tokenKeptPlaceholder: kept,
    });
    updateTokenHint();
    updateStdioPreview();
  };

  const fillToken = () => {
    tokenClearRequested = false;
    httpToken.value = generateMcpToken();
    updateHttpConfig();
  };
  const ensureLanToken = () => {
    const hasExisting = Boolean(runtime?.writable && runtime.config?.tokenConfigured && !tokenClearRequested);
    if (httpHost.value === "lan" && !httpToken.value.trim() && !hasExisting) fillToken();
  };

  const setBusy = (next) => {
    busy = next;
    applyBtn.disabled = next;
    restartBtn.disabled = next;
    refreshBtn.disabled = next;
  };

  const renderRuntimeStatus = (snap, hydrateForm = false) => {
    runtime = snap;
    const mode = snap.mode === "desktop" ? "desktop" : snap.writable ? "launcher" : "static";
    statusBanner.dataset.mcpMode = mode;
    statusBanner.dataset.mcpState = snap.state || mode;
    statusBadge.dataset.state = snap.state || mode;

    const stateMap = {
      ready: T("ui.plugin.mcpStateReady"),
      starting: T("ui.plugin.mcpStateStarting"),
      disabled: T("ui.plugin.mcpStateDisabled"),
      unavailable: T("ui.plugin.mcpStateUnavailable"),
      stopped: T("ui.plugin.mcpStateStopped"),
      static: T("ui.plugin.mcpStateStatic"),
    };
    statusBadge.textContent = stateMap[snap.state] || snap.state || T("ui.plugin.mcpStateStatic");

    applyBtn.hidden = !snap.writable;
    restartBtn.hidden = !snap.writable;
    refreshBtn.hidden = !snap.writable;
    copyHttp.classList.remove("primary");

    const detailParts = [];
    if (mode === "desktop") {
      detailParts.push(isCnBaseLocale() ? "桌面端模式 · 服务管理见「环境」。" : "Desktop mode · Manage services in Environment.");
      if (snap.url) detailParts.push(snap.url);
    } else if (!snap.writable) {
      detailParts.push(T("ui.plugin.mcpStaticNotice"));
    } else {
      detailParts.push(T("ui.plugin.mcpLauncherNotice", snap.launcher || "launcher", snap.configFile || "ebcrypto.config.json"));
      if (snap.url) detailParts.push(`${T("ui.plugin.mcpEndpointLabel")}：${snap.url}`);
      if (snap.state === "ready") {
        detailParts.push(
          snap.tokenAuto
            ? T("ui.plugin.mcpAuthTokenAuto")
            : (snap.tokenRequired ? T("ui.plugin.mcpAuthToken") : T("ui.plugin.mcpAuthNone")),
        );
      }
      if (snap.error) detailParts.push(snap.error);
    }
    statusDetail.textContent = detailParts.join(" · ");

    const metaNotes = [];
    if (snap.cliNoMcp) metaNotes.push(T("ui.plugin.mcpCliNoMcpNote"));
    if (snap.configError) metaNotes.push(T("ui.plugin.mcpConfigErrNote", snap.configError));
    if (Array.isArray(snap.envOverrides) && snap.envOverrides.length) {
      metaNotes.push(T("ui.plugin.mcpEnvOverrideNote", snap.envOverrides.join(", ")));
    }
    statusMeta.hidden = !metaNotes.length;
    statusMeta.textContent = metaNotes.join(" ");

    if (hydrateForm && snap.writable && snap.config) {
      formHydrated = true;
      httpEnabled.checked = snap.config.enabled !== false;
      const cfgHost = snap.config.host || MCP_HTTP_DEFAULTS.host;
      if (cfgHost === "127.0.0.1" || cfgHost === "lan") {
        httpHost.value = cfgHost;
      } else {
        if (![...httpHost.options].some((o) => o.value === cfgHost)) {
          httpHost.append(el("option", { value: cfgHost }, cfgHost));
        }
        httpHost.value = cfgHost;
      }
      httpPort.value = String(snap.config.port ?? MCP_HTTP_DEFAULTS.port);
      tokenClearRequested = false;
    }
    updateHttpConfig();
  };

  const refreshRuntime = async (hydrate = false) => {
    const snap = await fetchMcpRuntimeStatus();
    if (!box.isConnected) return snap;
    renderRuntimeStatus(snap, hydrate || !formHydrated);
    return snap;
  };

  httpToken.addEventListener("input", () => {
    if (httpToken.value.length > 0) tokenClearRequested = false;
    updateHttpConfig();
  });
  httpEnabled.addEventListener("change", updateHttpConfig);
  httpPort.addEventListener("input", updateHttpConfig);
  httpHost.addEventListener("change", () => { ensureLanToken(); updateHttpConfig(); });
  genTokenBtn.addEventListener("click", () => { fillToken(); toast(T("ui.plugin.mcpTokenGenerated")); });
  clearTokenBtn.addEventListener("click", () => {
    tokenClearRequested = !tokenClearRequested;
    if (tokenClearRequested) httpToken.value = "";
    updateHttpConfig();
  });

  applyBtn.addEventListener("click", async () => {
    if (busy || !runtime?.writable) return;
    ensureLanToken();
    const tokenAction = currentTokenAction();
    const rawPayload = {
      enabled: httpEnabled.checked,
      host: httpHost.value,
      port: Number(httpPort.value),
      timeoutMs: runtime?.config?.timeoutMs || MCP_HTTP_DEFAULTS.timeoutMs,
      workspace: runtime?.config?.workspace || MCP_HTTP_DEFAULTS.workspace,
      tokenAction,
      ...(tokenAction === "set" ? { token: httpToken.value } : {}),
    };
    const checked = validateMcpHttpForm(rawPayload);
    if (!checked.ok) {
      httpStatus.dataset.state = "error";
      updateText(httpStatus, T("ui.plugin.mcpApplyErr", checked.error), true);
      return;
    }
    setBusy(true);
    httpStatus.dataset.state = "pending";
    updateText(httpStatus, T("ui.plugin.mcpApplying"), true);
    try {
      const next = await saveMcpRuntimeConfig(checked.value);
      if (!box.isConnected) return;
      httpToken.value = "";
      tokenClearRequested = false;
      renderRuntimeStatus(next, true);
      if (next.cliNoMcp) {
        httpStatus.dataset.state = "info";
        updateText(httpStatus, T("ui.plugin.mcpAppliedCliNoMcp", next.configFile), true);
      } else if (next.state === "ready") {
        httpStatus.dataset.state = "success";
        updateText(httpStatus, T("ui.plugin.mcpAppliedReady", next.url), true);
      } else if (next.state === "disabled") {
        httpStatus.dataset.state = "success";
        updateText(httpStatus, T("ui.plugin.mcpAppliedDisabled"), true);
      } else {
        httpStatus.dataset.state = "error";
        updateText(httpStatus, T("ui.plugin.mcpAppliedUnavailable", next.error || next.state), true);
      }
    } catch (e) {
      if (!box.isConnected) return;
      httpStatus.dataset.state = "error";
      updateText(httpStatus, T("ui.plugin.mcpApplyErr", e?.message || String(e)), true);
    } finally {
      setBusy(false);
    }
  });

  restartBtn.addEventListener("click", async () => {
    if (busy || !runtime?.writable) return;
    setBusy(true);
    httpStatus.dataset.state = "pending";
    updateText(httpStatus, T("ui.plugin.mcpRestarting"), true);
    try {
      const next = await restartMcpRuntime();
      if (!box.isConnected) return;
      renderRuntimeStatus(next, true);
      if (next.state === "ready") {
        httpStatus.dataset.state = "success";
        updateText(httpStatus, T("ui.plugin.mcpRestarted", next.url), true);
      } else if (next.state === "disabled") {
        httpStatus.dataset.state = "success";
        updateText(httpStatus, T("ui.plugin.mcpAppliedDisabled"), true);
      } else {
        httpStatus.dataset.state = "error";
        updateText(httpStatus, T("ui.plugin.mcpAppliedUnavailable", next.error || next.state), true);
      }
    } catch (e) {
      if (!box.isConnected) return;
      httpStatus.dataset.state = "error";
      updateText(httpStatus, T("ui.plugin.mcpApplyErr", e?.message || String(e)), true);
    } finally {
      setBusy(false);
    }
  });

  refreshBtn.addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    try { await refreshRuntime(true); } finally { setBusy(false); }
  });

  copyUrlBtn.addEventListener("click", () => runControlAction(copyUrlBtn, () => {
    updateHttpConfig();
    return writeClipboardText(endpointInput.value);
  }, {
    pending: T("ui.plugin.copying"),
    success: () => T("ui.plugin.mcpUrlCopied"),
    failure: T("ui.qc.copyFail"),
    status: clientStatus,
    notify: () => {},
  }));

  copyClientBtn.addEventListener("click", () => runControlAction(copyClientBtn, () => {
    ensureLanToken();
    updateHttpConfig();
    return writeClipboardText(clientSnippet.value);
  }, {
    pending: T("ui.plugin.copying"),
    success: () => T("ui.plugin.mcpClientCopied"),
    failure: T("ui.qc.copyFail"),
    status: clientStatus,
    notify: () => {},
  }));

  copyCcCmdBtn.addEventListener("click", () => runControlAction(copyCcCmdBtn, () => {
    ensureLanToken();
    updateHttpConfig();
    return writeClipboardText(buildClaudeCodeHttpCommand(currentClientParams()));
  }, {
    pending: T("ui.plugin.copying"),
    success: () => T("ui.plugin.mcpCcCmdCopied"),
    failure: T("ui.qc.copyFail"),
    status: clientStatus,
    notify: () => {},
  }));

  copyHttp.addEventListener("click", () => runControlAction(copyHttp, () => {
    ensureLanToken();
    updateHttpConfig();
    return writeClipboardText(httpConfig.value);
  }, {
    pending: T("ui.plugin.copying"),
    success: () => T("ui.plugin.mcpHttpCopiedDraft"),
    failure: T("ui.qc.copyFail"),
    status: httpStatus,
    notify: () => {},
  }));

  updateHttpConfig();
  box.append(el("section", { class: "plugin-mcp-method", "data-role": "mcp-method-http" },
    el("h4", {}, T("ui.plugin.mcpMethod1")),
    el("p", { class: "plugin-how-intro" }, T("ui.plugin.mcpMethod1Intro")),
    statusBanner,
    el("div", { class: "plugin-mcp-draft-label" }, T("ui.plugin.mcpEndpointLabel")),
    el("div", { class: "plugin-load-row" }, endpointInput, copyUrlBtn),
    endpointHint,
    el("div", { class: "plugin-mcp-draft-label" }, T("ui.plugin.mcpClientTitle")),
    clientSnippet,
    el("div", { class: "plugin-mcp-actions" }, copyClientBtn, copyCcCmdBtn),
    clientStatus,
    el("label", { class: "plugin-inline-field" }, httpEnabled, T("ui.plugin.mcpHttpEnable")),
    el("div", { class: "plugin-mcp-grid" },
      el("label", { class: "plugin-inline-field" }, "host", httpHost),
      el("label", { class: "plugin-inline-field" }, T("ui.plugin.mcpHttpPort"), portStepper.wrap),
    ),
    el("div", { class: "plugin-token-row" },
      el("span", { class: "plugin-token-label" }, "token"),
      httpToken,
      genTokenBtn,
      clearTokenBtn,
    ),
    tokenHint,
    el("div", { class: "plugin-mcp-actions" }, applyBtn, restartBtn, refreshBtn, copyHttp),
    httpStatus,
    el("div", { class: "plugin-mcp-draft-label" }, T("ui.plugin.mcpDraftTitle")),
    httpConfig,
  ));

  // 延迟一拍执行真实状态探测，确保节点已挂载且不阻塞首帧
  queueMicrotask(() => { refreshRuntime(true).catch(() => {}); });

  // ---- 方式二：描述版 MCP（本地 stdio + 能力清单 JSON）----
  // 安装目录运行时取（用户填一次存 localStorage，或由本地启动器自动回报），文案不写死任何本机路径。
  const DIR_KEY = "ebctf:mcpInstallDir";
  const dirInput = el("input", { class: "plugin-input", type: "text",
    placeholder: T("ui.plugin.mcpPromptPathPh"), spellcheck: "false", "data-role": "mcp-install-dir" });
  try { dirInput.value = localStorage.getItem(DIR_KEY) || ""; } catch { /* 隐私模式忽略 */ }

  const manifestSnap = exportManifest();
  const stdioStatus = actionStatus();
  const stdioPreview = el("textarea", {
    class: "plugin-prompt",
    rows: "8",
    readonly: "readonly",
    spellcheck: "false",
    dir: "ltr",
    "data-role": "mcp-stdio-preview",
    "aria-label": T("ui.plugin.mcpStdioPreviewTitle"),
  });
  const currentStdioOpts = () => {
    const manualDir = dirInput.value.trim();
    return {
      installDir: manualDir,
      serverPath: manualDir ? "" : (runtime?.mcpServerPath || ""),
      nodeCommand: runtime?.nodePath || "node",
    };
  };
  const exportBtn = actionButton(T("ui.plugin.mcpExport"), "download", {
    class: "chip-btn plugin-action-button",
    "data-action": "export-mcp-manifest",
  });
  exportBtn.addEventListener("click", () => {
    const manifest = exportManifest();
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: "ebctf-mcp-manifest.json" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(T("ui.plugin.mcpExported"));
  });
  const copyStdioBtn = actionButton(T("ui.plugin.mcpCopyStdio"), "content_copy", {
    class: "chip-btn primary plugin-action-button",
    "data-action": "copy-mcp-stdio",
  });
  copyStdioBtn.addEventListener("click", () => runControlAction(copyStdioBtn,
    () => {
      updateStdioPreview();
      return writeClipboardText(stdioPreview.value);
    },
    {
      pending: T("ui.plugin.copying"),
      success: () => (hasResolvedStdioPath(currentStdioOpts()) ? T("ui.plugin.mcpStdioCopied") : T("ui.plugin.mcpStdioNeedDir")),
      failure: T("ui.qc.copyFail"),
      status: stdioStatus,
      notify: () => {},
    }));

  const promptTa = el("textarea", { class: "plugin-prompt", rows: "10",
    readonly: "readonly", spellcheck: "false", "aria-label": T("ui.plugin.mcpPromptTitle") });
  const buildPrompt = () => {
    const dir = dirInput.value.trim() || runtime?.projectRoot || "";
    promptTa.value = T("ui.plugin.mcpPromptHead") + "\n"
      + (dir ? T("ui.plugin.mcpPromptDirFilled", dir) : T("ui.plugin.mcpPromptDirAuto")) + "\n"
      + T("ui.plugin.mcpPromptRest");
  };
  updateStdioPreview = () => {
    stdioPreview.value = JSON.stringify(buildMcpStdioConfig(currentStdioOpts()), null, 2);
    buildPrompt();
  };
  dirInput.addEventListener("input", () => {
    const v = dirInput.value.trim();
    try {
      if (v) localStorage.setItem(DIR_KEY, v);
      else localStorage.removeItem(DIR_KEY);
    } catch { /* 隐私模式忽略 */ }
    updateStdioPreview();
  });
  updateStdioPreview();

  box.append(
    el("section", { class: "plugin-mcp-method", "data-role": "mcp-method-stdio" },
      el("h4", {}, T("ui.plugin.mcpMethod2")),
      el("h5", {}, T("ui.plugin.mcpHowTitle")),
      el("p", { class: "plugin-how-intro" }, T("ui.plugin.mcpHowIntro")),
      el("p", { class: "plugin-mcp-counts", "data-role": "mcp-manifest-counts" },
        T("ui.plugin.mcpManifestCounts",
          manifestSnap.tools?.length || 0,
          manifestSnap.resources?.length || 0,
          manifestSnap.stats?.ops || 0)),
      el("div", { class: "plugin-load-row" }, dirInput),
      el("div", { class: "plugin-mcp-draft-label" }, T("ui.plugin.mcpStdioPreviewTitle")),
      stdioPreview,
      el("div", { class: "plugin-mcp-actions" }, copyStdioBtn, exportBtn),
      stdioStatus,
      el("ol", { class: "plugin-how-steps" },
        el("li", {}, T("ui.plugin.mcpHowStep1")),
        el("li", {}, T("ui.plugin.mcpHowStep2")),
        el("li", {}, T("ui.plugin.mcpHowStep3")),
      ),
      el("p", { class: "plugin-how-clients" }, T("ui.plugin.mcpHowClients")),
    ),
  );

  // 最简提示词：一键复制给任何 AI，照做即完成接入。
  const promptStatus = actionStatus();
  const copyPrompt = actionButton(T("ui.plugin.mcpPromptCopy"), "content_copy", { class: "chip-btn primary plugin-action-button", "data-action": "copy-mcp-prompt" });
  copyPrompt.addEventListener("click", () => runControlAction(copyPrompt, () => writeClipboardText(promptTa.value),
    { pending: T("ui.plugin.copying"), success: T("ui.plugin.mcpPromptCopied"), failure: T("ui.qc.copyFail"), status: promptStatus, notify: () => {} }));
  box.append(
    el("div", { class: "plugin-how" },
      el("h5", {}, T("ui.plugin.mcpPromptTitle")),
      el("div", { class: "plugin-mcp-actions" }, copyPrompt),
      promptTa, promptStatus,
    ),
  );
  return box;
}
