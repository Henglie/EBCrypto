/*
 * frodokem.js — FrodoKEM (Unstructured Learning With Errors KEM)
 *
 * Standards:
 *   - FrodoKEM Specification (2023-03-14) / ISO/IEC 18033-2 candidate
 *     (unsalted SHAKE instantiation: FrodoKEM-640-SHAKE, FrodoKEM-976-SHAKE, FrodoKEM-1344-SHAKE)
 *   - NIST FIPS 202 (SHAKE128 / SHAKE256)
 *
 * Security & Structure:
 *   - Unstructured standard LWE over Z_q (q = 2^D, n in {640, 976, 1344}, nBar = mBar = 8).
 *   - Constant-structure CDF inversion sampling (T_chi) and constant-time FO implicit rejection
 *     (re-encryption comparison never branches or leaks a decryption-failure oracle).
 *   - Pure JS, zero UI/DOM dependency; randomness drawn solely via randSource.js.
 */

import { register } from "./registry.js";
import { keccak } from "./hash.js";
import { randomBytes as randBytes } from "./randSource.js";

// ============================================================
// Byte & Hex Utilities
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

// ============================================================
// Parameter Sets (FrodoKEM Spec 2023-03-14, Unsalted SHAKE)
// ============================================================

const M_BAR = 8;
const N_BAR = 8;
const LEN_SEED_A = 16;
const LEN_Z = 16;

export const FRODO_SETS = Object.freeze({
  "640": Object.freeze({
    id: "640",
    name: "FrodoKEM-640-SHAKE",
    level: "NIST L1 (AES-128)",
    n: 640,
    D: 15,
    q: 32768,
    qMask: 0x7fff,
    B: 2,
    lenSec: 16,
    lenSE: 16,
    seedLen: 48,
    muLen: 16,
    pkhLen: 16,
    ssLen: 16,
    pkLen: 9616,
    skLen: 19888,
    ctLen: 9720,
    shakeRate: 168, // SHAKE128
    cdf: new Uint16Array([4643, 13363, 20579, 25843, 29227, 31145, 32103, 32525, 32689, 32745, 32762, 32766, 32767]),
  }),
  "976": Object.freeze({
    id: "976",
    name: "FrodoKEM-976-SHAKE",
    level: "NIST L3 (AES-192)",
    n: 976,
    D: 16,
    q: 65536,
    qMask: 0xffff,
    B: 3,
    lenSec: 24,
    lenSE: 24,
    seedLen: 64,
    muLen: 24,
    pkhLen: 24,
    ssLen: 24,
    pkLen: 15632,
    skLen: 31296,
    ctLen: 15744,
    shakeRate: 136, // SHAKE256
    cdf: new Uint16Array([5638, 15915, 23689, 28571, 31116, 32217, 32613, 32731, 32760, 32766, 32767]),
  }),
  "1344": Object.freeze({
    id: "1344",
    name: "FrodoKEM-1344-SHAKE",
    level: "NIST L5 (AES-256)",
    n: 1344,
    D: 16,
    q: 65536,
    qMask: 0xffff,
    B: 4,
    lenSec: 32,
    lenSE: 32,
    seedLen: 80,
    muLen: 32,
    pkhLen: 32,
    ssLen: 32,
    pkLen: 21520,
    skLen: 43088,
    ctLen: 21632,
    shakeRate: 136, // SHAKE256
    cdf: new Uint16Array([9142, 23462, 30338, 32361, 32725, 32765, 32767]),
  }),
});

const SET_ALIASES = new Map([
  ["640", "640"],
  ["frodokem-640", "640"],
  ["frodokem-640-shake", "640"],
  ["976", "976"],
  ["frodokem-976", "976"],
  ["frodokem-976-shake", "976"],
  ["1344", "1344"],
  ["frodokem-1344", "1344"],
  ["frodokem-1344-shake", "1344"],
]);

