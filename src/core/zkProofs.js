// Schnorr NIZK: RFC 8235 §3, explicit P-256/SHA-256 LP32 profile below.
// Batched DLEQ: RFC 9497 §§2.2, 4.1–4.5 (all five official VOPRF ciphersuites);
// conforms to verified RFC 9497 errata EID 8392 (nonzero RandomScalar) and
// EID 8720 (EvaluatedElement). Proof payloads export only public values.
import { register } from './registry.js';
import { randomBytes } from './randSource.js';
import { p256, p256_hasher, p384, p384_hasher, p521, p521_hasher } from './lib/nobleGroups/curves/nist.js';
import { ristretto255, ristretto255_hasher } from './lib/nobleGroups/curves/ed25519.js';
import { decaf448, decaf448_hasher } from './lib/nobleGroups/curves/ed448.js';
import { sha256, sha384, sha512 } from './lib/nobleGroups/hashes/sha2.js';
import { shake256 } from './lib/nobleGroups/hashes/sha3.js';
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
const SP = p256.Point;
const SCHNORR_PROFILE = 'Schnorr-P256-SHA256-LP32-v1';
const DEFAULT_DLEQ_SUITE = 'ristretto255-SHA512';

function makeSuiteConfig(name, Point, pointBytes, scalarBytes, isLE, weierstrass, hash, hashScalarFn) {
  const context = concatBytes(utf8('OPRFV1-'), new Uint8Array([1]), utf8('-' + name));
  const seedDst = concatBytes(utf8('Seed-'), context);
  const scalarDst = concatBytes(utf8('HashToScalar-'), context);
  return Object.freeze({
    name,
    profile: `RFC9497-${name}-VOPRF-DLEQ`,
    Point,
    order: Point.Fn.ORDER,
    pointBytes,
    scalarBytes,
    isLE,
    weierstrass,
    seedDst,
    hash,
    hashToScalar: bytes => hashScalarFn(bytes, { DST: scalarDst }),
  });
}

const SUITE_MAP = Object.freeze({
  'ristretto255-SHA512': makeSuiteConfig(
    'ristretto255-SHA512',
    ristretto255.Point,
    32,
    32,
    true,
    false,
    sha512,
    ristretto255_hasher.hashToScalar
  ),
  'decaf448-SHAKE256': makeSuiteConfig(
    'decaf448-SHAKE256',
    decaf448.Point,
    56,
    56,
    true,
    false,
    bytes => shake256(bytes, { dkLen: 64 }),
    decaf448_hasher.hashToScalar
  ),
  'P256-SHA256': makeSuiteConfig(
    'P256-SHA256',
    p256.Point,
    33,
    32,
    false,
    true,
    sha256,
    p256_hasher.hashToScalar
  ),
  'P384-SHA384': makeSuiteConfig(
    'P384-SHA384',
    p384.Point,
    49,
    48,
    false,
    true,
    sha384,
    p384_hasher.hashToScalar
  ),
  'P521-SHA512': makeSuiteConfig(
    'P521-SHA512',
    p521.Point,
    67,
    66,
    false,
    true,
    sha512,
    p521_hasher.hashToScalar
  ),
});

export const DLEQ_SUITES = Object.freeze(Object.keys(SUITE_MAP));

const PROFILE_TO_SUITE = Object.freeze(
  Object.fromEntries(DLEQ_SUITES.map(name => [SUITE_MAP[name].profile, SUITE_MAP[name]]))
);

const mod = (value, order) => ((value % order) + order) % order;
const frame = (bytes, width) => concatBytes(numberToBytesBE(bytes.length, width), bytes);

function resolveSuite(suiteName) {
  const key = suiteName == null || suiteName === '' ? DEFAULT_DLEQ_SUITE : String(suiteName);
  if (!Object.hasOwn(SUITE_MAP, key)) {
    throw new Error(`Unsupported RFC 9497 DLEQ suite: ${key}`);
  }
  return SUITE_MAP[key];
}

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

