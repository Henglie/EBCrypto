/*
 * pqcKeyFormat.js — RFC 9935 (ML-KEM) & RFC 9881 (ML-DSA) SPKI / PKCS#8 DER/PEM 密钥编解码转换。
 *
 * 标准与 OID（NIST CSOR / LAMPS / RFC 9935 / RFC 9881）：
 *   ML-KEM-512  : 2.16.840.1.101.3.4.4.1  (pk=800B,  sk=1632B, seed=64B d‖z)
 *   ML-KEM-768  : 2.16.840.1.101.3.4.4.2  (pk=1184B, sk=2400B, seed=64B d‖z)
 *   ML-KEM-1024 : 2.16.840.1.101.3.4.4.3  (pk=1568B, sk=3168B, seed=64B d‖z)
 *   ML-DSA-44   : 2.16.840.1.101.3.4.3.17 (pk=1312B, sk=2560B, seed=32B ξ)
 *   ML-DSA-65   : 2.16.840.1.101.3.4.3.18 (pk=1952B, sk=4032B, seed=32B ξ)
 *   ML-DSA-87   : 2.16.840.1.101.3.4.3.19 (pk=2592B, sk=4896B, seed=32B ξ)
 *
 * ASN.1 结构：
 *   - SubjectPublicKeyInfo (PUBLIC KEY):
 *       SEQUENCE { SEQUENCE { OBJECT IDENTIFIER oid }, BIT STRING (0x00 ‖ rawPk) }
 *     （AlgorithmIdentifier 无参数，不可含 NULL。）
 *   - OneAsymmetricKey / PKCS#8 (PRIVATE KEY):
 *       SEQUENCE { INTEGER 0, SEQUENCE { OBJECT IDENTIFIER oid }, OCTET STRING inner }
 *     inner 支持 RFC 9935 / RFC 9881 全部三种 CHOICE 形态：
 *       1) seed     : [0] IMPLICIT OCTET STRING (tag 0x80)
 *       2) expanded : OCTET STRING (tag 0x04)
 *       3) both     : SEQUENCE { OCTET STRING seed, OCTET STRING expanded } (tag 0x30)
 *
 * 纯 JS，零 UI/DOM 依赖，无随机数调用。
 */

import { register } from "./registry.js";
import { mlkemKeyGenBytes } from "./mlkem.js";
import { mldsaKeyGenBytes } from "./mldsa.js";

// ============================================================
// 算法表与字节工具
// ============================================================

const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const ENC = new TextEncoder();
const DEC = new TextDecoder("utf-8", { fatal: true });

export const PQC_KEY_SPECS = Object.freeze([
  Object.freeze({
    alg: "ML-KEM-512",
    scheme: "ML-KEM",
    set: "512",
    standard: "FIPS 203 / RFC 9935",
    oid: "2.16.840.1.101.3.4.4.1",
    oidDer: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x01]),
    pkLen: 800,
    skLen: 1632,
    seedLen: 64,
  }),
  Object.freeze({
    alg: "ML-KEM-768",
    scheme: "ML-KEM",
    set: "768",
    standard: "FIPS 203 / RFC 9935",
    oid: "2.16.840.1.101.3.4.4.2",
    oidDer: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x02]),
    pkLen: 1184,
    skLen: 2400,
    seedLen: 64,
  }),
  Object.freeze({
    alg: "ML-KEM-1024",
    scheme: "ML-KEM",
    set: "1024",
    standard: "FIPS 203 / RFC 9935",
    oid: "2.16.840.1.101.3.4.4.3",
    oidDer: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x03]),
    pkLen: 1568,
    skLen: 3168,
    seedLen: 64,
  }),
  Object.freeze({
    alg: "ML-DSA-44",
    scheme: "ML-DSA",
    set: "44",
    standard: "FIPS 204 / RFC 9881",
    oid: "2.16.840.1.101.3.4.3.17",
    oidDer: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x11]),
    pkLen: 1312,
    skLen: 2560,
    seedLen: 32,
  }),
  Object.freeze({
    alg: "ML-DSA-65",
    scheme: "ML-DSA",
    set: "65",
    standard: "FIPS 204 / RFC 9881",
    oid: "2.16.840.1.101.3.4.3.18",
    oidDer: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x12]),
    pkLen: 1952,
    skLen: 4032,
    seedLen: 32,
  }),
  Object.freeze({
    alg: "ML-DSA-87",
    scheme: "ML-DSA",
    set: "87",
    standard: "FIPS 204 / RFC 9881",
    oid: "2.16.840.1.101.3.4.3.19",
    oidDer: new Uint8Array([0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x13]),
    pkLen: 2592,
    skLen: 4896,
    seedLen: 32,
  }),
]);

