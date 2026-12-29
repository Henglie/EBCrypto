/*
 * lovelyPngOp.js — LovelyPNG formal operation registration & headless pure-JS runner.
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 *
 * Default mode="page" opens the full interactive PNG studio workbench;
 * 9 pure-JS headless modes (inspect / repair / forensics / carve / apng / color /
 * metadata / optimize / sample) run deterministically in Node, Workers, CLI & recipes
 * with zero DOM, zero network, and zero Node built-ins.
 */
import { register } from "./registry.js";
import * as LP from "./lovelyPng/index.js";
import { inspectImageEvidence, LOVELY_PIC_URL } from "./lovelyPng/imageEvidence.js";

const LP_PAGE_MESSAGE =
  "LovelyPNG 是交互式 PNG 图像工坊。请在左侧「图像 / 二维码」中打开 LovelyPNG 交互工作台；" +
  "或将运行模式 mode 切换为 inspect / repair / forensics / carve / apng / color / metadata / optimize / sample " +
  "以启用纯 JS 无头模式（本 op 不参与一键解码）。";

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64_ALPHABET.length; i++) table[B64_ALPHABET.charCodeAt(i)] = i;
  return table;
})();

const SRGB_INTENT_NAMES = Object.freeze([
  "Perceptual (0)",
  "Relative Colorimetric (1)",
  "Saturation (2)",
  "Absolute Colorimetric (3)",
]);

const MIME_BY_EXT = Object.freeze({
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  bmp: "image/bmp",
  zip: "application/zip",
  gz: "application/gzip",
  bz2: "application/x-bzip2",
  lzma: "application/x-lzma",
  zlib: "application/zlib",
  txt: "text/plain",
  bin: "application/octet-stream",
});

const MODE_OPTIONS = [
  { value: "page", label: "交互工作台（完整 UI）", labelKey: "op.lovelyPng.param.mode.page" },
  { value: "inspect", label: "结构解析与规范校验（inspect）", labelKey: "op.lovelyPng.param.mode.inspect" },
  { value: "evidence", label: "多格式原始容器取证（evidence）", labelKey: "op.lovelyPng.param.mode.evidence" },
  { value: "repair", label: "9 引擎智能体检与修复（repair）", labelKey: "op.lovelyPng.param.mode.repair" },
  { value: "forensics", label: "深度隐写搜查与位平面提取（forensics）", labelKey: "op.lovelyPng.param.mode.forensics" },
  { value: "carve", label: "尾随流、侧信道与像素雕刻（carve）", labelKey: "op.lovelyPng.param.mode.carve" },
  { value: "apng", label: "APNG 帧解析与隐写取证（apng）", labelKey: "op.lovelyPng.param.mode.apng" },
  { value: "color", label: "调色板与色彩配置分析（color）", labelKey: "op.lovelyPng.param.mode.color" },
  { value: "metadata", label: "元数据、AI 提示词与隐私审计（metadata）", labelKey: "op.lovelyPng.param.mode.metadata" },
  { value: "optimize", label: "体积拆解与无损重压缩（optimize）", labelKey: "op.lovelyPng.param.mode.optimize" },
  { value: "sample", label: "生成内置演练样本（sample）", labelKey: "op.lovelyPng.param.mode.sample" },
];

const SAMPLE_OPTIONS = [
  { value: "studio_demo", label: "基础积木演示图（studio_demo）", labelKey: "op.lovelyPng.param.sampleId.studio_demo" },
  { value: "ai_artwork", label: "AI 生成元数据与隐私样本（ai_artwork）", labelKey: "op.lovelyPng.param.sampleId.ai_artwork" },
  { value: "pixel_palette", label: "索引调色板像素画（pixel_palette）", labelKey: "op.lovelyPng.param.sampleId.pixel_palette" },
  { value: "bouncing_apng", label: "APNG 动图取证样本（bouncing_apng）", labelKey: "op.lovelyPng.param.sampleId.bouncing_apng" },
  { value: "forensics_lab", label: "综合隐写实验样本（forensics_lab）", labelKey: "op.lovelyPng.param.sampleId.forensics_lab" },
  { value: "corrupted_demo", label: "损坏 PNG 修复演练样本（corrupted_demo）", labelKey: "op.lovelyPng.param.sampleId.corrupted_demo" },
];

const REPAIR_ACTION_OPTIONS = [
  { value: "diagnose", label: "仅体检诊断（不修改字节）", labelKey: "op.lovelyPng.param.repairAction.diagnose" },
  { value: "auto", label: "一键智能自动修复", labelKey: "op.lovelyPng.param.repairAction.auto" },
  { value: "ihdrCrc", label: "Engine A：IHDR CRC 宽高反推", labelKey: "op.lovelyPng.param.repairAction.ihdrCrc" },
  { value: "idatFactor", label: "Engine B：IDAT 像素流因数分解", labelKey: "op.lovelyPng.param.repairAction.idatFactor" },
  { value: "salvage", label: "Engine D：截断/残缺 IDAT 挽救", labelKey: "op.lovelyPng.param.repairAction.salvage" },
  { value: "resync", label: "Engine E：字节流重同步与换行修复", labelKey: "op.lovelyPng.param.repairAction.resync" },
  { value: "cgbi", label: "Engine F：Apple iOS CgBI 还原", labelKey: "op.lovelyPng.param.repairAction.cgbi" },
  { value: "structure", label: "Engine G：签名/大小写/块序/IEND/CRC 修复", labelKey: "op.lovelyPng.param.repairAction.structure" },
  { value: "extractTrailing", label: "Engine H：提取尾随隐藏 PNG", labelKey: "op.lovelyPng.param.repairAction.extractTrailing" },
  { value: "reorderIdat", label: "Engine I：乱序 IDAT 排列还原", labelKey: "op.lovelyPng.param.repairAction.reorderIdat" },
];

const REPAIR_ACTION_ALIASES = Object.freeze({
  crcDims: "ihdrCrc",
  idatDims: "idatFactor",
  rawResync: "resync",
  embedded: "extractTrailing",
  unscramble: "reorderIdat",
});

const SALVAGE_MODE_OPTIONS = [
  { value: "padTransparent", label: "缺失行透明像素补齐", labelKey: "op.lovelyPng.param.salvageMode.padTransparent" },
  { value: "cropToRecoveredRows", label: "裁剪至已成功恢复的行", labelKey: "op.lovelyPng.param.salvageMode.cropToRecoveredRows" },
];

const EXTRACT_CHANNEL_OPTIONS = [
  { value: "rgb", label: "RGB（三通道）", labelKey: "op.lovelyPng.param.extractChannel.rgb" },
  { value: "rgba", label: "RGBA（含透明四通道）", labelKey: "op.lovelyPng.param.extractChannel.rgba" },
  { value: "bgr", label: "BGR（反序三通道）", labelKey: "op.lovelyPng.param.extractChannel.bgr" },
  { value: "r", label: "R（红色单通道）", labelKey: "op.lovelyPng.param.extractChannel.r" },
  { value: "g", label: "G（绿色单通道）", labelKey: "op.lovelyPng.param.extractChannel.g" },
  { value: "b", label: "B（蓝色单通道）", labelKey: "op.lovelyPng.param.extractChannel.b" },
  { value: "a", label: "A（透明单通道）", labelKey: "op.lovelyPng.param.extractChannel.a" },
];

const EXTRACT_BIT_OPTIONS = [
  { value: "0", label: "Bit 0（最低有效位 LSB）", labelKey: "op.lovelyPng.param.extractBit.0" },
  { value: "1", label: "Bit 1（次低位）", labelKey: "op.lovelyPng.param.extractBit.1" },
  { value: "2", label: "Bit 2（第 2 位平面）", labelKey: "op.lovelyPng.param.extractBit.2" },
  { value: "3", label: "Bit 3（第 3 位平面）", labelKey: "op.lovelyPng.param.extractBit.3" },
  { value: "4", label: "Bit 4（第 4 位平面）", labelKey: "op.lovelyPng.param.extractBit.4" },
  { value: "5", label: "Bit 5（第 5 位平面）", labelKey: "op.lovelyPng.param.extractBit.5" },
  { value: "6", label: "Bit 6（次高位）", labelKey: "op.lovelyPng.param.extractBit.6" },
  { value: "7", label: "Bit 7（最高有效位 MSB）", labelKey: "op.lovelyPng.param.extractBit.7" },
];

const SCAN_ORDER_OPTIONS = [
  { value: "xy", label: "xy（从左到右、从上到下）", labelKey: "op.lovelyPng.param.scanOrder.xy" },
  { value: "yx", label: "yx（从上到下、从左到右）", labelKey: "op.lovelyPng.param.scanOrder.yx" },
  { value: "xY", label: "xY（从左到右、从下到上）", labelKey: "op.lovelyPng.param.scanOrder.xY" },
  { value: "Yx", label: "Yx（从下到上、从左到右）", labelKey: "op.lovelyPng.param.scanOrder.Yx" },
  { value: "Xy", label: "Xy（从右到左、从上到下）", labelKey: "op.lovelyPng.param.scanOrder.Xy" },
  { value: "YX", label: "YX（从下到上、从右到左）", labelKey: "op.lovelyPng.param.scanOrder.YX" },
];

const BIT_ORDER_OPTIONS = [
  { value: "lsb", label: "LSB 优先（低位在前）", labelKey: "op.lovelyPng.param.bitOrder.lsb" },
  { value: "msb", label: "MSB 优先（高位在前）", labelKey: "op.lovelyPng.param.bitOrder.msb" },
];

const OUTPUT_FORMAT_OPTIONS = [
  { value: "report", label: "可读文本报告", labelKey: "op.lovelyPng.param.outputFormat.report" },
  { value: "json", label: "结构化 JSON 摘要", labelKey: "op.lovelyPng.param.outputFormat.json" },
  { value: "png", label: "输出修复/处理后的 PNG 字节", labelKey: "op.lovelyPng.param.outputFormat.png" },
];

const VALID_MODES = new Set(MODE_OPTIONS.map((o) => o.value));
const VALID_SAMPLES = new Set(SAMPLE_OPTIONS.map((o) => o.value));
const VALID_REPAIR_ACTIONS = new Set(REPAIR_ACTION_OPTIONS.map((o) => o.value));
const VALID_SALVAGE_MODES = new Set(SALVAGE_MODE_OPTIONS.map((o) => o.value));
const VALID_EXTRACT_CHANNELS = new Set(EXTRACT_CHANNEL_OPTIONS.map((o) => o.value));
const VALID_EXTRACT_BITS = new Set(EXTRACT_BIT_OPTIONS.map((o) => o.value));
const VALID_SCAN_ORDERS = new Set(SCAN_ORDER_OPTIONS.map((o) => o.value));
const VALID_BIT_ORDERS = new Set(BIT_ORDER_OPTIONS.map((o) => o.value));
const VALID_OUTPUT_FORMATS = new Set(OUTPUT_FORMAT_OPTIONS.map((o) => o.value));

// ---------------------------------------------------------------------------
// Pure-JS Byte, Encoding, Validation & Formatting Helpers
// ---------------------------------------------------------------------------

