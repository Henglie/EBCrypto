/**
 * Full-color-type, full-bit-depth, Adam7-capable pure JS PNG decoder & encoder
 * with order-faithful streaming simulation, chunk muting, partial IDAT recovery,
 * fast preview downscaling, diff heatmap, side-by-side split, and pixel inspector.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { inflatePartial, zlibCompress } from "./zlibCodec.js";
import {
  CHANNEL_VIEW,
  COLOR_TYPE,
  LovelyPngError,
  cloneRgbaBuffer,
  createRgbaBuffer,
  defaultPreviewOptions,
  encodeIhdrBytes,
  filterBpp,
  formatChunkTypeDisplay,
  getPixel,
  isInterlaced,
  isValidBitDepth,
  parseIhdrBytes,
  scanlineByteLen,
  setPixel,
} from "./types.js";
import { PngDocument } from "./parser.js";

const MAX_DECODE_PIXELS = 64_000_000;
const MAX_DECODE_RAW_BYTES = 128 * 1024 * 1024;

const ADAM7_X_START = [0, 4, 0, 2, 0, 1, 0];
const ADAM7_X_STEP = [8, 8, 4, 4, 2, 2, 1];
const ADAM7_Y_START = [0, 0, 4, 0, 2, 0, 1];
const ADAM7_Y_STEP = [8, 8, 8, 4, 4, 2, 2];

export const FILTER_STRATEGY = Object.freeze({
  none: "none",
  sub: "sub",
  up: "up",
  average: "average",
  paeth: "paeth",
  adaptive: "adaptive",
});

/**
 * PNG RFC 2083 Paeth predictor.
 */
export function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function readU16Be(buf, off) {
  return (buf[off] << 8) | buf[off + 1];
}

