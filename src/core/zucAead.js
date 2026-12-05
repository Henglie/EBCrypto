/*
 * ZUC-GXM / ZUC-MUR: GM/T 0001.4-2024 §§4–7, Appendix C.
 * Underlying ZUC-128: GB/T 33133.1-2016. Independent byte-aligned reference:
 * emmansun/gmsm, cipher/gxm.go and cipher/mur.go (MIT).
 * MSB-first bit strings, unused low tail bits zero. GXM reserves a whole
 * number of 32-bit words for its tag mask, as specified in §6.2/6.4.
 * Pure functions; no randomness, UI, network or persistent state.
 */
import { ZucState } from './sm.js';

const REDUCTION = 0xe1000000000000000000000000000000n;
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
function stream(key, iv, n, skipBytes = 0) {
  const state = new ZucState(key, iv), out = new Uint8Array(Math.ceil(n / 8));
  for (let i = 0; i < skipBytes / 4; i++) state.generate32bit();
  for (let off = 0; off < out.length; off += 4) {
    const word = state.generate32bit();
    for (let j = 0; j < 4 && off + j < out.length; j++) out[off + j] = word >>> (24 - 8 * j);
  }
  return maskTail(out, n);
}
function xor(a, b, n = a.length * 8) {
  const out = new Uint8Array(Math.ceil(n / 8));
  for (let i = 0; i < out.length; i++) out[i] = a[i] ^ b[i];
  return maskTail(out, n);
}
function multiply(x, h) {
  let z = 0n, u = h;
  for (let i = 127n; i >= 0n; i--) {
    if ((x >> i) & 1n) z ^= u;
    u = (u >> 1n) ^ ((u & 1n) ? REDUCTION : 0n);
  }
  return z;
}
function bigintBytes(n) {
  const out = new Uint8Array(16);
  for (let i = 15; i >= 0; i--) { out[i] = Number(n & 255n); n >>= 8n; }
  return out;
}
function blockNumber(bytes, offset = 0) {
  let n = 0n;
  for (let i = 0; i < 16; i++) n = (n << 8n) | BigInt(bytes[offset + i] || 0);
  return n;
}
/** GHASH_H(Partition(A)||Partition(X)||L_A||L_X), §5.3–5.4. */
export function zucAeadHash(h, aad, data, { aadBits, dataBits } = {}) {
  fixed(h, 'H');
  const a = bits(aad, aadBits, 'AAD'), p = bits(data, dataBits, 'data');
  const key = blockNumber(h); let y = 0n;
  for (const value of [aad, data]) for (let off = 0; off < value.length; off += 16) y = multiply(y ^ blockNumber(value, off), key);
  y = multiply(y ^ ((BigInt(a) << 64n) | BigInt(p)), key);
  return bigintBytes(y);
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
  const p = validate(data, key, iv, h, aad, options), reserved = 4 * Math.ceil(p.tagBits / 32);
  const ciphertext = xor(data, stream(key, iv, p.dataBits, reserved), p.dataBits);
  const tag = xor(stream(key, iv, p.tagBits), prefix(zucAeadHash(h, aad, ciphertext, p), p.tagBits), p.tagBits);
  return { ciphertext, tag, bitLength: p.dataBits, tagBits: p.tagBits };
}
export function zucGxmDecrypt(ciphertext, tag, key, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(ciphertext, key, iv, h, aad, options), reserved = 4 * Math.ceil(p.tagBits / 32);
  const expected = xor(stream(key, iv, p.tagBits), prefix(zucAeadHash(h, aad, ciphertext, p), p.tagBits), p.tagBits);
  verifyTag(tag, expected, p.tagBits);
  return xor(ciphertext, stream(key, iv, p.dataBits, reserved), p.dataBits);
}
function syntheticIv(hashOrTag, iv) {
  const padded = new Uint8Array(16); padded.set(hashOrTag);
  return xor(padded, iv);
}
export function zucMurEncrypt(data, key, key2, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(data, key, iv, h, aad, options); fixed(key2, 'K2');
  const tag = stream(key2, syntheticIv(zucAeadHash(h, aad, data, p), iv), p.tagBits);
  const ciphertext = xor(data, stream(key, syntheticIv(tag, iv), p.dataBits), p.dataBits);
  return { ciphertext, tag, bitLength: p.dataBits, tagBits: p.tagBits };
}
export function zucMurDecrypt(ciphertext, tag, key, key2, iv, h, aad = new Uint8Array(), options = {}) {
  const p = validate(ciphertext, key, iv, h, aad, options); fixed(key2, 'K2'); bits(tag, p.tagBits, 'tag');
  const plaintext = xor(ciphertext, stream(key, syntheticIv(tag, iv), p.dataBits), p.dataBits);
  try {
    const expected = stream(key2, syntheticIv(zucAeadHash(h, aad, plaintext, p), iv), p.tagBits);
    verifyTag(tag, expected, p.tagBits);
    return plaintext;
  } catch (e) { plaintext.fill(0); throw e; }
}
