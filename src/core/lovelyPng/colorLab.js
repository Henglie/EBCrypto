/**
 * PNG Palette (PLTE / tRNS) interactive editor, visual-lossless pixel-remapping
 * palette entry swapper (including sub-byte, Adam7, and Indexed APNG support),
 * color/physical chunk helpers (gAMA / sRGB / bKGD / pHYs / iCCP), and highlight masks.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc, zlibCompress } from "./zlibCodec.js";
import {
  COLOR_TYPE,
  LovelyPngError,
  filterBpp,
  isInterlaced,
  isValidBitDepth,
  parseIhdrBytes,
  scanlineByteLen,
} from "./types.js";
import { parseApngInfo } from "./apng.js";
import {
  filterScanlinesAdaptive,
  unfilterScanlines,
  zlibDecompress,
} from "./optimize.js";

const ADAM7_X_START = [0, 4, 0, 2, 0, 1, 0];
const ADAM7_X_STEP = [8, 8, 4, 4, 2, 2, 1];
const ADAM7_Y_START = [0, 0, 4, 0, 2, 0, 1];
const ADAM7_Y_STEP = [8, 8, 8, 4, 4, 2, 2];

// ---------------------------------------------------------------------------
// Internal Spec-Legal Chunk Placement & Byte Helpers
// ---------------------------------------------------------------------------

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

function normalizeRgbInput(rgb) {
  if (Array.isArray(rgb) || ArrayBuffer.isView(rgb)) {
    if (rgb.length < 3) {
      throw new LovelyPngError("INVALID_CHUNK_DATA", "RGB color must have at least 3 channels");
    }
    return [
      Math.max(0, Math.min(255, Math.round(Number(rgb[0]) || 0))),
      Math.max(0, Math.min(255, Math.round(Number(rgb[1]) || 0))),
      Math.max(0, Math.min(255, Math.round(Number(rgb[2]) || 0))),
    ];
  }
  if (rgb && typeof rgb === "object") {
    return [
      Math.max(0, Math.min(255, Math.round(Number(rgb.r) || 0))),
      Math.max(0, Math.min(255, Math.round(Number(rgb.g) || 0))),
      Math.max(0, Math.min(255, Math.round(Number(rgb.b) || 0))),
    ];
  }
  throw new LovelyPngError("INVALID_CHUNK_DATA", "Expected RGB array [r, g, b] or object { r, g, b }");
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
 * Spec-legal insertion index strictly after `IHDR` and strictly before `PLTE`,
 * `IDAT`, `fcTL`, and `IEND` (for `gAMA`, `sRGB`, `iCCP`, `cHRM`, `pHYs`).
 */
function prePlteInsertionIndex(doc) {
  const ihdrIdx = doc.chunks.findIndex((c) => c.type === "IHDR");
  const minAfterIhdr = ihdrIdx >= 0 ? ihdrIdx + 1 : 0;

  let limit = doc.chunks.length;
  for (let i = 0; i < doc.chunks.length; i++) {
    const t = doc.chunks[i].type;
    if (t === "PLTE" || t === "IDAT" || t === "fcTL" || t === "IEND") {
      limit = i;
      break;
    }
  }
  return Math.min(doc.chunks.length, Math.max(minAfterIhdr, limit));
}

/**
 * Spec-legal insertion index strictly after `IHDR` and `PLTE` (if present),
 * and strictly before `IDAT`, `fcTL`, and `IEND` (for `tRNS` and `bKGD`).
 */
function postPltePreIdatInsertionIndex(doc) {
  const ihdrIdx = doc.chunks.findIndex((c) => c.type === "IHDR");
  const afterIhdr = ihdrIdx >= 0 ? ihdrIdx + 1 : 0;

  const plteIdx = doc.chunks.findIndex((c) => c.type === "PLTE");
  if (plteIdx >= 0) {
    return Math.min(doc.chunks.length, Math.max(afterIhdr, plteIdx + 1));
  }

  let beforeData = doc.chunks.length;
  for (let i = 0; i < doc.chunks.length; i++) {
    const t = doc.chunks[i].type;
    if (t === "IDAT" || t === "fcTL" || t === "IEND") {
      beforeData = i;
      break;
    }
  }
  return Math.min(doc.chunks.length, Math.max(afterIhdr, beforeData));
}

