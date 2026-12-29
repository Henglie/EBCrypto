/**
 * Pure ES Module PNG Forensic Diagnosis & 9-Engine Automated Repair Suite.
 *
 * Implements all 9 repair engines:
 * - Engine A: O(1) IEEE CRC-32 register-inversion IHDR dimension recovery
 * - Engine B: IDAT pixel-stream integer factorization, filter-byte check & spatial coherence solver
 * - Engine C: 60fps rolling-buffer live width/height alignment preview renderer
 * - Engine D: Truncated / partial IDAT scanline salvage (transparent pad / crop to recovered rows)
 * - Engine E: Raw byte-stream resync (leading junk strip, FTP CRLF<->LF reversal, tag+CRC anchor resync)
 * - Engine F: Apple iOS CgBI uncrush (strip CgBI/iDOT, raw DEFLATE, BGRA->RGBA, un-premultiply alpha)
 * - Engine G: Structure, signature, chunk-name case, ordering, IEND & CRC fix with CRC side-channel guard
 * - Engine H: Post-IEND embedded PNG extractor
 * - Engine I: Multi-IDAT (2..8 chunks) streaming-inflate backtracking permutation unscrambler
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import {
  CRC32_INIT_STATE,
  CRC32_INV_TOP,
  CRC32_TABLE,
  computeChunkCrc,
  crc32Reverse4Bytes,
  crc32ReverseState,
  crc32UpdateState,
  inflatePartial,
} from "./zlibCodec.js";
import {
  COLOR_TYPE,
  LovelyPngError,
  PNG_SIGNATURE,
  VALIDATION_SEVERITY,
  bytesToChunkType,
  chunkTypeToBytes,
  createRgbaBuffer,
  encodeIhdrBytes,
  formatChunkTypeDisplay,
  getColorTypeInfo,
  isInterlaced,
  isValidBitDepth,
  isValidChunkName,
  isValidPngSignature,
  parseIhdrBytes,
} from "./types.js";
import { PngDocument } from "./parser.js";
import { validateDocument } from "./validator.js";
import { encodeScanlinesToIdat, paethPredictor } from "./decoder.js";

// ---------------------------------------------------------------------------
// Public Constants & Enums
// ---------------------------------------------------------------------------

/** Hard memory safety cap (128 MiB) when inflating untrusted IDAT streams during repair. */
export const MAX_REPAIR_RAW_BYTES = 128 * 1024 * 1024;

const MAX_CANDIDATE_DIM = 16384;
const MAX_CANDIDATE_PIXELS = 64_000_000;
const DEFAULT_THUMB_DIM = 160;
const MAX_EMBEDDED_PNGS = 64;

const ADAM7_X_START = [0, 4, 0, 2, 0, 1, 0];
const ADAM7_X_STEP = [8, 8, 4, 4, 2, 2, 1];
const ADAM7_Y_START = [0, 0, 4, 0, 2, 0, 1];
const ADAM7_Y_STEP = [8, 8, 8, 4, 4, 2, 2];

export const KNOWN_CHUNK_TAGS = Object.freeze([
  "IHDR", "PLTE", "IDAT", "IEND", "sRGB", "gAMA", "pHYs", "tRNS", "bKGD",
  "tEXt", "iTXt", "zTXt", "eXIf", "tIME", "cHRM", "iCCP", "cICP", "mDCV",
  "cLLI", "sBIT", "hIST", "sPLT", "acTL", "fcTL", "fdAT", "CgBI", "iDOT",
  "oFFs", "pCAL", "sCAL", "vpAg", "prVW", "dSIG",
]);

const KNOWN_CHUNK_TAG_BYTES = KNOWN_CHUNK_TAGS.map((tag) => chunkTypeToBytes(tag));
const KNOWN_CHUNK_TAG_SET = new Set(KNOWN_CHUNK_TAGS);
const KNOWN_CHUNK_TAG_LOWER_MAP = new Map(
  KNOWN_CHUNK_TAGS.map((tag, i) => [tag.toLowerCase(), { name: tag, bytes: KNOWN_CHUNK_TAG_BYTES[i] }])
);

const IHDR_BYTES = chunkTypeToBytes("IHDR");
const IDAT_BYTES = chunkTypeToBytes("IDAT");
const IEND_BYTES = chunkTypeToBytes("IEND");
const CGBI_BYTES = chunkTypeToBytes("CgBI");
const IDOT_BYTES = chunkTypeToBytes("iDOT");

export const REPAIR_ISSUE_KIND = Object.freeze({
  BrokenSignature: "BrokenSignature",
  LineEndingCorruption: "LineEndingCorruption",
  AppleCgbi: "AppleCgbi",
  TamperedDimensions: "TamperedDimensions",
  ZeroedIhdrCrc: "ZeroedIhdrCrc",
  BadChunkCrcs: "BadChunkCrcs",
  CorruptedChunkNames: "CorruptedChunkNames",
  InvalidChunkOrder: "InvalidChunkOrder",
  MissingIend: "MissingIend",
  CorruptedChunkLength: "CorruptedChunkLength",
  TruncatedIdatStream: "TruncatedIdatStream",
  ScrambledIdatOrder: "ScrambledIdatOrder",
  EmbeddedTrailingPng: "EmbeddedTrailingPng",
  ChunkSideChannelStego: "ChunkSideChannelStego",
  DecodeFailed: "DecodeFailed",
});

export const CANDIDATE_SOURCE = Object.freeze({
  CrcBruteForce: "CrcBruteForce",
  IdatExactFactor: "IdatExactFactor",
  IdatCrossColorType: "IdatCrossColorType",
  ManualOverride: "ManualOverride",
});

export const CANDIDATE_SOURCE_INFO = Object.freeze({
  CrcBruteForce: Object.freeze({
    id: "CrcBruteForce",
    labelZh: "IHDR CRC-32 反推",
    labelEn: "IHDR CRC-32 Recovery",
  }),
  IdatExactFactor: Object.freeze({
    id: "IdatExactFactor",
    labelZh: "IDAT 像素流精确分解",
    labelEn: "IDAT Stream Factor Solver",
  }),
  IdatCrossColorType: Object.freeze({
    id: "IdatCrossColorType",
    labelZh: "跨色彩模式 IDAT 分解",
    labelEn: "Cross-ColorType IDAT Solver",
  }),
  ManualOverride: Object.freeze({
    id: "ManualOverride",
    labelZh: "手动对齐覆盖",
    labelEn: "Manual Override",
  }),
});

export function getCandidateSourceInfo(source) {
  return CANDIDATE_SOURCE_INFO[source] || CANDIDATE_SOURCE_INFO.ManualOverride;
}

export const SALVAGE_MODE = Object.freeze({
  padTransparent: "padTransparent",
  cropToRecoveredRows: "cropToRecoveredRows",
});

const PRE_PLTE_CHUNKS = new Set([
  "cHRM", "gAMA", "iCCP", "sBIT", "sRGB", "cICP", "mDCV", "cLLI",
]);

const POST_PLTE_PRE_IDAT_CHUNKS = new Set([
  "tRNS", "bKGD", "hIST", "pHYs", "sPLT", "acTL",
]);

const ORDER_VIOLATION_CODES = new Set([
  "IHDR_NOT_FIRST",
  "IEND_NOT_LAST",
  "PLTE_AFTER_IDAT",
  "NON_CONTIGUOUS_IDAT",
  "CHUNK_MUST_PRECEDE_PLTE",
  "CHUNK_MUST_PRECEDE_IDAT",
  "CHUNK_MUST_FOLLOW_PLTE",
  "FDAT_BEFORE_IDAT",
]);

// ---------------------------------------------------------------------------
// Low-Level Byte, String & Chunk Helpers
// ---------------------------------------------------------------------------

function toUint8View(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (Array.isArray(input)) return Uint8Array.from(input);
  return null;
}

function readU16Be(buf, off) {
  return ((buf[off] << 8) | buf[off + 1]) & 0xffff;
}

function readU32Be(buf, off) {
  return (
    ((buf[off] << 24) |
      (buf[off + 1] << 16) |
      (buf[off + 2] << 8) |
      buf[off + 3]) >>>
    0
  );
}

function writeU32Be(buf, off, val) {
  const v = val >>> 0;
  buf[off] = (v >>> 24) & 0xff;
  buf[off + 1] = (v >>> 16) & 0xff;
  buf[off + 2] = (v >>> 8) & 0xff;
  buf[off + 3] = v & 0xff;
}

function u32ToBeBytes(val) {
  const v = val >>> 0;
  return new Uint8Array([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
}

function divCeil(a, b) {
  return Math.floor((a + b - 1) / b);
}

function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

function eqAsciiCi4(bytes, off, expected) {
  for (let i = 0; i < 4; i++) {
    let a = bytes[off + i];
    let b = expected[i];
    if (a >= 0x41 && a <= 0x5a) a |= 0x20;
    if (b >= 0x41 && b <= 0x5a) b |= 0x20;
    if (a !== b) return false;
  }
  return true;
}

function eqChunkAsciiCi(chunk, expectedBytes4) {
  return eqAsciiCi4(chunk.typeBytes, 0, expectedBytes4);
}

function bytesEqual4(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function startsWithBytes(buf, prefix) {
  if (!buf || buf.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (buf[i] !== prefix[i]) return false;
  }
  return true;
}

function indexOfSubarray(buf, needle, fromIndex = 0) {
  const nLen = needle.length;
  if (nLen === 0) return fromIndex;
  const limit = buf.length - nLen;
  const first = needle[0];
  for (let i = Math.max(0, fromIndex); i <= limit; i++) {
    if (buf[i] !== first) continue;
    let match = true;
    for (let j = 1; j < nLen; j++) {
      if (buf[i + j] !== needle[j]) {
        match = false;
        break;
      }
    }
    if (match) return i;
  }
  return -1;
}

function concatBuffers(parts) {
  let total = 0;
  for (let i = 0; i < parts.length; i++) total += parts[i].length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    out.set(parts[i], pos);
    pos += parts[i].length;
  }
  return out;
}

function canonicalChunkMeta(typeBytes4, off = 0) {
  const b0 = typeBytes4[off];
  const b1 = typeBytes4[off + 1];
  const b2 = typeBytes4[off + 2];
  const b3 = typeBytes4[off + 3];
  const isLetter = (b) => (b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a);
  if (!isLetter(b0) || !isLetter(b1) || !isLetter(b2) || !isLetter(b3)) return null;
  const lower = String.fromCharCode(b0 | 0x20, b1 | 0x20, b2 | 0x20, b3 | 0x20);
  return KNOWN_CHUNK_TAG_LOWER_MAP.get(lower) || null;
}

function isKnownChunkTagExactAt(buf, off) {
  if (off < 0 || off + 4 > buf.length) return false;
  const s = String.fromCharCode(buf[off], buf[off + 1], buf[off + 2], buf[off + 3]);
  return KNOWN_CHUNK_TAG_SET.has(s);
}

function isKnownChunkTagCiAt(buf, off) {
  if (off < 0 || off + 4 > buf.length) return false;
  return canonicalChunkMeta(buf, off) !== null;
}

function containsKnownChunkTag(buf) {
  if (!buf || buf.length < 4) return false;
  for (let i = 0; i <= buf.length - 4; i++) {
    if (isKnownChunkTagExactAt(buf, i)) return true;
  }
  return false;
}

function findIhdrCi(doc) {
  for (let i = 0; i < doc.chunks.length; i++) {
    if (bytesEqual4(doc.chunks[i].typeBytes, IHDR_BYTES)) {
      return { index: i, chunk: doc.chunks[i] };
    }
  }
  for (let i = 0; i < doc.chunks.length; i++) {
    if (eqChunkAsciiCi(doc.chunks[i], IHDR_BYTES)) {
      return { index: i, chunk: doc.chunks[i] };
    }
  }
  return null;
}

function parseIhdrSafe(chunk) {
  if (!chunk || !chunk.data || chunk.data.length !== 13) return null;
  try {
    return parseIhdrBytes(chunk.data);
  } catch {
    return null;
  }
}

function findPlteCi(doc) {
  let chunk = doc.firstChunk("PLTE");
  if (!chunk) {
    const plteTag = chunkTypeToBytes("PLTE");
    chunk = doc.chunks.find((c) => eqChunkAsciiCi(c, plteTag)) || null;
  }
  if (!chunk) return null;
  const count = Math.floor(chunk.data.length / 3);
  const pal = new Array(count);
  for (let i = 0; i < count; i++) {
    const off = i * 3;
    pal[i] = [chunk.data[off], chunk.data[off + 1], chunk.data[off + 2]];
  }
  return pal;
}

function findTrnsCi(doc) {
  let chunk = doc.firstChunk("tRNS");
  if (!chunk) {
    const trnsTag = chunkTypeToBytes("tRNS");
    chunk = doc.chunks.find((c) => eqChunkAsciiCi(c, trnsTag)) || null;
  }
  return chunk ? chunk.data : null;
}

function makeAction(titleZh, titleEn, detailZh, detailEn) {
  return { titleZh, titleEn, detailZh, detailEn };
}

function makeIssue(kind, severity, titleZh, titleEn, detailZh, detailEn, autoFixable) {
  return { kind, severity, titleZh, titleEn, detailZh, detailEn, autoFixable };
}

function makeCandidate({
  width,
  height,
  colorType,
  bitDepth,
  confidence,
  source,
  validFilterRows,
  totalRows,
  coherenceScore,
  previewThumb = null,
}) {
  const info = getCandidateSourceInfo(source);
  return {
    width,
    height,
    colorType,
    bitDepth,
    confidence: clamp(confidence, 0, 100),
    source,
    sourceLabelZh: info.labelZh,
    sourceLabelEn: info.labelEn,
    validFilterRows,
    totalRows,
    coherenceScore: clamp(coherenceScore, 0, 100),
    previewThumb,
  };
}

// ---------------------------------------------------------------------------
// Scanline Stride, Unfiltering & Pixel Sampling Helpers
// ---------------------------------------------------------------------------

function scanlineBytesFor(colorType, bitDepth, width) {
  const info = getColorTypeInfo(colorType);
  if (!info || !width || !bitDepth) return 0;
  const bppBits = info.channels * bitDepth;
  return divCeil(width * bppBits, 8);
}

/**
 * Returns the total byte stride of one PNG scanline (`1` filter byte + raw pixel payload bytes)
 * for the given `colorType`, `bitDepth`, and `width`.
 */
export function scanlineStrideBytes(colorType, bitDepth, width) {
  return scanlineBytesFor(colorType, bitDepth, width) + 1;
}

function filterBppFor(colorType, bitDepth) {
  const info = getColorTypeInfo(colorType);
  if (!info || !bitDepth) return 1;
  return Math.max(1, divCeil(info.channels * bitDepth, 8));
}

function expectedDecompressedSizeFor(ihdr) {
  if (!ihdr || ihdr.width === 0 || ihdr.height === 0 || !isValidBitDepth(ihdr.colorType, ihdr.bitDepth)) {
    return null;
  }
  if (!isInterlaced(ihdr)) {
    const stride = scanlineStrideBytes(ihdr.colorType, ihdr.bitDepth, ihdr.width);
    const total = ihdr.height * stride;
    return Number.isSafeInteger(total) ? total : null;
  }
  let sum = 0;
  for (let pass = 0; pass < 7; pass++) {
    if (ihdr.width <= ADAM7_X_START[pass] || ihdr.height <= ADAM7_Y_START[pass]) continue;
    const passW = divCeil(ihdr.width - ADAM7_X_START[pass], ADAM7_X_STEP[pass]);
    const passH = divCeil(ihdr.height - ADAM7_Y_START[pass], ADAM7_Y_STEP[pass]);
    const stride = scanlineStrideBytes(ihdr.colorType, ihdr.bitDepth, passW);
    sum += passH * stride;
    if (!Number.isSafeInteger(sum)) return null;
  }
  return sum;
}

/**
 * Unfilters one scanline into `dst`, clamping any invalid filter type (`> 4`) to `0` (None).
 */
function unfilterScanlineClamped(filter, src, srcOff, len, prev, dst, bpp) {
  if (len === 0) return;
  const lead = bpp < len ? bpp : len;

  if (filter === 0 || filter > 4) {
    for (let i = 0; i < len; i++) dst[i] = src[srcOff + i];
    return;
  }

  if (filter === 1) {
    for (let i = 0; i < lead; i++) dst[i] = src[srcOff + i];
    if (bpp === 4 && len >= 4) {
      let a0 = dst[0];
      let a1 = dst[1];
      let a2 = dst[2];
      let a3 = dst[3];
      let i = 4;
      const limit = len - 3;
      for (; i < limit; i += 4) {
        const s = srcOff + i;
        a0 = (src[s] + a0) & 0xff;
        a1 = (src[s + 1] + a1) & 0xff;
        a2 = (src[s + 2] + a2) & 0xff;
        a3 = (src[s + 3] + a3) & 0xff;
        dst[i] = a0;
        dst[i + 1] = a1;
        dst[i + 2] = a2;
        dst[i + 3] = a3;
      }
      for (; i < len; i++) dst[i] = (src[srcOff + i] + dst[i - 4]) & 0xff;
    } else if (bpp === 3 && len >= 3) {
      let a0 = dst[0];
      let a1 = dst[1];
      let a2 = dst[2];
      let i = 3;
      const limit = len - 2;
      for (; i < limit; i += 3) {
        const s = srcOff + i;
        a0 = (src[s] + a0) & 0xff;
        a1 = (src[s + 1] + a1) & 0xff;
        a2 = (src[s + 2] + a2) & 0xff;
        dst[i] = a0;
        dst[i + 1] = a1;
        dst[i + 2] = a2;
      }
      for (; i < len; i++) dst[i] = (src[srcOff + i] + dst[i - 3]) & 0xff;
    } else {
      for (let i = lead; i < len; i++) {
        dst[i] = (src[srcOff + i] + dst[i - bpp]) & 0xff;
      }
    }
    return;
  }

  if (filter === 2) {
    for (let i = 0; i < len; i++) {
      dst[i] = (src[srcOff + i] + prev[i]) & 0xff;
    }
    return;
  }

  if (filter === 3) {
    for (let i = 0; i < lead; i++) {
      dst[i] = (src[srcOff + i] + (prev[i] >>> 1)) & 0xff;
    }
    if (bpp === 4 && len >= 4) {
      let a0 = dst[0];
      let a1 = dst[1];
      let a2 = dst[2];
      let a3 = dst[3];
      let i = 4;
      const limit = len - 3;
      for (; i < limit; i += 4) {
        const s = srcOff + i;
        a0 = (src[s] + ((a0 + prev[i]) >>> 1)) & 0xff;
        a1 = (src[s + 1] + ((a1 + prev[i + 1]) >>> 1)) & 0xff;
        a2 = (src[s + 2] + ((a2 + prev[i + 2]) >>> 1)) & 0xff;
        a3 = (src[s + 3] + ((a3 + prev[i + 3]) >>> 1)) & 0xff;
        dst[i] = a0;
        dst[i + 1] = a1;
        dst[i + 2] = a2;
        dst[i + 3] = a3;
      }
      for (; i < len; i++) {
        dst[i] = (src[srcOff + i] + ((dst[i - 4] + prev[i]) >>> 1)) & 0xff;
      }
    } else {
      for (let i = lead; i < len; i++) {
        dst[i] = (src[srcOff + i] + ((dst[i - bpp] + prev[i]) >>> 1)) & 0xff;
      }
    }
    return;
  }

  // filter === 4 (Paeth)
  for (let i = 0; i < lead; i++) {
    dst[i] = (src[srcOff + i] + prev[i]) & 0xff;
  }
  if (bpp === 4 && len >= 4) {
    let a0 = dst[0];
    let a1 = dst[1];
    let a2 = dst[2];
    let a3 = dst[3];
    let c0 = prev[0];
    let c1 = prev[1];
    let c2 = prev[2];
    let c3 = prev[3];
    let i = 4;
    const limit = len - 3;
    for (; i < limit; i += 4) {
      const s = srcOff + i;
      const b0 = prev[i];
      const b1 = prev[i + 1];
      const b2 = prev[i + 2];
      const b3 = prev[i + 3];
      a0 = (src[s] + paethPredictor(a0, b0, c0)) & 0xff;
      a1 = (src[s + 1] + paethPredictor(a1, b1, c1)) & 0xff;
      a2 = (src[s + 2] + paethPredictor(a2, b2, c2)) & 0xff;
      a3 = (src[s + 3] + paethPredictor(a3, b3, c3)) & 0xff;
      dst[i] = a0;
      dst[i + 1] = a1;
      dst[i + 2] = a2;
      dst[i + 3] = a3;
      c0 = b0;
      c1 = b1;
      c2 = b2;
      c3 = b3;
    }
    for (; i < len; i++) {
      dst[i] = (src[srcOff + i] + paethPredictor(dst[i - 4], prev[i], prev[i - 4])) & 0xff;
    }
  } else if (bpp === 3 && len >= 3) {
    let a0 = dst[0];
    let a1 = dst[1];
    let a2 = dst[2];
    let c0 = prev[0];
    let c1 = prev[1];
    let c2 = prev[2];
    let i = 3;
    const limit = len - 2;
    for (; i < limit; i += 3) {
      const s = srcOff + i;
      const b0 = prev[i];
      const b1 = prev[i + 1];
      const b2 = prev[i + 2];
      a0 = (src[s] + paethPredictor(a0, b0, c0)) & 0xff;
      a1 = (src[s + 1] + paethPredictor(a1, b1, c1)) & 0xff;
      a2 = (src[s + 2] + paethPredictor(a2, b2, c2)) & 0xff;
      dst[i] = a0;
      dst[i + 1] = a1;
      dst[i + 2] = a2;
      c0 = b0;
      c1 = b1;
      c2 = b2;
    }
    for (; i < len; i++) {
      dst[i] = (src[srcOff + i] + paethPredictor(dst[i - 3], prev[i], prev[i - 3])) & 0xff;
    }
  } else {
    for (let i = lead; i < len; i++) {
      dst[i] = (src[srcOff + i] + paethPredictor(dst[i - bpp], prev[i], prev[i - bpp])) & 0xff;
    }
  }
}

function sampleRgbaInto(row, x, colorType, bitDepth, palette, trns, out4) {
  if (colorType === COLOR_TYPE.RGBA) {
    if (bitDepth === 8) {
      const off = x * 4;
      if (off + 4 <= row.length) {
        out4[0] = row[off];
        out4[1] = row[off + 1];
        out4[2] = row[off + 2];
        out4[3] = row[off + 3];
        return;
      }
    } else if (bitDepth === 16) {
      const off = x * 8;
      if (off + 8 <= row.length) {
        out4[0] = row[off];
        out4[1] = row[off + 2];
        out4[2] = row[off + 4];
        out4[3] = row[off + 6];
        return;
      }
    }
  } else if (colorType === COLOR_TYPE.RGB) {
    if (bitDepth === 8) {
      const off = x * 3;
      if (off + 3 <= row.length) {
        const r = row[off];
        const g = row[off + 1];
        const b = row[off + 2];
        let a = 255;
        if (trns && trns.length >= 6) {
          const tr = readU16Be(trns, 0);
          const tg = readU16Be(trns, 2);
          const tb = readU16Be(trns, 4);
          if (tr === r && tg === g && tb === b) a = 0;
        }
        out4[0] = r;
        out4[1] = g;
        out4[2] = b;
        out4[3] = a;
        return;
      }
    } else if (bitDepth === 16) {
      const off = x * 6;
      if (off + 6 <= row.length) {
        let a = 255;
        if (trns && trns.length >= 6) {
          const r16 = readU16Be(row, off);
          const g16 = readU16Be(row, off + 2);
          const b16 = readU16Be(row, off + 4);
          if (r16 === readU16Be(trns, 0) && g16 === readU16Be(trns, 2) && b16 === readU16Be(trns, 4)) {
            a = 0;
          }
        }
        out4[0] = row[off];
        out4[1] = row[off + 2];
        out4[2] = row[off + 4];
        out4[3] = a;
        return;
      }
    }
  } else if (colorType === COLOR_TYPE.GRAYSCALE) {
    if (bitDepth === 8) {
      if (x < row.length) {
        const g = row[x];
        const a = trns && trns.length >= 2 && readU16Be(trns, 0) === g ? 0 : 255;
        out4[0] = g;
        out4[1] = g;
        out4[2] = g;
        out4[3] = a;
        return;
      }
    } else if (bitDepth === 16) {
      const off = x * 2;
      if (off + 2 <= row.length) {
        const g = row[off];
        const g16 = readU16Be(row, off);
        const a = trns && trns.length >= 2 && readU16Be(trns, 0) === g16 ? 0 : 255;
        out4[0] = g;
        out4[1] = g;
        out4[2] = g;
        out4[3] = a;
        return;
      }
    } else if (bitDepth === 1 || bitDepth === 2 || bitDepth === 4) {
      const perByte = 8 / bitDepth;
      const byteIdx = Math.floor(x / perByte);
      if (byteIdx < row.length) {
        const shift = 8 - bitDepth * (1 + (x % perByte));
        const mask = (1 << bitDepth) - 1;
        const sample = (row[byteIdx] >>> shift) & mask;
        const scale = bitDepth === 1 ? 255 : bitDepth === 2 ? 85 : 17;
        const g = sample * scale;
        const a = trns && trns.length >= 2 && readU16Be(trns, 0) === sample ? 0 : 255;
        out4[0] = g;
        out4[1] = g;
        out4[2] = g;
        out4[3] = a;
        return;
      }
    }
  } else if (colorType === COLOR_TYPE.GRAYSCALE_ALPHA) {
    if (bitDepth === 8) {
      const off = x * 2;
      if (off + 2 <= row.length) {
        const g = row[off];
        out4[0] = g;
        out4[1] = g;
        out4[2] = g;
        out4[3] = row[off + 1];
        return;
      }
    } else if (bitDepth === 16) {
      const off = x * 4;
      if (off + 4 <= row.length) {
        const g = row[off];
        out4[0] = g;
        out4[1] = g;
        out4[2] = g;
        out4[3] = row[off + 2];
        return;
      }
    }
  } else if (colorType === COLOR_TYPE.INDEXED) {
    let idx = 0;
    if (bitDepth === 8) {
      idx = x < row.length ? row[x] : 0;
    } else if (bitDepth === 1 || bitDepth === 2 || bitDepth === 4) {
      const perByte = 8 / bitDepth;
      const byteIdx = Math.floor(x / perByte);
      const byte = byteIdx < row.length ? row[byteIdx] : 0;
      const shift = 8 - bitDepth * (1 + (x % perByte));
      const mask = (1 << bitDepth) - 1;
      idx = (byte >>> shift) & mask;
    }
    const rgb = palette && idx < palette.length ? palette[idx] : [idx, idx, idx];
    const a = trns && idx < trns.length ? trns[idx] : 255;
    out4[0] = rgb[0];
    out4[1] = rgb[1];
    out4[2] = rgb[2];
    out4[3] = a;
    return;
  }

  out4[0] = 0;
  out4[1] = 0;
  out4[2] = 0;
  out4[3] = 0;
}

function fitWithinMaxDim(width, height, maxDim) {
  const cap = Math.max(1, Math.floor(maxDim || 1));
  if (width <= cap && height <= cap) {
    return { outW: Math.max(1, width), outH: Math.max(1, height) };
  }
  if (width >= height) {
    const outW = cap;
    const w = Math.max(1, width);
    const outH = clamp(Math.floor((height * cap + Math.floor(w / 2)) / w), 1, Math.min(height, cap));
    return { outW, outH };
  }
  const outH = cap;
  const h = Math.max(1, height);
  const outW = clamp(Math.floor((width * cap + Math.floor(h / 2)) / h), 1, Math.min(width, cap));
  return { outW, outH };
}

// ---------------------------------------------------------------------------
// Truncated Trailing IDAT Detection & Safe Full-Stream Decompressor
// ---------------------------------------------------------------------------

/**
 * Detects a genuine raw-EOF truncated IDAT chunk sitting verbatim in `trailing`:
 * `[declared_len: 4B][IDAT/idat: 4B][partial_payload...]` where declared length exceeds
 * remaining bytes and no valid subsequent PNG chunk anchor follows.
 */
function extractTruncatedTrailingIdat(trailing) {
  if (!trailing || trailing.length < 8) return null;
  if (!eqAsciiCi4(trailing, 4, IDAT_BYTES)) return null;
  const declaredLen = readU32Be(trailing, 0);
  const available = trailing.length - 8;
  if (available === 0 || declaredLen === 0) return null;
  // Must actually be truncated (payload or 4-byte CRC cut off before EOF).
  if (available >= declaredLen + 4) return null;

  // If a valid subsequent PNG chunk anchor exists after offset 12, this is a corrupted
  // chunk-length field (Engine E), not a raw-EOF truncated IDAT.
  const anchors = findStrongAnchors(trailing);
  for (let i = 0; i < anchors.length; i++) {
    if (anchors[i].headerStart >= 12) return null;
  }
  const payloadLen = Math.min(available, declaredLen);
  return trailing.subarray(8, 8 + payloadLen);
}

function truncatedTrailingIdatTagAndPayload(doc) {
  const hasIend = doc.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES));
  if (hasIend) return null;
  const payload = extractTruncatedTrailingIdat(doc.trailingData);
  if (!payload) return null;
  const tagBytes = new Uint8Array(doc.trailingData.subarray(4, 8));
  return { tagBytes, payload };
}

