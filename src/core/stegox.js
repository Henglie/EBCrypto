import { register } from "./registry.js";
import { randomBytes } from "./randSource.js";

/**
 * StegoX 兼容容器（与 https://eb.xbdqwq.com/apps/stegox/ 互通）
 *
 * 依据：该站公开实现的容器布局（MAGIC 0x59435A53 / TAIL 48B / FORMAT 1|2 /
 * PBKDF2-SHA512 250000 / AES-256-GCM / 1MiB 分块）。本文件为独立实现，不复制其代码。
 *
 * 容器布局（输出文件 = 载体字节 ‖ 载荷 ‖ 尾部 48B）：
 *  - FORMAT_MEMORY(1)：载荷 = AES-GCM( 1B 保留 ‖ u32 manifestLen ‖ manifestJSON ‖ 各文件字节 )
 *  - FORMAT_STREAM(2)：载荷 = 每块 [12B IV ‖ AES-GCM(≤1MiB 明文)] … ‖ AES-GCM(manifestJSON)
 *    （manifest 的 12B IV 存于尾部 13..25 字节，紧邻载荷末尾为 mEncLen 字节密文+tag）
 *  - 尾部：u32 MAGIC | u8 format | f64 totalLen | 12B iv(内存:数据IV / 流式:manifest IV)
 *          | u32 encLen | 16B salt | 3B 保留
 *  - 密钥：口令 → UTF-8 字节；密钥文件 → SHA-512(文件字节)；再 PBKDF2(250000, SHA-512) → AES-256-GCM
 */

export const STEGOX_MAGIC = 0x59435a53;
export const STEGOX_TAIL_LEN = 48;
export const STEGOX_FORMAT_MEMORY = 1;
export const STEGOX_FORMAT_STREAM = 2;
export const STEGOX_CHUNK_SIZE = 1024 * 1024;
export const STEGOX_PBKDF2_ITERATIONS = 250000;
export const STEGOX_HASH = "SHA-512";
export const STEGOX_GCM_TAG_LEN = 16;

const TE = new TextEncoder();
const TD = new TextDecoder();

function toU8(x) {
  if (x instanceof Uint8Array) return x;
  if (x instanceof ArrayBuffer) return new Uint8Array(x);
  if (ArrayBuffer.isView(x)) return new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
  throw new Error("StegoX：需要 Uint8Array / ArrayBuffer");
}

function assertKeySource(keySource) {
  if (keySource == null) throw new Error("StegoX：请提供口令或密钥文件");
  if (typeof keySource === "string") {
    if (keySource.length === 0) throw new Error("StegoX：请提供口令或密钥文件");
    return;
  }
  const bytes = toU8(keySource);
  if (bytes.length === 0) throw new Error("StegoX：请提供口令或密钥文件");
}

