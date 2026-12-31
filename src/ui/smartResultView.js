import { computeSignals, SIGNAL_LIMITS } from "../engine/domains/magic.js";
import { ensureExpStyles } from "./expandableInput.js";
import { attachModalLifecycle, closeModalSurface } from "./modalLifecycle.js";
import { enterSurface, exitSurface, animateFeedback } from './expressiveMotion.js';
import { icon as iconSvg } from "./icons.js";
import { getLocale, t, isCnBaseLocale } from "../i18n/index.js";
import { createRegexEngine, DEFAULT_LIMITS } from "./targetRegexEngine.js";

// ============ 真实有界正则引擎接入（/接线）============
// 引擎在专用 Worker 内真执行，父级 budgetMs 到点 terminate 真杀（非同线程伪超时）。
const STORE_KEY = "ebctf.targets.v2";
const PREVIEW_KEY = "ebctf.preview.targets.v2";
const LEGACY_KEY = "ebctf.targets.v1";
const MAXT = DEFAULT_LIMITS.maxTargets;       // 64
const MAXLEN = DEFAULT_LIMITS.maxPatternLen;  // 256

let activeTargets = [];        // 当前生效目标（引擎形状），供 highlightResult 消费
let validatorEngine = null;    // 编译校验用（写入即校验，不落盘非法项）
let consumerEngine = null;      // 结果高亮匹配用
const hostToken = new WeakMap();
const jobQueue = [];
let draining = false;
let queueEpoch = 0;
let epochScheduled = false;

const getValidator = () => (validatorEngine || (validatorEngine = createRegexEngine()));
const getConsumer = () => (consumerEngine || (consumerEngine = createRegexEngine()));

function engineTargetOf(t) {
  return {
    id: String(t.id),
    mode: t.mode === "regex" ? "regex" : "literal",
    expression: String(t.expression == null ? "" : t.expression),
    enabled: t.enabled !== false,
    flags: String(t.flags == null ? "" : t.flags),
  };
}
function setActiveTargets(list) {
  activeTargets = (list || []).map(engineTargetOf);
}
function toTargetSignals(result) {
  const out = [];
  if (result && Array.isArray(result.results)) {
    for (const r of result.results) {
      const sp = r && Array.isArray(r.spans) ? r.spans : [];
      for (const s of sp) {
        if (Array.isArray(s) && s.length === 2 && s[1] > s[0]) {
          out.push({ kind: "target", targetId: r.id, mode: r.mode, span: [s[0], s[1]], weight: 0 });
        }
      }
    }
  }
  return out;
}

function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }

// ============ 高亮渲染：基础（search/flag/structure）+ 真实引擎目标命中叠加 ============
function highlightResultBase(host, text, signals = [], search = {}, limit = 500) {
  text = String(text ?? "");
  let extra = [];
  if (search.query) {
    if (search.caseSensitive) {
      const offset = text.slice(0, SIGNAL_LIMITS.maxScanLen).indexOf(search.query);
      if (offset >= 0) extra = [{ kind: "searchTerm", span: [offset, offset + search.query.length], weight: 0 }];
    } else extra = computeSignals(text, { searchTerm: search.query }).signals.filter(s => s.kind === "searchTerm");
  }
  const boundary = (i, end = false) => i > 0 && i < text.length && /[\uDC00-\uDFFF]/.test(text[i]) && /[\uD800-\uDBFF]/.test(text[i - 1]) ? i + (end ? 1 : -1) : i;
  const items = [...extra, ...signals].filter(s => Array.isArray(s.span) && s.span.length === 2);
  // 引擎命中（kind:"target"）已是精确 UTF-16 区间，不再重算代理对边界（避免撕裂）；
  // 其余信号按原逻辑做边界校正。
  const spans = items.map(s => s.kind === "target"
    ? [s.span[0], s.span[1]]
    : [boundary(s.span[0]), boundary(s.span[1], true)]
  ).filter(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b > a && b <= text.length);
  const focus = spans[0]?.[0] ?? 0;
  let start = boundary(Math.max(0, focus - Math.floor(limit / 3)));
  const end = boundary(Math.min(text.length, start + limit), true);
  const merged = [];
  for (const [a, b] of spans.slice().sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b); else merged.push([a, b]);
  }
  host.replaceChildren();
  if (start) host.append(document.createTextNode("… "));
  let pos = start;
  for (let [a, b] of merged) {
    a = Math.max(start, a); b = Math.min(end, b);
    if (b <= a) continue;
    host.append(document.createTextNode(text.slice(pos, a)), node_mark(text.slice(a, b)));
    pos = b;
  }
  host.append(document.createTextNode(text.slice(pos, end)));
  if (end < text.length) host.append(document.createTextNode(" …"));
  return host;
}

// 旧字面折叠目标命中在重绘层被剔除，交由真实引擎重算（见 highlightResult）。
export function highlightResult(host, text, signals = [], search = {}, limit = 500) {
  const base = (signals || []).filter(s => s.kind !== "target");
  highlightResultBase(host, text, base, search, limit);
  queueTargetHighlight(host, text, base, search, limit);
  return host;
}

