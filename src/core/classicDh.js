/*
 * classicDh.js — Classic Finite-Field Diffie-Hellman (RFC 3526 / FFC) key agreement.
 *
 * Pure BigInt + JS implementation (zero DOM/window/i18n imports).
 * Reuses register() and randSource.randomBytes() for cryptographic randomness.
 *
 * Modes:
 *   - keygen      : generate private key x via randSource.randomBytes and public key Y = g^x mod p
 *   - computePub  : deterministically compute public key Y = g^x mod p from privKey
 *   - deriveShared: validate 1 < peerPub < p - 1 (and subgroup order when safe prime) & compute S = peerPub^x mod p
 *   - verifyParams: check primality of p, safe-prime property q=(p-1)/2, 1 < g < p - 1, and optional public key
 */

import { register } from "./registry.js";
import { randomBytes as randBytes } from "./randSource.js";

export const DH_GROUPS = Object.freeze({
  modp1536: Object.freeze({
    id: "modp1536",
    rfcName: "RFC 3526 Group 5 (1536-bit MODP)",
    bits: 1536,
    safePrime: true,
    g: 2n,
    pHex:
      "ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74" +
      "020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f1437" +
      "4fe1356d6d51c245e485b576625e7ec6f44c42e9a637ed6b0bff5cb6f406b7ed" +
      "ee386bfb5a899fa5ae9f24117c4b1fe649286651ece45b3dc2007cb8a163bf05" +
      "98da48361c55d39a69163fa8fd24cf5f83655d23dca3ad961c62f356208552bb" +
      "9ed529077096966d670c354e4abc9804f1746c08ca237327ffffffffffffffff",
  }),
  modp2048: Object.freeze({
    id: "modp2048",
    rfcName: "RFC 3526 Group 14 (2048-bit MODP)",
    bits: 2048,
    safePrime: true,
    g: 2n,
    pHex:
      "ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74" +
      "020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f1437" +
      "4fe1356d6d51c245e485b576625e7ec6f44c42e9a637ed6b0bff5cb6f406b7ed" +
      "ee386bfb5a899fa5ae9f24117c4b1fe649286651ece45b3dc2007cb8a163bf05" +
      "98da48361c55d39a69163fa8fd24cf5f83655d23dca3ad961c62f356208552bb" +
      "9ed529077096966d670c354e4abc9804f1746c08ca18217c32905e462e36ce3b" +
      "e39e772c180e86039b2783a2ec07a28fb5c55df06f4c52c9de2bcbf695581718" +
      "3995497cea956ae515d2261898fa051015728e5a8aacaa68ffffffffffffffff",
  }),
  modp3072: Object.freeze({
    id: "modp3072",
    rfcName: "RFC 3526 Group 15 (3072-bit MODP)",
    bits: 3072,
    safePrime: true,
    g: 2n,
    pHex:
      "ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74" +
      "020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f1437" +
      "4fe1356d6d51c245e485b576625e7ec6f44c42e9a637ed6b0bff5cb6f406b7ed" +
      "ee386bfb5a899fa5ae9f24117c4b1fe649286651ece45b3dc2007cb8a163bf05" +
      "98da48361c55d39a69163fa8fd24cf5f83655d23dca3ad961c62f356208552bb" +
      "9ed529077096966d670c354e4abc9804f1746c08ca18217c32905e462e36ce3b" +
      "e39e772c180e86039b2783a2ec07a28fb5c55df06f4c52c9de2bcbf695581718" +
      "3995497cea956ae515d2261898fa051015728e5a8aaac42dad33170d04507a33" +
      "a85521abdf1cba64ecfb850458dbef0a8aea71575d060c7db3970f85a6e1e4c7" +
      "abf5ae8cdb0933d71e8c94e04a25619dcee3d2261ad2ee6bf12ffa06d98a0864" +
      "d87602733ec86a64521f2b18177b200cbbe117577a615d6c770988c0bad946e2" +
      "08e24fa074e5ab3143db5bfce0fd108e4b82d120a93ad2caffffffffffffffff",
  }),
  modp4096: Object.freeze({
    id: "modp4096",
    rfcName: "RFC 3526 Group 16 (4096-bit MODP)",
    bits: 4096,
    safePrime: true,
    g: 2n,
    pHex:
      "ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74" +
      "020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f1437" +
      "4fe1356d6d51c245e485b576625e7ec6f44c42e9a637ed6b0bff5cb6f406b7ed" +
      "ee386bfb5a899fa5ae9f24117c4b1fe649286651ece45b3dc2007cb8a163bf05" +
      "98da48361c55d39a69163fa8fd24cf5f83655d23dca3ad961c62f356208552bb" +
      "9ed529077096966d670c354e4abc9804f1746c08ca18217c32905e462e36ce3b" +
      "e39e772c180e86039b2783a2ec07a28fb5c55df06f4c52c9de2bcbf695581718" +
      "3995497cea956ae515d2261898fa051015728e5a8aaac42dad33170d04507a33" +
      "a85521abdf1cba64ecfb850458dbef0a8aea71575d060c7db3970f85a6e1e4c7" +
      "abf5ae8cdb0933d71e8c94e04a25619dcee3d2261ad2ee6bf12ffa06d98a0864" +
      "d87602733ec86a64521f2b18177b200cbbe117577a615d6c770988c0bad946e2" +
      "08e24fa074e5ab3143db5bfce0fd108e4b82d120a92108011a723c12a787e6d7" +
      "88719a10bdba5b2699c327186af4e23c1a946834b6150bda2583e9ca2ad44ce8" +
      "dbbbc2db04de8ef92e8efc141fbecaa6287c59474e6bc05d99b2964fa090c3a2" +
      "233ba186515be7ed1f612970cee2d7afb81bdd762170481cd0069127d5b05aa9" +
      "93b4ea988d8fddc186ffb7dc90a6c08f4df435c934063199ffffffffffffffff",
  }),
  small_demo: Object.freeze({
    id: "small_demo",
    rfcName: "128-bit Safe Prime Demo (Teaching Only)",
    bits: 128,
    safePrime: true,
    g: 2n,
    pHex: "8000000000000000000000000000225f",
  }),
});

