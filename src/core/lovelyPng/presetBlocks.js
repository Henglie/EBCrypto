/**
 * 7 built-in draggable preset PNG chunk blocks and cross-document chunk transfer utilities.
 * Automatically adapts `bKGD` payloads to the target document's color type, bit depth, and PLTE.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc } from "./zlibCodec.js";
import {
  COLOR_TYPE,
  LovelyPngError,
  chunkTypeToBytes,
  formatChunkTypeDisplay,
  getChunkTypeInfo,
} from "./types.js";

export const PRESET_BLOCK_KINDS = Object.freeze({
  brighterGamma: "brighterGamma",
  deeperGamma: "deeperGamma",
  creamBkgd: "creamBkgd",
  charcoalBkgd: "charcoalBkgd",
  standardSrgb: "standardSrgb",
  print300Dpi: "print300Dpi",
  studioComment: "studioComment",
});

const PRESET_SPECS = Object.freeze([
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.brighterGamma,
    chunkType: "gAMA",
    titleZh: "柔和提亮 (gAMA 0.65)",
    titleEn: "Brighter Curve (gAMA 0.65)",
    subtitleZh: "抬高画面中间调亮度，适合观察 gAMA 顺序生效与否",
    subtitleEn: "Lifts midtone brightness; great for testing live gAMA ordering",
    accentHex: "#F59E0B",
  }),
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.deeperGamma,
    chunkType: "gAMA",
    titleZh: "浓郁深沉 (gAMA 0.35)",
    titleEn: "Deeper Curve (gAMA 0.35)",
    subtitleZh: "压深画面中间调对比，移到 IDAT 后将立即失效",
    subtitleEn: "Deepens rich midtones; loses effect immediately if moved after IDAT",
    accentHex: "#8B5CF6",
  }),
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.creamBkgd,
    chunkType: "bKGD",
    titleZh: "暖纸衬底 (bKGD 暖米白)",
    titleEn: "Warm Paper Matte (bKGD)",
    subtitleZh: "为透明区域指定暖米白底色 (#FBF7F0)，自动适配当前色彩模式",
    subtitleEn: "Sets warm cream matte (#FBF7F0), auto-adapted to this PNG's color type",
    accentHex: "#E5A93C",
  }),
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.charcoalBkgd,
    chunkType: "bKGD",
    titleZh: "深炭衬底 (bKGD 深炭灰)",
    titleEn: "Charcoal Matte (bKGD)",
    subtitleZh: "为透明区域指定深炭灰底色 (#181C24)，自动适配当前色彩模式",
    subtitleEn: "Sets dark charcoal matte (#181C24), auto-adapted to this PNG's color type",
    accentHex: "#475569",
  }),
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.standardSrgb,
    chunkType: "sRGB",
    titleZh: "标准 sRGB 色彩",
    titleEn: "Standard sRGB",
    subtitleZh: "声明 Perceptual 标准 sRGB 色彩空间（1 字节）",
    subtitleEn: "Declares standard sRGB color space with perceptual intent (1 byte)",
    accentHex: "#10B981",
  }),
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.print300Dpi,
    chunkType: "pHYs",
    titleZh: "300 DPI 打印分辨率",
    titleEn: "300 DPI Print (pHYs)",
    subtitleZh: "写入 11811 像素/米物理尺寸，用于专业印刷排版",
    subtitleEn: "Writes 11,811 px/meter physical density (~300 DPI) for print layout",
    accentHex: "#0EA5E9",
  }),
  Object.freeze({
    kind: PRESET_BLOCK_KINDS.studioComment,
    chunkType: "tEXt",
    titleZh: "工作室签名注释 (tEXt)",
    titleEn: "Studio Comment (tEXt)",
    subtitleZh: "插入 Comment: Created with LovelyPNG Studio 元数据",
    subtitleEn: "Inserts Comment: Created with LovelyPNG Studio text metadata",
    accentHex: "#EC4899",
  }),
]);

const PRE_PLTE_TYPES = new Set([
  "gAMA",
  "sRGB",
  "iCCP",
  "cHRM",
  "sBIT",
  "cICP",
  "mDCV",
  "cLLI",
]);
const POST_PLTE_PRE_IDAT_TYPES = new Set(["tRNS", "bKGD", "hIST"]);
const PRE_IDAT_TYPES = new Set(["pHYs", "sPLT", "acTL"]);

const SINGLETON_PRESET_KINDS = new Set([
  PRESET_BLOCK_KINDS.brighterGamma,
  PRESET_BLOCK_KINDS.deeperGamma,
  PRESET_BLOCK_KINDS.creamBkgd,
  PRESET_BLOCK_KINDS.charcoalBkgd,
  PRESET_BLOCK_KINDS.standardSrgb,
  PRESET_BLOCK_KINDS.print300Dpi,
]);

const SINGLETON_TRANSFER_TYPES = new Set([
  "gAMA",
  "sRGB",
  "iCCP",
  "cHRM",
  "bKGD",
  "pHYs",
  "tRNS",
  "PLTE",
  "eXIf",
  "tIME",
]);

function normalizeKind(kind) {
  if (kind === "watermarkText") return PRESET_BLOCK_KINDS.studioComment;
  return kind;
}

function u32BeBytes(val) {
  const v = val >>> 0;
  return new Uint8Array([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
}

function asciiBytes(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function encodeBkgdForDoc(rgb, doc) {
  const ihdr = doc ? doc.parseIhdr() : null;
  if (!ihdr) {
    return new Uint8Array([0, rgb[0], 0, rgb[1], 0, rgb[2]]);
  }

  if (ihdr.colorType === COLOR_TYPE.RGB || ihdr.colorType === COLOR_TYPE.RGBA) {
    if (ihdr.bitDepth === 16) {
      const r16 = rgb[0] * 257;
      const g16 = rgb[1] * 257;
      const b16 = rgb[2] * 257;
      return new Uint8Array([
        (r16 >>> 8) & 0xff,
        r16 & 0xff,
        (g16 >>> 8) & 0xff,
        g16 & 0xff,
        (b16 >>> 8) & 0xff,
        b16 & 0xff,
      ]);
    }
    return new Uint8Array([0, rgb[0], 0, rgb[1], 0, rgb[2]]);
  }

  if (ihdr.colorType === COLOR_TYPE.GRAYSCALE || ihdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA) {
    const luma = (rgb[0] * 77 + rgb[1] * 150 + rgb[2] * 29) >>> 8;
    let sample;
    if (ihdr.bitDepth === 1) sample = luma >= 128 ? 1 : 0;
    else if (ihdr.bitDepth === 2) sample = Math.floor((luma * 3 + 127) / 255);
    else if (ihdr.bitDepth === 4) sample = Math.floor((luma * 15 + 127) / 255);
    else if (ihdr.bitDepth === 16) sample = luma * 257;
    else sample = luma;
    return new Uint8Array([(sample >>> 8) & 0xff, sample & 0xff]);
  }

  // Indexed: pick closest palette color within bitDepth entry cap
  const plte = doc.firstChunk("PLTE");
  let bestIdx = 0;
  if (plte && plte.data.length >= 3) {
    const maxEntries =
      ihdr.bitDepth === 1 ? 2 : ihdr.bitDepth === 2 ? 4 : ihdr.bitDepth === 4 ? 16 : 256;
    const count = Math.min(maxEntries, Math.floor(plte.data.length / 3));
    let bestDist = Infinity;
    for (let idx = 0; idx < count; idx++) {
      const dr = plte.data[idx * 3] - rgb[0];
      const dg = plte.data[idx * 3 + 1] - rgb[1];
      const db = plte.data[idx * 3 + 2] - rgb[2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    }
  }
  return new Uint8Array([bestIdx]);
}

function specLegalInsertIndex(doc, ct) {
  const len = doc.chunks.length;
  const ihdrPos = doc.chunks.findIndex((c) => c.type === "IHDR");
  const ihdrAfter = ihdrPos >= 0 ? ihdrPos + 1 : 0;
  const firstPlte = doc.chunks.findIndex((c) => c.type === "PLTE");
  const firstIdat = doc.chunks.findIndex((c) => c.type === "IDAT");
  const firstIendPos = doc.chunks.findIndex((c) => c.type === "IEND");
  const firstIend = firstIendPos >= 0 ? firstIendPos : len;

  if (ct === "PLTE") {
    const earliestPost = doc.chunks.findIndex(
      (c) => POST_PLTE_PRE_IDAT_TYPES.has(c.type) || c.type === "IDAT" || c.type === "IEND"
    );
    const bound = earliestPost >= 0 ? earliestPost : firstIend;
    return Math.min(len, Math.max(ihdrAfter, bound));
  }

  if (PRE_PLTE_TYPES.has(ct)) {
    let upper = firstIend;
    if (firstPlte >= 0) upper = Math.min(upper, firstPlte);
    if (firstIdat >= 0) upper = Math.min(upper, firstIdat);
    return Math.min(len, Math.max(Math.min(ihdrAfter, upper), upper));
  }

  if (POST_PLTE_PRE_IDAT_TYPES.has(ct)) {
    const lower = Math.max(ihdrAfter, firstPlte >= 0 ? firstPlte + 1 : 0);
    const upper = firstIdat >= 0 ? Math.min(firstIdat, firstIend) : firstIend;
    return lower <= upper ? Math.min(len, upper) : Math.min(len, lower);
  }

  if (PRE_IDAT_TYPES.has(ct)) {
    const upper = firstIdat >= 0 ? Math.min(firstIdat, firstIend) : firstIend;
    return Math.min(len, Math.max(Math.min(ihdrAfter, upper), upper));
  }

  return Math.min(len, firstIend);
}

function upsertSingletonInLegalSlot(doc, chunk) {
  const ct = chunk.type;
  const existingIdx = doc.chunks.findIndex((c) => c.type === ct);
  const hadExisting = existingIdx >= 0;

  const firstPlte = doc.chunks.findIndex((c) => c.type === "PLTE");
  const firstIdat = doc.chunks.findIndex((c) => c.type === "IDAT");
  const firstIendPos = doc.chunks.findIndex((c) => c.type === "IEND");
  const firstIend = firstIendPos >= 0 ? firstIendPos : doc.chunks.length;
  const ihdrIdx = doc.chunks.findIndex((c) => c.type === "IHDR");

  if (existingIdx >= 0) {
    const afterIhdr = ihdrIdx < 0 || existingIdx > ihdrIdx;
    const beforeIend = existingIdx < firstIend;
    const beforeIdat = firstIdat < 0 || existingIdx < firstIdat;
    let positionOk;
    if (ct === "PLTE") {
      let hasPostPlteBefore = false;
      for (let i = 0; i < existingIdx; i++) {
        if (POST_PLTE_PRE_IDAT_TYPES.has(doc.chunks[i].type)) {
          hasPostPlteBefore = true;
          break;
        }
      }
      positionOk = afterIhdr && beforeIend && beforeIdat && !hasPostPlteBefore;
    } else if (PRE_PLTE_TYPES.has(ct)) {
      const beforePlte = firstPlte < 0 || existingIdx < firstPlte;
      positionOk = afterIhdr && beforeIend && beforeIdat && beforePlte;
    } else if (POST_PLTE_PRE_IDAT_TYPES.has(ct)) {
      const afterPlte = firstPlte < 0 || existingIdx > firstPlte;
      positionOk = afterIhdr && beforeIend && beforeIdat && afterPlte;
    } else if (PRE_IDAT_TYPES.has(ct)) {
      positionOk = afterIhdr && beforeIend && beforeIdat;
    } else {
      positionOk = afterIhdr && beforeIend;
    }

    if (positionOk) {
      doc.chunks[existingIdx] = chunk;
      doc.chunks = doc.chunks.filter((c, i) => i === existingIdx || c.type !== ct);
      return true;
    }
  }

  doc.chunks = doc.chunks.filter((c) => c.type !== ct);
  const targetIdx = specLegalInsertIndex(doc, ct);
  doc.chunks.splice(targetIdx, 0, chunk);
  return hadExisting;
}

/**
 * Returns descriptors for all 7 built-in preset PNG chunk blocks.
 */
