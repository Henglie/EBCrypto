/*
 * fndsaFips206.js — FIPS 206 (FN-DSA) Draft Alignment & Pre-Hash / Context Layer (Cleanroom Pure JS)
 *
 * Standard & Status (Honest Draft Boundary):
 *   - Built directly atop our verified Falcon Specification v1.2 (2020-10-01) lattice, NTT,
 *     FFT/LDL, and ffSampling core (./falconKeygen.js, ./falconSign.js, ./falconVerify.js)
 *     without duplicating the 1,000+ lines of NTRU / Gaussian-sampling math.
 *   - Aligns the message-domain, pre-hash, public-key binding, and fixed-length padded
 *     signature container layers with NIST FIPS 206 (FN-DSA) draft discussions and Thomas
 *     Pornin's c-fn-dsa / rust-fn-dsa draft reference design:
 *       1. Domain separation & application context string `ctx` (0..255 B, length-prefixed):
 *            - Pure mode:     0x00 || len(ctx) || ctx || M
 *            - HashFN-DSA:    0x01 || len(ctx) || ctx || OID_DER(11B) || PH(M)
 *          Supported pre-hash functions & NIST DER OIDs (matching FIPS 204 / FIPS 205):
 *            SHA-256  (2.16.840.1.101.3.4.2.1,  32B), SHA-512  (2.16.840.1.101.3.4.2.3,  64B),
 *            SHAKE128 (2.16.840.1.101.3.4.2.11, 32B), SHAKE256 (2.16.840.1.101.3.4.2.12, 64B).
 *       2. Public-key binding (`hpk = SHAKE256(pk, 64)`, BUFF / SUF-CMA multi-user binding)
 *          in default `fips206-draft` profile:
 *            HashToPoint input = nonce(40B) || hpk(64B) || domain(1B) || len(ctx)(1B) || ctx || [OID ||] payload.
 *       3. Strict fixed-length padded signature container (0x39 -> 666 B for FN-DSA-512;
 *          0x3A -> 1280 B for FN-DSA-1024) with strict header byte, trailing-zero, and `-0` checks,
 *          plus infinity-norm reporting (`||s2||_inf` vs Yang Yu's draft bound 840).
 *       4. Explicit compatibility profiles: `fips206-draft` (default), `domain-prefix` (domain/ctx
 *          without `hpk`), and `falcon-v1.2` (legacy compatibility; rejects non-empty `ctx` or pre-hash).
 *
 * Explicit Remaining Draft-vs-Final Boundaries (NOT Final FIPS 206):
 *   - NIST FIPS 206 has NOT yet published final frozen ACVP Known Answer Tests.
 *   - Anticipated wire-level breaking changes in final FIPS 206 / c-fn-dsa (not backward-compatible
 *     with Falcon v1.2 keys) are NOT applied here so existing Falcon v1.2 keys (0x09/0x0A, 0x59/0x5A)
 *     remain directly usable:
 *       (a) Bit-packing endianness switch from big-endian to little-endian (keys, sigs, HashToPoint);
 *       (b) Storing public key `h` in bit-reversed NTT domain instead of coefficient domain;
 *       (c) Replacing IEEE-754 double FFT with fixed-point integer arithmetic;
 *       (d) Sampling-time enforcement of `||s||_inf <= 840` (here inspected and reported).
 *   - Pure JS implementation is NOT constant-time; all randomness flows through ./randSource.js.
 */

import { register } from "./registry.js";
import { keccakF1600 } from "./hash.js";
import { sha256, sha512 } from "./lib/nobleGroups/hashes/sha2.js";
import { randomBytes } from "./randSource.js";
import {
  FALCON_Q,
  encodePublicKey,
  decodePrivateKey,
  divModQ,
} from "./falconKeygen.js";
import {
  falconSignCore,
  decodePrivateKeyOfficial,
} from "./falconSign.js";
import {
  falconVerifyCore,
  parsePublicKey,
} from "./falconVerify.js";

// ============================================================
// Constants & Parameter Specifications
// ============================================================

export const FNDSA_DRAFT_PARAMS = Object.freeze({
  9: Object.freeze({
    name: "FN-DSA-512 (Draft)",
    falconName: "Falcon-512",
    logn: 9,
    n: 512,
    q: FALCON_Q,
    pkHeader: 0x09,
    skHeader: 0x59,
    sigHeader: 0x39,
    ctHeader: 0x59,
    pkBytes: 897,
    skOfficialBytes: 1281,
    sigPaddedBytes: 666,
    sigStreamBytes: 625,
    beta2: 34034726,
    draftInfBound: 840,
  }),
  10: Object.freeze({
    name: "FN-DSA-1024 (Draft)",
    falconName: "Falcon-1024",
    logn: 10,
    n: 1024,
    q: FALCON_Q,
    pkHeader: 0x0a,
    skHeader: 0x5a,
    sigHeader: 0x3a,
    ctHeader: 0x5a,
    pkBytes: 1793,
    skOfficialBytes: 2305,
    sigPaddedBytes: 1280,
    sigStreamBytes: 1239,
    beta2: 70265242,
    draftInfBound: 840,
  }),
});

export const FNDSA_PROFILES = Object.freeze(["fips206-draft", "domain-prefix", "falcon-v1.2"]);

const TE = new TextEncoder();

// ============================================================
// Byte / Hex / Sponge Helpers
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

function bytesFromEnc(input, enc, label) {
  if (input instanceof Uint8Array) return input;
  const s = String(input == null ? "" : input).trim();
  if (!s) return new Uint8Array(0);
  if (enc === "base64") {
    const norm = s.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(norm) || norm.length % 4 === 1) {
      throw new Error(`${label} 不是合法 base64`);
    }
    const bin = atob(norm);
    return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  }
  return hexToBytes(s, label);
}

