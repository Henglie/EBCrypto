// Zero-knowledge composition and range-proof protocols:
// 1. CDS94 Sigma AND/OR composition Fiat-Shamir NIZK:
//    Cramer, Damgard, Schoenmakers (CRYPTO 1994), "Proofs of Partial Knowledge and
//    Simplified Design of Witness Hiding Protocols"; Damgard (CPT 2010).
//    Supports P256-SHA256 and ristretto255-SHA512 with RFC 9380 HashToScalar.
// 2. Bulletproofs single-value inner-product range proof:
//    Bunz, Bootle, Boneh, Poelstra, Wuille, Maxwell (IEEE S&P 2018),
//    "Bulletproofs: Short Proofs for Confidential Transactions and More", §§3-4.
//    Explicit clean-room profile Bulletproofs-Ristretto255-SHA512-v1 using
//    RFC 9380 hash_to_ristretto255 orthogonal generators and SHA-512 Fiat-Shamir
//    transcript (distinct from Dalek Merlin/Strobe128 wire serialization).
// Pure module, zero DOM/UI dependencies; all randomness flows through randSource.
import { register } from './registry.js';
import { randomBytes } from './randSource.js';
import { p256, p256_hasher } from './lib/nobleGroups/curves/nist.js';
import { ristretto255, ristretto255_hasher } from './lib/nobleGroups/curves/ed25519.js';
import { mulAddUnsafe } from './lib/nobleGroups/curves/abstract/curve.js';
import { sha512 } from './lib/nobleGroups/hashes/sha2.js';
import {
  concatBytes,
  bytesToHex,
  hexToBytes,
  bytesToNumberBE,
  bytesToNumberLE,
  numberToBytesBE,
  numberToBytesLE,
} from './lib/nobleGroups/curves/utils.js';

const utf8 = value => new TextEncoder().encode(value);
const mod = (value, order) => ((value % order) + order) % order;
const lp32 = bytes => concatBytes(numberToBytesBE(bytes.length, 4), bytes);

function object(value, keys) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    Object.keys(value).length !== keys.length ||
    keys.some(key => !Object.hasOwn(value, key))
  ) {
    throw new Error('Unexpected proof/statement fields');
  }
  return value;
}

function json(text) {
  if (typeof text !== 'string' || text.length > 65536) {
    throw new Error('JSON must be text, at most 64 KiB');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Invalid proof/statement JSON');
  }
}

function hex(text, size) {
  if (typeof text !== 'string' || text.length !== size * 2 || !/^[0-9a-f]+$/i.test(text)) {
    throw new Error(`Expected exactly ${size} bytes of hex`);
  }
  return hexToBytes(text);
}

function checkContext(context) {
  if (typeof context !== 'string') {
    throw new Error('Context must be UTF-8 text');
  }
  const bytes = utf8(context);
  if (bytes.length > 4096) {
    throw new Error('Context must be at most 4096 UTF-8 bytes');
  }
  return bytes;
}

function encodeScalar(value, size, little = false) {
  return little ? numberToBytesLE(value, size) : numberToBytesBE(value, size);
}

function parseScalar(text, order, size, little = false, nonzero = false) {
  const bytes = hex(text, size);
  const n = little ? bytesToNumberLE(bytes) : bytesToNumberBE(bytes);
  if (n >= order || (nonzero && n === 0n)) {
    throw new Error('Scalar outside its canonical range');
  }
  return n;
}

function parsePoint(Point, text, pointBytes, weierstrass, rejectIdentity = true) {
  const bytes = hex(text, pointBytes);
  if (weierstrass && bytes[0] !== 0x02 && bytes[0] !== 0x03) {
    throw new Error('Expected canonical compressed SEC 1 point');
  }
  const P = Point.fromBytes(bytes);
  if (P.equals(Point.ZERO)) {
    if (rejectIdentity) {
      throw new Error('Point must not be the group identity');
    }
    return P;
  }
  P.assertValidity();
  return P;
}

function parsePair(text, p) {
  if (p.fields != null) {
    if (String(text ?? '').trim()) {
      throw new Error('Use either named input fields or a JSON envelope');
    }
    object(p.fields, ['statement', 'proof']);
    const get = key => {
      const v = p.fields[key];
      if (typeof v === 'string') return v;
      if (v && v.kind === 'text' && typeof v.value === 'string') return v.value;
      throw new Error('Proof input fields require UTF-8 text');
    };
    return { statement: json(get('statement')), proof: json(get('proof')) };
  }
  const value = object(json(String(text ?? '')), ['statement', 'proof']);
  const proofObj = typeof value.proof === 'string' ? json(value.proof) : value.proof;
  return { statement: value.statement, proof: proofObj };
}

function product(value, prefix) {
  const text = JSON.stringify(value, null, 2);
  return {
    status: 'ok',
    text,
    json: {
      statement: value.statement,
      proof: value.proof,
    },
    files: [
      {
        name: prefix + '-statement.json',
        mime: 'application/json',
        bytes: utf8(JSON.stringify(value.statement, null, 2)),
      },
      {
        name: prefix + '-proof.json',
        mime: 'application/json',
        bytes: utf8(JSON.stringify(value.proof, null, 2)),
      },
    ],
  };
}

// ============================================================================
// Part 1: CDS94 Sigma Protocol AND / OR Composition Fiat-Shamir NIZK
// ============================================================================

