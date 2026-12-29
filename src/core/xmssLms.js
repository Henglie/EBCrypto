/*
 * xmssLms.js — XMSS（RFC 8391）与 LMS/HSS（RFC 8554）基于状态的哈希签名。
 *
 * XMSS：
 *   支持参数集：
 *     - XMSS-SHA2_10_256（RFC 8391 §5.3 REQUIRED，OID 0x00000001）：SHA-256, n=32, w=16, len=67, h=10
 *     - XMSS-SHAKE_10_256（RFC 8391 §5.2/§5.3，OID 0x00000007）：SHAKE128(256-bit), n=32, w=16, len=67, h=10
 *   算法照 RFC 8391 原文实现：
 *     §2.5 ADRS（32B 地址，layer/tree/type/ots/chain/hash/keyAndMask）
 *     §3.1 WOTS+（chain / base_w / 校验和 csum<<(8-(len_2*lg(w))%8) / pkFromSig）
 *     §4.1 RAND_HASH / ltree / treeHash / XMSS_keyGen / XMSS_sign / XMSS_verify
 *     §5.1-5.2 域分隔：F(0,32) / H(1,32) / H_msg(2,32) / PRF(3,32)，以及参考实现 prf_keygen(4,32)。
 *
 * LMS/HSS（RFC 8554）：
 *   LMOTS_SHA256_N32_W8（type 4, p=34, ls=0）、N32_W4（type 3, p=67, ls=4）；
 *   LMS_SHA256_M32_H5（type 5）、H10（type 6）；D_MESG=0x8181 D_PBLC=0x8080
 *   D_LEAF=0x8282 D_INTR=0x8383；coef/checksum/Alg 0-6a/Appendix A 伪随机私钥
 *   x_q[i]=H(I||u32str(q)||u16str(i)||u8str(0xff)||SEED) 照原文。
 *
 * ⚠ 状态签名：OTS 索引（XMSS idx / LMS q）绝对不可重用，同一 index 签两次
 *   = 私钥泄露。本工具接受固定 index 仅为复现 KAT/向量，真实使用必须维护持久化 state。
 *
 * op id：xmssKeyGen / xmssSign / xmssVerify / lmsKeyGen / lmsSign / lmsVerify。
 */

import { register } from "./registry.js";
import { keccak } from "./hash.js";
import { randomBytes as randBytes } from "./randSource.js";

// ============================================================
// 字节工具
// ============================================================

const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const ENC = new TextEncoder();

function hexToBytes(hex) {
  let h = String(hex == null ? "" : hex).replace(/^0x/i, "").replace(/\s+/g, "");
  if (!h) return new Uint8Array(0);
  if (h.length % 2) h = "0" + h;
  if (!/^[0-9a-fA-F]*$/.test(h)) throw new Error(`含非 hex 字符: ${hex}`);
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

function bytesToHex(bytes) {
  const out = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = HEX2[bytes[i]];
  return out.join("");
}

function concatBytes(...arrs) {
  let total = 0;
  for (const a of arrs) total += a.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrs) { out.set(a, off); off += a.length; }
  return out;
}

