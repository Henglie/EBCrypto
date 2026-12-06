/*
 * cbcMacForge.js — CBC-MAC 拼接伪造与流密钥复用/位翻转工具组（cat:'crypto'，单向 run）。
 *
 * 包含 2 个 op：
 *   1. cbcMacForge    — 经典未隔离变长 CBC-MAC 长度扩展 / 拼接伪造（ISO/IEC 9797-1 MAC1），
 *                       复用 SM4 / AES-128/192/256 / DES / 3DES 真块核作可选密钥验证。
 *   2. keystreamReuse — 流密码 / CTR / OFB 密钥流复用解密、定向篡改与多密文 Crib 同步传播。
 *
 * 零 UI/DOM 依赖，零随机数消耗，复用 modern.js / modernExt.js / bytesIo.js / registry.js。
 */

import { register } from "./registry.js";
import { makeAes, makeDes, makeDes3, padBytes, normalizePadding } from "./modern.js";
import { sm4EncryptBlock } from "./modernExt.js";
import {
  hexToBytes,
  bytesToHex,
  b64ToBytes,
  bytesToB64,
  decodeUtf8Lossless,
  bytesToEscapedText,
} from "./bytesIo.js";

const te = new TextEncoder();
const MAX_INPUT_BYTES = 1024 * 1024;
const MAX_MULTI_LINES = 128;

const CIPHER_SPECS = {
  SM4:       { blockSize: 16, keyLens: [16] },
  "AES-128": { blockSize: 16, keyLens: [16] },
  "AES-192": { blockSize: 16, keyLens: [24] },
  "AES-256": { blockSize: 16, keyLens: [32] },
  DES:       { blockSize: 8,  keyLens: [8] },
  "3DES":    { blockSize: 8,  keyLens: [16, 24] },
};

const DETERMINISTIC_PADDINGS = new Set(["pkcs7", "none", "zero", "bit", "ansix923"]);

function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

function rawBytesOrNull(p, text) {
  const b = rawBytesOf(p);
  if (!b) return null;
  const t = te.encode(String(text == null ? "" : text));
  if (b.length === t.length) {
    let same = true;
    for (let i = 0; i < b.length; i++) if (b[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return b;
}

function parseEncodedBytes(value, enc = "auto", label = "数据") {
  if (value instanceof Uint8Array) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value);
  const raw = String(value ?? "");
  if (enc === "utf8") return te.encode(raw);
  if (enc === "latin1") {
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i) & 0xff;
    return out;
  }
  const trimmed = raw.trim();
  if (enc === "hex") {
    const clean = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    return hexToBytes(clean);
  }
  if (enc === "base64") {
    const clean = trimmed.replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    return b64ToBytes(clean);
  }
  if (enc === "auto") {
    const cleanHex = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
    if (!cleanHex) return new Uint8Array(0);
    if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length % 2 === 0) {
      return hexToBytes(cleanHex);
    }
    try {
      return b64ToBytes(trimmed.replace(/\s+/g, ""));
    } catch {
      throw new Error(`${label} 无法按 hex 或 base64 解析`);
    }
  }
  throw new Error(`不支持的编码格式: ${enc}`);
}