const SMALL_PRIMES = [
  2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n,
  41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n, 73n, 79n, 83n, 89n, 97n,
];

function modPow(base, exp, mod) {
  if (mod <= 0n) throw new Error("DH: 模数 p 必须为正整数");
  if (mod === 1n) return 0n;
  let r = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % mod;
    e >>= 1n;
    if (e > 0n) b = (b * b) % mod;
  }
  return r;
}

function isProbablePrime(n, rounds = 16) {
  if (n < 2n) return false;
  for (const sp of SMALL_PRIMES) {
    if (n === sp) return true;
    if (n % sp === 0n) return false;
  }
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  const bases = SMALL_PRIMES.slice(0, Math.min(rounds, SMALL_PRIMES.length));
  for (const a of bases) {
    if (a >= n) continue;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let witnessPass = false;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        witnessPass = true;
        break;
      }
    }
    if (!witnessPass) return false;
  }
  return true;
}

function base64ToBytes(raw, label) {
  const s = String(raw == null ? "" : raw).trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) {
    throw new Error(`${label} Base64 格式非法`);
  }
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function bytesToBigInt(bytes) {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}

function bigintToBytes(v, minBytes = 0) {
  if (v < 0n) throw new Error("DH 整数不可为负");
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  const rawLen = hex.length / 2;
  const outLen = Math.max(minBytes, rawLen);
  const out = new Uint8Array(outLen);
  const offset = outLen - rawLen;
  for (let i = 0; i < rawLen; i++) {
    out[offset + i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function parseDhInt(raw, enc = "auto", label = "参数") {
  if (typeof raw === "bigint") {
    if (raw < 0n) throw new Error(`${label} 不能为负`);
    return raw;
  }
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw) || raw < 0) throw new Error(`${label} 须为非负整数`);
    return BigInt(raw);
  }
  const s = String(raw == null ? "" : raw).trim();
  if (!s) throw new Error(`缺少参数：${label}`);

  const mode = String(enc || "auto").toLowerCase();
  if (mode === "dec") {
    const clean = s.replace(/[\s_]+/g, "");
    if (!/^[0-9]+$/.test(clean)) throw new Error(`${label} 不是合法十进制非负整数`);
    return BigInt(clean);
  }
  if (mode === "hex") {
    const clean = s.replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
    if (!clean || !/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`${label} 含非十六进制字符`);
    return BigInt("0x" + clean);
  }
  if (mode === "base64") {
    const bytes = base64ToBytes(s, label);
    if (!bytes.length) throw new Error(`${label} Base64 解码为空`);
    return bytesToBigInt(bytes);
  }
  // auto detection
  if (/^0x/i.test(s)) {
    const clean = s.slice(2).replace(/[\s:_-]+/g, "");
    if (!clean || !/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`${label} 0x 后须为合法十六进制`);
    return BigInt("0x" + clean);
  }
  const compactDec = s.replace(/[\s_]+/g, "");
  if (/^[0-9]+$/.test(compactDec)) return BigInt(compactDec);

  const compactHex = s.replace(/[\s:_-]+/g, "");
  if (/^[0-9a-fA-F]+$/.test(compactHex)) return BigInt("0x" + compactHex);

  const compactB64 = s.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(compactB64)) {
    const bytes = base64ToBytes(compactB64, label);
    if (bytes.length) return bytesToBigInt(bytes);
  }
  throw new Error(`${label} 格式无法识别（支持 Hex / 十进制 / Base64）`);
}

