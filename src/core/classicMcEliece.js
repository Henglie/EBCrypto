/*
 * classicMcEliece.js — Classic McEliece (mceliece348864) Code-Based KEM
 *
 * Standards & Status:
 *   - NIST Post-Quantum Cryptography Standardization Round 4 Candidate
 *     (Classic McEliece specification, parameter set mceliece348864; NOT a finalized NIST FIPS standard).
 *   - ISO/IEC 18033-2 candidate.
 *   - NIST FIPS 202 (SHAKE256) and FIPS 180-4 (SHA-256 fingerprints).
 *
 * Security & Structure:
 *   - Niederreiter dual-form binary Goppa code KEM over GF(2^12) with irreducible
 *     field polynomial f(z) = z^12 + z^3 + 1, n = 3488, t = 64, mt = 768, k = 2720.
 *   - Constant-structure Fujisaki-Okamoto implicit rejection: decapsulation always
 *     returns a 32-byte key (K = SHAKE256(1 || e' || C0) on valid syndrome decode,
 *     or K_rej = SHAKE256(0 || s || C0) on tampered/invalid ciphertext) without
 *     exposing a decryption-failure oracle.
 *   - Pure JS implementation for verification, education, and interoperability testing;
 *     does NOT claim hardware or side-channel constant-time certification.
 *   - Zero DOM/UI/network dependencies; all randomness drawn solely via randSource.js.
 */

import { register } from "./registry.js";
import { keccak } from "./hash.js";
import { sha256Hex } from "./shaExt.js";
import { randomBytes as randBytes } from "./randSource.js";

// ============================================================
// Byte / Hex Utilities
// ============================================================

const HEX_VAL = new Int8Array(256).fill(-1);
for (let i = 0; i < 10; i++) HEX_VAL[48 + i] = i;
for (let i = 0; i < 6; i++) {
  HEX_VAL[97 + i] = 10 + i;
  HEX_VAL[65 + i] = 10 + i;
}
const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const ENC = new TextEncoder();
const DEC = new TextDecoder("utf-8", { fatal: true });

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

function shake256(input, outLen) {
  return keccak(136, 0x1f, input, outLen);
}

// ============================================================
// Parameters: mceliece348864
// ============================================================

export const MCELIECE_PARAMS = Object.freeze({
  id: "mceliece348864",
  name: "Classic McEliece mceliece348864",
  level: "NIST L1 (Round 4 Candidate)",
  m: 12,
  q: 4096,
  n: 3488,
  t: 64,
  mt: 768,
  k: 2720,
  fPoly: 0x1009, // z^12 + z^3 + 1
  rowWords: 109, // 3488 / 32 = 109 exact
  leftWords: 24, // 768 / 32 = 24 exact
  rightWords: 85, // 2720 / 32 = 85 exact
  pkRowBytes: 340, // 2720 / 8
  pkLen: 261120, // 768 * 340
  ctLen: 96, // 768 / 8
  eBytes: 436, // 3488 / 8
  ssLen: 32,
  seedLen: 32,
});

const M = MCELIECE_PARAMS.m;
const Q = MCELIECE_PARAMS.q;
const N = MCELIECE_PARAMS.n;
const T = MCELIECE_PARAMS.t;
const MT = MCELIECE_PARAMS.mt;
const ROW_WORDS = MCELIECE_PARAMS.rowWords;
const LEFT_WORDS = MCELIECE_PARAMS.leftWords;
const RIGHT_WORDS = MCELIECE_PARAMS.rightWords;

// ============================================================
// Finite Field GF(2^12) = GF(2)[z] / (z^12 + z^3 + 1)
// z+1 (0x03) has multiplicative order 4095 and generates GF(2^12)^*.
// ============================================================

const GF_EXP = new Uint16Array(8192);
const GF_LOG = new Uint16Array(4096);

function rawGfMul(a, b) {
  let r = 0;
  for (let i = 0; i < 12; i++) {
    if (b & 1) r ^= a;
    a <<= 1;
    if (a & 0x1000) a ^= 0x1009;
    b >>>= 1;
  }
  return r;
}

(function initGfTables() {
  let e = 1;
  for (let i = 0; i < 4095; i++) {
    GF_EXP[i] = e;
    GF_LOG[e] = i;
    e = rawGfMul(e, 3);
  }
  GF_LOG[0] = 0;
  for (let i = 4095; i < 8192; i++) GF_EXP[i] = GF_EXP[i - 4095];
})();

function gfMul(a, b) {
  return (a && b) ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
}

function gfSq(a) {
  return a ? GF_EXP[GF_LOG[a] * 2] : 0;
}

function gfInv(a) {
  if (a === 0) throw new Error("GF(2^12) 零元素不可求逆");
  return GF_EXP[4095 - GF_LOG[a]];
}

