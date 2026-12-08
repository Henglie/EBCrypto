/*
 * mp3FrameStego.js — 纯前端 MP3 帧头/填充位/私有位/边信息/尾挂结构隐写分析（cat: "audio"）。
 *
 * 依据标准：
 *   - ISO/IEC 11172-3（MPEG-1 Audio Layer I/II/III 帧头、帧长、Side Information 结构）
 *   - ISO/IEC 13818-3（MPEG-2 Audio Layer III 扩展）及 MPEG-2.5 扩展采样率表
 *   - ID3v2.2 / ID3v2.3 / ID3v2.4 标签规范（Synchsafe 整数与帧结构）及 ID3v1 / ID3v1.1 尾部标签
 *   - Xing / Info / LAME VBR 头部布局（第一帧附属块与 ancillary 字节）
 *
 * 设计定位：
 *   - 零 UI/DOM 依赖、零网络外发、纯函数导出，可独立于工具箱直接调用与复核。
 *   - 逐帧提取 private bit、padding bit、copyright bit、original bit 及 Layer III 边信息 private_bits；
 *   - 自动扫描 ID3v2 填充区、帧间间隙、Xing/Info/LAME 块尾 ancillary 字节以及末帧后的尾部附加数据；
 *   - 自动将比特流与异常字节按 8-bit（MSB-first / LSB-first）尝试还原为 ASCII / UTF-8，并高亮可读串、
 *     常见 Flag 形态与内嵌文件魔数签名。
 */

import { register } from "./registry.js";
import { sniffMagic, decodeUtf8Lossless } from "./bytesIo.js";

const MAX_FRAMES_HARD = 200000;
const DEFAULT_MAX_FRAMES = 20000;

// MPEG 版本编码（Header bits 20..19）
const MPEG_VERSIONS = {
  3: { id: "MPEG-1", version: 1 },
  2: { id: "MPEG-2", version: 2 },
  0: { id: "MPEG-2.5", version: 2.5 },
};

// MPEG 层级编码（Header bits 18..17）
const MPEG_LAYERS = {
  3: { id: "Layer I", layer: 1 },
  2: { id: "Layer II", layer: 2 },
  1: { id: "Layer III", layer: 3 },
};

// 比特率表（kbps），按 [versionGroup][layer][bitrateIndex] 索引
// versionGroup: "v1" (MPEG-1), "v2" (MPEG-2 / MPEG-2.5)
const BITRATE_TABLE = {
  v1: {
    1: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 0],
    2: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384, 0],
    3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0],
  },
  v2: {
    1: [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256, 0],
    2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0],
    3: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0],
  },
};

// 采样率表（Hz），按 versionBits 索引
const SAMPLE_RATE_TABLE = {
  3: [44100, 48000, 32000, 0], // MPEG-1
  2: [22050, 24000, 16000, 0], // MPEG-2
  0: [11025, 12000, 8000, 0],  // MPEG-2.5
};

const CHANNEL_MODES = ["Stereo", "Joint Stereo", "Dual Channel", "Single Channel (Mono)"];
const EMPHASIS_MODES = ["None", "50/15 ms", "Reserved", "CCIT J.17"];

const FLAG_PATTERN = /\b(?:flag|ctf|key|secret)\{[^\r\n{}]{1,160}\}/gi;

const te = (s) => new TextEncoder().encode(s);

function isHexString(s) {
  return s.length >= 8 && s.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(s);
}

function hexToBytes(s) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < s.length; i += 2) out[i / 2] = parseInt(s.slice(i, i + 2), 16);
  return out;
}

function b64ToBytes(s) {
  let clean = s.replace(/\s+/g, "");
  while (clean.length % 4) clean += "=";
  const bin = typeof atob === "function" ? atob(clean) : Buffer.from(clean, "base64").toString("binary");
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function inputToBytes(text, p) {
  if (p && p.rawBytes && p.rawBytes.length) {
    return p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes);
  }
  const s = String(text == null ? "" : text).trim();
  if (!s) return new Uint8Array(0);
  const compact = s.replace(/\s+/g, "");
  if (isHexString(compact)) return hexToBytes(compact);
  if (compact.length >= 12 && compact.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
    try { return b64ToBytes(compact); } catch { /* fall back */ }
  }
  return te(s);
}

function readAscii(bytes, off, len) {
  let out = "";
  const end = Math.min(bytes.length, off + len);
  for (let i = off; i < end; i++) {
    const c = bytes[i];
    out += c >= 0x20 && c <= 0x7e ? String.fromCharCode(c) : ".";
  }
  return out;
}

function readLatin1TrimNull(bytes, off, len) {
  const end = Math.min(bytes.length, off + len);
  let realEnd = end;
  while (realEnd > off && (bytes[realEnd - 1] === 0x00 || bytes[realEnd - 1] === 0x20)) realEnd--;
  let out = "";
  for (let i = off; i < realEnd; i++) {
    const c = bytes[i];
    if (c === 0) break;
    out += c >= 0x20 && c <= 0x7e ? String.fromCharCode(c) : (c >= 0xa0 ? String.fromCharCode(c) : ".");
  }
  return out;
}

function bytesToHex(bytes, maxLen = 64) {
  const n = Math.min(bytes.length, maxLen);
  let out = "";
  for (let i = 0; i < n; i++) out += bytes[i].toString(16).padStart(2, "0");
  if (bytes.length > maxLen) out += "…";
  return out;
}

function readU32BE(b, o) {
  return ((b[o] * 0x1000000) + ((b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3])) >>> 0;
}

