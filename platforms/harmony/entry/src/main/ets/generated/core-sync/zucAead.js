/*
 * ZUC-GXM / ZUC-MUR: GM/T 0001.4-2024 §§4–7, Appendix C.
 * Underlying ZUC-128: GB/T 33133.1-2016. Independent byte-aligned reference:
 * emmansun/gmsm, cipher/gxm.go and cipher/mur.go (MIT).
 * MSB-first bit strings, unused low tail bits zero. GXM reserves a whole
 * number of 32-bit words for its tag mask, as specified in §6.2/6.4.
 * Pure functions; no randomness, UI, network or persistent state.
 */
import { ZucState } from './sm.js';

const GHASH_REDUCE = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let hi = 0;
  let rem = i;
  for (let bit = 0; bit < 8; bit++) {
    const lsb = rem & 1;
    rem >>>= 1;
    hi >>>= 1;
    if (lsb) hi ^= 0xe100;
  }
  GHASH_REDUCE[i] = hi;
}
const GHASH_Y = new Uint32Array(4);
const GHASH_PAD = new Uint8Array(16);
let ghashCacheTable = null;
let ghashCacheH0 = 0, ghashCacheH1 = 0, ghashCacheH2 = 0, ghashCacheH3 = 0;

function readU32BE(b, off) {
  return ((b[off] << 24) | (b[off + 1] << 16) | (b[off + 2] << 8) | b[off + 3]) >>> 0;
}
function writeU32BE(b, off, v) {
  b[off] = (v >>> 24) & 0xff;
  b[off + 1] = (v >>> 16) & 0xff;
  b[off + 2] = (v >>> 8) & 0xff;
  b[off + 3] = v & 0xff;
}
function ghashBuildTable(h0, h1, h2, h3) {
  const m = new Uint32Array(256 * 4);
  let v0 = h0, v1 = h1, v2 = h2, v3 = h3;
  m[0x80 * 4] = v0; m[0x80 * 4 + 1] = v1; m[0x80 * 4 + 2] = v2; m[0x80 * 4 + 3] = v3;
  for (let bit = 0x40; bit > 0; bit >>>= 1) {
    const lsb = v3 & 1;
    v3 = ((v3 >>> 1) | (v2 << 31)) >>> 0;
    v2 = ((v2 >>> 1) | (v1 << 31)) >>> 0;
    v1 = ((v1 >>> 1) | (v0 << 31)) >>> 0;
    v0 = ((v0 >>> 1) ^ (lsb ? 0xe1000000 : 0)) >>> 0;
    const o = bit << 2;
    m[o] = v0; m[o + 1] = v1; m[o + 2] = v2; m[o + 3] = v3;
  }
  for (let i = 2; i < 256; i <<= 1) {
    const io = i << 2;
    const m0 = m[io], m1 = m[io + 1], m2 = m[io + 2], m3 = m[io + 3];
    for (let j = 1; j < i; j++) {
      const jo = j << 2;
      const doff = (i | j) << 2;
      m[doff] = (m0 ^ m[jo]) >>> 0;
      m[doff + 1] = (m1 ^ m[jo + 1]) >>> 0;
      m[doff + 2] = (m2 ^ m[jo + 2]) >>> 0;
      m[doff + 3] = (m3 ^ m[jo + 3]) >>> 0;
    }
  }
  return m;
}
function ghashGetTable(h0, h1, h2, h3) {
  if (ghashCacheTable && h0 === ghashCacheH0 && h1 === ghashCacheH1 && h2 === ghashCacheH2 && h3 === ghashCacheH3) {
    return ghashCacheTable;
  }
  ghashCacheTable = ghashBuildTable(h0, h1, h2, h3);
  ghashCacheH0 = h0; ghashCacheH1 = h1; ghashCacheH2 = h2; ghashCacheH3 = h3;
  return ghashCacheTable;
}
function ghashMulInPlace(m) {
  const y0 = GHASH_Y[0], y1 = GHASH_Y[1], y2 = GHASH_Y[2], y3 = GHASH_Y[3];
  let o = (y3 & 0xff) << 2;
  let z0 = m[o], z1 = m[o + 1], z2 = m[o + 2], z3 = m[o + 3];
  let rem;

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y3 >>> 8) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y3 >>> 16) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y3 >>> 24) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y2 & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y2 >>> 8) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y2 >>> 16) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y2 >>> 24) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y1 & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y1 >>> 8) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y1 >>> 16) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y1 >>> 24) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y0 & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y0 >>> 8) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = ((y0 >>> 16) & 0xff) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  rem = z3 & 0xff;
  z3 = (z3 >>> 8) | (z2 << 24); z2 = (z2 >>> 8) | (z1 << 24); z1 = (z1 >>> 8) | (z0 << 24);
  z0 = (z0 >>> 8) ^ (GHASH_REDUCE[rem] << 16);
  o = (y0 >>> 24) << 2;
  z0 ^= m[o]; z1 ^= m[o + 1]; z2 ^= m[o + 2]; z3 ^= m[o + 3];

  GHASH_Y[0] = z0 >>> 0;
  GHASH_Y[1] = z1 >>> 0;
  GHASH_Y[2] = z2 >>> 0;
  GHASH_Y[3] = z3 >>> 0;
}
function ghashAbsorb(bytes, m) {
  const full = bytes.length & ~15;
  let off = 0;
  for (; off < full; off += 16) {
    GHASH_Y[0] = (GHASH_Y[0] ^ readU32BE(bytes, off)) >>> 0;
    GHASH_Y[1] = (GHASH_Y[1] ^ readU32BE(bytes, off + 4)) >>> 0;
    GHASH_Y[2] = (GHASH_Y[2] ^ readU32BE(bytes, off + 8)) >>> 0;
    GHASH_Y[3] = (GHASH_Y[3] ^ readU32BE(bytes, off + 12)) >>> 0;
    ghashMulInPlace(m);
  }
  if (off < bytes.length) {
    GHASH_PAD.fill(0);
    GHASH_PAD.set(bytes.subarray(off));
    GHASH_Y[0] = (GHASH_Y[0] ^ readU32BE(GHASH_PAD, 0)) >>> 0;
    GHASH_Y[1] = (GHASH_Y[1] ^ readU32BE(GHASH_PAD, 4)) >>> 0;
    GHASH_Y[2] = (GHASH_Y[2] ^ readU32BE(GHASH_PAD, 8)) >>> 0;
    GHASH_Y[3] = (GHASH_Y[3] ^ readU32BE(GHASH_PAD, 12)) >>> 0;
    ghashMulInPlace(m);
  }
}

