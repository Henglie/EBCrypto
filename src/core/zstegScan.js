/*
 * zstegScan.js — PNG 元数据 + 尾部附加 + LSB 全组合联合扫描（cat:'image'）。
 *
 * 解决什么：PNG/BMP 的隐写载体往往同时分布在文本元数据块（tEXt/zTXt/iTXt）、
 * eXIf / 非标准私有块、IEND 尾部附加数据，以及像素 LSB 位平面（位平面 × 通道 ×
 * 位序 × 行列遍历）。本模块在纯 JS 环境下统一执行块结构解析与有界 LSB 组合扫描，
 * 按「可读性 + 魔数 + flag 正则」打分排序，置顶展示所有高置信度线索。
 *
 * 像素组合空间（有界，对齐经典 zsteg 爆破覆盖面）：
 *   单比特平面 bit 0..maxBit（参数，0..7）
 * × 通道 {r, g, b, a, rg, rb, gb, gr, br, bg, rgb, bgr, rbg, grb, gbr, brg, rgba, abgr, bgra, argb}
 *   （越界通道自动过滤并按有效下标去重；3 通道 RGB 恰 15 组合，4 通道 RGBA 恰 20 组合）
 * × 位序 {msb 先, lsb 先}（8 个比特拼字节时的高低位顺序）
 * × 遍历 {行优先}，参数开启后追加 {列优先}
 * + 多比特低位平面 {b2, b4}（默认开启，可由 multiBit:false 关闭）
 * 每组合最多提取 2048 字节；同时检测嵌入文件魔数（ZIP/PNG/JPEG/GIF/7Z/RAR/GZIP/PDF/ELF/WAV/zlib）
 * 与文本可读性/flag 正则，按分降序置顶输出。
 *
 * 打分（可读性启发 + flag 命中加成）：
 *   字母/空格 +1.0 · 数字 +0.6 · \n\t\r +0.4 · ASCII 标点 +0.3 · 控制字符 -3.0
 *   · 其余 +0.1，取平均；文本同时含 { } 再 +0.5；命中 flag 正则再 +5.0。
 *   按分降序取前 8 像素候选并与元数据/私有块/尾挂命中一并置顶输出。
 *
 * 红线：
 * - 像素解码与纯 JS zlib 解压复用 lsbExtract.js（decodePngPixels/decodeBmpPixels/inflateZlib）；
 *   测试构造复用 mcMap.encodePNG。
 * - 算法层零 UI 依赖；零外发。
 */
import { inputToBytes } from "./compress.js";
import { decodePngPixels, decodeBmpPixels, inflateZlib } from "./lsbExtract.js";
import { encodePNG } from "./mcMap.js";
import { extractBytes } from "./bitsource.js";

const MAX_BYTES = 2048;   // 每组合提取上限
const TOP_N = 8;          // 像素 LSB 最多展示候选数
const MAX_ZTXT_OUT = 4 * 1024 * 1024; // 单文本块 zlib 解压上限（防压缩炸弹）

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// ISO/IEC 15948 标准关键块与常见辅助块；未列入者按非标准/私有块报告
const STANDARD_PNG_CHUNKS = new Set([
  "IHDR", "PLTE", "IDAT", "IEND",
  "cHRM", "gAMA", "iCCP", "sBIT", "sRGB", "bKGD", "hIST", "tRNS",
  "pHYs", "sPLT", "tIME", "tEXt", "zTXt", "iTXt", "eXIf",
  "acTL", "fcTL", "fdAT",
  "cICP", "mDCv", "cLLi", "oFFs", "pCAL", "sCAL", "gIFg", "gIFx", "sTER", "dSIG", "fRAc",
]);

const TRAILING_MAGICS = [
  { format: "ZIP",    ext: "zip",    bytes: [0x50, 0x4b, 0x03, 0x04] },
  { format: "PNG",    ext: "png",    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { format: "JPEG",   ext: "jpg",    bytes: [0xff, 0xd8, 0xff] },
  { format: "GIF",    ext: "gif",    bytes: [0x47, 0x49, 0x46, 0x38] },
  { format: "7Z",     ext: "7z",     bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { format: "RAR",    ext: "rar",    bytes: [0x52, 0x61, 0x72, 0x21] },
  { format: "GZIP",   ext: "gz",     bytes: [0x1f, 0x8b, 0x08] },
  { format: "PDF",    ext: "pdf",    bytes: [0x25, 0x50, 0x44, 0x46] },
  { format: "ELF",    ext: "elf",    bytes: [0x7f, 0x45, 0x4c, 0x46] },
  { format: "BZIP2",  ext: "bz2",    bytes: [0x42, 0x5a, 0x68] },
  { format: "XZ",     ext: "xz",     bytes: [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00] },
  { format: "SQLite", ext: "sqlite", bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00] },
];

const EXIF_TAGS = {
  0x010e: "ImageDescription",
  0x010f: "Make",
  0x0110: "Model",
  0x0131: "Software",
  0x013b: "Artist",
  0x8298: "Copyright",
  0x9286: "UserComment",
  0x9c9b: "XPTitle",
  0x9c9c: "XPComment",
  0x9c9d: "XPAuthor",
  0x9c9e: "XPKeywords",
  0x9c9f: "XPSubject",
};
const EXIF_XP_TAGS = new Set([0x9c9b, 0x9c9c, 0x9c9d, 0x9c9e, 0x9c9f]);

function _isPngBytes(b) {
  if (!b || b.length < 8) return false;
  for (let i = 0; i < 8; i++) if (b[i] !== PNG_SIG[i]) return false;
  return true;
}

function _u16(b, o, le) {
  return le ? (b[o] | (b[o + 1] << 8)) : ((b[o] << 8) | b[o + 1]);
}

function _u32be(b, o) {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function _u32(b, o, le) {
  return le
    ? ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] * 0x1000000)) >>> 0)
    : _u32be(b, o);
}

