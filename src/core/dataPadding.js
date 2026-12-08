/*
 * dataPadding.js — 独立数据填充与去填充编解码模块（纯 JS，零 UI/DOM 依赖）。
 *
 * 支持 5 种标准分组填充方案（双向 encode=填充 / decode=去填充与严格校验）：
 *   - pkcs7      : RFC 5652 §6.3（末字节与全部填充字节均为 padLen ∈ [1, blockSize]）
 *   - iso7816_4  : ISO/IEC 7816-4 / ISO/IEC 9797-1 M2（0x80 后补 0x00，末块内严格校验 0x80 标记与全零尾字节）
 *   - iso10126   : ISO 10126-2（随机填充字节经 randSource.randomBytes 生成 + 末字节 padLen）
 *   - ansix923   : ANSI X9.23（中间填充字节严格全 0x00 + 末字节 padLen）
 *   - zero       : Zero padding（补 0x00 至 blockSize 倍数；去填充剥除末尾 0x00，记录不可逆边界）
 */
import { register } from "./registry.js";
import { randomBytes as randBytes } from "./randSource.js";
import { hexToBytes, bytesToHex, bytesToB64, finishBytesDecode } from "./bytesIo.js";

const TE = new TextEncoder();

export const PADDING_SCHEMES = Object.freeze(["pkcs7", "iso7816_4", "iso10126", "ansix923", "zero"]);

const SCHEME_ALIASES = Object.freeze({
  pkcs7: "pkcs7",
  pkcs5: "pkcs7",
  iso7816_4: "iso7816_4",
  iso78164: "iso7816_4",
  "iso7816-4": "iso7816_4",
  iso7816: "iso7816_4",
  iso9797_1: "iso7816_4",
  iso10126: "iso10126",
  "iso10126-2": "iso10126",
  ansix923: "ansix923",
  x923: "ansix923",
  "ansi-x9.23": "ansix923",
  "ansi_x9.23": "ansix923",
  zero: "zero",
  zeros: "zero",
});

export function normalizePaddingScheme(scheme = "pkcs7") {
  const key = String(scheme ?? "pkcs7").trim().toLowerCase().replace(/\s+/g, "");
  const norm = SCHEME_ALIASES[key];
  if (!norm) {
    throw new Error(`不支持的填充方案：${scheme}（合法：${PADDING_SCHEMES.join(" / ")}）`);
  }
  return norm;
}

export function validateBlockSize(raw = 16) {
  let n;
  if (raw === undefined || raw === null || raw === "") {
    n = 16;
  } else if (typeof raw === "boolean") {
    throw new Error(`块大小 blockSize 非法：不能为布尔值（需 2..255 整数）`);
  } else if (typeof raw === "number") {
    n = raw;
  } else {
    const s = String(raw).trim();
    if (!/^-?\d+$/.test(s)) {
      throw new Error(`块大小 blockSize 必须为整数（收到 ${JSON.stringify(raw)}）`);
    }
    n = Number(s);
  }
  if (!Number.isInteger(n) || n < 2 || n > 255) {
    throw new Error(`块大小 blockSize 越界：${n}（合法范围为 2..255 的整数）`);
  }
  return n;
}

function toU8(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) return Uint8Array.from(input);
  throw new TypeError("数据必须为 Uint8Array 或字节数组");
}

/**
 * 纯字节级数据填充。
 * @param {Uint8Array} data
 * @param {{ scheme?: string, blockSize?: number, randOverride?: { mode?: string, seed?: string } }} [opts]
 * @returns {Uint8Array}
 */
