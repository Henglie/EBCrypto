/*
 * certTools.js — X.509 证书合规性核查（RFC 5280 / GM/T 0015-2021）。
 *
 * 核查清单（PASS / WARN / FAIL）：
 *   1. version            — X.509 v3 强制与版本/扩展匹配（RFC 5280 §4.1.2.1）
 *   2. serial_number      — 正整数且 DER 长度 ≤ 20 字节（RFC 5280 §4.1.2.2）
 *   3. signature_alg      — tbs.signature 与 outer signatureAlgorithm 一致，拒绝 MD5/SHA-1，识别 SM2-with-SM3 / Ed25519 / SHA-256+
 *   4. key_strength       — RSA ≥ 2048 & 合法指数 e（复用 rsaKeyCheck），SM2 sm2p256v1，ECDSA ≥ P-256，Ed25519
 *   5. validity_window    — notBefore ≤ notAfter、时间格式规范与参考时刻有效性
 *   6. bc_key_usage       — BasicConstraints cA 与 KeyUsage（keyCertSign / cRLSign / digitalSignature / keyEncipherment）一致性及 critical 标记
 *   7. ski_aki            — SKI / AKI 存在性与自签名根 SKI/AKI 一致性
 *   8. san_crldp_aia      — SAN（DNS/IP/email/URI）、CRLDP、AIA 存在性与 URL 语法检查
 *   9. chain_verification — 可选多证书链 / 信任锚 / 自签名验签（复用 x509Verify.js）
 *
 * 零 UI/DOM/网络依赖，零随机数消耗。
 */

import { register } from "./registry.js";
import { verifyX509, verifyCertSignature, loadCertificates } from "./x509Verify.js";
import { CURVES, parsePoint } from "./ecdsa.js";
import { CURVE as SM2_CURVE, onCurve as sm2OnCurve } from "./sm2.js";
import { rsaKeyWarnings } from "./rsaKeyCheck.js";
import { modPow } from "./primeGen.js";
import { oidString } from "./pemkeys.js";
import { hexToBytes, bytesToHex, b64ToBytes } from "./bytesIo.js";

const tdUtf8 = new TextDecoder("utf-8", { fatal: false });
const tdAscii = new TextDecoder("latin1");

const OID = Object.freeze({
  RSA: "1.2.840.113549.1.1.1",
  EC: "1.2.840.10045.2.1",
  ED25519: "1.3.101.112",
  ED448: "1.3.101.113",
  SM2_CURVE: "1.2.156.10197.1.301",
  P192: "1.2.840.10045.3.1.1",
  P224: "1.3.132.0.33",
  P256: "1.2.840.10045.3.1.7",
  P384: "1.3.132.0.34",
  P521: "1.3.132.0.35",
  SECP256K1: "1.3.132.0.10",
  SKI: "2.5.29.14",
  KU: "2.5.29.15",
  SAN: "2.5.29.17",
  BC: "2.5.29.19",
  CRLDP: "2.5.29.31",
  AKI: "2.5.29.35",
  EKU: "2.5.29.37",
  AIA: "1.3.6.1.5.5.7.1.1",
  EKU_SERVER_AUTH: "1.3.6.1.5.5.7.3.1",
  EKU_CLIENT_AUTH: "1.3.6.1.5.5.7.3.2",
  EKU_CODE_SIGN: "1.3.6.1.5.5.7.3.3",
  EKU_EMAIL: "1.3.6.1.5.5.7.3.4",
  EKU_TSA: "1.3.6.1.5.5.7.3.8",
  EKU_OCSP: "1.3.6.1.5.5.7.3.9",
  AD_OCSP: "1.3.6.1.5.5.7.48.1",
  AD_CA_ISSUERS: "1.3.6.1.5.5.7.48.2",
});

const SIG_ALG_TABLE = Object.freeze({
  "1.2.840.113549.1.1.2": { name: "md2WithRSAEncryption", status: "FAIL", reason: "MD2 已严重破损" },
  "1.2.840.113549.1.1.3": { name: "md4WithRSAEncryption", status: "FAIL", reason: "MD4 已严重破损" },
  "1.2.840.113549.1.1.4": { name: "md5WithRSAEncryption", status: "FAIL", reason: "MD5 已碰撞破损（RFC 6151）" },
  "1.2.840.113549.1.1.5": { name: "sha1WithRSAEncryption", status: "FAIL", reason: "SHA-1 已碰撞破损并被 RFC 5280 / CA 规范禁用" },
  "1.2.840.10045.4.1": { name: "ecdsa-with-SHA1", status: "FAIL", reason: "SHA-1 已碰撞破损" },
  "1.2.840.10040.4.3": { name: "dsa-with-SHA1", status: "FAIL", reason: "SHA-1 与 1024 位 DSA 均已禁用" },
  "1.2.840.113549.1.1.14": { name: "sha224WithRSAEncryption", status: "WARN", reason: "SHA-224 非主流 PKI 推荐摘要，建议升级 SHA-256" },
  "1.2.840.10045.4.3.1": { name: "ecdsa-with-SHA224", status: "WARN", reason: "SHA-224 非主流 PKI 推荐摘要，建议升级 SHA-256" },
  "1.2.840.113549.1.1.11": { name: "sha256WithRSAEncryption", status: "PASS" },
  "1.2.840.113549.1.1.12": { name: "sha384WithRSAEncryption", status: "PASS" },
  "1.2.840.113549.1.1.13": { name: "sha512WithRSAEncryption", status: "PASS" },
  "1.2.840.113549.1.1.10": { name: "RSASSA-PSS", status: "PASS" },
  "1.2.840.10045.4.3.2": { name: "ecdsa-with-SHA256", status: "PASS" },
  "1.2.840.10045.4.3.3": { name: "ecdsa-with-SHA384", status: "PASS" },
  "1.2.840.10045.4.3.4": { name: "ecdsa-with-SHA512", status: "PASS" },
  "1.3.101.112": { name: "id-Ed25519", status: "PASS" },
  "1.3.101.113": { name: "id-Ed448", status: "PASS" },
  "1.2.156.10197.1.501": { name: "sm2-with-SM3", status: "PASS", isGm: true },
  "1.2.156.10197.1.502": { name: "sm2-with-SHA1", status: "FAIL", reason: "SM2 不应搭配已破损 SHA-1" },
  "1.2.156.10197.1.503": { name: "sm2-with-SHA256", status: "WARN", reason: "GM/T 0015 推荐 sm2-with-SM3 (1.2.156.10197.1.501)" },
});

