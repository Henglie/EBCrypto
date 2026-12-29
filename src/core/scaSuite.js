/*
 * scaSuite.js — Pure-JS Offline Side-Channel Analysis Suite (CPA / DPA / TVLA / Timing).
 *
 * Authoritative Standards & Primary Literature:
 *   1. AES-128 SubBytes S-box: NIST FIPS 197 (2001, updated 2023), Section 5.1.1 Table 4.
 *   2. SM4 Block Cipher (S-box, τ, L, L', FK, CK, Key Expansion):
 *      GB/T 32907-2016 / ISO/IEC 18033-3 AMD 2 / RFC 8998.
 *   3. Correlation Power Analysis (CPA):
 *      E. Brier, C. Clavier, F. Olivier, "Correlation Power Analysis with a Leakage Model",
 *      CHES 2004, LNCS 3156, pp. 16-29.
 *      SNR definition: S. Mangard, E. Oswald, T. Popp, "Power Analysis Attacks", Springer 2007, §4.3.2.
 *   4. Differential Power Analysis (DPA):
 *      P. Kocher, J. Jaffe, B. Jun, "Differential Power Analysis", CRYPTO 1999, LNCS 1666, pp. 388-397;
 *      Multi-bit DPA: T. S. Messerges et al. (IEEE TC 2002); R. Bevan & E. Knudsen (ICISC 2002).
 *   5. Test Vector Leakage Assessment (TVLA):
 *      G. Goodwill, B. Jun, J. Jaffe, P. Rohatgi, "A testing methodology for side-channel resistance
 *      validation", NIST NIAT Workshop 2011; ISO/IEC 17825; T. Schneider & A. Moradi (CHES 2015).
 *   6. Timing Side-Channel Statistical Analysis:
 *      B. L. Welch (Biometrika 1947); H. B. Mann & D. R. Whitney (Ann. Math. Stat. 1947);
 *      O. Reparaz, J. Balasch, I. Verbauwhede, "Dude, is my code constant time?" (DATE 2017);
 *      KyberSlash (2023/2024), Marvin (ESORICS 2023), EUCLEAK (2024) statistical methodology.
 *   7. Numerically Stable Variance & Special Functions:
 *      B. P. Welford (Technometrics 1962); DLMF §8.9 (incomplete gamma) & §8.17.22 (incomplete beta).
 *
 * Architectural Contract:
 *   - 100% pure JavaScript, zero UI/DOM/network/storage dependencies.
 *   - Fully deterministic: zero host PRNG calls; built-in educational synthetic generators
 *     use explicit integer-seeded Mulberry32 + Box-Muller transforms.
 *   - Strict hard input, trace, sample, cell, and group budgets prevent OOM / CPU freeze.
 */

import { register } from "./registry.js";

// ============================================================================
// 1. Hard Safety Budgets & Authoritative Cryptographic Constants
// ============================================================================

export const SCA_LIMITS = Object.freeze({
  MAX_INPUT_CHARS: 16 * 1024 * 1024,
  MAX_TRACES: 20000,
  MAX_SAMPLES: 4096,
  MAX_CELLS: 4_000_000,
  MIN_TRACES_POWER: 8,
  MIN_TRACES_TVLA_PER_GROUP: 4,
  MIN_TIMING_PER_GROUP: 4,
  MAX_TIMING_PER_GROUP: 100000,
  MAX_TIMING_GROUPS: 16,
  DEFAULT_TVLA_THRESHOLD: 4.5,
  MAX_SYNTH_TRACES: 2000,
  MAX_SYNTH_TIMING: 5000,
});

// NIST FIPS 197 (2023) Section 5.1.1, Table 4 — AES forward S-box
export const AES_SBOX = new Uint8Array([
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
  0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
  0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
  0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
  0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
  0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
  0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
  0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
  0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
  0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
  0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
  0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
  0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
  0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
]);

// GB/T 32907-2016 Section 6.1 Table 1 — SM4 S-box
export const SM4_SBOX = new Uint8Array([
  0xd6, 0x90, 0xe9, 0xfe, 0xcc, 0xe1, 0x3d, 0xb7, 0x16, 0xb6, 0x14, 0xc2, 0x28, 0xfb, 0x2c, 0x05,
  0x2b, 0x67, 0x9a, 0x76, 0x2a, 0xbe, 0x04, 0xc3, 0xaa, 0x44, 0x13, 0x26, 0x49, 0x86, 0x06, 0x99,
  0x9c, 0x42, 0x50, 0xf4, 0x91, 0xef, 0x98, 0x7a, 0x33, 0x54, 0x0b, 0x43, 0xed, 0xcf, 0xac, 0x62,
  0xe4, 0xb3, 0x1c, 0xa9, 0xc9, 0x08, 0xe8, 0x95, 0x80, 0xdf, 0x94, 0xfa, 0x75, 0x8f, 0x3f, 0xa6,
  0x47, 0x07, 0xa7, 0xfc, 0xf3, 0x73, 0x17, 0xba, 0x83, 0x59, 0x3c, 0x19, 0xe6, 0x85, 0x4f, 0xa8,
  0x68, 0x6b, 0x81, 0xb2, 0x71, 0x64, 0xda, 0x8b, 0xf8, 0xeb, 0x0f, 0x4b, 0x70, 0x56, 0x9d, 0x35,
  0x1e, 0x24, 0x0e, 0x5e, 0x63, 0x58, 0xd1, 0xa2, 0x25, 0x22, 0x7c, 0x3b, 0x01, 0x21, 0x78, 0x87,
  0xd4, 0x00, 0x46, 0x57, 0x9f, 0xd3, 0x27, 0x52, 0x4c, 0x36, 0x02, 0xe7, 0xa0, 0xc4, 0xc8, 0x9e,
  0xea, 0xbf, 0x8a, 0xd2, 0x40, 0xc7, 0x38, 0xb5, 0xa3, 0xf7, 0xf2, 0xce, 0xf9, 0x61, 0x15, 0xa1,
  0xe0, 0xae, 0x5d, 0xa4, 0x9b, 0x34, 0x1a, 0x55, 0xad, 0x93, 0x32, 0x30, 0xf5, 0x8c, 0xb1, 0xe3,
  0x1d, 0xf6, 0xe2, 0x2e, 0x82, 0x66, 0xca, 0x60, 0xc0, 0x29, 0x23, 0xab, 0x0d, 0x53, 0x4e, 0x6f,
  0xd5, 0xdb, 0x37, 0x45, 0xde, 0xfd, 0x8e, 0x2f, 0x03, 0xff, 0x6a, 0x72, 0x6d, 0x6c, 0x5b, 0x51,
  0x8d, 0x1b, 0xaf, 0x92, 0xbb, 0xdd, 0xbc, 0x7f, 0x11, 0xd9, 0x5c, 0x41, 0x1f, 0x10, 0x5a, 0xd8,
  0x0a, 0xc1, 0x31, 0x88, 0xa5, 0xcd, 0x7b, 0xbd, 0x2d, 0x74, 0xd0, 0x12, 0xb8, 0xe5, 0xb4, 0xb0,
  0x89, 0x69, 0x97, 0x4a, 0x0c, 0x96, 0x77, 0x7e, 0x65, 0xb9, 0xf1, 0x09, 0xc5, 0x6e, 0xc6, 0x84,
  0x18, 0xf0, 0x7d, 0xec, 0x3a, 0xdc, 0x4d, 0x20, 0x79, 0xee, 0x5f, 0x3e, 0xd7, 0xcb, 0x39, 0x48,
]);

const SM4_FK = Object.freeze([0xa3b1bac6, 0x56aa3350, 0x677d9197, 0xb27022dc]);
const SM4_CK = Object.freeze([
  0x00070e15, 0x1c232a31, 0x383f464d, 0x545b6269,
  0x70777e85, 0x8c939aa1, 0xa8afb6bd, 0xc4cbd2d9,
  0xe0e7eef5, 0xfc030a11, 0x181f262d, 0x343b4249,
  0x50575e65, 0x6c737a81, 0x888f969d, 0xa4abb2b9,
  0xc0c7ced5, 0xdce3eaf1, 0xf8ff060d, 0x141b2229,
  0x30373e45, 0x4c535a61, 0x686f767d, 0x848b9299,
  0xa0a7aeb5, 0xbcc3cad1, 0xd8dfe6ed, 0xf4fb0209,
  0x10171e25, 0x2c333a41, 0x484f565d, 0x646b7279,
]);

// Precomputed 8-bit Hamming weight lookup table HW[0..255]
export const HW_TABLE = (() => {
  const t = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i;
    let c = 0;
    while (v) {
      c += v & 1;
      v >>>= 1;
    }
    t[i] = c;
  }
  return t;
})();

export const DEFAULT_AES128_SYNTH_KEY = "2b7e151628aed2a6abf7158809cf4f3c"; // FIPS 197 Appendix B
export const DEFAULT_SM4_SYNTH_KEY = "0123456789abcdeffedcba9876543210";    // GB/T 32907-2016 Appendix A.1

// ============================================================================
// 2. SM4 Round & Key-Schedule Primitives (GB/T 32907-2016 §§6-7)
// ============================================================================

function rotl32(x, n) {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

function readU32BE(bytes, off) {
  return (
    ((bytes[off] << 24) |
      (bytes[off + 1] << 16) |
      (bytes[off + 2] << 8) |
      bytes[off + 3]) >>> 0
  );
}

function writeU32BE(bytes, off, v) {
  bytes[off] = (v >>> 24) & 0xff;
  bytes[off + 1] = (v >>> 16) & 0xff;
  bytes[off + 2] = (v >>> 8) & 0xff;
  bytes[off + 3] = v & 0xff;
}

function sm4Tau(a) {
  return (
    (SM4_SBOX[(a >>> 24) & 0xff] << 24) |
    (SM4_SBOX[(a >>> 16) & 0xff] << 16) |
    (SM4_SBOX[(a >>> 8) & 0xff] << 8) |
    SM4_SBOX[a & 0xff]
  ) >>> 0;
}

function sm4L(b) {
  return (b ^ rotl32(b, 2) ^ rotl32(b, 10) ^ rotl32(b, 18) ^ rotl32(b, 24)) >>> 0;
}

function sm4Lprime(b) {
  return (b ^ rotl32(b, 13) ^ rotl32(b, 23)) >>> 0;
}

function sm4T(x) {
  return sm4L(sm4Tau(x));
}

function sm4Tprime(x) {
  return sm4Lprime(sm4Tau(x));
}

/**
 * Expand a 16-byte SM4 master key into 32 round keys rk[0..31] (GB/T 32907-2016 §7.3).
 */
export function sm4KeySchedule(keyBytes) {
  if (!(keyBytes instanceof Uint8Array) || keyBytes.length !== 16) {
    throw new Error("SM4 master key must be exactly 16 bytes");
  }
  const K = new Uint32Array(36);
  for (let i = 0; i < 4; i++) {
    K[i] = (readU32BE(keyBytes, i * 4) ^ SM4_FK[i]) >>> 0;
  }
  const rk = new Uint32Array(32);
  for (let i = 0; i < 32; i++) {
    K[i + 4] = (K[i] ^ sm4Tprime((K[i + 1] ^ K[i + 2] ^ K[i + 3] ^ SM4_CK[i]) >>> 0)) >>> 0;
    rk[i] = K[i + 4];
  }
  return rk;
}

/**
 * Exact algebraic inversion of the first 4 SM4 round keys (rk0, rk1, rk2, rk3)
 * back to the 16-byte master key MK (exact inverse of GB/T 32907-2016 §7.3).
 */
export function sm4InvertMasterKey(rk0, rk1, rk2, rk3) {
  const k4 = rk0 >>> 0;
  const k5 = rk1 >>> 0;
  const k6 = rk2 >>> 0;
  const k7 = rk3 >>> 0;
  const k3 = (k7 ^ sm4Tprime((k4 ^ k5 ^ k6 ^ SM4_CK[3]) >>> 0)) >>> 0;
  const k2 = (k6 ^ sm4Tprime((k3 ^ k4 ^ k5 ^ SM4_CK[2]) >>> 0)) >>> 0;
  const k1 = (k5 ^ sm4Tprime((k2 ^ k3 ^ k4 ^ SM4_CK[1]) >>> 0)) >>> 0;
  const k0 = (k4 ^ sm4Tprime((k1 ^ k2 ^ k3 ^ SM4_CK[0]) >>> 0)) >>> 0;
  const mk = new Uint8Array(16);
  writeU32BE(mk, 0, (k0 ^ SM4_FK[0]) >>> 0);
  writeU32BE(mk, 4, (k1 ^ SM4_FK[1]) >>> 0);
  writeU32BE(mk, 8, (k2 ^ SM4_FK[2]) >>> 0);
  writeU32BE(mk, 12, (k3 ^ SM4_FK[3]) >>> 0);
  return mk;
}

// ============================================================================
// 3. Deterministic PRNG (Mulberry32 + Box-Muller) & Byte/Hex-Float Codecs
// ============================================================================

/**
 * Fully deterministic 32-bit PRNG (Mulberry32) with Box-Muller Gaussian sampler.
 * Used exclusively for reproducible educational/benchmark synthetic trace generation.
 */
export function createDeterministicPrng(seed = 20260401) {
  let state = (Number(seed) >>> 0) || 1;
  let spare = null;

  function nextU32() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  function nextFloat() {
    return (nextU32() + 0.5) / 4294967296;
  }

  function nextByte() {
    return nextU32() & 0xff;
  }

  function nextGaussian(sigma = 1.0) {
    if (sigma === 0) return 0;
    if (spare !== null) {
      const z = spare;
      spare = null;
      return z * sigma;
    }
    let u1 = nextFloat();
    if (u1 < 1e-12) u1 = 1e-12;
    const u2 = nextFloat();
    const r = Math.sqrt(-2.0 * Math.log(u1));
    const theta = 2.0 * Math.PI * u2;
    spare = r * Math.sin(theta);
    return r * Math.cos(theta) * sigma;
  }

  return { nextU32, nextFloat, nextByte, nextGaussian };
}

function hexToBytesStrict(hex, expectedLen = null, label = "hex") {
  if (typeof hex !== "string") throw new Error(`${label} must be a hex string`);
  const clean = hex.trim().replace(/^0x/i, "").replace(/[\s_-]+/g, "");
  if (!clean.length || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error(`Invalid ${label}: expected even-length hexadecimal string`);
  }
  const len = clean.length / 2;
  if (expectedLen !== null && len !== expectedLen) {
    throw new Error(`Invalid ${label} length: expected ${expectedLen} bytes, got ${len}`);
  }
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function u32ToHex(v) {
  return (v >>> 0).toString(16).padStart(8, "0");
}

function hexByte(v) {
  return (v & 0xff).toString(16).padStart(2, "0");
}

/**
 * Encode numeric sample array as compact IEEE-754 binary32 hex string (8 hex chars/sample).
 */
export function encodeFloat32Hex(samples, littleEndian = true) {
  const n = samples.length;
  const buf = new ArrayBuffer(n * 4);
  const view = new DataView(buf);
  for (let i = 0; i < n; i++) {
    const val = Number(samples[i]);
    if (!Number.isFinite(val)) {
      throw new Error(`Non-finite float sample at index ${i}`);
    }
    view.setFloat32(i * 4, val, littleEndian);
  }
  return bytesToHex(new Uint8Array(buf));
}

/**
 * Decode compact IEEE-754 binary32 hex string into Float64Array of finite samples.
 */
export function decodeFloat32Hex(hexStr, littleEndian = true) {
  const raw = String(hexStr || "")
    .trim()
    .replace(/^(?:hex:|f32le:|f32be:|f32:)/i, "")
    .replace(/\s+/g, "");
  if (!raw.length || raw.length % 8 !== 0 || !/^[0-9a-fA-F]+$/.test(raw)) {
    throw new Error("Invalid compact hex-float trace: length must be a non-zero multiple of 8 hex digits");
  }
  const count = raw.length / 8;
  if (count > SCA_LIMITS.MAX_SAMPLES) {
    throw new Error(`Sample count ${count} exceeds budget ${SCA_LIMITS.MAX_SAMPLES}`);
  }
  const bytes = new Uint8Array(count * 4);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(raw.slice(i * 2, i * 2 + 2), 16);
  }
  const view = new DataView(bytes.buffer);
  const out = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const v = view.getFloat32(i * 4, littleEndian);
    if (!Number.isFinite(v)) {
      throw new Error(`Non-finite IEEE-754 float decoded at sample ${i}`);
    }
    out[i] = v;
  }
  return out;
}

// ============================================================================
// 4. Special Statistical Functions (Lanczos Gamma, Incomplete Gamma & Beta)
// ============================================================================

