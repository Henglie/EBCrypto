/*
 * rfc3161.js — RFC 3161 / GM/T 0033-2014 时间戳请求与响应（TSQ / TSR / TimeStampToken）解析与核验。
 *
 * 标准依据：
 *   - RFC 3161 §§2.4.1, 2.4.2（TimeStampReq, TimeStampResp, PKIStatusInfo, TSTInfo）
 *   - RFC 5816（ESSCertIDv2 / signingCertificateV2）
 *   - GM/T 0033-2014《时间戳接口规范》（SM3 + SM2-with-SM3 时间戳令牌）
 *
 * 能力边界：
 *   - 纯 JS，零 UI/DOM/网络依赖，零随机数消耗；
 *   - 复用 cmsVerify.js 验证 TimeStampToken（CMS SignedData，支持 RSA / ECDSA / SM2-with-SM3）；
 *   - 可选校验原始数据 MessageImprint 摘要与预期 Nonce；不做在线 TSA HTTP 请求或 CRL/OCSP 查询。
 */

import { register } from "./registry.js";
import { verifyCmsDer, parseCmsDer, parseCertificateBundle } from "./cmsVerify.js";
import { sha1Bytes, md5Bytes } from "./hash.js";
import { sm3Bytes } from "./hashExt.js";
import { ensureSmModuleReady } from "./smModuleGate.js";
import { oidString } from "./pemkeys.js";
import { hexToBytes, bytesToHex, b64ToBytes } from "./bytesIo.js";

const MAX_TS_BYTES = 16 * 1024 * 1024;
const tdUtf8 = new TextDecoder("utf-8", { fatal: false });
const tdAscii = new TextDecoder("latin1");
const te = new TextEncoder();

const OID = Object.freeze({
  SIGNED_DATA: "1.2.840.113549.1.7.2",
  TST_INFO: "1.2.840.113549.1.9.16.1.4",
  EKU_EXT: "2.5.29.37",
  TIME_STAMPING_EKU: "1.3.6.1.5.5.7.3.8",
  MD5: "1.2.840.113549.2.5",
  SHA1: "1.3.14.3.2.26",
  SHA224: "2.16.840.1.101.3.4.2.4",
  SHA256: "2.16.840.1.101.3.4.2.1",
  SHA384: "2.16.840.1.101.3.4.2.2",
  SHA512: "2.16.840.1.101.3.4.2.3",
  SM3: "1.2.156.10197.1.401",
});

const HASH_META = Object.freeze({
  [OID.MD5]: { key: "md5", name: "MD5", digestLen: 16, legacyWeak: true },
  [OID.SHA1]: { key: "sha1", name: "SHA-1", digestLen: 20, legacyWeak: true },
  [OID.SHA224]: { key: "sha224", name: "SHA-224", digestLen: 28, legacyWeak: false },
  [OID.SHA256]: { key: "sha256", name: "SHA-256", digestLen: 32, legacyWeak: false },
  [OID.SHA384]: { key: "sha384", name: "SHA-384", digestLen: 48, legacyWeak: false },
  [OID.SHA512]: { key: "sha512", name: "SHA-512", digestLen: 64, legacyWeak: false },
  [OID.SM3]: { key: "sm3", name: "SM3", digestLen: 32, legacyWeak: false },
});

const PKI_STATUS_NAMES = Object.freeze({
  0: "granted",
  1: "grantedWithMods",
  2: "rejection",
  3: "waiting",
  4: "revocationWarning",
  5: "revocationNotification",
});

const PKI_FAIL_BITS = Object.freeze([
  [0, "badAlg"],
  [2, "badRequest"],
  [5, "badDataFormat"],
  [14, "timeNotAvailable"],
  [15, "unacceptedPolicy"],
  [16, "unacceptedExtension"],
  [17, "addInfoNotAvailable"],
  [25, "systemFailure"],
]);

const DN_LABELS = Object.freeze({
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "0.9.2342.19200300.100.1.1": "UID",
  "0.9.2342.19200300.100.1.25": "DC",
  "1.2.840.113549.1.9.1": "emailAddress",
});

// ============================================================
// TLV 解析与原始切片保真
// ============================================================

