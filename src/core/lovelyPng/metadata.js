/**
 * PNG metadata parser & editor (tEXt / zTXt / iTXt / tIME / eXIf TIFF+GPS),
 * AI image generation info extractor & editor (Stable Diffusion A1111, ComfyUI,
 * NovelAI, Midjourney), and privacy risk auditor & one-click metadata scrubber.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { zlibCompress } from "./zlibCodec.js";
import { LovelyPngError } from "./types.js";
import { zlibDecompress } from "./optimize.js";

// ---------------------------------------------------------------------------
// Enums & Bilingual Labels
// ---------------------------------------------------------------------------

export const AI_SOURCE = Object.freeze({
  stableDiffusionA1111: "stableDiffusionA1111",
  comfyUi: "comfyUi",
  novelAi: "novelAi",
  midjourney: "midjourney",
  genericAi: "genericAi",
  unknown: "unknown",
});

export const AI_SOURCE_INFO = Object.freeze({
  stableDiffusionA1111: Object.freeze({
    id: "stableDiffusionA1111",
    labelEn: "Stable Diffusion WebUI (A1111)",
    labelZh: "Stable Diffusion WebUI (A1111)",
  }),
  comfyUi: Object.freeze({
    id: "comfyUi",
    labelEn: "ComfyUI",
    labelZh: "ComfyUI 工作流",
  }),
  novelAi: Object.freeze({
    id: "novelAi",
    labelEn: "NovelAI",
    labelZh: "NovelAI",
  }),
  midjourney: Object.freeze({
    id: "midjourney",
    labelEn: "Midjourney",
    labelZh: "Midjourney",
  }),
  genericAi: Object.freeze({
    id: "genericAi",
    labelEn: "AI Generator",
    labelZh: "通用 AI 生成器",
  }),
  unknown: Object.freeze({
    id: "unknown",
    labelEn: "Unknown",
    labelZh: "未知来源",
  }),
});

export function getAiSourceLabel(source) {
  return AI_SOURCE_INFO[source] ? AI_SOURCE_INFO[source].labelEn : "Unknown";
}

export const PRIVACY_RISK = Object.freeze({
  clean: "clean",
  low: "low",
  medium: "medium",
  high: "high",
});

export const PRIVACY_RISK_INFO = Object.freeze({
  clean: Object.freeze({
    id: "clean",
    rank: 0,
    labelZh: "纯净无隐私残留",
    labelEn: "Clean",
  }),
  low: Object.freeze({
    id: "low",
    rank: 1,
    labelZh: "低风险",
    labelEn: "Low Risk",
  }),
  medium: Object.freeze({
    id: "medium",
    rank: 2,
    labelZh: "中风险",
    labelEn: "Medium Risk",
  }),
  high: Object.freeze({
    id: "high",
    rank: 3,
    labelZh: "高风险",
    labelEn: "High Risk",
  }),
});

export function getPrivacyRiskInfo(risk) {
  return PRIVACY_RISK_INFO[risk] || PRIVACY_RISK_INFO.clean;
}

// ---------------------------------------------------------------------------
// Pure-JS UTF-8 / Latin-1 Codec Helpers
// ---------------------------------------------------------------------------

function utf8Encode(str) {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const out = [];
  for (let i = 0; i < str.length; i++) {
    const cp = str.codePointAt(i);
    if (cp > 0xffff) i++;
    if (cp < 0x80) {
      out.push(cp);
    } else if (cp < 0x800) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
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

function decodeLatin1(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function decodeUtf8Strict(bytes) {
  if (typeof TextDecoder !== "undefined") {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return null;
    }
  }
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

function decodeUtf8Lossy(bytes) {
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
  const strict = decodeUtf8Strict(bytes);
  return strict !== null ? strict : decodeLatin1(bytes);
}

/**
 * Decodes bytes preferring valid UTF-8 (commonly written by AI tools even into `tEXt`),
 * falling back to lossless ISO-8859-1 (Latin-1).
 */
function decodeLatin1OrUtf8(bytes) {
  const utf8 = decodeUtf8Strict(bytes);
  return utf8 !== null ? utf8 : decodeLatin1(bytes);
}

function isPureAscii(str) {
  for (let i = 0; i < str.length; i++) {
    if (str.charCodeAt(i) > 0x7f) return false;
  }
  return true;
}

function sanitizeKeyword(keyword) {
  const raw = utf8Encode(String(keyword || ""));
  const filtered = [];
  for (let i = 0; i < raw.length && filtered.length < 79; i++) {
    if (raw[i] !== 0) filtered.push(raw[i]);
  }
  if (filtered.length === 0) {
    return utf8Encode("Comment");
  }
  return Uint8Array.from(filtered);
}

function stripNulBytes(str) {
  if (!str) return new Uint8Array(0);
  const raw = utf8Encode(String(str));
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== 0) out.push(raw[i]);
  }
  return Uint8Array.from(out);
}

function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function insertChunkBeforeIend(doc, chunk) {
  const iendIdx = doc.chunks.findIndex((c) => c.type === "IEND");
  if (iendIdx >= 0) {
    doc.chunks.splice(iendIdx, 0, chunk);
  } else {
    doc.chunks.push(chunk);
  }
}

// ---------------------------------------------------------------------------
// Text & Time Chunk Parsing / Building / Editing
// ---------------------------------------------------------------------------

function parseTextChunk(chunk) {
  const data = chunk.data;
  if (chunk.type === "tEXt") {
    const nul = data.indexOf(0);
    if (nul < 0) return null;
    const keyword = decodeLatin1OrUtf8(data.subarray(0, nul));
    const text = decodeLatin1OrUtf8(data.subarray(nul + 1));
    return {
      chunkId: chunk.id,
      chunkType: "tEXt",
      keyword,
      text,
      compressed: false,
      languageTag: null,
      translatedKeyword: null,
    };
  }
  if (chunk.type === "zTXt") {
    const nul = data.indexOf(0);
    if (nul < 0 || nul + 2 > data.length) return null;
    const keyword = decodeLatin1OrUtf8(data.subarray(0, nul));
    const compressedBytes = data.subarray(nul + 2);
    let text;
    try {
      text = decodeLatin1OrUtf8(zlibDecompress(compressedBytes));
    } catch {
      text = "<corrupt zTXt zlib payload>";
    }
    return {
      chunkId: chunk.id,
      chunkType: "zTXt",
      keyword,
      text,
      compressed: true,
      languageTag: null,
      translatedKeyword: null,
    };
  }
  if (chunk.type === "iTXt") {
    const kwNul = data.indexOf(0);
    if (kwNul < 0 || kwNul + 3 > data.length) return null;
    const keyword = decodeLatin1OrUtf8(data.subarray(0, kwNul));
    const compFlag = data[kwNul + 1];
    const rest1 = data.subarray(kwNul + 3);

    const langNul = rest1.indexOf(0);
    if (langNul < 0) return null;
    const langStr = decodeUtf8Lossy(rest1.subarray(0, langNul));
    const rest2 = rest1.subarray(langNul + 1);

    const transNul = rest2.indexOf(0);
    if (transNul < 0) return null;
    const transStr = decodeUtf8Lossy(rest2.subarray(0, transNul));
    const textBytes = rest2.subarray(transNul + 1);

    const compressed = compFlag !== 0;
    let text;
    if (compressed) {
      try {
        text = decodeUtf8Lossy(zlibDecompress(textBytes));
      } catch {
        text = "<corrupt iTXt zlib payload>";
      }
    } else {
      text = decodeUtf8Lossy(textBytes);
    }

    return {
      chunkId: chunk.id,
      chunkType: "iTXt",
      keyword,
      text,
      compressed,
      languageTag: langStr.length > 0 ? langStr : null,
      translatedKeyword: transStr.length > 0 ? transStr : null,
    };
  }
  return null;
}

