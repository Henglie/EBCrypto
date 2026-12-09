/**
 * Pure ES Module APNG parser, spec-compliant frame compositor, frame editor & reorderer,
 * header-only APNG forensics engine (flash-frame, delay ASCII/UTF-8/binary/Morse, offset
 * scatter detection), and high-contrast 2D offset scatter plot renderer.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc } from "./zlibCodec.js";
import {
  COLOR_TYPE,
  LovelyPngError,
  chunkTypeToBytes,
  cloneRgbaBuffer,
  createRgbaBuffer,
  getPixel,
  isValidBitDepth,
  parseIhdrBytes,
  setPixel,
} from "./types.js";
import { decodeIdatStream } from "./decoder.js";

const MAX_APNG_CANVAS_PIXELS = 64_000_000;
const MAX_APNG_TOTAL_RGBA_BYTES = 512 * 1024 * 1024;
const MAX_MANUAL_PLOT_DIM = 4096;

// ---------------------------------------------------------------------------
// APNG Enums & Bilingual Labels
// ---------------------------------------------------------------------------

export const APNG_DISPOSE_OP = Object.freeze({
  NONE: 0,
  BACKGROUND: 1,
  PREVIOUS: 2,
});

export const APNG_DISPOSE_OP_INFO = Object.freeze({
  0: Object.freeze({
    code: 0,
    key: "none",
    labelEn: "None",
    labelZh: "保留 (None)",
  }),
  1: Object.freeze({
    code: 1,
    key: "background",
    labelEn: "Background",
    labelZh: "清为透明 (Background)",
  }),
  2: Object.freeze({
    code: 2,
    key: "previous",
    labelEn: "Previous",
    labelZh: "恢复上帧 (Previous)",
  }),
});

export function getApngDisposeOpInfo(op) {
  const code = normalizeDisposeOp(op, false);
  return code !== null ? APNG_DISPOSE_OP_INFO[code] : null;
}

export const APNG_BLEND_OP = Object.freeze({
  SOURCE: 0,
  OVER: 1,
});

export const APNG_BLEND_OP_INFO = Object.freeze({
  0: Object.freeze({
    code: 0,
    key: "source",
    labelEn: "Source (Replace)",
    labelZh: "直接覆盖 (Source)",
  }),
  1: Object.freeze({
    code: 1,
    key: "over",
    labelEn: "Over (Alpha Blend)",
    labelZh: "透明叠加 (Over)",
  }),
});

export function getApngBlendOpInfo(op) {
  const code = normalizeBlendOp(op, false);
  return code !== null ? APNG_BLEND_OP_INFO[code] : null;
}

function normalizeDisposeOp(op, strict = true) {
  if (typeof op === "number" && (op === 0 || op === 1 || op === 2)) return op;
  if (typeof op === "string") {
    const k = op.trim().toLowerCase();
    if (k === "none" || k === "0") return 0;
    if (k === "background" || k === "1") return 1;
    if (k === "previous" || k === "2") return 2;
  }
  if (op && typeof op === "object" && typeof op.code === "number") {
    return normalizeDisposeOp(op.code, strict);
  }
  if (strict) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `Invalid APNG disposeOp: ${String(op)} (expected 0=None, 1=Background, or 2=Previous)`
    );
  }
  return null;
}

function normalizeBlendOp(op, strict = true) {
  if (typeof op === "number" && (op === 0 || op === 1)) return op;
  if (typeof op === "string") {
    const k = op.trim().toLowerCase();
    if (k === "source" || k === "0") return 0;
    if (k === "over" || k === "1") return 1;
  }
  if (op && typeof op === "object" && typeof op.code === "number") {
    return normalizeBlendOp(op.code, strict);
  }
  if (strict) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `Invalid APNG blendOp: ${String(op)} (expected 0=Source or 1=Over)`
    );
  }
  return null;
}

// ---------------------------------------------------------------------------
// Binary Helpers
// ---------------------------------------------------------------------------

function readU16Be(buf, off) {
  return (buf[off] << 8) | buf[off + 1];
}

function readU32Be(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

function writeU16Be(buf, off, val) {
  const v = val & 0xffff;
  buf[off] = (v >>> 8) & 0xff;
  buf[off + 1] = v & 0xff;
}

function writeU32Be(buf, off, val) {
  const v = val >>> 0;
  buf[off] = (v >>> 24) & 0xff;
  buf[off + 1] = (v >>> 16) & 0xff;
  buf[off + 2] = (v >>> 8) & 0xff;
  buf[off + 3] = v & 0xff;
}

function concatBytes(slices) {
  let total = 0;
  for (const s of slices) total += s.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const s of slices) {
    out.set(s, off);
    off += s.length;
  }
  return out;
}

/**
 * Returns the frame display duration in milliseconds per the APNG specification
 * (a zero denominator is treated as 100, i.e., hundredths of a second).
 */
export function computeFrameDelayMs(delayNum, delayDen) {
  if (delayNum === 0) return 0;
  const den = delayDen === 0 ? 100 : delayDen;
  return Math.floor((delayNum * 1000 + Math.floor(den / 2)) / den);
}

// ---------------------------------------------------------------------------
// APNG Parsing
// ---------------------------------------------------------------------------

function parseFctlChunk(chunk, frameIndex, usesIdat) {
  const d = chunk.data;
  if (d.length !== 26) return null;

  const seqNumber = readU32Be(d, 0);
  const width = readU32Be(d, 4);
  const height = readU32Be(d, 8);
  const xOffset = readU32Be(d, 12);
  const yOffset = readU32Be(d, 16);
  const delayNum = readU16Be(d, 20);
  const delayDen = readU16Be(d, 22);
  const disposeOp = d[24] <= 2 ? d[24] : APNG_DISPOSE_OP.NONE;
  const blendOp = d[25] <= 1 ? d[25] : APNG_BLEND_OP.SOURCE;

  return {
    frameIndex,
    fctlChunkId: chunk.id,
    seqNumber,
    width,
    height,
    xOffset,
    yOffset,
    delayNum,
    delayDen,
    delayMs: computeFrameDelayMs(delayNum, delayDen),
    disposeOp,
    blendOp,
    isDefaultImage: usesIdat,
    usesIdat,
    dataChunkIds: [],
    payloadBytes: 0,
  };
}

