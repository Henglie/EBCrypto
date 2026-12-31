/*
 * openPuffTool.js — OpenPuff Multi-Carrier Forensic Inspector & 3-Password Scattered-LSB Workbench (cat:'stegoFile').
 *
 * Capabilities:
 *   1) inspect : Parses OpenPuff-class carrier formats (BMP, PNG, JPEG, WAV, MP3, PDF, MP4/3GP, FLV, SWF, AIFF),
 *                estimates payload capacity across bit-selection levels (1/2/4 bpc), computes LSB balance & chi-square
 *                indicators on uncompressed carriers, and flags trailing bytes / non-standard chunks / flags.
 *   2) hide    : Pure-JS 3-password (A/B/C) multi-layer steganography workbench for 24/32-bit BMP & 16-bit PCM WAV:
 *                iterated SHA-256 KDF -> authenticated OPWB frame (HMAC-SHA256) -> SHA-256 CTR encryption & whitening
 *                -> deterministic keyed Fisher-Yates bit scattering -> carrier LSB embedding.
 *   3) unhide  : Reverses permutation, whitening, and encryption using passwords A/B/C, verifies OPWB magic and
 *                16-byte HMAC-SHA256 tag (failing closed on wrong password or tampering), and restores the payload.
 *
 * Cleanroom Apache-2.0 implementation; zero UI/DOM/Node dependencies.
 */
import { register } from "./registry.js";
import { hexToBytes, b64ToBytes, bytesToHex, sniffMagic } from "./bytesIo.js";
import { entropy } from "./magic/scorer.js";

export const OPWB_MAGIC = Object.freeze([0x4f, 0x50, 0x57, 0x42]); // "OPWB"
export const OPWB_VERSION = 1;
export const OPWB_HEADER_SIZE = 26; // 4 magic + 1 ver + 1 level + 4 len + 16 mac

const VALID_MODES = Object.freeze(["inspect", "hide", "unhide"]);
const VALID_INPUT_ENCS = Object.freeze(["auto", "hex", "base64"]);
const VALID_LEVELS = Object.freeze([1, 2, 4]);
const te = new TextEncoder();
const td = new TextDecoder("utf-8", { fatal: false });

