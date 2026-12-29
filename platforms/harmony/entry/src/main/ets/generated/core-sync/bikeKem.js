/*
 * bikeKem.js — BIKE Level 1 (BIKE-L1) QC-MDPC Code-Based KEM
 *
 * Standards & Status:
 *   - NIST Post-Quantum Cryptography Standardization Round 4 Candidate
 *     (BIKE specification v5.1 / v5.2, Level 1 parameter set; NOT a finalized NIST FIPS standard).
 *   - NIST FIPS 202 (SHA3-384 / SHAKE256) and FIPS 180-4 (SHA-256 fingerprints).
 *
 * Security & Structure:
 *   - Quasi-Cyclic Moderate-Density Parity-Check (QC-MDPC) code over F_2[X]/(X^r - 1)
 *     with prime r = 12323 (2 primitive mod r), n = 2r = 24646, w = 142 (d = 71 per
 *     circulant block h0, h1), error weight t = 134, shared secret 32 bytes.
 *   - Polynomial inversion via Itoh-Tsujii addition chain in F_2[X]/(X^r - 1).
 *   - Decoding via 5-iteration Black-Gray-Flip (BGF) bit-flipping decoder with
 *     BIKE-L1 threshold T(|S|) = max(floor(0.0069722*|S| + 13.530), 36), tau = 3.
 *   - Constant-structure Fujisaki-Okamoto implicit rejection: re-checks H(m') == (e0', e1')
 *     and returns K(sigma, c) on failure without exposing a decryption-failure oracle.
 *   - Pure JS implementation for verification, education, and interoperability testing;
 *     does NOT claim hardware or side-channel constant-time certification.
 *   - Zero DOM/UI/network dependencies; all randomness drawn solely via randSource.js.
 */

import { register } from "./registry.js";
import { keccak } from "./hash.js";
import { sha256Hex } from "./shaExt.js";
import { randomBytes as randBytes } from "./randSource.js";

// ============================================================
// Byte / Hex Utilities
// ============================================================

const HEX_VAL = new Int8Array(256).fill(-1);
for (let i = 0; i < 10; i++) HEX_VAL[48 + i] = i;
for (let i = 0; i < 6; i++) {
  HEX_VAL[97 + i] = 10 + i;
  HEX_VAL[65 + i] = 10 + i;
}
const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const ENC = new TextEncoder();

function hexToBytes(input, label = "输入") {
  if (input instanceof Uint8Array) return new Uint8Array(input);
  const h = String(input == null ? "" : input).trim().replace(/^0x/i, "").replace(/[\s:]+/g, "");
  if (!h) return new Uint8Array(0);
  if (h.length % 2 !== 0) throw new Error(`${label} hex 长度必须为偶数（当前 ${h.length} 字符）`);
  const out = new Uint8Array(h.length >>> 1);
  for (let i = 0, j = 0; i < out.length; i++, j += 2) {
    const a = HEX_VAL[h.charCodeAt(j)] ?? -1;
    const b = HEX_VAL[h.charCodeAt(j + 1)] ?? -1;
    if (a < 0 || b < 0) throw new Error(`${label} 含非十六进制字符`);
    out[i] = (a << 4) | b;
  }
  return out;
}

function bytesToHex(bytes) {
  const out = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = HEX2[bytes[i]];
  return out.join("");
}

