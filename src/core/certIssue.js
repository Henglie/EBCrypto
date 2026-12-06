/*
 * certIssue.js — X.509 v3 证书签发、PKCS#10 CSR 生成、PKCS#12/PFX 导出与证书链密钥替换重签。
 *
 * 覆盖能力：
 *   1) certIssue：
 *      - mode="csr"：生成 PKCS#10 证书签名请求 PEM（支持 SM2 / ECDSA P-256/P-384 / RSA-2048 / Ed25519，可选 SAN extensionRequest）
 *      - mode="sign_cert"：签发 X.509 v3 自签 CA 或由 CA 签发的叶子/中间 CA 证书（直填主题或从 CSR 签发，含 PoP 验签），
 *        内置 BasicConstraints / KeyUsage / ExtKeyUsage / SKI / AKI / SAN / CRLDP / AIA 扩展，
 *        可选导出标准 PBES2 + HMAC-SHA256 PKCS#12 (.p12 / .pfx) 附件（可被 OpenSSL pkcs12 与本库 pkcs12Parse 验证）。
 *   2) certReplace：
 *      - mode="replace_pubkey"：替换叶子证书 SubjectPublicKeyInfo 并用自备或新生成 CA 重签；
 *      - mode="resign_single"：保留目标主体/公钥/扩展，仅更换签发者密钥重签单张证书；
 *      - mode="replace_chain"：全链（leaf + intermediate + root）批量换钥并逐级重签；
 *      - 显式控制 skiAkiMode="auto"（重算 SHA-1 SKI/AKI）或 "preserve"（逐字节保留原 SKI/AKI）。
 *
 * 红线约束：
 *   - 全部随机字节（私钥生成、随机正序列号、SM2/ECDSA 签名随机数 k、PFX 盐与 IV）均通过 randSource.randomBytes 获取；
 *   - 私钥、口令与 PFX 均标注 sensitive: true；纯 JS、零 UI/DOM/网络依赖。
 */

import { register } from "./registry.js";
import { randomBytes as randBytes } from "./randSource.js";
import {
  rsaGenerateKey,
  derEncode,
  derDecode,
  derInt,
  derSeq,
  derNull,
  derOid,
  derOctetString,
  derBitString,
  bigintToDerBytes,
  derBytesToBigint,
  derToPem,
  buildPkcs1PrivateDer,
  buildPkcs8PrivateDer,
  buildSpkiPublicDer,
} from "./rsagen.js";
import { modPow, modPowCrt } from "./primeGen.js";
import { CURVES, ecdsaSignRaw, ecdsaVerifyRaw, sigToDer, derToSig, parsePoint, hashToE } from "./ecdsa.js";
import { ecMul, ecToAffine } from "./ecdsaReuseK.js";
import { CURVE as SM2_CURVE, sm2Sign, sm2Verify, ptMul, ptAffine, onCurve as sm2OnCurve } from "./sm2.js";
import { publicKey as ed25519PublicKey, sign as ed25519Sign, verify as ed25519Verify } from "./ed25519.js";
import { sm3Bytes } from "./hashExt.js";
import { sha1Bytes } from "./hash.js";
import { aesEncrypt, padBytes } from "./modern.js";
import { pkcs12PasswordBytes, pkcs12Kdf } from "./pkcs12.js";
import { ensureSmModuleReady } from "./smModuleGate.js";
import { oidString } from "./pemkeys.js";
import { hexToBytes, bytesToHex, b64ToBytes, bytesToB64 } from "./bytesIo.js";

const te = new TextEncoder();
const tdUtf8 = new TextDecoder("utf-8", { fatal: false });
const tdAscii = new TextDecoder("latin1");

export const PKI_OID = Object.freeze({
  RSA: "1.2.840.113549.1.1.1",
  RSA_SHA256: "1.2.840.113549.1.1.11",
  RSA_SHA384: "1.2.840.113549.1.1.12",
  RSA_SHA512: "1.2.840.113549.1.1.13",
  EC_PUB: "1.2.840.10045.2.1",
  ECDSA_SHA256: "1.2.840.10045.4.3.2",
  ECDSA_SHA384: "1.2.840.10045.4.3.3",
  ECDSA_SHA512: "1.2.840.10045.4.3.4",
  ED25519: "1.3.101.112",
  SM2_CURVE: "1.2.156.10197.1.301",
  SM2_SM3: "1.2.156.10197.1.501",
  SM3: "1.2.156.10197.1.401",
  P256: "1.2.840.10045.3.1.7",
  P384: "1.3.132.0.34",
  P521: "1.3.132.0.35",
  SHA256: "2.16.840.1.101.3.4.2.1",
  SHA384: "2.16.840.1.101.3.4.2.2",
  SHA512: "2.16.840.1.101.3.4.2.3",
  EXT_REQ: "1.2.840.113549.1.9.14",
  SKI: "2.5.29.14",
  KU: "2.5.29.15",
  SAN: "2.5.29.17",
  BC: "2.5.29.19",
  CRLDP: "2.5.29.31",
  AKI: "2.5.29.35",
  EKU: "2.5.29.37",
  AIA: "1.3.6.1.5.5.7.1.1",
  AD_OCSP: "1.3.6.1.5.5.7.48.1",
  AD_CA_ISSUERS: "1.3.6.1.5.5.7.48.2",
  // PKCS#12 & PBES2
  PKCS7_DATA: "1.2.840.113549.1.7.1",
  PKCS7_ENC_DATA: "1.2.840.113549.1.7.6",
  PBES2: "1.2.840.113549.1.5.13",
  PBKDF2: "1.2.840.113549.1.5.12",
  HMAC_SHA256: "1.2.840.113549.2.9",
  AES256_CBC: "2.16.840.1.101.3.4.1.42",
  FRIENDLY_NAME: "1.2.840.113549.1.9.20",
  LOCAL_KEY_ID: "1.2.840.113549.1.9.21",
  KEY_BAG: "1.2.840.113549.1.12.10.1.1",
  SHROUDED_KEY_BAG: "1.2.840.113549.1.12.10.1.2",
  CERT_BAG: "1.2.840.113549.1.12.10.1.3",
  X509_CERT_TYPE: "1.2.840.113549.1.9.22.1",
});

const EKU_MAP = Object.freeze({
  serverAuth: [1, 3, 6, 1, 5, 5, 7, 3, 1],
  clientAuth: [1, 3, 6, 1, 5, 5, 7, 3, 2],
  codeSigning: [1, 3, 6, 1, 5, 5, 7, 3, 3],
  emailProtection: [1, 3, 6, 1, 5, 5, 7, 3, 4],
  timeStamping: [1, 3, 6, 1, 5, 5, 7, 3, 8],
  ocspSigning: [1, 3, 6, 1, 5, 5, 7, 3, 9],
});

const DN_ATTR_MAP = Object.freeze({
  CN: [2, 5, 4, 3],
  SN: [2, 5, 4, 4],
  SERIALNUMBER: [2, 5, 4, 5],
  C: [2, 5, 4, 6],
  L: [2, 5, 4, 7],
  ST: [2, 5, 4, 8],
  S: [2, 5, 4, 8],
  STREET: [2, 5, 4, 9],
  O: [2, 5, 4, 10],
  OU: [2, 5, 4, 11],
  TITLE: [2, 5, 4, 12],
  UID: [0, 9, 2342, 19200300, 100, 1, 1],
  DC: [0, 9, 2342, 19200300, 100, 1, 25],
  EMAILADDRESS: [1, 2, 840, 113549, 1, 9, 1],
  EMAIL: [1, 2, 840, 113549, 1, 9, 1],
});

// ============================================================
// 底层 ASN.1 DER 拼装 & 切片工具
// ============================================================

export function oidArcs(oidStr) {
  return String(oidStr).split(".").map((n) => Number(n));
}