function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function concatBytes(...parts) {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

function resolveCipherSpec(cipherName) {
  const norm = String(cipherName || "AES-128").trim().toUpperCase();
  const spec = CIPHER_SPECS[norm];
  if (!spec) {
    throw new Error(`不支持的分组密码: ${cipherName}（支持 ${Object.keys(CIPHER_SPECS).join("/")}）`);
  }
  return { name: norm, ...spec };
}

function makeBlockEncryptor(cipherName, keyBytes) {
  const spec = resolveCipherSpec(cipherName);
  if (!spec.keyLens.includes(keyBytes.length)) {
    throw new Error(`${spec.name} 密钥长度须为 ${spec.keyLens.join(" 或 ")} 字节（当前 ${keyBytes.length} 字节）`);
  }
  let encBlock;
  if (spec.name === "SM4") {
    encBlock = (blk) => sm4EncryptBlock(blk, keyBytes);
  } else if (spec.name.startsWith("AES")) {
    encBlock = makeAes(keyBytes).encBlock;
  } else if (spec.name === "DES") {
    encBlock = makeDes(keyBytes).encBlock;
  } else {
    encBlock = makeDes3(keyBytes).encBlock;
  }
  return { spec, encBlock };
}

function cbcMacRawBlocks(encBlock, blockSize, paddedBytes) {
  if (!paddedBytes.length || paddedBytes.length % blockSize !== 0) {
    throw new Error(`CBC-MAC 内部块序列须非空且为 ${blockSize}B 整数倍（当前 ${paddedBytes.length}B）`);
  }
  let state = new Uint8Array(blockSize); // IV = 0^b
  const xored = new Uint8Array(blockSize);
  for (let off = 0; off < paddedBytes.length; off += blockSize) {
    for (let i = 0; i < blockSize; i++) xored[i] = state[i] ^ paddedBytes[off + i];
    state = encBlock(xored);
  }
  return state;
}

/**
 * 使用真实分组密码内核计算标准 CBC-MAC（IV=0^b）。
 */
export function computeCbcMac(cipher, keyBytes, msgBytes, padding = "pkcs7") {
  const padMode = normalizePadding(padding);
  if (!DETERMINISTIC_PADDINGS.has(padMode)) {
    throw new Error(`CBC-MAC 不支持非确定性填充: ${padMode}`);
  }
  const { spec, encBlock } = makeBlockEncryptor(cipher, keyBytes);
  const padded = padBytes(msgBytes, spec.blockSize, padMode);
  if (!padded.length) {
    throw new Error("ZeroPadding 模式下空消息无分组可计算 CBC-MAC");
  }
  return cbcMacRawBlocks(encBlock, spec.blockSize, padded);
}

/**
 * CBC-MAC 拼接伪造主函数：
 *   M*_padded = pad(A) || (B_0 ⊕ MAC(A)) || B_1 .. B_{s-1}
 *   满足 CBC-MAC(M*_padded) == CBC-MAC(B)。
 */
export function forgeCbcMac(opts = {}) {
  const { spec } = (() => ({ spec: resolveCipherSpec(opts.cipher || "AES-128") }))();
  const bs = spec.blockSize;
  const padMode = normalizePadding(opts.padding ?? "pkcs7");
  if (!DETERMINISTIC_PADDINGS.has(padMode)) {
    throw new Error(`CBC-MAC 伪造不支持非确定性填充: ${padMode}`);
  }

  const msgA = parseEncodedBytes(opts.msgA ?? new Uint8Array(0), opts.msgAEnc || "utf8", "消息 A");
  const msgB = parseEncodedBytes(opts.msgB ?? new Uint8Array(0), opts.msgBEnc || "utf8", "消息 B");
  if (msgA.length > MAX_INPUT_BYTES || msgB.length > MAX_INPUT_BYTES) {
    throw new Error("消息 A/B 超过 1 MiB 上限");
  }

  const keyRaw = opts.testKey ?? opts.key;
  const hasKey = keyRaw !== undefined && keyRaw !== null &&
    (keyRaw instanceof Uint8Array ? keyRaw.length > 0 : String(keyRaw).trim().length > 0);
  const keyBytes = hasKey ? parseEncodedBytes(keyRaw, opts.keyEnc || "hex", "测试密钥") : null;

  const macEnc = opts.macEnc || "auto";
  const macARaw = opts.macA;
  const hasMacA = macARaw !== undefined && macARaw !== null &&
    (macARaw instanceof Uint8Array ? macARaw.length > 0 : String(macARaw).trim().length > 0);

  let macA = hasMacA ? parseEncodedBytes(macARaw, macEnc, "MAC(A)") : null;
  if (!macA && !keyBytes) {
    throw new Error("缺少 MAC(A)：请提供已知 MAC(A)，或提供测试密钥以便现场计算与验证");
  }
  if (macA && macA.length !== bs) {
    throw new Error(`MAC(A) 长度须为 ${bs} 字节（${spec.name} 分组长度），实测 ${macA.length} 字节`);
  }

  const macBRaw = opts.macB;
  const hasMacB = macBRaw !== undefined && macBRaw !== null &&
    (macBRaw instanceof Uint8Array ? macBRaw.length > 0 : String(macBRaw).trim().length > 0);
  let macB = hasMacB ? parseEncodedBytes(macBRaw, macEnc, "MAC(B)") : null;
  if (macB && macB.length !== bs) {
    throw new Error(`MAC(B) 长度须为 ${bs} 字节（${spec.name} 分组长度），实测 ${macB.length} 字节`);
  }

  let verification = null;
  let encBlock = null;
  if (keyBytes) {
    encBlock = makeBlockEncryptor(spec.name, keyBytes).encBlock;
    const computedA = computeCbcMac(spec.name, keyBytes, msgA, padMode);
    if (macA && !bytesEqual(macA, computedA)) {
      throw new Error(`提供的 MAC(A)=${bytesToHex(macA)} 与测试密钥实算 MAC(A)=${bytesToHex(computedA)} 不一致`);
    }
    macA = computedA;
    const computedB = computeCbcMac(spec.name, keyBytes, msgB, padMode);
    if (macB && !bytesEqual(macB, computedB)) {
      throw new Error(`提供的 MAC(B)=${bytesToHex(macB)} 与测试密钥实算 MAC(B)=${bytesToHex(computedB)} 不一致`);
    }
    macB = computedB;
  }

  const msgAPadded = padBytes(msgA, bs, padMode);
  const msgBPadded = padBytes(msgB, bs, padMode);
  if (!msgAPadded.length || !msgBPadded.length) {
    throw new Error("填充后消息 A 与消息 B 必须至少各含 1 个完整分组");
  }

  const bBlocks = msgBPadded.length / bs;
  const splicedFirstBlock = new Uint8Array(bs);
  for (let i = 0; i < bs; i++) splicedFirstBlock[i] = msgBPadded[i] ^ macA[i];
  const forgedPadded = concatBytes(msgAPadded, splicedFirstBlock, msgBPadded.subarray(bs));

  // 若 padMode==="none" 或 B 经填充后至少有 2 块，则末尾块未受 XOR 影响，可给出再走一遍填充仍严格等价的未填充消息 M*
  let forgedUnpadded = null;
  let unpaddedExact = false;
  if (padMode === "none") {
    forgedUnpadded = forgedPadded;
    unpaddedExact = true;
  } else if (bBlocks >= 2) {
    const candidate = concatBytes(msgAPadded, splicedFirstBlock, msgB.subarray(bs));
    if (bytesEqual(padBytes(candidate, bs, padMode), forgedPadded)) {
      forgedUnpadded = candidate;
      unpaddedExact = true;
    }
  }

  let verified = null;
  if (encBlock) {
    const macForgedPadded = cbcMacRawBlocks(encBlock, bs, forgedPadded);
    const macForgedUnpadded = forgedUnpadded
      ? computeCbcMac(spec.name, keyBytes, forgedUnpadded, padMode)
      : null;
    const paddedMatches = bytesEqual(macForgedPadded, macB);
    const unpaddedMatches = macForgedUnpadded ? bytesEqual(macForgedUnpadded, macB) : null;
    verified = paddedMatches && (unpaddedMatches === null || unpaddedMatches);
    verification = {
      macA: bytesToHex(macA),
      macB: bytesToHex(macB),
      macForgedPadded: bytesToHex(macForgedPadded),
      macForgedUnpadded: macForgedUnpadded ? bytesToHex(macForgedUnpadded) : null,
      paddedMatches,
      unpaddedMatches,
      verified,
    };
  }

  return {
    cipher: spec.name,
    blockSize: bs,
    padding: padMode,
    macA,
    macB,
    msgAPadded,
    msgBPadded,
    splicedFirstBlock,
    forgedPadded,
    forgedUnpadded,
    unpaddedExact,
    verified,
    verification,
  };
}

function checkOffset(value, name) {
  const n = Number(value ?? 0);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error(`${name} 必须为非负整数（当前 ${value}）`);
  }
  return n;
}