function randomBytes(n) {
  return randBytes(n);
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** RFC 8391 §2.4 toByte(x, y)：大端 y 字节。 */
function toByte(x, y) {
  const b = new Uint8Array(y);
  let v = typeof x === "bigint" ? x : BigInt(Math.floor(x));
  for (let i = y - 1; i >= 0; i--) { b[i] = Number(v & 0xffn); v >>= 8n; }
  return b;
}

// ============================================================
// SHA-256（纯 JS，FIPS 180-4，可复用块缓冲，零内循环 GC）
// ============================================================

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA_W = new Uint32Array(64);
const SHA_H = new Uint32Array(8);
const SHA_BLK = new Uint8Array(64);

function sha256Compress(H, blk, off) {
  const w = SHA_W;
  for (let i = 0; i < 16; i++) {
    const p = off + i * 4;
    w[i] = (blk[p] << 24) | (blk[p + 1] << 16) | (blk[p + 2] << 8) | blk[p + 3];
  }
  for (let i = 16; i < 64; i++) {
    const x15 = w[i - 15], x2 = w[i - 2];
    const s0 = ((x15 >>> 7) | (x15 << 25)) ^ ((x15 >>> 18) | (x15 << 14)) ^ (x15 >>> 3);
    const s1 = ((x2 >>> 17) | (x2 << 15)) ^ ((x2 >>> 19) | (x2 << 13)) ^ (x2 >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }
  let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const t2 = (S0 + maj) >>> 0;
    h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
  }
  H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
  H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
}

function sha256Reset(H) {
  H[0] = 0x6a09e667; H[1] = 0xbb67ae85; H[2] = 0x3c6ef372; H[3] = 0xa54ff53a;
  H[4] = 0x510e527f; H[5] = 0x9b05688c; H[6] = 0x1f83d9ab; H[7] = 0x5be0cd19;
}

function sha256WriteDigest(H, out, outOff) {
  for (let i = 0; i < 8; i++) {
    const v = H[i];
    out[outOff + i * 4] = (v >>> 24) & 0xff;
    out[outOff + i * 4 + 1] = (v >>> 16) & 0xff;
    out[outOff + i * 4 + 2] = (v >>> 8) & 0xff;
    out[outOff + i * 4 + 3] = v & 0xff;
  }
}

function sha256Into(msg, out, outOff = 0) {
  const H = SHA_H;
  sha256Reset(H);
  const l = msg.length;
  let off = 0;
  for (; off + 64 <= l; off += 64) sha256Compress(H, msg, off);
  const rem = l - off;
  const blk = SHA_BLK;
  for (let i = 0; i < rem; i++) blk[i] = msg[off + i];
  blk[rem] = 0x80;
  if (rem < 56) {
    blk.fill(0, rem + 1, 56);
  } else {
    blk.fill(0, rem + 1, 64);
    sha256Compress(H, blk, 0);
    blk.fill(0, 0, 56);
  }
  const bitHi = Math.floor(l / 0x20000000);
  const bitLo = (l << 3) >>> 0;
  blk[56] = (bitHi >>> 24) & 0xff; blk[57] = (bitHi >>> 16) & 0xff;
  blk[58] = (bitHi >>> 8) & 0xff; blk[59] = bitHi & 0xff;
  blk[60] = (bitLo >>> 24) & 0xff; blk[61] = (bitLo >>> 16) & 0xff;
  blk[62] = (bitLo >>> 8) & 0xff; blk[63] = bitLo & 0xff;
  sha256Compress(H, blk, 0);
  sha256WriteDigest(H, out, outOff);
}

function sha256(msg) {
  const out = new Uint8Array(32);
  sha256Into(msg, out, 0);
  return out;
}

/** Fast single-block 55-byte padded SHA-256 directly from 64-byte block buffer. */
function sha256OneBlock55(blk64, out, outOff) {
  const H = SHA_H;
  sha256Reset(H);
  sha256Compress(H, blk64, 0);
  sha256WriteDigest(H, out, outOff);
}

// ============================================================
// XMSS（RFC 8391：XMSS-SHA2_10_256 + XMSS-SHAKE_10_256）
// ============================================================

const XN = 32;      // n
const XW = 16;      // w
const XLEN = 67;    // len = len_1 + len_2
const XLEN1 = 64;   // len_1 = 8n/lg(w)
const XLEN2 = 3;    // len_2 = floor(lg(len_1*(w-1))/lg(w)) + 1
const XH = 10;      // tree height

export const XMSS_SETS = Object.freeze({
  "XMSS-SHA2_10_256": Object.freeze({
    name: "XMSS-SHA2_10_256",
    oid: 0x00000001,
    n: XN,
    w: XW,
    len: XLEN,
    h: XH,
    hashName: "SHA-256",
    hashFn: (m) => sha256(m),
  }),
  "XMSS-SHAKE_10_256": Object.freeze({
    name: "XMSS-SHAKE_10_256",
    oid: 0x00000007,
    n: XN,
    w: XW,
    len: XLEN,
    h: XH,
    hashName: "SHAKE128 (256-bit)",
    hashFn: (m) => keccak(168, 0x1f, m, 32),
  }),
});

function getXmssSet(setKey) {
  const k = setKey == null || String(setKey).trim() === "" ? "XMSS-SHA2_10_256" : String(setKey).trim();
  const s = XMSS_SETS[k] || Object.values(XMSS_SETS).find((x) => x.name.toLowerCase() === k.toLowerCase());
  if (!s) throw new Error(`不支持的 XMSS 参数集: ${k}（可选 XMSS-SHA2_10_256 / XMSS-SHAKE_10_256）`);
  return s;
}

function xmssSetByOid(oid) {
  return Object.values(XMSS_SETS).find((x) => x.oid === oid) || null;
}

// ADRS：32 字节地址（RFC 8391 §2.5）
const ADRS_OTS = 0, ADRS_LTREE = 1, ADRS_HASHTREE = 2;

function newAdrs() { return new Uint8Array(32); }
function adrsToBytes(a) { return a.slice(0, 32); }
function setLayerAddr(a, v) { a.set(toByte(v, 4), 0); }
function setTreeAddr(a, v) { a.set(toByte(v, 8), 4); }
function setType(a, t) { a.set(toByte(t, 4), 12); for (let i = 16; i < 32; i++) a[i] = 0; }
function setOtsAddr(a, v) { a.set(toByte(v, 4), 16); }
function setLtreeAddr(a, v) { a.set(toByte(v, 4), 16); }
function setChainAddr(a, v) { a.set(toByte(v, 4), 20); }
function setHashAddr(a, v) { a.set(toByte(v, 4), 24); }
function setTreeHeight(a, v) { a.set(toByte(v, 4), 20); }
function setTreeIndex(a, v) { a.set(toByte(v, 4), 24); }
function setKeyAndMask(a, v) { a.set(toByte(v, 4), 28); }

// §5.1-5.2：PRF = H_func(toByte(3,32) || KEY || M)；prf_keygen 用 padding 4
function prf(key, m, hashFn) {
  const b = new Uint8Array(32 + key.length + m.length);
  b.set(toByte(3, 32), 0); b.set(key, 32); b.set(m, 32 + key.length);
  return hashFn(b);
}
function prfKeygen(key, m, hashFn) {
  const b = new Uint8Array(32 + key.length + m.length);
  b.set(toByte(4, 32), 0); b.set(key, 32); b.set(m, 32 + key.length);
  return hashFn(b);
}

// F：H_func(toByte(0,32) || KEY || M)，KEY/M 由 PRF(PUB_SEED, ADRS) 生成
function thashF(inp, pubSeed, adrs, hashFn) {
  setKeyAndMask(adrs, 0);
  const KEY = prf(pubSeed, adrsToBytes(adrs), hashFn);
  setKeyAndMask(adrs, 1);
  const BM = prf(pubSeed, adrsToBytes(adrs), hashFn);
  const x = new Uint8Array(XN);
  for (let i = 0; i < XN; i++) x[i] = inp[i] ^ BM[i];
  const b = new Uint8Array(32 + XN + XN);
  b.set(toByte(0, 32), 0); b.set(KEY, 32); b.set(x, 32 + XN);
  return hashFn(b);
}

// H：H_func(toByte(1,32) || KEY || M)，M 为 2n 字节 XOR 2n 位掩码
function thashH(in2n, pubSeed, adrs, hashFn) {
  setKeyAndMask(adrs, 0);
  const KEY = prf(pubSeed, adrsToBytes(adrs), hashFn);
  setKeyAndMask(adrs, 1);
  const BM0 = prf(pubSeed, adrsToBytes(adrs), hashFn);
  setKeyAndMask(adrs, 2);
  const BM1 = prf(pubSeed, adrsToBytes(adrs), hashFn);
  const x = new Uint8Array(2 * XN);
  for (let i = 0; i < XN; i++) {
    x[i] = in2n[i] ^ BM0[i];
    x[XN + i] = in2n[XN + i] ^ BM1[i];
  }
  const b = new Uint8Array(32 + XN + 2 * XN);
  b.set(toByte(1, 32), 0); b.set(KEY, 32); b.set(x, 32 + XN);
  return hashFn(b);
}

// §2.6 base_w（w=16，半字节）
function baseW(input, outLen) {
  const out = new Uint8Array(outLen);
  let inIdx = 0, bits = 0, total = 0;
  for (let consumed = 0; consumed < outLen; consumed++) {
    if (bits === 0) { total = input[inIdx]; inIdx++; bits += 8; }
    bits -= 4;
    out[consumed] = (total >> bits) & (XW - 1);
  }
  return out;
}

// §3.1.5 校验和 + 链长
function chainLengths(msg) {
  const lengths = new Uint8Array(XLEN);
  lengths.set(baseW(msg, XLEN1), 0);
  let csum = 0;
  for (let i = 0; i < XLEN1; i++) csum += XW - 1 - lengths[i];
  csum = csum << (8 - ((XLEN2 * 4) % 8));
  const csumBytes = toByte(csum, 2);
  lengths.set(baseW(csumBytes, XLEN2), XLEN1);
  return lengths;
}

// §3.1.2 chain（迭代实现，等价于 RFC 递归式）
function chain(inp, start, steps, pubSeed, adrs, hashFn) {
  const out = inp.slice(0, XN);
  const b = new Uint8Array(32 + XN + XN);
  b.set(toByte(0, 32), 0);
  for (let i = start; i < start + steps && i < XW; i++) {
    setHashAddr(adrs, i);
    setKeyAndMask(adrs, 0);
    const KEY = prf(pubSeed, adrsToBytes(adrs), hashFn);
    setKeyAndMask(adrs, 1);
    const BM = prf(pubSeed, adrsToBytes(adrs), hashFn);
    b.set(KEY, 32);
    for (let j = 0; j < XN; j++) b[32 + XN + j] = out[j] ^ BM[j];
    out.set(hashFn(b));
  }
  return out;
}

// 伪随机密钥生成（参考实现 expand_seed + prf_keygen）
function expandSeed(skSeed, pubSeed, adrs, hashFn) {
  const seeds = new Uint8Array(XLEN * XN);
  const buf = new Uint8Array(XN + 32);
  buf.set(pubSeed, 0);
  setHashAddr(adrs, 0);
  setKeyAndMask(adrs, 0);
  for (let i = 0; i < XLEN; i++) {
    setChainAddr(adrs, i);
    buf.set(adrsToBytes(adrs), XN);
    seeds.set(prfKeygen(skSeed, buf, hashFn), i * XN);
  }
  return seeds;
}

// §3.1.4 WOTS_genPK
function wotsPkgen(skSeed, pubSeed, adrs, hashFn) {
  const pk = expandSeed(skSeed, pubSeed, adrs, hashFn);
  for (let i = 0; i < XLEN; i++) {
    setChainAddr(adrs, i);
    pk.set(chain(pk.subarray(i * XN), 0, XW - 1, pubSeed, adrs, hashFn), i * XN);
  }
  return pk;
}

// §3.1.5 WOTS_sign
function wotsSign(msg, skSeed, pubSeed, adrs, hashFn) {
  const lengths = chainLengths(msg);
  const sig = expandSeed(skSeed, pubSeed, adrs, hashFn);
  for (let i = 0; i < XLEN; i++) {
    setChainAddr(adrs, i);
    sig.set(chain(sig.subarray(i * XN), 0, lengths[i], pubSeed, adrs, hashFn), i * XN);
  }
  return sig;
}

// §3.1.6 WOTS_pkFromSig
function wotsPkFromSig(sig, msg, pubSeed, adrs, hashFn) {
  const lengths = chainLengths(msg);
  const pk = new Uint8Array(XLEN * XN);
  for (let i = 0; i < XLEN; i++) {
    setChainAddr(adrs, i);
    pk.set(chain(sig.subarray(i * XN, (i + 1) * XN), lengths[i], XW - 1 - lengths[i], pubSeed, adrs, hashFn), i * XN);
  }
  return pk;
}

// §4.1.5 ltree（67 个元素 → 1 个叶节点）
function ltree(pk, pubSeed, adrs, hashFn) {
  let l = XLEN;
  let height = 0;
  setTreeHeight(adrs, height);
  const buf = pk.slice();
  while (l > 1) {
    const parentNodes = l >> 1;
    for (let i = 0; i < parentNodes; i++) {
      setTreeIndex(adrs, i);
      buf.set(thashH(buf.subarray(i * 2 * XN, i * 2 * XN + 2 * XN), pubSeed, adrs, hashFn), i * XN);
    }
    if (l & 1) {
      buf.set(buf.subarray((l - 1) * XN, l * XN), (l >> 1) * XN);
      l = (l >> 1) + 1;
    } else {
      l = l >> 1;
    }
    height++;
    setTreeHeight(adrs, height);
  }
  return buf.slice(0, XN);
}

function genLeafWots(skSeed, pubSeed, ltreeAddr, otsAddr, hashFn) {
  const pk = wotsPkgen(skSeed, pubSeed, otsAddr, hashFn);
  return ltree(pk, pubSeed, ltreeAddr, hashFn);
}

// §4.1.6 treeHash
function treeHash(skSeed, pubSeed, leafIdx, subtreeAddr, hashFn) {
  const stack = [];
  const auth = new Uint8Array(XH * XN);
  const otsAddr = newAdrs(), ltreeAddr = newAdrs(), nodeAddr = newAdrs();
  otsAddr.set(subtreeAddr); ltreeAddr.set(subtreeAddr); nodeAddr.set(subtreeAddr);
  setType(otsAddr, ADRS_OTS); setType(ltreeAddr, ADRS_LTREE); setType(nodeAddr, ADRS_HASHTREE);

  for (let idx = 0; idx < (1 << XH); idx++) {
    setLtreeAddr(ltreeAddr, idx);
    setOtsAddr(otsAddr, idx);
    stack.push({ node: genLeafWots(skSeed, pubSeed, ltreeAddr, otsAddr, hashFn), h: 0 });

    if ((leafIdx ^ 0x1) === idx) auth.set(stack[stack.length - 1].node, 0);

    while (stack.length >= 2 && stack[stack.length - 1].h === stack[stack.length - 2].h) {
      const right = stack.pop();
      const left = stack.pop();
      const nh = right.h;
      const treeIdx = idx >> (nh + 1);
      setTreeHeight(nodeAddr, nh);
      setTreeIndex(nodeAddr, treeIdx);
      const parent = thashH(concatBytes(left.node, right.node), pubSeed, nodeAddr, hashFn);
      stack.push({ node: parent, h: nh + 1 });
      if (((leafIdx >> (nh + 1)) ^ 0x1) === treeIdx) {
        auth.set(parent, (nh + 1) * XN);
      }
    }
  }
  return { root: stack[0].node, auth };
}

function xmssRootFromSeeds(skSeed, pubSeed, hashFn) {
  const adrs = newAdrs();
  return treeHash(skSeed, pubSeed, 0, adrs, hashFn).root;
}

function xmssSignBytes(msg, skSeed, skPrf, pubSeed, root, idx, hashFn) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= (1 << XH)) {
    throw new Error(`index 须为 0..${(1 << XH) - 1} 的整数（当前 ${idx}）`);
  }
  const adrs = newAdrs();
  const r = prf(skPrf, toByte(idx, 32), hashFn);
  const mIn = concatBytes(toByte(2, 32), r, root, toByte(idx, XN), msg);
  const mhash = hashFn(mIn);
  setType(adrs, ADRS_OTS);
  setLayerAddr(adrs, 0); setTreeAddr(adrs, 0); setOtsAddr(adrs, idx);
  const sigOts = wotsSign(mhash, skSeed, pubSeed, adrs, hashFn);
  const { auth } = treeHash(skSeed, pubSeed, idx, adrs, hashFn);
  return concatBytes(toByte(idx, 4), r, sigOts, auth);
}