export function derLen(len) {
  if (len < 0x80) return Uint8Array.of(len);
  const bytes = [];
  let n = len;
  while (n > 0) { bytes.unshift(n & 0xff); n >>>= 8; }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

export function derTlv(tag, content) {
  const c = content instanceof Uint8Array ? content : new Uint8Array(content || []);
  const l = derLen(c.length);
  const out = new Uint8Array(1 + l.length + c.length);
  out[0] = tag;
  out.set(l, 1);
  out.set(c, 1 + l.length);
  return out;
}

export function concatBytes(...parts) {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

export function derRawSeq(...rawItems) {
  return derTlv(0x30, concatBytes(...rawItems));
}

export function derRawSet(...rawItems) {
  return derTlv(0x31, concatBytes(...rawItems));
}

export function derExplicit(tagNum, innerRaw) {
  return derTlv(0xa0 | (tagNum & 0x1f), innerRaw);
}

export function derImplicit(tagNum, content, constructed = false) {
  return derTlv((constructed ? 0xa0 : 0x80) | (tagNum & 0x1f), content);
}

export function derBool(val) {
  return derTlv(0x01, Uint8Array.of(val ? 0xff : 0x00));
}

export function derOidBytes(arcsOrStr) {
  const arcs = Array.isArray(arcsOrStr) ? arcsOrStr : oidArcs(arcsOrStr);
  return derEncode(derOid(arcs));
}

export function derIntBytes(v) {
  return derEncode(derInt(v));
}

export function derOctetBytes(b) {
  return derTlv(0x04, b);
}

export function derBitBytes(b, unusedBits = 0) {
  return derTlv(0x03, concatBytes(Uint8Array.of(unusedBits), b));
}

export function derNullBytes() {
  return Uint8Array.of(0x05, 0x00);
}

export function derUtf8Bytes(s) {
  return derTlv(0x0c, te.encode(String(s)));
}

export function derPrintableBytes(s) {
  return derTlv(0x13, te.encode(String(s)));
}

export function derIa5Bytes(s) {
  return derTlv(0x16, te.encode(String(s)));
}

export function derBmpBytes(s) {
  const str = String(s);
  const out = new Uint8Array(str.length * 2);
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    out[2 * i] = (c >>> 8) & 0xff;
    out[2 * i + 1] = c & 0xff;
  }
  return derTlv(0x1e, out);
}

export function parseTlvSlice(u8, off = 0, limit = u8.length) {
  if (off + 2 > limit) throw new Error(`DER 在偏移 ${off} 被截断`);
  const tag = u8[off];
  if ((tag & 0x1f) === 0x1f) throw new Error(`不支持多字节 ASN.1 tag 0x${tag.toString(16)}`);
  const constructed = (tag & 0x20) !== 0;
  const firstLen = u8[off + 1];
  let cs = off + 2;
  let len = firstLen;
  if (firstLen === 0x80) throw new Error("不支持不定长 BER 编码");
  if (firstLen & 0x80) {
    const n = firstLen & 0x7f;
    if (n === 0 || n > 4 || cs + n > limit) throw new Error(`DER 长度越界（偏移 ${off}）`);
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + u8[cs + i];
    cs += n;
  }
  const end = cs + len;
  if (end > limit) throw new Error(`DER TLV 越界（偏移 ${off}）`);
  const value = u8.subarray(cs, end);
  const raw = u8.subarray(off, end);
  const node = { tag, constructed, start: off, end, value, raw, children: null };
  if (constructed) {
    const children = [];
    let q = cs;
    while (q < end) {
      const c = parseTlvSlice(u8, q, end);
      children.push(c);
      q = c.end;
    }
    node.children = children;
  }
  return node;
}

export function bigToFixedBytes(v, len) {
  const raw = bigintToDerBytes(v);
  if (raw.length === len) return raw;
  if (raw.length === len + 1 && raw[0] === 0) return raw.subarray(1);
  if (raw.length > len) throw new Error(`标量超长 (${raw.length} > ${len})`);
  const out = new Uint8Array(len);
  out.set(raw, len - raw.length);
  return out;
}

function bytesToBigInt(bytes) {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}

// ============================================================
// DN / SAN / 日期 / 算法编码辅助
// ============================================================

function parseDnPair(keyRaw, valRaw) {
  const key = keyRaw.trim().toUpperCase();
  const arcs = DN_ATTR_MAP[key];
  if (!arcs) {
    if (/^\d+(?:\.\d+)+$/.test(keyRaw.trim())) {
      return derRawSet(derRawSeq(derOidBytes(keyRaw.trim()), derUtf8Bytes(valRaw)));
    }
    throw new Error(`不支持的 DN 属性名：${keyRaw}`);
  }
  const val = valRaw;
  let valNode;
  if (key === "C" && /^[A-Za-z]{2}$/.test(val)) valNode = derPrintableBytes(val);
  else if (key === "EMAIL" || key === "EMAILADDRESS") valNode = derIa5Bytes(val);
  else valNode = derUtf8Bytes(val);
  return derRawSet(derRawSeq(derOidBytes(arcs), valNode));
}

export function encodeDnDer(dnInput) {
  const src = String(dnInput == null ? "" : dnInput).trim() || "/CN=EBCrypto Entity";
  const rdns = [];
  if (src.startsWith("/")) {
    const parts = src.slice(1).split("/").filter(Boolean);
    for (const part of parts) {
      const eq = part.indexOf("=");
      if (eq <= 0) throw new Error(`DN 段非法：${part}`);
      rdns.push(parseDnPair(part.slice(0, eq), part.slice(eq + 1)));
    }
  } else {
    const parts = src.split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      const eq = part.indexOf("=");
      if (eq <= 0) throw new Error(`DN 段非法：${part}`);
      rdns.push(parseDnPair(part.slice(0, eq), part.slice(eq + 1)));
    }
  }
  if (!rdns.length) throw new Error("DN 至少需要一个属性（例如 CN=...）");
  return derRawSeq(...rdns);
}

function encodeAsn1Time(dateMs) {
  const d = new Date(dateMs);
  const pad2 = (n) => String(n).padStart(2, "0");
  const y = d.getUTCFullYear();
  const rest = `${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
  if (y >= 1950 && y <= 2049) {
    return derTlv(0x17, te.encode(`${pad2(y % 100)}${rest}`));
  }
  return derTlv(0x18, te.encode(`${String(y).padStart(4, "0")}${rest}`));
}

function encodeGeneralName(entry) {
  const s = entry.trim();
  const m = /^(DNS|IP|URI|EMAIL|RFC822)\s*:\s*(.+)$/i.exec(s);
  const kind = m ? m[1].toUpperCase() : (/^\d+\.\d+\.\d+\.\d+$/.test(s) ? "IP" : "DNS");
  const val = (m ? m[2] : s).trim();
  if (kind === "DNS") return derImplicit(2, te.encode(val));
  if (kind === "URI") return derImplicit(6, te.encode(val));
  if (kind === "EMAIL" || kind === "RFC822") return derImplicit(1, te.encode(val));
  if (kind === "IP") {
    const octets = val.split(".").map((x) => Number(x));
    if (octets.length !== 4 || octets.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) {
      throw new Error(`SAN IP 地址格式非法：${val}`);
    }
    return derImplicit(7, Uint8Array.from(octets));
  }
  throw new Error(`不支持的 SAN 类型：${entry}`);
}

export function buildGeneralNamesDer(sanInput) {
  if (!sanInput || !String(sanInput).trim()) return null;
  const items = String(sanInput).split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return null;
  return derRawSeq(...items.map(encodeGeneralName));
}

function computeSkiDigest(spkiDer) {
  const seq = parseTlvSlice(spkiDer);
  const bit = seq.children[1];
  return sha1Bytes(bit.value.subarray(1));
}

function extractCertSkiRaw(certDer) {
  const root = parseTlvSlice(certDer);
  const tbs = root.children[0];
  const extWrap = tbs.children.find((c) => c.tag === 0xa3);
  if (!extWrap?.children?.[0]?.children) return null;
  for (const ext of extWrap.children[0].children) {
    if (oidString(ext.children[0].value) === PKI_OID.SKI) {
      const oct = ext.children[ext.children.length - 1];
      const inner = parseTlvSlice(oct.value);
      return inner.value;
    }
  }
  return null;
}

// ============================================================
// 密钥生成 / 解析 / 签名 / 验签（SM2 / ECDSA / RSA / Ed25519）
// ============================================================

function randomScalar(maxInclusive) {
  const buf = new Uint8Array((maxInclusive.toString(2).length + 7) >> 3);
  for (let i = 0; i < 256; i++) {
    buf.set(randBytes(buf.length));
    const v = bytesToBigInt(buf);
    if (v >= 1n && v <= maxInclusive) return v;
  }
  throw new Error("随机标量生成重试超限");
}

function buildEcSpkiDer(curveOid, x, y, coordLen) {
  const algId = derRawSeq(derOidBytes(PKI_OID.EC_PUB), derOidBytes(curveOid));
  const pt = concatBytes(Uint8Array.of(0x04), bigToFixedBytes(x, coordLen), bigToFixedBytes(y, coordLen));
  return derRawSeq(algId, derBitBytes(pt));
}

function buildEcPkcs8Der(curveOid, d, x, y, coordLen) {
  const sec1 = derRawSeq(
    derIntBytes(1n),
    derOctetBytes(bigToFixedBytes(d, coordLen)),
    derExplicit(1, derBitBytes(concatBytes(Uint8Array.of(0x04), bigToFixedBytes(x, coordLen), bigToFixedBytes(y, coordLen)))),
  );
  return derRawSeq(
    derIntBytes(0n),
    derRawSeq(derOidBytes(PKI_OID.EC_PUB), derOidBytes(curveOid)),
    derOctetBytes(sec1),
  );
}

function buildEd25519SpkiDer(pk32) {
  return derRawSeq(derRawSeq(derOidBytes(PKI_OID.ED25519)), derBitBytes(pk32));
}

function buildEd25519Pkcs8Der(sk32) {
  return derRawSeq(
    derIntBytes(0n),
    derRawSeq(derOidBytes(PKI_OID.ED25519)),
    derOctetBytes(derOctetBytes(sk32)),
  );
}

export async function generateKeyPairForAlg(alg = "sm2") {
  const a = String(alg || "sm2").toLowerCase();
  if (a === "sm2") {
    await ensureSmModuleReady();
    const d = randomScalar(SM2_CURVE.n - 2n);
    const [x, y] = ptAffine(ptMul(d, [SM2_CURVE.Gx, SM2_CURVE.Gy]));
    const spkiDer = buildEcSpkiDer(PKI_OID.SM2_CURVE, x, y, 32);
    const pkcs8Der = buildEcPkcs8Der(PKI_OID.SM2_CURVE, d, x, y, 32);
    return { kind: "sm2", algId: "sm2", d, x, y, spkiDer, pkcs8Der, privPem: derToPem("PRIVATE KEY", pkcs8Der), pubPem: derToPem("PUBLIC KEY", spkiDer) };
  }
  if (a === "p256" || a === "p384") {
    const curve = CURVES[a];
    const coordLen = a === "p256" ? 32 : 48;
    const curveOid = a === "p256" ? PKI_OID.P256 : PKI_OID.P384;
    const d = randomScalar(curve.n - 1n);
    const [x, y] = ecToAffine(ecMul(d, curve.Gx, curve.Gy, curve.a, curve.p), curve.p);
    const spkiDer = buildEcSpkiDer(curveOid, x, y, coordLen);
    const pkcs8Der = buildEcPkcs8Der(curveOid, d, x, y, coordLen);
    return { kind: "ec", curveId: a, curveOid, curve, coordLen, algId: a, d, x, y, spkiDer, pkcs8Der, privPem: derToPem("PRIVATE KEY", pkcs8Der), pubPem: derToPem("PUBLIC KEY", spkiDer) };
  }
  if (a === "rsa2048" || a === "rsa") {
    const k = rsaGenerateKey(2048, 65537n);
    const spkiDer = buildSpkiPublicDer({ n: k.n, e: k.e });
    const pkcs8Der = buildPkcs8PrivateDer(k);
    return { kind: "rsa", algId: "rsa2048", ...k, spkiDer, pkcs8Der, privPem: derToPem("PRIVATE KEY", pkcs8Der), pubPem: derToPem("PUBLIC KEY", spkiDer) };
  }
  if (a === "ed25519") {
    const sk = Uint8Array.from(randBytes(32));
    const pk = ed25519PublicKey(sk);
    const spkiDer = buildEd25519SpkiDer(pk);
    const pkcs8Der = buildEd25519Pkcs8Der(sk);
    return { kind: "ed25519", algId: "ed25519", sk, pk, spkiDer, pkcs8Der, privPem: derToPem("PRIVATE KEY", pkcs8Der), pubPem: derToPem("PUBLIC KEY", spkiDer) };
  }
  throw new Error(`不支持的密钥算法：${alg}（支持 sm2 / p256 / p384 / rsa2048 / ed25519）`);
}

function decompressEcPoint(raw, p, a, b) {
  if (raw[0] === 0x04) {
    const cLen = (raw.length - 1) >> 1;
    return [bytesToBigInt(raw.subarray(1, 1 + cLen)), bytesToBigInt(raw.subarray(1 + cLen))];
  }
  const cLen = raw.length - 1;
  const x = bytesToBigInt(raw.subarray(1, 1 + cLen));
  const rhs = ((((x * x) % p) * x + a * x + b) % p + p) % p;
  let y = modPow(rhs, (p + 1n) >> 2n, p);
  if ((y & 1n) !== BigInt(raw[0] & 1)) y = p - y;
  return [x, y];
}

export function parsePrivateKeyPem(pemText) {
  const src = String(pemText || "").trim();
  const m = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(src);
  if (!m) throw new Error("私钥 PEM 格式非法");
  const label = m[1].trim();
  const der = b64ToBytes(m[2]);

  if (label === "RSA PRIVATE KEY") {
    const seq = parseTlvSlice(der);
    const ch = seq.children;
    const k = {
      n: derBytesToBigint(ch[1].value),
      e: derBytesToBigint(ch[2].value),
      d: derBytesToBigint(ch[3].value),
      p: derBytesToBigint(ch[4].value),
      q: derBytesToBigint(ch[5].value),
      dp: derBytesToBigint(ch[6].value),
      dq: derBytesToBigint(ch[7].value),
      qinv: derBytesToBigint(ch[8].value),
    };
    const spkiDer = buildSpkiPublicDer(k);
    return { kind: "rsa", algId: `rsa${k.n.toString(2).length}`, ...k, spkiDer, pkcs8Der: buildPkcs8PrivateDer(k), privPem: derToPem("PRIVATE KEY", buildPkcs8PrivateDer(k)), pubPem: derToPem("PUBLIC KEY", spkiDer) };
  }

  if (label === "EC PRIVATE KEY") {
    const seq = parseTlvSlice(der);
    const ch = seq.children;
    const d = bytesToBigInt(ch[1].value);
    const cNode = ch.find((c) => c.tag === 0xa0);
    const curveOid = cNode?.children?.[0]?.tag === 0x06 ? oidString(cNode.children[0].value) : null;
    return finalizeEcPrivateKey(curveOid, d);
  }

  if (label === "PRIVATE KEY") {
    const root = parseTlvSlice(der);
    const ch = root.children;
    const algSeq = ch[1].children;
    const oid = oidString(algSeq[0].value);
    const privOct = ch[2].value;
    if (oid === PKI_OID.RSA) {
      const rsaSeq = parseTlvSlice(privOct).children;
      const k = {
        n: derBytesToBigint(rsaSeq[1].value),
        e: derBytesToBigint(rsaSeq[2].value),
        d: derBytesToBigint(rsaSeq[3].value),
        p: derBytesToBigint(rsaSeq[4].value),
        q: derBytesToBigint(rsaSeq[5].value),
        dp: derBytesToBigint(rsaSeq[6].value),
        dq: derBytesToBigint(rsaSeq[7].value),
        qinv: derBytesToBigint(rsaSeq[8].value),
      };
      const spkiDer = buildSpkiPublicDer(k);
      return { kind: "rsa", algId: `rsa${k.n.toString(2).length}`, ...k, spkiDer, pkcs8Der: der, privPem: src, pubPem: derToPem("PUBLIC KEY", spkiDer) };
    }
    if (oid === PKI_OID.EC_PUB) {
      const curveOid = algSeq[1]?.tag === 0x06 ? oidString(algSeq[1].value) : null;
      const ecSeq = parseTlvSlice(privOct);
      const d = bytesToBigInt(ecSeq.children[1].value);
      const cParam = ecSeq.children.find((c) => c.tag === 0xa0);
      const effectiveOid = curveOid || (cParam?.children?.[0] ? oidString(cParam.children[0].value) : null);
      return finalizeEcPrivateKey(effectiveOid, d);
    }
    if (oid === PKI_OID.ED25519) {
      const inner = parseTlvSlice(privOct);
      const sk = inner.tag === 0x04 ? inner.value : privOct;
      if (sk.length !== 32) throw new Error("Ed25519 私钥种子长度须为 32 字节");
      const pk = ed25519PublicKey(sk);
      const spkiDer = buildEd25519SpkiDer(pk);
      return { kind: "ed25519", algId: "ed25519", sk, pk, spkiDer, pkcs8Der: der, privPem: src, pubPem: derToPem("PUBLIC KEY", spkiDer) };
    }
    throw new Error(`PKCS#8 私钥不支持的算法 OID：${oid}`);
  }

  throw new Error(`不支持的私钥 PEM 标签：${label}`);
}