/**
 * Parses APNG animation headers (`acTL`) and frame chunk mappings (`fcTL` + `IDAT`/`fdAT`)
 * from a `PngDocument`. Returns `null` if the document is not an APNG (missing valid 8-byte `acTL`).
 */
export function parseApngInfo(doc) {
  const actl = doc.firstChunk("acTL");
  if (!actl || actl.data.length !== 8) return null;

  const numFrames = readU32Be(actl.data, 0);
  const numPlays = readU32Be(actl.data, 4);

  let firstIdatIdx = -1;
  let firstFctlIdx = -1;
  for (let i = 0; i < doc.chunks.length; i++) {
    const t = doc.chunks[i].type;
    if (t === "IDAT" && firstIdatIdx < 0) firstIdatIdx = i;
    if (t === "fcTL" && firstFctlIdx < 0) firstFctlIdx = i;
  }

  const defaultImageIsFrame0 =
    firstFctlIdx >= 0 && firstIdatIdx >= 0 && firstFctlIdx < firstIdatIdx;

  const frames = [];
  let seenIdat = false;

  for (const chunk of doc.chunks) {
    if (chunk.type === "fcTL") {
      const usesIdat = !seenIdat && defaultImageIsFrame0 && frames.length === 0;
      const info = parseFctlChunk(chunk, frames.length, usesIdat);
      if (info) frames.push(info);
    } else if (chunk.type === "IDAT") {
      seenIdat = true;
      if (frames.length > 0) {
        const last = frames[frames.length - 1];
        if (last.usesIdat) {
          last.dataChunkIds.push(chunk.id);
          last.payloadBytes += chunk.data.length;
        }
      }
    } else if (chunk.type === "fdAT") {
      if (frames.length > 0) {
        const last = frames[frames.length - 1];
        if (!last.usesIdat) {
          last.dataChunkIds.push(chunk.id);
          last.payloadBytes += Math.max(0, chunk.data.length - 4);
        }
      }
    }
  }

  return {
    numFrames,
    numPlays,
    defaultImageIsFrame0,
    frames,
  };
}

// ---------------------------------------------------------------------------
// Full APNG Frame Compositor
// ---------------------------------------------------------------------------

function blendOver(src, dst) {
  const sa = src[3];
  if (sa === 255) return src;
  if (sa === 0) return dst;
  const da = dst[3];
  if (da === 0) return src;

  const saF = sa / 255;
  const daF = da / 255;
  const invSa = 1 - saF;
  const outA = saF + daF * invSa;
  if (outA <= 0) return [0, 0, 0, 0];

  const r = Math.min(255, Math.max(0, Math.round((src[0] * saF + dst[0] * daF * invSa) / outA)));
  const g = Math.min(255, Math.max(0, Math.round((src[1] * saF + dst[1] * daF * invSa) / outA)));
  const b = Math.min(255, Math.max(0, Math.round((src[2] * saF + dst[2] * daF * invSa) / outA)));
  const a = Math.min(255, Math.max(0, Math.round(outA * 255)));
  return [r, g, b, a];
}

function clearRect(canvas, xOff, yOff, width, height) {
  const cw = canvas.width;
  const ch = canvas.height;
  const xStart = Math.min(xOff, cw);
  const yStart = Math.min(yOff, ch);
  const xEnd = Math.min(xOff + width, cw);
  const yEnd = Math.min(yOff + height, ch);
  const data = canvas.data;
  for (let y = yStart; y < yEnd; y++) {
    let off = (y * cw + xStart) * 4;
    for (let x = xStart; x < xEnd; x++) {
      data[off] = 0;
      data[off + 1] = 0;
      data[off + 2] = 0;
      data[off + 3] = 0;
      off += 4;
    }
  }
}

/**
 * Decodes and composites every APNG frame onto the `IHDR` canvas, honoring
 * sub-frame `(xOffset, yOffset)`, `APNG_BLEND_OP` (`SOURCE` / `OVER`), and
 * `APNG_DISPOSE_OP` (`NONE` / `BACKGROUND` / `PREVIOUS`).
 *
 * @returns {Array<{ image: { width: number, height: number, data: Uint8ClampedArray }, delayMs: number, info: object }>}
 */