export function listPresetBlocks() {
  return PRESET_SPECS.map((s) => ({ ...s }));
}

/**
 * Constructs a valid chunk object (with computed CRC-32) for `kind`, automatically adapting
 * `bKGD` payloads to `doc`'s color type, bit depth, and `PLTE`.
 */
export function buildPresetChunk(kind, doc = null) {
  const k = normalizeKind(kind);
  let type;
  let data;

  switch (k) {
    case PRESET_BLOCK_KINDS.brighterGamma:
      type = "gAMA";
      data = u32BeBytes(65000);
      break;
    case PRESET_BLOCK_KINDS.deeperGamma:
      type = "gAMA";
      data = u32BeBytes(35000);
      break;
    case PRESET_BLOCK_KINDS.creamBkgd:
      type = "bKGD";
      data = encodeBkgdForDoc([251, 247, 240], doc);
      break;
    case PRESET_BLOCK_KINDS.charcoalBkgd:
      type = "bKGD";
      data = encodeBkgdForDoc([24, 28, 36], doc);
      break;
    case PRESET_BLOCK_KINDS.standardSrgb:
      type = "sRGB";
      data = new Uint8Array([0]);
      break;
    case PRESET_BLOCK_KINDS.print300Dpi: {
      type = "pHYs";
      data = new Uint8Array(9);
      data.set(u32BeBytes(11811), 0);
      data.set(u32BeBytes(11811), 4);
      data[8] = 1;
      break;
    }
    case PRESET_BLOCK_KINDS.studioComment:
      type = "tEXt";
      data = asciiBytes("Comment\0Created with LovelyPNG Studio");
      break;
    default:
      throw new LovelyPngError("INVALID_CHUNK_DATA", `Unknown preset block kind: ${kind}`);
  }

  const typeBytes = chunkTypeToBytes(type);
  const crc = computeChunkCrc(typeBytes, data);
  return {
    id: doc ? doc.nextChunkId : 1,
    type,
    typeBytes,
    data,
    crc,
    crcValid: true,
    originalOffset: 0,
    muted: false,
  };
}

