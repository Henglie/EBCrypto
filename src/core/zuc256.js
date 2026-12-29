/*
 * zuc256.js — 128-EEA3, 128-EIA3, ZUC-256 & ZUC-256-MAC.
 *
 * Authoritative standards:
 *   - 3GPP TS 35.221 / ETSI SAGE Document 1: 128-EEA3 (§4) & 128-EIA3 (§5)
 *   - 3GPP TS 35.222 / TS 35.223: ZUC-128 specification & implementor's test data
 *   - GB/T 33133.1-2016, GB/T 33133.2-2021 (GM/T 0001.2-2012), GB/T 33133.3-2021 (GM/T 0001.3-2012)
 *   - The ZUC-256 Stream Cipher (v1.1, 2018, The ZUC Design Team / CACR):
 *     256-bit key, 184-bit (23-byte) IV, 32+1 initialization rounds,
 *     stream cipher & MAC generation (32 / 64 / 128-bit tags with mode-specific 7-bit d constants).
 *
 * Pure local ES module: zero DOM/UI/i18n/network/random imports.
 * Bit strings follow MSB-first ordering; when bitLength is not byte-aligned,
 * unused low tail bits in the final byte must be zero on input and are zeroed on output.
 */
import { ZucState } from "./sm.js";
import { register } from "./registry.js";
import {
  hexToBytes,
  bytesToHex,
  b64ToBytes,
  bytesToB64,
  finishBytesDecode,
} from "./bytesIo.js";

// ============================================================
// ZUC-256 core tables (S0/S1 shared with ZUC-128; 7-bit d tables per ZUC-256 Spec v1.1)
// ============================================================
const S0 = new Uint8Array([
  0x3e,0x72,0x5b,0x47,0xca,0xe0,0x00,0x33,0x04,0xd1,0x54,0x98,0x09,0xb9,0x6d,0xcb,
  0x7b,0x1b,0xf9,0x32,0xaf,0x9d,0x6a,0xa5,0xb8,0x2d,0xfc,0x1d,0x08,0x53,0x03,0x90,
  0x4d,0x4e,0x84,0x99,0xe4,0xce,0xd9,0x91,0xdd,0xb6,0x85,0x48,0x8b,0x29,0x6e,0xac,
  0xcd,0xc1,0xf8,0x1e,0x73,0x43,0x69,0xc6,0xb5,0xbd,0xfd,0x39,0x63,0x20,0xd4,0x38,
  0x76,0x7d,0xb2,0xa7,0xcf,0xed,0x57,0xc5,0xf3,0x2c,0xbb,0x14,0x21,0x06,0x55,0x9b,
  0xe3,0xef,0x5e,0x31,0x4f,0x7f,0x5a,0xa4,0x0d,0x82,0x51,0x49,0x5f,0xba,0x58,0x1c,
  0x4a,0x16,0xd5,0x17,0xa8,0x92,0x24,0x1f,0x8c,0xff,0xd8,0xae,0x2e,0x01,0xd3,0xad,
  0x3b,0x4b,0xda,0x46,0xeb,0xc9,0xde,0x9a,0x8f,0x87,0xd7,0x3a,0x80,0x6f,0x2f,0xc8,
  0xb1,0xb4,0x37,0xf7,0x0a,0x22,0x13,0x28,0x7c,0xcc,0x3c,0x89,0xc7,0xc3,0x96,0x56,
  0x07,0xbf,0x7e,0xf0,0x0b,0x2b,0x97,0x52,0x35,0x41,0x79,0x61,0xa6,0x4c,0x10,0xfe,
  0xbc,0x26,0x95,0x88,0x8a,0xb0,0xa3,0xfb,0xc0,0x18,0x94,0xf2,0xe1,0xe5,0xe9,0x5d,
  0xd0,0xdc,0x11,0x66,0x64,0x5c,0xec,0x59,0x42,0x75,0x12,0xf5,0x74,0x9c,0xaa,0x23,
  0x0e,0x86,0xab,0xbe,0x2a,0x02,0xe7,0x67,0xe6,0x44,0xa2,0x6c,0xc2,0x93,0x9f,0xf1,
  0xf6,0xfa,0x36,0xd2,0x50,0x68,0x9e,0x62,0x71,0x15,0x3d,0xd6,0x40,0xc4,0xe2,0x0f,
  0x8e,0x83,0x77,0x6b,0x25,0x05,0x3f,0x0c,0x30,0xea,0x70,0xb7,0xa1,0xe8,0xa9,0x65,
  0x8d,0x27,0x1a,0xdb,0x81,0xb3,0xa0,0xf4,0x45,0x7a,0x19,0xdf,0xee,0x78,0x34,0x60,
]);