async function deriveKey(keySource, salt) {
  let raw;
  if (typeof keySource === "string") {
    raw = TE.encode(keySource);
  } else {
    const digest = await crypto.subtle.digest(STEGOX_HASH, toU8(keySource));
    raw = new Uint8Array(digest);
  }
  const material = await crypto.subtle.importKey("raw", raw, { name: "PBKDF2" }, false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: STEGOX_PBKDF2_ITERATIONS, hash: STEGOX_HASH },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

function buildTail(format, totalLen, iv, encLen, salt) {
  const tail = new ArrayBuffer(STEGOX_TAIL_LEN);
  const v = new DataView(tail);
  v.setUint32(0, STEGOX_MAGIC, true);
  v.setUint8(4, format);
  v.setFloat64(5, totalLen, true);
  new Uint8Array(tail, 13, 12).set(iv);
  v.setUint32(25, encLen, true);
  new Uint8Array(tail, 29, 16).set(salt);
  return new Uint8Array(tail);
}

/** 组装 manifest 明文（内存模式）：1B 保留 + u32 manifestLen + JSON + 文件字节 */
function buildPacked(text, files) {
  const manifest = { text: text || "", files: [] };
  const parts = [];
  let offset = 0;
  for (const f of files || []) {
    const bytes = toU8(f.bytes);
    manifest.files.push({ name: String(f.name ?? "payload.bin"), size: bytes.length, offset });
    parts.push(bytes);
    offset += bytes.length;
  }
  const mBytes = TE.encode(JSON.stringify(manifest));
  const head = new Uint8Array(5);
  new DataView(head.buffer).setUint32(1, mBytes.length, true);
  const total = 5 + mBytes.length + offset;
  const out = new Uint8Array(total);
  out.set(head, 0);
  out.set(mBytes, 5);
  let p = 5 + mBytes.length;
  for (const b of parts) { out.set(b, p); p += b.length; }
  return { packed: out, totalLen: total, manifest };
}

/** 组装 manifest 与拼接文件字节（流式模式） */
function buildStreamPayload(text, files) {
  const manifest = { text: text || "", files: [] };
  const parts = [];
  let offset = 0;
  for (const f of files || []) {
    const bytes = toU8(f.bytes);
    manifest.files.push({ name: String(f.name ?? "payload.bin"), size: bytes.length, offset });
    parts.push(bytes);
    offset += bytes.length;
  }
  const payload = new Uint8Array(offset);
  let p = 0;
  for (const b of parts) { payload.set(b, p); p += b.length; }
  return { manifest, payload, totalLen: offset };
}

/**
 * 生成 StegoX 容器（内存模式 FORMAT_MEMORY）
 * @param {object} o
 * @param {Uint8Array|ArrayBuffer} o.carrier 载体文件字节
 * @param {string|Uint8Array} o.keySource 口令字符串或密钥文件字节
 * @param {string} [o.text] 隐藏文本
 * @param {{name:string,bytes:Uint8Array|ArrayBuffer}[]} [o.files] 隐藏文件
 * @returns {Promise<Uint8Array>} 容器文件字节
 */
export async function stegoxEmbed({ carrier, keySource, text = "", files = [] }) {
  assertKeySource(keySource);
  if (!text && (!files || files.length === 0)) throw new Error("StegoX：没有要隐藏的内容");
  const carrierBytes = toU8(carrier);
  const { packed, totalLen } = buildPacked(text, files);

  // 容器格式不变：salt 16B、IV 12B；仅把字节来源切到统一随机源，默认档仍为系统熵直通。
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(keySource, salt);
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, packed));
  const tail = buildTail(STEGOX_FORMAT_MEMORY, totalLen, iv, enc.length, salt);

  const out = new Uint8Array(carrierBytes.length + enc.length + STEGOX_TAIL_LEN);
  out.set(carrierBytes, 0);
  out.set(enc, carrierBytes.length);
  out.set(tail, carrierBytes.length + enc.length);
  return out;
}

/**
 * 生成 StegoX 容器（流式分块模式 FORMAT_STREAM = 2）
 * @param {object} o
 * @param {Uint8Array|ArrayBuffer} o.carrier 载体文件字节
 * @param {string|Uint8Array} o.keySource 口令字符串或密钥文件字节
 * @param {string} [o.text] 隐藏文本
 * @param {{name:string,bytes:Uint8Array|ArrayBuffer}[]} [o.files] 隐藏文件
 * @param {number} [o.chunkSize] 分块大小（默认 STEGOX_CHUNK_SIZE = 1 MiB）
 * @returns {Promise<Uint8Array>} 容器文件字节
 */
export async function stegoxEmbedStream({ carrier, keySource, text = "", files = [], chunkSize = STEGOX_CHUNK_SIZE }) {
  assertKeySource(keySource);
  if (!text && (!files || files.length === 0)) throw new Error("StegoX：没有要隐藏的内容");
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0) {
    throw new Error("StegoX：分块大小必须为正整数");
  }
  const carrierBytes = toU8(carrier);
  const { manifest, payload, totalLen } = buildStreamPayload(text, files);

  const salt = randomBytes(16);
  const key = await deriveKey(keySource, salt);

  const chunks = [];
  let chunksLen = 0;
  for (let p = 0; p < totalLen; p += chunkSize) {
    const end = Math.min(p + chunkSize, totalLen);
    const iv = randomBytes(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, payload.subarray(p, end)));
    chunks.push(iv, ct);
    chunksLen += iv.length + ct.length;
  }

  const mBytes = TE.encode(JSON.stringify(manifest));
  const mIv = randomBytes(12);
  const mEnc = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: mIv }, key, mBytes));
  const tail = buildTail(STEGOX_FORMAT_STREAM, totalLen, mIv, mEnc.length, salt);

  const out = new Uint8Array(carrierBytes.length + chunksLen + mEnc.length + STEGOX_TAIL_LEN);
  let off = 0;
  out.set(carrierBytes, off); off += carrierBytes.length;
  for (const part of chunks) { out.set(part, off); off += part.length; }
  out.set(mEnc, off); off += mEnc.length;
  out.set(tail, off);
  return out;
}