/**
 * 流密钥复用恢复与解密：
 *   KS = ct1[ct1Offset..] ⊕ pt1[pt1Offset..]
 *   pt2 = ct2[ct2Offset..] ⊕ KS[ksOffset..]
 */
export function keystreamRecoverDecrypt(opts = {}) {
  const ctEnc = opts.ctEnc || "auto";
  const ptEnc = opts.ptEnc || "utf8";
  const ct1 = parseEncodedBytes(opts.ct1 ?? "", ctEnc, "ct1");
  const pt1 = parseEncodedBytes(opts.pt1 ?? "", ptEnc, "pt1");
  const ct2 = parseEncodedBytes(opts.ct2 ?? "", ctEnc, "ct2");

  if (!ct1.length || !pt1.length || !ct2.length) {
    throw new Error("recover_decrypt 模式要求 ct1、pt1、ct2 均非空");
  }
  if (ct1.length > MAX_INPUT_BYTES || pt1.length > MAX_INPUT_BYTES || ct2.length > MAX_INPUT_BYTES) {
    throw new Error("输入长度超过 1 MiB 上限");
  }

  const ct1Offset = checkOffset(opts.ct1Offset, "ct1Offset");
  const pt1Offset = checkOffset(opts.pt1Offset, "pt1Offset");
  const ct2Offset = checkOffset(opts.ct2Offset, "ct2Offset");
  const ksOffset = checkOffset(opts.ksOffset, "ksOffset");

  if (ct1Offset >= ct1.length) throw new Error(`ct1Offset (${ct1Offset}) 越界（ct1 长度 ${ct1.length}）`);
  if (pt1Offset >= pt1.length) throw new Error(`pt1Offset (${pt1Offset}) 越界（pt1 长度 ${pt1.length}）`);
  if (ct2Offset >= ct2.length) throw new Error(`ct2Offset (${ct2Offset}) 越界（ct2 长度 ${ct2.length}）`);

  const ksLen = Math.min(ct1.length - ct1Offset, pt1.length - pt1Offset);
  if (ksOffset >= ksLen) {
    throw new Error(`ksOffset (${ksOffset}) 越界（已恢复密钥流仅 ${ksLen} 字节）`);
  }

  const keystream = new Uint8Array(ksLen);
  for (let i = 0; i < ksLen; i++) keystream[i] = ct1[ct1Offset + i] ^ pt1[pt1Offset + i];

  const decLen = Math.min(ksLen - ksOffset, ct2.length - ct2Offset);
  const pt2 = new Uint8Array(decLen);
  for (let i = 0; i < decLen; i++) pt2[i] = ct2[ct2Offset + i] ^ keystream[ksOffset + i];

  return {
    mode: "recover_decrypt",
    ct1Offset,
    pt1Offset,
    ct2Offset,
    ksOffset,
    keystream,
    pt2,
    partial: ct2Offset > 0 || decLen < ct2.length,
    coveredBytes: decLen,
    ct2Len: ct2.length,
  };
}

