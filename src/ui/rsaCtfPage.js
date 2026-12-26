import { uiServices } from "../engine/uiServices.js";
/*
 * rsaCtfPage.js — Unified Interactive RSA CTF & Smart Audit Workbench UI (Normal M3/Telegram shell).
 *
 * Powers BOTH:
 *   1. Standalone route #/op/rsaCtfWorkbench (renderRsaCtfPage)
 *   2. Embedded RSA tab inside #/gm?section=audit and #/audit (mountUnifiedRsaWorkbench)
 *
 * Combines:
 *   - Free-paste smart auto-extraction (Python scripts, symbolic expressions like n = p*q,
 *     multi-line wrapped integers, markdown fences, JSON, multi-group n1/e1/c1, PEM/DER/JWK)
 *   - 2-way synced structured editable RSA parameter grid (n, e, c, p, q, d, dp, dq, phi, m, s_fault, hint)
 *   - Multi-file PEM/DER key & binary ciphertext drag-and-drop loaders
 *   - 26-attack pure-JS offline RsaCtfTool orchestrator with live readiness chips & per-attack run
 *   - RFC 8017 PKCS#1 / RFC 5208 PKCS#8 private key PEM export + structured recovered cards
 *
 * Strictly zero network requests, zero glassmorphism, zero emoji.
 */

import { icon as iconSvg } from "./icons.js";
import { enterSurface, animateFeedback } from "./expressiveMotion.js";
import { attachTextContextMenu } from "./textContextMenu.js";
import { writeClipboardText } from "./clipboard.js";
import { downloadBytes, fmtByteSize } from "./download.js";
import { getOp } from "../engine/domains/registry.js";
import { special as specialBridge } from "../engine/views.js";
import {
  RSA_CTF_ATTACK_CATALOG,
  RSA_CTF_PRESETS,
  parseCryptoParams,
  recommendWorkbenchAttacks,
  runRsaCtfWorkbench,
  formatRsaCtfReport,
} from "../engine/domains/gm.js";

const STYLE_ID = "rsactf-page-styles";
const TE = new TextEncoder();

let _activeCleanup = null;

function ensureStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const link = document.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = new URL("./rsaCtfPage.css", import.meta.url).href;
  document.head.append(link);
}

function isZhLocale() {
  try {
    if (typeof window !== "undefined" && typeof uiServices.isCnBase === "function") {
      return !!uiServices.isCnBase();
    }
    const lang = typeof document !== "undefined" ? (document.documentElement.getAttribute("lang") || "") : "";
    if (lang) return /^(zh|bo|ug|za|mn)/i.test(lang);
  } catch { /* ignore */ }
  return true;
}

function L(zh, en) {
  return isZhLocale() ? zh : en;
}