export function decodeApngFrames(doc) {
  const ihdrChunk = doc.firstChunk("IHDR");
  if (!ihdrChunk) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }
  const ihdr = parseIhdrBytes(ihdrChunk.data);

  if (ihdr.width === 0 || ihdr.height === 0) {
    throw new LovelyPngError(
      "INVALID_IHDR",
      `Dimensions must be non-zero, got ${ihdr.width}x${ihdr.height}`
    );
  }
  const canvasPixels = ihdr.width * ihdr.height;
  if (canvasPixels > MAX_APNG_CANVAS_PIXELS) {
    throw new LovelyPngError(
      "IMAGE_TOO_LARGE",
      `APNG canvas dimensions ${ihdr.width}x${ihdr.height} exceed safety limit`
    );
  }
  if (!isValidBitDepth(ihdr.colorType, ihdr.bitDepth)) {
    throw new LovelyPngError(
      "INVALID_IHDR",
      `Unsupported bit depth ${ihdr.bitDepth} for color type ${ihdr.colorType}`
    );
  }
  if (ihdr.compression !== 0 || ihdr.filter !== 0 || ihdr.interlace > 1) {
    throw new LovelyPngError(
      "INVALID_IHDR",
      `Unsupported IHDR flags (compression=${ihdr.compression}, filter=${ihdr.filter}, interlace=${ihdr.interlace})`
    );
  }

  const anim = parseApngInfo(doc);
  if (!anim) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      "Document does not contain a valid APNG acTL chunk"
    );
  }
  if (anim.frames.length === 0) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "APNG contains no valid fcTL frames");
  }

  const totalRgbaBytes = canvasPixels * 4 * anim.frames.length;
  if (totalRgbaBytes > MAX_APNG_TOTAL_RGBA_BYTES) {
    throw new LovelyPngError(
      "IMAGE_TOO_LARGE",
      `Decoded APNG frame buffer (${totalRgbaBytes} bytes) exceeds safety limit`
    );
  }

  let paletteRgb = null;
  const plte = doc.firstChunk("PLTE");
  if (plte) {
    const count = Math.floor(plte.data.length / 3);
    paletteRgb = new Array(count);
    for (let i = 0; i < count; i++) {
      paletteRgb[i] = [plte.data[i * 3], plte.data[i * 3 + 1], plte.data[i * 3 + 2]];
    }
  }
  if (ihdr.colorType === COLOR_TYPE.INDEXED && (!paletteRgb || paletteRgb.length === 0)) {
    throw new LovelyPngError("MISSING_PLTE", "Indexed-color APNG requires a PLTE palette chunk");
  }

  const trnsChunk = doc.firstChunk("tRNS");
  const trnsRaw = trnsChunk ? trnsChunk.data : null;

  let canvas = createRgbaBuffer(ihdr.width, ihdr.height);
  const output = [];

  for (let idx = 0; idx < anim.frames.length; idx++) {
    const frame = anim.frames[idx];
    if (frame.width === 0 || frame.height === 0) {
      throw new LovelyPngError(
        "INVALID_CHUNK_DATA",
        `APNG frame ${frame.frameIndex} has zero dimension (${frame.width}x${frame.height})`
      );
    }
    if (frame.width * frame.height > MAX_APNG_CANVAS_PIXELS) {
      throw new LovelyPngError(
        "IMAGE_TOO_LARGE",
        `APNG frame ${frame.frameIndex} dimensions ${frame.width}x${frame.height} exceed safety limit`
      );
    }

    const slices = [];
    for (const cid of frame.dataChunkIds) {
      const chunk = doc.chunkById(cid);
      if (!chunk) continue;
      if (frame.usesIdat) {
        slices.push(chunk.data);
      } else if (chunk.data.length > 4) {
        slices.push(chunk.data.subarray(4));
      }
    }
    const compressed = concatBytes(slices);
    if (compressed.length === 0) {
      throw new LovelyPngError(
        "INVALID_CHUNK_DATA",
        `APNG frame ${frame.frameIndex} has no pixel data chunks`
      );
    }

    const frameIhdr = { ...ihdr, width: frame.width, height: frame.height };
    const subRaw = decodeIdatStream(compressed, frameIhdr, {
      paletteRgb,
      trnsRaw,
      applyTrns: true,
      diagnosticPartial: false,
    });
    const subImg = subRaw.image;

    // Per APNG spec: if frame 0 specifies DisposeOp.PREVIOUS, treat as BACKGROUND
    const effectiveDispose =
      idx === 0 && frame.disposeOp === APNG_DISPOSE_OP.PREVIOUS
        ? APNG_DISPOSE_OP.BACKGROUND
        : frame.disposeOp;

    const prevSnapshot =
      effectiveDispose === APNG_DISPOSE_OP.PREVIOUS ? cloneRgbaBuffer(canvas) : null;

    const cw = canvas.width;
    const ch = canvas.height;
    for (let fy = 0; fy < subImg.height; fy++) {
      const cy = frame.yOffset + fy;
      if (cy >= ch) break;
      for (let fx = 0; fx < subImg.width; fx++) {
        const cx = frame.xOffset + fx;
        if (cx >= cw) break;
        const src = getPixel(subImg, fx, fy) || [0, 0, 0, 0];
        const outPx =
          frame.blendOp === APNG_BLEND_OP.OVER
            ? blendOver(src, getPixel(canvas, cx, cy) || [0, 0, 0, 0])
            : src;
        setPixel(canvas, cx, cy, outPx);
      }
    }

    output.push({
      image: cloneRgbaBuffer(canvas),
      delayMs: frame.delayMs,
      info: frame,
    });

    if (effectiveDispose === APNG_DISPOSE_OP.BACKGROUND) {
      clearRect(canvas, frame.xOffset, frame.yOffset, frame.width, frame.height);
    } else if (effectiveDispose === APNG_DISPOSE_OP.PREVIOUS && prevSnapshot) {
      canvas = prevSnapshot;
    }
  }

  return output;
}

// ---------------------------------------------------------------------------
// APNG Editing & Frame Reordering APIs
// ---------------------------------------------------------------------------

/**
 * Updates `delayNum` and `delayDen` in the `fcTL` chunk of `frameIdx` and recalculates CRC.
 */
export function updateFrameDelay(doc, frameIdx, delayNum, delayDen) {
  const anim = parseApngInfo(doc);
  if (!anim) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Document is not an APNG (missing acTL)");
  }
  if (!Number.isInteger(frameIdx) || frameIdx < 0 || frameIdx >= anim.frames.length) {
    throw new LovelyPngError(
      "INDEX_OUT_OF_BOUNDS",
      `APNG frame index ${frameIdx} out of bounds for ${anim.frames.length} frames`
    );
  }
  const fctlId = anim.frames[frameIdx].fctlChunkId;
  const chunk = doc.chunkById(fctlId);
  if (!chunk) {
    throw new LovelyPngError("CHUNK_NOT_FOUND", `fcTL chunk #${fctlId} not found`);
  }
  if (chunk.data.length !== 26) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `fcTL chunk must be 26 bytes, got ${chunk.data.length}`
    );
  }
  const num = Math.max(0, Math.min(0xffff, Math.floor(Number(delayNum) || 0)));
  const den = Math.max(0, Math.min(0xffff, Math.floor(Number(delayDen) || 0)));
  writeU16Be(chunk.data, 20, num);
  writeU16Be(chunk.data, 22, den);
  doc.recalcChunkCrc(fctlId);
  return doc;
}

/**
 * Updates `disposeOp` and `blendOp` in the `fcTL` chunk of `frameIdx` and recalculates CRC.
 */
