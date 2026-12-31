/**
 * rsaSmartAudit.js — RSA parameter & weakness smart auditor, attack recommender,
 * and automated verified cryptanalysis engine.
 *
 * Pure ES module with zero UI/DOM deps and zero RNG consumption (100% deterministic).
 * Reuses existing primitives across rsatool.js, rsatoolExt.js, rsaBatchGcd.js,
 * rsaHastad.js, rsaPollardPm1.js, lllAttack.js, rsaKeyCheck.js, bigmath.js,
 * primeGen.js, bytesIo.js, and registry.js.
 */

import { register } from "./registry.js";
import { hexToBytes, decodeUtf8Lossless } from "./bytesIo.js";
import {
  bigGcd,
  egcd,
  isqrt,
  iroot,
  smallEAttack,
  commonModulusAttack,
  wienerAttack,
  fermatFactor,
  pollardRho,
  crt,
} from "./rsatool.js";
import {
  dpLeakFactor,
  dpDqLeak,
  coppersmithStereotyped,
  coppersmithFactorPCore,
  coppersmithShortPadCore,
} from "./rsatoolExt.js";
import { batchGcdAttack } from "./rsaBatchGcd.js";
import { hastadAttack } from "./rsaHastad.js";
import { pollardPm1 } from "./rsaPollardPm1.js";
import { lllReduce } from "./lllAttack.js";
import { rsaKeyWarnings } from "./rsaKeyCheck.js";
import { smallPrimesList, isPrimeBigInt, bitLenOf } from "./bigmath.js";
import { modPow as fastModPow } from "./primeGen.js";
import {
  parseFlexibleBigInt,
  parseFlexibleBytes,
  parseCryptoParams,
} from "./cryptoParamParser.js";
import {
  bonehDurfeeAttackCore,
  partialKeyExposureLsbCore,
  partialKeyExposureMsbCore,
  rocaDetectCore,
  rocaDemoFactorCore,
} from "./rsaAdvancedAttacks.js";

// ============================================================
// Deterministic math & verification utilities
// ============================================================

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
  const [g, x] = egcd(r, m);
  if (g !== 1n) return { ok: false, gcd: g };
  return { ok: true, inv: modNorm(x, m) };
}

function modInv(a, m) {
  const res = tryModInv(a, m);
  if (!res.ok) throw new Error(`No modular inverse (gcd=${res.gcd})`);
  return res.inv;
}

function bigToMinBytes(v) {
  if (v <= 0n) return new Uint8Array([0]);
  let h = v.toString(16);
  if (h.length % 2) h = "0" + h;
  return hexToBytes(h);
}

function stripPkcs1v15Padding(bytes) {
  // Big-endian integer drops leading 0x00, so EM starts with 0x02 <PS >= 8 nonzero> 0x00 <msg>
  if (bytes.length >= 11 && bytes[0] === 0x02) {
    let i = 1;
    while (i < bytes.length && bytes[i] !== 0x00) i++;
    if (i >= 9 && i < bytes.length - 1 && bytes[i] === 0x00) {
      return bytes.subarray(i + 1);
    }
  }
  if (bytes.length >= 12 && bytes[0] === 0x00 && bytes[1] === 0x02) {
    let i = 2;
    while (i < bytes.length && bytes[i] !== 0x00) i++;
    if (i >= 10 && i < bytes.length - 1 && bytes[i] === 0x00) {
      return bytes.subarray(i + 1);
    }
  }
  return null;
}

const FLAG_PATTERNS = [
  /(?:flag|ctf|CTF|FLAG|picoCTF|HTB|DASCTF|ACTF|NSSCTF|SUCTF|QWB)\{[^}\r\n]{1,200}\}/g,
  /[A-Za-z0-9_]{2,16}\{[^}\r\n]{2,200}\}/g,
];

function extractFlagsFromText(s) {
  if (!s) return [];
  const found = [];
  const seen = new Set();
  for (const re of FLAG_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(s)) !== null) {
      if (!seen.has(m[0])) {
        seen.add(m[0]);
        found.push(m[0]);
      }
    }
  }
  return found;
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

function buildPlaintextEntry(groupIndex, mBigInt) {
  const bytes = bigToMinBytes(mBigInt);
  let mHex = mBigInt.toString(16);
  if (mHex.length % 2) mHex = "0" + mHex;
  if (mBigInt === 0n) mHex = "00";

  const candidates = [bytes];
  const unpadded = stripPkcs1v15Padding(bytes);
  if (unpadded) candidates.push(unpadded);

  let utf8;
  let ascii;
  const flags = [];
  const flagSeen = new Set();

  for (const cand of candidates) {
    if (ascii === undefined && isPrintableAsciiBytes(cand)) {
      ascii = String.fromCharCode(...cand);
    }
    const dec = decodeUtf8Lossless(cand);
    if (dec.ok) {
      // Avoid polluting utf8 with binary containing embedded NUL bytes unless unpadded
      const hasNul = cand.includes(0x00);
      if (utf8 === undefined && !hasNul) {
        utf8 = dec.text;
      }
      for (const fl of extractFlagsFromText(dec.text)) {
        if (!flagSeen.has(fl)) { flagSeen.add(fl); flags.push(fl); }
      }
    }
  }

  // Fallback for binary-padded plaintexts (e.g., short-pad or custom framing): scan printable ASCII runs for flags
  if (flags.length === 0) {
    let cur = "";
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (b >= 0x20 && b <= 0x7e) {
        cur += String.fromCharCode(b);
      } else {
        if (cur.length >= 6) {
          for (const fl of extractFlagsFromText(cur)) {
            if (!flagSeen.has(fl)) { flagSeen.add(fl); flags.push(fl); }
          }
        }
        cur = "";
      }
    }
    if (cur.length >= 6) {
      for (const fl of extractFlagsFromText(cur)) {
        if (!flagSeen.has(fl)) { flagSeen.add(fl); flags.push(fl); }
      }
    }
  }

  const out = { groupIndex, mBigInt, mHex, bytes, flags };
  if (utf8 !== undefined) out.utf8 = utf8;
  if (ascii !== undefined) out.ascii = ascii;
  return out;
}

function scorePlaintextEntry(entry) {
  let score = 0;
  if (entry.flags && entry.flags.length) score += 1000;
  if (entry.ascii !== undefined) score += 100;
  if (entry.utf8 !== undefined) score += 50;
  // Prefer shorter non-garbage integers
  score -= Math.min(40, entry.mHex.length / 4);
  return score;
}

// ============================================================
// Input normalization
// ============================================================

function toBigOpt(val) {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val === "bigint") return val;
  const parsed = parseFlexibleBigInt(val);
  return parsed.ok ? parsed.value : undefined;
}

function normalizeAuditInput(input) {
  if (typeof input === "string" || input instanceof Uint8Array || ArrayBuffer.isView(input)) {
    return parseCryptoParams(input);
  }
  if (input && typeof input === "object") {
    if (Array.isArray(input.groups) && input.vars && typeof input.vars === "object") {
      // Already parsed by parseCryptoParams (or matching structured object)
      const groups = input.groups.map((g, idx) => ({
        index: g.index ?? idx,
        source: g.source || `input:${idx}`,
        ...g,
        ...(g.n !== undefined ? { n: toBigOpt(g.n) } : {}),
        ...(g.e !== undefined ? { e: toBigOpt(g.e) } : {}),
        ...(g.c !== undefined ? { c: toBigOpt(g.c) } : {}),
        ...(g.p !== undefined ? { p: toBigOpt(g.p) } : {}),
        ...(g.q !== undefined ? { q: toBigOpt(g.q) } : {}),
        ...(g.d !== undefined ? { d: toBigOpt(g.d) } : {}),
        ...(g.phi !== undefined ? { phi: toBigOpt(g.phi) } : {}),
        ...(g.dp !== undefined ? { dp: toBigOpt(g.dp) } : {}),
        ...(g.dq !== undefined ? { dq: toBigOpt(g.dq) } : {}),
      }));
      return {
        ok: true,
        vars: { ...input.vars },
        rawVars: input.rawVars ? { ...input.rawVars } : {},
        groups,
        pemKeys: Array.isArray(input.pemKeys) ? input.pemKeys : [],
        warnings: Array.isArray(input.warnings) ? [...input.warnings] : [],
        errors: Array.isArray(input.errors) ? [...input.errors] : [],
      };
    }
    // Plain object { n, e, c, ... } or { groups: [...] }
    const OBJ_KEY_ALIAS = {
      p_high: "pHigh", phigh: "pHigh", p_msb: "pHigh", pmsb: "pHigh",
      p_low: "pLow", plow: "pLow", p_lsb: "pLow", plsb: "pLow",
      d_low: "dLow", dlow: "dLow", d_lsb: "dLow", dlsb: "dLow",
      d_high: "dHigh", dhigh: "dHigh", d_msb: "dHigh", dmsb: "dHigh",
      known_bits: "knownBits", knownbits: "knownBits", lsb_bits: "knownBits", msb_bits: "knownBits",
      unknown_low_bits: "unknownBits", unknownlowbits: "unknownBits",
      unknown_high_bits: "unknownBits", unknownhighbits: "unknownBits",
      unknown_bits: "unknownBits", unknownbits: "unknownBits",
      low_bits: "unknownBits", lowbits: "unknownBits",
      high_bits: "unknownBits", highbits: "unknownBits",
      k_bits: "unknownBits", kbits: "unknownBits",
      p_bits: "pBits", pbits: "pBits",
      unknown_bytes: "unknownBytes", unknownbytes: "unknownBytes",
      pad_bits: "padBits", padbits: "padBits",
      delta_shift_bits: "deltaShiftBits", deltashiftbits: "deltaShiftBits", delta_bits: "deltaShiftBits",
      delta_base: "deltaBase", deltabase: "deltaBase", d0: "deltaBase",
      known_prefix: "knownPrefix", known_suffix: "knownSuffix",
      counters: "counter", offsets: "counter", offset: "counter",
      delta: "b", diff: "b",
    };
    const NUM_KEYS = new Set(["unknownBytes", "unknownBits", "knownBits", "pBits", "beta", "padBits", "deltaShiftBits"]);
    const vars = {};
    const numberedC = [];
    let counterList = null;
    for (const [rawK, v] of Object.entries(input)) {
      if (rawK === "groups" || rawK === "text") continue;
      if (v === undefined || v === null) continue;
      if (typeof v === "string" && !v.trim()) continue;
      const k = OBJ_KEY_ALIAS[rawK.toLowerCase()] || rawK;
      if ((k === "counter" || /^counter\d+$/i.test(rawK)) && Array.isArray(v)) {
        const arr = v.map(toBigOpt).filter((x) => x !== undefined);
        if (arr.length) counterList = arr;
        continue;
      }
      if ((rawK === "cs" || rawK === "ciphers" || rawK === "c_list") && Array.isArray(v)) {
        v.forEach((item, idx) => {
          const bi = toBigOpt(item);
          if (bi !== undefined) numberedC.push({ idx, c: bi });
        });
        continue;
      }
      const cm = /^c(?:_?\d+)?_(\d+)$/i.exec(rawK) || /^c(\d+)$/i.exec(rawK);
      if (cm) {
        const bi = toBigOpt(v);
        if (bi !== undefined) numberedC.push({ idx: Number(cm[1]), c: bi });
        continue;
      }
      if (typeof v === "bigint") vars[k] = v;
      else if (["knownPrefix", "knownSuffix", "hint"].includes(k)) {
        if (k === "hint") vars[k] = toBigOpt(v) ?? v;
        else vars[k] = v;
      } else if (NUM_KEYS.has(k)) {
        const num = Number(v);
        if (Number.isFinite(num)) vars[k] = num;
      } else if (k === "factors" && Array.isArray(v)) {
        vars.factors = v.map(toBigOpt).filter((x) => x !== undefined);
      } else {
        const bi = toBigOpt(v);
        if (bi !== undefined) vars[k] = bi;
      }
    }
    if (vars.unknownBits === undefined && typeof vars.k === "bigint" && vars.k > 0n && vars.k <= 512n && (vars.pHigh !== undefined || vars.pLow !== undefined)) {
      vars.unknownBits = Number(vars.k);
    }
    if (counterList && counterList.length >= 2 && vars.b === undefined) {
      vars.a = vars.a ?? 1n;
      vars.b = counterList[1] - counterList[0];
    }

    let groups;
    if (Array.isArray(input.groups)) {
      groups = input.groups.map((g, idx) => ({
        index: idx,
        source: `input:${idx}`,
        n: toBigOpt(g.n) ?? vars.n,
        e: toBigOpt(g.e) ?? vars.e,
        c: toBigOpt(g.c),
        p: toBigOpt(g.p) ?? vars.p,
        q: toBigOpt(g.q) ?? vars.q,
        d: toBigOpt(g.d) ?? vars.d,
        phi: toBigOpt(g.phi) ?? vars.phi,
        dp: toBigOpt(g.dp) ?? vars.dp,
        dq: toBigOpt(g.dq) ?? vars.dq,
        b: toBigOpt(g.b) ?? vars.b,
        a: toBigOpt(g.a) ?? vars.a,
        ...(g.counter !== undefined ? { counter: toBigOpt(g.counter) } : {}),
      }));
    } else if (numberedC.length >= 2 || (vars.c !== undefined && numberedC.length >= 1)) {
      numberedC.sort((a, b) => a.idx - b.idx);
      const cItems = vars.c !== undefined ? [vars.c, ...numberedC.map((x) => x.c)] : numberedC.map((x) => x.c);
      groups = cItems.map((cVal, idx) => {
        const g = { index: idx, source: `input:${idx}`, ...vars, c: cVal };
        if (counterList && idx < counterList.length) {
          g.counter = counterList[idx];
          if (idx > 0) {
            g.a = 1n;
            g.b = counterList[idx] - counterList[idx - 1];
          }
        }
        return g;
      });
    } else {
      const single = { index: 0, source: "input:0", ...vars };
      if (single.c === undefined && numberedC.length === 1) single.c = numberedC[0].c;
      groups = [single];
    }
    return { ok: true, vars, rawVars: {}, groups, pemKeys: [], warnings: [], errors: [] };
  }
  return {
    ok: false,
    vars: {},
    rawVars: {},
    groups: [],
    pemKeys: [],
    warnings: [],
    errors: ["Unsupported input type; expected text, Uint8Array, or parameter object."],
  };
}

// ============================================================
// Factorization / Prime-Power / Small-gcd(e, phi) helpers
// ============================================================

/** Detect exact integer power n = base^k (k >= 2) and prime base if prime power. */
function detectPerfectPower(n) {
  if (n < 4n) return null;
  const maxK = Math.min(bitLenOf(n), 256);
  let curBase = n;
  let totalK = 1;
  // Repeatedly extract prime power exponents (e.g., p^4 -> (p^2)^2 -> p^4)
  for (let pass = 0; pass < 10; pass++) {
    let split = false;
    const limit = Math.min(bitLenOf(curBase), maxK);
    for (let k = 2; k <= limit; k++) {
      const r = iroot(curBase, k);
      if (r ** BigInt(k) === curBase) {
        curBase = r;
        totalK *= k;
        split = true;
        break;
      }
    }
    if (!split) break;
  }
  if (totalK < 2) return null;
  return { base: curBase, k: totalK, isPrimePower: isPrimeBigInt(curBase) };
}