function bytesToHex(bytes) {
  const parts = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) parts[i] = HEX2[bytes[i]];
  return parts.join("");
}

function hex2Upper(v) {
  return (v & 0xff).toString(16).padStart(2, "0").toUpperCase();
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

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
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

function shakeSponge(rate, msg, outLen) {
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

const shake128 = (msg, outLen) => shakeSponge(168, msg, outLen);
const shake256 = (msg, outLen) => shakeSponge(136, msg, outLen);

// ============================================================
// Pre-Hash OIDs & Domain Separation Formatting (FIPS 204/205/206)
// ============================================================

export const FNDSA_PREHASH_SPECS = Object.freeze({
  "SHA-256": Object.freeze({
    oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01]),
    oidStr: "2.16.840.1.101.3.4.2.1",
    hash: (m) => sha256(m),
    digestLen: 32,
  }),
  "SHA-512": Object.freeze({
    oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x03]),
    oidStr: "2.16.840.1.101.3.4.2.3",
    hash: (m) => sha512(m),
    digestLen: 64,
  }),
  "SHAKE128": Object.freeze({
    oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x0b]),
    oidStr: "2.16.840.1.101.3.4.2.11",
    hash: (m) => shake128(m, 32),
    digestLen: 32,
  }),
  "SHAKE256": Object.freeze({
    oid: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x0c]),
    oidStr: "2.16.840.1.101.3.4.2.12",
    hash: (m) => shake256(m, 64),
    digestLen: 64,
  }),
});

export function normalizeProfile(profile) {
  const p = profile == null || String(profile).trim() === "" ? "fips206-draft" : String(profile).trim();
  if (!FNDSA_PROFILES.includes(p)) {
    throw new Error(`未知 FN-DSA 协议档位：${p}（合法：${FNDSA_PROFILES.join(" / ")}）`);
  }
  return p;
}

export function normalizePreHash(preHash) {
  if (preHash == null || String(preHash).trim() === "" || preHash === "none") return "none";
  const key = String(preHash).trim();
  if (!Object.prototype.hasOwnProperty.call(FNDSA_PREHASH_SPECS, key)) {
    throw new Error(`不支持的预哈希算法 preHash：${key}（可选 none / SHA-256 / SHA-512 / SHAKE128 / SHAKE256）`);
  }
  return key;
}

export function normalizeCtxBytes(ctx) {
  if (ctx == null) return new Uint8Array(0);
  let b;
  if (ctx instanceof Uint8Array) b = ctx;
  else if (typeof ctx === "string") b = TE.encode(ctx);
  else throw new Error("上下文 ctx 须为 UTF-8 字符串或 Uint8Array");
  if (b.length > 255) {
    throw new Error(`FN-DSA 上下文 ctx 须 ≤ 255 字节（当前 ${b.length} 字节）`);
  }
  return b;
}

/** Compute 64-byte public-key binding hash `hpk = SHAKE256(pk, 64)`. */
export function computeHashedPublicKey(pkBytes) {
  const pk = parsePublicKey(pkBytes);
  return {
    logn: pk.logn,
    hpk: shake256(pkBytes, 64),
  };
}

/**
 * Derive canonical Falcon v1.2 public key bytes (0x09/0x0A + 14-bit stream) from private key bytes.
 * Uses divModQ(g mod q, f mod q, logn) and encodePublicKey from ./falconKeygen.js.
 */
export function derivePublicKeyFromPrivateKey(privBytes) {
  if (!(privBytes instanceof Uint8Array) || privBytes.length < 2) {
    throw new Error("FN-DSA 私钥字节为空或长度不足");
  }
  const b0 = privBytes[0];
  if ((b0 & 0xf0) !== 0x50) {
    throw new Error(`FN-DSA 私钥头字节 0x${hex2Upper(b0)} 非法（应为 0x59 或 0x5A）`);
  }
  const logn = b0 & 0x0f;
  const spec = FNDSA_DRAFT_PARAMS[logn];
  if (!spec) {
    throw new Error(`FN-DSA 档位 logn=${logn} 不受支持（仅 9=512 / 10=1024）`);
  }
  const key = privBytes.length === spec.skOfficialBytes
    ? decodePrivateKeyOfficial(privBytes)
    : decodePrivateKey(privBytes);
  const n = 1 << logn;
  const fMod = new Array(n);
  const gMod = new Array(n);
  for (let i = 0; i < n; i++) {
    fMod[i] = ((key.f[i] % FALCON_Q) + FALCON_Q) % FALCON_Q;
    gMod[i] = ((key.g[i] % FALCON_Q) + FALCON_Q) % FALCON_Q;
  }
  const h = divModQ(gMod, fMod, logn);
  if (h === null) throw new Error("FN-DSA 私钥多项式 f 在模 q 下不可逆，无法派生公钥 h");
  const pkBytes = encodePublicKey(h, logn);
  return { logn, n, pkBytes, hpk: shake256(pkBytes, 64) };
}

/**
 * Assemble FIPS 206 Draft / HashFN-DSA formatted message transcript `M_hat`
 * (the exact bytes placed directly after `nonce(40B)` inside SHAKE256 HashToPoint).
 *
 * - profile = "fips206-draft":
 *     Pure:    hpk(64) || 0x00 || len(ctx) || ctx || M
 *     PreHash: hpk(64) || 0x01 || len(ctx) || ctx || OID_DER(11) || PH(M)
 * - profile = "domain-prefix":
 *     Pure:    0x00 || len(ctx) || ctx || M
 *     PreHash: 0x01 || len(ctx) || ctx || OID_DER(11) || PH(M)
 * - profile = "falcon-v1.2":
 *     Rejects non-empty ctx or preHash !== "none"; returns raw M.
 */
