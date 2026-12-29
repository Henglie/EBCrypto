/**
 * AEGIS AEAD / AEGISMAC: RFC 10032 (September 2026), §§3–9 and Appendix A.
 * https://www.rfc-editor.org/rfc/rfc10032.html
 * AEGIS-256-SIV is a separate construction, matching fzxx/AEGIS siv.go at
 * https://github.com/fzxx/AEGIS/blob/5e5dfdc177c2e846d847c9a08702f324093bd84da46865944049282defb8bfc2/siv.go
 * Use a fresh nonce for each ordinary AEAD seal under a given key. SIV is
 * deterministic; supply an empty nonce. Treat MAC and AEAD keys as separate.
 * No secret-indexed lookup. JS does not guarantee constant time or physical
 * erasure; buffer clearing here is best effort. Calls are synchronous.
 */

const MAX_BYTES = 1 << 20; // combined data + AD, including SIV framing
const MAX_PARTS = 1024;
const MODES = new Map([
  ['128l', [16, 1]], ['128x2', [16, 2]], ['128x4', [16, 4]],
  ['256', [32, 1]], ['256x2', [32, 2]], ['256x4', [32, 4]],
  ['256-siv', [64, 1]],
]);
const C0 = [0x02010100, 0x0d080503, 0x59372215, 0x6279e990];
const C1 = [0x55183ddb, 0xf12fc26d, 0x42311120, 0xdd28b573];
const SIV_NONCE = new Uint8Array(32);
SIV_NONCE.set([65, 69, 71, 73, 83, 45, 50, 53, 54, 45, 83, 73, 86, 45, 84, 65, 71]); // AEGIS-256-SIV-TAG

const typed = Object.getPrototypeOf(Uint8Array.prototype);
const getter = (obj, name) => Object.getOwnPropertyDescriptor(obj, name).get;
const getType = getter(typed, Symbol.toStringTag);
const getBuffer = getter(typed, 'buffer');
const getOffset = getter(typed, 'byteOffset');
const getLength = getter(typed, 'byteLength');
const getBufferLength = getter(ArrayBuffer.prototype, 'byteLength');

function bytes(value, name, size) {
  if (getType.call(value) !== 'Uint8Array') throw new TypeError(`${name} must be Uint8Array`);
  const buffer = getBuffer.call(value);
  try {
    getBufferLength.call(buffer); // reject shared backing stores (TOCTOU during auth)
    value = new Uint8Array(buffer, getOffset.call(value), getLength.call(value));
  } catch {
    throw new TypeError(`${name} must have an attached, non-shared buffer`);
  }
  if (size !== undefined && value.length !== size) throw new RangeError(`${name} must be ${size} bytes`);
  return value;
}

function tagLength(size, siv) {
  if (size !== 32 && (siv || size !== 16)) {
    throw new RangeError(siv ? 'AEGIS-256-SIV tag must be 32 bytes' : 'AEGIS tag must be 16 or 32 bytes');
  }
}

function params(variant, key, nonce, size, mac = false) {
  const mode = MODES.get(variant);
  if (!mode) throw new RangeError('Unknown AEGIS variant');
  const [keySize, lanes] = mode;
  const siv = keySize === 64;
  if (siv && mac) throw new RangeError('AEGIS-256-SIV has no standalone MAC');
  tagLength(size, siv);
  return { key: bytes(key, 'key', keySize), nonce: bytes(nonce, 'nonce', siv ? 0 : keySize),
    wide: keySize === 16, lanes, siv };
}

function bounded(length) {
  if (length > MAX_BYTES) throw new RangeError(`AEGIS input exceeds ${MAX_BYTES} bytes`);
  return length;
}

function associated(aad, length, siv) {
  if (!siv) {
    const ad = bytes(aad, 'aad');
    bounded(length + ad.length);
    return ad;
  }
  if (!Array.isArray(aad)) {
    const ad = bytes(aad, 'aad');
    aad = ad.length ? [ad] : [];
  }
  const count = aad.length;
  if (count > MAX_PARTS) throw new RangeError(`AEGIS-256-SIV allows at most ${MAX_PARTS} AD parts`);
  const parts = [];
  let total = bounded(length + 8);
  for (let i = 0; i < count; i++) {
    const part = Object.getOwnPropertyDescriptor(aad, i);
    const ad = bytes(part?.value, `aad[${i}]`);
    total = bounded(total + ad.length + 8);
    parts.push(ad);
  }
  return { parts, total };
}