const DN_LABELS = Object.freeze({
  "2.5.4.3": "CN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "0.9.2342.19200300.100.1.25": "DC",
  "1.2.840.113549.1.9.1": "emailAddress",
});

// ============================================================
// 宽松容错的 ASN.1 X.509 解剖（确保负例不崩溃而能逐项判 FAIL）
// ============================================================

function parseTlv(u8, off, depth, limit) {
  if (depth > 64) throw new Error("ASN.1 嵌套过深");
  if (off + 2 > limit) throw new Error(`DER 在偏移 ${off} 被截断`);
  const tag = u8[off];
  if ((tag & 0x1f) === 0x1f) throw new Error(`不支持多字节 tag 0x${tag.toString(16)}`);
  const constructed = (tag & 0x20) !== 0;
  const firstLen = u8[off + 1];
  let contentStart = off + 2;
  let len = firstLen;
  if (firstLen === 0x80) throw new Error("X.509 DER 不允许不定长编码");
  if (firstLen & 0x80) {
    const n = firstLen & 0x7f;
    if (n === 0 || n > 4 || contentStart + n > limit) throw new Error(`DER 长度字段非法（偏移 ${off}）`);
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + u8[contentStart + i];
    contentStart += n;
  }
  const end = contentStart + len;
  if (end > limit) throw new Error(`DER 内容越界（偏移 ${off}）`);
  const value = u8.subarray(contentStart, end);
  const raw = u8.subarray(off, end);
  const node = { tag, constructed, start: off, end, raw, value, children: null };
  if (constructed) {
    const children = [];
    let q = contentStart;
    while (q < end) {
      const c = parseTlv(u8, q, depth + 1, end);
      children.push(c);
      q = c.end;
    }
    node.children = children;
  }
  return node;
}

function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

function bytesToBigIntSigned(bytes) {
  if (!bytes || !bytes.length) return 0n;
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  if (bytes[0] & 0x80) v -= 1n << BigInt(bytes.length * 8);
  return v;
}

function bytesToBigIntUnsigned(bytes) {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}

function decodeCertInputs(input, rawBytes = null) {
  if (rawBytes != null) {
    const u8 = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (u8.length > 0 && u8[0] === 0x30) {
      return [{ label: "DER #1", der: u8 }];
    }
    if (u8.length > 0 && !String(input || "").trim()) {
      input = tdUtf8.decode(u8);
    }
  }
  if (input instanceof Uint8Array) {
    if (input[0] === 0x30) return [{ label: "DER #1", der: input }];
    input = tdUtf8.decode(input);
  }
  const src = String(input == null ? "" : input).trim();
  if (!src) throw new Error("证书输入为空（支持 X.509 PEM、DER Hex、Base64 或二进制上传）");

  const pemRe = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
  const certs = [];
  let m;
  while ((m = pemRe.exec(src)) !== null) {
    const lbl = m[1].trim();
    if (!["CERTIFICATE", "TRUSTED CERTIFICATE", "X509 CERTIFICATE"].includes(lbl)) {
      throw new Error(`PEM 块类型为 ${lbl}，不是 X.509 CERTIFICATE`);
    }
    certs.push({ label: `PEM #${certs.length + 1}`, der: b64ToBytes(m[2]) });
  }
  if (certs.length) return certs;
  if (src.includes("-----BEGIN")) throw new Error("PEM 证书格式不完整");

  const hexClean = src.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length >= 4 && hexClean.length % 2 === 0 && /^30/i.test(hexClean)) {
    return [{ label: "DER Hex #1", der: hexToBytes(hexClean) }];
  }
  try {
    const b = b64ToBytes(src);
    if (b.length && b[0] === 0x30) return [{ label: "Base64 DER #1", der: b }];
  } catch { /* fall through */ }
  throw new Error("无法将输入识别为 X.509 证书（支持 PEM / Base64 DER / Hex DER）");
}

function parseTimePermissive(node) {
  const raw = tdAscii.decode(node.value);
  if (node.tag === 0x17) {
    const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})$/.exec(raw);
    if (!m) return { valid: false, raw, kind: "UTCTime", error: `UTCTime 非法：${raw}` };
    const yy = +m[1];
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    let ms = Date.UTC(year, +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    if (m[7] !== "Z") {
      const om = ((+m[7].slice(1, 3)) * 60 + (+m[7].slice(3, 5))) * 60000;
      ms += m[7][0] === "+" ? -om : om;
    }
    return { valid: true, raw, kind: "UTCTime", year, ms, iso: new Date(ms).toISOString(), rfcYearWarn: year >= 2050 };
  }
  if (node.tag === 0x18) {
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?(Z|[+-]\d{4})$/.exec(raw);
    if (!m) return { valid: false, raw, kind: "GeneralizedTime", error: `GeneralizedTime 非法：${raw}` };
    const year = +m[1];
    let ms = Date.UTC(year, +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    if (m[8] !== "Z") {
      const om = ((+m[8].slice(1, 3)) * 60 + (+m[8].slice(3, 5))) * 60000;
      ms += m[8][0] === "+" ? -om : om;
    }
    return { valid: true, raw, kind: "GeneralizedTime", year, ms, iso: new Date(ms).toISOString(), rfcYearWarn: year <= 2049 };
  }
  return { valid: false, raw, kind: `tag(0x${node.tag.toString(16)})`, error: "有效期节点不是 UTCTime/GeneralizedTime" };
}