export function getFrodoSet(setKey) {
  const raw = setKey == null || String(setKey).trim() === "" ? "640" : String(setKey).trim();
  const id = SET_ALIASES.get(raw.toLowerCase());
  if (!id) {
    throw new Error(`未知 FrodoKEM 参数集: ${raw}（可选 FrodoKEM-640-SHAKE / FrodoKEM-976-SHAKE / FrodoKEM-1344-SHAKE）`);
  }
  return FRODO_SETS[id];
}

function xof(rate, input, outLen) {
  return keccak(rate, 0x1f, input, outLen);
}

// ============================================================
// Core Primitives: Sample, Pack/Unpack, Encode/Decode, Gen
// ============================================================

/** Constant-time CDF inversion sampling for a single 16-bit LE sample. */
function sampleMatrix(rBytes, count, cdf, qMask) {
  const out = new Uint16Array(count);
  const cdfLen = cdf.length - 1;
  for (let i = 0; i < count; i++) {
    const r = rBytes[2 * i] | (rBytes[2 * i + 1] << 8);
    const sign = r & 1;
    const prnd = r >>> 1;
    let e = 0;
    for (let z = 0; z < cdfLen; z++) {
      // Branchless accumulation: adds 1 if prnd > cdf[z]
      e += ((cdf[z] - prnd) >>> 31) & 1;
    }
    const signed = ((e ^ (-sign)) + sign) & qMask;
    out[i] = signed;
  }
  return out;
}

/** Frodo.Pack: pack D-bit entries MSB-first into a compact byte array. */
function frodoPack(mat, D) {
  const totalBits = mat.length * D;
  const out = new Uint8Array(totalBits >>> 3);
  if (D === 16) {
    for (let i = 0; i < mat.length; i++) {
      const v = mat[i];
      out[2 * i] = (v >>> 8) & 0xff;
      out[2 * i + 1] = v & 0xff;
    }
    return out;
  }
  let acc = 0;
  let bits = 0;
  let pos = 0;
  for (let i = 0; i < mat.length; i++) {
    acc = (acc << D) | (mat[i] & ((1 << D) - 1));
    bits += D;
    while (bits >= 8) {
      bits -= 8;
      out[pos++] = (acc >>> bits) & 0xff;
      acc &= (1 << bits) - 1;
    }
  }
  return out;
}

/** Frodo.Unpack: unpack MSB-first packed bytes into n1*n2 D-bit entries. */
function frodoUnpack(bytes, count, D) {
  const expected = (count * D) >>> 3;
  if (bytes.length !== expected) {
    throw new Error(`解包字节长度不符：期望 ${expected} 字节，实得 ${bytes.length}`);
  }
  const out = new Uint16Array(count);
  if (D === 16) {
    for (let i = 0; i < count; i++) {
      out[i] = (bytes[2 * i] << 8) | bytes[2 * i + 1];
    }
    return out;
  }
  const mask = (1 << D) - 1;
  let acc = 0;
  let bits = 0;
  let pos = 0;
  for (let i = 0; i < count; i++) {
    while (bits < D) {
      acc = (acc << 8) | bytes[pos++];
      bits += 8;
    }
    bits -= D;
    out[i] = (acc >>> bits) & mask;
    acc &= (1 << bits) - 1;
  }
  return out;
}

/** Frodo.Encode: map mu (8*B bytes) into 8x8 matrix over Z_q (LSB-first bit stream). */
function frodoEncode(mu, B, D) {
  const out = new Uint16Array(M_BAR * N_BAR);
  const shift = D - B;
  const mask = (1 << B) - 1;
  let bitPos = 0;
  for (let i = 0; i < M_BAR * N_BAR; i++) {
    let val = 0;
    for (let b = 0; b < B; b++) {
      const byteIdx = bitPos >>> 3;
      const bitIdx = bitPos & 7;
      val |= ((mu[byteIdx] >>> bitIdx) & 1) << b;
      bitPos++;
    }
    out[i] = (val & mask) << shift;
  }
  return out;
}