function xmssVerifyBytes(msg, sig, root, pubSeed, hashFn) {
  const expLen = 4 + XN + XLEN * XN + XH * XN;
  if (sig.length !== expLen) {
    return { valid: false, reason: `签名长度不符（应 ${expLen} 字节，实得 ${sig.length}）` };
  }
  const idx = Number((BigInt(sig[0]) << 24n) | (BigInt(sig[1]) << 16n) | (BigInt(sig[2]) << 8n) | BigInt(sig[3]));
  if (idx >= (1 << XH)) return { valid: false, reason: `签名 index 超界（${idx} ≥ 2^${XH}）` };
  const r = sig.subarray(4, 4 + XN);
  const sigOts = sig.subarray(4 + XN, 4 + XN + XLEN * XN);
  const auth = sig.subarray(4 + XN + XLEN * XN);
  const adrs = newAdrs();
  const mhash = hashFn(concatBytes(toByte(2, 32), r, root, toByte(idx, XN), msg));
  setType(adrs, ADRS_OTS);
  setLayerAddr(adrs, 0); setTreeAddr(adrs, 0); setOtsAddr(adrs, idx);
  const pk = wotsPkFromSig(sigOts, mhash, pubSeed, adrs, hashFn);
  setType(adrs, ADRS_LTREE);
  setLtreeAddr(adrs, idx);
  const leaf = ltree(pk, pubSeed, adrs, hashFn);
  setType(adrs, ADRS_HASHTREE);
  const buffer = new Uint8Array(2 * XN);
  let leafIdx = idx;
  if (leafIdx & 1) {
    buffer.set(auth.subarray(0, XN), 0);
    buffer.set(leaf, XN);
  } else {
    buffer.set(leaf, 0);
    buffer.set(auth.subarray(0, XN), XN);
  }
  let ap = XN;
  for (let i = 0; i < XH - 1; i++) {
    setTreeHeight(adrs, i);
    leafIdx >>= 1;
    setTreeIndex(adrs, leafIdx);
    if (leafIdx & 1) {
      buffer.set(thashH(buffer, pubSeed, adrs, hashFn), XN);
      buffer.set(auth.subarray(ap, ap + XN), 0);
    } else {
      buffer.set(thashH(buffer, pubSeed, adrs, hashFn), 0);
      buffer.set(auth.subarray(ap, ap + XN), XN);
    }
    ap += XN;
  }
  setTreeHeight(adrs, XH - 1);
  leafIdx >>= 1;
  setTreeIndex(adrs, leafIdx);
  const rootC = thashH(buffer, pubSeed, adrs, hashFn);
  const valid = bytesEqual(rootC, root);
  return {
    valid,
    reason: valid ? "根节点重算与公钥一致（WOTS+ → L-tree → Merkle 路径全部通过）" : "根节点重算不符（消息/签名/公钥/index 任一不符即失败）",
    idx,
  };
}

// ============================================================
// LMS / HSS（RFC 8554）
// ============================================================

const LMOTS_TYPES = {
  w8: { type: 4, n: 32, w: 8, p: 34, ls: 0, name: "LMOTS_SHA256_N32_W8" },
  w4: { type: 3, n: 32, w: 4, p: 67, ls: 4, name: "LMOTS_SHA256_N32_W4" },
};
const LMS_TYPES = {
  h5: { type: 5, h: 5, m: 32, name: "LMS_SHA256_M32_H5" },
  h10: { type: 6, h: 10, m: 32, name: "LMS_SHA256_M32_H10" },
};
const D_PBLC = 0x8080, D_MESG = 0x8181, D_LEAF = 0x8282, D_INTR = 0x8383;

const u32str = (v) => toByte(v, 4);
const u16str = (v) => toByte(v, 2);
const u8str = (v) => toByte(v, 1);

function coef(S, i, w) {
  const byteIdx = Math.floor((i * w) / 8);
  const shift = 8 - (w * (i % (8 / w)) + w);
  return ((1 << w) - 1) & (S[byteIdx] >> shift);
}

function lmsChecksum(S, otsw) {
  const { n, w, ls } = otsw;
  let sum = 0;
  for (let i = 0; i < (n * 8) / w; i++) sum += (1 << w) - 1 - coef(S, i, w);
  return (sum << ls) & 0xffff;
}

function lmotsCoefStream(Q, otsw) {
  const cksm = lmsChecksum(Q, otsw);
  const full = concatBytes(Q, u16str(cksm));
  return { full, w: otsw.w, count: otsw.p };
}
function streamCoef(st, i) {
  return coef(st.full, i, st.w);
}

// Appendix A 伪随机私钥：x_q[i] = H(I || u32str(q) || u16str(i) || u8str(0xff) || SEED)
// 16 + 4 + 2 + 1 + 32 = 55 bytes (fits in single 64-byte SHA-256 block!)
const CHAIN_BLK64 = new Uint8Array(64);
CHAIN_BLK64[55] = 0x80;
CHAIN_BLK64[62] = 0x01;
CHAIN_BLK64[63] = 0xb8; // 55 * 8 = 440 = 0x01b8

function init55BlockPrefix(blk, I, q) {
  blk.set(I, 0);
  blk[16] = (q >>> 24) & 0xff; blk[17] = (q >>> 16) & 0xff;
  blk[18] = (q >>> 8) & 0xff; blk[19] = q & 0xff;
  blk[55] = 0x80;
  blk.fill(0, 56, 62);
  blk[62] = 0x01;
  blk[63] = 0xb8;
}

function lmotsPrivKeyInto(I, q, otsw, SEED, xOut) {
  const { n, p } = otsw;
  const blk = CHAIN_BLK64;
  init55BlockPrefix(blk, I, q);
  blk[22] = 0xff;
  blk.set(SEED, 23);
  for (let i = 0; i < p; i++) {
    blk[20] = (i >>> 8) & 0xff;
    blk[21] = i & 0xff;
    sha256OneBlock55(blk, xOut, i * n);
  }
}