/** Decompose known composite factor list down to prime powers { prime, exp }[]. */
function normalizePrimePowerFactors(rawFactors, n) {
  let prod = 1n;
  for (const f of rawFactors) prod *= f;
  if (prod !== n) return null;

  const counts = new Map();
  const stack = [...rawFactors];
  const primes = smallPrimesList();

  while (stack.length) {
    let t = stack.pop();
    if (t <= 1n) continue;
    if (isPrimeBigInt(t)) {
      const k = t.toString();
      counts.set(k, (counts.get(k) || 0) + 1);
      continue;
    }
    const pw = detectPerfectPower(t);
    if (pw) {
      if (pw.isPrimePower) {
        const k = pw.base.toString();
        counts.set(k, (counts.get(k) || 0) + pw.k);
        continue;
      }
      for (let i = 0; i < pw.k; i++) stack.push(pw.base);
      continue;
    }
    // Quick small-prime strip (< 100000)
    let stripped = false;
    for (let i = 0; i < primes.length; i++) {
      const pb = BigInt(primes[i]);
      if (pb * pb > t) break;
      if (t % pb === 0n) {
        while (t % pb === 0n) {
          const k = pb.toString();
          counts.set(k, (counts.get(k) || 0) + 1);
          t /= pb;
        }
        if (t > 1n) stack.push(t);
        stripped = true;
        break;
      }
    }
    if (!stripped) {
      // Unfactored composite factor (treated as pseudo-prime only if needed; mark unfactored)
      return {
        complete: false,
        items: [...counts.entries()].map(([p, exp]) => ({ p: BigInt(p), exp })),
        unfactored: t,
      };
    }
  }

  const items = [...counts.entries()]
    .map(([p, exp]) => ({ p: BigInt(p), exp }))
    .sort((a, b) => (a.p < b.p ? -1 : a.p > b.p ? 1 : 0));
  return { complete: true, items };
}

function totientFromFactorItems(items) {
  let phi = 1n;
  for (const { p, exp } of items) {
    phi *= (p ** BigInt(exp - 1)) * (p - 1n);
  }
  return phi;
}

function factorSmallIntList(val) {
  const out = [];
  let x = val;
  for (let p = 2n; p * p <= x; p += p === 2n ? 1n : 2n) {
    while (x % p === 0n) {
      out.push(p);
      x /= p;
    }
  }
  if (x > 1n) out.push(x);
  return out;
}

/**
 * Baby-Step Giant-Step discrete log for small prime subgroup <zeta> of order r:
 * finds j in [0, r) such that zeta^j === target (mod p).
 */
function bsgsOrderR(zeta, target, r, p) {
  if (target === 1n) return 0n;
  if (r <= 32n) {
    let cur = 1n;
    for (let j = 0n; j < r; j++) {
      if (cur === target) return j;
      cur = (cur * zeta) % p;
    }
    return null;
  }
  const m = isqrt(r) + 1n;
  const table = new Map();
  let cur = 1n;
  for (let j = 0n; j < m; j++) {
    const key = cur.toString();
    if (!table.has(key)) table.set(key, j);
    cur = (cur * zeta) % p;
  }
  const factor = modInv(powMod(zeta, m, p), p);
  let gamma = target;
  for (let i = 0n; i <= m; i++) {
    const hit = table.get(gamma.toString());
    if (hit !== undefined) {
      const ans = i * m + hit;
      if (ans < r) return ans;
    }
    gamma = (gamma * factor) % p;
  }
  return null;
}

/**
 * Adleman-Manders-Miller algorithm: find ALL x mod p such that x^r === y (mod p),
 * where p is prime and r is prime dividing p - 1.
 */
function ammPrimeRoots(y, r, p, maxRoots, checkAbort) {
  const ym = modNorm(y, p);
  if (ym === 0n) return [0n];
  if (powMod(ym, (p - 1n) / r, p) !== 1n) return [];

  let t = p - 1n;
  let s = 0n;
  while (t % r === 0n) {
    t /= r;
    s++;
  }

  let delta = 2n;
  while (delta < p) {
    if (checkAbort()) return null;
    if (powMod(delta, (p - 1n) / r, p) !== 1n) break;
    delta++;
  }
  const zeta = powMod(delta, (p - 1n) / r, p);
  const negTModR = modNorm(-t, r);
  const k = modInv(negTModR, r);
  const alpha = (k * t + 1n) / r;

  let x = powMod(ym, alpha, p);
  if (s > 1n) {
    const g = powMod(delta, t, p);
    let h = powMod(ym, k * t, p);
    while (h !== 1n) {
      if (checkAbort()) return null;
      let m = 1n;
      let cur = h;
      while (m < s) {
        cur = powMod(cur, r, p);
        if (cur === 1n) break;
        m++;
      }
      const target = powMod(h, r ** (m - 1n), p);
      const targetInv = modInv(target, p);
      const j = bsgsOrderR(zeta, targetInv, r, p);
      if (j === null) return [];
      const u = powMod(g, r ** (s - 1n - m), p);
      const ur = powMod(u, r, p);
      x = (x * powMod(u, j, p)) % p;
      h = (h * powMod(ur, j, p)) % p;
    }
  }

  if (powMod(x, r, p) !== ym) return [];
  const roots = [x];
  const limit = Math.min(Number(r), maxRoots);
  let zPow = x;
  for (let i = 1; i < limit; i++) {
    if ((i & 255) === 0 && checkAbort()) return null;
    zPow = (zPow * zeta) % p;
    roots.push(zPow);
  }
  return roots;
}

/** Hensel lift roots of x^e === c (mod p) up to mod p^exp. */
function henselLiftRoots(rootsModP, e, c, p, exp, checkAbort) {
  if (exp === 1) return rootsModP;
  let modCur = p;
  let current = rootsModP;
  for (let step = 2; step <= exp; step++) {
    const modNext = modCur * p;
    const cNext = modNorm(c, modNext);
    const nextRoots = [];
    for (const x of current) {
      if (checkAbort()) return null;
      const fx = modNorm(powMod(x, e, modNext) - cNext, modNext);
      const qPart = fx / modCur;
      const dfx = modNorm(e * powMod(x, e - 1n, p), p);
      if (dfx !== 0n) {
        const invD = modInv(dfx, p);
        const t = modNorm(modNorm(-qPart, p) * invD, p);
        const lifted = modNorm(x + t * modCur, modNext);
        if (powMod(lifted, e, modNext) === cNext) nextRoots.push(lifted);
      } else if (p <= 1000n) {
        for (let t = 0n; t < p; t++) {
          const cand = modNorm(x + t * modCur, modNext);
          if (powMod(cand, e, modNext) === cNext) nextRoots.push(cand);
        }
      }
    }
    current = nextRoots;
    modCur = modNext;
  }
  return current;
}

/**
 * Solve m^e === c (mod n) given prime-power factorization of n, even when
 * gcd(e, phi) > 1 (up to g <= 65537). Also handles prime-power n = p^k.
 */
function solveSmallGcdOrPrimePower(n, e, c, factorItems, checkAbort) {
  const MAX_ROOTS_PER_MOD = 70000;
  const MAX_CRT_TRIALS = 70000;

  const perMod = [];
  for (const { p, exp } of factorItems) {
    if (checkAbort()) return { ok: false, reason: "cancelled_or_timeout" };
    const modPk = p ** BigInt(exp);
    const phiP = p - 1n;
    const cModP = modNorm(c, p);

    if (cModP === 0n) {
      if (exp === 1) {
        perMod.push({ mod: modPk, roots: [0n] });
      } else {
        // c divisible by p -> m divisible by p
        const step = p ** BigInt(Math.ceil(exp / Number(e)));
        const roots0 = [];
        for (let m = 0n; m < modPk && roots0.length < 1024; m += step) {
          if (powMod(m, e, modPk) === modNorm(c, modPk)) roots0.push(m);
        }
        if (!roots0.length) return { ok: false, reason: `No root modulo ${p}^${exp} when p | c` };
        perMod.push({ mod: modPk, roots: roots0 });
      }
      continue;
    }

    // Split e = eCoprime * eShared where every prime dividing eShared divides (p - 1)
    const g0 = bigGcd(e, phiP);
    if (g0 > 65537n) {
      return { ok: false, reason: `gcd(e, p-1) = ${g0} exceeds small-gcd bound (65537)` };
    }
    const gPrimes = g0 === 1n ? [] : [...new Set(factorSmallIntList(g0).map((x) => x.toString()))].map(BigInt);
    let eShared = 1n;
    let eCoprime = e;
    for (const gp of gPrimes) {
      while (eCoprime % gp === 0n) {
        eCoprime /= gp;
        eShared *= gp;
      }
    }

    const invCoprime = modInv(eCoprime, phiP);
    let rootsModP = [powMod(cModP, invCoprime, p)];

    if (eShared > 1n) {
      const primeSeq = factorSmallIntList(eShared);
      for (const r of primeSeq) {
        const nextRoots = [];
        for (const val of rootsModP) {
          const rs = ammPrimeRoots(val, r, p, MAX_ROOTS_PER_MOD, checkAbort);
          if (rs === null) return { ok: false, reason: "cancelled_or_timeout" };
          for (const rt of rs) {
            nextRoots.push(rt);
            if (nextRoots.length >= MAX_ROOTS_PER_MOD) break;
          }
          if (nextRoots.length >= MAX_ROOTS_PER_MOD) break;
        }
        rootsModP = nextRoots;
        if (!rootsModP.length) return { ok: false, reason: `Ciphertext is not an e-th residue modulo ${p}` };
      }
    }

    const lifted = henselLiftRoots(rootsModP, e, c, p, exp, checkAbort);
    if (lifted === null) return { ok: false, reason: "cancelled_or_timeout" };
    if (!lifted.length) return { ok: false, reason: `Hensel lifting failed modulo ${p}^${exp}` };
    perMod.push({ mod: modPk, roots: lifted });
  }

  // Single prime power n = p^k
  if (perMod.length === 1) {
    const valid = perMod[0].roots.filter((m) => powMod(m, e, n) === modNorm(c, n));
    if (!valid.length) return { ok: false, reason: "No verified root modulo prime power" };
    valid.sort((a, b) => scorePlaintextEntry(buildPlaintextEntry(0, b)) - scorePlaintextEntry(buildPlaintextEntry(0, a)));
    return { ok: true, m: valid[0], allCandidatesCount: valid.length };
  }

  // Fast intersection check: if plaintext m < min(mod_i), m itself appears in EVERY root list!
  if (perMod.length >= 2) {
    const sorted = [...perMod].sort((a, b) => a.roots.length - b.roots.length);
    const smallestSet = new Set(sorted[0].roots.map((x) => x.toString()));
    const common = [];
    for (const x of sorted[1].roots) {
      if (smallestSet.has(x.toString())) {
        let inAll = true;
        for (let k = 2; k < sorted.length; k++) {
          if (!sorted[k].roots.includes(x)) { inAll = false; break; }
        }
        if (inAll && powMod(x, e, n) === modNorm(c, n)) common.push(x);
      }
    }
    if (common.length) {
      common.sort((a, b) => scorePlaintextEntry(buildPlaintextEntry(0, b)) - scorePlaintextEntry(buildPlaintextEntry(0, a)));
      return { ok: true, m: common[0], allCandidatesCount: common.length };
    }
  }

  // Full CRT enumeration when product of root counts is within budget
  let total = 1;
  for (const pm of perMod) total *= pm.roots.length;
  const moduli = perMod.map((pm) => pm.mod);
  const M = moduli.reduce((a, b) => a * b, 1n);
  const weights = moduli.map((mi) => {
    const Mi = M / mi;
    return Mi * modInv(Mi, mi);
  });

  let bestM = null;
  let bestScore = -Infinity;
  let trials = 0;
  const cTarget = modNorm(c, n);

  function dfs(idx, acc) {
    if (trials >= MAX_CRT_TRIALS || checkAbort()) return;
    if (idx === perMod.length) {
      trials++;
      const mCand = modNorm(acc, M);
      if (powMod(mCand, e, n) === cTarget) {
        const sc = scorePlaintextEntry(buildPlaintextEntry(0, mCand));
        if (bestM === null || sc > bestScore) {
          bestScore = sc;
          bestM = mCand;
          if (sc >= 900) trials = MAX_CRT_TRIALS; // flag{...} hit -> stop early
        }
      }
      return;
    }
    const w = weights[idx];
    for (const r of perMod[idx].roots) {
      if (trials >= MAX_CRT_TRIALS || checkAbort()) return;
      dfs(idx + 1, acc + r * w);
    }
  }

  dfs(0, 0n);
  if (bestM !== null) {
    return { ok: true, m: bestM, allCandidatesCount: total, testedCount: trials };
  }
  return { ok: false, reason: `CRT combination space (${total}) yielded no verified root within trial cap (${MAX_CRT_TRIALS})` };
}

// ============================================================
// Polynomial arithmetic over Z_n[x] (for Franklin-Reiter) & Z[x] (for Coppersmith)
// ============================================================

function polyTrimMod(a, n) {
  const out = a.map((c) => modNorm(c, n));
  while (out.length && out[out.length - 1] === 0n) out.pop();
  return out;
}

function polyMulMod(a, b, n) {
  if (!a.length || !b.length) return [];
  const res = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0n) continue;
    for (let j = 0; j < b.length; j++) {
      res[i + j] = (res[i + j] + a[i] * b[j]) % n;
    }
  }
  return polyTrimMod(res, n);
}

function polyPowMod(basePoly, exp, n) {
  let res = [1n];
  let b = polyTrimMod(basePoly, n);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = polyMulMod(res, b, n);
    e >>= 1n;
    if (e > 0n) b = polyMulMod(b, b, n);
  }
  return res;
}

function polyRemMod(a, b, n) {
  let r = polyTrimMod(a, n);
  const db = b.length - 1;
  if (db < 0) throw new Error("Polynomial division by zero");
  const lcInvRes = tryModInv(b[db], n);
  if (!lcInvRes.ok) {
    return { factor: lcInvRes.gcd };
  }
  const lcInv = lcInvRes.inv;
  while (r.length - 1 >= db && r.length > 0) {
    const shift = r.length - 1 - db;
    const scale = (r[r.length - 1] * lcInv) % n;
    for (let i = 0; i <= db; i++) {
      r[i + shift] = modNorm(r[i + shift] - scale * b[i], n);
    }
    r = polyTrimMod(r, n);
  }
  return { rem: r };
}

function polyGcdMod(a, b, n) {
  let x = polyTrimMod(a, n);
  let y = polyTrimMod(b, n);
  while (y.length > 0) {
    const step = polyRemMod(x, y, n);
    if (step.factor !== undefined) return { factor: step.factor };
    x = y;
    y = step.rem;
  }
  if (x.length >= 2) {
    const lcInvRes = tryModInv(x[x.length - 1], n);
    if (!lcInvRes.ok) return { factor: lcInvRes.gcd };
    x = x.map((c) => (c * lcInvRes.inv) % n);
  }
  return { gcd: x };
}

function franklinReiterAttack(n, e1, c1, e2, c2, a, b) {
  // g1(x) = x^e1 - c1
  const g1 = new Array(Number(e1) + 1).fill(0n);
  g1[0] = modNorm(-c1, n);
  g1[Number(e1)] = 1n;

  // g2(x) = (a*x + b)^e2 - c2
  const lin = polyTrimMod([b, a], n);
  const g2 = polyPowMod(lin, e2, n);
  if (!g2.length) g2.push(0n);
  g2[0] = modNorm(g2[0] - c2, n);
  const g2Clean = polyTrimMod(g2, n);

  const res = polyGcdMod(g1, g2Clean, n);
  if (res.factor && res.factor > 1n && res.factor < n) {
    return { ok: true, factor: res.factor };
  }
  if (res.gcd && res.gcd.length === 2) {
    const m1 = modNorm(-res.gcd[0], n);
    const m2 = modNorm(a * m1 + b, n);
    if (powMod(m1, e1, n) === modNorm(c1, n) && powMod(m2, e2, n) === modNorm(c2, n)) {
      return { ok: true, m1, m2 };
    }
  }
  return { ok: false };
}

