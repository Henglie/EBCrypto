/*
 * cmsBuild.js — RFC 5652 / GM/T 0010-2012 CMS / PKCS#7 构建、加密封装、解封装与深度解析。
 *
 * 支持 6 种操作模式（cmsSignEnvelope）：
 *   1. sign             — 构建 CMS SignedData（attached/detached，RSA-SHA256 / SM2-with-SM3 / ECDSA，sorted signedAttrs）
 *   2. envelope         — 构建 CMS EnvelopedData（内容加密 AES-128/256-CBC 或 SM4-CBC；密钥传输 RSA PKCS#1 v1.5 / RSA-OAEP / SM2 DER SM2Cipher）
 *   3. sign_and_envelope — 构建签密容器（默认 RFC 5652 嵌套 EnvelopedData(SignedData)，可选 GM/T 0010 / RFC 2315 SignedAndEnvelopedData）
 *   4. encrypted_data   — 构建对称密钥 CMS EncryptedData（AES-128/256-CBC / SM4-CBC）
 *   5. decrypt_envelope — 解封装/解密 EnvelopedData / 嵌套 EnvelopedData(SignedData) / SignedAndEnvelopedData / EncryptedData（含内层签名核验）
 *   6. parse            — 深度 ASN.1 CMS/PKCS#7 结构解析（SignedData / EnvelopedData / SignedAndEnvelopedData / EncryptedData）
 *
 * 红线约束：
 *   - 全部随机字节（CEK、IV、RSA PKCS#1 v1.5 非零填充、OAEP seed、SM2/ECDSA 随机数）均走 randSource.randomBytes；
 *   - 私钥、对称密钥与解密结果均标注 sensitive: true；纯 JS、零 UI/DOM/网络依赖。
 */

import { register } from "./registry.js";
import { randomBytes as randBytes } from "./randSource.js";
import { derToPem, derBytesToBigint } from "./rsagen.js";
import { modPow, modPowCrt } from "./primeGen.js";
import { CURVES, ecdsaSignRaw, sigToDer } from "./ecdsa.js";
import { sm2Sign, sm2Encrypt, sm2Decrypt } from "./sm2.js";
import { rsaOaepEncrypt, rsaOaepDecrypt } from "./rsaOaep.js";
import { aesEncrypt, aesDecrypt, padBytes, unpadBytes } from "./modern.js";
import { sm4Encrypt, sm4Decrypt } from "./modernExt.js";
import { sm3Bytes } from "./hashExt.js";
import { verifyCmsDer } from "./cmsVerify.js";
import { ensureSmModuleReady } from "./smModuleGate.js";
import { oidString } from "./pemkeys.js";
import { hexToBytes, bytesToHex, b64ToBytes, bytesToB64, finishBytesDecode } from "./bytesIo.js";
import {
  PKI_OID,
  derTlv,
  concatBytes,
  derRawSeq,
  derRawSet,
  derExplicit,
  derImplicit,
  derOidBytes,
  derIntBytes,
  derOctetBytes,
  derNullBytes,
  parseTlvSlice,
  bigToFixedBytes,
  parsePrivateKeyPem,
  parsePublicKeyPem,
} from "./certIssue.js";

const te = new TextEncoder();
const tdUtf8 = new TextDecoder("utf-8", { fatal: false });
const tdAscii = new TextDecoder("latin1");

export const CMS_OID = Object.freeze({
  DATA: "1.2.840.113549.1.7.1",
  SIGNED_DATA: "1.2.840.113549.1.7.2",
  ENVELOPED_DATA: "1.2.840.113549.1.7.3",
  SIGNED_AND_ENVELOPED: "1.2.840.113549.1.7.4",
  DIGESTED_DATA: "1.2.840.113549.1.7.5",
  ENCRYPTED_DATA: "1.2.840.113549.1.7.6",
  GM_DATA: "1.2.156.10197.6.1.4.2.1",
  GM_SIGNED_DATA: "1.2.156.10197.6.1.4.2.2",
  GM_ENVELOPED_DATA: "1.2.156.10197.6.1.4.2.3",
  GM_SIGNED_AND_ENVELOPED: "1.2.156.10197.6.1.4.2.4",
  GM_ENCRYPTED_DATA: "1.2.156.10197.6.1.4.2.5",
  ATTR_CONTENT_TYPE: "1.2.840.113549.1.9.3",
  ATTR_MESSAGE_DIGEST: "1.2.840.113549.1.9.4",
  ATTR_SIGNING_TIME: "1.2.840.113549.1.9.5",
  AES128_CBC: "2.16.840.1.101.3.4.1.2",
  AES192_CBC: "2.16.840.1.101.3.4.1.22",
  AES256_CBC: "2.16.840.1.101.3.4.1.42",
  SM4_CBC: "1.2.156.10197.1.104.2",
  RSA_ENCRYPTION: "1.2.840.113549.1.1.1",
  RSAES_OAEP: "1.2.840.113549.1.1.7",
  MGF1: "1.2.840.113549.1.1.8",
  SM2_ENC: "1.2.156.10197.1.301.3",
  SM2_BASE: "1.2.156.10197.1.301",
  SHA1: "1.3.14.3.2.26",
  SHA256: "2.16.840.1.101.3.4.2.1",
  SHA384: "2.16.840.1.101.3.4.2.2",
  SHA512: "2.16.840.1.101.3.4.2.3",
  SM3: "1.2.156.10197.1.401",
});

const CIPHER_SPECS = Object.freeze({
  "aes-128-cbc": { oid: CMS_OID.AES128_CBC, keyLen: 16, ivLen: 16, kind: "aes", label: "AES-128-CBC" },
  "aes-256-cbc": { oid: CMS_OID.AES256_CBC, keyLen: 32, ivLen: 16, kind: "aes", label: "AES-256-CBC" },
  "sm4-cbc": { oid: CMS_OID.SM4_CBC, keyLen: 16, ivLen: 16, kind: "sm4", label: "SM4-CBC" },
});

const CIPHER_BY_OID = Object.freeze({
  [CMS_OID.AES128_CBC]: CIPHER_SPECS["aes-128-cbc"],
  [CMS_OID.AES192_CBC]: { oid: CMS_OID.AES192_CBC, keyLen: 24, ivLen: 16, kind: "aes", label: "AES-192-CBC" },
  [CMS_OID.AES256_CBC]: CIPHER_SPECS["aes-256-cbc"],
  [CMS_OID.SM4_CBC]: CIPHER_SPECS["sm4-cbc"],
});