const SIGMA_SUITE_MAP = Object.freeze({
  'P256-SHA256': Object.freeze({
    name: 'P256-SHA256',
    Point: p256.Point,
    order: p256.Point.Fn.ORDER,
    pointBytes: 33,
    scalarBytes: 32,
    isLE: false,
    weierstrass: true,
    challengeDst: utf8('SigmaCompose-v1-P256-SHA256'),
    nonceDst: utf8('SigmaCompose-v1-Nonce-P256-SHA256'),
    hashToScalar: (msg, dst) => p256_hasher.hashToScalar(msg, { DST: dst }),
  }),
  'ristretto255-SHA512': Object.freeze({
    name: 'ristretto255-SHA512',
    Point: ristretto255.Point,
    order: ristretto255.Point.Fn.ORDER,
    pointBytes: 32,
    scalarBytes: 32,
    isLE: true,
    weierstrass: false,
    challengeDst: utf8('SigmaCompose-v1-ristretto255-SHA512'),
    nonceDst: utf8('SigmaCompose-v1-Nonce-ristretto255-SHA512'),
    hashToScalar: (msg, dst) => ristretto255_hasher.hashToScalar(msg, { DST: dst }),
  }),
});

export const SIGMA_SUITES = Object.freeze(Object.keys(SIGMA_SUITE_MAP));

function sigmaProfile(mode, suite) {
  if (mode !== 'or' && mode !== 'and') {
    throw new Error('Sigma composition mode must be "or" or "and"');
  }
  if (!Object.hasOwn(SIGMA_SUITE_MAP, suite)) {
    throw new Error(`Unsupported Sigma composition suite: ${suite}`);
  }
  return `CDS94-Sigma-${mode.toUpperCase()}-${suite}-v1`;
}

function sigmaChallenge(cfg, profile, Y1, Y2, T1, T2, ctxBytes) {
  const transcript = concatBytes(
    lp32(utf8(profile)),
    lp32(cfg.Point.BASE.toBytes()),
    lp32(Y1.toBytes()),
    lp32(Y2.toBytes()),
    lp32(T1.toBytes()),
    lp32(T2.toBytes()),
    lp32(ctxBytes)
  );
  return cfg.hashToScalar(transcript, cfg.challengeDst);
}

function sigmaSeededScalar(cfg, seedBytes, label, nonzero) {
  const labelBytes = lp32(utf8(label));
  const framedSeed = lp32(seedBytes);
  for (let ctr = 0; ctr < 256; ctr++) {
    const s = cfg.hashToScalar(concatBytes(labelBytes, framedSeed, new Uint8Array([ctr])), cfg.nonceDst);
    if (!nonzero || s !== 0n) return s;
  }
  throw new Error('Failed to derive deterministic nonce scalar');
}