function msym(name) {
  const s = document.createElement("span");
  s.className = "msym";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = iconSvg(name);
  return s;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

const GROUP_LABELS = {
  direct: ["直解与故障签名 (3)", "Direct & Fault (3)"],
  multi: ["多公钥 / 多密文联合 (5)", "Multi-Key / Multi-Cipher (5)"],
  factor: ["RsaCtfTool 因子分解矩阵 (8)", "Factorization Matrix (8)"],
  exponent: ["指数、私钥与 ROCA 泄露 (7)", "Exponent & Key Leaks (7)"],
  lattice: ["Coppersmith 格基小根 (3)", "Coppersmith Lattice (3)"],
};

const FAST_ATTACK_IDS = new Set([
  "param_advisory", "known_secret_decrypt", "bellcore_crt_fault",
  "batch_gcd", "common_modulus", "hastad_broadcast", "linear_pad_diff", "franklin_reiter",
  "small_q", "novelty_mersenne_primes", "fermat", "pollard_pm1", "small_e",
  "prime_power_gcd_phi", "dp_dq_leak", "wiener", "roca_fingerprint",
]);

function statusText(status) {
  const s = String(status || "").toLowerCase();
  if (s === "verified_recovered") return L("已恢复并验算", "Recovered");
  if (s === "heuristic_warn") return L("启发命中", "Heuristic");
  if (s === "not_found_in_budget") return L("预算内未命中", "Not Found");
  if (s === "skipped_recovered") return L("已恢复跳过", "Skipped");
  if (s === "cancelled") return L("已取消", "Cancelled");
  if (s === "not_applicable") return L("不适用", "N/A");
  return s || "-";
}

function emptyGroup() {
  return { n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", m: "", s_fault: "", s_valid: "", hint: "" };
}

function measureValueBadge(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const clean = s.replace(/[\s_,]/g, "");
    if (/^0[xX][0-9a-fA-F]+$/.test(clean)) {
      const bi = BigInt(clean);
      const bits = bi === 0n ? 0 : bi.toString(2).length;
      return `${Math.ceil(bits / 8)} B · ${bits} bit`;
    }
    if (/^\d+$/.test(clean)) {
      const bi = BigInt(clean);
      const bits = bi === 0n ? 0 : bi.toString(2).length;
      return `${Math.ceil(bits / 8)} B · ${bits} bit`;
    }
    if (/[+\-*/%^()]/.test(s) && /[a-zA-Z]/.test(s)) {
      return L("符号表达式", "Expr");
    }
  } catch { /* ignore */ }
  const bytes = TE.encode(s).length;
  return `${bytes} B`;
}

function cleanSmartPaste(raw) {
  return String(raw || "")
    .replace(/^\s*```[^\r\n]*$/gm, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

function serializeGroupsToPaste(groups, existingRaw = "") {
  const lines = [];
  const multi = groups.length > 1;
  // Preserve PEM blocks if any existed in raw paste
  const pemBlocks = String(existingRaw || "").match(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g);
  if (pemBlocks) lines.push(...pemBlocks);
  groups.forEach((g, idx) => {
    const sfx = multi ? String(idx + 1) : "";
    for (const k of ["n", "e", "c", "p", "q", "d", "dp", "dq", "phi", "m", "s_fault", "s_valid", "hint"]) {
      const val = String(g[k] || "").trim();
      if (!val) continue;
      const key = (k === "m" || k === "s_fault" || k === "s_valid" || k === "hint") && !multi ? k : `${k}${sfx}`;
      lines.push(`${key} = ${val}`);
    }
  });
  return lines.join("\n");
}

function parseRawIntoGroups(rawText) {
  const parsed = parseCryptoParams(rawText || "");
  const v = parsed.vars || {};
  const faultMatch = (re) => {
    const m = re.exec(String(rawText || ""));
    return m ? m[1].trim() : "";
  };
  const sFault = v.sFault !== undefined ? v.sFault.toString() : faultMatch(/(?:^|[\s,;{])(?:s_fault|sig_fault|sfault|sig2|s_bad|fault_sig)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  const sValid = v.sValid !== undefined ? v.sValid.toString() : faultMatch(/(?:^|[\s,;{])(?:s_valid|sig_valid|s_ok|sig_ok|sig1|s_good)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  const mFault = v.m !== undefined ? v.m.toString() : faultMatch(/(?:^|[\s,;{])(?:m|msg|message|m_int)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  const hintRaw = v.hint !== undefined ? String(v.hint) : faultMatch(/(?:^|\n)\s*hint\s*[:=]\s*([^\n]+)/im);

  if (parsed.groups && parsed.groups.length) {
    return parsed.groups.map((g, idx) => ({
      n: g.n !== undefined ? g.n.toString() : "",
      e: g.e !== undefined ? g.e.toString() : "",
      c: g.c !== undefined ? g.c.toString() : "",
      p: g.p !== undefined ? g.p.toString() : "",
      q: g.q !== undefined ? g.q.toString() : "",
      d: g.d !== undefined ? g.d.toString() : "",
      dp: g.dp !== undefined ? g.dp.toString() : "",
      dq: g.dq !== undefined ? g.dq.toString() : "",
      phi: g.phi !== undefined ? g.phi.toString() : "",
      m: g.m !== undefined ? g.m.toString() : (idx === 0 ? mFault : ""),
      s_fault: idx === 0 ? sFault : "",
      s_valid: idx === 0 ? sValid : "",
      hint: g.hint !== undefined ? String(g.hint) : (idx === 0 ? (parsed.vars?.hint ? String(parsed.vars.hint) : hintRaw) : ""),
    }));
  }
  return [emptyGroup()];
}

export function disposeRsaCtfPage() {
  if (_activeCleanup) {
    try { _activeCleanup(); } catch { /* ignore */ }
    _activeCleanup = null;
  }
}

/**
 * Mount the unified RSA CTF & Smart Audit workbench into any container.
 * Used both standalone (#/op/rsaCtfWorkbench) and embedded (#/gm?section=audit RSA tab).
 */
export function mountUnifiedRsaWorkbench(host, options = {}) {
  if (!host) return null;
  ensureStyles();

  const embedded = Boolean(options.embedded);
  const pending = embedded ? null : specialBridge.takePendingRsaCtf();
  const initialText = pending?.text || options.initialInput || "";

  const state = {
    text: initialText,
    groups: initialText ? parseRawIntoGroups(initialText) : [emptyGroup()],
    keyFiles: Array.isArray(pending?.keyFiles) ? [...pending.keyFiles] : [],
    cipherFiles: Array.isArray(pending?.cipherFiles) ? [...pending.cipherFiles] : [],
    selectedAttacks: new Set(RSA_CTF_ATTACK_CATALOG.map((a) => a.id)),
    activePresetId: "",
    maxMs: 8000,
    running: false,
    controller: null,
    timer: 0,
    lastRes: null,
  };

  let syncingFromForm = false;
  let syncingFromText = false;
  let parseTimer = 0;

  const zh = isZhLocale();
  const root = el("div", { class: embedded ? "rsactf-unified is-embedded" : "rsactf-unified" });

  const sendHome = (val) => {
    if (typeof options.onSendToHome === "function") options.onSendToHome(String(val));
    else if (typeof window !== "undefined") window.location.hash = String(val).length <= 1200 ? `#/?input=${encodeURIComponent(String(val))}` : "#/home";
  };
  const sendOp = (val, opId, trigger) => {
    if (typeof options.onSendToOp === "function") options.onSendToOp(String(val), opId || "", trigger);
    else if (typeof window !== "undefined" && opId) window.location.hash = `#/op/${encodeURIComponent(opId)}`;
  };

  // ---- Header (standalone mode) ----
  if (!embedded) {
    root.append(el("div", { class: "rsactf-hero" },
      el("div", { class: "rsactf-hero-main" },
        el("h1", { class: "rsactf-hero-title" }, msym("vpn_key"), el("span", {}, L("RSA CTF 攻击与智能诊断工作台", "RSA CTF & Smart Audit Workbench"))),
        el("p", { class: "rsactf-hero-sub" }, L(
          "融合自由粘贴自动抽参（支持 Python 表达式如 n = p*q 与多行大整数）、结构化多组参数格、多 PEM/密文文件导入、26 类 RsaCtfTool 离线纯 JS 攻击编排与 RFC 8017 私钥 PEM 导出。全程本地零联网。",
          "Unified offline RSA workbench: smart paste (incl. Python expressions like n = p*q & multiline ints), 2-way synced structured grid, multi-file PEM/DER/ciphertext loader, 26 pure-JS RsaCtfTool attacks, and RFC 8017 PEM export.",
        )),
      ),
      el("span", { class: "rsactf-badge sync" }, msym("sync"), el("span", {}, L("双向同步已开启", "2-Way Sync Active"))),
    ));
  }

  // ---- Left Card: Smart Paste, Multi-File Dropzone, 10 Verified Presets ----
  const pasteBadge = el("span", { class: "rsactf-badge" });
  const pasteTa = el("textarea", {
    class: "rsactf-ta",
    id: "rsaCtfPasteInput",
    spellcheck: "false",
    placeholder: L(
      "粘贴 Python 题面（支持 p/q/n = p*q/0x10001/跨行大整数/``` 代码块）、key = value、JSON、多组 n1/e1/c1 或 PEM/DER 公私钥证书…",
      "Paste Python scripts (supports n = p*q, 0x10001, wrapped multiline ints, markdown fences), key=value, JSON, multi-group n1/e1/c1, or PEM/DER keys…",
    ),
  });
  pasteTa.value = state.text;

  const updatePasteBadge = () => {
    const b = TE.encode(pasteTa.value || "").length;
    pasteBadge.textContent = b ? `${b} B · ${b * 8} bit` : "";
    pasteBadge.hidden = !b;
  };
  updatePasteBadge();

  const keyFileInput = el("input", { type: "file", multiple: true, hidden: true, accept: ".pem,.pub,.der,.crt,.cer,.key,.txt,.json" });
  const cipherFileInput = el("input", { type: "file", multiple: true, hidden: true, accept: ".enc,.bin,.cip,.cipher,.dat,.txt,.hex,.b64" });
  const fileChipsRow = el("div", { class: "rsactf-row" });
  const presetWrap = el("div", { class: "rsactf-row" });

  function renderFileChips() {
    fileChipsRow.replaceChildren();
    state.keyFiles.forEach((f, idx) => {
      fileChipsRow.append(el("span", { class: "rsactf-chip" },
        msym("vpn_key"),
        el("span", {}, `${f.name} (${fmtByteSize(f.bytes.length)})`),
        el("button", { type: "button", title: L("移除", "Remove"), onclick: () => { state.keyFiles.splice(idx, 1); renderFileChips(); refreshReadiness(); } }, "×"),
      ));
    });
    state.cipherFiles.forEach((f, idx) => {
      fileChipsRow.append(el("span", { class: "rsactf-chip" },
        msym("lock"),
        el("span", {}, `${f.name} (${fmtByteSize(f.bytes.length)})`),
        el("button", { type: "button", title: L("移除", "Remove"), onclick: () => { state.cipherFiles.splice(idx, 1); renderFileChips(); refreshReadiness(); } }, "×"),
      ));
    });
    fileChipsRow.hidden = !state.keyFiles.length && !state.cipherFiles.length;
  }

  async function addFiles(fileList, role) {
    for (const f of Array.from(fileList || [])) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const entry = { name: f.name, bytes, text };
      if (role === "key") state.keyFiles.push(entry);
      else state.cipherFiles.push(entry);
    }
    renderFileChips();
    refreshReadiness();
  }

  keyFileInput.addEventListener("change", () => { addFiles(keyFileInput.files, "key"); keyFileInput.value = ""; });
  cipherFileInput.addEventListener("change", () => { addFiles(cipherFileInput.files, "cipher"); cipherFileInput.value = ""; });

  const leftCard = el("section", { class: "rsactf-card" },
    el("div", { class: "rsactf-head" },
      el("h2", { class: "rsactf-title" }, msym("content_paste"), el("span", {}, L("自由粘贴与自动抽参", "Smart Paste & Auto-Extract"))),
      pasteBadge,
    ),
    pasteTa,
    el("div", { class: "rsactf-row" },
      el("button", { type: "button", class: "rsactf-btn sm", onclick: () => applySmartParseToForm() }, msym("sync_alt"), el("span", {}, L("解析到表单", "Parse to Grid"))),
      el("button", {
        type: "button",
        class: "rsactf-btn sm",
        onclick: () => {
          pasteTa.value = cleanSmartPaste(pasteTa.value);
          state.text = pasteTa.value;
          updatePasteBadge();
          applySmartParseToForm();
        },
      }, msym("delete_sweep"), el("span", {}, L("清空格和换行", "Clean Input"))),
      el("button", { type: "button", class: "rsactf-btn sm tonal", onclick: () => keyFileInput.click() }, msym("upload"), el("span", {}, L("导入公钥/证书", "Load Keys"))),
      keyFileInput,
      el("button", { type: "button", class: "rsactf-btn sm", onclick: () => cipherFileInput.click() }, msym("upload"), el("span", {}, L("导入密文文件", "Load Cipher"))),
      cipherFileInput,
      el("button", {
        type: "button",
        class: "rsactf-btn sm",
        onclick: () => {
          state.text = "";
          pasteTa.value = "";
          state.groups = [emptyGroup()];
          state.keyFiles = [];
          state.cipherFiles = [];
          state.activePresetId = "";
          state.lastRes = null;
          updatePasteBadge();
          renderFileChips();
          renderPresets();
          renderStructuredGroups();
          refreshReadiness();
          renderOutcome(null);
          setStatus("");
        },
      }, msym("delete"), el("span", {}, L("清空全部", "Clear All"))),
    ),
    fileChipsRow,
    el("div", { style: "display:flex;flex-direction:column;gap:6px;" },
      el("span", { class: "rsactf-sub" }, L("内置一键演练示例（点选即填入表单并直接攻破）：", "Built-in verified examples (click to fill & attack):")),
      presetWrap,
    ),
  );

  leftCard.addEventListener("dragover", (e) => { e.preventDefault(); leftCard.classList.add("dragover"); });
  leftCard.addEventListener("dragleave", () => leftCard.classList.remove("dragover"));
  leftCard.addEventListener("drop", async (e) => {
    e.preventDefault();
    leftCard.classList.remove("dragover");
    const files = Array.from(e.dataTransfer?.files || []);
    const keys = files.filter((f) => /\.(pem|pub|der|crt|cer|key|jwk)$/i.test(f.name));
    const cips = files.filter((f) => !keys.includes(f));
    if (keys.length) await addFiles(keys, "key");
    if (cips.length) await addFiles(cips, "cipher");
  });

  // ---- Right Card: 2-Way Synced Structured Editable Parameter Grid ----
  const groupsHost = el("div", { class: "rsactf-groups" });
  const addGroupBtn = el("button", {
    type: "button",
    class: "rsactf-btn sm tonal",
    onclick: () => {
      state.groups.push(emptyGroup());
      renderStructuredGroups();
      if (groupsHost.lastElementChild) enterSurface(groupsHost.lastElementChild, 6, { duration: 150 });
      syncFormToPaste();
    },
  }, msym("add"), el("span", {}, L("添加 RSA 参数组", "Add RSA Group")));

  const rightCard = el("section", { class: "rsactf-card" },
    el("div", { class: "rsactf-head" },
      el("h2", { class: "rsactf-title" }, msym("grid_view"), el("span", {}, L("结构化 RSA 参数格", "Structured RSA Parameters"))),
      addGroupBtn,
    ),
    groupsHost,
  );

  function syncFormToPaste() {
    if (syncingFromText) return;
    if (typeof document !== "undefined" && document.activeElement === pasteTa) {
      refreshReadiness();
      return;
    }
    syncingFromForm = true;
    const text = serializeGroupsToPaste(state.groups, state.text);
    state.text = text;
    pasteTa.value = text;
    updatePasteBadge();
    syncingFromForm = false;
    refreshReadiness();
  }

  function applySmartParseToForm() {
    if (syncingFromForm) return;
    syncingFromText = true;
    try {
      state.groups = parseRawIntoGroups(pasteTa.value);
      renderStructuredGroups();
      refreshReadiness();
    } finally {
      syncingFromText = false;
    }
  }

  attachTextContextMenu(pasteTa, {
    onChange: () => {
      state.text = pasteTa.value;
      state.activePresetId = "";
      updatePasteBadge();
      applySmartParseToForm();
    },
  });
  pasteTa.addEventListener("input", () => {
    if (syncingFromForm) return;
    state.text = pasteTa.value;
    state.activePresetId = "";
    updatePasteBadge();
    renderPresets();
    clearTimeout(parseTimer);
    parseTimer = setTimeout(() => applySmartParseToForm(), 200);
  });

  function makeFieldControl(group, key, label, placeholder, { multiline = false, full = false } = {}) {
    const badge = el("span", { class: "rsactf-badge" });
    const updateBadge = (v) => {
      const m = measureValueBadge(v);
      badge.textContent = m;
      badge.hidden = !m;
    };
    updateBadge(group[key]);
    const ctrl = multiline
      ? el("textarea", { class: "rsactf-field-ta", placeholder, spellcheck: "false" })
      : el("input", { type: "text", class: "rsactf-field-input", placeholder, spellcheck: "false" });
    ctrl.value = group[key] ?? "";
    const onEdit = () => {
      group[key] = ctrl.value;
      updateBadge(ctrl.value);
      syncFormToPaste();
    };
    ctrl.addEventListener("input", onEdit);
    attachTextContextMenu(ctrl, { onChange: onEdit });
    return el("div", { class: "rsactf-field" + (full ? " full" : "") },
      el("div", { class: "rsactf-field-top" }, el("span", {}, label), badge),
      ctrl,
    );
  }

  function renderStructuredGroups() {
    groupsHost.replaceChildren();
    state.groups.forEach((g, idx) => {
      const hasAdv = Boolean(g.d || g.dp || g.dq || g.phi || g.m || g.s_fault || g.s_valid || g.hint);
      const box = el("div", { class: "rsactf-group-box" },
        el("div", { class: "rsactf-group-head" },
          el("span", { class: "rsactf-group-title" }, `${L("组", "Group")} #${idx + 1}`),
          state.groups.length > 1
            ? el("button", {
                type: "button",
                class: "rsactf-btn sm",
                onclick: () => {
                  state.groups.splice(idx, 1);
                  renderStructuredGroups();
                  syncFormToPaste();
                },
              }, L("移除", "Remove"))
            : null,
        ),
        el("div", { class: "rsactf-fields-grid" },
          makeFieldControl(g, "n", "n", L("模数 n（支持十进制 / 0x / Base64 / 符号式 p*q）", "Modulus n (dec / 0x / b64 / expr p*q)"), { multiline: true, full: true }),
          makeFieldControl(g, "e", "e", "65537 / 0x10001"),
          makeFieldControl(g, "c", "c", L("密文 c（十进制或 0x）", "Ciphertext c (dec or 0x)"), { multiline: true }),
          makeFieldControl(g, "p", "p", L("素因子 p（可选）", "Prime p (optional)"), { multiline: true }),
          makeFieldControl(g, "q", "q", L("素因子 q（可选）", "Prime q (optional)"), { multiline: true }),
        ),
        el("details", { class: "rsactf-adv-det", open: hasAdv },
          el("summary", {}, msym("tune"), el("span", {}, L("更多私钥 / CRT / 故障签名 / Hint 参数 (d, dp, dq, φ, m, s_fault, hint)", "Private / CRT / Fault / Hint fields (d, dp, dq, φ, m, s_fault, hint)"))),
          el("div", { class: "rsactf-fields-grid" },
            makeFieldControl(g, "d", "d", L("私钥指数 d", "Private d")),
            makeFieldControl(g, "phi", "φ(n)", L("欧拉函数 phi", "Euler phi")),
            makeFieldControl(g, "dp", "dp", "d mod (p-1)"),
            makeFieldControl(g, "dq", "dq", "d mod (q-1)"),
            makeFieldControl(g, "m", "m", L("Bellcore 原始消息整数 m", "Bellcore msg int m")),
            makeFieldControl(g, "s_fault", "s_fault", L("Bellcore 故障签名", "Bellcore fault sig")),
            makeFieldControl(g, "hint", "hint", "delta=..., prefix=..., known_msb=...", { full: true }),
          ),
        ),
      );
      groupsHost.append(box);
    });
  }

  function renderPresets() {
    presetWrap.replaceChildren();
    for (const preset of RSA_CTF_PRESETS) {
      presetWrap.append(el("button", {
        type: "button",
        class: "rsactf-btn sm" + (state.activePresetId === preset.id ? " active" : ""),
        onclick: () => {
          state.activePresetId = preset.id;
          state.text = preset.raw;
          pasteTa.value = preset.raw;
          state.keyFiles = [];
          state.cipherFiles = [];
          updatePasteBadge();
          renderFileChips();
          renderPresets();
          applySmartParseToForm();
          executeWorkbench();
        },
      }, msym("bolt"), el("span", {}, zh ? preset.labelZh : preset.labelEn)));
    }
  }

  // ---- Middle Band: Live Readiness + Collapsible 26-Attack Catalog + Centered Run Bar ----
  const parseSummaryBadge = el("span", { class: "rsactf-badge" });
  const readinessRow = el("div", { class: "rsactf-row" });
  const readinessCard = el("section", { class: "rsactf-card" },
    el("div", { class: "rsactf-head" },
      el("h3", { class: "rsactf-title" }, msym("bolt"), el("span", {}, L("实时攻击点预检（点击任意芯片直接单项执行）", "Live Attack Readiness (click any chip to run)"))),
      parseSummaryBadge,
    ),
    readinessRow,
  );

  const budgetSel = el("select", { class: "rsactf-select", "aria-label": L("总时间预算", "Time Budget") },
    el("option", { value: "3000" }, L("3 秒（极速筛查）", "3s (Fast)")),
    el("option", { value: "8000", selected: true }, L("8 秒（标准均衡）", "8s (Balanced)")),
    el("option", { value: "20000" }, L("20 秒（深度分解）", "20s (Deep)")),
    el("option", { value: "60000" }, L("60 秒（极限预算）", "60s (Max)")),
  );
  budgetSel.addEventListener("change", () => { state.maxMs = Number(budgetSel.value) || 8000; });

  const selectedCountBadge = el("span", { class: "rsactf-badge" });
  const atkHost = el("div", { class: "rsactf-groups-grid" });

  function renderAttackSelectors() {
    atkHost.replaceChildren();
    selectedCountBadge.textContent = L(`已选 ${state.selectedAttacks.size} / ${RSA_CTF_ATTACK_CATALOG.length} 项`, `${state.selectedAttacks.size} / ${RSA_CTF_ATTACK_CATALOG.length} selected`);
    for (const [groupId, labels] of Object.entries(GROUP_LABELS)) {
      const items = RSA_CTF_ATTACK_CATALOG.filter((a) => a.group === groupId);
      const det = el("details", { class: "rsactf-group-det", open: true },
        el("summary", {}, zh ? labels[0] : labels[1]),
      );
      const list = el("div", { class: "rsactf-atk-list" });
      for (const atk of items) {
        const chk = el("input", {
          type: "checkbox",
          checked: state.selectedAttacks.has(atk.id),
          onchange: () => {
            if (chk.checked) state.selectedAttacks.add(atk.id);
            else state.selectedAttacks.delete(atk.id);
            selectedCountBadge.textContent = L(`已选 ${state.selectedAttacks.size} / ${RSA_CTF_ATTACK_CATALOG.length} 项`, `${state.selectedAttacks.size} / ${RSA_CTF_ATTACK_CATALOG.length} selected`);
          },
        });
        list.append(el("div", { class: "rsactf-atk-item" },
          el("label", {}, chk, el("span", {}, zh ? atk.nameZh : atk.nameEn)),
          el("button", {
            type: "button",
            class: "rsactf-btn sm",
            title: L("仅执行此单项攻击", "Run only this attack"),
            onclick: () => executeWorkbench([atk.id], zh ? atk.nameZh : atk.nameEn),
          }, L("单跑", "Run")),
        ));
      }
      det.append(list);
      atkHost.append(det);
    }
  }

  const catalogDet = el("details", { class: "rsactf-catalog-det", open: !embedded },
    el("summary", {},
      el("span", { class: "rsactf-title" }, msym("tune"), el("span", {}, L("RsaCtfTool 26 项攻击向量开关与时间预算", "RsaCtfTool 26-Attack Catalog & Budget"))),
      el("span", { class: "rsactf-row" }, selectedCountBadge),
    ),
    el("div", { class: "rsactf-catalog-body" },
      el("div", { class: "rsactf-row" },
        el("span", { class: "rsactf-sub" }, L("时间预算：", "Budget:")),
        budgetSel,
        el("button", { type: "button", class: "rsactf-btn sm", onclick: () => { state.selectedAttacks = new Set(RSA_CTF_ATTACK_CATALOG.map((a) => a.id)); renderAttackSelectors(); } }, L("全选 26 项", "Select All")),
        el("button", { type: "button", class: "rsactf-btn sm", onclick: () => { state.selectedAttacks = new Set(FAST_ATTACK_IDS); renderAttackSelectors(); } }, L("仅快攻", "Fast Only")),
        el("button", { type: "button", class: "rsactf-btn sm", onclick: () => { state.selectedAttacks.clear(); renderAttackSelectors(); } }, L("全取消", "Clear")),
      ),
      atkHost,
    ),
  );

  const runBtn = el("button", { type: "button", class: "rsactf-run-btn", onclick: () => onRunOrCancel() });
  const statusEl = el("span", { class: "rsactf-status", role: "status", "aria-live": "polite", hidden: true });
  const setStatus = (txt) => {
    const s = String(txt || "").trim();
    statusEl.textContent = s;
    statusEl.hidden = !s;
    if (s) animateFeedback(statusEl);
  };
  const updateRunBtn = () => {
    runBtn.classList.toggle("is-cancel", state.running);
    runBtn.replaceChildren(
      msym(state.running ? "stop" : "bolt"),
      el("span", {}, state.running ? L("取消攻击", "Cancel") : L("开始 RSA 智能攻破", "Run RSA Attack Orchestrator")),
    );
  };
  updateRunBtn();

  const runBar = el("div", { class: "rsactf-run-bar" }, runBtn, statusEl);
  const resultHost = el("div", { style: "display:flex;flex-direction:column;gap:12px;" });

  function buildPayload() {
    const text = String(state.text || "").trim() || serializeGroupsToPaste(state.groups, state.text);
    return { text, keyFiles: state.keyFiles, cipherFiles: state.cipherFiles };
  }

  function refreshReadiness() {
    readinessRow.replaceChildren();
    try {
      const rec = recommendWorkbenchAttacks(buildPayload());
      parseSummaryBadge.textContent = L(
        `已解析 ${rec.groups.length} 组 · ${rec.sourceFiles.length} 个文件`,
        `${rec.groups.length} group(s) · ${rec.sourceFiles.length} file(s)`,
      );
      const runnable = rec.attacks.filter((a) => a.readiness !== "missing_param");
      if (!runnable.length) {
        readinessRow.append(el("span", { class: "rsactf-sub" }, L("粘贴参数、手动填入右侧参数格、拖入 PEM/密文文件或点击内置示例即可触发攻击。", "Paste params, fill the structured grid, drop PEM/cipher files, or pick an example to trigger attacks.")));
        return;
      }
      for (const a of runnable.slice(0, 12)) {
        readinessRow.append(el("button", {
          type: "button",
          class: "rsactf-rchip",
          "data-state": a.readiness,
          title: a.reason || "",
          onclick: () => executeWorkbench([a.id], zh ? a.nameZh : a.nameEn),
        }, msym(a.readiness === "high_hit" ? "bolt" : "check_circle"), el("span", {}, zh ? a.nameZh : a.nameEn)));
      }
    } catch {
      parseSummaryBadge.textContent = "";
    }
  }

  function renderCopyBtn(value, label) {
    const btn = el("button", {
      type: "button",
      class: "rsactf-btn sm",
      onclick: async () => {
        try {
          await writeClipboardText(String(value));
          const lbl = btn.querySelector("span:last-child");
          if (lbl) lbl.textContent = L("已复制", "Copied");
          setTimeout(() => { if (btn.isConnected && lbl) lbl.textContent = label; }, 1400);
        } catch { /* ignore */ }
      },
    }, msym("content_copy"), el("span", {}, label));
    return btn;
  }

  function renderOutcome(res) {
    resultHost.replaceChildren();
    if (!res) {
      resultHost.append(el("section", { class: "rsactf-card" },
        el("h3", { class: "rsactf-title" }, msym("description"), el("span", {}, L("提取与恢复结果", "Recovered Secrets & Diagnostics"))),
        el("p", { class: "rsactf-sub" }, L("点击「开始 RSA 智能攻破」、任意预检芯片或内置示例，恢复出的明文、私钥参数与 PKCS#1/PKCS#8 PEM 将直接展示于此。", "Run the orchestrator, click any readiness chip, or pick an example to see recovered plaintext, factors, and PEM exports here.")),
      ));
      return;
    }

    const rec = res.recovered || {};
    const recItems = [];
    for (const pt of rec.plaintexts || []) {
      const pfx = rec.plaintexts.length > 1 ? `[#${pt.groupIndex + 1}] ` : "";
      if (pt.flags?.length) recItems.push({ label: `${pfx}Flag`, value: pt.flags.join(", "), bytes: pt.bytes });
      if (pt.utf8 !== undefined) recItems.push({ label: `${pfx}${L("恢复明文 (UTF-8)", "Plaintext (UTF-8)")}`, value: pt.utf8, bytes: pt.bytes });
      else if (pt.ascii !== undefined) recItems.push({ label: `${pfx}${L("恢复明文 (ASCII)", "Plaintext (ASCII)")}`, value: pt.ascii, bytes: pt.bytes });
      recItems.push({ label: `${pfx}m (Hex)`, value: `0x${pt.mHex}`, bytes: pt.bytes });
    }
    if (rec.p !== undefined) recItems.push({ label: "p", value: rec.p.toString() });
    if (rec.q !== undefined) recItems.push({ label: "q", value: rec.q.toString() });
    if (rec.factors?.length > 2) recItems.push({ label: `factors (${rec.factors.length})`, value: rec.factors.map(String).join(" × ") });
    if (rec.d !== undefined) recItems.push({ label: "d", value: rec.d.toString() });
    if (rec.phi !== undefined) recItems.push({ label: "φ(n)", value: rec.phi.toString() });

    const recCard = el("section", { class: "rsactf-card" },
      el("div", { class: "rsactf-head" },
        el("h3", { class: "rsactf-title" }, msym("verified_user"), el("span", {}, L("已验证恢复结果", "Verified Recovered Secrets"))),
        el("div", { class: "rsactf-row" },
          renderCopyBtn(formatRsaCtfReport(res, false), L("复制完整报告", "Copy Report")),
          el("button", {
            type: "button",
            class: "rsactf-btn sm",
            onclick: () => downloadBytes(TE.encode(formatRsaCtfReport(res, false)), "rsactf-report.txt", "text/plain;charset=utf-8"),
          }, msym("download"), el("span", {}, L("导出报告 TXT", "Export TXT"))),
        ),
      ),
      el("p", { class: "rsactf-sub" }, res.summary || ""),
    );

    if (recItems.length) {
      const list = el("div", { class: "rsactf-rec-list" });
      for (const it of recItems) {
        list.append(el("div", { class: "rsactf-rec-item" },
          el("div", { class: "rsactf-rec-meta" },
            el("span", { class: "rsactf-rec-key" }, it.label),
            el("code", { class: "rsactf-rec-val" }, it.value),
          ),
          el("div", { class: "rsactf-row" },
            renderCopyBtn(it.value, L("复制", "Copy")),
            it.bytes
              ? el("button", {
                  type: "button",
                  class: "rsactf-btn sm",
                  onclick: () => downloadBytes(it.bytes, "recovered_plaintext.bin", "application/octet-stream"),
                }, msym("download"), el("span", {}, L("下载明文", "Download")))
              : null,
            el("button", { type: "button", class: "rsactf-btn sm", onclick: () => sendHome(it.value) }, msym("bolt"), el("span", {}, L("送入一把梭", "Magic"))),
            el("button", { type: "button", class: "rsactf-btn sm", onclick: (e) => sendOp(it.value, "", e.currentTarget) }, msym("swap_horiz"), el("span", {}, L("送入算子…", "Send Op…"))),
          ),
        ));
      }
      recCard.append(list);
    }

    const opIds = ["rsa", "rsaParams", "rsaWiener", "rsaBonehDurfee", "rsaCoppersmith"].filter((id) => getOp(id));
    if (opIds.length) {
      recCard.append(el("div", { class: "rsactf-row" },
        el("span", { class: "rsactf-sub" }, L("关联算子：", "Related Ops:")),
        ...opIds.map((id) => el("a", {
          class: "rsactf-btn sm",
          href: `#/op/${encodeURIComponent(id)}`,
          onclick: (e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
            if (typeof options.onSendToOp === "function") {
              e.preventDefault();
              sendOp(recItems[0]?.value || state.text || "", id, e.currentTarget);
            }
          },
        }, msym("chevron_right"), el("span", {}, getOp(id)?.name || id))),
      ));
    }
    resultHost.append(recCard);

    if (res.keyExports?.pkcs1Pem) {
      const pemCard = el("section", { class: "rsactf-card" },
        el("div", { class: "rsactf-head" },
          el("h3", { class: "rsactf-title" }, msym("key"), el("span", {}, L("恢复私钥 PEM（RFC 8017 PKCS#1 / PKCS#8）", "Recovered Private Key PEM (PKCS#1 / PKCS#8)"))),
          el("div", { class: "rsactf-row" },
            renderCopyBtn(res.keyExports.pkcs1Pem, L("复制 PKCS#1 PEM", "Copy PKCS#1")),
            res.keyExports.pkcs8Pem ? renderCopyBtn(res.keyExports.pkcs8Pem, L("复制 PKCS#8 PEM", "Copy PKCS#8")) : null,
            el("button", {
              type: "button",
              class: "rsactf-btn sm tonal",
              onclick: () => downloadBytes(TE.encode(res.keyExports.pkcs1Pem + "\n"), "recovered_rsa_private.pem", "application/x-pem-file"),
            }, msym("download"), el("span", {}, L("下载 .pem", "Download .pem"))),
          ),
        ),
        el("pre", { class: "rsactf-pem-pre" }, res.keyExports.pkcs1Pem),
      );
      resultHost.append(pemCard);
    }

    if (res.diagnostics?.length) {
      const tbody = el("tbody");
      for (const d of res.diagnostics) {
        const kind = d.status === "verified_recovered" ? "recovered" : d.status === "heuristic_warn" ? "warn" : "neutral";
        tbody.append(el("tr", {},
          el("td", {}, zh ? (d.nameZh || d.attackId) : (d.nameEn || d.attackId)),
          el("td", {}, d.groupIndices?.length ? d.groupIndices.map((i) => `#${i + 1}`).join(", ") : "-"),
          el("td", {}, el("span", { class: "rsactf-pill", "data-kind": kind }, statusText(d.status))),
          el("td", {}, `${d.elapsedMs ?? 0} ms`),
          el("td", {}, d.reason || "-"),
          el("td", {}, d.attackId !== "param_advisory"
            ? el("button", {
                type: "button",
                class: "rsactf-btn sm",
                onclick: () => executeWorkbench([d.attackId], zh ? d.nameZh : d.nameEn),
              }, L("单独复跑", "Run"))
            : "-"),
        ));
      }
      resultHost.append(el("section", { class: "rsactf-card" },
        el("h3", { class: "rsactf-title" }, msym("list_alt"), el("span", {}, L("攻击执行轨迹与数学依据", "Attack Trace & Mathematical Basis"))),
        el("div", { class: "rsactf-table-wrap" },
          el("table", { class: "rsactf-table" },
            el("thead", {},
              el("tr", {},
                el("th", {}, L("攻击向量", "Attack")),
                el("th", {}, L("组别", "Group")),
                el("th", {}, L("结论", "Status")),
                el("th", {}, L("耗时", "Time")),
                el("th", {}, L("数学依据", "Mathematical Basis")),
                el("th", {}, L("操作", "Action")),
              ),
            ),
            tbody,
          ),
        ),
      ));
    }
    enterSurface(resultHost, 4);
  }

  function stopRunning() {
    if (state.controller) {
      try { state.controller.abort(); } catch { /* ignore */ }
      state.controller = null;
    }
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = 0;
    }
    state.running = false;
    updateRunBtn();
  }

  async function executeWorkbench(overrideIds = null, label = "") {
    if (state.running) return;
    const selectedAttacks = overrideIds && overrideIds.length ? overrideIds : [...state.selectedAttacks];
    if (!selectedAttacks.length) {
      setStatus(L("请至少勾选 1 项攻击向量。", "Select at least 1 attack vector."));
      return;
    }
    const ctrl = new AbortController();
    state.controller = ctrl;
    state.running = true;
    updateRunBtn();
    const t0 = Date.now();
    setStatus(L("正在编排攻击… 0 ms", "Running attacks… 0 ms"));
    state.timer = setInterval(() => {
      if (state.running) setStatus(L(`正在编排攻击… ${Date.now() - t0} ms`, `Running attacks… ${Date.now() - t0} ms`));
    }, 80);

    await new Promise((r) => setTimeout(r, 12));
    if (ctrl.signal.aborted) { stopRunning(); setStatus(L("已取消当前攻击。", "Cancelled.")); return; }

    try {
      const res = runRsaCtfWorkbench(buildPayload(), {
        selectedAttacks,
        maxMs: state.maxMs,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      state.lastRes = res;
      renderOutcome(res);
      setStatus(`${res.elapsedMs} ms${label ? ` · ${label}` : ""} · ${res.summary}`);
    } catch (e) {
      setStatus(String(e?.message || e));
    } finally {
      stopRunning();
    }
  }

  function onRunOrCancel() {
    if (state.running) {
      stopRunning();
      setStatus(L("已取消当前攻击。", "Cancelled."));
      return;
    }
    executeWorkbench();
  }

  root.append(
    el("div", { class: "rsactf-grid" }, leftCard, rightCard),
    readinessCard,
    catalogDet,
    runBar,
    resultHost,
  );

  host.replaceChildren(root);
  renderFileChips();
  renderPresets();
  renderStructuredGroups();
  renderAttackSelectors();
  refreshReadiness();
  renderOutcome(null);
  enterSurface(root, 6);

  const dispose = () => {
    clearTimeout(parseTimer);
    stopRunning();
  };

  return {
    root,
    dispose,
    run: executeWorkbench,
  };
}

export function renderRsaCtfPage(host, options = {}) {
  if (!host) return null;
  disposeRsaCtfPage();
  const handle = mountUnifiedRsaWorkbench(host, { ...options, embedded: false });
  _activeCleanup = () => { handle?.dispose?.(); };
  return { dispose: disposeRsaCtfPage };
}

export default { renderRsaCtfPage, mountUnifiedRsaWorkbench, disposeRsaCtfPage };