/** Frodo.Decode: recover mu (8*B bytes) from 8x8 matrix over Z_q. */
function frodoDecode(mat, B, D) {
  const out = new Uint8Array(B * 8);
  const shift = D - B;
  const half = 1 << (shift - 1);
  const mask = (1 << B) - 1;
  let bitPos = 0;
  for (let i = 0; i < M_BAR * N_BAR; i++) {
    const val = ((mat[i] + half) >>> shift) & mask;
    for (let b = 0; b < B; b++) {
      const byteIdx = bitPos >>> 3;
      const bitIdx = bitPos & 7;
      out[byteIdx] |= ((val >>> b) & 1) << bitIdx;
      bitPos++;
    }
  }
  return out;
}

/** Compute B = A*S + E mod q where A is generated row-by-row via SHAKE128(i_le || seedA). */
function mulAddASPlusE(seedA, sT, E, s) {
  const { n, qMask } = s;
  const B = new Uint16Array(n * N_BAR);
  const genIn = new Uint8Array(2 + LEN_SEED_A);
  genIn.set(seedA, 2);
  const rowLenBytes = n * 2;
  const rowU16 = new Uint16Array(n);

  for (let i = 0; i < n; i++) {
    genIn[0] = i & 0xff;
    genIn[1] = (i >>> 8) & 0xff;
    const rowBytes = keccak(168, 0x1f, genIn, rowLenBytes);
    for (let k = 0; k < n; k++) {
      rowU16[k] = (rowBytes[2 * k] | (rowBytes[2 * k + 1] << 8)) & qMask;
    }
    const bOff = i * N_BAR;
    for (let j = 0; j < N_BAR; j++) {
      const sOff = j * n;
      let acc = E[bOff + j];
      for (let k = 0; k < n; k++) {
        acc += rowU16[k] * sT[sOff + k];
      }
      B[bOff + j] = acc & qMask;
    }
  }
  return B;
}

/** Compute B' = S'*A + E' mod q where A is generated row-by-row via SHAKE128(i_le || seedA). */
function mulAddSAPlusE(seedA, sP, eP, s) {
  const { n, qMask } = s;
  const Bp = new Uint16Array(M_BAR * n);
  Bp.set(eP);
  const genIn = new Uint8Array(2 + LEN_SEED_A);
  genIn.set(seedA, 2);
  const rowLenBytes = n * 2;

  for (let k = 0; k < n; k++) {
    genIn[0] = k & 0xff;
    genIn[1] = (k >>> 8) & 0xff;
    const rowBytes = keccak(168, 0x1f, genIn, rowLenBytes);
    for (let i = 0; i < M_BAR; i++) {
      const spVal = sP[i * n + k];
      const bpOff = i * n;
      for (let j = 0; j < n; j++) {
        const aVal = (rowBytes[2 * j] | (rowBytes[2 * j + 1] << 8)) & qMask;
        Bp[bpOff + j] = (Bp[bpOff + j] + spVal * aVal) & qMask;
      }
    }
  }
  return Bp;
}

/** Compute V = S'*B + E'' mod q (8xn times nx8 + 8x8). */
function mulAddSBPlusE(sP, B, ePP, s) {
  const { n, qMask } = s;
  const V = new Uint16Array(M_BAR * N_BAR);
  for (let i = 0; i < M_BAR; i++) {
    const spOff = i * n;
    for (let j = 0; j < N_BAR; j++) {
      let acc = ePP[i * N_BAR + j];
      for (let k = 0; k < n; k++) {
        acc += sP[spOff + k] * B[k * N_BAR + j];
      }
      V[i * N_BAR + j] = acc & qMask;
    }
  }
  return V;
}

/** Compute M = C - B'*S mod q where S^T is stored as 8xn. */
function mulSubBS(C, Bp, sT, s) {
  const { n, qMask } = s;
  const M = new Uint16Array(M_BAR * N_BAR);
  for (let i = 0; i < M_BAR; i++) {
    const bpOff = i * n;
    for (let j = 0; j < N_BAR; j++) {
      const stOff = j * n;
      let acc = 0;
      for (let k = 0; k < n; k++) {
        acc += Bp[bpOff + k] * sT[stOff + k];
      }
      M[i * N_BAR + j] = (C[i * N_BAR + j] - acc) & qMask;
    }
  }
  return M;
}