function finalizeEcPrivateKey(curveOid, d) {
  if (curveOid === PKI_OID.SM2_CURVE) {
    const [x, y] = ptAffine(ptMul(d, [SM2_CURVE.Gx, SM2_CURVE.Gy]));
    const spkiDer = buildEcSpkiDer(PKI_OID.SM2_CURVE, x, y, 32);
    const pkcs8Der = buildEcPkcs8Der(PKI_OID.SM2_CURVE, d, x, y, 32);
    return { kind: "sm2", algId: "sm2", d, x, y, spkiDer, pkcs8Der, privPem: derToPem("PRIVATE KEY", pkcs8Der), pubPem: derToPem("PUBLIC KEY", spkiDer) };
  }
  const id = curveOid === PKI_OID.P256 ? "p256" : curveOid === PKI_OID.P384 ? "p384" : curveOid === PKI_OID.P521 ? "p521" : null;
  if (!id) throw new Error(`不支持的 EC 私钥曲线 OID：${curveOid}`);
  const curve = CURVES[id];
  const coordLen = id === "p256" ? 32 : id === "p384" ? 48 : 66;
  const [x, y] = ecToAffine(ecMul(d, curve.Gx, curve.Gy, curve.a, curve.p), curve.p);
  const spkiDer = buildEcSpkiDer(curveOid, x, y, coordLen);
  const pkcs8Der = buildEcPkcs8Der(curveOid, d, x, y, coordLen);
  return { kind: "ec", curveId: id, curveOid, curve, coordLen, algId: id, d, x, y, spkiDer, pkcs8Der, privPem: derToPem("PRIVATE KEY", pkcs8Der), pubPem: derToPem("PUBLIC KEY", spkiDer) };
}

export function parsePublicKeyPem(pemText) {
  const src = String(pemText || "").trim();
  const m = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(src);
  if (!m) throw new Error("公钥 PEM 格式非法");
  const label = m[1].trim();
  const der = b64ToBytes(m[2]);
  if (label === "RSA PUBLIC KEY") {
    const seq = parseTlvSlice(der);
    const n = derBytesToBigint(seq.children[0].value);
    const e = derBytesToBigint(seq.children[1].value);
    return { kind: "rsa", n, e, bits: n.toString(2).length, spkiDer: buildSpkiPublicDer({ n, e }) };
  }
  if (label === "PUBLIC KEY") {
    return parseSpkiDer(der);
  }
  if (label === "CERTIFICATE") {
    const cert = parseTlvSlice(der);
    const tbs = cert.children[0];
    const spkiIdx = tbs.children[0].tag === 0xa0 ? 6 : 5;
    return parseSpkiDer(tbs.children[spkiIdx].raw);
  }
  throw new Error(`不支持的公钥 PEM 标签：${label}`);
}

export function parseSpkiDer(spkiDer) {
  const root = parseTlvSlice(spkiDer);
  const algNode = root.children[0];
  const bit = root.children[1];
  const keyBytes = bit.value.subarray(1);
  const algOid = oidString(algNode.children[0].value);
  if (algOid === PKI_OID.RSA) {
    const seq = parseTlvSlice(keyBytes);
    const n = derBytesToBigint(seq.children[0].value);
    const e = derBytesToBigint(seq.children[1].value);
    return { kind: "rsa", algId: "rsa2048", n, e, bits: n.toString(2).length, spkiDer };
  }
  if (algOid === PKI_OID.EC_PUB) {
    const curveOid = oidString(algNode.children[1].value);
    if (curveOid === PKI_OID.SM2_CURVE) {
      const [x, y] = decompressEcPoint(keyBytes, SM2_CURVE.p, SM2_CURVE.a, SM2_CURVE.b);
      if (!sm2OnCurve(x, y)) throw new Error("SM2 公钥点不在曲线上");
      return { kind: "sm2", algId: "sm2", x, y, spkiDer };
    }
    const id = curveOid === PKI_OID.P256 ? "p256" : curveOid === PKI_OID.P384 ? "p384" : curveOid === PKI_OID.P521 ? "p521" : null;
    if (!id) throw new Error(`不支持的 EC 曲线 OID：${curveOid}`);
    const curve = CURVES[id];
    const [x, y] = parsePoint(bytesToHex(keyBytes), curve, "SPKI EC");
    return { kind: "ec", algId: id, curveId: id, curveOid, curve, x, y, spkiDer };
  }
  if (algOid === PKI_OID.ED25519) {
    return { kind: "ed25519", algId: "ed25519", pk: keyBytes, spkiDer };
  }
  throw new Error(`不支持的 SPKI 算法 OID：${algOid}`);
}

export function sigAlgDerForKey(key) {
  if (key.kind === "sm2") return derRawSeq(derOidBytes(PKI_OID.SM2_SM3));
  if (key.kind === "ed25519") return derRawSeq(derOidBytes(PKI_OID.ED25519));
  if (key.kind === "rsa") return derRawSeq(derOidBytes(PKI_OID.RSA_SHA256), derNullBytes());
  if (key.kind === "ec") {
    const oid = key.curveId === "p384" ? PKI_OID.ECDSA_SHA384 : key.curveId === "p521" ? PKI_OID.ECDSA_SHA512 : PKI_OID.ECDSA_SHA256;
    return derRawSeq(derOidBytes(oid));
  }
  throw new Error(`无法确定签名算法 OID：${key.kind}`);
}

const SHA256_DIGEST_PREFIX = hexToBytes("3031300d060960864801650304020105000420");

export async function rsaPkcs1SignSha256(key, dataBytes) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", dataBytes));
  const kBytes = Math.ceil(key.n.toString(2).length / 8);
  const tLen = SHA256_DIGEST_PREFIX.length + hash.length;
  const psLen = kBytes - tLen - 3;
  if (psLen < 8) throw new Error("RSA 模数过短，无法构造 PKCS#1 v1.5 签名");
  const em = new Uint8Array(kBytes);
  em[0] = 0x00; em[1] = 0x01;
  em.fill(0xff, 2, 2 + psLen);
  em[2 + psLen] = 0x00;
  em.set(SHA256_DIGEST_PREFIX, 3 + psLen);
  em.set(hash, 3 + psLen + SHA256_DIGEST_PREFIX.length);
  const mInt = bytesToBigInt(em);
  const sigInt = key.p && key.q && key.dp && key.dq && key.qinv
    ? modPowCrt(mInt, key.d, key.n, key.p, key.q, key.dp, key.dq, key.qinv)
    : modPow(mInt, key.d, key.n);
  return bigToFixedBytes(sigInt, kBytes);
}