function readU32Be(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

function divCeil(a, b) {
  return Math.floor((a + b - 1) / b);
}

function validateIhdrForDecode(ihdr) {
  if (!ihdr || ihdr.width === 0 || ihdr.height === 0) {
    throw new LovelyPngError(
      "INVALID_IHDR",
      `Dimensions must be non-zero, got ${ihdr ? `${ihdr.width}x${ihdr.height}` : "null"}`
    );
  }
  const pixelCount = ihdr.width * ihdr.height;
  if (pixelCount > MAX_DECODE_PIXELS) {
    throw new LovelyPngError(
      "IMAGE_TOO_LARGE",
      `Image dimensions ${ihdr.width}x${ihdr.height} exceed safety limit`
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
  return pixelCount;
}

function expectedDecompressedSize(ihdr) {
  let total = 0;
  if (!isInterlaced(ihdr)) {
    const stride = scanlineByteLen(ihdr, ihdr.width);
    total = ihdr.height * (stride + 1);
  } else {
    for (let pass = 0; pass < 7; pass++) {
      if (ihdr.width <= ADAM7_X_START[pass] || ihdr.height <= ADAM7_Y_START[pass]) continue;
      const passW = divCeil(ihdr.width - ADAM7_X_START[pass], ADAM7_X_STEP[pass]);
      const passH = divCeil(ihdr.height - ADAM7_Y_START[pass], ADAM7_Y_STEP[pass]);
      const stride = scanlineByteLen(ihdr, passW);
      total += passH * (stride + 1);
    }
  }
  if (total > MAX_DECODE_RAW_BYTES) {
    throw new LovelyPngError(
      "IMAGE_TOO_LARGE",
      `Uncompressed scanline buffer (${total} bytes) exceeds safety limit`
    );
  }
  return total;
}

function buildGrayscaleFallbackPalette(ihdr, doc) {
  const plte = doc.firstChunk("PLTE");
  let hintCount = ihdr.bitDepth === 1 ? 2 : ihdr.bitDepth === 2 ? 4 : ihdr.bitDepth === 4 ? 16 : 256;
  if (plte) {
    const n = Math.floor(plte.data.length / 3);
    if (n >= 2 && n <= 256) hintCount = n;
  }
  const pal = new Array(256);
  const denom = Math.max(1, hintCount - 1);
  for (let i = 0; i < 256; i++) {
    const v = i < hintCount ? Math.floor((i * 255) / denom) : i;
    pal[i] = [v, v, v];
  }
  return pal;
}

function scaleSampleToU8(val, bitDepth) {
  switch (bitDepth) {
    case 1:
      return Math.min(1, val) * 255;
    case 2:
      return Math.min(3, val) * 85;
    case 4:
      return Math.min(15, val) * 17;
    case 8:
      return val & 0xff;
    case 16:
      return (val >>> 8) & 0xff;
    default:
      return val & 0xff;
  }
}

function parseBkgd(ihdr, data, paletteRgb) {
  if (ihdr.colorType === COLOR_TYPE.INDEXED) {
    if (data.length < 1 || !paletteRgb) return null;
    const entry = paletteRgb[data[0]];
    return entry ? [entry[0], entry[1], entry[2]] : null;
  }
  if (ihdr.colorType === COLOR_TYPE.GRAYSCALE || ihdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA) {
    if (data.length < 2) return null;
    const g = scaleSampleToU8(readU16Be(data, 0), ihdr.bitDepth);
    return [g, g, g];
  }
  if (data.length < 6) return null;
  return [
    scaleSampleToU8(readU16Be(data, 0), ihdr.bitDepth),
    scaleSampleToU8(readU16Be(data, 2), ihdr.bitDepth),
    scaleSampleToU8(readU16Be(data, 4), ihdr.bitDepth),
  ];
}

function parseLatin1Prefix(bytes, end) {
  let out = "";
  for (let i = 0; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function makeOrderNote(titleZh, titleEn, detailZh, detailEn, isError, chunkType) {
  return { titleZh, titleEn, detailZh, detailEn, isError, chunkType };
}

function isChunkMuted(chunk, disabledSet) {
  return Boolean(chunk.muted) || disabledSet.has(chunk.id);
}

function scanDocumentStream(doc, options) {
  const disabledSet = new Set(options.disabledChunkIds || []);
  const ihdrChunk = doc.chunks.find((c) => c.type === "IHDR" && !isChunkMuted(c, disabledSet));
  if (!ihdrChunk) {
    throw new LovelyPngError("MISSING_IHDR", "PNG document does not contain an active IHDR chunk");
  }
  const ihdr = parseIhdrBytes(ihdrChunk.data);
  validateIhdrForDecode(ihdr);

  const warnings = [];
  if (!doc.signatureValid) {
    warnings.push("PNG signature is invalid; decoding chunks anyway.");
  }

  const orderEffectNotes = [];
  let seenIdat = false;
  let seenNonIdatAfterIdat = false;
  let reportedNonContiguousIdat = false;
  let hitIend = false;
  let idatAfterIendCount = 0;
  const ancillaryAfterIend = [];
  let mutedIdatCount = 0;
  let activeChunkPos = 0;
  let reportedIhdrMisplaced = false;

  let paletteRgb = null;
  let seenPlteBeforeIdat = false;
  let plteAfterIdat = false;
  let plteMuted = false;

  let trnsRaw = null;
  let gamma = null;
  let bkgdRgb = null;
  let phys = null;
  let hasSrgb = null;
  let hasIccp = null;

  const idatSlices = [];

  for (const chunk of doc.chunks) {
    const ct = chunk.type;
    if (isChunkMuted(chunk, disabledSet)) {
      switch (ct) {
        case "PLTE":
          plteMuted = true;
          break;
        case "IDAT":
          mutedIdatCount++;
          break;
        case "tRNS":
          orderEffectNotes.push(
            makeOrderNote(
              "tRNS 透明块已屏蔽",
              "tRNS transparency muted",
              "透明块 tRNS 已被临时屏蔽，透明像素当前按不透明显示",
              "Transparency chunk tRNS is muted; transparent pixels render opaque",
              false,
              "tRNS"
            )
          );
          break;
        case "gAMA":
          orderEffectNotes.push(
            makeOrderNote(
              "gAMA 亮度曲线已屏蔽",
              "gAMA curve muted",
              "亮度曲线 gAMA 已被临时屏蔽，当前按默认伽马显示",
              "Gamma curve gAMA is muted; using default display gamma",
              false,
              "gAMA"
            )
          );
          break;
        case "bKGD":
          orderEffectNotes.push(
            makeOrderNote(
              "bKGD 背景色已屏蔽",
              "bKGD matte muted",
              "默认衬底颜色 bKGD 已被临时屏蔽",
              "Default background matte bKGD is muted",
              false,
              "bKGD"
            )
          );
          break;
        case "sRGB":
          orderEffectNotes.push(
            makeOrderNote(
              "sRGB 色彩块已屏蔽",
              "sRGB tag muted",
              "色彩空间标记 sRGB 已被临时屏蔽",
              "sRGB color space chunk is muted",
              false,
              "sRGB"
            )
          );
          break;
        case "iCCP":
          orderEffectNotes.push(
            makeOrderNote(
              "iCCP 色彩配置已屏蔽",
              "iCCP profile muted",
              "ICC 色彩配置文件 iCCP 已被临时屏蔽",
              "ICC color profile chunk iCCP is muted",
              false,
              "iCCP"
            )
          );
          break;
        case "pHYs":
          orderEffectNotes.push(
            makeOrderNote(
              "pHYs 打印尺寸已屏蔽",
              "pHYs DPI muted",
              "物理打印尺寸 pHYs 已被临时屏蔽",
              "Physical pixel size chunk pHYs is muted",
              false,
              "pHYs"
            )
          );
          break;
        default:
          break;
      }
      continue;
    }

    if (hitIend) {
      if (ct === "IDAT") idatAfterIendCount++;
      else ancillaryAfterIend.push(formatChunkTypeDisplay(chunk.typeBytes));
      continue;
    }

    if (ct === "IHDR" && activeChunkPos > 0 && !reportedIhdrMisplaced) {
      reportedIhdrMisplaced = true;
      orderEffectNotes.push(
        makeOrderNote(
          "IHDR 未位于首位",
          "IHDR is not the first chunk",
          "图像基础信息块 IHDR 必须位于 PNG 首位，严格解码器会拒读此顺序",
          "IHDR must be the very first chunk; strict PNG decoders reject this ordering",
          true,
          "IHDR"
        )
      );
    }
    activeChunkPos++;

    if (ct === "IEND") {
      hitIend = true;
      continue;
    }

    if (ct === "IDAT") {
      if (seenIdat && seenNonIdatAfterIdat && !reportedNonContiguousIdat) {
        reportedNonContiguousIdat = true;
        orderEffectNotes.push(
          makeOrderNote(
            "IDAT 像素块非连续",
            "Non-contiguous IDAT chunks",
            "像素块 IDAT 被其他块打断（非连续），严格解码器会报错",
            "IDAT chunks are interrupted by another chunk (non-contiguous); strict decoders reject this",
            true,
            "IDAT"
          )
        );
      }
      seenIdat = true;
      idatSlices.push(chunk.data);
      continue;
    }

    if (seenIdat) {
      seenNonIdatAfterIdat = true;
      switch (ct) {
        case "PLTE":
          plteAfterIdat = true;
          orderEffectNotes.push(
            makeOrderNote(
              "PLTE 位于 IDAT 之后",
              "PLTE appears after IDAT",
              "调色板 PLTE 位于像素块 IDAT 之后，解码器读取像素时找不到色表，画面退化为原始索引灰度",
              "PLTE appears after IDAT — decoder cannot map palette indices, falling back to raw grayscale indices",
              true,
              "PLTE"
            )
          );
          break;
        case "tRNS":
          orderEffectNotes.push(
            makeOrderNote(
              "tRNS 位于 IDAT 之后（已失效）",
              "tRNS after IDAT (ignored)",
              "透明块 tRNS 位于 IDAT 之后，透明通道已失效",
              "Transparency chunk tRNS appears after IDAT — transparency is disabled",
              true,
              "tRNS"
            )
          );
          break;
        case "gAMA":
          orderEffectNotes.push(
            makeOrderNote(
              "gAMA 位于 IDAT 之后（已失效）",
              "gAMA after IDAT (ignored)",
              "亮度曲线 gAMA 移至 IDAT 之后，画面亮度调整已失效",
              "Gamma curve gAMA appears after IDAT — brightness curve was ignored",
              true,
              "gAMA"
            )
          );
          break;
        case "bKGD":
          orderEffectNotes.push(
            makeOrderNote(
              "bKGD 位于 IDAT 之后（已失效）",
              "bKGD after IDAT (ignored)",
              "衬底颜色 bKGD 移至 IDAT 之后，透明底色已失效",
              "Background matte bKGD appears after IDAT — matte color was ignored",
              true,
              "bKGD"
            )
          );
          break;
        case "sRGB":
          orderEffectNotes.push(
            makeOrderNote(
              "sRGB 位于 IDAT 之后（已失效）",
              "sRGB after IDAT (ignored)",
              "色彩空间标记 sRGB 移至 IDAT 之后，流式解码器已忽略",
              "Color space chunk sRGB appears after IDAT and was ignored by the stream decoder",
              true,
              "sRGB"
            )
          );
          break;
        case "iCCP":
          orderEffectNotes.push(
            makeOrderNote(
              "iCCP 位于 IDAT 之后（已失效）",
              "iCCP after IDAT (ignored)",
              "ICC 色彩配置 iCCP 移至 IDAT 之后，流式解码器已忽略",
              "ICC profile chunk iCCP appears after IDAT and was ignored by the stream decoder",
              true,
              "iCCP"
            )
          );
          break;
        case "cHRM":
          orderEffectNotes.push(
            makeOrderNote(
              "cHRM 位于 IDAT 之后（已失效）",
              "cHRM after IDAT (ignored)",
              "原色色度坐标 cHRM 移至 IDAT 之后，流式解码器已忽略",
              "Chromaticity chunk cHRM appears after IDAT and was ignored by the stream decoder",
              true,
              "cHRM"
            )
          );
          break;
        case "pHYs":
          orderEffectNotes.push(
            makeOrderNote(
              "pHYs 位于 IDAT 之后（已失效）",
              "pHYs after IDAT (ignored)",
              "物理打印尺寸 pHYs 移至 IDAT 之后，DPI 设置已失效",
              "Physical pixel size chunk pHYs appears after IDAT and was ignored",
              true,
              "pHYs"
            )
          );
          break;
        default:
          break;
      }
      continue;
    }

    // Pre-IDAT streaming evaluation
    switch (ct) {
      case "PLTE": {
        if (paletteRgb === null) {
          if (chunk.data.length % 3 !== 0) {
            warnings.push(
              `PLTE length ${chunk.data.length} is not divisible by 3; trailing bytes ignored.`
            );
          }
          const entries = [];
          const count = Math.floor(chunk.data.length / 3);
          for (let i = 0; i < count; i++) {
            entries.push([chunk.data[i * 3], chunk.data[i * 3 + 1], chunk.data[i * 3 + 2]]);
          }
          paletteRgb = entries;
          seenPlteBeforeIdat = true;
        }
        break;
      }
      case "tRNS": {
        if (ihdr.colorType === COLOR_TYPE.INDEXED && !seenPlteBeforeIdat) {
          orderEffectNotes.push(
            makeOrderNote(
              "tRNS 位于 PLTE 之前（已失效）",
              "tRNS before PLTE (ignored)",
              "透明块 tRNS 位于 PLTE 之前，无法匹配调色板索引，透明通道已失效",
              "Transparency chunk tRNS appears before PLTE — cannot map palette alpha, transparency disabled",
              true,
              "tRNS"
            )
          );
        } else if (trnsRaw === null) {
          trnsRaw = new Uint8Array(chunk.data);
        }
        break;
      }
      case "gAMA": {
        if (gamma === null && chunk.data.length === 4) {
          const rawVal = readU32Be(chunk.data, 0);
          if (rawVal > 0) gamma = rawVal / 100000;
        }
        break;
      }
      case "bKGD": {
        if (ihdr.colorType === COLOR_TYPE.INDEXED && !seenPlteBeforeIdat) {
          orderEffectNotes.push(
            makeOrderNote(
              "bKGD 位于 PLTE 之前（已失效）",
              "bKGD before PLTE (ignored)",
              "衬底颜色 bKGD 位于 PLTE 之前，无法解析调色板索引，底色已失效",
              "Background matte bKGD appears before PLTE — cannot resolve palette index",
              true,
              "bKGD"
            )
          );
        } else if (bkgdRgb === null) {
          bkgdRgb = parseBkgd(ihdr, chunk.data, paletteRgb);
        }
        break;
      }
      case "pHYs": {
        if (phys === null && chunk.data.length === 9) {
          phys = {
            x: readU32Be(chunk.data, 0),
            y: readU32Be(chunk.data, 4),
            unit: chunk.data[8],
          };
        }
        break;
      }
      case "sRGB": {
        if (hasSrgb === null && chunk.data.length >= 1) {
          hasSrgb = chunk.data[0];
        }
        break;
      }
      case "iCCP": {
        if (hasIccp === null) {
          let end = chunk.data.indexOf(0);
          if (end < 0) end = chunk.data.length;
          hasIccp = parseLatin1Prefix(chunk.data, end);
        }
        break;
      }
      default:
        break;
    }
  }

  if (idatAfterIendCount > 0) {
    orderEffectNotes.push(
      makeOrderNote(
        `${idatAfterIendCount} 个 IDAT 位于 IEND 之后`,
        `${idatAfterIendCount} IDAT chunk(s) after IEND`,
        `有 ${idatAfterIendCount} 个像素块 (IDAT) 位于结束标记 IEND 之后，解码器已提前停止读取`,
        `${idatAfterIendCount} IDAT chunk(s) lie after IEND and were ignored by the stream decoder`,
        true,
        "IEND"
      )
    );
  }

  if (ancillaryAfterIend.length > 0) {
    const names = ancillaryAfterIend.slice(0, 5);
    const suffixZh =
      ancillaryAfterIend.length > 5 ? ` 等 ${ancillaryAfterIend.length} 个块` : "";
    const suffixEn =
      ancillaryAfterIend.length > 5 ? ` (+${ancillaryAfterIend.length - 5} more)` : "";
    const visualTypes = new Set(["PLTE", "tRNS", "gAMA", "bKGD", "sRGB", "iCCP", "cHRM", "pHYs"]);
    const affectsVisuals = ancillaryAfterIend.some((n) => visualTypes.has(n));
    orderEffectNotes.push(
      makeOrderNote(
        `${ancillaryAfterIend.length} 个数据块位于 IEND 之后`,
        `${ancillaryAfterIend.length} chunk(s) after IEND`,
        `数据块 ${names.join(", ")}${suffixZh} 位于结束标记 IEND 之后，流式解码器已提前停止并忽略它们`,
        `Chunk(s) ${names.join(", ")}${suffixEn} appear after IEND and were ignored by the stream decoder`,
        affectsVisuals,
        "IEND"
      )
    );
  }

  if (mutedIdatCount > 0) {
    orderEffectNotes.push(
      makeOrderNote(
        `已屏蔽 ${mutedIdatCount} 个 IDAT 块`,
        `${mutedIdatCount} IDAT chunk(s) muted`,
        `当前有 ${mutedIdatCount} 个像素数据块被临时屏蔽，解码器仅读取剩余像素流`,
        `${mutedIdatCount} IDAT chunk(s) are muted; decoder reads only remaining pixel stream`,
        true,
        "IDAT"
      )
    );
  }

  let fallbackPalette = null;
  let usedGrayscaleFallback = false;
  if (ihdr.colorType === COLOR_TYPE.INDEXED && (!paletteRgb || paletteRgb.length === 0)) {
    usedGrayscaleFallback = true;
    fallbackPalette = buildGrayscaleFallbackPalette(ihdr, doc);
    if (!plteAfterIdat) {
      if (plteMuted) {
        orderEffectNotes.push(
          makeOrderNote(
            "PLTE 调色板已屏蔽（灰度退化）",
            "PLTE palette muted (grayscale fallback)",
            "调色板 PLTE 已被临时屏蔽，画面退化为原始索引灰度",
            "PLTE palette chunk is muted — rendering raw grayscale palette indices",
            true,
            "PLTE"
          )
        );
      } else {
        orderEffectNotes.push(
          makeOrderNote(
            "缺少调色板 PLTE（灰度退化）",
            "Missing PLTE palette (grayscale fallback)",
            "索引色 PNG 缺少有效调色板 PLTE，画面退化为原始索引灰度",
            "Indexed PNG has no active PLTE before IDAT — rendering raw grayscale palette indices",
            true,
            "PLTE"
          )
        );
      }
    }
  }

  if (idatSlices.length === 0) {
    throw new LovelyPngError("MISSING_IDAT", "PNG document does not contain any active IDAT chunks");
  }

  return {
    ihdr,
    paletteRgb,
    fallbackPalette,
    usedGrayscaleFallback,
    trnsRaw,
    gamma,
    bkgdRgb,
    phys,
    hasSrgb,
    hasIccp,
    idatSlices,
    warnings,
    orderEffectNotes,
  };
}

function concatSlices(slices) {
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

function slicesEqualConcat(a, b) {
  let ta = 0;
  let tb = 0;
  for (const s of a) ta += s.length;
  for (const s of b) tb += s.length;
  if (ta !== tb) return false;
  let ia = 0,
    oa = 0,
    ib = 0,
    ob = 0;
  while (ia < a.length && ib < b.length) {
    if (oa === a[ia].length) {
      ia++;
      oa = 0;
      continue;
    }
    if (ob === b[ib].length) {
      ib++;
      ob = 0;
      continue;
    }
    const n = Math.min(a[ia].length - oa, b[ib].length - ob);
    const sa = a[ia];
    const sb = b[ib];
    for (let k = 0; k < n; k++) {
      if (sa[oa + k] !== sb[ob + k]) return false;
    }
    oa += n;
    ob += n;
  }
  return true;
}

function bytesEqualOptional(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function palettesEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1] || a[i][2] !== b[i][2]) return false;
  }
  return true;
}

function ihdrEqual(a, b) {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.bitDepth === b.bitDepth &&
    a.colorType === b.colorType &&
    a.compression === b.compression &&
    a.filter === b.filter &&
    a.interlace === b.interlace
  );
}

function isIdentityGamma(gamma) {
  if (gamma === null || !Number.isFinite(gamma) || gamma <= 0) return true;
  return Math.abs(1.0 / (gamma * 2.2) - 1.0) <= 1e-3;
}

function unfilterScanline(filter, src, srcOff, len, prev, dst, bpp, rowIndex, warnings) {
  switch (filter) {
    case 0:
      for (let i = 0; i < len; i++) dst[i] = src[srcOff + i];
      break;
    case 1:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? dst[i - bpp] : 0;
        dst[i] = (src[srcOff + i] + left) & 0xff;
      }
      break;
    case 2:
      for (let i = 0; i < len; i++) {
        dst[i] = (src[srcOff + i] + prev[i]) & 0xff;
      }
      break;
    case 3:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? dst[i - bpp] : 0;
        const up = prev[i];
        dst[i] = (src[srcOff + i] + ((left + up) >>> 1)) & 0xff;
      }
      break;
    case 4:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? dst[i - bpp] : 0;
        const up = prev[i];
        const upLeft = i >= bpp ? prev[i - bpp] : 0;
        dst[i] = (src[srcOff + i] + paethPredictor(left, up, upLeft)) & 0xff;
      }
      break;
    default:
      if (warnings.length < 16) {
        warnings.push(
          `Invalid PNG filter type ${filter} on scanline ${rowIndex}; falling back to None.`
        );
      }
      for (let i = 0; i < len; i++) dst[i] = src[srcOff + i];
      break;
  }
}