function truncatedTrailingIdatSlice(doc) {
  const res = truncatedTrailingIdatTagAndPayload(doc);
  return res ? res.payload : null;
}

function collectIdatBytesCi(doc) {
  const parts = [];
  let count = 0;
  for (let i = 0; i < doc.chunks.length; i++) {
    const c = doc.chunks[i];
    if (eqChunkAsciiCi(c, IDAT_BYTES)) {
      count++;
      parts.push(c.data);
    }
  }
  let hadTruncatedTrailing = false;
  const partial = truncatedTrailingIdatSlice(doc);
  if (partial) {
    count++;
    parts.push(partial);
    hadTruncatedTrailing = true;
  }
  return {
    idatBytes: concatBuffers(parts),
    idatCount: count,
    hadTruncatedTrailing,
  };
}

/**
 * Safely decompresses all IDAT chunks (matched case-insensitively) up to `MAX_REPAIR_RAW_BYTES`.
 * Retains every byte successfully inflated prior to hitting premature EOF or corruption on
 * truncated PNGs (`truncated: true`) and transparently handles Apple `CgBI` raw deflate streams.
 */
export function decompressIdatForRepair(doc) {
  const { idatBytes, idatCount, hadTruncatedTrailing } = collectIdatBytesCi(doc);
  if (idatCount === 0 || idatBytes.length === 0) {
    throw new LovelyPngError("MISSING_IDAT", "PNG document does not contain any IDAT pixel data");
  }

  let colorType = COLOR_TYPE.RGBA;
  let bitDepth = 8;
  const ihdrEntry = findIhdrCi(doc);
  const parsed = ihdrEntry ? parseIhdrSafe(ihdrEntry.chunk) : null;
  if (parsed) {
    colorType = parsed.colorType;
    bitDepth = isValidBitDepth(parsed.colorType, parsed.bitDepth) ? parsed.bitDepth : 8;
  }

  const hasCgbi = doc.firstChunk("CgBI") !== null;
  let res;
  if (hasCgbi) {
    const rawRes = inflatePartial(idatBytes, { format: "raw", maxBytes: MAX_REPAIR_RAW_BYTES });
    if (rawRes.data.length > 0) {
      res = rawRes;
    } else {
      res = inflatePartial(idatBytes, { format: "zlib", maxBytes: MAX_REPAIR_RAW_BYTES });
    }
  } else {
    res = inflatePartial(idatBytes, { format: "zlib", maxBytes: MAX_REPAIR_RAW_BYTES });
  }

  if (res.data.length === 0 && (res.error || res.truncated || res.adlerOk === false)) {
    throw new LovelyPngError(
      "DECOMPRESSION_FAILED",
      res.error || "Unable to inflate IDAT pixel stream"
    );
  }

  const truncated = Boolean(
    res.truncated ||
      res.limitExceeded ||
      hadTruncatedTrailing ||
      (res.format === "zlib" && res.adlerOk === false)
  );

  return {
    rawBytes: res.data,
    truncated,
    colorType,
    bitDepth,
    bytesConsumed: res.bytesConsumed,
    adlerOk: res.adlerOk,
  };
}

// ---------------------------------------------------------------------------
// Engine A — IHDR CRC-32 Dimension Recovery (O(1) Invertible CRC Solver)
// ---------------------------------------------------------------------------

/**
 * Recovers original `(width, height)` when `IHDR` has a **non-zero** invalid CRC-32.
 *
 * Uses exact IEEE CRC-32 register inversion to search:
 * 1. Fixed `W`, solving unique `H` in `1..=16384`.
 * 2. Fixed `H`, solving unique `W` in `1..=16384`.
 * 3. Full 2D sweep `W in 1..=16384`, solving unique `H in 1..=16384` in O(1) per `W`.
 */
export function recoverDimensionsByCrc(doc, opts = {}) {
  const withThumbnail = opts.withThumbnail !== false;
  const ihdrEntry = findIhdrCi(doc);
  if (!ihdrEntry) return null;
  const ihdrChunk = ihdrEntry.chunk;
  if (ihdrChunk.data.length !== 13) return null;
  const ihdr = parseIhdrSafe(ihdrChunk);
  if (!ihdr) return null;

  const targetCrc = ihdrChunk.crc >>> 0;
  // Strictly skip zeroed CRC (0x00000000) or already-valid CRC.
  if (targetCrc === 0) return null;
  const currentCrc = computeChunkCrc(IHDR_BYTES, ihdrChunk.data);
  if (targetCrc === currentCrc) return null;

  const tail = ihdrChunk.data.subarray(8, 13);
  const stateAfterType = crc32UpdateState(CRC32_INIT_STATE, IHDR_BYTES);
  const requiredAfterH = crc32ReverseState((targetCrc ^ 0xffffffff) >>> 0, tail);

  const verifyBuf = new Uint8Array(13);
  verifyBuf.set(tail, 8);
  function verifyPair(w, h) {
    if (
      w === 0 ||
      h === 0 ||
      w > MAX_CANDIDATE_DIM ||
      h > MAX_CANDIDATE_DIM ||
      w * h > MAX_CANDIDATE_PIXELS
    ) {
      return false;
    }
    writeU32Be(verifyBuf, 0, w);
    writeU32Be(verifyBuf, 4, h);
    return computeChunkCrc(IHDR_BYTES, verifyBuf) === targetCrc;
  }

  const matches = [];

  // 1. Keep declared W, directly solve unique H in O(1).
  if (ihdr.width >= 1 && ihdr.width <= MAX_CANDIDATE_DIM) {
    const prefixW = new Uint8Array(8);
    prefixW.set(IHDR_BYTES, 0);
    writeU32Be(prefixW, 4, ihdr.width);
    const hBytes = crc32Reverse4Bytes(prefixW, tail, targetCrc);
    const h = readU32Be(hBytes, 0);
    if (verifyPair(ihdr.width, h)) {
      matches.push({ w: ihdr.width, h, singleAxis: true });
    }
  }

  // 2. Keep declared H, reverse H + tail and directly solve unique W in O(1).
  if (ihdr.height >= 1 && ihdr.height <= MAX_CANDIDATE_DIM) {
    const suffixHTail = new Uint8Array(9);
    writeU32Be(suffixHTail, 0, ihdr.height);
    suffixHTail.set(tail, 4);
    const wBytes = crc32Reverse4Bytes(IHDR_BYTES, suffixHTail, targetCrc);
    const w = readU32Be(wBytes, 0);
    if (
      verifyPair(w, ihdr.height) &&
      !matches.some((m) => m.w === w && m.h === ihdr.height)
    ) {
      matches.push({ w, h: ihdr.height, singleAxis: true });
    }
  }

  // 3. Full 2D sweep: W in 1..=16384, directly solve unique H in O(1) per W (< 1ms in JS).
  if (matches.length === 0) {
    const tbl = CRC32_TABLE;
    const inv = CRC32_INV_TOP;

    // Precompute the 4 inverse table indices from constant `requiredAfterH`.
    const i3 = inv[(requiredAfterH >>> 24) & 0xff];
    const s3Hi = ((requiredAfterH ^ tbl[i3]) << 8) >>> 0;
    const i2 = inv[(s3Hi >>> 24) & 0xff];
    const s2Hi = ((s3Hi ^ tbl[i2]) << 8) >>> 0;
    const i1 = inv[(s2Hi >>> 24) & 0xff];
    const s1Hi = ((s2Hi ^ tbl[i1]) << 8) >>> 0;
    const i0 = inv[(s1Hi >>> 24) & 0xff];
    const t0 = tbl[i0];
    const t1 = tbl[i1];
    const t2 = tbl[i2];

    // Since w in 1..=16384 has top two bytes 0x00, 0x00, advance stateAfterType by [0, 0] once.
    let sAfterW01 = ((stateAfterType >>> 8) ^ tbl[stateAfterType & 0xff]) >>> 0;
    sAfterW01 = ((sAfterW01 >>> 8) ^ tbl[sAfterW01 & 0xff]) >>> 0;

    for (let w = 1; w <= MAX_CANDIDATE_DIM; w++) {
      let s = ((sAfterW01 >>> 8) ^ tbl[(sAfterW01 ^ (w >>> 8)) & 0xff]) >>> 0;
      s = ((s >>> 8) ^ tbl[(s ^ w) & 0xff]) >>> 0;

      // For h <= 16384 (0x00004000), the top two bytes of h MUST be 0x00, 0x00.
      if (((s & 0xff) ^ i0) !== 0) continue;
      s = ((s >>> 8) ^ t0) >>> 0;
      if (((s & 0xff) ^ i1) !== 0) continue;
      s = ((s >>> 8) ^ t1) >>> 0;
      const b2 = ((s & 0xff) ^ i2) & 0xff;
      if (b2 > 0x40) continue;
      s = ((s >>> 8) ^ t2) >>> 0;
      const b3 = ((s & 0xff) ^ i3) & 0xff;
      const h = (b2 << 8) | b3;
      if (h >= 1 && h <= MAX_CANDIDATE_DIM && verifyPair(w, h)) {
        matches.push({ w, h, singleAxis: w === ihdr.width || h === ihdr.height });
      }
    }
  }

  if (matches.length === 0) return null;

  let stream = null;
  try {
    stream = decompressIdatForRepair(doc);
  } catch {
    stream = null;
  }
  const palette = findPlteCi(doc);
  const trns = findTrnsCi(doc);

  let best = null;
  for (let i = 0; i < matches.length; i++) {
    const { w, h, singleAxis } = matches[i];
    const testIhdr = { ...ihdr, width: w, height: h };
    const expectedLen = expectedDecompressedSizeFor(testIhdr);

    let validRows = 0;
    const totalRows = h;
    let coherence = 85.0;
    let idatExact = false;

    if (stream) {
      idatExact = expectedLen === stream.rawBytes.length;
      if (!isInterlaced(testIhdr)) {
        const stride = scanlineStrideBytes(ihdr.colorType, ihdr.bitDepth, w);
        const maxRows = Math.min(Math.floor(stream.rawBytes.length / stride), h);
        validRows = countValidFilterRows(stream.rawBytes, stride, maxRows);
        coherence =
          maxRows >= 2
            ? computeCoherenceScore(
                stream.rawBytes,
                w,
                maxRows,
                ihdr.colorType,
                ihdr.bitDepth,
                palette,
                trns
              )
            : 80.0;
      } else {
        validRows = h;
        coherence = 85.0;
      }
    }

    let confidence = idatExact ? 100.0 : singleAxis ? 98.5 : 94.0;
    if (!idatExact && stream && !stream.truncated && validRows < totalRows) {
      confidence -= 20.0;
    }
    const aspect = Math.max(w, h) / Math.max(1, Math.min(w, h));
    if (aspect > 20.0) confidence -= 10.0;

    const cand = makeCandidate({
      width: w,
      height: h,
      colorType: ihdr.colorType,
      bitDepth: ihdr.bitDepth,
      confidence,
      source: CANDIDATE_SOURCE.CrcBruteForce,
      validFilterRows: validRows,
      totalRows,
      coherenceScore: coherence,
      previewThumb: null,
    });

    if (!best || cand.confidence > best.confidence) {
      best = cand;
    }
  }

  if (best && withThumbnail && stream) {
    try {
      best.previewThumb = renderDimensionAlignmentPreview(
        stream,
        doc,
        best.width,
        best.height,
        DEFAULT_THUMB_DIM
      );
    } catch {
      best.previewThumb = null;
    }
  }

  return best;
}

// ---------------------------------------------------------------------------
// Engine B — IDAT Factor Solver + Filter Check + Spatial Coherence
// ---------------------------------------------------------------------------

function countValidFilterRows(raw, stride, rows) {
  let valid = 0;
  for (let y = 0; y < rows; y++) {
    const off = y * stride;
    if (off < raw.length && raw[off] <= 4) valid++;
  }
  return valid;
}

function allValidFilterRows(raw, stride, rows) {
  for (let y = 0; y < rows; y++) {
    const off = y * stride;
    if (off >= raw.length || raw[off] > 4) return false;
  }
  return true;
}