const S1 = new Uint8Array([
  0x55,0xc2,0x63,0x71,0x3b,0xc8,0x47,0x86,0x9f,0x3c,0xda,0x5b,0x29,0xaa,0xfd,0x77,
  0x8c,0xc5,0x94,0x0c,0xa6,0x1a,0x13,0x00,0xe3,0xa8,0x16,0x72,0x40,0xf9,0xf8,0x42,
  0x44,0x26,0x68,0x96,0x81,0xd9,0x45,0x3e,0x10,0x76,0xc6,0xa7,0x8b,0x39,0x43,0xe1,
  0x3a,0xb5,0x56,0x2a,0xc0,0x6d,0xb3,0x05,0x22,0x66,0xbf,0xdc,0x0b,0xfa,0x62,0x48,
  0xdd,0x20,0x11,0x06,0x36,0xc9,0xc1,0xcf,0xf6,0x27,0x52,0xbb,0x69,0xf5,0xd4,0x87,
  0x7f,0x84,0x4c,0xd2,0x9c,0x57,0xa4,0xbc,0x4f,0x9a,0xdf,0xfe,0xd6,0x8d,0x7a,0xeb,
  0x2b,0x53,0xd8,0x5c,0xa1,0x14,0x17,0xfb,0x23,0xd5,0x7d,0x30,0x67,0x73,0x08,0x09,
  0xee,0xb7,0x70,0x3f,0x61,0xb2,0x19,0x8e,0x4e,0xe5,0x4b,0x93,0x8f,0x5d,0xdb,0xa9,
  0xad,0xf1,0xae,0x2e,0xcb,0x0d,0xfc,0xf4,0x2d,0x46,0x6e,0x1d,0x97,0xe8,0xd1,0xe9,
  0x4d,0x37,0xa5,0x75,0x5e,0x83,0x9e,0xab,0x82,0x9d,0xb9,0x1c,0xe0,0xcd,0x49,0x89,
  0x01,0xb6,0xbd,0x58,0x24,0xa2,0x5f,0x38,0x78,0x99,0x15,0x90,0x50,0xb8,0x95,0xe4,
  0xd0,0x91,0xc7,0xce,0xed,0x0f,0xb4,0x6f,0xa0,0xcc,0xf0,0x02,0x4a,0x79,0xc3,0xde,
  0xa3,0xef,0xea,0x51,0xe6,0x6b,0x18,0xec,0x1b,0x2c,0x80,0xf7,0x74,0xe7,0xff,0x21,
  0x5a,0x6a,0x54,0x1e,0x41,0x31,0x92,0x35,0xc4,0x33,0x07,0x0a,0xba,0x7e,0x0e,0x34,
  0x88,0xb1,0x98,0x7c,0xf3,0x3d,0x60,0x6c,0x7b,0xca,0xd3,0x1f,0x32,0x65,0x04,0x28,
  0x64,0xbe,0x85,0x9b,0x2f,0x59,0x8a,0xd7,0xb0,0x25,0xac,0xaf,0x12,0x03,0xe2,0xf2,
]);

// ZUC-256 v1.1 7-bit constants d[0..15] for keystream (0) and MAC tags (32 / 64 / 128).
const ZUC256_D_STREAM = new Uint8Array([
  0x22, 0x2f, 0x24, 0x2a, 0x6d, 0x40, 0x40, 0x40,
  0x40, 0x40, 0x40, 0x40, 0x40, 0x52, 0x10, 0x30,
]);
const ZUC256_D_MAC32 = new Uint8Array([
  0x22, 0x2f, 0x25, 0x2a, 0x6d, 0x40, 0x40, 0x40,
  0x40, 0x40, 0x40, 0x40, 0x40, 0x52, 0x10, 0x30,
]);
const ZUC256_D_MAC64 = new Uint8Array([
  0x23, 0x2f, 0x24, 0x2a, 0x6d, 0x40, 0x40, 0x40,
  0x40, 0x40, 0x40, 0x40, 0x40, 0x52, 0x10, 0x30,
]);
const ZUC256_D_MAC128 = new Uint8Array([
  0x23, 0x2f, 0x25, 0x2a, 0x6d, 0x40, 0x40, 0x40,
  0x40, 0x40, 0x40, 0x40, 0x40, 0x52, 0x10, 0x30,
]);

const ZUC256_D_TABLE = Object.freeze({
  0: ZUC256_D_STREAM,
  32: ZUC256_D_MAC32,
  64: ZUC256_D_MAC64,
  128: ZUC256_D_MAC128,
});

// ============================================================
// Validation & bit-level helpers
// ============================================================
function assertUint8Array(value, name) {
  if (!(value instanceof Uint8Array)) {
    throw new TypeError(`${name}: expected Uint8Array`);
  }
  return value;
}

function assertFixedBytes(value, expectedLen, name) {
  assertUint8Array(value, name);
  if (value.length !== expectedLen) {
    throw new RangeError(`${name}: expected exactly ${expectedLen} bytes (got ${value.length})`);
  }
  return value;
}

function assertUint32(value, name) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new RangeError(`${name}: expected integer in 0..4294967295`);
  }
  return value >>> 0;
}

function assertBearer(value) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 31) {
    throw new RangeError("bearer: expected integer in 0..31");
  }
  return value;
}

function assertDirection(value) {
  if (value !== 0 && value !== 1) {
    throw new RangeError("direction: expected 0 or 1");
  }
  return value;
}

function assertBitLengthValue(bitLength, name = "bitLength") {
  if (typeof bitLength !== "number" || !Number.isSafeInteger(bitLength) || bitLength < 0 || bitLength > 0xffffffff) {
    throw new RangeError(`${name}: expected integer in 0..4294967295`);
  }
  return bitLength;
}

function assertBitString(data, bitLength, name = "data") {
  assertUint8Array(data, name);
  const n = bitLength === undefined ? data.length * 8 : assertBitLengthValue(bitLength);
  if (Math.ceil(n / 8) !== data.length) {
    throw new RangeError(`${name}: bitLength ${n} requires ${Math.ceil(n / 8)} bytes (got ${data.length})`);
  }
  const rem = n & 7;
  if (rem !== 0) {
    const lowMask = (1 << (8 - rem)) - 1;
    if ((data[data.length - 1] & lowMask) !== 0) {
      throw new RangeError(`${name}: unused low tail bits must be zero for bitLength ${n}`);
    }
  }
  return n;
}

