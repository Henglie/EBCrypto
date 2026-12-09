/**
 * Pure ES Module RFC 1950 (zlib) / RFC 1951 (DEFLATE) / RFC 1952 (gzip) codec
 * with IEEE 802.3 CRC-32 forward/inverse register solver and truncation-safe inflate.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

// ---------------------------------------------------------------------------
// IEEE 802.3 CRC-32 Forward & O(1) Inverse Tables
// ---------------------------------------------------------------------------

export const CRC32_INIT_STATE = 0xffffffff;

export const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let bit = 0; bit < 8; bit++) {
      c = (c & 1) !== 0 ? ((c >>> 1) ^ 0xedb88320) >>> 0 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export const CRC32_INV_TOP = (() => {
  const inv = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    inv[(CRC32_TABLE[i] >>> 24) & 0xff] = i;
  }
  return inv;
})();

function toUint8View(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (typeof input === "string") {
    const out = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) out[i] = input.charCodeAt(i) & 0xff;
    return out;
  }
  if (Array.isArray(input)) return Uint8Array.from(input);
  throw new TypeError("Expected Uint8Array, ArrayBuffer, or byte array");
}

/**
 * Computes IEEE 802.3 CRC-32 as an unsigned 32-bit integer.
 * Supports incremental chaining via `seed = crc32(prevChunk)`.
 */
export function crc32(bytes, seed = 0) {
  const buf = toUint8View(bytes);
  let state = ((seed >>> 0) ^ 0xffffffff) >>> 0;
  for (let i = 0; i < buf.length; i++) {
    state = ((state >>> 8) ^ CRC32_TABLE[(state ^ buf[i]) & 0xff]) >>> 0;
  }
  return (state ^ 0xffffffff) >>> 0;
}

/**
 * Computes PNG chunk CRC-32 over the 4-byte chunk type followed by chunk payload bytes.
 */
export function computeChunkCrc(typeBytes4, dataBytes) {
  const t = toUint8View(typeBytes4);
  const d = toUint8View(dataBytes);
  let state = 0xffffffff;
  for (let i = 0; i < 4; i++) {
    state = ((state >>> 8) ^ CRC32_TABLE[(state ^ t[i]) & 0xff]) >>> 0;
  }
  for (let i = 0; i < d.length; i++) {
    state = ((state >>> 8) ^ CRC32_TABLE[(state ^ d[i]) & 0xff]) >>> 0;
  }
  return (state ^ 0xffffffff) >>> 0;
}

/**
 * Advances raw IEEE CRC-32 register `state` forward by one byte.
 */
export function crc32Step(state, byte) {
  return (((state >>> 8) ^ CRC32_TABLE[((state ^ byte) & 0xff)]) >>> 0);
}

/**
 * Advances raw IEEE CRC-32 register `state` forward across a byte slice.
 */
export function crc32UpdateState(state, bytes) {
  const buf = toUint8View(bytes);
  let s = state >>> 0;
  for (let i = 0; i < buf.length; i++) {
    s = ((s >>> 8) ^ CRC32_TABLE[(s ^ buf[i]) & 0xff]) >>> 0;
  }
  return s >>> 0;
}

/**
 * Reverses one known `byte` from raw IEEE CRC-32 register `afterState`.
 */
export function crc32StepBack(afterState, byte) {
  const s = afterState >>> 0;
  const idx = CRC32_INV_TOP[(s >>> 24) & 0xff];
  const prevHi = ((s ^ CRC32_TABLE[idx]) << 8) >>> 0;
  const prevLo = (idx ^ (byte & 0xff)) & 0xff;
  return (prevHi | prevLo) >>> 0;
}

/**
 * Reverses a known byte slice (from last byte back to first) from raw CRC-32 register `afterState`.
 */
export function crc32ReverseState(afterState, bytes) {
  const buf = toUint8View(bytes);
  let s = afterState >>> 0;
  for (let i = buf.length - 1; i >= 0; i--) {
    const idx = CRC32_INV_TOP[(s >>> 24) & 0xff];
    const prevHi = ((s ^ CRC32_TABLE[idx]) << 8) >>> 0;
    const prevLo = (idx ^ buf[i]) & 0xff;
    s = (prevHi | prevLo) >>> 0;
  }
  return s >>> 0;
}

/**
 * Directly computes the unique 4 bytes `[b0, b1, b2, b3]` transitioning raw CRC-32
 * register state `s0` to `s4` in O(1) time.
 */
export function crc32Solve4Bytes(s0, s4) {
  const start = s0 >>> 0;
  const end = s4 >>> 0;

  const i3 = CRC32_INV_TOP[(end >>> 24) & 0xff];
  const s3Hi = ((end ^ CRC32_TABLE[i3]) << 8) >>> 0;
  const i2 = CRC32_INV_TOP[(s3Hi >>> 24) & 0xff];
  const s2Hi = ((s3Hi ^ CRC32_TABLE[i2]) << 8) >>> 0;
  const i1 = CRC32_INV_TOP[(s2Hi >>> 24) & 0xff];
  const s1Hi = ((s2Hi ^ CRC32_TABLE[i1]) << 8) >>> 0;
  const i0 = CRC32_INV_TOP[(s1Hi >>> 24) & 0xff];

  const b0 = ((start & 0xff) ^ i0) & 0xff;
  const s1 = ((start >>> 8) ^ CRC32_TABLE[i0]) >>> 0;
  const b1 = ((s1 & 0xff) ^ i1) & 0xff;
  const s2 = ((s1 >>> 8) ^ CRC32_TABLE[i1]) >>> 0;
  const b2 = ((s2 & 0xff) ^ i2) & 0xff;
  const s3 = ((s2 >>> 8) ^ CRC32_TABLE[i2]) >>> 0;
  const b3 = ((s3 & 0xff) ^ i3) & 0xff;

  return new Uint8Array([b0, b1, b2, b3]);
}

/**
 * Solves in O(1) for the unique 4-byte sequence `X` such that:
 *   `crc32(prefixBytes || X || suffixBytes) === (targetCrc >>> 0)`.
 */
export function crc32Reverse4Bytes(prefixBytes, suffixBytes, targetCrc) {
  const s0 = crc32UpdateState(CRC32_INIT_STATE, prefixBytes);
  const sEnd = ((targetCrc >>> 0) ^ 0xffffffff) >>> 0;
  const s4 = crc32ReverseState(sEnd, suffixBytes);
  return crc32Solve4Bytes(s0, s4);
}