/** 从 manifest 取回复原内容 */
function unpackManifest(manifest, payloadBytes, payloadStart) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new Error("StegoX：manifest 结构非法");
  }
  const entries = manifest.files == null ? [] : manifest.files;
  if (!Array.isArray(entries)) throw new Error("StegoX：manifest 文件列表非法");
  const files = [];
  for (const f of entries) {
    if (!f || typeof f !== "object") throw new Error("StegoX：manifest 文件条目非法");
    if (!Number.isSafeInteger(f.offset) || !Number.isSafeInteger(f.size) || f.offset < 0 || f.size < 0) {
      throw new Error("StegoX：文件偏移越界");
    }
    const start = payloadStart + f.offset;
    const end = start + f.size;
    if (start < payloadStart || end < start || end > payloadBytes.length) {
      throw new Error("StegoX：文件偏移越界");
    }
    files.push({ name: String(f.name ?? "payload.bin"), bytes: payloadBytes.subarray(start, end) });
  }
  return { text: typeof manifest.text === "string" ? manifest.text : "", files };
}

async function unpackMemory(data, key) {
  const tail = data.subarray(data.length - STEGOX_TAIL_LEN);
  const v = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  const totalLen = v.getFloat64(5, true);
  const iv = tail.slice(13, 25);
  const encLen = v.getUint32(25, true);
  const encStart = data.length - STEGOX_TAIL_LEN - encLen;
  if (encLen < STEGOX_GCM_TAG_LEN || encStart < 0) throw new Error("StegoX：容器长度不足");
  const encBuf = data.subarray(encStart, encStart + encLen);
  let plain;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, encBuf));
  } catch {
    throw new Error("StegoX：解密失败（口令/密钥文件不对，或容器被改动）");
  }
  if (plain.length < 5) throw new Error("StegoX：manifest 头不完整");
  const pv = new DataView(plain.buffer, plain.byteOffset, plain.byteLength);
  const jsonLen = pv.getUint32(1, true);
  if (5 + jsonLen > plain.length) throw new Error("StegoX：manifest 长度越界");
  let manifest;
  try {
    manifest = JSON.parse(TD.decode(plain.subarray(5, 5 + jsonLen)));
  } catch {
    throw new Error("StegoX：manifest 不是合法 JSON");
  }
  const payloadStart = 5 + jsonLen;
  const payload = plain.subarray(payloadStart);
  if (!Number.isSafeInteger(totalLen) || plain.length !== totalLen) {
    throw new Error(`StegoX：明文长度不符（头部 ${totalLen}，实际 ${plain.length}）`);
  }
  return unpackManifest(manifest, payload, 0);
}