function maskTailBits(bytes, bitLength) {
  const rem = bitLength & 7;
  if (rem !== 0 && bytes.length > 0) {
    bytes[bytes.length - 1] &= (0xff << (8 - rem)) & 0xff;
  }
  return bytes;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function getWord32(z, bitOffset) {
  const idx = bitOffset >>> 5;
  const shift = bitOffset & 31;
  if (shift === 0) return z[idx] >>> 0;
  return (((z[idx] << shift) | (z[idx + 1] >>> (32 - shift))) >>> 0);
}

// ============================================================
// 128-EEA3 & 128-EIA3 (3GPP TS 35.221 §§4–5 / GB/T 33133.2–.3)
// ============================================================
function buildEea3Iv(count, bearer, direction) {
  const iv = new Uint8Array(16);
  iv[0] = (count >>> 24) & 0xff;
  iv[1] = (count >>> 16) & 0xff;
  iv[2] = (count >>> 8) & 0xff;
  iv[3] = count & 0xff;
  iv[4] = ((bearer << 3) | (direction << 2)) & 0xff;
  // iv[5..7] = 0
  iv[8] = iv[0];
  iv[9] = iv[1];
  iv[10] = iv[2];
  iv[11] = iv[3];
  iv[12] = iv[4];
  // iv[13..15] = 0
  return iv;
}

function buildEia3Iv(count, bearer, direction) {
  const iv = new Uint8Array(16);
  const dirBit = (direction & 1) << 7;
  iv[0] = (count >>> 24) & 0xff;
  iv[1] = (count >>> 16) & 0xff;
  iv[2] = (count >>> 8) & 0xff;
  iv[3] = count & 0xff;
  iv[4] = (bearer << 3) & 0xf8;
  // iv[5..7] = 0
  iv[8] = iv[0] ^ dirBit;
  iv[9] = iv[1];
  iv[10] = iv[2];
  iv[11] = iv[3];
  iv[12] = iv[4];
  iv[13] = 0;
  iv[14] = dirBit;
  iv[15] = 0;
  return iv;
}

function generateKeystreamBytes(state, bitLength) {
  const byteLen = Math.ceil(bitLength / 8);
  const out = new Uint8Array(byteLen);
  for (let off = 0; off < byteLen; off += 4) {
    const w = state.generate32bit();
    const n = Math.min(4, byteLen - off);
    for (let j = 0; j < n; j++) {
      out[off + j] = (w >>> (24 - 8 * j)) & 0xff;
    }
  }
  return maskTailBits(out, bitLength);
}

/**
 * 128-EEA3 keystream generation (3GPP TS 35.221 §4 / GB/T 33133.2).
 * @param {Uint8Array} key 16-byte confidentiality key CK
 * @param {number} count 32-bit unsigned frame counter COUNT
 * @param {number} bearer 5-bit bearer identity (0..31)
 * @param {number} direction 1-bit transmission direction (0 or 1)
 * @param {number} bitLength keystream bit length (>= 0)
 * @returns {Uint8Array}
 */
export function eea3Keystream(key, count, bearer, direction, bitLength) {
  assertFixedBytes(key, 16, "CK");
  const c = assertUint32(count, "count");
  const b = assertBearer(bearer);
  const d = assertDirection(direction);
  const n = assertBitLengthValue(bitLength);
  if (n === 0) return new Uint8Array(0);
  const state = new ZucState(key, buildEea3Iv(c, b, d));
  return generateKeystreamBytes(state, n);
}

/**
 * 128-EEA3 encryption/decryption (self-inverse XOR stream cipher).
 * @param {Uint8Array} data input bit stream (MSB-first; unused low tail bits must be 0)
 * @param {Uint8Array} key 16-byte confidentiality key CK
 * @param {number} count 32-bit unsigned frame counter COUNT
 * @param {number} bearer 5-bit bearer identity (0..31)
 * @param {number} direction 1-bit transmission direction (0 or 1)
 * @param {number} [bitLength] optional bit length (defaults to data.length * 8)
 * @returns {Uint8Array}
 */
export function eea3Crypt(data, key, count, bearer, direction, bitLength) {
  assertFixedBytes(key, 16, "CK");
  const c = assertUint32(count, "count");
  const b = assertBearer(bearer);
  const d = assertDirection(direction);
  const n = assertBitString(data, bitLength, "data");
  if (n === 0) return new Uint8Array(0);
  const ks = eea3Keystream(key, c, b, d, n);
  const out = new Uint8Array(ks.length);
  for (let i = 0; i < out.length; i++) out[i] = data[i] ^ ks[i];
  return maskTailBits(out, n);
}

/**
 * 128-EIA3 32-bit MAC computation (3GPP TS 35.221 §5 / GB/T 33133.3).
 * @param {Uint8Array} data message bit stream (MSB-first; unused low tail bits must be 0)
 * @param {Uint8Array} key 16-byte integrity key IK
 * @param {number} count 32-bit unsigned frame counter COUNT
 * @param {number} bearer 5-bit bearer identity (0..31)
 * @param {number} direction 1-bit transmission direction (0 or 1)
 * @param {number} [bitLength] optional bit length (defaults to data.length * 8)
 * @returns {Uint8Array} 4-byte MAC
 */
export function eia3Mac(data, key, count, bearer, direction, bitLength) {
  assertFixedBytes(key, 16, "IK");
  const c = assertUint32(count, "count");
  const b = assertBearer(bearer);
  const d = assertDirection(direction);
  const n = assertBitString(data, bitLength, "data");

  const state = new ZucState(key, buildEia3Iv(c, b, d));
  const wordCount = Math.ceil(n / 32) + 2;
  const z = new Uint32Array(wordCount);
  for (let i = 0; i < wordCount; i++) z[i] = state.generate32bit();

  let t = 0;
  for (let i = 0; i < n; i++) {
    if ((data[i >>> 3] >>> (7 - (i & 7))) & 1) {
      t = (t ^ getWord32(z, i)) >>> 0;
    }
  }
  t = (t ^ getWord32(z, n)) >>> 0;
  const mac = (t ^ z[wordCount - 1]) >>> 0;

  return new Uint8Array([
    (mac >>> 24) & 0xff,
    (mac >>> 16) & 0xff,
    (mac >>> 8) & 0xff,
    mac & 0xff,
  ]);
}

/**
 * 128-EIA3 MAC constant-time verification.
 * Throws on invalid parameters or lengths.
 */
export function eia3Verify(data, expectedMac, key, count, bearer, direction, bitLength) {
  assertFixedBytes(expectedMac, 4, "expectedMac");
  const actual = eia3Mac(data, key, count, bearer, direction, bitLength);
  return constantTimeEqual(actual, expectedMac);
}

// ============================================================
// ZUC-256 & ZUC-256-MAC (ZUC-256 Specification v1.1, 2018)
// ============================================================
function rotl32(x, n) {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

function l1(x) {
  return (x ^ rotl32(x, 2) ^ rotl32(x, 10) ^ rotl32(x, 18) ^ rotl32(x, 24)) >>> 0;
}

function l2(x) {
  return (x ^ rotl32(x, 8) ^ rotl32(x, 14) ^ rotl32(x, 22) ^ rotl32(x, 30)) >>> 0;
}

function rotMod31(x, k) {
  return (((x << k) | (x >>> (31 - k))) & 0x7fffffff) >>> 0;
}

function addMod31(a, b) {
  const c = (a + b) >>> 0;
  return ((c & 0x7fffffff) + (c >>> 31)) >>> 0;
}

function makeCell31(a, b, c, d) {
  return (((a & 0xff) << 23) | ((b & 0x7f) << 16) | ((c & 0xff) << 8) | (d & 0xff)) >>> 0;
}

/**
 * ZUC-256 cipher state (256-bit key, 184-bit / 23-byte IV, mode-specific 7-bit d constants).
 * tagBits = 0 selects stream cipher mode; 32 / 64 / 128 selects ZUC-256-MAC mode.
 */
export class Zuc256State {
  constructor(key, iv, tagBits = 0) {
    assertFixedBytes(key, 32, "key");
    assertFixedBytes(iv, 23, "iv");
    if (tagBits !== 0 && tagBits !== 32 && tagBits !== 64 && tagBits !== 128) {
      throw new RangeError(`tagBits: expected 0, 32, 64, or 128 (got ${tagBits})`);
    }
    const d = ZUC256_D_TABLE[tagBits];

    // Unpack 48 bits iv[17..22] MSB-first into eight 6-bit integers IV_17..IV_24.
    const iv17 = (iv[17] >>> 2) & 0x3f;
    const iv18 = (((iv[17] & 0x03) << 4) | (iv[18] >>> 4)) & 0x3f;
    const iv19 = (((iv[18] & 0x0f) << 2) | (iv[19] >>> 6)) & 0x3f;
    const iv20 = iv[19] & 0x3f;
    const iv21 = (iv[20] >>> 2) & 0x3f;
    const iv22 = (((iv[20] & 0x03) << 4) | (iv[21] >>> 4)) & 0x3f;
    const iv23 = (((iv[21] & 0x0f) << 2) | (iv[22] >>> 6)) & 0x3f;
    const iv24 = iv[22] & 0x3f;

    this.s = new Uint32Array(16);
    this.s[0] = makeCell31(key[0], d[0], key[21], key[16]);
    this.s[1] = makeCell31(key[1], d[1], key[22], key[17]);
    this.s[2] = makeCell31(key[2], d[2], key[23], key[18]);
    this.s[3] = makeCell31(key[3], d[3], key[24], key[19]);
    this.s[4] = makeCell31(key[4], d[4], key[25], key[20]);
    this.s[5] = makeCell31(iv[0], d[5] | iv17, key[5], key[26]);
    this.s[6] = makeCell31(iv[1], d[6] | iv18, key[6], key[27]);
    this.s[7] = makeCell31(iv[10], d[7] | iv19, key[7], iv[2]);
    this.s[8] = makeCell31(key[8], d[8] | iv20, iv[3], iv[11]);
    this.s[9] = makeCell31(key[9], d[9] | iv21, iv[12], iv[4]);
    this.s[10] = makeCell31(iv[5], d[10] | iv22, key[10], key[28]);
    this.s[11] = makeCell31(key[11], d[11] | iv23, iv[6], iv[13]);
    this.s[12] = makeCell31(key[12], d[12] | iv24, iv[7], iv[14]);
    this.s[13] = makeCell31(key[13], d[13], iv[15], iv[8]);
    this.s[14] = makeCell31(key[14], d[14] | ((key[31] >>> 4) & 0x0f), iv[16], iv[9]);
    this.s[15] = makeCell31(key[15], d[15] | (key[31] & 0x0f), key[30], key[29]);

    this.r1 = 0;
    this.r2 = 0;
    this.x = new Uint32Array(4);

    // Initialization phase: 32 initialization rounds + 1 work-mode round discarding W.
    for (let i = 0; i < 32; i++) {
      this._bitReorganization();
      const w = this._f();
      this._lfsrInitMode(w >>> 1);
    }
    this._bitReorganization();
    this._f();
    this._lfsrWorkMode();
  }

  _bitReorganization() {
    const s = this.s;
    this.x[0] = (((s[15] & 0x7fff8000) << 1) | (s[14] & 0xffff)) >>> 0;
    this.x[1] = (((s[11] & 0xffff) << 16) | (s[9] >>> 15)) >>> 0;
    this.x[2] = (((s[7] & 0xffff) << 16) | (s[5] >>> 15)) >>> 0;
    this.x[3] = (((s[2] & 0xffff) << 16) | (s[0] >>> 15)) >>> 0;
  }

  _f() {
    const w = ((this.x[0] ^ this.r1) + this.r2) >>> 0;
    const w1 = (this.r1 + this.x[1]) >>> 0;
    const w2 = (this.r2 ^ this.x[2]) >>> 0;
    const u = l1((((w1 & 0xffff) << 16) | (w2 >>> 16)) >>> 0);
    const v = l2((((w2 & 0xffff) << 16) | (w1 >>> 16)) >>> 0);
    this.r1 = (
      (S0[(u >>> 24) & 0xff] << 24) |
      (S1[(u >>> 16) & 0xff] << 16) |
      (S0[(u >>> 8) & 0xff] << 8) |
      S1[u & 0xff]
    ) >>> 0;
    this.r2 = (
      (S0[(v >>> 24) & 0xff] << 24) |
      (S1[(v >>> 16) & 0xff] << 16) |
      (S0[(v >>> 8) & 0xff] << 8) |
      S1[v & 0xff]
    ) >>> 0;
    return w;
  }

  _lfsrStep(u) {
    const s = this.s;
    let v = addMod31(s[0], rotMod31(s[0], 8));
    v = addMod31(v, rotMod31(s[4], 20));
    v = addMod31(v, rotMod31(s[10], 21));
    v = addMod31(v, rotMod31(s[13], 17));
    v = addMod31(v, rotMod31(s[15], 15));
    if (v === 0) v = 0x7fffffff;
    let s16 = u === null ? v : addMod31(v, u);
    if (s16 === 0) s16 = 0x7fffffff;
    for (let i = 0; i < 15; i++) s[i] = s[i + 1];
    s[15] = s16;
  }

  _lfsrInitMode(u) {
    this._lfsrStep(u >>> 0);
  }

  _lfsrWorkMode() {
    this._lfsrStep(null);
  }

  generate32bit() {
    this._bitReorganization();
    const z = (this._f() ^ this.x[3]) >>> 0;
    this._lfsrWorkMode();
    return z;
  }
}

/**
 * ZUC-256 keystream generation (ZUC-256 Spec v1.1).
 * @param {Uint8Array} key 32-byte key
 * @param {Uint8Array} iv 23-byte (184-bit) IV
 * @param {number} bitLength keystream bit length (>= 0)
 * @returns {Uint8Array}
 */
export function zuc256Keystream(key, iv, bitLength) {
  assertFixedBytes(key, 32, "key");
  assertFixedBytes(iv, 23, "iv");
  const n = assertBitLengthValue(bitLength);
  if (n === 0) return new Uint8Array(0);
  const state = new Zuc256State(key, iv, 0);
  return generateKeystreamBytes(state, n);
}

/**
 * ZUC-256 encryption/decryption (self-inverse XOR stream cipher).
 * @param {Uint8Array} data input bit stream (MSB-first; unused low tail bits must be 0)
 * @param {Uint8Array} key 32-byte key
 * @param {Uint8Array} iv 23-byte (184-bit) IV
 * @param {number} [bitLength] optional bit length (defaults to data.length * 8)
 * @returns {Uint8Array}
 */
export function zuc256Crypt(data, key, iv, bitLength) {
  assertFixedBytes(key, 32, "key");
  assertFixedBytes(iv, 23, "iv");
  const n = assertBitString(data, bitLength, "data");
  if (n === 0) return new Uint8Array(0);
  const ks = zuc256Keystream(key, iv, n);
  const out = new Uint8Array(ks.length);
  for (let i = 0; i < out.length; i++) out[i] = data[i] ^ ks[i];
  return maskTailBits(out, n);
}

/**
 * ZUC-256-MAC computation (32 / 64 / 128-bit tags, ZUC-256 Spec v1.1).
 * @param {Uint8Array} data message bit stream (MSB-first; unused low tail bits must be 0)
 * @param {Uint8Array} key 32-byte key
 * @param {Uint8Array} iv 23-byte (184-bit) IV
 * @param {number} [tagBits=128] tag length in bits (32, 64, or 128)
 * @param {number} [bitLength] optional bit length (defaults to data.length * 8)
 * @returns {Uint8Array} 4-, 8-, or 16-byte MAC tag
 */
export function zuc256Mac(data, key, iv, tagBits = 128, bitLength) {
  assertFixedBytes(key, 32, "key");
  assertFixedBytes(iv, 23, "iv");
  if (tagBits !== 32 && tagBits !== 64 && tagBits !== 128) {
    throw new RangeError(`tagBits: expected 32, 64, or 128 (got ${tagBits})`);
  }
  const n = assertBitString(data, bitLength, "data");

  const tagWords = tagBits >>> 5;
  const wordCount = Math.ceil(n / 32) + 2 * tagWords;
  const state = new Zuc256State(key, iv, tagBits);
  const z = new Uint32Array(wordCount);
  for (let i = 0; i < wordCount; i++) z[i] = state.generate32bit();

  const tag = new Uint32Array(tagWords);
  for (let j = 0; j < tagWords; j++) tag[j] = z[j];

  for (let i = 0; i < n; i++) {
    if ((data[i >>> 3] >>> (7 - (i & 7))) & 1) {
      const base = tagBits + i;
      for (let j = 0; j < tagWords; j++) {
        tag[j] = (tag[j] ^ getWord32(z, base + (j << 5))) >>> 0;
      }
    }
  }
  const finalBase = tagBits + n;
  for (let j = 0; j < tagWords; j++) {
    tag[j] = (tag[j] ^ getWord32(z, finalBase + (j << 5))) >>> 0;
  }

  const out = new Uint8Array(tagWords * 4);
  for (let j = 0; j < tagWords; j++) {
    const w = tag[j];
    out[j * 4] = (w >>> 24) & 0xff;
    out[j * 4 + 1] = (w >>> 16) & 0xff;
    out[j * 4 + 2] = (w >>> 8) & 0xff;
    out[j * 4 + 3] = w & 0xff;
  }
  return out;
}

/**
 * ZUC-256-MAC constant-time verification.
 * Throws on invalid parameters or lengths.
 */
export function zuc256MacVerify(data, expectedTag, key, iv, tagBits = 128, bitLength) {
  if (tagBits !== 32 && tagBits !== 64 && tagBits !== 128) {
    throw new RangeError(`tagBits: expected 32, 64, or 128 (got ${tagBits})`);
  }
  assertFixedBytes(expectedTag, tagBits >>> 3, "expectedTag");
  const actual = zuc256Mac(data, key, iv, tagBits, bitLength);
  return constantTimeEqual(actual, expectedTag);
}

// ============================================================
// Operation parameter & IO helpers (pure, zero DOM/UI/i18n imports)
// ============================================================
const ioEncOpts = () => [
  { value: "hex", label: "Hex", labelKey: "param.zuc256.encHex" },
  { value: "utf8", label: "UTF-8", labelKey: "param.zuc256.encUtf8" },
  { value: "base64", label: "Base64", labelKey: "param.zuc256.encBase64" },
];

const dirOpts = () => [
  { value: "0", label: "0（上行 / Uplink）", labelKey: "param.zuc256.dir0" },
  { value: "1", label: "1（下行 / Downlink）", labelKey: "param.zuc256.dir1" },
];

const macModeOpts = () => [
  { value: "mac", label: "生成 MAC", labelKey: "param.zuc256.modeMac" },
  { value: "verify", label: "校验 MAC", labelKey: "param.zuc256.modeVerify" },
];

const tagBitsOpts = () => [
  { value: "128", label: "128 位（16 字节）", labelKey: "param.zuc256.tag128" },
  { value: "64", label: "64 位（8 字节）", labelKey: "param.zuc256.tag64" },
  { value: "32", label: "32 位（4 字节）", labelKey: "param.zuc256.tag32" },
];

function parseHexClean(value, name) {
  const clean = String(value == null ? "" : value).replace(/\s+/g, "");
  try {
    return hexToBytes(clean);
  } catch (e) {
    throw new Error(`${name}: ${e.message}`);
  }
}

function parseOptionalBitLength(value) {
  if (value === undefined || value === null || String(value).trim() === "") return undefined;
  const s = typeof value === "number" ? String(value) : String(value).trim();
  if (!/^\d+$/.test(s)) throw new RangeError("bitLength: expected a non-negative integer");
  const n = Number(s);
  return assertBitLengthValue(n);
}

function parseCountParam(value) {
  if (typeof value === "number") return assertUint32(value, "count");
  const s = String(value == null ? "00000000" : value).trim();
  if (!s) throw new RangeError("count: expected 8-hex or uint32 value");
  if (/^0[xX][0-9a-fA-F]{1,8}$/.test(s)) {
    return parseInt(s.slice(2), 16) >>> 0;
  }
  if (/^[0-9a-fA-F]{8}$/.test(s)) {
    return parseInt(s, 16) >>> 0;
  }
  if (/^\d+$/.test(s)) {
    return assertUint32(Number(s), "count");
  }
  throw new RangeError("count: expected 8-character hex, 0x-prefixed hex, or uint32 decimal");
}

function parseBearerParam(value) {
  if (value === undefined || value === null || String(value).trim() === "") return 0;
  if (typeof value === "number") return assertBearer(value);
  const s = String(value).trim();
  if (/^0[xX][0-9a-fA-F]+$/.test(s)) return assertBearer(parseInt(s.slice(2), 16));
  if (/^\d+$/.test(s)) return assertBearer(Number(s));
  throw new RangeError("bearer: expected integer in 0..31");
}

function parseDirectionParam(value) {
  if (value === undefined || value === null || String(value).trim() === "") return 0;
  if (value === 0 || value === "0") return 0;
  if (value === 1 || value === "1") return 1;
  throw new RangeError("direction: expected 0 or 1");
}

function parseTagBitsParam(value) {
  if (value === undefined || value === null || String(value).trim() === "") return 128;
  const s = String(value).trim();
  if (s === "32") return 32;
  if (s === "64") return 64;
  if (s === "128") return 128;
  throw new RangeError(`tagBits: expected 32, 64, or 128 (got ${s})`);
}

function parseModeParam(value) {
  const mode = value == null || value === "" ? "mac" : String(value);
  if (mode !== "mac" && mode !== "verify") {
    throw new RangeError(`mode: expected "mac" or "verify" (got ${mode})`);
  }
  return mode;
}

function rawBytesOrNull(p, text) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  const bytes = b instanceof Uint8Array ? b : new Uint8Array(b);
  const utf8 = new TextEncoder().encode(String(text == null ? "" : text));
  if (bytes.length === utf8.length) {
    let same = true;
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] !== utf8[i]) { same = false; break; }
    }
    if (same) return null;
  }
  return bytes;
}