function upsertChunkAt(doc, chunkType, data, insertIndex) {
  const existing = doc.firstChunk(chunkType);
  if (existing) {
    doc.replaceChunkData(existing.id, data, true);
    return existing.id;
  }
  const idx = Math.max(0, Math.min(insertIndex, doc.chunks.length));
  return doc.insertChunk(idx, chunkType, data);
}

function removeChunksOfType(doc, chunkType) {
  const before = doc.chunks.length;
  doc.chunks = doc.chunks.filter((c) => c.type !== chunkType);
  return doc.chunks.length < before;
}

// ---------------------------------------------------------------------------
// Interactive Palette (PLTE / tRNS) APIs
// ---------------------------------------------------------------------------

/**
 * Reads all `PLTE` palette entries merged with optional `tRNS` alpha values
 * and optional per-pixel usage counts from decoded `paletteIndices`.
 *
 * @param {object} doc `PngDocument`
 * @param {Uint8Array | number[] | null} [paletteIndices]
 * @returns {Array<{ index: number, r: number, g: number, b: number, rgb: [number, number, number], alpha: number, pixelCount: number }>}
 */
export function readPalette(doc, paletteIndices = null) {
  const plte = doc.firstChunk("PLTE");
  if (!plte) return [];

  const count = Math.min(256, Math.floor(plte.data.length / 3));
  const trnsChunk = doc.firstChunk("tRNS");
  const trns = trnsChunk ? trnsChunk.data : null;

  const hist = new Uint32Array(256);
  if (paletteIndices && paletteIndices.length > 0) {
    for (let i = 0; i < paletteIndices.length; i++) {
      hist[paletteIndices[i] & 0xff]++;
    }
  }

  const entries = new Array(count);
  for (let i = 0; i < count; i++) {
    const off = i * 3;
    const r = plte.data[off];
    const g = plte.data[off + 1];
    const b = plte.data[off + 2];
    const alpha = trns && i < trns.length ? trns[i] : 255;
    entries[i] = {
      index: i,
      r,
      g,
      b,
      rgb: [r, g, b],
      alpha,
      pixelCount: hist[i],
    };
  }
  return entries;
}

/**
 * Sets the RGB color of palette slot `idx` inside `PLTE` and recalculates CRC.
 */
export function setPaletteColor(doc, idx, rgb) {
  const plte = doc.firstChunk("PLTE");
  if (!plte) {
    throw new LovelyPngError("MISSING_PLTE", "PNG document does not contain a PLTE palette chunk");
  }
  const count = Math.floor(plte.data.length / 3);
  if (!Number.isInteger(idx) || idx < 0 || idx >= count) {
    throw new LovelyPngError(
      "INVALID_PLTE",
      `Palette index ${idx} out of bounds (palette has ${count} entries)`
    );
  }
  const [r, g, b] = normalizeRgbInput(rgb);
  const off = idx * 3;
  plte.data[off] = r;
  plte.data[off + 1] = g;
  plte.data[off + 2] = b;
  doc.recalcChunkCrc(plte.id);
  return doc;
}

/**
 * Sets the alpha opacity (`0..=255`) of palette slot `idx`, automatically creating,
 * resizing, trimming, or removing `tRNS` in spec-legal position (after `PLTE`, before `IDAT`).
 */
export function setPaletteAlpha(doc, idx, alpha) {
  const plte = doc.firstChunk("PLTE");
  if (!plte) {
    throw new LovelyPngError("MISSING_PLTE", "PNG document does not contain a PLTE palette chunk");
  }
  const count = Math.floor(plte.data.length / 3);
  if (!Number.isInteger(idx) || idx < 0 || idx >= count) {
    throw new LovelyPngError(
      "INVALID_PLTE",
      `Palette index ${idx} out of bounds (palette has ${count} entries)`
    );
  }
  const a = Math.max(0, Math.min(255, Math.round(Number(alpha) || 0)));

  const trns = doc.firstChunk("tRNS");
  if (trns) {
    const newLen = Math.max(trns.data.length, idx + 1);
    const next = new Uint8Array(newLen).fill(255);
    next.set(trns.data, 0);
    next[idx] = a;
    let trimmedLen = newLen;
    while (trimmedLen > 0 && next[trimmedLen - 1] === 255) trimmedLen--;
    if (trimmedLen === 0) {
      removeChunksOfType(doc, "tRNS");
    } else {
      doc.replaceChunkData(trns.id, next.subarray(0, trimmedLen), true);
    }
  } else if (a < 255) {
    const trnsData = new Uint8Array(idx + 1).fill(255);
    trnsData[idx] = a;
    const pos = postPltePreIdatInsertionIndex(doc);
    doc.insertChunk(pos, "tRNS", trnsData);
  }

  return doc;
}

