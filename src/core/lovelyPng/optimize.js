/**
 * PNG byte-level size breakdown, fast optimization preview estimator,
 * scanline filtering utilities, and 100% lossless pure-JS PNG optimizer.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc, inflatePartial, zlibCompress } from "./zlibCodec.js";
import {
  LovelyPngError,
  filterBpp,
  isInterlaced,
  isValidBitDepth,
  parseIhdrBytes,
  scanlineByteLen,
} from "./types.js";
import { paethPredictor } from "./decoder.js";

const MAX_ZLIB_DECOMPRESS_BYTES = 128 * 1024 * 1024;

const STRIPPABLE_METADATA_CHUNKS = new Set([
  "tEXt",
  "zTXt",
  "iTXt",
  "eXIf",
  "tIME",
  "iDOT",
  "prVW",
]);

const STRIPPABLE_COLOR_PROFILE_CHUNKS = new Set([
  "iCCP",
  "gAMA",
  "cHRM",
  "sRGB",
  "sBIT",
]);

const COLOR_PROFILE_BREAKDOWN_CHUNKS = new Set([
  "iCCP",
  "gAMA",
  "cHRM",
  "sRGB",
  "cICP",
  "mDCV",
  "cLLI",
  "sBIT",
]);

const METADATA_BREAKDOWN_CHUNKS = new Set([
  "tEXt",
  "zTXt",
  "iTXt",
  "eXIf",
  "tIME",
]);

const ANIMATION_CHUNKS = new Set(["acTL", "fcTL", "fdAT"]);

// ---------------------------------------------------------------------------
// Shared Pure-JS Zlib & Scanline Filtering Helpers
// ---------------------------------------------------------------------------

/**
 * Strictly inflates an RFC 1950 zlib byte stream, rejecting truncated or corrupt
 * streams and enforcing a decompression safety cap.
 *
 * @param {Uint8Array} input
 * @param {{ maxBytes?: number }} [opts]
 * @returns {Uint8Array}
 */
export function zlibDecompress(input, opts = {}) {
  const maxBytes =
    Number.isFinite(opts.maxBytes) && opts.maxBytes > 0
      ? Math.min(Math.floor(opts.maxBytes), MAX_ZLIB_DECOMPRESS_BYTES)
      : MAX_ZLIB_DECOMPRESS_BYTES;

  const inf = inflatePartial(input, { format: "zlib", maxBytes });
  if (inf.limitExceeded) {
    throw new LovelyPngError(
      "DECOMPRESSION_FAILED",
      `Decompressed zlib stream exceeded ${maxBytes} byte safety limit`
    );
  }
  if (inf.error) {
    throw new LovelyPngError("DECOMPRESSION_FAILED", inf.error);
  }
  if (inf.truncated) {
    throw new LovelyPngError("DECOMPRESSION_FAILED", "Truncated zlib stream");
  }
  if (inf.adlerOk === false) {
    throw new LovelyPngError("DECOMPRESSION_FAILED", "Zlib Adler-32 checksum mismatch");
  }
  return inf.data;
}

/**
 * Reverses PNG scanline filtering on a contiguous block of `height` scanlines,
 * where each scanline has `1 + rowLen` bytes (`filterType || payload`).
 *
 * @param {Uint8Array} filtered
 * @param {number} height
 * @param {number} rowLen
 * @param {number} bpp
 * @returns {{ raw: Uint8Array, filters: Uint8Array }}
 */