function readSynchsafe(b, o) {
  return (((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f)) >>> 0;
}

function decodeId3TextPayload(slice) {
  if (!slice.length) return "";
  const enc = slice[0];
  const body = slice.subarray(1);
  if (enc === 3) {
    const r = decodeUtf8Lossless(body);
    return (r.ok ? r.text : readLatin1TrimNull(body, 0, body.length)).replace(/\0+$/g, "");
  }
  if (enc === 1 && body.length >= 2) {
    const le = body[0] === 0xff && body[1] === 0xfe;
    const be = body[0] === 0xfe && body[1] === 0xff;
    const start = (le || be) ? 2 : 0;
    let s = "";
    for (let i = start; i + 1 < body.length; i += 2) {
      const code = le ? (body[i] | (body[i + 1] << 8)) : ((body[i] << 8) | body[i + 1]);
      if (code === 0) break;
      s += String.fromCharCode(code);
    }
    return s;
  }
  if (enc === 2) {
    let s = "";
    for (let i = 0; i + 1 < body.length; i += 2) {
      const code = (body[i] << 8) | body[i + 1];
      if (code === 0) break;
      s += String.fromCharCode(code);
    }
    return s;
  }
  return readLatin1TrimNull(body, 0, body.length);
}

/**
 * 解析文件开头的 ID3v2 标签（v2.2 / v2.3 / v2.4），并检测标签尾部 padding 中的非零隐藏字节。
 * @param {Uint8Array} bytes
 */
export function parseId3v2(bytes) {
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return null;
  }
  const major = bytes[3];
  const rev = bytes[4];
  const flags = bytes[5];
  const bodySize = readSynchsafe(bytes, 6);
  const footerPresent = major >= 4 && (flags & 0x10) !== 0;
  const totalSize = Math.min(bytes.length, 10 + bodySize + (footerPresent ? 10 : 0));
  const tagEnd = Math.min(bytes.length, 10 + bodySize);
  const frames = [];

  let pos = 10;
  if ((flags & 0x40) !== 0 && pos + 4 <= tagEnd) {
    // Extended header
    const extSize = major >= 4 ? readSynchsafe(bytes, pos) : readU32BE(bytes, pos);
    pos += major >= 4 ? extSize : (4 + extSize);
  }

  while (pos < tagEnd) {
    if (bytes[pos] === 0x00) break; // padding start
    if (major === 2) {
      if (pos + 6 > tagEnd) break;
      const id = readAscii(bytes, pos, 3);
      if (!/^[A-Z0-9]{3}$/.test(id)) break;
      const sz = (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
      if (sz <= 0 || pos + 6 + sz > tagEnd) break;
      const payload = bytes.subarray(pos + 6, pos + 6 + sz);
      frames.push({
        id,
        offset: pos,
        size: sz,
        value: id.startsWith("T") ? decodeId3TextPayload(payload) : readLatin1TrimNull(payload, 0, Math.min(sz, 160)),
      });
      pos += 6 + sz;
    } else {
      if (pos + 10 > tagEnd) break;
      const id = readAscii(bytes, pos, 4);
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      let sz = major >= 4 ? readSynchsafe(bytes, pos + 4) : readU32BE(bytes, pos + 4);
      if (major >= 4 && pos + 10 + sz > tagEnd) {
        const alt = readU32BE(bytes, pos + 4);
        if (pos + 10 + alt <= tagEnd) sz = alt;
      }
      if (sz <= 0 || pos + 10 + sz > tagEnd) break;
      const payload = bytes.subarray(pos + 10, pos + 10 + sz);
      let value = "";
      if (id.startsWith("T")) {
        value = decodeId3TextPayload(payload);
      } else if (id === "COMM" || id === "USLT") {
        // encoding(1) + lang(3) + shortDesc + 0 + text
        const body = payload.subarray(Math.min(4, payload.length));
        value = readLatin1TrimNull(body, 0, Math.min(body.length, 200));
      } else {
        value = readLatin1TrimNull(payload, 0, Math.min(payload.length, 160));
      }
      frames.push({ id, offset: pos, size: sz, value });
      pos += 10 + sz;
    }
  }

  // 检查 padding 区域内是否存在非零隐藏字节
  let paddingNonZero = new Uint8Array(0);
  if (pos < tagEnd) {
    const padSlice = bytes.subarray(pos, tagEnd);
    let firstNz = -1;
    let lastNz = -1;
    for (let i = 0; i < padSlice.length; i++) {
      if (padSlice[i] !== 0) {
        if (firstNz < 0) firstNz = i;
        lastNz = i;
      }
    }
    if (firstNz >= 0) {
      paddingNonZero = padSlice.subarray(firstNz, lastNz + 1);
    }
  }

  return {
    version: `ID3v2.${major}.${rev}`,
    flags,
    headerSize: 10,
    bodySize,
    totalSize,
    paddingBytes: Math.max(0, tagEnd - pos),
    paddingNonZero,
    frames,
  };
}

/**
 * 解析位于指定偏移的 ID3v1 / ID3v1.1 标签（128 字节，"TAG" 开头）。
 * @param {Uint8Array} bytes
 * @param {number} [offset] 默认 bytes.length - 128
 */
export function parseId3v1(bytes, offset = bytes.length - 128) {
  if (offset < 0 || offset + 128 > bytes.length) return null;
  if (bytes[offset] !== 0x54 || bytes[offset + 1] !== 0x41 || bytes[offset + 2] !== 0x47) return null;
  const isV11 = bytes[offset + 125] === 0x00 && bytes[offset + 126] !== 0x00;
  return {
    version: isV11 ? "ID3v1.1" : "ID3v1",
    offset,
    size: 128,
    title: readLatin1TrimNull(bytes, offset + 3, 30),
    artist: readLatin1TrimNull(bytes, offset + 33, 30),
    album: readLatin1TrimNull(bytes, offset + 63, 30),
    year: readLatin1TrimNull(bytes, offset + 93, 4),
    comment: readLatin1TrimNull(bytes, offset + 97, isV11 ? 28 : 30),
    track: isV11 ? bytes[offset + 126] : null,
    genre: bytes[offset + 127],
  };
}

/**
 * 解析 4 字节 MPEG 音频帧头并计算帧长度（ISO/IEC 11172-3 & ISO/IEC 13818-3）。
 * @param {Uint8Array} bytes
 * @param {number} offset
 * @returns {object|null}
 */
export function parseMpegFrameHeader(bytes, offset) {
  if (offset < 0 || offset + 4 > bytes.length) return null;
  const b0 = bytes[offset];
  const b1 = bytes[offset + 1];
  const b2 = bytes[offset + 2];
  const b3 = bytes[offset + 3];

  // 11-bit frame sync: 0xFFE (11111111 111xxxxx)
  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;

  const versionBits = (b1 >>> 3) & 0x03;
  const layerBits = (b1 >>> 1) & 0x03;
  const versionInfo = MPEG_VERSIONS[versionBits];
  const layerInfo = MPEG_LAYERS[layerBits];
  if (!versionInfo || !layerInfo) return null;

  const protectionBit = b1 & 0x01; // 0 = protected by 16-bit CRC, 1 = not protected
  const bitrateIndex = (b2 >>> 4) & 0x0f;
  const sampleRateIndex = (b2 >>> 2) & 0x03;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) return null;

  const vGroup = versionBits === 3 ? "v1" : "v2";
  const bitrateKbps = BITRATE_TABLE[vGroup][layerInfo.layer][bitrateIndex];
  const sampleRate = SAMPLE_RATE_TABLE[versionBits][sampleRateIndex];
  if (!bitrateKbps || !sampleRate) return null;

  const paddingBit = (b2 >>> 1) & 0x01;
  const privateBit = b2 & 0x01;
  const channelMode = (b3 >>> 6) & 0x03;
  const modeExt = (b3 >>> 4) & 0x03;
  const copyrightBit = (b3 >>> 3) & 0x01;
  const originalBit = (b3 >>> 2) & 0x01;
  const emphasis = b3 & 0x03;

  const bitrateBps = bitrateKbps * 1000;
  let frameLength;
  let samplesPerFrame;
  if (layerInfo.layer === 1) {
    samplesPerFrame = 384;
    frameLength = Math.floor((12 * bitrateBps) / sampleRate + paddingBit) * 4;
  } else if (layerInfo.layer === 2) {
    samplesPerFrame = 1152;
    frameLength = Math.floor((144 * bitrateBps) / sampleRate) + paddingBit;
  } else {
    samplesPerFrame = versionBits === 3 ? 1152 : 576;
    const coeff = versionBits === 3 ? 144 : 72;
    frameLength = Math.floor((coeff * bitrateBps) / sampleRate) + paddingBit;
  }

  if (frameLength < 4) return null;

  const crcBytes = protectionBit === 0 ? 2 : 0;
  let sideInfoBytes = 0;
  if (layerInfo.layer === 3) {
    if (versionBits === 3) sideInfoBytes = channelMode === 3 ? 17 : 32;
    else sideInfoBytes = channelMode === 3 ? 9 : 17;
  }

  return {
    offset,
    headerHex: bytesToHex(bytes.subarray(offset, offset + 4), 4),
    versionBits,
    version: versionInfo.id,
    layerBits,
    layer: layerInfo.id,
    layerNum: layerInfo.layer,
    hasCrc: protectionBit === 0,
    crcBytes,
    sideInfoBytes,
    bitrateKbps,
    sampleRate,
    paddingBit,
    privateBit,
    channelMode,
    channelModeName: CHANNEL_MODES[channelMode],
    modeExt,
    copyrightBit,
    originalBit,
    emphasis,
    emphasisName: EMPHASIS_MODES[emphasis],
    samplesPerFrame,
    frameLength,
  };
}