function queueTargetHighlight(host, text, base, search, limit) {
  const token = {};
  hostToken.set(host, token);
  if (!epochScheduled) {
    epochScheduled = true;
    queueMicrotask(() => { epochScheduled = false; queueEpoch++; });
  }
  const epoch = queueEpoch;
  for (let i = jobQueue.length - 1; i >= 0; i--) {
    const q = jobQueue[i];
    if (q.host === host || (q.epoch !== epoch && !q.host.isConnected)) {
      jobQueue.splice(i, 1); // 同宿主以最新一次为准，同时清理已离屏重绘淘汰的旧宿主
    }
  }
  if (!activeTargets.length) { host.dataset.targetMatch = "skip"; return; }
  if (jobQueue.length >= 64) {
    host.dataset.targetMatch = "E_LIMIT_VIEWS";
    host.title = words().limitViews;
    return;
  }
  jobQueue.push({ host, text: String(text == null ? "" : text), base, search, limit, token, epoch });
  if (!draining) { draining = true; queueMicrotask(drainTargetJobs); }
}

async function drainTargetJobs() {
  try {
    while (jobQueue.length) {
      const job = jobQueue.shift();
      if (!job.host.isConnected || hostToken.get(job.host) !== job.token) continue;
      try {
        const result = await getConsumer().match(job.text, activeTargets);
        if (!job.host.isConnected || hostToken.get(job.host) !== job.token) continue;
        const tsignals = toTargetSignals(result);
        highlightResultBase(job.host, job.text, [...job.base, ...tsignals], job.search, job.limit);
        const trunc = result.results.some(r => r.truncated);
        job.host.dataset.targetMatch = trunc ? "truncated" : "done";
        if (trunc) job.host.title = words().truncated;
        else job.host.title = "";
      } catch (err) {
        if (!job.host.isConnected || hostToken.get(job.host) !== job.token) continue;
        const code = (err && err.code) || "E_CONFIG";
        job.host.dataset.targetMatch = code;  // E_SYNTAX / E_FLAG / E_TIMEOUT / E_LIMIT_* 等，保留原文不伪造成功
        job.host.title = `${code}: ${err && err.message ? err.message : words().matchFailed}`;
        try { job.host.dispatchEvent(new CustomEvent("targetmatcherror", { bubbles: true, detail: { code, message: err && err.message ? err.message : "" } })); } catch {}
      }
    }
  } finally { draining = false; }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (consumerEngine) consumerEngine.dispose();
    if (validatorEngine) validatorEngine.dispose();
  });
}

function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function node_mark(text) { return node("mark", text); }

function words() {
  const tr = (k, zh, en) => {
    const fk = "ui.target." + k;
    const v = t(fk);
    if (v && v !== fk) return v;
    return isCnBaseLocale() ? zh : en;
  };
  return {
    title: tr("title", "目标标签", "Target labels"),
    add: tr("add", "添加", "Add"),
    remove: tr("remove", "移除", "Remove"),
    edit: tr("edit", "编辑", "Edit"),
    save: tr("save", "保存", "Save"),
    cancel: tr("cancel", "取消", "Cancel"),
    label: tr("label", "标签", "Label"),
    literal: tr("literal", "目标字面文本", "Literal target"),
    saveFailed: tr("saveFailed", "无法持久保存；本页仍可使用", "Storage unavailable; usable in this view"),
    disabled: tr("disabled", "旧正则已停用，请改为字面目标", "Legacy pattern disabled; enter a literal"),
    copy: tr("copy", "复制完整结果", "Copy full result"),
    regexHint: tr("regexHint", "正则表达式，Enter 确认（真实引擎匹配）", "Regular expression, Enter to confirm (real engine match)"),
    boxTitle: tr("boxTitle", "一个标签=一个匹配目标。整标签点击=启用/停用；右键=编辑/删除；右侧按钮展开完整列表", "One label = one match target. Click a chip to enable/disable; right-click to edit or delete; the button on the right expands the full list."),
    inputAria: tr("inputAria", "目标标签输入", "Target label input"),
    literalHint: tr("literalHint", "输入目标，Enter 确认", "Enter a target, press Enter to confirm"),
    modeAria: tr("modeAria", "匹配模式（默认字面，正则显式切换）", "Match mode (literal by default; switch to regex explicitly)"),
    literalBtn: tr("literalBtn", "字面", "Literal"),
    regexBtn: tr("regexBtn", ".* 正则", ".* Regex"),
    expandAria: tr("expandAria", "展开目标列表", "Expand target list"),
    configReadFailed: tr("configReadFailed", "目标配置读取失败", "Failed to read target config"),
    brokenConfig: tr("brokenConfig", "目标配置读取失败，原记录已保留：", "Failed to read target config; the previous record was kept: "),
    emptyExpr: tr("emptyExpr", "目标表达式为空", "Target expression is empty"),
    tooLong: tr("tooLong", "目标表达式超长（≤", "Target expression too long (≤"),
    tooLongEnd: tr("tooLongEnd", "）", ")"),
    enable: tr("enable", "启用", "Enable"),
    disable: tr("disable", "停用", "Disable"),
    del: tr("del", "删除", "Delete"),
    invalidRegex: tr("invalidRegex", "正则无效", "Invalid regular expression"),
    enabledPrefix: tr("enabledPrefix", "启用中：", "Enabled: "),
    disabledPrefix: tr("disabledPrefix", "已停用：", "Disabled: "),
    deleteAria: tr("deleteAria", "删除目标 ", "Delete target "),
    regexTarget: tr("regexTarget", "正则目标", "Regex target"),
    editAria: tr("editAria", "编辑目标", "Edit target"),
    emptyList: tr("emptyList", "暂无目标。在下方输入框添加。", "No targets yet. Add one in the input below."),
    rowTitle: tr("rowTitle", "点击整行切换启用/停用", "Click the row to toggle enable/disable"),
    listAria: tr("listAria", "目标标签列表", "Target label list"),
    close: tr("close", "关闭", "Close"),
    addPlaceholder: tr("addPlaceholder", "新增目标，Enter 确认（模式随左侧全局开关）", "Add a target, press Enter to confirm (mode follows the global switch on the left)"),
    addAria: tr("addAria", "新增目标", "Add target"),
    limitViews: tr("limitViews", "本轮目标高亮待处理视图超过 64；请缩小结果范围", "Target highlighting exceeded 64 pending views; narrow the result scope"),
    truncated: tr("truncated", "目标命中已按每目标 5000 条上限截断", "Target matches truncated at 5000 hits per target"),
    matchFailed: tr("matchFailed", "目标匹配失败", "Target matching failed"),
  };
}

