/*
 * mayoSig.js — MAYO-1 Post-Quantum Multivariate Quadratic Signature Suite (Cleanroom Pure JS)
 *
 * Standard & Revision:
 *   - MAYO Specification v1.1 (Beullens, Campos, Celi, Hess, Kannwischer; NIST Additional
 *     Digital Signature Schemes Round 2 submission, advancing to Round 3 per NIST IR 8610,
 *     May 2026). Draft / candidate specification — NOT yet a finalized NIST FIPS standard.
 *   - Parameter set MAYO-1 (NIST Security Level 1, Spec v1.1 Table 2.2):
 *       q = 16  (F_16 = F_2[x] / (x^4 + x + 1))
 *       n = 86, m = 78, o = 8, k = 10  (v = n - o = 78, k * o = 80 >= m)
 *       f_78(z) = z^78 + z^2 + z + x^3  (irreducible over F_16)
 *       pk_seed_bytes = 16, sk_seed_bytes = 24, salt_bytes = 24, digest_bytes = 32
 *       m_bytes = 39, O_bytes = 312, P1_bytes = 120159, P2_bytes = 24336, P3_bytes = 1404
 *       csk_bytes = 24, cpk_bytes = 1420, sig_bytes = 454
 *   - Symmetric primitives:
 *       SHAKE256 (FIPS 202) reusing keccakF1600 from ./hash.js
 *       AES-128-CTR (FIPS 197 + MAYO Spec v1.1 §2.1.3: 16-byte big-endian block counter, IV = 0^16)
 *
 * Security & Side-Channel Disclaimer:
 *   - Pure JavaScript lookup tables and branching Gaussian elimination are NOT constant-time;
 *     intended for cryptographic education, interoperability testing, and inspection, not
 *     side-channel-hardened production signing on untrusted hardware.
 *   - All randomness strictly flows through randSource.js (randomBytes); zero DOM/UI/network.
 */

import { register } from "./registry.js";
import { keccakF1600 } from "./hash.js";
import { randomBytes } from "./randSource.js";

// ============================================================
// MAYO-1 Constants (Spec v1.1 Table 2.2, NIST Round 2 -> Round 3)
// ============================================================

export const MAYO1_PARAMS = Object.freeze({
  name: "MAYO-1",
  specVersion: "v1.1 (NIST Additional Signatures Round 3 candidate, NIST IR 8610, May 2026)",
  q: 16,
  n: 86,
  m: 78,
  o: 8,
  k: 10,
  v: 78,                // n - o
  ko: 80,               // k * o
  mBytes: 39,           // ceil(m / 2)
  vBytes: 39,           // ceil(v / 2)
  oBytes: 312,          // ceil(v * o / 2)
  koBytes: 40,          // ceil(k * o / 2)
  knBytes: 430,         // ceil(k * n / 2)
  pkSeedBytes: 16,
  skSeedBytes: 24,
  saltBytes: 24,
  digestBytes: 32,
  p1Entries: 3081,      // v * (v + 1) / 2
  p2Entries: 624,       // v * o
  p3Entries: 36,        // o * (o + 1) / 2
  p1Bytes: 120159,      // 3081 * 39
  p2Bytes: 24336,       // 624 * 39
  p3Bytes: 1404,        // 36 * 39
  cskBytes: 24,         // skSeedBytes
  cpkBytes: 1420,       // pkSeedBytes + p3Bytes
  sigBytes: 454,        // knBytes + saltBytes
  epkBytes: 145899,     // p1Bytes + p2Bytes + p3Bytes
  eskBytes: 144831,     // skSeedBytes + oBytes + p1Bytes + p2Bytes
  fPoly: "z^78 + z^2 + z + x^3",
  fTail: Object.freeze([8, 1, 1]), // coeffs of z^0 (x^3=8), z^1 (1), z^2 (1)
});

const P = MAYO1_PARAMS;
const TE = new TextEncoder();

// ============================================================
// Byte / Hex Helpers
// ============================================================

const HEX_VAL = new Int8Array(256).fill(-1);
for (let i = 0; i < 10; i++) HEX_VAL[48 + i] = i;
for (let i = 0; i < 6; i++) {
  HEX_VAL[97 + i] = 10 + i;
  HEX_VAL[65 + i] = 10 + i;
}
const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

function hexToBytes(input, label) {
  if (input instanceof Uint8Array) return input;
  const h = String(input == null ? "" : input).replace(/^0x/i, "").replace(/[\s:]+/g, "");
  if (!h) return new Uint8Array(0);
  if (h.length % 2 !== 0) throw new Error(`${label} hex 长度须为偶数（当前 ${h.length} 字符）`);
  const out = new Uint8Array(h.length >> 1);
  for (let i = 0, j = 0; i < out.length; i++, j += 2) {
    const hi = HEX_VAL[h.charCodeAt(j)] ?? -1;
    const lo = HEX_VAL[h.charCodeAt(j + 1)] ?? -1;
    if (hi < 0 || lo < 0) throw new Error(`${label} 包含非法 hex 字符`);
    out[i] = (hi << 4) | lo;
  }
  return out;
}

function bytesToHex(bytes) {
  const parts = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) parts[i] = HEX2[bytes[i]];
  return parts.join("");
}

function concatBytes(...arrs) {
  let total = 0;
  for (const a of arrs) total += a.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrs) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

function toMsgBytes(msg) {
  if (msg instanceof Uint8Array) return msg;
  if (typeof msg === "string") return TE.encode(msg);
  throw new Error("消息须为 Uint8Array 或 UTF-8 字符串");
}

// ============================================================
// Finite Field F_16 = F_2[x] / (x^4 + x + 1)
// ============================================================

const GF16_MUL = new Uint8Array(256); // index = (a << 4) | b
const GF16_INV = new Uint8Array(16);

(function initGf16() {
  for (let a = 0; a < 16; a++) {
    for (let b = 0; b < 16; b++) {
      let x = a;
      let y = b;
      let r = 0;
      for (let bit = 0; bit < 4; bit++) {
        if (y & 1) r ^= x;
        const hi = x & 8;
        x = (x << 1) & 0x0f;
        if (hi) x ^= 0x03; // x^4 = x + 1 -> 0b0011
        y >>= 1;
      }
      GF16_MUL[(a << 4) | b] = r;
      if (r === 1) GF16_INV[a] = b;
    }
  }
})();

export function gf16Mul(a, b) {
  return GF16_MUL[((a & 0x0f) << 4) | (b & 0x0f)];
}

export function gf16Inv(a) {
  const x = a & 0x0f;
  if (x === 0) throw new Error("F_16 零元素无乘法逆元");
  return GF16_INV[x];
}

// ============================================================
// SHAKE256 (FIPS 202 §6.2, reusing keccakF1600 from ./hash.js)
// ============================================================

