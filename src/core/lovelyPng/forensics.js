/**
 * PNG / APNG steganography & forensics engine:
 * - Scanline filter statistics and 5-color heatmap renderer
 * - Bit-plane slicer and subtle pixel-difference amplifier
 * - Deep zsteg-class multi-order LSB / MSB / sparse-bitmask / palette-index scanner
 *   with exact pixel bounding-box localization and real-pixel 8-bit binary proof steps
 * - Stegsolve-style custom bit-mask LSB extractor
 * - Trailing EOF inspection, 16-byte Hex dump & patch parser
 * - Unified 6-axis Deep Search orchestrator & 3-mode visual spotlight overlay renderer
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc, crc32, inflatePartial } from "./zlibCodec.js";
import {
  COLOR_TYPE,
  LovelyPngError,
  PNG_SIGNATURE,
  cloneRgbaBuffer,
  createRgbaBuffer,
} from "./types.js";
import { PngDocument } from "./parser.js";
import { decodeDocument } from "./decoder.js";
import {
  CARVED_KIND,
  CHUNK_STEGO_KIND,
  carvePixelBufferSignatures,
  getCarvedKindInfo,
  scanChunkMetadataStego,
  scanIdatUnusedAndIend,
} from "./carving.js";

// ---------------------------------------------------------------------------
// Public Enumerations & Metadata
// ---------------------------------------------------------------------------

export const BIT_PLANE_CHANNEL = Object.freeze({
  red: "red",
  green: "green",
  blue: "blue",
  alpha: "alpha",
  combinedRgb: "combinedRgb",
});

export const BIT_PLANE_CHANNEL_INFO = Object.freeze({
  red: Object.freeze({ id: "red", labelZh: "红色通道 (R)", labelEn: "Red" }),
  green: Object.freeze({ id: "green", labelZh: "绿色通道 (G)", labelEn: "Green" }),
  blue: Object.freeze({ id: "blue", labelZh: "蓝色通道 (B)", labelEn: "Blue" }),
  alpha: Object.freeze({ id: "alpha", labelZh: "透明通道 (A)", labelEn: "Alpha" }),
  combinedRgb: Object.freeze({ id: "combinedRgb", labelZh: "RGB 综合位平面", labelEn: "RGB Combined" }),
});

export const ZSTEG_SCAN_ORDER = Object.freeze({
  xy: "xy",
  yx: "yx",
  xY: "xY",
  Yx: "Yx",
  Xy: "Xy",
  YX: "YX",
});

export const ZSTEG_SCAN_ORDER_INFO = Object.freeze({
  xy: Object.freeze({
    id: "xy",
    shortCode: "xy",
    labelZh: "逐行正序 (xy: 左→右, 上→下)",
    labelEn: "Row-major L->R, T->B (xy)",
  }),
  yx: Object.freeze({
    id: "yx",
    shortCode: "yx",
    labelZh: "逐列正序 (yx: 上→下, 左→右)",
    labelEn: "Col-major T->B, L->R (yx)",
  }),
  xY: Object.freeze({
    id: "xY",
    shortCode: "xY",
    labelZh: "逐行自底向上 (xY: 左→右, 下→上)",
    labelEn: "Row-major L->R, B->T (xY)",
  }),
  Yx: Object.freeze({
    id: "Yx",
    shortCode: "Yx",
    labelZh: "逐列自底向上 (Yx: 下→上, 左→右)",
    labelEn: "Col-major B->T, L->R (Yx)",
  }),
  Xy: Object.freeze({
    id: "Xy",
    shortCode: "Xy",
    labelZh: "逐行右向 (Xy: 右→左, 上→下)",
    labelEn: "Row-major R->L, T->B (Xy)",
  }),
  YX: Object.freeze({
    id: "YX",
    shortCode: "YX",
    labelZh: "逐列反向 (YX: 下→上, 右→左)",
    labelEn: "Col-major B->T, R->L (YX)",
  }),
});

export function getZstegScanOrderInfo(order) {
  return ZSTEG_SCAN_ORDER_INFO[order] || ZSTEG_SCAN_ORDER_INFO.xy;
}

export const ZSTEG_PAYLOAD_KIND = Object.freeze({
  flagText: "flagText",
  readableText: "readableText",
  zipArchive: "zipArchive",
  pngImage: "pngImage",
  gzipArchive: "gzipArchive",
  zlibStream: "zlibStream",
  bzip2Archive: "bzip2Archive",
});

export const ZSTEG_PAYLOAD_KIND_INFO = Object.freeze({
  flagText: Object.freeze({ id: "flagText", labelZh: "Flag / 关键文本", labelEn: "Flag Text" }),
  readableText: Object.freeze({ id: "readableText", labelZh: "可读文本", labelEn: "Readable Text" }),
  zipArchive: Object.freeze({ id: "zipArchive", labelZh: "内嵌 ZIP 压缩包", labelEn: "Embedded ZIP Archive" }),
  pngImage: Object.freeze({ id: "pngImage", labelZh: "内嵌 PNG 图像", labelEn: "Embedded PNG Image" }),
  gzipArchive: Object.freeze({ id: "gzipArchive", labelZh: "内嵌 GZIP 压缩流", labelEn: "Embedded GZIP Archive" }),
  zlibStream: Object.freeze({ id: "zlibStream", labelZh: "内嵌 Zlib 压缩流", labelEn: "Embedded Zlib Stream" }),
  bzip2Archive: Object.freeze({ id: "bzip2Archive", labelZh: "内嵌 BZip2 压缩流", labelEn: "Embedded BZip2 Archive" }),
});

export function getZstegPayloadKindInfo(kind) {
  return ZSTEG_PAYLOAD_KIND_INFO[kind] || ZSTEG_PAYLOAD_KIND_INFO.readableText;
}

export const DEEP_SEARCH_CATEGORY = Object.freeze({
  pixelBits: "pixelBits",
  chunkSideChannel: "chunkSideChannel",
  unusedIdatStream: "unusedIdatStream",
  iendTrailing: "iendTrailing",
  pixelBufferFile: "pixelBufferFile",
  apngStego: "apngStego",
});

export const DEEP_SEARCH_CATEGORY_INFO = Object.freeze({
  pixelBits: Object.freeze({ id: "pixelBits", labelZh: "像素位隐写", labelEn: "Pixel Bit Stego" }),
  chunkSideChannel: Object.freeze({ id: "chunkSideChannel", labelZh: "块侧信道隐写", labelEn: "Chunk Side-Channel" }),
  unusedIdatStream: Object.freeze({ id: "unusedIdatStream", labelZh: "未使用 IDAT 隐藏流", labelEn: "Unused IDAT Stream" }),
  iendTrailing: Object.freeze({ id: "iendTrailing", labelZh: "IEND 文件尾隐藏数据", labelEn: "IEND Trailing Data" }),
  pixelBufferFile: Object.freeze({ id: "pixelBufferFile", labelZh: "像素缓冲内嵌文件", labelEn: "Pixel Buffer Carved" }),
  apngStego: Object.freeze({ id: "apngStego", labelZh: "APNG 动画隐写", labelEn: "APNG Animation Stego" }),
});

export function getDeepSearchCategoryInfo(cat) {
  return DEEP_SEARCH_CATEGORY_INFO[cat] || null;
}

export const STEGO_OVERLAY_VISUAL_MODE = Object.freeze({
  regionSpotlight: "regionSpotlight",
  bitPlaneXray: "bitPlaneXray",
  subtleAmplify: "subtleAmplify",
});

export const STEGO_OVERLAY_VISUAL_MODE_INFO = Object.freeze({
  regionSpotlight: Object.freeze({ id: "regionSpotlight", labelZh: "区域聚光定位", labelEn: "Region Spotlight" }),
  bitPlaneXray: Object.freeze({ id: "bitPlaneXray", labelZh: "目标位平面透视", labelEn: "Bit-Plane X-Ray" }),
  subtleAmplify: Object.freeze({ id: "subtleAmplify", labelZh: "微差放大显影", labelEn: "Subtle Diff Amplify" }),
});

// ---------------------------------------------------------------------------
// Internal Constants & Byte/UTF-8 Helpers
// ---------------------------------------------------------------------------

const ZSTEG_PREFIX_BYTES = 4096;
const ZSTEG_MAX_CARVE_BYTES = 2 * 1024 * 1024;
const ZSTEG_MAX_DECOMPRESSED_BYTES = 4 * 1024 * 1024;
const ZSTEG_MAX_ZIP_ENTRIES = 64;
const ZSTEG_MAX_FINDINGS = 12;
const DEFAULT_MAX_PROOF_STEPS = 16;

const UTF8_STRICT = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { fatal: true }) : null;
const UTF8_LOSSY = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { fatal: false }) : null;
const UTF8_ENC = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;

function decodeUtf8Strict(bytes) {
  if (UTF8_STRICT) {
    try {
      return UTF8_STRICT.decode(bytes);
    } catch {
      return null;
    }
  }
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
      i++;
    } else if ((b0 & 0xe0) === 0xc0 && i + 1 < bytes.length && (bytes[i + 1] & 0xc0) === 0x80) {
      const cp = ((b0 & 0x1f) << 6) | (bytes[i + 1] & 0x3f);
      if (cp < 0x80) return null;
      out += String.fromCharCode(cp);
      i += 2;
    } else if (
      (b0 & 0xf0) === 0xe0 &&
      i + 2 < bytes.length &&
      (bytes[i + 1] & 0xc0) === 0x80 &&
      (bytes[i + 2] & 0xc0) === 0x80
    ) {
      const cp = ((b0 & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f);
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) return null;
      out += String.fromCharCode(cp);
      i += 3;
    } else if (
      (b0 & 0xf8) === 0xf0 &&
      i + 3 < bytes.length &&
      (bytes[i + 1] & 0xc0) === 0x80 &&
      (bytes[i + 2] & 0xc0) === 0x80 &&
      (bytes[i + 3] & 0xc0) === 0x80
    ) {
      const cp =
        ((b0 & 0x07) << 18) |
        ((bytes[i + 1] & 0x3f) << 12) |
        ((bytes[i + 2] & 0x3f) << 6) |
        (bytes[i + 3] & 0x3f);
      if (cp < 0x10000 || cp > 0x10ffff) return null;
      out += String.fromCodePoint(cp);
      i += 4;
    } else {
      return null;
    }
  }
  return out;
}

function decodeUtf8Lossy(bytes) {
  if (UTF8_LOSSY) return UTF8_LOSSY.decode(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i] < 0x80 ? String.fromCharCode(bytes[i]) : "\uFFFD";
  }
  return out;
}

function encodeUtf8(str) {
  if (UTF8_ENC) return UTF8_ENC.encode(str);
  const out = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return Uint8Array.from(out);
}

function rgbaBytesOf(img) {
  if (!img) return null;
  const raw = img.data || img.pixels;
  if (!raw) return null;
  if (raw instanceof Uint8ClampedArray || raw instanceof Uint8Array) return raw;
  if (ArrayBuffer.isView(raw)) return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  return Uint8Array.from(raw);
}

function effectiveDims(img) {
  const pixels = rgbaBytesOf(img);
  if (!pixels || !img) return null;
  const w = img.width >>> 0;
  const h = img.height >>> 0;
  if (w === 0 || h === 0) return null;
  const validPixels = Math.floor(pixels.length / 4);
  const effH = Math.min(Math.floor(validPixels / w), h);
  if (effH === 0) return null;
  return { w, h: effH, pixels };
}

function readU16Le(data, off) {
  if (off + 2 > data.length) return null;
  return data[off] | (data[off + 1] << 8);
}

function readU16Be(data, off) {
  if (off + 2 > data.length) return null;
  return (data[off] << 8) | data[off + 1];
}

function readU32Le(data, off) {
  if (off + 4 > data.length) return null;
  return (data[off] | (data[off + 1] << 8) | (data[off + 2] << 16) | (data[off + 3] << 24)) >>> 0;
}

function readU32Be(data, off) {
  if (off + 4 > data.length) return null;
  return ((data[off] << 24) | (data[off + 1] << 16) | (data[off + 2] << 8) | data[off + 3]) >>> 0;
}

function findSubslice(haystack, needle, from = 0) {
  const nLen = needle.length;
  const limit = haystack.length - nLen;
  if (nLen === 0 || from > limit) return -1;
  const first = needle[0];
  for (let i = from; i <= limit; i++) {
    if (haystack[i] !== first) continue;
    let ok = true;
    for (let j = 1; j < nLen; j++) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

function startsWithBytes(buf, pos, seq) {
  if (pos + seq.length > buf.length) return false;
  for (let i = 0; i < seq.length; i++) {
    if (buf[pos + i] !== seq[i]) return false;
  }
  return true;
}

function isIdatTypeBytes(b) {
  return (
    b &&
    b.length === 4 &&
    (b[0] === 0x49 || b[0] === 0x69) &&
    (b[1] === 0x44 || b[1] === 0x64) &&
    (b[2] === 0x41 || b[2] === 0x61) &&
    (b[3] === 0x54 || b[3] === 0x74)
  );
}

function isIendTypeBytes(b) {
  return (
    b &&
    b.length === 4 &&
    (b[0] === 0x49 || b[0] === 0x69) &&
    (b[1] === 0x45 || b[1] === 0x65) &&
    (b[2] === 0x4e || b[2] === 0x6e) &&
    (b[3] === 0x44 || b[3] === 0x64)
  );
}

function popcount8(mask) {
  let v = mask & 0xff;
  let c = 0;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

function isControlCp(cp) {
  return cp < 0x20 || (cp >= 0x7f && cp <= 0x9f);
}

function isPrintableAscii(b) {
  return b >= 0x20 && b <= 0x7e;
}

function isAsciiAlpha(b) {
  return (b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a);
}

function isAsciiAlnum(b) {
  return (b >= 0x30 && b <= 0x39) || isAsciiAlpha(b);
}

function isAsciiHexDigit(b) {
  return (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x46) || (b >= 0x61 && b <= 0x66);
}

function isWordChar(b) {
  return isAsciiAlnum(b) || b === 0x20 || b === 0x5f || b === 0x2d;
}

const COMMON_PUNCT = new Set([
  0x20, 0x5f, 0x2d, 0x2e, 0x2c, 0x3a, 0x3b, 0x21, 0x3f, 0x2f, 0x7b, 0x7d,
  0x28, 0x29, 0x5b, 0x5d, 0x40, 0x23, 0x3d, 0x2b, 0x27, 0x22,
]);

function isRareNoiseSymbol(b) {
  return isPrintableAscii(b) && !isAsciiAlnum(b) && !COMMON_PUNCT.has(b);
}

const FLAG_INNER_PUNCT = new Set([
  0x5f, 0x2d, 0x2e, 0x3a, 0x2f, 0x2b, 0x3d, 0x21, 0x3f, 0x40, 0x23, 0x20, 0x2c, 0x28, 0x29, 0x27,
]);

function isFlagInnerChar(b) {
  return isAsciiAlnum(b) || FLAG_INNER_PUNCT.has(b);
}

const KNOWN_FLAG_PREFIXES = new Set([
  "flag",
  "fl4g",
  "ctfshow",
  "ctf",
  "picoctf",
  "dasctf",
  "nssctf",
  "iscc",
  "hgame",
  "wmctf",
  "sctf",
  "xctf",
  "qwb",
  "actf",
  "moectf",
  "buuctf",
  "suctf",
  "key",
  "htb",
  "thm",
  "lovelypng",
]);

function formatSizeHuman(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${bytes} B`;
}

function formatHexShort(bytes, maxBytes = 12) {
  const take = Math.min(bytes.length, maxBytes);
  const parts = new Array(take);
  for (let i = 0; i < take; i++) {
    parts[i] = bytes[i].toString(16).toUpperCase().padStart(2, "0");
  }
  let s = parts.join(" ");
  if (bytes.length > take) s += " ...";
  return s;
}

// ---------------------------------------------------------------------------
// 1. Scanline Filter Forensics & 5-Color Heatmap
// ---------------------------------------------------------------------------

/**
 * Vivid 5-color RGB palette for PNG scanline filter types `0..4`.
 */
export function filterColorRgb(filter) {
  switch (filter) {
    case 0:
      return [100, 116, 139]; // None: Slate Gray
    case 1:
      return [14, 165, 233]; // Sub: Sky Blue
    case 2:
      return [16, 185, 129]; // Up: Emerald Green
    case 3:
      return [245, 158, 11]; // Average: Warm Amber
    case 4:
      return [244, 63, 94]; // Paeth: Coral Rose
    default:
      return [217, 70, 239]; // Invalid: Magenta
  }
}

/**
 * Human-readable PNG filter name.
 */
export function filterName(filter) {
  switch (filter) {
    case 0:
      return "None";
    case 1:
      return "Sub";
    case 2:
      return "Up";
    case 3:
      return "Average";
    case 4:
      return "Paeth";
    default:
      return "Invalid";
  }
}

/**
 * Aggregates scanline filter statistics from raw per-row filter bytes.
 */
export function analyzeScanlineFilters(rawFilters) {
  const counts = [0, 0, 0, 0, 0];
  const len = rawFilters ? rawFilters.length : 0;
  for (let i = 0; i < len; i++) {
    const f = rawFilters[i];
    if (f >= 0 && f < 5) counts[f]++;
  }
  let dominantFilter = 0;
  let bestCount = 0;
  for (let i = 0; i < 5; i++) {
    if (counts[i] > bestCount) {
      bestCount = counts[i];
      dominantFilter = i;
    }
  }
  return {
    counts,
    totalRows: len,
    dominantFilter,
  };
}

/**
 * Renders a 5-color row-by-row scanline filter heatmap blended over `img`.
 */
