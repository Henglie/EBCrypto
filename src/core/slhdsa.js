/*
 * SLH-DSA key generation, pure and pre-hash (HashSLH-DSA) signing and verification.
 * FIPS 205 (2024-08-13), https://doi.org/10.6028/NIST.FIPS.205
 *
 * Internal algorithms: 18 keygen, 19 sign, 20 verify.
 * External pure interfaces: 21 keygen, 22 sign, 24 verify.
 * External pre-hash (HashSLH-DSA) interfaces: 23 sign, 25 verify
 *   (SHA-256 / SHA-512 / SHAKE128-32B / SHAKE256-64B with DER OID framing).
 *
 * All twelve SHA2/SHAKE parameter sets are defined in Table 2 (§11).
 * SHA2 instantiations use compressed 22-byte addresses (§11.2);
 * SHAKE instantiations use complete 32-byte addresses (§11.1).
 * The internal compressed storage is expanded before each SHAKE call.
 * Hash primitives reuse the vendored pure-JavaScript SHA-2/SHAKE library.
 * Random generation uses the shared randSource, including hedged signing.
 *
 * Historical short set names keep their SHA2 meaning and default 128s.
 * Input representation and output files remain separate from algorithms.
 */

import { register } from "./registry.js";
import { sha256, sha512 } from "./lib/nobleGroups/hashes/sha2.js";
import { shake128_32, shake256_64 as shake256 } from "./lib/nobleGroups/hashes/sha3.js";
import { checkLimit } from "./limitGuard.js";
import { randomBytes as randBytes } from "./randSource.js"; // 统一随机源（默认档 system 逐字节零回归）

// ============================================================
// 字节工具
// ============================================================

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
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function concatBytes(...arrs) {
  let total = 0;
  for (const a of arrs) total += a.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrs) { out.set(a, off); off += a.length; }
  return out;
}

/** 大端 u64 → 8 字节。 */
function ullToBytes8(v) {
  const b = new Uint8Array(8);
  let x = BigInt(v);
  for (let i = 7; i >= 0; i--) { b[i] = Number(x & 0xffn); x >>= 8n; }
  return b;
}

/** 大端 u32 → 4 字节。 */
function u32ToBytes(v) {
  const b = new Uint8Array(4);
  const x = v >>> 0;
  b[0] = (x >> 24) & 0xff; b[1] = (x >> 16) & 0xff; b[2] = (x >> 8) & 0xff; b[3] = x & 0xff;
  return b;
}

function bytesToUllBE(inp, inlen) {
  let r = 0n;
  for (let i = 0; i < inlen; i++) r = (r << 8n) | BigInt(inp[i]);
  return r;
}