function _latin1(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function _utf8(bytes) {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function _hex(bytes, max = 32) {
  const n = Math.min(bytes.length, max);
  let s = "";
  for (let i = 0; i < n; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s.toUpperCase();
}

function _asciiPreview(bytes, max = 160) {
  const n = Math.min(bytes.length, max);
  let s = "";
  for (let i = 0; i < n; i++) {
    const c = bytes[i];
    s += (c >= 0x20 && c <= 0x7e) ? String.fromCharCode(c) : ".";
  }
  return s;
}

function _asciiRuns(bytes, minLen = 4, maxTotal = 512) {
  const out = [];
  let cur = "", total = 0;
  for (let i = 0; i < bytes.length && total < maxTotal; i++) {
    const c = bytes[i];
    if (c >= 0x20 && c <= 0x7e) {
      cur += String.fromCharCode(c);
    } else {
      if (cur.length >= minLen) {
        const seg = cur.slice(0, maxTotal - total);
        out.push(seg);
        total += seg.length;
      }
      cur = "";
    }
  }
  if (cur.length >= minLen && total < maxTotal) {
    out.push(cur.slice(0, maxTotal - total));
  }
  return out;
}

function _matchBytesAt(buf, off, sig) {
  if (off < 0 || off + sig.length > buf.length) return false;
  for (let i = 0; i < sig.length; i++) if (buf[off + i] !== sig[i]) return false;
  return true;
}

function _detectTrailingMagics(bytes, maxHits = 8) {
  const hits = [];
  for (let off = 0; off < bytes.length && hits.length < maxHits; off++) {
    // WAV: RIFF....WAVE
    if (off + 12 <= bytes.length && bytes[off] === 0x52 && bytes[off + 1] === 0x49
      && bytes[off + 2] === 0x46 && bytes[off + 3] === 0x46
      && bytes[off + 8] === 0x57 && bytes[off + 9] === 0x41
      && bytes[off + 10] === 0x56 && bytes[off + 11] === 0x45) {
      hits.push({ offset: off, format: "WAV", ext: "wav" });
      continue;
    }
    for (const m of TRAILING_MAGICS) {
      if (bytes[off] === m.bytes[0] && _matchBytesAt(bytes, off, m.bytes)) {
        hits.push({ offset: off, format: m.format, ext: m.ext });
        break;
      }
    }
  }
  return hits;
}

function _parseExifChunk(data) {
  const tags = [];
  if (data.length >= 8) {
    let tiffStart = 0;
    if (data[0] === 0x45 && data[1] === 0x78 && data[2] === 0x69 && data[3] === 0x66) {
      tiffStart = 6;
    }
    if (tiffStart + 8 <= data.length && (
      (data[tiffStart] === 0x49 && data[tiffStart + 1] === 0x49) ||
      (data[tiffStart] === 0x4d && data[tiffStart + 1] === 0x4d)
    )) {
      const le = data[tiffStart] === 0x49;
      const readAscii = (o, cnt) => {
        let s = "";
        for (let i = 0; i < cnt && o + i < data.length; i++) {
          if (data[o + i] === 0) break;
          s += String.fromCharCode(data[o + i]);
        }
        return s;
      };
      const readUcs2le = (o, cnt) => {
        let s = "";
        for (let i = 0; i + 1 < cnt && o + i + 1 < data.length; i += 2) {
          const cp = data[o + i] | (data[o + i + 1] << 8);
          if (cp === 0) break;
          s += String.fromCharCode(cp);
        }
        return s;
      };
      const parseIfd = (ifdOff, depth) => {
        if (depth > 3 || ifdOff <= 0 || tiffStart + ifdOff + 2 > data.length) return;
        const base = tiffStart + ifdOff;
        const n = _u16(data, base, le);
        for (let i = 0; i < n; i++) {
          const eo = base + 2 + i * 12;
          if (eo + 12 > data.length) break;
          const tag = _u16(data, eo, le);
          const type = _u16(data, eo + 2, le);
          const count = _u32(data, eo + 4, le);
          const tSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 }[type] || 1;
          const byteLen = count * tSize;
          const valOff = byteLen <= 4 ? (eo + 8) : (tiffStart + _u32(data, eo + 8, le));
          if (tag === 0x8769) {
            parseIfd(_u32(data, eo + 8, le), depth + 1);
            continue;
          }
          const name = EXIF_TAGS[tag];
          if (!name || valOff < 0 || valOff + byteLen > data.length) continue;
          let value = "";
          if (EXIF_XP_TAGS.has(tag)) value = readUcs2le(valOff, byteLen);
          else if (type === 2) value = readAscii(valOff, count);
          else if (type === 7 && byteLen > 8) {
            const enc = readAscii(valOff, 8);
            value = /UNICODE/i.test(enc)
              ? readUcs2le(valOff + 8, byteLen - 8)
              : readAscii(valOff + 8, byteLen - 8);
          }
          value = value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").trim();
          if (value) tags.push({ name, value });
        }
      };
      parseIfd(_u32(data, tiffStart + 4, le), 0);
    }
  }
  if (tags.length) return tags.map((t) => `${t.name}=${t.value}`).join("; ");
  const runs = _asciiRuns(data, 4, 256);
  return runs.length ? runs.join(" | ") : `hex:${_hex(data, 32)}`;
}

/**
 * 纯 JS PNG 元数据块（tEXt/zTXt/iTXt/eXIf）、非标准私有块与 IEND 尾部附加数据解析。
 * @param {Uint8Array} bytes PNG 字节
 * @param {object} opts { flagRegex }
 * @returns {{ isPng:boolean, chunks:Array, metadata:Array, trailing:object|null }}
 */
export function scanPngMetadataAndTrailing(bytes, opts = {}) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  if (!_isPngBytes(b)) {
    return { isPng: false, chunks: [], metadata: [], trailing: null };
  }
  const pat = String(opts.flagRegex ?? "flag\\{");
  let re = null;
  if (pat) { try { re = new RegExp(pat); } catch { re = null; } }

  const chunks = [];
  const metadata = [];
  let off = 8;
  let chunkIndex = 0;
  let iendEnd = -1;

  while (off + 8 <= b.length) {
    const len = _u32be(b, off);
    const type = String.fromCharCode(b[off + 4], b[off + 5], b[off + 6], b[off + 7]);
    const dataOff = off + 8;
    const avail = Math.max(0, b.length - dataOff);
    const truncated = len + 4 > avail;
    const realLen = Math.min(len, avail);
    const data = b.subarray(dataOff, dataOff + realLen);
    chunks.push({ index: chunkIndex, type, offset: off, length: len, truncated });

    if (type === "tEXt") {
      const nul = data.indexOf(0);
      const keyword = nul >= 0 ? _latin1(data.subarray(0, nul)) : _latin1(data);
      const value = nul >= 0 ? _utf8(data.subarray(nul + 1)) : "";
      const note = keyword ? `meta ${keyword}` : `chunk:${chunkIndex}:tEXt`;
      const flagMatch = !!(re && (re.test(value) || re.test(keyword)));
      let score = englishScore(value || keyword) + 2.5 + (flagMatch ? 5.0 : 0);
      metadata.push({
        kind: "meta", chunkType: "tEXt", chunkIndex, offset: off, size: realLen,
        keyword, note, spec: note, text: value, score, flagMatch,
      });
    } else if (type === "zTXt") {
      const nul = data.indexOf(0);
      const keyword = nul >= 0 ? _latin1(data.subarray(0, nul)) : "";
      const method = nul >= 0 && nul + 1 < data.length ? data[nul + 1] : 0;
      const comp = nul >= 0 && nul + 2 <= data.length ? data.subarray(nul + 2) : new Uint8Array(0);
      let value = "";
      let decompressed = false;
      if (method === 0 && comp.length >= 2) {
        try {
          value = _utf8(inflateZlib(comp, MAX_ZTXT_OUT));
          decompressed = true;
        } catch (e) {
          value = `(zTXt 解压失败: ${e && e.message ? e.message : String(e)}; hex:${_hex(comp, 24)})`;
        }
      } else {
        value = `(zTXt 未支持压缩法=${method}; hex:${_hex(comp, 24)})`;
      }
      const note = keyword ? `meta ${keyword}` : `chunk:${chunkIndex}:zTXt`;
      const flagMatch = !!(re && (re.test(value) || re.test(keyword)));
      const score = (decompressed ? englishScore(value || keyword) + 2.5 : 1.5) + (flagMatch ? 5.0 : 0);
      metadata.push({
        kind: "meta", chunkType: "zTXt", chunkIndex, offset: off, size: realLen,
        keyword, decompressed, note, spec: note, text: value, score, flagMatch,
      });
    } else if (type === "iTXt") {
      const nul1 = data.indexOf(0);
      const keyword = nul1 >= 0 ? _latin1(data.subarray(0, nul1)) : "";
      let value = "";
      let decompressed = true;
      if (nul1 >= 0 && nul1 + 3 <= data.length) {
        const compFlag = data[nul1 + 1];
        const compMethod = data[nul1 + 2];
        let p = nul1 + 3;
        const nul2 = data.indexOf(0, p);
        p = nul2 >= 0 ? nul2 + 1 : data.length;
        const nul3 = data.indexOf(0, p);
        const textStart = nul3 >= 0 ? nul3 + 1 : data.length;
        const rawText = data.subarray(textStart);
        if (compFlag === 0) {
          value = _utf8(rawText);
        } else if (compMethod === 0 && rawText.length >= 2) {
          try {
            value = _utf8(inflateZlib(rawText, MAX_ZTXT_OUT));
          } catch (e) {
            decompressed = false;
            value = `(iTXt 解压失败: ${e && e.message ? e.message : String(e)}; hex:${_hex(rawText, 24)})`;
          }
        } else {
          decompressed = false;
          value = `(iTXt 未支持压缩法=${compMethod}; hex:${_hex(rawText, 24)})`;
        }
      }
      const note = keyword ? `meta ${keyword}` : `chunk:${chunkIndex}:iTXt`;
      const flagMatch = !!(re && (re.test(value) || re.test(keyword)));
      const score = (decompressed ? englishScore(value || keyword) + 2.5 : 1.5) + (flagMatch ? 5.0 : 0);
      metadata.push({
        kind: "meta", chunkType: "iTXt", chunkIndex, offset: off, size: realLen,
        keyword, decompressed, note, spec: note, text: value, score, flagMatch,
      });
    } else if (type === "eXIf") {
      const value = _parseExifChunk(data);
      const note = `meta eXIf`;
      const flagMatch = !!(re && re.test(value));
      const score = englishScore(value) + 2.4 + (flagMatch ? 5.0 : 0);
      metadata.push({
        kind: "meta", chunkType: "eXIf", chunkIndex, offset: off, size: realLen,
        keyword: "eXIf", note, spec: note, text: value, score, flagMatch,
      });
    } else if (!STANDARD_PNG_CHUNKS.has(type)) {
      const runs = _asciiRuns(data, 3, 256);
      const utf8Text = _utf8(data.subarray(0, Math.min(data.length, 512)));
      const text = runs.length ? runs.join(" | ") : `(${realLen}B hex:${_hex(data, 32)})`;
      const note = `chunk:${chunkIndex}:${type}`;
      const flagMatch = !!(re && (re.test(text) || re.test(utf8Text)));
      const score = (runs.length ? englishScore(text) + 2.2 : 1.6) + (flagMatch ? 5.0 : 0);
      metadata.push({
        kind: "chunk", chunkType: type, chunkIndex, offset: off, size: realLen,
        note, spec: note, text, raw: data.slice(), score, flagMatch,
      });
    }

    chunkIndex++;
    if (type === "IEND") {
      iendEnd = truncated ? b.length : (dataOff + len + 4);
      break;
    }
    if (truncated) break;
    off = dataOff + len + 4;
  }

  let trailing = null;
  if (iendEnd > 0 && iendEnd < b.length) {
    const tailBytes = b.subarray(iendEnd);
    const magicHits = _detectTrailingMagics(tailBytes, 8);
    const primaryMagic = magicHits.length && magicHits[0].offset === 0 ? magicHits[0].format : (magicHits.length ? magicHits[0].format : null);
    const runs = _asciiRuns(tailBytes, 4, 384);
    const hexPreview = _hex(tailBytes, 32);
    const preview = runs.length ? runs.join(" | ") : _asciiPreview(tailBytes, 96);
    const magicSummary = magicHits.length
      ? magicHits.map((m) => `${m.format}@0x${m.offset.toString(16)}`).join(", ")
      : "未知二进制/文本";
    const text = `[${magicSummary}] ${preview} (hex:${hexPreview})`;
    const utf8Head = _utf8(tailBytes.subarray(0, Math.min(tailBytes.length, 4096)));
    const flagMatch = !!(re && (re.test(preview) || re.test(utf8Head)));
    const note = `trailing:${tailBytes.length}B`;
    const score = (magicHits.length ? 3.2 : (runs.length ? englishScore(preview) + 2.0 : 1.8)) + (flagMatch ? 5.0 : 0);
    trailing = {
      offset: iendEnd,
      length: tailBytes.length,
      magic: primaryMagic,
      magicHits,
      bytes: tailBytes.slice(),
      preview,
      hexPreview,
      note,
      flagMatch,
    };
    metadata.push({
      kind: "trailing", chunkType: "TRAILING", offset: iendEnd, size: tailBytes.length,
      magic: primaryMagic, magicHits, note, spec: note, text, score, flagMatch,
    });
  }

  return { isPng: true, chunks, metadata, trailing };
}

// 通道组合（名, 通道下标序列）。R=0 G=1 B=2 A=3；越界通道（窄图）在提取前过滤并去重。
const CHANNEL_COMBOS = [
  ["r", [0]],
  ["g", [1]],
  ["b", [2]],
  ["a", [3]],
  ["rg", [0, 1]],
  ["rb", [0, 2]],
  ["gb", [1, 2]],
  ["gr", [1, 0]],
  ["br", [2, 0]],
  ["bg", [2, 1]],
  ["rgb", [0, 1, 2]],
  ["bgr", [2, 1, 0]],
  ["rbg", [0, 2, 1]],
  ["grb", [1, 0, 2]],
  ["gbr", [1, 2, 0]],
  ["brg", [2, 0, 1]],
  ["rgba", [0, 1, 2, 3]],
  ["abgr", [3, 2, 1, 0]],
  ["bgra", [2, 1, 0, 3]],
  ["argb", [3, 0, 1, 2]],
];

const MULTIBIT_CHANNEL_COMBOS = [
  ["r", [0]],
  ["g", [1]],
  ["b", [2]],
  ["rg", [0, 1]],
  ["rb", [0, 2]],
  ["gb", [1, 2]],
  ["gr", [1, 0]],
  ["br", [2, 0]],
  ["bg", [2, 1]],
  ["rgb", [0, 1, 2]],
  ["bgr", [2, 1, 0]],
  ["rgba", [0, 1, 2, 3]],
  ["abgr", [3, 2, 1, 0]],
];

function _effectiveCombos(list, channels) {
  const out = [];
  const seen = new Set();
  for (const [cname, chanIdx] of list) {
    const chans = chanIdx.filter((c) => c < channels);
    if (chans.length === 0) continue;
    const key = chans.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([cname, chans]);
  }
  return out;
}

/**
 * 验证 LSB 提取字节流开头（偏移 0 或 4 字节长度前缀后的偏移 4）是否包含真实嵌入文件魔数或合法 zlib 流。
 * 严格校验头字段，避免随机噪声撞中 3-4 字节产生误报。
 */
function _inspectLsbMagicAt(buf, baseOff) {
  const raw = baseOff > 0 ? buf.subarray(baseOff) : buf;
  if (!raw || raw.length < 8) return null;
  const offHex = `0x${baseOff.toString(16)}`;
  // 1) ZIP Local File Header: PK\x03\x04
  if (raw.length >= 30 && raw[0] === 0x50 && raw[1] === 0x4b && raw[2] === 0x03 && raw[3] === 0x04) {
    const ver = _u16(raw, 4, true);
    const method = _u16(raw, 8, true);
    const fnLen = _u16(raw, 26, true);
    const validMethod = method === 0 || method === 8 || method === 9 || method === 12 || method === 14 || method === 99;
    if (ver > 0 && ver <= 63 && validMethod && fnLen > 0 && fnLen <= 256 && 30 + fnLen <= raw.length) {
      const fnBytes = raw.subarray(30, 30 + fnLen);
      let okName = true;
      for (let i = 0; i < fnBytes.length; i++) {
        if (fnBytes[i] < 0x20 || fnBytes[i] === 0x7f) { okName = false; break; }
      }
      if (okName) {
        const entryName = _utf8(fnBytes);
        let zipSize = null;
        for (let i = 30; i + 22 <= raw.length; i++) {
          if (raw[i] === 0x50 && raw[i + 1] === 0x4b && raw[i + 2] === 0x05 && raw[i + 3] === 0x06) {
            const cmtLen = _u16(raw, i + 20, true);
            zipSize = i + 22 + cmtLen;
            break;
          }
        }
        const sizeNote = zipSize ? `, ${zipSize}B` : "";
        return {
          format: "ZIP",
          ext: "zip",
          offset: baseOff,
          entryName,
          zipSize,
          score: baseOff === 0 ? 5.0 : 4.7,
          text: `[ZIP@${offHex} entry:${entryName}${sizeNote}] (hex:${_hex(raw, 24)})`,
        };
      }
    }
  }
  // 2) PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR at offset 12
  if (raw.length >= 24 && _isPngBytes(raw) && raw[12] === 0x49 && raw[13] === 0x48 && raw[14] === 0x44 && raw[15] === 0x52) {
    const w = _u32be(raw, 16), h = _u32be(raw, 20);
    if (w > 0 && w <= 32768 && h > 0 && h <= 32768) {
      return { format: "PNG", ext: "png", offset: baseOff, score: baseOff === 0 ? 5.0 : 4.7, text: `[PNG@${offHex} ${w}x${h}] (hex:${_hex(raw, 24)})` };
    }
  }
  // 3) GIF87a / GIF89a
  if (raw.length >= 10 && raw[0] === 0x47 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x38
    && (raw[4] === 0x37 || raw[4] === 0x39) && raw[5] === 0x61) {
    const w = _u16(raw, 6, true), h = _u16(raw, 8, true);
    if (w > 0 && h > 0) {
      return { format: "GIF", ext: "gif", offset: baseOff, score: baseOff === 0 ? 4.8 : 4.5, text: `[GIF@${offHex} ${w}x${h}] (hex:${_hex(raw, 24)})` };
    }
  }
  // 4) JPEG: FF D8 FF (E0..EF | DB | C0)
  if (raw.length >= 12 && raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff
    && ((raw[3] >= 0xe0 && raw[3] <= 0xef) || raw[3] === 0xdb || raw[3] === 0xc0)) {
    return { format: "JPEG", ext: "jpg", offset: baseOff, score: baseOff === 0 ? 4.6 : 4.3, text: `[JPEG@${offHex}] (hex:${_hex(raw, 24)})` };
  }
  // 5) 7Z / RAR / PDF / ELF / XZ / SQLite / WAV
  const strictMagics = [
    { format: "7Z", ext: "7z", bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
    { format: "RAR", ext: "rar", bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07] },
    { format: "PDF", ext: "pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
    { format: "ELF", ext: "elf", bytes: [0x7f, 0x45, 0x4c, 0x46] },
    { format: "XZ", ext: "xz", bytes: [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00] },
    { format: "SQLite", ext: "sqlite", bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00] },
  ];
  for (const m of strictMagics) {
    if (_matchBytesAt(raw, 0, m.bytes)) {
      return { format: m.format, ext: m.ext, offset: baseOff, score: baseOff === 0 ? 4.8 : 4.5, text: `[${m.format}@${offHex}] ${_asciiPreview(raw, 64)} (hex:${_hex(raw, 24)})` };
    }
  }
  if (raw.length >= 12 && raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46
    && raw[8] === 0x57 && raw[9] === 0x41 && raw[10] === 0x56 && raw[11] === 0x45) {
    return { format: "WAV", ext: "wav", offset: baseOff, score: baseOff === 0 ? 4.8 : 4.5, text: `[WAV@${offHex}] (hex:${_hex(raw, 24)})` };
  }
  // 6) Valid zlib stream
  if (raw[0] === 0x78 && (raw[1] === 0x01 || raw[1] === 0x5e || raw[1] === 0x9c || raw[1] === 0xda)
    && (((raw[0] << 8) | raw[1]) % 31 === 0)) {
    try {
      const dec = inflateZlib(raw, 65536);
      if (dec && dec.length >= 4) {
        const decText = _utf8(dec.subarray(0, Math.min(dec.length, 256)));
        return {
          format: "ZLIB",
          ext: "bin",
          offset: baseOff,
          score: (baseOff === 0 ? 4.8 : 4.5) + Math.max(0, Math.min(1.5, englishScore(decText))),
          text: `[ZLIB@${offHex} -> ${dec.length}B] ${decText}`,
          decodedText: decText,
        };
      }
    } catch { /* 非有效 zlib 流，忽略 */ }
  }
  return null;
}

function _inspectLsbMagic(raw) {
  return _inspectLsbMagicAt(raw, 0) || (raw && raw.length >= 12 ? _inspectLsbMagicAt(raw, 4) : null);
}

function _extractMultiBitPlanned(samples, width, height, channels, chans, planes, bitOrder, colMajor, maxBytes) {
  const select = [];
  for (const c of chans) {
    for (const p of planes) select.push({ channel: c, plane: p });
  }
  return extractBytes(
    { width, height, channels, samples },
    {
      scan: colMajor ? "col" : "row",
      select,
      bitOrder,
      limit: maxBytes,
    },
  ).bytes;
}

/**
 * 按给定组合提取比特位平面并打包成字节（MSB-first：第 k 个比特放字节高位）。
 * @param {Uint8Array} samples 行主序交错样本（每像素 channels 个）
 * @param {number} width/height/channels 图尺寸与通道数
 * @param {number[]} chans 本组合取位的通道下标序列（已过滤越界）
 * @param {number} bit 位平面号 0..7
 * @param {boolean} colMajor true=列优先遍历（x 外 y 内），false=行优先
 * @param {number} maxBytes 最多提取字节数
 * @returns {Uint8Array}
 */
export function extractPlane(samples, width, height, channels, chans, bit, colMajor, maxBytes) {
  return _extractPlanned(samples, width, height, channels, chans, bit, "msb", colMajor, maxBytes);
}

// LSB-first 变体：第 k 个比特放字节低位（权重 1<<k），遍历与取位同上：
export function extractPlaneLsbFirst(samples, width, height, channels, chans, bit, colMajor, maxBytes) {
  return _extractPlanned(samples, width, height, channels, chans, bit, "lsb", colMajor, maxBytes);
}

// 等价收敛：两个「只差位序」的历史函数收敛到同一原语（层③ 比特提取抽象 src/core/bitsource.js），
// 遍历序 / 位序 / 取位序列全部走声明，不再各写一份循环。
function _extractPlanned(samples, width, height, channels, chans, bit, bitOrder, colMajor, maxBytes) {
  return extractBytes(
    { width, height, channels, samples },
    {
      scan: colMajor ? "col" : "row",
      select: chans.map((c) => ({ channel: c, plane: bit })),
      bitOrder,
      limit: maxBytes,
    },
  ).bytes;
}

/**
 * 可读性打分（字母/空格优先，控制字符重罚，花括号加成）。
 * @param {string} text
 * @returns {number}
 */
export function englishScore(text) {
  if (!text) return 0;
  let sum = 0, n = 0;
  let hasL = false, hasR = false;
  for (const ch of text) {
    n++;
    const c = ch.codePointAt(0);
    if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || c === 0x20) sum += 1.0;
    else if (c >= 0x30 && c <= 0x39) sum += 0.6;
    else if (ch === "\n" || ch === "\t" || ch === "\r") sum += 0.4;
    else if ((c >= 0x21 && c <= 0x2f) || (c >= 0x3a && c <= 0x40) || (c >= 0x5b && c <= 0x60) || (c >= 0x7b && c <= 0x7e)) {
      sum += 0.3;
      if (ch === "{") hasL = true;
      if (ch === "}") hasR = true;
    } else if (c <= 0x1f || (c >= 0x7f && c <= 0x9f)) sum += -3.0;
    else sum += 0.1;
  }
  let score = sum / n;
  if (hasL && hasR) score += 0.5;
  return score;
}