// RFC 9497 §4.7.2 extra-random-bits sampling strictly in [1, order - 1] (EID 8392).
// Uses one randomBytes(L) draw so stateless custom-seed randSource modes never stall.
function randomNonzeroScalar(order) {
  const bits = order.toString(2).length;
  const extraLen = Math.ceil((3 * bits) / 16);
  const raw = randomBytes(extraLen);
  let n = mod(bytesToNumberBE(raw), order);
  if (n !== 0n) return n;
  for (let ctr = 1; ctr < 256; ctr++) {
    const fallback = concatBytes(sha512(concatBytes(raw, new Uint8Array([ctr, 0]))), sha512(concatBytes(raw, new Uint8Array([ctr, 1]))));
    n = mod(bytesToNumberBE(fallback), order);
    if (n !== 0n) return n;
  }
  throw new Error('Random source did not produce a nonzero scalar');
}

function resolveNonce(value, order, size, little = false) {
  return value == null || value === ''
    ? randomNonzeroScalar(order)
    : parseScalar(value, order, size, little, true);
}

function serializePoint(cfg, P) {
  if (cfg.weierstrass && P.equals(cfg.Point.ZERO)) {
    return new Uint8Array([0]);
  }
  return P.toBytes();
}

function parsePublicPoint(Point, text, pointBytes, weierstrass) {
  const bytes = hex(text, pointBytes);
  if (weierstrass && bytes[0] !== 0x02 && bytes[0] !== 0x03) {
    throw new Error('Expected canonical compressed SEC 1 point');
  }
  const P = Point.fromBytes(bytes);
  P.assertValidity();
  if (P.equals(Point.ZERO)) {
    throw new Error('Public point must not be the identity');
  }
  return P;
}

function labels(userId, info) {
  if (typeof userId !== 'string' || typeof info !== 'string') {
    throw new Error('User ID and context must be text');
  }
  const id = utf8(userId);
  const extra = utf8(info);
  if (!id.length || id.length > 256 || extra.length > 4096) {
    throw new Error('User ID must be 1..256 UTF-8 bytes; context at most 4096 bytes');
  }
  return [id, extra];
}

function schnorrChallenge(V, A, userId, info) {
  return bytesToNumberBE(
    sha256(
      concatBytes(...[SP.BASE.toBytes(), V.toBytes(), A.toBytes(), ...labels(userId, info)].map(b => frame(b, 4)))
    )
  );
}

export function schnorrProve(userId, witness, info = '', fixedNonce = '') {
  labels(userId, info);
  const a = parseScalar(witness, SP.Fn.ORDER, 32, false, true);
  const v = resolveNonce(fixedNonce, SP.Fn.ORDER, 32, false);
  const A = SP.BASE.multiply(a);
  const V = SP.BASE.multiply(v);
  const c = schnorrChallenge(V, A, userId, info);
  const r = mod(v - a * c, SP.Fn.ORDER);
  return {
    statement: { profile: SCHNORR_PROFILE, publicKey: A.toHex(), userId, info },
    proof: { commitment: V.toHex(), response: bytesToHex(numberToBytesBE(r, 32)) },
  };
}

export function schnorrVerify(statement, proof) {
  object(statement, ['profile', 'publicKey', 'userId', 'info']);
  object(proof, ['commitment', 'response']);
  if (statement.profile !== SCHNORR_PROFILE) {
    throw new Error('Unsupported Schnorr profile');
  }
  const A = parsePublicPoint(SP, statement.publicKey, 33, true);
  const V = parsePublicPoint(SP, proof.commitment, 33, true);
  const r = parseScalar(proof.response, SP.Fn.ORDER, 32, false, false);
  const c = schnorrChallenge(V, A, statement.userId, statement.info);
  return SP.BASE.multiplyUnsafe(r).add(A.multiplyUnsafe(c % SP.Fn.ORDER)).equals(V);
}

function dleqInput(cfg, C) {
  if (!Array.isArray(C) || C.length < 1 || C.length > 64 || C.some(x => typeof x !== 'string')) {
    throw new Error('DLEQ requires 1..64 public points');
  }
  return C.map(value => parsePublicPoint(cfg.Point, value, cfg.pointBytes, cfg.weierstrass));
}

function composites(cfg, B, C, D) {
  const seed = cfg.hash(concatBytes(frame(serializePoint(cfg, B), 2), frame(cfg.seedDst, 2)));
  let M = cfg.Point.ZERO;
  let Z = cfg.Point.ZERO;
  for (let i = 0; i < C.length; i++) {
    const d = cfg.hashToScalar(
      concatBytes(
        frame(seed, 2),
        numberToBytesBE(i, 2),
        frame(serializePoint(cfg, C[i]), 2),
        frame(serializePoint(cfg, D[i]), 2),
        utf8('Composite')
      )
    );
    M = M.add(C[i].multiplyUnsafe(d));
    Z = Z.add(D[i].multiplyUnsafe(d));
  }
  return [M, Z];
}