export async function signTbsBytes(key, tbsBytes, sm2Id = "") {
  if (key.kind === "sm2") {
    await ensureSmModuleReady();
    const sig = sm2Sign(tbsBytes, key.d, te.encode(sm2Id ?? ""), key.x, key.y);
    return sigToDer(sig.r, sig.s);
  }
  if (key.kind === "rsa") {
    return rsaPkcs1SignSha256(key, tbsBytes);
  }
  if (key.kind === "ec") {
    const hk = key.curveId === "p384" ? "sha384" : key.curveId === "p521" ? "sha512" : "sha256";
    const { r, s } = await ecdsaSignRaw(key.curve, key.d, tbsBytes, hk, "random");
    return sigToDer(r, s);
  }
  if (key.kind === "ed25519") {
    return ed25519Sign(key.sk, tbsBytes);
  }
  throw new Error(`不支持签名的密钥类型：${key.kind}`);
}

async function verifyPopSignature(spki, sigAlgNode, msgBytes, sigBytes) {
  const oid = oidString(sigAlgNode.children[0].value);
  if (spki.kind === "sm2" && oid === PKI_OID.SM2_SM3) {
    await ensureSmModuleReady();
    const { r, s } = derToSig(sigBytes);
    return sm2Verify(msgBytes, r, s, spki.x, spki.y, te.encode("1234567812345678")) ||
      sm2Verify(msgBytes, r, s, spki.x, spki.y, new Uint8Array(0));
  }
  if (spki.kind === "ed25519" && oid === PKI_OID.ED25519) {
    return ed25519Verify(spki.pk, msgBytes, sigBytes);
  }
  if (spki.kind === "ec") {
    const hashMap = { [PKI_OID.ECDSA_SHA256]: "SHA-256", [PKI_OID.ECDSA_SHA384]: "SHA-384", [PKI_OID.ECDSA_SHA512]: "SHA-512" };
    const norm = hashMap[oid];
    if (!norm) return false;
    const { r, s } = derToSig(sigBytes);
    const digest = new Uint8Array(await crypto.subtle.digest(norm, msgBytes));
    const e = hashToE(digest, spki.curve);
    return ecdsaVerifyRaw(spki.curve, [spki.x, spki.y], r, s, e).valid;
  }
  if (spki.kind === "rsa") {
    const hashMap = { [PKI_OID.RSA_SHA256]: ["SHA-256", SHA256_DIGEST_PREFIX] };
    const item = hashMap[oid];
    if (!item) {
      if (oid === PKI_OID.RSA_SHA384 || oid === PKI_OID.RSA_SHA512) {
        const norm = oid === PKI_OID.RSA_SHA384 ? "SHA-384" : "SHA-512";
        const digest = new Uint8Array(await crypto.subtle.digest(norm, msgBytes));
        const kBytes = Math.ceil(spki.n.toString(2).length / 8);
        if (sigBytes.length !== kBytes) return false;
        const em = bigToFixedBytes(modPow(bytesToBigInt(sigBytes), spki.e, spki.n), kBytes);
        return em.slice(-digest.length).every((b, i) => b === digest[i]);
      }
      return false;
    }
    const digest = new Uint8Array(await crypto.subtle.digest(item[0], msgBytes));
    const kBytes = Math.ceil(spki.n.toString(2).length / 8);
    if (sigBytes.length !== kBytes) return false;
    const em = bigToFixedBytes(modPow(bytesToBigInt(sigBytes), spki.e, spki.n), kBytes);
    const digestInfo = concatBytes(item[1], digest);
    const psLen = kBytes - digestInfo.length - 3;
    if (psLen < 8 || em[0] !== 0x00 || em[1] !== 0x01 || em[2 + psLen] !== 0x00) return false;
    for (let i = 2; i < 2 + psLen; i++) if (em[i] !== 0xff) return false;
    return em.subarray(3 + psLen).every((b, i) => b === digestInfo[i]);
  }
  return false;
}

// ============================================================
// CSR 解析与构建（PKCS#10 RFC 2986）
// ============================================================

export async function parseAndVerifyCsr(csrPem) {
  const m = /-----BEGIN (?:NEW )?CERTIFICATE REQUEST-----([\s\S]*?)-----END (?:NEW )?CERTIFICATE REQUEST-----/.exec(String(csrPem || "").trim());
  if (!m) throw new Error("CSR PEM 格式非法（需 CERTIFICATE REQUEST）");
  const der = b64ToBytes(m[1]);
  const root = parseTlvSlice(der);
  const [criNode, sigAlgNode, sigBitNode] = root.children;
  const criCh = criNode.children;
  const subjectRaw = criCh[1].raw;
  const spki = parseSpkiDer(criCh[2].raw);
  const sigBytes = sigBitNode.value.subarray(1);
  const valid = await verifyPopSignature(spki, sigAlgNode, criNode.raw, sigBytes);
  if (!valid) throw new Error("PKCS#10 CSR PoP 自签名验证失败");
  // 提取 extensionRequest SAN（如有）
  let sanExtRaw = null;
  const attrNode = criCh[3];
  if (attrNode && attrNode.tag === 0xa0 && attrNode.children) {
    for (const attr of attrNode.children) {
      if (attr.tag === 0x30 && attr.children?.length >= 2 && oidString(attr.children[0].value) === PKI_OID.EXT_REQ) {
        const extSeq = attr.children[1].children?.[0];
        for (const ext of extSeq?.children || []) {
          if (oidString(ext.children[0].value) === PKI_OID.SAN) sanExtRaw = ext.raw;
        }
      }
    }
  }
  return { subjectRaw, spki, sanExtRaw, der };
}

export async function generateCsr(opts = {}) {
  const alg = opts.alg || "sm2";
  const key = opts.privKeyPem && String(opts.privKeyPem).trim()
    ? parsePrivateKeyPem(opts.privKeyPem)
    : await generateKeyPairForAlg(alg);
  const subjectRaw = encodeDnDer(opts.subject || "/CN=client.ebcrypto.local/O=EBCrypto/C=CN");
  const sanSeq = buildGeneralNamesDer(opts.san);
  let attrsRaw;
  if (sanSeq) {
    const sanExt = derRawSeq(derOidBytes(PKI_OID.SAN), derOctetBytes(sanSeq));
    const extReq = derRawSeq(derOidBytes(PKI_OID.EXT_REQ), derRawSet(derRawSeq(sanExt)));
    attrsRaw = derImplicit(0, extReq, true);
  } else {
    attrsRaw = derImplicit(0, new Uint8Array(0), true);
  }
  const cri = derRawSeq(derIntBytes(0n), subjectRaw, key.spkiDer, attrsRaw);
  const sigAlg = sigAlgDerForKey(key);
  const sig = await signTbsBytes(key, cri, opts.sm2Id ?? "");
  const csrDer = derRawSeq(cri, sigAlg, derBitBytes(sig));
  const csrPem = derToPem("CERTIFICATE REQUEST", csrDer);
  return { csrDer, csrPem, key, generatedKey: !(opts.privKeyPem && String(opts.privKeyPem).trim()) };
}

// ============================================================
// X.509 v3 扩展构建 & 证书签发
// ============================================================

function randomPositiveSerial() {
  const b = Uint8Array.from(randBytes(16));
  b[0] &= 0x7f;
  if (b.every((x) => x === 0)) b[15] = 0x01;
  return bytesToBigInt(b);
}

function buildKeyUsageDer(bits, critical = true) {
  let b0 = 0;
  let b1 = 0;
  let maxBit = 0;
  for (const bit of bits) {
    if (bit > maxBit) maxBit = bit;
    if (bit < 8) b0 |= 1 << (7 - bit);
    else b1 |= 1 << (15 - bit);
  }
  const unused = 7 - (maxBit & 7);
  const kuBytes = maxBit >= 8 ? Uint8Array.of(b0, b1) : Uint8Array.of(b0);
  const inner = derBitBytes(kuBytes, unused);
  return derRawSeq(derOidBytes(PKI_OID.KU), ...(critical ? [derBool(true)] : []), derOctetBytes(inner));
}

function defaultKeyUsageBits(keyKind, isCa) {
  if (isCa) return [5, 6]; // keyCertSign, cRLSign
  if (keyKind === "rsa" || keyKind === "sm2") return [0, 2]; // digitalSignature, keyEncipherment
  return [0]; // digitalSignature
}

function buildExtensionsBlock({ targetSpkiDer, issuerCertDer, issuerSpkiDer, isCa, pathLen, keyKind, eku, san, crldpUrl, aiaOcspUrl, sanExtRawOverride }) {
  const exts = [];

  // 1. BasicConstraints (critical)
  const bcInner = isCa
    ? (pathLen != null && String(pathLen).trim() !== ""
      ? derRawSeq(derBool(true), derIntBytes(BigInt(pathLen)))
      : derRawSeq(derBool(true)))
    : derRawSeq();
  exts.push(derRawSeq(derOidBytes(PKI_OID.BC), derBool(true), derOctetBytes(bcInner)));

  // 2. KeyUsage (critical)
  exts.push(buildKeyUsageDer(defaultKeyUsageBits(keyKind, isCa), true));

  // 3. ExtKeyUsage
  if (eku && String(eku).trim()) {
    const tokens = String(eku).split(/[\s,;]+/).filter(Boolean);
    const oids = tokens.map((t) => EKU_MAP[t] || (/^\d+(?:\.\d+)+$/.test(t) ? oidArcs(t) : null)).filter(Boolean);
    if (oids.length) {
      const crit = tokens.includes("timeStamping");
      exts.push(derRawSeq(
        derOidBytes(PKI_OID.EKU),
        ...(crit ? [derBool(true)] : []),
        derOctetBytes(derRawSeq(...oids.map((a) => derOidBytes(a)))),
      ));
    }
  }

  // 4. SKI
  const targetSki = computeSkiDigest(targetSpkiDer);
  exts.push(derRawSeq(derOidBytes(PKI_OID.SKI), derOctetBytes(derOctetBytes(targetSki))));

  // 5. AKI
  const issuerSki = (issuerCertDer ? extractCertSkiRaw(issuerCertDer) : null) || computeSkiDigest(issuerSpkiDer);
  exts.push(derRawSeq(derOidBytes(PKI_OID.AKI), derOctetBytes(derRawSeq(derImplicit(0, issuerSki)))));

  // 6. SAN
  const sanSeq = buildGeneralNamesDer(san);
  if (sanSeq) {
    exts.push(derRawSeq(derOidBytes(PKI_OID.SAN), derOctetBytes(sanSeq)));
  } else if (sanExtRawOverride) {
    exts.push(sanExtRawOverride);
  }

  // 7. CRLDP
  if (crldpUrl && String(crldpUrl).trim()) {
    const dpName = derExplicit(0, derImplicit(6, te.encode(String(crldpUrl).trim())));
    const dp = derRawSeq(derExplicit(0, dpName));
    exts.push(derRawSeq(derOidBytes(PKI_OID.CRLDP), derOctetBytes(derRawSeq(dp))));
  }

  // 8. AIA
  if (aiaOcspUrl && String(aiaOcspUrl).trim()) {
    const ad = derRawSeq(derOidBytes(PKI_OID.AD_OCSP), derImplicit(6, te.encode(String(aiaOcspUrl).trim())));
    exts.push(derRawSeq(derOidBytes(PKI_OID.AIA), derOctetBytes(derRawSeq(ad))));
  }

  return derExplicit(3, derRawSeq(...exts));
}