const CMS_TYPE_NAMES = Object.freeze({
  [CMS_OID.DATA]: "id-data",
  [CMS_OID.SIGNED_DATA]: "id-signedData",
  [CMS_OID.ENVELOPED_DATA]: "id-envelopedData",
  [CMS_OID.SIGNED_AND_ENVELOPED]: "id-signedAndEnvelopedData",
  [CMS_OID.DIGESTED_DATA]: "id-digestedData",
  [CMS_OID.ENCRYPTED_DATA]: "id-encryptedData",
  [CMS_OID.GM_DATA]: "GM/T 0010 data",
  [CMS_OID.GM_SIGNED_DATA]: "GM/T 0010 signedData",
  [CMS_OID.GM_ENVELOPED_DATA]: "GM/T 0010 envelopedData",
  [CMS_OID.GM_SIGNED_AND_ENVELOPED]: "GM/T 0010 signedAndEnvelopedData",
  [CMS_OID.GM_ENCRYPTED_DATA]: "GM/T 0010 encryptedData",
  "1.2.840.113549.1.9.16.1.4": "id-ct-TSTInfo",
});

// ============================================================
// 基础输入 / ASN.1 工具
// ============================================================

function bytesToBigInt(b) {
  let v = 0n;
  for (const x of b) v = (v << 8n) | BigInt(x);
  return v;
}

function compareLex(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

function parseCertMeta(certPemText) {
  const src = String(certPemText || "").trim();
  const re = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
  const certs = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    const der = b64ToBytes(m[1]);
    const root = parseTlvSlice(der);
    const tbs = root.children[0];
    const idx = tbs.children[0].tag === 0xa0 ? 1 : 0;
    const serialRaw = tbs.children[idx].raw;
    const issuerRaw = tbs.children[idx + 2].raw;
    const spki = parsePublicKeyPem(`-----BEGIN CERTIFICATE-----\n${m[1]}\n-----END CERTIFICATE-----`);
    certs.push({ der, serialRaw, issuerRaw, spki });
  }
  if (!certs.length) throw new Error("需要有效的 X.509 CERTIFICATE PEM 证书");
  return certs;
}

function decodeContentBytes(input, enc = "utf8", rawBytes = null) {
  if (rawBytes != null) {
    const u8 = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (u8.length > 0 && (enc === "binary" || !String(input || "").trim())) return u8;
  }
  const s = input instanceof Uint8Array ? input : String(input == null ? "" : input);
  if (s instanceof Uint8Array) return s;
  if (enc === "hex") return hexToBytes(s.trim().replace(/^0x/i, "").replace(/[\s:]/g, ""));
  if (enc === "base64") return b64ToBytes(s);
  return te.encode(s);
}

function decodeCmsContainerBytes(input, rawBytes = null) {
  if (rawBytes != null) {
    const u8 = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (u8.length > 0 && u8[0] === 0x30) return u8;
    if (u8.length > 0 && !String(input || "").trim()) input = tdUtf8.decode(u8);
  }
  if (input instanceof Uint8Array || ArrayBuffer.isView(input) || input instanceof ArrayBuffer) {
    const u8 = input instanceof Uint8Array
      ? input
      : ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : new Uint8Array(input);
    if (u8.length > 0 && u8[0] === 0x30) return u8;
    input = tdUtf8.decode(u8);
  }
  const src = String(input == null ? "" : input).trim();
  if (!src) throw new Error("CMS 容器输入为空（支持 DER、CMS/PKCS7 PEM、Base64 或 Hex）");
  const pemMatch = /-----BEGIN ([A-Z0-9 #_-]+)-----([\s\S]*?)-----END \1-----/.exec(src);
  if (pemMatch) return b64ToBytes(pemMatch[2]);
  const cleanHex = src.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length >= 4 && cleanHex.length % 2 === 0 && /^30/i.test(cleanHex)) {
    return hexToBytes(cleanHex);
  }
  const b = b64ToBytes(src);
  if (!b.length || b[0] !== 0x30) throw new Error("CMS 容器须为 ASN.1 SEQUENCE (0x30)");
  return b;
}

function encodeUtcTimeNow() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return derTlv(0x17, te.encode(`${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`));
}

// ============================================================
// 对称加密 & RSA / SM2 密钥传输封装
// ============================================================

function symEncrypt(cipherKey, dataBytes, key, iv) {
  const spec = CIPHER_SPECS[cipherKey];
  if (!spec) throw new Error(`不支持的内容加密算法：${cipherKey}`);
  const padded = padBytes(dataBytes, 16, "pkcs7");
  if (spec.kind === "aes") return aesEncrypt(padded, key, { mode: "CBC", iv, pad: false });
  return sm4Encrypt(padded, key, { mode: "CBC", iv, pad: false });
}

function symDecrypt(oid, ctBytes, key, iv) {
  const spec = CIPHER_BY_OID[oid];
  if (!spec) throw new Error(`不支持的内容加密算法 OID：${oid}`);
  if (key.length !== spec.keyLen) throw new Error(`${spec.label} 需要 ${spec.keyLen} 字节密钥，实际 ${key.length} 字节`);
  if (iv.length !== spec.ivLen) throw new Error(`${spec.label} 需要 ${spec.ivLen} 字节 IV，实际 ${iv.length} 字节`);
  const dec = spec.kind === "aes"
    ? aesDecrypt(ctBytes, key, { mode: "CBC", iv, pad: false })
    : sm4Decrypt(ctBytes, key, { mode: "CBC", iv, pad: false });
  return { spec, plaintext: unpadBytes(dec, 16, "pkcs7") };
}

function rsaPkcs1EncryptKey(cek, pub) {
  const k = Math.ceil(pub.n.toString(2).length / 8);
  const psLen = k - cek.length - 3;
  if (psLen < 8) throw new Error("RSA 模数太短，无法封装 CEK");
  const ps = new Uint8Array(psLen);
  let filled = 0;
  while (filled < psLen) {
    const batch = randBytes(Math.max(16, (psLen - filled) * 2));
    for (const b of batch) {
      if (b !== 0 && filled < psLen) ps[filled++] = b;
    }
  }
  const em = new Uint8Array(k);
  em[0] = 0x00;
  em[1] = 0x02;
  em.set(ps, 2);
  em[2 + psLen] = 0x00;
  em.set(cek, 3 + psLen);
  return bigToFixedBytes(modPow(bytesToBigInt(em), pub.e, pub.n), k);
}

function rsaPkcs1DecryptKey(ct, priv) {
  const k = Math.ceil(priv.n.toString(2).length / 8);
  if (ct.length !== k) throw new Error("RSA encryptedKey 长度与私钥模数不匹配");
  const cInt = bytesToBigInt(ct);
  const mInt = priv.p && priv.q && priv.dp && priv.dq && priv.qinv
    ? modPowCrt(cInt, priv.d, priv.n, priv.p, priv.q, priv.dp, priv.dq, priv.qinv)
    : modPow(cInt, priv.d, priv.n);
  const em = bigToFixedBytes(mInt, k);
  if (em[0] !== 0x00 || em[1] !== 0x02) throw new Error("RSA PKCS#1 v1.5 解封装填充无效");
  let sep = -1;
  for (let i = 2; i < k; i++) {
    if (em[i] === 0x00) { sep = i; break; }
  }
  if (sep < 10) throw new Error("RSA PKCS#1 v1.5 PS 填充不足 8 字节或缺少 0x00 分隔");
  return em.subarray(sep + 1);
}