function lmotsPrivKey(I, q, otsw, SEED) {
  const x = new Uint8Array(otsw.p * otsw.n);
  lmotsPrivKeyInto(I, q, otsw, SEED, x);
  return x;
}

// §4.3 Algorithm 1：LM-OTS 公钥 K（零分配链压缩）
function lmotsPubkeyKFromX(x, I, q, otsw, yBuf, pblcBuf, kOut, kOff) {
  const { n, p, w } = otsw;
  const maxJ = (1 << w) - 1;
  const blk = CHAIN_BLK64;
  init55BlockPrefix(blk, I, q);
  for (let i = 0; i < p; i++) {
    blk[20] = (i >>> 8) & 0xff;
    blk[21] = i & 0xff;
    blk.set(x.subarray(i * n, (i + 1) * n), 23);
    for (let j = 0; j < maxJ; j++) {
      blk[22] = j;
      sha256OneBlock55(blk, blk, 23);
    }
    yBuf.set(blk.subarray(23, 55), i * n);
  }
  pblcBuf.set(I, 0);
  pblcBuf[16] = (q >>> 24) & 0xff; pblcBuf[17] = (q >>> 16) & 0xff;
  pblcBuf[18] = (q >>> 8) & 0xff; pblcBuf[19] = q & 0xff;
  pblcBuf[20] = (D_PBLC >>> 8) & 0xff; pblcBuf[21] = D_PBLC & 0xff;
  pblcBuf.set(yBuf, 22);
  sha256Into(pblcBuf, kOut, kOff);
}

// §4.5 Algorithm 3：LM-OTS 签名
function lmotsSign(x, I, q, otsw, msg, C) {
  const { n, p, type } = otsw;
  const Q = sha256(concatBytes(I, u32str(q), u16str(D_MESG), C, msg));
  const st = lmotsCoefStream(Q, otsw);
  const y = new Uint8Array(p * n);
  const blk = CHAIN_BLK64;
  init55BlockPrefix(blk, I, q);
  for (let i = 0; i < p; i++) {
    const a = streamCoef(st, i);
    blk[20] = (i >>> 8) & 0xff;
    blk[21] = i & 0xff;
    blk.set(x.subarray(i * n, (i + 1) * n), 23);
    for (let j = 0; j < a; j++) {
      blk[22] = j;
      sha256OneBlock55(blk, blk, 23);
    }
    y.set(blk.subarray(23, 55), i * n);
  }
  return concatBytes(u32str(type), C, y);
}

// §4.6 Algorithm 4b：由签名恢复公钥候选 Kc
function lmotsPkFromSig(lmotsSig, msg, I, q, otsw) {
  const { n, p, w, type } = otsw;
  if (lmotsSig.length !== 4 + n * (p + 1)) return { error: `LM-OTS 签名长度不符（应 ${4 + n * (p + 1)}，实得 ${lmotsSig.length}）` };
  const sigtype = Number((BigInt(lmotsSig[0]) << 24n) | (BigInt(lmotsSig[1]) << 16n) | (BigInt(lmotsSig[2]) << 8n) | BigInt(lmotsSig[3]));
  if (sigtype !== type) return { error: `LM-OTS 类型不符（签名 ${sigtype} ≠ 期望 ${type}）` };
  const C = lmotsSig.subarray(4, 4 + n);
  const y = lmotsSig.subarray(4 + n);
  const Q = sha256(concatBytes(I, u32str(q), u16str(D_MESG), C, msg));
  const st = lmotsCoefStream(Q, otsw);
  const z = new Uint8Array(p * n);
  const blk = CHAIN_BLK64;
  init55BlockPrefix(blk, I, q);
  const maxJ = (1 << w) - 1;
  for (let i = 0; i < p; i++) {
    const a = streamCoef(st, i);
    blk[20] = (i >>> 8) & 0xff;
    blk[21] = i & 0xff;
    blk.set(y.subarray(i * n, (i + 1) * n), 23);
    for (let j = a; j < maxJ; j++) {
      blk[22] = j;
      sha256OneBlock55(blk, blk, 23);
    }
    z.set(blk.subarray(23, 55), i * n);
  }
  return { Kc: sha256(concatBytes(I, u32str(q), u16str(D_PBLC), z)) };
}

function lmsLeafHash(I, r, otsPubHash) {
  return sha256(concatBytes(I, u32str(r), u16str(D_LEAF), otsPubHash));
}
function lmsIntrHash(I, r, left, right) {
  return sha256(concatBytes(I, u32str(r), u16str(D_INTR), left, right));
}

function lmsOtsPubHashes(I, lmsT, otsw, SEED) {
  const leaves = 1 << lmsT.h;
  const hashes = new Uint8Array(leaves * 32);
  const xBuf = new Uint8Array(otsw.p * otsw.n);
  const yBuf = new Uint8Array(otsw.p * otsw.n);
  const pblcBuf = new Uint8Array(22 + otsw.p * otsw.n);
  for (let q = 0; q < leaves; q++) {
    lmotsPrivKeyInto(I, q, otsw, SEED, xBuf);
    lmotsPubkeyKFromX(xBuf, I, q, otsw, yBuf, pblcBuf, hashes, q * 32);
  }
  return hashes;
}

function lmsTreeNodes(I, lmsT, otsPubHashes) {
  const { h } = lmsT;
  const leaves = 1 << h;
  const nodes = new Uint8Array((1 << (h + 1)) * 32);
  const stack = [];
  for (let i = 0; i < leaves; i++) {
    let r = leaves + i;
    let temp = lmsLeafHash(I, r, otsPubHashes.subarray(i * 32, i * 32 + 32));
    nodes.set(temp, r * 32);
    let j = i;
    while (j % 2 === 1) {
      r = (r - 1) / 2;
      j = (j - 1) / 2;
      const leftSide = stack.pop();
      temp = lmsIntrHash(I, r, leftSide, temp);
      nodes.set(temp, r * 32);
    }
    stack.push(temp);
  }
  return nodes;
}

function lmsPubkeyBytes(I, lmsT, otsw, nodes) {
  return concatBytes(u32str(lmsT.type), u32str(otsw.type), I, nodes.subarray(1 * 32, 2 * 32));
}

function lmsSignBytes(msg, I, lmsT, otsw, SEED, q, otsPubHashes, nodes, C) {
  const { h } = lmsT;
  if (!Number.isInteger(q) || q < 0 || q >= (1 << h)) {
    throw new Error(`index q 须为 0..${(1 << h) - 1} 的整数（当前 ${q}）`);
  }
  const x = lmotsPrivKey(I, q, otsw, SEED);
  const lmotsSig = lmotsSign(x, I, q, otsw, msg, C);
  let nodeNum = (1 << h) + q;
  const path = new Uint8Array(h * 32);
  for (let i = 0; i < h; i++) {
    const sib = nodeNum ^ 1;
    path.set(nodes.subarray(sib * 32, sib * 32 + 32), i * 32);
    nodeNum >>= 1;
  }
  return concatBytes(u32str(q), lmotsSig, u32str(lmsT.type), path);
}