function toBytes(value) {
  if (value instanceof Uint8Array) return value;
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (Array.isArray(value)) {
    const out = new Uint8Array(value.length);
    for (let i = 0; i < value.length; i++) {
      const b = value[i];
      if (!Number.isInteger(b) || b < 0 || b > 255) return null;
      out[i] = b;
    }
    return out;
  }
  return null;
}

function encodeBase64(bytes) {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHABET[(triple >>> 18) & 0x3f];
    out += B64_ALPHABET[(triple >>> 12) & 0x3f];
    out += has1 ? B64_ALPHABET[(triple >>> 6) & 0x3f] : "=";
    out += has2 ? B64_ALPHABET[triple & 0x3f] : "=";
  }
  return out;
}

function decodeBase64Strict(raw) {
  const clean = String(raw || "").replace(/\s+/g, "");
  if (!clean || clean.length % 4 !== 0) return null;
  let pad = 0;
  if (clean.endsWith("==")) pad = 2;
  else if (clean.endsWith("=")) pad = 1;
  const bodyLen = clean.length - pad;
  const outLen = (clean.length / 4) * 3 - pad;
  const out = new Uint8Array(outLen);
  let oi = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const c2 = i + 2 < bodyLen ? clean.charCodeAt(i + 2) : -1;
    const c3 = i + 3 < bodyLen ? clean.charCodeAt(i + 3) : -1;
    if (c0 >= 128 || c1 >= 128 || (c2 >= 0 && c2 >= 128) || (c3 >= 0 && c3 >= 128)) return null;
    const v0 = B64_LOOKUP[c0];
    const v1 = B64_LOOKUP[c1];
    const v2 = c2 >= 0 ? B64_LOOKUP[c2] : 0;
    const v3 = c3 >= 0 ? B64_LOOKUP[c3] : 0;
    if (v0 < 0 || v1 < 0 || (c2 >= 0 && v2 < 0) || (c3 >= 0 && v3 < 0)) return null;
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (oi < outLen) out[oi++] = (triple >>> 16) & 0xff;
    if (oi < outLen) out[oi++] = (triple >>> 8) & 0xff;
    if (oi < outLen) out[oi++] = triple & 0xff;
  }
  return out;
}

function decodeHexStrict(raw) {
  let clean = String(raw || "").replace(/\s+/g, "");
  if (clean.startsWith("0x") || clean.startsWith("0X")) clean = clean.slice(2);
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function clampInt(value, lo, hi, fallback) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

function asBool(value, fallback) {
  if (value == null || value === "") return fallback;
  if (typeof value === "string") {
    const s = value.trim().toLowerCase();
    if (s === "false" || s === "0" || s === "no" || s === "off") return false;
    if (s === "true" || s === "1" || s === "yes" || s === "on") return true;
  }
  return Boolean(value);
}

function safeBase(name, fallback = "lovelypng") {
  return String(name || fallback)
    .replace(/\.[^.\\/]+$/, "")
    .replace(/[^\w.-]+/g, "_")
    .slice(0, 48) || fallback;
}

function humanBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KiB`;
  return `${(v / 1024 / 1024).toFixed(2)} MiB`;
}

function hex8(n) {
  return "0x" + ((n >>> 0).toString(16).toUpperCase().padStart(8, "0"));
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    (r & 0xff).toString(16).padStart(2, "0") +
    (g & 0xff).toString(16).padStart(2, "0") +
    (b & 0xff).toString(16).padStart(2, "0")
  ).toUpperCase();
}

function readU16Be(buf, off) {
  return ((buf[off] << 8) | buf[off + 1]) >>> 0;
}

function readU32Be(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

function mimeForExt(ext) {
  const k = String(ext || "bin").toLowerCase().replace(/^\./, "");
  return MIME_BY_EXT[k] || "application/octet-stream";
}

function extFromDetectedFormat(fmt) {
  const s = String(fmt || "").toLowerCase();
  if (s.includes("png")) return "png";
  if (s.includes("zip")) return "zip";
  if (s.includes("gzip")) return "gz";
  if (s.includes("bzip2")) return "bz2";
  if (s.includes("lzma")) return "lzma";
  if (s.includes("jpeg") || s.includes("jpg")) return "jpg";
  if (s.includes("bmp")) return "bmp";
  if (s.includes("zlib")) return "zlib";
  if (s.includes("text") || s.includes("ascii")) return "txt";
  return "bin";
}

function sanitizeJson(value, seen = new Set()) {
  if (value === null || value === undefined) return null;
  const t = typeof value;
  if (t === "string" || t === "boolean") return value;
  if (t === "number") return Number.isFinite(value) ? value : null;
  if (t === "bigint") return value.toString();
  if (value instanceof Uint8Array || value instanceof Uint8ClampedArray) {
    return { byteLength: value.length };
  }
  if (ArrayBuffer.isView(value)) {
    return { byteLength: value.byteLength };
  }
  if (value instanceof ArrayBuffer) {
    return { byteLength: value.byteLength };
  }
  if (t !== "object" || seen.has(value)) return null;
  seen.add(value);
  if (Array.isArray(value)) {
    const arr = [];
    for (let i = 0; i < value.length; i++) {
      arr.push(sanitizeJson(value[i], seen));
    }
    seen.delete(value);
    return arr;
  }
  const obj = {};
  for (const key of Object.keys(value)) {
    if (key === "__proto__" || key === "prototype" || key === "constructor") continue;
    const raw = value[key];
    if (raw === undefined || typeof raw === "function") continue;
    obj[key] = sanitizeJson(raw, seen);
  }
  seen.delete(value);
  return obj;
}

function lpError(code, message, extraJson = {}) {
  return {
    status: "error",
    code,
    error: { code, message },
    text: `❌ LovelyPNG（${code}）：${message}`,
    json: sanitizeJson({ ok: false, code, message, ...extraJson }),
  };
}

function buildOutput(reportLines, jsonObj, files, outputFormat, mode) {
  const cleanJson = sanitizeJson(jsonObj);
  const validFiles = (files || []).filter(
    (f) => f && f.bytes instanceof Uint8Array && f.bytes.length > 0
  );

  if (outputFormat === "png") {
    const primaryPng = validFiles.find((f) => f.mime === "image/png");
    if (!primaryPng) {
      return lpError(
        "LOVELYPNG_NO_PNG_OUTPUT",
        `模式 "${mode}" 未生成可输出的 PNG 文件产物；请改用 outputFormat="report" 或 "json"。`,
        { mode, outputFormat }
      );
    }
    return {
      status: "ok",
      text: encodeBase64(primaryPng.bytes),
      files: [primaryPng],
      json: cleanJson,
    };
  }

  const text =
    outputFormat === "json"
      ? JSON.stringify(cleanJson, null, 2)
      : reportLines.join("\n");

  const out = {
    status: "ok",
    text,
    json: cleanJson,
  };
  if (validFiles.length > 0) out.files = validFiles;
  return out;
}

function resolvePngBytes(text, p) {
  if (text instanceof Uint8Array || ArrayBuffer.isView(text) || text instanceof ArrayBuffer) {
    const direct = toBytes(text);
    if (!direct || !direct.length) {
      return { ok: false, code: "LOVELYPNG_EMPTY_INPUT", message: "输入图像为空（0 字节）。" };
    }
    return { ok: true, bytes: direct };
  }
  if (p && typeof p === "object" && ("rawBytes" in p || "bytes" in p)) {
    const raw = p.rawBytes !== undefined ? p.rawBytes : p.bytes;
    if (raw != null) {
      const bytes = toBytes(raw);
      if (!bytes || !bytes.length) {
        return { ok: false, code: "LOVELYPNG_EMPTY_INPUT", message: "输入图像为空（0 字节）。" };
      }
      return { ok: true, bytes };
    }
  }
  const s = String(text == null ? "" : text).trim();
  if (!s) {
    return {
      ok: false,
      code: "LOVELYPNG_MISSING_INPUT",
      message:
        "缺少 PNG 图像输入：请拖入或选择 PNG 文件，传入 params.rawBytes / Uint8Array / dataURL / Base64 / Hex，" +
        "或将 mode 切换为 \"sample\" 生成内置演练样本。",
    };
  }
  if (s.slice(0, 5).toLowerCase() === "data:") {
    const comma = s.indexOf(",");
    if (comma < 0) {
      return { ok: false, code: "LOVELYPNG_INVALID_INPUT", message: "dataURL 缺少逗号分隔符。" };
    }
    const decoded = decodeBase64Strict(s.slice(comma + 1));
    if (!decoded || !decoded.length) {
      return { ok: false, code: "LOVELYPNG_INVALID_INPUT", message: "dataURL Base64 内容无效或为空。" };
    }
    return { ok: true, bytes: decoded };
  }
  if (/^(?:0x)?[0-9a-fA-F\s]+$/i.test(s)) {
    const decoded = decodeHexStrict(s);
    if (!decoded || !decoded.length) {
      return { ok: false, code: "LOVELYPNG_INVALID_INPUT", message: "十六进制输入长度须为偶数且非空。" };
    }
    return { ok: true, bytes: decoded };
  }
  const b64 = decodeBase64Strict(s);
  if (b64 && b64.length) return { ok: true, bytes: b64 };
  return {
    ok: false,
    code: "LOVELYPNG_INVALID_INPUT",
    message: "无法将输入解析为图像字节（请拖入 PNG 文件，或提供有效的 dataURL / Base64 / Hex）。",
  };
}

function parseDocForMode(bytes, mode, allowCorrupt = false) {
  if (bytes.length < 8) {
    return {
      ok: false,
      code: "LOVELYPNG_INVALID_PNG",
      message: `输入数据长度仅 ${bytes.length} 字节，不足 PNG 8 字节文件头。`,
    };
  }
  let doc;
  try {
    doc = LP.parsePngDocument(bytes);
  } catch (e) {
    return {
      ok: false,
      code: "LOVELYPNG_PARSE_FAILED",
      message: e && e.message ? e.message : String(e),
    };
  }
  if (!allowCorrupt && !doc.signatureValid && doc.chunks.length === 0) {
    return {
      ok: false,
      code: "LOVELYPNG_NOT_PNG",
      message: `输入不是有效的 PNG 文件（缺少 PNG 签名且未解析到任何数据块；如需尝试字节流重同步，请使用 mode="repair"）。`,
    };
  }
  return { ok: true, doc };
}

function tryDecodeBestEffort(doc) {
  try {
    return { decoded: LP.decodeDocument(doc), error: null };
  } catch (e) {
    return { decoded: null, error: e && e.message ? e.message : String(e) };
  }
}

function dedupeFilePush(files, seenFingerprints, file) {
  if (!file || !(file.bytes instanceof Uint8Array) || file.bytes.length === 0) return false;
  const b = file.bytes;
  const crc = LP.crc32(b);
  const fp = `${b.length}:${crc}:${file.mime}`;
  if (seenFingerprints.has(fp)) return false;
  seenFingerprints.add(fp);
  files.push(file);
  return true;
}

function summarizeCandidate(cand) {
  if (!cand) return null;
  return {
    width: cand.width,
    height: cand.height,
    colorType: cand.colorType,
    bitDepth: cand.bitDepth,
    confidence: cand.confidence,
    source: cand.source,
    sourceLabelZh: cand.sourceLabelZh,
    sourceLabelEn: cand.sourceLabelEn,
    validFilterRows: cand.validFilterRows,
    totalRows: cand.totalRows,
    coherenceScore:
      typeof cand.coherenceScore === "number" && Number.isFinite(cand.coherenceScore)
        ? Number(cand.coherenceScore.toFixed(2))
        : null,
  };
}

function summarizeDiagnosis(diag) {
  if (!diag) return null;
  return {
    isDamaged: Boolean(diag.isDamaged),
    declaredDims: diag.declaredDims || null,
    expectedIdatBytes: diag.expectedIdatBytes ?? null,
    actualIdatBytes: diag.actualIdatBytes ?? null,
    idatTruncated: Boolean(diag.idatTruncated),
    hasCgbi: Boolean(diag.hasCgbi),
    hasCrcSideChannel: Boolean(diag.hasCrcSideChannel),
    sideChannelFindings: diag.sideChannelFindings || [],
    embeddedPngCount: diag.embeddedPngCount ?? 0,
    hasEmbeddedPngs: Boolean(diag.hasEmbeddedPngs),
    badCrcCount: diag.badCrcCount ?? 0,
    topDimensionCandidate: summarizeCandidate(diag.topDimensionCandidate),
    issues: (diag.issues || []).map((iss) => ({
      kind: iss.kind,
      severity: iss.severity,
      titleZh: iss.titleZh,
      titleEn: iss.titleEn,
      detailZh: iss.detailZh,
      detailEn: iss.detailEn,
      autoFixable: Boolean(iss.autoFixable),
    })),
  };
}

function parseColorProfileChunks(doc, ihdr, decoded) {
  const gamaChunk = doc.firstChunk("gAMA");
  let gamma = null;
  if (gamaChunk && gamaChunk.data.length >= 4) {
    const rawInt = readU32Be(gamaChunk.data, 0);
    gamma = {
      chunkId: gamaChunk.id,
      rawInt,
      value: Number((rawInt / 100000).toFixed(5)),
    };
  }

  const srgbChunk = doc.firstChunk("sRGB");
  let srgb = null;
  if (srgbChunk && srgbChunk.data.length >= 1) {
    const intent = srgbChunk.data[0];
    srgb = {
      chunkId: srgbChunk.id,
      intent,
      intentName: SRGB_INTENT_NAMES[intent] || `Unknown (${intent})`,
    };
  }

  const bkgdChunk = doc.firstChunk("bKGD");
  let bkgd = null;
  if (bkgdChunk) {
    const d = bkgdChunk.data;
    const ct = ihdr ? ihdr.colorType : null;
    if (ct === 3 && d.length >= 1) {
      bkgd = {
        chunkId: bkgdChunk.id,
        kind: "paletteIndex",
        paletteIndex: d[0],
        rgb: decoded?.bkgdRgb || null,
      };
    } else if ((ct === 0 || ct === 4) && d.length >= 2) {
      const gray = readU16Be(d, 0);
      bkgd = {
        chunkId: bkgdChunk.id,
        kind: "grayscale",
        gray,
        rgb: decoded?.bkgdRgb || null,
      };
    } else if ((ct === 2 || ct === 6) && d.length >= 6) {
      const r16 = readU16Be(d, 0);
      const g16 = readU16Be(d, 2);
      const b16 = readU16Be(d, 4);
      const r8 = ihdr && ihdr.bitDepth === 16 ? r16 >>> 8 : r16 & 0xff;
      const g8 = ihdr && ihdr.bitDepth === 16 ? g16 >>> 8 : g16 & 0xff;
      const b8 = ihdr && ihdr.bitDepth === 16 ? b16 >>> 8 : b16 & 0xff;
      bkgd = {
        chunkId: bkgdChunk.id,
        kind: "rgb",
        raw16: [r16, g16, b16],
        rgb: [r8, g8, b8],
        hex: rgbToHex(r8, g8, b8),
      };
    } else {
      bkgd = {
        chunkId: bkgdChunk.id,
        kind: "raw",
        byteLength: d.length,
        rgb: decoded?.bkgdRgb || null,
      };
    }
  }

  const physChunk = doc.firstChunk("pHYs");
  let phys = null;
  if (physChunk && physChunk.data.length >= 9) {
    const ppuX = readU32Be(physChunk.data, 0);
    const ppuY = readU32Be(physChunk.data, 4);
    const unit = physChunk.data[8];
    const dpiX = unit === 1 ? Number((ppuX * 0.0254).toFixed(2)) : null;
    const dpiY = unit === 1 ? Number((ppuY * 0.0254).toFixed(2)) : null;
    phys = {
      chunkId: physChunk.id,
      ppuX,
      ppuY,
      unit,
      unitName: unit === 1 ? "meter" : "unknown/aspect",
      dpiX,
      dpiY,
    };
  }

  const iccp = LP.readIccpInfo(doc);

  const trnsChunk = doc.firstChunk("tRNS");
  let trns = null;
  if (trnsChunk) {
    trns = {
      chunkId: trnsChunk.id,
      byteLength: trnsChunk.data.length,
    };
  }

  const chrmChunk = doc.firstChunk("cHRM");
  let chrm = null;
  if (chrmChunk && chrmChunk.data.length >= 32) {
    chrm = {
      chunkId: chrmChunk.id,
      whiteX: readU32Be(chrmChunk.data, 0) / 100000,
      whiteY: readU32Be(chrmChunk.data, 4) / 100000,
      redX: readU32Be(chrmChunk.data, 8) / 100000,
      redY: readU32Be(chrmChunk.data, 12) / 100000,
      greenX: readU32Be(chrmChunk.data, 16) / 100000,
      greenY: readU32Be(chrmChunk.data, 20) / 100000,
      blueX: readU32Be(chrmChunk.data, 24) / 100000,
      blueY: readU32Be(chrmChunk.data, 28) / 100000,
    };
  }

  return { gamma, srgb, bkgd, phys, iccp, trns, chrm };
}

// ---------------------------------------------------------------------------
// Mode Handlers
// ---------------------------------------------------------------------------

function runSampleMode(p, outputFormat) {
  const sampleId = p.sampleId === undefined || p.sampleId === "" ? "studio_demo" : String(p.sampleId);
  if (!VALID_SAMPLES.has(sampleId)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的内置样本 sampleId="${sampleId}"（可选：${[...VALID_SAMPLES].join(", ")}）。`,
      { mode: "sample", sampleId }
    );
  }
  const preset = LP.listSamplePresets().find((s) => s.id === sampleId) || { id: sampleId };
  const doc = LP.generateSamplePng(sampleId);
  const pngBytes = doc.toBytes();
  const ihdr = doc.parseIhdr();
  const fileName = `${sampleId}.png`;
  const colorInfo = ihdr ? LP.getColorTypeInfo(ihdr.colorType) : null;

  const lines = [
    `LovelyPNG 内置演练样本：${preset.titleZh || sampleId}（${sampleId}）`,
    preset.subtitleZh ? `说明：${preset.subtitleZh}` : "",
    ihdr
      ? `规格：${ihdr.width}×${ihdr.height}，${colorInfo ? colorInfo.labelZh : `ColorType ${ihdr.colorType}`}，${ihdr.bitDepth}-bit`
      : "规格：未解析到标准 IHDR",
    `结构：${doc.chunks.length} 个 Chunk，尾随数据 ${doc.trailingData.length} B，总大小 ${humanBytes(pngBytes.length)}（${pngBytes.length} B）`,
    `输出文件：${fileName}`,
  ].filter(Boolean);

  const json = {
    ok: true,
    mode: "sample",
    sampleId,
    titleZh: preset.titleZh || sampleId,
    titleEn: preset.titleEn || sampleId,
    subtitleZh: preset.subtitleZh || "",
    subtitleEn: preset.subtitleEn || "",
    bytes: pngBytes.length,
    width: ihdr ? ihdr.width : null,
    height: ihdr ? ihdr.height : null,
    colorType: ihdr ? ihdr.colorType : null,
    bitDepth: ihdr ? ihdr.bitDepth : null,
    chunkCount: doc.chunks.length,
    trailingBytes: doc.trailingData.length,
    fileName,
  };

  return buildOutput(lines, json, [{ name: fileName, mime: "image/png", bytes: pngBytes }], outputFormat, "sample");
}

