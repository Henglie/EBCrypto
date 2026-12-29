/*
 * LovelyPNG — Unified pure-JS zero-DOM PNG studio core facade.
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 *
 * Strictly pure calculation kernel: zero DOM, zero UI, zero network, zero Node built-ins.
 */
export * from "./zlibCodec.js";
export * from "./types.js";
export * from "./parser.js";
export * from "./validator.js";
export * from "./decoder.js";
export * from "./presetBlocks.js";
export * from "./samples.js";
export * from "./repair.js";
export * from "./carving.js";
export * from "./apng.js";
export * from "./colorLab.js";
export * from "./metadata.js";
export * from "./optimize.js";

export {
  BIT_PLANE_CHANNEL,
  BIT_PLANE_CHANNEL_INFO,
  ZSTEG_SCAN_ORDER,
  ZSTEG_SCAN_ORDER_INFO,
  getZstegScanOrderInfo,
  ZSTEG_PAYLOAD_KIND,
  ZSTEG_PAYLOAD_KIND_INFO,
  getZstegPayloadKindInfo,
  DEEP_SEARCH_CATEGORY,
  DEEP_SEARCH_CATEGORY_INFO,
  getDeepSearchCategoryInfo,
  STEGO_OVERLAY_VISUAL_MODE,
  STEGO_OVERLAY_VISUAL_MODE_INFO,
  filterColorRgb,
  filterName,
  analyzeScanlineFilters,
  renderFilterHeatmap,
  renderBitPlane,
  renderSubtleDiffOverlay,
  scanLsbStego,
  scanZstegDeep,
  locationToCustomLsbConfig,
  extractCustomLsb,
  inspectTrailingData,
  formatHexDump,
  parseHexPatch,
  renderStegoSpotlightOverlay,
} from "./forensics.js";

import { runDeepSearch as _runDeepSearchRaw } from "./forensics.js";
import { analyzeApngForensics, renderApngOffsetPlot } from "./apng.js";
import { buildPngDocumentFromRgba, decodeDocument } from "./decoder.js";

/**
 * Unified Deep Search with full APNG forensics (flash frames, delay stego,
 * offset scatter plot) and automatic best-effort decoding when `decoded` is omitted.
 */
export function runDeepSearch(doc, decoded = null, opts = {}) {
  let effectiveDecoded = decoded;
  if (!effectiveDecoded && doc) {
    try {
      effectiveDecoded = decodeDocument(doc);
    } catch {
      effectiveDecoded = null;
    }
  }
  const merged = {
    analyzeApngForensics,
    renderApngOffsetPlotPng: (d) => {
      const plot = renderApngOffsetPlot(d, 512, 384);
      if (!plot) return null;
      return buildPngDocumentFromRgba(plot).toBytes();
    },
    ...opts,
  };
  return _runDeepSearchRaw(doc, effectiveDecoded, merged);
}