function unpackScanlineIntoImage(
  ihdr,
  row,
  pixelWidth,
  xStart,
  xStep,
  destY,
  paletteRgb,
  trnsRaw,
  trnsGray,
  trnsRgb,
  applyTrns,
  image,
  paletteIndices,
  state,
  warnings
) {
  const imgW = image.width;
  const rowPixelBase = destY * imgW;
  const out = image.data;
  const ct = ihdr.colorType;
  const bd = ihdr.bitDepth;

  if (ct === COLOR_TYPE.GRAYSCALE) {
    if (bd === 1 || bd === 2 || bd === 4) {
      const mask = (1 << bd) - 1;
      const scale = bd === 1 ? 255 : bd === 2 ? 85 : 17;
      const perByte = 8 / bd;
      for (let px = 0; px < pixelWidth; px++) {
        const byte = row[(px / perByte) | 0];
        const shift = 8 - bd * (1 + (px % perByte));
        const sample = (byte >>> shift) & mask;
        const g = sample * scale;
        const alpha = applyTrns && trnsGray !== null && trnsGray === sample ? 0 : 255;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = alpha;
      }
    } else if (bd === 8) {
      for (let px = 0; px < pixelWidth; px++) {
        const g = row[px];
        const alpha = applyTrns && trnsGray !== null && trnsGray === g ? 0 : 255;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = alpha;
      }
    } else if (bd === 16) {
      for (let px = 0; px < pixelWidth; px++) {
        const v16 = (row[px * 2] << 8) | row[px * 2 + 1];
        const g = v16 >>> 8;
        const alpha = applyTrns && trnsGray !== null && trnsGray === v16 ? 0 : 255;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = alpha;
      }
    }
  } else if (ct === COLOR_TYPE.RGB) {
    if (bd === 8) {
      for (let px = 0; px < pixelWidth; px++) {
        const r = row[px * 3];
        const g = row[px * 3 + 1];
        const b = row[px * 3 + 2];
        const alpha =
          applyTrns && trnsRgb !== null && trnsRgb[0] === r && trnsRgb[1] === g && trnsRgb[2] === b
            ? 0
            : 255;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = alpha;
      }
    } else if (bd === 16) {
      for (let px = 0; px < pixelWidth; px++) {
        const off = px * 6;
        const r16 = (row[off] << 8) | row[off + 1];
        const g16 = (row[off + 2] << 8) | row[off + 3];
        const b16 = (row[off + 4] << 8) | row[off + 5];
        const alpha =
          applyTrns &&
          trnsRgb !== null &&
          trnsRgb[0] === r16 &&
          trnsRgb[1] === g16 &&
          trnsRgb[2] === b16
            ? 0
            : 255;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = r16 >>> 8;
        out[o + 1] = g16 >>> 8;
        out[o + 2] = b16 >>> 8;
        out[o + 3] = alpha;
      }
    }
  } else if (ct === COLOR_TYPE.INDEXED) {
    const mask = bd === 8 ? 0xff : (1 << bd) - 1;
    const perByte = 8 / bd;
    const pal = paletteRgb || [];
    const palLen = pal.length;
    const trnsLen = trnsRaw ? trnsRaw.length : 0;
    for (let px = 0; px < pixelWidth; px++) {
      let idx;
      if (bd === 8) {
        idx = row[px];
      } else {
        const byte = row[(px / perByte) | 0];
        const shift = 8 - bd * (1 + (px % perByte));
        idx = (byte >>> shift) & mask;
      }
      let r, g, b;
      if (idx < palLen) {
        const c = pal[idx];
        r = c[0];
        g = c[1];
        b = c[2];
      } else {
        if (!state.paletteOobWarned) {
          state.paletteOobWarned = true;
          warnings.push(
            `Indexed pixel referenced out-of-range palette index ${idx} (PLTE has ${palLen} entries).`
          );
        }
        r = 255;
        g = 0;
        b = 255;
      }
      const alpha = applyTrns && trnsRaw && idx < trnsLen ? trnsRaw[idx] : 255;
      const pixelIdx = rowPixelBase + xStart + px * xStep;
      if (paletteIndices) paletteIndices[pixelIdx] = idx;
      const o = pixelIdx * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = alpha;
    }
  } else if (ct === COLOR_TYPE.GRAYSCALE_ALPHA) {
    if (bd === 8) {
      for (let px = 0; px < pixelWidth; px++) {
        const g = row[px * 2];
        const a = row[px * 2 + 1];
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = a;
      }
    } else if (bd === 16) {
      for (let px = 0; px < pixelWidth; px++) {
        const g = row[px * 4];
        const a = row[px * 4 + 2];
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = a;
      }
    }
  } else if (ct === COLOR_TYPE.RGBA) {
    if (bd === 8) {
      for (let px = 0; px < pixelWidth; px++) {
        const off = px * 4;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = row[off];
        out[o + 1] = row[off + 1];
        out[o + 2] = row[off + 2];
        out[o + 3] = row[off + 3];
      }
    } else if (bd === 16) {
      for (let px = 0; px < pixelWidth; px++) {
        const off = px * 8;
        const o = (rowPixelBase + xStart + px * xStep) * 4;
        out[o] = row[off];
        out[o + 1] = row[off + 2];
        out[o + 2] = row[off + 4];
        out[o + 3] = row[off + 6];
      }
    }
  }
}