/**
 * Extracts all `tEXt`, `zTXt`, and `iTXt` metadata entries from `doc` in chunk order.
 */
export function extractTextEntries(doc) {
  const out = [];
  for (const chunk of doc.chunks) {
    const parsed = parseTextChunk(chunk);
    if (parsed) out.push(parsed);
  }
  return out;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function pad4(n) {
  return String(n).padStart(4, "0");
}

/**
 * Formats a `TimeChunkInfo` object into human-readable ISO UTC format (`YYYY-MM-DD HH:MM:SS UTC`).
 */
export function formatTimeIso(info) {
  return `${pad4(info.year)}-${pad2(info.month)}-${pad2(info.day)} ${pad2(info.hour)}:${pad2(info.minute)}:${pad2(info.second)} UTC`;
}

/**
 * Parses the PNG `tIME` chunk if present and valid (7 bytes). Returns `null` otherwise.
 */
export function parseTimeChunk(doc) {
  const chunk = doc.firstChunk("tIME");
  if (!chunk || chunk.data.length !== 7) return null;
  const year = (chunk.data[0] << 8) | chunk.data[1];
  const month = chunk.data[2];
  const day = chunk.data[3];
  const hour = chunk.data[4];
  const minute = chunk.data[5];
  const second = chunk.data[6];
  const info = {
    chunkId: chunk.id,
    year,
    month,
    day,
    hour,
    minute,
    second,
  };
  info.iso = formatTimeIso(info);
  info.iso8601 = `${pad4(year)}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}Z`;
  return info;
}

function buildTextPayload(keyword, text) {
  const kw = sanitizeKeyword(keyword);
  const body = utf8Encode(String(text ?? ""));
  return concatBytes([kw, new Uint8Array([0]), body]);
}

function buildZtxtPayload(keyword, text) {
  const kw = sanitizeKeyword(keyword);
  const compressed = zlibCompress(utf8Encode(String(text ?? "")), 6);
  return concatBytes([kw, new Uint8Array([0, 0]), compressed]);
}

function buildItxtPayload(keyword, text, compressed = false, languageTag = null, translatedKeyword = null) {
  const kw = sanitizeKeyword(keyword);
  const lang = stripNulBytes(languageTag);
  const trans = stripNulBytes(translatedKeyword);
  const rawBody = utf8Encode(String(text ?? ""));
  const body = compressed ? zlibCompress(rawBody, 6) : rawBody;
  return concatBytes([
    kw,
    new Uint8Array([0, compressed ? 1 : 0, 0]),
    lang,
    new Uint8Array([0]),
    trans,
    new Uint8Array([0]),
    body,
  ]);
}

function buildTimePayload(year, month, day, hour, minute, second) {
  const y = Math.max(0, Math.min(65535, Math.floor(Number(year) || 0)));
  return new Uint8Array([
    (y >>> 8) & 0xff,
    y & 0xff,
    Math.max(1, Math.min(12, Math.floor(Number(month) || 1))),
    Math.max(1, Math.min(31, Math.floor(Number(day) || 1))),
    Math.max(0, Math.min(23, Math.floor(Number(hour) || 0))),
    Math.max(0, Math.min(59, Math.floor(Number(minute) || 0))),
    Math.max(0, Math.min(60, Math.floor(Number(second) || 0))),
  ]);
}

/**
 * Builds a `tEXt` chunk with a fresh `ChunkId` and valid CRC.
 */
export function makeTextChunk(doc, keyword, text) {
  return doc.makeChunk("tEXt", buildTextPayload(keyword, text));
}

/**
 * Builds a zlib-compressed `zTXt` chunk with a fresh `ChunkId` and valid CRC.
 */
export function makeZtxtChunk(doc, keyword, text) {
  return doc.makeChunk("zTXt", buildZtxtPayload(keyword, text));
}

/**
 * Builds a UTF-8 `iTXt` chunk (compressed or uncompressed) with a fresh `ChunkId` and valid CRC.
 */
export function makeItxtChunk(
  doc,
  keyword,
  text,
  compressed = false,
  languageTag = null,
  translatedKeyword = null
) {
  return doc.makeChunk(
    "iTXt",
    buildItxtPayload(keyword, text, Boolean(compressed), languageTag, translatedKeyword)
  );
}

/**
 * Builds a 7-byte `tIME` chunk with a fresh `ChunkId` and valid CRC.
 */
export function makeTimeChunk(doc, year, month, day, hour, minute, second) {
  return doc.makeChunk("tIME", buildTimePayload(year, month, day, hour, minute, second));
}

/**
 * Sets or replaces the document's `tIME` chunk and returns its `ChunkId`.
 */
export function setTimeChunk(doc, year, month, day, hour, minute, second) {
  const data = buildTimePayload(year, month, day, hour, minute, second);
  const existing = doc.firstChunk("tIME");
  if (existing) {
    doc.replaceChunkData(existing.id, data, true);
    return existing.id;
  }
  const chunk = doc.makeChunk("tIME", data);
  insertChunkBeforeIend(doc, chunk);
  return chunk.id;
}

/**
 * Updates an existing text chunk (`tEXt`, `zTXt`, or `iTXt`) in place by `chunkId`,
 * preserving its chunk type, compression setting, and `iTXt` language metadata.
 */
export function updateTextEntry(doc, chunkId, keyword, text) {
  const chunk = doc.chunkById(chunkId);
  if (!chunk) {
    throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${chunkId} not found`);
  }
  if (chunk.type !== "tEXt" && chunk.type !== "zTXt" && chunk.type !== "iTXt") {
    throw new LovelyPngError(
      "INVALID_CHUNK_DATA",
      `Chunk #${chunkId} (${chunk.type}) is not a text chunk`
    );
  }
  const parsed = parseTextChunk(chunk);
  let newData;
  if (chunk.type === "tEXt") {
    newData = buildTextPayload(keyword, text);
  } else if (chunk.type === "zTXt") {
    newData = buildZtxtPayload(keyword, text);
  } else {
    newData = buildItxtPayload(
      keyword,
      text,
      parsed ? parsed.compressed : false,
      parsed ? parsed.languageTag : null,
      parsed ? parsed.translatedKeyword : null
    );
  }
  doc.replaceChunkData(chunkId, newData, true);
  return doc;
}

