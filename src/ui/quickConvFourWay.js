import { uiServices } from "../engine/uiServices.js";
/*
 * quickConvFourWay.js — 快速换算「四向编码与长度识别」子面板辅助模块。
 *
 * 合规约束：
 * - UI 层零算法实现：全部编码转换与长度匹配均调用 core/encodingLengthHint.js。
 * - 轻量 M3 温和红风格：复用 .qc-* 与 M3 CSS 令牌，零液态玻璃、零彩色 emoji（仅用 Material Symbols 与黑白几何符号）。
 * - 焦点与防跳光标：刷新时跳过当前事件源输入框；半成品输入静默提示而不清空输入。
 * - 动效归属：由 quickConv.js 视图容器拥有标签页入场（state-controls-and-view）。
 */
import { icon as iconSvg } from "./icons.js";
import { convertFourEncodings, matchAlgorithmsByByteLength } from "../engine/domains/quickConv.js";

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
}

function msym(name) {
  const s = el("span", { class: "msym" });
  s.innerHTML = iconSvg(name);
  return s;
}

const FALLBACK = {
  "ui.qc.tabFourWay": "编码与长度识别",
  "ui.qc.fourWay.utf8": "UTF-8 文本",
  "ui.qc.fourWay.hex": "十六进制 (Hex)",
  "ui.qc.fourWay.base64": "Base64",
  "ui.qc.fourWay.bin8": "8 位二进制",
  "ui.qc.fourWay.clear": "清空",
  "ui.qc.fourWay.bytesLabel": "字节长度",
  "ui.qc.fourWay.bitsLabel": "比特长度",
  "ui.qc.fourWay.utf8StatusOk": "UTF-8 无损可逆",
  "ui.qc.fourWay.utf8StatusRaw": "非 UTF-8 原始字节（已启用 \\xNN 转义保护）",
  "ui.qc.fourWay.hintEmpty": "在任意输入框输入或粘贴内容，其余 3 路编码与长度匹配算法即时同步更新。",
  "ui.qc.fourWay.matchTitle": "按字节长度匹配候选密码学算法",
  "ui.qc.fourWay.matchNone": "当前长度暂无常见定长密码算法匹配（可尝试输入 16/20/28/32/48/64/65/128/256 字节）。",
  "ui.qc.fourWay.group.hash": "哈希摘要 (Hash)",
  "ui.qc.fourWay.group.symmetric": "对称密钥 / IV / 分组 (Symmetric)",
  "ui.qc.fourWay.group.asymmetric": "非对称密钥 / 签名 / 密文 (Asymmetric)",
  "ui.qc.fourWay.group.mac_tag": "认证标签 / MAC (MAC / Tag)",
  "ui.qc.fourWay.gmBadge": "国密",
  "ui.qc.fourWay.brokenBadge": "已弱化",
  "ui.qc.fourWay.colOutputBits": "输出/密钥位长",
  "ui.qc.fourWay.colSecurityBits": "碰撞/安全强度",
  "ui.qc.fourWay.copy": "复制",
  "ui.qc.fourWay.copied": "已复制",
  "ui.qc.fourWay.copyFail": "复制失败",
};

function tt(key) {
  try {
    if (typeof window !== "undefined" && uiServices.t) {
      const v = uiServices.t(key);
      if (v && v !== key) return v;
    }
  } catch { /* fallback */ }
  return FALLBACK[key] || key;
}

function toast(msg) {
  try { if (typeof window !== "undefined" && uiServices.toast) uiServices.toast(msg); } catch { /* ignore */ }
}

async function copyValue(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(tt("ui.qc.fourWay.copied"));
  } catch {
    toast(tt("ui.qc.fourWay.copyFail"));
  }
}

const STATE = {
  sourceFormat: "utf8",
  values: { utf8: "", hex: "", base64: "", bin8: "" },
  lastValid: convertFourEncodings("", "utf8"),
};

export function getQuickConvFourWayDraft() {
  return {
    sourceFormat: STATE.sourceFormat,
    values: { ...STATE.values },
  };
}