// ---------------------------------------------------------------------------
// RFC 1950 Adler-32
// ---------------------------------------------------------------------------

const ADLER_MOD = 65521;

export function adler32(bytes, seed = 1) {
  const buf = toUint8View(bytes);
  let s1 = seed & 0xffff;
  let s2 = (seed >>> 16) & 0xffff;
  let i = 0;
  const len = buf.length;
  while (i < len) {
    const end = Math.min(i + 5552, len);
    while (i < end) {
      s1 += buf[i++];
      s2 += s1;
    }
    s1 %= ADLER_MOD;
    s2 %= ADLER_MOD;
  }
  return (((s2 << 16) | s1) >>> 0);
}

// ---------------------------------------------------------------------------
// RFC 1951 Tables & Shared Helpers
// ---------------------------------------------------------------------------

const LEN_BASE = new Uint16Array([
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
]);
const LEN_EXTRA = new Uint8Array([
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
]);
const DIST_BASE = new Uint16Array([
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
]);
const DIST_EXTRA = new Uint8Array([
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
]);
const CL_ORDER = new Uint8Array([
  16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
]);

const FAST_BITS = 9;
const FAST_SIZE = 1 << FAST_BITS;
const FAST_MASK = FAST_SIZE - 1;

const DEFAULT_MAX_INFLATE_BYTES = 64 * 1024 * 1024;
const HARD_MAX_INFLATE_BYTES = 128 * 1024 * 1024;

function reverseBits(code, len) {
  let out = 0;
  let v = code;
  for (let i = 0; i < len; i++) {
    out = (out << 1) | (v & 1);
    v >>>= 1;
  }
  return out;
}

function buildInflateTree(lengths, num) {
  const counts = new Int32Array(16);
  let maxLen = 0;
  for (let i = 0; i < num; i++) {
    const l = lengths[i];
    if (l < 0 || l > 15) return null;
    if (l > 0) {
      counts[l]++;
      if (l > maxLen) maxLen = l;
    }
  }
  if (maxLen === 0) {
    return { counts, symbols: new Uint16Array(0), fast: new Int32Array(FAST_SIZE), maxLen: 0 };
  }

  // Validate Kraft inequality (reject over-subscribed trees)
  let left = 1;
  for (let l = 1; l <= maxLen; l++) {
    left = (left << 1) - counts[l];
    if (left < 0) return null;
  }

  const offsets = new Int32Array(16);
  const nextCode = new Int32Array(16);
  let code = 0;
  for (let l = 1; l <= 15; l++) {
    offsets[l] = offsets[l - 1] + counts[l - 1];
    code = (code + counts[l - 1]) << 1;
    nextCode[l] = code;
  }

  const totalSyms = offsets[15] + counts[15];
  const symbols = new Uint16Array(totalSyms);
  const fast = new Int32Array(FAST_SIZE);

  for (let sym = 0; sym < num; sym++) {
    const l = lengths[sym];
    if (l === 0) continue;
    symbols[offsets[l]++] = sym;
    const c = nextCode[l]++;
    if (l <= FAST_BITS) {
      const rev = reverseBits(c, l);
      const step = 1 << l;
      const packed = (l << 16) | sym;
      for (let p = rev; p < FAST_SIZE; p += step) {
        fast[p] = packed;
      }
    }
  }

  return { counts, symbols, fast, maxLen };
}

const FIXED_LIT_LENGTHS = (() => {
  const arr = new Uint8Array(288);
  arr.fill(8, 0, 144);
  arr.fill(9, 144, 256);
  arr.fill(7, 256, 280);
  arr.fill(8, 280, 288);
  return arr;
})();

const FIXED_DIST_LENGTHS = new Uint8Array(32).fill(5);
const FIXED_LIT_TREE = buildInflateTree(FIXED_LIT_LENGTHS, 288);
const FIXED_DIST_TREE = buildInflateTree(FIXED_DIST_LENGTHS, 30);

// ---------------------------------------------------------------------------
// Truncation-Safe RFC 1950 / 1951 / 1952 Inflate
// ---------------------------------------------------------------------------

function detectStreamFormat(buf) {
  if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
    return "gzip";
  }
  if (
    buf.length >= 2 &&
    (buf[0] & 0x0f) === 8 &&
    (buf[0] >>> 4) <= 7 &&
    (((buf[0] << 8) | buf[1]) % 31) === 0
  ) {
    return "zlib";
  }
  return "raw";
}

function parseGzipHeader(buf) {
  if (buf.length < 10) return { error: "Truncated gzip header" };
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) return { error: "Invalid gzip magic" };
  if (buf[2] !== 8) return { error: `Unsupported gzip method ${buf[2]}` };
  const flg = buf[3];
  let pos = 10;
  if (flg & 0x04) {
    // FEXTRA
    if (pos + 2 > buf.length) return { error: "Truncated gzip FEXTRA length" };
    const xlen = buf[pos] | (buf[pos + 1] << 8);
    pos += 2 + xlen;
    if (pos > buf.length) return { error: "Truncated gzip FEXTRA payload" };
  }
  if (flg & 0x08) {
    // FNAME
    while (pos < buf.length && buf[pos] !== 0) pos++;
    if (pos >= buf.length) return { error: "Truncated gzip FNAME" };
    pos++;
  }
  if (flg & 0x10) {
    // FCOMMENT
    while (pos < buf.length && buf[pos] !== 0) pos++;
    if (pos >= buf.length) return { error: "Truncated gzip FCOMMENT" };
    pos++;
  }
  if (flg & 0x02) {
    // FHCRC
    if (pos + 2 > buf.length) return { error: "Truncated gzip FHCRC" };
    pos += 2;
  }
  return { offset: pos, error: null };
}

/**
 * Truncation-safe RFC 1951/1950/1952 decompressor.
 *
 * Never throws on truncated or corrupt deflate streams: always returns all bytes
 * recovered prior to the error, along with exact `bytesConsumed`, `truncated`,
 * `adlerOk`, and `error`.
 *
 * @param {Uint8Array} bytes
 * @param {{ format?: 'zlib'|'raw'|'gzip'|'auto', maxBytes?: number }} [opts]
 * @returns {{
 *   data: Uint8Array,
 *   bytesConsumed: number,
 *   truncated: boolean,
 *   adlerOk: boolean | null,
 *   error: string | null,
 *   format: 'zlib'|'raw'|'gzip',
 *   limitExceeded: boolean,
 * }}
 */