function fillPartialMissingRowsPattern(image, startRow) {
  for (let y = startRow; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      let px;
      if (y === startRow) {
        px = [239, 108, 92, 215];
      } else if (((Math.floor(x / 6) + Math.floor(y / 6)) & 1) === 0) {
        px = [38, 42, 52, 130];
      } else {
        px = [26, 29, 36, 68];
      }
      setPixel(image, x, y, px);
    }
  }
}

/**
 * Decompresses, unfilters, and unpacks an `IDAT` (or APNG `fdAT` / CgBI raw) pixel stream.
 *
 * @param {Uint8Array} rawBytes Compressed zlib (or raw deflate if `opts.rawDeflate`) stream
 * @param {object} ihdr Parsed IHDR metadata
 * @param {{
 *   paletteRgb?: Array<[number, number, number]> | null,
 *   trnsRaw?: Uint8Array | null,
 *   applyTrns?: boolean,
 *   diagnosticPartial?: boolean,
 *   rawDeflate?: boolean,
 * }} [opts]
 */
export function decodeIdatStream(rawBytes, ihdr, opts = {}) {
  const paletteRgb = opts.paletteRgb || null;
  const trnsRaw = opts.trnsRaw || null;
  const applyTrns = opts.applyTrns !== false;
  const diagnosticPartial = Boolean(opts.diagnosticPartial);
  const rawDeflate = Boolean(opts.rawDeflate);

  const pixelCount = validateIhdrForDecode(ihdr);
  const expectedRawLen = expectedDecompressedSize(ihdr);
  const capLen = expectedRawLen + 1;

  const inf = inflatePartial(rawBytes, {
    format: rawDeflate ? "raw" : "zlib",
    maxBytes: capLen,
  });

  const warnings = [];
  let decompressed = inf.data;
  const actualDecompressedLen = decompressed.length;

  if (inf.error && !inf.limitExceeded) {
    if (actualDecompressedLen === 0) {
      throw new LovelyPngError("DECOMPRESSION_FAILED", inf.error);
    }
    warnings.push(
      `Zlib stream ended early (${inf.error}); displaying partial decoded scanlines.`
    );
  }

  let partialRows = null;
  if (actualDecompressedLen > expectedRawLen) {
    warnings.push(
      `Decompressed scanline stream exceeded expected size (${expectedRawLen} bytes); extra bytes ignored.`
    );
    decompressed = decompressed.subarray(0, expectedRawLen);
  } else if (actualDecompressedLen < expectedRawLen && !diagnosticPartial) {
    warnings.push(
      `Decompressed scanline data shorter than expected (${actualDecompressedLen} < ${expectedRawLen}); zero-padding remainder.`
    );
    const padded = new Uint8Array(expectedRawLen);
    padded.set(decompressed);
    decompressed = padded;
  }

  const image = createRgbaBuffer(ihdr.width, ihdr.height);
  const paletteIndices =
    ihdr.colorType === COLOR_TYPE.INDEXED ? new Uint8Array(pixelCount) : null;

  const bpp = filterBpp(ihdr);
  const trnsGray = trnsRaw && trnsRaw.length >= 2 ? readU16Be(trnsRaw, 0) : null;
  const trnsRgb =
    trnsRaw && trnsRaw.length >= 6
      ? [readU16Be(trnsRaw, 0), readU16Be(trnsRaw, 2), readU16Be(trnsRaw, 4)]
      : null;

  const rawFilterList = [];
  const state = { paletteOobWarned: false };
  let cursor = 0;

  if (!isInterlaced(ihdr)) {
    const stride = scanlineByteLen(ihdr, ihdr.width);
    const rowBytes = stride + 1;
    let rowsToDecode = ihdr.height;

    if (diagnosticPartial && actualDecompressedLen < expectedRawLen) {
      const recovered = Math.min(ihdr.height, Math.floor(actualDecompressedLen / rowBytes));
      if (recovered === 0) {
        throw new LovelyPngError(
          "DECOMPRESSION_FAILED",
          inf.error ||
            `IDAT stream truncated before first complete scanline (${actualDecompressedLen} < ${rowBytes} bytes)`
        );
      }
      if (recovered < ihdr.height) {
        partialRows = [recovered, ihdr.height];
        warnings.push(
          `Decompressed ${recovered} / ${ihdr.height} scanlines (${actualDecompressedLen} / ${expectedRawLen} bytes).`
        );
      }
      rowsToDecode = recovered;
    }

    let prevRow = new Uint8Array(stride);
    let currRow = new Uint8Array(stride);

    for (let y = 0; y < rowsToDecode; y++) {
      const filter = decompressed[cursor++];
      rawFilterList.push(filter);
      unfilterScanline(filter, decompressed, cursor, stride, prevRow, currRow, bpp, y, warnings);
      cursor += stride;

      unpackScanlineIntoImage(
        ihdr,
        currRow,
        ihdr.width,
        0,
        1,
        y,
        paletteRgb,
        trnsRaw,
        trnsGray,
        trnsRgb,
        applyTrns,
        image,
        paletteIndices,
        state,
        warnings
      );

      const tmp = prevRow;
      prevRow = currRow;
      currRow = tmp;
    }

    if (partialRows) {
      fillPartialMissingRowsPattern(image, partialRows[0]);
    }
  } else {
    // Adam7 7-pass interlacing
    const isTruncated = diagnosticPartial && actualDecompressedLen < expectedRawLen;
    let totalPassRows = 0;
    let decodedPassRows = 0;
    let stoppedEarly = false;

    for (let pass = 0; pass < 7; pass++) {
      const xStart = ADAM7_X_START[pass];
      const xStep = ADAM7_X_STEP[pass];
      const yStart = ADAM7_Y_START[pass];
      const yStep = ADAM7_Y_STEP[pass];
      if (ihdr.width <= xStart || ihdr.height <= yStart) continue;

      const passW = divCeil(ihdr.width - xStart, xStep);
      const passH = divCeil(ihdr.height - yStart, yStep);
      totalPassRows += passH;
      const stride = scanlineByteLen(ihdr, passW);
      const rowBytes = stride + 1;

      if (stoppedEarly) continue;

      let prevRow = new Uint8Array(stride);
      let currRow = new Uint8Array(stride);

      for (let py = 0; py < passH; py++) {
        if (cursor + rowBytes > decompressed.length) {
          stoppedEarly = true;
          break;
        }
        const filter = decompressed[cursor++];
        rawFilterList.push(filter);
        unfilterScanline(
          filter,
          decompressed,
          cursor,
          stride,
          prevRow,
          currRow,
          bpp,
          rawFilterList.length - 1,
          warnings
        );
        cursor += stride;

        const destY = yStart + py * yStep;
        unpackScanlineIntoImage(
          ihdr,
          currRow,
          passW,
          xStart,
          xStep,
          destY,
          paletteRgb,
          trnsRaw,
          trnsGray,
          trnsRgb,
          applyTrns,
          image,
          paletteIndices,
          state,
          warnings
        );

        decodedPassRows++;
        const tmp = prevRow;
        prevRow = currRow;
        currRow = tmp;
      }
    }

    if (isTruncated && stoppedEarly) {
      if (decodedPassRows === 0) {
        throw new LovelyPngError(
          "DECOMPRESSION_FAILED",
          inf.error || "Interlaced IDAT stream truncated before first complete scanline"
        );
      }
      const estRows = Math.min(
        Math.max(1, ihdr.height - 1),
        Math.max(1, Math.floor((decodedPassRows * ihdr.height) / Math.max(1, totalPassRows)))
      );
      partialRows = [estRows, ihdr.height];
      warnings.push(
        `Interlaced IDAT stream ended early (${decodedPassRows} / ${totalPassRows} pass scanlines decoded).`
      );
    }
  }

  return {
    image,
    rawFilters: Uint8Array.from(rawFilterList),
    paletteIndices,
    warnings,
    partialRows,
    decompressedLength: actualDecompressedLen,
    bytesConsumed: inf.bytesConsumed,
    truncated: inf.truncated && !inf.limitExceeded,
  };
}