/** Evaluate polynomial c[0] + c[1]x + ... + c[d]x^d at x in GF(2^12). */
function gfPolyEval(coeffs, x) {
  let acc = coeffs[coeffs.length - 1];
  if (x === 0) return coeffs[0];
  const lx = GF_LOG[x];
  for (let i = coeffs.length - 2; i >= 0; i--) {
    acc = acc ? (GF_EXP[GF_LOG[acc] + lx] ^ coeffs[i]) : coeffs[i];
  }
  return acc;
}

/** Check irreducibility of monic degree-64 polynomial g over GF(2^12) via Rabin's test. */
function isIrreducibleDeg64(g) {
  if (g.length !== T + 1 || g[T] !== 1) return false;
  // Polynomial multiplication modulo g(x)
  function polyMulMod(a, b) {
    const tmp = new Uint16Array(2 * T);
    for (let i = 0; i < T; i++) {
      const ai = a[i];
      if (!ai) continue;
      const lai = GF_LOG[ai];
      for (let j = 0; j < T; j++) {
        const bj = b[j];
        if (bj) tmp[i + j] ^= GF_EXP[lai + GF_LOG[bj]];
      }
    }
    for (let i = 2 * T - 1; i >= T; i--) {
      const c = tmp[i];
      if (!c) continue;
      tmp[i] = 0;
      const lc = GF_LOG[c];
      const off = i - T;
      for (let j = 0; j < T; j++) {
        if (g[j]) tmp[off + j] ^= GF_EXP[lc + GF_LOG[g[j]]];
      }
    }
    return tmp.subarray(0, T);
  }
  function polyGcd(aIn, bIn) {
    let a = Array.from(aIn);
    let b = Array.from(bIn);
    const trim = (p) => { while (p.length && p[p.length - 1] === 0) p.pop(); };
    trim(a);
    trim(b);
    while (b.length > 0) {
      const db = b.length - 1;
      const invLead = gfInv(b[db]);
      while (a.length >= b.length && a.length > 0) {
        const da = a.length - 1;
        const scale = gfMul(a[da], invLead);
        const shift = da - db;
        for (let i = 0; i <= db; i++) a[i + shift] ^= gfMul(scale, b[i]);
        trim(a);
      }
      const t = a;
      a = b;
      b = t;
    }
    return a;
  }

  let cur = new Uint16Array(T);
  cur[1] = 1; // x
  let d32 = null;
  for (let d = 1; d <= T; d++) {
    for (let sq = 0; sq < M; sq++) cur = polyMulMod(cur, cur);
    if (d === 32) d32 = new Uint16Array(cur);
  }
  // Check x^(q^64) == x mod g(x)
  if (cur[1] !== 1) return false;
  for (let i = 0; i < T; i++) {
    if (i !== 1 && cur[i] !== 0) return false;
  }
  // Check gcd(x^(q^32) - x, g(x)) has degree 0
  d32[1] ^= 1;
  const gcd = polyGcd(g, d32);
  return gcd.length === 1;
}

// ============================================================
// KeyGen Internals: FieldOrdering, GenPoly, Systematic MatGen
// ============================================================

function bitrev12(v) {
  let r = 0;
  for (let i = 0; i < 12; i++) {
    r = (r << 1) | ((v >>> i) & 1);
  }
  return r;
}

/** Generate field ordering alpha[0..n-1] in GF(2^12) from 4096 32-bit values. */
function fieldOrdering(rand4096x4) {
  const vals = new Uint32Array(Q);
  const idx = new Uint32Array(Q);
  for (let i = 0; i < Q; i++) {
    const o = i * 4;
    vals[i] = (rand4096x4[o] | (rand4096x4[o + 1] << 8) | (rand4096x4[o + 2] << 16) | (rand4096x4[o + 3] << 24)) >>> 0;
    idx[i] = i;
  }
  idx.sort((a, b) => (vals[a] < vals[b] ? -1 : vals[a] > vals[b] ? 1 : a - b));
  for (let i = 1; i < Q; i++) {
    if (vals[idx[i]] === vals[idx[i - 1]]) return null;
  }
  const alpha = new Uint16Array(N);
  for (let i = 0; i < N; i++) {
    alpha[i] = bitrev12(idx[i]);
  }
  return alpha;
}

/**
 * Generate irreducible degree-t monic Goppa polynomial g(x) over GF(2^12)
 * via minimal polynomial in GF(2^12)[y] / (y^64 + y^3 + y + z).
 */