const LANCZOS_COEFFS = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

function logGamma(z) {
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm = z - 1;
  let x = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i++) {
    x += LANCZOS_COEFFS[i] / (zm + i);
  }
  const t = zm + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * Upper regularized incomplete gamma Q(a, x) = Gamma(a, x) / Gamma(a) (DLMF §8.9).
 */
function regularizedUpperGamma(a, x) {
  if (x <= 0) return 1.0;
  const gln = logGamma(a);
  if (x < a + 1.0) {
    // Power series for lower P(a, x)
    let ap = a;
    let sum = 1.0 / a;
    let del = sum;
    for (let n = 1; n <= 300; n++) {
      ap += 1.0;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    const p = sum * Math.exp(-x + a * Math.log(x) - gln);
    return Math.max(0.0, Math.min(1.0, 1.0 - p));
  }
  // Modified Lentz continued fraction for Q(a, x)
  const TINY = 1e-300;
  let b = x + 1.0 - a;
  let c = 1.0 / TINY;
  let d = 1.0 / b;
  let h = d;
  for (let i = 1; i <= 300; i++) {
    const an = -i * (i - a);
    b += 2.0;
    d = an * d + b;
    if (Math.abs(d) < TINY) d = TINY;
    c = b + an / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1.0 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1.0) < 1e-15) break;
  }
  return Math.max(0.0, Math.min(1.0, Math.exp(-x + a * Math.log(x) - gln) * h));
}

/**
 * Two-sided standard normal p-value: P(|Z| >= |z|) = erfc(|z| / sqrt(2)) = Q(1/2, z^2/2).
 */
export function normalTwoSidedPValue(z) {
  if (!Number.isFinite(z)) return 0.0;
  if (z === 0) return 1.0;
  return regularizedUpperGamma(0.5, 0.5 * z * z);
}

/**
 * Regularized incomplete beta I_x(a, b) via modified Lentz continued fraction (DLMF §8.17.22).
 */
export function regularizedIncompleteBeta(x, a, b) {
  if (x <= 0) return 0.0;
  if (x >= 1) return 1.0;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1.0 - x)
  );
  if (x < (a + 1.0) / (a + b + 2.0)) {
    return Math.max(0.0, Math.min(1.0, (bt * betacf(x, a, b)) / a));
  }
  return Math.max(0.0, Math.min(1.0, 1.0 - (bt * betacf(1.0 - x, b, a)) / b));
}

function betacf(x, a, b) {
  const MAX_ITER = 300;
  const EPS = 1e-15;
  const TINY = 1e-300;
  const qab = a + b;
  const qap = a + 1.0;
  const qam = a - 1.0;
  let c = 1.0;
  let d = 1.0 - (qab * x) / qap;
  if (Math.abs(d) < TINY) d = TINY;
  d = 1.0 / d;
  let h = d;
  for (let m = 1; m <= MAX_ITER; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1.0 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1.0 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1.0 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1.0 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1.0 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1.0 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1.0) < EPS) break;
  }
  return h;
}

/**
 * Exact two-sided p-value for Student's t-distribution with df degrees of freedom.
 */
export function studentTTwoSidedPValue(t, df) {
  if (!Number.isFinite(t)) return 0.0;
  if (t === 0) return 1.0;
  if (!Number.isFinite(df) || df <= 0) return normalTwoSidedPValue(t);
  if (df > 1e7) return normalTwoSidedPValue(t);
  const t2 = t * t;
  const x = df / (df + t2);
  return regularizedIncompleteBeta(x, 0.5 * df, 0.5);
}

/**
 * Numerically stable Welford single-pass mean & unbiased sample variance (Welford 1962).
 */
export function welfordStats(values) {
  const n = values.length;
  if (n === 0) return { n: 0, mean: 0, m2: 0, variance: 0, stddev: 0, min: NaN, max: NaN };
  let mean = 0.0;
  let m2 = 0.0;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = Number(values[i]);
    if (!Number.isFinite(x)) throw new Error(`Non-finite numeric value at index ${i}`);
    if (x < min) min = x;
    if (x > max) max = x;
    const delta = x - mean;
    mean += delta / (i + 1);
    const delta2 = x - mean;
    m2 += delta * delta2;
  }
  const variance = n > 1 ? m2 / (n - 1) : 0.0;
  return { n, mean, m2, variance, stddev: Math.sqrt(Math.max(0.0, variance)), min, max };
}

/**
 * Compute Welch's two-sample t-statistic, Welch-Satterthwaite df, and exact two-sided p-value.
 */
export function welchTwoSample(statsA, statsB) {
  if (statsA.n < 2 || statsB.n < 2) {
    throw new Error("Welch's t-test requires at least 2 samples in each group");
  }
  const seA2 = statsA.variance / statsA.n;
  const seB2 = statsB.variance / statsB.n;
  const se2 = seA2 + seB2;
  const diff = statsA.mean - statsB.mean;

  if (se2 === 0) {
    if (diff === 0) {
      return { t: 0, df: statsA.n + statsB.n - 2, pValue: 1.0, diff: 0, se: 0, zeroVariance: true };
    }
    const sign = diff > 0 ? Infinity : -Infinity;
    return { t: sign, df: statsA.n + statsB.n - 2, pValue: 0.0, diff, se: 0, zeroVariance: true };
  }

  const se = Math.sqrt(se2);
  const t = diff / se;
  const denomDf = (seA2 * seA2) / (statsA.n - 1) + (seB2 * seB2) / (statsB.n - 1);
  const df = denomDf > 0 ? (se2 * se2) / denomDf : statsA.n + statsB.n - 2;
  const pValue = studentTTwoSidedPValue(t, df);
  return { t, df, pValue, diff, se, zeroVariance: false };
}

/**
 * Linear-interpolated quantile (Hyndman & Fan Type 7, standard in NumPy/R) on pre-sorted array.
 */
function sortedQuantile(sorted, q) {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0];
  const idx = q * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

/**
 * Non-parametric Mann-Whitney U test in O(N log N) with exact tie variance correction.
 * Returns { u1, u2, uMin, r1, r2, z, pValue, rankBiserial, tiedGroups, n1, n2 }.
 */
export function mannWhitneyU(samplesA, samplesB) {
  const n1 = samplesA.length;
  const n2 = samplesB.length;
  if (n1 < 2 || n2 < 2) {
    throw new Error("Mann-Whitney U test requires at least 2 samples in each group");
  }
  const N = n1 + n2;
  // Store value and group flag (0 = A, 1 = B)
  const combined = new Array(N);
  for (let i = 0; i < n1; i++) combined[i] = { v: samplesA[i], g: 0 };
  for (let j = 0; j < n2; j++) combined[n1 + j] = { v: samplesB[j], g: 1 };
  combined.sort((a, b) => a.v - b.v);

  let r1 = 0.0;
  let r2 = 0.0;
  let tieCorrectionSum = 0.0;
  let tiedGroups = 0;

  let i = 0;
  while (i < N) {
    let j = i + 1;
    while (j < N && combined[j].v === combined[i].v) j++;
    const tieLen = j - i;
    const avgRank = 0.5 * (i + 1 + j); // 1-based midrank
    if (tieLen > 1) {
      tiedGroups++;
      tieCorrectionSum += tieLen * tieLen * tieLen - tieLen;
    }
    for (let k = i; k < j; k++) {
      if (combined[k].g === 0) r1 += avgRank;
      else r2 += avgRank;
    }
    i = j;
  }

  const u1 = r1 - (n1 * (n1 + 1)) / 2;
  const u2 = n1 * n2 - u1;
  const uMin = Math.min(u1, u2);
  const muU = (n1 * n2) / 2;
  const varTerm = (N + 1) - tieCorrectionSum / (N * (N - 1));
  const varianceU = ((n1 * n2) / 12) * Math.max(0.0, varTerm);
  const rankBiserial = (2 * u1) / (n1 * n2) - 1;

  if (varianceU <= 0) {
    return { u1, u2, uMin, r1, r2, z: 0, pValue: 1.0, rankBiserial: 0, tiedGroups, n1, n2 };
  }
  const stdU = Math.sqrt(varianceU);
  const z = (u1 - muU) / stdU;
  const pValue = normalTwoSidedPValue(z);
  return { u1, u2, uMin, r1, r2, z, pValue, rankBiserial, tiedGroups, n1, n2 };
}

// ============================================================================
// 5. Trace & Timing Parsers (CSV / JSON / Compact Hex-Float + Budget Guards)
// ============================================================================

function assertInputSize(raw) {
  if (typeof raw === "string" && raw.length > SCA_LIMITS.MAX_INPUT_CHARS) {
    throw new Error(
      `Input exceeds maximum budget of ${SCA_LIMITS.MAX_INPUT_CHARS} characters (got ${raw.length})`
    );
  }
}

function parsePlaintextEntry(entry, traceIdx, expectedBytes) {
  if (entry instanceof Uint8Array) {
    if (entry.length !== expectedBytes) {
      throw new Error(`Trace #${traceIdx}: expected ${expectedBytes}-byte plaintext, got ${entry.length}`);
    }
    return entry;
  }
  if (Array.isArray(entry)) {
    if (entry.length !== expectedBytes) {
      throw new Error(`Trace #${traceIdx}: expected ${expectedBytes}-byte plaintext array, got ${entry.length}`);
    }
    const out = new Uint8Array(expectedBytes);
    for (let i = 0; i < expectedBytes; i++) {
      const b = Number(entry[i]);
      if (!Number.isInteger(b) || b < 0 || b > 255) {
        throw new Error(`Trace #${traceIdx}: invalid byte value at offset ${i}`);
      }
      out[i] = b;
    }
    return out;
  }
  if (typeof entry === "string") {
    return hexToBytesStrict(entry, expectedBytes, `trace #${traceIdx} plaintext`);
  }
  throw new Error(`Trace #${traceIdx}: unsupported plaintext representation`);
}

function parseTraceVector(entry, traceIdx, littleEndian = true) {
  if (typeof entry === "string") {
    const trimmed = entry.trim();
    if (/^f32be:/i.test(trimmed)) return decodeFloat32Hex(trimmed, false);
    if (/^(?:hex:|f32le:|f32:)/i.test(trimmed) || (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length >= 8 && trimmed.length % 8 === 0)) {
      return decodeFloat32Hex(trimmed, littleEndian);
    }
    throw new Error(`Trace #${traceIdx}: malformed trace string`);
  }
  if (entry instanceof Float32Array || entry instanceof Float64Array || Array.isArray(entry)) {
    const m = entry.length;
    if (m === 0) throw new Error(`Trace #${traceIdx}: empty sample vector`);
    if (m > SCA_LIMITS.MAX_SAMPLES) {
      throw new Error(`Trace #${traceIdx}: sample count ${m} exceeds budget ${SCA_LIMITS.MAX_SAMPLES}`);
    }
    const out = new Float64Array(m);
    for (let j = 0; j < m; j++) {
      const v = Number(entry[j]);
      if (!Number.isFinite(v)) {
        throw new Error(`Trace #${traceIdx}: non-finite sample at index ${j}`);
      }
      out[j] = v;
    }
    return out;
  }
  throw new Error(`Trace #${traceIdx}: unsupported trace sample format`);
}

/**
 * Parse power trace dataset for CPA / DPA from JSON, CSV, compact hex-float, or structured object.
 * Returns { plaintexts: Uint8Array[], prevStates: Uint8Array[]|null, traces: Float64Array, numTraces, numSamples, format }.
 */
export function parsePowerTraceDataset(input, { expectedPtBytes = 16, minTraces = SCA_LIMITS.MIN_TRACES_POWER } = {}) {
  // Direct programmatic object input (zero-copy friendly for JS API callers)
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return normalizePowerJsonObject(input, expectedPtBytes, minTraces, "object");
  }
  if (Array.isArray(input)) {
    return normalizePowerJsonArray(input, expectedPtBytes, minTraces, "object");
  }
  if (typeof input !== "string") {
    throw new Error("Input must be a non-empty CSV, JSON, or compact hex-float trace dataset");
  }
  assertInputSize(input);
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Empty trace dataset (supply CSV/JSON/hex-float traces or switch inputMode to synthetic)");
  }

  // 1. JSON format
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(`Malformed JSON trace dataset: ${e.message}`);
    }
    if (Array.isArray(parsed)) {
      return normalizePowerJsonArray(parsed, expectedPtBytes, minTraces, "json");
    }
    if (parsed && typeof parsed === "object") {
      return normalizePowerJsonObject(parsed, expectedPtBytes, minTraces, "json");
    }
    throw new Error("JSON trace dataset must be an object or array of trace records");
  }

  // 2. Line-oriented CSV or compact hex-float format
  const rawLines = trimmed.split(/\r?\n/);
  let littleEndian = true;
  let forceHexFloat = false;
  const dataLines = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    if (/^@?hex(?:f32|float)(?:le)?$/i.test(line)) {
      forceHexFloat = true;
      littleEndian = true;
      continue;
    }
    if (/^@?hex(?:f32|float)be$/i.test(line)) {
      forceHexFloat = true;
      littleEndian = false;
      continue;
    }
    dataLines.push(line);
  }

  if (dataLines.length === 0) {
    throw new Error("No trace rows found after skipping headers/comments");
  }

  // Skip optional CSV header row (e.g., "plaintext,t0,t1,..." or "pt,s0,s1")
  let startIdx = 0;
  if (/^(?:plaintext|pt|input|data|msg|block)\s*[,;\t]/i.test(dataLines[0])) {
    startIdx = 1;
  }

  const rowCount = dataLines.length - startIdx;
  if (rowCount < minTraces) {
    throw new Error(`At least ${minTraces} traces are required (got ${rowCount})`);
  }
  if (rowCount > SCA_LIMITS.MAX_TRACES) {
    throw new Error(`Trace count ${rowCount} exceeds hard budget ${SCA_LIMITS.MAX_TRACES}`);
  }

  const plaintexts = new Array(rowCount);
  const traceRows = new Array(rowCount);
  let numSamples = -1;
  let detectedFormat = forceHexFloat ? "hexfloat" : "csv";

  for (let r = 0; r < rowCount; r++) {
    const line = dataLines[startIdx + r];
    // Compact hex-float row: "<32-hex-pt>:<8*M-hex-f32>" or "<32-hex-pt> hex:<8*M-hex>"
    const colonIdx = line.indexOf(":");
    const isHexFloatRow =
      forceHexFloat ||
      (colonIdx > 0 && !line.includes(",") && !line.includes(";")) ||
      /^[0-9a-fA-F]+\s+(?:hex:|f32le:|f32be:|f32:)/i.test(line);

    if (isHexFloatRow) {
      detectedFormat = "hexfloat";
      let ptPart, hexPart;
      if (colonIdx > 0 && !/^(?:hex|f32)/i.test(line.slice(0, colonIdx).trim())) {
        ptPart = line.slice(0, colonIdx).trim();
        hexPart = line.slice(colonIdx + 1).trim();
      } else {
        const parts = line.split(/\s+/);
        if (parts.length !== 2) {
          throw new Error(`Hex-float row #${r}: expected "<plaintext_hex>:<samples_f32_hex>"`);
        }
        [ptPart, hexPart] = parts;
      }
      plaintexts[r] = hexToBytesStrict(ptPart, expectedPtBytes, `row #${r} plaintext`);
      const rowLe = /^f32be:/i.test(hexPart) ? false : littleEndian;
      const vec = decodeFloat32Hex(hexPart, rowLe);
      if (numSamples === -1) {
        numSamples = vec.length;
        if (rowCount * numSamples > SCA_LIMITS.MAX_CELLS) {
          throw new Error(
            `Total matrix size ${rowCount}x${numSamples}=${rowCount * numSamples} exceeds cell budget ${SCA_LIMITS.MAX_CELLS}`
          );
        }
      } else if (vec.length !== numSamples) {
        throw new Error(`Row #${r}: sample length ${vec.length} does not match expected ${numSamples}`);
      }
      traceRows[r] = vec;
    } else {
      // CSV / TSV / whitespace row: "<pt_hex>,s0,s1,..."
      const tokens = line.split(/[,;\t]+/).map((s) => s.trim()).filter((s) => s.length > 0);
      const parts = tokens.length >= 2 ? tokens : line.split(/\s+/).filter(Boolean);
      if (parts.length < 2) {
        throw new Error(`CSV row #${r}: expected plaintext hex followed by numeric samples`);
      }
      plaintexts[r] = hexToBytesStrict(parts[0], expectedPtBytes, `row #${r} plaintext`);
      const m = parts.length - 1;
      if (m > SCA_LIMITS.MAX_SAMPLES) {
        throw new Error(`Row #${r}: sample count ${m} exceeds budget ${SCA_LIMITS.MAX_SAMPLES}`);
      }
      if (numSamples === -1) {
        numSamples = m;
        if (rowCount * numSamples > SCA_LIMITS.MAX_CELLS) {
          throw new Error(
            `Total matrix size ${rowCount}x${numSamples}=${rowCount * numSamples} exceeds cell budget ${SCA_LIMITS.MAX_CELLS}`
          );
        }
      } else if (m !== numSamples) {
        throw new Error(`Row #${r}: sample count ${m} does not match row #0 count ${numSamples}`);
      }
      const vec = new Float64Array(m);
      for (let j = 0; j < m; j++) {
        const v = Number(parts[j + 1]);
        if (!Number.isFinite(v)) {
          throw new Error(`Row #${r}: invalid numeric sample "${parts[j + 1]}" at column ${j}`);
        }
        vec[j] = v;
      }
      traceRows[r] = vec;
    }
  }

  const flat = new Float64Array(rowCount * numSamples);
  for (let r = 0; r < rowCount; r++) {
    flat.set(traceRows[r], r * numSamples);
  }
  return { plaintexts, prevStates: null, traces: flat, numTraces: rowCount, numSamples, format: detectedFormat };
}