// ============================================================
// Integer polynomial + Sturm isolation for Coppersmith Partial-p
// ============================================================

function polyTrimInt(a) {
  const r = a.slice();
  while (r.length && r[r.length - 1] === 0n) r.pop();
  return r;
}
function polyScaleInt(a, c) { return a.map((x) => x * c); }
function polyMulInt(a, b) {
  if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(0n);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0n) continue;
    for (let j = 0; j < b.length; j++) r[i + j] += a[i] * b[j];
  }
  return polyTrimInt(r);
}
function polyDerivInt(a) {
  const r = [];
  for (let i = 1; i < a.length; i++) r.push(a[i] * BigInt(i));
  return polyTrimInt(r);
}
function polyEvalInt(a, x) {
  let s = 0n;
  for (let i = a.length - 1; i >= 0; i--) s = s * x + a[i];
  return s;
}
function polyPremInt(a, b) {
  let r = polyTrimInt(a);
  const db = b.length - 1;
  if (db < 0) return [];
  const lb = b[db];
  let iters = 0;
  while (r.length - 1 >= db && r.length > 0) {
    const lead = r[r.length - 1];
    r = polyScaleInt(r, lb);
    const shift = r.length - 1 - db;
    const sub = polyScaleInt(b, lead);
    for (let i = 0; i < sub.length; i++) r[i + shift] -= sub[i];
    r = polyTrimInt(r);
    iters++;
  }
  if (lb < 0n && iters % 2 === 1) r = polyScaleInt(r, -1n);
  return r;
}
function sturmChainInt(f) {
  let s0 = polyTrimInt(f);
  if (!s0.length) return [];
  if (s0[s0.length - 1] < 0n) s0 = polyScaleInt(s0, -1n);
  const chain = [s0, polyTrimInt(polyDerivInt(s0))];
  let guard = 0;
  while (guard++ < 256) {
    const last = chain[chain.length - 1];
    if (last.length <= 1) break;
    const r = polyPremInt(chain[chain.length - 2], last);
    const nxt = polyTrimInt(polyScaleInt(r, -1n));
    if (!nxt.length) break;
    chain.push(nxt);
  }
  return chain;
}
function sturmChangesInt(chain, x) {
  let prev = 0n;
  let changes = 0;
  for (const p of chain) {
    const v = polyEvalInt(p, x);
    if (v === 0n) continue;
    const sv = v < 0n ? -1n : 1n;
    if (prev !== 0n && sv !== prev) changes++;
    prev = sv;
  }
  return changes;
}
function isolateRootsInt(chain, lo, hi, maxRoots) {
  const roots = [];
  if (!chain.length || !chain[0].length) return roots;
  const f0 = chain[0];
  const test = (x) => {
    if (x < lo || x > hi) return;
    if (polyEvalInt(f0, x) === 0n && !roots.includes(x)) roots.push(x);
  };
  const rec = (a, b, depth) => {
    if (roots.length >= maxRoots || depth > 256) return;
    if (b - a <= 2n) {
      for (let x = a; x <= b; x++) test(x);
      return;
    }
    const va = sturmChangesInt(chain, a);
    const vb = sturmChangesInt(chain, b);
    if (va <= vb) return;
    const mid = (a + b) >> 1n;
    rec(a, mid, depth + 1);
    rec(mid, b, depth + 1);
  };
  test(lo);
  rec(lo, hi, 0);
  test(hi);
  return roots;
}

function pickPartialPLatticeParams(nBits, lnX, beta, dimCap) {
  const lnN = nBits * Math.LN2;
  const lnB = beta * lnN;
  const lnLll = Math.LN2 / 4;
  const picks = [];
  for (let m = 2; m <= 16; m++) {
    for (let t = 0; t <= m + 4; t++) {
      const w = m + t;
      if (w < 4 || w > dimCap) continue;
      const logDet = (m * (m + 1) / 2) * lnN + (w * (w - 1) / 2) * lnX;
      const rhs = m * lnB - Math.log(w) / 2;
      if (logDet / w + (w - 1) * lnLll < rhs) {
        picks.push({ m, t, w });
      }
    }
  }
  picks.sort((a, b) => a.w - b.w || a.m - b.m);
  return picks;
}

function coppersmithPartialPRun(n, A, X, beta, dimCap, reconstructP, checkAbort) {
  const nBits = bitLenOf(n);
  const lnX = Math.max(1, bitLenOf(X)) * Math.LN2;
  const picks = pickPartialPLatticeParams(nBits, lnX, beta, dimCap);
  const f = polyTrimInt([modNorm(A, n), 1n]); // monic f(x) = x + A

  for (const { m, t, w } of picks.slice(0, 3)) {
    if (checkAbort()) return null;
    const fPows = [[1n]];
    for (let j = 1; j <= m; j++) fPows.push(polyMulInt(fPows[j - 1], f));

    const basis = [];
    for (let j = 0; j < m; j++) {
      const mult = n ** BigInt(m - j);
      const row = new Array(w).fill(0n);
      const poly = fPows[j];
      for (let k = 0; k < poly.length && k < w; k++) {
        row[k] = poly[k] * (X ** BigInt(k)) * mult;
      }
      basis.push(row);
    }
    for (let i = 0; i < t; i++) {
      const row = new Array(w).fill(0n);
      const poly = fPows[m];
      for (let k = 0; k < poly.length && k + i < w; k++) {
        row[k + i] = poly[k] * (X ** BigInt(k + i));
      }
      basis.push(row);
    }

    try {
      lllReduce(basis, { n: 3n, d: 4n }, 150000);
    } catch {
      continue;
    }

    for (let rIdx = 0; rIdx < Math.min(4, basis.length); rIdx++) {
      if (checkAbort()) return null;
      const row = basis[rIdx];
      const g = [];
      let okDiv = true;
      for (let k = 0; k < w; k++) {
        const den = X ** BigInt(k);
        if (row[k] % den !== 0n) { okDiv = false; break; }
        g.push(row[k] / den);
      }
      if (!okDiv) continue;
      const gp = polyTrimInt(g);
      if (gp.length < 2) continue;

      let roots = [];
      if (gp.length === 2) {
        if (gp[1] !== 0n && gp[0] % gp[1] === 0n) roots = [-gp[0] / gp[1]];
      } else {
        const chain = sturmChainInt(gp);
        if (chain.length >= 2) roots = isolateRootsInt(chain, -X, X, 6);
      }
      for (const x0 of roots) {
        const pCand = reconstructP(x0);
        if (pCand > 1n && pCand < n && n % pCand === 0n) {
          return { p: pCand, q: n / pCand, x0, dims: w };
        }
        const gDiv = bigGcd(modNorm(x0 + A, n), n);
        if (gDiv > 1n && gDiv < n) {
          return { p: gDiv, q: n / gDiv, x0, dims: w };
        }
      }
    }
  }
  return null;
}

// ============================================================
// Attack catalog & Recommendation engine
// ============================================================

const ATTACK_CATALOG = [
  { id: "param_advisory", nameZh: "参数与结构弱点审计", nameEn: "Parameter & Structural Audit", basePriority: 100, opId: "rsaWeaknessAudit" },
  { id: "known_secret_decrypt", nameZh: "已知私钥/因子/φ 直接解密", nameEn: "Known Secret / Factor / φ Direct Decryption", basePriority: 98, opId: "rsaParams" },
  { id: "batch_gcd", nameZh: "多模数公共素因子 (Batch GCD)", nameEn: "Shared Prime Factor (Batch GCD)", basePriority: 95, opId: "rsaBatchGcd" },
  { id: "dp_dq_leak", nameZh: "dp/dq CRT 私钥碎片泄露攻击", nameEn: "dp / dq CRT Exponent Leak", basePriority: 92, opId: "rsaDpDqLeak" },
  { id: "common_modulus", nameZh: "共模攻击与广义小 gcd 共模开根", nameEn: "Common Modulus & Small-GCD Attack", basePriority: 90, opId: "rsaCommonModulus" },
  { id: "hastad_broadcast", nameZh: "Håstad 低指数广播攻击", nameEn: "Håstad Broadcast Attack", basePriority: 88, opId: "rsaHastad" },
  { id: "linear_pad_diff", nameZh: "e=3 连续线性填充差分攻击", nameEn: "e=3 Linear-Padding Finite-Difference Attack", basePriority: 87, opId: "rsaWeaknessAudit" },
  { id: "franklin_reiter", nameZh: "Franklin-Reiter 相关消息多项式 GCD", nameEn: "Franklin-Reiter Related-Message Attack", basePriority: 86, opId: "rsaWeaknessAudit" },
  { id: "small_e", nameZh: "小公钥指数 e 开根攻击", nameEn: "Small Public Exponent Root Attack", basePriority: 84, opId: "rsaSmallE" },
  { id: "prime_power_gcd_phi", nameZh: "素数幂模数 (p^k) 与小 gcd(e, φ) 求解", nameEn: "Prime-Power (n=p^k) & Small gcd(e, φ) Solver", basePriority: 82, opId: "rsaWeaknessAudit" },
  { id: "wiener", nameZh: "Wiener 连分数小私钥攻击", nameEn: "Wiener Continued-Fraction Attack", basePriority: 78, opId: "rsaWiener" },
  { id: "partial_key_exposure", nameZh: "部分私钥 d 泄露攻击 (MSB/LSB)", nameEn: "Partial Private Key d Exposure (MSB/LSB)", basePriority: 77, opId: "rsaPartialKeyExposure" },
  { id: "boneh_durfee", nameZh: "Boneh-Durfee 低私钥格求解 (d < N^0.292)", nameEn: "Boneh-Durfee Low-d Lattice Solver (d < N^0.292)", basePriority: 76, opId: "rsaBonehDurfeeSolve" },
  { id: "roca_fingerprint", nameZh: "ROCA 漏洞指纹与演示分解 (CVE-2017-15361)", nameEn: "ROCA Vulnerability Audit & Demo Factor (CVE-2017-15361)", basePriority: 75, opId: "rsaRocaAudit" },
  { id: "coppersmith_partial_p", nameZh: "Coppersmith 部分 p (MSB/LSB) 格分解", nameEn: "Coppersmith Partial-p (MSB/LSB) Attack", basePriority: 74, opId: "rsaCoppersmith" },
  { id: "coppersmith_short_pad", nameZh: "Coppersmith Short Pad 短填充结式格攻击", nameEn: "Coppersmith Short-Pad Resultant Lattice Attack", basePriority: 73, opId: "rsaCoppersmith" },
  { id: "coppersmith_stereotyped", nameZh: "Coppersmith 已知前后缀小根攻击", nameEn: "Coppersmith Stereotyped Message Attack", basePriority: 72, opId: "rsaCoppersmith" },
  { id: "fermat", nameZh: "Fermat 相近素数分解", nameEn: "Fermat Close-Primes Factorization", basePriority: 65, opId: "rsaFermat" },
  { id: "pollard_pm1", nameZh: "Pollard p-1 光滑素因子分解", nameEn: "Pollard p-1 Smooth Factorization", basePriority: 60, opId: "rsaPollardPm1" },
  { id: "pollard_rho", nameZh: "Pollard Rho 分解", nameEn: "Pollard Rho Factorization", basePriority: 55, opId: "rsaPollard" },
];

function collectAdvisories(parsed) {
  const advisories = [];
  const seenKey = new Set();
  const pushAdv = (level, code, message) => {
    const k = `${code}:${message}`;
    if (!seenKey.has(k)) {
      seenKey.add(k);
      advisories.push({ level, code, message });
    }
  };

  for (let i = 0; i < parsed.groups.length; i++) {
    const g = parsed.groups[i];
    const tag = parsed.groups.length > 1 ? `[Group #${i}] ` : "";
    if (g.n !== undefined) {
      if (g.n <= 1n) {
        pushAdv("error", "INVALID_MODULUS", `${tag}Modulus n=${g.n} is invalid (must be > 3).`);
        continue;
      }
      const bits = bitLenOf(g.n);
      if (g.n % 2n === 0n) {
        pushAdv("warn", "EVEN_MODULUS", `${tag}Modulus n is even (2 divides n).`);
      }
      if (isPrimeBigInt(g.n)) {
        pushAdv("warn", "PRIME_MODULUS", `${tag}Modulus n (${bits}-bit) is prime! φ(n) = n - 1 directly yields d.`);
      } else {
        const pp = detectPerfectPower(g.n);
        if (pp) {
          pushAdv("warn", "PERFECT_POWER_MODULUS", `${tag}Modulus n = base^${pp.k}${pp.isPrimePower ? " (prime power)" : ""}.`);
        }
      }
      if (g.e !== undefined) {
        for (const msg of rsaKeyWarnings(g.n, g.e)) {
          const code = g.e < 3n ? "INVALID_EXPONENT" : g.e % 2n === 0n ? "EVEN_EXPONENT" : g.e <= 17n ? "SMALL_EXPONENT" : "WEAK_MODULUS_BITS";
          pushAdv("warn", code, `${tag}${msg}`);
        }
        const eBits = bitLenOf(g.e);
        if (eBits >= Math.floor(bits * 0.7) && g.e > 65537n) {
          pushAdv("warn", "LARGE_EXPONENT_SIGNAL", `${tag}Exponent e (${eBits}-bit) is comparable to n (${bits}-bit); check Wiener (d < n^0.25) / Boneh-Durfee (d < n^0.292).`);
        }
      } else if (bits < 2048) {
        pushAdv("warn", "WEAK_MODULUS_BITS", `${tag}Modulus n is only ${bits} bits (< 2048 bits modern minimum).`);
      }
      if (g.phi !== undefined && g.e !== undefined) {
        const gg = bigGcd(g.e, g.phi);
        if (gg > 1n) {
          pushAdv("warn", "NON_COPRIME_E_PHI", `${tag}gcd(e, φ(n)) = ${gg} > 1 (non-invertible e; root extraction required).`);
        }
      }
      if (g.p !== undefined && g.q !== undefined && g.e !== undefined && g.p * g.q === g.n) {
        const phi = g.p === g.q ? g.p * (g.p - 1n) : (g.p - 1n) * (g.q - 1n);
        const gg = bigGcd(g.e, phi);
        if (gg > 1n) {
          pushAdv("warn", "NON_COPRIME_E_PHI", `${tag}gcd(e, φ(n)) = ${gg} > 1.`);
        }
      }
    }
  }
  return advisories;
}

/**
 * Inspect parsed RSA parameters and rank applicable weakness vectors.
 */