function genIrreduciblePoly(rand64x2) {
  const f = new Uint16Array(T);
  for (let i = 0; i < T; i++) {
    f[i] = (rand64x2[2 * i] | (rand64x2[2 * i + 1] << 8)) & 0xfff;
  }
  // Matrix M: T rows x (T + 1) cols; col k = f^k mod (y^64 + y^3 + y + z)
  const mat = Array.from({ length: T }, () => new Uint16Array(T + 1));
  let pow = new Uint16Array(T);
  pow[0] = 1;

  for (let col = 0; col <= T; col++) {
    for (let row = 0; row < T; row++) mat[row][col] = pow[row];
    if (col === T) break;
    // Multiply pow by f mod (y^64 + y^3 + y + 2)
    const prod = new Uint16Array(2 * T);
    for (let i = 0; i < T; i++) {
      const pi = pow[i];
      if (!pi) continue;
      const lpi = GF_LOG[pi];
      for (let j = 0; j < T; j++) {
        const fj = f[j];
        if (fj) prod[i + j] ^= GF_EXP[lpi + GF_LOG[fj]];
      }
    }
    for (let i = 2 * T - 1; i >= T; i--) {
      const c = prod[i];
      if (!c) continue;
      prod[i] = 0;
      const off = i - T;
      prod[off + 3] ^= c;
      prod[off + 1] ^= c;
      prod[off] ^= gfMul(c, 2);
    }
    pow = prod.subarray(0, T);
  }

  // Gaussian elimination over GF(2^12) on columns 0..T-1
  for (let col = 0; col < T; col++) {
    let piv = -1;
    for (let row = col; row < T; row++) {
      if (mat[row][col] !== 0) {
        piv = row;
        break;
      }
    }
    if (piv === -1) return null;
    if (piv !== col) {
      const tmp = mat[col];
      mat[col] = mat[piv];
      mat[piv] = tmp;
    }
    const invP = gfInv(mat[col][col]);
    const prow = mat[col];
    for (let j = col; j <= T; j++) prow[j] = gfMul(prow[j], invP);
    for (let row = 0; row < T; row++) {
      if (row === col) continue;
      const rrow = mat[row];
      const factor = rrow[col];
      if (factor === 0) continue;
      const lf = GF_LOG[factor];
      for (let j = col; j <= T; j++) {
        const pv = prow[j];
        if (pv) rrow[j] ^= GF_EXP[lf + GF_LOG[pv]];
      }
    }
  }

  const g = new Uint16Array(T + 1);
  for (let i = 0; i < T; i++) g[i] = mat[i][T];
  g[T] = 1;
  return g;
}

/**
 * Fast systematic check on left 768x768 submatrix before running full 768x3488 RREF.
 * Returns packed T (261,120 bytes) or null if left 768x768 is singular.
 */
function buildSystematicPublicKey(g, alpha) {
  const invG = new Uint16Array(N);
  for (let i = 0; i < N; i++) {
    const val = gfPolyEval(g, alpha[i]);
    if (val === 0) return null;
    invG[i] = gfInv(val);
  }

  // Step 1: Test invertibility of left 768x768 submatrix (only 24 Uint32 words per row)
  const left = new Uint32Array(MT * LEFT_WORDS);
  for (let i = 0; i < MT; i++) {
    const ai = alpha[i];
    const wordIdx = i >>> 5;
    const bitMask = 1 << (i & 31);
    let cur = invG[i];
    for (let j = 0; j < T; j++) {
      const baseRow = j * M;
      for (let b = 0; b < M; b++) {
        if ((cur >>> b) & 1) {
          left[(baseRow + b) * LEFT_WORDS + wordIdx] |= bitMask;
        }
      }
      if (j + 1 < T) cur = gfMul(cur, ai);
    }
  }

  // Row permutation index array avoids copying row words during elimination
  const leftRows = new Array(MT);
  for (let r = 0; r < MT; r++) leftRows[r] = left.subarray(r * LEFT_WORDS, (r + 1) * LEFT_WORDS);

  for (let c = 0; c < MT; c++) {
    const w = c >>> 5;
    const m = 1 << (c & 31);
    let piv = -1;
    for (let r = c; r < MT; r++) {
      if ((leftRows[r][w] & m) !== 0) {
        piv = r;
        break;
      }
    }
    if (piv === -1) return null;
    if (piv !== c) {
      const tmp = leftRows[c];
      leftRows[c] = leftRows[piv];
      leftRows[piv] = tmp;
    }
    const prow = leftRows[c];
    for (let r = 0; r < MT; r++) {
      if (r === c) continue;
      const rrow = leftRows[r];
      if ((rrow[w] & m) === 0) continue;
      for (let k = w; k < LEFT_WORDS; k++) rrow[k] ^= prow[k];
    }
  }

  // Step 2: Left 768x768 is invertible — run full 768x3488 RREF to produce [I_768 | T]
  const full = new Uint32Array(MT * ROW_WORDS);
  for (let i = 0; i < N; i++) {
    const ai = alpha[i];
    const wordIdx = i >>> 5;
    const bitMask = 1 << (i & 31);
    let cur = invG[i];
    for (let j = 0; j < T; j++) {
      const baseRow = j * M;
      for (let b = 0; b < M; b++) {
        if ((cur >>> b) & 1) {
          full[(baseRow + b) * ROW_WORDS + wordIdx] |= bitMask;
        }
      }
      if (j + 1 < T) cur = gfMul(cur, ai);
    }
  }

  const rows = new Array(MT);
  for (let r = 0; r < MT; r++) rows[r] = full.subarray(r * ROW_WORDS, (r + 1) * ROW_WORDS);

  for (let c = 0; c < MT; c++) {
    const w = c >>> 5;
    const m = 1 << (c & 31);
    let piv = -1;
    for (let r = c; r < MT; r++) {
      if ((rows[r][w] & m) !== 0) {
        piv = r;
        break;
      }
    }
    if (piv !== c) {
      const tmp = rows[c];
      rows[c] = rows[piv];
      rows[piv] = tmp;
    }
    const prow = rows[c];
    for (let r = 0; r < MT; r++) {
      if (r === c) continue;
      const rrow = rows[r];
      if ((rrow[w] & m) === 0) continue;
      for (let k = w; k < ROW_WORDS; k++) rrow[k] ^= prow[k];
    }
  }

  // Extract T (words 24..108, exact 85 Uint32 words = 340 bytes per row, LE)
  const pk = new Uint8Array(MCELIECE_PARAMS.pkLen);
  let pos = 0;
  for (let r = 0; r < MT; r++) {
    const row = rows[r];
    for (let k = LEFT_WORDS; k < ROW_WORDS; k++) {
      const v = row[k];
      pk[pos++] = v & 0xff;
      pk[pos++] = (v >>> 8) & 0xff;
      pk[pos++] = (v >>> 16) & 0xff;
      pk[pos++] = (v >>> 24) & 0xff;
    }
  }
  return pk;
}