/**
 * PNG 元数据/尾挂 + LSB 全组合联合扫描主入口。
 * @param {Uint8Array} bytes PNG 或 BMP 文件字节
 * @param {object} opts { maxBit=0, columnMajor=false, flagRegex="flag\\{" }
 * @returns {{width:number,height:number,channels:number,tried:number,
 *   best:string,bestNote:string,candidates:Array<{text:string,score:number,note:string,spec?:string,kind?:string,flagMatch?:boolean}>,
 *   metadata:Array,trailing:object|null,flagMatches:Array}}
 * @throws 非 PNG/BMP 或像素不可解码
 */
export function zstegScan(bytes, opts = {}) {
  const rawBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  const metaScan = scanPngMetadataAndTrailing(rawBytes, opts);
  let decoded = decodePngPixels(rawBytes);
  if (!decoded) decoded = decodeBmpPixels(rawBytes);
  if (!decoded) throw new Error("不支持的图片格式（仅 PNG / BMP）。JPEG 等有损格式无稳定 LSB 平面。");
  if (decoded.unsupported) throw new Error("像素解码失败: " + decoded.unsupported);
  const { width, height, channels, samples } = decoded;

  const maxBit = Math.max(0, Math.min(7, Math.floor(Number(opts.maxBit ?? 0)) || 0));
  const col = !!opts.columnMajor;
  const multiBit = opts.multiBit !== false;
  const pat = String(opts.flagRegex ?? "flag\\{");
  let re = null;
  if (pat) { try { re = new RegExp(pat); } catch { re = null; } }
  const traversals = col ? [false, true] : [false];
  const activeCombos = _effectiveCombos(CHANNEL_COMBOS, channels);

  const lsbCands = [];
  let tried = 0;

  const evalExtracted = (raw, note, spec) => {
    tried++;
    const magicHit = _inspectLsbMagic(raw);
    // 无效 UTF-8 字节替换为 U+FFFD（与逐字节有损解码行为一致）。
    // CTF 的 LSB 文本载荷普遍用 0x00 补齐到图片容量：截到首个 NUL 再评分/展示，
    // 否则几百个 NUL 会把可读前缀的分数拖到垫底。
    const decodedText = new TextDecoder("utf-8", { fatal: false }).decode(raw);
    const nul = decodedText.indexOf("\u0000");
    let plainText = nul >= 0 ? decodedText.slice(0, nul) : decodedText;
    let score = englishScore(plainText);
    const t = plainText.trim();
    const isSingleCharRun = (s) => s.length >= 8 && /^([\s\S])\1{7,}$/.test(s);
    if (!isSingleCharRun(t)) {
      if (/^[A-Za-z0-9+/]{8,}={0,2}$/.test(t)) score += 2.0;
      else if (/^[A-Za-z0-9_]{8,}$/.test(t)) score += 0.5;
    } else {
      score -= 1.5;
    }
    if (t.length < 6 && !/[{}]/.test(t)) score -= 1.0;

    // 4 字节长度前缀文本载荷检测（如 uint32 BE/LE 长度 + 可读正文，常见于自定义 LSB 工具）
    if (raw.length >= 12) {
      const lenBe = _u32be(raw, 0);
      const lenLe = _u32(raw, 0, true);
      const len = (lenBe >= 8 && lenBe <= raw.length - 4) ? lenBe : ((lenLe >= 8 && lenLe <= raw.length - 4) ? lenLe : 0);
      if (len >= 8) {
        const subText = _utf8(raw.subarray(4, 4 + len));
        const subTrim = subText.trim();
        if (subTrim.length >= 8 && !isSingleCharRun(subTrim)) {
          const subScore = englishScore(subText) + 1.2;
          if (subScore > score && englishScore(subText) >= 0.65) {
            plainText = `[len=${len}@0x4] ${subText}`;
            score = subScore;
          }
        }
      }
    }
    let text = plainText;

    let magic = null;
    if (magicHit) {
      magic = magicHit.format;
      if (magicHit.score > score) {
        score = magicHit.score;
        text = magicHit.text;
      }
    }
    const flagMatch = !!(re && (re.test(plainText) || (magicHit && (re.test(magicHit.text) || (magicHit.decodedText && re.test(magicHit.decodedText))))));
    if (flagMatch) score += 5.0;
    const cand = { kind: "lsb", text, score, note, spec, flagMatch };
    if (magic) cand.magic = magic;
    if (magicHit && magicHit.zipSize) cand.zipSize = magicHit.zipSize;
    lsbCands.push(cand);
  };

  for (let bit = 0; bit <= maxBit; bit++) {
    for (const [cname, chans] of activeCombos) {
      for (const msb of [true, false]) {
        for (const cm of traversals) {
          const raw = msb
            ? extractPlane(samples, width, height, channels, chans, bit, cm, MAX_BYTES)
            : extractPlaneLsbFirst(samples, width, height, channels, chans, bit, cm, MAX_BYTES);
          const note = `bit${bit} ${cname} ${msb ? "msb" : "lsb"}${cm ? " 列优先" : ""}`;
          const spec = bit === 0
            ? `b1,${cname},${msb ? "msb" : "lsb"},${cm ? "yx" : "xy"}`
            : `b1(bit${bit}),${cname},${msb ? "msb" : "lsb"},${cm ? "yx" : "xy"}`;
          evalExtracted(raw, note, spec);
        }
      }
    }
  }

  // 多比特平面（b2 / b4）爆破：对齐 zsteg -a 常见 2-bit / 4-bit 低位拼接隐写
  if (multiBit) {
    const mbCombos = _effectiveCombos(MULTIBIT_CHANNEL_COMBOS, channels);
    const bitDepthSpecs = [
      { depth: 2, planes: [1, 0], order: "msb" },
      { depth: 2, planes: [0, 1], order: "lsb" },
      { depth: 4, planes: [3, 2, 1, 0], order: "msb" },
      { depth: 4, planes: [0, 1, 2, 3], order: "lsb" },
    ];
    for (const bd of bitDepthSpecs) {
      for (const [cname, chans] of mbCombos) {
        for (const cm of traversals) {
          const raw = _extractMultiBitPlanned(samples, width, height, channels, chans, bd.planes, bd.order, cm, MAX_BYTES);
          const note = `b${bd.depth} ${cname} ${bd.order}${cm ? " 列优先" : ""}`;
          const spec = `b${bd.depth},${cname},${bd.order},${cm ? "yx" : "xy"}`;
          evalExtracted(raw, note, spec);
        }
      }
    }
  }
  lsbCands.sort((a, b) => b.score - a.score);
  const topLsb = lsbCands.slice(0, TOP_N);

  const metaCands = metaScan.metadata.map((m) => ({
    kind: m.kind,
    text: m.text,
    score: m.score,
    note: m.note,
    spec: m.spec || m.note,
    flagMatch: !!m.flagMatch,
    chunkType: m.chunkType,
    chunkIndex: m.chunkIndex,
    keyword: m.keyword,
    offset: m.offset,
    size: m.size,
    magic: m.magic,
  }));

  const combined = [...metaCands, ...topLsb];
  combined.sort((a, b) => {
    if (a.flagMatch !== b.flagMatch) return a.flagMatch ? -1 : 1;
    return b.score - a.score;
  });

  const flagMatches = [];
  if (re) {
    for (const c of combined) {
      if (!c.flagMatch) continue;
      const m = re.exec(c.text);
      flagMatches.push({
        kind: c.kind,
        note: c.note,
        spec: c.spec,
        match: m ? m[0] : "",
        text: c.text,
      });
    }
  }

  return {
    width, height, channels, tried,
    best: combined.length ? combined[0].text : "",
    bestNote: combined.length ? combined[0].note : "",
    candidates: combined,
    lsbCandidates: topLsb,
    metadata: metaScan.metadata,
    trailing: metaScan.trailing,
    flagMatches,
  };
}