/**
 * Updates the first text chunk matching `keyword` (case-insensitive), or appends a new
 * `tEXt` (for pure ASCII) / `iTXt` (for UTF-8) chunk right before `IEND`. Returns its `ChunkId`.
 */
export function upsertTextEntry(doc, keyword, text) {
  const targetKw = String(keyword || "").toLowerCase();
  const entries = extractTextEntries(doc);
  const existing = entries.find((e) => e.keyword.toLowerCase() === targetKw);
  if (existing) {
    updateTextEntry(doc, existing.chunkId, keyword, text);
    return existing.chunkId;
  }

  const kwStr = String(keyword || "");
  const txtStr = String(text ?? "");
  const chunk =
    isPureAscii(kwStr) && isPureAscii(txtStr)
      ? makeTextChunk(doc, kwStr, txtStr)
      : makeItxtChunk(doc, kwStr, txtStr, false, null, null);
  insertChunkBeforeIend(doc, chunk);
  return chunk.id;
}

// ---------------------------------------------------------------------------
// EXIF / TIFF Parser (IFD0, ExifIFD, GPSIFD)
// ---------------------------------------------------------------------------

function readU16Endian(bytes, off, littleEndian) {
  if (off < 0 || off + 2 > bytes.length) return null;
  return littleEndian
    ? bytes[off] | (bytes[off + 1] << 8)
    : (bytes[off] << 8) | bytes[off + 1];
}

function readU32Endian(bytes, off, littleEndian) {
  if (off < 0 || off + 4 > bytes.length) return null;
  return littleEndian
    ? (bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16) | (bytes[off + 3] << 24)) >>> 0
    : ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0;
}

function readI32Endian(bytes, off, littleEndian) {
  const u = readU32Endian(bytes, off, littleEndian);
  return u === null ? null : u | 0;
}

const EXIF_TAG_NAMES = Object.freeze({
  0x010e: "ImageDescription",
  0x010f: "Make",
  0x0110: "Model",
  0x0112: "Orientation",
  0x011a: "XResolution",
  0x011b: "YResolution",
  0x0131: "Software",
  0x0132: "DateTime",
  0x013b: "Artist",
  0x8298: "Copyright",
  0x8769: "ExifIFDPointer",
  0x8825: "GPSInfoIFDPointer",
  0x9003: "DateTimeOriginal",
  0x9004: "DateTimeDigitized",
  0x9286: "UserComment",
  0xa431: "BodySerialNumber",
  0xa434: "LensModel",
});

const GPS_TAG_NAMES = Object.freeze({
  0x0000: "GPSVersionID",
  0x0001: "GPSLatitudeRef",
  0x0002: "GPSLatitude",
  0x0003: "GPSLongitudeRef",
  0x0004: "GPSLongitude",
  0x0005: "GPSAltitudeRef",
  0x0006: "GPSAltitude",
  0x0007: "GPSTimeStamp",
  0x001d: "GPSDateStamp",
});

function exifTagName(tagId, isGps) {
  if (isGps && Object.prototype.hasOwnProperty.call(GPS_TAG_NAMES, tagId)) {
    return GPS_TAG_NAMES[tagId];
  }
  if (!isGps && Object.prototype.hasOwnProperty.call(EXIF_TAG_NAMES, tagId)) {
    return EXIF_TAG_NAMES[tagId];
  }
  return `Tag 0x${tagId.toString(16).toUpperCase().padStart(4, "0")}`;
}

function readRationalValue(tiff, off, littleEndian, signed = false) {
  const num = signed ? readI32Endian(tiff, off, littleEndian) : readU32Endian(tiff, off, littleEndian);
  const den = signed ? readI32Endian(tiff, off + 4, littleEndian) : readU32Endian(tiff, off + 4, littleEndian);
  if (num === null || den === null) return null;
  return { num, den };
}

function formatRational(r) {
  if (r.den === 0) return `${r.num}/0`;
  if (r.num % r.den === 0) return String(r.num / r.den);
  return `${r.num}/${r.den}`;
}