export function renderFilterHeatmap(img, rawFilters, blendAlpha = 0.55) {
  const alpha = Math.max(0, Math.min(1, Number.isFinite(blendAlpha) ? blendAlpha : 0.55));
  const inv = 1 - alpha;
  const minAlpha = Math.max(0, Math.min(255, Math.round(alpha * 255)));

  const pixels = rgbaBytesOf(img);
  if (!img || !pixels) return createRgbaBuffer(0, 0);

  const w = img.width >>> 0;
  const h = img.height >>> 0;
  const out = { width: w, height: h, data: new Uint8ClampedArray(pixels) };
  const fLen = rawFilters ? rawFilters.length : 0;
  if (w === 0 || h === 0 || fLen === 0) return out;

  const dst = out.data;
  for (let y = 0; y < h; y++) {
    const filterIdx = fLen === h ? y : Math.min(fLen - 1, Math.floor((y * fLen) / h));
    const [or, og, ob] = filterColorRgb(rawFilters[filterIdx]);
    const rowStart = y * w * 4;
    if (rowStart >= dst.length) break;
    const rowEnd = Math.min(dst.length, rowStart + w * 4);
    for (let off = rowStart; off + 3 < rowEnd; off += 4) {
      dst[off] = Math.round(dst[off] * inv + or * alpha);
      dst[off + 1] = Math.round(dst[off + 1] * inv + og * alpha);
      dst[off + 2] = Math.round(dst[off + 2] * inv + ob * alpha);
      if (dst[off + 3] < minAlpha) dst[off + 3] = minAlpha;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Bit-Plane Slicer & Subtle Diff Amplifier
// ---------------------------------------------------------------------------

/**
 * Renders bit `0..7` of the selected channel (`red`, `green`, `blue`, `alpha`, `combinedRgb`)
 * as a crisp high-contrast RGBA image.
 */
export function renderBitPlane(img, channel = BIT_PLANE_CHANNEL.red, bit = 0) {
  const pixels = rgbaBytesOf(img);
  if (!img || !pixels) return createRgbaBuffer(0, 0);
  const w = img.width >>> 0;
  const h = img.height >>> 0;
  const shift = Math.max(0, Math.min(7, bit | 0));
  const mask = 1 << shift;
  const out = createRgbaBuffer(w, h);
  const dst = out.data;
  const limit = Math.min(pixels.length, dst.length) & ~3;

  if (channel === BIT_PLANE_CHANNEL.combinedRgb) {
    for (let i = 0; i < limit; i += 4) {
      dst[i] = (pixels[i] & mask) !== 0 ? 255 : 0;
      dst[i + 1] = (pixels[i + 1] & mask) !== 0 ? 255 : 0;
      dst[i + 2] = (pixels[i + 2] & mask) !== 0 ? 255 : 0;
      dst[i + 3] = 255;
    }
  } else {
    const chIdx =
      channel === BIT_PLANE_CHANNEL.green
        ? 1
        : channel === BIT_PLANE_CHANNEL.blue
          ? 2
          : channel === BIT_PLANE_CHANNEL.alpha
            ? 3
            : 0;
    for (let i = 0; i < limit; i += 4) {
      const v = (pixels[i + chIdx] & mask) !== 0 ? 255 : 12;
      dst[i] = v;
      dst[i + 1] = v;
      dst[i + 2] = v;
      dst[i + 3] = 255;
    }
  }
  return out;
}

/**
 * Amplifies pixels whose RGB differs subtly (`1..24`) from the dominant background color
 * or whose alpha is semi-transparent (`1..254`) into vivid high-contrast colors.
 */
export function renderSubtleDiffOverlay(img) {
  const dims = effectiveDims(img);
  if (!dims) return img ? cloneRgbaBuffer(img) : createRgbaBuffer(0, 0);
  const { w, h, pixels } = dims;
  const pixelCount = w * h;

  const step = Math.max(1, Math.floor(pixelCount / 65536));
  const counts = new Map();
  let domKey = 0xffffffff;
  let domCount = -1;
  for (let p = 0; p < pixelCount; p += step) {
    const off = p * 4;
    const key =
      ((pixels[off] << 24) | (pixels[off + 1] << 16) | (pixels[off + 2] << 8) | pixels[off + 3]) >>> 0;
    const c = (counts.get(key) || 0) + 1;
    counts.set(key, c);
    if (c > domCount) {
      domCount = c;
      domKey = key;
    }
  }

  const domR = (domKey >>> 24) & 0xff;
  const domG = (domKey >>> 16) & 0xff;
  const domB = (domKey >>> 8) & 0xff;
  const domA = domKey & 0xff;

  const out = createRgbaBuffer(w, h);
  const dst = out.data;

  for (let p = 0; p < pixelCount; p++) {
    const off = p * 4;
    const r = pixels[off];
    const g = pixels[off + 1];
    const b = pixels[off + 2];
    const a = pixels[off + 3];

    const dr = Math.abs(r - domR);
    const dg = Math.abs(g - domG);
    const db = Math.abs(b - domB);
    const maxDiff = dr > dg ? (dr > db ? dr : db) : dg > db ? dg : db;

    if (a >= 1 && a <= 254) {
      dst[off] = dr > 0 ? 255 : 32;
      dst[off + 1] = dg > 0 ? 255 : 224;
      dst[off + 2] = db > 0 || dr === 0 ? 255 : 180;
      dst[off + 3] = 255;
    } else if (maxDiff >= 1 && maxDiff <= 24) {
      dst[off] = dr === 0 ? 28 : Math.min(255, 205 + dr * 2);
      dst[off + 1] = dg === 0 ? 28 : Math.min(255, 205 + dg * 2);
      dst[off + 2] = db === 0 ? 28 : Math.min(255, 205 + db * 2);
      dst[off + 3] = 255;
    } else if (maxDiff === 0 && a === domA) {
      dst[off] = 16;
      dst[off + 1] = 18;
      dst[off + 2] = 24;
      dst[off + 3] = 255;
    } else {
      const luma = (r * 77 + g * 150 + b * 29) >>> 8;
      const muted = 24 + (luma >>> 2);
      dst[off] = muted;
      dst[off + 1] = muted;
      dst[off + 2] = muted;
      dst[off + 3] = 255;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3. Text & Flag Scoring (Tightened Anti-False-Positive Heuristics)
// ---------------------------------------------------------------------------

function findFlagSubstring(bytes) {
  const len = bytes.length;
  for (let bracePos = 3; bracePos < len; bracePos++) {
    if (bytes[bracePos] !== 0x7b) continue; // '{'

    let prefixStart = bracePos;
    while (prefixStart > 0 && bracePos - prefixStart < 18 && isAsciiAlnum(bytes[prefixStart - 1])) {
      prefixStart--;
    }
    const prefixLen = bracePos - prefixStart;
    if (prefixLen < 3 || !isAsciiAlpha(bytes[prefixStart])) continue;

    let prefixLetters = 0;
    let allAlpha = true;
    let prefixLower = "";
    for (let i = prefixStart; i < bracePos; i++) {
      const c = bytes[i];
      if (isAsciiAlpha(c)) prefixLetters++;
      else allAlpha = false;
      prefixLower += String.fromCharCode(c >= 0x41 && c <= 0x5a ? c + 32 : c);
    }
    if (prefixLetters < 3) continue;

    const known = KNOWN_FLAG_PREFIXES.has(prefixLower);
    if (!known && !allAlpha) continue;

    const bodyStart = bracePos + 1;
    const maxEnd = Math.min(len, bodyStart + 160);
    let pos = bodyStart;
    let closed = false;
    while (pos < maxEnd) {
      const ch = bytes[pos];
      if (ch === 0x7d) {
        closed = true;
        break;
      }
      if (!isFlagInnerChar(ch)) break;
      pos++;
    }

    const innerLen = pos - bodyStart;
    const seen = new Uint8Array(128);
    let distinct = 0;
    let alnum = 0;
    for (let i = bodyStart; i < pos; i++) {
      const c = bytes[i];
      if (c < 128 && seen[c] === 0) {
        seen[c] = 1;
        distinct++;
      }
      if (isAsciiAlnum(c)) alnum++;
    }

    if (closed) {
      const valid = known
        ? innerLen >= 3 && alnum >= 2
        : innerLen >= 6 && Math.floor((alnum * 100) / innerLen) >= 70 && distinct >= 4;
      if (valid) {
        return { offset: prefixStart, text: decodeUtf8Lossy(bytes.subarray(prefixStart, pos + 1)) };
      }
    } else if (known && innerLen >= 10 && Math.floor((alnum * 100) / innerLen) >= 75 && distinct >= 4) {
      return { offset: prefixStart, text: decodeUtf8Lossy(bytes.subarray(prefixStart, pos)) };
    }
  }
  return null;
}

function maxConsistentLetterRun(slice) {
  let best = 0;
  let cur = 0;
  let mode = 0; // 0=none, 1=upper, 2=lower/title
  for (let i = 0; i < slice.length; i++) {
    const b = slice[i];
    if (b >= 0x41 && b <= 0x5a) {
      if (mode === 0 || mode === 1) {
        cur++;
        mode = 1;
      } else {
        cur = 1;
        mode = 1;
      }
    } else if (b >= 0x61 && b <= 0x7a) {
      if (mode === 0) {
        cur = 1;
        mode = 2;
      } else if (mode === 1) {
        cur = cur === 1 ? 2 : 1;
        mode = 2;
      } else {
        cur++;
      }
    } else {
      cur = 0;
      mode = 0;
    }
    if (cur > best) best = cur;
  }
  return best;
}

function countWeirdCaseTransitions(slice) {
  let switches = 0;
  let upperRun = 0;
  for (let i = 0; i < slice.length; i++) {
    const b = slice[i];
    const isUpper = b >= 0x41 && b <= 0x5a;
    const isLower = b >= 0x61 && b <= 0x7a;
    if (i > 0) {
      const prev = slice[i - 1];
      const prevLower = prev >= 0x61 && prev <= 0x7a;
      if (prevLower && isUpper) switches++;
      else if (upperRun >= 2 && isLower) switches++;
    }
    if (isUpper) upperRun++;
    else upperRun = 0;
  }
  return switches;
}

function isPureHexToken(slice) {
  if (slice.length < 8) return false;
  let hasUpper = false;
  let hasLower = false;
  for (let i = 0; i < slice.length; i++) {
    const b = slice[i];
    if (!isAsciiHexDigit(b)) return false;
    if (b >= 0x41 && b <= 0x46) hasUpper = true;
    else if (b >= 0x61 && b <= 0x66) hasLower = true;
  }
  return !(hasUpper && hasLower);
}

function assessAsciiRun(slice, startOffset, bytesAfter) {
  const len = slice.length;
  if (len < 6) {
    return { suspicious: false, isFlag: false, score: 0, confidence: 0, text: "", byteOffset: startOffset, byteLen: 0 };
  }

  const flagHit = findFlagSubstring(slice);
  if (flagHit) {
    const absOff = startOffset + flagHit.offset;
    const flagLen = flagHit.text.length;
    const bonus = absOff === 0 ? 500 : 300;
    return {
      suspicious: true,
      isFlag: true,
      score: bonus + flagLen * 4,
      confidence: absOff === 0 ? 1.0 : 0.96,
      text: flagHit.text,
      byteOffset: absOff,
      byteLen: flagLen,
    };
  }

  const freq = new Uint16Array(128);
  let distinct = 0;
  let maxFreq = 0;
  let alnum = 0;
  let wordChars = 0;
  let rareSym = 0;

  for (let i = 0; i < len; i++) {
    const b = slice[i];
    if (b < 128) {
      if (freq[b] === 0) distinct++;
      freq[b]++;
      if (freq[b] > maxFreq) maxFreq = freq[b];
    }
    if (isAsciiAlnum(b)) alnum++;
    if (isWordChar(b)) wordChars++;
    if (isRareNoiseSymbol(b)) rareSym++;
  }

  const alnumPct = Math.floor((alnum * 100) / len);
  const wordPct = Math.floor((wordChars * 100) / len);
  const maxFreqPct = Math.floor((maxFreq * 100) / len);
  const letterRun = maxConsistentLetterRun(slice);
  const weirdCaseSwitches = countWeirdCaseTransitions(slice);
  const pureHex = isPureHexToken(slice);
  let hasSpace = false;
  for (let i = 0; i < len; i++) {
    if (slice[i] === 0x20) {
      hasSpace = true;
      break;
    }
  }

  const hasCleanTerm =
    startOffset === 0 &&
    bytesAfter.length > 0 &&
    (bytesAfter[0] === 0x00 ||
      (bytesAfter.length >= 2 && bytesAfter[0] === 0xff && bytesAfter[1] === 0xff));

  let sameAdj = 0;
  let maxSameRun = 1;
  let curSameRun = 1;
  for (let i = 0; i + 1 < len; i++) {
    if (slice[i] === slice[i + 1]) {
      sameAdj++;
      curSameRun++;
      if (curSameRun > maxSameRun) maxSameRun = curSameRun;
    } else {
      curSameRun = 1;
    }
  }
  const sameAdjPct = Math.floor((sameAdj * 100) / len);
  const nonRepetitive = maxFreqPct <= 55 && sameAdjPct <= 35 && maxSameRun <= 5;

  let suspicious = false;
  if (nonRepetitive && distinct >= 4) {
    if (startOffset === 0) {
      const lowNoise = rareSym === 0 || (len >= 20 && Math.floor((rareSym * 100) / len) <= 5);
      const goodDensity = alnumPct >= 70 || (wordPct >= 85 && alnumPct >= 60);
      const structured = letterRun >= 3 || pureHex;
      suspicious = lowNoise && goodDensity && structured && (len >= 12 || (len >= 8 && hasCleanTerm));
    } else {
      const lowNoise = rareSym === 0 || (len >= 24 && Math.floor((rareSym * 100) / len) <= 4);
      const goodDensity = wordPct >= 85 && alnumPct >= 70;
      const structured = letterRun >= 4 || (len >= 16 && pureHex && distinct >= 8);
      const naturalCase =
        weirdCaseSwitches === 0 || (hasSpace && weirdCaseSwitches * 6 <= len);
      const lowRepetition = pureHex
        ? maxSameRun <= 4 && sameAdjPct <= 30 && maxFreqPct <= 45
        : maxSameRun <= 3 && sameAdjPct <= 25 && maxFreqPct <= 45;
      suspicious =
        len >= 12 &&
        distinct >= 5 &&
        lowRepetition &&
        lowNoise &&
        goodDensity &&
        structured &&
        naturalCase;
    }
  }

  let score = 0;
  if (suspicious) {
    score = 120 + len * 2 + distinct * 2 + letterRun * 4 + (startOffset === 0 ? 48 : 0) + (hasCleanTerm ? 24 : 0);
  } else if (distinct >= 4 && alnum >= 4 && rareSym * 4 <= len) {
    score = len + distinct + (startOffset === 0 ? 8 : 0);
  }

  const confidence = suspicious
    ? Math.min(0.95, (startOffset === 0 ? 0.86 : 0.72) + Math.min(0.1, Math.max(0, len - 12) * 0.008))
    : 0;

  const previewEnd = Math.min(len, 160);
  const text = decodeUtf8Lossy(slice.subarray(0, previewEnd));

  return {
    suspicious,
    isFlag: false,
    score,
    confidence,
    text,
    byteOffset: startOffset,
    byteLen: len,
  };
}

function detectLeadingUtf8Text(bytes) {
  const limit = Math.min(bytes.length, 256);
  let end = limit;
  for (let i = 0; i < limit; i++) {
    const b = bytes[i];
    if (b === 0x00 || (b < 0x20 && b !== 0x0a && b !== 0x0d && b !== 0x09) || b === 0x7f) {
      end = i;
      break;
    }
  }
  if (end < 9) return null;

  let text = null;
  for (let trim = 0; trim <= 3 && end - trim >= 9; trim++) {
    text = decodeUtf8Strict(bytes.subarray(0, end - trim));
    if (text !== null) break;
  }
  if (!text) return null;

  let nonAsciiPrintable = 0;
  let totalChars = 0;
  let controlOrWeird = 0;
  for (const ch of text) {
    totalChars++;
    const cp = ch.codePointAt(0);
    if (isControlCp(cp) && cp !== 0x0a && cp !== 0x0d && cp !== 0x09) {
      controlOrWeird++;
    } else if (cp > 0x7f) {
      if (
        (cp >= 0x3000 && cp <= 0x303f) ||
        (cp >= 0x4e00 && cp <= 0x9fff) ||
        (cp >= 0xff00 && cp <= 0xffef) ||
        (cp >= 0x00c0 && cp <= 0x024f)
      ) {
        nonAsciiPrintable++;
      } else {
        controlOrWeird++;
      }
    }
  }

  if (controlOrWeird === 0 && nonAsciiPrintable >= 4 && totalChars >= 4) {
    const trimmed = text.trim();
    if (trimmed.length > 0) {
      return { text: Array.from(trimmed).slice(0, 120).join(""), confidence: 0.88 };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 4. Quick LSB Stego Scanner (R / G / B / A / RGB Interleaved)
// ---------------------------------------------------------------------------

function packBitsMsbFirst(bits) {
  const count = bits.length >>> 3;
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    out[i] =
      ((bits[o] & 1) << 7) |
      ((bits[o + 1] & 1) << 6) |
      ((bits[o + 2] & 1) << 5) |
      ((bits[o + 3] & 1) << 4) |
      ((bits[o + 4] & 1) << 3) |
      ((bits[o + 5] & 1) << 2) |
      ((bits[o + 6] & 1) << 1) |
      (bits[o + 7] & 1);
  }
  return out;
}

function packBitsLsbFirst(bits) {
  const count = bits.length >>> 3;
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    out[i] =
      (bits[o] & 1) |
      ((bits[o + 1] & 1) << 1) |
      ((bits[o + 2] & 1) << 2) |
      ((bits[o + 3] & 1) << 3) |
      ((bits[o + 4] & 1) << 4) |
      ((bits[o + 5] & 1) << 5) |
      ((bits[o + 6] & 1) << 6) |
      ((bits[o + 7] & 1) << 7);
  }
  return out;
}

function analyzeLsbBytes(bytes) {
  if (!bytes || bytes.length === 0) {
    return { bestRun: "", bestScore: 0, printableRatio: 0, suspicious: false, fallbackPreview: "" };
  }

  const winLen = Math.min(bytes.length, 64);
  let leadingNul = -1;
  for (let i = 0; i < winLen; i++) {
    if (bytes[i] === 0) {
      leadingNul = i;
      break;
    }
  }
  const ratioLen = leadingNul >= 8 ? leadingNul : winLen;
  let printableInWin = 0;
  for (let i = 0; i < ratioLen; i++) {
    if (isPrintableAscii(bytes[i])) printableInWin++;
  }
  const printableRatio = ratioLen > 0 ? printableInWin / ratioLen : 0;

  let fallbackPreview = "";
  for (let i = 0; i < winLen; i++) {
    fallbackPreview += isPrintableAscii(bytes[i]) ? String.fromCharCode(bytes[i]) : ".";
  }

  let bestRun = "";
  let bestScore = 0;
  let suspicious = false;

  let start = 0;
  while (start < bytes.length) {
    if (!isPrintableAscii(bytes[start])) {
      start++;
      continue;
    }
    let end = start;
    while (end < bytes.length && isPrintableAscii(bytes[end])) end++;
    const assessment = assessAsciiRun(bytes.subarray(start, end), start, bytes.subarray(end));
    if (
      (assessment.suspicious && !suspicious) ||
      (assessment.suspicious === suspicious && assessment.score > bestScore)
    ) {
      bestScore = assessment.score;
      bestRun = assessment.text;
      suspicious = assessment.suspicious;
    }
    start = end;
  }

  if (!suspicious) {
    const utf8Hit = detectLeadingUtf8Text(bytes);
    if (utf8Hit) {
      bestRun = utf8Hit.text;
      bestScore = 180;
      suspicious = true;
    }
  }

  return { bestRun, bestScore, printableRatio, suspicious, fallbackPreview };
}

function scanBitStream(channelName, bits) {
  const msb = analyzeLsbBytes(packBitsMsbFirst(bits));
  const lsb = analyzeLsbBytes(packBitsLsbFirst(bits));
  const chosen =
    lsb.suspicious && !msb.suspicious
      ? lsb
      : msb.suspicious && !lsb.suspicious
        ? msb
        : lsb.bestScore > msb.bestScore
          ? lsb
          : msb;

  return {
    channelName,
    asciiPreview: chosen.bestRun.length > 0 ? chosen.bestRun : chosen.fallbackPreview,
    printableRatio: chosen.printableRatio,
    suspicious: chosen.suspicious,
  };
}

/**
 * Fast row-major LSB preview across Red, Green, Blue, Alpha, and RGB Interleaved channels.
 */
export function scanLsbStego(img) {
  const pixels = rgbaBytesOf(img);
  if (!pixels || pixels.length < 4) return [];

  const MAX_BITS_PER_STREAM = 32768;
  const pixelCount = Math.floor(pixels.length / 4);
  const singleLimit = Math.min(pixelCount, MAX_BITS_PER_STREAM);
  const rgbPixelLimit = Math.min(pixelCount, Math.floor(MAX_BITS_PER_STREAM / 3));

  const rBits = new Uint8Array(singleLimit);
  const gBits = new Uint8Array(singleLimit);
  const bBits = new Uint8Array(singleLimit);
  const aBits = new Uint8Array(singleLimit);
  const rgbBits = new Uint8Array(rgbPixelLimit * 3);

  for (let i = 0; i < singleLimit; i++) {
    const off = i * 4;
    const r = pixels[off] & 1;
    const g = pixels[off + 1] & 1;
    const b = pixels[off + 2] & 1;
    const a = pixels[off + 3] & 1;
    rBits[i] = r;
    gBits[i] = g;
    bBits[i] = b;
    aBits[i] = a;
    if (i < rgbPixelLimit) {
      const ro = i * 3;
      rgbBits[ro] = r;
      rgbBits[ro + 1] = g;
      rgbBits[ro + 2] = b;
    }
  }

  return [
    scanBitStream("Red LSB", rBits),
    scanBitStream("Green LSB", gBits),
    scanBitStream("Blue LSB", bBits),
    scanBitStream("Alpha LSB", aBits),
    scanBitStream("RGB Interleaved LSB", rgbBits),
  ];
}

// ---------------------------------------------------------------------------
// 5. Pixel Traversal & High-Speed Bit Extraction (6 Scan Orders)
// ---------------------------------------------------------------------------

function scanIndexToPixel(idx, w, h, order) {
  switch (order) {
    case ZSTEG_SCAN_ORDER.xy:
      return { x: idx % w, y: Math.floor(idx / w) };
    case ZSTEG_SCAN_ORDER.yx:
      return { x: Math.floor(idx / h), y: idx % h };
    case ZSTEG_SCAN_ORDER.xY:
      return { x: idx % w, y: h - 1 - Math.floor(idx / w) };
    case ZSTEG_SCAN_ORDER.Yx:
      return { x: Math.floor(idx / h), y: h - 1 - (idx % h) };
    case ZSTEG_SCAN_ORDER.Xy:
      return { x: w - 1 - (idx % w), y: Math.floor(idx / w) };
    case ZSTEG_SCAN_ORDER.YX:
      return { x: w - 1 - Math.floor(idx / h), y: h - 1 - (idx % h) };
    default:
      return { x: idx % w, y: Math.floor(idx / w) };
  }
}

function pixelToScanIndex(x, y, w, h, order) {
  switch (order) {
    case ZSTEG_SCAN_ORDER.xy:
      return y * w + x;
    case ZSTEG_SCAN_ORDER.yx:
      return x * h + y;
    case ZSTEG_SCAN_ORDER.xY:
      return (h - 1 - y) * w + x;
    case ZSTEG_SCAN_ORDER.Yx:
      return x * h + (h - 1 - y);
    case ZSTEG_SCAN_ORDER.Xy:
      return y * w + (w - 1 - x);
    case ZSTEG_SCAN_ORDER.YX:
      return (w - 1 - x) * h + (h - 1 - y);
    default:
      return y * w + x;
  }
}

function isColMajorOrder(order) {
  return (
    order === ZSTEG_SCAN_ORDER.yx ||
    order === ZSTEG_SCAN_ORDER.Yx ||
    order === ZSTEG_SCAN_ORDER.YX
  );
}

function visitPixelIndices(w, h, order, visit) {
  switch (order) {
    case ZSTEG_SCAN_ORDER.xy:
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          if (!visit(row + x)) return;
        }
      }
      break;
    case ZSTEG_SCAN_ORDER.yx:
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          if (!visit(y * w + x)) return;
        }
      }
      break;
    case ZSTEG_SCAN_ORDER.xY:
      for (let y = h - 1; y >= 0; y--) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          if (!visit(row + x)) return;
        }
      }
      break;
    case ZSTEG_SCAN_ORDER.Yx:
      for (let x = 0; x < w; x++) {
        for (let y = h - 1; y >= 0; y--) {
          if (!visit(y * w + x)) return;
        }
      }
      break;
    case ZSTEG_SCAN_ORDER.Xy:
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = w - 1; x >= 0; x--) {
          if (!visit(row + x)) return;
        }
      }
      break;
    case ZSTEG_SCAN_ORDER.YX:
      for (let x = w - 1; x >= 0; x--) {
        for (let y = h - 1; y >= 0; y--) {
          if (!visit(y * w + x)) return;
        }
      }
      break;
    default:
      break;
  }
}

function flattenPlan(channelBits) {
  const chArr = [];
  const shArr = [];
  for (let i = 0; i < channelBits.length; i++) {
    const ch = channelBits[i][0];
    const shifts = channelBits[i][1];
    for (let j = 0; j < shifts.length; j++) {
      chArr.push(ch);
      shArr.push(shifts[j]);
    }
  }
  return { chArr, shArr, slotLen: chArr.length };
}

function extractRgbaMsbLsb(dims, order, channelBits, maxBytes) {
  const { w, h, pixels } = dims;
  const { chArr, shArr, slotLen } = flattenPlan(channelBits);
  if (maxBytes <= 0 || slotLen === 0) {
    return { msb: new Uint8Array(0), lsb: new Uint8Array(0) };
  }

  const totalPixels = w * h;
  const maxPossibleBytes = Math.min(maxBytes, Math.floor((totalPixels * slotLen) / 8));
  if (maxPossibleBytes <= 0) {
    return { msb: new Uint8Array(0), lsb: new Uint8Array(0) };
  }

  const msbOut = new Uint8Array(maxPossibleBytes);
  const lsbOut = new Uint8Array(maxPossibleBytes);
  let outPos = 0;
  let curMsb = 0;
  let curLsb = 0;
  let bitCount = 0;

  const feedPixel = (pxIdx) => {
    const base = pxIdx * 4;
    for (let s = 0; s < slotLen; s++) {
      const bit = (pixels[base + chArr[s]] >>> shArr[s]) & 1;
      curMsb = (curMsb << 1) | bit;
      curLsb |= bit << bitCount;
      bitCount++;
      if (bitCount === 8) {
        msbOut[outPos] = curMsb;
        lsbOut[outPos] = curLsb;
        outPos++;
        curMsb = 0;
        curLsb = 0;
        bitCount = 0;
        if (outPos >= maxPossibleBytes) return false;
      }
    }
    return true;
  };

  visitPixelIndices(w, h, order, feedPixel);
  return {
    msb: outPos === maxPossibleBytes ? msbOut : msbOut.subarray(0, outPos),
    lsb: outPos === maxPossibleBytes ? lsbOut : lsbOut.subarray(0, outPos),
  };
}

function extractRgbaSingle(dims, order, channelBits, msbFirst, invert, maxBytes, startBitOffset = 0) {
  const { w, h, pixels } = dims;
  const { chArr, shArr, slotLen } = flattenPlan(channelBits);
  if (maxBytes <= 0 || slotLen === 0) return new Uint8Array(0);

  const totalBits = w * h * slotLen;
  const skipBits = Math.max(0, startBitOffset | 0);
  if (skipBits >= totalBits) return new Uint8Array(0);

  const availBytes = Math.min(maxBytes, Math.floor((totalBits - skipBits) / 8));
  if (availBytes <= 0) return new Uint8Array(0);

  const out = new Uint8Array(availBytes);
  const xorBit = invert ? 1 : 0;
  let outPos = 0;
  let cur = 0;
  let bitCount = 0;
  let globalBit = 0;

  // Fast-forward directly by scan index when skipBits is large
  const startScanPx = Math.floor(skipBits / slotLen);
  const totalPixels = w * h;

  if (startScanPx > 0) {
    globalBit = startScanPx * slotLen;
    for (let scanIdx = startScanPx; scanIdx < totalPixels; scanIdx++) {
      const { x, y } = scanIndexToPixel(scanIdx, w, h, order);
      const base = (y * w + x) * 4;
      for (let s = 0; s < slotLen; s++) {
        if (globalBit < skipBits) {
          globalBit++;
          continue;
        }
        const bit = ((pixels[base + chArr[s]] >>> shArr[s]) & 1) ^ xorBit;
        if (msbFirst) cur = (cur << 1) | bit;
        else cur |= bit << bitCount;
        bitCount++;
        if (bitCount === 8) {
          out[outPos++] = cur;
          cur = 0;
          bitCount = 0;
          if (outPos >= availBytes) return out;
        }
      }
    }
    return out.subarray(0, outPos);
  }

  visitPixelIndices(w, h, order, (pxIdx) => {
    const base = pxIdx * 4;
    for (let s = 0; s < slotLen; s++) {
      if (globalBit < skipBits) {
        globalBit++;
        continue;
      }
      const bit = ((pixels[base + chArr[s]] >>> shArr[s]) & 1) ^ xorBit;
      if (msbFirst) cur = (cur << 1) | bit;
      else cur |= bit << bitCount;
      bitCount++;
      if (bitCount === 8) {
        out[outPos++] = cur;
        cur = 0;
        bitCount = 0;
        if (outPos >= availBytes) return false;
      }
    }
    return true;
  });

  return outPos === availBytes ? out : out.subarray(0, outPos);
}

function extractPaletteMsbLsb(indices, w, h, order, shifts, maxBytes) {
  if (!indices || indices.length < w * h || shifts.length === 0 || maxBytes <= 0) {
    return { msb: new Uint8Array(0), lsb: new Uint8Array(0) };
  }
  const cap = Math.min(maxBytes, Math.floor((w * h * shifts.length) / 8));
  if (cap <= 0) return { msb: new Uint8Array(0), lsb: new Uint8Array(0) };
  const msbOut = new Uint8Array(cap);
  const lsbOut = new Uint8Array(cap);
  let outPos = 0;
  let curMsb = 0;
  let curLsb = 0;
  let bitCount = 0;

  visitPixelIndices(w, h, order, (pxIdx) => {
    const val = indices[pxIdx];
    for (let s = 0; s < shifts.length; s++) {
      const bit = (val >>> shifts[s]) & 1;
      curMsb = (curMsb << 1) | bit;
      curLsb |= bit << bitCount;
      bitCount++;
      if (bitCount === 8) {
        msbOut[outPos] = curMsb;
        lsbOut[outPos] = curLsb;
        outPos++;
        curMsb = 0;
        curLsb = 0;
        bitCount = 0;
        if (outPos >= cap) return false;
      }
    }
    return true;
  });

  return { msb: msbOut.subarray(0, outPos), lsb: lsbOut.subarray(0, outPos) };
}

function extractPaletteSingle(indices, w, h, order, shifts, msbFirst, invert, maxBytes) {
  if (!indices || indices.length < w * h || shifts.length === 0 || maxBytes <= 0) return new Uint8Array(0);
  const cap = Math.min(maxBytes, Math.floor((w * h * shifts.length) / 8));
  if (cap <= 0) return new Uint8Array(0);
  const out = new Uint8Array(cap);
  const xorBit = invert ? 1 : 0;
  let outPos = 0;
  let cur = 0;
  let bitCount = 0;

  visitPixelIndices(w, h, order, (pxIdx) => {
    const val = indices[pxIdx];
    for (let s = 0; s < shifts.length; s++) {
      const bit = ((val >>> shifts[s]) & 1) ^ xorBit;
      if (msbFirst) cur = (cur << 1) | bit;
      else cur |= bit << bitCount;
      bitCount++;
      if (bitCount === 8) {
        out[outPos++] = cur;
        cur = 0;
        bitCount = 0;
        if (outPos >= cap) return false;
      }
    }
    return true;
  });

  return out.subarray(0, outPos);
}

function extractPaletteRawBytes(indices, w, h, order, maxBytes) {
  if (!indices || indices.length < w * h || maxBytes <= 0) return new Uint8Array(0);
  const cap = Math.min(maxBytes, w * h);
  const out = new Uint8Array(cap);
  let outPos = 0;
  visitPixelIndices(w, h, order, (pxIdx) => {
    out[outPos++] = indices[pxIdx];
    return outPos < cap;
  });
  return out.subarray(0, outPos);
}

// ---------------------------------------------------------------------------
// 6. Embedded ZIP / PNG / GZIP / Zlib / BZip2 Parsing Inside LSB Streams
// ---------------------------------------------------------------------------

const ZIP_LFH = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const ZIP_CDH = new Uint8Array([0x50, 0x4b, 0x01, 0x02]);
const ZIP_EOCD = new Uint8Array([0x50, 0x4b, 0x05, 0x06]);
const ZIP_DD = new Uint8Array([0x50, 0x4b, 0x07, 0x08]);
const GZIP_MAGIC = new Uint8Array([0x1f, 0x8b, 0x08]);
const BZIP2_MAGIC = new Uint8Array([0x42, 0x5a, 0x68]);
const BZIP2_BLK = new Uint8Array([0x31, 0x41, 0x59, 0x26, 0x53, 0x59]);
const BZIP2_EOS = new Uint8Array([0x17, 0x72, 0x45, 0x38, 0x50, 0x90]);

function extractUnicodePathExtra(extra, rawName) {
  let pos = 0;
  while (pos + 4 <= extra.length) {
    const headerId = readU16Le(extra, pos);
    const dataSize = readU16Le(extra, pos + 2);
    pos += 4;
    if (pos + dataSize > extra.length) break;
    const field = extra.subarray(pos, pos + dataSize);
    pos += dataSize;
    if (headerId === 0x7075 && field.length >= 5 && field[0] === 1) {
      const expectedCrc = readU32Le(field, 1);
      const utf8 = decodeUtf8Strict(field.subarray(5));
      if (utf8 && utf8.length > 0 && crc32(rawName) === expectedCrc) {
        return utf8;
      }
    }
  }
  return null;
}

function decodeZipFilename(rawName, extraPrimary, extraSecondary) {
  return (
    extractUnicodePathExtra(extraPrimary, rawName) ||
    extractUnicodePathExtra(extraSecondary, rawName) ||
    decodeUtf8Strict(rawName) ||
    decodeUtf8Lossy(rawName)
  );
}

function decompressZipPayload(method, compressed) {
  if (method === 0) {
    return compressed.length <= ZSTEG_MAX_DECOMPRESSED_BYTES ? compressed.slice() : null;
  }
  if (method === 8) {
    const inf = inflatePartial(compressed, { format: "raw", maxBytes: ZSTEG_MAX_DECOMPRESSED_BYTES });
    if (!inf.truncated && !inf.limitExceeded && !inf.error) {
      return inf.data;
    }
    return null;
  }
  return null;
}

function isPlausibleZipLfh(data, pos) {
  if (pos + 30 > data.length || !startsWithBytes(data, pos, ZIP_LFH)) return false;
  const version = readU16Le(data, pos + 4);
  const method = readU16Le(data, pos + 8);
  const fnLen = readU16Le(data, pos + 26);
  const exLen = readU16Le(data, pos + 28);
  return (
    version <= 63 &&
    (method === 0 || method === 8 || method === 9 || method === 12 || method === 14) &&
    fnLen >= 1 &&
    fnLen <= 512 &&
    exLen <= 4096
  );
}

