/*
 * sssEFs v1.2 compatible file encryption.
 *
 * Format recovered from the original Python/wxPython build published at
 * https://www.52pojie.cn/thread-1846973-1-1.html (v1.2, 2024-01-21).
 * This is an independent JavaScript implementation of that file format, not a
 * copy of the original source. The format is intentionally weak: only selected
 * bytes are XORed and the metadata is AES-256-ECB encrypted with
 * ASCII(hex(MD5(UTF-8(password)))). It provides no modern AEAD guarantee.
 */
import { register } from "./registry.js";
import { aesEncrypt, aesDecrypt } from "./modern.js";
import { md5Bytes } from "./hash.js";
import { randomBytes } from "./randSource.js";
import { bytesToHex, hexToBytes, b64ToBytes } from "./bytesIo.js";

const te = new TextEncoder();
const td = new TextDecoder("utf-8", { fatal: true });
const DEFAULT_SIGNATURE = "sssEFs";
const DEFAULT_ROUNDS = 4096;
const MAX_ROUNDS = 1_000_000;
const AES_BLOCK = 16;

function toU8(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value);
  throw new Error("sssEFs：需要 Uint8Array / ArrayBuffer 字节输入");
}

function inputBytes(text, p) {
  if (p && p.rawBytes != null) return toU8(p.rawBytes);
  const raw = String(text == null ? "" : text);
  const enc = String(p && p.inputEnc != null ? p.inputEnc : "auto").toLowerCase();
  if (enc === "utf8" || enc === "text") return te.encode(raw);
  if (enc === "hex") return hexToBytes(raw.trim());
  if (enc === "base64") return b64ToBytes(raw);
  const compact = raw.trim().replace(/\s+/g, "");
  if (compact && compact.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(compact)) return hexToBytes(compact);
  if (compact && /^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) {
    try { return b64ToBytes(compact); } catch { /* 非 base64 时按 UTF-8 */ }
  }
  return te.encode(raw);
}

function signatureCode(signature) {
  let h = 0;
  for (const c of signature) {
    const ac = c.codePointAt(0);
    h += (ac << 5) - ac;
  }
  return h % 256;
}

function signatureBytes(signature) {
  const raw = te.encode(signature);
  const code = signatureCode(signature);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ code;
  return out;
}

function aesKey(password) {
  const digest = md5Bytes(te.encode(password));
  return te.encode(bytesToHex(digest));
}

function aesEncryptText(password, text) {
  return aesEncrypt(te.encode(text), aesKey(password), { mode: "ECB", pad: true });
}

function aesDecryptText(password, bytes) {
  return td.decode(aesDecrypt(toU8(bytes), aesKey(password), { mode: "ECB", pad: true }));
}

function pyString(value) {
  return JSON.stringify(String(value)).replace(/[^\x00-\x7f]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return "\\u" + code.toString(16).padStart(4, "0");
  });
}

function metadataJson(info) {
  const randoms = "[" + info.randoms.join(", ") + "]";
  return "{\"fileName\": " + pyString(info.fileName) +
    ", \"size\": " + info.size +
    ", \"randoms\": " + randoms +
    ", \"rounds\": " + info.rounds +
    ", \"headRounds\": " + info.headRounds + "}";
}

function randomInt(min, max) {
  const span = max - min + 1;
  if (span <= 0) throw new Error("sssEFs：随机范围无效");
  const limit = Math.floor(0x100000000 / span) * span;
  for (;;) {
    const b = randomBytes(4);
    const n = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    if (n < limit) return min + (n % span);
  }
}

function randomRounds(count) {
  const out = new Uint8Array(count);
  let filled = 0;
  while (filled < count) {
    const chunk = randomBytes(count - filled);
    for (let i = 0; i < chunk.length && filled < count; i++) {
      const value = chunk[i];
      if (value !== 0) out[filled++] = value;
    }
  }
  return Array.from(out);
}

function cryptSelected(data, info) {
  const out = new Uint8Array(data);
  const size = out.length;
  const rounds = info.rounds;
  const head = info.headRounds;
  const randoms = info.randoms;
  const apply = (index, pos) => { out[pos] ^= randoms[index % randoms.length]; };
  if (rounds >= size) {
    const count = Math.min(rounds, size);
    for (let i = 0; i < count; i++) apply(i, i);
    return out;
  }
  if (head >= rounds) throw new Error("sssEFs：加密字节数小于文件大小时，文件头加密字节数必须小于加密字节数");
  for (let i = 0; i < head; i++) apply(i, i);
  const left = rounds - head;
  const offset = Math.trunc((size - head) / left);
  if (offset > 0) {
    for (let i = 0; i < left; i++) apply(head + i, head + offset - 1 + i * offset);
  }
  return out;
}

