/*
 * tlsKeyDerive.js — TLS / TLCP PRF、主密钥（含 EMS）与会话密钥块派生（cat:'modern'）。
 *
 * 标准依据：
 *   - RFC 5246 §5 / §6.3：TLS 1.2 PRF（基于单一摘要的 P_hash(secret, label || seed)）与密钥块切分
 *   - RFC 4346 §5 / RFC 2246 §5：TLS 1.0 / 1.1 分裂 PRF（MD5 ⊕ SHA-1，L_S1 = L_S2 = ceil(L/2)）
 *   - RFC 7627 §3 / §4：Extended Master Secret (EMS)，"extended master secret" || Hash(handshake_messages)
 *   - RFC 5288 §3：AEAD（GCM）密钥块布局（mac_key_length = 0，fixed_iv_length = 4 salt）
 *   - GM/T 0024-2014 / GB/T 38636-2020（TLCP 1.1）：基于 SM3 的 PRF、主密钥、EMS 与 SM4-CBC-SM3 / SM4-GCM-SM3 密钥扩展
 *   - RFC 8998：SM4-GCM / SM4-CCM 套件参数参考
 *
 * 纯 JS、零 UI/DOM 依赖、零随机数；仅复用仓内 pure-core 原语。
 */
import { register } from "./registry.js";
import { hexToBytes, bytesToHex, b64ToBytes } from "./bytesIo.js";
import { md5Bytes, sha1Bytes } from "./hash.js";
import { sm3Bytes } from "./hashExt.js";
import { sha256HexBytes } from "./smModuleGate.js";

const TE = new TextEncoder();

// ============================================================
// 纯 JS 同步 FIPS 180-4 摘要（SHA-224 / SHA-384 / SHA-512）
// SHA-256 直接复用 smModuleGate.sha256HexBytes；MD5 / SHA-1 复用 hash.js；SM3 复用 hashExt.js。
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
const SHA224_IV = [
  0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939,
  0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4,
];

function sha224Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const len = bytes.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = (len + 9 + 63) & ~63;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(paddedLen - 8, bitLenHi, false);
  dv.setUint32(paddedLen - 4, bitLenLo, false);

  let [h0, h1, h2, h3, h4, h5, h6, h7] = SHA224_IV;
  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const out = new Uint8Array(28);
  const words = [h0, h1, h2, h3, h4, h5, h6];
  for (let i = 0; i < 28; i++) out[i] = (words[i >> 2] >>> (24 - (i & 3) * 8)) & 0xff;
  return out;
}

const SHA512_K = [
  0x428a2f98d728ae22n, 0x7137449123ef65cdn, 0xb5c0fbcfec4d3b2fn, 0xe9b5dba58189dbbcn,
  0x3956c25bf348b538n, 0x59f111f1b605d019n, 0x923f82a4af194f9bn, 0xab1c5ed5da6d8118n,
  0xd807aa98a3030242n, 0x12835b0145706fben, 0x243185be4ee4b28cn, 0x550c7dc3d5ffb4e2n,
  0x72be5d74f27b896fn, 0x80deb1fe3b1696b1n, 0x9bdc06a725c71235n, 0xc19bf174cf692694n,
  0xe49b69c19ef14ad2n, 0xefbe4786384f25e3n, 0x0fc19dc68b8cd5b5n, 0x240ca1cc77ac9c65n,
  0x2de92c6f592b0275n, 0x4a7484aa6ea6e483n, 0x5cb0a9dcbd41fbd4n, 0x76f988da831153b5n,
  0x983e5152ee66dfabn, 0xa831c66d2db43210n, 0xb00327c898fb213fn, 0xbf597fc7beef0ee4n,
  0xc6e00bf33da88fc2n, 0xd5a79147930aa725n, 0x06ca6351e003826fn, 0x142929670a0e6e70n,
  0x27b70a8546d22ffcn, 0x2e1b21385c26c926n, 0x4d2c6dfc5ac42aedn, 0x53380d139d95b3dfn,
  0x650a73548baf63den, 0x766a0abb3c77b2a8n, 0x81c2c92e47edaee6n, 0x92722c851482353bn,
  0xa2bfe8a14cf10364n, 0xa81a664bbc423001n, 0xc24b8b70d0f89791n, 0xc76c51a30654be30n,
  0xd192e819d6ef5218n, 0xd69906245565a910n, 0xf40e35855771202an, 0x106aa07032bbd1b8n,
  0x19a4c116b8d2d0c8n, 0x1e376c085141ab53n, 0x2748774cdf8eeb99n, 0x34b0bcb5e19b48a8n,
  0x391c0cb3c5c95a63n, 0x4ed8aa4ae3418acbn, 0x5b9cca4f7763e373n, 0x682e6ff3d6b2b8a3n,
  0x748f82ee5defb2fcn, 0x78a5636f43172f60n, 0x84c87814a1f0ab72n, 0x8cc702081a6439ecn,
  0x90befffa23631e28n, 0xa4506cebde82bde9n, 0xbef9a3f7b2c67915n, 0xc67178f2e372532bn,
  0xca273eceea26619cn, 0xd186b8c721c0c207n, 0xeada7dd6cde0eb1en, 0xf57d4f7fee6ed178n,
  0x06f067aa72176fban, 0x0a637dc5a2c898a6n, 0x113f9804bef90daen, 0x1b710b35131c471bn,
  0x28db77f523047d84n, 0x32caab7b40c72493n, 0x3c9ebe0a15c9bebcn, 0x431d67c49c100d4cn,
  0x4cc5d4becb3e42b6n, 0x597f299cfc657e2an, 0x5fcb6fab3ad6faecn, 0x6c44198c4a475817n,
];
const SHA384_IV = [
  0xcbbb9d5dc1059ed8n, 0x629a292a367cd507n, 0x9159015a3070dd17n, 0x152fecd8f70e5939n,
  0x67332667ffc00b31n, 0x8eb44a8768581511n, 0xdb0c2e0d64f98fa7n, 0x47b5481dbefa4fa4n,
];
const SHA512_IV = [
  0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
];
const MASK64 = 0xffffffffffffffffn;
const rotr64 = (x, n) => ((x >> n) | (x << (64n - n))) & MASK64;