const SPEC_BY_ALG = new Map(PQC_KEY_SPECS.map((s) => [s.alg.toLowerCase(), s]));
const SPEC_BY_OID = new Map(PQC_KEY_SPECS.map((s) => [s.oid, s]));

export function getPqcKeySpec(alg) {
  const s = SPEC_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!s) {
    throw new Error(`不支持的 PQC 算法「${alg}」（可选 ${PQC_KEY_SPECS.map((x) => x.alg).join(" / ")}）`);
  }
  return s;
}

function bytesToHex(bytes) {
  const out = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = HEX2[bytes[i]];
  return out.join("");
}

function hexToBytesStrict(value, label = "输入") {
  if (value instanceof Uint8Array) return new Uint8Array(value);
  const s = String(value == null ? "" : value).trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) throw new Error(`${label} 不能为空`);
  if (!/^[0-9a-fA-F]+$/.test(s)) throw new Error(`${label} 含非 hex 字符`);
  if (s.length % 2 !== 0) throw new Error(`${label} 的 hex 长度为奇数（${s.length}）`);
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function looksHex(value) {
  const s = String(value == null ? "" : value).trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  return s.length > 0 && s.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(s);
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function concatBytes(...arrs) {
  let total = 0;
  for (const a of arrs) total += a.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrs) { out.set(a, off); off += a.length; }
  return out;
}

function bytesToB64(bytes) {
  if (typeof globalThis.btoa === "function") {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x4000) {
      s += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
    }
    return globalThis.btoa(s);
  }
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  throw new Error("当前运行环境不支持 base64 编码");
}

function b64ToBytesStrict(text) {
  const s = String(text == null ? "" : text).replace(/\s+/g, "");
  if (!s) throw new Error("base64 内容为空");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4 !== 0) {
    throw new Error("base64 格式非法");
  }
  if (typeof globalThis.atob === "function") {
    const bin = globalThis.atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
    return out;
  }
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(s, "base64"));
  }
  throw new Error("当前运行环境不支持 base64 解码");
}