export function padData(data, opts = {}) {
  const src = toU8(data);
  const scheme = normalizePaddingScheme(opts.scheme ?? "pkcs7");
  const blockSize = validateBlockSize(opts.blockSize ?? 16);

  const rem = src.length % blockSize;
  const padLen = scheme === "zero" ? (rem === 0 ? 0 : blockSize - rem) : (blockSize - rem);

  if (padLen === 0) {
    return new Uint8Array(src);
  }

  const out = new Uint8Array(src.length + padLen);
  out.set(src, 0);

  if (scheme === "pkcs7") {
    out.fill(padLen, src.length);
  } else if (scheme === "iso7816_4") {
    out[src.length] = 0x80;
    // 其余填充字节默认为 0x00
  } else if (scheme === "iso10126") {
    if (padLen > 1) {
      // 必须经 randSource.randomBytes 产生随机填充字节，禁止直调 crypto.getRandomValues
      const rnd = randBytes(padLen - 1, opts.randOverride);
      out.set(rnd, src.length);
    }
    out[out.length - 1] = padLen;
  } else if (scheme === "ansix923") {
    // 前 padLen - 1 字节默认为 0x00
    out[out.length - 1] = padLen;
  } else if (scheme === "zero") {
    // 尾部保持 0x00
  }

  return out;
}

/**
 * 纯字节级严格去填充（对每类填充结构做严格校验，拒绝篡改/非块整数倍输入）。
 * @param {Uint8Array} data
 * @param {{ scheme?: string, blockSize?: number }} [opts]
 * @returns {Uint8Array}
 */
export function unpadData(data, opts = {}) {
  const src = toU8(data);
  const scheme = normalizePaddingScheme(opts.scheme ?? "pkcs7");
  const blockSize = validateBlockSize(opts.blockSize ?? 16);

  if (src.length === 0 || src.length % blockSize !== 0) {
    throw new Error(`待去填充数据长度非法：${src.length} 字节（不能为空且必须为块大小 ${blockSize} 的整数倍）`);
  }

  if (scheme === "zero") {
    let end = src.length;
    while (end > 0 && src[end - 1] === 0x00) end--;
    return src.slice(0, end);
  }

  if (scheme === "iso7816_4") {
    const blockStart = src.length - blockSize;
    let i = src.length - 1;
    while (i >= blockStart && src[i] === 0x00) i--;
    if (i < blockStart || src[i] !== 0x80) {
      throw new Error("ISO/IEC 7816-4 去填充校验失败：末块缺少 0x80 起始标记或标记后存在非零字节");
    }
    return src.slice(0, i);
  }

  const padLen = src[src.length - 1];
  if (padLen < 1 || padLen > blockSize) {
    throw new Error(`${scheme} 去填充校验失败：末字节填充长度 ${padLen} 越界（允许 1..${blockSize}）`);
  }
  const padStart = src.length - padLen;

  if (scheme === "pkcs7") {
    for (let i = padStart; i < src.length; i++) {
      if (src[i] !== padLen) {
        throw new Error(`PKCS#7 去填充校验失败：位置 ${i} 字节为 0x${src[i].toString(16).padStart(2, "0")}，期望 0x${padLen.toString(16).padStart(2, "0")}`);
      }
    }
  } else if (scheme === "ansix923") {
    for (let i = padStart; i < src.length - 1; i++) {
      if (src[i] !== 0x00) {
        throw new Error(`ANSI X9.23 去填充校验失败：位置 ${i} 中间填充字节非 0x00（实际 0x${src[i].toString(16).padStart(2, "0")}）`);
      }
    }
  }
  // iso10126 仅验证末字节 padLen ∈ [1, blockSize] 及整块对齐
  return src.slice(0, padStart);
}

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
    if (ch === 45) ch = 43;
    else if (ch === 95) ch = 47;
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

function decodeHexClean(raw) {
  const s = String(raw ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) return new Uint8Array(0);
  return hexToBytes(s);
}

function decodeByEnc(text, enc) {
  const mode = String(enc || "utf8").toLowerCase();
  if (mode === "utf8") return TE.encode(String(text ?? ""));
  if (mode === "hex") return decodeHexClean(text);
  if (mode === "base64") return decodeBase64Strict(text);
  throw new Error(`不支持的编码：${enc}（合法：utf8 / hex / base64）`);
}