export function unfilterScanlines(filtered, height, rowLen, bpp) {
  const stride = rowLen + 1;
  const expected = stride * height;
  if (!Number.isSafeInteger(expected) || filtered.length < expected) {
    throw new LovelyPngError(
      "INVALID_SCANLINE_LENGTH",
      `Expected at least ${expected} filtered scanline bytes, got ${filtered.length}`,
      { expected, actual: filtered.length }
    );
  }

  const raw = new Uint8Array(rowLen * height);
  const filters = new Uint8Array(height);
  const zeroRow = new Uint8Array(rowLen);

  for (let y = 0; y < height; y++) {
    const srcStart = y * stride;
    const filterByte = filtered[srcStart];
    filters[y] = filterByte;
    const srcOff = srcStart + 1;

    const dstStart = y * rowLen;
    const prevOff = (y - 1) * rowLen;

    switch (filterByte) {
      case 0: {
        raw.set(filtered.subarray(srcOff, srcOff + rowLen), dstStart);
        break;
      }
      case 1: {
        for (let i = 0; i < rowLen; i++) {
          const a = i >= bpp ? raw[dstStart + i - bpp] : 0;
          raw[dstStart + i] = (filtered[srcOff + i] + a) & 0xff;
        }
        break;
      }
      case 2: {
        if (y === 0) {
          raw.set(filtered.subarray(srcOff, srcOff + rowLen), dstStart);
        } else {
          for (let i = 0; i < rowLen; i++) {
            raw[dstStart + i] = (filtered[srcOff + i] + raw[prevOff + i]) & 0xff;
          }
        }
        break;
      }
      case 3: {
        for (let i = 0; i < rowLen; i++) {
          const a = i >= bpp ? raw[dstStart + i - bpp] : 0;
          const b = y === 0 ? zeroRow[i] : raw[prevOff + i];
          raw[dstStart + i] = (filtered[srcOff + i] + ((a + b) >>> 1)) & 0xff;
        }
        break;
      }
      case 4: {
        for (let i = 0; i < rowLen; i++) {
          const a = i >= bpp ? raw[dstStart + i - bpp] : 0;
          const b = y === 0 ? 0 : raw[prevOff + i];
          const c = y === 0 || i < bpp ? 0 : raw[prevOff + i - bpp];
          raw[dstStart + i] = (filtered[srcOff + i] + paethPredictor(a, b, c)) & 0xff;
        }
        break;
      }
      default: {
        throw new LovelyPngError(
          "INVALID_FILTER_TYPE",
          `Invalid PNG filter type ${filterByte} on scanline ${y}`,
          { row: y, filter: filterByte }
        );
      }
    }
  }

  return { raw, filters };
}

/**
 * Applies PNG scanline filter `filterType` (`0..=4`) to `cur` given `prev`.
 */
export function filterRow(filterType, cur, prev, bpp, out) {
  const rowLen = cur.length;
  switch (filterType) {
    case 0:
      out.set(cur);
      break;
    case 1:
      for (let i = 0; i < rowLen; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0;
        out[i] = (cur[i] - a) & 0xff;
      }
      break;
    case 2:
      for (let i = 0; i < rowLen; i++) {
        out[i] = (cur[i] - prev[i]) & 0xff;
      }
      break;
    case 3:
      for (let i = 0; i < rowLen; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0;
        const b = prev[i];
        out[i] = (cur[i] - ((a + b) >>> 1)) & 0xff;
      }
      break;
    default:
      for (let i = 0; i < rowLen; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0;
        const b = prev[i];
        const c = i >= bpp ? prev[i - bpp] : 0;
        out[i] = (cur[i] - paethPredictor(a, b, c)) & 0xff;
      }
      break;
  }
}

const OPTIMIZE_STRATEGIES = Object.freeze([
  Object.freeze({ kind: "fixed", filter: 0, name: "None" }),
  Object.freeze({ kind: "fixed", filter: 1, name: "Sub" }),
  Object.freeze({ kind: "fixed", filter: 2, name: "Up" }),
  Object.freeze({ kind: "fixed", filter: 3, name: "Average" }),
  Object.freeze({ kind: "fixed", filter: 4, name: "Paeth" }),
  Object.freeze({ kind: "adaptive", filter: -1, name: "AdaptiveMinSum" }),
]);

/**
 * Filters a flat buffer of `height` raw scanlines (`rowLen` bytes each) using
 * either a fixed filter (`0..=4`) or `"adaptive"` (minimum sum of signed magnitudes).
 */