export function sigmaComposeProve(options = {}) {
  const mode = options.mode == null || options.mode === '' ? 'or' : String(options.mode);
  const suite = options.suite == null || options.suite === '' ? 'P256-SHA256' : String(options.suite);
  const context = options.context == null ? '' : String(options.context);
  const ctxBytes = checkContext(context);
  const profile = sigmaProfile(mode, suite);
  const cfg = SIGMA_SUITE_MAP[suite];
  const { Point, order, pointBytes, scalarBytes, isLE, weierstrass } = cfg;

  const w1Raw = options.witness1 == null ? '' : String(options.witness1).trim();
  const w2Raw = options.witness2 == null ? '' : String(options.witness2).trim();
  const pk1Raw = options.publicKey1 == null ? '' : String(options.publicKey1).trim();
  const pk2Raw = options.publicKey2 == null ? '' : String(options.publicKey2).trim();
  const seedRaw = options.nonceSeed == null ? '' : String(options.nonceSeed).trim();
  const seedBytes = seedRaw ? hex(seedRaw, 32) : randomBytes(32);

  const draw = (label, nonzero) => sigmaSeededScalar(cfg, seedBytes, label, nonzero);

  if (mode === 'and') {
    if (!w1Raw || !w2Raw) {
      throw new Error('AND mode requires both witness1 and witness2');
    }
    const x1 = parseScalar(w1Raw, order, scalarBytes, isLE, true);
    const x2 = parseScalar(w2Raw, order, scalarBytes, isLE, true);
    const Y1 = Point.BASE.multiply(x1);
    const Y2 = Point.BASE.multiply(x2);
    if (pk1Raw && !parsePoint(Point, pk1Raw, pointBytes, weierstrass, true).equals(Y1)) {
      throw new Error('publicKey1 does not match witness1');
    }
    if (pk2Raw && !parsePoint(Point, pk2Raw, pointBytes, weierstrass, true).equals(Y2)) {
      throw new Error('publicKey2 does not match witness2');
    }
    const k1 = draw('k1', true);
    const k2 = draw('k2', true);
    const T1 = Point.BASE.multiply(k1);
    const T2 = Point.BASE.multiply(k2);
    const c = sigmaChallenge(cfg, profile, Y1, Y2, T1, T2, ctxBytes);
    const r1 = mod(k1 - c * x1, order);
    const r2 = mod(k2 - c * x2, order);
    return {
      statement: {
        profile,
        mode: 'and',
        suite,
        publicKey1: Y1.toHex(),
        publicKey2: Y2.toHex(),
        context,
      },
      proof: {
        T1: T1.toHex(),
        T2: T2.toHex(),
        r1: bytesToHex(encodeScalar(r1, scalarBytes, isLE)),
        r2: bytesToHex(encodeScalar(r2, scalarBytes, isLE)),
      },
    };
  }

  // mode === 'or' (1-of-2 witness-indistinguishable CDS94 composition)
  const has1 = w1Raw.length > 0;
  const has2 = w2Raw.length > 0;
  if (has1 === has2) {
    throw new Error('OR mode requires exactly one of witness1 or witness2');
  }

  let xReal, Y1, Y2, YSim;
  if (has1) {
    xReal = parseScalar(w1Raw, order, scalarBytes, isLE, true);
    Y1 = Point.BASE.multiply(xReal);
    if (pk1Raw && !parsePoint(Point, pk1Raw, pointBytes, weierstrass, true).equals(Y1)) {
      throw new Error('publicKey1 does not match witness1');
    }
    if (!pk2Raw) {
      throw new Error('OR mode with witness1 requires publicKey2');
    }
    Y2 = parsePoint(Point, pk2Raw, pointBytes, weierstrass, true);
    YSim = Y2;
  } else {
    xReal = parseScalar(w2Raw, order, scalarBytes, isLE, true);
    Y2 = Point.BASE.multiply(xReal);
    if (pk2Raw && !parsePoint(Point, pk2Raw, pointBytes, weierstrass, true).equals(Y2)) {
      throw new Error('publicKey2 does not match witness2');
    }
    if (!pk1Raw) {
      throw new Error('OR mode with witness2 requires publicKey1');
    }
    Y1 = parsePoint(Point, pk1Raw, pointBytes, weierstrass, true);
    YSim = Y1;
  }

  const k = draw('k', true);
  const TReal = Point.BASE.multiply(k);
  let cSim, rSim, TSim;
  for (let attempt = 0; attempt < 32; attempt++) {
    const suffix = attempt === 0 ? '' : `:${attempt}`;
    cSim = draw('cSim' + suffix, false);
    rSim = draw('rSim' + suffix, false);
    TSim = Point.BASE.multiplyUnsafe(rSim).add(YSim.multiplyUnsafe(cSim));
    if (!TSim.equals(Point.ZERO)) break;
    if (seedRaw) throw new Error('Degenerate simulated commitment for fixed seed');
  }
  if (TSim.equals(Point.ZERO)) {
    throw new Error('Failed to generate non-identity simulated commitment');
  }

  const [T1, T2] = has1 ? [TReal, TSim] : [TSim, TReal];
  const c = sigmaChallenge(cfg, profile, Y1, Y2, T1, T2, ctxBytes);
  const cReal = mod(c - cSim, order);
  const rReal = mod(k - cReal * xReal, order);
  const [c1, c2, r1, r2] = has1 ? [cReal, cSim, rReal, rSim] : [cSim, cReal, rSim, rReal];

  return {
    statement: {
      profile,
      mode: 'or',
      suite,
      publicKey1: Y1.toHex(),
      publicKey2: Y2.toHex(),
      context,
    },
    proof: {
      T1: T1.toHex(),
      T2: T2.toHex(),
      c1: bytesToHex(encodeScalar(c1, scalarBytes, isLE)),
      c2: bytesToHex(encodeScalar(c2, scalarBytes, isLE)),
      r1: bytesToHex(encodeScalar(r1, scalarBytes, isLE)),
      r2: bytesToHex(encodeScalar(r2, scalarBytes, isLE)),
    },
  };
}

export function sigmaComposeVerify(statement, proof) {
  object(statement, ['profile', 'mode', 'suite', 'publicKey1', 'publicKey2', 'context']);
  const expectedProfile = sigmaProfile(statement.mode, statement.suite);
  if (statement.profile !== expectedProfile) {
    throw new Error('Sigma composition profile mismatch');
  }
  const ctxBytes = checkContext(statement.context);
  const cfg = SIGMA_SUITE_MAP[statement.suite];
  const { Point, order, pointBytes, scalarBytes, isLE, weierstrass } = cfg;

  const Y1 = parsePoint(Point, statement.publicKey1, pointBytes, weierstrass, true);
  const Y2 = parsePoint(Point, statement.publicKey2, pointBytes, weierstrass, true);

  if (statement.mode === 'and') {
    object(proof, ['T1', 'T2', 'r1', 'r2']);
    const T1 = parsePoint(Point, proof.T1, pointBytes, weierstrass, true);
    const T2 = parsePoint(Point, proof.T2, pointBytes, weierstrass, true);
    const r1 = parseScalar(proof.r1, order, scalarBytes, isLE, false);
    const r2 = parseScalar(proof.r2, order, scalarBytes, isLE, false);
    const c = sigmaChallenge(cfg, expectedProfile, Y1, Y2, T1, T2, ctxBytes);
    const ok1 = Point.BASE.multiplyUnsafe(r1).add(Y1.multiplyUnsafe(c)).equals(T1);
    const ok2 = Point.BASE.multiplyUnsafe(r2).add(Y2.multiplyUnsafe(c)).equals(T2);
    return ok1 && ok2;
  }

  object(proof, ['T1', 'T2', 'c1', 'c2', 'r1', 'r2']);
  const T1 = parsePoint(Point, proof.T1, pointBytes, weierstrass, true);
  const T2 = parsePoint(Point, proof.T2, pointBytes, weierstrass, true);
  const c1 = parseScalar(proof.c1, order, scalarBytes, isLE, false);
  const c2 = parseScalar(proof.c2, order, scalarBytes, isLE, false);
  const r1 = parseScalar(proof.r1, order, scalarBytes, isLE, false);
  const r2 = parseScalar(proof.r2, order, scalarBytes, isLE, false);
  const c = sigmaChallenge(cfg, expectedProfile, Y1, Y2, T1, T2, ctxBytes);
  if (mod(c1 + c2, order) !== c) return false;
  const ok1 = Point.BASE.multiplyUnsafe(r1).add(Y1.multiplyUnsafe(c1)).equals(T1);
  const ok2 = Point.BASE.multiplyUnsafe(r2).add(Y2.multiplyUnsafe(c2)).equals(T2);
  return ok1 && ok2;
}