function randomBytes(n) {
  return randBytes(n);
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ============================================================
// 参数集（FIPS 205 §11 Table 2）
// ============================================================

const PARAM_SHAPES = Object.freeze({
  "128s": { n: 16, h: 63, d: 7, forsHeight: 12, forsTrees: 14 },
  "128f": { n: 16, h: 66, d: 22, forsHeight: 6, forsTrees: 33 },
  "192s": { n: 24, h: 63, d: 7, forsHeight: 14, forsTrees: 17 },
  "192f": { n: 24, h: 66, d: 22, forsHeight: 8, forsTrees: 33 },
  "256s": { n: 32, h: 64, d: 8, forsHeight: 14, forsTrees: 22 },
  "256f": { n: 32, h: 68, d: 17, forsHeight: 9, forsTrees: 35 },
});

function getSet(key) {
  let name = String(key == null ? "128s" : key).trim()
    .replace(/^SLH-DSA-/i, "").replace(/^SPHINCS\s*\+?\s*-/i, "");
  const match = /^(?:(SHA2|SHAKE)-)?(128[fs]|192[fs]|256[fs])$/i.exec(name);
  if (!match) throw new Error("未知 SLH-DSA 参数集；请选择 SHA2/SHAKE 的 128s/128f/192s/192f/256s/256f");
  const family = (match[1] || "SHA2").toUpperCase(), shape = match[2].toLowerCase();
  const b = PARAM_SHAPES[shape], shake = family === "SHAKE";
  name = shake ? "SHAKE-" + shape : shape;
  const wotsLogW = 4, wotsLen1 = 2 * b.n, wotsLen2 = 3, wotsLen = wotsLen1 + wotsLen2;
  const treeHeight = b.h / b.d;
  const forsMsgBytes = Math.ceil(b.forsHeight * b.forsTrees / 8);
  const forsBytes = (b.forsHeight + 1) * b.forsTrees * b.n, wotsBytes = wotsLen * b.n;
  const treeBits = treeHeight * (b.d - 1), treeBytes = Math.ceil(treeBits / 8), leafBytes = Math.ceil(treeHeight / 8);
  const dgstBytes = forsMsgBytes + treeBytes + leafBytes;
  return { name, family, shape, canonicalName: "SLH-DSA-" + family + "-" + shape,
    ...b, shake, sha512: !shake && b.n >= 24,
    wotsLogW, wotsLen1, wotsLen2, wotsLen, treeHeight, forsMsgBytes, forsBytes,
    wotsBytes, treeBits, treeBytes, leafBytes, dgstBytes,
    pkLen: 2 * b.n, skLen: 4 * b.n, sigLen: b.n + forsBytes + b.d * wotsBytes + b.h * b.n };
}

function checkMessageBytes(msg) {
  if (!(msg instanceof Uint8Array)) throw new TypeError("SLH-DSA message must be a Uint8Array");
  checkLimit({ scope: "slhdsa.message", actual: msg.byteLength, soft: 2097152, hard: 16777216, label: "SLH-DSA 消息", unit: "B" });
}

// SHA-2 and SHAKE256 reuse the existing vendored pure-JavaScript hash primitives.
// FIPS 205 §11 instantiations below retain their distinct address and domain formats.

// ============================================================
// ADRS 地址字段（FIPS 205 §4.3；§11.2 Table 3 压缩形式）
// ============================================================
const ADDR_TYPE_WOTS = 0, ADDR_TYPE_WOTSPK = 1, ADDR_TYPE_HASHTREE = 2,
  ADDR_TYPE_FORSTREE = 3, ADDR_TYPE_FORSPK = 4, ADDR_TYPE_WOTSPRF = 5, ADDR_TYPE_FORSPRF = 6;

const ADDR_BYTES = 22; // SPX_SHA256_ADDR_BYTES

function newAddr() { return new Uint8Array(32); }
function setLayerAddr(addr, layer) { addr[0] = layer & 0xff; }
function setTreeAddr(addr, tree) { const b = ullToBytes8(tree); for (let i = 0; i < 8; i++) addr[1 + i] = b[i]; }
function setType(addr, type) { addr[9] = type & 0xff; }
function setKeypairAddr(addr, kp) { const b = u32ToBytes(kp); for (let i = 0; i < 4; i++) addr[10 + i] = b[i]; }
function setChainAddr(addr, chain) { addr[17] = chain & 0xff; }
function setHashAddr(addr, hash) { addr[21] = hash & 0xff; }
function setTreeHeight(addr, h) { addr[17] = h & 0xff; }
function setTreeIndex(addr, idx) { const b = u32ToBytes(idx); for (let i = 0; i < 4; i++) addr[18 + i] = b[i]; }
function copySubtreeAddr(out, inp) { for (let i = 0; i < 9; i++) out[i] = inp[i]; }
function copyKeypairAddr(out, inp) { for (let i = 0; i < 9; i++) out[i] = inp[i]; for (let i = 10; i < 14; i++) out[i] = inp[i]; }
// Expand the SHA2 compressed address into the full FIPS 205 32-byte address.
// The tree address occupies 12 bytes; the high four bytes are zero for these sets.
function fullAddress(addr) {
  const out = new Uint8Array(32);
  out[3] = addr[0];
  out.set(addr.subarray(1, 9), 8);
  out[19] = addr[9];
  out.set(addr.subarray(10, 22), 20);
  return out;
}

function makeCtx(s, pubSeed, skSeed) {
  return { s, pubSeed, skSeed };
}

// 统一次哈希 T_l。inblocks：1（F）或 2+（T_l 多块）；in 为 inblocks*n 字节。
// thash(out, in, inblocks, ctx, addr) 写 n 字节到 out。
function thash(out, inp, inblocks, ctx, addr) {
  const s = ctx.s;
  const n = s.n;
  const data = inp.subarray(0, inblocks * n);
  if (s.shake) {
    out.set(shake256(concatBytes(ctx.pubSeed, fullAddress(addr), data), { dkLen: n }));
  } else if (inblocks > 1 && s.sha512) {
    // SHA-512 变体：pub_seed || 0^(128-n) || addr[0:22] || data
    const msg = concatBytes(ctx.pubSeed, new Uint8Array(128 - n), addr.subarray(0, ADDR_BYTES), data);
    out.set(sha512(msg).subarray(0, n));
  } else {
    // SHA-256：pub_seed || 0^(64-n) || addr[0:22] || data
    const msg = concatBytes(ctx.pubSeed, new Uint8Array(64 - n), addr.subarray(0, ADDR_BYTES), data);
    out.set(sha256(msg).subarray(0, n));
  }
}

// PRF returns n bytes: SHA2 uses SHA-256, SHAKE uses SHAKE256 with full ADRS.
function prfAddr(out, ctx, addr) {
  const n = ctx.s.n;
  if (ctx.s.shake) {
    out.set(shake256(concatBytes(ctx.pubSeed, fullAddress(addr), ctx.skSeed), { dkLen: n }));
    return;
  }
  const msg = concatBytes(ctx.pubSeed, new Uint8Array(64 - n), addr.subarray(0, ADDR_BYTES), ctx.skSeed);
  out.set(sha256(msg).subarray(0, n));
}

// shaX：H / MGF1 / HMAC 用。n>=24 → SHA-512，否则 SHA-256
function shaX(s, msg) { return (s.sha512 ? sha512 : sha256)(msg); }
function shaXOutLen(s) { return s.sha512 ? 64 : 32; }

// MGF1-SHAX(out, outlen, in, inlen)
function mgf1X(s, out, outlen, inp) {
  const hlen = shaXOutLen(s);
  let off = 0;
  for (let i = 0; off < outlen; i++) {
    const digest = shaX(s, concatBytes(inp, u32ToBytes(i)));
    const take = Math.min(hlen, outlen - off);
    out.set(digest.subarray(0, take), off);
    off += take;
  }
}

// ============================================================
// base_w / WOTS+（FIPS 205 §8，w=16）
// ============================================================

function baseW(output, outLen, input) {
  let inIdx = 0, bits = 0, total = 0;
  for (let consumed = 0; consumed < outLen; consumed++) {
    if (bits === 0) { total = input[inIdx]; inIdx++; bits += 8; }
    bits -= 4;
    output[consumed] = (total >> bits) & 0xf;
  }
}

function wotsChainLengths(msg, s) {
  const lengths = new Uint8Array(s.wotsLen);
  baseW(lengths, s.wotsLen1, msg);
  let csum = 0;
  for (let i = 0; i < s.wotsLen1; i++) csum += 15 - lengths[i];
  csum = csum << ((8 - ((s.wotsLen2 * 4) % 8)) % 8);
  const csumBytes = new Uint8Array((s.wotsLen2 * 4 + 7) >> 3);
  const be = ullToBytes8(csum);
  csumBytes.set(be.subarray(8 - csumBytes.length));
  baseW(lengths.subarray(s.wotsLen1), s.wotsLen2, csumBytes);
  return lengths;
}

function genChain(out, inp, start, steps, ctx, addr) {
  const n = ctx.s.n;
  out.set(inp.subarray(0, n));
  for (let i = start; i < start + steps; i++) {
    if (i >= 16) break;
    setHashAddr(addr, i);
    thash(out.subarray(0, n), out.subarray(0, n), 1, ctx, addr);
  }
}

// WOTS 从签名恢复公钥
function wotsPkFromSig(pk, sig, msg, ctx, addr) {
  const s = ctx.s;
  const n = s.n;
  const lengths = wotsChainLengths(msg, s);
  for (let i = 0; i < s.wotsLen; i++) {
    setChainAddr(addr, i);
    genChain(pk.subarray(i * n), sig.subarray(i * n), lengths[i], 16 - 1 - lengths[i], ctx, addr);
  }
}

// WOTS 叶子生成（大树建房），leafIdx 为当前树内叶子索引，info: {wotsSig, wotsSteps, wotsSignLeaf, leafAddr, pkAddr}
// 写 n 字节叶子到 dest（gen_leaf 的 dest = current[N]）。
function wotsGenLeaf(dest, ctx, leafIdx, info) {
  const s = ctx.s;
  const n = s.n;
  const leafAddr = info.leafAddr.slice();
  const pkAddr = info.pkAddr.slice();
  setKeypairAddr(leafAddr, leafIdx);
  setKeypairAddr(pkAddr, leafIdx);
  const pkBuf = new Uint8Array(s.wotsBytes);
  const buf = new Uint8Array(n);
  const isSign = (leafIdx === info.wotsSignLeaf);
  for (let i = 0; i < s.wotsLen; i++) {
    const wotsK = isSign ? info.wotsSteps[i] : 0xffffffff;
    setChainAddr(leafAddr, i);
    setHashAddr(leafAddr, 0);
    setType(leafAddr, ADDR_TYPE_WOTSPRF);
    prfAddr(buf, ctx, leafAddr);
    setType(leafAddr, ADDR_TYPE_WOTS);
    for (let k = 0; ; k++) {
      if (k === wotsK) info.wotsSig.set(buf.subarray(0, n), i * n);
      if (k === 15) break;
      setHashAddr(leafAddr, k);
      thash(buf.subarray(0, n), buf.subarray(0, n), 1, ctx, leafAddr);
    }
    pkBuf.set(buf.subarray(0, n), i * n);
  }
  thash(dest.subarray(0, n), pkBuf, s.wotsLen, ctx, pkAddr);
}

// ============================================================
// 通用 Merkle TreeHash（utilsx1.c treehashx1）
// ============================================================
// genLeaf(dest, ctx, idx, info) → dest 写 n 字节叶子（dest = current[N..2N] 的可写槽）。
function treehashx1(root, authPath, ctx, leafIdx, idxOffset, treeHeight, genLeaf, treeAddr, info) {
  const s = ctx.s;
  const n = s.n;
  const stack = new Uint8Array(treeHeight * n);
  const current = new Uint8Array(2 * n);
  const maxIdx = (1 << treeHeight) - 1;
  for (let idx = 0; ; idx++) {
    genLeaf(current.subarray(n, 2 * n), ctx, idx + idxOffset, info);
    let internalIdxOffset = idxOffset;
    let internalIdx = idx;
    let internalLeaf = leafIdx;
    let stackTop = 0; // Height reached by the current merged leaf.
    for (let h = 0; ; h++, internalIdx >>= 1, internalLeaf >>= 1) {
      if (h === treeHeight) { root.set(current.subarray(n, 2 * n)); return; }
      if ((internalIdx ^ internalLeaf) === 1) {
        authPath.set(current.subarray(n, 2 * n), h * n);
      }
      if ((internalIdx & 1) === 0 && idx < maxIdx) break;
      internalIdxOffset >>= 1;
      setTreeHeight(treeAddr, h + 1);
      setTreeIndex(treeAddr, ((internalIdx >> 1) + internalIdxOffset) >>> 0);
      current.set(stack.subarray(h * n, (h + 1) * n), 0);
      thash(current.subarray(n, 2 * n), current.subarray(0, 2 * n), 2, ctx, treeAddr);
      stackTop = h + 1; // 每次 thash 上推一层
    }
    stack.set(current.subarray(n, 2 * n), stackTop * n);
  }
}

function computeRoot(root, leaf, leafIdx, idxOffset, authPath, treeHeight, ctx, addr) {
  const s = ctx.s;
  const n = s.n;
  const buf = new Uint8Array(2 * n);
  let leafIdxNum = leafIdx >>> 0;
  let idxOff = idxOffset >>> 0;
  if (leafIdxNum & 1) {
    buf.set(leaf.subarray(0, n), n);
    buf.set(authPath.subarray(0, n), 0);
  } else {
    buf.set(leaf.subarray(0, n), 0);
    buf.set(authPath.subarray(0, n), n);
  }
  let ap = n;
  for (let i = 0; i < treeHeight - 1; i++) {
    leafIdxNum >>= 1; idxOff >>= 1;
    setTreeHeight(addr, i + 1);
    setTreeIndex(addr, (leafIdxNum + idxOff) >>> 0);
    const tmp = new Uint8Array(n);
    if ((leafIdxNum & 1) === 1) {
      thash(tmp.subarray(0, n), buf, 2, ctx, addr);
      buf.set(tmp.subarray(0, n), n);
      buf.set(authPath.subarray(ap, ap + n), 0);
    } else {
      thash(tmp.subarray(0, n), buf, 2, ctx, addr);
      buf.set(tmp.subarray(0, n), 0);
      buf.set(authPath.subarray(ap, ap + n), n);
    }
    ap += n;
  }
  leafIdxNum >>= 1; idxOff >>= 1;
  setTreeHeight(addr, treeHeight);
  setTreeIndex(addr, (leafIdxNum + idxOff) >>> 0);
  thash(root.subarray(0, n), buf, 2, ctx, addr);
}

// ============================================================
// FORS（FIPS 205 §9）
// ============================================================

function messageToIndices(indices, m, s) {
  let offset = 0;
  for (let i = 0; i < s.forsTrees; i++) {
    let idx = 0;
    for (let j = 0; j < s.forsHeight; j++) {
      const bit = (m[offset >> 3] >> (~offset & 7)) & 1;
      idx ^= bit << (s.forsHeight - 1 - j);
      offset++;
    }
    indices[i] = idx >>> 0;
  }
}

// FORS 叶子：prf(addr) 产生 SK，再 T_l 还原 leaf。写 n 字节到 dest（dest = current[N..2N]）。
function forsGenLeaf(dest, ctx, addrIdx, info) {
  const s = ctx.s;
  const n = s.n;
  const leafAddr = info.leafAddr.slice();
  setTreeIndex(leafAddr, addrIdx);
  setType(leafAddr, ADDR_TYPE_FORSPRF);
  const buf = new Uint8Array(n);
  prfAddr(buf, ctx, leafAddr);
  setType(leafAddr, ADDR_TYPE_FORSTREE);
  thash(dest.subarray(0, n), buf, 1, ctx, leafAddr);
}

function forsSign(sig, pk, m, ctx, forsAddr) {
  const s = ctx.s;
  const n = s.n;
  const t = s.forsTrees;
  const indices = new Uint32Array(t);
  messageToIndices(indices, m, s);
  const roots = new Uint8Array(t * n);
  const forsTreeAddr = forsAddr.slice();
  const forsLeafAddr = forsAddr.slice();
  const forsPkAddr = forsAddr.slice();
  setType(forsPkAddr, ADDR_TYPE_FORSPK);
  let sigOff = 0;
  for (let i = 0; i < t; i++) {
    const idxOffset = i * (1 << s.forsHeight);
    setTreeHeight(forsTreeAddr, 0);
    setTreeIndex(forsTreeAddr, (indices[i] + idxOffset) >>> 0);
    // 存 FORS SK 部分：直接取 PRF 值，不经过 T_l
    setType(forsTreeAddr, ADDR_TYPE_FORSPRF);
    const skSlot = sig.subarray(sigOff, sigOff + n);
    prfAddr(skSlot, ctx, forsTreeAddr);
    setType(forsTreeAddr, ADDR_TYPE_FORSTREE);
    const authPath = sig.subarray(sigOff + n, sigOff + (s.forsHeight + 1) * n);
    const rootSlot = roots.subarray(i * n, i * n + n);
    const info = { leafAddr: forsLeafAddr };
    treehashx1(rootSlot, authPath, ctx, indices[i], idxOffset, s.forsHeight,
      forsGenLeaf, forsTreeAddr, info);
    sigOff += (s.forsHeight + 1) * n;
  }
  thash(pk.subarray(0, n), roots, t, ctx, forsPkAddr);
}

function forsPkFromSig(pk, sig, m, ctx, forsAddr) {
  const s = ctx.s;
  const n = s.n;
  const t = s.forsTrees;
  const indices = new Uint32Array(t);
  messageToIndices(indices, m, s);
  const roots = new Uint8Array(t * n);
  const forsTreeAddr = forsAddr.slice();
  const forsPkAddr = forsAddr.slice();
  setType(forsTreeAddr, ADDR_TYPE_FORSTREE);
  setType(forsPkAddr, ADDR_TYPE_FORSPK);
  let sigOff = 0;
  const leaf = new Uint8Array(n);
  for (let i = 0; i < t; i++) {
    const idxOffset = i * (1 << s.forsHeight);
    setTreeHeight(forsTreeAddr, 0);
    setTreeIndex(forsTreeAddr, (indices[i] + idxOffset) >>> 0);
    forsSkToLeaf(leaf, sig.subarray(sigOff, sigOff + n), ctx, forsTreeAddr);
    sigOff += n;
    const rootSlot = roots.subarray(i * n, i * n + n);
    computeRoot(rootSlot, leaf, indices[i], idxOffset, sig.subarray(sigOff, sigOff + s.forsHeight * n), s.forsHeight, ctx, forsTreeAddr);
    sigOff += s.forsHeight * n;
  }
  thash(pk.subarray(0, n), roots, t, ctx, forsPkAddr);
}

function forsSkToLeaf(leaf, sk, ctx, leafAddr) {
  thash(leaf.subarray(0, ctx.s.n), sk.subarray(0, ctx.s.n), 1, ctx, leafAddr);
}

// ============================================================
// hypertree / Merkle（FIPS 205 §10.1）
// ============================================================

// 生成一个子树（layer i）的 WOTS 签名 + auth path + root。
function merkleSign(sig, root, ctx, wotsAddr, treeAddr, leafIdx) {
  const s = ctx.s;
  const n = s.n;
  const authPath = sig.subarray(s.wotsBytes, s.wotsBytes + s.treeHeight * n);
  const info = {
    wotsSig: sig.subarray(0, s.wotsBytes),
    wotsSteps: wotsChainLengths(root, s),
    wotsSignLeaf: leafIdx,
    leafAddr: wotsAddr.slice(),
    pkAddr: wotsAddr.slice(),
  };
  setType(treeAddr, ADDR_TYPE_HASHTREE);
  setType(info.pkAddr, ADDR_TYPE_WOTSPK);
  setType(info.leafAddr, ADDR_TYPE_WOTSPRF);
  treehashx1(root.subarray(0, n), authPath, ctx, leafIdx, 0, s.treeHeight,
    (dest, ctx2, idx, info2) => wotsGenLeaf(dest, ctx, idx, info), treeAddr, info);
}

// keygen：顶层子树（layer d-1）建房求 root（不生成签名）。
function merkleGenTopRoot(root, ctx) {
  const s = ctx.s;
  const n = s.n;
  const topTreeAddr = newAddr();
  const wotsAddr = newAddr();
  setLayerAddr(topTreeAddr, s.d - 1);
  setLayerAddr(wotsAddr, s.d - 1);
  const info = {
    wotsSig: new Uint8Array(s.wotsBytes),
    wotsSteps: new Uint8Array(s.wotsLen),
    wotsSignLeaf: 0xffffffff,
    leafAddr: wotsAddr.slice(),
    pkAddr: wotsAddr.slice(),
  };
  setType(topTreeAddr, ADDR_TYPE_HASHTREE);
  setType(info.pkAddr, ADDR_TYPE_WOTSPK);
  setType(info.leafAddr, ADDR_TYPE_WOTSPRF);
  treehashx1(root.subarray(0, n), new Uint8Array(s.treeHeight * n), ctx, 0, 0, s.treeHeight,
    (dest, ctx2, idx, info2) => wotsGenLeaf(dest, ctx, idx, info), topTreeAddr, info);
}

// ============================================================
// H_msg / R（FIPS 205 §10.2，hash_sha2.c）
// ============================================================

// HMAC-SHAX：HMAC(sk_prf, optrand || pre || m)，取前 n 字节 → R
function genMessageRandom(R, skPrf, optrand, pre, m, ctx) {
  const s = ctx.s;
  const n = s.n;
  if (s.shake) {
    R.set(shake256(concatBytes(skPrf, optrand, pre, m), { dkLen: n }));
    return;
  }
  const block = s.sha512 ? 128 : 64;
  const hash = (x) => shaX(s, x);
  const ipad = new Uint8Array(block);
  for (let i = 0; i < n; i++) ipad[i] = 0x36 ^ skPrf[i];
  for (let i = n; i < block; i++) ipad[i] = 0x36;
  const inner = hash(concatBytes(ipad, optrand, pre, m));
  const opad = new Uint8Array(block);
  for (let i = 0; i < n; i++) opad[i] = 0x5c ^ skPrf[i];
  for (let i = n; i < block; i++) opad[i] = 0x5c;
  const outer = hash(concatBytes(opad, inner));
  R.set(outer.subarray(0, n));
}

// hash_message：seed = SHA-X(R || FULL_PK || pre || m)，H_msg = MGF1-SHAX(R || pub_seed || seed)，
// 拆分 FORS_MSG / tree / leaf。返回 { tree: bigint, leafIdx }。
function hashMessage(mhash, R, pk, pre, m, ctx) {
  const s = ctx.s;
  const n = s.n;
  const dgst = new Uint8Array(s.dgstBytes);
  if (s.shake) {
    dgst.set(shake256(concatBytes(R, pk, pre, m), { dkLen: s.dgstBytes }));
  } else {
    const shOut = shaXOutLen(s), seed = new Uint8Array(2 * n + shOut);
    seed.set(R, 0);
    seed.set(pk.subarray(0, n), n);
    seed.set(shaX(s, concatBytes(R, pk, pre, m)), 2 * n);
    mgf1X(s, dgst, s.dgstBytes, seed);
  }
  mhash.set(dgst.subarray(0, s.forsMsgBytes));
  let off = s.forsMsgBytes;
  let tree = bytesToUllBE(dgst.subarray(off, off + s.treeBytes), s.treeBytes);
  off += s.treeBytes;
  let leafIdx = Number(bytesToUllBE(dgst.subarray(off, off + s.leafBytes), s.leafBytes));
  off += s.leafBytes;
  if (s.d !== 1) tree = tree & ((1n << BigInt(s.treeBits)) - 1n);
  else tree = 0n;
  leafIdx = leafIdx & ((1 << s.treeHeight) - 1);
  return { tree, leafIdx };
}

// ============================================================
// 顶层：keygen / sign / verify
// ============================================================

/** KeyGen（FIPS 205 Alg 18）：seed(3n B = SK.seed‖SK.PRF‖PK.seed) → pk(2n B), sk(4n B)。 */
export function slhdsaKeyGenBytes(setKey, seedHex) {
  const s = getSet(setKey);
  const n = s.n;
  let seed;
  if (seedHex == null || String(seedHex).trim() === "") {
    seed = randomBytes(3 * n);
  } else {
    seed = hexToBytes(seedHex);
    if (seed.length !== 3 * n) throw new Error(`种子须为 ${3 * n} 字节 hex（当前 ${seed.length}）`);
  }
  const skSeed = seed.subarray(0, n);
  const skPrf = seed.subarray(n, 2 * n);
  const pubSeed = seed.subarray(2 * n, 3 * n);
  const ctx = makeCtx(s, pubSeed.slice(), skSeed.slice());
  const pk = new Uint8Array(2 * n);
  const sk = new Uint8Array(4 * n);
  sk.set(skSeed, 0);
  sk.set(skPrf, n);
  sk.set(pubSeed, 2 * n);
  merkleGenTopRoot(sk.subarray(3 * n, 4 * n), ctx);
  pk.set(pubSeed, 0);
  pk.set(sk.subarray(3 * n, 4 * n), n);
  return { set: s.name, s, pk, sk };
}

// FIPS 205 §10.2 Algorithm 23/25 预哈希算法与 DER OID（11 字节完整 TLV，无 NULL 参数）
const PREHASH_SPECS = Object.freeze({
  "SHA-256":  Object.freeze({ oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01]), oidStr: "2.16.840.1.101.3.4.2.1", hash: (m) => sha256(m), digestLen: 32 }),
  "SHA-512":  Object.freeze({ oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x03]), oidStr: "2.16.840.1.101.3.4.2.3", hash: (m) => sha512(m), digestLen: 64 }),
  "SHAKE128": Object.freeze({ oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x0b]), oidStr: "2.16.840.1.101.3.4.2.11", hash: (m) => shake128_32(m, { dkLen: 32 }), digestLen: 32 }),
  "SHAKE256": Object.freeze({ oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x0c]), oidStr: "2.16.840.1.101.3.4.2.12", hash: (m) => shake256(m, { dkLen: 64 }), digestLen: 64 }),
});