export function fndsaFormatMessage(msgInput, opts = {}) {
  const msg = toMsgBytes(msgInput);
  const profile = normalizeProfile(opts.profile);
  const ctx = normalizeCtxBytes(opts.ctx);
  const preHash = normalizePreHash(opts.preHash);

  if (profile === "falcon-v1.2") {
    if (ctx.length > 0) {
      throw new Error("falcon-v1.2 兼容档位不支持上下文 ctx（请切换至 fips206-draft 或 domain-prefix 档位）");
    }
    if (preHash !== "none") {
      throw new Error("falcon-v1.2 兼容档位不支持 HashFN-DSA 预哈希模式（请切换至 fips206-draft 或 domain-prefix 档位）");
    }
    return {
      profile,
      preHash,
      ctx,
      hpk: null,
      domainByte: null,
      oidStr: null,
      digest: null,
      formatted: msg,
    };
  }

  let hpk = null;
  if (profile === "fips206-draft") {
    if (opts.hpk instanceof Uint8Array && opts.hpk.length === 64) {
      hpk = opts.hpk;
    } else if (opts.pkBytes instanceof Uint8Array && opts.pkBytes.length > 0) {
      hpk = computeHashedPublicKey(opts.pkBytes).hpk;
    } else {
      throw new Error("fips206-draft 档位需要公钥 pk（或 64 字节 hpk）以执行公钥哈希绑定");
    }
  }

  let domainPayload;
  let domainByte;
  let oidStr = null;
  let digest = null;

  if (preHash === "none") {
    domainByte = 0x00;
    domainPayload = concatBytes(new Uint8Array([0x00, ctx.length]), ctx, msg);
  } else {
    domainByte = 0x01;
    const spec = FNDSA_PREHASH_SPECS[preHash];
    digest = spec.hash(msg);
    oidStr = spec.oidStr;
    domainPayload = concatBytes(new Uint8Array([0x01, ctx.length]), ctx, spec.oid, digest);
  }

  const formatted = hpk ? concatBytes(hpk, domainPayload) : domainPayload;
  return {
    profile,
    preHash,
    ctx,
    hpk,
    domainByte,
    oidStr,
    digest,
    formatted,
  };
}

// ============================================================
// Core Signing, Verification & Inspection (Reusing Falcon Core)
// ============================================================

function infinityNorm(vec) {
  let max = 0;
  for (let i = 0; i < vec.length; i++) {
    const a = Math.abs(vec[i]);
    if (a > max) max = a;
  }
  return max;
}

function padFixedSignature(rawSig, logn) {
  const spec = FNDSA_DRAFT_PARAMS[logn];
  if (rawSig[0] !== spec.sigHeader) {
    throw new Error(`签名头字节 0x${hex2Upper(rawSig[0])} ≠ 期望 0x${hex2Upper(spec.sigHeader)}`);
  }
  if (rawSig.length > spec.sigPaddedBytes) return null;
  const out = new Uint8Array(spec.sigPaddedBytes); // zero-filled
  out.set(rawSig, 0);
  return out;
}

/**
 * FN-DSA (FIPS 206 Draft Alignment) Sign.
 * Reuses falconSignCore (ffSampling / LDL / ChaCha20 PRNG / HashToPoint) directly.
 * All default randomness (nonce 40B, seed 48B) flows through ./randSource.js.
 */
export function fndsaDraftSignBytes(privBytes, msgInput, opts = {}) {
  if (!(privBytes instanceof Uint8Array) || !privBytes.length) {
    throw new Error("请提供 Falcon / FN-DSA 私钥字节");
  }
  const profile = normalizeProfile(opts.profile);
  const preHash = normalizePreHash(opts.preHash);
  const ctx = normalizeCtxBytes(opts.ctx);
  const derived = derivePublicKeyFromPrivateKey(privBytes);
  const spec = FNDSA_DRAFT_PARAMS[derived.logn];

  // If caller explicitly supplied public key bytes, cross-verify exact match
  if (opts.pkBytes != null && opts.pkBytes.length > 0) {
    if (!bytesEqual(opts.pkBytes, derived.pkBytes)) {
      throw new Error("提供的公钥 pk 与私钥派生的公钥不一致");
    }
  }

  const fmt = fndsaFormatMessage(msgInput, {
    profile,
    ctx,
    preHash,
    hpk: derived.hpk,
  });

  const nonce = opts.nonce != null
    ? (opts.nonce instanceof Uint8Array ? opts.nonce : hexToBytes(opts.nonce, "nonce"))
    : randomBytes(40);
  if (nonce.length !== 40) throw new Error(`nonce 须恰好为 40 字节（收到 ${nonce.length}）`);

  const baseSeed = opts.seed != null
    ? (opts.seed instanceof Uint8Array ? opts.seed : hexToBytes(opts.seed, "签名种子"))
    : randomBytes(48);
  if (baseSeed.length !== 48) throw new Error(`签名种子须恰好为 48 字节（收到 ${baseSeed.length}）`);

  const requireFixedPad = profile !== "falcon-v1.2";
  const maxPadRetries = 32;

  for (let retry = 0; retry < maxPadRetries; retry++) {
    const attemptSeed = retry === 0
      ? baseSeed
      : shake256(concatBytes(baseSeed, new Uint8Array([0xfd, retry])), 48);
    const res = falconSignCore(privBytes, fmt.formatted, { nonce, seed: attemptSeed });
    const infS2 = infinityNorm(res.s2);

    if (!requireFixedPad) {
      return {
        profile,
        preHash,
        logn: res.logn,
        n: res.n,
        parameterSet: spec.falconName,
        signature: res.signature,
        unpaddedLen: res.signature.length,
        padded: res.signature.length === spec.sigPaddedBytes,
        nonce: res.nonce,
        hpk: derived.hpk,
        pkBytes: derived.pkBytes,
        ctx,
        oidStr: fmt.oidStr,
        norm: res.norm,
        beta2: res.beta2,
        infNormS2: infS2,
        withinDraftInfBound: infS2 <= spec.draftInfBound,
        attempts: res.attempts,
        padRetries: retry,
      };
    }

    const paddedSig = padFixedSignature(res.signature, res.logn);
    if (paddedSig !== null) {
      return {
        profile,
        preHash,
        logn: res.logn,
        n: res.n,
        parameterSet: spec.name,
        signature: paddedSig,
        unpaddedLen: res.signature.length,
        padded: true,
        nonce: res.nonce,
        hpk: derived.hpk,
        pkBytes: derived.pkBytes,
        ctx,
        oidStr: fmt.oidStr,
        norm: res.norm,
        beta2: res.beta2,
        infNormS2: infS2,
        withinDraftInfBound: infS2 <= spec.draftInfBound,
        attempts: res.attempts,
        padRetries: retry,
      };
    }
  }

  throw new Error(`连续 ${maxPadRetries} 次采样压缩签名均超出固定长度 ${spec.sigPaddedBytes} 字节`);
}