function runInspectMode(bytes, p, outputFormat) {
  const parsed = parseDocForMode(bytes, "inspect", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "inspect" });
  const doc = parsed.doc;

  const ihdr = doc.parseIhdr();
  const colorInfo = ihdr ? LP.getColorTypeInfo(ihdr.colorType) : null;
  const issues = LP.validateDocument(doc);
  const breakdown = LP.analyzeSizeBreakdown(doc);
  const { decoded, error: decodeError } = tryDecodeBestEffort(doc);
  const filterStats = decoded && decoded.rawFilters ? LP.analyzeScanlineFilters(decoded.rawFilters) : null;
  const textEntries = LP.extractTextEntries(doc);
  const apngInfo = LP.parseApngInfo(doc);
  const trailing = LP.inspectTrailingData(doc);
  const offsets = doc.currentChunkOffsets();

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const infoCount = issues.filter((i) => i.severity === "info").length;

  const chunkTypeCounts = {};
  const chunkList = doc.chunks.map((c, idx) => {
    chunkTypeCounts[c.type] = (chunkTypeCounts[c.type] || 0) + 1;
    return {
      index: idx,
      id: c.id,
      type: c.type,
      length: c.data.length,
      crcHex: hex8(c.crc),
      crcValid: Boolean(c.crcValid),
      offset: offsets[idx] ?? c.originalOffset ?? 0,
    };
  });

  const lines = [
    `LovelyPNG 结构体检报告 · ${humanBytes(bytes.length)}（${bytes.length} B）`,
    `签名：${doc.signatureValid ? "合法 PNG 签名 (89 50 4E 47 0D 0A 1A 0A)" : "异常签名"}`,
  ];
  if (ihdr) {
    lines.push(
      `IHDR：${ihdr.width}×${ihdr.height}，${colorInfo ? colorInfo.labelZh : `ColorType ${ihdr.colorType}`}，` +
      `${ihdr.bitDepth}-bit，隔行=${ihdr.interlace === 1 ? "Adam7" : "无 (0)"}`
    );
  } else {
    lines.push("IHDR：缺失或非法");
  }
  lines.push(
    `规范校验：${errorCount === 0 && warningCount === 0 ? "通过（0 错误 / 0 警告）" : `${errorCount} 错误 / ${warningCount} 警告 / ${infoCount} 提示`}`
  );
  if (issues.length > 0) {
    for (const iss of issues.slice(0, 12)) {
      lines.push(`  - [${iss.severity.toUpperCase()}] ${iss.code}: ${iss.messageZh || iss.titleZh}`);
    }
    if (issues.length > 12) lines.push(`  … 其余 ${issues.length - 12} 项校验记录见 JSON`);
  }
  lines.push(
    `Chunk 概览（共 ${doc.chunks.length} 块）：` +
    Object.entries(chunkTypeCounts).map(([t, n]) => `${t}×${n}`).join("、")
  );
  lines.push(
    `体积构成：像素 ${humanBytes(breakdown.pixelDataBytes)}，元数据 ${humanBytes(breakdown.metadataBytes)}，` +
    `色彩配置 ${humanBytes(breakdown.colorProfileBytes)}，调色板 ${humanBytes(breakdown.paletteBytes)}，` +
    `动图 ${humanBytes(breakdown.animationBytes)}，尾随 ${humanBytes(breakdown.trailingBytes)}，块头/CRC 开销 ${humanBytes(breakdown.chunkOverheadBytes)}`
  );
  if (filterStats) {
    const fNames = ["None", "Sub", "Up", "Average", "Paeth"];
    const dist = filterStats.counts.map((c, i) => `${fNames[i]}=${c}`).join("，");
    lines.push(`扫描行滤波（共 ${filterStats.totalRows} 行，主导=${LP.filterName(filterStats.dominantFilter)}）：${dist}`);
  } else if (decodeError) {
    lines.push(`像素解码：失败（${decodeError}）`);
  }
  if (textEntries.length > 0) {
    lines.push(`文本元数据（${textEntries.length} 条）：${textEntries.map((t) => `${t.chunkType}:${t.keyword}`).join("、")}`);
  }
  if (apngInfo) {
    lines.push(`APNG 动图：${apngInfo.numFrames} 帧，循环=${apngInfo.numPlays === 0 ? "无限" : apngInfo.numPlays} 次`);
  }
  if (trailing) {
    lines.push(`IEND 尾随数据：${trailing.byteLen} B（识别：${trailing.detectedFormat || "未知二进制"}）`);
  }

  const json = {
    ok: true,
    mode: "inspect",
    bytes: bytes.length,
    signatureValid: Boolean(doc.signatureValid),
    ihdr,
    colorTypeLabel: colorInfo ? colorInfo.labelEn : null,
    chunkCount: doc.chunks.length,
    chunkTypeCounts,
    chunks: chunkList,
    validation: {
      valid: errorCount === 0,
      errorCount,
      warningCount,
      infoCount,
      issues,
    },
    sizeBreakdown: breakdown,
    decodedOk: Boolean(decoded),
    decodeError,
    scanlineFilters: filterStats
      ? {
          counts: Array.from(filterStats.counts),
          totalRows: filterStats.totalRows,
          dominantFilter: filterStats.dominantFilter,
          dominantFilterName: LP.filterName(filterStats.dominantFilter),
        }
      : null,
    textEntries: textEntries.map((t) => ({
      chunkId: t.chunkId,
      chunkType: t.chunkType,
      keyword: t.keyword,
      length: t.text.length,
      preview: t.text.slice(0, 160),
    })),
    apng: apngInfo
      ? {
          numFrames: apngInfo.numFrames,
          numPlays: apngInfo.numPlays,
          defaultImageIsFrame0: apngInfo.defaultImageIsFrame0,
        }
      : null,
    trailing,
  };

  return buildOutput(lines, json, [], outputFormat, "inspect");
}

