/**
 * Forensic binary carving, unused IDAT / non-empty IEND stream recovery,
 * PNG chunk metadata side-channel steganography detection, and decoded pixel-buffer
 * signature carving.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc, crc32, inflatePartial } from "./zlibCodec.js";
import {
  COLOR_TYPE,
  PNG_SIGNATURE,
  encodeIhdrBytes,
  filterBpp,
  getColorTypeInfo,
  isInterlaced,
  isValidBitDepth,
  scanlineByteLen,
} from "./types.js";
import { PngDocument } from "./parser.js";
import { buildPngDocumentFromRgba, decodeDocument, paethPredictor } from "./decoder.js";

const MAX_MAIN_IDAT_INFLATE = 128 * 1024 * 1024;
const MAX_CARVE_ZLIB_INFLATE = 32 * 1024 * 1024;
const MAX_CARVE_BZIP2_INFLATE = 32 * 1024 * 1024;
const MAX_CARVE_LZMA_INFLATE = 16 * 1024 * 1024;
const MAX_CARVE_GZIP_INFLATE = 32 * 1024 * 1024;
const MAX_CANDIDATE_DIM = 16384;
const MAX_CANDIDATE_PIXELS = 64_000_000;
const MAX_STRIDE_HITS = 16;
const MAX_PIXEL_CARVE_ARTIFACTS = 32;

const ADAM7_X_START = [0, 4, 0, 2, 0, 1, 0];
const ADAM7_X_STEP = [8, 8, 4, 4, 2, 2, 1];
const ADAM7_Y_START = [0, 0, 4, 0, 2, 0, 1];
const ADAM7_Y_STEP = [8, 8, 8, 4, 4, 2, 2];

// ---------------------------------------------------------------------------
// Public Enumerations & Metadata
// ---------------------------------------------------------------------------

export const CARVED_KIND = Object.freeze({
  pngImage: "pngImage",
  zlibStream: "zlibStream",
  bzip2Archive: "bzip2Archive",
  lzmaArchive: "lzmaArchive",
  gzipArchive: "gzipArchive",
  zipArchive: "zipArchive",
  jpegImage: "jpegImage",
  bmpImage: "bmpImage",
  asciiText: "asciiText",
  rawBinary: "rawBinary",
});

export const CARVED_KIND_INFO = Object.freeze({
  pngImage: Object.freeze({
    id: "pngImage",
    labelZh: "隐藏 PNG 图像",
    labelEn: "Embedded PNG Image",
    extension: "png",
  }),
  zlibStream: Object.freeze({
    id: "zlibStream",
    labelZh: "隐藏 Zlib 数据流",
    labelEn: "Zlib Stream",
    extension: "zlib",
  }),
  bzip2Archive: Object.freeze({
    id: "bzip2Archive",
    labelZh: "BZip2 压缩流",
    labelEn: "BZip2 Archive",
    extension: "bz2",
  }),
  lzmaArchive: Object.freeze({
    id: "lzmaArchive",
    labelZh: "LZMA 压缩流",
    labelEn: "LZMA Archive",
    extension: "lzma",
  }),
  gzipArchive: Object.freeze({
    id: "gzipArchive",
    labelZh: "GZIP 压缩流",
    labelEn: "GZIP Archive",
    extension: "gz",
  }),
  zipArchive: Object.freeze({
    id: "zipArchive",
    labelZh: "ZIP 压缩包",
    labelEn: "ZIP Archive",
    extension: "zip",
  }),
  jpegImage: Object.freeze({
    id: "jpegImage",
    labelZh: "隐藏 JPEG 图像",
    labelEn: "JPEG Image",
    extension: "jpg",
  }),
  bmpImage: Object.freeze({
    id: "bmpImage",
    labelZh: "隐藏 BMP 图像",
    labelEn: "BMP Image",
    extension: "bmp",
  }),
  asciiText: Object.freeze({
    id: "asciiText",
    labelZh: "可读文本片段",
    labelEn: "Readable ASCII Text",
    extension: "txt",
  }),
  rawBinary: Object.freeze({
    id: "rawBinary",
    labelZh: "原始二进制流",
    labelEn: "Raw Binary Stream",
    extension: "bin",
  }),
});

export function getCarvedKindInfo(kind) {
  return CARVED_KIND_INFO[kind] || CARVED_KIND_INFO.rawBinary;
}

export const CHUNK_STEGO_KIND = Object.freeze({
  idatLengthsAscii: "idatLengthsAscii",
  idatCrcBytesAscii: "idatCrcBytesAscii",
  idatCrcValidityBits: "idatCrcValidityBits",
});

export const CHUNK_STEGO_KIND_INFO = Object.freeze({
  idatLengthsAscii: Object.freeze({
    id: "idatLengthsAscii",
    labelZh: "IDAT 块长度序列编码",
    labelEn: "IDAT Chunk Length Sequence",
  }),
  idatCrcBytesAscii: Object.freeze({
    id: "idatCrcBytesAscii",
    labelZh: "IDAT 校验码字节编码",
    labelEn: "IDAT Stored CRC-32 Bytes",
  }),
  idatCrcValidityBits: Object.freeze({
    id: "idatCrcValidityBits",
    labelZh: "IDAT CRC 有效性比特流",
    labelEn: "IDAT CRC Validity Bitstream",
  }),
});

export function getChunkStegoKindInfo(kind) {
  return CHUNK_STEGO_KIND_INFO[kind] || null;
}

// ---------------------------------------------------------------------------
// Byte, UTF-8, Flag & Preview Helpers
// ---------------------------------------------------------------------------

const UTF8_STRICT = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { fatal: true }) : null;
const UTF8_LOSSY = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { fatal: false }) : null;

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
  const len = bytes.length;
  while (i < len) {
    const b0 = bytes[i];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
      i += 1;
    } else if ((b0 & 0xe0) === 0xc0 && i + 1 < len) {
      const b1 = bytes[i + 1];
      if ((b1 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
      if (cp < 0x80) return null;
      out += String.fromCharCode(cp);
      i += 2;
    } else if ((b0 & 0xf0) === 0xe0 && i + 2 < len) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) return null;
      out += String.fromCharCode(cp);
      i += 3;
    } else if ((b0 & 0xf8) === 0xf0 && i + 3 < len) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      const b3 = bytes[i + 3];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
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

function toUint8View(input) {
  if (!input) return null;
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (Array.isArray(input)) return Uint8Array.from(input);
  return null;
}

function readU16Le(buf, off) {
  return buf[off] | (buf[off + 1] << 8);
}

function readU16Be(buf, off) {
  return (buf[off] << 8) | buf[off + 1];
}

function readU32Le(buf, off) {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function readI32Le(buf, off) {
  return buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24);
}

function readU32Be(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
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

function isPrintableAsciiByte(b) {
  return (b >= 0x20 && b <= 0x7e) || b === 0x0a || b === 0x0d || b === 0x09;
}

function isAsciiAlnum(b) {
  return (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a);
}

function isControlChar(cp) {
  return cp < 0x20 || (cp >= 0x7f && cp <= 0x9f);
}

const FLAG_MARKERS_LOWER = [
  "ctfshow{",
  "flag{",
  "ctf{",
  "fl4g{",
  "dasctf{",
  "nssctf{",
  "picoctf{",
  "buuctf{",
  "wmctf{",
  "xctf{",
  "qwb{",
  "actf{",
  "moectf{",
  "suctf{",
  "sctf{",
  "iscc{",
  "hgame{",
  "htb{",
  "thm{",
  "key{",
  "lovelypng{",
];

function containsFlagMarker(str) {
  const lower = str.toLowerCase();
  for (let i = 0; i < FLAG_MARKERS_LOWER.length; i++) {
    if (lower.includes(FLAG_MARKERS_LOWER[i])) return true;
  }
  return false;
}

function formatHexPreview(bytes, maxBytes = 24) {
  const take = Math.min(bytes.length, maxBytes);
  const parts = new Array(take);
  for (let i = 0; i < take; i++) {
    parts[i] = bytes[i].toString(16).toUpperCase().padStart(2, "0");
  }
  let s = parts.join(" ");
  if (bytes.length > take) s += " ...";
  return s;
}

function trimPaddingBytes(bytes) {
  let start = 0;
  while (start < bytes.length && (bytes[start] === 0x00 || bytes[start] === 0xff)) start++;
  let end = bytes.length;
  while (end > start && (bytes[end - 1] === 0x00 || bytes[end - 1] === 0xff)) end--;
  return bytes.subarray(start, end);
}

function makeTextOrHexPreview(bytes, maxChars = 120) {
  const trimmed = trimPaddingBytes(bytes);
  if (trimmed.length > 0) {
    const utf8 = decodeUtf8Strict(trimmed);
    if (utf8 !== null) {
      const clean = utf8.trim();
      let printableChars = 0;
      let totalChars = 0;
      for (const ch of clean) {
        totalChars++;
        const cp = ch.codePointAt(0);
        if ((cp >= 0x20 && cp <= 0x7e) || cp === 0x0a || cp === 0x0d || cp === 0x09 || (cp > 0x7f && !isControlChar(cp))) {
          printableChars++;
        }
      }
      if (totalChars >= 4 && printableChars * 100 >= totalChars * 80) {
        const chars = Array.from(clean);
        let preview = chars.slice(0, maxChars).join("");
        if (chars.length > maxChars) preview += "...";
        return preview;
      }
    }
  }

  const sampleLen = Math.min(bytes.length, 256);
  let printable = 0;
  for (let i = 0; i < sampleLen; i++) {
    if (isPrintableAsciiByte(bytes[i])) printable++;
  }
  if (sampleLen >= 6 && printable * 100 >= sampleLen * 75) {
    const take = Math.min(bytes.length, maxChars);
    let out = "";
    for (let i = 0; i < take; i++) {
      const b = bytes[i];
      if (b >= 0x20 && b <= 0x7e) out += String.fromCharCode(b);
      else if (b === 0x0a || b === 0x0d || b === 0x09) out += " ";
      else out += ".";
    }
    return out.trim();
  }
  return `Hex: ${formatHexPreview(bytes, 24)}`;
}

function findSequence(buf, seq, from = 0) {
  const nLen = seq.length;
  const limit = buf.length - nLen;
  if (nLen === 0 || from > limit) return -1;
  const first = seq[0];
  for (let i = from; i <= limit; i++) {
    if (buf[i] !== first) continue;
    let match = true;
    for (let j = 1; j < nLen; j++) {
      if (buf[i + j] !== seq[j]) {
        match = false;
        break;
      }
    }
    if (match) return i;
  }
  return -1;
}

function bytesStartWith(buf, pos, seq) {
  if (pos + seq.length > buf.length) return false;
  for (let i = 0; i < seq.length; i++) {
    if (buf[pos + i] !== seq[i]) return false;
  }
  return true;
}

function rangeOverlapsAny(ranges, pos) {
  for (let i = 0; i < ranges.length; i++) {
    if (pos >= ranges[i][0] && pos < ranges[i][1]) return true;
  }
  return false;
}

function concatByteArrays(arrays) {
  let total = 0;
  for (let i = 0; i < arrays.length; i++) total += arrays[i].length;
  const out = new Uint8Array(total);
  let off = 0;
  for (let i = 0; i < arrays.length; i++) {
    out.set(arrays[i], off);
    off += arrays[i].length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Zlib / GZIP / Pure-JS BZip2 / LZMA Helpers
// ---------------------------------------------------------------------------

function hasValidZlibHeader(buf, pos = 0) {
  if (pos + 2 > buf.length) return false;
  const cmf = buf[pos];
  const flg = buf[pos + 1];
  return (cmf & 0x0f) === 8 && (cmf >>> 4) <= 7 && (((cmf << 8) | flg) % 31) === 0 && (flg & 0x20) === 0;
}

function inflateZlibExact(slice, maxOut = MAX_CARVE_ZLIB_INFLATE) {
  if (slice.length < 6 || !hasValidZlibHeader(slice, 0)) return null;
  const res = inflatePartial(slice, { format: "zlib", maxBytes: maxOut });
  if (res.truncated || res.limitExceeded || res.error || res.adlerOk !== true) return null;
  if (res.bytesConsumed < 6) return null;
  return { data: res.data, bytesConsumed: res.bytesConsumed };
}

function parseGzipFilename(buf, pos) {
  if (pos + 10 > buf.length) return null;
  const flg = buf[pos + 3];
  if ((flg & 0x08) === 0) return null;
  let cur = pos + 10;
  if (flg & 0x04) {
    if (cur + 2 > buf.length) return null;
    const xlen = readU16Le(buf, cur);
    cur += 2 + xlen;
    if (cur > buf.length) return null;
  }
  const nameStart = cur;
  while (cur < buf.length && buf[cur] !== 0) cur++;
  if (cur >= buf.length || cur === nameStart) return null;
  return decodeUtf8Strict(buf.subarray(nameStart, cur));
}

function tryCarveGzipAt(buf, pos) {
  if (pos + 18 > buf.length) return null;
  if (buf[pos] !== 0x1f || buf[pos + 1] !== 0x8b || buf[pos + 2] !== 0x08) return null;
  if ((buf[pos + 3] & 0xe0) !== 0) return null;

  const slice = buf.subarray(pos);
  const res = inflatePartial(slice, { format: "gzip", maxBytes: MAX_CARVE_GZIP_INFLATE });
  if (res.truncated || res.limitExceeded || res.error || res.data.length === 0) return null;
  if (res.bytesConsumed < 18 || pos + res.bytesConsumed > buf.length) return null;
  const filename = parseGzipFilename(buf, pos);
  return {
    consumed: res.bytesConsumed,
    inflated: res.data,
    filename,
  };
}

// Pure-JS synchronous BZip2 decoder (MSB-first CRC-32/BZIP2 + Huffman + MTF + inverse BWT + RLE1)
const BZ2_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = (i << 24) >>> 0;
    for (let bit = 0; bit < 8; bit++) {
      c = (c & 0x80000000) !== 0 ? (((c << 1) ^ 0x04c11db7) >>> 0) : (c << 1) >>> 0;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

const BZ2_RNUMS = new Uint16Array([
  619, 720, 127, 481, 931, 816, 813, 233, 566, 247, 985, 724, 205, 454, 863, 491, 741, 242, 949, 214,
  733, 859, 335, 704, 689, 139, 879, 455, 623, 215, 795, 723, 688, 639, 981, 412, 825, 294, 718, 912,
  545, 709, 559, 444, 485, 198, 224, 535, 450, 916, 483, 621, 562, 667, 819, 141, 417, 179, 174, 419,
  651, 319, 165, 811, 260, 742, 466, 738, 125, 421, 513, 616, 618, 862, 577, 845, 367, 468, 397, 899,
  189, 946, 372, 160, 410, 622, 610, 729, 783, 989, 643, 817, 791, 948, 147, 575, 429, 691, 672, 907,
  339, 512, 700, 149, 576, 617, 919, 250, 144, 591, 134, 809, 423, 848, 253, 355, 608, 338, 558, 761,
  357, 457, 365, 922, 573, 470, 886, 465, 660, 818, 201, 211, 400, 954, 521, 745, 164, 563, 735, 925,
  967, 477, 114, 960, 162, 951, 299, 601, 794, 479, 290, 646, 781, 800, 762, 756, 323, 804, 381, 533,
  157, 982, 232, 345, 146, 540, 297, 711, 371, 615, 396, 152, 896, 208, 892, 695, 128, 129, 145, 669,
  831, 693, 987, 346, 173, 567, 291, 730, 868, 744, 911, 487, 504, 650, 603, 593, 628, 364, 384, 537,
  206, 983, 594, 595, 867, 815, 495, 453, 888, 251, 991, 360, 854, 154, 805, 839, 894, 725, 193, 681,
  774, 869, 439, 959, 644, 133, 605, 929, 234, 829, 988, 938, 773, 187, 480, 962, 502, 767, 387, 150,
  937, 890, 956, 780, 503, 140, 155, 430, 820, 411, 131, 864, 315, 769, 777, 252, 652, 966, 272, 418,
  406, 731, 375, 296, 737, 177, 263, 736, 169, 641, 326, 256, 511, 368, 897, 496, 259, 696, 273, 471,
  682, 474, 803, 642, 464, 965, 828, 636, 486, 449, 292, 581, 473, 475, 293, 210, 685, 626, 541, 121,
  979, 467, 440, 746, 370, 520, 424, 560, 835, 311, 561, 812, 980, 727, 445, 728, 779, 484, 286, 860,
  122, 184, 713, 307, 498, 277, 490, 629, 431, 218, 221, 902, 456, 271, 649, 722, 699, 613, 569, 344,
  402, 969, 341, 267, 676, 632, 312, 414, 159, 392, 944, 677, 674, 578, 891, 913, 223, 550, 992, 943,
  305, 597, 734, 882, 240, 757, 940, 265, 509, 606, 171, 793, 612, 740, 284, 920, 441, 434, 924, 861,
  752, 765, 237, 270, 318, 229, 775, 415, 246, 458, 708, 304, 590, 123, 432, 222, 130, 855, 665, 536,
  655, 933, 640, 459, 883, 630, 500, 168, 939, 926, 446, 807, 519, 301, 249, 658, 329, 532, 625, 195,
  963, 732, 784, 200, 383, 554, 492, 814, 690, 934, 787, 309, 978, 378, 324, 822, 488, 635, 317, 506,
  436, 514, 288, 255, 799, 254, 416, 482, 476, 947, 579, 918, 526, 405, 369, 349, 443, 875, 494, 452,
  543, 194, 278, 661, 901, 565, 921, 515, 148, 340, 694, 975, 182, 838, 172, 161, 611, 295, 523, 703,
  302, 257, 314, 308, 648, 955, 501, 936, 390, 388, 596, 849, 266, 871, 675, 836, 770, 599, 556, 331,
  942, 493, 634, 151, 310, 645, 771, 604, 181, 276, 300, 489, 856, 998, 262, 915, 587, 553, 887, 747,
]);

function decompressBzip2Sync(bytes, maxOut = MAX_CARVE_BZIP2_INFLATE) {
  if (!bytes || bytes.length < 14) return null;
  if (bytes[0] !== 0x42 || bytes[1] !== 0x5a || bytes[2] !== 0x68) return null;
  const level = bytes[3] - 0x30;
  if (level < 1 || level > 9) return null;

  const maxBlock = level * 100000;
  let bytePos = 4;
  let bitBuf = 0;
  let bitCnt = 0;

  function readBits(n) {
    let val = 0;
    let rem = n;
    while (rem > 0) {
      if (bitCnt === 0) {
        if (bytePos >= bytes.length) return -1;
        bitBuf = bytes[bytePos++];
        bitCnt = 8;
      }
      const take = rem < bitCnt ? rem : bitCnt;
      bitCnt -= take;
      val = ((val << take) | ((bitBuf >>> bitCnt) & ((1 << take) - 1))) >>> 0;
      rem -= take;
    }
    return val >>> 0;
  }

  function readBit() {
    if (bitCnt === 0) {
      if (bytePos >= bytes.length) return -1;
      bitBuf = bytes[bytePos++];
      bitCnt = 8;
    }
    bitCnt--;
    return (bitBuf >>> bitCnt) & 1;
  }

  function buildBz2Table(lengths, alphaSize) {
    let minLen = 23;
    let maxLen = 0;
    for (let i = 0; i < alphaSize; i++) {
      const l = lengths[i];
      if (l < 1 || l > 20) return null;
      if (l < minLen) minLen = l;
      if (l > maxLen) maxLen = l;
    }
    const perm = new Uint16Array(alphaSize);
    let pp = 0;
    for (let l = minLen; l <= maxLen; l++) {
      for (let s = 0; s < alphaSize; s++) {
        if (lengths[s] === l) perm[pp++] = s;
      }
    }
    const base = new Int32Array(23);
    const limit = new Int32Array(23);
    for (let i = 0; i < alphaSize; i++) base[lengths[i] + 1]++;
    for (let i = 1; i < 23; i++) base[i] += base[i - 1];
    let vec = 0;
    for (let i = minLen; i <= maxLen; i++) {
      vec += base[i + 1] - base[i];
      limit[i] = vec - 1;
      vec <<= 1;
    }
    for (let i = minLen + 1; i <= maxLen; i++) {
      base[i] = ((limit[i - 1] + 1) << 1) - base[i];
    }
    return { perm, base, limit, minLen, maxLen };
  }

  const outChunks = [];
  let totalOut = 0;
  let combinedCrc = 0;

  while (true) {
    const hi24 = readBits(24);
    const lo24 = readBits(24);
    if (hi24 < 0 || lo24 < 0) return null;

    if (hi24 === 0x177245 && lo24 === 0x385090) {
      const storedCrc = readBits(32);
      if (storedCrc < 0 || (storedCrc >>> 0) !== (combinedCrc >>> 0)) return null;
      return { data: concatByteArrays(outChunks), bytesConsumed: bytePos };
    }

    if (hi24 !== 0x314159 || lo24 !== 0x265359) return null;

    const storedBlockCrc = readBits(32);
    const randomized = readBit();
    const origPtr = readBits(24);
    if (storedBlockCrc < 0 || randomized < 0 || origPtr < 0 || origPtr >= maxBlock + 10) return null;

    // Symbol bitmap
    const inUse16 = readBits(16);
    if (inUse16 < 0) return null;
    const seqToUnseq = new Uint8Array(256);
    let nInUse = 0;
    for (let i = 0; i < 16; i++) {
      if ((inUse16 & (1 << (15 - i))) !== 0) {
        const sub = readBits(16);
        if (sub < 0) return null;
        for (let j = 0; j < 16; j++) {
          if ((sub & (1 << (15 - j))) !== 0) {
            seqToUnseq[nInUse++] = i * 16 + j;
          }
        }
      }
    }
    if (nInUse === 0) return null;
    const alphaSize = nInUse + 2;
    const eob = nInUse + 1;

    const nGroups = readBits(3);
    const nSelectors = readBits(15);
    if (nGroups < 2 || nGroups > 6 || nSelectors < 1 || nSelectors > 18002) return null;

    // Selector MTF
    const selMtf = new Uint8Array(nSelectors);
    for (let i = 0; i < nSelectors; i++) {
      let j = 0;
      while (true) {
        const b = readBit();
        if (b < 0) return null;
        if (b === 0) break;
        j++;
        if (j >= nGroups) return null;
      }
      selMtf[i] = j;
    }
    const pos = new Uint8Array(nGroups);
    for (let i = 0; i < nGroups; i++) pos[i] = i;
    const selectors = new Uint8Array(nSelectors);
    for (let i = 0; i < nSelectors; i++) {
      let v = selMtf[i];
      const tmp = pos[v];
      while (v > 0) {
        pos[v] = pos[v - 1];
        v--;
      }
      pos[0] = tmp;
      selectors[i] = tmp;
    }

    // Huffman tables
    const tables = new Array(nGroups);
    const lenTmp = new Uint8Array(alphaSize);
    for (let t = 0; t < nGroups; t++) {
      let curr = readBits(5);
      if (curr < 0) return null;
      for (let i = 0; i < alphaSize; i++) {
        while (true) {
          if (curr < 1 || curr > 20) return null;
          const b = readBit();
          if (b < 0) return null;
          if (b === 0) break;
          const b2 = readBit();
          if (b2 < 0) return null;
          curr += b2 === 0 ? 1 : -1;
        }
        lenTmp[i] = curr;
      }
      const tbl = buildBz2Table(lenTmp, alphaSize);
      if (!tbl) return null;
      tables[t] = tbl;
    }

    // Decode MTF + RUNA/RUNB into BWT array
    const mtf = new Uint8Array(nInUse);
    for (let i = 0; i < nInUse; i++) mtf[i] = i;
    const cftab = new Uint32Array(257);
    const tt = new Uint32Array(maxBlock);
    let nblock = 0;

    let groupNo = -1;
    let groupPos = 0;
    let curTbl = null;

    function nextSym() {
      if (groupPos === 0) {
        groupNo++;
        if (groupNo >= nSelectors) return -1;
        curTbl = tables[selectors[groupNo]];
        groupPos = 50;
      }
      groupPos--;
      let zn = curTbl.minLen;
      let zvec = readBits(zn);
      if (zvec < 0) return -1;
      while (zvec > curTbl.limit[zn]) {
        zn++;
        if (zn > curTbl.maxLen) return -1;
        const b = readBit();
        if (b < 0) return -1;
        zvec = (zvec << 1) | b;
      }
      const idx = zvec - curTbl.base[zn];
      if (idx < 0 || idx >= alphaSize) return -1;
      return curTbl.perm[idx];
    }

    let sym = nextSym();
    while (sym !== eob) {
      if (sym < 0) return null;
      if (sym === 0 || sym === 1) {
        let run = 0;
        let power = 1;
        while (sym === 0 || sym === 1) {
          run += (sym + 1) * power;
          power <<= 1;
          if (run > maxBlock) return null;
          sym = nextSym();
          if (sym < 0) return null;
        }
        const ch = seqToUnseq[mtf[0]];
        if (nblock + run > maxBlock) return null;
        cftab[ch + 1] += run;
        for (let k = 0; k < run; k++) tt[nblock++] = ch;
      } else {
        const idx = sym - 1;
        if (idx >= nInUse) return null;
        const tmp = mtf[idx];
        for (let k = idx; k > 0; k--) mtf[k] = mtf[k - 1];
        mtf[0] = tmp;
        const ch = seqToUnseq[tmp];
        if (nblock >= maxBlock) return null;
        cftab[ch + 1]++;
        tt[nblock++] = ch;
        sym = nextSym();
      }
    }

    if (origPtr >= nblock) return null;

    // Inverse BWT transform
    for (let i = 1; i <= 256; i++) cftab[i] += cftab[i - 1];
    for (let i = 0; i < nblock; i++) {
      const ch = tt[i] & 0xff;
      tt[cftab[ch]++] |= (i << 8) >>> 0;
    }

    // RLE1 decoding + BZip2 CRC-32
    let tPos = tt[origPtr] >>> 8;
    let outBuf = new Uint8Array(Math.min(maxOut - totalOut, Math.max(256, nblock + 64)));
    let outLen = 0;
    let blockCrc = 0xffffffff;
    let prevCh = -1;
    let runCount = 0;
    let rNToGo = 0;
    let rTPos = 0;

    function emitByte(b) {
      if (totalOut + outLen >= maxOut) return false;
      if (outLen >= outBuf.length) {
        const nextCap = Math.min(maxOut - totalOut, outBuf.length * 2);
        if (nextCap <= outLen) return false;
        const next = new Uint8Array(nextCap);
        next.set(outBuf.subarray(0, outLen));
        outBuf = next;
      }
      outBuf[outLen++] = b;
      blockCrc = (((blockCrc << 8) >>> 0) ^ BZ2_CRC_TABLE[((blockCrc >>> 24) ^ b) & 0xff]) >>> 0;
      return true;
    }

    let left = nblock;
    while (left > 0) {
      let ch = tt[tPos] & 0xff;
      tPos = tt[tPos] >>> 8;
      left--;
      if (randomized) {
        if (rNToGo === 0) {
          rNToGo = BZ2_RNUMS[rTPos];
          rTPos = (rTPos + 1) & 511;
        }
        rNToGo--;
        if (rNToGo === 1) ch ^= 1;
      }
      if (runCount === 4) {
        for (let k = 0; k < ch; k++) {
          if (!emitByte(prevCh)) return null;
        }
        runCount = 0;
        prevCh = -1;
      } else {
        if (!emitByte(ch)) return null;
        if (ch === prevCh) {
          runCount++;
        } else {
          prevCh = ch;
          runCount = 1;
        }
      }
    }

    blockCrc = (blockCrc ^ 0xffffffff) >>> 0;
    if (blockCrc !== (storedBlockCrc >>> 0)) return null;
    combinedCrc = ((((combinedCrc << 1) | (combinedCrc >>> 31)) >>> 0) ^ blockCrc) >>> 0;
    outChunks.push(outBuf.subarray(0, outLen));
    totalOut += outLen;
  }
}

function hasBzip2BlockMagic(buf, pos) {
  if (pos + 10 > buf.length) return false;
  if (buf[pos] !== 0x42 || buf[pos + 1] !== 0x5a || buf[pos + 2] !== 0x68) return false;
  if (buf[pos + 3] < 0x31 || buf[pos + 3] > 0x39) return false;
  // Block header "1AY&SY" or empty-stream EOS magic
  const isBlock =
    buf[pos + 4] === 0x31 &&
    buf[pos + 5] === 0x41 &&
    buf[pos + 6] === 0x59 &&
    buf[pos + 7] === 0x26 &&
    buf[pos + 8] === 0x53 &&
    buf[pos + 9] === 0x59;
  const isEos =
    buf[pos + 4] === 0x17 &&
    buf[pos + 5] === 0x72 &&
    buf[pos + 6] === 0x45 &&
    buf[pos + 7] === 0x38 &&
    buf[pos + 8] === 0x50 &&
    buf[pos + 9] === 0x90;
  return isBlock || isEos;
}

function normalizeCodecOutput(res) {
  if (!res) return null;
  if (res instanceof Uint8Array) {
    return res.length > 0 ? { data: res, bytesConsumed: null } : null;
  }
  if (ArrayBuffer.isView(res)) {
    const view = new Uint8Array(res.buffer, res.byteOffset, res.byteLength);
    return view.length > 0 ? { data: view, bytesConsumed: null } : null;
  }
  if (typeof res === "object" && res.data) {
    const view = toUint8View(res.data);
    if (!view || view.length === 0) return null;
    const consumed = Number.isInteger(res.bytesConsumed) && res.bytesConsumed > 0 ? res.bytesConsumed : null;
    return { data: view, bytesConsumed: consumed };
  }
  return null;
}

function tryDecompressBzip2At(buf, pos, codecs) {
  if (pos + 14 > buf.length) return null;
  if (buf[pos] !== 0x42 || buf[pos + 1] !== 0x5a || buf[pos + 2] !== 0x68) return null;
  if (buf[pos + 3] < 0x31 || buf[pos + 3] > 0x39) return null;

  const slice = buf.subarray(pos);
  if (codecs && typeof codecs.bzip2Decode === "function") {
    try {
      const ext = normalizeCodecOutput(codecs.bzip2Decode(slice));
      if (ext && ext.data.length <= MAX_CARVE_BZIP2_INFLATE) return ext;
    } catch {
      // Fall back to built-in pure-JS bzip2 decoder
    }
  }
  const builtIn = decompressBzip2Sync(slice, MAX_CARVE_BZIP2_INFLATE);
  if (builtIn && builtIn.data.length > 0) return builtIn;
  return null;
}

function hasValidLzmaAloneHeader(buf, pos) {
  if (pos + 14 > buf.length) return false;
  if (buf[pos] !== 0x5d || buf[pos + 1] !== 0x00 || buf[pos + 2] !== 0x00) return false;
  const dictSize = readU32Le(buf, pos + 1);
  if (dictSize < 4096 || dictSize > 64 * 1024 * 1024) return false;

  const lo = readU32Le(buf, pos + 5);
  const hi = readU32Le(buf, pos + 9);
  const isUnknownSize = lo === 0xffffffff && hi === 0xffffffff;
  if (!isUnknownSize) {
    if (hi !== 0 || lo === 0 || lo > MAX_CARVE_LZMA_INFLATE) return false;
  }
  return true;
}

function tryDecompressLzmaAt(buf, pos, codecs) {
  if (!hasValidLzmaAloneHeader(buf, pos)) return null;
  const slice = buf.subarray(pos);

  if (codecs && typeof codecs.lzmaDecode === "function") {
    try {
      const ext = normalizeCodecOutput(codecs.lzmaDecode(slice));
      if (ext && ext.data.length <= MAX_CARVE_LZMA_INFLATE) {
        const consumed = ext.bytesConsumed ? Math.min(ext.bytesConsumed, slice.length) : slice.length;
        return { consumed: Math.max(14, consumed), inflated: ext.data, decompressed: true };
      }
    } catch {
      return null;
    }
    return null;
  }

  // Without an external LZMA decoder hook, still accurately recognize and carve strict
  // LZMA-alone signatures (range coder leading byte must be 0x00).
  if (slice.length >= 18 && slice[13] === 0x00) {
    return { consumed: slice.length, inflated: null, decompressed: false };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Embedded Format Carvers (PNG / ZIP / JPEG / BMP)
// ---------------------------------------------------------------------------

function extractPngAt(buf, start) {
  if (start + 20 > buf.length || !bytesStartWith(buf, start, PNG_SIGNATURE)) return null;
  let pos = start + 8;
  let iendEnd = -1;
  while (pos + 12 <= buf.length) {
    const len = readU32Be(buf, pos);
    const next = pos + 12 + len;
    if (next > buf.length || next < pos + 12) break;
    const isIend = isIendTypeBytes(buf.subarray(pos + 4, pos + 8));
    pos = next;
    if (isIend) {
      iendEnd = pos;
      break;
    }
  }
  if (iendEnd < 0) return null;
  const slice = buf.slice(start, iendEnd);
  try {
    const parsed = PngDocument.fromBytes(slice);
    const ihdr = parsed.parseIhdr();
    if (!ihdr || ihdr.width === 0 || ihdr.height === 0) return null;
    return { png: slice, end: iendEnd };
  } catch {
    return null;
  }
}

function extractFirstPng(buf) {
  if (!buf || buf.length < 20) return null;
  let cursor = 0;
  while (cursor + 20 <= buf.length) {
    const pos = findSequence(buf, PNG_SIGNATURE, cursor);
    if (pos < 0) return null;
    const hit = extractPngAt(buf, pos);
    if (hit) return hit.png;
    cursor = pos + 8;
  }
  return null;
}

function describePngBytes(png) {
  try {
    const doc = PngDocument.fromBytes(png);
    const ihdr = doc.parseIhdr();
    if (ihdr) {
      const ct = getColorTypeInfo(ihdr.colorType);
      const ctLabel = ct ? ct.labelEn : `CT${ihdr.colorType}`;
      return `PNG ${ihdr.width}x${ihdr.height} (${ctLabel} ${ihdr.bitDepth}b, ${png.length} bytes)`;
    }
  } catch {
    // fallback below
  }
  return `PNG (${png.length} bytes)`;
}

const ZIP_LFH_SIG = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const ZIP_EOCD_SIG = new Uint8Array([0x50, 0x4b, 0x05, 0x06]);

function tryCarveZipAt(buf, pos) {
  if (pos + 30 > buf.length || !bytesStartWith(buf, pos, ZIP_LFH_SIG)) return null;
  const method = readU16Le(buf, pos + 8);
  if (method !== 0 && method !== 8) return null;
  const nameLen = readU16Le(buf, pos + 26);
  if (nameLen === 0 || nameLen > 256 || pos + 30 + nameLen > buf.length) return null;
  const nameBytes = buf.subarray(pos + 30, pos + 30 + nameLen);
  const name = decodeUtf8Strict(nameBytes);
  if (!name) return null;
  for (const ch of name) {
    const cp = ch.codePointAt(0);
    if (isControlChar(cp)) return null;
  }

  let end = buf.length;
  const eocdPos = findSequence(buf, ZIP_EOCD_SIG, pos + 30);
  if (eocdPos >= 0 && eocdPos + 22 <= buf.length) {
    const commentLen = readU16Le(buf, eocdPos + 20);
    end = Math.min(buf.length, eocdPos + 22 + commentLen);
  }
  return { end, filename: name };
}

function tryCarveJpegAt(buf, pos) {
  if (pos + 16 > buf.length || buf[pos] !== 0xff || buf[pos + 1] !== 0xd8 || buf[pos + 2] !== 0xff) {
    return null;
  }
  const marker = buf[pos + 3];
  const validMarker =
    (marker >= 0xe0 && marker <= 0xef) ||
    marker === 0xdb ||
    marker === 0xc0 ||
    marker === 0xc4 ||
    marker === 0xfe;
  if (!validMarker) return null;

  for (let i = pos + 4; i + 1 < buf.length; i++) {
    if (buf[i] === 0xff && buf[i + 1] === 0xd9) {
      const end = i + 2;
      return end - pos >= 16 ? end : null;
    }
  }
  return null;
}

function tryDecodeUncompressedBmpToPng(bmpBytes, width, height, topDown, bpp, pixelOffset) {
  if (bpp !== 24 && bpp !== 32) return null;
  if (width * height > 4_000_000) return null;
  const rowStride = Math.floor((width * bpp + 31) / 32) * 4;
  if (pixelOffset + rowStride * height > bmpBytes.length) return null;

  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let rowIdx = 0; rowIdx < height; rowIdx++) {
    const srcY = topDown ? rowIdx : height - 1 - rowIdx;
    const srcRow = pixelOffset + srcY * rowStride;
    const dstRow = rowIdx * width * 4;
    if (bpp === 24) {
      for (let x = 0; x < width; x++) {
        const s = srcRow + x * 3;
        const d = dstRow + x * 4;
        rgba[d] = bmpBytes[s + 2];
        rgba[d + 1] = bmpBytes[s + 1];
        rgba[d + 2] = bmpBytes[s];
        rgba[d + 3] = 255;
      }
    } else {
      for (let x = 0; x < width; x++) {
        const s = srcRow + x * 4;
        const d = dstRow + x * 4;
        rgba[d] = bmpBytes[s + 2];
        rgba[d + 1] = bmpBytes[s + 1];
        rgba[d + 2] = bmpBytes[s];
        rgba[d + 3] = bmpBytes[s + 3] || 255;
      }
    }
  }
  try {
    return buildPngDocumentFromRgba({ width, height, data: rgba }, { level: 4 }).toBytes();
  } catch {
    return null;
  }
}

function tryCarveBmpAt(buf, pos) {
  if (pos + 54 > buf.length || buf[pos] !== 0x42 || buf[pos + 1] !== 0x4d) return null;
  const fileSize = readU32Le(buf, pos + 2);
  if (fileSize < 54 || pos + fileSize > buf.length) return null;
  const reserved = readU32Le(buf, pos + 6);
  if (reserved !== 0) return null;
  const pixelOffset = readU32Le(buf, pos + 10);
  if (pixelOffset < 54 || pixelOffset >= fileSize) return null;

  const dibSize = readU32Le(buf, pos + 14);
  if (dibSize !== 40 && dibSize !== 52 && dibSize !== 56 && dibSize !== 108 && dibSize !== 124) {
    return null;
  }
  if (14 + dibSize > pixelOffset) return null;

  const rawW = readI32Le(buf, pos + 18);
  const rawH = readI32Le(buf, pos + 22);
  if (rawW <= 0 || rawW > MAX_CANDIDATE_DIM || rawH === 0) return null;
  const width = rawW;
  const topDown = rawH < 0;
  const height = Math.abs(rawH);
  if (height > MAX_CANDIDATE_DIM || width * height > MAX_CANDIDATE_PIXELS) return null;

  const planes = readU16Le(buf, pos + 26);
  if (planes !== 1) return null;
  const bpp = readU16Le(buf, pos + 28);
  if (bpp !== 1 && bpp !== 4 && bpp !== 8 && bpp !== 16 && bpp !== 24 && bpp !== 32) return null;
  const compression = readU32Le(buf, pos + 30);
  if (compression > 6) return null;

  if (compression === 0) {
    const rowStride = Math.floor((width * bpp + 31) / 32) * 4;
    if (pixelOffset + rowStride * height > fileSize) return null;
  }

  const bmpBytes = buf.slice(pos, pos + fileSize);
  const openablePng =
    compression === 0 ? tryDecodeUncompressedBmpToPng(bmpBytes, width, height, topDown, bpp, pixelOffset) : null;

  return {
    end: pos + fileSize,
    width,
    height,
    bpp,
    data: bmpBytes,
    openablePng,
  };
}

// ---------------------------------------------------------------------------
// Hidden PNG Scanline Reconstruction from Inner Zlib Stream
// ---------------------------------------------------------------------------

function expectedRawLenFor(ihdr) {
  if (!ihdr || ihdr.width === 0 || ihdr.height === 0 || !isValidBitDepth(ihdr.colorType, ihdr.bitDepth)) {
    return null;
  }
  if (!isInterlaced(ihdr)) {
    const stride = scanlineByteLen(ihdr, ihdr.width) + 1;
    return ihdr.height * stride;
  }
  let sum = 0;
  for (let pass = 0; pass < 7; pass++) {
    if (ihdr.width <= ADAM7_X_START[pass] || ihdr.height <= ADAM7_Y_START[pass]) continue;
    const passW = Math.ceil((ihdr.width - ADAM7_X_START[pass]) / ADAM7_X_STEP[pass]);
    const passH = Math.ceil((ihdr.height - ADAM7_Y_START[pass]) / ADAM7_Y_STEP[pass]);
    const stride = scanlineByteLen(ihdr, passW) + 1;
    sum += passH * stride;
  }
  return sum;
}

function allValidFilterRows(raw, stride, rows) {
  for (let y = 0; y < rows; y++) {
    const off = y * stride;
    if (off >= raw.length || raw[off] > 4) return false;
  }
  return true;
}

function unfilterRowSimple(filter, raw, srcOff, len, prev, dst, bpp) {
  switch (filter) {
    case 0:
      for (let i = 0; i < len; i++) dst[i] = raw[srcOff + i];
      break;
    case 1:
      for (let i = 0; i < len; i++) {
        dst[i] = (raw[srcOff + i] + (i >= bpp ? dst[i - bpp] : 0)) & 0xff;
      }
      break;
    case 2:
      for (let i = 0; i < len; i++) {
        dst[i] = (raw[srcOff + i] + prev[i]) & 0xff;
      }
      break;
    case 3:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? dst[i - bpp] : 0;
        dst[i] = (raw[srcOff + i] + ((left + prev[i]) >>> 1)) & 0xff;
      }
      break;
    case 4:
      for (let i = 0; i < len; i++) {
        const left = i >= bpp ? dst[i - bpp] : 0;
        const up = prev[i];
        const upLeft = i >= bpp ? prev[i - bpp] : 0;
        dst[i] = (raw[srcOff + i] + paethPredictor(left, up, upLeft)) & 0xff;
      }
      break;
    default:
      for (let i = 0; i < len; i++) dst[i] = raw[srcOff + i];
      break;
  }
}

function quickScanlineCoherence(raw, width, height, colorType, bitDepth) {
  const ihdr = { width, height, colorType, bitDepth, compression: 0, filter: 0, interlace: 0 };
  const rowLen = scanlineByteLen(ihdr, width);
  const stride = rowLen + 1;
  const bpp = filterBpp(ihdr);
  const h = Math.min(height, Math.floor(raw.length / stride));
  if (h === 0 || rowLen === 0) return 0;

  const sampleStepY = Math.max(1, Math.floor(h / 48));
  const sampleCols = Math.min(rowLen, 192);
  const colStep = Math.max(1, Math.floor(rowLen / Math.max(1, sampleCols)));

  let prev = new Uint8Array(rowLen);
  let curr = new Uint8Array(rowLen);
  let diffSum = 0;
  let diffCnt = 0;
  const maxRows = h * rowLen <= 4 * 1024 * 1024 ? h : Math.min(h, 64);

  for (let y = 0; y < maxRows; y++) {
    const off = y * stride;
    unfilterRowSimple(raw[off], raw, off + 1, rowLen, prev, curr, bpp);
    if (y > 0 && y % sampleStepY === 0) {
      for (let c = 0; c < rowLen; c += colStep) {
        diffSum += Math.abs(prev[c] - curr[c]);
        diffCnt++;
      }
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  const meanDiff = diffCnt > 0 ? diffSum / diffCnt : 64.0;
  const continuity = Math.max(0, Math.min(100, 100 * (1 - meanDiff / 128)));
  const aspect = Math.max(width, height) / Math.max(1, Math.min(width, height));
  const aspectFactor = aspect <= 6 ? 1.0 : aspect <= 12 ? 0.85 : 0.5;
  return continuity * aspectFactor;
}

function buildPngBytesFromIdat(templateDoc, ihdr, zlibIdat) {
  try {
    const out = PngDocument.newEmpty();
    out.insertChunk(0, "IHDR", encodeIhdrBytes(ihdr));
    let insertIdx = 1;

    const templateIhdr = templateDoc.parseIhdr();
    if (ihdr.colorType === COLOR_TYPE.INDEXED) {
      const plte = templateDoc.firstChunk("PLTE");
      if (!plte) return null;
      out.insertChunk(insertIdx++, "PLTE", plte.data);
    }
    if (templateIhdr && templateIhdr.colorType === ihdr.colorType) {
      const trns = templateDoc.firstChunk("tRNS");
      if (trns) out.insertChunk(insertIdx++, "tRNS", trns.data);
    }

    out.insertChunk(insertIdx++, "IDAT", zlibIdat);
    out.insertChunk(insertIdx, "IEND", new Uint8Array(0));
    decodeDocument(out);
    return out.toBytes();
  } catch {
    return null;
  }
}

function reconstructPngFromRawScanlines(doc, raw, zlibBytes) {
  if (raw.length < 4) return null;

  // 1. Exact match against cover PNG's own IHDR
  const coverIhdr = doc.parseIhdr();
  if (coverIhdr && expectedRawLenFor(coverIhdr) === raw.length) {
    const filtersOk = isInterlaced(coverIhdr)
      ? raw[0] <= 4
      : allValidFilterRows(raw, scanlineByteLen(coverIhdr, coverIhdr.width) + 1, coverIhdr.height);
    if (filtersOk) {
      const png = buildPngBytesFromIdat(doc, coverIhdr, zlibBytes);
      if (png) return { png, ihdr: coverIhdr };
    }
  }

  // 2. Fallback: exact divisor + scanline filter validation + spatial coherence ranking
  if (raw[0] > 4 || raw.length < 16) return null;

  const hasPlte = Boolean(doc.firstChunk("PLTE"));
  const modes = [];
  const pushMode = (ct, bd) => {
    if (ct === COLOR_TYPE.INDEXED && !hasPlte) return;
    if (!isValidBitDepth(ct, bd)) return;
    if (!modes.some((m) => m[0] === ct && m[1] === bd)) modes.push([ct, bd]);
  };
  if (coverIhdr) pushMode(coverIhdr.colorType, coverIhdr.bitDepth);
  pushMode(COLOR_TYPE.RGB, 8);
  pushMode(COLOR_TYPE.RGBA, 8);
  pushMode(COLOR_TYPE.GRAYSCALE, 8);
  pushMode(COLOR_TYPE.GRAYSCALE_ALPHA, 8);
  pushMode(COLOR_TYPE.INDEXED, 8);

  const totalLen = raw.length;
  const maxH = Math.min(MAX_CANDIDATE_DIM, totalLen);
  let best = null;

  for (const [ct, bd] of modes) {
    const ctInfo = getColorTypeInfo(ct);
    const bppBits = ctInfo.channels * bd;
    if (bppBits < 8 || bppBits % 8 !== 0) continue;
    const bppBytes = bppBits >>> 3;

    for (let h = 2; h <= maxH; h++) {
      if (totalLen % h !== 0) continue;
      const stride = totalLen / h;
      if (stride < 2) continue;
      const rowPayload = stride - 1;
      if (rowPayload % bppBytes !== 0) continue;
      const w = rowPayload / bppBytes;
      if (w < 2 || w > MAX_CANDIDATE_DIM || w * h > MAX_CANDIDATE_PIXELS) continue;
      if (!allValidFilterRows(raw, stride, h)) continue;

      let score = quickScanlineCoherence(raw, w, h, ct, bd);
      if (coverIhdr) {
        if (ct === coverIhdr.colorType && bd === coverIhdr.bitDepth) score += 8.0;
        if (w === coverIhdr.width || h === coverIhdr.height) score += 6.0;
      }
      const candIhdr = {
        width: w,
        height: h,
        bitDepth: bd,
        colorType: ct,
        compression: 0,
        filter: 0,
        interlace: 0,
      };
      if (!best || score > best.score) {
        best = { score, ihdr: candIhdr };
      }
    }
  }

  if (!best) return null;
  const png = buildPngBytesFromIdat(doc, best.ihdr, zlibBytes);
  return png ? { png, ihdr: best.ihdr } : null;
}

// ---------------------------------------------------------------------------
// Stride-1..8 Scanner
// ---------------------------------------------------------------------------

function scanStrideHits(data) {
  const hits = [];
  const seen = new Set();

  for (let stride = 1; stride <= 8; stride++) {
    for (let phase = 0; phase < stride; phase++) {
      let run = "";
      const flush = () => {
        if (run.length > 0) {
          const trimmed = run.trim();
          const isFlag = containsFlagMarker(trimmed);
          const distinct = new Set(trimmed).size;
          if ((isFlag && trimmed.length >= 6) || (trimmed.length >= 16 && distinct >= 4)) {
            const candidate = trimmed.length > 256 ? trimmed.slice(0, 256) : trimmed;
            if (!seen.has(candidate)) {
              seen.add(candidate);
              hits.push({ stride, text: candidate, isFlag });
            }
          }
          run = "";
        }
      };

      for (let idx = phase; idx < data.length; idx += stride) {
        const b = data[idx];
        if (b >= 0x20 && b <= 0x7e) {
          run += String.fromCharCode(b);
        } else {
          flush();
        }
      }
      flush();
    }
  }

  hits.sort((a, b) => {
    if (a.isFlag !== b.isFlag) return a.isFlag ? -1 : 1;
    if (a.stride !== b.stride) return a.stride - b.stride;
    return b.text.length - a.text.length;
  });

  return hits.slice(0, MAX_STRIDE_HITS).map(({ stride, text }) => ({ stride, text }));
}

function extractLeadingPrintableRun(slice, stride) {
  let out = "";
  for (let idx = 0; idx < slice.length && out.length < 160; idx += stride) {
    const b = slice[idx];
    if (b >= 0x20 && b <= 0x7e) {
      out += String.fromCharCode(b);
    } else {
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Shared Binary Stream Carver (Recursive for Unused IDAT / IEND / Trailing)
// ---------------------------------------------------------------------------

function carveKnownFormatsInBuffer(doc, buf, sourcePrefixZh, sourcePrefixEn, opts, artifacts, depth = 0) {
  const codecs = opts && opts.codecs ? opts.codecs : null;
  const claimed = [];

  // 1. Embedded PNG images
  let cursor = 0;
  while (cursor + 20 <= buf.length) {
    const pos = findSequence(buf, PNG_SIGNATURE, cursor);
    if (pos < 0) break;
    const hit = extractPngAt(buf, pos);
    if (hit) {
      artifacts.push({
        kind: CARVED_KIND.pngImage,
        sourceZh: `${sourcePrefixZh} @${pos}`,
        sourceEn: `${sourcePrefixEn} @${pos}`,
        offset: pos,
        byteLen: hit.png.length,
        preview: describePngBytes(hit.png),
        data: hit.png,
        openablePng: hit.png,
      });
      claimed.push([pos, hit.end]);
      cursor = hit.end;
    } else {
      cursor = pos + 8;
    }
  }

  // 2. BZip2 archives (`BZh1..9`)
  for (let pos = 0; pos + 10 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    if (buf[pos] === 0x42 && buf[pos + 1] === 0x5a && buf[pos + 2] === 0x68 && buf[pos + 3] >= 0x31 && buf[pos + 3] <= 0x39) {
      const hasMagic = hasBzip2BlockMagic(buf, pos);
      const decomp = tryDecompressBzip2At(buf, pos, codecs);
      if (decomp || hasMagic) {
        const end = decomp && decomp.bytesConsumed ? Math.min(buf.length, pos + decomp.bytesConsumed) : buf.length;
        const streamData = buf.slice(pos, end);
        let preview;
        let openablePng = null;
        let decompressedData = null;
        if (decomp) {
          decompressedData = decomp.data;
          openablePng = extractFirstPng(decomp.data);
          preview = openablePng
            ? `BZip2 -> ${describePngBytes(openablePng)}`
            : `BZip2 (${streamData.length}B -> ${decomp.data.length}B): ${makeTextOrHexPreview(decomp.data, 120)}`;
        } else {
          preview = `BZip2 stream (${streamData.length} bytes, decompression failed)`;
        }
        artifacts.push({
          kind: CARVED_KIND.bzip2Archive,
          sourceZh: `${sourcePrefixZh} @${pos} (BZip2)`,
          sourceEn: `${sourcePrefixEn} @${pos} (BZip2)`,
          offset: pos,
          byteLen: streamData.length,
          preview,
          data: streamData,
          decompressedData,
          openablePng,
        });
        claimed.push([pos, end]);
        pos = end - 1;
      }
    }
  }

  // 3. LZMA-alone archives (`5D 00 00`)
  for (let pos = 0; pos + 14 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    if (buf[pos] === 0x5d && buf[pos + 1] === 0x00 && buf[pos + 2] === 0x00) {
      const res = tryDecompressLzmaAt(buf, pos, codecs);
      if (res) {
        const end = Math.min(buf.length, pos + res.consumed);
        const streamData = buf.slice(pos, end);
        let openablePng = null;
        let preview;
        if (res.decompressed && res.inflated) {
          openablePng = extractFirstPng(res.inflated);
          preview = openablePng
            ? `LZMA -> ${describePngBytes(openablePng)}`
            : makeTextOrHexPreview(res.inflated, 160);
        } else {
          preview = `LZMA stream (${streamData.length} bytes, codec hook available for decompression)`;
        }
        artifacts.push({
          kind: CARVED_KIND.lzmaArchive,
          sourceZh: `${sourcePrefixZh} @${pos} (LZMA)`,
          sourceEn: `${sourcePrefixEn} @${pos} (LZMA)`,
          offset: pos,
          byteLen: streamData.length,
          preview,
          data: streamData,
          decompressedData: res.inflated || null,
          openablePng,
        });
        claimed.push([pos, end]);
        pos = end - 1;
      }
    }
  }

  // 4. GZIP archives (`1F 8B 08`)
  for (let pos = 0; pos + 18 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    if (buf[pos] === 0x1f && buf[pos + 1] === 0x8b && buf[pos + 2] === 0x08) {
      const gz = tryCarveGzipAt(buf, pos);
      if (gz) {
        const innerPng = extractFirstPng(gz.inflated);
        const namePart = gz.filename ? `[${gz.filename}] ` : "";
        const preview = innerPng
          ? `GZIP ${namePart}-> ${describePngBytes(innerPng)}`
          : `GZIP ${namePart}(${gz.inflated.length}B): ${makeTextOrHexPreview(gz.inflated, 120)}`;
        const end = pos + gz.consumed;
        artifacts.push({
          kind: CARVED_KIND.gzipArchive,
          sourceZh: `${sourcePrefixZh} @${pos} (GZIP)`,
          sourceEn: `${sourcePrefixEn} @${pos} (GZIP)`,
          offset: pos,
          byteLen: gz.consumed,
          preview,
          data: buf.slice(pos, end),
          decompressedData: gz.inflated,
          openablePng: innerPng,
        });
        claimed.push([pos, end]);
        pos = end - 1;
      }
    }
  }

  // 5. ZIP archives (`PK\x03\x04`)
  for (let pos = 0; pos + 30 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    if (bytesStartWith(buf, pos, ZIP_LFH_SIG)) {
      const zip = tryCarveZipAt(buf, pos);
      if (zip) {
        const slice = buf.slice(pos, zip.end);
        artifacts.push({
          kind: CARVED_KIND.zipArchive,
          sourceZh: `${sourcePrefixZh} @${pos} (ZIP)`,
          sourceEn: `${sourcePrefixEn} @${pos} (ZIP)`,
          offset: pos,
          byteLen: slice.length,
          preview: `ZIP archive entry: ${zip.filename} (${slice.length} bytes)`,
          data: slice,
          openablePng: null,
        });
        claimed.push([pos, zip.end]);
        pos = zip.end - 1;
      }
    }
  }

  // 6. JPEG images (`FF D8 FF`)
  for (let pos = 0; pos + 16 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    if (buf[pos] === 0xff && buf[pos + 1] === 0xd8 && buf[pos + 2] === 0xff) {
      const end = tryCarveJpegAt(buf, pos);
      if (end !== null) {
        const slice = buf.slice(pos, end);
        artifacts.push({
          kind: CARVED_KIND.jpegImage,
          sourceZh: `${sourcePrefixZh} @${pos} (JPEG)`,
          sourceEn: `${sourcePrefixEn} @${pos} (JPEG)`,
          offset: pos,
          byteLen: slice.length,
          preview: `JPEG image (${slice.length} bytes)`,
          data: slice,
          openablePng: null,
        });
        claimed.push([pos, end]);
        pos = end - 1;
      }
    }
  }

  // 7. BMP images (`BM`)
  for (let pos = 0; pos + 54 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    if (buf[pos] === 0x42 && buf[pos + 1] === 0x4d) {
      const bmp = tryCarveBmpAt(buf, pos);
      if (bmp) {
        artifacts.push({
          kind: CARVED_KIND.bmpImage,
          sourceZh: `${sourcePrefixZh} @${pos} (BMP)`,
          sourceEn: `${sourcePrefixEn} @${pos} (BMP)`,
          offset: pos,
          byteLen: bmp.data.length,
          preview: `BMP ${bmp.width}x${bmp.height} (${bmp.bpp}-bit, ${bmp.data.length} bytes)`,
          data: bmp.data,
          openablePng: bmp.openablePng,
        });
        claimed.push([pos, bmp.end]);
        pos = bmp.end - 1;
      }
    }
  }

  // 8. Inner RFC 1950 Zlib streams + hidden PNG scanline recovery
  for (let pos = 0; pos + 6 <= buf.length; pos++) {
    if (rangeOverlapsAny(claimed, pos)) continue;
    const isCommonZlib =
      buf[pos] === 0x78 &&
      (buf[pos + 1] === 0x01 || buf[pos + 1] === 0x5e || buf[pos + 1] === 0x9c || buf[pos + 1] === 0xda);
    if (isCommonZlib || hasValidZlibHeader(buf, pos)) {
      const inf = inflateZlibExact(buf.subarray(pos), MAX_CARVE_ZLIB_INFLATE);
      if (inf && inf.data.length >= 4 && inf.bytesConsumed >= 6) {
        const end = pos + inf.bytesConsumed;
        const zlibSlice = buf.slice(pos, end);
        let openablePng = extractFirstPng(inf.data);
        let preview;
        if (openablePng) {
          preview = `Zlib -> ${describePngBytes(openablePng)}`;
        } else {
          const rebuilt = reconstructPngFromRawScanlines(doc, inf.data, zlibSlice);
          if (rebuilt) {
            openablePng = rebuilt.png;
            const ctInfo = getColorTypeInfo(rebuilt.ihdr.colorType);
            const ctLabel = ctInfo ? ctInfo.labelEn : `CT${rebuilt.ihdr.colorType}`;
            preview = `Recovered hidden PNG ${rebuilt.ihdr.width}x${rebuilt.ihdr.height} (${ctLabel} ${rebuilt.ihdr.bitDepth}b, ${inf.data.length}B scanlines)`;
          } else {
            preview = `Zlib (${inf.bytesConsumed}B -> ${inf.data.length}B): ${makeTextOrHexPreview(inf.data, 120)}`;
          }
        }
        artifacts.push({
          kind: CARVED_KIND.zlibStream,
          sourceZh: `${sourcePrefixZh} @${pos} (Zlib)`,
          sourceEn: `${sourcePrefixEn} @${pos} (Zlib)`,
          offset: pos,
          byteLen: inf.bytesConsumed,
          preview,
          data: zlibSlice,
          decompressedData: inf.data,
          openablePng,
        });
        claimed.push([pos, end]);

        // Recursively probe decompressed zlib data (up to depth 1) for nested archives if no PNG yet
        if (!openablePng && depth < 1 && inf.data.length >= 14) {
          carveKnownFormatsInBuffer(
            doc,
            inf.data,
            `${sourcePrefixZh} 解压层`,
            `${sourcePrefixEn} inflated`,
            opts,
            artifacts,
            depth + 1
          );
        }

        pos = end - 1;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 1. Unused IDAT Post-Zlib & Non-Empty IEND / Trailing Carver
// ---------------------------------------------------------------------------

/**
 * Inspects concatenated `IDAT` chunks for hidden post-zlib bytes beyond `StreamEnd`,
 * inspects non-empty `IEND` chunk payloads (including 2B/4B big-endian file-offset hints),
 * and probes post-IEND trailing data for stride-interleaved flags or nested archives.
 *
 * @param {PngDocument} doc
 * @param {{ codecs?: { bzip2Decode?: Function, lzmaDecode?: Function } }} [opts]
 */