export function inflatePartial(bytes, opts = {}) {
  const buf = toUint8View(bytes);
  const reqFormat = opts.format || "auto";
  const format = reqFormat === "auto" ? detectStreamFormat(buf) : reqFormat;
  const rawMax = Number(opts.maxBytes);
  const maxBytes = Number.isFinite(rawMax) && rawMax > 0
    ? Math.min(Math.floor(rawMax), HARD_MAX_INFLATE_BYTES)
    : DEFAULT_MAX_INFLATE_BYTES;

  let startOffset = 0;

  if (format === "zlib") {
    if (buf.length < 2) {
      return {
        data: new Uint8Array(0),
        bytesConsumed: buf.length,
        truncated: true,
        adlerOk: false,
        error: "Truncated zlib header",
        format,
        limitExceeded: false,
      };
    }
    const cmf = buf[0];
    const flg = buf[1];
    if ((cmf & 0x0f) !== 8 || (cmf >>> 4) > 7 || (((cmf << 8) | flg) % 31) !== 0) {
      return {
        data: new Uint8Array(0),
        bytesConsumed: 0,
        truncated: true,
        adlerOk: false,
        error: "Invalid zlib header",
        format,
        limitExceeded: false,
      };
    }
    if ((flg & 0x20) !== 0) {
      return {
        data: new Uint8Array(0),
        bytesConsumed: 2,
        truncated: true,
        adlerOk: false,
        error: "Zlib preset dictionary (FDICT) is not supported",
        format,
        limitExceeded: false,
      };
    }
    startOffset = 2;
  } else if (format === "gzip") {
    const hdr = parseGzipHeader(buf);
    if (hdr.error) {
      return {
        data: new Uint8Array(0),
        bytesConsumed: 0,
        truncated: true,
        adlerOk: null,
        error: hdr.error,
        format,
        limitExceeded: false,
      };
    }
    startOffset = hdr.offset;
  } else if (format !== "raw") {
    return {
      data: new Uint8Array(0),
      bytesConsumed: 0,
      truncated: true,
      adlerOk: null,
      error: `Unsupported inflate format: ${format}`,
      format: "raw",
      limitExceeded: false,
    };
  }

  let inPos = startOffset;
  const inLen = buf.length;
  let bitBuf = 0;
  let bitCnt = 0;

  const initCap = Math.min(maxBytes, Math.max(256, Math.min(65536, (inLen - startOffset) * 4)));
  let out = new Uint8Array(initCap);
  let outLen = 0;

  let truncated = false;
  let limitExceeded = false;
  let error = null;

  function grow(needed) {
    const target = outLen + needed;
    if (target <= out.length) return true;
    let cap = out.length || 256;
    while (cap < target) {
      cap = Math.min(maxBytes, cap * 2);
      if (cap === maxBytes && cap < target) break;
    }
    if (cap < target) return false;
    const next = new Uint8Array(cap);
    next.set(out.subarray(0, outLen));
    out = next;
    return true;
  }

  function readBits(n) {
    while (bitCnt < n && inPos < inLen) {
      bitBuf |= buf[inPos++] << bitCnt;
      bitCnt += 8;
    }
    if (bitCnt < n) return -1;
    const val = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return val;
  }

  function decodeSym(tree) {
    const maxLen = tree.maxLen;
    if (maxLen === 0) return -2;
    while (bitCnt < maxLen && inPos < inLen) {
      bitBuf |= buf[inPos++] << bitCnt;
      bitCnt += 8;
    }
    if (bitCnt === 0) return -1;

    const entry = tree.fast[bitBuf & FAST_MASK];
    if (entry !== 0) {
      const clen = entry >>> 16;
      if (clen > bitCnt) return -1;
      bitBuf >>>= clen;
      bitCnt -= clen;
      return entry & 0xffff;
    }

    const counts = tree.counts;
    const symbols = tree.symbols;
    let code = 0;
    let first = 0;
    let index = 0;
    for (let l = 1; l <= maxLen; l++) {
      if (l > bitCnt) return -1;
      code = (code << 1) | ((bitBuf >>> (l - 1)) & 1);
      const cnt = counts[l];
      if (code - cnt < first) {
        bitBuf >>>= l;
        bitCnt -= l;
        return symbols[index + (code - first)];
      }
      index += cnt;
      first = (first + cnt) << 1;
    }
    return -2;
  }

  let finished = false;

  blockLoop: while (!finished) {
    const bfinal = readBits(1);
    if (bfinal < 0) {
      truncated = true;
      error = "Unexpected EOF reading DEFLATE block header";
      break;
    }
    const btype = readBits(2);
    if (btype < 0) {
      truncated = true;
      error = "Unexpected EOF reading DEFLATE block type";
      break;
    }

    if (btype === 0) {
      // Align to next byte boundary and rewind any prefetched whole bytes
      const discard = bitCnt & 7;
      bitBuf >>>= discard;
      bitCnt -= discard;
      inPos -= bitCnt >>> 3;
      bitBuf = 0;
      bitCnt = 0;

      if (inPos + 4 > inLen) {
        truncated = true;
        error = "Unexpected EOF in stored block header";
        break;
      }
      const len = buf[inPos] | (buf[inPos + 1] << 8);
      const nlen = buf[inPos + 2] | (buf[inPos + 3] << 8);
      inPos += 4;
      if (((len ^ 0xffff) & 0xffff) !== nlen) {
        truncated = true;
        error = "Corrupt stored block length complement (LEN/NLEN mismatch)";
        break;
      }

      const avail = inLen - inPos;
      let copyLen = Math.min(len, avail);
      const remainingCap = maxBytes - outLen;
      if (copyLen > remainingCap) {
        copyLen = remainingCap;
        limitExceeded = true;
        truncated = true;
        error = `Decompressed output exceeded maxBytes (${maxBytes})`;
      }
      if (copyLen > 0) {
        grow(copyLen);
        out.set(buf.subarray(inPos, inPos + copyLen), outLen);
        outLen += copyLen;
        inPos += copyLen;
      }
      if (limitExceeded) break;
      if (avail < len) {
        truncated = true;
        error = "Unexpected EOF inside stored block payload";
        break;
      }
      if (bfinal === 1) finished = true;
    } else if (btype === 1 || btype === 2) {
      let litTree = FIXED_LIT_TREE;
      let distTree = FIXED_DIST_TREE;

      if (btype === 2) {
        const hlit = readBits(5);
        const hdist = readBits(5);
        const hclen = readBits(4);
        if (hlit < 0 || hdist < 0 || hclen < 0) {
          truncated = true;
          error = "Unexpected EOF in dynamic Huffman header";
          break;
        }
        const numLit = hlit + 257;
        const numDist = hdist + 1;
        const numCl = hclen + 4;
        if (numLit > 286 || numDist > 30) {
          truncated = true;
          error = "Invalid dynamic Huffman alphabet count";
          break;
        }

        const clLengths = new Uint8Array(19);
        for (let i = 0; i < numCl; i++) {
          const v = readBits(3);
          if (v < 0) {
            truncated = true;
            error = "Unexpected EOF reading code-length alphabet";
            break blockLoop;
          }
          clLengths[CL_ORDER[i]] = v;
        }

        const clTree = buildInflateTree(clLengths, 19);
        if (!clTree || clTree.maxLen === 0) {
          truncated = true;
          error = "Invalid code-length Huffman tree";
          break;
        }

        const totalLengths = numLit + numDist;
        const codeLengths = new Uint8Array(totalLengths);
        let ci = 0;
        while (ci < totalLengths) {
          const sym = decodeSym(clTree);
          if (sym < 0) {
            truncated = true;
            error = sym === -1
              ? "Unexpected EOF decoding dynamic code lengths"
              : "Invalid code-length Huffman code";
            break blockLoop;
          }
          if (sym < 16) {
            codeLengths[ci++] = sym;
          } else if (sym === 16) {
            if (ci === 0) {
              truncated = true;
              error = "Invalid repeat-previous code length at index 0";
              break blockLoop;
            }
            const extra = readBits(2);
            if (extra < 0) {
              truncated = true;
              error = "Unexpected EOF reading code-length repeat count";
              break blockLoop;
            }
            const rep = 3 + extra;
            if (ci + rep > totalLengths) {
              truncated = true;
              error = "Code-length repeat overflow";
              break blockLoop;
            }
            const prev = codeLengths[ci - 1];
            codeLengths.fill(prev, ci, ci + rep);
            ci += rep;
          } else if (sym === 17) {
            const extra = readBits(3);
            if (extra < 0) {
              truncated = true;
              error = "Unexpected EOF reading zero-repeat count";
              break blockLoop;
            }
            const rep = 3 + extra;
            if (ci + rep > totalLengths) {
              truncated = true;
              error = "Zero-repeat code-length overflow";
              break blockLoop;
            }
            ci += rep;
          } else if (sym === 18) {
            const extra = readBits(7);
            if (extra < 0) {
              truncated = true;
              error = "Unexpected EOF reading long zero-repeat count";
              break blockLoop;
            }
            const rep = 11 + extra;
            if (ci + rep > totalLengths) {
              truncated = true;
              error = "Long zero-repeat code-length overflow";
              break blockLoop;
            }
            ci += rep;
          }
        }

        if (codeLengths[256] === 0) {
          truncated = true;
          error = "Dynamic Huffman table missing End-Of-Block symbol 256";
          break;
        }

        litTree = buildInflateTree(codeLengths.subarray(0, numLit), numLit);
        distTree = buildInflateTree(codeLengths.subarray(numLit, totalLengths), numDist);
        if (!litTree || !distTree) {
          truncated = true;
          error = "Over-subscribed dynamic Huffman table";
          break;
        }
      }

      // Decode symbols inside block
      while (true) {
        const sym = decodeSym(litTree);
        if (sym < 0) {
          truncated = true;
          error = sym === -1
            ? "Unexpected EOF inside DEFLATE compressed block"
            : "Corrupt literal/length Huffman symbol";
          break blockLoop;
        }

        if (sym < 256) {
          if (outLen >= maxBytes) {
            limitExceeded = true;
            truncated = true;
            error = `Decompressed output exceeded maxBytes (${maxBytes})`;
            break blockLoop;
          }
          if (outLen >= out.length) grow(1);
          out[outLen++] = sym;
        } else if (sym === 256) {
          break;
        } else {
          const lenIdx = sym - 257;
          if (lenIdx >= 29) {
            truncated = true;
            error = `Invalid DEFLATE length symbol ${sym}`;
            break blockLoop;
          }
          const extraLenBits = LEN_EXTRA[lenIdx];
          let length = LEN_BASE[lenIdx];
          if (extraLenBits > 0) {
            const ev = readBits(extraLenBits);
            if (ev < 0) {
              truncated = true;
              error = "Unexpected EOF reading match length extra bits";
              break blockLoop;
            }
            length += ev;
          }

          const distSym = decodeSym(distTree);
          if (distSym < 0 || distSym >= 30) {
            truncated = true;
            error = distSym === -1
              ? "Unexpected EOF reading distance symbol"
              : `Invalid DEFLATE distance symbol ${distSym}`;
            break blockLoop;
          }
          const extraDistBits = DIST_EXTRA[distSym];
          let dist = DIST_BASE[distSym];
          if (extraDistBits > 0) {
            const dv = readBits(extraDistBits);
            if (dv < 0) {
              truncated = true;
              error = "Unexpected EOF reading match distance extra bits";
              break blockLoop;
            }
            dist += dv;
          }

          if (dist > outLen) {
            truncated = true;
            error = `DEFLATE back-reference distance (${dist}) exceeds output (${outLen})`;
            break blockLoop;
          }

          const availCap = maxBytes - outLen;
          const copyCount = Math.min(length, availCap);
          if (copyCount > 0) {
            if (outLen + copyCount > out.length) grow(copyCount);
            let src = outLen - dist;
            if (dist >= copyCount) {
              out.copyWithin(outLen, src, src + copyCount);
              outLen += copyCount;
            } else {
              for (let k = 0; k < copyCount; k++) {
                out[outLen++] = out[src++];
              }
            }
          }
          if (copyCount < length) {
            limitExceeded = true;
            truncated = true;
            error = `Decompressed output exceeded maxBytes (${maxBytes})`;
            break blockLoop;
          }
        }
      }

      if (bfinal === 1) finished = true;
    } else {
      truncated = true;
      error = "Invalid DEFLATE block type 3";
      break;
    }
  }

  const data = out.subarray(0, outLen);
  // Exact byte end of deflate stream (rewinding any prefetched whole bytes)
  const deflateEndByte = inPos - (bitCnt >>> 3);
  let bytesConsumed = deflateEndByte;
  let adlerOk = null;

  if (finished && !truncated) {
    if (format === "zlib") {
      if (deflateEndByte + 4 <= inLen) {
        const expectedAdler =
          ((buf[deflateEndByte] << 24) |
            (buf[deflateEndByte + 1] << 16) |
            (buf[deflateEndByte + 2] << 8) |
            buf[deflateEndByte + 3]) >>> 0;
        const actualAdler = adler32(data);
        adlerOk = expectedAdler === actualAdler;
        bytesConsumed = deflateEndByte + 4;
      } else {
        adlerOk = false;
        truncated = true;
        bytesConsumed = inLen;
        error = "Truncated zlib Adler-32 trailer";
      }
    } else if (format === "gzip") {
      if (deflateEndByte + 8 <= inLen) {
        const expectedCrc =
          (buf[deflateEndByte] |
            (buf[deflateEndByte + 1] << 8) |
            (buf[deflateEndByte + 2] << 16) |
            (buf[deflateEndByte + 3] << 24)) >>> 0;
        const expectedSize =
          (buf[deflateEndByte + 4] |
            (buf[deflateEndByte + 5] << 8) |
            (buf[deflateEndByte + 6] << 16) |
            (buf[deflateEndByte + 7] << 24)) >>> 0;
        const actualCrc = crc32(data);
        if (actualCrc !== expectedCrc || (data.length >>> 0) !== expectedSize) {
          error = "Gzip CRC-32 or ISIZE trailer mismatch";
        }
        bytesConsumed = deflateEndByte + 8;
      } else {
        truncated = true;
        bytesConsumed = inLen;
        error = "Truncated gzip trailer";
      }
    }
  } else if (format === "zlib") {
    adlerOk = false;
  }

  return {
    data,
    bytesConsumed,
    truncated,
    adlerOk,
    error,
    format,
    limitExceeded,
  };
}