function sha512FamilyBytes(input, iv, outBytes) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const bitLen = BigInt(bytes.length) * 8n;
  const padZeros = (128 - ((bytes.length + 17) % 128)) % 128;
  const padded = new Uint8Array(bytes.length + 1 + padZeros + 16);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  for (let i = 0; i < 16; i++) padded[padded.length - 1 - i] = Number((bitLen >> BigInt(8 * i)) & 0xffn);
  const H = iv.slice();
  const w = new Array(80).fill(0n);
  const dv = new DataView(padded.buffer);
  for (let off = 0; off < padded.length; off += 128) {
    for (let t = 0; t < 16; t++) w[t] = dv.getBigUint64(off + t * 8, false);
    for (let t = 16; t < 80; t++) {
      const s0 = rotr64(w[t - 15], 1n) ^ rotr64(w[t - 15], 8n) ^ (w[t - 15] >> 7n);
      const s1 = rotr64(w[t - 2], 19n) ^ rotr64(w[t - 2], 61n) ^ (w[t - 2] >> 6n);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) & MASK64;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 80; t++) {
      const S1 = rotr64(e, 14n) ^ rotr64(e, 18n) ^ rotr64(e, 41n);
      const ch = (e & f) ^ (~e & MASK64 & g);
      const t1 = (h + S1 + ch + SHA512_K[t] + w[t]) & MASK64;
      const S0 = rotr64(a, 28n) ^ rotr64(a, 34n) ^ rotr64(a, 39n);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) & MASK64;
      h = g; g = f; f = e; e = (d + t1) & MASK64;
      d = c; c = b; b = a; a = (t1 + t2) & MASK64;
    }
    H[0] = (H[0] + a) & MASK64; H[1] = (H[1] + b) & MASK64;
    H[2] = (H[2] + c) & MASK64; H[3] = (H[3] + d) & MASK64;
    H[4] = (H[4] + e) & MASK64; H[5] = (H[5] + f) & MASK64;
    H[6] = (H[6] + g) & MASK64; H[7] = (H[7] + h) & MASK64;
  }
  const out = new Uint8Array(outBytes);
  for (let i = 0; i < outBytes; i++) out[i] = Number((H[i >> 3] >> BigInt(56 - (i & 7) * 8)) & 0xffn);
  return out;
}

// ============================================================
// 哈希表 / HMAC（RFC 2104）
// ============================================================
export const PRF_HASH_SPECS = Object.freeze({
  SM3: { name: "SM3", blockLen: 64, digestLen: 32, fn: (b) => sm3Bytes(b, 64, 256) },
  "SHA-256": { name: "SHA-256", blockLen: 64, digestLen: 32, fn: (b) => hexToBytes(sha256HexBytes(b)) },
  "SHA-384": { name: "SHA-384", blockLen: 128, digestLen: 48, fn: (b) => sha512FamilyBytes(b, SHA384_IV, 48) },
  "SHA-512": { name: "SHA-512", blockLen: 128, digestLen: 64, fn: (b) => sha512FamilyBytes(b, SHA512_IV, 64) },
  "SHA-224": { name: "SHA-224", blockLen: 64, digestLen: 28, fn: (b) => sha224Bytes(b) },
  "SHA-1": { name: "SHA-1", blockLen: 64, digestLen: 20, fn: (b) => sha1Bytes(b, 80) },
  MD5: { name: "MD5", blockLen: 64, digestLen: 16, fn: (b) => md5Bytes(b) },
});

const PRF_ALG_ALIASES = Object.freeze({
  sm3: "SM3",
  sha256: "SHA-256",
  sha384: "SHA-384",
  sha512: "SHA-512",
  sha224: "SHA-224",
  sha1: "SHA-1",
  md5: "MD5",
  md5sha1: "MD5+SHA1",
  tls10: "MD5+SHA1",
  tls11: "MD5+SHA1",
  "tls10/11": "MD5+SHA1",
  tls1011: "MD5+SHA1",
  split: "MD5+SHA1",
});

export function normalizePrfAlg(hashAlg = "SHA-256") {
  const raw = String(hashAlg == null ? "SHA-256" : hashAlg).trim();
  const compact = raw.toLowerCase().replace(/[\s_⊕^+-]+/g, "").replace(/\./g, "").replace(/\//g, "");
  const mapped = PRF_ALG_ALIASES[compact];
  if (mapped) return mapped;
  throw new Error(
    `不支持的 TLS/TLCP PRF 哈希算法 "${raw}"（支持：SM3, SHA-256, SHA-384, SHA-512, SHA-224, SHA-1, MD5, MD5+SHA1）`
  );
}

export function hashBytes(hashAlg, msg) {
  const alg = normalizePrfAlg(hashAlg);
  const data = toUint8(msg, "msg");
  if (alg === "MD5+SHA1") {
    return concatBytes(md5Bytes(data), sha1Bytes(data, 80));
  }
  return PRF_HASH_SPECS[alg].fn(data);
}

export function hmacHash(hashAlg, key, msg) {
  const alg = normalizePrfAlg(hashAlg);
  const spec = PRF_HASH_SPECS[alg];
  if (!spec) throw new Error(`hmacHash 需要单一摘要算法（当前 "${hashAlg}"）`);
  const kRaw = toUint8(key, "key");
  const m = toUint8(msg, "msg");
  const blockLen = spec.blockLen;
  const k = kRaw.length > blockLen ? spec.fn(kRaw) : kRaw;
  const kPad = new Uint8Array(blockLen);
  kPad.set(k.subarray(0, blockLen));
  const ipad = new Uint8Array(blockLen);
  const opad = new Uint8Array(blockLen);
  for (let i = 0; i < blockLen; i++) {
    ipad[i] = kPad[i] ^ 0x36;
    opad[i] = kPad[i] ^ 0x5c;
  }
  const inner = new Uint8Array(blockLen + m.length);
  inner.set(ipad, 0);
  inner.set(m, blockLen);
  const innerDigest = spec.fn(inner);
  const outer = new Uint8Array(blockLen + innerDigest.length);
  outer.set(opad, 0);
  outer.set(innerDigest, blockLen);
  return spec.fn(outer);
}

// ============================================================
// 字节解析与拼接辅助
// ============================================================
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

function toUint8(val, name = "bytes") {
  if (val instanceof Uint8Array) return val;
  if (val instanceof ArrayBuffer) return new Uint8Array(val);
  if (ArrayBuffer.isView(val)) return new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
  if (Array.isArray(val)) return Uint8Array.from(val);
  if (typeof val === "string") return TE.encode(val);
  throw new Error(`${name} 类型非法，期望 Uint8Array / ArrayBuffer / string`);
}

function parseHexStrict(val, name) {
  const clean = String(val == null ? "" : val).trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!clean) return new Uint8Array(0);
  return hexToBytes(clean);
}