export function restoreQuickConvFourWayDraft(saved) {
  if (!saved || typeof saved !== "object" || !saved.values) return;
  const fmt = ["utf8", "hex", "base64", "bin8"].includes(saved.sourceFormat) ? saved.sourceFormat : "utf8";
  const raw = String(saved.values[fmt] ?? "");
  try {
    const res = convertFourEncodings(raw, fmt);
    STATE.sourceFormat = fmt;
    STATE.lastValid = res;
    STATE.values = {
      utf8: res.isValidUtf8 ? res.utf8 : res.utf8Escaped,
      hex: res.hex,
      base64: res.base64,
      bin8: res.bin8,
    };
  } catch { /* 忽略损坏草稿 */ }
}

export function clearQuickConvFourWayIO() {
  STATE.sourceFormat = "utf8";
  STATE.values = { utf8: "", hex: "", base64: "", bin8: "" };
  STATE.lastValid = convertFourEncodings("", "utf8");
}

const FORMAT_META = [
  { id: "utf8", key: "ui.qc.fourWay.utf8", placeholder: "输入 UTF-8 文本，如 flag{sm2_test}" },
  { id: "hex", key: "ui.qc.fourWay.hex", placeholder: "输入偶数位十六进制，如 666c6167" },
  { id: "base64", key: "ui.qc.fourWay.base64", placeholder: "输入 Base64，如 ZmxhZw==" },
  { id: "bin8", key: "ui.qc.fourWay.bin8", placeholder: "输入 8 位分组二进制，如 01100110 01101100" },
];

const GROUP_ORDER = ["hash", "symmetric", "asymmetric", "mac_tag"];