/**
 * Computes visual spatial coherence (`0..100`, higher = smoother natural image continuity).
 */
function computeCoherenceScore(raw, width, height, colorType, bitDepth, palette, trns) {
  if (width === 0 || height === 0) return 0;
  const rowLen = scanlineBytesFor(colorType, bitDepth, width);
  const stride = rowLen + 1;
  const bpp = filterBppFor(colorType, bitDepth);
  const h = Math.min(height, Math.floor(raw.length / stride));
  if (h === 0) return 0;

  const hasAlpha =
    colorType === COLOR_TYPE.RGBA || colorType === COLOR_TYPE.GRAYSCALE_ALPHA;

  const maxCols = 256;
  const sampleXs =
    width <= maxCols
      ? Int32Array.from({ length: width }, (_, i) => i)
      : Int32Array.from({ length: maxCols }, (_, i) => Math.floor((i * (width - 1)) / (maxCols - 1)));
  const sampleCount = sampleXs.length;

  let vDiffSum = 0;
  let vDiffCount = 0;
  let hDiffSum = 0;
  let hDiffCount = 0;
  let hAlphaDiffSum = 0;
  let hAlphaDiffCount = 0;
  let alphaSamples = 0;
  let midAlphaSamples = 0;

  const p0 = new Uint8Array(4);
  const p1 = new Uint8Array(4);
  const leftPx = new Uint8Array(4);

  function measureRowPair(prevU, currU) {
    let hasLeft = false;
    for (let i = 0; i < sampleCount; i++) {
      const x = sampleXs[i];
      sampleRgbaInto(prevU, x, colorType, bitDepth, palette, trns, p0);
      sampleRgbaInto(currU, x, colorType, bitDepth, palette, trns, p1);
      if (hasAlpha) {
        vDiffSum +=
          Math.abs(p0[0] - p1[0]) +
          Math.abs(p0[1] - p1[1]) +
          Math.abs(p0[2] - p1[2]) +
          Math.abs(p0[3] - p1[3]);
        vDiffCount += 4;
        alphaSamples++;
        if (p1[3] > 0 && p1[3] < 255) midAlphaSamples++;
        if (hasLeft) {
          hDiffSum +=
            Math.abs(leftPx[0] - p1[0]) +
            Math.abs(leftPx[1] - p1[1]) +
            Math.abs(leftPx[2] - p1[2]) +
            Math.abs(leftPx[3] - p1[3]);
          hDiffCount += 4;
          hAlphaDiffSum += Math.abs(leftPx[3] - p1[3]);
          hAlphaDiffCount++;
        }
      } else {
        vDiffSum +=
          Math.abs(p0[0] - p1[0]) +
          Math.abs(p0[1] - p1[1]) +
          Math.abs(p0[2] - p1[2]);
        vDiffCount += 3;
        if (hasLeft) {
          hDiffSum +=
            Math.abs(leftPx[0] - p1[0]) +
            Math.abs(leftPx[1] - p1[1]) +
            Math.abs(leftPx[2] - p1[2]);
          hDiffCount += 3;
        }
      }
      leftPx[0] = p1[0];
      leftPx[1] = p1[1];
      leftPx[2] = p1[2];
      leftPx[3] = p1[3];
      hasLeft = true;
    }
  }

  const totalPayload = h * rowLen;
  let prevRow = new Uint8Array(rowLen);
  let currRow = new Uint8Array(rowLen);

  if (totalPayload <= 4 * 1024 * 1024) {
    const step = Math.max(1, Math.floor(h / 96));
    for (let y = 0; y < h; y++) {
      const off = y * stride;
      unfilterScanlineClamped(raw[off], raw, off + 1, rowLen, prevRow, currRow, bpp);
      if (y > 0 && y % step === 0) {
        measureRowPair(prevRow, currRow);
      } else if (h === 1) {
        measureRowPair(currRow, currRow);
      }
      const tmp = prevRow;
      prevRow = currRow;
      currRow = tmp;
    }
  } else {
    const numStrips = 12;
    const stripLen = 8;
    for (let s = 0; s < numStrips; s++) {
      const baseY =
        numStrips === 1 || h <= stripLen
          ? 0
          : Math.floor((s * (h - stripLen)) / (numStrips - 1));
      let startY = baseY;
      if (baseY > 0) {
        const searchEnd = Math.min(baseY + 16, Math.max(0, h - stripLen));
        for (let candY = baseY; candY <= searchEnd; candY++) {
          if (raw[candY * stride] <= 1) {
            startY = candY;
            break;
          }
        }
      }
      prevRow.fill(0);
      const endY = Math.min(startY + stripLen, h);
      for (let y = startY; y < endY; y++) {
        const off = y * stride;
        unfilterScanlineClamped(raw[off], raw, off + 1, rowLen, prevRow, currRow, bpp);
        if (y > startY) measureRowPair(prevRow, currRow);
        const tmp = prevRow;
        prevRow = currRow;
        currRow = tmp;
      }
    }
  }

  const meanV = vDiffCount > 0 ? vDiffSum / vDiffCount : 128.0;
  const meanH = hDiffCount > 0 ? hDiffSum / hDiffCount : meanV;
  const combinedDiff = h === 1 ? meanH : 0.5 * meanV + 0.5 * meanH;

  let alphaChaosPenalty = 0.0;
  if (hasAlpha && hAlphaDiffCount > 0 && alphaSamples > 0) {
    const meanHAlpha = hAlphaDiffSum / hAlphaDiffCount;
    const midAlphaRatio = midAlphaSamples / alphaSamples;
    if (meanHAlpha > 6.0 && midAlphaRatio > 0.2) {
      alphaChaosPenalty = Math.min(22.0, (meanHAlpha - 6.0) * 0.5 * midAlphaRatio);
    }
  }

  const continuity = clamp(100.0 * clamp(1.0 - combinedDiff / 128.0, 0, 1) - alphaChaosPenalty, 0, 100);
  const aspect = Math.max(width, height) / Math.max(1, Math.min(width, height));
  const aspectFactor = aspect <= 4.0 ? 1.0 : aspect <= 10.0 ? 0.85 : aspect <= 30.0 ? 0.55 : 0.25;
  return clamp(continuity * aspectFactor, 0, 100);
}

function solveDimensionsFromStream(
  doc,
  stream,
  {
    tryOtherColorTypes = true,
    maxCandidates = 12,
    withThumbnails = true,
    thumbLimit = 6,
  } = {}
) {
  const raw = stream.rawBytes;
  const totalLen = raw.length;
  if (totalLen < 2) return [];

  const ihdrEntry = findIhdrCi(doc);
  const origIhdr = ihdrEntry ? parseIhdrSafe(ihdrEntry.chunk) : null;
  const ihdrCrcValid = Boolean(
    ihdrEntry &&
      ihdrEntry.chunk.crcValid &&
      (ihdrEntry.chunk.crc >>> 0) === computeChunkCrc(IHDR_BYTES, ihdrEntry.chunk.data)
  );
  const declaredLenMatches =
    origIhdr !== null && expectedDecompressedSizeFor(origIhdr) === totalLen;
  const origW = origIhdr ? origIhdr.width : null;
  const origH = origIhdr ? origIhdr.height : null;
  const declaredCt = stream.colorType;
  const declaredBd = isValidBitDepth(declaredCt, stream.bitDepth) ? stream.bitDepth : 8;
  const palette = findPlteCi(doc);
  const trns = findTrnsCi(doc);

  const modes = [{ ct: declaredCt, bd: declaredBd, source: CANDIDATE_SOURCE.IdatExactFactor }];

  function addAltModes(list) {
    const alts = [
      [COLOR_TYPE.RGBA, 8],
      [COLOR_TYPE.RGB, 8],
      [COLOR_TYPE.GRAYSCALE, 8],
      [COLOR_TYPE.GRAYSCALE_ALPHA, 8],
      [COLOR_TYPE.INDEXED, 8],
    ];
    for (const [ct, bd] of alts) {
      if (ct === declaredCt && bd === declaredBd) continue;
      if (ct === COLOR_TYPE.INDEXED && !palette && !tryOtherColorTypes) continue;
      list.push({ ct, bd, source: CANDIDATE_SOURCE.IdatCrossColorType });
    }
    if (declaredBd === 16) {
      for (const ct of [
        COLOR_TYPE.RGBA,
        COLOR_TYPE.RGB,
        COLOR_TYPE.GRAYSCALE,
        COLOR_TYPE.GRAYSCALE_ALPHA,
      ]) {
        if (ct === declaredCt) continue;
        list.push({ ct, bd: 16, source: CANDIDATE_SOURCE.IdatCrossColorType });
      }
    }
  }

  if (tryOtherColorTypes) {
    addAltModes(modes);
  }

  function collectForModes(modeList, strictFilters) {
    const found = [];
    const maxH = Math.min(MAX_CANDIDATE_DIM, totalLen);

    for (let m = 0; m < modeList.length; m++) {
      const { ct, bd, source } = modeList[m];
      const info = getColorTypeInfo(ct);
      if (!info) continue;
      const bppBits = info.channels * bd;
      if (bppBits === 0) continue;

      for (let h = 1; h <= maxH; h++) {
        if (totalLen % h !== 0) continue;
        const stride = totalLen / h;
        if (stride < 2) continue;
        const rowPayload = stride - 1;

        let w = 0;
        if (bppBits >= 8) {
          const bppBytes = bppBits / 8;
          if (rowPayload % bppBytes !== 0) continue;
          const candW = rowPayload / bppBytes;
          if (candW < 1 || candW > MAX_CANDIDATE_DIM) continue;
          w = candW;
        } else {
          const perByte = 8 / bppBits;
          const maxW = rowPayload * perByte;
          const minW = (rowPayload - 1) * perByte + 1;
          const chosen = origW !== null && origW >= minW && origW <= maxW ? origW : maxW;
          if (chosen < 1 || chosen > MAX_CANDIDATE_DIM) continue;
          w = chosen;
        }

        if (w * h > MAX_CANDIDATE_PIXELS) continue;

        let validFilterRows = 0;
        if (strictFilters) {
          if (!allValidFilterRows(raw, stride, h)) continue;
          validFilterRows = h;
        } else {
          validFilterRows = countValidFilterRows(raw, stride, h);
          if (validFilterRows * 100 < h * 95) continue;
        }

        const coherence = computeCoherenceScore(raw, w, h, ct, bd, palette, trns);
        const filterRatio = validFilterRows / Math.max(1, h);
        let confidence = filterRatio * 42.0 + coherence * 0.48;
        if (source === CANDIDATE_SOURCE.IdatExactFactor) {
          confidence += ihdrCrcValid ? 2.0 : 0.5;
        }
        const matchesW = origW === w;
        const matchesH = origH === h;
        if (matchesW && matchesH) {
          confidence += 8.0;
        } else if (matchesW || matchesH) {
          confidence += 2.5;
        }
        if (ct === COLOR_TYPE.INDEXED && !palette) {
          confidence -= 8.0;
        }
        if ((w === 1 || h === 1) && totalLen > 4096) {
          confidence -= 25.0;
        }

        found.push(
          makeCandidate({
            width: w,
            height: h,
            colorType: ct,
            bitDepth: bd,
            confidence,
            source,
            validFilterRows,
            totalRows: h,
            coherenceScore: coherence,
            previewThumb: null,
          })
        );
      }
    }
    return found;
  }

  let candidates = collectForModes(modes, true);
  let bestPrimaryConf = 0;
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i].confidence > bestPrimaryConf) bestPrimaryConf = candidates[i].confidence;
  }

  if (!tryOtherColorTypes && (!declaredLenMatches || candidates.length === 0 || bestPrimaryConf < 85.0)) {
    const altModes = [];
    addAltModes(altModes);
    candidates = candidates.concat(collectForModes(altModes, true));
  }

  if (candidates.length === 0) {
    const allModes = modes.slice();
    if (!tryOtherColorTypes) addAltModes(allModes);
    candidates = collectForModes(allModes, false);
  }

  // Deduplicate by (width, height, colorType, bitDepth), retaining highest confidence.
  const dedup = new Map();
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    const key = `${cand.width}:${cand.height}:${cand.colorType}:${cand.bitDepth}`;
    const existing = dedup.get(key);
    if (!existing || cand.confidence > existing.confidence) {
      dedup.set(key, cand);
    }
  }

  const sorted = Array.from(dedup.values());
  sorted.sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    if (b.coherenceScore !== a.coherenceScore) return b.coherenceScore - a.coherenceScore;
    return b.validFilterRows - a.validFilterRows;
  });

  const limit = Math.max(1, Math.min(24, Math.floor(maxCandidates || 12)));
  const trimmed = sorted.slice(0, limit);

  if (withThumbnails) {
    const effectiveThumbLimit = Math.min(trimmed.length, Math.max(0, Math.floor(thumbLimit)));
    for (let i = 0; i < effectiveThumbLimit; i++) {
      const cand = trimmed[i];
      try {
        cand.previewThumb = renderAlignmentPreviewRaw(
          stream.rawBytes,
          cand.colorType,
          cand.bitDepth,
          doc,
          cand.width,
          cand.height,
          DEFAULT_THUMB_DIM
        );
      } catch {
        cand.previewThumb = null;
      }
    }
  }

  return trimmed;
}

/**
 * Engine B: Solves exact integer `(width, height)` factorizations of the decompressed IDAT stream,
 * validates filter bytes across scanlines, ranks survivors by spatial coherence, and generates
 * preview thumbnails.
 */
export function solveDimensionsFromIdat(
  doc,
  { tryOtherColorTypes = true, maxCandidates = 12, withThumbnails = true } = {}
) {
  let stream;
  try {
    stream = decompressIdatForRepair(doc);
  } catch {
    return [];
  }
  const thumbCap = stream.rawBytes.length > 4 * 1024 * 1024 ? Math.min(6, maxCandidates) : maxCandidates;
  return solveDimensionsFromStream(doc, stream, {
    tryOtherColorTypes,
    maxCandidates,
    withThumbnails,
    thumbLimit: thumbCap,
  });
}

// ---------------------------------------------------------------------------
// Apply Dimension Candidate & Engine C — 60fps Live Alignment Preview
// ---------------------------------------------------------------------------

/**
 * Rewrites the document's `IHDR` dimensions, color type, and bit depth from `candidate`
 * and recalculates the `IHDR` CRC-32 checksum.
 */
export function applyDimensionCandidate(doc, candidate) {
  if (!candidate || !candidate.width || !candidate.height) {
    throw new LovelyPngError(
      "INVALID_IHDR",
      `Candidate dimensions must be non-zero, got ${candidate ? `${candidate.width}x${candidate.height}` : "null"}`
    );
  }
  if (!isValidBitDepth(candidate.colorType, candidate.bitDepth)) {
    throw new LovelyPngError(
      "INVALID_IHDR",
      `Invalid bit depth ${candidate.bitDepth} for color type ${candidate.colorType}`
    );
  }

  const out = doc.clone();
  const ihdrEntry = findIhdrCi(out);
  if (!ihdrEntry) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }

  const ihdrChunk = ihdrEntry.chunk;
  const existing = parseIhdrSafe(ihdrChunk);
  const interlace =
    candidate.source === CANDIDATE_SOURCE.CrcBruteForce ? (existing ? existing.interlace : 0) : 0;

  const newIhdr = {
    width: candidate.width >>> 0,
    height: candidate.height >>> 0,
    bitDepth: candidate.bitDepth & 0xff,
    colorType: candidate.colorType & 0xff,
    compression: 0,
    filter: 0,
    interlace,
  };

  ihdrChunk.type = "IHDR";
  ihdrChunk.typeBytes = new Uint8Array(IHDR_BYTES);
  out.replaceChunkData(ihdrChunk.id, encodeIhdrBytes(newIhdr), true);
  return out;
}

function writePreviewRow(
  currRow,
  dst,
  dstRowBase,
  outW,
  xMap,
  identityX,
  validPixels,
  colorType,
  bitDepth,
  palette,
  trns,
  indexedLut,
  sampleScratch
) {
  if (validPixels === null) {
    if (colorType === COLOR_TYPE.RGBA && bitDepth === 8) {
      if (identityX) {
        const copyLen = Math.min(outW * 4, currRow.length);
        dst.set(currRow.subarray(0, copyLen), dstRowBase);
      } else {
        for (let ox = 0; ox < outW; ox++) {
          const sOff = xMap[ox] * 4;
          if (sOff + 4 <= currRow.length) {
            const dOff = dstRowBase + ox * 4;
            dst[dOff] = currRow[sOff];
            dst[dOff + 1] = currRow[sOff + 1];
            dst[dOff + 2] = currRow[sOff + 2];
            dst[dOff + 3] = currRow[sOff + 3];
          }
        }
      }
      return;
    }

    if (colorType === COLOR_TYPE.RGB && bitDepth === 8) {
      let hasTrnsRgb = false;
      let tr = 0;
      let tg = 0;
      let tb = 0;
      if (trns && trns.length >= 6) {
        const r16 = readU16Be(trns, 0);
        const g16 = readU16Be(trns, 2);
        const b16 = readU16Be(trns, 4);
        if (r16 <= 255 && g16 <= 255 && b16 <= 255) {
          hasTrnsRgb = true;
          tr = r16;
          tg = g16;
          tb = b16;
        }
      }
      if (identityX) {
        for (let ox = 0; ox < outW; ox++) {
          const sOff = ox * 3;
          if (sOff + 3 > currRow.length) break;
          const r = currRow[sOff];
          const g = currRow[sOff + 1];
          const b = currRow[sOff + 2];
          const dOff = dstRowBase + ox * 4;
          dst[dOff] = r;
          dst[dOff + 1] = g;
          dst[dOff + 2] = b;
          dst[dOff + 3] = hasTrnsRgb && r === tr && g === tg && b === tb ? 0 : 255;
        }
      } else {
        for (let ox = 0; ox < outW; ox++) {
          const sOff = xMap[ox] * 3;
          if (sOff + 3 > currRow.length) continue;
          const r = currRow[sOff];
          const g = currRow[sOff + 1];
          const b = currRow[sOff + 2];
          const dOff = dstRowBase + ox * 4;
          dst[dOff] = r;
          dst[dOff + 1] = g;
          dst[dOff + 2] = b;
          dst[dOff + 3] = hasTrnsRgb && r === tr && g === tg && b === tb ? 0 : 255;
        }
      }
      return;
    }

    if (colorType === COLOR_TYPE.GRAYSCALE && bitDepth === 8) {
      const trnsG = trns && trns.length >= 2 ? readU16Be(trns, 0) : -1;
      for (let ox = 0; ox < outW; ox++) {
        const sx = identityX ? ox : xMap[ox];
        if (sx >= currRow.length) continue;
        const g = currRow[sx];
        const dOff = dstRowBase + ox * 4;
        dst[dOff] = g;
        dst[dOff + 1] = g;
        dst[dOff + 2] = g;
        dst[dOff + 3] = g === trnsG ? 0 : 255;
      }
      return;
    }

    if (colorType === COLOR_TYPE.GRAYSCALE_ALPHA && bitDepth === 8) {
      for (let ox = 0; ox < outW; ox++) {
        const sOff = (identityX ? ox : xMap[ox]) * 2;
        if (sOff + 2 > currRow.length) continue;
        const g = currRow[sOff];
        const dOff = dstRowBase + ox * 4;
        dst[dOff] = g;
        dst[dOff + 1] = g;
        dst[dOff + 2] = g;
        dst[dOff + 3] = currRow[sOff + 1];
      }
      return;
    }

    if (colorType === COLOR_TYPE.INDEXED && indexedLut) {
      if (bitDepth === 8) {
        for (let ox = 0; ox < outW; ox++) {
          const sx = identityX ? ox : xMap[ox];
          const idx = sx < currRow.length ? currRow[sx] : 0;
          const lutOff = idx * 4;
          const dOff = dstRowBase + ox * 4;
          dst[dOff] = indexedLut[lutOff];
          dst[dOff + 1] = indexedLut[lutOff + 1];
          dst[dOff + 2] = indexedLut[lutOff + 2];
          dst[dOff + 3] = indexedLut[lutOff + 3];
        }
        return;
      }
      if (bitDepth === 1 || bitDepth === 2 || bitDepth === 4) {
        const perByte = 8 / bitDepth;
        const mask = (1 << bitDepth) - 1;
        for (let ox = 0; ox < outW; ox++) {
          const sx = identityX ? ox : xMap[ox];
          const byteIdx = Math.floor(sx / perByte);
          const byte = byteIdx < currRow.length ? currRow[byteIdx] : 0;
          const shift = 8 - bitDepth * (1 + (sx % perByte));
          const idx = (byte >>> shift) & mask;
          const lutOff = idx * 4;
          const dOff = dstRowBase + ox * 4;
          dst[dOff] = indexedLut[lutOff];
          dst[dOff + 1] = indexedLut[lutOff + 1];
          dst[dOff + 2] = indexedLut[lutOff + 2];
          dst[dOff + 3] = indexedLut[lutOff + 3];
        }
        return;
      }
    }
  }

  // General path for 1/2/4/16-bit formats and partial trailing scanlines.
  for (let ox = 0; ox < outW; ox++) {
    const sx = identityX ? ox : xMap[ox];
    if (validPixels !== null && sx >= validPixels) continue;
    sampleRgbaInto(currRow, sx, colorType, bitDepth, palette, trns, sampleScratch);
    const dOff = dstRowBase + ox * 4;
    dst[dOff] = sampleScratch[0];
    dst[dOff + 1] = sampleScratch[1];
    dst[dOff + 2] = sampleScratch[2];
    dst[dOff + 3] = sampleScratch[3];
  }
}