function parseFlexBytes(val, name, { defaultEnc = "hex", allowEmpty = true } = {}) {
  if (val == null) {
    if (!allowEmpty) throw new Error(`${name} 不能为空`);
    return new Uint8Array(0);
  }
  if (val instanceof Uint8Array) {
    if (!allowEmpty && val.length === 0) throw new Error(`${name} 不能为空`);
    return val;
  }
  if (val instanceof ArrayBuffer || ArrayBuffer.isView(val)) {
    const u8 = toUint8(val, name);
    if (!allowEmpty && u8.length === 0) throw new Error(`${name} 不能为空`);
    return u8;
  }
  if (typeof val === "object" && val.masterSecret instanceof Uint8Array) {
    return val.masterSecret;
  }
  const s = String(val);
  if (!s.trim() && s.length === 0) {
    if (!allowEmpty) throw new Error(`${name} 不能为空`);
    return new Uint8Array(0);
  }
  if (defaultEnc === "hex") {
    const b = parseHexStrict(s, name);
    if (!allowEmpty && b.length === 0) throw new Error(`${name} 不能为空`);
    return b;
  }
  if (defaultEnc === "base64") {
    const b = b64ToBytes(s);
    if (!allowEmpty && b.length === 0) throw new Error(`${name} 不能为空`);
    return b;
  }
  if (defaultEnc === "latin1") {
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    if (!allowEmpty && out.length === 0) throw new Error(`${name} 不能为空`);
    return out;
  }
  const out = TE.encode(s);
  if (!allowEmpty && out.length === 0) throw new Error(`${name} 不能为空`);
  return out;
}

// ============================================================
// P_hash(secret, seed) 与 TLS / TLCP PRF
// ============================================================
function pHashExpand(hashAlg, secret, seed, targetLen, fixedRounds = 0) {
  const spec = PRF_HASH_SPECS[hashAlg];
  const digestLen = spec.digestLen;
  if (fixedRounds > 0) {
    if (!Number.isInteger(fixedRounds) || fixedRounds < 1 || fixedRounds > 4096) {
      throw new Error(`iterations 须为 1..4096 的整数（当前 ${fixedRounds}）`);
    }
    if (targetLen > 0 && fixedRounds * digestLen < targetLen) {
      throw new Error(`iterations=${fixedRounds} 最多产出 ${fixedRounds * digestLen} 字节，不足 outLen=${targetLen}`);
    }
  }
  const effectiveOutLen = targetLen != null ? targetLen : (fixedRounds > 0 ? fixedRounds * digestLen : 0);
  if (effectiveOutLen === 0 && fixedRounds === 0) {
    return { bytes: new Uint8Array(0), rounds: [] };
  }
  const minRounds = Math.ceil(effectiveOutLen / digestLen);
  const totalRounds = Math.max(minRounds, fixedRounds || 0);
  const chunks = [];
  const rounds = [];
  let a = hmacHash(hashAlg, secret, seed); // A(1) = HMAC(secret, seed)
  for (let i = 1; i <= totalRounds; i++) {
    const block = hmacHash(hashAlg, secret, concatBytes(a, seed));
    chunks.push(block);
    rounds.push({ index: i, aHex: bytesToHex(a), blockHex: bytesToHex(block) });
    if (i < totalRounds) a = hmacHash(hashAlg, secret, a);
  }
  const full = concatBytes(...chunks);
  return {
    bytes: effectiveOutLen >= 0 ? full.subarray(0, effectiveOutLen) : full,
    rounds,
  };
}

/**
 * 完整 PRF 计算（带轮次明细），供 pure API 与 UI 共享。
 */