function parseTlv(u8, off, depth, limit) {
  if (depth > 96) throw new Error("ASN.1 嵌套过深（超过 96 层）");
  if (off + 2 > limit) throw new Error(`DER 在偏移 ${off} 处被截断`);
  const tag = u8[off];
  if ((tag & 0x1f) === 0x1f) throw new Error(`不支持多字节 ASN.1 tag 0x${tag.toString(16)}`);
  const constructed = (tag & 0x20) !== 0;
  const firstLen = u8[off + 1];
  let contentStart = off + 2;
  let len = firstLen;
  if (firstLen === 0x80) {
    if (!constructed) throw new Error(`原始 TLV (0x${tag.toString(16)}) 不允许不定长编码`);
    const children = [];
    let q = contentStart;
    while (true) {
      if (q + 2 > limit) throw new Error("不定长 BER 构造缺少 EOC 结束符 00 00");
      if (u8[q] === 0 && u8[q + 1] === 0) { q += 2; break; }
      const c = parseTlv(u8, q, depth + 1, limit);
      children.push(c);
      q = c.end;
    }
    return { tag, constructed, indefinite: true, start: off, end: q, raw: u8.subarray(off, q), value: u8.subarray(contentStart, q - 2), children };
  }
  if (firstLen & 0x80) {
    const n = firstLen & 0x7f;
    if (n === 0 || n > 4 || contentStart + n > limit) throw new Error(`TLV 长度字段非法或越界（偏移 ${off}）`);
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + u8[contentStart + i];
    contentStart += n;
  }
  const end = contentStart + len;
  if (end > limit) throw new Error(`TLV 内容长度 ${len} 越界（偏移 ${off}）`);
  const value = u8.subarray(contentStart, end);
  const raw = u8.subarray(off, end);
  const node = { tag, constructed, indefinite: false, start: off, end, raw, value, children: null };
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

function parseRootDer(u8, label = "RFC 3161 数据") {
  if (!(u8 instanceof Uint8Array) || u8.length === 0) throw new Error(`${label}为空`);
  if (u8.length > MAX_TS_BYTES) throw new Error(`${label}超过 ${MAX_TS_BYTES} 字节上限`);
  const root = parseTlv(u8, 0, 0, u8.length);
  if (root.end !== u8.length) {
    throw new Error(`${label}末尾存在 ${u8.length - root.end} 字节多余数据`);
  }
  return root;
}

function bytesToBigIntSigned(bytes) {
  if (!bytes || !bytes.length) throw new Error("INTEGER 字节为空");
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  if (bytes[0] & 0x80) {
    v -= 1n << BigInt(bytes.length * 8);
  }
  return v;
}

function formatInt(bytes) {
  const value = bytesToBigIntSigned(bytes);
  const hex = "0x" + bytesToHex(bytes);
  return {
    value,
    dec: value.toString(10),
    hex,
    rawHex: bytesToHex(bytes),
  };
}

function parseGeneralizedTime(node) {
  if (!node || node.tag !== 0x18) throw new Error("genTime 不是 ASN.1 GeneralizedTime (0x18)");
  const raw = tdAscii.decode(node.value);
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.(\d+))?(Z|[+-]\d{4})$/.exec(raw);
  if (!m) throw new Error(`GeneralizedTime 格式非法：${raw}`);
  let ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  if (m[7]) ms += Math.round(parseFloat("0." + m[7]) * 1000);
  if (m[8] !== "Z") {
    const om = ((+m[8].slice(1, 3)) * 60 + (+m[8].slice(3, 5))) * 60000;
    ms += m[8][0] === "+" ? -om : om;
  }
  return {
    raw,
    ms,
    iso: new Date(ms).toISOString(),
  };
}

function parseStringValue(node) {
  if (!node) return "";
  if (node.tag === 0x1e) {
    let s = "";
    for (let i = 0; i + 1 < node.value.length; i += 2) {
      s += String.fromCharCode((node.value[i] << 8) | node.value[i + 1]);
    }
    return s;
  }
  return tdUtf8.decode(node.value);
}

function parseName(node) {
  if (!node || node.tag !== 0x30 || !node.children) return "(invalid Name)";
  const rdns = [];
  for (const setNode of node.children) {
    if (setNode.tag !== 0x31 || !setNode.children) continue;
    const atvs = [];
    for (const seq of setNode.children) {
      if (seq.tag !== 0x30 || !seq.children || seq.children.length < 2) continue;
      const oid = oidString(seq.children[0].value);
      const label = DN_LABELS[oid] || oid;
      const val = parseStringValue(seq.children[1]);
      atvs.push(`${label}=${val}`);
    }
    if (atvs.length) rdns.push(atvs.join("+"));
  }
  return rdns.join(", ") || "(empty Name)";
}

function parseGeneralName(node) {
  if (!node) return null;
  const tag = node.tag;
  const num = tag & 0x1f;
  if (num === 4) {
    const inner = node.children && node.children[0] ? node.children[0] : parseRootDer(node.value, "TSA directoryName");
    return { type: "directoryName", value: parseName(inner), summary: `DirName: ${parseName(inner)}` };
  }
  if (num === 1 || num === 2 || num === 6) {
    const typeName = num === 1 ? "rfc822Name" : num === 2 ? "dNSName" : "uniformResourceIdentifier";
    const s = tdAscii.decode(node.value);
    return { type: typeName, value: s, summary: `${typeName}: ${s}` };
  }
  if (num === 7) {
    let ip = bytesToHex(node.value);
    if (node.value.length === 4) ip = Array.from(node.value).join(".");
    else if (node.value.length === 16) {
      const parts = [];
      for (let i = 0; i < 16; i += 2) parts.push(((node.value[i] << 8) | node.value[i + 1]).toString(16));
      ip = parts.join(":");
    }
    return { type: "iPAddress", value: ip, summary: `iPAddress: ${ip}` };
  }
  if (num === 8) {
    const oid = oidString(node.value);
    return { type: "registeredID", value: oid, summary: `registeredID: ${oid}` };
  }
  return { type: `tag[${num}]`, value: bytesToHex(node.value), summary: `tag[${num}]: 0x${bytesToHex(node.value)}` };
}