function parseNameText(node) {
  if (!node || node.tag !== 0x30 || !node.children) return "";
  const rdns = [];
  for (const s of node.children) {
    if (s.tag !== 0x31 || !s.children) continue;
    const parts = [];
    for (const atv of s.children) {
      if (atv.tag !== 0x30 || !atv.children || atv.children.length < 2) continue;
      const k = DN_LABELS[oidString(atv.children[0].value)] || oidString(atv.children[0].value);
      const vNode = atv.children[1];
      let v;
      if (vNode.tag === 0x1e) {
        v = "";
        for (let i = 0; i + 1 < vNode.value.length; i += 2) v += String.fromCharCode((vNode.value[i] << 8) | vNode.value[i + 1]);
      } else {
        v = tdUtf8.decode(vNode.value);
      }
      parts.push(`${k}=${v}`);
    }
    if (parts.length) rdns.push(parts.join("+"));
  }
  return rdns.join(", ");
}

function inspectSpki(node) {
  if (!node || node.tag !== 0x30 || !node.children || node.children.length !== 2) {
    return { kind: "malformed", error: "SPKI 结构非法" };
  }
  const algNode = node.children[0];
  const bit = node.children[1];
  const algOid = algNode.children?.[0]?.tag === 0x06 ? oidString(algNode.children[0].value) : null;
  const paramNode = algNode.children?.[1] || null;
  if (!bit || bit.tag !== 0x03 || !bit.value.length || bit.value[0] !== 0) {
    return { kind: "malformed", algOid, error: "SPKI subjectPublicKey BIT STRING 非法" };
  }
  const keyBytes = bit.value.subarray(1);

  if (algOid === OID.RSA) {
    try {
      const seq = parseTlv(keyBytes, 0, 0, keyBytes.length);
      const n = bytesToBigIntUnsigned(seq.children[0].value);
      const e = bytesToBigIntUnsigned(seq.children[1].value);
      const bits = n > 0n ? n.toString(2).length : 0;
      const warnings = rsaKeyWarnings(n, e);
      return { kind: "rsa", bits, n, e, rsaWarnings: warnings, spkiRaw: node.raw };
    } catch (err) {
      return { kind: "rsa", error: `RSA 公钥解析失败：${err.message}`, spkiRaw: node.raw };
    }
  }

  if (algOid === OID.EC) {
    const curveOid = paramNode?.tag === 0x06 ? oidString(paramNode.value) : null;
    if (curveOid === OID.SM2_CURVE) {
      let onCurve = false;
      try {
        if (keyBytes.length === 65 && keyBytes[0] === 0x04) {
          const x = bytesToBigIntUnsigned(keyBytes.subarray(1, 33));
          const y = bytesToBigIntUnsigned(keyBytes.subarray(33, 65));
          onCurve = sm2OnCurve(x, y);
        } else if (keyBytes.length === 33 && (keyBytes[0] === 0x02 || keyBytes[0] === 0x03)) {
          const x = bytesToBigIntUnsigned(keyBytes.subarray(1, 33));
          const { p, a, b } = SM2_CURVE;
          const rhs = ((((x * x) % p) * x + a * x + b) % p + p) % p;
          let y = modPow(rhs, (p + 1n) >> 2n, p);
          if ((y & 1n) !== BigInt(keyBytes[0] & 1)) y = p - y;
          onCurve = sm2OnCurve(x, y);
        }
      } catch { onCurve = false; }
      return { kind: "sm2", curveOid, curveName: "sm2p256v1", bits: 256, onCurve, spkiRaw: node.raw };
    }
    const curveMap = {
      [OID.P192]: { name: "P-192 (secp192r1)", bits: 192, obj: null },
      [OID.P224]: { name: "P-224 (secp224r1)", bits: 224, obj: null },
      [OID.P256]: { name: "P-256 (prime256v1)", bits: 256, obj: CURVES.p256 },
      [OID.P384]: { name: "P-384 (secp384r1)", bits: 384, obj: CURVES.p384 },
      [OID.P521]: { name: "P-521 (secp521r1)", bits: 521, obj: CURVES.p521 },
      [OID.SECP256K1]: { name: "secp256k1", bits: 256, obj: CURVES.secp256k1 },
    };
    const info = curveMap[curveOid] || { name: curveOid || "unknown", bits: 0, obj: null };
    let onCurve = true;
    if (info.obj) {
      try {
        onCurve = !!parsePoint(bytesToHex(keyBytes), info.obj, "EC SPKI");
      } catch {
        onCurve = false;
      }
    }
    return { kind: "ec", curveOid, curveName: info.name, bits: info.bits, onCurve, spkiRaw: node.raw };
  }

  if (algOid === OID.ED25519 || algOid === OID.ED448) {
    const bits = algOid === OID.ED25519 ? 256 : 448;
    const expectLen = algOid === OID.ED25519 ? 32 : 57;
    return {
      kind: algOid === OID.ED25519 ? "ed25519" : "ed448",
      bits,
      validLen: keyBytes.length === expectLen && !paramNode,
      spkiRaw: node.raw,
    };
  }

  return { kind: "other", algOid, spkiRaw: node.raw };
}

function parseSanExt(valueDer) {
  const seq = parseTlv(valueDer, 0, 0, valueDer.length);
  const items = [];
  for (const gn of seq.children || []) {
    const t = gn.tag & 0x1f;
    if (t === 1) items.push(`email:${tdAscii.decode(gn.value)}`);
    else if (t === 2) items.push(`DNS:${tdAscii.decode(gn.value)}`);
    else if (t === 6) items.push(`URI:${tdAscii.decode(gn.value)}`);
    else if (t === 7) {
      if (gn.value.length === 4) items.push(`IP:${Array.from(gn.value).join(".")}`);
      else items.push(`IP:${bytesToHex(gn.value)}`);
    } else items.push(`tag[${t}]:${bytesToHex(gn.value)}`);
  }
  return items;
}