function encodeSm2CipherDer(rawC1C3C2) {
  const x = bytesToBigInt(rawC1C3C2.subarray(1, 33));
  const y = bytesToBigInt(rawC1C3C2.subarray(33, 65));
  const c3 = rawC1C3C2.subarray(65, 97);
  const c2 = rawC1C3C2.subarray(97);
  return derRawSeq(derIntBytes(x), derIntBytes(y), derOctetBytes(c3), derOctetBytes(c2));
}

function decodeSm2CipherToRaw(encKeyBytes) {
  if (encKeyBytes[0] === 0x04) return encKeyBytes;
  const seq = parseTlvSlice(encKeyBytes);
  const ch = seq.children || [];
  if (seq.tag !== 0x30 || ch.length !== 4) throw new Error("SM2Cipher ASN.1 结构非法");
  const x = bigToFixedBytes(derBytesToBigint(ch[0].value), 32);
  const y = bigToFixedBytes(derBytesToBigint(ch[1].value), 32);
  const c3 = ch[2].value;
  const c2 = ch[3].value;
  return concatBytes(Uint8Array.of(0x04), x, y, c3, c2);
}

function buildOaepSha256AlgId() {
  const sha256Id = derRawSeq(derOidBytes(CMS_OID.SHA256));
  const mgf1Id = derRawSeq(derOidBytes(CMS_OID.MGF1), sha256Id);
  const params = derRawSeq(derExplicit(0, sha256Id), derExplicit(1, mgf1Id));
  return derRawSeq(derOidBytes(CMS_OID.RSAES_OAEP), params);
}

function resolveOaepHashKey(algParamsNode) {
  if (!algParamsNode || !algParamsNode.children?.length) return "sha1";
  const hashCont = algParamsNode.children.find((c) => c.tag === 0xa0);
  if (!hashCont?.children?.[0]?.children?.[0]) return "sha1";
  const oid = oidString(hashCont.children[0].children[0].value);
  if (oid === CMS_OID.SHA256) return "sha256";
  if (oid === CMS_OID.SHA1) return "sha1";
  throw new Error(`RSA-OAEP 暂不支持摘要 OID：${oid}（支持 SHA-1 / SHA-256）`);
}

// ============================================================
// 1. SignedData 构建 (RFC 5652 §5 / GM/T 0010 §7)
// ============================================================

async function buildSignerInfoAndDigestAlg(contentBytes, eContentTypeOid, signerCertMeta, signerKey, sm2Id = "") {
  let digestAlgOid;
  let sigAlgDer;
  let contentDigest;

  if (signerKey.kind === "sm2") {
    await ensureSmModuleReady();
    digestAlgOid = CMS_OID.SM3;
    sigAlgDer = derRawSeq(derOidBytes(PKI_OID.SM2_SM3));
    contentDigest = sm3Bytes(contentBytes);
  } else if (signerKey.kind === "rsa") {
    digestAlgOid = CMS_OID.SHA256;
    sigAlgDer = derRawSeq(derOidBytes(CMS_OID.RSA_ENCRYPTION), derNullBytes());
    contentDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", contentBytes));
  } else if (signerKey.kind === "ec") {
    const hashBits = signerKey.curveId === "p384" ? 384 : signerKey.curveId === "p521" ? 512 : 256;
    digestAlgOid = hashBits === 384 ? CMS_OID.SHA384 : hashBits === 512 ? CMS_OID.SHA512 : CMS_OID.SHA256;
    const sigOid = hashBits === 384 ? PKI_OID.ECDSA_SHA384 : hashBits === 512 ? PKI_OID.ECDSA_SHA512 : PKI_OID.ECDSA_SHA256;
    sigAlgDer = derRawSeq(derOidBytes(sigOid));
    contentDigest = new Uint8Array(await crypto.subtle.digest(`SHA-${hashBits}`, contentBytes));
  } else {
    throw new Error(`CMS SignedData 不支持的签名密钥类型：${signerKey.kind}`);
  }

  const digestAlgDer = derRawSeq(derOidBytes(digestAlgOid), derNullBytes());

  const attrCt = derRawSeq(derOidBytes(CMS_OID.ATTR_CONTENT_TYPE), derRawSet(derOidBytes(eContentTypeOid)));
  const attrTime = derRawSeq(derOidBytes(CMS_OID.ATTR_SIGNING_TIME), derRawSet(encodeUtcTimeNow()));
  const attrMd = derRawSeq(derOidBytes(CMS_OID.ATTR_MESSAGE_DIGEST), derRawSet(derOctetBytes(contentDigest)));
  const sortedAttrs = [attrCt, attrTime, attrMd].sort(compareLex);
  const signedAttrsDer = derRawSet(...sortedAttrs);

  let sigValue;
  if (signerKey.kind === "sm2") {
    const sig = sm2Sign(signedAttrsDer, signerKey.d, te.encode(sm2Id), signerKey.x, signerKey.y);
    sigValue = sigToDer(sig.r, sig.s);
  } else if (signerKey.kind === "rsa") {
    const { rsaPkcs1SignSha256 } = await import("./certIssue.js");
    sigValue = await rsaPkcs1SignSha256(signerKey, signedAttrsDer);
  } else {
    const hk = signerKey.curveId === "p384" ? "sha384" : signerKey.curveId === "p521" ? "sha512" : "sha256";
    const { r, s } = await ecdsaSignRaw(signerKey.curve, signerKey.d, signedAttrsDer, hk, "random");
    sigValue = sigToDer(r, s);
  }

  const sid = derRawSeq(signerCertMeta.issuerRaw, signerCertMeta.serialRaw);
  const signedAttrsImplicit = derImplicit(0, concatBytes(...sortedAttrs), true);

  return {
    digestAlgDer,
    sigAlgDer,
    signedAttrsDer,
    signedAttrsImplicit,
    sid,
    sigValue,
  };
}

export async function buildCmsSignedData(dataBytes, opts = {}) {
  const certs = parseCertMeta(opts.signerCertPem);
  const signerKey = parsePrivateKeyPem(opts.signerKeyPem);
  const detached = Boolean(opts.detached);
  const includeCerts = opts.includeCerts !== false;
  const eContentTypeOid = opts.eContentTypeOid || CMS_OID.DATA;

  const built = await buildSignerInfoAndDigestAlg(dataBytes, eContentTypeOid, certs[0], signerKey, opts.sm2Id ?? "");
  const signerInfo = derRawSeq(
    derIntBytes(1n),
    built.sid,
    built.digestAlgDer,
    built.signedAttrsImplicit,
    built.sigAlgDer,
    derOctetBytes(built.sigValue),
  );

  const encapContentInfo = detached
    ? derRawSeq(derOidBytes(eContentTypeOid))
    : derRawSeq(derOidBytes(eContentTypeOid), derExplicit(0, derOctetBytes(dataBytes)));

  const parts = [
    derIntBytes(1n),
    derRawSet(built.digestAlgDer),
    encapContentInfo,
  ];
  if (includeCerts) {
    parts.push(derImplicit(0, concatBytes(...certs.map((c) => c.der)), true));
  }
  parts.push(derRawSet(signerInfo));

  const signedData = derRawSeq(...parts);
  const cmsDer = derRawSeq(derOidBytes(CMS_OID.SIGNED_DATA), derExplicit(0, signedData));
  return { cmsDer, detached, digestAlgOid: oidString(parseTlvSlice(built.digestAlgDer).children[0].value) };
}