function runRepairMode(bytes, p, outputFormat) {
  const rawAction = p.repairAction === undefined || p.repairAction === "" ? "auto" : String(p.repairAction);
  const repairAction = REPAIR_ACTION_ALIASES[rawAction] || rawAction;
  if (!VALID_REPAIR_ACTIONS.has(repairAction)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的修复动作 repairAction="${rawAction}"（可选：${[...VALID_REPAIR_ACTIONS].join(", ")}）。`,
      { mode: "repair", repairAction: rawAction }
    );
  }
  const preserveSideChannelCrc = asBool(p.preserveSideChannelCrc, true);
  const salvageMode = p.salvageMode === undefined || p.salvageMode === "" ? "padTransparent" : String(p.salvageMode);
  if (!VALID_SALVAGE_MODES.has(salvageMode)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的截断挽救策略 salvageMode="${salvageMode}"（可选：${[...VALID_SALVAGE_MODES].join(", ")}）。`,
      { mode: "repair", salvageMode }
    );
  }

  const parsed = parseDocForMode(bytes, "repair", true);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "repair", repairAction });
  const doc = parsed.doc;
  const base = safeBase(p.rawFileName, "lovelypng");
  const files = [];
  const seen = new Set();

  if (repairAction === "diagnose") {
    const diag = LP.diagnosePngRepair(bytes, doc);
    const diagJson = summarizeDiagnosis(diag);
    const lines = [
      `LovelyPNG 9 引擎诊断报告（只读模式）· ${humanBytes(bytes.length)}`,
      `损坏判定：${diag.isDamaged ? `发现 ${diag.issues.length} 项异常` : "未发现明显损坏"}`,
    ];
    if (diag.declaredDims) {
      lines.push(`声明尺寸：${diag.declaredDims.width}×${diag.declaredDims.height}`);
    }
    if (diag.topDimensionCandidate) {
      const c = diag.topDimensionCandidate;
      lines.push(`推荐真实尺寸：${c.width}×${c.height}（${c.sourceLabelZh}，置信度 ${c.confidence}%）`);
    }
    for (const iss of diag.issues || []) {
      lines.push(`  - [${iss.severity.toUpperCase()}] ${iss.titleZh}：${iss.detailZh}`);
    }
    return buildOutput(lines, { ok: true, mode: "repair", repairAction, diagnosis: diagJson }, [], outputFormat, "repair");
  }

  if (repairAction === "auto") {
    const res = LP.autoRepairPng(bytes, doc, { preserveSideChannelCrc, salvageMode });
    const repairedDoc = res.repairedDoc;
    const repairedIhdr = repairedDoc.parseIhdr();
    let repairedBytes = null;
    if (repairedDoc.chunks.length > 0) {
      repairedBytes = repairedDoc.toBytes();
      dedupeFilePush(files, seen, {
        name: `${base}-repaired.png`,
        mime: "image/png",
        bytes: repairedBytes,
      });
    }
    const embeddedList = res.embeddedPngs || [];
    for (let i = 0; i < embeddedList.length; i++) {
      dedupeFilePush(files, seen, {
        name: `${base}-embedded-${i + 1}.png`,
        mime: "image/png",
        bytes: embeddedList[i],
      });
    }

    const lines = [
      `LovelyPNG 一键智能修复完成（auto）`,
      `原始体积：${humanBytes(bytes.length)} -> 修复后：${repairedBytes ? humanBytes(repairedBytes.length) : "无有效块"}`,
      repairedIhdr
        ? `修复后 IHDR：${repairedIhdr.width}×${repairedIhdr.height}（ColorType=${repairedIhdr.colorType}，${repairedIhdr.bitDepth}-bit）`
        : "修复后 IHDR：未解析到有效 IHDR",
      `执行动作（${res.actions.length} 项）：`,
      ...(res.actions.length
        ? res.actions.map((a, idx) => `  ${idx + 1}. ${a.titleZh} — ${a.detailZh}`)
        : ["  （无需修改，原图结构正常）"]),
    ];
    if (res.preservedSideChannel) {
      lines.push("⚠ 侧信道保护守卫生效：已保留疑似隐写 IDAT CRC-32。");
    }
    if (embeddedList.length > 0) {
      lines.push(`Engine H 提取隐藏尾随 PNG：${embeddedList.length} 张（已附带下载文件）。`);
    }
    if (res.remainingErrors && res.remainingErrors.length > 0) {
      lines.push(`剩余校验错误：${res.remainingErrors.length} 项`);
    }

    const json = {
      ok: true,
      mode: "repair",
      repairAction: "auto",
      preserveSideChannelCrc,
      salvageMode,
      originalBytes: bytes.length,
      repairedBytes: repairedBytes ? repairedBytes.length : 0,
      repairedIhdr,
      actions: res.actions,
      diagnosis: summarizeDiagnosis(res.diagnosis),
      dimensionCandidates: (res.dimensionCandidates || []).map(summarizeCandidate),
      salvageReport: res.salvageReport || null,
      preservedSideChannel: Boolean(res.preservedSideChannel),
      embeddedPngCount: embeddedList.length,
      remainingErrors: res.remainingErrors || [],
      outputFiles: files.map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes.length })),
    };
    return buildOutput(lines, json, files, outputFormat, "repair");
  }

  if (repairAction === "ihdrCrc") {
    const cand = LP.recoverDimensionsByCrc(doc, { withThumbnail: false });
    if (!cand) {
      const lines = [
        "LovelyPNG Engine A（IHDR CRC 宽高反推）：未反推出新宽高。",
        "说明：仅当 IHDR 存在非零坏 CRC-32 且宽高在 1..16384 范围内可唯一匹配时生效；若 CRC 已清零或有效，可改用 idatFactor（Engine B）。",
      ];
      return buildOutput(
        lines,
        { ok: true, mode: "repair", repairAction, recovered: false, candidate: null },
        [],
        outputFormat,
        "repair"
      );
    }
    const repairedDoc = LP.applyDimensionCandidate(doc, cand);
    const repairedBytes = repairedDoc.toBytes();
    dedupeFilePush(files, seen, {
      name: `${base}-crc-dims-${cand.width}x${cand.height}.png`,
      mime: "image/png",
      bytes: repairedBytes,
    });
    const lines = [
      `LovelyPNG Engine A（IHDR CRC 宽高反推）：成功恢复 ${cand.width}×${cand.height}（置信度 ${cand.confidence}%）`,
      `有效滤波行：${cand.validFilterRows}/${cand.totalRows}，输出：${files[0].name}（${humanBytes(repairedBytes.length)}）`,
    ];
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        recovered: true,
        candidate: summarizeCandidate(cand),
        repairedIhdr: repairedDoc.parseIhdr(),
        repairedBytes: repairedBytes.length,
      },
      files,
      outputFormat,
      "repair"
    );
  }

  if (repairAction === "idatFactor") {
    const cands = LP.solveDimensionsFromIdat(doc, {
      tryOtherColorTypes: true,
      maxCandidates: 12,
      withThumbnails: false,
    });
    if (!cands.length) {
      return buildOutput(
        ["LovelyPNG Engine B（IDAT 像素流因数分解）：未找到匹配的可解压扫描行宽高组合。"],
        { ok: true, mode: "repair", repairAction, candidateCount: 0, candidates: [] },
        [],
        outputFormat,
        "repair"
      );
    }
    const best = cands[0];
    const repairedDoc = LP.applyDimensionCandidate(doc, best);
    const repairedBytes = repairedDoc.toBytes();
    dedupeFilePush(files, seen, {
      name: `${base}-idat-dims-${best.width}x${best.height}.png`,
      mime: "image/png",
      bytes: repairedBytes,
    });
    const lines = [
      `LovelyPNG Engine B（IDAT 因数分解）：共找到 ${cands.length} 个候选，已应用最佳方案 ${best.width}×${best.height}`,
      ...cands.slice(0, 6).map(
        (c, i) => `  #${i + 1} ${c.width}×${c.height} (ct=${c.colorType}, ${c.bitDepth}b) 置信度=${c.confidence}% 滤波=${c.validFilterRows}/${c.totalRows}`
      ),
    ];
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        candidateCount: cands.length,
        applied: summarizeCandidate(best),
        candidates: cands.map(summarizeCandidate),
        repairedIhdr: repairedDoc.parseIhdr(),
        repairedBytes: repairedBytes.length,
      },
      files,
      outputFormat,
      "repair"
    );
  }

  if (repairAction === "salvage") {
    const res = LP.salvageTruncatedPng(doc, salvageMode);
    const repairedBytes = res.repairedDoc.toBytes();
    dedupeFilePush(files, seen, {
      name: `${base}-salvaged.png`,
      mime: "image/png",
      bytes: repairedBytes,
    });
    const lines = [
      `LovelyPNG Engine D（截断 IDAT 挽救）：恢复 ${res.report.recoveredRows}/${res.report.declaredRows} 行（策略=${res.report.mode}）`,
      `已恢复字节：${res.report.bytesRecovered} B，输出：${files[0].name}（${humanBytes(repairedBytes.length)}）`,
    ];
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        salvageReport: res.report,
        repairedIhdr: res.repairedDoc.parseIhdr(),
        repairedBytes: repairedBytes.length,
      },
      files,
      outputFormat,
      "repair"
    );
  }

  if (repairAction === "resync") {
    const res = LP.repairRawFileBytes(bytes);
    const repairedBytes = res.repairedDoc.toBytes();
    if (res.repairedDoc.chunks.length > 0) {
      dedupeFilePush(files, seen, {
        name: `${base}-resynced.png`,
        mime: "image/png",
        bytes: repairedBytes,
      });
    }
    const lines = [
      `LovelyPNG Engine E（字节流重同步）：解析到 ${res.repairedDoc.chunks.length} 个 Chunk，执行 ${res.actions.length} 项修复`,
      ...(res.actions.length
        ? res.actions.map((a, i) => `  ${i + 1}. ${a.titleZh} — ${a.detailZh}`)
        : ["  （字节流边界正常，无需重同步）"]),
    ];
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        chunkCount: res.repairedDoc.chunks.length,
        actions: res.actions,
        repairedIhdr: res.repairedDoc.parseIhdr(),
        repairedBytes: repairedBytes.length,
      },
      files,
      outputFormat,
      "repair"
    );
  }

  if (repairAction === "cgbi") {
    const repairedDoc = LP.uncrushCgbiPng(doc);
    const repairedBytes = repairedDoc.toBytes();
    dedupeFilePush(files, seen, {
      name: `${base}-standard.png`,
      mime: "image/png",
      bytes: repairedBytes,
    });
    const ihdr = repairedDoc.parseIhdr();
    const lines = [
      `LovelyPNG Engine F（Apple iOS CgBI 还原）：已转换为标准 PNG（${ihdr ? `${ihdr.width}×${ihdr.height}` : "已重编码"}）`,
      `输出：${files[0].name}（${humanBytes(repairedBytes.length)}）`,
    ];
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        repairedIhdr: ihdr,
        repairedBytes: repairedBytes.length,
      },
      files,
      outputFormat,
      "repair"
    );
  }

  if (repairAction === "structure") {
    const res = LP.fixStructureAndCrcs(doc, { preserveSideChannelCrc });
    const repairedBytes = res.repairedDoc.toBytes();
    dedupeFilePush(files, seen, {
      name: `${base}-fixed-structure.png`,
      mime: "image/png",
      bytes: repairedBytes,
    });
    const lines = [
      `LovelyPNG Engine G（结构与 CRC 修复）：执行 ${res.actions.length} 项修复`,
      ...(res.actions.length
        ? res.actions.map((a, i) => `  ${i + 1}. ${a.titleZh} — ${a.detailZh}`)
        : ["  （签名、块名、块序、IEND 与 CRC 均正常）"]),
    ];
    if (res.preservedSideChannel) {
      lines.push("⚠ 侧信道保护守卫生效：已保留 IDAT CRC 侧信道隐写数据。");
    }
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        preserveSideChannelCrc,
        preservedSideChannel: Boolean(res.preservedSideChannel),
        sideChannelFindings: res.sideChannelFindings || [],
        actions: res.actions,
        repairedIhdr: res.repairedDoc.parseIhdr(),
        repairedBytes: repairedBytes.length,
      },
      files,
      outputFormat,
      "repair"
    );
  }

  if (repairAction === "extractTrailing") {
    const embedded = LP.extractEmbeddedPngs(doc);
    for (let i = 0; i < embedded.length; i++) {
      dedupeFilePush(files, seen, {
        name: `${base}-embedded-${i + 1}.png`,
        mime: "image/png",
        bytes: embedded[i],
      });
    }
    const lines = [
      `LovelyPNG Engine H（尾随隐藏 PNG 提取）：共提取 ${embedded.length} 张内嵌 PNG`,
      ...files.map((f, i) => `  #${i + 1} ${f.name}（${humanBytes(f.bytes.length)}）`),
    ];
    return buildOutput(
      lines,
      {
        ok: true,
        mode: "repair",
        repairAction,
        embeddedCount: embedded.length,
        outputFiles: files.map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes.length })),
      },
      files,
      outputFormat,
      "repair"
    );
  }

  // reorderIdat (Engine I)
  const res = LP.unscrambleIdatChunks(doc);
  if (!res) {
    return buildOutput(
      ["LovelyPNG Engine I（乱序 IDAT 排列还原）：IDAT 顺序已正常，或不存在 2..8 块可还原的有效排列。"],
      { ok: true, mode: "repair", repairAction, reordered: false, permutation: null },
      [],
      outputFormat,
      "repair"
    );
  }
  const repairedBytes = res.repairedDoc.toBytes();
  dedupeFilePush(files, seen, {
    name: `${base}-reordered-idat.png`,
    mime: "image/png",
    bytes: repairedBytes,
  });
  const lines = [
    `LovelyPNG Engine I（乱序 IDAT 还原）：成功找到正确块序 [${res.permutation.join(", ")}]`,
    `输出：${files[0].name}（${humanBytes(repairedBytes.length)}）`,
  ];
  return buildOutput(
    lines,
    {
      ok: true,
      mode: "repair",
      repairAction,
      reordered: true,
      permutation: res.permutation,
      repairedIhdr: res.repairedDoc.parseIhdr(),
      repairedBytes: repairedBytes.length,
    },
    files,
    outputFormat,
    "repair"
  );
}