export function shake256(msg, outLen) {
  const rate = 136;
  const sLo = new Uint32Array(25);
  const sHi = new Uint32Array(25);
  const msgLen = msg.length;
  const full = msgLen - (msgLen % rate);

  const absorb = (src, off) => {
    for (let i = 0; i < rate; i += 8) {
      const li = i >> 3;
      const p = off + i;
      const lo = (src[p] | (src[p + 1] << 8) | (src[p + 2] << 16) | (src[p + 3] << 24)) >>> 0;
      const hi = (src[p + 4] | (src[p + 5] << 8) | (src[p + 6] << 16) | (src[p + 7] << 24)) >>> 0;
      sLo[li] = (sLo[li] ^ lo) >>> 0;
      sHi[li] = (sHi[li] ^ hi) >>> 0;
    }
  };

  for (let off = 0; off < full; off += rate) {
    absorb(msg, off);
    keccakF1600(sLo, sHi);
  }

  const block = new Uint8Array(rate);
  const rem = msgLen - full;
  for (let i = 0; i < rem; i++) block[i] = msg[full + i];
  block[rem] = 0x1f;
  block[rate - 1] |= 0x80;
  absorb(block, 0);
  keccakF1600(sLo, sHi);

  const out = new Uint8Array(outLen);
  let produced = 0;
  while (produced < outLen) {
    const take = Math.min(rate, outLen - produced);
    for (let i = 0; i < take; i++) {
      const li = i >> 3;
      const bil = i & 7;
      const word = bil < 4 ? sLo[li] : sHi[li];
      out[produced++] = (word >>> ((bil & 3) * 8)) & 0xff;
    }
    if (produced < outLen) keccakF1600(sLo, sHi);
  }
  return out;
}

// ============================================================
// Cleanroom AES-128 & AES-128-CTR (FIPS 197 + MAYO Spec §2.1.3)
// ============================================================

const AES_SBOX = new Uint8Array(256);
const AES_TE0 = new Uint32Array(256);
const AES_TE1 = new Uint32Array(256);
const AES_TE2 = new Uint32Array(256);
const AES_TE3 = new Uint32Array(256);
const AES_RCON = new Uint8Array([0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36]);

(function initAesTables() {
  const xtime = (x) => ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 0xff;
  const gf256Mul = (a, b) => {
    let r = 0;
    let aa = a;
    let bb = b;
    for (let i = 0; i < 8; i++) {
      if (bb & 1) r ^= aa;
      aa = xtime(aa);
      bb >>= 1;
    }
    return r;
  };
  const gf256Inv = (a) => {
    if (a === 0) return 0;
    // a^254 in GF(2^8)
    let r = 1;
    let base = a;
    let e = 254;
    while (e > 0) {
      if (e & 1) r = gf256Mul(r, base);
      base = gf256Mul(base, base);
      e >>= 1;
    }
    return r;
  };
  const rotl8 = (x, n) => ((x << n) | (x >>> (8 - n))) & 0xff;

  for (let i = 0; i < 256; i++) {
    const inv = gf256Inv(i);
    const s = inv ^ rotl8(inv, 1) ^ rotl8(inv, 2) ^ rotl8(inv, 3) ^ rotl8(inv, 4) ^ 0x63;
    AES_SBOX[i] = s;
    const s2 = xtime(s);
    const s3 = s2 ^ s;
    AES_TE0[i] = ((s2 << 24) | (s << 16) | (s << 8) | s3) >>> 0;
    AES_TE1[i] = ((s3 << 24) | (s2 << 16) | (s << 8) | s) >>> 0;
    AES_TE2[i] = ((s << 24) | (s3 << 16) | (s2 << 8) | s) >>> 0;
    AES_TE3[i] = ((s << 24) | (s << 16) | (s3 << 8) | s2) >>> 0;
  }
})();

function aes128ExpandKey(key16) {
  if (!(key16 instanceof Uint8Array) || key16.length !== 16) {
    throw new Error(`AES-128 密钥须为 16 字节（收到 ${key16 ? key16.length : 0}）`);
  }
  const rk = new Uint32Array(44);
  for (let i = 0; i < 4; i++) {
    const o = i * 4;
    rk[i] = ((key16[o] << 24) | (key16[o + 1] << 16) | (key16[o + 2] << 8) | key16[o + 3]) >>> 0;
  }
  for (let i = 4; i < 44; i++) {
    let temp = rk[i - 1];
    if ((i & 3) === 0) {
      temp = (
        (AES_SBOX[(temp >>> 16) & 0xff] << 24) |
        (AES_SBOX[(temp >>> 8) & 0xff] << 16) |
        (AES_SBOX[temp & 0xff] << 8) |
        AES_SBOX[(temp >>> 24) & 0xff]
      ) >>> 0;
      temp = (temp ^ (AES_RCON[(i >> 2) - 1] << 24)) >>> 0;
    }
    rk[i] = (rk[i - 4] ^ temp) >>> 0;
  }
  return rk;
}