function decodeInputBytes(text, p) {
  const raw = rawBytesOrNull(p, text);
  if (raw) return raw;
  const enc = (p && p.inEnc) || "hex";
  const str = String(text == null ? "" : text);
  if (enc === "hex") return parseHexClean(str, "input");
  if (enc === "base64") return b64ToBytes(str);
  if (enc === "utf8") return new TextEncoder().encode(str);
  throw new RangeError(`inEnc: unsupported encoding ${enc}`);
}

function formatCipherOutput(bytes, bitLength, outEnc) {
  const enc = outEnc || "hex";
  if (enc === "hex") return { text: bytesToHex(bytes), bytes, bitLength };
  if (enc === "base64") return { text: bytesToB64(bytes), bytes, bitLength };
  if (enc === "utf8") {
    const decoded = finishBytesDecode(bytes);
    return { ...(typeof decoded === "string" ? { text: decoded } : decoded), bytes, bitLength };
  }
  throw new RangeError(`outEnc: unsupported encoding ${enc}`);
}

const cipherIoPresentation = () => ({
  version: 1,
  input: {
    encode: { owner: "operation", defaultView: "text", parameter: "inEnc" },
    decode: { owner: "operation", defaultView: "text", parameter: "inEnc" },
  },
  output: {
    encode: { owner: "operation", defaultView: "text", parameter: "outEnc" },
    decode: { owner: "operation", defaultView: "text", parameter: "outEnc" },
  },
});

