/*
 * rsaCtfWorkbench.js — Pure-JS Offline RSA CTF Attack Workbench Engine (cat: "crypto", run).
 *
 * Architectural role:
 * - Clean-room pure ES Module JavaScript RSA CTF attack orchestrator inspired by the attack
 *   catalog & workflow of RsaCtfTool (MIT, https://github.com/RsaCtfTool/RsaCtfTool).
 * - Zero upstream Python/Sage code copied; zero DOM/UI dependencies; zero network requests;
 *   zero RNG consumption (100% deterministic BigInt arithmetic).
 *
 * Standards & Authoritative Mathematical References:
 * - RFC 8017 (PKCS#1 v2.2, §A.1.2 RSAPrivateKey DER) & RFC 5208 (PKCS#8) & RFC 7468 (PEM)
 * - ITU-T X.690 (02/2021) DER TLV encoding
 * - H. C. Williams, "A p+1 Method of Factoring", Mathematics of Computation 39(159), 1982
 * - H. W. Lenstra Jr., "Factoring Integers with Elliptic Curves", Annals of Math. 126, 1987
 *   & P. L. Montgomery, "Speeding the Pollard and Elliptic Curve Methods of Factorization",
 *   Mathematics of Computation 48(177), 1987 (Montgomery x-only ladder + Suyama parameterization)
 * - D. Boneh, R. A. DeMillo, R. J. Lipton, "On the Importance of Checking Cryptographic
 *   Protocols for Faults" (EUROCRYPT 1997 — Bellcore RSA-CRT fault attack)
 * - D. Boneh, "Twenty Years of Attacks on the RSA Cryptosystem", Notices of the AMS, 1999
 * - Plus delegated core primitives in rsaSmartAudit.js & rsaAdvancedAttacks.js.
 *
 * Honest offline boundaries:
 * - Does NOT call FactorDB or any remote API (strict zero-outbound guarantee).
 * - Does NOT include Yafu / CADO-NFS / MSIEVE / SageMath GNFS/SIQS for general 1024-4096-bit
 *   strong RSA moduli; every attack runs strictly under wall-clock `maxMs` and `AbortSignal`.
 */

import { register } from "./registry.js";
import { hexToBytes, decodeUtf8Lossless, bytesToHex } from "./bytesIo.js";
import { bigGcd, egcd, isqrt } from "./rsatool.js";
import { isPrimeBigInt, bitLenOf } from "./bigmath.js";
import { modPow as fastModPow } from "./primeGen.js";
import { parseCryptoParams, parseFlexibleBigInt, preprocessMultilineAssignText } from "./cryptoParamParser.js";
import { recommendRsaAttacks, analyzeRsaWeaknesses } from "./rsaSmartAudit.js";

// ============================================================
// 1. Deterministic BigInt & Prime Table Utilities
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
  const r = modNorm(a, m);
  if (r === 0n) return { ok: false, gcd: m };
  const [g, x] = egcd(r, m);
  if (g !== 1n) return { ok: false, gcd: g };
  return { ok: true, inv: modNorm(x, m) };
}

function bytesToBigEndian(u8) {
  let v = 0n;
  for (let i = 0; i < u8.length; i++) v = (v << 8n) | BigInt(u8[i]);
  return v;
}

function bigToMinBytes(v) {
  if (v <= 0n) return new Uint8Array([0]);
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  return hexToBytes(hex);
}

function stripPkcs1v15Padding(bytes) {
  if (bytes.length >= 11 && bytes[0] === 0x02) {
    let i = 1;
    while (i < bytes.length && bytes[i] !== 0x00) i++;
    if (i >= 9 && i < bytes.length - 1 && bytes[i] === 0x00) return bytes.subarray(i + 1);
  }
  if (bytes.length >= 12 && bytes[0] === 0x00 && bytes[1] === 0x02) {
    let i = 2;
    while (i < bytes.length && bytes[i] !== 0x00) i++;
    if (i >= 10 && i < bytes.length - 1 && bytes[i] === 0x00) return bytes.subarray(i + 1);
  }
  return null;
}

const FLAG_PATTERNS = [
  /(?:flag|ctf|CTF|FLAG|picoCTF|HTB|DASCTF|ACTF|NSSCTF|SUCTF|QWB)\{[^}\r\n]{1,200}\}/g,
  /[A-Za-z0-9_]{2,16}\{[^}\r\n]{2,200}\}/g,
];

function extractFlagsFromText(s) {
  if (!s) return [];
  const out = [];
  const seen = new Set();
  for (const re of FLAG_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(s)) !== null) {
      if (!seen.has(m[0])) { seen.add(m[0]); out.push(m[0]); }
    }
  }
  return out;
}

function isPrintableAsciiBytes(u8) {
  if (!u8.length) return false;
  for (let i = 0; i < u8.length; i++) {
    const b = u8[i];
    if (b === 0x09 || b === 0x0a || b === 0x0d) continue;
    if (b < 0x20 || b > 0x7e) return false;
  }
  return true;
}

function buildPlaintextRecord(groupIndex, mBigInt) {
  const bytes = bigToMinBytes(mBigInt);
  const mHex = bytesToHex(bytes);
  const candidates = [bytes];
  const unpadded = stripPkcs1v15Padding(bytes);
  if (unpadded) candidates.push(unpadded);
  let utf8;
  let ascii;
  const flags = [];
  const seen = new Set();
  for (const cand of candidates) {
    if (ascii === undefined && isPrintableAsciiBytes(cand)) {
      ascii = String.fromCharCode(...cand);
    }
    const dec = decodeUtf8Lossless(cand);
    if (dec.ok) {
      if (utf8 === undefined && !cand.includes(0x00)) utf8 = dec.text;
      for (const fl of extractFlagsFromText(dec.text)) {
        if (!seen.has(fl)) { seen.add(fl); flags.push(fl); }
      }
    }
  }
  return {
    groupIndex,
    mBigInt,
    mHex,
    bytes,
    ...(utf8 !== undefined ? { utf8 } : {}),
    ...(ascii !== undefined ? { ascii } : {}),
    flags,
  };
}

// Lazy sieve up to 100,000 (9,592 primes) — deterministic, cached once
let _primes100k = null;
function getPrimesUpTo100k() {
  if (_primes100k) return _primes100k;
  const limit = 100000;
  const sieve = new Uint8Array(limit + 1);
  const primes = [];
  for (let i = 2; i <= limit; i++) {
    if (sieve[i]) continue;
    primes.push(i);
    if (i * i <= limit) {
      for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
    }
  }
  _primes100k = primes;
  return _primes100k;
}