function makeError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// ============================================================
// Self-contained Pure-JS SHA-256 & HMAC-SHA256 (FIPS 180-4 / RFC 2104)
// ============================================================
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(msg) {
  const data = msg instanceof Uint8Array ? msg : new Uint8Array(msg);
  const len = data.length;
  const totalLen = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(totalLen);
  buf.set(data, 0);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  const hiBits = Math.floor(len / 0x20000000);
  const loBits = (len << 3) >>> 0;
  dv.setUint32(totalLen - 8, hiBits, false);
  dv.setUint32(totalLen - 4, loBits, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < totalLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ ((~e) & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, h0, false); odv.setUint32(4, h1, false); odv.setUint32(8, h2, false); odv.setUint32(12, h3, false);
  odv.setUint32(16, h4, false); odv.setUint32(20, h5, false); odv.setUint32(24, h6, false); odv.setUint32(28, h7, false);
  return out;
}

function hmacSha256(key, msg) {
  let k = key instanceof Uint8Array ? key : new Uint8Array(key);
  if (k.length > 64) k = sha256(k);
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  ipad.fill(0x36); opad.fill(0x5c);
  for (let i = 0; i < k.length; i++) {
    ipad[i] ^= k[i];
    opad[i] ^= k[i];
  }
  const inner = new Uint8Array(64 + msg.length);
  inner.set(ipad, 0); inner.set(msg, 64);
  const hInner = sha256(inner);
  const outer = new Uint8Array(64 + 32);
  outer.set(opad, 0); outer.set(hInner, 64);
  return sha256(outer);
}

function concatBytes(...parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

function u32be(n) {
  const b = new Uint8Array(4);
  b[0] = (n >>> 24) & 0xff; b[1] = (n >>> 16) & 0xff; b[2] = (n >>> 8) & 0xff; b[3] = n & 0xff;
  return b;
}

/** Multi-layer 3-password KDF producing independent enc/perm/white/mac keys. */
function deriveLayerKeys(passA, passB, passC) {
  const a = String(passA ?? "");
  const b = String(passB ?? "");
  const c = String(passC ?? "");
  if (!a.length) throw makeError("OPENPUFF_MISSING_PASSWORD", "主口令 A 不能为空。");
  const seed = concatBytes(
    te.encode("OPWB-KDF-v1|A:"), te.encode(a),
    te.encode("|B:"), te.encode(b),
    te.encode("|C:"), te.encode(c),
  );
  // Iterated key stretching (2048 rounds of HMAC-SHA256)
  let master = sha256(seed);
  for (let i = 0; i < 2048; i++) {
    master = hmacSha256(master, concatBytes(seed, u32be(i)));
  }
  return {
    encKey: hmacSha256(master, te.encode("enc")),
    permKey: hmacSha256(master, te.encode("perm")),
    whiteKey: hmacSha256(master, te.encode("white")),
    macKey: hmacSha256(master, te.encode("mac")),
  };
}

/** Deterministic SHA-256 CTR keystream for encryption + whitening. */
function keystreamBytes(encKey, whiteKey, length) {
  const out = new Uint8Array(length);
  let off = 0;
  let ctr = 0;
  while (off < length) {
    const blkEnc = hmacSha256(encKey, u32be(ctr));
    const blkWh = hmacSha256(whiteKey, u32be(ctr ^ 0x9e3779b9));
    const take = Math.min(32, length - off);
    for (let i = 0; i < take; i++) out[off + i] = blkEnc[i] ^ blkWh[i];
    off += take;
    ctr++;
  }
  return out;
}

/** Deterministic keyed CSPRNG for Fisher-Yates slot permutation (no Math.random). */
function createKeyedPrng(permKey) {
  let ctr = 0;
  let pool = new Uint8Array(0);
  let pos = 0;
  const nextU32 = () => {
    if (pos + 4 > pool.length) {
      pool = hmacSha256(permKey, u32be(ctr++));
      pos = 0;
    }
    const v = ((pool[pos] << 24) | (pool[pos + 1] << 16) | (pool[pos + 2] << 8) | pool[pos + 3]) >>> 0;
    pos += 4;
    return v;
  };
  return { nextU32 };
}

/** Partial Fisher-Yates shuffle returning `count` unique slot indices from `[0, totalSlots)`. */
function selectPermutedSlots(totalSlots, count, permKey) {
  if (count > totalSlots) {
    throw makeError("OPENPUFF_CAPACITY_EXCEEDED", `载荷超出载体容量：需要 ${count} 槽位，可用 ${totalSlots} 槽位。`);
  }
  const prng = createKeyedPrng(permKey);
  const swaps = new Map();
  const out = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const rem = totalSlots - i;
    const j = i + (prng.nextU32() % rem);
    const vi = swaps.has(i) ? swaps.get(i) : i;
    const vj = swaps.has(j) ? swaps.get(j) : j;
    out[i] = vj;
    swaps.set(j, vi);
  }
  return out;
}

// ============================================================
// Carrier Parsers (BMP, PNG, JPEG, WAV, MP3, PDF, MP4, FLV, SWF, AIFF)
// ============================================================
function readU16LE(b, o) { return b[o] | (b[o + 1] << 8); }
function readU32LE(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function readI32LE(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) | 0; }
function readU32BE(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }

function parseBmpCarrier(bytes) {
  if (bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) return null;
  const declaredSize = readU32LE(bytes, 2);
  const pixelOffset = readU32LE(bytes, 10);
  const dibSize = readU32LE(bytes, 14);
  if (dibSize < 40 || pixelOffset < 54 || pixelOffset >= bytes.length) return null;
  const width = readI32LE(bytes, 18);
  const rawHeight = readI32LE(bytes, 22);
  const height = Math.abs(rawHeight);
  const bpp = readU16LE(bytes, 28);
  const compression = readU32LE(bytes, 30);
  if (width <= 0 || height <= 0) return null;
  const bytesPerPixel = bpp === 24 ? 3 : (bpp === 32 ? 4 : 0);
  const rowBytes = width * bytesPerPixel;
  const stride = bytesPerPixel ? ((rowBytes + 3) & ~3) : 0;
  const dataEnd = bytesPerPixel ? pixelOffset + stride * height : declaredSize;
  const trailingBytes = Math.max(0, bytes.length - Math.min(bytes.length, Math.max(declaredSize, dataEnd)));
  const usable = compression === 0 && (bpp === 24 || bpp === 32) && dataEnd <= bytes.length;
  const channelBytes = usable ? width * height * 3 : 0; // RGB channels only (skip alpha & row padding)
  return {
    format: "BMP",
    ext: "bmp",
    mime: "image/bmp",
    width,
    height,
    bpp,
    compression,
    pixelOffset,
    stride,
    bytesPerPixel,
    dataEnd,
    trailingBytes,
    writable: usable,
    channelBytes,
  };
}

function parseWavCarrier(bytes) {
  if (bytes.length < 44) return null;
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== "RIFF") return null;
  if (String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) !== "WAVE") return null;
  const riffSize = readU32LE(bytes, 4);
  const riffEnd = Math.min(bytes.length, 8 + riffSize);
  let pos = 12;
  let fmt = null;
  let dataChunk = null;
  const extraChunks = [];
  while (pos + 8 <= riffEnd) {
    const id = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    const size = readU32LE(bytes, pos + 4);
    const start = pos + 8;
    const end = Math.min(riffEnd, start + size);
    if (id === "fmt " && end - start >= 16) {
      fmt = {
        audioFormat: readU16LE(bytes, start),
        channels: readU16LE(bytes, start + 2),
        sampleRate: readU32LE(bytes, start + 4),
        bitsPerSample: readU16LE(bytes, start + 14),
      };
    } else if (id === "data") {
      dataChunk = { offset: start, size: end - start };
    } else {
      extraChunks.push({ id, offset: pos, size });
    }
    pos = start + size + (size & 1);
  }
  const trailingBytes = Math.max(0, bytes.length - riffEnd);
  const writable = Boolean(fmt && fmt.audioFormat === 1 && fmt.bitsPerSample === 16 && dataChunk && dataChunk.size >= 64);
  const sampleCount = writable ? Math.floor(dataChunk.size / 2) : 0;
  return {
    format: "WAV",
    ext: "wav",
    mime: "audio/wav",
    fmt,
    dataChunk,
    extraChunks,
    trailingBytes,
    writable,
    channelBytes: sampleCount, // low byte of each 16-bit LE PCM sample
  };
}