const macIoPresentation = () => ({
  version: 1,
  input: {
    run: { owner: "operation", defaultView: "text", parameter: "inEnc" },
  },
});

const macActionModes = () => [
  { when: { mode: "mac" }, actionKind: "hash", verbs: { run: "hash" } },
  { when: { mode: "verify" }, actionKind: "hash", verbs: { run: "verify" } },
];

// ============================================================
// Register 4 ZUC family operations
// ============================================================
function runEea3(text, p = {}) {
  const data = decodeInputBytes(text, p);
  const key = parseHexClean(p.key, "key");
  const count = parseCountParam(p.count);
  const bearer = parseBearerParam(p.bearer);
  const direction = parseDirectionParam(p.direction);
  const bitLen = parseOptionalBitLength(p.bitLength);
  const actualBitLength = bitLen === undefined ? data.length * 8 : bitLen;
  const out = eea3Crypt(data, key, count, bearer, direction, bitLen);
  return formatCipherOutput(out, actualBitLength, p.outEnc || "hex");
}

register({
  id: "zucEea3",
  cat: "stream",
  family: "zuc",
  familyLabel: "128-EEA3",
  name: "128-EEA3 保密算法",
  desc: "3GPP TS 35.221 / GB/T 33133.2-2021 祖冲之保密算法（128 位密钥、COUNT/BEARER/DIRECTION 帧参数，支持位级流加解密）",
  acceptsBytes: true,
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:bytes"],
  ioPresentation: cipherIoPresentation(),
  params: [
    { key: "key", label: "保密密钥 CK（hex，16 字节）", labelKey: "param.zuc256.ck", type: "text", sensitive: true, default: "", placeholder: "32 hex (16 bytes)" },
    { key: "count", label: "帧计数器 COUNT（8 位 hex 或 uint32）", labelKey: "param.zuc256.count", type: "text", default: "00000000", placeholder: "8 hex (e.g. 66035492)" },
    { key: "bearer", label: "承载标识 BEARER（0..31）", labelKey: "param.zuc256.bearer", type: "number", default: 0, min: 0, max: 31 },
    { key: "direction", label: "传输方向 DIRECTION", labelKey: "param.zuc256.direction", type: "select", default: "0", options: dirOpts() },
    { key: "bitLength", label: "有效位长 LENGTH（空为全部字节）", labelKey: "param.zuc256.bitLength", type: "text", default: "", placeholder: "留空=全部字节；可填非整字节位数" },
    { key: "inEnc", label: "输入编码", labelKey: "param.zuc256.inEnc", type: "select", default: "hex", options: ioEncOpts() },
    { key: "outEnc", label: "输出编码", labelKey: "param.zuc256.outEnc", type: "select", default: "hex", options: ioEncOpts() },
  ],
  encode: runEea3,
  decode: runEea3,
});