function remapIndexedRow(row, width, bitDepth, idxA, idxB) {
  const swapIdx = (v) => (v === idxA ? idxB : v === idxB ? idxA : v);

  if (bitDepth === 8) {
    for (let x = 0; x < width; x++) {
      row[x] = swapIdx(row[x]);
    }
  } else if (bitDepth === 4) {
    for (let x = 0; x < width; x++) {
      const byteI = x >>> 1;
      const shift = (x & 1) === 0 ? 4 : 0;
      const cur = (row[byteI] >>> shift) & 0x0f;
      const next = swapIdx(cur) & 0x0f;
      row[byteI] = (row[byteI] & ~(0x0f << shift)) | (next << shift);
    }
  } else if (bitDepth === 2) {
    for (let x = 0; x < width; x++) {
      const byteI = x >>> 2;
      const shift = 6 - (x & 3) * 2;
      const cur = (row[byteI] >>> shift) & 0x03;
      const next = swapIdx(cur) & 0x03;
      row[byteI] = (row[byteI] & ~(0x03 << shift)) | (next << shift);
    }
  } else if (bitDepth === 1) {
    for (let x = 0; x < width; x++) {
      const byteI = x >>> 3;
      const shift = 7 - (x & 7);
      const cur = (row[byteI] >>> shift) & 0x01;
      const next = swapIdx(cur) & 0x01;
      row[byteI] = (row[byteI] & ~(0x01 << shift)) | (next << shift);
    }
  }
}

function remapCompressedIndexedStream(ihdr, compressed, idxA, idxB) {
  const decompressed = zlibDecompress(compressed);
  const bpp = filterBpp(ihdr);

  let refiltered;
  if (!isInterlaced(ihdr)) {
    const rowLen = scanlineByteLen(ihdr, ihdr.width);
    const height = ihdr.height;
    const { raw } = unfilterScanlines(decompressed, height, rowLen, bpp);
    for (let y = 0; y < height; y++) {
      remapIndexedRow(raw.subarray(y * rowLen, (y + 1) * rowLen), ihdr.width, ihdr.bitDepth, idxA, idxB);
    }
    refiltered = filterScanlinesAdaptive(raw, height, rowLen, bpp);
  } else {
    let cursor = 0;
    const passOutputs = [];
    for (let pass = 0; pass < 7; pass++) {
      const xs = ADAM7_X_START[pass];
      const xstep = ADAM7_X_STEP[pass];
      const ys = ADAM7_Y_START[pass];
      const ystep = ADAM7_Y_STEP[pass];
      if (ihdr.width <= xs || ihdr.height <= ys) continue;

      const passW = Math.ceil((ihdr.width - xs) / xstep);
      const passH = Math.ceil((ihdr.height - ys) / ystep);
      const rowLen = scanlineByteLen(ihdr, passW);
      const passBytes = (rowLen + 1) * passH;
      const passEnd = cursor + passBytes;
      if (passEnd > decompressed.length) {
        throw new LovelyPngError(
          "INVALID_SCANLINE_LENGTH",
          `Adam7 pass ${pass} exceeds decompressed buffer (${passEnd} > ${decompressed.length})`
        );
      }

      const { raw } = unfilterScanlines(decompressed.subarray(cursor, passEnd), passH, rowLen, bpp);
      cursor = passEnd;
      for (let y = 0; y < passH; y++) {
        remapIndexedRow(raw.subarray(y * rowLen, (y + 1) * rowLen), passW, ihdr.bitDepth, idxA, idxB);
      }
      passOutputs.push(filterScanlinesAdaptive(raw, passH, rowLen, bpp));
    }
    refiltered = concatBytes(passOutputs);
  }

  return zlibCompress(refiltered, 6);
}