export async function issueX509Cert(opts = {}) {
  const isCa = Boolean(opts.isCa);
  const alg = opts.alg || "sm2";
  let csrInfo = null;
  if (opts.csrPem && String(opts.csrPem).trim()) {
    csrInfo = await parseAndVerifyCsr(opts.csrPem);
  }

  let subjectKey = null;
  let generatedSubjectKey = false;
  let targetSpki;
  let subjectRaw;
  if (csrInfo) {
    targetSpki = csrInfo.spki;
    subjectRaw = opts.subject && String(opts.subject).trim() ? encodeDnDer(opts.subject) : csrInfo.subjectRaw;
    if (opts.privKeyPem && String(opts.privKeyPem).trim()) {
      subjectKey = parsePrivateKeyPem(opts.privKeyPem);
    }
  } else {
    if (opts.privKeyPem && String(opts.privKeyPem).trim()) {
      subjectKey = parsePrivateKeyPem(opts.privKeyPem);
    } else {
      subjectKey = await generateKeyPairForAlg(alg);
      generatedSubjectKey = true;
    }
    targetSpki = subjectKey;
    subjectRaw = encodeDnDer(opts.subject || (isCa ? "/CN=EBCrypto Test CA/O=EBCrypto/C=CN" : "/CN=leaf.ebcrypto.local/O=EBCrypto/C=CN"));
  }

  // 决定签发者 CA
  let caCertDer = null;
  let caKey = null;
  let issuerRaw = null;
  const hasCaCert = Boolean(opts.caCertPem && String(opts.caCertPem).trim());
  const hasCaKey = Boolean(opts.caKeyPem && String(opts.caKeyPem).trim());
  if (hasCaCert !== hasCaKey) {
    throw new Error("使用外部 CA 签发时需同时提供 CA 证书 (caCertPem) 与 CA 私钥 (caKeyPem)");
  }
  if (hasCaCert && hasCaKey) {
    const m = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/.exec(opts.caCertPem);
    if (!m) throw new Error("caCertPem 格式非法");
    caCertDer = b64ToBytes(m[1]);
    caKey = parsePrivateKeyPem(opts.caKeyPem);
    const caTbs = parseTlvSlice(caCertDer).children[0];
    const subIdx = caTbs.children[0].tag === 0xa0 ? 5 : 4;
    issuerRaw = caTbs.children[subIdx].raw;
  } else {
    if (!subjectKey) throw new Error("由 CSR 签发非自签证书时必须提供 CA 证书与 CA 私钥");
    caKey = subjectKey;
    issuerRaw = subjectRaw;
  }

  const days = Math.max(1, Number(opts.days || 365));
  const nowMs = opts.notBefore ? Date.parse(opts.notBefore) : Date.now();
  const notBeforeMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const notAfterMs = notBeforeMs + days * 86400 * 1000;
  const serial = opts.serialHex && String(opts.serialHex).trim()
    ? bytesToBigInt(hexToBytes(String(opts.serialHex).trim().replace(/^0x/i, "")))
    : randomPositiveSerial();

  const sigAlgDer = sigAlgDerForKey(caKey);
  const extsDer = buildExtensionsBlock({
    targetSpkiDer: targetSpki.spkiDer,
    issuerCertDer: caCertDer,
    issuerSpkiDer: caKey.spkiDer,
    isCa,
    pathLen: opts.pathLen,
    keyKind: targetSpki.kind,
    eku: opts.eku,
    san: opts.san,
    crldpUrl: opts.crldpUrl,
    aiaOcspUrl: opts.aiaOcspUrl,
    sanExtRawOverride: csrInfo?.sanExtRaw || null,
  });

  const tbs = derRawSeq(
    derExplicit(0, derIntBytes(2n)), // v3
    derIntBytes(serial),
    sigAlgDer,
    issuerRaw,
    derRawSeq(encodeAsn1Time(notBeforeMs), encodeAsn1Time(notAfterMs)),
    subjectRaw,
    targetSpki.spkiDer,
    extsDer,
  );
  const sigBytes = await signTbsBytes(caKey, tbs, opts.sm2Id ?? "");
  const certDer = derRawSeq(tbs, sigAlgDer, derBitBytes(sigBytes));
  const certPem = derToPem("CERTIFICATE", certDer);

  let pfxDer = null;
  if (opts.exportPfx) {
    if (!subjectKey) throw new Error("导出 PKCS#12/PFX 需要目标证书对应的私钥（CSR 无私钥且未提供 privKeyPem）");
    pfxDer = await buildPfxDer({
      certDer,
      pkcs8Der: subjectKey.pkcs8Der,
      caCertDer,
      passphrase: opts.pfxPassphrase != null ? String(opts.pfxPassphrase) : "",
      friendlyName: opts.friendlyName || "ebcrypto-cert",
    });
  }

  return {
    certDer,
    certPem,
    serialHex: serial.toString(16),
    subjectKey,
    generatedSubjectKey,
    caKey,
    pfxDer,
  };
}

// ============================================================
// PKCS#12 / PFX 构建（PBES2 + PBKDF2-HMAC-SHA256 + AES-256-CBC + HMAC-SHA256 MAC）
// ============================================================