export function zstegExport(bytes, o = {}) {
  const raw = String(o.combo ?? "").trim();
  const chanAlt = CHANNEL_COMBOS.map(([n]) => n).join("|");
  let depth = 1, bit = "0", cname, order, traversal;
  // 1) 标准 zsteg 记法：b1,bg,msb,xy / b1(bit2),rgb,lsb,yx / b2,rgb,msb,xy / b4,bgr,lsb,xy
  let mSpec = new RegExp(`^b([124])(?:\\(bit([0-7])\\))?,(${chanAlt}),(msb|lsb)(?:,(xy|yx))?$`, "i").exec(raw);
  // 2) 多比特简写：b2 rgb msb [列优先]
  let mMulti = !mSpec ? new RegExp(`^b([24])\\s+(${chanAlt})\\s+(msb|lsb)(\\s+列优先)?$`, "i").exec(raw) : null;
  // 3) 经典记法：bit0 bg msb [列优先]
  let match = (!mSpec && !mMulti) ? new RegExp(`^bit([0-7])\\s+(${chanAlt})\\s+(msb|lsb)(\\s+列优先)?$`, "i").exec(raw) : null;
  if (mSpec) {
    depth = Number(mSpec[1]);
    bit = mSpec[2] ?? "0";
    cname = mSpec[3];
    order = mSpec[4];
    traversal = (mSpec[5] || "xy").toLowerCase() === "yx" ? "column" : "row";
  } else if (mMulti) {
    depth = Number(mMulti[1]);
    bit = "0";
    cname = mMulti[2];
    order = mMulti[3];
    traversal = mMulti[4];
  } else if (match) {
    [, bit, cname, order, traversal] = match;
  } else {
    const fields = {};
    for (const part of raw.split(/\s*&\s*/)) {
      const m = /^(bit|depth|bits|channel|ch|order|bitorder|traversal|dir)\s*[=＝]\s*([a-z0-9\u4e00-\u9fff]+)$/i.exec(part.trim());
      if (!m) throw new Error("导出组合格式错误：bit0 bg msb、b1,bg,msb,xy 或 bit=0&channel=bg&order=msb&traversal=row");
      const key = ({ ch: "channel", bitorder: "order", dir: "traversal", bits: "depth" })[m[1].toLowerCase()] || m[1].toLowerCase();
      if (key in fields) throw new Error("导出组合字段重复：" + key);
      fields[key] = m[2].toLowerCase();
    }
    ({ bit = "0", channel: cname = "r", order = "msb", traversal = "row" } = fields);
    if (fields.depth != null) depth = Number(fields.depth);
  }
  if (![1, 2, 4].includes(depth)) throw new Error("导出位深仅支持 1 / 2 / 4");
  if (!/^[0-7]$/.test(bit) || !/^(msb|lsb)$/i.test(order) || (traversal && !/^(\s*列优先|row|column)$/.test(traversal))) throw new Error("导出组合参数超出允许范围");
  cname = cname.toLowerCase();
  const combo = CHANNEL_COMBOS.find(([name]) => name === cname);
  if (!combo) throw new Error("未知通道组合：" + cname);
  const maxBytes = Number(o.exportMaxBytes ?? 65536);
  if (!Number.isInteger(maxBytes) || maxBytes < 1 || maxBytes > 1048576) throw new Error("导出上限须为1..1048576字节整数");
  const decoded = decodePngPixels(bytes) || decodeBmpPixels(bytes);
  if (!decoded || decoded.unsupported) throw new Error(decoded?.unsupported || "仅支持 PNG/BMP");
  const { width, height, channels, samples } = decoded;
  const chans = combo[1].filter(c => c < channels);
  if (!chans.length) throw new Error("该图没有所选通道");
  const colMajor = traversal === "column" || String(traversal).trim() === "列优先";
  const msb = order.toLowerCase() === "msb";
  let output;
  if (depth === 1) {
    output = (msb ? extractPlane : extractPlaneLsbFirst)(samples, width, height, channels, chans, Number(bit), colMajor, maxBytes);
  } else {
    const planes = depth === 2
      ? (msb ? [1, 0] : [0, 1])
      : (msb ? [3, 2, 1, 0] : [0, 1, 2, 3]);
    output = _extractMultiBitPlanned(samples, width, height, channels, chans, planes, msb ? "msb" : "lsb", colMajor, maxBytes);
  }
  const capacity = Math.floor(width * height * chans.length * depth / 8);
  const note = depth === 1
    ? `bit${bit} ${cname} ${msb ? "msb" : "lsb"}${colMajor ? " 列优先" : ""}`
    : `b${depth} ${cname} ${msb ? "msb" : "lsb"}${colMajor ? " 列优先" : ""}`;
  return { bytes: output, width, height, channels, capacity, truncated: output.length < capacity, note };
}