function applyPreviewOptions(image, options, fileGamma, fileBkgd, paletteIndices) {
  const data = image.data;

  // 1. Gamma curve shift (standard viewing gamma 2.2 => file gamma 1/2.2 is identity)
  let activeGamma = null;
  if (options.overrideGamma !== null && options.overrideGamma !== undefined) {
    if (Number.isFinite(options.overrideGamma) && options.overrideGamma > 0) {
      activeGamma = options.overrideGamma;
    }
  } else if (options.applyGamma && fileGamma !== null && Number.isFinite(fileGamma) && fileGamma > 0) {
    activeGamma = fileGamma;
  }

  if (activeGamma !== null) {
    const exponent = 1.0 / (activeGamma * 2.2);
    if (Math.abs(exponent - 1.0) > 1e-3) {
      const lut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const mapped = Math.min(1, Math.max(0, Math.pow(i / 255.0, exponent)));
        lut[i] = Math.floor(mapped * 255.0 + 0.5);
      }
      for (let i = 0; i < data.length; i += 4) {
        data[i] = lut[data[i]];
        data[i + 1] = lut[data[i + 1]];
        data[i + 2] = lut[data[i + 2]];
      }
    }
  }

  // 2. bKGD / custom background matte compositing
  const bkgdMatte = options.overrideBkgd || (options.applyBkgd ? fileBkgd : null);
  if (bkgdMatte) {
    const br = bkgdMatte[0];
    const bg = bkgdMatte[1];
    const bb = bkgdMatte[2];
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      const inv = 255 - a;
      data[i] = ((data[i] * a + br * inv + 127) / 255) | 0;
      data[i + 1] = ((data[i + 1] * a + bg * inv + 127) / 255) | 0;
      data[i + 2] = ((data[i + 2] * a + bb * inv + 127) / 255) | 0;
      data[i + 3] = 255;
    }
  }

  // 3. Highlight specific palette index
  if (
    options.highlightPaletteIndex !== null &&
    options.highlightPaletteIndex !== undefined &&
    paletteIndices
  ) {
    const target = options.highlightPaletteIndex;
    const w = image.width;
    const h = image.height;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const off = i * 4;
        if (paletteIndices[i] === target) {
          const isEdge =
            (x > 0 && paletteIndices[i - 1] !== target) ||
            (x + 1 < w && paletteIndices[i + 1] !== target) ||
            (y > 0 && paletteIndices[i - w] !== target) ||
            (y + 1 < h && paletteIndices[i + w] !== target);
          if (isEdge) {
            data[off] = (data[off] + 255) >>> 1;
            data[off + 1] = (data[off + 1] + 96) >>> 1;
            data[off + 2] = (data[off + 2] + 140) >>> 1;
            data[off + 3] = 255;
          } else if (data[off + 3] < 96) {
            data[off] = 255;
            data[off + 1] = 104;
            data[off + 2] = 148;
            data[off + 3] = 210;
          }
        } else {
          const r = data[off];
          const g = data[off + 1];
          const b = data[off + 2];
          const luma = (r * 77 + g * 150 + b * 29) >>> 8;
          data[off] = ((luma * 2 + r) / 10) | 0;
          data[off + 1] = ((luma * 2 + g) / 10) | 0;
          data[off + 2] = ((luma * 2 + b) / 10) | 0;
        }
      }
    }
  }

  // 4. Highlight transparent / semi-transparent pixels
  if (options.highlightTransparent) {
    const w = image.width;
    const totalPixels = data.length / 4;
    for (let i = 0; i < totalPixels; i++) {
      const off = i * 4;
      const a = data[off + 3];
      if (a === 0) {
        const x = i % w;
        const y = (i / w) | 0;
        const checker = ((Math.floor(x / 6) + Math.floor(y / 6)) & 1) === 0;
        if (checker) {
          data[off] = 255;
          data[off + 1] = 92;
          data[off + 2] = 138;
          data[off + 3] = 185;
        } else {
          data[off] = 255;
          data[off + 1] = 148;
          data[off + 2] = 178;
          data[off + 3] = 135;
        }
      } else if (a < 255) {
        const t = 255 - a;
        data[off] = ((data[off] * (255 - t) + 32 * t) / 255) | 0;
        data[off + 1] = ((data[off + 1] * (255 - t) + 216 * t) / 255) | 0;
        data[off + 2] = ((data[off + 2] * (255 - t) + 235 * t) / 255) | 0;
        data[off + 3] = 255;
      }
    }
  }

  // 5. Channel isolation / matte view
  const ch = options.channel || CHANNEL_VIEW.rgba;
  if (ch === CHANNEL_VIEW.red) {
    for (let i = 0; i < data.length; i += 4) {
      const v = data[i];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  } else if (ch === CHANNEL_VIEW.green) {
    for (let i = 0; i < data.length; i += 4) {
      const v = data[i + 1];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  } else if (ch === CHANNEL_VIEW.blue) {
    for (let i = 0; i < data.length; i += 4) {
      const v = data[i + 2];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  } else if (ch === CHANNEL_VIEW.alpha) {
    for (let i = 0; i < data.length; i += 4) {
      const v = data[i + 3];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  } else if (ch === CHANNEL_VIEW.matte || (typeof ch === "object" && ch.type === "matte")) {
    const bg = (typeof ch === "object" && ch.rgb) || options.matteColor || [255, 255, 255];
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      const inv = 255 - a;
      data[i] = ((data[i] * a + bg[0] * inv + 127) / 255) | 0;
      data[i + 1] = ((data[i + 1] * a + bg[1] * inv + 127) / 255) | 0;
      data[i + 2] = ((data[i + 2] * a + bg[2] * inv + 127) / 255) | 0;
      data[i + 3] = 255;
    }
  }
}

/**
 * Decodes a `PngDocument` into an RGBA8 image plus sideband metadata, faithfully simulating
 * PNG streaming chunk-order rules, non-destructive chunk muting, and partial IDAT recovery.
 */
export function decodeDocument(doc, previewOptions = {}) {
  const options = defaultPreviewOptions(previewOptions);
  const scan = scanDocumentStream(doc, options);
  const idatBytes = concatSlices(scan.idatSlices);
  const activePalette = scan.paletteRgb || scan.fallbackPalette;

  const raw = decodeIdatStream(idatBytes, scan.ihdr, {
    paletteRgb: activePalette,
    trnsRaw: scan.trnsRaw,
    applyTrns: options.applyTrns,
    diagnosticPartial: true,
  });

  const warnings = [...scan.warnings, ...raw.warnings];
  const orderEffectNotes = [...scan.orderEffectNotes];

  if (raw.partialRows) {
    const [rec, total] = raw.partialRows;
    orderEffectNotes.push(
      makeOrderNote(
        `像素流在第 ${rec} / ${total} 行中断`,
        `IDAT stream broke at row ${rec} / ${total}`,
        `像素流在第 ${rec} / ${total} 行中断（IDAT 乱序或被截断），实时展示可解码区域`,
        `IDAT stream broke at row ${rec} / ${total} (reordered or truncated) — showing partial decode`,
        true,
        "IDAT"
      )
    );
  }

  applyPreviewOptions(raw.image, options, scan.gamma, scan.bkgdRgb, raw.paletteIndices);

  return {
    image: raw.image,
    rawFilters: raw.rawFilters,
    paletteIndices: raw.paletteIndices,
    paletteRgb: scan.paletteRgb,
    trnsRaw: scan.trnsRaw,
    gamma: scan.gamma,
    bkgdRgb: scan.bkgdRgb,
    phys: scan.phys,
    hasSrgb: scan.hasSrgb,
    hasIccp: scan.hasIccp,
    ihdr: scan.ihdr,
    warnings,
    orderEffectNotes,
    partialRows: raw.partialRows,
  };
}

/**
 * Fast nearest-neighbor RGBA downscaler for smooth live preview rendering.
 */
export function downscaleRgbaFast(img, maxDim) {
  if (
    !maxDim ||
    maxDim <= 0 ||
    (img.width <= maxDim && img.height <= maxDim) ||
    img.width === 0 ||
    img.height === 0
  ) {
    return cloneRgbaBuffer(img);
  }
  const scale = maxDim / Math.max(img.width, img.height);
  const newW = Math.max(1, Math.round(img.width * scale));
  const newH = Math.max(1, Math.round(img.height * scale));
  const out = createRgbaBuffer(newW, newH);
  const src = img.data;
  const dst = out.data;
  const srcW = img.width;
  const srcH = img.height;

  for (let dy = 0; dy < newH; dy++) {
    const sy = Math.floor((dy * srcH) / newH);
    const srcRow = sy * srcW;
    const dstRow = dy * newW;
    for (let dx = 0; dx < newW; dx++) {
      const sx = Math.floor((dx * srcW) / newW);
      const sOff = (srcRow + sx) * 4;
      const dOff = (dstRow + dx) * 4;
      dst[dOff] = src[sOff];
      dst[dOff + 1] = src[sOff + 1];
      dst[dOff + 2] = src[sOff + 2];
      dst[dOff + 3] = src[sOff + 3];
    }
  }
  return out;
}

function downscalePaletteIndicesFast(indices, srcW, srcH, newW, newH) {
  const out = new Uint8Array(newW * newH);
  for (let dy = 0; dy < newH; dy++) {
    const sy = Math.floor((dy * srcH) / newH);
    const srcRow = sy * srcW;
    const dstRow = dy * newW;
    for (let dx = 0; dx < newW; dx++) {
      const sx = Math.floor((dx * srcW) / newW);
      out[dstRow + dx] = indices[srcRow + sx];
    }
  }
  return out;
}

/**
 * Fast preview decoder: reuses `cachedBase` (`{ doc, decoded }`) without re-inflating when
 * active pixel-bearing chunks match, and downscales images exceeding `maxDim` prior to
 * post-processing.
 */
export function decodeDocumentFastPreview(doc, maxDim = 1024, previewOptions = {}, cachedBase = null) {
  const options = defaultPreviewOptions(previewOptions);
  const scan = scanDocumentStream(doc, options);
  const shouldDownscale =
    maxDim > 0 && (scan.ihdr.width > maxDim || scan.ihdr.height > maxDim);

  // Fast path: reuse cached base decode when pixel-bearing chunks are unchanged
  if (cachedBase && cachedBase.doc && cachedBase.decoded) {
    const baseOut = cachedBase.decoded;
    if (
      !baseOut.partialRows &&
      ihdrEqual(baseOut.ihdr, scan.ihdr) &&
      baseOut.image.width === scan.ihdr.width &&
      baseOut.image.height === scan.ihdr.height
    ) {
      try {
        const baseScan = scanDocumentStream(cachedBase.doc, defaultPreviewOptions());
        const curEffTrns = options.applyTrns ? scan.trnsRaw : null;
        const samePixels =
          slicesEqualConcat(baseScan.idatSlices, scan.idatSlices) &&
          palettesEqual(baseScan.paletteRgb, scan.paletteRgb) &&
          baseScan.usedGrayscaleFallback === scan.usedGrayscaleFallback &&
          bytesEqualOptional(baseScan.trnsRaw, curEffTrns);

        if (samePixels) {
          const exactReuse =
            baseOut.gamma === scan.gamma &&
            options.applyGamma &&
            options.overrideGamma === null &&
            !options.applyBkgd &&
            !options.overrideBkgd &&
            options.channel === CHANNEL_VIEW.rgba &&
            options.highlightPaletteIndex === null &&
            !options.highlightTransparent;

          if (exactReuse || isIdentityGamma(baseOut.gamma)) {
            let image;
            let paletteIndices;
            if (shouldDownscale) {
              image = downscaleRgbaFast(baseOut.image, maxDim);
              paletteIndices = baseOut.paletteIndices
                ? downscalePaletteIndicesFast(
                    baseOut.paletteIndices,
                    baseOut.image.width,
                    baseOut.image.height,
                    image.width,
                    image.height
                  )
                : null;
            } else {
              image = cloneRgbaBuffer(baseOut.image);
              paletteIndices = baseOut.paletteIndices ? new Uint8Array(baseOut.paletteIndices) : null;
            }
            if (!exactReuse) {
              applyPreviewOptions(image, options, scan.gamma, scan.bkgdRgb, paletteIndices);
            }
            return {
              image,
              rawFilters: new Uint8Array(baseOut.rawFilters),
              paletteIndices,
              paletteRgb: scan.paletteRgb,
              trnsRaw: scan.trnsRaw,
              gamma: scan.gamma,
              bkgdRgb: scan.bkgdRgb,
              phys: scan.phys,
              hasSrgb: scan.hasSrgb,
              hasIccp: scan.hasIccp,
              ihdr: scan.ihdr,
              warnings: scan.warnings,
              orderEffectNotes: scan.orderEffectNotes,
              partialRows: null,
            };
          }
        }
      } catch {
        // Fall through to full decode
      }
    }
  }

  const idatBytes = concatSlices(scan.idatSlices);
  const activePalette = scan.paletteRgb || scan.fallbackPalette;
  const raw = decodeIdatStream(idatBytes, scan.ihdr, {
    paletteRgb: activePalette,
    trnsRaw: scan.trnsRaw,
    applyTrns: options.applyTrns,
    diagnosticPartial: true,
  });

  const warnings = [...scan.warnings, ...raw.warnings];
  const orderEffectNotes = [...scan.orderEffectNotes];
  if (raw.partialRows) {
    const [rec, total] = raw.partialRows;
    orderEffectNotes.push(
      makeOrderNote(
        `像素流在第 ${rec} / ${total} 行中断`,
        `IDAT stream broke at row ${rec} / ${total}`,
        `像素流在第 ${rec} / ${total} 行中断（IDAT 乱序或被截断），实时展示可解码区域`,
        `IDAT stream broke at row ${rec} / ${total} (reordered or truncated) — showing partial decode`,
        true,
        "IDAT"
      )
    );
  }

  let image = raw.image;
  let paletteIndices = raw.paletteIndices;
  if (shouldDownscale) {
    const origW = image.width;
    const origH = image.height;
    image = downscaleRgbaFast(image, maxDim);
    paletteIndices = paletteIndices
      ? downscalePaletteIndicesFast(paletteIndices, origW, origH, image.width, image.height)
      : null;
  }

  applyPreviewOptions(image, options, scan.gamma, scan.bkgdRgb, paletteIndices);

  return {
    image,
    rawFilters: raw.rawFilters,
    paletteIndices,
    paletteRgb: scan.paletteRgb,
    trnsRaw: scan.trnsRaw,
    gamma: scan.gamma,
    bkgdRgb: scan.bkgdRgb,
    phys: scan.phys,
    hasSrgb: scan.hasSrgb,
    hasIccp: scan.hasIccp,
    ihdr: scan.ihdr,
    warnings,
    orderEffectNotes,
    partialRows: raw.partialRows,
  };
}

/**
 * Renders a visual pixel-difference heatmap comparing `imgA` and `imgB`.
 * Identical pixels are dimmed dark gray; subtle deltas highlight cyan, moderate gold, large coral red.
 */
export function renderDiffHeatmap(imgA, imgB) {
  const w = Math.max(imgA.width, imgB.width);
  const h = Math.max(imgA.height, imgB.height);
  const out = createRgbaBuffer(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ca = getPixel(imgA, x, y);
      const cb = getPixel(imgB, x, y);
      let color;
      if (ca && cb) {
        const maxD = Math.max(
          Math.abs(ca[0] - cb[0]),
          Math.abs(ca[1] - cb[1]),
          Math.abs(ca[2] - cb[2]),
          Math.abs(ca[3] - cb[3])
        );
        if (maxD === 0) {
          const luma = (ca[0] * 77 + ca[1] * 150 + ca[2] * 29) >>> 8;
          const dim = Math.min(255, (luma >>> 2) + 14);
          color = [dim, dim, Math.min(255, dim + 6), 255];
        } else if (maxD <= 8) {
          const t = Math.floor((maxD * 255) / 8);
          color = [40, Math.min(255, 210 + Math.floor(t / 6)), 255, 255];
        } else if (maxD <= 64) {
          const t = Math.floor(((maxD - 8) * 255) / 56);
          color = [255, Math.max(0, 220 - Math.floor(t / 3)), Math.max(0, 64 - Math.floor(t / 5)), 255];
        } else {
          color = [255, 58, 92, 255];
        }
      } else {
        color = [255, 0, 180, 255];
      }
      setPixel(out, x, y, color);
    }
  }
  return out;
}

/**
 * Renders a split-curtain side-by-side comparison of `imgA` (left) and `imgB` (right).
 */
export function renderSideBySidePreview(imgA, imgB, splitRatio = 0.5) {
  const w = Math.max(imgA.width, imgB.width);
  const h = Math.max(imgA.height, imgB.height);
  const out = createRgbaBuffer(w, h);
  const clamped = Math.min(1, Math.max(0, Number.isFinite(splitRatio) ? splitRatio : 0.5));
  const splitX = Math.round(w * clamped);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let px;
      if (w > 2 && Math.abs(x - splitX) <= 1) {
        px = [255, 252, 246, 255];
      } else if (x < splitX) {
        px = getPixel(imgA, x, y) || [24, 24, 28, 255];
      } else {
        px = getPixel(imgB, x, y) || [24, 24, 28, 255];
      }
      setPixel(out, x, y, px);
    }
  }
  return out;
}

