import { uiServices } from "../engine/uiServices.js";
/*
 * cipherTraceDrawer.js — Reusable M3 block-cipher step-by-step trace side-drawer.
 *
 * 100% offline local computation (zero backend API). Uses EBCrypto M3 tokens,
 * paired modal lifecycle (attachModalLifecycle + closeModalSurface), shared
 * collapsible disclosures (setDisclosure), inline SVG icons (no colored emoji),
 * and verified clipboard feedback (writeClipboardText + runControlAction).
 */
import { icon as iconSvg } from "./icons.js";
import { attachModalLifecycle, closeModalSurface } from "./modalLifecycle.js";
import { setDisclosure, enterSurface, animateFeedback } from "./expressiveMotion.js";
import { writeClipboardText } from "./clipboard.js";
import { runControlAction } from "./controlFeedback.js";
import {
  STANDARD_BLOCK_VECTORS,
  traceSm4,
  traceAes,
  formatTraceText,
} from "../engine/domains/gm.js";

const STYLE_ID = "ebctf-cipher-trace-drawer-styles";

export const CIPHER_TRACE_TEXT = Object.freeze({
  title: ["分组密码轮级过程追踪", "Block Cipher Step-by-Step Trace"],
  subtitle: ["SM4 (GB/T 32907-2016) · AES-128/192/256 (FIPS 197)", "SM4 (GB/T 32907-2016) · AES-128/192/256 (FIPS 197)"],
  closeAria: ["关闭过程追踪抽屉", "Close trace drawer"],
  presetLabel: ["标准向量", "Standard Vector"],
  fillVectorBtn: ["填入标准向量", "Fill Standard Vector"],
  computeBtn: ["计算追踪", "Compute Trace"],
  copyFullBtn: ["复制完整过程", "Copy Full Trace"],
  copySuccess: ["已复制完整过程文本", "Full trace copied to clipboard"],
  copyFail: ["复制失败：剪贴板不可用", "Copy failed: clipboard unavailable"],
  filterLabel: ["轮次过滤 / 搜索", "Filter / Search Rounds"],
  filterPlaceholder: ["按轮次(如 1, 1..4) 或 Hex 片段过滤…", "Filter by round (e.g. 1, 1..4) or hex…"],
  algLabel: ["算法", "Algorithm"],
  dirLabel: ["方向", "Direction"],
  dirEncrypt: ["加密", "Encrypt"],
  dirDecrypt: ["解密", "Decrypt"],
  modeLabel: ["模式", "Mode"],
  padLabel: ["填充", "Padding"],
  encLabel: ["输入编码", "Data Encoding"],
  keyLabel: ["密钥 (Hex)", "Key (Hex)"],
  ivLabel: ["IV / Nonce (Hex)", "IV / Nonce (Hex)"],
  dataLabel: ["输入数据", "Input Data"],
  secParams: ["系统参数 & 填充", "System Parameters & Padding"],
  secKeySchedule: ["密钥扩展 (第 1..{0} 轮)", "Key Schedule (Rounds 1..{0})"],
  secBlockRounds: ["分组加密/解密逐轮状态", "Block Encryption/Decryption Round States"],
  matchCount: ["显示 {0}/{1} 轮", "Showing {0}/{1} rounds"],
  truncatedBanner: ["注意：追踪记录已按上限截断（{0}），当前仅展示前 {1}/{2} 个分组、{3} 条事件。", "Notice: Trace capped ({0}); showing {1}/{2} blocks, {3} events."],
  noTrace: ["请选择标准向量或输入参数后点击「计算追踪」。", "Select a standard vector or enter inputs and click Compute Trace."],
  noMatches: ["当前过滤条件未匹配到轮次。", "No rounds matched the current filter."],
  blockTab: ["分组 #{0}", "Block #{0}"],
  initRoundKey: ["初始 AddRoundKey", "Initial AddRoundKey"],
  reverseTrans: ["反序变换 R(X35, X34, X33, X32)", "Reverse Transform R(X35, X34, X33, X32)"],
  modeStep: ["工作模式衔接 ({0})", "Mode Step ({0})"],
  constantsLabel: ["标准常量", "Standard Constants"],
  roundKeysGrid: ["轮密钥 4×4 列主序矩阵", "Round Keys (4×4 Column-Major)"],
  emptyValue: ["(空)", "(empty)"],
});

function resolveLang(explicitLang) {
  if (explicitLang === "en" || explicitLang === "zh") return explicitLang;
  try {
    if (typeof window !== "undefined" && typeof uiServices.isCnBase === "function") {
      return uiServices.isCnBase() ? "zh" : "en";
    }
    const attr = typeof document !== "undefined" ? (document.documentElement?.getAttribute("lang") || "") : "";
    if (attr) return /^(zh|bo|ug|za|mn)/i.test(attr) ? "zh" : "en";
  } catch { /* ignore */ }
  return "zh";
}