/**
 * Swaps two palette slots (`idxA` and `idxB`) across `PLTE` and `tRNS`.
 *
 * - `remapPixels = true` (default): **Visual-lossless palette swap** — synchronizes `PLTE`,
 *   `tRNS`, `bKGD`, and `hIST`, and decodes/remaps/re-encodes every indexed pixel in `IDAT`
 *   (and all APNG `fdAT` frames if present) so the rendered image stays 100% pixel-identical
 *   while palette order changes.
 * - `remapPixels = false`: **Creative swap** — swaps `PLTE`/`tRNS` slots without touching pixel streams.
 */
export function swapPaletteEntries(doc, idxA, idxB, remapPixels = true) {
  const doRemap =
    typeof remapPixels === "object" && remapPixels !== null
      ? remapPixels.remapPixels !== false
      : Boolean(remapPixels);

  const plte = doc.firstChunk("PLTE");
  if (!plte) {
    throw new LovelyPngError("MISSING_PLTE", "PNG document does not contain a PLTE palette chunk");
  }
  const plteCount = Math.floor(plte.data.length / 3);
  if (
    !Number.isInteger(idxA) ||
    !Number.isInteger(idxB) ||
    idxA < 0 ||
    idxB < 0 ||
    idxA >= plteCount ||
    idxB >= plteCount
  ) {
    throw new LovelyPngError(
      "INVALID_PLTE",
      `Palette swap indices (${idxA}, ${idxB}) out of bounds for ${plteCount} entries`
    );
  }
  if (idxA === idxB) return doc;

  // Stage all pixel remappings BEFORE mutating doc so errors leave doc untouched
  let remappedIdat = null;
  const remappedFdatFrames = [];

  if (doRemap) {
    const ihdrChunk = doc.firstChunk("IHDR");
    if (!ihdrChunk) {
      throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
    }
    const ihdr = parseIhdrBytes(ihdrChunk.data);
    if (ihdr.colorType !== COLOR_TYPE.INDEXED) {
      throw new LovelyPngError(
        "INVALID_CHUNK_DATA",
        "Lossless palette pixel remap requires an Indexed (colorType = 3) PNG"
      );
    }
    if (!isValidBitDepth(ihdr.colorType, ihdr.bitDepth)) {
      throw new LovelyPngError("INVALID_IHDR", `Invalid Indexed bit depth ${ihdr.bitDepth}`);
    }
    if (
      ihdr.width === 0 ||
      ihdr.height === 0 ||
      ihdr.compression !== 0 ||
      ihdr.filter !== 0 ||
      ihdr.interlace > 1
    ) {
      throw new LovelyPngError(
        "INVALID_IHDR",
        `Invalid IHDR parameters for pixel remap (${ihdr.width}x${ihdr.height})`
      );
    }
    if (ihdr.bitDepth < 8) {
      const maxAddressable = 1 << ihdr.bitDepth;
      if (idxA >= maxAddressable || idxB >= maxAddressable) {
        throw new LovelyPngError(
          "INVALID_PLTE",
          `Cannot losslessly remap indices (${idxA}, ${idxB}) for ${ihdr.bitDepth}-bit Indexed PNG (max index ${maxAddressable - 1})`
        );
      }
    }

    const idatChunks = doc.chunksOfType("IDAT");
    const combinedIdat = concatBytes(idatChunks.map((c) => c.data));
    if (combinedIdat.length === 0) {
      throw new LovelyPngError("MISSING_IDAT", "PNG document does not contain any IDAT pixel data");
    }
    remappedIdat = remapCompressedIndexedStream(ihdr, combinedIdat, idxA, idxB);

    const totalFdatCount = doc.chunksOfType("fdAT").length;
    if (totalFdatCount > 0) {
      const anim = parseApngInfo(doc);
      if (!anim) {
        throw new LovelyPngError(
          "INVALID_CHUNK_DATA",
          "Cannot remap pixels on malformed APNG with fdAT chunks"
        );
      }
      let matchedFdats = 0;
      for (const frame of anim.frames) {
        if (frame.usesIdat) continue;
        matchedFdats += frame.dataChunkIds.length;
        if (frame.width === 0 || frame.height === 0) {
          throw new LovelyPngError(
            "INVALID_CHUNK_DATA",
            `APNG frame ${frame.frameIndex} has zero dimension`
          );
        }
        const fdatSlices = [];
        for (const cid of frame.dataChunkIds) {
          const c = doc.chunkById(cid);
          if (!c) throw new LovelyPngError("CHUNK_NOT_FOUND", `fdAT chunk #${cid} not found`);
          if (c.data.length < 4) {
            throw new LovelyPngError(
              "INVALID_CHUNK_DATA",
              "fdAT chunk shorter than 4-byte sequence number"
            );
          }
          fdatSlices.push(c.data.subarray(4));
        }
        const frameIhdr = { ...ihdr, width: frame.width, height: frame.height };
        const newStream = remapCompressedIndexedStream(
          frameIhdr,
          concatBytes(fdatSlices),
          idxA,
          idxB
        );
        remappedFdatFrames.push({ chunkIds: frame.dataChunkIds, newStream });
      }
      if (matchedFdats !== totalFdatCount) {
        throw new LovelyPngError(
          "INVALID_CHUNK_DATA",
          "Orphan fdAT chunks found outside APNG frames; aborting lossless pixel remap"
        );
      }
    }
  }

  // 1. Swap PLTE RGB entries
  const offA = idxA * 3;
  const offB = idxB * 3;
  for (let ch = 0; ch < 3; ch++) {
    const tmp = plte.data[offA + ch];
    plte.data[offA + ch] = plte.data[offB + ch];
    plte.data[offB + ch] = tmp;
  }
  doc.recalcChunkCrc(plte.id);

  // 2. Swap tRNS alpha entries if present
  const trns = doc.firstChunk("tRNS");
  if (trns) {
    const alphaA = idxA < trns.data.length ? trns.data[idxA] : 255;
    const alphaB = idxB < trns.data.length ? trns.data[idxB] : 255;
    if (alphaA !== alphaB) {
      const needed = Math.max(trns.data.length, Math.max(idxA, idxB) + 1);
      const next = new Uint8Array(needed).fill(255);
      next.set(trns.data, 0);
      next[idxA] = alphaB;
      next[idxB] = alphaA;
      let trimmedLen = needed;
      while (trimmedLen > 0 && next[trimmedLen - 1] === 255) trimmedLen--;
      if (trimmedLen === 0) {
        removeChunksOfType(doc, "tRNS");
      } else {
        doc.replaceChunkData(trns.id, next.subarray(0, trimmedLen), true);
      }
    }
  }

  // 3. Apply remapped IDAT, bKGD, hIST, and APNG fdAT frames
  if (remappedIdat !== null) {
    const bkgd = doc.firstChunk("bKGD");
    if (bkgd && bkgd.data.length === 1) {
      if (bkgd.data[0] === idxA) {
        bkgd.data[0] = idxB;
        doc.recalcChunkCrc(bkgd.id);
      } else if (bkgd.data[0] === idxB) {
        bkgd.data[0] = idxA;
        doc.recalcChunkCrc(bkgd.id);
      }
    }

    const hist = doc.firstChunk("hIST");
    if (hist && hist.data.length >= (Math.max(idxA, idxB) + 1) * 2) {
      const a0 = hist.data[idxA * 2];
      const a1 = hist.data[idxA * 2 + 1];
      hist.data[idxA * 2] = hist.data[idxB * 2];
      hist.data[idxA * 2 + 1] = hist.data[idxB * 2 + 1];
      hist.data[idxB * 2] = a0;
      hist.data[idxB * 2 + 1] = a1;
      doc.recalcChunkCrc(hist.id);
    }

    let replacedFirstIdat = false;
    doc.chunks = doc.chunks.filter((c) => {
      if (c.type === "IDAT") {
        if (!replacedFirstIdat) {
          c.data = new Uint8Array(remappedIdat);
          c.crc = computeChunkCrc(c.typeBytes, c.data);
          c.crcValid = true;
          replacedFirstIdat = true;
          return true;
        }
        return false;
      }
      return true;
    });

    if (remappedFdatFrames.length > 0) {
      const extraFdatIds = new Set();
      for (const { chunkIds, newStream } of remappedFdatFrames) {
        if (chunkIds.length === 0) continue;
        const firstChunk = doc.chunkById(chunkIds[0]);
        if (firstChunk) {
          const buf = new Uint8Array(4 + newStream.length);
          buf.set(newStream, 4);
          firstChunk.data = buf;
        }
        for (let i = 1; i < chunkIds.length; i++) {
          extraFdatIds.add(chunkIds[i]);
        }
      }
      if (extraFdatIds.size > 0) {
        doc.chunks = doc.chunks.filter((c) => !extraFdatIds.has(c.id));
      }
      let seq = 0;
      for (const chunk of doc.chunks) {
        if ((chunk.type === "fcTL" || chunk.type === "fdAT") && chunk.data.length >= 4) {
          writeU32Be(chunk.data, 0, seq);
          seq = (seq + 1) >>> 0;
          chunk.crc = computeChunkCrc(chunk.typeBytes, chunk.data);
          chunk.crcValid = true;
        }
      }
    }
  }

  return doc;
}