function pureSha256(msg) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  const total = Math.ceil((msg.length + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[msg.length] = 0x80;
  const bits = BigInt(msg.length) * 8n;
  for (let i = 0; i < 8; i++) buf[total - 1 - i] = Number((bits >> BigInt(8 * i)) & 0xffn);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = ((buf[off + i * 4] << 24) | (buf[off + i * 4 + 1] << 16) | (buf[off + i * 4 + 2] << 8) | buf[off + i * 4 + 3]) >>> 0;
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = (H[i >> 2] >>> (24 - (i & 3) * 8)) & 0xff;
  return out;
}

function hmacSha256(key, msg) {
  const bs = 64;
  const k = key.length > bs ? pureSha256(key) : key;
  const ipad = new Uint8Array(bs + msg.length);
  const opad = new Uint8Array(bs + 32);
  for (let i = 0; i < bs; i++) {
    ipad[i] = (k[i] ?? 0) ^ 0x36;
    opad[i] = (k[i] ?? 0) ^ 0x5c;
  }
  ipad.set(msg, bs);
  opad.set(pureSha256(ipad), bs);
  return pureSha256(opad);
}

function pbkdf2Sha256(passBytes, salt, iterations, dkLen) {
  const hLen = 32;
  const blocks = Math.ceil(dkLen / hLen);
  const out = new Uint8Array(blocks * hLen);
  const sb = new Uint8Array(salt.length + 4);
  sb.set(salt);
  for (let i = 1; i <= blocks; i++) {
    sb[salt.length] = (i >>> 24) & 0xff;
    sb[salt.length + 1] = (i >>> 16) & 0xff;
    sb[salt.length + 2] = (i >>> 8) & 0xff;
    sb[salt.length + 3] = i & 0xff;
    let u = hmacSha256(passBytes, sb);
    const t = Uint8Array.from(u);
    for (let j = 1; j < iterations; j++) {
      u = hmacSha256(passBytes, u);
      for (let k = 0; k < hLen; k++) t[k] ^= u[k];
    }
    out.set(t, (i - 1) * hLen);
  }
  return out.subarray(0, dkLen);
}

function pbes2EncryptAes256(plainBytes, passUtf8, iterations = 2048) {
  const salt = Uint8Array.from(randBytes(16));
  const iv = Uint8Array.from(randBytes(16));
  const dk = pbkdf2Sha256(passUtf8, salt, iterations, 32);
  const padded = padBytes(plainBytes, 16, "pkcs7");
  const ct = aesEncrypt(padded, dk, { mode: "CBC", iv, pad: false });
  const kdfAlg = derRawSeq(
    derOidBytes(PKI_OID.PBKDF2),
    derRawSeq(
      derOctetBytes(salt),
      derIntBytes(BigInt(iterations)),
      derRawSeq(derOidBytes(PKI_OID.HMAC_SHA256), derNullBytes()),
    ),
  );
  const encAlg = derRawSeq(derOidBytes(PKI_OID.AES256_CBC), derOctetBytes(iv));
  const pbes2Alg = derRawSeq(derOidBytes(PKI_OID.PBES2), derRawSeq(kdfAlg, encAlg));
  return { pbes2Alg, ct };
}

export async function buildPfxDer({ certDer, pkcs8Der, caCertDer = null, passphrase = "", friendlyName = "ebcrypto-cert" }) {
  const passUtf8 = te.encode(String(passphrase));
  const passBmp = pkcs12PasswordBytes(passphrase);
  const localKeyId = Uint8Array.from(randBytes(20));

  const bagAttrs = derRawSet(
    derRawSeq(derOidBytes(PKI_OID.LOCAL_KEY_ID), derRawSet(derOctetBytes(localKeyId))),
    derRawSeq(derOidBytes(PKI_OID.FRIENDLY_NAME), derRawSet(derBmpBytes(friendlyName))),
  );

  // 1. ShroudedKeyBag (PKCS#8 加密)
  const { pbes2Alg: keyAlg, ct: keyCt } = pbes2EncryptAes256(pkcs8Der, passUtf8, 2048);
  const epki = derRawSeq(keyAlg, derOctetBytes(keyCt));
  const keySafeBag = derRawSeq(derOidBytes(PKI_OID.SHROUDED_KEY_BAG), derExplicit(0, epki), bagAttrs);
  const keySafeContents = derRawSeq(keySafeBag);
  const ciKeys = derRawSeq(derOidBytes(PKI_OID.PKCS7_DATA), derExplicit(0, derOctetBytes(keySafeContents)));

  // 2. CertBag SafeContents（EncryptedData 包封，符合 OpenSSL pkcs12 默认）
  const certBags = [
    derRawSeq(
      derOidBytes(PKI_OID.CERT_BAG),
      derExplicit(0, derRawSeq(derOidBytes(PKI_OID.X509_CERT_TYPE), derExplicit(0, derOctetBytes(certDer)))),
      bagAttrs,
    ),
  ];
  if (caCertDer) {
    certBags.push(derRawSeq(
      derOidBytes(PKI_OID.CERT_BAG),
      derExplicit(0, derRawSeq(derOidBytes(PKI_OID.X509_CERT_TYPE), derExplicit(0, derOctetBytes(caCertDer)))),
    ));
  }
  const certSafeContents = derRawSeq(...certBags);
  const { pbes2Alg: certAlg, ct: certCt } = pbes2EncryptAes256(certSafeContents, passUtf8, 2048);
  const encDataSeq = derRawSeq(
    derIntBytes(0n),
    derRawSeq(derOidBytes(PKI_OID.PKCS7_DATA), certAlg, derImplicit(0, certCt)),
  );
  const ciCerts = derRawSeq(derOidBytes(PKI_OID.PKCS7_ENC_DATA), derExplicit(0, encDataSeq));

  // 3. AuthenticatedSafe & MacData (HMAC-SHA256 + PKCS#12 KDF id=3)
  const authSafe = derRawSeq(ciCerts, ciKeys);
  const authContentInfo = derRawSeq(derOidBytes(PKI_OID.PKCS7_DATA), derExplicit(0, derOctetBytes(authSafe)));

  const macSalt = Uint8Array.from(randBytes(16));
  const macIter = 2048;
  const macKey = await pkcs12Kdf(3, passBmp, macSalt, macIter, 32, PKI_OID.SHA256);
  const macDigest = hmacSha256(macKey, authSafe);
  const macData = derRawSeq(
    derRawSeq(derRawSeq(derOidBytes(PKI_OID.SHA256), derNullBytes()), derOctetBytes(macDigest)),
    derOctetBytes(macSalt),
    derIntBytes(BigInt(macIter)),
  );

  return derRawSeq(derIntBytes(3n), authContentInfo, macData);
}

// ============================================================
// 证书公钥替换 / 单证书重签 / 全链重签（certReplace）
// ============================================================

function parseCertPemList(inputText, rawBytes = null) {
  if (rawBytes != null) {
    const u8 = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (u8.length && u8[0] === 0x30) return [u8];
    if (u8.length && !String(inputText || "").trim()) inputText = tdUtf8.decode(u8);
  }
  if (inputText instanceof Uint8Array || ArrayBuffer.isView(inputText) || inputText instanceof ArrayBuffer) {
    const u8 = inputText instanceof Uint8Array
      ? inputText
      : ArrayBuffer.isView(inputText)
        ? new Uint8Array(inputText.buffer, inputText.byteOffset, inputText.byteLength)
        : new Uint8Array(inputText);
    if (u8.length && u8[0] === 0x30) return [u8];
    inputText = tdUtf8.decode(u8);
  }
  const src = String(inputText == null ? "" : inputText).trim();
  if (!src) throw new Error("输入证书为空（请提供 X.509 PEM 证书或证书链）");
  const out = [];
  const re = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
  let m;
  while ((m = re.exec(src)) !== null) out.push(b64ToBytes(m[1]));
  if (out.length) return out;
  const cleanHex = src.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length >= 4 && cleanHex.length % 2 === 0 && /^30/i.test(cleanHex)) {
    return [hexToBytes(cleanHex)];
  }
  throw new Error("未识别到有效的 X.509 CERTIFICATE PEM 或 DER Hex");
}

function decomposeTbsCert(certDer) {
  const root = parseTlvSlice(certDer);
  const tbs = root.children[0];
  const ch = tbs.children;
  let idx = 0;
  let versionNode = null;
  if (ch[0].tag === 0xa0) { versionNode = ch[0]; idx = 1; }
  const serialNode = ch[idx];
  const sigAlgNode = ch[idx + 1];
  const issuerNode = ch[idx + 2];
  const validityNode = ch[idx + 3];
  const subjectNode = ch[idx + 4];
  const spkiNode = ch[idx + 5];
  const extsWrap = ch.slice(idx + 6).find((n) => n.tag === 0xa3) || null;
  const extensions = extsWrap?.children?.[0]?.children ? extsWrap.children[0].children.map((e) => ({
    oid: oidString(e.children[0].value),
    raw: e.raw,
  })) : [];
  return {
    root,
    tbs,
    versionNode,
    serialNode,
    sigAlgNode,
    issuerNode,
    validityNode,
    subjectNode,
    spkiNode,
    spkiParsed: parseSpkiDer(spkiNode.raw),
    extensions,
    selfIssued: issuerNode.raw.length === subjectNode.raw.length && issuerNode.raw.every((b, i) => b === subjectNode.raw[i]),
  };
}

function rebuildExtensionsForReplace({ origExtensions, targetSpkiDer, issuerCertDer, issuerSpkiDer, skiAkiMode }) {
  const exts = [];
  let sawSki = false;
  let sawAki = false;
  const issuerSki = (issuerCertDer ? extractCertSkiRaw(issuerCertDer) : null) || (issuerSpkiDer ? computeSkiDigest(issuerSpkiDer) : null);

  for (const ext of origExtensions) {
    if (ext.oid === PKI_OID.SKI) {
      sawSki = true;
      if (skiAkiMode === "preserve") {
        exts.push(ext.raw);
      } else {
        exts.push(derRawSeq(derOidBytes(PKI_OID.SKI), derOctetBytes(derOctetBytes(computeSkiDigest(targetSpkiDer)))));
      }
    } else if (ext.oid === PKI_OID.AKI) {
      sawAki = true;
      if (skiAkiMode === "preserve") {
        exts.push(ext.raw);
      } else if (issuerSki) {
        exts.push(derRawSeq(derOidBytes(PKI_OID.AKI), derOctetBytes(derRawSeq(derImplicit(0, issuerSki)))));
      } else {
        exts.push(ext.raw);
      }
    } else {
      exts.push(ext.raw);
    }
  }
  if (skiAkiMode === "auto") {
    if (!sawSki) exts.push(derRawSeq(derOidBytes(PKI_OID.SKI), derOctetBytes(derOctetBytes(computeSkiDigest(targetSpkiDer)))));
    if (!sawAki && issuerSki) exts.push(derRawSeq(derOidBytes(PKI_OID.AKI), derOctetBytes(derRawSeq(derImplicit(0, issuerSki)))));
  }
  return exts.length ? derExplicit(3, derRawSeq(...exts)) : null;
}

async function signRebuiltTbs({ parsed, newSpkiDer, newIssuerRaw, signingKey, issuerCertDerForAki, skiAkiMode, sm2Id }) {
  const sigAlgDer = sigAlgDerForKey(signingKey);
  const spkiDer = newSpkiDer || parsed.spkiNode.raw;
  const extsNode = rebuildExtensionsForReplace({
    origExtensions: parsed.extensions,
    targetSpkiDer: spkiDer,
    issuerCertDer: issuerCertDerForAki,
    issuerSpkiDer: signingKey.spkiDer,
    skiAkiMode,
  });
  const fields = [
    parsed.versionNode ? parsed.versionNode.raw : derExplicit(0, derIntBytes(2n)),
    parsed.serialNode.raw,
    sigAlgDer,
    newIssuerRaw || parsed.issuerNode.raw,
    parsed.validityNode.raw,
    parsed.subjectNode.raw,
    spkiDer,
    ...(extsNode ? [extsNode] : []),
  ];
  const tbs = derRawSeq(...fields);
  const sig = await signTbsBytes(signingKey, tbs, sm2Id);
  const certDer = derRawSeq(tbs, sigAlgDer, derBitBytes(sig));
  return { certDer, certPem: derToPem("CERTIFICATE", certDer) };
}

function orderChainRootFirst(ders) {
  const items = ders.map((d, i) => ({ ...decomposeTbsCert(d), der: d, origIndex: i }));
  if (items.length <= 1) return items;
  const bytesEq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const root = items.find((c) => c.selfIssued) || items.find((c) => !items.some((p) => p !== c && bytesEq(c.issuerNode.raw, p.subjectNode.raw))) || items[items.length - 1];
  const ordered = [root];
  const used = new Set([root]);
  while (ordered.length < items.length) {
    const parent = ordered[ordered.length - 1];
    const child = items.find((c) => !used.has(c) && bytesEq(c.issuerNode.raw, parent.subjectNode.raw));
    if (!child) {
      for (const rem of items) if (!used.has(rem)) { ordered.push(rem); used.add(rem); }
      break;
    }
    ordered.push(child);
    used.add(child);
  }
  return ordered;
}