// Four independent GF(2^8) bytes in one word. Multiplication masks select
// bits without indexing by their values; square is the linear basis map.
const ONES = 0x01010101;
function xtime(x) {
  return ((x << 1) & 0xfefefefe) ^ (((x >>> 7) & ONES) * 0x1b);
}
function multiply(a, b) {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    r ^= a & ((b & ONES) * 255);
    a = xtime(a);
    b >>>= 1; // only the lane low bits are read, and only for 8 steps
  }
  return r;
}
function square(x) {
  return (x & ONES) ^ (((x >>> 1) & ONES) * 0x04) ^ (((x >>> 2) & ONES) * 0x10) ^
    (((x >>> 3) & ONES) * 0x40) ^ (((x >>> 4) & ONES) * 0x1b) ^ (((x >>> 5) & ONES) * 0x6c) ^
    (((x >>> 6) & ONES) * 0xab) ^ (((x >>> 7) & ONES) * 0x9a);
}
function rolByte(x) {
  return ((x << 1) & 0xfefefefe) | ((x >>> 7) & ONES);
}
function subBytes(x) {
  // Invert as x^254 (0 maps to 0), then AES affine transform.
  const x2 = square(x);
  const x3 = multiply(x2, x);
  const x12 = square(square(x3));
  const x15 = multiply(x12, x3);
  const x240 = square(square(square(square(x15))));
  const inv = multiply(multiply(x240, x12), x2);
  const r1 = rolByte(inv), r2 = rolByte(r1), r3 = rolByte(r2);
  return inv ^ r1 ^ r2 ^ r3 ^ rolByte(r3) ^ 0x63636363;
}
function ror8(x) {
  return (x >>> 8) | (x << 24);
}
function mixColumn(x) {
  const t = x ^ ((x >>> 16) | (x << 16));
  return x ^ t ^ ror8(t) ^ xtime(x ^ ror8(x));
}
function column(a, b, c, d) {
  return (a & 0xff) | (b & 0xff00) | (c & 0xff0000) | (d & 0xff000000);
}
function aesRound(s, input, roundKey, out) {
  const a = subBytes(s[input]), b = subBytes(s[input + 1]);
  const c = subBytes(s[input + 2]), d = subBytes(s[input + 3]);
  out[roundKey]     = mixColumn(column(a, b, c, d)) ^ s[roundKey];
  out[roundKey + 1] = mixColumn(column(b, c, d, a)) ^ s[roundKey + 1];
  out[roundKey + 2] = mixColumn(column(c, d, a, b)) ^ s[roundKey + 2];
  out[roundKey + 3] = mixColumn(column(d, a, b, c)) ^ s[roundKey + 3];
}

class State {
  constructor(wide, lanes, key, nonce) {
    this.wide = wide; // 128L family has two 16-byte words per lane per update
    this.lanes = lanes;
    this.stride = wide ? 32 : 24; // state words per lane
    this.half = 4 * lanes;
    this.rate = (wide ? 32 : 16) * lanes;
    this.s = new Uint32Array(this.stride * lanes);
    this.next = new Uint32Array(this.s.length);
    this.packet = new Uint32Array(this.rate / 4);
    this.block = new Uint8Array(this.rate);
    this.view = new DataView(this.block.buffer);
    this.init(key, nonce);
  }

  // State: lane-major. RFC input: M0 for all lanes, then (128L) M1 for all lanes.
  update(active = this.lanes) {
    const {s, next, packet, stride, half, wide} = this;
    for (let lane = 0; lane < active; lane++) {
      const off = lane * stride;
      aesRound(s, off + stride - 4, off, next);
      for (let j = 4; j < stride; j += 4) aesRound(s, off + j - 4, off + j, next);
      for (let j = 0; j < 4; j++) next[off + j] ^= packet[4*lane + j];
      if (wide) for (let j = 0; j < 4; j++) next[off + 16 + j] ^= packet[half + 4*lane + j];
    }
    this.s = next;
    this.next = s;
  }

  init(key, nonce) {
    const {wide, lanes, stride, half, packet} = this;
    const k = new DataView(key.buffer, key.byteOffset, key.length);
    const n = new DataView(nonce.buffer, nonce.byteOffset, nonce.length);
    for (let lane = 0; lane < lanes; lane++) {
      const i = lane * stride;
      for (let j = 0; j < 4; j++) {
        const k0 = k.getUint32(4*j, true), n0 = n.getUint32(4*j, true);
        this.s[i+j] = k0 ^ n0;
        if (wide) {
          this.s[i+4+j] = C1[j];
          this.s[i+8+j] = C0[j];
          this.s[i+12+j] = C1[j];
          this.s[i+16+j] = k0 ^ n0;
          this.s[i+20+j] = k0 ^ C0[j];
          this.s[i+24+j] = k0 ^ C1[j];
          this.s[i+28+j] = k0 ^ C0[j];
          packet[4*lane+j] = n0;
          packet[half+4*lane+j] = k0;
        } else {
          const k1 = k.getUint32(16 + 4*j, true), n1 = n.getUint32(16 + 4*j, true);
          this.s[i+4+j] = k1 ^ n1;
          this.s[i+8+j] = C1[j];
          this.s[i+12+j] = C0[j];
          this.s[i+16+j] = k0 ^ C0[j];
          this.s[i+20+j] = k1 ^ C1[j];
        }
      }
    }
    for (let step = 0; step < (wide ? 10 : 16); step++) {
      for (let lane = 0; lane < lanes; lane++) {
        const ctx = lane | ((lanes - 1) << 8);
        this.s[lane*stride + 12] ^= ctx;
        this.s[lane*stride + stride - 4] ^= ctx;
        if (!wide) {
          const off = (step & 1) * 16;
          for (let j = 0; j < 4; j++) {
            const kw = k.getUint32(off + 4*j, true);
            packet[4*lane+j] = step & 2 ? kw ^ n.getUint32(off + 4*j, true) : kw;
          }
        }
      }
      this.update();
    }
  }