function lmsVerifyBytes(msg, sig, pub) {
  if (pub.length !== 56) return { valid: false, reason: `LMS 公钥长度不符（应 56 字节，实得 ${pub.length}）` };
  const pubtype = u32read(pub, 0);
  const otsTypecode = u32read(pub, 4);
  const lmsT = typeToLms(pubtype), otsw = typeToOtsw(otsTypecode);
  if (!lmsT || !otsw) return { valid: false, reason: "未知 LMS/LMOTS typecode" };
  const I = pub.subarray(8, 24);
  const K = pub.subarray(24, 56);
  if (sig.length < 8) return { valid: false, reason: "LMS 签名过短" };
  const q = u32read(sig, 0);
  const otssigtype = u32read(sig, 4);
  if (otssigtype !== otsTypecode) return { valid: false, reason: `LMOTS typecode 不一致（签名 ${otssigtype} ≠ 公钥 ${otsTypecode}）` };
  const lmotsSigLen = 4 + otsw.n * (otsw.p + 1);
  if (sig.length < 8 + lmotsSigLen) return { valid: false, reason: "LMS 签名长度不足（LM-OTS 部分截断）" };
  const sigtype = u32read(sig, 4 + lmotsSigLen);
  if (sigtype !== pubtype) return { valid: false, reason: `LMS typecode 不一致（签名 ${sigtype} ≠ 公钥 ${pubtype}）` };
  const pathLen = lmsT.h * 32;
  if (sig.length !== 8 + lmotsSigLen + pathLen) return { valid: false, reason: `LMS 签名长度不符（应 ${8 + lmotsSigLen + pathLen}，实得 ${sig.length}）` };
  if (q >= (1 << lmsT.h)) return { valid: false, reason: `q 超界（${q} ≥ 2^${lmsT.h}）` };
  const lmotsSig = sig.subarray(4, 4 + lmotsSigLen);
  const path = sig.subarray(8 + lmotsSigLen);
  const kc = lmotsPkFromSig(lmotsSig, msg, I, q, otsw);
  if (kc.error) return { valid: false, reason: kc.error };
  let nodeNum = (1 << lmsT.h) + q;
  let tmp = lmsLeafHash(I, nodeNum, kc.Kc);
  for (let i = 0; nodeNum > 1; i++) {
    if (nodeNum % 2 === 1) {
      tmp = lmsIntrHash(I, (nodeNum - 1) / 2, path.subarray(i * 32, i * 32 + 32), tmp);
    } else {
      tmp = lmsIntrHash(I, nodeNum / 2, tmp, path.subarray(i * 32, i * 32 + 32));
    }
    nodeNum = Math.floor(nodeNum / 2);
  }
  const valid = bytesEqual(tmp, K);
  return { valid, reason: valid ? "候选根节点与公钥一致" : "候选根节点不符（验证失败）", q };
}

function u32read(b, off) {
  return Number((BigInt(b[off]) << 24n) | (BigInt(b[off + 1]) << 16n) | (BigInt(b[off + 2]) << 8n) | BigInt(b[off + 3]));
}
function typeToLms(t) { return Object.values(LMS_TYPES).find((v) => v.type === t) || null; }
function typeToOtsw(t) { return Object.values(LMOTS_TYPES).find((v) => v.type === t) || null; }

function hssSign2(msg, top, bot) {
  const topHashes = lmsOtsPubHashes(top.I, top.lmsT, top.otsw, top.SEED);
  const topNodes = lmsTreeNodes(top.I, top.lmsT, topHashes);
  const botHashes = lmsOtsPubHashes(bot.I, bot.lmsT, bot.otsw, bot.SEED);
  const botNodes = lmsTreeNodes(bot.I, bot.lmsT, botHashes);
  const pub0 = lmsPubkeyBytes(top.I, top.lmsT, top.otsw, topNodes);
  const pub1 = lmsPubkeyBytes(bot.I, bot.lmsT, bot.otsw, botNodes);
  const sig0 = lmsSignBytes(pub1, top.I, top.lmsT, top.otsw, top.SEED, top.q, topHashes, topNodes, top.C);
  const sig1 = lmsSignBytes(msg, bot.I, bot.lmsT, bot.otsw, bot.SEED, bot.q, botHashes, botNodes, bot.C);
  return { hssPub: concatBytes(u32str(2), pub0), hssSig: concatBytes(u32str(1), sig0, pub1, sig1) };
}

function hssVerifyBytes(msg, sig, pub) {
  if (pub.length < 4) return { valid: false, reason: "公钥过短" };
  const L = u32read(pub, 0);
  if (sig.length < 4) return { valid: false, reason: "签名过短" };
  const Nspk = u32read(sig, 0);
  if (Nspk + 1 !== L) return { valid: false, reason: `Nspk+1=${Nspk + 1} ≠ 公钥层数 L=${L}` };
  let key = pub.subarray(4);
  let off = 4;
  for (let i = 0; i < Nspk; i++) {
    const sigLen = parseLmsSigLen(sig, off);
    if (sigLen.error) return { valid: false, reason: sigLen.error };
    const sigI = sig.subarray(off, off + sigLen.len);
    off += sigLen.len;
    const pubLen = parseLmsPubLen(sig, off);
    if (pubLen.error) return { valid: false, reason: pubLen.error };
    const pubI = sig.subarray(off, off + pubLen.len);
    off += pubLen.len;
    const v = lmsVerifyBytes(pubI, sigI, key);
    if (!v.valid) return { valid: false, reason: `第 ${i} 层签名公钥验证失败：${v.reason}` };
    key = pubI;
  }
  const sigLen = parseLmsSigLen(sig, off);
  if (sigLen.error) return { valid: false, reason: sigLen.error };
  const sigMsg = sig.subarray(off, off + sigLen.len);
  if (off + sigLen.len !== sig.length) return { valid: false, reason: "签名尾部有多余字节" };
  return lmsVerifyBytes(msg, sigMsg, key);
}

function parseLmsSigLen(sig, off) {
  if (sig.length < off + 8) return { error: "LMS 签名头部截断" };
  const otssigtype = u32read(sig, off + 4);
  const otsw = typeToOtsw(otssigtype);
  if (!otsw) return { error: `未知 LMOTS typecode ${otssigtype}` };
  const lmotsSigLen = 4 + otsw.n * (otsw.p + 1);
  if (sig.length < off + 8 + lmotsSigLen) return { error: "LMS 签名 LM-OTS 部分截断" };
  const sigtype = u32read(sig, off + 4 + lmotsSigLen);
  const lmsT = typeToLms(sigtype);
  if (!lmsT) return { error: `未知 LMS typecode ${sigtype}` };
  return { len: 8 + lmotsSigLen + lmsT.h * 32 };
}
function parseLmsPubLen(sig, off) {
  if (sig.length < off + 56) return { error: "LMS 公钥部分截断" };
  return { len: 56 };
}

// ============================================================
// 顶层 API（供 op 与测试）
// ============================================================

function u8ToHex(b) { return bytesToHex(b); }
function parseHexField(v, name, len) {
  if (v instanceof Uint8Array) v = u8ToHex(v);
  const b = hexToBytes(v);
  if (b.length !== len) throw new Error(`${name} 须为 ${len} 字节 hex（当前 ${b.length} 字节）`);
  return b;
}

/** XMSS 密钥生成：skSeed/skPrf/pubSeed 各 32B hex（留空随机），支持 SHA2_10_256 / SHAKE_10_256。 */
export function xmssKeyGenBytes(skSeedHex, skPrfHex, pubSeedHex, setKey = "XMSS-SHA2_10_256") {
  const s = getXmssSet(setKey);
  let skSeed, skPrf, pubSeed;
  if (String(skSeedHex || "").trim() === "" && String(skPrfHex || "").trim() === "" && String(pubSeedHex || "").trim() === "") {
    const all = randomBytes(3 * XN);
    skSeed = all.subarray(0, XN); skPrf = all.subarray(XN, 2 * XN); pubSeed = all.subarray(2 * XN);
  } else {
    skSeed = parseHexField(skSeedHex, "SK_SEED", XN);
    skPrf = parseHexField(skPrfHex, "SK_PRF", XN);
    pubSeed = parseHexField(pubSeedHex, "PUB_SEED", XN);
  }
  const root = xmssRootFromSeeds(skSeed, pubSeed, s.hashFn);
  return { set: s.name, oid: s.oid, skSeed, skPrf, pubSeed, root, pk: concatBytes(root, pubSeed), pkOid: concatBytes(u32str(s.oid), root, pubSeed) };
}

/** XMSS 签名。root 为 32B。 */
export function xmssSignFull(msg, skSeedHex, skPrfHex, pubSeedHex, rootHex, idx, setKey = "XMSS-SHA2_10_256") {
  const s = getXmssSet(setKey);
  const skSeed = parseHexField(skSeedHex, "SK_SEED", XN);
  const skPrf = parseHexField(skPrfHex, "SK_PRF", XN);
  const pubSeed = parseHexField(pubSeedHex, "PUB_SEED", XN);
  const root = parseHexField(rootHex, "root", XN);
  const sig = xmssSignBytes(msg, skSeed, skPrf, pubSeed, root, idx, s.hashFn);
  return { set: s.name, oid: s.oid, sig, pk: concatBytes(root, pubSeed), pkOid: concatBytes(u32str(s.oid), root, pubSeed) };
}

