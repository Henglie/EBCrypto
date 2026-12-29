/*
 * hashGuess.js — 已知明文 + 目标摘要的多算法哈希识别器（pure JS，零 UI/DOM 依赖）。
 *
 * 复用仓内既有纯 JS 哈希内核（hash.js / hashExt.js / t842Hashes.js / blake3.js），
 * 一次性计算并比对 23 种常用密码学与校验摘要算法（覆盖 MD5 / SM3 / SHA-1 / SHA-2 /
 * SHA-3 / Keccak / RIPEMD / BLAKE2s / BLAKE2b / BLAKE3 / CRC32 / Adler-32 等）。
 */
import { register } from "./registry.js";
import { hexToBytes, bytesToHex, bytesToB64 } from "./bytesIo.js";
import { md5Bytes, md4Bytes, sha1Bytes, sha3, keccak256, crc32 } from "./hash.js";
import {
  sm3Bytes,
  ripemd128Bytes,
  ripemd160Bytes,
  blake2sBytes,
  blake2bBytes,
  crc32cHex,
  adler32Hex,
} from "./hashExt.js";
import { sha256Bytes, sha512Bytes } from "./t842Hashes.js";
import { blake3 } from "./blake3.js";

const TE = new TextEncoder();

const ALPHABET_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_IDX = (() => {
  const lut = new Int16Array(256).fill(-1);
  for (let i = 0; i < ALPHABET_B64.length; i++) lut[ALPHABET_B64.charCodeAt(i)] = i;
  return lut;
})();

function decodeBase64Strict(raw) {
  const s = String(raw ?? "").replace(/\s+/g, "");
  if (!s) return new Uint8Array(0);
  const eq = s.indexOf("=");
  if (eq >= 0 && !/^=+$/.test(s.slice(eq))) {
    throw new Error("Base64 非法：'=' 只能出现在末尾填充位");
  }
  const core = s.replace(/=+$/, "");
  if (core.length % 4 === 1) {
    throw new Error(`Base64 长度非法（去填充后 mod 4 = 1，共 ${core.length} 字符）`);
  }
  for (let i = 0; i < core.length; i++) {
    let ch = core.charCodeAt(i);
    if (ch === 45) ch = 43; // '-' -> '+'
    else if (ch === 95) ch = 47; // '_' -> '/'
    if (ch >= 256 || B64_IDX[ch] < 0) {
      throw new Error(`Base64 含非法字符：${JSON.stringify(core[i])}`);
    }
  }
  const normalized = core.replace(/-/g, "+").replace(/_/g, "/");
  const pad = (4 - (normalized.length % 4)) % 4;
  const bin = atob(normalized + "=".repeat(pad));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeHexNormalized(raw) {
  const s = String(raw ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) return new Uint8Array(0);
  return hexToBytes(s);
}

function decodeMessageBytes(message, msgEnc = "utf8") {
  if (message instanceof Uint8Array) return message;
  if (ArrayBuffer.isView(message)) return new Uint8Array(message.buffer, message.byteOffset, message.byteLength);
  const text = String(message ?? "");
  const enc = String(msgEnc || "utf8").toLowerCase();
  if (enc === "utf8") return TE.encode(text);
  if (enc === "hex") return decodeHexNormalized(text);
  if (enc === "base64") return decodeBase64Strict(text);
  throw new Error(`不支持的明文编码：${msgEnc}（合法：utf8 / hex / base64）`);
}

function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function parseTargetCandidates(targetHash, targetEnc = "auto") {
  const raw = String(targetHash ?? "").trim();
  if (!raw) return { provided: false, candidates: [] };
  const enc = String(targetEnc || "auto").toLowerCase();
  if (enc === "hex") {
    const bytes = decodeHexNormalized(raw);
    return { provided: true, candidates: [{ encoding: "hex", bytes }] };
  }
  if (enc === "base64") {
    const bytes = decodeBase64Strict(raw);
    return { provided: true, candidates: [{ encoding: "base64", bytes }] };
  }
  if (enc !== "auto") {
    throw new Error(`不支持的目标摘要编码：${targetEnc}（合法：auto / hex / base64）`);
  }

  const candidates = [];
  const hexClean = raw.replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (hexClean.length >= 2 && hexClean.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hexClean)) {
    try {
      candidates.push({ encoding: "hex", bytes: hexToBytes(hexClean) });
    } catch { /* ignore */ }
  }
  try {
    const b64Bytes = decodeBase64Strict(raw);
    if (b64Bytes.length > 0) {
      candidates.push({ encoding: "base64", bytes: b64Bytes });
    }
  } catch { /* ignore */ }

  if (!candidates.length) {
    throw new Error("目标摘要格式无法识别：既不是合法的偶数长度 Hex，也不是合法的 Base64 编码");
  }
  return { provided: true, candidates };
}