function array(value, name) {
  if (!(value instanceof Uint8Array)) throw new Error(`${name}: expected Uint8Array`);
  return value;
}
function fixed(value, name) {
  array(value, name);
  if (value.length !== 16) throw new Error(`${name}: expected exactly 16 bytes`);
}
function bits(value, count, name) {
  array(value, name);
  const n = count === undefined ? value.length * 8 : count;
  if (!Number.isSafeInteger(n) || n < 0 || BigInt(n) >= (1n << 64n) || Math.ceil(n / 8) !== value.length) throw new Error(`${name}: invalid bit length`);
  if (n % 8 && (value.at(-1) & ((1 << (8 - n % 8)) - 1))) throw new Error(`${name}: unused low tail bits must be zero`);
  return n;
}
function tagLength(n) {
  if (!Number.isInteger(n) || n < 1 || n > 128) throw new Error('ZUC AEAD tagBits must be an integer in 1..128');
  return n;
}
function maskTail(value, n) {
  if (n % 8) value[value.length - 1] &= 0xff << (8 - n % 8);
  return value;
}
function readStream(state, n) {
  const out = new Uint8Array(Math.ceil(n / 8));
  for (let off = 0; off < out.length; off += 4) {
    const word = state.generate32bit();
    const lim = out.length - off < 4 ? out.length - off : 4;
    if (lim === 4) {
      out[off] = word >>> 24;
      out[off + 1] = (word >>> 16) & 0xff;
      out[off + 2] = (word >>> 8) & 0xff;
      out[off + 3] = word & 0xff;
    } else {
      for (let j = 0; j < lim; j++) out[off + j] = (word >>> (24 - 8 * j)) & 0xff;
    }
  }
  return maskTail(out, n);
}
function xorStream(data, state, n) {
  const out = new Uint8Array(Math.ceil(n / 8));
  for (let off = 0; off < out.length; off += 4) {
    const word = state.generate32bit();
    const lim = out.length - off < 4 ? out.length - off : 4;
    if (lim === 4) {
      out[off] = data[off] ^ (word >>> 24);
      out[off + 1] = data[off + 1] ^ ((word >>> 16) & 0xff);
      out[off + 2] = data[off + 2] ^ ((word >>> 8) & 0xff);
      out[off + 3] = data[off + 3] ^ (word & 0xff);
    } else {
      for (let j = 0; j < lim; j++) out[off + j] = data[off + j] ^ ((word >>> (24 - 8 * j)) & 0xff);
    }
  }
  return maskTail(out, n);
}
function stream(key, iv, n) {
  return readStream(new ZucState(key, iv), n);
}
function xor(a, b, n = a.length * 8) {
  const out = new Uint8Array(Math.ceil(n / 8));
  for (let i = 0; i < out.length; i++) out[i] = a[i] ^ b[i];
  return maskTail(out, n);
}
/** GHASH_H(Partition(A)||Partition(X)||L_A||L_X), §5.3–5.4. */
export function zucAeadHash(h, aad, data, { aadBits, dataBits } = {}) {
  fixed(h, 'H');
  const a = bits(aad, aadBits, 'AAD'), p = bits(data, dataBits, 'data');
  const m = ghashGetTable(readU32BE(h, 0), readU32BE(h, 4), readU32BE(h, 8), readU32BE(h, 12));
  GHASH_Y.fill(0);
  ghashAbsorb(aad, m);
  ghashAbsorb(data, m);
  GHASH_Y[0] = (GHASH_Y[0] ^ (Math.floor(a / 0x100000000) >>> 0)) >>> 0;
  GHASH_Y[1] = (GHASH_Y[1] ^ (a >>> 0)) >>> 0;
  GHASH_Y[2] = (GHASH_Y[2] ^ (Math.floor(p / 0x100000000) >>> 0)) >>> 0;
  GHASH_Y[3] = (GHASH_Y[3] ^ (p >>> 0)) >>> 0;
  ghashMulInPlace(m);
  const out = new Uint8Array(16);
  writeU32BE(out, 0, GHASH_Y[0]);
  writeU32BE(out, 4, GHASH_Y[1]);
  writeU32BE(out, 8, GHASH_Y[2]);
  writeU32BE(out, 12, GHASH_Y[3]);
  return out;
}
function validate(data, key, iv, h, aad, options) {
  fixed(key, 'K'); fixed(iv, 'IV'); fixed(h, 'H');
  const dataBits = bits(data, options.dataBits, 'data');
  const aadBits = bits(aad, options.aadBits, 'AAD');
  const tagBits = tagLength(options.tagBits === undefined ? 128 : options.tagBits);
  return { dataBits, aadBits, tagBits };
}
function prefix(bytes, n) { return maskTail(bytes.slice(0, Math.ceil(n / 8)), n); }
function verifyTag(actual, expected, n) {
  bits(actual, n, 'tag'); let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= actual[i] ^ expected[i];
  if (diff) throw new Error('ZUC AEAD authentication failed');
}
export function zucGxmEncrypt(data, key, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(data, key, iv, h, aad, options);
  // 合并单次 ZucState 初始化：前 ceil(tagBits/32) 个 32 位字作 tag 掩码，后续字直接加密载荷（§6.2）
  const state = new ZucState(key, iv);
  const tagMask = readStream(state, p.tagBits);
  const ciphertext = xorStream(data, state, p.dataBits);
  const tag = xor(tagMask, prefix(zucAeadHash(h, aad, ciphertext, p), p.tagBits), p.tagBits);
  return { ciphertext, tag, bitLength: p.dataBits, tagBits: p.tagBits };
}
export function zucGxmDecrypt(ciphertext, tag, key, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(ciphertext, key, iv, h, aad, options);
  const state = new ZucState(key, iv);
  const tagMask = readStream(state, p.tagBits);
  const expected = xor(tagMask, prefix(zucAeadHash(h, aad, ciphertext, p), p.tagBits), p.tagBits);
  verifyTag(tag, expected, p.tagBits);
  return xorStream(ciphertext, state, p.dataBits);
}
function syntheticIv(hashOrTag, iv) {
  const padded = new Uint8Array(16); padded.set(hashOrTag);
  return xor(padded, iv);
}
export function zucMurEncrypt(data, key, key2, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(data, key, iv, h, aad, options); fixed(key2, 'K2');
  const tag = stream(key2, syntheticIv(zucAeadHash(h, aad, data, p), iv), p.tagBits);
  const ciphertext = xorStream(data, new ZucState(key, syntheticIv(tag, iv)), p.dataBits);
  return { ciphertext, tag, bitLength: p.dataBits, tagBits: p.tagBits };
}
export function zucMurDecrypt(ciphertext, tag, key, key2, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(ciphertext, key, iv, h, aad, options); fixed(key2, 'K2'); bits(tag, p.tagBits, 'tag');
  const plaintext = xorStream(ciphertext, new ZucState(key, syntheticIv(tag, iv)), p.dataBits);
  try {
    const expected = stream(key2, syntheticIv(zucAeadHash(h, aad, plaintext, p), iv), p.tagBits);
    verifyTag(tag, expected, p.tagBits);
    return plaintext;
  } catch (e) { plaintext.fill(0); throw e; }
}