/**
 * 流密码 / CTR / OFB 已知明文位翻转篡改构造：
 *   KS = ct1[ct1Offset..] ⊕ pt1[pt1Offset..]
 *   若不提供 ct2：在 ct1[ct1Offset..] 原位写入 KS[ksOffset..] ⊕ targetPt
 *   若提供 ct2：在 ct2[ct2Offset..] 写入 KS[ksOffset..] ⊕ targetPt
 */
export function keystreamTamper(opts = {}) {
  const ctEnc = opts.ctEnc || "auto";
  const ptEnc = opts.ptEnc || "utf8";
  const ct1 = parseEncodedBytes(opts.ct1 ?? "", ctEnc, "ct1");
  const pt1 = parseEncodedBytes(opts.pt1 ?? "", ptEnc, "pt1");
  const targetPt = parseEncodedBytes(opts.targetPt ?? "", ptEnc, "targetPt");
  const hasCt2 = opts.ct2 !== undefined && opts.ct2 !== null &&
    (opts.ct2 instanceof Uint8Array ? opts.ct2.length > 0 : String(opts.ct2).trim().length > 0);
  const ct2 = hasCt2 ? parseEncodedBytes(opts.ct2, ctEnc, "ct2") : null;

  if (!ct1.length || !pt1.length || !targetPt.length) {
    throw new Error("tamper 模式要求 ct1、pt1 与 targetPt 均非空");
  }
  if (ct1.length > MAX_INPUT_BYTES || pt1.length > MAX_INPUT_BYTES || targetPt.length > MAX_INPUT_BYTES) {
    throw new Error("输入长度超过 1 MiB 上限");
  }

  const ct1Offset = checkOffset(opts.ct1Offset, "ct1Offset");
  const pt1Offset = checkOffset(opts.pt1Offset, "pt1Offset");
  const ct2Offset = checkOffset(opts.ct2Offset, "ct2Offset");
  const ksOffset = checkOffset(opts.ksOffset, "ksOffset");

  if (ct1Offset >= ct1.length) throw new Error(`ct1Offset (${ct1Offset}) 越界（ct1 长度 ${ct1.length}）`);
  if (pt1Offset >= pt1.length) throw new Error(`pt1Offset (${pt1Offset}) 越界（pt1 长度 ${pt1.length}）`);

  const ksLen = Math.min(ct1.length - ct1Offset, pt1.length - pt1Offset);
  if (ksOffset >= ksLen) throw new Error(`ksOffset (${ksOffset}) 越界（可用密钥流 ${ksLen} 字节）`);

  const keystream = new Uint8Array(ksLen);
  for (let i = 0; i < ksLen; i++) keystream[i] = ct1[ct1Offset + i] ^ pt1[pt1Offset + i];

  if (targetPt.length > ksLen - ksOffset) {
    throw new Error(`targetPt 长度 (${targetPt.length}B) 超过从 ksOffset=${ksOffset} 起可用的密钥流 (${ksLen - ksOffset}B)`);
  }

  const base = ct2 ? new Uint8Array(ct2) : new Uint8Array(ct1);
  const writeOff = ct2 ? ct2Offset : ct1Offset + ksOffset;
  if (writeOff + targetPt.length > base.length) {
    throw new Error(`篡改写入范围 [${writeOff}, ${writeOff + targetPt.length}) 越出目标密文长度 (${base.length})`);
  }
  for (let i = 0; i < targetPt.length; i++) {
    base[writeOff + i] = keystream[ksOffset + i] ^ targetPt[i];
  }

  return {
    mode: "tamper",
    targetIsCt2: Boolean(ct2),
    writeOffset: writeOff,
    modifiedLength: targetPt.length,
    keystreamSlice: keystream.subarray(ksOffset, ksOffset + targetPt.length),
    forgedCiphertext: base,
  };
}