function normalizePowerJsonObject(obj, expectedPtBytes, minTraces, format) {
  const pts = obj.plaintexts || obj.pt || obj.inputs;
  const rawTraces = obj.traces || obj.tracesHex || obj.samples;
  const prevRaw = obj.prev || obj.prevStates || obj.ref || null;
  if (!Array.isArray(pts) || !Array.isArray(rawTraces)) {
    throw new Error('JSON trace dataset must contain arrays "plaintexts" and "traces" (or "tracesHex")');
  }
  if (pts.length !== rawTraces.length) {
    throw new Error(`Plaintexts length (${pts.length}) does not match traces length (${rawTraces.length})`);
  }
  if (prevRaw !== null && (!Array.isArray(prevRaw) || prevRaw.length !== pts.length)) {
    throw new Error("Optional prev/ref array must match plaintexts length");
  }
  const n = pts.length;
  if (n < minTraces) throw new Error(`At least ${minTraces} traces are required (got ${n})`);
  if (n > SCA_LIMITS.MAX_TRACES) throw new Error(`Trace count ${n} exceeds budget ${SCA_LIMITS.MAX_TRACES}`);

  const littleEndian = String(obj.format || "f32le").toLowerCase() !== "f32be";
  const plaintexts = new Array(n);
  const prevStates = prevRaw ? new Array(n) : null;
  let numSamples = -1;
  let flat = null;

  for (let i = 0; i < n; i++) {
    plaintexts[i] = parsePlaintextEntry(pts[i], i, expectedPtBytes);
    if (prevStates) prevStates[i] = parsePlaintextEntry(prevRaw[i], i, expectedPtBytes);
    const vec = parseTraceVector(rawTraces[i], i, littleEndian);
    if (numSamples === -1) {
      numSamples = vec.length;
      if (n * numSamples > SCA_LIMITS.MAX_CELLS) {
        throw new Error(`Matrix size ${n}x${numSamples} exceeds cell budget ${SCA_LIMITS.MAX_CELLS}`);
      }
      flat = new Float64Array(n * numSamples);
    } else if (vec.length !== numSamples) {
      throw new Error(`Trace #${i}: sample count ${vec.length} does not match expected ${numSamples}`);
    }
    flat.set(vec, i * numSamples);
  }
  return { plaintexts, prevStates, traces: flat, numTraces: n, numSamples, format };
}

function normalizePowerJsonArray(arr, expectedPtBytes, minTraces, format) {
  const n = arr.length;
  if (n < minTraces) throw new Error(`At least ${minTraces} traces are required (got ${n})`);
  if (n > SCA_LIMITS.MAX_TRACES) throw new Error(`Trace count ${n} exceeds budget ${SCA_LIMITS.MAX_TRACES}`);
  const plaintexts = new Array(n);
  let prevStates = null;
  let numSamples = -1;
  let flat = null;

  for (let i = 0; i < n; i++) {
    const rec = arr[i];
    if (!rec || typeof rec !== "object") {
      throw new Error(`Record #${i} must be an object with plaintext and trace fields`);
    }
    const ptVal = rec.plaintext !== undefined ? rec.plaintext : rec.pt;
    const trVal = rec.trace !== undefined ? rec.trace : (rec.traceHex !== undefined ? rec.traceHex : rec.samples);
    if (ptVal === undefined || trVal === undefined) {
      throw new Error(`Record #${i} missing "plaintext"/"pt" or "trace"/"traceHex"`);
    }
    plaintexts[i] = parsePlaintextEntry(ptVal, i, expectedPtBytes);
    if (rec.prev !== undefined || rec.ref !== undefined) {
      if (!prevStates) prevStates = new Array(n).fill(null);
      prevStates[i] = parsePlaintextEntry(rec.prev !== undefined ? rec.prev : rec.ref, i, expectedPtBytes);
    }
    const vec = parseTraceVector(trVal, i, true);
    if (numSamples === -1) {
      numSamples = vec.length;
      if (n * numSamples > SCA_LIMITS.MAX_CELLS) {
        throw new Error(`Matrix size ${n}x${numSamples} exceeds cell budget ${SCA_LIMITS.MAX_CELLS}`);
      }
      flat = new Float64Array(n * numSamples);
    } else if (vec.length !== numSamples) {
      throw new Error(`Record #${i}: sample count ${vec.length} does not match expected ${numSamples}`);
    }
    flat.set(vec, i * numSamples);
  }
  if (prevStates && prevStates.some((x) => x === null)) {
    throw new Error("If prev/ref is supplied in array records, every record must provide it");
  }
  return { plaintexts, prevStates, traces: flat, numTraces: n, numSamples, format };
}

function parseTvlaGroupLabel(tok) {
  const s = String(tok || "").trim().toLowerCase();
  if (s === "0" || s === "fixed" || s === "f" || s === "a" || s === "fix") return 0;
  if (s === "1" || s === "random" || s === "r" || s === "b" || s === "rand") return 1;
  return -1;
}

/**
 * Parse TVLA two-group (Fixed vs Random) trace dataset from JSON, CSV, hex-float, or "---" split text.
 */
export function parseTvlaDataset(input) {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return normalizeTvlaObject(input, "object");
  }
  if (typeof input !== "string") {
    throw new Error("TVLA input must be a non-empty JSON, CSV, hex-float, or two-section trace dataset");
  }
  assertInputSize(input);
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Empty TVLA dataset (supply Fixed/Random traces or switch inputMode to synthetic)");
  }

  if (trimmed.startsWith("{")) {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(`Malformed TVLA JSON: ${e.message}`);
    }
    return normalizeTvlaObject(parsed, "json");
  }

  // Two-section format separated by a "---" line
  const sectionMatch = trimmed.split(/^\s*---+\s*$/m);
  if (sectionMatch.length === 2) {
    const parseSection = (sec, label) => {
      const lines = sec.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
      return lines.map((line, idx) => {
        if (/^(?:hex:|f32le:|f32be:|f32:)/i.test(line)) {
          return decodeFloat32Hex(line, !/^f32be:/i.test(line));
        }
        const parts = line.split(/[,;\t\s]+/).filter(Boolean);
        const vec = new Float64Array(parts.length);
        for (let j = 0; j < parts.length; j++) {
          const v = Number(parts[j]);
          if (!Number.isFinite(v)) throw new Error(`${label} row #${idx}: invalid number "${parts[j]}"`);
          vec[j] = v;
        }
        return vec;
      });
    };
    const fixedRows = parseSection(sectionMatch[0], "Fixed");
    const randomRows = parseSection(sectionMatch[1], "Random");
    return packTvlaRows(fixedRows, randomRows, "split-text");
  }

  // Labeled CSV or labeled hex-float ("F:<hex>" / "R:<hex>" or "fixed,0.1,0.2,...")
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
  let start = 0;
  if (lines.length && /^(?:group|label|class|set)\s*[,;\t]/i.test(lines[0])) start = 1;

  const fixedRows = [];
  const randomRows = [];
  let format = "csv";

  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const colon = line.indexOf(":");
    if (colon > 0 && !line.includes(",") && !line.includes(";")) {
      format = "hexfloat";
      const grp = parseTvlaGroupLabel(line.slice(0, colon));
      if (grp < 0) throw new Error(`TVLA row #${i}: unknown group label "${line.slice(0, colon)}" (expected fixed/random/0/1/F/R)`);
      const hexPart = line.slice(colon + 1).trim();
      const vec = decodeFloat32Hex(hexPart, !/^f32be:/i.test(hexPart));
      if (grp === 0) fixedRows.push(vec);
      else randomRows.push(vec);
    } else {
      const tokens = line.split(/[,;\t]+/).map((s) => s.trim()).filter(Boolean);
      const parts = tokens.length >= 2 ? tokens : line.split(/\s+/).filter(Boolean);
      if (parts.length < 2) throw new Error(`TVLA row #${i}: expected group label followed by numeric samples`);
      const grp = parseTvlaGroupLabel(parts[0]);
      if (grp < 0) throw new Error(`TVLA row #${i}: unknown group label "${parts[0]}" (expected fixed/random/0/1/F/R)`);
      const vec = new Float64Array(parts.length - 1);
      for (let j = 1; j < parts.length; j++) {
        const v = Number(parts[j]);
        if (!Number.isFinite(v)) throw new Error(`TVLA row #${i}: invalid numeric sample "${parts[j]}"`);
        vec[j - 1] = v;
      }
      if (grp === 0) fixedRows.push(vec);
      else randomRows.push(vec);
    }
  }
  return packTvlaRows(fixedRows, randomRows, format);
}

function normalizeTvlaObject(obj, format) {
  const littleEndian = String(obj.format || "f32le").toLowerCase() !== "f32be";
  let fixedRaw = obj.fixed || obj.fixedHex || obj.groupA || obj.group0;
  let randomRaw = obj.random || obj.randomHex || obj.groupB || obj.group1;

  if ((!fixedRaw || !randomRaw) && Array.isArray(obj.labels) && Array.isArray(obj.traces)) {
    if (obj.labels.length !== obj.traces.length) {
      throw new Error("TVLA labels and traces arrays must have equal length");
    }
    fixedRaw = [];
    randomRaw = [];
    for (let i = 0; i < obj.labels.length; i++) {
      const g = parseTvlaGroupLabel(obj.labels[i]);
      if (g < 0) throw new Error(`TVLA labels[${i}] invalid: ${obj.labels[i]}`);
      if (g === 0) fixedRaw.push(obj.traces[i]);
      else randomRaw.push(obj.traces[i]);
    }
  }

  if (!Array.isArray(fixedRaw) || !Array.isArray(randomRaw)) {
    throw new Error('TVLA JSON must provide "fixed" & "random" arrays (or "labels" & "traces")');
  }
  const fixedRows = fixedRaw.map((row, idx) => parseTraceVector(row, idx, littleEndian));
  const randomRows = randomRaw.map((row, idx) => parseTraceVector(row, idx, littleEndian));
  return packTvlaRows(fixedRows, randomRows, format);
}

function packTvlaRows(fixedRows, randomRows, format) {
  const nFixed = fixedRows.length;
  const nRandom = randomRows.length;
  if (nFixed < SCA_LIMITS.MIN_TRACES_TVLA_PER_GROUP || nRandom < SCA_LIMITS.MIN_TRACES_TVLA_PER_GROUP) {
    throw new Error(
      `TVLA requires at least ${SCA_LIMITS.MIN_TRACES_TVLA_PER_GROUP} fixed and ${SCA_LIMITS.MIN_TRACES_TVLA_PER_GROUP} random traces (got fixed=${nFixed}, random=${nRandom})`
    );
  }
  if (nFixed + nRandom > SCA_LIMITS.MAX_TRACES * 2) {
    throw new Error(`Total TVLA traces ${nFixed + nRandom} exceed hard budget ${SCA_LIMITS.MAX_TRACES * 2}`);
  }
  const numSamples = fixedRows[0].length;
  if (numSamples === 0) throw new Error("TVLA trace sample length cannot be 0");
  if (numSamples > SCA_LIMITS.MAX_SAMPLES) {
    throw new Error(`TVLA sample count ${numSamples} exceeds budget ${SCA_LIMITS.MAX_SAMPLES}`);
  }
  if ((nFixed + nRandom) * numSamples > SCA_LIMITS.MAX_CELLS) {
    throw new Error(`TVLA total cells ${(nFixed + nRandom) * numSamples} exceed budget ${SCA_LIMITS.MAX_CELLS}`);
  }
  const fixed = new Float64Array(nFixed * numSamples);
  for (let i = 0; i < nFixed; i++) {
    if (fixedRows[i].length !== numSamples) {
      throw new Error(`Fixed trace #${i} length ${fixedRows[i].length} != expected ${numSamples}`);
    }
    fixed.set(fixedRows[i], i * numSamples);
  }
  const random = new Float64Array(nRandom * numSamples);
  for (let i = 0; i < nRandom; i++) {
    if (randomRows[i].length !== numSamples) {
      throw new Error(`Random trace #${i} length ${randomRows[i].length} != expected ${numSamples}`);
    }
    random.set(randomRows[i], i * numSamples);
  }
  return { fixed, random, nFixed, nRandom, numSamples, format };
}

/**
 * Parse timing measurement groups from JSON, two-section "---" text, or labeled CSV.
 * Returns Array<{ name: string, values: Float64Array }>.
 */
export function parseTimingDataset(input) {
  if (input && typeof input === "object") {
    return normalizeTimingObject(input);
  }
  if (typeof input !== "string") {
    throw new Error("Timing input must be a non-empty JSON, CSV, or two-section numeric sample dataset");
  }
  assertInputSize(input);
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Empty timing dataset (supply two timing groups or switch inputMode to synthetic)");
  }

  // 1. JSON format
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(`Malformed timing JSON: ${e.message}`);
    }
    return normalizeTimingObject(parsed);
  }

  // 2. Two-or-more section format separated by "---"
  const sections = trimmed.split(/^\s*---+\s*$/m);
  if (sections.length >= 2) {
    if (sections.length > SCA_LIMITS.MAX_TIMING_GROUPS) {
      throw new Error(`Timing group count ${sections.length} exceeds budget ${SCA_LIMITS.MAX_TIMING_GROUPS}`);
    }
    const groups = sections.map((sec, idx) => {
      const nums = parseNumericList(sec, `group_${idx}`);
      return { name: idx === 0 ? "groupA" : (idx === 1 ? "groupB" : `group_${idx}`), values: nums };
    });
    return validateTimingGroups(groups);
  }

  // 3. Named-line format ("groupA: 100, 102, ..." / "groupB: 115, 118, ...") or labeled CSV ("group,time_ns")
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));

  if (lines.length === 0) throw new Error("No timing samples found");

  // Check for "name: v1, v2, ..." lines
  if (lines.every((l) => /^[^:,\s][^:]*:\s*[-+0-9.]/.test(l))) {
    const groups = lines.map((line) => {
      const colon = line.indexOf(":");
      const name = line.slice(0, colon).trim();
      const values = parseNumericList(line.slice(colon + 1), name);
      return { name, values };
    });
    return validateTimingGroups(groups);
  }

  // Labeled CSV ("group,value")
  let start = 0;
  if (/^(?:group|label|class|secret|case)\s*[,;\t]/i.test(lines[0])) start = 1;
  const map = new Map();
  for (let i = start; i < lines.length; i++) {
    const parts = lines[i].split(/[,;\t]+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length !== 2) {
      throw new Error(
        `Timing row #${i}: expected "group,value" CSV, "name: v1, v2, ..." lines, "---"-separated groups, or JSON`
      );
    }
    const name = parts[0];
    const v = Number(parts[1]);
    if (!Number.isFinite(v)) throw new Error(`Timing row #${i}: invalid numeric duration "${parts[1]}"`);
    let arr = map.get(name);
    if (!arr) {
      if (map.size >= SCA_LIMITS.MAX_TIMING_GROUPS) {
        throw new Error(`Timing group count exceeds budget ${SCA_LIMITS.MAX_TIMING_GROUPS}`);
      }
      arr = [];
      map.set(name, arr);
    }
    if (arr.length >= SCA_LIMITS.MAX_TIMING_PER_GROUP) {
      throw new Error(`Timing group "${name}" exceeds sample budget ${SCA_LIMITS.MAX_TIMING_PER_GROUP}`);
    }
    arr.push(v);
  }
  const groups = [];
  for (const [name, arr] of map.entries()) {
    groups.push({ name, values: Float64Array.from(arr) });
  }
  return validateTimingGroups(groups);
}

