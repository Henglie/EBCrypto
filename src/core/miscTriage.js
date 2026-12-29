/*
 * miscTriage.js — 多文件 Misc 综合体检、批量频率矩阵与批量尾部剥离排序拼接内核。
 *
 * 提供 3 组纯前端、零 DOM 依赖的核心函数与注册 op：
 * 1) runMiscTriage / miscTriage        ：多文件递归综合体检（魔数/熵 + ZIP 伪加密自动修复展开 +
 *    PNG/APNG/GIF 元数据/LSB/尾嵌/宽高 CRC 检测 + 音频/二进制内嵌魔数雕刻 + strings/零宽/Base64 隐写/Flag 命中）
 * 2) runBatchFreqMatrix / batchFreqMatrix：多文件或分段文本字母频率矩阵、熵/不可见统计与 Top-1 一键拼接
 * 3) runBatchCarveConcat / batchCarveConcat：多文件自动尾挂/定偏移剥离、多策略排序与二进制拼接 + 魔数定名
 *
 * 红线：纯前端零外发，算法层零 UI/DOM 依赖；复用仓库既有核心解析器，不重复造轮子。
 */
import { register } from "./registry.js";
import { entropy } from "./magic/scorer.js";
import { zstegScan, scanPngMetadataAndTrailing } from "./zstegScan.js";
import { autoDecodeBinaryZeroWidth } from "./stegoDetect.js";
import { INVISIBLE_NAMES, BIDI_NAMES } from "./stegoText.js";
import {
  findMagicOffsets,
  detectImageFormat,
  decodeImageFrames,
  diffFramesRGBA,
} from "./stegSolve.js";
import { rewriteFlagBits, findEocd, crc32Bytes } from "./zipRepair.js";
import { parseZip, extractOne } from "./zipExtract.js";
import { extractExif, extractXmp } from "./imgMeta.js";
import { isPng, isPngTampered, applyPngSize, crc32 as pngCrc32 } from "./imagefix.js";
import { scanAscii, scanUtf16le } from "./stringsExtract.js";
import { inputToBytes } from "./compress.js";
import { inputError } from "./inputContract.js";

const DEFAULT_FLAG_REGEX = "[A-Za-z0-9_]{0,16}(?:flag|ctf|key)[A-Za-z0-9_]{0,8}\\{[^}\\r\\n]{1,200}\\}";
const DEFAULT_MAX_BYTES = 32 * 1024 * 1024;
const DEFAULT_MAX_ITEMS = 128;

const B64_STD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// ============================================================
// 基础字节与输入归一化工具
// ============================================================

function toUint8Array(v) {
  if (v instanceof Uint8Array) return v;
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (Array.isArray(v)) return Uint8Array.from(v);
  if (typeof v === "string") return new TextEncoder().encode(v);
  return new Uint8Array(0);
}

function u16le(b, o) {
  return (b[o] | (b[o + 1] << 8)) >>> 0;
}

function u32le(b, o) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] * 0x1000000)) >>> 0;
}

function u32be(b, o) {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function concatByteArrays(parts) {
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

function fileStem(name) {
  const base = String(name || "file").replace(/\\/g, "/").split("/").pop() || "file";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

function naturalCompare(a, b) {
  return String(a ?? "").localeCompare(String(b ?? ""), undefined, { numeric: true, sensitivity: "base" });
}

function parseOffsetValue(v) {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  const s = String(v ?? "0").trim();
  if (!s) return 0;
  if (/^0x[0-9a-f]+$/i.test(s)) return parseInt(s.slice(2), 16);
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) throw new Error(`无效偏移值：${v}（请填非负整数或 0x 十六进制）`);
  return Math.floor(n);
}

function normalizeFileList(input) {
  if (!input) return [];
  if (input instanceof Uint8Array || ArrayBuffer.isView(input) || input instanceof ArrayBuffer) {
    return [{ name: "input.bin", bytes: toUint8Array(input), lastModified: 0 }];
  }
  if (typeof input === "string") {
    return parseSectionedText(input);
  }
  const arr = Array.isArray(input) ? input : [input];
  return arr
    .filter((f) => f != null)
    .map((f, idx) => {
      const name = String(f.name || `file_${idx + 1}.bin`);
      const bytes = f.bytes != null
        ? toUint8Array(f.bytes)
        : (f.text != null ? new TextEncoder().encode(String(f.text)) : new Uint8Array(0));
      const lastModified = Number.isFinite(Number(f.lastModified)) ? Number(f.lastModified) : 0;
      return { name, bytes, lastModified, text: f.text != null ? String(f.text) : undefined };
    });
}

/** 解析 `=== name ===` 分段多文件文本（供批量分析 op 文本通道复用）。 */
function parseSectionedText(raw) {
  const s = String(raw ?? "");
  if (!s.trim()) return [];
  const re = /^===\s*(.+?)\s*===\s*$/gm;
  const headers = [];
  let m;
  while ((m = re.exec(s)) !== null) {
    headers.push({ name: m[1].trim(), start: m.index, bodyStart: m.index + m[0].length });
  }
  if (!headers.length) {
    return [{ name: "input.txt", bytes: new TextEncoder().encode(s), text: s, lastModified: 0 }];
  }
  const out = [];
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    const bodyEnd = i + 1 < headers.length ? headers[i + 1].start : s.length;
    const body = s.slice(h.bodyStart, bodyEnd).replace(/^\r?\n/, "").replace(/\r?\n$/, "");
    out.push({
      name: h.name || `section_${i + 1}.txt`,
      bytes: new TextEncoder().encode(body),
      text: body,
      lastModified: 0,
    });
  }
  return out;
}

const MIME_BY_EXT = {
  txt: "text/plain", log: "text/plain", md: "text/markdown", csv: "text/csv",
  json: "application/json", xml: "application/xml", html: "text/html",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  bmp: "image/bmp", webp: "image/webp",
  zip: "application/zip", gz: "application/gzip", "7z": "application/x-7z-compressed",
  rar: "application/vnd.rar", pdf: "application/pdf", wav: "audio/wav", mp3: "audio/mpeg",
  sqlite: "application/vnd.sqlite3", elf: "application/x-elf",
};

function guessMime(name, bytes) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ""));
  if (m && MIME_BY_EXT[m[1].toLowerCase()]) return MIME_BY_EXT[m[1].toLowerCase()];
  if (bytes && bytes.length >= 4) {
    const hits = findMagicOffsets(bytes.subarray(0, Math.min(bytes.length, 32)), 1);
    if (hits.length && hits[0].offset === 0) return hits[0].mime;
  }
  return "application/octet-stream";
}

function printableTextRatio(str) {
  const chars = [...str];
  if (!chars.length) return 0;
  let ok = 0;
  for (const ch of chars) {
    const cp = ch.codePointAt(0);
    if (cp === 0xfffd) continue;
    if ((cp >= 0x20 && cp <= 0x7e) || cp === 0x09 || cp === 0x0a || cp === 0x0d
      || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3000 && cp <= 0x303f)
      || (cp >= 0xff00 && cp <= 0xffef) || INVISIBLE_NAMES[cp]) {
      ok++;
    }
  }
  return ok / chars.length;
}

function isLikelyTextBytes(bytes, name = "") {
  if (!bytes.length) return false;
  if (/\.(txt|md|json|xml|html|csv|log|js|ts|py|c|cpp|h|sh|yml|yaml|ini|flag)$/i.test(name)) {
    let nul = 0;
    const n = Math.min(bytes.length, 4096);
    for (let i = 0; i < n; i++) if (bytes[i] === 0) nul++;
    if (nul === 0) return true;
  }
  const sample = bytes.subarray(0, Math.min(bytes.length, 8192));
  let nul = 0;
  for (let i = 0; i < sample.length; i++) if (sample[i] === 0) nul++;
  if (nul > 0) return false;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(sample);
  return printableTextRatio(text) >= 0.72;
}