/**
 * Inspects a single pixel at `(x, y)` in a decoded document result.
 */
export function inspectPixel(decoded, x, y) {
  const rgba = getPixel(decoded.image, x, y);
  if (!rgba) return null;
  let paletteIndex = null;
  if (decoded.paletteIndices) {
    const idx = y * decoded.image.width + x;
    if (idx >= 0 && idx < decoded.paletteIndices.length) {
      paletteIndex = decoded.paletteIndices[idx];
    }
  }
  let scanlineFilter = null;
  if (decoded.ihdr && !isInterlaced(decoded.ihdr) && decoded.rawFilters && y < decoded.rawFilters.length) {
    scanlineFilter = decoded.rawFilters[y];
  }
  return {
    x,
    y,
    rgba,
    paletteIndex,
    scanlineFilter,
  };
}

// ---------------------------------------------------------------------------
// PNG Scanline Filtering & Encoding
// ---------------------------------------------------------------------------

function applyFilter(filter, row, prev, bpp, out) {
  const len = row.length;
  switch (filter) {
    case 0:
      out.set(row);
      break;
    case 1:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? row[i - bpp] : 0;
        out[i] = (row[i] - left) & 0xff;
      }
      break;
    case 2:
      for (let i = 0; i < len; i++) {
        out[i] = (row[i] - prev[i]) & 0xff;
      }
      break;
    case 3:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? row[i - bpp] : 0;
        const up = prev[i];
        out[i] = (row[i] - ((left + up) >>> 1)) & 0xff;
      }
      break;
    case 4:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? row[i - bpp] : 0;
        const up = prev[i];
        const upLeft = i >= bpp ? prev[i - bpp] : 0;
        out[i] = (row[i] - paethPredictor(left, up, upLeft)) & 0xff;
      }
      break;
    default:
      out.set(row);
      break;
  }
}