function parseZipArchive(data) {
  if (!isPlausibleZipLfh(data, 0)) return { entries: [], exactLen: null };

  // 1. Central Directory + EOCD (authoritative sizes for data-descriptor ZIPs)
  let searchFrom = 30;
  while (searchFrom + 22 <= data.length) {
    const eocdPos = findSubslice(data, ZIP_EOCD, searchFrom);
    if (eocdPos < 0) break;
    searchFrom = eocdPos + 4;

    const totalEntries = readU16Le(data, eocdPos + 10);
    const cdSize = readU32Le(data, eocdPos + 12);
    const cdOffset = readU32Le(data, eocdPos + 16);
    const commentLen = readU16Le(data, eocdPos + 20);
    if (!totalEntries || cdOffset + cdSize > eocdPos) continue;
    if (!startsWithBytes(data, cdOffset, ZIP_CDH)) continue;

    const cdEnd = cdOffset + cdSize;
    const entries = [];
    let cdPos = cdOffset;
    while (cdPos + 46 <= cdEnd && entries.length < ZSTEG_MAX_ZIP_ENTRIES) {
      if (!startsWithBytes(data, cdPos, ZIP_CDH)) break;
      const method = readU16Le(data, cdPos + 10);
      const csize = readU32Le(data, cdPos + 20);
      const fnLen = readU16Le(data, cdPos + 28);
      const exLen = readU16Le(data, cdPos + 30);
      const cmLen = readU16Le(data, cdPos + 32);
      const localOff = readU32Le(data, cdPos + 42);

      const fnEnd = cdPos + 46 + fnLen;
      const exEnd = fnEnd + exLen;
      const nextCd = exEnd + cmLen;
      if (nextCd > cdEnd) break;

      const cdNameRaw = data.subarray(cdPos + 46, fnEnd);
      const cdExtra = data.subarray(fnEnd, exEnd);
      cdPos = nextCd;

      if (localOff + 30 > data.length || !startsWithBytes(data, localOff, ZIP_LFH)) continue;
      const lfhFnLen = readU16Le(data, localOff + 26);
      const lfhExLen = readU16Le(data, localOff + 28);
      const lfhFnEnd = localOff + 30 + lfhFnLen;
      const payloadStart = lfhFnEnd + lfhExLen;
      const payloadEnd = payloadStart + csize;
      if (payloadEnd > data.length) continue;

      const lfhExtra = data.subarray(lfhFnEnd, payloadStart);
      const filename = decodeZipFilename(cdNameRaw, lfhExtra, cdExtra);
      if (filename.endsWith("/") && csize === 0) continue;

      const content = decompressZipPayload(method, data.subarray(payloadStart, payloadEnd));
      if (content !== null) entries.push({ name: filename, data: content });
    }

    if (entries.length > 0) {
      return { entries, exactLen: Math.min(data.length, eocdPos + 22 + commentLen) };
    }
  }

  // 2. Sequential LFH fallback (including streaming raw-deflate for data descriptors)
  const entries = [];
  let cur = 0;
  while (cur + 30 <= data.length && startsWithBytes(data, cur, ZIP_LFH) && entries.length < ZSTEG_MAX_ZIP_ENTRIES) {
    const flags = readU16Le(data, cur + 6);
    const method = readU16Le(data, cur + 8);
    const csize = readU32Le(data, cur + 18);
    const usizeHdr = readU32Le(data, cur + 22);
    const fnLen = readU16Le(data, cur + 26);
    const exLen = readU16Le(data, cur + 28);

    const fnEnd = cur + 30 + fnLen;
    const payloadStart = fnEnd + exLen;
    if (payloadStart > data.length) break;

    const nameRaw = data.subarray(cur + 30, fnEnd);
    const lfhExtra = data.subarray(fnEnd, payloadStart);
    const filename = decodeZipFilename(nameRaw, lfhExtra, new Uint8Array(0));

    if (csize > 0) {
      const payloadEnd = payloadStart + csize;
      if (payloadEnd > data.length) break;
      const content = decompressZipPayload(method, data.subarray(payloadStart, payloadEnd));
      if (content === null) break;
      if (!(filename.endsWith("/") && content.length === 0)) {
        entries.push({ name: filename, data: content });
      }
      cur = payloadEnd;
      if ((flags & 0x0008) !== 0) {
        cur += startsWithBytes(data, cur, ZIP_DD) ? 16 : 12;
      }
    } else if ((flags & 0x0008) !== 0 && method === 8) {
      const inf = inflatePartial(data.subarray(payloadStart), {
        format: "raw",
        maxBytes: ZSTEG_MAX_DECOMPRESSED_BYTES,
      });
      if (inf.truncated || inf.limitExceeded || inf.error) break;
      entries.push({ name: filename, data: inf.data });
      cur = payloadStart + inf.bytesConsumed;
      cur += startsWithBytes(data, cur, ZIP_DD) ? 16 : 12;
    } else if (usizeHdr === 0) {
      if (!filename.endsWith("/")) entries.push({ name: filename, data: new Uint8Array(0) });
      cur = payloadStart;
    } else {
      break;
    }
  }

  return entries.length > 0 ? { entries, exactLen: Math.min(data.length, cur) } : { entries: [], exactLen: null };
}

function carveEmbeddedPng(data) {
  if (data.length < 33 || !startsWithBytes(data, 0, PNG_SIGNATURE)) return null;
  const ihdrLen = readU32Be(data, 8);
  if (ihdrLen !== 13 || data[12] !== 0x49 || data[13] !== 0x48 || data[14] !== 0x44 || data[15] !== 0x52) {
    return null;
  }
  const w = readU32Be(data, 16);
  const h = readU32Be(data, 20);
  if (!w || !h || w > 65535 || h > 65535) return null;

  let pos = 8;
  let sawIdat = false;
  while (pos + 12 <= data.length) {
    const len = readU32Be(data, pos);
    const t0 = data[pos + 4];
    const t1 = data[pos + 5];
    const t2 = data[pos + 6];
    const t3 = data[pos + 7];
    if (!isAsciiAlpha(t0) || !isAsciiAlpha(t1) || !isAsciiAlpha(t2) || !isAsciiAlpha(t3)) break;
    const next = pos + 12 + len;
    if (next > data.length || next < pos + 12) break;
    if (t0 === 0x49 && t1 === 0x44 && t2 === 0x41 && t3 === 0x54) sawIdat = true;
    pos = next;
    if (t0 === 0x49 && t1 === 0x45 && t2 === 0x4e && t3 === 0x44) return data.slice(0, pos);
  }
  return sawIdat ? data.slice(0, pos) : null;
}

function tryInflateGzipLsb(data) {
  if (data.length < 18 || !startsWithBytes(data, 0, GZIP_MAGIC) || (data[3] & 0xe0) !== 0) return null;
  const inf = inflatePartial(data, { format: "gzip", maxBytes: ZSTEG_MAX_DECOMPRESSED_BYTES });
  if (inf.truncated || inf.limitExceeded || inf.error || inf.data.length === 0) return null;
  return { inflated: inf.data, consumed: Math.max(18, Math.min(data.length, inf.bytesConsumed)) };
}

function tryInflateZlibLsb(data) {
  if (data.length < 8) return null;
  const cmf = data[0];
  const flg = data[1];
  if ((cmf & 0x0f) !== 8 || (cmf >>> 4) > 7 || (((cmf << 8) | flg) % 31) !== 0 || (flg & 0x20) !== 0) {
    return null;
  }
  const inf = inflatePartial(data, { format: "zlib", maxBytes: ZSTEG_MAX_DECOMPRESSED_BYTES });
  if (inf.truncated || inf.limitExceeded || inf.error || inf.adlerOk !== true || inf.data.length < 8) {
    return null;
  }
  return { inflated: inf.data, consumed: inf.bytesConsumed };
}

function isBzip2Header(data, pos = 0) {
  return (
    pos + 10 <= data.length &&
    startsWithBytes(data, pos, BZIP2_MAGIC) &&
    data[pos + 3] >= 0x31 &&
    data[pos + 3] <= 0x39 &&
    startsWithBytes(data, pos + 4, BZIP2_BLK)
  );
}

function carveBzip2Stream(data) {
  if (!isBzip2Header(data, 0)) return null;
  const rel = findSubslice(data, BZIP2_EOS, 10);
  const end = rel >= 0 ? Math.min(data.length, rel + 10) : data.length;
  return data.slice(0, end);
}

function previewDecompressedBytes(prefixLabel, bytes) {
  const flag = findFlagSubstring(bytes);
  if (flag) return `${prefixLabel}: ${flag.text}`;
  if (startsWithBytes(bytes, 0, PNG_SIGNATURE)) {
    return `${prefixLabel}: Embedded PNG (${bytes.length} bytes)`;
  }
  const utf8 = decodeUtf8Strict(bytes);
  if (utf8 !== null) {
    const trimmed = utf8.trim();
    let total = 0;
    let printable = 0;
    for (const ch of trimmed) {
      total++;
      const cp = ch.codePointAt(0);
      if (!isControlCp(cp) || cp === 0x0a || cp === 0x0d || cp === 0x09) printable++;
    }
    if (total > 0 && Math.floor((printable * 100) / total) >= 85) {
      return `${prefixLabel}: ${Array.from(trimmed).slice(0, 120).join("")}`;
    }
  }
  return `${prefixLabel} (${bytes.length} bytes)`;
}