function aes128EncryptBlock(rk, inBytes, inOff, outBytes, outOff) {
  let s0 = (((inBytes[inOff] << 24) | (inBytes[inOff + 1] << 16) | (inBytes[inOff + 2] << 8) | inBytes[inOff + 3]) ^ rk[0]) >>> 0;
  let s1 = (((inBytes[inOff + 4] << 24) | (inBytes[inOff + 5] << 16) | (inBytes[inOff + 6] << 8) | inBytes[inOff + 7]) ^ rk[1]) >>> 0;
  let s2 = (((inBytes[inOff + 8] << 24) | (inBytes[inOff + 9] << 16) | (inBytes[inOff + 10] << 8) | inBytes[inOff + 11]) ^ rk[2]) >>> 0;
  let s3 = (((inBytes[inOff + 12] << 24) | (inBytes[inOff + 13] << 16) | (inBytes[inOff + 14] << 8) | inBytes[inOff + 15]) ^ rk[3]) >>> 0;

  let t0, t1, t2, t3;
  for (let r = 1; r <= 9; r++) {
    const k = r << 2;
    t0 = (AES_TE0[s0 >>> 24] ^ AES_TE1[(s1 >>> 16) & 0xff] ^ AES_TE2[(s2 >>> 8) & 0xff] ^ AES_TE3[s3 & 0xff] ^ rk[k]) >>> 0;
    t1 = (AES_TE0[s1 >>> 24] ^ AES_TE1[(s2 >>> 16) & 0xff] ^ AES_TE2[(s3 >>> 8) & 0xff] ^ AES_TE3[s0 & 0xff] ^ rk[k + 1]) >>> 0;
    t2 = (AES_TE0[s2 >>> 24] ^ AES_TE1[(s3 >>> 16) & 0xff] ^ AES_TE2[(s0 >>> 8) & 0xff] ^ AES_TE3[s1 & 0xff] ^ rk[k + 2]) >>> 0;
    t3 = (AES_TE0[s3 >>> 24] ^ AES_TE1[(s0 >>> 16) & 0xff] ^ AES_TE2[(s1 >>> 8) & 0xff] ^ AES_TE3[s2 & 0xff] ^ rk[k + 3]) >>> 0;
    s0 = t0; s1 = t1; s2 = t2; s3 = t3;
  }

  t0 = (((AES_SBOX[s0 >>> 24] << 24) | (AES_SBOX[(s1 >>> 16) & 0xff] << 16) | (AES_SBOX[(s2 >>> 8) & 0xff] << 8) | AES_SBOX[s3 & 0xff]) ^ rk[40]) >>> 0;
  t1 = (((AES_SBOX[s1 >>> 24] << 24) | (AES_SBOX[(s2 >>> 16) & 0xff] << 16) | (AES_SBOX[(s3 >>> 8) & 0xff] << 8) | AES_SBOX[s0 & 0xff]) ^ rk[41]) >>> 0;
  t2 = (((AES_SBOX[s2 >>> 24] << 24) | (AES_SBOX[(s3 >>> 16) & 0xff] << 16) | (AES_SBOX[(s0 >>> 8) & 0xff] << 8) | AES_SBOX[s1 & 0xff]) ^ rk[42]) >>> 0;
  t3 = (((AES_SBOX[s3 >>> 24] << 24) | (AES_SBOX[(s0 >>> 16) & 0xff] << 16) | (AES_SBOX[(s1 >>> 8) & 0xff] << 8) | AES_SBOX[s2 & 0xff]) ^ rk[43]) >>> 0;

  outBytes[outOff] = (t0 >>> 24) & 0xff;
  outBytes[outOff + 1] = (t0 >>> 16) & 0xff;
  outBytes[outOff + 2] = (t0 >>> 8) & 0xff;
  outBytes[outOff + 3] = t0 & 0xff;
  outBytes[outOff + 4] = (t1 >>> 24) & 0xff;
  outBytes[outOff + 5] = (t1 >>> 16) & 0xff;
  outBytes[outOff + 6] = (t1 >>> 8) & 0xff;
  outBytes[outOff + 7] = t1 & 0xff;
  outBytes[outOff + 8] = (t2 >>> 24) & 0xff;
  outBytes[outOff + 9] = (t2 >>> 16) & 0xff;
  outBytes[outOff + 10] = (t2 >>> 8) & 0xff;
  outBytes[outOff + 11] = t2 & 0xff;
  outBytes[outOff + 12] = (t3 >>> 24) & 0xff;
  outBytes[outOff + 13] = (t3 >>> 16) & 0xff;
  outBytes[outOff + 14] = (t3 >>> 8) & 0xff;
  outBytes[outOff + 15] = t3 & 0xff;
}

/**
 * MAYO Spec v1.1 §2.1.3 AES-128-CTR:
 * Output = first `outLen` bytes of AES-128(key, iv XOR i) for i = 0, 1, ...
 * where i is encoded as a 16-byte big-endian integer (default iv = 0^16).
 */
export function aes128Ctr(key16, outLen, iv16 = null) {
  if (!Number.isInteger(outLen) || outLen < 0) {
    throw new Error(`AES-128-CTR 输出长度须为非负整数（收到 ${outLen}）`);
  }
  const rk = aes128ExpandKey(key16);
  const iv = iv16 ? iv16 : new Uint8Array(16);
  if (iv.length !== 16) throw new Error(`AES-128-CTR IV 须为 16 字节（收到 ${iv.length}）`);

  const out = new Uint8Array(outLen);
  const ctr = new Uint8Array(16);
  const blk = new Uint8Array(16);
  const blocks = Math.ceil(outLen / 16);

  for (let i = 0; i < blocks; i++) {
    ctr.set(iv);
    // 16-byte big-endian integer i XORed into ctr[12..15] (sufficient for i < 2^32)
    ctr[12] ^= (i >>> 24) & 0xff;
    ctr[13] ^= (i >>> 16) & 0xff;
    ctr[14] ^= (i >>> 8) & 0xff;
    ctr[15] ^= i & 0xff;

    const dstOff = i << 4;
    if (dstOff + 16 <= outLen) {
      aes128EncryptBlock(rk, ctr, 0, out, dstOff);
    } else {
      aes128EncryptBlock(rk, ctr, 0, blk, 0);
      out.set(blk.subarray(0, outLen - dstOff), dstOff);
    }
  }
  return out;
}

// ============================================================
// MAYO Spec v1.1 §2.1.4 Encoding / Decoding (Nibble Packing)
// ============================================================

/** EncodeVec: packs F_16 elements (even index = low nibble, odd index = high nibble). */
export function mayoEncodeVec(vec) {
  const len = vec.length;
  const out = new Uint8Array((len + 1) >> 1);
  for (let i = 0; i < len; i += 2) {
    const lo = vec[i] & 0x0f;
    const hi = i + 1 < len ? (vec[i + 1] & 0x0f) : 0;
    out[i >> 1] = lo | (hi << 4);
  }
  return out;
}

/** DecodeVec: unpacks ceil(len/2) bytes into `len` F_16 elements. */
export function mayoDecodeVec(len, bytes, offset = 0) {
  const needed = (len + 1) >> 1;
  if (offset + needed > bytes.length) {
    throw new Error(`DecodeVec 越界：需要 ${needed} 字节，余 ${bytes.length - offset}`);
  }
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 2) {
    const b = bytes[offset + (i >> 1)];
    out[i] = b & 0x0f;
    if (i + 1 < len) out[i + 1] = (b >>> 4) & 0x0f;
  }
  return out;
}

/**
 * DecodeMatrices (MAYO Spec v1.1):
 * Flattened layout: entry index `e` (row-major over (r, c), c >= r if triangular)
 * holds `m` F_16 elements at slice [e * m .. (e + 1) * m).
 */
function decodeMatricesFlat(numEntries, bytes, offset = 0) {
  const m = P.m;
  const mBytes = P.mBytes;
  const totalBytes = numEntries * mBytes;
  if (offset + totalBytes > bytes.length) {
    throw new Error(`DecodeMatrices 字节不足：需要 ${totalBytes}B，余 ${bytes.length - offset}B`);
  }
  const out = new Uint8Array(numEntries * m);
  for (let e = 0; e < numEntries; e++) {
    const bOff = offset + e * mBytes;
    const dst = e * m;
    for (let a = 0; a < m; a += 2) {
      const b = bytes[bOff + (a >> 1)];
      out[dst + a] = b & 0x0f;
      out[dst + a + 1] = (b >>> 4) & 0x0f;
    }
  }
  return out;
}

function encodeMatricesFlat(numEntries, flat) {
  const m = P.m;
  const mBytes = P.mBytes;
  const out = new Uint8Array(numEntries * mBytes);
  for (let e = 0; e < numEntries; e++) {
    const bOff = e * mBytes;
    const src = e * m;
    for (let a = 0; a < m; a += 2) {
      out[bOff + (a >> 1)] = (flat[src + a] & 0x0f) | ((flat[src + a + 1] & 0x0f) << 4);
    }
  }
  return out;
}

/** DecodeO: v x o matrix in row-major order (v=78, o=8 -> 624 elements = 312 B). */
function decodeO(bytes, offset = 0) {
  return mayoDecodeVec(P.v * P.o, bytes, offset);
}