function renderAlignmentPreviewRaw(
  rawBytes,
  rawColorType,
  rawBitDepth,
  doc,
  testWidth,
  testHeight,
  maxPreviewDim = 512
) {
  const tw = Math.floor(testWidth);
  const th = Math.floor(testHeight);
  if (!tw || !th || tw < 1 || th < 1) {
    throw new LovelyPngError("INVALID_IHDR", `Preview dimensions must be non-zero, got ${tw}x${th}`);
  }
  if (tw > 32768 || th > 32768) {
    throw new LovelyPngError("IMAGE_TOO_LARGE", `Preview dimensions ${tw}x${th} exceed safety limit`);
  }

  const { outW, outH } = fitWithinMaxDim(tw, th, maxPreviewDim);
  if (outW * outH > MAX_CANDIDATE_PIXELS) {
    throw new LovelyPngError("IMAGE_TOO_LARGE", `Output preview ${outW}x${outH} exceeds pixel cap`);
  }

  const colorType = rawColorType;
  const bitDepth = isValidBitDepth(colorType, rawBitDepth) ? rawBitDepth : 8;
  const palette = doc ? findPlteCi(doc) : null;
  const trns = doc ? findTrnsCi(doc) : null;

  let indexedLut = null;
  if (colorType === COLOR_TYPE.INDEXED) {
    indexedLut = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) {
      const rgb = palette && i < palette.length ? palette[i] : [i, i, i];
      const a = trns && i < trns.length ? trns[i] : 255;
      indexedLut[i * 4] = rgb[0];
      indexedLut[i * 4 + 1] = rgb[1];
      indexedLut[i * 4 + 2] = rgb[2];
      indexedLut[i * 4 + 3] = a;
    }
  }

  const rowLen = scanlineBytesFor(colorType, bitDepth, tw);
  const stride = rowLen + 1;
  const bpp = filterBppFor(colorType, bitDepth);
  const info = getColorTypeInfo(colorType);
  const bppBits = info ? info.channels * bitDepth : 32;
  const out = createRgbaBuffer(outW, outH);
  const dst = out.data;

  const identityX = outW === tw;
  const xMap = identityX ? null : new Int32Array(outW);
  if (xMap) {
    for (let ox = 0; ox < outW; ox++) {
      xMap[ox] = Math.floor((ox * tw) / outW);
    }
  }

  let prevRow = new Uint8Array(rowLen);
  let currRow = new Uint8Array(rowLen);
  let partialSrc = null;
  const sampleScratch = new Uint8Array(4);

  let nextOutY = 0;
  let targetSrcY = 0;
  const outRowBytes = outW * 4;
  const rawLen = rawBytes.length;

  for (let srcY = 0; srcY < th; srcY++) {
    if (nextOutY >= outH) break;
    const offset = srcY * stride;
    const payloadStart = offset + 1;
    if (payloadStart >= rawLen) break;

    // Exact lookahead skip: if this row is not sampled AND next row does not depend on prevRow
    // (filter 0, 1, or invalid > 4 clamped to 0), skip unfiltering with bit-identical output.
    if (srcY !== targetSrcY) {
      const nextY = srcY + 1;
      let nextNeedsPrev = false;
      if (nextY < th) {
        const nextOff = nextY * stride;
        if (nextOff + 1 < rawLen) {
          const nf = rawBytes[nextOff];
          nextNeedsPrev = nf >= 2 && nf <= 4;
        }
      }
      if (!nextNeedsPrev) continue;
    }

    const filter = rawBytes[offset];
    let srcBuf = rawBytes;
    let srcOff = payloadStart;
    let validPixels = null;

    if (payloadStart + rowLen > rawLen) {
      if (!partialSrc || partialSrc.length !== rowLen) {
        partialSrc = new Uint8Array(rowLen);
      } else {
        partialSrc.fill(0);
      }
      const avail = rawLen - payloadStart;
      partialSrc.set(rawBytes.subarray(payloadStart, rawLen), 0);
      srcBuf = partialSrc;
      srcOff = 0;
      validPixels = bppBits > 0 ? Math.floor((avail * 8) / bppBits) : 0;
    }

    unfilterScanlineClamped(filter, srcBuf, srcOff, rowLen, prevRow, currRow, bpp);

    while (nextOutY < outH && srcY === targetSrcY) {
      writePreviewRow(
        currRow,
        dst,
        nextOutY * outRowBytes,
        outW,
        xMap,
        identityX,
        validPixels,
        colorType,
        bitDepth,
        palette,
        trns,
        indexedLut,
        sampleScratch
      );
      nextOutY++;
      if (nextOutY < outH) {
        targetSrcY = Math.floor((nextOutY * th) / outH);
      }
    }

    const tmp = prevRow;
    prevRow = currRow;
    currRow = tmp;
  }

  return out;
}

/**
 * Engine C: Renders a 60fps rolling-buffer live width/height alignment preview for `stream.rawBytes`
 * at arbitrary `(testWidth, testHeight)`, clamping invalid filter bytes to `0` and transparently
 * padding missing trailing rows.
 */
export function renderDimensionAlignmentPreview(
  stream,
  doc,
  testWidth,
  testHeight,
  maxPreviewDim = 512
) {
  if (!stream || !(stream.rawBytes instanceof Uint8Array)) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Expected a DecompressedIdatStream with rawBytes");
  }
  return renderAlignmentPreviewRaw(
    stream.rawBytes,
    stream.colorType,
    stream.bitDepth,
    doc,
    testWidth,
    testHeight,
    maxPreviewDim
  );
}

// ---------------------------------------------------------------------------
// Engine D — Truncated / Partial IDAT Salvage
// ---------------------------------------------------------------------------

function normalizeSalvageMode(mode) {
  if (!mode) return SALVAGE_MODE.padTransparent;
  const s = String(mode).toLowerCase();
  if (s === "croptorecoveredrows" || s === "crop") {
    return SALVAGE_MODE.cropToRecoveredRows;
  }
  return SALVAGE_MODE.padTransparent;
}

/**
 * Engine D: Salvages all recoverable scanlines from a truncated or partially corrupted IDAT stream,
 * either padding missing rows transparently (`padTransparent`) or cropping `IHDR.height` to the
 * recovered row count (`cropToRecoveredRows`), then re-encodes valid zlib IDAT, IEND, and CRCs.
 */
export function salvageTruncatedPng(doc, mode = SALVAGE_MODE.padTransparent) {
  const resolvedMode = normalizeSalvageMode(mode);
  const ihdrEntry = findIhdrCi(doc);
  if (!ihdrEntry) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }
  const ihdr = parseIhdrBytes(ihdrEntry.chunk.data);
  if (ihdr.width === 0 || ihdr.height === 0) {
    throw new LovelyPngError("INVALID_IHDR", `Dimensions must be non-zero, got ${ihdr.width}x${ihdr.height}`);
  }
  if (!isValidBitDepth(ihdr.colorType, ihdr.bitDepth)) {
    throw new LovelyPngError("INVALID_IHDR", `Unsupported bit depth ${ihdr.bitDepth} for color type ${ihdr.colorType}`);
  }
  if (ihdr.width * ihdr.height > MAX_CANDIDATE_PIXELS) {
    throw new LovelyPngError("IMAGE_TOO_LARGE", `Image dimensions ${ihdr.width}x${ihdr.height} exceed safety limit`);
  }

  const stream = decompressIdatForRepair(doc);
  const bytesRecovered = stream.rawBytes.length;
  if (bytesRecovered === 0) {
    throw new LovelyPngError("DECOMPRESSION_FAILED", "No scanline bytes could be inflated from IDAT");
  }

  const declaredRows = ihdr.height;
  const rowLen = scanlineBytesFor(ihdr.colorType, ihdr.bitDepth, ihdr.width);
  const stride = rowLen + 1;
  const bpp = filterBppFor(ihdr.colorType, ihdr.bitDepth);

  const fullRows = Math.min(Math.floor(bytesRecovered / stride), declaredRows);
  const rem = bytesRecovered - fullRows * stride;
  const hasPartial = fullRows < declaredRows && rem > 1;
  const recoveredRows = Math.min(fullRows + (hasPartial ? 1 : 0), declaredRows);

  let prevRow = new Uint8Array(rowLen);
  let currRow = new Uint8Array(rowLen);
  const partialSrc = new Uint8Array(rowLen);
  const unfilteredRows = [];

  for (let y = 0; y < recoveredRows; y++) {
    const off = y * stride;
    const filter = stream.rawBytes[off];
    const payloadStart = off + 1;
    let srcBuf = stream.rawBytes;
    let srcOff = payloadStart;

    if (payloadStart + rowLen > bytesRecovered) {
      partialSrc.fill(0);
      const avail = Math.max(0, bytesRecovered - payloadStart);
      if (avail > 0) {
        partialSrc.set(stream.rawBytes.subarray(payloadStart, bytesRecovered), 0);
      }
      srcBuf = partialSrc;
      srcOff = 0;
    }

    unfilterScanlineClamped(filter, srcBuf, srcOff, rowLen, prevRow, currRow, bpp);
    unfilteredRows.push(new Uint8Array(currRow));

    const tmp = prevRow;
    prevRow = currRow;
    currRow = tmp;
  }

  const outIhdr = { ...ihdr, interlace: 0 };
  if (resolvedMode === SALVAGE_MODE.padTransparent) {
    while (unfilteredRows.length < declaredRows) {
      unfilteredRows.push(new Uint8Array(rowLen));
    }
  } else {
    if (unfilteredRows.length === 0) {
      unfilteredRows.push(new Uint8Array(rowLen));
    }
    outIhdr.height = unfilteredRows.length;
  }

  const newIdat = encodeScanlinesToIdat(unfilteredRows, outIhdr, "adaptive", 6);

  const hadTruncTrailing = truncatedTrailingIdatSlice(doc) !== null;
  const hadOriginalIend = doc.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES));
  const { repairedDoc: repaired } = fixStructureWithoutCrcs(doc);

  const repIhdr = findIhdrCi(repaired);
  if (!repIhdr) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }
  repIhdr.chunk.type = "IHDR";
  repIhdr.chunk.typeBytes = new Uint8Array(IHDR_BYTES);
  repaired.replaceChunkData(repIhdr.chunk.id, encodeIhdrBytes(outIhdr), true);

  let firstIdatIdx = repaired.chunks.findIndex((c) => eqChunkAsciiCi(c, IDAT_BYTES));
  if (firstIdatIdx < 0) {
    const iendIdx = repaired.chunks.findIndex((c) => eqChunkAsciiCi(c, IEND_BYTES));
    firstIdatIdx = iendIdx >= 0 ? iendIdx : repaired.chunks.length;
  }
  repaired.chunks = repaired.chunks.filter((c) => !eqChunkAsciiCi(c, IDAT_BYTES));
  const insertAt = Math.min(firstIdatIdx, repaired.chunks.length);
  repaired.insertChunk(insertAt, "IDAT", newIdat);

  if (hadTruncTrailing || !hadOriginalIend) {
    repaired.trailingData = new Uint8Array(0);
  }

  repaired.recalcAllCrcs();

  return {
    repairedDoc: repaired,
    report: {
      recoveredRows,
      declaredRows,
      bytesRecovered,
      mode: resolvedMode,
    },
  };
}

// ---------------------------------------------------------------------------
// Engine E — Raw Byte Stream Resync & Line-Ending Repair
// ---------------------------------------------------------------------------

const LINE_ENDING_KIND = Object.freeze({
  CrlfToLf: "CrlfToLf",
  LfToCrlfDoubled: "LfToCrlfDoubled",
  BareLfToCrlf: "BareLfToCrlf",
});

const SIG_LF_TO_CRLF_DOUBLED = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0d, 0x0a, 0x1a, 0x0d, 0x0a]);
const SIG_BARE_LF_TO_CRLF = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0d, 0x0a]);
const SIG_CRLF_TO_LF = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0a, 0x1a, 0x0a]);
const SIG_HIGH_BIT_STRIPPED = new Uint8Array([0x09, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_MAGIC_4 = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

function detectLineEndingCorruption(raw) {
  if (startsWithBytes(raw, SIG_LF_TO_CRLF_DOUBLED)) return LINE_ENDING_KIND.LfToCrlfDoubled;
  if (startsWithBytes(raw, SIG_BARE_LF_TO_CRLF)) return LINE_ENDING_KIND.BareLfToCrlf;
  if (startsWithBytes(raw, SIG_CRLF_TO_LF)) return LINE_ENDING_KIND.CrlfToLf;
  return null;
}

function replaceCrlfWithLf(data) {
  const out = new Uint8Array(data.length);
  let w = 0;
  let i = 0;
  const len = data.length;
  while (i < len) {
    if (i + 1 < len && data[i] === 0x0d && data[i + 1] === 0x0a) {
      out[w++] = 0x0a;
      i += 2;
    } else {
      out[w++] = data[i++];
    }
  }
  return out.subarray(0, w);
}

function replaceLfWithCrlf(data) {
  let lfCount = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 0x0a) lfCount++;
  }
  const out = new Uint8Array(data.length + lfCount);
  let w = 0;
  for (let i = 0; i < data.length; i++) {
    const b = data[i];
    if (b === 0x0a) out[w++] = 0x0d;
    out[w++] = b;
  }
  return out;
}

function scoreParsedDocument(doc) {
  let score = 0;
  if (doc.signatureValid) score += 10;
  if (doc.chunks.some((c) => eqChunkAsciiCi(c, IHDR_BYTES))) score += 50;
  if (doc.chunks.some((c) => eqChunkAsciiCi(c, IDAT_BYTES))) score += 50;
  if (doc.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES))) score += 40;
  for (let i = 0; i < doc.chunks.length; i++) {
    const c = doc.chunks[i];
    if (c.crcValid) score += 20;
    if (isValidChunkName(c.typeBytes)) score += 5;
  }
  return score;
}

function scoreRawCandidate(bytes) {
  try {
    return scoreParsedDocument(PngDocument.fromBytes(bytes));
  } catch {
    return 0;
  }
}

function restoreCrAtPositions(slice, positions) {
  const out = new Uint8Array(slice.length + positions.length);
  let pIdx = 0;
  let w = 0;
  const pLen = positions.length;
  for (let i = 0; i < slice.length; i++) {
    if (pIdx < pLen && positions[pIdx] === i) {
      out[w++] = 0x0d;
      pIdx++;
    }
    out[w++] = slice[i];
  }
  return out;
}

function findMatchingCrInsertions(tagBytes, raw, lfPositions, missing, dataLen) {
  const n = lfPositions.length;
  if (missing <= 0 || missing > n) return null;

  let attempts = 0;
  const maxAttempts = 4096;
  const chosen = new Array(missing);

  function search(startIdx, depth) {
    if (attempts >= maxAttempts) return null;
    if (depth === missing) {
      attempts++;
      const restored = restoreCrAtPositions(raw, chosen);
      if (restored.length !== dataLen + 4) return null;
      const crc = readU32Be(restored, dataLen);
      if (computeChunkCrc(tagBytes, restored.subarray(0, dataLen)) === crc) {
        return restored;
      }
      return null;
    }
    const maxI = n - (missing - depth);
    for (let i = startIdx; i <= maxI; i++) {
      chosen[depth] = lfPositions[i];
      const hit = search(i + 1, depth + 1);
      if (hit) return hit;
      if (attempts >= maxAttempts) return null;
    }
    return null;
  }

  return search(0, 0);
}

/**
 * Attempts exact per-chunk restoration when `CRLF -> LF` stripped `0x0D` bytes before `0x0A`
 * inside one or more chunks (bounded combinatorial search verified by CRC-32).
 */
function repairCrlfStrippedBody(body) {
  const outParts = [PNG_SIGNATURE];
  let offset = 0;
  const bodyLen = body.length;

  while (offset < bodyLen) {
    if (offset + 12 > bodyLen) {
      outParts.push(body.subarray(offset));
      break;
    }

    const len = readU32Be(body, offset);
    const tagBytes = body.subarray(offset + 4, offset + 8);
    if (!isKnownChunkTagCiAt(body, offset + 4)) return null;

    // Fast path: chunk fits verbatim and CRC matches untouched.
    const end = offset + 12 + len;
    if (end <= bodyLen) {
      const data = body.subarray(offset + 8, offset + 8 + len);
      const crc = readU32Be(body, end - 4);
      if (computeChunkCrc(tagBytes, data) === crc) {
        outParts.push(body.subarray(offset, end));
        offset = end;
        if (eqAsciiCi4(tagBytes, 0, IEND_BYTES)) {
          if (offset < bodyLen) outParts.push(body.subarray(offset));
          break;
        }
        continue;
      }
    }

    // Slow path: `missing` bytes of 0x0D were stripped inside [offset+8 .. nextHeader].
    const minTagPos = offset + 12;
    const maxTagPos = Math.min(offset + 15 + len, bodyLen - 4);
    let recovered = null;

    for (let nextTagPos = minTagPos; nextTagPos <= maxTagPos; nextTagPos++) {
      if (!isKnownChunkTagExactAt(body, nextTagPos)) continue;
      const nextHeader = nextTagPos - 4;
      if (nextHeader < offset + 8) continue;
      const rawBodyAndCrc = body.subarray(offset + 8, nextHeader);
      const expectedPayloadAndCrc = len + 4;
      if (rawBodyAndCrc.length > expectedPayloadAndCrc) continue;
      const missing = expectedPayloadAndCrc - rawBodyAndCrc.length;
      if (missing === 0) continue;

      const lfPositions = [];
      for (let i = 0; i < rawBodyAndCrc.length; i++) {
        if (rawBodyAndCrc[i] === 0x0a) lfPositions.push(i);
      }
      if (lfPositions.length < missing) continue;

      if (lfPositions.length === missing) {
        const restored = restoreCrAtPositions(rawBodyAndCrc, lfPositions);
        if (restored.length === expectedPayloadAndCrc) {
          const crc = readU32Be(restored, len);
          if (computeChunkCrc(tagBytes, restored.subarray(0, len)) === crc) {
            recovered = { restored, nextHeader };
            break;
          }
        }
      } else if (missing <= 4 && lfPositions.length <= 24) {
        const restored = findMatchingCrInsertions(tagBytes, rawBodyAndCrc, lfPositions, missing, len);
        if (restored) {
          recovered = { restored, nextHeader };
          break;
        }
      }
    }

    if (!recovered) return null;
    outParts.push(u32ToBeBytes(len), tagBytes, recovered.restored);
    offset = recovered.nextHeader;
  }

  return concatBuffers(outParts);
}

function findStrongAnchors(bytes) {
  const anchors = [];
  if (!bytes || bytes.length < 12) return anchors;
  const maxPos = bytes.length - 8;

  for (let pos = 4; pos <= maxPos; pos++) {
    const meta = canonicalChunkMeta(bytes, pos);
    if (!meta) continue;
    const headerStart = pos - 4;
    const len = readU32Be(bytes, headerStart);
    const end = pos + 4 + len + 4;
    if (end > bytes.length || end < pos + 8) continue;

    const tagBytes = bytes.subarray(pos, pos + 4);
    const data = bytes.subarray(pos + 4, pos + 4 + len);
    const crc = readU32Be(bytes, end - 4);
    const crcValid = computeChunkCrc(tagBytes, data) === crc;
    const canonicalCrcValid =
      !crcValid && !bytesEqual4(tagBytes, meta.bytes) && computeChunkCrc(meta.bytes, data) === crc;
    const isIhdrShape = meta.name === "IHDR" && len === 13;
    const isIendShape = meta.name === "IEND" && len === 0;

    if (crcValid || canonicalCrcValid || isIhdrShape || isIendShape) {
      anchors.push({
        headerStart,
        end,
        typeBytes: new Uint8Array(tagBytes),
        type: bytesToChunkType(tagBytes),
        crc,
        crcValid,
      });
    }
  }
  return anchors;
}