function dleqChallenge(cfg, B, M, Z, T2, T3) {
  return cfg.hashToScalar(
    concatBytes(...[B, M, Z, T2, T3].map(point => frame(serializePoint(cfg, point), 2)), utf8('Challenge'))
  );
}

export function dleqProve(points, witness, fixedNonce = '', suite = DEFAULT_DLEQ_SUITE) {
  const cfg = resolveSuite(suite);
  const C = dleqInput(cfg, points);
  const k = parseScalar(witness, cfg.order, cfg.scalarBytes, cfg.isLE, true);
  const r = resolveNonce(fixedNonce, cfg.order, cfg.scalarBytes, cfg.isLE);
  const B = cfg.Point.BASE.multiply(k);
  const D = C.map(P => P.multiply(k));
  const [M, Z] = composites(cfg, B, C, D);
  const T2 = cfg.Point.BASE.multiply(r);
  const T3 = M.multiplyUnsafe(r);
  const c = dleqChallenge(cfg, B, M, Z, T2, T3);
  const s = mod(r - c * k, cfg.order);
  return {
    statement: {
      profile: cfg.profile,
      B: B.toHex(),
      C: C.map(P => P.toHex()),
      D: D.map(P => P.toHex()),
    },
    proof: bytesToHex(concatBytes(encodeScalar(c, cfg.scalarBytes, cfg.isLE), encodeScalar(s, cfg.scalarBytes, cfg.isLE))),
  };
}

export function dleqVerify(statement, proof) {
  object(statement, ['profile', 'B', 'C', 'D']);
  if (typeof statement.profile !== 'string' || !Object.hasOwn(PROFILE_TO_SUITE, statement.profile)) {
    throw new Error('Unsupported DLEQ profile');
  }
  const cfg = PROFILE_TO_SUITE[statement.profile];
  const B = parsePublicPoint(cfg.Point, statement.B, cfg.pointBytes, cfg.weierstrass);
  const C = dleqInput(cfg, statement.C);
  const D = dleqInput(cfg, statement.D);
  if (C.length !== D.length) {
    throw new Error('DLEQ point lists must have equal lengths');
  }
  hex(proof, cfg.scalarBytes * 2);
  const half = cfg.scalarBytes * 2;
  const c = parseScalar(proof.slice(0, half), cfg.order, cfg.scalarBytes, cfg.isLE, false);
  const s = parseScalar(proof.slice(half), cfg.order, cfg.scalarBytes, cfg.isLE, false);
  const [M, Z] = composites(cfg, B, C, D);
  const T2 = cfg.Point.BASE.multiplyUnsafe(s).add(B.multiplyUnsafe(c));
  const T3 = M.multiplyUnsafe(s).add(Z.multiplyUnsafe(c));
  return dleqChallenge(cfg, B, M, Z, T2, T3) === c;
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
    return { statement: json(get('statement')), proof: get('proof') };
  }
  const value = object(json(String(text ?? '')), ['statement', 'proof']);
  return {
    statement: value.statement,
    proof: typeof value.proof === 'string' ? value.proof : JSON.stringify(value.proof),
  };
}

function product(value, prefix) {
  const text = JSON.stringify(value, null, 2);
  const isHexProof = typeof value.proof === 'string';
  return {
    text,
    files: [
      {
        name: prefix + '-statement.json',
        mime: 'application/json',
        bytes: utf8(JSON.stringify(value.statement, null, 2)),
      },
      {
        name: prefix + '-proof.' + (isHexProof ? 'hex' : 'json'),
        mime: isHexProof ? 'text/plain' : 'application/json',
        bytes: utf8(isHexProof ? value.proof : JSON.stringify(value.proof, null, 2)),
      },
    ],
  };
}