export const HASH_GUESS_ALGORITHMS = Object.freeze([
  { id: "MD5", name: "MD5", bits: 128, standard: "RFC 1321", isGm: false, digest: (b) => md5Bytes(b) },
  { id: "SM3", name: "SM3", bits: 256, standard: "GB/T 32905-2016", isGm: true, digest: (b) => sm3Bytes(b, 64, 256) },
  { id: "SHA-1", name: "SHA-1", bits: 160, standard: "FIPS 180-4", isGm: false, digest: (b) => sha1Bytes(b, 80) },
  { id: "SHA-224", name: "SHA-224", bits: 224, standard: "FIPS 180-4", isGm: false, digest: (b) => sha256Bytes(b, 224, 64) },
  { id: "SHA-256", name: "SHA-256", bits: 256, standard: "FIPS 180-4", isGm: false, digest: (b) => sha256Bytes(b, 256, 64) },
  { id: "SHA-384", name: "SHA-384", bits: 384, standard: "FIPS 180-4", isGm: false, digest: (b) => sha512Bytes(b, "384", 160) },
  { id: "SHA-512", name: "SHA-512", bits: 512, standard: "FIPS 180-4", isGm: false, digest: (b) => sha512Bytes(b, "512", 160) },
  { id: "SHA-512/224", name: "SHA-512/224", bits: 224, standard: "FIPS 180-4", isGm: false, digest: (b) => sha512Bytes(b, "512/224", 160) },
  { id: "SHA-512/256", name: "SHA-512/256", bits: 256, standard: "FIPS 180-4", isGm: false, digest: (b) => sha512Bytes(b, "512/256", 160) },
  { id: "SHA3-224", name: "SHA3-224", bits: 224, standard: "FIPS 202", isGm: false, digest: (b) => hexToBytes(sha3(224, b)) },
  { id: "SHA3-256", name: "SHA3-256", bits: 256, standard: "FIPS 202", isGm: false, digest: (b) => hexToBytes(sha3(256, b)) },
  { id: "SHA3-384", name: "SHA3-384", bits: 384, standard: "FIPS 202", isGm: false, digest: (b) => hexToBytes(sha3(384, b)) },
  { id: "SHA3-512", name: "SHA3-512", bits: 512, standard: "FIPS 202", isGm: false, digest: (b) => hexToBytes(sha3(512, b)) },
  { id: "Keccak-256", name: "Keccak-256", bits: 256, standard: "Keccak (0x01 pad)", isGm: false, digest: (b) => hexToBytes(keccak256(b)) },
  { id: "RIPEMD-128", name: "RIPEMD-128", bits: 128, standard: "ISO/IEC 10118-3", isGm: false, digest: (b) => ripemd128Bytes(b) },
  { id: "RIPEMD-160", name: "RIPEMD-160", bits: 160, standard: "ISO/IEC 10118-3", isGm: false, digest: (b) => ripemd160Bytes(b) },
  { id: "BLAKE2s-256", name: "BLAKE2s-256", bits: 256, standard: "RFC 7693", isGm: false, digest: (b) => blake2sBytes(b, 32) },
  { id: "BLAKE2b-512", name: "BLAKE2b-512", bits: 512, standard: "RFC 7693", isGm: false, digest: (b) => blake2bBytes(b, 64) },
  { id: "BLAKE3", name: "BLAKE3", bits: 256, standard: "BLAKE3 Spec (256-bit)", isGm: false, digest: (b) => blake3(b, 32) },
  { id: "MD4", name: "MD4", bits: 128, standard: "RFC 1320", isGm: false, digest: (b) => md4Bytes(b) },
  { id: "CRC32", name: "CRC32", bits: 32, standard: "IEEE 802.3", isGm: false, digest: (b) => hexToBytes(crc32(b).toLowerCase()) },
  { id: "CRC-32C", name: "CRC-32C", bits: 32, standard: "Castagnoli / iSCSI", isGm: false, digest: (b) => hexToBytes(crc32cHex(b)) },
  { id: "Adler-32", name: "Adler-32", bits: 32, standard: "RFC 1950", isGm: false, digest: (b) => hexToBytes(adler32Hex(b)) },
]);

/**
 * 已知明文猜解哈希算法：同时计算全量常见摘要并比对目标摘要（Hex 大小写无关 / Base64）。
 */
export function guessHashAlgorithm({ message = "", msgEnc = "utf8", targetHash = "", targetEnc = "auto" } = {}) {
  const msgBytes = decodeMessageBytes(message, msgEnc);
  const parsedTarget = parseTargetCandidates(targetHash, targetEnc);

  const candidates = HASH_GUESS_ALGORITHMS.map((alg) => {
    const digestBytes = alg.digest(msgBytes);
    const hex = bytesToHex(digestBytes);
    const base64 = bytesToB64(digestBytes);
    const matchedHit = parsedTarget.candidates.find((c) => bytesEqual(digestBytes, c.bytes)) || null;
    return {
      id: alg.id,
      name: alg.name,
      bits: alg.bits,
      bytes: digestBytes.length,
      standard: alg.standard,
      isGm: alg.isGm,
      hex,
      base64,
      matched: Boolean(matchedHit),
      matchedEncoding: matchedHit ? matchedHit.encoding : null,
    };
  });

  const matches = candidates.filter((c) => c.matched);
  return {
    messageBytes: msgBytes.length,
    msgEnc: String(msgEnc || "utf8").toLowerCase(),
    targetProvided: parsedTarget.provided,
    targetEnc: String(targetEnc || "auto").toLowerCase(),
    targetDecoded: parsedTarget.candidates.map((c) => ({
      encoding: c.encoding,
      bytes: c.bytes.length,
      bits: c.bytes.length * 8,
      hex: bytesToHex(c.bytes),
    })),
    matched: matches.length > 0,
    matches,
    candidates,
  };
}