function parseTiffIfd(tiff, ifdOffset, littleEndian, tagsOut, gpsState, depth, isGps) {
  if (depth > 2 || ifdOffset < 0 || ifdOffset + 2 > tiff.length) return;
  const entryCount = readU16Endian(tiff, ifdOffset, littleEndian);
  if (entryCount === null) return;

  const count = Math.min(entryCount, 64);
  const subIfds = [];

  for (let i = 0; i < count; i++) {
    const entryOff = ifdOffset + 2 + i * 12;
    if (entryOff + 12 > tiff.length) break;

    const tagId = readU16Endian(tiff, entryOff, littleEndian);
    const fieldType = readU16Endian(tiff, entryOff + 2, littleEndian);
    const valCount = readU32Endian(tiff, entryOff + 4, littleEndian);
    if (tagId === null || fieldType === null || valCount === null) break;
    const valFieldOff = entryOff + 8;

    if (!isGps && tagId === 0x8825) {
      gpsState.hasGps = true;
      tagsOut.push({
        tagId,
        name: "GPSInfo",
        value: "GPS location block present",
      });
      const gpsOff = readU32Endian(tiff, valFieldOff, littleEndian);
      if (gpsOff !== null && gpsOff > 0 && gpsOff < tiff.length) {
        subIfds.push({ offset: gpsOff, isGps: true });
      }
      continue;
    }
    if (!isGps && tagId === 0x8769) {
      const subOff = readU32Endian(tiff, valFieldOff, littleEndian);
      if (subOff !== null && subOff > 0 && subOff < tiff.length) {
        subIfds.push({ offset: subOff, isGps: false });
      }
      continue;
    }

    let valueStr = null;

    if (fieldType === 1) {
      // BYTE
      const len = Math.min(valCount, 16);
      let slice = null;
      if (len <= 4) {
        slice = tiff.subarray(valFieldOff, valFieldOff + len);
      } else {
        const off = readU32Endian(tiff, valFieldOff, littleEndian);
        if (off !== null && off + len <= tiff.length) {
          slice = tiff.subarray(off, off + len);
        }
      }
      if (slice && slice.length > 0) {
        valueStr = Array.from(slice).join(".");
      }
    } else if (fieldType === 2) {
      // ASCII
      const len = Math.min(valCount, 512);
      let slice = null;
      if (len <= 4) {
        slice = tiff.subarray(valFieldOff, valFieldOff + len);
      } else {
        const off = readU32Endian(tiff, valFieldOff, littleEndian);
        if (off !== null && off + len <= tiff.length) {
          slice = tiff.subarray(off, off + len);
        }
      }
      if (slice) {
        const nul = slice.indexOf(0);
        const trimmed = nul >= 0 ? slice.subarray(0, nul) : slice;
        valueStr = decodeUtf8Lossy(trimmed).trim();
        if (isGps && tagId === 0x0001) gpsState.latitudeRef = valueStr;
        if (isGps && tagId === 0x0003) gpsState.longitudeRef = valueStr;
      }
    } else if (fieldType === 3) {
      // SHORT
      const v = readU16Endian(tiff, valFieldOff, littleEndian);
      if (v !== null) valueStr = String(v);
    } else if (fieldType === 4) {
      // LONG
      const v = readU32Endian(tiff, valFieldOff, littleEndian);
      if (v !== null) valueStr = String(v);
    } else if (fieldType === 5 || fieldType === 10) {
      // RATIONAL / SRATIONAL
      const signed = fieldType === 10;
      const off = readU32Endian(tiff, valFieldOff, littleEndian);
      if (off !== null) {
        if (isGps && (tagId === 0x0002 || tagId === 0x0004) && valCount >= 3) {
          const d = readRationalValue(tiff, off, littleEndian, signed);
          const m = readRationalValue(tiff, off + 8, littleEndian, signed);
          const s = readRationalValue(tiff, off + 16, littleEndian, signed);
          if (d && m && s && d.den !== 0 && m.den !== 0 && s.den !== 0) {
            const deg = d.num / d.den;
            const min = m.num / m.den;
            const sec = s.num / s.den;
            const dec = deg + min / 60 + sec / 3600;
            valueStr = `${deg.toFixed(0)}° ${min.toFixed(0)}' ${sec.toFixed(2)}" (${dec.toFixed(6)})`;
            if (tagId === 0x0002) gpsState.latitudeAbs = dec;
            if (tagId === 0x0004) gpsState.longitudeAbs = dec;
          }
        } else {
          const r = readRationalValue(tiff, off, littleEndian, signed);
          if (r) {
            valueStr = formatRational(r);
            if (isGps && tagId === 0x0006 && r.den !== 0) {
              gpsState.altitude = r.num / r.den;
            }
          }
        }
      }
    } else if (fieldType === 7) {
      // UNDEFINED (often UserComment)
      const len = Math.min(valCount, 256);
      let slice = null;
      if (len <= 4) {
        slice = tiff.subarray(valFieldOff, valFieldOff + len);
      } else {
        const off = readU32Endian(tiff, valFieldOff, littleEndian);
        if (off !== null && off + len <= tiff.length) {
          slice = tiff.subarray(off, off + len);
        }
      }
      if (slice) {
        let body = slice;
        if (
          slice.length >= 8 &&
          slice[0] === 0x41 &&
          slice[1] === 0x53 &&
          slice[2] === 0x43 &&
          slice[3] === 0x49 &&
          slice[4] === 0x49 &&
          slice[5] === 0 &&
          slice[6] === 0 &&
          slice[7] === 0
        ) {
          body = slice.subarray(8);
        }
        let printable = "";
        for (let k = 0; k < body.length; k++) {
          const b = body[k];
          if (b >= 0x20 && b <= 0x7e) printable += String.fromCharCode(b);
        }
        const trimmed = printable.trim();
        if (trimmed.length > 0) valueStr = trimmed;
      }
    }

    if (valueStr !== null && valueStr.length > 0) {
      tagsOut.push({
        tagId,
        name: exifTagName(tagId, isGps),
        value: valueStr,
      });
    }
  }

  for (const sub of subIfds) {
    parseTiffIfd(tiff, sub.offset, littleEndian, tagsOut, gpsState, depth + 1, sub.isGps);
  }
}

/**
 * Parses a PNG `eXIf` chunk (TIFF II/MM header, IFD0, ExifIFD, GPSIFD, plus ASCII fallback).
 * Returns `null` if no `eXIf` chunk is present.
 */
export function parseExifInfo(doc) {
  const chunk = doc.firstChunk("eXIf");
  if (!chunk) return null;

  const raw = chunk.data;
  const hasExifPrefix =
    raw.length >= 6 &&
    raw[0] === 0x45 &&
    raw[1] === 0x78 &&
    raw[2] === 0x69 &&
    raw[3] === 0x66 &&
    raw[4] === 0 &&
    raw[5] === 0;
  const tiff = hasExifPrefix ? raw.subarray(6) : raw;

  const tags = [];
  const gpsState = {
    hasGps: false,
    latitudeRef: null,
    longitudeRef: null,
    latitudeAbs: null,
    longitudeAbs: null,
    altitude: null,
  };
  let byteOrder = "Unknown";

  if (tiff.length >= 8) {
    let littleEndian = null;
    if (tiff[0] === 0x49 && tiff[1] === 0x49) {
      byteOrder = "Little-Endian (II)";
      littleEndian = true;
    } else if (tiff[0] === 0x4d && tiff[1] === 0x4d) {
      byteOrder = "Big-Endian (MM)";
      littleEndian = false;
    }
    if (littleEndian !== null && readU16Endian(tiff, 2, littleEndian) === 42) {
      const ifd0 = readU32Endian(tiff, 4, littleEndian);
      if (ifd0 !== null) {
        parseTiffIfd(tiff, ifd0, littleEndian, tags, gpsState, 0, false);
      }
    }
  }

  // Fallback ASCII preview when non-standard EXIF yields no TIFF IFD tags
  if (tags.length === 0 && raw.length > 0) {
    let current = "";
    let idx = 0;
    for (let i = 0; i < raw.length; i++) {
      const b = raw[i];
      if (b >= 0x20 && b <= 0x7e) {
        current += String.fromCharCode(b);
      } else {
        if (current.length >= 4) {
          tags.push({ tagId: idx++, name: "ASCII", value: current });
          if (tags.length >= 8) break;
        }
        current = "";
      }
    }
    if (current.length >= 4 && tags.length < 8) {
      tags.push({ tagId: idx, name: "ASCII", value: current });
    }
  }

  let gps = null;
  if (gpsState.latitudeAbs !== null || gpsState.longitudeAbs !== null) {
    const latSign = gpsState.latitudeRef && gpsState.latitudeRef.toUpperCase() === "S" ? -1 : 1;
    const lonSign = gpsState.longitudeRef && gpsState.longitudeRef.toUpperCase() === "W" ? -1 : 1;
    gps = {
      latitude: gpsState.latitudeAbs !== null ? gpsState.latitudeAbs * latSign : null,
      longitude: gpsState.longitudeAbs !== null ? gpsState.longitudeAbs * lonSign : null,
      latitudeRef: gpsState.latitudeRef,
      longitudeRef: gpsState.longitudeRef,
      altitude: gpsState.altitude,
    };
  }

  return {
    chunkId: chunk.id,
    byteOrder,
    rawLen: raw.length,
    hasGps: gpsState.hasGps,
    gps,
    tags,
  };
}

// ---------------------------------------------------------------------------
// AI Image Generation Info (Stable Diffusion, ComfyUI, NovelAI, Midjourney)
// ---------------------------------------------------------------------------