export function formatDhInt(value, enc = "hex", minBytes = 0) {
  if (typeof value !== "bigint" || value < 0n) throw new Error("DH 整数格式化仅支持非负 BigInt");
  const mode = String(enc || "hex").toLowerCase();
  if (mode === "dec") return value.toString(10);
  const bytes = bigintToBytes(value, minBytes);
  if (mode === "base64") return bytesToBase64(bytes);
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return hex;
}

function resolveDhGroup({ group = "modp2048", p, g, inEnc = "auto" } = {}) {
  const gKey = String(group || "modp2048").trim();
  if (gKey !== "custom") {
    const spec = DH_GROUPS[gKey];
    if (!spec) throw new Error(`未知 DH 参数组：${gKey}（可选 ${Object.keys(DH_GROUPS).join(", ")}, custom）`);
    const pVal = BigInt("0x" + spec.pHex);
    return {
      groupId: spec.id,
      groupLabel: spec.rfcName,
      p: pVal,
      g: spec.g,
      bits: spec.bits,
      primeBytes: Math.ceil(spec.bits / 8),
      knownSafePrime: spec.safePrime,
      q: (pVal - 1n) >> 1n,
    };
  }
  const pVal = parseDhInt(p, inEnc, "模数 p");
  const gVal = parseDhInt(g, inEnc, "生成元 g");
  if (pVal <= 3n) throw new Error("自定义模数 p 必须大于 3");
  if ((pVal & 1n) === 0n || !isProbablePrime(pVal, 20)) {
    throw new Error("自定义模数 p 必须是奇素数（素性检验未通过）");
  }
  if (gVal <= 1n || gVal >= pVal) {
    throw new Error("生成元 g 必须满足 1 < g < p");
  }
  const bits = pVal.toString(2).length;
  const qCand = (pVal - 1n) >> 1n;
  const isSafe = bits <= 2048 ? isProbablePrime(qCand, 12) : false;
  return {
    groupId: "custom",
    groupLabel: `自定义 FFC (g=${gVal.toString(10)})`,
    p: pVal,
    g: gVal,
    bits,
    primeBytes: Math.ceil(bits / 8),
    knownSafePrime: isSafe,
    q: qCand,
  };
}

function randomBelowRange(upperExclusive) {
  if (upperExclusive <= 2n) throw new Error("DH 私钥空间过小（p 过小）");
  const range = upperExclusive - 2n; // [0, upperExclusive - 3], shift by +2 -> [2, upperExclusive - 1]
  const bits = range.toString(2).length;
  const byteLen = Math.ceil(bits / 8);
  const topMask = (1 << (bits % 8 || 8)) - 1;
  for (let tries = 0; tries < 256; tries++) {
    const raw = new Uint8Array(randBytes(byteLen));
    raw[0] &= topMask;
    const candidate = bytesToBigInt(raw);
    if (candidate <= range) return candidate + 2n;
  }
  throw new Error("DH 随机源连续多次采样未命中有效范围");
}

function validatePrivateKey(x, params) {
  if (x <= 1n || x >= params.p - 1n) {
    throw new Error("私钥 x 越界：必须满足 1 < x < p - 1");
  }
}

function validatePublicKey(y, params, roleLabel = "公钥") {
  if (y <= 1n || y >= params.p - 1n) {
    throw new Error(`${roleLabel}非法：必须满足 1 < Y < p - 1（已拒绝小群平凡点 0 / 1 / p-1）`);
  }
  if (params.knownSafePrime) {
    // Only require prime-order q subgroup membership when g itself generates order q.
    const gOrderQ = modPow(params.g, params.q, params.p) === 1n;
    if (gOrderQ && modPow(y, params.q, params.p) !== 1n) {
      throw new Error(`${roleLabel}未通过子群阶检验（Y^q mod p != 1），可能包含小群阶=2分量`);
    }
  }
}