// ============ 测试构造器（供回归构造已知嵌入的载体） ============
/**
 * 把 msg 的比特（MSB 先）写进指定通道的指定位平面，输出 PNG。
 * @param {Uint8Array|string} msg 秘密消息
 * @param {object} o { channel=0, bit=0, colMajor=false, lsbFirst=false, width=128, height=1, bgr=false(rgb 序) }
 * @returns {Uint8Array} PNG 字节
 */
export function makeLsbPng(msg, o = {}) {
  const channel = Math.max(0, Math.min(3, o.channel ?? 0));
  const bit = Math.max(0, Math.min(7, o.bit ?? 0));
  const colMajor = !!o.colMajor;
  const lsbFirst = !!o.lsbFirst;
  const width = Math.max(1, o.width ?? 128);
  const height = Math.max(1, o.height ?? 1);
  const msgBytes = typeof msg === "string" ? new TextEncoder().encode(msg) : new Uint8Array(msg);

  const rgba = new Uint8Array(width * height * 4).fill(0);
  for (let i = 0; i < rgba.length; i += 4) rgba[i + 3] = 255; // 不透明黑底

  const totalPx = width * height;
  const capBits = Math.min(msgBytes.length * 8, totalPx);
  for (let k = 0; k < capBits; k++) {
    const byteIdx = Math.floor(k / 8);
    const bitInByte = lsbFirst ? (k % 8) : (7 - (k % 8));
    const b = (msgBytes[byteIdx] >> bitInByte) & 1;
    const i = k;
    let px;
    if (colMajor) {
      const x = Math.floor(i / height), y = i % height;
      px = y * width + x;
    } else {
      px = i;
    }
    const off = px * 4 + channel;
    rgba[off] = (rgba[off] & ~(1 << bit) & 0xff) | (b << bit);
  }
  return encodePNG(rgba, width, height);
}