function resyncCorruptedChunks(bytes) {
  if (!bytes || bytes.length < 20) return null;
  const anchors = findStrongAnchors(bytes);
  if (anchors.length === 0) return null;

  const sig = new Uint8Array(bytes.subarray(0, 8));
  const doc = new PngDocument({
    signature: sig,
    signatureValid: isValidPngSignature(sig),
  });

  const anchorByStart = new Map();
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    if (!anchorByStart.has(a.headerStart)) anchorByStart.set(a.headerStart, a);
  }

  let rescuedLengths = 0;
  let cursor = 8;
  let sawIend = false;

  while (cursor + 12 <= bytes.length) {
    // 1. Direct match with a verified strong anchor at `cursor`.
    const direct = anchorByStart.get(cursor);
    if (direct) {
      const id = doc.allocChunkId();
      const data = new Uint8Array(bytes.subarray(direct.headerStart + 8, direct.end - 4));
      doc.chunks.push({
        id,
        type: direct.type,
        typeBytes: new Uint8Array(direct.typeBytes),
        data,
        crc: direct.crc,
        crcValid: direct.crcValid,
        originalOffset: direct.headerStart,
        muted: false,
      });
      cursor = direct.end;
      if (eqAsciiCi4(direct.typeBytes, 0, IEND_BYTES)) {
        sawIend = true;
        break;
      }
      continue;
    }

    // 2. Known chunk tag right at `cursor + 4`, but its 4-byte length field or CRC is corrupted.
    if (isKnownChunkTagCiAt(bytes, cursor + 4)) {
      const tagBytes = new Uint8Array(bytes.subarray(cursor + 4, cursor + 8));
      const nextAnchors = [];
      for (let i = 0; i < anchors.length && nextAnchors.length < 16; i++) {
        if (anchors[i].headerStart >= cursor + 12) nextAnchors.push(anchors[i]);
      }

      let matched = null;
      for (let i = 0; i < nextAnchors.length; i++) {
        const a = nextAnchors[i];
        const dataEnd = a.headerStart - 4;
        const data = bytes.subarray(cursor + 8, dataEnd);
        const storedCrc = readU32Be(bytes, dataEnd);
        if (computeChunkCrc(tagBytes, data) === storedCrc) {
          matched = { nextHeader: a.headerStart, crc: storedCrc, crcValid: true };
          break;
        }
      }

      if (!matched && nextAnchors.length > 0) {
        const firstNext = nextAnchors[0];
        const dataEnd = firstNext.headerStart - 4;
        const data = bytes.subarray(cursor + 8, dataEnd);
        const recalc = computeChunkCrc(tagBytes, data);
        matched = { nextHeader: firstNext.headerStart, crc: recalc, crcValid: true };
      }

      if (matched) {
        const data = new Uint8Array(bytes.subarray(cursor + 8, matched.nextHeader - 4));
        const id = doc.allocChunkId();
        doc.chunks.push({
          id,
          type: bytesToChunkType(tagBytes),
          typeBytes: tagBytes,
          data,
          crc: matched.crc,
          crcValid: matched.crcValid,
          originalOffset: cursor,
          muted: false,
        });
        rescuedLengths++;
        cursor = matched.nextHeader;
        continue;
      }

      // If no subsequent anchor exists and declared length reaches exact EOF (missing IEND + bad CRC), rescue it.
      const declaredLen = readU32Be(bytes, cursor);
      if (nextAnchors.length === 0 && cursor + 12 + declaredLen === bytes.length) {
        const data = new Uint8Array(bytes.subarray(cursor + 8, cursor + 8 + declaredLen));
        const storedCrc = readU32Be(bytes, bytes.length - 4);
        const crcValid = computeChunkCrc(tagBytes, data) === storedCrc;
        const id = doc.allocChunkId();
        doc.chunks.push({
          id,
          type: bytesToChunkType(tagBytes),
          typeBytes: tagBytes,
          data,
          crc: storedCrc,
          crcValid,
          originalOffset: cursor,
          muted: false,
        });
        cursor = bytes.length;
        break;
      }

      // Preserve a genuine raw-EOF truncated IDAT verbatim in trailingData so Engine D can salvage it.
      if (
        nextAnchors.length === 0 &&
        extractTruncatedTrailingIdat(bytes.subarray(cursor)) !== null
      ) {
        doc.trailingData = new Uint8Array(bytes.subarray(cursor));
        cursor = bytes.length;
        break;
      }
    }

    // 3. Advance to the next strong anchor after `cursor`.
    let nextAnchor = null;
    for (let i = 0; i < anchors.length; i++) {
      if (anchors[i].headerStart > cursor) {
        nextAnchor = anchors[i];
        break;
      }
    }
    if (nextAnchor) {
      cursor = nextAnchor.headerStart;
    } else {
      break;
    }
  }

  if (
    cursor < bytes.length &&
    (sawIend || extractTruncatedTrailingIdat(bytes.subarray(cursor)) !== null)
  ) {
    doc.trailingData = new Uint8Array(bytes.subarray(cursor));
  }

  if (doc.chunks.length === 0) return null;
  return { doc, rescuedLengths };
}

/**
 * Returns leading garbage length before `\x89PNG` while ensuring a cover PNG with a damaged
 * signature + an embedded trailing PNG after `IEND`/`iend` is never mistaken for leading junk.
 */
function findLeadingJunkLen(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (
    isValidPngSignature(bytes) ||
    detectLineEndingCorruption(bytes) !== null ||
    startsWithBytes(bytes, SIG_HIGH_BIT_STRIPPED)
  ) {
    return null;
  }

  // If offset 8 already starts a 13-byte IHDR/ihdr chunk, bytes 0..8 are a damaged cover signature.
  if (
    bytes.length >= 16 &&
    readU32Be(bytes, 8) === 13 &&
    eqAsciiCi4(bytes, 12, IHDR_BYTES)
  ) {
    return null;
  }

  const pos = indexOfSubarray(bytes, PNG_MAGIC_4, 1);
  if (pos <= 0) return null;

  // Guard non-standard pre-IHDR cover PNGs (e.g. CgBI before IHDR with damaged signature).
  try {
    const parsed = PngDocument.fromBytes(bytes);
    if (parsed.chunks.some((c) => eqChunkAsciiCi(c, IHDR_BYTES) && c.originalOffset < pos)) {
      return null;
    }
  } catch {
    // Ignore parse error; proceed to strip leading junk.
  }

  return pos;
}

/**
 * Engine E: Repairs raw file bytes before standard chunk-level parsing:
 * 1. Strips leading junk bytes preceding `\x89PNG`.
 * 2. Detects and reverses FTP/HTTP text-mode line-ending corruption (`CRLF <-> LF`).
 * 3. Resyncs chunk boundaries using known PNG tags and CRC-32 anchors when chunk length fields
 *    are corrupted or out of bounds.
 */
export function repairRawFileBytes(rawBytes) {
  const raw = toUint8View(rawBytes);
  if (!raw || raw.length === 0) {
    throw new LovelyPngError("EMPTY_INPUT", "Input PNG byte buffer is empty");
  }
  if (raw.length < 8) {
    throw new LovelyPngError("TOO_SHORT", `Input PNG is too short: expected >= 8 bytes, got ${raw.length}`);
  }

  const actions = [];
  let working = new Uint8Array(raw);

  // Stage 1: Strip leading junk before `\x89PNG`.
  const junkLen = findLeadingJunkLen(working);
  if (junkLen !== null) {
    working = new Uint8Array(working.subarray(junkLen));
    actions.push(
      makeAction(
        "剥离文件头前导垃圾字节",
        "Stripped leading junk bytes",
        `已移除 PNG 签名之前的 ${junkLen} 字节冗余前导数据。`,
        `Removed ${junkLen} leading garbage byte(s) before PNG signature.`
      )
    );
  }

  // Stage 2: Detect and reverse FTP/HTTP text-mode line-ending corruption.
  const leKind = detectLineEndingCorruption(working);
  if (leKind !== null) {
    if (leKind === LINE_ENDING_KIND.LfToCrlfDoubled) {
      working = replaceCrlfWithLf(working);
      actions.push(
        makeAction(
          "还原 LF→CRLF 文本传输损坏",
          "Reversed LF->CRLF text-mode corruption",
          "检测到文件被文本模式将所有 0x0A 替换为 0x0D 0x0A（出现双 \\r），已全局还原。",
          "Detected LF->CRLF expansion (doubled \\r in signature); reversed 0x0D 0x0A -> 0x0A across stream."
        )
      );
    } else if (leKind === LINE_ENDING_KIND.BareLfToCrlf) {
      const bodyFixed = replaceCrlfWithLf(working.subarray(9));
      const candA = concatBuffers([PNG_SIGNATURE, bodyFixed]);
      const candB = concatBuffers([PNG_SIGNATURE, working.subarray(9)]);
      working = scoreRawCandidate(candA) >= scoreRawCandidate(candB) ? candA : candB;
      actions.push(
        makeAction(
          "还原单换行 LF→CRLF 传输损坏",
          "Reversed bare LF->CRLF corruption",
          "检测到文件头第 8 字节 0x0A 被扩展为 0x0D 0x0A，已还原标准签名与数据流。",
          "Detected bare LF->CRLF expansion in PNG signature and body; restored binary framing."
        )
      );
    } else if (leKind === LINE_ENDING_KIND.CrlfToLf) {
      const body = working.subarray(7);
      const candPlain = concatBuffers([PNG_SIGNATURE, body]);
      let bestBuf = candPlain;
      let bestScore = scoreRawCandidate(candPlain);

      const smart = repairCrlfStrippedBody(body);
      if (smart) {
        const s = scoreRawCandidate(smart);
        if (s > bestScore) {
          bestScore = s;
          bestBuf = smart;
        }
      }

      const candAll = concatBuffers([PNG_SIGNATURE, replaceLfWithCrlf(body)]);
      const sAll = scoreRawCandidate(candAll);
      if (sAll > bestScore) {
        bestBuf = candAll;
      }

      working = bestBuf;
      actions.push(
        makeAction(
          "还原 CRLF→LF 缺失回车符损坏",
          "Reversed CRLF->LF corruption",
          "检测到文件头及数据流中的 0x0D 0x0A 被截断为 0x0A，已修复签名并重建数据块边界。",
          "Detected stripped 0x0D bytes (CRLF->LF text-mode corruption); restored PNG signature and chunk framing."
        )
      );
    }
  }

  // Stage 3: Parse and resync chunk boundaries if chunk length fields were corrupted.
  const naive = PngDocument.fromBytes(working);
  const hasEofTruncatedIdat = truncatedTrailingIdatSlice(naive) !== null;
  const hasIhdr = naive.chunks.some((c) => eqChunkAsciiCi(c, IHDR_BYTES));
  const hasIdat = naive.chunks.some((c) => eqChunkAsciiCi(c, IDAT_BYTES));
  const hasIend = naive.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES));
  const hasInvalidName = naive.chunks.some((c) => !isValidChunkName(c.typeBytes));

  const needsResync =
    !hasIhdr ||
    (!hasEofTruncatedIdat && !hasIdat) ||
    hasInvalidName ||
    (!hasEofTruncatedIdat && !hasIend && containsKnownChunkTag(naive.trailingData));

  if (needsResync) {
    const resynced = resyncCorruptedChunks(working);
    if (resynced && scoreParsedDocument(resynced.doc) > scoreParsedDocument(naive)) {
      actions.push(
        makeAction(
          "数据块长度越界重同步",
          "Resynced corrupted chunk boundaries",
          `通过扫描标准块标签与 CRC-32 锚点，恢复了 ${resynced.doc.chunks.length} 个数据块（修复 ${resynced.rescuedLengths} 处损坏的块长度字段）。`,
          `Recovered ${resynced.doc.chunks.length} chunk(s) by scanning PNG tags and CRC-32 anchors (repaired ${resynced.rescuedLengths} corrupted length field(s)).`
        )
      );
      return { repairedDoc: resynced.doc, actions };
    }
  }

  return { repairedDoc: naive, actions };
}

// ---------------------------------------------------------------------------
// Engine F — Apple iOS CgBI Uncrush
// ---------------------------------------------------------------------------

/**
 * Engine F: Converts a non-standard Apple iOS `CgBI` PNG back into a standard PNG:
 * strips `CgBI` (and stale `iDOT`), inflates raw-Deflate IDAT, unfilters scanlines,
 * swaps `B <-> R`, un-premultiplies alpha, and re-encodes standard zlib IDAT with valid CRCs.
 */
export function uncrushCgbiPng(doc) {
  if (!doc.firstChunk("CgBI")) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Document does not contain an Apple CgBI chunk");
  }
  const ihdrEntry = findIhdrCi(doc);
  if (!ihdrEntry) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }
  const ihdr = parseIhdrBytes(ihdrEntry.chunk.data);
  if (ihdr.width === 0 || ihdr.height === 0) {
    throw new LovelyPngError("INVALID_IHDR", `Dimensions must be non-zero, got ${ihdr.width}x${ihdr.height}`);
  }
  if (ihdr.width * ihdr.height > MAX_CANDIDATE_PIXELS) {
    throw new LovelyPngError("IMAGE_TOO_LARGE", `Image dimensions ${ihdr.width}x${ihdr.height} exceed safety limit`);
  }

  const { idatBytes, idatCount } = collectIdatBytesCi(doc);
  if (idatCount === 0 || idatBytes.length === 0) {
    throw new LovelyPngError("MISSING_IDAT", "PNG document does not contain any IDAT pixel data");
  }

  // Apple CgBI uses raw RFC 1951 deflate (no zlib header / Adler-32 trailer).
  let inf = inflatePartial(idatBytes, { format: "raw", maxBytes: MAX_REPAIR_RAW_BYTES });
  if (inf.data.length === 0) {
    inf = inflatePartial(idatBytes, { format: "zlib", maxBytes: MAX_REPAIR_RAW_BYTES });
  }
  const rawBytes = inf.data;

  const rowLen = scanlineBytesFor(ihdr.colorType, ihdr.bitDepth, ihdr.width);
  const stride = rowLen + 1;
  const expected = ihdr.height * stride;
  if (rawBytes.length < expected) {
    throw new LovelyPngError(
      "INVALID_SCANLINE_LENGTH",
      `Expected ${expected} raw scanline bytes for CgBI image, got ${rawBytes.length}`
    );
  }

  const bpp = filterBppFor(ihdr.colorType, ihdr.bitDepth);
  let prevRow = new Uint8Array(rowLen);
  let currRow = new Uint8Array(rowLen);
  const outRows = new Array(ihdr.height);

  for (let y = 0; y < ihdr.height; y++) {
    const off = y * stride;
    unfilterScanlineClamped(rawBytes[off], rawBytes, off + 1, rowLen, prevRow, currRow, bpp);

    const converted = new Uint8Array(currRow);
    if (ihdr.colorType === COLOR_TYPE.RGBA && ihdr.bitDepth === 8) {
      for (let i = 0; i + 4 <= converted.length; i += 4) {
        const b = converted[i];
        const g = converted[i + 1];
        const r = converted[i + 2];
        const a = converted[i + 3];
        if (a === 255) {
          converted[i] = r;
          converted[i + 1] = g;
          converted[i + 2] = b;
        } else if (a > 0) {
          const half = a >>> 1;
          converted[i] = Math.min(255, Math.floor((r * 255 + half) / a));
          converted[i + 1] = Math.min(255, Math.floor((g * 255 + half) / a));
          converted[i + 2] = Math.min(255, Math.floor((b * 255 + half) / a));
        } else {
          converted[i] = 0;
          converted[i + 1] = 0;
          converted[i + 2] = 0;
        }
      }
    } else if (ihdr.colorType === COLOR_TYPE.RGB && ihdr.bitDepth === 8) {
      for (let i = 0; i + 3 <= converted.length; i += 3) {
        const b = converted[i];
        converted[i] = converted[i + 2];
        converted[i + 2] = b;
      }
    } else if (ihdr.colorType === COLOR_TYPE.RGBA && ihdr.bitDepth === 16) {
      for (let i = 0; i + 8 <= converted.length; i += 8) {
        const bHi = converted[i];
        const bLo = converted[i + 1];
        converted[i] = converted[i + 4];
        converted[i + 1] = converted[i + 5];
        converted[i + 4] = bHi;
        converted[i + 5] = bLo;
        const a = readU16Be(converted, i + 6);
        if (a > 0 && a < 65535) {
          const half = a >>> 1;
          for (let ch = 0; ch < 3; ch++) {
            const v = readU16Be(converted, i + ch * 2);
            const un = Math.min(65535, Math.floor((v * 65535 + half) / a));
            converted[i + ch * 2] = (un >>> 8) & 0xff;
            converted[i + ch * 2 + 1] = un & 0xff;
          }
        } else if (a === 0) {
          converted.fill(0, i, i + 6);
        }
      }
    } else if (ihdr.colorType === COLOR_TYPE.RGB && ihdr.bitDepth === 16) {
      for (let i = 0; i + 6 <= converted.length; i += 6) {
        const bHi = converted[i];
        const bLo = converted[i + 1];
        converted[i] = converted[i + 4];
        converted[i + 1] = converted[i + 5];
        converted[i + 4] = bHi;
        converted[i + 5] = bLo;
      }
    } else if (ihdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA && ihdr.bitDepth === 8) {
      for (let i = 0; i + 2 <= converted.length; i += 2) {
        const a = converted[i + 1];
        if (a > 0 && a < 255) {
          converted[i] = Math.min(255, Math.floor((converted[i] * 255 + (a >>> 1)) / a));
        } else if (a === 0) {
          converted[i] = 0;
        }
      }
    }

    outRows[y] = converted;
    const tmp = prevRow;
    prevRow = currRow;
    currRow = tmp;
  }

  const stdIdat = encodeScanlinesToIdat(outRows, ihdr, "adaptive", 6);

  const out = doc.clone();
  out.fixSignature();
  out.chunks = out.chunks.filter(
    (c) => !bytesEqual4(c.typeBytes, CGBI_BYTES) && !bytesEqual4(c.typeBytes, IDOT_BYTES)
  );

  let firstIdat = out.chunks.findIndex((c) => eqChunkAsciiCi(c, IDAT_BYTES));
  if (firstIdat < 0) {
    const ih = findIhdrCi(out);
    firstIdat = ih ? ih.index + 1 : out.chunks.length;
  }
  out.chunks = out.chunks.filter((c) => !eqChunkAsciiCi(c, IDAT_BYTES));
  out.insertChunk(Math.min(firstIdat, out.chunks.length), "IDAT", stdIdat);

  const { repairedDoc: normalized } = fixStructureWithoutCrcs(out);
  normalized.recalcAllCrcs();
  return normalized;
}

// ---------------------------------------------------------------------------
// CRC Side-Channel Stego Preservation Guard (Engine G + Diagnosis)
// ---------------------------------------------------------------------------

function isPrintableAsciiByte(b) {
  return (b >= 0x20 && b <= 0x7e) || b === 0x0a || b === 0x0d || b === 0x09;
}

function isAsciiAlnumOrFlagPunct(b) {
  return (
    (b >= 0x30 && b <= 0x39) ||
    (b >= 0x41 && b <= 0x5a) ||
    (b >= 0x61 && b <= 0x7a) ||
    b === 0x7b ||
    b === 0x7d ||
    b === 0x5f ||
    b === 0x2d
  );
}

function containsFlagMarker(str) {
  const lower = str.toLowerCase();
  return (
    lower.includes("ctfshow{") ||
    lower.includes("flag{") ||
    lower.includes("ctf{") ||
    lower.includes("fl4g{")
  );
}

function trimPaddingBytes(bytes) {
  let start = 0;
  while (start < bytes.length && (bytes[start] === 0x00 || bytes[start] === 0xff)) start++;
  let end = bytes.length;
  while (end > start && (bytes[end - 1] === 0x00 || bytes[end - 1] === 0xff)) end--;
  return bytes.subarray(start, end);
}

/**
 * Pure JS strict RFC 3629 UTF-8 decoder (returns `null` on any invalid byte sequence).
 */
function decodeUtf8Strict(bytes) {
  let out = "";
  let i = 0;
  const len = bytes.length;
  while (i < len) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if (b0 >= 0xc2 && b0 <= 0xdf) {
      if (i >= len) return null;
      const b1 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80) return null;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if (b0 >= 0xe0 && b0 <= 0xef) {
      if (i + 1 >= len) return null;
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) return null;
      out += String.fromCharCode(cp);
    } else if (b0 >= 0xf0 && b0 <= 0xf4) {
      if (i + 2 >= len) return null;
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      if (cp < 0x10000 || cp > 0x10ffff) return null;
      out += String.fromCodePoint(cp);
    } else {
      return null;
    }
  }
  return out;
}