// ============================================================
// Polynomial Reduction mod f_78(z) = z^78 + z^2 + z + x^3
// ============================================================

/** Reduce a polynomial over F_16 of degree < acc.length modulo f_78(z) in-place, returning [0..m-1]. */
function reduceModF78InPlace(acc) {
  const m = P.m;
  for (let deg = acc.length - 1; deg >= m; deg--) {
    const top = acc[deg];
    if (top !== 0) {
      // f_tail = [8 (x^3), 1 (z), 1 (z^2)]
      acc[deg - m] ^= GF16_MUL[(top << 4) | 8];
      acc[deg - m + 1] ^= top;
      acc[deg - m + 2] ^= top;
      acc[deg] = 0;
    }
  }
  return acc.subarray(0, m);
}

// ============================================================
// Core MAYO-1 Algorithms (Spec v1.1 Alg 2, 4, 5, 6, 8, 9)
// ============================================================

/**
 * Algorithm 5: MAYO.ExpandPK(cpk)
 * cpk = seed_pk (16 B) || P3 (1404 B) = 1420 B
 */
export function mayoExpandPK(cpkInput) {
  const cpk = hexToBytes(cpkInput, "MAYO-1 公钥 cpk");
  if (cpk.length !== P.cpkBytes) {
    throw new Error(`MAYO-1 公钥长度错误：期望 ${P.cpkBytes} 字节，实得 ${cpk.length} 字节`);
  }
  const seedPk = cpk.slice(0, P.pkSeedBytes);
  const p12Bytes = aes128Ctr(seedPk, P.p1Bytes + P.p2Bytes);
  const P1 = decodeMatricesFlat(P.p1Entries, p12Bytes, 0);
  const P2 = decodeMatricesFlat(P.p2Entries, p12Bytes, P.p1Bytes);
  const P3 = decodeMatricesFlat(P.p3Entries, cpk, P.pkSeedBytes);
  return { seedPk, P1, P2, P3 };
}

/**
 * Algorithm 4: MAYO.CompactKeyGen()
 * Deterministic when 24-byte `seedSkInput` is supplied; otherwise uses randSource.randomBytes(24).
 */
export function mayoKeyGenBytes(seedSkInput = null) {
  let seedSk;
  if (seedSkInput != null && !(typeof seedSkInput === "string" && seedSkInput.trim() === "")) {
    seedSk = hexToBytes(seedSkInput, "MAYO-1 私钥种子 seed_sk");
    if (seedSk.length !== P.skSeedBytes) {
      throw new Error(`MAYO-1 私钥种子须为 ${P.skSeedBytes} 字节（实得 ${seedSk.length} 字节）`);
    }
  } else {
    seedSk = randomBytes(P.skSeedBytes);
  }

  const S = shake256(seedSk, P.pkSeedBytes + P.oBytes);
  const seedPk = S.slice(0, P.pkSeedBytes);
  const O = decodeO(S, P.pkSeedBytes); // v * o flat row-major

  const p12Bytes = aes128Ctr(seedPk, P.p1Bytes + P.p2Bytes);
  const P1 = decodeMatricesFlat(P.p1Entries, p12Bytes, 0);
  const P2 = decodeMatricesFlat(P.p2Entries, p12Bytes, P.p1Bytes);

  const m = P.m;
  const v = P.v;
  const o = P.o;

  // Step 1: T = P1 * O + P2 (dimensions v x o, each entry is an m-vector)
  const T = new Uint8Array(v * o * m);
  T.set(P2);

  let p1Idx = 0;
  for (let r = 0; r < v; r++) {
    const tRowBase = r * o;
    for (let c = r; c < v; c++, p1Idx++) {
      const p1Off = p1Idx * m;
      const oRowBase = c * o;
      for (let j = 0; j < o; j++) {
        const ocj = O[oRowBase + j];
        if (ocj === 0) continue;
        const mulRow = ocj << 4;
        const tOff = (tRowBase + j) * m;
        for (let a = 0; a < m; a++) {
          T[tOff + a] ^= GF16_MUL[mulRow | P1[p1Off + a]];
        }
      }
    }
  }

  // Step 2: M3 = O^T * T (dimensions o x o, each entry is an m-vector)
  const M3 = new Uint8Array(o * o * m);
  for (let r = 0; r < v; r++) {
    const oRowBase = r * o;
    const tRowBase = r * o;
    for (let i = 0; i < o; i++) {
      const ori = O[oRowBase + i];
      if (ori === 0) continue;
      const mulRow = ori << 4;
      for (let j = 0; j < o; j++) {
        const tOff = (tRowBase + j) * m;
        const m3Off = (i * o + j) * m;
        for (let a = 0; a < m; a++) {
          M3[m3Off + a] ^= GF16_MUL[mulRow | T[tOff + a]];
        }
      }
    }
  }

  // Step 3: P3 = Upper(M3) (char 2: -M3 = M3; Upper(M)[i,j] = M[i,j] ^ M[j,i] for i < j)
  const P3 = new Uint8Array(P.p3Entries * m);
  let p3Idx = 0;
  for (let i = 0; i < o; i++) {
    for (let j = i; j < o; j++, p3Idx++) {
      const dst = p3Idx * m;
      const ij = (i * o + j) * m;
      if (i === j) {
        for (let a = 0; a < m; a++) P3[dst + a] = M3[ij + a];
      } else {
        const ji = (j * o + i) * m;
        for (let a = 0; a < m; a++) P3[dst + a] = M3[ij + a] ^ M3[ji + a];
      }
    }
  }

  const p3Bytes = encodeMatricesFlat(P.p3Entries, P3);
  const cpk = concatBytes(seedPk, p3Bytes);
  const csk = seedSk.slice();

  return { csk, cpk, seedSk: csk, seedPk };
}

/**
 * Algorithm 6: MAYO.ExpandSK(csk)
 * Computes O, P1, and L_a = (P1_a + P1_a^T) * O + P2_a for a = 0..m-1.
 */