/**
 * 解析 Layer III 帧边信息中的 main_data_begin 与 private_bits（ISO/IEC 11172-3 §2.4.1.7）。
 * @param {Uint8Array} bytes
 * @param {object} frame
 */
function parseLayer3SideInfo(bytes, frame) {
  if (frame.layerNum !== 3 || frame.sideInfoBytes === 0) return null;
  const sideOff = frame.offset + 4 + frame.crcBytes;
  if (sideOff + frame.sideInfoBytes > bytes.length) return null;
  const s0 = bytes[sideOff];
  const s1 = bytes[sideOff + 1];
  if (frame.versionBits === 3) {
    // MPEG-1: main_data_begin (9 bits), private_bits (mono=5 bits, stereo=3 bits)
    const mainDataBegin = (s0 << 1) | (s1 >>> 7);
    const privBitCount = frame.channelMode === 3 ? 5 : 3;
    const privBits = [];
    for (let i = 0; i < privBitCount; i++) {
      privBits.push((s1 >>> (6 - i)) & 1);
    }
    return { mainDataBegin, privateBits: privBits };
  }
  // MPEG-2 / 2.5: main_data_begin (8 bits), private_bits (mono=1 bit, stereo=2 bits)
  const mainDataBegin = s0;
  const privBitCount = frame.channelMode === 3 ? 1 : 2;
  const privBits = [];
  for (let i = 0; i < privBitCount; i++) {
    privBits.push((s1 >>> (7 - i)) & 1);
  }
  return { mainDataBegin, privateBits: privBits };
}

/**
 * 解析第一帧可能包含的 Xing / Info / VBRI VBR 头与 LAME 标签，以及同帧末尾的非零 ancillary 字节。
 * @param {Uint8Array} bytes
 * @param {object} frame
 */
function parseXingLameAncillary(bytes, frame) {
  if (!frame || frame.layerNum !== 3) return null;
  const frameEnd = Math.min(bytes.length, frame.offset + frame.frameLength);
  const xingOff = frame.offset + 4 + frame.crcBytes + frame.sideInfoBytes;
  if (xingOff + 8 > frameEnd) return null;

  const tag = readAscii(bytes, xingOff, 4);
  if (tag !== "Xing" && tag !== "Info") {
    // 检查 VBRI（固定位于 header+36）
    const vbriOff = frame.offset + 36;
    if (vbriOff + 26 <= frameEnd && readAscii(bytes, vbriOff, 4) === "VBRI") {
      return {
        tag: "VBRI",
        offset: vbriOff,
        flags: 0,
        frameCount: readU32BE(bytes, vbriOff + 14),
        byteCount: readU32BE(bytes, vbriOff + 10),
        lameVersion: null,
        ancillaryNonZero: new Uint8Array(0),
      };
    }
    return null;
  }

  const flags = readU32BE(bytes, xingOff + 4);
  let pos = xingOff + 8;
  let frameCount = null;
  let byteCount = null;
  let quality = null;
  if ((flags & 0x01) !== 0 && pos + 4 <= frameEnd) { frameCount = readU32BE(bytes, pos); pos += 4; }
  if ((flags & 0x02) !== 0 && pos + 4 <= frameEnd) { byteCount = readU32BE(bytes, pos); pos += 4; }
  if ((flags & 0x04) !== 0 && pos + 100 <= frameEnd) { pos += 100; } // TOC
  if ((flags & 0x08) !== 0 && pos + 4 <= frameEnd) { quality = readU32BE(bytes, pos); pos += 4; }

  let lameVersion = null;
  if (pos + 9 <= frameEnd) {
    const maybeEnc = readAscii(bytes, pos, 9);
    if (/^(?:LAME|Lavf|Lavc|GOGO|FHG)/i.test(maybeEnc)) {
      lameVersion = maybeEnc.replace(/\.+$/, "");
      // 标准 LAME 信息标签总长 36 字节（9B 版本 + 27B 扩展信息）
      pos = Math.min(frameEnd, pos + 36);
    }
  }

  // 提取 Xing/Info/LAME 块之后直至该帧末尾的非零 ancillary 字节
  let ancillaryNonZero = new Uint8Array(0);
  if (pos < frameEnd) {
    const rest = bytes.subarray(pos, frameEnd);
    let firstNz = -1;
    let lastNz = -1;
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] !== 0) {
        if (firstNz < 0) firstNz = i;
        lastNz = i;
      }
    }
    if (firstNz >= 0) {
      ancillaryNonZero = rest.subarray(firstNz, lastNz + 1);
    }
  }

  return {
    tag,
    offset: xingOff,
    flags,
    frameCount,
    byteCount,
    quality,
    lameVersion,
    ancillaryOffset: pos,
    ancillaryNonZero,
  };
}