export function filterScanlinesWithStrategy(raw, height, rowLen, bpp, strategy = "adaptive") {
  const isAdaptive =
    strategy === "adaptive" ||
    strategy === "AdaptiveMinSum" ||
    (strategy && typeof strategy === "object" && strategy.kind === "adaptive");
  const fixedFilter =
    typeof strategy === "number"
      ? Math.max(0, Math.min(4, strategy))
      : strategy && typeof strategy === "object" && strategy.kind === "fixed"
        ? strategy.filter
        : 0;

  const out = new Uint8Array((rowLen + 1) * height);
  const zeroRow = new Uint8Array(rowLen);
  const scratch = new Uint8Array(rowLen);
  const bestBuf = new Uint8Array(rowLen);

  let outOff = 0;
  for (let y = 0; y < height; y++) {
    const cur = raw.subarray(y * rowLen, (y + 1) * rowLen);
    const prev = y === 0 ? zeroRow : raw.subarray((y - 1) * rowLen, y * rowLen);

    if (!isAdaptive) {
      out[outOff++] = fixedFilter;
      filterRow(fixedFilter, cur, prev, bpp, scratch);
      out.set(scratch, outOff);
      outOff += rowLen;
    } else {
      let bestFilter = 0;
      let bestScore = Infinity;
      for (let f = 0; f <= 4; f++) {
        filterRow(f, cur, prev, bpp, scratch);
        let score = 0;
        for (let i = 0; i < rowLen; i++) {
          const b = scratch[i];
          score += b < 128 ? b : 256 - b;
        }
        if (score < bestScore) {
          bestScore = score;
          bestFilter = f;
          bestBuf.set(scratch);
          if (bestScore === 0) break;
        }
      }
      out[outOff++] = bestFilter;
      out.set(bestBuf, outOff);
      outOff += rowLen;
    }
  }

  return out;
}

/**
 * Filters raw scanlines using PNG minimum-sum adaptive filter selection.
 */
export function filterScanlinesAdaptive(raw, height, rowLen, bpp) {
  return filterScanlinesWithStrategy(raw, height, rowLen, bpp, "adaptive");
}

function isApngDoc(doc) {
  return doc.chunks.some((c) => ANIMATION_CHUNKS.has(c.type));
}