/**
 * FN-DSA (FIPS 206 Draft Alignment) Verify.
 * Enforces strict FIPS 206 header & fixed-length padding checks in draft profiles,
 * then delegates HashToPoint, decompression, negacyclic verification & norm check to falconVerifyCore.
 */
export function fndsaDraftVerifyBytes(pkBytes, sigBytes, msgInput, opts = {}) {
  const profile = normalizeProfile(opts.profile);
  const preHash = normalizePreHash(opts.preHash);
  const ctx = normalizeCtxBytes(opts.ctx);

  let pkInfo;
  try {
    pkInfo = parsePublicKey(pkBytes);
  } catch (e) {
    return { valid: false, category: "format", reason: e.message, profile, preHash };
  }

  const logn = pkInfo.logn;
  const spec = FNDSA_DRAFT_PARAMS[logn];

  if (!sigBytes || sigBytes.length < 42) {
    return {
      valid: false,
      category: "format",
      reason: `签名长度不足：实得 ${sigBytes ? sigBytes.length : 0} 字节（期望 ${spec.sigPaddedBytes} 字节）`,
      profile,
      preHash,
      logn,
      n: spec.n,
    };
  }

  // Strict FIPS 206 draft header & fixed-length container check
  if (profile !== "falcon-v1.2") {
    if (sigBytes[0] !== spec.sigHeader) {
      return {
        valid: false,
        category: "header",
        reason: `FIPS 206 草案头字节不符：期望 0x${hex2Upper(spec.sigHeader)}（压缩定长档），实得 0x${hex2Upper(sigBytes[0])}`,
        profile,
        preHash,
        logn,
        n: spec.n,
        sigLen: sigBytes.length,
        expectedSigLen: spec.sigPaddedBytes,
      };
    }
    if (sigBytes.length !== spec.sigPaddedBytes) {
      return {
        valid: false,
        category: "length",
        reason: `FIPS 206 草案定长签名长度不符：${spec.name} 须恰好 ${spec.sigPaddedBytes} 字节（补零定长），实得 ${sigBytes.length} 字节`,
        profile,
        preHash,
        logn,
        n: spec.n,
        sigLen: sigBytes.length,
        expectedSigLen: spec.sigPaddedBytes,
      };
    }
  }

  let fmt;
  try {
    fmt = fndsaFormatMessage(msgInput, { profile, ctx, preHash, pkBytes });
  } catch (e) {
    return { valid: false, category: "parameter", reason: e.message, profile, preHash, logn, n: spec.n };
  }

  try {
    const r = falconVerifyCore(pkBytes, sigBytes, fmt.formatted, profile === "falcon-v1.2" && fmt.formatted.length ? fmt.formatted : null);
    const infS2 = Math.max(Math.abs(r.s2min), Math.abs(r.s2max));
    return {
      valid: r.valid,
      category: r.valid ? "ok" : "norm",
      reason: r.valid
        ? `验证通过：‖(s1, s2)‖² = ${r.sqn} ≤ ⌊β²⌋ = ${r.beta2}`
        : `验证失败：‖(s1, s2)‖² = ${r.sqn} > ⌊β²⌋ = ${r.beta2}（签名、公钥、消息、ctx 或 preHash 不匹配）`,
      profile,
      preHash,
      oidStr: fmt.oidStr,
      logn: r.logn,
      n: r.n,
      parameterSet: profile === "falcon-v1.2" ? spec.falconName : spec.name,
      sqn: r.sqn,
      beta2: r.beta2,
      infNormS2: infS2,
      withinDraftInfBound: infS2 <= spec.draftInfBound,
      padded: r.padded,
      format: r.format,
      nonceHex: r.nonceHex,
      hpkHex: fmt.hpk ? bytesToHex(fmt.hpk) : null,
      sigLen: sigBytes.length,
      expectedSigLen: spec.sigPaddedBytes,
      ctxLen: ctx.length,
    };
  } catch (e) {
    return {
      valid: false,
      category: "format",
      reason: e.message,
      profile,
      preHash,
      logn,
      n: spec.n,
      sigLen: sigBytes.length,
      expectedSigLen: spec.sigPaddedBytes,
    };
  }
}

/**
 * Inspect a Falcon v1.2 / FIPS 206 Draft artifact (public key, private key, or signature)
 * and report exact header bits, container alignment, Golomb-Rice stats, and draft deltas.
 */
