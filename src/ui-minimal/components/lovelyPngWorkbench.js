/*
 * src/ui-minimal/components/lovelyPngWorkbench.js — Ultra-Minimal Native LovelyPNG Workbench.
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 *
 * STRICT ARCHITECTURAL CONTRACT:
 * - Pure native browser controls; imports EXCLUSIVELY ../lib/ctx.js and ./eduCard.js.
 * - Loads pure-JS LovelyPNG kernel exclusively via engine.views.special.loadLovelyPng().
 * - Strictly isolated native minimal shell: zero external fonts, zero rich-UI imports, safe DOM APIs only.
 */
import {
  engine,
  el,
  L,
  formatBytes,
  copyText,
  downloadBytes,
  openModal,
  navigate,
} from "../lib/ctx.js";
import { renderEduCard } from "./eduCard.js";

const HOST_CLEANUPS = new WeakMap();
const MAX_UNDO_HISTORY = 50;

function toHexByte(v) {
  return (v & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

function toHex32(v) {
  return "0x" + ((v >>> 0).toString(16).toUpperCase().padStart(8, "0"));
}

function rgbToHex(r, g, b) {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

function rgbaToHex(r, g, b, a) {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}${toHexByte(a)}`;
}

function hexToRgb(hex) {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function clampInt(val, min, max, fallback) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function drawRgbaToCanvas(cvs, rgbaBuf, zoomMode = "fit") {
  if (!cvs || !rgbaBuf || !rgbaBuf.data || !rgbaBuf.width || !rgbaBuf.height) return;
  const w = rgbaBuf.width >>> 0;
  const h = rgbaBuf.height >>> 0;
  if (cvs.width !== w) cvs.width = w;
  if (cvs.height !== h) cvs.height = h;
  const ctx2d = cvs.getContext("2d");
  if (!ctx2d) return;
  const clamped = rgbaBuf.data instanceof Uint8ClampedArray
    ? rgbaBuf.data
    : new Uint8ClampedArray(rgbaBuf.data);
  ctx2d.putImageData(new ImageData(new Uint8ClampedArray(clamped), w, h), 0, 0);
  if (zoomMode === "fit") {
    cvs.style.width = "";
    cvs.style.height = "auto";
    cvs.style.maxWidth = "100%";
    cvs.style.imageRendering = "auto";
  } else {
    const z = Math.max(10, Math.min(1000, Number(zoomMode) || 100));
    cvs.style.maxWidth = "none";
    cvs.style.width = `${Math.max(1, Math.round((w * z) / 100))}px`;
    cvs.style.height = `${Math.max(1, Math.round((h * z) / 100))}px`;
    cvs.style.imageRendering = z >= 200 ? "pixelated" : "auto";
  }
}

async function fileBlobToPngBytes(blob, LP) {
  const raw = new Uint8Array(await blob.arrayBuffer());
  if (raw.length >= 8 && LP.isValidPngSignature(raw)) return raw;
  // If user uploaded a damaged PNG (e.g. .png file or PNG-like chunk tags), keep raw bytes verbatim
  if (blob.type === "image/png" || /\.png$/i.test(blob.name || "")) return raw;
  // Otherwise convert non-PNG raster images (JPEG/WebP/BMP/GIF) to PNG via native canvas
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(L("无法解码所选图像文件", "Failed to decode selected image")));
      im.src = url;
    });
    const tmp = document.createElement("canvas");
    tmp.width = img.naturalWidth || 1;
    tmp.height = img.naturalHeight || 1;
    const c = tmp.getContext("2d");
    c.drawImage(img, 0, 0);
    const idata = c.getImageData(0, 0, tmp.width, tmp.height);
    const convertedDoc = LP.buildPngDocumentFromRgba({
      width: tmp.width,
      height: tmp.height,
      data: new Uint8ClampedArray(idata.data.buffer),
    });
    return convertedDoc.toBytes();
  } catch {
    return raw;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function makeTable(headers, rows) {
  const thead = el("thead", null, el("tr", null, ...headers.map((h) => el("th", null, h))));
  const tbody = el("tbody", null, ...rows.map((r) => el("tr", null, ...r.map((cell) => el("td", null, cell)))));
  return el("div", { class: "min-table-wrap" }, el("table", null, thead, tbody));
}

export async function renderLovelyPngWorkbench(host, op = null) {
  if (!host) return;
  const prevCleanup = HOST_CLEANUPS.get(host);
  if (typeof prevCleanup === "function") {
    try { prevCleanup(); } catch { /* ignore */ }
    HOST_CLEANUPS.delete(host);
  }

  host.replaceChildren(
    el("h1", null, L("LovelyPNG · PNG 积木工坊与取证修复工作台", "LovelyPNG · PNG Chunk Studio, Repair & Forensics")),
    el("p", null, L("正在载入纯 JS 图像内核...", "Loading pure-JS PNG kernel...")),
  );

  const LP = await engine.views.special.loadLovelyPng();
  if (!host.isConnected) return;

  // ==================== Workbench Reactive State ====================
  let fileName = "studio_demo.png";
  let originalBytes = null;
  let originalDoc = null;
  let originalDecoded = null;
  let doc = null;
  let decoded = null;
  let forensicDecoded = null;
  let decodeError = null;

  let undoStack = [];
  let redoStack = [];
  let isExpertMode = true; // toggled cleanly between simple / expert
  let activeTab = "chunks";
  let selectedChunkId = null;
  let hexPageOffset = 0;

  // Canvas & Preview state
  let zoomMode = "fit";
  let compareMode = "current"; // current | split | sideBySide | diff | holdOriginal
  let splitPct = 50;
  let holdingOriginal = false;
  let overlayMode = "normal"; // normal | channel | filterHeatmap | bitPlane | stegoSpotlight
  let channelView = LP.CHANNEL_VIEW.rgba;
  let bitPlaneChannel = LP.BIT_PLANE_CHANNEL.red;
  let bitPlaneBit = 0;
  let spotlightMode = LP.STEGO_OVERLAY_VISUAL_MODE.regionSpotlight;
  let previewOpts = LP.defaultPreviewOptions();
  let lastCanvasRgba = null;

  // Engine C Live Alignment state
  let alignEnabled = false;
  let alignStream = null;
  let alignWidth = 256;
  let alignHeight = 256;
  let alignDragMode = null; // null | "right" | "bottom" | "corner"
  let alignDragStart = null;
  let alignRafPending = false;

  // Tab 1 Chunk Studio state
  let safetyMode = LP.EDIT_SAFETY_MODE.guided;
  let chunkFeedbackMsg = "";

  // Tab 2 Repair Room state
  let preserveSideChannelCrc = true;
  let tryOtherColorTypes = false;
  let salvageMode = LP.SALVAGE_MODE.padTransparent;
  let repairDiagnosis = null;
  let repairActions = [];
  let repairCandidates = [];
  let repairEmbeddedPngs = [];
  let repairSalvageReport = null;
  let repairStatusMsg = "";

  // Tab 3 Forensics Deep Search & Custom LSB state
  let deepSearchResult = null;
  let deepSearchCategory = "all";
  let activeStegoFinding = null;
  let lsbConfig = {
    channelMasks: [1, 1, 1, 0],
    channelOrder: "RGB",
    scanOrder: LP.ZSTEG_SCAN_ORDER.xy,
    msbFirst: true,
    invert: false,
    byteOffset: 0,
    bitOffset: 0,
    maxBytes: 4096,
  };
  let lastCustomLsbResult = null;

  // Tab 4 APNG Studio state
  let apngFramesCache = null;
  let apngFramesError = null;
  let apngCurrentIdx = 0;
  let apngPlaying = false;
  let apngTimer = null;
  let apngLastPlotRgba = null;

  // Tab 5 Color Lab state
  let palSwapA = 0;
  let palSwapB = 1;
  let palSwapRemap = true;

  // Tab 6 Metadata & Privacy state
  let privKeepAi = false;
  let privStripTrailing = true;
  let privStripPhys = false;
  let privStripIccp = false;
  let privFeedbackMsg = "";

  // Tab 7 Optimize state
  let optOptions = LP.defaultOptimizeOptions();
  let lastOptResult = null;

  // ==================== Lifecycle & Cleanup ====================
  const cleanups = [];
  const stopApngPlayback = () => {
    apngPlaying = false;
    if (apngTimer) {
      clearTimeout(apngTimer);
      apngTimer = null;
    }
  };
  const runCleanup = () => {
    stopApngPlayback();
    while (cleanups.length) {
      const fn = cleanups.pop();
      try { fn(); } catch { /* ignore */ }
    }
  };
  HOST_CLEANUPS.set(host, runCleanup);

  const root = el("div", {
    class: "min-lovelypng-root",
    "data-lp-root": "1",
    "data-lp-mode": isExpertMode ? "expert" : "simple",
    style: { minWidth: "0", maxWidth: "100%" },
  });

  const guardAlive = () => {
    if (!root.isConnected) {
      runCleanup();
      return false;
    }
    return true;
  };

  // ==================== Core Document Operations ====================
  const resetTransientResults = () => {
    stopApngPlayback();
    repairDiagnosis = null;
    repairActions = [];
    repairCandidates = [];
    repairEmbeddedPngs = [];
    repairSalvageReport = null;
    repairStatusMsg = "";
    deepSearchResult = null;
    activeStegoFinding = null;
    lastCustomLsbResult = null;
    apngFramesCache = null;
    apngFramesError = null;
    apngCurrentIdx = 0;
    apngLastPlotRgba = null;
    lastOptResult = null;
    privFeedbackMsg = "";
    alignStream = null;
    if (overlayMode === "stegoSpotlight") overlayMode = "normal";
  };

  const refreshDecode = () => {
    apngFramesCache = null;
    apngFramesError = null;
    forensicDecoded = null;
    if (!doc) {
      decoded = null;
      decodeError = null;
      return;
    }
    if (!doc.chunkById(selectedChunkId)) {
      selectedChunkId = doc.chunks[0]?.id ?? null;
      hexPageOffset = 0;
    }
    const opts = {
      ...previewOpts,
      channel: overlayMode === "channel" ? channelView : LP.CHANNEL_VIEW.rgba,
    };
    try {
      decoded = LP.decodeDocument(doc, opts);
      decodeError = null;
    } catch (err) {
      decoded = null;
      decodeError = String(err?.message || err);
    }
    if (alignEnabled) {
      try {
        alignStream = LP.decompressIdatForRepair(doc);
      } catch {
        alignStream = null;
      }
    }
  };

  const getForensicDecoded = () => {
    if (forensicDecoded) return forensicDecoded;
    if (!doc) return null;
    try {
      forensicDecoded = LP.decodeDocument(doc, LP.defaultPreviewOptions({
        applyGamma: false,
        applyBkgd: false,
        applyTrns: true,
        channel: LP.CHANNEL_VIEW.rgba,
        highlightPaletteIndex: null,
        highlightTransparent: false,
      }));
    } catch {
      forensicDecoded = decoded || null;
    }
    return forensicDecoded;
  };

  const commitMutation = (nextDoc, label = "", opts = {}) => {
    if (!nextDoc) return;
    if (doc) {
      undoStack.push({ doc: doc.clone(), selectedChunkId, label });
      if (undoStack.length > MAX_UNDO_HISTORY) undoStack.shift();
    }
    redoStack = [];
    doc = nextDoc;
    if (opts.selectChunkId != null) {
      selectedChunkId = opts.selectChunkId;
      hexPageOffset = 0;
    }
    if (opts.clearOpt !== false) lastOptResult = null;
    if (opts.clearDeep) {
      deepSearchResult = null;
      activeStegoFinding = null;
    }
    if (opts.statusText) chunkFeedbackMsg = opts.statusText;
    refreshDecode();
    renderAll();
  };

  const doUndo = () => {
    if (!undoStack.length || !doc) return;
    const prev = undoStack.pop();
    redoStack.push({ doc: doc.clone(), selectedChunkId, label: prev.label });
    doc = prev.doc;
    selectedChunkId = prev.selectedChunkId ?? doc.chunks[0]?.id ?? null;
    lastOptResult = null;
    refreshDecode();
    renderAll();
  };

  const doRedo = () => {
    if (!redoStack.length || !doc) return;
    const next = redoStack.pop();
    undoStack.push({ doc: doc.clone(), selectedChunkId, label: next.label });
    doc = next.doc;
    selectedChunkId = next.selectedChunkId ?? doc.chunks[0]?.id ?? null;
    lastOptResult = null;
    refreshDecode();
    renderAll();
  };

  const loadDocument = (newDoc, rawBytes, name) => {
    fileName = name || "image.png";
    originalBytes = rawBytes ? new Uint8Array(rawBytes) : newDoc.toBytes();
    originalDoc = newDoc.clone();
    doc = newDoc.clone();
    undoStack = [];
    redoStack = [];
    selectedChunkId = doc.chunks[0]?.id ?? null;
    hexPageOffset = 0;
    previewOpts = LP.defaultPreviewOptions();
    overlayMode = "normal";
    compareMode = "current";
    holdingOriginal = false;
    alignEnabled = false;
    chunkFeedbackMsg = "";
    resetTransientResults();
    syncCompareControls();
    syncAlignControls();
    try {
      originalDecoded = LP.decodeDocument(originalDoc);
    } catch {
      originalDecoded = null;
    }
    const ihdr = doc.parseIhdr();
    if (ihdr) {
      alignWidth = Math.max(1, ihdr.width);
      alignHeight = Math.max(1, ihdr.height);
    }
    refreshDecode();
    renderAll();
  };

  const loadRawBytes = (bytes, name) => {
    const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    try {
      const parsed = LP.parsePngDocument(raw);
      loadDocument(parsed, raw, name);
    } catch (err) {
      // File shorter than 8 bytes or unparseable header: keep empty doc + raw bytes for Engine E
      const empty = LP.PngDocument.newEmpty();
      empty.signatureValid = false;
      loadDocument(empty, raw, name);
      decodeError = String(err?.message || err);
      renderAll();
    }
  };

  const loadSample = (sampleId) => {
    const sampleDoc = LP.generateSamplePng(sampleId);
    loadDocument(sampleDoc, sampleDoc.toBytes(), `${sampleId}.png`);
  };

  // ==================== Static Shell Containers ====================
  const fileInp = el("input", {
    type: "file",
    accept: ".png,image/png,image/*",
    "data-lp": "file-input",
    style: { maxWidth: "16rem" },
  });
  fileInp.addEventListener("change", async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    try {
      const bytes = await fileBlobToPngBytes(f, LP);
      loadRawBytes(bytes, f.name);
    } catch (err) {
      statusOut.textContent = L("载入失败：", "Load failed: ") + (err?.message || err);
    } finally {
      fileInp.value = "";
    }
  });

  const samplePresets = LP.listSamplePresets();
  const sampleSel = el("select", { "data-lp": "sample-select", "aria-label": L("内置演练样本", "Built-in Samples") },
    ...samplePresets.map((p) =>
      el("option", { value: p.id }, `${L(p.titleZh, p.titleEn)} [${L(p.badgeZh, p.badgeEn)}]`),
    ),
  );
  sampleSel.addEventListener("change", () => {
    if (sampleSel.value) loadSample(sampleSel.value);
  });

  const modeBtn = el("button", {
    type: "button",
    "data-lp": "mode-toggle",
    onclick: () => {
      isExpertMode = !isExpertMode;
      root.setAttribute("data-lp-mode", isExpertMode ? "expert" : "simple");
      syncHeaderBar();
      renderActiveTab();
    },
  });

  const undoBtn = el("button", { type: "button", "data-lp": "undo", onclick: doUndo });
  const redoBtn = el("button", { type: "button", "data-lp": "redo", onclick: doRedo });
  const restoreBtn = el("button", {
    type: "button",
    "data-lp": "restore",
    onclick: () => {
      if (!originalDoc) return;
      loadDocument(originalDoc.clone(), originalBytes, fileName);
    },
  }, L("恢复原图", "Restore Original"));

  const exportBtn = el("button", {
    type: "button",
    "data-lp": "export-png",
    onclick: () => {
      if (!doc) return;
      const outName = fileName.replace(/\.png$/i, "") + "-edited.png";
      downloadBytes(doc.toBytes(), outName, "image/png");
      statusOut.textContent = L(`已导出 ${outName} (${formatBytes(doc.totalByteSize())})`, `Exported ${outName} (${formatBytes(doc.totalByteSize())})`);
    },
  }, L("导出 PNG", "Export PNG"));

  const sendStegBtn = el("button", {
    type: "button",
    "data-lp": "send-stegsolve",
    onclick: () => {
      if (!doc) return;
      engine.views.special.setPendingStegSolve?.(doc.toBytes(), fileName);
      navigate("#/op/stegSolve");
    },
  }, L("发送至 StegSolve", "Send to StegSolve"));

  const statusOut = el("output", { "data-lp": "status" });
  const modeHintBar = el("div", { "data-lp": "mode-hint" });

  const topCard = el("section", { class: "min-card" },
    el("div", { class: "min-row" },
      el("label", null, L("载入图片 (支持拖放/粘贴)：", "Load Image (drop/paste): "), fileInp),
      el("label", null, L("演练样本：", "Sample: "), sampleSel),
      el("button", {
        type: "button",
        "data-lp": "sample-load",
        onclick: () => loadSample(sampleSel.value || "studio_demo"),
      }, L("加载样本", "Load Sample")),
    ),
    el("div", { class: "min-row" },
      modeBtn,
      undoBtn,
      redoBtn,
      restoreBtn,
      exportBtn,
      sendStegBtn,
    ),
    el("p", { style: { margin: "0.25rem 0 0" } }, statusOut),
    modeHintBar,
  );

  const syncHeaderBar = () => {
    modeBtn.textContent = isExpertMode
      ? L("当前：专家模式（切至简易）", "Mode: Expert (Switch to Simple)")
      : L("当前：简易模式（切至专家）", "Mode: Simple (Switch to Expert)");
    undoBtn.textContent = L(`撤销 (${undoStack.length})`, `Undo (${undoStack.length})`);
    undoBtn.disabled = undoStack.length === 0;
    redoBtn.textContent = L(`重做 (${redoStack.length})`, `Redo (${redoStack.length})`);
    redoBtn.disabled = redoStack.length === 0;
    restoreBtn.disabled = !originalDoc;
    exportBtn.disabled = !doc;
    sendStegBtn.disabled = !doc;

    if (!doc) {
      statusOut.textContent = L("尚未载入 PNG 文件。", "No PNG loaded.");
      modeHintBar.replaceChildren();
      return;
    }
    const ihdr = doc.parseIhdr();
    const ctInfo = ihdr ? LP.getColorTypeInfo(ihdr.colorType) : null;
    const issues = LP.validateDocument(doc);
    const errCnt = issues.filter((i) => i.severity === LP.VALIDATION_SEVERITY.error).length;
    const warnCnt = issues.filter((i) => i.severity === LP.VALIDATION_SEVERITY.warning).length;
    const dimText = ihdr ? `${ihdr.width}×${ihdr.height} · ${ihdr.bitDepth}bit ${ctInfo ? L(ctInfo.labelZh, ctInfo.labelEn) : `CT=${ihdr.colorType}`}` : L("IHDR 缺失/损坏", "Missing/Invalid IHDR");
    const trailText = doc.trailingData?.length ? L(` · 尾随 +${formatBytes(doc.trailingData.length)}`, ` · Trailing +${formatBytes(doc.trailingData.length)}`) : "";
    statusOut.textContent = `${fileName} · ${dimText} · ${formatBytes(doc.totalByteSize())} · ${doc.chunks.length} Chunks · ${L(`错误 ${errCnt} / 警告 ${warnCnt}`, `Errors ${errCnt} / Warnings ${warnCnt}`)}${trailText}`;

    if (!isExpertMode) {
      modeHintBar.replaceChildren(
        el("small", null, L(
          "简易模式：显示通俗中文说明并折叠底层十六进制补丁与单引擎参数（随时可切换专家模式展开全部技术列）。",
          "Simple Mode: shows plain-language explanations and collapses low-level hex/engine controls (switch to Expert anytime).",
        )),
      );
    } else {
      modeHintBar.replaceChildren();
    }
  };

  // ==================== Section 2: Native Interactive Canvas Area ====================
  const zoomSel = el("select", { "data-lp": "zoom", "aria-label": L("缩放", "Zoom") },
    el("option", { value: "fit", selected: true }, L("适应宽度", "Fit")),
    el("option", { value: "50" }, "50%"),
    el("option", { value: "100" }, "100%"),
    el("option", { value: "200" }, "200%"),
    el("option", { value: "400" }, "400%"),
    el("option", { value: "800" }, "800%"),
  );
  zoomSel.addEventListener("change", () => { zoomMode = zoomSel.value; renderCanvasStage(); });

  const compareSel = el("select", { "data-lp": "compare-mode", "aria-label": L("对比模式", "Compare Mode") },
    el("option", { value: "current", selected: true }, L("当前图像", "Current")),
    el("option", { value: "split" }, L("分屏卷帘对比", "Split Wipe")),
    el("option", { value: "sideBySide" }, L("并排对比", "Side by Side")),
    el("option", { value: "diff" }, L("像素差异热力图", "Diff Heatmap")),
    el("option", { value: "holdOriginal" }, L("按住看原图", "Hold for Original")),
  );
  const splitRange = el("input", { type: "range", min: "0", max: "100", value: "50", "data-lp": "split-range" });
  const splitLbl = el("label", { hidden: true }, L("分屏位置：", "Split: "), splitRange, " ", el("output", { "data-lp": "split-val" }, "50%"));
  const holdOrigBtn = el("button", { type: "button", "data-lp": "hold-orig", hidden: true }, L("按住查看原图", "Hold to Peek Original"));

  const syncCompareControls = () => {
    compareSel.value = compareMode;
    splitLbl.hidden = compareMode !== "split";
    holdOrigBtn.hidden = compareMode !== "holdOriginal";
  };

  compareSel.addEventListener("change", () => {
    compareMode = compareSel.value;
    holdingOriginal = false;
    syncCompareControls();
    renderCanvasStage();
  });
  splitRange.addEventListener("input", () => {
    splitPct = Number(splitRange.value) || 50;
    const out = splitLbl.querySelector("output");
    if (out) out.textContent = `${splitPct}%`;
    renderCanvasStage();
  });
  holdOrigBtn.addEventListener("pointerdown", () => { holdingOriginal = true; renderCanvasStage(); });
  holdOrigBtn.addEventListener("pointerup", () => { holdingOriginal = false; renderCanvasStage(); });
  holdOrigBtn.addEventListener("pointerleave", () => { if (holdingOriginal) { holdingOriginal = false; renderCanvasStage(); } });

  const overlaySel = el("select", { "data-lp": "overlay-mode", "aria-label": L("画布叠加", "Canvas Overlay") },
    el("option", { value: "normal", selected: true }, L("正常视图", "Normal")),
    el("option", { value: "channel" }, L("RGBA 通道隔离", "RGBA Channel")),
    el("option", { value: "filterHeatmap" }, L("扫描行滤波热力图", "Filter Heatmap")),
    el("option", { value: "bitPlane" }, L("位平面切片 (Bit 0–7)", "Bit-Plane (0–7)")),
    el("option", { value: "stegoSpotlight" }, L("隐写聚光灯 (3 模式)", "Stego Spotlight")),
  );

  const channelSel = el("select", { "data-lp": "channel-sel", hidden: true },
    el("option", { value: LP.CHANNEL_VIEW.rgba }, "RGBA"),
    el("option", { value: LP.CHANNEL_VIEW.red }, L("红 (R)", "Red (R)")),
    el("option", { value: LP.CHANNEL_VIEW.green }, L("绿 (G)", "Green (G)")),
    el("option", { value: LP.CHANNEL_VIEW.blue }, L("蓝 (B)", "Blue (B)")),
    el("option", { value: LP.CHANNEL_VIEW.alpha }, L("透明 (A)", "Alpha (A)")),
    el("option", { value: LP.CHANNEL_VIEW.matte }, L("白底合成 (Matte)", "Matte")),
  );

  const bpChannelSel = el("select", { "data-lp": "bp-channel", hidden: true },
    ...Object.values(LP.BIT_PLANE_CHANNEL_INFO).map((info) =>
      el("option", { value: info.id }, L(info.labelZh, info.labelEn)),
    ),
  );
  const bpBitSel = el("select", { "data-lp": "bp-bit", hidden: true },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((b) => el("option", { value: String(b) }, `Bit ${b}${b === 0 ? " (LSB)" : b === 7 ? " (MSB)" : ""}`)),
  );

  const spotlightSel = el("select", { "data-lp": "spotlight-mode", hidden: true },
    ...Object.values(LP.STEGO_OVERLAY_VISUAL_MODE_INFO).map((info) =>
      el("option", { value: info.id }, L(info.labelZh, info.labelEn)),
    ),
  );

  const syncOverlayControls = () => {
    overlaySel.value = overlayMode;
    channelSel.hidden = overlayMode !== "channel";
    channelSel.value = channelView;
    bpChannelSel.hidden = overlayMode !== "bitPlane";
    bpChannelSel.value = bitPlaneChannel;
    bpBitSel.hidden = overlayMode !== "bitPlane";
    bpBitSel.value = String(bitPlaneBit);
    spotlightSel.hidden = overlayMode !== "stegoSpotlight";
    spotlightSel.value = spotlightMode;
  };

  overlaySel.addEventListener("change", () => {
    overlayMode = overlaySel.value;
    syncOverlayControls();
    refreshDecode();
    renderCanvasStage();
  });
  channelSel.addEventListener("change", () => {
    channelView = channelSel.value;
    refreshDecode();
    renderCanvasStage();
  });
  bpChannelSel.addEventListener("change", () => {
    bitPlaneChannel = bpChannelSel.value;
    renderCanvasStage();
  });
  bpBitSel.addEventListener("change", () => {
    bitPlaneBit = clampInt(bpBitSel.value, 0, 7, 0);
    renderCanvasStage();
  });
  spotlightSel.addEventListener("change", () => {
    spotlightMode = spotlightSel.value;
    renderCanvasStage();
  });

  // Engine C Live Dimension Alignment Controls
  const alignChk = el("input", { type: "checkbox", "data-lp": "align-enable" });
  const alignWRange = el("input", { type: "range", min: "1", max: "2048", value: "256", "data-lp": "align-w-range" });
  const alignWNum = el("input", { type: "number", min: "1", max: "16384", value: "256", "data-lp": "align-w-num", style: { width: "5.2rem" } });
  const alignHRange = el("input", { type: "range", min: "1", max: "2048", value: "256", "data-lp": "align-h-range" });
  const alignHNum = el("input", { type: "number", min: "1", max: "16384", value: "256", "data-lp": "align-h-num", style: { width: "5.2rem" } });
  const alignInfoOut = el("output", { "data-lp": "align-info" });
  const alignApplyBtn = el("button", {
    type: "button",
    "data-lp": "align-apply",
    onclick: () => {
      if (!doc) return;
      const ihdr = doc.parseIhdr();
      const colorType = alignStream ? alignStream.colorType : (ihdr ? ihdr.colorType : LP.COLOR_TYPE.RGBA);
      const bitDepth = alignStream ? alignStream.bitDepth : (ihdr ? ihdr.bitDepth : 8);
      try {
        const next = LP.applyDimensionCandidate(doc, {
          width: alignWidth,
          height: alignHeight,
          colorType,
          bitDepth,
          source: LP.CANDIDATE_SOURCE.ManualOverride,
        });
        alignEnabled = false;
        alignChk.checked = false;
        commitMutation(next, L(`应用尺寸 ${alignWidth}×${alignHeight}`, `Apply ${alignWidth}×${alignHeight}`));
      } catch (err) {
        alignInfoOut.textContent = L("应用尺寸失败：", "Apply failed: ") + (err?.message || err);
      }
    },
  }, L("应用尺寸", "Apply Dimensions"));

  const alignPanel = el("fieldset", { hidden: true, "data-lp": "align-panel" },
    el("legend", null, L("Engine C · 实时宽高对齐（可拖动滑块或直接拖拽画布右/下边缘）", "Engine C · Live Width/Height Alignment (sliders or drag canvas edges)")),
    el("div", { class: "min-row" },
      el("label", null, L("宽度 W：", "Width: "), alignWRange, " ", alignWNum),
      el("label", null, L("高度 H：", "Height: "), alignHRange, " ", alignHNum),
      alignApplyBtn,
    ),
    el("p", { style: { margin: "0.2rem 0 0" } }, alignInfoOut),
  );

  const setAlignEnabled = (on, initW = null, initH = null) => {
    alignEnabled = Boolean(on);
    alignChk.checked = alignEnabled;
    if (alignEnabled && doc) {
      const ihdr = doc.parseIhdr();
      alignWidth = clampInt(initW ?? ihdr?.width ?? alignWidth, 1, 16384, 256);
      alignHeight = clampInt(initH ?? ihdr?.height ?? alignHeight, 1, 16384, 256);
      try {
        alignStream = LP.decompressIdatForRepair(doc);
      } catch (err) {
        alignStream = null;
        alignInfoOut.textContent = L("无法解压 IDAT 进行实时对齐：", "Cannot inflate IDAT for alignment: ") + (err?.message || err);
      }
    }
    syncAlignControls();
    renderCanvasStage();
  };

  const syncAlignControls = () => {
    alignChk.checked = alignEnabled;
    alignPanel.hidden = !alignEnabled;
    const maxW = Math.max(1024, alignWidth * 2);
    const maxH = Math.max(1024, alignHeight * 2);
    alignWRange.max = String(Math.min(16384, maxW));
    alignHRange.max = String(Math.min(16384, maxH));
    alignWRange.value = String(alignWidth);
    alignWNum.value = String(alignWidth);
    alignHRange.value = String(alignHeight);
    alignHNum.value = String(alignHeight);
    if (alignStream) {
      const stride = LP.scanlineStrideBytes(alignStream.colorType, alignStream.bitDepth, alignWidth);
      const needed = stride * alignHeight;
      const actual = alignStream.rawBytes.length;
      alignInfoOut.textContent = L(
        `实时对齐 ${alignWidth}×${alignHeight} · 行跨度 ${stride} B · 需 ${formatBytes(needed)} / 实际流 ${formatBytes(actual)}${needed === actual ? " ✓ 精确匹配" : ""}`,
        `Live Align ${alignWidth}×${alignHeight} · stride ${stride} B · need ${formatBytes(needed)} / stream ${formatBytes(actual)}${needed === actual ? " ✓ Exact" : ""}`,
      );
    }
  };

  const scheduleAlignRender = () => {
    syncAlignControls();
    if (alignRafPending) return;
    alignRafPending = true;
    requestAnimationFrame(() => {
      alignRafPending = false;
      if (guardAlive()) renderCanvasStage();
    });
  };

  alignChk.addEventListener("change", () => setAlignEnabled(alignChk.checked));
  alignWRange.addEventListener("input", () => { alignWidth = clampInt(alignWRange.value, 1, 16384, alignWidth); scheduleAlignRender(); });
  alignWNum.addEventListener("change", () => { alignWidth = clampInt(alignWNum.value, 1, 16384, alignWidth); scheduleAlignRender(); });
  alignHRange.addEventListener("input", () => { alignHeight = clampInt(alignHRange.value, 1, 16384, alignHeight); scheduleAlignRender(); });
  alignHNum.addEventListener("change", () => { alignHeight = clampInt(alignHNum.value, 1, 16384, alignHeight); scheduleAlignRender(); });

  // Canvases & Inspectors
  const mainCanvas = el("canvas", {
    "data-lp": "main-canvas",
    style: { display: "block", border: "1px solid", maxWidth: "100%" },
  });
  const origCanvas = el("canvas", {
    "data-lp": "orig-canvas",
    style: { display: "block", border: "1px solid", maxWidth: "100%" },
  });
  const origCanvasCol = el("div", { hidden: true, style: { minWidth: "0" } },
    el("div", null, el("strong", null, L("原图 (Original)", "Original"))),
    el("div", { style: { overflow: "auto", maxWidth: "100%" } }, origCanvas),
  );
  const mainCanvasHeading = el("div", null, el("strong", null, L("当前视图", "Current View")));
  const mainCanvasStage = el("div", { style: { overflow: "auto", maxWidth: "100%" } }, mainCanvas);
  const canvasGrid = el("div", { class: "min-io-grid" },
    origCanvasCol,
    el("div", { style: { minWidth: "0" } }, mainCanvasHeading, mainCanvasStage),
  );
  const canvasErrorBanner = el("div", { "data-lp": "canvas-error" });
  const overlayLegendBox = el("div", { "data-lp": "overlay-legend" });
  const orderNotesBox = el("div", { "data-lp": "order-notes" });
  const pixelInspectorOut = el("output", { "data-lp": "pixel-inspector" },
    L("悬停画布像素可实时查看坐标、RGBA、Hex、调色板索引与扫描行滤波类型。", "Hover over canvas pixels to inspect (x, y), RGBA, Hex, palette index & scanline filter."),
  );
  const chunkBarHost = el("div", {
    "data-lp": "chunk-bar",
    style: { display: "flex", flexWrap: "wrap", gap: "0.2rem", alignItems: "stretch", margin: "0.35rem 0" },
  });

  // Canvas pointer events: Pixel Inspector + Hold-to-Peek + Engine C edge drag
  const detectCanvasEdge = (e) => {
    if (!alignEnabled) return null;
    const rect = mainCanvas.getBoundingClientRect();
    const nearR = Math.abs(e.clientX - rect.right) <= 14;
    const nearB = Math.abs(e.clientY - rect.bottom) <= 14;
    if (nearR && nearB) return "corner";
    if (nearR) return "right";
    if (nearB) return "bottom";
    return null;
  };

  mainCanvas.addEventListener("pointerdown", (e) => {
    if (alignEnabled) {
      const edge = detectCanvasEdge(e) || "corner";
      alignDragMode = edge;
      alignDragStart = { x: e.clientX, y: e.clientY, w: alignWidth, h: alignHeight };
      mainCanvas.setPointerCapture?.(e.pointerId);
      e.preventDefault();
      return;
    }
    if (compareMode === "holdOriginal") {
      holdingOriginal = true;
      renderCanvasStage();
    }
  });

  mainCanvas.addEventListener("pointermove", (e) => {
    if (alignEnabled && !alignDragMode) {
      const edge = detectCanvasEdge(e);
      mainCanvas.style.cursor = edge === "corner" ? "nwse-resize" : edge === "right" ? "ew-resize" : edge === "bottom" ? "ns-resize" : "grab";
    } else if (!alignEnabled) {
      mainCanvas.style.cursor = compareMode === "holdOriginal" ? "pointer" : "crosshair";
    }
    if (alignDragMode && alignDragStart) {
      const dx = Math.round(e.clientX - alignDragStart.x);
      const dy = Math.round(e.clientY - alignDragStart.y);
      if (alignDragMode === "right" || alignDragMode === "corner") {
        alignWidth = clampInt(alignDragStart.w + dx, 1, 16384, alignWidth);
      }
      if (alignDragMode === "bottom" || alignDragMode === "corner") {
        alignHeight = clampInt(alignDragStart.h + dy, 1, 16384, alignHeight);
      }
      scheduleAlignRender();
      return;
    }
    if (!lastCanvasRgba) return;
    const rect = mainCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.floor(((e.clientX - rect.left) * lastCanvasRgba.width) / rect.width);
    const y = Math.floor(((e.clientY - rect.top) * lastCanvasRgba.height) / rect.height);
    if (x < 0 || y < 0 || x >= lastCanvasRgba.width || y >= lastCanvasRgba.height) return;

    if (!alignEnabled && decoded && decoded.image.width === lastCanvasRgba.width && decoded.image.height === lastCanvasRgba.height) {
      const info = LP.inspectPixel(decoded, x, y);
      if (info) {
        const [r, g, b, a] = info.rgba;
        const palStr = info.paletteIndex !== null ? ` · PLTE[${info.paletteIndex}]` : "";
        const fltStr = info.scanlineFilter !== null ? ` · Filter ${info.scanlineFilter}:${LP.filterName(info.scanlineFilter)}` : "";
        pixelInspectorOut.textContent = `(${info.x}, ${info.y}) · RGBA(${r}, ${g}, ${b}, ${a}) · ${rgbaToHex(r, g, b, a)}${palStr}${fltStr}`;
        return;
      }
    }
    const px = LP.getPixel(lastCanvasRgba, x, y);
    if (px) {
      pixelInspectorOut.textContent = `(${x}, ${y}) · RGBA(${px[0]}, ${px[1]}, ${px[2]}, ${px[3]}) · ${rgbaToHex(px[0], px[1], px[2], px[3])}`;
    }
  });

  const onWindowPointerUp = () => {
    if (!guardAlive()) return;
    if (alignDragMode) {
      alignDragMode = null;
      alignDragStart = null;
    }
    if (holdingOriginal) {
      holdingOriginal = false;
      renderCanvasStage();
    }
  };
  window.addEventListener("pointerup", onWindowPointerUp);
  cleanups.push(() => window.removeEventListener("pointerup", onWindowPointerUp));

  const renderChunkLocatorBar = () => {
    chunkBarHost.replaceChildren();
    if (!doc || !doc.chunks.length) return;
    const offsets = doc.currentChunkOffsets();
    const total = Math.max(1, doc.totalByteSize());
    doc.chunks.forEach((chunk, idx) => {
      const diskLen = 12 + chunk.data.length;
      const weight = Math.max(1, Math.min(20, Math.round((diskLen / total) * 40)));
      const disp = LP.formatChunkTypeDisplay(chunk.typeBytes);
      const isSelected = chunk.id === selectedChunkId;
      const flags = [
        chunk.muted ? L("静音", "Muted") : "",
        !chunk.crcValid ? "CRC✗" : "",
      ].filter(Boolean).join(" ");
      chunkBarHost.append(
        el("button", {
          type: "button",
          "data-lp-locator-id": String(chunk.id),
          "aria-pressed": String(isSelected),
          style: {
            flexGrow: String(weight),
            fontWeight: isSelected ? "bold" : "normal",
            textDecoration: chunk.muted ? "line-through" : isSelected ? "underline" : "none",
          },
          title: `#${idx} ${disp} @ 0x${(offsets[idx] || 0).toString(16).toUpperCase()} (${formatBytes(chunk.data.length)})${flags ? " · " + flags : ""}`,
          onclick: () => {
            selectedChunkId = chunk.id;
            hexPageOffset = 0;
            renderChunkLocatorBar();
            if (activeTab === "chunks") renderChunksTab();
          },
        }, `${disp}${flags ? ` [${flags}]` : ""}`),
      );
    });
    if (doc.trailingData?.length > 0) {
      chunkBarHost.append(
        el("span", { class: "min-badge", title: L("IEND 之后的尾部附加数据", "Trailing data after IEND") },
          `+EOF ${formatBytes(doc.trailingData.length)}`),
      );
    }
  };

  const renderCanvasStage = () => {
    syncOverlayControls();
    overlayLegendBox.replaceChildren();
    orderNotesBox.replaceChildren();
    canvasErrorBanner.replaceChildren();

    // 1. Engine C Live Alignment Preview overrides normal image rendering
    if (alignEnabled) {
      origCanvasCol.hidden = true;
      mainCanvasHeading.replaceChildren(el("strong", null, L(`Engine C 实时对齐预览 (${alignWidth}×${alignHeight})`, `Engine C Live Alignment (${alignWidth}×${alignHeight})`)));
      if (alignStream) {
        try {
          const preview = LP.renderDimensionAlignmentPreview(alignStream, doc, alignWidth, alignHeight, 512);
          lastCanvasRgba = preview;
          drawRgbaToCanvas(mainCanvas, preview, zoomMode);
        } catch (err) {
          canvasErrorBanner.replaceChildren(el("p", null, L("实时对齐渲染失败：", "Alignment preview failed: ") + (err?.message || err)));
        }
      } else {
        canvasErrorBanner.replaceChildren(el("p", null, L("当前 IDAT 流无法解压，请先在「9 引擎修复室」运行 Engine E / F / I。", "IDAT cannot be inflated; run Engine E / F / I in Repair Room first.")));
      }
      return;
    }

    if (!decoded || !decoded.image) {
      origCanvasCol.hidden = true;
      lastCanvasRgba = null;
      canvasErrorBanner.replaceChildren(
        el("fieldset", null,
          el("legend", null, L("当前 PNG 无法直接解码", "Current PNG Could Not Be Decoded")),
          el("p", null, decodeError || L("像素流损坏或缺失。", "Pixel stream corrupted or missing.")),
          el("button", {
            type: "button",
            onclick: () => { activeTab = "repair"; syncTabs(); },
          }, L("前往「9 引擎修复室」一键修复", "Open 9-Engine Repair Room")),
        ),
      );
      return;
    }

    // 2. Compute overlayed current RGBA buffer
    let curRgba = decoded.image;
    let overlayLabel = L("当前视图", "Current View");

    if (overlayMode === "channel") {
      overlayLabel = L(`通道视图：${channelView}`, `Channel: ${channelView}`);
    } else if (overlayMode === "filterHeatmap") {
      curRgba = LP.renderFilterHeatmap(decoded.image, decoded.rawFilters, 0.55);
      overlayLabel = L("扫描行滤波热力图", "Scanline Filter Heatmap");
      const stats = LP.analyzeScanlineFilters(decoded.rawFilters);
      overlayLegendBox.append(
        el("div", { class: "min-row" },
          el("strong", null, L("行滤波分布：", "Scanline Filters:")),
          ...[0, 1, 2, 3, 4].map((f) =>
            el("span", { class: "min-badge" }, `${f}:${LP.filterName(f)} = ${stats.counts[f]}`),
          ),
        ),
      );
    } else if (overlayMode === "bitPlane") {
      const fDec = getForensicDecoded() || decoded;
      curRgba = LP.renderBitPlane(fDec.image, bitPlaneChannel, bitPlaneBit);
      const info = LP.BIT_PLANE_CHANNEL_INFO[bitPlaneChannel];
      overlayLabel = L(`位平面：${info ? info.labelZh : bitPlaneChannel} · Bit ${bitPlaneBit}`, `Bit-Plane: ${info ? info.labelEn : bitPlaneChannel} · Bit ${bitPlaneBit}`);
    } else if (overlayMode === "stegoSpotlight") {
      curRgba = LP.renderStegoSpotlightOverlay(decoded.image, activeStegoFinding, spotlightMode);
      const smInfo = LP.STEGO_OVERLAY_VISUAL_MODE_INFO[spotlightMode];
      overlayLabel = L(
        `隐写聚光灯：${smInfo ? smInfo.labelZh : spotlightMode}${activeStegoFinding ? ` · #${activeStegoFinding.id} ${activeStegoFinding.headlineZh}` : ""}`,
        `Stego Spotlight: ${smInfo ? smInfo.labelEn : spotlightMode}${activeStegoFinding ? ` · #${activeStegoFinding.id} ${activeStegoFinding.headlineEn}` : ""}`,
      );
      if (activeStegoFinding) {
        overlayLegendBox.append(
          el("div", { class: "min-row" },
            el("span", { class: "min-badge" }, L("聚光定位激活", "Spotlight Active")),
            el("span", null, L(activeStegoFinding.whereZh, activeStegoFinding.whereEn)),
            el("button", {
              type: "button",
              onclick: () => { overlayMode = "normal"; renderCanvasStage(); },
            }, L("退出聚光灯", "Exit Spotlight")),
          ),
        );
      }
    }

    // 3. Apply Compare Mode
    const origRgba = originalDecoded?.image || curRgba;
    origCanvasCol.hidden = compareMode !== "sideBySide";
    let displayRgba = curRgba;

    if (compareMode === "split") {
      displayRgba = LP.renderSideBySidePreview(origRgba, curRgba, splitPct / 100);
      mainCanvasHeading.replaceChildren(el("strong", null, L(`分屏对比：左原图 / 右当前 (${splitPct}%)`, `Split Wipe: Original | Current (${splitPct}%)`)));
    } else if (compareMode === "sideBySide") {
      drawRgbaToCanvas(origCanvas, origRgba, zoomMode);
      mainCanvasHeading.replaceChildren(el("strong", null, overlayLabel));
    } else if (compareMode === "diff") {
      displayRgba = LP.renderDiffHeatmap(origRgba, curRgba);
      mainCanvasHeading.replaceChildren(el("strong", null, L("像素差异热力图（暗灰=一致，青=微差，金=中差，红=大差）", "Pixel Diff Heatmap (gray=same, cyan=subtle, gold=mod, red=large)")));
    } else if (compareMode === "holdOriginal") {
      displayRgba = holdingOriginal ? origRgba : curRgba;
      mainCanvasHeading.replaceChildren(el("strong", null, holdingOriginal ? L("原图预览（松开返回当前）", "Showing Original (Release for Current)") : overlayLabel));
    } else {
      mainCanvasHeading.replaceChildren(el("strong", null, overlayLabel));
    }

    lastCanvasRgba = displayRgba;
    drawRgbaToCanvas(mainCanvas, displayRgba, zoomMode);

    // 4. Order Effect Notes (e.g., muted chunks or post-IDAT chunks)
    if (decoded.orderEffectNotes?.length) {
      orderNotesBox.append(
        el("fieldset", null,
          el("legend", null, L(`解码顺序与静音实时效应 (${decoded.orderEffectNotes.length})`, `Live Chunk-Order & Mute Effects (${decoded.orderEffectNotes.length})`)),
          el("ul", { style: { margin: "0.2rem 0", paddingInlineStart: "1.2rem" } },
            ...decoded.orderEffectNotes.map((n) =>
              el("li", null, el("strong", null, L(n.titleZh, n.titleEn) + "："), L(n.detailZh, n.detailEn)),
            ),
          ),
        ),
      );
    }
  };

  const canvasCard = el("section", { class: "min-card" },
    el("div", { class: "min-row" },
      el("label", null, L("缩放：", "Zoom: "), zoomSel),
      el("label", null, L("对比：", "Compare: "), compareSel),
      splitLbl,
      holdOrigBtn,
      el("label", null, L("叠加：", "Overlay: "), overlaySel),
      channelSel,
      bpChannelSel,
      bpBitSel,
      spotlightSel,
      el("label", null, alignChk, " ", L("Engine C 实时对齐", "Engine C Live Align")),
    ),
    alignPanel,
    canvasErrorBanner,
    overlayLegendBox,
    canvasGrid,
    el("p", { style: { margin: "0.3rem 0" } }, pixelInspectorOut),
    orderNotesBox,
    el("div", null,
      el("small", null, L("结构定位条（按字节占比展示各 Chunk，点击选中）：", "Chunk Structure Locator (proportional by byte size, click to select):")),
      chunkBarHost,
    ),
  );

  // ==================== Section 3: 7 Native Tabs ====================
  const tabDefs = [
    { id: "chunks", label: L("1. Chunk 积木工坊", "1. Chunk Studio") },
    { id: "repair", label: L("2. 9 引擎修复室", "2. 9-Engine Repair") },
    { id: "forensics", label: L("3. 深度隐写搜查", "3. Deep Forensics") },
    { id: "apng", label: L("4. APNG 帧工坊", "4. APNG Studio") },
    { id: "color", label: L("5. 调色板与色彩实验室", "5. Palette & Color Lab") },
    { id: "metadata", label: L("6. 元数据 / AI / 脱敏", "6. Metadata / AI / Privacy") },
    { id: "optimize", label: L("7. 无损体积优化", "7. Lossless Optimize") },
  ];

  const tabBar = el("div", { class: "min-tabs", role: "tablist" });
  const tabPanels = new Map();
  for (const t of tabDefs) {
    tabPanels.set(t.id, el("section", { class: "min-card", "data-lp-panel": t.id }));
  }

  // -------------------- TAB 1: Chunk Studio --------------------
  const renderChunksTab = () => {
    const panel = tabPanels.get("chunks");
    panel.replaceChildren();
    if (!doc) return;

    const safetySel = el("select", { "data-lp": "safety-mode" },
      el("option", { value: LP.EDIT_SAFETY_MODE.guided, selected: safetyMode === LP.EDIT_SAFETY_MODE.guided }, L("引导吸附 (Guided)", "Guided Snap")),
      el("option", { value: LP.EDIT_SAFETY_MODE.expertWarn, selected: safetyMode === LP.EDIT_SAFETY_MODE.expertWarn }, L("专家拦截 (Expert Warn)", "Expert Warn")),
      el("option", { value: LP.EDIT_SAFETY_MODE.freeExperiment, selected: safetyMode === LP.EDIT_SAFETY_MODE.freeExperiment }, L("自由实验 (Free Experiment)", "Free Experiment")),
    );
    safetySel.addEventListener("change", () => { safetyMode = safetySel.value; });

    const presets = LP.listPresetBlocks();
    const presetSel = el("select", { "data-lp": "preset-select" },
      ...presets.map((p) => el("option", { value: p.kind }, `${L(p.titleZh, p.titleEn)} [${p.chunkType}]`)),
    );
    const presetDesc = el("small", null, L(presets[0].subtitleZh, presets[0].subtitleEn));
    presetSel.addEventListener("change", () => {
      const found = presets.find((p) => p.kind === presetSel.value);
      if (found) presetDesc.textContent = L(found.subtitleZh, found.subtitleEn);
    });

    const splitSizeInp = el("input", { type: "number", min: "16", max: "1048576", value: "4096", "data-lp": "split-size", style: { width: "5.5rem" } });
    const importChunkInp = el("input", { type: "file", style: { display: "none" } });
    importChunkInp.addEventListener("change", async () => {
      const f = importChunkInp.files?.[0];
      if (!f || !doc) return;
      try {
        const raw = new Uint8Array(await f.arrayBuffer());
        const next = doc.clone();
        const iendIdx = next.chunks.findIndex((c) => c.type === "IEND");
        const insertAt = iendIdx >= 0 ? iendIdx : next.chunks.length;
        const newId = next.importChunkBytes(raw, insertAt);
        commitMutation(next, L("导入单块", "Import chunk"), { selectChunkId: newId, statusText: L(`已导入数据块 #${newId}`, `Imported chunk #${newId}`) });
      } catch (err) {
        chunkFeedbackMsg = L("导入数据块失败：", "Chunk import failed: ") + (err?.message || err);
        renderChunksTab();
      } finally {
        importChunkInp.value = "";
      }
    });

    const attemptMoveChunk = (fromIdx, toIdx) => {
      const res = LP.evaluateChunkDrop(doc, fromIdx, toIdx, safetyMode);
      const msg = res.violation ? L(res.violation.messageZh, res.violation.messageEn) : "";
      if (!res.allowed) {
        chunkFeedbackMsg = L("已拦截移动：", "Move blocked: ") + (msg || L("违反 PNG 规范", "Spec violation"));
        renderChunksTab();
        return;
      }
      if (res.targetIndex === fromIdx) {
        chunkFeedbackMsg = msg || L("位置未变化。", "Position unchanged.");
        renderChunksTab();
        return;
      }
      const next = doc.clone();
      const movedId = next.chunks[fromIdx]?.id;
      next.moveChunk(fromIdx, res.targetIndex);
      const statusText = res.snapped
        ? L(`已吸附移动到位置 #${res.targetIndex}：${msg}`, `Snapped to #${res.targetIndex}: ${msg}`)
        : msg || L(`已移动到位置 #${res.targetIndex}`, `Moved to #${res.targetIndex}`);
      commitMutation(next, L("移动数据块", "Move chunk"), { selectChunkId: movedId, statusText });
    };

    const toolbar = el("div", { class: "min-row" },
      el("label", null, L("安全模式：", "Safety Mode: "), safetySel),
      el("label", null, L("7 种预设积木：", "Preset Block: "), presetSel),
      el("button", {
        type: "button",
        "data-lp": "preset-add",
        onclick: () => {
          const kind = presetSel.value;
          const next = LP.applyPresetBlockToDoc(doc, kind);
          const pInfo = presets.find((p) => p.kind === kind);
          commitMutation(next, L("添加预设积木", "Add preset"), {
            statusText: L(`已插入预设积木：${pInfo ? pInfo.titleZh : kind}`, `Inserted preset: ${pInfo ? pInfo.titleEn : kind}`),
          });
        },
      }, L("一键添加预设", "Add Preset")),
      el("button", {
        type: "button",
        "data-lp": "merge-idat",
        onclick: () => {
          const next = doc.clone();
          const mergedId = next.mergeIdatChunks();
          if (mergedId != null) {
            commitMutation(next, L("合并 IDAT", "Merge IDAT"), { selectChunkId: mergedId, statusText: L("已将全部 IDAT 合并为单一连续块。", "Merged all IDAT chunks into one.") });
          }
        },
      }, L("合并 IDAT", "Merge IDAT")),
      el("label", null, L("拆分大小(B)：", "Split(B): "), splitSizeInp),
      el("button", {
        type: "button",
        "data-lp": "split-idat",
        onclick: () => {
          const sz = clampInt(splitSizeInp.value, 16, 1048576, 4096);
          const next = doc.clone();
          const ids = next.splitIdatChunks(sz);
          commitMutation(next, L("拆分 IDAT", "Split IDAT"), { selectChunkId: ids[0], statusText: L(`已按 ${sz} B 拆分为 ${ids.length} 个 IDAT 块。`, `Split IDAT into ${ids.length} chunks (${sz} B max).`) });
        },
      }, L("拆分 IDAT", "Split IDAT")),
      el("button", {
        type: "button",
        "data-lp": "recalc-all-crc",
        onclick: () => {
          const next = doc.clone();
          const n = next.recalcAllCrcs();
          commitMutation(next, L("全量重算 CRC", "Recalc all CRCs"), { statusText: L(`已重算并修复 ${n} 个块 CRC-32。`, `Recalculated ${n} chunk CRC-32 checksum(s).`) });
        },
      }, L("全量重算 CRC", "Recalc All CRCs")),
      el("button", { type: "button", onclick: () => importChunkInp.click() }, L("导入单块", "Import Chunk")),
      importChunkInp,
    );

    const feedbackOut = el("output", { "data-lp": "chunk-feedback" }, chunkFeedbackMsg);

    // Validation summary
    const issues = LP.validateDocument(doc);
    const valDetails = el("details", { open: issues.some((i) => i.severity === LP.VALIDATION_SEVERITY.error) },
      el("summary", null, L(`PNG/APNG 规范校验（共 ${issues.length} 条）`, `PNG/APNG Spec Validation (${issues.length} issue(s))`)),
      issues.length === 0
        ? el("p", null, L("✓ 完全符合 PNG / APNG 规范。", "✓ 100% compliant with PNG / APNG specifications."))
        : makeTable(
          [L("级别", "Severity"), L("代码", "Code"), L("说明", "Details")],
          issues.map((i) => [
            el("span", { class: "min-badge" }, i.severity.toUpperCase()),
            el("code", null, i.code),
            `${L(i.titleZh, i.titleEn)} — ${L(i.messageZh, i.messageEn)}`,
          ]),
        ),
    );

    // Chunks table
    const offsets = doc.currentChunkOffsets();
    const headers = isExpertMode
      ? ["#", L("静音", "Mute"), L("类型", "Type"), L("中英名称", "Name"), L("偏移", "Offset"), L("体积", "Size"), "CRC-32", L("排序与操作", "Move & Actions")]
      : ["#", L("静音", "Mute"), L("积木名称", "Block"), L("体积", "Size"), L("校验", "CRC"), L("操作", "Actions")];

    const tableRows = doc.chunks.map((chunk, idx) => {
      const meta = LP.getChunkTypeInfo(chunk.typeBytes);
      const disp = LP.formatChunkTypeDisplay(chunk.typeBytes);
      const isSelected = chunk.id === selectedChunkId;
      const muteChk = el("input", {
        type: "checkbox",
        checked: Boolean(chunk.muted),
        "data-lp-mute-chunk": String(chunk.id),
        "data-lp-mute-type": disp,
        "aria-label": L(`静音块 ${disp}`, `Mute chunk ${disp}`),
        onchange: () => {
          const next = doc.clone();
          const nowMuted = next.toggleChunkMuted(chunk.id);
          commitMutation(next, L(`${nowMuted ? "静音" : "取消静音"} ${disp}`, `${nowMuted ? "Mute" : "Unmute"} ${disp}`), {
            selectChunkId: chunk.id,
            statusText: L(`块 #${idx} ${disp} 已${nowMuted ? "静音（临时屏蔽）" : "恢复生效"}。`, `Chunk #${idx} ${disp} ${nowMuted ? "muted" : "unmuted"}.`),
          });
        },
      });
      const moveTargetInp = el("input", {
        type: "number",
        min: "0",
        max: String(Math.max(0, doc.chunks.length - 1)),
        value: String(idx),
        style: { width: "3.4rem" },
        "aria-label": L("目标位置索引", "Target index"),
      });
      const actionsCell = el("div", { class: "min-row", style: { margin: "0", gap: "0.25rem" } },
        el("button", {
          type: "button",
          "data-lp-select-chunk": String(chunk.id),
          onclick: () => { selectedChunkId = chunk.id; hexPageOffset = 0; renderChunkLocatorBar(); renderChunksTab(); },
        }, isSelected ? L("● 已选", "● Selected") : L("检查", "Inspect")),
        el("button", {
          type: "button",
          disabled: idx === 0,
          "data-lp-move-up": String(chunk.id),
          onclick: () => attemptMoveChunk(idx, idx - 1),
        }, "↑"),
        el("button", {
          type: "button",
          disabled: idx === doc.chunks.length - 1,
          "data-lp-move-down": String(chunk.id),
          onclick: () => attemptMoveChunk(idx, idx + 1),
        }, "↓"),
        moveTargetInp,
        el("button", {
          type: "button",
          "data-lp-move-to": String(chunk.id),
          onclick: () => attemptMoveChunk(idx, clampInt(moveTargetInp.value, 0, doc.chunks.length - 1, idx)),
        }, L("移至", "Move")),
        el("button", {
          type: "button",
          onclick: () => {
            const next = doc.clone();
            const newId = next.duplicateChunk(chunk.id);
            commitMutation(next, L(`复制 ${disp}`, `Duplicate ${disp}`), { selectChunkId: newId });
          },
        }, L("复制", "Dup")),
        el("button", {
          type: "button",
          onclick: () => {
            const next = doc.clone();
            next.recalcChunkCrc(chunk.id);
            commitMutation(next, L(`重算 CRC ${disp}`, `Recalc CRC ${disp}`), { selectChunkId: chunk.id });
          },
        }, "CRC"),
        el("button", {
          type: "button",
          onclick: () => downloadBytes(doc.exportChunkBytes(chunk.id), `${fileName.replace(/\.png$/i, "")}-chunk-${idx}-${disp}.bin`),
        }, L("导出", "Export")),
        el("button", {
          type: "button",
          onclick: () => {
            const next = doc.clone();
            next.removeChunk(chunk.id);
            commitMutation(next, L(`删除 ${disp}`, `Delete ${disp}`), { selectChunkId: next.chunks[Math.min(idx, next.chunks.length - 1)]?.id ?? null });
          },
        }, L("删除", "Del")),
      );

      const crcBadge = el("span", { class: "min-badge" },
        chunk.crcValid ? `✓ ${isExpertMode ? toHex32(chunk.crc) : "OK"}` : `✗ ${toHex32(chunk.crc)}`,
      );

      if (isExpertMode) {
        return [
          String(idx),
          muteChk,
          el("code", { style: { fontWeight: isSelected ? "bold" : "normal" } }, disp),
          `${meta.plainNameZh} / ${meta.plainNameEn}`,
          el("code", null, "0x" + (offsets[idx] || 0).toString(16).toUpperCase()),
          formatBytes(chunk.data.length),
          crcBadge,
          actionsCell,
        ];
      }
      return [
        String(idx),
        muteChk,
        el("div", null, el("strong", null, `${L(meta.plainNameZh, meta.plainNameEn)} (${disp})`), el("br"), el("small", null, L(meta.plainDescZh, meta.plainDescEn))),
        formatBytes(chunk.data.length),
        crcBadge,
        actionsCell,
      ];
    });

    // Selected chunk structured & 16-byte Hex inspector + patcher
    const selChunk = doc.chunkById(selectedChunkId) || doc.chunks[0] || null;
    const inspectorBox = el("fieldset", { "data-lp": "chunk-inspector" });
    if (selChunk) {
      const selIdx = doc.chunkIndexById(selChunk.id);
      const selMeta = LP.getChunkTypeInfo(selChunk.typeBytes);
      const selDisp = LP.formatChunkTypeDisplay(selChunk.typeBytes);
      const expectedCrc = LP.computeChunkCrc(selChunk.typeBytes, selChunk.data);

      inspectorBox.append(
        el("legend", null, L(`选中块检视：#${selIdx} ${selDisp} (${selMeta.plainNameZh})`, `Selected Chunk: #${selIdx} ${selDisp} (${selMeta.plainNameEn})`)),
        el("p", null, L(selMeta.plainDescZh, selMeta.plainDescEn)),
        el("div", { class: "min-row" },
          el("span", { class: "min-badge" }, selMeta.isCritical ? L("关键块 Critical", "Critical") : L("辅助块 Ancillary", "Ancillary")),
          el("span", { class: "min-badge" }, selMeta.isPublic ? L("公开标准 Public", "Public") : L("私有 Private", "Private")),
          el("span", { class: "min-badge" }, selMeta.isSafeToCopy ? L("安全拷贝 Safe-to-Copy", "Safe-to-Copy") : L("不可盲拷 Unsafe", "Unsafe-to-Copy")),
          el("span", { class: "min-badge" }, `Offset: 0x${(offsets[selIdx] || 0).toString(16).toUpperCase()}`),
          el("span", { class: "min-badge" }, `Len: ${selChunk.data.length} B`),
          el("span", { class: "min-badge" }, `CRC: ${toHex32(selChunk.crc)} (${selChunk.crcValid ? "OK" : `exp ${toHex32(expectedCrc)}`})`),
        ),
      );

      // Structured preview for key chunk types
      const structItems = [];
      if (selChunk.type === "IHDR" && selChunk.data.length === 13) {
        try {
          const ih = LP.parseIhdrBytes(selChunk.data);
          const ci = LP.getColorTypeInfo(ih.colorType);
          structItems.push(
            [L("分辨率", "Dimensions"), `${ih.width} × ${ih.height}`],
            [L("色深 / 色型", "Bit Depth / Color Type"), `${ih.bitDepth}-bit · ${ci ? L(ci.labelZh, ci.labelEn) : ih.colorType}`],
            [L("压缩 / 滤波 / 交错", "Comp / Filter / Interlace"), `${ih.compression} / ${ih.filter} / ${ih.interlace === 1 ? "Adam7" : "None"}`],
          );
        } catch { /* ignore */ }
      } else if (selChunk.type === "gAMA" && selChunk.data.length === 4) {
        const gRaw = ((selChunk.data[0] << 24) | (selChunk.data[1] << 16) | (selChunk.data[2] << 8) | selChunk.data[3]) >>> 0;
        structItems.push(["gAMA", `${(gRaw / 100000).toFixed(5)} (raw ${gRaw})`]);
      } else if (selChunk.type === "sRGB" && selChunk.data.length >= 1) {
        const intents = ["Perceptual", "Relative Colorimetric", "Saturation", "Absolute Colorimetric"];
        structItems.push(["sRGB Intent", `${selChunk.data[0]} (${intents[selChunk.data[0]] || "Unknown"})`]);
      } else if (selChunk.type === "pHYs" && selChunk.data.length === 9) {
        const px = ((selChunk.data[0] << 24) | (selChunk.data[1] << 16) | (selChunk.data[2] << 8) | selChunk.data[3]) >>> 0;
        const py = ((selChunk.data[4] << 24) | (selChunk.data[5] << 16) | (selChunk.data[6] << 8) | selChunk.data[7]) >>> 0;
        const u = selChunk.data[8];
        structItems.push(["pHYs", `${px} × ${py} (${u === 1 ? `px/m ≈ ${Math.round(px * 0.0254)}×${Math.round(py * 0.0254)} DPI` : "ratio"})`]);
      } else if (selChunk.type === "PLTE") {
        structItems.push(["PLTE", `${Math.floor(selChunk.data.length / 3)} RGB entries (${selChunk.data.length} B)`]);
      } else if (selChunk.type === "tEXt" || selChunk.type === "zTXt" || selChunk.type === "iTXt") {
        const found = LP.extractTextEntries(doc).find((e) => e.chunkId === selChunk.id);
        if (found) structItems.push([`${found.chunkType} [${found.keyword}]`, found.text.slice(0, 300)]);
      } else if (selChunk.type === "tIME") {
        const tm = LP.parseTimeChunk(doc);
        if (tm) structItems.push(["tIME (UTC)", tm.iso]);
      }
      if (structItems.length) {
        const dl = el("dl", { class: "min-kv-list" });
        for (const [k, v] of structItems) dl.append(el("dt", null, k), el("dd", null, v));
        inspectorBox.append(dl);
      }

      // 16-Byte Hex Dump & Hex Patcher
      const rowsPerPage = 32;
      const pageBytes = rowsPerPage * 16;
      if (hexPageOffset >= selChunk.data.length) hexPageOffset = 0;
      const hexRows = LP.formatHexDump(selChunk.data, rowsPerPage, hexPageOffset);
      const hexText = hexRows.length
        ? hexRows.map((r) => `${r.offset.toString(16).toUpperCase().padStart(8, "0")}  ${r.hexBytes.padEnd(48, " ")}  |${r.ascii}|`).join("\n")
        : L("(0 字节空载荷)", "(Empty 0-byte payload)");

      const patchOffInp = el("input", { type: "number", min: "0", value: "0", "data-lp": "hex-offset", style: { width: "5rem" } });
      const patchHexInp = el("input", { type: "text", placeholder: "00 00 01 00", "data-lp": "hex-input", style: { minWidth: "14rem", maxWidth: "100%" } });
      const patchRecalcChk = el("input", { type: "checkbox", checked: true, "data-lp": "hex-recalc-crc" });
      const crcManualInp = el("input", { type: "text", value: toHex32(selChunk.crc), style: { width: "7.5rem" } });

      const hexDetails = el("details", { open: isExpertMode },
        el("summary", null, L(`16 字节 Hex 查看与补丁编辑（共 ${selChunk.data.length} B）`, `16-Byte Hex Dump & Patcher (${selChunk.data.length} B)`)),
        el("div", { class: "min-row" },
          el("button", {
            type: "button",
            disabled: hexPageOffset === 0,
            onclick: () => { hexPageOffset = Math.max(0, hexPageOffset - pageBytes); renderChunksTab(); },
          }, "← " + L("上一页", "Prev")),
          el("small", null, `${hexPageOffset} .. ${Math.min(selChunk.data.length, hexPageOffset + pageBytes)} / ${selChunk.data.length} B`),
          el("button", {
            type: "button",
            disabled: hexPageOffset + pageBytes >= selChunk.data.length,
            onclick: () => { hexPageOffset += pageBytes; renderChunksTab(); },
          }, L("下一页", "Next") + " →"),
        ),
        el("pre", { "data-lp": "hex-dump" }, hexText),
        el("div", { class: "min-row" },
          el("label", null, L("偏移：", "Offset: "), patchOffInp),
          el("label", null, L("Hex 字节：", "Hex: "), patchHexInp),
          el("label", null, patchRecalcChk, " ", L("同步重算 CRC", "Recalc CRC")),
          el("button", {
            type: "button",
            "data-lp": "hex-patch-apply",
            onclick: () => {
              try {
                const bytes = LP.parseHexPatch(patchHexInp.value);
                if (!bytes.length) throw new Error(L("请输入至少 1 个字节的 Hex。", "Enter at least 1 hex byte."));
                const off = clampInt(patchOffInp.value, 0, Math.max(0, selChunk.data.length), 0);
                const next = doc.clone();
                const target = next.chunkById(selChunk.id);
                if (bytes.length === 1 && off < target.data.length) {
                  next.patchChunkByte(selChunk.id, off, bytes[0], patchRecalcChk.checked);
                } else {
                  const newBuf = new Uint8Array(Math.max(target.data.length, off + bytes.length));
                  newBuf.set(target.data, 0);
                  newBuf.set(bytes, off);
                  next.replaceChunkData(selChunk.id, newBuf, patchRecalcChk.checked);
                }
                commitMutation(next, L(`Hex 补丁 ${selDisp}`, `Hex patch ${selDisp}`), {
                  selectChunkId: selChunk.id,
                  statusText: L(`已向 ${selDisp} 偏移 ${off} 写入 ${bytes.length} 字节。`, `Patched ${bytes.length} byte(s) into ${selDisp} at offset ${off}.`),
                });
              } catch (err) {
                chunkFeedbackMsg = L("Hex 补丁失败：", "Hex patch error: ") + (err?.message || err);
                renderChunksTab();
              }
            },
          }, L("写入补丁", "Apply Patch")),
          el("button", {
            type: "button",
            "data-lp": "hex-replace-all",
            onclick: () => {
              try {
                const bytes = LP.parseHexPatch(patchHexInp.value);
                const next = doc.clone();
                next.replaceChunkData(selChunk.id, bytes, patchRecalcChk.checked);
                commitMutation(next, L(`替换载荷 ${selDisp}`, `Replace payload ${selDisp}`), {
                  selectChunkId: selChunk.id,
                  statusText: L(`已将 ${selDisp} 载荷替换为 ${bytes.length} 字节。`, `Replaced ${selDisp} payload with ${bytes.length} bytes.`),
                });
              } catch (err) {
                chunkFeedbackMsg = L("替换载荷失败：", "Replace error: ") + (err?.message || err);
                renderChunksTab();
              }
            },
          }, L("替换整块载荷", "Replace Payload")),
        ),
        el("div", { class: "min-row" },
          el("label", null, L("手动覆盖 CRC-32：", "Override CRC-32: "), crcManualInp),
          el("button", {
            type: "button",
            onclick: () => {
              const cleaned = crcManualInp.value.trim().replace(/^0x/i, "");
              if (!/^[0-9a-f]{1,8}$/i.test(cleaned)) {
                chunkFeedbackMsg = L("请输入合法的 32 位十六进制 CRC。", "Enter a valid 32-bit hex CRC.");
                renderChunksTab();
                return;
              }
              const next = doc.clone();
              next.setChunkCrc(selChunk.id, parseInt(cleaned, 16) >>> 0);
              commitMutation(next, L(`覆写 CRC ${selDisp}`, `Set CRC ${selDisp}`), { selectChunkId: selChunk.id });
            },
          }, L("写入 CRC", "Set CRC")),
        ),
      );
      inspectorBox.append(hexDetails);
    }

    // Add custom raw chunk form
    const customTypeInp = el("input", { type: "text", maxlength: "4", value: "tEXt", style: { width: "4.5rem" } });
    const customHexInp = el("input", { type: "text", placeholder: "4E 6F 74 65 00 48 69", style: { minWidth: "12rem", maxWidth: "100%" } });
    const customAddBox = el("details", null,
      el("summary", null, L("插入自定义 4 字节类型块", "Insert Custom Chunk")),
      el("div", { class: "min-row" },
        el("label", null, L("4 字符类型：", "Type: "), customTypeInp),
        el("label", null, L("载荷 Hex：", "Payload Hex: "), customHexInp),
        el("button", {
          type: "button",
          onclick: () => {
            try {
              const payload = customHexInp.value.trim() ? LP.parseHexPatch(customHexInp.value) : new Uint8Array(0);
              const next = doc.clone();
              const iendIdx = next.chunks.findIndex((c) => c.type === "IEND");
              const id = next.insertChunk(iendIdx >= 0 ? iendIdx : next.chunks.length, customTypeInp.value, payload);
              commitMutation(next, L(`新增块 ${customTypeInp.value}`, `Add chunk ${customTypeInp.value}`), { selectChunkId: id });
            } catch (err) {
              chunkFeedbackMsg = L("添加失败：", "Add failed: ") + (err?.message || err);
              renderChunksTab();
            }
          },
        }, L("插入到 IEND 前", "Insert Before IEND")),
      ),
    );

    panel.append(
      toolbar,
      el("div", null, presetDesc),
      chunkFeedbackMsg ? el("p", null, el("strong", null, feedbackOut)) : feedbackOut,
      valDetails,
      makeTable(headers, tableRows),
      inspectorBox,
      customAddBox,
    );
  };

  // -------------------- TAB 2: 9-Engine Repair Room --------------------
  const renderRepairTab = () => {
    const panel = tabPanels.get("repair");
    panel.replaceChildren();
    if (!doc) return;

    const preserveChk = el("input", {
      type: "checkbox",
      checked: preserveSideChannelCrc,
      "data-lp": "repair-preserve-crc",
      onchange: () => { preserveSideChannelCrc = preserveChk.checked; },
    });
    const altCtChk = el("input", {
      type: "checkbox",
      checked: tryOtherColorTypes,
      "data-lp": "repair-try-alt-ct",
      onchange: () => { tryOtherColorTypes = altCtChk.checked; },
    });
    const salvageSel = el("select", { "data-lp": "repair-salvage-mode" },
      el("option", { value: LP.SALVAGE_MODE.padTransparent, selected: salvageMode === LP.SALVAGE_MODE.padTransparent }, L("Engine D：透明补齐剩余行", "Engine D: Pad Transparent")),
      el("option", { value: LP.SALVAGE_MODE.cropToRecoveredRows, selected: salvageMode === LP.SALVAGE_MODE.cropToRecoveredRows }, L("Engine D：裁剪至已恢复行", "Engine D: Crop to Recovered Rows")),
    );
    salvageSel.addEventListener("change", () => { salvageMode = salvageSel.value; });

    const runDiagnose = () => {
      try {
        repairDiagnosis = LP.diagnosePngRepair(originalBytes, doc);
        if (repairDiagnosis.topDimensionCandidate) {
          repairCandidates = [repairDiagnosis.topDimensionCandidate];
        }
        repairEmbeddedPngs = LP.extractEmbeddedPngs(doc);
        repairStatusMsg = repairDiagnosis.isDamaged
          ? L(`体检完成：检测到 ${repairDiagnosis.issues.length} 项异常。`, `Diagnosis complete: found ${repairDiagnosis.issues.length} issue(s).`)
          : L("体检完成：文件结构健康，未检测到错误级损坏。", "Diagnosis complete: PNG structure appears healthy.");
      } catch (err) {
        repairStatusMsg = L("体检失败：", "Diagnosis failed: ") + (err?.message || err);
      }
      renderRepairTab();
    };

    const runAutoRepair = () => {
      try {
        const res = LP.autoRepairPng(originalBytes, doc, {
          preserveSideChannelCrc,
          salvageMode,
          tryOtherColorTypes,
        });
        repairDiagnosis = res.diagnosis;
        repairActions = res.actions || [];
        repairCandidates = res.dimensionCandidates || [];
        repairEmbeddedPngs = res.embeddedPngs || [];
        repairSalvageReport = res.salvageReport || null;
        repairStatusMsg = L(
          `一键修复完成：执行 ${repairActions.length} 项动作，剩余规范错误 ${res.remainingErrors} 项${res.preservedSideChannel ? "（已保护 IDAT CRC 侧信道隐写）" : ""}。`,
          `Auto-repair complete: ${repairActions.length} action(s), ${res.remainingErrors} remaining error(s)${res.preservedSideChannel ? " (preserved IDAT CRC side-channel)" : ""}.`,
        );
        commitMutation(res.repairedDoc, L("9 引擎一键自动修复", "Auto Repair PNG"));
      } catch (err) {
        repairStatusMsg = L("自动修复失败：", "Auto-repair failed: ") + (err?.message || err);
        renderRepairTab();
      }
    };

    panel.append(
      el("div", { class: "min-row" },
        el("button", { type: "button", "data-lp": "repair-diagnose", onclick: runDiagnose }, L("一键体检", "Diagnose PNG")),
        el("button", { type: "button", "data-lp": "repair-auto", onclick: runAutoRepair }, L("一键自动修复 (A–I 9 引擎)", "One-Click Auto Repair (9 Engines)")),
        el("label", null, preserveChk, " ", L("保护 CRC 侧信道隐写", "Protect CRC Side-Channel Stego")),
        el("label", null, altCtChk, " ", L("跨色型分解", "Cross Color-Types")),
        salvageSel,
      ),
      el("p", null, el("output", { "data-lp": "repair-status" }, repairStatusMsg || L("点击「一键体检」或「一键自动修复」检测并修复损坏 PNG。", "Click Diagnose or Auto Repair to analyze and fix damaged PNGs."))),
    );

    // Individual 9-engine buttons
    const enginesBox = el("details", { open: isExpertMode },
      el("summary", null, L("独立触发 9 大修复引擎 (Engine A – I)", "Manual 9-Engine Triggers (Engine A – I)")),
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          "data-lp": "eng-a",
          onclick: () => {
            const cand = LP.recoverDimensionsByCrc(doc, { withThumbnail: true });
            if (cand) {
              repairCandidates = [cand, ...repairCandidates.filter((c) => c.width !== cand.width || c.height !== cand.height)];
              repairStatusMsg = L(`Engine A 反推成功：${cand.width}×${cand.height}（置信度 ${Math.round(cand.confidence)}%）`, `Engine A recovered ${cand.width}×${cand.height} (${Math.round(cand.confidence)}%)`);
            } else {
              repairStatusMsg = L("Engine A 未命中（IHDR CRC 已合法、被归零或超出 1..16384）。", "Engine A found no match (CRC valid, zeroed, or outside 1..16384).");
            }
            renderRepairTab();
          },
        }, L("Engine A · CRC 反推宽高", "Engine A · CRC Dimensions")),
        el("button", {
          type: "button",
          "data-lp": "eng-b",
          onclick: () => {
            const cands = LP.solveDimensionsFromIdat(doc, { tryOtherColorTypes, maxCandidates: 12, withThumbnails: true });
            repairCandidates = cands;
            repairStatusMsg = cands.length
              ? L(`Engine B 求解出 ${cands.length} 个候选尺寸（最佳 ${cands[0].width}×${cands[0].height}）。`, `Engine B solved ${cands.length} candidate(s) (top ${cands[0].width}×${cands[0].height}).`)
              : L("Engine B 未找到可行因数分解候选。", "Engine B found no factor candidates.");
            renderRepairTab();
          },
        }, L("Engine B · IDAT 因数分解", "Engine B · IDAT Factor Solver")),
        el("button", {
          type: "button",
          "data-lp": "eng-c",
          onclick: () => {
            setAlignEnabled(true);
            repairStatusMsg = L("已开启上方画布的 Engine C 实时宽高对齐控制。", "Enabled Engine C live dimension alignment on the main canvas above.");
            renderRepairTab();
          },
        }, L("Engine C · 实时宽高对齐", "Engine C · Live Align")),
        el("button", {
          type: "button",
          "data-lp": "eng-d-pad",
          onclick: () => {
            try {
              const res = LP.salvageTruncatedPng(doc, LP.SALVAGE_MODE.padTransparent);
              repairSalvageReport = res.report;
              repairStatusMsg = L(`Engine D（透明补齐）抢救 ${res.report.recoveredRows}/${res.report.declaredRows} 行。`, `Engine D (pad) salvaged ${res.report.recoveredRows}/${res.report.declaredRows} rows.`);
              commitMutation(res.repairedDoc, "Engine D (Pad)");
            } catch (err) {
              repairStatusMsg = "Engine D: " + (err?.message || err);
              renderRepairTab();
            }
          },
        }, L("Engine D · 截断挽救 (透明补齐)", "Engine D · Salvage (Pad)")),
        el("button", {
          type: "button",
          "data-lp": "eng-d-crop",
          onclick: () => {
            try {
              const res = LP.salvageTruncatedPng(doc, LP.SALVAGE_MODE.cropToRecoveredRows);
              repairSalvageReport = res.report;
              repairStatusMsg = L(`Engine D（裁剪）抢救 ${res.report.recoveredRows}/${res.report.declaredRows} 行。`, `Engine D (crop) salvaged ${res.report.recoveredRows}/${res.report.declaredRows} rows.`);
              commitMutation(res.repairedDoc, "Engine D (Crop)");
            } catch (err) {
              repairStatusMsg = "Engine D: " + (err?.message || err);
              renderRepairTab();
            }
          },
        }, L("Engine D · 截断挽救 (裁剪)", "Engine D · Salvage (Crop)")),
        el("button", {
          type: "button",
          "data-lp": "eng-e",
          onclick: () => {
            try {
              const res = LP.repairRawFileBytes(originalBytes || doc.toBytes());
              repairActions = res.actions || [];
              repairStatusMsg = res.actions.length
                ? L(`Engine E 完成 ${res.actions.length} 项原始字节流修复。`, `Engine E applied ${res.actions.length} raw-stream fix(es).`)
                : L("Engine E 未发现前导垃圾、CRLF 损坏或块长失步。", "Engine E found no raw-byte framing corruption.");
              if (res.actions.length) commitMutation(res.repairedDoc, "Engine E");
              else renderRepairTab();
            } catch (err) {
              repairStatusMsg = "Engine E: " + (err?.message || err);
              renderRepairTab();
            }
          },
        }, L("Engine E · 原始流重同步 / CRLF", "Engine E · Raw Resync / CRLF")),
        el("button", {
          type: "button",
          "data-lp": "eng-f",
          onclick: () => {
            try {
              const fixed = LP.uncrushCgbiPng(doc);
              repairStatusMsg = L("Engine F 已解除 Apple CgBI 并还原为标准 RGBA PNG。", "Engine F uncrushed Apple CgBI into standard PNG.");
              commitMutation(fixed, "Engine F (CgBI)");
            } catch (err) {
              repairStatusMsg = "Engine F: " + (err?.message || err);
              renderRepairTab();
            }
          },
        }, L("Engine F · Apple CgBI 还原", "Engine F · CgBI Uncrush")),
        el("button", {
          type: "button",
          "data-lp": "eng-g",
          onclick: () => {
            const res = LP.fixStructureAndCrcs(doc, { preserveSideChannelCrc });
            repairActions = res.actions || [];
            repairStatusMsg = res.actions.length
              ? L(`Engine G 完成 ${res.actions.length} 项结构与 CRC 修复。`, `Engine G completed ${res.actions.length} structure/CRC fix(es).`)
              : L("Engine G 检查结构与 CRC 均无须改动。", "Engine G found no structure/CRC issues to fix.");
            if (res.actions.length) commitMutation(res.repairedDoc, "Engine G");
            else renderRepairTab();
          },
        }, L("Engine G · 结构/块名/CRC 修复", "Engine G · Structure & CRCs")),
        el("button", {
          type: "button",
          "data-lp": "eng-h",
          onclick: () => {
            repairEmbeddedPngs = LP.extractEmbeddedPngs(doc);
            repairStatusMsg = repairEmbeddedPngs.length
              ? L(`Engine H 从尾部提取到 ${repairEmbeddedPngs.length} 张隐藏 PNG。`, `Engine H extracted ${repairEmbeddedPngs.length} trailing PNG(s).`)
              : L("Engine H 未在 IEND 尾部发现内嵌 PNG。", "Engine H found no embedded trailing PNGs.");
            renderRepairTab();
          },
        }, L("Engine H · 提取尾随内嵌 PNG", "Engine H · Extract Trailing PNGs")),
        el("button", {
          type: "button",
          "data-lp": "eng-i",
          onclick: () => {
            const res = LP.unscrambleIdatChunks(doc);
            if (res) {
              repairStatusMsg = L(`Engine I 已还原 ${res.permutation.length} 段乱序 IDAT：${res.permutation.map((i) => `#${i}`).join(" → ")}`, `Engine I unscrambled ${res.permutation.length} IDAT chunks: ${res.permutation.join(" -> ")}`);
              commitMutation(res.repairedDoc, "Engine I (Unscramble IDAT)");
            } else {
              repairStatusMsg = L("Engine I：当前 IDAT 顺序已合法或未找到 2..8 段重排解。", "Engine I: IDAT order already valid or no 2..8 permutation match.");
              renderRepairTab();
            }
          },
        }, L("Engine I · 乱序 IDAT 还原", "Engine I · Unscramble IDAT")),
      ),
    );
    panel.append(enginesBox);

    // Diagnosis report
    if (repairDiagnosis) {
      const d = repairDiagnosis;
      panel.append(
        el("fieldset", null,
          el("legend", null, L(`诊断摘要（${d.isDamaged ? "发现损坏" : "结构正常"}）`, `Diagnosis Summary (${d.isDamaged ? "Damaged" : "Healthy"})`)),
          el("div", { class: "min-row" },
            el("span", { class: "min-badge" }, L(`声明尺寸：${d.declaredDims ? `${d.declaredDims.width}×${d.declaredDims.height}` : "未知"}`, `Declared: ${d.declaredDims ? `${d.declaredDims.width}×${d.declaredDims.height}` : "Unknown"}`)),
            el("span", { class: "min-badge" }, L(`期望流：${d.expectedIdatBytes ?? "-"} B`, `Expected IDAT: ${d.expectedIdatBytes ?? "-"} B`)),
            el("span", { class: "min-badge" }, L(`实际流：${d.actualIdatBytes ?? "-"} B`, `Actual IDAT: ${d.actualIdatBytes ?? "-"} B`)),
            el("span", { class: "min-badge" }, L(`坏 CRC：${d.badCrcCount}`, `Bad CRCs: ${d.badCrcCount}`)),
            d.hasCgbi ? el("span", { class: "min-badge" }, "Apple CgBI") : null,
            d.hasCrcSideChannel ? el("span", { class: "min-badge" }, L("含 CRC 侧信道隐写", "CRC Side-Channel Stego")) : null,
          ),
          d.issues.length
            ? makeTable(
              [L("级别", "Severity"), L("问题", "Issue"), L("详情", "Detail"), L("可自动修", "Auto")],
              d.issues.map((iss) => [
                el("span", { class: "min-badge" }, iss.severity.toUpperCase()),
                L(iss.titleZh, iss.titleEn),
                L(iss.detailZh, iss.detailEn),
                iss.autoFixable ? "✓" : "—",
              ]),
            )
            : el("p", null, L("无异常条目。", "No issues reported.")),
        ),
      );
    }

    // Repair actions log
    if (repairActions.length) {
      panel.append(
        el("fieldset", { "data-lp": "repair-actions" },
          el("legend", null, L(`修复动作日志 (${repairActions.length})`, `Repair Action Log (${repairActions.length})`)),
          el("ol", { style: { margin: "0.2rem 0", paddingInlineStart: "1.4rem" } },
            ...repairActions.map((a) =>
              el("li", null, el("strong", null, L(a.titleZh, a.titleEn) + "："), L(a.detailZh, a.detailEn)),
            ),
          ),
        ),
      );
    }

    // Dimension candidates
    if (repairCandidates.length) {
      panel.append(
        el("fieldset", { "data-lp": "repair-candidates" },
          el("legend", null, L(`宽高候选列表 (${repairCandidates.length})`, `Dimension Candidates (${repairCandidates.length})`)),
          makeTable(
            [L("缩略图", "Thumb"), L("分辨率", "Size"), L("色型/位深", "Color"), L("来源", "Source"), L("置信度 / 滤波行 / 连贯性", "Score"), L("操作", "Actions")],
            repairCandidates.map((cand) => {
              let thumbNode = el("small", null, "—");
              if (cand.previewThumb && cand.previewThumb.width && cand.previewThumb.height) {
                const tc = el("canvas", { style: { maxWidth: "80px", maxHeight: "80px", border: "1px solid", display: "block" } });
                drawRgbaToCanvas(tc, cand.previewThumb, "fit");
                thumbNode = tc;
              }
              const ci = LP.getColorTypeInfo(cand.colorType);
              return [
                thumbNode,
                el("strong", null, `${cand.width}×${cand.height}`),
                `${ci ? L(ci.labelZh, ci.labelEn) : cand.colorType} · ${cand.bitDepth}b`,
                L(cand.sourceLabelZh, cand.sourceLabelEn),
                `${Math.round(cand.confidence)}% · ${cand.validFilterRows}/${cand.totalRows} · ${Math.round(cand.coherenceScore)}`,
                el("div", { class: "min-row", style: { margin: "0" } },
                  el("button", {
                    type: "button",
                    onclick: () => setAlignEnabled(true, cand.width, cand.height),
                  }, L("实时预览", "Preview")),
                  el("button", {
                    type: "button",
                    onclick: () => {
                      const next = LP.applyDimensionCandidate(doc, cand);
                      commitMutation(next, L(`应用候选 ${cand.width}×${cand.height}`, `Apply ${cand.width}×${cand.height}`));
                    },
                  }, L("应用尺寸", "Apply")),
                ),
              ];
            }),
          ),
        ),
      );
    }

    // Salvage report
    if (repairSalvageReport) {
      const sr = repairSalvageReport;
      panel.append(
        el("p", null, el("span", { class: "min-badge" }, L(
          `Engine D 报告：恢复 ${sr.recoveredRows}/${sr.declaredRows} 行 · ${formatBytes(sr.bytesRecovered)} · 模式 ${sr.mode}`,
          `Engine D Report: ${sr.recoveredRows}/${sr.declaredRows} rows · ${formatBytes(sr.bytesRecovered)} · mode ${sr.mode}`,
        ))),
      );
    }

    // Embedded trailing PNGs (Engine H)
    if (repairEmbeddedPngs.length) {
      panel.append(
        el("fieldset", { "data-lp": "repair-embedded" },
          el("legend", null, L(`Engine H · 尾随内嵌 PNG (${repairEmbeddedPngs.length})`, `Engine H · Embedded Trailing PNGs (${repairEmbeddedPngs.length})`)),
          makeTable(
            ["#", L("体积", "Size"), L("分辨率", "Dims"), L("操作", "Actions")],
            repairEmbeddedPngs.map((pngBytes, idx) => {
              let dimsStr = "?";
              try {
                const p = LP.parsePngDocument(pngBytes).parseIhdr();
                if (p) dimsStr = `${p.width}×${p.height}`;
              } catch { /* ignore */ }
              const outName = `${fileName.replace(/\.png$/i, "")}-embedded-${idx + 1}.png`;
              return [
                String(idx + 1),
                formatBytes(pngBytes.length),
                dimsStr,
                el("div", { class: "min-row", style: { margin: "0" } },
                  el("button", { type: "button", onclick: () => downloadBytes(pngBytes, outName, "image/png") }, L("下载 PNG", "Download PNG")),
                  el("button", { type: "button", onclick: () => loadRawBytes(pngBytes, outName) }, L("在工作台打开", "Open in Studio")),
                ),
              ];
            }),
          ),
        ),
      );
    }
  };

  // -------------------- TAB 3: Deep Stego Forensics --------------------
  const renderForensicsTab = () => {
    const panel = tabPanels.get("forensics");
    panel.replaceChildren();
    if (!doc) return;

    const runDeepSearch = () => {
      try {
        deepSearchResult = LP.runDeepSearch(doc, getForensicDecoded());
        if (deepSearchResult.findings.length > 0) {
          activeStegoFinding = deepSearchResult.findings[0];
        } else {
          activeStegoFinding = null;
        }
      } catch (err) {
        deepSearchResult = {
          findings: [],
          scannedAxesZh: L("深搜执行失败：", "Deep search failed: ") + (err?.message || err),
          scannedAxesEn: "Deep search failed: " + (err?.message || err),
        };
      }
      renderForensicsTab();
    };

    const allFindings = deepSearchResult?.findings || [];
    const catCounts = new Map();
    for (const f of allFindings) catCounts.set(f.category, (catCounts.get(f.category) || 0) + 1);

    const catFilterSel = el("select", { "data-lp": "deep-search-filter" },
      el("option", { value: "all", selected: deepSearchCategory === "all" }, L(`全部类别 (${allFindings.length})`, `All Categories (${allFindings.length})`)),
      ...Object.values(LP.DEEP_SEARCH_CATEGORY_INFO).map((c) =>
        el("option", { value: c.id, selected: deepSearchCategory === c.id }, `${L(c.labelZh, c.labelEn)} (${catCounts.get(c.id) || 0})`),
      ),
    );
    catFilterSel.addEventListener("change", () => { deepSearchCategory = catFilterSel.value; renderForensicsTab(); });

    const tabSpotSel = el("select", null,
      ...Object.values(LP.STEGO_OVERLAY_VISUAL_MODE_INFO).map((info) =>
        el("option", { value: info.id, selected: spotlightMode === info.id }, L(info.labelZh, info.labelEn)),
      ),
    );
    tabSpotSel.addEventListener("change", () => {
      spotlightMode = tabSpotSel.value;
      if (overlayMode === "stegoSpotlight") renderCanvasStage();
    });

    panel.append(
      el("div", { class: "min-row" },
        el("button", { type: "button", "data-lp": "deep-search-run", onclick: runDeepSearch }, L("一键全量 6 类深度搜查", "Run 6-Axis Deep Search")),
        el("label", null, L("分类筛选：", "Filter: "), catFilterSel),
        el("label", null, L("聚光灯模式：", "Spotlight: "), tabSpotSel),
        el("button", {
          type: "button",
          "data-lp": "spotlight-clear",
          onclick: () => { overlayMode = "normal"; renderCanvasStage(); },
        }, L("关闭聚光灯", "Clear Spotlight")),
      ),
    );

    if (deepSearchResult) {
      panel.append(
        el("p", null, el("small", null, L(deepSearchResult.scannedAxesZh, deepSearchResult.scannedAxesEn))),
      );
      const visible = deepSearchCategory === "all"
        ? allFindings
        : allFindings.filter((f) => f.category === deepSearchCategory);

      const findingsHost = el("div", { "data-lp": "deep-findings" });
      if (!visible.length) {
        findingsHost.append(el("p", null, L("当前筛选条件下未命中隐写特征。", "No steganography findings matched the active filter.")));
      } else {
        for (const f of visible) {
          const catInfo = LP.getDeepSearchCategoryInfo(f.category);
          const isActive = activeStegoFinding && activeStegoFinding.id === f.id;
          const card = el("fieldset", { "data-lp-finding": String(f.id) },
            el("legend", null, `#${f.id} [${catInfo ? L(catInfo.labelZh, catInfo.labelEn) : f.category}] · ${Math.round(f.confidence)}% · ${L(f.headlineZh, f.headlineEn)}`),
            el("div", { class: "min-row" },
              el("strong", null, L("命中内容：", "Hit: ")),
              el("code", { "data-lp-finding-preview": String(f.id) }, f.previewText),
              f.copyText
                ? el("button", { type: "button", onclick: (e) => copyText(f.copyText, e.currentTarget) }, L("复制", "Copy"))
                : null,
              el("button", {
                type: "button",
                "data-lp-spotlight-finding": String(f.id),
                onclick: () => {
                  activeStegoFinding = f;
                  if (f.location || f.target?.type === "pixelRegion" || f.target?.type === "pixelBufferCarved") {
                    const wasChannel = overlayMode === "channel";
                    overlayMode = "stegoSpotlight";
                    if (wasChannel) refreshDecode();
                    renderCanvasStage();
                  } else if (f.target?.type === "chunkStructure" && f.target.chunkIndices?.length) {
                    const c = doc.chunks[f.target.chunkIndices[0]];
                    if (c) { selectedChunkId = c.id; renderChunkLocatorBar(); }
                  } else if (f.target?.type === "apngFlashFrames" && f.target.frameIndices?.length) {
                    apngCurrentIdx = f.target.frameIndices[0];
                  }
                  renderForensicsTab();
                },
              }, isActive ? L("★ 已激活定位与证明", "★ Active Spotlight & Proof") : L("画布聚光定位 + 查看证明", "Spotlight & Proof")),
              f.openablePngBytes
                ? el("button", {
                  type: "button",
                  onclick: () => downloadBytes(f.openablePngBytes, `carved-finding-${f.id}.png`, "image/png"),
                }, L("下载内嵌 PNG", "Download PNG"))
                : null,
              f.openablePngBytes
                ? el("button", {
                  type: "button",
                  onclick: () => loadRawBytes(f.openablePngBytes, `carved-finding-${f.id}.png`),
                }, L("在工作台打开 PNG", "Open PNG in Studio"))
                : null,
              f.carvedBytes
                ? el("button", {
                  type: "button",
                  onclick: () => downloadBytes(f.carvedBytes, `carved-finding-${f.id}.${f.carvedExtension || "bin"}`),
                }, L(`下载雕刻文件 (.${f.carvedExtension || "bin"})`, `Download (.${f.carvedExtension || "bin"})`))
                : null,
              f.location
                ? el("button", {
                  type: "button",
                  onclick: () => {
                    const cfg = LP.locationToCustomLsbConfig(f.location);
                    const chLetters = ["R", "G", "B", "A"];
                    const orderStr = cfg.channelOrder.slice(0, cfg.channelCount).map((i) => chLetters[i] || "R").join("");
                    lsbConfig = {
                      channelMasks: cfg.channelMasks,
                      channelOrder: orderStr || "RGB",
                      scanOrder: cfg.scanOrder,
                      msbFirst: cfg.msbFirst,
                      invert: cfg.invert,
                      byteOffset: cfg.byteOffset,
                      bitOffset: cfg.bitOffset,
                      maxBytes: cfg.maxBytes,
                    };
                    renderForensicsTab();
                  },
                }, L("同步到自定义 LSB 提取器", "Load into Custom LSB"))
                : null,
            ),
            el("p", { style: { margin: "0.2rem 0" } },
              el("strong", null, L("位置：", "Where: ")), L(f.whereZh, f.whereEn), " · ",
              el("strong", null, L("方法：", "Method: ")), L(f.methodZh, f.methodEn),
              isExpertMode ? [" · ", el("code", null, f.techSpec)] : null,
            ),
            el("p", { style: { margin: "0.2rem 0" } }, el("small", null, L(f.explainZh, f.explainEn))),
          );

          // Embedded ZIP entries if any
          if (f.zipEntries?.length) {
            card.append(
              el("div", { class: "min-row" },
                el("strong", null, L(`ZIP 内含文件 (${f.zipEntries.length})：`, `ZIP Entries (${f.zipEntries.length}):`)),
                ...f.zipEntries.map((ze) =>
                  el("button", { type: "button", onclick: () => downloadBytes(ze.data, ze.name) }, `${ze.name} (${formatBytes(ze.data.length)})`),
                ),
              ),
            );
          }

          // 8-Bit Pixel Binary Reconstruction Proof Table
          if (f.proofSteps?.length) {
            const proofDet = el("details", { open: isActive, "data-lp-proof": String(f.id) },
              el("summary", null, L(`8 位像素二进制还原证明步骤 (${f.proofSteps.length} 步)`, `8-Bit Pixel Binary Reconstruction Proof (${f.proofSteps.length} steps)`)),
              makeTable(
                [L("步骤", "Step"), L("采样像素与通道原始位", "Sampled Pixel Bits"), L("8 位二进制", "8-Bit Binary"), L("结果字节 / 字符", "Byte / Char"), L("说明", "Detail")],
                f.proofSteps.map((st) => {
                  const sampleText = st.bitSamples?.length
                    ? st.bitSamples.map((bs) => `(${bs.x},${bs.y}) ${L(bs.channelLabelZh, bs.channelLabelEn)}=${bs.rawValue}(${bs.rawBinary}) b[${bs.bitPositions.join(",")}]→${bs.extractedBits}`).join("; ")
                    : "—";
                  return [
                    L(st.titleZh, st.titleEn),
                    el("code", null, sampleText),
                    el("code", null, st.assembledBits || "—"),
                    el("code", null, `${st.resultByteHex || ""} ${st.resultChar || ""}`.trim()),
                    L(st.detailZh, st.detailEn),
                  ];
                }),
              ),
            );
            card.append(proofDet);
          }

          findingsHost.append(card);
        }
      }
      panel.append(findingsHost);
    }

    // Quick LSB preview & scanline filter summary
    const fDecForTab = getForensicDecoded() || decoded;
    if (fDecForTab?.image) {
      const quickLsb = LP.scanLsbStego(fDecForTab.image);
      const fltStats = LP.analyzeScanlineFilters(fDecForTab.rawFilters);
      panel.append(
        el("details", null,
          el("summary", null, L("快速通道 LSB 概览与行滤波统计", "Quick LSB Preview & Scanline Filter Stats")),
          makeTable(
            [L("通道", "Channel"), L("可打印占比", "Printable"), L("可疑", "Suspicious"), L("ASCII 预览", "ASCII Preview")],
            quickLsb.map((q) => [
              q.channelName,
              `${(q.printableRatio * 100).toFixed(1)}%`,
              q.suspicious ? L("⚠ 可疑", "⚠ Suspicious") : "—",
              el("code", null, q.asciiPreview),
            ]),
          ),
          el("p", null, L(
            `共 ${fltStats.totalRows} 扫描行 · 主导滤波：${LP.filterName(fltStats.dominantFilter)} · 分布 None=${fltStats.counts[0]}, Sub=${fltStats.counts[1]}, Up=${fltStats.counts[2]}, Avg=${fltStats.counts[3]}, Paeth=${fltStats.counts[4]}`,
            `${fltStats.totalRows} scanlines · Dominant: ${LP.filterName(fltStats.dominantFilter)} · None=${fltStats.counts[0]}, Sub=${fltStats.counts[1]}, Up=${fltStats.counts[2]}, Avg=${fltStats.counts[3]}, Paeth=${fltStats.counts[4]}`,
          )),
        ),
      );
    }

    // Custom LSB Extractor Form
    const chOrderSel = el("select", { "data-lp": "lsb-ch-order" },
      ...["RGB", "RGBA", "RBG", "GRB", "GBR", "BRG", "BGR", "R", "G", "B", "A"].map((o) =>
        el("option", { value: o, selected: lsbConfig.channelOrder === o }, o),
      ),
    );
    const scanOrderSel = el("select", { "data-lp": "lsb-scan-order" },
      ...Object.values(LP.ZSTEG_SCAN_ORDER_INFO).map((s) =>
        el("option", { value: s.id, selected: lsbConfig.scanOrder === s.id }, L(s.labelZh, s.labelEn)),
      ),
    );
    const packSel = el("select", { "data-lp": "lsb-pack" },
      el("option", { value: "msb", selected: lsbConfig.msbFirst }, "MSB First"),
      el("option", { value: "lsb", selected: !lsbConfig.msbFirst }, "LSB First"),
    );
    const invChk = el("input", { type: "checkbox", checked: lsbConfig.invert, "data-lp": "lsb-invert" });
    const byteOffInp = el("input", { type: "number", min: "0", value: String(lsbConfig.byteOffset), style: { width: "4.8rem" } });
    const bitOffInp = el("input", { type: "number", min: "0", max: "7", value: String(lsbConfig.bitOffset), style: { width: "4rem" } });
    const maxBytesInp = el("input", { type: "number", min: "16", max: "2097152", value: String(lsbConfig.maxBytes), style: { width: "6rem" } });

    const maskMatrix = el("div", { class: "min-steg-bitmatrix" });
    maskMatrix.append(el("strong", null, L("通道\\位", "Ch\\Bit")));
    for (let b = 7; b >= 0; b--) maskMatrix.append(el("strong", null, String(b)));
    const maskInputs = [[], [], [], []];
    const chLabels = ["R", "G", "B", "A"];
    for (let c = 0; c < 4; c++) {
      maskMatrix.append(el("strong", null, chLabels[c]));
      for (let b = 7; b >= 0; b--) {
        const cb = el("input", {
          type: "checkbox",
          checked: (lsbConfig.channelMasks[c] & (1 << b)) !== 0,
          "aria-label": `${chLabels[c]} bit ${b}`,
        });
        maskInputs[c][b] = cb;
        maskMatrix.append(el("label", null, cb));
      }
    }

    const customOutHost = el("div", { "data-lp": "lsb-custom-out" });
    const renderCustomLsbResult = () => {
      customOutHost.replaceChildren();
      if (!lastCustomLsbResult) return;
      const r = lastCustomLsbResult;
      customOutHost.append(
        el("p", null,
          el("strong", null, L(`已提取 ${r.bytes.length} 字节`, `Extracted ${r.bytes.length} bytes`)),
          r.detectedMagic ? [" · ", el("span", { class: "min-badge" }, r.detectedMagic)] : null,
        ),
        el("pre", null, `ASCII:\n${r.asciiPreview}\n\nHEX:\n${r.hexPreview}`),
      );
      if (r.zipEntries?.length) {
        customOutHost.append(
          el("div", { class: "min-row" },
            el("strong", null, "ZIP: "),
            ...r.zipEntries.map((ze) => el("button", { type: "button", onclick: () => downloadBytes(ze.data, ze.name) }, `${ze.name} (${formatBytes(ze.data.length)})`)),
          ),
        );
      }
    };
    renderCustomLsbResult();

    panel.append(
      el("fieldset", { "data-lp": "custom-lsb-form" },
        el("legend", null, L("自定义位掩码 LSB 提取器（兼容 6 种 Zsteg 扫描序）", "Custom Bit-Mask LSB Extractor (6 Scan Orders)")),
        maskMatrix,
        el("div", { class: "min-row" },
          el("label", null, L("通道顺序：", "Channels: "), chOrderSel),
          el("label", null, L("扫描序：", "Scan: "), scanOrderSel),
          el("label", null, L("位打包：", "Pack: "), packSel),
          el("label", null, invChk, " ", L("位取反", "Invert")),
          el("label", null, L("字节偏移：", "ByteOff: "), byteOffInp),
          el("label", null, L("位偏移：", "BitOff: "), bitOffInp),
          el("label", null, L("上限(B)：", "Max(B): "), maxBytesInp),
          el("button", {
            type: "button",
            "data-lp": "lsb-extract-run",
            onclick: () => {
              const rawImg = (getForensicDecoded() || decoded)?.image;
              if (!rawImg) return;
              const masks = [0, 0, 0, 0];
              for (let c = 0; c < 4; c++) {
                for (let b = 0; b < 8; b++) {
                  if (maskInputs[c][b].checked) masks[c] |= 1 << b;
                }
              }
              lsbConfig = {
                channelMasks: masks,
                channelOrder: chOrderSel.value,
                scanOrder: scanOrderSel.value,
                msbFirst: packSel.value === "msb",
                invert: invChk.checked,
                byteOffset: clampInt(byteOffInp.value, 0, 10000000, 0),
                bitOffset: clampInt(bitOffInp.value, 0, 7, 0),
                maxBytes: clampInt(maxBytesInp.value, 16, 2097152, 4096),
              };
              lastCustomLsbResult = LP.extractCustomLsb(rawImg, lsbConfig);
              renderCustomLsbResult();
            },
          }, L("执行提取", "Extract")),
          el("button", {
            type: "button",
            "data-lp": "lsb-extract-dl",
            onclick: () => {
              if (lastCustomLsbResult?.bytes?.length) {
                downloadBytes(lastCustomLsbResult.bytes, `${fileName.replace(/\.png$/i, "")}-custom-lsb.bin`);
              }
            },
          }, L("下载原始字节", "Download Bytes")),
        ),
        customOutHost,
      ),
    );
  };

  // -------------------- TAB 4: APNG Frame Studio --------------------
  const ensureApngDecoded = () => {
    if (apngFramesCache || apngFramesError) return;
    try {
      apngFramesCache = LP.decodeApngFrames(doc);
    } catch (err) {
      apngFramesError = String(err?.message || err);
    }
  };

  const renderApngTab = () => {
    const panel = tabPanels.get("apng");
    panel.replaceChildren();
    if (!doc) return;

    const apngInfo = LP.parseApngInfo(doc);
    if (!apngInfo || !apngInfo.frames.length) {
      stopApngPlayback();
      panel.append(
        el("p", null, L("当前图像不是 APNG 动图（缺少有效的 acTL / fcTL 动画块）。", "Current PNG is not an APNG animation (missing valid acTL / fcTL chunks).")),
        el("button", {
          type: "button",
          onclick: () => { sampleSel.value = "bouncing_apng"; loadSample("bouncing_apng"); },
        }, L("载入内置「弹跳光球 APNG」演练样本", "Load Built-in Bouncing Orb APNG Sample")),
      );
      return;
    }

    ensureApngDecoded();
    const frames = apngFramesCache || [];
    if (apngCurrentIdx >= apngInfo.frames.length) apngCurrentIdx = 0;

    const frameCanvas = el("canvas", {
      "data-lp": "apng-canvas",
      style: { display: "block", border: "1px solid", maxWidth: "100%" },
    });
    const frameStatus = el("output", { "data-lp": "apng-status" });
    const playBtn = el("button", { type: "button", "data-lp": "apng-play" }, apngPlaying ? L("暂停", "Pause") : L("播放", "Play"));

    const paintCurrentFrame = () => {
      const fMeta = apngInfo.frames[apngCurrentIdx];
      const fDec = frames[apngCurrentIdx];
      if (fDec?.image) drawRgbaToCanvas(frameCanvas, fDec.image, "fit");
      if (fMeta) {
        const dInfo = LP.getApngDisposeOpInfo(fMeta.disposeOp);
        const bInfo = LP.getApngBlendOpInfo(fMeta.blendOp);
        frameStatus.textContent = L(
          `第 ${apngCurrentIdx + 1} / ${apngInfo.frames.length} 帧 · ${fMeta.width}×${fMeta.height} @(${fMeta.xOffset},${fMeta.yOffset}) · 延迟 ${fMeta.delayMs}ms (${fMeta.delayNum}/${fMeta.delayDen || 100}s) · ${dInfo ? dInfo.labelZh : fMeta.disposeOp} / ${bInfo ? bInfo.labelZh : fMeta.blendOp}`,
          `Frame ${apngCurrentIdx + 1} / ${apngInfo.frames.length} · ${fMeta.width}×${fMeta.height} @(${fMeta.xOffset},${fMeta.yOffset}) · ${fMeta.delayMs}ms (${fMeta.delayNum}/${fMeta.delayDen || 100}s) · ${dInfo ? dInfo.labelEn : fMeta.disposeOp} / ${bInfo ? bInfo.labelEn : fMeta.blendOp}`,
        );
      }
    };

    const scheduleNextTick = () => {
      if (apngTimer) {
        clearTimeout(apngTimer);
        apngTimer = null;
      }
      if (!apngPlaying || !guardAlive() || activeTab !== "apng" || !frameCanvas.isConnected) {
        stopApngPlayback();
        return;
      }
      const delay = Math.max(20, apngInfo.frames[apngCurrentIdx]?.delayMs || 90);
      apngTimer = setTimeout(() => {
        apngTimer = null;
        if (!apngPlaying || !guardAlive() || activeTab !== "apng") {
          stopApngPlayback();
          return;
        }
        apngCurrentIdx = (apngCurrentIdx + 1) % apngInfo.frames.length;
        paintCurrentFrame();
        scheduleNextTick();
      }, delay);
    };

    playBtn.addEventListener("click", () => {
      if (apngPlaying) {
        stopApngPlayback();
        playBtn.textContent = L("播放", "Play");
      } else if (frames.length > 1) {
        apngPlaying = true;
        playBtn.textContent = L("暂停", "Pause");
        scheduleNextTick();
      }
    });

    const loopInp = el("input", { type: "number", min: "0", value: String(apngInfo.numPlays), "data-lp": "apng-loops", style: { width: "4.5rem" } });
    const curFrameMeta = apngInfo.frames[apngCurrentIdx];
    const delayNumInp = el("input", { type: "number", min: "0", max: "65535", value: String(curFrameMeta.delayNum), "data-lp": "apng-delay-num", style: { width: "4.8rem" } });
    const delayDenInp = el("input", { type: "number", min: "0", max: "65535", value: String(curFrameMeta.delayDen), "data-lp": "apng-delay-den", style: { width: "4.8rem" } });
    const disposeSel = el("select", { "data-lp": "apng-dispose" },
      ...Object.values(LP.APNG_DISPOSE_OP_INFO).map((o) =>
        el("option", { value: String(o.code), selected: curFrameMeta.disposeOp === o.code }, L(o.labelZh, o.labelEn)),
      ),
    );
    const blendSel = el("select", { "data-lp": "apng-blend" },
      ...Object.values(LP.APNG_BLEND_OP_INFO).map((o) =>
        el("option", { value: String(o.code), selected: curFrameMeta.blendOp === o.code }, L(o.labelZh, o.labelEn)),
      ),
    );

    panel.append(
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          "data-lp": "apng-prev",
          onclick: () => { stopApngPlayback(); apngCurrentIdx = (apngCurrentIdx - 1 + apngInfo.frames.length) % apngInfo.frames.length; renderApngTab(); },
        }, "← " + L("上一帧", "Prev")),
        playBtn,
        el("button", {
          type: "button",
          "data-lp": "apng-next",
          onclick: () => { stopApngPlayback(); apngCurrentIdx = (apngCurrentIdx + 1) % apngInfo.frames.length; renderApngTab(); },
        }, L("下一帧", "Next") + " →"),
        el("label", null, L("循环次数 (0=无限)：", "Loops (0=∞): "), loopInp),
        el("button", {
          type: "button",
          "data-lp": "apng-loops-apply",
          onclick: () => {
            const next = doc.clone();
            LP.updateLoopCount(next, clampInt(loopInp.value, 0, 0xffffffff, 0));
            commitMutation(next, L("修改 APNG 循环次数", "Update APNG loop count"));
          },
        }, L("保存循环", "Save Loops")),
        el("button", {
          type: "button",
          "data-lp": "apng-export-frame",
          onclick: () => {
            const fDec = frames[apngCurrentIdx];
            if (!fDec?.image) return;
            const singlePng = LP.buildPngDocumentFromRgba(fDec.image).toBytes();
            downloadBytes(singlePng, `${fileName.replace(/\.png$/i, "")}-frame-${apngCurrentIdx + 1}.png`, "image/png");
          },
        }, L("导出当前帧 PNG", "Export Frame PNG")),
      ),
      el("p", null, frameStatus),
      apngFramesError ? el("p", null, L("APNG 帧合成失败：", "APNG composite error: ") + apngFramesError) : el("div", { style: { overflow: "auto", maxWidth: "100%" } }, frameCanvas),
      el("fieldset", null,
        el("legend", null, L(`编辑第 ${apngCurrentIdx + 1} 帧参数`, `Edit Frame #${apngCurrentIdx + 1}`)),
        el("div", { class: "min-row" },
          el("label", null, L("延迟分子：", "delay_num: "), delayNumInp),
          el("label", null, L("延迟分母：", "delay_den: "), delayDenInp),
          el("button", {
            type: "button",
            "data-lp": "apng-delay-apply",
            onclick: () => {
              const next = doc.clone();
              LP.updateFrameDelay(next, apngCurrentIdx, clampInt(delayNumInp.value, 0, 65535, 90), clampInt(delayDenInp.value, 0, 65535, 1000));
              commitMutation(next, L(`修改帧 #${apngCurrentIdx + 1} 延迟`, `Update frame #${apngCurrentIdx + 1} delay`));
            },
          }, L("应用延迟", "Save Delay")),
          el("label", null, "Dispose: ", disposeSel),
          el("label", null, "Blend: ", blendSel),
          el("button", {
            type: "button",
            "data-lp": "apng-ops-apply",
            onclick: () => {
              const next = doc.clone();
              LP.updateFrameOps(next, apngCurrentIdx, Number(disposeSel.value), Number(blendSel.value));
              commitMutation(next, L(`修改帧 #${apngCurrentIdx + 1} 合成`, `Update frame #${apngCurrentIdx + 1} ops`));
            },
          }, L("应用合成方式", "Save Ops")),
        ),
      ),
    );

    paintCurrentFrame();

    // Frame table with reorder
    panel.append(
      makeTable(
        ["#", L("区域 (W×H @X,Y)", "Rect"), L("延迟", "Delay"), "Dispose / Blend", L("大小", "Payload"), L("操作", "Actions")],
        apngInfo.frames.map((fm, idx) => {
          const dInfo = LP.getApngDisposeOpInfo(fm.disposeOp);
          const bInfo = LP.getApngBlendOpInfo(fm.blendOp);
          return [
            idx === apngCurrentIdx ? el("strong", null, `▶ ${idx + 1}`) : String(idx + 1),
            `${fm.width}×${fm.height} @(${fm.xOffset},${fm.yOffset})`,
            `${fm.delayMs}ms (${fm.delayNum}/${fm.delayDen || 100})`,
            `${dInfo ? dInfo.key : fm.disposeOp} / ${bInfo ? bInfo.key : fm.blendOp}`,
            formatBytes(fm.payloadBytes),
            el("div", { class: "min-row", style: { margin: "0" } },
              el("button", {
                type: "button",
                "data-lp-apng-select": String(idx),
                onclick: () => { stopApngPlayback(); apngCurrentIdx = idx; renderApngTab(); },
              }, L("查看", "View")),
              el("button", {
                type: "button",
                disabled: idx === 0,
                onclick: () => {
                  const next = doc.clone();
                  LP.reorderApngFrames(next, idx, idx - 1);
                  apngCurrentIdx = idx - 1;
                  commitMutation(next, L(`帧 #${idx + 1} 前移`, `Move frame #${idx + 1} earlier`));
                },
              }, "↑"),
              el("button", {
                type: "button",
                disabled: idx === apngInfo.frames.length - 1,
                onclick: () => {
                  const next = doc.clone();
                  LP.reorderApngFrames(next, idx, idx + 1);
                  apngCurrentIdx = idx + 1;
                  commitMutation(next, L(`帧 #${idx + 1} 后移`, `Move frame #${idx + 1} later`));
                },
              }, "↓"),
              el("button", {
                type: "button",
                onclick: () => {
                  const fDec = frames[idx];
                  if (!fDec?.image) return;
                  downloadBytes(LP.buildPngDocumentFromRgba(fDec.image).toBytes(), `${fileName.replace(/\.png$/i, "")}-frame-${idx + 1}.png`, "image/png");
                },
              }, L("导出", "Export")),
            ),
          ];
        }),
      ),
    );

    // APNG Forensics & Offset Scatter Plot
    const apngForensics = LP.analyzeApngForensics(doc);
    const plotCanvas = el("canvas", {
      "data-lp": "apng-plot-canvas",
      hidden: !apngLastPlotRgba,
      style: { display: apngLastPlotRgba ? "block" : "none", border: "1px solid", maxWidth: "100%" },
    });
    if (apngLastPlotRgba) drawRgbaToCanvas(plotCanvas, apngLastPlotRgba, "fit");

    const dlPlotBtn = el("button", {
      type: "button",
      "data-lp": "apng-dl-plot",
      disabled: !apngLastPlotRgba,
      onclick: () => {
        if (!apngLastPlotRgba) return;
        const plotPng = LP.buildPngDocumentFromRgba(apngLastPlotRgba).toBytes();
        downloadBytes(plotPng, `${fileName.replace(/\.png$/i, "")}-offset-plot.png`, "image/png");
      },
    }, L("下载散点图 PNG", "Download Plot PNG"));

    const zoomPlotBtn = el("button", {
      type: "button",
      "data-lp": "apng-zoom-plot",
      disabled: !apngLastPlotRgba,
      onclick: () => {
        if (!apngLastPlotRgba) return;
        openModal(L("APNG 帧偏移散点图 (512×384)", "APNG Frame Offset Scatter Plot (512×384)"), (body) => {
          const modalCvs = el("canvas", { style: { display: "block", maxWidth: "100%", border: "1px solid" } });
          drawRgbaToCanvas(modalCvs, apngLastPlotRgba, "fit");
          body.append(modalCvs);
        });
      },
    }, L("弹窗放大预览", "Zoom in Dialog"));

    const forensicsFs = el("fieldset", { "data-lp": "apng-forensics" },
      el("legend", null, L("APNG 取证（闪现帧 / delay_num 隐写 / 帧偏移散点图）", "APNG Forensics (Flash Frames / Delay Stego / Offset Scatter Plot)")),
      apngForensics
        ? el("div", null,
          el("div", { class: "min-row" },
            el("span", { class: "min-badge" }, L(`中位帧延迟：${apngForensics.medianDelayMs}ms`, `Median Delay: ${apngForensics.medianDelayMs}ms`)),
            el("span", { class: "min-badge" }, L(`闪现帧：${apngForensics.outlierFlashFrames.length}`, `Flash Frames: ${apngForensics.outlierFlashFrames.length}`)),
            el("span", { class: "min-badge" }, L(`坐标变化：${apngForensics.hasVaryingOffsets ? "异常丰富" : "常规"}`, `Varying Offsets: ${apngForensics.hasVaryingOffsets ? "Yes" : "No"}`)),
            apngForensics.offsetBounds ? el("span", { class: "min-badge" }, `X[${apngForensics.offsetBounds.minX}..${apngForensics.offsetBounds.maxX}] Y[${apngForensics.offsetBounds.minY}..${apngForensics.offsetBounds.maxY}]`) : null,
          ),
          apngForensics.outlierFlashFrames.length
            ? el("div", { class: "min-row" },
              el("strong", null, L("跳转闪现帧：", "Jump to Flash Frame: ")),
              ...apngForensics.outlierFlashFrames.map((fl) =>
                el("button", {
                  type: "button",
                  onclick: () => { stopApngPlayback(); apngCurrentIdx = fl.frameIndex; renderApngTab(); },
                }, `#${fl.frameIndex + 1} (${fl.delayMs}ms)`),
              ),
            )
            : null,
          apngForensics.decodedDelayNumAscii
            ? el("p", null, el("strong", null, L("delay_num 隐写文本：", "Delay Stego Text: ")), el("code", null, apngForensics.decodedDelayNumAscii))
            : null,
          apngForensics.delayBinaryHint
            ? el("p", null, el("strong", null, L("延迟二值/摩斯隐写：", "Delay Binary/Morse: ")), el("code", null, apngForensics.delayBinaryHint))
            : null,
        )
        : null,
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          "data-lp": "apng-render-plot",
          onclick: () => {
            apngLastPlotRgba = LP.renderApngOffsetPlot(doc, 512, 384);
            plotCanvas.hidden = false;
            plotCanvas.style.display = "block";
            drawRgbaToCanvas(plotCanvas, apngLastPlotRgba, "fit");
            dlPlotBtn.disabled = false;
            zoomPlotBtn.disabled = false;
          },
        }, L("一键渲染帧偏移散点图", "Render Offset Scatter Plot")),
        zoomPlotBtn,
        dlPlotBtn,
      ),
      el("div", { style: { overflow: "auto", maxWidth: "100%" } }, plotCanvas),
    );

    panel.append(forensicsFs);
    if (apngPlaying) scheduleNextTick();
  };

  // -------------------- TAB 5: Palette & Color Lab --------------------
  const renderColorTab = () => {
    const panel = tabPanels.get("color");
    panel.replaceChildren();
    if (!doc) return;

    // 1. Transparent Pixel Highlight & tRNS Toggle
    const hlTransChk = el("input", {
      type: "checkbox",
      checked: Boolean(previewOpts.highlightTransparent),
      "data-lp": "color-hl-trans",
      onchange: () => {
        previewOpts = { ...previewOpts, highlightTransparent: hlTransChk.checked };
        refreshDecode();
        renderCanvasStage();
      },
    });
    const applyTrnsChk = el("input", {
      type: "checkbox",
      checked: previewOpts.applyTrns !== false,
      "data-lp": "color-apply-trns",
      onchange: () => {
        previewOpts = { ...previewOpts, applyTrns: applyTrnsChk.checked };
        refreshDecode();
        renderCanvasStage();
      },
    });
    let transCount = 0;
    const rawForTrans = getForensicDecoded() || decoded;
    if (rawForTrans?.image) {
      const mask = LP.createHighlightMaskForTransparent(rawForTrans.image);
      for (let i = 0; i < mask.length; i++) if (mask[i]) transCount++;
    }
    panel.append(
      el("div", { class: "min-row" },
        el("label", null, hlTransChk, " ", L(`高亮透明/半透明像素（共 ${transCount} 像素）`, `Highlight Transparent Pixels (${transCount} px)`)),
        el("label", null, applyTrnsChk, " ", L("画布应用 tRNS 透明块", "Apply tRNS Transparency")),
        previewOpts.highlightPaletteIndex !== null
          ? el("button", {
            type: "button",
            onclick: () => { previewOpts = { ...previewOpts, highlightPaletteIndex: null }; refreshDecode(); renderCanvasStage(); renderColorTab(); },
          }, L(`取消调色板 #${previewOpts.highlightPaletteIndex} 高亮`, `Clear PLTE #${previewOpts.highlightPaletteIndex} Highlight`))
          : null,
      ),
    );

    // 2. PLTE / tRNS Interactive Palette Table + Visual-Lossless Swap
    const palette = LP.readPalette(doc, decoded?.paletteIndices || null);
    const palFs = el("fieldset", { "data-lp": "palette-lab" },
      el("legend", null, L(`PLTE / tRNS 调色板实验室 (${palette.length} 色)`, `PLTE / tRNS Palette Lab (${palette.length} colors)`)),
    );

    if (palette.length === 0) {
      palFs.append(
        el("p", null, L("当前图片不包含 PLTE 索引调色板块。", "Current PNG has no PLTE indexed palette chunk.")),
        el("button", {
          type: "button",
          onclick: () => { sampleSel.value = "pixel_palette"; loadSample("pixel_palette"); },
        }, L("载入内置「16 色像素水晶猫」样本", "Load 16-Color Pixel Crystal Cat Sample")),
      );
    } else {
      const maxIdx = Math.max(0, palette.length - 1);
      const swapAInp = el("input", { type: "number", min: "0", max: String(maxIdx), value: String(Math.min(palSwapA, maxIdx)), "data-lp": "pal-swap-a", style: { width: "4.2rem" } });
      const swapBInp = el("input", { type: "number", min: "0", max: String(maxIdx), value: String(Math.min(palSwapB, maxIdx)), "data-lp": "pal-swap-b", style: { width: "4.2rem" } });
      const swapRemapChk = el("input", { type: "checkbox", checked: palSwapRemap, "data-lp": "pal-swap-remap" });
      const swapStatus = el("output", { "data-lp": "pal-swap-status" });

      palFs.append(
        el("div", { class: "min-row" },
          el("label", null, L("槽位 A：", "Slot A: "), swapAInp),
          el("label", null, L("槽位 B：", "Slot B: "), swapBInp),
          el("label", null, swapRemapChk, " ", L("视觉无损像素重映射", "Visual-Lossless Pixel Remap")),
          el("button", {
            type: "button",
            "data-lp": "pal-swap-run",
            onclick: () => {
              palSwapA = clampInt(swapAInp.value, 0, maxIdx, 0);
              palSwapB = clampInt(swapBInp.value, 0, maxIdx, 1);
              palSwapRemap = swapRemapChk.checked;
              try {
                const next = doc.clone();
                LP.swapPaletteEntries(next, palSwapA, palSwapB, palSwapRemap);
                commitMutation(next, L(`交换调色板 #${palSwapA}↔#${palSwapB}`, `Swap PLTE #${palSwapA}↔#${palSwapB}`));
              } catch (err) {
                swapStatus.textContent = L("交换失败：", "Swap failed: ") + (err?.message || err);
              }
            },
          }, L("交换槽位", "Swap Slots")),
          swapStatus,
        ),
        makeTable(
          ["#", L("颜色 (改色)", "Color"), "RGB / Hex", L("Alpha (tRNS)", "Alpha (tRNS)"), L("像素数", "Pixels"), L("高亮", "Highlight")],
          palette.map((entry) => {
            const hex = rgbToHex(entry.r, entry.g, entry.b);
            const colorInp = el("input", {
              type: "color",
              value: hex,
              "data-lp-pal-color": String(entry.index),
              onchange: () => {
                const rgb = hexToRgb(colorInp.value);
                const next = doc.clone();
                LP.setPaletteColor(next, entry.index, rgb);
                commitMutation(next, L(`改色 PLTE[${entry.index}]`, `Set PLTE[${entry.index}]`));
              },
            });
            const alphaNum = el("input", {
              type: "number",
              min: "0",
              max: "255",
              value: String(entry.alpha),
              "data-lp-pal-alpha": String(entry.index),
              style: { width: "4.2rem" },
              onchange: () => {
                const a = clampInt(alphaNum.value, 0, 255, entry.alpha);
                const next = doc.clone();
                LP.setPaletteAlpha(next, entry.index, a);
                commitMutation(next, L(`改透明 tRNS[${entry.index}]`, `Set tRNS[${entry.index}]`));
              },
            });
            const isHl = previewOpts.highlightPaletteIndex === entry.index;
            return [
              String(entry.index),
              colorInp,
              el("code", null, `${hex} (${entry.r},${entry.g},${entry.b})`),
              alphaNum,
              String(entry.pixelCount),
              el("button", {
                type: "button",
                "data-lp-pal-hl": String(entry.index),
                onclick: () => {
                  previewOpts = { ...previewOpts, highlightPaletteIndex: isHl ? null : entry.index };
                  refreshDecode();
                  renderCanvasStage();
                  renderColorTab();
                },
              }, isHl ? L("★ 取消高亮", "★ Unhighlight") : L("高亮像素", "Highlight")),
            ];
          }),
        ),
      );
    }
    panel.append(palFs);

    // 3. gAMA / sRGB / bKGD / pHYs / iCCP Editors
    const gammaVal = decoded?.gamma ?? 0.45455;
    const gammaInp = el("input", { type: "number", step: "0.01", min: "0.01", max: "10", value: gammaVal.toFixed(5), "data-lp": "color-gamma", style: { width: "6.5rem" } });
    const applyGammaChk = el("input", {
      type: "checkbox",
      checked: Boolean(previewOpts.applyGamma),
      onchange: () => { previewOpts = { ...previewOpts, applyGamma: applyGammaChk.checked }; refreshDecode(); renderCanvasStage(); },
    });

    const curSrgb = decoded?.hasSrgb;
    const srgbSel = el("select", { "data-lp": "color-srgb" },
      el("option", { value: "0", selected: curSrgb === 0 || curSrgb == null }, "0 · Perceptual"),
      el("option", { value: "1", selected: curSrgb === 1 }, "1 · Relative Colorimetric"),
      el("option", { value: "2", selected: curSrgb === 2 }, "2 · Saturation"),
      el("option", { value: "3", selected: curSrgb === 3 }, "3 · Absolute Colorimetric"),
    );

    const curBkgd = decoded?.bkgdRgb || [255, 255, 255];
    const bkgdColorInp = el("input", { type: "color", value: rgbToHex(curBkgd[0], curBkgd[1], curBkgd[2]), "data-lp": "color-bkgd" });
    const applyBkgdChk = el("input", {
      type: "checkbox",
      checked: Boolean(previewOpts.applyBkgd),
      onchange: () => { previewOpts = { ...previewOpts, applyBkgd: applyBkgdChk.checked }; refreshDecode(); renderCanvasStage(); },
    });

    const curPhys = decoded?.phys;
    const curDpiX = curPhys && curPhys.unit === 1 ? Math.round(curPhys.x * 0.0254) : 72;
    const curDpiY = curPhys && curPhys.unit === 1 ? Math.round(curPhys.y * 0.0254) : 72;
    const dpiXInp = el("input", { type: "number", min: "1", max: "24000", value: String(curDpiX), "data-lp": "color-dpi-x", style: { width: "5.2rem" } });
    const dpiYInp = el("input", { type: "number", min: "1", max: "24000", value: String(curDpiY), "data-lp": "color-dpi-y", style: { width: "5.2rem" } });

    const iccpInfo = LP.readIccpInfo(doc);

    panel.append(
      el("fieldset", null,
        el("legend", null, L("色彩与物理属性块 (gAMA / sRGB / bKGD / pHYs / iCCP)", "Color & Physical Chunks (gAMA / sRGB / bKGD / pHYs / iCCP)")),
        el("div", { class: "min-row" },
          el("strong", null, "gAMA:"),
          gammaInp,
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.setGamma(next, Number(gammaInp.value)); commitMutation(next, "Set gAMA"); } }, L("应用 gAMA", "Set gAMA")),
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.removeGamma(next); commitMutation(next, "Remove gAMA"); } }, L("移除 gAMA", "Remove")),
          el("label", null, applyGammaChk, " ", L("画布预览应用伽马", "Apply Gamma in Preview")),
        ),
        el("div", { class: "min-row" },
          el("strong", null, "sRGB:"),
          srgbSel,
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.setSrgb(next, Number(srgbSel.value)); commitMutation(next, "Set sRGB"); } }, L("应用 sRGB", "Set sRGB")),
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.removeSrgb(next); commitMutation(next, "Remove sRGB"); } }, L("移除 sRGB", "Remove")),
        ),
        el("div", { class: "min-row" },
          el("strong", null, "bKGD:"),
          bkgdColorInp,
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.setBkgdRgb(next, hexToRgb(bkgdColorInp.value)); commitMutation(next, "Set bKGD"); } }, L("应用 bKGD", "Set bKGD")),
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.removeBkgd(next); commitMutation(next, "Remove bKGD"); } }, L("移除 bKGD", "Remove")),
          el("label", null, applyBkgdChk, " ", L("画布模拟 bKGD 衬底", "Composite bKGD in Preview")),
        ),
        el("div", { class: "min-row" },
          el("strong", null, "pHYs (DPI):"),
          el("label", null, "X: ", dpiXInp),
          el("label", null, "Y: ", dpiYInp),
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.setPhysDpi(next, Number(dpiXInp.value), Number(dpiYInp.value)); commitMutation(next, "Set pHYs DPI"); } }, L("应用 DPI", "Set DPI")),
          el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.removePhys(next); commitMutation(next, "Remove pHYs"); } }, L("移除 pHYs", "Remove")),
          curPhys ? el("small", null, `raw: ${curPhys.x}×${curPhys.y} (unit=${curPhys.unit})`) : null,
        ),
        el("div", { class: "min-row" },
          el("strong", null, "iCCP:"),
          iccpInfo
            ? [
              el("span", { class: "min-badge" }, `${iccpInfo.name} (${formatBytes(iccpInfo.compressedSize)} → ${formatBytes(iccpInfo.decompressedSize)})`),
              el("button", { type: "button", onclick: () => { const next = doc.clone(); LP.removeIccp(next); commitMutation(next, "Remove iCCP"); } }, L("移除 iCCP", "Remove iCCP")),
            ]
            : el("small", null, L("未包含 iCCP 配置文件块。", "No embedded iCCP profile chunk.")),
        ),
      ),
    );
  };

  // -------------------- TAB 6: Metadata, AI Prompts & Privacy --------------------
  const renderMetadataTab = () => {
    const panel = tabPanels.get("metadata");
    panel.replaceChildren();
    if (!doc) return;

    // 1. Privacy Audit & One-Click Scrubber
    const privReport = LP.scanPrivacyReport(doc, { includePhys: privStripPhys, includeIccp: privStripIccp });
    const keepAiChk = el("input", { type: "checkbox", checked: privKeepAi, "data-lp": "priv-keep-ai", onchange: () => { privKeepAi = keepAiChk.checked; } });
    const stripTrailChk = el("input", { type: "checkbox", checked: privStripTrailing, "data-lp": "priv-strip-trailing", onchange: () => { privStripTrailing = stripTrailChk.checked; } });
    const stripPhysChk = el("input", { type: "checkbox", checked: privStripPhys, "data-lp": "priv-strip-phys", onchange: () => { privStripPhys = stripPhysChk.checked; renderMetadataTab(); } });
    const stripIccpChk = el("input", { type: "checkbox", checked: privStripIccp, "data-lp": "priv-strip-iccp", onchange: () => { privStripIccp = stripIccpChk.checked; renderMetadataTab(); } });

    panel.append(
      el("fieldset", { "data-lp": "privacy-section" },
        el("legend", null, L(`隐私风险审计与一键脱敏 — ${privReport.riskInfo.labelZh}`, `Privacy Audit & Scrub — ${privReport.riskInfo.labelEn}`)),
        el("div", { class: "min-row" },
          el("span", { class: "min-badge", "data-lp": "priv-risk-badge" }, L(privReport.riskInfo.labelZh, privReport.riskInfo.labelEn)),
          el("span", { class: "min-badge" }, L(`风险项：${privReport.items.length}`, `Items: ${privReport.items.length}`)),
          el("span", { class: "min-badge" }, L(`可清理：${formatBytes(privReport.removableBytes)}`, `Removable: ${formatBytes(privReport.removableBytes)}`)),
        ),
        el("div", { class: "min-row" },
          el("label", null, keepAiChk, " ", L("保留 AI 提示词", "Keep AI Info")),
          el("label", null, stripTrailChk, " ", L("清理尾部数据", "Strip Trailing")),
          el("label", null, stripPhysChk, " ", L("清理 pHYs", "Strip pHYs")),
          el("label", null, stripIccpChk, " ", L("清理 iCCP", "Strip iCCP")),
          el("button", {
            type: "button",
            "data-lp": "priv-scrub",
            onclick: () => {
              const res = LP.stripPrivacyMetadata(doc, {
                keepAiInfo: privKeepAi,
                stripTrailing: privStripTrailing,
                stripPhys: privStripPhys,
                stripIccp: privStripIccp,
              });
              privFeedbackMsg = L(
                `脱敏完成：移除 ${res.removedCount} 个元数据块，减少 ${formatBytes(res.savedBytes)}。`,
                `Scrubbed ${res.removedCount} metadata chunk(s), saved ${formatBytes(res.savedBytes)}.`,
              );
              commitMutation(res.document, L("一键隐私脱敏", "Privacy Scrub"));
            },
          }, L("一键隐私脱敏", "One-Click Privacy Scrub")),
        ),
        privFeedbackMsg ? el("p", null, el("output", { "data-lp": "priv-status" }, privFeedbackMsg)) : null,
        privReport.items.length
          ? makeTable(
            [L("风险", "Risk"), L("类别", "Category"), L("块类型", "Chunk"), L("体积", "Size"), L("详情", "Summary")],
            privReport.items.map((it) => [
              el("span", { class: "min-badge" }, it.risk.toUpperCase()),
              it.category,
              el("code", null, it.chunkType || "EOF"),
              formatBytes(it.byteSize),
              L(it.summaryZh, it.summaryEn),
            ]),
          )
          : el("p", null, L("✓ 未发现敏感元数据残留。", "✓ No privacy-sensitive metadata detected.")),
      ),
    );

    // 2. AI Generation Info Card (SD + ComfyUI + NovelAI + Midjourney)
    const aiInfo = LP.extractAiInfo(doc);
    const sdPosTa = el("textarea", {
      rows: "3",
      "data-lp": "ai-pos-prompt",
      placeholder: L("正向提示词 (Positive Prompt)...", "Positive prompt..."),
      value: aiInfo?.positivePrompt || "",
    });
    const sdNegTa = el("textarea", {
      rows: "2",
      "data-lp": "ai-neg-prompt",
      placeholder: L("反向提示词 (Negative Prompt)...", "Negative prompt..."),
      value: aiInfo?.negativePrompt || "",
    });

    const aiFs = el("fieldset", { "data-lp": "ai-section" },
      el("legend", null, L("AI 绘图生成信息 (SD / ComfyUI / NovelAI / Midjourney)", "AI Generation Metadata (SD / ComfyUI / NovelAI / Midjourney)")),
    );
    if (aiInfo) {
      const badges = [
        el("span", { class: "min-badge", "data-lp": "ai-source" }, aiInfo.sourceLabel),
        ...(aiInfo.sourcesDetected || []).map((s) => el("span", { class: "min-badge" }, LP.getAiSourceLabel(s))),
        aiInfo.model ? el("span", { class: "min-badge" }, `Model: ${aiInfo.model}`) : null,
        aiInfo.sampler ? el("span", { class: "min-badge" }, `Sampler: ${aiInfo.sampler}`) : null,
        aiInfo.steps ? el("span", { class: "min-badge" }, `Steps: ${aiInfo.steps}`) : null,
        aiInfo.cfgScale ? el("span", { class: "min-badge" }, `CFG: ${aiInfo.cfgScale}`) : null,
        aiInfo.seed ? el("span", { class: "min-badge" }, `Seed: ${aiInfo.seed}`) : null,
        aiInfo.size ? el("span", { class: "min-badge" }, `Size: ${aiInfo.size}`) : null,
        aiInfo.midjourneyJobId ? el("span", { class: "min-badge" }, `Job: ${aiInfo.midjourneyJobId}`) : null,
      ].filter(Boolean);
      aiFs.append(el("div", { class: "min-row" }, ...badges));
    } else {
      aiFs.append(el("p", null, el("small", null, L("未检测到现有 AI 参数块；你仍可在下方直接编辑并写回 Stable Diffusion parameters 块。", "No AI metadata detected; you can still write SD parameters below."))));
    }

    aiFs.append(
      el("div", { class: "min-field" }, el("label", null, L("正向提示词 (Positive Prompt)", "Positive Prompt")), sdPosTa),
      el("div", { class: "min-field" }, el("label", null, L("反向提示词 (Negative Prompt)", "Negative Prompt")), sdNegTa),
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          "data-lp": "ai-save-sd",
          onclick: () => {
            const next = doc.clone();
            LP.updateSdPrompt(next, sdPosTa.value, sdNegTa.value);
            privFeedbackMsg = L("已更新 Stable Diffusion parameters 提示词块。", "Updated Stable Diffusion parameters chunk.");
            commitMutation(next, L("更新 SD 提示词", "Update SD Prompt"));
          },
        }, L("写回 SD parameters 块", "Save SD Prompt")),
        aiInfo?.positivePrompt ? el("button", { type: "button", onclick: (e) => copyText(aiInfo.positivePrompt, e.currentTarget) }, L("复制正向词", "Copy Positive")) : null,
      ),
    );

    if (aiInfo?.comfyPromptJson) {
      aiFs.append(
        el("details", null,
          el("summary", null, "ComfyUI Prompt JSON"),
          el("button", { type: "button", onclick: (e) => copyText(aiInfo.comfyPromptJson, e.currentTarget) }, L("复制 JSON", "Copy JSON")),
          el("pre", null, aiInfo.comfyPromptJson),
        ),
      );
    }
    if (aiInfo?.comfyWorkflowJson) {
      aiFs.append(
        el("details", null,
          el("summary", null, "ComfyUI Workflow JSON"),
          el("button", { type: "button", onclick: (e) => copyText(aiInfo.comfyWorkflowJson, e.currentTarget) }, L("复制 JSON", "Copy JSON")),
          el("pre", null, aiInfo.comfyWorkflowJson),
        ),
      );
    }
    if (aiInfo?.novelaiDescription || aiInfo?.novelaiComment) {
      aiFs.append(
        el("details", null,
          el("summary", null, "NovelAI Metadata"),
          el("pre", null, [aiInfo.novelaiDescription, aiInfo.novelaiComment].filter(Boolean).join("\n\n")),
        ),
      );
    }
    panel.append(aiFs);

    // 3. Text Entries Editor (tEXt / zTXt / iTXt)
    const textEntries = LP.extractTextEntries(doc);
    const textFs = el("fieldset", { "data-lp": "text-entries" },
      el("legend", null, L(`文本块管理 tEXt / zTXt / iTXt (${textEntries.length})`, `Text Chunks tEXt / zTXt / iTXt (${textEntries.length})`)),
    );
    if (textEntries.length) {
      textFs.append(
        makeTable(
          [L("类型", "Type"), L("关键词", "Keyword"), L("内容", "Text"), L("操作", "Actions")],
          textEntries.map((entry) => {
            const kwInp = el("input", { type: "text", value: entry.keyword, style: { width: "9rem", maxWidth: "100%" } });
            const txtTa = el("textarea", { rows: "2", value: entry.text, style: { minHeight: "3.2rem" } });
            return [
              el("code", null, `${entry.chunkType}${entry.compressed ? " (z)" : ""}`),
              kwInp,
              txtTa,
              el("div", { class: "min-row", style: { margin: "0" } },
                el("button", {
                  type: "button",
                  onclick: () => {
                    const next = doc.clone();
                    LP.updateTextEntry(next, entry.chunkId, kwInp.value, txtTa.value);
                    commitMutation(next, L(`修改文本块 ${kwInp.value}`, `Edit text ${kwInp.value}`));
                  },
                }, L("保存", "Save")),
                el("button", {
                  type: "button",
                  onclick: () => {
                    const next = doc.clone();
                    next.removeChunk(entry.chunkId);
                    commitMutation(next, L(`删除文本块 ${entry.keyword}`, `Delete text ${entry.keyword}`));
                  },
                }, L("删除", "Del")),
              ),
            ];
          }),
        ),
      );
    }
    const newTypeSel = el("select", null,
      el("option", { value: "tEXt" }, "tEXt"),
      el("option", { value: "zTXt" }, "zTXt"),
      el("option", { value: "iTXt" }, "iTXt (UTF-8)"),
    );
    const newKwInp = el("input", { type: "text", placeholder: "Comment", value: "Comment", style: { width: "9rem" } });
    const newTxtInp = el("input", { type: "text", placeholder: L("文本内容...", "Text value..."), style: { minWidth: "14rem", maxWidth: "100%" } });
    const newItxtComp = el("input", { type: "checkbox" });
    textFs.append(
      el("div", { class: "min-row" },
        newTypeSel,
        el("label", null, L("键：", "Key: "), newKwInp),
        el("label", null, L("值：", "Value: "), newTxtInp),
        el("label", null, newItxtComp, " ", L("iTXt 压缩", "Compress iTXt")),
        el("button", {
          type: "button",
          "data-lp": "meta-add-text",
          onclick: () => {
            const next = doc.clone();
            const t = newTypeSel.value;
            const ch = t === "zTXt"
              ? LP.makeZtxtChunk(next, newKwInp.value, newTxtInp.value)
              : t === "iTXt"
                ? LP.makeItxtChunk(next, newKwInp.value, newTxtInp.value, newItxtComp.checked)
                : LP.makeTextChunk(next, newKwInp.value, newTxtInp.value);
            const iendIdx = next.chunks.findIndex((c) => c.type === "IEND");
            next.chunks.splice(iendIdx >= 0 ? iendIdx : next.chunks.length, 0, ch);
            commitMutation(next, L(`新增 ${t} 块`, `Add ${t} chunk`));
          },
        }, L("添加文本块", "Add Text Chunk")),
      ),
    );
    panel.append(textFs);

    // 4. tIME Timestamp Editor
    const tm = LP.parseTimeChunk(doc);
    const now = new Date();
    const yInp = el("input", { type: "number", value: String(tm ? tm.year : now.getUTCFullYear()), style: { width: "4.6rem" } });
    const moInp = el("input", { type: "number", min: "1", max: "12", value: String(tm ? tm.month : now.getUTCMonth() + 1), style: { width: "3.4rem" } });
    const dInp = el("input", { type: "number", min: "1", max: "31", value: String(tm ? tm.day : now.getUTCDate()), style: { width: "3.4rem" } });
    const hInp = el("input", { type: "number", min: "0", max: "23", value: String(tm ? tm.hour : now.getUTCHours()), style: { width: "3.4rem" } });
    const miInp = el("input", { type: "number", min: "0", max: "59", value: String(tm ? tm.minute : now.getUTCMinutes()), style: { width: "3.4rem" } });
    const sInp = el("input", { type: "number", min: "0", max: "60", value: String(tm ? tm.second : now.getUTCSeconds()), style: { width: "3.4rem" } });

    panel.append(
      el("fieldset", null,
        el("legend", null, L(`tIME 修改时间（${tm ? tm.iso : "未设置"}）`, `tIME Timestamp (${tm ? tm.iso : "None"})`)),
        el("div", { class: "min-row" },
          el("label", null, L("年", "Y"), yInp),
          el("label", null, L("月", "M"), moInp),
          el("label", null, L("日", "D"), dInp),
          el("label", null, L("时", "h"), hInp),
          el("label", null, L("分", "m"), miInp),
          el("label", null, L("秒", "s"), sInp),
          el("button", {
            type: "button",
            "data-lp": "meta-set-time",
            onclick: () => {
              const next = doc.clone();
              LP.setTimeChunk(next, Number(yInp.value), Number(moInp.value), Number(dInp.value), Number(hInp.value), Number(miInp.value), Number(sInp.value));
              commitMutation(next, L("设置 tIME", "Set tIME"));
            },
          }, L("写入 tIME", "Save tIME")),
          tm
            ? el("button", {
              type: "button",
              "data-lp": "meta-del-time",
              onclick: () => { const next = doc.clone(); next.removeChunk(tm.chunkId); commitMutation(next, L("删除 tIME", "Remove tIME")); },
            }, L("删除 tIME", "Remove tIME"))
            : null,
        ),
      ),
    );

    // 5. eXIf Viewer
    const exif = LP.parseExifInfo(doc);
    panel.append(
      el("fieldset", null,
        el("legend", null, L("eXIf 拍摄与设备元数据", "eXIf Camera & Device Metadata")),
        exif
          ? el("div", null,
            el("div", { class: "min-row" },
              el("span", { class: "min-badge" }, exif.byteOrder),
              el("span", { class: "min-badge" }, formatBytes(exif.rawLen)),
              exif.hasGps ? el("span", { class: "min-badge" }, L("⚠ 含 GPS 定位", "⚠ Contains GPS")) : null,
              el("button", {
                type: "button",
                "data-lp": "meta-del-exif",
                onclick: () => { const next = doc.clone(); next.removeChunk(exif.chunkId); commitMutation(next, L("删除 eXIf", "Remove eXIf")); },
              }, L("删除 eXIf 块", "Remove eXIf")),
            ),
            exif.tags.length
              ? makeTable(
                ["Tag ID", L("字段名", "Tag Name"), L("值", "Value")],
                exif.tags.map((t) => [el("code", null, "0x" + t.tagId.toString(16).toUpperCase().padStart(4, "0")), t.name, t.value]),
              )
              : el("p", null, L("未解析到标准 EXIF 标签。", "No standard EXIF tags parsed.")),
          )
          : el("p", null, el("small", null, L("当前图像未包含 eXIf 块。", "No eXIf chunk present."))),
      ),
    );
  };

  // -------------------- TAB 7: Lossless Optimizer --------------------
  const renderOptimizeTab = () => {
    const panel = tabPanels.get("optimize");
    panel.replaceChildren();
    if (!doc) return;

    const bd = LP.analyzeSizeBreakdown(doc);
    const est = LP.estimateOptimizationPreview(doc);
    const total = Math.max(1, bd.totalBytes);

    const breakdownItems = [
      [L("PNG 文件签名", "PNG Signature"), bd.signatureBytes],
      [L("压缩像素数据 (IDAT)", "Pixel Data (IDAT)"), bd.pixelDataBytes],
      [L("调色板 (PLTE)", "Palette (PLTE)"), bd.paletteBytes],
      [L("色彩配置 (iCCP/sRGB/gAMA 等)", "Color Profiles"), bd.colorProfileBytes],
      [L("文本与元数据 (tEXt/eXIf/tIME)", "Metadata"), bd.metadataBytes],
      [L("APNG 动画块 (acTL/fcTL/fdAT)", "APNG Animation"), bd.animationBytes],
      [L("其他辅助块 (pHYs/bKGD/tRNS 等)", "Other Ancillary"), bd.ancillaryOtherBytes],
      [L("IEND 尾部数据", "Trailing EOF Data"), bd.trailingBytes],
      [L("块头与 CRC 封装开销 (12B/块)", "Chunk Overhead (12B/chunk)"), bd.chunkOverheadBytes],
    ];

    const mkOptChk = (key, zh, en) => {
      const cb = el("input", {
        type: "checkbox",
        checked: Boolean(optOptions[key]),
        "data-lp": `opt-${key}`,
        onchange: () => { optOptions = { ...optOptions, [key]: cb.checked }; },
      });
      return el("label", null, cb, " ", L(zh, en));
    };

    const levelRange = el("input", {
      type: "range",
      min: "1",
      max: "9",
      value: String(optOptions.compressionLevel),
      "data-lp": "opt-level",
    });
    const levelValOut = el("output", null, String(optOptions.compressionLevel));
    levelRange.addEventListener("input", () => {
      optOptions = { ...optOptions, compressionLevel: clampInt(levelRange.value, 1, 9, 6) };
      levelValOut.textContent = String(optOptions.compressionLevel);
    });

    panel.append(
      el("fieldset", null,
        el("legend", null, L(`9 项文件体积构成明细（总计 ${formatBytes(bd.totalBytes)} / ${bd.totalBytes} B）`, `9-Category Size Breakdown (Total ${formatBytes(bd.totalBytes)} / ${bd.totalBytes} B)`)),
        makeTable(
          [L("构成项", "Category"), L("字节数", "Bytes"), L("占比", "Share"), L("分布", "Meter")],
          breakdownItems.map(([label, bytes]) => [
            label,
            `${formatBytes(bytes)} (${bytes} B)`,
            `${((bytes * 100) / total).toFixed(1)}%`,
            el("meter", { min: "0", max: String(total), value: String(bytes), style: { width: "100%", minWidth: "6rem" } }),
          ]),
        ),
        el("p", null, el("small", null, L(
          `快速预估：至少可省 ${formatBytes(est.estimatedMinSavedBytes)}（元数据 ${formatBytes(est.removableMetadataBytes)} + 尾部 ${formatBytes(est.removableTrailingBytes)} + IDAT 块头 ${formatBytes(est.idatOverheadBytes)}）· IDAT 块数 ${est.idatChunkCount}${est.isApng ? " · APNG" : ""}${est.isInterlaced ? " · Adam7" : ""}`,
          `Quick Estimate: min savings ${formatBytes(est.estimatedMinSavedBytes)} (metadata ${formatBytes(est.removableMetadataBytes)} + trailing ${formatBytes(est.removableTrailingBytes)} + IDAT overhead ${formatBytes(est.idatOverheadBytes)}) · IDAT chunks: ${est.idatChunkCount}`,
        ))),
      ),
      el("fieldset", null,
        el("legend", null, L("无损压缩选项（100% 像素一致）", "100% Lossless Optimization Options")),
        el("div", { class: "min-row" },
          mkOptChk("stripMetadata", "移除元数据", "Strip Metadata"),
          mkOptChk("stripTrailing", "移除尾部数据", "Strip Trailing"),
          mkOptChk("stripColorProfiles", "移除色彩配置", "Strip Color Profiles"),
          mkOptChk("mergeIdat", "合并多段 IDAT", "Merge IDAT"),
          mkOptChk("recompressIdat", "重压缩 IDAT", "Recompress IDAT"),
          mkOptChk("tryAllFilters", "尝试全部 5 滤波 + Adaptive", "Try All 5 Filters + Adaptive"),
          el("label", null, L("压缩级别：", "Level: "), levelRange, " ", levelValOut),
        ),
        el("div", { class: "min-row" },
          el("button", {
            type: "button",
            "data-lp": "opt-run",
            onclick: () => {
              try {
                lastOptResult = LP.optimizePng(doc, optOptions);
                renderOptimizeTab();
              } catch (err) {
                lastOptResult = { error: String(err?.message || err) };
                renderOptimizeTab();
              }
            },
          }, L("执行无损优化", "Run Lossless Optimize")),
        ),
      ),
    );

    if (lastOptResult) {
      if (lastOptResult.error) {
        panel.append(el("p", null, L("优化失败：", "Optimize failed: ") + lastOptResult.error));
      } else {
        const r = lastOptResult;
        const pct = r.originalBytes > 0 ? ((r.savedBytes * 100) / r.originalBytes).toFixed(2) : "0.00";
        panel.append(
          el("fieldset", { "data-lp": "opt-result" },
            el("legend", null, L("无损优化结果对比", "Lossless Optimization Result")),
            el("div", { class: "min-row" },
              el("span", { class: "min-badge" }, L(`原体积：${formatBytes(r.originalBytes)} (${r.originalBytes} B)`, `Original: ${formatBytes(r.originalBytes)} (${r.originalBytes} B)`)),
              el("span", { class: "min-badge" }, L(`优化后：${formatBytes(r.optimizedBytes)} (${r.optimizedBytes} B)`, `Optimized: ${formatBytes(r.optimizedBytes)} (${r.optimizedBytes} B)`)),
              el("span", { class: "min-badge" }, L(`节省：${formatBytes(r.savedBytes)} (${pct}%)`, `Saved: ${formatBytes(r.savedBytes)} (${pct}%)`)),
              el("span", { class: "min-badge" }, L(`最佳滤波：${r.chosenFilter}`, `Best Filter: ${r.chosenFilter}`)),
              el("span", { class: "min-badge" }, L(`移除块：${r.removedChunks}`, `Removed Chunks: ${r.removedChunks}`)),
            ),
            el("div", { class: "min-row" },
              el("button", {
                type: "button",
                "data-lp": "opt-apply",
                onclick: () => {
                  const applied = r.optimizedDoc.clone();
                  commitMutation(applied, L(`应用无损优化 (-${pct}%)`, `Apply Optimize (-${pct}%)`), { clearOpt: false });
                },
              }, L("应用优化结果到当前文档", "Apply to Document")),
              el("button", {
                type: "button",
                "data-lp": "opt-dl",
                onclick: () => downloadBytes(r.optimizedDoc.toBytes(), `${fileName.replace(/\.png$/i, "")}-optimized.png`, "image/png"),
              }, L("直接下载优化 PNG", "Download Optimized PNG")),
            ),
          ),
        );
      }
    }
  };

  const renderActiveTab = () => {
    if (activeTab !== "apng") stopApngPlayback();
    if (activeTab === "chunks") renderChunksTab();
    else if (activeTab === "repair") renderRepairTab();
    else if (activeTab === "forensics") renderForensicsTab();
    else if (activeTab === "apng") renderApngTab();
    else if (activeTab === "color") renderColorTab();
    else if (activeTab === "metadata") renderMetadataTab();
    else if (activeTab === "optimize") renderOptimizeTab();
  };

  const syncTabs = () => {
    tabBar.replaceChildren(
      ...tabDefs.map((t) =>
        el("button", {
          type: "button",
          role: "tab",
          "data-lp-tab": t.id,
          "aria-selected": String(activeTab === t.id),
          onclick: () => {
            activeTab = t.id;
            syncTabs();
          },
        }, t.label),
      ),
    );
    for (const [id, p] of tabPanels.entries()) {
      p.hidden = id !== activeTab;
    }
    renderActiveTab();
  };

  const renderAll = () => {
    syncHeaderBar();
    renderCanvasStage();
    renderChunkLocatorBar();
    syncTabs();
  };

  // ==================== Drag-and-Drop, Paste & Undo/Redo Shortcuts ====================
  root.addEventListener("dragover", (e) => { e.preventDefault(); });
  root.addEventListener("drop", async (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    e.preventDefault();
    try {
      const bytes = await fileBlobToPngBytes(f, LP);
      loadRawBytes(bytes, f.name);
    } catch (err) {
      statusOut.textContent = L("拖放载入失败：", "Drop failed: ") + (err?.message || err);
    }
  });

  const onPaste = async (e) => {
    if (!guardAlive()) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (!blob) continue;
        e.preventDefault();
        try {
          const bytes = await fileBlobToPngBytes(blob, LP);
          loadRawBytes(bytes, blob.name || "pasted.png");
        } catch (err) {
          statusOut.textContent = L("粘贴图像失败：", "Paste failed: ") + (err?.message || err);
        }
        return;
      }
    }
  };
  document.addEventListener("paste", onPaste);
  cleanups.push(() => document.removeEventListener("paste", onPaste));

  const onKeyDown = (e) => {
    if (!guardAlive()) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        if (undoStack.length) { e.preventDefault(); doUndo(); }
      } else if (k === "y" || (k === "z" && e.shiftKey)) {
        if (redoStack.length) { e.preventDefault(); doRedo(); }
      }
    }
  };
  document.addEventListener("keydown", onKeyDown);
  cleanups.push(() => document.removeEventListener("keydown", onKeyDown));

  // ==================== Assemble Root & Mount EDU Card ====================
  const eduHost = el("div", { "data-lp": "edu-host" });
  root.append(
    el("header", { class: "min-op-header" },
      el("div", { class: "min-op-title-row" },
        el("h1", null, L("LovelyPNG · PNG 积木工坊与取证修复工作台", "LovelyPNG · PNG Chunk Studio, Repair & Forensics")),
        el("code", null, "lovelyPng"),
      ),
      el("small", null, L("纯原生浏览器控件 · 本地离线零外发 · 启发自 LovelyPNG (MIT)", "Pure Native Controls · Offline Local-Only · Inspired by LovelyPNG (MIT)")),
    ),
    topCard,
    canvasCard,
    tabBar,
    ...tabDefs.map((t) => tabPanels.get(t.id)),
    eduHost,
  );

  host.replaceChildren(root);

  if (op && op.id && typeof renderEduCard === "function") {
    renderEduCard(eduHost, op.id, (example) => {
      const candidate = example?.sample || example?.input;
      if (typeof candidate === "string" && samplePresets.some((p) => p.id === candidate)) {
        sampleSel.value = candidate;
        loadSample(candidate);
      }
    }).catch(() => { /* optional */ });
  }

  // Consume any pending PNG sent from Universal Inspector or load starter sample
  const pending = engine.views.special.takePendingLovelyPng?.();
  if (pending && pending.bytes) {
    loadRawBytes(pending.bytes, pending.name || "pending.png");
  } else {
    loadSample("studio_demo");
  }
}