function normalizePreHash(preHash) {
  if (preHash === undefined || preHash === null || preHash === "" || preHash === "none") return "none";
  if (typeof preHash === "string" && Object.prototype.hasOwnProperty.call(PREHASH_SPECS, preHash)) return preHash;
  throw new Error(`不支持的预哈希算法 preHash: ${preHash}（可选 none / SHA-256 / SHA-512 / SHAKE128 / SHAKE256）`);
}

function encodeCtxBytes(ctxStr) {
  if (ctxStr instanceof Uint8Array) return ctxStr;
  if (ctxStr && typeof ctxStr === "object" && typeof ctxStr.length === "number") return new Uint8Array(ctxStr);
  return new TextEncoder().encode(ctxStr == null ? "" : String(ctxStr));
}

function buildPreAndPayload(msg, ctxB, ph) {
  if (ph === "none") {
    const pre = new Uint8Array(2 + ctxB.length);
    pre[0] = 0x00;
    pre[1] = ctxB.length;
    pre.set(ctxB, 2);
    return { pre, payload: msg };
  }
  const spec = PREHASH_SPECS[ph];
  const pre = new Uint8Array(2 + ctxB.length + spec.oid.length);
  pre[0] = 0x01;
  pre[1] = ctxB.length;
  pre.set(ctxB, 2);
  pre.set(spec.oid, 2 + ctxB.length);
  return { pre, payload: spec.hash(msg) };
}