export function updateFrameOps(doc, frameIdx, disposeOp, blendOp) {
  const anim = parseApngInfo(doc);
  if (!anim) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Document is not an APNG (missing acTL)");
  }
  if (!Number.isInteger(frameIdx) || frameIdx < 0 || frameIdx >= anim.frames.length) {
    throw new LovelyPngError(
      "INDEX_OUT_OF_BOUNDS",
      `APNG frame index ${frameIdx} out of bounds for ${anim.frames.length} frames`
    );
  }
  const dOp = normalizeDisposeOp(disposeOp, true);
  const bOp = normalizeBlendOp(blendOp, true);

  const fctlId = anim.frames[frameIdx].fctlChunkId;
  const chunk = doc.chunkById(fctlId);
  if (!chunk) {
    throw new LovelyPngError("CHUNK_NOT_FOUND", `fcTL chunk #${fctlId} not found`);
  }
  if (chunk.data.length !== 26) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `fcTL chunk must be 26 bytes, got ${chunk.data.length}`
    );
  }
  chunk.data[24] = dOp;
  chunk.data[25] = bOp;
  doc.recalcChunkCrc(fctlId);
  return doc;
}

/**
 * Updates `numPlays` (`0` = infinite loop) in the `acTL` chunk and recalculates CRC.
 */
export function updateLoopCount(doc, numPlays) {
  const actl = doc.firstChunk("acTL");
  if (!actl) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Document does not contain an acTL chunk");
  }
  if (actl.data.length !== 8) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `acTL chunk must be 8 bytes, got ${actl.data.length}`
    );
  }
  const plays = Math.max(0, Math.min(0xffffffff, Math.floor(Number(numPlays) || 0))) >>> 0;
  writeU32Be(actl.data, 4, plays);
  doc.recalcChunkCrc(actl.id);
  return doc;
}

/**
 * Moves APNG frame `fromFrameIdx` to position `toFrameIdx`, converting `IDAT` <-> `fdAT`
 * whenever frame 0 changes, stripping/prepending the 4-byte `fdAT` sequence prefix,
 * renumbering all `fcTL`/`fdAT` sequence numbers sequentially (`0, 1, 2, ...`),
 * preserving pre-IDAT chunks, and recalculating all affected chunk CRCs.
 */
export function reorderApngFrames(doc, fromFrameIdx, toFrameIdx) {
  const ihdrChunk = doc.firstChunk("IHDR");
  if (!ihdrChunk) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }
  const ihdr = parseIhdrBytes(ihdrChunk.data);

  const anim = parseApngInfo(doc);
  if (!anim) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Document is not an APNG (missing acTL)");
  }
  const frameCount = anim.frames.length;
  if (!Number.isInteger(fromFrameIdx) || fromFrameIdx < 0 || fromFrameIdx >= frameCount) {
    throw new LovelyPngError(
      "INDEX_OUT_OF_BOUNDS",
      `APNG fromFrameIdx ${fromFrameIdx} out of bounds for ${frameCount} frames`
    );
  }
  if (!Number.isInteger(toFrameIdx) || toFrameIdx < 0 || toFrameIdx >= frameCount) {
    throw new LovelyPngError(
      "INDEX_OUT_OF_BOUNDS",
      `APNG toFrameIdx ${toFrameIdx} out of bounds for ${frameCount} frames`
    );
  }
  if (fromFrameIdx === toFrameIdx) return doc;

  const extracted = [];
  const removedIds = new Set();

  for (const frame of anim.frames) {
    const fctl = doc.chunkById(frame.fctlChunkId);
    if (!fctl) {
      throw new LovelyPngError("CHUNK_NOT_FOUND", `fcTL chunk #${frame.fctlChunkId} not found`);
    }
    removedIds.add(fctl.id);

    const payloads = [];
    for (const cid of frame.dataChunkIds) {
      const dc = doc.chunkById(cid);
      if (!dc) {
        throw new LovelyPngError("CHUNK_NOT_FOUND", `APNG data chunk #${cid} not found`);
      }
      const raw = frame.usesIdat
        ? new Uint8Array(dc.data)
        : dc.data.length >= 4
          ? new Uint8Array(dc.data.subarray(4))
          : new Uint8Array(0);
      payloads.push({ id: cid, raw });
      removedIds.add(cid);
    }

    extracted.push({
      fctlId: fctl.id,
      fctlData: new Uint8Array(fctl.data),
      width: frame.width,
      height: frame.height,
      xOffset: frame.xOffset,
      yOffset: frame.yOffset,
      payloads,
    });
  }

  const [moved] = extracted.splice(fromFrameIdx, 1);
  extracted.splice(toFrameIdx, 0, moved);

  const newF0 = extracted[0];
  const newF0FullCanvas =
    newF0.width === ihdr.width &&
    newF0.height === ihdr.height &&
    newF0.xOffset === 0 &&
    newF0.yOffset === 0;
  const emitFrame0AsIdat = anim.defaultImageIsFrame0 && newF0FullCanvas;

  // If the new frame 0 is a sub-rect, keep the original IDAT chunks intact as a static fallback
  // and emit all animation frames as fcTL + fdAT after IDAT.
  if (anim.defaultImageIsFrame0 && !emitFrame0AsIdat) {
    for (const cid of anim.frames[0].dataChunkIds) {
      removedIds.delete(cid);
    }
    for (const frame of extracted) {
      for (const p of frame.payloads) {
        if (!removedIds.has(p.id)) {
          p.id = doc.allocChunkId();
        }
      }
    }
  }

  let survivingBeforeAnchor = 0;
  let anchorFound = false;
  if (emitFrame0AsIdat) {
    // Anchor at the first IDAT so legal pre-IDAT chunks (e.g. pHYs placed between fcTL#0 and IDAT)
    // remain strictly before fcTL#0 + IDAT.
    for (const c of doc.chunks) {
      if (c.type === "IDAT") {
        anchorFound = true;
        break;
      }
      if (!removedIds.has(c.id)) survivingBeforeAnchor++;
    }
  } else {
    let lastIdatPos = -1;
    let idx = 0;
    for (const c of doc.chunks) {
      if (!removedIds.has(c.id)) {
        if (c.type === "IDAT") lastIdatPos = idx;
        idx++;
      }
    }
    if (lastIdatPos >= 0) {
      survivingBeforeAnchor = lastIdatPos + 1;
      anchorFound = true;
    }
  }

  const remaining = doc.chunks.filter((c) => !removedIds.has(c.id));
  let insertIdx;
  if (anchorFound) {
    insertIdx = Math.min(survivingBeforeAnchor, remaining.length);
  } else {
    const iendPos = remaining.findIndex((c) => c.type === "IEND");
    insertIdx = iendPos >= 0 ? iendPos : remaining.length;
  }

  const fctlTypeBytes = chunkTypeToBytes("fcTL");
  const idatTypeBytes = chunkTypeToBytes("IDAT");
  const fdatTypeBytes = chunkTypeToBytes("fdAT");

  const rebuiltChunks = [];
  let seq = 0;

  for (let idx = 0; idx < extracted.length; idx++) {
    const frame = extracted[idx];
    const fctlData = new Uint8Array(frame.fctlData);
    if (fctlData.length >= 4) {
      writeU32Be(fctlData, 0, seq);
    }
    seq = (seq + 1) >>> 0;

    rebuiltChunks.push({
      id: frame.fctlId,
      type: "fcTL",
      typeBytes: new Uint8Array(fctlTypeBytes),
      data: fctlData,
      crc: computeChunkCrc(fctlTypeBytes, fctlData),
      crcValid: true,
      originalOffset: 0,
      muted: false,
    });

    const useIdat = idx === 0 && emitFrame0AsIdat;
    for (const { id: cid, raw } of frame.payloads) {
      if (useIdat) {
        const data = new Uint8Array(raw);
        rebuiltChunks.push({
          id: cid,
          type: "IDAT",
          typeBytes: new Uint8Array(idatTypeBytes),
          data,
          crc: computeChunkCrc(idatTypeBytes, data),
          crcValid: true,
          originalOffset: 0,
          muted: false,
        });
      } else {
        const fdatData = new Uint8Array(4 + raw.length);
        writeU32Be(fdatData, 0, seq);
        fdatData.set(raw, 4);
        seq = (seq + 1) >>> 0;
        rebuiltChunks.push({
          id: cid,
          type: "fdAT",
          typeBytes: new Uint8Array(fdatTypeBytes),
          data: fdatData,
          crc: computeChunkCrc(fdatTypeBytes, fdatData),
          crcValid: true,
          originalOffset: 0,
          muted: false,
        });
      }
    }
  }

  remaining.splice(insertIdx, 0, ...rebuiltChunks);
  doc.chunks = remaining;
  return doc;
}