// ============================================================================
// Part 2: Bulletproofs Single-Value Range Proof (Bunz et al., IEEE S&P 2018)
// Profile: Bulletproofs-Ristretto255-SHA512-v1
// ============================================================================

const RP = ristretto255.Point;
const RQ = RP.Fn.ORDER;
export const BULLETPROOF_PROFILE = 'Bulletproofs-Ristretto255-SHA512-v1';
export const BULLETPROOF_BIT_LENGTHS = Object.freeze([8, 16, 32, 64]);
const BP_GEN_DST = utf8('Bulletproofs-Ristretto255-SHA512-v1-Generators');
const BP_NONCE_PREFIX = utf8('Bulletproofs-Ristretto255-SHA512-v1-Nonce');

const _bpGenCache = { B: RP.BASE, B_blinding: null, G: [], H: [] };

export function bulletproofGenerators(n) {
  if (!BULLETPROOF_BIT_LENGTHS.includes(n)) {
    throw new Error('Bulletproof bitLength must be 8, 16, 32, or 64');
  }
  if (!_bpGenCache.B_blinding) {
    _bpGenCache.B_blinding = ristretto255_hasher.hashToCurve(utf8('B_blinding'), { DST: BP_GEN_DST });
  }
  for (let i = _bpGenCache.G.length; i < n; i++) {
    const idx = numberToBytesBE(i, 4);
    _bpGenCache.G.push(ristretto255_hasher.hashToCurve(concatBytes(utf8('G'), idx), { DST: BP_GEN_DST }));
    _bpGenCache.H.push(ristretto255_hasher.hashToCurve(concatBytes(utf8('H'), idx), { DST: BP_GEN_DST }));
  }
  return {
    B: _bpGenCache.B,
    B_blinding: _bpGenCache.B_blinding,
    G: _bpGenCache.G.slice(0, n),
    H: _bpGenCache.H.slice(0, n),
  };
}

function createBpTranscript(domain) {
  let chain = sha512(concatBytes(lp32(utf8(BULLETPROOF_PROFILE)), lp32(utf8(domain))));
  return {
    append(label, data) {
      chain = sha512(concatBytes(chain, new Uint8Array([0x01]), lp32(utf8(label)), lp32(data)));
    },
    challengeScalar(label) {
      const lb = lp32(utf8(label));
      const out = sha512(concatBytes(chain, new Uint8Array([0x02]), lb));
      chain = sha512(concatBytes(chain, new Uint8Array([0x03]), lb, out));
      const s = mod(bytesToNumberLE(out), RQ);
      if (s === 0n) throw new Error('Degenerate zero transcript challenge');
      return s;
    },
  };
}

function bpSeededScalar(seedBytes, label, nonzero = false) {
  const lb = lp32(utf8(label));
  for (let ctr = 0; ctr < 256; ctr++) {
    const h = sha512(concatBytes(BP_NONCE_PREFIX, lb, seedBytes, new Uint8Array([ctr])));
    const s = mod(bytesToNumberLE(h), RQ);
    if (!nonzero || s !== 0n) return s;
  }
  throw new Error('Failed to derive deterministic Bulletproof scalar');
}

function innerProduct(a, b) {
  let acc = 0n;
  for (let i = 0; i < a.length; i++) {
    acc = (acc + a[i] * b[i]) % RQ;
  }
  return mod(acc, RQ);
}

function parseBitLength(raw) {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  if (!BULLETPROOF_BIT_LENGTHS.includes(n)) {
    throw new Error('bitLength must be one of 8, 16, 32, 64');
  }
  return n;
}

function parseRangeValue(raw, bitLength) {
  let v;
  if (typeof raw === 'bigint') {
    v = raw;
  } else if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw) || raw < 0) {
      throw new Error('value must be a non-negative integer');
    }
    v = BigInt(raw);
  } else if (typeof raw === 'string') {
    const s = raw.trim();
    if (!/^\d+$/.test(s)) {
      throw new Error('value must be a non-negative base-10 integer');
    }
    v = BigInt(s);
  } else {
    throw new Error('value must be a non-negative integer');
  }
  const limit = 1n << BigInt(bitLength);
  if (v < 0n || v >= limit) {
    throw new Error(`value must satisfy 0 <= value < 2^${bitLength}`);
  }
  return v;
}

function scalarInv(s) {
  if (s === 0n) throw new Error('Cannot invert zero scalar');
  return RP.Fn.inv(s);
}

function r255Msm(points, scalars) {
  const norm = new Array(scalars.length);
  for (let i = 0; i < scalars.length; i++) {
    norm[i] = mod(scalars[i], RQ);
  }
  return mulAddUnsafe(RP, points, norm);
}