function encodeU16LE(arr) {
  const out = new Uint8Array(arr.length * 2);
  for (let i = 0; i < arr.length; i++) {
    out[2 * i] = arr[i] & 0xff;
    out[2 * i + 1] = (arr[i] >>> 8) & 0xff;
  }
  return out;
}

function decodeU16LE(bytes, count, qMask) {
  const out = new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = (bytes[2 * i] | (bytes[2 * i + 1] << 8)) & qMask;
  }
  return out;
}

// ============================================================
// Pure Functional API: KeyGen / Encaps / Decaps
// ============================================================

export function frodoKemKeyGenBytes(setKey, seedInput = null) {
  const s = getFrodoSet(setKey);
  let seed;
  if (seedInput == null || (typeof seedInput === "string" && seedInput.trim() === "")) {
    seed = randBytes(s.seedLen);
  } else {
    seed = hexToBytes(seedInput, "确定性种子 seed");
    if (seed.length !== s.seedLen) {
      throw new Error(`${s.name} 种子 seed 须为 ${s.seedLen} 字节 hex（当前 ${seed.length} 字节）`);
    }
  }

  const sSecret = seed.subarray(0, s.lenSec);
  const seedSE = seed.subarray(s.lenSec, s.lenSec + s.lenSE);
  const z = seed.subarray(s.lenSec + s.lenSE, s.seedLen);

  const seedA = xof(s.shakeRate, z, LEN_SEED_A);
  const seInput = concatBytes(new Uint8Array([0x5f]), seedSE);
  const sampleCount = s.n * N_BAR;
  const r = xof(s.shakeRate, seInput, sampleCount * 4);
  const sT = sampleMatrix(r.subarray(0, sampleCount * 2), sampleCount, s.cdf, s.qMask);
  const E = sampleMatrix(r.subarray(sampleCount * 2), sampleCount, s.cdf, s.qMask);

  const B = mulAddASPlusE(seedA, sT, E, s);
  const bBytes = frodoPack(B, s.D);
  const pk = concatBytes(seedA, bBytes);
  const pkh = xof(s.shakeRate, pk, s.pkhLen);
  const sk = concatBytes(sSecret, pk, encodeU16LE(sT), pkh);

  return { set: s.id, name: s.name, seed, pk, sk, seedA, pkh };
}

export function frodoKemEncapsBytes(setKey, pkInput, muInput = null) {
  const s = getFrodoSet(setKey);
  const pk = hexToBytes(pkInput, "公钥 pk");
  if (pk.length !== s.pkLen) {
    throw new Error(`公钥 pk 长度错误：${s.name} 应为 ${s.pkLen} 字节，实得 ${pk.length}`);
  }

  let mu;
  if (muInput == null || (typeof muInput === "string" && muInput.trim() === "")) {
    mu = randBytes(s.muLen);
  } else {
    mu = hexToBytes(muInput, "随机性 mu");
    if (mu.length !== s.muLen) {
      throw new Error(`${s.name} 随机性 mu 须为 ${s.muLen} 字节 hex（当前 ${mu.length} 字节）`);
    }
  }

  const seedA = pk.subarray(0, LEN_SEED_A);
  const bBytes = pk.subarray(LEN_SEED_A);
  const B = frodoUnpack(bBytes, s.n * N_BAR, s.D);
  const pkh = xof(s.shakeRate, pk, s.pkhLen);

  const seAndK = xof(s.shakeRate, concatBytes(pkh, mu), s.lenSE + s.ssLen);
  const seedSE = seAndK.subarray(0, s.lenSE);
  const k = seAndK.subarray(s.lenSE);

  const nSp = M_BAR * s.n;
  const nEp = M_BAR * s.n;
  const nEpp = M_BAR * N_BAR;
  const r = xof(s.shakeRate, concatBytes(new Uint8Array([0x96]), seedSE), (nSp + nEp + nEpp) * 2);

  const sP = sampleMatrix(r.subarray(0, nSp * 2), nSp, s.cdf, s.qMask);
  const eP = sampleMatrix(r.subarray(nSp * 2, (nSp + nEp) * 2), nEp, s.cdf, s.qMask);
  const ePP = sampleMatrix(r.subarray((nSp + nEp) * 2), nEpp, s.cdf, s.qMask);

  const Bp = mulAddSAPlusE(seedA, sP, eP, s);
  const c1 = frodoPack(Bp, s.D);
  const V = mulAddSBPlusE(sP, B, ePP, s);
  const encMu = frodoEncode(mu, s.B, s.D);
  const C = new Uint16Array(M_BAR * N_BAR);
  for (let i = 0; i < C.length; i++) C[i] = (V[i] + encMu[i]) & s.qMask;
  const c2 = frodoPack(C, s.D);

  const ct = concatBytes(c1, c2);
  const ss = xof(s.shakeRate, concatBytes(ct, k), s.ssLen);
  return { set: s.id, name: s.name, mu, ct, ss };
}