function encodeU16LE(arr) {
  const out = new Uint8Array(arr.length * 2);
  for (let i = 0; i < arr.length; i++) {
    out[2 * i] = arr[i] & 0xff;
    out[2 * i + 1] = (arr[i] >>> 8) & 0xff;
  }
  return out;
}

function decodeU16LE(bytes, count) {
  if (bytes.length !== count * 2) {
    throw new Error(`Uint16LE 长度不符：期望 ${count * 2} 字节，实得 ${bytes.length}`);
  }
  const out = new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = bytes[2 * i] | (bytes[2 * i + 1] << 8);
  }
  return out;
}

// ============================================================
// Fixed-Weight Vector Sampling & Syndrome Encoding
// ============================================================

function popcnt32(v) {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function sampleFixedWeightError(seedInput = null) {
  const indices = new Uint16Array(T);
  let count = 0;

  let stream = null;
  let offset = 0;
  if (seedInput != null && !(typeof seedInput === "string" && seedInput.trim() === "")) {
    const seed = hexToBytes(seedInput, "确定性种子 seed");
    if (seed.length !== MCELIECE_PARAMS.seedLen) {
      throw new Error(`mceliece348864 封装种子 seed 须为 32 字节 hex（当前 ${seed.length} 字节）`);
    }
    // Expand deterministically via SHAKE256
    stream = shake256(concatBytes(new Uint8Array([0x41]), seed), 1024);
  } else {
    stream = randBytes(512);
  }

  let nonce = 1;
  while (count < T) {
    if (offset + 2 > stream.length) {
      if (seedInput != null && !(typeof seedInput === "string" && seedInput.trim() === "")) {
        const seed = hexToBytes(seedInput, "确定性种子 seed");
        stream = shake256(concatBytes(new Uint8Array([0x41, nonce++]), seed), 1024);
      } else {
        stream = randBytes(512);
      }
      offset = 0;
    }
    const cand = (stream[offset] | (stream[offset + 1] << 8)) & 0xfff;
    offset += 2;
    if (cand >= N) continue;
    let dup = false;
    for (let j = 0; j < count; j++) {
      if (indices[j] === cand) {
        dup = true;
        break;
      }
    }
    if (!dup) indices[count++] = cand;
  }

  const eBytes = new Uint8Array(MCELIECE_PARAMS.eBytes);
  for (let i = 0; i < T; i++) {
    const p = indices[i];
    eBytes[p >>> 3] |= 1 << (p & 7);
  }
  return eBytes;
}

/** Compute C0 = [I_768 | T] * e^T (96 bytes). */
function computeSyndrome(pk, eBytes) {
  const eWords = new Uint32Array(RIGHT_WORDS);
  for (let k = 0; k < RIGHT_WORDS; k++) {
    const off = MT / 8 + k * 4;
    eWords[k] = (eBytes[off] | (eBytes[off + 1] << 8) | (eBytes[off + 2] << 16) | (eBytes[off + 3] << 24)) >>> 0;
  }

  const c0 = new Uint8Array(MCELIECE_PARAMS.ctLen);
  const rowBytes = MCELIECE_PARAMS.pkRowBytes;
  for (let r = 0; r < MT; r++) {
    let parity = (eBytes[r >>> 3] >>> (r & 7)) & 1;
    const pkOff = r * rowBytes;
    let acc = 0;
    for (let k = 0; k < RIGHT_WORDS; k++) {
      const o = pkOff + k * 4;
      const tw = (pk[o] | (pk[o + 1] << 8) | (pk[o + 2] << 16) | (pk[o + 3] << 24)) >>> 0;
      acc ^= tw & eWords[k];
    }
    parity ^= popcnt32(acc) & 1;
    if (parity) c0[r >>> 3] |= 1 << (r & 7);
  }
  return c0;
}

// ============================================================
// Goppa Decoding: 2t Syndromes + Berlekamp-Massey + Chien Search
// ============================================================

function goppaDecode(c0, g, alpha) {
  // Compute invG[i] = 1/g(alpha_i) for i = 0..n-1 and invG2[i] = 1/g(alpha_i)^2 for i = 0..mt-1
  const invG = new Uint16Array(N);
  for (let i = 0; i < N; i++) {
    invG[i] = gfInv(gfPolyEval(g, alpha[i]));
  }

  // Compute 2t = 128 syndromes S_j = sum_{i=0..767} c0_i * alpha_i^j / g(alpha_i)^2
  const S = new Uint16Array(2 * T);
  for (let i = 0; i < MT; i++) {
    if (((c0[i >>> 3] >>> (i & 7)) & 1) === 0) continue;
    const ai = alpha[i];
    let term = gfSq(invG[i]);
    S[0] ^= term;
    if (ai === 0) continue;
    const lai = GF_LOG[ai];
    for (let j = 1; j < 2 * T; j++) {
      term = GF_EXP[GF_LOG[term] + lai];
      S[j] ^= term;
    }
  }

  // Berlekamp-Massey over GF(2^12)
  const C = new Uint16Array(2 * T + 1);
  const B = new Uint16Array(2 * T + 1);
  C[0] = 1;
  B[0] = 1;
  let L = 0;
  let m = 1;
  let b = 1;

  for (let Nstep = 0; Nstep < 2 * T; Nstep++) {
    let d = S[Nstep];
    for (let i = 1; i <= L; i++) {
      const ci = C[i];
      const si = S[Nstep - i];
      if (ci && si) d ^= GF_EXP[GF_LOG[ci] + GF_LOG[si]];
    }
    if (d === 0) {
      m++;
    } else {
      const Tpoly = new Uint16Array(C);
      const coef = gfMul(d, gfInv(b));
      const lcoef = GF_LOG[coef];
      for (let i = 0; i <= 2 * T - m; i++) {
        const bi = B[i];
        if (bi) C[i + m] ^= GF_EXP[lcoef + GF_LOG[bi]];
      }
      if (2 * L <= Nstep) {
        L = Nstep + 1 - L;
        B.set(Tpoly);
        b = d;
        m = 1;
      } else {
        m++;
      }
    }
  }

  // Evaluate reciprocal polynomial Lambda(x) = sum_{r=0}^L C[r] * x^(L-r) over alpha[0..n-1]
  const ePrime = new Uint8Array(MCELIECE_PARAMS.eBytes);
  let wt = 0;
  if (L <= T) {
    for (let i = 0; i < N; i++) {
      const ai = alpha[i];
      let acc = C[0];
      if (ai === 0) {
        acc = C[L];
      } else {
        const lai = GF_LOG[ai];
        for (let r = 1; r <= L; r++) {
          acc = acc ? (GF_EXP[GF_LOG[acc] + lai] ^ C[r]) : C[r];
        }
      }
      if (acc === 0) {
        ePrime[i >>> 3] |= 1 << (i & 7);
        wt++;
      }
    }
  }

  // Verify wt(e') === t AND H_goppa * (v ^ e')^T === 0
  // (Equivalently, [I_mt | T] * e'^T === C0 because [I_mt | T] is row-equivalent to H_goppa)
  let ok = L <= T && wt === T;
  if (ok) {
    const check = new Uint16Array(T);
    for (let i = 0; i < N; i++) {
      const vBit = i < MT ? ((c0[i >>> 3] >>> (i & 7)) & 1) : 0;
      const eBit = (ePrime[i >>> 3] >>> (i & 7)) & 1;
      if ((vBit ^ eBit) === 0) continue;
      const ai = alpha[i];
      let term = invG[i];
      check[0] ^= term;
      if (ai === 0) continue;
      const lai = GF_LOG[ai];
      for (let j = 1; j < T; j++) {
        term = GF_EXP[GF_LOG[term] + lai];
        check[j] ^= term;
      }
    }
    let nz = 0;
    for (let j = 0; j < T; j++) nz |= check[j];
    if (nz !== 0) ok = false;
  }

  return { ePrime, ok, weight: wt, degree: L };
}

// ============================================================
// Pure Functional API: KeyGen / Encaps / Decaps
// ============================================================

function parseSecretKey(skInput) {
  let text;
  if (skInput instanceof Uint8Array) {
    text = DEC.decode(skInput);
  } else {
    const raw = String(skInput == null ? "" : skInput).trim();
    if (!raw) throw new Error("私钥 sk 不能为空");
    if (raw.startsWith("{")) {
      text = raw;
    } else {
      // Allow hex-encoded UTF-8 JSON as well
      const bytes = hexToBytes(raw, "私钥 sk");
      text = DEC.decode(bytes);
    }
  }
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("私钥 sk 格式错误：须为包含 delta/g/alpha/s 的 JSON 或 hex 编码 JSON");
  }
  if (!obj || typeof obj !== "object") throw new Error("私钥 sk 结构无效");
  if (obj.set && obj.set !== MCELIECE_PARAMS.id) {
    throw new Error(`私钥参数集不匹配：期望 ${MCELIECE_PARAMS.id}，实得 ${obj.set}`);
  }
  const delta = hexToBytes(obj.delta, "sk.delta");
  const gBytes = hexToBytes(obj.g, "sk.g");
  const alphaBytes = hexToBytes(obj.alpha, "sk.alpha");
  const sBytes = hexToBytes(obj.s, "sk.s");

  if (delta.length !== 32) throw new Error(`sk.delta 须为 32 字节（实得 ${delta.length}）`);
  if (gBytes.length !== T * 2) throw new Error(`sk.g 须为 ${T * 2} 字节（实得 ${gBytes.length}）`);
  if (alphaBytes.length !== N * 2) throw new Error(`sk.alpha 须为 ${N * 2} 字节（实得 ${alphaBytes.length}）`);
  if (sBytes.length !== MCELIECE_PARAMS.eBytes) throw new Error(`sk.s 须为 ${MCELIECE_PARAMS.eBytes} 字节（实得 ${sBytes.length}）`);

  const gCoeffs = decodeU16LE(gBytes, T);
  const g = new Uint16Array(T + 1);
  for (let i = 0; i < T; i++) g[i] = gCoeffs[i] & 0xfff;
  g[T] = 1;
  const alpha = decodeU16LE(alphaBytes, N);
  for (let i = 0; i < N; i++) alpha[i] &= 0xfff;

  return { delta, g, alpha, s: sBytes };
}