function parsePngCarrier(bytes) {
  if (bytes.length < 33) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) if (bytes[i] !== sig[i]) return null;
  let pos = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0;
  const chunks = [];
  let iendEnd = bytes.length;
  while (pos + 12 <= bytes.length) {
    const len = readU32BE(bytes, pos);
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    const dataStart = pos + 8;
    const nextPos = dataStart + len + 4;
    if (nextPos > bytes.length) break;
    chunks.push({ type, len, offset: pos });
    if (type === "IHDR" && len >= 13) {
      width = readU32BE(bytes, dataStart);
      height = readU32BE(bytes, dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
    }
    pos = nextPos;
    if (type === "IEND") { iendEnd = pos; break; }
  }
  const stdChunks = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "cHRM", "gAMA", "iCCP", "sBIT", "sRGB", "tEXt", "zTXt", "iTXt", "bKGD", "hIST", "pHYs", "sPLT", "tIME"]);
  const nonStandard = chunks.filter((c) => !stdChunks.has(c.type)).map((c) => c.type);
  const channels = colorType === 6 ? 4 : (colorType === 2 ? 3 : (colorType === 4 ? 2 : 1));
  return {
    format: "PNG",
    ext: "png",
    mime: "image/png",
    width,
    height,
    bitDepth,
    colorType,
    chunkCount: chunks.length,
    nonStandard,
    trailingBytes: Math.max(0, bytes.length - iendEnd),
    writable: false,
    channelBytes: width * height * Math.min(3, channels),
  };
}

function parseJpegCarrier(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let pos = 2;
  let width = 0, height = 0, components = 0, progressive = false;
  let eoiEnd = bytes.length;
  let comments = 0;
  while (pos + 2 <= bytes.length) {
    if (bytes[pos] !== 0xff) { pos++; continue; }
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) break;
    const marker = bytes[pos++];
    if (marker === 0xd9) { eoiEnd = pos; break; }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) continue;
    if (pos + 2 > bytes.length) break;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > bytes.length) break;
    if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && segLen >= 8) {
      progressive = marker === 0xc2;
      height = (bytes[pos + 3] << 8) | bytes[pos + 4];
      width = (bytes[pos + 5] << 8) | bytes[pos + 6];
      components = bytes[pos + 7];
    } else if (marker === 0xfe) {
      comments++;
    }
    if (marker === 0xda) {
      // Scan until EOI
      let p = pos + segLen;
      while (p + 1 < bytes.length) {
        if (bytes[p] === 0xff && bytes[p + 1] === 0xd9) { eoiEnd = p + 2; break; }
        p++;
      }
      break;
    }
    pos += segLen;
  }
  return {
    format: "JPEG",
    ext: "jpg",
    mime: "image/jpeg",
    width,
    height,
    components,
    progressive,
    comments,
    trailingBytes: Math.max(0, bytes.length - eoiEnd),
    writable: false,
    channelBytes: Math.floor((width * height) / 16), // rough DCT AC capacity estimate
  };
}

function parsePdfCarrier(bytes) {
  const head = td.decode(bytes.subarray(0, Math.min(32, bytes.length)));
  const m = head.match(/^%PDF-(\d+\.\d+)/);
  if (!m) return null;
  const text = td.decode(bytes.subarray(0, Math.min(bytes.length, 2 * 1024 * 1024)));
  const eofMatches = [...text.matchAll(/%%EOF/g)];
  const lastEof = eofMatches.length ? eofMatches[eofMatches.length - 1].index + 5 : bytes.length;
  const flateCount = (text.match(/\/FlateDecode/g) || []).length;
  const commentLines = (text.match(/(?:^|\n)%[^\r\n]*/g) || []).length;
  return {
    format: "PDF",
    ext: "pdf",
    mime: "application/pdf",
    pdfVersion: m[1],
    eofCount: eofMatches.length,
    flateStreams: flateCount,
    commentLines,
    trailingBytes: Math.max(0, bytes.length - lastEof),
    writable: false,
    channelBytes: flateCount * 16,
  };
}