export function dhKeyGen({ group = "modp2048", p, g, privKey, inEnc = "auto", outEnc = "hex" } = {}) {
  const params = resolveDhGroup({ group, p, g, inEnc });
  const hasPriv = privKey !== undefined && privKey !== null && String(privKey).trim() !== "";
  let x;
  if (hasPriv) {
    x = parseDhInt(privKey, inEnc, "私钥 x");
    validatePrivateKey(x, params);
  } else {
    const upper = params.knownSafePrime ? params.q : params.p - 1n;
    x = randomBelowRange(upper > 2n ? upper : params.p - 1n);
  }
  const y = modPow(params.g, x, params.p);
  validatePublicKey(y, params, "生成公钥 Y");
  return {
    groupId: params.groupId,
    groupLabel: params.groupLabel,
    bits: params.bits,
    p: params.p,
    g: params.g,
    privKey: x,
    pubKey: y,
    privFormatted: formatDhInt(x, outEnc, params.primeBytes),
    pubFormatted: formatDhInt(y, outEnc, params.primeBytes),
    pFormatted: formatDhInt(params.p, outEnc, params.primeBytes),
    gFormatted: formatDhInt(params.g, outEnc, 1),
    outEnc,
  };
}

export function dhComputePub({ group = "modp2048", p, g, privKey, inEnc = "auto", outEnc = "hex" } = {}) {
  const params = resolveDhGroup({ group, p, g, inEnc });
  const x = parseDhInt(privKey, inEnc, "私钥 x");
  validatePrivateKey(x, params);
  const y = modPow(params.g, x, params.p);
  validatePublicKey(y, params, "公钥 Y");
  return {
    groupId: params.groupId,
    groupLabel: params.groupLabel,
    bits: params.bits,
    p: params.p,
    g: params.g,
    privKey: x,
    pubKey: y,
    pubFormatted: formatDhInt(y, outEnc, params.primeBytes),
    pFormatted: formatDhInt(params.p, outEnc, params.primeBytes),
    gFormatted: formatDhInt(params.g, outEnc, 1),
    outEnc,
  };
}

export function dhDeriveShared({ group = "modp2048", p, g, privKey, peerPub, inEnc = "auto", outEnc = "hex" } = {}) {
  const params = resolveDhGroup({ group, p, g, inEnc });
  const x = parseDhInt(privKey, inEnc, "本方私钥 x");
  validatePrivateKey(x, params);
  const yPeer = parseDhInt(peerPub, inEnc, "对端公钥 Y_peer");
  validatePublicKey(yPeer, params, "对端公钥 Y_peer");
  const myPub = modPow(params.g, x, params.p);
  const shared = modPow(yPeer, x, params.p);
  if (shared <= 1n || shared >= params.p - 1n) {
    throw new Error("DH 共享密钥退化为无效值（<= 1 或 >= p - 1），已拒绝");
  }
  return {
    groupId: params.groupId,
    groupLabel: params.groupLabel,
    bits: params.bits,
    p: params.p,
    g: params.g,
    myPub,
    peerPub: yPeer,
    shared,
    myPubFormatted: formatDhInt(myPub, outEnc, params.primeBytes),
    sharedFormatted: formatDhInt(shared, outEnc, params.primeBytes),
    outEnc,
  };
}