register({
  id: "zucEia3",
  cat: "stream",
  family: "zuc",
  familyLabel: "128-EIA3",
  name: "128-EIA3 完整性算法",
  desc: "3GPP TS 35.221 / GB/T 33133.3-2021 祖冲之完整性算法（32 位 MAC 生成与恒定时间校验，支持位级输入）",
  acceptsBytes: true,
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: { run: "hash" },
  actionModes: macActionModes(),
  tags: ["domain:cryptography", "purpose:integrity", "data:bytes"],
  ioPresentation: macIoPresentation(),
  params: [
    { key: "mode", label: "模式", labelKey: "param.zuc256.mode", type: "select", default: "mac", options: macModeOpts() },
    { key: "key", label: "完整性密钥 IK（hex，16 字节）", labelKey: "param.zuc256.ik", type: "text", sensitive: true, default: "", placeholder: "32 hex (16 bytes)" },
    { key: "count", label: "帧计数器 COUNT（8 位 hex 或 uint32）", labelKey: "param.zuc256.count", type: "text", default: "00000000", placeholder: "8 hex (e.g. a94059da)" },
    { key: "bearer", label: "承载标识 BEARER（0..31）", labelKey: "param.zuc256.bearer", type: "number", default: 0, min: 0, max: 31 },
    { key: "direction", label: "传输方向 DIRECTION", labelKey: "param.zuc256.direction", type: "select", default: "0", options: dirOpts() },
    { key: "bitLength", label: "有效位长 LENGTH（空为全部字节）", labelKey: "param.zuc256.bitLength", type: "text", default: "", placeholder: "留空=全部字节；可填非整字节位数" },
    { key: "expectedMac", label: "待校验 MAC（verify 模式，8 hex）", labelKey: "param.zuc256.expectedMac", type: "text", default: "", placeholder: "8 hex (4 bytes)" },
    { key: "inEnc", label: "输入编码", labelKey: "param.zuc256.inEnc", type: "select", default: "hex", options: ioEncOpts() },
  ],
  run(text, p = {}) {
    const mode = parseModeParam(p.mode);
    const data = decodeInputBytes(text, p);
    const key = parseHexClean(p.key, "key");
    const count = parseCountParam(p.count);
    const bearer = parseBearerParam(p.bearer);
    const direction = parseDirectionParam(p.direction);
    const bitLen = parseOptionalBitLength(p.bitLength);
    const actualBitLength = bitLen === undefined ? data.length * 8 : bitLen;

    const macBytes = eia3Mac(data, key, count, bearer, direction, bitLen);
    const computedMac = bytesToHex(macBytes);
    if (mode === "mac") {
      return { text: computedMac, bytes: macBytes, mac: computedMac, bitLength: actualBitLength };
    }
    const expectedBytes = parseHexClean(p.expectedMac, "expectedMac");
    assertFixedBytes(expectedBytes, 4, "expectedMac");
    const expectedMac = bytesToHex(expectedBytes);
    const verified = constantTimeEqual(macBytes, expectedBytes);
    return {
      text: verified
        ? `PASS — 128-EIA3 MAC verified (${computedMac})`
        : `FAIL — 128-EIA3 MAC mismatch (expected ${expectedMac}, computed ${computedMac})`,
      ok: verified,
      verified,
      expectedMac,
      computedMac,
      bitLength: actualBitLength,
      status: verified ? "ok" : "error",
    };
  },
});