export function fndsaInspectBlob(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    throw new Error("输入字节为空，请提供 Falcon / FN-DSA 公钥、私钥或签名");
  }
  const b0 = bytes[0];
  const hiNib = b0 & 0xf0;
  const logn = b0 & 0x0f;
  const spec = FNDSA_DRAFT_PARAMS[logn] || null;
  const headerBits = b0.toString(2).padStart(8, "0");

  // 1. Public key: 0x09 / 0x0A
  if (hiNib === 0x00 && spec && bytes.length === spec.pkBytes) {
    const pk = parsePublicKey(bytes);
    const hpk = shake256(bytes, 64);
    return {
      kind: "publicKey",
      logn,
      n: spec.n,
      headerHex: `0x${hex2Upper(b0)}`,
      headerBits,
      byteLen: bytes.length,
      hpkHex: bytesToHex(hpk),
      coeffCount: pk.h.length,
      fips206Notes: [
        "当前公钥采用 Falcon v1.2 系数域 14-bit 大端编码（0x09=897B / 0x0A=1793B）。",
        "FIPS 206 草案（c-fn-dsa）预计将公钥切换为小端序 + 位反转 NTT 域存储（与 v1.2 线格式不兼容）。",
        "已计算 64B 公钥绑定哈希 hpk = SHAKE256(pk, 64)，供 FIPS 206 草案 BUFF 域分隔使用。",
      ],
    };
  }

  // 2. Signature (compressed padded/unpadded): 0x39 / 0x3A
  if (hiNib === 0x30 && spec && bytes.length >= 42) {
    const nonce = bytes.subarray(1, 41);
    const stream = bytes.subarray(41);
    const s = new Array(spec.n);
    let acc = 0;
    let accLen = 0;
    let pos = 0;
    for (let u = 0; u < spec.n; u++) {
      while (accLen < 8) {
        if (pos >= stream.length) throw new Error(`压缩系数流越界：第 ${u} 个系数缺少字节`);
        acc = (acc << 8) | stream[pos++];
        accLen += 8;
      }
      accLen -= 8;
      const b = (acc >> accLen) & 0xff;
      const sign = b & 128;
      let mag = b & 127;
      for (;;) {
        if (accLen === 0) {
          if (pos >= stream.length) throw new Error(`压缩系数流越界：第 ${u} 个系数缺少一元终结位`);
          acc = (acc << 8) | stream[pos++];
          accLen = 8;
        }
        accLen--;
        if (((acc >> accLen) & 1) !== 0) break;
        mag += 128;
        if (mag > 2047) throw new Error(`压缩系数流非法：第 ${u} 个系数超出 12 位上限 2047`);
      }
      if (sign !== 0 && mag === 0) throw new Error(`压缩系数流非法：第 ${u} 个系数为禁用「−0」`);
      s[u] = sign ? -mag : mag;
    }
    const trailingUnusedBitsNonZero = (acc & ((1 << accLen) - 1)) !== 0;
    let trailingNonZero = 0;
    for (let i = pos; i < stream.length; i++) {
      if (stream[i] !== 0) trailingNonZero++;
    }
    const infS2 = infinityNorm(s);
    const exactPadded = bytes.length === spec.sigPaddedBytes;
    return {
      kind: "signature-compressed",
      logn,
      n: spec.n,
      headerHex: `0x${hex2Upper(b0)}`,
      headerBits,
      byteLen: bytes.length,
      expectedPaddedBytes: spec.sigPaddedBytes,
      exactPadded,
      streamBytesUsed: pos,
      zeroPadBytes: Math.max(0, stream.length - pos),
      trailingUnusedBitsNonZero,
      trailingNonZero,
      nonceHex: bytesToHex(nonce),
      infNormS2: infS2,
      draftInfBound: spec.draftInfBound,
      withinDraftInfBound: infS2 <= spec.draftInfBound,
      fips206CompliantContainer: exactPadded && !trailingUnusedBitsNonZero && trailingNonZero === 0,
      fips206Notes: [
        exactPadded
          ? `长度恰好为定长补零规格 ${spec.sigPaddedBytes} B（符合 FIPS 206 定长容器要求）。`
          : `当前长度 ${bytes.length} B ≠ 定长规格 ${spec.sigPaddedBytes} B（属于 Falcon v1.2 变长压缩格式，严格 FIPS 206 验签会拒绝）。`,
        trailingUnusedBitsNonZero || trailingNonZero > 0
          ? `尾部填充检查失败：末字节低位非零=${trailingUnusedBitsNonZero}，非零尾字节数=${trailingNonZero}（违反唯一编码要求）。`
          : "尾部未用位与补零字节全部为 0（满足唯一编码校验 ✓）。",
        `‖s2‖∞ = ${infS2}（FIPS 206 草案 Yang Yu 建议无穷范数上界 = ${spec.draftInfBound}：${infS2 <= spec.draftInfBound ? "满足 ✓" : "超出 ✗"}）。`,
      ],
    };
  }

  // 3. Official private key (0x59=1281B / 0x5A=2305B) vs CT signature (0x59=809B / 0x5A=1577B)
  if (hiNib === 0x50 && spec) {
    if (bytes.length === spec.skOfficialBytes) {
      const derived = derivePublicKeyFromPrivateKey(bytes);
      return {
        kind: "privateKey-official",
        logn,
        n: spec.n,
        headerHex: `0x${hex2Upper(b0)}`,
        headerBits,
        byteLen: bytes.length,
        derivedPkBytes: derived.pkBytes.length,
        derivedHpkHex: bytesToHex(derived.hpk),
        fips206Notes: [
          `官方 Falcon v1.2 三段私钥（0x${hex2Upper(b0)} + trim_i8(f,g,F)，${spec.skOfficialBytes} B），可恢复 G 与公钥 h。`,
          "可用于本模块 fips206-draft / domain-prefix / falcon-v1.2 三档签名，但终版 FIPS 206 预计改为小端序编码。",
        ],
      };
    }
    const ctLen = 1 + 40 + ((12 * spec.n) >> 3);
    if (bytes.length === ctLen) {
      return {
        kind: "signature-ct-uncompressed",
        logn,
        n: spec.n,
        headerHex: `0x${hex2Upper(b0)}`,
        headerBits,
        byteLen: bytes.length,
        nonceHex: bytesToHex(bytes.subarray(1, 41)),
        fips206CompliantContainer: false,
        fips206Notes: [
          `Falcon v1.2 CT 未压缩 12-bit 签名（${ctLen} B）；FIPS 206 草案仅保留定长压缩签名（${spec.sigPaddedBytes} B），不含 CT 模式。`,
        ],
      };
    }
  }

  // 4. NIST Round-3 API signed-message (2B len || nonce40 || msg || 0x29/0x2A || comp)
  if (bytes.length > 43) {
    const sigLen = (bytes[0] << 8) | bytes[1];
    const esigOff = bytes.length - sigLen;
    if (esigOff >= 42 && sigLen >= 42) {
      const esig0 = bytes[esigOff];
      const eLogn = esig0 & 0x0f;
      const eSpec = FNDSA_DRAFT_PARAMS[eLogn];
      if ((esig0 & 0xf0) === 0x20 && eSpec) {
        return {
          kind: "signature-nist-r3-sm",
          logn: eLogn,
          n: eSpec.n,
          headerHex: `0x${hex2Upper(esig0)}`,
          headerBits: esig0.toString(2).padStart(8, "0"),
          byteLen: bytes.length,
          embeddedMsgBytes: esigOff - 42,
          esigBytes: sigLen,
          nonceHex: bytesToHex(bytes.subarray(2, 42)),
          fips206CompliantContainer: false,
          fips206Notes: [
            "NIST Round-3 KAT API 内嵌消息格式（2B len ‖ nonce ‖ msg ‖ 0x20+logn ‖ comp(s2)），仅用于 Falcon v1.2 历史 KAT 兼容，不符合 FIPS 206 分离定长签名格式。",
          ],
        };
      }
    }
  }

  throw new Error(`无法识别的 Falcon / FN-DSA 对象：首字节 0x${hex2Upper(b0)}，长度 ${bytes.length} 字节`);
}