export async function replaceCertOrChain(certInput, opts = {}) {
  const mode = opts.mode || "replace_pubkey";
  const skiAkiMode = opts.skiAkiMode === "preserve" ? "preserve" : "auto";
  const algChoice = opts.alg || "auto";
  const sm2Id = opts.sm2Id ?? "";
  const ders = parseCertPemList(certInput, opts.rawBytes);

  if (mode === "resign_single") {
    const parsed = decomposeTbsCert(ders[0]);
    if (!opts.caKeyPem || !String(opts.caKeyPem).trim()) {
      throw new Error("resign_single 模式需要提供新签发者私钥 caKeyPem");
    }
    const caKey = parsePrivateKeyPem(opts.caKeyPem);
    let caCertDer = null;
    let newIssuerRaw = null;
    if (opts.caCertPem && String(opts.caCertPem).trim()) {
      caCertDer = parseCertPemList(opts.caCertPem)[0];
      newIssuerRaw = decomposeTbsCert(caCertDer).subjectNode.raw;
    } else if (parsed.selfIssued) {
      throw new Error("非自签重签如更换 CA 请同时提供 caCertPem（或对自签证书提供匹配的 caCertPem）");
    }
    const out = await signRebuiltTbs({
      parsed,
      newSpkiDer: null,
      newIssuerRaw,
      signingKey: caKey,
      issuerCertDerForAki: caCertDer,
      skiAkiMode,
      sm2Id,
    });
    return {
      mode,
      skiAkiMode,
      certs: [{ role: "resigned", ...out }],
      keys: [],
      chainPem: out.certPem,
    };
  }

  if (mode === "replace_pubkey") {
    const parsed = decomposeTbsCert(ders[0]);
    const targetAlg = algChoice === "auto" ? parsed.spkiParsed.algId : algChoice;
    let newPrivKey = null;
    let newSpkiDer = null;
    if (opts.newPubKeyPem && String(opts.newPubKeyPem).trim()) {
      newSpkiDer = parsePublicKeyPem(opts.newPubKeyPem).spkiDer;
    } else if (opts.newPrivKeyPem && String(opts.newPrivKeyPem).trim()) {
      newPrivKey = parsePrivateKeyPem(opts.newPrivKeyPem);
      newSpkiDer = newPrivKey.spkiDer;
    } else {
      newPrivKey = await generateKeyPairForAlg(targetAlg);
      newSpkiDer = newPrivKey.spkiDer;
    }

    let caCertDer = null;
    let caKey = null;
    let generatedCa = false;
    let caCertPem = null;
    if (opts.caCertPem && String(opts.caCertPem).trim() && opts.caKeyPem && String(opts.caKeyPem).trim()) {
      caCertDer = parseCertPemList(opts.caCertPem)[0];
      caKey = parsePrivateKeyPem(opts.caKeyPem);
      caCertPem = derToPem("CERTIFICATE", caCertDer);
    } else if (opts.caKeyPem && String(opts.caKeyPem).trim() && parsed.selfIssued) {
      caKey = parsePrivateKeyPem(opts.caKeyPem);
    } else {
      // 自动按原证书 issuer DN 签发匹配临时 CA，确保证书验证闭环
      const caAlg = algChoice === "auto" ? parsed.spkiParsed.algId : algChoice;
      caKey = await generateKeyPairForAlg(caAlg);
      generatedCa = true;
      const now = Date.now();
      const caSigAlg = sigAlgDerForKey(caKey);
      const caExts = buildExtensionsBlock({
        targetSpkiDer: caKey.spkiDer,
        issuerCertDer: null,
        issuerSpkiDer: caKey.spkiDer,
        isCa: true,
        keyKind: caKey.kind,
      });
      const caTbs = derRawSeq(
        derExplicit(0, derIntBytes(2n)),
        derIntBytes(randomPositiveSerial()),
        caSigAlg,
        parsed.issuerNode.raw,
        derRawSeq(encodeAsn1Time(now - 60000), encodeAsn1Time(now + 3650 * 86400 * 1000)),
        parsed.issuerNode.raw,
        caKey.spkiDer,
        caExts,
      );
      caCertDer = derRawSeq(caTbs, caSigAlg, derBitBytes(await signTbsBytes(caKey, caTbs, sm2Id)));
      caCertPem = derToPem("CERTIFICATE", caCertDer);
    }

    const newIssuerRaw = caCertDer ? decomposeTbsCert(caCertDer).subjectNode.raw : parsed.subjectNode.raw;
    const out = await signRebuiltTbs({
      parsed,
      newSpkiDer,
      newIssuerRaw,
      signingKey: caKey,
      issuerCertDerForAki: caCertDer,
      skiAkiMode,
      sm2Id,
    });
    const keys = [];
    if (newPrivKey && !(opts.newPrivKeyPem && String(opts.newPrivKeyPem).trim())) {
      keys.push({ role: "leaf_private_key", pem: newPrivKey.privPem });
    }
    if (generatedCa) {
      keys.push({ role: "generated_ca_private_key", pem: caKey.privPem });
    }
    const certs = [{ role: "leaf", ...out }];
    if (generatedCa) certs.push({ role: "generated_ca", certDer: caCertDer, certPem: caCertPem });
    return {
      mode,
      skiAkiMode,
      certs,
      keys,
      chainPem: certs.map((c) => c.certPem).join("\n"),
    };
  }

  if (mode === "replace_chain") {
    const ordered = orderChainRootFirst(ders);
    const certsOut = [];
    const keysOut = [];
    let parentCertDer = null;
    let parentKey = null;
    let parentSubjectRaw = null;

    for (let i = 0; i < ordered.length; i++) {
      const level = ordered[i];
      const isRoot = i === 0;
      const isLeaf = i === ordered.length - 1 && ordered.length > 1;
      const role = isRoot ? "root" : isLeaf ? "leaf" : `intermediate_${i}`;
      const providedPem = isRoot ? opts.rootKeyPem : isLeaf ? opts.newPrivKeyPem : opts.intermediateKeyPem;
      let key;
      if (providedPem && String(providedPem).trim()) {
        key = parsePrivateKeyPem(providedPem);
      } else {
        const targetAlg = algChoice === "auto" ? level.spkiParsed.algId : algChoice;
        key = await generateKeyPairForAlg(targetAlg);
      }
      keysOut.push({ role: `${role}_private_key`, pem: key.privPem });

      const signingKey = isRoot ? key : parentKey;
      const issuerRaw = isRoot ? level.subjectNode.raw : parentSubjectRaw;
      const issuerCertForAki = isRoot ? null : parentCertDer;
      const rebuilt = await signRebuiltTbs({
        parsed: level,
        newSpkiDer: key.spkiDer,
        newIssuerRaw: issuerRaw,
        signingKey,
        issuerCertDerForAki: issuerCertForAki,
        skiAkiMode,
        sm2Id,
      });
      certsOut.push({ role, ...rebuilt });
      parentCertDer = rebuilt.certDer;
      parentKey = key;
      parentSubjectRaw = level.subjectNode.raw;
    }
    // 交付链顺序按叶子在前 -> 中间 CA -> 根 CA 排列，便于 openssl verify / x509Verify 直接识别
    const leafFirst = certsOut.slice().reverse();
    return {
      mode,
      skiAkiMode,
      certs: leafFirst,
      keys: keysOut,
      chainPem: leafFirst.map((c) => c.certPem).join("\n"),
    };
  }

  throw new Error(`不支持的 certReplace 模式：${mode}`);
}

// ============================================================
// op 注册 1: certIssue
// ============================================================