function decodeAsciiLossy(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    out += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : "\ufffd";
  }
  return out;
}

function isUnicodeControl(cp) {
  return (cp >= 0x00 && cp <= 0x1f) || (cp >= 0x7f && cp <= 0x9f);
}

function scoreSideChannelBytes(raw, minPrintableRatio, minLenNoFlag, requireAlnumHint) {
  if (!raw || raw.length === 0) return null;

  const noNulList = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== 0x00) noNulList.push(raw[i]);
  }
  if (noNulList.length === 0) return null;

  const noNul = Uint8Array.from(noNulList);
  const trimmed = trimPaddingBytes(noNul);
  if (trimmed.length === 0) return null;

  const lossyPreview = decodeAsciiLossy(trimmed);
  if (trimmed.length * 4 < raw.length && !containsFlagMarker(lossyPreview)) {
    return null;
  }

  let asciiPrintable = 0;
  let alnumCount = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const b = trimmed[i];
    if (isPrintableAsciiByte(b)) asciiPrintable++;
    if (isAsciiAlnumOrFlagPunct(b)) alnumCount++;
  }
  const asciiRatio = asciiPrintable / trimmed.length;
  const alnumRatio = alnumCount / trimmed.length;

  // 1. Strict UTF-8 path (handles CJK + ASCII flags cleanly).
  const utf8 = decodeUtf8Strict(trimmed);
  if (utf8 !== null) {
    const chars = Array.from(utf8);
    const totalChars = chars.length;
    let printableChars = 0;
    let hasControl = false;
    const distinctSet = new Set();
    for (let i = 0; i < totalChars; i++) {
      const ch = chars[i];
      distinctSet.add(ch);
      const cp = ch.codePointAt(0);
      if (isUnicodeControl(cp)) hasControl = true;
      if (
        (cp >= 0x21 && cp <= 0x7e) ||
        cp === 0x20 ||
        cp === 0x0a ||
        cp === 0x0d ||
        cp === 0x09 ||
        (cp >= 0x80 && !isUnicodeControl(cp))
      ) {
        printableChars++;
      }
    }
    const charRatio = totalChars > 0 ? printableChars / totalChars : 0;
    const hasFlag = containsFlagMarker(utf8);

    if (hasFlag && charRatio >= 0.75 && totalChars >= 6) {
      return { text: utf8, confidence: clamp(0.9 + 0.1 * charRatio, 0, 1) };
    }
    if (
      totalChars >= minLenNoFlag &&
      distinctSet.size >= 4 &&
      charRatio >= minPrintableRatio &&
      (asciiRatio >= 0.65 || (charRatio >= 0.98 && !hasControl)) &&
      (!requireAlnumHint || alnumRatio >= 0.5)
    ) {
      return { text: utf8, confidence: clamp(0.55 + 0.4 * charRatio, 0, 0.95) };
    }
  }

  // 2. Partial/mixed ASCII fallback.
  const hasFlag = containsFlagMarker(lossyPreview);
  const distinctBytes = new Set(trimmed);
  if (hasFlag && asciiRatio >= 0.7) {
    let cleaned = "";
    for (let i = 0; i < trimmed.length; i++) {
      if (isPrintableAsciiByte(trimmed[i])) cleaned += String.fromCharCode(trimmed[i]);
    }
    return { text: cleaned, confidence: clamp(0.85 + 0.12 * asciiRatio, 0, 0.99) };
  }

  if (
    trimmed.length >= minLenNoFlag &&
    distinctBytes.size >= 4 &&
    asciiRatio >= minPrintableRatio &&
    (!requireAlnumHint || alnumRatio >= 0.5)
  ) {
    let cleaned = "";
    for (let i = 0; i < trimmed.length; i++) {
      cleaned += isPrintableAsciiByte(trimmed[i]) ? String.fromCharCode(trimmed[i]) : ".";
    }
    return { text: cleaned, confidence: clamp(0.5 + 0.4 * asciiRatio, 0, 0.92) };
  }

  return null;
}

/**
 * Detects hidden side-channel steganography inside IDAT chunk CRCs:
 * 1. Bad IDAT CRC-32 bytes encoding readable UTF-8/ASCII text or flags (Big-Endian / Little-Endian).
 * 2. Sequence of IDAT CRC validity flags (`OK=1/BAD=0` or inverted, MSB/LSB, bit shift `0..7`).
 */
export function detectChunkCrcSideChannel(doc) {
  const findings = [];
  if (!doc || !Array.isArray(doc.chunks)) return findings;

  const idats = doc.chunks.filter((c) => eqChunkAsciiCi(c, IDAT_BYTES));
  if (idats.length === 0) return findings;

  const validity = idats.map(
    (c) => Boolean(c.crcValid) && (c.crc >>> 0) === computeChunkCrc(c.typeBytes, c.data)
  );
  let validCount = 0;
  for (let i = 0; i < validity.length; i++) {
    if (validity[i]) validCount++;
  }
  const invalidCount = validity.length - validCount;

  // 1. Stored CRC-32 byte stream (Big-Endian & Little-Endian).
  if (invalidCount >= 3) {
    const badCrcs = [];
    const allCrcs = new Array(idats.length);
    for (let i = 0; i < idats.length; i++) {
      const crc = idats[i].crc >>> 0;
      allCrcs[i] = crc;
      if (!validity[i]) badCrcs.push(crc);
    }

    const packCrcs = (list, littleEndian) => {
      const out = new Uint8Array(list.length * 4);
      for (let i = 0; i < list.length; i++) {
        const v = list[i] >>> 0;
        const o = i * 4;
        if (littleEndian) {
          out[o] = v & 0xff;
          out[o + 1] = (v >>> 8) & 0xff;
          out[o + 2] = (v >>> 16) & 0xff;
          out[o + 3] = (v >>> 24) & 0xff;
        } else {
          out[o] = (v >>> 24) & 0xff;
          out[o + 1] = (v >>> 16) & 0xff;
          out[o + 2] = (v >>> 8) & 0xff;
          out[o + 3] = v & 0xff;
        }
      }
      return out;
    };

    const candidates = [
      {
        bytes: packCrcs(badCrcs, false),
        count: badCrcs.length,
        labelZh: "异常 IDAT CRC 大端字节流",
        labelEn: "Bad IDAT CRC Big-Endian",
      },
      {
        bytes: packCrcs(badCrcs, true),
        count: badCrcs.length,
        labelZh: "异常 IDAT CRC 小端字节流",
        labelEn: "Bad IDAT CRC Little-Endian",
      },
    ];
    if (allCrcs.length !== badCrcs.length) {
      candidates.push(
        {
          bytes: packCrcs(allCrcs, false),
          count: allCrcs.length,
          labelZh: "全部 IDAT CRC 大端字节流",
          labelEn: "All IDAT CRC Big-Endian",
        },
        {
          bytes: packCrcs(allCrcs, true),
          count: allCrcs.length,
          labelZh: "全部 IDAT CRC 小端字节流",
          labelEn: "All IDAT CRC Little-Endian",
        }
      );
    }

    let best = null;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const scored = scoreSideChannelBytes(c.bytes, 0.75, 10, false);
      if (!scored) continue;
      const flagNew = containsFlagMarker(scored.text);
      const flagOld = best ? containsFlagMarker(best.text) : false;
      if (!best || (flagNew && !flagOld) || (flagNew === flagOld && scored.confidence > best.confidence)) {
        best = { ...c, text: scored.text, confidence: scored.confidence };
      }
    }

    if (best) {
      findings.push({
        kind: "IdatCrcBytesAscii",
        labelZh: "IDAT 校验码字节编码",
        labelEn: "IDAT Stored CRC-32 Bytes",
        titleZh: `${best.labelZh}（${best.count} 个块）`,
        titleEn: `${best.labelEn} (${best.count} chunks)`,
        decodedText: best.text,
        confidence: best.confidence,
        affectedChunks: best.count,
      });
    }
  }

  // 2. IDAT CRC validity bitstream (OK=1/BAD=0 or inverted, MSB/LSB, bit offset 0..7).
  if (validity.length >= 16 && validCount >= 4 && invalidCount >= 4) {
    let best = null;
    for (const okIsOne of [true, false]) {
      for (const msbFirst of [true, false]) {
        for (let bitOffset = 0; bitOffset < 8; bitOffset++) {
          if (bitOffset + 8 > validity.length) continue;
          const avail = validity.length - bitOffset;
          const byteCount = Math.floor(avail / 8);
          if (byteCount < 2) continue;

          const packed = new Uint8Array(byteCount);
          for (let bIdx = 0; bIdx < byteCount; bIdx++) {
            let byte = 0;
            const base = bitOffset + bIdx * 8;
            for (let bit = 0; bit < 8; bit++) {
              const isOk = validity[base + bit];
              const v = (okIsOne ? isOk : !isOk) ? 1 : 0;
              if (msbFirst) {
                byte = (byte << 1) | v;
              } else {
                byte |= v << bit;
              }
            }
            packed[bIdx] = byte;
          }

          const scored = scoreSideChannelBytes(packed, 0.8, 8, true);
          if (!scored) continue;
          const flagNew = containsFlagMarker(scored.text);
          const flagOld = best ? containsFlagMarker(best.text) : false;
          const better =
            !best ||
            (flagNew && !flagOld) ||
            (flagNew === flagOld &&
              (scored.confidence > best.confidence ||
                (Math.abs(scored.confidence - best.confidence) < 0.001 &&
                  scored.text.length > best.text.length)));
          if (better) {
            best = {
              text: scored.text,
              confidence: scored.confidence,
              okIsOne,
              msbFirst,
              bitOffset,
            };
          }
        }
      }
    }

    if (best) {
      const pol = best.okIsOne ? "OK=1/BAD=0" : "OK=0/BAD=1";
      const ord = best.msbFirst ? "MSB" : "LSB";
      findings.push({
        kind: "IdatCrcValidityBits",
        labelZh: "IDAT CRC 有效性比特流",
        labelEn: "IDAT CRC Validity Bitstream",
        titleZh: `IDAT CRC 有效性比特流（${pol}, ${ord}, 偏移 ${best.bitOffset}, 共 ${validity.length} 块）`,
        titleEn: `IDAT CRC Validity Bitstream (${pol}, ${ord}, shift ${best.bitOffset}, ${validity.length} chunks)`,
        decodedText: best.text,
        confidence: best.confidence,
        affectedChunks: validity.length,
      });
    }
  }

  return findings;
}

function summarizeSideChannelFindings(findings) {
  const summaryZh = findings
    .map((f) => `${f.labelZh}：${f.decodedText.slice(0, 64)}`)
    .join("；");
  const summaryEn = findings
    .map((f) => `${f.labelEn}: ${f.decodedText.slice(0, 64)}`)
    .join("; ");
  return { summaryZh, summaryEn };
}

// ---------------------------------------------------------------------------
// Engine G — Signature, Chunk Case, Ordering, Missing IEND & CRC Fix
// ---------------------------------------------------------------------------

function chunkOrderHasViolations(doc) {
  const issues = validateDocument(doc);
  return issues.some((i) => ORDER_VIOLATION_CODES.has(i.code));
}

function fixStructureWithoutCrcs(doc) {
  const out = doc.clone();
  const actions = [];

  // 1. Fix PNG signature.
  if (!out.signatureValid || !isValidPngSignature(out.signature)) {
    out.fixSignature();
    actions.push(
      makeAction(
        "修复 PNG 文件头签名",
        "Repaired PNG file signature",
        "已恢复标准 8 字节 PNG 签名（89 50 4E 47 0D 0A 1A 0A）。",
        "Restored standard 8-byte PNG signature (89 50 4E 47 0D 0A 1A 0A)."
      )
    );
  }

  // 2. Fix corrupted chunk name casing (`ihdr` -> `IHDR`, `idat` -> `IDAT`, `iend` -> `IEND`, etc.).
  const renamedPairs = [];
  for (let i = 0; i < out.chunks.length; i++) {
    const chunk = out.chunks[i];
    const meta = canonicalChunkMeta(chunk.typeBytes, 0);
    if (meta && !bytesEqual4(chunk.typeBytes, meta.bytes)) {
      renamedPairs.push(`${formatChunkTypeDisplay(chunk.typeBytes)}→${meta.name}`);
      chunk.type = meta.name;
      chunk.typeBytes = new Uint8Array(meta.bytes);
      chunk.crcValid = (chunk.crc >>> 0) === computeChunkCrc(chunk.typeBytes, chunk.data);
    }
  }
  if (renamedPairs.length > 0) {
    const joined = renamedPairs.join(", ");
    actions.push(
      makeAction(
        "修复数据块类型名大小写",
        "Normalized corrupted chunk names",
        `已将异常块名还原为标准规范名称：${joined}。`,
        `Restored standard PNG chunk names: ${joined}.`
      )
    );
  }

  // 3. Ensure IEND is empty and unique.
  let seenIend = false;
  let fixedIendPayload = false;
  let removedDupIend = false;
  const filteredChunks = [];
  for (let i = 0; i < out.chunks.length; i++) {
    const c = out.chunks[i];
    if (bytesEqual4(c.typeBytes, IEND_BYTES)) {
      if (seenIend) {
        removedDupIend = true;
        continue;
      }
      seenIend = true;
      if (c.data.length > 0) {
        c.data = new Uint8Array(0);
        c.crcValid = false;
        fixedIendPayload = true;
      }
    }
    filteredChunks.push(c);
  }
  out.chunks = filteredChunks;
  if (fixedIendPayload || removedDupIend) {
    actions.push(
      makeAction(
        "规范化 IEND 结束块",
        "Normalized IEND chunk",
        "已清理 IEND 多余负载/重复项，确保 IEND 唯一且为 0 字节。",
        "Cleaned extra IEND payload or duplicates so IEND is unique and 0 bytes."
      )
    );
  }

  // 4. Reorder chunks into spec-valid canonical buckets if any ordering rule is violated.
  if (chunkOrderHasViolations(out)) {
    const firstIdatPos = (() => {
      const idx = out.chunks.findIndex((c) => bytesEqual4(c.typeBytes, IDAT_BYTES));
      return idx >= 0 ? idx : out.chunks.length;
    })();
    const oldIds = out.chunks.map((c) => c.id);

    const bIhdr = [];
    const bPrePlte = [];
    const bPlte = [];
    const bPostPltePreIdat = [];
    const bPreIdatOther = [];
    const bIdat = [];
    const bPostIdat = [];
    const bIend = [];

    for (let idx = 0; idx < out.chunks.length; idx++) {
      const chunk = out.chunks[idx];
      const ct = chunk.type;
      if (ct === "IHDR") bIhdr.push(chunk);
      else if (ct === "PLTE") bPlte.push(chunk);
      else if (ct === "IDAT") bIdat.push(chunk);
      else if (ct === "IEND") bIend.push(chunk);
      else if (ct === "fdAT") bPostIdat.push(chunk);
      else if (PRE_PLTE_CHUNKS.has(ct)) bPrePlte.push(chunk);
      else if (POST_PLTE_PRE_IDAT_CHUNKS.has(ct)) bPostPltePreIdat.push(chunk);
      else if (idx < firstIdatPos) bPreIdatOther.push(chunk);
      else bPostIdat.push(chunk);
    }

    out.chunks = [
      ...bIhdr,
      ...bPrePlte,
      ...bPlte,
      ...bPostPltePreIdat,
      ...bPreIdatOther,
      ...bIdat,
      ...bPostIdat,
      ...bIend,
    ];

    const changed = out.chunks.some((c, i) => c.id !== oldIds[i]);
    if (changed) {
      actions.push(
        makeAction(
          "重排数据块顺序",
          "Reordered chunks to PNG specification",
          "已按 IHDR → 色彩/PLTE/透明块 → 连续 IDAT → 尾部块 → IEND 的规范顺序重排。",
          "Reordered chunks into spec-compliant order: IHDR -> Color/PLTE/tRNS -> contiguous IDAT -> trailing chunks -> IEND."
        )
      );
    }
  }

  // 5. Append missing IEND.
  if (!out.firstChunk("IEND")) {
    out.insertChunk(out.chunks.length, "IEND", new Uint8Array(0));
    actions.push(
      makeAction(
        "补全缺失的 IEND 结束块",
        "Appended missing IEND chunk",
        "文件末尾缺少标准 IEND 块，已自动补全 0 字节 IEND。",
        "Missing end-of-image IEND chunk; appended a valid 0-byte IEND chunk."
      )
    );
  }

  return { repairedDoc: out, actions };
}

/**
 * Engine G: Repairs PNG signature, corrupted chunk name casing (`ihdr`/`idat`/`iend`/`plte`/etc.),
 * chunk ordering, missing `IEND`, and recalculates bad CRC-32 checksums.
 *
 * When `preserveSideChannelCrc` is true (default) and IDAT CRC side-channel stego is detected,
 * IDAT CRCs are automatically preserved and a bilingual warning action is emitted.
 */
export function fixStructureAndCrcs(doc, { preserveSideChannelCrc = true } = {}) {
  const { repairedDoc: out, actions } = fixStructureWithoutCrcs(doc);
  const sideChannelFindings = preserveSideChannelCrc ? detectChunkCrcSideChannel(out) : [];

  if (sideChannelFindings.length > 0) {
    let fixedNonIdat = 0;
    let preservedIdat = 0;
    for (let i = 0; i < out.chunks.length; i++) {
      const chunk = out.chunks[i];
      const expected = computeChunkCrc(chunk.typeBytes, chunk.data);
      if ((chunk.crc >>> 0) !== expected || !chunk.crcValid) {
        if (eqChunkAsciiCi(chunk, IDAT_BYTES)) {
          preservedIdat++;
        } else {
          chunk.crc = expected;
          chunk.crcValid = true;
          fixedNonIdat++;
        }
      }
    }
    if (fixedNonIdat > 0) {
      actions.push(
        makeAction(
          `修复 ${fixedNonIdat} 个非 IDAT 数据块 CRC-32`,
          `Recalculated ${fixedNonIdat} non-IDAT chunk CRC-32 checksum(s)`,
          `已重新计算并写入 ${fixedNonIdat} 个非 IDAT 数据块的正确 IEEE CRC-32 校验值。`,
          `Recomputed valid IEEE CRC-32 checksums for ${fixedNonIdat} non-IDAT chunk(s).`
        )
      );
    }
    if (preservedIdat > 0) {
      const { summaryZh, summaryEn } = summarizeSideChannelFindings(sideChannelFindings);
      actions.push(
        makeAction(
          `已保护 ${preservedIdat} 个 IDAT 隐藏数据校验码`,
          `Preserved ${preservedIdat} IDAT CRC(s) with hidden data`,
          `检测到异常 IDAT 校验码中隐藏了可读数据（${summaryZh}），为防止丢失隐藏信息，已跳过覆盖这 ${preservedIdat} 个 IDAT 块的 CRC-32。`,
          `Detected readable side-channel data in invalid IDAT CRCs (${summaryEn}); skipped overwriting ${preservedIdat} IDAT CRC-32 value(s) to preserve hidden data.`
        )
      );
    }
    return {
      repairedDoc: out,
      actions,
      preservedSideChannel: preservedIdat > 0,
      sideChannelFindings,
    };
  }

  const fixedCrcs = out.recalcAllCrcs();
  if (fixedCrcs > 0) {
    actions.push(
      makeAction(
        "重算 CRC-32 校验码",
        "Recalculated chunk CRC-32 checksums",
        `已重新计算并修复 ${fixedCrcs} 个数据块的 CRC-32 校验码。`,
        `Recalculated and repaired CRC-32 checksums for ${fixedCrcs} chunk(s).`
      )
    );
  }
  return {
    repairedDoc: out,
    actions,
    preservedSideChannel: false,
    sideChannelFindings: [],
  };
}

// ---------------------------------------------------------------------------
// Engine H — Embedded Trailing PNG Extractor
// ---------------------------------------------------------------------------

/**
 * Engine H: Scans `doc.trailingData` for embedded `\x89PNG\r\n\x1a\n` images and extracts
 * each valid PNG slice (up to 64 images) through its `IEND` + 4-byte CRC.
 */