export function mcelieceKeyGenBytes(seedInput = null) {
  let delta;
  if (seedInput == null || (typeof seedInput === "string" && seedInput.trim() === "")) {
    delta = randBytes(32);
  } else {
    delta = hexToBytes(seedInput, "确定性种子 seed");
    if (delta.length !== 32) {
      throw new Error(`mceliece348864 种子 seed 须为 32 字节 hex（当前 ${delta.length} 字节）`);
    }
  }

  let curDelta = new Uint8Array(delta);
  const sLen = MCELIECE_PARAMS.eBytes; // 436
  const foLen = Q * 4; // 16384
  const gpLen = T * 2; // 128
  const totalPrg = sLen + foLen + gpLen + 32; // 16980

  for (let attempt = 0; attempt < 256; attempt++) {
    const E = shake256(concatBytes(new Uint8Array([0x40]), curDelta), totalPrg);
    const s = E.subarray(0, sLen);
    const foBytes = E.subarray(sLen, sLen + foLen);
    const gpBytes = E.subarray(sLen + foLen, sLen + foLen + gpLen);
    const nextDelta = E.subarray(sLen + foLen + gpLen);

    const g = genIrreduciblePoly(gpBytes);
    if (!g) {
      curDelta = new Uint8Array(nextDelta);
      continue;
    }
    const alpha = fieldOrdering(foBytes);
    if (!alpha) {
      curDelta = new Uint8Array(nextDelta);
      continue;
    }
    const pk = buildSystematicPublicKey(g, alpha);
    if (!pk) {
      curDelta = new Uint8Array(nextDelta);
      continue;
    }

    const gStored = encodeU16LE(g.subarray(0, T));
    const alphaStored = encodeU16LE(alpha);
    const skObj = {
      set: MCELIECE_PARAMS.id,
      delta: bytesToHex(curDelta),
      g: bytesToHex(gStored),
      alpha: bytesToHex(alphaStored),
      s: bytesToHex(s),
    };
    const skJson = JSON.stringify(skObj);
    const skBytes = ENC.encode(skJson);

    return {
      set: MCELIECE_PARAMS.id,
      name: MCELIECE_PARAMS.name,
      seed: delta,
      pk,
      sk: skJson,
      skObj,
      g,
      alpha,
      s: new Uint8Array(s),
      pkSha256: sha256Hex(pk),
      skSha256: sha256Hex(skBytes),
      attempts: attempt + 1,
    };
  }
  throw new Error("mceliece348864 密钥生成在最大重试次数内未能构造系统型矩阵");
}