register({
  id: "certIssue",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: { run: "generate" },
  tags: ["domain:cryptography", "purpose:key-generation", "data:file"],
  cat: "asym",
  name: "X.509 证书签发与 CSR / PFX 生成",
  desc: "本地签发 X.509 v3 证书或生成 PKCS#10 CSR（支持 SM2 / ECDSA P-256/P-384 / RSA-2048 / Ed25519）：含 BasicConstraints、KeyUsage、ExtKeyUsage、SKI、AKI、SAN/CRLDP/AIA 扩展，支持自签 CA、CA 签发叶子或基于 CSR PoP 验签发证，并可选导出 PBES2+SHA-256 MAC 的 PKCS#12 (.p12) 容器（可与 OpenSSL pkcs12 互解）",
  params: [
    {
      key: "mode",
      label: "操作模式",
      labelKey: "op.certIssue.param.mode",
      type: "select",
      default: "sign_cert",
      options: [
        { value: "sign_cert", label: "签发 X.509 v3 证书（自签 CA / CA 签发）", labelKey: "op.certIssue.mode.sign_cert" },
        { value: "csr", label: "生成 PKCS#10 CSR 请求（及密钥对）", labelKey: "op.certIssue.mode.csr" },
      ],
    },
    {
      key: "alg",
      label: "密码算法",
      labelKey: "op.certIssue.param.alg",
      type: "select",
      default: "sm2",
      options: [
        { value: "sm2", label: "SM2 (sm2p256v1 + SM3)", labelKey: "op.certIssue.alg.sm2" },
        { value: "p256", label: "ECDSA P-256 (SHA-256)", labelKey: "op.certIssue.alg.p256" },
        { value: "p384", label: "ECDSA P-384 (SHA-384)", labelKey: "op.certIssue.alg.p384" },
        { value: "rsa2048", label: "RSA-2048 (SHA-256)", labelKey: "op.certIssue.alg.rsa2048" },
        { value: "ed25519", label: "Ed25519 (RFC 8410)", labelKey: "op.certIssue.alg.ed25519" },
      ],
    },
    {
      key: "subject",
      label: "主体 DN（如 /CN=example.com/O=Test/C=CN）",
      labelKey: "op.certIssue.param.subject",
      type: "text",
      default: "/CN=ebcrypto.local/O=EBCrypto/C=CN",
      placeholder: "/CN=example.com/O=Org/C=CN",
    },
    {
      key: "isCa",
      label: "签发为 CA 证书（BasicConstraints CA=TRUE + keyCertSign）",
      labelKey: "op.certIssue.param.isCa",
      type: "bool",
      default: false,
    },
    {
      key: "days",
      label: "有效期天数",
      labelKey: "op.certIssue.param.days",
      type: "number",
      default: 365,
    },
    {
      key: "san",
      label: "SAN 备用名（可选，如 DNS:a.com,IP:127.0.0.1）",
      labelKey: "op.certIssue.param.san",
      type: "text",
      default: "",
      placeholder: "DNS:example.com, IP:127.0.0.1",
    },
    {
      key: "eku",
      label: "ExtKeyUsage（可选，如 serverAuth,clientAuth 或 timeStamping）",
      labelKey: "op.certIssue.param.eku",
      type: "text",
      default: "",
      placeholder: "serverAuth,clientAuth",
    },
    {
      key: "crldpUrl",
      label: "CRL 分发点 URL（可选）",
      labelKey: "op.certIssue.param.crldpUrl",
      type: "text",
      default: "",
      placeholder: "http://crl.example.com/ca.crl",
    },
    {
      key: "aiaOcspUrl",
      label: "AIA OCSP URL（可选）",
      labelKey: "op.certIssue.param.aiaOcspUrl",
      type: "text",
      default: "",
      placeholder: "http://ocsp.example.com",
    },
    {
      acceptFile: "text",
      key: "csrPem",
      label: "待签 PKCS#10 CSR PEM（可选，留空直接由主体生成）",
      labelKey: "op.certIssue.param.csrPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE REQUEST----- ...",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "privKeyPem",
      label: "实体私钥 PEM（留空自动生成新密钥对）",
      labelKey: "op.certIssue.param.privKeyPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN PRIVATE KEY----- ...",
    },
    {
      acceptFile: "text",
      key: "caCertPem",
      label: "签发者 CA 证书 PEM（留空则为自签证书）",
      labelKey: "op.certIssue.param.caCertPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "caKeyPem",
      label: "签发者 CA 私钥 PEM（配合 caCertPem 使用）",
      labelKey: "op.certIssue.param.caKeyPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN PRIVATE KEY----- ...",
    },
    {
      key: "exportPfx",
      label: "同时导出 PKCS#12 (.p12) 二进制附件",
      labelKey: "op.certIssue.param.exportPfx",
      type: "bool",
      default: false,
    },
    {
      sensitive: true,
      key: "pfxPassphrase",
      label: "PKCS#12 保护口令",
      labelKey: "op.certIssue.param.pfxPassphrase",
      type: "password",
      default: "",
      placeholder: "用于加密 .p12 私钥与 MAC 校验",
    },
    {
      key: "sm2Id",
      label: "SM2 签名者标识 ID（留空=OpenSSL 3 默认空 ID，或填 1234567812345678）",
      labelKey: "op.certIssue.param.sm2Id",
      type: "text",
      default: "",
      placeholder: "留空=OpenSSL 3 默认；GM/T 0009 可填 1234567812345678",
    },
  ],
  run: async (text, p = {}) => {
    const mode = p?.mode === "csr" ? "csr" : "sign_cert";
    if (mode === "csr") {
      const csr = await generateCsr({
        alg: p?.alg || "sm2",
        subject: p?.subject || "/CN=ebcrypto.local/O=EBCrypto/C=CN",
        san: p?.san || "",
        privKeyPem: p?.privKeyPem || "",
        sm2Id: p?.sm2Id ?? "",
      });
      const files = [
        { name: "request.csr.pem", mime: "application/pkcs10", bytes: te.encode(csr.csrPem + "\n") },
        { name: "private_key.pem", mime: "application/x-pem-file", bytes: te.encode(csr.key.privPem + "\n") },
      ];
      const lines = [
        `PKCS#10 CSR 生成完成（算法：${csr.key.algId.toUpperCase()}）`,
        csr.generatedKey ? "密钥来源：已使用 randSource 新生成密钥对（私钥仅在本地内存输出）" : "密钥来源：使用传入私钥签名 CSR",
        "",
        csr.csrPem,
        "",
        "私钥 PEM（⚠ 敏感材料，请妥善保管）：",
        csr.key.privPem,
      ];
      return { text: lines.join("\n"), files, sensitive: true };
    }

    const res = await issueX509Cert({
      alg: p?.alg || "sm2",
      subject: p?.subject || (p?.csrPem ? "" : "/CN=ebcrypto.local/O=EBCrypto/C=CN"),
      isCa: !!p?.isCa,
      days: p?.days || 365,
      san: p?.san || "",
      eku: p?.eku || "",
      crldpUrl: p?.crldpUrl || "",
      aiaOcspUrl: p?.aiaOcspUrl || "",
      csrPem: p?.csrPem || "",
      privKeyPem: p?.privKeyPem || "",
      caCertPem: p?.caCertPem || "",
      caKeyPem: p?.caKeyPem || "",
      exportPfx: !!p?.exportPfx,
      pfxPassphrase: p?.pfxPassphrase != null ? String(p.pfxPassphrase) : "",
      sm2Id: p?.sm2Id ?? "",
    });
    const files = [
      { name: "certificate.pem", mime: "application/x-pem-file", bytes: te.encode(res.certPem + "\n") },
    ];
    if (res.subjectKey && res.generatedSubjectKey) {
      files.push({ name: "private_key.pem", mime: "application/x-pem-file", bytes: te.encode(res.subjectKey.privPem + "\n") });
    }
    if (res.pfxDer) {
      files.push({ name: "certificate.p12", mime: "application/x-pkcs12", bytes: res.pfxDer });
    }
    const lines = [
      `X.509 v3 证书签发完成（序列号：0x${res.serialHex}，${p?.isCa ? "CA=TRUE" : "CA=FALSE"}，算法：${res.caKey.algId.toUpperCase()}）`,
      p?.caCertPem ? "签发模式：CA 签发" : "签发模式：自签发",
      "",
      res.certPem,
    ];
    if (res.subjectKey && res.generatedSubjectKey) {
      lines.push("", "新生成实体私钥 PEM（⚠ 敏感材料）：", res.subjectKey.privPem);
    }
    if (res.pfxDer) {
      lines.push("", `PKCS#12 (.p12) 附件已生成（${res.pfxDer.length} 字节，PBES2 AES-256-CBC + HMAC-SHA256 MAC）`);
    }
    return { text: lines.join("\n"), files, sensitive: Boolean(res.subjectKey || res.pfxDer) };
  },
});

// ============================================================
// op 注册 2: certReplace
// ============================================================

register({
  id: "certReplace",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "convert" },
  tags: ["domain:cryptography", "purpose:key-generation", "data:file"],
  cat: "asym",
  acceptsBytes: true,
  name: "X.509 证书公钥替换与重签",
  desc: "替换 X.509 证书公钥或重签证书/证书链（replace_pubkey / resign_single / replace_chain），支持 SM2、ECDSA P-256/P-384、RSA-2048、Ed25519，并支持 skiAkiMode=\"auto\"（重算 SKI/AKI）与 \"preserve\"（逐字节保留原 SKI/AKI）",
  params: [
    {
      key: "mode",
      label: "替换与重签模式",
      labelKey: "op.certReplace.param.mode",
      type: "select",
      default: "replace_pubkey",
      options: [
        { value: "replace_pubkey", label: "replace_pubkey（替换叶子公钥并用自备/生成 CA 重签）", labelKey: "op.certReplace.mode.replace_pubkey" },
        { value: "resign_single", label: "resign_single（保留目标公钥，换签发者密钥重签）", labelKey: "op.certReplace.mode.resign_single" },
        { value: "replace_chain", label: "replace_chain（全链 leaf+intermediate+root 换钥重签）", labelKey: "op.certReplace.mode.replace_chain" },
      ],
    },
    {
      key: "skiAkiMode",
      label: "SKI / AKI 处理策略",
      labelKey: "op.certReplace.param.skiAkiMode",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "auto（按新公钥重算 SKI 与新 CA SKI 对齐 AKI）", labelKey: "op.certReplace.skiAkiMode.auto" },
        { value: "preserve", label: "preserve（逐字节原样保留原证书 SKI 与 AKI）", labelKey: "op.certReplace.skiAkiMode.preserve" },
      ],
    },
    {
      key: "alg",
      label: "新生成密钥算法（未提供自定义新密钥时）",
      labelKey: "op.certReplace.param.alg",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "auto（沿用原证书算法）", labelKey: "op.certReplace.alg.auto" },
        { value: "sm2", label: "SM2 (sm2p256v1)", labelKey: "op.certReplace.alg.sm2" },
        { value: "p256", label: "ECDSA P-256", labelKey: "op.certReplace.alg.p256" },
        { value: "p384", label: "ECDSA P-384", labelKey: "op.certReplace.alg.p384" },
        { value: "rsa2048", label: "RSA-2048", labelKey: "op.certReplace.alg.rsa2048" },
        { value: "ed25519", label: "Ed25519", labelKey: "op.certReplace.alg.ed25519" },
      ],
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "newPrivKeyPem",
      label: "新叶子私钥 PEM（可选，replace_pubkey / replace_chain）",
      labelKey: "op.certReplace.param.newPrivKeyPem",
      type: "textarea",
      default: "",
      placeholder: "留空则按算法新生成",
    },
    {
      acceptFile: "text",
      key: "newPubKeyPem",
      label: "新叶子公钥 SPKI PEM（可选，仅 replace_pubkey 替换公钥）",
      labelKey: "op.certReplace.param.newPubKeyPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN PUBLIC KEY----- ...",
    },
    {
      acceptFile: "text",
      key: "caCertPem",
      label: "CA 证书 PEM（replace_pubkey / resign_single 可选）",
      labelKey: "op.certReplace.param.caCertPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "caKeyPem",
      label: "CA 私钥 PEM（replace_pubkey / resign_single）",
      labelKey: "op.certReplace.param.caKeyPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN PRIVATE KEY----- ...",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "intermediateKeyPem",
      label: "新中间 CA 私钥 PEM（可选，replace_chain）",
      labelKey: "op.certReplace.param.intermediateKeyPem",
      type: "textarea",
      default: "",
      placeholder: "留空则自动新生成",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "rootKeyPem",
      label: "新根 CA 私钥 PEM（可选，replace_chain）",
      labelKey: "op.certReplace.param.rootKeyPem",
      type: "textarea",
      default: "",
      placeholder: "留空则自动新生成",
    },
    {
      key: "sm2Id",
      label: "SM2 签名者标识 ID（留空=OpenSSL 3 默认，或填 1234567812345678）",
      labelKey: "op.certReplace.param.sm2Id",
      type: "text",
      default: "",
      placeholder: "留空=OpenSSL 3 默认；GM/T 0009 可填 1234567812345678",
    },
  ],
  run: async (text, p = {}) => {
    const res = await replaceCertOrChain(text, {
      rawBytes: p?.rawBytes,
      mode: p?.mode || "replace_pubkey",
      skiAkiMode: p?.skiAkiMode || "auto",
      alg: p?.alg || "auto",
      newPrivKeyPem: p?.newPrivKeyPem || "",
      newPubKeyPem: p?.newPubKeyPem || "",
      caCertPem: p?.caCertPem || "",
      caKeyPem: p?.caKeyPem || "",
      intermediateKeyPem: p?.intermediateKeyPem || "",
      rootKeyPem: p?.rootKeyPem || "",
      sm2Id: p?.sm2Id ?? "",
    });
    const files = [
      { name: "replaced_chain.pem", mime: "application/x-pem-file", bytes: te.encode(res.chainPem + "\n") },
    ];
    for (const k of res.keys) {
      files.push({ name: `${k.role}.pem`, mime: "application/x-pem-file", bytes: te.encode(k.pem + "\n") });
    }
    const lines = [
      `X.509 替换重签完成（mode=${res.mode}，skiAkiMode=${res.skiAkiMode}，输出证书 ${res.certs.length} 张）`,
      "",
      res.chainPem,
    ];
    for (const k of res.keys) {
      lines.push("", `── 新生成私钥 (${k.role}) ──`, k.pem);
    }
    return { text: lines.join("\n"), files, sensitive: res.keys.length > 0 };
  },
});