function printableAsciiView(bytes) {
  let ascii = "";
  let printable = 0;
  for (const b of bytes) {
    if (b >= 0x20 && b <= 0x7e) {
      ascii += String.fromCharCode(b);
      printable++;
    } else {
      ascii += ".";
    }
  }
  return { ascii, printable, ratio: bytes.length ? printable / bytes.length : 0 };
}

/**
 * 多密文同密钥流 Crib 同步传播：
 *   已知某行 cribLine 在偏移 cribOffset 处为 crib，提取密钥流并同步解密所有密文行对应位置。
 */
export function keystreamMultiCrib(opts = {}) {
  const ctEnc = opts.ctEnc || "auto";
  const ptEnc = opts.ptEnc || "utf8";
  const rawLines = Array.isArray(opts.ciphers)
    ? opts.ciphers
    : String(opts.ciphers ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!rawLines.length) throw new Error("multi_crib 模式需要至少 1 条密文（每行一条）");
  if (rawLines.length > MAX_MULTI_LINES) throw new Error(`最多支持 ${MAX_MULTI_LINES} 条密文`);

  const ciphers = rawLines.map((line, i) => {
    const b = parseEncodedBytes(line, ctEnc, `第 ${i} 行密文`);
    if (!b.length) throw new Error(`第 ${i} 行密文为空`);
    if (b.length > MAX_INPUT_BYTES) throw new Error(`第 ${i} 行密文超过 1 MiB 上限`);
    return b;
  });

  const crib = parseEncodedBytes(opts.crib ?? "", ptEnc, "crib");
  if (!crib.length) throw new Error("multi_crib 模式要求提供非空 crib");

  const cribLine = checkOffset(opts.cribLine, "cribLine");
  const cribOffset = checkOffset(opts.cribOffset, "cribOffset");
  if (cribLine >= ciphers.length) {
    throw new Error(`cribLine (${cribLine}) 越界（共 ${ciphers.length} 条密文，索引 0..${ciphers.length - 1}）`);
  }
  const anchor = ciphers[cribLine];
  if (cribOffset + crib.length > anchor.length) {
    throw new Error(`crib 范围 [${cribOffset}, ${cribOffset + crib.length}) 越出第 ${cribLine} 行密文长度 (${anchor.length})`);
  }

  const keystreamSegment = new Uint8Array(crib.length);
  for (let i = 0; i < crib.length; i++) keystreamSegment[i] = anchor[cribOffset + i] ^ crib[i];

  const rows = ciphers.map((ct, idx) => {
    if (cribOffset >= ct.length) {
      return {
        line: idx,
        byteLen: ct.length,
        coveredLen: 0,
        recovered: new Uint8Array(0),
        ascii: "",
        hex: "",
        printableRatio: 0,
      };
    }
    const coveredLen = Math.min(crib.length, ct.length - cribOffset);
    const recovered = new Uint8Array(coveredLen);
    for (let i = 0; i < coveredLen; i++) recovered[i] = ct[cribOffset + i] ^ keystreamSegment[i];
    const view = printableAsciiView(recovered);
    return {
      line: idx,
      byteLen: ct.length,
      coveredLen,
      recovered,
      ascii: view.ascii,
      hex: bytesToHex(recovered),
      printableRatio: view.ratio,
    };
  });

  return {
    mode: "multi_crib",
    cribLine,
    cribOffset,
    cribLen: crib.length,
    keystreamSegment,
    rows,
  };
}