function parseNumericList(text, groupLabel) {
  const cleaned = String(text || "").replace(/#[^\r\n]*/g, " ").replace(/\/\/[^\r\n]*/g, " ");
  const toks = cleaned.split(/[\s,;]+/).filter(Boolean);
  if (toks.length > SCA_LIMITS.MAX_TIMING_PER_GROUP) {
    throw new Error(`Timing group "${groupLabel}" sample count ${toks.length} exceeds budget ${SCA_LIMITS.MAX_TIMING_PER_GROUP}`);
  }
  const out = new Float64Array(toks.length);
  for (let i = 0; i < toks.length; i++) {
    const v = Number(toks[i]);
    if (!Number.isFinite(v)) {
      throw new Error(`Timing group "${groupLabel}": invalid number "${toks[i]}" at index ${i}`);
    }
    out[i] = v;
  }
  return out;
}

function normalizeTimingObject(obj) {
  const groups = [];
  if (Array.isArray(obj)) {
    if (obj.length < 2) throw new Error("Timing array input must contain at least 2 sample arrays");
    if (obj.length > SCA_LIMITS.MAX_TIMING_GROUPS) {
      throw new Error(`Timing group count ${obj.length} exceeds budget ${SCA_LIMITS.MAX_TIMING_GROUPS}`);
    }
    for (let i = 0; i < obj.length; i++) {
      groups.push({
        name: i === 0 ? "groupA" : (i === 1 ? "groupB" : `group_${i}`),
        values: toFloat64Vector(obj[i], `group_${i}`),
      });
    }
  } else if (obj && typeof obj === "object") {
    if (obj.groups && typeof obj.groups === "object" && !Array.isArray(obj.groups)) {
      const entries = Object.entries(obj.groups);
      if (entries.length > SCA_LIMITS.MAX_TIMING_GROUPS) {
        throw new Error(`Timing group count ${entries.length} exceeds budget ${SCA_LIMITS.MAX_TIMING_GROUPS}`);
      }
      for (const [name, arr] of entries) {
        groups.push({ name, values: toFloat64Vector(arr, name) });
      }
    } else if ((obj.groupA || obj.fixed || obj.a) && (obj.groupB || obj.random || obj.b)) {
      const aArr = obj.groupA || obj.fixed || obj.a;
      const bArr = obj.groupB || obj.random || obj.b;
      const aName = obj.groupA ? "groupA" : (obj.fixed ? "fixed" : "a");
      const bName = obj.groupB ? "groupB" : (obj.random ? "random" : "b");
      groups.push({ name: aName, values: toFloat64Vector(aArr, aName) });
      groups.push({ name: bName, values: toFloat64Vector(bArr, bName) });
    } else {
      const entries = Object.entries(obj).filter(([, v]) => Array.isArray(v) || v instanceof Float64Array || v instanceof Float32Array);
      if (entries.length < 2) {
        throw new Error('Timing JSON must provide at least 2 numeric arrays (e.g. {"groupA":[...],"groupB":[...]})');
      }
      if (entries.length > SCA_LIMITS.MAX_TIMING_GROUPS) {
        throw new Error(`Timing group count ${entries.length} exceeds budget ${SCA_LIMITS.MAX_TIMING_GROUPS}`);
      }
      for (const [name, arr] of entries) {
        groups.push({ name, values: toFloat64Vector(arr, name) });
      }
    }
  } else {
    throw new Error("Unsupported timing JSON structure");
  }
  return validateTimingGroups(groups);
}

function toFloat64Vector(arr, label) {
  if (!(Array.isArray(arr) || arr instanceof Float64Array || arr instanceof Float32Array)) {
    throw new Error(`Timing group "${label}" must be a numeric array`);
  }
  if (arr.length > SCA_LIMITS.MAX_TIMING_PER_GROUP) {
    throw new Error(`Timing group "${label}" exceeds sample budget ${SCA_LIMITS.MAX_TIMING_PER_GROUP}`);
  }
  const out = new Float64Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    const v = Number(arr[i]);
    if (!Number.isFinite(v)) throw new Error(`Timing group "${label}": non-finite sample at index ${i}`);
    out[i] = v;
  }
  return out;
}

function validateTimingGroups(groups) {
  if (groups.length < 2) {
    throw new Error(`Timing statistical test requires at least 2 groups (got ${groups.length})`);
  }
  for (const g of groups) {
    if (g.values.length < SCA_LIMITS.MIN_TIMING_PER_GROUP) {
      throw new Error(
        `Timing group "${g.name}" requires at least ${SCA_LIMITS.MIN_TIMING_PER_GROUP} samples (got ${g.values.length})`
      );
    }
  }
  return groups;
}

// ============================================================================
// 6. Deterministic Synthetic Trace Generators (AES-128 / SM4 / TVLA / Timing)
// ============================================================================

function computeLeakageValue(sboxOut, sboxIn, refByte, model) {
  if (model === "hw") return HW_TABLE[sboxOut];
  if (model === "hd" || model === "hd_in") return HW_TABLE[sboxOut ^ sboxIn];
  if (model === "hd_pt") return HW_TABLE[sboxOut ^ refByte];
  throw new Error(`Unsupported leakage model "${model}" (expected hw, hd, hd_pt)`);
}

/**
 * Generate deterministic noisy power traces for AES-128, SM4 (round 0), or SM4 (4 rounds).
 */
export function generateSyntheticPowerTraces({
  cipher = "aes128",
  keyHex = null,
  numTraces = 120,
  numSamples = null,
  noiseSigma = 1.2,
  model = "hw",
  seed = 20260401,
  dcOffset = 100.0,
} = {}) {
  const n = Math.floor(Number(numTraces));
  if (!Number.isFinite(n) || n < SCA_LIMITS.MIN_TRACES_POWER || n > SCA_LIMITS.MAX_SYNTH_TRACES) {
    throw new Error(`synthTraces must be between ${SCA_LIMITS.MIN_TRACES_POWER} and ${SCA_LIMITS.MAX_SYNTH_TRACES}`);
  }
  const sigma = Number(noiseSigma);
  if (!Number.isFinite(sigma) || sigma < 0 || sigma > 50) {
    throw new Error("synthNoise must be a finite number in [0, 50]");
  }
  const normCipher = String(cipher || "aes128").toLowerCase();
  const normModel = String(model || "hw").toLowerCase();
  const effectiveKeyHex =
    keyHex || (normCipher === "aes128" ? DEFAULT_AES128_SYNTH_KEY : DEFAULT_SM4_SYNTH_KEY);
  const keyBytes = hexToBytesStrict(effectiveKeyHex, 16, "synthetic key");

  let m = numSamples ? Math.floor(Number(numSamples)) : null;
  if (normCipher === "aes128") {
    if (!m) m = 40;
    if (m < 36 || m > SCA_LIMITS.MAX_SAMPLES) {
      throw new Error(`AES-128 synthetic numSamples must be in [36, ${SCA_LIMITS.MAX_SAMPLES}]`);
    }
  } else if (normCipher === "sm4") {
    if (!m) m = 28;
    if (m < 24 || m > SCA_LIMITS.MAX_SAMPLES) {
      throw new Error(`SM4 synthetic numSamples must be in [24, ${SCA_LIMITS.MAX_SAMPLES}]`);
    }
  } else if (normCipher === "sm4_full") {
    if (!m) m = 48;
    if (m < 44 || m > SCA_LIMITS.MAX_SAMPLES) {
      throw new Error(`SM4 4-round synthetic numSamples must be in [44, ${SCA_LIMITS.MAX_SAMPLES}]`);
    }
  } else {
    throw new Error(`Unsupported cipher "${cipher}" (expected aes128, sm4, sm4_full)`);
  }

  const prng = createDeterministicPrng(seed);
  const plaintexts = new Array(n);
  const traces = new Float64Array(n * m);
  const pois = [];

  let sm4Rk = null;
  if (normCipher === "sm4" || normCipher === "sm4_full") {
    sm4Rk = sm4KeySchedule(keyBytes);
  }

  if (normCipher === "aes128") {
    for (let b = 0; b < 16; b++) pois.push(4 + b * 2);
  } else if (normCipher === "sm4") {
    for (let b = 0; b < 4; b++) pois.push(6 + b * 5);
  } else {
    for (let r = 0; r < 4; r++) {
      for (let b = 0; b < 4; b++) pois.push(4 + r * 10 + b * 2);
    }
  }

  // Deterministic clock-cycle baseline profile
  const baseline = new Float64Array(m);
  for (let t = 0; t < m; t++) {
    baseline[t] = dcOffset + 2.5 * Math.sin((2 * Math.PI * t) / 8);
  }

  for (let i = 0; i < n; i++) {
    const pt = new Uint8Array(16);
    for (let b = 0; b < 16; b++) pt[b] = prng.nextByte();
    plaintexts[i] = pt;

    const baseOff = i * m;
    for (let t = 0; t < m; t++) {
      traces[baseOff + t] = baseline[t] + prng.nextGaussian(sigma);
    }

    if (normCipher === "aes128") {
      for (let b = 0; b < 16; b++) {
        const sIn = pt[b] ^ keyBytes[b];
        const sOut = AES_SBOX[sIn];
        const leak = computeLeakageValue(sOut, sIn, pt[b], normModel);
        traces[baseOff + pois[b]] += leak;
      }
    } else if (normCipher === "sm4") {
      const rk0 = sm4Rk[0];
      for (let b = 0; b < 4; b++) {
        const rkByte = (rk0 >>> (24 - b * 8)) & 0xff;
        const mByte = pt[4 + b] ^ pt[8 + b] ^ pt[12 + b];
        const sIn = mByte ^ rkByte;
        const sOut = SM4_SBOX[sIn];
        const leak = computeLeakageValue(sOut, sIn, pt[b], normModel);
        traces[baseOff + pois[b]] += leak;
      }
    } else {
      // SM4 4 rounds: X0, X1, X2, X3 -> X4, X5, X6, X7
      const X = new Uint32Array(8);
      for (let w = 0; w < 4; w++) X[w] = readU32BE(pt, w * 4);
      for (let r = 0; r < 4; r++) {
        const aWord = (X[r + 1] ^ X[r + 2] ^ X[r + 3] ^ sm4Rk[r]) >>> 0;
        const x0Word = X[r];
        for (let b = 0; b < 4; b++) {
          const shift = 24 - b * 8;
          const sIn = (aWord >>> shift) & 0xff;
          const sOut = SM4_SBOX[sIn];
          const refByte = (x0Word >>> shift) & 0xff;
          const leak = computeLeakageValue(sOut, sIn, refByte, normModel);
          traces[baseOff + pois[r * 4 + b]] += leak;
        }
        X[r + 4] = (X[r] ^ sm4T(aWord)) >>> 0;
      }
    }
  }

  return {
    cipher: normCipher,
    model: normModel,
    keyHex: bytesToHex(keyBytes),
    rk0Hex: sm4Rk ? u32ToHex(sm4Rk[0]) : null,
    roundKeysHex: sm4Rk ? [u32ToHex(sm4Rk[0]), u32ToHex(sm4Rk[1]), u32ToHex(sm4Rk[2]), u32ToHex(sm4Rk[3])] : null,
    plaintexts,
    prevStates: null,
    traces,
    numTraces: n,
    numSamples: m,
    pois,
    noiseSigma: sigma,
    seed: Number(seed) >>> 0,
    format: "synthetic",
  };
}

/**
 * Generate deterministic TVLA Fixed-vs-Random trace pairs (1st-order leaky, 2nd-order leaky, or clean).
 */
export function generateSyntheticTvlaTraces({
  leaky = true,
  order = 1,
  numTracesPerGroup = 200,
  numSamples = 32,
  noiseSigma = 1.0,
  leakDelta = 0.85,
  seed = 20260403,
} = {}) {
  const n = Math.floor(Number(numTracesPerGroup));
  if (!Number.isFinite(n) || n < SCA_LIMITS.MIN_TRACES_TVLA_PER_GROUP || n > SCA_LIMITS.MAX_SYNTH_TRACES) {
    throw new Error(`synthTraces must be in [${SCA_LIMITS.MIN_TRACES_TVLA_PER_GROUP}, ${SCA_LIMITS.MAX_SYNTH_TRACES}]`);
  }
  const m = Math.floor(Number(numSamples));
  if (!Number.isFinite(m) || m < 4 || m > SCA_LIMITS.MAX_SAMPLES) {
    throw new Error(`numSamples must be in [4, ${SCA_LIMITS.MAX_SAMPLES}]`);
  }
  const prng = createDeterministicPrng(seed);
  const fixed = new Float64Array(n * m);
  const random = new Float64Array(n * m);
  const leakPois = leaky ? [Math.min(10, m - 1), Math.min(11, m - 1), Math.min(20, m - 1)] : [];

  for (let i = 0; i < n; i++) {
    const off = i * m;
    for (let t = 0; t < m; t++) {
      const base = 50.0 + 1.5 * Math.cos((2 * Math.PI * t) / 10);
      let fVal = base + prng.nextGaussian(noiseSigma);
      let rVal = base + prng.nextGaussian(noiseSigma);
      if (leaky && leakPois.includes(t)) {
        if (Number(order) === 2) {
          // Pure 2nd-order leakage: identical mean, distinct variance (e.g., flawed masking)
          fVal = base + prng.nextGaussian(noiseSigma * 2.2);
          rVal = base + prng.nextGaussian(noiseSigma);
        } else {
          fVal += leakDelta;
        }
      }
      fixed[off + t] = fVal;
      random[off + t] = rVal;
    }
  }
  return { fixed, random, nFixed: n, nRandom: n, numSamples: m, leakPois, format: "synthetic" };
}

/**
 * Generate deterministic nanosecond/cycle timing samples (shifted leaky vs identical constant-time).
 */
export function generateSyntheticTimingSamples({
  leaky = true,
  numSamplesPerGroup = 300,
  baseMean = 1200.0,
  shift = 15.0,
  noiseSigma = 18.0,
  seed = 20260404,
} = {}) {
  const n = Math.floor(Number(numSamplesPerGroup));
  if (!Number.isFinite(n) || n < SCA_LIMITS.MIN_TIMING_PER_GROUP || n > SCA_LIMITS.MAX_SYNTH_TIMING) {
    throw new Error(`synthSamples must be in [${SCA_LIMITS.MIN_TIMING_PER_GROUP}, ${SCA_LIMITS.MAX_SYNTH_TIMING}]`);
  }
  const prng = createDeterministicPrng(seed);
  const groupA = new Float64Array(n);
  const groupB = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    groupA[i] = Math.round((baseMean + prng.nextGaussian(noiseSigma)) * 100) / 100;
    groupB[i] = Math.round((baseMean + (leaky ? shift : 0) + prng.nextGaussian(noiseSigma)) * 100) / 100;
  }
  return [
    { name: "fixed_secret_A", values: groupA },
    { name: "random_secret_B", values: groupB },
  ];
}

// ============================================================================
// 7. Core Algorithm 1: Correlation Power Analysis (CPA — Brier et al. CHES 2004)
// ============================================================================

/**
 * Center and normalize a trace matrix (N x M) per time sample using Welford's algorithm.
 * Returns { means: Float64Array(M), invNorms: Float64Array(M), centered: Float64Array(N*M), normalized: Float64Array(N*M) }.
 */
function preprocessTracesWelford(traces, numTraces, numSamples) {
  const means = new Float64Array(numSamples);
  const m2 = new Float64Array(numSamples);

  for (let i = 0; i < numTraces; i++) {
    const rowOff = i * numSamples;
    const invCount = 1.0 / (i + 1);
    for (let t = 0; t < numSamples; t++) {
      const x = traces[rowOff + t];
      const delta = x - means[t];
      const newMean = means[t] + delta * invCount;
      means[t] = newMean;
      m2[t] += delta * (x - newMean);
    }
  }

  const invNorms = new Float64Array(numSamples);
  for (let t = 0; t < numSamples; t++) {
    invNorms[t] = m2[t] > 0 ? 1.0 / Math.sqrt(m2[t]) : 0.0;
  }

  const centered = new Float64Array(numTraces * numSamples);
  const normalized = new Float64Array(numTraces * numSamples);
  for (let i = 0; i < numTraces; i++) {
    const rowOff = i * numSamples;
    for (let t = 0; t < numSamples; t++) {
      const c = traces[rowOff + t] - means[t];
      centered[rowOff + t] = c;
      normalized[rowOff + t] = c * invNorms[t];
    }
  }

  return { means, invNorms, centered, normalized };
}

/**
 * Compute Mangard et al. (2007 §4.3.2) SNR = Var(E[T|L]) / E[Var(T|L)] at sample poiIndex.
 */