function buildFlagMatcher(flagRegexStr) {
  const raw = String(flagRegexStr ?? "").trim() || DEFAULT_FLAG_REGEX;
  let re;
  try {
    re = new RegExp(raw, "gi");
  } catch {
    re = new RegExp(DEFAULT_FLAG_REGEX, "gi");
  }
  const prefixBraceMode = /\\\{\s*$/.test(raw) || /\{\s*$/.test(raw);
  return (text) => {
    if (!text) return [];
    const s = String(text);
    const out = [];
    const seen = new Set();
    re.lastIndex = 0;
    let m;
    let guard = 0;
    while ((m = re.exec(s)) !== null && guard++ < 200) {
      let hit = m[0];
      if (!hit) { re.lastIndex++; continue; }
      // 若用户只填了前缀正则（如 `flag\\{`），自动向后延展到同行的 `}`，便于人类直接复制完整 flag
      if (prefixBraceMode && !hit.includes("}")) {
        const close = s.indexOf("}", m.index + hit.length);
        const nl = s.indexOf("\n", m.index + hit.length);
        if (close > m.index && close - m.index <= 220 && (nl < 0 || close < nl)) {
          hit = s.slice(m.index, close + 1);
        }
      }
      if (!seen.has(hit)) {
        seen.add(hit);
        out.push(hit);
      }
    }
    return out;
  };
}

// ============================================================
// 文件尾挂精确切分（PNG / JPEG / GIF / WAV / BMP / PDF）
// ============================================================

function findPngEndOffset(b) {
  if (b.length < 8 || !isPng(b)) return -1;
  let pos = 8;
  while (pos + 8 <= b.length) {
    const len = u32be(b, pos);
    const type = String.fromCharCode(b[pos + 4], b[pos + 5], b[pos + 6], b[pos + 7]);
    const next = pos + 12 + len;
    if (next > b.length) break;
    if (type === "IEND") return next;
    pos = next;
  }
  // 兜底：若中间 chunk 长度异常，按标准 12 字节空 IEND 签名定位
  const iendFull = [0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
  for (let i = b.length - 12; i >= 8; i--) {
    let ok = true;
    for (let k = 0; k < 12; k++) if (b[i + k] !== iendFull[k]) { ok = false; break; }
    if (ok) return i + 12;
  }
  return -1;
}

function findJpegEndOffset(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return -1;
  let i = 2;
  let inEntropy = false;
  while (i + 1 < b.length) {
    if (inEntropy) {
      if (b[i] !== 0xff) { i++; continue; }
      while (i + 1 < b.length && b[i + 1] === 0xff) i++;
      if (i + 1 >= b.length) break;
      const m = b[i + 1];
      if (m === 0x00 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      if (m === 0xd9) return i + 2;
      inEntropy = false;
    }
    if (b[i] !== 0xff) { i++; continue; }
    while (i + 1 < b.length && b[i + 1] === 0xff) i++;
    if (i + 1 >= b.length) break;
    const marker = b[i + 1];
    if (marker === 0xd9) return i + 2;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    if (i + 3 >= b.length) break;
    const segLen = (b[i + 2] << 8) | b[i + 3];
    if (segLen < 2) break;
    i += 2 + segLen;
    if (marker === 0xda) inEntropy = true;
  }
  return -1;
}

function findGifEndOffset(b) {
  if (b.length < 14 || b[0] !== 0x47 || b[1] !== 0x49 || b[2] !== 0x46 || b[3] !== 0x38) return -1;
  const packed = b[10];
  let pos = 13 + ((packed & 0x80) ? 3 * (1 << ((packed & 7) + 1)) : 0);
  while (pos < b.length) {
    const tag = b[pos++];
    if (tag === 0x3b) return pos;
    if (tag === 0x21) {
      if (pos >= b.length) return -1;
      pos++; // label
      while (pos < b.length) {
        const n = b[pos++];
        if (!n) break;
        pos += n;
      }
    } else if (tag === 0x2c) {
      if (pos + 9 > b.length) return -1;
      const lp = b[pos + 8];
      pos += 9 + ((lp & 0x80) ? 3 * (1 << ((lp & 7) + 1)) : 0);
      if (pos >= b.length) return -1;
      pos++; // LZW min code size
      while (pos < b.length) {
        const n = b[pos++];
        if (!n) break;
        pos += n;
      }
    } else {
      return -1;
    }
  }
  return -1;
}

function findPdfEndOffset(b) {
  if (b.length < 10 || b[0] !== 0x25 || b[1] !== 0x50 || b[2] !== 0x44 || b[3] !== 0x46) return -1;
  const eof = [0x25, 0x25, 0x45, 0x4f, 0x46]; // %%EOF
  for (let i = b.length - 5; i >= 0; i--) {
    let ok = true;
    for (let k = 0; k < 5; k++) if (b[i + k] !== eof[k]) { ok = false; break; }
    if (ok) {
      let end = i + 5;
      while (end < b.length && (b[end] === 0x0d || b[end] === 0x0a)) end++;
      return end;
    }
  }
  return -1;
}

/**
 * 定位单文件尾部附加数据起点并返回剥离片段。
 * @param {Uint8Array} bytes
 * @param {object} opts { extractMode: "autoTail"|"fixedOffset"|"raw", skipOffset: 0 }
 */
export function carveFileTail(bytes, opts = {}) {
  const b = toUint8Array(bytes);
  const mode = String(opts.extractMode || "autoTail");
  if (mode === "raw") {
    return { offset: 0, format: "RAW", tail: b.slice(), found: true };
  }
  if (mode === "fixedOffset") {
    const off = parseOffsetValue(opts.skipOffset ?? 0);
    const clamped = Math.min(off, b.length);
    return { offset: clamped, format: "FIXED", tail: b.subarray(clamped).slice(), found: clamped < b.length };
  }
  // autoTail：按容器格式精确结束点剥离尾部附加数据
  let end = -1;
  let format = "UNKNOWN";
  if (isPng(b)) {
    format = "PNG";
    end = findPngEndOffset(b);
  } else if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    format = "JPEG";
    end = findJpegEndOffset(b);
  } else if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) {
    format = "GIF";
    end = findGifEndOffset(b);
  } else if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) {
    format = "RIFF";
    const riffEnd = u32le(b, 4) + 8;
    if (riffEnd >= 12 && riffEnd <= b.length) end = riffEnd;
  } else if (b.length >= 14 && b[0] === 0x42 && b[1] === 0x4d) {
    format = "BMP";
    const bmpEnd = u32le(b, 2);
    if (bmpEnd >= 14 && bmpEnd <= b.length) end = bmpEnd;
  } else if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
    format = "PDF";
    end = findPdfEndOffset(b);
  }
  if (end < 0 || end >= b.length) {
    return { offset: end, format, tail: new Uint8Array(0), found: false };
  }
  return { offset: end, format, tail: b.subarray(end).slice(), found: true };
}

// ============================================================
// Base64 多行填充位隐写探测 + 快速 PNG 宽高恢复 + 嵌文件雕刻
// ============================================================

function detectBase64MultiLineStego(text) {
  const lines = String(text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 4) return null;
  let b64Count = 0;
  let padLines = 0;
  let bits = "";
  let nonZeroBits = 0;

  for (const line of lines) {
    if (!/^[A-Za-z0-9+/]{2,}={0,2}$/.test(line) || line.length < 4 || line.length % 4 !== 0) continue;
    b64Count++;
    const eq = line.endsWith("==") ? 2 : (line.endsWith("=") ? 1 : 0);
    if (!eq) continue;
    padLines++;
    const lastCh = line[line.length - eq - 1];
    const idx = B64_STD.indexOf(lastCh);
    if (idx < 0) continue;
    const nbits = eq * 2;
    const mask = (1 << nbits) - 1;
    const hidden = idx & mask;
    if (hidden !== 0) nonZeroBits++;
    bits += hidden.toString(2).padStart(nbits, "0");
  }
  if (b64Count < 4 || b64Count < lines.length * 0.5 || padLines < 2 || !nonZeroBits || bits.length < 8) {
    return null;
  }
  const byteLen = Math.floor(bits.length / 8);
  const out = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  // 去掉末尾可能补齐的 NUL
  let end = out.length;
  while (end > 0 && out[end - 1] === 0) end--;
  const trimmed = out.subarray(0, end);
  if (!trimmed.length) return null;
  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(trimmed);
  const ratio = printableTextRatio(decoded);
  if (ratio < 0.75) return null;
  return { linesChecked: b64Count, padLines, bitCount: bits.length, text: decoded, printableRatio: ratio };
}

/** 轻量 PNG 宽高 CRC 恢复（仅单维 1..8192 + 小范围双维 1..512，保证体检毫秒级完成）。 */
function fastRecoverPngSize(buf) {
  if (!isPng(buf) || buf.length < 33 || !isPngTampered(buf)) return null;
  const stored = u32be(buf, 29);
  const curW = u32be(buf, 16);
  const curH = u32be(buf, 20);
  const ihdr = new Uint8Array(17);
  ihdr[0] = 0x49; ihdr[1] = 0x48; ihdr[2] = 0x44; ihdr[3] = 0x52;
  ihdr.set(buf.subarray(24, 29), 12);
  const setWH = (w, h) => {
    ihdr[4] = (w >>> 24) & 0xff; ihdr[5] = (w >>> 16) & 0xff; ihdr[6] = (w >>> 8) & 0xff; ihdr[7] = w & 0xff;
    ihdr[8] = (h >>> 24) & 0xff; ihdr[9] = (h >>> 16) & 0xff; ihdr[10] = (h >>> 8) & 0xff; ihdr[11] = h & 0xff;
  };
  for (let h = 1; h <= 8192; h++) {
    setWH(curW, h);
    if (pngCrc32(ihdr) === stored) return { width: curW, height: h, mode: "height-only" };
  }
  for (let w = 1; w <= 8192; w++) {
    setWH(w, curH);
    if (pngCrc32(ihdr) === stored) return { width: w, height: curH, mode: "width-only" };
  }
  for (let h = 1; h <= 512; h++) {
    for (let w = 1; w <= 512; w++) {
      setWH(w, h);
      if (pngCrc32(ihdr) === stored) return { width: w, height: h, mode: "both" };
    }
  }
  return null;
}