export function renderQuickConvFourWayPanel(container) {
  container.innerHTML = "";

  const bar = el("div", { class: "qc-bar qc-toolbar" });
  const byteMetric = el("span", { class: "qc-chip", "data-metric": "bytes" });
  const bitMetric = el("span", { class: "qc-chip", "data-metric": "bits" });
  const utf8Badge = el("span", { class: "qc-chip", "data-metric": "utf8" });
  const clearBtn = el("button", {
    class: "qc-chip qc-chip-ghost",
    type: "button",
    onclick: () => {
      clearQuickConvFourWayIO();
      renderQuickConvFourWayPanel(container);
    },
  }, msym("refresh"), el("span", {}, tt("ui.qc.fourWay.clear")));
  bar.append(byteMetric, bitMetric, utf8Badge, clearBtn);
  container.append(bar);

  const inputs = {};
  const grid = el("div", { class: "qc-grid" });
  for (const meta of FORMAT_META) {
    const ta = el("textarea", {
      class: "qc-asm-in mono",
      rows: 1,
      spellcheck: "false",
      autocomplete: "off",
      "data-fourway-format": meta.id,
      placeholder: meta.placeholder,
    });
    ta.value = STATE.values[meta.id] ?? "";
    ta.addEventListener("input", () => onEdit(meta.id, ta.value));
    inputs[meta.id] = ta;

    const copyBtn = el("button", {
      class: "qc-rowlabel",
      type: "button",
      title: tt("ui.qc.fourWay.copy"),
      onclick: () => copyValue(ta.value),
    }, msym("content_copy"), el("span", {}, tt(meta.key)));

    grid.append(el("div", { class: "qc-row" }, copyBtn, ta));
  }
  container.append(grid);

  const notice = el("div", { class: "qc-notice", role: "status", "aria-live": "polite" });
  container.append(notice);

  const matchBox = el("div", { class: "qc-rva" });
  const matchHead = el("div", { class: "qc-rva-title" }, msym("sync_alt"), el("span", {}, tt("ui.qc.fourWay.matchTitle")));
  const matchBody = el("div", { class: "qc-grid" });
  matchBox.append(matchHead, matchBody);
  container.append(matchBox);

  function renderMetricsAndMatches(res, errMsg = "") {
    byteMetric.textContent = `${tt("ui.qc.fourWay.bytesLabel")}: ${res.byteLen} B`;
    bitMetric.textContent = `${tt("ui.qc.fourWay.bitsLabel")}: ${res.bitLen} bit`;
    utf8Badge.textContent = res.isValidUtf8 ? `✓ ${tt("ui.qc.fourWay.utf8StatusOk")}` : `! ${tt("ui.qc.fourWay.utf8StatusRaw")}`;

    if (errMsg) {
      notice.textContent = `! ${errMsg}`;
      notice.classList.add("qc-warn");
    } else if (res.warning) {
      notice.textContent = `! ${res.warning}`;
      notice.classList.add("qc-warn");
    } else {
      notice.textContent = res.byteLen === 0 ? tt("ui.qc.fourWay.hintEmpty") : "";
      notice.classList.remove("qc-warn");
    }

    const hint = matchAlgorithmsByByteLength(res.byteLen);
    matchBody.innerHTML = "";
    if (!hint.totalMatches) {
      matchBody.append(el("div", { class: "qc-hint" }, tt("ui.qc.fourWay.matchNone")));
      return;
    }

    for (const grp of GROUP_ORDER) {
      const items = hint.groups[grp] || [];
      if (!items.length) continue;
      matchBody.append(el("div", {
        style: "font-size:var(--fs-sm);font-weight:600;color:var(--primary);margin-top:var(--sp-2);",
      }, tt(`ui.qc.fourWay.group.${grp}`)));

      for (const item of items) {
        const badges = [];
        if (item.isGm) {
          badges.push(el("span", {
            class: "qc-chip active",
            style: "min-height:auto;padding:1px 8px;font-size:var(--fs-xs);",
          }, tt("ui.qc.fourWay.gmBadge")));
        }
        if (item.broken) {
          badges.push(el("span", {
            class: "qc-chip",
            style: "min-height:auto;padding:1px 8px;font-size:var(--fs-xs);border-color:var(--error);color:var(--error);",
          }, tt("ui.qc.fourWay.brokenBadge")));
        }

        const strengthText = `${tt("ui.qc.fourWay.colOutputBits")}: ${item.outputOrKeyBits} bit | ${tt("ui.qc.fourWay.colSecurityBits")}: ${item.securityStrengthBits} bit`;
        const card = el("div", {
          style: "display:flex;flex-direction:column;gap:4px;padding:var(--sp-2) var(--sp-3);border:0;border-bottom:1px solid var(--line-subtle);background:transparent;",
        },
          el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-weight:600;color:var(--on-surface);" },
            el("span", {}, item.name),
            ...badges,
            el("span", { style: "margin-inline-start:auto;font-size:var(--fs-xs);color:var(--on-surface-var);" }, item.standard),
          ),
          el("div", { class: "mono", style: "font-size:var(--fs-xs);color:var(--on-surface);" }, strengthText),
          el("div", { class: "qc-hint" }, item.note),
        );
        matchBody.append(card);
      }
    }
  }

  function onEdit(fromFmt, rawVal) {
    STATE.sourceFormat = fromFmt;
    STATE.values[fromFmt] = rawVal;
    try {
      const res = convertFourEncodings(rawVal, fromFmt);
      STATE.lastValid = res;
      const next = {
        utf8: res.isValidUtf8 ? res.utf8 : res.utf8Escaped,
        hex: res.hex,
        base64: res.base64,
        bin8: res.bin8,
      };
      for (const id of Object.keys(inputs)) {
        if (id === fromFmt) continue; // 跳过当前有焦点的框，绝不打断输入光标
        STATE.values[id] = next[id];
        inputs[id].value = next[id];
      }
      renderMetricsAndMatches(res);
    } catch (err) {
      // 半成品或非法输入：保留当前文本框原值，不清空、不跳光标，仅显示内联提示
      renderMetricsAndMatches(STATE.lastValid, err && err.message ? err.message : String(err));
    }
  }

  renderMetricsAndMatches(STATE.lastValid);
}