export function mayoExpandSK(cskInput) {
  const csk = hexToBytes(cskInput, "MAYO-1 私钥 csk");
  if (csk.length !== P.cskBytes) {
    throw new Error(`MAYO-1 私钥长度错误：期望 ${P.cskBytes} 字节，实得 ${csk.length} 字节`);
  }
  const seedSk = csk.slice(0, P.skSeedBytes);
  const S = shake256(seedSk, P.pkSeedBytes + P.oBytes);
  const seedPk = S.slice(0, P.pkSeedBytes);
  const O = decodeO(S, P.pkSeedBytes);

  const p12Bytes = aes128Ctr(seedPk, P.p1Bytes + P.p2Bytes);
  const P1 = decodeMatricesFlat(P.p1Entries, p12Bytes, 0);
  const P2 = decodeMatricesFlat(P.p2Entries, p12Bytes, P.p1Bytes);

  const m = P.m;
  const v = P.v;
  const o = P.o;

  // L = (P1 + P1^T) * O + P2
  // In characteristic 2, diagonal entries of (P1 + P1^T) vanish; off-diagonal (r < c)
  // contribute P1[r,c] at both (r, c) and (c, r).
  const L = new Uint8Array(v * o * m);
  L.set(P2);

  let p1Idx = 0;
  for (let r = 0; r < v; r++) {
    for (let c = r; c < v; c++, p1Idx++) {
      if (r === c) continue;
      const p1Off = p1Idx * m;
      const oRowC = c * o;
      const oRowR = r * o;
      const lRowR = r * o;
      const lRowC = c * o;
      for (let j = 0; j < o; j++) {
        const ocj = O[oRowC + j];
        if (ocj !== 0) {
          const mulRow = ocj << 4;
          const dst = (lRowR + j) * m;
          for (let a = 0; a < m; a++) L[dst + a] ^= GF16_MUL[mulRow | P1[p1Off + a]];
        }
        const orj = O[oRowR + j];
        if (orj !== 0) {
          const mulRow = orj << 4;
          const dst = (lRowC + j) * m;
          for (let a = 0; a < m; a++) L[dst + a] ^= GF16_MUL[mulRow | P1[p1Off + a]];
        }
      }
    }
  }

  return { seedSk, seedPk, O, P1, L };
}

/**
 * Algorithm 2: SampleSolution(A, y, r) over F_16
 * A is flat row-major Uint8Array(m * ko), y is Uint8Array(m), r is Uint8Array(ko).
 * Returns Uint8Array(ko) satisfying A*x = y if rank(A) == m, else null.
 */
function sampleSolution(A, y, r) {
  const m = P.m;
  const ko = P.ko;
  const cols = ko + 1;

  // Augmented matrix rows: [A | y + A*r]
  const rows = new Array(m);
  for (let row = 0; row < m; row++) {
    const arr = new Uint8Array(cols);
    const aOff = row * ko;
    let ar = 0;
    for (let c = 0; c < ko; c++) {
      const aVal = A[aOff + c];
      arr[c] = aVal;
      if (aVal !== 0 && r[c] !== 0) ar ^= GF16_MUL[(aVal << 4) | r[c]];
    }
    arr[ko] = y[row] ^ ar;
    rows[row] = arr;
  }

  // Row Echelon Form (EF) with leading 1s
  const pivotCols = new Int16Array(m).fill(-1);
  let pivotRow = 0;
  for (let col = 0; col < ko && pivotRow < m; col++) {
    let found = -1;
    for (let row = pivotRow; row < m; row++) {
      if (rows[row][col] !== 0) {
        found = row;
        break;
      }
    }
    if (found === -1) continue;
    if (found !== pivotRow) {
      const tmp = rows[pivotRow];
      rows[pivotRow] = rows[found];
      rows[found] = tmp;
    }
    const prow = rows[pivotRow];
    const lead = prow[col];
    if (lead !== 1) {
      const inv = GF16_INV[lead];
      const mulRow = inv << 4;
      for (let c = col; c < cols; c++) prow[c] = GF16_MUL[mulRow | prow[c]];
    }
    for (let row = pivotRow + 1; row < m; row++) {
      const rrow = rows[row];
      const factor = rrow[col];
      if (factor !== 0) {
        const mulRow = factor << 4;
        for (let c = col; c < cols; c++) rrow[c] ^= GF16_MUL[mulRow | prow[c]];
      }
    }
    pivotCols[pivotRow] = col;
    pivotRow++;
  }

  if (pivotRow < m) return null; // rank(A) < m

  // Back-substitution
  const x = r.slice();
  for (let row = m - 1; row >= 0; row--) {
    const col = pivotCols[row];
    const yr = rows[row][ko];
    if (yr !== 0) {
      x[col] ^= yr;
      const mulRow = yr << 4;
      for (let r2 = 0; r2 < row; r2++) {
        const factor = rows[r2][col];
        if (factor !== 0) rows[r2][ko] ^= GF16_MUL[mulRow | factor];
      }
    }
  }
  return x;
}

/**
 * Algorithm 8: MAYO.Sign(csk, M)
 * Optional 24-byte `rndInput` allows deterministic signing for testing/reproducibility;
 * when omitted, draws 24 bytes from randSource.randomBytes.
 */