/** 构造 FIPS 205 §10.2 外部消息帧 M′（Pure 或 HashSLH-DSA）。 */
export function hashSlhdsaFormatMessage(msg, ctxStr = "", preHash = "none") {
  checkMessageBytes(msg);
  const ph = normalizePreHash(preHash);
  const ctxB = encodeCtxBytes(ctxStr);
  if (ctxB.length > 255) throw new Error(`上下文 ctx 须 ≤255 字节（当前 ${ctxB.length}）`);
  const { pre, payload } = buildPreAndPayload(msg, ctxB, ph);
  return concatBytes(pre, payload);
}

/** Pure Sign (FIPS 205 §10.2 Alg 22) & HashSLH-DSA Sign (Alg 23). Default preHash="none" preserves exact legacy behavior. */
export function slhdsaSignBytes(setKey, skHex, msg, ctxStr, rndHex, preHash = "none") {
  checkMessageBytes(msg);
  const ph = normalizePreHash(preHash);
  const s = getSet(setKey);
  const n = s.n;
  const sk = hexToBytes(skHex);
  if (sk.length !== s.skLen) throw new Error(`sk 长度错误：SLH-DSA-${s.name} 应为 ${s.skLen} 字节，实得 ${sk.length}`);
  const skSeed = sk.subarray(0, n);
  const skPrf = sk.subarray(n, 2 * n);
  const pk = sk.subarray(2 * n, 4 * n); // PUB_SEED || root
  const pubSeed = pk.subarray(0, n);
  const ctx = makeCtx(s, pubSeed.slice(), skSeed.slice());

  // FIPS 205 §10.2: Pure = 0x00 || |ctx| || ctx || M; HashSLH-DSA = 0x01 || |ctx| || ctx || OID_DER || PH(M)
  const ctxB = encodeCtxBytes(ctxStr);
  if (ctxB.length > 255) throw new Error(`上下文 ctx 须 ≤255 字节（当前 ${ctxB.length}）`);
  const { pre, payload } = buildPreAndPayload(msg, ctxB, ph);

  // optrand（addrnd）
  let optrand;
  if (rndHex == null || String(rndHex).trim() === "") optrand = pubSeed;
  else {
    optrand = hexToBytes(rndHex);
    if (optrand.length !== n) throw new Error(`rnd 须为 ${n} 字节 hex（当前 ${optrand.length}）`);
  }

  const R = new Uint8Array(n);
  genMessageRandom(R, skPrf, optrand, pre, payload, ctx);

  const mhash = new Uint8Array(s.forsMsgBytes);
  const hm = hashMessage(mhash, R, pk, pre, payload, ctx);
  let tree = hm.tree, leafIdx = hm.leafIdx;

  const sig = new Uint8Array(s.sigLen);
  sig.set(R, 0);
  let off = n;
  const wotsAddr = newAddr();
  const treeAddr = newAddr();
  setType(wotsAddr, ADDR_TYPE_WOTS);
  setType(treeAddr, ADDR_TYPE_HASHTREE);
  setTreeAddr(wotsAddr, tree);
  setKeypairAddr(wotsAddr, leafIdx);
  const forsRoot = new Uint8Array(n);
  forsSign(sig.subarray(off, off + s.forsBytes), forsRoot, mhash, ctx, wotsAddr);
  off += s.forsBytes;
  let root = forsRoot;
  for (let i = 0; i < s.d; i++) {
    setLayerAddr(treeAddr, i);
    setTreeAddr(treeAddr, tree);
    copySubtreeAddr(wotsAddr, treeAddr);
    setKeypairAddr(wotsAddr, leafIdx);
    merkleSign(sig.subarray(off, off + s.wotsBytes + s.treeHeight * n), root, ctx, wotsAddr, treeAddr, leafIdx);
    off += s.wotsBytes + s.treeHeight * n;
    leafIdx = Number(tree & BigInt((1 << s.treeHeight) - 1));
    tree = tree >> BigInt(s.treeHeight);
  }
  return { set: s.name, s, sig, preHash: ph };
}