function sniffMagicPrefix(bytes) {
  const head = bytes.subarray(0, Math.min(bytes.length, 64));

  const zipPos = findSubslice(head, ZIP_LFH, 0);
  if (zipPos >= 0 && isPlausibleZipLfh(bytes, zipPos)) {
    return { kind: ZSTEG_PAYLOAD_KIND.zipArchive, offset: zipPos };
  }
  const pngPos = findSubslice(head, PNG_SIGNATURE, 0);
  if (
    pngPos >= 0 &&
    pngPos + 16 <= bytes.length &&
    bytes[pngPos + 12] === 0x49 &&
    bytes[pngPos + 13] === 0x48 &&
    bytes[pngPos + 14] === 0x44 &&
    bytes[pngPos + 15] === 0x52
  ) {
    return { kind: ZSTEG_PAYLOAD_KIND.pngImage, offset: pngPos };
  }
  const gzPos = findSubslice(head, GZIP_MAGIC, 0);
  if (gzPos >= 0 && gzPos + 4 <= bytes.length && (bytes[gzPos + 3] & 0xe0) === 0) {
    return { kind: ZSTEG_PAYLOAD_KIND.gzipArchive, offset: gzPos };
  }
  const bzPos = findSubslice(head, BZIP2_MAGIC, 0);
  if (bzPos >= 0 && isBzip2Header(bytes, bzPos)) {
    return { kind: ZSTEG_PAYLOAD_KIND.bzip2Archive, offset: bzPos };
  }
  if (bytes.length >= 12) {
    const lim = Math.min(bytes.length - 1, 16);
    for (let pos = 0; pos < lim; pos++) {
      if (
        bytes[pos] === 0x78 &&
        (bytes[pos + 1] === 0x01 || bytes[pos + 1] === 0x5e || bytes[pos + 1] === 0x9c || bytes[pos + 1] === 0xda) &&
        tryInflateZlibLsb(bytes.subarray(pos)) !== null
      ) {
        return { kind: ZSTEG_PAYLOAD_KIND.zlibStream, offset: pos };
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 7. Pixel Location & Real 8-Bit Binary Proof Step Generation
// ---------------------------------------------------------------------------

function channelLetter(ch) {
  return ch === 0 ? "R" : ch === 1 ? "G" : ch === 2 ? "B" : ch === 3 ? "A" : "?";
}

function channelLabelZhEn(ch, isPaletteIndex) {
  if (isPaletteIndex) return ["索引(Idx)", "Idx"];
  if (ch === 0) return ["红(R)", "R"];
  if (ch === 1) return ["绿(G)", "G"];
  if (ch === 2) return ["蓝(B)", "B"];
  if (ch === 3) return ["透(A)", "A"];
  return ["?", "?"];
}

function bitsFromMask(mask, highToLow) {
  const out = [];
  if (highToLow) {
    for (let bit = 7; bit >= 0; bit--) {
      if ((mask & (1 << bit)) !== 0) out.push(bit);
    }
  } else {
    for (let bit = 0; bit < 8; bit++) {
      if ((mask & (1 << bit)) !== 0) out.push(bit);
    }
  }
  return out;
}

function formatBitmaskSpec(channels, highToLow) {
  if (channels.length === 0) return "";
  const firstMask = channels[0][1];
  const allSame = channels.every(([, m]) => m === firstMask);
  if (allSame) {
    const bits = bitsFromMask(firstMask, highToLow);
    const hex = firstMask.toString(16).toUpperCase().padStart(2, "0");
    return `bits[${bits.join(",")}] (0x${hex})`;
  }
  const parts = channels.map(([ch, m]) => `${channelLetter(ch)}:[${bitsFromMask(m, highToLow).join(",")}]`);
  return `mask(${parts.join("+")})`;
}

function channelLayoutFromBits(channelBits) {
  const masks = [0, 0, 0, 0];
  const order = [0, 1, 2, 3];
  let count = 0;
  for (let i = 0; i < channelBits.length; i++) {
    const ch = channelBits[i][0];
    const shifts = channelBits[i][1];
    if (ch >= 0 && ch < 4 && count < 4) {
      order[count++] = ch;
      for (let j = 0; j < shifts.length; j++) {
        if (shifts[j] >= 0 && shifts[j] < 8) masks[ch] |= 1 << shifts[j];
      }
    }
  }
  let fill = count;
  for (let ch = 0; ch < 4 && fill < 4; ch++) {
    if (!order.slice(0, count).includes(ch)) order[fill++] = ch;
  }
  return { channelMasks: masks, channelOrder: order, channelCount: count };
}

function computeDirectionArrow(order, startPixel, endPixel, bbox) {
  const singleRow = bbox.y0 === bbox.y1;
  const singleCol = bbox.x0 === bbox.x1;
  let dx = 1;
  let dy = 0;
  switch (order) {
    case ZSTEG_SCAN_ORDER.xy:
    case ZSTEG_SCAN_ORDER.xY:
      dx = 1;
      dy = 0;
      break;
    case ZSTEG_SCAN_ORDER.Xy:
      dx = -1;
      dy = 0;
      break;
    case ZSTEG_SCAN_ORDER.yx:
      dx = 0;
      dy = 1;
      break;
    case ZSTEG_SCAN_ORDER.Yx:
    case ZSTEG_SCAN_ORDER.YX:
      dx = 0;
      dy = -1;
      break;
    default:
      break;
  }

  if (singleRow || singleCol) {
    return {
      from: { x: startPixel.x, y: startPixel.y },
      to: { x: endPixel.x, y: endPixel.y },
      dx,
      dy,
    };
  }

  // Multi-row / multi-column: draw a clear primary-scan direction arrow inside the bbox
  let toX = endPixel.x;
  let toY = endPixel.y;
  if (!isColMajorOrder(order)) {
    toX = dx > 0 ? bbox.x1 : bbox.x0;
    toY = startPixel.y;
    if (toX === startPixel.x) {
      toX = endPixel.x;
      toY = endPixel.y;
    }
  } else {
    toX = startPixel.x;
    toY = dy > 0 ? bbox.y1 : bbox.y0;
    if (toY === startPixel.y) {
      toX = endPixel.x;
      toY = endPixel.y;
    }
  }
  return {
    from: { x: startPixel.x, y: startPixel.y },
    to: { x: toX, y: toY },
    dx,
    dy,
  };
}

function computePixelStegoLocation(w, h, detail) {
  const totalPixels = w * h;
  let bpp = 0;
  for (let i = 0; i < detail.channelBits.length; i++) bpp += detail.channelBits[i][1].length;
  bpp = Math.max(1, bpp);

  const startBitIndex = detail.payloadByteOffset * 8;
  const bitCount = detail.payloadByteLen * 8;
  const maxPx = Math.max(0, totalPixels - 1);

  const firstScanPx = Math.min(maxPx, Math.floor(startBitIndex / bpp));
  const lastScanPx =
    bitCount === 0 ? firstScanPx : Math.min(maxPx, Math.floor((startBitIndex + bitCount - 1) / bpp));
  const pixelCount = totalPixels === 0 ? 0 : Math.max(0, lastScanPx - firstScanPx) + 1;

  const order = detail.scanOrder;
  const startPixel = scanIndexToPixel(firstScanPx, w, h, order);
  const endPixel = scanIndexToPixel(lastScanPx, w, h, order);

  let bbox;
  if (isColMajorOrder(order)) {
    const x0 = Math.min(startPixel.x, endPixel.x);
    const x1 = Math.max(startPixel.x, endPixel.x);
    if (startPixel.x === endPixel.x) {
      bbox = { x0, y0: Math.min(startPixel.y, endPixel.y), x1, y1: Math.max(startPixel.y, endPixel.y) };
    } else {
      bbox = { x0, y0: 0, x1, y1: Math.max(0, h - 1) };
    }
  } else {
    const y0 = Math.min(startPixel.y, endPixel.y);
    const y1 = Math.max(startPixel.y, endPixel.y);
    if (startPixel.y === endPixel.y) {
      bbox = { x0: Math.min(startPixel.x, endPixel.x), y0, x1: Math.max(startPixel.x, endPixel.x), y1 };
    } else {
      bbox = { x0: 0, y0, x1: Math.max(0, w - 1), y1 };
    }
  }

  const coveragePercent =
    totalPixels === 0 ? 0 : Math.max(0, Math.min(100, (pixelCount * 100) / totalPixels));
  const channels = detail.channelBits.map(([ch, shifts]) => ({
    channelIndex: ch,
    channel: detail.isPaletteIndex ? "Idx" : channelLetter(ch),
    bitMask: detail.channelMasks[ch] || 0,
    bits: shifts.slice(),
  }));

  return {
    imageWidth: w,
    imageHeight: h,
    scanOrder: order,
    channelMasks: detail.channelMasks.slice(),
    channelOrder: detail.channelOrder.slice(),
    channelCount: Math.max(1, Math.min(4, detail.channelCount)),
    msbFirst: detail.msbFirst,
    invert: Boolean(detail.invert),
    isPaletteIndex: Boolean(detail.isPaletteIndex),
    startPixel,
    endPixel,
    bbox,
    directionArrow: computeDirectionArrow(order, startPixel, endPixel, bbox),
    startBitIndex,
    bitCount,
    bitsPerPixel: bpp,
    pixelCount,
    totalPixels,
    coveragePercent,
    payloadByteOffset: detail.payloadByteOffset,
    payloadByteLen: detail.payloadByteLen,
    channels,
  };
}

/**
 * Converts a discovered `PixelStegoLocation` into a ready-to-run `extractCustomLsb` config.
 */
export function locationToCustomLsbConfig(loc) {
  const needed = Math.max(
    4096,
    Math.min(ZSTEG_MAX_CARVE_BYTES, (loc.payloadByteOffset || 0) + (loc.payloadByteLen || 0))
  );
  return {
    channelMasks: (loc.channelMasks || [1, 1, 1, 0]).slice(0, 4),
    channelOrder: (loc.channelOrder || [0, 1, 2, 3]).slice(0, 4),
    channelCount: Math.max(1, Math.min(4, loc.channelCount || 3)),
    scanOrder: loc.scanOrder || ZSTEG_SCAN_ORDER.xy,
    msbFirst: loc.msbFirst !== false,
    invert: Boolean(loc.invert),
    byteOffset: 0,
    bitOffset: 0,
    maxBytes: needed,
  };
}

function describeByteChar(payload, idx) {
  if (!payload || idx >= payload.length) return "?";
  const b = payload[idx];
  if (startsWithBytes(payload, 0, ZIP_LFH) && idx < 4) {
    return idx === 0 ? "'P' (ZIP)" : idx === 1 ? "'K' (ZIP)" : idx === 2 ? "0x03 (ZIP)" : "0x04 (ZIP)";
  }
  if (startsWithBytes(payload, 0, PNG_SIGNATURE) && idx < 4) {
    return idx === 0 ? "0x89 (PNG)" : idx === 1 ? "'P' (PNG)" : idx === 2 ? "'N' (PNG)" : "'G' (PNG)";
  }
  if (startsWithBytes(payload, 0, GZIP_MAGIC) && idx < 3) {
    return idx === 0 ? "0x1F (GZIP)" : idx === 1 ? "0x8B (GZIP)" : "0x08 (Deflate)";
  }
  if (startsWithBytes(payload, 0, BZIP2_MAGIC) && idx < 4) {
    return `'${String.fromCharCode(b)}' (BZip2)`;
  }
  if (isPrintableAscii(b)) return `'${String.fromCharCode(b)}'`;

  const utf8 = decodeUtf8Strict(payload);
  if (utf8 !== null) {
    let cursor = 0;
    for (const ch of utf8) {
      const byteLen = encodeUtf8(ch).length;
      if (idx >= cursor && idx < cursor + byteLen) {
        return `UTF-8 '${ch}' (${idx - cursor + 1}/${byteLen})`;
      }
      cursor += byteLen;
    }
  }
  return `0x${b.toString(16).toUpperCase().padStart(2, "0")}`;
}

function buildPixelProofSteps(dims, paletteIndices, detail, loc, maxSteps = DEFAULT_MAX_PROOF_STEPS) {
  const { w, h, pixels } = dims;
  const flatSlots = [];
  for (let i = 0; i < detail.channelBits.length; i++) {
    const ch = detail.channelBits[i][0];
    const shifts = detail.channelBits[i][1];
    for (let j = 0; j < shifts.length; j++) flatSlots.push([ch, shifts[j]]);
  }
  if (flatSlots.length === 0) return [];

  const bpp = flatSlots.length;
  const totalPixels = w * h;
  const stepCount = Math.min(detail.payloadByteLen, maxSteps);
  const steps = [];

  for (let byteI = 0; byteI < stepCount; byteI++) {
    const byteStartBit = (detail.payloadByteOffset + byteI) * 8;
    const bitSamples = [];
    let assembled = 0;

    for (let k = 0; k < 8; k++) {
      const globalBit = byteStartBit + k;
      const scanPxIdx = Math.floor(globalBit / bpp);
      if (scanPxIdx >= totalPixels) break;

      const [ch, shift] = flatSlots[globalBit % bpp];
      const { x: pxX, y: pxY } = scanIndexToPixel(scanPxIdx, w, h, loc.scanOrder);
      const linearIdx = pxY * w + pxX;
      const rawVal = detail.isPaletteIndex
        ? paletteIndices && linearIdx < paletteIndices.length
          ? paletteIndices[linearIdx]
          : 0
        : pixels[linearIdx * 4 + ch] || 0;

      const rawBit = (rawVal >>> shift) & 1;
      const effBit = rawBit ^ (detail.invert ? 1 : 0);
      if (loc.msbFirst) assembled = (assembled << 1) | effBit;
      else assembled |= effBit << k;

      const bitChar = effBit !== 0 ? "1" : "0";
      const bitMask = 1 << shift;
      const prev = bitSamples.length > 0 ? bitSamples[bitSamples.length - 1] : null;
      if (prev && prev.x === pxX && prev.y === pxY && prev.channelIndex === ch) {
        prev.bitMask |= bitMask;
        prev.bitPositions.push(shift);
        prev.extractedBits += bitChar;
      } else {
        const [lblZh, lblEn] = channelLabelZhEn(ch, detail.isPaletteIndex);
        bitSamples.push({
          pixel: { x: pxX, y: pxY },
          x: pxX,
          y: pxY,
          channelIndex: ch,
          channelLabelZh: lblZh,
          channelLabelEn: lblEn,
          rawValue: rawVal,
          rawBinary: rawVal.toString(2).padStart(8, "0"),
          bitMask,
          bitPositions: [shift],
          extractedBits: bitChar,
        });
      }
    }

    if (bitSamples.length === 0) break;

    const bitsStr = assembled.toString(2).padStart(8, "0");
    const hexStr = `0x${assembled.toString(16).toUpperCase().padStart(2, "0")}`;
    const charDisp = describeByteChar(detail.payloadSample, byteI);
    const firstPx = bitSamples[0].pixel;
    const lastPx = bitSamples[bitSamples.length - 1].pixel;

    const packNoteZh = loc.msbFirst
      ? detail.invert
        ? "按位取反后依次拼得"
        : "按高位优先依次拼得"
      : detail.invert
        ? "按位取反并低位优先拼得"
        : "按低位优先反序拼得";
    const packNoteEn = loc.msbFirst
      ? detail.invert
        ? "Inverted MSB-first ->"
        : "MSB-first ->"
      : detail.invert
        ? "Inverted LSB-first ->"
        : "LSB-first reversed ->";

    const samePx = firstPx.x === lastPx.x && firstPx.y === lastPx.y;
    const pxSpanZh = samePx
      ? `像素 (${firstPx.x},${firstPx.y})`
      : `像素 (${firstPx.x},${firstPx.y})..(${lastPx.x},${lastPx.y})`;
    const pxSpanEn = samePx
      ? `pixel (${firstPx.x},${firstPx.y})`
      : `pixels (${firstPx.x},${firstPx.y})..(${lastPx.x},${lastPx.y})`;

    steps.push({
      byteIndex: byteI,
      titleZh: `第 ${byteI + 1} 字节 → ${charDisp} (${hexStr})`,
      titleEn: `Byte #${byteI + 1} → ${charDisp} (${hexStr})`,
      detailZh: `从${pxSpanZh}抽取 8 位，${packNoteZh} ${bitsStr} = ${hexStr} (${charDisp})`,
      detailEn: `Extract 8 bits from ${pxSpanEn}, ${packNoteEn} ${bitsStr} = ${hexStr} (${charDisp})`,
      bitSamples,
      assembledBits: bitsStr,
      resultByte: assembled,
      resultByteHex: hexStr,
      resultChar: charDisp,
    });
  }

  return steps;
}

// ---------------------------------------------------------------------------
// 8. Zsteg Deep Scanner & Custom Bit-Mask LSB Extractor
// ---------------------------------------------------------------------------

function makeZstegLabel(spec) {
  const pack = spec.msbFirst ? "msb" : "lsb";
  const inv = spec.invert ? ",inv" : "";
  return `${spec.bitSpec},${spec.channelSpec.toLowerCase()},${pack},${spec.scanOrder}${inv}`;
}

function evaluateZstegStream(prefixBytes, spec, fullExtractor) {
  if (!prefixBytes || prefixBytes.length === 0) return null;

  // 1. Archive / file signatures first (re-extract up to 2 MiB on hit)
  const magic = sniffMagicPrefix(prefixBytes);
  if (magic) {
    const full = fullExtractor();
    const slice = magic.offset < full.length ? full.subarray(magic.offset) : new Uint8Array(0);

    if (magic.kind === ZSTEG_PAYLOAD_KIND.zipArchive) {
      const { entries, exactLen } = parseZipArchive(slice);
      if (entries.length > 0) {
        const carvedLen = exactLen || slice.length;
        const carved = slice.slice(0, carvedLen);
        let firstPreview = null;
        for (const entry of entries) {
          const fl = findFlagSubstring(entry.data);
          if (fl) {
            firstPreview = `ZIP [${entry.name} (${entry.data.length}B)]: ${fl.text}`;
            break;
          }
        }
        if (!firstPreview) {
          const e0 = entries[0];
          firstPreview = previewDecompressedBytes(`ZIP [${e0.name} (${e0.data.length}B)]`, e0.data);
        }
        return {
          label: makeZstegLabel(spec),
          scanOrder: spec.scanOrder,
          channelSpec: spec.channelSpec,
          bitSpec: spec.bitSpec,
          msbFirst: spec.msbFirst,
          payloadKind: ZSTEG_PAYLOAD_KIND.zipArchive,
          preview: firstPreview,
          confidence: magic.offset === 0 ? 1.0 : 0.96,
          carvedBytes: carved,
          zipEntries: entries,
          payloadByteOffset: magic.offset,
          payloadByteLen: carvedLen,
          payloadSample: carved.slice(0, Math.min(64, carved.length)),
        };
      }
    } else if (magic.kind === ZSTEG_PAYLOAD_KIND.pngImage) {
      const pngBytes = carveEmbeddedPng(slice);
      if (pngBytes) {
        const w = readU32Be(pngBytes, 16) || 0;
        const h = readU32Be(pngBytes, 20) || 0;
        return {
          label: makeZstegLabel(spec),
          scanOrder: spec.scanOrder,
          channelSpec: spec.channelSpec,
          bitSpec: spec.bitSpec,
          msbFirst: spec.msbFirst,
          payloadKind: ZSTEG_PAYLOAD_KIND.pngImage,
          preview: `PNG ${w}x${h} (${pngBytes.length} bytes)`,
          confidence: magic.offset === 0 ? 0.99 : 0.94,
          carvedBytes: pngBytes,
          zipEntries: [],
          payloadByteOffset: magic.offset,
          payloadByteLen: pngBytes.length,
          payloadSample: pngBytes.slice(0, Math.min(64, pngBytes.length)),
        };
      }
    } else if (magic.kind === ZSTEG_PAYLOAD_KIND.gzipArchive) {
      const gz = tryInflateGzipLsb(slice);
      if (gz) {
        const carved = slice.slice(0, gz.consumed);
        return {
          label: makeZstegLabel(spec),
          scanOrder: spec.scanOrder,
          channelSpec: spec.channelSpec,
          bitSpec: spec.bitSpec,
          msbFirst: spec.msbFirst,
          payloadKind: ZSTEG_PAYLOAD_KIND.gzipArchive,
          preview: previewDecompressedBytes("GZIP", gz.inflated),
          confidence: magic.offset === 0 ? 0.98 : 0.93,
          carvedBytes: carved,
          zipEntries: [],
          payloadByteOffset: magic.offset,
          payloadByteLen: gz.consumed,
          payloadSample: carved.slice(0, Math.min(64, carved.length)),
        };
      }
    } else if (magic.kind === ZSTEG_PAYLOAD_KIND.bzip2Archive) {
      const bz = carveBzip2Stream(slice);
      if (bz) {
        return {
          label: makeZstegLabel(spec),
          scanOrder: spec.scanOrder,
          channelSpec: spec.channelSpec,
          bitSpec: spec.bitSpec,
          msbFirst: spec.msbFirst,
          payloadKind: ZSTEG_PAYLOAD_KIND.bzip2Archive,
          preview: `BZip2 stream (${bz.length} bytes)`,
          confidence: magic.offset === 0 ? 0.96 : 0.91,
          carvedBytes: bz,
          zipEntries: [],
          payloadByteOffset: magic.offset,
          payloadByteLen: bz.length,
          payloadSample: bz.slice(0, Math.min(64, bz.length)),
        };
      }
    } else if (magic.kind === ZSTEG_PAYLOAD_KIND.zlibStream) {
      const zl = tryInflateZlibLsb(slice);
      if (zl) {
        const carved = slice.slice(0, zl.consumed);
        return {
          label: makeZstegLabel(spec),
          scanOrder: spec.scanOrder,
          channelSpec: spec.channelSpec,
          bitSpec: spec.bitSpec,
          msbFirst: spec.msbFirst,
          payloadKind: ZSTEG_PAYLOAD_KIND.zlibStream,
          preview: previewDecompressedBytes("Zlib", zl.inflated),
          confidence: magic.offset === 0 ? 0.95 : 0.9,
          carvedBytes: carved,
          zipEntries: [],
          payloadByteOffset: magic.offset,
          payloadByteLen: zl.consumed,
          payloadSample: carved.slice(0, Math.min(64, carved.length)),
        };
      }
    }
  }

  // 2. Scan for FlagText / ReadableText runs
  let bestText = null;
  let start = 0;
  while (start < prefixBytes.length) {
    if (!isPrintableAscii(prefixBytes[start])) {
      start++;
      continue;
    }
    let end = start;
    while (end < prefixBytes.length && isPrintableAscii(prefixBytes[end])) end++;
    const assessment = assessAsciiRun(prefixBytes.subarray(start, end), start, prefixBytes.subarray(end));
    if (assessment.suspicious) {
      if (
        !bestText ||
        (assessment.isFlag && !bestText.isFlag) ||
        (assessment.isFlag === bestText.isFlag && assessment.score > bestText.score)
      ) {
        bestText = assessment;
      }
    }
    start = end;
  }

  if (bestText) {
    const sampleEnd = Math.min(prefixBytes.length, bestText.byteOffset + Math.min(bestText.byteLen, 64));
    return {
      label: makeZstegLabel(spec),
      scanOrder: spec.scanOrder,
      channelSpec: spec.channelSpec,
      bitSpec: spec.bitSpec,
      msbFirst: spec.msbFirst,
      payloadKind: bestText.isFlag ? ZSTEG_PAYLOAD_KIND.flagText : ZSTEG_PAYLOAD_KIND.readableText,
      preview: bestText.text,
      confidence: bestText.confidence,
      carvedBytes: null,
      zipEntries: [],
      payloadByteOffset: bestText.byteOffset,
      payloadByteLen: bestText.byteLen,
      payloadSample: prefixBytes.slice(bestText.byteOffset, sampleEnd),
    };
  }

  // 3. Leading valid multibyte UTF-8 text
  const utf8Hit = detectLeadingUtf8Text(prefixBytes);
  if (utf8Hit) {
    const encodedLen = encodeUtf8(utf8Hit.text).length;
    return {
      label: makeZstegLabel(spec),
      scanOrder: spec.scanOrder,
      channelSpec: spec.channelSpec,
      bitSpec: spec.bitSpec,
      msbFirst: spec.msbFirst,
      payloadKind: ZSTEG_PAYLOAD_KIND.readableText,
      preview: utf8Hit.text,
      confidence: utf8Hit.confidence,
      carvedBytes: null,
      zipEntries: [],
      payloadByteOffset: 0,
      payloadByteLen: encodedLen,
      payloadSample: prefixBytes.slice(0, Math.min(64, Math.min(encodedLen, prefixBytes.length))),
    };
  }

  return null;
}

function findingRankScore(f) {
  const hasZipFlag = f.zipEntries.some((e) => findFlagSubstring(e.data) !== null);
  let base = 500;
  if (f.payloadKind === ZSTEG_PAYLOAD_KIND.zipArchive) base = hasZipFlag ? 1050 : 940;
  else if (f.payloadKind === ZSTEG_PAYLOAD_KIND.flagText) base = 1000;
  else if (f.payloadKind === ZSTEG_PAYLOAD_KIND.pngImage) base = 920;
  else if (f.payloadKind === ZSTEG_PAYLOAD_KIND.gzipArchive) base = 880;
  else if (f.payloadKind === ZSTEG_PAYLOAD_KIND.bzip2Archive) base = 860;
  else if (f.payloadKind === ZSTEG_PAYLOAD_KIND.zlibStream) base = 840;
  const simpleBonus = f.bitSpec === "b1" ? 15 : 0;
  return base + Math.floor(f.confidence * 100) + simpleBonus;
}

function findingDedupKey(f) {
  if (f.payloadKind === ZSTEG_PAYLOAD_KIND.zipArchive) {
    const names = f.zipEntries.map((e) => `${e.name}:${e.data.length}`).join("|");
    return `${f.payloadKind}:zip:${names}`;
  }
  if (
    f.payloadKind === ZSTEG_PAYLOAD_KIND.pngImage ||
    f.payloadKind === ZSTEG_PAYLOAD_KIND.gzipArchive ||
    f.payloadKind === ZSTEG_PAYLOAD_KIND.bzip2Archive ||
    f.payloadKind === ZSTEG_PAYLOAD_KIND.zlibStream
  ) {
    const h = f.carvedBytes ? crc32(f.carvedBytes).toString(16).padStart(8, "0") : "00000000";
    return `${f.payloadKind}:carved:${h}:${f.preview}`;
  }
  return `${f.payloadKind}:${f.preview.trim()}`;
}

/**
 * Full zsteg-class deep pixel bit-plane scanner across all 6 scan orders, MSB/LSB,
 * channel permutations, multi-bit depths, palette indices, and auto-detected sparse bitmasks.
 * Every returned finding includes exact `location` (`PixelStegoLocation`) and real-pixel
 * 8-bit binary reconstruction `proofSteps` (up to first 16 bytes).
 *
 * @param {object} img Decoded RGBA buffer `{ width, height, data }`
 * @param {Uint8Array | { paletteIndices?: Uint8Array | null, maxFindings?: number, maxProofSteps?: number }} [opts]
 */
export function scanZstegDeep(img, opts = {}) {
  const dims = effectiveDims(img);
  if (!dims) return [];
  const { w, h, pixels } = dims;

  const paletteIndices =
    opts instanceof Uint8Array
      ? opts
      : opts && opts.paletteIndices instanceof Uint8Array
        ? opts.paletteIndices
        : null;
  const maxFindings =
    opts && typeof opts === "object" && !(opts instanceof Uint8Array) && Number.isInteger(opts.maxFindings)
      ? opts.maxFindings
      : ZSTEG_MAX_FINDINGS;
  const maxProofSteps =
    opts && typeof opts === "object" && !(opts instanceof Uint8Array) && Number.isInteger(opts.maxProofSteps)
      ? opts.maxProofSteps
      : DEFAULT_MAX_PROOF_STEPS;

  // Detect constant alpha channel once to avoid redundant pure-alpha combinations
  const firstAlpha = pixels[3];
  let alphaConstant = true;
  for (let i = 7; i < w * h * 4; i += 4) {
    if (pixels[i] !== firstAlpha) {
      alphaConstant = false;
      break;
    }
  }

  const rawFindings = [];

  const runRgbaPlan = (order, channelSpec, bitSpec, channelBits, checkInvert) => {
    const { msb, lsb } = extractRgbaMsbLsb(dims, order, channelBits, ZSTEG_PREFIX_BYTES);
    const { channelMasks, channelOrder, channelCount } = channelLayoutFromBits(channelBits);
    const ownedPlan = channelBits.map(([ch, bits]) => [ch, bits.slice()]);

    const pairs = [
      [true, msb],
      [false, lsb],
    ];
    for (const [msbFirst, prefix] of pairs) {
      const spec = { scanOrder: order, channelSpec, bitSpec, msbFirst, invert: false };
      const hit = evaluateZstegStream(prefix, spec, () =>
        extractRgbaSingle(dims, order, channelBits, msbFirst, false, ZSTEG_MAX_CARVE_BYTES)
      );
      if (hit) {
        rawFindings.push({
          ...hit,
          channelMasks,
          channelOrder,
          channelCount,
          channelBits: ownedPlan,
          invert: false,
          isPaletteIndex: false,
        });
      }

      if (checkInvert) {
        const invPrefix = new Uint8Array(prefix.length);
        for (let i = 0; i < prefix.length; i++) invPrefix[i] = (~prefix[i]) & 0xff;
        const invSpec = { scanOrder: order, channelSpec, bitSpec, msbFirst, invert: true };
        const invHit = evaluateZstegStream(invPrefix, invSpec, () =>
          extractRgbaSingle(dims, order, channelBits, msbFirst, true, ZSTEG_MAX_CARVE_BYTES)
        );
        if (invHit) {
          rawFindings.push({
            ...invHit,
            channelMasks,
            channelOrder,
            channelCount,
            channelBits: ownedPlan,
            invert: true,
            isPaletteIndex: false,
          });
        }
      }
    }
  };

  // 1. Standard b1 (bit 0) across primary scan orders & 13 channel permutations
  const PRIMARY_ORDERS = [
    ZSTEG_SCAN_ORDER.xy,
    ZSTEG_SCAN_ORDER.yx,
    ZSTEG_SCAN_ORDER.xY,
    ZSTEG_SCAN_ORDER.Yx,
  ];
  const B1_CHANNELS = [
    ["R", [0], true],
    ["G", [1], true],
    ["B", [2], true],
    ["A", [3], true],
    ["RG", [0, 1], false],
    ["RB", [0, 2], false],
    ["GB", [1, 2], false],
    ["RGB", [0, 1, 2], true],
    ["BGR", [2, 1, 0], true],
    ["RGBA", [0, 1, 2, 3], false],
    ["BGRA", [2, 1, 0, 3], false],
    ["ABGR", [3, 2, 1, 0], false],
    ["ABG", [3, 2, 1], true],
  ];

  for (const order of PRIMARY_ORDERS) {
    for (const [chName, chList, checkInv] of B1_CHANNELS) {
      if (alphaConstant && chList.includes(3)) continue;
      runRgbaPlan(order, chName, "b1", chList.map((c) => [c, [0]]), checkInv);
    }
  }

  // Right-to-left scan orders for core channels
  const RTL_ORDERS = [ZSTEG_SCAN_ORDER.Xy, ZSTEG_SCAN_ORDER.YX];
  const CORE_CHANNELS = [
    ["R", [0]],
    ["G", [1]],
    ["B", [2]],
    ["RGB", [0, 1, 2]],
    ["BGR", [2, 1, 0]],
  ];
  for (const order of RTL_ORDERS) {
    for (const [chName, chList] of CORE_CHANNELS) {
      runRgbaPlan(order, chName, "b1", chList.map((c) => [c, [0]]), false);
    }
  }

  // 2. Bit 1 (b1@bit1) on xy & yx
  const BIT1_CHANNELS = [
    ["R", [0]],
    ["G", [1]],
    ["B", [2]],
    ["RGB", [0, 1, 2]],
    ["BGR", [2, 1, 0]],
    ["RGBA", [0, 1, 2, 3]],
    ["ABG", [3, 2, 1]],
  ];
  for (const order of [ZSTEG_SCAN_ORDER.xy, ZSTEG_SCAN_ORDER.yx]) {
    for (const [chName, chList] of BIT1_CHANNELS) {
      if (alphaConstant && chList.includes(3)) continue;
      runRgbaPlan(order, chName, "b1@bit1", chList.map((c) => [c, [1]]), false);
    }
  }

  // 3. 2-bit LSB (b2: bits [1, 0]) across primary orders
  const B2_CHANNELS = [
    ["R", [0]],
    ["G", [1]],
    ["B", [2]],
    ["RGB", [0, 1, 2]],
    ["BGR", [2, 1, 0]],
    ["RGBA", [0, 1, 2, 3]],
  ];
  for (const order of PRIMARY_ORDERS) {
    for (const [chName, chList] of B2_CHANNELS) {
      if (alphaConstant && chList.includes(3)) continue;
      runRgbaPlan(order, chName, "b2", chList.map((c) => [c, [1, 0]]), false);
    }
  }

  // 4. 4-bit nibble LSB (b4) on xy / yx
  for (const order of [ZSTEG_SCAN_ORDER.xy, ZSTEG_SCAN_ORDER.yx]) {
    for (const [chName, chList] of [
      ["R", [0]],
      ["G", [1]],
      ["B", [2]],
      ["RGB", [0, 1, 2]],
    ]) {
      runRgbaPlan(order, chName, "b4", chList.map((c) => [c, [3, 2, 1, 0]]), false);
    }
  }

  // 5. Palette-index LSB & raw stream scanning
  if (paletteIndices && paletteIndices.length >= w * h) {
    for (const order of PRIMARY_ORDERS) {
      for (const [bitSpec, bits] of [
        ["b1", [0]],
        ["b2", [1, 0]],
      ]) {
        const { msb, lsb } = extractPaletteMsbLsb(paletteIndices, w, h, order, bits, ZSTEG_PREFIX_BYTES);
        let mask = 0;
        for (const b of bits) mask |= 1 << b;
        for (const [msbFirst, prefix] of [
          [true, msb],
          [false, lsb],
        ]) {
          const spec = { scanOrder: order, channelSpec: "PaletteIndex", bitSpec, msbFirst, invert: false };
          const hit = evaluateZstegStream(prefix, spec, () =>
            extractPaletteSingle(paletteIndices, w, h, order, bits, msbFirst, false, ZSTEG_MAX_CARVE_BYTES)
          );
          if (hit) {
            rawFindings.push({
              ...hit,
              channelMasks: [mask, 0, 0, 0],
              channelOrder: [0, 1, 2, 3],
              channelCount: 1,
              channelBits: [[0, bits.slice()]],
              invert: false,
              isPaletteIndex: true,
            });
          }
        }
      }
      const rawPrefix = extractPaletteRawBytes(paletteIndices, w, h, order, ZSTEG_PREFIX_BYTES);
      const rawSpec = { scanOrder: order, channelSpec: "PaletteIndex", bitSpec: "b8", msbFirst: true, invert: false };
      const rawHit = evaluateZstegStream(rawPrefix, rawSpec, () =>
        extractPaletteRawBytes(paletteIndices, w, h, order, ZSTEG_MAX_CARVE_BYTES)
      );
      if (rawHit) {
        rawFindings.push({
          ...rawHit,
          channelMasks: [0xff, 0, 0, 0],
          channelOrder: [0, 1, 2, 3],
          channelCount: 1,
          channelBits: [[0, [7, 6, 5, 4, 3, 2, 1, 0]]],
          invert: false,
          isPaletteIndex: true,
        });
      }
    }
  }

  // 6. Active-Bitmask Auto-Detector (catches arbitrary sparse masks like RG [4,2,1])
  const seenMasks = new Set();
  const CHECKPOINTS = [64, 256, 2048];
  const standardB1KeySet = new Set(B1_CHANNELS.map(([, list]) => list.join(",")));

  for (const order of PRIMARY_ORDERS) {
    let firstPx = null;
    const diffMasks = [0, 0, 0, 0];
    let sampled = 0;
    const checkpointMasks = [];
    let nextCp = 0;

    visitPixelIndices(w, h, order, (pxIdx) => {
      const base = pxIdx * 4;
      const r = pixels[base];
      const g = pixels[base + 1];
      const b = pixels[base + 2];
      const a = pixels[base + 3];
      if (!firstPx) {
        firstPx = [r, g, b, a];
      } else {
        diffMasks[0] |= r ^ firstPx[0];
        diffMasks[1] |= g ^ firstPx[1];
        diffMasks[2] |= b ^ firstPx[2];
        diffMasks[3] |= a ^ firstPx[3];
      }
      sampled++;
      if (nextCp < CHECKPOINTS.length && sampled >= CHECKPOINTS[nextCp]) {
        checkpointMasks.push(diffMasks.slice());
        nextCp++;
      }
      return sampled < 2048;
    });
    if (sampled > 1) {
      const last = checkpointMasks[checkpointMasks.length - 1];
      if (
        !last ||
        last[0] !== diffMasks[0] ||
        last[1] !== diffMasks[1] ||
        last[2] !== diffMasks[2] ||
        last[3] !== diffMasks[3]
      ) {
        checkpointMasks.push(diffMasks.slice());
      }
    }

    for (const masks of checkpointMasks) {
      const sparse = [];
      for (let ch = 0; ch < 4; ch++) {
        const ones = popcount8(masks[ch]);
        if (ones >= 1 && ones <= 4) sparse.push([ch, masks[ch]]);
      }
      if (sparse.length === 0) continue;

      const candidates = [];
      const hasNonLsb0 = sparse.some(([, m]) => m !== 0x01);
      if (hasNonLsb0 || sparse.length >= 2) {
        candidates.push(sparse);
        if (sparse.length >= 2) candidates.push(sparse.slice().reverse());
      }
      for (const [ch, m] of sparse) {
        if (m !== 0x01 && popcount8(m) >= 2) candidates.push([[ch, m]]);
      }

      for (const cand of candidates) {
        if (!cand.some(([, m]) => m !== 0x01)) {
          const chKey = cand.map(([c]) => c).join(",");
          if (standardB1KeySet.has(chKey)) continue;
        }
        const maskKey = `${order}:${cand.map(([c, m]) => `${c}=${m}`).join(",")}`;
        if (seenMasks.has(maskKey)) continue;
        seenMasks.add(maskKey);

        const chSpec = cand.map(([c]) => channelLetter(c)).join("");
        for (const highToLow of [true, false]) {
          const plan = cand.map(([ch, m]) => [ch, bitsFromMask(m, highToLow)]);
          if (!highToLow && plan.every(([, b]) => b.length <= 1)) continue;
          const bitSpec = formatBitmaskSpec(cand, highToLow);
          runRgbaPlan(order, chSpec, bitSpec, plan, false);
        }
      }
    }
  }

  // 6b. Direct sparse 4:2:1 probes (ensures detection even on non-uniform / textured backgrounds)
  const directSparsePlans = [
    [ZSTEG_SCAN_ORDER.xy, "RG", "bits[4,2,1] (0x16)", [[0, [4, 2, 1]], [1, [4, 2, 1]]]],
    [ZSTEG_SCAN_ORDER.yx, "RG", "bits[4,2,1] (0x16)", [[0, [4, 2, 1]], [1, [4, 2, 1]]]],
    [ZSTEG_SCAN_ORDER.xy, "RGB", "bits[4,2,1] (0x16)", [[0, [4, 2, 1]], [1, [4, 2, 1]], [2, [4, 2, 1]]]],
    [ZSTEG_SCAN_ORDER.xy, "RGB", "mask(R:[3,2,1,0]+G:[1,0]+B:[0])", [[0, [3, 2, 1, 0]], [1, [1, 0]], [2, [0]]]],
    [ZSTEG_SCAN_ORDER.xy, "RGB", "mask(R:[4]+G:[2]+B:[1])", [[0, [4]], [1, [2]], [2, [1]]]],
  ];
  for (const [order, chSpec, bitSpec, plan] of directSparsePlans) {
    const maskKey = `${order}:${plan.map(([c, bits]) => `${c}=${bits.reduce((a, b) => a | (1 << b), 0)}`).join(",")}`;
    if (!seenMasks.has(maskKey)) {
      seenMasks.add(maskKey);
      runRgbaPlan(order, chSpec, bitSpec, plan, false);
    }
  }

  // 7. Deduplicate, sort best-first, and attach exact PixelStegoLocation + real-pixel proofSteps
  const bestByKey = new Map();
  for (const detail of rawFindings) {
    const key = findingDedupKey(detail);
    const existing = bestByKey.get(key);
    if (!existing || findingRankScore(detail) > findingRankScore(existing)) {
      bestByKey.set(key, detail);
    }
  }

  const sorted = Array.from(bestByKey.values()).sort((a, b) => {
    const diff = findingRankScore(b) - findingRankScore(a);
    if (diff !== 0) return diff;
    return a.label < b.label ? -1 : a.label > b.label ? 1 : 0;
  });

  return sorted.slice(0, maxFindings).map((detail) => {
    const location = computePixelStegoLocation(w, h, detail);
    const proofSteps = buildPixelProofSteps(dims, paletteIndices, detail, location, maxProofSteps);
    return {
      label: detail.label,
      scanOrder: detail.scanOrder,
      channelSpec: detail.channelSpec,
      bitSpec: detail.bitSpec,
      msbFirst: detail.msbFirst,
      invert: detail.invert,
      isPaletteIndex: detail.isPaletteIndex,
      payloadKind: detail.payloadKind,
      preview: detail.preview,
      confidence: detail.confidence,
      carvedBytes: detail.carvedBytes,
      zipEntries: detail.zipEntries,
      location,
      proofSteps,
      _detail: detail,
    };
  });
}

function normalizeChannelOrderInput(channelOrder, channelCount) {
  if (typeof channelOrder === "string") {
    const map = { R: 0, G: 1, B: 2, A: 3 };
    const arr = [];
    for (const ch of channelOrder.toUpperCase()) {
      if (map[ch] !== undefined && arr.length < 4) arr.push(map[ch]);
    }
    const cnt = channelCount != null ? Math.min(channelCount, arr.length) : arr.length;
    while (arr.length < 4) arr.push(arr.length);
    return { order: arr, count: cnt };
  }
  const order = Array.isArray(channelOrder) ? channelOrder.slice(0, 4) : [0, 1, 2, 3];
  const count = channelCount != null ? Math.min(4, channelCount) : Math.min(4, order.length);
  return { order, count };
}

/**
 * Stegsolve-style custom bit-mask LSB extractor supporting arbitrary channel order,
 * per-channel bitmasks, 6 scan orders, MSB/LSB packing, bit inversion, bit/byte offset,
 * and byte limit.
 */
export function extractCustomLsb(img, cfg = {}) {
  const empty = {
    bytes: new Uint8Array(0),
    asciiPreview: "",
    hexPreview: "",
    detectedMagic: null,
    zipEntries: [],
  };

  const dims = effectiveDims(img);
  if (!dims) return empty;

  const channelMasks = Array.isArray(cfg.channelMasks) ? cfg.channelMasks : [1, 1, 1, 0];
  const { order: channelOrder, count } = normalizeChannelOrderInput(cfg.channelOrder, cfg.channelCount);
  const scanOrder = ZSTEG_SCAN_ORDER[cfg.scanOrder] || ZSTEG_SCAN_ORDER.xy;
  const msbFirst = cfg.msbFirst !== false;
  const invert = Boolean(cfg.invert);
  const reqMax = cfg.maxBytes != null ? cfg.maxBytes : cfg.length != null ? cfg.length : 4096;
  const maxBytes = Math.max(0, Math.min(ZSTEG_MAX_DECOMPRESSED_BYTES, reqMax | 0));
  const bitOffset = Math.max(0, ((cfg.byteOffset | 0) * 8) + (cfg.bitOffset | 0));

  if (count <= 0 || maxBytes <= 0) return empty;

  const plan = [];
  for (let i = 0; i < count; i++) {
    const ch = channelOrder[i];
    if (ch < 0 || ch >= 4) continue;
    const mask = channelMasks[ch] & 0xff;
    if (mask === 0) continue;
    plan.push([ch, bitsFromMask(mask, msbFirst)]);
  }
  if (plan.length === 0) return empty;

  const bytes = extractRgbaSingle(dims, scanOrder, plan, msbFirst, invert, maxBytes, bitOffset);

  const ascLen = Math.min(bytes.length, 256);
  let asciiPreview = "";
  for (let i = 0; i < ascLen; i++) {
    asciiPreview += isPrintableAscii(bytes[i]) ? String.fromCharCode(bytes[i]) : ".";
  }

  const hexLen = Math.min(bytes.length, 64);
  const hexParts = new Array(hexLen);
  for (let i = 0; i < hexLen; i++) {
    hexParts[i] = bytes[i].toString(16).toUpperCase().padStart(2, "0");
  }
  const hexPreview = hexParts.join(" ");

  let zipEntries = [];
  let detectedMagic = null;
  const head = bytes.subarray(0, Math.min(bytes.length, 64));
  const zipPos = findSubslice(head, ZIP_LFH, 0);
  if (zipPos >= 0 && isPlausibleZipLfh(bytes, zipPos)) {
    zipEntries = parseZipArchive(bytes.subarray(zipPos)).entries;
    detectedMagic = "ZIP Archive (PK)";
  } else if (startsWithBytes(bytes, 0, PNG_SIGNATURE)) {
    detectedMagic = "Embedded PNG Image";
  } else if (startsWithBytes(bytes, 0, GZIP_MAGIC)) {
    detectedMagic = "GZIP Archive";
  } else if (isBzip2Header(bytes, 0)) {
    detectedMagic = "BZip2 Archive";
  } else if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedMagic = "Embedded JPEG Image";
  } else if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    detectedMagic = "Embedded PDF Document";
  } else if (tryInflateZlibLsb(bytes) !== null) {
    detectedMagic = "Zlib Stream";
  } else if (findFlagSubstring(bytes.subarray(0, Math.min(bytes.length, 4096))) !== null) {
    detectedMagic = "Flag / ASCII Text";
  }

  return {
    bytes,
    asciiPreview,
    hexPreview,
    detectedMagic,
    zipEntries,
  };
}

// ---------------------------------------------------------------------------
// 9. Trailing Data Inspection & Hex Dump / Patch Utilities
// ---------------------------------------------------------------------------

function detectTrailingFormat(data) {
  if (startsWithBytes(data, 0, ZIP_LFH) || startsWithBytes(data, 0, ZIP_EOCD)) return "ZIP Archive (PK)";
  if (startsWithBytes(data, 0, PNG_SIGNATURE)) return "Embedded PNG Image";
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "Embedded JPEG Image";
  if (data.length >= 4 && data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46) {
    return "Embedded PDF Document";
  }
  if (
    data.length >= 6 &&
    data[0] === 0x47 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x38 &&
    (data[4] === 0x37 || data[4] === 0x39) &&
    data[5] === 0x61
  ) {
    return "Embedded GIF Image";
  }
  if (data.length >= 4 && data[0] === 0x52 && data[1] === 0x61 && data[2] === 0x72 && data[3] === 0x21) {
    return "RAR Archive";
  }
  if (
    data.length >= 6 &&
    data[0] === 0x37 &&
    data[1] === 0x7a &&
    data[2] === 0xbc &&
    data[3] === 0xaf &&
    data[4] === 0x27 &&
    data[5] === 0x1c
  ) {
    return "7-Zip Archive";
  }
  if (data.length >= 2 && data[0] === 0x1f && data[1] === 0x8b) return "GZIP Archive";
  if (isBzip2Header(data, 0)) return "BZip2 Archive";

  const utf8 = decodeUtf8Strict(data);
  if (utf8 !== null) {
    let total = 0;
    let printable = 0;
    for (const ch of utf8) {
      total++;
      const cp = ch.codePointAt(0);
      if (!isControlCp(cp) || cp === 0x0a || cp === 0x0d || cp === 0x09) printable++;
    }
    if (total > 0 && Math.floor((printable * 100) / total) >= 80) return "UTF-8 Text";
  }
  return "Unknown Binary";
}

/**
 * Inspects hidden bytes appended after the `IEND` chunk.
 */
export function inspectTrailingData(doc) {
  if (!doc || !doc.trailingData || doc.trailingData.length === 0) return null;
  const data = doc.trailingData;
  const detectedFormat = detectTrailingFormat(data);

  const ascLen = Math.min(data.length, 256);
  let asciiPreview = "";
  for (let i = 0; i < ascLen; i++) {
    asciiPreview += isPrintableAscii(data[i]) ? String.fromCharCode(data[i]) : ".";
  }
  const hexLen = Math.min(data.length, 64);
  const hexParts = new Array(hexLen);
  for (let i = 0; i < hexLen; i++) {
    hexParts[i] = data[i].toString(16).toUpperCase().padStart(2, "0");
  }

  return {
    byteLen: data.length,
    detectedFormat,
    asciiPreview,
    hexPreview: hexParts.join(" "),
  };
}

/**
 * Formats raw bytes into 16-byte Hex Inspector rows starting at `startOffset`.
 */
export function formatHexDump(data, maxRows = 64, startOffset = 0) {
  if (!data || startOffset < 0 || startOffset >= data.length || maxRows <= 0) return [];
  const rows = [];
  let rowIdx = 0;
  for (let off = startOffset; off < data.length && rowIdx < maxRows; off += 16, rowIdx++) {
    const end = Math.min(data.length, off + 16);
    const rawLen = end - off;
    let hexBytes = "";
    let ascii = "";
    for (let i = 0; i < rawLen; i++) {
      if (i === 8) hexBytes += "  ";
      else if (i > 0) hexBytes += " ";
      const b = data[off + i];
      hexBytes += b.toString(16).toUpperCase().padStart(2, "0");
      ascii += isPrintableAscii(b) ? String.fromCharCode(b) : ".";
    }
    rows.push({
      offset: off,
      hexBytes,
      ascii,
      rawLen,
    });
  }
  return rows;
}

/**
 * Parses a hex patch string (accepting whitespace, commas, colons, dashes, underscores,
 * and optional `0x` prefixes) into raw bytes.
 */
export function parseHexPatch(hexStr) {
  if (typeof hexStr !== "string") {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Hex patch input must be a string");
  }
  let digits = "";
  for (let i = 0; i < hexStr.length; i++) {
    const c = hexStr[i];
    if (c === " " || c === "\t" || c === "\r" || c === "\n" || c === "," || c === ":" || c === "-" || c === "_") {
      continue;
    }
    if (c === "0" && i + 1 < hexStr.length && (hexStr[i + 1] === "x" || hexStr[i + 1] === "X")) {
      i++;
      continue;
    }
    const code = c.charCodeAt(0);
    if (isAsciiHexDigit(code)) {
      digits += c;
    } else {
      throw new LovelyPngError("INVALID_CHUNK_DATA", `Invalid character '${c}' in hex input`);
    }
  }

  if (digits.length % 2 !== 0) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", `Hex input has odd number of hex digits (${digits.length})`);
  }

  const out = new Uint8Array(digits.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(digits.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 10. Built-In Lightweight Header-Only APNG Forensics Fallback
// ---------------------------------------------------------------------------

function gcd(a, b) {
  let x = a;
  let y = b;
  while (y !== 0) {
    const r = x % y;
    x = y;
    y = r;
  }
  return Math.max(1, x);
}

function canonicalDelayRatio(num, den) {
  const effDen = den === 0 ? 100 : den;
  if (num === 0) return [0, 1];
  const g = gcd(num, effDen);
  return [num / g, effDen / g];
}

function delayMsOf(num, den) {
  if (num === 0) return 0;
  const effDen = den === 0 ? 100 : den;
  return Math.floor((num * 1000 + Math.floor(effDen / 2)) / effDen);
}

const MORSE_MAP = Object.freeze({
  ".-": "A", "-...": "B", "-.-.": "C", "-..": "D", ".": "E", "..-.": "F", "--.": "G",
  "....": "H", "..": "I", ".---": "J", "-.-": "K", ".-..": "L", "--": "M", "-.": "N",
  "---": "O", ".--.": "P", "--.-": "Q", ".-.": "R", "...": "S", "-": "T", "..-": "U",
  "...-": "V", ".--": "W", "-..-": "X", "-.--": "Y", "--..": "Z",
  "-----": "0", ".----": "1", "..---": "2", "...--": "3", "....-": "4",
  ".....": "5", "-....": "6", "--...": "7", "---..": "8", "----.": "9",
  "..--.-": "_", "-....-": "-",
});

function parseApngHeadersLite(doc) {
  const actl = doc.firstChunk("acTL");
  if (!actl || actl.data.length !== 8) return null;
  const numFrames = readU32Be(actl.data, 0);
  const numPlays = readU32Be(actl.data, 4);
  const frames = [];
  for (const chunk of doc.chunks) {
    if (chunk.type === "fcTL" && chunk.data.length === 26) {
      const d = chunk.data;
      const delayNum = readU16Be(d, 20);
      const delayDen = readU16Be(d, 22);
      frames.push({
        frameIndex: frames.length,
        width: readU32Be(d, 4),
        height: readU32Be(d, 8),
        xOffset: readU32Be(d, 12),
        yOffset: readU32Be(d, 16),
        delayNum,
        delayDen,
        delayMs: delayMsOf(delayNum, delayDen),
      });
    }
  }
  return { numFrames, numPlays, frames };
}

function tryDecodeDelayTextLite(values) {
  if (values.length < 8) return null;
  const freqs = new Map();
  let maxFreq = 0;
  for (const v of values) {
    const c = (freqs.get(v) || 0) + 1;
    freqs.set(v, c);
    if (c > maxFreq) maxFreq = c;
  }
  if (freqs.size < 4) return null;

  if (values.every((v) => v <= 255)) {
    const bytes = Uint8Array.from(values);
    let trimmedLen = bytes.length;
    while (trimmedLen > 0 && bytes[trimmedLen - 1] === 0) trimmedLen--;
    if (trimmedLen >= 4) {
      const text = decodeUtf8Strict(bytes.subarray(0, trimmedLen));
      if (text !== null) {
        let total = 0;
        let printable = 0;
        let meaningful = 0;
        for (const ch of text) {
          total++;
          const cp = ch.codePointAt(0);
          if (!isControlCp(cp) || cp === 0x0a || cp === 0x0d || cp === 0x09) printable++;
          if (
            (cp >= 0x30 && cp <= 0x39) ||
            (cp >= 0x41 && cp <= 0x5a) ||
            (cp >= 0x61 && cp <= 0x7a) ||
            cp === 0x7b ||
            cp === 0x7d ||
            cp === 0x5f ||
            cp === 0x2d ||
            cp === 0x20 ||
            cp > 0x7f
          ) {
            meaningful++;
          }
        }
        const hasFlag = findFlagSubstring(bytes.subarray(0, trimmedLen)) !== null;
        if (
          total >= 4 &&
          printable * 4 >= total * 3 &&
          (hasFlag || (meaningful * 2 >= total && maxFreq * 5 < values.length * 4))
        ) {
          return text;
        }
      }
    }
  }

  let printableCount = 0;
  let meaningfulCount = 0;
  let extracted = "";
  for (const v of values) {
    if (v <= 0x7e && (isPrintableAscii(v) || v === 0x0a || v === 0x0d || v === 0x09)) {
      printableCount++;
      if (isAsciiAlnum(v) || v === 0x7b || v === 0x7d || v === 0x5f || v === 0x2d) meaningfulCount++;
      extracted += String.fromCharCode(v);
    }
  }
  if (extracted.length < 8) return null;
  const hasFlag = findFlagSubstring(encodeUtf8(extracted)) !== null;
  if (
    hasFlag ||
    (printableCount * 4 >= values.length * 3 &&
      meaningfulCount * 2 >= printableCount &&
      maxFreq * 5 < values.length * 4)
  ) {
    return extracted;
  }
  return null;
}

function tryDecodeDelayBinaryOrMorseLite(frames) {
  const ratios = frames.map((f) => canonicalDelayRatio(f.delayNum, f.delayDen));
  const distinctMap = new Map();
  for (const r of ratios) distinctMap.set(`${r[0]}/${r[1]}`, r);
  const distinct = Array.from(distinctMap.values()).sort((a, b) => a[0] * b[1] - b[0] * a[1]);

  if (distinct.length === 2 && frames.length >= 16) {
    const lowKey = `${distinct[0][0]}/${distinct[0][1]}`;
    const highKey = `${distinct[1][0]}/${distinct[1][1]}`;
    const ratioKeys = ratios.map((r) => `${r[0]}/${r[1]}`);
    const offsets = frames.length >= 17 ? [0, 1] : [0];
    let best = null;

    for (const start of offsets) {
      if (start > 0 && best) break;
      for (const highIsOne of [true, false]) {
        const byteCount = Math.floor((ratioKeys.length - start) / 8);
        const bytes = [];
        for (let i = 0; i < byteCount; i++) {
          let byte = 0;
          for (let k = 0; k < 8; k++) {
            const key = ratioKeys[start + i * 8 + k];
            const bit = (highIsOne ? key === highKey : key === lowKey) ? 1 : 0;
            byte = (byte << 1) | bit;
          }
          bytes.push(byte);
        }
        while (bytes.length > 0 && bytes[bytes.length - 1] === 0) bytes.pop();
        if (bytes.length < 2) continue;
        if (!bytes.every((b) => isPrintableAscii(b) || b === 0x0a || b === 0x0d || b === 0x09)) continue;
        const distinctBytes = new Set(bytes).size;
        if (distinctBytes < (bytes.length >= 4 ? 3 : 2)) continue;

        const u8 = Uint8Array.from(bytes);
        const text = decodeUtf8Strict(u8);
        if (!text) continue;
        const hasFlag = findFlagSubstring(u8) !== null;
        let meaningful = 0;
        for (const b of bytes) {
          if (isAsciiAlnum(b) || b === 0x7b || b === 0x7d || b === 0x5f || b === 0x2d) meaningful++;
        }
        if (!hasFlag && meaningful * 2 < bytes.length) continue;
        const score = meaningful * 2 + distinctBytes + (hasFlag ? 1000 : 0) + (start === 0 ? 5 : 0);
        if (!best || score > best.score) best = { score, text };
      }
    }
    if (best) return best.text;
  }

  if (distinct.length === 3 && frames.length >= 12) {
    const dotKey = `${distinct[0][0]}/${distinct[0][1]}`;
    const dashKey = `${distinct[1][0]}/${distinct[1][1]}`;
    let raw = "";
    for (const r of ratios) {
      const k = `${r[0]}/${r[1]}`;
      raw += k === dotKey ? "." : k === dashKey ? "-" : " ";
    }
    const tokens = raw.split(" ").filter(Boolean);
    if (tokens.length >= 5 && tokens.some((t) => t.length >= 3)) {
      let decoded = "";
      let ok = true;
      for (const tok of tokens) {
        if (MORSE_MAP[tok]) decoded += MORSE_MAP[tok];
        else {
          ok = false;
          break;
        }
      }
      if (ok && new Set(decoded).size >= 4) return `Morse: ${decoded}`;
    }
  }

  return null;
}

function analyzeApngForensicsLite(doc) {
  const anim = parseApngHeadersLite(doc);
  if (!anim || anim.frames.length === 0) return null;

  const frames = anim.frames;
  const frameCount = frames.length;
  const sortedDelays = frames.map((f) => f.delayMs).sort((a, b) => a - b);
  const mid = sortedDelays.length >>> 1;
  const medianDelayMs =
    sortedDelays.length % 2 === 1
      ? sortedDelays[mid]
      : Math.floor((sortedDelays[mid - 1] + sortedDelays[mid]) / 2);

  const delayNums = frames.map((f) => f.delayNum);
  const delayDens = frames.map((f) => f.delayDen);
  const decodedDelayNumAscii = tryDecodeDelayTextLite(delayNums) || tryDecodeDelayTextLite(delayDens);
  const delayBinaryHint = tryDecodeDelayBinaryOrMorseLite(frames);

  // Flash-frame outlier detection
  let outlierFlashFrames = [];
  if (frameCount >= 6 && medianDelayMs >= 10 && !delayBinaryHint) {
    const delayCounts = new Map();
    let modeDelay = medianDelayMs;
    let modeCount = 0;
    for (const f of frames) {
      const c = (delayCounts.get(f.delayMs) || 0) + 1;
      delayCounts.set(f.delayMs, c);
      if (c > modeCount || (c === modeCount && f.delayMs > modeDelay)) {
        modeCount = c;
        modeDelay = f.delayMs;
      }
    }
    const hasDominantMode = modeDelay >= 10 && modeCount * 5 >= frameCount * 3;
    const baselineCount = frames.filter((f) => f.delayMs >= Math.floor(medianDelayMs / 2)).length;
    if (!(decodedDelayNumAscii && !hasDominantMode) && baselineCount * 5 >= frameCount * 3) {
      const ratioThreshold = Math.floor(medianDelayMs / 4);
      const candidates = frames
        .filter(
          (f) => f.delayMs <= ratioThreshold || (hasDominantMode && f.delayMs <= 5 && f.delayMs * 2 < modeDelay)
        )
        .map((f) => ({
          frameIndex: f.frameIndex,
          delayMs: f.delayMs,
          delayNum: f.delayNum,
          delayDen: f.delayDen,
        }));
      if (candidates.length > 0 && candidates.length * 3 <= frameCount) {
        outlierFlashFrames = candidates;
      }
    }
  }

  // Varying (x_offset, y_offset) scatter check
  const offsetPoints = [];
  const distinctOffsets = new Set();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = 0;
  let maxY = 0;
  for (const f of frames) {
    offsetPoints.push([f.xOffset, f.yOffset]);
    distinctOffsets.add(`${f.xOffset},${f.yOffset}`);
    if (f.xOffset < minX) minX = f.xOffset;
    if (f.yOffset < minY) minY = f.yOffset;
    if (f.xOffset > maxX) maxX = f.xOffset;
    if (f.yOffset > maxY) maxY = f.yOffset;
  }
  const hasVaryingOffsets = distinctOffsets.size >= 12;
  const offsetBounds = Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;

  return {
    frameCount,
    medianDelayMs,
    outlierFlashFrames,
    decodedDelayNumAscii,
    delayBinaryHint,
    hasVaryingOffsets,
    offsetPoints,
    offsetBounds,
    frames,
  };
}

// ---------------------------------------------------------------------------
// 11. Unified Deep Search Orchestrator (All 6 Forensic Axes)
// ---------------------------------------------------------------------------

function pngDimsFromBytes(png) {
  if (!png) return null;
  try {
    const doc = PngDocument.fromBytes(png);
    const ihdr = doc.parseIhdr();
    return ihdr ? [ihdr.width, ihdr.height] : null;
  } catch {
    return null;
  }
}

function cleanCopyTextFor(text) {
  if (!text) return null;
  const fl = findFlagSubstring(encodeUtf8(text));
  if (fl) return fl.text;
  const trimmed = text.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildUtf8IndexedSteps(items, maxSteps = 4) {
  const raw = Uint8Array.from(items.map((it) => it.byte));
  const steps = [];
  let pos = 0;

  while (pos < items.length && steps.length < maxSteps) {
    const b = raw[pos];
    if (steps.length === 0 && (b === 0x00 || b === 0xff)) {
      pos++;
      continue;
    }
    if (isPrintableAscii(b)) {
      const { srcZh, srcEn } = items[pos];
      const hex = `0x${b.toString(16).toUpperCase().padStart(2, "0")}`;
      const ch = `'${String.fromCharCode(b)}'`;
      steps.push({
        titleZh: `${srcZh} → ${ch}`,
        titleEn: `${srcEn} → ${ch}`,
        detailZh: `${srcZh} = ${b} (${hex}) → ASCII 字符 ${ch}`,
        detailEn: `${srcEn} = ${b} (${hex}) → ASCII char ${ch}`,
        bitSamples: [],
        assembledBits: b.toString(2).padStart(8, "0"),
        resultByte: b,
        resultByteHex: hex,
        resultChar: ch,
      });
      pos++;
      continue;
    }

    let matchedUtf8 = false;
    for (let clen = 2; clen <= 4; clen++) {
      if (pos + clen <= raw.length) {
        const s = decodeUtf8Strict(raw.subarray(pos, pos + clen));
        if (s && Array.from(s).length === 1) {
          const slice = raw.subarray(pos, pos + clen);
          const hexList = Array.from(slice, (v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`).join(" ");
          const decList = Array.from(slice).join(", ");
          const s0 = items[pos];
          const s1 = items[pos + clen - 1];
          steps.push({
            titleZh: `${s0.srcZh}..${s1.srcZh} → UTF-8 '${s}'`,
            titleEn: `${s0.srcEn}..${s1.srcEn} → UTF-8 '${s}'`,
            detailZh: `连续 ${clen} 字节 [${decList}] (${hexList}) → UTF-8 解码为 '${s}'`,
            detailEn: `Consecutive ${clen} bytes [${decList}] (${hexList}) → UTF-8 '${s}'`,
            bitSamples: [],
            assembledBits: null,
            resultByteHex: hexList,
            resultChar: `UTF-8 '${s}'`,
          });
          pos += clen;
          matchedUtf8 = true;
          break;
        }
      }
    }
    if (!matchedUtf8) {
      const { srcZh, srcEn } = items[pos];
      const hex = `0x${b.toString(16).toUpperCase().padStart(2, "0")}`;
      steps.push({
        titleZh: `${srcZh} → ${hex}`,
        titleEn: `${srcEn} → ${hex}`,
        detailZh: `${srcZh} = ${b} (${hex})`,
        detailEn: `${srcEn} = ${b} (${hex})`,
        bitSamples: [],
        assembledBits: b.toString(2).padStart(8, "0"),
        resultByte: b,
        resultByteHex: hex,
        resultChar: hex,
      });
      pos++;
    }
  }
  return steps;
}

function formatPixelWhere(loc) {
  const cov = loc.coveragePercent;
  const covStr = cov < 0.01 ? `${cov.toFixed(3)}%` : cov < 1 ? `${cov.toFixed(2)}%` : `${cov.toFixed(1)}%`;
  const { x0, y0, x1, y1 } = loc.bbox;
  const sx = loc.startPixel.x;
  const sy = loc.startPixel.y;
  const ex = loc.endPixel.x;
  const ey = loc.endPixel.y;

  let regionZh;
  let regionEn;
  if (isColMajorOrder(loc.scanOrder)) {
    if (x0 === x1) {
      const col = x0 + 1;
      if (loc.scanOrder === ZSTEG_SCAN_ORDER.Yx && x0 === 0) {
        regionZh = "左下角向上第 1 列";
        regionEn = "Bottom-left column 1 (upward)";
      } else if (loc.scanOrder === ZSTEG_SCAN_ORDER.Yx) {
        regionZh = `自底向上第 ${col} 列`;
        regionEn = `Column ${col} (bottom-up)`;
      } else if (x0 === 0) {
        regionZh = "左侧第 1 列";
        regionEn = "Leftmost column 1";
      } else {
        regionZh = `第 ${col} 列`;
        regionEn = `Column ${col}`;
      }
    } else if (loc.scanOrder === ZSTEG_SCAN_ORDER.Yx) {
      regionZh = `左下起第 ${x0 + 1}~${x1 + 1} 列 (自底向上)`;
      regionEn = `Columns ${x0 + 1}-${x1 + 1} from bottom-left (upward)`;
    } else {
      regionZh = `第 ${x0 + 1}~${x1 + 1} 列`;
      regionEn = `Columns ${x0 + 1}-${x1 + 1}`;
    }
  } else if (y0 === y1) {
    const row = y0 + 1;
    if (y0 === 0 && x0 === 0) {
      regionZh = "左上角第 1 行";
      regionEn = "Top-left row 1";
    } else if (loc.imageHeight > 0 && y0 === loc.imageHeight - 1) {
      regionZh = `底部第 ${row} 行`;
      regionEn = `Bottom row ${row}`;
    } else {
      regionZh = `第 ${row} 行`;
      regionEn = `Row ${row}`;
    }
  } else if (y0 === 0) {
    regionZh = `顶部第 1~${y1 + 1} 行`;
    regionEn = `Top rows 1-${y1 + 1}`;
  } else {
    regionZh = `第 ${y0 + 1}~${y1 + 1} 行`;
    regionEn = `Rows ${y0 + 1}-${y1 + 1}`;
  }

  return {
    whereZh: `${regionZh} (${sx},${sy}) → (${ex},${ey})，共 ${loc.pixelCount} 像素 (占全图 ${covStr})`,
    whereEn: `${regionEn} (${sx},${sy}) → (${ex},${ey}), ${loc.pixelCount} pixels (${covStr} of image)`,
  };
}

function formatPixelMethod(hit) {
  const scanZhMap = {
    xy: "从左到右逐行读取",
    yx: "从上到下逐列读取",
    xY: "自底向上逐行读取",
    Yx: "自底向上逐列读取",
    Xy: "从右到左逐行读取",
    YX: "自底向上反向逐列读取",
  };
  const scanEnMap = {
    xy: "left-to-right row scan",
    yx: "top-to-bottom column scan",
    xY: "bottom-up row scan",
    Yx: "bottom-up column scan",
    Xy: "right-to-left row scan",
    YX: "bottom-up right-to-left column scan",
  };
  const loc = hit.location;
  const chZh = hit.isPaletteIndex
    ? "调色板索引"
    : `${loc.channels.map((c) => channelLabelZhEn(c.channelIndex, false)[0]).join("、")}通道`;
  const chEn = hit.isPaletteIndex
    ? "Palette Index"
    : `${loc.channels.map((c) => c.channel).join("/")} channels`;

  const firstBits = loc.channels[0] ? loc.channels[0].bits.join(",") : "";
  const allSame = loc.channels.every((c) => c.bits.join(",") === firstBits);
  let bitsZh;
  let bitsEn;
  if (allSame) {
    if (firstBits === "0") {
      bitsZh = "最低位 (Bit 0)";
      bitsEn = "LSB (Bit 0)";
    } else if (firstBits === "1") {
      bitsZh = "第 1 位 (Bit 1)";
      bitsEn = "Bit 1";
    } else if (firstBits === "1,0") {
      bitsZh = "最低 2 位 (Bit 1,0)";
      bitsEn = "lowest 2 bits";
    } else if (firstBits === "3,2,1,0") {
      bitsZh = "低 4 位 (Bit 3..0)";
      bitsEn = "low 4 bits";
    } else if (firstBits === "7,6,5,4,3,2,1,0") {
      bitsZh = "完整 8 位索引值";
      bitsEn = "full 8-bit value";
    } else {
      bitsZh = `第 ${firstBits.replace(/,/g, "、")} 位`;
      bitsEn = `bits [${firstBits}]`;
    }
  } else {
    bitsZh = `自定义位掩码 ${hit.bitSpec}`;
    bitsEn = `custom mask ${hit.bitSpec}`;
  }

  const invZh = hit.invert ? " (位取反)" : "";
  const invEn = hit.invert ? " (inverted)" : "";
  const pack = hit.msbFirst ? "msb" : "lsb";
  const techSpec = `${hit.scanOrder} · ${hit.channelSpec} · ${hit.bitSpec} ${pack}${hit.invert ? " inv" : ""}`;

  return {
    methodZh: `${chZh}${bitsZh}${invZh} · ${scanZhMap[hit.scanOrder] || scanZhMap.xy}`,
    methodEn: `${chEn} ${bitsEn}${invEn} · ${scanEnMap[hit.scanOrder] || scanEnMap.xy}`,
    techSpec,
  };
}

function collectChunkSideChannelFindings(doc, chunkOffsets, out) {
  const chunkFindings = scanChunkMetadataStego(doc);
  if (chunkFindings.length === 0) return;

  const idats = [];
  for (let i = 0; i < doc.chunks.length; i++) {
    if (isIdatTypeBytes(doc.chunks[i].typeBytes)) {
      idats.push({ chunkIndex: i, chunk: doc.chunks[i] });
    }
  }

  for (const f of chunkFindings) {
    const conf100 = Math.max(0, Math.min(100, f.confidence * 100));
    const copyText = cleanCopyTextFor(f.decodedText);
    const textBytes = encodeUtf8(f.decodedText);

    if (f.kind === CHUNK_STEGO_KIND.idatLengthsAscii) {
      const carrying = [];
      for (let ord = 0; ord < idats.length; ord++) {
        const len = idats[ord].chunk.data.length;
        if (len >= 1 && len <= 255) carrying.push({ ord, idx: idats[ord].chunkIndex, len });
      }
      const chunkIndices = carrying.map((x) => x.idx);
      const first1 = chunkIndices.length > 0 ? chunkIndices[0] + 1 : 1;
      const last1 = chunkIndices.length > 0 ? chunkIndices[chunkIndices.length - 1] + 1 : first1;
      const fileOffset = chunkIndices.length > 0 ? chunkOffsets[chunkIndices[0]] : null;
      const proofSteps = buildUtf8IndexedSteps(
        carrying.slice(0, 16).map((x) => ({
          srcZh: `IDAT #${x.ord + 1} 长度`,
          srcEn: `IDAT #${x.ord + 1} len`,
          byte: x.len,
        })),
        4
      );

      out.push({
        id: 0,
        category: DEEP_SEARCH_CATEGORY.chunkSideChannel,
        confidence: conf100,
        headlineZh: `${chunkIndices.length} 个 IDAT 块长度序列藏匿文本`,
        headlineEn: `${chunkIndices.length} IDAT Chunk Lengths Hide Text`,
        whereZh: `第 ${first1}..=${last1} 号数据块中共 ${chunkIndices.length} 个 IDAT 的长度头字段`,
        whereEn: `Length headers of ${chunkIndices.length} IDAT chunks (blocks #${first1}..=${last1})`,
        methodZh: "每个 IDAT 块的字节长度 (1~255) 直接编码为 1 个 UTF-8 / ASCII 字节",
        methodEn: "Each IDAT chunk byte length (1..=255) encodes 1 UTF-8 / ASCII byte",
        techSpec: `IDAT Length Sequence · ${chunkIndices.length} 块`,
        explainZh: "PNG 解码器会把所有 IDAT 块拼接成一条连续压缩流，如何切分块大小完全不影响画面，因此可以把字符编码藏在每个 IDAT 的长度值里。",
        explainEn: "PNG decoders concatenate all IDAT chunks regardless of chunk boundaries, letting each IDAT chunk's length value secretly encode text bytes without changing the picture.",
        previewText: f.decodedText,
        copyText,
        proofSteps,
        location: null,
        target: {
          type: "chunkStructure",
          chunkIndices,
          highlightLabelZh: `IDAT 长度隐写 (${chunkIndices.length} 块)`,
          highlightLabelEn: `IDAT Length Stego (${chunkIndices.length} chunks)`,
          fileOffset,
          byteLen: chunkIndices.length,
          previewPngBytes: null,
        },
        carvedBytes: textBytes,
        carvedExtension: "txt",
        carvedArtifact: {
          kind: CARVED_KIND.asciiText,
          data: textBytes,
          extension: "txt",
          byteLen: textBytes.length,
          preview: f.decodedText,
          openablePng: null,
        },
        zipEntries: [],
        openablePngBytes: null,
      });
    } else if (f.kind === CHUNK_STEGO_KIND.idatCrcBytesAscii) {
      const badOnly = f.badOnly !== false;
      const isLe = f.endian === "LE";
      const carrying = [];
      for (let ord = 0; ord < idats.length; ord++) {
        const c = idats[ord].chunk;
        const ok = Boolean(c.crcValid) && (c.crc >>> 0) === computeChunkCrc(c.typeBytes, c.data);
        if (!badOnly || !ok) carrying.push({ ord, idx: idats[ord].chunkIndex, chunk: c });
      }
      const chunkIndices = carrying.map((x) => x.idx);
      const first1 = chunkIndices.length > 0 ? chunkIndices[0] + 1 : 1;
      const last1 = chunkIndices.length > 0 ? chunkIndices[chunkIndices.length - 1] + 1 : first1;
      const fileOffset = chunkIndices.length > 0 ? chunkOffsets[chunkIndices[0]] : null;
      const endianCode = isLe ? "LE" : "BE";
      const endianZh = isLe ? "小端" : "大端";

      const accum = [];
      const proofSteps = [];
      for (const item of carrying.slice(0, 4)) {
        const crc = item.chunk.crc >>> 0;
        const b4 = isLe
          ? new Uint8Array([crc & 0xff, (crc >>> 8) & 0xff, (crc >>> 16) & 0xff, (crc >>> 24) & 0xff])
          : new Uint8Array([(crc >>> 24) & 0xff, (crc >>> 16) & 0xff, (crc >>> 8) & 0xff, crc & 0xff]);
        for (const v of b4) accum.push(v);
        const hexCrc = `0x${crc.toString(16).toUpperCase().padStart(8, "0")}`;
        const utf8Part = decodeUtf8Strict(b4);
        let chunkPreview;
        if (utf8Part !== null && !Array.from(utf8Part).some((ch) => isControlCp(ch.codePointAt(0)))) {
          chunkPreview = `'${utf8Part}'`;
        } else {
          const lossy = decodeUtf8Lossy(Uint8Array.from(accum));
          const clean = Array.from(lossy)
            .filter((ch) => ch !== "\uFFFD" && (!isControlCp(ch.codePointAt(0)) || ch === " "))
            .slice(0, 12)
            .join("");
          chunkPreview = clean.length > 0 ? `"${clean}"` : formatHexShort(b4, 4);
        }
        proofSteps.push({
          titleZh: `IDAT #${item.ord + 1} · CRC=${hexCrc}`,
          titleEn: `IDAT #${item.ord + 1} · CRC=${hexCrc}`,
          detailZh: `IDAT #${item.ord + 1} 校验码 ${hexCrc} (${endianZh}字节 [${formatHexShort(b4, 4)}]) → ${chunkPreview}`,
          detailEn: `IDAT #${item.ord + 1} checksum ${hexCrc} (${endianCode} bytes [${formatHexShort(b4, 4)}]) → ${chunkPreview}`,
          bitSamples: [],
          assembledBits: null,
          resultByteHex: hexCrc,
          resultChar: chunkPreview,
        });
      }

      out.push({
        id: 0,
        category: DEEP_SEARCH_CATEGORY.chunkSideChannel,
        confidence: conf100,
        headlineZh: `${chunkIndices.length} 个 IDAT 块校验码藏匿文本`,
        headlineEn: `${chunkIndices.length} IDAT CRC-32 Checksums Hide Text`,
        whereZh: `第 ${first1}..=${last1} 号数据块中共 ${chunkIndices.length} 个 IDAT 的 4 字节 CRC-32 字段`,
        whereEn: `4-byte CRC-32 fields of ${chunkIndices.length} IDAT chunks (blocks #${first1}..=${last1})`,
        methodZh: `每块 4 字节 CRC-32 按${endianZh}序直接拼出 UTF-8 / ASCII 文本`,
        methodEn: `4-byte CRC-32 per chunk concatenated in ${endianCode} order`,
        techSpec: `IDAT CRC-32 ${endianCode} · ${chunkIndices.length} 块`,
        explainZh: "每个 PNG 数据块末尾都有 4 字节 CRC-32 校验码。许多看图器会忽略 IDAT 校验失败，因此可将隐藏文字直接写入这些 CRC 字段（切勿修复覆盖 CRC）。",
        explainEn: "Each PNG chunk ends with a 4-byte CRC-32 checksum. Forgiving viewers still render IDAT chunks with mismatched CRCs, allowing text bytes to hide inside the CRC fields.",
        previewText: f.decodedText,
        copyText,
        proofSteps,
        location: null,
        target: {
          type: "chunkStructure",
          chunkIndices,
          highlightLabelZh: `IDAT CRC 隐写 (${chunkIndices.length} 块)`,
          highlightLabelEn: `IDAT CRC Stego (${chunkIndices.length} chunks)`,
          fileOffset,
          byteLen: chunkIndices.length * 4,
          previewPngBytes: null,
        },
        carvedBytes: textBytes,
        carvedExtension: "txt",
        carvedArtifact: {
          kind: CARVED_KIND.asciiText,
          data: textBytes,
          extension: "txt",
          byteLen: textBytes.length,
          preview: f.decodedText,
          openablePng: null,
        },
        zipEntries: [],
        openablePngBytes: null,
      });
    } else if (f.kind === CHUNK_STEGO_KIND.idatCrcValidityBits) {
      const okIsOne = f.okIsOne !== false;
      const msbFirst = f.msbFirst !== false;
      const bitOffset = f.bitOffset || 0;
      const validity = idats.map(({ chunk }) => Boolean(chunk.crcValid) && (chunk.crc >>> 0) === computeChunkCrc(chunk.typeBytes, chunk.data));
      const chunkIndices = idats.map((x) => x.chunkIndex);
      const first1 = chunkIndices.length > 0 ? chunkIndices[0] + 1 : 1;
      const last1 = chunkIndices.length > 0 ? chunkIndices[chunkIndices.length - 1] + 1 : first1;
      const fileOffset = chunkIndices.length > 0 ? chunkOffsets[chunkIndices[0]] : null;

      const proofSteps = [];
      for (let bIdx = 0; bitOffset + (bIdx + 1) * 8 <= validity.length && proofSteps.length < 4; bIdx++) {
        let byte = 0;
        let statusStr = "";
        for (let k = 0; k < 8; k++) {
          const isOk = validity[bitOffset + bIdx * 8 + k];
          statusStr += isOk ? "✓" : "✗";
          const bit = (okIsOne ? isOk : !isOk) ? 1 : 0;
          if (msbFirst) byte = (byte << 1) | bit;
          else byte |= bit << k;
        }
        if (proofSteps.length === 0 && (byte === 0x00 || byte === 0xff)) continue;
        const startOrd = bitOffset + bIdx * 8 + 1;
        const endOrd = startOrd + 7;
        const bitsStr = byte.toString(2).padStart(8, "0");
        const hexStr = `0x${byte.toString(16).toUpperCase().padStart(2, "0")}`;
        const chDisp = isPrintableAscii(byte) ? `'${String.fromCharCode(byte)}'` : hexStr;
        proofSteps.push({
          titleZh: `IDAT #${startOrd}..#${endOrd} → ${chDisp}`,
          titleEn: `IDAT #${startOrd}..#${endOrd} → ${chDisp}`,
          detailZh: `校验序列 [${statusStr}] → ${bitsStr} = ${hexStr} (${chDisp})`,
          detailEn: `CRC pass/fail [${statusStr}] → ${bitsStr} = ${hexStr} (${chDisp})`,
          bitSamples: [],
          assembledBits: bitsStr,
          resultByte: byte,
          resultByteHex: hexStr,
          resultChar: chDisp,
        });
      }

      const pol = okIsOne ? "OK=1/BAD=0" : "OK=0/BAD=1";
      const ord = msbFirst ? "MSB" : "LSB";
      out.push({
        id: 0,
        category: DEEP_SEARCH_CATEGORY.chunkSideChannel,
        confidence: conf100,
        headlineZh: `${chunkIndices.length} 个 IDAT 块 CRC 有效位拼出隐藏文本`,
        headlineEn: `${chunkIndices.length} IDAT CRC Validity Bits Hide Text`,
        whereZh: `全部 ${chunkIndices.length} 个 IDAT 块 (第 ${first1}..=${last1} 号块) 的 CRC 校验成败序列`,
        whereEn: `CRC validity sequence across ${chunkIndices.length} IDAT chunks (blocks #${first1}..=${last1})`,
        methodZh: `每个 IDAT 校验成败作为 1 位 (${pol} · ${ord} · 位偏移 ${bitOffset})`,
        methodEn: `Each IDAT CRC pass/fail as 1 bit (${pol} · ${ord} · shift ${bitOffset})`,
        techSpec: `IDAT CRC Bits (${pol}, ${ord}, shift ${bitOffset}) · ${chunkIndices.length} 块`,
        explainZh: "每个 IDAT 块的 CRC 校验只有「正确 / 错误」两种结果，天然可以表示 0 或 1；每连续 8 个 IDAT 块拼成 1 字节，就能无痕隐藏一整段文字。",
        explainEn: "Every IDAT chunk's CRC check is either valid or invalid, encoding 1 bit per chunk. Grouping 8 consecutive IDAT chunks reconstructs hidden text bytes without modifying pixels.",
        previewText: f.decodedText,
        copyText,
        proofSteps,
        location: null,
        target: {
          type: "chunkStructure",
          chunkIndices,
          highlightLabelZh: `IDAT CRC 有效位 (${chunkIndices.length} 块)`,
          highlightLabelEn: `IDAT CRC Validity Bits (${chunkIndices.length} chunks)`,
          fileOffset,
          byteLen: Math.floor(chunkIndices.length / 8),
          previewPngBytes: null,
        },
        carvedBytes: textBytes,
        carvedExtension: "txt",
        carvedArtifact: {
          kind: CARVED_KIND.asciiText,
          data: textBytes,
          extension: "txt",
          byteLen: textBytes.length,
          preview: f.decodedText,
          openablePng: null,
        },
        zipEntries: [],
        openablePngBytes: null,
      });
    }
  }
}

function collectUnusedIdatFindings(doc, chunkOffsets, opts, out, strideNoise) {
  const report = scanIdatUnusedAndIend(doc, opts);
  const hasUnusedOrIend = report.unusedBytesLen > 0 || report.iendPayloadLen > 0;
  if (!hasUnusedOrIend && report.artifacts.length === 0 && report.strideHits.length === 0) return;

  const idatSpans = [];
  let totalIdatLen = 0;
  let idatOrd = 0;
  for (let idx = 0; idx < doc.chunks.length; idx++) {
    const c = doc.chunks[idx];
    if (isIdatTypeBytes(c.typeBytes)) {
      const start = totalIdatLen;
      totalIdatLen += c.data.length;
      idatSpans.push({ ord: idatOrd++, chunkIndex: idx, start, end: totalIdatLen });
    }
  }
  const consumedTotal = Math.max(0, totalIdatLen - report.unusedBytesLen);
  const unusedChunkIndices = idatSpans.filter((s) => s.end > consumedTotal).map((s) => s.chunkIndex);
  let iendChunkIdx = -1;
  for (let i = doc.chunks.length - 1; i >= 0; i--) {
    if (isIendTypeBytes(doc.chunks[i].typeBytes)) {
      iendChunkIdx = i;
      break;
    }
  }

  const resolveUnusedFileOffset = (relOff) => {
    const streamPos = consumedTotal + relOff;
    const hit = idatSpans.find((s) => streamPos >= s.start && streamPos < s.end);
    if (!hit || chunkOffsets[hit.chunkIndex] === undefined) return null;
    return chunkOffsets[hit.chunkIndex] + 8 + (streamPos - hit.start);
  };

  const coveredFlags = new Set();

  // 1. Non-empty IEND offset pointer
  if (report.iendOffsetHint !== null) {
    const fileOff = report.iendOffsetHint;
    const hexOff = fileOff.toString(16).toUpperCase().padStart(4, "0");
    const preview = report.iendOffsetPreview || `@0x${hexOff} (${fileOff})`;
    const flagFromPrev = findFlagSubstring(encodeUtf8(preview));
    let flagFromStride = null;
    for (const sh of report.strideHits) {
      const fl = findFlagSubstring(encodeUtf8(sh.text));
      if (fl) {
        flagFromStride = { stride: sh.stride, text: fl.text };
        break;
      }
    }
    const foundFlag = flagFromPrev ? flagFromPrev.text : flagFromStride ? flagFromStride.text : null;
    if (foundFlag) coveredFlags.add(foundFlag);

    const chunkIndices = [];
    if (iendChunkIdx >= 0) chunkIndices.push(iendChunkIdx);
    for (const u of unusedChunkIndices) {
      if (!chunkIndices.includes(u)) chunkIndices.push(u);
    }

    const proofSteps = [];
    if (iendChunkIdx >= 0) {
      const iendChunk = doc.chunks[iendChunkIdx];
      const iendHex = formatHexShort(iendChunk.data, 8);
      proofSteps.push({
        titleZh: `步骤 1 · 非空 IEND 块偏移值 0x${hexOff}`,
        titleEn: `Step 1 · Non-empty IEND offset 0x${hexOff}`,
        detailZh: `标准 IEND 长度应为 0，但此处包含 ${iendChunk.data.length} 字节 [${iendHex}] → 大端整数 = ${fileOff} (0x${hexOff})`,
        detailEn: `Standard IEND is 0 bytes, but here contains ${iendChunk.data.length} bytes [${iendHex}] → big-endian offset ${fileOff} (0x${hexOff})`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: `0x${hexOff}`,
        resultChar: `@${fileOff}`,
      });
    }
    const rawFile = doc.toBytes();
    if (fileOff < rawFile.length) {
      const slice = rawFile.subarray(fileOff, Math.min(rawFile.length, fileOff + 16));
      proofSteps.push({
        titleZh: `步骤 2 · 跳转文件偏移 0x${hexOff}`,
        titleEn: `Step 2 · Seek to file offset 0x${hexOff}`,
        detailZh: `偏移 ${fileOff} 处的原始字节：[${formatHexShort(slice, 12)}]`,
        detailEn: `Raw bytes at offset ${fileOff}: [${formatHexShort(slice, 12)}]`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: formatHexShort(slice, 4),
        resultChar: null,
      });
    }
    const strideUsed = flagFromStride ? flagFromStride.stride : 1;
    const decodedDisp = foundFlag || preview;
    proofSteps.push({
      titleZh: strideUsed > 1 ? `步骤 3 · 步长 ${strideUsed} 隔字节提取文本` : "步骤 3 · 提取目标偏移处文本",
      titleEn: strideUsed > 1 ? `Step 3 · Stride-${strideUsed} byte extraction` : "Step 3 · Extract text at target offset",
      detailZh: `从偏移 ${fileOff} 提取得到：${decodedDisp}`,
      detailEn: `Extracted from offset ${fileOff}: ${decodedDisp}`,
      bitSamples: [],
      assembledBits: null,
      resultByteHex: null,
      resultChar: Array.from(decodedDisp).slice(0, 24).join(""),
    });

    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.unusedIdatStream,
      confidence: foundFlag ? 98.5 : 88.0,
      headlineZh: foundFlag ? "非空 IEND 偏移指针藏匿 Flag" : "非空 IEND 块包含文件偏移线索",
      headlineEn: foundFlag ? "Non-Empty IEND Offset Points to Hidden Flag" : "Non-Empty IEND Carries File Offset Hint",
      whereZh: `IEND 块负载 (${report.iendPayloadLen}B) 指向文件偏移 0x${hexOff} (${fileOff})`,
      whereEn: `IEND payload (${report.iendPayloadLen}B) points to file offset 0x${hexOff} (${fileOff})`,
      methodZh: strideUsed > 1 ? `IEND 大端偏移指针 + 步长 ${strideUsed} 隔字节读取` : "IEND 大端文件偏移指针",
      methodEn: strideUsed > 1 ? `IEND big-endian offset pointer + stride-${strideUsed} read` : "IEND big-endian file offset pointer",
      techSpec: `IEND -> @0x${hexOff} · stride=${strideUsed}`,
      explainZh: "PNG 规范要求 IEND 块长度为 0。此处把隐藏数据所在的文件偏移量写进 IEND，并把文字隔字节藏在主图 Zlib 流结束后的未使用 IDAT 字节中。",
      explainEn: "PNG requires IEND to be 0 bytes. Here IEND stores a file offset pointing straight into unused post-zlib IDAT bytes carrying the hidden text.",
      previewText: foundFlag || preview,
      copyText: foundFlag || report.iendOffsetPreview,
      proofSteps,
      location: null,
      target: {
        type: "chunkStructure",
        chunkIndices,
        highlightLabelZh: `IEND 指针 → 0x${hexOff}`,
        highlightLabelEn: `IEND Pointer → 0x${hexOff}`,
        fileOffset: fileOff,
        byteLen: Math.max(report.unusedBytesLen, report.iendPayloadLen),
        previewPngBytes: null,
      },
      carvedBytes: null,
      carvedExtension: "txt",
      carvedArtifact: null,
      zipEntries: [],
      openablePngBytes: null,
    });
  }

  // 2. Structured artifacts carved from unused IDAT / non-empty IEND
  const idatArtifacts = report.artifacts.filter((a) => !a.sourceEn.startsWith("Post-IEND"));
  const hasStructured = idatArtifacts.some(
    (a) => a.kind !== CARVED_KIND.rawBinary && a.kind !== CARVED_KIND.asciiText
  );

  for (const art of idatArtifacts) {
    const prevFlag = findFlagSubstring(encodeUtf8(art.preview));
    if (
      (art.kind === CARVED_KIND.rawBinary || art.kind === CARVED_KIND.asciiText) &&
      prevFlag &&
      coveredFlags.has(prevFlag.text)
    ) {
      continue;
    }

    const kindInfo = getCarvedKindInfo(art.kind);
    const isFromIend = art.sourceEn.includes("IEND");
    const chunkIndices = isFromIend ? (iendChunkIdx >= 0 ? [iendChunkIdx] : []) : unusedChunkIndices.slice();
    const fileOffset = isFromIend
      ? iendChunkIdx >= 0
        ? chunkOffsets[iendChunkIdx]
        : null
      : resolveUnusedFileOffset(art.offset);

    const pngDims = pngDimsFromBytes(art.openablePng);
    const dataFlag =
      prevFlag ||
      (art.decompressedData ? findFlagSubstring(art.decompressedData) : null) ||
      findFlagSubstring(art.data);
    const artFlag = dataFlag ? dataFlag.text : null;
    if (artFlag) coveredFlags.add(artFlag);

    const zipEntries = art.kind === CARVED_KIND.zipArchive ? parseZipArchive(art.data).entries : [];

    let headlineZh;
    let headlineEn;
    let confidence;
    if (pngDims) {
      const [pw, ph] = pngDims;
      if (art.kind === CARVED_KIND.zlibStream) {
        headlineZh = `IDAT 尾部隐藏 ${pw}×${ph} 图片`;
        headlineEn = `Unused IDAT Hides ${pw}×${ph} PNG Image`;
      } else {
        headlineZh = `IDAT 尾部 ${kindInfo.labelZh}藏匿 ${pw}×${ph} 图片`;
        headlineEn = `Unused IDAT ${kindInfo.labelEn} Hides ${pw}×${ph} Image`;
      }
      confidence = 98.0;
    } else if (artFlag) {
      headlineZh = `IDAT 尾部${kindInfo.labelZh}藏匿 Flag 文本`;
      headlineEn = `Unused IDAT ${kindInfo.labelEn} Hides Flag`;
      confidence = 98.0;
    } else if (art.kind === CARVED_KIND.rawBinary) {
      headlineZh = `IDAT 尾部发现 ${formatSizeHuman(art.byteLen)} 未使用字节`;
      headlineEn = `${formatSizeHuman(art.byteLen)} Unused Post-Zlib IDAT Bytes`;
      confidence = 72.0;
    } else {
      headlineZh = `IDAT 尾部发现${kindInfo.labelZh}`;
      headlineEn = `Unused IDAT ${kindInfo.labelEn}`;
      confidence = 90.0;
    }

    const firstOrd1 = report.firstUnusedIdatIndex !== null ? report.firstUnusedIdatIndex + 1 : 1;
    const whereZh = isFromIend
      ? `非空 IEND 块内部 (${formatSizeHuman(art.byteLen)})`
      : `第 ${firstOrd1} 个 IDAT 块末尾之后 (偏移 +${art.offset}，共 ${formatSizeHuman(art.byteLen)})`;
    const whereEn = isFromIend
      ? `Inside non-empty IEND chunk (${formatSizeHuman(art.byteLen)})`
      : `After IDAT #${firstOrd1} zlib end (offset +${art.offset}, ${formatSizeHuman(art.byteLen)})`;

    const magicHex = formatHexShort(art.data, 8);
    const offHex = fileOffset !== null ? `0x${fileOffset.toString(16).toUpperCase()}` : `+${art.offset}`;
    const proofSteps = [
      {
        titleZh: "步骤 1 · 定位主图 Zlib 流终点",
        titleEn: "Step 1 · Locate primary zlib StreamEnd",
        detailZh: `主图 IDAT 流在 ${consumedTotal} 字节处已完整结束，但后面仍有 ${formatSizeHuman(report.unusedBytesLen)} (${report.unusedBytesLen} 字节) 未被解码器读取的数据`,
        detailEn: `Primary IDAT zlib stream finished at ${consumedTotal} bytes, leaving ${formatSizeHuman(report.unusedBytesLen)} (${report.unusedBytesLen} bytes) ignored by viewers`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: null,
        resultChar: `+${report.unusedBytesLen}B`,
      },
      {
        titleZh: `步骤 2 · 识别隐藏数据魔数头 (${kindInfo.labelZh})`,
        titleEn: `Step 2 · Identify header signature (${kindInfo.labelEn})`,
        detailZh: `在文件偏移 ${offHex} 检测到头部字节 [${magicHex}]`,
        detailEn: `Detected header bytes [${magicHex}] at file offset ${offHex}`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: formatHexShort(art.data, 4),
        resultChar: kindInfo.extension.toUpperCase(),
      },
      {
        titleZh: "步骤 3 · 自动解压与重建结果",
        titleEn: "Step 3 · Auto-decompress & reconstruct",
        detailZh: art.preview,
        detailEn: art.preview,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: null,
        resultChar: pngDims ? `${pngDims[0]}×${pngDims[1]} PNG` : artFlag,
      },
    ];

    const sep = /^[A-Za-z0-9]/.test(kindInfo.labelZh) ? " " : "";
    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.unusedIdatStream,
      confidence,
      headlineZh,
      headlineEn,
      whereZh,
      whereEn,
      methodZh: `主图 Zlib 流结束标记 (StreamEnd) 后的附加${sep}${kindInfo.labelZh}`,
      methodEn: `${kindInfo.labelEn} appended after primary IDAT zlib StreamEnd`,
      techSpec: `Unused IDAT +${art.offset} · ${kindInfo.extension.toUpperCase()} · ${formatSizeHuman(art.byteLen)}`,
      explainZh: "PNG 解码器解压完主图 Zlib 流后会自动忽略 IDAT 中剩余的字节，因此往尾部塞入第二段 Zlib 图像或压缩包（BZip2/LZMA/GZIP）不会影响原图显示。",
      explainEn: "PNG decoders stop inflating IDAT once the primary zlib stream ends, so extra IDAT bytes can silently carry a second image or compressed archive (BZip2/LZMA/GZIP).",
      previewText: art.preview,
      copyText:
        artFlag ||
        (art.kind === CARVED_KIND.asciiText || art.kind === CARVED_KIND.lzmaArchive ? art.preview : null),
      proofSteps,
      location: null,
      target: {
        type: "chunkStructure",
        chunkIndices,
        highlightLabelZh: `未使用 IDAT (${kindInfo.labelZh})`,
        highlightLabelEn: `Unused IDAT (${kindInfo.labelEn})`,
        fileOffset,
        byteLen: art.byteLen,
        previewPngBytes: art.openablePng || null,
      },
      carvedBytes: art.data,
      carvedExtension: kindInfo.extension,
      carvedArtifact: {
        kind: art.kind,
        data: art.data,
        extension: kindInfo.extension,
        byteLen: art.byteLen,
        preview: art.preview,
        openablePng: art.openablePng || null,
      },
      zipEntries,
      openablePngBytes: art.openablePng || null,
    });
  }

  // 3. Stride hits inside unused IDAT bytes
  if (report.unusedBytesLen > 0) {
    for (const sh of report.strideHits) {
      const fl = findFlagSubstring(encodeUtf8(sh.text));
      if (fl && !coveredFlags.has(fl.text)) {
        coveredFlags.add(fl.text);
        const fileOff = resolveUnusedFileOffset(0);
        out.push({
          id: 0,
          category: DEEP_SEARCH_CATEGORY.unusedIdatStream,
          confidence: 95.0,
          headlineZh: `IDAT 未使用流步长 ${sh.stride} 藏匿 Flag`,
          headlineEn: `Unused IDAT Stride-${sh.stride} Hides Flag`,
          whereZh: `未使用 IDAT 字节流 (${formatSizeHuman(report.unusedBytesLen)}) 中每隔 ${sh.stride} 字节采样`,
          whereEn: `Every ${sh.stride} bytes inside unused IDAT stream (${formatSizeHuman(report.unusedBytesLen)})`,
          methodZh: `按步长 stride=${sh.stride} 隔字节抽取可读 ASCII`,
          methodEn: `Stride-${sh.stride} byte sampling for ASCII`,
          techSpec: `Unused IDAT · stride=${sh.stride}`,
          explainZh: "攻击者在未使用 IDAT 字节中将字符按固定间隔穿插写入，普通 strings 扫描无法直接看到，按对应步长隔字节读取即可还原。",
          explainEn: "Characters are interleaved at a fixed byte stride inside unused IDAT bytes so plain string scans miss them, while strided sampling recovers the flag.",
          previewText: fl.text,
          copyText: fl.text,
          proofSteps: [
            {
              titleZh: `步长 ${sh.stride} 采样还原 Flag`,
              titleEn: `Stride-${sh.stride} sampling recovers Flag`,
              detailZh: `在未使用 IDAT 数据中每隔 ${sh.stride} 字节取 1 字节 → ${fl.text}`,
              detailEn: `Sampling every ${sh.stride} bytes in unused IDAT → ${fl.text}`,
              bitSamples: [],
              assembledBits: null,
              resultByteHex: null,
              resultChar: fl.text,
            },
          ],
          location: null,
          target: {
            type: "chunkStructure",
            chunkIndices: unusedChunkIndices,
            highlightLabelZh: `未使用 IDAT (步长 ${sh.stride})`,
            highlightLabelEn: `Unused IDAT (stride ${sh.stride})`,
            fileOffset: fileOff,
            byteLen: report.unusedBytesLen,
            previewPngBytes: null,
          },
          carvedBytes: null,
          carvedExtension: "txt",
          carvedArtifact: null,
          zipEntries: [],
          openablePngBytes: null,
        });
      } else if (hasStructured || coveredFlags.size > 0) {
        strideNoise.push(sh);
      }
    }
  }
}

function collectIendTrailingFindings(doc, out) {
  const trail = inspectTrailingData(doc);
  if (!trail) return;

  let iendIdx = -1;
  let fileOffset = 8;
  for (let i = 0; i < doc.chunks.length; i++) {
    if (isIendTypeBytes(doc.chunks[i].typeBytes)) iendIdx = i;
    fileOffset += 12 + doc.chunks[i].data.length;
  }

  const data = doc.trailingData;
  let openablePng = carveEmbeddedPng(data);
  if (!openablePng) {
    const pos = findSubslice(data, PNG_SIGNATURE, 0);
    if (pos >= 0) openablePng = carveEmbeddedPng(data.subarray(pos));
  }
  const zipEntries = startsWithBytes(data, 0, ZIP_LFH) ? parseZipArchive(data).entries : [];

  let foundFlag = findFlagSubstring(data);
  if (!foundFlag) {
    for (const e of zipEntries) {
      const fl = findFlagSubstring(e.data);
      if (fl) {
        foundFlag = fl;
        break;
      }
    }
  }

  // Also check stride-2..8 hidden flags inside post-IEND trailing data
  let strideFlagHit = null;
  if (!foundFlag && data.length >= 12) {
    for (let stride = 2; stride <= 8 && !strideFlagHit; stride++) {
      for (let phase = 0; phase < stride && !strideFlagHit; phase++) {
        const sampled = [];
        for (let i = phase; i < data.length; i += stride) sampled.push(data[i]);
        const fl = findFlagSubstring(Uint8Array.from(sampled));
        if (fl) strideFlagHit = { stride, text: fl.text };
      }
    }
  }

  const flagText = foundFlag ? foundFlag.text : strideFlagHit ? strideFlagHit.text : null;

  const extMap = {
    "Embedded PNG Image": "png",
    "ZIP Archive (PK)": "zip",
    "GZIP Archive": "gz",
    "BZip2 Archive": "bz2",
    "Embedded JPEG Image": "jpg",
    "Embedded PDF Document": "pdf",
    "UTF-8 Text": "txt",
  };
  const ext = extMap[trail.detectedFormat] || "bin";
  const pngDims = pngDimsFromBytes(openablePng);

  let headlineZh;
  let headlineEn;
  let confidence;
  if (flagText) {
    headlineZh = strideFlagHit
      ? `IEND 文件尾步长 ${strideFlagHit.stride} 藏匿 Flag`
      : `IEND 文件尾附加数据藏匿 Flag (${trail.detectedFormat})`;
    headlineEn = strideFlagHit
      ? `IEND Trailing Stride-${strideFlagHit.stride} Hides Flag`
      : `IEND Trailing Data Hides Flag (${trail.detectedFormat})`;
    confidence = 97.0;
  } else if (pngDims) {
    headlineZh = `IEND 文件尾附加 ${pngDims[0]}×${pngDims[1]} 隐藏 PNG 图片`;
    headlineEn = `IEND Trailing Data Appends ${pngDims[0]}×${pngDims[1]} PNG Image`;
    confidence = 96.0;
  } else if (zipEntries.length > 0 || trail.detectedFormat === "ZIP Archive (PK)") {
    headlineZh = "IEND 文件尾附加 ZIP 压缩包 (图种)";
    headlineEn = "IEND Trailing Data Appends ZIP Archive";
    confidence = 94.0;
  } else if (trail.detectedFormat === "UTF-8 Text") {
    headlineZh = "IEND 文件尾附加隐藏文本";
    headlineEn = "IEND Trailing Data Appends Hidden Text";
    confidence = 90.0;
  } else {
    headlineZh = `IEND 文件尾附加 ${formatSizeHuman(trail.byteLen)} 隐藏数据`;
    headlineEn = `IEND Trailing Data (${formatSizeHuman(trail.byteLen)})`;
    confidence = trail.detectedFormat === "Unknown Binary" ? 78.0 : 88.0;
  }

  let previewText;
  if (flagText) {
    previewText = flagText;
  } else if (zipEntries.length > 0) {
    const names = zipEntries.slice(0, 4).map((e) => `${e.name} (${e.data.length}B)`).join(", ");
    previewText = `ZIP [${names}]`;
  } else if (trail.detectedFormat === "UTF-8 Text") {
    previewText = decodeUtf8Lossy(data.subarray(0, Math.min(data.length, 200))).trim();
  } else {
    previewText = `${trail.detectedFormat} · ${trail.asciiPreview}`;
  }

  const offHex = fileOffset.toString(16).toUpperCase();
  const magicHex = formatHexShort(data, 8);
  const proofSteps = [
    {
      titleZh: `步骤 1 · IEND 结束块后仍有 ${formatSizeHuman(trail.byteLen)}`,
      titleEn: `Step 1 · ${trail.byteLen} bytes appended after IEND`,
      detailZh: `PNG 文件在偏移 0x${offHex} (${fileOffset}) 处已通过 IEND 结束，但文件末尾仍多出 ${trail.byteLen} 字节`,
      detailEn: `PNG terminates at IEND offset 0x${offHex} (${fileOffset}), followed by ${trail.byteLen} trailing bytes`,
      bitSamples: [],
      assembledBits: null,
      resultByteHex: `0x${offHex}`,
      resultChar: `+${trail.byteLen}B`,
    },
    {
      titleZh: `步骤 2 · 头部魔数识别：${trail.detectedFormat}`,
      titleEn: `Step 2 · Signature sniff: ${trail.detectedFormat}`,
      detailZh: `附加数据前 8 字节：[${magicHex}] → 识别为 ${trail.detectedFormat}`,
      detailEn: `Leading bytes: [${magicHex}] → identified as ${trail.detectedFormat}`,
      bitSamples: [],
      assembledBits: null,
      resultByteHex: formatHexShort(data, 4),
      resultChar: ext.toUpperCase(),
    },
    {
      titleZh: strideFlagHit ? `步骤 3 · 步长 ${strideFlagHit.stride} 采样提取` : "步骤 3 · 提取内容预览",
      titleEn: strideFlagHit ? `Step 3 · Stride-${strideFlagHit.stride} extraction` : "Step 3 · Extracted payload preview",
      detailZh: previewText,
      detailEn: previewText,
      bitSamples: [],
      assembledBits: null,
      resultByteHex: null,
      resultChar: flagText,
    },
  ];

  out.push({
    id: 0,
    category: DEEP_SEARCH_CATEGORY.iendTrailing,
    confidence,
    headlineZh,
    headlineEn,
    whereZh: `IEND 结束块之后的文件尾 (偏移 0x${offHex}，共 ${formatSizeHuman(trail.byteLen)})`,
    whereEn: `After IEND terminator at offset 0x${offHex} (${formatSizeHuman(trail.byteLen)})`,
    methodZh: strideFlagHit
      ? `文件尾直拼附加数据 · 步长 ${strideFlagHit.stride} 隔字节提取`
      : `文件尾直拼附加数据 · 识别格式：${trail.detectedFormat}`,
    methodEn: strideFlagHit
      ? `Appended trailing payload · stride-${strideFlagHit.stride} sampling`
      : `Appended trailing payload · detected ${trail.detectedFormat}`,
    techSpec: `IEND +${trail.byteLen}B · ${trail.detectedFormat}`,
    explainZh: "PNG 规范规定解码器读到 IEND 结束块就立即停止，因此直接拼接在文件末尾的 ZIP、图片或文本完全不影响原图显示，是最经典的「图种」隐写。",
    explainEn: "PNG viewers stop reading immediately after the IEND chunk, so any ZIP, image, or text appended at EOF stays invisible during normal viewing.",
    previewText,
    copyText: flagText || (trail.detectedFormat === "UTF-8 Text" ? previewText : null),
    proofSteps,
    location: null,
    target: {
      type: "chunkStructure",
      chunkIndices: iendIdx >= 0 ? [iendIdx] : [],
      highlightLabelZh: `IEND 文件尾 (+${formatSizeHuman(trail.byteLen)})`,
      highlightLabelEn: `IEND Trailer (+${formatSizeHuman(trail.byteLen)})`,
      fileOffset,
      byteLen: trail.byteLen,
      previewPngBytes: openablePng || null,
    },
    carvedBytes: data.slice(),
    carvedExtension: ext,
    carvedArtifact: {
      kind: openablePng
        ? CARVED_KIND.pngImage
        : ext === "zip"
          ? CARVED_KIND.zipArchive
          : ext === "txt"
            ? CARVED_KIND.asciiText
            : CARVED_KIND.rawBinary,
      data: data.slice(),
      extension: ext,
      byteLen: data.length,
      preview: previewText,
      openablePng: openablePng || null,
    },
    zipEntries,
    openablePngBytes: openablePng || null,
  });
}

function collectApngFindings(doc, opts, out) {
  const rep =
    opts && typeof opts.analyzeApngForensics === "function"
      ? opts.analyzeApngForensics(doc)
      : analyzeApngForensicsLite(doc);
  if (!rep) return;

  const outlierFlashFrames = rep.outlierFlashFrames || [];
  const decodedDelayText = rep.decodedDelayNumAscii || null;
  const delayBinaryHint = rep.delayBinaryHint || null;
  const hasVaryingOffsets = Boolean(rep.hasVaryingOffsets);
  const frameCount = rep.frameCount || 0;
  const medianDelayMs = rep.medianDelayMs || 0;

  if (
    outlierFlashFrames.length === 0 &&
    !decodedDelayText &&
    !delayBinaryHint &&
    !hasVaryingOffsets
  ) {
    return;
  }

  // 1. Outlier flash frames
  if (outlierFlashFrames.length > 0) {
    const frameIndices = outlierFlashFrames.map((f) => f.frameIndex);
    const outlierDelayMs = outlierFlashFrames.map((f) => [f.frameIndex, f.delayMs]);
    const oneBasedList = outlierFlashFrames.map((f) => `#${f.frameIndex + 1}`).join(", ");
    const minFlash = Math.min(...outlierFlashFrames.map((f) => f.delayMs));

    const proofSteps = outlierFlashFrames.slice(0, 4).map((f) => {
      const den = f.delayDen === 0 ? 100 : f.delayDen;
      return {
        titleZh: `闪现帧 #${f.frameIndex + 1} · 仅停留 ${f.delayMs}ms`,
        titleEn: `Flash Frame #${f.frameIndex + 1} · ${f.delayMs}ms only`,
        detailZh: `帧 #${f.frameIndex + 1} 仅显示 ${f.delayMs}ms (fcTL delay=${f.delayNum}/${den}s)，远低于常规 ${medianDelayMs}ms`,
        detailEn: `Frame #${f.frameIndex + 1} stays only ${f.delayMs}ms (fcTL delay=${f.delayNum}/${den}s), far shorter than normal ${medianDelayMs}ms`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: null,
        resultChar: `#${f.frameIndex + 1} (${f.delayMs}ms)`,
      };
    });

    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.apngStego,
      confidence: 94.0,
      headlineZh: `APNG 发现 ${outlierFlashFrames.length} 个超短闪现帧`,
      headlineEn: `APNG Contains ${outlierFlashFrames.length} Ultra-Short Flash Frames`,
      whereZh: `共 ${frameCount} 帧动画中的第 ${oneBasedList} 帧`,
      whereEn: `Frames ${oneBasedList} out of ${frameCount} APNG frames`,
      methodZh: `常规帧停留 ${medianDelayMs}ms，异常帧仅闪现 ${minFlash}ms（点击可逐帧定格查看）`,
      methodEn: `Normal frames ${medianDelayMs}ms vs flash frames ${minFlash}ms (click to step through)`,
      techSpec: `APNG fcTL delay · ${outlierFlashFrames.length} 帧异常 / ${frameCount} 帧`,
      explainZh: `正常播放时每帧停留约 ${medianDelayMs}ms，但第 ${oneBasedList} 帧仅闪现极短时间（人眼几乎察觉不到），常用于藏匿分段 Flag 画面。`,
      explainEn: `Normal frames display for ~${medianDelayMs}ms, while frames ${oneBasedList} flash far too briefly for the eye to notice — commonly hiding split flag frames.`,
      previewText: `超短闪现帧：${oneBasedList}（${minFlash}ms vs 常规 ${medianDelayMs}ms）`,
      copyText: null,
      proofSteps,
      location: null,
      target: {
        type: "apngFlashFrames",
        frameIndices,
        normalDelayMs: medianDelayMs,
        outlierDelayMs,
      },
      carvedBytes: null,
      carvedExtension: null,
      carvedArtifact: null,
      zipEntries: [],
      openablePngBytes: null,
    });
  }

  // 2. Delay numeric ASCII/UTF-8 or binary/Morse cadence
  if (decodedDelayText) {
    const copyText = cleanCopyTextFor(decodedDelayText);
    const hasFlag = findFlagSubstring(encodeUtf8(decodedDelayText)) !== null;
    const anim = parseApngHeadersLite(doc);
    let proofSteps = [];
    if (anim && anim.frames.length > 0) {
      const items = anim.frames
        .filter((f) => f.delayNum <= 255)
        .slice(0, 16)
        .map((f) => ({
          srcZh: `帧 #${f.frameIndex + 1} delay_num`,
          srcEn: `Frame #${f.frameIndex + 1} delay_num`,
          byte: f.delayNum,
        }));
      proofSteps = buildUtf8IndexedSteps(items, 4);
    }
    const textBytes = encodeUtf8(decodedDelayText);
    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.apngStego,
      confidence: hasFlag ? 98.0 : 89.0,
      headlineZh: hasFlag ? "APNG 帧延迟数值藏匿 Flag 文本" : "APNG 帧延迟数值藏匿隐藏文本",
      headlineEn: hasFlag ? "APNG Frame Delays Hide Flag Text" : "APNG Frame Delays Hide Text",
      whereZh: `全部 ${frameCount} 个 fcTL 块的帧延迟 (delay_num) 字段`,
      whereEn: `fcTL delay_num fields across all ${frameCount} frames`,
      methodZh: "每帧延迟数值直接对应 1 个 ASCII / UTF-8 字节",
      methodEn: "Each frame's delay integer maps directly to 1 ASCII / UTF-8 byte",
      techSpec: `APNG fcTL delay_num · ${frameCount} 帧`,
      explainZh: "APNG 每帧的 fcTL 控制块都包含 16 位延迟数值。把延迟值直接设成字符编码（如 99='c'），动画仍照常播放，却把整段文本藏在时间轴元数据里。",
      explainEn: "Every APNG fcTL header stores a 16-bit frame delay. Encoding ASCII/UTF-8 byte values (e.g. 99='c') directly into those delays hides a full message inside animation timing.",
      previewText: decodedDelayText,
      copyText,
      proofSteps,
      location: null,
      target: { type: "apngDelayText", frameCount },
      carvedBytes: textBytes,
      carvedExtension: "txt",
      carvedArtifact: {
        kind: CARVED_KIND.asciiText,
        data: textBytes,
        extension: "txt",
        byteLen: textBytes.length,
        preview: decodedDelayText,
        openablePng: null,
      },
      zipEntries: [],
      openablePngBytes: null,
    });
  } else if (delayBinaryHint) {
    const copyText = cleanCopyTextFor(delayBinaryHint);
    const hasFlag = findFlagSubstring(encodeUtf8(delayBinaryHint)) !== null;
    const textBytes = encodeUtf8(delayBinaryHint);
    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.apngStego,
      confidence: hasFlag ? 96.0 : 86.0,
      headlineZh: "APNG 帧延迟节奏藏匿编码文本",
      headlineEn: "APNG Frame Delay Cadence Hides Encoded Text",
      whereZh: `全部 ${frameCount} 帧 fcTL 延迟时长序列`,
      whereEn: `fcTL delay duration sequence across ${frameCount} frames`,
      methodZh: "长短帧延迟交替编码为二进制位流或摩斯电码",
      methodEn: "Alternating short/long delays encode binary bits or Morse code",
      techSpec: `APNG fcTL delay bits · ${frameCount} 帧`,
      explainZh: "利用 APNG 帧间极小的长短停顿差异代表 0/1 或点划，肉眼看动画几乎无异常，解码延迟序列即可读出隐藏内容。",
      explainEn: "Subtle short/long frame delay pairs represent 0/1 bits or Morse dots/dashes, hiding text in plain sight along the animation timeline.",
      previewText: delayBinaryHint,
      copyText,
      proofSteps: [],
      location: null,
      target: { type: "apngDelayText", frameCount },
      carvedBytes: textBytes,
      carvedExtension: "txt",
      carvedArtifact: {
        kind: CARVED_KIND.asciiText,
        data: textBytes,
        extension: "txt",
        byteLen: textBytes.length,
        preview: delayBinaryHint,
        openablePng: null,
      },
      zipEntries: [],
      openablePngBytes: null,
    });
  }

  // 3. Varying (x_offset, y_offset) scatter plot
  if (hasVaryingOffsets) {
    const bounds = rep.offsetBounds || { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    const minX = Array.isArray(bounds) ? bounds[0] : bounds.minX || 0;
    const minY = Array.isArray(bounds) ? bounds[1] : bounds.minY || 0;
    const maxX = Array.isArray(bounds) ? bounds[2] : bounds.maxX || 0;
    const maxY = Array.isArray(bounds) ? bounds[3] : bounds.maxY || 0;
    const pts = rep.offsetPoints || [];
    const proofSteps = pts
      .map((pt, i) => ({ i, x: Array.isArray(pt) ? pt[0] : pt.x, y: Array.isArray(pt) ? pt[1] : pt.y }))
      .filter((p) => !(p.i === 0 && p.x === 0 && p.y === 0 && pts.length > 4))
      .slice(0, 4)
      .map((p) => ({
        titleZh: `帧 #${p.i + 1} · 坐标 (${p.x}, ${p.y})`,
        titleEn: `Frame #${p.i + 1} · Offset (${p.x}, ${p.y})`,
        detailZh: `fcTL 贴图偏移 x_offset=${p.x}, y_offset=${p.y} 作为散点图上的一个亮像素点`,
        detailEn: `fcTL sub-frame offset x=${p.x}, y=${p.y} plots one bright point`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: null,
        resultChar: `(${p.x},${p.y})`,
      }));

    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.apngStego,
      confidence: 92.5,
      headlineZh: "APNG 帧偏移坐标拼出隐藏文字",
      headlineEn: "APNG Frame Offsets Plot Hidden Graphic",
      whereZh: `全部 ${frameCount} 帧的贴图位置偏移 (${minX},${minY}) → (${maxX},${maxY})`,
      whereEn: `Sub-frame offsets across all ${frameCount} frames (${minX},${minY}) → (${maxX},${maxY})`,
      methodZh: "提取所有 fcTL 块的 (x_offset, y_offset) 绘制 2D 坐标散点图",
      methodEn: "Plot all fcTL (x_offset, y_offset) coordinates onto a 2D scatter canvas",
      techSpec: `fcTL (x,y) · ${frameCount} 帧`,
      explainZh: "APNG 每帧可在 fcTL 中指定贴图坐标 (x, y)。当几百个子帧的坐标在画布上形成规律点阵时，把所有坐标点绘制出来就会显出隐藏文字或 Flag。",
      explainEn: "Each APNG fcTL chunk specifies an (x, y) paste position. Plotting all sub-frame coordinates together reveals the hidden text or flag shape.",
      previewText: `${frameCount} 个帧坐标点，范围 (${minX},${minY})→(${maxX},${maxY})（在画布查看坐标散点图）`,
      copyText: null,
      proofSteps,
      location: null,
      target: {
        type: "apngOffsetPlot",
        frameCount,
        minX,
        minY,
        maxX,
        maxY,
      },
      carvedBytes: null,
      carvedExtension: null,
      carvedArtifact: null,
      zipEntries: [],
      openablePngBytes: null,
    });
  }
}