function parseMp3Carrier(bytes) {
  let pos = 0;
  let id3v2Size = 0;
  if (bytes.length >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    id3v2Size = 10 + ((bytes[6] & 0x7f) << 21 | (bytes[7] & 0x7f) << 14 | (bytes[8] & 0x7f) << 7 | (bytes[9] & 0x7f));
    pos = Math.min(bytes.length, id3v2Size);
  }
  const hasSync = pos + 4 <= bytes.length && bytes[pos] === 0xff && (bytes[pos + 1] & 0xe0) === 0xe0;
  if (!id3v2Size && !hasSync) return null;
  let frames = 0;
  let privateSet = 0;
  let paddingSet = 0;
  const brTable1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
  const srTable1 = [44100, 48000, 32000, 0];
  let cur = pos;
  while (cur + 4 <= bytes.length && frames < 50000) {
    if (bytes[cur] !== 0xff || (bytes[cur + 1] & 0xe0) !== 0xe0) { cur++; continue; }
    const ver = (bytes[cur + 1] >> 3) & 3;
    const layer = (bytes[cur + 1] >> 1) & 3;
    const brIdx = (bytes[cur + 2] >> 4) & 0xf;
    const srIdx = (bytes[cur + 2] >> 2) & 3;
    const pad = (bytes[cur + 2] >> 1) & 1;
    const priv = bytes[cur + 2] & 1;
    if (ver === 1 || layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) { cur++; continue; }
    const br = brTable1[brIdx] * 1000;
    const sr = srTable1[srIdx];
    const frameLen = Math.floor((144 * br) / sr) + pad;
    if (frameLen < 24 || cur + frameLen > bytes.length) break;
    frames++;
    if (priv) privateSet++;
    if (pad) paddingSet++;
    cur += frameLen;
  }
  const hasId3v1 = bytes.length >= 128 && String.fromCharCode(bytes[bytes.length - 128], bytes[bytes.length - 127], bytes[bytes.length - 126]) === "TAG";
  const trailingBytes = Math.max(0, bytes.length - cur - (hasId3v1 ? 128 : 0));
  return {
    format: "MP3",
    ext: "mp3",
    mime: "audio/mpeg",
    id3v2Size,
    frames,
    privateSet,
    paddingSet,
    hasId3v1,
    trailingBytes,
    writable: false,
    channelBytes: frames,
  };
}

function parseIsoBmffCarrier(bytes) {
  if (bytes.length < 12) return null;
  const tag = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (tag !== "ftyp") return null;
  const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  const boxes = [];
  let pos = 0;
  let freeBytes = 0;
  while (pos + 8 <= bytes.length && boxes.length < 128) {
    const size = readU32BE(bytes, pos);
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    if (size < 8 || pos + size > bytes.length) break;
    boxes.push({ type, size, offset: pos });
    if (type === "free" || type === "skip") freeBytes += size - 8;
    pos += size;
  }
  return {
    format: brand.startsWith("3gp") ? "3GP" : "MP4",
    ext: brand.startsWith("3gp") ? "3gp" : "mp4",
    mime: "video/mp4",
    brand,
    boxCount: boxes.length,
    freeBytes,
    trailingBytes: Math.max(0, bytes.length - pos),
    writable: false,
    channelBytes: freeBytes,
  };
}

function parseCarrier(bytes) {
  return (
    parseBmpCarrier(bytes) ||
    parseWavCarrier(bytes) ||
    parsePngCarrier(bytes) ||
    parseJpegCarrier(bytes) ||
    parsePdfCarrier(bytes) ||
    parseIsoBmffCarrier(bytes) ||
    parseMp3Carrier(bytes) ||
    null
  );
}

// ============================================================
// Carrier Slot Mapping & LSB Statistics (BMP 24/32-bit, WAV 16-bit PCM)
// ============================================================
function carrierSlotOffset(carrier, slotIndex) {
  if (carrier.format === "BMP") {
    const pixelIdx = Math.floor(slotIndex / 3);
    const ch = slotIndex % 3;
    const row = Math.floor(pixelIdx / carrier.width);
    const col = pixelIdx % carrier.width;
    return carrier.pixelOffset + row * carrier.stride + col * carrier.bytesPerPixel + ch;
  }
  if (carrier.format === "WAV") {
    // Low byte of each 16-bit little-endian PCM sample
    return carrier.dataChunk.offset + slotIndex * 2;
  }
  throw makeError("OPENPUFF_UNSUPPORTED_WRITE_CARRIER", `当前格式 ${carrier.format} 仅支持 inspect 分析；hide/unhide 支持无损 24/32-bit BMP 与 16-bit PCM WAV。`);
}

function computeLsbStats(bytes, carrier) {
  if (!carrier || !carrier.writable || carrier.channelBytes <= 0) return null;
  const sampleN = Math.min(carrier.channelBytes, 65536);
  let ones = 0;
  const pairCounts = new Uint32Array(256);
  for (let i = 0; i < sampleN; i++) {
    const v = bytes[carrierSlotOffset(carrier, i)];
    ones += v & 1;
    pairCounts[v]++;
  }
  let chi2 = 0;
  let df = 0;
  for (let p = 0; p < 128; p++) {
    const e = (pairCounts[2 * p] + pairCounts[2 * p + 1]) / 2;
    if (e >= 5) {
      const d = pairCounts[2 * p] - e;
      chi2 += (2 * d * d) / e;
      df++;
    }
  }
  return {
    sampledSlots: sampleN,
    lsbOneRatio: +(ones / sampleN).toFixed(4),
    chiSquare: +chi2.toFixed(2),
    chiDf: df,
  };
}