export function mayoSignBytes(cskInput, msgInput, rndInput = null) {
  const esk = mayoExpandSK(cskInput);
  const msg = toMsgBytes(msgInput);
  const { seedSk, O, P1, L } = esk;

  let R;
  if (rndInput != null && !(typeof rndInput === "string" && rndInput.trim() === "")) {
    R = hexToBytes(rndInput, "签名随机性 R");
    if (R.length !== P.saltBytes) {
      throw new Error(`MAYO-1 签名随机性 R 须为 ${P.saltBytes} 字节（实得 ${R.length} 字节）`);
    }
  } else {
    R = randomBytes(P.saltBytes);
  }

  const m = P.m;
  const v = P.v;
  const o = P.o;
  const k = P.k;
  const ko = P.ko;
  const n = P.n;
  const numPairs = (k * (k + 1)) >> 1; // 55
  const polyLen = m + numPairs;        // 133 (>= m + 54)

  const mDigest = shake256(msg, P.digestBytes);
  const salt = shake256(concatBytes(mDigest, R, seedSk), P.saltBytes);
  const t = mayoDecodeVec(m, shake256(concatBytes(mDigest, salt), P.mBytes));

  const vSeedPrefix = concatBytes(mDigest, salt, seedSk, new Uint8Array(1));
  const vTotalBytes = k * P.vBytes + P.koBytes;

  for (let ctr = 0; ctr <= 255; ctr++) {
    vSeedPrefix[vSeedPrefix.length - 1] = ctr;
    const V = shake256(vSeedPrefix, vTotalBytes);

    // Decode vinegar vectors v_0 .. v_{k-1} (each length v=78) and r (length ko=80)
    const vs = new Array(k);
    for (let i = 0; i < k; i++) {
      vs[i] = mayoDecodeVec(v, V, i * P.vBytes);
    }
    const rVec = mayoDecodeVec(ko, V, k * P.vBytes);

    // Compute M_i (o x m transposed -> M_i[j * m + a] = (v_i^T * L_a)[j]) for i = 0..k-1
    const Ms = new Array(k);
    for (let i = 0; i < k; i++) {
      const vi = vs[i];
      const Mi = new Uint8Array(o * m);
      for (let r = 0; r < v; r++) {
        const vir = vi[r];
        if (vir === 0) continue;
        const mulRow = vir << 4;
        const lRowBase = r * o;
        for (let j = 0; j < o; j++) {
          const lOff = (lRowBase + j) * m;
          const mOff = j * m;
          for (let a = 0; a < m; a++) {
            Mi[mOff + a] ^= GF16_MUL[mulRow | L[lOff + a]];
          }
        }
      }
      Ms[i] = Mi;
    }

    // Precompute U_j[r * m + a] = sum_{c >= r} P1_a[r, c] * v_j[c] for j = 0..k-1
    const Us = new Array(k);
    for (let j = 0; j < k; j++) Us[j] = new Uint8Array(v * m);
    let p1Idx = 0;
    for (let r = 0; r < v; r++) {
      const rOff = r * m;
      for (let c = r; c < v; c++, p1Idx++) {
        const p1Off = p1Idx * m;
        for (let j = 0; j < k; j++) {
          const vjc = vs[j][c];
          if (vjc === 0) continue;
          const mulRow = vjc << 4;
          const Uj = Us[j];
          for (let a = 0; a < m; a++) {
            Uj[rOff + a] ^= GF16_MUL[mulRow | P1[p1Off + a]];
          }
        }
      }
    }

    // Accumulate polynomial buffers (length polyLen) for y and each of the ko columns of A
    const yPoly = new Uint8Array(polyLen);
    const aPolys = new Array(ko);
    for (let col = 0; col < ko; col++) aPolys[col] = new Uint8Array(polyLen);

    let ell = 0;
    const uVec = new Uint8Array(m);

    // Spec v1.1 Algorithm 8 loop order: i from 0 to k-1, j from k-1 down to i
    for (let i = 0; i < k; i++) {
      const vi = vs[i];
      const Ui = Us[i];
      const Mi = Ms[i];
      for (let j = k - 1; j >= i; j--) {
        uVec.fill(0);
        if (i === j) {
          // u = v_i^T * P1 * v_i
          for (let r = 0; r < v; r++) {
            const vir = vi[r];
            if (vir === 0) continue;
            const mulRow = vir << 4;
            const uOff = r * m;
            for (let a = 0; a < m; a++) uVec[a] ^= GF16_MUL[mulRow | Ui[uOff + a]];
          }
          // yPoly += z^ell * u
          for (let a = 0; a < m; a++) yPoly[a + ell] ^= uVec[a];
          // A[:, i*o .. (i+1)*o-1] += z^ell * M_i
          const colBase = i * o;
          for (let c = 0; c < o; c++) {
            const dst = aPolys[colBase + c];
            const mOff = c * m;
            for (let a = 0; a < m; a++) dst[a + ell] ^= Mi[mOff + a];
          }
        } else {
          // u = v_i^T * P1 * v_j + v_j^T * P1 * v_i
          const vj = vs[j];
          const Uj = Us[j];
          const Mj = Ms[j];
          for (let r = 0; r < v; r++) {
            const vir = vi[r];
            const vjr = vj[r];
            const uOff = r * m;
            if (vir !== 0) {
              const mulRow = vir << 4;
              for (let a = 0; a < m; a++) uVec[a] ^= GF16_MUL[mulRow | Uj[uOff + a]];
            }
            if (vjr !== 0) {
              const mulRow = vjr << 4;
              for (let a = 0; a < m; a++) uVec[a] ^= GF16_MUL[mulRow | Ui[uOff + a]];
            }
          }
          for (let a = 0; a < m; a++) yPoly[a + ell] ^= uVec[a];
          // A[:, i*o ..] += z^ell * M_j;  A[:, j*o ..] += z^ell * M_i
          const colBaseI = i * o;
          const colBaseJ = j * o;
          for (let c = 0; c < o; c++) {
            const dstI = aPolys[colBaseI + c];
            const dstJ = aPolys[colBaseJ + c];
            const mOff = c * m;
            for (let a = 0; a < m; a++) {
              dstI[a + ell] ^= Mj[mOff + a];
              dstJ[a + ell] ^= Mi[mOff + a];
            }
          }
        }
        ell++;
      }
    }

    // Reduce yPoly and all ko columns of A modulo f_78(z)
    const yRed = reduceModF78InPlace(yPoly);
    const yTarget = new Uint8Array(m);
    for (let a = 0; a < m; a++) yTarget[a] = t[a] ^ yRed[a];

    const A = new Uint8Array(m * ko);
    for (let col = 0; col < ko; col++) {
      const colRed = reduceModF78InPlace(aPolys[col]);
      for (let row = 0; row < m; row++) A[row * ko + col] = colRed[row];
    }

    const x = sampleSolution(A, yTarget, rVec);
    if (x !== null) {
      // Assemble s = (s_0 || ... || s_{k-1}), s_i = (v_i + O * x_i) || x_i
      const sAll = new Uint8Array(k * n);
      for (let i = 0; i < k; i++) {
        const sBase = i * n;
        const xBase = i * o;
        const vi = vs[i];
        for (let r = 0; r < v; r++) {
          let acc = vi[r];
          const oRow = r * o;
          for (let c = 0; c < o; c++) {
            const xc = x[xBase + c];
            if (xc !== 0) acc ^= GF16_MUL[(O[oRow + c] << 4) | xc];
          }
          sAll[sBase + r] = acc;
        }
        for (let c = 0; c < o; c++) {
          sAll[sBase + v + c] = x[xBase + c];
        }
      }
      const sig = concatBytes(mayoEncodeVec(sAll), salt);
      return {
        sig,
        salt,
        rnd: R,
        mDigest,
        target: t,
        ctr,
      };
    }
  }

  throw new Error("MAYO-1 签名失败：连续 256 次采样线性系统均不满秩（私钥或随机源异常）");
}

/**
 * Algorithm 9: MAYO.Verify(cpk, M, sig)
 * Returns { valid, reason, targetHex, evaluatedHex, saltHex, sigLen, pkLen }.
 */