const fields = [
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
    label: '证明',
    labelKey: 'op.zk.proof',
    accepts: ['text'],
    fileImport: 'text',
    rows: 5,
    placeholder: 'Proof JSON / DLEQ hex',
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

const schnorrParams = [
  { key: 'witness', label: '秘密见证 a（32B大端hex）', labelKey: 'op.zk.witnessBE', type: 'text', sensitive: true, default: '' },
  { key: 'nonce', label: '复算 nonce（留空安全随机）', labelKey: 'op.zk.nonce', type: 'text', sensitive: true, default: '' },
  { key: 'info', label: '上下文 OtherInfo', labelKey: 'op.zk.info', type: 'text', default: '' },
];

const dleqParams = [
  {
    key: 'suite',
    label: 'RFC 9497 密码套件',
    labelKey: 'op.zk.dleqSuite',
    type: 'select',
    default: DEFAULT_DLEQ_SUITE,
    options: [
      { value: 'ristretto255-SHA512', label: 'ristretto255-SHA512 (32B 点 / 32B 小端)' },
      { value: 'decaf448-SHAKE256', label: 'decaf448-SHAKE256 (56B 点 / 56B 小端)' },
      { value: 'P256-SHA256', label: 'P256-SHA256 (33B 点 / 32B 大端)' },
      { value: 'P384-SHA384', label: 'P384-SHA384 (49B 点 / 48B 大端)' },
      { value: 'P521-SHA512', label: 'P521-SHA512 (67B 点 / 66B 大端)' },
    ],
  },
  { key: 'witness', label: '秘密见证 k（按套件定长 hex）', labelKey: 'op.zk.dleqWitness', type: 'text', sensitive: true, default: '' },
  { key: 'nonce', label: '复算 nonce（留空安全随机）', labelKey: 'op.zk.nonce', type: 'text', sensitive: true, default: '' },
];

register({
  ...common,
  id: 'schnorrProof',
  family: 'schnorrZk',
  familyLabel: 'prove',
  name: 'Schnorr 零知识证明生成',
  desc: 'P-256/SHA-256离散对数知识证明；主输入UserID，秘密见证与nonce仅作参数。公开陈述和证明分开导出。RFC8235 LP32明确序列化配置。',
  actionVerbs: { run: 'prove' },
  params: schnorrParams,
  run: (text, p = {}) => product(schnorrProve(String(text), p.witness, p.info || '', p.nonce), 'schnorr'),
});

register({
  ...common,
  id: 'schnorrProofVerify',
  family: 'schnorrZk',
  familyLabel: 'verify',
  name: 'Schnorr 零知识证明验证',
  desc: '分别输入预期公开陈述和证明；验证知识证明与UserID/上下文的绑定，无需秘密见证。',
  actionVerbs: { run: 'verify' },
  fieldsMode: 'slots',
  fields,
  params: [],
  run: (text, p = {}) => {
    const v = parsePair(text, p);
    return JSON.stringify({ valid: schnorrVerify(v.statement, json(v.proof)), profile: SCHNORR_PROFILE });
  },
});

register({
  ...common,
  id: 'dleqProof',
  family: 'dleqZk',
  familyLabel: 'prove',
  name: 'DLEQ 批量零知识证明生成',
  desc: 'RFC 9497 全部 5 套官方密码套件（ristretto255/decaf448/P-256/P-384/P-521）批量等离散对数证明；每行输入一个规范公开点 C，生成 B=kG 与 D=kC 的公开陈述及定长证明，支持 1–64 项。',
  actionVerbs: { run: 'prove' },
  params: dleqParams,
  run: (text, p = {}) => {
    const raw = String(text ?? '');
    if (raw.length > 16384) throw new Error('Public point list exceeds input limit');
    const trimmed = raw.trim();
    const C = trimmed ? trimmed.split(/\r?\n/).map(s => s.trim()) : [];
    return product(dleqProve(C, p.witness, p.nonce, p.suite || DEFAULT_DLEQ_SUITE), 'dleq');
  },
});

register({
  ...common,
  id: 'dleqProofVerify',
  family: 'dleqZk',
  familyLabel: 'verify',
  name: 'DLEQ 批量零知识证明验证',
  desc: 'RFC 9497 全部 5 套官方套件 VOPRF 上下文等离散对数证明验证；公开陈述 JSON 与证明 hex 分槽输入，无需私钥或见证。',
  actionVerbs: { run: 'verify' },
  fieldsMode: 'slots',
  fields,
  params: [],
  run: (text, p = {}) => {
    const v = parsePair(text, p);
    const valid = dleqVerify(v.statement, v.proof.trim());
    return JSON.stringify({ valid, profile: v.statement.profile });
  },
});