/**
 * 将 0/1 比特数组按每 8 位组装为字节数组。
 * @param {ArrayLike<number>} bits
 * @param {"msb"|"lsb"} [bitOrder="msb"]
 * @param {number} [bitOffset=0]
 * @returns {Uint8Array}
 */
export function bitsToBytes(bits, bitOrder = "msb", bitOffset = 0) {
  const usable = Math.max(0, bits.length - bitOffset);
  const byteLen = Math.floor(usable / 8);
  const out = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    let v = 0;
    const base = bitOffset + i * 8;
    if (bitOrder === "lsb") {
      for (let b = 0; b < 8; b++) v |= (bits[base + b] & 1) << b;
    } else {
      for (let b = 0; b < 8; b++) v = (v << 1) | (bits[base + b] & 1);
    }
    out[i] = v;
  }
  return out;
}

/**
 * 提取字节流中的可读 ASCII 片段、UTF-8 还原文本、Flag 命中与常见文件魔数。
 * @param {Uint8Array} bytes
 */
function inspectPayloadBytes(bytes) {
  if (!bytes || !bytes.length) {
    return {
      length: 0,
      trimmedLength: 0,
      hex: "",
      utf8: "",
      printableRatio: 0,
      asciiRuns: [],
      flags: [],
      magic: null,
    };
  }
  // 去掉首尾连续 0x00 以提升可读性判断，同时保留原始 hex
  let start = 0;
  let end = bytes.length;
  while (end > start && bytes[end - 1] === 0x00) end--;
  const trimmed = bytes.subarray(start, end);

  let printable = 0;
  const asciiRuns = [];
  let run = "";
  for (let i = 0; i < trimmed.length; i++) {
    const c = trimmed[i];
    const ok = (c >= 0x20 && c <= 0x7e) || c === 0x09 || c === 0x0a || c === 0x0d;
    if (ok) {
      printable++;
      run += String.fromCharCode(c);
    } else {
      if (run.length >= 4) asciiRuns.push(run);
      run = "";
    }
  }
  if (run.length >= 4) asciiRuns.push(run);

  let utf8 = "";
  if (trimmed.length > 0) {
    const u = decodeUtf8Lossless(trimmed);
    if (u.ok) {
      // 仅当控制字符比例低时认定为有效可读 UTF-8
      let ctrl = 0;
      for (let i = 0; i < u.text.length; i++) {
        const cc = u.text.charCodeAt(i);
        if (cc < 0x20 && cc !== 9 && cc !== 10 && cc !== 13) ctrl++;
      }
      if (u.text.length > 0 && ctrl / u.text.length <= 0.15) {
        utf8 = u.text;
      }
    }
  }

  const haystack = utf8 || asciiRuns.join("\n");
  const flags = [];
  if (haystack) {
    FLAG_PATTERN.lastIndex = 0;
    let m;
    while ((m = FLAG_PATTERN.exec(haystack)) !== null) flags.push(m[0]);
  }

  // 检测头部魔数（同时检查原始与裁剪前导零后的魔数）
  let magic = sniffMagic(bytes);
  if (!magic && trimmed.length >= 4 && trimmed !== bytes) {
    magic = sniffMagic(trimmed);
  }
  // 补充扫描内部偏移魔数（例如前导若干填充字节后附挂 ZIP/PNG/PDF）
  let embeddedMagic = null;
  if (!magic && bytes.length >= 4) {
    const scanMax = Math.min(bytes.length - 4, 4096);
    for (let off = 1; off <= scanMax; off++) {
      const m = sniffMagic(bytes.subarray(off));
      if (m) {
        embeddedMagic = { ...m, offset: off };
        break;
      }
    }
  }

  return {
    length: bytes.length,
    trimmedLength: trimmed.length,
    hex: bytesToHex(bytes, 96),
    utf8,
    printableRatio: trimmed.length ? +(printable / trimmed.length).toFixed(3) : 0,
    asciiRuns: asciiRuns.slice(0, 20),
    flags,
    magic,
    embeddedMagic,
  };
}

function summarizeBitChannel(name, bits, bitOrderMode = "msb") {
  let ones = 0;
  for (let i = 0; i < bits.length; i++) if (bits[i]) ones++;
  const zeros = bits.length - ones;
  const bitString = bits.slice(0, 256).join("") + (bits.length > 256 ? "…" : "");

  const decodings = {};
  const orders = bitOrderMode === "both" ? ["msb", "lsb"] : [bitOrderMode === "lsb" ? "lsb" : "msb"];
  for (const ord of orders) {
    const packed = bitsToBytes(bits, ord, 0);
    decodings[ord] = inspectPayloadBytes(packed);
  }

  // 若主位序 offset=0 未还原出可读文本，尝试跳过前导全 0 比特或检查 1..7 比特偏移
  let alignedHint = null;
  const primary = decodings[orders[0]];
  if (bits.length >= 32 && ones > 0 && zeros > 0 && (!primary.utf8 && primary.asciiRuns.length === 0)) {
    for (let shift = 1; shift < 8; shift++) {
      const cand = inspectPayloadBytes(bitsToBytes(bits, orders[0], shift));
      if (cand.flags.length > 0 || (cand.utf8 && cand.utf8.length >= 4 && cand.printableRatio >= 0.9)) {
        alignedHint = { bitOffset: shift, bitOrder: orders[0], ...cand };
        break;
      }
    }
  }

  return {
    name,
    totalBits: bits.length,
    ones,
    zeros,
    oneRatio: bits.length ? +(ones / bits.length).toFixed(4) : 0,
    bitString,
    decodings,
    alignedHint,
  };
}

/**
 * 完整解析 MP3 文件结构与帧位隐写通道。
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView} inputBytes
 * @param {{ bitOrder?: "msb"|"lsb"|"both", maxFrames?: number }} [opts]
 */