export function frodoKemDecapsBytes(setKey, skInput, ctInput) {
  const s = getFrodoSet(setKey);
  const sk = hexToBytes(skInput, "私钥 sk");
  const ct = hexToBytes(ctInput, "密文 ct");

  if (sk.length !== s.skLen) {
    throw new Error(`私钥 sk 长度错误：${s.name} 应为 ${s.skLen} 字节，实得 ${sk.length}`);
  }
  if (ct.length !== s.ctLen) {
    throw new Error(`密文 ct 长度错误：${s.name} 应为 ${s.ctLen} 字节，实得 ${ct.length}`);
  }

  const c1Len = (M_BAR * s.n * s.D) >>> 3;
  const c1 = ct.subarray(0, c1Len);
  const c2 = ct.subarray(c1Len);

  const sSecret = sk.subarray(0, s.lenSec);
  const pk = sk.subarray(s.lenSec, s.lenSec + s.pkLen);
  const seedA = pk.subarray(0, LEN_SEED_A);
  const bBytes = pk.subarray(LEN_SEED_A);
  const sTBytes = sk.subarray(s.lenSec + s.pkLen, s.skLen - s.pkhLen);
  const pkh = sk.subarray(s.skLen - s.pkhLen);

  const Bp = frodoUnpack(c1, M_BAR * s.n, s.D);
  const C = frodoUnpack(c2, M_BAR * N_BAR, s.D);
  const B = frodoUnpack(bBytes, s.n * N_BAR, s.D);
  const sT = decodeU16LE(sTBytes, N_BAR * s.n, s.qMask);

  const M = mulSubBS(C, Bp, sT, s);
  const muP = frodoDecode(M, s.B, s.D);

  const seAndK = xof(s.shakeRate, concatBytes(pkh, muP), s.lenSE + s.ssLen);
  const seedSEP = seAndK.subarray(0, s.lenSE);
  const kP = seAndK.subarray(s.lenSE);

  const nSp = M_BAR * s.n;
  const nEp = M_BAR * s.n;
  const nEpp = M_BAR * N_BAR;
  const r = xof(s.shakeRate, concatBytes(new Uint8Array([0x96]), seedSEP), (nSp + nEp + nEpp) * 2);

  const sPP = sampleMatrix(r.subarray(0, nSp * 2), nSp, s.cdf, s.qMask);
  const ePP = sampleMatrix(r.subarray(nSp * 2, (nSp + nEp) * 2), nEp, s.cdf, s.qMask);
  const ePPP = sampleMatrix(r.subarray((nSp + nEp) * 2), nEpp, s.cdf, s.qMask);

  const Bpp = mulAddSAPlusE(seedA, sPP, ePP, s);
  const Vp = mulAddSBPlusE(sPP, B, ePPP, s);
  const encMuP = frodoEncode(muP, s.B, s.D);
  const Cp = new Uint16Array(M_BAR * N_BAR);
  for (let i = 0; i < Cp.length; i++) Cp[i] = (Vp[i] + encMuP[i]) & s.qMask;

  // Constant-time comparison of (Bp, C) against (Bpp, Cp)
  let diff = 0;
  for (let i = 0; i < Bp.length; i++) diff |= Bp[i] ^ Bpp[i];
  for (let i = 0; i < C.length; i++) diff |= C[i] ^ Cp[i];
  // mask = 0xff if diff === 0 (match -> select kP), 0x00 if diff !== 0 (mismatch -> select sSecret)
  const isZero = ((diff | -diff) >>> 31) ^ 1;
  const mask = (isZero * 0xff) & 0xff;
  const notMask = mask ^ 0xff;

  const kBar = new Uint8Array(s.ssLen);
  for (let i = 0; i < s.ssLen; i++) {
    kBar[i] = (kP[i] & mask) | (sSecret[i] & notMask);
  }
  const ss = xof(s.shakeRate, concatBytes(ct, kBar), s.ssLen);
  return { set: s.id, name: s.name, ss };
}