// ============================================================
// 2. EnvelopedData 构建 (RFC 5652 §6 / GM/T 0010 §8)
// ============================================================

async function buildKeyTransRecipient(recipMeta, cek, keyEncAlg = "auto") {
  const spki = recipMeta.spki;
  let keAlgDer;
  let encryptedKey;
  let methodUsed;

  if (spki.kind === "rsa") {
    const mode = keyEncAlg === "auto" ? "rsa_pkcs1" : keyEncAlg;
    if (mode === "rsa_oaep") {
      keAlgDer = buildOaepSha256AlgId();
      encryptedKey = await rsaOaepEncrypt({ n: spki.n, e: spki.e }, "sha256", cek, Uint8Array.from(randBytes(32)));
      methodUsed = "RSAES-OAEP (SHA-256)";
    } else {
      keAlgDer = derRawSeq(derOidBytes(CMS_OID.RSA_ENCRYPTION), derNullBytes());
      encryptedKey = rsaPkcs1EncryptKey(cek, spki);
      methodUsed = "RSAES-PKCS1-v1_5";
    }
  } else if (spki.kind === "sm2") {
    await ensureSmModuleReady();
    keAlgDer = derRawSeq(derOidBytes(CMS_OID.SM2_ENC));
    const { cipher } = sm2Encrypt(cek, spki.x, spki.y, null, "c1c3c2");
    encryptedKey = encodeSm2CipherDer(cipher);
    methodUsed = "SM2 (ASN.1 DER SM2Cipher)";
  } else {
    throw new Error(`EnvelopedData 接收者证书公钥仅支持 RSA 或 SM2，实际 ${spki.kind}`);
  }

  const rid = derRawSeq(recipMeta.issuerRaw, recipMeta.serialRaw);
  const ktri = derRawSeq(derIntBytes(0n), rid, keAlgDer, derOctetBytes(encryptedKey));
  return { ktri, methodUsed };
}

export async function buildCmsEnvelopedData(dataBytes, opts = {}) {
  const cipherKey = opts.cipher || "aes-256-cbc";
  const spec = CIPHER_SPECS[cipherKey];
  if (!spec) throw new Error(`不支持的内容加密算法：${cipherKey}（可选 aes-128-cbc / aes-256-cbc / sm4-cbc）`);

  const recips = parseCertMeta(opts.recipCertPem);
  const cek = Uint8Array.from(randBytes(spec.keyLen));
  const iv = Uint8Array.from(randBytes(spec.ivLen));
  const ct = symEncrypt(cipherKey, dataBytes, cek, iv);

  const ktris = [];
  const methods = [];
  for (const r of recips) {
    const built = await buildKeyTransRecipient(r, cek, opts.keyEncAlg || "auto");
    ktris.push(built.ktri);
    methods.push(built.methodUsed);
  }

  const eContentType = opts.innerContentTypeOid || CMS_OID.DATA;
  const contentEncAlgDer = derRawSeq(derOidBytes(spec.oid), derOctetBytes(iv));
  const encContentInfo = derRawSeq(derOidBytes(eContentType), contentEncAlgDer, derImplicit(0, ct));
  const envData = derRawSeq(derIntBytes(0n), derRawSet(...ktris), encContentInfo);
  const cmsDer = derRawSeq(derOidBytes(CMS_OID.ENVELOPED_DATA), derExplicit(0, envData));
  return { cmsDer, cipher: spec.label, recipientCount: recips.length, methods };
}

// ============================================================
// 3. SignedAndEnvelopedData (RFC 5652 嵌套 & GM/T 0010 SignedAndEnvelopedData)
// ============================================================

export async function buildCmsSignedAndEnveloped(dataBytes, opts = {}) {
  const style = opts.nestedStyle === "gmt0010_signed_enveloped" ? "gmt0010_signed_enveloped" : "cms_nested";
  if (style === "cms_nested") {
    const signed = await buildCmsSignedData(dataBytes, {
      signerCertPem: opts.signerCertPem,
      signerKeyPem: opts.signerKeyPem,
      detached: false,
      includeCerts: true,
      sm2Id: opts.sm2Id ?? "",
    });
    const env = await buildCmsEnvelopedData(signed.cmsDer, {
      recipCertPem: opts.recipCertPem,
      cipher: opts.cipher || "aes-256-cbc",
      keyEncAlg: opts.keyEncAlg || "auto",
      innerContentTypeOid: CMS_OID.SIGNED_DATA,
    });
    return { ...env, style: "cms_nested (EnvelopedData -> SignedData)", innerDigestAlgOid: signed.digestAlgOid };
  }

  // GM/T 0010-2012 §9 / RFC 2315 §11 SignedAndEnvelopedData
  const cipherKey = opts.cipher || "sm4-cbc";
  const spec = CIPHER_SPECS[cipherKey];
  if (!spec) throw new Error(`不支持的内容加密算法：${cipherKey}`);
  const signerCerts = parseCertMeta(opts.signerCertPem);
  const signerKey = parsePrivateKeyPem(opts.signerKeyPem);
  const recips = parseCertMeta(opts.recipCertPem);

  const cek = Uint8Array.from(randBytes(spec.keyLen));
  const iv = Uint8Array.from(randBytes(spec.ivLen));
  const ct = symEncrypt(cipherKey, dataBytes, cek, iv);

  const builtSig = await buildSignerInfoAndDigestAlg(dataBytes, CMS_OID.DATA, signerCerts[0], signerKey, opts.sm2Id ?? "");
  const encryptedDigest = symEncrypt(cipherKey, builtSig.sigValue, cek, iv);
  const signerInfo = derRawSeq(
    derIntBytes(1n),
    builtSig.sid,
    builtSig.digestAlgDer,
    builtSig.signedAttrsImplicit,
    builtSig.sigAlgDer,
    derOctetBytes(encryptedDigest),
  );

  const ktris = [];
  const methods = [];
  for (const r of recips) {
    const built = await buildKeyTransRecipient(r, cek, opts.keyEncAlg || "auto");
    ktris.push(built.ktri);
    methods.push(built.methodUsed);
  }

  const contentEncAlgDer = derRawSeq(derOidBytes(spec.oid), derOctetBytes(iv));
  const encContentInfo = derRawSeq(derOidBytes(CMS_OID.DATA), contentEncAlgDer, derImplicit(0, ct));
  const saeBody = derRawSeq(
    derIntBytes(1n),
    derRawSet(...ktris),
    derRawSet(builtSig.digestAlgDer),
    encContentInfo,
    derImplicit(0, concatBytes(...signerCerts.map((c) => c.der)), true),
    derRawSet(signerInfo),
  );
  const topOid = opts.useGmOid ? CMS_OID.GM_SIGNED_AND_ENVELOPED : CMS_OID.SIGNED_AND_ENVELOPED;
  const cmsDer = derRawSeq(derOidBytes(topOid), derExplicit(0, saeBody));
  return { cmsDer, style: `SignedAndEnvelopedData (${topOid})`, cipher: spec.label, recipientCount: recips.length, methods };
}