function collectPixelBitsFindings(doc, img, paletteIndices, opts, out) {
  const dims = effectiveDims(img);
  if (!dims) return;

  let effPalette = paletteIndices;
  if (!effPalette && doc) {
    const ihdr = doc.parseIhdr();
    if (ihdr && ihdr.colorType === COLOR_TYPE.INDEXED && dims.w * dims.h <= 4_000_000) {
      try {
        effPalette = decodeDocument(doc).paletteIndices;
      } catch {
        effPalette = null;
      }
    }
  }

  const hits = scanZstegDeep(img, {
    paletteIndices: effPalette,
    maxProofSteps: (opts && opts.maxProofSteps) || DEFAULT_MAX_PROOF_STEPS,
  });
  if (hits.length === 0) return;

  const seenFlags = new Set();
  const seenCarvedCrc = new Set();
  let emitted = 0;

  for (const hit of hits) {
    if (emitted >= 6) break;

    let flagOpt = findFlagSubstring(encodeUtf8(hit.preview));
    if (!flagOpt && hit.zipEntries.length > 0) {
      for (const e of hit.zipEntries) {
        const fl = findFlagSubstring(e.data);
        if (fl) {
          flagOpt = fl;
          break;
        }
      }
    }
    const flagStr = flagOpt ? flagOpt.text : null;

    if (flagStr) {
      if (seenFlags.has(flagStr)) continue;
      seenFlags.add(flagStr);
    }
    if (hit.carvedBytes) {
      const h32 = crc32(hit.carvedBytes);
      if (seenCarvedCrc.has(h32)) continue;
      seenCarvedCrc.add(h32);
    }
    if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.readableText) {
      const trimmed = hit.preview.trim();
      const reversed = Array.from(trimmed).reverse().join("");
      let covered = false;
      for (const fl of seenFlags) {
        if (fl.includes(trimmed) || fl.includes(reversed)) {
          covered = true;
          break;
        }
      }
      if (covered) continue;
    }

    const loc = hit.location;
    const { whereZh, whereEn } = formatPixelWhere(loc);
    const { methodZh, methodEn, techSpec } = formatPixelMethod(hit);

    // Recover openable PNG if direct or inside ZIP/GZIP/Zlib
    let openablePngBytes = null;
    if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.pngImage && hit.carvedBytes) {
      try {
        PngDocument.fromBytes(hit.carvedBytes);
        openablePngBytes = hit.carvedBytes;
      } catch {
        openablePngBytes = null;
      }
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.zipArchive) {
      for (const e of hit.zipEntries) {
        if (startsWithBytes(e.data, 0, PNG_SIGNATURE)) {
          try {
            PngDocument.fromBytes(e.data);
            openablePngBytes = e.data;
            break;
          } catch {
            // continue
          }
        }
      }
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.gzipArchive && hit.carvedBytes) {
      const gz = tryInflateGzipLsb(hit.carvedBytes);
      if (gz) openablePngBytes = carveEmbeddedPng(gz.inflated);
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.zlibStream && hit.carvedBytes) {
      const zl = tryInflateZlibLsb(hit.carvedBytes);
      if (zl) openablePngBytes = carveEmbeddedPng(zl.inflated);
    }

    let headlineZh;
    let headlineEn;
    let carvedExt;
    if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.flagText) {
      headlineZh = "像素低位藏匿 Flag 文本";
      headlineEn = "Pixel Bits Hide Flag Text";
      carvedExt = "txt";
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.readableText) {
      headlineZh = "像素低位藏匿可读文本";
      headlineEn = "Pixel Bits Hide Readable Text";
      carvedExt = "txt";
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.zipArchive) {
      headlineZh = flagStr ? "像素低位藏匿 ZIP 压缩包 (含 Flag)" : "像素低位藏匿 ZIP 压缩包";
      headlineEn = flagStr ? "Pixel Bits Hide ZIP Archive (with Flag)" : "Pixel Bits Hide ZIP Archive";
      carvedExt = "zip";
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.pngImage) {
      const pd = pngDimsFromBytes(openablePngBytes);
      const suffix = pd ? ` ${pd[0]}×${pd[1]}` : "";
      headlineZh = `像素低位内嵌${suffix} PNG 图片`;
      headlineEn = `Pixel Bits Hide${suffix} PNG Image`;
      carvedExt = "png";
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.gzipArchive) {
      headlineZh = "像素低位藏匿 GZIP 压缩流";
      headlineEn = "Pixel Bits Hide GZIP Stream";
      carvedExt = "gz";
    } else if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.bzip2Archive) {
      headlineZh = "像素低位藏匿 BZip2 压缩流";
      headlineEn = "Pixel Bits Hide BZip2 Stream";
      carvedExt = "bz2";
    } else {
      headlineZh = "像素低位藏匿 Zlib 压缩流";
      headlineEn = "Pixel Bits Hide Zlib Stream";
      carvedExt = "zlib";
    }

    const hasNonLsbMask = loc.channelMasks.some((m) => m !== 0 && m !== 1);
    const explainZh = hit.isPaletteIndex
      ? "索引图每个像素存的是调色板编号，把编号的最低位替换成 0/1 比特流，搭配相近颜色的调色板项就能肉眼无感地藏匿数据。"
      : hasNonLsbMask
        ? "把隐藏数据的二进制位拆散写进像素颜色通道的特定比特位中（微小数值变化人眼难以分辨），按对应通道与位掩码顺序重新抽取即可完整还原。"
        : "每个像素颜色通道的最低位 (Bit 0) 只会令亮度变化 ±1（满分 255），人眼几乎完全看不出差别，但把这些 0/1 串起来就能藏进文字甚至完整文件。";
    const explainEn = hit.isPaletteIndex
      ? "Indexed PNG pixels store palette numbers; replacing their low bits with a payload bitstream hides data invisibly when nearby palette colors match."
      : hasNonLsbMask
        ? "Payload bits are scattered into specific bit positions of pixel color channels; re-extracting those exact masks and scan order reconstructs the hidden data."
        : "Flipping the least-significant bit (Bit 0) shifts a channel by only ±1 out of 255 — invisible to the human eye — yet concatenating those bits can store text or entire files.";

    const copyText =
      flagStr ||
      (hit.payloadKind === ZSTEG_PAYLOAD_KIND.flagText || hit.payloadKind === ZSTEG_PAYLOAD_KIND.readableText
        ? hit.preview
        : null);

    let confidence = Math.max(0, Math.min(100, hit.confidence * 100));
    if (hit.payloadKind === ZSTEG_PAYLOAD_KIND.zipArchive && flagStr) confidence = 100.0;

    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.pixelBits,
      confidence,
      headlineZh,
      headlineEn,
      whereZh,
      whereEn,
      methodZh,
      methodEn,
      techSpec,
      explainZh,
      explainEn,
      previewText: hit.preview,
      copyText,
      proofSteps: hit.proofSteps,
      location: loc,
      target: {
        type: "pixelRegion",
        location: loc,
        previewPngBytes: openablePngBytes,
      },
      carvedBytes: hit.carvedBytes,
      carvedExtension: carvedExt,
      carvedArtifact: hit.carvedBytes
        ? {
            kind: hit.payloadKind,
            data: hit.carvedBytes,
            extension: carvedExt,
            byteLen: hit.carvedBytes.length,
            preview: hit.preview,
            openablePng: openablePngBytes,
          }
        : null,
      zipEntries: hit.zipEntries,
      openablePngBytes,
    });
    emitted++;
  }
}