/** XMSS 验签：pk 64B（root||SEED）或 68B（OID||root||SEED）。 */
export function xmssVerifyFull(msg, pkHex, sigHex, setKey = "auto") {
  if (pkHex instanceof Uint8Array) pkHex = u8ToHex(pkHex);
  if (sigHex instanceof Uint8Array) sigHex = u8ToHex(sigHex);
  const pk = hexToBytes(pkHex);
  let root, pubSeed, s;
  if (pk.length === 64) {
    s = getXmssSet(setKey === "auto" ? "XMSS-SHA2_10_256" : setKey);
    root = pk.subarray(0, XN);
    pubSeed = pk.subarray(XN);
  } else if (pk.length === 68) {
    const oid = u32read(pk, 0);
    s = xmssSetByOid(oid);
    if (!s) return { valid: false, reason: `未知 XMSS OID 0x${oid.toString(16).padStart(8, "0")}（仅支持 SHA2_10_256=0x1 / SHAKE_10_256=0x7）` };
    if (setKey && setKey !== "auto") {
      const want = getXmssSet(setKey);
      if (want.oid !== s.oid) {
        return { valid: false, reason: `公钥 OID (${s.name}) 与选定参数集 (${want.name}) 不一致` };
      }
    }
    root = pk.subarray(4, 4 + XN);
    pubSeed = pk.subarray(4 + XN);
  } else {
    return { valid: false, reason: `公钥长度不符（应 64 或 68 字节，实得 ${pk.length}）` };
  }
  const sig = hexToBytes(sigHex);
  const res = xmssVerifyBytes(msg, sig, root, pubSeed, s.hashFn);
  return { ...res, set: s.name, oid: s.oid };
}

/** RFC 8554 LMS 密钥生成：h=h5/h10，w=w8/w4，seed (32B)/i (16B) 留空走随机源。 */
export function lmsKeyGenBytes(p = {}) {
  const lmsT = LMS_TYPES[p.h] || LMS_TYPES.h5;
  const otsw = LMOTS_TYPES[p.w] || LMOTS_TYPES.w8;
  if (p.h != null && !LMS_TYPES[p.h]) {
    throw new Error(`不支持的 LMS 树高参数 h: ${p.h}（可选 h5 / h10）`);
  }
  if (p.w != null && !LMOTS_TYPES[p.w]) {
    throw new Error(`不支持的 LMOTS Winternitz 参数 w: ${p.w}（可选 w4 / w8）`);
  }
  const SEED = String(p.seed || "").trim() === "" ? randomBytes(32) : parseHexField(p.seed, "SEED", 32);
  const I = String(p.i || "").trim() === "" ? randomBytes(16) : parseHexField(p.i, "I", 16);
  const hashes = lmsOtsPubHashes(I, lmsT, otsw, SEED);
  const nodes = lmsTreeNodes(I, lmsT, hashes);
  const pk = lmsPubkeyBytes(I, lmsT, otsw, nodes);
  const hssPk = concatBytes(u32str(1), pk);
  const root = nodes.subarray(32, 64).slice();
  return {
    lmsType: lmsT,
    otsType: otsw,
    seed: SEED,
    i: I,
    root,
    pk,
    hssPk,
    maxSignatures: 1 << lmsT.h,
  };
}

/**
 * LMS/HSS 签名统一入口。
 * mode="lms"：单级（seed/I/q/C）。
 * mode="hss"：两级（顶层 seed/I/qTop/C2 + 底层 seed2/I2/q/C）。
 */
export function lmsSignFull(msg, p) {
  const lmsT = LMS_TYPES[p.h] || LMS_TYPES.h5;
  const otsw = LMOTS_TYPES[p.w] || LMOTS_TYPES.w8;
  if (p.mode === "hss") {
    const lmsT2 = LMS_TYPES[p.h2] || LMS_TYPES.h5;
    const otsw2 = LMOTS_TYPES[p.w2] || LMOTS_TYPES.w8;
    const r = hssSign2(msg,
      { I: parseHexField(p.i, "顶层 I", 16), SEED: parseHexField(p.seed, "顶层 SEED", 32), lmsT, otsw, q: p.qTop, C: parseHexField(p.c2, "顶层 C", 32) },
      { I: parseHexField(p.i2, "底层 I", 16), SEED: parseHexField(p.seed2, "底层 SEED", 32), lmsT: lmsT2, otsw: otsw2, q: p.q, C: parseHexField(p.c, "底层 C", 32) });
    return { hssPub: r.hssPub, hssSig: r.hssSig };
  }
  const I = parseHexField(p.i, "I", 16);
  const SEED = parseHexField(p.seed, "SEED", 32);
  const C = String(p.c || "").trim() === "" ? randomBytes(32) : parseHexField(p.c, "C", 32);
  const hashes = lmsOtsPubHashes(I, lmsT, otsw, SEED);
  const nodes = lmsTreeNodes(I, lmsT, hashes);
  const pk = lmsPubkeyBytes(I, lmsT, otsw, nodes);
  const sig = lmsSignBytes(msg, I, lmsT, otsw, SEED, p.q, hashes, nodes, C);
  return { pk, sig };
}

/** 验签统一入口：format="hss"（含 L=1）/ "lms"。 */
export function lmsVerifyFull(msg, pkHex, sigHex, format) {
  const pk = hexToBytes(pkHex);
  const sig = hexToBytes(sigHex);
  if (format === "lms") return lmsVerifyBytes(msg, sig, pk);
  return hssVerifyBytes(msg, sig, pk);
}

// ============================================================
// op 注册
// ============================================================

function msgBytes(t, mode) {
  const s0 = String(t == null ? "" : t);
  if (mode === "hex") return hexToBytes(s0.replace(/\s+/g, ""));
  return new TextEncoder().encode(s0);
}

function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

const XMSS_KAT = {
  skSeed: "061550234D158C5EC95595FE04EF7A25767F2E24CC2BC479D09D86DC9ABCFDE7",
  skPrf: "056A8C266F9EF97ED08541DBD2E1FFA19810F5392D076276EF41277C3AB6E94A",
  pubSeed: "04562AD35E8ECAFAAFDA16981CDAA147606BEEA62801342AF13C8B5535F72F94",
  root: "B901B8D9332FE458EB6DE87AF74655D0B5AD936A66FDB6AC9D1B8CF25BB6DB84",
};

const XMSS_SET_OPTIONS = [
  { value: "XMSS-SHA2_10_256", label: "XMSS-SHA2_10_256 (OID 0x00000001)" },
  { value: "XMSS-SHAKE_10_256", label: "XMSS-SHAKE_10_256 (OID 0x00000007)" },
];

const XMSS_VERIFY_SET_OPTIONS = [
  { value: "auto", label: "自动（按 68B OID 识别，64B 默认 SHA2_10_256）" },
  ...XMSS_SET_OPTIONS,
];

register({
  id: "xmssKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:post-quantum", "math:hash-based", "purpose:authentication", "data:text"],
  family: "xmss",
  familyLabel: "keygen",
  cat: "asym",
  name: "XMSS 密钥生成",
  desc: "RFC 8391 XMSS-SHA2_10_256 / XMSS-SHAKE_10_256（n=32,w=16,h=10）密钥对生成，纯 JS。SK_SEED/SK_PRF/PUB_SEED 各 32B hex 可固定复现；默认随机。⚠ 状态签名：idx 不可重用",
  params: [
    { key: "set", label: "参数集", type: "select", default: "XMSS-SHA2_10_256", options: XMSS_SET_OPTIONS },
    { sensitive: true, key: "skSeed", label: "SK_SEED (hex 32B，留空随机)", type: "text", default: "", placeholder: XMSS_KAT.skSeed },
    { key: "skPrf", label: "SK_PRF (hex 32B，留空随机)", type: "text", default: "", placeholder: XMSS_KAT.skPrf },
    { key: "pubSeed", label: "PUB_SEED (hex 32B，留空随机)", type: "text", default: "", placeholder: XMSS_KAT.pubSeed },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥摘要 JSON" },
      { key: "publicKey", source: "json", path: ["pkOid"], format: "text", label: "公钥 pk (hex)" },
      { key: "root", source: "json", path: ["root"], format: "text", label: "Merkle 根 root (hex)" },
      { key: "privateKey", source: "json", path: ["skSeed"], format: "text", label: "私钥种子 SK_SEED (hex)" },
      { key: "status", source: "status", format: "text", label: "执行状态" },
    ],
  },
  run: (_t, p = {}) => {
    const r = xmssKeyGenBytes(p.skSeed, p.skPrf, p.pubSeed, p.set);
    const fixed = String(p.skSeed || p.skPrf || p.pubSeed).trim() !== "";
    const oidHex = "0x" + r.oid.toString(16).padStart(8, "0");
    const skSeedHex = bytesToHex(r.skSeed);
    const skPrfHex = bytesToHex(r.skPrf);
    const pubSeedHex = bytesToHex(r.pubSeed);
    const rootHex = bytesToHex(r.root);
    const pkOidHex = bytesToHex(r.pkOid);
    return {
      status: "ok",
      text: [
        `参数集: ${r.set} (n=32, w=16, len=67, h=10, OID ${oidHex})`,
        `SK_SEED: ${skSeedHex}`,
        `SK_PRF:  ${skPrfHex}`,
        `PUB_SEED: ${pubSeedHex}`,
        `root: ${rootHex}`,
        "",
        `公钥 pk (${r.pkOid.length}B = OID‖root‖PUB_SEED):`,
        pkOidHex,
        "",
        "⚠ 状态签名：每签一条消息消耗一个 index（0..1023），index 重用=私钥泄露。",
        fixed ? "（固定种子 → 可复现确定性向量）" : "（本次为随机种子）",
      ].join("\n"),
      json: { parameterSet: r.set, oid: oidHex, skSeed: skSeedHex, skPrf: skPrfHex, pubSeed: pubSeedHex, root: rootHex, pkOid: pkOidHex },
    };
  },
});