// ============ op run 包装（供统一「隐写检测」op 复用） ============
export function zstegRun(text, p) {
  const bytes = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : inputToBytes(text, p);
  if (String(p?.exportCombo || "").trim()) {
    const ex = zstegExport(bytes, { combo: p.exportCombo, exportMaxBytes: p.exportMaxBytes });
    return {
      text: `导出 · ${ex.note}\n${ex.width}×${ex.height} · ${ex.channels} 通道\n字节数 ${ex.bytes.length} / 容量 ${ex.capacity}${ex.truncated ? "（已截断：达到导出上限）" : "（该组合完整字节流）"}\n原字节由像素提取，包含尾部填充；不是报告文本预览。`,
      files: [{ name: "zsteg_export.bin", mime: "application/octet-stream", bytes: ex.bytes }],
    };
  }
  const r = zstegScan(bytes, {
    maxBit: p && p.maxBit,
    columnMajor: !!(p && p.columnMajor),
    flagRegex: p && p.flagRegex,
  });

  const lines = [
    `PNG/BMP 联合隐写扫描 · ${r.width}×${r.height} · ${r.channels} 通道 · LSB 已试 ${r.tried} 组合` +
      (r.metadata.length ? ` · 元数据/块/尾挂 ${r.metadata.length} 项` : ""),
    "",
  ];
  const preview = (s) => {
    const t = String(s ?? "").replace(/\uFFFD/g, "·");
    return t.length > 200 ? t.slice(0, 200) + "…" : (t || "(空)");
  };
  if (r.flagMatches.length) {
    lines.push(`[FLAG 命中] 共 ${r.flagMatches.length} 处：`);
    for (const f of r.flagMatches) {
      const label = f.spec && f.spec !== f.note ? `${f.note} (${f.spec})` : f.note;
      lines.push(`  * ${label}: ${preview(f.text)}`);
    }
    lines.push("");
  }
  if (r.metadata.length) {
    lines.push("--- PNG 元数据 / 私有块 / 尾部附加 ---");
    for (const m of r.metadata) {
      const tag = m.flagMatch ? " [FLAG]" : "";
      lines.push(`  ${m.note}${tag}`);
      lines.push("    " + preview(m.text));
    }
    lines.push("");
  }
  if (r.candidates.length === 0) {
    lines.push("（图太小，无可提取组合）");
    return lines.join("\n");
  }
  lines.push("--- 置顶综合候选（元数据 / 尾挂 / LSB 位平面）---");
  r.candidates.forEach((c, i) => {
    const label = c.spec && c.spec !== c.note ? `${c.note} (${c.spec})` : c.note;
    const tag = (c.flagMatch ? " [FLAG]" : "") + (c.magic ? ` [${c.magic}]` : "");
    lines.push(`#${i + 1}  [${c.score.toFixed(3)}] ${label}${tag}`);
    lines.push("    " + preview(c.text));
    if (c.kind === "lsb" && c.magic && i < 3) {
      lines.push(`    → 导出原始嵌入文件：填入 exportCombo = ${c.spec}（或 ${c.note}）`);
    }
  });
  return lines.join("\n");
}