function buildCustomLsbConfig(extractChannel, extractBit, scanOrder, bitOrder) {
  const chMap = { r: 0, g: 1, b: 2, a: 3 };
  const bitMask = 1 << Number(extractBit);
  const channelMasks = [0, 0, 0, 0];
  const channelOrder = [];
  for (const ch of extractChannel) {
    const idx = chMap[ch];
    if (idx !== undefined) {
      channelMasks[idx] = bitMask;
      channelOrder.push(idx);
    }
  }
  const channelCount = channelOrder.length;
  for (let i = 0; i < 4; i++) {
    if (!channelOrder.includes(i)) channelOrder.push(i);
  }
  return {
    channelMasks,
    channelOrder,
    channelCount,
    scanOrder,
    msbFirst: bitOrder === "msb",
    maxBytes: 4096,
  };
}

function runForensicsMode(bytes, p, outputFormat) {
  const extractChannel = p.extractChannel === undefined || p.extractChannel === "" ? "rgb" : String(p.extractChannel);
  if (!VALID_EXTRACT_CHANNELS.has(extractChannel)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的提取通道 extractChannel="${extractChannel}"。`,
      { mode: "forensics", extractChannel }
    );
  }
  const extractBit = p.extractBit === undefined || p.extractBit === "" ? "0" : String(p.extractBit);
  if (!VALID_EXTRACT_BITS.has(extractBit)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的提取位平面 extractBit="${extractBit}"（须为 0..7）。`,
      { mode: "forensics", extractBit }
    );
  }
  const scanOrder = p.scanOrder === undefined || p.scanOrder === "" ? "xy" : String(p.scanOrder);
  if (!VALID_SCAN_ORDERS.has(scanOrder)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的像素扫描方向 scanOrder="${scanOrder}"。`,
      { mode: "forensics", scanOrder }
    );
  }
  const bitOrder = p.bitOrder === undefined || p.bitOrder === "" ? "msb" : String(p.bitOrder);
  if (!VALID_BIT_ORDERS.has(bitOrder)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的拼字节位序 bitOrder="${bitOrder}"。`,
      { mode: "forensics", bitOrder }
    );
  }

  const parsed = parseDocForMode(bytes, "forensics", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "forensics" });
  const doc = parsed.doc;
  const base = safeBase(p.rawFileName, "lovelypng");
  const { decoded, error: decodeError } = tryDecodeBestEffort(doc);

  const deep = LP.runDeepSearch(doc, decoded);
  const findings = deep.findings || [];

  let customLsb = null;
  if (decoded && decoded.image) {
    const cfg = buildCustomLsbConfig(extractChannel, extractBit, scanOrder, bitOrder);
    customLsb = LP.extractCustomLsb(decoded.image, cfg);
  }

  const files = [];
  const seen = new Set();

  // Attach spotlight overlay PNG for the top pixelBits finding if available
  const topPixelFinding = findings.find((f) => f.category === "pixelBits" && f.location);
  let hasSpotlightOverlay = false;
  if (decoded && decoded.image && topPixelFinding) {
    try {
      const overlayRgba = LP.renderStegoSpotlightOverlay(
        decoded.image,
        topPixelFinding,
        LP.STEGO_OVERLAY_VISUAL_MODE.regionSpotlight
      );
      if (overlayRgba) {
        const spotlightPng = LP.buildPngDocumentFromRgba(overlayRgba).toBytes();
        if (dedupeFilePush(files, seen, { name: `${base}-spotlight.png`, mime: "image/png", bytes: spotlightPng })) {
          hasSpotlightOverlay = true;
        }
      }
    } catch {
      // Best-effort spotlight overlay
    }
  }

  // Attach embedded PNGs and carved payloads from deep search findings
  for (const f of findings) {
    if (f.openablePngBytes instanceof Uint8Array && f.openablePngBytes.length > 0) {
      dedupeFilePush(files, seen, {
        name: `${base}-finding-${f.id}.png`,
        mime: "image/png",
        bytes: f.openablePngBytes,
      });
    } else if (f.carvedBytes instanceof Uint8Array && f.carvedBytes.length > 0) {
      const ext = f.carvedExtension || "bin";
      dedupeFilePush(files, seen, {
        name: `${base}-finding-${f.id}.${ext}`,
        mime: mimeForExt(ext),
        bytes: f.carvedBytes,
      });
    }
  }

  const categoryCounts = {};
  for (const f of findings) {
    categoryCounts[f.category] = (categoryCounts[f.category] || 0) + 1;
  }

  const scannedAxesSummary = Array.isArray(deep.scannedAxesZh)
    ? deep.scannedAxesZh.join(" / ")
    : (deep.scannedAxesZh || "全 6 大类");

  const lines = [
    `LovelyPNG 统一深度隐写搜查报告 · 命中 ${findings.length} 条线索`,
    `扫描维度：${scannedAxesSummary}`,
  ];
  if (findings.length === 0) {
    lines.push("深度搜索未发现显著隐写异常（像素位平面、块侧信道、IDAT 尾流、IEND 尾随、像素雕刻与 APNG 均已检查）。");
  } else {
    lines.push("");
    for (const f of findings) {
      lines.push(`#${f.id} [${f.category}] (${f.confidence}%) ${f.headlineZh}`);
      if (f.whereZh) lines.push(`   位置：${f.whereZh}`);
      if (f.methodZh) lines.push(`   手法：${f.methodZh}${f.techSpec ? ` (${f.techSpec})` : ""}`);
      if (f.previewText) lines.push(`   内容：${f.previewText.slice(0, 240)}`);
      if (f.copyText && f.copyText !== f.previewText) lines.push(`   提取文本：${f.copyText.slice(0, 240)}`);
    }
  }

  lines.push("");
  if (customLsb) {
    lines.push(
      `自定义 LSB 提取（channel=${extractChannel}, bit=${extractBit}, scan=${scanOrder}, bitOrder=${bitOrder}）：` +
      `${customLsb.bytes.length} B${customLsb.detectedMagic ? ` · 识别=${customLsb.detectedMagic}` : ""}`
    );
    lines.push(`  ASCII 预览：${customLsb.asciiPreview.slice(0, 128)}`);
    lines.push(`  HEX 预览：${customLsb.hexPreview.slice(0, 96)}`);
  } else {
    lines.push(`自定义 LSB 提取：跳过（像素解码失败：${decodeError || "无法解码"}）`);
  }

  if (files.length > 0) {
    lines.push(`附件产物（${files.length}）：${files.map((f) => `${f.name} (${humanBytes(f.bytes.length)})`).join("、")}`);
  }

  const json = {
    ok: true,
    mode: "forensics",
    findingCount: findings.length,
    categoryCounts,
    scannedAxesZh: deep.scannedAxesZh || [],
    scannedAxesEn: deep.scannedAxesEn || [],
    hasSpotlightOverlay,
    findings: findings.map((f) => ({
      id: f.id,
      category: f.category,
      confidence: f.confidence,
      headlineZh: f.headlineZh,
      headlineEn: f.headlineEn,
      whereZh: f.whereZh,
      whereEn: f.whereEn,
      methodZh: f.methodZh,
      methodEn: f.methodEn,
      techSpec: f.techSpec || null,
      previewText: f.previewText || null,
      copyText: f.copyText || null,
      proofStepCount: Array.isArray(f.proofSteps) ? f.proofSteps.length : 0,
      carvedExtension: f.carvedExtension || null,
      carvedByteLen: f.carvedBytes ? f.carvedBytes.length : 0,
      hasOpenablePng: Boolean(f.openablePngBytes && f.openablePngBytes.length > 0),
      zipEntries: f.zipEntries || [],
      location: f.location || null,
    })),
    customLsb: customLsb
      ? {
          extractChannel,
          extractBit: Number(extractBit),
          scanOrder,
          bitOrder,
          byteLen: customLsb.bytes.length,
          detectedMagic: customLsb.detectedMagic || null,
          asciiPreview: customLsb.asciiPreview,
          hexPreview: customLsb.hexPreview,
          zipEntries: customLsb.zipEntries || [],
        }
      : null,
    decodeError,
    outputFiles: files.map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes.length })),
  };

  return buildOutput(lines, json, files, outputFormat, "forensics");
}

