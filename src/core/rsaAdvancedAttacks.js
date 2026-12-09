/**
 * rsaAdvancedAttacks.js — Advanced RSA Cryptanalysis Suite (cat: "crypto", run).
 *
 * Implements three genuine, deterministic, pure-BigInt RSA cryptanalysis operations:
 * 1. rsaBonehDurfeeSolve — True Bivariate Boneh-Durfee (1999) / Herrmann-May (2010)
 *    unravelled linearization lattice + BigFloat LLL + Sylvester Resultant solver
 *    for low secret exponent d < N^0.292 (strictly beats Wiener's N^0.25 bound).
 * 2. rsaPartialKeyExposure — Boneh-Durfee-Frankel (1998) & Blömer-May (2003)
 *    partial private exponent d recovery for small public exponent e:
 *    - LSB mode: exact 2-adic Hensel lifting + Coppersmith known-LSB factorization
 *      (recovers full p, q, d down toward t ~ 0.25 * bitLen(N)).
 *    - MSB mode: exact k recovery + s mod e congruence + Coppersmith near-p
 *      factorization (recovers full p, q, d down toward ~0.75 * bitLen(N) MSBs).
 * 3. rsaRocaAudit — Official Nemec et al. (ACM CCS 2017, CVE-2017-15361) ROCA
 *    vulnerability fingerprinter (universal 39-prime discrete-log CRT check up to
 *    prime 167, FP ~ 2^-158 across 512/1024/2048/4096-bit + extended 225-prime tier
 *    classification up to 1427#) and budgeted Coppersmith demonstration factorer.
 *
 * Authoritative References:
 * - D. Boneh & G. Durfee, "Cryptanalysis of RSA with Private Key d Less than N^0.292",
 *   EUROCRYPT 1999 / IEEE Trans. Information Theory 46(4), 2000, pp. 1339-1349.
 * - M. Herrmann & A. May, "Maximizing Small Root Bounds by Linearization and
 *   Applications to Small Secret Exponent RSA", PKC 2010, LNCS 6056, pp. 53-69.
 * - D. Boneh, G. Durfee & Y. Frankel, "An Attack on RSA Given a Small Fraction of
 *   the Private Key Bits", ASIACRYPT 1998, LNCS 1514, pp. 25-34.
 * - M. Nemec, M. Sys, P. Svenda, D. Klinec & V. Matyas, "The Return of Coppersmith's
 *   Attack: Practical Factorization of Widely Used RSA Moduli", ACM CCS 2017
 *   (CVE-2017-15361; reference detector crocs-muni/roca DlogFprint max_prime=167).
 *
 * Engineering Guarantees:
 * - 100% pure ES module, zero DOM/UI/network dependencies, zero Math.random(),
 *   zero CSPRNG usage (fully deterministic).
 * - Strict time, dimension, and trial budgets (maxMs, maxDim, maxTrials, AbortSignal)
 *   so interactive UI execution never hangs.
 * - Every recovered factor/exponent/plaintext is algebraically verified before return.
 */

import { register } from "./registry.js";
import { bigGcd, egcd, isqrt } from "./rsatool.js";
import { fastBigFloatLLL, polyRootsModPrime } from "./rsatoolExt.js";
import { modPow as fastModPow } from "./primeGen.js";
import { parseCryptoParams } from "./cryptoParamParser.js";
import { decodeUtf8Lossless } from "./bytesIo.js";

// ============================================================
// Deterministic BigInt & Modular Arithmetic Utilities
// ============================================================

function nowMs() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function modNorm(a, m) {
  const r = a % m;
  return r < 0n ? r + m : r;
}

function powMod(base, exp, mod) {
  if (mod === 1n) return 0n;
  return fastModPow(modNorm(base, mod), exp, mod);
}

function tryModInv(a, m) {
  const [g, x] = egcd(modNorm(a, m), m);
  if (g !== 1n) return { ok: false, gcd: g };
  return { ok: true, inv: modNorm(x, m) };
}

function modInv(a, m) {
  const res = tryModInv(a, m);
  if (!res.ok) throw new Error(`No modular inverse (gcd=${res.gcd})`);
  return res.inv;
}

const HEX_TOP_BITS = new Uint8Array(128);
for (let i = 1; i < 16; i++) {
  HEX_TOP_BITS[i.toString(16).charCodeAt(0)] = 32 - Math.clz32(i);
}

function bitLen(x) {
  if (x === 0n) return 0;
  const a = x < 0n ? -x : x;
  const h = a.toString(16);
  return ((h.length - 1) << 2) + HEX_TOP_BITS[h.charCodeAt(0)];
}

function trailingZeros(v) {
  if (v === 0n) return 0;
  let x = v < 0n ? -v : v;
  let tz = 0;
  while ((x & 0xffffffffn) === 0n) {
    tz += 32;
    x >>= 32n;
  }
  while ((x & 1n) === 0n) {
    tz++;
    x >>= 1n;
  }
  return tz;
}

function divCeil(a, b) {
  if (b <= 0n) throw new Error("divCeil requires positive divisor");
  if (a >= 0n) return (a + b - 1n) / b;
  return -((-a) / b);
}

function divFloor(a, b) {
  if (b <= 0n) throw new Error("divFloor requires positive divisor");
  const q = a / b;
  if (a % b !== 0n && a < 0n) return q - 1n;
  return q;
}

function parseBigInput(raw, label, { allowNegative = false } = {}) {
  if (typeof raw === "bigint") {
    if (!allowNegative && raw < 0n) throw new Error(`${label} must be non-negative`);
    return raw;
  }
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) throw new Error(`${label} is not a safe integer`);
    const v = BigInt(raw);
    if (!allowNegative && v < 0n) throw new Error(`${label} must be non-negative`);
    return v;
  }
  let s = String(raw ?? "").trim();
  if (!s) throw new Error(`Missing required parameter: ${label}`);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  const clean = s.replace(/[\s_,]/g, "").replace(/[Ll]$/, "");
  if (!clean) throw new Error(`Missing required parameter: ${label}`);
  let sign = 1n;
  let body = clean;
  if (body.startsWith("+")) body = body.slice(1);
  else if (body.startsWith("-")) {
    if (!allowNegative) throw new Error(`${label} must be non-negative`);
    sign = -1n;
    body = body.slice(1);
  }
  if (/^0[xX][0-9a-fA-F]+$/.test(body)) return sign * BigInt(body);
  if (/^0[bB][01]+$/.test(body)) return sign * BigInt(body);
  if (/^0[oO][0-7]+$/.test(body)) return sign * BigInt(body);
  if (/^\d+$/.test(body)) return sign * BigInt(body);
  if (/^[0-9a-fA-F]+$/.test(body) && /[a-fA-F]/.test(body)) return sign * BigInt("0x" + body);
  throw new Error(`Invalid integer format for ${label}`);
}

function parseBigOpt(raw, label, opts) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "string" && !raw.trim()) return null;
  return parseBigInput(raw, label, opts);
}

function firstNonEmpty(...vals) {
  for (const v of vals) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && !v.trim()) continue;
    return v;
  }
  return undefined;
}

function bigToMinBytes(v) {
  if (v <= 0n) return new Uint8Array([0]);
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHexStr(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

function decryptOptionalCiphertext(n, e, d, c) {
  if (c === null || c === undefined) return null;
  const cNorm = modNorm(c, n);
  const m = powMod(cNorm, d, n);
  const verified = powMod(m, e, n) === cNorm;
  const mb = bigToMinBytes(m);
  const utf8Res = decodeUtf8Lossless(mb);
  return {
    m: m.toString(),
    hex: "0x" + bytesToHexStr(mb),
    utf8: utf8Res.ok && !mb.includes(0x00) ? utf8Res.text : null,
    verified,
  };
}

function extractFallbackParams(text) {
  const s = String(text || "").trim();
  if (!s) return {};
  try {
    const parsed = parseCryptoParams(s);
    const v = parsed?.vars || {};
    const grp = Array.isArray(parsed?.groups) ? parsed.groups[0] : null;
    const pem = Array.isArray(parsed?.pemKeys) ? parsed.pemKeys[0] : null;
    return {
      n: v.n ?? grp?.n ?? pem?.n ?? null,
      e: v.e ?? grp?.e ?? pem?.e ?? null,
      c: v.c ?? grp?.c ?? null,
      dLow: v.dLow ?? v.d_low ?? v.d_lsb ?? v.d0 ?? null,
      dHigh: v.dHigh ?? v.d_high ?? v.d_msb ?? null,
      dLowBits: v.dLowBits ?? v.d_low_bits ?? v.t ?? null,
      unknownBits: v.unknownBits ?? v.unknown_bits ?? null,
    };
  } catch {
    return {};
  }
}

function makeProductResult(status, text, json, error) {
  return {
    status,
    ...(error ? { error } : {}),
    text,
    json,
  };
}

function makeAbortChecker(opts, t0, maxMs) {
  const signal = opts?.signal;
  const externalStop = typeof opts?.checkAbort === "function" ? opts.checkAbort : null;
  return () => Boolean(signal?.aborted) || Boolean(externalStop && externalStop()) || (nowMs() - t0 > maxMs);
}

// ============================================================
// Exact Univariate Polynomial Arithmetic over Z[x] & F_p[x]
// and Exact Sylvester Resultant Engine
// ============================================================

function zPolyTrim(a) {
  let i = a.length;
  while (i > 0 && a[i - 1] === 0n) i--;
  return i === a.length ? a.slice() : a.slice(0, i);
}

function zPolySub(a, b) {
  const n = Math.max(a.length, b.length);
  const r = new Array(n).fill(0n);
  for (let i = 0; i < a.length; i++) r[i] += a[i];
  for (let i = 0; i < b.length; i++) r[i] -= b[i];
  return zPolyTrim(r);
}

function zPolyMul(a, b) {
  if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    if (ai === 0n) continue;
    for (let j = 0; j < b.length; j++) r[i + j] += ai * b[j];
  }
  return zPolyTrim(r);
}

function zPolyEval(a, x) {
  let acc = 0n;
  for (let i = a.length - 1; i >= 0; i--) acc = acc * x + a[i];
  return acc;
}

function zPolyContent(a) {
  let g = 0n;
  for (let i = 0; i < a.length; i++) {
    const c = a[i];
    if (c === 0n) continue;
    const ac = c < 0n ? -c : c;
    g = g === 0n ? ac : bigGcd(g, ac);
    if (g === 1n) break;
  }
  return g;
}

function zPolyPrimitive(a) {
  const t = zPolyTrim(a);
  if (!t.length) return [];
  const g = zPolyContent(t);
  return g > 1n ? t.map((c) => c / g) : t;
}

function zPolyDivExact(a, b) {
  const r = zPolyTrim(a);
  const db = b.length - 1;
  if (db < 0) throw new Error("Polynomial exact division by zero");
  if (!r.length) return [];
  const qLen = r.length - db;
  if (qLen <= 0) throw new Error("Polynomial exact division degree underflow");
  const lb = b[db];
  const q = new Array(qLen).fill(0n);
  for (let i = r.length - 1; i >= db; i--) {
    const c = r[i];
    if (c === 0n) continue;
    if (c % lb !== 0n) throw new Error("Polynomial division is not exact over Z[x]");
    const fac = c / lb;
    q[i - db] = fac;
    for (let j = 0; j <= db; j++) r[i - db + j] -= fac * b[j];
  }
  return zPolyTrim(q);
}

/**
 * Exact Sylvester Resultant Res_y(A, B) in Z[x] via Bareiss fraction-free
 * determinant of the (deg_y(A) + deg_y(B)) Sylvester matrix over Z[x].
 *
 * @param {bigint[][]} polyA Array indexed by y-degree: polyA[j] is polynomial in Z[x]
 * @param {bigint[][]} polyB Array indexed by y-degree: polyB[j] is polynomial in Z[x]
 * @param {{ checkAbort?: () => boolean }} [opts]
 * @returns {bigint[] | null} Resultant polynomial in Z[x], or null if aborted
 */
export function sylvesterResultantZ(polyA, polyB, opts = {}) {
  const checkAbort = typeof opts.checkAbort === "function" ? opts.checkAbort : () => false;
  const a = polyA.map(zPolyTrim);
  while (a.length && !a[a.length - 1].length) a.pop();
  const b = polyB.map(zPolyTrim);
  while (b.length && !b[b.length - 1].length) b.pop();
  const m = a.length - 1;
  const n = b.length - 1;
  if (m < 0 || n < 0) return [];
  if (m === 0) {
    let r = [1n];
    for (let i = 0; i < n; i++) r = zPolyMul(r, a[0]);
    return r;
  }
  if (n === 0) {
    let r = [1n];
    for (let i = 0; i < m; i++) r = zPolyMul(r, b[0]);
    return r;
  }

  const dim = m + n;
  const M = Array.from({ length: dim }, () => Array.from({ length: dim }, () => []));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= m; j++) M[i][i + j] = a[m - j];
  }
  for (let i = 0; i < m; i++) {
    for (let j = 0; j <= n; j++) M[n + i][i + j] = b[n - j];
  }

  let prevPivot = [1n];
  let sign = 1;
  for (let k = 0; k < dim - 1; k++) {
    if (checkAbort()) return null;
    let pivRow = -1;
    for (let i = k; i < dim; i++) {
      if (M[i][k].length) {
        pivRow = i;
        break;
      }
    }
    if (pivRow === -1) return [];
    if (pivRow !== k) {
      const tmp = M[k];
      M[k] = M[pivRow];
      M[pivRow] = tmp;
      sign = -sign;
    }
    const pivot = M[k][k];
    const unitPrev = prevPivot.length === 1 && prevPivot[0] === 1n;
    for (let i = k + 1; i < dim; i++) {
      if (checkAbort()) return null;
      const mik = M[i][k];
      for (let j = k + 1; j < dim; j++) {
        const num = zPolySub(zPolyMul(pivot, M[i][j]), zPolyMul(mik, M[k][j]));
        M[i][j] = unitPrev ? num : zPolyDivExact(num, prevPivot);
      }
      M[i][k] = [];
    }
    prevPivot = pivot;
  }

  let res = M[dim - 1][dim - 1];
  if (sign < 0) res = res.map((c) => -c);
  return zPolyTrim(res);
}

// Fast polynomial arithmetic over F_p[x] for modular Sylvester Resultant
function fpTrim(a, p) {
  const r = a.map((c) => modNorm(c, p));
  while (r.length && r[r.length - 1] === 0n) r.pop();
  return r;
}