  absorbBlock(active = this.lanes) {
    for (let j = 0; j < this.packet.length; j++) this.packet[j] = this.view.getUint32(4*j, true);
    this.update(active);
  }

  absorb(data) {
    for (let off = 0; off < data.length; off += this.rate) {
      const chunk = data.subarray(off, off + this.rate);
      this.block.set(chunk);
      if (chunk.length !== this.rate) this.block.fill(0, chunk.length);
      this.absorbBlock();
    }
  }

  mask() {
    const {s, wide, lanes, stride, view} = this;
    for (let lane = 0; lane < lanes; lane++) {
      for (let j = 0; j < 4; j++) {
        const i = lane*stride + j;
        const z = s[i+4] ^ (s[i+8] & s[i+12]);
        view.setUint32(16*lane + 4*j, wide ? z ^ s[i+24] : z ^ s[i+16] ^ s[i+20], true);
        if (wide) view.setUint32(16*(lanes+lane) + 4*j, s[i+8] ^ s[i+20] ^ (s[i+24] & s[i+28]), true);
      }
    }
  }

  transform(input, output, decrypt) {
    const {rate, block} = this;
    for (let off = 0; off < input.length; off += rate) {
      const count = Math.min(input.length - off, rate);
      this.mask();
      for (let j = 0; j < count; j++) {
        const b = input[off+j];
        output[off+j] = b ^ block[j];
        block[j] = decrypt ? output[off+j] : b; // absorb plaintext, not ciphertext
      }
      if (count !== rate) block.fill(0, count); // zero the tail after decryption
      this.absorbBlock();
    }
  }

  mixLengths(first, second, active = this.lanes) {
    const {wide, stride, packet, half} = this;
    const hi0 = Math.floor(first / 0x100000000), hi1 = Math.floor(second / 0x100000000);
    const base = wide ? 8 : 12;
    for (let lane = 0; lane < active; lane++) {
      const p = 4*lane, t = lane*stride + base;
      packet[p]     = this.s[t]     ^ first;
      packet[p + 1] = this.s[t + 1] ^ hi0;
      packet[p + 2] = this.s[t + 2] ^ second;
      packet[p + 3] = this.s[t + 3] ^ hi1;
      if (wide) packet.copyWithin(half + p, p, p + 4);
    }
    for (let r = 0; r < 7; r++) this.update(active);
  }

  xorLaneTag(lane, out, off, size) {
    const {s, wide, stride} = this;
    const split = wide ? 4 : 3, i = lane * stride;
    const end = size === 16 && wide ? 7 : 2*split;
    for (let j = 0; j < 4; j++) {
      let a = 0, b = 0;
      for (let k = 0; k < split; k++) a ^= s[i + 4*k + j];
      for (let k = split; k < end; k++) b ^= s[i + 4*k + j];
      out.setUint32(off + 4*j, out.getUint32(off + 4*j, true) ^ (size === 16 ? a ^ b : a), true);
      if (size === 32) out.setUint32(off + 16 + 4*j, out.getUint32(off + 16 + 4*j, true) ^ b, true);
    }
  }

  aeadTag(adLength, dataLength, size) {
    this.mixLengths(adLength*8, dataLength*8);
    const tag = new Uint8Array(size), view = new DataView(tag.buffer);
    for (let lane = 0; lane < this.lanes; lane++) this.xorLaneTag(lane, view, 0, size);
    return tag;
  }