/** Pure Verify (FIPS 205 §10.3 Alg 24) & HashSLH-DSA Verify (Alg 25). */
export function slhdsaVerifyBytes(setKey, pkHex, msg, ctxStr, sigHex, preHash = "none") {
  checkMessageBytes(msg);
  const ph = normalizePreHash(preHash);
  const s = getSet(setKey);
  const n = s.n;
  const pk = hexToBytes(pkHex);
  const sig = hexToBytes(sigHex);
  const detail = { sigLen: sig.length, expectedSigLen: s.sigLen, pkLen: pk.length, expectedPkLen: s.pkLen, preHash: ph };
  if (pk.length !== s.pkLen) return { valid: false, reason: "公钥长度不符", ...detail };
  if (sig.length !== s.sigLen) return { valid: false, reason: "签名长度不符", ...detail };

  const pubSeed = pk.subarray(0, n);
  const pubRoot = pk.subarray(n, 2 * n);
  const ctx = makeCtx(s, pubSeed.slice(), new Uint8Array(n));

  const ctxB = encodeCtxBytes(ctxStr);
  if (ctxB.length > 255) return { valid: false, reason: "上下文 ctx >255 字节", ...detail };
  const { pre, payload } = buildPreAndPayload(msg, ctxB, ph);

  const R = sig.subarray(0, n);
  const mhash = new Uint8Array(s.forsMsgBytes);
  const hm = hashMessage(mhash, R, pk, pre, payload, ctx);
  let tree = hm.tree, leafIdx = hm.leafIdx;

  let off = n;
  const wotsAddr = newAddr();
  const treeAddr = newAddr();
  const wotsPkAddr = newAddr();
  setType(wotsAddr, ADDR_TYPE_WOTS);
  setType(treeAddr, ADDR_TYPE_HASHTREE);
  setType(wotsPkAddr, ADDR_TYPE_WOTSPK);
  setTreeAddr(wotsAddr, tree);
  setKeypairAddr(wotsAddr, leafIdx);
  let root = new Uint8Array(n);
  forsPkFromSig(root, sig.subarray(off, off + s.forsBytes), mhash, ctx, wotsAddr);
  off += s.forsBytes;

  for (let i = 0; i < s.d; i++) {
    setLayerAddr(treeAddr, i);
    setTreeAddr(treeAddr, tree);
    copySubtreeAddr(wotsAddr, treeAddr);
    setKeypairAddr(wotsAddr, leafIdx);
    copyKeypairAddr(wotsPkAddr, wotsAddr);
    const wotsPk = new Uint8Array(s.wotsBytes);
    wotsPkFromSig(wotsPk, sig.subarray(off, off + s.wotsBytes), root, ctx, wotsAddr);
    off += s.wotsBytes;
    const leaf = new Uint8Array(n);
    thash(leaf.subarray(0, n), wotsPk, s.wotsLen, ctx, wotsPkAddr);
    const newRoot = new Uint8Array(n);
    computeRoot(newRoot, leaf, leafIdx, 0, sig.subarray(off, off + s.treeHeight * n), s.treeHeight, ctx, treeAddr);
    off += s.treeHeight * n;
    root = newRoot;
    leafIdx = Number(tree & BigInt((1 << s.treeHeight) - 1));
    tree = tree >> BigInt(s.treeHeight);
  }
  const valid = bytesEqual(root, pubRoot);
  return { valid, reason: valid ? "根节点重算与公钥一致（哈希树验证通过）" : "根节点重算不符（哈希树验证失败）", ...detail };
}