// ---------------------------------------------------------------------------
// APNG Forensics Suite (Header-Only, Zero Zlib Inflation)
// ---------------------------------------------------------------------------

function gcd(a, b) {
  let x = a;
  let y = b;
  while (y !== 0) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x || 1;
}

function canonicalDelayRatio(num, den) {
  const effDen = den === 0 ? 100 : den;
  if (num === 0) return [0, 1];
  const g = gcd(num, effDen);
  return [num / g, effDen / g];
}

function ratioKey(r) {
  return `${r[0]}/${r[1]}`;
}

function cmpDelayRatio(a, b) {
  const lhs = a[0] * b[1];
  const rhs = b[0] * a[1];
  return lhs < rhs ? -1 : lhs > rhs ? 1 : 0;
}

function containsFlagMarker(str) {
  const lower = str.toLowerCase();
  return (
    lower.includes("ctfshow{") ||
    lower.includes("flag{") ||
    lower.includes("ctf{") ||
    lower.includes("ctfshow") ||
    lower.includes("flag")
  );
}

function isPrintableAsciiByte(b) {
  return (b >= 0x20 && b <= 0x7e) || b === 0x0a || b === 0x0d || b === 0x09;
}

function isMeaningfulAsciiByte(b) {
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

function tryDecodeStrictUtf8(bytes) {
  if (typeof TextDecoder !== "undefined") {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return null;
    }
  }
  // Pure JS strict RFC 3629 UTF-8 decoder fallback
  let out = "";
  let i = 0;
  const n = bytes.length;
  while (i < n) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      if (i >= n) return null;
      const b1 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
      if (cp < 0x80) return null;
      out += String.fromCharCode(cp);
    } else if ((b0 & 0xf0) === 0xe0) {
      if (i + 1 >= n) return null;
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) return null;
      out += String.fromCharCode(cp);
    } else if ((b0 & 0xf8) === 0xf0) {
      if (i + 2 >= n) return null;
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) return null;
      const cp =
        ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      if (cp < 0x10000 || cp > 0x10ffff) return null;
      out += String.fromCodePoint(cp);
    } else {
      return null;
    }
  }
  return out;
}

const UNICODE_ALNUM_RE = /^[\p{L}\p{N}]$/u;

function isControlChar(ch) {
  const cp = ch.codePointAt(0);
  return cp < 0x20 || (cp >= 0x7f && cp <= 0x9f);
}

function tryDecodeDelayText(values) {
  if (values.length < 8) return null;

  const freqs = new Map();
  let maxFreq = 0;
  for (const v of values) {
    const next = (freqs.get(v) || 0) + 1;
    freqs.set(v, next);
    if (next > maxFreq) maxFreq = next;
  }
  // Reject constant or 2-3 value normal animations (e.g., uniform 90ms='Z' or 100ms='d')
  if (freqs.size < 4) return null;

  // Path 1: All values fit in u8 and form valid UTF-8 (handles ASCII and multibyte UTF-8 like CJK+flag)
  let allU8 = true;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > 255) {
      allU8 = false;
      break;
    }
  }
  if (allU8) {
    let trimmedLen = values.length;
    while (trimmedLen > 0 && values[trimmedLen - 1] === 0) trimmedLen--;
    if (trimmedLen >= 4) {
      const bytes = new Uint8Array(trimmedLen);
      for (let i = 0; i < trimmedLen; i++) bytes[i] = values[i];
      const text = tryDecodeStrictUtf8(bytes);
      if (text !== null) {
        let totalChars = 0;
        let printableChars = 0;
        let meaningfulChars = 0;
        for (const ch of text) {
          totalChars++;
          if (!isControlChar(ch) || ch === "\n" || ch === "\r" || ch === "\t") {
            printableChars++;
          }
          if (
            UNICODE_ALNUM_RE.test(ch) ||
            ch === "{" ||
            ch === "}" ||
            ch === "_" ||
            ch === "-" ||
            ch === " "
          ) {
            meaningfulChars++;
          }
        }
        const hasFlag = containsFlagMarker(text);
        if (
          totalChars >= 4 &&
          printableChars * 4 >= totalChars * 3 &&
          (hasFlag || (meaningfulChars * 2 >= totalChars && maxFreq * 5 < values.length * 4))
        ) {
          return text;
        }
      }
    }
  }

  // Path 2: Mixed/lossy printable ASCII extraction (e.g., a few >255 values mixed with ASCII)
  let printableCount = 0;
  let meaningfulCount = 0;
  let extracted = "";
  for (const v of values) {
    if (v <= 0x7e && isPrintableAsciiByte(v)) {
      printableCount++;
      if (isMeaningfulAsciiByte(v)) meaningfulCount++;
      extracted += String.fromCharCode(v);
    }
  }
  if (extracted.length < 8) return null;

  const hasFlag = containsFlagMarker(extracted);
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