export function mcelieceEncapsBytes(pkInput, seedInput = null) {
  const pk = hexToBytes(pkInput, "公钥 pk");
  if (pk.length !== MCELIECE_PARAMS.pkLen) {
    throw new Error(`公钥 pk 长度错误：mceliece348864 应为 ${MCELIECE_PARAMS.pkLen} 字节，实得 ${pk.length}`);
  }
  const e = sampleFixedWeightError(seedInput);
  const ct = computeSyndrome(pk, e);
  const ss = shake256(concatBytes(new Uint8Array([0x01]), e, ct), MCELIECE_PARAMS.ssLen);
  return {
    set: MCELIECE_PARAMS.id,
    name: MCELIECE_PARAMS.name,
    ct,
    ss,
    e,
    pkSha256: sha256Hex(pk),
  };
}

export function mcelieceDecapsBytes(skInput, ctInput) {
  const { g, alpha, s } = parseSecretKey(skInput);
  const ct = hexToBytes(ctInput, "密文 ct");
  if (ct.length !== MCELIECE_PARAMS.ctLen) {
    throw new Error(`密文 ct 长度错误：mceliece348864 应为 ${MCELIECE_PARAMS.ctLen} 字节，实得 ${ct.length}`);
  }

  const { ePrime, ok } = goppaDecode(ct, g, alpha);
  const b = ok ? 1 : 0;
  const mask = ok ? 0xff : 0x00;
  const nmask = mask ^ 0xff;
  const eSel = new Uint8Array(MCELIECE_PARAMS.eBytes);
  for (let i = 0; i < eSel.length; i++) {
    eSel[i] = (ePrime[i] & mask) | (s[i] & nmask);
  }
  const ss = shake256(concatBytes(new Uint8Array([b]), eSel, ct), MCELIECE_PARAMS.ssLen);
  return {
    set: MCELIECE_PARAMS.id,
    name: MCELIECE_PARAMS.name,
    ss,
  };
}

