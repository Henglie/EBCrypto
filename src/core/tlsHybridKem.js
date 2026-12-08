/*
 * tlsHybridKem.js — RFC 10024 TLS 1.3 Post-Quantum / Traditional Hybrid Key Exchange
 *
 * Standard: IETF RFC 10024 (formerly draft-ietf-tls-ecdhe-mlkem),
 *   "Post-Quantum Hybrid ECDHE-MLKEM Key Agreement for TLSv1.3",
 *   and NIST FIPS 203 (ML-KEM, 2024-08-13), RFC 7748 (X25519),
 *   RFC 8446 §4.2.8.2 / §7.1 (TLS 1.3 KeyShare & Key Schedule),
 *   SEC 1 v2.0 / NIST SP 800-56A Rev. 3 (P-256 / P-384 ECDH).
 *
 * Supported NamedGroups and exact wire / shared-secret concatenation orders:
 *   1) X25519MLKEM768 (0x11EC): ML-KEM-768 FIRST, X25519 SECOND
 *        client keyShare (pk) = ek_MLKEM768 (1184 B) || pk_X25519 (32 B) = 1216 B
 *        server keyShare (ct) = ct_MLKEM768 (1088 B) || ct_X25519 (32 B) = 1120 B
 *        shared secret   (ss) = ss_MLKEM768 (32 B)   || ss_X25519 (32 B) = 64 B
 *        private key     (sk) = dk_MLKEM768 (2400 B) || sk_X25519 (32 B) = 2432 B
 *   2) SecP256r1MLKEM768 (0x11EB): SecP256r1 ECDHE FIRST, ML-KEM-768 SECOND
 *        client keyShare (pk) = pk_P256 (65 B, 0x04||x||y) || ek_MLKEM768 (1184 B) = 1249 B
 *        server keyShare (ct) = ct_P256 (65 B, 0x04||x||y) || ct_MLKEM768 (1088 B) = 1153 B
 *        shared secret   (ss) = ss_P256 (32 B BE X-coord)  || ss_MLKEM768 (32 B)   = 64 B
 *        private key     (sk) = sk_P256 (32 B BE scalar)   || dk_MLKEM768 (2400 B) = 2432 B
 *   3) SecP384r1MLKEM1024 (0x11ED): SecP384r1 ECDHE FIRST, ML-KEM-1024 SECOND
 *        client keyShare (pk) = pk_P384 (97 B, 0x04||x||y) || ek_MLKEM1024 (1568 B) = 1665 B
 *        server keyShare (ct) = ct_P384 (97 B, 0x04||x||y) || ct_MLKEM1024 (1568 B) = 1665 B
 *        shared secret   (ss) = ss_P384 (48 B BE X-coord)  || ss_MLKEM1024 (32 B)   = 80 B
 *        private key     (sk) = sk_P384 (48 B BE scalar)   || dk_MLKEM1024 (3168 B) = 3216 B
 *
 * Note: RFC 10024 outputs the raw concatenated shared secret intended as input
 * to the TLS 1.3 HKDF-Extract key schedule (RFC 8446 §7.1). Do not use the raw
 * concatenated shared secret directly as a standalone symmetric key without a KDF.
 *
 * Pure JS, zero UI/DOM dependency; all randomness is drawn via randSource.js.
 */

import { register } from "./registry.js";
import { mlkemKeyGenBytes, mlkemEncapsBytes, mlkemDecapsBytes } from "./mlkem.js";
import { x25519, scalarBase } from "./x25519.js";
import { p256, p384 } from "./lib/nobleGroups/curves/nist.js";
import { randomBytes as randBytes } from "./randSource.js";

// ============================================================
// Byte & Hex Utilities
// ============================================================

const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const ENC = new TextEncoder();