function computeSnrAtPoi(traces, numTraces, numSamples, poiIndex, leakageClassValues) {
  // HW/HD values live in integer range 0..8
  const counts = new Int32Array(9);
  const means = new Float64Array(9);
  const m2 = new Float64Array(9);

  for (let i = 0; i < numTraces; i++) {
    const c = leakageClassValues[i];
    const x = traces[i * numSamples + poiIndex];
    counts[c]++;
    const delta = x - means[c];
    means[c] += delta / counts[c];
    m2[c] += delta * (x - means[c]);
  }

  // Weighted mean of class means and weighted noise variance across populated classes
  let totalWeight = 0;
  let globalMean = 0;
  for (let c = 0; c < 9; c++) {
    if (counts[c] > 0) {
      globalMean += counts[c] * means[c];
      totalWeight += counts[c];
    }
  }
  if (totalWeight === 0) return 0;
  globalMean /= totalWeight;

  let signalVar = 0;
  let noiseVarSum = 0;
  let noiseWeight = 0;
  for (let c = 0; c < 9; c++) {
    if (counts[c] > 0) {
      const d = means[c] - globalMean;
      signalVar += (counts[c] / totalWeight) * d * d;
      if (counts[c] >= 2) {
        noiseVarSum += counts[c] * (m2[c] / (counts[c] - 1));
        noiseWeight += counts[c];
      }
    }
  }
  const noiseVar = noiseWeight > 0 ? noiseVarSum / noiseWeight : 0;
  if (noiseVar <= 0) return signalVar > 0 ? Infinity : 0;
  return signalVar / noiseVar;
}

function cpaAttackSingleByte({
  inputBytes,
  refBytes,
  sbox,
  model,
  polarity,
  preproc,
  rawTraces,
  numTraces,
  numSamples,
}) {
  const { normalized } = preproc;
  const useBucketOpt = model === "hw" || model === "hd" || model === "hd_in";

  // Pre-aggregate normalized traces by unique byte value x in 0..255 when leakage depends only on (x, k)
  let bucketCounts = null;
  let bucketSums = null;
  let presentVals = null;
  if (useBucketOpt) {
    bucketCounts = new Int32Array(256);
    bucketSums = new Float64Array(256 * numSamples);
    for (let i = 0; i < numTraces; i++) {
      const x = inputBytes[i];
      bucketCounts[x]++;
      const dstOff = x * numSamples;
      const srcOff = i * numSamples;
      for (let t = 0; t < numSamples; t++) {
        bucketSums[dstOff + t] += normalized[srcOff + t];
      }
    }
    presentVals = [];
    for (let x = 0; x < 256; x++) {
      if (bucketCounts[x] > 0) presentVals.push(x);
    }
  }

  const candidates = new Array(256);
  const hypBuf = useBucketOpt ? null : new Float64Array(numTraces);
  const corrBuf = new Float64Array(numSamples);

  for (let k = 0; k < 256; k++) {
    corrBuf.fill(0);

    if (useBucketOpt) {
      // Exact Welford/centered moments over present buckets weighted by bucketCounts[x]
      let meanH = 0.0;
      let totalN = 0;
      const hVal = new Float64Array(presentVals.length);
      for (let p = 0; p < presentVals.length; p++) {
        const x = presentVals[p];
        const sIn = x ^ k;
        const sOut = sbox[sIn];
        const h = model === "hw" ? HW_TABLE[sOut] : HW_TABLE[sOut ^ sIn];
        hVal[p] = h;
        const cnt = bucketCounts[x];
        meanH += h * cnt;
        totalN += cnt;
      }
      meanH /= totalN;

      let sHH = 0.0;
      for (let p = 0; p < presentVals.length; p++) {
        const d = hVal[p] - meanH;
        sHH += bucketCounts[presentVals[p]] * d * d;
      }

      if (sHH > 0) {
        const invNormH = 1.0 / Math.sqrt(sHH);
        for (let p = 0; p < presentVals.length; p++) {
          const x = presentVals[p];
          const w = (hVal[p] - meanH) * invNormH;
          if (w === 0) continue;
          const bOff = x * numSamples;
          for (let t = 0; t < numSamples; t++) {
            corrBuf[t] += w * bucketSums[bOff + t];
          }
        }
      }
    } else {
      // Direct Welford-centered dot product (for hd_pt or explicit prev state)
      let meanH = 0.0;
      let sHH = 0.0;
      for (let i = 0; i < numTraces; i++) {
        const sIn = inputBytes[i] ^ k;
        const sOut = sbox[sIn];
        const h = HW_TABLE[sOut ^ refBytes[i]];
        hypBuf[i] = h;
        const delta = h - meanH;
        meanH += delta / (i + 1);
        sHH += delta * (h - meanH);
      }
      if (sHH > 0) {
        const invNormH = 1.0 / Math.sqrt(sHH);
        for (let i = 0; i < numTraces; i++) {
          const w = (hypBuf[i] - meanH) * invNormH;
          const rowOff = i * numSamples;
          for (let t = 0; t < numSamples; t++) {
            corrBuf[t] += w * normalized[rowOff + t];
          }
        }
      }
    }

    // Select peak sample according to polarity ("abs" | "pos" | "neg")
    let bestScore = -1;
    let bestR = 0;
    let bestPoi = 0;
    for (let t = 0; t < numSamples; t++) {
      let r = corrBuf[t];
      if (r > 1.0) r = 1.0;
      else if (r < -1.0) r = -1.0;
      const score = polarity === "pos" ? r : (polarity === "neg" ? -r : Math.abs(r));
      if (score > bestScore) {
        bestScore = score;
        bestR = r;
        bestPoi = t;
      }
    }
    candidates[k] = {
      keyByte: k,
      keyHex: hexByte(k),
      r: bestR,
      absR: Math.abs(bestR),
      score: bestScore,
      poi: bestPoi,
    };
  }

  candidates.sort((a, b) => b.score - a.score || a.keyByte - b.keyByte);
  const best = candidates[0];
  const second = candidates[1];

  // Compute Mangard SNR at recovered key's POI
  const leakClasses = new Uint8Array(numTraces);
  for (let i = 0; i < numTraces; i++) {
    const sIn = inputBytes[i] ^ best.keyByte;
    const sOut = sbox[sIn];
    leakClasses[i] = computeLeakageValue(sOut, sIn, refBytes ? refBytes[i] : inputBytes[i], model);
  }
  const snr = computeSnrAtPoi(rawTraces, numTraces, numSamples, best.poi, leakClasses);
  const clampedR = Math.min(0.999999999999, best.absR);
  const fisherZ = numTraces > 3 ? 0.5 * Math.log((1 + clampedR) / (1 - clampedR)) * Math.sqrt(numTraces - 3) : 0;

  return {
    recoveredByte: best.keyByte,
    recoveredHex: best.keyHex,
    r: best.r,
    absR: best.absR,
    poi: best.poi,
    snr,
    linearSnr: clampedR < 1 ? (clampedR * clampedR) / (1 - clampedR * clampedR) : Infinity,
    fisherZ,
    marginToSecond: best.score - second.score,
    top5: candidates.slice(0, 5).map((c) => ({
      keyHex: c.keyHex,
      keyByte: c.keyByte,
      r: roundNum(c.r, 6),
      absR: roundNum(c.absR, 6),
      poi: c.poi,
    })),
  };
}

/**
 * Pure programmatic CPA entry point.
 */
export function runCpaAnalysis(dataset, opts = {}) {
  const cipher = String(opts.cipher || "aes128").toLowerCase();
  const model = String(opts.model || "hw").toLowerCase();
  const polarity = String(opts.polarity || "abs").toLowerCase();
  const targetByte = opts.targetByte === undefined || opts.targetByte === "" ? -1 : Math.floor(Number(opts.targetByte));

  if (!["aes128", "sm4", "sm4_full"].includes(cipher)) {
    throw new Error(`Invalid cipher "${cipher}" (expected aes128, sm4, sm4_full)`);
  }
  if (!["hw", "hd", "hd_in", "hd_pt"].includes(model)) {
    throw new Error(`Invalid leakage model "${model}" (expected hw, hd, hd_pt)`);
  }
  if (!["abs", "pos", "neg"].includes(polarity)) {
    throw new Error(`Invalid polarity "${polarity}" (expected abs, pos, neg)`);
  }

  const { plaintexts, prevStates, traces, numTraces, numSamples, format } = dataset;
  const preproc = preprocessTracesWelford(traces, numTraces, numSamples);

  if (cipher === "aes128") {
    if (targetByte !== -1 && (targetByte < 0 || targetByte > 15)) {
      throw new Error(`AES-128 targetByte must be -1 (all) or 0..15 (got ${targetByte})`);
    }
    const byteIndices = targetByte === -1 ? Array.from({ length: 16 }, (_, i) => i) : [targetByte];
    const results = [];
    const recoveredBytes = new Uint8Array(byteIndices.length);

    for (let idx = 0; idx < byteIndices.length; idx++) {
      const b = byteIndices[idx];
      const inBytes = new Uint8Array(numTraces);
      const refBytes = new Uint8Array(numTraces);
      for (let i = 0; i < numTraces; i++) {
        inBytes[i] = plaintexts[i][b];
        refBytes[i] = prevStates ? prevStates[i][b] : plaintexts[i][b];
      }
      const res = cpaAttackSingleByte({
        inputBytes: inBytes,
        refBytes,
        sbox: AES_SBOX,
        model: prevStates && model === "hd" ? "hd_pt" : model,
        polarity,
        preproc,
        rawTraces: traces,
        numTraces,
        numSamples,
      });
      recoveredBytes[idx] = res.recoveredByte;
      results.push({ byteIndex: b, ...res });
    }

    return {
      algorithm: "CPA",
      cipher: "aes128",
      model,
      polarity,
      format,
      numTraces,
      numSamples,
      targetByte,
      recoveredKeyHex: bytesToHex(recoveredBytes),
      bytes: results,
    };
  }

  if (cipher === "sm4") {
    if (targetByte !== -1 && (targetByte < 0 || targetByte > 3)) {
      throw new Error(`SM4 round-0 targetByte must be -1 (all 4 bytes of rk0) or 0..3 (got ${targetByte})`);
    }
    const byteIndices = targetByte === -1 ? [0, 1, 2, 3] : [targetByte];
    const results = [];
    const recoveredBytes = new Uint8Array(byteIndices.length);

    for (let idx = 0; idx < byteIndices.length; idx++) {
      const b = byteIndices[idx];
      const inBytes = new Uint8Array(numTraces);
      const refBytes = new Uint8Array(numTraces);
      for (let i = 0; i < numTraces; i++) {
        const pt = plaintexts[i];
        inBytes[i] = pt[4 + b] ^ pt[8 + b] ^ pt[12 + b];
        refBytes[i] = prevStates ? prevStates[i][b] : pt[b];
      }
      const res = cpaAttackSingleByte({
        inputBytes: inBytes,
        refBytes,
        sbox: SM4_SBOX,
        model: prevStates && model === "hd" ? "hd_pt" : model,
        polarity,
        preproc,
        rawTraces: traces,
        numTraces,
        numSamples,
      });
      recoveredBytes[idx] = res.recoveredByte;
      results.push({ byteIndex: b, round: 0, ...res });
    }

    return {
      algorithm: "CPA",
      cipher: "sm4",
      model,
      polarity,
      format,
      numTraces,
      numSamples,
      targetByte,
      recoveredKeyHex: bytesToHex(recoveredBytes),
      recoveredRk0Hex: targetByte === -1 ? bytesToHex(recoveredBytes) : null,
      bytes: results,
    };
  }

  // cipher === "sm4_full": 4-round sequential rk0..rk3 recovery + exact inverse key schedule -> 16B MK
  const stateWords = Array.from({ length: numTraces }, (_, i) => {
    const pt = plaintexts[i];
    const w = new Uint32Array(8);
    w[0] = readU32BE(pt, 0);
    w[1] = readU32BE(pt, 4);
    w[2] = readU32BE(pt, 8);
    w[3] = readU32BE(pt, 12);
    return w;
  });

  const recoveredRk = new Uint32Array(4);
  const allByteResults = [];

  for (let r = 0; r < 4; r++) {
    const rkBytes = new Uint8Array(4);
    for (let b = 0; b < 4; b++) {
      const shift = 24 - b * 8;
      const inBytes = new Uint8Array(numTraces);
      const refBytes = new Uint8Array(numTraces);
      for (let i = 0; i < numTraces; i++) {
        const sw = stateWords[i];
        const mWord = (sw[r + 1] ^ sw[r + 2] ^ sw[r + 3]) >>> 0;
        inBytes[i] = (mWord >>> shift) & 0xff;
        refBytes[i] = (sw[r] >>> shift) & 0xff;
      }
      const res = cpaAttackSingleByte({
        inputBytes: inBytes,
        refBytes,
        sbox: SM4_SBOX,
        model,
        polarity,
        preproc,
        rawTraces: traces,
        numTraces,
        numSamples,
      });
      rkBytes[b] = res.recoveredByte;
      allByteResults.push({ round: r, byteIndex: b, ...res });
    }
    recoveredRk[r] = readU32BE(rkBytes, 0);
    for (let i = 0; i < numTraces; i++) {
      const sw = stateWords[i];
      sw[r + 4] = (sw[r] ^ sm4T((sw[r + 1] ^ sw[r + 2] ^ sw[r + 3] ^ recoveredRk[r]) >>> 0)) >>> 0;
    }
  }

  const mkBytes = sm4InvertMasterKey(recoveredRk[0], recoveredRk[1], recoveredRk[2], recoveredRk[3]);
  return {
    algorithm: "CPA",
    cipher: "sm4_full",
    model,
    polarity,
    format,
    numTraces,
    numSamples,
    targetByte: -1,
    recoveredKeyHex: bytesToHex(mkBytes),
    recoveredRoundKeysHex: Array.from(recoveredRk, (rk) => u32ToHex(rk)),
    bytes: allByteResults,
  };
}

// ============================================================================
// 8. Core Algorithm 2: Differential Power Analysis (DPA — Kocher et al. 1999)
// ============================================================================