function extractGifComments(b) {
  const comments = [];
  if (b.length < 14 || b[0] !== 0x47 || b[1] !== 0x49 || b[2] !== 0x46 || b[3] !== 0x38) return comments;
  const packed = b[10];
  let pos = 13 + ((packed & 0x80) ? 3 * (1 << ((packed & 7) + 1)) : 0);
  while (pos < b.length) {
    const tag = b[pos++];
    if (tag === 0x3b) break;
    if (tag === 0x21) {
      if (pos >= b.length) break;
      const label = b[pos++];
      const parts = [];
      while (pos < b.length) {
        const n = b[pos++];
        if (!n) break;
        const end = Math.min(pos + n, b.length);
        if (label === 0xfe) parts.push(b.subarray(pos, end));
        pos = end;
      }
      if (label === 0xfe && parts.length) {
        const joined = concatByteArrays(parts);
        comments.push(new TextDecoder("utf-8", { fatal: false }).decode(joined));
      }
    } else if (tag === 0x2c) {
      if (pos + 9 > b.length) break;
      const lp = b[pos + 8];
      pos += 9 + ((lp & 0x80) ? 3 * (1 << ((lp & 7) + 1)) : 0);
      if (pos >= b.length) break;
      pos++;
      while (pos < b.length) {
        const n = b[pos++];
        if (!n) break;
        pos += n;
      }
    } else break;
  }
  return comments;
}

function detectPrimaryFileType(bytes, name = "") {
  if (!bytes.length) return { fileType: "EMPTY", magic: null };
  const imgFmt = detectImageFormat(bytes);
  if (imgFmt !== "unknown") return { fileType: imgFmt.toUpperCase(), magic: imgFmt.toUpperCase() };
  const hits = findMagicOffsets(bytes.subarray(0, Math.min(bytes.length, 32)), 2);
  if (hits.length && hits[0].offset === 0) {
    return { fileType: hits[0].format, magic: hits[0].magicHex };
  }
  if (isLikelyTextBytes(bytes, name)) return { fileType: "TEXT", magic: null };
  return { fileType: "BIN", magic: null };
}

/** 验证并刻出位于 offset 处的内嵌文件字节，返回 { bytes, end } 或 null（过滤误报）。 */
function carveEmbeddedAt(buf, hit) {
  const off = hit.offset;
  if (off < 0 || off >= buf.length) return null;
  const slice = buf.subarray(off);
  if (hit.format === "ZIP") {
    const eocd = findEocd(slice);
    if (eocd < 0) return null;
    const commentLen = eocd + 22 <= slice.length ? u16le(slice, eocd + 20) : 0;
    const endRel = Math.min(slice.length, eocd + 22 + commentLen);
    return { bytes: slice.subarray(0, endRel).slice(), end: off + endRel };
  }
  if (hit.format === "PNG") {
    if (slice.length < 33 || slice[12] !== 0x49 || slice[13] !== 0x48 || slice[14] !== 0x44 || slice[15] !== 0x52) {
      return null;
    }
    const endRel = findPngEndOffset(slice);
    const len = endRel > 0 ? endRel : slice.length;
    return { bytes: slice.subarray(0, len).slice(), end: off + len };
  }
  if (hit.format === "JPEG") {
    if (slice.length < 16) return null;
    const endRel = findJpegEndOffset(slice);
    if (endRel < 0) return null;
    return { bytes: slice.subarray(0, endRel).slice(), end: off + endRel };
  }
  if (hit.format === "GIF") {
    if (slice.length < 14) return null;
    const endRel = findGifEndOffset(slice);
    if (endRel < 0) return null;
    return { bytes: slice.subarray(0, endRel).slice(), end: off + endRel };
  }
  if (hit.format === "PDF") {
    const endRel = findPdfEndOffset(slice);
    if (endRel < 0) return null;
    return { bytes: slice.subarray(0, endRel).slice(), end: off + endRel };
  }
  if (hit.format === "WAV" || hit.format === "WEBP" || hit.format === "AVI") {
    if (slice.length < 12) return null;
    const riffLen = u32le(slice, 4) + 8;
    if (riffLen < 12 || riffLen > slice.length) return null;
    return { bytes: slice.subarray(0, riffLen).slice(), end: off + riffLen };
  }
  if (["7Z", "RAR", "GZIP", "BZIP2", "XZ", "SQLite", "ELF"].includes(hit.format)) {
    if (slice.length < 16) return null;
    return { bytes: slice.slice(), end: buf.length };
  }
  return null;
}

// ============================================================
// 1. runMiscTriage — 多文件 Misc 一键综合体检内核
// ============================================================

/**
 * 多文件 Misc 递归综合体检引擎。
 * @param {Array<{name:string,bytes:Uint8Array,lastModified?:number}>} files
 * @param {object} opts { flagRegex, recursiveZip=true, maxDepth=3, maxBytes=33554432 }
 * @returns {{ summary:object, hits:Array, items:Array, artifacts:Array, text:string }}
 */