export function extractEmbeddedPngs(doc) {
  const buf = doc && doc.trailingData ? doc.trailingData : null;
  if (!buf || buf.length < 20) return [];

  const extracted = [];
  let cursor = 0;

  while (cursor + 8 <= buf.length && extracted.length < MAX_EMBEDDED_PNGS) {
    const start = indexOfSubarray(buf, PNG_SIGNATURE, cursor);
    if (start < 0) break;

    let pos = start + 8;
    let iendEnd = -1;
    while (pos + 12 <= buf.length) {
      const len = readU32Be(buf, pos);
      const next = pos + 12 + len;
      if (next > buf.length || next < pos + 12) break;
      const isIend = eqAsciiCi4(buf, pos + 4, IEND_BYTES);
      pos = next;
      if (isIend) {
        iendEnd = pos;
        break;
      }
    }

    let end = iendEnd;
    if (end < 0) {
      const nextSig = indexOfSubarray(buf, PNG_SIGNATURE, start + 8);
      end = nextSig >= 0 ? nextSig : buf.length;
    }

    const slice = buf.subarray(start, end);
    if (slice.length >= 20) {
      try {
        const parsed = PngDocument.fromBytes(slice);
        if (parsed.chunks.length > 0) {
          extracted.push(new Uint8Array(slice));
        }
      } catch {
        // Ignore unparseable false signature hit.
      }
    }

    cursor = Math.max(end, start + 8);
  }

  return extracted;
}

// ---------------------------------------------------------------------------
// Engine I — Multi-IDAT Chunk Permutation Unscrambler
// ---------------------------------------------------------------------------

function hasValidZlibHeader(bytes) {
  if (!bytes || bytes.length < 2) return false;
  const cmf = bytes[0];
  const flg = bytes[1];
  return (
    (cmf & 0x0f) === 8 &&
    (cmf >>> 4) <= 7 &&
    (((cmf << 8) | flg) % 31) === 0 &&
    (flg & 0x20) === 0
  );
}

function testZlibPrefix(prefix, finish, maxRawBytes) {
  const res = inflatePartial(prefix, { format: "zlib", maxBytes: maxRawBytes });
  if (res.limitExceeded) {
    return { status: "invalid", consumedAll: false, data: null };
  }
  if (!res.truncated && !res.error && res.adlerOk === true) {
    return {
      status: "streamEnd",
      consumedAll: res.bytesConsumed === prefix.length,
      data: res.data,
    };
  }
  if (
    !finish &&
    res.truncated &&
    typeof res.error === "string" &&
    (res.error.startsWith("Unexpected EOF") || res.error.startsWith("Truncated zlib"))
  ) {
    return { status: "needsMore", consumedAll: false, data: null };
  }
  return { status: "invalid", consumedAll: false, data: null };
}

function inflatedMatchesPngScanlines(raw, ihdr) {
  if (!raw || raw.length === 0) return false;
  if (ihdr) {
    const expected = expectedDecompressedSizeFor(ihdr);
    if (expected !== null && raw.length === expected) {
      if (!isInterlaced(ihdr)) {
        const stride = scanlineStrideBytes(ihdr.colorType, ihdr.bitDepth, ihdr.width);
        return allValidFilterRows(raw, stride, ihdr.height);
      }
      return true;
    }
    // Support combo challenges where IHDR dimensions are also tampered.
    if (raw[0] <= 4) {
      const stride = scanlineStrideBytes(ihdr.colorType, ihdr.bitDepth, ihdr.width);
      if (stride >= 2 && raw.length % stride === 0) {
        const rows = raw.length / stride;
        if (rows > 0 && allValidFilterRows(raw, stride, rows)) return true;
      }
      const maxH = Math.min(MAX_CANDIDATE_DIM, raw.length);
      for (let h = 1; h <= maxH; h++) {
        if (raw.length % h !== 0) continue;
        const s = raw.length / h;
        if (s >= 2 && allValidFilterRows(raw, s, h)) return true;
      }
    }
    return false;
  }
  return raw[0] <= 4;
}

function arraysEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Engine I: Unscrambles `2..=8` out-of-order `IDAT` chunks when standard zlib decompression fails.
 *
 * Prunes candidate leading chunks via the 2-byte RFC 1950 zlib header (`CMF`/`FLG`), then runs
 * bounded incremental streaming-inflate backtracking until full zlib decompression reaches clean
 * `StreamEnd` with valid Adler-32 and PNG scanline filter layout.
 *
 * Returns `{ repairedDoc, permutation }` or `null` if order is already valid or no valid permutation exists.
 */
export function unscrambleIdatChunks(doc) {
  if (doc.firstChunk("CgBI")) return null;

  const idatPositions = [];
  for (let i = 0; i < doc.chunks.length; i++) {
    if (eqChunkAsciiCi(doc.chunks[i], IDAT_BYTES)) idatPositions.push(i);
  }
  const n = idatPositions.length;
  if (n < 2 || n > 8) return null;

  const slices = idatPositions.map((idx) => doc.chunks[idx].data);
  let totalLen = 0;
  for (let i = 0; i < n; i++) totalLen += slices[i].length;
  if (totalLen < 6) return null;

  const ihdrEntry = findIhdrCi(doc);
  const ihdr = ihdrEntry ? parseIhdrSafe(ihdrEntry.chunk) : null;

  // Fast path: if current order already decompresses cleanly with valid Adler-32, skip.
  const combined = concatBuffers(slices);
  if (hasValidZlibHeader(combined)) {
    const fast = testZlibPrefix(combined, true, MAX_REPAIR_RAW_BYTES);
    if (fast.status === "streamEnd") return null;
  }

  const used = new Uint8Array(n);
  const perm = [];
  const prefixBuf = new Uint8Array(totalLen);
  let prefixLen = 0;
  let nodesVisited = 0;
  const maxNodes = totalLen > 16 * 1024 * 1024 ? 512 : 4096;
  let foundPerm = null;

  function dfs() {
    if (foundPerm !== null || nodesVisited >= maxNodes) return;
    const depth = perm.length;
    const triedPayloads = [];

    for (let cand = 0; cand < n; cand++) {
      if (used[cand]) continue;
      const chunkData = slices[cand];
      let dupPayload = false;
      for (let t = 0; t < triedPayloads.length; t++) {
        if (arraysEqualBytes(triedPayloads[t], chunkData)) {
          dupPayload = true;
          break;
        }
      }
      if (dupPayload) continue;
      triedPayloads.push(chunkData);

      const prevLen = prefixLen;
      prefixBuf.set(chunkData, prefixLen);
      prefixLen += chunkData.length;

      // Prune leading chunk(s) by 2-byte RFC 1950 zlib header.
      if (prefixLen >= 2 && !hasValidZlibHeader(prefixBuf)) {
        prefixLen = prevLen;
        continue;
      }
      if (prefixLen === 1) {
        const cmf = prefixBuf[0];
        if ((cmf & 0x0f) !== 8 || (cmf >>> 4) > 7) {
          prefixLen = prevLen;
          continue;
        }
      }

      nodesVisited++;
      if (nodesVisited > maxNodes) {
        prefixLen = prevLen;
        return;
      }

      used[cand] = 1;
      perm.push(cand);

      const isFinal = depth + 1 === n;
      const currentPrefix = prefixBuf.subarray(0, prefixLen);

      if (isFinal) {
        const isIdentity = perm.every((p, idx) => p === idx);
        if (!isIdentity) {
          const test = testZlibPrefix(currentPrefix, true, MAX_REPAIR_RAW_BYTES);
          if (
            test.status === "streamEnd" &&
            test.consumedAll &&
            inflatedMatchesPngScanlines(test.data, ihdr)
          ) {
            foundPerm = perm.slice();
          }
        }
      } else if (prefixLen < 2) {
        dfs();
      } else {
        const test = testZlibPrefix(currentPrefix, false, MAX_REPAIR_RAW_BYTES);
        if (test.status === "needsMore") {
          dfs();
        } else if (test.status === "streamEnd" && test.consumedAll) {
          let remainingEmpty = true;
          for (let i = 0; i < n; i++) {
            if (!used[i] && slices[i].length > 0) {
              remainingEmpty = false;
              break;
            }
          }
          if (remainingEmpty) dfs();
        }
      }

      perm.pop();
      used[cand] = 0;
      prefixLen = prevLen;

      if (foundPerm !== null) return;
    }
  }

  dfs();
  if (foundPerm === null) return null;

  const out = doc.clone();
  const origIdats = idatPositions.map((idx) => out.chunks[idx]);
  for (let slot = 0; slot < foundPerm.length; slot++) {
    const srcIdx = foundPerm[slot];
    const src = origIdats[srcIdx];
    const cloned = {
      id: src.id,
      type: src.type,
      typeBytes: new Uint8Array(src.typeBytes),
      data: new Uint8Array(src.data),
      crc: src.crc,
      crcValid: src.crcValid,
      originalOffset: src.originalOffset,
      muted: Boolean(src.muted),
    };
    const expectedCrc = computeChunkCrc(cloned.typeBytes, cloned.data);
    if ((cloned.crc >>> 0) !== expectedCrc || !cloned.crcValid) {
      cloned.crc = expectedCrc;
      cloned.crcValid = true;
    }
    out.chunks[idatPositions[slot]] = cloned;
  }

  return { repairedDoc: out, permutation: foundPerm };
}

// ---------------------------------------------------------------------------
// Comprehensive Forensic Diagnosis Engine
// ---------------------------------------------------------------------------

function normalizeRawAndDoc(rawBytes, doc) {
  let raw = rawBytes;
  let targetDoc = doc;
  if (raw instanceof PngDocument && targetDoc === undefined) {
    targetDoc = raw;
    raw = null;
  }
  const rawView = raw ? toUint8View(raw) : null;
  if (!targetDoc && rawView && rawView.length >= 8) {
    try {
      targetDoc = PngDocument.fromBytes(rawView);
    } catch {
      targetDoc = PngDocument.newEmpty();
    }
  }
  if (!targetDoc) {
    targetDoc = PngDocument.newEmpty();
  }
  return { raw: rawView, doc: targetDoc };
}

/**
 * Runs a comprehensive forensic health diagnosis on a `PngDocument` (and optional raw source bytes).
 */
export function diagnosePngRepair(rawBytes, doc) {
  const norm = normalizeRawAndDoc(rawBytes, doc);
  const raw = norm.raw;
  const targetDoc = norm.doc;

  const issues = [];
  let hasLineEndingIssue = false;
  let hasCorruptedLengthIssue = false;

  // 1. Raw-byte level checks (FTP line-ending corruption, leading junk, mangled chunk lengths).
  if (raw) {
    const leKind = detectLineEndingCorruption(raw);
    if (leKind !== null) {
      hasLineEndingIssue = true;
      let detailZh;
      let detailEn;
      if (leKind === LINE_ENDING_KIND.CrlfToLf) {
        detailZh = "PNG 签名缺失 0x0D 回车字节（典型的 FTP/文本模式 CRLF→LF 损坏）。";
        detailEn = "PNG signature is missing 0x0D (classic FTP/text-mode CRLF->LF corruption).";
      } else if (leKind === LINE_ENDING_KIND.LfToCrlfDoubled) {
        detailZh = "PNG 签名出现双 0x0D（文本模式将所有 LF 替换为 CRLF 导致全流偏移）。";
        detailEn = "PNG signature has doubled 0x0D (text-mode LF->CRLF expansion across file).";
      } else {
        detailZh = "PNG 签名末尾 LF 被扩展为 CRLF（文本模式换行转换损坏）。";
        detailEn = "PNG signature trailing LF was expanded to CRLF (text-mode line-ending corruption).";
      }
      issues.push(
        makeIssue(
          REPAIR_ISSUE_KIND.LineEndingCorruption,
          VALIDATION_SEVERITY.error,
          "检测到文本模式换行符损坏",
          "Line-Ending Transfer Corruption",
          detailZh,
          detailEn,
          true
        )
      );
    } else if (findLeadingJunkLen(raw) !== null) {
      issues.push(
        makeIssue(
          REPAIR_ISSUE_KIND.BrokenSignature,
          VALIDATION_SEVERITY.error,
          "PNG 签名之前存在前导垃圾字节",
          "Leading Garbage Before PNG Signature",
          "文件并非以标准 \\x89PNG 开头，但在后方检测到有效 PNG 头部，可剥离前导字节恢复。",
          "File does not start with \\x89PNG, but a PNG header appears later and leading junk can be stripped.",
          true
        )
      );
    }

    const hasEofTruncatedIdat = truncatedTrailingIdatSlice(targetDoc) !== null;
    const iendMissing = !targetDoc.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES));
    const hasNonAsciiChunk = targetDoc.chunks.some((c) => !isValidChunkName(c.typeBytes));
    if (
      !hasLineEndingIssue &&
      !hasEofTruncatedIdat &&
      ((iendMissing && containsKnownChunkTag(targetDoc.trailingData)) ||
        (hasNonAsciiChunk && containsKnownChunkTag(raw)))
    ) {
      hasCorruptedLengthIssue = true;
      issues.push(
        makeIssue(
          REPAIR_ISSUE_KIND.CorruptedChunkLength,
          VALIDATION_SEVERITY.error,
          "数据块长度字段损坏或越界",
          "Corrupted Chunk Length Framing",
          "标准解析在半途失步，但原始字节流中仍存在可重同步的 PNG 数据块标签。",
          "Standard chunk parsing derailed mid-stream, but valid PNG chunk tags remain recoverable via byte-stream resync.",
          true
        )
      );
    }
  }

  // 2. Signature check.
  if (
    !targetDoc.signatureValid &&
    !issues.some((i) => i.kind === REPAIR_ISSUE_KIND.BrokenSignature)
  ) {
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.BrokenSignature,
        VALIDATION_SEVERITY.error,
        "PNG 文件头签名损坏",
        "Broken PNG File Signature",
        "8 字节文件头不符合标准 PNG 签名 89 50 4E 47 0D 0A 1A 0A。",
        "8-byte file header does not match standard PNG signature 89 50 4E 47 0D 0A 1A 0A.",
        true
      )
    );
  }

  // 3. Apple CgBI check.
  const hasCgbi = targetDoc.firstChunk("CgBI") !== null;
  if (hasCgbi) {
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.AppleCgbi,
        VALIDATION_SEVERITY.error,
        "Apple iOS 私有 CgBI 压缩格式",
        "Apple iOS Crushed PNG (CgBI)",
        "检测到 Xcode 预处理块 CgBI（裸 Deflate + BGRA 预乘 Alpha），需反压转换为标准 PNG。",
        "Apple CgBI chunk detected (raw Deflate + premultiplied BGRA); must be uncrushed for standard viewers.",
        true
      )
    );
  }

  // 4. Corrupted chunk names (case mismatch or non-ASCII).
  const badNames = [];
  for (let i = 0; i < targetDoc.chunks.length; i++) {
    const c = targetDoc.chunks[i];
    const meta = canonicalChunkMeta(c.typeBytes, 0);
    if (meta) {
      if (!bytesEqual4(c.typeBytes, meta.bytes)) {
        badNames.push(`${formatChunkTypeDisplay(c.typeBytes)}→${meta.name}`);
      }
    } else if (!isValidChunkName(c.typeBytes)) {
      badNames.push(formatChunkTypeDisplay(c.typeBytes));
    }
  }
  if (badNames.length > 0) {
    const joined = badNames.join(", ");
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.CorruptedChunkNames,
        VALIDATION_SEVERITY.error,
        "数据块类型名异常",
        "Corrupted Chunk Names",
        `检测到大小写错误或非法数据块名：${joined}。`,
        `Detected invalid or wrong-case chunk type names: ${joined}.`,
        true
      )
    );
  }

  // 5. CRC checks, zeroed IHDR CRC check & CRC side-channel stego preservation guard.
  let badCrcCount = 0;
  let nonIdatBadCrcCount = 0;
  const badCrcNames = [];
  for (let i = 0; i < targetDoc.chunks.length; i++) {
    const c = targetDoc.chunks[i];
    const expected = computeChunkCrc(c.typeBytes, c.data);
    if (!c.crcValid || (c.crc >>> 0) !== expected) {
      badCrcCount++;
      if (!eqChunkAsciiCi(c, IDAT_BYTES)) nonIdatBadCrcCount++;
      if (badCrcNames.length < 5) badCrcNames.push(formatChunkTypeDisplay(c.typeBytes));
    }
  }

  const sideChannelFindings = detectChunkCrcSideChannel(targetDoc);
  const hasCrcSideChannel = sideChannelFindings.length > 0;
  if (hasCrcSideChannel) {
    const { summaryZh, summaryEn } = summarizeSideChannelFindings(sideChannelFindings);
    issues.unshift(
      makeIssue(
        REPAIR_ISSUE_KIND.ChunkSideChannelStego,
        VALIDATION_SEVERITY.warning,
        "检测到异常 IDAT 校验码中隐藏了侧信道数据",
        "Hidden Side-Channel Data in Invalid IDAT CRCs",
        `检测到异常 IDAT 校验码中隐藏了可读数据（${summaryZh}），一键修复将自动保留这些校验码以防丢失隐藏信息。`,
        `Detected readable hidden data inside invalid IDAT CRCs (${summaryEn}); one-click repair will automatically preserve these IDAT CRCs to prevent data loss.`,
        false
      )
    );
  }

  const ihdrEntry = findIhdrCi(targetDoc);
  let ihdrCrcZeroed = false;
  let ihdrCrcBad = false;
  if (ihdrEntry) {
    const ihdrChunk = ihdrEntry.chunk;
    const expected = computeChunkCrc(IHDR_BYTES, ihdrChunk.data);
    if ((ihdrChunk.crc >>> 0) !== expected || !ihdrChunk.crcValid) {
      ihdrCrcBad = true;
      if ((ihdrChunk.crc >>> 0) === 0) {
        ihdrCrcZeroed = true;
        issues.push(
          makeIssue(
            REPAIR_ISSUE_KIND.ZeroedIhdrCrc,
            VALIDATION_SEVERITY.error,
            "IHDR 校验码被归零 (0x00000000)",
            "Zeroed IHDR CRC-32 (0x00000000)",
            "IHDR 的 CRC-32 已被清零，传统 CRC 爆破无法反推宽高，将自动启用 IDAT 像素流分解引擎。",
            "IHDR CRC-32 is zeroed out (0x00000000), defeating CRC brute-force; using IDAT stream factor solver instead.",
            true
          )
        );
      }
    }
  }

  if (badCrcCount > (ihdrCrcZeroed ? 1 : 0)) {
    const list = badCrcNames.join(", ");
    const canAutoFixCrc = !hasCrcSideChannel || nonIdatBadCrcCount > (ihdrCrcZeroed ? 1 : 0);
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.BadChunkCrcs,
        VALIDATION_SEVERITY.error,
        `发现 ${badCrcCount} 个数据块 CRC-32 校验失败`,
        `${badCrcCount} Chunk(s) Failed CRC-32`,
        hasCrcSideChannel
          ? `校验异常块：${list}。其中 IDAT 校验码含隐藏侧信道数据，将被修复保护机制保留。`
          : `校验异常块：${list}。可重新计算或先用于反推原始宽高。`,
        hasCrcSideChannel
          ? `Affected chunk(s): ${list}. IDAT CRCs carry hidden side-channel data and will be preserved by auto-repair.`
          : `Affected chunk(s): ${list}. Can be recalculated after recovery.`,
        canAutoFixCrc
      )
    );
  }

  // 6. Chunk ordering & missing IEND checks.
  if (chunkOrderHasViolations(targetDoc)) {
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.InvalidChunkOrder,
        VALIDATION_SEVERITY.error,
        "数据块排列顺序违反规范",
        "Invalid Chunk Ordering",
        "检测到关键块或辅助块顺序错位（如 IHDR 不在首位、PLTE 位于 IDAT 之后或 IDAT 不连续）。",
        "One or more chunks violate PNG ordering constraints (IHDR/PLTE/IDAT/IEND sequence).",
        true
      )
    );
  }

  const hasAnyIend = targetDoc.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES));
  if (!hasAnyIend && !hasCorruptedLengthIssue && !hasLineEndingIssue) {
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.MissingIend,
        VALIDATION_SEVERITY.error,
        "缺少文件结束块 IEND",
        "Missing IEND Chunk",
        "PNG 数据流未以标准 IEND 块正常收尾，可自动补全。",
        "PNG stream does not end with an IEND chunk; a valid IEND can be appended.",
        true
      )
    );
  }

  // 7. Embedded trailing PNG scan.
  const embeddedPngCount = extractEmbeddedPngs(targetDoc).length;
  if (embeddedPngCount > 0) {
    issues.push(
      makeIssue(
        REPAIR_ISSUE_KIND.EmbeddedTrailingPng,
        VALIDATION_SEVERITY.warning,
        `IEND 尾部隐藏 ${embeddedPngCount} 张嵌套 PNG`,
        `${embeddedPngCount} Embedded Trailing PNG(s) Found`,
        `在 IEND 之后的隐藏尾部数据中检测到 ${embeddedPngCount} 张完整 PNG 图像，可一键提取。`,
        `Detected ${embeddedPngCount} embedded PNG image(s) hidden after IEND; extractable as standalone PNGs.`,
        false
      )
    );
  }

  // 8. IDAT decompression, unscrambling probe, truncation, and dimension mismatch analysis.
  const parsedIhdr = ihdrEntry ? parseIhdrSafe(ihdrEntry.chunk) : null;
  const declaredDims = parsedIhdr ? { width: parsedIhdr.width, height: parsedIhdr.height } : null;
  const expectedIdatBytes = parsedIhdr ? expectedDecompressedSizeFor(parsedIhdr) : null;

  let actualIdatBytes = null;
  let idatTruncated = false;
  let topDimensionCandidate = null;

  if (!hasCgbi && !hasLineEndingIssue && !hasCorruptedLengthIssue) {
    let initialStream = null;
    let initialError = null;
    try {
      initialStream = decompressIdatForRepair(targetDoc);
    } catch (err) {
      initialError = err;
    }

    let analysisDoc = targetDoc;
    let stream = initialStream;
    let streamError = initialError;

    const shouldProbeUnscramble = !initialStream || initialStream.truncated;
    if (shouldProbeUnscramble) {
      const unscrambled = unscrambleIdatChunks(targetDoc);
      if (unscrambled) {
        const orderStr = unscrambled.permutation.map((i) => `#${i}`).join(" → ");
        issues.push(
          makeIssue(
            REPAIR_ISSUE_KIND.ScrambledIdatOrder,
            VALIDATION_SEVERITY.error,
            `多段 IDAT 数据块顺序错乱（共 ${unscrambled.permutation.length} 段）`,
            `Scrambled Multi-IDAT Chunk Order (${unscrambled.permutation.length} chunks)`,
            `检测到 ${unscrambled.permutation.length} 个 IDAT 块排列顺序错误导致 zlib 解压失败，已推导出正确顺序：${orderStr}，可一键重排恢复。`,
            `Detected ${unscrambled.permutation.length} out-of-order IDAT chunks breaking zlib decompression; recovered valid sequence: ${orderStr}.`,
            true
          )
        );
        analysisDoc = unscrambled.repairedDoc;
        try {
          stream = decompressIdatForRepair(analysisDoc);
          streamError = null;
        } catch (err) {
          stream = null;
          streamError = err;
        }
      }
    }

    if (stream) {
      const actualLen = stream.rawBytes.length;
      actualIdatBytes = actualLen;
      idatTruncated = stream.truncated;

      const dimsMismatch = expectedIdatBytes !== actualLen;

      if (idatTruncated) {
        issues.push(
          makeIssue(
            REPAIR_ISSUE_KIND.TruncatedIdatStream,
            VALIDATION_SEVERITY.error,
            "IDAT 像素数据流被截断",
            "Truncated IDAT Pixel Stream",
            `已抢救解压 ${actualLen} 字节像素流（期望 ${expectedIdatBytes ?? 0} 字节），可选择透明填充或裁剪至有效行恢复图像。`,
            `Inflated ${actualLen} bytes before premature EOF (expected ${expectedIdatBytes ?? 0} bytes); salvageable via transparent padding or row cropping.`,
            true
          )
        );
      }

      if ((ihdrCrcBad || dimsMismatch) && !idatTruncated) {
        let topCand = null;
        if (ihdrCrcBad && !ihdrCrcZeroed) {
          topCand = recoverDimensionsByCrc(analysisDoc, { withThumbnail: true });
        }
        if (!topCand) {
          const solved = solveDimensionsFromStream(analysisDoc, stream, {
            tryOtherColorTypes: false,
            maxCandidates: 12,
            withThumbnails: true,
            thumbLimit: 1,
          });
          topCand = solved.length > 0 ? solved[0] : null;
        }

        if (topCand) {
          const differs =
            !parsedIhdr ||
            topCand.width !== parsedIhdr.width ||
            topCand.height !== parsedIhdr.height ||
            topCand.colorType !== parsedIhdr.colorType ||
            topCand.bitDepth !== parsedIhdr.bitDepth;

          if (differs) {
            const dw = declaredDims ? declaredDims.width : 0;
            const dh = declaredDims ? declaredDims.height : 0;
            issues.push(
              makeIssue(
                REPAIR_ISSUE_KIND.TamperedDimensions,
                VALIDATION_SEVERITY.error,
                `声明尺寸 ${dw}×${dh} 与实际像素流不符（实为 ${topCand.width}×${topCand.height}）`,
                `Tampered Dimensions: Declared ${dw}x${dh}, Actual ${topCand.width}x${topCand.height}`,
                `IHDR 声明 ${dw}×${dh}（期望 ${expectedIdatBytes ?? 0} 字节），但 IDAT 解压得到 ${actualLen} 字节；${topCand.sourceLabelZh}推导真实分辨率为 ${topCand.width}×${topCand.height}（有效滤波行 ${topCand.validFilterRows}/${topCand.totalRows}，置信度 ${Math.round(topCand.confidence)}%）。`,
                `IHDR declares ${dw}x${dh} (expected ${expectedIdatBytes ?? 0} bytes), but IDAT inflates to ${actualLen} bytes; ${topCand.sourceLabelEn} inferred ${topCand.width}x${topCand.height} (${topCand.validFilterRows}/${topCand.totalRows} valid filter rows, ${Math.round(topCand.confidence)}% confidence).`,
                true
              )
            );
            topDimensionCandidate = topCand;
          }
        } else if (dimsMismatch && expectedIdatBytes !== null && actualLen < expectedIdatBytes) {
          issues.push(
            makeIssue(
              REPAIR_ISSUE_KIND.TruncatedIdatStream,
              VALIDATION_SEVERITY.error,
              "像素数据不完整（短于声明尺寸）",
              "Incomplete IDAT Scanline Data",
              `IDAT 解压字节数 (${actualLen}) 小于声明尺寸所需 (${expectedIdatBytes})，可抢救已解码扫描行。`,
              `Decompressed IDAT length (${actualLen}) is shorter than expected (${expectedIdatBytes}); recoverable rows can be salvaged.`,
              true
            )
          );
        }
      } else if (idatTruncated && ihdrCrcBad && !ihdrCrcZeroed) {
        const cand = recoverDimensionsByCrc(targetDoc, { withThumbnail: true });
        if (cand && (!parsedIhdr || cand.width !== parsedIhdr.width || cand.height !== parsedIhdr.height)) {
          const dw = declaredDims ? declaredDims.width : 0;
          const dh = declaredDims ? declaredDims.height : 0;
          issues.push(
            makeIssue(
              REPAIR_ISSUE_KIND.TamperedDimensions,
              VALIDATION_SEVERITY.error,
              `声明尺寸 ${dw}×${dh} 与 IHDR CRC 不符（反推 ${cand.width}×${cand.height}）`,
              `Tampered Dimensions: Declared ${dw}x${dh}, CRC Matches ${cand.width}x${cand.height}`,
              `通过 IHDR CRC-32 反推真实尺寸为 ${cand.width}×${cand.height}。`,
              `IHDR CRC-32 recovery identified true dimensions ${cand.width}x${cand.height}.`,
              true
            )
          );
          topDimensionCandidate = cand;
        }
      }
    } else if (streamError) {
      issues.push(
        makeIssue(
          REPAIR_ISSUE_KIND.DecodeFailed,
          VALIDATION_SEVERITY.error,
          "IDAT 像素流解压失败",
          "IDAT Decompression Failed",
          `无法解压 IDAT 像素数据：${streamError.message || streamError}`,
          `Unable to inflate IDAT pixel data: ${streamError.message || streamError}`,
          false
        )
      );
    }
  }

  const isDamaged = issues.some((i) => i.severity === VALIDATION_SEVERITY.error);

  return {
    isDamaged,
    issues,
    declaredDims,
    expectedIdatBytes,
    actualIdatBytes,
    idatTruncated,
    hasCgbi,
    hasCrcSideChannel,
    sideChannelFindings,
    embeddedPngCount,
    hasEmbeddedPngs: embeddedPngCount > 0,
    badCrcCount,
    topDimensionCandidate,
  };
}