export function scanIdatUnusedAndIend(doc, opts = {}) {
  const report = {
    unusedBytesLen: 0,
    firstUnusedIdatIndex: null,
    iendPayloadLen: 0,
    iendOffsetHint: null,
    iendOffsetPreview: null,
    trailingBytesLen: doc && doc.trailingData ? doc.trailingData.length : 0,
    strideHits: [],
    artifacts: [],
  };
  if (!doc || !Array.isArray(doc.chunks)) return report;

  // 1. Collect IDAT chunks (case-insensitive) and track per-chunk byte spans
  const idatSlices = [];
  const idatRanges = [];
  let totalIdatLen = 0;
  let idatOrd = 0;
  for (const chunk of doc.chunks) {
    if (isIdatTypeBytes(chunk.typeBytes)) {
      const start = totalIdatLen;
      idatSlices.push(chunk.data);
      totalIdatLen += chunk.data.length;
      idatRanges.push({ ord: idatOrd, start, end: totalIdatLen });
      idatOrd++;
    }
  }
  const allIdat = concatByteArrays(idatSlices);

  // 2. Decompress primary zlib stream to isolate unused trailing IDAT bytes
  const hasCgbi = Boolean(doc.firstChunk("CgBI"));
  if (!hasCgbi && allIdat.length >= 6 && hasValidZlibHeader(allIdat, 0)) {
    const inf = inflatePartial(allIdat, { format: "zlib", maxBytes: MAX_MAIN_IDAT_INFLATE });
    if (!inf.truncated && !inf.limitExceeded && !inf.error && inf.adlerOk === true) {
      const consumedTotal = inf.bytesConsumed;
      if (consumedTotal < allIdat.length) {
        const unused = allIdat.subarray(consumedTotal);
        report.unusedBytesLen = unused.length;
        const firstHit = idatRanges.find((r) => r.end > consumedTotal);
        report.firstUnusedIdatIndex = firstHit ? firstHit.ord : null;

        carveKnownFormatsInBuffer(
          doc,
          unused,
          "IDAT 尾部未使用流",
          "Unused IDAT stream",
          opts,
          report.artifacts,
          0
        );

        report.strideHits = scanStrideHits(unused);

        // Fallback raw/text artifact when unused bytes exist without a structured archive/image
        if (report.artifacts.length === 0) {
          const stride1 = report.strideHits.find((h) => h.stride === 1);
          if (stride1) {
            report.artifacts.push({
              kind: CARVED_KIND.asciiText,
              sourceZh: "IDAT 尾部未使用流 (文本)",
              sourceEn: "Unused IDAT stream (ASCII)",
              offset: 0,
              byteLen: unused.length,
              preview: stride1.text,
              data: unused.slice(),
              openablePng: null,
            });
          } else {
            const firstStride = report.strideHits[0];
            const preview = firstStride
              ? `Stride-${firstStride.stride} hit: ${firstStride.text}`
              : makeTextOrHexPreview(unused, 120);
            report.artifacts.push({
              kind: CARVED_KIND.rawBinary,
              sourceZh: "IDAT 尾部未使用原始流",
              sourceEn: "Unused IDAT raw stream",
              offset: 0,
              byteLen: unused.length,
              preview,
              data: unused.slice(),
              openablePng: null,
            });
          }
        }
      }
    }
  }

  // 3. Non-empty IEND chunk payload analysis (e.g. 2-byte/4-byte big-endian offset pointer)
  const iend = doc.chunks.find((c) => isIendTypeBytes(c.typeBytes));
  if (iend && iend.data.length > 0) {
    report.iendPayloadLen = iend.data.length;

    if (iend.data.length === 2 || iend.data.length === 4) {
      const candidateOffset =
        iend.data.length === 2 ? readU16Be(iend.data, 0) : readU32Be(iend.data, 0);
      const rawFile = doc.toBytes();
      if (candidateOffset < rawFile.length) {
        report.iendOffsetHint = candidateOffset;
        const slice = rawFile.subarray(candidateOffset, Math.min(rawFile.length, candidateOffset + 256));
        const s1 = extractLeadingPrintableRun(slice, 1);
        const s2 = extractLeadingPrintableRun(slice, 2);
        const hexOff = candidateOffset.toString(16).toUpperCase().padStart(4, "0");

        if (containsFlagMarker(s1) || s1.length >= 12) {
          report.iendOffsetPreview = `@0x${hexOff} (${candidateOffset}): ${s1}`;
        } else if (containsFlagMarker(s2) || s2.length >= 8) {
          report.iendOffsetPreview = `@0x${hexOff} (${candidateOffset}) [stride=2]: ${s2}`;
        } else {
          report.iendOffsetPreview = `@0x${hexOff} (${candidateOffset}): ${makeTextOrHexPreview(slice, 80)}`;
        }
      }
    } else if (iend.data.length >= 6) {
      const innerPng = extractFirstPng(iend.data);
      let printable = 0;
      for (let i = 0; i < iend.data.length; i++) {
        if (isPrintableAsciiByte(iend.data[i])) printable++;
      }
      const kind = innerPng
        ? CARVED_KIND.pngImage
        : printable * 100 >= iend.data.length * 75
          ? CARVED_KIND.asciiText
          : CARVED_KIND.rawBinary;
      const preview = innerPng ? describePngBytes(innerPng) : makeTextOrHexPreview(iend.data, 120);
      report.artifacts.push({
        kind,
        sourceZh: "非空 IEND 块负载",
        sourceEn: "Non-empty IEND payload",
        offset: iend.originalOffset || 0,
        byteLen: iend.data.length,
        preview,
        data: iend.data.slice(),
        openablePng: innerPng,
      });

      const iendStrides = scanStrideHits(iend.data);
      for (const hit of iendStrides) {
        if (!report.strideHits.some((h) => h.text === hit.text)) {
          report.strideHits.push(hit);
        }
      }
    }
  }

  // 4. Probe post-IEND trailingData for structured nested streams & stride-interleaved flags
  if (doc.trailingData && doc.trailingData.length >= 6) {
    const trail = doc.trailingData;
    const trailArtifacts = [];
    carveKnownFormatsInBuffer(
      doc,
      trail,
      "IEND 文件尾数据",
      "Post-IEND trailing data",
      opts,
      trailArtifacts,
      0
    );
    for (const art of trailArtifacts) {
      report.artifacts.push(art);
    }

    const trailStrides = scanStrideHits(trail);
    for (const hit of trailStrides) {
      if ((hit.stride >= 2 || containsFlagMarker(hit.text)) && !report.strideHits.some((h) => h.text === hit.text)) {
        report.strideHits.push(hit);
      }
    }
  }

  return report;
}