function parsePixelBufferLayoutMeta(sourceZh, sourceEn) {
  const extractParen = (s) => {
    const open = s.indexOf("(");
    const close = s.lastIndexOf(")");
    return open >= 0 && close > open ? s.slice(open + 1, close) : s;
  };
  const layoutZh = extractParen(sourceZh);
  const layoutEn = extractParen(sourceEn);
  return {
    layoutZh,
    layoutEn,
    isRgba: layoutEn.startsWith("RGBA"),
    bottomUp: layoutEn.includes("bottom-up"),
    pad4: layoutEn.includes("padded"),
  };
}

function computePixelBufferBbox(w, h, isRgba, bottomUp, pad4, byteOffset, byteLen) {
  if (w === 0 || h === 0) return { x0: 0, y0: 0, x1: 0, y1: 0 };
  const bpp = isRgba ? 4 : 3;
  const rowBytes = w * bpp;
  const pad = !isRgba && pad4 ? (4 - (rowBytes % 4)) % 4 : 0;
  const stride = Math.max(1, rowBytes + pad);
  const startB = byteOffset;
  const endB = byteOffset + Math.max(0, byteLen - 1);

  const startRowI = Math.min(h - 1, Math.floor(startB / stride));
  const endRowI = Math.min(h - 1, Math.floor(endB / stride));
  const startX = Math.min(w - 1, Math.floor((startB % stride) / bpp));
  const endX = Math.min(w - 1, Math.floor((endB % stride) / bpp));

  const sy = bottomUp ? h - 1 - startRowI : startRowI;
  const ey = bottomUp ? h - 1 - endRowI : endRowI;
  const y0 = Math.min(sy, ey);
  const y1 = Math.max(sy, ey);
  const x0 = startRowI === endRowI ? Math.min(startX, endX) : 0;
  const x1 = startRowI === endRowI ? Math.max(startX, endX) : w - 1;
  return { x0, y0, x1, y1 };
}