export function analyzeMp3Frames(inputBytes, opts = {}) {
  const bytes = inputBytes instanceof Uint8Array
    ? inputBytes
    : inputBytes instanceof ArrayBuffer
      ? new Uint8Array(inputBytes)
      : ArrayBuffer.isView(inputBytes)
        ? new Uint8Array(inputBytes.buffer, inputBytes.byteOffset, inputBytes.byteLength)
        : null;

  if (!bytes || bytes.length < 4) {
    return {
      ok: false,
      error: "输入长度不足 4 字节，不是合法 MP3/MPEG 音频流",
      totalBytes: bytes ? bytes.length : 0,
    };
  }

  const bitOrderMode = opts.bitOrder === "lsb" || opts.bitOrder === "both" ? opts.bitOrder : "msb";
  const maxFrames = Math.max(1, Math.min(MAX_FRAMES_HARD, Math.floor(Number(opts.maxFrames) || DEFAULT_MAX_FRAMES)));

  // 1. ID3v2（头部）
  const id3v2 = parseId3v2(bytes);
  let pos = id3v2 ? id3v2.totalSize : 0;

  // 2. 预查文件末尾是否有标准 ID3v1（末尾 128 字节）
  const eofId3v1 = parseId3v1(bytes, bytes.length - 128);
  const streamHardEnd = eofId3v1 ? bytes.length - 128 : bytes.length;

  // 3. 逐帧同步解析 MPEG 音频帧
  const frames = [];
  const gaps = [];
  const privateBits = [];
  const paddingBits = [];
  const copyrightBits = [];
  const originalBits = [];
  const sideInfoPrivateBits = [];

  const versionCounts = {};
  const layerCounts = {};
  const bitrateCounts = {};
  const sampleRateCounts = {};
  const channelCounts = {};
  let totalDurationSec = 0;
  let truncated = false;
  let lastFrameEnd = pos;

  while (pos + 4 <= streamHardEnd) {
    if (frames.length >= maxFrames) {
      truncated = true;
      break;
    }

    const hdr = parseMpegFrameHeader(bytes, pos);
    if (!hdr || pos + hdr.frameLength > bytes.length) {
      // 向后扫描寻找下一个有效帧同步点
      const gapStart = pos;
      let found = -1;
      for (let scan = pos + 1; scan + 4 <= streamHardEnd; scan++) {
        if (bytes[scan] !== 0xff || (bytes[scan + 1] & 0xe0) !== 0xe0) continue;
        const cand = parseMpegFrameHeader(bytes, scan);
        if (!cand || scan + cand.frameLength > bytes.length) continue;
        // 若后面还有足够字节且不是标签起始，优先确认下一帧同步有效以防误同步
        const nextOff = scan + cand.frameLength;
        const nextValid =
          nextOff >= streamHardEnd ||
          nextOff + 4 > bytes.length ||
          parseMpegFrameHeader(bytes, nextOff) !== null ||
          readAscii(bytes, nextOff, 3) === "TAG" ||
          readAscii(bytes, nextOff, 8) === "APETAGEX";
        if (nextValid) {
          found = scan;
          break;
        }
      }
      if (found < 0) {
        break; // 剩余全部进入尾部附加区
      }
      const gapBytes = bytes.subarray(gapStart, found);
      if (gapBytes.length > 0) {
        gaps.push({
          offset: gapStart,
          length: gapBytes.length,
          beforeFrameIndex: frames.length,
          inspection: inspectPayloadBytes(gapBytes),
        });
      }
      pos = found;
      continue;
    }

    // 帧同步确认：首帧若尚未建立流，且后续仍有大量数据，避免对随机 0xFFEx 误同步
    if (frames.length === 0 && pos + hdr.frameLength + 4 <= streamHardEnd) {
      const nextHdr = parseMpegFrameHeader(bytes, pos + hdr.frameLength);
      const nextTag = readAscii(bytes, pos + hdr.frameLength, 3);
      if (!nextHdr && nextTag !== "TAG") {
        // 检查是否存在后续真正连续的 MPEG 帧链
        let better = -1;
        const limit = Math.min(streamHardEnd - 4, pos + 4096);
        for (let scan = pos + 1; scan <= limit; scan++) {
          if (bytes[scan] !== 0xff || (bytes[scan + 1] & 0xe0) !== 0xe0) continue;
          const c1 = parseMpegFrameHeader(bytes, scan);
          if (c1 && scan + c1.frameLength + 4 <= streamHardEnd && parseMpegFrameHeader(bytes, scan + c1.frameLength)) {
            better = scan;
            break;
          }
        }
        if (better > pos) {
          const preGap = bytes.subarray(pos, better);
          gaps.push({
            offset: pos,
            length: preGap.length,
            beforeFrameIndex: 0,
            inspection: inspectPayloadBytes(preGap),
          });
          pos = better;
          continue;
        }
      }
    }

    const sideInfo = parseLayer3SideInfo(bytes, hdr);
    frames.push({ ...hdr, sideInfo });

    privateBits.push(hdr.privateBit);
    paddingBits.push(hdr.paddingBit);
    copyrightBits.push(hdr.copyrightBit);
    originalBits.push(hdr.originalBit);
    if (sideInfo && sideInfo.privateBits.length) {
      for (const b of sideInfo.privateBits) sideInfoPrivateBits.push(b);
    }

    versionCounts[hdr.version] = (versionCounts[hdr.version] || 0) + 1;
    layerCounts[hdr.layer] = (layerCounts[hdr.layer] || 0) + 1;
    bitrateCounts[hdr.bitrateKbps] = (bitrateCounts[hdr.bitrateKbps] || 0) + 1;
    sampleRateCounts[hdr.sampleRate] = (sampleRateCounts[hdr.sampleRate] || 0) + 1;
    channelCounts[hdr.channelModeName] = (channelCounts[hdr.channelModeName] || 0) + 1;
    totalDurationSec += hdr.samplesPerFrame / hdr.sampleRate;

    pos += hdr.frameLength;
    lastFrameEnd = pos;
  }

  if (frames.length === 0) {
    return {
      ok: false,
      error: "未检测到合法 MPEG Audio 帧同步头（0xFFE），请确认输入为标准 MP3 文件",
      totalBytes: bytes.length,
      id3v2,
      id3v1: eofId3v1,
    };
  }

  // 4. 解析第一帧的 Xing / Info / LAME VBR 头及 ancillary 字节
  const xingInfo = parseXingLameAncillary(bytes, frames[0]);

  // 5. 处理末帧后尾部数据与内嵌 ID3v1（兼顾「ID3v1 后再尾挂数据」场景）
  let id3v1 = eofId3v1;
  let trailerOffset = lastFrameEnd;
  let trailerBytes = bytes.subarray(lastFrameEnd, streamHardEnd);
  let postId3v1Trailer = new Uint8Array(0);
  let postId3v1Offset = -1;

  if (!id3v1 && lastFrameEnd + 128 <= bytes.length) {
    const inlineId3v1 = parseId3v1(bytes, lastFrameEnd);
    if (inlineId3v1) {
      id3v1 = inlineId3v1;
      trailerOffset = lastFrameEnd + 128;
      trailerBytes = bytes.subarray(trailerOffset, bytes.length);
    }
  } else if (id3v1 && eofId3v1) {
    // 末帧与 EOF ID3v1 之间如有额外数据即为 trailerBytes
    trailerBytes = bytes.subarray(lastFrameEnd, eofId3v1.offset);
  }

  // 如果 EOF 没有 ID3v1，检查 trailer 中部是否含 "TAG"（例如 ID3v1 之后追加了隐写/ZIP 载荷）
  if (!id3v1 && trailerBytes.length > 128) {
    for (let i = 0; i + 128 <= trailerBytes.length; i++) {
      if (trailerBytes[i] === 0x54 && trailerBytes[i + 1] === 0x41 && trailerBytes[i + 2] === 0x47) {
        const cand = parseId3v1(bytes, trailerOffset + i);
        if (cand && (cand.title || cand.artist || cand.album || cand.comment)) {
          id3v1 = cand;
          postId3v1Offset = cand.offset + 128;
          postId3v1Trailer = bytes.subarray(postId3v1Offset);
          break;
        }
      }
    }
  }

  const trailerInspection = inspectPayloadBytes(trailerBytes);
  const postId3v1Inspection = postId3v1Trailer.length ? inspectPayloadBytes(postId3v1Trailer) : null;

  // 6. 汇总各帧位比特流通道
  const bitstreams = {
    privateBit: summarizeBitChannel("privateBit", privateBits, bitOrderMode),
    paddingBit: summarizeBitChannel("paddingBit", paddingBits, bitOrderMode),
    copyrightBit: summarizeBitChannel("copyrightBit", copyrightBits, bitOrderMode),
    originalBit: summarizeBitChannel("originalBit", originalBits, bitOrderMode),
    sideInfoPrivateBits: summarizeBitChannel("sideInfoPrivateBits", sideInfoPrivateBits, bitOrderMode),
  };

  // 7. 汇集高价值隐写线索（高亮提示）
  const findings = [];

  const checkStreamFinding = (label, ch) => {
    if (ch.totalBits === 0) return;
    for (const [ord, dec] of Object.entries(ch.decodings)) {
      if (dec.flags.length) {
        findings.push({
          source: `${label} (${ord})`,
          severity: "high",
          detail: `命中 Flag 模式：${dec.flags.join(", ")}`,
          text: dec.utf8 || dec.asciiRuns.join(" "),
        });
      } else if (dec.magic) {
        findings.push({
          source: `${label} (${ord})`,
          severity: "high",
          detail: `检测到文件魔数：${dec.magic.desc || dec.magic.ext} (${dec.magic.mime})`,
          hex: dec.hex,
        });
      } else if (label === "privateBit" && (dec.utf8 || dec.asciiRuns.length)) {
        findings.push({
          source: `${label} (${ord})`,
          severity: "high",
          detail: `私有位流还原出可读文本：${JSON.stringify(dec.utf8 || dec.asciiRuns.join(" | "))}`,
          text: dec.utf8 || dec.asciiRuns.join(" | "),
        });
      } else if (label !== "paddingBit" && ch.ones > 0 && ch.zeros > 0 && dec.utf8 && dec.utf8.length >= 4 && dec.printableRatio >= 0.9) {
        findings.push({
          source: `${label} (${ord})`,
          severity: "medium",
          detail: `位流还原出可读文本：${JSON.stringify(dec.utf8)}`,
          text: dec.utf8,
        });
      }
    }
    if (ch.alignedHint) {
      findings.push({
        source: `${label} (${ch.alignedHint.bitOrder}, bitOffset=${ch.alignedHint.bitOffset})`,
        severity: "medium",
        detail: `位移对齐后还原出可读文本：${JSON.stringify(ch.alignedHint.utf8 || ch.alignedHint.asciiRuns.join(" | "))}`,
        text: ch.alignedHint.utf8 || ch.alignedHint.asciiRuns.join(" | "),
      });
    }
  };

  checkStreamFinding("privateBit", bitstreams.privateBit);
  checkStreamFinding("copyrightBit", bitstreams.copyrightBit);
  checkStreamFinding("originalBit", bitstreams.originalBit);
  checkStreamFinding("sideInfoPrivateBits", bitstreams.sideInfoPrivateBits);

  if (id3v2 && id3v2.paddingNonZero.length > 0) {
    const ins = inspectPayloadBytes(id3v2.paddingNonZero);
    findings.push({
      source: "ID3v2 padding",
      severity: ins.flags.length || ins.magic ? "high" : "medium",
      detail: `ID3v2 填充区发现 ${id3v2.paddingNonZero.length} 字节非零数据` +
        (ins.utf8 ? `，文本：${JSON.stringify(ins.utf8)}` : ins.magic ? `，魔数：${ins.magic.desc || ins.magic.ext}` : ""),
      text: ins.utf8 || ins.asciiRuns.join(" | "),
      hex: ins.hex,
    });
  }

  if (xingInfo && xingInfo.ancillaryNonZero.length > 0) {
    const ins = inspectPayloadBytes(xingInfo.ancillaryNonZero);
    findings.push({
      source: `${xingInfo.tag}/LAME ancillary`,
      severity: ins.flags.length || ins.magic ? "high" : "medium",
      detail: `${xingInfo.tag} 帧尾 ancillary 区发现 ${xingInfo.ancillaryNonZero.length} 字节非零数据` +
        (ins.utf8 ? `，文本：${JSON.stringify(ins.utf8)}` : ins.magic ? `，魔数：${ins.magic.desc || ins.magic.ext}` : ""),
      text: ins.utf8 || ins.asciiRuns.join(" | "),
      hex: ins.hex,
    });
  }

  for (const g of gaps) {
    const ins = g.inspection;
    findings.push({
      source: `帧间间隙 @0x${g.offset.toString(16)}`,
      severity: ins.flags.length || ins.magic ? "high" : "medium",
      detail: `第 ${g.beforeFrameIndex} 帧前存在 ${g.length} 字节异常间隙` +
        (ins.utf8 ? `，文本：${JSON.stringify(ins.utf8)}` : ins.magic ? `，魔数：${ins.magic.desc || ins.magic.ext}` : ""),
      text: ins.utf8 || ins.asciiRuns.join(" | "),
      hex: ins.hex,
    });
  }

  if (trailerBytes.length > 0) {
    const ins = trailerInspection;
    findings.push({
      source: `末帧后尾部数据 @0x${trailerOffset.toString(16)}`,
      severity: ins.flags.length || ins.magic || ins.embeddedMagic || ins.utf8 ? "high" : "medium",
      detail: `末帧后存在 ${trailerBytes.length} 字节尾部附加数据` +
        (ins.magic ? `，魔数：${ins.magic.desc || ins.magic.ext}` :
          ins.embeddedMagic ? `，偏移 +${ins.embeddedMagic.offset} 发现魔数：${ins.embeddedMagic.desc || ins.embeddedMagic.ext}` : "") +
        (ins.utf8 ? `，文本：${JSON.stringify(ins.utf8)}` : ins.asciiRuns.length ? `，可读串：${ins.asciiRuns.slice(0, 3).map((s) => JSON.stringify(s)).join(", ")}` : ""),
      text: ins.utf8 || ins.asciiRuns.join(" | "),
      hex: ins.hex,
    });
  }

  if (postId3v1Inspection) {
    findings.push({
      source: `ID3v1 后追加数据 @0x${postId3v1Offset.toString(16)}`,
      severity: "high",
      detail: `ID3v1 标签后发现 ${postId3v1Trailer.length} 字节附加数据` +
        (postId3v1Inspection.utf8 ? `，文本：${JSON.stringify(postId3v1Inspection.utf8)}` : ""),
      text: postId3v1Inspection.utf8 || postId3v1Inspection.asciiRuns.join(" | "),
      hex: postId3v1Inspection.hex,
    });
  }

  return {
    ok: true,
    totalBytes: bytes.length,
    frameCount: frames.length,
    truncated,
    isVbr: Object.keys(bitrateCounts).length > 1 || !!xingInfo,
    durationSec: +totalDurationSec.toFixed(3),
    summary: {
      versions: versionCounts,
      layers: layerCounts,
      bitratesKbps: bitrateCounts,
      sampleRatesHz: sampleRateCounts,
      channelModes: channelCounts,
      firstFrameOffset: frames[0].offset,
      lastFrameEnd,
    },
    id3v2: id3v2
      ? {
          ...id3v2,
          paddingNonZeroLength: id3v2.paddingNonZero.length,
          paddingNonZeroInspection: id3v2.paddingNonZero.length ? inspectPayloadBytes(id3v2.paddingNonZero) : null,
        }
      : null,
    id3v1,
    xingInfo: xingInfo
      ? {
          ...xingInfo,
          ancillaryNonZeroLength: xingInfo.ancillaryNonZero.length,
          ancillaryInspection: xingInfo.ancillaryNonZero.length ? inspectPayloadBytes(xingInfo.ancillaryNonZero) : null,
        }
      : null,
    bitstreams,
    gaps,
    trailer: {
      offset: trailerOffset,
      length: trailerBytes.length,
      bytes: trailerBytes,
      inspection: trailerInspection,
      postId3v1Offset,
      postId3v1Length: postId3v1Trailer.length,
      postId3v1Inspection,
    },
    findings,
    sampleFrames: frames.slice(0, 8).map((f, idx) => ({
      index: idx,
      offset: f.offset,
      length: f.frameLength,
      version: f.version,
      layer: f.layer,
      bitrateKbps: f.bitrateKbps,
      sampleRate: f.sampleRate,
      paddingBit: f.paddingBit,
      privateBit: f.privateBit,
      copyrightBit: f.copyrightBit,
      originalBit: f.originalBit,
      channelMode: f.channelModeName,
      hasCrc: f.hasCrc,
    })),
  };
}