async function unpackStream(data, key, chunkSize = STEGOX_CHUNK_SIZE) {
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0) {
    throw new Error("StegoX：分块大小必须为正整数");
  }
  const tail = data.subarray(data.length - STEGOX_TAIL_LEN);
  const v = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  const totalLen = v.getFloat64(5, true);
  if (!Number.isSafeInteger(totalLen) || totalLen < 0) {
    throw new Error("StegoX：流式载荷总长度非法");
  }
  const mIv = tail.slice(13, 25);
  const mEncLen = v.getUint32(25, true);
  const mEncStart = data.length - STEGOX_TAIL_LEN - mEncLen;
  if (mEncLen < STEGOX_GCM_TAG_LEN || mEncStart < 0) throw new Error("StegoX：容器长度不足");
  let manifestBytes;
  try {
    manifestBytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: mIv }, key, data.subarray(mEncStart, mEncStart + mEncLen)));
  } catch {
    throw new Error("StegoX：解密失败（口令/密钥文件不对，或容器被改动）");
  }
  let manifest;
  try { manifest = JSON.parse(TD.decode(manifestBytes)); }
  catch { throw new Error("StegoX：manifest 不是合法 JSON"); }

  const numBlocks = totalLen === 0 ? 0 : Math.ceil(totalLen / chunkSize);
  const cipherLen = numBlocks * 12 + totalLen + numBlocks * STEGOX_GCM_TAG_LEN;
  const start = mEncStart - cipherLen;
  if (start < 0) throw new Error("StegoX：载荷区长度不足");
  const plain = new Uint8Array(totalLen);
  let off = start, p = 0;
  for (let i = 0; i < numBlocks; i++) {
    const plainLen = Math.min(chunkSize, totalLen - p);
    const iv = data.slice(off, off + 12);
    const ct = data.subarray(off + 12, off + 12 + plainLen + STEGOX_GCM_TAG_LEN);
    let block;
    try { block = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct)); }
    catch { throw new Error(`StegoX：第 ${i + 1} 块解密失败（容器被改动或密钥不符）`); }
    plain.set(block, p);
    p += plainLen;
    off += 12 + plainLen + STEGOX_GCM_TAG_LEN;
  }
  return unpackManifest(manifest, plain, 0);
}

/**
 * 解析 StegoX 容器（自动识别内存/流式）
 * @param {object} o
 * @param {Uint8Array|ArrayBuffer} o.data 容器文件字节
 * @param {string|Uint8Array} o.keySource 口令或密钥文件字节
 * @param {number} [o.chunkSize] 流式分块大小（默认 STEGOX_CHUNK_SIZE = 1 MiB）
 * @returns {Promise<{format:number,text:string,files:{name:string,bytes:Uint8Array}[]}>}
 */
export async function stegoxExtract({ data, keySource, chunkSize = STEGOX_CHUNK_SIZE }) {
  assertKeySource(keySource);
  const bytes = toU8(data);
  if (bytes.length < STEGOX_TAIL_LEN + 1) throw new Error("StegoX：文件太短，不是本格式容器");
  const tail = bytes.subarray(bytes.length - STEGOX_TAIL_LEN);
  const v = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  if (v.getUint32(0, true) !== STEGOX_MAGIC) throw new Error("StegoX：未找到魔数，不是本格式容器");
  const format = v.getUint8(4);
  const salt = tail.subarray(29, 45);
  const key = await deriveKey(keySource, salt);
  if (format === STEGOX_FORMAT_MEMORY) return { format, ...(await unpackMemory(bytes, key)) };
  if (format === STEGOX_FORMAT_STREAM) return { format, ...(await unpackStream(bytes, key, chunkSize)) };
  throw new Error(`StegoX：未知格式编号 ${format}`);
}

/** 判断是否 StegoX 容器（只看尾部魔数，不做解密） */
export function stegoxDetect(data) {
  const bytes = toU8(data);
  if (bytes.length < STEGOX_TAIL_LEN) return false;
  const tail = bytes.subarray(bytes.length - STEGOX_TAIL_LEN);
  return new DataView(tail.buffer, tail.byteOffset, tail.byteLength).getUint32(0, true) === STEGOX_MAGIC;
}

// ============ op 注册（完整双槽 + 密钥文件 + 流式编码，100% 向后兼容旧调用） ============
function _inputBytes(x) {
  if (typeof x === "string") return TE.encode(x);
  return toU8(x);
}

function _resolveCarrier(input, p) {
  const slot = p?.fields?.carrier;
  if (slot) {
    if (slot.kind === "bytes") return toU8(slot.value);
    if (slot.kind === "text") return _inputBytes(slot.value);
  }
  if (p && p.rawBytes != null) return toU8(p.rawBytes);
  return _inputBytes(input);
}