function collectPixelBufferFindings(img, opts, out) {
  const dims = effectiveDims(img);
  if (!dims) return;
  const carved = carvePixelBufferSignatures(img, opts);
  if (carved.length === 0) return;

  for (const art of carved.slice(0, 6)) {
    const kindInfo = getCarvedKindInfo(art.kind);
    const meta = parsePixelBufferLayoutMeta(art.sourceZh, art.sourceEn);
    const bbox = computePixelBufferBbox(dims.w, dims.h, meta.isRgba, meta.bottomUp, meta.pad4, art.offset, art.byteLen);
    const pngDims = pngDimsFromBytes(art.openablePng);
    const fl = findFlagSubstring(encodeUtf8(art.preview)) || findFlagSubstring(art.data);
    const artFlag = fl ? fl.text : null;
    const zipEntries = art.kind === CARVED_KIND.zipArchive ? parseZipArchive(art.data).entries : [];

    let headlineZh;
    let headlineEn;
    let confidence;
    if (pngDims) {
      headlineZh = `像素缓冲区藏匿 ${pngDims[0]}×${pngDims[1]} 隐藏图片 (${kindInfo.labelZh})`;
      headlineEn = `Pixel Buffer Hides ${pngDims[0]}×${pngDims[1]} Image (${kindInfo.labelEn})`;
      confidence = 98.0;
    } else if (artFlag) {
      headlineZh = "像素缓冲区藏匿 Flag 文本";
      headlineEn = "Pixel Buffer Hides Flag Text";
      confidence = 97.0;
    } else {
      headlineZh = `像素缓冲区发现${kindInfo.labelZh}`;
      headlineEn = `Pixel Buffer Contains ${kindInfo.labelEn}`;
      confidence = 92.0;
    }

    const magicHex = formatHexShort(art.data, 8);
    const proofSteps = [
      {
        titleZh: `步骤 1 · 按「${meta.layoutZh}」展开像素字节`,
        titleEn: `Step 1 · Flatten pixels as ${meta.layoutEn}`,
        detailZh: `将解码像素按 ${meta.layoutZh} 顺序读取，在画面第 ${bbox.y0 + 1}~${bbox.y1 + 1} 行区域（缓冲偏移 +${art.offset}）发现完整文件头`,
        detailEn: `Reading pixels in ${meta.layoutEn} order locates a file header in rows ${bbox.y0 + 1}-${bbox.y1 + 1} (buffer offset +${art.offset})`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: null,
        resultChar: `Y:${bbox.y0}..${bbox.y1}`,
      },
      {
        titleZh: `步骤 2 · 头部魔数验证 (${kindInfo.labelZh})`,
        titleEn: `Step 2 · Verify header magic (${kindInfo.labelEn})`,
        detailZh: `原始像素字节构成头部 [${magicHex}]，总长 ${formatSizeHuman(art.byteLen)}`,
        detailEn: `Raw pixel bytes form header [${magicHex}], length ${formatSizeHuman(art.byteLen)}`,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: formatHexShort(art.data, 4),
        resultChar: kindInfo.extension.toUpperCase(),
      },
      {
        titleZh: "步骤 3 · 提取还原结果",
        titleEn: "Step 3 · Extracted artifact",
        detailZh: art.preview,
        detailEn: art.preview,
        bitSamples: [],
        assembledBits: null,
        resultByteHex: null,
        resultChar: pngDims ? `${pngDims[0]}×${pngDims[1]} PNG` : artFlag,
      },
    ];

    out.push({
      id: 0,
      category: DEEP_SEARCH_CATEGORY.pixelBufferFile,
      confidence,
      headlineZh,
      headlineEn,
      whereZh: `画面第 ${bbox.y0 + 1}~${bbox.y1 + 1} 行像素区 (${bbox.x0},${bbox.y0}) → (${bbox.x1},${bbox.y1})，共 ${formatSizeHuman(art.byteLen)}`,
      whereEn: `Image rows ${bbox.y0 + 1}-${bbox.y1 + 1} (${bbox.x0},${bbox.y0}) → (${bbox.x1},${bbox.y1}), ${formatSizeHuman(art.byteLen)}`,
      methodZh: `像素按 ${meta.layoutZh} 原始字节序直嵌 ${kindInfo.labelZh}`,
      methodEn: `Raw ${meta.layoutEn} pixel bytes embed ${kindInfo.labelEn}`,
      techSpec: `${meta.layoutEn} · +${art.offset} · ${kindInfo.extension.toUpperCase()}`,
      explainZh: "将隐藏文件的原始字节直接当作 RGB/BGR 像素颜色写进图像（常见于 24 位 BMP 转 PNG），画面上呈现噪点或色块，按对应像素顺序还原即可直接提取原文件。",
      explainEn: "Raw file bytes are written verbatim as RGB/BGR pixel color bytes (common in 24-bit BMP-to-PNG challenges). Re-ordering the pixel buffer recovers the embedded file cleanly.",
      previewText: art.preview,
      copyText: artFlag,
      proofSteps,
      location: null,
      target: {
        type: "pixelBufferCarved",
        layoutZh: meta.layoutZh,
        layoutEn: meta.layoutEn,
        bbox,
        previewPngBytes: art.openablePng || null,
      },
      carvedBytes: art.data,
      carvedExtension: kindInfo.extension,
      carvedArtifact: {
        kind: art.kind,
        data: art.data,
        extension: kindInfo.extension,
        byteLen: art.byteLen,
        preview: art.preview,
        openablePng: art.openablePng || null,
      },
      zipEntries,
      openablePngBytes: art.openablePng || null,
    });
  }
}