export function bulletproofRangeProve(options = {}) {
  const n = parseBitLength(options.bitLength == null || options.bitLength === '' ? 32 : options.bitLength);
  const value = parseRangeValue(options.value, n);
  const context = options.context == null ? '' : String(options.context);
  const ctxBytes = checkContext(context);

  const blindRaw = options.blinding == null ? '' : String(options.blinding).trim();
  const seedRaw = options.nonceSeed == null ? '' : String(options.nonceSeed).trim();
  // Draw one fresh 32-byte master seed from randSource whenever any randomness is needed,
  // then domain-separate every scalar so custom/server randSource modes stay unbiased and distinct.
  const ephemSeed = !blindRaw || !seedRaw ? randomBytes(32) : null;
  const gamma = blindRaw
    ? parseScalar(blindRaw, RQ, 32, true, true)
    : bpSeededScalar(ephemSeed, 'blinding', true);

  const seedBytes = seedRaw ? hex(seedRaw, 32) : ephemSeed;
  const draw = (label, nonzero = false) => bpSeededScalar(seedBytes, label, nonzero);

  const { B, B_blinding, G, H } = bulletproofGenerators(n);

  // Value commitment V = v*B + gamma*B_blinding
  const V = (value === 0n ? RP.ZERO : B.multiplyUnsafe(value)).add(B_blinding.multiply(gamma));
  if (V.equals(RP.ZERO)) {
    throw new Error('Degenerate identity value commitment');
  }

  const tr = createBpTranscript('rangeproof');
  tr.append('bitLength', numberToBytesBE(n, 4));
  tr.append('context', ctxBytes);
  tr.append('V', V.toBytes());

  const aL = new Array(n);
  const aR = new Array(n);
  const sL = new Array(n);
  const sR = new Array(n);
  const alpha = draw('alpha', true);
  const rho = draw('rho', true);

  let A = B_blinding.multiply(alpha);
  for (let i = 0; i < n; i++) {
    const bit = (value >> BigInt(i)) & 1n;
    aL[i] = bit;
    aR[i] = bit === 1n ? 0n : RQ - 1n;
    if (bit === 1n) {
      A = A.add(G[i]);
    } else {
      A = A.add(H[i].negate());
    }
    sL[i] = draw(`sL:${i}`, false);
    sR[i] = draw(`sR:${i}`, false);
  }

  const S = r255Msm([B_blinding, ...G, ...H], [rho, ...sL, ...sR]);

  tr.append('A', A.toBytes());
  tr.append('S', S.toBytes());

  const y = tr.challengeScalar('y');
  const z = tr.challengeScalar('z');
  const z2 = mod(z * z, RQ);

  const yPows = new Array(n);
  yPows[0] = 1n;
  for (let i = 1; i < n; i++) yPows[i] = mod(yPows[i - 1] * y, RQ);

  const l0 = new Array(n);
  const l1 = sL;
  const r0 = new Array(n);
  const r1 = new Array(n);
  for (let i = 0; i < n; i++) {
    l0[i] = mod(aL[i] - z, RQ);
    const twoI = mod(1n << BigInt(i), RQ);
    r0[i] = mod(yPows[i] * mod(aR[i] + z, RQ) + z2 * twoI, RQ);
    r1[i] = mod(yPows[i] * sR[i], RQ);
  }

  const t1 = mod(innerProduct(l0, r1) + innerProduct(l1, r0), RQ);
  const t2 = innerProduct(l1, r1);

  const tau1 = draw('tau1', true);
  const tau2 = draw('tau2', true);
  const T1 = B.multiplyUnsafe(t1).add(B_blinding.multiply(tau1));
  const T2 = B.multiplyUnsafe(t2).add(B_blinding.multiply(tau2));

  tr.append('T1', T1.toBytes());
  tr.append('T2', T2.toBytes());

  const x = tr.challengeScalar('x');
  const x2 = mod(x * x, RQ);

  const lVec = new Array(n);
  const rVec = new Array(n);
  for (let i = 0; i < n; i++) {
    lVec[i] = mod(l0[i] + x * l1[i], RQ);
    rVec[i] = mod(r0[i] + x * r1[i], RQ);
  }

  const tHat = innerProduct(lVec, rVec);
  const tauX = mod(tau2 * x2 + tau1 * x + z2 * gamma, RQ);
  const mu = mod(alpha + rho * x, RQ);

  tr.append('t_hat', numberToBytesLE(tHat, 32));
  tr.append('tau_x', numberToBytesLE(tauX, 32));
  tr.append('mu', numberToBytesLE(mu, 32));

  const w = tr.challengeScalar('w');
  const Q = B.multiplyUnsafe(w);

  const yInv = scalarInv(y);
  let yInvPow = 1n;
  let gCur = G.slice();
  let hCur = new Array(n);
  for (let i = 0; i < n; i++) {
    hCur[i] = H[i].multiplyUnsafe(yInvPow);
    yInvPow = mod(yInvPow * yInv, RQ);
  }

  let aCur = lVec;
  let bCur = rVec;
  const LHex = [];
  const RHex = [];

  for (let m = n; m > 1; m >>= 1) {
    const half = m >> 1;
    const aLHalf = aCur.slice(0, half);
    const aRHalf = aCur.slice(half);
    const bLHalf = bCur.slice(0, half);
    const bRHalf = bCur.slice(half);
    const gLHalf = gCur.slice(0, half);
    const gRHalf = gCur.slice(half);
    const hLHalf = hCur.slice(0, half);
    const hRHalf = hCur.slice(half);

    const cL = innerProduct(aLHalf, bRHalf);
    const cR = innerProduct(aRHalf, bLHalf);
    const Lj = r255Msm([...gRHalf, ...hLHalf, Q], [...aLHalf, ...bRHalf, cL]);
    const Rj = r255Msm([...gLHalf, ...hRHalf, Q], [...aRHalf, ...bLHalf, cR]);

    const LBytes = Lj.toBytes();
    const RBytes = Rj.toBytes();
    LHex.push(bytesToHex(LBytes));
    RHex.push(bytesToHex(RBytes));

    tr.append('L', LBytes);
    tr.append('R', RBytes);
    const u = tr.challengeScalar('u');
    const uInv = scalarInv(u);

    const aNext = new Array(half);
    const bNext = new Array(half);
    const gNext = new Array(half);
    const hNext = new Array(half);
    for (let i = 0; i < half; i++) {
      aNext[i] = mod(u * aLHalf[i] + uInv * aRHalf[i], RQ);
      bNext[i] = mod(uInv * bLHalf[i] + u * bRHalf[i], RQ);
      gNext[i] = mulAddUnsafe(RP, [gLHalf[i], gRHalf[i]], [uInv, u]);
      hNext[i] = mulAddUnsafe(RP, [hLHalf[i], hRHalf[i]], [u, uInv]);
    }
    aCur = aNext;
    bCur = bNext;
    gCur = gNext;
    hCur = hNext;
  }

  return {
    statement: {
      profile: BULLETPROOF_PROFILE,
      bitLength: n,
      commitment: V.toHex(),
      context,
    },
    proof: {
      A: A.toHex(),
      S: S.toHex(),
      T1: T1.toHex(),
      T2: T2.toHex(),
      tau_x: bytesToHex(numberToBytesLE(tauX, 32)),
      mu: bytesToHex(numberToBytesLE(mu, 32)),
      t_hat: bytesToHex(numberToBytesLE(tHat, 32)),
      L: LHex,
      R: RHex,
      a: bytesToHex(numberToBytesLE(aCur[0], 32)),
      b: bytesToHex(numberToBytesLE(bCur[0], 32)),
    },
  };
}