export function tlsPrfDetailed(secret, label, seed, outLen, hashAlg = "SHA-256", opts = {}) {
  const alg = normalizePrfAlg(hashAlg);
  const secretBytes = parseFlexBytes(secret ?? new Uint8Array(0), "secret", { defaultEnc: opts.secretEnc || "hex", allowEmpty: true });
  const labelBytes = label instanceof Uint8Array
    ? label
    : parseFlexBytes(label ?? "", "label", { defaultEnc: opts.labelEnc || "utf8", allowEmpty: true });
  const seedBytes = parseFlexBytes(seed ?? new Uint8Array(0), "seed", { defaultEnc: opts.seedEnc || "hex", allowEmpty: true });

  const iterations = opts.iterations != null && opts.iterations !== "" ? Number(opts.iterations) : 0;
  if (!Number.isInteger(iterations) || iterations < 0 || iterations > 4096) {
    throw new Error(`iterations 须为 0..4096 的整数（当前 ${opts.iterations}）`);
  }

  let len;
  if (outLen === undefined || outLen === null || outLen === "") {
    if (iterations > 0) {
      const unitLen = alg === "MD5+SHA1" ? 20 : PRF_HASH_SPECS[alg].digestLen;
      len = iterations * unitLen;
    } else {
      throw new Error("outLen 不能为空（需要非负整数，上限 1048576）");
    }
  } else {
    len = Number(outLen);
  }
  if (!Number.isInteger(len) || len < 0 || len > 1048576) {
    throw new Error(`outLen 须为 0..1048576 的整数（当前 ${outLen}）`);
  }

  const labelSeed = concatBytes(labelBytes, seedBytes);
  if (alg === "MD5+SHA1") {
    const half = Math.ceil(secretBytes.length / 2);
    const s1 = secretBytes.subarray(0, half);
    const s2 = secretBytes.subarray(Math.floor(secretBytes.length / 2));
    const pMd5 = pHashExpand("MD5", s1, labelSeed, len, iterations);
    const pSha1 = pHashExpand("SHA-1", s2, labelSeed, len, iterations);
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = pMd5.bytes[i] ^ pSha1.bytes[i];
    return {
      hashAlg: alg,
      outLen: len,
      bytes: out,
      hex: bytesToHex(out),
      labelBytes,
      seedBytes,
      labelSeed,
      split: {
        s1Len: s1.length,
        s2Len: s2.length,
        pMd5Hex: bytesToHex(pMd5.bytes),
        pSha1Hex: bytesToHex(pSha1.bytes),
        md5Rounds: pMd5.rounds,
        sha1Rounds: pSha1.rounds,
      },
      rounds: [],
    };
  }

  const expanded = pHashExpand(alg, secretBytes, labelSeed, len, iterations);
  return {
    hashAlg: alg,
    outLen: len,
    bytes: expanded.bytes,
    hex: bytesToHex(expanded.bytes),
    labelBytes,
    seedBytes,
    labelSeed,
    rounds: expanded.rounds,
    split: null,
  };
}

/**
 * 纯函数导出：TLS / TLCP PRF(secret, label, seed, outLen, hashAlg)。
 * @returns {Uint8Array}
 */
export function tlsPrf(secret, label, seed, outLen, hashAlg = "SHA-256", opts = {}) {
  return tlsPrfDetailed(secret, label, seed, outLen, hashAlg, opts).bytes;
}

// ============================================================
// Master Secret（标准 & Extended Master Secret RFC 7627 / GM/T 0024）
// ============================================================
function expectedDigestLen(alg) {
  if (alg === "MD5+SHA1") return 36; // MD5(16) || SHA-1(20)
  return PRF_HASH_SPECS[alg].digestLen;
}

export function deriveTlsMasterSecret({
  preMasterSecret,
  clientRandom,
  serverRandom,
  sessionHash,
  handshakeMessages,
  sessionHashMode = "auto",
  extended = false,
  hashAlg = "SHA-256",
} = {}) {
  const alg = normalizePrfAlg(hashAlg);
  const pms = parseFlexBytes(preMasterSecret, "preMasterSecret", { defaultEnc: "hex", allowEmpty: false });

  if (extended) {
    const expLen = expectedDigestLen(alg);
    let shBytes;
    let source;
    if (handshakeMessages != null && (handshakeMessages instanceof Uint8Array || String(handshakeMessages).trim() !== "")) {
      const hsRaw = parseFlexBytes(handshakeMessages, "handshakeMessages", { defaultEnc: "hex", allowEmpty: false });
      shBytes = hashBytes(alg, hsRaw);
      source = "handshakeMessages-hashed";
    } else {
      const candidate = parseFlexBytes(sessionHash, "sessionHash", { defaultEnc: "hex", allowEmpty: false });
      const mode = String(sessionHashMode || "auto");
      if (mode === "rawHandshake") {
        shBytes = hashBytes(alg, candidate);
        source = "rawHandshake-hashed";
      } else if (mode === "precomputed") {
        if (candidate.length !== expLen) {
          throw new Error(`precomputed session_hash 长度应为 ${expLen} 字节（${alg}），当前 ${candidate.length} 字节`);
        }
        shBytes = candidate;
        source = "precomputed";
      } else {
        if (candidate.length === expLen) {
          shBytes = candidate;
          source = "precomputed";
        } else if (candidate.length > expLen) {
          shBytes = hashBytes(alg, candidate);
          source = "auto-hashed-handshake";
        } else {
          throw new Error(
            `EMS session_hash 长度 ${candidate.length} 字节无效：既不是 ${alg} 摘要（${expLen} 字节），也短于完整握手消息`
          );
        }
      }
    }
    const label = "extended master secret";
    const masterSecret = tlsPrf(pms, label, shBytes, 48, alg);
    return {
      masterSecret,
      masterSecretHex: bytesToHex(masterSecret),
      extended: true,
      hashAlg: alg,
      label,
      seed: shBytes,
      seedHex: bytesToHex(shBytes),
      sessionHash: shBytes,
      sessionHashHex: bytesToHex(shBytes),
      sessionHashSource: source,
    };
  }

  const cr = parseFlexBytes(clientRandom, "clientRandom", { defaultEnc: "hex", allowEmpty: false });
  const sr = parseFlexBytes(serverRandom, "serverRandom", { defaultEnc: "hex", allowEmpty: false });
  if (cr.length !== 32) throw new Error(`clientRandom 须为 32 字节（64 hex），当前 ${cr.length} 字节`);
  if (sr.length !== 32) throw new Error(`serverRandom 须为 32 字节（64 hex），当前 ${sr.length} 字节`);
  const seed = concatBytes(cr, sr);
  const label = "master secret";
  const masterSecret = tlsPrf(pms, label, seed, 48, alg);
  return {
    masterSecret,
    masterSecretHex: bytesToHex(masterSecret),
    extended: false,
    hashAlg: alg,
    label,
    seed,
    seedHex: bytesToHex(seed),
    sessionHash: null,
    sessionHashHex: null,
    sessionHashSource: null,
  };
}