function normalizeFileName(name, fallback = "input.bin") {
  const raw = String(name == null ? "" : name).replace(/\\/g, "/");
  const base = raw.split("/").pop() || fallback;
  const clean = base.replace(/[\x00-\x1f\x7f]/g, "_").slice(0, 180);
  return clean || fallback;
}

function normalizeEncryptParams(p) {
  const password = String(p && p.pwd != null ? p.pwd : "");
  if (!password) throw new Error("sssEFs：请填写口令");
  const signature = String(p && p.signature != null && p.signature !== "" ? p.signature : DEFAULT_SIGNATURE);
  if (!signature || signature.length > 32) throw new Error("sssEFs：文件标识须为 1..32 个字符");
  const rounds = Number(p && p.rounds != null && p.rounds !== "" ? p.rounds : DEFAULT_ROUNDS);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > MAX_ROUNDS) {
    throw new Error(`sssEFs：加密字节数须为 1..${MAX_ROUNDS} 的整数`);
  }
  let headRounds;
  if (p && p.headRounds != null && p.headRounds !== "") {
    headRounds = Number(p.headRounds);
    if (!Number.isInteger(headRounds) || headRounds < 0 || headRounds > rounds) {
      throw new Error("sssEFs：文件头加密字节数须为 0..加密字节数 的整数");
    }
  } else {
    headRounds = randomInt(Math.trunc(rounds * 0.03125), Math.trunc(rounds * 0.125));
  }
  return { password, signature, rounds, headRounds };
}

function buildEncrypted(data, p) {
  const cfg = normalizeEncryptParams(p);
  const fileName = normalizeFileName(p && p.fileName != null ? p.fileName : (p && p.rawFileName));
  const info = {
    fileName,
    size: data.length,
    randoms: randomRounds(cfg.rounds),
    rounds: cfg.rounds,
    headRounds: cfg.headRounds,
  };
  const body = cryptSelected(data, info);
  const infoCipher = aesEncryptText(cfg.password, metadataJson(info));
  const infoLenCipher = aesEncryptText(cfg.password, String(infoCipher.length).padStart(4, "0"));
  const sig = signatureBytes(cfg.signature);
  const out = new Uint8Array(body.length + infoCipher.length + infoLenCipher.length + sig.length);
  out.set(body, 0);
  out.set(infoCipher, body.length);
  out.set(infoLenCipher, body.length + infoCipher.length);
  out.set(sig, body.length + infoCipher.length + infoLenCipher.length);
  return { bytes: out, info, signature: cfg.signature };
}