function concatBytes(...parts) {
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

function sha3_384(input) {
  return keccak(104, 0x06, input, 48);
}

function shake256(input, outLen) {
  return keccak(136, 0x1f, input, outLen);
}

// ============================================================
// Parameters: BIKE-L1
// ============================================================

export const BIKE_PARAMS = Object.freeze({
  id: "BIKE-L1",
  name: "BIKE Level 1 (BIKE-L1)",
  level: "NIST L1 (Round 4 Candidate)",
  r: 12323,
  n: 24646,
  w: 142,
  d: 71,
  t: 134,
  nbIter: 5,
  tau: 3,
  rBytes: 1541, // ceil(12323 / 8)
  nWords: 386, // ceil(12323 / 32)
  lastMask: 0x7, // 12323 - 385*32 = 3 bits in word 385
  lastByteMask: 0x7, // 12323 - 1540*8 = 3 bits in byte 1540
  pkLen: 1541,
  skLen: 1541 * 3 + 32, // h0(1541) || h1(1541) || sigma(32) || h(1541) = 4655
  ctLen: 1541 + 32, // c0(1541) || c1(32) = 1573
  ssLen: 32,
  seedLen: 64, // 32B h-seed + 32B sigma
  mLen: 32,
});

const R = BIKE_PARAMS.r;
const D = BIKE_PARAMS.d;
const T_ERR = BIKE_PARAMS.t;
const R_BYTES = BIKE_PARAMS.rBytes;
const NWORDS = BIKE_PARAMS.nWords;
const LAST_MASK = BIKE_PARAMS.lastMask;

// ============================================================
// Binary Circulant Polynomial Arithmetic in F_2[X] / (X^r - 1)
// ============================================================

function bytesToWords(bytes) {
  if (bytes.length !== R_BYTES) {
    throw new Error(`多项式字节长度错误：期望 ${R_BYTES} 字节，实得 ${bytes.length}`);
  }
  const w = new Uint32Array(NWORDS);
  for (let i = 0; i < NWORDS - 1; i++) {
    const o = i * 4;
    w[i] = (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0;
  }
  const o = (NWORDS - 1) * 4; // 1540
  w[NWORDS - 1] = bytes[o] & LAST_MASK;
  return w;
}

function wordsToBytes(w) {
  const out = new Uint8Array(R_BYTES);
  for (let i = 0; i < NWORDS - 1; i++) {
    const v = w[i];
    const o = i * 4;
    out[o] = v & 0xff;
    out[o + 1] = (v >>> 8) & 0xff;
    out[o + 2] = (v >>> 16) & 0xff;
    out[o + 3] = (v >>> 24) & 0xff;
  }
  out[R_BYTES - 1] = w[NWORDS - 1] & LAST_MASK;
  return out;
}

function polyAdd(a, b) {
  const out = new Uint32Array(NWORDS);
  for (let i = 0; i < NWORDS; i++) out[i] = (a[i] ^ b[i]) >>> 0;
  out[NWORDS - 1] &= LAST_MASK;
  return out;
}

/** XOR src * X^p mod (X^r - 1) into out (p in [0, R)). */
function xorRotated(out, src, p) {
  if (p === 0) {
    for (let i = 0; i < NWORDS; i++) out[i] ^= src[i];
    out[NWORDS - 1] &= LAST_MASK;
    return;
  }
  const qw = p >>> 5;
  const bs = p & 31;
  if (bs === 0) {
    for (let i = 0; i < NWORDS - qw; i++) out[i + qw] ^= src[i];
  } else {
    const rs = 32 - bs;
    for (let i = 0; i < NWORDS - qw; i++) {
      const v = src[i];
      out[i + qw] ^= (v << bs) >>> 0;
      if (i + qw + 1 < NWORDS) out[i + qw + 1] ^= v >>> rs;
    }
  }
  const q = R - p;
  const rqw = q >>> 5;
  const rbs = q & 31;
  if (rbs === 0) {
    for (let j = rqw; j < NWORDS; j++) out[j - rqw] ^= src[j];
  } else {
    const lrs = 32 - rbs;
    for (let j = rqw; j < NWORDS; j++) {
      let val = src[j] >>> rbs;
      if (j + 1 < NWORDS) val ^= (src[j + 1] << lrs) >>> 0;
      out[j - rqw] ^= val >>> 0;
    }
  }
  out[NWORDS - 1] &= LAST_MASK;
}

/** Multiply dense polynomial by sparse index list mod (X^r - 1). */
function polyMulSparse(denseWords, indices) {
  const out = new Uint32Array(NWORDS);
  for (let i = 0; i < indices.length; i++) {
    xorRotated(out, denseWords, indices[i]);
  }
  out[NWORDS - 1] &= LAST_MASK;
  return out;
}

/** Multiply two dense polynomials mod (X^r - 1) via 4-bit comb + reduction. */
function polyMulDenseMod(a, b) {
  const T = new Array(16);
  T[0] = new Uint32Array(NWORDS + 1);
  T[1] = new Uint32Array(NWORDS + 1);
  T[1].set(b);
  for (let m = 2; m < 16; m++) {
    const row = new Uint32Array(NWORDS + 1);
    if (m & 1) {
      const prev = T[m ^ 1];
      const t1 = T[1];
      for (let i = 0; i <= NWORDS; i++) row[i] = prev[i] ^ t1[i];
    } else {
      const half = T[m >>> 1];
      let carry = 0;
      for (let i = 0; i <= NWORDS; i++) {
        const v = half[i];
        row[i] = ((v << 1) | carry) >>> 0;
        carry = v >>> 31;
      }
    }
    T[m] = row;
  }

  const prod = new Uint32Array(NWORDS * 2 + 2);
  for (let i = 0; i < NWORDS; i++) {
    const w = a[i];
    if (!w) continue;
    for (let s = 0; s < 32; s += 4) {
      const nib = (w >>> s) & 0xf;
      if (!nib) continue;
      const row = T[nib];
      if (s === 0) {
        for (let j = 0; j <= NWORDS; j++) prod[i + j] ^= row[j];
      } else {
        const rs = 32 - s;
        let prev = 0;
        for (let j = 0; j <= NWORDS; j++) {
          const rv = row[j];
          prod[i + j] ^= ((rv << s) | prev) >>> 0;
          prev = rv >>> rs;
        }
        prod[i + NWORDS + 1] ^= prev;
      }
    }
  }

  // Fold bits >= R (R = 385*32 + 3) back modulo (X^R - 1)
  const out = new Uint32Array(NWORDS);
  for (let j = 0; j < NWORDS; j++) {
    const hi = (prod[j + 385] >>> 3) | (j + 386 < prod.length ? (prod[j + 386] << 29) : 0);
    out[j] = (prod[j] ^ hi) >>> 0;
  }
  out[NWORDS - 1] &= LAST_MASK;
  return out;
}

function modPow2(exp, mod) {
  let res = 1;
  let base = 2 % mod;
  let e = exp;
  while (e > 0) {
    if (e & 1) res = (res * base) % mod;
    base = (base * base) % mod;
    e >>>= 1;
  }
  return res;
}

/** Compute a(X)^(2^k) mod (X^r - 1) in O(r) bit permutation without division. */
function polyPow2k(a, k) {
  const step = modPow2(k, R);
  const out = new Uint32Array(NWORDS);
  let pos = 0;
  for (let i = 0; i < NWORDS; i++) {
    const w = a[i];
    if (!w) {
      pos = (pos + 32 * step) % R;
      continue;
    }
    const maxBit = i === NWORDS - 1 ? 3 : 32;
    for (let bit = 0; bit < maxBit; bit++) {
      if ((w >>> bit) & 1) {
        out[pos >>> 5] |= 1 << (pos & 31);
      }
      pos += step;
      if (pos >= R) pos -= R;
    }
  }
  out[NWORDS - 1] &= LAST_MASK;
  return out;
}

/**
 * Invert odd-weight polynomial a(X) in F_2[X]/(X^r - 1) using Itoh-Tsujii.
 * Since r = 12323 is prime with 2 primitive mod r, a^-1 = (a^(2^(r-2) - 1))^2.
 */
function polyInv(a) {
  const exp = R - 2; // 12321 = 0b11000000100001
  let res = new Uint32Array(a);
  let len = 1;
  for (let b = 12; b >= 0; b--) {
    const tmp = polyPow2k(res, len);
    res = polyMulDenseMod(tmp, res);
    len <<= 1;
    if ((exp >>> b) & 1) {
      const sq = polyPow2k(res, 1);
      res = polyMulDenseMod(sq, a);
      len += 1;
    }
  }
  return polyPow2k(res, 1);
}

function indicesToWords(indices) {
  const w = new Uint32Array(NWORDS);
  for (let i = 0; i < indices.length; i++) {
    const p = indices[i];
    w[p >>> 5] |= 1 << (p & 31);
  }
  w[NWORDS - 1] &= LAST_MASK;
  return w;
}

function wordsToIndices(w) {
  const idx = [];
  for (let i = 0; i < NWORDS; i++) {
    const v = w[i];
    if (!v) continue;
    const maxBit = i === NWORDS - 1 ? 3 : 32;
    for (let b = 0; b < maxBit; b++) {
      if ((v >>> b) & 1) idx.push(i * 32 + b);
    }
  }
  return Int32Array.from(idx);
}

// ============================================================
// Sampling & Domain-Separated BIKE Hashes (H, K, L)
// ============================================================

const THRESHOLD_R = Math.floor(0x100000000 / R) * R;
const THRESHOLD_2R = Math.floor(0x100000000 / (2 * R)) * (2 * R);

function sampleFixedWeightMod(seed, domainByte, weight, bound, threshold) {
  const out = new Int32Array(weight);
  let count = 0;
  let counter = 0;
  let buf = shake256(concatBytes(new Uint8Array([domainByte, counter++]), seed), weight * 8);
  let off = 0;
  while (count < weight) {
    if (off + 4 > buf.length) {
      buf = shake256(concatBytes(new Uint8Array([domainByte, counter++]), seed), weight * 8);
      off = 0;
    }
    const cand = (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
    off += 4;
    if (cand >= threshold) continue;
    const pos = cand % bound;
    let dup = false;
    for (let j = 0; j < count; j++) {
      if (out[j] === pos) {
        dup = true;
        break;
      }
    }
    if (!dup) out[count++] = pos;
  }
  return out;
}

/** H(m): derive weight-t (134) error pair (e0, e1) from 32-byte m via SHAKE256. */
function hashH(mBytes) {
  const positions = sampleFixedWeightMod(mBytes, 0x48, T_ERR, 2 * R, THRESHOLD_2R);
  const e0 = new Uint32Array(NWORDS);
  const e1 = new Uint32Array(NWORDS);
  for (let i = 0; i < T_ERR; i++) {
    const p = positions[i];
    if (p < R) {
      e0[p >>> 5] |= 1 << (p & 31);
    } else {
      const q = p - R;
      e1[q >>> 5] |= 1 << (q & 31);
    }
  }
  return { e0, e1 };
}

/** L(e0, e1): SHA3-384(e0 || e1) truncated to 32 bytes. */
function hashL(e0Words, e1Words) {
  return sha3_384(concatBytes(wordsToBytes(e0Words), wordsToBytes(e1Words))).subarray(0, 32);
}

/** K(m, c0, c1): SHA3-384(m || c0 || c1) truncated to 32 bytes. */
function hashK(mBytes, c0Bytes, c1Bytes) {
  return sha3_384(concatBytes(mBytes, c0Bytes, c1Bytes)).subarray(0, 32);
}

// ============================================================
// Black-Gray-Flip (BGF) Iterative Decoder (BIKE-L1)
// ============================================================

function thresholdL1(sWeight) {
  return Math.max(Math.floor(0.0069722 * sWeight + 13.530), 36);
}

function bgfDecode(c0Words, h0Idx, h1Idx) {
  const synWords = polyMulSparse(c0Words, h0Idx);
  const sBits = new Uint8Array(R);
  let sWeight = 0;
  for (let i = 0; i < NWORDS; i++) {
    const v = synWords[i];
    if (!v) continue;
    const maxBit = i === NWORDS - 1 ? 3 : 32;
    for (let b = 0; b < maxBit; b++) {
      if ((v >>> b) & 1) {
        sBits[i * 32 + b] = 1;
        sWeight++;
      }
    }
  }

  const e0 = new Uint8Array(R);
  const e1 = new Uint8Array(R);
  const upc0 = new Uint8Array(R);
  const upc1 = new Uint8Array(R);
  const black0 = new Uint8Array(R);
  const black1 = new Uint8Array(R);
  const gray0 = new Uint8Array(R);
  const gray1 = new Uint8Array(R);
  const sActive = new Int32Array(R);
  const maskedThreshold = (D + 1) >>> 1; // 36

  function flip0(j) {
    e0[j] ^= 1;
    for (let k = 0; k < D; k++) {
      let idx = j + h0Idx[k];
      if (idx >= R) idx -= R;
      const next = sBits[idx] ^ 1;
      sBits[idx] = next;
      sWeight += next ? 1 : -1;
    }
  }

  function flip1(j) {
    e1[j] ^= 1;
    for (let k = 0; k < D; k++) {
      let idx = j + h1Idx[k];
      if (idx >= R) idx -= R;
      const next = sBits[idx] ^ 1;
      sBits[idx] = next;
      sWeight += next ? 1 : -1;
    }
  }

  function computeAllUpc() {
    upc0.fill(0);
    upc1.fill(0);
    let actLen = 0;
    for (let i = 0; i < R; i++) {
      if (sBits[i]) sActive[actLen++] = i;
    }
    for (let a = 0; a < actLen; a++) {
      const si = sActive[a];
      for (let k = 0; k < D; k++) {
        let p0 = si - h0Idx[k];
        if (p0 < 0) p0 += R;
        upc0[p0]++;
        let p1 = si - h1Idx[k];
        if (p1 < 0) p1 += R;
        upc1[p1]++;
      }
    }
  }

  function bfMaskedIter(mask0, mask1) {
    const flipList0 = [];
    const flipList1 = [];
    for (let j = 0; j < R; j++) {
      if (mask0[j]) {
        let cnt = 0;
        for (let k = 0; k < D; k++) {
          let idx = j + h0Idx[k];
          if (idx >= R) idx -= R;
          cnt += sBits[idx];
        }
        if (cnt >= maskedThreshold) flipList0.push(j);
      }
      if (mask1[j]) {
        let cnt = 0;
        for (let k = 0; k < D; k++) {
          let idx = j + h1Idx[k];
          if (idx >= R) idx -= R;
          cnt += sBits[idx];
        }
        if (cnt >= maskedThreshold) flipList1.push(j);
      }
    }
    for (let i = 0; i < flipList0.length; i++) flip0(flipList0[i]);
    for (let i = 0; i < flipList1.length; i++) flip1(flipList1[i]);
  }

  for (let iter = 0; iter < BIKE_PARAMS.nbIter; iter++) {
    if (sWeight === 0) break;
    const th = thresholdL1(sWeight);
    const thGray = th - BIKE_PARAMS.tau;
    computeAllUpc();

    if (iter === 0) {
      black0.fill(0);
      black1.fill(0);
      gray0.fill(0);
      gray1.fill(0);
    }

    for (let j = 0; j < R; j++) {
      const u0 = upc0[j];
      if (u0 >= th) {
        flip0(j);
        if (iter === 0) black0[j] = 1;
      } else if (iter === 0 && u0 >= thGray) {
        gray0[j] = 1;
      }

      const u1 = upc1[j];
      if (u1 >= th) {
        flip1(j);
        if (iter === 0) black1[j] = 1;
      } else if (iter === 0 && u1 >= thGray) {
        gray1[j] = 1;
      }
    }

    if (iter === 0) {
      bfMaskedIter(black0, black1);
      bfMaskedIter(gray0, gray1);
    }
  }

  let eWeight = 0;
  const e0Words = new Uint32Array(NWORDS);
  const e1Words = new Uint32Array(NWORDS);
  for (let j = 0; j < R; j++) {
    if (e0[j]) {
      e0Words[j >>> 5] |= 1 << (j & 31);
      eWeight++;
    }
    if (e1[j]) {
      e1Words[j >>> 5] |= 1 << (j & 31);
      eWeight++;
    }
  }
  return {
    ok: sWeight === 0 && eWeight === T_ERR,
    e0Words,
    e1Words,
    sWeight,
    eWeight,
  };
}

// ============================================================
// Pure Functional API: KeyGen / Encaps / Decaps
// ============================================================

export function bikeKemKeyGenBytes(seedInput = null) {
  let seed;
  if (seedInput == null || (typeof seedInput === "string" && seedInput.trim() === "")) {
    seed = randBytes(BIKE_PARAMS.seedLen);
  } else {
    seed = hexToBytes(seedInput, "确定性种子 seed");
    if (seed.length !== BIKE_PARAMS.seedLen) {
      throw new Error(`BIKE-L1 种子 seed 须为 ${BIKE_PARAMS.seedLen} 字节 hex（当前 ${seed.length} 字节）`);
    }
  }

  const hSeed = seed.subarray(0, 32);
  const sigma = seed.subarray(32, 64);

  const h0Idx = sampleFixedWeightMod(hSeed, 0x30, D, R, THRESHOLD_R);
  const h1Idx = sampleFixedWeightMod(hSeed, 0x31, D, R, THRESHOLD_R);

  const h0Words = indicesToWords(h0Idx);
  const h1Words = indicesToWords(h1Idx);
  const h0InvWords = polyInv(h0Words);
  const hWords = polyMulSparse(h0InvWords, h1Idx);

  const h0Bytes = wordsToBytes(h0Words);
  const h1Bytes = wordsToBytes(h1Words);
  const pk = wordsToBytes(hWords);
  const sk = concatBytes(h0Bytes, h1Bytes, sigma, pk);

  return {
    set: BIKE_PARAMS.id,
    name: BIKE_PARAMS.name,
    seed,
    pk,
    sk,
    h0Words,
    h1Words,
    h0InvWords,
    hWords,
    h0Idx,
    h1Idx,
    sigma: new Uint8Array(sigma),
    pkSha256: sha256Hex(pk),
    skSha256: sha256Hex(sk),
  };
}

export function bikeKemEncapsBytes(pkInput, seedInput = null) {
  const pk = hexToBytes(pkInput, "公钥 pk");
  if (pk.length !== BIKE_PARAMS.pkLen) {
    throw new Error(`公钥 pk 长度错误：BIKE-L1 应为 ${BIKE_PARAMS.pkLen} 字节，实得 ${pk.length}`);
  }

  let m;
  if (seedInput == null || (typeof seedInput === "string" && seedInput.trim() === "")) {
    m = randBytes(BIKE_PARAMS.mLen);
  } else {
    m = hexToBytes(seedInput, "确定性种子 seed");
    if (m.length !== BIKE_PARAMS.mLen) {
      throw new Error(`BIKE-L1 封装种子 seed 须为 ${BIKE_PARAMS.mLen} 字节 hex（当前 ${m.length} 字节）`);
    }
  }

  const hWords = bytesToWords(pk);
  const { e0, e1 } = hashH(m);
  const e1Idx = wordsToIndices(e1);
  const c0Words = polyAdd(e0, polyMulSparse(hWords, e1Idx));
  const c0 = wordsToBytes(c0Words);

  const lHash = hashL(e0, e1);
  const c1 = new Uint8Array(32);
  for (let i = 0; i < 32; i++) c1[i] = m[i] ^ lHash[i];

  const ct = concatBytes(c0, c1);
  const ss = hashK(m, c0, c1);
  return {
    set: BIKE_PARAMS.id,
    name: BIKE_PARAMS.name,
    m,
    ct,
    ss,
    pkSha256: sha256Hex(pk),
  };
}

export function bikeKemDecapsBytes(skInput, ctInput) {
  const sk = hexToBytes(skInput, "私钥 sk");
  const ct = hexToBytes(ctInput, "密文 ct");

  if (sk.length !== BIKE_PARAMS.skLen) {
    throw new Error(`私钥 sk 长度错误：BIKE-L1 应为 ${BIKE_PARAMS.skLen} 字节，实得 ${sk.length}`);
  }
  if (ct.length !== BIKE_PARAMS.ctLen) {
    throw new Error(`密文 ct 长度错误：BIKE-L1 应为 ${BIKE_PARAMS.ctLen} 字节，实得 ${ct.length}`);
  }

  const h0Words = bytesToWords(sk.subarray(0, R_BYTES));
  const h1Words = bytesToWords(sk.subarray(R_BYTES, 2 * R_BYTES));
  const sigma = sk.subarray(2 * R_BYTES, 2 * R_BYTES + 32);

  const h0Idx = wordsToIndices(h0Words);
  const h1Idx = wordsToIndices(h1Words);
  if (h0Idx.length !== D || h1Idx.length !== D) {
    throw new Error(`私钥 sk 稀疏权重无效：h0=${h0Idx.length}, h1=${h1Idx.length}（期望各 ${D}）`);
  }

  const c0Bytes = ct.subarray(0, R_BYTES);
  const c1Bytes = ct.subarray(R_BYTES);
  const c0Words = bytesToWords(c0Bytes);

  const dec = bgfDecode(c0Words, h0Idx, h1Idx);
  const lPrime = hashL(dec.e0Words, dec.e1Words);
  const mPrime = new Uint8Array(32);
  for (let i = 0; i < 32; i++) mPrime[i] = c1Bytes[i] ^ lPrime[i];

  const reErr = hashH(mPrime);
  let diff = dec.ok ? 0 : 1;
  for (let i = 0; i < NWORDS; i++) {
    diff |= (dec.e0Words[i] ^ reErr.e0[i]) | (dec.e1Words[i] ^ reErr.e1[i]);
  }
  const isZero = ((diff | -diff) >>> 31) ^ 1;
  const mask = (isZero * 0xff) & 0xff;
  const notMask = mask ^ 0xff;

  const mBar = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    mBar[i] = (mPrime[i] & mask) | (sigma[i] & notMask);
  }
  const ss = hashK(mBar, c0Bytes, c1Bytes);

  return {
    set: BIKE_PARAMS.id,
    name: BIKE_PARAMS.name,
    ss,
  };
}

// ============================================================
// Operation Registrations
// ============================================================

register({
  id: "bikeKemKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:cryptography", "domain:post-quantum", "math:code-based", "purpose:key-generation", "data:bytes"],
  family: "bike",
  familyLabel: "keygen",
  io: "none",
  acceptsBytes: false,
  cat: "asym",
  name: "BIKE 密钥生成",
  desc: "BIKE-L1 (NIST PQC 第四轮候选，QC-MDPC 准循环码 KEM，r=12323, d=71, t=134) 密钥对生成；可选 64B 确定性种子 seed 复现",
  params: [
    {
      sensitive: true,
      key: "seed",
      label: "确定性种子 seed (hex 64B，留空随机)",
      labelKey: "op.bikeKemKeyGen.param.seed",
      type: "text",
      default: "",
      placeholder: "hSeed(32B) || sigma(32B)；留空走统一随机源",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥对摘要 JSON", labelKey: "op.bikeKemKeyGen.port.summary" },
      { key: "publicKey", source: "json", path: ["pk"], format: "text", label: "公钥 pk (hex, 1541B)", labelKey: "op.bikeKemKeyGen.port.publicKey" },
      { key: "secretKey", source: "json", path: ["sk"], format: "text", label: "私钥 sk (hex, 4655B)", labelKey: "op.bikeKemKeyGen.port.secretKey" },
      { key: "pkSha256", source: "json", path: ["pkSha256"], format: "text", label: "公钥 SHA-256 指纹", labelKey: "op.bikeKemKeyGen.port.pkSha256" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.bikeKemKeyGen.port.status" },
    ],
  },
  run: (_t, p = {}) => {
    const r = bikeKemKeyGenBytes(p.seed);
    const pkHex = bytesToHex(r.pk);
    const skHex = bytesToHex(r.sk);
    const seedHex = bytesToHex(r.seed);
    return {
      status: "ok",
      text: [
        `方案: ${r.name} (${BIKE_PARAMS.level}, r=${R}, n=${BIKE_PARAMS.n}, w=${BIKE_PARAMS.w}, t=${T_ERR})`,
        `公钥 SHA-256: ${r.pkSha256}`,
        `私钥 SHA-256: ${r.skSha256}`,
        `公钥 pk (${r.pk.length} B = h1 * h0^-1 mod X^r - 1):`,
        pkHex,
        `私钥 sk (${r.sk.length} B = h0 || h1 || sigma || h):`,
        skHex,
        `种子 seed (${r.seed.length} B): ${seedHex}`,
        "",
        "⚠ 私钥 sk 与 seed 属于敏感材料，请妥善保管。注：pure-JS 实现不声明硬件/侧信道恒定时间认证。",
      ].join("\n"),
      json: {
        set: r.set,
        r: R,
        w: BIKE_PARAMS.w,
        t: T_ERR,
        pkBytes: r.pk.length,
        skBytes: r.sk.length,
        pkSha256: r.pkSha256,
        skSha256: r.skSha256,
        seed: seedHex,
        pk: pkHex,
        sk: skHex,
      },
      files: [
        { name: "bike_l1_pk.hex", mime: "text/plain", bytes: ENC.encode(pkHex + "\n") },
        { name: "bike_l1_sk.priv.hex", mime: "text/plain", bytes: ENC.encode(skHex + "\n") },
      ],
    };
  },
});

register({
  id: "bikeKemEncaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "encrypt" },
  tags: ["domain:cryptography", "domain:post-quantum", "math:code-based", "purpose:key-agreement", "data:bytes"],
  family: "bike",
  familyLabel: "encaps",
  acceptsBytes: false,
  cat: "asym",
  name: "BIKE 封装",
  desc: "BIKE-L1 (NIST 第四轮候选) 封装：输入公钥 pk (1541B hex)，派生权重 t=134 错误向量 (e0, e1) 并输出密文 ct (1573B) 与共享密钥 ss (32B)",
  params: [
    {
      sensitive: true,
      key: "seed",
      label: "确定性种子 m (hex 32B，留空随机)",
      labelKey: "op.bikeKemEncaps.param.seed",
      type: "text",
      default: "",
      placeholder: "固定 32B hex 消息种子可复现教学向量；留空随机",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "封装摘要 JSON", labelKey: "op.bikeKemEncaps.port.summary" },
      { key: "ciphertext", source: "json", path: ["ct"], format: "text", label: "密文 ct (hex, 1573B)", labelKey: "op.bikeKemEncaps.port.ciphertext" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex, 32B)", labelKey: "op.bikeKemEncaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.bikeKemEncaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const r = bikeKemEncapsBytes(t, p.seed);
    const ctHex = bytesToHex(r.ct);
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `方案: ${r.name} — 封装`,
        `公钥 SHA-256: ${r.pkSha256}`,
        `密文 ct (${r.ct.length} B = c0(1541B) || c1(32B)):`,
        ctHex,
        `共享密钥 ss (${r.ss.length} B = K(m, c)):`,
        ssHex,
      ].join("\n"),
      json: {
        set: r.set,
        pkSha256: r.pkSha256,
        ct: ctHex,
        ss: ssHex,
        ctBytes: r.ct.length,
        ssBytes: r.ss.length,
      },
      files: [
        { name: "bike_l1_ct.hex", mime: "text/plain", bytes: ENC.encode(ctHex + "\n") },
        { name: "bike_l1_ss.hex", mime: "text/plain", bytes: ENC.encode(ssHex + "\n") },
      ],
    };
  },
});