function _resolvePayloadFiles(p) {
  const slot = p?.fields?.payloadFile;
  if (!slot) return [];
  if (slot.kind === "bytes") {
    return [{ name: String(slot.name || "payload.bin"), bytes: toU8(slot.value) }];
  }
  if (slot.kind === "text" && slot.value.length > 0) {
    return [{ name: "payload.txt", bytes: TE.encode(slot.value) }];
  }
  return [];
}

/**
 * 密钥优先级（明确无歧义）：
 *   1. 若提供非空 keyFile 槽位，则按密钥文件模式以 SHA-512(keyFileBytes) 派生密钥（优先于口令 pwd）；
 *   2. 否则回退到口令 pwd（UTF-8 字节）；
 *   3. 两者均为空时明确抛错。
 */
function _resolveKeySource(p) {
  const keySlot = p?.fields?.keyFile;
  if (keySlot) {
    if (keySlot.kind === "bytes") {
      const kb = toU8(keySlot.value);
      if (kb.length > 0) return { keySource: kb, keyMode: "keyFile" };
    } else if (keySlot.kind === "text" && keySlot.value.length > 0) {
      return { keySource: TE.encode(keySlot.value), keyMode: "keyFile" };
    }
  }
  const pwd = String(p?.pwd ?? "");
  if (pwd.length > 0) return { keySource: pwd, keyMode: "password" };
  throw new Error("StegoX：请提供口令或密钥文件");
}