export function mayoVerifyBytes(cpkInput, msgInput, sigInput) {
  const cpk = hexToBytes(cpkInput, "MAYO-1 公钥 cpk");
  const sig = hexToBytes(sigInput, "MAYO-1 签名 sig");
  const msg = toMsgBytes(msgInput);

  if (cpk.length !== P.cpkBytes) {
    return {
      valid: false,
      reason: `公钥长度不符：MAYO-1 应为 ${P.cpkBytes} 字节，实得 ${cpk.length} 字节`,
      pkLen: cpk.length,
      sigLen: sig.length,
    };
  }
  if (sig.length !== P.sigBytes) {
    return {
      valid: false,
      reason: `签名长度不符：MAYO-1 应为 ${P.sigBytes} 字节，实得 ${sig.length} 字节`,
      pkLen: cpk.length,
      sigLen: sig.length,
    };
  }

  const { P1, P2, P3 } = mayoExpandPK(cpk);
  const m = P.m;
  const v = P.v;
  const o = P.o;
  const n = P.n;
  const k = P.k;
  const numPairs = (k * (k + 1)) >> 1;

  const sAll = mayoDecodeVec(k * n, sig, 0);
  const salt = sig.subarray(P.knBytes, P.sigBytes);
  const mDigest = shake256(msg, P.digestBytes);
  const t = mayoDecodeVec(m, shake256(concatBytes(mDigest, salt), P.mBytes));

  const ss = new Array(k);
  for (let i = 0; i < k; i++) ss[i] = sAll.subarray(i * n, (i + 1) * n);

  // Precompute U_j[r * m + a] = sum_{c >= r} P_a[r, c] * s_j[c] across P1, P2, P3
  const Us = new Array(k);
  for (let j = 0; j < k; j++) Us[j] = new Uint8Array(n * m);

  // Block P1: rows 0..v-1, cols r..v-1
  let idx = 0;
  for (let r = 0; r < v; r++) {
    const rOff = r * m;
    for (let c = r; c < v; c++, idx++) {
      const pOff = idx * m;
      for (let j = 0; j < k; j++) {
        const sjc = ss[j][c];
        if (sjc === 0) continue;
        const mulRow = sjc << 4;
        const Uj = Us[j];
        for (let a = 0; a < m; a++) Uj[rOff + a] ^= GF16_MUL[mulRow | P1[pOff + a]];
      }
    }
  }

  // Block P2: rows 0..v-1, cols v..n-1
  idx = 0;
  for (let r = 0; r < v; r++) {
    const rOff = r * m;
    for (let c = 0; c < o; c++, idx++) {
      const pOff = idx * m;
      const col = v + c;
      for (let j = 0; j < k; j++) {
        const sjc = ss[j][col];
        if (sjc === 0) continue;
        const mulRow = sjc << 4;
        const Uj = Us[j];
        for (let a = 0; a < m; a++) Uj[rOff + a] ^= GF16_MUL[mulRow | P2[pOff + a]];
      }
    }
  }

  // Block P3: rows v..n-1, cols r..n-1
  idx = 0;
  for (let r = 0; r < o; r++) {
    const rOff = (v + r) * m;
    for (let c = r; c < o; c++, idx++) {
      const pOff = idx * m;
      const col = v + c;
      for (let j = 0; j < k; j++) {
        const sjc = ss[j][col];
        if (sjc === 0) continue;
        const mulRow = sjc << 4;
        const Uj = Us[j];
        for (let a = 0; a < m; a++) Uj[rOff + a] ^= GF16_MUL[mulRow | P3[pOff + a]];
      }
    }
  }

  // Evaluate P*(s) = sum_{0 <= i <= j < k} E_ell * (P(s_i) or P'(s_i, s_j))
  const yPoly = new Uint8Array(m + numPairs);
  const uVec = new Uint8Array(m);
  let ell = 0;
  for (let i = 0; i < k; i++) {
    const si = ss[i];
    const Ui = Us[i];
    for (let j = k - 1; j >= i; j--) {
      uVec.fill(0);
      if (i === j) {
        for (let r = 0; r < n; r++) {
          const sir = si[r];
          if (sir === 0) continue;
          const mulRow = sir << 4;
          const uOff = r * m;
          for (let a = 0; a < m; a++) uVec[a] ^= GF16_MUL[mulRow | Ui[uOff + a]];
        }
      } else {
        const sj = ss[j];
        const Uj = Us[j];
        for (let r = 0; r < n; r++) {
          const sir = si[r];
          const sjr = sj[r];
          const uOff = r * m;
          if (sir !== 0) {
            const mulRow = sir << 4;
            for (let a = 0; a < m; a++) uVec[a] ^= GF16_MUL[mulRow | Uj[uOff + a]];
          }
          if (sjr !== 0) {
            const mulRow = sjr << 4;
            for (let a = 0; a < m; a++) uVec[a] ^= GF16_MUL[mulRow | Ui[uOff + a]];
          }
        }
      }
      for (let a = 0; a < m; a++) yPoly[a + ell] ^= uVec[a];
      ell++;
    }
  }

  const yEval = reduceModF78InPlace(yPoly);
  let match = true;
  for (let a = 0; a < m; a++) {
    if (yEval[a] !== t[a]) {
      match = false;
      break;
    }
  }

  const targetHex = bytesToHex(mayoEncodeVec(t));
  const evaluatedHex = bytesToHex(mayoEncodeVec(yEval));

  return {
    valid: match,
    reason: match ? "P*(s) == t 逐元素匹配（78 个 F_16 分量完全一致）" : "P*(s) != t（签名、消息或公钥不匹配或已被篡改）",
    targetHex,
    evaluatedHex,
    saltHex: bytesToHex(salt),
    pkLen: cpk.length,
    sigLen: sig.length,
  };
}

// ============================================================
// Operation Registration (cat: "postQuantum", metadataVersion: 1)
// ============================================================

register({
  id: "mayoKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:key-generation", "math:multivariate", "data:text"],
  family: "mayo",
  familyLabel: "keygen",
  cat: "postQuantum",
  name: "MAYO-1 密钥生成（Round 3 候选）",
  desc: "MAYO-1（NIST Additional Signatures Round 3 候选，Spec v1.1，NIST IR 8610 2026-05）：基于 F_16（x^4+x+1）油醋多元二次映射（n=86, m=78, o=8, k=10），生成 1420B 紧凑公钥 cpk 与 24B 紧凑私钥 csk；纯 JS 非恒定时间教学/互操作实现",
  params: [
    {
      sensitive: true,
      key: "seed",
      label: "私钥种子 seed_sk (24B hex，留空随机)",
      labelKey: "op.mayoKeyGen.param.seed",
      type: "text",
      default: "",
      placeholder: "留空走统一随机源；48 位 hex 可确定性复现",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥摘要 JSON", labelKey: "op.mayoKeyGen.port.summary" },
      { key: "publicKey", source: "json", path: ["cpk"], format: "text", label: "紧凑公钥 cpk (hex)", labelKey: "op.mayoKeyGen.port.publicKey" },
      { key: "privateKey", source: "json", path: ["csk"], format: "text", label: "紧凑私钥 csk (hex)", labelKey: "op.mayoKeyGen.port.privateKey" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.mayoKeyGen.port.status" },
    ],
  },
  run: (_t, p = {}) => {
    const t0 = Date.now();
    const r = mayoKeyGenBytes(p && p.seed);
    const ms = Date.now() - t0;
    const cpkHex = bytesToHex(r.cpk);
    const cskHex = bytesToHex(r.csk);
    const seedPkHex = bytesToHex(r.seedPk);
    return {
      status: "ok",
      text: [
        "=== MAYO-1 密钥生成（NIST Round 3 候选 / Spec v1.1）===",
        `参数集: MAYO-1 (F_16, n=${P.n}, m=${P.m}, o=${P.o}, k=${P.k}, v=${P.v}, f(z)=${P.fPoly})`,
        `耗时: ${ms} ms`,
        `seed_pk (16 B): ${seedPkHex}`,
        `紧凑公钥 cpk (${r.cpk.length} B = seed_pk 16B ‖ P3 1404B):`,
        cpkHex,
        `紧凑私钥 csk (${r.csk.length} B = seed_sk):`,
        cskHex,
        "",
        "⚠ 状态与安全边界：MAYO-1 为 NIST Additional Signatures Round 3 候选方案（尚未发布终版 FIPS）；本模块为纯 JS 非恒定时间实现，适用于教学、规范核验与测试，勿用于抗侧信道生产签名。",
      ].join("\n"),
      json: {
        parameterSet: P.name,
        specVersion: P.specVersion,
        n: P.n,
        m: P.m,
        o: P.o,
        k: P.k,
        cpk: cpkHex,
        csk: cskHex,
        seedPk: seedPkHex,
        cpkBytes: r.cpk.length,
        cskBytes: r.csk.length,
      },
      files: [
        { name: "mayo1_cpk.hex", mime: "text/plain", bytes: TE.encode(cpkHex + "\n") },
        { name: "mayo1_csk.priv.hex", mime: "text/plain", bytes: TE.encode(cskHex + "\n") },
      ],
    };
  },
});