// ---------------------------------------------------------------------------
// 2. Chunk Metadata Side-Channel Stego Scanner (IDAT lengths / CRC bytes / CRC bits)
// ---------------------------------------------------------------------------

function scoreSideChannelBytes(raw, minPrintableRatio, minLenNoFlag, requireAlnumHint) {
  if (!raw || raw.length === 0) return null;

  const noNulList = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== 0x00) noNulList.push(raw[i]);
  }
  if (noNulList.length === 0) return null;
  const trimmed = trimPaddingBytes(Uint8Array.from(noNulList));
  if (trimmed.length === 0) return null;

  const lossyCheck = decodeUtf8Lossy(trimmed);
  if (trimmed.length * 4 < raw.length && !containsFlagMarker(lossyCheck)) {
    return null;
  }

  let asciiPrintable = 0;
  let alnumCount = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const b = trimmed[i];
    if (isPrintableAsciiByte(b)) asciiPrintable++;
    if (isAsciiAlnum(b) || b === 0x7b || b === 0x7d || b === 0x5f || b === 0x2d) alnumCount++;
  }
  const asciiRatio = asciiPrintable / trimmed.length;
  const alnumRatio = alnumCount / trimmed.length;

  // 1. Valid UTF-8 path (handles multibyte CJK + ASCII flags cleanly)
  const utf8 = decodeUtf8Strict(trimmed);
  if (utf8 !== null) {
    let totalChars = 0;
    let printableChars = 0;
    let hasControl = false;
    const distinctSet = new Set();
    for (const ch of utf8) {
      totalChars++;
      distinctSet.add(ch);
      const cp = ch.codePointAt(0);
      if (isControlChar(cp)) {
        if (cp === 0x0a || cp === 0x0d || cp === 0x09) printableChars++;
        else hasControl = true;
      } else {
        printableChars++;
      }
    }
    const charRatio = totalChars > 0 ? printableChars / totalChars : 0;
    const hasFlag = containsFlagMarker(utf8);

    if (hasFlag && charRatio >= 0.75 && totalChars >= 6) {
      return { text: utf8, confidence: Math.min(1, 0.9 + 0.1 * charRatio) };
    }
    if (
      totalChars >= minLenNoFlag &&
      distinctSet.size >= 4 &&
      charRatio >= minPrintableRatio &&
      (asciiRatio >= 0.65 || (charRatio >= 0.98 && !hasControl)) &&
      (!requireAlnumHint || alnumRatio >= 0.5)
    ) {
      return { text: utf8, confidence: Math.min(0.95, 0.55 + 0.4 * charRatio) };
    }
  }

  // 2. Partial/mixed ASCII fallback
  const hasFlag = containsFlagMarker(lossyCheck);
  const distinctBytes = new Set(trimmed).size;

  if (hasFlag && asciiRatio >= 0.7) {
    let cleaned = "";
    for (let i = 0; i < trimmed.length; i++) {
      if (isPrintableAsciiByte(trimmed[i])) cleaned += String.fromCharCode(trimmed[i]);
    }
    return { text: cleaned, confidence: Math.min(0.99, 0.85 + 0.12 * asciiRatio) };
  }

  if (
    trimmed.length >= minLenNoFlag &&
    distinctBytes >= 4 &&
    asciiRatio >= minPrintableRatio &&
    (!requireAlnumHint || alnumRatio >= 0.5)
  ) {
    let cleaned = "";
    for (let i = 0; i < trimmed.length; i++) {
      cleaned += isPrintableAsciiByte(trimmed[i]) ? String.fromCharCode(trimmed[i]) : ".";
    }
    return { text: cleaned, confidence: Math.min(0.92, 0.5 + 0.4 * asciiRatio) };
  }

  return null;
}