function fpSub(a, b, p) {
  const n = Math.max(a.length, b.length);
  const r = new Array(n).fill(0n);
  for (let i = 0; i < n; i++) r[i] = modNorm((a[i] || 0n) - (b[i] || 0n), p);
  return fpTrim(r, p);
}

function fpMul(a, b, p) {
  if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    if (ai === 0n) continue;
    for (let j = 0; j < b.length; j++) r[i + j] = (r[i + j] + ai * b[j]) % p;
  }
  return fpTrim(r, p);
}

function fpDivExact(a, b, p) {
  const r = a.slice();
  const db = b.length - 1;
  if (db < 0) throw new Error("F_p polynomial division by zero");
  if (!r.length) return [];
  const invLb = powMod(b[db], p - 2n, p);
  const q = new Array(Math.max(0, r.length - db)).fill(0n);
  for (let i = r.length - 1; i >= db; i--) {
    const c = r[i];
    if (c === 0n) continue;
    const fac = (c * invLb) % p;
    q[i - db] = fac;
    for (let j = 0; j <= db; j++) r[i - db + j] = modNorm(r[i - db + j] - fac * b[j], p);
  }
  return fpTrim(q, p);
}

/**
 * Exact Sylvester Resultant Res_y(A, B) mod p in F_p[x] via Bareiss determinant.
 * Used as a high-speed projection for root isolation when polynomial degree/coeff
 * size would exceed the UI budget over Z[x]; every root is re-verified exactly over Z.
 */
export function sylvesterResultantModP(polyA, polyB, p, opts = {}) {
  const checkAbort = typeof opts.checkAbort === "function" ? opts.checkAbort : () => false;
  const a = polyA.map((px) => fpTrim(px, p));
  while (a.length && !a[a.length - 1].length) a.pop();
  const b = polyB.map((px) => fpTrim(px, p));
  while (b.length && !b[b.length - 1].length) b.pop();
  const m = a.length - 1;
  const n = b.length - 1;
  if (m < 0 || n < 0) return [];
  if (m === 0) {
    let r = [1n];
    for (let i = 0; i < n; i++) r = fpMul(r, a[0], p);
    return r;
  }
  if (n === 0) {
    let r = [1n];
    for (let i = 0; i < m; i++) r = fpMul(r, b[0], p);
    return r;
  }

  const dim = m + n;
  const M = Array.from({ length: dim }, () => Array.from({ length: dim }, () => []));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= m; j++) M[i][i + j] = a[m - j];
  }
  for (let i = 0; i < m; i++) {
    for (let j = 0; j <= n; j++) M[n + i][i + j] = b[n - j];
  }

  let prevPivot = [1n];
  let sign = 1;
  for (let k = 0; k < dim - 1; k++) {
    if (checkAbort()) return null;
    let pivRow = -1;
    for (let i = k; i < dim; i++) {
      if (M[i][k].length) {
        pivRow = i;
        break;
      }
    }
    if (pivRow === -1) return [];
    if (pivRow !== k) {
      const tmp = M[k];
      M[k] = M[pivRow];
      M[pivRow] = tmp;
      sign = -sign;
    }
    const pivot = M[k][k];
    const unitPrev = prevPivot.length === 1 && prevPivot[0] === 1n;
    for (let i = k + 1; i < dim; i++) {
      if (checkAbort()) return null;
      const mik = M[i][k];
      for (let j = k + 1; j < dim; j++) {
        const num = fpSub(fpMul(pivot, M[i][j], p), fpMul(mik, M[k][j], p), p);
        M[i][j] = unitPrev ? num : fpDivExact(num, prevPivot, p);
      }
      M[i][k] = [];
    }
    prevPivot = pivot;
  }

  let res = M[dim - 1][dim - 1];
  if (sign < 0) res = res.map((c) => modNorm(-c, p));
  return fpTrim(res, p);
}

// Deterministic proven large prime moduli (Mersenne & Curve25519 primes) for root finding
const EXTENDED_ROOT_PRIMES = [
  { maxBits: 125, p: (1n << 127n) - 1n },
  { maxBits: 128, p: (1n << 130n) - 5n },
  { maxBits: 253, p: (1n << 255n) - 19n },
  { maxBits: 519, p: (1n << 521n) - 1n },
  { maxBits: 605, p: (1n << 607n) - 1n },
  { maxBits: 1277, p: (1n << 1279n) - 1n },
];

function selectRootPrime(boundBits) {
  for (const entry of EXTENDED_ROOT_PRIMES) {
    if (entry.maxBits >= boundBits) return entry.p;
  }
  return EXTENDED_ROOT_PRIMES[EXTENDED_ROOT_PRIMES.length - 1].p;
}

/**
 * Deterministic Cantor-Zassenhaus integer root finder over Z[x] in [-X, X] (or [0, X]).
 * Extends root bounds up to 1277 bits using proven Mersenne primes M521 / M607 / M1279.
 */
export function findSmallIntegerRootsExtended(polyZ, X, opts = {}) {
  const gp = zPolyTrim(polyZ);
  if (gp.length < 2) return [];
  const signed = opts.signed !== false;
  const lo = signed ? -X : 0n;
  const hi = X;

  if (gp.length === 2) {
    if (gp[1] !== 0n && gp[0] % gp[1] === 0n) {
      const r = -gp[0] / gp[1];
      if (r >= lo && r <= hi) return [r];
    }
    return [];
  }

  const prim = zPolyPrimitive(gp);
  const xBits = bitLen(X) + 1;
  const candidates = EXTENDED_ROOT_PRIMES.filter((entry) => entry.maxBits >= xBits);
  const found = [];
  for (const { p } of candidates.slice(0, 2)) {
    const fMod = fpTrim(prim, p);
    if (fMod.length < 2) continue;
    const modRoots = polyRootsModPrime(fMod, p);
    const halfP = p >> 1n;
    for (const r of modRoots) {
      const cand = r > halfP ? r - p : r;
      if (cand >= lo && cand <= hi && !found.includes(cand)) {
        if (zPolyEval(prim, cand) === 0n) found.push(cand);
      }
    }
    if (found.length) return found;
  }
  return found;
}

// ============================================================
// Shared Univariate Coppersmith Factoring Primitives
// (p === r (mod M) with |k| <= X, and p = pApprox + x with |x| <= X)
// ============================================================

function pickUnivariateCoppersmithParams(nBits, lnX, beta, dimCap) {
  const lnN = Number(nBits) * Math.LN2;
  const lnB = beta * lnN;
  // Practical LLL root Hermite factor (~1.022 -> ~0.022 ln per dim) with conservative fallback
  const lnLllPractical = 0.032 * Math.LN2;
  const picks = [];
  for (let m = 2; m <= 16; m++) {
    for (let t = 0; t <= m + 10; t++) {
      const w = m + t;
      if (w < 4 || w > dimCap) continue;
      const logDet = ((m * (m + 1)) / 2) * lnN + ((w * (w - 1)) / 2) * lnX;
      const rhs = m * lnB - Math.log(w) / 2;
      const margin = rhs - (logDet / w + (w - 1) * lnLllPractical);
      if (margin > 0) picks.push({ m, t, w, margin });
    }
  }
  picks.sort((a, b) => a.w - b.w || b.margin - a.margin);
  return picks;
}

function bigLog(x) {
  if (x <= 0n) return 0;
  const bl = bitLen(x);
  if (bl <= 52) return Math.log(Number(x));
  const shift = bl - 48;
  const top = Number(x >> BigInt(shift));
  return Math.log(top) + shift * Math.LN2;
}