function formatReport(res) {
  if (!res.ok) {
    return `[MP3 帧位与结构分析] 解析失败：${res.error}（输入 ${res.totalBytes} 字节）`;
  }
  const lines = [];
  lines.push(`=== MP3 帧位与结构隐写分析报告 ===`);
  lines.push(`文件总大小：${res.totalBytes} 字节 | 解析帧数：${res.frameCount}${res.truncated ? "（已达帧数上限截断）" : ""} | 码率类型：${res.isVbr ? "VBR" : "CBR"} | 估算时长：${res.durationSec}s`);
  lines.push(`版本分布：${JSON.stringify(res.summary.versions)} | 层级：${JSON.stringify(res.summary.layers)}`);
  lines.push(`码率分布 (kbps)：${JSON.stringify(res.summary.bitratesKbps)} | 采样率 (Hz)：${JSON.stringify(res.summary.sampleRatesHz)}`);
  lines.push(`声道模式：${JSON.stringify(res.summary.channelModes)} | 音频流区间：0x${res.summary.firstFrameOffset.toString(16)} .. 0x${res.summary.lastFrameEnd.toString(16)}`);

  if (res.findings.length > 0) {
    lines.push("");
    lines.push(`★ 重点异常与隐写线索（共 ${res.findings.length} 项）：`);
    for (const f of res.findings) {
      lines.push(`  [${f.severity.toUpperCase()}] ${f.source}：${f.detail}`);
    }
  } else {
    lines.push("");
    lines.push("• 未检出显著高置信度隐写文本或文件魔数。");
  }

  lines.push("");
  lines.push("--- 标签与 VBR 附属块 ---");
  if (res.id3v2) {
    lines.push(`ID3v2：${res.id3v2.version}，总长 ${res.id3v2.totalSize} 字节，标签帧 ${res.id3v2.frames.length} 个，填充区 ${res.id3v2.paddingBytes} 字节（非零 ${res.id3v2.paddingNonZeroLength} 字节）`);
    for (const fr of res.id3v2.frames.slice(0, 12)) {
      lines.push(`  · ${fr.id} (${fr.size}B): ${fr.value}`);
    }
  } else {
    lines.push("ID3v2：无");
  }

  if (res.xingInfo) {
    lines.push(`VBR 头：${res.xingInfo.tag} @0x${res.xingInfo.offset.toString(16)}` +
      (res.xingInfo.lameVersion ? ` | 编码器：${res.xingInfo.lameVersion}` : "") +
      (res.xingInfo.frameCount != null ? ` | 标称帧数：${res.xingInfo.frameCount}` : "") +
      (res.xingInfo.byteCount != null ? ` | 标称字节数：${res.xingInfo.byteCount}` : "") +
      ` | ancillary 非零：${res.xingInfo.ancillaryNonZeroLength} 字节`);
  }

  if (res.id3v1) {
    lines.push(`ID3v1：${res.id3v1.version} @0x${res.id3v1.offset.toString(16)} | Title=${JSON.stringify(res.id3v1.title)} Artist=${JSON.stringify(res.id3v1.artist)} Comment=${JSON.stringify(res.id3v1.comment)}`);
  } else {
    lines.push("ID3v1：无");
  }

  lines.push("");
  lines.push("--- 逐帧比特位通道 ---");
  for (const key of ["privateBit", "paddingBit", "copyrightBit", "originalBit", "sideInfoPrivateBits"]) {
    const ch = res.bitstreams[key];
    lines.push(`[${key}] 共 ${ch.totalBits} bit（1=${ch.ones}, 0=${ch.zeros}, 1占比=${(ch.oneRatio * 100).toFixed(1)}%）`);
    lines.push(`  比特流：${ch.bitString}`);
    for (const [ord, dec] of Object.entries(ch.decodings)) {
      if (dec.length === 0) continue;
      let summaryLine = `  8-bit (${ord}) [${dec.length}B] hex=${dec.hex}`;
      if (dec.utf8) summaryLine += ` | UTF-8=${JSON.stringify(dec.utf8)}`;
      else if (dec.asciiRuns.length) summaryLine += ` | ASCII=${dec.asciiRuns.slice(0, 3).map((x) => JSON.stringify(x)).join(", ")}`;
      if (dec.magic) summaryLine += ` | 魔数=${dec.magic.desc || dec.magic.ext}`;
      lines.push(summaryLine);
    }
    if (ch.alignedHint) {
      lines.push(`  对齐命中 (bitOffset=${ch.alignedHint.bitOffset}, ${ch.alignedHint.bitOrder})：${JSON.stringify(ch.alignedHint.utf8 || ch.alignedHint.asciiRuns.join(" | "))}`);
    }
  }

  lines.push("");
  lines.push("--- 帧间间隙与末帧尾部附加数据 ---");
  if (res.gaps.length) {
    for (const g of res.gaps.slice(0, 10)) {
      lines.push(`间隙 @0x${g.offset.toString(16)} (${g.length}B, 第 ${g.beforeFrameIndex} 帧前)：hex=${g.inspection.hex}` +
        (g.inspection.utf8 ? ` | UTF-8=${JSON.stringify(g.inspection.utf8)}` : ""));
    }
  } else {
    lines.push("帧间间隙：无");
  }
  if (res.trailer.length > 0) {
    const ins = res.trailer.inspection;
    lines.push(`尾部附加数据 @0x${res.trailer.offset.toString(16)} (${res.trailer.length}B)：hex=${ins.hex}` +
      (ins.utf8 ? ` | UTF-8=${JSON.stringify(ins.utf8)}` : "") +
      (ins.magic ? ` | 魔数=${ins.magic.desc || ins.magic.ext}` : "") +
      (ins.embeddedMagic ? ` | 偏移+${ins.embeddedMagic.offset}魔数=${ins.embeddedMagic.desc || ins.embeddedMagic.ext}` : ""));
  } else {
    lines.push("尾部附加数据：无");
  }

  return lines.join("\n");
}