/**
 * Scans `IDAT` chunk sequences for metadata side-channel steganography:
 * 1. `IDAT` chunk lengths encoding UTF-8/ASCII bytes
 * 2. Stored `IDAT` CRC-32 bytes (BE/LE) encoding UTF-8/ASCII text
 * 3. `IDAT` CRC validity bitstream (`OK=1/BAD=0` or inverted, MSB/LSB, bit offset `0..7`)
 */
export function scanChunkMetadataStego(doc) {
  const findings = [];
  if (!doc || !Array.isArray(doc.chunks)) return findings;

  const idats = [];
  for (let idx = 0; idx < doc.chunks.length; idx++) {
    const c = doc.chunks[idx];
    if (isIdatTypeBytes(c.typeBytes)) {
      idats.push({ chunkIndex: idx, chunk: c });
    }
  }
  if (idats.length === 0) return findings;

  // 1. IDAT chunk length sequence
  if (idats.length >= 8) {
    const smallBytes = [];
    for (let i = 0; i < idats.length; i++) {
      const len = idats[i].chunk.data.length;
      if (len >= 1 && len <= 255) smallBytes.push(len);
    }
    if (smallBytes.length >= 8 && smallBytes.length * 4 >= idats.length * 3) {
      const scored = scoreSideChannelBytes(Uint8Array.from(smallBytes), 0.75, 8, false);
      if (scored) {
        findings.push({
          kind: CHUNK_STEGO_KIND.idatLengthsAscii,
          titleZh: `IDAT 块长度序列隐藏文本（${smallBytes.length} 个 IDAT 块）`,
          titleEn: `IDAT Chunk Length Sequence (${smallBytes.length} IDAT chunks)`,
          decodedText: scored.text,
          confidence: scored.confidence,
          affectedChunks: smallBytes.length,
        });
      }
    }
  }

  // Precompute true CRC validity for every IDAT chunk
  const validity = new Array(idats.length);
  let validCount = 0;
  for (let i = 0; i < idats.length; i++) {
    const c = idats[i].chunk;
    const ok = Boolean(c.crcValid) && (c.crc >>> 0) === computeChunkCrc(c.typeBytes, c.data);
    validity[i] = ok;
    if (ok) validCount++;
  }
  const invalidCount = idats.length - validCount;

  // 2. Stored IDAT CRC-32 byte stream (BE & LE)
  if (invalidCount >= 3) {
    const badCrcs = [];
    const allCrcs = new Array(idats.length);
    for (let i = 0; i < idats.length; i++) {
      const crc = idats[i].chunk.crc >>> 0;
      allCrcs[i] = crc;
      if (!validity[i]) badCrcs.push(crc);
    }

    const packBe = (list) => {
      const out = new Uint8Array(list.length * 4);
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        out[i * 4] = (v >>> 24) & 0xff;
        out[i * 4 + 1] = (v >>> 16) & 0xff;
        out[i * 4 + 2] = (v >>> 8) & 0xff;
        out[i * 4 + 3] = v & 0xff;
      }
      return out;
    };
    const packLe = (list) => {
      const out = new Uint8Array(list.length * 4);
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        out[i * 4] = v & 0xff;
        out[i * 4 + 1] = (v >>> 8) & 0xff;
        out[i * 4 + 2] = (v >>> 16) & 0xff;
        out[i * 4 + 3] = (v >>> 24) & 0xff;
      }
      return out;
    };

    const candidates = [
      { bytes: packBe(badCrcs), count: badCrcs.length, badOnly: true, endian: "BE", labelZh: "异常 IDAT CRC 大端字节流", labelEn: "Bad IDAT CRC Big-Endian" },
      { bytes: packLe(badCrcs), count: badCrcs.length, badOnly: true, endian: "LE", labelZh: "异常 IDAT CRC 小端字节流", labelEn: "Bad IDAT CRC Little-Endian" },
    ];
    if (allCrcs.length !== badCrcs.length) {
      candidates.push(
        { bytes: packBe(allCrcs), count: allCrcs.length, badOnly: false, endian: "BE", labelZh: "全部 IDAT CRC 大端字节流", labelEn: "All IDAT CRC Big-Endian" },
        { bytes: packLe(allCrcs), count: allCrcs.length, badOnly: false, endian: "LE", labelZh: "全部 IDAT CRC 小端字节流", labelEn: "All IDAT CRC Little-Endian" }
      );
    }

    let best = null;
    for (const cand of candidates) {
      const scored = scoreSideChannelBytes(cand.bytes, 0.75, 10, false);
      if (!scored) continue;
      const flagNew = containsFlagMarker(scored.text);
      const flagOld = best ? containsFlagMarker(best.text) : false;
      if (!best || (flagNew && !flagOld) || (flagNew === flagOld && scored.confidence > best.confidence)) {
        best = { ...cand, text: scored.text, confidence: scored.confidence };
      }
    }

    if (best) {
      findings.push({
        kind: CHUNK_STEGO_KIND.idatCrcBytesAscii,
        titleZh: `${best.labelZh}（${best.count} 个块）`,
        titleEn: `${best.labelEn} (${best.count} chunks)`,
        decodedText: best.text,
        confidence: best.confidence,
        affectedChunks: best.count,
        endian: best.endian,
        badOnly: best.badOnly,
      });
    }
  }

  // 3. IDAT CRC validity bitstream (OK=1/BAD=0 or inverted, MSB/LSB, shift 0..7)
  if (validity.length >= 16 && validCount >= 4 && invalidCount >= 4) {
    let best = null;
    for (const okIsOne of [true, false]) {
      for (const msbFirst of [true, false]) {
        for (let bitOffset = 0; bitOffset < 8; bitOffset++) {
          const avail = validity.length - bitOffset;
          const byteCount = avail >>> 3;
          if (byteCount < 2) continue;

          const packed = new Uint8Array(byteCount);
          for (let b = 0; b < byteCount; b++) {
            let byte = 0;
            const base = bitOffset + b * 8;
            for (let k = 0; k < 8; k++) {
              const bit = (okIsOne ? validity[base + k] : !validity[base + k]) ? 1 : 0;
              if (msbFirst) byte = (byte << 1) | bit;
              else byte |= bit << k;
            }
            packed[b] = byte;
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
                (Math.abs(scored.confidence - best.confidence) < 0.001 && scored.text.length > best.text.length)));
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
        kind: CHUNK_STEGO_KIND.idatCrcValidityBits,
        titleZh: `IDAT CRC 有效性比特流（${pol}, ${ord}, 偏移 ${best.bitOffset}, 共 ${validity.length} 块）`,
        titleEn: `IDAT CRC Validity Bitstream (${pol}, ${ord}, shift ${best.bitOffset}, ${validity.length} chunks)`,
        decodedText: best.text,
        confidence: best.confidence,
        affectedChunks: validity.length,
        okIsOne: best.okIsOne,
        msbFirst: best.msbFirst,
        bitOffset: best.bitOffset,
      });
    }
  }

  return findings;
}