function concatUint8Arrays(arrays) {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns default options for `optimizePng`.
 */
export function defaultOptimizeOptions(overrides = {}) {
  return {
    stripMetadata: true,
    stripTrailing: true,
    stripColorProfiles: false,
    mergeIdat: true,
    recompressIdat: true,
    tryAllFilters: true,
    compressionLevel: 6,
    ...overrides,
  };
}

/**
 * Computes an exact, additive byte-level size breakdown of a `PngDocument`.
 *
 * Invariant:
 * `signatureBytes + pixelDataBytes + colorProfileBytes + paletteBytes + metadataBytes
 *  + animationBytes + ancillaryOtherBytes + trailingBytes + chunkOverheadBytes === totalBytes === doc.totalByteSize()`.
 */
export function analyzeSizeBreakdown(doc) {
  const signatureBytes = 8;
  const trailingBytes = doc.trailingData ? doc.trailingData.length : 0;

  let pixelDataBytes = 0;
  let colorProfileBytes = 0;
  let paletteBytes = 0;
  let metadataBytes = 0;
  let animationBytes = 0;
  let ancillaryOtherBytes = 0;
  let chunkOverheadBytes = 0;

  for (const chunk of doc.chunks) {
    chunkOverheadBytes += 12;
    const len = chunk.data.length;
    const ct = chunk.type;
    if (ct === "IDAT") {
      pixelDataBytes += len;
    } else if (COLOR_PROFILE_BREAKDOWN_CHUNKS.has(ct)) {
      colorProfileBytes += len;
    } else if (ct === "PLTE") {
      paletteBytes += len;
    } else if (METADATA_BREAKDOWN_CHUNKS.has(ct)) {
      metadataBytes += len;
    } else if (ANIMATION_CHUNKS.has(ct)) {
      animationBytes += len;
    } else {
      ancillaryOtherBytes += len;
    }
  }

  const totalBytes =
    signatureBytes +
    pixelDataBytes +
    colorProfileBytes +
    paletteBytes +
    metadataBytes +
    animationBytes +
    ancillaryOtherBytes +
    trailingBytes +
    chunkOverheadBytes;

  return {
    totalBytes,
    signatureBytes,
    pixelDataBytes,
    colorProfileBytes,
    paletteBytes,
    metadataBytes,
    animationBytes,
    ancillaryOtherBytes,
    trailingBytes,
    chunkOverheadBytes,
  };
}

/**
 * Instantly estimates guaranteed minimum optimization savings (metadata, trailing bytes,
 * multi-IDAT chunk headers) without performing zlib decompression.
 */
export function estimateOptimizationPreview(doc) {
  const originalBytes = doc.totalByteSize();
  let removableMetadataBytes = 0;
  let removableColorProfileBytes = 0;
  let idatChunkCount = 0;

  for (const chunk of doc.chunks) {
    const diskLen = 12 + chunk.data.length;
    if (STRIPPABLE_METADATA_CHUNKS.has(chunk.type)) {
      removableMetadataBytes += diskLen;
    } else if (STRIPPABLE_COLOR_PROFILE_CHUNKS.has(chunk.type)) {
      removableColorProfileBytes += diskLen;
    } else if (chunk.type === "IDAT") {
      idatChunkCount += 1;
    }
  }

  const removableTrailingBytes = doc.trailingData ? doc.trailingData.length : 0;
  const idatOverheadBytes = Math.max(0, idatChunkCount - 1) * 12;
  const estimatedMinSavedBytes =
    removableMetadataBytes + removableTrailingBytes + idatOverheadBytes;

  const ihdr = doc.parseIhdr();
  const interlaced = ihdr ? isInterlaced(ihdr) : false;

  return {
    originalBytes,
    removableMetadataBytes,
    removableTrailingBytes,
    removableColorProfileBytes,
    idatOverheadBytes,
    estimatedMinSavedBytes,
    idatChunkCount,
    isApng: isApngDoc(doc),
    isInterlaced: interlaced,
  };
}

/**
 * Losslessly optimizes a `PngDocument` according to `options`.
 *
 * Guarantees:
 * - Decoded pixel values remain 100% bit-for-bit identical.
 * - For non-interlaced static PNGs, tries all 5 PNG filters plus AdaptiveMinSum (when `tryAllFilters` is enabled).
 * - `IDAT` is replaced ONLY when the newly compressed stream is strictly smaller than the original.
 * - APNG and Adam7 interlaced PNGs safely skip scanline re-filtering while still stripping
 *   selected ancillary chunks, merging `IDAT` chunks, and attempting zlib-only recompression.
 */
export function optimizePng(doc, options = {}) {
  const opts = defaultOptimizeOptions(options);
  const ihdrChunk = doc.firstChunk("IHDR");
  if (!ihdrChunk) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an IHDR chunk");
  }
  const ihdr = parseIhdrBytes(ihdrChunk.data);

  const originalBytes = doc.totalByteSize();
  const apng = isApngDoc(doc);
  const interlaced = isInterlaced(ihdr);

  const out = doc.clone();
  let removedChunks = 0;

  if (opts.stripTrailing) {
    out.stripTrailingData();
  }

  if (opts.stripMetadata || opts.stripColorProfiles) {
    const before = out.chunks.length;
    out.chunks = out.chunks.filter((c) => {
      if (opts.stripMetadata && STRIPPABLE_METADATA_CHUNKS.has(c.type)) {
        return false;
      }
      if (opts.stripColorProfiles && STRIPPABLE_COLOR_PROFILE_CHUNKS.has(c.type)) {
        return false;
      }
      return true;
    });
    removedChunks += before - out.chunks.length;
  }

  const idatPositions = [];
  for (let i = 0; i < out.chunks.length; i++) {
    if (out.chunks[i].type === "IDAT") idatPositions.push(i);
  }

  let chosenFilter = "Original (kept)";

  if (idatPositions.length > 0 && (opts.mergeIdat || opts.recompressIdat)) {
    const combinedIdat = concatUint8Arrays(idatPositions.map((i) => out.chunks[i].data));
    let bestIdat = combinedIdat;

    if (opts.recompressIdat && combinedIdat.length > 0) {
      const level = Math.max(
        1,
        Math.min(9, Math.floor(Number.isFinite(opts.compressionLevel) ? opts.compressionLevel : 6))
      );

      let decompressed = null;
      try {
        decompressed = zlibDecompress(combinedIdat);
      } catch {
        decompressed = null;
      }

      if (decompressed !== null) {
        // 1. Always try zlib-only recompression of the existing filtered scanlines
        try {
          const recompOrig = zlibCompress(decompressed, level);
          if (recompOrig.length < bestIdat.length) {
            bestIdat = recompOrig;
            chosenFilter = apng || interlaced ? "Original (zlib only)" : "Original Filters";
          }
        } catch {
          // Keep current best
        }

        // 2. For standard non-interlaced static PNGs, try scanline re-filtering
        if (
          !apng &&
          !interlaced &&
          ihdr.width > 0 &&
          ihdr.height > 0 &&
          isValidBitDepth(ihdr.colorType, ihdr.bitDepth)
        ) {
          const rowLen = scanlineByteLen(ihdr, ihdr.width);
          const height = ihdr.height;
          const bpp = filterBpp(ihdr);
          const expected = (rowLen + 1) * height;

          if (expected === decompressed.length) {
            let unfilt = null;
            try {
              unfilt = unfilterScanlines(decompressed, height, rowLen, bpp);
            } catch {
              unfilt = null;
            }

            if (unfilt) {
              const strategies = opts.tryAllFilters
                ? OPTIMIZE_STRATEGIES
                : [OPTIMIZE_STRATEGIES[5]];

              for (const strat of strategies) {
                try {
                  const filtered = filterScanlinesWithStrategy(
                    unfilt.raw,
                    height,
                    rowLen,
                    bpp,
                    strat
                  );
                  const compressed = zlibCompress(filtered, level);
                  if (compressed.length < bestIdat.length) {
                    bestIdat = compressed;
                    chosenFilter = strat.name;
                  }
                } catch {
                  // Ignore failed candidate and keep current best
                }
              }
            }
          }
        }
      }
    }

    const shouldMerge = Boolean(opts.mergeIdat) && idatPositions.length > 1;
    const replacedPayload = bestIdat.length < combinedIdat.length;

    if (shouldMerge || replacedPayload) {
      const firstIdx = idatPositions[0];
      const firstChunk = out.chunks[firstIdx];
      firstChunk.data = new Uint8Array(bestIdat);
      firstChunk.crc = computeChunkCrc(firstChunk.typeBytes, firstChunk.data);
      firstChunk.crcValid = true;

      if (idatPositions.length > 1) {
        const extraCount = idatPositions.length - 1;
        let seenFirst = false;
        out.chunks = out.chunks.filter((c) => {
          if (c.type === "IDAT") {
            if (!seenFirst) {
              seenFirst = true;
              return true;
            }
            return false;
          }
          return true;
        });
        removedChunks += extraCount;
      }
    }
  }

  const optimizedBytes = out.totalByteSize();
  const savedBytes = originalBytes - optimizedBytes;

  return {
    optimizedDoc: out,
    originalBytes,
    optimizedBytes,
    savedBytes,
    chosenFilter,
    removedChunks,
  };
}