// ============================================================
// 2. Pure-JS DER / PEM Exporter (RFC 8017 §A.1.2 / RFC 5208 / RFC 7468)
// ============================================================

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeBase64(u8) {
  let out = "";
  for (let i = 0; i < u8.length; i += 3) {
    const b0 = u8[i], b1 = u8[i + 1], b2 = u8[i + 2];
    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : B64_CHARS[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : B64_CHARS[b2 & 63];
  }
  return out;
}

function derLen(len) {
  if (len < 0x80) return Uint8Array.of(len);
  let h = len.toString(16);
  if (h.length % 2) h = "0" + h;
  const n = h.length / 2;
  const out = new Uint8Array(1 + n);
  out[0] = 0x80 | n;
  for (let i = 0; i < n; i++) out[1 + i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function derTlv(tag, body) {
  const lb = derLen(body.length);
  const out = new Uint8Array(1 + lb.length + body.length);
  out[0] = tag;
  out.set(lb, 1);
  out.set(body, 1 + lb.length);
  return out;
}

function derConcat(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

function derInteger(v) {
  let bytes = bigToMinBytes(v);
  if (bytes[0] & 0x80) {
    const padded = new Uint8Array(bytes.length + 1);
    padded.set(bytes, 1);
    bytes = padded;
  }
  return derTlv(0x02, bytes);
}

function derToPem(label, der) {
  const b64 = encodeBase64(der);
  const lines = [];
  for (let i = 0; i < b64.length; i += 64) lines.push(b64.slice(i, i + 64));
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

/**
 * Construct verified RFC 8017 PKCS#1 & RFC 5208 PKCS#8 private key PEM from (n, e, p, q[, d]).
 * Also supports multi-prime RSA (RFC 8017 §A.1.2 version=1 OtherPrimeInfos) when > 2 prime factors exist.
 */
export function buildRsaPrivateKeyPem({ n, e, d, p, q, factors }) {
  const primeList = Array.isArray(factors) && factors.length >= 2
    ? factors.map((x) => BigInt(x)).filter((x) => x > 1n)
    : (p !== undefined && q !== undefined ? [BigInt(p), BigInt(q)] : []);
  if (primeList.length < 2 || e === undefined) return null;
  const nVal = n !== undefined ? BigInt(n) : primeList.reduce((a, b) => a * b, 1n);
  const eVal = BigInt(e);
  if (primeList.reduce((a, b) => a * b, 1n) !== nVal) return null;

  // Group equal primes to compute exact Euler totient
  const counts = new Map();
  for (const pr of primeList) counts.set(pr.toString(), (counts.get(pr.toString()) || 0) + 1);
  let phi = 1n;
  for (const [ps, exp] of counts.entries()) {
    const pv = BigInt(ps);
    phi *= (pv ** BigInt(exp - 1)) * (pv - 1n);
  }
  const dVal = d !== undefined ? BigInt(d) : (() => {
    const inv = tryModInv(eVal, phi);
    return inv.ok ? inv.inv : null;
  })();
  if (dVal === null) return null;

  // Standard 2-prime RSAPrivateKey (version = 0)
  if (primeList.length === 2 && primeList[0] !== primeList[1]) {
    const p0 = primeList[0] >= primeList[1] ? primeList[0] : primeList[1];
    const q0 = primeList[0] >= primeList[1] ? primeList[1] : primeList[0];
    const invQ = tryModInv(q0, p0);
    if (!invQ.ok) return null;
    const dp = dVal % (p0 - 1n);
    const dq = dVal % (q0 - 1n);
    const qinv = invQ.inv;
    const pkcs1Der = derTlv(0x30, derConcat([
      derInteger(0n),
      derInteger(nVal),
      derInteger(eVal),
      derInteger(dVal),
      derInteger(p0),
      derInteger(q0),
      derInteger(dp),
      derInteger(dq),
      derInteger(qinv),
    ]));
    // PKCS#8 wrapper (rsaEncryption OID 1.2.840.113549.1.1.1)
    const rsaAlgId = derTlv(0x30, derConcat([
      Uint8Array.from([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01]),
      Uint8Array.from([0x05, 0x00]),
    ]));
    const pkcs8Der = derTlv(0x30, derConcat([
      derInteger(0n),
      rsaAlgId,
      derTlv(0x04, pkcs1Der),
    ]));
    return {
      version: 0,
      pkcs1Der,
      pkcs8Der,
      pkcs1Pem: derToPem("RSA PRIVATE KEY", pkcs1Der),
      pkcs8Pem: derToPem("PRIVATE KEY", pkcs8Der),
      dp,
      dq,
      qinv,
      d: dVal,
    };
  }

  // Multi-prime distinct primes (RFC 8017 §A.1.2 version = 1)
  if (counts.size === primeList.length && primeList.length >= 3) {
    const sorted = [...primeList].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
    const [p0, q0, ...rest] = sorted;
    const invQ = tryModInv(q0, p0);
    if (!invQ.ok) return null;
    const otherInfos = [];
    let prod = p0 * q0;
    for (const ri of rest) {
      const di = dVal % (ri - 1n);
      const ti = tryModInv(prod, ri);
      if (!ti.ok) return null;
      otherInfos.push(derTlv(0x30, derConcat([derInteger(ri), derInteger(di), derInteger(ti.inv)])));
      prod *= ri;
    }
    const pkcs1Der = derTlv(0x30, derConcat([
      derInteger(1n),
      derInteger(nVal),
      derInteger(eVal),
      derInteger(dVal),
      derInteger(p0),
      derInteger(q0),
      derInteger(dVal % (p0 - 1n)),
      derInteger(dVal % (q0 - 1n)),
      derInteger(invQ.inv),
      derTlv(0x30, derConcat(otherInfos)),
    ]));
    return {
      version: 1,
      pkcs1Der,
      pkcs1Pem: derToPem("RSA PRIVATE KEY", pkcs1Der),
      d: dVal,
    };
  }
  return null;
}

// ============================================================
// 3. New Pure-JS RsaCtfTool-Inspired Attack Engines
// ============================================================

/**
 * Attack A: Small-q trial division + Multi-prime complete factorization (q <= 100,000).
 */
export function smallQMultiPrimeFactor(n, opts = {}) {
  if (n <= 3n) return null;
  const maxPrime = Math.min(100000, Math.max(100, Number(opts.maxPrime) || 100000));
  const checkStop = typeof opts.checkStop === "function" ? opts.checkStop : () => false;
  const primes = getPrimesUpTo100k();
  let rem = n;
  const found = [];
  for (let i = 0; i < primes.length; i++) {
    const pNum = primes[i];
    if (pNum > maxPrime) break;
    if ((i & 511) === 0 && checkStop()) break;
    const p = BigInt(pNum);
    if (p * p > rem) break;
    while (rem % p === 0n) {
      found.push(p);
      rem /= p;
    }
    if (rem === 1n) break;
  }
  if (!found.length) return null;
  if (rem > 1n) found.push(rem);
  const complete = found.every((f) => isPrimeBigInt(f));
  return { factors: found, complete, partialFactor: found[0] };
}

/**
 * Attack B: Mersenne / Fermat / 2^k +/- c / Novelty CTF special primes.
 */
export function noveltyMersenneFactor(n) {
  if (n <= 3n) return null;
  // 1. Mersenne primes 2^p - 1 (known Mersenne exponents up to 1279)
  const MERSENNE_EXPS = [
    2, 3, 5, 7, 13, 17, 19, 31, 61, 89, 107, 127, 521, 607, 1279,
  ];
  for (const exp of MERSENNE_EXPS) {
    const mp = (1n << BigInt(exp)) - 1n;
    if (mp >= n) break;
    if (n % mp === 0n) return { p: mp, q: n / mp, kind: `Mersenne prime M_${exp} = 2^${exp} - 1` };
  }
  // 2. Fermat numbers 2^(2^k) + 1
  for (let k = 0; k <= 8; k++) {
    const fp = (1n << (1n << BigInt(k))) + 1n;
    if (fp >= n) break;
    const g = bigGcd(n, fp);
    if (g > 1n && g < n) return { p: g, q: n / g, kind: `Fermat number factor of F_${k}` };
  }
  // 3. Near powers of 2: 2^k +/- c for small c and k near bitLen(n)/2
  const halfBits = Math.floor(bitLenOf(n) / 2);
  for (let k = Math.max(8, halfBits - 4); k <= halfBits + 4; k++) {
    const base = 1n << BigInt(k);
    for (let c = 1n; c <= 65n; c += 2n) {
      const pMinus = base - c;
      if (pMinus > 1n && pMinus < n && n % pMinus === 0n) {
        return { p: pMinus, q: n / pMinus, kind: `Near power-of-two prime 2^${k} - ${c}` };
      }
      const pPlus = base + c;
      if (pPlus > 1n && pPlus < n && n % pPlus === 0n) {
        return { p: pPlus, q: n / pPlus, kind: `Near power-of-two prime 2^${k} + ${c}` };
      }
    }
  }
  // 4. RsaCtfTool-style novelty primes (repunit / 31337-padded)
  const NOVELTY_STRS = [
    "31337", "3133731337", "133713371337",
    "1111111111111111111", // R_19
    "11111111111111111111111", // R_23
  ];
  for (const s of NOVELTY_STRS) {
    const cand = BigInt(s);
    if (cand > 1n && cand < n) {
      const g = bigGcd(n, cand);
      if (g > 1n && g < n) return { p: g, q: n / g, kind: `Novelty prime factor (${s})` };
    }
  }
  return null;
}

/**
 * Attack C: Small Fractions / Generalized Fermat (p/q close to small rational a/b).
 * When a*p ≈ b*q with gcd(a, b) = 1: (a*p + b*q)^2 - 4*a*b*n = (a*p - b*q)^2.
 */
export function smallFractionsFactor(n, opts = {}) {
  if (n <= 3n || (n & 1n) === 0n) return null;
  const maxDen = Math.min(80, Math.max(4, Number(opts.maxDen) || 48));
  const stepsPerRatio = Math.min(2000, Math.max(20, Number(opts.stepsPerRatio) || 160));
  const checkStop = typeof opts.checkStop === "function" ? opts.checkStop : () => false;

  for (let b = 2; b <= maxDen; b++) {
    for (let a = 1; a < b; a++) {
      if (bigGcd(BigInt(a), BigInt(b)) !== 1n) continue;
      if (checkStop()) return null;
      const fourAbN = 4n * BigInt(a) * BigInt(b) * n;
      let s = isqrt(fourAbN);
      if (s * s < fourAbN) s += 1n;
      for (let step = 0; step < stepsPerRatio; step++) {
        const diff = s * s - fourAbN;
        const r = isqrt(diff);
        if (r * r === diff) {
          const g1 = bigGcd(s + r, n);
          if (g1 > 1n && g1 < n) return { p: g1, q: n / g1, ratio: `${a}/${b}`, step };
          const g2 = bigGcd(s - r, n);
          if (g2 > 1n && g2 < n) return { p: g2, q: n / g2, ratio: `${a}/${b}`, step };
        }
        s += 1n;
      }
    }
  }
  return null;
}

/**
 * Attack D: Williams p+1 Factorization via Lucas V-sequence (Williams 1982).
 * Computes V_m(P, 1) mod n using binary Lucas ladder:
 *   V_{2k} = V_k^2 - 2, V_{2k+1} = V_k * V_{k+1} - P (mod n).
 * Factors n when p + 1 is B1-smooth even if p - 1 is NOT smooth!
 */
function lucasV(P, k, n) {
  let u = 2n;
  let v = modNorm(P, n);
  const bits = k.toString(2);
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") {
      u = modNorm(u * v - P, n);
      v = modNorm(v * v - 2n, n);
    } else {
      v = modNorm(u * v - P, n);
      u = modNorm(u * u - 2n, n);
    }
  }
  return u;
}

export function williamsPp1Factor(n, opts = {}) {
  if (n <= 3n) return null;
  if ((n & 1n) === 0n) return { p: 2n, q: n / 2n, base: 0 };
  const B1Max = Math.min(50000, Math.max(200, Number(opts.B1) || 12000));
  const checkStop = typeof opts.checkStop === "function" ? opts.checkStop : () => false;
  const primes = getPrimesUpTo100k();
  // Stage 1: fast B1=1500 across 10 deterministic seeds (99.9% chance of hitting Legendre=-1)
  // Stage 2: deeper B1Max on first 4 seeds if stage 1 didn't split
  const stages = [
    { bound: Math.min(1500, B1Max), seeds: [3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n, 11n, 12n, 13n, 14n, 15n, 16n, 17n, 18n, 19n, 20n, 43n, 59n, 97n, 131n] },
    ...(B1Max > 1500 ? [{ bound: B1Max, seeds: [3n, 4n, 5n, 6n, 7n, 8n] }] : []),
  ];

  for (const stage of stages) {
    for (const seed of stage.seeds) {
      if (checkStop()) return null;
      let v = seed;
      for (let i = 0; i < primes.length; i++) {
        const pNum = primes[i];
        if (pNum > stage.bound) break;
        if ((i & 31) === 0 && checkStop()) return null;
        const p = BigInt(pNum);
        let pk = p;
        while (pk * p <= BigInt(stage.bound)) pk *= p;
        v = lucasV(v, pk, n);
        if (pNum <= 100 || (i & 31) === 31 || pNum >= stage.bound - 50) {
          const g = bigGcd(modNorm(v - 2n, n), n);
          if (g > 1n && g < n) {
            return { p: g, q: n / g, base: Number(seed), boundB1: stage.bound };
          }
          if (g === n) break;
        }
      }
    }
  }
  return null;
}

/**
 * Attack E: Lenstra ECM Stage 1 (Montgomery x-only ladder + Suyama parameterization).
 * Deterministic multi-curve sequence sigma = 6, 7, ...; zero randomness.
 */
function montDouble(X, Z, a24, n) {
  const u = modNorm(X + Z, n);
  const v = modNorm(X - Z, n);
  const u2 = (u * u) % n;
  const v2 = (v * v) % n;
  const diff = modNorm(u2 - v2, n);
  const X2 = (u2 * v2) % n;
  const Z2 = (diff * modNorm(v2 + ((a24 * diff) % n), n)) % n;
  return [X2, Z2];
}

function montAdd(X1, Z1, X2, Z2, Xd, Zd, n) {
  const u = (modNorm(X1 - Z1, n) * modNorm(X2 + Z2, n)) % n;
  const v = (modNorm(X1 + Z1, n) * modNorm(X2 - Z2, n)) % n;
  const add = modNorm(u + v, n);
  const sub = modNorm(u - v, n);
  const X3 = (Zd * ((add * add) % n)) % n;
  const Z3 = (Xd * ((sub * sub) % n)) % n;
  return [X3, Z3];
}

function montLadder(X, Z, k, a24, n) {
  let R0x = X, R0z = Z;
  let [R1x, R1z] = montDouble(X, Z, a24, n);
  const bits = k.toString(2);
  for (let i = 1; i < bits.length; i++) {
    if (bits[i] === "1") {
      [R0x, R0z] = montAdd(R0x, R0z, R1x, R1z, X, Z, n);
      [R1x, R1z] = montDouble(R1x, R1z, a24, n);
    } else {
      [R1x, R1z] = montAdd(R0x, R0z, R1x, R1z, X, Z, n);
      [R0x, R0z] = montDouble(R0x, R0z, a24, n);
    }
  }
  return [R0x, R0z];
}

export function ecmStage1Factor(n, opts = {}) {
  if (n <= 3n) return null;
  if ((n & 1n) === 0n) return { p: 2n, q: n / 2n, curve: 0, B1: 0 };
  const B1 = Math.min(20000, Math.max(200, Number(opts.B1) || 4000));
  const maxCurves = Math.min(64, Math.max(1, Number(opts.maxCurves) || 18));
  const checkStop = typeof opts.checkStop === "function" ? opts.checkStop : () => false;
  const primes = getPrimesUpTo100k();

  for (let c = 0; c < maxCurves; c++) {
    if (checkStop()) return null;
    const sigma = BigInt(6 + c);
    const u = modNorm(sigma * sigma - 5n, n);
    const v = modNorm(4n * sigma, n);
    const diff = modNorm(v - u, n);
    const u3 = powMod(u, 3n, n);
    const v3 = powMod(v, 3n, n);
    const denom = (4n * u3 * v) % n;
    const invRes = tryModInv(denom, n);
    if (!invRes.ok) {
      if (invRes.gcd > 1n && invRes.gcd < n) return { p: invRes.gcd, q: n / invRes.gcd, curve: c + 1, B1 };
      continue;
    }
    const num = (powMod(diff, 3n, n) * modNorm(3n * u + v, n)) % n;
    const a24 = (num * invRes.inv) % n;
    let Qx = u3;
    let Qz = v3;

    for (let i = 0; i < primes.length; i++) {
      const pNum = primes[i];
      if (pNum > B1) break;
      if ((i & 31) === 0 && checkStop()) return null;
      const p = BigInt(pNum);
      let pk = p;
      while (pk * p <= BigInt(B1)) pk *= p;
      [Qx, Qz] = montLadder(Qx, Qz, pk, a24, n);
      if (pNum <= 100 || (i & 31) === 31 || pNum >= B1 - 50) {
        const g = bigGcd(Qz, n);
        if (g > 1n && g < n) {
          return { p: g, q: n / g, curve: c + 1, B1 };
        }
        if (g === n) break;
      }
    }
  }
  return null;
}

/**
 * Attack F: Bellcore RSA-CRT Fault Signature Attack (Boneh-DeMillo-Lipton 1997).
 * - Mode 1: Given (n, e, sigFault, m): gcd(sigFault^e - m mod n, n) = p.
 * - Mode 2: Given (n, sigValid, sigFault): gcd(sigValid - sigFault, n) = p.
 */
export function bellcoreCrtFaultAttack(n, e, { sigFault, sigValid, msg } = {}) {
  if (n === undefined || n <= 3n) return null;
  if (sigValid !== undefined && sigFault !== undefined) {
    const g = bigGcd(modNorm(sigValid - sigFault, n), n);
    if (g > 1n && g < n) return { p: g, q: n / g, mode: "sig_diff" };
  }
  if (e !== undefined && sigFault !== undefined && msg !== undefined) {
    const diff = modNorm(powMod(sigFault, e, n) - modNorm(msg, n), n);
    const g = bigGcd(diff, n);
    if (g > 1n && g < n) return { p: g, q: n / g, mode: "sig_e_minus_m" };
  }
  return null;
}

// ============================================================
// 4. Unified 26-Attack RsaCtfTool Catalog & Built-in Verified Presets
// ============================================================

export const RSA_CTF_ATTACK_CATALOG = Object.freeze([
  // Direct & Structural
  { id: "param_advisory", group: "direct", engine: "smart", nameZh: "参数与结构弱点审计", nameEn: "Parameter & Structural Audit", defaultOn: true },
  { id: "known_secret_decrypt", group: "direct", engine: "smart", nameZh: "已知私钥/因子/φ 直接解密", nameEn: "Known Secret / Factor / φ Direct Decrypt", defaultOn: true },
  { id: "bellcore_crt_fault", group: "direct", engine: "workbench", nameZh: "Bellcore RSA-CRT 故障签名分解", nameEn: "Bellcore RSA-CRT Fault Signature Attack", defaultOn: true },
  // Multi-key / Multi-cipher
  { id: "batch_gcd", group: "multi", engine: "smart", nameZh: "多公钥 Batch GCD 共素因子", nameEn: "Multi-Key Batch GCD Shared Prime", defaultOn: true },
  { id: "common_modulus", group: "multi", engine: "smart", nameZh: "共模与广义小 gcd 共模攻击", nameEn: "Common Modulus & Small-GCD Attack", defaultOn: true },
  { id: "hastad_broadcast", group: "multi", engine: "smart", nameZh: "Håstad 低指数广播攻击", nameEn: "Håstad Broadcast Attack", defaultOn: true },
  { id: "linear_pad_diff", group: "multi", engine: "smart", nameZh: "e=3 连续线性填充差分攻击", nameEn: "e=3 Linear-Padding Finite-Difference", defaultOn: true },
  { id: "franklin_reiter", group: "multi", engine: "smart", nameZh: "Franklin-Reiter 相关消息多项式 GCD", nameEn: "Franklin-Reiter Related-Message GCD", defaultOn: true },
  // Factorization (RsaCtfTool Core)
  { id: "small_q", group: "factor", engine: "workbench", nameZh: "Small-q 小素数试除与多素数分解 (≤100k)", nameEn: "Small-q Trial Division & Multi-Prime (<=100k)", defaultOn: true },
  { id: "novelty_mersenne_primes", group: "factor", engine: "workbench", nameZh: "Mersenne / Fermat / 2^k±c / 特殊 CTF 素数", nameEn: "Mersenne / Fermat / 2^k±c / Novelty Primes", defaultOn: true },
  { id: "fermat", group: "factor", engine: "smart", nameZh: "Fermat 相近素数分解", nameEn: "Fermat Close-Primes Factorization", defaultOn: true },
  { id: "small_fractions", group: "factor", engine: "workbench", nameZh: "Small Fractions 推广 Fermat (p/q ≈ a/b)", nameEn: "Small Fractions Generalized Fermat (p/q ≈ a/b)", defaultOn: true },
  { id: "pollard_pm1", group: "factor", engine: "smart", nameZh: "Pollard p-1 光滑素因子分解", nameEn: "Pollard p-1 Smooth Factorization", defaultOn: true },
  { id: "williams_pp1", group: "factor", engine: "workbench", nameZh: "Williams p+1 Lucas 序列分解", nameEn: "Williams p+1 Lucas-Sequence Factorization", defaultOn: true },
  { id: "pollard_rho", group: "factor", engine: "smart", nameZh: "Pollard Rho (Floyd + Brent) 分解", nameEn: "Pollard Rho (Floyd + Brent) Factorization", defaultOn: true },
  { id: "ecm_stage1", group: "factor", engine: "workbench", nameZh: "Lenstra ECM 椭圆曲线分解 (Montgomery 阶段 1)", nameEn: "Lenstra ECM Stage-1 (Montgomery Curve)", defaultOn: true },
  // Exponent & Key Leak
  { id: "small_e", group: "exponent", engine: "smart", nameZh: "小公钥指数 e 开根攻击", nameEn: "Small Public Exponent Root Attack", defaultOn: true },
  { id: "prime_power_gcd_phi", group: "exponent", engine: "smart", nameZh: "素数幂 (p^k) 与小 gcd(e, φ) 求解", nameEn: "Prime-Power (p^k) & Small gcd(e, φ) Solver", defaultOn: true },
  { id: "dp_dq_leak", group: "exponent", engine: "smart", nameZh: "dp / dq CRT 私钥碎片泄露", nameEn: "dp / dq CRT Exponent Leakage", defaultOn: true },
  { id: "wiener", group: "exponent", engine: "smart", nameZh: "Wiener 连分数小私钥攻击 (d < N^0.25)", nameEn: "Wiener Continued-Fraction Attack (d < N^0.25)", defaultOn: true },
  { id: "partial_key_exposure", group: "exponent", engine: "smart", nameZh: "部分私钥 d 泄露攻击 (MSB/LSB)", nameEn: "Partial Private Key d Exposure (MSB/LSB)", defaultOn: true },
  { id: "boneh_durfee", group: "exponent", engine: "smart", nameZh: "Boneh-Durfee 二元格真求解 (d < N^0.292)", nameEn: "Boneh-Durfee Lattice Solver (d < N^0.292)", defaultOn: true },
  { id: "roca_fingerprint", group: "exponent", engine: "smart", nameZh: "ROCA 漏洞指纹与演示分解 (CVE-2017-15361)", nameEn: "ROCA Vulnerability Audit (CVE-2017-15361)", defaultOn: true },
  // Coppersmith Lattice
  { id: "coppersmith_partial_p", group: "lattice", engine: "smart", nameZh: "Coppersmith 部分 p (MSB/LSB) 格分解", nameEn: "Coppersmith Partial-p (MSB/LSB) Lattice", defaultOn: true },
  { id: "coppersmith_short_pad", group: "lattice", engine: "smart", nameZh: "Coppersmith Short Pad 短填充结式格攻击", nameEn: "Coppersmith Short-Pad Resultant Lattice", defaultOn: true },
  { id: "coppersmith_stereotyped", group: "lattice", engine: "smart", nameZh: "Coppersmith 已知前后缀小根攻击", nameEn: "Coppersmith Stereotyped Message Lattice", defaultOn: true },
]);

export const RSA_CTF_PRESETS = Object.freeze([
  {
    id: "common_modulus",
    labelZh: "共模攻击 (e1=17, e2=65537)",
    labelEn: "Common Modulus",
    raw: [
      "n = 1000000000000000000000000000000000000112000000000000000000000000000000000002607",
      "e1 = 17",
      "c1 = 251033905062295240452509139456376480136371880295841010870868283198576153215524",
      "e2 = 65537",
      "c2 = 187264593584083515794338723632637525825387527961042014670967708528125454241969",
    ].join("\n"),
  },
  {
    id: "franklin_reiter",
    labelZh: "Franklin-Reiter 相关消息",
    labelEn: "Franklin-Reiter Related",
    raw: [
      "n = 1400000000000000000000000000000000000359600000000000000000000000000000000002739",
      "e = 3",
      "c1 = 22817419639855341545122935420970425729690661643204239889039891374548527052101",
      "c2 = 357059389096209621465748078509277185494520263857727847907267339978346166932954",
      "hint = delta:12345",
    ].join("\n"),
  },
  {
    id: "small_q_multiprime",
    labelZh: "Small-q 多素数分解",
    labelEn: "Small-q Multi-Prime",
    raw: [
      "# Multi-prime RSA: 10007 * 10009 * 10037 * p_big",
      "n = 1005306552331000000000000000000000000000000000000001396370801187759",
      "e = 65537",
      "c = 399311114116965695408641481999359857036701642383055066075900165909",
    ].join("\n"),
  },
  {
    id: "williams_pp1",
    labelZh: "Williams p+1 光滑分解",
    labelEn: "Williams p+1 Smooth",
    raw: [
      "# p+1 is 41-smooth (Lucas V-sequence factorization)",
      "n = 301207760891937899000000000000000000000000023440891575893283113877",
      "e = 65537",
      "c = 286245811346478415567746216663115220473145920675132381985246373436",
    ].join("\n"),
  },
  {
    id: "small_fractions",
    labelZh: "Small Fractions (p/q ≈ 3/7)",
    labelEn: "Small Fractions (3/7)",
    raw: [
      "n = 210000000000000000000000000000000000020000000000000000000000000000000000000459",
      "e = 65537",
      "c = 7108603595581717612454884509381009585244053336699969922769858239725116765118",
    ].join("\n"),
  },
  {
    id: "bellcore_crt_fault",
    labelZh: "Bellcore RSA-CRT 故障签名",
    labelEn: "Bellcore CRT Fault",
    raw: [
      "n = 1870000000000000000000000000000000000315000000000000000000000000000000000011223",
      "e = 65537",
      "m = 1337",
      "s_fault = 1577042972668241563427931254285775250011110044964711076296801466487677084014535",
      "c = 1513868057982260141234770543422723386998683229839745169456439703231873820361002",
    ].join("\n"),
  },
  {
    id: "wiener",
    labelZh: "Wiener 小私钥 d",
    labelEn: "Wiener Small-d",
    raw: [
      "n = 1500000000000000000000000000000000000524500000000000000000000000000000000013803",
      "e = 327534464887386305093576123838478260694683070048642072606356027607996737590513",
      "c = 1088207399463306069126678031951706541949661816007879701244692566013829658623444",
    ].join("\n"),
  },
  {
    id: "dp_leak",
    labelZh: "dp 碎片泄露分解",
    labelEn: "dp CRT Leak",
    raw: [
      "n = 1870000000000000000000000000000000000315000000000000000000000000000000000011223",
      "e = 65537",
      "dp = 1504908677540931077101484657521705296321",
      "c = 346744953497946748361113849170620366918247947166606941907028016956608728412744",
    ].join("\n"),
  },
  {
    id: "mersenne_prime",
    labelZh: "Mersenne 梅森素数因子",
    labelEn: "Mersenne Prime Factor",
    raw: [
      "# M_89 = 2^89 - 1 divides n",
      "n = 6189700196426901374495621110000000007648612532724722028464239005627",
      "e = 65537",
      "c = 2814764988245111344270203496197624318121485408185042771658860524851",
    ].join("\n"),
  },
  {
    id: "ecm_stage1",
    labelZh: "Lenstra ECM 椭圆曲线分解",
    labelEn: "Lenstra ECM Stage-1",
    raw: [
      "# 42-bit prime factor (> 100,000) * 186-bit prime",
      "n = 219914671236100000000000000000000000000000000002171996854137034530487",
      "e = 65537",
      "c = 77585373818433615266244962707878777129932333325581805438596316862714",
    ].join("\n"),
  },
]);

// ============================================================
// 5. Multi-File & Free-Text Input Aggregator
// ============================================================

function parseBigOpt(val) {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val === "bigint") return val;
  const r = parseFlexibleBigInt(val);
  return r.ok ? r.value : undefined;
}

function extractFaultVars(rawText, parsedVars = null) {
  const out = {};
  if (parsedVars) {
    if (typeof parsedVars.sFault === "bigint") out.sigFault = parsedVars.sFault;
    if (typeof parsedVars.sValid === "bigint") out.sigValid = parsedVars.sValid;
    if (typeof parsedVars.m === "bigint") out.msg = parsedVars.m;
  }
  const text = preprocessMultilineAssignText(String(rawText || ""));
  const grab = (re) => {
    const m = re.exec(text);
    return m ? parseBigOpt(m[1]) : undefined;
  };
  if (out.sigFault === undefined) out.sigFault = grab(/(?:^|[\s,;{])(?:s_fault|sig_fault|sfault|sig2|s_bad|fault_sig)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  if (out.sigValid === undefined) out.sigValid = grab(/(?:^|[\s,;{])(?:s_valid|sig_valid|s_ok|sig_ok|sig1|s_good)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  if (out.msg === undefined) out.msg = grab(/(?:^|[\s,;{])(?:m|msg|message|m_int)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  return out;
}

function normalizeInlineKvText(text) {
  if (typeof text !== "string" || !text.trim()) return text;
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[") || trimmed.includes("-----BEGIN")) return text;
  return text.split(/\r?\n/).map((line) => {
    if (/[()"'[\]{}]/.test(line)) return line;
    const matches = line.match(/(?:^|\s)[a-zA-Z_][a-zA-Z0-9_]*\s*[:=]\s*(?:0[xXbBoO][0-9a-fA-F_]+|\d[0-9_]*)/g);
    if (!matches || matches.length < 2) return line;
    return line.replace(/\s+(?=[a-zA-Z_][a-zA-Z0-9_]*\s*[:=]\s*(?:0[xXbBoO][0-9a-fA-F_]+|\d[0-9_]*))/g, "\n");
  }).join("\n");
}

/**
 * Aggregate free-paste text + uploaded key files (.pem/.pub/.der/.key) + ciphertext files (.enc/.bin/.txt)
 * into a unified parsed structure consumable by both smartAudit & workbench-exclusive attacks.
 */
export function parseWorkbenchInputs(input) {
  if (typeof input === "string" || input instanceof Uint8Array || ArrayBuffer.isView(input)) {
    const normalized = typeof input === "string" ? normalizeInlineKvText(input) : input;
    const base = parseCryptoParams(normalized);
    const faultVars = typeof normalized === "string" ? extractFaultVars(normalized, base.vars) : {};
    return { ...base, faultVars, sourceFiles: [] };
  }
  const obj = input && typeof input === "object" ? input : {};
  const textParts = [];
  if (typeof obj.text === "string" && obj.text.trim()) textParts.push(obj.text.trim());
  const sourceFiles = [];
  const extraGroups = [];
  const cipherValues = [];

  for (const kf of Array.isArray(obj.keyFiles) ? obj.keyFiles : []) {
    if (!kf) continue;
    sourceFiles.push({ role: "key", name: kf.name || "key" });
    if (kf.bytes instanceof Uint8Array && kf.bytes.length) {
      const parsedBin = parseCryptoParams(kf.bytes);
      if (parsedBin.groups.length) {
        for (const g of parsedBin.groups) extraGroups.push({ ...g, source: `file:${kf.name || "key"}` });
        continue;
      }
    }
    if (typeof kf.text === "string" && kf.text.trim()) {
      const parsedTxt = parseCryptoParams(kf.text);
      if (parsedTxt.groups.length) {
        for (const g of parsedTxt.groups) extraGroups.push({ ...g, source: `file:${kf.name || "key"}` });
      } else {
        textParts.push(kf.text.trim());
      }
    }
  }

  for (const cf of Array.isArray(obj.cipherFiles) ? obj.cipherFiles : []) {
    if (!cf) continue;
    sourceFiles.push({ role: "cipher", name: cf.name || "cipher.bin" });
    if (cf.bytes instanceof Uint8Array && cf.bytes.length) {
      // Check if it looks like plain ASCII decimal/hex/base64 text or raw ciphertext bytes
      const isTextLike = cf.bytes.every((b) => (b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d);
      if (isTextLike && typeof cf.text === "string") {
        const trimmed = cf.text.trim();
        const parsedInt = parseBigOpt(trimmed);
        if (parsedInt !== undefined) {
          cipherValues.push({ c: parsedInt, name: cf.name });
          continue;
        }
        if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed) && trimmed.replace(/\s+/g, "").length >= 16) {
          try {
            const raw = Uint8Array.from(atob(trimmed.replace(/\s+/g, "")), (ch) => ch.charCodeAt(0));
            cipherValues.push({ c: bytesToBigEndian(raw), name: cf.name });
            continue;
          } catch { /* fallthrough to raw bytes */ }
        }
      }
      cipherValues.push({ c: bytesToBigEndian(cf.bytes), name: cf.name });
    } else if (typeof cf.text === "string" && cf.text.trim()) {
      const parsedInt = parseBigOpt(cf.text.trim());
      if (parsedInt !== undefined) cipherValues.push({ c: parsedInt, name: cf.name });
      else textParts.push(cf.text.trim());
    }
  }

  const combinedText = normalizeInlineKvText(textParts.join("\n"));
  const base = combinedText ? parseCryptoParams(combinedText) : { ok: false, vars: {}, rawVars: {}, groups: [], pemKeys: [], warnings: [], errors: [] };
  const mergedGroups = [...base.groups, ...extraGroups].map((g, idx) => ({ ...g, index: idx }));

  // Pair uploaded ciphertext files onto existing groups (or create new groups if only one key was provided)
  if (cipherValues.length) {
    if (mergedGroups.length === 0) {
      cipherValues.forEach((cv, idx) => mergedGroups.push({ index: idx, source: `cipher:${cv.name}`, c: cv.c }));
    } else if (mergedGroups.length === 1 && cipherValues.length > 1) {
      const tpl = mergedGroups[0];
      mergedGroups[0] = { ...tpl, c: tpl.c ?? cipherValues[0].c };
      for (let i = 1; i < cipherValues.length; i++) {
        mergedGroups.push({ ...tpl, index: mergedGroups.length, source: `cipher:${cipherValues[i].name}`, c: cipherValues[i].c });
      }
    } else {
      for (let i = 0; i < cipherValues.length; i++) {
        if (i < mergedGroups.length && mergedGroups[i].c === undefined) {
          mergedGroups[i].c = cipherValues[i].c;
        } else if (i >= mergedGroups.length) {
          mergedGroups.push({ index: mergedGroups.length, source: `cipher:${cipherValues[i].name}`, c: cipherValues[i].c });
        }
      }
    }
  }

  const faultVars = {
    ...extractFaultVars(combinedText, base.vars),
    ...(obj.sigFault !== undefined ? { sigFault: parseBigOpt(obj.sigFault) } : {}),
    ...(obj.sigValid !== undefined ? { sigValid: parseBigOpt(obj.sigValid) } : {}),
    ...(obj.msg !== undefined ? { msg: parseBigOpt(obj.msg) } : {}),
  };

  return {
    ok: base.ok || mergedGroups.length > 0,
    vars: base.vars || {},
    rawVars: base.rawVars || {},
    groups: mergedGroups,
    pemKeys: base.pemKeys || [],
    warnings: base.warnings || [],
    errors: mergedGroups.length ? [] : (base.errors || []),
    faultVars,
    sourceFiles,
  };
}

// ============================================================
// 6. Full Orchestration Engine (runRsaCtfWorkbench)
// ============================================================

function decryptWithFactors(groups, targetN, factorList) {
  const counts = new Map();
  for (const f of factorList) counts.set(f.toString(), (counts.get(f.toString()) || 0) + 1);
  let phi = 1n;
  for (const [fs, exp] of counts.entries()) {
    const fv = BigInt(fs);
    phi *= (fv ** BigInt(exp - 1)) * (fv - 1n);
  }
  const plaintexts = [];
  let recoveredD;
  for (const g of groups) {
    if (g.n !== targetN) continue;
    if (g.e === undefined) continue;
    const inv = tryModInv(g.e, phi);
    if (!inv.ok) continue;
    recoveredD = recoveredD ?? inv.inv;
    if (g.c !== undefined) {
      const m = powMod(g.c, inv.inv, targetN);
      if (powMod(m, g.e, targetN) === modNorm(g.c, targetN)) {
        plaintexts.push(buildPlaintextRecord(g.index, m));
      }
    }
  }
  return { phi, d: recoveredD, plaintexts };
}

export function recommendWorkbenchAttacks(input) {
  const parsed = parseWorkbenchInputs(input);
  const smartRec = recommendRsaAttacks(parsed);
  const smartMap = new Map((smartRec.attacks || []).map((a) => [a.id, a]));
  const hasAnyN = parsed.groups.some((g) => g.n !== undefined && g.n > 3n);
  const hasBellcore = hasAnyN && (
    (parsed.faultVars.sigFault !== undefined && parsed.faultVars.msg !== undefined) ||
    (parsed.faultVars.sigFault !== undefined && parsed.faultVars.sigValid !== undefined)
  );

  const attacks = RSA_CTF_ATTACK_CATALOG.map((meta) => {
    if (smartMap.has(meta.id)) {
      const s = smartMap.get(meta.id);
      return { ...meta, readiness: s.readiness, priority: s.priority, reason: s.reason, missingParams: s.missingParams || [] };
    }
    if (meta.id === "bellcore_crt_fault") {
      return {
        ...meta,
        readiness: hasBellcore ? "high_hit" : "missing_param",
        priority: hasBellcore ? 97 : 50,
        reason: hasBellcore
          ? "Fault signature (s_fault + m or s_valid) detected; gcd(s_fault^e - m, n) ready."
          : "Requires (n, e, m, s_fault) or (n, s_valid, s_fault).",
        missingParams: hasBellcore ? [] : ["s_fault", "m or s_valid"],
      };
    }
    if (meta.id === "small_q") {
      return { ...meta, readiness: hasAnyN ? "ready" : "missing_param", priority: 89, reason: "Fast trial division up to 100,000 + multi-prime factorization.", missingParams: hasAnyN ? [] : ["n"] };
    }
    if (meta.id === "novelty_mersenne_primes") {
      return { ...meta, readiness: hasAnyN ? "ready" : "missing_param", priority: 88, reason: "Checks Mersenne, Fermat, 2^k±c and novelty CTF prime factors.", missingParams: hasAnyN ? [] : ["n"] };
    }
    if (meta.id === "small_fractions") {
      return { ...meta, readiness: hasAnyN ? "ready" : "missing_param", priority: 64, reason: "Generalized Fermat for close prime ratios p/q ≈ a/b.", missingParams: hasAnyN ? [] : ["n"] };
    }
    if (meta.id === "williams_pp1") {
      return { ...meta, readiness: hasAnyN ? "ready" : "missing_param", priority: 59, reason: "Lucas V-sequence factorization when p + 1 is B1-smooth.", missingParams: hasAnyN ? [] : ["n"] };
    }
    if (meta.id === "ecm_stage1") {
      return { ...meta, readiness: hasAnyN ? "ready" : "missing_param", priority: 54, reason: "Montgomery Lenstra ECM Stage 1 (bounded deterministic curves).", missingParams: hasAnyN ? [] : ["n"] };
    }
    return { ...meta, readiness: hasAnyN ? "ready" : "missing_param", priority: 50, reason: "" };
  });

  const rank = { high_hit: 3, ready: 2, missing_param: 1 };
  attacks.sort((a, b) => (rank[b.readiness] - rank[a.readiness]) || (b.priority - a.priority));
  return {
    groups: parsed.groups,
    advisories: smartRec.advisories || [],
    attacks,
    sourceFiles: parsed.sourceFiles || [],
    parsed,
  };
}

export function runRsaCtfWorkbench(input, opts = {}) {
  const t0 = nowMs();
  const maxMs = Math.min(60000, Math.max(100, Number(opts.maxMs) || 8000));
  const deadline = t0 + maxMs;
  const signal = opts.signal;
  const checkStop = () => Boolean(signal?.aborted) || nowMs() >= deadline;

  const rec = recommendWorkbenchAttacks(input);
  const parsed = rec.parsed;
  const groups = parsed.groups;

  if (!groups.length) {
    return {
      ok: false,
      summary: "未从输入解析出有效 RSA 参数、PEM/DER 公私钥或密文文件。",
      groups: [],
      advisories: [],
      recommendation: rec,
      diagnostics: [],
      recovered: { plaintexts: [] },
      keyExports: null,
      elapsedMs: Number((nowMs() - t0).toFixed(2)),
    };
  }

  const catalogMap = new Map(RSA_CTF_ATTACK_CATALOG.map((c) => [c.id, c]));
  const selectedIds = Array.isArray(opts.selectedAttacks) && opts.selectedAttacks.length
    ? opts.selectedAttacks.filter((id) => catalogMap.has(id))
    : RSA_CTF_ATTACK_CATALOG.map((c) => c.id);
  const selectedSet = new Set(selectedIds);

  const diagnostics = [];
  const recovered = { plaintexts: [] };
  const plainByGroup = new Map();
  const factoredMap = new Map();

  const recordFactor = (nVal, factorList, extra = {}) => {
    const clean = factorList.filter((f) => f > 1n);
    if (!clean.length) return;
    if (clean.reduce((a, b) => a * b, 1n) !== nVal) return;
    const dec = decryptWithFactors(groups, nVal, clean);
    factoredMap.set(nVal.toString(), { factors: clean, ...dec, ...extra });
    if (clean.length === 2 && recovered.p === undefined) {
      recovered.p = clean[0];
      recovered.q = clean[1];
    }
    if (!recovered.factors) recovered.factors = clean;
    if (dec.phi !== undefined && recovered.phi === undefined) recovered.phi = dec.phi;
    if (dec.d !== undefined && recovered.d === undefined) recovered.d = dec.d;
    for (const pt of dec.plaintexts) {
      if (!plainByGroup.has(pt.groupIndex)) plainByGroup.set(pt.groupIndex, pt);
    }
  };

  const allSolved = () => {
    const withC = groups.filter((g) => g.c !== undefined);
    if (withC.length) return withC.every((g) => plainByGroup.has(g.index));
    const withN = groups.filter((g) => g.n !== undefined && g.n > 3n);
    return withN.length > 0 && withN.every((g) => factoredMap.has(g.n.toString()));
  };

  const pushDiag = (id, status, reason, started, groupIndices = []) => {
    const meta = catalogMap.get(id) || { id, nameZh: id, nameEn: id, group: "other" };
    diagnostics.push({
      attackId: id,
      nameZh: meta.nameZh,
      nameEn: meta.nameEn,
      group: meta.group,
      groupIndices,
      status,
      reason,
      elapsedMs: Number((nowMs() - started).toFixed(2)),
    });
  };

  // Phase 1: Fast workbench-exclusive algebraic & structural attacks before heavy lattice/rho
  const runFastPre = (id) => {
    if (!selectedSet.has(id)) return;
    const stepT = nowMs();
    if (allSolved()) { pushDiag(id, "skipped_recovered", "Target already recovered and verified.", stepT); return; }
    if (checkStop()) { pushDiag(id, signal?.aborted ? "cancelled" : "not_found_in_budget", "Budget/signal limit reached.", stepT); return; }

    if (id === "bellcore_crt_fault") {
      let applicable = false, hit = false;
      const used = [];
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredMap.has(g.n.toString())) continue;
        if (parsed.faultVars.sigFault === undefined) continue;
        applicable = true;
        const r = bellcoreCrtFaultAttack(g.n, g.e, parsed.faultVars);
        if (r && r.p * r.q === g.n) {
          recordFactor(g.n, [r.p, r.q]);
          used.push(g.index);
          hit = true;
          pushDiag(id, "verified_recovered", `Bellcore RSA-CRT fault (${r.mode}) split n into p, q.`, stepT, used);
          return;
        }
      }
      pushDiag(id, applicable ? "not_found_in_budget" : "not_applicable", applicable ? "Fault signature did not yield non-trivial GCD." : "Requires (n, e, m, s_fault) or (n, s_valid, s_fault).", stepT);
      return;
    }

    if (id === "small_q") {
      let applicable = false, hit = false;
      const used = [];
      let detail = "No prime factor <= 100,000 divides n.";
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredMap.has(g.n.toString())) continue;
        applicable = true;
        const r = smallQMultiPrimeFactor(g.n, { checkStop });
        if (r && r.factors.length >= 2) {
          used.push(g.index);
          if (r.complete) {
            recordFactor(g.n, r.factors);
            hit = true;
            detail = `Small-q factored n completely into ${r.factors.length} prime factor(s).`;
          } else {
            recordFactor(g.n, r.factors);
            hit = true;
            detail = `Small-q stripped ${r.factors.length - 1} small prime factor(s); remaining cofactor may be composite.`;
          }
        }
      }
      pushDiag(id, hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable", detail, stepT, used);
      return;
    }

    if (id === "novelty_mersenne_primes") {
      let applicable = false, hit = false;
      const used = [];
      let detail = "No Mersenne, Fermat, 2^k±c or novelty prime factor divides n.";
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredMap.has(g.n.toString())) continue;
        applicable = true;
        const r = noveltyMersenneFactor(g.n);
        if (r && r.p * r.q === g.n) {
          recordFactor(g.n, [r.p, r.q]);
          used.push(g.index);
          hit = true;
          detail = `Matched ${r.kind} and factored n.`;
        }
      }
      pushDiag(id, hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable", detail, stepT, used);
    }
  };

  const runSmartSlice = (ids, budgetCap) => {
    const active = ids.filter((id) => selectedSet.has(id));
    if (!active.length) return;
    if (allSolved() && !active.includes("param_advisory")) {
      for (const id of active) pushDiag(id, "skipped_recovered", "Target already recovered and verified.", nowMs());
      return;
    }
    const remMs = Math.max(150, Math.floor(deadline - nowMs()));
    const sliceMs = budgetCap ? Math.min(remMs, budgetCap) : remMs;
    const subRes = analyzeRsaWeaknesses(parsed, { selectedAttacks: active, maxMs: sliceMs, signal });
    for (const d of subRes.diagnostics || []) {
      const meta = catalogMap.get(d.attackId);
      diagnostics.push({
        attackId: d.attackId,
        nameZh: d.nameZh || meta?.nameZh || d.attackName,
        nameEn: d.nameEn || meta?.nameEn || d.attackName,
        group: meta?.group || "other",
        groupIndices: d.groupIndices || [],
        status: d.status,
        reason: d.reason,
        elapsedMs: d.elapsedMs ?? 0,
      });
    }
    const sRec = subRes.recovered || {};
    if (sRec.p !== undefined && recovered.p === undefined) recovered.p = sRec.p;
    if (sRec.q !== undefined && recovered.q === undefined) recovered.q = sRec.q;
    if (sRec.factors && !recovered.factors) recovered.factors = sRec.factors;
    if (sRec.phi !== undefined && recovered.phi === undefined) recovered.phi = sRec.phi;
    if (sRec.d !== undefined && recovered.d === undefined) recovered.d = sRec.d;
    if (sRec.p !== undefined && sRec.q !== undefined) {
      const prod = sRec.p * sRec.q;
      if (!factoredMap.has(prod.toString())) factoredMap.set(prod.toString(), { factors: [sRec.p, sRec.q], d: sRec.d, phi: sRec.phi });
    }
    for (const pt of sRec.plaintexts || []) {
      if (!plainByGroup.has(pt.groupIndex)) {
        plainByGroup.set(pt.groupIndex, pt.bytes ? pt : { ...pt, bytes: bigToMinBytes(pt.mBigInt) });
      }
    }
  };

  // Phase 1: Millisecond-grade algebraic, multi-key, leak & structural attacks
  runSmartSlice([
    "param_advisory", "known_secret_decrypt", "batch_gcd", "dp_dq_leak",
    "common_modulus", "hastad_broadcast", "linear_pad_diff", "franklin_reiter",
    "small_e", "prime_power_gcd_phi", "wiener", "partial_key_exposure", "roca_fingerprint",
  ], Math.max(800, Math.floor(maxMs * 0.45)));

  // Phase 1b: Bellcore RSA-CRT fault signature attack (instant GCD)
  runFastPre("bellcore_crt_fault");

  // Phase 1c: Explicitly-hinted Coppersmith & Boneh-Durfee lattice attacks BEFORE blind general factoring
  // (Instant not_applicable when hints/huge-e are absent; prevents blind Rho/ECM from starving hinted Coppersmith!)
  runSmartSlice(["boneh_durfee", "coppersmith_partial_p", "coppersmith_short_pad", "coppersmith_stereotyped"], Math.max(1000, Math.floor(maxMs * 0.35)));

  // Phase 2: Fast offline factorization matrix (Small-q -> Mersenne/Novelty -> Fermat -> Small Fractions -> p-1 -> Williams p+1 -> Rho -> ECM)
  runFastPre("small_q");
  runFastPre("novelty_mersenne_primes");
  runSmartSlice(["fermat"], Math.max(350, Math.floor(maxMs * 0.14)));

  // Phase 2b & 3: Post-smart workbench-exclusive factorers with bounded per-step time budgets
  const runPostFactor = (id, stepBudgetMs) => {
    if (!selectedSet.has(id)) return;
    const stepT = nowMs();
    if (allSolved()) { pushDiag(id, "skipped_recovered", "Target already recovered and verified.", stepT); return; }
    if (checkStop()) { pushDiag(id, signal?.aborted ? "cancelled" : "not_found_in_budget", "Time budget exhausted.", stepT); return; }

    const stepDeadline = Math.min(deadline, stepT + stepBudgetMs);
    const stepCheckStop = () => checkStop() || nowMs() >= stepDeadline;

    let applicable = false, hit = false;
    const used = [];
    let detail = "";
    for (const g of groups) {
      if (g.n === undefined || g.n <= 3n || factoredMap.has(g.n.toString())) continue;
      applicable = true;
      let res = null;
      if (id === "small_fractions") {
        res = smallFractionsFactor(g.n, { checkStop: stepCheckStop });
        if (res) detail = `Small Fractions (p/q ≈ ${res.ratio}, step=${res.step}) factored n.`;
      } else if (id === "williams_pp1") {
        res = williamsPp1Factor(g.n, { checkStop: stepCheckStop, B1: 15000 });
        if (res) detail = `Williams p+1 (Lucas seed P=${res.base}, B1=${res.boundB1}) factored smooth p+1 factor.`;
      } else if (id === "ecm_stage1") {
        res = ecmStage1Factor(g.n, { checkStop: stepCheckStop, B1: 4000, maxCurves: 18 });
        if (res) detail = `Lenstra ECM Stage-1 (curve #${res.curve}, B1=${res.B1}) factored n.`;
      }
      if (res && res.p > 1n && res.q > 1n && res.p * res.q === g.n) {
        recordFactor(g.n, [res.p, res.q]);
        used.push(g.index);
        hit = true;
        break;
      }
    }
    if (!detail) {
      detail = !applicable ? "No unfactored composite modulus remaining."
        : signal?.aborted ? "Cancelled by AbortSignal."
        : `No factor found within ${id} offline budget.`;
    }
    pushDiag(id, hit ? "verified_recovered" : signal?.aborted ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", detail, stepT, used);
  };

  runPostFactor("small_fractions", Math.max(400, Math.floor(maxMs * 0.14)));
  runSmartSlice(["pollard_pm1"], Math.max(400, Math.floor(maxMs * 0.14)));
  runPostFactor("williams_pp1", Math.max(500, Math.floor(maxMs * 0.18)));
  runSmartSlice(["pollard_rho"], Math.max(400, Math.floor(maxMs * 0.16)));
  runPostFactor("ecm_stage1", Math.max(600, Math.floor(maxMs * 0.25)));

  recovered.plaintexts = [...plainByGroup.values()].sort((a, b) => a.groupIndex - b.groupIndex);

  // Build RFC 8017 PKCS#1 / PKCS#8 private key PEM whenever prime factors + e are recovered
  let keyExports = null;
  const g0 = groups.find((g) => g.n !== undefined && g.e !== undefined) || groups[0];
  if (g0 && g0.e !== undefined && (recovered.factors?.length >= 2 || (recovered.p !== undefined && recovered.q !== undefined))) {
    try {
      keyExports = buildRsaPrivateKeyPem({
        n: g0.n,
        e: g0.e,
        d: recovered.d,
        p: recovered.p,
        q: recovered.q,
        factors: recovered.factors,
      });
    } catch { keyExports = null; }
  }

  const totalMs = Number((nowMs() - t0).toFixed(2));
  const hasSecret = recovered.plaintexts.length > 0 || recovered.p !== undefined || recovered.d !== undefined || Boolean(recovered.factors?.length);
  const flags = recovered.plaintexts.flatMap((pt) => pt.flags || []);
  const summary = recovered.plaintexts.length
    ? `成功恢复并验算 ${recovered.plaintexts.length} 组明文${flags.length ? ` (${flags.join(", ")})` : ""}${keyExports ? " + PKCS#1 私钥 PEM" : ""} · ${totalMs} ms`
    : (recovered.p !== undefined || recovered.d !== undefined || recovered.factors?.length)
      ? `成功分解/恢复 RSA 私钥材料${keyExports ? "（已生成 PKCS#1/PKCS#8 PEM）" : ""} · ${totalMs} ms`
      : `预算内（${totalMs} ms）未恢复秘密；已执行 ${diagnostics.length} 项离线攻击诊断`;

  return {
    ok: hasSecret,
    summary,
    groups,
    advisories: rec.advisories || [],
    recommendation: rec,
    diagnostics,
    recovered,
    keyExports,
    elapsedMs: totalMs,
  };
}

// ============================================================
// 7. Report Formatter & Official Operation Registration
// ============================================================

function jsonSafe(value) {
  return JSON.stringify(value, (_k, v) => {
    if (typeof v === "bigint") return v.toString();
    if (v instanceof Uint8Array) return bytesToHex(v);
    return v;
  }, 2);
}

export function formatRsaCtfReport(res, recOnly = false) {
  const lines = [
    "=== RSA CTF 独立攻击工作台 (RsaCtfTool Offline Workbench) ===",
    `参数组：${res.groups?.length || 0} | 模式：${recOnly ? "仅预检排序" : "26 向量自动编排攻击"} | 耗时：${res.elapsedMs ?? 0} ms`,
    `结论：${res.summary || ""}`,
    "",
  ];
  const recList = (res.recommendation?.attacks || []).filter((a) => a.readiness !== "missing_param");
  lines.push("--- 1. 可执行攻击预检 ---");
  if (!recList.length) lines.push("  (未检测到足够参数；请提供 n / e / c / PEM 公钥或密文文件)");
  for (const a of recList.slice(0, 12)) {
    lines.push(`  [${a.readiness}] ${a.id} · ${a.nameZh} — ${a.reason}`);
  }
  if (!recOnly) {
    lines.push("", "--- 2. 实际执行轨迹 ---");
    for (const d of res.diagnostics || []) {
      lines.push(`  [${d.status}] ${d.attackId} · ${d.nameZh} (${d.elapsedMs} ms) — ${d.reason}`);
    }
    lines.push("", "--- 3. 已验证恢复结果 ---");
    const rec = res.recovered || {};
    if (rec.p !== undefined) lines.push(`  p = ${rec.p}`);
    if (rec.q !== undefined) lines.push(`  q = ${rec.q}`);
    if (rec.factors && rec.factors.length > 2) lines.push(`  factors = [${rec.factors.join(", ")}]`);
    if (rec.phi !== undefined) lines.push(`  φ(n) = ${rec.phi}`);
    if (rec.d !== undefined) lines.push(`  d = ${rec.d}`);
    for (const pt of rec.plaintexts || []) {
      lines.push(`  [明文 组 #${pt.groupIndex + 1}] m = ${pt.mBigInt}`);
      lines.push(`    hex   = 0x${pt.mHex}`);
      if (pt.utf8 !== undefined) lines.push(`    utf8  = ${pt.utf8}`);
      if (pt.ascii !== undefined && pt.ascii !== pt.utf8) lines.push(`    ascii = ${pt.ascii}`);
      if (pt.flags?.length) lines.push(`    flags = ${pt.flags.join(", ")}`);
    }
    if (res.keyExports?.pkcs1Pem) {
      lines.push("", "--- 4. 恢复私钥 PEM (PKCS#1, RFC 8017) ---", res.keyExports.pkcs1Pem);
    }
    if (!rec.p && !rec.d && !(rec.factors?.length) && !(rec.plaintexts?.length)) {
      lines.push("  (未在预算内恢复秘密；纯前端离线不含 FactorDB 联网查表与 Yafu/CADO-NFS GNFS)");
    }
  }
  return lines.join("\n");
}

const TE = new TextEncoder();

register({
  id: "rsaCtfWorkbench",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  actionModes: [
    { when: { mode: "recommend" }, verbs: { run: "analyze" }, actionKind: "analyze" },
  ],
  tags: ["domain:cryptography", "purpose:cryptanalysis", "math:number-theory", "data:text"],
  cat: "crypto",
  name: "RSA CTF 独立攻击工作台",
  desc: "对标 RsaCtfTool 的纯前端离线 RSA 攻击工作台：支持多 PEM/DER 公钥与密文文件解析、26 类纯 JS 攻击自动编排（Batch GCD、共模、Håstad、Franklin-Reiter、Small-q 多素数、Mersenne/特殊素数、Fermat、Small Fractions、Pollard p-1/Rho、Williams p+1、Lenstra ECM、Bellcore CRT 故障、Wiener、Boneh-Durfee、Partial-d、ROCA、Coppersmith）及 PKCS#1/PKCS#8 私钥 PEM 与明文导出。",
  acceptsBytes: true,
  noAuto: true,
  params: [
    {
      key: "mode",
      label: "运行模式",
      labelKey: "op.rsaCtfWorkbench.param.mode",
      type: "select",
      default: "attack",
      options: [
        { value: "attack", label: "26 向量自动编排攻破", labelKey: "op.rsaCtfWorkbench.param.mode.attack" },
        { value: "recommend", label: "仅解析与攻击预检排序", labelKey: "op.rsaCtfWorkbench.param.mode.recommend" },
      ],
    },
    {
      key: "selectedAttacks",
      label: "指定攻击向量（可选，逗号分隔）",
      labelKey: "op.rsaCtfWorkbench.param.selectedAttacks",
      type: "text",
      default: "",
      placeholder: "留空跑全部 26 项；如 small_q,williams_pp1,ecm_stage1,bellcore_crt_fault",
    },
    {
      key: "maxMs",
      label: "总时间预算（ms）",
      labelKey: "op.rsaCtfWorkbench.param.maxMs",
      type: "number",
      default: 8000,
      min: 100,
      max: 60000,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.rsaCtfWorkbench.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读诊断报告", labelKey: "op.rsaCtfWorkbench.param.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.rsaCtfWorkbench.param.outputFormat.json" },
        { value: "pem", label: "仅输出恢复私钥 PEM", labelKey: "op.rsaCtfWorkbench.param.outputFormat.pem" },
      ],
    },
  ],
  run: (text, params = {}) => {
    const rawInput = params?.rawBytes != null ? params.rawBytes : text;
    const mode = String(params.mode || "attack") === "recommend" ? "recommend" : "attack";
    const outputFormat = ["report", "json", "pem"].includes(String(params.outputFormat)) ? String(params.outputFormat) : "report";
    const selectedRaw = String(params.selectedAttacks || "").trim();
    const selectedAttacks = selectedRaw ? selectedRaw.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean) : undefined;
    const maxMs = Math.min(60000, Math.max(100, Number(params.maxMs) || 8000));

    if (mode === "recommend") {
      const rec = recommendWorkbenchAttacks(rawInput);
      const summaryRes = { ...rec, summary: `已识别 ${rec.groups.length} 组参数`, recommendation: rec, diagnostics: [], recovered: { plaintexts: [] }, elapsedMs: 0 };
      return outputFormat === "json" ? jsonSafe({ groups: rec.groups, advisories: rec.advisories, attacks: rec.attacks }) : formatRsaCtfReport(summaryRes, true);
    }

    const res = runRsaCtfWorkbench(rawInput, { selectedAttacks, maxMs, signal: params.signal });
    if (outputFormat === "pem") {
      if (!res.keyExports?.pkcs1Pem) throw new Error("当前预算内未能恢复完整素因子，无法导出 PKCS#1 私钥 PEM。");
      return {
        text: res.keyExports.pkcs1Pem,
        files: [{ name: "recovered_rsa_private.pem", mime: "application/x-pem-file", bytes: TE.encode(res.keyExports.pkcs1Pem + "\n") }],
      };
    }
    if (outputFormat === "json") {
      return jsonSafe({
        ok: res.ok,
        summary: res.summary,
        elapsedMs: res.elapsedMs,
        groups: res.groups,
        advisories: res.advisories,
        diagnostics: res.diagnostics,
        recovered: res.recovered,
        pkcs1Pem: res.keyExports?.pkcs1Pem || null,
      });
    }
    const report = formatRsaCtfReport(res, false);
    const files = [];
    if (res.keyExports?.pkcs1Pem) {
      files.push({ name: "recovered_rsa_private.pem", mime: "application/x-pem-file", bytes: TE.encode(res.keyExports.pkcs1Pem + "\n") });
    }
    if (res.recovered?.plaintexts?.[0]?.bytes) {
      files.push({ name: "recovered_plaintext.bin", mime: "application/octet-stream", bytes: res.recovered.plaintexts[0].bytes });
    }
    return files.length ? { text: report, files } : report;
  },
});

export { parseCryptoParams };

export default {
  RSA_CTF_ATTACK_CATALOG,
  RSA_CTF_PRESETS,
  parseWorkbenchInputs,
  recommendWorkbenchAttacks,
  runRsaCtfWorkbench,
  buildRsaPrivateKeyPem,
  smallQMultiPrimeFactor,
  noveltyMersenneFactor,
  smallFractionsFactor,
  williamsPp1Factor,
  ecmStage1Factor,
  bellcoreCrtFaultAttack,
  formatRsaCtfReport,
};