function solveLinearCoppersmithModP(n, A, X, reconstructP, opts = {}) {
  const t0 = nowMs();
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 6000;
  const checkAbort = makeAbortChecker(opts, t0, maxMs);
  const nBits = bitLen(n);
  const beta = Number.isFinite(Number(opts.beta)) && Number(opts.beta) > 0.1 && Number(opts.beta) <= 0.5
    ? Number(opts.beta)
    : 0.498;
  const dimCap = Math.max(6, Math.min(36, Math.floor(Number(opts.dimCap || 24))));
  const maxPicks = Math.max(1, Math.min(4, Math.floor(Number(opts.maxPicks || 2))));
  const signed = opts.signed !== false;

  if (X <= 0n) return { ok: false, reason: "Non-positive root bound X", elapsedMs: 0 };
  const lnX = Math.max(Math.LN2, bigLog(X));
  const picks = pickUnivariateCoppersmithParams(nBits, lnX, beta, dimCap);
  if (!picks.length) {
    return {
      ok: false,
      reason: `Root bound X (~2^${bitLen(X)}) exceeds univariate Coppersmith bound for beta=${beta}, dimCap=${dimCap}`,
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  }

  const aNorm = modNorm(A, n);
  const f = zPolyTrim([aNorm, 1n]); // monic f(x) = x + A (mod p)
  const triedDesc = [];

  for (const { m, t, w } of picks.slice(0, maxPicks)) {
    if (checkAbort()) break;
    triedDesc.push(`m=${m},t=${t},w=${w}`);

    const fPows = [[1n]];
    for (let j = 1; j <= m; j++) fPows.push(zPolyMul(fPows[j - 1], f));

    const xPows = new Array(w);
    let xp = 1n;
    for (let c = 0; c < w; c++) {
      xPows[c] = xp;
      xp *= X;
    }

    const basis = [];
    for (let j = 0; j < m; j++) {
      const mult = n ** BigInt(m - j);
      const poly = fPows[j];
      const row = new Array(w).fill(0n);
      for (let c = 0; c < poly.length && c < w; c++) row[c] = poly[c] * mult * xPows[c];
      basis.push(row);
    }
    const fm = fPows[m];
    for (let i = 0; i < t; i++) {
      const row = new Array(w).fill(0n);
      for (let c = 0; c < fm.length && c + i < w; c++) row[c + i] = fm[c] * xPows[c + i];
      basis.push(row);
    }

    const remMs = Math.max(250, maxMs - (nowMs() - t0));
    const spreadEst = Math.max(0, m * (nBits - bitLen(X)));
    const precisionBits = Math.min(2048, Math.max(512, Math.ceil((spreadEst + 256) / 64) * 64));
    const refreshEvery = spreadEst > 600 ? 200 : 1000;
    const lllRes = fastBigFloatLLL(basis, { maxMs: remMs, precisionBits, refreshEvery, shouldStop: checkAbort });
    const maxRows = Math.max(1, Math.min(4, Math.floor(Number(opts.maxRows || 4))));
    const rowsToInspect = Math.min(maxRows, lllRes.basis.length);

    for (let rIdx = 0; rIdx < rowsToInspect; rIdx++) {
      if (checkAbort()) break;
      const row = lllRes.basis[rIdx];
      const g = new Array(w);
      let okDiv = true;
      for (let c = 0; c < w; c++) {
        if (row[c] % xPows[c] !== 0n) {
          okDiv = false;
          break;
        }
        g[c] = row[c] / xPows[c];
      }
      if (!okDiv) continue;
      const gp = zPolyTrim(g);
      if (gp.length < 2) continue;

      const roots = findSmallIntegerRootsExtended(gp, X, { signed });
      for (const x0 of roots) {
        const pCand = reconstructP(x0);
        if (pCand > 1n && pCand < n && n % pCand === 0n) {
          return {
            ok: true,
            p: pCand,
            q: n / pCand,
            x0,
            m,
            t,
            w,
            triedDesc,
            elapsedMs: Number((nowMs() - t0).toFixed(2)),
          };
        }
        const gDiv = bigGcd(modNorm(x0 + aNorm, n), n);
        if (gDiv > 1n && gDiv < n) {
          return {
            ok: true,
            p: gDiv,
            q: n / gDiv,
            x0,
            m,
            t,
            w,
            triedDesc,
            elapsedMs: Number((nowMs() - t0).toFixed(2)),
          };
        }
      }
    }
  }

  return {
    ok: false,
    triedDesc,
    elapsedMs: Number((nowMs() - t0).toFixed(2)),
    reason: checkAbort() ? "Time budget reached" : "No factor found within Coppersmith bound",
  };
}

/**
 * Factor N given p === r (mod M) with |k| <= X where p = k*M + r.
 */
export function coppersmithFactorKnownMod(n, r, M, X, opts = {}) {
  const g0 = bigGcd(M, n);
  if (g0 > 1n && g0 < n) {
    return { ok: true, p: g0, q: n / g0, x0: 0n, m: 0, t: 0, w: 0, triedDesc: ["gcd(M,n)"], elapsedMs: 0 };
  }
  const rNorm = modNorm(r, M);
  if (rNorm > 1n && rNorm < n && n % rNorm === 0n) {
    return { ok: true, p: rNorm, q: n / rNorm, x0: 0n, m: 0, t: 0, w: 0, triedDesc: ["direct(r)"], elapsedMs: 0 };
  }
  const invRes = tryModInv(M, n);
  if (!invRes.ok) {
    if (invRes.gcd > 1n && invRes.gcd < n) {
      return { ok: true, p: invRes.gcd, q: n / invRes.gcd, x0: 0n, m: 0, t: 0, w: 0, triedDesc: ["gcd(M,n)"], elapsedMs: 0 };
    }
    return { ok: false, reason: "M is not invertible modulo n", elapsedMs: 0 };
  }
  const A = modNorm(rNorm * invRes.inv, n);
  return solveLinearCoppersmithModP(n, A, X, (x0) => x0 * M + rNorm, { signed: false, ...opts });
}

/**
 * Factor N given p = pApprox + x0 with |x0| <= X.
 */
export function coppersmithFactorNearP(n, pApprox, X, opts = {}) {
  return solveLinearCoppersmithModP(n, modNorm(pApprox, n), X, (x0) => pApprox + x0, { signed: true, ...opts });
}

// ============================================================
// 1. True Bivariate Boneh-Durfee (1999) / Herrmann-May (2010) Solver
//    f(x, y) = x(A + y) + 1 === 0 (mod e), u = 1 + x*y
// ============================================================

const BINOM_CACHE = new Map();
function binomBig(n, r) {
  if (r < 0 || r > n) return 0n;
  if (r === 0 || r === n) return 1n;
  const k = Math.min(r, n - r);
  const key = `${n},${k}`;
  const hit = BINOM_CACHE.get(key);
  if (hit !== undefined) return hit;
  let res = 1n;
  for (let i = 1; i <= k; i++) res = (res * BigInt(n - i + 1)) / BigInt(i);
  BINOM_CACHE.set(key, res);
  return res;
}

function buildHerrmannMayLattice(e, A, X, Y, m, maxDim) {
  const U = X * Y;
  const lnE = Math.max(1, bitLen(e)) * Math.LN2;
  const lnX = Math.max(1, bitLen(X)) * Math.LN2;
  const lnY = Math.max(1, bitLen(Y)) * Math.LN2;
  if (lnX + lnY >= lnE) {
    return { ok: false, reason: "Bounds X*Y >= e violate Boneh-Durfee small-root condition" };
  }
  // Exact helpful y-shift slope: D(j,k) = e^(m-k) * X^k * Y^(k+j) < e^m  <=>  k > j * lnY / (lnE - lnX - lnY)
  const cSlope = Math.max(1.0, lnY / (lnE - lnX - lnY));

  const cols = [];
  const colIdx = new Map();
  const addCol = (type, a, b, weight) => {
    const key = `${type}:${a}:${b}`;
    if (!colIdx.has(key)) {
      colIdx.set(key, cols.length);
      cols.push({ type, a, b, weight });
    }
  };

  // x-shift columns ordered by increasing u-degree k -> strictly lower triangular
  const uPows = [1n];
  const xPows = [1n];
  const yPows = [1n];
  for (let k = 1; k <= m; k++) {
    uPows.push(uPows[k - 1] * U);
    xPows.push(xPows[k - 1] * X);
    yPows.push(yPows[k - 1] * Y);
  }

  for (let k = 0; k <= m; k++) {
    for (let i = 0; i <= m - k; i++) {
      addCol("x", k, i, uPows[k] * xPows[i]);
    }
  }

  const yShifts = [];
  for (let j = 1; j <= m; j++) {
    const kMin = Math.ceil(cSlope * j);
    if (kMin > m) break;
    for (let k = kMin; k <= m; k++) {
      addCol("y", k, j, uPows[k] * yPows[j]);
      yShifts.push({ j, k });
    }
  }

  const w = cols.length;
  if (w > maxDim) {
    return { ok: false, w, reason: `Lattice dimension ${w} exceeds maxDim=${maxDim}` };
  }

  const ePows = [1n];
  const aPows = [1n];
  for (let k = 1; k <= m; k++) {
    ePows.push(ePows[k - 1] * e);
    aPows.push(aPows[k - 1] * A);
  }

  const basis = [];
  // x-shift rows: g_{i,k}(u, x) = x^i * (u + A*x)^k * e^(m-k)
  for (let k = 0; k <= m; k++) {
    const emk = ePows[m - k];
    for (let i = 0; i <= m - k; i++) {
      const row = new Array(w).fill(0n);
      for (let r = 0; r <= k; r++) {
        const coeff = binomBig(k, r) * aPows[k - r] * emk;
        const idx = colIdx.get(`x:${r}:${i + k - r}`);
        row[idx] += coeff * cols[idx].weight;
      }
      basis.push(row);
    }
  }

  // y-shift rows: h_{j,k}(u, x, y) = y^j * (u + A*x)^k * e^(m-k), unravelling x*y = u - 1
  for (const { j, k } of yShifts) {
    const row = new Array(w).fill(0n);
    const emk = ePows[m - k];
    for (let r = 0; r <= k; r++) {
      const s = k - r;
      const baseCoeff = binomBig(k, r) * aPows[s] * emk;
      if (s >= j) {
        for (let t = 0; t <= j; t++) {
          const sign = ((j - t) & 1) ? -1n : 1n;
          const idx = colIdx.get(`x:${r + t}:${s - j}`);
          row[idx] += baseCoeff * sign * binomBig(j, t) * cols[idx].weight;
        }
      } else {
        for (let t = 0; t <= s; t++) {
          const sign = ((s - t) & 1) ? -1n : 1n;
          const idx = colIdx.get(`y:${r + t}:${j - s}`);
          row[idx] += baseCoeff * sign * binomBig(s, t) * cols[idx].weight;
        }
      }
    }
    basis.push(row);
  }

  let logDetBits = 0;
  for (let i = 0; i < w; i++) logDetBits += bitLen(basis[i][i]);
  return {
    ok: true,
    basis,
    cols,
    w,
    m,
    yShiftCount: yShifts.length,
    cSlope,
    avgDiagBits: Number((logDetBits / w).toFixed(1)),
    emBits: bitLen(ePows[m]),
  };
}

function reducedRowToBivariatePoly(vec, cols) {
  const w = cols.length;
  const termMap = new Map();
  for (let c = 0; c < w; c++) {
    const vc = vec[c];
    if (vc === 0n) continue;
    const wt = cols[c].weight;
    if (vc % wt !== 0n) return null;
    const coeff = vc / wt;
    const { type, a: kU, b: deg2 } = cols[c];
    // Expand u^kU = (1 + x*y)^kU
    for (let t = 0; t <= kU; t++) {
      const term = coeff * binomBig(kU, t);
      const xd = type === "x" ? t + deg2 : t;
      const yd = type === "x" ? t : t + deg2;
      const key = `${xd},${yd}`;
      termMap.set(key, (termMap.get(key) || 0n) + term);
    }
  }

  let maxY = -1;
  let minX = Infinity;
  let minY = Infinity;
  let content = 0n;
  for (const [key, val] of termMap) {
    if (val === 0n) continue;
    const comma = key.indexOf(",");
    const xd = Number(key.slice(0, comma));
    const yd = Number(key.slice(comma + 1));
    if (yd > maxY) maxY = yd;
    if (xd < minX) minX = xd;
    if (yd < minY) minY = yd;
    const av = val < 0n ? -val : val;
    content = content === 0n ? av : bigGcd(content, av);
  }
  if (maxY < 0) return null;

  const polyY = Array.from({ length: maxY - minY + 1 }, () => []);
  for (const [key, val] of termMap) {
    if (val === 0n) continue;
    const comma = key.indexOf(",");
    const xd = Number(key.slice(0, comma));
    const yd = Number(key.slice(comma + 1));
    const arr = polyY[yd - minY];
    const rx = xd - minX;
    while (arr.length <= rx) arr.push(0n);
    arr[rx] += val / content;
  }
  const trimmed = polyY.map(zPolyTrim);
  while (trimmed.length && !trimmed[trimmed.length - 1].length) trimmed.pop();
  if (!trimmed.length) return null;
  // Skip trivial constant polynomials (e.g. e^m * 1)
  if (trimmed.length === 1 && trimmed[0].length <= 1) return null;
  return { polyY: trimmed, strippedYFactor: minY > 0, degY: trimmed.length - 1 };
}

function evalBivarAtX(polyY, x0) {
  const gy = polyY.map((px) => zPolyEval(px, x0));
  return zPolyTrim(gy);
}

function verifyBonehDurfeeCandidate(n, e, s0, x0, y0) {
  const sumPQ = 2n * s0 - y0;
  if (sumPQ <= 2n || (sumPQ & 1n) !== 0n) return null;
  const disc = sumPQ * sumPQ - 4n * n;
  if (disc < 0n) return null;
  const sq = isqrt(disc);
  if (sq * sq !== disc) return null;
  const p = (sumPQ + sq) >> 1n;
  const q = (sumPQ - sq) >> 1n;
  if (p <= 1n || q <= 1n || p * q !== n) return null;
  const phi = (p - 1n) * (q - 1n);
  const invRes = tryModInv(e, phi);
  if (!invRes.ok) return null;
  const d = invRes.inv;
  if ((e * d) % phi !== 1n) return null;
  const k = (e * d - 1n) / phi;
  return { p, q, phi, d, k, x0, y0 };
}

/**
 * True Bivariate Boneh-Durfee (1999) / Herrmann-May (2010) Low Private Exponent Solver.
 * Recovers exact (p, q, d) for RSA keys with d < N^0.292 (genuinely beating Wiener's N^0.25).
 *
 * @param {bigint} n RSA modulus N = p*q
 * @param {bigint} e RSA public exponent e
 * @param {{ delta?: number, m?: number, maxDim?: number, maxMs?: number, exactResultant?: boolean, signal?: AbortSignal }} [opts]
 */
export function bonehDurfeeAttackCore(n, e, opts = {}) {
  const t0 = nowMs();
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 10000;
  const checkAbort = makeAbortChecker(opts, t0, maxMs);
  const maxDim = Math.max(10, Math.min(56, Math.floor(Number(opts.maxDim || 36))));
  const forceExactRes = opts.exactResultant === true;

  if (n <= 3n || (n & 1n) === 0n) {
    return { ok: false, code: "BD_INVALID_N", reason: "RSA modulus n must be an odd integer > 3", elapsedMs: 0 };
  }
  if (e <= 1n || (e & 1n) === 0n) {
    return { ok: false, code: "BD_INVALID_E", reason: "RSA public exponent e must be an odd integer >= 3", elapsedMs: 0 };
  }
  const gNE = bigGcd(n, e);
  if (gNE > 1n && gNE < n) {
    const p = gNE;
    const q = n / gNE;
    return { ok: false, code: "BD_NON_COPRIME", reason: `gcd(n, e) = ${gNE} reveals a factor directly, invalid RSA exponent`, elapsedMs: 0 };
  }

  const nBits = bitLen(n);
  const eBits = bitLen(e);
  const alpha = eBits / nBits;
  // Since e*d = 1 + k*phi(N) > N/2, d > N/(2e) => delta > 1 - alpha
  const impliedMinDelta = Math.max(0, 1 - (eBits + 1) / nBits);
  if (impliedMinDelta >= 0.30) {
    return {
      ok: false,
      code: "BD_E_TOO_SMALL",
      nBits,
      eBits,
      alpha: Number(alpha.toFixed(4)),
      impliedMinDelta: Number(impliedMinDelta.toFixed(4)),
      reason: `Public exponent e (${eBits} bits, N^${alpha.toFixed(3)}) is too small: e*d > phi(N) implies d > N^${impliedMinDelta.toFixed(3)} > N^0.292.`,
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  }

  const rawDelta = Number(opts.delta);
  const userDelta = Number.isFinite(rawDelta) && rawDelta > 0.05 && rawDelta < 0.295 ? rawDelta : null;
  const rawM = Math.floor(Number(opts.m || 0));
  const userM = Number.isFinite(rawM) && rawM >= 2 && rawM <= 8 ? rawM : 0;

  const s0 = isqrt(n);
  const A = n + 1n - 2n * s0;

  // Deterministic progressive schedule of (m, delta, yDiv)
  const schedule = [];
  if (userM > 0) {
    const dTarget = userDelta ?? 0.275;
    schedule.push({ m: userM, delta: dTarget, yDiv: 2n });
    if (dTarget <= 0.275) schedule.push({ m: userM, delta: dTarget, yDiv: 1n });
  } else if (userDelta !== null) {
    const startM = userDelta <= 0.255 ? 3 : userDelta <= 0.268 ? 4 : 5;
    for (let m = startM; m <= 7; m++) schedule.push({ m, delta: userDelta, yDiv: 2n });
  } else {
    schedule.push({ m: 3, delta: 0.255, yDiv: 2n });
    schedule.push({ m: 4, delta: 0.266, yDiv: 2n });
    schedule.push({ m: 5, delta: 0.275, yDiv: 2n });
    schedule.push({ m: 6, delta: 0.281, yDiv: 2n });
    schedule.push({ m: 7, delta: 0.285, yDiv: 2n });
  }

  const triedPasses = [];
  let aborted = false;

  for (const step of schedule) {
    if (checkAbort()) {
      aborted = true;
      break;
    }
    const xBits = Math.max(4, Math.ceil(eBits - nBits + step.delta * nBits) + 1);
    const X = 1n << BigInt(xBits);
    const Y = (s0 / step.yDiv) + 1n;

    const lat = buildHerrmannMayLattice(e, A, X, Y, step.m, maxDim);
    if (!lat.ok) {
      triedPasses.push({ m: step.m, delta: step.delta, skipped: lat.reason });
      continue;
    }

    const remMs = Math.max(300, maxMs - (nowMs() - t0));
    const lllRes = fastBigFloatLLL(lat.basis, { maxMs: remMs, deltaNum: 3n, deltaDen: 4n, shouldStop: checkAbort });
    triedPasses.push({
      m: step.m,
      delta: step.delta,
      dim: lat.w,
      yShifts: lat.yShiftCount,
      lllMs: lllRes.elapsedMs,
      lllFinished: lllRes.finished,
    });
    if (lllRes.aborted) {
      aborted = true;
      break;
    }

    // Extract candidate non-constant bivariate polynomials from shortest reduced vectors
    const candidates = [];
    const maxRows = Math.min(8, lllRes.basis.length);
    for (let r = 0; r < maxRows; r++) {
      const parsed = reducedRowToBivariatePoly(lllRes.basis[r], lat.cols);
      if (parsed) candidates.push({ rowIndex: r, ...parsed });
    }

    // First check any purely univariate polynomial in x (degY === 0)
    for (const c of candidates) {
      if (c.degY === 0) {
        const xRoots = findSmallIntegerRootsExtended(c.polyY[0], X, { signed: false });
        for (const x0 of xRoots) {
          if (x0 <= 0n) continue;
          // Try solving y0 from any bivariate candidate
          for (const c2 of candidates) {
            if (c2.degY === 0) continue;
            const gy = evalBivarAtX(c2.polyY, x0);
            const yRoots = findSmallIntegerRootsExtended(gy, Y, { signed: true });
            if (c2.strippedYFactor && !yRoots.includes(0n)) yRoots.push(0n);
            for (const y0 of yRoots) {
              const hit = verifyBonehDurfeeCandidate(n, e, s0, x0, y0);
              if (hit) {
                return {
                  ok: true,
                  ...hit,
                  nBits,
                  eBits,
                  dBits: bitLen(hit.d),
                  actualDelta: Number((bitLen(hit.d) / nBits).toFixed(4)),
                  m: step.m,
                  dim: lat.w,
                  yShifts: lat.yShiftCount,
                  resultantMode: "univariate-direct",
                  resultantDeg: c.polyY[0].length - 1,
                  lllMs: lllRes.elapsedMs,
                  resultantMs: 0,
                  triedPasses,
                  elapsedMs: Number((nowMs() - t0).toFixed(2)),
                };
              }
            }
          }
        }
      }
    }

    // Compute Sylvester Resultant Res_y(g_a, g_b) for pairs of algebraically independent bivariate polys
    const bivar = candidates.filter((c) => c.degY >= 1);
    const maxPairs = 6;
    let pairsChecked = 0;

    for (let i = 0; i < bivar.length && pairsChecked < maxPairs; i++) {
      for (let j = i + 1; j < bivar.length && pairsChecked < maxPairs; j++) {
        if (checkAbort()) {
          aborted = true;
          break;
        }
        pairsChecked++;
        const gA = bivar[i];
        const gB = bivar[j];
        const sylDim = gA.degY + gB.degY;
        const useExactZ = forceExactRes || (sylDim <= 14 && nBits <= 640);

        const tRes = nowMs();
        let xRoots = [];
        let resDeg = -1;
        let resMode = useExactZ ? "exact-Z[x]" : "modular-Fp[x]";

        if (useExactZ) {
          const Rz = sylvesterResultantZ(gA.polyY, gB.polyY, { checkAbort });
          if (Rz === null) {
            aborted = true;
            break;
          }
          if (Rz.length >= 2) {
            resDeg = Rz.length - 1;
            xRoots = findSmallIntegerRootsExtended(Rz, X, { signed: false });
          }
        } else {
          const P = selectRootPrime(bitLen(X) + 2);
          const Rmod = sylvesterResultantModP(gA.polyY, gB.polyY, P, { checkAbort });
          if (Rmod === null) {
            aborted = true;
            break;
          }
          if (Rmod.length >= 2) {
            resDeg = Rmod.length - 1;
            const modRoots = polyRootsModPrime(Rmod, P);
            const halfP = P >> 1n;
            for (const r of modRoots) {
              const cand = r > halfP ? r - P : r;
              if (cand > 0n && cand <= X) xRoots.push(cand);
            }
          }
        }
        const resMs = Number((nowMs() - tRes).toFixed(2));
        if (!xRoots.length) continue;

        for (const x0 of xRoots) {
          if (x0 <= 0n) continue;
          const gyA = evalBivarAtX(gA.polyY, x0);
          const gyB = evalBivarAtX(gB.polyY, x0);
          const yRoots = [];
          if (gyA.length >= 2) {
            for (const yr of findSmallIntegerRootsExtended(gyA, Y, { signed: true })) {
              if (!yRoots.includes(yr)) yRoots.push(yr);
            }
          }
          if (!yRoots.length && gyB.length >= 2) {
            for (const yr of findSmallIntegerRootsExtended(gyB, Y, { signed: true })) {
              if (!yRoots.includes(yr)) yRoots.push(yr);
            }
          }
          if ((gA.strippedYFactor || gB.strippedYFactor) && !yRoots.includes(0n)) {
            yRoots.push(0n);
          }

          for (const y0 of yRoots) {
            const hit = verifyBonehDurfeeCandidate(n, e, s0, x0, y0);
            if (hit) {
              return {
                ok: true,
                ...hit,
                nBits,
                eBits,
                dBits: bitLen(hit.d),
                actualDelta: Number((bitLen(hit.d) / nBits).toFixed(4)),
                m: step.m,
                dim: lat.w,
                yShifts: lat.yShiftCount,
                pairRows: [gA.rowIndex, gB.rowIndex],
                resultantMode: resMode,
                resultantDeg: resDeg,
                lllMs: lllRes.elapsedMs,
                resultantMs: resMs,
                triedPasses,
                elapsedMs: Number((nowMs() - t0).toFixed(2)),
              };
            }
          }
        }
      }
      if (aborted) break;
    }
  }

  return {
    ok: false,
    code: aborted ? "BD_BUDGET_EXCEEDED" : "BD_NOT_FOUND",
    nBits,
    eBits,
    alpha: Number(alpha.toFixed(4)),
    triedPasses,
    reason: aborted
      ? `Reached time budget (${maxMs} ms) before recovering small root; try raising maxMs or specifying delta/m`
      : "No small root (k, -(p+q)) found within the Boneh-Durfee lattice bounds (d may exceed N^0.292 or require higher m/maxDim)",
    elapsedMs: Number((nowMs() - t0).toFixed(2)),
  };
}

// ============================================================
// 2. RSA Partial Key Exposure (Boneh-Durfee-Frankel 1998)
//    Mode A: LSB of d known (d0 = d mod 2^t, small e)
//    Mode B: MSB of d known (top bits of d, small e)
// ============================================================

/**
 * Fast quadratic Newton 2-adic modular inverse: given odd a and bit-length m >= 1,
 * returns a^-1 mod 2^m in O(log m) multiplications.
 */
function invMod2Pow(a, m) {
  let inv = 1n;
  let bits = 1;
  while (bits < m) {
    bits = Math.min(m, bits * 2);
    const mask = (1n << BigInt(bits)) - 1n;
    inv = (inv * (2n - (a & mask) * inv)) & mask;
  }
  return inv;
}

/**
 * Fast quadratic Newton 2-adic square root Hensel lift: given odd u === 1 (mod 8) and m >= 3,
 * returns z in [1, 2^m) such that z^2 === u (mod 2^m) in O(log m) multiplications.
 */
function henselSqrtMod2Pow(u, m) {
  if (m <= 2) return 1n;
  // Lift y = u^(-1/2) mod 2^b via y_{k+1} = y_k * ((3 - u * y_k^2) >> 1) mod 2^(2b-2)
  let y = 1n;
  let b = 3;
  while (b < m) {
    const nextB = Math.min(m, 2 * b - 2);
    const stepMask = (1n << BigInt(nextB + 1)) - 1n;
    const uStep = u & stepMask;
    const t = ((3n - ((uStep * ((y * y) & stepMask)) & stepMask)) & stepMask) >> 1n;
    const outMask = (1n << BigInt(nextB)) - 1n;
    y = (y * t) & outMask;
    b = nextB;
  }
  const mask = (1n << BigInt(m)) - 1n;
  return ((u & mask) * y) & mask;
}

/**
 * Extract exact lower L bits of prime factors (p, q) from candidate k and d0 = d mod 2^t.
 * Uses exact 2-adic divisibility filter + quadratic Hensel square-root lift on (p-q)^2 = s0^2 - 4N mod 2^(t'+2).
 */
function henselLiftPQFromK(n, e, d0, t, k) {
  const edMinus1 = e * d0 - 1n;
  const v = trailingZeros(k);
  // 4 | phi(N) and 2^v | k => 2^(v+2) | (e*d0 - 1) whenever t >= v + 2
  const reqZeros = Math.min(t, v + 2);
  if (reqZeros > 0 && (edMinus1 & ((1n << BigInt(reqZeros)) - 1n)) !== 0n) {
    return null;
  }
  const tPrime = t - v;
  if (tPrime < 4) return null;

  const kOdd = k >> BigInt(v);
  const rhsFull = edMinus1 >> BigInt(v);

  // Fast 16-bit pre-filter before full-width 2-adic inversion & square root
  const preBits = Math.min(tPrime, 16);
  const preMask = (1n << BigInt(preBits)) - 1n;
  const invPre = invMod2Pow(kOdd & preMask, preBits);
  const sPre = ((n + 1n) - invPre * (rhsFull & preMask)) & preMask;
  if ((sPre & 1n) !== 0n) return null;
  const preDiscBits = preBits + 2;
  const preDiscMask = (1n << BigInt(preDiscBits)) - 1n;
  const preDelta = (sPre * sPre - 4n * (n & preDiscMask)) & preDiscMask;
  if (preDelta !== 0n) {
    const pw = trailingZeros(preDelta);
    if ((pw & 1) !== 0) return null;
    const pm = preDiscBits - pw;
    const pu = preDelta >> BigInt(pw);
    if (pm >= 3 && (pu & 7n) !== 1n) return null;
    if (pm === 2 && (pu & 3n) !== 1n) return null;
  }

  const modMask = (1n << BigInt(tPrime)) - 1n;
  const invK = invMod2Pow(kOdd & modMask, tPrime);
  const rhs = rhsFull & modMask;
  const s0 = ((n + 1n) - invK * rhs) & modMask;
  if ((s0 & 1n) !== 0n) return null; // p + q must be even

  // Since s0 is even, s^2 === s0^2 (mod 2^(t'+2))
  const discBits = tPrime + 2;
  const discMask = (1n << BigInt(discBits)) - 1n;
  const delta = (s0 * s0 - 4n * (n & discMask)) & discMask;

  if (delta === 0n) {
    // 2^(t'+2) | (p-q)^2 => p === q === s0/2 (mod 2^floor((t'+1)/2))
    const L = Math.floor((tPrime + 1) / 2);
    const modL = 1n << BigInt(L);
    const p0 = (s0 >> 1n) & (modL - 1n);
    return (p0 & 1n) === 1n ? { L, roots: [p0], s0, tPrime, v } : null;
  }

  const w = trailingZeros(delta);
  if ((w & 1) !== 0) return null; // 2-adic valuation of a square must be even
  const m = discBits - w;
  const u = delta >> BigInt(w);
  if (m >= 3 && (u & 7n) !== 1n) return null;
  if (m === 2 && (u & 3n) !== 1n) return null;

  const z = henselSqrtMod2Pow(u, m);
  const dp = z << BigInt(w >> 1);
  // p = (s0 +/- dp) / 2 is uniquely determined modulo 2^L where L = t' - w/2
  const L = tPrime - (w >> 1);
  if (L < 2) return null;
  const modL = 1n << BigInt(L);
  const halfModMask = (1n << BigInt(L + 1)) - 1n;
  const p0 = (((s0 + dp) & halfModMask) >> 1n) & (modL - 1n);
  const q0 = (((s0 - dp) & halfModMask) >> 1n) & (modL - 1n);
  const roots = [];
  if ((p0 & 1n) === 1n) roots.push(p0);
  if ((q0 & 1n) === 1n && q0 !== p0) roots.push(q0);
  if (!roots.length) return null;
  return { L, roots, s0, tPrime, v, w };
}

function finalizeFactorRecovery(n, e, p, q, extra) {
  const pBig = p >= q ? p : q;
  const qBig = p >= q ? q : p;
  if (pBig <= 1n || qBig <= 1n || pBig * qBig !== n) return null;
  const phi = (pBig - 1n) * (qBig - 1n);
  const invRes = tryModInv(e, phi);
  if (!invRes.ok) return null;
  const d = invRes.inv;
  if ((e * d) % phi !== 1n) return null;
  const k = (e * d - 1n) / phi;
  return { ok: true, p: pBig, q: qBig, phi, d, k, ...extra };
}

/**
 * Boneh-Durfee-Frankel (1998) Partial Key Exposure — LSB of d known (d0 = d mod 2^t, small e).
 * 1) Direct Hensel lifting recovers p, q immediately whenever t >= ceil(nBits/2) (even for e=65537).
 * 2) For nBits/4 <= t < nBits/2 (small e), combines Hensel-lifted p0 = p mod 2^L with
 *    Coppersmith univariate known-LSB factorization to recover full p, q, d.
 */
export function partialKeyExposureLsbCore(n, e, dLow, opts = {}) {
  const t0 = nowMs();
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 10000;
  const checkAbort = makeAbortChecker(opts, t0, maxMs);
  const dimCap = Math.max(8, Math.min(36, Math.floor(Number(opts.dimCap || 22))));

  if (n <= 3n || (n & 1n) === 0n) {
    return { ok: false, code: "PKE_INVALID_N", reason: "RSA modulus n must be an odd integer > 3", elapsedMs: 0 };
  }
  if (e < 3n || (e & 1n) === 0n) {
    return { ok: false, code: "PKE_INVALID_E", reason: "RSA public exponent e must be an odd integer >= 3", elapsedMs: 0 };
  }
  if (dLow < 0n) {
    return { ok: false, code: "PKE_INVALID_DLOW", reason: "Leaked LSB value dLow must be non-negative", elapsedMs: 0 };
  }
  if ((dLow & 1n) === 0n) {
    return { ok: false, code: "PKE_EVEN_D", reason: "RSA private exponent d must be odd (LSB of dLow is 0)", elapsedMs: 0 };
  }

  const nBits = bitLen(n);
  const pBits = Math.ceil(nBits / 2);
  const rawT = Math.floor(Number(opts.dLowBits || 0));
  const t = rawT > 0 ? rawT : Math.max(bitLen(dLow), 1);
  const d0 = dLow & ((1n << BigInt(t)) - 1n);

  const MAX_E_ENUM = 262144n;
  if (e > MAX_E_ENUM) {
    return {
      ok: false,
      code: "PKE_E_TOO_LARGE",
      nBits,
      t,
      reason: `Public exponent e=${e} exceeds small-e enumeration cap (${MAX_E_ENUM}) for LSB partial key exposure`,
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  }

  const survivingForCoppersmith = [];
  let kTested = 0;
  let kPassedFilter = 0;

  // Pass 1: fast 2-adic Hensel lift & direct divisibility test across all k in [1, e-1]
  for (let k = 1n; k < e; k++) {
    kTested++;
    if ((kTested & 511) === 0 && checkAbort()) {
      return {
        ok: false,
        code: "PKE_BUDGET_EXCEEDED",
        nBits,
        t,
        kTested,
        kPassedFilter,
        reason: `Time budget (${maxMs} ms) reached during k enumeration`,
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
      };
    }

    const lifted = henselLiftPQFromK(n, e, d0, t, k);
    if (!lifted) continue;
    kPassedFilter++;

    const { L, roots } = lifted;
    const modL = 1n << BigInt(L);
    for (const r of roots) {
      if (r > 1n && r < n && n % r === 0n) {
        const res = finalizeFactorRecovery(n, e, r, n / r, {
          mode: "lsb",
          method: "hensel-direct",
          knownBits: t,
          liftedBits: L,
          kTested,
          kPassedFilter,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
        });
        if (res && (res.d & ((1n << BigInt(t)) - 1n)) === d0) return res;
      }
      // Also check top bit flip when L = pBits - 1 or pBits
      if (L >= pBits - 2 && L <= pBits + 1) {
        for (let hi = 1n; hi <= 3n; hi++) {
          const cand = r + hi * modL;
          if (cand > 1n && cand < n && n % cand === 0n) {
            const res = finalizeFactorRecovery(n, e, cand, n / cand, {
              mode: "lsb",
              method: "hensel-direct",
              knownBits: t,
              liftedBits: L,
              kTested,
              kPassedFilter,
              elapsedMs: Number((nowMs() - t0).toFixed(2)),
            });
            if (res && (res.d & ((1n << BigInt(t)) - 1n)) === d0) return res;
          }
        }
      }
    }

    // Collect candidates eligible for Coppersmith known-LSB factorization (L >= ~0.24*nBits)
    if (L < pBits && L >= Math.floor(nBits * 0.24) && survivingForCoppersmith.length < 256) {
      survivingForCoppersmith.push({ k, L, roots });
    }
  }

  // Pass 2: Coppersmith known-LSB factorization on surviving candidates (BDF 1998 bound: t >= nBits/4)
  // Sweep pickIdx=0 across all surviving k first so a wrong k never starves the true k
  let coppersmithTrials = 0;
  for (let pickIdx = 0; pickIdx < 2; pickIdx++) {
    for (const item of survivingForCoppersmith) {
      if (checkAbort()) {
        return {
          ok: false,
          code: "PKE_BUDGET_EXCEEDED",
          nBits,
          t,
          kTested,
          kPassedFilter,
          coppersmithTrials,
          reason: `Time budget (${maxMs} ms) reached after ${coppersmithTrials} Coppersmith trials`,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
        };
      }
      const { L, roots } = item;
      const M = 1n << BigInt(L);
      const unknownPBits = Math.max(1, pBits - L);
      const X = (1n << BigInt(unknownPBits)) + 4n;
      const p0 = roots[pickIdx % roots.length];
      coppersmithTrials++;
      const remMs = Math.max(250, maxMs - (nowMs() - t0));
      const cp = coppersmithFactorKnownMod(n, p0, M, X, {
        beta: pickIdx === 0 ? 0.495 : 0.499,
        dimCap: Math.max(dimCap, 24),
        maxPicks: 1,
        maxMs: Math.min(remMs, 3500),
        checkAbort,
      });
      if (cp.ok) {
        const res = finalizeFactorRecovery(n, e, cp.p, cp.q, {
          mode: "lsb",
          method: "hensel+coppersmith",
          knownBits: t,
          liftedBits: L,
          kTested,
          kPassedFilter,
          coppersmithTrials,
          latticeDim: cp.w,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
        });
        if (res && (res.d & ((1n << BigInt(t)) - 1n)) === d0) return res;
      }
    }
  }

  return {
    ok: false,
    code: "PKE_LSB_NOT_FOUND",
    nBits,
    t,
    kTested,
    kPassedFilter,
    coppersmithTrials,
    reason: t < Math.floor(nBits * 0.25)
      ? `Only ${t} LSBs of d provided (< nBits/4 = ${Math.ceil(nBits / 4)}), below the Boneh-Durfee-Frankel bound`
      : `No matching factor recovered across k in [1, ${e - 1n}] (check dLow, dLowBits, n, e; for t < nBits/2 very large e may exceed budget)`,
    elapsedMs: Number((nowMs() - t0).toFixed(2)),
  };
}

/**
 * Boneh-Durfee-Frankel (1998) Partial Key Exposure — MSB of d known (small e).
 * Recovers exact k directly from dTilde, computes sTilde = N + 1 - floor((e*dTilde - 1)/k),
 * uses s === N + 1 + k^-1 (mod e) fast scan for small error and Coppersmith near-p
 * factorization down toward ~0.75 * nBits known MSBs of d.
 */
export function partialKeyExposureMsbCore(n, e, dHighRaw, opts = {}) {
  const t0 = nowMs();
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 10000;
  const checkAbort = makeAbortChecker(opts, t0, maxMs);
  const dimCap = Math.max(8, Math.min(36, Math.floor(Number(opts.dimCap || 22))));

  if (n <= 3n || (n & 1n) === 0n) {
    return { ok: false, code: "PKE_INVALID_N", reason: "RSA modulus n must be an odd integer > 3", elapsedMs: 0 };
  }
  if (e < 3n || (e & 1n) === 0n) {
    return { ok: false, code: "PKE_INVALID_E", reason: "RSA public exponent e must be an odd integer >= 3", elapsedMs: 0 };
  }
  if (dHighRaw <= 0n) {
    return { ok: false, code: "PKE_INVALID_DHIGH", reason: "Leaked MSB value dHigh must be a positive integer", elapsedMs: 0 };
  }

  const nBits = bitLen(n);
  const dhBits = bitLen(dHighRaw);
  const tz = trailingZeros(dHighRaw);
  const rawU = Math.floor(Number(opts.unknownBits || 0));

  // Build candidate alignments (dBase, uBits) supporting both aligned dTilde and right-shifted dHigh
  const alignments = [];
  if (rawU > 0) {
    const looksShifted = dhBits + rawU <= nBits + 2 && tz < rawU;
    if (looksShifted) {
      alignments.push({ dBase: dHighRaw << BigInt(rawU), uBits: rawU, tag: `dHigh << ${rawU}` });
      if (dhBits >= nBits - 8) alignments.push({ dBase: dHighRaw, uBits: rawU, tag: "dHigh (aligned)" });
    } else {
      alignments.push({ dBase: dHighRaw, uBits: rawU, tag: "dHigh (aligned)" });
      if (dhBits + rawU <= nBits + 2) {
        alignments.push({ dBase: dHighRaw << BigInt(rawU), uBits: rawU, tag: `dHigh << ${rawU}` });
      }
    }
  } else if (tz >= 8 && dhBits >= nBits - 16) {
    alignments.push({ dBase: dHighRaw, uBits: tz, tag: `dHigh (aligned, ${tz} trailing 0s)` });
  } else if (dhBits < nBits - 4) {
    const uBase = nBits - dhBits;
    for (const du of [0, -1, -2, 1, -3, -4]) {
      const u = uBase + du;
      if (u > 0 && u < nBits) {
        alignments.push({ dBase: dHighRaw << BigInt(u), uBits: u, tag: `dHigh << ${u}` });
      }
    }
  } else {
    const uEst = Math.max(1, Math.floor(nBits * 0.24));
    alignments.push({ dBase: dHighRaw, uBits: uEst, tag: `dHigh (aligned, est u=${uEst})` });
  }

  const sqrtN = isqrt(n);
  const twoSqrtN = 2n * sqrtN;
  const maxReasonableS = 4n * sqrtN; // covers unbalanced primes up to p/q ~ 14
  let recoveredKOnly = null;

  for (const align of alignments) {
    if (checkAbort()) break;
    const { dBase, uBits, tag } = align;
    if (dBase >= n) continue;

    const halfErr = uBits >= 1 ? (1n << BigInt(uBits - 1)) : 0n;
    const fullErr = 1n << BigInt(uBits);
    const dMid = dBase + halfErr;

    // k = (e*d - 1) / (N - (p+q) + 1); compute bounds for k
    const kLow = divFloor(e * dBase, n) - 1n;
    const kHigh = divCeil(e * (dBase + fullErr), n - maxReasonableS) + 2n;
    const kMin = kLow < 1n ? 1n : kLow;
    const kMax = kHigh >= e ? e - 1n : kHigh;
    if (kMax < kMin) continue;

    const kSpan = kMax - kMin + 1n;
    const kCap = 2000n;
    if (kSpan > kCap) continue;

    // Filter k by exact range check on sTilde(k) = N + 1 - floor((e*dMid - 1)/k)
    const kCandidates = [];
    for (let k = kMin; k <= kMax; k++) {
      const sTilde = n + 1n - (e * dMid - 1n) / k;
      const deltaS = divCeil(e * halfErr, k) + 4n;
      if (sTilde + deltaS >= twoSqrtN && sTilde - deltaS <= maxReasonableS) {
        kCandidates.push({ k, sTilde, deltaS });
      }
    }

    for (const { k, sTilde, deltaS } of kCandidates) {
      if (checkAbort()) break;
      const dTopHalf = (k * (n + 1n) + 1n) / e;
      if (!recoveredKOnly) {
        recoveredKOnly = { k, dTopHalf, uBits, tag, sTilde, deltaS };
      }

      // Free congruence modulo e: k*(N + 1 - s) + 1 === 0 (mod e) => s === N + 1 + k^-1 (mod e)
      const invKModE = tryModInv(k, e);
      const stepMod = invKModE.ok ? (2n * e) : 2n;
      let targetMod = 0n;
      if (invKModE.ok) {
        const sModE = modNorm(n + 1n + invKModE.inv, e);
        // Combine s === sModE (mod e) and s === 0 (mod 2) via CRT (e is odd)
        targetMod = (sModE & 1n) === 0n ? sModE : sModE + e;
      }

      // Stage 1: Direct scan of s === targetMod (mod 2e) when error interval is small
      const scanSteps = (2n * deltaS) / stepMod;
      if (scanSteps <= 50000n) {
        let sLo = sTilde - deltaS;
        if (sLo < twoSqrtN) sLo = twoSqrtN;
        const rem = modNorm(sLo - targetMod, stepMod);
        let sCand = rem === 0n ? sLo : sLo + (stepMod - rem);
        const sHi = sTilde + deltaS;
        let iters = 0;
        while (sCand <= sHi && iters++ < 60000) {
          const disc = sCand * sCand - 4n * n;
          if (disc >= 0n) {
            const sq = isqrt(disc);
            if (sq * sq === disc && ((sCand + sq) & 1n) === 0n) {
              const p = (sCand + sq) >> 1n;
              const q = (sCand - sq) >> 1n;
              const res = finalizeFactorRecovery(n, e, p, q, {
                mode: "msb",
                method: "k-recovery+direct-s-scan",
                alignment: tag,
                unknownBits: uBits,
                knownBits: Math.max(0, nBits - uBits),
                recoveredK: k,
                elapsedMs: Number((nowMs() - t0).toFixed(2)),
              });
              if (res) return res;
            }
          }
          sCand += stepMod;
        }
      }

      // Stage 2: Coppersmith near-p factorization when deltaS < N^0.25
      if (bitLen(deltaS) < Math.floor(nBits * 0.255)) {
        // Use sEst >= 2*sqrt(N) so discriminant is non-negative
        const sEst = sTilde >= twoSqrtN ? sTilde : twoSqrtN + deltaS;
        const discEst = sEst * sEst - 4n * n;
        if (discEst >= 0n) {
          const sqEst = isqrt(discEst);
          const pApprox = (sEst + sqEst) >> 1n;
          const qApprox = (sEst - sqEst) >> 1n;
          const gap = pApprox > qApprox ? (pApprox - qApprox) : 1n;
          // |dp/ds| = p / (p - q); apply 1.25x margin without inflating bit-length unnecessarily
          let X = divCeil(5n * pApprox * deltaS, 4n * gap) + 16n;
          const maxCoppersmithX = 1n << BigInt(Math.floor(nBits * 0.244));
          if (X > maxCoppersmithX) X = maxCoppersmithX;

          const remMs = Math.max(250, maxMs - (nowMs() - t0));
          const cp = coppersmithFactorNearP(n, pApprox, X, {
            beta: 0.499,
            dimCap: Math.max(dimCap, 24),
            maxPicks: 2,
            maxMs: remMs,
            checkAbort,
          });
          if (cp.ok) {
            const res = finalizeFactorRecovery(n, e, cp.p, cp.q, {
              mode: "msb",
              method: "k-recovery+coppersmith-near-p",
              alignment: tag,
              unknownBits: uBits,
              knownBits: Math.max(0, nBits - uBits),
              recoveredK: k,
              latticeDim: cp.w,
              elapsedMs: Number((nowMs() - t0).toFixed(2)),
            });
            if (res) return res;
          }
        }
      }
    }
  }

  if (recoveredKOnly) {
    const knownBits = Math.max(0, nBits - recoveredKOnly.uBits);
    return {
      ok: false,
      partial: true,
      code: "PKE_MSB_K_ONLY",
      nBits,
      knownBits,
      unknownBits: recoveredKOnly.uBits,
      recoveredK: recoveredKOnly.k,
      dTopHalfApprox: recoveredKOnly.dTopHalf,
      reason: `Recovered exact k = ${recoveredKOnly.k} and top half of d, but unknownBits (${recoveredKOnly.uBits}) exceeds the ~nBits/4 (${Math.floor(nBits / 4)}) Coppersmith threshold required to factor N from MSBs alone`,
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  }

  return {
    ok: false,
    code: "PKE_MSB_NOT_FOUND",
    nBits,
    reason: "Could not recover consistent k or factor N from the supplied MSB approximation (verify dHigh, unknownBits, n, e)",
    elapsedMs: Number((nowMs() - t0).toFixed(2)),
  };
}

// ============================================================
// 3. ROCA Vulnerability Detector & Demo Factorer (CVE-2017-15361)
//    Nemec et al., ACM CCS 2017 (official crocs-muni/roca spec)
// ============================================================

const ROCA_GEN = 65537;

function generateFirstPrimes(count) {
  const primes = [];
  for (let cand = 2; primes.length < count; cand++) {
    let ok = true;
    for (let i = 0; i < primes.length && primes[i] * primes[i] <= cand; i++) {
      if (cand % primes[i] === 0) {
        ok = false;
        break;
      }
    }
    if (ok) primes.push(cand);
  }
  return primes;
}

// Precompute first 225 primes (2..1427), subgroup orders ord_p(65537), and exact dlog tables
const ROCA_PRIMES_225 = generateFirstPrimes(225);
const ROCA_PRIME_META = ROCA_PRIMES_225.map((p) => {
  const g = ROCA_GEN % p;
  const dlog = new Int16Array(p).fill(-1);
  let cur = 1;
  let ord = 0;
  do {
    dlog[cur] = ord;
    cur = (cur * g) % p;
    ord++;
  } while (cur !== 1 && ord <= p);
  return { p, pBig: BigInt(p), ord, ordBig: BigInt(ord), dlog, nonPrimitive: ord < p - 1 };
});

// Official Nemec et al. CCS 2017 primorial tiers (Table 1)
const ROCA_TIERS = [
  { id: "M39", label: "512-960 bit (M39 = 167#)", count: 39, maxPrime: 167, minBits: 512, maxBits: 960 },
  { id: "M71", label: "992-1952 bit / 1024-bit (M71 = 353#)", count: 71, maxPrime: 353, minBits: 992, maxBits: 1952 },
  { id: "M126", label: "1984-3936 bit / 2048-bit (M126 = 701#)", count: 126, maxPrime: 701, minBits: 1984, maxBits: 3936 },
  { id: "M225", label: "3968-4096 bit / 4096-bit (M225 = 1427#)", count: 225, maxPrime: 1427, minBits: 3968, maxBits: 4096 },
];

// Fast 17-prime marker subset <= 167 (every prime <= 167 where ord_p(65537) < p - 1)
const ROCA_MARKERS_17 = ROCA_PRIME_META.slice(0, 39).filter((m) => m.nonPrimitive);

/**
 * Generalized CRT merge: solves x === a1 (mod m1) and x === a2 (mod m2).
 * Returns { ok: true, r, mod } or { ok: false } if inconsistent modulo gcd(m1, m2).
 */
function mergeGeneralizedCrt(a1, m1, a2, m2) {
  const [g, s] = egcd(m1, m2);
  const diff = a2 - a1;
  if (diff % g !== 0n) return { ok: false };
  const m2DivG = m2 / g;
  const k = modNorm((diff / g) * s, m2DivG);
  const lcm = (m1 / g) * m2;
  return { ok: true, r: modNorm(a1 + m1 * k, lcm), mod: lcm };
}

/**
 * Compute exact ROCA primorial M_count = prod_{i=0}^{count-1} p_i and ord_{M_count}(65537).
 */
export function rocaPrimorialInfo(count) {
  const n = Math.max(1, Math.min(ROCA_PRIME_META.length, Math.floor(count)));
  let M = 1n;
  let ord = 1n;
  for (let i = 0; i < n; i++) {
    M *= ROCA_PRIME_META[i].pBig;
    const o = ROCA_PRIME_META[i].ordBig;
    ord = (ord / bigGcd(ord, o)) * o;
  }
  return { count: n, maxPrime: ROCA_PRIME_META[n - 1].p, M, Mbits: bitLen(M), ord, ordBits: bitLen(ord) };
}

/**
 * Official Nemec et al. CCS 2017 (CVE-2017-15361) ROCA Discrete-Log Fingerprinter.
 *
 * Stage 1: Fast 17-prime marker filter (non-primitive primes <= 167; rejects 1 - 4.5e-10).
 * Stage 2: Full 39-prime discrete-log + generalized CRT consistency check up to prime 167
 *          (exact FP rate = ord_{M39}(65537) / M39 ~ 2^-158, universal for 512/1024/2048/4096-bit).
 * Stage 3: Extended 225-prime tier check up to 1427# (classifies M39 / M71 / M126 / M225).
 * Also checks smooth toy sub-primorials for small educational demo moduli (< 512 bits).
 */
export function rocaDetectCore(n) {
  const t0 = nowMs();
  if (n <= 3n || (n & 1n) === 0n) {
    return {
      ok: false,
      vulnerable: false,
      code: "ROCA_INVALID_N",
      reason: "RSA modulus n must be an odd integer > 3",
      elapsedMs: 0,
    };
  }
  const nBits = bitLen(n);

  // Stage 1: Check 17 non-primitive marker primes <= 167
  let markers17Passed = 0;
  let firstFailedMarker = null;
  for (const meta of ROCA_MARKERS_17) {
    const r = Number(n % meta.pBig);
    if (r === 0 || meta.dlog[r] < 0) {
      firstFailedMarker = meta.p;
      break;
    }
    markers17Passed++;
  }

  // Stage 2: Full 39-prime discrete-log + CRT consistency check up to prime 167 (167# = M39)
  let cCur = 0n;
  let ordCur = 1n;
  let m39PassedCount = 0;
  let m39FailReason = null;
  let m39FailPrime = null;
  const passedPrimesMeta = [];

  for (let i = 0; i < 39; i++) {
    const meta = ROCA_PRIME_META[i];
    const r = Number(n % meta.pBig);
    if (r === 0) {
      m39FailPrime = meta.p;
      m39FailReason = `divisible by small prime ${meta.p}`;
      break;
    }
    const ci = meta.dlog[r];
    if (ci < 0) {
      m39FailPrime = meta.p;
      m39FailReason = `residue ${r} not in <65537> mod ${meta.p}`;
      break;
    }
    const merged = mergeGeneralizedCrt(cCur, ordCur, BigInt(ci), meta.ordBig);
    if (!merged.ok) {
      m39FailPrime = meta.p;
      m39FailReason = `discrete log c_${meta.p}=${ci} (mod ${meta.ord}) inconsistent with CRT exponent`;
      break;
    }
    cCur = merged.r;
    ordCur = merged.mod;
    m39PassedCount++;
    passedPrimesMeta.push(meta);
  }

  const universalM39Vulnerable = m39PassedCount === 39;
  const cM39 = universalM39Vulnerable ? cCur : null;
  const ordM39 = universalM39Vulnerable ? ordCur : null;

  // Stage 3: Extended tier check up to 225 primes (1427#) when universal M39 passes
  let maxConsecutivePrimes = m39PassedCount;
  let cMax = cCur;
  let ordMax = ordCur;
  if (universalM39Vulnerable) {
    for (let i = 39; i < 225; i++) {
      const meta = ROCA_PRIME_META[i];
      const r = Number(n % meta.pBig);
      if (r === 0) break;
      const ci = meta.dlog[r];
      if (ci < 0) break;
      const merged = mergeGeneralizedCrt(cMax, ordMax, BigInt(ci), meta.ordBig);
      if (!merged.ok) break;
      cMax = merged.r;
      ordMax = merged.mod;
      maxConsecutivePrimes++;
    }
  }

  let matchedTier = null;
  if (universalM39Vulnerable) {
    for (let i = ROCA_TIERS.length - 1; i >= 0; i--) {
      if (maxConsecutivePrimes >= ROCA_TIERS[i].count) {
        matchedTier = ROCA_TIERS[i];
        break;
      }
    }
  }

  // Also check if a small demo modulus (< 512-bit) matches a clean smooth ROCA sub-primorial tier
  let demoSubPrimorial = null;
  if (!universalM39Vulnerable && nBits < 512) {
    const smoothOrderTiers = [3240, 648, 216, 72, 24];
    for (const ordCap of smoothOrderTiers) {
      const tierPool = ROCA_PRIME_META.slice(0, 39).filter((m) => ordCap % m.ord === 0);
      let allMatch = true;
      let cSub = 0n;
      let ordSub = 1n;
      let Msub = 1n;
      for (const meta of tierPool) {
        const r = Number(n % meta.pBig);
        if (r === 0 || meta.dlog[r] < 0) {
          allMatch = false;
          break;
        }
        const merged = mergeGeneralizedCrt(cSub, ordSub, BigInt(meta.dlog[r]), meta.ordBig);
        if (!merged.ok) {
          allMatch = false;
          break;
        }
        cSub = merged.r;
        ordSub = merged.mod;
        Msub *= meta.pBig;
      }
      if (allMatch) {
        const subBits = bitLen(Msub);
        if (subBits - bitLen(ordSub) >= 20 && subBits > Math.floor(nBits * 0.252)) {
          demoSubPrimorial = {
            M: Msub,
            Mbits: subBits,
            ord: ordSub,
            c: cSub,
            primes: tierPool.map((m) => m.p),
          };
          break;
        }
      }
    }
  }

  const vulnerable = universalM39Vulnerable;
  const elapsedMs = Number((nowMs() - t0).toFixed(2));
  return {
    ok: true,
    vulnerable,
    demoSubPrimorialDetected: Boolean(demoSubPrimorial),
    nBits,
    markers17Passed,
    firstFailedMarker,
    m39PassedCount,
    m39FailPrime,
    m39FailReason,
    maxConsecutivePrimes,
    maxPrimeMatched: maxConsecutivePrimes > 0 ? ROCA_PRIME_META[maxConsecutivePrimes - 1].p : 0,
    matchedTier,
    cM39,
    ordM39,
    cMax: universalM39Vulnerable ? cMax : null,
    ordMax: universalM39Vulnerable ? ordMax : null,
    demoSubPrimorial,
    fpEstimate: universalM39Vulnerable
      ? `~2^-${Math.max(158, bitLen(rocaPrimorialInfo(maxConsecutivePrimes).M) - bitLen(ordMax))}`
      : null,
    elapsedMs,
  };
}

/**
 * Nemec et al. (CCS 2017) smooth sub-primorial M' | M selector:
 * Finds a divisor M' of the matched primorial with log2(M') >= targetBits while
 * minimizing ord_{M'}(65537).
 */
function selectOptimalRocaSubPrimorial(nBits, availablePrimeCount, customMetaList = null) {
  const pool = customMetaList || ROCA_PRIME_META.slice(0, availablePrimeCount);
  // Target M' bit length above nBits/4 so Coppersmith root bound X = 2*sqrt(N)/M' < N^0.25
  const targetBits = Math.max(24, Math.ceil(nBits * 0.258));

  // Search smooth order templates 2^a * 3^b * 5^c * 7^d * 11^e * 13^f (exact Nemec et al. method)
  const p2List = [2, 4, 8, 16];
  const p3List = [1, 3, 9, 27, 81];
  const p5List = [1, 5, 25];
  const p7List = [1, 7];
  const p11List = [1, 11];
  const p13List = [1, 13];

  let best = null;
  for (const a2 of p2List) {
    for (const a3 of p3List) {
      for (const a5 of p5List) {
        for (const a7 of p7List) {
          for (const a11 of p11List) {
            for (const a13 of p13List) {
              const L = a2 * a3 * a5 * a7 * a11 * a13;
              if (best && L > best.ordNum) continue;
              let M = 1n;
              const chosen = [];
              for (let i = 0; i < pool.length; i++) {
                if (L % pool[i].ord === 0) {
                  M *= pool[i].pBig;
                  chosen.push(pool[i]);
                }
              }
              const mBits = bitLen(M);
              if (mBits >= targetBits) {
                // Compute exact order of chosen subset
                let exactOrd = 1n;
                for (const m of chosen) exactOrd = (exactOrd / bigGcd(exactOrd, m.ordBig)) * m.ordBig;
                const ordNum = Number(exactOrd);
                if (!best || ordNum < best.ordNum || (ordNum === best.ordNum && mBits > best.Mbits)) {
                  best = { M, Mbits: mBits, ord: exactOrd, ordNum, primes: chosen };
                }
              }
            }
          }
        }
      }
    }
  }
  return best;
}

function computeDlogModSubPrimorial(n, primeMetaList) {
  let c = 0n;
  let ord = 1n;
  for (const meta of primeMetaList) {
    const r = Number(n % meta.pBig);
    if (r === 0) return null;
    const ci = meta.dlog[r];
    if (ci < 0) return null;
    const merged = mergeGeneralizedCrt(c, ord, BigInt(ci), meta.ordBig);
    if (!merged.ok) return null;
    c = merged.r;
    ord = merged.mod;
  }
  return { c, ord };
}

/**
 * Budgeted ROCA Coppersmith Demonstration Factorer (Nemec et al. CCS 2017 Section 4).
 *
 * - For small/toy ROCA moduli (up to ~216-bit with smooth M' order <= 648): performs
 *   100% blind zero-hint Coppersmith factorization across the entire halved subgroup.
 * - For genuine 512-bit ROCA moduli (M39 = 167#): selects the Nemec et al. optimal
 *   smooth sub-primorial M' (~141-bit, order 1,201,200, halved 600,600) AND supports
 *   both full M39 and M' windowed Coppersmith demonstration via optional aStart (or
 *   blind search around c/2 and 0 within maxTrials/maxMs).
 */
export function rocaDemoFactorCore(n, opts = {}) {
  const t0 = nowMs();
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 8000;
  const maxTrials = Math.max(1, Math.min(5000, Math.floor(Number(opts.maxTrials || 400))));
  const checkAbort = makeAbortChecker(opts, t0, maxMs);
  const e = opts.e ?? 65537n;

  const det = opts.detection || rocaDetectCore(n);
  if (!det.ok) return { ok: false, code: det.code, reason: det.reason, elapsedMs: det.elapsedMs };
  if (!det.vulnerable && !det.demoSubPrimorialDetected) {
    return {
      ok: false,
      code: "ROCA_NOT_VULNERABLE",
      detection: det,
      reason: "Modulus does not exhibit the CVE-2017-15361 ROCA prime structure; Coppersmith ROCA attack is inapplicable",
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  }

  const nBits = det.nBits;
  const sqrtN = isqrt(n);
  const aStartOpt = opts.aStart !== undefined && opts.aStart !== null && String(opts.aStart).trim() !== ""
    ? parseBigInput(opts.aStart, "aStart")
    : null;

  // Build ordered list of (M', ord', c', tag, coppersmithDimCap) attack targets
  const targets = [];

  if (det.vulnerable) {
    // When explicit aStart is supplied for 512-bit M39, try full M39 first (tiny X ~ 2^38 -> < 5ms per LLL!)
    if (aStartOpt !== null && nBits <= 640) {
      const m39Info = rocaPrimorialInfo(39);
      targets.push({
        tag: "M39 (full 167#)",
        M: m39Info.M,
        Mbits: m39Info.Mbits,
        ord: det.ordM39,
        c: det.cM39,
        dimCap: 12,
        directWindowOnly: true,
      });
    }
    const sub = selectOptimalRocaSubPrimorial(nBits, Math.min(det.maxConsecutivePrimes, 71));
    if (sub) {
      const subDlog = computeDlogModSubPrimorial(n, sub.primes);
      if (subDlog) {
        targets.push({
          tag: `smooth M' (${sub.Mbits}-bit, ${sub.primes.length} primes)`,
          M: sub.M,
          Mbits: sub.Mbits,
          ord: subDlog.ord,
          c: subDlog.c,
          dimCap: nBits <= 256 ? 14 : 20,
          directWindowOnly: false,
        });
      }
    }
  } else if (det.demoSubPrimorial) {
    const dsub = det.demoSubPrimorial;
    const metaList = dsub.primes.map((p) => ROCA_PRIME_META.find((m) => m.p === p)).filter(Boolean);
    const optSub = selectOptimalRocaSubPrimorial(nBits, metaList.length, metaList);
    if (optSub) {
      const subDlog = computeDlogModSubPrimorial(n, optSub.primes);
      if (subDlog) {
        targets.push({
          tag: `demo smooth M' (${optSub.Mbits}-bit, ${optSub.primes.length} primes)`,
          M: optSub.M,
          Mbits: optSub.Mbits,
          ord: subDlog.ord,
          c: subDlog.c,
          dimCap: 20,
          directWindowOnly: false,
        });
      }
    }
    targets.push({
      tag: `demo M (${dsub.Mbits}-bit, ${dsub.primes.length} primes)`,
      M: dsub.M,
      Mbits: dsub.Mbits,
      ord: dsub.ord,
      c: dsub.c,
      dimCap: 20,
      directWindowOnly: false,
    });
  }

  let totalTrials = 0;
  let lastTarget = null;

  for (const tgt of targets) {
    if (checkAbort() || totalTrials >= maxTrials) break;
    lastTarget = tgt;
    const { M, ord, c, dimCap, tag } = tgt;
    // Upper bound on k = (p - r) / M: for balanced primes p <= 1.5*sqrt(N)
    const X = divCeil((3n * sqrtN) >> 1n, M) + 4n;
    if (bitLen(X) > Math.ceil(nBits * 0.248)) continue;

    // Build deterministic candidate exponent sequence using symmetry halving around c/2
    const seen = new Set();
    const queue = [];
    const pushA = (rawA) => {
      const aNorm = modNorm(rawA, ord);
      const key = aNorm.toString();
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(aNorm);
      }
    };

    const budgetForTarget = tgt.directWindowOnly ? Math.min(32, maxTrials - totalTrials) : (maxTrials - totalTrials);
    if (aStartOpt !== null) {
      pushA(aStartOpt);
      for (let step = 1n; queue.length < budgetForTarget && step < ord; step++) {
        pushA(aStartOpt + step);
        if (queue.length < budgetForTarget) pushA(aStartOpt - step);
      }
    } else {
      // Exact Nemec et al. symmetry halving: one of (a_p, a_q) lies in [c/2, c/2 + floor(ord/2)]
      const halfOrd = (ord >> 1n) + 1n;
      const mid = c >> 1n;
      const limit = halfOrd < BigInt(budgetForTarget) ? halfOrd : BigInt(budgetForTarget);
      if (ord <= BigInt(budgetForTarget * 2)) {
        // Complete blind coverage of entire halved subgroup!
        for (let step = 0n; step <= halfOrd && queue.length < budgetForTarget; step++) {
          pushA(mid + step);
        }
      } else {
        // Interleave outward from c/2 (symmetry midpoint) and from 0 (small-a demo keys)
        for (let step = 0n; queue.length < budgetForTarget && step <= limit; step++) {
          pushA(mid + step);
          if (queue.length < budgetForTarget) pushA(step);
          if (step > 0n && queue.length < budgetForTarget) pushA(mid - step);
        }
      }
    }

    const genBig = BigInt(ROCA_GEN);
    for (const aCand of queue) {
      if (checkAbort() || totalTrials >= maxTrials) break;
      totalTrials++;
      const r = powMod(genBig, aCand, M);
      const remMs = Math.max(150, maxMs - (nowMs() - t0));
      const cp = coppersmithFactorKnownMod(n, r, M, X, {
        beta: 0.498,
        dimCap,
        maxPicks: 1,
        maxRows: 2,
        maxMs: Math.min(remMs, 1200),
        checkAbort,
      });
      if (cp.ok) {
        const pBig = cp.p >= cp.q ? cp.p : cp.q;
        const qBig = cp.p >= cp.q ? cp.q : cp.p;
        const phi = (pBig - 1n) * (qBig - 1n);
        const invRes = tryModInv(e, phi);
        return {
          ok: true,
          p: pBig,
          q: qBig,
          phi,
          d: invRes.ok ? invRes.inv : null,
          aRecovered: aCand,
          kRecovered: cp.x0,
          subPrimorialTag: tag,
          subPrimorialBits: tgt.Mbits,
          subGroupOrder: ord,
          trials: totalTrials,
          latticeDim: cp.w,
          detection: det,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
        };
      }
    }
  }

  return {
    ok: false,
    code: "ROCA_FACTOR_BUDGET",
    detection: det,
    trials: totalTrials,
    subPrimorialTag: lastTarget?.tag || null,
    subPrimorialBits: lastTarget?.Mbits || null,
    subGroupOrder: lastTarget?.ord || null,
    halvedSearchSpace: lastTarget ? (lastTarget.ord >> 1n) + 1n : null,
    reason: lastTarget
      ? `Exhausted demo budget (${totalTrials} Coppersmith LLL trials in ${Number((nowMs() - t0).toFixed(1))} ms) on ${lastTarget.tag}; full halved search space is ${(lastTarget.ord >> 1n) + 1n} exponents (supply aStart for windowed 512-bit demo)`
      : `Modulus size (${nBits} bits) exceeds interactive JS Coppersmith budget; CVE-2017-15361 vulnerability is confirmed by discrete-log fingerprint`,
    elapsedMs: Number((nowMs() - t0).toFixed(2)),
  };
}

// ============================================================
// Operation Run Handlers (Report + Structured JSON Contract)
// ============================================================

function runBonehDurfeeSolve(text, p = {}) {
  const fb = extractFallbackParams(text);
  const outputFormat = String(p.outputFormat || "report");
  let n, e, c;
  try {
    n = parseBigInput(firstNonEmpty(p.n, fb.n), "n");
    e = parseBigInput(firstNonEmpty(p.e, fb.e), "e");
    c = parseBigOpt(firstNonEmpty(p.c, fb.c), "c");
  } catch (err) {
    const msg = err?.message || String(err);
    const json = { ok: false, errorCode: "BD_INVALID_PARAMS", message: msg };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : `Parameter error: ${msg}`, json, {
      code: "BD_INVALID_PARAMS",
      message: msg,
    });
  }

  const res = bonehDurfeeAttackCore(n, e, {
    delta: p.delta,
    m: p.m,
    maxDim: p.maxDim,
    maxMs: p.maxMs,
    signal: p.signal,
  });

  if (res.ok) {
    const dec = decryptOptionalCiphertext(n, e, res.d, c);
    const json = {
      ok: true,
      algorithm: "Boneh-Durfee (1999) / Herrmann-May (2010)",
      nBits: res.nBits,
      eBits: res.eBits,
      dBits: res.dBits,
      actualDelta: res.actualDelta,
      beatsWiener: res.actualDelta >= 0.25,
      m: res.m,
      latticeDim: res.dim,
      yShifts: res.yShifts,
      resultantMode: res.resultantMode,
      resultantDeg: res.resultantDeg,
      lllMs: res.lllMs,
      resultantMs: res.resultantMs,
      elapsedMs: res.elapsedMs,
      p: res.p.toString(),
      q: res.q.toString(),
      d: res.d.toString(),
      k: res.k.toString(),
      phi: res.phi.toString(),
      verified: true,
      ...(dec ? { plaintext: dec } : {}),
    };
    const lines = [
      "=== RSA Boneh-Durfee Small Private Exponent Attack (Herrmann-May Unravelled Lattice + Sylvester Resultant) ===",
      `nBits = ${res.nBits} · eBits = ${res.eBits} · recovered dBits = ${res.dBits} (delta = ${res.actualDelta}${res.actualDelta >= 0.25 ? " > 0.25 Wiener bound ✓" : ""})`,
      `Lattice: m=${res.m}, dim=${res.dim}x${res.dim} (y-shifts=${res.yShifts}) · LLL=${res.lllMs} ms · Resultant(${res.resultantMode}, deg=${res.resultantDeg})=${res.resultantMs} ms · Total=${res.elapsedMs} ms`,
      "",
      `p = ${res.p}`,
      `q = ${res.q}`,
      `d = ${res.d}`,
      `k = ${res.k}`,
      `Verify: p * q == n ✓ · e * d mod phi(n) == 1 ✓`,
    ];
    if (dec) {
      lines.push("", `Plaintext m = ${dec.m}`, `hex = ${dec.hex}`);
      if (dec.utf8 !== null) lines.push(`UTF-8 = ${dec.utf8}`);
      lines.push(`Verify: m^e mod n ${dec.verified ? "== c ✓" : "!= c ✗"}`);
    }
    return makeProductResult("ok", outputFormat === "json" ? JSON.stringify(json, null, 2) : lines.join("\n"), json);
  }

  const status = res.code === "BD_BUDGET_EXCEEDED" ? "timeout" : "error";
  const json = {
    ok: false,
    errorCode: res.code,
    nBits: res.nBits ?? bitLen(n),
    eBits: res.eBits ?? bitLen(e),
    reason: res.reason,
    triedPasses: res.triedPasses || [],
    elapsedMs: res.elapsedMs,
  };
  const lines = [
    "=== RSA Boneh-Durfee Small Private Exponent Attack ===",
    `nBits = ${json.nBits} · eBits = ${json.eBits} · Elapsed = ${res.elapsedMs} ms`,
    `Status: ${status.toUpperCase()} (${res.code})`,
    `Reason: ${res.reason}`,
  ];
  return makeProductResult(status, outputFormat === "json" ? JSON.stringify(json, null, 2) : lines.join("\n"), json, {
    code: res.code,
    message: res.reason,
  });
}

function runPartialKeyExposure(text, p = {}) {
  const fb = extractFallbackParams(text);
  const outputFormat = String(p.outputFormat || "report");
  const rawMode = String(p.mode || "auto").trim();
  if (!["auto", "lsb", "msb"].includes(rawMode)) {
    const msg = `Unknown mode: ${rawMode} (expected auto, lsb, or msb)`;
    const json = { ok: false, errorCode: "PKE_UNKNOWN_MODE", message: msg };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : msg, json, {
      code: "PKE_UNKNOWN_MODE",
      message: msg,
    });
  }

  let n, e, c, dLow, dHigh;
  try {
    n = parseBigInput(firstNonEmpty(p.n, fb.n), "n");
    e = parseBigInput(firstNonEmpty(p.e, fb.e), "e");
    c = parseBigOpt(firstNonEmpty(p.c, fb.c), "c");
    dLow = parseBigOpt(firstNonEmpty(p.dLow, fb.dLow), "dLow");
    dHigh = parseBigOpt(firstNonEmpty(p.dHigh, fb.dHigh), "dHigh");
  } catch (err) {
    const msg = err?.message || String(err);
    const json = { ok: false, errorCode: "PKE_INVALID_PARAMS", message: msg };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : `Parameter error: ${msg}`, json, {
      code: "PKE_INVALID_PARAMS",
      message: msg,
    });
  }

  const effectiveMode = rawMode !== "auto"
    ? rawMode
    : (dLow !== null ? "lsb" : dHigh !== null ? "msb" : null);

  if (!effectiveMode) {
    const msg = "Provide either dLow (for LSB exposure) or dHigh (for MSB exposure)";
    const json = { ok: false, errorCode: "PKE_MISSING_LEAK", message: msg };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : msg, json, {
      code: "PKE_MISSING_LEAK",
      message: msg,
    });
  }

  let res;
  if (effectiveMode === "lsb") {
    if (dLow === null) {
      const msg = "LSB mode requires dLow (known lower t bits of d)";
      const json = { ok: false, errorCode: "PKE_MISSING_DLOW", message: msg };
      return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : msg, json, {
        code: "PKE_MISSING_DLOW",
        message: msg,
      });
    }
    res = partialKeyExposureLsbCore(n, e, dLow, {
      dLowBits: firstNonEmpty(p.dLowBits, fb.dLowBits),
      dimCap: p.maxDim,
      maxMs: p.maxMs,
      signal: p.signal,
    });
  } else {
    if (dHigh === null) {
      const msg = "MSB mode requires dHigh (known top bits of d)";
      const json = { ok: false, errorCode: "PKE_MISSING_DHIGH", message: msg };
      return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : msg, json, {
        code: "PKE_MISSING_DHIGH",
        message: msg,
      });
    }
    res = partialKeyExposureMsbCore(n, e, dHigh, {
      unknownBits: firstNonEmpty(p.unknownBits, fb.unknownBits),
      dimCap: p.maxDim,
      maxMs: p.maxMs,
      signal: p.signal,
    });
  }

  if (res.ok) {
    const dec = decryptOptionalCiphertext(n, e, res.d, c);
    const json = {
      ok: true,
      algorithm: "Boneh-Durfee-Frankel (1998) Partial Key Exposure",
      mode: res.mode,
      method: res.method,
      nBits: bitLen(n),
      e: e.toString(),
      knownBits: res.knownBits,
      ...(res.liftedBits !== undefined ? { liftedBits: res.liftedBits } : {}),
      ...(res.unknownBits !== undefined ? { unknownBits: res.unknownBits } : {}),
      ...(res.latticeDim !== undefined ? { latticeDim: res.latticeDim } : {}),
      elapsedMs: res.elapsedMs,
      p: res.p.toString(),
      q: res.q.toString(),
      d: res.d.toString(),
      k: res.k.toString(),
      phi: res.phi.toString(),
      verified: true,
      ...(dec ? { plaintext: dec } : {}),
    };
    const lines = [
      `=== RSA Partial Key Exposure Attack (${res.mode.toUpperCase()} · ${res.method}) ===`,
      `nBits = ${json.nBits} · e = ${e} · knownBits = ${res.knownBits}${res.liftedBits ? ` · Hensel lifted = ${res.liftedBits} bits` : ""}${res.latticeDim ? ` · Coppersmith dim = ${res.latticeDim}x${res.latticeDim}` : ""} · Elapsed = ${res.elapsedMs} ms`,
      "",
      `p = ${res.p}`,
      `q = ${res.q}`,
      `d = ${res.d}`,
      `k = ${res.k}`,
      `Verify: p * q == n ✓ · e * d mod phi(n) == 1 ✓`,
    ];
    if (dec) {
      lines.push("", `Plaintext m = ${dec.m}`, `hex = ${dec.hex}`);
      if (dec.utf8 !== null) lines.push(`UTF-8 = ${dec.utf8}`);
      lines.push(`Verify: m^e mod n ${dec.verified ? "== c ✓" : "!= c ✗"}`);
    }
    return makeProductResult("ok", outputFormat === "json" ? JSON.stringify(json, null, 2) : lines.join("\n"), json);
  }

  const status = res.code === "PKE_BUDGET_EXCEEDED" ? "timeout" : "error";
  const json = {
    ok: false,
    partial: Boolean(res.partial),
    errorCode: res.code,
    mode: effectiveMode,
    nBits: res.nBits ?? bitLen(n),
    reason: res.reason,
    ...(res.recoveredK !== undefined ? { recoveredK: res.recoveredK.toString() } : {}),
    ...(res.dTopHalfApprox !== undefined ? { dTopHalfApprox: res.dTopHalfApprox.toString() } : {}),
    elapsedMs: res.elapsedMs,
  };
  const lines = [
    `=== RSA Partial Key Exposure Attack (${effectiveMode.toUpperCase()}) ===`,
    `nBits = ${json.nBits} · e = ${e} · Elapsed = ${res.elapsedMs} ms`,
    `Status: ${status.toUpperCase()} (${res.code})`,
    `Reason: ${res.reason}`,
  ];
  if (res.recoveredK !== undefined) {
    lines.push(`Recovered k = ${res.recoveredK}`);
    lines.push(`Top-half approximation floor((k*(n+1)+1)/e) = ${res.dTopHalfApprox}`);
  }
  return makeProductResult(status, outputFormat === "json" ? JSON.stringify(json, null, 2) : lines.join("\n"), json, {
    code: res.code,
    message: res.reason,
  });
}