// ============================================================
// Key Block 扩展（RFC 5246 §6.3 / RFC 5288 §3 / GM/T 0024-2014 §6.3）
// ============================================================
export const KEY_SUITE_PRESETS = Object.freeze({
  "SM4-CBC-SM3": { label: "TLCP SM4-CBC-SM3 (GM/T 0024)", hashAlg: "SM3", suiteType: "cbc", encKeyLen: 16, macKeyLen: 32, ivLen: 0 },
  "SM4-GCM-SM3": { label: "TLCP SM4-GCM-SM3 (GM/T 0024 / GB/T 38636)", hashAlg: "SM3", suiteType: "gcm", encKeyLen: 16, macKeyLen: 0, ivLen: 4 },
  "SM4-CCM-SM3": { label: "SM4-CCM-SM3", hashAlg: "SM3", suiteType: "ccm", encKeyLen: 16, macKeyLen: 0, ivLen: 4 },
  "AES-128-GCM-SHA256": { label: "TLS 1.2 AES-128-GCM-SHA256", hashAlg: "SHA-256", suiteType: "gcm", encKeyLen: 16, macKeyLen: 0, ivLen: 4 },
  "AES-256-GCM-SHA384": { label: "TLS 1.2 AES-256-GCM-SHA384", hashAlg: "SHA-384", suiteType: "gcm", encKeyLen: 32, macKeyLen: 0, ivLen: 4 },
  "AES-128-CBC-SHA256": { label: "TLS 1.2 AES-128-CBC-SHA256", hashAlg: "SHA-256", suiteType: "cbc", encKeyLen: 16, macKeyLen: 32, ivLen: 0 },
  "AES-192-CBC-SHA256": { label: "TLS 1.2 AES-192-CBC-SHA256", hashAlg: "SHA-256", suiteType: "cbc", encKeyLen: 24, macKeyLen: 32, ivLen: 0 },
  "AES-256-CBC-SHA256": { label: "TLS 1.2 AES-256-CBC-SHA256", hashAlg: "SHA-256", suiteType: "cbc", encKeyLen: 32, macKeyLen: 32, ivLen: 0 },
  "AES-256-CBC-SHA384": { label: "TLS 1.2 AES-256-CBC-SHA384", hashAlg: "SHA-384", suiteType: "cbc", encKeyLen: 32, macKeyLen: 48, ivLen: 0 },
  "AES-128-CBC-SHA": { label: "TLS 1.2 AES-128-CBC-SHA", hashAlg: "SHA-256", suiteType: "cbc", encKeyLen: 16, macKeyLen: 20, ivLen: 0 },
  "AES-256-CBC-SHA": { label: "TLS 1.2 AES-256-CBC-SHA", hashAlg: "SHA-256", suiteType: "cbc", encKeyLen: 32, macKeyLen: 20, ivLen: 0 },
  "AES-128-CBC-SHA-TLS10": { label: "TLS 1.0 AES-128-CBC-SHA (隐式 16B IV)", hashAlg: "MD5+SHA1", suiteType: "cbc", encKeyLen: 16, macKeyLen: 20, ivLen: 16 },
  "AES-256-CBC-SHA-TLS10": { label: "TLS 1.0 AES-256-CBC-SHA (隐式 16B IV)", hashAlg: "MD5+SHA1", suiteType: "cbc", encKeyLen: 32, macKeyLen: 20, ivLen: 16 },
});

function nonNegIntOrNull(v, name) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1024) {
    throw new Error(`${name} 须为 0..1024 的整数（当前 ${v}）`);
  }
  return n;
}

export function deriveTlsKeyBlock({
  masterSecret,
  clientRandom,
  serverRandom,
  hashAlg,
  suiteType = "cbc",
  cipherSuite,
  encKeyLen,
  macKeyLen,
  ivLen,
} = {}) {
  const ms = parseFlexBytes(masterSecret, "masterSecret", { defaultEnc: "hex", allowEmpty: false });
  const cr = parseFlexBytes(clientRandom, "clientRandom", { defaultEnc: "hex", allowEmpty: false });
  const sr = parseFlexBytes(serverRandom, "serverRandom", { defaultEnc: "hex", allowEmpty: false });
  if (cr.length !== 32) throw new Error(`clientRandom 须为 32 字节（64 hex），当前 ${cr.length} 字节`);
  if (sr.length !== 32) throw new Error(`serverRandom 须为 32 字节（64 hex），当前 ${sr.length} 字节`);

  const preset = cipherSuite && cipherSuite !== "custom" ? KEY_SUITE_PRESETS[cipherSuite] : null;
  if (cipherSuite && cipherSuite !== "custom" && !preset) {
    throw new Error(`未知加密套件预设 "${cipherSuite}"`);
  }

  const alg = normalizePrfAlg(hashAlg || (preset && preset.hashAlg) || "SHA-256");
  const rawType = String((suiteType && suiteType !== "auto") ? suiteType : (preset && preset.suiteType) || "cbc").toLowerCase();
  const normType = rawType === "aead" ? "gcm" : rawType;
  if (!["cbc", "gcm", "ccm", "stream"].includes(normType)) {
    throw new Error(`suiteType 须为 cbc / gcm / ccm / stream（当前 "${suiteType}"）`);
  }

  const expEnc = nonNegIntOrNull(encKeyLen, "encKeyLen");
  const expMac = nonNegIntOrNull(macKeyLen, "macKeyLen");
  const expIv = nonNegIntOrNull(ivLen, "ivLen");

  const defaultMacLen = (normType === "gcm" || normType === "ccm")
    ? 0
    : (preset ? preset.macKeyLen : (alg === "MD5+SHA1" ? 20 : PRF_HASH_SPECS[alg].digestLen));
  const defaultEncLen = preset ? preset.encKeyLen : (alg === "SHA-384" ? 32 : 16);
  const defaultIvLen = (normType === "gcm" || normType === "ccm")
    ? 4
    : (preset ? preset.ivLen : (alg === "MD5+SHA1" ? 16 : 0));

  const finalEncLen = expEnc !== null ? expEnc : defaultEncLen;
  const finalMacLen = expMac !== null ? expMac : defaultMacLen;
  const finalIvLen = expIv !== null ? expIv : defaultIvLen;
  const totalLen = 2 * (finalMacLen + finalEncLen + finalIvLen);

  // 注意 RFC 5246 §6.3 / GM/T 0024 §6.3：key expansion 的随机数顺序为 server_random || client_random
  const seed = concatBytes(sr, cr);
  const label = "key expansion";
  const keyBlock = tlsPrf(ms, label, seed, totalLen, alg);

  let off = 0;
  const slice = (n) => {
    const sub = keyBlock.subarray(off, off + n);
    off += n;
    return sub;
  };
  const clientWriteMacKey = slice(finalMacLen);
  const serverWriteMacKey = slice(finalMacLen);
  const clientWriteKey = slice(finalEncLen);
  const serverWriteKey = slice(finalEncLen);
  const clientWriteIv = slice(finalIvLen);
  const serverWriteIv = slice(finalIvLen);

  return {
    hashAlg: alg,
    suiteType: normType,
    cipherSuite: cipherSuite || null,
    lengths: { macKeyLen: finalMacLen, encKeyLen: finalEncLen, ivLen: finalIvLen, totalLen },
    seed,
    seedHex: bytesToHex(seed),
    keyBlock,
    keyBlockHex: bytesToHex(keyBlock),
    clientWriteMacKey,
    serverWriteMacKey,
    clientWriteKey,
    serverWriteKey,
    clientWriteIv,
    serverWriteIv,
    hex: {
      clientWriteMacKey: bytesToHex(clientWriteMacKey),
      serverWriteMacKey: bytesToHex(serverWriteMacKey),
      clientWriteKey: bytesToHex(clientWriteKey),
      serverWriteKey: bytesToHex(serverWriteKey),
      clientWriteIv: bytesToHex(clientWriteIv),
      serverWriteIv: bytesToHex(serverWriteIv),
    },
  };
}