function parseExtensions(nodes) {
  if (!nodes || !nodes.length) return [];
  const exts = [];
  for (const e of nodes) {
    if (e.tag !== 0x30 || !e.children || e.children.length < 2 || e.children[0].tag !== 0x06) continue;
    const oid = oidString(e.children[0].value);
    let idx = 1;
    let critical = false;
    if (e.children[idx] && e.children[idx].tag === 0x01) {
      critical = e.children[idx].value[0] !== 0;
      idx++;
    }
    const oct = e.children[idx];
    exts.push({
      oid,
      critical,
      valueHex: oct ? bytesToHex(oct.value) : "",
    });
  }
  return exts;
}

function parseMessageImprint(node) {
  if (!node || node.tag !== 0x30 || !node.children || node.children.length !== 2) {
    throw new Error("MessageImprint 结构非法（应为 SEQUENCE { hashAlgorithm, hashedMessage }）");
  }
  const [algNode, msgNode] = node.children;
  if (algNode.tag !== 0x30 || !algNode.children?.length || algNode.children[0].tag !== 0x06) {
    throw new Error("MessageImprint.hashAlgorithm 非法");
  }
  if (msgNode.tag !== 0x04) throw new Error("MessageImprint.hashedMessage 须为 OCTET STRING");
  const algOid = oidString(algNode.children[0].value);
  const meta = HASH_META[algOid] || { key: null, name: algOid, digestLen: null, legacyWeak: false };
  return {
    hashAlgorithm: {
      oid: algOid,
      name: meta.name,
      key: meta.key,
      expectedBytes: meta.digestLen,
      legacyWeak: meta.legacyWeak,
    },
    hashedMessageHex: bytesToHex(msgNode.value),
    hashedMessageBytes: Uint8Array.from(msgNode.value),
  };
}

// ============================================================
// TSQ / TSR / TSTInfo 结构解析
// ============================================================

function parseTimeStampReq(root) {
  const ch = root.children || [];
  if (ch.length < 2) throw new Error("TimeStampReq 字段不足");
  if (ch[0].tag !== 0x02) throw new Error("TimeStampReq.version 须为 INTEGER");
  const version = Number(bytesToBigIntSigned(ch[0].value));
  const messageImprint = parseMessageImprint(ch[1]);
  let idx = 2;
  let reqPolicy = null;
  let nonce = null;
  let certReq = false;
  let extensions = [];
  if (ch[idx] && ch[idx].tag === 0x06) {
    reqPolicy = oidString(ch[idx].value);
    idx++;
  }
  if (ch[idx] && ch[idx].tag === 0x02) {
    nonce = formatInt(ch[idx].value);
    idx++;
  }
  if (ch[idx] && ch[idx].tag === 0x01) {
    certReq = ch[idx].value[0] !== 0;
    idx++;
  }
  if (ch[idx] && ch[idx].tag === 0xa0) {
    const kids = ch[idx].children || [];
    const extNodes = kids.length === 1 && kids[0].tag === 0x30 && kids[0].children?.[0]?.tag === 0x30
      ? kids[0].children
      : kids;
    extensions = parseExtensions(extNodes);
    idx++;
  }
  if (idx !== ch.length) throw new Error("TimeStampReq 含未预期尾随字段");
  return {
    version,
    messageImprint,
    reqPolicy,
    nonce,
    certReq,
    extensions,
  };
}

function parsePkiStatusInfo(node) {
  if (!node || node.tag !== 0x30 || !node.children || !node.children.length) {
    throw new Error("PKIStatusInfo 结构非法");
  }
  const ch = node.children;
  if (ch[0].tag !== 0x02) throw new Error("PKIStatusInfo.status 须为 INTEGER");
  const status = Number(bytesToBigIntSigned(ch[0].value));
  const statusName = PKI_STATUS_NAMES[status] || `unknown(${status})`;
  const statusString = [];
  let failInfo = null;
  for (let i = 1; i < ch.length; i++) {
    const c = ch[i];
    if (c.tag === 0x30 && c.children) {
      for (const s of c.children) statusString.push(parseStringValue(s));
    } else if (c.tag === 0x03 && c.value.length >= 1) {
      const data = c.value.subarray(1);
      const flags = [];
      for (const [bit, label] of PKI_FAIL_BITS) {
        const bi = bit >> 3;
        if (bi < data.length && ((data[bi] >> (7 - (bit & 7))) & 1) === 1) flags.push(label);
      }
      failInfo = { hex: bytesToHex(data), flags };
    }
  }
  return { status, statusName, statusString, failInfo };
}