// ============================================================
// Operation Registrations
// ============================================================

register({
  id: "mcelieceKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:cryptography", "domain:post-quantum", "math:code-based", "purpose:key-generation", "data:bytes"],
  family: "mceliece",
  familyLabel: "keygen",
  io: "none",
  acceptsBytes: false,
  cat: "asym",
  name: "Classic McEliece 密钥生成",
  desc: "Classic McEliece (mceliece348864，NIST PQC 第四轮候选 / ISO/IEC 18033-2 候选，二元 Goppa 码 KEM) 密钥对生成；可选 32B 确定性种子 seed 复现",
  params: [
    {
      sensitive: true,
      key: "seed",
      label: "确定性种子 seed (hex 32B，留空随机)",
      labelKey: "op.mcelieceKeyGen.param.seed",
      type: "text",
      default: "",
      placeholder: "32 字节 hex 种子；留空走统一随机源",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥对摘要 JSON", labelKey: "op.mcelieceKeyGen.port.summary" },
      { key: "publicKey", source: "json", path: ["pk"], format: "text", label: "公钥 pk (hex, 261120B)", labelKey: "op.mcelieceKeyGen.port.publicKey" },
      { key: "secretKey", source: "json", path: ["sk"], format: "text", label: "私钥 sk (JSON)", labelKey: "op.mcelieceKeyGen.port.secretKey" },
      { key: "pkSha256", source: "json", path: ["pkSha256"], format: "text", label: "公钥 SHA-256 指纹", labelKey: "op.mcelieceKeyGen.port.pkSha256" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.mcelieceKeyGen.port.status" },
    ],
  },
  run: (_t, p = {}) => {
    const r = mcelieceKeyGenBytes(p.seed);
    const pkHex = bytesToHex(r.pk);
    const seedHex = bytesToHex(r.seed);
    return {
      status: "ok",
      text: [
        `方案: ${r.name} (${MCELIECE_PARAMS.level}, m=${M}, n=${N}, t=${T}, k=${MCELIECE_PARAMS.k})`,
        `公钥 SHA-256: ${r.pkSha256}`,
        `私钥 SHA-256: ${r.skSha256}`,
        `公钥 pk (${r.pk.length} B = T 768x2720 bits, 紧凑 hex):`,
        pkHex,
        `私钥 sk (JSON含 delta/g/alpha/s):`,
        r.sk,
        `初始种子 seed (32 B): ${seedHex}`,
        "",
        "⚠ 私钥 sk 与 seed 属于敏感材料，请妥善保管。注：pure-JS 实现不声明硬件/侧信道恒定时间认证。",
      ].join("\n"),
      json: {
        set: r.set,
        n: N,
        t: T,
        k: MCELIECE_PARAMS.k,
        pkBytes: r.pk.length,
        pkSha256: r.pkSha256,
        skSha256: r.skSha256,
        seed: seedHex,
        pk: pkHex,
        sk: r.sk,
      },
      files: [
        { name: "mceliece348864_pk.hex", mime: "text/plain", bytes: ENC.encode(pkHex + "\n") },
        { name: "mceliece348864_sk.priv.json", mime: "application/json", bytes: ENC.encode(r.sk + "\n") },
      ],
    };
  },
});