function runRocaAudit(text, p = {}) {
  const fb = extractFallbackParams(text);
  const outputFormat = String(p.outputFormat || "report");
  const mode = String(p.mode || "audit").trim();
  if (!["audit", "detect", "factor"].includes(mode)) {
    const msg = `Unknown mode: ${mode} (expected audit, detect, or factor)`;
    const json = { ok: false, errorCode: "ROCA_UNKNOWN_MODE", message: msg };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : msg, json, {
      code: "ROCA_UNKNOWN_MODE",
      message: msg,
    });
  }

  let n, e, c;
  try {
    n = parseBigInput(firstNonEmpty(p.n, fb.n), "n");
    e = parseBigOpt(firstNonEmpty(p.e, fb.e), "e") ?? 65537n;
    c = parseBigOpt(firstNonEmpty(p.c, fb.c), "c");
  } catch (err) {
    const msg = err?.message || String(err);
    const json = { ok: false, errorCode: "ROCA_INVALID_PARAMS", message: msg };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : `Parameter error: ${msg}`, json, {
      code: "ROCA_INVALID_PARAMS",
      message: msg,
    });
  }

  const det = rocaDetectCore(n);
  if (!det.ok) {
    const json = { ok: false, errorCode: det.code, message: det.reason };
    return makeProductResult("error", outputFormat === "json" ? JSON.stringify(json, null, 2) : det.reason, json, {
      code: det.code,
      message: det.reason,
    });
  }

  let factorRes = null;
  if (mode === "factor" || (mode === "audit" && (det.vulnerable || det.demoSubPrimorialDetected))) {
    factorRes = rocaDemoFactorCore(n, {
      detection: det,
      e,
      aStart: p.aStart,
      maxTrials: p.maxTrials,
      maxMs: p.maxMs,
      signal: p.signal,
    });
  }

  const dec = factorRes?.ok && factorRes.d ? decryptOptionalCiphertext(n, e, factorRes.d, c) : null;
  const json = {
    ok: true,
    cve: "CVE-2017-15361",
    mode,
    nBits: det.nBits,
    vulnerable: det.vulnerable,
    demoSubPrimorialDetected: det.demoSubPrimorialDetected,
    markers17Passed: det.markers17Passed,
    m39PassedCount: det.m39PassedCount,
    maxConsecutivePrimes: det.maxConsecutivePrimes,
    maxPrimeMatched: det.maxPrimeMatched,
    matchedTier: det.matchedTier ? det.matchedTier.id : null,
    matchedTierLabel: det.matchedTier ? det.matchedTier.label : null,
    fpEstimate: det.fpEstimate,
    cM39: det.cM39 !== null ? det.cM39.toString() : null,
    ordM39: det.ordM39 !== null ? det.ordM39.toString() : null,
    detectMs: det.elapsedMs,
    factored: Boolean(factorRes?.ok),
    ...(factorRes?.ok
      ? {
          p: factorRes.p.toString(),
          q: factorRes.q.toString(),
          d: factorRes.d ? factorRes.d.toString() : null,
          aRecovered: factorRes.aRecovered.toString(),
          kRecovered: factorRes.kRecovered.toString(),
          subPrimorialTag: factorRes.subPrimorialTag,
          subGroupOrder: factorRes.subGroupOrder.toString(),
          trials: factorRes.trials,
          latticeDim: factorRes.latticeDim,
          factorMs: factorRes.elapsedMs,
          ...(dec ? { plaintext: dec } : {}),
        }
      : factorRes
        ? {
            factorCode: factorRes.code,
            factorReason: factorRes.reason,
            trials: factorRes.trials ?? 0,
            subPrimorialTag: factorRes.subPrimorialTag ?? null,
            halvedSearchSpace: factorRes.halvedSearchSpace ? factorRes.halvedSearchSpace.toString() : null,
            factorMs: factorRes.elapsedMs,
          }
        : {}),
  };

  const lines = [
    "=== RSA ROCA Vulnerability Audit & Coppersmith Demo (CVE-2017-15361 · Nemec et al. CCS 2017) ===",
    `nBits = ${det.nBits} · mode = ${mode} · detectMs = ${det.elapsedMs} ms`,
    `Verdict: ${det.vulnerable ? "VULNERABLE to CVE-2017-15361 (ROCA) ✗" : det.demoSubPrimorialDetected ? "DEMO ROCA SUB-PRIMORIAL STRUCTURE DETECTED ⚠" : "NOT VULNERABLE (Safe from ROCA) ✓"}`,
    `17-prime fast marker filter (<=167): ${det.markers17Passed}/17 passed`,
    `Universal 39-prime discrete-log CRT check (167# = M39): ${det.m39PassedCount}/39 passed${det.m39FailPrime ? ` (failed at p=${det.m39FailPrime}: ${det.m39FailReason})` : ""}`,
  ];
  if (det.vulnerable) {
    lines.push(`Extended primorial match: ${det.maxConsecutivePrimes} consecutive primes (up to ${det.maxPrimeMatched}#) · Tier: ${det.matchedTier.label}`);
    lines.push(`Discrete log c = (a_p + a_q) mod ord(M39) = ${det.cM39} (ord = ${det.ordM39}, false-positive rate ${det.fpEstimate})`);
  } else if (det.demoSubPrimorialDetected) {
    lines.push(`Demo smooth sub-primorial M' (${det.demoSubPrimorial.Mbits}-bit, ${det.demoSubPrimorial.primes.length} primes, ord = ${det.demoSubPrimorial.ord})`);
  }

  if (factorRes) {
    lines.push("");
    if (factorRes.ok) {
      lines.push("=== Coppersmith ROCA Factorization Succeeded ===");
      lines.push(`Sub-primorial: ${factorRes.subPrimorialTag} · Trials = ${factorRes.trials} · Lattice = ${factorRes.latticeDim}x${factorRes.latticeDim} · Elapsed = ${factorRes.elapsedMs} ms`);
      lines.push(`a = ${factorRes.aRecovered} · k = ${factorRes.kRecovered}`);
      lines.push(`p = ${factorRes.p}`);
      lines.push(`q = ${factorRes.q}`);
      if (factorRes.d) lines.push(`d = ${factorRes.d}`);
      lines.push("Verify: p * q == n ✓");
      if (dec) {
        lines.push(`Plaintext m = ${dec.m}`, `hex = ${dec.hex}`);
        if (dec.utf8 !== null) lines.push(`UTF-8 = ${dec.utf8}`);
        lines.push(`Verify: m^e mod n ${dec.verified ? "== c ✓" : "!= c ✗"}`);
      }
    } else {
      lines.push(`Coppersmith Demo Status: ${factorRes.code} (${factorRes.elapsedMs} ms)`);
      lines.push(`Note: ${factorRes.reason}`);
    }
  }

  const finalStatus = mode === "factor" && factorRes && !factorRes.ok
    ? (factorRes.code === "ROCA_FACTOR_BUDGET" ? "timeout" : "error")
    : "ok";
  return makeProductResult(
    finalStatus,
    outputFormat === "json" ? JSON.stringify(json, null, 2) : lines.join("\n"),
    json,
    finalStatus === "ok" ? undefined : { code: factorRes.code, message: factorRes.reason },
  );
}