export function renderCandidateRow(c, { search = {}, copied = () => {} } = {}) {
  const full = String(c.result ?? c.plaintext ?? "");
  const row = node("div", null, "exhaust-row smart-branch");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:baseline";
  const value = node("span", null, "exhaust-val");
  value.style.cssText = "flex:1 1 240px;min-width:0;overflow-wrap:anywhere;white-space:pre-wrap";
  highlightResult(value, c.ok === false ? String(c.error || "") : full, c.signals, search);
  const param = c.paramLabel || c.paramTag || c.steps?.at(-1)?.paramLabel || "";
  const confidence = Number.isFinite(c.confidence) ? ` · ${(c.confidence * 100).toFixed(0)}%` : "";
  const tail = node("span", param + confidence, "onekey-brute-param");
  tail.style.cssText = "margin-left:auto;overflow-wrap:anywhere;max-width:100%";
  row.append(value, tail);
  if (c.ok !== false) {
    row.tabIndex = 0; row.setAttribute("role", "button"); row.title = words().copy;
    const copy = async () => { try { await navigator.clipboard.writeText(full); copied(); } catch { /* Clipboard denied. */ } };
    row.addEventListener("click", e => { e.stopPropagation(); void copy(); });
    row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); void copy(); } });
  }
  return row;
}

/* document 级菜单关闭监听改为进程级单例多路复用。此前 createTargetEditor 每次
 * 渲染都往 document 挂 click+keydown 且永不摘除（两个消费方 main.js/exhaustiveView.js 均不
 * 调 dispose，且旧 dispose 本身也漏摘 keydown），首页↔op 往返每轮 +2 监听 + 闭包链保留的
 * 离树节点。现在：常驻恰好一对 document 监听多路转发给存活编辑器；hashchange / 任意
 * document 事件时清理 root 已离树的死编辑器（曾挂上过树的才判死，创建中未挂树不误删）；
 * dispose() 改为注销实例注册。 */
const _liveEditors = new Set();
let _menuChannelWired = false;
function _pruneDeadEditors() {
  for (const ed of _liveEditors) {
    if (ed.root.isConnected) { ed.seen = true; continue; }
    if (ed.seen) { _liveEditors.delete(ed); ed.closeMenu(); }
  }
}
function _wireMenuChannel() {
  if (_menuChannelWired) return;
  _menuChannelWired = true;
  document.addEventListener("click", () => { _pruneDeadEditors(); for (const ed of _liveEditors) ed.closeMenu(); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    _pruneDeadEditors(); for (const ed of _liveEditors) ed.closeMenu();
  });
  window.addEventListener("hashchange", _pruneDeadEditors);
}