register({
  id: "xmssSign",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "sign" },
  tags: ["domain:post-quantum", "math:hash-based", "purpose:authentication", "data:text"],
  family: "xmss",
  familyLabel: "sign",
  acceptsBytes: true,
  cat: "asym",
  name: "XMSS 签名",
  desc: "RFC 8391 XMSS-SHA2_10_256 / XMSS-SHAKE_10_256 签名：R=PRF(SK_PRF,idx)，M'=H_msg(R‖root‖idx‖M)，WOTS+ 签 M' + 认证路径。签名 2500B。⚠ 真实使用必须维护 state，index 重用=私钥泄露",
  params: [
    { key: "set", label: "参数集", type: "select", default: "XMSS-SHA2_10_256", options: XMSS_SET_OPTIONS },
    { sensitive: true, key: "skSeed", label: "SK_SEED (hex 32B)", type: "text", default: "", placeholder: XMSS_KAT.skSeed },
    { key: "skPrf", label: "SK_PRF (hex 32B)", type: "text", default: "", placeholder: XMSS_KAT.skPrf },
    { key: "pubSeed", label: "PUB_SEED (hex 32B)", type: "text", default: "", placeholder: XMSS_KAT.pubSeed },
    { key: "root", label: "root (hex 32B，密钥生成输出)", type: "text", default: "", placeholder: XMSS_KAT.root },
    { key: "idx", label: "签名 index (0..1023，不可重用)", type: "number", default: 0 },
  ],
  run: (t, p = {}) => {
    if (p && p.msgMode != null && String(p.msgMode).toLowerCase() !== "text") {
      throw new Error("msgMode 该参数已废弃，请改用输入视图");
    }
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : msgBytes(t, "text");
    const r = xmssSignFull(msg, p.skSeed, p.skPrf, p.pubSeed, p.root, Number(p.idx), p.set);
    return {
      text: [
        `参数集: ${r.set} (n=32, w=16, len=67, h=10)`,
        `消息 M: ${msg.length} B（UTF-8）`,
        `index idx_sig: ${Number(p.idx)}（已消耗，不可再用）`,
        `签名 Sig (${r.sig.length} B = idx4 ‖ R32 ‖ WOTS+2144 ‖ auth320):`,
        bytesToHex(r.sig),
        "",
        "⚠ 真实使用须把 index +1 持久化到 state 后才能输出签名。",
      ].join("\n"),
      files: [
        { name: `${r.set.toLowerCase()}_idx${Number(p.idx)}.sig`, mime: "application/octet-stream", bytes: r.sig },
      ],
    };
  },
});

register({
  id: "xmssVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "verify" },
  tags: ["domain:post-quantum", "math:hash-based", "purpose:authentication", "data:text"],
  family: "xmss",
  familyLabel: "verify",
  acceptsBytes: true,
  cat: "asym",
  name: "XMSS 验签",
  desc: "RFC 8391 XMSS-SHA2_10_256 / XMSS-SHAKE_10_256 验签：WOTS_pkFromSig → L-tree → 认证路径重算根节点，比对公钥 root。pk 64B（root‖PUB_SEED）或 68B（含 OID）",
  params: [
    { key: "set", label: "参数集", type: "select", default: "auto", options: XMSS_VERIFY_SET_OPTIONS },
    { key: "pk", label: "公钥 pk (hex 64B 或 68B 带 OID)", type: "text", default: "", placeholder: "root‖PUB_SEED 或 OID‖root‖PUB_SEED" },
    { key: "sig", label: "签名 Sig (hex 2500B)", type: "text", default: "", placeholder: "签名输出的 Sig hex" },
  ],
  run: (t, p = {}) => {
    if (p && p.msgMode != null && String(p.msgMode).toLowerCase() !== "text") {
      throw new Error("msgMode 该参数已废弃，请改用输入视图");
    }
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : msgBytes(t, "text");
    const r = xmssVerifyFull(msg, p.pk, p.sig, p.set || "auto");
    const lines = [
      `参数集: ${r.set || "XMSS"} (n=32, w=16, len=67, h=10)`,
      `消息 M: ${msg.length} B（UTF-8）`,
    ];
    if (r.idx != null) lines.push(`签名 index: ${r.idx}`);
    lines.push(`结论: ${r.valid ? "✓ 合法（验证通过）" : "✗ 不合法"} — ${r.reason}`);
    return { text: lines.join("\n") };
  },
});

const LMS_KAT2 = {
  seedTop: "558b8966c48ae9cb898b423c83443aae014a72f1b1ab5cc85cf1d892903b5439",
  iTop: "d08fabd4a2091ff0a8cb4ed834e74534",
  seedBot: "a1c4696e2608035a886100d05cd99945eb3370731884a8235e2fb3d4d71f2547",
  iBot: "215f83b7ccb9acbcd08db97b0d04dc2b",
};

register({
  id: "lmsKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:post-quantum", "math:hash-based", "purpose:key-generation", "data:text"],
  family: "lms",
  familyLabel: "keygen",
  io: "none",
  cat: "postQuantum",
  name: "LMS 密钥生成",
  desc: "RFC 8554 LMS 密钥对生成（LMS_SHA256_M32_H5 / H10 + LMOTS_SHA256_N32_W4 / W8），按 Appendix A 从 SEED 与树标识 I 构建 Merkle 树，输出 56B LMS 公钥与 60B HSS L=1 公钥（兼容 lmsSign / lmsVerify）",
  params: [
    { key: "h", label: "树高 h", type: "select", default: "h5", options: [
      { value: "h5", label: "LMS_SHA256_M32_H5 (type 5, 32 次签名)" },
      { value: "h10", label: "LMS_SHA256_M32_H10 (type 6, 1024 次签名)" },
    ] },
    { key: "w", label: "Winternitz w", type: "select", default: "w8", options: [
      { value: "w8", label: "LMOTS_SHA256_N32_W8 (type 4, p=34)" },
      { value: "w4", label: "LMOTS_SHA256_N32_W4 (type 3, p=67)" },
    ] },
    { sensitive: true, key: "seed", label: "私钥 SEED (hex 32B，留空随机)", type: "text", default: "", placeholder: LMS_KAT2.seedTop },
    { key: "i", label: "树标识 I (hex 16B，留空随机)", type: "text", default: "", placeholder: LMS_KAT2.iTop },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥对摘要 JSON", labelKey: "op.lmsKeyGen.port.summary" },
      { key: "publicKey", source: "json", path: ["pk"], format: "text", label: "LMS 公钥 pk (hex 56B)", labelKey: "op.lmsKeyGen.port.publicKey" },
      { key: "hssPublicKey", source: "json", path: ["hssPk"], format: "text", label: "HSS L=1 公钥 (hex 60B)", labelKey: "op.lmsKeyGen.port.hssPublicKey" },
      { key: "seed", source: "json", path: ["seed"], format: "text", label: "私钥 SEED (hex 32B)", labelKey: "op.lmsKeyGen.port.seed" },
      { key: "identifier", source: "json", path: ["i"], format: "text", label: "树标识 I (hex 16B)", labelKey: "op.lmsKeyGen.port.identifier" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.lmsKeyGen.port.status" },
    ],
  },
  run: (_t, p = {}) => {
    const r = lmsKeyGenBytes(p);
    const pkHex = bytesToHex(r.pk);
    const hssPkHex = bytesToHex(r.hssPk);
    const seedHex = bytesToHex(r.seed);
    const iHex = bytesToHex(r.i);
    const rootHex = bytesToHex(r.root);
    return {
      status: "ok",
      text: [
        `标准: RFC 8554 — ${r.lmsType.name} (type ${r.lmsType.type}, 2^${r.lmsType.h}=${r.maxSignatures} 次签名) + ${r.otsType.name} (type ${r.otsType.type}, p=${r.otsType.p})`,
        `树标识 I (16 B): ${iHex}`,
        `私钥 SEED (32 B): ${seedHex}`,
        `根节点 T[1] (32 B): ${rootHex}`,
        `LMS 公钥 pk (${r.pk.length} B = lmsType‖otsType‖I‖T[1]):`,
        pkHex,
        `HSS L=1 公钥 (${r.hssPk.length} B = u32(1)‖pk):`,
        hssPkHex,
        "",
        "⚠ 状态签名：SEED 与已消耗索引 q 属于敏感状态材料，同一 q 绝不可重复签名。",
      ].join("\n"),
      json: {
        lmsType: r.lmsType.name,
        otsType: r.otsType.name,
        maxSignatures: r.maxSignatures,
        i: iHex,
        seed: seedHex,
        root: rootHex,
        pk: pkHex,
        hssPk: hssPkHex,
      },
      files: [
        { name: "lms_pub.hex", mime: "text/plain", bytes: ENC.encode(pkHex + "\n") },
        { name: "lms_seed.priv.hex", mime: "text/plain", bytes: ENC.encode(seedHex + "\n") },
      ],
    };
  },
});