// ============================================================
// Core Pure Functions: Inspect / Hide / Unhide
// ============================================================
export function inspectOpenPuffCarrier(rawBytes) {
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes || []);
  if (!bytes.length) throw makeError("OPENPUFF_EMPTY_INPUT", "输入为空：请拖入载体文件或提供 Hex / Base64 数据。");
  const carrier = parseCarrier(bytes);
  const magic = sniffMagic(bytes);
  const lsbStats = carrier && carrier.writable ? computeLsbStats(bytes, carrier) : null;
  const ent = +entropy(bytes.subarray(0, Math.min(bytes.length, 262144))).toFixed(4);
  const cap1 = carrier ? Math.max(0, Math.floor((carrier.channelBytes * 1) / 8) - OPWB_HEADER_SIZE) : 0;
  const cap2 = carrier ? Math.max(0, Math.floor((carrier.channelBytes * 2) / 8) - OPWB_HEADER_SIZE) : 0;
  const cap4 = carrier ? Math.max(0, Math.floor((carrier.channelBytes * 4) / 8) - OPWB_HEADER_SIZE) : 0;
  const findings = [];
  if (carrier) {
    if (carrier.trailingBytes > 0) findings.push(`尾部附加数据 ${carrier.trailingBytes} B`);
    if (carrier.nonStandard?.length) findings.push(`非标准 PNG 块: ${carrier.nonStandard.join(", ")}`);
    if (carrier.privateSet > 0) findings.push(`MP3 private 位被置位 ${carrier.privateSet}/${carrier.frames} 帧`);
    if (carrier.eofCount > 1) findings.push(`PDF 含 ${carrier.eofCount} 个 %%EOF 增量尾`);
    if (carrier.freeBytes > 0) findings.push(`MP4 free/skip 保留区 ${carrier.freeBytes} B`);
  }
  return {
    totalBytes: bytes.length,
    detectedFormat: carrier ? carrier.format : (magic ? magic.name : "未知格式"),
    openPuffSupported: Boolean(carrier),
    writableWorkbench: Boolean(carrier && carrier.writable),
    carrier,
    capacityBytes: { level1: cap1, level2: cap2, level4: cap4 },
    lsbStats,
    headEntropy: ent,
    findings,
  };
}

export function openPuffWorkbenchHide(carrierBytes, payloadBytes, { passwordA, passwordB = "", passwordC = "", level = 1 } = {}) {
  const bytes = carrierBytes instanceof Uint8Array ? new Uint8Array(carrierBytes) : new Uint8Array(carrierBytes || []);
  const payload = payloadBytes instanceof Uint8Array ? payloadBytes : te.encode(String(payloadBytes ?? ""));
  const lvl = Number(level);
  if (!VALID_LEVELS.includes(lvl)) throw makeError("OPENPUFF_INVALID_LEVEL", "位选择级别必须为 1、2 或 4。");
  const carrier = parseCarrier(bytes);
  if (!carrier || !carrier.writable) {
    throw makeError("OPENPUFF_UNSUPPORTED_WRITE_CARRIER", `仅支持无损 24/32-bit BMP 或 16-bit PCM WAV 嵌入（当前识别为 ${carrier ? carrier.format : "未知格式"}）。`);
  }
  const { encKey, permKey, whiteKey, macKey } = deriveLayerKeys(passwordA, passwordB, passwordC);
  const metaHeader = new Uint8Array(10);
  metaHeader.set(OPWB_MAGIC, 0);
  metaHeader[4] = OPWB_VERSION;
  metaHeader[5] = lvl;
  metaHeader.set(u32be(payload.length), 6);
  const macFull = hmacSha256(macKey, concatBytes(metaHeader, payload));
  const frame = concatBytes(metaHeader, macFull.subarray(0, 16), payload);

  const slotsNeeded = Math.ceil((frame.length * 8) / lvl);
  if (slotsNeeded > carrier.channelBytes) {
    const maxPayload = Math.max(0, Math.floor((carrier.channelBytes * lvl) / 8) - OPWB_HEADER_SIZE);
    throw makeError("OPENPUFF_CAPACITY_EXCEEDED", `载荷过大（${payload.length} B）：当前载体在 level=${lvl} 最多容纳 ${maxPayload} B。`);
  }

  const stream = keystreamBytes(encKey, whiteKey, frame.length);
  const cipherFrame = new Uint8Array(frame.length);
  for (let i = 0; i < frame.length; i++) cipherFrame[i] = frame[i] ^ stream[i];

  const slots = selectPermutedSlots(carrier.channelBytes, slotsNeeded, permKey);
  const mask = (1 << lvl) - 1;
  const clearMask = (~mask) & 0xff;
  let bitPos = 0;
  let modifiedSlots = 0;
  for (let s = 0; s < slotsNeeded; s++) {
    let chunk = 0;
    for (let b = 0; b < lvl; b++) {
      const byteIdx = bitPos >> 3;
      const bitInByte = 7 - (bitPos & 7);
      const bit = byteIdx < cipherFrame.length ? ((cipherFrame[byteIdx] >>> bitInByte) & 1) : 0;
      chunk = (chunk << 1) | bit;
      bitPos++;
    }
    const off = carrierSlotOffset(carrier, slots[s]);
    const oldVal = bytes[off];
    const newVal = (oldVal & clearMask) | chunk;
    if (newVal !== oldVal) modifiedSlots++;
    bytes[off] = newVal;
  }

  return {
    stegoBytes: bytes,
    carrierFormat: carrier.format,
    ext: carrier.ext,
    mime: carrier.mime,
    payloadBytes: payload.length,
    frameBytes: frame.length,
    slotsUsed: slotsNeeded,
    slotsTotal: carrier.channelBytes,
    modifiedSlots,
    level: lvl,
  };
}