export function recommendRsaAttacks(input) {
  const parsed = normalizeAuditInput(input);
  const advisories = collectAdvisories(parsed);
  const { groups, vars } = parsed;

  const uniqueNs = [];
  for (const g of groups) {
    if (g.n !== undefined && g.n > 1n && !uniqueNs.some((x) => x === g.n)) uniqueNs.push(g.n);
  }
  const hasAnyN = groups.some((g) => g.n !== undefined && g.n > 3n);
  const hasAnyC = groups.some((g) => g.c !== undefined);
  const hasAnyE = groups.some((g) => g.e !== undefined);

  const sameNMap = new Map();
  for (const g of groups) {
    if (g.n === undefined) continue;
    const k = g.n.toString();
    if (!sameNMap.has(k)) sameNMap.set(k, []);
    sameNMap.get(k).push(g);
  }

  const sameEMap = new Map();
  for (const g of groups) {
    if (g.n === undefined || g.e === undefined || g.c === undefined) continue;
    const k = g.e.toString();
    if (!sameEMap.has(k)) sameEMap.set(k, []);
    sameEMap.get(k).push(g);
  }

  const attacks = [];
  const pushRec = (meta, readiness, priority, reason, missingParams) => {
    attacks.push({
      id: meta.id,
      nameZh: meta.nameZh,
      nameEn: meta.nameEn,
      opId: meta.opId || null,
      readiness,
      priority,
      reason,
      ...(missingParams && missingParams.length ? { missingParams } : {}),
    });
  };
  const byId = Object.fromEntries(ATTACK_CATALOG.map((m) => [m.id, m]));

  // 1. param_advisory
  pushRec(
    byId.param_advisory,
    advisories.length ? "high_hit" : hasAnyN ? "ready" : "missing_param",
    byId.param_advisory.basePriority,
    advisories.length ? `${advisories.length} parameter/structure advisory signal(s) detected.` : "Checks modulus size, primality, perfect powers, and exponent sanity.",
    hasAnyN ? [] : ["n"]
  );

  // 2. known_secret_decrypt
  const hasKnownSecret = groups.some((g) =>
    g.d !== undefined || g.phi !== undefined || g.p !== undefined || g.q !== undefined ||
    g.e === 1n || (g.n !== undefined && isPrimeBigInt(g.n))
  ) || Array.isArray(vars.factors) || (typeof vars.hint === "bigint" && vars.n !== undefined && (vars.hint * vars.hint - 4n * vars.n) >= 0n);
  pushRec(
    byId.known_secret_decrypt,
    hasKnownSecret ? "high_hit" : "missing_param",
    byId.known_secret_decrypt.basePriority,
    hasKnownSecret ? "Direct secret/factor/φ/prime-n/e=1 material available for immediate verification & decryption." : "No direct p, q, d, phi, or prime modulus provided.",
    hasKnownSecret ? [] : ["p/q/d/phi"]
  );

  // 3. batch_gcd
  if (uniqueNs.length >= 2) {
    const sharedHits = batchGcdAttack(uniqueNs);
    pushRec(
      byId.batch_gcd,
      sharedHits.length ? "high_hit" : "ready",
      sharedHits.length ? 99 : byId.batch_gcd.basePriority,
      sharedHits.length ? `Detected ${sharedHits.length} modulus pair(s) sharing a non-trivial prime factor!` : `${uniqueNs.length} distinct moduli detected; ready for pairwise GCD.`,
      []
    );
  } else {
    pushRec(byId.batch_gcd, "missing_param", byId.batch_gcd.basePriority, "Requires at least 2 distinct moduli n_i.", ["n2"]);
  }

  // 4. dp_dq_leak
  const hasDpDq = groups.some((g) => (g.dp !== undefined || g.dq !== undefined) && g.n !== undefined && g.e !== undefined);
  pushRec(
    byId.dp_dq_leak,
    hasDpDq ? "high_hit" : "missing_param",
    byId.dp_dq_leak.basePriority,
    hasDpDq ? "dp or dq CRT exponent leak detected alongside (n, e)." : "Requires dp (or dq) with n and e.",
    hasDpDq ? [] : ["dp/dq", "e", "n"]
  );

  // 5. common_modulus
  let hasCommonModPair = false;
  for (const list of sameNMap.values()) {
    const valid = list.filter((g) => g.e !== undefined && g.c !== undefined);
    for (let i = 0; i < valid.length; i++) {
      for (let j = i + 1; j < valid.length; j++) {
        if (valid[i].e !== valid[j].e) hasCommonModPair = true;
      }
    }
  }
  pushRec(
    byId.common_modulus,
    hasCommonModPair ? "high_hit" : "missing_param",
    byId.common_modulus.basePriority,
    hasCommonModPair ? "Multiple ciphertexts share modulus n with distinct exponents e1 != e2." : "Requires same n with two ciphertexts (e1, c1) and (e2, c2).",
    hasCommonModPair ? [] : ["n", "e1/c1", "e2/c2"]
  );

  // 6. hastad_broadcast
  let hastadReady = false;
  let hastadHighHit = false;
  for (const [eStr, list] of sameEMap.entries()) {
    const eVal = BigInt(eStr);
    if (eVal >= 2n && eVal <= 257n) {
      const uniq = new Set(list.map((g) => g.n.toString()));
      if (uniq.size >= Number(eVal)) hastadHighHit = true;
      else if (uniq.size >= 2) hastadReady = true;
    }
  }
  pushRec(
    byId.hastad_broadcast,
    hastadHighHit ? "high_hit" : hastadReady ? "ready" : "missing_param",
    byId.hastad_broadcast.basePriority,
    hastadHighHit ? "At least e distinct-modulus ciphertexts share the same small exponent e." : "Requires e ciphertexts with same small e across distinct coprime moduli.",
    hastadHighHit ? [] : ["e ciphertexts (n_i, c_i)"]
  );

  // 6b. linear_pad_diff (e=3 with >= 3 same-modulus ciphertexts and linear/counter offsets)
  let lpdHigh = false;
  let lpdReady = false;
  for (const list of sameNMap.values()) {
    const e3List = list.filter((g) => g.e === 3n && g.c !== undefined);
    if (e3List.length >= 3) {
      if (e3List.some((g) => g.counter !== undefined || g.b !== undefined) || vars.b !== undefined) {
        lpdHigh = true;
      } else {
        lpdReady = true;
      }
    }
  }
  pushRec(
    byId.linear_pad_diff,
    lpdHigh ? "high_hit" : lpdReady ? "ready" : "missing_param",
    byId.linear_pad_diff.basePriority,
    lpdHigh ? "3+ same-modulus e=3 ciphertexts with linear/counter offsets detected; direct 2nd-order finite-difference recovery ready." : lpdReady ? "3+ same-modulus e=3 ciphertexts detected; can probe unit/equal-step linear padding." : "Requires 3 same-modulus e=3 ciphertexts with linear counter offsets.",
    (lpdHigh || lpdReady) ? [] : ["n", "e=3", "c1", "c2", "c3"]
  );

  // 7. franklin_reiter
  let frHigh = false;
  let frMissing = false;
  const hasRel = vars.b !== undefined || vars.diff !== undefined || vars.delta !== undefined;
  for (const list of sameNMap.values()) {
    const smallList = list.filter((g) => g.e !== undefined && g.e >= 2n && g.e <= 31n && g.c !== undefined);
    if (smallList.length >= 2) {
      if (hasRel || list.some((g) => g.b !== undefined)) frHigh = true;
      else frMissing = true;
    }
  }
  pushRec(
    byId.franklin_reiter,
    frHigh ? "high_hit" : "missing_param",
    byId.franklin_reiter.basePriority,
    frHigh ? "Two small-e ciphertexts share modulus n with linear relation m2 = a*m1 + b." : frMissing ? "Two small-e ciphertexts share modulus n, missing linear relation offset b/delta." : "Requires two small-e ciphertexts on same n plus linear relation (a, b).",
    frHigh ? [] : frMissing ? ["b (or diff/delta)"] : ["n", "e<=31", "c1", "c2", "b"]
  );

  // 8. small_e
  const hasSmallE = groups.some((g) => g.e !== undefined && g.e >= 2n && g.e <= 17n && g.c !== undefined);
  pushRec(
    byId.small_e,
    hasSmallE ? "high_hit" : (hasAnyE && hasAnyC) ? "ready" : "missing_param",
    byId.small_e.basePriority,
    hasSmallE ? "Small public exponent e with ciphertext c detected; integer root / k*n probe applicable." : "Checks integer e-th root of c (+ k*n).",
    hasAnyC && hasAnyE ? [] : ["e", "c"]
  );

  // 9. prime_power_gcd_phi
  const hasPrimePower = groups.some((g) => g.n !== undefined && g.n > 3n && (detectPerfectPower(g.n) !== null || isPrimeBigInt(g.n)));
  const hasNonCoprime = advisories.some((a) => a.code === "NON_COPRIME_E_PHI") || groups.some((g) => g.e !== undefined && g.e % 2n === 0n);
  pushRec(
    byId.prime_power_gcd_phi,
    (hasPrimePower || hasNonCoprime) ? "high_hit" : hasAnyN ? "ready" : "missing_param",
    byId.prime_power_gcd_phi.basePriority,
    hasPrimePower ? "Prime-power modulus n = p^k detected." : hasNonCoprime ? "Non-coprime gcd(e, φ) > 1 detected; root-extraction solver applicable." : "Checks prime-power n=p^k and small gcd(e, φ) > 1.",
    hasAnyN ? [] : ["n", "e", "c"]
  );

  // 10. wiener
  const hasWienerSignal = advisories.some((a) => a.code === "LARGE_EXPONENT_SIGNAL");
  pushRec(
    byId.wiener,
    hasWienerSignal ? "high_hit" : (hasAnyN && hasAnyE) ? "ready" : "missing_param",
    hasWienerSignal ? 91 : byId.wiener.basePriority,
    hasWienerSignal ? "Large public exponent e suggests small private exponent d (Wiener bound d < n^{1/4}/3)." : "Tests continued-fraction convergents of e/n for small d.",
    (hasAnyN && hasAnyE) ? [] : ["n", "e"]
  );

  // 10b. partial_key_exposure
  const hasPartialD = hasAnyN && hasAnyE && (vars.dLow !== undefined || vars.dHigh !== undefined);
  pushRec(
    byId.partial_key_exposure,
    hasPartialD ? "high_hit" : "missing_param",
    hasPartialD ? 91 : byId.partial_key_exposure.basePriority,
    hasPartialD ? "Partial private exponent d (dLow/dHigh) detected; BDF/Blömer-May lattice solver ready." : "Requires (n, e) plus leaked dLow (LSB) or dHigh (MSB).",
    hasPartialD ? [] : ["n", "e", "dLow or dHigh"]
  );

  // 10c. boneh_durfee
  pushRec(
    byId.boneh_durfee,
    hasWienerSignal ? "high_hit" : (hasAnyN && hasAnyE) ? "ready" : "missing_param",
    hasWienerSignal ? 89 : byId.boneh_durfee.basePriority,
    hasWienerSignal ? "Large e near n: Herrmann-May bivariate lattice can recover d < N^0.292 beyond Wiener's N^0.25 bound." : "Bivariate lattice solver for low secret exponent d < N^0.292.",
    (hasAnyN && hasAnyE) ? [] : ["n", "e"]
  );

  // 10d. roca_fingerprint
  const rocaHit = hasAnyN && groups.some((g) => g.n !== undefined && g.n > 3n && (g.n & 1n) === 1n && rocaDetectCore(g.n).vulnerable);
  pushRec(
    byId.roca_fingerprint,
    rocaHit ? "high_hit" : hasAnyN ? "ready" : "missing_param",
    rocaHit ? 94 : byId.roca_fingerprint.basePriority,
    rocaHit ? "ROCA 39-prime discrete-log fingerprint MATCHED (CVE-2017-15361)!" : "Checks Infineon ROCA 39-prime discrete-log fingerprint (CVE-2017-15361).",
    hasAnyN ? [] : ["n"]
  );

  // 11. coppersmith_partial_p
  const hasPartialP = hasAnyN && (vars.pHigh !== undefined || vars.pLow !== undefined || (typeof vars.hint === "bigint" && vars.hint > 1n));
  pushRec(
    byId.coppersmith_partial_p,
    hasPartialP ? "high_hit" : "missing_param",
    byId.coppersmith_partial_p.basePriority,
    hasPartialP ? "Partial bits of prime factor p (MSB/LSB/hint) detected; Howgrave-Graham + LLL applicable." : "Requires n and partial p bits (pHigh / pLow / hint).",
    hasPartialP ? [] : ["n", "pHigh or pLow"]
  );

  // 11b. coppersmith_short_pad
  let spPairCount = 0;
  for (const list of sameNMap.values()) {
    const e3List = list.filter((g) => g.e === 3n && g.c !== undefined);
    if (e3List.length >= 2) spPairCount++;
  }
  const hasSpHints = vars.padBits !== undefined || vars.deltaShiftBits !== undefined || vars.deltaBase !== undefined;
  pushRec(
    byId.coppersmith_short_pad,
    (spPairCount > 0 && hasSpHints) ? "high_hit" : spPairCount > 0 ? "ready" : "missing_param",
    (spPairCount > 0 && hasSpHints) ? 85 : byId.coppersmith_short_pad.basePriority,
    (spPairCount > 0 && hasSpHints)
      ? "Same-modulus e=3 ciphertext pair with short-pad bounds detected; 9-deg resultant + BigFloat LLL + Franklin-Reiter ready."
      : spPairCount > 0
        ? "Same-modulus e=3 ciphertext pair detected; Short Pad resultant lattice attack applicable if plaintext difference is small."
        : "Requires two same-modulus e=3 ciphertexts with small unknown pad difference.",
    spPairCount > 0 ? [] : ["n", "e=3", "c1", "c2"]
  );

  // 12. coppersmith_stereotyped
  const hasStereo = groups.some((g) => g.n !== undefined && g.e !== undefined && g.e >= 2n && g.e <= 32n && g.c !== undefined) &&
    (vars.knownPrefix !== undefined || vars.knownSuffix !== undefined);
  const stereoMissing = !hasStereo && (vars.knownPrefix !== undefined || vars.knownSuffix !== undefined);
  pushRec(
    byId.coppersmith_stereotyped,
    hasStereo ? "high_hit" : "missing_param",
    byId.coppersmith_stereotyped.basePriority,
    hasStereo ? "Known plaintext prefix/suffix with small e ciphertext detected; univariate Coppersmith LLL ready." : stereoMissing ? "Known prefix/suffix found, missing small-e (n, e, c)." : "Requires (n, e<=32, c) and knownPrefix or knownSuffix.",
    hasStereo ? [] : ["n", "e<=32", "c", "knownPrefix or knownSuffix"]
  );

  // 13-15. Factorization fallbacks
  const smallN = groups.some((g) => g.n !== undefined && g.n > 3n && bitLenOf(g.n) <= 256);
  pushRec(byId.fermat, hasAnyN ? (smallN ? "ready" : "ready") : "missing_param", byId.fermat.basePriority, "Factorizes n when |p - q| is small via a^2 - b^2 = n.", hasAnyN ? [] : ["n"]);
  pushRec(byId.pollard_pm1, hasAnyN ? "ready" : "missing_param", byId.pollard_pm1.basePriority, "Factorizes n when p - 1 is B-smooth.", hasAnyN ? [] : ["n"]);
  pushRec(byId.pollard_rho, hasAnyN ? (smallN ? "high_hit" : "ready") : "missing_param", smallN ? 80 : byId.pollard_rho.basePriority, smallN ? "Modulus bit-length <= 256 bits; bounded Pollard Rho has high chance of quick split." : "Bounded Pollard Rho for small prime factors.", hasAnyN ? [] : ["n"]);

  const rank = { high_hit: 3, ready: 2, missing_param: 1 };
  attacks.sort((a, b) => rank[b.readiness] - rank[a.readiness] || b.priority - a.priority);

  return {
    groups,
    knownVars: vars,
    advisories,
    attacks,
  };
}

// ============================================================
// Full automated & verified RSA weakness solver
// ============================================================

/**
 * Execute RSA weakness audit and verified attack vectors within time & AbortSignal budget.
 */