function runCarveMode(bytes, p, outputFormat) {
  const parsed = parseDocForMode(bytes, "carve", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "carve" });
  const doc = parsed.doc;
  const base = safeBase(p.rawFileName, "lovelypng");

  const idatIend = LP.scanIdatUnusedAndIend(doc);
  const chunkStego = LP.scanChunkMetadataStego(doc);
  const { decoded, error: decodeError } = tryDecodeBestEffort(doc);
  const pixelCarved = decoded && decoded.image ? LP.carvePixelBufferSignatures(decoded.image) : [];
  const trailingInfo = LP.inspectTrailingData(doc);

  const files = [];
  const seen = new Set();

  const pushArtifact = (art, prefix, idx) => {
    const kindInfo = LP.getCarvedKindInfo(art.kind);
    const ext = kindInfo ? kindInfo.extension : "bin";
    if (art.data instanceof Uint8Array && art.data.length > 0) {
      dedupeFilePush(files, seen, {
        name: `${base}-${prefix}-${idx + 1}.${ext}`,
        mime: mimeForExt(ext),
        bytes: art.data,
      });
    }
    if (art.openablePng instanceof Uint8Array && art.openablePng.length > 0 && art.openablePng !== art.data) {
      dedupeFilePush(files, seen, {
        name: `${base}-${prefix}-${idx + 1}-decoded.png`,
        mime: "image/png",
        bytes: art.openablePng,
      });
    }
  };

  for (let i = 0; i < (idatIend.artifacts || []).length; i++) {
    pushArtifact(idatIend.artifacts[i], "carved-stream", i);
  }
  for (let i = 0; i < pixelCarved.length; i++) {
    pushArtifact(pixelCarved[i], "carved-pixel", i);
  }
  if (doc.trailingData && doc.trailingData.length > 0) {
    const ext = trailingInfo ? extFromDetectedFormat(trailingInfo.detectedFormat) : "bin";
    dedupeFilePush(files, seen, {
      name: `${base}-iend-trailing.${ext}`,
      mime: mimeForExt(ext),
      bytes: new Uint8Array(doc.trailingData),
    });
  }

  const lines = [
    `LovelyPNG 尾随流、侧信道与像素雕刻报告`,
    `IDAT 未使用尾流：${idatIend.unusedBytesLen} B · IEND 非空负载：${idatIend.iendPayloadLen} B · IEND 后尾随：${idatIend.trailingBytesLen} B`,
    `雕刻文件产物：流/尾部 ${(idatIend.artifacts || []).length} 个，像素缓冲区 ${pixelCarved.length} 个，可下载总计 ${files.length} 个`,
  ];
  if (chunkStego.length > 0) {
    lines.push(`Chunk 元数据侧信道命中（${chunkStego.length}）：`);
    for (const f of chunkStego) {
      lines.push(`  - [${f.kind}] ${f.titleZh}：${String(f.decodedText || "").slice(0, 160)}`);
    }
  } else {
    lines.push("Chunk 元数据侧信道：未命中");
  }
  if (idatIend.iendOffsetHint != null) {
    lines.push(`IEND 偏移提示：${idatIend.iendOffsetHint}（${idatIend.iendOffsetPreview || ""}）`);
  }
  if (trailingInfo) {
    lines.push(`IEND 尾随预览（${trailingInfo.detectedFormat || "未知"}）：${trailingInfo.asciiPreview.slice(0, 140)}`);
  }
  if (files.length > 0) {
    lines.push("提取文件列表：");
    for (const f of files) {
      lines.push(`  - ${f.name} (${f.mime}, ${humanBytes(f.bytes.length)})`);
    }
  }

  const summarizeArtifact = (art) => ({
    kind: art.kind,
    sourceZh: art.sourceZh || null,
    sourceEn: art.sourceEn || null,
    offset: art.offset ?? 0,
    byteLen: art.byteLen ?? (art.data ? art.data.length : 0),
    preview: art.preview || null,
    hasOpenablePng: Boolean(art.openablePng && art.openablePng.length > 0),
  });

  const json = {
    ok: true,
    mode: "carve",
    idatUnusedAndIend: {
      unusedBytesLen: idatIend.unusedBytesLen,
      firstUnusedIdatIndex: idatIend.firstUnusedIdatIndex,
      iendPayloadLen: idatIend.iendPayloadLen,
      iendOffsetHint: idatIend.iendOffsetHint,
      iendOffsetPreview: idatIend.iendOffsetPreview,
      trailingBytesLen: idatIend.trailingBytesLen,
      strideHitCount: (idatIend.strideHits || []).length,
      artifacts: (idatIend.artifacts || []).map(summarizeArtifact),
    },
    chunkSideChannel: chunkStego,
    pixelBufferArtifacts: pixelCarved.map(summarizeArtifact),
    trailingInfo,
    decodeError,
    outputFiles: files.map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes.length })),
  };

  return buildOutput(lines, json, files, outputFormat, "carve");
}

function runApngMode(bytes, p, outputFormat) {
  const parsed = parseDocForMode(bytes, "apng", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "apng" });
  const doc = parsed.doc;
  const base = safeBase(p.rawFileName, "lovelypng");

  const apngInfo = LP.parseApngInfo(doc);
  if (!apngInfo) {
    const lines = [
      "LovelyPNG APNG 分析报告：当前文件为静态 PNG（不含 acTL / fcTL / fdAT 动图数据块）。",
    ];
    return buildOutput(
      lines,
      { ok: true, mode: "apng", isApng: false, numFrames: 0, frames: [], forensics: null },
      [],
      outputFormat,
      "apng"
    );
  }

  let decodedFrames = [];
  let decodeError = null;
  try {
    decodedFrames = LP.decodeApngFrames(doc);
  } catch (e) {
    decodeError = e && e.message ? e.message : String(e);
  }

  const forensics = LP.analyzeApngForensics(doc);
  const files = [];
  let hasOffsetPlot = false;
  try {
    const plotRgba = LP.renderApngOffsetPlot(doc, 512, 384);
    if (plotRgba) {
      const plotPng = LP.buildPngDocumentFromRgba(plotRgba).toBytes();
      files.push({
        name: `${base}-apng-offset-plot.png`,
        mime: "image/png",
        bytes: plotPng,
      });
      hasOffsetPlot = true;
    }
  } catch {
    // Best-effort offset plot
  }

  const totalDurationMs = apngInfo.frames.reduce((acc, fr) => acc + (fr.delayMs || 0), 0);
  const lines = [
    `LovelyPNG APNG 帧工坊与取证报告`,
    `动图概况：共 ${apngInfo.numFrames} 帧（已合成解码 ${decodedFrames.length} 帧），循环=${apngInfo.numPlays === 0 ? "无限" : apngInfo.numPlays} 次，总时长 ≈ ${Math.round(totalDurationMs)} ms`,
    `默认图作为第 0 帧：${apngInfo.defaultImageIsFrame0 ? "是" : "否（独立隐藏默认帧）"}`,
    `中位帧延迟：${forensics ? Math.round(forensics.medianDelayMs) : "?"} ms · 取证异常：${forensics && forensics.hasAnyFinding ? "发现疑似隐写/异常" : "未发现异常"}`,
  ];
  if (forensics) {
    if (forensics.outlierFlashFrames && forensics.outlierFlashFrames.length > 0) {
      lines.push(`  - 闪现帧异常（${forensics.outlierFlashFrames.length} 帧）：#${forensics.outlierFlashFrames.map((x) => x.frameIndex ?? x).join(", #")}`);
    }
    if (forensics.decodedDelayNumAscii) {
      lines.push(`  - fcTL delay_num ASCII 隐写：${forensics.decodedDelayNumAscii}`);
    }
    if (forensics.delayBinaryHint) {
      lines.push(`  - fcTL delay 二进制位流提示：${forensics.delayBinaryHint}`);
    }
    if (forensics.hasVaryingOffsets) {
      const b = forensics.offsetBounds;
      lines.push(`  - 帧偏移坐标变化：X[${b.minX}..${b.maxX}] Y[${b.minY}..${b.maxY}]（已生成散点图 PNG）`);
    }
  }
  lines.push("帧明细（前 16 帧）：");
  for (const fr of apngInfo.frames.slice(0, 16)) {
    lines.push(
      `  #${fr.frameIndex} ${fr.width}×${fr.height} @(${fr.xOffset},${fr.yOffset}) ` +
      `delay=${fr.delayNum}/${fr.delayDen} (${Math.round(fr.delayMs)}ms) dispose=${fr.disposeOp} blend=${fr.blendOp}`
    );
  }
  if (hasOffsetPlot) {
    lines.push(`输出偏移散点图：${files[0].name}（${humanBytes(files[0].bytes.length)}）`);
  }

  const json = {
    ok: true,
    mode: "apng",
    isApng: true,
    numFrames: apngInfo.numFrames,
    numPlays: apngInfo.numPlays,
    defaultImageIsFrame0: apngInfo.defaultImageIsFrame0,
    decodedFrameCount: decodedFrames.length,
    totalDurationMs: Math.round(totalDurationMs),
    frames: apngInfo.frames,
    forensics,
    hasOffsetPlot,
    decodeError,
    outputFiles: files.map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes.length })),
  };

  return buildOutput(lines, json, files, outputFormat, "apng");
}