export function openPuffWorkbenchUnhide(carrierBytes, { passwordA, passwordB = "", passwordC = "", level = 1 } = {}) {
  const bytes = carrierBytes instanceof Uint8Array ? carrierBytes : new Uint8Array(carrierBytes || []);
  const lvl = Number(level);
  if (!VALID_LEVELS.includes(lvl)) throw makeError("OPENPUFF_INVALID_LEVEL", "位选择级别必须为 1、2 或 4。");
  const carrier = parseCarrier(bytes);
  if (!carrier || !carrier.writable) {
    throw makeError("OPENPUFF_UNSUPPORTED_WRITE_CARRIER", `仅支持无损 24/32-bit BMP 或 16-bit PCM WAV 提取（当前识别为 ${carrier ? carrier.format : "未知格式"}）。`);
  }
  const { encKey, permKey, whiteKey, macKey } = deriveLayerKeys(passwordA, passwordB, passwordC);
  const headerSlots = Math.ceil((OPWB_HEADER_SIZE * 8) / lvl);
  if (headerSlots > carrier.channelBytes) {
    throw makeError("OPENPUFF_CARRIER_TOO_SMALL", "载体容量不足以容纳 OPWB 头部。");
  }

  const readCipherBytes = (slots, byteLen) => {
    const out = new Uint8Array(byteLen);
    let bitPos = 0;
    const mask = (1 << lvl) - 1;
    for (let s = 0; s < slots.length; s++) {
      const chunk = bytes[carrierSlotOffset(carrier, slots[s])] & mask;
      for (let b = lvl - 1; b >= 0; b--) {
        const byteIdx = bitPos >> 3;
        if (byteIdx < byteLen) {
          const bit = (chunk >>> b) & 1;
          out[byteIdx] = (out[byteIdx] << 1) | bit;
        }
        bitPos++;
      }
    }
    return out;
  };

  const hdrSlotIdx = selectPermutedSlots(carrier.channelBytes, headerSlots, permKey);
  const cipherHdr = readCipherBytes(hdrSlotIdx, OPWB_HEADER_SIZE);
  const hdrStream = keystreamBytes(encKey, whiteKey, OPWB_HEADER_SIZE);
  const hdr = new Uint8Array(OPWB_HEADER_SIZE);
  for (let i = 0; i < OPWB_HEADER_SIZE; i++) hdr[i] = cipherHdr[i] ^ hdrStream[i];

  for (let i = 0; i < 4; i++) {
    if (hdr[i] !== OPWB_MAGIC[i]) {
      throw makeError("OPENPUFF_AUTH_FAILED", "未命中 OPWB 魔数：口令 A/B/C、位选择级别不正确，或载体未含 OPWB 隐藏数据。");
    }
  }
  if (hdr[4] !== OPWB_VERSION || hdr[5] !== lvl) {
    throw makeError("OPENPUFF_AUTH_FAILED", "头部版本或位选择级别不匹配。");
  }
  const payloadLen = readU32BE(hdr, 6);
  const totalFrameBytes = OPWB_HEADER_SIZE + payloadLen;
  const totalSlots = Math.ceil((totalFrameBytes * 8) / lvl);
  if (totalSlots > carrier.channelBytes) {
    throw makeError("OPENPUFF_AUTH_FAILED", "头部声明载荷长度超出载体容量（可能口令错误或载体已损毁）。");
  }

  const allSlots = selectPermutedSlots(carrier.channelBytes, totalSlots, permKey);
  const cipherAll = readCipherBytes(allSlots, totalFrameBytes);
  const fullStream = keystreamBytes(encKey, whiteKey, totalFrameBytes);
  const frame = new Uint8Array(totalFrameBytes);
  for (let i = 0; i < totalFrameBytes; i++) frame[i] = cipherAll[i] ^ fullStream[i];

  const metaHeader = frame.subarray(0, 10);
  const expectedMac = frame.subarray(10, 26);
  const payload = frame.subarray(26);
  const actualMac = hmacSha256(macKey, concatBytes(metaHeader, payload)).subarray(0, 16);
  let diff = 0;
  for (let i = 0; i < 16; i++) diff |= expectedMac[i] ^ actualMac[i];
  if (diff !== 0) {
    throw makeError("OPENPUFF_AUTH_FAILED", "HMAC-SHA256 完整性校验失败：口令错误或载体数据已被篡改。");
  }
  return {
    payloadBytes: payload,
    payloadLength: payload.length,
    carrierFormat: carrier.format,
    level: lvl,
  };
}