export function analyzeRsaWeaknesses(input, opts = {}) {
  const tStart = performance.now();
  const maxMs = Number.isFinite(Number(opts.maxMs)) && Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 5000;
  const deadline = tStart + maxMs;
  const signal = opts.signal;
  const selectedSet = Array.isArray(opts.selectedAttacks) && opts.selectedAttacks.length
    ? new Set(opts.selectedAttacks.map((s) => String(s).trim()).filter(Boolean))
    : null;

  const isAborted = () => Boolean(signal && signal.aborted);
  const outOfBudget = () => performance.now() >= deadline;
  const checkStop = () => isAborted() || outOfBudget();

  const parsed = normalizeAuditInput(input);
  const advisories = collectAdvisories(parsed);
  const { groups, vars, rawVars } = parsed;

  const diagnostics = [];
  const recovered = {
    plaintexts: [],
  };

  // Track recovered key material per modulus n (keyed by n.toString())
  const factoredByN = new Map(); // nStr -> { p, q, factors, phi, dByE: Map }
  const plainByGroup = new Map(); // groupIndex -> entry

  const recordFactorMaterial = (n, mat) => {
    const key = n.toString();
    const cur = factoredByN.get(key) || {};
    if (mat.p !== undefined) cur.p = mat.p;
    if (mat.q !== undefined) cur.q = mat.q;
    if (mat.factors !== undefined) cur.factors = mat.factors;
    if (mat.phi !== undefined) cur.phi = mat.phi;
    if (mat.d !== undefined) cur.d = mat.d;
    factoredByN.set(key, cur);

    if (recovered.p === undefined && cur.p !== undefined) recovered.p = cur.p;
    if (recovered.q === undefined && cur.q !== undefined) recovered.q = cur.q;
    if (recovered.factors === undefined && cur.factors !== undefined) recovered.factors = cur.factors;
    if (recovered.phi === undefined && cur.phi !== undefined) recovered.phi = cur.phi;
    if (recovered.d === undefined && cur.d !== undefined) recovered.d = cur.d;
  };

  const recordPlaintext = (groupIndex, mBigInt, verifyFn) => {
    if (mBigInt === null || mBigInt === undefined || mBigInt < 0n) return false;
    if (verifyFn && !verifyFn(mBigInt)) return false;
    if (!plainByGroup.has(groupIndex)) {
      plainByGroup.set(groupIndex, buildPlaintextEntry(groupIndex, mBigInt));
    }
    return true;
  };

  /** Given verified factors/phi/d for modulus n, decrypt all matching ciphertexts. */
  const decryptGroupsForN = (n, mat, checkStopFn) => {
    const nKey = n.toString();
    const stored = factoredByN.get(nKey) || {};
    const merged = { ...stored, ...mat };

    // Derive p, q if phi is known for 2-prime n
    if (merged.phi !== undefined && merged.p === undefined) {
      const s = n - merged.phi + 1n;
      const disc = s * s - 4n * n;
      if (disc >= 0n) {
        const sq = isqrt(disc);
        if (sq * sq === disc && (s + sq) % 2n === 0n) {
          const pp = (s + sq) / 2n;
          const qq = (s - sq) / 2n;
          if (pp > 1n && qq > 1n && pp * qq === n) {
            merged.p = pp;
            merged.q = qq;
          }
        }
      }
    }

    // Build prime-power factor items if p / factors known
    let normFactors = null;
    if (Array.isArray(merged.factors) && merged.factors.length) {
      normFactors = normalizePrimePowerFactors(merged.factors, n);
    } else if (merged.p !== undefined && merged.q !== undefined && merged.p * merged.q === n) {
      normFactors = normalizePrimePowerFactors([merged.p, merged.q], n);
    } else if (merged.p !== undefined && merged.p > 1n && merged.p < n && n % merged.p === 0n) {
      merged.q = n / merged.p;
      normFactors = normalizePrimePowerFactors([merged.p, merged.q], n);
    } else if (isPrimeBigInt(n)) {
      normFactors = { complete: true, items: [{ p: n, exp: 1 }] };
      merged.p = n;
      merged.phi = n - 1n;
    }

    if (normFactors && normFactors.complete) {
      if (!merged.factors) {
        merged.factors = [];
        for (const it of normFactors.items) {
          for (let k = 0; k < it.exp; k++) merged.factors.push(it.p);
        }
      }
      if (merged.phi === undefined) merged.phi = totientFromFactorItems(normFactors.items);
    } else if (merged.p !== undefined && merged.q !== undefined && merged.phi === undefined) {
      merged.phi = merged.p === merged.q ? merged.p * (merged.p - 1n) : (merged.p - 1n) * (merged.q - 1n);
    }

    let decryptedAny = false;
    let needsNonCoprimeSolver = false;

    for (const g of groups) {
      if (g.n !== n) continue;
      const e = g.e;
      const c = g.c;

      // Compute d if possible
      let dUse = merged.d;
      if (dUse === undefined && e !== undefined && merged.phi !== undefined) {
        const invRes = tryModInv(e, merged.phi);
        if (invRes.ok) {
          dUse = invRes.inv;
          merged.d = dUse;
        } else {
          needsNonCoprimeSolver = true;
        }
      }

      if (c !== undefined && dUse !== undefined) {
        const m = powMod(c, dUse, n);
        const ok = e === undefined || powMod(m, e, n) === modNorm(c, n);
        if (ok && recordPlaintext(g.index, m)) decryptedAny = true;
      } else if (c !== undefined && e !== undefined && normFactors && normFactors.complete && bigGcd(e, merged.phi) > 1n) {
        const solved = solveSmallGcdOrPrimePower(n, e, c, normFactors.items, checkStopFn);
        if (solved.ok && recordPlaintext(g.index, solved.m, (m) => powMod(m, e, n) === modNorm(c, n))) {
          decryptedAny = true;
        }
      }
    }

    recordFactorMaterial(n, merged);
    return { decryptedAny, needsNonCoprimeSolver, merged, normFactors };
  };

  /** Check whether all actionable target groups already have recovered plaintext (or key if no ciphertext). */
  const isAllTargetsRecovered = () => {
    const groupsWithC = groups.filter((g) => g.c !== undefined);
    if (groupsWithC.length > 0) {
      return groupsWithC.every((g) => plainByGroup.has(g.index));
    }
    const groupsWithN = groups.filter((g) => g.n !== undefined && g.n > 3n);
    if (groupsWithN.length > 0) {
      return groupsWithN.every((g) => {
        const mat = factoredByN.get(g.n.toString());
        return Boolean(mat && (mat.d !== undefined || (mat.p !== undefined && mat.q !== undefined) || mat.phi !== undefined));
      });
    }
    return false;
  };

  const catalogById = Object.fromEntries(ATTACK_CATALOG.map((m) => [m.id, m]));
  const pipeline = selectedSet
    ? [...selectedSet].map((id) => catalogById[id] || { id, nameZh: id, nameEn: id })
    : ATTACK_CATALOG;

  const pushDiag = (meta, groupIndices, status, reason, startedAt) => {
    diagnostics.push({
      attackId: meta.id,
      attackName: `${meta.nameEn} (${meta.nameZh})`,
      nameZh: meta.nameZh,
      nameEn: meta.nameEn,
      opId: meta.opId || null,
      groupIndices,
      status,
      reason,
      elapsedMs: Number((performance.now() - startedAt).toFixed(2)),
    });
  };

  if (!parsed.ok && groups.length === 0) {
    return {
      ok: false,
      summary: parsed.errors[0] || "Failed to parse cryptographic input.",
      advisories,
      diagnostics: [],
      recovered,
    };
  }

  for (const meta of pipeline) {
    const stepT0 = performance.now();
    const id = meta.id;

    if (isAborted()) {
      pushDiag(meta, [], "cancelled", "Aborted via AbortSignal.", stepT0);
      continue;
    }

    // param_advisory runs regardless of short-circuit so structural warnings are always visible
    if (id === "param_advisory") {
      const idx = groups.map((g) => g.index);
      if (advisories.length > 0) {
        pushDiag(meta, idx, "heuristic_warn", advisories.map((a) => `[${a.code}] ${a.message}`).join(" | "), stepT0);
      } else if (groups.some((g) => g.n !== undefined)) {
        pushDiag(meta, idx, "not_applicable", "No weak RSA parameter advisories triggered.", stepT0);
      } else {
        pushDiag(meta, idx, "not_applicable", "No RSA modulus present for parameter audit.", stepT0);
      }
      continue;
    }

    // Short-circuit remaining attacks once all targets are recovered
    if (isAllTargetsRecovered()) {
      pushDiag(meta, [], "skipped_recovered", "Target plaintext/key already recovered and verified.", stepT0);
      continue;
    }

    if (outOfBudget()) {
      pushDiag(meta, [], "not_found_in_budget", `Time budget (${maxMs} ms) exhausted before running ${id}.`, stepT0);
      continue;
    }

    // ---- Attack implementations ----
    if (id === "known_secret_decrypt") {
      let hit = false;
      const usedIdx = [];
      for (const g of groups) {
        if (g.n === undefined) continue;
        // Direct e === 1
        if (g.e === 1n && g.c !== undefined) {
          usedIdx.push(g.index);
          if (recordPlaintext(g.index, modNorm(g.c, g.n))) hit = true;
        }
        // Known d
        if (g.d !== undefined) {
          usedIdx.push(g.index);
          const { decryptedAny } = decryptGroupsForN(g.n, { d: g.d, p: g.p, q: g.q, phi: g.phi }, checkStop);
          if (decryptedAny || g.c === undefined) hit = true;
        }
        // Known phi (even if gcd(e, phi) > 1, decryptGroupsForN derives p, q and invokes small-gcd solver)
        if (g.phi !== undefined) {
          usedIdx.push(g.index);
          const { decryptedAny, merged } = decryptGroupsForN(g.n, { phi: g.phi, p: g.p, q: g.q }, checkStop);
          if (decryptedAny || merged.d !== undefined || merged.p !== undefined) hit = true;
        }
        // Known p, q, or p dividing n, or prime n
        if (g.p !== undefined && g.p > 1n && g.p < g.n && g.n % g.p === 0n) {
          const qVal = g.q !== undefined && g.p * g.q === g.n ? g.q : g.n / g.p;
          if (g.p * qVal === g.n) {
            usedIdx.push(g.index);
            const { decryptedAny, merged } = decryptGroupsForN(g.n, { p: g.p, q: qVal }, checkStop);
            if (decryptedAny || (merged.d !== undefined)) hit = true;
          }
        } else if (g.q !== undefined && g.q > 1n && g.q < g.n && g.n % g.q === 0n) {
          const pVal = g.n / g.q;
          usedIdx.push(g.index);
          const { decryptedAny, merged } = decryptGroupsForN(g.n, { p: pVal, q: g.q }, checkStop);
          if (decryptedAny || (merged.d !== undefined)) hit = true;
        } else if (Array.isArray(vars.factors) && vars.factors.length >= 2) {
          const prod = vars.factors.reduce((a, b) => a * b, 1n);
          if (prod === g.n) {
            usedIdx.push(g.index);
            const { decryptedAny, merged } = decryptGroupsForN(g.n, { factors: vars.factors }, checkStop);
            if (decryptedAny || merged.d !== undefined) hit = true;
          }
        } else if (isPrimeBigInt(g.n)) {
          usedIdx.push(g.index);
          const { decryptedAny, merged } = decryptGroupsForN(g.n, { p: g.n, phi: g.n - 1n }, checkStop);
          if (decryptedAny || merged.d !== undefined) hit = true;
        } else if (typeof vars.hint === "bigint" && vars.hint > 2n) {
          // Check hint === p + q
          const disc = vars.hint * vars.hint - 4n * g.n;
          if (disc >= 0n) {
            const sq = isqrt(disc);
            if (sq * sq === disc && (vars.hint + sq) % 2n === 0n) {
              const pp = (vars.hint + sq) / 2n;
              const qq = (vars.hint - sq) / 2n;
              if (pp > 1n && qq > 1n && pp * qq === g.n) {
                usedIdx.push(g.index);
                const { decryptedAny, merged } = decryptGroupsForN(g.n, { p: pp, q: qq }, checkStop);
                if (decryptedAny || merged.d !== undefined) hit = true;
              }
            }
          }
        }
      }
      pushDiag(
        meta,
        [...new Set(usedIdx)],
        hit ? "verified_recovered" : "not_applicable",
        hit ? "Verified key/factor/plaintext recovery from provided secrets or prime modulus." : "No direct factor, phi, d, p+q hint, or prime modulus solved.",
        stepT0
      );
      continue;
    }

    if (id === "batch_gcd") {
      const uniqueNs = [];
      const idxMap = new Map();
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n) continue;
        const k = g.n.toString();
        if (!idxMap.has(k)) {
          idxMap.set(k, []);
          uniqueNs.push(g.n);
        }
        idxMap.get(k).push(g.index);
      }
      if (uniqueNs.length < 2) {
        pushDiag(meta, [], "not_applicable", "Fewer than 2 distinct moduli present.", stepT0);
        continue;
      }
      const hits = batchGcdAttack(uniqueNs);
      if (!hits.length) {
        pushDiag(meta, groups.map((g) => g.index), "not_found_in_budget", `Pairwise GCD across ${uniqueNs.length} moduli found no common factors.`, stepT0);
        continue;
      }
      const hitIndices = [];
      for (const h of hits) {
        if (h.p * h.q1 === h.n1) {
          decryptGroupsForN(h.n1, { p: h.p, q: h.q1 }, checkStop);
          hitIndices.push(...(idxMap.get(h.n1.toString()) || []));
        }
        if (h.p * h.q2 === h.n2) {
          decryptGroupsForN(h.n2, { p: h.p, q: h.q2 }, checkStop);
          hitIndices.push(...(idxMap.get(h.n2.toString()) || []));
        }
      }
      pushDiag(
        meta,
        [...new Set(hitIndices)],
        "verified_recovered",
        `Shared prime factor recovered across ${hits.length} modulus pair(s).`,
        stepT0
      );
      continue;
    }

    if (id === "dp_dq_leak") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      for (const g of groups) {
        if (g.n === undefined || g.e === undefined || (g.dp === undefined && g.dq === undefined)) continue;
        if (g.e > 200000n) {
          applicable = true;
          continue;
        }
        applicable = true;
        usedIdx.push(g.index);
        let res = null;
        if (g.dp !== undefined && g.dq !== undefined) res = dpDqLeak(g.e, g.n, g.dp, g.dq);
        else if (g.dp !== undefined) res = dpLeakFactor(g.e, g.n, g.dp);
        else res = dpLeakFactor(g.e, g.n, g.dq);
        if (res && res.p * res.q === g.n) {
          decryptGroupsForN(g.n, { p: res.p, q: res.q, d: res.d }, checkStop);
          hit = true;
        }
      }
      pushDiag(
        meta,
        usedIdx,
        hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable",
        hit ? "Recovered p, q, and d from leaked CRT exponent(s)." : applicable ? "No factor found (dp/dq invalid or e > 200000 cap)." : "Requires n, e, and dp or dq.",
        stepT0
      );
      continue;
    }

    if (id === "common_modulus") {
      const byN = new Map();
      for (const g of groups) {
        if (g.n === undefined || g.e === undefined || g.c === undefined) continue;
        const k = g.n.toString();
        if (!byN.has(k)) byN.set(k, []);
        byN.get(k).push(g);
      }
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "No pairs sharing modulus n with distinct exponents.";

      for (const list of byN.values()) {
        for (let i = 0; i < list.length && !hit; i++) {
          for (let j = i + 1; j < list.length && !hit; j++) {
            const g1 = list[i];
            const g2 = list[j];
            if (g1.e === g2.e) continue;
            applicable = true;
            const n = g1.n;
            const [gcdE, a, b] = egcd(g1.e, g2.e);
            // If negative Bezout coefficient hits non-coprime ciphertext, it factors n directly!
            const c1G = bigGcd(modNorm(g1.c, n), n);
            const c2G = bigGcd(modNorm(g2.c, n), n);
            if ((a < 0n && c1G > 1n && c1G < n) || (b < 0n && c2G > 1n && c2G < n)) {
              const pf = a < 0n && c1G > 1n && c1G < n ? c1G : c2G;
              decryptGroupsForN(n, { p: pf, q: n / pf }, checkStop);
              usedIdx.push(g1.index, g2.index);
              hit = true;
              reason = "Ciphertext shared factor with modulus n during inversion.";
              break;
            }
            if (gcdE === 1n) {
              if ((a < 0n && c1G !== 1n) || (b < 0n && c2G !== 1n)) continue;
              const r = commonModulusAttack(n, g1.e, g2.e, g1.c, g2.c);
              if (r.ok && powMod(r.m, g1.e, n) === modNorm(g1.c, n) && powMod(r.m, g2.e, n) === modNorm(g2.c, n)) {
                recordPlaintext(g1.index, r.m);
                recordPlaintext(g2.index, r.m);
                usedIdx.push(g1.index, g2.index);
                hit = true;
                reason = `Common modulus coprime attack (gcd(e1,e2)=1) recovered and verified m.`;
              }
            } else {
              // Generalized common modulus: m^g === c1^a * c2^b (mod n)
              if ((a < 0n && c1G !== 1n) || (b < 0n && c2G !== 1n)) continue;
              const p1 = a < 0n ? powMod(modInv(g1.c, n), -a, n) : powMod(g1.c, a, n);
              const p2 = b < 0n ? powMod(modInv(g2.c, n), -b, n) : powMod(g2.c, b, n);
              const mg = (p1 * p2) % n;
              // Check exact gcdE-th root (or small k*n shift if gcdE is small)
              let mFound = null;
              const r0 = iroot(mg, gcdE);
              if (r0 ** gcdE === mg && powMod(r0, g1.e, n) === modNorm(g1.c, n) && powMod(r0, g2.e, n) === modNorm(g2.c, n)) {
                mFound = r0;
              } else if (gcdE <= 64n) {
                for (let k = 1n; k <= 5000n; k++) {
                  if ((Number(k) & 255) === 0 && checkStop()) break;
                  const cand = mg + k * n;
                  const rk = iroot(cand, gcdE);
                  if (rk ** gcdE === cand && powMod(rk, g1.e, n) === modNorm(g1.c, n) && powMod(rk, g2.e, n) === modNorm(g2.c, n)) {
                    mFound = rk;
                    break;
                  }
                }
              }
              if (mFound !== null) {
                recordPlaintext(g1.index, mFound);
                recordPlaintext(g2.index, mFound);
                usedIdx.push(g1.index, g2.index);
                hit = true;
                reason = `Generalized common modulus (gcd(e1,e2)=${gcdE}) extracted verified root m.`;
              }
            }
          }
        }
      }
      pushDiag(
        meta,
        [...new Set(usedIdx)],
        hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable",
        reason,
        stepT0
      );
      continue;
    }

    if (id === "hastad_broadcast") {
      const byE = new Map();
      for (const g of groups) {
        if (g.n === undefined || g.e === undefined || g.c === undefined) continue;
        if (g.e < 2n || g.e > 257n) continue;
        const k = g.e.toString();
        if (!byE.has(k)) byE.set(k, []);
        byE.get(k).push(g);
      }
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Need >= e pairwise-coprime ciphertexts with same small e.";

      for (const [eStr, list] of byE.entries()) {
        const eVal = BigInt(eStr);
        // Filter pairwise coprime subset
        const coprime = [];
        for (const g of list) {
          if (coprime.every((prev) => bigGcd(prev.n, g.n) === 1n)) coprime.push(g);
        }
        if (coprime.length < Number(eVal)) continue;
        applicable = true;
        const use = coprime.slice(0, Number(eVal));
        const res = hastadAttack(use.map((g) => ({ n: g.n, c: g.c })), eVal);
        if (res.ok && use.every((g) => powMod(res.m, eVal, g.n) === modNorm(g.c, g.n))) {
          for (const g of use) {
            recordPlaintext(g.index, res.m);
            usedIdx.push(g.index);
          }
          hit = true;
          reason = `Håstad CRT + ${eVal}-th root recovered and verified m across ${use.length} ciphertexts.`;
          break;
        }
      }
      pushDiag(meta, usedIdx, hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "linear_pad_diff") {
      const byN = new Map();
      for (const g of groups) {
        if (g.n === undefined || g.e !== 3n || g.c === undefined) continue;
        const k = g.n.toString();
        if (!byN.has(k)) byN.set(k, []);
        byN.get(k).push(g);
      }
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires 3 same-modulus e=3 ciphertexts with linear/counter padding.";

      for (const list of byN.values()) {
        if (list.length < 3) continue;
        const n = list[0].n;
        applicable = true;

        // Case A: Explicit counter values on >= 3 ciphertexts (supports arbitrary 3 distinct offsets)
        const withCounter = list.filter((g) => g.counter !== undefined);
        const uniqCounter = [];
        const seenCounter = new Set();
        for (const g of withCounter) {
          const ck = g.counter.toString();
          if (!seenCounter.has(ck)) {
            seenCounter.add(ck);
            uniqCounter.push(g);
          }
        }
        let solvedN = false;
        if (uniqCounter.length >= 3) {
          const [g0, g1, g2] = uniqCounter;
          const d0 = g0.counter;
          const d1 = g1.counter;
          const d2 = g2.counter;
          const diff01 = modNorm(d1 - d0, n);
          const diff12 = modNorm(d2 - d1, n);
          const diff02 = modNorm(d2 - d0, n);
          const inv01 = tryModInv(diff01, n);
          const inv12 = tryModInv(diff12, n);
          const inv02 = tryModInv(diff02, n);
          const inv3 = tryModInv(3n, n);
          const badInv = [inv01, inv12, inv02, inv3].find((r) => !r.ok);
          if (badInv) {
            if (badInv.gcd > 1n && badInv.gcd < n) {
              decryptGroupsForN(n, { p: badInv.gcd, q: n / badInv.gcd }, checkStop);
              usedIdx.push(g0.index, g1.index, g2.index);
              hit = true;
              solvedN = true;
              reason = "Denominator non-invertibility during linear-pad divided difference factored modulus n.";
            }
          } else {
            const q01 = modNorm(modNorm(g1.c - g0.c, n) * inv01.inv, n);
            const q12 = modNorm(modNorm(g2.c - g1.c, n) * inv12.inv, n);
            const t = modNorm(modNorm(q12 - q01, n) * inv02.inv, n);
            const mCand = modNorm(modNorm(t - (d0 + d1 + d2), n) * inv3.inv, n);
            const ok3 = [g0, g1, g2].every((g) => powMod(mCand + g.counter, 3n, n) === modNorm(g.c, n));
            if (ok3) {
              for (const g of list) {
                if (g.counter !== undefined && powMod(mCand + g.counter, 3n, n) === modNorm(g.c, n)) {
                  recordPlaintext(g.index, mCand);
                  usedIdx.push(g.index);
                }
              }
              hit = true;
              solvedN = true;
              reason = `2nd-order finite difference over 3 counter-padded e=3 ciphertexts recovered pure M (counter subtracted & verified).`;
            }
          }
        }

        // Case B: Equal-step finite difference without explicit counter values: M+d1 = (c0 - 2*c1 + c2) * (6*Delta^2)^-1 mod n
        if (!solvedN) {
          const [g0, g1, g2] = list;
          const stepCands = [];
          for (const cand of [g1.b, g2.b, vars.b, 1n]) {
            if (typeof cand === "bigint" && cand !== 0n && !stepCands.includes(cand)) {
              stepCands.push(cand);
            }
          }
          for (const delta of stepCands) {
            const denom = modNorm(6n * delta * delta, n);
            const invDen = tryModInv(denom, n);
            if (!invDen.ok) {
              if (invDen.gcd > 1n && invDen.gcd < n) {
                decryptGroupsForN(n, { p: invDen.gcd, q: n / invDen.gcd }, checkStop);
                usedIdx.push(g0.index, g1.index, g2.index);
                hit = true;
                solvedN = true;
                reason = "Non-invertible 6*Δ^2 factored modulus n.";
                break;
              }
              continue;
            }
            const num = modNorm(g0.c - 2n * g1.c + g2.c, n);
            const yMid = modNorm(num * invDen.inv, n);
            const m0 = modNorm(yMid - delta, n);
            const m2 = modNorm(yMid + delta, n);
            if (
              powMod(m0, 3n, n) === modNorm(g0.c, n) &&
              powMod(yMid, 3n, n) === modNorm(g1.c, n) &&
              powMod(m2, 3n, n) === modNorm(g2.c, n)
            ) {
              recordPlaintext(g0.index, m0);
              recordPlaintext(g1.index, yMid);
              recordPlaintext(g2.index, m2);
              usedIdx.push(g0.index, g1.index, g2.index);
              hit = true;
              solvedN = true;
              reason = `Equal-step (Δ=${delta}) 2nd-order finite difference over 3 e=3 ciphertexts recovered and verified plaintexts.`;
              break;
            }
          }
        }
      }
      pushDiag(meta, [...new Set(usedIdx)], hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "franklin_reiter") {
      const byN = new Map();
      for (const g of groups) {
        if (g.n === undefined || g.e === undefined || g.c === undefined) continue;
        const k = g.n.toString();
        if (!byN.has(k)) byN.set(k, []);
        byN.get(k).push(g);
      }
      const aDefault = vars.a !== undefined && typeof vars.a === "bigint" ? vars.a : 1n;
      const bDefault = vars.b !== undefined && typeof vars.b === "bigint" ? vars.b : undefined;

      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires two small-e ciphertexts sharing n plus linear relation (a, b).";

      for (const list of byN.values()) {
        for (let i = 0; i < list.length && !hit; i++) {
          for (let j = i + 1; j < list.length && !hit; j++) {
            const g1 = list[i];
            const g2 = list[j];
            if (g1.e > 31n || g2.e > 31n || g1.e < 2n || g2.e < 2n) continue;
            const a = g2.a ?? g1.a ?? aDefault;
            const b = (g1.counter !== undefined && g2.counter !== undefined)
              ? (g2.counter - g1.counter)
              : (g2.b ?? g1.b ?? bDefault);
            if (b === undefined || a % g1.n === 0n) continue;
            applicable = true;

            let res = franklinReiterAttack(g1.n, g1.e, g1.c, g2.e, g2.c, a, b);
            let swapped = false;
            if (!res.ok && a === 1n) {
              res = franklinReiterAttack(g1.n, g2.e, g2.c, g1.e, g1.c, a, b);
              swapped = res.ok;
            }
            if (res.ok) {
              if (res.factor) {
                decryptGroupsForN(g1.n, { p: res.factor, q: g1.n / res.factor }, checkStop);
                usedIdx.push(g1.index, g2.index);
                hit = true;
                reason = "Polynomial GCD leading-coefficient non-invertibility factored modulus n.";
              } else {
                const mFirst = swapped ? res.m2 : res.m1;
                const mSecond = swapped ? res.m1 : res.m2;
                if (g1.counter !== undefined && g2.counter !== undefined && mFirst >= g1.counter) {
                  const pureM = modNorm(mFirst - g1.counter, g1.n);
                  recordPlaintext(g1.index, pureM);
                  recordPlaintext(g2.index, pureM);
                } else {
                  recordPlaintext(g1.index, mFirst);
                  recordPlaintext(g2.index, mSecond);
                }
                usedIdx.push(g1.index, g2.index);
                hit = true;
                reason = `Franklin-Reiter polynomial GCD over Z_n[x] recovered and verified m1, m2.`;
              }
            }
          }
        }
      }
      pushDiag(meta, [...new Set(usedIdx)], hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "small_e") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      for (const g of groups) {
        if (g.e === undefined || g.c === undefined || g.e < 2n || g.e > 65537n) continue;
        if (plainByGroup.has(g.index)) continue;
        applicable = true;
        // Exact integer root first (reuses smallEAttack(c, e, 0n) or bounded)
        let m = smallEAttack(g.c, g.e, 0n);
        if (m === null && g.n && g.e <= 19n) {
          const wrapBudgetMs = Math.min(450, Math.max(120, maxMs * 0.15));
          for (let k = 1n; k <= 20000n; k++) {
            if ((Number(k) & 127) === 0 && (checkStop() || (performance.now() - stepT0 > wrapBudgetMs))) break;
            const cand = g.c + k * g.n;
            const r = iroot(cand, g.e);
            if (r ** g.e === cand) {
              m = r;
              break;
            }
          }
        }
        if (m !== null && (!g.n || powMod(m, g.e, g.n) === modNorm(g.c, g.n))) {
          recordPlaintext(g.index, m);
          usedIdx.push(g.index);
          hit = true;
        }
      }
      pushDiag(
        meta,
        usedIdx,
        hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable",
        hit ? "Small-e integer root (+ k*n wrap search) recovered and verified m." : applicable ? "Ciphertext is not a small-e root within k <= 20000 search." : "No small-e ciphertext present.",
        stepT0
      );
      continue;
    }

    if (id === "prime_power_gcd_phi") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "No prime-power modulus or small gcd(e, φ) > 1 case solved.";

      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n) continue;
        const stored = factoredByN.get(g.n.toString());
        let factorItems = null;

        if (stored && Array.isArray(stored.factors) && stored.factors.length) {
          const nf = normalizePrimePowerFactors(stored.factors, g.n);
          if (nf && nf.complete) factorItems = nf.items;
        }
        if (!factorItems && g.p !== undefined && g.p > 1n && g.p < g.n && g.n % g.p === 0n) {
          const qVal = g.q !== undefined && g.p * g.q === g.n ? g.q : g.n / g.p;
          if (g.p * qVal === g.n) {
            const nf = normalizePrimePowerFactors([g.p, qVal], g.n);
            if (nf && nf.complete) factorItems = nf.items;
          }
        }
        if (!factorItems && Array.isArray(vars.factors) && vars.factors.length >= 2) {
          const nf = normalizePrimePowerFactors(vars.factors, g.n);
          if (nf && nf.complete) factorItems = nf.items;
        }
        if (!factorItems) {
          const pp = detectPerfectPower(g.n);
          if (pp && pp.isPrimePower) {
            factorItems = [{ p: pp.base, exp: pp.k }];
          } else if (isPrimeBigInt(g.n)) {
            factorItems = [{ p: g.n, exp: 1 }];
          }
        }
        if (!factorItems) continue;

        applicable = true;
        const phi = totientFromFactorItems(factorItems);
        const factorsFlat = [];
        for (const it of factorItems) for (let k = 0; k < it.exp; k++) factorsFlat.push(it.p);
        recordFactorMaterial(g.n, {
          factors: factorsFlat,
          phi,
          ...(factorItems.length === 1 ? { p: factorItems[0].p } : {}),
          ...(factorItems.length === 2 && factorItems[0].exp === 1 && factorItems[1].exp === 1 ? { p: factorItems[0].p, q: factorItems[1].p } : {}),
        });

        if (g.c !== undefined && g.e !== undefined) {
          const gg = bigGcd(g.e, phi);
          if (gg === 1n) {
            const d = modInv(g.e, phi);
            const m = powMod(g.c, d, g.n);
            if (recordPlaintext(g.index, m, (mv) => powMod(mv, g.e, g.n) === modNorm(g.c, g.n))) {
              recordFactorMaterial(g.n, { d });
              usedIdx.push(g.index);
              hit = true;
              reason = `Prime-power φ(n) directly inverted e to decrypt m.`;
            }
          } else if (gg <= 65537n) {
            const solved = solveSmallGcdOrPrimePower(g.n, g.e, g.c, factorItems, checkStop);
            if (solved.ok && recordPlaintext(g.index, solved.m, (mv) => powMod(mv, g.e, g.n) === modNorm(g.c, g.n))) {
              usedIdx.push(g.index);
              hit = true;
              reason = `Solved non-coprime gcd(e, φ)=${gg} via Adleman-Manders-Miller + Hensel lift + CRT.`;
            } else {
              reason = solved.reason || reason;
            }
          }
        } else if (factorItems.length === 1 && factorItems[0].exp >= 2) {
          usedIdx.push(g.index);
          hit = true;
          reason = `Factored prime-power modulus n = ${factorItems[0].p}^${factorItems[0].exp}.`;
        }
      }
      pushDiag(
        meta,
        [...new Set(usedIdx)],
        hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable",
        reason,
        stepT0
      );
      continue;
    }

    if (id === "wiener") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      for (const g of groups) {
        if (g.n === undefined || g.e === undefined || g.n <= 3n || g.e <= 1n) continue;
        if (factoredByN.has(g.n.toString())) continue;
        applicable = true;
        const r = wienerAttack(g.e, g.n);
        if (r && r.p * r.q === g.n && (g.e * r.d) % r.phi === 1n) {
          decryptGroupsForN(g.n, { p: r.p, q: r.q, d: r.d, phi: r.phi }, checkStop);
          usedIdx.push(g.index);
          hit = true;
        }
      }
      pushDiag(
        meta,
        usedIdx,
        hit ? "verified_recovered" : applicable ? "not_found_in_budget" : "not_applicable",
        hit ? "Wiener continued-fraction convergents recovered verified d, p, q." : applicable ? "No convergent satisfied d < n^{1/4}/3." : "Requires (n, e).",
        stepT0
      );
      continue;
    }

    if (id === "coppersmith_partial_p") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires n with partial p bits (pHigh / pLow / hint).";

      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredByN.has(g.n.toString())) continue;
        const n = g.n;
        const nBits = bitLenOf(n);
        const pBitsEst = vars.pBits || Math.ceil(nBits / 2);
        const beta = typeof vars.beta === "number" ? vars.beta : 0.49;

        const hasHigh = vars.pHigh !== undefined && typeof vars.pHigh === "bigint";
        const hasLow = vars.pLow !== undefined && typeof vars.pLow === "bigint";
        const hasHint = !hasHigh && !hasLow && typeof vars.hint === "bigint" && vars.hint > 1n;
        if (!hasHigh && !hasLow && !hasHint) continue;
        applicable = true;

        const remMs = Math.max(500, deadline - performance.now());
        if (hasHigh || hasLow) {
          let uBits = vars.unknownBits !== undefined ? Number(vars.unknownBits) : undefined;
          if (uBits === undefined && hasLow) {
            const rawPl = rawVars.pLow || rawVars.p_low || rawVars.pLsb || rawVars.p_lsb || "";
            const hexM = /^(?:0x)?([0-9a-fA-F_]+)$/.exec(String(rawPl).replace(/['"\s]/g, ""));
            if (hexM && /^0x/i.test(String(rawPl).trim())) {
              const knownL = hexM[1].replace(/_/g, "").length * 4;
              if (knownL > 0 && knownL < pBitsEst) uBits = pBitsEst - knownL;
            }
          }
          const res = coppersmithFactorPCore(n, {
            pHigh: hasHigh ? vars.pHigh : null,
            pLow: hasLow ? vars.pLow : null,
            unknownBits: uBits,
            pBits: pBitsEst,
            beta,
            dimCap: 20,
            maxMs: remMs,
            checkAbort: checkStop,
          });
          if (res.ok && res.p * res.q === n) {
            decryptGroupsForN(n, { p: res.p, q: res.q }, checkStop);
            usedIdx.push(g.index);
            hit = true;
            reason = `Coppersmith Partial-p (${res.modeTag}, dim ${res.dims}) factored n cleanly in ${res.elapsedMs} ms.`;
            continue;
          }
        }

        if (!hit && hasHint && !checkStop()) {
          const h = vars.hint;
          const hBits = bitLenOf(h);
          if (hBits >= Math.floor(nBits * 0.25) && hBits < pBitsEst - 2) {
            const res = coppersmithFactorPCore(n, {
              pHigh: h,
              pBits: pBitsEst,
              beta,
              dimCap: 20,
              maxMs: Math.max(500, deadline - performance.now()),
              checkAbort: checkStop,
            });
            if (res.ok && res.p * res.q === n) {
              decryptGroupsForN(n, { p: res.p, q: res.q }, checkStop);
              usedIdx.push(g.index);
              hit = true;
              reason = `Coppersmith Partial-p hint (${res.modeTag}, dim ${res.dims}) factored n cleanly.`;
            }
          }
        }
      }
      pushDiag(meta, usedIdx, hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "coppersmith_short_pad") {
      const byN = new Map();
      for (const g of groups) {
        if (g.n === undefined || g.e !== 3n || g.c === undefined) continue;
        if (plainByGroup.has(g.index)) continue;
        const k = g.n.toString();
        if (!byN.has(k)) byN.set(k, []);
        byN.get(k).push(g);
      }
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires two same-modulus e=3 ciphertexts with small unknown short-pad difference.";
      const hasSpHints = vars.padBits !== undefined || vars.deltaShiftBits !== undefined || vars.deltaBase !== undefined;

      for (const list of byN.values()) {
        if (list.length < 2 || checkStop()) continue;
        const n = list[0].n;
        const nBits = bitLenOf(n);
        const padBits = vars.padBits !== undefined
          ? Number(vars.padBits)
          : vars.unknownBits !== undefined && !vars.pHigh && !vars.pLow
            ? Number(vars.unknownBits)
            : nBits <= 640
              ? Math.max(8, Math.min(40, Math.floor(nBits / 12)))
              : Math.min(48, Math.floor(nBits / 18));
        const dimCap = hasSpHints ? 28 : (nBits <= 640 ? 20 : 16);
        let pairTried = 0;
        for (let i = 0; i < list.length && !hit && pairTried < 6 && !checkStop(); i++) {
          for (let j = i + 1; j < list.length && !hit && pairTried < 6 && !checkStop(); j++) {
            const g1 = list[i];
            const g2 = list[j];
            if (g1.c === g2.c) continue;
            applicable = true;
            pairTried++;
            const remMs = Math.max(800, deadline - performance.now());
            const res = coppersmithShortPadCore(n, 3n, g1.c, g2.c, {
              deltaBase: vars.deltaBase,
              deltaShiftBits: vars.deltaShiftBits,
              padBits,
              dimCap,
              maxMs: remMs,
              checkAbort: checkStop,
            });
            if (res.ok) {
              if (res.factor) {
                decryptGroupsForN(n, { p: res.factor, q: n / res.factor }, checkStop);
                usedIdx.push(g1.index, g2.index);
                hit = true;
                reason = `Coppersmith Short Pad (dim ${res.dims}) factored modulus n during GCD.`;
              } else {
                recordPlaintext(g1.index, res.m1, (mv) => powMod(mv, 3n, n) === modNorm(g1.c, n));
                recordPlaintext(g2.index, res.m2, (mv) => powMod(mv, 3n, n) === modNorm(g2.c, n));
                usedIdx.push(g1.index, g2.index);
                hit = true;
                reason = `Coppersmith Short Pad (dim ${res.dims}, LLL ${res.lllMs} ms) + Franklin-Reiter recovered and verified m1, m2.`;
              }
            } else if (res.reason) {
              reason = res.reason;
            }
          }
        }
      }
      pushDiag(meta, [...new Set(usedIdx)], hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "coppersmith_stereotyped") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires small-e (n, e <= 32, c) with knownPrefix or knownSuffix.";

      const prefixRaw = vars.knownPrefix;
      const suffixRaw = vars.knownSuffix;
      if (prefixRaw !== undefined || suffixRaw !== undefined) {
        const prefB = prefixRaw !== undefined ? parseFlexibleBytes(prefixRaw) : { ok: true, bytes: new Uint8Array(0) };
        const suffB = suffixRaw !== undefined ? parseFlexibleBytes(suffixRaw) : { ok: true, bytes: new Uint8Array(0) };
        const prefixBytes = prefB.ok ? prefB.bytes : new Uint8Array(0);
        const suffixBytes = suffB.ok ? suffB.bytes : new Uint8Array(0);
        const beta = typeof vars.beta === "number" ? vars.beta : 1;

        for (const g of groups) {
          if (g.n === undefined || g.e === undefined || g.c === undefined) continue;
          if (g.e < 2n || g.e > 32n) continue;
          if (plainByGroup.has(g.index)) continue;
          applicable = true;

          const uList = vars.unknownBytes !== undefined
            ? [Number(vars.unknownBytes)]
            : g.e <= 5n
              ? Array.from({ length: Math.min(8, Math.max(1, Math.floor(bitLenOf(g.n) / (Number(g.e) * 8)))) }, (_, idx) => idx + 1)
              : [];

          for (const u of uList) {
            if (checkStop()) break;
            try {
              const report = coppersmithStereotyped(g.n, g.e, g.c, prefixBytes, suffixBytes, u, beta, 16, 0n);
              const mMatch = /完整明文 m\s*=\s*(\d+)/.exec(report);
              if (mMatch) {
                const m = BigInt(mMatch[1]);
                if (beta === 1) {
                  if (recordPlaintext(g.index, m, (mv) => powMod(mv, g.e, g.n) === modNorm(g.c, g.n))) {
                    usedIdx.push(g.index);
                    hit = true;
                    reason = `Coppersmith stereotyped LLL recovered and verified m (unknownBytes=${u}).`;
                    break;
                  }
                } else {
                  const facMatch = /gcd\(\(m\^e\s*−\s*c\)\s*mod\s*n,\s*n\)\s*=\s*(\d+)/.exec(report);
                  if (facMatch) {
                    const pf = BigInt(facMatch[1]);
                    if (pf > 1n && pf < g.n && g.n % pf === 0n) {
                      decryptGroupsForN(g.n, { p: pf, q: g.n / pf }, checkStop);
                      usedIdx.push(g.index);
                      hit = true;
                      reason = `Coppersmith stereotyped (beta=${beta}) recovered factor p.`;
                      break;
                    }
                  }
                }
              }
            } catch {
              // Keep trying remaining u candidates or groups
            }
          }
        }
      }
      pushDiag(meta, usedIdx, hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "partial_key_exposure") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires (n, e) with leaked dLow (LSB) or dHigh (MSB).";
      if (vars.dLow !== undefined || vars.dHigh !== undefined) {
        for (const g of groups) {
          if (g.n === undefined || g.e === undefined || g.n <= 3n || (g.n & 1n) === 0n || factoredByN.has(g.n.toString())) continue;
          applicable = true;
          const remMs = Math.max(200, Math.min(2500, Math.floor(deadline - performance.now())));
          const res = vars.dLow !== undefined
            ? partialKeyExposureLsbCore(g.n, g.e, vars.dLow, { knownBits: vars.knownBits, maxMs: remMs, signal })
            : partialKeyExposureMsbCore(g.n, g.e, vars.dHigh, { knownBits: vars.knownBits, maxMs: remMs, signal });
          if (res?.ok && res.p && res.q && res.p * res.q === g.n) {
            decryptGroupsForN(g.n, { p: res.p, q: res.q, d: res.d }, checkStop);
            usedIdx.push(g.index);
            hit = true;
            reason = `Partial private key exposure (${vars.dLow !== undefined ? "LSB" : "MSB"}) recovered p, q, d.`;
            break;
          }
          if (res?.reason) reason = res.reason;
        }
      }
      pushDiag(meta, usedIdx, hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "boneh_durfee") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      let reason = "Requires large e comparable to n (or explicit boneh_durfee selection).";
      const explicitBd = Boolean(selectedSet && selectedSet.has("boneh_durfee"));
      for (const g of groups) {
        if (g.n === undefined || g.e === undefined || g.n <= 3n || (g.n & 1n) === 0n || (g.e & 1n) === 0n || factoredByN.has(g.n.toString())) continue;
        const nBits = bitLenOf(g.n);
        const eBits = bitLenOf(g.e);
        if (!explicitBd && eBits < Math.floor(nBits * 0.7)) continue;
        applicable = true;
        const remMs = Math.max(250, Math.min(2000, Math.floor(deadline - performance.now())));
        const res = bonehDurfeeAttackCore(g.n, g.e, { maxMs: remMs, maxDim: 28, signal });
        if (res?.ok && res.p && res.q && res.p * res.q === g.n) {
          decryptGroupsForN(g.n, { p: res.p, q: res.q, d: res.d }, checkStop);
          usedIdx.push(g.index);
          hit = true;
          reason = `Boneh-Durfee lattice recovered d (${bitLenOf(res.d)}-bit) and factored n.`;
          break;
        }
        if (res?.reason) reason = res.reason;
      }
      pushDiag(meta, usedIdx, hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "roca_fingerprint") {
      let applicable = false;
      let hit = false;
      let warn = false;
      const usedIdx = [];
      let reason = "No odd composite modulus present for ROCA check.";
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || (g.n & 1n) === 0n || factoredByN.has(g.n.toString())) continue;
        applicable = true;
        const det = rocaDetectCore(g.n);
        if (det.ok && (det.vulnerable || det.demoSubPrimorialDetected)) {
          usedIdx.push(g.index);
          warn = true;
          reason = `ROCA fingerprint detected (CVE-2017-15361, ${bitLenOf(g.n)}-bit modulus).`;
          if (bitLenOf(g.n) <= 512 && !checkStop()) {
            const remMs = Math.max(200, Math.min(1800, Math.floor(deadline - performance.now())));
            const fac = rocaDemoFactorCore(g.n, { e: g.e ?? 65537n, detection: det, maxMs: remMs, maxTrials: 300, signal });
            if (fac?.ok && fac.p && fac.q && fac.p * fac.q === g.n) {
              decryptGroupsForN(g.n, { p: fac.p, q: fac.q }, checkStop);
              hit = true;
              reason = "ROCA vulnerability verified and factored modulus within demo budget.";
              break;
            }
          }
        } else {
          reason = "ROCA 39-prime discrete-log fingerprint negative (not Infineon ROCA vulnerable).";
        }
      }
      pushDiag(meta, usedIdx, hit ? "verified_recovered" : warn ? "heuristic_warn" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable", reason, stepT0);
      continue;
    }

    if (id === "fermat") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredByN.has(g.n.toString())) continue;
        applicable = true;
        // Fast initial range via rsatool.js fermatFactor
        let res = fermatFactor(g.n, 4096);
        if (!res && !checkStop()) {
          // Chunked continuation strictly bounded by remaining time & AbortSignal
          let a = isqrt(g.n) + 1n + 4096n;
          const cap = 150000;
          for (let iter = 4096; iter < cap; iter++) {
            if ((iter & 255) === 0 && checkStop()) break;
            const b2 = a * a - g.n;
            const b = isqrt(b2);
            if (b * b === b2) {
              res = { p: a - b, q: a + b, iter };
              break;
            }
            a += 1n;
          }
        }
        if (res && res.p > 1n && res.q > 1n && res.p * res.q === g.n) {
          decryptGroupsForN(g.n, { p: res.p, q: res.q }, checkStop);
          usedIdx.push(g.index);
          hit = true;
        }
      }
      pushDiag(
        meta,
        usedIdx,
        hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable",
        hit ? "Fermat factorization split close primes p, q." : applicable ? "Primes too far apart within Fermat budget." : "No composite modulus to factor.",
        stepT0
      );
      continue;
    }

    if (id === "pollard_pm1") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      const primes = smallPrimesList();
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredByN.has(g.n.toString())) continue;
        applicable = true;
        let foundP = null;

        // 1. Direct reuse of rsaPollardPm1.js at standard bound
        const rBase = pollardPm1(g.n, 2n, 2000);
        if (rBase.ok && rBase.p > 1n && rBase.p < g.n && g.n % rBase.p === 0n) {
          foundP = rBase.p;
        }

        // 2. Incremental prime-by-prime accumulation (prevents overshooting into gcd=N when both are smooth)
        if (!foundP && !checkStop()) {
          const splitOnGcdN = (base, oddExpLogPrimes, maxTwoPow) => {
            // Compute odd part exponent directly with base, then square up to maxTwoPow times
            let x = base % g.n;
            for (const { pb, exp } of oddExpLogPrimes) {
              x = powMod(x, pb ** exp, g.n);
            }
            const g0 = bigGcd(x - 1n, g.n);
            if (g0 > 1n && g0 < g.n) return g0;
            for (let s = 0; s < maxTwoPow; s++) {
              const xNext = (x * x) % g.n;
              if (xNext === 1n && x !== 1n && x !== g.n - 1n) {
                const gs = bigGcd(x - 1n, g.n);
                if (gs > 1n && gs < g.n) return gs;
              }
              x = xNext;
            }
            return null;
          };

          for (const base of [2n, 3n, 5n]) {
            if (checkStop() || foundP) break;
            let aCur = base % g.n;
            const appliedOdd = [];
            for (let idx = 0; idx < primes.length; idx++) {
              const pSmall = primes[idx];
              if (pSmall > 25000) break;
              if ((idx & 31) === 0 && checkStop()) break;
              const pb = BigInt(pSmall);
              // Give tiny primes extra power headroom (e.g. 2^20, 37^4) while keeping large primes bounded
              const powCap = pSmall <= 50 ? 2500000n : 25000n;
              let pw = pb;
              let exp = 1n;
              while (pw * pb <= powCap) {
                pw *= pb;
                exp++;
              }
              if (pSmall > 2) appliedOdd.push({ pb, exp });
              const prevA = aCur;
              aCur = powMod(aCur, pw, g.n);
              if (pSmall <= 100 || (idx & 15) === 15 || pSmall >= 24900) {
                const gg = bigGcd(aCur - 1n, g.n);
                if (gg > 1n && gg < g.n) {
                  foundP = gg;
                  break;
                }
                if (gg === g.n) {
                  // Both factors became 1 mod p/q in this step; separate by 2-adic / base splitting
                  foundP = splitOnGcdN(base, appliedOdd, 24) || splitOnGcdN(prevA, [], 24);
                  if (foundP) break;
                  // Try different base on same odd factors
                  for (const altBase of [3n, 5n, 7n, 11n, 13n]) {
                    foundP = splitOnGcdN(altBase, appliedOdd, 24);
                    if (foundP) break;
                  }
                  break;
                }
              }
            }
          }
        }
        if (foundP !== null && g.n % foundP === 0n) {
          decryptGroupsForN(g.n, { p: foundP, q: g.n / foundP }, checkStop);
          usedIdx.push(g.index);
          hit = true;
        }
      }
      pushDiag(
        meta,
        usedIdx,
        hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable",
        hit ? "Pollard p-1 factored smooth prime factor." : applicable ? "No B-smooth factor found within B <= 25000 budget." : "No composite modulus to factor.",
        stepT0
      );
      continue;
    }

    if (id === "pollard_rho") {
      let applicable = false;
      let hit = false;
      const usedIdx = [];
      for (const g of groups) {
        if (g.n === undefined || g.n <= 3n || factoredByN.has(g.n.toString())) continue;
        applicable = true;
        let factor = null;
        if (g.n % 2n === 0n) {
          factor = 2n;
        } else {
          // Fast deterministic Floyd via rsatool.js
          const floyd = pollardRho(g.n, 8000);
          if (floyd && floyd.factor > 1n && floyd.factor < g.n) {
            factor = floyd.factor;
          } else if (!checkStop()) {
            // Deterministic Brent with batched GCD and budget/abort polling
            for (const cVal of [1n, 2n, 3n]) {
              if (checkStop() || factor !== null) break;
              let y = 2n;
              let r = 1n;
              let q = 1n;
              let x = y;
              let ys = y;
              let gg = 1n;
              let steps = 0;
              const maxSteps = 200000;
              const mBatch = 128n;
              while (gg === 1n && steps < maxSteps) {
                if (checkStop()) break;
                x = y;
                for (let i = 0n; i < r && steps < maxSteps; i++) {
                  y = (y * y + cVal) % g.n;
                  steps++;
                }
                let k = 0n;
                while (k < r && gg === 1n && steps < maxSteps) {
                  if (checkStop()) break;
                  ys = y;
                  const lim = mBatch < r - k ? mBatch : r - k;
                  for (let i = 0n; i < lim && steps < maxSteps; i++) {
                    y = (y * y + cVal) % g.n;
                    q = (q * (x > y ? x - y : y - x)) % g.n;
                    steps++;
                  }
                  gg = bigGcd(q, g.n);
                  k += mBatch;
                }
                r <<= 1n;
              }
              if (gg === g.n) {
                gg = 1n;
                let back = 0;
                while (gg === 1n && back++ < 256) {
                  ys = (ys * ys + cVal) % g.n;
                  gg = bigGcd(x > ys ? x - ys : ys - x, g.n);
                }
              }
              if (gg > 1n && gg < g.n) factor = gg;
            }
          }
        }
        if (factor !== null && g.n % factor === 0n) {
          decryptGroupsForN(g.n, { p: factor, q: g.n / factor }, checkStop);
          usedIdx.push(g.index);
          hit = true;
        }
      }
      pushDiag(
        meta,
        usedIdx,
        hit ? "verified_recovered" : isAborted() ? "cancelled" : applicable ? "not_found_in_budget" : "not_applicable",
        hit ? "Pollard Rho split factor of n." : applicable ? "No small factor found within Pollard Rho budget." : "No composite modulus to factor.",
        stepT0
      );
      continue;
    }

    pushDiag(meta, [], "not_applicable", `Unknown attack id: ${id}`, stepT0);
  }

  recovered.plaintexts = [...plainByGroup.values()].sort((a, b) => a.groupIndex - b.groupIndex);
  const cancelled = isAborted() || diagnostics.some((d) => d.status === "cancelled");
  const hasAnyRecovery = recovered.plaintexts.length > 0 || recovered.p !== undefined || recovered.d !== undefined;
  const ok = hasAnyRecovery || (!cancelled && diagnostics.some((d) => d.status === "heuristic_warn"));

  const totalMs = Number((performance.now() - tStart).toFixed(2));
  const summaryParts = [];
  if (recovered.plaintexts.length) {
    const flagsAll = recovered.plaintexts.flatMap((pt) => pt.flags);
    summaryParts.push(`Recovered ${recovered.plaintexts.length} verified plaintext(s)${flagsAll.length ? ` (${flagsAll.join(", ")})` : ""}`);
  } else if (recovered.p !== undefined || recovered.d !== undefined) {
    summaryParts.push("Recovered verified RSA private key material (without ciphertext to decrypt)");
  } else if (cancelled) {
    summaryParts.push("Audit cancelled by AbortSignal before recovery");
  } else {
    summaryParts.push(`No RSA secret recovered within budget (${totalMs} ms); ${advisories.length} advisory item(s)`);
  }

  return {
    ok,
    summary: summaryParts.join("; "),
    advisories,
    diagnostics,
    recovered,
  };
}