function dpaAttackSingleByte({
  inputBytes,
  sbox,
  selection,
  targetBit,
  preproc,
  numTraces,
  numSamples,
}) {
  const { centered } = preproc;
  // Bucket centered traces by 8-bit input byte value x in 0..255 (exact DoM identity)
  const bucketCounts = new Int32Array(256);
  const bucketSums = new Float64Array(256 * numSamples);
  for (let i = 0; i < numTraces; i++) {
    const x = inputBytes[i];
    bucketCounts[x]++;
    const dstOff = x * numSamples;
    const srcOff = i * numSamples;
    for (let t = 0; t < numSamples; t++) {
      bucketSums[dstOff + t] += centered[srcOff + t];
    }
  }
  const presentVals = [];
  for (let x = 0; x < 256; x++) {
    if (bucketCounts[x] > 0) presentVals.push(x);
  }

  const bitIndex = selection === "lsb" ? 0 : (selection === "msb" ? 7 : targetBit);
  const candidates = new Array(256);
  const domBuf = new Float64Array(numSamples);
  const sum1 = new Float64Array(numSamples);
  const sum0 = new Float64Array(numSamples);

  for (let k = 0; k < 256; k++) {
    domBuf.fill(0);
    let n1Final = 0;
    let n0Final = 0;

    if (selection === "multibit_sum") {
      // Bevan & Knudsen (2002) multi-bit DoM: sum DoM across all 8 S-box output bits
      let totalN1 = 0;
      let totalN0 = 0;
      for (let bit = 0; bit < 8; bit++) {
        sum1.fill(0);
        sum0.fill(0);
        let n1 = 0;
        let n0 = 0;
        for (let p = 0; p < presentVals.length; p++) {
          const x = presentVals[p];
          const sOut = sbox[x ^ k];
          const cnt = bucketCounts[x];
          const bOff = x * numSamples;
          if ((sOut >>> bit) & 1) {
            n1 += cnt;
            for (let t = 0; t < numSamples; t++) sum1[t] += bucketSums[bOff + t];
          } else {
            n0 += cnt;
            for (let t = 0; t < numSamples; t++) sum0[t] += bucketSums[bOff + t];
          }
        }
        if (n1 > 0 && n0 > 0) {
          const inv1 = 1.0 / n1;
          const inv0 = 1.0 / n0;
          for (let t = 0; t < numSamples; t++) {
            domBuf[t] += sum1[t] * inv1 - sum0[t] * inv0;
          }
        }
        totalN1 += n1;
        totalN0 += n0;
      }
      n1Final = Math.round(totalN1 / 8);
      n0Final = Math.round(totalN0 / 8);
    } else {
      sum1.fill(0);
      sum0.fill(0);
      let n1 = 0;
      let n0 = 0;

      if (selection === "multibit_hw") {
        // Messerges et al. (2002): HW >= 5 vs HW <= 3 (fallback HW >= 4 vs HW < 4 if degenerate)
        for (let p = 0; p < presentVals.length; p++) {
          const x = presentVals[p];
          const hw = HW_TABLE[sbox[x ^ k]];
          const cnt = bucketCounts[x];
          const bOff = x * numSamples;
          if (hw >= 5) {
            n1 += cnt;
            for (let t = 0; t < numSamples; t++) sum1[t] += bucketSums[bOff + t];
          } else if (hw <= 3) {
            n0 += cnt;
            for (let t = 0; t < numSamples; t++) sum0[t] += bucketSums[bOff + t];
          }
        }
        if (n1 === 0 || n0 === 0) {
          sum1.fill(0);
          sum0.fill(0);
          n1 = 0;
          n0 = 0;
          for (let p = 0; p < presentVals.length; p++) {
            const x = presentVals[p];
            const hw = HW_TABLE[sbox[x ^ k]];
            const cnt = bucketCounts[x];
            const bOff = x * numSamples;
            if (hw >= 4) {
              n1 += cnt;
              for (let t = 0; t < numSamples; t++) sum1[t] += bucketSums[bOff + t];
            } else {
              n0 += cnt;
              for (let t = 0; t < numSamples; t++) sum0[t] += bucketSums[bOff + t];
            }
          }
        }
      } else {
        // Classic Kocher (1999) single-bit selection function D(pt, k) = bit_j(Sbox(pt ^ k))
        for (let p = 0; p < presentVals.length; p++) {
          const x = presentVals[p];
          const sOut = sbox[x ^ k];
          const cnt = bucketCounts[x];
          const bOff = x * numSamples;
          if ((sOut >>> bitIndex) & 1) {
            n1 += cnt;
            for (let t = 0; t < numSamples; t++) sum1[t] += bucketSums[bOff + t];
          } else {
            n0 += cnt;
            for (let t = 0; t < numSamples; t++) sum0[t] += bucketSums[bOff + t];
          }
        }
      }

      n1Final = n1;
      n0Final = n0;
      if (n1 > 0 && n0 > 0) {
        const inv1 = 1.0 / n1;
        const inv0 = 1.0 / n0;
        for (let t = 0; t < numSamples; t++) {
          domBuf[t] = sum1[t] * inv1 - sum0[t] * inv0;
        }
      }
    }

    let bestAbs = -1;
    let bestDom = 0;
    let bestPoi = 0;
    for (let t = 0; t < numSamples; t++) {
      const a = Math.abs(domBuf[t]);
      if (a > bestAbs) {
        bestAbs = a;
        bestDom = domBuf[t];
        bestPoi = t;
      }
    }

    candidates[k] = {
      keyByte: k,
      keyHex: hexByte(k),
      dom: bestDom,
      absDom: bestAbs,
      poi: bestPoi,
      n1: n1Final,
      n0: n0Final,
    };
  }

  candidates.sort((a, b) => b.absDom - a.absDom || a.keyByte - b.keyByte);
  const best = candidates[0];
  const second = candidates[1];

  return {
    recoveredByte: best.keyByte,
    recoveredHex: best.keyHex,
    dom: best.dom,
    absDom: best.absDom,
    poi: best.poi,
    n1: best.n1,
    n0: best.n0,
    marginToSecond: best.absDom - second.absDom,
    top5: candidates.slice(0, 5).map((c) => ({
      keyHex: c.keyHex,
      keyByte: c.keyByte,
      dom: roundNum(c.dom, 6),
      absDom: roundNum(c.absDom, 6),
      poi: c.poi,
    })),
  };
}

/**
 * Pure programmatic DPA entry point.
 */
export function runDpaAnalysis(dataset, opts = {}) {
  const cipher = String(opts.cipher || "aes128").toLowerCase();
  const selection = String(opts.selection || "lsb").toLowerCase();
  const targetBit = opts.targetBit === undefined || opts.targetBit === "" ? 0 : Math.floor(Number(opts.targetBit));
  const targetByte = opts.targetByte === undefined || opts.targetByte === "" ? -1 : Math.floor(Number(opts.targetByte));

  if (!["aes128", "sm4", "sm4_full"].includes(cipher)) {
    throw new Error(`Invalid cipher "${cipher}" (expected aes128, sm4, sm4_full)`);
  }
  if (!["lsb", "msb", "bit", "multibit_hw", "multibit_sum"].includes(selection)) {
    throw new Error(`Invalid DPA selection "${selection}" (expected lsb, msb, bit, multibit_hw, multibit_sum)`);
  }
  if (!Number.isInteger(targetBit) || targetBit < 0 || targetBit > 7) {
    throw new Error(`targetBit must be an integer in 0..7 (got ${targetBit})`);
  }

  const { plaintexts, traces, numTraces, numSamples, format } = dataset;
  const preproc = preprocessTracesWelford(traces, numTraces, numSamples);

  if (cipher === "aes128") {
    if (targetByte !== -1 && (targetByte < 0 || targetByte > 15)) {
      throw new Error(`AES-128 targetByte must be -1 (all) or 0..15 (got ${targetByte})`);
    }
    const byteIndices = targetByte === -1 ? Array.from({ length: 16 }, (_, i) => i) : [targetByte];
    const results = [];
    const recoveredBytes = new Uint8Array(byteIndices.length);

    for (let idx = 0; idx < byteIndices.length; idx++) {
      const b = byteIndices[idx];
      const inBytes = new Uint8Array(numTraces);
      for (let i = 0; i < numTraces; i++) inBytes[i] = plaintexts[i][b];
      const res = dpaAttackSingleByte({
        inputBytes: inBytes,
        sbox: AES_SBOX,
        selection,
        targetBit,
        preproc,
        numTraces,
        numSamples,
      });
      recoveredBytes[idx] = res.recoveredByte;
      results.push({ byteIndex: b, ...res });
    }

    return {
      algorithm: "DPA",
      cipher: "aes128",
      selection,
      targetBit: selection === "lsb" ? 0 : (selection === "msb" ? 7 : targetBit),
      format,
      numTraces,
      numSamples,
      targetByte,
      recoveredKeyHex: bytesToHex(recoveredBytes),
      bytes: results,
    };
  }

  if (cipher === "sm4") {
    if (targetByte !== -1 && (targetByte < 0 || targetByte > 3)) {
      throw new Error(`SM4 round-0 targetByte must be -1 (all 4 bytes of rk0) or 0..3 (got ${targetByte})`);
    }
    const byteIndices = targetByte === -1 ? [0, 1, 2, 3] : [targetByte];
    const results = [];
    const recoveredBytes = new Uint8Array(byteIndices.length);

    for (let idx = 0; idx < byteIndices.length; idx++) {
      const b = byteIndices[idx];
      const inBytes = new Uint8Array(numTraces);
      for (let i = 0; i < numTraces; i++) {
        const pt = plaintexts[i];
        inBytes[i] = pt[4 + b] ^ pt[8 + b] ^ pt[12 + b];
      }
      const res = dpaAttackSingleByte({
        inputBytes: inBytes,
        sbox: SM4_SBOX,
        selection,
        targetBit,
        preproc,
        numTraces,
        numSamples,
      });
      recoveredBytes[idx] = res.recoveredByte;
      results.push({ byteIndex: b, round: 0, ...res });
    }

    return {
      algorithm: "DPA",
      cipher: "sm4",
      selection,
      targetBit: selection === "lsb" ? 0 : (selection === "msb" ? 7 : targetBit),
      format,
      numTraces,
      numSamples,
      targetByte,
      recoveredKeyHex: bytesToHex(recoveredBytes),
      recoveredRk0Hex: targetByte === -1 ? bytesToHex(recoveredBytes) : null,
      bytes: results,
    };
  }

  // cipher === "sm4_full": 4-round sequential recovery + master key inversion
  const stateWords = Array.from({ length: numTraces }, (_, i) => {
    const pt = plaintexts[i];
    const w = new Uint32Array(8);
    w[0] = readU32BE(pt, 0);
    w[1] = readU32BE(pt, 4);
    w[2] = readU32BE(pt, 8);
    w[3] = readU32BE(pt, 12);
    return w;
  });

  const recoveredRk = new Uint32Array(4);
  const allByteResults = [];

  for (let r = 0; r < 4; r++) {
    const rkBytes = new Uint8Array(4);
    for (let b = 0; b < 4; b++) {
      const shift = 24 - b * 8;
      const inBytes = new Uint8Array(numTraces);
      for (let i = 0; i < numTraces; i++) {
        const sw = stateWords[i];
        const mWord = (sw[r + 1] ^ sw[r + 2] ^ sw[r + 3]) >>> 0;
        inBytes[i] = (mWord >>> shift) & 0xff;
      }
      const res = dpaAttackSingleByte({
        inputBytes: inBytes,
        sbox: SM4_SBOX,
        selection,
        targetBit,
        preproc,
        numTraces,
        numSamples,
      });
      rkBytes[b] = res.recoveredByte;
      allByteResults.push({ round: r, byteIndex: b, ...res });
    }
    recoveredRk[r] = readU32BE(rkBytes, 0);
    for (let i = 0; i < numTraces; i++) {
      const sw = stateWords[i];
      sw[r + 4] = (sw[r] ^ sm4T((sw[r + 1] ^ sw[r + 2] ^ sw[r + 3] ^ recoveredRk[r]) >>> 0)) >>> 0;
    }
  }

  const mkBytes = sm4InvertMasterKey(recoveredRk[0], recoveredRk[1], recoveredRk[2], recoveredRk[3]);
  return {
    algorithm: "DPA",
    cipher: "sm4_full",
    selection,
    targetBit: selection === "lsb" ? 0 : (selection === "msb" ? 7 : targetBit),
    format,
    numTraces,
    numSamples,
    targetByte: -1,
    recoveredKeyHex: bytesToHex(mkBytes),
    recoveredRoundKeysHex: Array.from(recoveredRk, (rk) => u32ToHex(rk)),
    bytes: allByteResults,
  };
}

// ============================================================================
// 9. Core Algorithm 3: TVLA (Welch's t-test — Goodwill et al. NIST 2011)
// ============================================================================

/**
 * Pure programmatic TVLA entry point (1st-order & 2nd-order central-moment Welch's t-test).
 */
export function runTvlaAnalysis(dataset, opts = {}) {
  const threshold = opts.threshold === undefined || opts.threshold === ""
    ? SCA_LIMITS.DEFAULT_TVLA_THRESHOLD
    : Number(opts.threshold);
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 100) {
    throw new Error(`TVLA threshold must be in (0, 100] (got ${threshold})`);
  }
  const order = Number(opts.order || 1);
  if (order !== 1 && order !== 2) {
    throw new Error(`TVLA order must be 1 or 2 (got ${opts.order})`);
  }

  const { fixed, random, nFixed, nRandom, numSamples, format } = dataset;

  // Compute per-sample Welford mean & M2 for a trace matrix
  function groupMoments(mat, n, m, secondOrder) {
    const means = new Float64Array(m);
    const m2 = new Float64Array(m);
    for (let i = 0; i < n; i++) {
      const off = i * m;
      const inv = 1.0 / (i + 1);
      for (let t = 0; t < m; t++) {
        const x = mat[off + t];
        const d = x - means[t];
        const nm = means[t] + d * inv;
        means[t] = nm;
        m2[t] += d * (x - nm);
      }
    }
    if (!secondOrder) {
      const variances = new Float64Array(m);
      for (let t = 0; t < m; t++) variances[t] = m2[t] / (n - 1);
      return { means, variances };
    }
    // 2nd-order TVLA preprocessing (Schneider & Moradi CHES 2015): Y_{i,t} = (X_{i,t} - mu_t)^2
    const means2 = new Float64Array(m);
    const m2_2 = new Float64Array(m);
    for (let i = 0; i < n; i++) {
      const off = i * m;
      const inv = 1.0 / (i + 1);
      for (let t = 0; t < m; t++) {
        const diff = mat[off + t] - means[t];
        const y = diff * diff;
        const d = y - means2[t];
        const nm = means2[t] + d * inv;
        means2[t] = nm;
        m2_2[t] += d * (y - nm);
      }
    }
    const variances2 = new Float64Array(m);
    for (let t = 0; t < m; t++) variances2[t] = m2_2[t] / (n - 1);
    return { means: means2, variances: variances2 };
  }

  const momF = groupMoments(fixed, nFixed, numSamples, order === 2);
  const momR = groupMoments(random, nRandom, numSamples, order === 2);

  const tValues = new Float64Array(numSamples);
  const dfs = new Float64Array(numSamples);
  const pValues = new Float64Array(numSamples);
  const significantPois = [];

  let maxAbsT = -1;
  let peakSample = 0;
  let peakT = 0;
  let peakDf = 0;
  let peakP = 1;

  for (let t = 0; t < numSamples; t++) {
    const res = welchTwoSample(
      { n: nFixed, mean: momF.means[t], variance: momF.variances[t] },
      { n: nRandom, mean: momR.means[t], variance: momR.variances[t] }
    );
    tValues[t] = res.t;
    dfs[t] = res.df;
    pValues[t] = res.pValue;
    const absT = Math.abs(res.t);
    if (absT > maxAbsT) {
      maxAbsT = absT;
      peakSample = t;
      peakT = res.t;
      peakDf = res.df;
      peakP = res.pValue;
    }
    if (absT > threshold) {
      significantPois.push({
        sample: t,
        t: Number.isFinite(res.t) ? roundNum(res.t, 6) : res.t,
        absT: Number.isFinite(absT) ? roundNum(absT, 6) : absT,
        df: roundNum(res.df, 2),
        pValue: res.pValue,
        meanFixed: roundNum(momF.means[t], 6),
        meanRandom: roundNum(momR.means[t], 6),
      });
    }
  }

  significantPois.sort((a, b) => b.absT - a.absT || a.sample - b.sample);
  const leakageDetected = significantPois.length > 0;

  return {
    algorithm: "TVLA",
    order,
    threshold,
    format,
    nFixed,
    nRandom,
    numSamples,
    leakageDetected,
    verdict: leakageDetected ? "FAIL_LEAKAGE_DETECTED" : "PASS_NO_SIGNIFICANT_LEAKAGE",
    maxAbsT: Number.isFinite(maxAbsT) ? maxAbsT : Infinity,
    peakSample,
    peakT,
    peakDf,
    peakPValue: peakP,
    significantCount: significantPois.length,
    significantPois,
    tValues: Array.from(tValues, (v) => (Number.isFinite(v) ? roundNum(v, 5) : v)),
  };
}

// ============================================================================
// 10. Core Algorithm 4: Timing Side-Channel Statistical Analyzer
// ============================================================================

function computeGroupTimingSummary(name, values) {
  const stats = welfordStats(values);
  const sorted = Float64Array.from(values);
  sorted.sort();
  return {
    name,
    n: stats.n,
    mean: stats.mean,
    stddev: stats.stddev,
    variance: stats.variance,
    se: stats.stddev / Math.sqrt(stats.n),
    min: stats.min,
    max: stats.max,
    percentiles: {
      p10: sortedQuantile(sorted, 0.10),
      p25: sortedQuantile(sorted, 0.25),
      p50: sortedQuantile(sorted, 0.50),
      p75: sortedQuantile(sorted, 0.75),
      p90: sortedQuantile(sorted, 0.90),
      p95: sortedQuantile(sorted, 0.95),
      p99: sortedQuantile(sorted, 0.99),
    },
    sorted,
  };
}

function cropUpperTail(groups, cropPercent) {
  if (cropPercent <= 0) return { groups, cutoff: null, croppedCount: 0 };
  // Dudect-style pooled upper-tail cropping to suppress OS preemption spikes
  let total = 0;
  for (const g of groups) total += g.values.length;
  const pooled = new Float64Array(total);
  let pos = 0;
  for (const g of groups) {
    pooled.set(g.values, pos);
    pos += g.values.length;
  }
  pooled.sort();
  const cutoff = sortedQuantile(pooled, 1 - cropPercent / 100);
  let croppedCount = 0;
  const out = groups.map((g) => {
    const kept = [];
    for (let i = 0; i < g.values.length; i++) {
      if (g.values[i] <= cutoff) kept.push(g.values[i]);
      else croppedCount++;
    }
    if (kept.length < SCA_LIMITS.MIN_TIMING_PER_GROUP) {
      throw new Error(`After ${cropPercent}% upper-tail cropping, group "${g.name}" has < ${SCA_LIMITS.MIN_TIMING_PER_GROUP} samples`);
    }
    return { name: g.name, values: Float64Array.from(kept) };
  });
  return { groups: out, cutoff, croppedCount };
}

