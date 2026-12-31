import { uiServices } from "../engine/uiServices.js";
/*
 * lovelyPngPage.js — LovelyPNG Interactive PNG Studio Workbench (Material 3 Expressive).
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 *
 * Pure UI & event orchestration layer: all PNG parsing, decoding, 9-engine repair,
 * deep steganography search, APNG compositing, palette remapping, metadata/privacy,
 * and lossless compression run synchronously in ../core/lovelyPng/index.js.
 */

import { icon as iconSvg } from "./icons.js";
import { downloadBytes, fmtByteSize } from "./download.js";
import { createSpecialWorkbench } from "./specialWorkbench.js";
import { connectSpecialDraft, newDraftIdentity } from "./workspaceDrafts.js";
import { attachModalLifecycle, closeModalSurface } from "./modalLifecycle.js";
import { special as specialBridge } from "../engine/views.js";
import { attachAnchoredMenu } from "./anchoredMenu.js";
import { imageEvidenceFormat, LOVELY_PIC_URL } from "../engine/domains/lovelyPng.js";
import * as LP from "../engine/domains/lovelyPng.js";
import { createNumberStepper } from "./sharedControls.js";
import { createMosaicPanel } from "./mosaicPanel.js";

const STYLE_ID = "lovelypng-page-styles";
const MAX_UNDO_DEPTH = 48;

let _active = null;
let _pending = null;
let _pageSeq = 0;

export function ensureLovelyPngPageStyles(customHref) {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const link = document.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = customHref || new URL("./lovelyPngPage.css", import.meta.url).href;
  document.head.append(link);
}

function byteInput(source) {
  if (source instanceof Uint8Array) return new Uint8Array(source);
  if (ArrayBuffer.isView(source)) {
    return new Uint8Array(source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength));
  }
  if (source instanceof ArrayBuffer) return new Uint8Array(source.slice(0));
  if (Array.isArray(source)) return Uint8Array.from(source);
  return null;
}

export function setPendingLovelyPng(bytes, name) {
  const u8 = byteInput(bytes);
  _pending = u8 ? { bytes: u8, name: String(name || "image.png") } : null;
}

export function takePendingLovelyPng() {
  const p = _pending;
  _pending = null;
  return p;
}

export function destroyLovelyPngPage() {
  _pageSeq++;
  if (_active && typeof _active.dispose === "function") {
    try {
      _active.dispose();
    } catch {
      /* ignore */
    }
  }
  _active = null;
}

export const disposeLovelyPngPage = destroyLovelyPngPage;

// ---------------------------------------------------------------------------
// DOM, Localization & Formatting Helpers
// ---------------------------------------------------------------------------

const numberControls = new WeakMap();
function el(tag, attrs = {}, ...children) {
  const numeric = tag === "input" && (attrs?.type === "number" || attrs?.inputmode === "numeric");
  const control = numeric ? createNumberStepper({ value: attrs.value, min: attrs.min, max: attrs.max, step: attrs.step || 1,
    ariaLabel: attrs["aria-label"] || attrs.title || "", className: "lpng-stepper" }) : null;
  const node = control?.input || document.createElement(tag);
  if (control) numberControls.set(node, control.wrap);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (control && ["type", "inputmode", "min", "max", "step"].includes(k)) continue;
    if (k === "class") node.className = control ? `stepper-inp ${v.replace(/\blpng-input\b/g, "")}` : v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "style" && typeof v === "string") node.setAttribute("style", v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? numberControls.get(c) || c : document.createTextNode(String(c)));
  }
  if (control) { node.removeAttribute("style"); control.wrap.style.maxWidth = "100%"; }
  if (tag === "input" && node.type === "range") node.classList.add("m3-slider");
  if (tag === "input" && !control && node.matches('.lpng-input')) node.classList.add("control-input");
  if (tag === "textarea") node.classList.add("control-textarea");
  if (tag === "input" && node.type === "color") node.classList.add("control-color");
  if (tag === "button" && node.matches(".lpng-preset-card")) node.classList.add("btn", "btn-outlined");
  if (tag === "button" && node.matches(".lpng-pill, .lpng-bit-chip")) {
    node.classList.add("btn", "lpng-btn", "sm");
    node.setAttribute("aria-pressed", String(node.matches(".active, .on")));
  }
  return node;
}

function msym(name, cls = "") {
  const span = el("span", { class: cls ? `msym ${cls}` : "msym" });
  span.innerHTML = iconSvg(name);
  return span;
}

function isCn() {
  try {
    if (typeof window !== "undefined" && typeof uiServices.isCnBase === "function") {
      return Boolean(uiServices.isCnBase());
    }
  } catch {
    /* ignore */
  }
  return true;
}

function lpL(zh, en) {
  return isCn() ? zh : en;
}

function mkBtn(label, iconName, attrs = {}) {
  const kids = [];
  if (iconName) kids.push(msym(iconName));
  if (label) kids.push(el("span", {}, label));
  if (!label && attrs.title && !attrs["aria-label"]) attrs["aria-label"] = attrs.title;
  const classes = attrs.class || "lpng-btn";
  const variant = classes.includes("primary") ? "btn-filled" : classes.includes("tonal") ? "btn-tonal" : classes.includes("icon-only") ? "btn-icon" : "";
  return el("button", { type: "button", ...attrs, class: classes.includes("lpng-btn") ? `btn ${variant} ${classes}` : classes }, ...kids);
}

function switchField(input, label, expert = false) {
  return el("label", { class: `lpng-check-label${expert ? " lpng-expert-only" : ""}` },
    el("span", { class: "switch" }, input, el("span", { class: "track" }), el("span", { class: "knob" })), label);
}