// ============================================================
// op 1: cbcMacForge
// ============================================================
register({
  id: "cbcMacForge",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "attack" },
  tags: ["domain:cryptography", "purpose:analysis", "data:bytes"],
  cat: "crypto",
  name: "CBC-MAC 拼接伪造攻击",
  desc: "针对未做长度前缀与密钥隔离的变长 CBC-MAC：利用 M*=pad(A)||(B_0⊕MAC(A))||B_1..B_k 令 CBC-MAC(M*)=MAC(B)，支持 SM4/AES/DES/3DES 与可选真密钥实算验证。",
  io: "text",
  autoRun: false,
  acceptsBytes: true,
  params: [
    {
      key: "cipher",
      label: "分组密码（真密钥验证时使用；无密钥时决定块长）",
      type: "select",
      default: "AES-128",
      options: [
        { value: "SM4", label: "SM4 (16B)" },
        { value: "AES-128", label: "AES-128 (16B)" },
        { value: "AES-192", label: "AES-192 (16B)" },
        { value: "AES-256", label: "AES-256 (16B)" },
        { value: "DES", label: "DES (8B)" },
        { value: "3DES", label: "3DES (8B)" },
      ],
    },
    {
      key: "padding",
      label: "填充方式",
      type: "select",
      default: "pkcs7",
      options: [
        { value: "pkcs7", label: "PKCS#7（默认）" },
        { value: "none", label: "NoPadding（要求整块对齐）" },
        { value: "bit", label: "Bit（0x80+0x00，ISO/IEC 9797-1 M2）" },
        { value: "ansix923", label: "ANSI X9.23" },
        { value: "zero", label: "Zero（0x00 补齐）" },
      ],
    },
    { key: "msgAEnc", label: "消息 A 编码", type: "select", default: "utf8", options: [
      { value: "utf8", label: "UTF-8" }, { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
    { key: "macA", label: "已知 MAC(A)（Hex / Base64；填测试密钥可留空自动算）", type: "text", default: "", placeholder: "16B (32 hex) 或 8B (16 hex)" },
    { key: "msgB", label: "目标消息 B", type: "textarea", rows: 2, default: "", placeholder: "待拼接目标消息 B（例如转账/权限指令）" },
    { key: "msgBEnc", label: "消息 B 编码", type: "select", default: "utf8", options: [
      { value: "utf8", label: "UTF-8" }, { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
    { key: "macB", label: "可选已知 MAC(B)（用于参照对比）", type: "text", default: "", placeholder: "可选" },
    { key: "macEnc", label: "MAC 编码", type: "select", default: "auto", options: [
      { value: "auto", label: "自动（Hex / Base64）" }, { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
    { key: "testKey", label: "可选测试密钥（用于真块核验证 CBC-MAC(M*)===MAC(B)）", type: "text", default: "", sensitive: true, placeholder: "可选；填后实时核验 MAC" },
    { key: "keyEnc", label: "测试密钥编码", type: "select", default: "hex", options: [
      { value: "hex", label: "Hex" }, { value: "utf8", label: "UTF-8" }, { value: "base64", label: "Base64" },
    ] },
    { key: "outEnc", label: "输出编码", type: "select", default: "hex", options: [
      { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
  ],
  run(text, params = {}) {
    const raw = rawBytesOrNull(params, text);
    const msgA = raw || String(text ?? "");
    const msgB = params.msgB;
    if (!raw && !String(text ?? "").length && params.padding === "none") {
      throw new Error("请输入消息 A（NoPadding 模式下不可为空）");
    }
    if (msgB == null || String(msgB) === "") {
      throw new Error("请输入目标消息 B");
    }
    const res = forgeCbcMac({
      cipher: params.cipher || "AES-128",
      padding: params.padding || "pkcs7",
      msgA,
      msgAEnc: raw ? "utf8" : (params.msgAEnc || "utf8"),
      macA: params.macA,
      msgB,
      msgBEnc: params.msgBEnc || "utf8",
      macB: params.macB,
      macEnc: params.macEnc || "auto",
      testKey: params.testKey,
      keyEnc: params.keyEnc || "hex",
    });

    const outEnc = params.outEnc || "hex";
    const fmt = (b) => (outEnc === "base64" ? bytesToB64(b) : bytesToHex(b));
    const lines = [
      `=== CBC-MAC 拼接伪造 (${res.cipher}, block=${res.blockSize}B, padding=${res.padding}, IV=0^${res.blockSize}) ===`,
      `MAC(A) Hex: ${bytesToHex(res.macA)}`,
      `拼接首块 B_0⊕MAC(A): ${bytesToHex(res.splicedFirstBlock)}`,
      `完整块级伪造 M*_padded (${res.forgedPadded.length}B, ${outEnc}): ${fmt(res.forgedPadded)}`,
    ];
    if (res.forgedUnpadded) {
      lines.push(`未填充消息 M* (${res.forgedUnpadded.length}B, ${outEnc}): ${fmt(res.forgedUnpadded)}`);
      lines.push(`M* 可直接送入带 ${res.padding} 填充的 CBC-MAC 接口且等价于 CBC-MAC(B): true`);
    } else {
      lines.push(`未填充消息 M*: 不可直接二次填充（因 B 填充后仅 1 块，异或块位于末块；请使用 M*_padded 走 raw 块或令 |B| ≥ ${res.blockSize}B）`);
    }
    if (res.macB) lines.push(`目标 MAC(B) Hex: ${bytesToHex(res.macB)}`);
    if (res.verification) {
      lines.push(
        "",
        "--- 真实密钥实算校验 ---",
        `CBC-MAC(A)        = ${res.verification.macA}`,
        `CBC-MAC(B)        = ${res.verification.macB}`,
        `CBC-MAC_raw(M*)   = ${res.verification.macForgedPadded} (match=${res.verification.paddedMatches})`,
      );
      if (res.verification.macForgedUnpadded) {
        lines.push(`CBC-MAC(M*_unpad) = ${res.verification.macForgedUnpadded} (match=${res.verification.unpaddedMatches})`);
      }
      lines.push(`验证结论: ${res.verification.verified ? "PASS: CBC-MAC(M*) === CBC-MAC(B)" : "FAIL"}`);
    }
    const primaryBytes = res.forgedUnpadded || res.forgedPadded;
    return {
      text: lines.join("\n"),
      files: [{ name: "cbc-mac-forged.bin", mime: "application/octet-stream", bytes: primaryBytes }],
    };
  },
});

// ============================================================
// op 2: keystreamReuse
// ============================================================
register({
  id: "keystreamReuse",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: { run: "recover" },
  actionModes: [{ when: { mode: "tamper" }, verbs: { run: "construct" } }],
  tags: ["domain:cryptography", "purpose:analysis", "data:bytes"],
  cat: "crypto",
  name: "流密钥复用恢复与篡改 (CTR/OFB/流密码)",
  desc: "同一 key+IV/nonce 复用下的密钥流工具组：支持四偏移量密钥流恢复解密 (recover_decrypt)、定向位翻转篡改 (tamper) 与多密文 Crib 同步传播 (multi_crib)。",
  io: "text",
  autoRun: false,
  acceptsBytes: true,
  params: [
    {
      key: "mode",
      label: "工作模式",
      type: "select",
      default: "recover_decrypt",
      options: [
        { value: "recover_decrypt", label: "密钥流恢复解密 (recover_decrypt)" },
        { value: "tamper", label: "位翻转篡改构造 (tamper)" },
        { value: "multi_crib", label: "多密文 Crib 同步传播 (multi_crib)" },
      ],
    },
    { key: "ct1", label: "已知密文 ct1（tamper 留空可取主输入）", type: "textarea", rows: 2, default: "", placeholder: "Hex / Base64" },
    { key: "pt1", label: "已知明文 pt1", type: "textarea", rows: 2, default: "", placeholder: "与 ct1 对应的已知明文" },
    { key: "ct2", label: "目标密文 ct2（recover_decrypt 留空取主输入；tamper 可空）", type: "textarea", rows: 2, default: "", placeholder: "Hex / Base64" },
    { key: "targetPt", label: "目标替换明文 targetPt（tamper 用）", type: "textarea", rows: 2, default: "", placeholder: "希望解密后得到的目标片段" },
    { key: "ctEnc", label: "密文编码", type: "select", default: "auto", options: [
      { value: "auto", label: "自动（Hex / Base64）" }, { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
    { key: "ptEnc", label: "明文 / Crib 编码", type: "select", default: "utf8", options: [
      { value: "utf8", label: "UTF-8" }, { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
    { key: "ct1Offset", label: "ct1 字节偏移 (ct1Offset)", type: "number", default: 0, min: 0 },
    { key: "pt1Offset", label: "pt1 字节偏移 (pt1Offset)", type: "number", default: 0, min: 0 },
    { key: "ct2Offset", label: "ct2 字节偏移 (ct2Offset)", type: "number", default: 0, min: 0 },
    { key: "ksOffset", label: "密钥流字节偏移 (ksOffset)", type: "number", default: 0, min: 0 },
    { key: "crib", label: "Crib 片段（multi_crib 用）", type: "text", default: "", placeholder: "已知或猜测明文片段" },
    { key: "cribLine", label: "Crib 所在行号（0 起，multi_crib 用）", type: "number", default: 0, min: 0 },
    { key: "cribOffset", label: "Crib 行内字节偏移（0 起，multi_crib 用）", type: "number", default: 0, min: 0 },
    { key: "outEnc", label: "篡改密文输出编码（tamper 用）", type: "select", default: "hex", options: [
      { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" },
    ] },
  ],
  run(text, params = {}) {
    const mode = String(params.mode || "recover_decrypt");
    const raw = rawBytesOrNull(params, text);
    const ctEnc = params.ctEnc || "auto";
    const ptEnc = params.ptEnc || "utf8";

    if (mode === "recover_decrypt") {
      const ct2Input = (params.ct2 && String(params.ct2).trim()) ? params.ct2 : (raw || text);
      const res = keystreamRecoverDecrypt({
        ct1: params.ct1,
        pt1: params.pt1,
        ct2: ct2Input,
        ctEnc: (!params.ct2 && raw) ? "auto" : ctEnc,
        ptEnc,
        ct1Offset: params.ct1Offset ?? 0,
        pt1Offset: params.pt1Offset ?? 0,
        ct2Offset: params.ct2Offset ?? 0,
        ksOffset: params.ksOffset ?? 0,
      });
      const u8 = decodeUtf8Lossless(res.pt2);
      const readable = u8.ok ? u8.text : bytesToEscapedText(res.pt2);
      const report = [
        "=== 密钥流复用解密 (recover_decrypt) ===",
        `offsets: ct1=${res.ct1Offset}, pt1=${res.pt1Offset}, ct2=${res.ct2Offset}, ks=${res.ksOffset}`,
        `covered=${res.coveredBytes}/${res.ct2Len}B, partial=${res.partial}`,
        `Keystream Hex: ${bytesToHex(res.keystream)}`,
        `Plaintext2 Hex: ${bytesToHex(res.pt2)}`,
        `${u8.ok ? "UTF-8" : "Escaped"}: ${readable}`,
      ].join("\n");
      return {
        text: report,
        files: [{ name: "keystream-recovered.bin", mime: "application/octet-stream", bytes: res.pt2 }],
      };
    }

    if (mode === "tamper") {
      const ct1Input = (params.ct1 && String(params.ct1).trim()) ? params.ct1 : (raw || text);
      const res = keystreamTamper({
        ct1: ct1Input,
        pt1: params.pt1,
        targetPt: params.targetPt,
        ct2: params.ct2,
        ctEnc: (!params.ct1 && raw) ? "auto" : ctEnc,
        ptEnc,
        ct1Offset: params.ct1Offset ?? 0,
        pt1Offset: params.pt1Offset ?? 0,
        ct2Offset: params.ct2Offset ?? 0,
        ksOffset: params.ksOffset ?? 0,
      });
      const outEnc = params.outEnc || "hex";
      const encoded = outEnc === "base64" ? bytesToB64(res.forgedCiphertext) : bytesToHex(res.forgedCiphertext);
      const report = [
        "=== 密钥流位翻转篡改构造 (tamper) ===",
        `target=${res.targetIsCt2 ? "ct2" : "ct1"}, offset=${res.writeOffset}, len=${res.modifiedLength}B`,
        `Keystream Slice Hex: ${bytesToHex(res.keystreamSlice)}`,
        `Forged (${outEnc}): ${encoded}`,
        `Forged Hex: ${bytesToHex(res.forgedCiphertext)}`,
        "前提：同 key+IV 且未验证 MAC/AEAD（无认证流模式才可直接篡改）。",
      ].join("\n");
      return {
        text: report,
        files: [{ name: "keystream-tampered.bin", mime: "application/octet-stream", bytes: res.forgedCiphertext }],
      };
    }

    if (mode === "multi_crib") {
      const res = keystreamMultiCrib({
        ciphers: text,
        crib: params.crib,
        cribLine: params.cribLine ?? 0,
        cribOffset: params.cribOffset ?? 0,
        ctEnc,
        ptEnc,
      });
      const lines = [
        "=== 多密文同密钥流 Crib 同步传播 (multi_crib) ===",
        `anchor: line #${res.cribLine}, offset=${res.cribOffset}, len=${res.cribLen}B`,
        `Keystream[${res.cribOffset}..${res.cribOffset + res.cribLen}): ${bytesToHex(res.keystreamSegment)}`,
        "",
        "Line | Len  | Cov  | Printable | ASCII                | Hex",
        "-----+------+------+-----------+----------------------+--------------------------------",
      ];
      for (const r of res.rows) {
        const pct = `${Math.round(r.printableRatio * 100)}%`.padStart(4);
        lines.push(
          `#${String(r.line).padEnd(3)} | ${String(r.byteLen).padStart(4)} | ${String(r.coveredLen).padStart(4)} | ${pct.padEnd(9)} | ${r.ascii.padEnd(20)} | ${r.hex}`,
        );
      }
      return lines.join("\n");
    }

    throw new Error(`不支持的 keystreamReuse 模式: ${mode}`);
  },
});