/**
 * Pure programmatic timing side-channel analyzer (Welch t-test + Mann-Whitney U + Percentiles).
 */
export function runTimingAnalysis(rawGroups, opts = {}) {
  const threshold = opts.threshold === undefined || opts.threshold === ""
    ? SCA_LIMITS.DEFAULT_TVLA_THRESHOLD
    : Number(opts.threshold);
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 100) {
    throw new Error(`Timing threshold must be in (0, 100] (got ${threshold})`);
  }
  const cropPercent = opts.cropPercent === undefined || opts.cropPercent === "" ? 0 : Number(opts.cropPercent);
  if (!Number.isFinite(cropPercent) || cropPercent < 0 || cropPercent > 20) {
    throw new Error(`cropPercent must be in [0, 20] (got ${cropPercent})`);
  }
  const unit = String(opts.unit || "ns");

  const { groups, cutoff, croppedCount } = cropUpperTail(rawGroups, cropPercent);
  const summaries = groups.map((g) => computeGroupTimingSummary(g.name, g.values));

  const comparisons = [];
  for (let i = 0; i < summaries.length; i++) {
    for (let j = i + 1; j < summaries.length; j++) {
      const a = summaries[i];
      const b = summaries[j];
      const welch = welchTwoSample(a, b);
      const mwu = mannWhitneyU(groups[i].values, groups[j].values);
      const pctDiffs = {
        p10: a.percentiles.p10 - b.percentiles.p10,
        p50: a.percentiles.p50 - b.percentiles.p50,
        p90: a.percentiles.p90 - b.percentiles.p90,
        p95: a.percentiles.p95 - b.percentiles.p95,
        p99: a.percentiles.p99 - b.percentiles.p99,
      };
      const maxStat = Math.max(Math.abs(welch.t), Math.abs(mwu.z));
      const leakDetected = Math.abs(welch.t) > threshold || Math.abs(mwu.z) > threshold;
      const status = leakDetected
        ? "SIGNIFICANT_TIMING_LEAK"
        : (maxStat > 2.5758 ? "MARGINAL_WARNING" : "NO_SIGNIFICANT_DIFFERENCE");

      comparisons.push({
        groupA: a.name,
        groupB: b.name,
        welch: {
          t: welch.t,
          absT: Math.abs(welch.t),
          df: welch.df,
          pValue: welch.pValue,
          meanDiff: welch.diff,
          se: welch.se,
        },
        mannWhitneyU: {
          u1: mwu.u1,
          u2: mwu.u2,
          uMin: mwu.uMin,
          z: mwu.z,
          absZ: Math.abs(mwu.z),
          pValue: mwu.pValue,
          rankBiserial: mwu.rankBiserial,
          tiedGroups: mwu.tiedGroups,
        },
        percentileDiffs: pctDiffs,
        leakDetected,
        status,
      });
    }
  }

  comparisons.sort((x, y) => {
    const sx = Math.max(x.welch.absT, x.mannWhitneyU.absZ);
    const sy = Math.max(y.welch.absT, y.mannWhitneyU.absZ);
    return sy - sx;
  });

  const anyLeak = comparisons.some((c) => c.leakDetected);
  const anyMarginal = comparisons.some((c) => c.status === "MARGINAL_WARNING");
  const verdict = anyLeak
    ? "FAIL_TIMING_LEAK_DETECTED"
    : (anyMarginal ? "WARN_MARGINAL_TIMING_DIFF" : "PASS_NO_SIGNIFICANT_TIMING_LEAK");

  return {
    algorithm: "TIMING_SCA",
    unit,
    threshold,
    cropPercent,
    cropCutoff: cutoff,
    croppedCount,
    groupCount: summaries.length,
    leakDetected: anyLeak,
    verdict,
    groups: summaries.map((s) => ({
      name: s.name,
      n: s.n,
      mean: s.mean,
      stddev: s.stddev,
      min: s.min,
      max: s.max,
      percentiles: s.percentiles,
    })),
    comparisons,
    primary: comparisons[0],
  };
}

// ============================================================================
// 11. Report Formatters & Registered Operations
// ============================================================================