// ============================================================
// Report formatter & canonical op registration
// ============================================================

function serializeAuditJson(obj) {
  return JSON.stringify(obj, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2);
}

function formatAuditReport(input, mode, recommendRes, auditRes) {
  const lines = [];
  lines.push("=== RSA 弱点智能审计与自动攻破 (RSA Weakness Audit) ===");
  lines.push(`模式: ${mode === "recommend" ? "仅参数解析与攻击推荐" : "智能审计并自动攻破"} | 解析分组: ${recommendRes.groups.length}`);
  if (auditRes) lines.push(`结论: ${auditRes.summary}`);
  lines.push("");

  lines.push("--- 1. 已解析参数概览 ---");
  if (!recommendRes.groups.length) {
    lines.push("  (未识别到 RSA 分组参数)");
  } else {
    for (const g of recommendRes.groups) {
      const nBits = g.n !== undefined ? `${bitLenOf(g.n)}-bit` : "未知";
      const eStr = g.e !== undefined ? g.e.toString() : "未知";
      const cBits = g.c !== undefined ? `${bitLenOf(g.c)}-bit` : "无";
      lines.push(`  [组 #${g.index}] (${g.source}${g.pemSource ? `, PEM:${g.pemSource}` : ""}) n=${nBits}, e=${eStr}, c=${cBits}`);
    }
  }
  lines.push("");

  lines.push("--- 2. 安全参数审计建议 (Advisories) ---");
  if (!recommendRes.advisories.length) {
    lines.push("  (未发现明显参数级异常)");
  } else {
    for (const adv of recommendRes.advisories) {
      lines.push(`  [${adv.level.toUpperCase()}][${adv.code}] ${adv.message}`);
    }
  }
  lines.push("");

  lines.push("--- 3. 攻击向量优先级推荐 ---");
  for (const atk of recommendRes.attacks.slice(0, 10)) {
    const miss = atk.missingParams?.length ? ` [缺: ${atk.missingParams.join(", ")}]` : "";
    lines.push(`  [${atk.readiness}] ${atk.id} (${atk.nameZh}) — ${atk.reason}${miss}`);
  }

  if (auditRes) {
    lines.push("");
    lines.push("--- 4. 执行诊断轨迹 (Diagnostics) ---");
    for (const d of auditRes.diagnostics) {
      lines.push(`  [${d.status}] ${d.attackId} (${d.elapsedMs} ms) — ${d.reason}`);
    }

    lines.push("");
    lines.push("--- 5. 恢复结果与验证 (Recovered & Verified) ---");
    const rec = auditRes.recovered;
    if (rec.p !== undefined) lines.push(`  p = ${rec.p}`);
    if (rec.q !== undefined) lines.push(`  q = ${rec.q}`);
    if (rec.factors && rec.factors.length > 2) lines.push(`  factors = [${rec.factors.join(", ")}]`);
    if (rec.phi !== undefined) lines.push(`  φ(n) = ${rec.phi}`);
    if (rec.d !== undefined) lines.push(`  d = ${rec.d}`);
    if (rec.plaintexts.length === 0) {
      lines.push("  (未恢复明文)");
    } else {
      for (const pt of rec.plaintexts) {
        lines.push(`  [明文 组 #${pt.groupIndex}] m = ${pt.mBigInt}`);
        lines.push(`    hex   = 0x${pt.mHex}`);
        if (pt.utf8 !== undefined) lines.push(`    utf8  = ${pt.utf8}`);
        if (pt.ascii !== undefined && pt.ascii !== pt.utf8) lines.push(`    ascii = ${pt.ascii}`);
        if (pt.flags.length) lines.push(`    flags = ${pt.flags.join(" , ")}`);
      }
    }
  }

  return lines.join("\n");
}