// ============================================================
// Operation Registration (cat: "postQuantum", metadataVersion: 1)
// ============================================================

const PROFILE_OPTIONS = [
  { value: "fips206-draft", label: "FIPS 206 草案（hpk 绑定 + ctx + 定长 666/1280B）" },
  { value: "domain-prefix", label: "纯域前缀（无 hpk，0x00/0x01‖ctx + 定长 666/1280B）" },
  { value: "falcon-v1.2", label: "Falcon v1.2 兼容（裸消息，禁止 ctx/预哈希）" },
];

const PREHASH_OPTIONS = [
  { value: "none", label: "纯模式 Pure（0x00，无预哈希）" },
  { value: "SHA-256", label: "HashFN-DSA · SHA-256（0x01，32B）" },
  { value: "SHA-512", label: "HashFN-DSA · SHA-512（0x01，64B）" },
  { value: "SHAKE128", label: "HashFN-DSA · SHAKE128（0x01，32B）" },
  { value: "SHAKE256", label: "HashFN-DSA · SHAKE256（0x01，64B）" },
];

register({
  id: "fndsaDraftSign",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "sign" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:authenticity", "math:lattice", "data:bytes"],
  acceptsBytes: true,
  family: "fndsa",
  familyLabel: "sign",
  cat: "postQuantum",
  name: "FN-DSA 签名（FIPS 206 草案对齐）",
  desc: "FIPS 206 FN-DSA 草案对齐签名（复用已验证 Falcon v1.2 NTRU/FFT/ffSampling 核心）：支持上下文 ctx (0..255B)、HashFN-DSA 预哈希（SHA-256/512/SHAKE128/256 + DER OID）、公钥绑定 hpk=SHAKE256(pk,64) 与定长补零签名容器（666B/1280B）；明确区分草案边界与未定稿编码变更",
  params: [
    {
      sensitive: true,
      key: "privKey",
      label: "Falcon / FN-DSA 私钥（hex/base64）",
      labelKey: "op.fndsaDraftSign.param.privKey",
      type: "textarea",
      default: "",
      placeholder: "由「Falcon 密钥生成」产出的 0x59(1281B) / 0x5A(2305B) 官方私钥",
    },
    {
      key: "privEnc",
      label: "私钥编码",
      labelKey: "op.fndsaDraftSign.param.privEnc",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "hex" },
        { value: "base64", label: "base64" },
      ],
    },
    {
      key: "profile",
      label: "协议档位",
      labelKey: "op.fndsaDraftSign.param.profile",
      type: "select",
      default: "fips206-draft",
      options: PROFILE_OPTIONS,
    },
    {
      key: "ctx",
      label: "上下文 ctx（UTF-8，≤255B，默认空）",
      labelKey: "op.fndsaDraftSign.param.ctx",
      type: "text",
      default: "",
      placeholder: "域分隔上下文字符串（falcon-v1.2 档须留空）",
    },
    {
      key: "preHash",
      label: "预哈希模式（HashFN-DSA）",
      labelKey: "op.fndsaDraftSign.param.preHash",
      type: "select",
      default: "none",
      options: PREHASH_OPTIONS,
    },
    {
      sensitive: true,
      key: "nonce",
      label: "nonce（40B hex，留空随机）",
      labelKey: "op.fndsaDraftSign.param.nonce",
      type: "text",
      default: "",
      placeholder: "留空走统一随机源；固定 40B 可复现",
    },
    {
      sensitive: true,
      key: "seed",
      label: "签名种子（48B hex，留空随机）",
      labelKey: "op.fndsaDraftSign.param.seed",
      type: "text",
      default: "",
      placeholder: "留空走统一随机源；固定 48B 可复现",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "签名摘要 JSON", labelKey: "op.fndsaDraftSign.port.summary" },
      { key: "signature", source: "json", path: ["signature"], format: "text", label: "签名 (hex)", labelKey: "op.fndsaDraftSign.port.signature" },
      { key: "publicKey", source: "json", path: ["publicKey"], format: "text", label: "派生公钥 pk (hex)", labelKey: "op.fndsaDraftSign.port.publicKey" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.fndsaDraftSign.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const privBytes = bytesFromEnc(p && p.privKey, (p && p.privEnc) === "base64" ? "base64" : "hex", "私钥");
    if (!privBytes.length) throw new Error("请填写 Falcon / FN-DSA 私钥");
    const nonceStr = String((p && p.nonce) || "").replace(/\s+/g, "");
    const seedStr = String((p && p.seed) || "").replace(/\s+/g, "");
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : toMsgBytes(String(t ?? ""));
    const t0 = Date.now();
    const r = fndsaDraftSignBytes(privBytes, msg, {
      profile: p && p.profile,
      ctx: p && p.ctx,
      preHash: p && p.preHash,
      nonce: nonceStr ? hexToBytes(nonceStr, "nonce") : undefined,
      seed: seedStr ? hexToBytes(seedStr, "签名种子") : undefined,
    });
    const ms = Date.now() - t0;
    const sigHex = bytesToHex(r.signature);
    const pkHex = bytesToHex(r.pkBytes);
    const hpkHex = bytesToHex(r.hpk);
    const lines = [
      "=== FN-DSA 签名（FIPS 206 草案对齐）===",
      `参数档: ${r.parameterSet}（n=${r.n}，档位=${r.profile}）`,
      `消息: ${msg.length} B；上下文 ctx: ${r.ctx.length} B；预哈希: ${r.preHash}${r.oidStr ? ` (OID ${r.oidStr})` : ""}`,
      `公钥哈希 hpk (64 B): ${hpkHex}`,
      `范数: ‖(s1, s2)‖² = ${r.norm.toLocaleString("en-US")} ≤ ⌊β²⌋ = ${r.beta2.toLocaleString("en-US")}`,
      `无穷范数: ‖s2‖∞ = ${r.infNormS2}（草案参考界 840：${r.withinDraftInfBound ? "满足 ✓" : "超界"}）`,
      `采样轮数: ${r.attempts}（定长补零重试 ${r.padRetries} 次）；耗时: ${ms} ms`,
      `签名长度: ${r.signature.length} B（压缩流原始 ${r.unpaddedLen} B，${r.padded ? "定长补零 ✓" : "未补零"}）`,
      `nonce (40 B): ${bytesToHex(r.nonce)}`,
      "",
      "签名（hex）：",
      sigHex,
      "",
      "⚠ 草案边界声明：NIST FIPS 206 尚未发布终版 ACVP 向量；本模块保留 Falcon v1.2 密钥与大端 Golomb-Rice 位流以兼容既有密钥，在其上实现草案域分隔、ctx、HashFN-DSA 与 666/1280B 定长封装；纯 JS 非恒定时间。",
    ];
    return {
      status: "ok",
      text: lines.join("\n"),
      json: {
        parameterSet: r.parameterSet,
        profile: r.profile,
        preHash: r.preHash,
        oid: r.oidStr,
        n: r.n,
        logn: r.logn,
        ctxBytes: r.ctx.length,
        hpk: hpkHex,
        publicKey: pkHex,
        signature: sigHex,
        sigBytes: r.signature.length,
        unpaddedBytes: r.unpaddedLen,
        padded: r.padded,
        norm: r.norm,
        beta2: r.beta2,
        infNormS2: r.infNormS2,
        withinDraftInfBound: r.withinDraftInfBound,
        nonce: bytesToHex(r.nonce),
      },
      files: [
        { name: `fndsa-${r.n}-${r.profile}.sig`, mime: "application/octet-stream", bytes: r.signature },
      ],
    };
  },
});