function roundNum(x, digits = 6) {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

function fmtNum(x, digits = 4) {
  if (x === Infinity) return "+Inf";
  if (x === -Infinity) return "-Inf";
  if (!Number.isFinite(x)) return "NaN";
  return x.toFixed(digits);
}

function fmtPValue(p) {
  if (!Number.isFinite(p)) return "NaN";
  if (p === 0) return "< 1e-300";
  if (p < 1e-4) return p.toExponential(3);
  return p.toFixed(6);
}

function formatCpaReport(result, synthTruth = null) {
  const lines = [];
  lines.push("=== Correlation Power Analysis (CPA · Brier et al. CHES 2004) ===");
  lines.push(
    `Cipher: ${result.cipher.toUpperCase()} | Model: ${result.model.toUpperCase()} | Polarity: ${result.polarity} | Format: ${result.format}`
  );
  lines.push(`Traces: ${result.numTraces} | Samples/Trace: ${result.numSamples}`);
  if (result.cipher === "sm4") {
    lines.push(`Recovered SM4 Round-Key 0 (rk0): ${result.recoveredKeyHex}`);
  } else if (result.cipher === "sm4_full") {
    lines.push(`Recovered SM4 Master Key (16B):  ${result.recoveredKeyHex}`);
    lines.push(`Recovered Round Keys rk0..rk3:   ${result.recoveredRoundKeysHex.join(" ")}`);
  } else {
    lines.push(`Recovered AES-128 Key:           ${result.recoveredKeyHex}`);
  }
  if (synthTruth) {
    const expected = result.cipher === "sm4" ? synthTruth.rk0Hex : synthTruth.keyHex;
    const match = result.targetByte === -1 && result.recoveredKeyHex === expected;
    lines.push(
      `Synthetic Ground Truth:          ${expected} (${match ? "MATCH 100%" : "PARTIAL/TARGETED"}, seed=${synthTruth.seed}, sigma=${synthTruth.noiseSigma})`
    );
  }
  lines.push("");
  lines.push("Idx  | Key  | Best r     | POI  | SNR(POI) | Fisher-z | Top-5 Candidates (hex:r@poi)");
  lines.push("-----+------+------------+------+----------+----------+-----------------------------------------------------");
  for (const b of result.bytes) {
    const idxLabel = b.round !== undefined ? `R${b.round}B${b.byteIndex}` : `B${String(b.byteIndex).padStart(2, "0")}`;
    const topStr = b.top5.map((c) => `${c.keyHex}:${fmtNum(c.r, 3)}@${c.poi}`).join(", ");
    lines.push(
      `${idxLabel.padEnd(4)} | 0x${b.recoveredHex} | ${fmtNum(b.r, 6).padStart(10)} | ${String(b.poi).padStart(4)} | ${fmtNum(b.snr, 3).padStart(8)} | ${fmtNum(b.fisherZ, 2).padStart(8)} | ${topStr}`
    );
  }
  return lines.join("\n");
}

function formatDpaReport(result, synthTruth = null) {
  const lines = [];
  lines.push("=== Differential Power Analysis (DPA · Kocher et al. CRYPTO 1999) ===");
  lines.push(
    `Cipher: ${result.cipher.toUpperCase()} | Selection: ${result.selection} (bit=${result.targetBit}) | Format: ${result.format}`
  );
  lines.push(`Traces: ${result.numTraces} | Samples/Trace: ${result.numSamples}`);
  if (result.cipher === "sm4") {
    lines.push(`Recovered SM4 Round-Key 0 (rk0): ${result.recoveredKeyHex}`);
  } else if (result.cipher === "sm4_full") {
    lines.push(`Recovered SM4 Master Key (16B):  ${result.recoveredKeyHex}`);
    lines.push(`Recovered Round Keys rk0..rk3:   ${result.recoveredRoundKeysHex.join(" ")}`);
  } else {
    lines.push(`Recovered AES-128 Key:           ${result.recoveredKeyHex}`);
  }
  if (synthTruth) {
    const expected = result.cipher === "sm4" ? synthTruth.rk0Hex : synthTruth.keyHex;
    const match = result.targetByte === -1 && result.recoveredKeyHex === expected;
    lines.push(
      `Synthetic Ground Truth:          ${expected} (${match ? "MATCH 100%" : "PARTIAL/TARGETED"}, seed=${synthTruth.seed}, sigma=${synthTruth.noiseSigma})`
    );
  }
  lines.push("");
  lines.push("Idx  | Key  | Peak DoM   | POI  | n1/n0     | Top-5 Candidates (hex:dom@poi)");
  lines.push("-----+------+------------+------+-----------+----------------------------------------------------");
  for (const b of result.bytes) {
    const idxLabel = b.round !== undefined ? `R${b.round}B${b.byteIndex}` : `B${String(b.byteIndex).padStart(2, "0")}`;
    const topStr = b.top5.map((c) => `${c.keyHex}:${fmtNum(c.dom, 3)}@${c.poi}`).join(", ");
    lines.push(
      `${idxLabel.padEnd(4)} | 0x${b.recoveredHex} | ${fmtNum(b.dom, 6).padStart(10)} | ${String(b.poi).padStart(4)} | ${`${b.n1}/${b.n0}`.padStart(9)} | ${topStr}`
    );
  }
  return lines.join("\n");
}

function formatTvlaReport(result, synthMeta = null) {
  const lines = [];
  lines.push("=== TVLA Welch t-test Leakage Assessment (Goodwill et al. NIST 2011) ===");
  lines.push(
    `Order: ${result.order} | Threshold: |t| > ${result.threshold} | Format: ${result.format}`
  );
  lines.push(`Fixed Traces: ${result.nFixed} | Random Traces: ${result.nRandom} | Samples/Trace: ${result.numSamples}`);
  lines.push(`Verdict: ${result.verdict}`);
  lines.push(
    `Peak |t|: ${fmtNum(result.maxAbsT, 4)} (t = ${fmtNum(result.peakT, 4)}) at sample #${result.peakSample} | df = ${fmtNum(result.peakDf, 2)} | p = ${fmtPValue(result.peakPValue)}`
  );
  lines.push(`Significant POIs (|t| > ${result.threshold}): ${result.significantCount} / ${result.numSamples}`);
  if (synthMeta) {
    lines.push(`Synthetic Mode: ${synthMeta.scenario} (seed=${synthMeta.seed}, injectedPOIs=[${synthMeta.leakPois.join(", ")}])`);
  }
  if (result.significantPois.length > 0) {
    lines.push("");
    lines.push("Sample | Welch t    | |t|      | Welch df | Two-sided p   | Mean(Fixed) | Mean(Random)");
    lines.push("-------+------------+----------+----------+---------------+-------------+-------------");
    for (const p of result.significantPois.slice(0, 20)) {
      lines.push(
        `${String(p.sample).padStart(6)} | ${fmtNum(p.t, 4).padStart(10)} | ${fmtNum(p.absT, 4).padStart(8)} | ${fmtNum(p.df, 1).padStart(8)} | ${fmtPValue(p.pValue).padStart(13)} | ${fmtNum(p.meanFixed, 4).padStart(11)} | ${fmtNum(p.meanRandom, 4).padStart(11)}`
      );
    }
    if (result.significantPois.length > 20) {
      lines.push(`... (${result.significantPois.length - 20} additional significant POIs omitted)`);
    }
  } else {
    lines.push("");
    lines.push(`All ${result.numSamples} sample points remained within |t| <= ${result.threshold}.`);
  }
  return lines.join("\n");
}

function formatTimingReport(result, synthMeta = null) {
  const lines = [];
  lines.push("=== Timing Side-Channel Statistical Analysis (Welch t / Mann-Whitney U / Percentiles) ===");
  lines.push(
    `Unit: ${result.unit} | Threshold: |t|,|z| > ${result.threshold} | Upper-Tail Crop: ${result.cropPercent}%${result.croppedCount ? ` (removed ${result.croppedCount}, cutoff=${fmtNum(result.cropCutoff, 2)})` : ""}`
  );
  lines.push(`Verdict: ${result.verdict}`);
  if (synthMeta) {
    lines.push(`Synthetic Mode: ${synthMeta.scenario} (seed=${synthMeta.seed})`);
  }
  lines.push("");
  lines.push(`Group Profiles (${result.unit}):`);
  lines.push("Group             |      n |       Mean |     StdDev |        p10 |        p50 |        p90 |        p95 |        p99");
  lines.push("------------------+--------+------------+------------+------------+------------+------------+------------+-----------");
  for (const g of result.groups) {
    const p = g.percentiles;
    lines.push(
      `${g.name.slice(0, 17).padEnd(17)} | ${String(g.n).padStart(6)} | ${fmtNum(g.mean, 2).padStart(10)} | ${fmtNum(g.stddev, 2).padStart(10)} | ${fmtNum(p.p10, 2).padStart(10)} | ${fmtNum(p.p50, 2).padStart(10)} | ${fmtNum(p.p90, 2).padStart(10)} | ${fmtNum(p.p95, 2).padStart(10)} | ${fmtNum(p.p99, 2).padStart(9)}`
    );
  }
  lines.push("");
  lines.push("Pairwise Statistical Tests:");
  for (const c of result.comparisons) {
    lines.push(`- ${c.groupA} vs ${c.groupB}  [${c.status}]`);
    lines.push(
      `  Welch t-test:    t = ${fmtNum(c.welch.t, 4)}, df = ${fmtNum(c.welch.df, 2)}, p = ${fmtPValue(c.welch.pValue)}, meanDiff = ${fmtNum(c.welch.meanDiff, 3)} ${result.unit}`
    );
    lines.push(
      `  Mann-Whitney U:  U = ${fmtNum(c.mannWhitneyU.uMin, 1)} (U1=${fmtNum(c.mannWhitneyU.u1, 1)}), z = ${fmtNum(c.mannWhitneyU.z, 4)}, p = ${fmtPValue(c.mannWhitneyU.pValue)}, rankBiserial = ${fmtNum(c.mannWhitneyU.rankBiserial, 4)}`
    );
    const d = c.percentileDiffs;
    lines.push(
      `  Percentile Δ(A-B): p10=${fmtNum(d.p10, 2)}, p50=${fmtNum(d.p50, 2)}, p90=${fmtNum(d.p90, 2)}, p95=${fmtNum(d.p95, 2)}, p99=${fmtNum(d.p99, 2)} ${result.unit}`
    );
  }
  return lines.join("\n");
}

// ============================================================================
// 12. Op Entry Handlers
// ============================================================================

export function scaCpaRun(input, params = {}) {
  const cipher = String(params.cipher || "aes128").toLowerCase();
  const model = String(params.model || "hw").toLowerCase();
  const inputMode = String(params.inputMode || "parse").toLowerCase();
  const polarity = String(params.polarity || "abs").toLowerCase();
  const outputFormat = String(params.outputFormat || "report").toLowerCase();
  const targetByte = params.targetByte === undefined || params.targetByte === "" ? -1 : Number(params.targetByte);

  let dataset;
  let synthTruth = null;

  if (inputMode === "synthetic") {
    const trimmedKey = typeof input === "string" && /^[0-9a-fA-F]{32}$/.test(input.trim()) ? input.trim() : null;
    dataset = generateSyntheticPowerTraces({
      cipher,
      keyHex: trimmedKey,
      numTraces: params.synthTraces ?? 120,
      noiseSigma: params.synthNoise ?? 1.2,
      model,
      seed: params.synthSeed ?? 20260401,
    });
    synthTruth = {
      keyHex: dataset.keyHex,
      rk0Hex: dataset.rk0Hex,
      roundKeysHex: dataset.roundKeysHex,
      seed: dataset.seed,
      noiseSigma: dataset.noiseSigma,
      pois: dataset.pois,
    };
  } else {
    dataset = parsePowerTraceDataset(input, { expectedPtBytes: 16 });
  }

  const result = runCpaAnalysis(dataset, { cipher, model, polarity, targetByte });
  if (outputFormat === "json") {
    return JSON.stringify(synthTruth ? { ...result, syntheticGroundTruth: synthTruth } : result, null, 2);
  }
  return formatCpaReport(result, synthTruth);
}

export function scaDpaRun(input, params = {}) {
  const cipher = String(params.cipher || "aes128").toLowerCase();
  const selection = String(params.selection || "lsb").toLowerCase();
  const targetBit = params.targetBit === undefined || params.targetBit === "" ? 0 : Number(params.targetBit);
  const inputMode = String(params.inputMode || "parse").toLowerCase();
  const outputFormat = String(params.outputFormat || "report").toLowerCase();
  const targetByte = params.targetByte === undefined || params.targetByte === "" ? -1 : Number(params.targetByte);

  let dataset;
  let synthTruth = null;

  if (inputMode === "synthetic") {
    const trimmedKey = typeof input === "string" && /^[0-9a-fA-F]{32}$/.test(input.trim()) ? input.trim() : null;
    dataset = generateSyntheticPowerTraces({
      cipher,
      keyHex: trimmedKey,
      numTraces: params.synthTraces ?? 800,
      noiseSigma: params.synthNoise ?? 1.0,
      model: "hw",
      seed: params.synthSeed ?? 20260402,
    });
    synthTruth = {
      keyHex: dataset.keyHex,
      rk0Hex: dataset.rk0Hex,
      roundKeysHex: dataset.roundKeysHex,
      seed: dataset.seed,
      noiseSigma: dataset.noiseSigma,
      pois: dataset.pois,
    };
  } else {
    dataset = parsePowerTraceDataset(input, { expectedPtBytes: 16 });
  }

  const result = runDpaAnalysis(dataset, { cipher, selection, targetBit, targetByte });
  if (outputFormat === "json") {
    return JSON.stringify(synthTruth ? { ...result, syntheticGroundTruth: synthTruth } : result, null, 2);
  }
  return formatDpaReport(result, synthTruth);
}

export function scaTvlaRun(input, params = {}) {
  const inputMode = String(params.inputMode || "parse").toLowerCase();
  const order = Number(params.order || 1);
  const threshold = params.threshold === undefined || params.threshold === ""
    ? SCA_LIMITS.DEFAULT_TVLA_THRESHOLD
    : Number(params.threshold);
  const outputFormat = String(params.outputFormat || "report").toLowerCase();

  let dataset;
  let synthMeta = null;
  if (inputMode === "synthetic_leaky" || inputMode === "synthetic_clean") {
    const leaky = inputMode === "synthetic_leaky";
    const seed = params.synthSeed ?? 20260403;
    dataset = generateSyntheticTvlaTraces({
      leaky,
      order,
      numTracesPerGroup: params.synthTraces ?? 200,
      seed,
    });
    synthMeta = { scenario: inputMode, seed: Number(seed) >>> 0, leakPois: dataset.leakPois };
  } else {
    dataset = parseTvlaDataset(input);
  }

  const result = runTvlaAnalysis(dataset, { order, threshold });
  if (outputFormat === "json") {
    return JSON.stringify(synthMeta ? { ...result, syntheticMeta: synthMeta } : result, null, 2);
  }
  return formatTvlaReport(result, synthMeta);
}

export function scaTimingTestRun(input, params = {}) {
  const inputMode = String(params.inputMode || "parse").toLowerCase();
  const threshold = params.threshold === undefined || params.threshold === ""
    ? SCA_LIMITS.DEFAULT_TVLA_THRESHOLD
    : Number(params.threshold);
  const cropPercent = params.cropPercent === undefined || params.cropPercent === "" ? 0 : Number(params.cropPercent);
  const unit = String(params.unit || "ns");
  const outputFormat = String(params.outputFormat || "report").toLowerCase();

  let groups;
  let synthMeta = null;
  if (inputMode === "synthetic_leaky" || inputMode === "synthetic_clean") {
    const leaky = inputMode === "synthetic_leaky";
    const seed = params.synthSeed ?? 20260404;
    groups = generateSyntheticTimingSamples({
      leaky,
      numSamplesPerGroup: params.synthSamples ?? 300,
      seed,
    });
    synthMeta = { scenario: inputMode, seed: Number(seed) >>> 0 };
  } else {
    groups = parseTimingDataset(input);
  }

  const result = runTimingAnalysis(groups, { threshold, cropPercent, unit });
  if (outputFormat === "json") {
    return JSON.stringify(synthMeta ? { ...result, syntheticMeta: synthMeta } : result, null, 2);
  }
  return formatTimingReport(result, synthMeta);
}

// ============================================================================
// 13. Declarative Registry Registration (metadataVersion: 1)
// ============================================================================

const SCA_TAGS = ["domain:cryptography", "domain:cryptanalysis", "purpose:cryptanalysis", "math:statistics", "data:structured"];

register({
  id: "scaCpa",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: [...SCA_TAGS],
  cat: "crypto",
  name: "相关功耗分析 (CPA)",
  desc: "离线侧信道相关功耗分析（Brier et al. CHES 2004）：支持 HW/HD 泄漏模型、Welford 稳定 Pearson 相关系数、AES-128 与 SM4 首轮/四轮密钥恢复、Top-5 排名与 POI 信噪比（CSV/JSON/Hex-Float 及确定性合成演示）",
  params: [
    {
      key: "cipher",
      label: "目标密码",
      labelKey: "op.scaCpa.param.cipher",
      type: "select",
      control: "segmented",
      default: "aes128",
      options: [
        { value: "aes128", label: "AES-128 首轮 (16B)", labelKey: "op.scaCpa.param.cipher.aes128" },
        { value: "sm4", label: "SM4 首轮 τ (rk0 4B)", labelKey: "op.scaCpa.param.cipher.sm4" },
        { value: "sm4_full", label: "SM4 四轮主密钥 (16B)", labelKey: "op.scaCpa.param.cipher.sm4_full" },
      ],
    },
    {
      key: "model",
      label: "泄漏模型",
      labelKey: "op.scaCpa.param.model",
      type: "select",
      control: "segmented",
      default: "hw",
      options: [
        { value: "hw", label: "汉明重量 HW", labelKey: "op.scaCpa.param.model.hw" },
        { value: "hd", label: "汉明距离 HD(S(u),u)", labelKey: "op.scaCpa.param.model.hd" },
        { value: "hd_pt", label: "明文距离 HD(S(u),pt)", labelKey: "op.scaCpa.param.model.hd_pt" },
      ],
    },
    {
      key: "inputMode",
      label: "输入模式",
      labelKey: "op.scaCpa.param.inputMode",
      type: "select",
      control: "segmented",
      default: "parse",
      options: [
        { value: "parse", label: "解析离线波形", labelKey: "op.scaCpa.param.inputMode.parse" },
        { value: "synthetic", label: "确定性合成演示", labelKey: "op.scaCpa.param.inputMode.synthetic" },
      ],
    },
    {
      key: "polarity",
      label: "相关性极性",
      labelKey: "op.scaCpa.param.polarity",
      type: "select",
      control: "segmented",
      default: "abs",
      options: [
        { value: "abs", label: "绝对值 |r|", labelKey: "op.scaCpa.param.polarity.abs" },
        { value: "pos", label: "正相关 +r", labelKey: "op.scaCpa.param.polarity.pos" },
        { value: "neg", label: "负相关 -r", labelKey: "op.scaCpa.param.polarity.neg" },
      ],
    },
    {
      key: "targetByte",
      label: "目标字节 (-1=全部)",
      labelKey: "op.scaCpa.param.targetByte",
      type: "number",
      default: -1,
      placeholder: "-1=全部字节，或 0..15 / 0..3",
    },
    {
      key: "synthTraces",
      label: "合成波形数",
      labelKey: "op.scaCpa.param.synthTraces",
      type: "number",
      default: 120,
      placeholder: "16..2000",
    },
    {
      key: "synthNoise",
      label: "合成噪声 σ",
      labelKey: "op.scaCpa.param.synthNoise",
      type: "number",
      default: 1.2,
      placeholder: "0..10",
    },
    {
      key: "synthSeed",
      label: "合成种子",
      labelKey: "op.scaCpa.param.synthSeed",
      type: "number",
      default: 20260401,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.scaCpa.param.outputFormat",
      type: "select",
      control: "segmented",
      default: "report",
      options: [
        { value: "report", label: "文本报告", labelKey: "op.scaCpa.param.outputFormat.report" },
        { value: "json", label: "JSON", labelKey: "op.scaCpa.param.outputFormat.json" },
      ],
    },
  ],
  run: scaCpaRun,
});

register({
  id: "scaDpa",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: [...SCA_TAGS],
  cat: "crypto",
  name: "差分功耗分析 (DPA)",
  desc: "离线侧信道差分功耗分析（Kocher et al. CRYPTO 1999）：支持单比特（LSB/MSB/bit-k）与多比特（HW 阈值/全比特聚合）差分均值恢复 AES-128 与 SM4 S-box 密钥字节",
  params: [
    {
      key: "cipher",
      label: "目标密码",
      labelKey: "op.scaDpa.param.cipher",
      type: "select",
      control: "segmented",
      default: "aes128",
      options: [
        { value: "aes128", label: "AES-128 首轮 (16B)", labelKey: "op.scaDpa.param.cipher.aes128" },
        { value: "sm4", label: "SM4 首轮 τ (rk0 4B)", labelKey: "op.scaDpa.param.cipher.sm4" },
        { value: "sm4_full", label: "SM4 四轮主密钥 (16B)", labelKey: "op.scaDpa.param.cipher.sm4_full" },
      ],
    },
    {
      key: "selection",
      label: "选择函数",
      labelKey: "op.scaDpa.param.selection",
      type: "select",
      control: "segmented",
      default: "lsb",
      options: [
        { value: "lsb", label: "LSB (bit 0)", labelKey: "op.scaDpa.param.selection.lsb" },
        { value: "msb", label: "MSB (bit 7)", labelKey: "op.scaDpa.param.selection.msb" },
        { value: "bit", label: "指定 bit-k", labelKey: "op.scaDpa.param.selection.bit" },
        { value: "multibit_hw", label: "多比特 HW", labelKey: "op.scaDpa.param.selection.multibit_hw" },
        { value: "multibit_sum", label: "多比特聚合", labelKey: "op.scaDpa.param.selection.multibit_sum" },
      ],
    },
    {
      key: "targetBit",
      label: "目标比特 (0..7)",
      labelKey: "op.scaDpa.param.targetBit",
      type: "number",
      default: 0,
      placeholder: "0..7（bit 模式生效）",
    },
    {
      key: "inputMode",
      label: "输入模式",
      labelKey: "op.scaDpa.param.inputMode",
      type: "select",
      control: "segmented",
      default: "parse",
      options: [
        { value: "parse", label: "解析离线波形", labelKey: "op.scaDpa.param.inputMode.parse" },
        { value: "synthetic", label: "确定性合成演示", labelKey: "op.scaDpa.param.inputMode.synthetic" },
      ],
    },
    {
      key: "targetByte",
      label: "目标字节 (-1=全部)",
      labelKey: "op.scaDpa.param.targetByte",
      type: "number",
      default: -1,
      placeholder: "-1=全部字节，或 0..15 / 0..3",
    },
    {
      key: "synthTraces",
      label: "合成波形数",
      labelKey: "op.scaDpa.param.synthTraces",
      type: "number",
      default: 800,
      placeholder: "16..2000",
    },
    {
      key: "synthNoise",
      label: "合成噪声 σ",
      labelKey: "op.scaDpa.param.synthNoise",
      type: "number",
      default: 1.0,
      placeholder: "0..10",
    },
    {
      key: "synthSeed",
      label: "合成种子",
      labelKey: "op.scaDpa.param.synthSeed",
      type: "number",
      default: 20260402,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.scaDpa.param.outputFormat",
      type: "select",
      control: "segmented",
      default: "report",
      options: [
        { value: "report", label: "文本报告", labelKey: "op.scaDpa.param.outputFormat.report" },
        { value: "json", label: "JSON", labelKey: "op.scaDpa.param.outputFormat.json" },
      ],
    },
  ],
  run: scaDpaRun,
});

register({
  id: "scaTvla",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: [...SCA_TAGS],
  cat: "crypto",
  name: "TVLA 泄漏评估 (Welch t-test)",
  desc: "非特定固定-vs-随机测试向量泄漏评估（Goodwill et al. NIST 2011 / ISO 17825）：Welford 数值稳定方差 + 逐点 Welch t 检验与自由度，标记 |t| > 4.5 显著泄漏点（支持一阶与二阶中心矩）",
  params: [
    {
      key: "inputMode",
      label: "输入模式",
      labelKey: "op.scaTvla.param.inputMode",
      type: "select",
      control: "segmented",
      default: "parse",
      options: [
        { value: "parse", label: "解析离线波形", labelKey: "op.scaTvla.param.inputMode.parse" },
        { value: "synthetic_leaky", label: "合成有泄漏演示", labelKey: "op.scaTvla.param.inputMode.synthetic_leaky" },
        { value: "synthetic_clean", label: "合成无泄漏对照", labelKey: "op.scaTvla.param.inputMode.synthetic_clean" },
      ],
    },
    {
      key: "order",
      label: "检验阶数",
      labelKey: "op.scaTvla.param.order",
      type: "select",
      control: "segmented",
      default: "1",
      options: [
        { value: "1", label: "一阶 TVLA", labelKey: "op.scaTvla.param.order.1" },
        { value: "2", label: "二阶中心矩 TVLA", labelKey: "op.scaTvla.param.order.2" },
      ],
    },
    {
      key: "threshold",
      label: "显著阈值 |t|",
      labelKey: "op.scaTvla.param.threshold",
      type: "number",
      default: 4.5,
      placeholder: "NIST 标准 4.5",
    },
    {
      key: "synthTraces",
      label: "每组合成条数",
      labelKey: "op.scaTvla.param.synthTraces",
      type: "number",
      default: 200,
      placeholder: "16..2000",
    },
    {
      key: "synthSeed",
      label: "合成种子",
      labelKey: "op.scaTvla.param.synthSeed",
      type: "number",
      default: 20260403,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.scaTvla.param.outputFormat",
      type: "select",
      control: "segmented",
      default: "report",
      options: [
        { value: "report", label: "文本报告", labelKey: "op.scaTvla.param.outputFormat.report" },
        { value: "json", label: "JSON", labelKey: "op.scaTvla.param.outputFormat.json" },
      ],
    },
  ],
  run: scaTvlaRun,
});

register({
  id: "scaTimingTest",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: [...SCA_TAGS],
  cat: "crypto",
  name: "时序侧信道统计分析",
  desc: "离线恒定时间与时序侧信道统计检测（dudect / KyberSlash / Marvin / EUCLEAK 方法论）：对纳秒或 CPU 周期样本执行 Welch t-test、非参数 Mann-Whitney U（含并列秩修正）及 p10/p50/p90/p95/p99 分位数对比",
  params: [
    {
      key: "inputMode",
      label: "输入模式",
      labelKey: "op.scaTimingTest.param.inputMode",
      type: "select",
      control: "segmented",
      default: "parse",
      options: [
        { value: "parse", label: "解析耗时样本", labelKey: "op.scaTimingTest.param.inputMode.parse" },
        { value: "synthetic_leaky", label: "合成存在时序差", labelKey: "op.scaTimingTest.param.inputMode.synthetic_leaky" },
        { value: "synthetic_clean", label: "合成恒定时间", labelKey: "op.scaTimingTest.param.inputMode.synthetic_clean" },
      ],
    },
    {
      key: "threshold",
      label: "显著阈值 |t|/|z|",
      labelKey: "op.scaTimingTest.param.threshold",
      type: "number",
      default: 4.5,
      placeholder: "默认 4.5",
    },
    {
      key: "cropPercent",
      label: "上尾裁剪 %",
      labelKey: "op.scaTimingTest.param.cropPercent",
      type: "number",
      default: 0,
      placeholder: "0=不裁剪，0..20",
    },
    {
      key: "unit",
      label: "时间单位",
      labelKey: "op.scaTimingTest.param.unit",
      type: "select",
      control: "segmented",
      default: "ns",
      options: [
        { value: "ns", label: "纳秒 (ns)", labelKey: "op.scaTimingTest.param.unit.ns" },
        { value: "us", label: "微秒 (μs)", labelKey: "op.scaTimingTest.param.unit.us" },
        { value: "cycles", label: "CPU 周期", labelKey: "op.scaTimingTest.param.unit.cycles" },
      ],
    },
    {
      key: "synthSamples",
      label: "每组合成样本数",
      labelKey: "op.scaTimingTest.param.synthSamples",
      type: "number",
      default: 300,
      placeholder: "16..5000",
    },
    {
      key: "synthSeed",
      label: "合成种子",
      labelKey: "op.scaTimingTest.param.synthSeed",
      type: "number",
      default: 20260404,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.scaTimingTest.param.outputFormat",
      type: "select",
      control: "segmented",
      default: "report",
      options: [
        { value: "report", label: "文本报告", labelKey: "op.scaTimingTest.param.outputFormat.report" },
        { value: "json", label: "JSON", labelKey: "op.scaTimingTest.param.outputFormat.json" },
      ],
    },
  ],
  run: scaTimingTestRun,
});