function parseCrldpExt(valueDer) {
  const seq = parseTlv(valueDer, 0, 0, valueDer.length);
  const urls = [];
  for (const dp of seq.children || []) {
    for (const f of dp.children || []) {
      if (f.tag === 0xa0 && f.children) {
        for (const fn of f.children) {
          if (fn.tag === 0xa0 && fn.children) {
            for (const gn of fn.children) {
              if ((gn.tag & 0x1f) === 6) urls.push(tdAscii.decode(gn.value));
            }
          }
        }
      }
    }
  }
  return { count: (seq.children || []).length, urls };
}

function parseAiaExt(valueDer) {
  const seq = parseTlv(valueDer, 0, 0, valueDer.length);
  const entries = [];
  for (const ad of seq.children || []) {
    if (ad.tag !== 0x30 || !ad.children || ad.children.length < 2) continue;
    const methodOid = oidString(ad.children[0].value);
    const method = methodOid === OID.AD_OCSP ? "OCSP" : methodOid === OID.AD_CA_ISSUERS ? "caIssuers" : methodOid;
    const loc = ad.children[1];
    const val = (loc.tag & 0x1f) === 6 ? tdAscii.decode(loc.value) : `tag[${loc.tag & 0x1f}]:${bytesToHex(loc.value)}`;
    entries.push({ method, location: val });
  }
  return entries;
}

function parseEkuExt(valueDer) {
  const seq = parseTlv(valueDer, 0, 0, valueDer.length);
  return (seq.children || []).filter((n) => n.tag === 0x06).map((n) => oidString(n.value));
}

function parseKeyUsageBits(valueDer) {
  const bit = parseTlv(valueDer, 0, 0, valueDer.length);
  if (bit.tag !== 0x03 || !bit.value.length) return { valid: false, names: [] };
  const data = bit.value.subarray(1);
  const names = [];
  const table = [
    [0, "digitalSignature"], [1, "nonRepudiation"], [2, "keyEncipherment"],
    [3, "dataEncipherment"], [4, "keyAgreement"], [5, "keyCertSign"],
    [6, "cRLSign"], [7, "encipherOnly"], [8, "decipherOnly"],
  ];
  for (const [i, name] of table) {
    const b = i >> 3;
    if (b < data.length && ((data[b] >> (7 - (i & 7))) & 1) === 1) names.push(name);
  }
  return { valid: true, names };
}

function parseAtTimestamp(at) {
  if (at == null || String(at).trim() === "") return Date.now();
  const s = String(at).trim();
  if (/^\d+$/.test(s)) return Number(s) * 1000;
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) throw new Error(`验证时刻参数非法：${s}`);
  return ms;
}

// ============================================================
// 主合规检查函数
// ============================================================

/**
 * 按 RFC 5280 与 GM/T 0015-2021 核查单张 X.509 证书（或证书链首张目标证书）的合规性。
 *
 * @param {Uint8Array|string} certInput
 * @param {object} [opts]
 * @returns {Promise<object>}
 */