function derToPem(label, der) {
  const b64 = bytesToB64(der);
  const lines = [];
  for (let i = 0; i < b64.length; i += 64) lines.push(b64.slice(i, i + 64));
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

// ============================================================
// 严格 ASN.1 DER 编解码（ITU-T X.690）
// ============================================================

function derError(msg) {
  const e = new Error(`DER 格式错误：${msg}`);
  e.code = "DER_ERROR";
  return e;
}

function derLenBytes(len) {
  if (len < 0x80) return new Uint8Array([len]);
  const bytes = [];
  let v = len;
  while (v > 0) { bytes.unshift(v & 0xff); v >>>= 8; }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

function derTlv(tag, value) {
  const lenB = derLenBytes(value.length);
  const out = new Uint8Array(1 + lenB.length + value.length);
  out[0] = tag;
  out.set(lenB, 1);
  out.set(value, 1 + lenB.length);
  return out;
}

function readTlvStrict(buf, off, end) {
  if (off >= end) throw derError("数据提前截断（缺少 tag）");
  const tag = buf[off++];
  if (off >= end) throw derError("数据提前截断（缺少长度）");
  const lenByte = buf[off++];
  let len;
  if ((lenByte & 0x80) === 0) {
    len = lenByte;
  } else {
    const n = lenByte & 0x7f;
    if (n === 0) throw derError("不允许不定长编码（0x80）");
    if (n > 4) throw derError(`长度字段字节数超限（${n}）`);
    if (off + n > end) throw derError("长度字段截断");
    if (buf[off] === 0) throw derError("非规范 DER 长度（含前导 0x00）");
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[off++];
    if (len < 0x80) throw derError(`非规范 DER 长格式编码（长度 ${len} < 128）`);
  }
  if (off + len > end) throw derError(`TLV 越界：需要 ${len} B，仅剩 ${end - off} B`);
  return { tag, start: off, end: off + len, next: off + len, value: buf.subarray(off, off + len) };
}

function decodeOidStrict(bytes) {
  if (!bytes.length) throw derError("OID 值为空");
  const subs = [];
  let v = 0;
  let count = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (count === 0 && b === 0x80) throw derError("OID 子标识符含非规范前导 0x80");
    v = v * 128 + (b & 0x7f);
    count++;
    if (count > 5) throw derError("OID 子标识符过长");
    if ((b & 0x80) === 0) {
      subs.push(v);
      v = 0;
      count = 0;
    }
  }
  if (count !== 0) throw derError("OID 末字节最高位为 1（未终止）");
  const first = subs[0];
  const arc0 = first < 40 ? 0 : first < 80 ? 1 : 2;
  const arc1 = first - 40 * arc0;
  return [arc0, arc1, ...subs.slice(1)].join(".");
}

function parseAlgorithmIdentifier(der, algTlv) {
  if (algTlv.tag !== 0x30) throw derError("AlgorithmIdentifier 必须为 SEQUENCE");
  const oidTlv = readTlvStrict(der, algTlv.start, algTlv.end);
  if (oidTlv.tag !== 0x06) throw derError("AlgorithmIdentifier 首元素必须为 OBJECT IDENTIFIER");
  if (oidTlv.next !== algTlv.end) {
    throw derError("RFC 9935 / 9881 算法标识 AlgorithmIdentifier 必须省略 parameters（不允许 NULL 或多余字段）");
  }
  const oid = decodeOidStrict(oidTlv.value);
  const spec = SPEC_BY_OID.get(oid);
  if (!spec) throw new Error(`未知 PQC OID: ${oid}（仅支持 ML-KEM-512/768/1024 与 ML-DSA-44/65/87）`);
  return spec;
}

// ============================================================
// 核心编解码（SPKI & PKCS#8）
// ============================================================

/** Derive (pk, sk) from raw seed using FIPS 203 / FIPS 204 implementations. */
export function expandPqcSeed(algOrSpec, seedBytes) {
  const spec = typeof algOrSpec === "string" ? getPqcKeySpec(algOrSpec) : algOrSpec;
  const seed = hexToBytesStrict(seedBytes, "种子 seed");
  if (seed.length !== spec.seedLen) {
    throw new Error(`${spec.alg} 种子须为 ${spec.seedLen} 字节，实得 ${seed.length} 字节`);
  }
  if (spec.scheme === "ML-KEM") {
    const r = mlkemKeyGenBytes(spec.set, bytesToHex(seed.subarray(0, 32)), bytesToHex(seed.subarray(32, 64)));
    return { pk: r.ek, sk: r.dk, seed };
  }
  const r = mldsaKeyGenBytes(spec.set, seed);
  return { pk: r.pk, sk: r.sk, seed };
}

/** Encode raw public key into RFC 9935 / 9881 SubjectPublicKeyInfo DER & PEM. */
export function encodePqcSpkiDer(alg, rawPkInput) {
  const spec = getPqcKeySpec(alg);
  const pk = hexToBytesStrict(rawPkInput, "公钥");
  if (pk.length !== spec.pkLen) {
    throw new Error(`${spec.alg} 原始公钥应为 ${spec.pkLen} 字节，实得 ${pk.length} 字节`);
  }
  const algId = derTlv(0x30, spec.oidDer);
  const bitStringVal = new Uint8Array(1 + pk.length);
  bitStringVal[0] = 0x00;
  bitStringVal.set(pk, 1);
  const spkiDer = derTlv(0x30, concatBytes(algId, derTlv(0x03, bitStringVal)));
  return {
    spec,
    der: spkiDer,
    pem: derToPem("PUBLIC KEY", spkiDer),
  };
}

/**
 * Encode raw seed and/or expanded private key into RFC 9935 / 9881 PKCS#8 DER & PEM.
 * @param {string} alg ML-KEM-512|768|1024|ML-DSA-44|65|87
 * @param {object} opts { seed?, expanded?, privForm?: "seed"|"expanded"|"both" }
 */
export function encodePqcPkcs8Der(alg, opts = {}) {
  const spec = getPqcKeySpec(alg);
  const privForm = opts.privForm || "seed";
  if (!["seed", "expanded", "both"].includes(privForm)) {
    throw new Error(`不支持的私钥格式 privForm: ${privForm}（可选 seed / expanded / both）`);
  }
  const seed = opts.seed != null ? hexToBytesStrict(opts.seed, "种子 seed") : null;
  let expanded = opts.expanded != null ? hexToBytesStrict(opts.expanded, "展开私钥") : null;
  let derivedPk = null;

  if (seed != null && seed.length !== spec.seedLen) {
    throw new Error(`${spec.alg} 种子应为 ${spec.seedLen} 字节，实得 ${seed.length} 字节`);
  }
  if (expanded != null && expanded.length !== spec.skLen) {
    throw new Error(`${spec.alg} 展开私钥应为 ${spec.skLen} 字节，实得 ${expanded.length} 字节`);
  }

  if (seed != null) {
    const exp = expandPqcSeed(spec, seed);
    derivedPk = exp.pk;
    if (expanded != null && !bytesEqual(expanded, exp.sk)) {
      throw new Error(`${spec.alg} 种子与展开私钥不匹配（由 seed 派生的展开私钥与给定 sk 不一致）`);
    }
    if (expanded == null && (privForm === "expanded" || privForm === "both")) {
      expanded = exp.sk;
    }
  } else if (privForm === "seed" || privForm === "both") {
    throw new Error(`${spec.alg} 仅提供展开私钥（${spec.skLen}B），无法逆推出原始 ${spec.seedLen}B 种子；请改用 privForm="expanded" 或提供 seed`);
  }

  let inner;
  if (privForm === "seed") {
    // [0] IMPLICIT OCTET STRING (tag 0x80)
    inner = derTlv(0x80, seed);
  } else if (privForm === "expanded") {
    // OCTET STRING (tag 0x04)
    inner = derTlv(0x04, expanded);
  } else {
    // SEQUENCE { OCTET STRING seed, OCTET STRING expanded }
    inner = derTlv(0x30, concatBytes(derTlv(0x04, seed), derTlv(0x04, expanded)));
  }

  const version = derTlv(0x02, new Uint8Array([0x00]));
  const algId = derTlv(0x30, spec.oidDer);
  const pkOctet = derTlv(0x04, inner);
  const pkcs8Der = derTlv(0x30, concatBytes(version, algId, pkOctet));

  return {
    spec,
    privForm,
    der: pkcs8Der,
    pem: derToPem("PRIVATE KEY", pkcs8Der),
    seed,
    expanded,
    derivedPk,
  };
}

/** Parse SubjectPublicKeyInfo or PKCS#8 DER bytes with strict structural & length checks. */
export function parsePqcKeyDer(derInput) {
  const der = derInput instanceof Uint8Array ? derInput : hexToBytesStrict(derInput, "DER");
  if (!der.length) throw derError("输入为空");
  const outer = readTlvStrict(der, 0, der.length);
  if (outer.tag !== 0x30) throw derError("外层必须是 SEQUENCE");
  if (outer.next !== der.length) throw derError(`外层 SEQUENCE 后存在 ${der.length - outer.next} 字节多余尾部数据`);

  const first = readTlvStrict(der, outer.start, outer.end);

  // SPKI: SEQUENCE { AlgorithmIdentifier, BIT STRING }
  if (first.tag === 0x30) {
    const spec = parseAlgorithmIdentifier(der, first);
    const bit = readTlvStrict(der, first.next, outer.end);
    if (bit.tag !== 0x03) throw derError("SPKI 缺少 subjectPublicKey BIT STRING");
    if (bit.next !== outer.end) throw derError("SPKI 在 BIT STRING 后有多余字段");
    if (!bit.value.length) throw derError("SPKI BIT STRING 为空");
    if (bit.value[0] !== 0) throw derError(`SPKI BIT STRING 未使用位数须为 0（实得 ${bit.value[0]}）`);
    const pk = bit.value.slice(1);
    if (pk.length !== spec.pkLen) {
      throw new Error(`${spec.alg} SPKI 公钥长度错误：期望 ${spec.pkLen} B，实得 ${pk.length} B`);
    }
    return {
      keyType: "public",
      container: "SPKI",
      spec,
      pk,
      der: der.slice(),
      pem: derToPem("PUBLIC KEY", der),
    };
  }

  // PKCS#8 OneAsymmetricKey: SEQUENCE { INTEGER version, AlgorithmIdentifier, OCTET STRING privateKey, [optional] }
  if (first.tag === 0x02) {
    if (first.value.length !== 1 || (first.value[0] !== 0x00 && first.value[0] !== 0x01)) {
      throw derError("PKCS#8 version 须为 0 或 1");
    }
    const ver = first.value[0];
    const algTlv = readTlvStrict(der, first.next, outer.end);
    const spec = parseAlgorithmIdentifier(der, algTlv);
    const pkOct = readTlvStrict(der, algTlv.next, outer.end);
    if (pkOct.tag !== 0x04) throw derError("PKCS#8 缺少 privateKey OCTET STRING");

    let off = pkOct.next;
    let optPub = null;
    while (off < outer.end) {
      const extra = readTlvStrict(der, off, outer.end);
      if (extra.tag === 0xa0) {
        off = extra.next;
      } else if (extra.tag === 0x81) {
        if (ver !== 1) throw derError("PKCS#8 publicKey [1] 仅允许出现在 v2 (version=1) 中");
        if (!extra.value.length || extra.value[0] !== 0) throw derError("PKCS#8 publicKey BIT STRING 格式错误");
        optPub = extra.value.slice(1);
        off = extra.next;
      } else {
        throw derError(`PKCS#8 存在未知可选字段 tag=0x${extra.tag.toString(16)}`);
      }
    }

    const innerBuf = pkOct.value;
    if (!innerBuf.length) throw derError("PKCS#8 privateKey 内层为空");
    const inner = readTlvStrict(innerBuf, 0, innerBuf.length);
    if (inner.next !== innerBuf.length) throw derError("PKCS#8 privateKey 内层之后存在多余字节");

    let privForm;
    let seed = null;
    let expanded = null;

    if (inner.tag === 0x80) {
      privForm = "seed";
      seed = inner.value.slice();
      if (seed.length !== spec.seedLen) {
        throw new Error(`${spec.alg} seed-only 私钥长度错误：期望 ${spec.seedLen} B，实得 ${seed.length} B`);
      }
    } else if (inner.tag === 0x04) {
      privForm = "expanded";
      expanded = inner.value.slice();
      if (expanded.length !== spec.skLen) {
        throw new Error(`${spec.alg} expanded 私钥长度错误：期望 ${spec.skLen} B，实得 ${expanded.length} B`);
      }
    } else if (inner.tag === 0x30) {
      privForm = "both";
      const tSeed = readTlvStrict(innerBuf, inner.start, inner.end);
      if (tSeed.tag !== 0x04) throw derError("PKCS#8 both 形态首元素须为 OCTET STRING (seed)");
      const tExp = readTlvStrict(innerBuf, tSeed.next, inner.end);
      if (tExp.tag !== 0x04) throw derError("PKCS#8 both 形态次元素须为 OCTET STRING (expandedKey)");
      if (tExp.next !== inner.end) throw derError("PKCS#8 both SEQUENCE 含有多余字段");
      seed = tSeed.value.slice();
      expanded = tExp.value.slice();
      if (seed.length !== spec.seedLen) {
        throw new Error(`${spec.alg} both 形态 seed 长度错误：期望 ${spec.seedLen} B，实得 ${seed.length} B`);
      }
      if (expanded.length !== spec.skLen) {
        throw new Error(`${spec.alg} both 形态 expanded 私钥长度错误：期望 ${spec.skLen} B，实得 ${expanded.length} B`);
      }
    } else {
      throw derError(`PKCS#8 privateKey 内层 tag 非法 (0x${inner.tag.toString(16)}，仅支持 0x80 seed / 0x04 expanded / 0x30 both)`);
    }

    let derivedPk = null;
    if (seed != null) {
      const exp = expandPqcSeed(spec, seed);
      derivedPk = exp.pk;
      if (expanded != null && !bytesEqual(expanded, exp.sk)) {
        throw new Error(`${spec.alg} PKCS#8 内部一致性校验失败：seed 派生私钥与 expandedKey 不一致`);
      }
      if (expanded == null) expanded = exp.sk;
    }
    if (optPub != null) {
      if (optPub.length !== spec.pkLen) {
        throw new Error(`${spec.alg} PKCS#8 可选公钥长度错误：期望 ${spec.pkLen} B，实得 ${optPub.length} B`);
      }
      if (derivedPk != null && !bytesEqual(optPub, derivedPk)) {
        throw new Error(`${spec.alg} PKCS#8 可选公钥与 seed 派生公钥不一致`);
      }
      derivedPk = optPub;
    }

    return {
      keyType: "private",
      container: "PKCS#8",
      privForm,
      spec,
      seed,
      expanded,
      derivedPk,
      der: der.slice(),
      pem: derToPem("PRIVATE KEY", der),
    };
  }

  throw derError("无法识别的外层 ASN.1 结构（既非 SPKI 也非 PKCS#8）");
}

function parsePemStrict(text) {
  const m = /-----BEGIN ([A-Z0-9 _-]+)-----([\s\S]*?)-----END \1-----/.exec(text);
  if (!m) throw new Error("PEM 头尾不匹配（缺少 -----BEGIN ...----- / -----END ...-----）");
  const label = m[1].trim().toUpperCase();
  if (label === "ENCRYPTED PRIVATE KEY") {
    throw new Error("不支持加密 PKCS#8 (ENCRYPTED PRIVATE KEY)，请先解密后再转换");
  }
  if (label !== "PUBLIC KEY" && label !== "PRIVATE KEY") {
    throw new Error(`不支持的 PEM 标签「${label}」（仅支持 PUBLIC KEY 与 PRIVATE KEY）`);
  }
  const der = b64ToBytesStrict(m[2]);
  const parsed = parsePqcKeyDer(der);
  if (label === "PUBLIC KEY" && parsed.keyType !== "public") {
    throw new Error("PEM 标签为 PUBLIC KEY，但内部 DER 实为私钥结构");
  }
  if (label === "PRIVATE KEY" && parsed.keyType !== "private") {
    throw new Error("PEM 标签为 PRIVATE KEY，但内部 DER 实为公钥结构");
  }
  return parsed;
}

function inferSpecFromRawLen(len, algParam) {
  if (algParam && algParam !== "auto") return getPqcKeySpec(algParam);
  const pkMatches = PQC_KEY_SPECS.filter((s) => s.pkLen === len);
  if (pkMatches.length === 1) return pkMatches[0];
  const skMatches = PQC_KEY_SPECS.filter((s) => s.skLen === len);
  if (skMatches.length === 1) return skMatches[0];
  if (len === 32) {
    throw new Error("32 字节原始种子同时匹配 ML-DSA-44/65/87，请在参数区显式选择算法");
  }
  if (len === 64) {
    throw new Error("64 字节原始种子同时匹配 ML-KEM-512/768/1024，请在参数区显式选择算法");
  }
  throw new Error(`原始字节长度 ${len} B 不匹配任何已知 ML-KEM / ML-DSA 公钥、私钥或种子长度`);
}

function rawBytesOrNull(p, text) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  const u8 = b instanceof Uint8Array ? b : new Uint8Array(b);
  const t = ENC.encode(String(text == null ? "" : text));
  if (u8.length === t.length) {
    let same = true;
    for (let i = 0; i < u8.length; i++) if (u8[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return u8;
}

/**
 * Unified conversion entry point.
 * @param {string} text
 * @param {object} p { action: "auto"|"encode"|"parse", algorithm: "auto"|..., privForm: "seed"|"expanded"|"both", rawBytes? }
 */
export function convertPqcKey(text, p = {}) {
  const action = p.action || "auto";
  const algParam = p.algorithm || "auto";
  const privForm = p.privForm || "seed";
  if (!["auto", "encode", "parse"].includes(action)) {
    throw new Error(`未知操作模式 action: ${action}（可选 auto / encode / parse）`);
  }

  const raw = rawBytesOrNull(p, text);
  const trimmed = String(text == null ? "" : text).trim();
  if (!trimmed && !raw) {
    throw new Error("请输入 PEM、DER (hex/base64) 或原始 ML-KEM / ML-DSA 公私钥/种子 hex");
  }

  let isContainer = false;
  let containerParsed = null;

  if (action !== "encode") {
    if (raw) {
      let asPem = null;
      try {
        const s = DEC.decode(raw).trim();
        if (/-----BEGIN [A-Z0-9 _-]+-----/.test(s)) asPem = s;
      } catch { /* binary DER or raw */ }
      if (asPem) {
        containerParsed = parsePemStrict(asPem);
        isContainer = true;
      } else if (action === "parse" || (raw[0] === 0x30 && raw.length > 16)) {
        try {
          containerParsed = parsePqcKeyDer(raw);
          isContainer = true;
        } catch (e) {
          if (action === "parse") throw e;
        }
      }
    } else if (/-----BEGIN [A-Z0-9 _-]+-----/.test(trimmed)) {
      containerParsed = parsePemStrict(trimmed);
      isContainer = true;
    } else {
      let derBytes = null;
      if (looksHex(trimmed)) {
        const b = hexToBytesStrict(trimmed, "输入");
        if (action === "parse" || (b[0] === 0x30 && !PQC_KEY_SPECS.some((s) => s.pkLen === b.length || s.skLen === b.length || s.seedLen === b.length))) {
          derBytes = b;
        } else if (b[0] === 0x30) {
          try {
            containerParsed = parsePqcKeyDer(b);
            isContainer = true;
          } catch { /* fall through to raw */ }
        }
      } else {
        derBytes = b64ToBytesStrict(trimmed);
      }
      if (!isContainer && derBytes) {
        try {
          containerParsed = parsePqcKeyDer(derBytes);
          isContainer = true;
        } catch (e) {
          if (action === "parse") throw e;
        }
      }
    }
  }

  if (isContainer && containerParsed) {
    if (algParam !== "auto" && getPqcKeySpec(algParam).alg !== containerParsed.spec.alg) {
      throw new Error(`容器 OID 识别为 ${containerParsed.spec.alg}，与选定算法 ${algParam} 不一致`);
    }
    const { spec } = containerParsed;
    if (containerParsed.keyType === "public") {
      const pkHex = bytesToHex(containerParsed.pk);
      const derHex = bytesToHex(containerParsed.der);
      return {
        direction: "parse",
        keyType: "public",
        alg: spec.alg,
        oid: spec.oid,
        standard: spec.standard,
        rawHex: pkHex,
        rawBytesLen: containerParsed.pk.length,
        pem: containerParsed.pem,
        derHex,
        derBytesLen: containerParsed.der.length,
      };
    }

    // Private key parsed: also re-encode into requested privForm + derive SPKI if seed available
    const seedHex = containerParsed.seed ? bytesToHex(containerParsed.seed) : null;
    const expandedHex = containerParsed.expanded ? bytesToHex(containerParsed.expanded) : null;
    const reEnc = (containerParsed.seed || privForm === "expanded")
      ? encodePqcPkcs8Der(spec.alg, { seed: containerParsed.seed, expanded: containerParsed.expanded, privForm })
      : null;
    const spki = containerParsed.derivedPk ? encodePqcSpkiDer(spec.alg, containerParsed.derivedPk) : null;

    return {
      direction: "parse",
      keyType: "private",
      privForm: containerParsed.privForm,
      alg: spec.alg,
      oid: spec.oid,
      standard: spec.standard,
      rawHex: seedHex || expandedHex,
      seedHex,
      expandedHex,
      rawBytesLen: (seedHex ? containerParsed.seed.length : containerParsed.expanded.length),
      pem: reEnc ? reEnc.pem : containerParsed.pem,
      derHex: reEnc ? bytesToHex(reEnc.der) : bytesToHex(containerParsed.der),
      derBytesLen: reEnc ? reEnc.der.length : containerParsed.der.length,
      spkiPem: spki ? spki.pem : null,
      spkiDerHex: spki ? bytesToHex(spki.der) : null,
    };
  }

  if (action === "parse") {
    throw new Error("parse 模式仅接受 PEM 或 DER (SPKI / PKCS#8) 输入");
  }

  // Raw -> SPKI / PKCS#8 encode
  const rawBytes = raw || hexToBytesStrict(trimmed, "原始密钥/种子");
  const spec = inferSpecFromRawLen(rawBytes.length, algParam);

  if (rawBytes.length === spec.pkLen) {
    const enc = encodePqcSpkiDer(spec.alg, rawBytes);
    return {
      direction: "encode",
      keyType: "public",
      alg: spec.alg,
      oid: spec.oid,
      standard: spec.standard,
      rawHex: bytesToHex(rawBytes),
      rawBytesLen: rawBytes.length,
      pem: enc.pem,
      derHex: bytesToHex(enc.der),
      derBytesLen: enc.der.length,
    };
  }

  if (rawBytes.length === spec.seedLen) {
    const enc = encodePqcPkcs8Der(spec.alg, { seed: rawBytes, privForm });
    const spki = encodePqcSpkiDer(spec.alg, enc.derivedPk);
    return {
      direction: "encode",
      keyType: "private",
      privForm,
      alg: spec.alg,
      oid: spec.oid,
      standard: spec.standard,
      rawHex: bytesToHex(rawBytes),
      seedHex: bytesToHex(rawBytes),
      expandedHex: enc.expanded ? bytesToHex(enc.expanded) : null,
      rawBytesLen: rawBytes.length,
      pem: enc.pem,
      derHex: bytesToHex(enc.der),
      derBytesLen: enc.der.length,
      spkiPem: spki.pem,
      spkiDerHex: bytesToHex(spki.der),
    };
  }

  if (rawBytes.length === spec.skLen) {
    const useForm = privForm === "seed" ? "expanded" : privForm;
    const enc = encodePqcPkcs8Der(spec.alg, { expanded: rawBytes, privForm: useForm });
    return {
      direction: "encode",
      keyType: "private",
      privForm: useForm,
      alg: spec.alg,
      oid: spec.oid,
      standard: spec.standard,
      rawHex: bytesToHex(rawBytes),
      seedHex: null,
      expandedHex: bytesToHex(rawBytes),
      rawBytesLen: rawBytes.length,
      pem: enc.pem,
      derHex: bytesToHex(enc.der),
      derBytesLen: enc.der.length,
      spkiPem: null,
      spkiDerHex: null,
    };
  }

  throw new Error(`${spec.alg} 期望长度：公钥 ${spec.pkLen} B / 种子 ${spec.seedLen} B / 私钥 ${spec.skLen} B，实得 ${rawBytes.length} B`);
}

// ============================================================
// op 注册
// ============================================================

const ALG_OPTIONS = [
  { value: "auto", label: "自动（PEM/DER 由 OID 识别，或唯一 raw 长度）" },
  { value: "ML-KEM-512", label: "ML-KEM-512 (2.16.840.1.101.3.4.4.1)" },
  { value: "ML-KEM-768", label: "ML-KEM-768 (2.16.840.1.101.3.4.4.2)" },
  { value: "ML-KEM-1024", label: "ML-KEM-1024 (2.16.840.1.101.3.4.4.3)" },
  { value: "ML-DSA-44", label: "ML-DSA-44 (2.16.840.1.101.3.4.3.17)" },
  { value: "ML-DSA-65", label: "ML-DSA-65 (2.16.840.1.101.3.4.3.18)" },
  { value: "ML-DSA-87", label: "ML-DSA-87 (2.16.840.1.101.3.4.3.19)" },
];

const ACTION_OPTIONS = [
  { value: "auto", label: "自动（容器解析 ↔ 原始字节封装）" },
  { value: "encode", label: "Raw → SPKI / PKCS#8 PEM+DER" },
  { value: "parse", label: "PEM / DER → 原始公钥/种子/私钥" },
];

const PRIV_FORM_OPTIONS = [
  { value: "seed", label: "seed [0] IMPLICIT (RFC 9935/9881 推荐)" },
  { value: "expanded", label: "expandedKey OCTET STRING" },
  { value: "both", label: "both SEQUENCE { seed, expandedKey }" },
];

register({
  id: "pqcKeyFormat",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "convert" },
  tags: ["domain:post-quantum", "scope:format", "data:bytes"],
  family: "pqcBlob",
  familyLabel: "convert",
  acceptsBytes: true,
  cat: "postQuantum",
  name: "ML-KEM / ML-DSA 密钥封装转换 (SPKI / PKCS#8)",
  desc: "RFC 9935 / RFC 9881 标准 ASN.1 DER / PEM 密钥互转：ML-KEM-512/768/1024 与 ML-DSA-44/65/87 原始公钥/种子/展开私钥 ↔ SubjectPublicKeyInfo (PUBLIC KEY) 与 PKCS#8 OneAsymmetricKey (PRIVATE KEY，支持 seed [0]/expanded/both 三形态)",
  params: [
    { key: "action", label: "转换方向", type: "select", default: "auto", options: ACTION_OPTIONS },
    { key: "algorithm", label: "PQC 算法", type: "select", default: "auto", options: ALG_OPTIONS },
    { key: "privForm", label: "PKCS#8 私钥封装形态", type: "select", default: "seed", options: PRIV_FORM_OPTIONS },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "转换摘要 JSON", labelKey: "op.pqcKeyFormat.port.summary" },
      { key: "pem", source: "json", path: ["pem"], format: "text", optional: true, label: "PEM 输出", labelKey: "op.pqcKeyFormat.port.pem" },
      { key: "derHex", source: "json", path: ["derHex"], format: "text", optional: true, label: "DER (hex)", labelKey: "op.pqcKeyFormat.port.derHex" },
      { key: "rawHex", source: "json", path: ["rawHex"], format: "text", optional: true, label: "原始公钥 / 种子 / 私钥 (hex)", labelKey: "op.pqcKeyFormat.port.rawHex" },
      { key: "spkiPem", source: "json", path: ["spkiPem"], format: "text", optional: true, label: "派生公钥 SPKI PEM", labelKey: "op.pqcKeyFormat.port.spkiPem" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.pqcKeyFormat.port.status" },
    ],
  },
  run: (t, p = {}) => {
    const r = convertPqcKey(t, p);
    const lines = [
      `算法: ${r.alg} (${r.standard})`,
      `OID: ${r.oid}`,
      `类型: ${r.keyType === "public" ? "公钥 (SubjectPublicKeyInfo)" : `私钥 (PKCS#8 OneAsymmetricKey · ${r.privForm})`}`,
      `DER 长度: ${r.derBytesLen} B`,
      "",
      "PEM:",
      r.pem,
      "",
      `DER (hex, ${r.derBytesLen} B):`,
      r.derHex,
    ];
    if (r.keyType === "public") {
      lines.push("", `原始公钥 (${r.rawBytesLen} B):`, r.rawHex);
    } else {
      if (r.seedHex) lines.push("", `原始种子 seed (${r.seedHex.length / 2} B):`, r.seedHex);
      if (r.expandedHex) lines.push("", `展开私钥 expanded (${r.expandedHex.length / 2} B):`, r.expandedHex);
      if (r.spkiPem) lines.push("", "由种子派生的公钥 SPKI PEM:", r.spkiPem);
    }
    const files = [
      {
        name: `${r.alg.toLowerCase()}_${r.keyType === "public" ? "pub" : "priv"}.pem`,
        mime: "application/x-pem-file",
        bytes: ENC.encode(r.pem + "\n"),
      },
      {
        name: `${r.alg.toLowerCase()}_${r.keyType === "public" ? "pub" : "priv"}.der`,
        mime: "application/octet-stream",
        bytes: hexToBytesStrict(r.derHex),
      },
    ];
    return {
      status: "ok",
      text: lines.join("\n"),
      json: {
        direction: r.direction,
        alg: r.alg,
        oid: r.oid,
        standard: r.standard,
        keyType: r.keyType,
        ...(r.privForm ? { privForm: r.privForm } : {}),
        pem: r.pem,
        derHex: r.derHex,
        rawHex: r.rawHex,
        ...(r.seedHex ? { seedHex: r.seedHex } : {}),
        ...(r.expandedHex ? { expandedHex: r.expandedHex } : {}),
        ...(r.spkiPem ? { spkiPem: r.spkiPem } : {}),
      },
      files,
    };
  },
});