/**
 * Applies a preset block to a cloned copy of `doc` and returns the new `PngDocument`.
 *
 * - When `targetIdx` is null/undefined, inserts/upserts in its spec-legal slot.
 * - When `targetIdx` is a number, inserts at `targetIdx` (removing existing same-type singletons
 *   and adjusting `targetIdx` so the new preset is never shadowed).
 */
export function applyPresetBlockToDoc(doc, kind, targetIdx = null) {
  const k = normalizeKind(kind);
  const out = doc.clone();
  const chunk = buildPresetChunk(k, out);
  chunk.id = out.allocChunkId();

  const isSingleton = SINGLETON_PRESET_KINDS.has(k);

  if (targetIdx !== null && targetIdx !== undefined) {
    const clampedInput = Math.max(0, Math.min(targetIdx, out.chunks.length));
    let finalIdx = clampedInput;
    if (isSingleton) {
      let removedBefore = 0;
      for (let i = 0; i < clampedInput; i++) {
        if (out.chunks[i].type === chunk.type) removedBefore++;
      }
      out.chunks = out.chunks.filter((c) => c.type !== chunk.type);
      finalIdx = Math.max(0, Math.min(clampedInput - removedBefore, out.chunks.length));
    }
    out.chunks.splice(finalIdx, 0, chunk);
    return out;
  }

  if (isSingleton) {
    upsertSingletonInLegalSlot(out, chunk);
  } else {
    const idx = specLegalInsertIndex(out, chunk.type);
    out.chunks.splice(idx, 0, chunk);
  }

  return out;
}