  macTag(length, size) {
    const {wide, lanes, block} = this;
    this.mixLengths(length*8, size*8);
    if (lanes > 1) {
      // RFC §§8.3.2/8.4.2: only 128X's short MAC includes lane zero.
      const start = wide && size === 16 ? 0 : 1;
      const tags = new Uint8Array((lanes - start) * size);
      const view = new DataView(tags.buffer);
      try {
        for (let lane = start; lane < lanes; lane++) this.xorLaneTag(lane, view, (lane-start)*size, size);
        block.fill(0);
        for (let off = 0; off < tags.length; off += wide ? 32 : 16) {
          block.set(tags.subarray(off, off + 16));
          if (wide) block.set(tags.subarray(off + 16, off + 32), 16*lanes);
          this.absorbBlock(1);
        }
        this.mixLengths(lanes, size*8, 1); // D is a count, not a bit length
      } finally {
        tags.fill(0);
      }
    }
    const tag = new Uint8Array(size);
    this.xorLaneTag(0, new DataView(tag.buffer), 0, size);
    return tag;
  }

  wipe() {
    this.s.fill(0);
    this.next.fill(0);
    this.packet.fill(0);
    this.block.fill(0);
  }
}

function sivTag(key, data, {parts, total}) {
  const state = new State(false, 1, key, SIV_NONCE);
  const {block} = state;
  const header = new Uint8Array(8), view = new DataView(header.buffer);
  let pos = 0;
  function absorbChunk(chunk) {
    for (let off = 0; off < chunk.length;) {
      const len = Math.min(16 - pos, chunk.length - off);
      block.set(chunk.subarray(off, off + len), pos);
      pos += len;
      off += len;
      if (pos === 16) {
        state.absorbBlock();
        pos = 0;
      }
    }
  }
  function part(value) {
    // LE64 bit length; high word is zero under MAX_BYTES.
    view.setUint32(0, value.length*8, true);
    absorbChunk(header);
    absorbChunk(value);
  }
  try {
    for (const ad of parts) part(ad);
    part(data);
    if (pos) {
      block.fill(0, pos);
      state.absorbBlock();
    }
    return state.macTag(total, 32);
  } finally {
    state.wipe();
  }
}

function sivTransform(key, tag, input, output, decrypt) {
  // RFC AEGIS-256 transform with no AEAD AD/finalization: the SIV tag
  // authenticates the framed parts and doubles as the encryption nonce.
  const state = new State(false, 1, key, tag);
  try {
    state.transform(input, output, decrypt);
  } finally {
    state.wipe();
  }
}

/** Returns fresh ciphertext and tag arrays (tagSize is in bytes). */
export function aegisSeal(variant, key, nonce, message, aad, tagSize = 32) {
  const p = params(variant, key, nonce, tagSize);
  const input = bytes(message, 'message');
  const ad = associated(aad, input.length, p.siv);
  const ciphertext = new Uint8Array(input.length);
  if (p.siv) {
    const tag = sivTag(p.key.subarray(0, 32), input, ad);
    sivTransform(p.key.subarray(32), tag, input, ciphertext, false);
    return {ciphertext, tag};
  }
  const state = new State(p.wide, p.lanes, p.key, p.nonce);
  try {
    state.absorb(ad);
    state.transform(input, ciphertext, false);
    return {ciphertext, tag: state.aeadTag(ad.length, input.length, tagSize)};
  } finally {
    state.wipe();
  }
}

/** Returns authenticated plaintext or throws. On failure, clears tentative plaintext. */
export function aegisOpen(variant, key, nonce, ciphertext, tag, aad) {
  const supplied = bytes(tag, 'tag');
  const p = params(variant, key, nonce, supplied.length);
  const input = bytes(ciphertext, 'ciphertext');
  const ad = associated(aad, input.length, p.siv);
  const plain = new Uint8Array(input.length);
  let expected;
  try {
    if (p.siv) {
      sivTransform(p.key.subarray(32), supplied, input, plain, true);
      expected = sivTag(p.key.subarray(0, 32), plain, ad);
    } else {
      const state = new State(p.wide, p.lanes, p.key, p.nonce);
      try {
        state.absorb(ad);
        state.transform(input, plain, true);
        expected = state.aeadTag(ad.length, plain.length, supplied.length);
      } finally {
        state.wipe();
      }
    }
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ supplied[i];
    if (diff !== 0) {
      const error = new Error('AEGIS authentication failed');
      error.code = 'AEGIS_AUTH_FAILED';
      throw error;
    }
    return plain;
  } catch (error) {
    plain.fill(0);
    throw error;
  } finally {
    expected?.fill(0);
  }
}

/** RFC 10032 AEGISMAC (all variants except SIV). Returns a fresh tag. */
export function aegisMac(variant, key, nonce, message, tagSize = 32) {
  const p = params(variant, key, nonce, tagSize, true);
  const input = bytes(message, 'message');
  bounded(input.length);
  const state = new State(p.wide, p.lanes, p.key, p.nonce);
  try {
    state.absorb(input);
    return state.macTag(input.length, tagSize);
  } finally {
    state.wipe();
  }
}