// ============================================================
// Input Decoder & Registered Operation
// ============================================================
function decodeCarrierInput(text, p) {
  if (p && p.rawBytes && p.rawBytes.length) {
    return p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes);
  }
  const s = String(text ?? "").trim();
  if (!s) throw makeError("OPENPUFF_EMPTY_INPUT", "请拖入载体文件，或输入其 Hex / Base64 / DataURL。");
  const enc = String(p?.inputEnc || "auto").toLowerCase();
  if (!VALID_INPUT_ENCS.includes(enc)) throw makeError("OPENPUFF_INVALID_ENC", `不支持的输入编码：${enc}`);
  if (s.startsWith("data:")) {
    const idx = s.indexOf("base64,");
    if (idx < 0) throw makeError("OPENPUFF_INVALID_INPUT", "仅支持 base64 DataURL。");
    return b64ToBytes(s.slice(idx + 7));
  }
  if (enc === "hex") return hexToBytes(s);
  if (enc === "base64") return b64ToBytes(s);
  const cleanHex = s.replace(/\s+/g, "");
  if (cleanHex.length >= 8 && cleanHex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(cleanHex)) {
    return hexToBytes(cleanHex);
  }
  return b64ToBytes(s);
}

export function openPuffRun(text, p = {}) {
  const mode = String(p.mode || "inspect");
  if (!VALID_MODES.includes(mode)) throw makeError("OPENPUFF_INVALID_MODE", `不支持的模式：${mode}`);
  const carrierBytes = decodeCarrierInput(text, p);
  const level = Number(p.level ?? 1);

  if (mode === "inspect") {
    const info = inspectOpenPuffCarrier(carrierBytes);
    const lines = [
      `载体格式: ${info.detectedFormat} (${info.totalBytes} B)`,
      `OpenPuff 载体类别: ${info.openPuffSupported ? "支持" : "未识别"} | 工作台无损写回: ${info.writableWorkbench ? "支持 (BMP/WAV)" : "仅结构分析"}`,
    ];
    if (info.carrier) {
      const c = info.carrier;
      if (c.width && c.height) lines.push(`图像尺寸: ${c.width}×${c.height}${c.bpp ? ` · ${c.bpp}-bit` : ""}${c.progressive ? " · Progressive" : ""}`);
      if (c.fmt) lines.push(`音频参数: PCM=${c.fmt.audioFormat}, ${c.fmt.channels}ch, ${c.fmt.sampleRate}Hz, ${c.fmt.bitsPerSample}-bit`);
      if (c.frames != null) lines.push(`MP3 帧数: ${c.frames} | ID3v2: ${c.id3v2Size} B | private 置位: ${c.privateSet}`);
      if (c.pdfVersion) lines.push(`PDF 版本: ${c.pdfVersion} | %%EOF: ${c.eofCount} | FlateDecode 流: ${c.flateStreams}`);
      lines.push(`容量估算: Level 1 = ${info.capacityBytes.level1} B | Level 2 = ${info.capacityBytes.level2} B | Level 4 = ${info.capacityBytes.level4} B`);
    }
    if (info.lsbStats) {
      lines.push(`LSB 统计 (${info.lsbStats.sampledSlots} 槽): 1-位比例=${info.lsbStats.lsbOneRatio} | Chi²=${info.lsbStats.chiSquare} (df=${info.lsbStats.chiDf})`);
    }
    lines.push(`头部香农熵: ${info.headEntropy} bits/byte`);
    if (info.findings.length) lines.push(`异常与取证线索: ${info.findings.join("；")}`);
    else lines.push("异常与取证线索: 未发现明显尾部附加或结构异常。");
    return { text: lines.join("\n"), json: info };
  }

  if (mode === "hide") {
    const payloadText = String(p.payload ?? "");
    const payloadEnc = String(p.payloadEnc || "utf8");
    const payloadBytes = payloadEnc === "hex"
      ? hexToBytes(payloadText)
      : (payloadEnc === "base64" ? b64ToBytes(payloadText) : te.encode(payloadText));
    const res = openPuffWorkbenchHide(carrierBytes, payloadBytes, {
      passwordA: p.passwordA,
      passwordB: p.passwordB,
      passwordC: p.passwordC,
      level,
    });
    const outName = `openpuff_stego.${res.ext}`;
    const lines = [
      `嵌入完成: ${res.carrierFormat} (${res.stegoBytes.length} B)`,
      `载荷长度: ${res.payloadBytes} B (认证帧 ${res.frameBytes} B, Level ${res.level})`,
      `离散槽位: ${res.slotsUsed} / ${res.slotsTotal} (实际翻转 ${res.modifiedSlots} 字节)`,
      `导出文件: ${outName}`,
    ];
    return {
      text: lines.join("\n"),
      files: [{ name: outName, bytes: res.stegoBytes, mime: res.mime }],
      json: {
        carrierFormat: res.carrierFormat,
        payloadBytes: res.payloadBytes,
        frameBytes: res.frameBytes,
        slotsUsed: res.slotsUsed,
        slotsTotal: res.slotsTotal,
        modifiedSlots: res.modifiedSlots,
        level: res.level,
      },
    };
  }

  const res = openPuffWorkbenchUnhide(carrierBytes, {
    passwordA: p.passwordA,
    passwordB: p.passwordB,
    passwordC: p.passwordC,
    level,
  });
  const utf8Text = td.decode(res.payloadBytes);
  const printable = !/[\x00-\x08\x0e-\x1f]/.test(utf8Text);
  const lines = [
    `提取成功: ${res.payloadLength} B (来源 ${res.carrierFormat}, Level ${res.level}, HMAC-SHA256 校验通过)`,
    printable ? `\n${utf8Text}` : `\n[Hex] ${bytesToHex(res.payloadBytes)}`,
  ];
  return {
    text: lines.join("\n"),
    files: [{ name: "openpuff_extracted.bin", bytes: res.payloadBytes, mime: "application/octet-stream" }],
    json: {
      carrierFormat: res.carrierFormat,
      payloadLength: res.payloadLength,
      level: res.level,
      hex: bytesToHex(res.payloadBytes.subarray(0, 512)),
    },
  };
}