export function dhVerifyParams({ group = "modp2048", p, g, pubKey, inEnc = "auto" } = {}) {
  const gKey = String(group || "modp2048").trim();
  let pVal;
  let gVal;
  let label;
  if (gKey !== "custom") {
    const spec = DH_GROUPS[gKey];
    if (!spec) throw new Error(`未知 DH 参数组：${gKey}`);
    pVal = BigInt("0x" + spec.pHex);
    gVal = spec.g;
    label = spec.rfcName;
  } else {
    pVal = parseDhInt(p, inEnc, "模数 p");
    gVal = parseDhInt(g, inEnc, "生成元 g");
    label = "自定义 (p, g)";
  }
  const bits = pVal.toString(2).length;
  const pOdd = pVal > 3n && (pVal & 1n) === 1n;
  const pPrime = pOdd && isProbablePrime(pVal, 20);
  const q = (pVal - 1n) >> 1n;
  const qPrime = pPrime && isProbablePrime(q, 16);
  const gValidRange = gVal > 1n && gVal < pVal - 1n;
  const gOrderQ = pPrime && qPrime && gValidRange ? modPow(gVal, q, pVal) === 1n : null;

  let pubCheck = null;
  const hasPub = pubKey !== undefined && pubKey !== null && String(pubKey).trim() !== "";
  if (hasPub) {
    const yVal = parseDhInt(pubKey, inEnc, "公钥 Y");
    const inRange = yVal > 1n && yVal < pVal - 1n;
    const subOk = inRange && qPrime && gOrderQ ? modPow(yVal, q, pVal) === 1n : null;
    pubCheck = {
      inRange,
      subgroupOk: subOk,
      ok: inRange && (subOk === null || subOk === true),
    };
  }
  const overallOk = pPrime && gValidRange && (!pubCheck || pubCheck.ok);
  return {
    groupId: gKey,
    groupLabel: label,
    bits,
    pPrime,
    safePrime: qPrime,
    gValidRange,
    gOrderQ,
    pubCheck,
    ok: overallOk,
  };
}

const MODE_OPTIONS = [
  { value: "keygen", label: "keygen — 生成公私钥对 (x, Y = g^x mod p)" },
  { value: "computePub", label: "computePub — 由私钥推导公钥 Y = g^x mod p" },
  { value: "deriveShared", label: "deriveShared — 计算共享密钥 S = Y_peer^x mod p" },
  { value: "verifyParams", label: "verifyParams — 检验 (p, g, Y) 参数与安全素数子群" },
];

const GROUP_OPTIONS = [
  { value: "modp2048", label: "RFC 3526 Group 14 (2048-bit MODP, 推荐)" },
  { value: "modp3072", label: "RFC 3526 Group 15 (3072-bit MODP)" },
  { value: "modp4096", label: "RFC 3526 Group 16 (4096-bit MODP)" },
  { value: "modp1536", label: "RFC 3526 Group 5 (1536-bit MODP, 兼容)" },
  { value: "small_demo", label: "128-bit 安全素数演示组（仅教学/自检，非生产安全）" },
  { value: "custom", label: "custom — 自定义模数 p 与生成元 g" },
];

const IN_ENC_OPTIONS = [
  { value: "auto", label: "自动识别 (0x Hex / Dec / Base64)" },
  { value: "hex", label: "Hex 十六进制" },
  { value: "dec", label: "十进制整数" },
  { value: "base64", label: "Base64 大端字节" },
];

const OUT_ENC_OPTIONS = [
  { value: "hex", label: "Hex 十六进制" },
  { value: "dec", label: "十进制整数" },
  { value: "base64", label: "Base64 大端字节" },
];