function resolveFilterStrategy(strategy) {
  if (strategy === "none" || strategy === 0) return { mode: "fixed", filter: 0 };
  if (strategy === "sub" || strategy === 1) return { mode: "fixed", filter: 1 };
  if (strategy === "up" || strategy === 2) return { mode: "fixed", filter: 2 };
  if (strategy === "average" || strategy === 3) return { mode: "fixed", filter: 3 };
  if (strategy === "paeth" || strategy === 4) return { mode: "fixed", filter: 4 };
  if (Array.isArray(strategy) || strategy instanceof Uint8Array) {
    return { mode: "perRow", filters: strategy };
  }
  if (strategy && typeof strategy === "object" && strategy.perRow) {
    return { mode: "perRow", filters: strategy.perRow };
  }
  return { mode: "adaptive" };
}

function normalizeRowsInput(input, ihdr, stride) {
  const height = ihdr.height;
  if (Array.isArray(input)) {
    if (input.length !== height) {
      throw new LovelyPngError(
        "INVALID_SCANLINE_LENGTH",
        `Expected ${height} scanline rows, got ${input.length}`
      );
    }
    return input.map((r) => {
      const u = r instanceof Uint8Array ? r : Uint8Array.from(r);
      if (u.length !== stride) {
        throw new LovelyPngError(
          "INVALID_SCANLINE_LENGTH",
          `Expected scanline length ${stride}, got ${u.length}`
        );
      }
      return u;
    });
  }
  const flat =
    input && input.data && ArrayBuffer.isView(input.data)
      ? new Uint8Array(input.data.buffer, input.data.byteOffset, input.data.byteLength)
      : ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : null;
  if (!flat) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Expected RGBA buffer, flat Uint8Array, or row array");
  }
  const expected = height * stride;
  if (flat.length !== expected) {
    throw new LovelyPngError(
      "INVALID_SCANLINE_LENGTH",
      `Expected ${expected} raw pixel bytes (${height}x${stride}), got ${flat.length}`
    );
  }
  const rows = new Array(height);
  for (let y = 0; y < height; y++) {
    rows[y] = flat.subarray(y * stride, (y + 1) * stride);
  }
  return rows;
}