register({
  id: "rsaWeaknessAudit",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  actionModes: [
    { when: { mode: "recommend" }, verbs: { run: "analyze" }, actionKind: "analyze" },
  ],
  tags: ["domain:security", "purpose:cryptanalysis", "math:number-theory", "data:text"],
  cat: "crypto",
  family: "rsaatk",
  familyLabel: "smartAudit",
  name: "RSA 弱点智能审计与自动攻破",
  desc: "从自由粘贴文本（Python 赋值/字典/列表、JSON、PEM/DER X.509 证书与密钥）自动提取 RSA 参数并编排 16 类弱点审计与验证攻破（含 Batch GCD、共模/广义共模、小 e、Håstad、e=3 线性填充差分、Franklin-Reiter、Wiener、Fermat、Pollard p-1/rho、dp/dq 泄露、素数幂 p^k 与小 gcd(e,φ)、Coppersmith partial-p/Short Pad/stereotyped），自动解码 UTF-8/ASCII 与 flag。",
  acceptsBytes: true,
  noAuto: true,
  params: [
    {
      key: "mode",
      label: "运行模式",
      labelKey: "op.rsaWeaknessAudit.param.mode",
      type: "select",
      default: "audit",
      options: [
        { value: "audit", label: "智能审计并自动攻破", labelKey: "op.rsaWeaknessAudit.param.mode.audit" },
        { value: "recommend", label: "仅参数解析与攻击推荐", labelKey: "op.rsaWeaknessAudit.param.mode.recommend" },
      ],
    },
    {
      key: "maxMs",
      label: "总预算时间上限 (ms)",
      labelKey: "op.rsaWeaknessAudit.param.maxMs",
      type: "number",
      default: 5000,
      placeholder: "默认 5000 ms（防浏览器长循环卡死）",
    },
    {
      key: "selectedAttacks",
      label: "指定攻击向量（可选，逗号分隔）",
      labelKey: "op.rsaWeaknessAudit.param.selectedAttacks",
      type: "text",
      default: "",
      placeholder: "留空自动编排；如 wiener,franklin_reiter,fermat",
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.rsaWeaknessAudit.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "人类可读审计报告", labelKey: "op.rsaWeaknessAudit.param.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.rsaWeaknessAudit.param.outputFormat.json" },
      ],
    },
  ],
  run: (text, p = {}) => {
    const rawInput = p?.rawBytes != null ? p.rawBytes : text;
    const mode = String(p?.mode || "audit") === "recommend" ? "recommend" : "audit";
    const outputFormat = String(p?.outputFormat || "report") === "json" ? "json" : "report";
    const maxMs = Number.isFinite(Number(p?.maxMs)) && Number(p.maxMs) > 0 ? Math.min(60000, Number(p.maxMs)) : 5000;
    const selectedRaw = String(p?.selectedAttacks || "").trim();
    const selectedAttacks = selectedRaw
      ? selectedRaw.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean)
      : undefined;

    const parsed = normalizeAuditInput(rawInput);
    if (!parsed.ok && parsed.groups.length === 0) {
      throw new Error(parsed.errors[0] || "未能从输入识别有效的 RSA 参数、JSON 或 PEM/DER 密钥证书");
    }

    const rec = recommendRsaAttacks(parsed);
    const audit = mode === "recommend"
      ? null
      : analyzeRsaWeaknesses(parsed, { selectedAttacks, maxMs, signal: p?.signal });

    if (outputFormat === "json") {
      return serializeAuditJson(mode === "recommend" ? rec : { recommendation: rec, audit });
    }
    return formatAuditReport(rawInput, mode, rec, audit);
  },
});

export default {
  recommendRsaAttacks,
  analyzeRsaWeaknesses,
};