function deepFindingPriorityTier(f) {
  const hasFlag = Boolean(f.copyText && findFlagSubstring(encodeUtf8(f.copyText)) !== null);
  if (hasFlag) return 5;
  if (f.openablePngBytes || f.zipEntries.length > 0) return 4;
  if (f.category === DEEP_SEARCH_CATEGORY.apngStego) return 3;
  if (f.carvedBytes) return 2;
  return 1;
}

/**
 * Runs the unified 6-axis Deep Search steganography engine across:
 * 1. Chunk metadata side-channels (`IDAT` lengths / CRC bytes / CRC validity bits)
 * 2. Unused post-zlib `IDAT` streams & non-empty `IEND` pointers/payloads
 * 3. `IEND` trailing appended data
 * 4. APNG animation stego (`opts.analyzeApngForensics` hook or built-in header fallback)
 * 5. Deep pixel bit-plane / LSB / sparse-bitmask / palette-index scan (when `decoded` provided)
 * 6. Decoded pixel-buffer BMP/GZIP/PNG/ZIP/JPEG signature carving (when `decoded` provided)
 *
 * @param {PngDocument} doc
 * @param {object | null} [decoded] Either `decodeDocument(doc)` output or an `RgbaImageBuffer`
 * @param {{
 *   codecs?: { bzip2Decode?: Function, lzmaDecode?: Function },
 *   analyzeApngForensics?: Function,
 *   paletteIndices?: Uint8Array | null,
 *   maxProofSteps?: number,
 * }} [opts]
 */
export function runDeepSearch(doc, decoded = null, opts = {}) {
  const findings = [];
  const unusedIdatStrideNoise = [];
  const chunkOffsets = doc && typeof doc.currentChunkOffsets === "function" ? doc.currentChunkOffsets() : [];

  // Normalize decoded parameter (accepts either decodeDocument() result or raw RgbaImageBuffer)
  let img = null;
  let paletteIndices = opts && opts.paletteIndices ? opts.paletteIndices : null;
  if (decoded) {
    if (decoded.image && (decoded.image.data || decoded.image.pixels)) {
      img = decoded.image;
      if (!paletteIndices && decoded.paletteIndices) paletteIndices = decoded.paletteIndices;
    } else if (decoded.data || decoded.pixels) {
      img = decoded;
    }
  }

  // 1. Chunk side-channels
  collectChunkSideChannelFindings(doc, chunkOffsets, findings);

  // 2. Unused IDAT & non-empty IEND
  collectUnusedIdatFindings(doc, chunkOffsets, opts, findings, unusedIdatStrideNoise);

  // 3. IEND trailing data
  collectIendTrailingFindings(doc, findings);

  // 4. APNG stego (external hook or built-in lightweight fallback)
  collectApngFindings(doc, opts, findings);

  // 5 & 6. Pixel-domain bit-plane & raw pixel-buffer carving
  if (img) {
    collectPixelBitsFindings(doc, img, paletteIndices, opts, findings);
    collectPixelBufferFindings(img, opts, findings);
  }

  // Sort best-first: Flag hits highest priority, then confidence descending, then priority tier
  findings.sort((a, b) => {
    const tierA = deepFindingPriorityTier(a);
    const tierB = deepFindingPriorityTier(b);
    const flagA = tierA === 5 ? 1 : 0;
    const flagB = tierB === 5 ? 1 : 0;
    if (flagA !== flagB) return flagB - flagA;
    if (Math.abs(b.confidence - a.confidence) > 1e-4) return b.confidence - a.confidence;
    if (tierB !== tierA) return tierB - tierA;
    return a.headlineEn < b.headlineEn ? -1 : a.headlineEn > b.headlineEn ? 1 : 0;
  });

  // Assign stable 1-based IDs
  for (let i = 0; i < findings.length; i++) {
    findings[i].id = i + 1;
  }

  return {
    findings,
    scannedAxesZh: img
      ? "已扫描像素位平面、像素缓冲区、PNG 数据块侧信道、未使用 IDAT、文件尾与 APNG 帧特征"
      : "已扫描 PNG 数据块侧信道、未使用 IDAT、文件尾与 APNG 帧特征（像素解码不可用）",
    scannedAxesEn: img
      ? "Scanned pixel bit-planes, pixel buffers, PNG chunk side-channels, unused IDAT, EOF trailer & APNG headers"
      : "Scanned PNG chunk side-channels, unused IDAT, EOF trailer & APNG headers (pixel decode unavailable)",
    unusedIdatStrideNoise,
  };
}

// ---------------------------------------------------------------------------
// 12. Visual Steganography Spotlight Overlay Renderer (3 Modes)
// ---------------------------------------------------------------------------

function extractLocationOrBbox(findingOrLoc) {
  if (!findingOrLoc) return null;
  if (findingOrLoc.startPixel && findingOrLoc.bbox && findingOrLoc.channelMasks) {
    return { loc: findingOrLoc, bbox: findingOrLoc.bbox };
  }
  if (findingOrLoc.target) {
    if (findingOrLoc.target.type === "pixelRegion" && findingOrLoc.target.location) {
      return { loc: findingOrLoc.target.location, bbox: findingOrLoc.target.location.bbox };
    }
    if (findingOrLoc.target.type === "pixelBufferCarved" && findingOrLoc.target.bbox) {
      return { loc: null, bbox: findingOrLoc.target.bbox };
    }
  }
  if (findingOrLoc.location && findingOrLoc.location.bbox) {
    return { loc: findingOrLoc.location, bbox: findingOrLoc.location.bbox };
  }
  if (findingOrLoc.bbox) {
    return { loc: null, bbox: findingOrLoc.bbox };
  }
  return null;
}

function drawLineClamped(dst, w, h, x0, y0, x1, y1, rgba, protectedMask) {
  let cx = Math.round(x0);
  let cy = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  for (let steps = 0; steps <= dx + dy + 2; steps++) {
    if (cx >= 0 && cy >= 0 && cx < w && cy < h) {
      const lin = cy * w + cx;
      if (!protectedMask || protectedMask[lin] === 0) {
        const off = lin * 4;
        dst[off] = rgba[0];
        dst[off + 1] = rgba[1];
        dst[off + 2] = rgba[2];
        dst[off + 3] = rgba[3];
      }
    }
    if (cx === tx && cy === ty) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
}

function drawScanDirectionArrow(dst, w, h, loc, protectedMask) {
  const arrow = loc.directionArrow;
  if (!arrow) return;
  const { bbox } = loc;
  const bboxW = bbox.x1 - bbox.x0 + 1;
  const bboxH = bbox.y1 - bbox.y0 + 1;
  const isThinRow = bboxH <= 6 && bboxW >= 8;
  const isThinCol = bboxW <= 6 && bboxH >= 8;

  let ax0 = arrow.from.x;
  let ay0 = arrow.from.y;
  let ax1 = arrow.to.x;
  let ay1 = arrow.to.y;

  // Offset arrow cleanly outside thin 1-row/1-col strips so carrying + halo pixels stay crystal clear
  if (isThinRow) {
    const offsetY = bbox.y1 + 5 < h ? bbox.y1 + 5 : bbox.y0 >= 5 ? bbox.y0 - 5 : ay0;
    ay0 = offsetY;
    ay1 = offsetY;
    const span = Math.min(28, Math.max(8, Math.floor(bboxW * 0.45)));
    ax1 = arrow.dx >= 0 ? Math.min(w - 2, ax0 + span) : Math.max(1, ax0 - span);
  } else if (isThinCol) {
    const offsetX = bbox.x1 + 5 < w ? bbox.x1 + 5 : bbox.x0 >= 5 ? bbox.x0 - 5 : ax0;
    ax0 = offsetX;
    ax1 = offsetX;
    const span = Math.min(28, Math.max(8, Math.floor(bboxH * 0.45)));
    ay1 = arrow.dy >= 0 ? Math.min(h - 2, ay0 + span) : Math.max(1, ay0 - span);
  } else {
    const len = Math.hypot(ax1 - ax0, ay1 - ay0);
    if (len < 4) return;
    if (len > 40) {
      ax1 = Math.round(ax0 + ((ax1 - ax0) * 40) / len);
      ay1 = Math.round(ay0 + ((ay1 - ay0) * 40) / len);
    }
  }

  const arrowColor = [250, 204, 21, 255]; // vivid amber
  drawLineClamped(dst, w, h, ax0, ay0, ax1, ay1, arrowColor, protectedMask);

  // Arrowhead wings
  const vx = ax1 - ax0;
  const vy = ay1 - ay0;
  const vlen = Math.hypot(vx, vy);
  if (vlen >= 4) {
    const ux = vx / vlen;
    const uy = vy / vlen;
    const headLen = Math.min(5, Math.max(3, Math.floor(vlen * 0.25)));
    const wing1X = ax1 - ux * headLen - uy * (headLen * 0.65);
    const wing1Y = ay1 - uy * headLen + ux * (headLen * 0.65);
    const wing2X = ax1 - ux * headLen + uy * (headLen * 0.65);
    const wing2Y = ay1 - uy * headLen - ux * (headLen * 0.65);
    drawLineClamped(dst, w, h, ax1, ay1, wing1X, wing1Y, arrowColor, protectedMask);
    drawLineClamped(dst, w, h, ax1, ay1, wing2X, wing2Y, arrowColor, protectedMask);
  }
}

function renderRegionSpotlight(baseImg, loc, bbox) {
  const dims = effectiveDims(baseImg);
  if (!dims) return baseImg ? cloneRgbaBuffer(baseImg) : createRgbaBuffer(0, 0);
  const { w, h, pixels } = dims;
  const totalPixels = w * h;

  const out = createRgbaBuffer(w, h);
  const dst = out.data;

  const VEIL = [14, 22, 38];
  const HIGHLIGHT = [14, 165, 233];
  const HALO_COLOR = [56, 189, 248];

  // Bbox-only fallback (e.g. pixelBufferCarved finding)
  if (!loc) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const off = (y * w + x) * 4;
        const r = pixels[off];
        const g = pixels[off + 1];
        const b = pixels[off + 2];
        const inside = bbox && x >= bbox.x0 && x <= bbox.x1 && y >= bbox.y0 && y <= bbox.y1;
        const onBorder =
          inside && (x === bbox.x0 || x === bbox.x1 || y === bbox.y0 || y === bbox.y1);
        if (onBorder) {
          dst[off] = 56;
          dst[off + 1] = 189;
          dst[off + 2] = 248;
          dst[off + 3] = 255;
        } else if (inside) {
          dst[off] = Math.round(r * 0.72 + HIGHLIGHT[0] * 0.28);
          dst[off + 1] = Math.round(g * 0.72 + HIGHLIGHT[1] * 0.28);
          dst[off + 2] = Math.round(b * 0.72 + HIGHLIGHT[2] * 0.28);
          dst[off + 3] = 255;
        } else {
          dst[off] = Math.round(r * 0.38 + VEIL[0] * 0.62);
          dst[off + 1] = Math.round(g * 0.38 + VEIL[1] * 0.62);
          dst[off + 2] = Math.round(b * 0.38 + VEIL[2] * 0.62);
          dst[off + 3] = 255;
        }
      }
    }
    return out;
  }

  const bpp = Math.max(1, loc.bitsPerPixel || 1);
  const firstScan = Math.min(totalPixels - 1, Math.floor(loc.startBitIndex / bpp));
  const lastScan =
    loc.bitCount === 0
      ? firstScan
      : Math.min(totalPixels - 1, Math.floor((loc.startBitIndex + loc.bitCount - 1) / bpp));

  const bboxW = loc.bbox.x1 - loc.bbox.x0 + 1;
  const bboxH = loc.bbox.y1 - loc.bbox.y0 + 1;
  const needsHalo = bboxW <= 6 || bboxH <= 6;

  const haloDist = needsHalo ? new Uint8Array(totalPixels).fill(255) : null;
  const carryingMask = new Uint8Array(totalPixels);

  if (needsHalo) {
    for (let scanIdx = firstScan; scanIdx <= lastScan; scanIdx++) {
      const { x: cx, y: cy } = scanIndexToPixel(scanIdx, w, h, loc.scanOrder);
      carryingMask[cy * w + cx] = 1;
      const y0 = Math.max(0, cy - 3);
      const y1 = Math.min(h - 1, cy + 3);
      const x0 = Math.max(0, cx - 3);
      const x1 = Math.min(w - 1, cx + 3);
      for (let ny = y0; ny <= y1; ny++) {
        const dy = Math.abs(ny - cy);
        const row = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const dx = Math.abs(nx - cx);
          const d = dx > dy ? dx : dy;
          if (d < haloDist[row + nx]) haloDist[row + nx] = d;
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const lin = row + x;
      const off = lin * 4;
      const r = pixels[off];
      const g = pixels[off + 1];
      const b = pixels[off + 2];

      let isCarrying;
      if (needsHalo) {
        isCarrying = haloDist[lin] === 0;
      } else {
        const sIdx = pixelToScanIndex(x, y, w, h, loc.scanOrder);
        isCarrying = sIdx >= firstScan && sIdx <= lastScan;
        if (isCarrying) carryingMask[lin] = 1;
      }

      let or;
      let og;
      let ob;
      if (isCarrying) {
        or = r * 0.65 + HIGHLIGHT[0] * 0.35;
        og = g * 0.65 + HIGHLIGHT[1] * 0.35;
        ob = b * 0.65 + HIGHLIGHT[2] * 0.35;
      } else {
        const dr = r * 0.38 + VEIL[0] * 0.62;
        const dg = g * 0.38 + VEIL[1] * 0.62;
        const db = b * 0.38 + VEIL[2] * 0.62;
        if (needsHalo) {
          const d = haloDist[lin];
          const glow = d === 1 ? 0.6 : d === 2 ? 0.34 : d === 3 ? 0.16 : 0;
          if (glow > 0) {
            const inv = 1 - glow;
            or = dr * inv + HALO_COLOR[0] * glow;
            og = dg * inv + HALO_COLOR[1] * glow;
            ob = db * inv + HALO_COLOR[2] * glow;
          } else {
            or = dr;
            og = dg;
            ob = db;
          }
        } else {
          or = dr;
          og = dg;
          ob = db;
        }
      }

      dst[off] = Math.round(or);
      dst[off + 1] = Math.round(og);
      dst[off + 2] = Math.round(ob);
      dst[off + 3] = 255;
    }
  }

  // Draw crisp outer frame around multi-row/multi-col boxes without touching carrying pixels
  if (!needsHalo && bboxW >= 4 && bboxH >= 4) {
    const borderColor = [56, 189, 248, 255];
    const bx0 = Math.max(0, loc.bbox.x0 - 1);
    const by0 = Math.max(0, loc.bbox.y0 - 1);
    const bx1 = Math.min(w - 1, loc.bbox.x1 + 1);
    const by1 = Math.min(h - 1, loc.bbox.y1 + 1);
    drawLineClamped(dst, w, h, bx0, by0, bx1, by0, borderColor, carryingMask);
    drawLineClamped(dst, w, h, bx0, by1, bx1, by1, borderColor, carryingMask);
    drawLineClamped(dst, w, h, bx0, by0, bx0, by1, borderColor, carryingMask);
    drawLineClamped(dst, w, h, bx1, by0, bx1, by1, borderColor, carryingMask);
  }

  // Draw crisp scan-direction arrow (protectedMask prevents clobbering carrying pixels)
  drawScanDirectionArrow(dst, w, h, loc, carryingMask);

  return out;
}

function renderBitplaneMaskXray(baseImg, loc) {
  const dims = effectiveDims(baseImg);
  if (!dims) return baseImg ? cloneRgbaBuffer(baseImg) : createRgbaBuffer(0, 0);
  const { w, h, pixels } = dims;

  const activeSlots = [];
  if (loc && Array.isArray(loc.channelMasks)) {
    const count = Math.max(1, Math.min(4, loc.channelCount || 3));
    const order = Array.isArray(loc.channelOrder) ? loc.channelOrder : [0, 1, 2, 3];
    for (let i = 0; i < count; i++) {
      const ch = order[i];
      if (ch >= 0 && ch < 4 && (loc.channelMasks[ch] & 0xff) !== 0) {
        activeSlots.push([ch, bitsFromMask(loc.channelMasks[ch], true)]);
      }
    }
  }
  if (activeSlots.length === 0) {
    activeSlots.push([0, [0]], [1, [0]], [2, [0]]);
  }

  let totalBits = 0;
  for (const [, shifts] of activeSlots) totalBits += shifts.length;
  totalBits = Math.max(1, totalBits);
  const maxVal = totalBits <= 16 ? Math.max(1, (1 << totalBits) - 1) : totalBits;

  const out = createRgbaBuffer(w, h);
  const dst = out.data;

  for (let lin = 0; lin < w * h; lin++) {
    const off = lin * 4;
    let packed = 0;
    let setBits = 0;
    for (let i = 0; i < activeSlots.length; i++) {
      const ch = activeSlots[i][0];
      const shifts = activeSlots[i][1];
      const val = pixels[off + ch];
      for (let j = 0; j < shifts.length; j++) {
        const bit = (val >>> shifts[j]) & 1;
        if (totalBits <= 16) packed = (packed << 1) | bit;
        setBits += bit;
      }
    }
    const ratio = totalBits <= 16 ? packed / maxVal : setBits / totalBits;
    if (ratio <= 0) {
      dst[off] = 12;
      dst[off + 1] = 18;
      dst[off + 2] = 30;
      dst[off + 3] = 255;
    } else if (ratio >= 1) {
      dst[off] = 240;
      dst[off + 1] = 248;
      dst[off + 2] = 255;
      dst[off + 3] = 255;
    } else {
      dst[off] = Math.round(14 + ratio * 150);
      dst[off + 1] = Math.round(152 + ratio * 84);
      dst[off + 2] = Math.round(226 + ratio * 29);
      dst[off + 3] = 255;
    }
  }

  return out;
}

/**
 * Renders a visual steganography teaching spotlight overlay directly over `baseImg`:
 * - `"regionSpotlight"`: dims background, highlights carrying pixels in sky-cyan, adds 3px halo
 *   for thin strips, outer bbox border, and crisp scan-direction arrow
 * - `"bitPlaneXray"`: extracts the exact target bitmask planes into charcoal-to-cyan/white X-ray
 * - `"subtleAmplify"`: delegates to `renderSubtleDiffOverlay`
 *
 * Accepts either a `DeepSearchFinding` or a `PixelStegoLocation` as the second argument.
 */
export function renderStegoSpotlightOverlay(
  baseImg,
  findingOrLoc,
  visualMode = STEGO_OVERLAY_VISUAL_MODE.regionSpotlight
) {
  if (visualMode === STEGO_OVERLAY_VISUAL_MODE.subtleAmplify) {
    return renderSubtleDiffOverlay(baseImg);
  }
  const extracted = extractLocationOrBbox(findingOrLoc);
  const loc = extracted ? extracted.loc : null;
  const bbox = extracted ? extracted.bbox : null;

  if (visualMode === STEGO_OVERLAY_VISUAL_MODE.bitPlaneXray) {
    return renderBitplaneMaskXray(baseImg, loc);
  }
  return renderRegionSpotlight(baseImg, loc, bbox);
}