// ============================================================
// 4. EncryptedData (RFC 5652 §8 / GM/T 0010 §10)
// ============================================================

export function buildCmsEncryptedData(dataBytes, opts = {}) {
  const cipherKey = opts.cipher || "aes-256-cbc";
  const spec = CIPHER_SPECS[cipherKey];
  if (!spec) throw new Error(`不支持的内容加密算法：${cipherKey}`);

  let key;
  let generatedKey = false;
  if (opts.symKeyHex && String(opts.symKeyHex).trim()) {
    key = hexToBytes(String(opts.symKeyHex).trim().replace(/^0x/i, "").replace(/[\s:]/g, ""));
    if (key.length !== spec.keyLen) throw new Error(`${spec.label} 需要 ${spec.keyLen} 字节 Hex 密钥，实际 ${key.length} 字节`);
  } else {
    key = Uint8Array.from(randBytes(spec.keyLen));
    generatedKey = true;
  }
  const iv = opts.ivHex && String(opts.ivHex).trim()
    ? hexToBytes(String(opts.ivHex).trim().replace(/^0x/i, "").replace(/[\s:]/g, ""))
    : Uint8Array.from(randBytes(spec.ivLen));
  if (iv.length !== spec.ivLen) throw new Error(`IV 长度须为 ${spec.ivLen} 字节`);

  const ct = symEncrypt(cipherKey, dataBytes, key, iv);
  const contentEncAlgDer = derRawSeq(derOidBytes(spec.oid), derOctetBytes(iv));
  const eci = derRawSeq(derOidBytes(CMS_OID.DATA), contentEncAlgDer, derImplicit(0, ct));
  const ed = derRawSeq(derIntBytes(0n), eci);
  const cmsDer = derRawSeq(derOidBytes(CMS_OID.ENCRYPTED_DATA), derExplicit(0, ed));
  return { cmsDer, cipher: spec.label, keyHex: bytesToHex(key), ivHex: bytesToHex(iv), generatedKey };
}

// ============================================================
// 5. 解密 / 解封装（EnvelopedData / SignedAndEnvelopedData / EncryptedData）
// ============================================================

async function decryptRecipientKey(ktriNode, privKey) {
  const ch = ktriNode.children;
  const keAlgNode = ch[2];
  const encKeyBytes = ch[3].value;
  const algOid = oidString(keAlgNode.children[0].value);
  if (algOid === CMS_OID.RSA_ENCRYPTION) {
    if (privKey.kind !== "rsa") return null;
    return { cek: rsaPkcs1DecryptKey(encKeyBytes, privKey), method: "RSAES-PKCS1-v1_5" };
  }
  if (algOid === CMS_OID.RSAES_OAEP) {
    if (privKey.kind !== "rsa") return null;
    const hashKey = resolveOaepHashKey(keAlgNode.children[1]);
    const cek = await rsaOaepDecrypt(privKey, hashKey, encKeyBytes);
    return { cek, method: `RSAES-OAEP (${hashKey.toUpperCase()})` };
  }
  if (algOid === CMS_OID.SM2_ENC || algOid === CMS_OID.SM2_BASE) {
    if (privKey.kind !== "sm2") return null;
    await ensureSmModuleReady();
    const rawCipher = decodeSm2CipherToRaw(encKeyBytes);
    const cek = sm2Decrypt(rawCipher, privKey.d, "c1c3c2");
    return { cek, method: "SM2" };
  }
  return null;
}