function encodeByEnc(bytes, enc, name) {
  const mode = String(enc || "hex").toLowerCase();
  if (mode === "hex") return bytesToHex(bytes);
  if (mode === "base64") return bytesToB64(bytes);
  if (mode === "utf8") return finishBytesDecode(bytes, { textMode: "escape", name });
  throw new Error(`不支持的输出编码：${enc}（合法：hex / base64 / utf8）`);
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
  id: "dataPadding",
  ioPresentation: {
    version: 1,
    input: {
      encode: { owner: "operation", defaultView: "text", parameter: "inEnc" },
      decode: { owner: "operation", defaultView: "text", parameter: "outEnc" },
    },
    output: {
      encode: { owner: "operation", defaultView: "text", parameter: "outEnc" },
      decode: { owner: "operation", defaultView: "text", parameter: "inEnc" },
    },
  },
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "purpose:transformation", "data:bytes"],
  cat: "text",
  name: "分组填充与去填充 (Data Padding)",
  desc: "独立数据填充与严格去填充编解码：支持 PKCS#7、ISO/IEC 7816-4、ISO 10126（走统一随机源）、ANSI X9.23 与 Zero 五种填充，支持 2..255 任意块大小及明文/Hex/Base64 往返与篡改拒绝",
  acceptsBytes: true,
  params: [
    {
      key: "scheme",
      label: "填充方案",
      labelKey: "op.dataPadding.param.scheme",
      type: "select",
      default: "pkcs7",
      options: [
        { value: "pkcs7", label: "PKCS#7（RFC 5652）", labelKey: "op.dataPadding.scheme.pkcs7" },
        { value: "iso7816_4", label: "ISO/IEC 7816-4（0x80 + 0x00）", labelKey: "op.dataPadding.scheme.iso7816_4" },
        { value: "iso10126", label: "ISO 10126（随机字节 + 末字节长度）", labelKey: "op.dataPadding.scheme.iso10126" },
        { value: "ansix923", label: "ANSI X9.23（0x00... + 末字节长度）", labelKey: "op.dataPadding.scheme.ansix923" },
        { value: "zero", label: "Zero（0x00 补齐，不可逆）", labelKey: "op.dataPadding.scheme.zero" },
      ],
    },
    {
      key: "blockSize",
      label: "分组字节大小 (2..255)",
      labelKey: "op.dataPadding.param.blockSize",
      type: "number",
      default: 16,
      placeholder: "默认 16（范围 2..255）",
    },
    {
      key: "inEnc",
      label: "明文编码 (encode输入/decode输出)",
      labelKey: "op.dataPadding.param.inEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.dataPadding.enc.utf8" },
        { value: "hex", label: "十六进制 (Hex)", labelKey: "op.dataPadding.enc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.dataPadding.enc.base64" },
      ],
    },
    {
      key: "outEnc",
      label: "填充数据编码 (encode输出/decode输入)",
      labelKey: "op.dataPadding.param.outEnc",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "十六进制 (Hex)", labelKey: "op.dataPadding.enc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.dataPadding.enc.base64" },
      ],
    },
  ],
  encode: (text, p = {}) => {
    const data = rawBytesOrNull(p, text) || decodeByEnc(text, p.inEnc || "utf8");
    const padded = padData(data, {
      scheme: p.scheme || "pkcs7",
      blockSize: p.blockSize ?? 16,
    });
    return encodeByEnc(padded, p.outEnc || "hex", "padded.bin");
  },
  decode: (text, p = {}) => {
    const data = rawBytesOrNull(p, text) || decodeByEnc(text, p.outEnc || "hex");
    const unpadded = unpadData(data, {
      scheme: p.scheme || "pkcs7",
      blockSize: p.blockSize ?? 16,
    });
    return encodeByEnc(unpadded, p.inEnc || "utf8", "unpadded.bin");
  },
});