// ============================================================
// op 1: tlsPrf (run)
// ============================================================
export function tlsPrfRun(text, p = {}) {
  const secretRaw = p.secret != null ? String(p.secret) : "";
  const seedParam = p.seed != null ? String(p.seed) : "";
  const seedInput = seedParam.trim() ? seedParam : String(text ?? "");
  const hashAlg = p.hashAlg || "SHA-256";
  const label = p.label != null ? String(p.label) : "master secret";
  const outLen = (p.outLen === undefined || p.outLen === null || p.outLen === "") ? 48 : p.outLen;
  const iterations = p.iterations != null && p.iterations !== "" ? p.iterations : 0;

  const res = tlsPrfDetailed(secretRaw, label, seedInput, outLen, hashAlg, {
    secretEnc: p.secretEnc || "hex",
    labelEnc: p.labelEnc || "utf8",
    seedEnc: p.seedEnc || "hex",
    iterations,
  });

  const lines = [];
  lines.push("=== TLS / TLCP 伪随机函数 (PRF) ===");
  lines.push(`算法      : ${res.hashAlg}${res.hashAlg === "MD5+SHA1" ? "（TLS 1.0/1.1 分裂 PRF：P_MD5(S1) ⊕ P_SHA1(S2)）" : "（P_hash 展开，RFC 5246 §5 / GM/T 0024）"}`);
  lines.push(`label     : ${JSON.stringify(label)}（${res.labelBytes.length} 字节）`);
  lines.push(`seed      : ${res.seedBytes.length} 字节  hex: ${bytesToHex(res.seedBytes)}`);
  lines.push(`输出长度  : ${res.outLen} 字节（${res.outLen * 8} bit）`);
  if (res.split) {
    lines.push(`密钥分裂  : L_S1=${res.split.s1Len}B (MD5 侧, ${res.split.md5Rounds.length} 轮) | L_S2=${res.split.s2Len}B (SHA-1 侧, ${res.split.sha1Rounds.length} 轮)`);
    lines.push(`P_MD5     : ${res.split.pMd5Hex}`);
    lines.push(`P_SHA1    : ${res.split.pSha1Hex}`);
  } else {
    lines.push(`迭代轮次  : ${res.rounds.length} 轮（A(1)..A(${res.rounds.length})）`);
    for (const r of res.rounds.slice(0, 8)) {
      lines.push(`  [${r.index}] A(${r.index})=${r.aHex}  |  HMAC=${r.blockHex}`);
    }
    if (res.rounds.length > 8) lines.push(`  …（共 ${res.rounds.length} 轮）`);
  }
  lines.push("");
  lines.push("--- PRF 输出 (Hex) ---");
  lines.push(res.hex);
  return lines.join("\n");
}