function runZuc256(text, p = {}) {
  const data = decodeInputBytes(text, p);
  const key = parseHexClean(p.key, "key");
  const iv = parseHexClean(p.iv, "iv");
  const bitLen = parseOptionalBitLength(p.bitLength);
  const actualBitLength = bitLen === undefined ? data.length * 8 : bitLen;
  const out = zuc256Crypt(data, key, iv, bitLen);
  return formatCipherOutput(out, actualBitLength, p.outEnc || "hex");
}

register({
  id: "zuc256",
  cat: "stream",
  family: "zuc",
  familyLabel: "ZUC-256",
  name: "ZUC-256 流密码",
  desc: "ZUC-256 v1.1 祖冲之 256 位流密码（256 位密钥、184 位 / 23 字节 IV、32+1 轮初始化，支持位级流加解密）",
  acceptsBytes: true,
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:bytes"],
  ioPresentation: cipherIoPresentation(),
  params: [
    { key: "key", label: "密钥 Key（hex，32 字节）", labelKey: "param.zuc256.key256", type: "text", sensitive: true, default: "", placeholder: "64 hex (32 bytes)" },
    { key: "iv", label: "初始向量 IV（hex，23 字节 / 184 位）", labelKey: "param.zuc256.iv23", type: "text", default: "", placeholder: "46 hex (23 bytes)" },
    { key: "bitLength", label: "有效位长 LENGTH（空为全部字节）", labelKey: "param.zuc256.bitLength", type: "text", default: "", placeholder: "留空=全部字节；可填非整字节位数" },
    { key: "inEnc", label: "输入编码", labelKey: "param.zuc256.inEnc", type: "select", default: "hex", options: ioEncOpts() },
    { key: "outEnc", label: "输出编码", labelKey: "param.zuc256.outEnc", type: "select", default: "hex", options: ioEncOpts() },
  ],
  encode: runZuc256,
  decode: runZuc256,
});