function parseAccuracy(node) {
  if (!node || node.tag !== 0x30) throw new Error("TSTInfo.accuracy 须为 SEQUENCE");
  let seconds = null;
  let millis = null;
  let micros = null;
  for (const c of node.children || []) {
    if (c.tag === 0x02) seconds = Number(bytesToBigIntSigned(c.value));
    else if (c.tag === 0x80) millis = Number(bytesToBigIntSigned(c.value));
    else if (c.tag === 0x81) micros = Number(bytesToBigIntSigned(c.value));
  }
  const parts = [];
  if (seconds != null) parts.push(`${seconds}s`);
  if (millis != null) parts.push(`${millis}ms`);
  if (micros != null) parts.push(`${micros}us`);
  return { seconds, millis, micros, summary: parts.join(" ") || "0s" };
}

function parseTstInfoDer(derBytes) {
  const root = parseRootDer(derBytes, "TSTInfo");
  if (root.tag !== 0x30 || !root.children || root.children.length < 5) {
    throw new Error("TSTInfo 结构非法（RFC 3161 §2.4.2 至少 5 个字段）");
  }
  const ch = root.children;
  if (ch[0].tag !== 0x02) throw new Error("TSTInfo.version 须为 INTEGER");
  if (ch[1].tag !== 0x06) throw new Error("TSTInfo.policy 须为 OID");
  if (ch[3].tag !== 0x02) throw new Error("TSTInfo.serialNumber 须为 INTEGER");

  const version = Number(bytesToBigIntSigned(ch[0].value));
  const policy = oidString(ch[1].value);
  const messageImprint = parseMessageImprint(ch[2]);
  const serialNumber = formatInt(ch[3].value);
  const genTime = parseGeneralizedTime(ch[4]);

  let accuracy = null;
  let ordering = false;
  let nonce = null;
  let tsa = null;
  let extensions = [];

  for (let i = 5; i < ch.length; i++) {
    const c = ch[i];
    if (c.tag === 0x30 && accuracy == null) {
      accuracy = parseAccuracy(c);
    } else if (c.tag === 0x01) {
      ordering = c.value[0] !== 0;
    } else if (c.tag === 0x02) {
      nonce = formatInt(c.value);
    } else if (c.tag === 0xa0) {
      const gn = c.children && c.children[0] ? c.children[0] : parseRootDer(c.value, "TSTInfo.tsa");
      tsa = parseGeneralName(gn);
    } else if (c.tag === 0xa1) {
      const kids = c.children || [];
      const extNodes = kids.length === 1 && kids[0].tag === 0x30 && kids[0].children?.[0]?.tag === 0x30
        ? kids[0].children
        : kids;
      extensions = parseExtensions(extNodes);
    } else {
      throw new Error(`TSTInfo 含未预期字段 tag 0x${c.tag.toString(16)}`);
    }
  }

  return {
    version,
    policy,
    messageImprint,
    serialNumber,
    genTime,
    accuracy,
    ordering,
    nonce,
    tsa,
    extensions,
  };
}

// ============================================================
// 输入解码（DER / PEM / Base64 / Hex）与摘要核对
// ============================================================