function looksLikeMidjourneyText(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  if (lower.includes("midjourney")) return true;
  if (/job\s*id\s*:/i.test(text)) return true;
  const flagHits = [
    /--(?:v|version)\s+\d/i,
    /--niji(?:\s+\d)?/i,
    /--ar\s+\d+:\d+/i,
    /--(?:stylize|s)\s+\d+/i,
    /--chaos\s+\d+/i,
    /--sref\s+/i,
  ].filter((rx) => rx.test(text)).length;
  return flagHits >= 2;
}

function isAiTextEntry(entry) {
  const kw = entry.keyword.toLowerCase();
  if (
    kw === "parameters" ||
    kw === "workflow" ||
    kw === "prompt" ||
    kw === "sd-metadata" ||
    kw === "invokeai_metadata" ||
    kw === "dream" ||
    kw === "generation_data"
  ) {
    return true;
  }
  if (kw === "software") {
    const val = entry.text.toLowerCase();
    if (
      val.includes("novelai") ||
      val.includes("comfyui") ||
      val.includes("automatic1111") ||
      val.includes("stable diffusion") ||
      val.includes("invokeai") ||
      val.includes("midjourney") ||
      val.includes("forge")
    ) {
      return true;
    }
  }
  if (kw === "description" || kw === "comment" || kw === "title" || kw === "source") {
    const trimmed = entry.text.trim();
    if (
      trimmed.startsWith("{") &&
      (trimmed.includes('"prompt"') ||
        trimmed.includes('"steps"') ||
        trimmed.includes('"uc"') ||
        trimmed.includes('"sampler"'))
    ) {
      return true;
    }
    if (looksLikeMidjourneyText(trimmed)) {
      return true;
    }
  }
  return false;
}

function docHasNovelAiSoftware(entries) {
  return entries.some(
    (e) => e.keyword.toLowerCase() === "software" && e.text.toLowerCase().includes("novelai")
  );
}

function isAiChunkInDoc(entry, allEntries) {
  if (isAiTextEntry(entry)) return true;
  if (docHasNovelAiSoftware(allEntries)) {
    const kw = entry.keyword.toLowerCase();
    if (kw === "description" || kw === "comment" || kw === "title" || kw === "source") {
      return true;
    }
  }
  return false;
}

function splitA1111Params(line) {
  const parts = [];
  let start = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let inQuotes = false;
  let prevEscape = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (prevEscape) {
        prevEscape = false;
      } else if (ch === "\\") {
        prevEscape = true;
      } else if (ch === '"') {
        inQuotes = false;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === "{") {
      depthBrace++;
    } else if (ch === "}") {
      depthBrace = Math.max(0, depthBrace - 1);
    } else if (ch === "[") {
      depthBracket++;
    } else if (ch === "]") {
      depthBracket = Math.max(0, depthBracket - 1);
    } else if (ch === "," && depthBrace === 0 && depthBracket === 0) {
      const seg = line.slice(start, i).trim();
      if (seg.length > 0) parts.push(seg);
      start = i + 1;
    }
  }
  const tail = line.slice(start).trim();
  if (tail.length > 0) parts.push(tail);
  return parts;
}

function parseA1111Parameters(raw) {
  const normalized = String(raw || "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  let paramsLineIdx = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    const t = lines[i].trimStart();
    if (
      t.startsWith("Steps:") ||
      (t.includes("Sampler:") && t.includes("CFG scale:")) ||
      (t.includes("Steps:") && t.includes("Seed:"))
    ) {
      paramsLineIdx = i;
      break;
    }
  }

  const bodyLines = paramsLineIdx >= 0 ? lines.slice(0, paramsLineIdx) : lines;
  const paramsLine = paramsLineIdx >= 0 ? lines.slice(paramsLineIdx).join("\n") : null;

  const body = bodyLines.join("\n");
  let positive;
  let negative = null;
  const negIdx = body.indexOf("Negative prompt:");
  if (negIdx >= 0) {
    positive = body.slice(0, negIdx).trim();
    negative = body.slice(negIdx + "Negative prompt:".length).trim();
  } else {
    positive = body.trim();
  }

  const kvPairs = [];
  if (paramsLine !== null) {
    for (const item of splitA1111Params(paramsLine)) {
      const colonIdx = item.indexOf(":");
      if (colonIdx > 0) {
        const k = item.slice(0, colonIdx).trim();
        const v = item.slice(colonIdx + 1).trim();
        if (k.length > 0) kvPairs.push([k, v]);
      }
    }
  }

  return { positive, negative, paramsLine, kvPairs };
}

function extractComfyPromptFields(obj, info) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;

  let posNodeId = null;
  let negNodeId = null;

  for (const node of Object.values(obj)) {
    if (!node || typeof node !== "object") continue;
    const classType = typeof node.class_type === "string" ? node.class_type : "";
    const inputs = node.inputs && typeof node.inputs === "object" ? node.inputs : null;
    if (!inputs) continue;

    if (classType.includes("Sampler")) {
      if (info.steps === null && inputs.steps !== undefined && inputs.steps !== null) {
        info.steps = String(inputs.steps);
      }
      if (info.cfgScale === null && inputs.cfg !== undefined && inputs.cfg !== null) {
        info.cfgScale = String(inputs.cfg);
      }
      if (info.seed === null) {
        const seedVal = inputs.seed !== undefined ? inputs.seed : inputs.noise_seed;
        if (seedVal !== undefined && seedVal !== null) info.seed = String(seedVal);
      }
      if (info.sampler === null && typeof inputs.sampler_name === "string") {
        info.sampler = inputs.sampler_name;
      }
      if (Array.isArray(inputs.positive) && typeof inputs.positive[0] === "string") {
        posNodeId = inputs.positive[0];
      }
      if (Array.isArray(inputs.negative) && typeof inputs.negative[0] === "string") {
        negNodeId = inputs.negative[0];
      }
    }

    if (
      (classType.includes("CheckpointLoader") || classType.includes("UNETLoader")) &&
      info.model === null
    ) {
      const m =
        typeof inputs.ckpt_name === "string"
          ? inputs.ckpt_name
          : typeof inputs.unet_name === "string"
            ? inputs.unet_name
            : null;
      if (m) info.model = m;
    }
  }

  if (posNodeId !== null && info.positivePrompt === null) {
    const node = obj[posNodeId];
    const txt = node && node.inputs && typeof node.inputs.text === "string" ? node.inputs.text.trim() : "";
    if (txt.length > 0) info.positivePrompt = txt;
  }
  if (negNodeId !== null && info.negativePrompt === null) {
    const node = obj[negNodeId];
    const txt = node && node.inputs && typeof node.inputs.text === "string" ? node.inputs.text.trim() : "";
    if (txt.length > 0) info.negativePrompt = txt;
  }

  // Fallback: scan CLIPTextEncode nodes if prompts were not linked directly from Sampler
  if (info.positivePrompt === null) {
    for (const node of Object.values(obj)) {
      if (!node || typeof node !== "object") continue;
      const ct = typeof node.class_type === "string" ? node.class_type : "";
      if (ct.includes("CLIPTextEncode")) {
        const txt = node.inputs && typeof node.inputs.text === "string" ? node.inputs.text.trim() : "";
        if (txt.length > 0) {
          info.positivePrompt = txt;
          break;
        }
      }
    }
  }
}