// ---------------------------------------------------------------------------
// 3. Decoded Pixel-Buffer Signature Carver
// ---------------------------------------------------------------------------

function rgbaBytesOf(img) {
  if (!img) return null;
  const raw = img.data || img.pixels;
  if (!raw) return null;
  return raw instanceof Uint8Array || raw instanceof Uint8ClampedArray ? raw : toUint8View(raw);
}

function buildPixelLayout(pixels, w, h, bgr, bottomUp, bmpPad4) {
  const rowBytes = w * 3;
  const pad = bmpPad4 ? (4 - (rowBytes % 4)) % 4 : 0;
  const stride = rowBytes + pad;
  const out = new Uint8Array(h * stride);

  for (let rowI = 0; rowI < h; rowI++) {
    const y = bottomUp ? h - 1 - rowI : rowI;
    let srcOff = y * w * 4;
    let dstOff = rowI * stride;
    if (bgr) {
      for (let x = 0; x < w; x++) {
        out[dstOff] = pixels[srcOff + 2];
        out[dstOff + 1] = pixels[srcOff + 1];
        out[dstOff + 2] = pixels[srcOff];
        srcOff += 4;
        dstOff += 3;
      }
    } else {
      for (let x = 0; x < w; x++) {
        out[dstOff] = pixels[srcOff];
        out[dstOff + 1] = pixels[srcOff + 1];
        out[dstOff + 2] = pixels[srcOff + 2];
        srcOff += 4;
        dstOff += 3;
      }
    }
  }
  return out;
}