function mp3FrameAnalyzeRun(text, p = {}) {
  const bytes = inputToBytes(text, p);
  const res = analyzeMp3Frames(bytes, {
    bitOrder: p.bitOrder || "msb",
    maxFrames: p.maxFrames,
  });

  if (p.outputFormat === "json") {
    const clean = { ...res };
    if (clean.trailer) {
      const { bytes: _omit, ...restTrailer } = clean.trailer;
      clean.trailer = restTrailer;
    }
    if (clean.id3v2) {
      const { paddingNonZero: _omit2, ...restId3 } = clean.id3v2;
      clean.id3v2 = restId3;
    }
    if (clean.xingInfo) {
      const { ancillaryNonZero: _omit3, ...restXing } = clean.xingInfo;
      clean.xingInfo = restXing;
    }
    return JSON.stringify(clean, null, 2);
  }

  const report = formatReport(res);
  const files = [];
  if (res.ok && res.trailer && res.trailer.bytes && res.trailer.bytes.length > 0) {
    const ext = (res.trailer.inspection.magic && res.trailer.inspection.magic.ext) || "bin";
    const mime = (res.trailer.inspection.magic && res.trailer.inspection.magic.mime) || "application/octet-stream";
    files.push({
      name: `mp3_trailer.${ext}`,
      mime,
      bytes: new Uint8Array(res.trailer.bytes),
    });
  }
  return files.length ? { text: report, files } : report;
}