// ============================================================
// op 包装
// ============================================================

const SET_OPTIONS = ["128s", "128f", "192s", "256s", "192f", "256f",
  "SHAKE-128s", "SHAKE-128f", "SHAKE-192s", "SHAKE-192f", "SHAKE-256s", "SHAKE-256f"].map(value => {
    const s = getSet(value);
    return { value, label: s.canonicalName + " (" + s.sigLen + " B)" };
  });
const PREHASH_OPTIONS = [
  { value: "none", label: "纯模式 Pure（无预哈希）" },
  { value: "SHA-256", label: "HashSLH-DSA · SHA-256 (32B)" },
  { value: "SHA-512", label: "HashSLH-DSA · SHA-512 (64B)" },
  { value: "SHAKE128", label: "HashSLH-DSA · SHAKE128 (32B)" },
  { value: "SHAKE256", label: "HashSLH-DSA · SHAKE256 (64B)" },
];
const MSG_MODE_OPTIONS = [
  { value: "text", label: "文本 (UTF-8)" },
  { value: "hex", label: "Hex" },
];
const ENC = new TextEncoder();

function setSummary(s) {
  return `参数集: ${s.canonicalName} (n=${s.n}, h=${s.h}, d=${s.d}, FORS_H=${s.forsHeight}, FORS_T=${s.forsTrees}, 树高=${s.treeHeight}, WOTS_LEN=${s.wotsLen})`;
}