// ============================================================
// op 2: tlsKeyGen (run)
// ============================================================
export function tlsKeyGenRun(text, p = {}) {
  const mode = p.mode || "full";
  const extended = Boolean(p.extended);
  const cipherSuite = p.cipherSuite || "SM4-CBC-SM3";
  const preset = cipherSuite !== "custom" ? KEY_SUITE_PRESETS[cipherSuite] : null;
  const hashAlg = normalizePrfAlg((p.hashAlg && p.hashAlg !== "auto") ? p.hashAlg : (preset ? preset.hashAlg : "SM3"));

  const cr = p.clientRandom || "";
  const sr = p.serverRandom || "";
  const pms = p.preMasterSecret || "";
  let msParam = p.masterSecret || "";

  const lines = [];
  lines.push("=== TLS / TLCP 会话密钥派生（Master Secret & Key Block）===");
  lines.push(`模式      : ${mode === "masterOnly" ? "仅派生 Master Secret" : mode === "keyBlockOnly" ? "仅展开 Key Block" : "完整派生（PMS → Master Secret → Key Block）"}`);
  lines.push(`PRF 摘要  : ${hashAlg}`);
  if (cipherSuite !== "custom" && preset) lines.push(`套件预设  : ${preset.label}`);

  let msRes = null;
  if (mode !== "keyBlockOnly") {
    const shInput = (p.sessionHash && String(p.sessionHash).trim()) ? p.sessionHash : String(text || "");
    msRes = deriveTlsMasterSecret({
      preMasterSecret: pms,
      clientRandom: cr,
      serverRandom: sr,
      sessionHash: shInput,
      sessionHashMode: p.sessionHashMode || "auto",
      extended,
      hashAlg,
    });
    msParam = msRes.masterSecret;
    lines.push(`主密钥方式: ${extended ? "Extended Master Secret (RFC 7627 / GM/T 0024)" : "Standard Master Secret (RFC 5246 §8.1)"}`);
    if (extended && msRes.sessionHashHex) {
      lines.push(`session_hash (${msRes.sessionHashSource}): ${msRes.sessionHashHex}`);
    }
    lines.push(`master_secret (48B): ${msRes.masterSecretHex}`);
    if (cr && String(cr).trim()) {
      const crClean = bytesToHex(parseHexStrict(cr, "clientRandom"));
      lines.push(`NSS Keylog: CLIENT_RANDOM ${crClean} ${msRes.masterSecretHex}`);
    }
  }

  if (mode !== "masterOnly") {
    const kb = deriveTlsKeyBlock({
      masterSecret: msParam,
      clientRandom: cr,
      serverRandom: sr,
      hashAlg,
      suiteType: p.suiteType || "auto",
      cipherSuite,
      encKeyLen: p.encKeyLen,
      macKeyLen: p.macKeyLen,
      ivLen: p.ivLen,
    });
    lines.push("");
    lines.push(`Key Expansion (server_random || client_random, 共 ${kb.lengths.totalLen} 字节; mac=${kb.lengths.macKeyLen}B, key=${kb.lengths.encKeyLen}B, iv=${kb.lengths.ivLen}B, suiteType=${kb.suiteType}):`);
    lines.push(`  key_block            : ${kb.keyBlockHex}`);
    lines.push(`  client_write_MAC_key : ${kb.hex.clientWriteMacKey || "(空 · AEAD 无独立 MAC 密钥)"}`);
    lines.push(`  server_write_MAC_key : ${kb.hex.serverWriteMacKey || "(空 · AEAD 无独立 MAC 密钥)"}`);
    lines.push(`  client_write_key     : ${kb.hex.clientWriteKey || "(空)"}`);
    lines.push(`  server_write_key     : ${kb.hex.serverWriteKey || "(空)"}`);
    lines.push(`  client_write_IV      : ${kb.hex.clientWriteIv || "(空 · 每条记录携带显式 IV)"}`);
    lines.push(`  server_write_IV      : ${kb.hex.serverWriteIv || "(空 · 每条记录携带显式 IV)"}`);
  }

  return lines.join("\n");
}

// ============================================================
// 注册 op 1 (tlsPrf) 与 op 2 (tlsKeyGen)
// ============================================================
const PRF_ALG_OPTIONS = [
  { value: "SM3", label: "SM3（GM/T 0024 / GB/T 38636 TLCP）" },
  { value: "SHA-256", label: "SHA-256（TLS 1.2 默认）" },
  { value: "SHA-384", label: "SHA-384（TLS 1.2 高安全档）" },
  { value: "SHA-512", label: "SHA-512" },
  { value: "SHA-224", label: "SHA-224" },
  { value: "SHA-1", label: "SHA-1" },
  { value: "MD5", label: "MD5" },
  { value: "MD5+SHA1", label: "MD5 ⊕ SHA-1（TLS 1.0 / 1.1 分裂 PRF）" },
];

register({
  id: "tlsPrf",
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: { run: "derive" },
  tags: ["domain:cryptography", "purpose:key-derivation"],
  cat: "modern",
  name: "TLS / TLCP PRF 密钥派生",
  desc: "RFC 5246 §5 TLS 1.2 与 GM/T 0024 / GB/T 38636 TLCP 伪随机函数 P_hash(secret, label || seed)：支持 SM3、SHA-256/384/512/224、SHA-1、MD5 及 TLS 1.0/1.1 MD5 ⊕ SHA-1 分裂 PRF，可指定输出长度与迭代轮数",
  params: [
    { key: "hashAlg", label: "摘要算法", labelKey: "param.tlsPrf.hashAlg", type: "select", default: "SHA-256", options: PRF_ALG_OPTIONS },
    { sensitive: true, key: "secret", label: "密钥材料 (secret)", labelKey: "param.tlsPrf.secret", type: "textarea", default: "", placeholder: "Hex（或切换 secretEnc 为 UTF-8/Base64）" },
    { key: "secretEnc", label: "secret 编码", labelKey: "param.tlsPrf.secretEnc", type: "select", default: "hex", options: [
      { value: "hex", label: "Hex" }, { value: "utf8", label: "UTF-8" }, { value: "base64", label: "Base64" },
    ] },
    { key: "label", label: "ASCII 标签 (label)", labelKey: "param.tlsPrf.label", type: "text", default: "master secret", placeholder: "master secret / extended master secret / key expansion" },
    { key: "labelEnc", label: "label 编码", labelKey: "param.tlsPrf.labelEnc", type: "select", default: "utf8", options: [
      { value: "utf8", label: "UTF-8 文本" }, { value: "hex", label: "Hex" },
    ] },
    { key: "seed", label: "种子 (seed，留空回退主输入)", labelKey: "param.tlsPrf.seed", type: "textarea", default: "", placeholder: "Hex（如 client_random || server_random）" },
    { key: "seedEnc", label: "seed 编码", labelKey: "param.tlsPrf.seedEnc", type: "select", default: "hex", options: [
      { value: "hex", label: "Hex" }, { value: "utf8", label: "UTF-8" }, { value: "base64", label: "Base64" },
    ] },
    { key: "outLen", label: "输出字节数 (outLen)", labelKey: "param.tlsPrf.outLen", type: "number", default: 48, placeholder: "48" },
    { key: "iterations", label: "迭代轮次（0 = 按 outLen 自动）", labelKey: "param.tlsPrf.iterations", type: "number", default: 0, placeholder: "0" },
  ],
  run: tlsPrfRun,
});