function decodeTsBytes(input, rawBytes = null) {
  if (rawBytes != null) {
    const u8 = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (u8.length > 0 && u8[0] === 0x30) {
      return { der: u8, inputFormat: "binary-der" };
    }
    if (u8.length > 0 && (input == null || input === "")) {
      input = tdUtf8.decode(u8);
    }
  }
  if (input instanceof Uint8Array || ArrayBuffer.isView(input) || input instanceof ArrayBuffer) {
    const u8 = input instanceof Uint8Array
      ? input
      : ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : new Uint8Array(input);
    if (u8.length > 0 && u8[0] === 0x30) return { der: u8, inputFormat: "binary-der" };
    input = tdUtf8.decode(u8);
  }
  const src = String(input == null ? "" : input).trim();
  if (!src) throw new Error("输入为空：请提供 DER 二进制、PEM、Base64 或 Hex 编码的时间戳请求/响应");

  const pemMatch = /-----BEGIN ([A-Z0-9 #_-]+)-----([\s\S]*?)-----END \1-----/.exec(src);
  if (pemMatch) {
    const b64 = pemMatch[2].replace(/\s+/g, "");
    const der = b64ToBytes(b64);
    if (!der.length || der[0] !== 0x30) throw new Error(`PEM(${pemMatch[1]}) 内容不是 ASN.1 DER SEQUENCE`);
    return { der, inputFormat: `pem(${pemMatch[1]})` };
  }
  if (src.includes("-----BEGIN")) {
    throw new Error("PEM 块不完整或 BEGIN/END 标签不一致");
  }

  const hexClean = src.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length >= 4 && hexClean.length % 2 === 0 && /^30/i.test(hexClean)) {
    return { der: hexToBytes(hexClean), inputFormat: "hex" };
  }

  try {
    const der = b64ToBytes(src);
    if (der.length > 0 && der[0] === 0x30) return { der, inputFormat: "base64" };
  } catch { /* fall through */ }

  if (/^[0-9a-fA-F]+$/.test(hexClean)) {
    throw new Error("Hex 输入不是 ASN.1 SEQUENCE（首字节应为 0x30）或长度为奇数");
  }
  throw new Error("无法将输入解析为 RFC 3161 ASN.1 DER（支持 DER/PEM/Base64/Hex）");
}

function decodeDataParam(data, enc = "utf8") {
  if (data == null || data === "") return null;
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  const s = String(data);
  if (enc === "hex") {
    const clean = s.trim().replace(/^0x/i, "").replace(/[\s:]/g, "");
    return hexToBytes(clean);
  }
  if (enc === "base64") return b64ToBytes(s);
  return te.encode(s);
}

async function computeImprintDigest(algOid, dataBytes) {
  if (algOid === OID.MD5) return md5Bytes(dataBytes);
  if (algOid === OID.SHA1) return sha1Bytes(dataBytes);
  if (algOid === OID.SM3) {
    await ensureSmModuleReady();
    return sm3Bytes(dataBytes);
  }
  const meta = HASH_META[algOid];
  if (!meta || meta.key === "sha224") {
    throw new Error(`不支持用于 MessageImprint 校验的摘要算法 OID：${algOid}`);
  }
  const subtleName = meta.name; // SHA-256 / SHA-384 / SHA-512
  if (!globalThis.crypto?.subtle) throw new Error("当前环境缺少 WebCrypto SubtleCrypto");
  return new Uint8Array(await crypto.subtle.digest(subtleName, dataBytes));
}

function normalizeNonceBigInt(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return null;
  if (/^0x/i.test(s)) return BigInt(s);
  if (/^[0-9]+$/.test(s)) return BigInt(s);
  if (/^[0-9a-fA-F]+$/.test(s)) return BigInt("0x" + s);
  throw new Error(`预期 Nonce 格式非法：${s}`);
}

function checkTsaCertEku(certObj) {
  if (!certObj || !certObj.der) return null;
  const certRoot = parseRootDer(certObj.der, "TSA Certificate");
  const tbs = certRoot.children?.[0];
  const extWrap = (tbs?.children || []).find((c) => c.tag === 0xa3);
  const extList = extWrap?.children?.[0]?.children || [];
  for (const e of extList) {
    if (!e.children?.length || e.children[0].tag !== 0x06) continue;
    if (oidString(e.children[0].value) !== OID.EKU_EXT) continue;
    let idx = 1;
    let critical = false;
    if (e.children[idx]?.tag === 0x01) {
      critical = e.children[idx].value[0] !== 0;
      idx++;
    }
    const oct = e.children[idx];
    if (!oct || oct.tag !== 0x04) break;
    const seq = parseRootDer(oct.value, "EKU");
    const oids = (seq.children || []).filter((n) => n.tag === 0x06).map((n) => oidString(n.value));
    return {
      present: true,
      critical,
      oids,
      hasTimeStamping: oids.includes(OID.TIME_STAMPING_EKU),
    };
  }
  return { present: false, critical: false, hasTimeStamping: false };
}

function detectContainerKind(root) {
  const ch = root.children || [];
  if (root.tag !== 0x30 || !ch.length) throw new Error("根对象不是 ASN.1 SEQUENCE");
  if (ch[0].tag === 0x06 && oidString(ch[0].value) === OID.SIGNED_DATA) {
    return "TimeStampToken";
  }
  if (ch[0].tag === 0x30 && ch[0].children?.length && ch[0].children[0].tag === 0x02) {
    return "TimeStampResp";
  }
  if (ch[0].tag === 0x02 && ch[1]?.tag === 0x06 && ch[2]?.tag === 0x30 && ch[4]?.tag === 0x18) {
    return "TSTInfo";
  }
  if (ch[0].tag === 0x02 && ch[1]?.tag === 0x30) {
    return "TimeStampReq";
  }
  throw new Error("输入不是合法的 RFC 3161 TimeStampReq / TimeStampResp / TimeStampToken / TSTInfo");
}

// ============================================================
// 主解析与验证 API
// ============================================================

/**
 * 解析并可选验证 RFC 3161 / GM/T 0033-2014 时间戳请求、响应或令牌。
 *
 * @param {Uint8Array|string} bytes
 * @param {object} [opts]
 * @returns {Promise<object>}
 */
export async function parseTimestampToken(bytes, opts = {}) {
  const { der, inputFormat } = decodeTsBytes(bytes, opts.rawBytes);
  const root = parseRootDer(der, "RFC 3161 消息");
  const kind = detectContainerKind(root);
  const warnings = [];
  const errors = [];

  let statusInfo = null;
  let req = null;
  let tstInfo = null;
  let tokenDer = null;
  let cmsVerification = null;
  let tsaEkuCheck = null;
  let signatureVerified = null;

  if (kind === "TimeStampReq") {
    req = parseTimeStampReq(root);
    if (req.messageImprint.hashAlgorithm.legacyWeak) {
      warnings.push(`MessageImprint 使用了已淘汰/弱哈希算法：${req.messageImprint.hashAlgorithm.name}`);
    }
    if (req.messageImprint.hashAlgorithm.expectedBytes != null &&
        req.messageImprint.hashedMessageBytes.length !== req.messageImprint.hashAlgorithm.expectedBytes) {
      errors.push(`MessageImprint 摘要长度 ${req.messageImprint.hashedMessageBytes.length}B 与 ${req.messageImprint.hashAlgorithm.name} (${req.messageImprint.hashAlgorithm.expectedBytes}B) 不符`);
    }
  } else if (kind === "TSTInfo") {
    tstInfo = parseTstInfoDer(root.raw);
    warnings.push("输入为裸 TSTInfo（未包封在 CMS SignedData 中，无签名可供验证）");
  } else {
    if (kind === "TimeStampResp") {
      statusInfo = parsePkiStatusInfo(root.children[0]);
      if (root.children.length > 2) throw new Error("TimeStampResp 含多余顶层字段");
      if (root.children[1]) {
        tokenDer = Uint8Array.from(root.children[1].raw);
      } else if (statusInfo.status <= 1) {
        errors.push(`PKIStatus=${statusInfo.statusName}，但缺少 timeStampToken`);
      } else {
        errors.push(`TSA 拒绝/未签发时间戳：status=${statusInfo.statusName}${statusInfo.statusString.length ? " (" + statusInfo.statusString.join("; ") + ")" : ""}`);
      }
    } else {
      tokenDer = Uint8Array.from(root.raw);
    }

    if (tokenDer) {
      const cms = parseCmsDer(tokenDer);
      if (cms.eContentType !== OID.TST_INFO) {
        throw new Error(`SignedData eContentType 应为 id-ct-TSTInfo (${OID.TST_INFO})，实际 ${cms.eContentType}`);
      }
      if (!cms.eContent || !cms.eContent.length) {
        throw new Error("TimeStampToken 的 SignedData 缺少内嵌 TSTInfo 内容");
      }
      tstInfo = parseTstInfoDer(cms.eContent);

      if (tstInfo.messageImprint.hashAlgorithm.legacyWeak) {
        warnings.push(`TSTInfo MessageImprint 使用弱哈希算法：${tstInfo.messageImprint.hashAlgorithm.name}`);
      }
      if (tstInfo.messageImprint.hashAlgorithm.expectedBytes != null &&
          tstInfo.messageImprint.hashedMessageBytes.length !== tstInfo.messageImprint.hashAlgorithm.expectedBytes) {
        errors.push(`TSTInfo MessageImprint 长度 ${tstInfo.messageImprint.hashedMessageBytes.length}B 与 ${tstInfo.messageImprint.hashAlgorithm.name} (${tstInfo.messageImprint.hashAlgorithm.expectedBytes}B) 不符`);
      }

      const verifySig = opts.verifySig !== false;
      if (verifySig) {
        const extraCerts = opts.tsaCert ? parseCertificateBundle(opts.tsaCert) : [];
        const cmsRes = await verifyCmsDer(tokenDer, {
          extraCerts,
          requireSignedAttrs: opts.requireSignedAttrs !== false,
        });
        signatureVerified = cmsRes.ok;
        cmsVerification = {
          ok: cmsRes.ok,
          passed: cmsRes.passed,
          signerCount: cmsRes.signers.length,
          warnings: cmsRes.warnings,
          signers: cmsRes.signers.map((s) => ({
            index: s.index,
            ok: s.ok,
            digestLabel: s.digestLabel,
            sigAlgLabel: s.sigAlgLabel || null,
            reason: s.reason,
            errors: s.errors,
            warnings: s.warnings,
            subject: s.cert ? s.cert.subject : null,
            serial: s.cert ? s.cert.serial : null,
            certSource: s.certSource || null,
          })),
        };
        if (!cmsRes.ok) {
          for (const s of cmsRes.signers) {
            if (!s.ok) errors.push(`Signer #${s.index} 验签失败：${s.reason}`);
          }
        } else if (cmsRes.signers[0]?.cert) {
          tsaEkuCheck = checkTsaCertEku(cmsRes.signers[0].cert);
          if (tsaEkuCheck && !tsaEkuCheck.hasTimeStamping) {
            warnings.push("TSA 签名者证书 EKU 缺少 id-kp-timeStamping (1.3.6.1.5.5.7.3.8)（RFC 3161 §2.3 要求）");
          } else if (tsaEkuCheck && !tsaEkuCheck.critical) {
            warnings.push("TSA 签名者证书 id-kp-timeStamping EKU 未标记 critical（RFC 3161 §2.3 建议 critical）");
          }
        }
      }
    }
  }

  // 可选原文摘要核对
  const targetImprint = req ? req.messageImprint : tstInfo ? tstInfo.messageImprint : null;
  let imprintCheck = null;
  const dataBytes = opts.dataBytes instanceof Uint8Array
    ? opts.dataBytes
    : decodeDataParam(opts.data, opts.dataEnc || "utf8");
  if (dataBytes != null && targetImprint) {
    const actualDigest = await computeImprintDigest(targetImprint.hashAlgorithm.oid, dataBytes);
    const actualHex = bytesToHex(actualDigest);
    const match = actualHex === targetImprint.hashedMessageHex;
    imprintCheck = {
      checked: true,
      match,
      dataLength: dataBytes.length,
      hashAlg: targetImprint.hashAlgorithm.name,
      expectedHex: targetImprint.hashedMessageHex,
      computedHex: actualHex,
    };
    if (!match) {
      errors.push(`MessageImprint 摘要不匹配（${targetImprint.hashAlgorithm.name}）：预期 ${targetImprint.hashedMessageHex}，原文实算 ${actualHex}`);
    }
  }

  // 可选 Nonce 核对
  let nonceCheck = null;
  const wantNonce = normalizeNonceBigInt(opts.expectedNonce);
  if (wantNonce != null) {
    const gotNonce = req ? req.nonce : tstInfo ? tstInfo.nonce : null;
    if (!gotNonce) {
      nonceCheck = { checked: true, match: false, expected: wantNonce.toString(), actual: null };
      errors.push("要求校验 Nonce，但消息未携带 nonce 字段");
    } else {
      const match = gotNonce.value === wantNonce;
      nonceCheck = { checked: true, match, expected: "0x" + wantNonce.toString(16), actual: gotNonce.hex };
      if (!match) errors.push(`Nonce 不匹配：预期 ${nonceCheck.expected}，实际 ${gotNonce.hex}`);
    }
  }

  const ok = errors.length === 0 && (kind === "TimeStampReq" ? true : signatureVerified !== false);

  return {
    ok,
    kind,
    inputFormat,
    byteLength: der.length,
    statusInfo,
    req,
    tstInfo,
    signatureVerified,
    tsaEkuCheck,
    cmsVerification,
    imprintCheck,
    nonceCheck,
    warnings,
    errors,
  };
}

function formatImprintLines(lines, mi, indent = "") {
  lines.push(`${indent}摘要算法        : ${mi.hashAlgorithm.name} (${mi.hashAlgorithm.oid})${mi.hashAlgorithm.legacyWeak ? " [弱哈希告警]" : ""}`);
  lines.push(`${indent}MessageImprint  : ${mi.hashedMessageHex}`);
}

function formatTsReport(res) {
  const L = [];
  L.push(`RFC 3161 / GM/T 0033-2014 时间戳${res.kind === "TimeStampReq" ? "请求" : "响应"}分析`);
  L.push(`总体结论        : ${res.ok ? "PASS（结构与核验通过）" : "FAIL（存在校验错误）"}`);
  L.push(`报文类型        : ${res.kind}（输入格式：${res.inputFormat}，${res.byteLength} 字节）`);

  if (res.statusInfo) {
    const s = res.statusInfo;
    L.push("");
    L.push("── PKIStatusInfo ──");
    L.push(`状态码          : ${s.status} (${s.statusName})`);
    if (s.statusString.length) L.push(`状态说明        : ${s.statusString.join(" | ")}`);
    if (s.failInfo) L.push(`失败位 (failInfo): 0x${s.failInfo.hex}${s.failInfo.flags.length ? ` [${s.failInfo.flags.join(", ")}]` : ""}`);
  }

  if (res.req) {
    const r = res.req;
    L.push("");
    L.push("── TimeStampReq (TSQ) ──");
    L.push(`version         : v${r.version}`);
    formatImprintLines(L, r.messageImprint);
    L.push(`reqPolicy       : ${r.reqPolicy || "(未指定)"}`);
    L.push(`nonce           : ${r.nonce ? `${r.nonce.hex} (${r.nonce.dec})` : "(无)"}`);
    L.push(`certReq         : ${r.certReq}`);
    L.push(`extensions      : ${r.extensions.length ? r.extensions.map((e) => `${e.oid}${e.critical ? "(critical)" : ""}`).join(", ") : "(无)"}`);
  }

  if (res.tstInfo) {
    const t = res.tstInfo;
    L.push("");
    L.push("── TSTInfo ──");
    L.push(`version         : v${t.version}`);
    L.push(`policy OID      : ${t.policy}`);
    formatImprintLines(L, t.messageImprint);
    L.push(`serialNumber    : ${t.serialNumber.hex} (${t.serialNumber.dec})`);
    L.push(`genTime         : ${t.genTime.iso} (ASN.1: ${t.genTime.raw})`);
    L.push(`accuracy        : ${t.accuracy ? t.accuracy.summary : "(未指定)"}`);
    L.push(`ordering        : ${t.ordering}`);
    L.push(`nonce           : ${t.nonce ? `${t.nonce.hex} (${t.nonce.dec})` : "(无)"}`);
    L.push(`tsa             : ${t.tsa ? t.tsa.summary : "(无)"}`);
    L.push(`extensions      : ${t.extensions.length ? t.extensions.map((e) => `${e.oid}${e.critical ? "(critical)" : ""}`).join(", ") : "(无)"}`);
  }

  if (res.cmsVerification) {
    const cv = res.cmsVerification;
    L.push("");
    L.push("── CMS SignedData 签名验证 ──");
    L.push(`验签结论        : ${cv.ok ? "PASS" : "FAIL"} (${cv.passed}/${cv.signerCount} 签名者通过)`);
    for (const s of cv.signers) {
      L.push(`  Signer #${s.index}     : ${s.ok ? "PASS" : "FAIL"} | 摘要=${s.digestLabel || "?"} | ${s.subject || "(缺证书)"}`);
      if (!s.ok) L.push(`    原因        : ${s.reason}`);
    }
    if (res.tsaEkuCheck) {
      L.push(`TSA EKU 检查    : ${res.tsaEkuCheck.hasTimeStamping ? `含 id-kp-timeStamping (critical=${res.tsaEkuCheck.critical})` : "缺少 id-kp-timeStamping"}`);
    }
  }

  if (res.imprintCheck) {
    const ic = res.imprintCheck;
    L.push("");
    L.push("── MessageImprint 原文对比 ──");
    L.push(`对比结果        : ${ic.match ? "MATCH ✓" : "MISMATCH ✗"} (${ic.hashAlg}, ${ic.dataLength} 字节)`);
    L.push(`令牌摘要        : ${ic.expectedHex}`);
    L.push(`原文实算        : ${ic.computedHex}`);
  }

  if (res.nonceCheck) {
    L.push(`Nonce 校验      : ${res.nonceCheck.match ? "MATCH ✓" : "MISMATCH ✗"} (期望 ${res.nonceCheck.expected}，实际 ${res.nonceCheck.actual || "无"})`);
  }

  if (res.warnings.length) {
    L.push("");
    L.push("── 告警 (WARN) ──");
    for (const w of res.warnings) L.push(`  ! ${w}`);
  }
  if (res.errors.length) {
    L.push("");
    L.push("── 错误 (ERROR) ──");
    for (const e of res.errors) L.push(`  ✗ ${e}`);
  }
  return L.join("\n");
}

register({
  id: "timestampTokenParse",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:cryptography", "purpose:authentication", "data:binary"],
  cat: "asym",
  acceptsBytes: true,
  name: "RFC 3161 / GM/T 0033 时间戳解析",
  desc: "解析与核验 RFC 3161 / GM/T 0033-2014 时间戳请求（TSQ: TimeStampReq）与响应（TSR: TimeStampResp / TimeStampToken / TSTInfo），支持 DER/PEM/Base64/Hex 自动识别；复用 CMS SignedData 验签（RSA/ECDSA/SM2-with-SM3），检查 TSA EKU（id-kp-timeStamping）与可选原文 MessageImprint / Nonce 匹配",
  params: [
    {
      key: "data",
      label: "原始数据（可选，用于核对 MessageImprint）",
      labelKey: "op.timestampTokenParse.param.data",
      type: "textarea",
      default: "",
      placeholder: "留空仅解析与验签；填写则重算摘要核对 hashedMessage",
    },
    {
      key: "dataEnc",
      label: "原始数据编码",
      labelKey: "op.timestampTokenParse.param.dataEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.timestampTokenParse.dataEnc.utf8" },
        { value: "hex", label: "Hex", labelKey: "op.timestampTokenParse.dataEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.timestampTokenParse.dataEnc.base64" },
      ],
    },
    {
      key: "verifySig",
      label: "验证 TimeStampToken CMS 签名",
      labelKey: "op.timestampTokenParse.param.verifySig",
      type: "bool",
      default: true,
    },
    {
      acceptFile: "text",
      key: "tsaCert",
      label: "补充 TSA 证书 PEM（令牌未内嵌证书时使用）",
      labelKey: "op.timestampTokenParse.param.tsaCert",
      type: "textarea",
      default: "",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
    },
    {
      key: "expectedNonce",
      label: "预期 Nonce（可选，Hex 或十进制）",
      labelKey: "op.timestampTokenParse.param.expectedNonce",
      type: "text",
      default: "",
      placeholder: "0x...",
    },
    {
      key: "requireSignedAttrs",
      label: "要求 SignedData 含 signedAttrs",
      labelKey: "op.timestampTokenParse.param.requireSignedAttrs",
      type: "bool",
      default: true,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.timestampTokenParse.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "结构化中文报告", labelKey: "op.timestampTokenParse.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.timestampTokenParse.outputFormat.json" },
      ],
    },
  ],
  run: async (text, p = {}) => {
    const res = await parseTimestampToken(text, {
      rawBytes: p?.rawBytes,
      data: p?.data,
      dataEnc: p?.dataEnc || "utf8",
      verifySig: p?.verifySig !== false,
      tsaCert: p?.tsaCert || "",
      expectedNonce: p?.expectedNonce || "",
      requireSignedAttrs: p?.requireSignedAttrs !== false,
    });
    if (p?.outputFormat === "json") {
      return JSON.stringify(res, (_k, v) => (typeof v === "bigint" ? v.toString() : v instanceof Uint8Array ? bytesToHex(v) : v), 2);
    }
    return formatTsReport(res);
  },
});