register({
  id: "bikeKemDecaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "decrypt" },
  tags: ["domain:cryptography", "domain:post-quantum", "math:code-based", "purpose:key-agreement", "data:bytes"],
  family: "bike",
  familyLabel: "decaps",
  acceptsBytes: false,
  cat: "asym",
  name: "BIKE 解封装",
  desc: "BIKE-L1 (NIST 第四轮候选) 解封装：输入密文 ct (1573B hex) 与私钥 sk (4655B hex)，执行 BGF 迭代位翻转译码与 FO 隐式拒绝，输出共享密钥 ss (32B)",
  params: [
    {
      sensitive: true,
      key: "sk",
      label: "私钥 sk (hex 4655B)",
      labelKey: "op.bikeKemDecaps.param.sk",
      type: "textarea",
      default: "",
      placeholder: "密钥生成输出的 sk hex",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "解封装摘要 JSON", labelKey: "op.bikeKemDecaps.port.summary" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex, 32B)", labelKey: "op.bikeKemDecaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.bikeKemDecaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    if (!p.sk || !String(p.sk).trim()) {
      throw new Error("请在参数区填入私钥 sk (hex)");
    }
    const r = bikeKemDecapsBytes(p.sk, t);
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `方案: ${r.name} — 解封装`,
        `共享密钥 ss (${r.ss.length} B):`,
        ssHex,
      ].join("\n"),
      json: {
        set: r.set,
        ss: ssHex,
        ssBytes: r.ss.length,
      },
    };
  },
});

export const __bikeInternal = {
  bytesToWords,
  wordsToBytes,
  polyAdd,
  polyMulSparse,
  polyMulDenseMod,
  polyPow2k,
  polyInv,
  wordsToIndices,
  indicesToWords,
  hashH,
  hashL,
  hashK,
  bgfDecode,
  bytesToHex,
  hexToBytes,
};