function tryExtractFlagAt(buf, pos) {
  for (let p = 0; p < FLAG_MARKERS_LOWER.length; p++) {
    const prefix = FLAG_MARKERS_LOWER[p];
    const pLen = prefix.length;
    if (pos + pLen >= buf.length) continue;
    let matched = true;
    for (let k = 0; k < pLen; k++) {
      let b = buf[pos + k];
      if (b >= 0x41 && b <= 0x5a) b += 32;
      if (b !== prefix.charCodeAt(k)) {
        matched = false;
        break;
      }
    }
    if (!matched) continue;

    const maxEnd = Math.min(buf.length, pos + 128);
    let end = pos + pLen;
    while (end < maxEnd) {
      const b = buf[end];
      if (b === 0x7d) {
        if (end - (pos + pLen) >= 4) {
          return decodeUtf8Strict(buf.subarray(pos, end + 1));
        }
        return null;
      }
      if (b < 0x20 || b > 0x7e) return null;
      end++;
    }
    return null;
  }
  return null;
}

function makePayloadDedupKey(kind, bytes) {
  return `${kind}:${bytes.length}:${crc32(bytes).toString(16)}`;
}

function scanRawBufferForSignatures(buf, layoutZh, layoutEn, seenKeys, out, codecs) {
  const len = buf.length;
  for (let pos = 0; pos < len && out.length < MAX_PIXEL_CARVE_ARTIFACTS; pos++) {
    const b0 = buf[pos];

    if (b0 === 0x1f && pos + 18 <= len && buf[pos + 1] === 0x8b && buf[pos + 2] === 0x08) {
      const gz = tryCarveGzipAt(buf, pos);
      if (gz) {
        const gzBytes = buf.slice(pos, pos + gz.consumed);
        const key = makePayloadDedupKey(CARVED_KIND.gzipArchive, gzBytes);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          const innerPng = extractFirstPng(gz.inflated);
          const namePart = gz.filename ? `[${gz.filename}] ` : "";
          const preview = innerPng
            ? `GZIP ${namePart}-> ${describePngBytes(innerPng)}`
            : `GZIP ${namePart}(${gz.inflated.length}B): ${makeTextOrHexPreview(gz.inflated, 120)}`;
          out.push({
            kind: CARVED_KIND.gzipArchive,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: gz.consumed,
            preview,
            data: gzBytes,
            decompressedData: gz.inflated,
            openablePng: innerPng,
          });
        }
        pos += gz.consumed - 1;
        continue;
      }
    } else if (b0 === 0x89 && pos + 20 <= len && bytesStartWith(buf, pos, PNG_SIGNATURE)) {
      const hit = extractPngAt(buf, pos);
      if (hit) {
        const key = makePayloadDedupKey(CARVED_KIND.pngImage, hit.png);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          out.push({
            kind: CARVED_KIND.pngImage,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: hit.png.length,
            preview: describePngBytes(hit.png),
            data: hit.png,
            openablePng: hit.png,
          });
        }
        pos = hit.end - 1;
        continue;
      }
    } else if (b0 === 0x50 && pos + 30 <= len && bytesStartWith(buf, pos, ZIP_LFH_SIG)) {
      const zip = tryCarveZipAt(buf, pos);
      if (zip) {
        const zipBytes = buf.slice(pos, zip.end);
        const key = makePayloadDedupKey(CARVED_KIND.zipArchive, zipBytes);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          out.push({
            kind: CARVED_KIND.zipArchive,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: zipBytes.length,
            preview: `ZIP archive entry: ${zip.filename} (${zipBytes.length} bytes)`,
            data: zipBytes,
            openablePng: null,
          });
        }
        pos = zip.end - 1;
        continue;
      }
    } else if (b0 === 0xff && pos + 16 <= len && buf[pos + 1] === 0xd8 && buf[pos + 2] === 0xff) {
      const end = tryCarveJpegAt(buf, pos);
      if (end !== null) {
        const jpgBytes = buf.slice(pos, end);
        const key = makePayloadDedupKey(CARVED_KIND.jpegImage, jpgBytes);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          out.push({
            kind: CARVED_KIND.jpegImage,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: jpgBytes.length,
            preview: `JPEG image (${jpgBytes.length} bytes)`,
            data: jpgBytes,
            openablePng: null,
          });
        }
        pos = end - 1;
        continue;
      }
    } else if (b0 === 0x42 && pos + 54 <= len && buf[pos + 1] === 0x4d) {
      const bmp = tryCarveBmpAt(buf, pos);
      if (bmp) {
        const key = makePayloadDedupKey(CARVED_KIND.bmpImage, bmp.data);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          out.push({
            kind: CARVED_KIND.bmpImage,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: bmp.data.length,
            preview: `BMP ${bmp.width}x${bmp.height} (${bmp.bpp}-bit, ${bmp.data.length} bytes)`,
            data: bmp.data,
            openablePng: bmp.openablePng,
          });
        }
        pos = bmp.end - 1;
        continue;
      }
    } else if (b0 === 0x42 && hasBzip2BlockMagic(buf, pos)) {
      const decomp = tryDecompressBzip2At(buf, pos, codecs);
      if (decomp) {
        const end = decomp.bytesConsumed ? Math.min(len, pos + decomp.bytesConsumed) : len;
        const stream = buf.slice(pos, end);
        const key = makePayloadDedupKey(CARVED_KIND.bzip2Archive, decomp.data);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          const innerPng = extractFirstPng(decomp.data);
          const preview = innerPng
            ? `BZip2 -> ${describePngBytes(innerPng)}`
            : `BZip2 (${decomp.data.length}B): ${makeTextOrHexPreview(decomp.data, 120)}`;
          out.push({
            kind: CARVED_KIND.bzip2Archive,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: stream.length,
            preview,
            data: stream,
            decompressedData: decomp.data,
            openablePng: innerPng,
          });
        }
        pos = end - 1;
        continue;
      }
    } else if (
      (b0 >= 0x41 && b0 <= 0x5a) ||
      (b0 >= 0x61 && b0 <= 0x7a)
    ) {
      const flagStr = tryExtractFlagAt(buf, pos);
      if (flagStr) {
        const flagBytes = new Uint8Array(flagStr.length);
        for (let k = 0; k < flagStr.length; k++) flagBytes[k] = flagStr.charCodeAt(k) & 0xff;
        const key = makePayloadDedupKey(CARVED_KIND.asciiText, flagBytes);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          out.push({
            kind: CARVED_KIND.asciiText,
            sourceZh: `像素缓冲区 (${layoutZh}) @${pos}`,
            sourceEn: `Pixel buffer (${layoutEn}) @${pos}`,
            offset: pos,
            byteLen: flagBytes.length,
            preview: flagStr,
            data: flagBytes,
            openablePng: null,
          });
        }
        pos += flagBytes.length - 1;
        continue;
      }
    }
  }
}