const MORSE_TABLE = Object.freeze({
  ".-": "A",
  "-...": "B",
  "-.-.": "C",
  "-..": "D",
  ".": "E",
  "..-.": "F",
  "--.": "G",
  "....": "H",
  "..": "I",
  ".---": "J",
  "-.-": "K",
  ".-..": "L",
  "--": "M",
  "-.": "N",
  "---": "O",
  ".--.": "P",
  "--.-": "Q",
  ".-.": "R",
  "...": "S",
  "-": "T",
  "..-": "U",
  "...-": "V",
  ".--": "W",
  "-..-": "X",
  "-.--": "Y",
  "--..": "Z",
  "-----": "0",
  ".----": "1",
  "..---": "2",
  "...--": "3",
  "....-": "4",
  ".....": "5",
  "-....": "6",
  "--...": "7",
  "---..": "8",
  "----.": "9",
  "..--.-": "_",
  "-....-": "-",
});

function tryDecodeDelayBinaryOrMorse(frames) {
  const ratios = frames.map((f) => canonicalDelayRatio(f.delayNum, f.delayDen));
  const distinctMap = new Map();
  for (const r of ratios) {
    const k = ratioKey(r);
    if (!distinctMap.has(k)) distinctMap.set(k, r);
  }
  const distinct = Array.from(distinctMap.values()).sort(cmpDelayRatio);

  // 2-value binary ASCII (MSB-first, both polarities)
  if (distinct.length === 2 && frames.length >= 16) {
    const lowKey = ratioKey(distinct[0]);
    const highKey = ratioKey(distinct[1]);

    let bestScore = -Infinity;
    let bestText = null;
    const offsets = frames.length >= 17 ? [0, 1] : [0];

    for (const start of offsets) {
      if (start > 0 && bestText !== null) break;
      for (const highIsOne of [true, false]) {
        const usable = Math.floor((ratios.length - start) / 8);
        const bytes = [];
        for (let bIdx = 0; bIdx < usable; bIdx++) {
          let byte = 0;
          const base = start + bIdx * 8;
          for (let bitIdx = 0; bitIdx < 8; bitIdx++) {
            const rk = ratioKey(ratios[base + bitIdx]);
            const bit = highIsOne ? (rk === highKey ? 1 : 0) : rk === lowKey ? 1 : 0;
            byte = (byte << 1) | bit;
          }
          bytes.push(byte);
        }

        while (bytes.length > 0 && bytes[bytes.length - 1] === 0) bytes.pop();
        if (bytes.length < 2) continue;
        if (!bytes.every(isPrintableAsciiByte)) continue;

        // Reject trivial alternating delays like [10,20,10,20,...] -> "UUUU"
        const distinctBytes = new Set(bytes);
        const minDistinct = bytes.length >= 4 ? 3 : 2;
        if (distinctBytes.size < minDistinct) continue;

        let text = "";
        let meaningful = 0;
        for (const b of bytes) {
          text += String.fromCharCode(b);
          if (isMeaningfulAsciiByte(b)) meaningful++;
        }

        const hasFlag = containsFlagMarker(text);
        if (!hasFlag && meaningful * 2 < bytes.length) continue;

        let score = meaningful * 2 + distinctBytes.size;
        if (hasFlag) score += 1000;
        if (start === 0) score += 5;
        if (score > bestScore) {
          bestScore = score;
          bestText = text;
        }
      }
    }

    if (bestText !== null) return bestText;
  }

  // 3-value Morse delay sequence (shortest='.', middle='-', longest=separator)
  if (distinct.length === 3 && frames.length >= 12) {
    const dotKey = ratioKey(distinct[0]);
    const dashKey = ratioKey(distinct[1]);
    let raw = "";
    for (const r of ratios) {
      const k = ratioKey(r);
      raw += k === dotKey ? "." : k === dashKey ? "-" : " ";
    }
    const tokens = raw.split(" ").filter((t) => t.length > 0);
    if (tokens.length >= 5 && tokens.some((t) => t.length >= 3)) {
      let decoded = "";
      let allValid = true;
      for (const tok of tokens) {
        const ch = MORSE_TABLE[tok];
        if (!ch) {
          allValid = false;
          break;
        }
        decoded += ch;
      }
      if (allValid && new Set(decoded).size >= 4) {
        return `Morse: ${decoded}`;
      }
    }
  }

  return null;
}

function detectOutlierFlashFrames(frames, medianDelayMs, hasDelayText, hasDelayBinary) {
  if (frames.length < 6 || medianDelayMs < 10 || hasDelayBinary) return [];

  const delayCounts = new Map();
  for (const frame of frames) {
    delayCounts.set(frame.delayMs, (delayCounts.get(frame.delayMs) || 0) + 1);
  }

  let modeDelayMs = medianDelayMs;
  let modeCount = 0;
  for (const [delay, count] of delayCounts.entries()) {
    if (count > modeCount || (count === modeCount && delay > modeDelayMs)) {
      modeCount = count;
      modeDelayMs = delay;
    }
  }

  const hasDominantMode = modeDelayMs >= 10 && modeCount * 5 >= frames.length * 3;
  if (hasDelayText && !hasDominantMode) return [];

  const halfMedian = Math.floor(medianDelayMs / 2);
  let baselineCount = 0;
  for (const f of frames) {
    if (f.delayMs >= halfMedian) baselineCount++;
  }
  if (baselineCount * 5 < frames.length * 3) return [];

  const ratioThreshold = Math.floor(medianDelayMs / 4);
  const outliers = [];
  for (const f of frames) {
    const d = f.delayMs;
    const isRatioOutlier = d <= ratioThreshold;
    const isFlashVsMode = hasDominantMode && d <= 5 && d * 2 < modeDelayMs;
    if (isRatioOutlier || isFlashVsMode) {
      outliers.push({
        frameIndex: f.frameIndex,
        delayMs: d,
        delayNum: f.delayNum,
        delayDen: f.delayDen,
      });
    }
  }

  // Flash frames must be a minority of the animation (<= 1/3 of all frames)
  if (outliers.length === 0 || outliers.length * 3 > frames.length) return [];
  return outliers;
}