/**
 * Transfers a chunk from `srcDoc` (identified by `chunkId`) into a cloned copy of `dstDoc`
 * with a fresh chunk ID and recomputed CRC-32.
 * Rejects `IHDR` and `IEND` cleanly.
 *
 * @returns {{ doc: PngDocument, chunkId: number, replaced: boolean, messageZh: string, messageEn: string }}
 */
export function transferChunkToDoc(srcDoc, chunkId, dstDoc, targetIdx = null) {
  const sourceChunk = srcDoc && typeof srcDoc.chunkById === "function"
    ? srcDoc.chunkById(chunkId)
    : srcDoc;

  if (!sourceChunk || !sourceChunk.typeBytes) {
    throw new LovelyPngError("CHUNK_NOT_FOUND", `Source chunk #${chunkId} not found`);
  }

  const ct = sourceChunk.type;
  const disp = formatChunkTypeDisplay(sourceChunk.typeBytes);
  if (ct === "IHDR" || ct === "IEND") {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `${disp} 不可跨图直接覆盖 (${disp} cannot be transferred across images)`
    );
  }

  const out = dstDoc.clone();
  const newId = out.allocChunkId();
  const typeBytes = new Uint8Array(sourceChunk.typeBytes);
  const data = new Uint8Array(sourceChunk.data);
  const crc = computeChunkCrc(typeBytes, data);
  const copied = {
    id: newId,
    type: ct,
    typeBytes,
    data,
    crc,
    crcValid: true,
    originalOffset: 0,
    muted: false,
  };

  const isSingleton = SINGLETON_TRANSFER_TYPES.has(ct);
  const meta = getChunkTypeInfo(typeBytes);
  let replaced = false;

  if (targetIdx !== null && targetIdx !== undefined) {
    const clampedInput = Math.max(0, Math.min(targetIdx, out.chunks.length));
    let finalIdx = clampedInput;
    if (isSingleton) {
      replaced = out.chunks.some((c) => c.type === ct);
      let removedBefore = 0;
      for (let i = 0; i < clampedInput; i++) {
        if (out.chunks[i].type === ct) removedBefore++;
      }
      out.chunks = out.chunks.filter((c) => c.type !== ct);
      finalIdx = Math.max(0, Math.min(clampedInput - removedBefore, out.chunks.length));
    }
    out.chunks.splice(finalIdx, 0, copied);
    return {
      doc: out,
      chunkId: newId,
      replaced,
      messageZh: `已将 ${disp}（${meta.plainNameZh}）跨图插入目标图片位置 #${finalIdx}`,
      messageEn: `Copied ${disp} (${meta.plainNameEn}) into target image at slot #${finalIdx}`,
    };
  }

  if (isSingleton) {
    replaced = upsertSingletonInLegalSlot(out, copied);
    return {
      doc: out,
      chunkId: newId,
      replaced,
      messageZh: replaced
        ? `已将 ${disp}（${meta.plainNameZh}）跨图复制到目标图片并替换原有块`
        : `已将 ${disp}（${meta.plainNameZh}）跨图插入目标图片的规范位置`,
      messageEn: replaced
        ? `Copied ${disp} (${meta.plainNameEn}) and replaced existing chunk in target image`
        : `Copied ${disp} (${meta.plainNameEn}) into target image at its spec-legal slot`,
    };
  }

  const idx = specLegalInsertIndex(out, ct);
  out.chunks.splice(idx, 0, copied);
  return {
    doc: out,
    chunkId: newId,
    replaced: false,
    messageZh: `已将 ${disp}（${meta.plainNameZh}）跨图添加到目标图片（IEND 之前）`,
    messageEn: `Copied ${disp} (${meta.plainNameEn}) into target image before IEND`,
  };
}