function extractComfyWorkflowFallback(wfObj, info) {
  if (!wfObj || typeof wfObj !== "object" || !Array.isArray(wfObj.nodes)) return;
  for (const node of wfObj.nodes) {
    if (!node || typeof node !== "object" || !Array.isArray(node.widgets_values)) continue;
    const type = typeof node.type === "string" ? node.type : "";
    const wv = node.widgets_values;
    if (type.includes("CheckpointLoader") && info.model === null && typeof wv[0] === "string") {
      info.model = wv[0];
    } else if (type.includes("CLIPTextEncode") && info.positivePrompt === null && typeof wv[0] === "string") {
      const t = wv[0].trim();
      if (t.length > 0) info.positivePrompt = t;
    } else if (type.includes("KSampler")) {
      if (info.seed === null && typeof wv[0] === "number") info.seed = String(wv[0]);
      if (info.steps === null && typeof wv[2] === "number") info.steps = String(wv[2]);
      if (info.cfgScale === null && typeof wv[3] === "number") info.cfgScale = String(wv[3]);
      if (info.sampler === null && typeof wv[4] === "string") info.sampler = wv[4];
    }
  }
}

function extractMidjourneyDetails(text, info) {
  const jobMatch = text.match(/Job\s*ID\s*:\s*([A-Za-z0-9-]+)/i);
  if (jobMatch) {
    info.midjourneyJobId = jobMatch[1];
    info.extraParams.push(["Job ID", jobMatch[1]]);
  }

  let body = text.replace(/Job\s*ID\s*:\s*[A-Za-z0-9-]+/gi, "").trim();

  const noMatch = body.match(/--no\s+(.+?)(?=\s--|$)/i);
  if (noMatch && info.negativePrompt === null) {
    const neg = noMatch[1].trim();
    if (neg.length > 0) info.negativePrompt = neg;
  }
  const seedMatch = body.match(/--seed\s+(\d+)/i);
  if (seedMatch && info.seed === null) info.seed = seedMatch[1];

  const verMatch = body.match(/--(?:v|version)\s+([0-9.a-zA-Z]+)/i);
  const nijiMatch = body.match(/--niji(?:\s+([0-9.]+))?/i);
  if (info.model === null) {
    if (verMatch) info.model = `Midjourney v${verMatch[1]}`;
    else if (nijiMatch) info.model = nijiMatch[1] ? `Midjourney Niji ${nijiMatch[1]}` : "Midjourney Niji";
  }

  const arMatch = body.match(/--ar\s+(\d+:\d+)/i);
  if (arMatch) info.extraParams.push(["Aspect Ratio", arMatch[1]]);
  const stylizeMatch = body.match(/--(?:stylize|s)\s+(\d+)/i);
  if (stylizeMatch) info.extraParams.push(["Stylize", stylizeMatch[1]]);

  const flagStart = body.search(/\s--[a-zA-Z]/);
  const promptText = (flagStart >= 0 ? body.slice(0, flagStart) : body).trim();
  if (info.positivePrompt === null && promptText.length > 0) {
    info.positivePrompt = promptText;
  }
}

/**
 * Extracts structured AI generation parameters from Stable Diffusion WebUI (A1111),
 * ComfyUI (`prompt`/`workflow` JSON), NovelAI (`Software`/`Description`/`Comment`),
 * Midjourney, and generic AI metadata chunks.
 *
 * Returns `null` if no AI generation metadata is found.
 */