function hexToBytes(input, label = "输入") {
  if (input instanceof Uint8Array) return new Uint8Array(input);
  const h = String(input == null ? "" : input).trim().replace(/^0x/i, "").replace(/[\s:]+/g, "");
  if (!h) return new Uint8Array(0);
  if (h.length % 2 !== 0) throw new Error(`${label} hex 长度必须为偶数（当前 ${h.length} 字符）`);
  if (!/^[0-9a-fA-F]+$/.test(h)) throw new Error(`${label} 含非法十六进制字符`);
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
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

function bytesToBigIntBE(bytes) {
  let n = 0n;
  for (let i = 0; i < bytes.length; i++) n = (n << 8n) | BigInt(bytes[i]);
  return n;
}

function isAllZero(bytes) {
  let acc = 0;
  for (let i = 0; i < bytes.length; i++) acc |= bytes[i];
  return acc === 0;
}

// ============================================================
// Group Definitions (RFC 10024)
// ============================================================

const P256_ORDER = p256.Point.Fn.ORDER;
const P384_ORDER = p384.Point.Fn.ORDER;

export const TLS_HYBRID_GROUPS = Object.freeze({
  X25519MLKEM768: Object.freeze({
    name: "X25519MLKEM768",
    codepoint: 0x11ec,
    codepointHex: "0x11EC",
    filePrefix: "tls_x25519mlkem768",
    mlkemSet: "768",
    mlkemFirst: true,
    ecKind: "x25519",
    ecPubLen: 32,
    ecSkLen: 32,
    ecSsLen: 32,
    mlkemEkLen: 1184,
    mlkemDkLen: 2400,
    mlkemCtLen: 1088,
    mlkemSsLen: 32,
    pkLen: 1216,
    ctLen: 1120,
    skLen: 2432,
    ssLen: 64,
    seedLen: 96,
    eseedLen: 64,
    orderDesc: "ML-KEM-768 ‖ X25519",
  }),
  SecP256r1MLKEM768: Object.freeze({
    name: "SecP256r1MLKEM768",
    codepoint: 0x11eb,
    codepointHex: "0x11EB",
    filePrefix: "tls_secp256r1mlkem768",
    mlkemSet: "768",
    mlkemFirst: false,
    ecKind: "p256",
    ecPubLen: 65,
    ecSkLen: 32,
    ecSsLen: 32,
    mlkemEkLen: 1184,
    mlkemDkLen: 2400,
    mlkemCtLen: 1088,
    mlkemSsLen: 32,
    pkLen: 1249,
    ctLen: 1153,
    skLen: 2432,
    ssLen: 64,
    seedLen: 96,
    eseedLen: 64,
    orderDesc: "SecP256r1 ‖ ML-KEM-768",
  }),
  SecP384r1MLKEM1024: Object.freeze({
    name: "SecP384r1MLKEM1024",
    codepoint: 0x11ed,
    codepointHex: "0x11ED",
    filePrefix: "tls_secp384r1mlkem1024",
    mlkemSet: "1024",
    mlkemFirst: false,
    ecKind: "p384",
    ecPubLen: 97,
    ecSkLen: 48,
    ecSsLen: 48,
    mlkemEkLen: 1568,
    mlkemDkLen: 3168,
    mlkemCtLen: 1568,
    mlkemSsLen: 32,
    pkLen: 1665,
    ctLen: 1665,
    skLen: 3216,
    ssLen: 80,
    seedLen: 112,
    eseedLen: 80,
    orderDesc: "SecP384r1 ‖ ML-KEM-1024",
  }),
});

const GROUP_ALIASES = new Map([
  ["x25519mlkem768", "X25519MLKEM768"],
  ["0x11ec", "X25519MLKEM768"],
  ["4588", "X25519MLKEM768"],
  ["secp256r1mlkem768", "SecP256r1MLKEM768"],
  ["0x11eb", "SecP256r1MLKEM768"],
  ["4587", "SecP256r1MLKEM768"],
  ["secp384r1mlkem1024", "SecP384r1MLKEM1024"],
  ["0x11ed", "SecP384r1MLKEM1024"],
  ["4589", "SecP384r1MLKEM1024"],
]);

export function getTlsHybridGroup(groupKey) {
  const raw = groupKey == null || String(groupKey).trim() === "" ? "X25519MLKEM768" : String(groupKey).trim();
  const canonical = GROUP_ALIASES.get(raw.toLowerCase());
  if (!canonical) {
    throw new Error(`未知 RFC 10024 混合组: ${raw}（可选 X25519MLKEM768 / SecP256r1MLKEM768 / SecP384r1MLKEM1024）`);
  }
  return TLS_HYBRID_GROUPS[canonical];
}

// ============================================================
// Elliptic Curve Component Helpers & Strict Validation
// ============================================================

function nistCurveFor(ecKind) {
  if (ecKind === "p256") return { curve: p256, order: P256_ORDER, label: "SecP256r1 (P-256)", pubLen: 65, scalarLen: 32 };
  if (ecKind === "p384") return { curve: p384, order: P384_ORDER, label: "SecP384r1 (P-384)", pubLen: 97, scalarLen: 48 };
  throw new Error(`不支持的 NIST 曲线类型: ${ecKind}`);
}

function validateNistScalar(skBytes, ecKind, role = "EC 私钥标量") {
  const info = nistCurveFor(ecKind);
  if (skBytes.length !== info.scalarLen) {
    throw new Error(`${role}长度错误：${info.label} 应为 ${info.scalarLen} 字节，实得 ${skBytes.length}`);
  }
  const d = bytesToBigIntBE(skBytes);
  if (d < 1n || d >= info.order) {
    throw new Error(`${role}越界：${info.label} 标量须满足 1 <= d < n`);
  }
  return skBytes;
}

function sampleNistScalar(ecKind) {
  const info = nistCurveFor(ecKind);
  for (let attempt = 0; attempt < 1024; attempt++) {
    const candidate = randBytes(info.scalarLen);
    const d = bytesToBigIntBE(candidate);
    if (d >= 1n && d < info.order) return candidate;
  }
  throw new Error(`${info.label} 随机标量拒绝采样超限（随机源异常）`);
}

function validateNistUncompressedPoint(pubBytes, ecKind, role = "EC 公钥点") {
  const info = nistCurveFor(ecKind);
  if (pubBytes.length !== info.pubLen) {
    throw new Error(`${role}长度错误：${info.label} 非压缩点应为 ${info.pubLen} 字节，实得 ${pubBytes.length}`);
  }
  if (pubBytes[0] !== 0x04) {
    throw new Error(`${role}格式错误：RFC 8446 / RFC 10024 仅接受 0x04 前缀非压缩点（拒绝压缩点/无穷远点，实得前缀 0x${HEX2[pubBytes[0]]}）`);
  }
  let point;
  try {
    point = info.curve.Point.fromBytes(pubBytes);
    point.assertValidity();
  } catch (e) {
    throw new Error(`${role}曲线点校验失败（离群点/坐标越界/无穷远点）：${e.message}`);
  }
  return point;
}

function ecKeyGen(group, ecSkOpt) {
  if (group.ecKind === "x25519") {
    const sk = ecSkOpt ? new Uint8Array(ecSkOpt) : randBytes(32);
    if (sk.length !== 32) throw new Error(`X25519 私钥须为 32 字节（当前 ${sk.length}）`);
    const pk = scalarBase(sk);
    return { ecSk: sk, ecPk: pk };
  }
  const sk = ecSkOpt ? validateNistScalar(new Uint8Array(ecSkOpt), group.ecKind, "EC 私钥标量") : sampleNistScalar(group.ecKind);
  const { curve } = nistCurveFor(group.ecKind);
  const pk = curve.getPublicKey(sk, false);
  return { ecSk: sk, ecPk: pk };
}

function ecSharedSecret(group, ecSk, peerPub, peerRole) {
  if (group.ecKind === "x25519") {
    if (ecSk.length !== 32) throw new Error(`X25519 私钥须为 32 字节（当前 ${ecSk.length}）`);
    if (peerPub.length !== 32) throw new Error(`${peerRole} X25519 分量须为 32 字节（当前 ${peerPub.length}）`);
    const ss = x25519(ecSk, peerPub);
    if (isAllZero(ss)) {
      throw new Error("X25519 共享密钥为全零（RFC 7748 §6.1 / RFC 10024 显式拒绝）");
    }
    return ss;
  }
  validateNistScalar(ecSk, group.ecKind, "EC 私钥标量");
  validateNistUncompressedPoint(peerPub, group.ecKind, peerRole);
  const { curve, scalarLen } = nistCurveFor(group.ecKind);
  // getSharedSecret(sk, pub, true) returns 1-byte parity prefix + big-endian X-coordinate.
  const compressed = curve.getSharedSecret(ecSk, peerPub, true);
  const xCoord = compressed.slice(1);
  if (xCoord.length !== scalarLen) {
    throw new Error(`ECDH 共享密钥 X 坐标长度异常：期望 ${scalarLen} 字节，实得 ${xCoord.length}`);
  }
  return xCoord;
}

// FIPS 203 §7.2 encapsulation key modulus check (every 12-bit coefficient < 3329)
function assertValidMlkemEk(ekBytes, expectedLen) {
  if (ekBytes.length !== expectedLen) {
    throw new Error(`ML-KEM 公钥长度错误：期望 ${expectedLen} 字节，实得 ${ekBytes.length}`);
  }
  const polyBytes = expectedLen - 32;
  for (let off = 0; off < polyBytes; off += 3) {
    const b0 = ekBytes[off];
    const b1 = ekBytes[off + 1];
    const b2 = ekBytes[off + 2];
    const c0 = b0 | ((b1 & 0x0f) << 8);
    const c1 = (b1 >> 4) | (b2 << 4);
    if (c0 >= 3329 || c1 >= 3329) {
      throw new Error("ML-KEM 公钥模数检查失败（FIPS 203 §7.2：存在 >= 3329 的非规范 12 位系数）");
    }
  }
}

// ============================================================
// Pure Functional API (RFC 10024 KeyGen / Encaps / Decaps)
// ============================================================

/**
 * RFC 10024 Client KeyShare Generation.
 * @param {string} groupKey X25519MLKEM768 | SecP256r1MLKEM768 | SecP384r1MLKEM1024
 * @param {string|Uint8Array|{d?:string|Uint8Array,z?:string|Uint8Array,ecSk?:string|Uint8Array}|null} [seedInput]
 *   Optional deterministic test seed:
 *   - X25519MLKEM768:    96 B = d(32) || z(32) || sk_X25519(32)
 *   - SecP256r1MLKEM768: 96 B = sk_P256(32) || d(32) || z(32)
 *   - SecP384r1MLKEM1024: 112 B = sk_P384(48) || d(32) || z(32)
 */
export function tlsHybridKemKeyGenBytes(groupKey, seedInput = null) {
  const g = getTlsHybridGroup(groupKey);
  let dBytes = null;
  let zBytes = null;
  let ecSkOpt = null;

  if (seedInput != null && !(typeof seedInput === "string" && seedInput.trim() === "")) {
    if (typeof seedInput === "object" && !(seedInput instanceof Uint8Array)) {
      dBytes = seedInput.d != null ? hexToBytes(seedInput.d, "ML-KEM 种子 d") : null;
      zBytes = seedInput.z != null ? hexToBytes(seedInput.z, "ML-KEM 种子 z") : null;
      ecSkOpt = seedInput.ecSk != null ? hexToBytes(seedInput.ecSk, "EC 私钥种子") : null;
      if (!dBytes || dBytes.length !== 32) throw new Error("种子对象 d 须为 32 字节");
      if (!zBytes || zBytes.length !== 32) throw new Error("种子对象 z 须为 32 字节");
      if (!ecSkOpt || ecSkOpt.length !== g.ecSkLen) throw new Error(`种子对象 ecSk 须为 ${g.ecSkLen} 字节`);
    } else {
      const s = hexToBytes(seedInput, "确定性种子 seed");
      if (s.length !== g.seedLen) {
        throw new Error(`${g.name} 种子须为 ${g.seedLen} 字节 hex（实得 ${s.length} 字节）`);
      }
      if (g.mlkemFirst) {
        dBytes = s.slice(0, 32);
        zBytes = s.slice(32, 64);
        ecSkOpt = s.slice(64, 64 + g.ecSkLen);
      } else {
        ecSkOpt = s.slice(0, g.ecSkLen);
        dBytes = s.slice(g.ecSkLen, g.ecSkLen + 32);
        zBytes = s.slice(g.ecSkLen + 32, g.ecSkLen + 64);
      }
    }
  } else {
    dBytes = randBytes(32);
    zBytes = randBytes(32);
  }

  const ec = ecKeyGen(g, ecSkOpt);
  const mk = mlkemKeyGenBytes(g.mlkemSet, bytesToHex(dBytes), bytesToHex(zBytes));

  const pk = g.mlkemFirst ? concatBytes(mk.ek, ec.ecPk) : concatBytes(ec.ecPk, mk.ek);
  const sk = g.mlkemFirst ? concatBytes(mk.dk, ec.ecSk) : concatBytes(ec.ecSk, mk.dk);
  const seed = g.mlkemFirst ? concatBytes(mk.d, mk.z, ec.ecSk) : concatBytes(ec.ecSk, mk.d, mk.z);

  return {
    group: g.name,
    codepoint: g.codepointHex,
    pk,
    sk,
    seed,
    mlkemEk: mk.ek,
    mlkemDk: mk.dk,
    ecPk: ec.ecPk,
    ecSk: ec.ecSk,
  };
}

/**
 * RFC 10024 Server KeyShare Encapsulation.
 * @param {string} groupKey
 * @param {string|Uint8Array} clientKeyShareHex Client keyShare (pk)
 * @param {string|Uint8Array|{m?:string|Uint8Array,ecSk?:string|Uint8Array}|null} [eseedInput]
 *   Optional deterministic encapsulation seed:
 *   - X25519MLKEM768:    64 B = m_MLKEM(32) || ek_X25519(32)
 *   - SecP256r1MLKEM768: 64 B = ek_P256(32) || m_MLKEM(32)
 *   - SecP384r1MLKEM1024: 80 B = ek_P384(48) || m_MLKEM(32)
 */
export function tlsHybridKemEncapsBytes(groupKey, clientKeyShareHex, eseedInput = null) {
  const g = getTlsHybridGroup(groupKey);
  const pk = hexToBytes(clientKeyShareHex, "客户端 keyShare (pk)");
  if (pk.length !== g.pkLen) {
    throw new Error(`客户端 keyShare 长度错误：${g.name} 应为 ${g.pkLen} 字节，实得 ${pk.length} 字节`);
  }

  const mlkemEk = g.mlkemFirst ? pk.subarray(0, g.mlkemEkLen) : pk.subarray(g.ecPubLen);
  const peerEcPk = g.mlkemFirst ? pk.subarray(g.mlkemEkLen) : pk.subarray(0, g.ecPubLen);

  // Validate both components before encapsulation
  assertValidMlkemEk(mlkemEk, g.mlkemEkLen);
  if (g.ecKind !== "x25519") {
    validateNistUncompressedPoint(peerEcPk, g.ecKind, "客户端 ECDHE keyShare");
  }

  let mBytes = null;
  let ecSkOpt = null;
  if (eseedInput != null && !(typeof eseedInput === "string" && eseedInput.trim() === "")) {
    if (typeof eseedInput === "object" && !(eseedInput instanceof Uint8Array)) {
      mBytes = eseedInput.m != null ? hexToBytes(eseedInput.m, "ML-KEM 随机性 m") : null;
      ecSkOpt = eseedInput.ecSk != null ? hexToBytes(eseedInput.ecSk, "临时 EC 私钥") : null;
      if (!mBytes || mBytes.length !== 32) throw new Error("封装种子 m 须为 32 字节");
      if (!ecSkOpt || ecSkOpt.length !== g.ecSkLen) throw new Error(`封装种子 ecSk 须为 ${g.ecSkLen} 字节`);
    } else {
      const es = hexToBytes(eseedInput, "封装确定性种子 eseed");
      if (es.length !== g.eseedLen) {
        throw new Error(`${g.name} 封装种子 eseed 须为 ${g.eseedLen} 字节 hex（实得 ${es.length} 字节）`);
      }
      if (g.mlkemFirst) {
        mBytes = es.slice(0, 32);
        ecSkOpt = es.slice(32, 32 + g.ecSkLen);
      } else {
        ecSkOpt = es.slice(0, g.ecSkLen);
        mBytes = es.slice(g.ecSkLen, g.ecSkLen + 32);
      }
    }
  } else {
    mBytes = randBytes(32);
  }

  const ecEph = ecKeyGen(g, ecSkOpt);
  const ssEc = ecSharedSecret(g, ecEph.ecSk, peerEcPk, "客户端 ECDHE keyShare");
  const mkEnc = mlkemEncapsBytes(g.mlkemSet, bytesToHex(mlkemEk), bytesToHex(mBytes));

  const ct = g.mlkemFirst ? concatBytes(mkEnc.ct, ecEph.ecPk) : concatBytes(ecEph.ecPk, mkEnc.ct);
  const ss = g.mlkemFirst ? concatBytes(mkEnc.ss, ssEc) : concatBytes(ssEc, mkEnc.ss);
  const eseed = g.mlkemFirst ? concatBytes(mkEnc.m, ecEph.ecSk) : concatBytes(ecEph.ecSk, mkEnc.m);

  return {
    group: g.name,
    codepoint: g.codepointHex,
    ct,
    ss,
    eseed,
    mlkemCt: mkEnc.ct,
    mlkemSs: mkEnc.ss,
    ecCt: ecEph.ecPk,
    ecSs: ssEc,
  };
}

/**
 * RFC 10024 Client KeyShare Decapsulation.
 * @param {string} groupKey
 * @param {string|Uint8Array} skHex Client private key (sk)
 * @param {string|Uint8Array} serverKeyShareHex Server keyShare (ct)
 */
export function tlsHybridKemDecapsBytes(groupKey, skHex, serverKeyShareHex) {
  const g = getTlsHybridGroup(groupKey);
  const sk = hexToBytes(skHex, "客户端私钥 sk");
  const ct = hexToBytes(serverKeyShareHex, "服务端 keyShare (ct)");

  if (sk.length !== g.skLen) {
    throw new Error(`客户端私钥 sk 长度错误：${g.name} 应为 ${g.skLen} 字节，实得 ${sk.length} 字节`);
  }
  if (ct.length !== g.ctLen) {
    throw new Error(`服务端 keyShare 长度错误：${g.name} 应为 ${g.ctLen} 字节，实得 ${ct.length} 字节`);
  }

  const mlkemDk = g.mlkemFirst ? sk.subarray(0, g.mlkemDkLen) : sk.subarray(g.ecSkLen);
  const ecSk = g.mlkemFirst ? sk.subarray(g.mlkemDkLen) : sk.subarray(0, g.ecSkLen);
  const mlkemCt = g.mlkemFirst ? ct.subarray(0, g.mlkemCtLen) : ct.subarray(g.ecPubLen);
  const peerEcPk = g.mlkemFirst ? ct.subarray(g.mlkemCtLen) : ct.subarray(0, g.ecPubLen);

  // Strict ECDHE validation + derivation
  const ssEc = ecSharedSecret(g, ecSk, peerEcPk, "服务端 ECDHE keyShare");
  // ML-KEM decapsulation with FIPS 203 FO implicit rejection on tampered ciphertext
  const mkDec = mlkemDecapsBytes(g.mlkemSet, bytesToHex(mlkemDk), bytesToHex(mlkemCt));

  const ss = g.mlkemFirst ? concatBytes(mkDec.ss, ssEc) : concatBytes(ssEc, mkDec.ss);
  return {
    group: g.name,
    codepoint: g.codepointHex,
    ss,
    mlkemSs: mkDec.ss,
    ecSs: ssEc,
    implicit: !!mkDec.implicit,
  };
}

// ============================================================
// Operation Registrations
// ============================================================

const GROUP_OPTIONS = [
  { value: "X25519MLKEM768", label: "X25519MLKEM768 (0x11EC · ML-KEM在前)" },
  { value: "SecP256r1MLKEM768", label: "SecP256r1MLKEM768 (0x11EB · P-256在前)" },
  { value: "SecP384r1MLKEM1024", label: "SecP384r1MLKEM1024 (0x11ED · P-384在前)" },
];

register({
  id: "tlsHybridKemKeyGen",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generateKeyPair" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:key-generation", "purpose:key-agreement", "scope:hybrid"],
  family: "tlsHybridKem",
  familyLabel: "keygen",
  io: "none",
  cat: "postQuantum",
  name: "TLS 1.3 混合 KEM 密钥生成",
  desc: "RFC 10024 TLS 1.3 后量子混合密钥交换（X25519MLKEM768 / SecP256r1MLKEM768 / SecP384r1MLKEM1024）客户端 keyShare 密钥对生成，支持可选确定性测试种子",
  params: [
    { key: "group", label: "RFC 10024 混合组", type: "select", default: "X25519MLKEM768", options: GROUP_OPTIONS },
    { sensitive: true, key: "seed", label: "测试种子 seed (hex 96B/96B/112B，留空随机)", type: "text", default: "", placeholder: "教学与跨实现测试可固定，留空走统一随机源" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥对摘要 JSON", labelKey: "op.tlsHybridKemKeyGen.port.summary" },
      { key: "publicKey", source: "json", path: ["pk"], format: "text", label: "客户端公钥 keyShare (hex)", labelKey: "op.tlsHybridKemKeyGen.port.publicKey" },
      { key: "privateKey", source: "json", path: ["sk"], format: "text", label: "客户端私钥 sk (hex)", labelKey: "op.tlsHybridKemKeyGen.port.privateKey" },
      { key: "group", source: "json", path: ["group"], format: "text", label: "混合组名称", labelKey: "op.tlsHybridKemKeyGen.port.group" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.tlsHybridKemKeyGen.port.status" },
    ],
  },
  run: (_t, p = {}) => {
    const g = getTlsHybridGroup(p.group);
    const r = tlsHybridKemKeyGenBytes(g.name, p.seed);
    const pkHex = bytesToHex(r.pk);
    const skHex = bytesToHex(r.sk);
    return {
      status: "ok",
      text: [
        `标准: RFC 10024 TLS 1.3 混合密钥交换 — ${g.name} (${g.codepointHex})`,
        `拼接顺序: ${g.orderDesc}`,
        `客户端 keyShare 公钥 pk (${r.pk.length} B):`,
        pkHex,
        `客户端私钥 sk (${r.sk.length} B):`,
        skHex,
        "",
        `长度核对: pk=${g.pkLen} B, ct=${g.ctLen} B, ss=${g.ssLen} B, sk=${g.skLen} B`,
        "⚠ 私钥 sk 与测试种子属于敏感材料，请妥善保管；裸共享密钥须经 TLS 1.3 HKDF-Extract 密钥调度后再用于对称加密。",
      ].join("\n"),
      json: {
        group: g.name,
        codepoint: g.codepointHex,
        order: g.orderDesc,
        pk: pkHex,
        sk: skHex,
        pkBytes: r.pk.length,
        skBytes: r.sk.length,
      },
      files: [
        { name: `${g.filePrefix}_pk.hex`, mime: "text/plain", bytes: ENC.encode(pkHex + "\n") },
        { name: `${g.filePrefix}_sk.priv.hex`, mime: "text/plain", bytes: ENC.encode(skHex + "\n") },
      ],
    };
  },
});

register({
  id: "tlsHybridKemEncaps",
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: { run: "derive" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:key-agreement", "scope:hybrid", "data:text"],
  family: "tlsHybridKem",
  familyLabel: "encaps",
  cat: "postQuantum",
  name: "TLS 1.3 混合 KEM 封装",
  desc: "RFC 10024 服务端混合封装：输入客户端 keyShare (1216/1249/1665 B hex)，输出服务端 keyShare ct (1120/1153/1665 B) 与拼接共享密钥 ss (64/64/80 B)",
  params: [
    { key: "group", label: "RFC 10024 混合组", type: "select", default: "X25519MLKEM768", options: GROUP_OPTIONS },
    { sensitive: true, key: "eseed", label: "封装种子 eseed (hex 64B/64B/80B，留空随机)", type: "text", default: "", placeholder: "留空走统一随机源；教学复现可固定" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "封装摘要 JSON", labelKey: "op.tlsHybridKemEncaps.port.summary" },
      { key: "ciphertext", source: "json", path: ["ct"], format: "text", label: "服务端密文 keyShare ct (hex)", labelKey: "op.tlsHybridKemEncaps.port.ciphertext" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex)", labelKey: "op.tlsHybridKemEncaps.port.sharedSecret" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.tlsHybridKemEncaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const g = getTlsHybridGroup(p.group);
    const r = tlsHybridKemEncapsBytes(g.name, t, p.eseed);
    const ctHex = bytesToHex(r.ct);
    const ssHex = bytesToHex(r.ss);
    return {
      status: "ok",
      text: [
        `标准: RFC 10024 ${g.name} (${g.codepointHex}) — 服务端封装`,
        `拼接顺序: ${g.orderDesc}`,
        `服务端 keyShare 密文 ct (${r.ct.length} B):`,
        ctHex,
        `混合共享密钥 ss (${r.ss.length} B):`,
        ssHex,
        "",
        "说明: 共享密钥 ss 为双组件原样拼接，符合 RFC 10024 / TLS 1.3 HKDF-Extract 输入契约，不可直接作为无 KDF 对称密钥使用。",
      ].join("\n"),
      json: {
        group: g.name,
        codepoint: g.codepointHex,
        order: g.orderDesc,
        ct: ctHex,
        ss: ssHex,
        ctBytes: r.ct.length,
        ssBytes: r.ss.length,
      },
      files: [
        { name: `${g.filePrefix}_ct.hex`, mime: "text/plain", bytes: ENC.encode(ctHex + "\n") },
        { name: `${g.filePrefix}_ss.hex`, mime: "text/plain", bytes: ENC.encode(ssHex + "\n") },
      ],
    };
  },
});

register({
  id: "tlsHybridKemDecaps",
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: { run: "derive" },
  tags: ["domain:cryptography", "domain:post-quantum", "purpose:key-agreement", "scope:hybrid", "data:text"],
  family: "tlsHybridKem",
  familyLabel: "decaps",
  cat: "postQuantum",
  name: "TLS 1.3 混合 KEM 解封装",
  desc: "RFC 10024 客户端混合解封装：输入服务端 keyShare ct 与客户端私钥 sk，严格校验曲线点与全零拒绝并还原混合共享密钥 ss；篡改 ML-KEM 密文触发隐式拒绝",
  params: [
    { key: "group", label: "RFC 10024 混合组", type: "select", default: "X25519MLKEM768", options: GROUP_OPTIONS },
    { sensitive: true, key: "sk", label: "客户端私钥 sk (hex 2432B/2432B/3216B)", type: "textarea", default: "", placeholder: "密钥生成档输出的 sk hex" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "解封装摘要 JSON", labelKey: "op.tlsHybridKemDecaps.port.summary" },
      { key: "sharedSecret", source: "json", path: ["ss"], format: "text", label: "共享密钥 ss (hex)", labelKey: "op.tlsHybridKemDecaps.port.sharedSecret" },
      { key: "implicit", source: "json", path: ["implicit"], format: "text", label: "是否隐式拒绝", labelKey: "op.tlsHybridKemDecaps.port.implicit" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.tlsHybridKemDecaps.port.status" },
    ],
  },
  run: (t, p = {}) => {
    if (!p.sk || !String(p.sk).trim()) {
      throw new Error("请在参数区填入客户端私钥 sk (hex)");
    }
    const g = getTlsHybridGroup(p.group);
    const r = tlsHybridKemDecapsBytes(g.name, p.sk, t);
    const ssHex = bytesToHex(r.ss);
    const lines = [
      `标准: RFC 10024 ${g.name} (${g.codepointHex}) — 客户端解封装`,
      `拼接顺序: ${g.orderDesc}`,
      `混合共享密钥 ss (${r.ss.length} B):`,
      ssHex,
    ];
    if (r.implicit) {
      lines.push("注: ML-KEM 分量触发 FIPS 203 隐式拒绝路径（密文与重加密结果不符，输出伪随机拒绝值且不泄露真实共享密钥）");
    }
    return {
      status: "ok",
      text: lines.join("\n"),
      json: {
        group: g.name,
        codepoint: g.codepointHex,
        order: g.orderDesc,
        ss: ssHex,
        ssBytes: r.ss.length,
        implicit: r.implicit,
      },
    };
  },
});