register({
  id: "fndsaDraftVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "verify" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:verification", "math:lattice", "data:bytes"],
  acceptsBytes: true,
  family: "fndsa",
  familyLabel: "verify",
  cat: "postQuantum",
  name: "FN-DSA 验签（FIPS 206 草案对齐）",
  desc: "FIPS 206 FN-DSA 草案对齐验签：严格校验 0x39/0x3A 头字节与 666/1280B 定长补零容器，按选定档位重组 hpk‖domain‖len(ctx)‖ctx‖[OID‖]payload 并复用已验证 Falcon 核心校验 L2 范数界",
  params: [
    {
      key: "publicKey",
      label: "公钥 pk（hex/base64）",
      labelKey: "op.fndsaDraftVerify.param.publicKey",
      type: "textarea",
      default: "",
      placeholder: "897B (0x09) 或 1793B (0x0A) Falcon / FN-DSA 公钥",
    },
    {
      key: "signature",
      label: "签名 sig（hex/base64）",
      labelKey: "op.fndsaDraftVerify.param.signature",
      type: "textarea",
      default: "",
      placeholder: "666B (0x39) 或 1280B (0x3A) 定长签名",
    },
    {
      key: "inputEnc",
      label: "公钥/签名编码",
      labelKey: "op.fndsaDraftVerify.param.inputEnc",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "hex" },
        { value: "base64", label: "base64" },
      ],
    },
    {
      key: "profile",
      label: "协议档位（须与签名一致）",
      labelKey: "op.fndsaDraftVerify.param.profile",
      type: "select",
      default: "fips206-draft",
      options: PROFILE_OPTIONS,
    },
    {
      key: "ctx",
      label: "上下文 ctx（≤255B，须与签名一致）",
      labelKey: "op.fndsaDraftVerify.param.ctx",
      type: "text",
      default: "",
      placeholder: "域分隔上下文",
    },
    {
      key: "preHash",
      label: "预哈希模式（须与签名一致）",
      labelKey: "op.fndsaDraftVerify.param.preHash",
      type: "select",
      default: "none",
      options: PREHASH_OPTIONS,
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "验签摘要 JSON", labelKey: "op.fndsaDraftVerify.port.summary" },
      { key: "valid", source: "json", path: ["valid"], format: "text", label: "是否有效", labelKey: "op.fndsaDraftVerify.port.valid" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.fndsaDraftVerify.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const enc = (p && p.inputEnc) === "base64" ? "base64" : "hex";
    const pkBytes = bytesFromEnc(p && p.publicKey, enc, "公钥");
    const sigBytes = bytesFromEnc(p && p.signature, enc, "签名");
    const raw = rawBytesOf(p);
    const msg = raw != null ? raw : toMsgBytes(String(t ?? ""));
    const r = fndsaDraftVerifyBytes(pkBytes, sigBytes, msg, {
      profile: p && p.profile,
      ctx: p && p.ctx,
      preHash: p && p.preHash,
    });
    const lines = [
      "=== FN-DSA 验签（FIPS 206 草案对齐）===",
      `协议档位: ${r.profile}；预哈希: ${r.preHash}${r.oidStr ? ` (OID ${r.oidStr})` : ""}；ctx: ${r.ctxLen ?? 0} B`,
      `验证结果: ${r.valid ? "✓ 有效" : `✗ 无效（${r.category}）`}`,
      `详情: ${r.reason}`,
    ];
    if (r.sqn != null) {
      lines.push(`范数: ‖(s1, s2)‖² = ${r.sqn.toLocaleString("en-US")} / ⌊β²⌋ = ${r.beta2.toLocaleString("en-US")}`);
      lines.push(`无穷范数: ‖s2‖∞ = ${r.infNormS2}（草案参考界 840：${r.withinDraftInfBound ? "满足 ✓" : "超界"}）`);
    }
    if (r.hpkHex) lines.push(`hpk (64 B): ${r.hpkHex}`);
    return {
      status: "ok",
      text: lines.join("\n"),
      json: r,
    };
  },
});