function makeTranslator(explicitLang) {
  let lang = resolveLang(explicitLang);
  const t = (key, ...args) => {
    const fullKey = `ui.cipherTrace.${key}`;
    try {
      if (!explicitLang && typeof window !== "undefined" && typeof uiServices.t === "function") {
        const val = uiServices.t(fullKey, ...args);
        if (val && val !== fullKey) return val;
      }
    } catch { /* fallback below */ }
    const pair = CIPHER_TRACE_TEXT[key];
    const tpl = pair ? (lang === "en" ? pair[1] : pair[0]) : fullKey;
    return String(tpl).replace(/\{(\d+)\}/g, (m, i) => (args[Number(i)] == null ? m : String(args[Number(i)])));
  };
  return {
    t,
    getLang: () => lang,
    setLang: (next) => {
      lang = resolveLang(next);
    },
  };
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

function msym(name, extraAttr = {}) {
  const span = el("span", { class: "msym", "aria-hidden": "true", ...extraAttr });
  span.innerHTML = iconSvg(name);
  return span;
}

function ensureStyles() {
  if (typeof document === "undefined" || !document.head || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

function decodeFormData(str, enc) {
  const s = String(str ?? "");
  if (enc === "utf8") return new TextEncoder().encode(s);
  if (enc === "base64") {
    const clean = s.replace(/\s+/g, "");
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const clean = s.replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]*$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error("Hex 输入必须为偶数位十六进制字符");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function computeLocalTrace(cfg) {
  const keyBytes = decodeFormData(cfg.key, "hex");
  const dataBytes = decodeFormData(cfg.data, cfg.dataEnc || "hex");
  const ivBytes = cfg.mode === "ECB" ? new Uint8Array(0) : decodeFormData(cfg.iv || "", "hex");
  const opts = {
    data: dataBytes,
    key: keyBytes,
    iv: ivBytes,
    mode: cfg.mode || "ECB",
    padding: cfg.padding || "none",
    dir: cfg.dir || "encrypt",
  };
  if (cfg.alg === "SM4") return traceSm4(opts);
  const expectedKeyLen = cfg.alg === "AES-128" ? 16 : cfg.alg === "AES-192" ? 24 : 32;
  if (keyBytes.length !== expectedKeyLen) {
    throw new Error(`${cfg.alg} 密钥长度需为 ${expectedKeyLen} 字节（当前 ${keyBytes.length} 字节）`);
  }
  return traceAes(opts);
}

function matchesRoundFilter(query, roundNum, searchableValues) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  const rangeMatch = /^(\d+)\s*(?:\.\.|-)\s*(\d+)$/.exec(q);
  if (rangeMatch) {
    const lo = Number(rangeMatch[1]);
    const hi = Number(rangeMatch[2]);
    return roundNum >= Math.min(lo, hi) && roundNum <= Math.max(lo, hi);
  }
  if (/^\d+$/.test(q)) {
    return roundNum === Number(q) || searchableValues.some((v) => String(v).toLowerCase().includes(q));
  }
  return searchableValues.some((v) => String(v).toLowerCase().includes(q));
}

function renderAesMatrixCard(title, stateObj, highlight = false) {
  const card = el("div", { class: "ctd-matrix-card" + (highlight ? " is-highlight" : "") });
  card.append(el("div", { class: "ctd-matrix-title" }, title));
  if (!stateObj) {
    card.append(el("div", { class: "ctd-matrix-empty" }, "—"));
    return card;
  }
  const grid = el("div", { class: "ctd-matrix-grid", role: "grid", "aria-label": title });
  for (const row of stateObj.matrix) {
    for (const cell of row) {
      grid.append(el("span", { class: "ctd-matrix-cell", role: "gridcell" }, cell));
    }
  }
  card.append(grid, el("div", { class: "ctd-matrix-hex" }, stateObj.hex));
  return card;
}

function renderModeBadge(b, t) {
  const m = b.modeState;
  if (!m) return null;
  const lines = [];
  if (m.mode === "ECB") lines.push(`input = ${b.cipherInputHex}`);
  else if (m.mode === "CBC") {
    lines.push(`prev/IV = ${m.ivOrPrevHex}`);
    if (m.preXorHex) lines.push(`P ⊕ prev = ${m.preXorHex}`);
    if (m.postXorHex) lines.push(`D ⊕ prev = ${m.postXorHex}`);
  } else if (m.mode === "CFB" || m.mode === "OFB") {
    lines.push(`feedback = ${m.ivOrPrevHex}`);
    lines.push(`keystream = ${m.keystreamHex} → xor = ${m.xorResultHex}`);
  } else if (m.mode === "CTR") {
    lines.push(`counter = ${m.counterHex} → next = ${m.nextCounterHex}`);
    lines.push(`keystream = ${m.keystreamHex} → xor = ${m.xorResultHex}`);
  }
  return el(
    "div",
    { class: "ctd-mode-box" },
    el("div", { class: "ctd-mode-title" }, t("modeStep", m.mode)),
    ...lines.map((line) => el("div", { class: "ctd-mono-line" }, line))
  );
}

/**
 * Open the reusable block-cipher trace drawer modal.
 * @param {object} [options]
 * @returns {{ root: HTMLElement, dialog: HTMLElement, close: () => void, updateTrace: (t:object)=>void, getTrace: ()=>object|null, setLocale: (lang:string)=>void }}
 */
export function openCipherTraceDrawer(options = {}) {
  if (typeof document === "undefined" || !document.body) {
    throw new Error("cipherTraceDrawer requires a DOM document");
  }
  ensureStyles();

  const { t, getLang, setLang } = makeTranslator(options.lang);
  const uid = Math.random().toString(36).slice(2, 8);
  const titleId = `ctd-title-${uid}`;

  const ip = options.initialParams || options;
  const defaultVec = STANDARD_BLOCK_VECTORS.sm4_gbt32907_a1;
  const rawAlg = ip.alg || options.trace?.meta?.algorithm || defaultVec.alg;
  const rawKey = ip.key ?? (options.trace?.meta?.keyHex || defaultVec.key);
  const cleanKeyHexLen = String(rawKey || "").replace(/[^0-9a-fA-F]/g, "").length;
  const resolvedAlg = rawAlg === "AES-128" && cleanKeyHexLen === 48 ? "AES-192"
    : rawAlg === "AES-128" && cleanKeyHexLen === 64 ? "AES-256"
    : rawAlg;
  const formState = {
    preset: ip.preset || defaultVec.id,
    alg: resolvedAlg,
    dir: ip.dir || (options.trace?.meta?.dir || defaultVec.dir),
    mode: ip.mode || (options.trace?.meta?.mode || defaultVec.mode),
    padding: ip.padding || (options.trace?.meta?.paddingNormalized || defaultVec.padding),
    dataEnc: ip.dataEnc || "hex",
    key: rawKey,
    iv: ip.iv ?? (options.trace?.meta?.ivHex || defaultVec.iv),
    data: ip.data ?? (options.trace?.meta?.inputHex || defaultVec.pt),
  };

  let currentTrace = options.trace || null;
  if (!currentTrace) {
    try {
      currentTrace = computeLocalTrace(formState);
    } catch {
      currentTrace = traceSm4({ data: defaultVec.pt, key: defaultVec.key });
    }
  }

  let selectedBlockIndex = 0;
  let filterQuery = "";
  const sectionOpen = { params: true, keySchedule: true, blocks: true };

  const overlay = el("div", { class: "ctd-overlay" });
  const drawer = el("aside", {
    class: "ctd-drawer",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": titleId,
  });

  // ---- Header ----
  const titleEl = el("h2", { class: "ctd-title", id: titleId });
  const subEl = el("p", { class: "ctd-subtitle" });
  const headIcon = el("span", { class: "ctd-head-ico" }, msym("grid_view"));
  const headCopy = el("div", { class: "ctd-head-copy" }, titleEl, subEl);
  const closeBtn = el("button", { type: "button", class: "ctd-close-btn" }, msym("close"));
  const header = el("div", { class: "ctd-head" }, headIcon, headCopy, closeBtn);

  // ---- Controls Toolbar (Offline preset fill + params + filter + copy) ----
  const presetSelect = el("select", { class: "ctd-select", "data-ctd-control": "preset" });
  for (const vec of Object.values(STANDARD_BLOCK_VECTORS)) {
    presetSelect.append(el("option", { value: vec.id }, getLang() === "en" ? vec.labelEn : vec.labelZh));
  }
  presetSelect.value = STANDARD_BLOCK_VECTORS[formState.preset] ? formState.preset : defaultVec.id;

  const fillVecBtn = el(
    "button",
    { type: "button", class: "ctd-btn ctd-btn-tonal", "data-ctd-action": "fill-vector" },
    msym("play_arrow"),
    el("span", { class: "ctd-btn-label" })
  );

  const algSel = el("select", { class: "ctd-select", "data-ctd-control": "alg" },
    el("option", { value: "SM4" }, "SM4"),
    el("option", { value: "AES-128" }, "AES-128"),
    el("option", { value: "AES-192" }, "AES-192"),
    el("option", { value: "AES-256" }, "AES-256")
  );
  algSel.value = formState.alg;

  const dirSel = el("select", { class: "ctd-select", "data-ctd-control": "dir" },
    el("option", { value: "encrypt" }, ""),
    el("option", { value: "decrypt" }, "")
  );
  dirSel.value = formState.dir;

  const modeSel = el("select", { class: "ctd-select", "data-ctd-control": "mode" },
    ...["ECB", "CBC", "CTR", "OFB", "CFB"].map((m) => el("option", { value: m }, m))
  );
  modeSel.value = formState.mode;

  const padSel = el("select", { class: "ctd-select", "data-ctd-control": "padding" },
    el("option", { value: "none" }, "none"),
    el("option", { value: "pkcs7" }, "pkcs7"),
    el("option", { value: "zero" }, "zero")
  );
  padSel.value = formState.padding;

  const encSel = el("select", { class: "ctd-select", "data-ctd-control": "dataEnc" },
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "base64" }, "Base64")
  );
  encSel.value = formState.dataEnc;

  const keyInput = el("input", {
    type: "text",
    class: "ctd-input ctd-mono",
    spellcheck: "false",
    autocomplete: "off",
    "data-ctd-control": "key",
  });
  keyInput.value = formState.key;

  const ivInput = el("input", {
    type: "text",
    class: "ctd-input ctd-mono",
    spellcheck: "false",
    autocomplete: "off",
    "data-ctd-control": "iv",
  });
  ivInput.value = formState.iv;

  const dataInput = el("input", {
    type: "text",
    class: "ctd-input ctd-mono",
    spellcheck: "false",
    autocomplete: "off",
    "data-ctd-control": "data",
  });
  dataInput.value = formState.data;

  const computeBtn = el(
    "button",
    { type: "button", class: "ctd-btn ctd-btn-primary", "data-ctd-action": "compute" },
    msym("bolt"),
    el("span", { class: "ctd-btn-label" })
  );

  const filterInput = el("input", {
    type: "search",
    class: "ctd-input",
    spellcheck: "false",
    autocomplete: "off",
    "data-ctd-control": "filter",
  });

  const copyBtn = el(
    "button",
    { type: "button", class: "ctd-btn ctd-btn-outline", "data-ctd-action": "copy-full" },
    msym("content_copy", { "data-control-icon": "true" }),
    el("span", { class: "ctd-btn-label" })
  );
  const copyStatus = el("span", { class: "ctd-status", role: "status", "aria-live": "polite" });
  const errorBox = el("div", { class: "ctd-error", role: "alert", hidden: true });

  const presetLabelEl = el("span", { class: "ctd-field-lbl" });
  const algLabelEl = el("span", { class: "ctd-field-lbl" });
  const dirLabelEl = el("span", { class: "ctd-field-lbl" });
  const modeLabelEl = el("span", { class: "ctd-field-lbl" });
  const padLabelEl = el("span", { class: "ctd-field-lbl" });
  const encLabelEl = el("span", { class: "ctd-field-lbl" });
  const keyLabelEl = el("span", { class: "ctd-field-lbl" });
  const ivLabelEl = el("span", { class: "ctd-field-lbl" });
  const dataLabelEl = el("span", { class: "ctd-field-lbl" });
  const filterLabelEl = el("span", { class: "ctd-field-lbl" });

  const toolbar = el(
    "div",
    { class: "ctd-toolbar" },
    el(
      "div",
      { class: "ctd-preset-row" },
      el("label", { class: "ctd-field ctd-field-grow" }, presetLabelEl, presetSelect),
      fillVecBtn
    ),
    el(
      "div",
      { class: "ctd-form-grid" },
      el("label", { class: "ctd-field" }, algLabelEl, algSel),
      el("label", { class: "ctd-field" }, dirLabelEl, dirSel),
      el("label", { class: "ctd-field" }, modeLabelEl, modeSel),
      el("label", { class: "ctd-field" }, padLabelEl, padSel),
      el("label", { class: "ctd-field" }, encLabelEl, encSel)
    ),
    el(
      "div",
      { class: "ctd-form-keys" },
      el("label", { class: "ctd-field ctd-field-wide" }, keyLabelEl, keyInput),
      el("label", { class: "ctd-field ctd-field-wide" }, ivLabelEl, ivInput),
      el("label", { class: "ctd-field ctd-field-wide" }, dataLabelEl, dataInput)
    ),
    el(
      "div",
      { class: "ctd-action-row" },
      el("label", { class: "ctd-field ctd-field-grow" }, filterLabelEl, filterInput),
      el("div", { class: "ctd-action-btns" }, computeBtn, copyBtn, copyStatus)
    ),
    errorBox
  );

  // ---- Collapsible Sections Container ----
  const body = el("div", { class: "ctd-body" });

  function makeSection(sectionKey, headingText, contentNode) {
    const bodyId = `ctd-sec-${sectionKey}-${uid}`;
    const expanded = sectionOpen[sectionKey] !== false;
    const caret = msym("chevron_right", { class: "msym ctd-sec-caret" });
    const titleSpan = el("span", { class: "ctd-sec-title" }, headingText);
    const trigger = el(
      "button",
      {
        type: "button",
        class: "ctd-sec-trigger",
        "aria-expanded": String(expanded),
        "aria-controls": bodyId,
        "data-ctd-section": sectionKey,
      },
      caret,
      titleSpan
    );
    const secBody = el("div", { class: "ctd-sec-body", id: bodyId, hidden: !expanded }, contentNode);

    trigger.addEventListener("click", () => {
      const next = !(sectionOpen[sectionKey] !== false);
      sectionOpen[sectionKey] = next;
      trigger.setAttribute("aria-expanded", String(next));
      setDisclosure(secBody, next);
    });

    return el("section", { class: "ctd-section" }, trigger, secBody);
  }

  function renderSections(animate = false) {
    body.replaceChildren();
    if (!currentTrace || !currentTrace.meta) {
      body.append(el("p", { class: "ctd-empty" }, t("noTrace")));
      return;
    }

    const { meta, constants, keySchedule, blocks } = currentTrace;

    // 1. System Parameters & Padding
    const paramsFrag = el("div", { class: "ctd-params-content" });
    if (meta.truncated) {
      paramsFrag.append(
        el(
          "div",
          { class: "ctd-warn-banner" },
          msym("warning"),
          el("span", {}, t("truncatedBanner", meta.truncationReason || "limit", meta.tracedBlocks, meta.blockCount, meta.eventsCount))
        )
      );
    }
    const kvRows = [
      [t("algLabel"), `${meta.algorithm} (${meta.standard})`],
      [t("dirLabel"), meta.dir === "decrypt" ? t("dirDecrypt") : t("dirEncrypt")],
      [t("modeLabel"), meta.mode],
      [t("padLabel"), meta.padding],
      ["Input / Padded / Output", `${meta.inputBytes} B / ${meta.paddedBytes} B / ${meta.outputBytesLen} B (${meta.tracedBlocks}/${meta.blockCount} blocks)`],
      [t("keyLabel"), meta.keyHex],
      ...(meta.ivHex ? [[t("ivLabel"), meta.ivHex]] : []),
      [t("dataLabel"), meta.inputHex || t("emptyValue")],
      ["Output Hex", meta.outputHex || t("emptyValue")],
    ];
    const dl = el("dl", { class: "ctd-kv-grid" });
    for (const [k, v] of kvRows) {
      dl.append(
        el("div", { class: "ctd-kv-item" }, el("dt", {}, k), el("dd", { class: "ctd-mono" }, v))
      );
    }
    paramsFrag.append(dl);

    const constBox = el("div", { class: "ctd-const-box" });
    constBox.append(el("div", { class: "ctd-subhead" }, t("constantsLabel")));
    if (meta.algorithm === "SM4") {
      constBox.append(el("div", { class: "ctd-mono-line" }, `FK = [${constants.FK.join(", ")}]`));
      constBox.append(el("div", { class: "ctd-mono-line" }, `CK[0..7] = ${constants.CK.slice(0, 8).join(" ")} … (${constants.CK.length} words)`));
    } else {
      constBox.append(
        el("div", { class: "ctd-mono-line" }, `Nk=${constants.Nk}, Nb=${constants.Nb}, Nr=${constants.Nr}, Rcon=[${constants.Rcon.join(", ")}]`)
      );
    }
    paramsFrag.append(constBox);
    body.append(makeSection("params", t("secParams"), paramsFrag));

    // 2. Key Schedule (Rounds 1..N)
    const ksTotal = meta.algorithm === "SM4" ? 32 : meta.Nr;
    const ksFrag = el("div", { class: "ctd-ks-content" });
    if (meta.algorithm === "SM4") {
      ksFrag.append(
        el("div", { class: "ctd-mono-line" }, `MK = [${keySchedule.MK.join(", ")}]`),
        el("div", { class: "ctd-mono-line" }, `K_init (MK ⊕ FK) = [${keySchedule.K_init.join(", ")}]`)
      );
      const filteredKs = keySchedule.rounds.filter((r) =>
        matchesRoundFilter(filterQuery, r.round, [...r.window, r.ck, r.xorA, r.tauA, r.lPrime, r.rk, `round ${r.round}`])
      );
      ksFrag.append(el("div", { class: "ctd-filter-meta" }, t("matchCount", filteredKs.length, keySchedule.rounds.length)));
      if (!filteredKs.length) {
        ksFrag.append(el("p", { class: "ctd-empty" }, t("noMatches")));
      } else {
        const tbl = el("table", { class: "ctd-table" });
        tbl.append(
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              el("th", {}, "R"),
              el("th", {}, "K[i..i+3]"),
              el("th", {}, "CK"),
              el("th", {}, "XorA"),
              el("th", {}, "Tau(A)"),
              el("th", {}, "L'(Tau)"),
              el("th", {}, "rk = K[i+4]")
            )
          )
        );
        const tbody = el("tbody");
        for (const r of filteredKs) {
          tbody.append(
            el(
              "tr",
              {},
              el("td", {}, String(r.round)),
              el("td", { class: "ctd-mono" }, r.window.join(" ")),
              el("td", { class: "ctd-mono" }, r.ck),
              el("td", { class: "ctd-mono" }, r.xorA),
              el("td", { class: "ctd-mono" }, r.tauA),
              el("td", { class: "ctd-mono" }, r.lPrime),
              el("td", { class: "ctd-mono ctd-accent-cell" }, r.rk)
            )
          );
        }
        tbl.append(tbody);
        ksFrag.append(el("div", { class: "ctd-table-wrap" }, tbl));
      }
    } else {
      ksFrag.append(
        el("div", { class: "ctd-mono-line" }, "Initial Words: " + keySchedule.initialWords.map((w) => `w[${w.index}]=${w.word}`).join(" "))
      );
      const filteredWords = keySchedule.expandedWords.filter((w) => {
        const approxRound = Math.floor(w.index / 4);
        return matchesRoundFilter(filterQuery, approxRound, [
          `w${w.index}`,
          w.prev,
          w.rotWord || "",
          w.subWord || "",
          w.rcon || "",
          w.xorWith,
          w.word,
        ]);
      });
      if (filteredWords.length) {
        const tbl = el("table", { class: "ctd-table" });
        tbl.append(
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              el("th", {}, "Word"),
              el("th", {}, "Prev"),
              el("th", {}, "RotWord"),
              el("th", {}, "SubWord"),
              el("th", {}, "Rcon"),
              el("th", {}, "w[i-Nk]"),
              el("th", {}, "w[i]")
            )
          )
        );
        const tbody = el("tbody");
        for (const w of filteredWords) {
          tbody.append(
            el(
              "tr",
              {},
              el("td", { class: "ctd-mono" }, `w[${w.index}]`),
              el("td", { class: "ctd-mono" }, w.prev),
              el("td", { class: "ctd-mono" }, w.rotWord || "—"),
              el("td", { class: "ctd-mono" }, w.subWord || "—"),
              el("td", { class: "ctd-mono" }, w.rcon || "—"),
              el("td", { class: "ctd-mono" }, w.xorWith),
              el("td", { class: "ctd-mono ctd-accent-cell" }, w.word)
            )
          );
        }
        tbl.append(tbody);
        ksFrag.append(el("div", { class: "ctd-table-wrap" }, tbl));
      }

      const rkGrid = el("div", { class: "ctd-rk-matrices" });
      for (const rk of keySchedule.roundKeys) {
        if (!matchesRoundFilter(filterQuery, rk.round, [rk.hex, ...rk.words, `rk[${rk.round}]`])) continue;
        rkGrid.append(renderAesMatrixCard(`RK[${rk.round}]`, rk, false));
      }
      ksFrag.append(el("div", { class: "ctd-subhead" }, t("roundKeysGrid")), rkGrid);
    }
    body.append(makeSection("keySchedule", t("secKeySchedule", ksTotal), ksFrag));

    // 3. Block Encryption/Decryption Round States
    const blkFrag = el("div", { class: "ctd-blk-content" });
    if (!blocks.length) {
      blkFrag.append(el("p", { class: "ctd-empty" }, t("emptyValue")));
    } else {
      if (selectedBlockIndex >= blocks.length) selectedBlockIndex = 0;
      if (blocks.length > 1) {
        const tabs = el("div", { class: "ctd-block-tabs", role: "tablist", "data-segment-key": "ctd-block-tabs" });
        for (let i = 0; i < blocks.length; i++) {
          const active = i === selectedBlockIndex;
          const btn = el(
            "button",
            {
              type: "button",
              role: "tab",
              class: "ctd-block-tab" + (active ? " is-active on" : ""),
              "aria-selected": String(active),
            },
            t("blockTab", i)
          );
          btn.addEventListener("click", () => {
            if (selectedBlockIndex === i) return;
            selectedBlockIndex = i;
            renderSections(true);
          });
          tabs.append(btn);
        }
        blkFrag.append(tabs);
      }

      const b = blocks[selectedBlockIndex];
      const modeBox = renderModeBadge(b, t);
      if (modeBox) blkFrag.append(modeBox);

      const filteredRounds = b.rounds.filter((r) => {
        if (meta.algorithm === "SM4") {
          return matchesRoundFilter(filterQuery, r.round, [
            ...r.xWindow,
            r.rk,
            r.xorT,
            r.tau,
            r.linearL,
            r.xNext,
            "tau",
            "linear",
            `round ${r.round}`,
          ]);
        }
        const vals = [
          r.startState?.hex,
          r.subBytes?.hex,
          r.shiftRows?.hex,
          r.mixColumns?.hex,
          r.invShiftRows?.hex,
          r.invSubBytes?.hex,
          r.afterAddRoundKey?.hex,
          r.invMixColumns?.hex,
          r.roundKey?.hex,
          r.endState?.hex,
          "subbytes",
          "shiftrows",
          "mixcolumns",
          "addroundkey",
          `round ${r.round}`,
        ].filter(Boolean);
        return matchesRoundFilter(filterQuery, r.round, vals);
      });

      blkFrag.append(el("div", { class: "ctd-filter-meta" }, t("matchCount", filteredRounds.length, b.rounds.length)));

      if (meta.algorithm === "SM4") {
        blkFrag.append(el("div", { class: "ctd-mono-line" }, `X[0..3] = [${b.initialState.join(", ")}]`));
        if (!filteredRounds.length) {
          blkFrag.append(el("p", { class: "ctd-empty" }, t("noMatches")));
        } else {
          const tbl = el("table", { class: "ctd-table" });
          tbl.append(
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", {}, "R"),
                el("th", {}, "X[i..i+3]"),
                el("th", {}, "rk"),
                el("th", {}, "XorT"),
                el("th", {}, "Tau(T)"),
                el("th", {}, "L(Tau)"),
                el("th", {}, "X[i+4]")
              )
            )
          );
          const tbody = el("tbody");
          for (const r of filteredRounds) {
            tbody.append(
              el(
                "tr",
                {},
                el("td", {}, String(r.round)),
                el("td", { class: "ctd-mono" }, r.xWindow.join(" ")),
                el("td", { class: "ctd-mono" }, r.rk),
                el("td", { class: "ctd-mono" }, r.xorT),
                el("td", { class: "ctd-mono" }, r.tau),
                el("td", { class: "ctd-mono" }, r.linearL),
                el("td", { class: "ctd-mono ctd-accent-cell" }, r.xNext)
              )
            );
          }
          tbl.append(tbody);
          blkFrag.append(el("div", { class: "ctd-table-wrap" }, tbl));
        }
        blkFrag.append(
          el(
            "div",
            { class: "ctd-reverse-box" },
            el("div", { class: "ctd-subhead" }, t("reverseTrans")),
            el("div", { class: "ctd-mono-line" }, `[${b.reverseTransform.outputWords.join(", ")}] → ${b.cipherOutputHex}`)
          )
        );
      } else {
        if (
          b.initialAddRoundKey &&
          matchesRoundFilter(filterQuery, 0, [
            b.initialAddRoundKey.inputState?.hex,
            b.initialAddRoundKey.roundKey?.hex,
            b.initialAddRoundKey.afterAddRoundKey?.hex,
            "addroundkey",
            "initial",
            "round 0",
          ])
        ) {
          const initGrid = el(
            "div",
            { class: "ctd-round-matrices" },
            renderAesMatrixCard("Input", b.initialAddRoundKey.inputState),
            renderAesMatrixCard(`RK[${b.initialAddRoundKey.roundKeyIndex}]`, b.initialAddRoundKey.roundKey),
            renderAesMatrixCard(t("initRoundKey"), b.initialAddRoundKey.afterAddRoundKey, true)
          );
          blkFrag.append(
            el("div", { class: "ctd-round-card", "data-ctd-round": "0" }, el("div", { class: "ctd-round-head" }, `Round 0 · ${t("initRoundKey")}`), initGrid)
          );
        }
        if (!filteredRounds.length) {
          blkFrag.append(el("p", { class: "ctd-empty" }, t("noMatches")));
        } else {
          for (const r of filteredRounds) {
            const cards = b.cipherDirection === "decrypt"
              ? [
                  renderAesMatrixCard("startState", r.startState),
                  renderAesMatrixCard("InvShiftRows", r.invShiftRows),
                  renderAesMatrixCard("InvSubBytes", r.invSubBytes),
                  renderAesMatrixCard(`RK[${r.roundKeyIndex}]`, r.roundKey),
                  renderAesMatrixCard("AddRoundKey", r.afterAddRoundKey),
                  ...(r.invMixColumns ? [renderAesMatrixCard("InvMixColumns", r.invMixColumns)] : []),
                  renderAesMatrixCard("endState", r.endState, true),
                ]
              : [
                  renderAesMatrixCard("startState", r.startState),
                  renderAesMatrixCard("SubBytes", r.subBytes),
                  renderAesMatrixCard("ShiftRows", r.shiftRows),
                  ...(r.mixColumns ? [renderAesMatrixCard("MixColumns", r.mixColumns)] : []),
                  renderAesMatrixCard(`RK[${r.roundKeyIndex}]`, r.roundKey),
                  renderAesMatrixCard("endState", r.endState, true),
                ];
            blkFrag.append(
              el(
                "div",
                { class: "ctd-round-card" },
                el("div", { class: "ctd-round-head" }, `Round ${r.round} (RK[${r.roundKeyIndex}])`),
                el("div", { class: "ctd-round-matrices" }, ...cards)
              )
            );
          }
        }
      }
    }
    body.append(makeSection("blocks", t("secBlockRounds"), blkFrag));
    if (animate) enterSurface(body, 6, { duration: 165 });
  }

  function applyStaticLabels() {
    titleEl.textContent = options.title || t("title");
    subEl.textContent = t("subtitle");
    closeBtn.setAttribute("aria-label", t("closeAria"));
    closeBtn.title = t("closeAria");

    presetLabelEl.textContent = t("presetLabel");
    algLabelEl.textContent = t("algLabel");
    dirLabelEl.textContent = t("dirLabel");
    modeLabelEl.textContent = t("modeLabel");
    padLabelEl.textContent = t("padLabel");
    encLabelEl.textContent = t("encLabel");
    keyLabelEl.textContent = t("keyLabel");
    ivLabelEl.textContent = t("ivLabel");
    dataLabelEl.textContent = t("dataLabel");
    filterLabelEl.textContent = t("filterLabel");
    filterInput.placeholder = t("filterPlaceholder");

    dirSel.options[0].textContent = t("dirEncrypt");
    dirSel.options[1].textContent = t("dirDecrypt");

    const vecList = Object.values(STANDARD_BLOCK_VECTORS);
    for (let i = 0; i < vecList.length && i < presetSelect.options.length; i++) {
      presetSelect.options[i].textContent = getLang() === "en" ? vecList[i].labelEn : vecList[i].labelZh;
    }

    fillVecBtn.querySelector(".ctd-btn-label").textContent = t("fillVectorBtn");
    computeBtn.querySelector(".ctd-btn-label").textContent = t("computeBtn");
    copyBtn.querySelector(".ctd-btn-label").textContent = t("copyFullBtn");
  }

  function syncInputsFromState() {
    algSel.value = formState.alg;
    dirSel.value = formState.dir;
    modeSel.value = formState.mode;
    padSel.value = formState.padding;
    encSel.value = formState.dataEnc;
    keyInput.value = formState.key;
    ivInput.value = formState.iv;
    dataInput.value = formState.data;
  }

  function readStateFromInputs() {
    formState.preset = presetSelect.value;
    formState.alg = algSel.value;
    formState.dir = dirSel.value;
    formState.mode = modeSel.value;
    formState.padding = padSel.value;
    formState.dataEnc = encSel.value;
    formState.key = keyInput.value;
    formState.iv = ivInput.value;
    formState.data = dataInput.value;
  }

  function recomputeAndRender() {
    readStateFromInputs();
    errorBox.hidden = true;
    errorBox.textContent = "";
    try {
      currentTrace = typeof options.computeTrace === "function"
        ? options.computeTrace({ ...formState })
        : computeLocalTrace(formState);
      selectedBlockIndex = 0;
      renderSections(true);
    } catch (err) {
      errorBox.textContent = err && err.message ? err.message : String(err);
      setDisclosure(errorBox, true);
      animateFeedback(errorBox);
    }
  }

  function applyStandardVector(vectorId) {
    const vec = STANDARD_BLOCK_VECTORS[vectorId] || STANDARD_BLOCK_VECTORS.sm4_gbt32907_a1;
    formState.preset = vec.id;
    formState.alg = vec.alg;
    formState.dir = vec.dir;
    formState.mode = vec.mode;
    formState.padding = vec.padding;
    formState.dataEnc = vec.dataEnc || "hex";
    formState.key = vec.key;
    formState.iv = vec.iv || "";
    formState.data = vec.pt;
    presetSelect.value = vec.id;
    syncInputsFromState();
    options.onApplyVector?.({ ...vec });
    recomputeAndRender();
  }

  fillVecBtn.addEventListener("click", () => applyStandardVector(presetSelect.value));
  computeBtn.addEventListener("click", recomputeAndRender);
  filterInput.addEventListener("input", () => {
    filterQuery = filterInput.value;
    renderSections();
  });
  copyBtn.addEventListener("click", () => {
    if (!currentTrace) return;
    void runControlAction(
      copyBtn,
      async () => {
        await writeClipboardText(formatTraceText(currentTrace));
        return true;
      },
      {
        status: copyStatus,
        pending: "...",
        success: t("copySuccess"),
        failure: (err) => `${t("copyFail")}${err?.message ? `: ${err.message}` : ""}`,
      }
    );
  });

  drawer.append(header, toolbar, body);
  overlay.append(drawer);
  applyStaticLabels();
  renderSections();
  document.body.append(overlay);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener("hashchange", close);
    window.removeEventListener("popstate", close);
    closeModalSurface(overlay, () => {
      overlay.remove();
      options.onClose?.();
    });
  };

  closeBtn.addEventListener("click", close);
  window.addEventListener("hashchange", close);
  window.addEventListener("popstate", close);

  attachModalLifecycle(overlay, {
    dialog: drawer,
    drawer: true,
    onClose: close,
    initialFocus: closeBtn,
    restoreFocusTo: options.triggerEl || document.activeElement,
    closeOnBackdrop: "guarded",
    closeOnEscape: true,
    trapFocus: true,
  });

  return {
    root: overlay,
    dialog: drawer,
    close,
    getTrace: () => currentTrace,
    updateTrace: (nextTrace) => {
      currentTrace = nextTrace;
      selectedBlockIndex = 0;
      renderSections(true);
    },
    applyStandardVector,
    setLocale: (nextLang) => {
      setLang(nextLang);
      applyStaticLabels();
      renderSections(true);
    },
  };
}