// ---------------------------------------------------------------------------
// Pure JS RFC 1951 DEFLATE & RFC 1950 zlib Compressor
// (LZ77 Hash Chains + Stored / Fixed / Dynamic Huffman Auto-Selection)
// ---------------------------------------------------------------------------

// Lookup tables mapping match length (3..258) -> symbol (257..285)
const LENGTH_TO_SYM = (() => {
  const arr = new Uint16Array(259);
  for (let i = 0; i < 28; i++) {
    const base = LEN_BASE[i];
    const next = LEN_BASE[i + 1];
    for (let l = base; l < next; l++) arr[l] = 257 + i;
  }
  arr[258] = 285;
  return arr;
})();

function distToSym(dist) {
  let lo = 0;
  let hi = 29;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (DIST_BASE[mid] <= dist) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * Builds canonical Huffman bit lengths limited to `maxBits` (RFC 1951 compliant).
 */
function buildLimitedCodeLengths(freqs, numSyms, maxBits) {
  const lengths = new Uint8Array(numSyms);
  const active = [];
  for (let i = 0; i < numSyms; i++) {
    if (freqs[i] > 0) active.push(i);
  }
  if (active.length === 0) return lengths;
  if (active.length === 1) {
    lengths[active[0]] = 1;
    return lengths;
  }

  // Sort active symbols by ascending frequency (tie-break by symbol index)
  active.sort((a, b) => freqs[a] - freqs[b] || a - b);

  const n = active.length;
  // Build Huffman tree using two-queue O(n) algorithm
  const totalNodes = 2 * n - 1;
  const weight = new Float64Array(totalNodes);
  const parent = new Int32Array(totalNodes).fill(-1);
  for (let i = 0; i < n; i++) weight[i] = freqs[active[i]];

  let leafIdx = 0;
  let internalRead = n;
  let internalWrite = n;

  for (let step = 0; step < n - 1; step++) {
    let c1;
    if (leafIdx < n && (internalRead >= internalWrite || weight[leafIdx] <= weight[internalRead])) {
      c1 = leafIdx++;
    } else {
      c1 = internalRead++;
    }
    let c2;
    if (leafIdx < n && (internalRead >= internalWrite || weight[leafIdx] <= weight[internalRead])) {
      c2 = leafIdx++;
    } else {
      c2 = internalRead++;
    }
    const p = internalWrite++;
    weight[p] = weight[c1] + weight[c2];
    parent[c1] = p;
    parent[c2] = p;
  }

  const depth = new Int32Array(totalNodes);
  for (let i = totalNodes - 2; i >= 0; i--) {
    depth[i] = depth[parent[i]] + 1;
  }

  const blCount = new Int32Array(maxBits + 1);
  let overflow = 0;
  const maxKraft = 1 << maxBits;
  let kraft = 0;

  for (let i = 0; i < n; i++) {
    let d = depth[i];
    if (d > maxBits) d = maxBits;
    blCount[d]++;
    kraft += 1 << (maxBits - d);
  }
  overflow = kraft - maxKraft;

  // Enforce exact Kraft sum <= 2^maxBits while keeping exact symbol count
  while (overflow > 0) {
    let bits = maxBits - 1;
    while (bits > 0 && blCount[bits] === 0) bits--;
    if (bits === 0) break;
    blCount[bits]--;
    blCount[bits + 1] += 2;
    blCount[maxBits]--;
    overflow--;
  }

  // Assign shorter lengths to higher-frequency symbols (active is sorted ascending)
  let symPos = n - 1;
  for (let bits = 1; bits <= maxBits; bits++) {
    let cnt = blCount[bits];
    while (cnt > 0 && symPos >= 0) {
      lengths[active[symPos--]] = bits;
      cnt--;
    }
  }

  return lengths;
}

function buildCanonicalReversedCodes(lengths) {
  const num = lengths.length;
  const counts = new Int32Array(16);
  for (let i = 0; i < num; i++) {
    const l = lengths[i];
    if (l > 0) counts[l]++;
  }
  const nextCode = new Int32Array(16);
  let code = 0;
  for (let l = 1; l <= 15; l++) {
    code = (code + counts[l - 1]) << 1;
    nextCode[l] = code;
  }
  const revCodes = new Uint16Array(num);
  for (let i = 0; i < num; i++) {
    const l = lengths[i];
    if (l > 0) {
      revCodes[i] = reverseBits(nextCode[l]++, l);
    }
  }
  return revCodes;
}

const FIXED_LIT_REV_CODES = buildCanonicalReversedCodes(FIXED_LIT_LENGTHS);
const FIXED_DIST_REV_CODES = buildCanonicalReversedCodes(FIXED_DIST_LENGTHS);

class BitWriter {
  constructor(initialCap = 1024) {
    this.buf = new Uint8Array(Math.max(64, initialCap));
    this.pos = 0;
    this.bitBuf = 0;
    this.bitCnt = 0;
  }

  ensure(extra) {
    const need = this.pos + extra;
    if (need <= this.buf.length) return;
    let cap = this.buf.length;
    while (cap < need) cap *= 2;
    const next = new Uint8Array(cap);
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
  }

  writeBits(val, count) {
    this.bitBuf |= val << this.bitCnt;
    this.bitCnt += count;
    while (this.bitCnt >= 8) {
      if (this.pos >= this.buf.length) this.ensure(64);
      this.buf[this.pos++] = this.bitBuf & 0xff;
      this.bitBuf >>>= 8;
      this.bitCnt -= 8;
    }
  }

  alignToByte() {
    if (this.bitCnt > 0) {
      if (this.pos >= this.buf.length) this.ensure(16);
      this.buf[this.pos++] = this.bitBuf & 0xff;
      this.bitBuf = 0;
      this.bitCnt = 0;
    }
  }

  writeRawBytes(src, start, len) {
    this.alignToByte();
    this.ensure(len);
    this.buf.set(src.subarray(start, start + len), this.pos);
    this.pos += len;
  }

  writeStoredSegment(src, start, len, isFinal) {
    let off = start;
    let rem = len;
    if (rem === 0) {
      this.writeBits(isFinal ? 1 : 0, 1);
      this.writeBits(0, 2);
      this.alignToByte();
      this.ensure(4);
      this.buf[this.pos++] = 0;
      this.buf[this.pos++] = 0;
      this.buf[this.pos++] = 0xff;
      this.buf[this.pos++] = 0xff;
      return;
    }
    while (rem > 0) {
      const chunk = Math.min(rem, 65535);
      const last = isFinal && chunk === rem;
      this.writeBits(last ? 1 : 0, 1);
      this.writeBits(0, 2);
      this.alignToByte();
      this.ensure(4 + chunk);
      const nchunk = (~chunk) & 0xffff;
      this.buf[this.pos++] = chunk & 0xff;
      this.buf[this.pos++] = (chunk >>> 8) & 0xff;
      this.buf[this.pos++] = nchunk & 0xff;
      this.buf[this.pos++] = (nchunk >>> 8) & 0xff;
      this.buf.set(src.subarray(off, off + chunk), this.pos);
      this.pos += chunk;
      off += chunk;
      rem -= chunk;
    }
  }

  finish() {
    this.alignToByte();
    return this.buf.subarray(0, this.pos);
  }
}

function rleEncodeCodeLengths(litLengths, hlit, distLengths, hdist) {
  const total = hlit + hdist;
  const combined = new Uint8Array(total);
  combined.set(litLengths.subarray(0, hlit), 0);
  combined.set(distLengths.subarray(0, hdist), hlit);

  const syms = [];
  const extras = [];
  const clFreq = new Uint32Array(19);
  let extraBitsTotal = 0;

  let i = 0;
  while (i < total) {
    const val = combined[i];
    let run = 1;
    while (i + run < total && combined[i + run] === val) run++;

    if (val === 0) {
      let rem = run;
      while (rem > 0) {
        if (rem >= 11) {
          const take = Math.min(rem, 138);
          syms.push(18);
          extras.push(take - 11);
          clFreq[18]++;
          extraBitsTotal += 7;
          rem -= take;
        } else if (rem >= 3) {
          syms.push(17);
          extras.push(rem - 3);
          clFreq[17]++;
          extraBitsTotal += 3;
          rem = 0;
        } else {
          syms.push(0);
          extras.push(0);
          clFreq[0]++;
          rem--;
        }
      }
    } else {
      syms.push(val);
      extras.push(0);
      clFreq[val]++;
      let rem = run - 1;
      while (rem > 0) {
        if (rem >= 3) {
          const take = Math.min(rem, 6);
          syms.push(16);
          extras.push(take - 3);
          clFreq[16]++;
          extraBitsTotal += 2;
          rem -= take;
        } else {
          syms.push(val);
          extras.push(0);
          clFreq[val]++;
          rem--;
        }
      }
    }
    i += run;
  }

  return { syms, extras, clFreq, extraBitsTotal };
}

function flushDeflateBlock(writer, src, blockStart, blockEnd, litBuf, distBuf, tokCount, litFreq, distFreq, isFinal) {
  litFreq[256]++;

  // Compute extra bits for lengths & distances
  let payloadExtraBits = 0;
  for (let s = 257; s <= 285; s++) {
    if (litFreq[s] > 0) payloadExtraBits += litFreq[s] * LEN_EXTRA[s - 257];
  }
  for (let d = 0; d < 30; d++) {
    if (distFreq[d] > 0) payloadExtraBits += distFreq[d] * DIST_EXTRA[d];
  }

  // 1. Stored block bit cost
  const rawLen = blockEnd - blockStart;
  const padBits = (8 - ((writer.bitCnt + 3) & 7)) & 7;
  const storedSubBlocks = Math.max(1, Math.ceil(rawLen / 65535));
  const storedBits = storedSubBlocks === 1
    ? 3 + padBits + 32 + rawLen * 8
    : 3 + padBits + 32 + rawLen * 8 + (storedSubBlocks - 1) * 40;

  // 2. Fixed Huffman bit cost
  let fixedBits = 3 + payloadExtraBits;
  for (let s = 0; s <= 285; s++) {
    if (litFreq[s] > 0) fixedBits += litFreq[s] * FIXED_LIT_LENGTHS[s];
  }
  for (let d = 0; d < 30; d++) {
    if (distFreq[d] > 0) fixedBits += distFreq[d] * 5;
  }

  // 3. Dynamic Huffman bit cost
  const litLengths = buildLimitedCodeLengths(litFreq, 286, 15);
  const distLengths = buildLimitedCodeLengths(distFreq, 30, 15);

  let hlit = 286;
  while (hlit > 257 && litLengths[hlit - 1] === 0) hlit--;
  let hdist = 30;
  while (hdist > 1 && distLengths[hdist - 1] === 0) hdist--;
  if (hdist === 1 && distLengths[0] === 0) {
    distLengths[0] = 1;
  }

  const rle = rleEncodeCodeLengths(litLengths, hlit, distLengths, hdist);
  const clLengths = buildLimitedCodeLengths(rle.clFreq, 19, 7);
  let hclen = 19;
  while (hclen > 4 && clLengths[CL_ORDER[hclen - 1]] === 0) hclen--;

  let dynBits = 3 + 5 + 5 + 4 + hclen * 3 + rle.extraBitsTotal + payloadExtraBits;
  for (let i = 0; i < 19; i++) {
    if (rle.clFreq[i] > 0) dynBits += rle.clFreq[i] * clLengths[i];
  }
  for (let s = 0; s < hlit; s++) {
    if (litFreq[s] > 0) dynBits += litFreq[s] * litLengths[s];
  }
  for (let d = 0; d < hdist; d++) {
    if (distFreq[d] > 0) dynBits += distFreq[d] * distLengths[d];
  }

  if (storedBits <= fixedBits && storedBits <= dynBits) {
    writer.writeStoredSegment(src, blockStart, rawLen, isFinal);
    return;
  }

  let emitLitLens;
  let emitLitCodes;
  let emitDistLens;
  let emitDistCodes;

  if (fixedBits <= dynBits) {
    writer.writeBits(isFinal ? 1 : 0, 1);
    writer.writeBits(1, 2);
    emitLitLens = FIXED_LIT_LENGTHS;
    emitLitCodes = FIXED_LIT_REV_CODES;
    emitDistLens = FIXED_DIST_LENGTHS;
    emitDistCodes = FIXED_DIST_REV_CODES;
  } else {
    writer.writeBits(isFinal ? 1 : 0, 1);
    writer.writeBits(2, 2);
    writer.writeBits(hlit - 257, 5);
    writer.writeBits(hdist - 1, 5);
    writer.writeBits(hclen - 4, 4);
    for (let i = 0; i < hclen; i++) {
      writer.writeBits(clLengths[CL_ORDER[i]], 3);
    }
    const clCodes = buildCanonicalReversedCodes(clLengths);
    for (let i = 0; i < rle.syms.length; i++) {
      const s = rle.syms[i];
      writer.writeBits(clCodes[s], clLengths[s]);
      if (s === 16) writer.writeBits(rle.extras[i], 2);
      else if (s === 17) writer.writeBits(rle.extras[i], 3);
      else if (s === 18) writer.writeBits(rle.extras[i], 7);
    }
    emitLitLens = litLengths;
    emitLitCodes = buildCanonicalReversedCodes(litLengths);
    emitDistLens = distLengths;
    emitDistCodes = buildCanonicalReversedCodes(distLengths);
  }

  for (let t = 0; t < tokCount; t++) {
    const d = distBuf[t];
    if (d === 0) {
      const lit = litBuf[t];
      writer.writeBits(emitLitCodes[lit], emitLitLens[lit]);
    } else {
      const length = litBuf[t];
      const lSym = LENGTH_TO_SYM[length];
      writer.writeBits(emitLitCodes[lSym], emitLitLens[lSym]);
      const lExtra = LEN_EXTRA[lSym - 257];
      if (lExtra > 0) writer.writeBits(length - LEN_BASE[lSym - 257], lExtra);

      const dSym = distToSym(d);
      writer.writeBits(emitDistCodes[dSym], emitDistLens[dSym]);
      const dExtra = DIST_EXTRA[dSym];
      if (dExtra > 0) writer.writeBits(d - DIST_BASE[dSym], dExtra);
    }
  }
  // End-of-block symbol 256
  writer.writeBits(emitLitCodes[256], emitLitLens[256]);
}

const LEVEL_CONFIG = [
  { maxChain: 0, niceLen: 0, lazy: false, maxInsert: 0 },     // 0: stored
  { maxChain: 4, niceLen: 16, lazy: false, maxInsert: 8 },    // 1
  { maxChain: 8, niceLen: 24, lazy: false, maxInsert: 12 },   // 2
  { maxChain: 16, niceLen: 32, lazy: false, maxInsert: 16 },  // 3
  { maxChain: 16, niceLen: 32, lazy: true, maxInsert: 24 },   // 4
  { maxChain: 32, niceLen: 64, lazy: true, maxInsert: 32 },   // 5
  { maxChain: 64, niceLen: 128, lazy: true, maxInsert: 48 },  // 6
  { maxChain: 128, niceLen: 192, lazy: true, maxInsert: 64 }, // 7
  { maxChain: 256, niceLen: 258, lazy: true, maxInsert: 128 },// 8
  { maxChain: 512, niceLen: 258, lazy: true, maxInsert: 258 },// 9
];

/**
 * Pure JS synchronous RFC 1951 raw DEFLATE compressor.
 *
 * @param {Uint8Array} raw
 * @param {number} [level=6] Compression level 0..9 (0 = stored, 1..9 = LZ77 + optimal Huffman)
 * @returns {Uint8Array}
 */
export function deflateRaw(raw, level = 6) {
  const src = toUint8View(raw);
  const len = src.length;
  const lvl = Math.max(0, Math.min(9, Math.floor(Number.isFinite(level) ? level : 6)));
  const writer = new BitWriter(Math.max(64, Math.min(len + 64, 65536)));

  if (lvl === 0) {
    writer.writeStoredSegment(src, 0, len, true);
    return writer.finish();
  }

  if (len === 0) {
    // Minimal 2-byte Fixed Huffman empty block
    writer.writeBits(1, 1);
    writer.writeBits(1, 2);
    writer.writeBits(FIXED_LIT_REV_CODES[256], FIXED_LIT_LENGTHS[256]);
    return writer.finish();
  }

  const cfg = LEVEL_CONFIG[lvl];
  const HASH_BITS = 15;
  const HASH_SIZE = 1 << HASH_BITS;
  const HASH_MASK = HASH_SIZE - 1;
  const W_SIZE = 32768;
  const W_MASK = W_SIZE - 1;
  const BLOCK_MAX_TOKENS = 32768;

  const head = new Int32Array(HASH_SIZE).fill(-1);
  const prev = new Int32Array(W_SIZE).fill(-1);

  const litBuf = new Uint16Array(BLOCK_MAX_TOKENS);
  const distBuf = new Uint16Array(BLOCK_MAX_TOKENS);
  const litFreq = new Uint32Array(286);
  const distFreq = new Uint32Array(30);

  let tokCount = 0;
  let blockStart = 0;

  function hash3(pos) {
    return (((src[pos] << 10) ^ (src[pos + 1] << 5) ^ src[pos + 2]) & HASH_MASK);
  }

  function insertHash(pos) {
    if (pos + 2 >= len) return -1;
    const h = hash3(pos);
    const oldHead = head[h];
    prev[pos & W_MASK] = oldHead;
    head[h] = pos;
    return oldHead;
  }

  function findBestMatch(pos, candidate, prevBestLen) {
    const maxLen = Math.min(258, len - pos);
    if (maxLen < 3 || candidate < 0) return { length: 0, dist: 0 };

    let bestLen = prevBestLen >= 3 ? prevBestLen : 2;
    let bestDist = 0;
    let cur = candidate;
    let steps = cfg.maxChain;
    const minPos = pos > W_SIZE ? pos - W_SIZE : 0;
    const niceLen = Math.min(cfg.niceLen, maxLen);

    const b0 = src[pos];
    const b1 = src[pos + 1];
    let scanEnd = src[pos + bestLen];
    let scanEndM1 = src[pos + bestLen - 1];

    while (cur >= minPos && steps-- > 0) {
      if (
        src[cur + bestLen] === scanEnd &&
        src[cur + bestLen - 1] === scanEndM1 &&
        src[cur] === b0 &&
        src[cur + 1] === b1
      ) {
        let mLen = 2;
        while (mLen < maxLen && src[cur + mLen] === src[pos + mLen]) mLen++;
        if (mLen > bestLen) {
          bestLen = mLen;
          bestDist = pos - cur;
          if (bestLen >= niceLen) break;
          scanEnd = src[pos + bestLen];
          scanEndM1 = src[pos + bestLen - 1];
        }
      }
      const next = prev[cur & W_MASK];
      if (next >= cur || next < minPos) break;
      cur = next;
    }

    return bestDist > 0 ? { length: bestLen, dist: bestDist } : { length: 0, dist: 0 };
  }

  let pos = 0;
  let pendingMatch = null; // used for lazy matching

  while (pos < len) {
    const candidate = insertHash(pos);
    let match = { length: 0, dist: 0 };
    if (candidate >= 0 && pos + 2 < len) {
      match = findBestMatch(pos, candidate, pendingMatch ? pendingMatch.length : 0);
    }

    if (pendingMatch) {
      if (match.length > pendingMatch.length && tokCount < BLOCK_MAX_TOKENS - 4) {
        // Better match at pos; emit previous byte as literal and keep new match pending
        const lit = src[pos - 1];
        litBuf[tokCount] = lit;
        distBuf[tokCount] = 0;
        litFreq[lit]++;
        tokCount++;
        pendingMatch = match;
        pos++;
      } else {
        // Emit pendingMatch starting at pos - 1
        const mLen = pendingMatch.length;
        const mDist = pendingMatch.dist;
        litBuf[tokCount] = mLen;
        distBuf[tokCount] = mDist;
        litFreq[LENGTH_TO_SYM[mLen]]++;
        distFreq[distToSym(mDist)]++;
        tokCount++;

        const endPos = pos - 1 + mLen;
        if (mLen <= cfg.maxInsert) {
          for (let k = pos + 1; k < endPos; k++) insertHash(k);
        } else {
          // Insert a couple of interior hashes for continuity without hurting run speed
          if (endPos - 1 > pos) insertHash(endPos - 1);
        }
        pos = endPos;
        pendingMatch = null;
      }
    } else if (match.length >= 3) {
      if (cfg.lazy && match.length < cfg.niceLen && pos + 1 < len && tokCount < BLOCK_MAX_TOKENS - 4) {
        pendingMatch = match;
        pos++;
      } else {
        litBuf[tokCount] = match.length;
        distBuf[tokCount] = match.dist;
        litFreq[LENGTH_TO_SYM[match.length]]++;
        distFreq[distToSym(match.dist)]++;
        tokCount++;

        const endPos = pos + match.length;
        if (match.length <= cfg.maxInsert) {
          for (let k = pos + 1; k < endPos; k++) insertHash(k);
        } else {
          if (endPos - 1 > pos) insertHash(endPos - 1);
        }
        pos = endPos;
      }
    } else {
      const lit = src[pos];
      litBuf[tokCount] = lit;
      distBuf[tokCount] = 0;
      litFreq[lit]++;
      tokCount++;
      pos++;
    }

    if (tokCount >= BLOCK_MAX_TOKENS - 2 && !pendingMatch) {
      const isFinal = pos >= len;
      flushDeflateBlock(writer, src, blockStart, pos, litBuf, distBuf, tokCount, litFreq, distFreq, isFinal);
      tokCount = 0;
      litFreq.fill(0);
      distFreq.fill(0);
      blockStart = pos;
    }
  }

  if (pendingMatch) {
    // Emit trailing pending match
    const mLen = pendingMatch.length;
    const mDist = pendingMatch.dist;
    litBuf[tokCount] = mLen;
    distBuf[tokCount] = mDist;
    litFreq[LENGTH_TO_SYM[mLen]]++;
    distFreq[distToSym(mDist)]++;
    tokCount++;
    pendingMatch = null;
  }

  if (tokCount > 0 || blockStart < len) {
    flushDeflateBlock(writer, src, blockStart, len, litBuf, distBuf, tokCount, litFreq, distFreq, true);
  }

  return writer.finish();
}

/**
 * Pure JS synchronous RFC 1950 zlib compressor (2-byte header + DEFLATE + 4-byte Adler-32).
 *
 * @param {Uint8Array} raw
 * @param {number} [level=6]
 * @returns {Uint8Array}
 */
export function zlibCompress(raw, level = 6) {
  const src = toUint8View(raw);
  const lvl = Math.max(0, Math.min(9, Math.floor(Number.isFinite(level) ? level : 6)));
  const deflated = deflateRaw(src, lvl);
  const checksum = adler32(src);

  const cmf = 0x78; // CM=8 (DEFLATE), CINFO=7 (32K window)
  const flevel = lvl <= 1 ? 0 : lvl <= 5 ? 1 : lvl === 6 ? 2 : 3;
  let flg = flevel << 6;
  const rem = ((cmf << 8) | flg) % 31;
  if (rem !== 0) flg += 31 - rem;

  const out = new Uint8Array(2 + deflated.length + 4);
  out[0] = cmf;
  out[1] = flg;
  out.set(deflated, 2);
  const tail = 2 + deflated.length;
  out[tail] = (checksum >>> 24) & 0xff;
  out[tail + 1] = (checksum >>> 16) & 0xff;
  out[tail + 2] = (checksum >>> 8) & 0xff;
  out[tail + 3] = checksum & 0xff;
  return out;
}