/**
 * Scans decoded RGBA & RGB/BGR pixel buffers (including 24-bit BMP bottom-up and 4-byte padded
 * row layouts) for embedded BMP, GZIP, PNG, ZIP, JPEG, BZip2, and flag signatures.
 *
 * @param {{ width: number, height: number, data?: Uint8ClampedArray, pixels?: Uint8Array }} img
 * @param {{ codecs?: { bzip2Decode?: Function, lzmaDecode?: Function } }} [opts]
 */
export function carvePixelBufferSignatures(img, opts = {}) {
  const pixels = rgbaBytesOf(img);
  if (!pixels) return [];
  const w = img.width >>> 0;
  const h = img.height >>> 0;
  if (w === 0 || h === 0 || pixels.length < w * h * 4) return [];

  const codecs = opts && opts.codecs ? opts.codecs : null;
  const out = [];
  const seen = new Set();

  // 1. Raw RGBA byte buffer (top-down)
  const rawRgba = pixels instanceof Uint8Array ? pixels : new Uint8Array(pixels.buffer, pixels.byteOffset, w * h * 4);
  scanRawBufferForSignatures(rawRgba, "RGBA 原始字节流", "RGBA top-down", seen, out, codecs);

  // 2. Standard 24-bit RGB / BGR & BMP layouts (top-down, bottom-up, and 4-byte padded)
  const layouts = [
    ["RGB 自顶向下", "RGB top-down", false, false, false],
    ["BGR 自顶向下", "BGR top-down", true, false, false],
    ["RGB 自底向上", "RGB bottom-up", false, true, false],
    ["BGR 自底向上 (24位 BMP)", "BGR bottom-up (24-bit BMP)", true, true, false],
  ];
  if ((w * 3) % 4 !== 0) {
    layouts.push([
      "BGR 自底向上 (BMP 4字节对齐)",
      "BGR bottom-up (BMP 4-byte padded)",
      true,
      true,
      true,
    ]);
  }

  for (const [labelZh, labelEn, bgr, bottomUp, pad4] of layouts) {
    if (out.length >= MAX_PIXEL_CARVE_ARTIFACTS) break;
    const buf = buildPixelLayout(pixels, w, h, bgr, bottomUp, pad4);
    scanRawBufferForSignatures(buf, labelZh, labelEn, seen, out, codecs);
  }

  return out;
}