export async function checkCertCompliance(certInput, opts = {}) {
  const certs = decodeCertInputs(certInput, opts.rawBytes);
  const target = certs[0];
  const root = parseTlv(target.der, 0, 0, target.der.length);
  if (root.end !== target.der.length || root.tag !== 0x30 || !root.children || root.children.length !== 3) {
    throw new Error("X.509 证书顶层 ASN.1 SEQUENCE 结构非法");
  }
  const [tbs, outerSigAlgNode, sigValNode] = root.children;
  if (tbs.tag !== 0x30 || !tbs.children || tbs.children.length < 6 || sigValNode.tag !== 0x03) {
    throw new Error("X.509 tbsCertificate 或 signatureValue 结构非法");
  }

  let idx = 0;
  let version = 1;
  let explicitV1 = false;
  if (tbs.children[0].tag === 0xa0) {
    const vInt = tbs.children[0].children?.[0];
    const vRaw = vInt ? Number(bytesToBigIntSigned(vInt.value)) : -1;
    if (vRaw === 0) explicitV1 = true;
    version = vRaw + 1;
    idx = 1;
  }

  const serialNode = tbs.children[idx];
  const tbsSigAlgNode = tbs.children[idx + 1];
  const issuerNode = tbs.children[idx + 2];
  const validityNode = tbs.children[idx + 3];
  const subjectNode = tbs.children[idx + 4];
  const spkiNode = tbs.children[idx + 5];
  const extExplicit = tbs.children.slice(idx + 6).find((n) => n.tag === 0xa3) || null;

  const serialVal = bytesToBigIntSigned(serialNode.value);
  const serialLen = serialNode.value.length;
  const serialHex = bytesToHex(serialNode.value);
  const issuerStr = parseNameText(issuerNode);
  const subjectStr = parseNameText(subjectNode);
  const selfIssued = bytesEqual(issuerNode.raw, subjectNode.raw);

  const tbsAlgOid = tbsSigAlgNode.children?.[0]?.tag === 0x06 ? oidString(tbsSigAlgNode.children[0].value) : "";
  const outerAlgOid = outerSigAlgNode.children?.[0]?.tag === 0x06 ? oidString(outerSigAlgNode.children[0].value) : "";
  const algRawMatch = bytesEqual(tbsSigAlgNode.raw, outerSigAlgNode.raw);

  const notBefore = parseTimePermissive(validityNode.children[0]);
  const notAfter = parseTimePermissive(validityNode.children[1]);
  const spki = inspectSpki(spkiNode);

  // 扩展提取
  const extNodes = extExplicit?.children?.[0]?.tag === 0x30 ? (extExplicit.children[0].children || []) : [];
  const exts = [];
  const dupExts = [];
  const seenExts = new Set();
  let bc = { present: false, critical: false, ca: false, pathLen: null };
  let ku = { present: false, critical: false, names: [] };
  let skiHex = null;
  let aki = { present: false, keyId: null };
  let san = [];
  let crldp = { present: false, count: 0, urls: [] };
  let aia = [];
  let eku = [];

  for (const en of extNodes) {
    if (en.tag !== 0x30 || !en.children || en.children.length < 2 || en.children[0].tag !== 0x06) continue;
    const oid = oidString(en.children[0].value);
    if (seenExts.has(oid)) dupExts.push(oid);
    seenExts.add(oid);
    let ei = 1;
    let critical = false;
    if (en.children[ei]?.tag === 0x01) {
      critical = en.children[ei].value[0] !== 0;
      ei++;
    }
    const oct = en.children[ei];
    if (!oct || oct.tag !== 0x04) continue;
    exts.push({ oid, critical });
    try {
      if (oid === OID.BC) {
        const seq = parseTlv(oct.value, 0, 0, oct.value.length);
        const kids = seq.children || [];
        let ca = false, pathLen = null, k = 0;
        if (kids[k]?.tag === 0x01) { ca = kids[k].value[0] !== 0; k++; }
        if (kids[k]?.tag === 0x02) pathLen = Number(bytesToBigIntSigned(kids[k].value));
        bc = { present: true, critical, ca, pathLen };
      } else if (oid === OID.KU) {
        const parsedKu = parseKeyUsageBits(oct.value);
        ku = { present: true, critical, ...parsedKu };
      } else if (oid === OID.SKI) {
        const o = parseTlv(oct.value, 0, 0, oct.value.length);
        skiHex = bytesToHex(o.value);
      } else if (oid === OID.AKI) {
        const seq = parseTlv(oct.value, 0, 0, oct.value.length);
        const k0 = (seq.children || []).find((c) => c.tag === 0x80);
        aki = { present: true, critical, keyId: k0 ? bytesToHex(k0.value) : null };
      } else if (oid === OID.SAN) {
        san = parseSanExt(oct.value);
      } else if (oid === OID.CRLDP) {
        crldp = { present: true, ...parseCrldpExt(oct.value) };
      } else if (oid === OID.AIA) {
        aia = parseAiaExt(oct.value);
      } else if (oid === OID.EKU) {
        eku = parseEkuExt(oct.value);
      }
    } catch { /* keep check robust */ }
  }

  const profile = opts.profile || "auto";
  const isGmProfile = profile === "gmt0015" || (profile === "auto" && (spki.kind === "sm2" || tbsAlgOid === "1.2.156.10197.1.501"));
  const checks = [];
  const pushRule = (id, standard, title, status, detail) => {
    checks.push({ id, standard, title, status, detail });
  };

  // 1. X.509 版本
  if (version === 3 && !explicitV1) {
    pushRule("x509_version", "RFC 5280 §4.1.2.1 / GM/T 0015", "X.509 版本号", "PASS", "v3 (version=2)");
  } else {
    pushRule("x509_version", "RFC 5280 §4.1.2.1 / GM/T 0015", "X.509 版本号", "FAIL",
      `当前为 v${version}${explicitV1 ? "（RFC 5280 禁止显式编码 v1）" : "，无法合规承载 v3 扩展，现代 PKI/GM/T 0015 要求 v3"}`);
  }

  // 2. 序列号（正数且 <= 20 字节）
  if (serialVal > 0n && serialLen <= 20) {
    pushRule("serial_number", "RFC 5280 §4.1.2.2", "证书序列号（正数且 ≤ 20B）", "PASS", `正整数 (${serialLen} 字节, 0x${serialHex})`);
  } else {
    const why = serialVal <= 0n ? `非正数 (${serialVal})` : `DER 长度 ${serialLen} 字节 > 20 字节上限`;
    pushRule("serial_number", "RFC 5280 §4.1.2.2", "证书序列号（正数且 ≤ 20B）", "FAIL", why);
  }

  // 3. 签名算法
  const sigInfo = SIG_ALG_TABLE[tbsAlgOid];
  if (!algRawMatch) {
    pushRule("signature_algorithm", "RFC 5280 §4.1.1.2 / GM/T 0015", "签名算法与一致性", "FAIL",
      `tbsCertificate.signature (${tbsAlgOid}) 与 outer signatureAlgorithm (${outerAlgOid}) 不一致`);
  } else if (!sigInfo) {
    pushRule("signature_algorithm", "RFC 5280 / GM/T 0015", "签名算法与一致性", "WARN", `未收录签名算法 OID ${tbsAlgOid}`);
  } else if (sigInfo.status !== "PASS") {
    pushRule("signature_algorithm", "RFC 5280 / GM/T 0015", "签名算法与一致性", sigInfo.status,
      `${sigInfo.name} (${tbsAlgOid})：${sigInfo.reason}`);
  } else {
    pushRule("signature_algorithm", "RFC 5280 / GM/T 0015", "签名算法与一致性", "PASS",
      `${sigInfo.name} (${tbsAlgOid})${sigInfo.isGm ? " [GM/T 0015 合规]" : ""}`);
  }

  // 4. 公钥类型与强度
  if (spki.kind === "malformed" || spki.error) {
    pushRule("key_strength", "RFC 5280 / GM/T 0015", "公钥类型与密码强度", "FAIL", spki.error || "SPKI 畸形");
  } else if (spki.kind === "rsa") {
    if (spki.bits < 2048) {
      pushRule("key_strength", "RFC 5280 / NIST SP 800-57", "公钥类型与密码强度", "FAIL",
        `RSA-${spki.bits} 模数过短（要求 ≥ 2048 位，e=${spki.e}）`);
    } else if (spki.rsaWarnings.length) {
      const severe = spki.e < 3n || (spki.e & 1n) === 0n;
      pushRule("key_strength", "RFC 8017 / RFC 5280", "公钥类型与密码强度", severe ? "FAIL" : "WARN",
        `RSA-${spki.bits} (e=${spki.e})：${spki.rsaWarnings.join("；")}`);
    } else {
      pushRule("key_strength", "RFC 5280 / NIST SP 800-57", "公钥类型与密码强度", "PASS", `RSA-${spki.bits} (e=${spki.e})`);
    }
  } else if (spki.kind === "sm2") {
    pushRule("key_strength", "GM/T 0015-2021", "公钥类型与密码强度", spki.onCurve ? "PASS" : "FAIL",
      spki.onCurve ? "SM2 (sm2p256v1, 256-bit) 点校验通过" : "SM2 公钥点不在 sm2p256v1 曲线上");
  } else if (spki.kind === "ec") {
    if (!spki.onCurve) {
      pushRule("key_strength", "RFC 5480 / SEC 1", "公钥类型与密码强度", "FAIL", `ECDSA ${spki.curveName} 公钥点不在曲线上`);
    } else if (spki.bits < 256) {
      pushRule("key_strength", "RFC 5480 / NIST SP 800-57", "公钥类型与密码强度", "FAIL", `EC 曲线 ${spki.curveName} 位长 ${spki.bits} < 256 位`);
    } else if (spki.curveOid === OID.SECP256K1) {
      pushRule("key_strength", "RFC 5480 / PKIX", "公钥类型与密码强度", "WARN", `secp256k1 (256-bit) 非 WebPKI/RFC 5480 标准曲线`);
    } else {
      pushRule("key_strength", "RFC 5480", "公钥类型与密码强度", "PASS", `ECDSA ${spki.curveName} (${spki.bits}-bit)`);
    }
  } else if (spki.kind === "ed25519" || spki.kind === "ed448") {
    pushRule("key_strength", "RFC 8410", "公钥类型与密码强度", spki.validLen ? "PASS" : "FAIL",
      spki.validLen ? `${spki.kind.toUpperCase()} (${spki.bits}-bit)` : `${spki.kind.toUpperCase()} SPKI 编码长度或参数非法`);
  } else {
    pushRule("key_strength", "RFC 5280", "公钥类型与密码强度", "WARN", `未知公钥算法 OID ${spki.algOid}`);
  }

  // 5. 有效期与时间检查
  const atMs = parseAtTimestamp(opts.at);
  if (!notBefore.valid || !notAfter.valid) {
    pushRule("validity_window", "RFC 5280 §4.1.2.5", "有效期与参考时刻检查", "FAIL",
      notBefore.error || notAfter.error || "有效期解析失败");
  } else if (notAfter.ms < notBefore.ms) {
    pushRule("validity_window", "RFC 5280 §4.1.2.5", "有效期与参考时刻检查", "FAIL",
      `notAfter (${notAfter.iso}) 早于 notBefore (${notBefore.iso})`);
  } else if (atMs < notBefore.ms) {
    pushRule("validity_window", "RFC 5280 §4.1.2.5", "有效期与参考时刻检查", "FAIL",
      `参考时刻 ${new Date(atMs).toISOString()} 早于 notBefore (${notBefore.iso})`);
  } else if (atMs > notAfter.ms) {
    pushRule("validity_window", "RFC 5280 §4.1.2.5", "有效期与参考时刻检查", "FAIL",
      `证书已在 ${notAfter.iso} 过期（参考时刻 ${new Date(atMs).toISOString()}）`);
  } else if (notBefore.rfcYearWarn || notAfter.rfcYearWarn) {
    pushRule("validity_window", "RFC 5280 §4.1.2.5", "有效期与参考时刻检查", "WARN",
      `有效期内 (${notBefore.iso} ~ ${notAfter.iso})，但时间编码与 2049/2050 切分点约定不符`);
  } else {
    pushRule("validity_window", "RFC 5280 §4.1.2.5", "有效期与参考时刻检查", "PASS",
      `在有效期内 (${notBefore.iso} ~ ${notAfter.iso})`);
  }

  // 6. BasicConstraints & KeyUsage 一致性
  const isCaRole = bc.ca || profile === "rfc5280_ca";
  const hasCertSign = ku.present && ku.names.includes("keyCertSign");
  const hasDigSig = ku.present && ku.names.includes("digitalSignature");
  const hasKeyEnc = ku.present && ku.names.includes("keyEncipherment");
  if (dupExts.length) {
    pushRule("bc_key_usage", "RFC 5280 §4.2", "BasicConstraints 与 KeyUsage 一致性", "FAIL",
      `存在重复扩展 OID（RFC 5280 §4.2 禁止）：${dupExts.join(", ")}`);
  } else if (isCaRole) {
    if (!bc.present || !bc.ca) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.9", "BasicConstraints 与 KeyUsage 一致性", "FAIL",
        "CA 角色缺少 BasicConstraints CA=TRUE");
    } else if (!bc.critical) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.9", "BasicConstraints 与 KeyUsage 一致性", "FAIL",
        "CA 证书的 BasicConstraints MUST 标记为 critical");
    } else if (ku.present && !hasCertSign) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3 / §4.2.1.9", "BasicConstraints 与 KeyUsage 一致性", "FAIL",
        `BasicConstraints CA=TRUE，但 KeyUsage=[${ku.names.join(", ")}] 缺少 keyCertSign`);
    } else if (!ku.present) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3 / GM/T 0015", "BasicConstraints 与 KeyUsage 一致性", "WARN",
        "BasicConstraints CA=TRUE，建议显式携带 critical KeyUsage(keyCertSign, cRLSign)");
    } else if (!ku.critical) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3", "BasicConstraints 与 KeyUsage 一致性", "WARN",
        `CA KeyUsage=[${ku.names.join(", ")}] 未标记 critical`);
    } else {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3 / §4.2.1.9", "BasicConstraints 与 KeyUsage 一致性", "PASS",
        `CA=TRUE(critical${bc.pathLen != null ? `, pathLen=${bc.pathLen}` : ""})，KeyUsage=[${ku.names.join(", ")}]`);
    }
  } else {
    if (hasCertSign) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3 / §4.2.1.9", "BasicConstraints 与 KeyUsage 一致性", "FAIL",
        "非 CA 证书不得设置 KeyUsage.keyCertSign");
    } else if (!ku.present) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3 / GM/T 0015", "BasicConstraints 与 KeyUsage 一致性", "WARN",
        "叶子证书缺少 KeyUsage 扩展（RFC 5280 / GM/T 0015 建议显式声明）");
    } else if (!hasDigSig && !hasKeyEnc && !ku.names.includes("keyAgreement") && !ku.names.includes("nonRepudiation")) {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3", "BasicConstraints 与 KeyUsage 一致性", "WARN",
        `叶子证书 KeyUsage=[${ku.names.join(", ")}] 不含 digitalSignature / keyEncipherment`);
    } else {
      pushRule("bc_key_usage", "RFC 5280 §4.2.1.3 / §4.2.1.9", "BasicConstraints 与 KeyUsage 一致性", "PASS",
        `CA=${bc.present ? String(bc.ca) : "(absent)"}，KeyUsage=[${ku.names.join(", ")}]${ku.critical ? "(critical)" : ""}`);
    }
  }

  // 7. SKI / AKI 检查
  if (bc.ca && !skiHex) {
    pushRule("ski_aki", "RFC 5280 §4.2.1.2 / GM/T 0015", "SKI / AKI 密钥标识符", "FAIL", "CA 证书缺少 SubjectKeyIdentifier (2.5.29.14)");
  } else if (selfIssued && skiHex && aki.keyId && skiHex !== aki.keyId) {
    pushRule("ski_aki", "RFC 5280 §4.2.1.1 / §4.2.1.2", "SKI / AKI 密钥标识符", "FAIL",
      `自签发证书的 SKI (${skiHex}) 与 AKI (${aki.keyId}) 不一致`);
  } else if (!selfIssued && (!skiHex || !aki.present)) {
    const miss = [!skiHex ? "SKI" : null, !aki.present ? "AKI" : null].filter(Boolean).join("/");
    pushRule("ski_aki", "RFC 5280 §4.2.1.1 / §4.2.1.2", "SKI / AKI 密钥标识符", "WARN",
      `非自签证书缺少 ${miss}（RFC 5280 / GM/T 0015 推荐包含）`);
  } else {
    pushRule("ski_aki", "RFC 5280 §4.2.1.1 / §4.2.1.2", "SKI / AKI 密钥标识符", "PASS",
      `SKI=${skiHex || "(无，允许)"} | AKI=${aki.keyId || (aki.present ? "(仅issuer/serial)" : selfIssued ? "(自签可省)" : "(无)")}`);
  }

  // 8. SAN / CRLDP / AIA
  const needSan = profile === "rfc5280_server" || (!bc.ca && eku.includes(OID.EKU_SERVER_AUTH));
  const missingRev = !selfIssued && (!crldp.present || aia.length === 0);
  if (needSan && san.length === 0) {
    pushRule("san_crldp_aia", "RFC 5280 §4.2.1.6", "SAN / CRLDP / AIA 扩展", "FAIL",
      "TLS 服务器/含 serverAuth EKU 的叶子证书缺少 SubjectAltName (2.5.29.17)");
  } else if (opts.requireRevocationInfo && missingRev) {
    const miss = [!crldp.present ? "CRLDP" : null, aia.length === 0 ? "AIA" : null].filter(Boolean).join("/");
    pushRule("san_crldp_aia", "RFC 5280 §4.2.1.13 / §4.2.2.1", "SAN / CRLDP / AIA 扩展", "FAIL",
      `严格模式下非自签证书缺少 ${miss}`);
  } else if (!bc.ca && (san.length === 0 || missingRev)) {
    const warns = [];
    if (san.length === 0) warns.push("缺少 SAN");
    if (!selfIssued && !crldp.present) warns.push("缺少 CRLDP");
    if (!selfIssued && aia.length === 0) warns.push("缺少 AIA");
    pushRule("san_crldp_aia", "RFC 5280 §4.2.1 / GM/T 0015", "SAN / CRLDP / AIA 扩展", "WARN",
      `叶子证书${warns.join("、")}（SAN=${san.length}，CRLDP=${crldp.urls.length}，AIA=${aia.length}）`);
  } else {
    pushRule("san_crldp_aia", "RFC 5280 §4.2.1 / GM/T 0015", "SAN / CRLDP / AIA 扩展", "PASS",
      `SAN=${san.length ? san.join(", ") : "(无)"}；CRLDP=${crldp.urls.join(", ") || "(无)"}；AIA=${aia.map((a) => `${a.method}:${a.location}`).join(", ") || "(无)"}`);
  }

  // 9. 链验证 / 自签名验签（复用 x509Verify.js）
  let chainResult = null;
  const extraChain = opts.issuerChain && String(opts.issuerChain).trim()
    ? String(opts.issuerChain).trim()
    : "";
  const shouldVerifyChain = Boolean(extraChain) || certs.length > 1 || selfIssued;
  if (shouldVerifyChain) {
    try {
      const targetPemOrDer = certs.length === 1 && !extraChain ? target.der : null;
      if (certs.length === 1 && !extraChain && selfIssued) {
        const parsedList = loadCertificates(target.der, "自检证书");
        await verifyCertSignature(parsedList[0], parsedList[0], { sm2Id: "auto" });
        chainResult = { ok: true, mode: "self-signature" };
        pushRule("chain_verification", "RFC 5280 §6.1 / x509Verify", "签名 / 证书链验证", "PASS",
          "自签发证书密码学签名校验通过");
      } else {
        let bundleInput = targetPemOrDer;
        if (!bundleInput) {
          const allPem = [
            ...certs.map((c) => `-----BEGIN CERTIFICATE-----\n${btoa(String.fromCharCode(...c.der)).replace(/(.{64})/g, "$1\n")}\n-----END CERTIFICATE-----`),
          ];
          if (extraChain) allPem.push(extraChain);
          bundleInput = allPem.join("\n");
        }
        const vr = await verifyX509(bundleInput, { at: opts.at || "", sm2Id: "auto", leaf: 1 });
        chainResult = { ok: vr.verdict === "PASS", verdict: vr.verdict, trust: vr.trust, chainLen: vr.chain?.length || 0, mode: "chain" };
        pushRule("chain_verification", "RFC 5280 §6.1 / x509Verify", "签名 / 证书链验证", vr.verdict === "PASS" ? "PASS" : "FAIL",
          vr.verdict === "PASS" ? `证书链验签通过（共 ${vr.chain.length} 级）` : (vr.errors?.map((e) => e.message).join("；") || "证书链验签未通过"));
      }
    } catch (err) {
      chainResult = { ok: false, error: err.message };
      pushRule("chain_verification", "RFC 5280 §6.1 / x509Verify", "签名 / 证书链验证", "FAIL", err.message);
    }
  } else {
    pushRule("chain_verification", "RFC 5280 §6.1", "签名 / 证书链验证", "WARN",
      "仅输入单张非自签叶子证书且未提供 issuerChain，已跳过上级链签名核验");
  }

  const summaryCounts = {
    pass: checks.filter((c) => c.status === "PASS").length,
    warn: checks.filter((c) => c.status === "WARN").length,
    fail: checks.filter((c) => c.status === "FAIL").length,
  };
  const overall = summaryCounts.fail > 0 ? "FAIL" : summaryCounts.warn > 0 ? "WARN" : "PASS";

  return {
    overall,
    compliant: summaryCounts.fail === 0,
    profileUsed: isGmProfile ? "GM/T 0015-2021 + RFC 5280" : `RFC 5280 (${profile})`,
    certificate: {
      version,
      serialHex,
      issuer: issuerStr,
      subject: subjectStr,
      selfIssued,
      sigAlgOid: tbsAlgOid,
      sigAlgName: sigInfo?.name || tbsAlgOid,
      keyKind: spki.kind,
      keyBits: spki.bits || null,
      notBefore: notBefore.iso || notBefore.raw,
      notAfter: notAfter.iso || notAfter.raw,
      basicConstraints: bc,
      keyUsage: ku.names,
      eku,
      ski: skiHex,
      aki: aki.keyId,
      san,
      crldp: crldp.urls,
      aia,
    },
    counts: summaryCounts,
    checks,
    chainResult,
  };
}