export function extractAiInfo(doc) {
  const entries = extractTextEntries(doc);
  if (entries.length === 0) return null;

  const info = {
    source: AI_SOURCE.unknown,
    sourceLabel: "Unknown",
    sourcesDetected: [],
    positivePrompt: null,
    negativePrompt: null,
    model: null,
    modelHash: null,
    sampler: null,
    steps: null,
    cfgScale: null,
    seed: null,
    size: null,
    software: null,
    rawParameters: null,
    comfyWorkflowJson: null,
    comfyPromptJson: null,
    novelaiDescription: null,
    novelaiComment: null,
    midjourneyJobId: null,
    extraParams: [],
  };

  const pushSource = (src) => {
    if (!info.sourcesDetected.includes(src)) info.sourcesDetected.push(src);
  };

  // 1. Stable Diffusion WebUI (A1111) "parameters"
  const paramEntry = entries.find((e) => e.keyword.toLowerCase() === "parameters");
  if (paramEntry) {
    pushSource(AI_SOURCE.stableDiffusionA1111);
    info.rawParameters = paramEntry.text;
    const parsed = parseA1111Parameters(paramEntry.text);
    if (parsed.positive.length > 0) info.positivePrompt = parsed.positive;
    if (parsed.negative && parsed.negative.length > 0) info.negativePrompt = parsed.negative;

    for (const [k, v] of parsed.kvPairs) {
      const kl = k.toLowerCase();
      if (kl === "steps") info.steps = v;
      else if (kl === "sampler") info.sampler = v;
      else if (kl === "cfg scale") info.cfgScale = v;
      else if (kl === "seed") info.seed = v;
      else if (kl === "size") info.size = v;
      else if (kl === "model") info.model = v;
      else if (kl === "model hash") {
        info.modelHash = v;
        if (info.model === null) info.model = `hash:${v}`;
      } else {
        info.extraParams.push([k, v]);
      }
    }
  }

  // 2. ComfyUI "workflow" & "prompt" JSON
  let parsedWorkflowObj = null;
  for (const entry of entries) {
    const kl = entry.keyword.toLowerCase();
    if (kl === "workflow") {
      const trimmed = entry.text.trim();
      try {
        const val = JSON.parse(trimmed);
        pushSource(AI_SOURCE.comfyUi);
        parsedWorkflowObj = val;
        info.comfyWorkflowJson = JSON.stringify(val, null, 2);
      } catch {
        // Not valid JSON
      }
    } else if (kl === "prompt") {
      const trimmed = entry.text.trim();
      try {
        const val = JSON.parse(trimmed);
        pushSource(AI_SOURCE.comfyUi);
        extractComfyPromptFields(val, info);
        info.comfyPromptJson = JSON.stringify(val, null, 2);
      } catch {
        if (trimmed.length > 0) {
          pushSource(AI_SOURCE.genericAi);
          if (info.positivePrompt === null) info.positivePrompt = trimmed;
        }
      }
    }
  }
  if (parsedWorkflowObj !== null) {
    extractComfyWorkflowFallback(parsedWorkflowObj, info);
  }

  // 3. Software tag (NovelAI / ComfyUI / Midjourney / SD / Flux)
  const hasNovelAiSw = docHasNovelAiSoftware(entries);
  const swEntry = entries.find((e) => e.keyword.toLowerCase() === "software");
  let hasMidjourneySw = false;
  if (swEntry) {
    const swLow = swEntry.text.toLowerCase();
    if (hasNovelAiSw) {
      pushSource(AI_SOURCE.novelAi);
      info.software = swEntry.text;
    } else if (swLow.includes("comfyui")) {
      pushSource(AI_SOURCE.comfyUi);
      info.software = swEntry.text;
    } else if (swLow.includes("midjourney")) {
      hasMidjourneySw = true;
      pushSource(AI_SOURCE.midjourney);
      info.software = swEntry.text;
    } else if (
      swLow.includes("automatic1111") ||
      swLow.includes("stable diffusion") ||
      swLow.includes("invokeai") ||
      swLow.includes("flux") ||
      swLow.includes("forge")
    ) {
      pushSource(AI_SOURCE.genericAi);
      info.software = swEntry.text;
    }
  }

  // 4. NovelAI ("Description" & "Comment" JSON)
  if (hasNovelAiSw) {
    const desc = entries.find((e) => e.keyword.toLowerCase() === "description");
    if (desc) {
      info.novelaiDescription = desc.text;
      if (info.positivePrompt === null && desc.text.trim().length > 0) {
        info.positivePrompt = desc.text.trim();
      }
    }
  }

  const comment = entries.find((e) => e.keyword.toLowerCase() === "comment");
  if (comment) {
    const trimmed = comment.text.trim();
    let parsedJson = null;
    if (trimmed.startsWith("{")) {
      try {
        parsedJson = JSON.parse(trimmed);
      } catch {
        parsedJson = null;
      }
    }
    if (parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson)) {
      const looksNai =
        hasNovelAiSw ||
        parsedJson.uc !== undefined ||
        (parsedJson.steps !== undefined && parsedJson.sampler !== undefined);
      if (looksNai) {
        pushSource(AI_SOURCE.novelAi);
        info.novelaiComment = JSON.stringify(parsedJson, null, 2);
        if (info.positivePrompt === null && typeof parsedJson.prompt === "string") {
          info.positivePrompt = parsedJson.prompt;
        }
        if (info.negativePrompt === null && typeof parsedJson.uc === "string") {
          info.negativePrompt = parsedJson.uc;
        }
        if (info.steps === null && parsedJson.steps !== undefined && parsedJson.steps !== null) {
          info.steps = String(parsedJson.steps);
        }
        if (info.sampler === null && typeof parsedJson.sampler === "string") {
          info.sampler = parsedJson.sampler;
        }
        if (info.cfgScale === null && parsedJson.scale !== undefined && parsedJson.scale !== null) {
          info.cfgScale = String(parsedJson.scale);
        }
        if (info.seed === null && parsedJson.seed !== undefined && parsedJson.seed !== null) {
          info.seed = String(parsedJson.seed);
        }
      }
    } else if (hasNovelAiSw && trimmed.length > 0) {
      info.novelaiComment = comment.text;
    }
  }

  // 5. Midjourney ("Description" / "Comment" / "Author" with Job ID or CLI flags)
  for (const entry of entries) {
    const kl = entry.keyword.toLowerCase();
    if (kl === "description" || kl === "comment" || kl === "author" || kl === "title") {
      if (hasMidjourneySw || looksLikeMidjourneyText(entry.text)) {
        if (kl === "description" || kl === "comment" || looksLikeMidjourneyText(entry.text)) {
          pushSource(AI_SOURCE.midjourney);
          if (kl === "description" || kl === "comment") {
            extractMidjourneyDetails(entry.text, info);
          }
        }
      }
    }
  }

  // 6. Generic AI keys (InvokeAI / Dream / sd-metadata)
  for (const entry of entries) {
    const kl = entry.keyword.toLowerCase();
    if (kl === "sd-metadata" || kl === "invokeai_metadata" || kl === "dream") {
      pushSource(AI_SOURCE.genericAi);
      if (info.positivePrompt === null && entry.text.trim().length > 0) {
        info.positivePrompt = entry.text.trim();
      }
    }
  }

  if (info.sourcesDetected.length === 0) return null;

  if (info.sourcesDetected.includes(AI_SOURCE.stableDiffusionA1111)) {
    info.source = AI_SOURCE.stableDiffusionA1111;
  } else if (info.sourcesDetected.includes(AI_SOURCE.comfyUi)) {
    info.source = AI_SOURCE.comfyUi;
  } else if (info.sourcesDetected.includes(AI_SOURCE.novelAi)) {
    info.source = AI_SOURCE.novelAi;
  } else if (info.sourcesDetected.includes(AI_SOURCE.midjourney)) {
    info.source = AI_SOURCE.midjourney;
  } else {
    info.source = info.sourcesDetected[0];
  }
  info.sourceLabel = getAiSourceLabel(info.source);

  return info;
}

/**
 * Updates (or creates) the Stable Diffusion WebUI `parameters` chunk with new `positive`
 * and `negative` prompts while preserving existing generation settings (`Steps`, `Sampler`, etc.).
 * Returns the updated or newly created `ChunkId`.
 */
export function updateSdPrompt(doc, positive, negative = "") {
  const entries = extractTextEntries(doc);
  const existing = entries.find((e) => e.keyword.toLowerCase() === "parameters");
  const existingParamsLine = existing ? parseA1111Parameters(existing.text).paramsLine : null;

  const lines = [];
  const posTrimmed = String(positive || "").trim();
  const negTrimmed = String(negative || "").trim();

  if (posTrimmed.length > 0) lines.push(posTrimmed);
  if (negTrimmed.length > 0) lines.push(`Negative prompt: ${negTrimmed}`);
  if (existingParamsLine && existingParamsLine.trim().length > 0) {
    lines.push(existingParamsLine.trim());
  }

  return upsertTextEntry(doc, "parameters", lines.join("\n"));
}

// ---------------------------------------------------------------------------
// Privacy Risk Audit & Scrubber
// ---------------------------------------------------------------------------

const AUTHOR_KEYWORDS = new Set([
  "author",
  "artist",
  "creator",
  "software",
  "source",
  "copyright",
  "owner",
]);