export function bulletproofRangeVerify(statement, proof) {
  object(statement, ['profile', 'bitLength', 'commitment', 'context']);
  object(proof, ['A', 'S', 'T1', 'T2', 'tau_x', 'mu', 't_hat', 'L', 'R', 'a', 'b']);

  if (statement.profile !== BULLETPROOF_PROFILE) {
    throw new Error('Unsupported Bulletproofs profile');
  }
  if (typeof statement.bitLength !== 'number' || !BULLETPROOF_BIT_LENGTHS.includes(statement.bitLength)) {
    throw new Error('Unsupported Bulletproofs bitLength');
  }
  const n = statement.bitLength;
  const rounds = Math.log2(n);
  const ctxBytes = checkContext(statement.context);

  const V = parsePoint(RP, statement.commitment, 32, false, true);
  const A = parsePoint(RP, proof.A, 32, false, false);
  const S = parsePoint(RP, proof.S, 32, false, false);
  const T1 = parsePoint(RP, proof.T1, 32, false, false);
  const T2 = parsePoint(RP, proof.T2, 32, false, false);
  const tauX = parseScalar(proof.tau_x, RQ, 32, true, false);
  const mu = parseScalar(proof.mu, RQ, 32, true, false);
  const tHat = parseScalar(proof.t_hat, RQ, 32, true, false);
  const aFinal = parseScalar(proof.a, RQ, 32, true, false);
  const bFinal = parseScalar(proof.b, RQ, 32, true, false);

  if (!Array.isArray(proof.L) || !Array.isArray(proof.R) || proof.L.length !== rounds || proof.R.length !== rounds) {
    throw new Error('Bulletproof L/R round arrays must match log2(bitLength)');
  }
  const LPts = proof.L.map(h => parsePoint(RP, h, 32, false, false));
  const RPts = proof.R.map(h => parsePoint(RP, h, 32, false, false));

  const { B, B_blinding, G, H } = bulletproofGenerators(n);

  const tr = createBpTranscript('rangeproof');
  tr.append('bitLength', numberToBytesBE(n, 4));
  tr.append('context', ctxBytes);
  tr.append('V', V.toBytes());
  tr.append('A', A.toBytes());
  tr.append('S', S.toBytes());

  const y = tr.challengeScalar('y');
  const z = tr.challengeScalar('z');

  tr.append('T1', T1.toBytes());
  tr.append('T2', T2.toBytes());
  const x = tr.challengeScalar('x');

  tr.append('t_hat', numberToBytesLE(tHat, 32));
  tr.append('tau_x', numberToBytesLE(tauX, 32));
  tr.append('mu', numberToBytesLE(mu, 32));
  const w = tr.challengeScalar('w');

  const uList = new Array(rounds);
  const uInvList = new Array(rounds);
  for (let j = 0; j < rounds; j++) {
    tr.append('L', LPts[j].toBytes());
    tr.append('R', RPts[j].toBytes());
    const u = tr.challengeScalar('u');
    uList[j] = u;
    uInvList[j] = scalarInv(u);
  }

  // Equation 1: (t_hat - delta(y,z))*B + tau_x*B_blinding - z^2*V - x*T1 - x^2*T2 == 0
  const z2 = mod(z * z, RQ);
  const z3 = mod(z2 * z, RQ);
  const x2 = mod(x * x, RQ);
  let sumY = 0n;
  let yPow = 1n;
  for (let i = 0; i < n; i++) {
    sumY = mod(sumY + yPow, RQ);
    yPow = mod(yPow * y, RQ);
  }
  const sumTwo = mod((1n << BigInt(n)) - 1n, RQ);
  const delta = mod(mod(z - z2, RQ) * sumY - z3 * sumTwo, RQ);

  const eq1 = r255Msm(
    [B, B_blinding, V, T1, T2],
    [mod(tHat - delta, RQ), tauX, mod(-z2, RQ), mod(-x, RQ), mod(-x2, RQ)]
  );
  if (!eq1.equals(RP.ZERO)) return false;

  // Equation 2: Expanded single multi-scalar inner-product check
  const sVec = new Array(n);
  let s0 = 1n;
  for (let j = 0; j < rounds; j++) s0 = mod(s0 * uInvList[j], RQ);
  sVec[0] = s0;
  for (let k = 0; k < rounds; k++) {
    const step = 1 << k;
    const uSq = mod(uList[rounds - 1 - k] * uList[rounds - 1 - k], RQ);
    for (let i = 0; i < step; i++) {
      sVec[step + i] = mod(sVec[i] * uSq, RQ);
    }
  }

  const yInv = scalarInv(y);
  const points = [A, S, B_blinding, B, ...LPts, ...RPts, ...G, ...H];
  const scalars = new Array(points.length);
  let idx = 0;
  scalars[idx++] = 1n;
  scalars[idx++] = x;
  scalars[idx++] = mod(-mu, RQ);
  scalars[idx++] = mod(mod(tHat - mod(aFinal * bFinal, RQ), RQ) * w, RQ);
  for (let j = 0; j < rounds; j++) scalars[idx++] = mod(uList[j] * uList[j], RQ);
  for (let j = 0; j < rounds; j++) scalars[idx++] = mod(uInvList[j] * uInvList[j], RQ);
  for (let i = 0; i < n; i++) scalars[idx++] = mod(-z - aFinal * sVec[i], RQ);
  let yInvPow = 1n;
  for (let i = 0; i < n; i++) {
    const twoI = mod(1n << BigInt(i), RQ);
    const term = mod(z + mod(z2 * yInvPow, RQ) * twoI - mod(bFinal * sVec[n - 1 - i], RQ) * yInvPow, RQ);
    scalars[idx++] = term;
    yInvPow = mod(yInvPow * yInv, RQ);
  }

  return r255Msm(points, scalars).equals(RP.ZERO);
}