// ============================================================
// Operation Registry Declarations (metadataVersion: 1)
// ============================================================

register({
  id: "rsaBonehDurfeeSolve",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:lattice", "math:number-theory"],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true },
      { key: "status", source: "status", format: "text" },
    ],
  },
  family: "rsaatk",
  familyLabel: "bonehdurfee-solve",
  cat: "crypto",
  name: "RSA Boneh-Durfee 真求解（d < N^0.292）",
  desc: "完整二元模多项式 Boneh-Durfee (1999) / Herrmann-May (2010) 格攻击：展开线性化构格 + BigFloat LLL + 精确 Sylvester 结式求小根，真突破 Wiener N^0.25 界恢复 p, q, d（含时间/维度预算保护）",
  params: [
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制或 0x 十六进制（留空自动从主输入框解析）" },
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "十进制或 0x（小私钥特征：e 接近 n）" },
    { key: "c", label: "密文 c（可选）", type: "text", default: "", placeholder: "可选：恢复 d 后自动解密并验证" },
    { key: "delta", label: "指数上界 δ（d < N^δ）", type: "number", default: 0.275, placeholder: "默认 0.275（理论界 0.292，高于 Wiener 0.25）" },
    { key: "m", label: "格阶数 m（0=自动渐进）", type: "number", default: 0, placeholder: "0=自动尝试 m=3..6；可手工指定 2..7" },
    { key: "maxDim", label: "格维度上限 maxDim", type: "number", default: 36, placeholder: "默认 36（10~56，防超高维 LLL 卡死）" },
    { key: "maxMs", label: "时间预算（ms）", type: "number", default: 10000, placeholder: "默认 10000 ms" },
    {
      key: "outputFormat",
      label: "输出格式",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读报告" },
        { value: "json", label: "结构化 JSON" },
      ],
    },
  ],
  run: runBonehDurfeeSolve,
});