/**
 * Filters and zlib-compresses scanline pixel data into an `IDAT` byte stream.
 *
 * @param {object | Uint8Array | Uint8Array[]} rgbaOrRows
 * @param {object} ihdr
 * @param {'none'|'sub'|'up'|'average'|'paeth'|'adaptive'|number|number[]|Uint8Array|{perRow: number[]|Uint8Array}} [filterStrategy='adaptive']
 * @param {number} [level=6]
 * @returns {Uint8Array}
 */
export function encodeScanlinesToIdat(rgbaOrRows, ihdr, filterStrategy = "adaptive", level = 6) {
  const stride = scanlineByteLen(ihdr, ihdr.width);
  const bpp = filterBpp(ihdr);
  const rows = normalizeRowsInput(rgbaOrRows, ihdr, stride);
  const strat = resolveFilterStrategy(filterStrategy);

  const filtered = new Uint8Array(rows.length * (1 + stride));
  const zeroPrev = new Uint8Array(stride);
  const scratch = new Uint8Array(stride);
  const bestBuf = new Uint8Array(stride);

  let outOff = 0;
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    const prev = y === 0 ? zeroPrev : rows[y - 1];

    if (strat.mode === "fixed") {
      const f = Math.min(4, Math.max(0, strat.filter));
      applyFilter(f, row, prev, bpp, scratch);
      filtered[outOff++] = f;
      filtered.set(scratch, outOff);
      outOff += stride;
    } else if (strat.mode === "perRow") {
      const f = Math.min(4, Math.max(0, y < strat.filters.length ? strat.filters[y] : 0));
      applyFilter(f, row, prev, bpp, scratch);
      filtered[outOff++] = f;
      filtered.set(scratch, outOff);
      outOff += stride;
    } else {
      let bestFilter = 0;
      let bestScore = Infinity;
      for (let f = 0; f <= 4; f++) {
        applyFilter(f, row, prev, bpp, scratch);
        let score = 0;
        for (let i = 0; i < stride; i++) {
          const b = scratch[i];
          score += b < 128 ? b : 256 - b;
        }
        if (score < bestScore) {
          bestScore = score;
          bestFilter = f;
          bestBuf.set(scratch);
        }
      }
      filtered[outOff++] = bestFilter;
      filtered.set(bestBuf, outOff);
      outOff += stride;
    }
  }

  return zlibCompress(filtered, level);
}

/**
 * Encodes an RGBA8 buffer `{ width, height, data }` into standard PNG chunks (`IHDR`, `IDAT`, `IEND`).
 */
export function encodeRgbaToPngChunks(rgba, filterStrategy = "adaptive", level = 6) {
  if (!rgba || !rgba.data || !rgba.width || !rgba.height) {
    throw new LovelyPngError("INVALID_CHUNK_DATA", "Expected valid { width, height, data } RGBA buffer");
  }
  const expected = rgba.width * rgba.height * 4;
  if (rgba.data.length !== expected) {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `RGBA pixel buffer length mismatch: expected ${expected}, got ${rgba.data.length}`
    );
  }
  const ihdr = {
    width: rgba.width >>> 0,
    height: rgba.height >>> 0,
    bitDepth: 8,
    colorType: COLOR_TYPE.RGBA,
    compression: 0,
    filter: 0,
    interlace: 0,
  };
  const idat = encodeScanlinesToIdat(rgba, ihdr, filterStrategy, level);
  return [
    { type: "IHDR", data: encodeIhdrBytes(ihdr) },
    { type: "IDAT", data: idat },
    { type: "IEND", data: new Uint8Array(0) },
  ];
}

/**
 * Convenience helper to construct a complete `PngDocument` from an RGBA8 buffer `{ width, height, data }`.
 */
export function buildPngDocumentFromRgba(rgba, opts = {}) {
  const filterStrategy = opts.filterStrategy !== undefined ? opts.filterStrategy : "adaptive";
  const level = opts.level !== undefined ? opts.level : 6;
  const chunks = encodeRgbaToPngChunks(rgba, filterStrategy, level);
  const doc = PngDocument.newEmpty();
  for (const c of chunks) {
    doc.insertChunk(doc.chunks.length, c.type, c.data);
  }
  return doc;
}