function mp3FrameAnalyzeOp(text, p = {}) {
  const bytes = inputToBytes(text, p);
  const res = analyzeMp3Frames(bytes, {
    bitOrder: p.bitOrder || "msb",
    maxFrames: p.maxFrames,
  });

  const clean = { ...res };
  if (clean.trailer) {
    const { bytes: _omit, ...restTrailer } = clean.trailer;
    clean.trailer = restTrailer;
  }
  if (clean.id3v2) {
    const { paddingNonZero: _omit2, ...restId3 } = clean.id3v2;
    clean.id3v2 = restId3;
  }
  if (clean.xingInfo) {
    const { ancillaryNonZero: _omit3, ...restXing } = clean.xingInfo;
    clean.xingInfo = restXing;
  }

  const files = [];
  let trailerBytes = null;
  if (res.ok && res.trailer && res.trailer.bytes && res.trailer.bytes.length > 0) {
    const ext = (res.trailer.inspection.magic && res.trailer.inspection.magic.ext) || "bin";
    const mime = (res.trailer.inspection.magic && res.trailer.inspection.magic.mime) || "application/octet-stream";
    trailerBytes = new Uint8Array(res.trailer.bytes);
    files.push({
      name: `mp3_trailer.${ext}`,
      mime,
      bytes: trailerBytes,
    });
  }

  const outText = p.outputFormat === "json" ? JSON.stringify(clean, null, 2) : formatReport(res);
  if (!res.ok) {
    return {
      status: "error",
      error: { code: "MP3_PARSE_ERROR", message: res.error || "非有效 MP3 文件" },
      text: outText,
    };
  }
  return {
    status: "ok",
    text: outText,
    ...(files.length ? { files } : {}),
    ...(trailerBytes ? { bytes: trailerBytes } : {}),
    json: clean,
  };
}

register({
  id: "mp3FrameAnalyze",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:forensics", "domain:steganography", "data:audio", "purpose:inspection"],
  cat: "audio",
  name: "MP3 帧位与结构隐写分析",
  desc: "纯前端解析 ID3v2/ID3v1 标签、MPEG-1/2/2.5 Layer III 逐帧头（private/padding/copyright/original 位与边信息）、Xing/Info/LAME ancillary 字节及末帧尾挂数据，自动还原 ASCII/UTF-8 隐藏文本与文件魔数。",
  acceptsBytes: true,
  params: [
    {
      key: "bitOrder",
      label: "比特组字节位序",
      labelKey: "op.mp3FrameAnalyze.param.bitOrder",
      type: "select",
      default: "msb",
      options: [
        { value: "msb", label: "MSB-first（高位优先，默认）" },
        { value: "lsb", label: "LSB-first（低位优先）" },
        { value: "both", label: "两者同时尝试" },
      ],
    },
    {
      key: "maxFrames",
      label: "最大解析帧数",
      labelKey: "op.mp3FrameAnalyze.param.maxFrames",
      type: "number",
      default: DEFAULT_MAX_FRAMES,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.mp3FrameAnalyze.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读分析报告" },
        { value: "json", label: "结构化 JSON" },
      ],
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "分析报告", format: "text", source: "text" },
      { key: "meta", label: "结构与帧信息 (JSON)", format: "json", source: "json", optional: true },
      { key: "trailerBytes", label: "尾部附加字节", format: "bytes", source: "bytes", optional: true },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  run: mp3FrameAnalyzeOp,
});

export { mp3FrameAnalyzeRun };