register({
  id: "rsaPartialKeyExposure",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:lattice", "math:number-theory"],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true },
      { key: "status", source: "status", format: "text" },
    ],
  },
  family: "rsaatk",
  familyLabel: "partial-d",
  cat: "crypto",
  name: "RSA 部分私钥泄露攻击（LSB / MSB）",
  desc: "Boneh-Durfee-Frankel (1998) 小 e 部分私钥泄露攻击：LSB 模式经 2-adic Hensel 提升 + Coppersmith 分解（低至 ~n/4 位）；MSB 模式精确恢复 k 并结合 Coppersmith 分解 N 还原完整 p, q, d",
  params: [
    {
      key: "mode",
      label: "泄露模式",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "auto（按输入自动判定 LSB/MSB）" },
        { value: "lsb", label: "lsb（已知 d 最低 t 位 d mod 2^t）" },
        { value: "msb", label: "msb（已知 d 高位近似）" },
      ],
    },
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制或 0x 十六进制（留空自动从主输入框解析）" },
    { key: "e", label: "公钥指数 e", type: "text", default: "", placeholder: "小公钥指数，如 3、17、65537" },
    { key: "c", label: "密文 c（可选）", type: "text", default: "", placeholder: "可选：恢复 d 后自动解密验证" },
    { sensitive: true, key: "dLow", label: "泄露低位 dLow（LSB 模式）", type: "text", default: "", placeholder: "d mod 2^t，十进制或 0x 十六进制" },
    { key: "dLowBits", label: "已知低位比特数 t（LSB）", type: "number", default: 0, placeholder: "0=自动取 bitLen(dLow)" },
    { sensitive: true, key: "dHigh", label: "泄露高位 dHigh（MSB 模式）", type: "text", default: "", placeholder: "高位对齐值或右移截断值，十进制或 0x" },
    { key: "unknownBits", label: "未知低位比特数 u（MSB）", type: "number", default: 0, placeholder: "0=自动推断" },
    { key: "maxDim", label: "Coppersmith 格维度上限", type: "number", default: 22, placeholder: "默认 22（8~36）" },
    { key: "maxMs", label: "时间预算（ms）", type: "number", default: 10000, placeholder: "默认 10000 ms" },
    {
      key: "outputFormat",
      label: "输出格式",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读报告" },
        { value: "json", label: "结构化 JSON" },
      ],
    },
  ],
  run: runPartialKeyExposure,
});