const CSS = `
.ctd-overlay {
  position: fixed;
  inset: var(--desktop-chrome-h, 0px) 0 0 0;
  z-index: 360;
  display: flex;
  justify-content: flex-end;
  align-items: stretch;
  background: rgba(16, 12, 12, 0.56);
}
.ctd-drawer {
  width: min(860px, 100vw);
  max-width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--surface-1, #1e1c1b);
  color: var(--on-surface, #e8e3df);
  border-inline-start: 1px solid var(--outline-var, #4e4b49);
  border-radius: var(--r-xl, 28px) 0 0 var(--r-xl, 28px);
  box-shadow: var(--el-3, 0 4px 16px rgba(0, 0, 0, .35));
  overflow: hidden;
  box-sizing: border-box;
}
.ctd-head {
  display: flex;
  align-items: center;
  gap: var(--sp-3, 12px);
  padding: var(--sp-4, 16px) var(--sp-5, 24px);
  background: var(--surface-2, #232120);
  border-bottom: 1px solid var(--outline-var, #4e4b49);
}
.ctd-head-ico {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: var(--r-md, 12px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--primary-container, #6b2b23);
  color: var(--on-primary-container, #ffdad1);
}
.ctd-head-ico .ico { width: 22px; height: 22px; }
.ctd-head-copy { flex: 1; min-width: 0; }
.ctd-title {
  margin: 0;
  font-size: var(--fs-lg, 20px);
  font-weight: 600;
  line-height: 1.3;
  color: var(--on-surface);
}
.ctd-subtitle {
  margin: 2px 0 0;
  font-size: var(--fs-xs, 13px);
  color: var(--on-surface-var, #b3afac);
  overflow-wrap: anywhere;
}
.ctd-close-btn {
  flex: none;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--r-full, 999px);
  background: transparent;
  color: var(--on-surface-var);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.ctd-close-btn:hover { background: var(--surface-hi, #403d3b); color: var(--on-surface); }
.ctd-close-btn:focus-visible { outline: 2px solid var(--primary, #f0b3a7); outline-offset: 2px; }
.ctd-close-btn .ico { width: 20px; height: 20px; }

.ctd-toolbar {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2, 8px);
  padding: var(--sp-3, 12px) var(--sp-5, 24px);
  background: var(--surface-2, #232120);
  border-bottom: 1px solid var(--outline-var, #4e4b49);
}
.ctd-preset-row,
.ctd-action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--sp-2, 8px);
}
.ctd-form-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--sp-2, 8px);
}
.ctd-form-keys {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-2, 8px);
}
.ctd-form-keys > :last-child {
  grid-column: 1 / -1;
}
.ctd-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.ctd-field-grow { flex: 1 1 220px; min-width: 0; }
.ctd-field-wide { min-width: 0; }
.ctd-field-lbl {
  font-size: var(--fs-xs, 12px);
  font-weight: 500;
  color: var(--on-surface-var);
}
.ctd-select,
.ctd-input {
  width: 100%;
  min-width: 0;
  height: 36px;
  padding: 0 var(--sp-2, 8px);
  border: 1px solid var(--outline-var);
  border-radius: var(--r-sm, 8px);
  background: var(--field-bg, var(--surface-1));
  color: var(--on-surface);
  font-size: var(--fs-sm, 14px);
  box-sizing: border-box;
}
.ctd-mono { font-family: var(--mono, monospace); font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; }
.ctd-input.ctd-mono { font-size: 12.5px; }
.ctd-select:focus-visible,
.ctd-input:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; border-color: var(--primary); }

.ctd-action-btns {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2, 8px);
}
.ctd-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 var(--sp-3, 12px);
  border-radius: var(--r-full, 999px);
  font-size: var(--fs-sm, 14px);
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
}
.ctd-btn .ico { width: 18px; height: 18px; }
.ctd-btn-primary { background: var(--primary); color: var(--on-primary); }
.ctd-btn-tonal { background: var(--primary-container); color: var(--on-primary-container); }
.ctd-btn-outline { background: transparent; color: var(--on-surface); border-color: var(--outline); }
.ctd-btn-outline:hover { background: var(--surface-hi); }
.ctd-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.ctd-status { font-size: var(--fs-xs, 12px); color: var(--on-surface-var); }

.ctd-error {
  padding: var(--sp-2, 8px) var(--sp-3, 12px);
  border-radius: var(--r-sm, 8px);
  background: color-mix(in srgb, var(--error, #ffb4ab) 16%, var(--surface-1));
  color: var(--error, #ffb4ab);
  font-size: var(--fs-sm, 14px);
}

.ctd-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--sp-4, 16px) var(--sp-5, 24px);
  display: flex;
  flex-direction: column;
  gap: var(--sp-3, 12px);
}
.ctd-section {
  background: var(--surface-2);
  border: 1px solid var(--outline-var);
  border-radius: var(--r-lg, 16px);
  overflow: hidden;
}
.ctd-sec-trigger {
  width: 100%;
  min-height: 44px;
  padding: var(--sp-2, 8px) var(--sp-4, 16px);
  display: flex;
  align-items: center;
  gap: var(--sp-2, 8px);
  background: transparent;
  color: var(--on-surface);
  font-size: var(--fs-base, 16px);
  font-weight: 600;
  text-align: start;
  cursor: pointer;
}
.ctd-sec-trigger:hover { background: var(--surface-3); }
.ctd-sec-trigger:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
.ctd-sec-trigger .ico { width: 20px; height: 20px; color: var(--primary); }
.ctd-sec-caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transform-origin: center;
  transition: transform var(--motion-disclosure, 160ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
.ctd-sec-trigger[aria-expanded="true"] .ctd-sec-caret { transform: rotate(90deg); }
html[dir="rtl"] .ctd-sec-caret { transform: scaleX(-1); }
html[dir="rtl"] .ctd-sec-trigger[aria-expanded="true"] .ctd-sec-caret { transform: rotate(90deg); }
html.reduce-motion .ctd-sec-caret { transition: none !important; }
.ctd-sec-body { padding: var(--sp-3, 12px) var(--sp-4, 16px); border-top: 1px solid var(--outline-var); }

.ctd-kv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--sp-2, 8px);
  margin: 0;
}
.ctd-kv-item {
  background: var(--surface-1);
  padding: var(--sp-2, 8px);
  border-radius: var(--r-sm, 8px);
}
.ctd-kv-item dt { font-size: var(--fs-xs, 12px); color: var(--on-surface-var); margin-bottom: 2px; }
.ctd-kv-item dd { margin: 0; font-size: var(--fs-sm, 13px); overflow-wrap: anywhere; }

.ctd-const-box,
.ctd-mode-box,
.ctd-reverse-box {
  margin-top: var(--sp-2, 8px);
  padding: var(--sp-2, 8px) var(--sp-3, 12px);
  border-radius: var(--r-sm, 8px);
  background: var(--surface-1);
}
.ctd-subhead { font-size: var(--fs-xs, 13px); font-weight: 600; color: var(--primary); margin-bottom: 4px; }
.ctd-mono-line { font-family: var(--mono, monospace); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.ctd-filter-meta { font-size: var(--fs-xs, 12px); color: var(--on-surface-var); margin: 6px 0; }
.ctd-warn-banner {
  display: flex; align-items: center; gap: 8px;
  padding: var(--sp-2, 8px) var(--sp-3, 12px);
  margin-bottom: var(--sp-2, 8px);
  border-radius: var(--r-sm, 8px);
  background: color-mix(in srgb, var(--warning, #ffb77c) 15%, var(--surface-1));
  color: var(--warning-text, #ffb77c);
  font-size: var(--fs-sm, 13px);
}
.ctd-warn-banner .ico { width: 18px; height: 18px; flex: none; }

.ctd-table-wrap { width: 100%; max-width: 100%; overflow-x: auto; margin-top: 6px; }
.ctd-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ctd-table th,
.ctd-table td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--outline-var);
  text-align: start;
  white-space: nowrap;
}
.ctd-table th { color: var(--on-surface-var); font-weight: 600; background: var(--surface-1); }
.ctd-accent-cell { color: var(--primary); font-weight: 600; }

.ctd-rk-matrices,
.ctd-round-matrices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(138px, 1fr));
  gap: var(--sp-2, 8px);
  margin-top: var(--sp-2, 8px);
}
.ctd-matrix-card {
  background: var(--surface-1);
  border: 1px solid var(--outline-var);
  border-radius: var(--r-sm, 8px);
  padding: 6px;
}
.ctd-matrix-card.is-highlight { border-color: var(--primary); }
.ctd-matrix-title { font-size: 11px; font-weight: 600; color: var(--on-surface-var); margin-bottom: 4px; }
.ctd-matrix-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
}
.ctd-matrix-cell {
  font-family: var(--mono, monospace);
  font-size: 11px;
  text-align: center;
  padding: 3px 2px;
  background: var(--surface-3);
  border-radius: 3px;
}
.ctd-matrix-hex {
  margin-top: 4px;
  font-family: var(--mono, monospace);
  font-size: 10px;
  color: var(--on-surface-var);
  overflow-wrap: anywhere;
}

.ctd-block-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.ctd-block-tab {
  min-height: 32px;
  padding: 0 12px;
  border-radius: var(--r-full, 999px);
  border: 1px solid var(--outline-var);
  background: var(--surface-1);
  color: var(--on-surface-var);
  font-size: 13px;
  cursor: pointer;
}
.ctd-block-tab.is-active {
  background: var(--primary-container);
  color: var(--on-primary-container);
  border-color: var(--primary);
  font-weight: 600;
}
.ctd-round-card {
  margin-top: var(--sp-2, 8px);
  padding: var(--sp-2, 8px);
  background: var(--surface-3);
  border-radius: var(--r-md, 12px);
}
.ctd-round-head { font-size: 13px; font-weight: 600; color: var(--on-surface); }
.ctd-empty { font-size: var(--fs-sm, 14px); color: var(--on-surface-var); padding: var(--sp-2, 8px) 0; }

@media (max-width: 600px) {
  .ctd-drawer {
    width: 100vw;
    border-radius: 0;
    border-inline-start: 0;
  }
  .ctd-head,
  .ctd-toolbar,
  .ctd-body {
    padding-inline: var(--sp-3, 12px);
  }
  .ctd-form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ctd-form-keys { grid-template-columns: 1fr; }
  .ctd-sec-body { padding: var(--sp-2, 8px); }
}
`;