export async function decryptCmsContainer(cmsInput, opts = {}) {
  const der = decodeCmsContainerBytes(cmsInput, opts.rawBytes);
  const ci = parseTlvSlice(der);
  const contentType = oidString(ci.children[0].value);
  const body = ci.children[1].children[0];

  if (contentType === CMS_OID.ENCRYPTED_DATA || contentType === CMS_OID.GM_ENCRYPTED_DATA) {
    if (!opts.symKeyHex || !String(opts.symKeyHex).trim()) {
      throw new Error("解密 CMS EncryptedData 需要提供对称密钥 Hex (symKeyHex)");
    }
    const key = hexToBytes(String(opts.symKeyHex).trim().replace(/^0x/i, "").replace(/[\s:]/g, ""));
    const eci = body.children[1];
    const algNode = eci.children[1];
    const encOid = oidString(algNode.children[0].value);
    const iv = algNode.children[1].value;
    const ctNode = eci.children.find((c) => (c.tag & 0x1f) === 0 && (c.tag & 0xc0) === 0x80);
    const ct = ctNode.children ? concatBytes(...ctNode.children.map((x) => x.value)) : ctNode.value;
    const { spec, plaintext } = symDecrypt(encOid, ct, key, iv);
    return {
      contentType,
      typeName: CMS_TYPE_NAMES[contentType] || contentType,
      cipher: spec.label,
      ivHex: bytesToHex(iv),
      plaintext,
      decodedText: finishBytesDecode(plaintext),
      innerVerification: null,
    };
  }

  if (contentType === CMS_OID.ENVELOPED_DATA || contentType === CMS_OID.GM_ENVELOPED_DATA ||
      contentType === CMS_OID.SIGNED_AND_ENVELOPED || contentType === CMS_OID.GM_SIGNED_AND_ENVELOPED) {
    if (!opts.privKeyPem || !String(opts.privKeyPem).trim()) {
      throw new Error("解封装 EnvelopedData / SignedAndEnvelopedData 需要提供接收者私钥 (privKeyPem)");
    }
    const privKey = parsePrivateKeyPem(opts.privKeyPem);
    const isSignedAndEnv = contentType === CMS_OID.SIGNED_AND_ENVELOPED || contentType === CMS_OID.GM_SIGNED_AND_ENVELOPED;
    const ch = body.children;
    // EnvelopedData: [version, originatorInfo?, recipientInfos, encryptedContentInfo, unprotectedAttrs?]
    // SignedAndEnvelopedData: [version, recipientInfos, digestAlgorithms, encryptedContentInfo, certs?, crls?, signerInfos]
    let riIdx = 1;
    if (ch[riIdx]?.tag === 0xa0) riIdx++; // optional originatorInfo
    const recipientSet = ch[riIdx];
    const eci = isSignedAndEnv ? ch[riIdx + 2] : ch[riIdx + 1];

    let cek = null;
    let method = null;
    let lastErr = null;
    for (const ri of recipientSet.children || []) {
      if (ri.tag !== 0x30) continue; // only KeyTransRecipientInfo
      try {
        const res = await decryptRecipientKey(ri, privKey);
        if (res) { cek = res.cek; method = res.method; break; }
      } catch (e) {
        lastErr = e;
      }
    }
    if (!cek) {
      throw new Error(`未能用所给私钥解封装任何 RecipientInfo${lastErr ? "：" + lastErr.message : ""}`);
    }

    const eciType = oidString(eci.children[0].value);
    const algNode = eci.children[1];
    const encOid = oidString(algNode.children[0].value);
    const iv = algNode.children[1].value;
    const ctNode = eci.children.find((c) => (c.tag & 0x1f) === 0 && (c.tag & 0xc0) === 0x80);
    const ct = ctNode.children ? concatBytes(...ctNode.children.map((x) => x.value)) : ctNode.value;
    const { spec, plaintext } = symDecrypt(encOid, ct, cek, iv);

    let innerVerification = null;
    let finalPlaintext = plaintext;
    // 若内层是 SignedData（nested EnvelopedData(SignedData)）
    if (eciType === CMS_OID.SIGNED_DATA || eciType === CMS_OID.GM_SIGNED_DATA ||
        (plaintext.length > 16 && plaintext[0] === 0x30 && isSignedDataPrefix(plaintext))) {
      try {
        const vr = await verifyCmsDer(plaintext, { requireSignedAttrs: false });
        innerVerification = {
          nestedSignedData: true,
          ok: vr.ok,
          passed: vr.passed,
          signerCount: vr.signers.length,
          reason: vr.signers.map((s) => s.reason).join("；"),
        };
        if (vr.content) finalPlaintext = vr.content;
      } catch (e) {
        innerVerification = { nestedSignedData: true, ok: false, error: e.message };
      }
    } else if (isSignedAndEnv) {
      // 解密 SignerInfo.encryptedDigest 并构造等效 SignedData 复用 cmsVerify 验签
      try {
        const signerSet = ch[ch.length - 1];
        const certsWrap = ch.slice(riIdx + 3, ch.length - 1).find((n) => n.tag === 0xa0);
        const origSigner = signerSet.children[0];
        const encSig = origSigner.children[origSigner.children.length - 1].value;
        const { plaintext: rawSig } = symDecrypt(encOid, encSig, cek, iv);
        const rebuiltSigner = derRawSeq(
          ...origSigner.children.slice(0, origSigner.children.length - 1).map((x) => x.raw),
          derOctetBytes(rawSig),
        );
        const rebuiltSd = derRawSeq(
          derIntBytes(1n),
          ch[riIdx + 1].raw,
          derRawSeq(derOidBytes(CMS_OID.DATA), derExplicit(0, derOctetBytes(plaintext))),
          ...(certsWrap ? [certsWrap.raw] : []),
          derRawSet(rebuiltSigner),
        );
        const wrappedSd = derRawSeq(derOidBytes(CMS_OID.SIGNED_DATA), derExplicit(0, rebuiltSd));
        const vr = await verifyCmsDer(wrappedSd, { requireSignedAttrs: false });
        innerVerification = {
          signedAndEnveloped: true,
          ok: vr.ok,
          passed: vr.passed,
          signerCount: vr.signers.length,
          reason: vr.signers.map((s) => s.reason).join("；"),
        };
      } catch (e) {
        innerVerification = { signedAndEnveloped: true, ok: false, error: e.message };
      }
    }

    return {
      contentType,
      typeName: CMS_TYPE_NAMES[contentType] || contentType,
      cipher: spec.label,
      keyTransportMethod: method,
      ivHex: bytesToHex(iv),
      cekHex: bytesToHex(cek),
      plaintext: finalPlaintext,
      decodedText: finishBytesDecode(finalPlaintext),
      innerVerification,
    };
  }

  throw new Error(`该 CMS 类型 (${CMS_TYPE_NAMES[contentType] || contentType}) 不支持解封装解密`);
}

function isSignedDataPrefix(u8) {
  try {
    const n = parseTlvSlice(u8);
    return n.tag === 0x30 && n.children?.[0]?.tag === 0x06 && oidString(n.children[0].value) === CMS_OID.SIGNED_DATA;
  } catch {
    return false;
  }
}

// ============================================================
// 6. CMS 深度解析器 (parseCmsContainer)
// ============================================================

export function parseCmsContainer(cmsInput, opts = {}) {
  const der = decodeCmsContainerBytes(cmsInput, opts.rawBytes);
  const ci = parseTlvSlice(der);
  const contentType = oidString(ci.children[0].value);
  const typeName = CMS_TYPE_NAMES[contentType] || contentType;
  const body = ci.children[1]?.children?.[0];
  const info = {
    byteLength: der.length,
    contentType,
    typeName,
    version: body?.children?.[0]?.tag === 0x02 ? Number(derBytesToBigint(body.children[0].value)) : null,
  };

  if (contentType === CMS_OID.SIGNED_DATA || contentType === CMS_OID.GM_SIGNED_DATA) {
    const ch = body.children;
    const digestAlgs = (ch[1].children || []).map((a) => oidString(a.children[0].value));
    const eci = ch[2];
    const eContentType = oidString(eci.children[0].value);
    const attachedNode = eci.children[1];
    const signerSet = ch[ch.length - 1];
    info.digestAlgorithms = digestAlgs;
    info.encapContentInfo = {
      eContentType,
      eContentTypeName: CMS_TYPE_NAMES[eContentType] || eContentType,
      attached: Boolean(attachedNode),
      eContentLength: attachedNode?.children?.[0]?.value?.length || 0,
    };
    info.signerCount = signerSet?.children?.length || 0;
    info.signers = (signerSet?.children || []).map((si) => {
      const sch = si.children;
      const sa = sch.find((n) => n.tag === 0xa0);
      const algOffset = sa ? 4 : 3;
      return {
        version: Number(derBytesToBigint(sch[0].value)),
        digestAlg: oidString(sch[2].children[0].value),
        hasSignedAttrs: Boolean(sa),
        signatureAlg: oidString(sch[algOffset].children[0].value),
        signatureLength: sch[algOffset + 1].value.length,
      };
    });
  } else if (contentType === CMS_OID.ENVELOPED_DATA || contentType === CMS_OID.GM_ENVELOPED_DATA ||
             contentType === CMS_OID.SIGNED_AND_ENVELOPED || contentType === CMS_OID.GM_SIGNED_AND_ENVELOPED) {
    const ch = body.children;
    const isSae = contentType === CMS_OID.SIGNED_AND_ENVELOPED || contentType === CMS_OID.GM_SIGNED_AND_ENVELOPED;
    let idx = 1;
    if (ch[idx]?.tag === 0xa0) idx++;
    const riSet = ch[idx];
    const eci = isSae ? ch[idx + 2] : ch[idx + 1];
    const algNode = eci.children[1];
    const encOid = oidString(algNode.children[0].value);
    const ctNode = eci.children.find((c) => (c.tag & 0x1f) === 0 && (c.tag & 0xc0) === 0x80);
    info.recipients = (riSet.children || []).map((ri) => ({
      version: Number(derBytesToBigint(ri.children[0].value)),
      keyEncAlg: oidString(ri.children[2].children[0].value),
      encryptedKeyLength: ri.children[3].value.length,
    }));
    info.encryptedContentInfo = {
      contentType: oidString(eci.children[0].value),
      contentEncAlg: CIPHER_BY_OID[encOid]?.label || encOid,
      contentEncOid: encOid,
      ivHex: algNode.children[1] ? bytesToHex(algNode.children[1].value) : "",
      ciphertextLength: ctNode ? (ctNode.children ? ctNode.children.reduce((s, n) => s + n.value.length, 0) : ctNode.value.length) : 0,
    };
  } else if (contentType === CMS_OID.ENCRYPTED_DATA || contentType === CMS_OID.GM_ENCRYPTED_DATA) {
    const eci = body.children[1];
    const algNode = eci.children[1];
    const encOid = oidString(algNode.children[0].value);
    const ctNode = eci.children.find((c) => (c.tag & 0x1f) === 0 && (c.tag & 0xc0) === 0x80);
    info.encryptedContentInfo = {
      contentType: oidString(eci.children[0].value),
      contentEncAlg: CIPHER_BY_OID[encOid]?.label || encOid,
      contentEncOid: encOid,
      ivHex: algNode.children[1] ? bytesToHex(algNode.children[1].value) : "",
      ciphertextLength: ctNode ? ctNode.value.length : 0,
    };
  }
  return info;
}