const WINDOWS_PATH_RE = /[A-Za-z]:\\/;
const UNIX_HOME_PATH_RE = /(?:^|[\s"'=:(])\/(?:Users|home)\//;

/**
 * Audits a `PngDocument` for privacy-sensitive metadata (`eXIf`/GPS, AI prompts,
 * text blocks with paths/emails/authors, `tIME`, trailing post-`IEND` data, and
 * optional `pHYs` / `iCCP`).
 */
export function scanPrivacyReport(doc, { includePhys = false, includeIccp = false } = {}) {
  const entries = extractTextEntries(doc);
  const entryById = new Map(entries.map((e) => [e.chunkId, e]));
  const items = [];
  let removableBytes = 0;

  for (const chunk of doc.chunks) {
    const diskLen = 12 + chunk.data.length;
    const ct = chunk.type;

    if (ct === "eXIf") {
      const exifSummary = parseExifInfo(doc);
      const hasGps = exifSummary ? exifSummary.hasGps : false;
      const tagCount = exifSummary ? exifSummary.tags.length : 0;
      const summaryZh = hasGps
        ? `发现 EXIF 元数据（含 GPS 位置信息，${tagCount} 项标签）`
        : `发现 EXIF 拍摄/软件元数据（${tagCount} 项标签，${diskLen} 字节）`;
      const summaryEn = hasGps
        ? `EXIF metadata found (includes GPS location, ${tagCount} tags)`
        : `EXIF camera/software metadata (${tagCount} tags, ${diskLen} bytes)`;

      items.push({
        chunkId: chunk.id,
        chunkType: "eXIf",
        category: hasGps ? "EXIF / GPS" : "EXIF",
        risk: PRIVACY_RISK.high,
        byteSize: diskLen,
        isAiMetadata: false,
        hasGps,
        summaryZh,
        summaryEn,
      });
      removableBytes += diskLen;
    } else if (ct === "tEXt" || ct === "zTXt" || ct === "iTXt") {
      const parsed = entryById.get(chunk.id) || null;
      const kw = parsed ? parsed.keyword : "Text";
      const txt = parsed ? parsed.text : "";
      const isAi = parsed ? isAiChunkInDoc(parsed, entries) : false;

      const kwLow = kw.toLowerCase();
      const containsPathOrEmail =
        WINDOWS_PATH_RE.test(txt) || UNIX_HOME_PATH_RE.test(txt) || txt.includes("@");

      let category;
      let risk;
      if (isAi) {
        category = "AI Prompt";
        risk = PRIVACY_RISK.medium;
      } else if (containsPathOrEmail || kwLow.includes("xmp")) {
        category = "Sensitive Text";
        risk = PRIVACY_RISK.high;
      } else if (AUTHOR_KEYWORDS.has(kwLow)) {
        category = "Author/Software";
        risk = PRIVACY_RISK.medium;
      } else {
        category = "Text";
        risk = PRIVACY_RISK.low;
      }

      const preview = Array.from(txt).slice(0, 48).join("");
      items.push({
        chunkId: chunk.id,
        chunkType: ct,
        category,
        risk,
        byteSize: diskLen,
        isAiMetadata: isAi,
        hasGps: false,
        summaryZh: `${ct} 文本块 \`${kw}\`："${preview}"`,
        summaryEn: `${ct} text chunk \`${kw}\`: "${preview}"`,
      });
      removableBytes += diskLen;
    } else if (ct === "tIME") {
      const tm = parseTimeChunk(doc);
      const ts = tm ? tm.iso : "invalid timestamp";
      items.push({
        chunkId: chunk.id,
        chunkType: "tIME",
        category: "Timestamp",
        risk: PRIVACY_RISK.medium,
        byteSize: diskLen,
        isAiMetadata: false,
        hasGps: false,
        summaryZh: `包含最后修改时间 tIME：${ts}`,
        summaryEn: `Contains modification timestamp tIME: ${ts}`,
      });
      removableBytes += diskLen;
    } else if (ct === "pHYs" && includePhys) {
      items.push({
        chunkId: chunk.id,
        chunkType: "pHYs",
        category: "Physical DPI",
        risk: PRIVACY_RISK.low,
        byteSize: diskLen,
        isAiMetadata: false,
        hasGps: false,
        summaryZh: "包含物理分辨率 pHYs（可能反映输出设备 DPI）",
        summaryEn: "Contains physical resolution pHYs (DPI/scaling hint)",
      });
      removableBytes += diskLen;
    } else if (ct === "iCCP" && includeIccp) {
      items.push({
        chunkId: chunk.id,
        chunkType: "iCCP",
        category: "ICC Profile",
        risk: PRIVACY_RISK.low,
        byteSize: diskLen,
        isAiMetadata: false,
        hasGps: false,
        summaryZh: "包含嵌入式色彩配置文件 iCCP（可能反映显示或导出环境）",
        summaryEn: "Contains embedded ICC color profile iCCP",
      });
      removableBytes += diskLen;
    }
  }

  if (doc.trailingData && doc.trailingData.length > 0) {
    const len = doc.trailingData.length;
    items.push({
      chunkId: null,
      chunkType: null,
      category: "Trailing Data",
      risk: PRIVACY_RISK.high,
      byteSize: len,
      isAiMetadata: false,
      hasGps: false,
      summaryZh: `IEND 之后存在 ${len} 字节隐藏尾部数据`,
      summaryEn: `${len} bytes of hidden trailing data after IEND`,
    });
    removableBytes += len;
  }

  let riskLevel = PRIVACY_RISK.clean;
  let maxRank = 0;
  for (const item of items) {
    const rank = PRIVACY_RISK_INFO[item.risk].rank;
    if (rank > maxRank) {
      maxRank = rank;
      riskLevel = item.risk;
    }
  }

  return {
    riskLevel,
    riskInfo: PRIVACY_RISK_INFO[riskLevel],
    items,
    removableBytes,
  };
}

/**
 * One-click privacy metadata scrubber. Removes `eXIf`/GPS, `tIME`, `tEXt`/`zTXt`/`iTXt`
 * (optionally keeping AI prompt/workflow chunks), trailing bytes after `IEND`, and
 * optional `pHYs`/`iCCP` chunks while keeping all pixel/palette/animation chunks 100% intact.
 *
 * Does not mutate the input `doc`; returns a cleaned clone and exact byte savings.
 */
export function stripPrivacyMetadata(doc, options = {}) {
  const {
    keepAiInfo = false,
    stripTrailing = true,
    stripPhys = false,
    stripIccp = false,
    stripExif = true,
    stripTime = true,
    stripText = true,
  } = options || {};

  const originalBytes = doc.totalByteSize();
  const entries = extractTextEntries(doc);
  const entryById = new Map(entries.map((e) => [e.chunkId, e]));
  const cleaned = doc.clone();

  const beforeChunks = cleaned.chunks.length;
  cleaned.chunks = cleaned.chunks.filter((chunk) => {
    const ct = chunk.type;
    if (ct === "eXIf" && stripExif) return false;
    if (ct === "tIME" && stripTime) return false;
    if (ct === "pHYs" && stripPhys) return false;
    if (ct === "iCCP" && stripIccp) return false;
    if ((ct === "tEXt" || ct === "zTXt" || ct === "iTXt") && stripText) {
      if (keepAiInfo) {
        const entry = entryById.get(chunk.id);
        return entry ? isAiChunkInDoc(entry, entries) : false;
      }
      return false;
    }
    return true;
  });
  const removedCount = beforeChunks - cleaned.chunks.length;

  if (stripTrailing) {
    cleaned.stripTrailingData();
  }

  const cleanedBytes = cleaned.totalByteSize();
  const savedBytes = Math.max(0, originalBytes - cleanedBytes);

  return {
    document: cleaned,
    savedBytes,
    removedCount,
    originalBytes,
    cleanedBytes,
  };
}