export function createTargetEditor() {
  /*/：同 token 整体框 + 框内 chips + 8px 圆角 + .* 只读前缀 + 全局「字面 | .* 正则」开关
   * + 展开按钮弹出 exp-dialog/exp-overlay 通用弹层 + 右上角 exp-close + html:not(.reduce-motion) 动画口径。
   * 正则执行=真实有界引擎（内核，专用 Worker，父级真终止）。存储键 ebctf.targets.v2（迁移：preview→v1→种子）。
   */
  ensureExpStyles();

  const seed = () => ({ targets: [
    { id: "t1", mode: "literal", expression: "flag{", enabled: true },
    { id: "t2", mode: "regex", expression: "user[0-9]{4,}", enabled: true },
    { id: "t3", mode: "literal", expression: isCnBaseLocale() ? "TODO 私钥" : "PRIVATE KEY", enabled: false },
  ] });

  function normalizeTarget(t) {
    if (!t || typeof t !== "object") throw new Error("目标格式无效");
    const id = String(t.id != null ? t.id : "").slice(0, 64);
    if (!id) throw new Error("目标 id 缺失");
    const legacyPattern = (t.pattern != null && t.pattern !== "") || t.disabledReason === "patternUnsupported";
    let mode = t.mode === "regex" ? "regex" : "literal";
    let expression = String(t.expression != null ? t.expression
      : (t.literal != null ? t.literal : (t.pattern != null ? t.pattern : "")));
    let enabled = t.enabled !== false;
    const flags = String(t.flags != null ? t.flags : "");
    if (legacyPattern) { mode = "regex"; enabled = false; } // 旧 pattern：迁移为 regex 但默认停用，须用户显式启用
    if (id === "t3" && !enabled && mode === "literal" && (expression === "TODO 私钥" || expression === "PRIVATE KEY")) {
      expression = isCnBaseLocale() ? "TODO 私钥" : "PRIVATE KEY";
    }
    if (!expression) throw new Error("目标表达式为空");
    if (expression.length > MAXLEN) throw new Error("目标表达式超长（≤" + MAXLEN + "）");
    if (!/^[imsu]*$/.test(flags)) throw new Error("flags 仅支持 i m s u");
    return { id, mode, expression, enabled, flags };
  }
  function normalizeConfig(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.targets)) throw new Error("目标配置格式无效");
    if (raw.targets.length > MAXT) throw new Error("目标超过 " + MAXT + " 条");
    const ids = new Set();
    const targets = raw.targets.map(normalizeTarget);
    for (const t of targets) { if (ids.has(t.id)) throw new Error("目标 id 重复"); ids.add(t.id); }
    return { version: 2, targets };
  }
  function migrateV1(t) {
    const id = String(t.id != null ? t.id : "v1-" + Math.random().toString(36).slice(2, 8));
    if (t.pattern != null && t.pattern !== "") {
      return { id, mode: "regex", expression: String(t.pattern), enabled: false, flags: "" };
    }
    return { id, mode: "literal", expression: String(t.literal != null ? t.literal : (t.expression != null ? t.expression : "")), enabled: t.enabled !== false, flags: "" };
  }
  function loadConfig() {
    // 优先级：v2 → preview → v1 → 种子。迁移后写正式键。解析失败不覆盖原数据。
    const rawV2 = safeGet(STORE_KEY);
    if (rawV2 !== null) return { config: normalizeConfig(JSON.parse(rawV2)), broken: null };
    const rawPrev = safeGet(PREVIEW_KEY);
    if (rawPrev !== null) {
      const cfg = normalizeConfig(JSON.parse(rawPrev));
      try { localStorage.setItem(STORE_KEY, JSON.stringify(cfg)); } catch {}
      return { config: cfg, broken: null };
    }
    const rawV1 = safeGet(LEGACY_KEY);
    if (rawV1 !== null) {
      let v1; try { v1 = JSON.parse(rawV1); } catch { v1 = { targets: [] }; }
      const cfg = normalizeConfig({ targets: Array.isArray(v1.targets) ? v1.targets.map(migrateV1) : [] });
      try { localStorage.setItem(STORE_KEY, JSON.stringify(cfg)); } catch {}
      return { config: cfg, broken: null };
    }
    return { config: seed(), broken: null };
  }

  let config, broken = null;
  try {
    const loaded = loadConfig();
    config = loaded.config; broken = loaded.broken;
  } catch (e) {
    broken = e && e.message ? e.message : words().configReadFailed;
    config = seed(); // 内存兜底，绝不覆盖原记录
  }

  // ---- DOM ----
  const root = document.createElement("div");
  const rowEl = document.createElement("div");
  rowEl.className = "target-row";
  const label = document.createElement("span");
  label.className = "target-label";
  label.textContent = words().title;
  const box = document.createElement("span");
  box.className = "target-box";
  box.title = words().boxTitle;
  const input = document.createElement("input");
  input.className = "target-in";
  input.spellcheck = false;
  input.setAttribute("aria-label", words().inputAria);
  input.placeholder = words().literalHint;
  const mode = document.createElement("span");
  mode.className = "target-mode";
  mode.setAttribute("role", "group");
  mode.setAttribute("aria-label", words().modeAria);
  const mLit = document.createElement("button");
  mLit.type = "button"; mLit.textContent = words().literalBtn;
  const mRe = document.createElement("button");
  mRe.type = "button"; mRe.textContent = words().regexBtn;
  mode.append(mLit, mRe);
  const expBtn = document.createElement("button");
  expBtn.type = "button";
  expBtn.className = "exp-btn";
  expBtn.title = words().expandAria; expBtn.setAttribute("aria-label", words().expandAria);
  try { expBtn.innerHTML = iconSvg("open_in_full"); } catch { expBtn.textContent = "□"; }
  const statusEl = document.createElement("div");
  statusEl.className = "target-status";
  statusEl.setAttribute("role", "status");
  box.append(input, expBtn);
  rowEl.append(label, box, mode);
  root.append(rowEl, statusEl);

  if (broken) statusEl.textContent = words().brokenConfig + broken;
  else if (safeGet(STORE_KEY) === null) { try { localStorage.setItem(STORE_KEY, JSON.stringify(config)); } catch {} }
  setActiveTargets(config.targets);

  if (!document.getElementById("target-tags-style")) {
    const st = document.createElement("style");
    st.id = "target-tags-style";
    st.textContent = `
.target-row { display:flex; align-items:center; gap:var(--sp-2); width:100%; min-width:0; }
.target-label { font-size:var(--fs-sm); color:var(--on-surface-var); flex:none; }
.target-box { flex:1; min-width:120px; display:flex; flex-wrap:wrap; align-items:center; gap:6px 8px;
   padding:6px 8px 6px 12px; cursor:text;
   background:var(--field-bg, var(--surface)); border:0; border-radius:var(--r-md);
  font-size:var(--fs-base); color:var(--on-surface); }
.target-box:focus-within { outline:none; background:var(--field-focus-bg, var(--surface-hi)); }
.target-box > .exp-btn {
  margin-inline-start:auto; flex:none;
  width:28px; height:28px; min-width:28px; min-height:28px; padding:0;
  display:inline-flex; align-items:center; justify-content:center;
  border:0; border-radius:var(--r-sm);
  background:transparent; color:var(--on-surface-var); cursor:pointer;
}
.target-box > .exp-btn:hover { background:var(--surface-hi); color:var(--on-surface); }
.target-box > .exp-btn .msym { font-size:17px; }
.target-chip { display:inline-flex; align-items:center; gap:4px; padding:4px 8px;
   border-radius:var(--r-sm); background:var(--primary-container); color:var(--on-primary-container); border:0;
  font-size:14px; line-height:20px; max-width:100%; cursor:pointer; user-select:none; }
.target-chip:hover { border-color:var(--outline); }
.target-chip .txt { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:240px; }
.target-chip[aria-pressed="false"] { opacity:.45; }
.target-chip[aria-pressed="false"] .txt { text-decoration:line-through; }
.target-dot { width:8px; height:8px; border-radius:50%; background:var(--outline-var); flex:none;
  pointer-events:none; }
.target-chip:not([aria-pressed="false"]) .target-dot { background:var(--primary); }
.target-re { color:inherit; font-size:12px; flex:none; user-select:none; pointer-events:none; }
.target-x { border:0; background:none; color:inherit; cursor:pointer; font-size:14px;
  line-height:1; padding:2px 4px; flex:none; border-radius:var(--r-sm); }
.target-x:hover { color:var(--on-primary-container); background:var(--primary-container); }
.target-in { flex:1 1 160px; min-width:155px; border:0; background:transparent; color:var(--on-surface);
  font-size:var(--fs-sm); outline:none; padding:2px 0; }
.target-in::placeholder { color:var(--on-surface-var); }
.target-in[aria-invalid="true"] { outline:1px solid var(--primary); }
.target-mode { --segment-height:30px; flex:none; background:var(--surface-2); border-radius:var(--r-md); }
.target-mode:not(.m3-segmented) { display:inline-flex; padding:3px; gap:2px; border:0; }
.target-mode:not(.m3-segmented) button { border:0; border-radius:var(--r-sm); background:transparent; color:var(--on-surface-var); font-size:var(--fs-sm);
  padding:4px 10px; cursor:pointer; }
.target-mode:not(.m3-segmented) button[aria-pressed="true"] { background:var(--primary); color:var(--on-primary); }
html[data-contrast="high"] :is(.target-box, .target-chip, .target-mode) { border:1px solid var(--on-surface); }
.target-status { font-size:12px; color:var(--primary); min-height:18px; margin-top:6px; }
.target-list-status { font-size:12px; color:var(--primary); min-height:18px; margin-top:6px; }
/* 右键菜单 */
.target-menu { position:fixed; z-index:130; min-width:140px; padding:4px; display:flex; flex-direction:column;
  background:var(--surface-2); border:1px solid color-mix(in srgb, var(--outline-var) 60%, transparent); border-radius:10px;
  box-shadow:var(--elevation-floating, var(--el-2)); }
.target-menu button { display:flex; align-items:center; gap:var(--sp-2); border:0; background:none;
  color:var(--on-surface); font-size:14px; text-align:start; padding:8px 12px; cursor:pointer;
  border-radius:7px; }
.target-menu button:hover { background:var(--surface-hi); }
.target-list-scroll { flex:1; min-height:0; overflow:auto; display:flex; flex-direction:column; gap:var(--sp-2); }
.target-li { display:flex; align-items:center; gap:var(--sp-2); padding:6px 8px; min-height:44px;
  background:var(--field-bg); border:1px solid var(--outline-var); border-radius:var(--r-sm); cursor:pointer; }
.target-li:hover { border-color:var(--outline); }
.target-li .target-dot { width:10px; height:10px; }
.target-li .txt { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--on-surface); }
.target-li[aria-pressed="false"] .txt { text-decoration:line-through; color:var(--on-surface-var); }
.target-li .act { flex:none; border:1px solid var(--outline); background:var(--surface-3);
  color:var(--on-surface); border-radius:var(--r-md); padding:7px 16px; font-size:13px;
  font-weight:600; cursor:pointer; line-height:1;
  transition: background var(--dur-short) var(--ease), color var(--dur-short) var(--ease), border-color var(--dur-short) var(--ease); }
.target-li .act:hover { background:var(--surface-hi); border-color:var(--on-surface-var); }
.target-li .act:active { filter: brightness(.94); }
.target-list-foot { display:flex; align-items:center; gap:var(--sp-2); margin-top:var(--sp-4); }
.target-list-foot input { flex:1; min-width:0; padding:8px 12px; font-size:var(--fs-base); color:var(--on-surface);
  background:var(--field-bg); border:1px solid var(--outline-var); border-radius:var(--r-sm); outline:none; }
.target-list-foot input:focus { outline:2px solid var(--primary); border-color:transparent; }
@media (max-width:600px) {
  .target-row { flex-wrap:wrap; }
  .target-box { width:100%; }
}`;
    document.head.appendChild(st);
  }

  let disposed = false;
  let curMode = "literal";
  let seq = 100;
  let saving = false;
  const notify = () => { draw(); drawList(); };

  const syncMode = () => {
    const isLit = curMode === "literal";
    mLit.classList.toggle("on", isLit);
    mRe.classList.toggle("on", !isLit);
    mLit.setAttribute("aria-pressed", isLit ? "true" : "false");
    mRe.setAttribute("aria-pressed", !isLit ? "true" : "false");
    input.placeholder = !isLit ? words().regexHint : words().literalHint;
  };
  mLit.addEventListener("click", () => { if (disposed) return; curMode = "literal"; syncMode(); input.focus(); });
  mRe.addEventListener("click", () => { if (disposed) return; curMode = "regex"; syncMode(); input.focus(); });

  // 真实引擎编译校验：regex 经 Worker 编译，语法/flags 非法当场抛错（不静默当字面）。
  const validateTarget = async (t) => {
    if (t.mode !== "regex") return;
    if (!t.expression) throw new Error(words().emptyExpr);
    if (t.expression.length > MAXLEN) throw new Error(words().tooLong + MAXLEN + words().tooLongEnd);
    await getValidator().match("", [engineTargetOf(t)]);
  };

  const save = () => {
    if (broken) { statusEl.textContent = words().brokenConfig + broken; return; }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(config)); statusEl.textContent = ""; }
    catch { statusEl.textContent = words().saveFailed; }
    setActiveTargets(config.targets);
  };

  /* ---- 右键菜单（编辑/删除/启停） ---- */
  let menu = null;
  let menuDir = -6;
  const closeMenu = () => {
    if (menu) {
      const old = menu;
      const dir = menuDir > 0 ? 4 : -4;
      menu = null;
      exitSurface(old, () => old.remove(), dir, { scale: 0.97, duration: 115 });
    }
  };
 // 不再直接挂 document（改经 _wireMenuChannel 单例多路复用，见文件头说明）
  _wireMenuChannel();
  const _reg = { root, closeMenu, seen: false };
  _liveEditors.add(_reg);
  function openMenu(e, t) {
    e.preventDefault(); e.stopPropagation();
    closeMenu();
    menu = document.createElement("div");
    menu.className = "target-menu";
    menu.setAttribute("role", "menu");
    const mk = (txt, fn) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = txt; b.setAttribute("role", "menuitem");
      b.addEventListener("click", (ev) => { ev.stopPropagation(); closeMenu(); fn(); });
      menu.appendChild(b);
    };
    mk(t.enabled ? words().disable : words().enable, () => toggleEnable(t));
    mk(words().edit, () => startEdit(t));
    mk(words().del, () => { config.targets = config.targets.filter((o) => o !== t); save(); notify(); });
    document.body.appendChild(menu);
    const r = menu.getBoundingClientRect();
    const chromeTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--desktop-chrome-h")) || 0;
    let nx = e.clientX, ny = Math.max(chromeTop + 8, e.clientY), flipX = false, flipY = false;
    if (nx + r.width > innerWidth - 8) { nx = Math.max(8, innerWidth - r.width - 8); flipX = true; }
    if (ny + r.height > innerHeight - 8) { ny = Math.max(chromeTop + 8, innerHeight - r.height - 8); flipY = true; }
    menu.style.left = nx + "px";
    menu.style.top = ny + "px";
    menu.style.transformOrigin = `${flipY ? "bottom" : "top"} ${flipX ? "right" : "left"}`;
    menuDir = flipY ? 6 : -6;
    enterSurface(menu, menuDir, { scale: 0.97, duration: 165 });
    menu.addEventListener("contextmenu", (ev) => ev.preventDefault());
    menu.addEventListener("click", (ev) => ev.stopPropagation());
  }

  async function toggleEnable(t) {
    if (disposed || saving) return;
    if (!t.enabled && t.mode === "regex") {
      saving = true;
      try { await validateTarget(t); if (disposed) return; }
      catch (e) {
        statusEl.textContent = (e && e.code ? e.code + " " : "") + (e && e.message ? e.message : words().invalidRegex);
        animateFeedback(statusEl);
        const c = box.querySelectorAll(".target-chip");
        const idx = config.targets.indexOf(t);
        if (c[idx]) c[idx].setAttribute("aria-invalid", "true");
        saving = false; return;
      }
      finally { saving = false; }
    }
    t.enabled = !t.enabled; save(); notify();
  }

  /* ---- chip（框内紧凑态）：整 chip 点击=启停；× 删除；右键菜单 ---- */
  function chip(t) {
    const c = document.createElement("span");
    c.className = "target-chip";
    c.setAttribute("role", "button");
    c.setAttribute("tabindex", "0");
    c.setAttribute("aria-pressed", t.enabled ? "true" : "false");
    c.setAttribute("aria-label", (t.enabled ? words().enabledPrefix : words().disabledPrefix) + t.expression);
    c.addEventListener("click", () => toggleEnable(t));
    c.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleEnable(t); }
      else if (e.key === "Delete") { config.targets = config.targets.filter((o) => o !== t); save(); notify(); }
    });
    c.addEventListener("contextmenu", (e) => openMenu(e, t));
    const dot = document.createElement("span");
    dot.className = "target-dot"; dot.title = t.enabled ? words().enable : words().disable;
    const txt = document.createElement("span");
    txt.className = "txt"; txt.textContent = t.expression;
    const x = document.createElement("button");
    x.type = "button"; x.className = "target-x"; x.textContent = "×";
    x.setAttribute("aria-label", words().deleteAria + t.expression);
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      config.targets = config.targets.filter((o) => o !== t);
      save(); notify(); input.focus();
    });
    c.append(dot);
    if (t.mode === "regex") {
      const re = document.createElement("span");
      re.className = "target-re"; re.textContent = ".*"; re.title = words().regexTarget;
      c.append(re);
    }
    c.append(txt, x);
    return c;
  }

  function draw() {
    box.querySelectorAll(".target-chip").forEach((n) => n.remove());
    for (const t of config.targets) box.insertBefore(chip(t), input);
  }

  /* ---- 框内原位编辑 ---- */
  function startEdit(t) {
    const i = config.targets.indexOf(t);
    const c = box.querySelectorAll(".target-chip")[i];
    if (!c) return;
    const edit = document.createElement("input");
    edit.className = "target-in"; edit.value = t.expression;
    edit.setAttribute("aria-label", words().editAria);
    c.replaceChildren(edit);
    edit.focus(); edit.select();
    let done = false;
    let composing = false;
    edit.addEventListener("compositionstart", () => { composing = true; });
    edit.addEventListener("compositionend", () => { composing = false; });
    const commit = async (ok) => {
      if (done) return; done = true;
      if (ok && edit.value) {
        const proposed = { ...t, mode: curMode, expression: edit.value };
        if (proposed.mode === "regex") {
          try { await validateTarget(proposed); }
          catch (e) {
            statusEl.textContent = (e && e.code ? e.code + " " : "") + (e && e.message ? e.message : words().invalidRegex);
            edit.setAttribute("aria-invalid", "true"); edit.focus(); edit.select(); done = false; return;
          }
        }
        t.mode = curMode; t.expression = edit.value; save();
      }
      notify(); input.focus();
    };
    edit.addEventListener("keydown", (e) => {
      if (composing || e.isComposing || e.keyCode === 229) return; // 中文 IME 组字中不提交
      if (e.key === "Enter") { e.preventDefault(); commit(true); }
      else if (e.key === "Escape") commit(false);
    });
    edit.addEventListener("blur", () => { if (!composing) commit(true); });
  }

  /* ---- 展开列表弹层 ---- */
  let listDialog = null;
  let listModal = null;
  function drawList() {
    if (!listDialog) return;
    const scroll = listDialog.querySelector(".target-list-scroll");
    scroll.replaceChildren();
    if (!config.targets.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "color:var(--on-surface-var);font-size:14px;padding:8px";
      empty.textContent = words().emptyList;
      scroll.appendChild(empty);
    }
    for (const t of config.targets) {
      const li = document.createElement("div");
      li.className = "target-li";
      li.setAttribute("role", "button"); li.setAttribute("tabindex", "0");
      li.setAttribute("aria-pressed", t.enabled ? "true" : "false");
      li.title = words().rowTitle;
      li.addEventListener("click", () => toggleEnable(t));
      li.addEventListener("keydown", (e) => {
        if (e.target !== li) return; // 子按钮的 Enter/Space 交原生激活，勿冒泡成整行启停
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleEnable(t); }
      });
      li.addEventListener("contextmenu", (e) => openMenu(e, t));
      const dot = document.createElement("span"); dot.className = "target-dot";
      const txt = document.createElement("span"); txt.className = "txt"; txt.textContent = t.expression;
      const bEdit = document.createElement("button");
      bEdit.type = "button"; bEdit.className = "act"; bEdit.textContent = words().edit;
      bEdit.addEventListener("click", (e) => { e.stopPropagation(); closeList(); startEdit(t); });
      const bDel = document.createElement("button");
      bDel.type = "button"; bDel.className = "act"; bDel.textContent = words().del;
      bDel.addEventListener("click", (e) => {
        e.stopPropagation();
        config.targets = config.targets.filter((o) => o !== t); save(); notify();
      });
      li.append(dot);
      if (t.mode === "regex") {
        const re = document.createElement("span"); re.className = "target-re"; re.textContent = ".*";
        li.append(re);
      }
      li.append(txt, bEdit, bDel);
      scroll.appendChild(li);
    }
    const cnt = listDialog.querySelector(".target-count");
    if (cnt) cnt.textContent = String(config.targets.length);
  }
  function closeList() {
    if (!listDialog) return;
    const ov = listDialog; listDialog = null;
    listModal = null;
    closeModalSurface(ov);
  }
  expBtn.addEventListener("click", () => {
    if (listDialog) { closeList(); return; }
    const ov = document.createElement("div");
    ov.className = "exp-overlay target-anim";
    const dlg = document.createElement("div");
    dlg.className = "exp-dialog target-anim";
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("aria-modal", "true");
    dlg.setAttribute("aria-label", words().listAria);
    const head = document.createElement("div");
    head.className = "exp-head";
    const title = document.createElement("div");
    title.className = "exp-title";
    title.append(words().title + " ", (() => {
      const s = document.createElement("span");
      s.className = "target-count"; s.style.cssText = "color:var(--on-surface-var);font-size:14px";
      return s;
    })());
    const closeBtn = document.createElement("button");
    closeBtn.type = "button"; closeBtn.className = "exp-close";
    closeBtn.title = words().close; closeBtn.setAttribute("aria-label", words().close);
    try { closeBtn.innerHTML = iconSvg("close"); } catch { closeBtn.textContent = "×"; }
    closeBtn.addEventListener("click", closeList);
    head.append(title, closeBtn);
    const scroll = document.createElement("div");
    scroll.className = "target-list-scroll";
    const foot = document.createElement("div");
    foot.className = "target-list-foot";
    const addIn = document.createElement("input");
    addIn.placeholder = words().addPlaceholder;
    addIn.setAttribute("aria-label", words().addAria);
    const addBtn = document.createElement("button");
    addBtn.type = "button"; addBtn.className = "exp-action exp-save"; addBtn.textContent = words().add;
    const doAdd = async () => {
      const v = addIn.value.trim();
      if (!v || v.length > MAXLEN || config.targets.length >= MAXT || saving) return;
      const t = { id: "p" + (seq++), mode: curMode, expression: v, enabled: true, flags: "" };
      saving = true;
      try {
        await validateTarget(t);
        if (disposed) return;
        config.targets.push(t); addIn.value = ""; statusEl.textContent = ""; listStatus.textContent = ""; addIn.removeAttribute("aria-invalid"); save(); notify();
      } catch (e) {
        statusEl.textContent = (e && e.code ? e.code + " " : "") + (e && e.message ? e.message : words().invalidRegex);
        addIn.setAttribute("aria-invalid", "true");
        listStatus.textContent = statusEl.textContent;
        animateFeedback(listStatus);
      } finally { saving = false; }
    };
    addBtn.addEventListener("click", doAdd);
    addIn.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter") { e.preventDefault(); doAdd(); }
    });
    addIn.setAttribute("aria-describedby", "target-list-status");
    foot.append(addIn, addBtn);
    const listStatus = document.createElement("div");
    listStatus.className = "target-list-status";
    listStatus.id = "target-list-status";
    listStatus.setAttribute("role", "status");
    listStatus.setAttribute("aria-live", "polite");
    dlg.append(head, scroll, foot, listStatus);
    ov.appendChild(dlg);
    document.body.appendChild(ov);
    listDialog = ov;
    listModal = attachModalLifecycle(ov, { dialog: dlg, onClose: closeList, initialFocus: addIn, restoreFocusTo: expBtn });
    drawList();
    addIn.focus();
  });

  async function commitInput() {
    const v = input.value.trim();
    if (!v || config.targets.length >= MAXT || v.length > MAXLEN || saving) return;
    const t = { id: "p" + (seq++), mode: curMode, expression: v, enabled: true, flags: "" };
    saving = true;
    try {
      await validateTarget(t);
      if (disposed) return;
      config.targets.push(t); input.value = ""; statusEl.textContent = ""; save(); notify();
    } catch (e) {
      statusEl.textContent = (e && e.code ? e.code + " " : "") + (e && e.message ? e.message : words().invalidRegex);
      animateFeedback(statusEl);
      input.setAttribute("aria-invalid", "true");
    } finally { saving = false; }
  }
  input.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return; // 中文 IME 组字中 Enter 不误提交
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commitInput(); }
    else if (e.key === "Backspace" && !input.value && config.targets.length) {
      e.preventDefault();
      startEdit(config.targets[config.targets.length - 1]);
    }
  });
  box.addEventListener("click", (e) => {
    if (e.target === box || e.target === input) input.focus();
  });
  syncMode(); draw();

  // 兼容现用消费方（main.js forceTrigger → runOneKey）：投影回旧 target 形状
  const legacy = () => config.targets.map((t) => ({
    id: t.id, label: t.expression, enabled: t.enabled,
    literal: t.mode === "literal" ? t.expression : undefined,
    pattern: t.mode === "regex" ? t.expression : undefined,
  }));
  return {
    element: root,
    getTargets: () => structuredClone(legacy()),
    dispose() { disposed = true; closeMenu(); if (listDialog) closeList(); _liveEditors.delete(_reg); },
  };
}