// ============================================================
// 输出格式化 & op 注册: cmsSignEnvelope
// ============================================================

function formatCmsOut(cmsDer, outFormat = "pem", fileName = "cms.p7m", extraLines = [], sensitive = false) {
  const b64 = bytesToB64(cmsDer);
  const pem = derToPem("CMS", cmsDer);
  const hex = bytesToHex(cmsDer);
  const textBody = outFormat === "der_hex" ? hex : outFormat === "base64" ? b64 : pem;
  const files = [
    { name: fileName, mime: "application/pkcs7-mime", bytes: cmsDer },
    { name: `${fileName}.pem`, mime: "application/x-pem-file", bytes: te.encode(pem + "\n") },
  ];
  return {
    text: [...extraLines, "", textBody].filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n"),
    files,
    sensitive,
  };
}

register({
  id: "cmsSignEnvelope",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"dataEnc"}},"output":{"run":{"owner":"operation","defaultView":"text","parameter":"outFormat"}}},
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "sign" },
  actionModes: [
    { when: { mode: "envelope" }, actionKind: "cipher", verbs: { run: "encrypt" } },
    { when: { mode: "sign_and_envelope" }, actionKind: "cipher", verbs: { run: "encrypt" } },
    { when: { mode: "encrypted_data" }, actionKind: "cipher", verbs: { run: "encrypt" } },
    { when: { mode: "decrypt_envelope" }, actionKind: "cipher", verbs: { run: "decrypt" } },
    { when: { mode: "parse" }, actionKind: "analyze", verbs: { run: "parse" } },
  ],
  tags: ["domain:cryptography", "purpose:confidentiality", "purpose:authentication"],
  cat: "asym",
  acceptsBytes: true,
  name: "CMS / PKCS#7 签名与信封构建",
  desc: "依据 RFC 5652 与 GM/T 0010-2012 构建、解封与解析 CMS/PKCS#7 容器：SignedData（RSA-SHA256 / SM2-with-SM3 / ECDSA，attached/detached）、EnvelopedData（AES-128/256-CBC / SM4-CBC + RSA PKCS#1 v1.5 / RSA-OAEP / SM2 DER 密钥传输）、SignedAndEnvelopedData（嵌套与 GM/T 0010）、EncryptedData（对称容器）及深度结构解析",
  params: [
    {
      key: "mode",
      label: "CMS 模式",
      labelKey: "op.cmsSignEnvelope.param.mode",
      type: "select",
      default: "sign",
      options: [
        { value: "sign", label: "sign — SignedData 数字签名", labelKey: "op.cmsSignEnvelope.mode.sign" },
        { value: "envelope", label: "envelope — EnvelopedData 数字信封加密", labelKey: "op.cmsSignEnvelope.mode.envelope" },
        { value: "sign_and_envelope", label: "sign_and_envelope — 签名并加密信封", labelKey: "op.cmsSignEnvelope.mode.sign_and_envelope" },
        { value: "encrypted_data", label: "encrypted_data — EncryptedData 对称加密", labelKey: "op.cmsSignEnvelope.mode.encrypted_data" },
        { value: "decrypt_envelope", label: "decrypt_envelope — 解封/解密数字信封与容器", labelKey: "op.cmsSignEnvelope.mode.decrypt_envelope" },
        { value: "parse", label: "parse — CMS/PKCS#7 ASN.1 结构解析", labelKey: "op.cmsSignEnvelope.mode.parse" },
      ],
    },
    {
      key: "dataEnc",
      label: "输入明文编码（sign/envelope/encrypted_data）",
      labelKey: "op.cmsSignEnvelope.param.dataEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.cmsSignEnvelope.dataEnc.utf8" },
        { value: "hex", label: "Hex", labelKey: "op.cmsSignEnvelope.dataEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.cmsSignEnvelope.dataEnc.base64" },
      ],
    },
    {
      key: "detached",
      label: "分离签名 detached（仅 sign 模式）",
      labelKey: "op.cmsSignEnvelope.param.detached",
      type: "bool",
      default: false,
    },
    {
      key: "cipher",
      label: "内容加密算法（信封 / EncryptedData）",
      labelKey: "op.cmsSignEnvelope.param.cipher",
      type: "select",
      default: "aes-256-cbc",
      options: [
        { value: "aes-256-cbc", label: "AES-256-CBC", labelKey: "op.cmsSignEnvelope.cipher.aes-256-cbc" },
        { value: "aes-128-cbc", label: "AES-128-CBC", labelKey: "op.cmsSignEnvelope.cipher.aes-128-cbc" },
        { value: "sm4-cbc", label: "SM4-CBC（GM/T 0010）", labelKey: "op.cmsSignEnvelope.cipher.sm4-cbc" },
      ],
    },
    {
      key: "keyEncAlg",
      label: "RSA 密钥传输填充方式（接收者为 SM2 时自动用 SM2）",
      labelKey: "op.cmsSignEnvelope.param.keyEncAlg",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "auto（RSA=PKCS#1 v1.5，SM2=SM2）", labelKey: "op.cmsSignEnvelope.keyEncAlg.auto" },
        { value: "rsa_pkcs1", label: "RSAES-PKCS1-v1_5", labelKey: "op.cmsSignEnvelope.keyEncAlg.rsa_pkcs1" },
        { value: "rsa_oaep", label: "RSAES-OAEP (SHA-256)", labelKey: "op.cmsSignEnvelope.keyEncAlg.rsa_oaep" },
      ],
    },
    {
      key: "nestedStyle",
      label: "sign_and_envelope 容器格式",
      labelKey: "op.cmsSignEnvelope.param.nestedStyle",
      type: "select",
      default: "cms_nested",
      options: [
        { value: "cms_nested", label: "RFC 5652 嵌套 EnvelopedData(SignedData)（OpenSSL 兼容）", labelKey: "op.cmsSignEnvelope.nestedStyle.cms_nested" },
        { value: "gmt0010_signed_enveloped", label: "GM/T 0010 / RFC 2315 SignedAndEnvelopedData", labelKey: "op.cmsSignEnvelope.nestedStyle.gmt0010_signed_enveloped" },
      ],
    },
    {
      acceptFile: "text",
      key: "signerCertPem",
      label: "签名者证书 PEM（sign / sign_and_envelope）",
      labelKey: "op.cmsSignEnvelope.param.signerCertPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "signerKeyPem",
      label: "签名者私钥 PEM（sign / sign_and_envelope）",
      labelKey: "op.cmsSignEnvelope.param.signerKeyPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN PRIVATE KEY----- ...",
    },
    {
      acceptFile: "text",
      key: "recipCertPem",
      label: "接收者证书 PEM（envelope / sign_and_envelope，支持多证书）",
      labelKey: "op.cmsSignEnvelope.param.recipCertPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
    },
    {
      sensitive: true,
      acceptFile: "text",
      key: "privKeyPem",
      label: "接收者解密私钥 PEM（decrypt_envelope）",
      labelKey: "op.cmsSignEnvelope.param.privKeyPem",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN PRIVATE KEY----- ...",
    },
    {
      sensitive: true,
      key: "symKeyHex",
      label: "对称密钥 Hex（encrypted_data 或 decrypt EncryptedData，16B/32B）",
      labelKey: "op.cmsSignEnvelope.param.symKeyHex",
      type: "text",
      default: "",
      placeholder: "留空则在加密时由 randSource 自动生成",
    },
    {
      key: "outFormat",
      label: "容器输出格式",
      labelKey: "op.cmsSignEnvelope.param.outFormat",
      type: "select",
      default: "pem",
      options: [
        { value: "pem", label: "PEM (-----BEGIN CMS-----)", labelKey: "op.cmsSignEnvelope.outFormat.pem" },
        { value: "der_hex", label: "DER Hex", labelKey: "op.cmsSignEnvelope.outFormat.der_hex" },
        { value: "base64", label: "Base64 DER", labelKey: "op.cmsSignEnvelope.outFormat.base64" },
      ],
    },
    {
      key: "sm2Id",
      label: "SM2 签名者标识 ID（留空=OpenSSL 3 默认，或填 1234567812345678）",
      labelKey: "op.cmsSignEnvelope.param.sm2Id",
      type: "text",
      default: "",
      placeholder: "留空=OpenSSL 3 默认；GM/T 0009 可填 1234567812345678",
    },
  ],
  run: async (text, p = {}) => {
    const mode = p?.mode || "sign";
    if (mode === "parse") {
      const info = parseCmsContainer(text, { rawBytes: p?.rawBytes });
      return JSON.stringify(info, null, 2);
    }

    if (mode === "decrypt_envelope") {
      const res = await decryptCmsContainer(text, {
        rawBytes: p?.rawBytes,
        privKeyPem: p?.privKeyPem || "",
        symKeyHex: p?.symKeyHex || "",
      });
      const decodedStr = typeof res.decodedText === "string"
        ? res.decodedText
        : (res.decodedText?.text ?? tdUtf8.decode(res.plaintext));
      const lines = [
        `CMS 解密成功：${res.typeName}`,
        `内容加密算法  : ${res.cipher} (IV=${res.ivHex})`,
        res.keyTransportMethod ? `密钥传输算法  : ${res.keyTransportMethod}` : "",
        res.innerVerification ? `内层签名核验  : ${res.innerVerification.ok ? "PASS" : "FAIL"} (${res.innerVerification.reason || res.innerVerification.error || ""})` : "",
        "",
        "── 解密明文 ──",
        decodedStr,
      ].filter((x, i, a) => !(x === "" && a[i - 1] === ""));
      return {
        text: lines.join("\n"),
        files: [{ name: "decrypted.bin", mime: "application/octet-stream", bytes: res.plaintext }],
        sensitive: true,
      };
    }

    const dataBytes = decodeContentBytes(text, p?.dataEnc || "utf8", p?.rawBytes);
    const outFormat = p?.outFormat || "pem";

    if (mode === "sign") {
      const res = await buildCmsSignedData(dataBytes, {
        signerCertPem: p?.signerCertPem || "",
        signerKeyPem: p?.signerKeyPem || "",
        detached: !!p?.detached,
        sm2Id: p?.sm2Id ?? "",
      });
      return formatCmsOut(res.cmsDer, outFormat, "signed.p7s", [
        `CMS SignedData 构建完成（${res.detached ? "detached 分离签名" : "attached 内嵌原文"}，摘要 ${res.digestAlgOid}，${res.cmsDer.length} 字节）`,
      ], false);
    }

    if (mode === "envelope") {
      const res = await buildCmsEnvelopedData(dataBytes, {
        recipCertPem: p?.recipCertPem || "",
        cipher: p?.cipher || "aes-256-cbc",
        keyEncAlg: p?.keyEncAlg || "auto",
      });
      return formatCmsOut(res.cmsDer, outFormat, "enveloped.p7m", [
        `CMS EnvelopedData 构建完成（内容=${res.cipher}，接收者=${res.recipientCount} [${res.methods.join(", ")}]，${res.cmsDer.length} 字节）`,
      ], false);
    }

    if (mode === "sign_and_envelope") {
      const res = await buildCmsSignedAndEnveloped(dataBytes, {
        signerCertPem: p?.signerCertPem || "",
        signerKeyPem: p?.signerKeyPem || "",
        recipCertPem: p?.recipCertPem || "",
        cipher: p?.cipher || "aes-256-cbc",
        keyEncAlg: p?.keyEncAlg || "auto",
        nestedStyle: p?.nestedStyle || "cms_nested",
        sm2Id: p?.sm2Id ?? "",
      });
      return formatCmsOut(res.cmsDer, outFormat, "signed_enveloped.p7m", [
        `CMS Signed & Enveloped 构建完成（格式=${res.style}，内容=${res.cipher}，接收者=${res.recipientCount} [${res.methods.join(", ")}]，${res.cmsDer.length} 字节）`,
      ], false);
    }

    if (mode === "encrypted_data") {
      const res = buildCmsEncryptedData(dataBytes, {
        cipher: p?.cipher || "aes-256-cbc",
        symKeyHex: p?.symKeyHex || "",
      });
      return formatCmsOut(res.cmsDer, outFormat, "encrypted.p7d", [
        `CMS EncryptedData 构建完成（算法=${res.cipher}，IV=${res.ivHex}，${res.cmsDer.length} 字节）`,
        res.generatedKey ? `随机生成密钥 Hex（⚠ 敏感材料）：${res.keyHex}` : "密钥来源：用户传入对称密钥",
      ], true);
    }

    throw new Error(`未知 CMS 模式：${mode}`);
  },
});