function formatComplianceReport(res) {
  const L = [];
  const c = res.certificate;
  L.push(`X.509 证书合规性核查（${res.profileUsed}）`);
  L.push(`总体结论  : ${res.overall}（PASS=${res.counts.pass}, WARN=${res.counts.warn}, FAIL=${res.counts.fail}）`);
  L.push(`主体 DN   : ${c.subject || "(空)"}`);
  L.push(`签发者 DN : ${c.issuer || "(空)"}${c.selfIssued ? " [自签发]" : ""}`);
  L.push(`版本/序列号: v${c.version} | 0x${c.serialHex}`);
  L.push(`签名/公钥 : ${c.sigAlgName} | ${c.keyKind.toUpperCase()}${c.keyBits ? ` (${c.keyBits} bit)` : ""}`);
  L.push(`有效期    : ${c.notBefore} ~ ${c.notAfter}`);
  L.push("");
  L.push("── 核查清单 ──");
  for (const r of res.checks) {
    const mark = r.status === "PASS" ? "[PASS]" : r.status === "WARN" ? "[WARN]" : "[FAIL]";
    L.push(`${mark} ${r.title} (${r.standard})`);
    L.push(`       ${r.detail}`);
  }
  return L.join("\n");
}

register({
  id: "certComplianceCheck",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:cryptography", "purpose:analysis", "data:text"],
  cat: "asym",
  acceptsBytes: true,
  name: "X.509 证书合规检查（RFC 5280 / GM/T 0015）",
  desc: "依据 RFC 5280 与 GM/T 0015-2021 对 X.509 证书执行结构化合规审计（PASS/WARN/FAIL）：X.509 v3 版本、正整数序列号 ≤20B、签名算法（拒绝 MD5/SHA-1，支持 SM2-with-SM3 / SHA-256+ / Ed25519）、密钥强度（RSA≥2048/SM2/ECDSA≥P-256）、有效期窗口、BasicConstraints 与 KeyUsage（含 keyCertSign）一致性、SKI/AKI、SAN/CRLDP/AIA 及可选证书链验签",
  params: [
    {
      key: "profile",
      label: "合规检查基线",
      labelKey: "op.certComplianceCheck.param.profile",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别（RFC 5280 / GM/T 0015）", labelKey: "op.certComplianceCheck.profile.auto" },
        { value: "rfc5280_server", label: "RFC 5280 TLS 服务器叶子证书", labelKey: "op.certComplianceCheck.profile.rfc5280_server" },
        { value: "rfc5280_ca", label: "RFC 5280 CA 证书", labelKey: "op.certComplianceCheck.profile.rfc5280_ca" },
        { value: "gmt0015", label: "GM/T 0015-2021 国密数字证书", labelKey: "op.certComplianceCheck.profile.gmt0015" },
      ],
    },
    {
      key: "at",
      label: "参考检查时刻（ISO 8601 / epoch 秒，留空=当前）",
      labelKey: "op.certComplianceCheck.param.at",
      type: "text",
      default: "",
      placeholder: "2026-06-01T00:00:00Z",
    },
    {
      acceptFile: "text",
      key: "issuerChain",
      label: "签发者 / 信任锚链 PEM（可选，用于链验签）",
      labelKey: "op.certComplianceCheck.param.issuerChain",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
    },
    {
      key: "requireRevocationInfo",
      label: "严格要求非自签证书携带 CRLDP 与 AIA",
      labelKey: "op.certComplianceCheck.param.requireRevocationInfo",
      type: "bool",
      default: false,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.certComplianceCheck.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "合规检查报告", labelKey: "op.certComplianceCheck.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.certComplianceCheck.outputFormat.json" },
      ],
    },
  ],
  run: async (text, p = {}) => {
    const res = await checkCertCompliance(text, {
      rawBytes: p?.rawBytes,
      profile: p?.profile || "auto",
      at: p?.at || "",
      issuerChain: p?.issuerChain || "",
      requireRevocationInfo: !!p?.requireRevocationInfo,
    });
    if (p?.outputFormat === "json") {
      return JSON.stringify(res, (_k, v) => (typeof v === "bigint" ? v.toString() : v instanceof Uint8Array ? bytesToHex(v) : v), 2);
    }
    return formatComplianceReport(res);
  },
});