register({
  id: "rsaRocaAudit",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  actionModes: [
    { when: { mode: "detect" }, actionKind: "analyze", verbs: { run: "analyze" } },
    { when: { mode: "factor" }, actionKind: "attack", verbs: { run: "attack" } },
  ],
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:lattice", "math:number-theory"],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true },
      { key: "status", source: "status", format: "text" },
    ],
  },
  family: "rsaatk",
  familyLabel: "roca",
  cat: "crypto",
  name: "RSA ROCA 漏洞检测与演示分解（CVE-2017-15361）",
  desc: "官方 Nemec et al. (CCS 2017) CVE-2017-15361 离散对数指纹检测（全长度通用 167# 39素数 CRT 检验 + 225素数档位判定，误报率 ~2^-158）及预算受控 Coppersmith 演示分解",
  params: [
    {
      key: "mode",
      label: "运行模式",
      type: "select",
      default: "audit",
      options: [
        { value: "audit", label: "audit（指纹检测 + 命中后预算内演示分解）" },
        { value: "detect", label: "detect（仅 CVE-2017-15361 指纹检测）" },
        { value: "factor", label: "factor（Coppersmith 演示分解）" },
      ],
    },
    { key: "n", label: "模数 n", type: "text", default: "", placeholder: "十进制、0x 或主输入框直接粘贴 PEM/证书" },
    { key: "e", label: "公钥指数 e（可选）", type: "text", default: "65537", placeholder: "默认 65537，分解后自动求 d" },
    { key: "c", label: "密文 c（可选）", type: "text", default: "", placeholder: "可选：分解后自动解密验证" },
    { key: "aStart", label: "指数搜索起点 aStart（可选）", type: "text", default: "", placeholder: "留空自动对称折半搜索；512-bit 演示可指定窗口起点" },
    { key: "maxTrials", label: "Coppersmith 最大试探次数", type: "number", default: 400, placeholder: "默认 400，防止大子群卡死" },
    { key: "maxMs", label: "时间预算（ms）", type: "number", default: 8000, placeholder: "默认 8000 ms" },
    {
      key: "outputFormat",
      label: "输出格式",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读报告" },
        { value: "json", label: "结构化 JSON" },
      ],
    },
  ],
  run: runRocaAudit,
});

export {
  ROCA_PRIMES_225,
  ROCA_TIERS,
  runBonehDurfeeSolve,
  runPartialKeyExposure,
  runRocaAudit,
};