/**
 * Runs fast, header-only APNG forensic checks across all `fcTL` chunks without inflating pixel data:
 * 1. Outlier flash-frame detection (rare ultra-short frames hidden inside a normal animation).
 * 2. `delayNum` / `delayDen` UTF-8 & printable ASCII steganography extraction.
 * 3. 2-value binary ASCII and 3-value Morse delay pattern detection.
 * 4. Varying `(xOffset, yOffset)` coordinate scatter detection (`>= 12` distinct points).
 *
 * Returns `null` if the document is not an APNG or contains no valid `fcTL` frames.
 */
export function analyzeApngForensics(doc) {
  const anim = parseApngInfo(doc);
  if (!anim || anim.frames.length === 0) return null;

  const frames = anim.frames;
  const frameCount = frames.length;
  const sortedDelays = frames.map((f) => f.delayMs).sort((a, b) => a - b);
  const mid = Math.floor(sortedDelays.length / 2);
  const medianDelayMs =
    sortedDelays.length % 2 === 1
      ? sortedDelays[mid]
      : Math.floor((sortedDelays[mid - 1] + sortedDelays[mid]) / 2);

  const delayNums = frames.map((f) => f.delayNum);
  const delayDens = frames.map((f) => f.delayDen);
  const decodedDelayNumAscii =
    tryDecodeDelayText(delayNums) || tryDecodeDelayText(delayDens);

  const delayBinaryHint = tryDecodeDelayBinaryOrMorse(frames);

  const outlierFlashFrames = detectOutlierFlashFrames(
    frames,
    medianDelayMs,
    decodedDelayNumAscii !== null,
    delayBinaryHint !== null
  );

  const offsetPoints = new Array(frameCount);
  const distinctOffsets = new Set();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < frameCount; i++) {
    const x = frames[i].xOffset;
    const y = frames[i].yOffset;
    offsetPoints[i] = [x, y];
    distinctOffsets.add(`${x},${y}`);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  const hasVaryingOffsets = distinctOffsets.size >= 12;
  const offsetBounds = { minX, minY, maxX, maxY };
  const hasAnyFinding =
    outlierFlashFrames.length > 0 ||
    decodedDelayNumAscii !== null ||
    delayBinaryHint !== null ||
    hasVaryingOffsets;

  return {
    frameCount,
    medianDelayMs,
    outlierFlashFrames,
    decodedDelayNumAscii,
    delayBinaryHint,
    hasVaryingOffsets,
    offsetPoints,
    offsetBounds,
    hasAnyFinding,
  };
}

// ---------------------------------------------------------------------------
// 2D APNG Frame Offset Scatter Plot Renderer
// ---------------------------------------------------------------------------

const PLOT_BG = [0x0f, 0x14, 0x20, 0xff]; // #0F1420 dark slate
const PLOT_GRID = [0x1b, 0x24, 0x38, 0xff]; // subtle coordinate grid
const PLOT_AXIS = [0x33, 0x46, 0x68, 0xff]; // coordinate axes & border
const PLOT_HALO = [0x38, 0xbd, 0xf8, 0xff]; // #38BDF8 luminous sky-cyan halo
const PLOT_CORE = [0xff, 0xff, 0xff, 0xff]; // #FFFFFF crisp white core

function fillSolidRgba(width, height, color) {
  const buf = createRgbaBuffer(width, height);
  const data = buf.data;
  const r = color[0];
  const g = color[1];
  const b = color[2];
  const a = color[3];
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return buf;
}

function drawPlotGridAndAxes(buf, left, top, right, bottom) {
  if (right - left < 8 || bottom - top < 8) return;

  // Interior coordinate grid (8 vertical x 6 horizontal divisions)
  const vDivs = 8;
  const hDivs = 6;
  for (let i = 1; i < vDivs; i++) {
    const x = Math.round(left + ((right - left) * i) / vDivs);
    for (let y = top; y <= bottom; y++) {
      setPixel(buf, x, y, PLOT_GRID);
    }
  }
  for (let j = 1; j < hDivs; j++) {
    const y = Math.round(top + ((bottom - top) * j) / hDivs);
    for (let x = left; x <= right; x++) {
      setPixel(buf, x, y, PLOT_GRID);
    }
  }

  // Axis frame & ticks
  for (let x = left; x <= right; x++) {
    setPixel(buf, x, top, PLOT_AXIS);
    setPixel(buf, x, bottom, PLOT_AXIS);
  }
  for (let y = top; y <= bottom; y++) {
    setPixel(buf, left, y, PLOT_AXIS);
    setPixel(buf, right, y, PLOT_AXIS);
  }
  for (let i = 0; i <= vDivs; i++) {
    const x = Math.round(left + ((right - left) * i) / vDivs);
    for (let t = 1; t <= 4; t++) {
      setPixel(buf, x, bottom + t, PLOT_AXIS);
    }
  }
  for (let j = 0; j <= hDivs; j++) {
    const y = Math.round(top + ((bottom - top) * j) / hDivs);
    for (let t = 1; t <= 4; t++) {
      setPixel(buf, left - t, y, PLOT_AXIS);
    }
  }
}