function parseMetadata(bytes) {
  let value;
  try { value = JSON.parse(bytes); } catch { throw new Error("sssEFs：加密信息不是合法 JSON（口令错误或文件损坏）"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("sssEFs：加密信息结构无效");
  const size = Number(value.size);
  const rounds = Number(value.rounds);
  const headRounds = Number(value.headRounds);
  if (!Number.isSafeInteger(size) || size < 0) throw new Error("sssEFs：加密信息中的原文件大小无效");
  if (!Number.isSafeInteger(rounds) || rounds < 1 || rounds > MAX_ROUNDS) throw new Error("sssEFs：加密信息中的加密字节数无效");
  if (!Number.isSafeInteger(headRounds) || headRounds < 0 || headRounds > rounds) throw new Error("sssEFs：加密信息中的文件头加密字节数无效");
  if (!Array.isArray(value.randoms) || value.randoms.length !== rounds) throw new Error("sssEFs：随机值列表长度与加密字节数不符");
  for (const n of value.randoms) if (!Number.isInteger(n) || n < 1 || n > 255) throw new Error("sssEFs：随机值列表含非法字节");
  return {
    fileName: normalizeFileName(value.fileName, "decrypted.bin"),
    size,
    rounds,
    headRounds,
    randoms: value.randoms,
  };
}

function readEncrypted(data, p) {
  const password = String(p && p.pwd != null ? p.pwd : "");
  if (!password) throw new Error("sssEFs：请填写口令");
  const signature = String(p && p.signature != null && p.signature !== "" ? p.signature : DEFAULT_SIGNATURE);
  if (!signature || signature.length > 32) throw new Error("sssEFs：文件标识须为 1..32 个字符");
  const sig = signatureBytes(signature);
  if (data.length < sig.length + AES_BLOCK * 2) throw new Error("sssEFs：文件太短，不是有效的 sssEFs 文件");
  for (let i = 0; i < sig.length; i++) {
    if (data[data.length - sig.length + i] !== sig[i]) throw new Error("sssEFs：文件尾标识不匹配（不是本标识的加密文件）");
  }
  const preSign = data.length - sig.length;
  const preSize = preSign - AES_BLOCK;
  let infoSize;
  try { infoSize = Number(aesDecryptText(password, data.subarray(preSize, preSign))); }
  catch { throw new Error("sssEFs：解密失败（口令错误或文件损坏）"); }
  if (!Number.isSafeInteger(infoSize) || infoSize < 1 || infoSize > data.length) throw new Error("sssEFs：加密信息长度无效（口令错误或文件损坏）");
  const preInfo = preSize - infoSize;
  if (preInfo < 0) throw new Error("sssEFs：加密信息越界（口令错误或文件损坏）");
  let info;
  try { info = parseMetadata(aesDecryptText(password, data.subarray(preInfo, preSize))); }
  catch (error) {
    if (String(error.message).startsWith("sssEFs：")) throw error;
    throw new Error("sssEFs：解密失败（口令错误或文件损坏）");
  }
  if (info.size !== preInfo) throw new Error("sssEFs：原文件大小与容器长度不符（文件损坏）");
  const plain = cryptSelected(data.subarray(0, preInfo), info);
  return { bytes: plain, info, signature };
}

function fileResult(bytes, name, report) {
  return {
    bytes,
    text: report,
    files: [{ name, mime: "application/octet-stream", bytes }],
  };
}

function sssEFsRun(text, p = {}) {
  const mode = String(p.mode == null || p.mode === "" ? "encrypt" : p.mode).trim().toLowerCase();
  if (mode === "encrypt") {
    const data = inputBytes(text, p);
    const r = buildEncrypted(data, p);
    const name = normalizeFileName(p && p.fileName != null ? p.fileName : (p && p.rawFileName)) + ".sssEFs";
    return fileResult(r.bytes, name, `sssEFs 加密完成：${data.length} B → ${r.bytes.length} B；标识 @${r.signature}@；加密 ${r.info.rounds} 个字节，其中文件头 ${r.info.headRounds} 个。`);
  }
  if (mode === "decrypt") {
    const data = inputBytes(text, p);
    const r = readEncrypted(data, p);
    return fileResult(r.bytes, r.info.fileName, `sssEFs 解密完成：${data.length} B → ${r.bytes.length} B；原文件名 ${r.info.fileName}。`);
  }
  throw new Error(`sssEFs：未知模式 ${p.mode}（合法：encrypt / decrypt）`);
}

register({
  id: "sssEFs",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  cat: "filefmt",
  name: "sssEFs 文件加密",
  desc: "兼容吾爱破解 sssEFs v1.2 文件格式：按比例异或选定字节，AES-256-ECB 加密尾部 JSON 信息；支持口令、自定义文件标识、加密字节数与文件头字节数。注意：该格式不是现代 AEAD，不提供强完整性证明。",
  acceptsBytes: true,
  autoRun: false,
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { run: "encrypt" },
  tags: ["domain:cryptography", "domain:file-format", "purpose:confidentiality", "data:file", "data:bytes"],
  actionModes: [
    { when: { mode: "encrypt" }, verbs: { run: "encrypt" } },
    { when: { mode: "decrypt" }, verbs: { run: "decrypt" } },
  ],
  params: [
    { key: "mode", label: "模式", type: "select", default: "encrypt", options: [{ value: "encrypt", label: "加密" }, { value: "decrypt", label: "解密" }] },
    { key: "inputEnc", label: "输入编码", type: "select", default: "auto", options: [{ value: "auto", label: "自动" }, { value: "utf8", label: "UTF-8 文本" }, { value: "hex", label: "Hex" }, { value: "base64", label: "Base64" }] },
    { key: "pwd", label: "口令", type: "text", default: "", sensitive: true, placeholder: "加密与解密必须完全一致" },
    { key: "signature", label: "文件标识", type: "text", default: DEFAULT_SIGNATURE, placeholder: "默认 sssEFs；解密须与加密一致" },
    { key: "rounds", label: "加密字节数", type: "number", default: DEFAULT_ROUNDS, placeholder: `1..${MAX_ROUNDS}，默认 ${DEFAULT_ROUNDS}` },
    { key: "headRounds", label: "文件头加密字节数", type: "number", default: "", placeholder: "留空按原版 1/32..1/8 随机；解密忽略" },
  ],
  run: sssEFsRun,
});

export { buildEncrypted, readEncrypted, cryptSelected, signatureCode, signatureBytes, metadataJson, sssEFsRun };