register({
  id: "lmsSign",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "sign" },
  tags: ["domain:post-quantum", "math:hash-based", "purpose:authentication", "data:text"],
  family: "lms",
  familyLabel: "sign",
  acceptsBytes: true,
  cat: "asym",
  name: "LMS/HSS 签名",
  desc: "RFC 8554 LMS 单级或 HSS 两级签名（SHA-256，h=5/10，w=4/8），私钥按 Appendix A 从 SEED 伪随机派生（x=H(I‖q‖i‖0xff‖SEED)）。SEED/I/C 固定即可复现官方向量（TC2 口径）。⚠ 状态签名：q 不可重用",
  params: [
    { key: "mode", label: "签名模式", type: "select", default: "hss", options: [
      { value: "hss", label: "HSS 两级（RFC 8554 TC 口径）" },
      { value: "lms", label: "LMS 单级" },
    ] },
    { key: "h", label: "顶层/单级树高 h", type: "select", default: "h5", options: [
      { value: "h5", label: "LMS_SHA256_M32_H5 (type 5)" },
      { value: "h10", label: "LMS_SHA256_M32_H10 (type 6)" },
    ] },
    { key: "w", label: "顶层/单级 Winternitz w", type: "select", default: "w8", options: [
      { value: "w8", label: "LMOTS_SHA256_N32_W8 (type 4, p=34)" },
      { value: "w4", label: "LMOTS_SHA256_N32_W4 (type 3, p=67)" },
    ] },
    { key: "h2", label: "底层树高 h（仅 HSS，可与顶层不同）", type: "select", default: "h5", options: [
      { value: "h5", label: "LMS_SHA256_M32_H5 (type 5)" },
      { value: "h10", label: "LMS_SHA256_M32_H10 (type 6)" },
    ] },
    { key: "w2", label: "底层 Winternitz w（仅 HSS）", type: "select", default: "w8", options: [
      { value: "w8", label: "LMOTS_SHA256_N32_W8 (type 4, p=34)" },
      { value: "w4", label: "LMOTS_SHA256_N32_W4 (type 3, p=67)" },
    ] },
    { sensitive: true, key: "seed", label: "顶层 SEED (hex 32B)", type: "text", default: "", placeholder: LMS_KAT2.seedTop },
    { key: "i", label: "顶层 I (hex 16B)", type: "text", default: "", placeholder: LMS_KAT2.iTop },
    { key: "qTop", label: "顶层 index q（签底层公钥用）", type: "number", default: 3 },
    { sensitive: true, key: "c2", label: "顶层随机数 C (hex 32B)", type: "text", default: "", placeholder: "官方 TC2 顶层 C 可留空随机" },
    { sensitive: true, key: "seed2", label: "底层 SEED (hex 32B，仅 HSS)", type: "text", default: "", placeholder: LMS_KAT2.seedBot },
    { key: "i2", label: "底层 I (hex 16B，仅 HSS)", type: "text", default: "", placeholder: LMS_KAT2.iBot },
    { key: "q", label: "底层/单级 index q（签消息用，不可重用）", type: "number", default: 0 },
    { sensitive: true, key: "c", label: "底层/单级随机数 C (hex 32B)", type: "text", default: "", placeholder: "留空随机；固定可复现向量" },
  ],
  run: (t, p = {}) => {
    if (p && p.msgMode != null && String(p.msgMode).toLowerCase() !== "text") {
      throw new Error("msgMode 该参数已废弃，请改用输入视图");
    }
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : msgBytes(t, "text");
    const r = lmsSignFull(msg, p);
    const nm = (s) => (s === "h10" ? "H10" : "H5");
    const nw = (s) => (s === "w8" ? "W8" : "W4");
    if (p.mode === "hss") {
      return {
        text: [
          `参数集: HSS L=2, 顶层 LMS_SHA256_M32_${nm(p.h)}/${nw(p.w)} + 底层 LMS_SHA256_M32_${nm(p.h2)}/${nw(p.w2)}`,
          `消息 M: ${msg.length} B（UTF-8）`,
          `顶层 q=${Number(p.qTop)}（签底层公钥），底层 q=${Number(p.q)}（签消息，已消耗）`,
          `HSS 公钥 (${r.hssPub.length}B = levels‖LMS type‖LMOTS type‖I‖K):`,
          bytesToHex(r.hssPub),
          `HSS 签名 (${r.hssSig.length}B):`,
          bytesToHex(r.hssSig),
          "",
          "⚠ 真实使用必须持久化各层 q state；index 重用=私钥泄露。",
        ].join("\n"),
        files: [
          { name: "hss.pub", mime: "application/octet-stream", bytes: r.hssPub },
          { name: "hss.sig", mime: "application/octet-stream", bytes: r.hssSig },
        ],
      };
    }
    return {
      text: [
        `参数集: LMS_SHA256_M32_${nm(p.h)} + LMOTS_SHA256_N32_${nw(p.w)}（单级 LMS）`,
        `消息 M: ${msg.length} B（UTF-8）`,
        `index q=${Number(p.q)}（已消耗，不可再用）`,
        `LMS 公钥 (${r.pk.length}B):`,
        bytesToHex(r.pk),
        `LMS 签名 (${r.sig.length}B):`,
        bytesToHex(r.sig),
        "",
        "⚠ 真实使用必须持久化 q state；index 重用=私钥泄露。",
      ].join("\n"),
      files: [
        { name: "lms.pub", mime: "application/octet-stream", bytes: r.pk },
        { name: "lms.sig", mime: "application/octet-stream", bytes: r.sig },
      ],
    };
  },
});

register({
  id: "lmsVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "verify" },
  tags: ["domain:post-quantum", "math:hash-based", "purpose:authentication", "data:text"],
  family: "lms",
  familyLabel: "verify",
  acceptsBytes: true,
  cat: "asym",
  name: "LMS/HSS 验签",
  desc: "RFC 8554 验签：HSS 多级（逐层 LMS 验签，签名自描述解析）或 LMS 单级。LM-OTS 公钥候选 Kc → D_LEAF/D_INTR 逐层重算根 → 比对 K。支持官方向量 TC1/TC2 的公钥+签名直接粘贴",
  params: [
    { key: "format", label: "签名/公钥格式", type: "select", default: "hss", options: [
      { value: "hss", label: "HSS（Nspk 前缀，含 L=1）" },
      { value: "lms", label: "LMS 单级" },
    ] },
    { key: "pk", label: "公钥 (hex：HSS 60B / LMS 56B)", type: "text", default: "", placeholder: "levels‖LMS type‖LMOTS type‖I‖K" },
    { key: "sig", label: "签名 (hex)", type: "text", default: "", placeholder: "HSS/LMS 签名 hex" },
  ],
  run: (t, p = {}) => {
    if (p && p.msgMode != null && String(p.msgMode).toLowerCase() !== "text") {
      throw new Error("msgMode 该参数已废弃，请改用输入视图");
    }
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : msgBytes(t, "text");
    const r = lmsVerifyFull(msg, p.pk, p.sig, p.format);
    return {
      text: [
        "参数集: RFC 8554（SHA-256 系，签名自描述解析 typecode）",
        `消息 M: ${msg.length} B（UTF-8）`,
        `结论: ${r.valid ? "✓ 合法（验证通过）" : "✗ 不合法"} — ${r.reason}`,
      ].join("\n"),
    };
  },
});