register({
  id: "mayoSign",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "sign" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:authenticity", "math:multivariate", "data:bytes"],
  acceptsBytes: true,
  family: "mayo",
  familyLabel: "sign",
  cat: "postQuantum",
  name: "MAYO-1 签名（Round 3 候选）",
  desc: "MAYO-1（Spec v1.1 Alg 8）多元二次签名：展开 csk 得油空间 O 与线性映射 L，经 SHAKE256/AES-128-CTR 采样醋向量并在 F_16 上高斯消元求解鞭打方程 P*(s)=t，输出 454B 紧凑签名（EncodeVec(s) 430B ‖ salt 24B）；纯 JS 非恒定时间实现",
  params: [
    {
      sensitive: true,
      key: "csk",
      label: "紧凑私钥 csk (24B hex)",
      labelKey: "op.mayoSign.param.csk",
      type: "text",
      default: "",
      placeholder: "MAYO-1 密钥生成输出的 24 字节 csk hex",
    },
    {
      sensitive: true,
      key: "rnd",
      label: "随机性 R (24B hex，留空随机)",
      labelKey: "op.mayoSign.param.rnd",
      type: "text",
      default: "",
      placeholder: "留空走统一随机源；固定 24B hex 可确定性复现",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "签名摘要 JSON", labelKey: "op.mayoSign.port.summary" },
      { key: "signature", source: "json", path: ["signature"], format: "text", label: "签名 sig (hex)", labelKey: "op.mayoSign.port.signature" },
      { key: "salt", source: "json", path: ["salt"], format: "text", label: "盐值 salt (hex)", labelKey: "op.mayoSign.port.salt" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.mayoSign.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : toMsgBytes(String(t ?? ""));
    const t0 = Date.now();
    const r = mayoSignBytes(p && p.csk, msg, p && p.rnd);
    const ms = Date.now() - t0;
    const sigHex = bytesToHex(r.sig);
    const saltHex = bytesToHex(r.salt);
    const targetHex = bytesToHex(mayoEncodeVec(r.target));
    return {
      status: "ok",
      text: [
        "=== MAYO-1 签名（NIST Round 3 候选 / Spec v1.1）===",
        `参数集: MAYO-1 (n=${P.n}, m=${P.m}, o=${P.o}, k=${P.k}, q=16)`,
        `消息长度: ${msg.length} B`,
        `采样计数器 ctr: ${r.ctr}（第 ${r.ctr + 1} 轮满秩求解成功）；耗时: ${ms} ms`,
        `salt (24 B): ${saltHex}`,
        `目标向量 t (39 B / 78 个 F_16 元素): ${targetHex}`,
        `签名 sig (${r.sig.length} B = EncodeVec(s) 430B ‖ salt 24B):`,
        sigHex,
        "",
        "⚠ 纯 JS 教学/测试实现非恒定时间；请将公钥 cpk、原文与签名交给「MAYO-1 验签」。",
      ].join("\n"),
      json: {
        parameterSet: P.name,
        specVersion: P.specVersion,
        msgBytes: msg.length,
        ctr: r.ctr,
        salt: saltHex,
        target: targetHex,
        signature: sigHex,
        sigBytes: r.sig.length,
      },
      files: [
        { name: "mayo1.sig", mime: "application/octet-stream", bytes: r.sig },
      ],
    };
  },
});

register({
  id: "mayoVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "verify" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:verification", "math:multivariate", "data:bytes"],
  acceptsBytes: true,
  family: "mayo",
  familyLabel: "verify",
  cat: "postQuantum",
  name: "MAYO-1 验签（Round 3 候选）",
  desc: "MAYO-1（Spec v1.1 Alg 9）验签：由 1420B 紧凑公钥 cpk 经 AES-128-CTR 展开公开二次映射 P=(P1,P2,P3)，在 F_16[z]/(z^78+z^2+z+x^3) 上直接计算鞭打映射 P*(s) 并与 SHAKE256 摘要目标向量 t 逐元素比对",
  params: [
    {
      key: "cpk",
      label: "紧凑公钥 cpk (1420B hex)",
      labelKey: "op.mayoVerify.param.cpk",
      type: "textarea",
      default: "",
      placeholder: "MAYO-1 密钥生成输出的 1420 字节 cpk hex",
    },
    {
      key: "sig",
      label: "签名 sig (454B hex)",
      labelKey: "op.mayoVerify.param.sig",
      type: "textarea",
      default: "",
      placeholder: "MAYO-1 签名输出的 454 字节 sig hex",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "验签摘要 JSON", labelKey: "op.mayoVerify.port.summary" },
      { key: "valid", source: "json", path: ["valid"], format: "text", label: "是否有效", labelKey: "op.mayoVerify.port.valid" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.mayoVerify.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : toMsgBytes(String(t ?? ""));
    const t0 = Date.now();
    const r = mayoVerifyBytes(p && p.cpk, msg, p && p.sig);
    const ms = Date.now() - t0;
    const lines = [
      "=== MAYO-1 验签（NIST Round 3 候选 / Spec v1.1）===",
      `参数集: MAYO-1 (n=${P.n}, m=${P.m}, o=${P.o}, k=${P.k}, q=16, f(z)=${P.fPoly})`,
      `公钥长度: ${r.pkLen}/${P.cpkBytes} B；签名长度: ${r.sigLen}/${P.sigBytes} B`,
      `消息长度: ${msg.length} B；耗时: ${ms} ms`,
    ];
    if (r.saltHex) lines.push(`salt (24 B): ${r.saltHex}`);
    if (r.targetHex) lines.push(`目标向量 t (39 B):     ${r.targetHex}`);
    if (r.evaluatedHex) lines.push(`实算 P*(s) (39 B):     ${r.evaluatedHex}`);
    lines.push(`结论: ${r.valid ? "✓ 合法（P*(s) == t）" : "✗ 不合法"} — ${r.reason}`);
    return {
      status: "ok",
      text: lines.join("\n"),
      json: {
        parameterSet: P.name,
        specVersion: P.specVersion,
        valid: r.valid,
        reason: r.reason,
        pkLen: r.pkLen,
        sigLen: r.sigLen,
        salt: r.saltHex || null,
        target: r.targetHex || null,
        evaluated: r.evaluatedHex || null,
      },
    };
  },
});