export const OPENPUFF_OP = {
  id: "openPuffTool",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "inspect" },
  actionModes: [
    { when: { mode: "inspect" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "hide" }, actionKind: "transform", verbs: { run: "encode" } },
    { when: { mode: "unhide" }, actionKind: "transform", verbs: { run: "decode" } },
  ],
  tags: ["domain:steganography", "purpose:extraction", "data:bytes"],
  cat: "stegoFile",
  name: "OpenPuff 多载体隐写与取证",
  desc: "多载体隐写取证与三层口令离散 LSB 工作台：分析 BMP/PNG/JPEG/WAV/MP3/PDF/MP4 载体容量与结构异常，并支持 24/32-bit BMP 与 16-bit PCM WAV 的三口令加白离散嵌入与认证提取。",
  noAuto: true,
  acceptsBytes: true,
  ioPresentation: {
    version: 1,
    input: {
      run: { owner: "operation", defaultView: "text", parameter: "inputEnc" },
    },
  },
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "OpenPuff 分析摘要 JSON" },
      { key: "artifact", source: "bytes", format: "bytes", optional: true, label: "隐写载体或提取载荷字节" },
      { key: "status", source: "status", format: "text", label: "执行状态" },
    ],
  },
  params: [
    {
      key: "mode",
      label: "模式",
      labelKey: "op.openPuffTool.param.mode",
      type: "select",
      default: "inspect",
      options: [
        { value: "inspect", label: "载体结构与容量取证", labelKey: "op.openPuffTool.param.mode.inspect" },
        { value: "hide", label: "三口令离散隐写嵌入（BMP/WAV）", labelKey: "op.openPuffTool.param.mode.hide" },
        { value: "unhide", label: "三口令离散隐写提取（BMP/WAV）", labelKey: "op.openPuffTool.param.mode.unhide" },
      ],
    },
    {
      key: "passwordA",
      label: "口令 A（必填）",
      labelKey: "op.openPuffTool.param.passwordA",
      type: "text",
      default: "",
      sensitive: true,
      placeholder: "主口令 A",
    },
    {
      key: "passwordB",
      label: "口令 B（可选）",
      labelKey: "op.openPuffTool.param.passwordB",
      type: "text",
      default: "",
      sensitive: true,
      placeholder: "第二层口令 B",
    },
    {
      key: "passwordC",
      label: "口令 C（可选）",
      labelKey: "op.openPuffTool.param.passwordC",
      type: "text",
      default: "",
      sensitive: true,
      placeholder: "第三层口令 C",
    },
    {
      key: "level",
      label: "位选择级别",
      labelKey: "op.openPuffTool.param.level",
      type: "select",
      default: "1",
      options: [
        { value: "1", label: "Level 1（1 bit/通道，最低失真）", labelKey: "op.openPuffTool.param.level.1" },
        { value: "2", label: "Level 2（2 bit/通道，平衡容量）", labelKey: "op.openPuffTool.param.level.2" },
        { value: "4", label: "Level 4（4 bit/通道，高容量）", labelKey: "op.openPuffTool.param.level.4" },
      ],
    },
    {
      key: "payload",
      label: "隐藏载荷（hide 模式）",
      labelKey: "op.openPuffTool.param.payload",
      type: "textarea",
      default: "",
      placeholder: "输入要嵌入的明文、Hex 或 Base64",
    },
    {
      key: "payloadEnc",
      label: "载荷编码",
      labelKey: "op.openPuffTool.param.payloadEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.openPuffTool.param.payloadEnc.utf8" },
        { value: "hex", label: "Hex", labelKey: "op.openPuffTool.param.payloadEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.openPuffTool.param.payloadEnc.base64" },
      ],
    },
    {
      key: "inputEnc",
      label: "载体输入编码（文本输入时）",
      labelKey: "op.openPuffTool.param.inputEnc",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动（Hex / Base64 / DataURL）", labelKey: "op.openPuffTool.param.inputEnc.auto" },
        { value: "hex", label: "Hex", labelKey: "op.openPuffTool.param.inputEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.openPuffTool.param.inputEnc.base64" },
      ],
    },
  ],
  run: openPuffRun,
};

register(OPENPUFF_OP);

export default {
  OPWB_MAGIC,
  OPWB_VERSION,
  OPWB_HEADER_SIZE,
  OPENPUFF_OP,
  inspectOpenPuffCarrier,
  openPuffWorkbenchHide,
  openPuffWorkbenchUnhide,
  openPuffRun,
};