// ---------------------------------------------------------------------------
// Color & Physical Chunk Upserters / Removers
// ---------------------------------------------------------------------------

/**
 * Sets or inserts a `gAMA` chunk (`gamma`, e.g. `0.45455` for 1/2.2) in spec-legal pre-`PLTE`/`IDAT` position.
 */
export function setGamma(doc, gamma) {
  const num = Number(gamma);
  const clamped = Number.isFinite(num) ? Math.min(10.0, Math.max(0.01, num)) : 0.45455;
  const encoded = Math.round(clamped * 100000) >>> 0;
  const data = new Uint8Array(4);
  writeU32Be(data, 0, encoded);
  return upsertChunkAt(doc, "gAMA", data, prePlteInsertionIndex(doc));
}

/**
 * Removes any `gAMA` chunks from `doc`. Returns `true` if removed.
 */
export function removeGamma(doc) {
  return removeChunksOfType(doc, "gAMA");
}

/**
 * Sets or inserts an `sRGB` chunk (`intent`: 0=Perceptual, 1=Relative, 2=Saturation, 3=Absolute).
 */
export function setSrgb(doc, intent = 0) {
  const val = Math.max(0, Math.min(3, Math.floor(Number(intent) || 0)));
  return upsertChunkAt(doc, "sRGB", new Uint8Array([val]), prePlteInsertionIndex(doc));
}