function paintScatterPoints(buf, screenPts, use4x4) {
  const w = buf.width;
  const h = buf.height;

  // Pass 1: luminous sky-cyan outer square (3x3 or 4x4)
  const hMin = -1;
  const hMax = use4x4 ? 2 : 1;
  for (let i = 0; i < screenPts.length; i++) {
    const px = screenPts[i][0];
    const py = screenPts[i][1];
    for (let dy = hMin; dy <= hMax; dy++) {
      const y = py + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = hMin; dx <= hMax; dx++) {
        const x = px + dx;
        if (x >= 0 && x < w) setPixel(buf, x, y, PLOT_HALO);
      }
    }
  }

  // Pass 2: crisp bright white core (drawn after all halos so adjacent letters stay razor sharp)
  const cMax = use4x4 ? 1 : 0;
  for (let i = 0; i < screenPts.length; i++) {
    const px = screenPts[i][0];
    const py = screenPts[i][1];
    for (let dy = 0; dy <= cMax; dy++) {
      const y = py + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = 0; dx <= cMax; dx++) {
        const x = px + dx;
        if (x >= 0 && x < w) setPixel(buf, x, y, PLOT_CORE);
      }
    }
  }
}

function computePointsBounds(points) {
  if (!points || points.length === 0) return null;
  let minX = points[0][0];
  let minY = points[0][1];
  let maxX = minX;
  let maxY = minY;
  for (let i = 1; i < points.length; i++) {
    const x = points[i][0];
    const y = points[i][1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Renders a high-contrast 2D scatter plot of all APNG frame `(xOffset, yOffset)` coordinates
 * onto a dark slate (`#0F1420`) RGBA buffer with coordinate axes, subtle grid, sky-cyan halos,
 * and crisp white cores so coordinate-drawn text or QR patterns pop out immediately.
 *
 * Accepts either a `PngDocument` or an already computed `ApngForensicsReport`.
 *
 * @param {object} docOrReport `PngDocument` or `ApngForensicsReport`
 * @param {number} [width=512] Output image width in pixels
 * @param {number} [height=384] Output image height in pixels
 * @param {boolean | { autoZoom?: boolean, showGrid?: boolean }} [options]
 */
export function renderApngOffsetPlot(docOrReport, width = 512, height = 384, options = {}) {
  const autoZoom =
    typeof options === "boolean"
      ? options
      : options && options.autoZoom !== undefined
        ? Boolean(options.autoZoom)
        : true;
  const showGrid =
    options && typeof options === "object" && options.showGrid !== undefined
      ? Boolean(options.showGrid)
      : autoZoom;

  const outW =
    Number.isFinite(width) && width > 0
      ? Math.min(MAX_MANUAL_PLOT_DIM, Math.max(1, Math.floor(width)))
      : 512;
  const outH =
    Number.isFinite(height) && height > 0
      ? Math.min(MAX_MANUAL_PLOT_DIM, Math.max(1, Math.floor(height)))
      : 384;

  const report =
    docOrReport && Array.isArray(docOrReport.chunks)
      ? analyzeApngForensics(docOrReport)
      : docOrReport;

  const img = fillSolidRgba(outW, outH, PLOT_BG);

  const marginX = showGrid ? Math.min(24, Math.max(8, Math.floor(outW * 0.06))) : 0;
  const marginY = showGrid ? Math.min(24, Math.max(8, Math.floor(outH * 0.06))) : 0;
  if (showGrid) {
    drawPlotGridAndAxes(img, marginX, marginY, outW - 1 - marginX, outH - 1 - marginY);
  }

  const allPoints = report && Array.isArray(report.offsetPoints) ? report.offsetPoints : [];
  if (allPoints.length === 0) return img;

  if (!autoZoom) {
    const screenPts = [];
    for (let i = 0; i < allPoints.length; i++) {
      const x = allPoints[i][0];
      const y = allPoints[i][1];
      if (x < outW && y < outH) screenPts.push([x, y]);
    }
    paintScatterPoints(img, screenPts, false);
    return img;
  }

  const fullBounds = report.offsetBounds || computePointsBounds(allPoints);
  if (!fullBounds) return img;

  // If frame 0 sits at (0, 0) as the APNG default full-canvas frame while all subsequent sub-frames
  // form a tight remote cluster (< 1/3 of full bounding area), crop cleanly onto the cluster.
  let plotPoints = allPoints;
  let bounds = fullBounds;
  if (allPoints.length >= 12 && allPoints[0][0] === 0 && allPoints[0][1] === 0) {
    const subPts = allPoints.slice(1);
    const subBounds = computePointsBounds(subPts);
    if (subBounds) {
      const fullArea =
        (fullBounds.maxX - fullBounds.minX + 1) * (fullBounds.maxY - fullBounds.minY + 1);
      const subArea =
        (subBounds.maxX - subBounds.minX + 1) * (subBounds.maxY - subBounds.minY + 1);
      if (subArea > 0 && subArea * 3 < fullArea) {
        plotPoints = subPts;
        bounds = subBounds;
      }
    }
  }

  const innerPadX = marginX + Math.max(12, Math.floor(outW * 0.04));
  const innerPadY = marginY + Math.max(12, Math.floor(outH * 0.04));
  const usableW = Math.max(1, outW - innerPadX * 2);
  const usableH = Math.max(1, outH - innerPadY * 2);

  const dx = bounds.maxX - bounds.minX;
  const dy = bounds.maxY - bounds.minY;

  let rawScale;
  if (dx === 0 && dy === 0) {
    rawScale = 4;
  } else if (dx === 0) {
    rawScale = usableH / dy;
  } else if (dy === 0) {
    rawScale = usableW / dx;
  } else {
    rawScale = Math.min(usableW / dx, usableH / dy);
  }

  // Snap integer scales >= 2.0 to keep pixel-grid fonts razor sharp
  const scale = rawScale >= 2.0 ? Math.min(24, Math.floor(rawScale)) : Math.max(0.01, rawScale);
  const plotW = dx * scale;
  const plotH = dy * scale;
  const originX = (outW - plotW) * 0.5;
  const originY = (outH - plotH) * 0.5;

  const screenPts = new Array(plotPoints.length);
  for (let i = 0; i < plotPoints.length; i++) {
    const sx = Math.round(originX + (plotPoints[i][0] - bounds.minX) * scale);
    const sy = Math.round(originY + (plotPoints[i][1] - bounds.minY) * scale);
    screenPts[i] = [sx, sy];
  }

  paintScatterPoints(img, screenPts, scale >= 5.0);
  return img;
}