// ============================================================================
// Operation Registration
// ============================================================================

const verifyFields = [
  {
    key: 'statement',
    label: '公开陈述 JSON',
    labelKey: 'op.zk.statement',
    accepts: ['text'],
    fileImport: 'text',
    rows: 5,
    placeholder: 'Public statement JSON',
  },
  {
    key: 'proof',
    label: '证明 JSON',
    labelKey: 'op.zk.proofJson',
    accepts: ['text'],
    fileImport: 'text',
    rows: 5,
    placeholder: 'Proof JSON',
  },
];

const common = {
  metadataVersion: 1,
  actionKind: 'proof',
  tags: ['domain:cryptography', 'purpose:knowledge-proof'],
  cat: 'zeroKnowledge',
  io: 'text',
  autoRun: false,
};

register({
  ...common,
  id: 'sigmaComposeProof',
  family: 'sigmaComposeZk',
  familyLabel: 'prove',
  name: 'Sigma 组合证明生成（AND / OR）',
  desc: 'CDS94（CRYPTO 1994）离散对数知识证明的 AND / OR 组合 Fiat-Shamir NIZK，支持 P256-SHA256 与 ristretto255-SHA512；OR 模式实现 1-of-2 见证不可区分证明，公开产物不泄露秘密标量与持有分支。',
  actionVerbs: { run: 'prove' },
  outputPorts: {
    version: 1,
    ports: [
      { key: 'summary', source: 'json', format: 'json', label: '完整证明包 JSON', labelKey: 'op.sigmaComposeProof.port.summary' },
      { key: 'statement', source: 'json', path: ['statement'], format: 'json', label: '公开陈述 JSON', labelKey: 'op.sigmaComposeProof.port.statement' },
      { key: 'proof', source: 'json', path: ['proof'], format: 'json', label: '证明 JSON', labelKey: 'op.sigmaComposeProof.port.proof' },
      { key: 'status', source: 'status', format: 'text', label: '执行状态', labelKey: 'op.sigmaComposeProof.port.status' },
    ],
  },
  params: [
    {
      key: 'mode',
      label: '组合逻辑',
      labelKey: 'op.zk.sigmaMode',
      type: 'select',
      default: 'or',
      options: [
        { value: 'or', label: 'OR（1-of-2 见证不可区分）' },
        { value: 'and', label: 'AND（同时知晓两支秘密）' },
      ],
    },
    {
      key: 'suite',
      label: '曲线套件',
      labelKey: 'op.zk.sigmaSuite',
      type: 'select',
      default: 'P256-SHA256',
      options: [
        { value: 'P256-SHA256', label: 'P256-SHA256 (33B 点 / 32B 大端)' },
        { value: 'ristretto255-SHA512', label: 'ristretto255-SHA512 (32B 点 / 32B 小端)' },
      ],
    },
    { key: 'witness1', label: '分支 1 秘密标量 x1（hex）', labelKey: 'op.zk.witness1', type: 'text', sensitive: true, default: '' },
    { key: 'witness2', label: '分支 2 秘密标量 x2（hex）', labelKey: 'op.zk.witness2', type: 'text', sensitive: true, default: '' },
    { key: 'publicKey1', label: '分支 1 公钥 Y1（hex，OR 支 2 必填）', labelKey: 'op.zk.publicKey1', type: 'text', default: '' },
    { key: 'publicKey2', label: '分支 2 公钥 Y2（hex，OR 支 1 必填）', labelKey: 'op.zk.publicKey2', type: 'text', default: '' },
    { key: 'nonceSeed', label: '复算种子（32B hex，留空安全随机）', labelKey: 'op.zk.nonceSeed', type: 'text', sensitive: true, default: '' },
  ],
  run: (text, p = {}) =>
    product(
      sigmaComposeProve({
        mode: p.mode || 'or',
        suite: p.suite || 'P256-SHA256',
        context: String(text ?? ''),
        witness1: p.witness1 || '',
        witness2: p.witness2 || '',
        publicKey1: p.publicKey1 || '',
        publicKey2: p.publicKey2 || '',
        nonceSeed: p.nonceSeed || '',
      }),
      'sigma-compose'
    ),
});