function runColorMode(bytes, p, outputFormat) {
  const parsed = parseDocForMode(bytes, "color", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "color" });
  const doc = parsed.doc;

  const ihdr = doc.parseIhdr();
  const colorInfo = ihdr ? LP.getColorTypeInfo(ihdr.colorType) : null;
  const { decoded, error: decodeError } = tryDecodeBestEffort(doc);
  const palette = LP.readPalette(doc, decoded ? decoded.paletteIndices : null);
  const profiles = parseColorProfileChunks(doc, ihdr, decoded);

  const transparentEntries = palette.filter((e) => e.alpha < 255).length;
  const usedEntries = palette.filter((e) => e.pixelCount > 0).length;

  const lines = [
    `LovelyPNG 调色板与色彩配置报告`,
    ihdr
      ? `图像色型：${colorInfo ? colorInfo.labelZh : `ColorType ${ihdr.colorType}`}（${ihdr.bitDepth}-bit，${ihdr.width}×${ihdr.height}）`
      : "图像色型：未解析到 IHDR",
    `调色板 (PLTE)：${palette.length > 0 ? `共 ${palette.length} 色（已使用 ${usedEntries} 色，含半透明/透明 ${transparentEntries} 色）` : "无 PLTE 块"}`,
    `gAMA：${profiles.gamma ? `${profiles.gamma.value}（raw=${profiles.gamma.rawInt}）` : "无"}`,
    `sRGB：${profiles.srgb ? profiles.srgb.intentName : "无"}`,
    `bKGD：${profiles.bkgd ? (profiles.bkgd.hex || JSON.stringify(profiles.bkgd.rgb ?? profiles.bkgd.paletteIndex ?? profiles.bkgd.gray ?? null)) : "无"}`,
    `pHYs：${profiles.phys ? `${profiles.phys.ppuX}×${profiles.phys.ppuY} (${profiles.phys.unitName}${profiles.phys.dpiX != null ? `, ${profiles.phys.dpiX}×${profiles.phys.dpiY} DPI` : ""})` : "无"}`,
    `iCCP：${profiles.iccp ? `${profiles.iccp.name}（压缩 ${profiles.iccp.compressedSize} B / 解压 ${profiles.iccp.decompressedSize} B）` : "无"}`,
  ];
  if (palette.length > 0) {
    lines.push("调色板条目（前 24 色）：");
    for (const entry of palette.slice(0, 24)) {
      lines.push(
        `  [${String(entry.index).padStart(3, " ")}] ${rgbToHex(entry.r, entry.g, entry.b)} ` +
        `rgba(${entry.r},${entry.g},${entry.b},${entry.alpha}) · ${entry.pixelCount} px`
      );
    }
    if (palette.length > 24) lines.push(`  … 其余 ${palette.length - 24} 色见 JSON`);
  }

  const json = {
    ok: true,
    mode: "color",
    ihdr,
    colorTypeLabel: colorInfo ? colorInfo.labelEn : null,
    paletteCount: palette.length,
    usedPaletteCount: usedEntries,
    transparentPaletteCount: transparentEntries,
    palette: palette.map((e) => ({
      index: e.index,
      hex: rgbToHex(e.r, e.g, e.b),
      r: e.r,
      g: e.g,
      b: e.b,
      alpha: e.alpha,
      pixelCount: e.pixelCount,
    })),
    profiles,
    decodeError,
  };

  return buildOutput(lines, json, [], outputFormat, "color");
}

function runMetadataMode(bytes, p, outputFormat) {
  const parsed = parseDocForMode(bytes, "metadata", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "metadata" });
  const doc = parsed.doc;
  const base = safeBase(p.rawFileName, "lovelypng");

  const textEntries = LP.extractTextEntries(doc);
  const timeInfo = LP.parseTimeChunk(doc);
  const exifInfo = LP.parseExifInfo(doc);
  const aiInfo = LP.extractAiInfo(doc);
  const privacyReport = LP.scanPrivacyReport(doc, { includePhys: false, includeIccp: true });

  const doStripMeta = asBool(p.stripMetadata, false);
  const doStripTrailing = asBool(p.stripTrailing, false);
  const doStripColor = asBool(p.stripColorProfile, false);
  const shouldSanitize = doStripMeta || doStripTrailing || doStripColor;

  const files = [];
  let sanitized = null;
  if (shouldSanitize) {
    const res = LP.stripPrivacyMetadata(doc, {
      stripText: doStripMeta,
      stripExif: doStripMeta,
      stripTime: doStripMeta,
      stripTrailing: doStripTrailing,
      stripIccp: doStripColor,
      stripPhys: false,
      keepAiInfo: false,
    });
    const cleanedDoc = res.document;
    let extraRemoved = 0;
    if (doStripColor) {
      if (LP.removeGamma(cleanedDoc)) extraRemoved++;
      if (LP.removeSrgb(cleanedDoc)) extraRemoved++;
      const before = cleanedDoc.chunks.length;
      cleanedDoc.chunks = cleanedDoc.chunks.filter((c) => c.type !== "cHRM" && c.type !== "sBIT");
      extraRemoved += before - cleanedDoc.chunks.length;
    }
    const cleanedBytes = cleanedDoc.toBytes();
    const afterPrivacy = LP.scanPrivacyReport(cleanedDoc, { includePhys: false, includeIccp: true });
    files.push({
      name: `${base}-sanitized.png`,
      mime: "image/png",
      bytes: cleanedBytes,
    });
    sanitized = {
      applied: true,
      stripMetadata: doStripMeta,
      stripTrailing: doStripTrailing,
      stripColorProfile: doStripColor,
      originalBytes: bytes.length,
      cleanedBytes: cleanedBytes.length,
      savedBytes: Math.max(0, bytes.length - cleanedBytes.length),
      removedChunks: res.removedCount + extraRemoved,
      remainingPrivacyRisk: afterPrivacy.riskLevel,
      remainingPrivacyItems: afterPrivacy.items.length,
      fileName: files[0].name,
    };
  }

  const lines = [
    `LovelyPNG 元数据、AI 提示词与隐私审计报告`,
    `隐私风险评级：${privacyReport.riskInfo ? privacyReport.riskInfo.labelZh : privacyReport.riskLevel}（命中 ${privacyReport.items.length} 项）`,
    `文本块：${textEntries.length} 条 · tIME：${timeInfo ? timeInfo.iso : "无"} · EXIF：${exifInfo ? `${exifInfo.tags.length} 标签${exifInfo.hasGps ? "（⚠ 含 GPS）" : ""}` : "无"}`,
  ];
  if (aiInfo) {
    lines.push(`AI 生成元数据：${aiInfo.sourceLabel || aiInfo.source}（检测到：${(aiInfo.sourcesDetected || [aiInfo.source]).join(", ")}）`);
    if (aiInfo.positivePrompt) lines.push(`  正向提示词：${aiInfo.positivePrompt.slice(0, 220)}`);
    if (aiInfo.negativePrompt) lines.push(`  反向提示词：${aiInfo.negativePrompt.slice(0, 180)}`);
    const paramsLine = [
      aiInfo.model && `Model=${aiInfo.model}`,
      aiInfo.sampler && `Sampler=${aiInfo.sampler}`,
      aiInfo.steps && `Steps=${aiInfo.steps}`,
      aiInfo.cfgScale && `CFG=${aiInfo.cfgScale}`,
      aiInfo.seed && `Seed=${aiInfo.seed}`,
    ].filter(Boolean).join("，");
    if (paramsLine) lines.push(`  生成参数：${paramsLine}`);
  } else {
    lines.push("AI 生成元数据：未检测到 SD / 工作流 JSON / NovelAI / Midjourney 提示词");
  }
  if (textEntries.length > 0) {
    lines.push("文本块明细：");
    for (const t of textEntries.slice(0, 12)) {
      lines.push(`  - [${t.chunkType}] ${t.keyword}: ${t.text.replace(/\s+/g, " ").slice(0, 120)}`);
    }
  }
  if (exifInfo && exifInfo.tags.length > 0) {
    lines.push("EXIF 标签：");
    for (const tag of exifInfo.tags.slice(0, 12)) {
      lines.push(`  - ${tag.name}: ${tag.value}`);
    }
  }
  if (sanitized) {
    lines.push("");
    lines.push(
      `已执行隐私脱敏：移除 ${sanitized.removedChunks} 个数据块，` +
      `${humanBytes(sanitized.originalBytes)} -> ${humanBytes(sanitized.cleanedBytes)}（减少 ${sanitized.savedBytes} B），` +
      `脱敏后风险=${sanitized.remainingPrivacyRisk}，输出：${sanitized.fileName}`
    );
  }

  const json = {
    ok: true,
    mode: "metadata",
    textEntries,
    time: timeInfo,
    exif: exifInfo,
    ai: aiInfo,
    privacy: privacyReport,
    sanitized,
    outputFiles: files.map((f) => ({ name: f.name, mime: f.mime, bytes: f.bytes.length })),
  };

  return buildOutput(lines, json, files, outputFormat, "metadata");
}