function formatGuessReport(res) {
  const lines = [];
  lines.push(`哈希算法识别（已知明文 ${res.messageBytes} 字节 · 共比对 ${res.candidates.length} 种算法）`);

  if (!res.targetProvided) {
    lines.push("状态：未提供目标摘要，仅列出全部候选算法摘要。");
  } else if (res.matched) {
    lines.push("");
    lines.push(`[MATCH] 命中 ${res.matches.length} 种算法：`);
    for (const m of res.matches) {
      const gmTag = m.isGm ? " [国密]" : "";
      lines.push(`  ★ MATCH  ${m.name}${gmTag} (${m.bits} bit / ${m.bytes} B · ${m.standard}) [匹配编码: ${m.matchedEncoding}]`);
      lines.push(`           Hex    : ${m.hex}`);
      lines.push(`           Base64 : ${m.base64}`);
    }
  } else {
    const bitInfo = res.targetDecoded.map((d) => `${d.encoding}=${d.bits} bit (${d.bytes} B)`).join(" / ");
    lines.push("");
    lines.push(`[NO MATCH] 未命中任何候选算法（目标长度：${bitInfo}）。`);
    lines.push("排查建议：核对明文编码（utf8/hex/base64）、尾随换行符（LF/CRLF）、大小写或是否为带盐/HMAC 摘要。");
  }

  lines.push("");
  lines.push("全部候选摘要清单：");
  for (const c of res.candidates) {
    const flag = c.matched ? "[MATCH]" : "[     ]";
    const label = `${c.name}${c.isGm ? "(国密)" : ""}`.padEnd(16);
    const bits = `${String(c.bits).padStart(3)}b`;
    lines.push(`  ${flag} ${label} ${bits} | ${c.standard.padEnd(20)} | ${c.hex}`);
  }
  return lines.join("\n");
}

function rawBytesOrNull(p, text) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  const u8 = b instanceof Uint8Array ? b : new Uint8Array(b);
  const t = TE.encode(String(text ?? ""));
  if (u8.length === t.length) {
    let same = true;
    for (let i = 0; i < u8.length; i++) if (u8[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return u8;
}

register({
  id: "hashGuess",
  ioPresentation: {"version":1,"input":{"run":{"owner":"view","defaultView":"text","parameter":"msgEnc","values":{"utf8":"text","hex":"hex","base64":"base64"}}}},
  metadataVersion: 1,
  actionKind: "identify",
  actionVerbs: { run: "identify" },
  tags: ["domain:cryptography", "purpose:analysis", "data:bytes"],
  cat: "analysis",
  name: "哈希算法识别（已知明文比对）",
  desc: "输入已知明文（UTF-8/Hex/Base64 或原始文件）与未知目标摘要（Hex 大小写无关 / Base64 / 自动识别），一次性计算并比对 MD5、SM3、SHA-1/2/3、RIPEMD-160、BLAKE2s/2b、BLAKE3、CRC32 等 23 种摘要算法，置顶高亮 MATCH 命中项",
  acceptsBytes: true,
  params: [
    {
      key: "targetHash",
      label: "目标哈希值（Hex / Base64）",
      labelKey: "op.hashGuess.param.targetHash",
      type: "text",
      default: "",
      placeholder: "粘贴待识别摘要（留空则输出全部 23 种摘要对照）",
    },
    {
      key: "msgEnc",
      label: "已知明文编码",
      labelKey: "op.hashGuess.param.msgEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.hashGuess.msgEnc.utf8" },
        { value: "hex", label: "十六进制 (Hex)", labelKey: "op.hashGuess.msgEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.hashGuess.msgEnc.base64" },
      ],
    },
    {
      key: "targetEnc",
      label: "目标摘要编码",
      labelKey: "op.hashGuess.param.targetEnc",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别 (Hex / Base64)", labelKey: "op.hashGuess.targetEnc.auto" },
        { value: "hex", label: "十六进制 (Hex)", labelKey: "op.hashGuess.targetEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.hashGuess.targetEnc.base64" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.hashGuess.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "识别报告", labelKey: "op.hashGuess.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.hashGuess.outputFormat.json" },
      ],
    },
  ],
  run: (text, p = {}) => {
    const raw = rawBytesOrNull(p, text);
    const res = guessHashAlgorithm({
      message: raw ?? String(text ?? ""),
      msgEnc: raw ? "utf8" : (p.msgEnc || "utf8"),
      targetHash: p.targetHash ?? "",
      targetEnc: p.targetEnc || "auto",
    });
    if (String(p.outputFormat || "report") === "json") {
      return JSON.stringify(res, null, 2);
    }
    return formatGuessReport(res);
  },
});