register({
  id: "fndsaDraftInspect",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "inspect" },
  tags: ["domain:cryptography", "domain:post-quantum", "scope:format", "math:lattice", "data:bytes"],
  acceptsBytes: true,
  family: "fndsa",
  familyLabel: "inspect",
  cat: "postQuantum",
  name: "FN-DSA / Falcon 头部与草案合规检查",
  desc: "检查 Falcon v1.2 与 FIPS 206 (FN-DSA) 草案公钥、私钥或签名的头字节、长度、补零定长性、Golomb-Rice 压缩流、‖s2‖∞ 草案上界（840）与 hpk 哈希，并对比 v1.2 与 FIPS 206 草案差异",
  params: [
    {
      key: "inputEnc",
      label: "输入编码",
      labelKey: "op.fndsaDraftInspect.param.inputEnc",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "hex" },
        { value: "base64", label: "base64" },
      ],
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "检查结果 JSON", labelKey: "op.fndsaDraftInspect.port.summary" },
      { key: "kind", source: "json", path: ["kind"], format: "text", label: "对象类别", labelKey: "op.fndsaDraftInspect.port.kind" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.fndsaDraftInspect.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const enc = (p && p.inputEnc) === "base64" ? "base64" : "hex";
    const bytes = rawBytesOf(p) || bytesFromEnc(t, enc, "输入对象");
    const info = fndsaInspectBlob(bytes);
    const lines = [
      "=== FN-DSA / Falcon 头部与 FIPS 206 草案检查 ===",
      `识别对象: ${info.kind}（n=${info.n}，logn=${info.logn}）`,
      `头字节: ${info.headerHex}（二进制 ${info.headerBits}）；总长: ${info.byteLen} B`,
    ];
    if (info.hpkHex) lines.push(`hpk = SHAKE256(pk, 64): ${info.hpkHex}`);
    if (info.derivedHpkHex) lines.push(`派生公钥 hpk (64 B): ${info.derivedHpkHex}`);
    if (info.nonceHex) lines.push(`nonce (40 B): ${info.nonceHex}`);
    if (info.streamBytesUsed != null) {
      lines.push(`压缩流消耗: ${info.streamBytesUsed} B；尾部零填充: ${info.zeroPadBytes} B；非零尾字节: ${info.trailingNonZero}`);
      lines.push(`定长容器合规性 (${info.expectedPaddedBytes} B): ${info.fips206CompliantContainer ? "✓ 符合" : "✗ 不符合"}`);
      lines.push(`‖s2‖∞ = ${info.infNormS2}（草案建议界 ${info.draftInfBound}：${info.withinDraftInfBound ? "✓" : "✗"}）`);
    }
    lines.push("", "草案对照要点:");
    for (const note of info.fips206Notes || []) lines.push(`- ${note}`);
    return {
      status: "ok",
      text: lines.join("\n"),
      json: info,
    };
  },
});