// ---------------------------------------------------------------------------
// Master One-Click Auto-Repair Pipeline (E -> F -> G(struct) -> I -> A/B -> D -> G(CRC) -> H)
// ---------------------------------------------------------------------------

/**
 * Runs the full one-click PNG repair pipeline across all 9 engines:
 * Raw Resync & Line-Ending Repair (E) -> Apple CgBI Uncrush (F) -> Structure/Case/Order/IEND (G) ->
 * Multi-IDAT Unscramble (I) -> Dimension Recovery (A + B) -> Truncated Stream Salvage (D) ->
 * CRC Recalc with Side-Channel Preservation Guard (G) -> Embedded PNG Extraction (H).
 */
export function autoRepairPng(rawBytes, doc, options = {}) {
  const norm = normalizeRawAndDoc(rawBytes, doc);
  const raw = norm.raw;
  const initialDoc = norm.doc;

  const preserveSideChannelCrc = options.preserveSideChannelCrc !== false;
  const salvageMode = normalizeSalvageMode(options.salvageMode || SALVAGE_MODE.padTransparent);

  const diagnosis = diagnosePngRepair(raw, initialDoc);

  let current = initialDoc.clone();
  const actions = [];
  let dimensionCandidates = [];
  let salvageReport = null;
  let preservedSideChannel = false;

  // Step 1: Engine E — Raw Byte Stream Resync & Line-Ending Repair.
  if (raw && raw.length >= 8) {
    const hasEofTruncatedIdat = truncatedTrailingIdatSlice(current) !== null;
    const hasIhdr = current.chunks.some((c) => eqChunkAsciiCi(c, IHDR_BYTES));
    const hasIdat = current.chunks.some((c) => eqChunkAsciiCi(c, IDAT_BYTES));
    const hasIend = current.chunks.some((c) => eqChunkAsciiCi(c, IEND_BYTES));
    const hasInvalidName = current.chunks.some((c) => !isValidChunkName(c.typeBytes));

    const needsRawFix =
      detectLineEndingCorruption(raw) !== null ||
      findLeadingJunkLen(raw) !== null ||
      !hasIhdr ||
      (!hasEofTruncatedIdat && !hasIdat) ||
      hasInvalidName ||
      (!hasEofTruncatedIdat && !hasIend && containsKnownChunkTag(current.trailingData));

    if (needsRawFix) {
      try {
        const resynced = repairRawFileBytes(raw);
        if (resynced.actions.length > 0) {
          current = resynced.repairedDoc;
          actions.push(...resynced.actions);
        }
      } catch {
        // Proceed with current PNG payload.
      }
    }
  }

  // Promote genuine raw-EOF truncated IDAT sitting in trailingData before Step 3 appends IEND.
  let promotedTruncatedIdat = false;
  const truncTrailing = truncatedTrailingIdatTagAndPayload(current);
  if (truncTrailing) {
    const id = current.allocChunkId();
    current.chunks.push({
      id,
      type: bytesToChunkType(truncTrailing.tagBytes),
      typeBytes: new Uint8Array(truncTrailing.tagBytes),
      data: new Uint8Array(truncTrailing.payload),
      crc: 0,
      crcValid: false,
      originalOffset: 0,
      muted: false,
    });
    current.trailingData = new Uint8Array(0);
    promotedTruncatedIdat = true;
  }

  // Step 2: Engine F — Apple iOS CgBI Uncrush.
  if (current.firstChunk("CgBI")) {
    current = uncrushCgbiPng(current);
    actions.push(
      makeAction(
        "解除 Apple iOS CgBI 私有压缩",
        "Uncrushed Apple iOS CgBI PNG",
        "已移除 CgBI 块，将裸 Deflate 像素流转换回标准 zlib、RGBA 通道顺序与非预乘 Alpha。",
        "Stripped CgBI, inflated raw Deflate, swapped BGRA->RGBA, un-premultiplied alpha, and re-encoded standard zlib IDAT."
      )
    );
  }

  // Step 3: Engine G (Part 1) — Signature, Chunk Name Casing, Ordering & Missing IEND.
  // Intentionally BEFORE recalculating IHDR CRC so Engine A can still invert original CRC.
  const structPass = fixStructureWithoutCrcs(current);
  current = structPass.repairedDoc;
  actions.push(...structPass.actions);

  // Step 4: Engine I — Multi-IDAT Chunk Permutation Unscrambler.
  const unscrambled = unscrambleIdatChunks(current);
  if (unscrambled) {
    const orderStr = unscrambled.permutation.map((i) => `#${i}`).join(" → ");
    current = unscrambled.repairedDoc;
    actions.push(
      makeAction(
        `重排乱序 IDAT 数据块（${unscrambled.permutation.length} 段）`,
        `Unscrambled ${unscrambled.permutation.length} out-of-order IDAT chunks`,
        `检测到多段 IDAT 顺序错乱导致 zlib 流解压失败，已通过流式解压回溯恢复正确顺序：${orderStr}。`,
        `Detected scrambled multi-IDAT order breaking zlib decompression; recovered valid chunk sequence: ${orderStr}.`
      )
    );
  }

  // Step 5: Engine A (CRC Brute-Force) + Engine B (IDAT Factor Solver).
  const ihdrInfo = current.parseIhdr();
  const ihdrChunk = current.firstChunk("IHDR");
  const ihdrCrcBad = Boolean(
    ihdrChunk &&
      (!ihdrChunk.crcValid || (ihdrChunk.crc >>> 0) !== computeChunkCrc(IHDR_BYTES, ihdrChunk.data))
  );

  if (ihdrCrcBad) {
    const crcCand = recoverDimensionsByCrc(current, { withThumbnail: false });
    if (crcCand) dimensionCandidates.push(crcCand);
  }

  let stream = null;
  try {
    stream = decompressIdatForRepair(current);
  } catch {
    stream = null;
  }

  if (stream) {
    const expectedBefore = ihdrInfo ? expectedDecompressedSizeFor(ihdrInfo) : null;
    const sizeMismatch = expectedBefore !== stream.rawBytes.length;

    if (dimensionCandidates.length > 0 && !dimensionCandidates[0].previewThumb) {
      try {
        dimensionCandidates[0].previewThumb = renderDimensionAlignmentPreview(
          stream,
          current,
          dimensionCandidates[0].width,
          dimensionCandidates[0].height,
          DEFAULT_THUMB_DIM
        );
      } catch {
        // Ignore preview failure.
      }
    }

    if ((sizeMismatch || ihdrCrcBad) && !stream.truncated) {
      const solved = solveDimensionsFromStream(current, stream, {
        tryOtherColorTypes: Boolean(options.tryOtherColorTypes),
        maxCandidates: 12,
        withThumbnails: true,
        thumbLimit: 6,
      });
      for (let i = 0; i < solved.length; i++) {
        const cand = solved[i];
        const dup = dimensionCandidates.some(
          (e) =>
            e.width === cand.width &&
            e.height === cand.height &&
            e.colorType === cand.colorType &&
            e.bitDepth === cand.bitDepth
        );
        if (!dup) dimensionCandidates.push(cand);
      }
      dimensionCandidates.sort((a, b) => {
        if (b.confidence !== a.confidence) return b.confidence - a.confidence;
        return b.coherenceScore - a.coherenceScore;
      });
    }

    if (dimensionCandidates.length > 0) {
      const best = dimensionCandidates[0];
      const differs =
        !ihdrInfo ||
        best.width !== ihdrInfo.width ||
        best.height !== ihdrInfo.height ||
        best.colorType !== ihdrInfo.colorType ||
        best.bitDepth !== ihdrInfo.bitDepth;
      const trusted = best.source === CANDIDATE_SOURCE.CrcBruteForce || best.confidence >= 50.0;

      if (differs && trusted) {
        const oldW = ihdrInfo ? ihdrInfo.width : 0;
        const oldH = ihdrInfo ? ihdrInfo.height : 0;
        current = applyDimensionCandidate(current, best);
        actions.push(
          makeAction(
            `恢复真实分辨率 ${best.width}×${best.height}`,
            `Recovered true dimensions ${best.width}x${best.height}`,
            `通过${best.sourceLabelZh}将 IHDR 分辨率从 ${oldW}×${oldH} 修复为 ${best.width}×${best.height}（置信度 ${Math.round(best.confidence)}%）并重算 IHDR CRC。`,
            `Updated IHDR dimensions from ${oldW}x${oldH} to ${best.width}x${best.height} via ${best.sourceLabelEn} (${Math.round(best.confidence)}% confidence) and refreshed IHDR CRC.`
          )
        );
      }
    }

    // Step 6: Engine D — Truncated IDAT Stream Salvage.
    const ihdrAfter = current.parseIhdr();
    const expectedAfter = ihdrAfter ? expectedDecompressedSizeFor(ihdrAfter) : null;
    const stillTruncated =
      stream.truncated ||
      promotedTruncatedIdat ||
      (expectedAfter !== null && stream.rawBytes.length < expectedAfter);

    if (stillTruncated) {
      try {
        const salvaged = salvageTruncatedPng(current, salvageMode);
        current = salvaged.repairedDoc;
        salvageReport = salvaged.report;
        actions.push(
          makeAction(
            `抢救截断像素流（恢复 ${salvageReport.recoveredRows}/${salvageReport.declaredRows} 行）`,
            `Salvaged truncated IDAT (${salvageReport.recoveredRows}/${salvageReport.declaredRows} rows)`,
            `已解压抢救 ${salvageReport.bytesRecovered} 字节（${salvageReport.recoveredRows}/${salvageReport.declaredRows} 行），已按 ${salvageReport.mode} 模式重建标准 IDAT。`,
            `Recovered ${salvageReport.bytesRecovered} bytes (${salvageReport.recoveredRows}/${salvageReport.declaredRows} scanlines) and re-encoded valid IDAT (${salvageReport.mode}).`
          )
        );
      } catch {
        // Keep current PNG payload if salvage cannot proceed.
      }
    }
  }

  // Step 7: Engine G (Part 2) — Recalculate remaining bad CRCs with Side-Channel Preservation Guard.
  const crcStegoHits = preserveSideChannelCrc ? detectChunkCrcSideChannel(current) : [];
  if (crcStegoHits.length > 0) {
    let fixedNonIdat = 0;
    let preservedIdat = 0;
    for (let i = 0; i < current.chunks.length; i++) {
      const chunk = current.chunks[i];
      const expected = computeChunkCrc(chunk.typeBytes, chunk.data);
      if ((chunk.crc >>> 0) !== expected || !chunk.crcValid) {
        if (eqChunkAsciiCi(chunk, IDAT_BYTES)) {
          preservedIdat++;
        } else {
          chunk.crc = expected;
          chunk.crcValid = true;
          fixedNonIdat++;
        }
      }
    }
    if (fixedNonIdat > 0) {
      actions.push(
        makeAction(
          `修复 ${fixedNonIdat} 个非 IDAT 数据块 CRC-32`,
          `Recalculated ${fixedNonIdat} non-IDAT chunk CRC-32 checksum(s)`,
          `已重新计算并写入 ${fixedNonIdat} 个非 IDAT 数据块的正确 IEEE CRC-32 校验值。`,
          `Recomputed valid IEEE CRC-32 checksums for ${fixedNonIdat} non-IDAT chunk(s).`
        )
      );
    }
    if (preservedIdat > 0) {
      preservedSideChannel = true;
      const { summaryZh, summaryEn } = summarizeSideChannelFindings(crcStegoHits);
      actions.push(
        makeAction(
          `已保护 ${preservedIdat} 个 IDAT 隐藏数据校验码`,
          `Preserved ${preservedIdat} IDAT CRC(s) with hidden data`,
          `检测到异常 IDAT 校验码中隐藏了可读数据（${summaryZh}），为防止丢失隐藏信息，已跳过覆盖这 ${preservedIdat} 个 IDAT 块的 CRC-32。`,
          `Detected readable side-channel data in invalid IDAT CRCs (${summaryEn}); skipped overwriting ${preservedIdat} IDAT CRC-32 value(s) to preserve hidden data.`
        )
      );
    }
  } else {
    const fixedCrcs = current.recalcAllCrcs();
    if (fixedCrcs > 0) {
      actions.push(
        makeAction(
          `修复 ${fixedCrcs} 个数据块 CRC-32`,
          `Recalculated ${fixedCrcs} chunk CRC-32 checksum(s)`,
          `已重新计算并写入 ${fixedCrcs} 个数据块的正确 IEEE CRC-32 校验值。`,
          `Recomputed valid IEEE CRC-32 checksums for ${fixedCrcs} chunk(s).`
        )
      );
    }
  }

  // Step 8: Engine H — Extract any hidden embedded trailing PNGs.
  const embeddedPngs = extractEmbeddedPngs(current);

  // Step 9: Final spec validation.
  const remainingErrors = validateDocument(current).filter(
    (i) => i.severity === VALIDATION_SEVERITY.error
  ).length;

  return {
    repairedDoc: current,
    actions,
    diagnosis,
    dimensionCandidates,
    embeddedPngs,
    salvageReport,
    preservedSideChannel,
    remainingErrors,
  };
}