register({
  id: "zuc256Mac",
  cat: "stream",
  family: "zuc",
  familyLabel: "ZUC-256-MAC",
  name: "ZUC-256-MAC 消息认证码",
  desc: "ZUC-256 v1.1 消息认证码（256 位密钥、23 字节 IV，支持 32 / 64 / 128 位独立常量标签与恒定时间校验）",
  acceptsBytes: true,
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: { run: "hash" },
  actionModes: macActionModes(),
  tags: ["domain:cryptography", "purpose:integrity", "data:bytes"],
  ioPresentation: macIoPresentation(),
  params: [
    { key: "mode", label: "模式", labelKey: "param.zuc256.mode", type: "select", default: "mac", options: macModeOpts() },
    { key: "key", label: "密钥 Key（hex，32 字节）", labelKey: "param.zuc256.key256", type: "text", sensitive: true, default: "", placeholder: "64 hex (32 bytes)" },
    { key: "iv", label: "初始向量 IV（hex，23 字节 / 184 位）", labelKey: "param.zuc256.iv23", type: "text", default: "", placeholder: "46 hex (23 bytes)" },
    { key: "tagBits", label: "标签位数（32 / 64 / 128）", labelKey: "param.zuc256.tagBits", type: "select", default: "128", options: tagBitsOpts() },
    { key: "bitLength", label: "有效位长 LENGTH（空为全部字节）", labelKey: "param.zuc256.bitLength", type: "text", default: "", placeholder: "留空=全部字节；可填非整字节位数" },
    { key: "expectedTag", label: "待校验标签（verify 模式，hex）", labelKey: "param.zuc256.expectedTag", type: "text", default: "", placeholder: "32b=8 hex / 64b=16 hex / 128b=32 hex" },
    { key: "inEnc", label: "输入编码", labelKey: "param.zuc256.inEnc", type: "select", default: "hex", options: ioEncOpts() },
  ],
  run(text, p = {}) {
    const mode = parseModeParam(p.mode);
    const data = decodeInputBytes(text, p);
    const key = parseHexClean(p.key, "key");
    const iv = parseHexClean(p.iv, "iv");
    const tagBits = parseTagBitsParam(p.tagBits);
    const bitLen = parseOptionalBitLength(p.bitLength);
    const actualBitLength = bitLen === undefined ? data.length * 8 : bitLen;

    const tagBytes = zuc256Mac(data, key, iv, tagBits, bitLen);
    const computedTag = bytesToHex(tagBytes);
    if (mode === "mac") {
      return { text: computedTag, bytes: tagBytes, tag: computedTag, tagBits, bitLength: actualBitLength };
    }
    const expectedBytes = parseHexClean(p.expectedTag, "expectedTag");
    assertFixedBytes(expectedBytes, tagBits >>> 3, "expectedTag");
    const expectedTag = bytesToHex(expectedBytes);
    const verified = constantTimeEqual(tagBytes, expectedBytes);
    return {
      text: verified
        ? `PASS — ZUC-256-MAC-${tagBits} verified (${computedTag})`
        : `FAIL — ZUC-256-MAC-${tagBits} mismatch (expected ${expectedTag}, computed ${computedTag})`,
      ok: verified,
      verified,
      tagBits,
      expectedTag,
      computedTag,
      bitLength: actualBitLength,
      status: verified ? "ok" : "error",
    };
  },
});