/**
 * Removes any `sRGB` chunks from `doc`. Returns `true` if removed.
 */
export function removeSrgb(doc) {
  return removeChunksOfType(doc, "sRGB");
}

/**
 * Sets or inserts a spec-compliant `bKGD` chunk adapted to the document's `IHDR` color type
 * and bit depth, placed after `PLTE` (if present) and before `IDAT`.
 */
export function setBkgdRgb(doc, rgb) {
  const [r, g, b] = normalizeRgbInput(rgb);
  const ihdr = doc.parseIhdr();
  let data;

  if (ihdr && ihdr.colorType === COLOR_TYPE.INDEXED) {
    const palette = readPalette(doc);
    let bestIdx = 0;
    let bestDist = Infinity;
    for (const entry of palette) {
      const dr = entry.r - r;
      const dg = entry.g - g;
      const db = entry.b - b;
      const d2 = dr * dr + dg * dg + db * db;
      if (d2 < bestDist) {
        bestDist = d2;
        bestIdx = entry.index;
      }
    }
    data = new Uint8Array([bestIdx]);
  } else if (
    ihdr &&
    (ihdr.colorType === COLOR_TYPE.GRAYSCALE || ihdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA)
  ) {
    const luma = Math.max(0, Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
    let scaled;
    switch (ihdr.bitDepth) {
      case 16:
        scaled = luma * 257;
        break;
      case 8:
        scaled = luma;
        break;
      case 4:
        scaled = Math.floor((luma * 15 + 127) / 255);
        break;
      case 2:
        scaled = Math.floor((luma * 3 + 127) / 255);
        break;
      case 1:
        scaled = luma >= 128 ? 1 : 0;
        break;
      default:
        scaled = luma;
        break;
    }
    data = new Uint8Array(2);
    writeU16Be(data, 0, scaled);
  } else if (ihdr && ihdr.bitDepth === 16) {
    data = new Uint8Array(6);
    writeU16Be(data, 0, r * 257);
    writeU16Be(data, 2, g * 257);
    writeU16Be(data, 4, b * 257);
  } else {
    data = new Uint8Array(6);
    writeU16Be(data, 0, r);
    writeU16Be(data, 2, g);
    writeU16Be(data, 4, b);
  }

  return upsertChunkAt(doc, "bKGD", data, postPltePreIdatInsertionIndex(doc));
}

/**
 * Removes any `bKGD` chunks from `doc`. Returns `true` if removed.
 */
export function removeBkgd(doc) {
  return removeChunksOfType(doc, "bKGD");
}

/**
 * Sets or inserts a `pHYs` chunk from DPI values (converted to pixels-per-meter, unit = `1`).
 */
export function setPhysDpi(doc, dpiX, dpiY = dpiX) {
  const dx = Math.max(1.0, Number(dpiX) || 72);
  const dy = Math.max(1.0, Number(dpiY) || dx);
  const ppuX = Math.round(dx / 0.0254) >>> 0;
  const ppuY = Math.round(dy / 0.0254) >>> 0;
  return setPhysRaw(doc, ppuX, ppuY, 1);
}

/**
 * Sets or inserts a `pHYs` chunk from raw `ppuX`, `ppuY`, and `unit` (`0=unknown`, `1=meter`).
 */
export function setPhysRaw(doc, ppuX, ppuY, unit = 1) {
  const data = new Uint8Array(9);
  writeU32Be(data, 0, Math.max(0, Math.round(Number(ppuX) || 0)) >>> 0);
  writeU32Be(data, 4, Math.max(0, Math.round(Number(ppuY) || 0)) >>> 0);
  data[8] = unit === 1 ? 1 : 0;
  return upsertChunkAt(doc, "pHYs", data, prePlteInsertionIndex(doc));
}

/**
 * Removes any `pHYs` chunks from `doc`. Returns `true` if removed.
 */
export function removePhys(doc) {
  return removeChunksOfType(doc, "pHYs");
}

/**
 * Reads the embedded `iCCP` profile name, compression method, and decompressed ICC profile size.
 * Returns `null` if no valid `iCCP` chunk is present.
 */
export function readIccpInfo(doc) {
  const chunk = doc.firstChunk("iCCP");
  if (!chunk) return null;
  const nul = chunk.data.indexOf(0);
  if (nul < 0 || nul + 2 > chunk.data.length) return null;

  let name = "";
  for (let i = 0; i < nul; i++) name += String.fromCharCode(chunk.data[i]);
  const compressionMethod = chunk.data[nul + 1];
  const compressed = chunk.data.subarray(nul + 2);
  try {
    const decompressed = zlibDecompress(compressed);
    return {
      name,
      compressionMethod,
      compressedSize: compressed.length,
      decompressedSize: decompressed.length,
    };
  } catch {
    return null;
  }
}

/**
 * Removes any `iCCP` chunks from `doc`. Returns `true` if removed.
 */
export function removeIccp(doc) {
  return removeChunksOfType(doc, "iCCP");
}

// ---------------------------------------------------------------------------
// Visual Highlight Mask Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a per-pixel boolean mask where `true` marks every pixel using `targetIdx`.
 *
 * @param {Uint8Array | number[]} paletteIndices
 * @param {number} targetIdx
 * @returns {boolean[]}
 */
export function createHighlightMaskForPalette(paletteIndices, targetIdx) {
  if (!paletteIndices || paletteIndices.length === 0) return [];
  const n = paletteIndices.length;
  const mask = new Array(n);
  for (let i = 0; i < n; i++) {
    mask[i] = paletteIndices[i] === targetIdx;
  }
  return mask;
}

/**
 * Builds a per-pixel boolean mask where `true` marks every semi- or fully-transparent pixel (`alpha < 255`).
 *
 * @param {{ width: number, height: number, data: Uint8ClampedArray | Uint8Array }} img
 * @returns {boolean[]}
 */
export function createHighlightMaskForTransparent(img) {
  if (!img || !img.data) return [];
  const data = img.data;
  const pixelCount = Math.floor(data.length / 4);
  const mask = new Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    mask[i] = data[i * 4 + 3] < 255;
  }
  return mask;
}