register({
  ...common,
  id: 'sigmaComposeVerify',
  family: 'sigmaComposeZk',
  familyLabel: 'verify',
  name: 'Sigma 组合证明验证（AND / OR）',
  desc: '分别输入公开陈述 JSON 与证明 JSON，验证 CDS94 Sigma AND / OR 组合证明及其上下文绑定，无需任何秘密见证。',
  actionVerbs: { run: 'verify' },
  fieldsMode: 'slots',
  fields: verifyFields,
  params: [],
  run: (text, p = {}) => {
    const v = parsePair(text, p);
    const valid = sigmaComposeVerify(v.statement, v.proof);
    return JSON.stringify({
      valid,
      profile: v.statement.profile,
      mode: v.statement.mode,
      suite: v.statement.suite,
    });
  },
});

register({
  ...common,
  id: 'bulletproofRangeProve',
  family: 'bulletproofRangeZk',
  familyLabel: 'prove',
  name: 'Bulletproofs 范围证明生成',
  desc: '基于 Bünz 等（IEEE S&P 2018）的 Ristretto255 单值内积范围证明（显式配置 Bulletproofs-Ristretto255-SHA512-v1），证明 Pedersen 承诺 V 满足 0 ≤ v < 2^n（n ∈ {8,16,32,64}），证明长度 O(log₂ n)；主输入为公开上下文，秘密值与盲因子仅作敏感参数。',
  actionVerbs: { run: 'prove' },
  outputPorts: {
    version: 1,
    ports: [
      { key: 'summary', source: 'json', format: 'json', label: '完整范围证明包 JSON', labelKey: 'op.bulletproofRangeProve.port.summary' },
      { key: 'statement', source: 'json', path: ['statement'], format: 'json', label: '公开陈述 JSON', labelKey: 'op.bulletproofRangeProve.port.statement' },
      { key: 'proof', source: 'json', path: ['proof'], format: 'json', label: '证明 JSON', labelKey: 'op.bulletproofRangeProve.port.proof' },
      { key: 'commitment', source: 'json', path: ['statement', 'commitment'], format: 'text', label: 'Pedersen 承诺 V (hex)', labelKey: 'op.bulletproofRangeProve.port.commitment' },
      { key: 'status', source: 'status', format: 'text', label: '执行状态', labelKey: 'op.bulletproofRangeProve.port.status' },
    ],
  },
  params: [
    {
      key: 'bitLength',
      label: '范围位宽 n',
      labelKey: 'op.zk.bpBitLength',
      type: 'select',
      default: '32',
      options: [
        { value: '8', label: '8 位（0 .. 255）' },
        { value: '16', label: '16 位（0 .. 65535）' },
        { value: '32', label: '32 位（0 .. 2^32 - 1）' },
        { value: '64', label: '64 位（0 .. 2^64 - 1）' },
      ],
    },
    { key: 'value', label: '秘密整数值 v（0 .. 2^n - 1）', labelKey: 'op.zk.bpValue', type: 'text', sensitive: true, default: '' },
    { key: 'blinding', label: '盲因子 γ（32B 小端 hex，留空安全随机）', labelKey: 'op.zk.bpBlinding', type: 'text', sensitive: true, default: '' },
    { key: 'nonceSeed', label: '复算种子（32B hex，留空安全随机）', labelKey: 'op.zk.nonceSeed', type: 'text', sensitive: true, default: '' },
  ],
  run: (text, p = {}) =>
    product(
      bulletproofRangeProve({
        bitLength: p.bitLength || '32',
        value: p.value,
        blinding: p.blinding || '',
        context: String(text ?? ''),
        nonceSeed: p.nonceSeed || '',
      }),
      'bulletproof-range'
    ),
});

register({
  ...common,
  id: 'bulletproofRangeVerify',
  family: 'bulletproofRangeZk',
  familyLabel: 'verify',
  name: 'Bulletproofs 范围证明验证',
  desc: '分别输入公开陈述 JSON（含 Pedersen 承诺 V 与位宽 n）和证明 JSON，执行多标量展开内积校验，无需秘密值或盲因子。',
  actionVerbs: { run: 'verify' },
  fieldsMode: 'slots',
  fields: verifyFields,
  params: [],
  run: (text, p = {}) => {
    const v = parsePair(text, p);
    const valid = bulletproofRangeVerify(v.statement, v.proof);
    return JSON.stringify({
      valid,
      profile: v.statement.profile,
      bitLength: v.statement.bitLength,
    });
  },
});