// ============================================================
// Operation Registrations
// ============================================================

const SET_OPTIONS = [
  { value: "640", label: "FrodoKEM-640-SHAKE (NIST L1)" },
  { value: "976", label: "FrodoKEM-976-SHAKE (NIST L3)" },
  { value: "1344", label: "FrodoKEM-1344-SHAKE (NIST L5)" },
];

register({
  id: "frodoKemKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:post-quantum", "math:lattice", "purpose:key-generation"],
  family: "frodokem",
  familyLabel: "keygen",
  io: "none",
  acceptsBytes: false,
  cat: "lattice",
  name: "FrodoKEM 密钥生成",
  desc: "FrodoKEM-640/976/1344-SHAKE（非结构化标准 LWE KEM，ISO/IEC 18033-2 候选）密钥对生成；可选确定性种子 seed（48/64/80B hex）复现 KAT",
  params: [
    { key: "set", label: "参数集", type: "select", default: "640", options: SET_OPTIONS },
    { sensitive: true, key: "seed", label: "确定性种子 seed (hex 48B/64B/80B，留空随机)", type: "text", default: "", placeholder: "s‖seed_SE‖z；留空走统一随机源" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥对摘要 JSON", labelKey: "op.frodoKemKeyGen.port.summary" },
      { key: "publicKey", source: "json", path: ["pk"], format: "text", label: "公钥 pk (hex)", labelKey: "op.frodoKemKeyGen.port.publicKey" },
      { key: "secretKey", source: "json", path: ["sk"], format: "text", label: "私钥 sk (hex)", labelKey: "op.frodoKemKeyGen.port.secretKey" },
      { key: "seed", source: "json", path: ["seed"], format: "text", label: "种子 seed (hex)", labelKey: "op.frodoKemKeyGen.port.seed" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.frodoKemKeyGen.port.status" },
    ],
  },
  run: (_t, p = {}) => {
    const r = frodoKemKeyGenBytes(p.set, p.seed);
    const s = FRODO_SETS[r.set];
    const pkHex = bytesToHex(r.pk);
    const skHex = bytesToHex(r.sk);
    const seedHex = bytesToHex(r.seed);
    return {
      status: "ok",
      text: [
        `标准: ${s.name} (${s.level}, n=${s.n}, D=${s.D}, q=2^${s.D}, B=${s.B})`,
        `公钥 pk (${r.pk.length} B = seed_A 16B ‖ Pack(B)):`,
        pkHex,
        `私钥 sk (${r.sk.length} B = s ‖ pk ‖ S^T ‖ pkh):`,
        skHex,
        `种子 seed (${r.seed.length} B): ${seedHex}`,
        "",
        "⚠ 私钥 sk 与 seed 属于敏感材料，请妥善保管（不进入自动草稿持久化）。",
      ].join("\n"),
      json: {
        set: s.name,
        n: s.n,
        D: s.D,
        B: s.B,
        pk: pkHex,
        sk: skHex,
        seed: seedHex,
        pkBytes: r.pk.length,
        skBytes: r.sk.length,
      },
      files: [
        { name: `frodokem${s.id}_pk.hex`, mime: "text/plain", bytes: ENC.encode(pkHex + "\n") },
        { name: `frodokem${s.id}_sk.priv.hex`, mime: "text/plain", bytes: ENC.encode(skHex + "\n") },
      ],
    };
  },
});