function runOptimizeMode(bytes, p, outputFormat) {
  const parsed = parseDocForMode(bytes, "optimize", false);
  if (!parsed.ok) return lpError(parsed.code, parsed.message, { mode: "optimize" });
  const doc = parsed.doc;
  const base = safeBase(p.rawFileName, "lovelypng");

  const stripMetadata = asBool(p.stripMetadata, true);
  const stripTrailing = asBool(p.stripTrailing, true);
  const stripColorProfile = asBool(p.stripColorProfile, false);
  const compressionLevel = clampInt(p.compressionLevel, 0, 9, 6);

  const beforeBreakdown = LP.analyzeSizeBreakdown(doc);
  const estimate = LP.estimateOptimizationPreview(doc);
  const optOptions = LP.defaultOptimizeOptions({
    stripMetadata,
    stripTrailing,
    stripColorProfiles: stripColorProfile,
    compressionLevel,
  });

  const optResult = LP.optimizePng(doc, optOptions);
  const optimizedBytes = optResult.optimizedDoc.toBytes();
  const afterBreakdown = LP.analyzeSizeBreakdown(optResult.optimizedDoc);
  const savedPct = optResult.originalBytes > 0
    ? Number(((optResult.savedBytes / optResult.originalBytes) * 100).toFixed(2))
    : 0;

  const fileName = `${base}-optimized.png`;
  const files = [{ name: fileName, mime: "image/png", bytes: optimizedBytes }];

  const lines = [
    `LovelyPNG 纯 JS 无损体积优化报告`,
    `原始大小：${humanBytes(optResult.originalBytes)}（${optResult.originalBytes} B）`,
    `优化后大小：${humanBytes(optResult.optimizedBytes)}（${optResult.optimizedBytes} B）`,
    `节省体积：${humanBytes(optResult.savedBytes)}（${optResult.savedBytes} B，-${savedPct}%）`,
    `滤波策略：${optResult.chosenFilter} · Deflate 等级=${compressionLevel} · 移除块数=${optResult.removedChunks}`,
    `选项：去元数据=${stripMetadata}，去尾随=${stripTrailing}，去色彩配置=${stripColorProfile}`,
    `像素数据：${beforeBreakdown.pixelDataBytes} B -> ${afterBreakdown.pixelDataBytes} B`,
    `输出文件：${fileName}`,
  ];

  const json = {
    ok: true,
    mode: "optimize",
    options: {
      stripMetadata,
      stripTrailing,
      stripColorProfile,
      compressionLevel,
    },
    originalBytes: optResult.originalBytes,
    optimizedBytes: optResult.optimizedBytes,
    savedBytes: optResult.savedBytes,
    savedPercent: savedPct,
    chosenFilter: optResult.chosenFilter,
    removedChunks: optResult.removedChunks,
    estimate,
    beforeBreakdown,
    afterBreakdown,
    fileName,
  };

  return buildOutput(lines, json, files, outputFormat, "optimize");
}

// ---------------------------------------------------------------------------
// Main Dispatcher
// ---------------------------------------------------------------------------

function lovelyPngRun(text, p = {}) {
  const mode = p && Object.prototype.hasOwnProperty.call(p, "mode") && p.mode !== undefined && p.mode !== ""
    ? String(p.mode)
    : "page";

  if (mode === "page") return LP_PAGE_MESSAGE;
  if (!VALID_MODES.has(mode)) {
    return lpError(
      "LOVELYPNG_INVALID_MODE",
      `不支持的运行模式 mode="${mode}"（可选：${[...VALID_MODES].join(", ")}）。`,
      { mode }
    );
  }

  const outputFormat = p && p.outputFormat !== undefined && p.outputFormat !== ""
    ? String(p.outputFormat)
    : "report";
  if (!VALID_OUTPUT_FORMATS.has(outputFormat)) {
    return lpError(
      "LOVELYPNG_INVALID_PARAM",
      `不支持的输出格式 outputFormat="${outputFormat}"（可选：report, json, png）。`,
      { mode, outputFormat }
    );
  }

  try {
    if (mode === "sample") {
      return runSampleMode(p, outputFormat);
    }

    const input = resolvePngBytes(text, p);
    if (!input.ok) {
      return lpError(input.code, input.message, { mode });
    }

    if (mode === "inspect") return runInspectMode(input.bytes, p, outputFormat);
    if (mode === "evidence") {
      const evidence = inspectImageEvidence(input.bytes);
      const lines = [`${evidence.format.toUpperCase()} · ${evidence.byteLength} B`, ...evidence.records.map(({ kind, offset, length }) => `${kind} @ 0x${offset.toString(16)} · ${length} B`)];
      if (evidence.warnings.length) lines.push(`检查限制：${evidence.warnings.join(", ")}`);
      return buildOutput(lines, { ...evidence, upstream: LOVELY_PIC_URL }, [], outputFormat, mode);
    }
    if (mode === "repair") return runRepairMode(input.bytes, p, outputFormat);
    if (mode === "forensics") return runForensicsMode(input.bytes, p, outputFormat);
    if (mode === "carve") return runCarveMode(input.bytes, p, outputFormat);
    if (mode === "apng") return runApngMode(input.bytes, p, outputFormat);
    if (mode === "color") return runColorMode(input.bytes, p, outputFormat);
    if (mode === "metadata") return runMetadataMode(input.bytes, p, outputFormat);
    if (mode === "optimize") return runOptimizeMode(input.bytes, p, outputFormat);

    return lpError("LOVELYPNG_INVALID_MODE", `未处理的运行模式 mode="${mode}"。`, { mode });
  } catch (e) {
    const code = e && typeof e.code === "string" && e.code ? `LOVELYPNG_${e.code}` : "LOVELYPNG_EXECUTION_ERROR";
    const message = e && e.message ? e.message : String(e);
    return lpError(code, message, { mode });
  }
}

// ---------------------------------------------------------------------------
// Formal Registry Declaration
// ---------------------------------------------------------------------------

export const LOVELYPNG_OP = register({
  id: "lovelyPng",
  metadataVersion: 1,
  actionDefault: "unreviewed",
  tags: [
    "domain:image",
    "domain:steganography",
    "domain:forensics",
    "purpose:inspection",
    "purpose:recovery",
    "data:image",
  ],
  actionModes: [
    { when: { mode: "page" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "inspect" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "evidence" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "repair" }, actionKind: "transform", verbs: { run: "recover" } },
    { when: { mode: "forensics" }, actionKind: "analyze", verbs: { run: "analyze" } },
    { when: { mode: "carve" }, actionKind: "analyze", verbs: { run: "extract" } },
    { when: { mode: "apng" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "color" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "metadata" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "optimize" }, actionKind: "transform", verbs: { run: "convert" } },
    { when: { mode: "sample" }, actionKind: "generate", verbs: { run: "generate" } },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true, labelKey: "ui.output.summary" },
      { key: "status", source: "status", format: "text", labelKey: "ui.output.status" },
    ],
  },
  cat: "image",
  name: "LovelyPNG",
  desc:
    "PNG / APNG 编辑与修复",
  acceptsBytes: true,
  noAuto: true,
  aka: [
    "LovelyPic",
    "LovelyPNG",
    "PNG积木",
    "PNG修复",
    "PNG隐写",
    "APNG取证",
    "CgBI",
    "Chunk编辑器",
    "PNG Chunk",
    "IHDR CRC 修复",
    "PNG 宽高修复",
    "PNG 无损优化",
    "PNG 元数据清理",
    "PNG 隐私脱敏",
    "APNG 帧工坊",
  ],
  params: [
    {
      key: "mode",
      label: "运行模式",
      labelKey: "op.lovelyPng.param.mode",
      type: "select",
      default: "page",
      options: MODE_OPTIONS,
    },
    {
      key: "sampleId",
      label: "内置演练样本",
      labelKey: "op.lovelyPng.param.sampleId",
      type: "select",
      default: "studio_demo",
      visibleWhen: { mode: "sample" },
      options: SAMPLE_OPTIONS,
    },
    {
      key: "repairAction",
      label: "修复动作",
      labelKey: "op.lovelyPng.param.repairAction",
      type: "select",
      default: "auto",
      visibleWhen: { mode: "repair" },
      options: REPAIR_ACTION_OPTIONS,
    },
    {
      key: "preserveSideChannelCrc",
      label: "启用 IDAT CRC 侧信道隐写保护守卫",
      labelKey: "op.lovelyPng.param.preserveSideChannelCrc",
      type: "bool",
      default: true,
      visibleWhen: { mode: "repair" },
    },
    {
      key: "salvageMode",
      label: "截断流挽救策略",
      labelKey: "op.lovelyPng.param.salvageMode",
      type: "select",
      default: "padTransparent",
      visibleWhen: { mode: "repair" },
      options: SALVAGE_MODE_OPTIONS,
    },
    {
      key: "extractChannel",
      label: "LSB 提取通道",
      labelKey: "op.lovelyPng.param.extractChannel",
      type: "select",
      default: "rgb",
      visibleWhen: { mode: "forensics" },
      options: EXTRACT_CHANNEL_OPTIONS,
    },
    {
      key: "extractBit",
      label: "提取位平面",
      labelKey: "op.lovelyPng.param.extractBit",
      type: "select",
      default: "0",
      visibleWhen: { mode: "forensics" },
      options: EXTRACT_BIT_OPTIONS,
    },
    {
      key: "scanOrder",
      label: "像素扫描方向",
      labelKey: "op.lovelyPng.param.scanOrder",
      type: "select",
      default: "xy",
      visibleWhen: { mode: "forensics" },
      options: SCAN_ORDER_OPTIONS,
    },
    {
      key: "bitOrder",
      label: "拼字节位序",
      labelKey: "op.lovelyPng.param.bitOrder",
      type: "select",
      default: "msb",
      visibleWhen: { mode: "forensics" },
      options: BIT_ORDER_OPTIONS,
    },
    {
      key: "stripMetadata",
      label: "优化时清除文本与隐私元数据",
      labelKey: "op.lovelyPng.param.stripMetadata",
      type: "bool",
      default: true,
      mode: "metadata,optimize",
    },
    {
      key: "stripTrailing",
      label: "优化时清除 IEND 尾随数据",
      labelKey: "op.lovelyPng.param.stripTrailing",
      type: "bool",
      default: true,
      mode: "metadata,optimize",
    },
    {
      key: "stripColorProfile",
      label: "优化时清除色彩配置块（iCCP/gAMA/sRGB）",
      labelKey: "op.lovelyPng.param.stripColorProfile",
      type: "bool",
      default: false,
      mode: "metadata,optimize",
    },
    {
      key: "compressionLevel",
      label: "Deflate 压缩等级（0–9）",
      labelKey: "op.lovelyPng.param.compressionLevel",
      type: "number",
      default: 6,
      min: 0,
      max: 9,
      visibleWhen: { mode: "optimize" },
    },
    {
      key: "outputFormat",
      label: "无头输出格式",
      labelKey: "op.lovelyPng.param.outputFormat",
      type: "select",
      default: "report",
      mode: "inspect,evidence,repair,forensics,carve,apng,color,metadata,optimize,sample",
      options: OUTPUT_FORMAT_OPTIONS,
    },
  ],
  run: lovelyPngRun,
});

export default LOVELYPNG_OP;