register({
  id: "classicDh",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inEnc"}},"output":{"run":{"owner":"operation","defaultView":"text","parameter":"outEnc"}}},
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: { run: "derive" },
  actionModes: [
    { when: { mode: "keygen" }, actionKind: "generate", verbs: { run: "generateKeyPair" } },
    { when: { mode: "verifyParams" }, actionKind: "analyze", verbs: { run: "verify" } },
  ],
  tags: ["domain:cryptography", "purpose:key-agreement", "math:number-theory", "data:bytes"],
  cat: "asym",
  name: "经典 DH 密钥协商（RFC 3526）",
  desc: "有限域 Diffie-Hellman（RFC 3526 MODP 1536/2048/3072/4096 与自定义 (p, g)）：支持密钥生成、公钥推导、共享密钥派生（含 1 < peerPub < p-1 与安全素数子群校验）及参数检验，输入/输出支持 Hex、十进制与 Base64",
  params: [
    { key: "mode", label: "操作模式", labelKey: "op.classicDh.param.mode", type: "select", default: "deriveShared", options: MODE_OPTIONS },
    { key: "group", label: "参数组", labelKey: "op.classicDh.param.group", type: "select", default: "modp2048", options: GROUP_OPTIONS },
    { key: "p", label: "自定义素数模数 p（custom 用）", labelKey: "op.classicDh.param.p", type: "textarea", default: "", placeholder: "Hex / 十进制 / Base64" },
    { key: "g", label: "自定义生成元 g（custom 用）", labelKey: "op.classicDh.param.g", type: "text", default: "2", placeholder: "常见 2 或 5" },
    { sensitive: true, key: "privKey", label: "本方私钥 x", labelKey: "op.classicDh.param.privKey", type: "textarea", default: "", placeholder: "keygen 留空则由 randSource 随机生成" },
    { key: "peerPub", label: "对端公钥 Y_peer（或待检公钥 Y）", labelKey: "op.classicDh.param.peerPub", type: "textarea", default: "", placeholder: "deriveShared / verifyParams 填写（也可放入主输入框）" },
    { key: "inEnc", label: "输入数值格式", labelKey: "op.classicDh.param.inEnc", type: "select", default: "auto", options: IN_ENC_OPTIONS },
    { key: "outEnc", label: "输出数值格式", labelKey: "op.classicDh.param.outEnc", type: "select", default: "hex", options: OUT_ENC_OPTIONS },
  ],
  run: (text, p = {}) => {
    const mode = String(p.mode || "deriveShared");
    const group = String(p.group || "modp2048");
    const inEnc = String(p.inEnc || "auto");
    const outEnc = String(p.outEnc || "hex");
    const peerInput = (p.peerPub != null && String(p.peerPub).trim() !== "")
      ? p.peerPub
      : (text != null && String(text).trim() !== "" ? text : "");

    if (mode === "keygen") {
      const r = dhKeyGen({ group, p: p.p, g: p.g, privKey: p.privKey, inEnc, outEnc });
      return {
        text: [
          "=== Classic Diffie-Hellman Key Generation ===",
          `Group     : ${r.groupLabel} (${r.bits}-bit)`,
          `Format    : ${outEnc}`,
          `Private x : ${r.privFormatted}`,
          `Public Y  : ${r.pubFormatted}`,
          ...(r.bits < 2048 ? ["Notice    : Bits < 2048; suitable for teaching/testing only, not production security."] : []),
          "Rule      : Secret x MUST NOT be stored or shared; distribute Y and run deriveShared with peer public key.",
        ].join("\n"),
        sensitive: true,
      };
    }

    if (mode === "computePub") {
      const r = dhComputePub({ group, p: p.p, g: p.g, privKey: p.privKey, inEnc, outEnc });
      return [
        "=== Classic Diffie-Hellman Public Key Derivation ===",
        `Group     : ${r.groupLabel} (${r.bits}-bit)`,
        `Format    : ${outEnc}`,
        `Public Y  : ${r.pubFormatted}`,
      ].join("\n");
    }

    if (mode === "deriveShared") {
      const r = dhDeriveShared({ group, p: p.p, g: p.g, privKey: p.privKey, peerPub: peerInput, inEnc, outEnc });
      return {
        text: [
          "=== Classic Diffie-Hellman Shared Secret ===",
          `Group     : ${r.groupLabel} (${r.bits}-bit)`,
          `Format    : ${outEnc}`,
          `My Pub Y  : ${r.myPubFormatted}`,
          `Shared S  : ${r.sharedFormatted}`,
          "Validation: peerPub satisfies 1 < Y_peer < p - 1" + (group !== "custom" ? " and prime-order subgroup check Y_peer^q mod p == 1" : ""),
          "Notice    : Pass shared secret S through HKDF / SM3-KDF before using as a symmetric encryption key.",
        ].join("\n"),
        sensitive: true,
      };
    }

    if (mode === "verifyParams") {
      const r = dhVerifyParams({ group, p: p.p, g: p.g, pubKey: peerInput, inEnc });
      const lines = [
        "=== Classic Diffie-Hellman Parameter Verification ===",
        `Group        : ${r.groupLabel} (${r.bits}-bit)`,
        `p Prime      : ${r.pPrime ? "PASS" : "FAIL"}`,
        `Safe Prime q : ${r.safePrime ? "PASS (p = 2q + 1, q prime)" : "NO / NOT VERIFIED"}`,
        `Generator g  : ${r.gValidRange ? "PASS (1 < g < p - 1)" : "FAIL"}`,
      ];
      if (r.gOrderQ !== null) lines.push(`Subgroup q   : ${r.gOrderQ ? "PASS (g^q mod p == 1)" : "g generates full (p-1) or non-q subgroup"}`);
      if (r.pubCheck) {
        lines.push(`Public Y     : ${r.pubCheck.ok ? "PASS" : "FAIL"} (inRange=${r.pubCheck.inRange}${r.pubCheck.subgroupOk !== null ? `, subgroup=${r.pubCheck.subgroupOk}` : ""})`);
      }
      lines.push(`Verdict      : ${r.ok ? "PASS" : "FAIL"}`);
      return lines.join("\n");
    }

    throw new Error(`未知 DH 操作模式：${mode}`);
  },
});