export function runMiscTriage(files, opts = {}) {
  const inputFiles = normalizeFileList(files);
  const flagRegex = opts.flagRegex != null && String(opts.flagRegex).trim()
    ? String(opts.flagRegex).trim()
    : DEFAULT_FLAG_REGEX;
  const recursiveZip = opts.recursiveZip !== false;
  const maxDepth = Math.max(0, Math.min(8, Math.floor(Number(opts.maxDepth ?? 3))));
  const maxBytes = Math.max(1024, Math.floor(Number(opts.maxBytes ?? DEFAULT_MAX_BYTES)));
  const maxItems = Math.max(1, Math.min(512, Math.floor(Number(opts.maxItems ?? DEFAULT_MAX_ITEMS))));
  const zstegMaxBit = Math.max(0, Math.min(7, Math.floor(Number(opts.zstegMaxBit ?? 0)) || 0));

  const findFlags = buildFlagMatcher(flagRegex);
  const hits = [];
  const items = [];
  const artifacts = [];
  const usedArtifactNames = new Set();
  const seenContent = new Set();
  const uniqueFlags = new Set();
  let totalScannedBytes = 0;
  let maxDepthReached = 0;

  const uniqueArtifactName = (raw) => {
    const safe = String(raw || "artifact.bin").replace(/\\/g, "/").split("/").pop().replace(/[\x00-\x1f<>:"|?*]/g, "_") || "artifact.bin";
    if (!usedArtifactNames.has(safe)) { usedArtifactNames.add(safe); return safe; }
    const dot = safe.lastIndexOf(".");
    const stem = dot > 0 ? safe.slice(0, dot) : safe;
    const ext = dot > 0 ? safe.slice(dot) : "";
    let n = 2;
    while (usedArtifactNames.has(`${stem}_${n}${ext}`)) n++;
    const out = `${stem}_${n}${ext}`;
    usedArtifactNames.add(out);
    return out;
  };

  const addArtifact = ({ name, mime, bytes, source, kind }) => {
    const outName = uniqueArtifactName(name);
    const entry = {
      name: outName,
      mime: mime || guessMime(outName, bytes),
      bytes,
      source: [...source],
      kind,
    };
    artifacts.push(entry);
    return entry;
  };

  const addHit = (h) => {
    hits.push({
      id: `hit_${hits.length + 1}`,
      priority: h.priority ?? 50,
      kind: h.kind,
      file: h.file,
      sourceChain: [...h.sourceChain],
      title: h.title,
      detail: h.detail,
      ...(h.match ? { match: h.match } : {}),
    });
  };

  const recordFlagsFromText = (text, fileName, sourceChain, via, itemFlags) => {
    const matched = findFlags(text);
    for (const fl of matched) {
      if (!itemFlags.includes(fl)) itemFlags.push(fl);
      uniqueFlags.add(fl);
      addHit({
        priority: 1,
        kind: "flag",
        file: fileName,
        sourceChain,
        title: `命中 Flag（${via}）`,
        detail: fl,
        match: fl,
      });
    }
    return matched;
  };

  const analyzeOne = (fileObj, depth, sourceChain) => {
    if (items.length >= maxItems) return;
    const bytes = toUint8Array(fileObj.bytes);
    if (totalScannedBytes + bytes.length > maxBytes) {
      items.push({
        name: fileObj.name, depth, sourceChain: [...sourceChain], size: bytes.length,
        fileType: "SKIPPED", magic: null, entropy: 0,
        findings: [`超出总字节预算（${maxBytes} 字节），已跳过`], flags: [],
      });
      return;
    }
    const contentKey = `${bytes.length}:${crc32Bytes(bytes.subarray(0, Math.min(bytes.length, 262144)))}:${crc32Bytes(bytes.subarray(Math.max(0, bytes.length - 65536)))}`;
    if (depth > 0 && seenContent.has(contentKey)) return;
    seenContent.add(contentKey);
    totalScannedBytes += bytes.length;
    if (depth > maxDepthReached) maxDepthReached = depth;

    // ① 魔数识别 + 熵计算
    const { fileType, magic } = detectPrimaryFileType(bytes, fileObj.name);
    const ent = Number(entropy(bytes).toFixed(3));
    const findings = [];
    const itemFlags = [];
    const item = {
      name: fileObj.name,
      depth,
      sourceChain: [...sourceChain],
      size: bytes.length,
      fileType,
      magic,
      entropy: ent,
      findings,
      flags: itemFlags,
    };
    items.push(item);

    const carvedRanges = [];
    const rangeCovered = (off) => carvedRanges.some(([s, e]) => off >= s && off < e);
    const childQueue = [];

    // ② ZIP 检测 + 伪加密自动原地修复 + 递归展开
    if (fileType === "ZIP" || (/\.zip$/i.test(fileObj.name) && findEocd(bytes) >= 0)) {
      let zipBytes = bytes;
      let zipInfo = { entries: 0, pseudoRepaired: false, extracted: 0, encrypted: 0, comment: "" };
      try {
        let parsed = parseZip(zipBytes);
        zipInfo.entries = parsed.entries.length;
        zipInfo.comment = parsed.comment || "";
        if (parsed.comment) {
          findings.push(`ZIP 注释: ${parsed.comment.slice(0, 160)}`);
          recordFlagsFromText(parsed.comment, fileObj.name, sourceChain, "ZIP 注释", itemFlags);
        }
        // 检测是否有加密位被置位
        const hasFlagged = parsed.entries.some((e) => !e.isDir && (e.flags & 1) && e.method !== 99 && !e.aesExtra);
        if (hasFlagged) {
          const repaired = new Uint8Array(zipBytes);
          try {
            const rw = rewriteFlagBits(repaired, "clear", false);
            if (rw.changed > 0 || rw.lfhChanged > 0) {
              const repParsed = parseZip(repaired);
              let pseudoVerified = false;
              for (const entEntry of repParsed.entries) {
                if (entEntry.isDir) continue;
                try {
                  extractOne(repaired, entEntry, "", true);
                  pseudoVerified = true;
                  break;
                } catch { /* 继续试下一条 */ }
              }
              if (pseudoVerified) {
                zipBytes = repaired;
                parsed = repParsed;
                zipInfo.pseudoRepaired = true;
                const repArt = addArtifact({
                  name: `${fileStem(fileObj.name)}_repaired.zip`,
                  mime: "application/zip",
                  bytes: repaired,
                  source: [...sourceChain, "zipRepair"],
                  kind: "zip-repaired",
                });
                findings.push(`检测到 ZIP 伪加密（CDH 清 ${rw.changed} / LFH 清 ${rw.lfhChanged}），已原地修复并生成 ${repArt.name}`);
                addHit({
                  priority: 15,
                  kind: "zip-pseudo-repaired",
                  file: fileObj.name,
                  sourceChain,
                  title: "ZIP 伪加密已自动修复",
                  detail: `清除了 ${rw.changed} 个 CDH / ${rw.lfhChanged} 个 LFH 加密位，产物: ${repArt.name}`,
                });
              } else {
                zipInfo.encrypted = parsed.entries.filter((e) => !e.isDir && (e.flags & 1)).length;
                findings.push(`ZIP 含 ${zipInfo.encrypted} 个加密条目（清位后 CRC 未通过，疑似真加密，需口令爆破）`);
              }
            }
          } catch { /* 伪加密改写失败时回退原字节 */ }
        }
        if (recursiveZip && depth < maxDepth) {
          for (const entry of parsed.entries) {
            if (entry.isDir) continue;
            try {
              const ex = extractOne(zipBytes, entry, "", true);
              zipInfo.extracted++;
              const childSource = [...sourceChain, entry.name];
              const art = addArtifact({
                name: entry.name,
                mime: guessMime(entry.name, ex.bytes),
                bytes: ex.bytes,
                source: childSource,
                kind: "zip-extracted",
              });
              childQueue.push({
                file: { name: entry.name, bytes: ex.bytes, lastModified: 0 },
                depth: depth + 1,
                sourceChain: childSource,
              });
              findings.push(`展开 ZIP 条目: ${entry.name}（${ex.bytes.length} B → ${art.name}${ex.pseudo ? "，伪加密明文" : ""}）`);
            } catch (e) {
              findings.push(`ZIP 条目 ${entry.name} 未能自动展开: ${e && e.message ? e.message : String(e)}`);
            }
          }
        }
      } catch (e) {
        findings.push(`ZIP 结构解析失败: ${e && e.message ? e.message : String(e)}`);
      }
      item.zip = zipInfo;
    }

    // ③ PNG / APNG / GIF / JPEG 深度分析
    if (fileType === "PNG" || fileType === "APNG") {
      const imgInfo = { format: fileType, ihdrTampered: false, frames: 1 };
      // IHDR CRC 异常检测与快速恢复
      if (isPngTampered(bytes)) {
        imgInfo.ihdrTampered = true;
        findings.push("PNG IHDR CRC32 校验不符，宽高可能被篡改");
        const rec = fastRecoverPngSize(bytes);
        if (rec) {
          const fixedPng = applyPngSize(bytes, rec.width, rec.height);
          const art = addArtifact({
            name: `${fileStem(fileObj.name)}_size_fixed.png`,
            mime: "image/png",
            bytes: fixedPng,
            source: [...sourceChain, "pngSizeRecover"],
            kind: "png-repaired",
          });
          imgInfo.recoveredSize = rec;
          findings.push(`已恢复真实宽高 ${rec.width}×${rec.height}（${rec.mode}）→ ${art.name}`);
          addHit({
            priority: 14,
            kind: "png-ihdr-repaired",
            file: fileObj.name,
            sourceChain,
            title: `PNG 宽高篡改已自动恢复 (${rec.width}×${rec.height})`,
            detail: `模式: ${rec.mode}，修复文件: ${art.name}`,
          });
        } else {
          addHit({
            priority: 25,
            kind: "png-ihdr-tampered",
            file: fileObj.name,
            sourceChain,
            title: "PNG IHDR CRC 校验异常",
            detail: "建议使用 PNG 宽高爆破恢复进一步扩大搜索范围",
          });
        }
      }
      // APNG 动图帧数检测
      if (fileType === "APNG") {
        try {
          const dec = decodeImageFrames(bytes, { maxFrames: 32 });
          imgInfo.frames = dec.total;
          let diffFrames = 0;
          for (let i = 1; i < dec.frames.length; i++) {
            if (diffFramesRGBA(dec.frames[i - 1], dec.frames[i], 1).changedPixels > 0) diffFrames++;
          }
          findings.push(`APNG 动图：${dec.width}×${dec.height}，共 ${dec.total} 帧（已检相邻变化帧对 ${diffFrames} 个）`);
          addHit({
            priority: 30,
            kind: "apng-detected",
            file: fileObj.name,
            sourceChain,
            title: `检测到 APNG 动图（${dec.total} 帧）`,
            detail: `尺寸 ${dec.width}×${dec.height}，可用动图多帧提取查看逐帧与差分`,
          });
        } catch (e) {
          findings.push(`APNG 帧解码受限: ${e && e.message ? e.message : String(e)}`);
        }
      }
      // 增强版 zstegScan（tEXt/zTXt/iTXt/eXIf/私有块 + IEND 尾嵌 + 像素 LSB）
      let zres = null;
      try {
        zres = zstegScan(bytes, { maxBit: zstegMaxBit, columnMajor: false, flagRegex });
      } catch {
        const metaOnly = scanPngMetadataAndTrailing(bytes, { flagRegex });
        zres = {
          width: 0, height: 0, channels: 0, tried: 0,
          best: "", bestNote: "", candidates: [], lsbCandidates: [],
          metadata: metaOnly.metadata, trailing: metaOnly.trailing, flagMatches: [],
        };
      }
      item.zsteg = {
        tried: zres.tried,
        metadataCount: zres.metadata.length,
        hasTrailing: !!zres.trailing,
        flagMatchCount: zres.flagMatches.length,
        topCandidates: zres.candidates.slice(0, 6).map((c) => ({
          kind: c.kind, note: c.note, spec: c.spec, score: Number(c.score.toFixed(3)),
          flagMatch: !!c.flagMatch, preview: String(c.text || "").slice(0, 140),
        })),
      };
      for (const m of zres.metadata) {
        if (m.kind === "trailing") continue;
        findings.push(`PNG ${m.note}: ${String(m.text || "").slice(0, 160)}`);
        const fms = recordFlagsFromText(m.text, fileObj.name, sourceChain, `PNG ${m.note}`, itemFlags);
        if (!fms.length && m.text && String(m.text).trim().length >= 3) {
          addHit({
            priority: 36,
            kind: "png-meta",
            file: fileObj.name,
            sourceChain,
            title: `PNG 元数据/私有块 (${m.note})`,
            detail: String(m.text).slice(0, 200),
          });
        }
      }
      for (const c of (zres.lsbCandidates || [])) {
        const fms = recordFlagsFromText(c.text, fileObj.name, sourceChain, `LSB ${c.spec || c.note}`, itemFlags);
        if (fms.length) {
          findings.push(`LSB 命中 (${c.spec || c.note}): ${c.text.slice(0, 160)}`);
        } else if (c.score >= 1.2 && c.text.trim().length >= 8) {
          findings.push(`LSB 可读候选 (${c.spec || c.note}, score=${c.score.toFixed(2)}): ${c.text.slice(0, 120)}`);
        }
      }
      if (zres.trailing && zres.trailing.length > 0) {
        const tr = zres.trailing;
        carvedRanges.push([tr.offset, bytes.length]);
        findings.push(`IEND 后存在 ${tr.length} 字节尾部附加数据（魔数: ${tr.magic || "无/文本"}）`);
        recordFlagsFromText(tr.preview, fileObj.name, sourceChain, "PNG 尾嵌预览", itemFlags);
        const tailMagics = findMagicOffsets(tr.bytes, 8);
        if (tailMagics.length && depth < maxDepth) {
          let carvedTail = false;
          for (const th of tailMagics) {
            const carved = carveEmbeddedAt(tr.bytes, th);
            if (!carved) continue;
            carvedTail = true;
            const childName = `${fileStem(fileObj.name)}_tail_${th.offset}.${th.ext}`;
            const childSource = [...sourceChain, `trailing:${th.format}@0x${(tr.offset + th.offset).toString(16)}`];
            const art = addArtifact({
              name: childName,
              mime: th.mime,
              bytes: carved.bytes,
              source: childSource,
              kind: "carved-trailing",
            });
            addHit({
              priority: 18,
              kind: "trailing-embedded",
              file: fileObj.name,
              sourceChain,
              title: `PNG 尾挂内嵌 ${th.format}（${carved.bytes.length} B）`,
              detail: `偏移 0x${(tr.offset + th.offset).toString(16)}，已刻出 ${art.name} 并递归体检`,
            });
            childQueue.push({
              file: { name: art.name, bytes: carved.bytes, lastModified: 0 },
              depth: depth + 1,
              sourceChain: childSource,
            });
            if (th.offset === 0 && carved.end >= tr.bytes.length) break;
          }
          if (!carvedTail) {
            const art = addArtifact({
              name: `${fileStem(fileObj.name)}_trailing.bin`,
              mime: "application/octet-stream",
              bytes: tr.bytes,
              source: [...sourceChain, "trailing"],
              kind: "carved-trailing",
            });
            childQueue.push({
              file: { name: art.name, bytes: tr.bytes, lastModified: 0 },
              depth: depth + 1,
              sourceChain: [...sourceChain, "trailing"],
            });
          }
        } else if (tr.length > 0 && depth < maxDepth) {
          const art = addArtifact({
            name: `${fileStem(fileObj.name)}_trailing.${isLikelyTextBytes(tr.bytes) ? "txt" : "bin"}`,
            mime: isLikelyTextBytes(tr.bytes) ? "text/plain" : "application/octet-stream",
            bytes: tr.bytes,
            source: [...sourceChain, "trailing"],
            kind: "carved-trailing",
          });
          childQueue.push({
            file: { name: art.name, bytes: tr.bytes, lastModified: 0 },
            depth: depth + 1,
            sourceChain: [...sourceChain, "trailing"],
          });
        }
      }
      item.image = imgInfo;
    } else if (fileType === "GIF") {
      const imgInfo = { format: "GIF", frames: 0, comments: [] };
      try {
        const dec = decodeImageFrames(bytes, { maxFrames: 32 });
        imgInfo.frames = dec.total;
        findings.push(`GIF 动图：${dec.width}×${dec.height}，共 ${dec.total} 帧`);
        if (dec.total > 1) {
          addHit({
            priority: 35,
            kind: "gif-frames",
            file: fileObj.name,
            sourceChain,
            title: `检测到多帧 GIF（${dec.total} 帧）`,
            detail: `尺寸 ${dec.width}×${dec.height}`,
          });
        }
      } catch (e) {
        findings.push(`GIF 帧解码受限: ${e && e.message ? e.message : String(e)}`);
      }
      const comments = extractGifComments(bytes);
      imgInfo.comments = comments;
      for (const cm of comments) {
        findings.push(`GIF 注释: ${cm.slice(0, 160)}`);
        recordFlagsFromText(cm, fileObj.name, sourceChain, "GIF 注释", itemFlags);
      }
      const tail = carveFileTail(bytes, { extractMode: "autoTail" });
      if (tail.found && tail.tail.length > 0) {
        carvedRanges.push([tail.offset, bytes.length]);
        findings.push(`GIF 0x3B 后存在 ${tail.tail.length} 字节尾部附加数据`);
        if (depth < maxDepth) {
          const extHit = findMagicOffsets(tail.tail, 1);
          const ext = extHit.length && extHit[0].offset === 0 ? extHit[0].ext : "bin";
          const mime = extHit.length && extHit[0].offset === 0 ? extHit[0].mime : "application/octet-stream";
          const art = addArtifact({
            name: `${fileStem(fileObj.name)}_tail.${ext}`,
            mime,
            bytes: tail.tail,
            source: [...sourceChain, "gif-tail"],
            kind: "carved-trailing",
          });
          childQueue.push({ file: { name: art.name, bytes: tail.tail, lastModified: 0 }, depth: depth + 1, sourceChain: [...sourceChain, "gif-tail"] });
        }
      }
      item.image = imgInfo;
    } else if (fileType === "JPEG") {
      const exif = extractExif(bytes);
      if (exif && exif.tags && exif.tags.length) {
        for (const t of exif.tags) {
          findings.push(`EXIF ${t.name}: ${t.value.slice(0, 160)}`);
          recordFlagsFromText(t.value, fileObj.name, sourceChain, `EXIF ${t.name}`, itemFlags);
        }
        addHit({
          priority: 38,
          kind: "exif",
          file: fileObj.name,
          sourceChain,
          title: `JPEG EXIF 元数据（${exif.tags.length} 项）`,
          detail: exif.tags.slice(0, 4).map((t) => `${t.name}=${t.value}`).join("; ").slice(0, 200),
        });
      }
      const xmp = extractXmp(bytes);
      if (xmp) {
        findings.push(`检测到 JPEG XMP 元数据（${xmp.length} 字符）`);
        recordFlagsFromText(xmp, fileObj.name, sourceChain, "JPEG XMP", itemFlags);
      }
      const tail = carveFileTail(bytes, { extractMode: "autoTail" });
      if (tail.found && tail.tail.length > 0) {
        carvedRanges.push([tail.offset, bytes.length]);
        findings.push(`JPEG FFD9 后存在 ${tail.tail.length} 字节尾部附加数据`);
        if (depth < maxDepth) {
          const extHit = findMagicOffsets(tail.tail, 1);
          const ext = extHit.length && extHit[0].offset === 0 ? extHit[0].ext : "bin";
          const mime = extHit.length && extHit[0].offset === 0 ? extHit[0].mime : "application/octet-stream";
          const art = addArtifact({
            name: `${fileStem(fileObj.name)}_tail.${ext}`,
            mime,
            bytes: tail.tail,
            source: [...sourceChain, "jpeg-tail"],
            kind: "carved-trailing",
          });
          childQueue.push({ file: { name: art.name, bytes: tail.tail, lastModified: 0 }, depth: depth + 1, sourceChain: [...sourceChain, "jpeg-tail"] });
        }
      }
    }

    // ④ WAV / MP3 / 其他二进制内嵌魔数扫描与自动刻出递归
    if (fileType !== "ZIP" && fileType !== "TEXT" && fileType !== "EMPTY") {
      if (fileType === "WAV" && bytes.length >= 12) {
        const riffEnd = u32le(bytes, 4) + 8;
        if (riffEnd >= 12 && riffEnd < bytes.length) {
          findings.push(`WAV RIFF 声明长度 ${riffEnd} 字节，尾部多出 ${bytes.length - riffEnd} 字节`);
        }
      }
      const embeddedHits = findMagicOffsets(bytes, 32).filter((h) => h.offset > 0 && !rangeCovered(h.offset));
      for (const eh of embeddedHits) {
        if (rangeCovered(eh.offset)) continue;
        const carved = carveEmbeddedAt(bytes, eh);
        if (!carved || carved.bytes.length < 12) continue;
        carvedRanges.push([eh.offset, carved.end]);
        const childSource = [...sourceChain, `carved@0x${eh.offset.toString(16)}:${eh.format}`];
        const art = addArtifact({
          name: `${fileStem(fileObj.name)}_0x${eh.offset.toString(16)}.${eh.ext}`,
          mime: eh.mime,
          bytes: carved.bytes,
          source: childSource,
          kind: "carved-embedded",
        });
        findings.push(`发现内嵌 ${eh.format} @ 0x${eh.offset.toString(16)}（${carved.bytes.length} B → ${art.name}）`);
        addHit({
          priority: 18,
          kind: "embedded-carved",
          file: fileObj.name,
          sourceChain,
          title: `发现内嵌 ${eh.format} 文件 @ 0x${eh.offset.toString(16)}`,
          detail: `大小 ${carved.bytes.length} 字节，已自动刻出 ${art.name} 并递归分析`,
        });
        if (depth < maxDepth) {
          childQueue.push({
            file: { name: art.name, bytes: carved.bytes, lastModified: 0 },
            depth: depth + 1,
            sourceChain: childSource,
          });
        }
      }
    }

    // ⑤ 文本 / strings / 零宽（含 2 符号自动试解） / Base64 多行隐写 / Flag 正则
    const asText = fileType === "TEXT" || isLikelyTextBytes(bytes, fileObj.name);
    if (asText) {
      const txt = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      recordFlagsFromText(txt, fileObj.name, sourceChain, "明文文本", itemFlags);

      const zw = autoDecodeBinaryZeroWidth(txt);
      if (zw.totalInvisible > 0) {
        item.zw = {
          totalInvisible: zw.totalInvisible,
          twoSymbol: zw.twoSymbol,
          candidates: zw.candidates.map((c) => ({ mapping: c.mapping, text: c.text, printableRatio: c.printableRatio })),
        };
        findings.push(`检测到 ${zw.totalInvisible} 个不可见/零宽字符`);
        if (zw.candidates.length) {
          const best = zw.candidates[0];
          findings.push(`零宽 2 符号自动反解 (${best.mapping}): ${best.text.slice(0, 160)}`);
          addHit({
            priority: 12,
            kind: "zw-decoded",
            file: fileObj.name,
            sourceChain,
            title: `零宽二元自动反解明文 (${best.mapping})`,
            detail: best.text.slice(0, 240),
          });
          recordFlagsFromText(best.text, fileObj.name, sourceChain, "零宽自动反解", itemFlags);
        }
      }

      const b64s = detectBase64MultiLineStego(txt);
      if (b64s) {
        item.base64Stego = b64s;
        findings.push(`Base64 多行隐写探测命中（${b64s.padLines} 行含填充，${b64s.bitCount} 比特）: ${b64s.text.slice(0, 160)}`);
        addHit({
          priority: 13,
          kind: "base64-stego",
          file: fileObj.name,
          sourceChain,
          title: "检测到 Base64 多行填充隐写",
          detail: b64s.text.slice(0, 240),
        });
        recordFlagsFromText(b64s.text, fileObj.name, sourceChain, "Base64 多行隐写", itemFlags);
      }
    } else if (bytes.length > 0) {
      const slice = bytes.length > 4 * 1024 * 1024 ? bytes.subarray(0, 4 * 1024 * 1024) : bytes;
      const asciiHits = scanAscii(slice, 5).slice(0, 2000);
      const utf16Hits = scanUtf16le(slice, 5).slice(0, 1000);
      const allStr = asciiHits.map((h) => h.s).concat(utf16Hits.map((h) => h.s));
      for (const s of allStr) {
        recordFlagsFromText(s, fileObj.name, sourceChain, "strings 提取", itemFlags);
      }
      // 二进制中直接含 UTF-8 零宽序列（E2 80 8B / E2 80 8C / E2 81 A0）时顺带试解
      let hasZwByte = false;
      for (let i = 0; i + 2 < slice.length; i++) {
        if (slice[i] === 0xe2 && ((slice[i + 1] === 0x80 && (slice[i + 2] === 0x8b || slice[i + 2] === 0x8c))
          || (slice[i + 1] === 0x81 && slice[i + 2] === 0xa0))) {
          hasZwByte = true;
          break;
        }
      }
      if (hasZwByte) {
        const rough = new TextDecoder("utf-8", { fatal: false }).decode(slice);
        const zw = autoDecodeBinaryZeroWidth(rough);
        if (zw.candidates.length) {
          const best = zw.candidates[0];
          findings.push(`二进制内零宽 2 符号反解 (${best.mapping}): ${best.text.slice(0, 160)}`);
          addHit({
            priority: 12,
            kind: "zw-decoded",
            file: fileObj.name,
            sourceChain,
            title: `内嵌零宽自动反解明文 (${best.mapping})`,
            detail: best.text.slice(0, 240),
          });
          recordFlagsFromText(best.text, fileObj.name, sourceChain, "内嵌零宽反解", itemFlags);
        }
      }
    }

    // 递归执行子项（ZIP 展开 / 尾嵌 / 刻出文件）
    for (const child of childQueue) {
      analyzeOne(child.file, child.depth, child.sourceChain);
    }
  };

  for (const f of inputFiles) {
    analyzeOne(f, 0, [f.name]);
  }

  // 去重同文件同 Flag 的重复命中卡片并排序
  const dedupHits = [];
  const hitKeys = new Set();
  hits.sort((a, b) => a.priority - b.priority);
  for (const h of hits) {
    const k = `${h.kind}|${h.sourceChain.join(">")}|${h.detail}`;
    if (hitKeys.has(k)) continue;
    hitKeys.add(k);
    dedupHits.push(h);
  }

  const summary = {
    totalInputFiles: inputFiles.length,
    totalScannedItems: items.length,
    totalHits: dedupHits.length,
    flagCount: uniqueFlags.size,
    artifactCount: artifacts.length,
    maxDepthReached,
    flags: [...uniqueFlags],
  };

  const lines = [];
  lines.push("=== 多文件 Misc 综合体检报告 ===");
  lines.push(`输入文件: ${summary.totalInputFiles} · 递归体检项: ${summary.totalScannedItems}（最大深度 ${summary.maxDepthReached}） · 命中 Flag: ${summary.flagCount} · 线索卡片: ${summary.totalHits} · 自动产物: ${summary.artifactCount}`);
  if (summary.flags.length) {
    lines.push("");
    lines.push("--- 顶置 Flag 命中 ---");
    summary.flags.forEach((fl, idx) => lines.push(`  [FLAG #${idx + 1}] ${fl}`));
  }
  if (dedupHits.length) {
    lines.push("");
    lines.push("--- 高置信线索卡片 ---");
    dedupHits.slice(0, 40).forEach((h, idx) => {
      lines.push(`  #${idx + 1} [${h.kind}] ${h.title}  @ ${h.sourceChain.join(" -> ")}`);
      lines.push(`      ${h.detail}`);
    });
  }
  lines.push("");
  lines.push("--- 逐项体检明细 ---");
  for (const it of items) {
    lines.push(`[深度 ${it.depth}] ${it.sourceChain.join(" -> ")} · 类型=${it.fileType} · 大小=${it.size} B · 熵=${it.entropy.toFixed(3)}`);
    if (!it.findings.length) {
      lines.push("    （未发现明显异常或隐写特征）");
    } else {
      for (const f of it.findings.slice(0, 24)) lines.push(`    - ${f}`);
    }
  }
  if (artifacts.length) {
    lines.push("");
    lines.push("--- 自动提取 / 修复产物 ---");
    artifacts.forEach((a, idx) => {
      lines.push(`  [${idx + 1}] ${a.name} (${a.bytes.length} B, ${a.kind})  来源: ${a.source.join(" -> ")}`);
    });
  }

  return { summary, hits: dedupHits, items, artifacts, text: lines.join("\n") };
}

// ============================================================
// 2. runBatchFreqMatrix — 多文件频率矩阵与首字母汇总
// ============================================================

/**
 * 统计多文件（或 `=== name ===` 分段文本）字符频率矩阵，支持按 Top-1 频次/占比/文件名/熵排序并拼接 Top-1 字母。
 * @param {Array<{name:string,bytes?:Uint8Array,text?:string}>|string} files
 * @param {object} opts { sortBy="countDesc", joinCase="lower", ignoreCase=true }
 */
export function runBatchFreqMatrix(files, opts = {}) {
  const list = normalizeFileList(files);
  const sortBy = String(opts.sortBy || "countDesc");
  const joinCase = String(opts.joinCase || "lower");
  const ignoreCase = opts.ignoreCase !== false;

  const rows = list.map((f) => {
    const bytes = toUint8Array(f.bytes);
    const str = f.text != null ? f.text : new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    const chars = [...str];
    const letterCounts = new Map();
    let letterCount = 0;
    let invisibleCount = 0;

    for (const ch of chars) {
      const cp = ch.codePointAt(0);
      if (INVISIBLE_NAMES[cp] || BIDI_NAMES[cp]) invisibleCount++;
      if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) {
        letterCount++;
        const key = ignoreCase ? ch.toLowerCase() : ch;
        letterCounts.set(key, (letterCounts.get(key) || 0) + 1);
      }
    }

    const sortedLetters = [...letterCounts.entries()]
      .sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

    const toItem = ([ch, count]) => ({
      char: ch,
      count,
      ratio: letterCount > 0 ? count / letterCount : 0,
      charRatio: chars.length > 0 ? count / chars.length : 0,
    });

    const top3 = sortedLetters.slice(0, 3).map(toItem);
    const top1 = top3[0] || { char: "", count: 0, ratio: 0, charRatio: 0 };
    const ent = Number(entropy(bytes).toFixed(3));

    return {
      name: f.name,
      charCount: chars.length,
      byteCount: bytes.length,
      letterCount,
      top1,
      top3,
      entropy: ent,
      invisibleCount,
    };
  });

  rows.sort((a, b) => {
    if (sortBy === "ratioDesc") {
      if (Math.abs(b.top1.ratio - a.top1.ratio) > 1e-9) return b.top1.ratio - a.top1.ratio;
      if (b.top1.count !== a.top1.count) return b.top1.count - a.top1.count;
      return naturalCompare(a.name, b.name);
    }
    if (sortBy === "nameAsc") return naturalCompare(a.name, b.name);
    if (sortBy === "entropyDesc") {
      if (Math.abs(b.entropy - a.entropy) > 1e-9) return b.entropy - a.entropy;
      return naturalCompare(a.name, b.name);
    }
    // 默认 countDesc
    if (b.top1.count !== a.top1.count) return b.top1.count - a.top1.count;
    if (Math.abs(b.top1.ratio - a.top1.ratio) > 1e-9) return b.top1.ratio - a.top1.ratio;
    return naturalCompare(a.name, b.name);
  });

  const joinedTop1 = rows.map((r) => {
    const ch = r.top1.char;
    if (!ch) return "";
    if (joinCase === "upper") return ch.toUpperCase();
    if (joinCase === "lower") return ch.toLowerCase();
    return ch;
  }).join("");

  const lines = [];
  lines.push(`=== 多文件频率矩阵与首字母汇总（共 ${rows.length} 项，排序=${sortBy}，大小写=${joinCase}）===`);
  lines.push(`Top-1 拼接结果: ${joinedTop1 || "(空)"}`);
  lines.push("");
  lines.push("#\t文件\t字符数\t字母数\tTop-1\t频次\t占比\tTop-3\t熵\t不可见字符");
  rows.forEach((r, idx) => {
    const t3 = r.top3.map((x) => `${x.char}:${x.count}`).join(",");
    lines.push([
      idx + 1,
      r.name,
      r.charCount,
      r.letterCount,
      r.top1.char || "-",
      r.top1.count,
      `${(r.top1.ratio * 100).toFixed(2)}%`,
      t3 || "-",
      r.entropy.toFixed(3),
      r.invisibleCount,
    ].join("\t"));
  });

  return { rows, joinedTop1, sortBy, joinCase, text: lines.join("\n") };
}

// ============================================================
// 3. runBatchCarveConcat — 多文件尾部剥离与排序拼接
// ============================================================

/**
 * 多文件尾部（或定偏移）剥离 → 排序 → 二进制拼接为单文件 + 魔数嗅探定名。
 * @param {Array<{name:string,bytes:Uint8Array,lastModified?:number}>} files
 * @param {object} opts { extractMode="autoTail", skipOffset=0, sortBy="mtimeAsc", outputName="concat_out" }
 */
export function runBatchCarveConcat(files, opts = {}) {
  const list = normalizeFileList(files);
  const extractMode = String(opts.extractMode || "autoTail");
  const skipOffset = opts.skipOffset ?? 0;
  const sortBy = String(opts.sortBy || "mtimeAsc");
  const outputStem = String(opts.outputName || "concat_out").replace(/[^A-Za-z0-9._-]+/g, "_") || "concat_out";

  const parts = list.map((f, index) => {
    const carved = carveFileTail(f.bytes, { extractMode, skipOffset });
    const magicHits = carved.tail.length ? findMagicOffsets(carved.tail.subarray(0, Math.min(carved.tail.length, 32)), 1) : [];
    const headMagic = magicHits.length && magicHits[0].offset === 0 ? magicHits[0].format : null;
    const hasEocd = carved.tail.length >= 22 && findEocd(carved.tail) >= 0;
    return {
      index,
      name: f.name,
      lastModified: f.lastModified || 0,
      sourceSize: f.bytes.length,
      sourceFormat: carved.format,
      offset: carved.offset,
      bytes: carved.tail,
      size: carved.tail.length,
      headMagic,
      hasEocd,
    };
  });

  parts.sort((a, b) => {
    if (sortBy === "mtimeAsc") {
      if (a.lastModified !== b.lastModified) return a.lastModified - b.lastModified;
      return naturalCompare(a.name, b.name);
    }
    if (sortBy === "mtimeDesc") {
      if (b.lastModified !== a.lastModified) return b.lastModified - a.lastModified;
      return naturalCompare(a.name, b.name);
    }
    if (sortBy === "nameAsc") return naturalCompare(a.name, b.name);
    if (sortBy === "nameDesc") return naturalCompare(b.name, a.name);
    if (sortBy === "sizeAsc") {
      if (a.size !== b.size) return a.size - b.size;
      return naturalCompare(a.name, b.name);
    }
    if (sortBy === "magicFirst") {
      const rank = (x) => (x.headMagic ? 0 : (x.hasEocd ? 2 : 1));
      const ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      return naturalCompare(a.name, b.name);
    }
    return a.index - b.index;
  });

  const combined = concatByteArrays(parts.map((p) => p.bytes));
  const outMagics = combined.length ? findMagicOffsets(combined.subarray(0, Math.min(combined.length, 64)), 2) : [];
  const headHit = outMagics.length && outMagics[0].offset === 0 ? outMagics[0] : null;
  const format = headHit ? headHit.format : (isLikelyTextBytes(combined) ? "TEXT" : "BIN");
  const ext = headHit ? headHit.ext : (format === "TEXT" ? "txt" : "bin");
  const mime = headHit ? headHit.mime : (format === "TEXT" ? "text/plain" : "application/octet-stream");
  const fileName = `${outputStem}.${ext}`;

  const lines = [];
  lines.push(`=== 多文件尾部剥离与排序拼接 ===`);
  lines.push(`输入文件: ${parts.length} · 提取模式: ${extractMode}${extractMode === "fixedOffset" ? ` (skipOffset=${skipOffset})` : ""} · 排序: ${sortBy}`);
  lines.push(`拼接产物: ${fileName}（${combined.length} 字节，嗅探格式=${format}，MIME=${mime}）`);
  lines.push("");
  lines.push("#\t文件\tmtime\t源格式\t剥离起点\t片段字节\t片段魔数");
  parts.forEach((p, idx) => {
    lines.push([
      idx + 1,
      p.name,
      p.lastModified || 0,
      p.sourceFormat,
      p.offset >= 0 ? `0x${p.offset.toString(16)}` : "-",
      p.size,
      p.headMagic || (p.hasEocd ? "ZIP-EOCD" : "-"),
    ].join("\t"));
  });

  const outFiles = [{ name: fileName, mime, bytes: combined }];
  return {
    bytes: combined,
    format,
    ext,
    mime,
    fileName,
    order: parts.map((p) => p.name),
    parts: parts.map(({ bytes: _b, ...rest }) => rest),
    files: outFiles,
    text: lines.join("\n"),
  };
}

// ============================================================
// op run 包装（兼容单文件 rawBytes / 多文件 p.files / 文本输入）
// ============================================================

function extractOpFiles(text, p = {}) {
  if (p && Array.isArray(p.files) && p.files.length) {
    return normalizeFileList(p.files);
  }
  if (p && p.rawBytes && p.rawBytes.length) {
    return [{
      name: String(p.fileName || "input.bin"),
      bytes: toUint8Array(p.rawBytes),
      lastModified: Number(p.lastModified || 0),
    }];
  }
  const s = String(text ?? "");
  if (!s.trim()) return [];
  // 若含分段标记 `=== name ===` 则直接分段
  if (/^===\s*.+?\s*===\s*$/m.test(s)) return parseSectionedText(s);
  const enc = String(p.inputEnc || "auto");
  if (enc === "hex" || enc === "base64") {
    return [{ name: String(p.fileName || "input.bin"), bytes: inputToBytes(s, { inputEnc: enc }), lastModified: 0 }];
  }
  return [{ name: String(p.fileName || "input.txt"), bytes: new TextEncoder().encode(s), text: s, lastModified: 0 }];
}

export function miscTriageRun(text, p = {}) {
  const files = extractOpFiles(text, p);
  if (!files.length) {
    const out = "（空输入）请拖入一个或多个待体检文件，或粘贴待检测文本。";
    return { status: "error", error: { code: "MISC_EMPTY_INPUT", message: out }, text: out };
  }
  const r = runMiscTriage(files, {
    flagRegex: p.flagRegex,
    recursiveZip: p.recursiveZip !== false,
    maxDepth: p.maxDepth,
    maxBytes: p.maxBytes,
    zstegMaxBit: p.zstegMaxBit,
  });
  return {
    status: "ok",
    text: r.text,
    files: r.artifacts.map((a) => ({ name: a.name, mime: a.mime, bytes: a.bytes })),
    json: { summary: r.summary, hits: r.hits, items: r.items },
    ...(r.artifacts.length ? { meta: { summary: r.summary, hits: r.hits, items: r.items } } : {}),
  };
}

function freqDocsFromSlot(slot, defaultName) {
  if (slot == null) return [];
  if (typeof slot === "string") {
    if (!slot.trim()) return [];
    if (/^===\s*.+?\s*===\s*$/m.test(slot)) return parseSectionedText(slot);
    return [{ name: defaultName, bytes: new TextEncoder().encode(slot), text: slot, lastModified: 0 }];
  }
  if (slot.kind === "text") {
    const str = String(slot.value ?? "");
    if (!str.trim()) return [];
    if (/^===\s*.+?\s*===\s*$/m.test(str)) return parseSectionedText(str);
    return [{ name: defaultName, bytes: new TextEncoder().encode(str), text: str, lastModified: 0 }];
  }
  if (slot.kind === "bytes") {
    const bytes = toUint8Array(slot.value);
    if (!bytes.length) return [];
    return [{ name: String(slot.name || defaultName), bytes, lastModified: 0 }];
  }
  throw inputError("INPUT_FIELD_ADAPTER", `Field ${defaultName} must contain text or bytes`);
}

function extractFreqMatrixFiles(text, p = {}) {
  const fields = p && Object.prototype.hasOwnProperty.call(p, "fields") && p.fields != null ? p.fields : null;
  if (fields) {
    if (String(text ?? "") !== "" || (p.rawBytes && p.rawBytes.length) || (Array.isArray(p.files) && p.files.length)) {
      throw inputError("INPUT_CONFLICT", "Field docA/docB and the primary input cannot both be supplied");
    }
    return [
      ...freqDocsFromSlot(fields.docA, "docA.txt"),
      ...freqDocsFromSlot(fields.docB, "docB.txt"),
    ];
  }
  if (p && Array.isArray(p.files) && p.files.length) return normalizeFileList(p.files);
  if (p && p.rawBytes && p.rawBytes.length) {
    return [{ name: String(p.fileName || p.rawFileName || "input.txt"), bytes: toUint8Array(p.rawBytes), lastModified: 0 }];
  }
  return parseSectionedText(String(text ?? ""));
}

export function batchFreqMatrixRun(text, p = {}) {
  const files = extractFreqMatrixFiles(text, p);
  if (!files.length) return "（空输入）请拖入多个文本文件，或粘贴以 `=== 文件名 ===` 分段的多篇文本。";
  const r = runBatchFreqMatrix(files, {
    sortBy: p.sortBy,
    joinCase: p.joinCase,
    ignoreCase: p.ignoreCase !== false,
  });
  return r.text;
}
function batchFreqMatrixOp(text, p = {}) {
  const files = extractFreqMatrixFiles(text, p);
  if (!files.length) {
    const out = "（空输入）请拖入多个文本文件，或粘贴以 `=== 文件名 ===` 分段的多篇文本。";
    return { status: "error", error: { code: "EMPTY_INPUT", message: out }, text: out };
  }
  const r = runBatchFreqMatrix(files, {
    sortBy: p.sortBy,
    joinCase: p.joinCase,
    ignoreCase: p.ignoreCase !== false,
  });
  return {
    status: "ok",
    text: r.text,
    json: { itemCount: r.rows.length, joinedTop1: r.joinedTop1, rows: r.rows },
  };
}

export function batchCarveConcatRun(text, p = {}) {
  const files = extractOpFiles(text, p);
  if (!files.length) return "（空输入）请提供待剥离并拼接的多文件列表（params.files）或文件输入。";
  const r = runBatchCarveConcat(files, {
    extractMode: p.extractMode,
    skipOffset: p.skipOffset,
    sortBy: p.sortBy,
    outputName: p.outputName,
  });
  return { text: r.text, files: r.files };
}
function batchCarveConcatOp(text, p = {}) {
  const files = extractOpFiles(text, p);
  if (!files.length) {
    const out = "（空输入）请提供待剥离并拼接的多文件列表（params.files）或文件输入。";
    return { status: "error", error: { code: "EMPTY_INPUT", message: out }, text: out };
  }
  const r = runBatchCarveConcat(files, {
    extractMode: p.extractMode,
    skipOffset: p.skipOffset,
    sortBy: p.sortBy,
    outputName: p.outputName,
  });
  return {
    status: "ok",
    text: r.text,
    files: r.files,
    bytes: r.bytes,
    json: { format: r.format, fileName: r.fileName, byteLength: r.bytes.length, parts: r.parts },
  };
}

// ============================================================
// 注册 3 个通用 Misc 分析/取证 op（带完整 metadataVersion: 1）
// ============================================================

register({
  id: "miscTriage",
  outputPorts: { version: 1, ports: [
    { key: "summary", source: "json", format: "json", labelKey: "ui.output.summary" },
    { key: "entries", source: "json", path: ["items"], format: "json", labelKey: "ui.output.entries" },
    { key: "status", source: "status", format: "text", labelKey: "ui.output.status" },
  ] },
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:forensics", "purpose:inspection", "data:bytes"],
  cat: "forensic",
  name: "多文件 Misc 综合体检",
  desc: "一站式多文件 Misc 递归体检：自动识别魔数与熵、检测并原地修复 ZIP 伪加密后递归展开、对 PNG/APNG/GIF 执行元数据/LSB/尾嵌/动图帧/宽高 CRC 检查、扫描音频与二进制内嵌魔数自动刻出递归、同步执行 strings/零宽二元自动反解/Base64 多行隐写探测与 Flag 正则顶置命中，并产出修复与提取文件。",
  acceptsBytes: true,
  params: [
    { key: "flagRegex", label: "Flag 正则", type: "text", default: DEFAULT_FLAG_REGEX, placeholder: DEFAULT_FLAG_REGEX },
    { key: "recursiveZip", label: "自动修复并递归展开 ZIP", type: "bool", default: true },
    { key: "maxDepth", label: "最大递归深度（0..8）", type: "number", default: 3 },
    { key: "zstegMaxBit", label: "PNG LSB 最大位平面（0..7）", type: "number", default: 0 },
  ],
  run: miscTriageRun,
});

register({
  id: "batchFreqMatrix",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:analysis", "purpose:inspection", "data:structured"],
  cat: "analysis",
  name: "多文件频率矩阵与首字母汇总",
  desc: "对多文件或 `=== 文件名 ===` 分段文本逐篇统计字符数、Top-1/Top-3 高频字母、频次、占比、香农熵与不可见字符数，支持按频次/占比/文件名/熵排序并一键拼接 Top-1 字母串。",
  acceptsBytes: true,
  fieldsMode: "slots",
  fields: [
    { key: "docA", label: "文档 A（可贴 `=== 文件名 ===` 多段文本或拖入文件）", accepts: ["text", "bytes"], fileImport: "bytes", required: true, allowEmpty: false, rows: 4, placeholder: "粘贴第一篇文本，或以 `=== 文件名 ===` 分隔多篇文本" },
    { key: "docB", label: "文档 B（可选，双文档直接对比）", accepts: ["text", "bytes"], fileImport: "bytes", required: false, allowEmpty: true, rows: 4, placeholder: "可选：粘贴第二篇文本或拖入第二个文件" },
  ],
  inputToFields: (text) => ({ docA: String(text ?? ""), docB: "" }),
  params: [
    {
      key: "sortBy", label: "排序方式", type: "select", default: "countDesc",
      options: [
        { value: "countDesc", label: "按 Top-1 频次降序" },
        { value: "ratioDesc", label: "按 Top-1 占比降序" },
        { value: "nameAsc", label: "按文件名自然升序" },
        { value: "entropyDesc", label: "按香农熵降序" },
      ],
    },
    {
      key: "joinCase", label: "拼接字母大小写", type: "select", default: "lower",
      options: [
        { value: "lower", label: "全小写" },
        { value: "upper", label: "全大写" },
        { value: "keep", label: "保持原样" },
      ],
    },
    { key: "ignoreCase", label: "统计时忽略字母大小写", type: "bool", default: true },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "频率矩阵报告", format: "text", source: "text" },
      { key: "joinedTop1", label: "Top-1 拼接串", format: "text", source: "json", path: ["joinedTop1"] },
      { key: "rows", label: "统计明细 (JSON)", format: "json", source: "json", path: ["rows"] },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  run: batchFreqMatrixOp,
});

register({
  id: "batchCarveConcat",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "convert" },
  tags: ["domain:forensics", "purpose:recovery", "data:bytes"],
  cat: "forensic",
  name: "多文件尾部剥离与排序拼接",
  desc: "批量按容器结束标记（PNG IEND / JPEG FFD9 / GIF / RIFF 等）或固定偏移（支持 0x 十六进制）剥离多文件尾部片段，按修改时间/文件名/魔数优先/大小排序后二进制拼接为单文件并自动嗅探扩展名输出。",
  acceptsBytes: true,
  params: [
    {
      key: "extractMode", label: "片段剥离模式", type: "select", default: "autoTail",
      options: [
        { value: "autoTail", label: "自动定位容器尾部附加数据（PNG/JPEG/GIF/RIFF 等）" },
        { value: "fixedOffset", label: "按固定起始偏移截断（skipOffset）" },
        { value: "raw", label: "不剥离，直接按整文件拼接" },
      ],
    },
    { key: "skipOffset", label: "固定跳过偏移（十进制或 0x 十六进制）", type: "text", default: "0", placeholder: "0 或 0x100" },
    {
      key: "sortBy", label: "片段排序方式", type: "select", default: "mtimeAsc",
      options: [
        { value: "mtimeAsc", label: "按修改时间升序（mtimeAsc）" },
        { value: "mtimeDesc", label: "按修改时间降序（mtimeDesc）" },
        { value: "nameAsc", label: "按文件名自然升序（nameAsc）" },
        { value: "nameDesc", label: "按文件名自然降序（nameDesc）" },
        { value: "magicFirst", label: "文件头魔数优先（magicFirst）" },
        { value: "sizeAsc", label: "按片段大小升序（sizeAsc）" },
      ],
    },
    { key: "outputName", label: "输出文件名主干（扩展名自动嗅探）", type: "text", default: "concat_out", placeholder: "concat_out" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "拼接报告", format: "text", source: "text" },
      { key: "format", label: "嗅探格式", format: "text", source: "json", path: ["format"] },
      { key: "parts", label: "切片明细 (JSON)", format: "json", source: "json", path: ["parts"] },
      { key: "combinedBytes", label: "拼接字节", format: "bytes", source: "bytes" },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  run: batchCarveConcatOp,
});