register({
  id: "tlsKeyGen",
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: { run: "derive" },
  tags: ["domain:cryptography", "purpose:key-derivation"],
  cat: "modern",
  name: "TLS / TLCP 会话密钥展开",
  desc: "从 pre_master_secret 或 master_secret 派生标准/扩展主密钥（EMS，RFC 7627 / GM/T 0024，支持原始握手字节自动摘要或预计算 session_hash）并展开 client/server write MAC key、write key、write IV（覆盖 SM4-CBC-SM3、SM4-GCM-SM3 与 AES-CBC/GCM 套件）",
  params: [
    { key: "mode", label: "派生阶段", labelKey: "param.tlsKeyGen.mode", type: "select", default: "full", options: [
      { value: "full", label: "完整流程（PMS → MS → Key Block）" },
      { value: "masterOnly", label: "仅计算 Master Secret" },
      { value: "keyBlockOnly", label: "仅展开 Key Block（已知 Master Secret）" },
    ] },
    { key: "cipherSuite", label: "套件预设", labelKey: "param.tlsKeyGen.cipherSuite", type: "select", default: "SM4-CBC-SM3", options: [
      ...Object.entries(KEY_SUITE_PRESETS).map(([value, spec]) => ({ value, label: spec.label })),
      { value: "custom", label: "自定义长度 (custom)" },
    ] },
    { key: "hashAlg", label: "PRF 摘要算法", labelKey: "param.tlsKeyGen.hashAlg", type: "select", default: "auto", options: [
      { value: "auto", label: "跟随套件预设" },
      ...PRF_ALG_OPTIONS,
    ] },
    { key: "suiteType", label: "套件模式", labelKey: "param.tlsKeyGen.suiteType", type: "select", default: "auto", options: [
      { value: "auto", label: "跟随套件预设" },
      { value: "cbc", label: "CBC（MAC-then-Encrypt）" },
      { value: "gcm", label: "GCM（AEAD）" },
      { value: "ccm", label: "CCM（AEAD）" },
    ] },
    { key: "extended", label: "启用 Extended Master Secret (EMS, RFC 7627)", labelKey: "param.tlsKeyGen.extended", type: "bool", default: false },
    { sensitive: true, key: "preMasterSecret", label: "pre_master_secret (Hex)", labelKey: "param.tlsKeyGen.preMasterSecret", type: "text", default: "", placeholder: "48 字节 (96 hex) 或 ECDHE 共享秘密" },
    { sensitive: true, key: "masterSecret", label: "master_secret (Hex，仅 keyBlockOnly 必填)", labelKey: "param.tlsKeyGen.masterSecret", type: "text", default: "", placeholder: "48 字节 (96 hex)" },
    { key: "clientRandom", label: "client_random (32B Hex)", labelKey: "param.tlsKeyGen.clientRandom", type: "text", default: "", placeholder: "64 hex" },
    { key: "serverRandom", label: "server_random (32B Hex)", labelKey: "param.tlsKeyGen.serverRandom", type: "text", default: "", placeholder: "64 hex" },
    { key: "sessionHash", label: "EMS session_hash 或原始握手字节 (Hex)", labelKey: "param.tlsKeyGen.sessionHash", type: "textarea", default: "", placeholder: "EMS 开启时填入：摘要 Hex 或串联握手消息 Hex" },
    { key: "sessionHashMode", label: "EMS 输入解释", labelKey: "param.tlsKeyGen.sessionHashMode", type: "select", default: "auto", options: [
      { value: "auto", label: "自动（定长=摘要，超长=自动哈希握手消息）" },
      { value: "precomputed", label: "预计算 session_hash 摘要" },
      { value: "rawHandshake", label: "原始串联握手消息（自动计算 Hash）" },
    ] },
    { key: "encKeyLen", label: "加密密钥长度（字节，留空跟随预设）", labelKey: "param.tlsKeyGen.encKeyLen", type: "number", default: "", placeholder: "16 / 24 / 32" },
    { key: "macKeyLen", label: "MAC 密钥长度（字节，留空跟随预设）", labelKey: "param.tlsKeyGen.macKeyLen", type: "number", default: "", placeholder: "32 (SM3/SHA256) / 0 (GCM)" },
    { key: "ivLen", label: "IV / Salt 长度（字节，留空跟随预设）", labelKey: "param.tlsKeyGen.ivLen", type: "number", default: "", placeholder: "0 (CBC 显式 IV) / 4 (GCM salt) / 16 (TLS 1.0)" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "派生密钥摘要 JSON" },
      { key: "masterSecret", source: "json", path: ["masterSecret"], format: "text", optional: true, label: "master_secret (hex)" },
      { key: "keyBlock", source: "json", path: ["keyBlock"], format: "text", optional: true, label: "key_block (hex)" },
      { key: "status", source: "status", format: "text", label: "执行状态" },
    ],
  },
  run: (text, p = {}) => {
    const outText = tlsKeyGenRun(text, p);
    const msMatch = outText.match(/master_secret \(48B\):\s*([0-9a-f]+)/i);
    const kbMatch = outText.match(/key_block\s*:\s*([0-9a-f]+)/i);
    const cwMatch = outText.match(/client_write_key\s*:\s*([0-9a-f]+)/i);
    const swMatch = outText.match(/server_write_key\s*:\s*([0-9a-f]+)/i);
    const json = {
      mode: p.mode || "full",
      cipherSuite: p.cipherSuite || "SM4-CBC-SM3",
      ...(msMatch ? { masterSecret: msMatch[1] } : (p.masterSecret ? { masterSecret: String(p.masterSecret).trim() } : {})),
      ...(kbMatch ? { keyBlock: kbMatch[1] } : {}),
      ...(cwMatch ? { clientWriteKey: cwMatch[1] } : {}),
      ...(swMatch ? { serverWriteKey: swMatch[1] } : {}),
    };
    return { status: "ok", text: outText, json };
  },
});