// ============ 导出（zstegScan 已并入统一「隐写检测」op，不再自我注册） ============

// ============ 按需自检（显式调用，避免生产模块导入时同步造图阻塞主线程） ============
export function runZstegSelfTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error("zstegScan 自检失败: " + msg); };

  // ① R 通道 LSB 行优先 MSB 嵌入 → best 含消息且组合精确命中（参考单测形态）
  {
    const png = makeLsbPng("flag{lsb}");
    const r = zstegScan(png, {});
    assert(r.best.includes("flag{lsb}"), `① best 应含 flag{lsb}，实际: ${JSON.stringify(r.best)}`);
    assert(r.bestNote === "bit0 r msb", `① 组合应 bit0 r msb，实际: ${r.bestNote}`);
  }
  // ② lsb-first 嵌入 → 命中 bit0 r lsb
  {
    const png = makeLsbPng("flag{lowfirst}", { lsbFirst: true });
    const r = zstegScan(png, {});
    assert(r.best.includes("flag{lowfirst}") && r.bestNote === "bit0 r lsb", `② ${r.bestNote}: ${JSON.stringify(r.best)}`);
  }
  // ③ 列优先嵌入 + columnMajor → 命中 列优先（多行图：单行图两种遍历等价测不出差异）
  {
    const png = makeLsbPng("flag{colmajor}", { colMajor: true, width: 8, height: 16 });
    const r = zstegScan(png, { columnMajor: true });
    assert(r.best.includes("flag{colmajor}") && r.bestNote.includes("列优先"), `③ ${r.bestNote}`);
  }
  // ④ B 通道 bit1 嵌入 + maxBit=1 → 命中 bit1 b
  {
    const png = makeLsbPng("flag{b1plane}", { channel: 2, bit: 1 });
    const r = zstegScan(png, { maxBit: 1 });
    assert(r.best.includes("flag{b1plane}") && r.bestNote === "bit1 b msb", `④ ${r.bestNote}`);
  }
  // ⑤ englishScore 规则抽查
  {
    const s1 = englishScore("abcd efgh");
    assert(s1 > 0.99 && s1 <= 1.0, `⑤ 纯字母≈1: ${s1}`);
    assert(englishScore("") === 0, "⑤ 空文本 0");
    const ctrl = englishScore("\u0001\u0002\u0003");
    assert(ctrl < 0, `⑤ 控制字符负分: ${ctrl}`);
    // "a{b}" = (1+0.3+1+0.3)/4 + 0.5 = 1.15；"axbx" = 1.0
    const brace = englishScore("a{b}");
    assert(Math.abs(brace - 1.15) < 1e-9, `⑤ {} 加成: ${brace}`);
    assert(englishScore("123") === 0.6, `⑤ 数字 0.6: ${englishScore("123")}`);
  }
  // ⑥ flag 正则加成：命中组合必然第一
  {
    const png = makeLsbPng("flag{regex_bonus}");
    const r = zstegScan(png, {});
    assert(r.candidates[0].note === "bit0 r msb" && r.candidates[0].score >= 5, `⑥ 首位应命中组合: ${r.candidates[0].note} ${r.candidates[0].score}`);
  }
  // ⑦ 非 PNG/BMP 报错
  {
    let e = null;
    try { zstegScan(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]), {}); } catch (err) { e = err.message; }
    assert(e && e.includes("不支持的图片格式"), `⑦ 应拒 JPEG: ${e}`);
  }
  // ⑧ roundtrip：makeLsbPng → decodePngPixels 像素一致（encodePNG 闭环保险）
  {
    const png = makeLsbPng("xyz", { width: 4, height: 4 });
    const dec = decodePngPixels(png);
    assert(dec && dec.width === 4 && dec.height === 4 && dec.channels === 4, "⑧ 尺寸/通道");
    assert(dec.samples[0] === 0 && dec.samples[3] === 255, `⑧ 像素底色/alpha: ${dec.samples[0]},${dec.samples[3]}`);
  }
  // ⑨ 4 通道 RGBA 组合数：b1=20×2=40 + b2/b4=13×4=52 → 默认 92；关 multiBit 为 40
  {
    const png = makeLsbPng("n", { width: 32, height: 1 });
    const r0 = zstegScan(png, { multiBit: false });
    assert(r0.tried === 40, `⑨ 4通道单比特默认应 40 组合: ${r0.tried}`);
    const r = zstegScan(png, {});
    assert(r.tried === 92, `⑨ 4通道含多比特应 92 组合: ${r.tried}`);
    const r2 = zstegScan(png, { maxBit: 7, columnMajor: true, multiBit: false });
    assert(r2.tried === 640, `⑨ 4通道全位平面+列优先应 640 组合: ${r2.tried}`);
  }
  // ⑩ 窄图不炸：G 通道独立命中
  {
    const png = makeLsbPng("flag{grn}", { channel: 1 });
    const r = zstegScan(png, {});
    assert(r.best.includes("flag{grn}") && r.bestNote === "bit0 g msb", `⑩ ${r.bestNote}`);
  }
  // ⑪ 2 通道 BG MSB 嵌入 ZIP 文件头（对齐 ys.png 真实题型）→ 置顶识别 ZIP 并支持 zstegExport 精确导出
  {
    const fakeZip = new Uint8Array(64);
    const hdr = [
      0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00,
      0x66, 0x6c, 0x61, 0x67, 0x2e, 0x74, 0x78, 0x74, // "flag.txt"
    ];
    fakeZip.set(hdr, 0);
    const w = 256, h = 2;
    const rgba = new Uint8Array(w * h * 4).fill(0);
    for (let i = 0; i < rgba.length; i += 4) rgba[i + 3] = 255;
    let bitPos = 0;
    for (let px = 0; px < w * h && bitPos < fakeZip.length * 8; px++) {
      for (const ch of [2, 1]) {
        if (bitPos >= fakeZip.length * 8) break;
        const b = (fakeZip[bitPos >> 3] >> (7 - (bitPos & 7))) & 1;
        rgba[px * 4 + ch] = (rgba[px * 4 + ch] & 0xfe) | b;
        bitPos++;
      }
    }
    const png = encodePNG(rgba, w, h);
    const r = zstegScan(png, {});
    assert(r.candidates[0].spec === "b1,bg,msb,xy" && r.candidates[0].magic === "ZIP", `⑪ 应置顶识别 b1,bg,msb,xy ZIP，实际: ${JSON.stringify(r.candidates[0])}`);
    const ex = zstegExport(png, { combo: "b1,bg,msb,xy", exportMaxBytes: 64 });
    assert(ex.bytes[0] === 0x50 && ex.bytes[1] === 0x4b && ex.bytes[30] === 0x66, "⑪ zstegExport b1,bg,msb,xy 应精确还原 ZIP 字节");
  }
  return true;
}
export const zstegSelfTest = runZstegSelfTest;