register({
  id: "frodoKemEncaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "encrypt" },
  tags: ["domain:post-quantum", "math:lattice", "purpose:confidentiality"],
  family: "frodokem",
  familyLabel: "encaps",
  acceptsBytes: false,
  cat: "lattice",
  name: "FrodoKEM 封装",
  desc: "FrodoKEM-640/976/1344-SHAKE 封装：输入公钥 pk (9616/15632/21520B hex)，输出密文 ct (9720/15744/21632B) 与共享密钥 ss (16/24/32B)；支持确定性 mu",
  params: [
    { key: "set", label: "参数集", type: "select", default: "640", options: SET_OPTIONS },
    { sensitive: true, key: "mu", label: "随机性 μ (hex 16B/24B/32B，留空随机)", type: "text", default: "", placeholder: "KAT 复现可固定；留空走统一随机源" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "封装摘要 JSON", labelKey: "op.frodoKemEncaps.port.summary" },
      { key: "ciphertext", source: "json", path: ["ct"], format: "text", label: "密文 ct (hex)", labelKey: "op.frodoKemEncaps.port.ciphertext" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex)", labelKey: "op.frodoKemEncaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.frodoKemEncaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const r = frodoKemEncapsBytes(p.set, t, p.mu);
    const s = FRODO_SETS[r.set];
    const ctHex = bytesToHex(r.ct);
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `标准: ${s.name} — 封装`,
        `密文 ct (${r.ct.length} B = c1 ‖ c2):`,
        ctHex,
        `共享密钥 ss (${r.ss.length} B):`,
        ssHex,
      ].join("\n"),
      json: {
        set: s.name,
        ct: ctHex,
        ss: ssHex,
        ctBytes: r.ct.length,
        ssBytes: r.ss.length,
      },
      files: [
        { name: `frodokem${s.id}_ct.hex`, mime: "text/plain", bytes: ENC.encode(ctHex + "\n") },
        { name: `frodokem${s.id}_ss.hex`, mime: "text/plain", bytes: ENC.encode(ssHex + "\n") },
      ],
    };
  },
});

register({
  id: "frodoKemDecaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "decrypt" },
  tags: ["domain:post-quantum", "math:lattice", "purpose:confidentiality"],
  family: "frodokem",
  familyLabel: "decaps",
  acceptsBytes: false,
  cat: "lattice",
  name: "FrodoKEM 解封装",
  desc: "FrodoKEM-640/976/1344-SHAKE 解封装：输入密文 ct 与私钥 sk，执行常结构 Fujisaki-Okamoto 重加密校验与隐式拒绝，输出共享密钥 ss (16/24/32B)",
  params: [
    { key: "set", label: "参数集", type: "select", default: "640", options: SET_OPTIONS },
    { sensitive: true, key: "sk", label: "私钥 sk (hex 19888B/31296B/43088B)", type: "textarea", default: "", placeholder: "密钥生成输出的 sk hex" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "解封装摘要 JSON", labelKey: "op.frodoKemDecaps.port.summary" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex)", labelKey: "op.frodoKemDecaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.frodoKemDecaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    if (!p.sk || !String(p.sk).trim()) {
      throw new Error("请在参数区填入私钥 sk (hex)");
    }
    const r = frodoKemDecapsBytes(p.set, p.sk, t);
    const s = FRODO_SETS[r.set];
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `标准: ${s.name} — 解封装`,
        `共享密钥 ss (${r.ss.length} B):`,
        ssHex,
      ].join("\n"),
      json: {
        set: s.name,
        ss: ssHex,
        ssBytes: r.ss.length,
      },
    };
  },
});