function safeFileBase(name) {
  return (
    String(name || "lovelypng")
      .replace(/\.png$/i, "")
      .replace(/[\\/:*?"<>|]+/g, "_")
      .slice(0, 72) || "lovelypng"
  );
}

function hex8(u32) {
  return `0x${(u32 >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

function rgbToHex(r, g, b) {
  const p = (n) => Math.max(0, Math.min(255, n | 0)).toString(16).padStart(2, "0");
  return `#${p(r)}${p(g)}${p(b)}`;
}

function rgbaToHex(r, g, b, a) {
  const p = (n) => Math.max(0, Math.min(255, n | 0)).toString(16).padStart(2, "0");
  return `#${p(r)}${p(g)}${p(b)}${p(a)}`.toUpperCase();
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function paintRgbaToCanvas(canvas, rgba, flipH = false) {
  if (!canvas || !rgba || !rgba.width || !rgba.height) return;
  const w = rgba.width;
  const h = rgba.height;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const src =
    rgba.data instanceof Uint8ClampedArray ? rgba.data : new Uint8ClampedArray(rgba.data);
  if (!flipH) {
    ctx.putImageData(new ImageData(src, w, h), 0, 0);
    return;
  }
  const mirrored = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const rowBase = y * w * 4;
    for (let x = 0; x < w; x++) {
      const sOff = rowBase + x * 4;
      const dOff = rowBase + (w - 1 - x) * 4;
      mirrored[dOff] = src[sOff];
      mirrored[dOff + 1] = src[sOff + 1];
      mirrored[dOff + 2] = src[sOff + 2];
      mirrored[dOff + 3] = src[sOff + 3];
    }
  }
  ctx.putImageData(new ImageData(mirrored, w, h), 0, 0);
}

function makeThumbCanvas(rgba, maxW = 140, maxH = 96) {
  const c = el("canvas");
  if (!rgba || !rgba.width || !rgba.height) return c;
  paintRgbaToCanvas(c, rgba);
  const scale = Math.min(maxW / rgba.width, maxH / rgba.height, 1);
  c.style.width = `${Math.max(1, Math.round(rgba.width * scale))}px`;
  c.style.height = `${Math.max(1, Math.round(rgba.height * scale))}px`;
  return c;
}

function copyToClipboard(text, onOk) {
  const str = String(text ?? "");
  if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(str)
      .then(() => onOk?.())
      .catch(() => fallbackCopy(str, onOk));
  } else {
    fallbackCopy(str, onOk);
  }
}

function fallbackCopy(str, onOk) {
  try {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    onOk?.();
  } catch {
    /* ignore */
  }
}

function readU16Be(buf, off) {
  return ((buf[off] << 8) | buf[off + 1]) & 0xffff;
}

function readU32Be(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

function describeChunkStructured(doc, chunk) {
  const rows = [];
  if (!chunk) return rows;
  const meta = LP.getChunkTypeInfo(chunk.typeBytes);
  rows.push([
    lpL("类型 / 分类", "Type / Category"),
    `${meta.display} · ${lpL(meta.plainNameZh, meta.plainNameEn)} (${meta.category})`,
  ]);
  rows.push([
    lpL("属性标志", "Ancillary Flags"),
    [
      meta.isCritical ? lpL("关键块", "Critical") : lpL("辅助块", "Ancillary"),
      meta.isPublic ? lpL("公开", "Public") : lpL("私有", "Private"),
      meta.isReservedValid ? lpL("保留位正常", "Reserved OK") : lpL("保留位异常", "Reserved Bad"),
      meta.isSafeToCopy ? lpL("安全复制", "Safe-to-Copy") : lpL("不可盲拷贝", "Unsafe-to-Copy"),
    ].join(" · "),
  ]);
  rows.push([
    lpL("载荷大小 / CRC", "Payload / CRC"),
    `${chunk.data.length} B · ${hex8(chunk.crc)} (${chunk.crcValid ? "OK" : "BAD"})`,
  ]);

  const d = chunk.data;
  if (chunk.type === "IHDR" && d.length === 13) {
    try {
      const ih = LP.parseIhdrBytes(d);
      const ct = LP.getColorTypeInfo(ih.colorType);
      rows.push([lpL("尺寸", "Dimensions"), `${ih.width} × ${ih.height}`]);
      rows.push([
        lpL("色彩 / 位深", "Color / Depth"),
        `${ct ? lpL(ct.labelZh, ct.labelEn) : ih.colorType} · ${ih.bitDepth}-bit`,
      ]);
      rows.push([
        lpL("交错 / 压缩 / 滤波", "Interlace / Comp / Filter"),
        `${ih.interlace === 1 ? "Adam7" : "None (0)"} / ${ih.compression} / ${ih.filter}`,
      ]);
    } catch (e) {
      rows.push([lpL("解析错误", "Parse Error"), e.message]);
    }
  } else if (chunk.type === "PLTE") {
    rows.push([lpL("调色板条目", "Palette Entries"), `${Math.floor(d.length / 3)} (${d.length % 3 === 0 ? "valid" : "remainder " + (d.length % 3)})`]);
  } else if (chunk.type === "gAMA" && d.length === 4) {
    const raw = readU32Be(d, 0);
    rows.push(["Gamma", `${(raw / 100000).toFixed(5)} (raw ${raw})`]);
  } else if (chunk.type === "sRGB" && d.length >= 1) {
    const intents = ["Perceptual (0)", "Relative Colorimetric (1)", "Saturation (2)", "Absolute Colorimetric (3)"];
    rows.push([lpL("渲染意图", "Rendering Intent"), intents[d[0]] || String(d[0])]);
  } else if (chunk.type === "pHYs" && d.length === 9) {
    const x = readU32Be(d, 0);
    const y = readU32Be(d, 4);
    const u = d[8];
    const dpiStr = u === 1 ? ` (~${Math.round(x * 0.0254)} × ${Math.round(y * 0.0254)} DPI)` : "";
    rows.push([lpL("物理密度", "Physical Density"), `${x} × ${y} ${u === 1 ? "px/m" : "aspect"}${dpiStr}`]);
  } else if (chunk.type === "bKGD") {
    if (d.length === 1) rows.push([lpL("背景索引", "BG Index"), `#${d[0]}`]);
    else if (d.length === 2) rows.push([lpL("背景灰度", "BG Gray"), String(readU16Be(d, 0))]);
    else if (d.length === 6) {
      rows.push([
        lpL("背景 RGB", "BG RGB"),
        `(${readU16Be(d, 0)}, ${readU16Be(d, 2)}, ${readU16Be(d, 4)})`,
      ]);
    }
  } else if (chunk.type === "tIME" && d.length === 7) {
    const t = LP.parseTimeChunk(doc);
    if (t) rows.push(["UTC", t.iso]);
  } else if (chunk.type === "acTL" && d.length === 8) {
    rows.push([
      lpL("总帧数 / 循环", "Frames / Plays"),
      `${readU32Be(d, 0)} frames · ${readU32Be(d, 4) === 0 ? lpL("无限循环", "Infinite") : readU32Be(d, 4)}`,
    ]);
  } else if (chunk.type === "fcTL" && d.length === 26) {
    const seq = readU32Be(d, 0);
    const w = readU32Be(d, 4);
    const h = readU32Be(d, 8);
    const x = readU32Be(d, 12);
    const y = readU32Be(d, 16);
    const num = readU16Be(d, 20);
    const den = readU16Be(d, 22);
    rows.push([lpL("序号 / 帧区", "Seq / Rect"), `#${seq} · ${w}×${h} @ (${x},${y})`]);
    rows.push([
      lpL("延迟 / Dispose / Blend", "Delay / Dispose / Blend"),
      `${num}/${den || 100}s (${LP.computeFrameDelayMs(num, den)}ms) · D=${d[24]} · B=${d[25]}`,
    ]);
  } else if (chunk.type === "tEXt" || chunk.type === "zTXt" || chunk.type === "iTXt") {
    const entries = LP.extractTextEntries(doc);
    const hit = entries.find((e) => e.chunkId === chunk.id);
    if (hit) {
      rows.push([lpL("键名", "Keyword"), hit.keyword]);
      rows.push([lpL("文本预览", "Text Preview"), hit.text.slice(0, 260) + (hit.text.length > 260 ? "…" : "")]);
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Main Workbench Renderer
// ---------------------------------------------------------------------------

/**
 * Mounts the full LovelyPNG interactive studio workbench into `container`.
 * @param {HTMLElement} container
 * @param {object} [op]
 */
export function renderLovelyPngPage(container, op = {}) {
  destroyLovelyPngPage();
  const seq = ++_pageSeq;
  ensureLovelyPngPageStyles();

  const presets = LP.listSamplePresets();
  const presetBlocks = LP.listPresetBlocks();

  const state = {
    disposed: false,
    name: "",
    sampleId: null,
    binaryKey: newDraftIdentity(),
    originalRawBytes: null,
    rawSourceBytes: null,
    originalDoc: null,
    doc: null,
    undoStack: [],
    redoStack: [],

    workspaceMode: "expert", // "easy" | "expert"
    activeTab: "chunks", // chunks | repair | deepSearch | apng | colorLab | metadata | optimize
    safetyMode: LP.EDIT_SAFETY_MODE.guided,
    selectedChunkId: null,
    hexPage: 0,

    // Canvas & visual modes
    zoomMode: "fit", // "fit" | number (percentage)
    zoomPercent: 100,
    compareMode: "single", // single | split | sideBySide | diffHeatmap
    splitRatio: 0.5,
    holdingOriginal: false,
    flipH: false,
    overlayMode: "normal", // normal | channel | filterHeatmap | bitPlane | stegoSpotlight | apngOffsetPlot
    overlayChannel: LP.CHANNEL_VIEW.rgba,
    bitPlaneChannel: LP.BIT_PLANE_CHANNEL.red,
    bitPlaneBit: 0,
    spotlightVisualMode: LP.STEGO_OVERLAY_VISUAL_MODE.regionSpotlight,
    showCarvedPreviewOnCanvas: false,

    // Preview options
    previewOptions: LP.defaultPreviewOptions(),
    hoverHighlightPaletteIndex: null,

    // Decoded buffers
    origDecode: null,
    modDecode: null,
    decodeError: null,
    currentDisplayRgba: null,

    // Engine C live alignment
    liveAlignActive: false,
    liveAlignStream: null,
    liveAlignW: 256,
    liveAlignH: 256,
    liveAlignRaf: 0,

    // Repair state
    repairDiagnosis: null,
    repairActions: [],
    repairCandidates: [],
    repairEmbeddedPngs: [],
    repairPreserveSideChannel: true,
    repairSalvageMode: LP.SALVAGE_MODE.padTransparent,
    repairCrossColorType: false,

    // Deep Search state
    deepSearchResult: null,
    deepSearchCategory: "all",
    activeFinding: null,
    customLsb: {
      channelOrder: "RGB",
      masks: [1, 1, 1, 0],
      scanOrder: LP.ZSTEG_SCAN_ORDER.xy,
      msbFirst: true,
      invert: false,
      byteOffset: 0,
      bitOffset: 0,
      maxBytes: 4096,
      lastResult: null,
    },

    // APNG state
    apngInfo: null,
    apngFrames: [],
    apngFrameIndex: 0,
    apngPlaying: false,
    apngTimer: 0,
    apngForensics: null,

    // Color Lab state
    selectedPaletteIndex: 0,
    swapSlotA: 0,
    swapSlotB: 1,
    swapRemapPixels: true,

    // Metadata & Privacy state
    privacyOpts: {
      keepAiInfo: false,
      stripTrailing: true,
      stripPhys: false,
      stripIccp: false,
      stripExif: true,
      stripTime: true,
      stripText: true,
    },

    // Optimize state
    optimizeOpts: LP.defaultOptimizeOptions(),
    optimizeResult: null,

    // Lightbox modal cleanup
    activeLightboxClose: null,
  };

  // ---- Root Page & Topbar ----
  const page = el("div", { class: "lpng-page is-expert", "data-lpng-root": "1" });
  const fileInput = el("input", {
    type: "file",
    accept: ".png,.apng,image/png,image/apng",
    class: "lpng-file-input",
    "aria-label": lpL("打开图像文件", "Open image file"),
  });
  const importChunkInput = el("input", {
    type: "file",
    class: "lpng-file-input",
    "aria-label": lpL("导入 Chunk 二进制", "Import Chunk Binary"),
  });

  const openBtn = mkBtn(lpL("打开图像", "Open image"), "upload", {
    class: "lpng-btn primary",
    "data-lp-action": "open",
  });
  const drop = el("button", { type: "button", class: "file-dropzone", "data-lp-drop": "", onclick: () => fileInput.click() },
    msym("cloud_upload"), el("span", { class: "file-dropzone-text" }, lpL("打开 PNG / APNG", "Open PNG / APNG")));

  const easyModeBtn = el(
    "button",
    {
      type: "button",
      class: "lpng-seg-btn",
      "data-lp-mode": "easy",
      "aria-pressed": "false",
    },
    el("span", {}, lpL("简易模式", "Easy"))
  );
  const expertModeBtn = el(
    "button",
    {
      type: "button",
      class: "lpng-seg-btn active",
      "data-lp-mode": "expert",
      "aria-pressed": "true",
    },
    el("span", {}, lpL("专家模式", "Expert"))
  );
  const modeSeg = el(
    "div",
    { class: "dir-seg lpng-seg", "data-segment-key": "lpng-mode", role: "group", "aria-label": lpL("工作模式", "Workspace Mode") },
    easyModeBtn,
    expertModeBtn
  );

  const undoBtn = mkBtn("", "undo", {
    class: "lpng-btn icon-only",
    "aria-label": lpL("撤销", "Undo"),
    "data-lp-action": "undo",
    title: "Ctrl+Z",
    disabled: true,
  });
  const redoBtn = mkBtn("", "redo", {
    class: "lpng-btn icon-only",
    "aria-label": lpL("重做", "Redo"),
    "data-lp-action": "redo",
    title: "Ctrl+Y",
    disabled: true,
  });
  const resetBtn = mkBtn("", "restart_alt", {
    class: "lpng-btn icon-only",
    "aria-label": lpL("恢复原图", "Reset"), title: lpL("恢复原图", "Reset"),
    "data-lp-action": "reset",
  });
  const exportBtn = mkBtn(lpL("导出 PNG", "Export PNG"), "download", {
    class: "lpng-btn tonal",
    title: lpL("导出 PNG", "Export PNG"),
    "aria-label": lpL("导出 PNG", "Export PNG"),
    "data-lp-action": "export",
  });
  const sendStegBtn = mkBtn(lpL("发至 StegSolve", "Send to StegSolve"), "grid_view", {
    class: "lpng-btn",
    title: lpL("发至 StegSolve", "Send to StegSolve"),
    "aria-label": lpL("发至 StegSolve", "Send to StegSolve"),
    "data-lp-action": "send-stegsolve",
  });
  let fileTicket = 0;

  const dirtyDot = el("span", { class: "lpng-dirty-dot", hidden: true, title: lpL("已修改", "Modified") });
  const fileNameEl = el("span", { class: "lpng-file-name", text: state.name });
  const fileMetaEl = el("span", { class: "lpng-file-meta", text: "" });
  const fileBadge = el("div", { class: "lpng-file-badge" }, dirtyDot, fileNameEl, fileMetaEl);

  const sampleTrigger = mkBtn("", "photo_library", { class: "icon-btn", "data-lp-samples": "", title: lpL("示例图片", "Sample images") });
  const sampleMenu = el("div", { class: "io-coding-more-menu" }, ...presets.map(p =>
    el("button", { type: "button", class: "io-coding-more-item", role: "menuitem", "data-lp-sample": p.id,
      onclick: () => loadSample(p.id) }, lpL(p.titleZh, p.titleEn))));
  const menu = attachAnchoredMenu(sampleTrigger, sampleMenu);
  const upstream = el("button", {
    type: "button", class: "btn btn-tonal about-repo-btn", title: "Tokeii0/LovelyPic", "data-lovely-full": "",
    onclick: () => window.open(LOVELY_PIC_URL, "_blank", "noopener,noreferrer"),
  }, document.querySelector("#btnRepo svg")?.cloneNode(true) || msym("code"), "GitHub");
  const extras = el("div", { class: "lpng-extras" }, upstream, sampleTrigger);
  if (op.title) op.title.insertBefore(extras, op.title.querySelector(".fav-btn"));
  const editActions = el("div", { class: "lpng-edit-actions" }, modeSeg, undoBtn, redoBtn, resetBtn, sendStegBtn);
  const topbar = el(
    "header",
    { class: "lpng-topbar" },
    el(
      "div",
      { class: "lpng-topbar-row" },
      openBtn,
      editActions,
      exportBtn
    ),
    fileBadge
  );

  const statusEl = el("div", {
    class: "lpng-status",
    role: "status",
    "aria-live": "polite",
  });

  function setStatus(msg, level = "info") {
    statusEl.textContent = msg;
    statusEl.dataset.level = level;
  }

  // ---- Left Pane: Main Interactive Canvas ----
  const compareDefs = [
    { id: "single", zh: "当前", en: "Current" },
    { id: "split", zh: "分屏卷帘", en: "Split Wipe" },
    { id: "sideBySide", zh: "并排", en: "Side-by-Side" },
    { id: "diffHeatmap", zh: "差异热图", en: "Diff Heat" },
  ];
  const compareBtns = new Map();
  const compareSeg = el(
    "div",
    { class: "dir-seg lpng-seg", "data-segment-key": "lpng-compare", role: "group", "aria-label": lpL("对比模式", "Compare Mode") },
    ...compareDefs.map((def) => {
      const b = el("button", {
        type: "button",
        class: `lpng-seg-btn${def.id === state.compareMode ? " active" : ""}`,
        "data-lp-compare": def.id,
        text: lpL(def.zh, def.en),
      });
      b.addEventListener("click", () => {
        state.compareMode = def.id;
        releaseOriginal();
        syncCompareButtons();
        renderCanvasSurface();
      });
      compareBtns.set(def.id, b);
      return b;
    })
  );

  function syncCompareButtons() {
    holdOriginalBtn?.setAttribute("aria-pressed", String(state.holdingOriginal));
    for (const [id, b] of compareBtns) {
      b.classList.toggle("active", state.compareMode === id);
      b.setAttribute("aria-pressed", String(state.compareMode === id));
    }
  }

  const holdOriginalBtn = mkBtn(lpL("按住看原图", "Hold to view original"), "visibility", {
    class: "lpng-btn sm", "data-lp-action": "hold-original", "data-control-kind": "momentary", "aria-pressed": "false",
    style: "touch-action:none;user-select:none",
  });
  function showOriginal() {
    if (state.disposed || !state.origDecode || state.holdingOriginal) return;
    state.holdingOriginal = true;
    holdOriginalBtn.setAttribute("aria-pressed", "true");
    renderCanvasSurface();
  }
  function releaseOriginal() {
    if (!state.holdingOriginal) return;
    state.holdingOriginal = false;
    holdOriginalBtn.setAttribute("aria-pressed", "false");
    if (!state.disposed) renderCanvasSurface();
  }
  holdOriginalBtn.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    holdOriginalBtn.setPointerCapture(e.pointerId);
    showOriginal();
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) holdOriginalBtn.addEventListener(name, releaseOriginal);
  holdOriginalBtn.addEventListener("keydown", e => {
    if (e.code !== "Space" && e.key !== "Enter") return;
    e.preventDefault();
    showOriginal();
  });
  holdOriginalBtn.addEventListener("keyup", e => {
    if (e.code !== "Space" && e.key !== "Enter") return;
    e.preventDefault();
    releaseOriginal();
  });
  holdOriginalBtn.addEventListener("contextmenu", e => e.preventDefault());
  const releaseHiddenOriginal = () => { if (document.hidden) releaseOriginal(); };
  window.addEventListener("blur", releaseOriginal);
  document.addEventListener("visibilitychange", releaseHiddenOriginal);

  const overlayDefs = [
    { id: "normal", zh: "正常", en: "Normal" },
    { id: "channel", zh: "通道", en: "Channel" },
    { id: "filterHeatmap", zh: "滤波热图", en: "Filter Heat" },
    { id: "bitPlane", zh: "位平面", en: "Bit Plane" },
    { id: "stegoSpotlight", zh: "隐写聚光灯", en: "Spotlight" },
  ];
  const overlayBtns = new Map();
  const overlaySeg = el(
    "div",
    { class: "dir-seg lpng-seg", "data-segment-key": "lpng-overlay", role: "group", "aria-label": lpL("画布图层", "Canvas Overlay") },
    ...overlayDefs.map((def) => {
      const b = el("button", {
        type: "button",
        class: `lpng-seg-btn${def.id === state.overlayMode ? " active" : ""}`,
        "data-lp-overlay": def.id,
        text: lpL(def.zh, def.en),
      });
      b.addEventListener("click", () => {
        state.overlayMode = def.id;
        state.showCarvedPreviewOnCanvas = false;
        syncOverlayControls();
        redecodeAndRender({ preserveOriginal: true });
      });
      overlayBtns.set(def.id, b);
      return b;
    })
  );

  const zoomPresets = ["fit", 50, 100, 200, 400, 800];
  const zoomBtns = new Map();
  const zoomSeg = el(
    "div",
    { class: "dir-seg lpng-seg", "data-segment-key": "lpng-zoom", role: "group", "aria-label": lpL("画布缩放", "Canvas Zoom") },
    ...zoomPresets.map((z) => {
      const b = el("button", {
        type: "button",
        class: `lpng-seg-btn${z === state.zoomMode ? " active" : ""}`,
        "data-lp-zoom": String(z),
        text: z === "fit" ? lpL("适配", "Fit") : `${z}%`,
      });
      b.addEventListener("click", () => {
        if (z === "fit") {
          state.zoomMode = "fit";
        } else {
          state.zoomMode = "custom";
          state.zoomPercent = z;
        }
        syncZoomButtons();
        applyCanvasZoom();
      });
      zoomBtns.set(z, b);
      return b;
    })
  );

  const liveAlignToggleBtn = mkBtn(lpL("拖拽对齐宽高", "Edge Align"), "crop", {
    class: "lpng-btn sm",
    "data-lp-action": "toggle-live-align",
  });
  const flipHBtn = mkBtn(lpL("水平镜像", "Flip H"), "swap_horiz", {
    class: "lpng-btn sm",
    title: lpL("水平镜像翻转画布", "Flip canvas horizontally"),
    "aria-pressed": "false",
    "data-lp-action": "flip-h",
  });
  function syncFlipHButton() {
    flipHBtn.classList.toggle("active", state.flipH);
    flipHBtn.setAttribute("aria-pressed", String(state.flipH));
  }
  const expandCanvasBtn = mkBtn("", "open_in_full", {
    class: "lpng-btn sm icon-only",
    title: lpL("放大检视画布", "Expand Canvas View"),
    "aria-label": lpL("放大检视画布", "Expand Canvas View"),
  });

  const overlaySubbar = el("div", { class: "lpng-subbar", hidden: true });
  const alignHudBar = el("div", { class: "lpng-align-hud", hidden: true });
  const viewport = el("div", { class: "lpng-viewport", "data-lp-viewport": "1" });
  const filterLegendBar = el("div", { class: "lpng-legend", hidden: true });

  // Hover pixel inspector & loupe
  const loupeCanvas = el("canvas", {
    class: "lpng-loupe-canvas",
    width: "9",
    height: "9",
    "aria-label": lpL("像素放大镜", "Pixel Loupe"),
  });
  const pixelSwatch = el("span", { class: "lpng-swatch-dot" });
  const pixelInfoEl = el("div", { class: "lpng-pixel-info" });
  const pixelBar = el("div", { class: "lpng-pixel-bar", hidden: true }, loupeCanvas, pixelSwatch, pixelInfoEl);

  // PNG structure proportion bar
  const propSummaryEl = el("span", { text: "" });
  const propBarEl = el("div", { class: "lpng-prop-bar", "data-lp-prop-bar": "1" });
  const propWrap = el(
    "div",
    { class: "lpng-prop-wrap" },
    el(
      "div",
      { class: "lpng-prop-head" },
      el("span", {}, lpL("PNG 结构定位条", "PNG Structure Map")),
      propSummaryEl
    ),
    propBarEl
  );

  const canvasCard = el(
    "section",
    { class: "lpng-card" },
    viewport,
    filterLegendBar,
    el(
      "div",
      { class: "lpng-canvas-controls" },
      zoomSeg,
      el("span", { class: "lpng-spacer" }),
      liveAlignToggleBtn,
      flipHBtn,
      expandCanvasBtn
    ),
    alignHudBar,
    el("div", { class: "lpng-canvas-controls" }, compareSeg, holdOriginalBtn, overlaySeg),
    overlaySubbar,
    pixelBar,
    propWrap
  );

  const canvasPane = el("div", { class: "lpng-canvas-pane" }, canvasCard);

  // ---- Right Pane: 7 Workshop Panels ----
  const tabDefs = [
    { id: "chunks", zh: "数据块", en: "Chunks" },
    { id: "repair", zh: "修复", en: "Repair" },
    { id: "deepSearch", zh: "深度搜索", en: "Deep Search" },
    { id: "apng", zh: "APNG", en: "APNG" },
    { id: "colorLab", zh: "色彩", en: "Color" },
    { id: "metadata", zh: "元数据与隐私", en: "Metadata" },
    { id: "optimize", zh: "无损优化", en: "Optimize" },
    { id: "mosaic", zh: "马赛克文字", en: "Mosaic text" },
  ];

  const tabBtns = new Map();
  const tabBadges = new Map();
  const tabBar = el(
    "nav",
    { class: "dir-seg lpng-tabs", "data-segment-key": "lpng-panels", role: "tablist", "aria-label": lpL("图像工具", "Image tools") },
    ...tabDefs.map((def) => {
      const badge = el("span", { class: "lpng-tab-badge", hidden: true });
      const b = el(
        "button",
        {
          type: "button",
          role: "tab",
          id: `lpng-tab-${def.id}`,
          "aria-controls": `lpng-panel-${def.id}`,
          class: `lpng-tab${def.id === state.activeTab ? " active" : ""}`,
          "data-lp-tab": def.id,
          "aria-selected": String(def.id === state.activeTab),
        },
        el("span", {}, lpL(def.zh, def.en)),
        badge
      );
      b.addEventListener("click", () => switchTab(def.id));
      tabBtns.set(def.id, b);
      tabBadges.set(def.id, badge);
      return b;
    })
  );

  const panels = {};
  for (const def of tabDefs) {
    panels[def.id] = el("section", {
      class: "lpng-panel",
      role: "tabpanel",
      id: `lpng-panel-${def.id}`,
      "aria-labelledby": `lpng-tab-${def.id}`,
      "data-lp-panel": def.id,
      hidden: def.id !== state.activeTab,
    });
  }

  const studioPane = el("div", { class: "lpng-studio-pane" }, tabBar, ...tabDefs.map((d) => panels[d.id]));
  let mosaicPanel = null;
  function openMosaic() {
    if (!mosaicPanel) {
      mosaicPanel = createMosaicPanel({ getImage: () => state.modDecode?.image || state.origDecode?.image, L: lpL, rich: true,
        numberInput: options => createNumberStepper(options).wrap });
      panels.mosaic.append(mosaicPanel.element);
      mosaicPanel.load();
    }
  }

  // mount() appends the bench once, after the file controls.
  const workbench = createSpecialWorkbench("op:lovelyPng", "lpng-workbench");
  workbench.config.append(canvasPane);
  workbench.data.append(studioPane);

  if (!op.title) page.append(extras);
  topbar.hidden = workbench.element.hidden = true;
  page.append(fileInput, importChunkInput, drop, topbar, statusEl);
  container.append(page);
  workbench.mount(page);

  // ---------------------------------------------------------------------------
  // Core Document Lifecycle, Undo/Redo, & Decode Pipeline
  // ---------------------------------------------------------------------------

  function stopApngPlayback() {
    state.apngPlaying = false;
    if (state.apngTimer) {
      clearTimeout(state.apngTimer);
      state.apngTimer = 0;
    }
  }

  function exitLiveAlign(silent = false) {
    if (state.liveAlignRaf) {
      cancelAnimationFrame(state.liveAlignRaf);
      state.liveAlignRaf = 0;
    }
    state.liveAlignActive = false;
    state.liveAlignStream = null;
    liveAlignToggleBtn.classList.remove("active");
    alignHudBar.hidden = true;
    if (!silent) renderCanvasSurface();
  }

  function syncToolbarState() {
    const isDirty = state.undoStack.length > 0;
    dirtyDot.hidden = !isDirty;
    fileNameEl.textContent = state.name;
    if (state.doc) {
      const ih = state.doc.parseIhdr();
      const dimTxt = ih ? `${ih.width}×${ih.height}` : lpL("IHDR 损坏", "Bad IHDR");
      fileMetaEl.textContent = `${dimTxt} · ${fmtByteSize(state.doc.totalByteSize())} · ${state.doc.chunks.length} chunks`;
    } else {
      fileMetaEl.textContent = "";
    }
    undoBtn.disabled = state.undoStack.length === 0;
    redoBtn.disabled = state.redoStack.length === 0;
    undoBtn.title =
      state.undoStack.length > 0
        ? `${lpL("撤销", "Undo")}: ${lpL(
            state.undoStack[state.undoStack.length - 1].labelZh,
            state.undoStack[state.undoStack.length - 1].labelEn
          )} (Ctrl+Z)`
        : lpL("撤销", "Undo");
    redoBtn.title =
      state.redoStack.length > 0
        ? `${lpL("重做", "Redo")}: ${lpL(
            state.redoStack[state.redoStack.length - 1].labelZh,
            state.redoStack[state.redoStack.length - 1].labelEn
          )} (Ctrl+Y)`
        : lpL("重做", "Redo");
  }

  function getEffectivePreviewOptions() {
    const disabledChunkIds = state.doc
      ? state.doc.chunks.filter((c) => c.muted).map((c) => c.id)
      : [];
    return {
      ...state.previewOptions,
      channel: state.overlayMode === "channel" ? state.overlayChannel : LP.CHANNEL_VIEW.rgba,
      highlightPaletteIndex:
        state.hoverHighlightPaletteIndex !== null
          ? state.hoverHighlightPaletteIndex
          : state.previewOptions.highlightPaletteIndex,
      disabledChunkIds,
    };
  }

  function decodeBoth({ preserveOriginal = false } = {}) {
    if (!state.doc) return;
    if (!preserveOriginal) {
      try {
        state.origDecode = state.originalDoc ? LP.decodeDocument(state.originalDoc) : null;
      } catch {
        state.origDecode = null;
      }
    }
    try {
      state.modDecode = LP.decodeDocument(state.doc, getEffectivePreviewOptions());
      state.decodeError = null;
    } catch (err) {
      state.modDecode = null;
      state.decodeError = err;
    }
  }

  function refreshApngCache() {
    stopApngPlayback();
    state.apngInfo = state.doc ? LP.parseApngInfo(state.doc) : null;
    state.apngForensics = state.doc ? LP.analyzeApngForensics(state.doc) : null;
    state.apngFrames = [];
    if (state.apngInfo && state.apngInfo.frames.length > 0) {
      try {
        state.apngFrames = LP.decodeApngFrames(state.doc);
      } catch {
        state.apngFrames = [];
      }
    }
    if (state.apngFrameIndex >= state.apngFrames.length) {
      state.apngFrameIndex = 0;
    }
  }

  function updateTabBadges() {
    if (!state.doc) return;
    const diag = state.repairDiagnosis;
    const repB = tabBadges.get("repair");
    if (diag && diag.issues.length > 0) {
      repB.hidden = false;
      repB.className = diag.isDamaged ? "lpng-tab-badge alert" : "lpng-tab-badge";
      repB.textContent = String(diag.issues.length);
    } else {
      repB.hidden = true;
    }

    const dsB = tabBadges.get("deepSearch");
    if (state.deepSearchResult && state.deepSearchResult.findings.length > 0) {
      dsB.hidden = false;
      dsB.className = "lpng-tab-badge alert";
      dsB.textContent = String(state.deepSearchResult.findings.length);
    } else {
      dsB.hidden = true;
    }

    const apB = tabBadges.get("apng");
    if (state.apngInfo && state.apngInfo.frames.length > 0) {
      apB.hidden = false;
      apB.className = "lpng-tab-badge";
      apB.textContent = `${state.apngInfo.frames.length}f`;
    } else {
      apB.hidden = true;
    }
  }

  function refreshDiagnostics() {
    if (!state.doc) return;
    try {
      state.repairDiagnosis = LP.diagnosePngRepair(state.rawSourceBytes, state.doc);
    } catch {
      state.repairDiagnosis = null;
    }
  }

  function fullRefresh({ preserveOriginal = true, recheckRepair = true } = {}) {
    if (!state.doc) return;
    mosaicPanel?.dispose(); mosaicPanel = null; panels.mosaic.replaceChildren();
    if (state.selectedChunkId == null || !state.doc.chunkById(state.selectedChunkId)) {
      state.selectedChunkId = state.doc.chunks[0]?.id ?? null;
    }
    decodeBoth({ preserveOriginal });
    refreshApngCache();
    if (recheckRepair) refreshDiagnostics();
    syncToolbarState();
    updateTabBadges();
    syncOverlayControls();
    renderCanvasSurface();
    renderProportionBar();
    renderActivePanel();
  }

  function redecodeAndRender({ preserveOriginal = true } = {}) {
    decodeBoth({ preserveOriginal });
    renderCanvasSurface();
    renderProportionBar();
    if (state.activeTab === "chunks" || state.activeTab === "colorLab") {
      renderActivePanel();
    }
  }

  function commitDoc(nextDoc, labelZh, labelEn, { clearDeepSearch = false } = {}) {
    exitLiveAlign(true);
    const prevSnapshot = state.doc ? state.doc.clone() : null;
    if (prevSnapshot) {
      state.undoStack.push({
        labelZh,
        labelEn,
        doc: prevSnapshot,
        rawSourceBytes: state.rawSourceBytes ? new Uint8Array(state.rawSourceBytes) : null,
        selectedChunkId: state.selectedChunkId,
      });
      if (state.undoStack.length > MAX_UNDO_DEPTH) {
        state.undoStack.shift();
      }
      state.redoStack.length = 0;
    }
    state.doc = nextDoc;
    state.rawSourceBytes = nextDoc.toBytes();
    state.optimizeResult = null;
    if (clearDeepSearch) {
      state.deepSearchResult = null;
      state.activeFinding = null;
      if (state.overlayMode === "stegoSpotlight") state.overlayMode = "normal";
    }
    fullRefresh({ preserveOriginal: true, recheckRepair: true });
    draft.changed();
    setStatus(lpL(`已执行：${labelZh}`, `Applied: ${labelEn}`), "ok");
  }

  function undo() {
    if (state.undoStack.length === 0) return;
    exitLiveAlign(true);
    const entry = state.undoStack.pop();
    state.redoStack.push({
      labelZh: entry.labelZh,
      labelEn: entry.labelEn,
      doc: state.doc.clone(),
      rawSourceBytes: state.rawSourceBytes ? new Uint8Array(state.rawSourceBytes) : null,
      selectedChunkId: state.selectedChunkId,
    });
    state.doc = entry.doc;
    state.rawSourceBytes = entry.rawSourceBytes || entry.doc.toBytes();
    state.selectedChunkId = entry.selectedChunkId;
    state.optimizeResult = null;
    fullRefresh({ preserveOriginal: true, recheckRepair: true });
    draft.changed();
    setStatus(lpL(`已撤销：${entry.labelZh}`, `Undid: ${entry.labelEn}`), "info");
  }

  function redo() {
    if (state.redoStack.length === 0) return;
    exitLiveAlign(true);
    const entry = state.redoStack.pop();
    state.undoStack.push({
      labelZh: entry.labelZh,
      labelEn: entry.labelEn,
      doc: state.doc.clone(),
      rawSourceBytes: state.rawSourceBytes ? new Uint8Array(state.rawSourceBytes) : null,
      selectedChunkId: state.selectedChunkId,
    });
    state.doc = entry.doc;
    state.rawSourceBytes = entry.rawSourceBytes || entry.doc.toBytes();
    state.selectedChunkId = entry.selectedChunkId;
    state.optimizeResult = null;
    fullRefresh({ preserveOriginal: true, recheckRepair: true });
    draft.changed();
    setStatus(lpL(`已重做：${entry.labelZh}`, `Redid: ${entry.labelEn}`), "info");
  }

  function resetToOriginal() {
    if (!state.originalDoc) return;
    state.flipH = false;
    syncFlipHButton();
    commitDoc(state.originalDoc.clone(), "恢复至原始图像", "Reset to Original", { clearDeepSearch: true });
    if (state.originalRawBytes) {
      state.rawSourceBytes = new Uint8Array(state.originalRawBytes);
      refreshDiagnostics();
      updateTabBadges();
      renderActivePanel();
    }
  }

  function loadDocumentInstance(doc, name, { rawBytes = null, sampleId = null } = {}) {
    fileTicket++;
    drop.hidden = true;
    topbar.hidden = workbench.element.hidden = false;
    exitLiveAlign(true);
    stopApngPlayback();
    state.name = name || "image.png";
    state.sampleId = sampleId;
    state.binaryKey = newDraftIdentity();
    state.originalDoc = doc.clone();
    state.doc = doc.clone();
    const raw = rawBytes ? new Uint8Array(rawBytes) : doc.toBytes();
    state.originalRawBytes = new Uint8Array(raw);
    state.rawSourceBytes = new Uint8Array(raw);
    state.undoStack = [];
    state.redoStack = [];
    state.selectedChunkId = state.doc.chunks[0]?.id ?? null;
    state.hexPage = 0;
    state.compareMode = "single";
    state.holdingOriginal = false;
    state.flipH = false;
    syncFlipHButton();
    state.overlayMode = "normal";
    state.showCarvedPreviewOnCanvas = false;
    state.previewOptions = LP.defaultPreviewOptions();
    state.hoverHighlightPaletteIndex = null;
    state.repairActions = [];
    state.repairCandidates = [];
    state.repairEmbeddedPngs = [];
    state.deepSearchResult = null;
    state.deepSearchCategory = "all";
    state.activeFinding = null;
    state.customLsb.lastResult = null;
    state.apngFrameIndex = 0;
    state.selectedPaletteIndex = 0;
    state.swapSlotA = 0;
    state.swapSlotB = 1;
    state.optimizeResult = null;
    syncCompareButtons();
    fullRefresh({ preserveOriginal: false, recheckRepair: true });
  }

  function loadRawBytes(bytes, name = "image.png") {
    const raw = byteInput(bytes);
    if (!raw || raw.length < 8) {
      setStatus(lpL("文件过短，不是有效的 PNG 数据（需 ≥ 8 字节）", "Input too short for PNG (requires >= 8 bytes)"), "error");
      return;
    }
    const format = imageEvidenceFormat(raw);
    if (format !== "png" && (format || !/\.a?png$/i.test(name))) {
      setStatus(lpL("仅支持 PNG / APNG", "PNG / APNG only"), "error");
      return;
    }
    try {
      const doc = LP.PngDocument.fromBytes(raw);
      loadDocumentInstance(doc, name, { rawBytes: raw, sampleId: null });
      draft.changed();
      const diag = state.repairDiagnosis;
      if (diag && diag.isDamaged) {
        setStatus(
          lpL(
            `已载入 ${name}，检测到 ${diag.issues.length} 项结构或尺寸异常`,
            `Loaded ${name} — ${diag.issues.length} issue(s) detected; open Repair Studio to fix`
          ),
          "warn"
        );
      } else {
        setStatus("");
      }
    } catch (err) {
      setStatus(lpL(`解析失败：${err.message}`, `Parse failed: ${err.message}`), "error");
    }
  }

  function loadSample(id) {
    try {
      const doc = LP.generateSamplePng(id);
      loadDocumentInstance(doc, `${id}.png`, { sampleId: id });
      setStatus("");
    } catch (err) {
      setStatus(lpL(`样本加载失败：${err.message}`, `Sample load failed: ${err.message}`), "error");
    }
  }

  async function loadFileObj(file) {
    if (!file) return;
    const ticket = ++fileTicket;
    try {
      const format = imageEvidenceFormat(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
      if (format !== "png" && (format || !/\.a?png$/i.test(file.name))) throw new Error(lpL("仅支持 PNG / APNG", "PNG / APNG only"));
      const buf = new Uint8Array(await file.arrayBuffer());
      if (ticket !== fileTicket || state.disposed) return;
      loadRawBytes(buf, file.name || "pasted.png");
    } catch (err) {
      if (ticket !== fileTicket || state.disposed) return;
      setStatus(lpL(`读取文件失败：${err.message}`, `Failed to read file: ${err.message}`), "error");
    }
  }

  // ---------------------------------------------------------------------------
  // Canvas Rendering, Compare Modes, Overlays, Live Edge Align & Pixel Loupe
  // ---------------------------------------------------------------------------

  function syncZoomButtons() {
    for (const [z, b] of zoomBtns) {
      const on = z === "fit" ? state.zoomMode === "fit" : state.zoomMode === "custom" && state.zoomPercent === z;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    }
  }

  function computeDisplayDims(rgba) {
    if (!rgba || !rgba.width || !rgba.height) return { w: 1, h: 1, scale: 1 };
    if (state.zoomMode === "fit") {
      const vpW = Math.max(240, viewport.clientWidth - 40);
      const vpH = Math.max(220, Math.min(520, viewport.clientHeight - 40 || 420));
      const scale = Math.min(vpW / rgba.width, vpH / rgba.height, 2.5);
      const eff = Math.max(0.1, scale);
      return {
        w: Math.max(1, Math.round(rgba.width * eff)),
        h: Math.max(1, Math.round(rgba.height * eff)),
        scale: eff,
      };
    }
    const eff = Math.max(0.1, Math.min(10, state.zoomPercent / 100));
    return {
      w: Math.max(1, Math.round(rgba.width * eff)),
      h: Math.max(1, Math.round(rgba.height * eff)),
      scale: eff,
    };
  }

  function applyCanvasZoom() {
    const rgba = state.currentDisplayRgba;
    if (!rgba) return;
    const { w, h, scale } = computeDisplayDims(rgba);
    const pix =
      scale >= 1.5 ||
      state.overlayMode === "bitPlane" ||
      state.overlayMode === "filterHeatmap" ||
      state.overlayMode === "stegoSpotlight" ||
      state.compareMode === "diffHeatmap";
    for (const c of viewport.querySelectorAll("canvas.lpng-canvas")) {
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      c.classList.toggle("pixelated", pix);
    }
    const splitBox = viewport.querySelector(".lpng-split-container");
    if (splitBox) {
      splitBox.style.width = `${w}px`;
      splitBox.style.height = `${h}px`;
    }
  }

  function getActiveBaseRgba() {
    // If APNG workshop is active and we have decoded frames, display selected APNG frame
    if (
      state.activeTab === "apng" &&
      state.apngFrames.length > 0 &&
      state.apngFrameIndex < state.apngFrames.length &&
      state.overlayMode !== "apngOffsetPlot"
    ) {
      return state.apngFrames[state.apngFrameIndex].image;
    }
    return state.modDecode ? state.modDecode.image : null;
  }

  function computeRenderedRgba() {
    if (state.overlayMode === "apngOffsetPlot") {
      return LP.renderApngOffsetPlot(state.doc, 512, 384);
    }
    if (
      state.overlayMode === "stegoSpotlight" &&
      state.activeFinding &&
      state.activeFinding.target?.type === "apngOffsetPlot"
    ) {
      return LP.renderApngOffsetPlot(state.doc, 512, 384);
    }
    if (
      state.overlayMode === "stegoSpotlight" &&
      state.showCarvedPreviewOnCanvas &&
      state.activeFinding &&
      state.activeFinding.openablePngBytes
    ) {
      try {
        const subDoc = LP.PngDocument.fromBytes(state.activeFinding.openablePngBytes);
        return LP.decodeDocument(subDoc).image;
      } catch {
        /* fallback */
      }
    }

    const base = getActiveBaseRgba();
    if (!base) return null;

    if (state.overlayMode === "filterHeatmap") {
      const filters = state.modDecode ? state.modDecode.rawFilters : null;
      return LP.renderFilterHeatmap(base, filters, 0.58);
    }
    if (state.overlayMode === "bitPlane") {
      return LP.renderBitPlane(base, state.bitPlaneChannel, state.bitPlaneBit);
    }
    if (state.overlayMode === "stegoSpotlight" && state.activeFinding) {
      return LP.renderStegoSpotlightOverlay(base, state.activeFinding, state.spotlightVisualMode);
    }
    return base;
  }

  function syncOverlayControls() {
    for (const [id, b] of overlayBtns) {
      b.classList.toggle("active", state.overlayMode === id);
      b.setAttribute("aria-pressed", String(state.overlayMode === id));
    }

    overlaySubbar.replaceChildren();
    filterLegendBar.replaceChildren();
    filterLegendBar.hidden = true;

    if (state.overlayMode === "channel") {
      overlaySubbar.hidden = false;
      const channels = el("div", { class: "dir-seg", "data-segment-key": "lpng-channel", role: "group", "aria-label": lpL("隔离通道", "Channel") });
      overlaySubbar.append(channels);
      const chList = [
        [LP.CHANNEL_VIEW.rgba, "RGBA"],
        [LP.CHANNEL_VIEW.red, "R"],
        [LP.CHANNEL_VIEW.green, "G"],
        [LP.CHANNEL_VIEW.blue, "B"],
        [LP.CHANNEL_VIEW.alpha, "Alpha"],
        [LP.CHANNEL_VIEW.matte, lpL("白底合成", "Matte")],
      ];
      for (const [val, lbl] of chList) {
        const b = el("button", {
          type: "button",
          class: `lpng-pill${state.overlayChannel === val ? " active" : ""}`,
          text: lbl,
        });
        b.addEventListener("click", () => {
          state.overlayChannel = val;
          syncOverlayControls();
          redecodeAndRender({ preserveOriginal: true });
        });
        channels.append(b);
      }
    } else if (state.overlayMode === "bitPlane") {
      overlaySubbar.hidden = false;
      const channels = el("div", { class: "dir-seg", "data-segment-key": "lpng-bit-channel", role: "group", "aria-label": lpL("通道", "Channel") });
      const bits = el("div", { class: "dir-seg", "data-segment-key": "lpng-bit", role: "group", "aria-label": lpL("位平面", "Bit") });
      overlaySubbar.append(channels, bits);
      for (const info of Object.values(LP.BIT_PLANE_CHANNEL_INFO)) {
        const b = el("button", {
          type: "button",
          class: `lpng-pill${state.bitPlaneChannel === info.id ? " active" : ""}`,
          text: lpL(info.labelZh, info.labelEn),
        });
        b.addEventListener("click", () => {
          state.bitPlaneChannel = info.id;
          syncOverlayControls();
          renderCanvasSurface();
        });
        channels.append(b);
      }
      for (let bit = 0; bit <= 7; bit++) {
        const b = el("button", {
          type: "button",
          class: `lpng-bit-chip${state.bitPlaneBit === bit ? " on" : ""}`,
          text: String(bit),
        });
        b.addEventListener("click", () => {
          state.bitPlaneBit = bit;
          syncOverlayControls();
          renderCanvasSurface();
        });
        bits.append(b);
      }
    } else if (state.overlayMode === "filterHeatmap") {
      overlaySubbar.hidden = true;
      const stats = LP.analyzeScanlineFilters(state.modDecode?.rawFilters || []);
      filterLegendBar.hidden = false;
      for (let f = 0; f < 5; f++) {
        const [r, g, b] = LP.filterColorRgb(f);
        const pct = stats.totalRows > 0 ? ((stats.counts[f] * 100) / stats.totalRows).toFixed(1) : "0.0";
        filterLegendBar.append(
          el(
            "span",
            { class: "lpng-legend-item" },
            el("span", { class: "lpng-legend-dot", style: `background:rgb(${r},${g},${b})` }),
            `${f}: ${LP.filterName(f)} (${stats.counts[f]} / ${pct}%)`
          )
        );
      }
    } else if (state.overlayMode === "stegoSpotlight") {
      overlaySubbar.hidden = false;
      if (!state.activeFinding) {
        overlaySubbar.append(
          el("span", {
            class: "lpng-sample-label",
            text: lpL("尚未选中隐写命中项 — 请先在「深度搜索」中运行扫描并点击命中项", "No active finding — run Deep Search and select a hit"),
          }),
          mkBtn(lpL("前往深度搜索", "Go to Deep Search"), "travel_explore", {
            class: "lpng-btn sm primary",
            onclick: () => switchTab("deepSearch"),
          })
        );
      } else {
        overlaySubbar.append(
          el("span", { class: "lpng-badge primary", text: lpL(state.activeFinding.headlineZh, state.activeFinding.headlineEn) })
        );
        for (const m of Object.values(LP.STEGO_OVERLAY_VISUAL_MODE_INFO)) {
          const b = el("button", {
            type: "button",
            class: `lpng-pill${state.spotlightVisualMode === m.id && !state.showCarvedPreviewOnCanvas ? " active" : ""}`,
            "data-lp-spotlight-mode": m.id,
            text: lpL(m.labelZh, m.labelEn),
          });
          b.addEventListener("click", () => {
            state.spotlightVisualMode = m.id;
            state.showCarvedPreviewOnCanvas = false;
            syncOverlayControls();
            renderCanvasSurface();
          });
          overlaySubbar.append(b);
        }
        if (state.activeFinding.openablePngBytes) {
          const carvedBtn = el("button", {
            type: "button",
            class: `lpng-pill${state.showCarvedPreviewOnCanvas ? " active" : ""}`,
            text: lpL("查看内嵌图", "Preview Carved PNG"),
          });
          carvedBtn.addEventListener("click", () => {
            state.showCarvedPreviewOnCanvas = !state.showCarvedPreviewOnCanvas;
            syncOverlayControls();
            renderCanvasSurface();
          });
          overlaySubbar.append(carvedBtn);
        }
        overlaySubbar.append(
          mkBtn(lpL("关闭聚光灯", "Close"), "close", {
            class: "lpng-btn sm",
            onclick: () => {
              state.overlayMode = "normal";
              state.showCarvedPreviewOnCanvas = false;
              syncOverlayControls();
              renderCanvasSurface();
            },
          })
        );
      }
    } else if (state.overlayMode === "apngOffsetPlot") {
      overlaySubbar.hidden = false;
      overlaySubbar.append(
        el("span", { class: "lpng-badge primary", text: lpL("APNG 帧 (x, y) 偏移散点图", "APNG Frame Offset Scatter Plot") }),
        mkBtn(lpL("下载散点图 PNG", "Download Plot PNG"), "download", {
          class: "lpng-btn sm",
          onclick: () => {
            const plot = LP.renderApngOffsetPlot(state.doc, 512, 384);
            const pngBytes = LP.buildPngDocumentFromRgba(plot).toBytes();
            downloadBytes(pngBytes, `${safeFileBase(state.name)}_apng_offsets.png`, "image/png");
          },
        }),
        mkBtn(lpL("返回正常视图", "Back to Normal"), "close", {
          class: "lpng-btn sm",
          onclick: () => {
            state.overlayMode = "normal";
            syncOverlayControls();
            renderCanvasSurface();
          },
        })
      );
    } else {
      overlaySubbar.hidden = true;
    }
  }

  function handleCanvasPointerInspect(canvas, rgba, evt) {
    if (!rgba || !rgba.width || !rgba.height) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawPx = Math.floor(((evt.clientX - rect.left) * rgba.width) / rect.width);
    const px = state.flipH ? rgba.width - 1 - rawPx : rawPx;
    const py = Math.floor(((evt.clientY - rect.top) * rgba.height) / rect.height);
    if (px < 0 || py < 0 || px >= rgba.width || py >= rgba.height) return;

    let sample = null;
    if (state.modDecode && state.modDecode.image.width === rgba.width && state.modDecode.image.height === rgba.height) {
      sample = LP.inspectPixel(state.modDecode, px, py);
    }
    const off = (py * rgba.width + px) * 4;
    const r = sample ? sample.rgba[0] : rgba.data[off];
    const g = sample ? sample.rgba[1] : rgba.data[off + 1];
    const b = sample ? sample.rgba[2] : rgba.data[off + 2];
    const a = sample ? sample.rgba[3] : rgba.data[off + 3];

    pixelSwatch.style.backgroundColor = `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`;
    const parts = [
      `(${px}, ${py})`,
      `RGBA(${r}, ${g}, ${b}, ${a})`,
      rgbaToHex(r, g, b, a),
    ];
    if (sample && sample.paletteIndex !== null) {
      parts.push(`PLTE #${sample.paletteIndex}`);
    }
    if (sample && sample.scanlineFilter !== null) {
      parts.push(`Filter ${sample.scanlineFilter}:${LP.filterName(sample.scanlineFilter)}`);
    }
    pixelInfoEl.textContent = parts.join("  ·  ");
    pixelBar.hidden = false;

    // Draw 9x9 pixel loupe
    const lctx = loupeCanvas.getContext("2d");
    if (lctx) {
      const imgData = lctx.createImageData(9, 9);
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const sx = state.flipH ? px - dx : px + dx;
          const sy = py + dy;
          const dOff = ((dy + 4) * 9 + (dx + 4)) * 4;
          if (sx >= 0 && sy >= 0 && sx < rgba.width && sy < rgba.height) {
            const sOff = (sy * rgba.width + sx) * 4;
            imgData.data[dOff] = rgba.data[sOff];
            imgData.data[dOff + 1] = rgba.data[sOff + 1];
            imgData.data[dOff + 2] = rgba.data[sOff + 2];
            imgData.data[dOff + 3] = rgba.data[sOff + 3];
          } else {
            imgData.data[dOff] = 30;
            imgData.data[dOff + 1] = 30;
            imgData.data[dOff + 2] = 34;
            imgData.data[dOff + 3] = 255;
          }
        }
      }
      lctx.putImageData(imgData, 0, 0);
      lctx.strokeStyle = "#ffffff";
      lctx.lineWidth = 0.6;
      lctx.strokeRect(4, 4, 1, 1);
    }
  }

  function renderLiveAlignHud() {
    if (!state.liveAlignActive || !state.liveAlignStream) {
      alignHudBar.hidden = true;
      return;
    }
    alignHudBar.hidden = false;
    const st = state.liveAlignStream;
    const stride = LP.scanlineStrideBytes(st.colorType, st.bitDepth, state.liveAlignW);
    const expected = stride * state.liveAlignH;
    const actual = st.rawBytes.length;
    const delta = expected - actual;
    const autoH = stride > 0 ? Math.max(1, Math.min(16384, Math.floor(actual / stride))) : state.liveAlignH;

    alignHudBar.replaceChildren();
    const wInput = el("input", {
      type: "text", inputmode: "numeric",
      class: "lpng-input sm mono",
      min: "1",
      max: "16384",
      value: String(state.liveAlignW),
      style: "width:84px",
      "aria-label": "Width",
    });
    const hInput = el("input", {
      type: "text", inputmode: "numeric",
      class: "lpng-input sm mono",
      min: "1",
      max: "16384",
      value: String(state.liveAlignH),
      style: "width:84px",
      "aria-label": "Height",
    });
    const commitAlignDims = (nw, nh) => {
      state.liveAlignW = Math.max(1, Math.min(16384, Math.round(nw) || 1));
      state.liveAlignH = Math.max(1, Math.min(16384, Math.round(nh) || 1));
      scheduleLiveAlignRepaint();
      renderLiveAlignHud();
    };
    wInput.addEventListener("input", () => commitAlignDims(Number(wInput.value), state.liveAlignH));
    hInput.addEventListener("input", () => commitAlignDims(state.liveAlignW, Number(hInput.value)));

    const fitBadge = el("span", {
      class: `lpng-badge ${delta === 0 ? "ok" : "warn"}`,
      text:
        delta === 0
          ? lpL(`字节完美匹配 (${actual} B)`, `Exact Fit (${actual} B)`)
          : lpL(`差值 ${delta > 0 ? "+" : ""}${delta} B (实有 ${actual} B)`, `Delta ${delta > 0 ? "+" : ""}${delta} B (IDAT ${actual} B)`),
    });

    alignHudBar.append(
      el("span", { class: "lpng-badge primary", text: lpL("实时边缘对齐", "Live Align") }),
      el("label", { class: "lpng-row" }, "W:", wInput),
      el("label", { class: "lpng-row" }, "H:", hInput),
      mkBtn(lpL(`按宽算高 (${autoH})`, `Auto H (${autoH})`), null, {
        class: "lpng-btn sm",
        onclick: () => commitAlignDims(state.liveAlignW, autoH),
      }),
      fitBadge,
      mkBtn(lpL("应用此尺寸", "Apply Dimensions"), "check", {
        class: "lpng-btn sm primary",
        "data-lp-action": "apply-live-align",
        onclick: () => {
          const next = LP.applyDimensionCandidate(state.doc, {
            width: state.liveAlignW,
            height: state.liveAlignH,
            colorType: st.colorType,
            bitDepth: st.bitDepth,
            source: LP.CANDIDATE_SOURCE.ManualOverride,
          });
          commitDoc(
            next,
            `手动对齐分辨率为 ${state.liveAlignW}×${state.liveAlignH}`,
            `Applied manual dimensions ${state.liveAlignW}x${state.liveAlignH}`
          );
        },
      }),
      mkBtn(lpL("退出对齐", "Exit"), "close", {
        class: "lpng-btn sm",
        onclick: () => exitLiveAlign(),
      })
    );
  }

  function startLiveAlign() {
    if (!state.doc) return;
    try {
      const stream = LP.decompressIdatForRepair(state.doc);
      const ih = state.doc.parseIhdr();
      state.liveAlignStream = stream;
      state.liveAlignW = ih && ih.width > 0 ? ih.width : 256;
      state.liveAlignH = ih && ih.height > 0 ? ih.height : 256;
      state.liveAlignActive = true;
      liveAlignToggleBtn.classList.add("active");
      renderLiveAlignHud();
      renderCanvasSurface();
      setStatus(lpL("已开启实时对齐", "Live alignment enabled"));
    } catch (err) {
      setStatus(lpL(`无法解压 IDAT 以启用实时对齐：${err.message}`, `Cannot inflate IDAT for live align: ${err.message}`), "error");
    }
  }

  let liveAlignCanvasRef = null;

  function scheduleLiveAlignRepaint() {
    if (!state.liveAlignActive || !state.liveAlignStream) return;
    if (state.liveAlignRaf) return;
    state.liveAlignRaf = requestAnimationFrame(() => {
      state.liveAlignRaf = 0;
      if (!state.liveAlignActive || !state.liveAlignStream || !liveAlignCanvasRef) return;
      try {
        const preview = LP.renderDimensionAlignmentPreview(
          state.liveAlignStream,
          state.doc,
          state.liveAlignW,
          state.liveAlignH,
          512
        );
        state.currentDisplayRgba = preview;
        paintRgbaToCanvas(liveAlignCanvasRef, preview, state.flipH);
        applyCanvasZoom();
      } catch {
        /* ignore transient dim */
      }
    });
  }

  function renderCanvasSurface() {
    pixelBar.hidden = true;
    viewport.replaceChildren();
    liveAlignCanvasRef = null;

    // Special Mode: Engine C 60fps Live Edge-Drag Alignment
    if (state.liveAlignActive && state.liveAlignStream) {
      let preview = null;
      try {
        preview = LP.renderDimensionAlignmentPreview(
          state.liveAlignStream,
          state.doc,
          state.liveAlignW,
          state.liveAlignH,
          512
        );
      } catch (err) {
        viewport.append(
          el("div", { class: "lpng-decode-fallback" }, msym("warning"), el("div", {}, err.message))
        );
        return;
      }
      state.currentDisplayRgba = preview;
      const canvas = el("canvas", {
        class: "lpng-canvas",
        role: "img",
        "data-lp-main-canvas": "1",
        "aria-label": lpL("实时宽高对齐预览", "Live Dimension Alignment Preview"),
      });
      paintRgbaToCanvas(canvas, preview, state.flipH);
      liveAlignCanvasRef = canvas;

      const rightHandle = el("div", {
        class: "lpng-align-handle-right",
        title: lpL("左右拖动调整宽度 W", "Drag horizontally to adjust Width"),
      });
      const bottomHandle = el("div", {
        class: "lpng-align-handle-bottom",
        title: lpL("上下拖动调整高度 H", "Drag vertically to adjust Height"),
      });
      const cornerHandle = el("div", {
        class: "lpng-align-handle-corner",
        title: lpL("斜向拖动同时调整宽高", "Drag diagonally to adjust Width & Height"),
      });

      const attachEdgeDrag = (handle, axis) => {
        let drag = null;
        handle.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          handle.setPointerCapture(e.pointerId);
          drag = {
            id: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            startW: state.liveAlignW,
            startH: state.liveAlignH,
          };
        });
        handle.addEventListener("pointermove", (e) => {
          if (!drag || e.pointerId !== drag.id) return;
          const dx = Math.round(e.clientX - drag.startX);
          const dy = Math.round(e.clientY - drag.startY);
          if (axis === "x" || axis === "xy") {
            state.liveAlignW = Math.max(1, Math.min(16384, drag.startW + dx));
          }
          if (axis === "y" || axis === "xy") {
            state.liveAlignH = Math.max(1, Math.min(16384, drag.startH + dy));
          }
          scheduleLiveAlignRepaint();
          renderLiveAlignHud();
        });
        const stopDrag = (e) => {
          if (drag && e.pointerId === drag.id) {
            try {
              handle.releasePointerCapture(e.pointerId);
            } catch {
              /* ignore */
            }
            drag = null;
          }
        };
        handle.addEventListener("pointerup", stopDrag);
        handle.addEventListener("pointercancel", stopDrag);
      };
      attachEdgeDrag(rightHandle, "x");
      attachEdgeDrag(bottomHandle, "y");
      attachEdgeDrag(cornerHandle, "xy");

      const wrap = el("div", { class: "lpng-stage-wrap" }, canvas, rightHandle, bottomHandle, cornerHandle);
      viewport.append(wrap);
      applyCanvasZoom();
      return;
    }

    const rendered = computeRenderedRgba();
    const origImg = state.origDecode ? state.origDecode.image : null;

    if (!rendered) {
      state.currentDisplayRgba = null;
      const fallback = el(
        "div",
        { class: "lpng-decode-fallback" },
        msym("warning"),
        el("strong", {}, lpL("当前 PNG 无法直接像素解码", "Current PNG cannot be pixel-decoded directly")),
        el("div", {}, state.decodeError ? state.decodeError.message : lpL("文件头、块序或像素流存在损坏", "Damaged header, chunks, or IDAT stream")),
        el(
          "div",
          { class: "lpng-row" },
          mkBtn(lpL("查看修复选项", "Repair options"), "build", {
            class: "lpng-btn primary",
            onclick: () => switchTab("repair"),
          }),
          mkBtn(lpL("一键自动修复", "One-Click Auto Repair"), "auto_awesome", {
            class: "lpng-btn tonal",
            onclick: () => runAutoRepairAction(),
          })
        )
      );
      viewport.append(fallback);
      return;
    }

    // Hold Original mode
    if (state.holdingOriginal && origImg) {
      state.currentDisplayRgba = origImg;
      const canvas = el("canvas", {
        class: "lpng-canvas",
        role: "img",
        "data-lp-main-canvas": "1",
        "aria-label": lpL("原始图像预览", "Original Image Preview"),
      });
      paintRgbaToCanvas(canvas, origImg, state.flipH);
      canvas.addEventListener("pointermove", (e) => handleCanvasPointerInspect(canvas, origImg, e));
      const wrap = el(
        "div",
        { class: "lpng-stage-wrap" },
        canvas,
        el("span", { class: "lpng-split-tag left", text: lpL("原图 ORIGINAL", "ORIGINAL") })
      );
      viewport.append(wrap);
      applyCanvasZoom();
      return;
    }

    // Diff Heatmap mode
    if (state.compareMode === "diffHeatmap" && origImg) {
      const diffImg = LP.renderDiffHeatmap(origImg, rendered);
      state.currentDisplayRgba = diffImg;
      const canvas = el("canvas", {
        class: "lpng-canvas",
        role: "img",
        "data-lp-main-canvas": "1",
        "aria-label": lpL("像素差异热力图", "Pixel Difference Heatmap"),
      });
      paintRgbaToCanvas(canvas, diffImg, state.flipH);
      canvas.addEventListener("pointermove", (e) => handleCanvasPointerInspect(canvas, diffImg, e));
      viewport.append(el("div", { class: "lpng-stage-wrap" }, canvas));
      applyCanvasZoom();
      return;
    }

    // Split Draggable Vertical Curtain Wipe mode
    if (state.compareMode === "split" && origImg) {
      state.currentDisplayRgba = rendered;
      const afterCanvas = el("canvas", {
        class: "lpng-canvas lpng-split-layer-after",
        role: "img",
        "data-lp-main-canvas": "1",
        "aria-label": lpL("修改后图像", "Modified Image"),
      });
      paintRgbaToCanvas(afterCanvas, rendered, state.flipH);

      const beforeCanvas = el("canvas", {
        class: "lpng-canvas",
        "aria-label": lpL("原始图像", "Original Image"),
      });
      paintRgbaToCanvas(beforeCanvas, origImg, state.flipH);

      const beforeWrap = el(
        "div",
        { class: "lpng-split-layer-before", style: `clip-path:inset(0 ${((1 - state.splitRatio) * 100).toFixed(2)}% 0 0)` },
        beforeCanvas
      );

      const divider = el(
        "div",
        {
          class: "lpng-split-divider",
          role: "slider",
          tabindex: "0",
          "aria-label": lpL("分屏卷帘分割线", "Split Compare Curtain"),
          "aria-valuemin": "0",
          "aria-valuemax": "100",
          "aria-valuenow": String(Math.round(state.splitRatio * 100)),
          style: `left:${(state.splitRatio * 100).toFixed(2)}%`,
        },
        el("span", { class: "lpng-split-knob" }, msym("swap_horiz"))
      );

      const containerBox = el(
        "div",
        { class: "lpng-split-container" },
        afterCanvas,
        beforeWrap,
        el("span", { class: "lpng-split-tag left", text: lpL("原图", "Before") }),
        el("span", { class: "lpng-split-tag right", text: lpL("修改后", "After") }),
        divider
      );

      const updateSplit = (ratio) => {
        state.splitRatio = Math.max(0.02, Math.min(0.98, ratio));
        divider.style.left = `${(state.splitRatio * 100).toFixed(2)}%`;
        divider.setAttribute("aria-valuenow", String(Math.round(state.splitRatio * 100)));
        beforeWrap.style.clipPath = `inset(0 ${((1 - state.splitRatio) * 100).toFixed(2)}% 0 0)`;
      };

      let dragging = false;
      divider.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        dragging = true;
        divider.setPointerCapture(e.pointerId);
      });
      divider.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const rect = containerBox.getBoundingClientRect();
        if (rect.width > 0) updateSplit((e.clientX - rect.left) / rect.width);
      });
      const stopSplit = (e) => {
        if (!dragging) return;
        dragging = false;
        try {
          divider.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      };
      divider.addEventListener("pointerup", stopSplit);
      divider.addEventListener("pointercancel", stopSplit);
      divider.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          updateSplit(state.splitRatio - 0.05);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          updateSplit(state.splitRatio + 0.05);
        }
      });

      afterCanvas.addEventListener("pointermove", (e) => handleCanvasPointerInspect(afterCanvas, rendered, e));
      viewport.append(containerBox);
      applyCanvasZoom();
      return;
    }

    // Side-by-Side Synchronized Compare mode
    if (state.compareMode === "sideBySide" && origImg) {
      state.currentDisplayRgba = rendered;
      const cOrig = el("canvas", { class: "lpng-canvas", "aria-label": lpL("原图", "Original") });
      const cMod = el("canvas", {
        class: "lpng-canvas",
        "data-lp-main-canvas": "1",
        "aria-label": lpL("修改后", "Modified"),
      });
      paintRgbaToCanvas(cOrig, origImg, state.flipH);
      paintRgbaToCanvas(cMod, rendered, state.flipH);
      const scrollL = el("div", { class: "lpng-sbs-scroll" }, cOrig);
      const scrollR = el("div", { class: "lpng-sbs-scroll" }, cMod);
      let syncing = false;
      scrollL.addEventListener("scroll", () => {
        if (syncing) return;
        syncing = true;
        scrollR.scrollLeft = scrollL.scrollLeft;
        scrollR.scrollTop = scrollL.scrollTop;
        syncing = false;
      });
      scrollR.addEventListener("scroll", () => {
        if (syncing) return;
        syncing = true;
        scrollL.scrollLeft = scrollR.scrollLeft;
        scrollL.scrollTop = scrollR.scrollTop;
        syncing = false;
      });
      cMod.addEventListener("pointermove", (e) => handleCanvasPointerInspect(cMod, rendered, e));
      cOrig.addEventListener("pointermove", (e) => handleCanvasPointerInspect(cOrig, origImg, e));
      const grid = el(
        "div",
        { class: "lpng-sbs-grid" },
        el("div", { class: "lpng-sbs-col" }, el("span", { class: "lpng-sbs-label", text: lpL(`原图 (${origImg.width}×${origImg.height})`, `Before (${origImg.width}x${origImg.height})`) }), scrollL),
        el("div", { class: "lpng-sbs-col" }, el("span", { class: "lpng-sbs-label", text: lpL(`当前 (${rendered.width}×${rendered.height})`, `After (${rendered.width}x${rendered.height})`) }), scrollR)
      );
      viewport.append(grid);
      applyCanvasZoom();
      return;
    }

    // Default Single Canvas view
    state.currentDisplayRgba = rendered;
    const canvas = el("canvas", {
      class: "lpng-canvas",
      role: "img",
      "data-lp-main-canvas": "1",
      "aria-label": lpL("PNG 实时画布", "PNG Live Canvas"),
    });
    paintRgbaToCanvas(canvas, rendered, state.flipH);
    canvas.addEventListener("pointermove", (e) => handleCanvasPointerInspect(canvas, rendered, e));
    viewport.append(el("div", { class: "lpng-stage-wrap" }, canvas));
    applyCanvasZoom();
  }

  // ---- PNG Structure Proportion Bar ----
  function renderProportionBar() {
    propBarEl.replaceChildren();
    if (!state.doc) return;
    const total = Math.max(1, state.doc.totalByteSize());
    const offsets = state.doc.currentChunkOffsets();
    propSummaryEl.textContent = `${state.doc.chunks.length} chunks · ${fmtByteSize(total)}${
      state.doc.trailingData.length > 0 ? ` (+${state.doc.trailingData.length} B EOF)` : ""
    }`;

    state.doc.chunks.forEach((chunk, idx) => {
      const meta = LP.getChunkTypeInfo(chunk.typeBytes);
      const diskBytes = 12 + chunk.data.length;
      const pct = ((diskBytes * 100) / total).toFixed(1);
      const seg = el(
        "button",
        {
          type: "button",
          class: `lpng-prop-seg lpng-cat-${meta.category}${chunk.id === state.selectedChunkId ? " selected" : ""}${chunk.muted ? " muted" : ""}`,
          style: `flex:${Math.max(1, diskBytes)} 1 0;background-color:var(--lpng-cat)`,
          title: `#${idx} ${meta.display} (${lpL(meta.plainNameZh, meta.plainNameEn)}) · ${diskBytes} B (${pct}%) @ 0x${offsets[idx].toString(16).toUpperCase()}`,
        },
        diskBytes / total >= 0.08 ? meta.display : ""
      );
      seg.addEventListener("click", () => {
        state.selectedChunkId = chunk.id;
        state.hexPage = 0;
        switchTab("chunks");
        renderProportionBar();
      });
      propBarEl.append(seg);
    });

    if (state.doc.trailingData.length > 0) {
      const tLen = state.doc.trailingData.length;
      const seg = el(
        "button",
        {
          type: "button",
          class: "lpng-prop-seg lpng-cat-trailing",
          style: `flex:${Math.max(1, tLen)} 1 0;background-color:var(--lpng-cat)`,
          title: lpL(`IEND 尾部数据 · ${tLen} B`, `Trailing EOF Data · ${tLen} B`),
        },
        tLen / total >= 0.06 ? "EOF" : ""
      );
      seg.addEventListener("click", () => switchTab("deepSearch"));
      propBarEl.append(seg);
    }
  }

  // ---------------------------------------------------------------------------
  // Tab Switching & Panel Renderers
  // ---------------------------------------------------------------------------

  function switchTab(tabId) {
    if (!panels[tabId]) return;
    if (tabId !== "mosaic") mosaicPanel?.cancel();
    if (state.activeTab === "apng" && tabId !== "apng") {
      stopApngPlayback();
    }
    state.activeTab = tabId;
    for (const def of tabDefs) {
      const isAct = def.id === tabId;
      tabBtns.get(def.id).classList.toggle("active", isAct);
      tabBtns.get(def.id).setAttribute("aria-selected", String(isAct));
      panels[def.id].hidden = !isAct;
    }
    renderActivePanel();
    if (tabId === "apng" || state.apngFrames.length > 0) {
      renderCanvasSurface();
    }
  }

  function renderActivePanel() {
    if (!state.doc) return;
    switch (state.activeTab) {
      case "chunks":
        renderChunksPanel();
        break;
      case "repair":
        renderRepairPanel();
        break;
      case "deepSearch":
        renderDeepSearchPanel();
        break;
      case "apng":
        renderApngPanel();
        break;
      case "colorLab":
        renderColorLabPanel();
        break;
      case "metadata":
        renderMetadataPanel();
        break;
      case "optimize":
        renderOptimizePanel();
        break;
      case "mosaic":
        openMosaic();
        break;
    }
  }

  // ---- TAB 1: CHUNKS WORKSHOP ----
  function attemptMoveChunk(fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || toIdx >= state.doc.chunks.length) return;
    const ev = LP.evaluateChunkDrop(state.doc, fromIdx, toIdx, state.safetyMode);
    if (!ev.allowed) {
      const v = ev.violation;
      setStatus(
        v ? `${lpL(v.titleZh, v.titleEn)}：${lpL(v.messageZh, v.messageEn)}` : lpL("当前安全模式禁止该移动", "Move blocked by safety mode"),
        "error"
      );
      return;
    }
    const moving = state.doc.chunks[fromIdx];
    const next = state.doc.clone();
    next.moveChunk(fromIdx, ev.targetIndex);
    commitDoc(
      next,
      `移动块 ${moving.type} (#${fromIdx} → #${ev.targetIndex})`,
      `Move chunk ${moving.type} (#${fromIdx} -> #${ev.targetIndex})`
    );
    if (ev.violation) {
      setStatus(
        lpL(ev.violation.messageZh, ev.violation.messageEn),
        ev.snapped ? "warn" : "info"
      );
    }
  }

  function renderChunksPanel() {
    const host = panels.chunks;
    host.replaceChildren();

    const doc = state.doc;
    const offsets = doc.currentChunkOffsets();
    const valIssues = LP.validateDocument(doc);
    const errCount = valIssues.filter((i) => i.severity === LP.VALIDATION_SEVERITY.error).length;
    const warnCount = valIssues.filter((i) => i.severity === LP.VALIDATION_SEVERITY.warning).length;

    // Expert Safety Mode selector
    const safetyDefs = [
      { id: LP.EDIT_SAFETY_MODE.guided, zh: "引导吸附", en: "Guided Snap" },
      { id: LP.EDIT_SAFETY_MODE.expertWarn, zh: "专家拦截", en: "Expert Guard" },
      { id: LP.EDIT_SAFETY_MODE.freeExperiment, zh: "自由实验", en: "Free Experiment" },
    ];
    const safetyBar = el(
      "div",
      { class: "lpng-sec lpng-expert-only" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL("拖拽模式", "Drag mode")),
        el(
          "div",
          { class: "dir-seg lpng-seg", "data-segment-key": "lpng-drag", "aria-label": lpL("拖拽模式", "Drag mode") },
          ...safetyDefs.map((s) => {
            const b = el("button", {
              type: "button",
              class: `lpng-seg-btn${state.safetyMode === s.id ? " active" : ""}`,
              "data-lp-safety": s.id,
              text: lpL(s.zh, s.en),
            });
            b.addEventListener("click", () => {
              state.safetyMode = s.id;
              renderChunksPanel();
            });
            return b;
          })
        )
      )
    );
    host.append(safetyBar);

    // Order Effect Notes (from live streaming decoder & chunk muting)
    const orderNotes = state.modDecode?.orderEffectNotes || [];
    if (orderNotes.length > 0) {
      const noteBox = el(
        "div",
        { class: "lpng-alert warn", "data-lp-order-notes": "1" },
        el("div", { class: "lpng-alert-title" }, msym("info"), lpL("实时解码顺序/静音效应", "Live Order & Mute Effects")),
        ...orderNotes.map((n) =>
          el("div", {}, `${n.chunkType ? `[${n.chunkType}] ` : ""}${lpL(n.detailZh, n.detailEn)}`)
        )
      );
      host.append(noteBox);
    }

    // Chunk List Section
    const chunkList = el("div", { class: "lpng-chunk-list", "data-lp-chunk-list": "1" });
    let dragSourceIndex = -1;

    doc.chunks.forEach((chunk, idx) => {
      const meta = LP.getChunkTypeInfo(chunk.typeBytes);
      const isSelected = chunk.id === state.selectedChunkId;
      const item = el("div", {
        class: `lpng-chunk-item${isSelected ? " selected" : ""}${chunk.muted ? " muted" : ""}`,
        role: "group", tabindex: "0",
        "aria-label": lpL(`选择数据块 ${idx} ${chunk.type}`, `Select chunk ${idx} ${chunk.type}`),
        "aria-current": String(isSelected),
        draggable: "true",
        "data-lp-chunk-id": String(chunk.id),
        "data-lp-chunk-type": chunk.type,
        "data-lp-chunk-idx": String(idx),
      });

      item.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        state.selectedChunkId = chunk.id;
        state.hexPage = 0;
        renderProportionBar();
        renderChunksPanel();
      });
      item.addEventListener("keydown", (e) => {
        if (e.target !== item || !["Enter", " "].includes(e.key)) return;
        e.preventDefault(); item.click();
        panels.chunks.querySelector(`[data-lp-chunk-id="${chunk.id}"]`)?.focus({ preventScroll: true });
      });

      item.addEventListener("dragstart", (e) => {
        dragSourceIndex = idx;
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", String(idx));
        }
      });
      item.addEventListener("dragover", (e) => {
        e.preventDefault();
        item.classList.add("drag-over");
      });
      item.addEventListener("dragleave", () => item.classList.remove("drag-over"));
      item.addEventListener("drop", (e) => {
        e.preventDefault();
        item.classList.remove("drag-over");
        const from =
          dragSourceIndex >= 0
            ? dragSourceIndex
            : Number(e.dataTransfer?.getData("text/plain") ?? -1);
        dragSourceIndex = -1;
        if (Number.isInteger(from) && from >= 0) {
          attemptMoveChunk(from, idx);
        }
      });
      item.addEventListener("dragend", () => {
        dragSourceIndex = -1;
        item.classList.remove("drag-over");
      });

      const muteBtn = mkBtn("", chunk.muted ? "visibility_off" : "visibility", {
        class: `lpng-btn sm icon-only${chunk.muted ? " active" : ""}`,
        "data-lp-chunk-mute": String(chunk.id),
        "aria-pressed": String(Boolean(chunk.muted)),
        title: chunk.muted ? lpL("取消静音（恢复生效）", "Unmute Chunk") : lpL("静音此块（预览忽略）", "Mute Chunk in Preview"),
        onclick: (e) => {
          e.stopPropagation();
          const nowMuted = state.doc.toggleChunkMuted(chunk.id);
          redecodeAndRender({ preserveOriginal: true });
          setStatus(
            nowMuted
              ? lpL(`已静音 #${idx} ${meta.display} — 画布实时对比静音效果`, `Muted #${idx} ${meta.display} in live preview`)
              : lpL(`已恢复 #${idx} ${meta.display}`, `Unmuted #${idx} ${meta.display}`),
            "info"
          );
        },
      });

      const upBtn = mkBtn("", "arrow_upward", {
        class: "lpng-btn sm icon-only",
        disabled: idx === 0,
        title: lpL("上移", "Move Up"),
        onclick: (e) => {
          e.stopPropagation();
          attemptMoveChunk(idx, idx - 1);
        },
      });
      const downBtn = mkBtn("", "arrow_downward", {
        class: "lpng-btn sm icon-only",
        disabled: idx === doc.chunks.length - 1,
        title: lpL("下移", "Move Down"),
        onclick: (e) => {
          e.stopPropagation();
          attemptMoveChunk(idx, idx + 1);
        },
      });

      item.append(
        el("span", { class: "lpng-chunk-drag", title: lpL("拖动排序", "Drag to reorder") }, msym("drag_indicator")),
        el("span", { class: "lpng-chunk-idx", text: `#${idx}` }),
        el("span", { class: "lpng-chunk-type", text: meta.display }),
        el("span", { class: "lpng-chunk-label", text: lpL(meta.plainNameZh, meta.plainNameEn), title: lpL(meta.plainDescZh, meta.plainDescEn) }),
        el("span", { class: "lpng-chunk-meta" },
          chunk.crcValid ? null : el("strong", { class: "lpng-badge err" }, lpL("CRC 错误", "Bad CRC")),
          `${fmtByteSize(chunk.data.length)} · @0x${offsets[idx].toString(16).toUpperCase()}`),
        el("div", { class: "lpng-chunk-actions" }, muteBtn, upBtn, downBtn)
      );
      chunkList.append(item);
    });

    const chunkSec = el(
      "div",
      { class: "lpng-sec" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL(`PNG 数据块 (${doc.chunks.length})`, `PNG chunks (${doc.chunks.length})`)),
        (errCount || warnCount) ? el("span", {
          class: `lpng-badge ${errCount > 0 ? "err" : "warn"}`,
          text: lpL(`${errCount} 错误 / ${warnCount} 警告`, `${errCount} errors / ${warnCount} warnings`),
        }) : null
      ),
      chunkList
    );

    if (doc.trailingData.length > 0) {
      chunkSec.append(
        el(
          "div",
          { class: "lpng-alert warn" },
          el("div", { class: "lpng-alert-title" }, msym("warning"), lpL(`IEND 尾部数据：${doc.trailingData.length} 字节`, `Trailing Post-IEND Data: ${doc.trailingData.length} B`)),
          el(
            "div",
            { class: "lpng-row" },
            mkBtn(lpL("下载尾部数据", "Download Trailer"), "download", {
              class: "lpng-btn sm",
              onclick: () => downloadBytes(doc.trailingData, `${safeFileBase(state.name)}_trailer.bin`),
            }),
            mkBtn(lpL("清除尾部数据", "Strip Trailer"), "delete", {
              class: "lpng-btn sm danger",
              onclick: () => {
                const next = doc.clone();
                next.stripTrailingData();
                commitDoc(next, "清除 IEND 尾部数据", "Strip trailing data");
              },
            })
          )
        )
      );
    }
    host.append(chunkSec);

    // 7 Preset Effect Blocks
    const presetGrid = el(
      "div",
      { class: "lpng-preset-grid" },
      ...presetBlocks.map((pb) => {
        const card = el(
          "button",
          {
            type: "button",
            class: "lpng-preset-card",
            "data-lp-preset-block": pb.kind,
          },
          lpL(pb.titleZh, pb.titleEn)
        );
        card.addEventListener("click", () => {
          const next = LP.applyPresetBlockToDoc(state.doc, pb.kind);
          if (pb.chunkType === "bKGD") {
            state.previewOptions.applyBkgd = true;
          }
          commitDoc(next, `插入预设积木：${pb.titleZh}`, `Insert preset block: ${pb.titleEn}`);
        });
        return card;
      })
    );
    host.append(
      el(
        "div",
        { class: "lpng-sec" },
        el("div", { class: "lpng-sec-title" }, lpL("预设效果", "Presets")),
        presetGrid
      )
    );

    // Expert Chunk Operations Bar
    const selChunk = doc.chunkById(state.selectedChunkId);
    const splitSizeInput = el("input", {
      type: "text", inputmode: "numeric",
      class: "lpng-input sm mono",
      value: "4096",
      min: "64",
      max: "1048576",
      style: "width:90px",
      "aria-label": lpL("IDAT 拆分大小", "IDAT Split Size"),
    });

    const opsBar = el(
      "div",
      { class: "lpng-sec lpng-expert-only" },
      el("div", { class: "lpng-sec-title" }, lpL("数据块操作", "Chunk Operations")),
      el(
        "div",
        { class: "lpng-row" },
        splitSizeInput,
        mkBtn(lpL("拆分 IDAT", "Split IDAT"), "call_split", {
          class: "lpng-btn sm",
          onclick: () => {
            try {
              const sz = Math.max(64, Math.floor(Number(splitSizeInput.value) || 4096));
              const next = doc.clone();
              const ids = next.splitIdatChunks(sz);
              commitDoc(next, `按 ${sz}B 拆分为 ${ids.length} 个 IDAT`, `Split IDAT into ${ids.length} chunks (${sz} B)`);
            } catch (err) {
              setStatus(err.message, "error");
            }
          },
        }),
        mkBtn(lpL("合并 IDAT", "Merge IDAT"), "call_merge", {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            next.mergeIdatChunks();
            commitDoc(next, "合并所有 IDAT 块", "Merge all IDAT chunks");
          },
        }),
        mkBtn(lpL("复制选中块", "Duplicate"), "content_copy", {
          class: "lpng-btn sm",
          disabled: !selChunk,
          onclick: () => {
            if (!selChunk) return;
            const next = doc.clone();
            const newId = next.duplicateChunk(selChunk.id);
            state.selectedChunkId = newId;
            commitDoc(next, `复制块 ${selChunk.type}`, `Duplicate chunk ${selChunk.type}`);
          },
        }),
        mkBtn(lpL("删除选中块", "Delete"), "delete", {
          class: "lpng-btn sm danger",
          disabled: !selChunk,
          onclick: () => {
            if (!selChunk) return;
            const next = doc.clone();
            next.removeChunk(selChunk.id);
            commitDoc(next, `删除块 ${selChunk.type}`, `Delete chunk ${selChunk.type}`);
          },
        }),
        mkBtn(lpL("重算单块 CRC", "Recalc CRC"), "refresh", {
          class: "lpng-btn sm",
          disabled: !selChunk,
          onclick: () => {
            if (!selChunk) return;
            const next = doc.clone();
            next.recalcChunkCrc(selChunk.id);
            commitDoc(next, `重算 ${selChunk.type} CRC`, `Recalc ${selChunk.type} CRC`);
          },
        }),
        mkBtn(lpL("全量重算 CRC", "Recalc All CRCs"), "sync", {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            const n = next.recalcAllCrcs();
            commitDoc(next, `重算 ${n} 个坏 CRC`, `Recalculated ${n} CRC(s)`);
          },
        }),
        mkBtn(lpL("导出块二进制", "Export Chunk"), "download", {
          class: "lpng-btn sm",
          disabled: !selChunk,
          onclick: () => {
            if (!selChunk) return;
            downloadBytes(doc.exportChunkBytes(selChunk.id), `${safeFileBase(state.name)}_${selChunk.type}_${selChunk.id}.chunk`);
          },
        }),
        mkBtn(lpL("导入 Chunk", "Import Chunk"), "upload", {
          class: "lpng-btn sm",
          onclick: () => importChunkInput.click(),
        })
      )
    );
    host.append(opsBar);

    // Selected Chunk Structured + Hex Inspector
    if (selChunk) {
      const kvRows = describeChunkStructured(doc, selChunk);
      const kvGrid = el("div", { class: "lpng-kv-list" });
      for (const [k, v] of kvRows) {
        kvGrid.append(el("span", { class: "lpng-kv-k", text: k }), el("span", { class: "lpng-kv-v", text: v }));
      }
      const inspSec = el(
        "div",
        { class: "lpng-sec" },
        el(
          "div",
          { class: "lpng-sec-title" },
          msym("data_object"),
          lpL(`块检查器：${LP.formatChunkTypeDisplay(selChunk.typeBytes)} (#${selChunk.id})`, `Chunk Inspector: ${LP.formatChunkTypeDisplay(selChunk.typeBytes)} (#${selChunk.id})`)
        ),
        kvGrid
      );

      // Expert 16-Byte Hex Dump & Byte Patch Editor
      const rowsPerPage = 32;
      const bytesPerPage = rowsPerPage * 16;
      const totalPages = Math.max(1, Math.ceil(selChunk.data.length / bytesPerPage));
      if (state.hexPage >= totalPages) state.hexPage = 0;
      const startOff = state.hexPage * bytesPerPage;
      const hexRows = LP.formatHexDump(selChunk.data, rowsPerPage, startOff);
      const hexText =
        hexRows.length > 0
          ? hexRows
              .map(
                (r) =>
                  `${r.offset.toString(16).toUpperCase().padStart(6, "0")}  ${r.hexBytes.padEnd(48, " ")}  |${r.ascii}|`
              )
              .join("\n")
          : lpL("(0 字节空载荷)", "(Empty 0-byte payload)");

      const patchOffsetIn = el("input", {
        type: "text",
        class: "lpng-input sm mono",
        value: "0",
        style: "width:96px",
        placeholder: "0 or 0x04",
        "aria-label": lpL("补丁偏移", "Patch Offset"),
      });
      const patchHexIn = el("input", {
        type: "text",
        class: "lpng-input sm mono",
        style: "flex:1 1 160px",
        placeholder: "00 00 01 00",
        "aria-label": lpL("十六进制字节", "Hex Patch Bytes"),
      });
      const patchRecalcChk = el("input", { type: "checkbox", checked: true });

      const hexBox = el(
        "div",
        { class: "lpng-expert-only", style: "display:flex;flex-direction:column;gap:8px;margin-top:6px" },
        el(
          "div",
          { class: "lpng-sec-head" },
          el("span", { class: "lpng-badge", text: `Hex (${selChunk.data.length} B · ${state.hexPage + 1}/${totalPages})` }),
          el(
            "div",
            { class: "lpng-row" },
            mkBtn("", "chevron_left", {
              class: "lpng-btn sm icon-only",
              disabled: state.hexPage === 0,
              onclick: () => {
                state.hexPage = Math.max(0, state.hexPage - 1);
                renderChunksPanel();
              },
            }),
            mkBtn("", "chevron_right", {
              class: "lpng-btn sm icon-only",
              disabled: state.hexPage >= totalPages - 1,
              onclick: () => {
                state.hexPage = Math.min(totalPages - 1, state.hexPage + 1);
                renderChunksPanel();
              },
            })
          )
        ),
        el("pre", { class: "lpng-hex-pre", text: hexText }),
        el(
          "div",
          { class: "lpng-row" },
          el("span", { class: "lpng-sample-label", text: lpL("偏移:", "Off:") }),
          patchOffsetIn,
          patchHexIn
        ),
        el(
          "div",
          { class: "lpng-row" },
          switchField(patchRecalcChk, lpL("同步重算 CRC-32", "Recalculate CRC-32")),
          mkBtn(lpL("写入字节补丁", "Patch Bytes"), "edit", {
            class: "lpng-btn sm primary",
            onclick: () => {
              try {
                const rawOff = patchOffsetIn.value.trim();
                const off = rawOff.toLowerCase().startsWith("0x") ? parseInt(rawOff, 16) : parseInt(rawOff, 10);
                if (!Number.isInteger(off) || off < 0) throw new Error(lpL("无效偏移值", "Invalid offset"));
                const bytes = LP.parseHexPatch(patchHexIn.value);
                if (bytes.length === 0) throw new Error(lpL("请输入十六进制字节", "Enter hex bytes to patch"));
                const next = doc.clone();
                for (let i = 0; i < bytes.length; i++) {
                  next.patchChunkByte(selChunk.id, off + i, bytes[i], i === bytes.length - 1 ? patchRecalcChk.checked : false);
                }
                commitDoc(next, `Hex 补丁 ${selChunk.type} @ +${off} (${bytes.length} B)`, `Hex patched ${selChunk.type} @ +${off} (${bytes.length} B)`);
              } catch (err) {
                setStatus(err.message, "error");
              }
            },
          }),
          mkBtn(lpL("替换完整载荷", "Replace Payload"), "sync", {
            class: "lpng-btn sm",
            onclick: () => {
              try {
                const bytes = LP.parseHexPatch(patchHexIn.value);
                const next = doc.clone();
                next.replaceChunkData(selChunk.id, bytes, patchRecalcChk.checked);
                commitDoc(next, `替换 ${selChunk.type} 载荷 (${bytes.length} B)`, `Replaced ${selChunk.type} payload (${bytes.length} B)`);
              } catch (err) {
                setStatus(err.message, "error");
              }
            },
          })
        )
      );
      inspSec.append(hexBox);
      host.append(inspSec);
    }
  }

  // ---- TAB 2: 9-ENGINE REPAIR STUDIO ----
  function runAutoRepairAction() {
    if (!state.doc) return;
    try {
      const res = LP.autoRepairPng(state.rawSourceBytes, state.doc, {
        preserveSideChannelCrc: state.repairPreserveSideChannel,
        salvageMode: state.repairSalvageMode,
        tryOtherColorTypes: state.repairCrossColorType,
      });
      state.repairActions = res.actions || [];
      state.repairCandidates = res.dimensionCandidates || [];
      state.repairEmbeddedPngs = res.embeddedPngs || [];
      commitDoc(res.repairedDoc, "一键 9 引擎自动修复", "One-Click 9-Engine Auto Repair");
      const msg =
        res.actions.length > 0
          ? lpL(
              `修复完成：执行 ${res.actions.length} 项动作，剩余错误 ${res.remainingErrors}`,
              `Repaired: ${res.actions.length} action(s), ${res.remainingErrors} remaining error(s)`
            )
          : lpL("未发现需要自动修复的损坏项", "No auto-fixable issues found");
      setStatus(msg, res.remainingErrors === 0 ? "ok" : "warn");
    } catch (err) {
      setStatus(lpL(`自动修复失败：${err.message}`, `Auto repair failed: ${err.message}`), "error");
    }
  }

  function renderRepairPanel() {
    const host = panels.repair;
    host.replaceChildren();
    const diag = state.repairDiagnosis || LP.diagnosePngRepair(state.rawSourceBytes, state.doc);
    state.repairDiagnosis = diag;

    // 1. Health Summary & One-Click Auto Repair
    const preserveChk = el("input", { type: "checkbox", checked: state.repairPreserveSideChannel });
    preserveChk.addEventListener("change", () => {
      state.repairPreserveSideChannel = preserveChk.checked;
    });
    const crossColorChk = el("input", { type: "checkbox", checked: state.repairCrossColorType });
    crossColorChk.addEventListener("change", () => {
      state.repairCrossColorType = crossColorChk.checked;
    });
    const salvageSel = el(
      "select",
      { class: "lpng-select sm" },
      el("option", { value: LP.SALVAGE_MODE.padTransparent, selected: state.repairSalvageMode === LP.SALVAGE_MODE.padTransparent }, lpL("截断：透明补齐", "Truncated: Pad Transparent")),
      el("option", { value: LP.SALVAGE_MODE.cropToRecoveredRows, selected: state.repairSalvageMode === LP.SALVAGE_MODE.cropToRecoveredRows }, lpL("截断：裁剪有效行", "Truncated: Crop Recovered Rows"))
    );
    salvageSel.addEventListener("change", () => {
      state.repairSalvageMode = salvageSel.value;
    });

    const summarySec = el(
      "div",
      { class: "lpng-sec" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL("PNG 结构检查", "PNG structure")),
        el("span", {
          class: `lpng-badge ${diag.isDamaged ? "err" : "ok"}`,
          text: diag.isDamaged
            ? lpL(`检测到 ${diag.issues.length} 项异常`, `${diag.issues.length} Issue(s) Found`)
            : lpL("未发现异常", "No issues found"),
        })
      ),
      el(
        "div",
        { class: "lpng-kv-list" },
        el("span", { class: "lpng-kv-k", text: lpL("声明尺寸", "Declared Size") }),
        el("span", { class: "lpng-kv-v", text: diag.declaredDims ? `${diag.declaredDims.width} × ${diag.declaredDims.height}` : "N/A" }),
        el("span", { class: "lpng-kv-k", text: lpL("期望 / 实解 IDAT", "Expected / Actual IDAT") }),
        el("span", {
          class: "lpng-kv-v",
          text: `${diag.expectedIdatBytes != null ? fmtByteSize(diag.expectedIdatBytes) : "?"} / ${
            diag.actualIdatBytes != null ? fmtByteSize(diag.actualIdatBytes) : "?"
          }${diag.idatTruncated ? lpL(" (截断)", " (Truncated)") : ""}`,
        })
      ),
      el(
        "div",
        { class: "lpng-row" },
        switchField(preserveChk, lpL("保留 CRC 侧信道", "Preserve CRC side channel")),
        switchField(crossColorChk, lpL("跨色彩模式求解", "Try other color types"), true),
        salvageSel
      ),
      el(
        "div",
        { class: "lpng-row" },
        mkBtn(lpL("一键自动修复", "One-Click Auto Repair"), "auto_awesome", {
          class: "lpng-btn primary",
          "data-lp-action": "auto-repair",
          onclick: () => runAutoRepairAction(),
        }),
        mkBtn(lpL("重新检查", "Check again"), "refresh", {
          class: "lpng-btn sm",
          onclick: () => {
            refreshDiagnostics();
            updateTabBadges();
            renderRepairPanel();
          },
        }),
        mkBtn(lpL("拖拽对齐宽高 (引擎 C)", "Edge Align (Engine C)"), "crop", {
          class: "lpng-btn sm tonal",
          onclick: () => (state.liveAlignActive ? exitLiveAlign() : startLiveAlign()),
        })
      )
    );
    host.append(summarySec);

    // Diagnosis issue cards
    if (diag.issues.length > 0) {
      const issuesBox = el("div", { class: "lpng-sec" }, el("div", { class: "lpng-sec-title" }, msym("warning"), lpL("诊断发现清单", "Diagnostic Findings")));
      for (const issue of diag.issues) {
        const cls = issue.severity === "error" ? "err" : issue.severity === "warning" ? "warn" : "ok";
        issuesBox.append(
          el(
            "div",
            { class: `lpng-alert ${cls}` },
            el(
              "div",
              { class: "lpng-alert-title" },
              el("span", { class: `lpng-badge ${cls}`, title: issue.kind }, cls === "err" ? lpL("错误", "Error") : cls === "warn" ? lpL("警告", "Warning") : lpL("提示", "Info")),
              lpL(issue.titleZh, issue.titleEn)
            ),
            el("div", {}, lpL(issue.detailZh, issue.detailEn))
          )
        );
      }
      host.append(issuesBox);
    }

    // Repair Action Log
    if (state.repairActions.length > 0) {
      const logBox = el(
        "div",
        { class: "lpng-sec", "data-lp-repair-log": "1" },
        el("div", { class: "lpng-sec-title" }, msym("check_circle"), lpL(`修复动作日志 (${state.repairActions.length})`, `Repair Action Log (${state.repairActions.length})`))
      );
      for (const act of state.repairActions) {
        logBox.append(
          el(
            "div",
            { class: "lpng-alert ok" },
            el("div", { class: "lpng-alert-title", text: lpL(act.titleZh, act.titleEn) }),
            el("div", { text: lpL(act.detailZh, act.detailEn) })
          )
        );
      }
      host.append(logBox);
    }

    // Dimension Candidates Gallery (Engines A & B)
    const cands =
      state.repairCandidates.length > 0
        ? state.repairCandidates
        : diag.topDimensionCandidate
          ? [diag.topDimensionCandidate]
          : [];
    const candSec = el(
      "div",
      { class: "lpng-sec" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL("候选尺寸", "Candidate dimensions")),
        el(
          "div",
          { class: "lpng-row" },
          mkBtn(lpL("引擎 A · CRC 反推", "Engine A: CRC Invert"), "bolt", {
            class: "lpng-btn sm",
            onclick: () => {
              const hit = LP.recoverDimensionsByCrc(state.doc, { withThumbnail: true });
              if (hit) {
                state.repairCandidates = [hit];
                renderRepairPanel();
                setStatus(lpL(`CRC 反推命中：${hit.width}×${hit.height}`, `CRC recovery hit: ${hit.width}x${hit.height}`), "ok");
              } else {
                setStatus(lpL("IHDR CRC 有效、已归零或未匹配到 1..16384 宽高", "IHDR CRC valid, zeroed, or no match in 1..16384"), "warn");
              }
            },
          }),
          mkBtn(lpL("引擎 B · IDAT 分解", "Engine B: IDAT Factors"), "calculate", {
            class: "lpng-btn sm",
            onclick: () => {
              const hits = LP.solveDimensionsFromIdat(state.doc, {
                tryOtherColorTypes: state.repairCrossColorType,
                maxCandidates: 12,
                withThumbnails: true,
              });
              state.repairCandidates = hits;
              renderRepairPanel();
              setStatus(
                hits.length > 0
                  ? lpL(`IDAT 分解找到 ${hits.length} 个候选分辨率`, `IDAT solver found ${hits.length} candidate(s)`)
                  : lpL("未能从 IDAT 分解出合法宽高", "No valid IDAT factor candidates found"),
                hits.length > 0 ? "ok" : "warn"
              );
            },
          })
        )
      )
    );

    if (cands.length > 0) {
      const grid = el("div", { class: "lpng-cand-grid" });
      for (const cand of cands) {
        const ctInfo = LP.getColorTypeInfo(cand.colorType);
        const card = el(
          "div",
          { class: "lpng-cand-card" },
          el("div", { class: "lpng-cand-thumb" }, cand.previewThumb ? makeThumbCanvas(cand.previewThumb, 150, 96) : el("span", { class: "lpng-pixel-muted", text: "No Preview" })),
          el("div", { class: "lpng-cand-dims", text: `${cand.width} × ${cand.height}` }),
          el("div", {
            class: "lpng-cand-sub",
            text: `${lpL(cand.sourceLabelZh, cand.sourceLabelEn)} · ${Math.round(cand.confidence)}% · ${ctInfo ? ctInfo.key : cand.colorType}/${cand.bitDepth}b`,
          }),
          mkBtn(lpL("应用此尺寸", "Apply"), "check", {
            class: "lpng-btn sm primary",
            onclick: () => {
              const next = LP.applyDimensionCandidate(state.doc, cand);
              commitDoc(next, `应用候选尺寸 ${cand.width}×${cand.height}`, `Applied candidate ${cand.width}x${cand.height}`);
            },
          })
        );
        grid.append(card);
      }
      candSec.append(grid);
    }
    host.append(candSec);

    // Individual Engines D, E, F, G, H, I (Expert)
    const engSec = el(
      "div",
      { class: "lpng-sec lpng-expert-only" },
      el("div", { class: "lpng-sec-title" }, lpL("单项修复", "Repair tools")),
      el(
        "div",
        { class: "lpng-row" },
        mkBtn(lpL("引擎 D · 截断挽救", "Engine D: Salvage Truncated"), "build", {
          class: "lpng-btn sm",
          onclick: () => {
            try {
              const res = LP.salvageTruncatedPng(state.doc, state.repairSalvageMode);
              commitDoc(
                res.repairedDoc,
                `截断挽救 (${res.report.recoveredRows}/${res.report.declaredRows} 行)`,
                `Salvaged truncated PNG (${res.report.recoveredRows}/${res.report.declaredRows} rows)`
              );
            } catch (err) {
              setStatus(err.message, "error");
            }
          },
        }),
        mkBtn(lpL("引擎 E · 原始字节重同步", "Engine E: Raw Byte Resync"), "sync", {
          class: "lpng-btn sm",
          onclick: () => {
            try {
              const res = LP.repairRawFileBytes(state.rawSourceBytes || state.doc.toBytes());
              state.repairActions = res.actions || [];
              commitDoc(res.repairedDoc, "原始字节流重同步", "Raw byte-stream resync");
            } catch (err) {
              setStatus(err.message, "error");
            }
          },
        }),
        mkBtn(lpL("引擎 F · Apple CgBI 还原", "Engine F: Uncrush CgBI"), "auto_awesome", {
          class: "lpng-btn sm",
          onclick: () => {
            try {
              const next = LP.uncrushCgbiPng(state.doc);
              commitDoc(next, "Apple CgBI 还原为标准 PNG", "Uncrushed Apple CgBI PNG");
            } catch (err) {
              setStatus(err.message, "error");
            }
          },
        }),
        mkBtn(lpL("引擎 G · 结构与 CRC 修复", "Engine G: Fix Structure & CRCs"), "check_circle", {
          class: "lpng-btn sm",
          onclick: () => {
            const res = LP.fixStructureAndCrcs(state.doc, {
              preserveSideChannelCrc: state.repairPreserveSideChannel,
            });
            state.repairActions = res.actions || [];
            commitDoc(res.repairedDoc, "结构与 CRC 修复", "Structure & CRC repair");
          },
        }),
        mkBtn(lpL("引擎 H · 提取尾随隐藏 PNG", "Engine H: Extract Trailing PNGs"), "photo_library", {
          class: "lpng-btn sm",
          onclick: () => {
            const list = LP.extractEmbeddedPngs(state.doc);
            state.repairEmbeddedPngs = list;
            renderRepairPanel();
            setStatus(
              list.length > 0
                ? lpL(`提取到 ${list.length} 张尾随隐藏 PNG`, `Extracted ${list.length} embedded trailing PNG(s)`)
                : lpL("IEND 尾部未发现完整嵌套 PNG", "No embedded trailing PNGs found"),
              list.length > 0 ? "ok" : "info"
            );
          },
        }),
        mkBtn(lpL("引擎 I · 乱序 IDAT 还原", "Engine I: Unscramble IDAT"), "swap_vert", {
          class: "lpng-btn sm",
          onclick: () => {
            const res = LP.unscrambleIdatChunks(state.doc);
            if (res) {
              commitDoc(res.repairedDoc, `还原乱序 IDAT (${res.permutation.join("→")})`, `Unscrambled IDAT (${res.permutation.join("->")})`);
            } else {
              setStatus(lpL("当前 IDAT 顺序正常或无有效重排解", "IDAT order already valid or no valid permutation found"), "info");
            }
          },
        })
      )
    );
    host.append(engSec);

    // Extracted Embedded PNGs Gallery (Engine H)
    const embeddedList =
      state.repairEmbeddedPngs.length > 0 ? state.repairEmbeddedPngs : LP.extractEmbeddedPngs(state.doc);
    if (embeddedList.length > 0) {
      const embGrid = el("div", { class: "lpng-cand-grid" });
      embeddedList.forEach((pngBytes, idx) => {
        let thumb = null;
        let dimStr = fmtByteSize(pngBytes.length);
        try {
          const subDoc = LP.PngDocument.fromBytes(pngBytes);
          const subDec = LP.decodeDocument(subDoc);
          thumb = subDec.image;
          dimStr = `${thumb.width}×${thumb.height} · ${fmtByteSize(pngBytes.length)}`;
        } catch {
          /* ignore */
        }
        embGrid.append(
          el(
            "div",
            { class: "lpng-cand-card" },
            el("div", { class: "lpng-cand-thumb" }, thumb ? makeThumbCanvas(thumb, 150, 96) : el("span", {}, "PNG")),
            el("div", { class: "lpng-cand-sub", text: `#${idx + 1} · ${dimStr}` }),
            el(
              "div",
              { class: "lpng-row" },
              mkBtn(lpL("下载", "Save"), "download", {
                class: "lpng-btn sm",
                onclick: () => downloadBytes(pngBytes, `${safeFileBase(state.name)}_embedded_${idx + 1}.png`, "image/png"),
              }),
              mkBtn(lpL("打开", "Open"), "open_in_full", {
                class: "lpng-btn sm primary",
                onclick: () => loadRawBytes(pngBytes, `${safeFileBase(state.name)}_embedded_${idx + 1}.png`),
              })
            )
          )
        );
      });
      host.append(
        el(
          "div",
          { class: "lpng-sec" },
          el("div", { class: "lpng-sec-title" }, msym("photo_library"), lpL(`提取出的尾随隐藏 PNG (${embeddedList.length})`, `Extracted Trailing PNGs (${embeddedList.length})`)),
          embGrid
        )
      );
    }
  }

  // ---- TAB 3: DEEP SEARCH & CUSTOM LSB ----
  function runDeepSearchAction() {
    if (!state.doc) return;
    try {
      const res = LP.runDeepSearch(state.doc, state.modDecode);
      state.deepSearchResult = res;
      state.deepSearchCategory = "all";
      state.activeFinding = res.findings.length > 0 ? res.findings[0] : null;
      updateTabBadges();
      renderDeepSearchPanel();
      if (state.activeFinding) {
        activateFindingOnCanvas(state.activeFinding, { silent: true });
      }
      setStatus(
        res.findings.length > 0
          ? lpL(`深度搜索命中 ${res.findings.length} 项隐藏线索`, `Deep Search found ${res.findings.length} stego finding(s)`)
          : lpL("深度搜索完成：未发现明显隐写线索", "Deep Search complete: no steganography findings"),
        res.findings.length > 0 ? "ok" : "info"
      );
    } catch (err) {
      setStatus(lpL(`深度搜索出错：${err.message}`, `Deep Search error: ${err.message}`), "error");
    }
  }

  function activateFindingOnCanvas(finding, { silent = false } = {}) {
    state.activeFinding = finding;
    state.showCarvedPreviewOnCanvas = false;
    if (!finding) return;
    const t = finding.target?.type;
    if (t === "pixelRegion" || t === "pixelBufferCarved") {
      state.overlayMode = "stegoSpotlight";
      syncOverlayControls();
      renderCanvasSurface();
    } else if (t === "apngOffsetPlot") {
      state.overlayMode = "apngOffsetPlot";
      syncOverlayControls();
      renderCanvasSurface();
    } else if (t === "apngFlashFrames" && Array.isArray(finding.target.frameIndices) && finding.target.frameIndices.length > 0) {
      state.apngFrameIndex = finding.target.frameIndices[0];
      renderCanvasSurface();
    } else if (finding.openablePngBytes) {
      state.overlayMode = "stegoSpotlight";
      state.showCarvedPreviewOnCanvas = true;
      syncOverlayControls();
      renderCanvasSurface();
    }
    if (!silent) {
      setStatus(lpL(`已定位：${finding.headlineZh}`, `Focused: ${finding.headlineEn}`), "info");
    }
  }

  function renderBinaryWithHighlights(rawBinary, bitPositions) {
    const posSet = new Set(bitPositions || []);
    const span = el("span");
    for (let i = 0; i < rawBinary.length; i++) {
      const bitIndex = 7 - i; // bit 7 is MSB (leftmost)
      if (posSet.has(bitIndex)) {
        span.append(el("span", { class: "lpng-bit-hi", text: rawBinary[i] }));
      } else {
        span.append(document.createTextNode(rawBinary[i]));
      }
    }
    return span;
  }

  function renderDeepSearchPanel() {
    const host = panels.deepSearch;
    host.replaceChildren();

    const ds = state.deepSearchResult;
    const headSec = el(
      "div",
      { class: "lpng-sec" },
      el(
        "div",
        { class: "lpng-sec-head" },
        mkBtn(lpL("执行深度搜索", "Run Deep Search"), "search", {
          class: "lpng-btn primary",
          "data-lp-action": "run-deep-search",
          onclick: () => runDeepSearchAction(),
        })
      ),
      ds ? el("div", { class: "lpng-pixel-muted", text: lpL(ds.scannedAxesZh, ds.scannedAxesEn) }) : null
    );
    host.append(headSec);

    if (ds) {
      // Category filter pills
      const counts = new Map();
      for (const f of ds.findings) counts.set(f.category, (counts.get(f.category) || 0) + 1);
      const filterRow = el("div", { class: "dir-seg", "data-segment-key": "lpng-search-category", role: "group", "aria-label": lpL("搜索分类", "Search category") });
      const mkCatPill = (id, label, cnt) => {
        const b = el("button", {
          type: "button",
          class: `lpng-pill${state.deepSearchCategory === id ? " active" : ""}`,
          "data-lp-ds-cat": id,
          text: `${label} (${cnt})`,
        });
        b.addEventListener("click", () => {
          state.deepSearchCategory = id;
          renderDeepSearchPanel();
        });
        return b;
      };
      filterRow.append(mkCatPill("all", lpL("全部", "All"), ds.findings.length));
      for (const info of Object.values(LP.DEEP_SEARCH_CATEGORY_INFO)) {
        filterRow.append(mkCatPill(info.id, lpL(info.labelZh, info.labelEn), counts.get(info.id) || 0));
      }
      host.append(filterRow);

      const visible =
        state.deepSearchCategory === "all"
          ? ds.findings
          : ds.findings.filter((f) => f.category === state.deepSearchCategory);

      if (visible.length === 0) {
        host.append(
          el("div", { class: "lpng-alert", text: lpL("该分类下暂无命中项。", "No findings in this category.") })
        );
      } else {
        const list = el("div", { class: "lpng-finding-list", "data-lp-finding-list": "1" });
        for (const f of visible) {
          const catInfo = LP.getDeepSearchCategoryInfo(f.category);
          const isSel = state.activeFinding && state.activeFinding.id === f.id;
          const card = el(
            "div",
            {
              class: `lpng-finding-card${isSel ? " selected" : ""}`,
              "data-lp-finding-id": String(f.id),
            },
            el(
              "div",
              { class: "lpng-row" },
              el("span", { class: "lpng-badge primary", text: catInfo ? lpL(catInfo.labelZh, catInfo.labelEn) : f.category }),
              el("span", { class: "lpng-badge ok", text: `${Math.round(f.confidence)}%` }),
              el("strong", { text: lpL(f.headlineZh, f.headlineEn) })
            ),
            el("div", { class: "lpng-pixel-muted", text: `${lpL(f.whereZh, f.whereEn)} · ${lpL(f.methodZh, f.methodEn)}` }),
            f.previewText ? el("div", { class: "lpng-finding-preview", text: f.previewText }) : null
          );
          if (f.copyText) {
            const copyBtn = mkBtn(lpL("复制提取文本", "Copy Text"), "content_copy", {
              class: "lpng-btn sm",
              onclick: (e) => {
                e.stopPropagation();
                copyToClipboard(f.copyText, () => setStatus(lpL("已复制命中文本", "Copied finding text"), "ok"));
              },
            });
            card.append(el("div", { class: "lpng-row" }, copyBtn));
          }
          card.addEventListener("click", () => {
            activateFindingOnCanvas(f);
            renderDeepSearchPanel();
          });
          list.append(card);
        }
        host.append(list);
      }

      // Active Finding Inspector + 8-Bit Binary Proof Table + Carved Outputs
      const af = state.activeFinding;
      if (af) {
        const insp = el(
          "div",
          { class: "lpng-sec", "data-lp-finding-inspector": "1" },
          el(
            "div",
            { class: "lpng-sec-head" },
            el("span", { class: "lpng-sec-title" }, msym("analytics"), lpL(af.headlineZh, af.headlineEn)),
            el("span", { class: "lpng-badge", text: af.techSpec || "" })
          ),
          el("div", { text: lpL(af.explainZh, af.explainEn) })
        );

        // Spotlight visual modes for pixel targets
        if (af.target?.type === "pixelRegion" || af.target?.type === "pixelBufferCarved") {
          const modeRow = el("div", { class: "lpng-row" });
          for (const m of Object.values(LP.STEGO_OVERLAY_VISUAL_MODE_INFO)) {
            const b = el("button", {
              type: "button",
              class: `lpng-pill${state.overlayMode === "stegoSpotlight" && state.spotlightVisualMode === m.id ? " active" : ""}`,
              text: lpL(m.labelZh, m.labelEn),
            });
            b.addEventListener("click", () => {
              state.overlayMode = "stegoSpotlight";
              state.spotlightVisualMode = m.id;
              state.showCarvedPreviewOnCanvas = false;
              syncOverlayControls();
              renderCanvasSurface();
              renderDeepSearchPanel();
            });
            modeRow.append(b);
          }
          if (af.location) {
            modeRow.append(
              mkBtn(lpL("载入自定义 LSB 提取器", "Load into Custom LSB"), "tune", {
                class: "lpng-btn sm tonal",
                onclick: () => {
                  const cfg = LP.locationToCustomLsbConfig(af.location);
                  state.customLsb.masks = cfg.channelMasks.slice(0, 4);
                  state.customLsb.scanOrder = cfg.scanOrder;
                  state.customLsb.msbFirst = cfg.msbFirst;
                  state.customLsb.invert = cfg.invert;
                  state.customLsb.maxBytes = cfg.maxBytes;
                  const letters = ["R", "G", "B", "A"];
                  state.customLsb.channelOrder = cfg.channelOrder
                    .slice(0, cfg.channelCount)
                    .map((i) => letters[i] || "R")
                    .join("");
                  renderDeepSearchPanel();
                  setStatus(lpL("已自动填充自定义 LSB 参数", "Loaded hit parameters into Custom LSB Extractor"), "ok");
                },
              })
            );
          }
          insp.append(modeRow);
        }

        // Chunk structure jump
        if (af.target?.type === "chunkStructure" && Array.isArray(af.target.chunkIndices) && af.target.chunkIndices.length > 0) {
          const firstChunkIdx = af.target.chunkIndices[0];
          insp.append(
            el(
              "div",
              { class: "lpng-row" },
              el("span", { class: "lpng-badge warn", text: lpL(af.target.highlightLabelZh, af.target.highlightLabelEn) }),
              mkBtn(lpL(`定位到 Chunk #${firstChunkIdx}`, `Jump to Chunk #${firstChunkIdx}`), "layers", {
                class: "lpng-btn sm",
                onclick: () => {
                  const ch = state.doc.chunks[firstChunkIdx];
                  if (ch) state.selectedChunkId = ch.id;
                  switchTab("chunks");
                },
              })
            )
          );
        }

        // APNG flash frame buttons
        if (af.target?.type === "apngFlashFrames" && Array.isArray(af.target.frameIndices)) {
          const row = el("div", { class: "lpng-row" });
          for (const fi of af.target.frameIndices.slice(0, 12)) {
            row.append(
              mkBtn(`#${fi + 1}`, "photo_library", {
                class: "lpng-btn sm",
                onclick: () => {
                  state.apngFrameIndex = fi;
                  switchTab("apng");
                },
              })
            );
          }
          insp.append(row);
        }

        // Openable PNG preview & Carved file downloads
        if (af.openablePngBytes || af.carvedBytes) {
          const actRow = el("div", { class: "lpng-row" });
          if (af.openablePngBytes) {
            try {
              const subImg = LP.decodeDocument(LP.PngDocument.fromBytes(af.openablePngBytes)).image;
              insp.append(el("div", { class: "lpng-cand-thumb", style: "max-width:220px" }, makeThumbCanvas(subImg, 200, 96)));
            } catch {
              /* ignore */
            }
            actRow.append(
              mkBtn(lpL("在工作台打开内嵌 PNG", "Open Embedded PNG"), "open_in_full", {
                class: "lpng-btn sm primary",
                onclick: () => loadRawBytes(af.openablePngBytes, `${safeFileBase(state.name)}_carved_${af.id}.png`),
              }),
              mkBtn(lpL("下载内嵌 PNG", "Download Embedded PNG"), "download", {
                class: "lpng-btn sm",
                onclick: () => downloadBytes(af.openablePngBytes, `${safeFileBase(state.name)}_carved_${af.id}.png`, "image/png"),
              })
            );
          }
          if (af.carvedBytes) {
            const ext = af.carvedExtension || "bin";
            actRow.append(
              mkBtn(lpL(`下载雕刻产物 (.${ext}, ${fmtByteSize(af.carvedBytes.length)})`, `Download Carved (.${ext})`), "download", {
                class: "lpng-btn sm",
                onclick: () => downloadBytes(af.carvedBytes, `${safeFileBase(state.name)}_finding_${af.id}.${ext}`),
              })
            );
          }
          insp.append(actRow);
        }

        if (Array.isArray(af.zipEntries) && af.zipEntries.length > 0) {
          const zRow = el("div", { class: "lpng-row" });
          for (const ze of af.zipEntries) {
            zRow.append(
              mkBtn(`${ze.name} (${fmtByteSize(ze.data.length)})`, "download", {
                class: "lpng-btn sm",
                onclick: () => downloadBytes(ze.data, ze.name),
              })
            );
          }
          insp.append(el("div", { class: "lpng-sample-label", text: lpL("ZIP 内含文件：", "ZIP Entries:") }), zRow);
        }

        // Real 8-Bit Pixel Binary Proof Steps Table
        if (Array.isArray(af.proofSteps) && af.proofSteps.length > 0) {
          const table = el(
            "table",
            { class: "lpng-proof-table", "data-lp-proof-table": "1" },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", {}, lpL("字节 / 字符", "Byte / Char")),
                el("th", {}, lpL("像素坐标与 8 位二进制采样", "Pixel Coords & 8-Bit Binary Samples")),
                el("th", {}, lpL("拼出位串", "Assembled"))
              )
            )
          );
          const tbody = el("tbody");
          for (const step of af.proofSteps.slice(0, 12)) {
            const sampleCell = el("td");
            if (Array.isArray(step.bitSamples) && step.bitSamples.length > 0) {
              for (const bs of step.bitSamples) {
                sampleCell.append(
                  el(
                    "div",
                    {},
                    `(${bs.x},${bs.y}) ${lpL(bs.channelLabelZh, bs.channelLabelEn)}=${bs.rawValue} [`,
                    renderBinaryWithHighlights(bs.rawBinary, bs.bitPositions),
                    `] → ${bs.extractedBits}`
                  )
                );
              }
            } else {
              sampleCell.textContent = lpL(step.detailZh, step.detailEn);
            }
            tbody.append(
              el(
                "tr",
                {},
                el("td", {}, el("strong", { text: step.resultChar || lpL(step.titleZh, step.titleEn) }), step.resultByteHex ? el("div", { class: "lpng-pixel-muted", text: step.resultByteHex }) : null),
                sampleCell,
                el("td", { text: step.assembledBits || "—" })
              )
            );
          }
          table.append(tbody);
          insp.append(
            el("div", { class: "lpng-sample-label", text: lpL("真实 8 位像素二进制还原证明：", "Real 8-Bit Pixel Binary Proof:") }),
            el("div", { class: "lpng-proof-table-wrap" }, table)
          );
        }

        host.append(insp);
      }
    }

    // Collapsible Custom LSB Extractor (Expert / Advanced)
    const lsbDetails = el(
      "details",
      { class: "lpng-details lpng-expert-only" },
      el("summary", {}, msym("tune"), lpL("自定义 LSB 位平面提取器", "Custom LSB Bit-Plane Extractor"))
    );
    const lsbBody = el("div", { class: "lpng-details-body" });

    const orderSel = el(
      "select",
      { class: "lpng-select sm" },
      ...["RGB", "BGR", "RGBA", "RBG", "GRB", "GBR", "BRG", "R", "G", "B", "A"].map((v) =>
        el("option", { value: v, selected: state.customLsb.channelOrder === v }, v)
      )
    );
    orderSel.addEventListener("change", () => {
      state.customLsb.channelOrder = orderSel.value;
    });

    const scanSel = el(
      "select",
      { class: "lpng-select sm" },
      ...Object.values(LP.ZSTEG_SCAN_ORDER_INFO).map((s) =>
        el("option", { value: s.id, selected: state.customLsb.scanOrder === s.id }, lpL(s.labelZh, s.labelEn))
      )
    );
    scanSel.addEventListener("change", () => {
      state.customLsb.scanOrder = scanSel.value;
    });

    const msbSel = el(
      "select",
      { class: "lpng-select sm" },
      el("option", { value: "msb", selected: state.customLsb.msbFirst }, "MSB First"),
      el("option", { value: "lsb", selected: !state.customLsb.msbFirst }, "LSB First")
    );
    msbSel.addEventListener("change", () => {
      state.customLsb.msbFirst = msbSel.value === "msb";
    });

    const invChk = el("input", { type: "checkbox", checked: state.customLsb.invert });
    invChk.addEventListener("change", () => {
      state.customLsb.invert = invChk.checked;
    });

    const byteOffIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", value: String(state.customLsb.byteOffset), style: "width:76px" });
    const bitOffIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", max: "7", value: String(state.customLsb.bitOffset), style: "width:64px" });
    const maxLenIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "1", max: "2097152", value: String(state.customLsb.maxBytes), style: "width:92px" });
    byteOffIn.addEventListener("change", () => { state.customLsb.byteOffset = Math.max(0, Number(byteOffIn.value) || 0); });
    bitOffIn.addEventListener("change", () => { state.customLsb.bitOffset = Math.max(0, Number(bitOffIn.value) || 0); });
    maxLenIn.addEventListener("change", () => { state.customLsb.maxBytes = Math.max(1, Number(maxLenIn.value) || 4096); });

    // Per-channel bit toggles
    const chNames = ["R", "G", "B", "A"];
    for (let ch = 0; ch < 4; ch++) {
      const row = el("div", { class: "lpng-row" }, el("span", { class: "lpng-badge", text: chNames[ch] }));
      for (let bit = 7; bit >= 0; bit--) {
        const on = (state.customLsb.masks[ch] & (1 << bit)) !== 0;
        const chip = el("button", {
          type: "button",
          class: `lpng-bit-chip${on ? " on" : ""}`,
          text: String(bit),
        });
        chip.addEventListener("click", () => {
          state.customLsb.masks[ch] ^= 1 << bit;
          chip.classList.toggle("on", (state.customLsb.masks[ch] & (1 << bit)) !== 0);
          chip.setAttribute("aria-pressed", String((state.customLsb.masks[ch] & (1 << bit)) !== 0));
        });
        row.append(chip);
      }
      lsbBody.append(row);
    }

    lsbBody.append(
      el(
        "div",
        { class: "lpng-row" },
        el("label", { class: "lpng-field" }, lpL("通道序", "Channels"), orderSel),
        el("label", { class: "lpng-field" }, lpL("扫描序", "Scan Order"), scanSel),
        el("label", { class: "lpng-field" }, lpL("位序", "Bit Order"), msbSel),
        switchField(invChk, lpL("按位取反", "Invert"))
      ),
      el(
        "div",
        { class: "lpng-row" },
        el("label", { class: "lpng-field" }, lpL("字节偏移", "Byte Off"), byteOffIn),
        el("label", { class: "lpng-field" }, lpL("位偏移", "Bit Off"), bitOffIn),
        el("label", { class: "lpng-field" }, lpL("提取字节数", "Max Bytes"), maxLenIn),
        mkBtn(lpL("执行提取", "Extract"), "bolt", {
          class: "lpng-btn sm primary",
          onclick: () => {
            const img = state.modDecode?.image;
            if (!img) {
              setStatus(lpL("当前图像无法解码像素", "Image pixel buffer unavailable"), "error");
              return;
            }
            const chMap = { R: 0, G: 1, B: 2, A: 3 };
            const ord = Array.from(state.customLsb.channelOrder).map((c) => chMap[c] ?? 0);
            state.customLsb.lastResult = LP.extractCustomLsb(img, {
              channelMasks: state.customLsb.masks,
              channelOrder: ord,
              channelCount: ord.length,
              scanOrder: state.customLsb.scanOrder,
              msbFirst: state.customLsb.msbFirst,
              invert: state.customLsb.invert,
              byteOffset: state.customLsb.byteOffset,
              bitOffset: state.customLsb.bitOffset,
              maxBytes: state.customLsb.maxBytes,
            });
            renderDeepSearchPanel();
          },
        })
      )
    );

    const lr = state.customLsb.lastResult;
    if (lr) {
      lsbDetails.open = true;
      lsbBody.append(
        el(
          "div",
          { class: "lpng-row" },
          el("span", { class: "lpng-badge ok", text: `${fmtByteSize(lr.bytes.length)}` }),
          lr.detectedMagic ? el("span", { class: "lpng-badge primary", text: lr.detectedMagic }) : null,
          mkBtn(lpL("导出二进制", "Export Binary"), "download", {
            class: "lpng-btn sm",
            onclick: () => downloadBytes(lr.bytes, `${safeFileBase(state.name)}_lsb.bin`),
          })
        ),
        el("pre", { class: "lpng-hex-pre", text: `ASCII:\n${lr.asciiPreview}\n\nHEX:\n${lr.hexPreview}` })
      );
    }

    lsbDetails.append(lsbBody);
    host.append(lsbDetails);
  }

  // ---- TAB 4: APNG ANIMATION WORKSHOP ----
  function startApngPlayback() {
    if (state.apngFrames.length <= 1) return;
    state.apngPlaying = true;
    const step = () => {
      if (!state.apngPlaying || state.disposed || state.apngFrames.length === 0) return;
      const cur = state.apngFrames[state.apngFrameIndex];
      const delay = Math.max(20, cur ? cur.delayMs : 100);
      state.apngTimer = setTimeout(() => {
        if (!state.apngPlaying || state.disposed) return;
        state.apngFrameIndex = (state.apngFrameIndex + 1) % state.apngFrames.length;
        renderCanvasSurface();
        syncApngFrameSelection();
        step();
      }, delay);
    };
    step();
    renderApngPanel();
  }

  function syncApngFrameSelection() {
    for (const btn of panels.apng.querySelectorAll("[data-lp-apng-frame]")) {
      const idx = Number(btn.getAttribute("data-lp-apng-frame"));
      btn.classList.toggle("active", idx === state.apngFrameIndex);
    }
  }

  function renderApngPanel() {
    const host = panels.apng;
    host.replaceChildren();

    const info = state.apngInfo;
    if (!info || info.frames.length === 0) {
      host.append(
        el(
          "div",
          { class: "lpng-sec" },
          el("div", { class: "lpng-sec-title" }, lpL("未检测到 APNG 动画帧", "No APNG frames found"))
        )
      );
      return;
    }

    const frames = state.apngFrames;
    const curIdx = Math.min(state.apngFrameIndex, Math.max(0, frames.length - 1));
    state.apngFrameIndex = curIdx;
    const curFrame = frames[curIdx];
    const curMeta = info.frames[curIdx];

    // Playback & Loop Bar
    const loopInput = el("input", {
      type: "text", inputmode: "numeric",
      class: "lpng-input sm mono",
      min: "0",
      value: String(info.numPlays),
      style: "width:76px",
      title: lpL("0 表示无限循环", "0 = infinite loop"),
    });

    host.append(
      el(
        "div",
        { class: "lpng-sec" },
        el(
          "div",
          { class: "lpng-sec-head" },
          el("span", { class: "lpng-sec-title" }, lpL("动画帧", "Frames")),
          el("span", { class: "lpng-badge primary", "data-lp-apng-counter": "1", text: `${curIdx + 1} / ${info.frames.length}` })
        ),
        el(
          "div",
          { class: "lpng-row" },
          mkBtn(state.apngPlaying ? lpL("暂停", "Pause") : lpL("播放", "Play"), state.apngPlaying ? "pause" : "play_arrow", {
            class: "lpng-btn sm primary",
            "data-lp-action": "apng-play",
            onclick: () => {
              if (state.apngPlaying) {
                stopApngPlayback();
                renderApngPanel();
              } else {
                startApngPlayback();
              }
            },
          }),
          mkBtn(lpL("上一帧", "Prev"), "chevron_left", {
            class: "lpng-btn sm",
            onclick: () => {
              stopApngPlayback();
              state.apngFrameIndex = (curIdx - 1 + frames.length) % frames.length;
              renderCanvasSurface();
              renderApngPanel();
            },
          }),
          mkBtn(lpL("下一帧", "Next"), "chevron_right", {
            class: "lpng-btn sm",
            onclick: () => {
              stopApngPlayback();
              state.apngFrameIndex = (curIdx + 1) % frames.length;
              renderCanvasSurface();
              renderApngPanel();
            },
          }),
          el("span", { class: "lpng-sample-label", text: lpL("循环:", "Loops:") }),
          loopInput,
          mkBtn(lpL("设循环", "Set Loops"), "check", {
            class: "lpng-btn sm",
            onclick: () => {
              const next = state.doc.clone();
              LP.updateLoopCount(next, Number(loopInput.value) || 0);
              commitDoc(next, `更新 APNG 循环次数为 ${Number(loopInput.value) || 0}`, `Updated APNG loop count`);
            },
          })
        )
      )
    );

    // Frame Timeline Strip
    const strip = el("div", { class: "lpng-apng-strip", "data-lp-apng-strip": "1" });
    frames.forEach((f, i) => {
      const card = el(
        "button",
        {
          type: "button",
          class: `lpng-apng-frame${i === curIdx ? " active" : ""}`,
          "aria-pressed": String(i === curIdx),
          "data-lp-apng-frame": String(i),
        },
        makeThumbCanvas(f.image, 72, 72),
        el("span", { class: "lpng-apng-frame-meta", text: `#${i + 1} · ${f.delayMs}ms` })
      );
      card.addEventListener("click", () => {
        stopApngPlayback();
        state.apngFrameIndex = i;
        renderCanvasSurface();
        renderApngPanel();
      });
      strip.append(card);
    });
    host.append(strip);

    // Selected Frame Properties Editor
    if (curMeta && curFrame) {
      const numIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", max: "65535", value: String(curMeta.delayNum), style: "width:80px" });
      const denIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", max: "65535", value: String(curMeta.delayDen), style: "width:80px" });
      const dispSel = el(
        "select",
        { class: "lpng-select sm" },
        ...Object.values(LP.APNG_DISPOSE_OP_INFO).map((d) =>
          el("option", { value: String(d.code), selected: curMeta.disposeOp === d.code }, `${d.code}: ${lpL(d.labelZh, d.labelEn)}`)
        )
      );
      const blendSel = el(
        "select",
        { class: "lpng-select sm" },
        ...Object.values(LP.APNG_BLEND_OP_INFO).map((b) =>
          el("option", { value: String(b.code), selected: curMeta.blendOp === b.code }, `${b.code}: ${lpL(b.labelZh, b.labelEn)}`)
        )
      );

      host.append(
        el(
          "div",
          { class: "lpng-sec" },
          el(
            "div",
            { class: "lpng-sec-title" },
            msym("edit"),
            lpL(`帧 #${curIdx + 1} 参数 (${curMeta.width}×${curMeta.height} @ +${curMeta.xOffset},${curMeta.yOffset})`, `Frame #${curIdx + 1} (${curMeta.width}x${curMeta.height} @ +${curMeta.xOffset},${curMeta.yOffset})`)
          ),
          el(
            "div",
            { class: "lpng-row" },
            el("label", { class: "lpng-field" }, lpL("延迟分子", "Numerator"), numIn),
            el("label", { class: "lpng-field" }, lpL("延迟分母", "Denominator"), denIn),
            mkBtn(lpL("更新延迟", "Update Delay"), "schedule", {
              class: "lpng-btn sm",
              onclick: () => {
                const next = state.doc.clone();
                LP.updateFrameDelay(next, curIdx, Number(numIn.value), Number(denIn.value));
                commitDoc(next, `修改第 ${curIdx + 1} 帧延迟`, `Updated frame #${curIdx + 1} delay`);
              },
            })
          ),
          el(
            "div",
            { class: "lpng-row" },
            el("label", { class: "lpng-field" }, lpL("帧处置", "Dispose"), dispSel),
            el("label", { class: "lpng-field" }, lpL("混合方式", "Blend"), blendSel),
            mkBtn(lpL("更新混合/处置", "Update Ops"), "check", {
              class: "lpng-btn sm",
              onclick: () => {
                const next = state.doc.clone();
                LP.updateFrameOps(next, curIdx, Number(dispSel.value), Number(blendSel.value));
                commitDoc(next, `更新第 ${curIdx + 1} 帧 Dispose/Blend`, `Updated frame #${curIdx + 1} ops`);
              },
            })
          ),
          el(
            "div",
            { class: "lpng-row" },
            mkBtn(lpL("前移此帧", "Move Earlier"), "chevron_left", {
              class: "lpng-btn sm",
              disabled: curIdx === 0,
              onclick: () => {
                const next = state.doc.clone();
                LP.reorderApngFrames(next, curIdx, curIdx - 1);
                state.apngFrameIndex = curIdx - 1;
                commitDoc(next, `前移 APNG 帧 #${curIdx + 1}`, `Moved APNG frame #${curIdx + 1} earlier`);
              },
            }),
            mkBtn(lpL("后移此帧", "Move Later"), "chevron_right", {
              class: "lpng-btn sm",
              disabled: curIdx >= frames.length - 1,
              onclick: () => {
                const next = state.doc.clone();
                LP.reorderApngFrames(next, curIdx, curIdx + 1);
                state.apngFrameIndex = curIdx + 1;
                commitDoc(next, `后移 APNG 帧 #${curIdx + 1}`, `Moved APNG frame #${curIdx + 1} later`);
              },
            }),
            mkBtn(lpL("导出当前帧 PNG", "Export Frame PNG"), "download", {
              class: "lpng-btn sm tonal",
              onclick: () => {
                const bytes = LP.buildPngDocumentFromRgba(curFrame.image).toBytes();
                downloadBytes(bytes, `${safeFileBase(state.name)}_frame_${curIdx + 1}.png`, "image/png");
              },
            })
          )
        )
      );
    }

    // APNG Forensics Subpanel
    const fRep = state.apngForensics;
    if (fRep) {
      const fSec = el(
        "div",
        { class: "lpng-sec" },
        el("div", { class: "lpng-sec-title" }, lpL("帧延迟与偏移", "Frame timing and offsets")),
        el(
          "div",
          { class: "lpng-kv-list" },
          el("span", { class: "lpng-kv-k", text: lpL("常规帧延迟中位数", "Median Delay") }),
          el("span", { class: "lpng-kv-v", text: `${fRep.medianDelayMs} ms (${fRep.frameCount} frames)` }),
          el("span", { class: "lpng-kv-k", text: lpL("偏移坐标范围", "Offset Bounds") }),
          el("span", {
            class: "lpng-kv-v",
            text: `(${fRep.offsetBounds.minX},${fRep.offsetBounds.minY}) → (${fRep.offsetBounds.maxX},${fRep.offsetBounds.maxY})`,
          })
        )
      );

      if (fRep.outlierFlashFrames.length > 0) {
        fSec.append(
          el(
            "div",
            { class: "lpng-alert warn" },
            el("div", { class: "lpng-alert-title", text: lpL(`检测到 ${fRep.outlierFlashFrames.length} 个超短闪现帧`, `${fRep.outlierFlashFrames.length} Outlier Flash Frame(s) Detected`) }),
            el(
              "div",
              { class: "lpng-row" },
              ...fRep.outlierFlashFrames.map((ff) =>
                mkBtn(`#${ff.frameIndex + 1} (${ff.delayMs}ms)`, null, {
                  class: "lpng-btn sm",
                  onclick: () => {
                    stopApngPlayback();
                    state.apngFrameIndex = ff.frameIndex;
                    renderCanvasSurface();
                    renderApngPanel();
                  },
                })
              )
            )
          )
        );
      }

      if (fRep.decodedDelayNumAscii || fRep.delayBinaryHint) {
        const txt = fRep.decodedDelayNumAscii || fRep.delayBinaryHint;
        fSec.append(
          el(
            "div",
            { class: "lpng-alert ok" },
            el("div", { class: "lpng-alert-title", text: lpL("delay_num / 延迟隐写提取结果", "Extracted Delay Steganography") }),
            el("div", { class: "lpng-finding-preview", text: txt })
          )
        );
      }

      fSec.append(
        el(
          "div",
          { class: "lpng-row" },
          mkBtn(lpL("画布预览帧 (x,y) 偏移散点图", "Render (x,y) Offset Scatter Plot"), "analytics", {
            class: "lpng-btn sm primary",
            "data-lp-action": "apng-offset-plot",
            onclick: () => {
              state.overlayMode = "apngOffsetPlot";
              syncOverlayControls();
              renderCanvasSurface();
            },
          }),
          mkBtn(lpL("下载散点图 PNG", "Download Scatter PNG"), "download", {
            class: "lpng-btn sm",
            onclick: () => {
              const plot = LP.renderApngOffsetPlot(state.doc, 512, 384);
              const bytes = LP.buildPngDocumentFromRgba(plot).toBytes();
              downloadBytes(bytes, `${safeFileBase(state.name)}_offset_plot.png`, "image/png");
            },
          })
        )
      );
      host.append(fSec);
    }
  }

  // ---- TAB 5: PALETTE & COLOR LAB ----
  function renderColorLabPanel() {
    const host = panels.colorLab;
    host.replaceChildren();

    const doc = state.doc;
    const palette = LP.readPalette(doc, state.modDecode?.paletteIndices || null);

    // 1. Indexed PLTE / tRNS Interactive Palette Grid
    const palSec = el(
      "div",
      { class: "lpng-sec" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL(`调色板 (${palette.length})`, `Palette (${palette.length})`)),
      )
    );

    if (palette.length === 0) {
      palSec.append(
        el("div", { class: "lpng-pixel-muted", text: lpL("当前图片非索引色模式（无 PLTE 调色板块）。", "Current PNG is not an indexed-palette image (no PLTE chunk).") })
      );
    } else {
      if (state.selectedPaletteIndex >= palette.length) state.selectedPaletteIndex = 0;
      if (state.swapSlotA >= palette.length) state.swapSlotA = 0;
      if (state.swapSlotB >= palette.length) state.swapSlotB = Math.min(1, palette.length - 1);

      const grid = el("div", { class: "lpng-pal-grid", "data-lp-palette-grid": "1" });
      for (const entry of palette) {
        const isSel = entry.index === state.selectedPaletteIndex;
        const isSwap = entry.index === state.swapSlotA || entry.index === state.swapSlotB;
        const pickChk = el("input", {
          type: "checkbox",
          checked: isSwap,
          "aria-label": lpL(`勾选交换槽位 #${entry.index}`, `Pick swap slot #${entry.index}`),
          title: lpL("勾选用于槽位交换", "Check to pick for palette swap"),
          onclick: (e) => {
            e.stopPropagation();
            if (entry.index === state.swapSlotA) {
              state.swapSlotA = state.swapSlotB;
            } else if (entry.index === state.swapSlotB) {
              state.swapSlotB = state.swapSlotA;
            } else {
              state.swapSlotA = state.swapSlotB;
              state.swapSlotB = entry.index;
            }
            renderColorLabPanel();
          },
        });
        const cell = el(
          "div",
          {
            class: `lpng-pal-cell${isSel ? " selected" : ""}${isSwap ? " swap-pick" : ""}`,
            role: "group", tabindex: "0", "aria-current": String(isSel),
            "aria-label": lpL(`选择调色板颜色 ${entry.index}`, `Select palette color ${entry.index}`),
            "data-lp-pal-idx": String(entry.index),
            title: `#${entry.index} ${rgbToHex(entry.r, entry.g, entry.b)} · α=${entry.alpha} · ${entry.pixelCount} px`,
          },
          el("div", {
            class: "lpng-pal-swatch",
            style: `background:rgba(${entry.r},${entry.g},${entry.b},${(entry.alpha / 255).toFixed(3)})`,
          }),
          el(
            "div",
            { class: "lpng-pal-meta" },
            el("span", { text: `#${entry.index}` }),
            el("span", { text: entry.alpha < 255 ? `α${entry.alpha}` : `${entry.pixelCount}p` }),
            pickChk
          )
        );
        cell.addEventListener("mouseenter", () => {
          state.hoverHighlightPaletteIndex = entry.index;
          decodeBoth({ preserveOriginal: true });
          renderCanvasSurface();
        });
        cell.addEventListener("mouseleave", () => {
          if (state.hoverHighlightPaletteIndex !== null) {
            state.hoverHighlightPaletteIndex = null;
            decodeBoth({ preserveOriginal: true });
            renderCanvasSurface();
          }
        });
        cell.addEventListener("click", () => {
          state.selectedPaletteIndex = entry.index;
          renderColorLabPanel();
        });
        cell.addEventListener("keydown", (e) => {
          if (e.target !== cell || !["Enter", " "].includes(e.key)) return;
          e.preventDefault(); cell.click();
          panels.colorLab.querySelector(`[data-lp-pal-idx="${entry.index}"]`)?.focus({ preventScroll: true });
        });
        grid.append(cell);
      }
      palSec.append(grid);

      // Selected Swatch Editor
      const cur = palette[state.selectedPaletteIndex];
      if (cur) {
        const colorIn = el("input", { type: "color", value: rgbToHex(cur.r, cur.g, cur.b), "aria-label": lpL("调色板颜色", "Palette color") });
        const alphaIn = el("input", { type: "range", class: "lpng-range", min: "0", max: "255", value: String(cur.alpha), "aria-label": "Alpha" });
        const alphaVal = el("span", { class: "lpng-badge", text: `α=${cur.alpha}` });
        alphaIn.addEventListener("input", () => {
          alphaVal.textContent = `α=${alphaIn.value}`;
        });

        palSec.append(
          el(
            "div",
            { class: "lpng-row" },
            el("span", { class: "lpng-badge primary", text: `#${cur.index}` }),
            colorIn,
            mkBtn(lpL("应用改色", "Set Color"), "colorize", {
              class: "lpng-btn sm",
              onclick: () => {
                const next = doc.clone();
                LP.setPaletteColor(next, cur.index, hexToRgb(colorIn.value));
                commitDoc(next, `修改调色板 #${cur.index} 颜色为 ${colorIn.value}`, `Set PLTE #${cur.index} to ${colorIn.value}`);
              },
            }),
            alphaIn,
            alphaVal,
            mkBtn(lpL("应用 Alpha", "Set Alpha"), "check", {
              class: "lpng-btn sm",
              onclick: () => {
                const next = doc.clone();
                LP.setPaletteAlpha(next, cur.index, Number(alphaIn.value));
                commitDoc(next, `修改调色板 #${cur.index} 透明度为 ${alphaIn.value}`, `Set tRNS #${cur.index} alpha to ${alphaIn.value}`);
              },
            })
          )
        );
      }

      // Visual-Lossless Pixel-Remapping Palette Swap
      if (palette.length >= 2) {
        const slotASel = el(
          "select",
          { class: "lpng-select sm", "data-lp-swap-a": "1" },
          ...palette.map((p) => el("option", { value: String(p.index), selected: p.index === state.swapSlotA }, `#${p.index} (${rgbToHex(p.r, p.g, p.b)})`))
        );
        const slotBSel = el(
          "select",
          { class: "lpng-select sm", "data-lp-swap-b": "1" },
          ...palette.map((p) => el("option", { value: String(p.index), selected: p.index === state.swapSlotB }, `#${p.index} (${rgbToHex(p.r, p.g, p.b)})`))
        );
        slotASel.addEventListener("change", () => {
          state.swapSlotA = Number(slotASel.value);
          renderColorLabPanel();
        });
        slotBSel.addEventListener("change", () => {
          state.swapSlotB = Number(slotBSel.value);
          renderColorLabPanel();
        });
        const remapChk = el("input", { type: "checkbox", checked: state.swapRemapPixels });
        remapChk.addEventListener("change", () => {
          state.swapRemapPixels = remapChk.checked;
        });

        palSec.append(
          el(
            "div",
            { class: "lpng-row" },
            el("span", { class: "lpng-sample-label", text: lpL("槽位交换：", "Swap Slots:") }),
            slotASel,
            el("span", {}, "⇄"),
            slotBSel,
            switchField(remapChk, lpL("重映射像素", "Remap pixels")),
            mkBtn(lpL("交换调色板槽位", "Swap Entries"), "swap_horiz", {
              class: "lpng-btn sm primary",
              "data-lp-action": "swap-palette",
              onclick: () => {
                try {
                  const next = doc.clone();
                  LP.swapPaletteEntries(next, state.swapSlotA, state.swapSlotB, state.swapRemapPixels);
                  commitDoc(
                    next,
                    `交换调色板 #${state.swapSlotA} ⇄ #${state.swapSlotB} (${state.swapRemapPixels ? "无损重映射" : "仅换色槽"})`,
                    `Swapped PLTE #${state.swapSlotA} <-> #${state.swapSlotB} (${state.swapRemapPixels ? "lossless remap" : "raw swap"})`
                  );
                } catch (err) {
                  setStatus(err.message, "error");
                }
              },
            })
          )
        );
      }
    }
    host.append(palSec);

    // 2. Color & Physical Chunks (gAMA, sRGB, bKGD, pHYs, iCCP, Transparent Highlight)
    const curGamma = state.modDecode?.gamma || 0.45455;
    const gammaRange = el("input", { type: "range", class: "lpng-range", min: "0.10", max: "2.50", step: "0.01", value: curGamma.toFixed(2), "aria-label": "Gamma" });
    const gammaOut = el("span", { class: "lpng-badge", text: curGamma.toFixed(5) });
    gammaRange.addEventListener("input", () => {
      gammaOut.textContent = Number(gammaRange.value).toFixed(3);
    });

    const srgbChunk = doc.firstChunk("sRGB");
    const srgbSel = el(
      "select",
      { class: "lpng-select sm" },
      ...[
        [0, "0 · Perceptual"],
        [1, "1 · Relative Colorimetric"],
        [2, "2 · Saturation"],
        [3, "3 · Absolute Colorimetric"],
      ].map(([v, l]) => el("option", { value: String(v), selected: srgbChunk ? srgbChunk.data[0] === v : v === 0 }, l))
    );

    const bkgdRgb = state.modDecode?.bkgdRgb || [251, 247, 240];
    const bkgdColorIn = el("input", { type: "color", value: rgbToHex(bkgdRgb[0], bkgdRgb[1], bkgdRgb[2]), "aria-label": lpL("背景色", "Background color") });
    const showBkgdChk = el("input", { type: "checkbox", checked: state.previewOptions.applyBkgd });
    showBkgdChk.addEventListener("change", () => {
      state.previewOptions.applyBkgd = showBkgdChk.checked;
      redecodeAndRender({ preserveOriginal: true });
    });

    const curPhys = state.modDecode?.phys;
    const curDpiX = curPhys && curPhys.unit === 1 ? Math.round(curPhys.x * 0.0254) : 72;
    const curDpiY = curPhys && curPhys.unit === 1 ? Math.round(curPhys.y * 0.0254) : 72;
    const dpiXIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "1", value: String(curDpiX), style: "width:76px" });
    const dpiYIn = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "1", value: String(curDpiY), style: "width:76px" });

    const iccp = LP.readIccpInfo(doc);
    const hiTransChk = el("input", { type: "checkbox", checked: state.previewOptions.highlightTransparent });
    hiTransChk.addEventListener("change", () => {
      state.previewOptions.highlightTransparent = hiTransChk.checked;
      redecodeAndRender({ preserveOriginal: true });
    });

    const colorSec = el(
      "div",
      { class: "lpng-sec" },
      el("div", { class: "lpng-sec-title" }, lpL("色彩与分辨率", "Color and resolution")),
      // gAMA
      el(
        "div",
        { class: "lpng-row" },
        el("span", { class: "lpng-badge", text: "gAMA" }),
        gammaRange,
        gammaOut,
        mkBtn(lpL("写入 gAMA", "Set"), "check", {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setGamma(next, Number(gammaRange.value));
            commitDoc(next, `设置 gAMA = ${Number(gammaRange.value).toFixed(3)}`, `Set gAMA = ${Number(gammaRange.value).toFixed(3)}`);
          },
        }),
        mkBtn("0.455", null, {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setGamma(next, 0.45455);
            commitDoc(next, "设置标准 gAMA 1/2.2", "Set standard gAMA 1/2.2");
          },
        }),
        mkBtn("0.65", null, {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setGamma(next, 0.65);
            commitDoc(next, "设置提亮 gAMA 0.65", "Set brighter gAMA 0.65");
          },
        }),
        mkBtn(lpL("移除", "Remove"), "delete", {
          class: "lpng-btn sm danger",
          onclick: () => {
            const next = doc.clone();
            if (LP.removeGamma(next)) commitDoc(next, "移除 gAMA", "Removed gAMA");
          },
        })
      ),
      // sRGB
      el(
        "div",
        { class: "lpng-row" },
        el("span", { class: "lpng-badge", text: "sRGB" }),
        srgbSel,
        mkBtn(lpL("写入 sRGB", "Set"), "check", {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setSrgb(next, Number(srgbSel.value));
            commitDoc(next, `设置 sRGB 意图 ${srgbSel.value}`, `Set sRGB intent ${srgbSel.value}`);
          },
        }),
        mkBtn(lpL("移除", "Remove"), "delete", {
          class: "lpng-btn sm danger",
          onclick: () => {
            const next = doc.clone();
            if (LP.removeSrgb(next)) commitDoc(next, "移除 sRGB", "Removed sRGB");
          },
        })
      ),
      // bKGD
      el(
        "div",
        { class: "lpng-row" },
        el("span", { class: "lpng-badge", text: "bKGD" }),
        bkgdColorIn,
        mkBtn(lpL("写入 bKGD", "Set"), "check", {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setBkgdRgb(next, hexToRgb(bkgdColorIn.value));
            state.previewOptions.applyBkgd = true;
            commitDoc(next, `设置背景色 bKGD ${bkgdColorIn.value}`, `Set bKGD ${bkgdColorIn.value}`);
          },
        }),
        mkBtn(lpL("移除", "Remove"), "delete", {
          class: "lpng-btn sm danger",
          onclick: () => {
            const next = doc.clone();
            if (LP.removeBkgd(next)) commitDoc(next, "移除 bKGD", "Removed bKGD");
          },
        }),
        switchField(showBkgdChk, lpL("预览 bKGD 背景", "Preview bKGD"))
      ),
      // pHYs
      el(
        "div",
        { class: "lpng-row" },
        el("span", { class: "lpng-badge", text: "pHYs DPI" }),
        dpiXIn,
        "×",
        dpiYIn,
        mkBtn(lpL("写入 DPI", "Set DPI"), "check", {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setPhysDpi(next, Number(dpiXIn.value) || 72, Number(dpiYIn.value) || 72);
            commitDoc(next, `设置 pHYs ${dpiXIn.value}×${dpiYIn.value} DPI`, `Set pHYs DPI`);
          },
        }),
        mkBtn("300 DPI", null, {
          class: "lpng-btn sm",
          onclick: () => {
            const next = doc.clone();
            LP.setPhysDpi(next, 300, 300);
            commitDoc(next, "设置 300 DPI", "Set 300 DPI");
          },
        }),
        mkBtn(lpL("移除", "Remove"), "delete", {
          class: "lpng-btn sm danger",
          onclick: () => {
            const next = doc.clone();
            if (LP.removePhys(next)) commitDoc(next, "移除 pHYs", "Removed pHYs");
          },
        })
      ),
      // iCCP & Highlight Transparent
      el(
        "div",
        { class: "lpng-row" },
        el("span", { class: "lpng-badge", text: "iCCP" }),
        el("span", {
          class: "lpng-pixel-muted",
          text: iccp
            ? `${iccp.name || "(unnamed)"} · ${fmtByteSize(iccp.compressedSize)} → ${fmtByteSize(iccp.decompressedSize)}`
            : lpL("未嵌入 ICC 配置文件", "No embedded iCCP profile"),
        }),
        iccp
          ? mkBtn(lpL("清除 iCCP", "Remove iCCP"), "delete", {
              class: "lpng-btn sm danger",
              onclick: () => {
                const next = doc.clone();
                if (LP.removeIccp(next)) commitDoc(next, "移除 iCCP 配置文件", "Removed iCCP profile");
              },
            })
          : null,
        el("span", { class: "lpng-spacer" }),
        switchField(hiTransChk, lpL("高亮透明像素", "Highlight transparent pixels"))
      )
    );
    host.append(colorSec);
  }

  // ---- TAB 6: METADATA, AI PROMPTS & PRIVACY SCRUBBER ----
  function renderMetadataPanel() {
    const host = panels.metadata;
    host.replaceChildren();
    const doc = state.doc;

    // 1. Privacy Risk Audit & One-Click Scrubber
    const priv = LP.scanPrivacyReport(doc, {
      includePhys: state.privacyOpts.stripPhys,
      includeIccp: state.privacyOpts.stripIccp,
    });
    const riskCls =
      priv.riskLevel === LP.PRIVACY_RISK.high
        ? "err"
        : priv.riskLevel === LP.PRIVACY_RISK.medium
          ? "warn"
          : priv.riskLevel === LP.PRIVACY_RISK.clean
            ? "ok"
            : "";

    const mkPrivCheck = (key, zh, en) => {
      const inp = el("input", { type: "checkbox", checked: Boolean(state.privacyOpts[key]) });
      inp.addEventListener("change", () => {
        state.privacyOpts[key] = inp.checked;
        if (key === "stripPhys" || key === "stripIccp") renderMetadataPanel();
      });
      return switchField(inp, lpL(zh, en));
    };

    const privSec = el(
      "div",
      { class: "lpng-sec", "data-lp-privacy-card": "1" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL("隐私信息", "Privacy")),
        el("span", {
          class: `lpng-badge ${riskCls}`,
          "data-lp-privacy-risk": priv.riskLevel,
          text: `${lpL(priv.riskInfo.labelZh, priv.riskInfo.labelEn)} · ${priv.items.length} (${fmtByteSize(priv.removableBytes)})`,
        })
      ),
      el(
        "div",
        { class: "lpng-row" },
        mkPrivCheck("keepAiInfo", "保留 AI 提示词", "Keep AI Prompts"),
        mkPrivCheck("stripPhys", "清除 pHYs", "Strip pHYs"),
        mkPrivCheck("stripIccp", "清除 iCCP", "Strip iCCP"),
        mkPrivCheck("stripTrailing", "清除尾部数据", "Strip Trailer")
      ),
      el(
        "div",
        { class: "lpng-row" },
        mkBtn(lpL("一键隐私脱敏", "One-Click Privacy Scrub"), "delete_sweep", {
          class: "lpng-btn primary",
          "data-lp-action": "privacy-scrub",
          onclick: () => {
            const res = LP.stripPrivacyMetadata(doc, state.privacyOpts);
            commitDoc(
              res.document,
              `一键隐私脱敏（移除 ${res.removedCount} 项，节省 ${fmtByteSize(res.savedBytes)}）`,
              `Privacy scrubbed (${res.removedCount} removed, saved ${fmtByteSize(res.savedBytes)})`
            );
          },
        })
      )
    );

    for (const item of priv.items) {
      const cls = item.risk === "high" ? "err" : item.risk === "medium" ? "warn" : "";
      privSec.append(
        el(
          "div",
          { class: `lpng-alert ${cls}` },
          el(
            "div",
            { class: "lpng-alert-title" },
            el("span", { text: lpL(({ "AI Prompt": "生成提示词", Timestamp: "修改时间", "Physical DPI": "分辨率", "ICC Profile": "色彩配置", "Trailing Data": "尾部数据" })[item.category] || item.category, item.category) }),
            el("span", { class: "lpng-pixel-muted", text: fmtByteSize(item.byteSize) })
          ),
          el("div", { text: lpL(item.summaryZh, item.summaryEn) })
        )
      );
    }
    host.append(privSec);

    // 2. AI Generation Metadata Card (SD / ComfyUI / NovelAI / Midjourney)
    const ai = LP.extractAiInfo(doc);
    const aiSec = el(
      "div",
      { class: "lpng-sec", "data-lp-ai-card": "1" },
      el(
        "div",
        { class: "lpng-sec-head" },
        el("span", { class: "lpng-sec-title" }, lpL("生成信息与提示词", "Generation data and prompts")),
        ai ? el("span", { class: "lpng-badge", "data-lp-ai-source": ai.source, text: ai.sourceLabel }) : null
      )
    );

    if (ai) {
      const chips = el("div", { class: "lpng-row" });
      for (const [k, v] of [
        ["Model", ai.model],
        ["Sampler", ai.sampler],
        ["Steps", ai.steps],
        ["CFG", ai.cfgScale],
        ["Seed", ai.seed],
        ["Size", ai.size],
        ["Software", ai.software],
      ]) {
        if (v) chips.append(el("span", { class: "lpng-badge", text: `${k}: ${v}` }));
      }
      if (chips.children.length > 0) aiSec.append(chips);

      const posTa = el("textarea", {
        class: "lpng-textarea",
        "data-lp-sd-positive": "1",
        placeholder: lpL("正向提示词 (Positive Prompt)", "Positive Prompt"),
      });
      posTa.value = ai.positivePrompt || "";
      const negTa = el("textarea", {
        class: "lpng-textarea",
        "data-lp-sd-negative": "1",
        placeholder: lpL("反向提示词 (Negative Prompt)", "Negative Prompt"),
      });
      negTa.value = ai.negativePrompt || "";

      aiSec.append(
        el("label", { class: "lpng-field" }, lpL("正向提示词 (Positive Prompt)", "Positive Prompt"), posTa),
        el("label", { class: "lpng-field" }, lpL("反向提示词 (Negative Prompt)", "Negative Prompt"), negTa),
        el(
          "div",
          { class: "lpng-row" },
          mkBtn(lpL("保存 SD 提示词到 PNG", "Save SD Prompts to PNG"), "save", {
            class: "lpng-btn sm primary",
            "data-lp-action": "save-sd-prompt",
            onclick: () => {
              const next = doc.clone();
              LP.updateSdPrompt(next, posTa.value, negTa.value);
              commitDoc(next, "更新 Stable Diffusion 提示词", "Updated Stable Diffusion prompts");
            },
          })
        )
      );

      if (ai.comfyWorkflowJson || ai.comfyPromptJson) {
        const jsonTxt = ai.comfyWorkflowJson || ai.comfyPromptJson;
        aiSec.append(
          el(
            "details",
            { class: "lpng-details" },
            el("summary", {}, msym("code"), lpL("查看 ComfyUI 工作流 JSON", "Inspect ComfyUI Workflow JSON")),
            el(
              "div",
              { class: "lpng-details-body" },
              mkBtn(lpL("复制 JSON", "Copy JSON"), "content_copy", {
                class: "lpng-btn sm",
                onclick: () => copyToClipboard(jsonTxt, () => setStatus(lpL("已复制 ComfyUI JSON", "Copied ComfyUI JSON"), "ok")),
              }),
              el("pre", { class: "lpng-hex-pre", text: jsonTxt })
            )
          )
        );
      }
      host.append(aiSec);
    }

    // 3. Text Chunks (tEXt / zTXt / iTXt) CRUD
    const entries = LP.extractTextEntries(doc);
    const textSec = el(
      "div",
      { class: "lpng-sec" },
      el("div", { class: "lpng-sec-title" }, msym("text_fields"), lpL(`文本元数据块 (${entries.length})`, `Text Metadata Chunks (${entries.length})`))
    );
    for (const entry of entries) {
      const kwIn = el("input", { type: "text", class: "lpng-input sm", value: entry.keyword, style: "width:140px" });
      const valTa = el("textarea", { class: "lpng-textarea", style: "min-height:52px" });
      valTa.value = entry.text;
      textSec.append(
        el(
          "div",
          { class: "lpng-meta-item" },
          el(
            "div",
            { class: "lpng-row" },
            el("span", { class: "lpng-badge", text: entry.chunkType }),
            kwIn,
            el("span", { class: "lpng-spacer" }),
            mkBtn(lpL("保存", "Save"), "save", {
              class: "lpng-btn sm",
              onclick: () => {
                const next = doc.clone();
                LP.updateTextEntry(next, entry.chunkId, kwIn.value, valTa.value);
                commitDoc(next, `更新文本块 ${kwIn.value}`, `Updated text chunk ${kwIn.value}`);
              },
            }),
            mkBtn("", "delete", {
              class: "lpng-btn sm icon-only danger",
              title: lpL("删除", "Delete"),
              onclick: () => {
                const next = doc.clone();
                next.removeChunk(entry.chunkId);
                commitDoc(next, `删除文本块 ${entry.keyword}`, `Deleted text chunk ${entry.keyword}`);
              },
            })
          ),
          valTa
        )
      );
    }

    // Add new text chunk
    const newTypeSel = el(
      "select",
      { class: "lpng-select sm" },
      el("option", { value: "tEXt" }, "tEXt"),
      el("option", { value: "zTXt" }, "zTXt"),
      el("option", { value: "iTXt" }, "iTXt (UTF-8)")
    );
    const newKwIn = el("input", { type: "text", class: "lpng-input sm", placeholder: lpL("键名 (如 Comment)", "Keyword (e.g. Comment)"), style: "width:150px" });
    const newValIn = el("input", { type: "text", class: "lpng-input sm", placeholder: lpL("文本内容", "Text value"), style: "flex:1 1 160px" });
    textSec.append(
      el(
        "div",
        { class: "lpng-row" },
        newTypeSel,
        newKwIn,
        newValIn,
        mkBtn(lpL("添加文本块", "Add Text"), "add", {
          class: "lpng-btn sm tonal",
          onclick: () => {
            const kw = newKwIn.value.trim();
            if (!kw) {
              setStatus(lpL("请输入文本块键名", "Please enter a keyword"), "warn");
              return;
            }
            const next = doc.clone();
            const c =
              newTypeSel.value === "zTXt"
                ? LP.makeZtxtChunk(next, kw, newValIn.value)
                : newTypeSel.value === "iTXt"
                  ? LP.makeItxtChunk(next, kw, newValIn.value, false)
                  : LP.makeTextChunk(next, kw, newValIn.value);
            const iendIdx = next.chunks.findIndex((x) => x.type === "IEND");
            next.chunks.splice(iendIdx >= 0 ? iendIdx : next.chunks.length, 0, c);
            commitDoc(next, `添加 ${newTypeSel.value} 块 ${kw}`, `Added ${newTypeSel.value} chunk ${kw}`);
          },
        })
      )
    );
    host.append(textSec);

    // 4. Timestamp (tIME) & EXIF / GPS
    const timeInfo = LP.parseTimeChunk(doc);
    const now = new Date();
    const tY = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", value: String(timeInfo ? timeInfo.year : now.getUTCFullYear()), style: "width:74px" });
    const tMo = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "1", max: "12", value: String(timeInfo ? timeInfo.month : now.getUTCMonth() + 1), style: "width:56px" });
    const tD = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "1", max: "31", value: String(timeInfo ? timeInfo.day : now.getUTCDate()), style: "width:56px" });
    const tH = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", max: "23", value: String(timeInfo ? timeInfo.hour : now.getUTCHours()), style: "width:56px" });
    const tMi = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", max: "59", value: String(timeInfo ? timeInfo.minute : now.getUTCMinutes()), style: "width:56px" });
    const tS = el("input", { type: "text", inputmode: "numeric", class: "lpng-input sm mono", min: "0", max: "60", value: String(timeInfo ? timeInfo.second : now.getUTCSeconds()), style: "width:56px" });

    host.append(
      el(
        "div",
        { class: "lpng-sec" },
        el(
          "div",
          { class: "lpng-sec-head" },
          el("span", { class: "lpng-sec-title" }, msym("schedule"), lpL("修改时间 tIME", "Timestamp (tIME)")),
          el("span", { class: "lpng-badge", text: timeInfo ? timeInfo.iso : lpL("无 tIME 块", "Not Set") })
        ),
        el(
          "div",
          { class: "lpng-row" },
          tY, "-", tMo, "-", tD, tH, ":", tMi, ":", tS,
          mkBtn(lpL("写入 tIME", "Set tIME"), "save", {
            class: "lpng-btn sm",
            onclick: () => {
              const next = doc.clone();
              LP.setTimeChunk(next, Number(tY.value), Number(tMo.value), Number(tD.value), Number(tH.value), Number(tMi.value), Number(tS.value));
              commitDoc(next, "更新 tIME 时间戳", "Updated tIME timestamp");
            },
          }),
          timeInfo
            ? mkBtn(lpL("删除", "Remove"), "delete", {
                class: "lpng-btn sm danger",
                onclick: () => {
                  const next = doc.clone();
                  next.removeChunk(timeInfo.chunkId);
                  commitDoc(next, "删除 tIME 块", "Removed tIME chunk");
                },
              })
            : null
        )
      )
    );

    const exif = LP.parseExifInfo(doc);
    if (exif) {
      const exSec = el(
        "div",
        { class: "lpng-sec" },
        el(
          "div",
          { class: "lpng-sec-head" },
          el("span", { class: "lpng-sec-title" }, msym("my_location"), lpL(`EXIF 元数据 (${exif.tags.length} 标签)`, `EXIF Metadata (${exif.tags.length} Tags)`)),
          el("span", { class: `lpng-badge ${exif.hasGps ? "err" : "warn"}`, text: exif.hasGps ? "GPS EXPOSED" : exif.byteOrder })
        )
      );
      if (exif.gps) {
        exSec.append(
          el(
            "div",
            { class: "lpng-alert err" },
            el("div", { class: "lpng-alert-title", text: lpL("检测到 GPS 地理位置信息", "GPS Coordinates Detected") }),
            el("div", {
              text: `Lat: ${exif.gps.latitude?.toFixed(6) ?? "?"} (${exif.gps.latitudeRef || ""}) · Lon: ${exif.gps.longitude?.toFixed(6) ?? "?"} (${exif.gps.longitudeRef || ""})${exif.gps.altitude != null ? ` · Alt: ${exif.gps.altitude}m` : ""}`,
            })
          )
        );
      }
      const kv = el("div", { class: "lpng-kv-list" });
      for (const tag of exif.tags.slice(0, 32)) {
        kv.append(el("span", { class: "lpng-kv-k", text: tag.name }), el("span", { class: "lpng-kv-v", text: tag.value }));
      }
      exSec.append(kv);
      host.append(exSec);
    }
  }

  // ---- TAB 7: LOSSLESS OPTIMIZER ----
  function renderOptimizePanel() {
    const host = panels.optimize;
    host.replaceChildren();
    const doc = state.doc;

    const bd = LP.analyzeSizeBreakdown(doc);
    const est = LP.estimateOptimizationPreview(doc);
    const total = Math.max(1, bd.totalBytes);

    const segDefs = [
      { key: "pixelDataBytes", color: "#d9534f", zh: "像素数据 (IDAT)", en: "Pixels (IDAT)" },
      { key: "paletteBytes", color: "#0891b2", zh: "调色板 (PLTE)", en: "Palette" },
      { key: "colorProfileBytes", color: "#d97706", zh: "色彩配置", en: "Color Profile" },
      { key: "metadataBytes", color: "#7c3aed", zh: "文本/EXIF 元数据", en: "Metadata" },
      { key: "animationBytes", color: "#db2777", zh: "APNG 动图", en: "Animation" },
      { key: "ancillaryOtherBytes", color: "#2563eb", zh: "其他辅助块", en: "Ancillary" },
      { key: "trailingBytes", color: "#dc2626", zh: "尾部数据", en: "Trailing" },
      { key: "chunkOverheadBytes", color: "#64748b", zh: "块头与 CRC 开销", en: "Chunk Overhead" },
      { key: "signatureBytes", color: "#059669", zh: "签名 (8B)", en: "Signature" },
    ];

    const stackBar = el("div", { class: "lpng-size-bar", "data-lp-size-bar": "1" });
    const legend = el("div", { class: "lpng-legend" });
    for (const s of segDefs) {
      const val = bd[s.key] || 0;
      if (val <= 0) continue;
      const pct = ((val * 100) / total).toFixed(1);
      stackBar.append(
        el("div", {
          class: "lpng-size-seg",
          style: `flex:${val} 1 0;background:${s.color}`,
          title: `${lpL(s.zh, s.en)}: ${fmtByteSize(val)} (${pct}%)`,
        })
      );
      legend.append(
        el(
          "span",
          { class: "lpng-legend-item" },
          el("span", { class: "lpng-legend-dot", style: `background:${s.color}` }),
          `${lpL(s.zh, s.en)}: ${fmtByteSize(val)} (${pct}%)`
        )
      );
    }

    host.append(
      el(
        "div",
        { class: "lpng-sec" },
        el(
          "div",
          { class: "lpng-sec-head" },
          el("span", { class: "lpng-sec-title" }, lpL("文件大小分布", "Size breakdown")),
          el("span", { class: "lpng-badge", text: fmtByteSize(bd.totalBytes) })
        ),
        stackBar,
        legend,
        el("div", {
          class: "lpng-pixel-muted",
          text: lpL(
            `预计可节省 ${fmtByteSize(est.estimatedMinSavedBytes)}${est.isApng ? " · APNG" : ""}${est.isInterlaced ? " · Adam7" : ""}`,
            `Estimated savings: ${fmtByteSize(est.estimatedMinSavedBytes)}${est.isApng ? " · APNG" : ""}${est.isInterlaced ? " · Adam7" : ""}`
          ),
        })
      )
    );

    // Options Form
    const mkOptChk = (key, zh, en) => {
      const inp = el("input", { type: "checkbox", checked: Boolean(state.optimizeOpts[key]) });
      inp.addEventListener("change", () => {
        state.optimizeOpts[key] = inp.checked;
      });
      return switchField(inp, lpL(zh, en));
    };

    const lvlRange = el("input", {
      type: "range",
      class: "lpng-range",
      "aria-label": lpL("压缩等级", "Compression level"),
      min: "1",
      max: "9",
      value: String(state.optimizeOpts.compressionLevel),
    });
    const lvlBadge = el("span", { class: "lpng-badge", text: String(state.optimizeOpts.compressionLevel) });
    lvlRange.addEventListener("input", () => {
      state.optimizeOpts.compressionLevel = Number(lvlRange.value);
      lvlBadge.textContent = String(state.optimizeOpts.compressionLevel);
    });

    host.append(
      el(
        "div",
        { class: "lpng-sec" },
        el("div", { class: "lpng-sec-title" }, lpL("压缩选项", "Compression options")),
        el(
          "div",
          { class: "lpng-grid-2" },
          mkOptChk("stripMetadata", "剥离元数据块 (tEXt/eXIf/tIME)", "Strip Metadata"),
          mkOptChk("stripTrailing", "剥离 IEND 尾部数据", "Strip Trailing Data"),
          mkOptChk("stripColorProfiles", "剥离色彩配置 (iCCP/gAMA/sRGB)", "Strip Color Profiles"),
          mkOptChk("mergeIdat", "合并多段 IDAT 块", "Merge IDAT Chunks"),
          mkOptChk("recompressIdat", "重压缩 IDAT 像素流", "Recompress IDAT"),
          mkOptChk("tryAllFilters", "尝试全部 5 种滤波 + Adaptive", "Try All 5 Filters + Adaptive")
        ),
        el(
          "div",
          { class: "lpng-row" },
          el("span", { class: "lpng-sample-label", text: lpL("压缩等级 (1–9)：", "Compression Level (1–9):") }),
          lvlRange,
          lvlBadge
        ),
        el(
          "div",
          { class: "lpng-row" },
          mkBtn(lpL("开始优化", "Optimize"), "compress", {
            class: "lpng-btn primary",
            "data-lp-action": "run-optimize",
            onclick: () => {
              try {
                state.optimizeResult = LP.optimizePng(doc, state.optimizeOpts);
                renderOptimizePanel();
                const r = state.optimizeResult;
                const pct = r.originalBytes > 0 ? ((r.savedBytes * 100) / r.originalBytes).toFixed(1) : "0.0";
                setStatus(
                  lpL(
                    `优化完成：${fmtByteSize(r.originalBytes)} → ${fmtByteSize(r.optimizedBytes)}（节省 ${fmtByteSize(r.savedBytes)} / ${pct}%，最优滤波 ${r.chosenFilter}）`,
                    `Optimized: ${fmtByteSize(r.originalBytes)} -> ${fmtByteSize(r.optimizedBytes)} (saved ${fmtByteSize(r.savedBytes)} / ${pct}%, filter: ${r.chosenFilter})`
                  ),
                  "ok"
                );
              } catch (err) {
                setStatus(lpL(`优化失败：${err.message}`, `Optimize failed: ${err.message}`), "error");
              }
            },
          })
        )
      )
    );

    const optRes = state.optimizeResult;
    if (optRes) {
      const pct = optRes.originalBytes > 0 ? ((optRes.savedBytes * 100) / optRes.originalBytes).toFixed(1) : "0.0";
      host.append(
        el(
          "div",
          { class: "lpng-sec", "data-lp-optimize-report": "1" },
          el("div", { class: "lpng-sec-title" }, msym("check_circle"), lpL("无损优化结果报告", "Lossless Optimization Report")),
          el(
            "div",
            { class: "lpng-kv-list" },
            el("span", { class: "lpng-kv-k", text: lpL("原体积 → 新体积", "Before -> After") }),
            el("span", { class: "lpng-kv-v", text: `${fmtByteSize(optRes.originalBytes)} → ${fmtByteSize(optRes.optimizedBytes)}` }),
            el("span", { class: "lpng-kv-k", text: lpL("节省体积", "Saved") }),
            el("span", { class: "lpng-kv-v", text: `${fmtByteSize(optRes.savedBytes)} (${pct}%)` }),
            el("span", { class: "lpng-kv-k", text: lpL("选定最优滤波", "Chosen Filter") }),
            el("span", { class: "lpng-kv-v", text: optRes.chosenFilter }),
            el("span", { class: "lpng-kv-k", text: lpL("移除数据块数", "Removed Chunks") }),
            el("span", { class: "lpng-kv-v", text: String(optRes.removedChunks) })
          ),
          el(
            "div",
            { class: "lpng-row" },
            mkBtn(lpL("应用到当前文档", "Apply to Document"), "check", {
              class: "lpng-btn primary",
              "data-lp-action": "apply-optimize",
              onclick: () => {
                commitDoc(
                  optRes.optimizedDoc.clone(),
                  `应用无损优化（节省 ${fmtByteSize(optRes.savedBytes)}）`,
                  `Applied lossless optimization (saved ${fmtByteSize(optRes.savedBytes)})`
                );
              },
            }),
            mkBtn(lpL("直接下载优化后 PNG", "Download Optimized PNG"), "download", {
              class: "lpng-btn sm",
              onclick: () =>
                downloadBytes(optRes.optimizedDoc.toBytes(), `${safeFileBase(state.name)}_optimized.png`, "image/png"),
            })
          )
        )
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Lightbox Modal (attachModalLifecycle + closeModalSurface)
  // ---------------------------------------------------------------------------

  function openCanvasLightbox() {
    if (!state.currentDisplayRgba) return;
    if (state.activeLightboxClose) state.activeLightboxClose();

    const trigger = document.activeElement;
    const overlay = el("div", {
      style:
        "position:fixed;inset:var(--desktop-chrome-h,0px) 0 0 0;z-index:1400;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.68);",
    });
    const bigCanvas = el("canvas", {
      style: "max-width:88vw;max-height:calc(78vh - var(--desktop-chrome-h,0px));image-rendering:pixelated;border-radius:6px;background:#111;",
    });
    paintRgbaToCanvas(bigCanvas, state.currentDisplayRgba, state.flipH);

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      state.activeLightboxClose = null;
      closeModalSurface(overlay);
    };

    const closeBtn = mkBtn(lpL("关闭", "Close"), "close", {
      class: "lpng-btn sm",
      onclick: close,
    });
    const dialog = el(
      "div",
      {
        role: "dialog",
        "aria-modal": "true",
        "aria-label": state.name,
        style:
          "display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:12px;background:var(--surface-1,#1e1c1b);border:1px solid var(--outline-var,#4e4b49);max-width:94vw;max-height:100%;",
      },
      el(
        "div",
        { class: "lpng-card-head" },
        el("strong", { text: `${state.name} (${state.currentDisplayRgba.width}×${state.currentDisplayRgba.height})` }),
        closeBtn
      ),
      el("div", { style: "overflow:auto;display:flex;align-items:center;justify-content:center;" }, bigCanvas)
    );
    overlay.append(dialog);
    document.body.append(overlay);
    attachModalLifecycle(overlay, {
      dialog,
      swipeZone: bigCanvas,
      onClose: close,
      initialFocus: closeBtn,
      restoreFocusTo: trigger,
    });
    state.activeLightboxClose = close;
  }

  // ---------------------------------------------------------------------------
  // Global Events: File Open, Drag-Drop, Paste, Wheel Zoom, Keyboard Shortcuts
  // ---------------------------------------------------------------------------

  openBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const f = fileInput.files && fileInput.files[0];
    if (f) loadFileObj(f).finally(() => { fileInput.value = ""; });
  });

  importChunkInput.addEventListener("change", async () => {
    const f = importChunkInput.files && importChunkInput.files[0];
    if (!f || !state.doc) return;
    try {
      const raw = new Uint8Array(await f.arrayBuffer());
      const next = state.doc.clone();
      const iendIdx = next.chunks.findIndex((c) => c.type === "IEND");
      const newId = next.importChunkBytes(raw, iendIdx >= 0 ? iendIdx : next.chunks.length);
      state.selectedChunkId = newId;
      commitDoc(next, `导入外部 Chunk (${f.name})`, `Imported chunk (${f.name})`);
    } catch (err) {
      setStatus(lpL(`导入 Chunk 失败：${err.message}`, `Import chunk failed: ${err.message}`), "error");
    } finally {
      importChunkInput.value = "";
    }
  });

  function setWorkspaceMode(mode) {
    state.workspaceMode = mode === "easy" ? "easy" : "expert";
    const isExp = state.workspaceMode === "expert";
    page.classList.toggle("is-expert", isExp);
    easyModeBtn.classList.toggle("active", !isExp);
    easyModeBtn.setAttribute("aria-pressed", String(!isExp));
    expertModeBtn.classList.toggle("active", isExp);
    expertModeBtn.setAttribute("aria-pressed", String(isExp));
    if (!isExp) state.safetyMode = LP.EDIT_SAFETY_MODE.guided;
  }
  easyModeBtn.addEventListener("click", () => setWorkspaceMode("easy"));
  expertModeBtn.addEventListener("click", () => setWorkspaceMode("expert"));

  undoBtn.addEventListener("click", undo);
  redoBtn.addEventListener("click", redo);
  resetBtn.addEventListener("click", resetToOriginal);
  exportBtn.addEventListener("click", () => {
    if (!state.doc) return;
    const bytes = state.doc.toBytes();
    downloadBytes(bytes, `${safeFileBase(state.name)}_edited.png`, "image/png");
    setStatus(lpL(`已导出 PNG (${fmtByteSize(bytes.length)})`, `Exported PNG (${fmtByteSize(bytes.length)})`), "ok");
  });

  sendStegBtn.addEventListener("click", async () => {
    if (!state.doc) return;
    const bytes = state.doc.toBytes();
    const fname = `${safeFileBase(state.name)}.png`;
    try {
      specialBridge.setPendingStegSolve(bytes, fname);
    } catch {
      /* ignore */
    }
    try {
      const stegMod = await import("./stegSolvePage.js");
      if (typeof stegMod.setPendingStegSolve === "function") {
        stegMod.setPendingStegSolve(bytes, fname);
      }
    } catch {
      /* ignore if running isolated */
    }
    if (op && typeof op.onNavigate === "function") {
      op.onNavigate("stegSolve");
    } else if (typeof window !== "undefined") {
      window.location.hash = "#/op/stegSolve";
    }
    setStatus(lpL("已发送到 StegSolve 工作台", "Sent current PNG to StegSolve"), "ok");
  });

  liveAlignToggleBtn.addEventListener("click", () => {
    if (state.liveAlignActive) exitLiveAlign();
    else startLiveAlign();
  });
  flipHBtn.addEventListener("click", () => {
    state.flipH = !state.flipH;
    syncFlipHButton();
    renderCanvasSurface();
  });
  expandCanvasBtn.addEventListener("click", openCanvasLightbox);

  viewport.addEventListener(
    "wheel",
    (e) => {
      if (!state.currentDisplayRgba) return;
      if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const base = state.zoomMode === "fit" ? Math.round(computeDisplayDims(state.currentDisplayRgba).scale * 100) : state.zoomPercent;
      const step = e.deltaY < 0 ? 1.2 : 1 / 1.2;
      state.zoomMode = "custom";
      state.zoomPercent = Math.max(10, Math.min(1000, Math.round(base * step)));
      syncZoomButtons();
      applyCanvasZoom();
    },
    { passive: false }
  );

  // Full-page file drag & drop
  page.addEventListener("dragover", (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
      e.preventDefault();
      page.classList.add("dragover");
    }
  });
  page.addEventListener("dragleave", () => page.classList.remove("dragover"));
  page.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      page.classList.remove("dragover");
      loadFileObj(e.dataTransfer.files[0]);
    }
  });

  function onPaste(e) {
    if (state.disposed || !page.isConnected) return;
    const t = e.target;
    if (t && t.closest && t.closest("input, textarea, [contenteditable='true']")) return;
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) {
          e.preventDefault();
          loadFileObj(f);
          return;
        }
      }
    }
  }

  function onKeyDown(e) {
    if (state.disposed || !page.isConnected || !state.doc) return;
    const t = e.target;
    if (t?.closest?.("button, summary, [role=menu]")) return;
    const inEditable = Boolean(t && t.closest && t.closest("input, select, textarea, [contenteditable='true']"));
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "z" && !inEditable) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (k === "y" && !inEditable) {
        e.preventDefault();
        redo();
        return;
      }
    }
    if (e.code === "Space" && !inEditable && !state.holdingOriginal && state.origDecode) {
      e.preventDefault();
      showOriginal();
    }
  }

  function onKeyUp(e) {
    if (e.code === "Space" && state.holdingOriginal) {
      releaseOriginal();
    }
  }

  window.addEventListener("paste", onPaste);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  // ---- Workspace Draft Persistence ----
  const draft = connectSpecialDraft("lovelyPng", page, {
    capture: () => ({
      binaryKey: state.binaryKey,
      name: state.name,
      sampleId: state.sampleId,
      bytes: state.doc && (!state.sampleId || state.undoStack.length) ? state.doc.toBytes() : null,
      activeTab: state.activeTab,
      workspaceMode: state.workspaceMode,
      safetyMode: state.safetyMode,
    }),
    restore: async (saved, current) => {
      if (!saved || !current() || pending || state.disposed) return;
      if (saved.bytes) {
        // Old builds saved their starter image on every visit, even without edits.
        if (saved.sampleId && presets.some(p => p.id === saved.sampleId)) {
          const original = LP.generateSamplePng(saved.sampleId).toBytes();
          const bytes = byteInput(saved.bytes);
          if (bytes?.length === original.length && original.every((v, i) => bytes[i] === v)) return;
        }
        loadRawBytes(saved.bytes, saved.name || "restored.png");
        if (saved.workspaceMode) setWorkspaceMode(saved.workspaceMode);
        if (saved.safetyMode) state.safetyMode = saved.safetyMode;
        if (saved.activeTab && panels[saved.activeTab]) switchTab(saved.activeTab);
      }
    },
    clear() {
      fileTicket++;
      stopApngPlayback();
      exitLiveAlign(true);
      state.doc = state.originalDoc = state.originalRawBytes = state.rawSourceBytes = null;
      state.name = "";
      state.sampleId = null;
      state.undoStack = [];
      state.redoStack = [];
      drop.hidden = false;
      topbar.hidden = workbench.element.hidden = true;
      setStatus("");
    },
  });

  // ---- Initial Load: Pending Bytes or Empty Workspace ----
  const pending = takePendingLovelyPng();
  if (pending) {
    setTimeout(() => {
      if (seq !== _pageSeq || !page.isConnected || state.disposed) {
        if (!_pending) _pending = pending;
        return;
      }
      loadRawBytes(pending.bytes, pending.name);
    }, 0);
  }

  const api = {
    element: page,
    dispose() {
      state.disposed = true;
      mosaicPanel?.dispose();
      menu.destroy();
      extras.remove();
      stopApngPlayback();
      exitLiveAlign(true);
      if (state.activeLightboxClose) state.activeLightboxClose();
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseOriginal);
      document.removeEventListener("visibilitychange", releaseHiddenOriginal);
      try {
        draft.dispose();
      } catch {
        /* ignore */
      }
      try {
        workbench.dispose();
      } catch {
        /* ignore */
      }
      try {
        page.remove();
      } catch {
        /* ignore */
      }
    },
    loadSample,
    loadBytes: loadRawBytes,
    getState: () => ({
      name: state.name,
      sampleId: state.sampleId,
      activeTab: state.activeTab,
      workspaceMode: state.workspaceMode,
      undoCount: state.undoStack.length,
      redoCount: state.redoStack.length,
      ihdr: state.doc ? state.doc.parseIhdr() : null,
    }),
  };

  _active = api;
  return api;
}