register({
  id: "mcelieceEncaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "encrypt" },
  tags: ["domain:cryptography", "domain:post-quantum", "math:code-based", "purpose:key-agreement", "data:bytes"],
  family: "mceliece",
  familyLabel: "encaps",
  acceptsBytes: false,
  cat: "asym",
  name: "Classic McEliece 封装",
  desc: "Classic McEliece (mceliece348864，NIST 第四轮候选) 封装：输入公钥 pk (261120B hex)，生成权重 t=64 错误向量 e 并输出密文 ct (96B) 与共享密钥 ss (32B)",
  params: [
    {
      sensitive: true,
      key: "seed",
      label: "确定性种子 seed (hex 32B，留空随机)",
      labelKey: "op.mcelieceEncaps.param.seed",
      type: "text",
      default: "",
      placeholder: "固定 32B hex 种子可复现教学向量；留空随机",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "封装摘要 JSON", labelKey: "op.mcelieceEncaps.port.summary" },
      { key: "ciphertext", source: "json", path: ["ct"], format: "text", label: "密文 ct (hex, 96B)", labelKey: "op.mcelieceEncaps.port.ciphertext" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex, 32B)", labelKey: "op.mcelieceEncaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.mcelieceEncaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const r = mcelieceEncapsBytes(t, p.seed);
    const ctHex = bytesToHex(r.ct);
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `方案: ${r.name} — 封装`,
        `公钥 SHA-256: ${r.pkSha256}`,
        `密文 ct (${r.ct.length} B = [I|T]*e^T):`,
        ctHex,
        `共享密钥 ss (${r.ss.length} B = SHAKE256(1 || e || C0)):`,
        ssHex,
      ].join("\n"),
      json: {
        set: r.set,
        pkSha256: r.pkSha256,
        ct: ctHex,
        ss: ssHex,
        ctBytes: r.ct.length,
        ssBytes: r.ss.length,
      },
      files: [
        { name: "mceliece348864_ct.hex", mime: "text/plain", bytes: ENC.encode(ctHex + "\n") },
        { name: "mceliece348864_ss.hex", mime: "text/plain", bytes: ENC.encode(ssHex + "\n") },
      ],
    };
  },
});

register({
  id: "mcelieceDecaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "decrypt" },
  tags: ["domain:cryptography", "domain:post-quantum", "math:code-based", "purpose:key-agreement", "data:bytes"],
  family: "mceliece",
  familyLabel: "decaps",
  acceptsBytes: false,
  cat: "asym",
  name: "Classic McEliece 解封装",
  desc: "Classic McEliece (mceliece348864，NIST 第四轮候选) 解封装：输入密文 ct (96B hex) 与私钥 sk，执行 Berlekamp-Massey + Chien 译码与 FO 隐式拒绝，输出共享密钥 ss (32B)",
  params: [
    {
      sensitive: true,
      key: "sk",
      label: "私钥 sk (JSON 或 hex 编码 JSON)",
      labelKey: "op.mcelieceDecaps.param.sk",
      type: "textarea",
      default: "",
      placeholder: "密钥生成输出的 sk JSON",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "解封装摘要 JSON", labelKey: "op.mcelieceDecaps.port.summary" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex, 32B)", labelKey: "op.mcelieceDecaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.mcelieceDecaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    if (!p.sk || !String(p.sk).trim()) {
      throw new Error("请在参数区填入私钥 sk");
    }
    const r = mcelieceDecapsBytes(p.sk, t);
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `方案: ${r.name} — 解封装`,
        `共享密钥 ss (${r.ss.length} B):`,
        ssHex,
      ].join("\n"),
      json: {
        set: r.set,
        ss: ssHex,
        ssBytes: r.ss.length,
      },
    };
  },
});

export const __mcelieceInternal = {
  GF_EXP,
  GF_LOG,
  gfMul,
  gfInv,
  gfPolyEval,
  isIrreducibleDeg64,
  computeSyndrome,
  goppaDecode,
  parseSecretKey,
  bytesToHex,
  hexToBytes,
};