function msgBytes(t, mode) {
  const s0 = String(t == null ? "" : t);
  if (mode === "hex") return hexToBytes(s0.replace(/\s+/g, ""));
  return new TextEncoder().encode(s0);
}

/** 取视图真字节通道（params.rawBytes）；无则 null。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

/** 视图 text 模式字节与文本同构时让位给原文本层；真字节（hex/base64 视图、文件）原样优先。 */
function rawBytesOrNull(p, text) {
  const b = rawBytesOf(p);
  if (!b) return null;
  const t = new TextEncoder().encode(String(text == null ? "" : text));
  if (b.length === t.length) {
    let same = true;
    for (let i = 0; i < b.length; i++) if (b[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return b;
}

register({
  id: "slhdsaKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: {"run":"generateKeyPair"},
  tags: ["domain:post-quantum","math:hash-based","purpose:key-generation"],

  family: "slhdsa", familyLabel: "keygen",
  io: "none",
  cat: "asym",
  name: "SLH-DSA 密钥生成",
  desc: "FIPS 205 SLH-DSA（SHA2/SHAKE全部12参数集，后量子哈希签名）密钥对生成，种子3n字节可固定复现；算法18内部派生、算法21随机生成。纯JS本地计算，顶层XMSS子树求公钥根",
  params: [
    { key: "set", label: "参数集", type: "select", default: "128s", options: SET_OPTIONS },
    { sensitive: true, key: "seed", label: "种子 (hex 3n B，留空随机)", type: "text", default: "", placeholder: "SK.seed‖SK.PRF‖PK.seed，教学可固定" },
  ],
  run: (t, p = {}) => {
    const r = slhdsaKeyGenBytes(p.set, p.seed);
    return {
      text: [
        setSummary(r.s),
        `公钥 pk (${r.pk.length} B = PK.seed‖top-root):`,
        bytesToHex(r.pk),
        `私钥 sk (${r.sk.length} B = SK.seed‖SK.PRF‖PK.seed‖root):`,
        bytesToHex(r.sk),
        "",
        "sk ⚠ 敏感请妥善保管。点击下方按钮下载（hex 文本）。",
      ].join("\n"),
      files: [
        { name: `slhdsa${r.set}_pk.hex`, mime: "text/plain", bytes: ENC.encode(bytesToHex(r.pk) + "\n") },
        { name: `slhdsa${r.set}_sk.hex`, mime: "text/plain", bytes: ENC.encode(bytesToHex(r.sk) + "\n") },
      ],
    };
  },
});

register({
  id: "slhdsaSign",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: {"run":"sign"},
  tags: ["domain:post-quantum","math:hash-based","purpose:authentication"],

  acceptsBytes: true,
  family: "slhdsa", familyLabel: "sign",
  cat: "asym",
  name: "SLH-DSA 签名",
  desc: "FIPS 205 签名（纯 SLH-DSA Alg 22 与 HashSLH-DSA Alg 23 预哈希）：私钥 sk + 消息 + 上下文 ctx(≤255B) + 可选 preHash（none/SHA-256/SHA-512/SHAKE128/SHAKE256）；hedged 随机 rnd 或确定性 rnd=PK.seed",
  params: [
    { key: "set", label: "参数集", type: "select", default: "128s", options: SET_OPTIONS },
    { sensitive: true, key: "sk", label: "私钥 sk (hex)", type: "textarea", default: "", placeholder: "密钥生成的 sk hex" },
    { key: "ctx", label: "上下文 ctx (≤255B，默认空)", type: "text", default: "", placeholder: "FIPS 205 §10.2 域分隔上下文" },
    { key: "preHash", label: "预哈希模式 (FIPS 205 §10.2)", type: "select", default: "none", options: PREHASH_OPTIONS },
    { key: "rndMode", label: "随机性模式", type: "select", default: "hedged", options: [
      { value: "hedged", label: "随机 rnd（hedged）" },
      { value: "det", label: "确定性（rnd=PK.seed，可复现）" },
    ] },
    { key: "rnd", label: "rnd (hex n B，留空随机；det 忽略)", type: "text", default: "", placeholder: "教学复现可固定" },
  ],
  run: (t, p = {}) => {
    if (p && p.msgMode != null && String(p.msgMode).toLowerCase() !== "text") {
      throw new Error("msgMode 该参数已废弃，请改用输入视图");
    }
    const s = getSet(p.set);
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : msgBytes(t, "text");
    const preHash = normalizePreHash(p.preHash);
    // det uses PK.seed; hedged draws n random bytes unless rnd is explicitly supplied.
    let rnd;
    if (p.rndMode === "det") rnd = null;
    else rnd = (String(p.rnd == null ? "" : p.rnd).trim() === "" ? bytesToHex(randomBytes(s.n)) : p.rnd);
    const r = slhdsaSignBytes(p.set, p.sk, msg, p.ctx, rnd, preHash);
    const lines = [
      setSummary(s),
      `消息 M: ${msg.length} B（UTF-8）`,
    ];
    if (preHash !== "none") {
      const spec = PREHASH_SPECS[preHash];
      lines.push(`预哈希: HashSLH-DSA (${preHash}, OID ${spec.oidStr}, PH=${spec.digestLen} B)`);
    }
    lines.push(
      `签名 σ (${r.sig.length} B = R${s.n} + FORS${s.forsBytes} + ${s.d}×(WOTS${s.wotsBytes}+auth${s.treeHeight * s.n})):`,
      bytesToHex(r.sig),
      `注意：s档签名较小但生成更慢，f档更快但签名更大；SHA2与SHAKE不可混用。`,
    );
    return {
      text: lines.join("\n"),
      files: [
        { name: `slhdsa${r.set}.sig`, mime: "application/octet-stream", bytes: r.sig },
      ],
    };
  },
});

register({
  id: "slhdsaVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: {"run":"verify"},
  tags: ["domain:post-quantum","math:hash-based","purpose:authentication"],

  acceptsBytes: true,
  family: "slhdsa", familyLabel: "verify",
  cat: "asym",
  name: "SLH-DSA 验签",
  desc: "FIPS 205 验签（纯 SLH-DSA Alg 24 与 HashSLH-DSA Alg 25 预哈希，12 参数集）：pk、消息、签名、上下文与可选 preHash 重算 FORS 和超树根",
  params: [
    { key: "set", label: "参数集", type: "select", default: "128s", options: SET_OPTIONS },
    { key: "pk", label: "公钥 pk (hex)", type: "text", default: "", placeholder: "密钥生成的 pk hex" },
    { key: "sig", label: "签名 σ (hex)", type: "text", default: "", placeholder: "签名输出的 σ hex" },
    { key: "ctx", label: "上下文 ctx (≤255B，须与签名一致)", type: "text", default: "", placeholder: "FIPS 205 §10.2 域分隔上下文" },
    { key: "preHash", label: "预哈希模式 (FIPS 205 §10.2，须与签名一致)", type: "select", default: "none", options: PREHASH_OPTIONS },
  ],
  run: (t, p = {}) => {
    if (p && p.msgMode != null && String(p.msgMode).toLowerCase() !== "text") {
      throw new Error("msgMode 该参数已废弃，请改用输入视图");
    }
    const s = getSet(p.set);
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : msgBytes(t, "text");
    const preHash = normalizePreHash(p.preHash);
    const r = slhdsaVerifyBytes(p.set, p.pk, msg, p.ctx, p.sig, preHash);
    const lines = [
      setSummary(s),
      `消息 M: ${msg.length} B（UTF-8），ctx: ${ENC.encode(String(p.ctx || "")).length} B`,
    ];
    if (preHash !== "none") {
      const spec = PREHASH_SPECS[preHash];
      lines.push(`预哈希: HashSLH-DSA (${preHash}, OID ${spec.oidStr}, PH=${spec.digestLen} B)`);
    }
    lines.push(`签名长度: ${r.sigLen}/${r.expectedSigLen} B ${r.sigLen === r.expectedSigLen ? "✓" : "✗"}`);
    lines.push(`结论: ${r.valid ? "✓ 合法（验证通过）" : "✗ 不合法"} — ${r.reason}`);
    return { text: lines.join("\n") };
  },
});

export { getSet };