register({
  id: "stegox",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:steganography", "purpose:confidentiality", "data:bytes"],
  cat: "stegoFile",
  name: "StegoX 深层隐写",
  desc: "StegoX 容器兼容：编码支持内存模式（格式 1）与 1 MiB 流式分块模式（格式 2），可将文本与可选载荷文件加密追加至任意载体尾部（AES-256-GCM + PBKDF2-SHA512 25 万次 + 48B 尾部头）；编码与解码均支持口令或密钥文件（SHA-512 派生，提供密钥文件时优先于口令），解码自动识别格式并提取文本与全部文件",
  acceptsBytes: true,
  autoRun: false, // 逐键不自动运算：口令/密钥文件/文本输入完再点「转换」
  fieldsMode: "slots",
  fields: [
    {
      key: "carrier",
      label: "载体 / 容器文件",
      labelKey: "op.stegox.field.carrier",
      accepts: ["bytes", "file", "text"],
      fileImport: "bytes",
      legacyArea: "ioIn:0",
      required: true,
      directions: ["encode", "decode"],
      placeholder: "编码：选择或拖入任意载体文件；解码：选择或拖入 StegoX 容器文件",
    },
    {
      key: "payloadFile",
      label: "隐藏载荷文件（可选，仅编码）",
      labelKey: "op.stegox.field.payloadFile",
      accepts: ["bytes", "file", "text"],
      fileImport: "bytes",
      optional: true,
      required: false,
      allowEmpty: true,
      directions: ["encode"],
      placeholder: "可选：选择要一并隐藏的文件（保留原文件名）",
    },
    {
      key: "keyFile",
      label: "密钥文件（可选，优先于口令）",
      labelKey: "op.stegox.field.keyFile",
      accepts: ["bytes", "file", "text"],
      fileImport: "bytes",
      optional: true,
      required: false,
      allowEmpty: true,
      sensitive: true,
      directions: ["encode", "decode"],
      placeholder: "可选：选择密钥文件（按 SHA-512 派生密钥；提供时优先于口令）",
    },
  ],
  params: [
    {
      sensitive: true,
      key: "pwd",
      label: "口令（与密钥文件二选一）",
      labelKey: "op.stegox.param.pwd",
      type: "password",
      default: "",
      placeholder: "与加密时完全一致；提供密钥文件时可留空",
    },
    {
      key: "format",
      dir: "encode",
      label: "容器格式（仅编码）",
      labelKey: "op.stegox.param.format",
      type: "select",
      default: "memory",
      options: [
        { value: "memory", label: "内存模式（格式 1，单块加密）", labelKey: "op.stegox.param.format.memory" },
        { value: "stream", label: "流式模式（格式 2，1 MiB 分块加密）", labelKey: "op.stegox.param.format.stream" },
      ],
    },
    {
      key: "text",
      dir: "encode",
      label: "要隐藏的文本（仅编码）",
      labelKey: "op.stegox.param.text",
      type: "textarea",
      default: "",
      placeholder: "可选；可单独隐藏文本，或与载荷文件一并隐藏",
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "容器摘要 JSON", labelKey: "op.stegox.port.summary" },
      { key: "container", source: "bytes", format: "bytes", directions: ["encode"], label: "容器字节", labelKey: "op.stegox.port.container" },
      { key: "hiddenText", source: "json", path: ["hiddenText"], format: "text", directions: ["decode"], label: "隐藏文本", labelKey: "op.stegox.port.hiddenText" },
      { key: "format", source: "json", path: ["formatName"], format: "text", label: "容器格式", labelKey: "op.stegox.port.format" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.stegox.port.status" },
    ],
  },
  encode: async (input, p = {}) => {
    const { keySource, keyMode } = _resolveKeySource(p);
    const carrier = _resolveCarrier(input, p);
    if (!carrier.length) throw new Error("StegoX：请先载入载体文件（图片/文档/任意文件）");
    const text = String(p.text ?? "");
    const files = _resolvePayloadFiles(p);
    if (!text && files.length === 0) throw new Error("StegoX：请提供要隐藏的文本或载荷文件");
    const format = String(p.format || "memory");
    if (format !== "memory" && format !== "stream") {
      throw new Error(`StegoX：不支持的容器格式 ${format}`);
    }
    const out = format === "stream"
      ? await stegoxEmbedStream({ carrier, keySource, text, files })
      : await stegoxEmbed({ carrier, keySource, text, files });
    const formatCode = format === "stream" ? STEGOX_FORMAT_STREAM : STEGOX_FORMAT_MEMORY;
    const lines = [
      `=== StegoX 隐写（${format === "stream" ? "流式格式" : "内存格式"}）===`,
      `密钥方式：${keyMode === "keyFile" ? "密钥文件（SHA-512）" : "口令"}`,
      `载体 ${carrier.length} B + 载荷 ${out.length - carrier.length} B（含 48 B 尾部头）`,
      `隐藏文本 ${text.length} 字；隐藏文件 ${files.length} 个`,
    ];
    for (const f of files) lines.push(`- ${f.name}（${f.bytes.length} B）`);
    lines.push("输出为新文件；原载体未被修改。");
    return {
      status: "ok",
      bytes: out,
      files: [{ name: "stegox_container.bin", mime: "application/octet-stream", bytes: out }],
      json: {
        format: formatCode,
        formatName: format,
        keyMode,
        carrierBytes: carrier.length,
        payloadBytes: out.length - carrier.length,
        totalBytes: out.length,
        textLength: text.length,
        fileCount: files.length,
        fileNames: files.map((f) => f.name),
      },
      text: lines.join("\n"),
    };
  },
  decode: async (input, p = {}) => {
    const { keySource, keyMode } = _resolveKeySource(p);
    const data = _resolveCarrier(input, p);
    const r = await stegoxExtract({ data, keySource });
    const formatName = r.format === STEGOX_FORMAT_MEMORY ? "memory" : "stream";
    const lines = [
      "=== StegoX 提取 ===",
      `格式：${r.format === STEGOX_FORMAT_MEMORY ? "内存（1）" : "流式（2）"}`,
      `密钥方式：${keyMode === "keyFile" ? "密钥文件（SHA-512）" : "口令"}`,
      `隐藏文本：${r.text || "（无）"}`,
      `隐藏文件：${r.files.length} 个`,
    ];
    for (const f of r.files) lines.push(`- ${f.name}（${f.bytes.length} B）`);
    return {
      status: "ok",
      text: lines.join("\n"),
      files: r.files.map((f) => ({ name: f.name, mime: "application/octet-stream", bytes: f.bytes })),
      json: {
        format: r.format,
        formatName,
        keyMode,
        hiddenText: r.text,
        fileCount: r.files.length,
        files: r.files.map((f) => ({ name: f.name, size: f.bytes.length })),
      },
    };
  },
});

export { _inputBytes };
