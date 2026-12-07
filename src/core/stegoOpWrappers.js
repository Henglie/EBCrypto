/*
 * stegoOpWrappers.js — 把已落地但未注册的 4 个隐写/取证能力包装成 op 候选。
 *
 * 本文件自注册 4 个 op（cat=stegoFile，官方分类里没有 "stego"）：
 *   lsbDeep     — LSB 全通道/位平面/位序/偏移深度扫描（复用 lsbDeepScan）
 *   rasterStego — 光栅图按因数/相位拆图（复用 rasterStegoScan）
 *   mp3stego    — MP3Stego -X -P 解码（复用 mp3stegoDecode）
 *   imageThumb  — JPEG APP0/APP1 + PNG eXIf 内嵌缩略图提取（复用 extractExifThumbnails）
 *
 * 契约：acceptsBytes=true，真字节走 params.rawBytes（与 jsteg/watermarkhFft 一致）；
 * 全部纯算法，零 DOM、零网络、零随机。返回值按 registry 产物协议：
 * { text, files?: [{ name, mime, bytes }] }。
 *
 * stegSolve 现已注册为正式 op：默认 mode="page" 仍由 ui/stegSolvePage.js 承载交互页面；
 * 无头纯 JS 模式支持 inspect（格式/结构检查）、transform（PNG/BMP 位平面与通道变换输出 PNG）
 * 与 extract（位平面数据提取 + 魔数扫描）。
 */
import { register } from "./registry.js";
import { lsbDeepScan } from "./lsbDeep.js";
import { rasterStegoScan, decodeBMP } from "./rasterStego.js";
import { mp3stegoDecode } from "./mp3stego.js";
import { extractExifThumbnails } from "./imageThumb.js";
import {
  detectImageFormat,
  mimeForFormat,
  decodeImageFrames,
  STEGSOLVE_TRANSFORMS,
  applyStegSolveTransform,
  extractStegSolveData,
  findMagicOffsets,
  imageToPNG,
} from "./stegSolve.js";

const LS_DEEP_CHANNELS = ["r", "g", "b", "a", "rgb", "bgr", "rgba", "bgra"];
const LS_DEEP_BITS = [0, 1, 2, 3, 4, 5, 6, 7];
const LS_DEEP_ORDERS = ["msb", "lsb"];
const LS_DEEP_SCANS = ["row", "col"];
const DEFAULT_MAX_PIXELS = 16_000_000;
const DEFAULT_MAX_TEXT_CHARS = 4096;
const DEFAULT_MP3_PAYLOAD = 4 * 1024 * 1024;
const DEFAULT_RASTER_IMAGES = 128;
const DEFAULT_RASTER_TOTAL_PIXELS = 64_000_000;
const DEFAULT_THUMB_COUNT = 8;

function toBytes(value) {
  if (value instanceof Uint8Array) return value;
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (Array.isArray(value)) return Uint8Array.from(value);
  return null;
}

function rawBytesOf(p) {
  if (!p || typeof p !== "object") return null;
  const bytes = toBytes(p.rawBytes || p.bytes);
  return bytes && bytes.length ? bytes : null;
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
    if (["false", "0", "no", "off"].includes(s)) return false;
    if (["true", "1", "yes", "on"].includes(s)) return true;
  }
  return !!value;
}

function parseIntList(value, lo, hi, fallback) {
  if (value == null || String(value).trim() === "") return fallback.slice();
  const src = String(value).trim().toLowerCase();
  if (src === "all" || src === "*") {
    const out = [];
    for (let i = lo; i <= hi; i++) out.push(i);
    return out;
  }
  const out = [];
  for (const token of src.split(/[\s,;，、]+/)) {
    if (!token) continue;
    const range = /^(\d+)\s*[-~]\s*(\d+)$/.exec(token);
    if (range) {
      let a = Number(range[1]);
      let b = Number(range[2]);
      if (a > b) [a, b] = [b, a];
      for (let i = Math.max(lo, a); i <= Math.min(hi, b); i++) if (!out.includes(i)) out.push(i);
      continue;
    }
    const n = Math.floor(Number(token));
    if (Number.isFinite(n) && n >= lo && n <= hi && !out.includes(n)) out.push(n);
  }
  return out.length ? out : fallback.slice();
}

function parseEnumList(value, allowed, aliases, fallback) {
  if (value == null || String(value).trim() === "") return fallback.slice();
  const src = String(value).trim().toLowerCase();
  if (src === "all" || src === "*") return fallback.slice();
  const out = [];
  for (const token of src.split(/[\s,;，、]+/)) {
    const key = token.trim();
    if (!key) continue;
    const normalized = aliases[key] || key;
    if (allowed.includes(normalized) && !out.includes(normalized)) out.push(normalized);
  }
  return out.length ? out : fallback.slice();
}

function parseChannels(value) {
  if (value == null || String(value).trim() === "") return undefined;
  const src = String(value).trim().toLowerCase();
  if (src === "all" || src === "*") return undefined;
  const aliases = {
    red: "r", green: "g", blue: "b", alpha: "a",
    红: "r", 绿: "g", 蓝: "b", 透明: "a",
  };
  const out = [];
  for (const token of src.split(/[\s,;，、]+/)) {
    const key = token.trim().replace(/[-_]/g, "");
    if (!key) continue;
    const normalized = aliases[key] || key;
    if (LS_DEEP_CHANNELS.includes(normalized) && !out.includes(normalized)) out.push(normalized);
  }
  return out.length ? out : undefined;
}

function parseOrders(value) {
  return parseEnumList(value, LS_DEEP_ORDERS, {
    "msb-first": "msb", msbfirst: "msb", 高位先: "msb",
    "lsb-first": "lsb", lsbfirst: "lsb", 低位先: "lsb",
  }, LS_DEEP_ORDERS);
}

function parseScans(value) {
  return parseEnumList(value, LS_DEEP_SCANS, {
    column: "col", 列: "col", 列优先: "col",
    行: "row", 行优先: "row",
  }, LS_DEEP_SCANS);
}

function parseAxes(value) {
  if (value == null || String(value).trim() === "") return [];
  const src = String(value).trim().toLowerCase();
  if (src === "all" || src === "*") return ["x", "y"];
  return parseEnumList(value, ["x", "y"], {}, []);
}

function humanBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + " B";
  if (v < 1024 * 1024) return (v / 1024).toFixed(1) + " KiB";
  return (v / 1024 / 1024).toFixed(2) + " MiB";
}

function hexPreview(bytes, limit = 64) {
  let s = "";
  const n = Math.min(limit, bytes.length);
  for (let i = 0; i < n; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s + (bytes.length > n ? "…" : "");
}

function safeBase(name) {
  return String(name || "image")
    .replace(/\.[^.\\/]+$/, "")
    .replace(/[^\w.-]+/g, "_")
    .slice(0, 48) || "image";
}

function thumbExt(mime) {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  return "bin";
}

function lsbDeepReport(hits, opts) {
  const meta = hits.meta || {};
  const lines = [];
  lines.push(
    `LSB 深度扫描：${meta.width ?? "?"}×${meta.height ?? "?"}（${meta.format || "?"}），` +
    `尝试 ${meta.tried ?? "?"} 个组合，返回 ${hits.length} 条候选，用时 ${meta.elapsedMs ?? "?"} ms。`,
  );
  const flags = [];
  for (const hit of hits) for (const flag of hit.flags || []) if (!flags.includes(flag)) flags.push(flag);
  if (flags.length) {
    lines.push("");
    lines.push(`命中 flag（${flags.length}）：`);
    for (const flag of flags) lines.push("  " + flag);
  }
  lines.push("");
  lines.push("Top 候选：");
  const shown = Math.min(hits.length, 12);
  for (let i = 0; i < shown; i++) {
    const hit = hits[i];
    const note =
      `${String(hit.channel).toUpperCase()}/bit${hit.bit} ` +
      `${hit.order === "msb" ? "MSB-first" : "LSB-first"} ` +
      `${hit.scan === "col" ? "列优先" : "行优先"} off${hit.offset}`;
    const text = String(hit.cleanText || hit.text || "").replace(/\s+/g, " ").trim().slice(0, 220);
    const badges = [
      hit.hasFlag ? "FLAG" : "",
      hit.base64 ? "BASE64" : "",
      hit.url ? "URL" : "",
    ].filter(Boolean).join(" ");
    lines.push(`#${i + 1} ${note} score=${hit.score}${badges ? " [" + badges + "]" : ""}`);
    lines.push(`    ${text || "(空)"}`);
  }
  if (hits.length > shown) lines.push(`……其余 ${hits.length - shown} 条未显示（用 limit 调整返回数）。`);
  lines.push("");
  lines.push(
    `限制：仅 PNG/BMP（JPEG 有损无稳定 LSB 平面）；单图像素上限 ${opts.maxPixels}；` +
    `单候选文本上限 ${opts.maxTextChars} 字符；结果按 flag/Base64/URL/评分排序。`,
  );
  return lines.join("\n");
}

export const LSB_DEEP_OP = register({
  id: "lsbDeep",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"decode":"extract"},
  tags: ["domain:steganography","purpose:inspection","data:bytes"],
  cat: "stegoFile",
  name: "LSB 深度扫描（全通道 · 位平面）",
  desc:
    "对 PNG/BMP 枚举 通道组合 × 位平面 0-7 × 行/列优 × MSB/LSB 位序 × 起始偏移 0-7 的 LSB 提取，按 flag、Base64、URL 与可读性评分排前。与 zstegScan 的区别是列优先、位序和位偏移都参与；复用 R6 lsbDeepScan，大图自动缩短探测前缀并限额，不返回假结果。",
  acceptsBytes: true,
  aka: [
    "LSB 深入分析", "LSB 深度扫描", "LSB 全通道扫描", "LSB 位平面分析", "LSB 多偏移扫描",
    "LSB 列优先", "LSB MSB-first", "LSB bit plane scan", "LSB deep scan", "LSB stego analysis",
    "zsteg 替代", "LSB 隐写提取", "最低有效位分析", "逐位平面提取", "LSB 比特序",
  ],
  params: [
    { key: "channels", label: "通道组合（all 或 r,g,b,a,rgb,bgr,rgba,bgra）", type: "text", default: "all" },
    { key: "bits", label: "位平面（all / 0-7 / 0,1,2）", type: "text", default: "0-7" },
    { key: "orders", label: "位序（msb,lsb）", type: "text", default: "msb,lsb" },
    { key: "scans", label: "遍历方向（row,col）", type: "text", default: "row,col" },
    { key: "offsets", label: "起始位偏移（0-7）", type: "text", default: "0-7" },
    { key: "limit", label: "返回候选数", type: "number", default: 20 },
    { key: "maxPixels", label: "单图像素上限", type: "number", default: DEFAULT_MAX_PIXELS },
  ],
  decode(text, p = {}) {
    const bytes = rawBytesOf(p);
    if (!bytes) {
      return { text: "❌ LSB 深度扫描：请先选择或拖入 PNG/BMP 文件（本 op 只接受原始字节，不接受文本粘贴）。" };
    }
    const opts = {
      channels: parseChannels(p.channels),
      bits: parseIntList(p.bits, 0, 7, LS_DEEP_BITS),
      orders: parseOrders(p.orders),
      scans: parseScans(p.scans),
      offsets: parseIntList(p.offsets, 0, 7, [0, 1, 2, 3, 4, 5, 6, 7]),
      limit: clampInt(p.limit, 1, 100, 20),
      maxPixels: clampInt(p.maxPixels, 1, 1_000_000_000, DEFAULT_MAX_PIXELS),
      maxTextChars: DEFAULT_MAX_TEXT_CHARS,
      includePreviews: false,
    };
    const hits = lsbDeepScan(bytes, opts);
    if (!hits.length) {
      return {
        text:
          `LSB 深度扫描未提取到有效候选：${hits.reason || "所有组合均无可读文本"}。\n` +
          `限制：仅 PNG/BMP；单图像素上限 ${opts.maxPixels}；可调整 channels/bits/orders/scans/offsets 后重试。`,
      };
    }
    return { text: lsbDeepReport(hits, opts) };
  },
});

function rasterReport(scan, opts) {
  const lines = (scan.notes || []).slice();
  lines.push("");
  lines.push(
    `可下载：${scan.images.length} 个 PNG；` +
    `上限 maxImages=${opts.maxImages}、maxTotalPixels=${opts.maxTotalPixels}。`,
  );
  if (scan.images.length) {
    for (const axis of ["x", "y"]) {
      const list = scan.images.filter((im) => im.axis === axis);
      if (!list.length) continue;
      const names = list.slice(0, 6).map((im) => im.name).join("、");
      lines.push(`${axis} 轴（${list.length} 张）：${names}${list.length > 6 ? ` … 等 ${list.length} 个` : ""}`);
    }
  }
  return lines.join("\n");
}

export const RASTER_STEGO_OP = register({
  id: "rasterStego",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: {"decode":"split"},
  tags: ["domain:steganography","purpose:inspection","data:bytes"],
  cat: "stegoFile",
  name: "光栅隐写拆图",
  desc:
    "对 PNG/BMP 的宽/高枚举 2..maxDivisor 的因数，按 x/y 轴和相位拆出每张相位图 PNG（文件名如 x-5-1.png、y-5-1.png）。默认中灰 #808080 填充，黑/白笔画都可见，也可选深灰/黑/透明；用于把光栅图里的隐藏文字/图案拆出来；产物直接列入可下载文件，张数/单张/总像素均有上限，超限明确报错不静默截断。",
  acceptsBytes: true,
  aka: [
    "光栅隐写", "光栅图拆图", "光栅终止器", "相位拆图",
    "x/y 相位图", "光栅扫描隐写", "栅格隐写", "raster stego", "raster terminator",
    "phase decomposition", "divisor phase images", "光栅图分离", "列/行相位拆图", "栅格拆图",
  ],
  params: [
    { key: "maxDivisor", label: "最大因数（2-64，参考实现默认 10）", type: "number", default: 10 },
    { key: "both", label: "同时拆 x/y 两轴", type: "bool", default: true },
    { key: "axes", label: "轴（both=false 时生效：x,y / x / y）", type: "text", default: "x,y" },
    { key: "fillMode", label: "空白填充（默认中灰，黑白笔画都可见）", type: "select", default: "gray", options: [
      { value: "gray", label: "中灰 #808080（推荐）" },
      { value: "darkgray", label: "深灰 #404040" },
      { value: "black", label: "黑色 #000000" },
      { value: "auto", label: "自动（实际含透明像素才透明，否则中灰）" },
      { value: "transparent", label: "透明" },
    ] },
    { key: "maxImages", label: "产物张数上限", type: "number", default: DEFAULT_RASTER_IMAGES },
    { key: "maxPixelsPerImage", label: "单张像素上限", type: "number", default: 8_000_000 },
    { key: "maxTotalPixels", label: "总像素上限", type: "number", default: DEFAULT_RASTER_TOTAL_PIXELS },
  ],
  decode(text, p = {}) {
    const bytes = rawBytesOf(p);
    if (!bytes) {
      return { text: "❌ 光栅拆图：请先选择或拖入 PNG/BMP 文件（本 op 只接受原始字节，不接受文本粘贴）。" };
    }
    const both = asBool(p.both, true);
    let axes = parseAxes(p.axes);
    if (both) axes = ["x", "y"];
    else if (!axes.length) axes = ["x"];
    const opts = {
      maxDivisor: clampInt(p.maxDivisor, 2, 64, 10),
      both,
      axes,
      fillMode: ["auto", "gray", "darkgray", "black", "transparent"].includes(String(p.fillMode)) ? String(p.fillMode) : "gray",
      maxImages: clampInt(p.maxImages, 1, 1024, DEFAULT_RASTER_IMAGES),
      maxPixelsPerImage: clampInt(p.maxPixelsPerImage, 1, 1_000_000_000, 8_000_000),
      maxTotalPixels: clampInt(p.maxTotalPixels, 1, 2_000_000_000, DEFAULT_RASTER_TOTAL_PIXELS),
    };
    let scan;
    try {
      scan = rasterStegoScan(bytes, opts);
    } catch (e) {
      const code = e && e.code ? `（${e.code}）` : "";
      return { text: `❌ 光栅拆图失败${code}：${e && e.message ? e.message : String(e)}` };
    }
    const files = scan.images.map((im) => ({ name: im.name, mime: im.mime, bytes: im.bytes }));
    return { text: rasterReport(scan, opts), files };
  },
});

function mp3Failure(res) {
  const code = res && res.code ? res.code : "MP3STEGO_DECODE_FAILED";
  const error = new Error(
    `MP3Stego 解码失败（${code}）：${(res && res.reason) || "未知错误"}\n` +
    "说明：密码错误、文件未嵌入 MP3Stego 数据、或 MPEG-2/2.5 LSF 帧都会如实失败；本 op 不返回假成功。",
  );
  error.code = code;
  throw error;
}

function mp3Success(res) {
  if (res.meta && res.meta.extract === false) {
    const bytes = res.bytes instanceof Uint8Array ? res.bytes : new Uint8Array(res.bytes || []);
    return {
      text:
        `MP3Stego：按 extract=false 提取到加密负载 ${bytes.length} 字节（未做 3DES/gzip 解密）。\n` +
        `前 64 字节 hex：${hexPreview(bytes, 64)}`,
      files: [{ name: "mp3stego-payload.bin", mime: "application/octet-stream", bytes }],
    };
  }
  const lines = [];
  lines.push(`MP3Stego 解码成功：明文 ${res.bytes.length} 字节（UTF-8 ${res.text.length} 字符）。`);
  if (res.text) {
    lines.push("");
    lines.push(res.text);
  } else {
    lines.push("");
    lines.push(`（明文不是可读 UTF-8；前 64 字节 hex：${hexPreview(res.bytes, 64)}）`);
  }
  const meta = res.meta || {};
  lines.push("");
  lines.push(
    `元数据：MPEG-1 Layer III，帧 ${meta.frames ?? "?"}，候选位 ${meta.candidates ?? "?"}，` +
    `隐藏负载 ${meta.hiddenLength ?? "?"} 字节。`,
  );
  return {
    text: lines.join("\n"),
    files: [{ name: "mp3stego-message.bin", mime: "application/octet-stream", bytes: res.bytes }],
  };
}

export const MP3_STEGO_OP = register({
  id: "mp3stego",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"decode":"decrypt"},
  tags: ["domain:steganography","purpose:confidentiality","data:bytes"],
  actionModes: [{"when":{"extract":false},"actionKind":"transform","verbs":{"decode":"extract"}}],
  cat: "stegoFile",
  name: "MP3Stego 解码（-X -P）",
  desc:
    "按 MP3Stego 1.1.19 源码复刻：读取 MPEG-1 Layer III 帧 side info 的 part2_3_length 奇偶位，用密码驱动的 SHA-1 比特流选出承载位，3DES-CBC 解密后 gunzip 还原隐藏文本/文件。密码错误、空密码、未嵌入、LSF 帧均明确失败；不调用外部 exe，不伪造成功。",
  acceptsBytes: true,
  aka: [
    "MP3Stego", "MP3 隐写", "MP3 隐写解码", "mp3stego -X -P", "MP3Stego 解码",
    "MP3 音频隐写", "MP3 最低有效位", "part2_3_length 隐写", "MP3 steganography",
    "mp3 stego decode", "MP3Stego extract", "MP3 隐藏数据", "音频隐写 MP3",
    "MP3Stego 密码", "mp3stego.exe",
  ],
  params: [
    { sensitive: true, key: "password", label: "密码（-P）", type: "password", default: "", placeholder: "MP3Stego 编码时使用的口令" },
    { key: "extract", label: "解密并解压（false=只取加密负载）", type: "bool", default: true },
    { key: "maxPayloadBytes", label: "负载字节上限", type: "number", default: DEFAULT_MP3_PAYLOAD },
  ],
  decode(text, p = {}) {
    const bytes = rawBytesOf(p);
    if (!bytes) {
      return mp3Failure({ code: "MP3STEGO_BAD_INPUT", reason: "请先选择或拖入 MP3 文件（本 op 只接受原始字节，不接受文本粘贴）。" });
    }
    const opts = {
      password: p.password == null ? "" : String(p.password),
      extract: asBool(p.extract, true),
      maxPayloadBytes: clampInt(p.maxPayloadBytes, 1, 64 * 1024 * 1024, DEFAULT_MP3_PAYLOAD),
    };
    let res;
    try {
      res = mp3stegoDecode(bytes, opts);
    } catch (e) {
      return mp3Failure({ code: "MP3STEGO_DECODE_FAILED", reason: e && e.message ? e.message : String(e) });
    }
    if (!res || !res.ok) return mp3Failure(res);
    return mp3Success(res);
  },
});

function thumbReport(thumbs, chosen, opts) {
  const lines = [];
  lines.push(
    `EXIF 缩略图：共找到 ${thumbs.length} 张，返回 ${chosen.length} 张` +
    `（maxCount=${opts.maxCount}，minBytes=${opts.minBytes}）。`,
  );
  chosen.forEach((t, i) => {
    lines.push(
      `#${i + 1} ${t.source} | ${t.mime} | ${t.width || "?"}×${t.height || "?"} | ${humanBytes(t.bytes.length)}（${t.bytes.length} B）`,
    );
  });
  if (thumbs.length > chosen.length) lines.push(`……其余 ${thumbs.length - chosen.length} 张因限额未返回。`);
  lines.push("");
  lines.push("限制：仅解析 JPEG APP0(JFIF)/APP1(EXIF IFD1) 与 PNG eXIf；不做任意尾部 carving。");
  return lines.join("\n");
}

export const IMAGE_THUMB_OP = register({
  id: "imageThumb",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"decode":"extract"},
  tags: ["domain:steganography","purpose:inspection","data:bytes"],
  cat: "stegoFile",
  name: "EXIF 缩略图提取",
  desc:
    "从 JPEG 的 APP0(JFIF) / APP1(EXIF IFD1) 与 PNG eXIf chunk 中提取内嵌缩略图，按原始编码输出可下载文件（JPEG 原样、JFIF 裸 RGB 转 PNG）。无缩略图时明确说明「未发现」，不把主图或尾部数据冒充缩略图；纯字节解析，零 DOM。",
  acceptsBytes: true,
  aka: [
    "EXIF 缩略图", "EXIF 缩略图提取", "内嵌缩略图", "JPEG 缩略图", "IFD1 缩略图",
    "JFIF 缩略图", "PNG eXIf 缩略图", "EXIF thumbnail", "embedded thumbnail",
    "thumbnail extract", "EXIF 预览图", "JPEG APP1 缩略图", "缩略图检测",
    "EXIF 缩略图查看", "EXIF thumbnail recovery",
  ],
  params: [
    { key: "maxCount", label: "最多返回张数", type: "number", default: DEFAULT_THUMB_COUNT },
    { key: "minBytes", label: "最小字节数（过滤过小缩略图）", type: "number", default: 0 },
  ],
  decode(text, p = {}) {
    const bytes = rawBytesOf(p);
    if (!bytes) {
      return { text: "❌ EXIF 缩略图提取：请先选择或拖入 JPEG/PNG 文件（本 op 只接受原始字节，不接受文本粘贴）。" };
    }
    const opts = {
      maxCount: clampInt(p.maxCount, 1, 32, DEFAULT_THUMB_COUNT),
      minBytes: clampInt(p.minBytes, 0, 64 * 1024 * 1024, 0),
    };
    let thumbs;
    try {
      thumbs = extractExifThumbnails(bytes);
    } catch (e) {
      return { text: `❌ EXIF 缩略图提取失败：${e && e.message ? e.message : String(e)}` };
    }
    const all = Array.from(thumbs || []);
    if (!all.length) {
      return {
        text:
          `未发现内嵌缩略图：${(thumbs && thumbs.reason) || "未发现 EXIF/JFIF 内嵌缩略图"}。\n` +
          "说明：仅解析 JPEG APP0(JFIF)/APP1(EXIF IFD1) 与 PNG eXIf；没有缩略图时不会伪造输出。",
      };
    }
    const chosen = all.filter((t) => t.bytes.length >= opts.minBytes).slice(0, opts.maxCount);
    if (!chosen.length) {
      return {
        text:
          `找到 ${all.length} 张缩略图，但均小于 minBytes=${opts.minBytes}，已全部过滤。\n` +
          `各张尺寸：${all.map((t) => t.bytes.length + "B").join("、")}`,
      };
    }
    const base = safeBase(p.rawFileName);
    const files = chosen.map((t, i) => ({
      name: `${base}-thumb-${i + 1}.${thumbExt(t.mime)}`,
      mime: t.mime,
      bytes: t.bytes,
    }));
    return { text: thumbReport(all, chosen, opts), files };
  },
});

// ============================================================
// StegSolve 1.4 无头纯 JS 引擎与模式分派
// ============================================================

const SS_PAGE_MESSAGE =
  "StegSolve 是交互式图像分析页。请在左侧「文件隐写」中打开 StegSolve 并选择图片；本 op 不参与一键解码。";

const SS_MODE_OPTIONS = [
  { value: "page", label: "交互页面（StegSolve 独立工作台）" },
  { value: "inspect", label: "格式/结构检查（无头纯 JS）" },
  { value: "transform", label: "通道/位平面变换（无头 PNG 输出）" },
  { value: "extract", label: "位平面数据提取（无头）" },
];

const SS_EXTRACT_CHANNELS = [
  { value: "rgb", label: "RGB 三通道" },
  { value: "r", label: "R 红" },
  { value: "g", label: "G 绿" },
  { value: "b", label: "B 蓝" },
  { value: "a", label: "A 透明" },
  { value: "rgba", label: "RGBA 四通道" },
  { value: "bgr", label: "BGR 三通道" },
  { value: "bgra", label: "BGRA 四通道" },
];

const SS_EXTRACT_BITS = ["0", "1", "2", "3", "4", "5", "6", "7"].map((v) => ({
  value: v,
  label: `Bit ${v}${v === "0" ? " (LSB)" : v === "7" ? " (MSB)" : ""}`,
}));

const SS_BIT_ORDERS = [
  { value: "lsb", label: "LSB 优先 (0→7)" },
  { value: "msb", label: "MSB 优先 (7→0)" },
];

const SS_SCAN_ORDERS = [
  { value: "row", label: "行优先 (Row)" },
  { value: "column", label: "列优先 (Column)" },
];

const SS_PLANE_ORDERS = ["RGB", "RBG", "GRB", "GBR", "BRG", "BGR"].map((v) => ({ value: v, label: v }));

function findTransformIndex(predicate) {
  return STEGSOLVE_TRANSFORMS.findIndex(predicate);
}

const SS_PLANE_SPECS = (() => {
  const specs = [];
  for (const [ch, label] of [["r", "Red"], ["g", "Green"], ["b", "Blue"], ["a", "Alpha"]]) {
    const prefix = ch === "r" ? "red" : ch === "g" ? "green" : ch === "b" ? "blue" : "alpha";
    for (let bit = 0; bit <= 7; bit++) {
      const idx = findTransformIndex((t) => t.kind === "bit" && t.channel === ch && t.bit === bit);
      specs.push({ value: `${prefix}_${bit}`, label: `${label} 位平面 ${bit}`, index: idx });
    }
  }
  specs.push(
    { value: "full_red", label: "完整 Red 通道", index: findTransformIndex((t) => t.kind === "mask" && t.channel === "r") },
    { value: "full_green", label: "完整 Green 通道", index: findTransformIndex((t) => t.kind === "mask" && t.channel === "g") },
    { value: "full_blue", label: "完整 Blue 通道", index: findTransformIndex((t) => t.kind === "mask" && t.channel === "b") },
    { value: "full_alpha", label: "完整 Alpha 通道", index: findTransformIndex((t) => t.kind === "mask" && t.channel === "a") },
    { value: "invert", label: "颜色反转 (RGB XOR 0xFF)", index: 1 },
    { value: "xor", label: "RGB Bit0 异或平面 (R⊕G⊕B)", index: -1 },
    { value: "gray_bits", label: "灰度位 (R=G=B)", index: findTransformIndex((t) => t.kind === "graybits") },
    { value: "source", label: "原图 (RGBA PNG 重编码)", index: 0 },
  );
  return specs;
})();

const SS_PLANE_BY_ID = Object.fromEntries(SS_PLANE_SPECS.map((s) => [s.value, s]));

function ssU16le(b, o) {
  return b[o] | (b[o + 1] << 8);
}

function ssU16be(b, o) {
  return (b[o] << 8) | b[o + 1];
}

function ssU24le(b, o) {
  return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
}

function ssU32le(b, o) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

function ssU32be(b, o) {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function ssI32le(b, o) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) | 0;
}

function ssAscii(bytes, start, end) {
  let out = "";
  const hi = Math.min(end, bytes.length);
  for (let i = start; i < hi; i++) {
    const c = bytes[i];
    out += c >= 0x20 && c <= 0x7e ? String.fromCharCode(c) : ".";
  }
  return out;
}

function decodeBase64Strict(raw) {
  const clean = String(raw || "").replace(/\s+/g, "");
  if (!clean || clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
  try {
    if (typeof atob === "function") {
      const bin = atob(clean);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    if (typeof Buffer !== "undefined") {
      const buf = Buffer.from(clean, "base64");
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
  } catch {
    return null;
  }
  return null;
}

function decodeHexStrict(raw) {
  const clean = String(raw || "").replace(/\s+/g, "");
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function ssErrorResult(code, message, extraJson = {}) {
  return {
    status: "error",
    error: { code, message },
    text: `❌ StegSolve（${code}）：${message}`,
    json: { ok: false, code, ...extraJson },
  };
}

function resolveStegSolveBytes(text, p) {
  if (p && typeof p === "object" && ("rawBytes" in p || "bytes" in p)) {
    const raw = p.rawBytes !== undefined ? p.rawBytes : p.bytes;
    if (raw != null) {
      const bytes = toBytes(raw);
      if (!bytes || !bytes.length) {
        return { ok: false, code: "STEGSOLVE_EMPTY_INPUT", message: "输入图像为空（0 字节）。" };
      }
      return { ok: true, bytes };
    }
  }
  const s = String(text == null ? "" : text).trim();
  if (!s) {
    return {
      ok: false,
      code: "STEGSOLVE_MISSING_INPUT",
      message: "缺少图像输入：请拖入或选择 PNG/APNG/GIF/BMP/JPEG/WebP 文件，或传入 dataURL/hex/base64。",
    };
  }
  if (s.slice(0, 5).toLowerCase() === "data:") {
    const comma = s.indexOf(",");
    if (comma < 0) {
      return { ok: false, code: "STEGSOLVE_INVALID_INPUT", message: "dataURL 缺少逗号分隔符。" };
    }
    const decoded = decodeBase64Strict(s.slice(comma + 1));
    if (!decoded || !decoded.length) {
      return { ok: false, code: "STEGSOLVE_INVALID_INPUT", message: "dataURL Base64 内容无效或为空。" };
    }
    return { ok: true, bytes: decoded };
  }
  if (/^[0-9a-fA-F\s]+$/.test(s)) {
    const decoded = decodeHexStrict(s);
    if (!decoded || !decoded.length) {
      return { ok: false, code: "STEGSOLVE_INVALID_INPUT", message: "十六进制输入长度须为偶数且非空。" };
    }
    return { ok: true, bytes: decoded };
  }
  const b64 = decodeBase64Strict(s);
  if (b64 && b64.length) return { ok: true, bytes: b64 };
  return {
    ok: false,
    code: "STEGSOLVE_INVALID_INPUT",
    message: "无法将输入文本解析为图像字节（请拖入图像文件，或提供有效的 dataURL / hex / base64）。",
  };
}

function inspectPngStructure(b) {
  let pos = 8;
  let width = null;
  let height = null;
  let bitDepth = null;
  let colorType = null;
  let interlace = null;
  let chunkCount = 0;
  let hasIend = false;
  let iendEnd = b.length;
  let truncatedChunk = false;
  let apngFrames = null;
  let apngPlays = null;
  let paletteEntries = null;
  const chunkTypes = {};
  const textKeywords = [];

  while (pos + 12 <= b.length) {
    const len = ssU32be(b, pos);
    const type = ssAscii(b, pos + 4, pos + 8);
    if (pos + 12 + len > b.length) {
      truncatedChunk = true;
      break;
    }
    chunkCount++;
    chunkTypes[type] = (chunkTypes[type] || 0) + 1;
    const dataOff = pos + 8;
    if (type === "IHDR" && len >= 13) {
      width = ssU32be(b, dataOff);
      height = ssU32be(b, dataOff + 4);
      bitDepth = b[dataOff + 8];
      colorType = b[dataOff + 9];
      interlace = b[dataOff + 12];
    } else if (type === "acTL" && len >= 8) {
      apngFrames = ssU32be(b, dataOff);
      apngPlays = ssU32be(b, dataOff + 4);
    } else if (type === "PLTE") {
      paletteEntries = Math.floor(len / 3);
    } else if ((type === "tEXt" || type === "zTXt" || type === "iTXt") && len > 0) {
      let end = dataOff;
      while (end < dataOff + len && end - dataOff < 80 && b[end] !== 0) end++;
      const kw = ssAscii(b, dataOff, end);
      if (kw && !textKeywords.includes(kw)) textKeywords.push(kw);
    }
    pos += 12 + len;
    if (type === "IEND") {
      hasIend = true;
      iendEnd = pos;
      break;
    }
  }

  if (!width || !height) {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: "PNG 缺少有效 IHDR 宽高。" } };
  }
  const trailingBytes = hasIend ? Math.max(0, b.length - iendEnd) : 0;
  return {
    width,
    height,
    trailingBytes,
    details: {
      bitDepth,
      colorType,
      interlace,
      chunkCount,
      chunkTypes,
      hasIend,
      truncatedChunk,
      apngFrames,
      apngPlays,
      paletteEntries,
      textKeywords,
    },
  };
}

function inspectGifStructure(b) {
  if (b.length < 13) {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: "GIF 头部不足 13 字节。" } };
  }
  const version = ssAscii(b, 0, 6);
  const width = ssU16le(b, 6);
  const height = ssU16le(b, 8);
  if (!width || !height) {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: "GIF 尺寸非法（宽或高为 0）。" } };
  }
  const packed = b[10];
  const hasGct = !!(packed & 0x80);
  const gctColors = hasGct ? (1 << ((packed & 7) + 1)) : 0;
  let pos = 13 + (hasGct ? gctColors * 3 : 0);
  let frameCount = 0;
  let commentCount = 0;
  let hasTrailer = false;
  let truncated = false;

  const skipSubBlocks = () => {
    while (pos < b.length) {
      const sz = b[pos++];
      if (sz === 0) return true;
      if (pos + sz > b.length) {
        truncated = true;
        pos = b.length;
        return false;
      }
      pos += sz;
    }
    truncated = true;
    return false;
  };

  while (pos < b.length) {
    const intro = b[pos++];
    if (intro === 0x3b) {
      hasTrailer = true;
      break;
    }
    if (intro === 0x21) {
      if (pos >= b.length) { truncated = true; break; }
      const label = b[pos++];
      if (label === 0xfe) commentCount++;
      if (!skipSubBlocks()) break;
    } else if (intro === 0x2c) {
      if (pos + 9 > b.length) { truncated = true; break; }
      const lp = b[pos + 8];
      pos += 9;
      if (lp & 0x80) {
        const lctBytes = (1 << ((lp & 7) + 1)) * 3;
        if (pos + lctBytes > b.length) { truncated = true; break; }
        pos += lctBytes;
      }
      if (pos >= b.length) { truncated = true; break; }
      pos++; // LZW minCodeSize
      frameCount++;
      if (!skipSubBlocks()) break;
    } else {
      truncated = true;
      break;
    }
  }

  return {
    width,
    height,
    trailingBytes: hasTrailer ? Math.max(0, b.length - pos) : 0,
    details: {
      version,
      hasGct,
      gctColors,
      frameCount,
      commentCount,
      hasTrailer,
      truncated,
    },
  };
}

function inspectBmpStructure(b) {
  if (b.length < 26) {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: "BMP 头部不足 26 字节。" } };
  }
  const declaredFileSize = ssU32le(b, 2);
  const dataOffset = ssU32le(b, 10);
  const dibSize = ssU32le(b, 14);
  let width = 0;
  let height = 0;
  let bpp = 0;
  let compression = 0;
  let topDown = false;
  if (dibSize === 12) {
    width = ssU16le(b, 18);
    height = ssU16le(b, 20);
    bpp = ssU16le(b, 24);
  } else if (dibSize >= 40 && b.length >= 54) {
    width = ssI32le(b, 18);
    const rawH = ssI32le(b, 22);
    topDown = rawH < 0;
    height = Math.abs(rawH);
    bpp = ssU16le(b, 28);
    compression = ssU32le(b, 30);
  } else {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: `BMP DIB 头大小 ${dibSize} 无效或截断。` } };
  }
  if (width <= 0 || height <= 0) {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: "BMP 宽高非法。" } };
  }
  const stride = ((width * bpp + 31) >> 5) * 4;
  const expectedPixelEnd = dataOffset + stride * height;
  const trailingBytes = compression === 0 || compression === 3 ? Math.max(0, b.length - expectedPixelEnd) : 0;
  return {
    width,
    height,
    trailingBytes,
    details: {
      dibSize,
      bpp,
      compression,
      topDown,
      dataOffset,
      declaredFileSize,
      expectedPixelEnd,
    },
  };
}

function inspectJpegStructure(b) {
  let pos = 2;
  let width = null;
  let height = null;
  let sofMarker = null;
  let precision = null;
  let components = null;
  let hasEoi = false;
  let eoiEnd = b.length;
  let segmentCount = 0;
  const segments = [];
  let inEntropy = false;

  while (pos < b.length) {
    if (inEntropy) {
      while (pos < b.length && b[pos] !== 0xff) pos++;
      if (pos >= b.length) break;
    }
    if (b[pos] !== 0xff) break;
    while (pos < b.length && b[pos] === 0xff) pos++;
    if (pos >= b.length) break;
    const marker = b[pos++];
    if (inEntropy && (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7))) continue;
    inEntropy = false;
    if (marker === 0xd9) {
      hasEoi = true;
      eoiEnd = pos;
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > b.length) break;
    const len = ssU16be(b, pos);
    if (len < 2 || pos + len > b.length) break;
    segmentCount++;
    const label = marker === 0xfe ? "COM" : marker >= 0xe0 && marker <= 0xef ? `APP${marker - 0xe0}` : `M_${marker.toString(16).toUpperCase()}`;
    if (segments.length < 24) segments.push(`${label}(${len})`);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && len >= 8) {
      sofMarker = label;
      precision = b[pos + 2];
      height = ssU16be(b, pos + 3);
      width = ssU16be(b, pos + 5);
      components = b[pos + 7];
    }
    pos += len;
    if (marker === 0xda) inEntropy = true;
  }

  return {
    width,
    height,
    trailingBytes: hasEoi ? Math.max(0, b.length - eoiEnd) : 0,
    details: {
      sofMarker,
      precision,
      components,
      segmentCount,
      segments,
      hasEoi,
      headlessPixelDecode: false,
    },
  };
}

function inspectWebpStructure(b) {
  if (b.length < 12) {
    return { error: { code: "STEGSOLVE_INVALID_HEADER", message: "WebP 头部不足 12 字节。" } };
  }
  const riffSize = ssU32le(b, 4);
  const riffEnd = Math.min(b.length, 8 + riffSize);
  let pos = 12;
  let width = null;
  let height = null;
  const chunks = [];
  while (pos + 8 <= riffEnd) {
    const tag = ssAscii(b, pos, pos + 4);
    const sz = ssU32le(b, pos + 4);
    const dataOff = pos + 8;
    if (dataOff + sz > b.length) break;
    chunks.push(tag.trim() || tag);
    if (tag === "VP8X" && sz >= 10 && width == null) {
      width = 1 + ssU24le(b, dataOff + 4);
      height = 1 + ssU24le(b, dataOff + 7);
    } else if (tag === "VP8L" && sz >= 5 && b[dataOff] === 0x2f && width == null) {
      const bits = ssU32le(b, dataOff + 1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >>> 14) & 0x3fff) + 1;
    } else if (tag === "VP8 " && sz >= 10 && b[dataOff + 3] === 0x9d && b[dataOff + 4] === 0x01 && b[dataOff + 5] === 0x2a && width == null) {
      width = ssU16le(b, dataOff + 6) & 0x3fff;
      height = ssU16le(b, dataOff + 8) & 0x3fff;
    }
    pos = dataOff + sz + (sz & 1);
  }
  return {
    width,
    height,
    trailingBytes: Math.max(0, b.length - (8 + riffSize)),
    details: {
      riffSize,
      chunks,
      headlessPixelDecode: false,
    },
  };
}

function inspectStegSolveImage(bytes) {
  const format = detectImageFormat(bytes);
  if (format === "unknown") {
    return ssErrorResult(
      "STEGSOLVE_UNKNOWN_FORMAT",
      `未识别的图像格式（仅支持 PNG/APNG/GIF/BMP/JPEG/WebP；前 16 字节 hex：${hexPreview(bytes, 16)}）。`,
      { mode: "inspect", format: "unknown", bytes: bytes.length },
    );
  }
  let parsed;
  if (format === "png" || format === "apng") parsed = inspectPngStructure(bytes);
  else if (format === "gif") parsed = inspectGifStructure(bytes);
  else if (format === "bmp") parsed = inspectBmpStructure(bytes);
  else if (format === "jpeg") parsed = inspectJpegStructure(bytes);
  else parsed = inspectWebpStructure(bytes);

  if (parsed.error) {
    return ssErrorResult(parsed.error.code, parsed.error.message, { mode: "inspect", format, bytes: bytes.length });
  }

  const magicHits = findMagicOffsets(bytes, 32).filter((h) => h.offset > 0);
  const mime = mimeForFormat(format);
  const lines = [
    `StegSolve 格式检查：${format.toUpperCase()}（${mime}）· ${bytes.length} B`,
    `尺寸：${parsed.width ?? "?"} × ${parsed.height ?? "?"}`,
    `尾部附加字节：${parsed.trailingBytes} B`,
  ];
  if (format === "png" || format === "apng") {
    const d = parsed.details;
    lines.push(`PNG 参数：bitDepth=${d.bitDepth}，colorType=${d.colorType}，interlace=${d.interlace}，chunk 数=${d.chunkCount}${d.hasIend ? "" : "（缺少 IEND）"}${d.truncatedChunk ? "（存在截断块）" : ""}`);
    if (d.apngFrames != null) lines.push(`APNG：frames=${d.apngFrames}，plays=${d.apngPlays}`);
    if (d.textKeywords.length) lines.push(`文本块关键字：${d.textKeywords.join(", ")}`);
  } else if (format === "gif") {
    const d = parsed.details;
    lines.push(`GIF 参数：${d.version}，帧数=${d.frameCount}，GCT=${d.hasGct ? d.gctColors + "色" : "无"}，注释块=${d.commentCount}${d.hasTrailer ? "" : "（缺少 0x3B 结束符）"}`);
  } else if (format === "bmp") {
    const d = parsed.details;
    lines.push(`BMP 参数：DIB=${d.dibSize} B，bpp=${d.bpp}，compression=${d.compression}，dataOffset=${d.dataOffset}`);
  } else if (format === "jpeg") {
    const d = parsed.details;
    lines.push(`JPEG 参数：${d.sofMarker || "未知 SOF"}，段数=${d.segmentCount}${d.hasEoi ? "" : "（缺少 EOI）"}（无头像素解码需浏览器 Canvas，仅作结构检查）`);
  } else if (format === "webp") {
    const d = parsed.details;
    lines.push(`WebP 参数：chunks=[${d.chunks.join(", ")}]（无头像素解码需浏览器 Canvas，仅作结构检查）`);
  }
  if (magicHits.length) {
    lines.push(`内嵌魔数命中（${magicHits.length}）：` + magicHits.slice(0, 8).map((h) => `${h.format}@0x${h.offset.toString(16)}`).join("、"));
  } else {
    lines.push("内嵌魔数命中：无（offset > 0 未发现常见容器/文件头）");
  }

  return {
    status: "ok",
    text: lines.join("\n"),
    json: {
      mode: "inspect",
      format,
      mime,
      bytes: bytes.length,
      width: parsed.width,
      height: parsed.height,
      trailingBytes: parsed.trailingBytes,
      details: parsed.details,
      embeddedMagicHits: magicHits.map((h) => ({
        offset: h.offset,
        format: h.format,
        ext: h.ext,
        magicHex: h.magicHex,
      })),
    },
  };
}

function decodeHeadlessPixels(bytes, p) {
  const format = detectImageFormat(bytes);
  if (format === "unknown") {
    return {
      ok: false,
      code: "STEGSOLVE_UNKNOWN_FORMAT",
      message: `未识别的图像格式（仅支持 PNG/APNG/GIF/BMP；前 16 字节 hex：${hexPreview(bytes, 16)}）。`,
    };
  }
  if (format === "jpeg" || format === "webp") {
    return {
      ok: false,
      code: "STEGSOLVE_BROWSER_DECODE_REQUIRED",
      message: `${format.toUpperCase()} 无头像素解码需浏览器 Canvas/ImageDecoder；纯 JS 无头模式仅支持 PNG/APNG/GIF/BMP（格式检查可用 mode="inspect"）。`,
    };
  }
  try {
    if (format === "bmp") {
      const bmp = decodeBMP(bytes);
      return { ok: true, format: "bmp", image: { width: bmp.width, height: bmp.height, data: bmp.data } };
    }
    const decoded = decodeImageFrames(bytes, { maxFrames: 1, params: p });
    return { ok: true, format: decoded.format, image: decoded.frames[0] };
  } catch (e) {
    return {
      ok: false,
      code: "STEGSOLVE_DECODE_FAILED",
      message: e && e.message ? e.message : String(e),
    };
  }
}

function applyRgbBit0Xor(image) {
  const w = image.width;
  const h = image.height;
  const src = image.data;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const c = ((src[o] ^ src[o + 1] ^ src[o + 2]) & 1) ? 255 : 0;
    out[o] = c;
    out[o + 1] = c;
    out[o + 2] = c;
    out[o + 3] = 255;
  }
  return { width: w, height: h, data: out };
}

function runStegSolveTransform(bytes, p) {
  const plane = p.plane === undefined ? "red_0" : String(p.plane);
  const spec = Object.prototype.hasOwnProperty.call(SS_PLANE_BY_ID, plane) ? SS_PLANE_BY_ID[plane] : null;
  if (!spec) {
    return ssErrorResult("STEGSOLVE_INVALID_PARAM", `不支持的变换平面 plane="${plane}"。`, { mode: "transform", plane });
  }
  const dec = decodeHeadlessPixels(bytes, p);
  if (!dec.ok) {
    return ssErrorResult(dec.code, dec.message, { mode: "transform", plane });
  }
  const outImage = plane === "xor"
    ? applyRgbBit0Xor(dec.image)
    : applyStegSolveTransform(dec.image, spec.index);
  const pngBytes = imageToPNG(outImage);
  const base = safeBase(p.rawFileName);
  const fileName = `${base}-${plane}.png`;
  return {
    status: "ok",
    text:
      `StegSolve 位平面/通道变换：${spec.label}（plane=${plane}）\n` +
      `源格式：${dec.format.toUpperCase()} · ${outImage.width}×${outImage.height}\n` +
      `输出 PNG：${fileName}（${pngBytes.length} B）`,
    files: [{ name: fileName, mime: "image/png", bytes: pngBytes }],
    json: {
      mode: "transform",
      plane,
      label: spec.label,
      format: dec.format,
      width: outImage.width,
      height: outImage.height,
      outputBytes: pngBytes.length,
    },
  };
}

function runStegSolveExtract(bytes, p) {
  const extractChannel = p.extractChannel === undefined ? "rgb" : String(p.extractChannel);
  if (!SS_EXTRACT_CHANNELS.some((c) => c.value === extractChannel)) {
    return ssErrorResult("STEGSOLVE_INVALID_PARAM", `不支持的提取通道 extractChannel="${extractChannel}"。`, { mode: "extract" });
  }
  const extractBitStr = p.extractBit === undefined ? "0" : String(p.extractBit);
  if (!/^[0-7]$/.test(extractBitStr)) {
    return ssErrorResult("STEGSOLVE_INVALID_PARAM", `不支持的提取位 extractBit="${extractBitStr}"（须为 0..7）。`, { mode: "extract" });
  }
  const extractBit = Number(extractBitStr);
  const bitOrder = p.bitOrder === undefined ? "lsb" : String(p.bitOrder);
  if (bitOrder !== "lsb" && bitOrder !== "msb") {
    return ssErrorResult("STEGSOLVE_INVALID_PARAM", `不支持的位序 bitOrder="${bitOrder}"。`, { mode: "extract" });
  }
  const scanOrder = p.scanOrder === undefined ? "row" : String(p.scanOrder);
  if (scanOrder !== "row" && scanOrder !== "column") {
    return ssErrorResult("STEGSOLVE_INVALID_PARAM", `不支持的遍历顺序 scanOrder="${scanOrder}"。`, { mode: "extract" });
  }
  const planeOrder = p.planeOrder === undefined ? "RGB" : String(p.planeOrder);
  if (!/^(RGB|RBG|GRB|GBR|BRG|BGR)$/.test(planeOrder)) {
    return ssErrorResult("STEGSOLVE_INVALID_PARAM", `不支持的通道顺序 planeOrder="${planeOrder}"。`, { mode: "extract" });
  }

  const dec = decodeHeadlessPixels(bytes, p);
  if (!dec.ok) {
    return ssErrorResult(dec.code, dec.message, { mode: "extract" });
  }
  const bits = { a: [], r: [], g: [], b: [] };
  for (const ch of extractChannel) {
    if (Object.prototype.hasOwnProperty.call(bits, ch)) bits[ch].push(extractBit);
  }
  const extracted = extractStegSolveData(dec.image, {
    bits,
    order: bitOrder,
    scan: scanOrder,
    planeOrder,
    previewLimit: 2048,
    includeHex: true,
  });
  const magicHits = findMagicOffsets(extracted.bytes, 32);
  const base = safeBase(p.rawFileName);
  const fileName = `${base}-extract.bin`;
  const lines = [
    `StegSolve 数据提取：${dec.format.toUpperCase()} · ${dec.image.width}×${dec.image.height}`,
    `配置：channel=${extractChannel}，bit=${extractBit}，bitOrder=${bitOrder}，scan=${scanOrder}，planeOrder=${planeOrder}`,
    `提取：${extracted.bytes.length} B（${extracted.totalBits} bits，每像素 ${extracted.selectedBits} bits）`,
    `前 64 字节 hex：${hexPreview(extracted.bytes, 64)}`,
  ];
  if (magicHits.length) {
    lines.push(
      `魔数命中（${magicHits.length}）：` +
      magicHits.slice(0, 8).map((h) => `${h.format}@0x${h.offset.toString(16)}`).join("、"),
    );
  } else {
    lines.push("魔数命中：无");
  }
  if (extracted.preview) {
    lines.push("", "预览（前段）：", extracted.preview.split("\n").slice(0, 8).join("\n"));
  }
  return {
    status: "ok",
    text: lines.join("\n"),
    files: [{ name: fileName, mime: "application/octet-stream", bytes: extracted.bytes }],
    json: {
      mode: "extract",
      format: dec.format,
      width: dec.image.width,
      height: dec.image.height,
      extractChannel,
      extractBit,
      bitOrder,
      scanOrder,
      planeOrder,
      selectedBits: extracted.selectedBits,
      totalBits: extracted.totalBits,
      extractedBytes: extracted.bytes.length,
      magicHits: magicHits.map((h) => ({
        offset: h.offset,
        format: h.format,
        ext: h.ext,
        magicHex: h.magicHex,
      })),
    },
  };
}

function stegSolveRun(text, p = {}) {
  const mode = p && Object.prototype.hasOwnProperty.call(p, "mode") && p.mode !== undefined
    ? String(p.mode)
    : "page";
  if (mode === "page") return SS_PAGE_MESSAGE;
  if (mode !== "inspect" && mode !== "transform" && mode !== "extract") {
    return ssErrorResult("STEGSOLVE_INVALID_MODE", `不支持的运行模式 mode="${mode}"。`);
  }
  const input = resolveStegSolveBytes(text, p);
  if (!input.ok) {
    return ssErrorResult(input.code, input.message, { mode });
  }
  if (mode === "inspect") return inspectStegSolveImage(input.bytes);
  if (mode === "transform") return runStegSolveTransform(input.bytes, p);
  return runStegSolveExtract(input.bytes, p);
}

// StegSolve 1.4 独立 op：默认 mode="page" 仍由 ui/stegSolvePage.js 承载交互页面；
// 无头纯 JS 模式（inspect / transform / extract）支持 Node/Worker/CLI/节点执行，不参与一键解码。
export const STEGSOLVE_OP = register({
  id: "stegSolve",
  metadataVersion: 1,
  actionDefault: "unreviewed",
  tags: ["domain:steganography", "domain:image", "purpose:inspection", "data:image"],
  actionModes: [
    { when: { mode: "inspect" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "transform" }, actionKind: "transform", verbs: { run: "convert" } },
    { when: { mode: "extract" }, actionKind: "analyze", verbs: { run: "extract" } },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", optional: true, labelKey: "ui.output.summary" },
      { key: "status", source: "status", format: "text", labelKey: "ui.output.status" },
    ],
  },
  cat: "stegoFile",
  name: "StegSolve 图像分析",
  desc: "StegSolve 1.4：默认 page 模式在左侧「文件隐写」打开交互页面（42 变换、Data Extract、立体图、帧浏览、图像合并）；无头纯 JS 模式支持格式检查（inspect）、PNG/BMP 通道位平面变换（transform）与位流提取（extract）。",
  acceptsBytes: true,
  noAuto: true,
  params: [
    { key: "mode", label: "运行模式", type: "select", default: "page", options: SS_MODE_OPTIONS },
    {
      key: "plane",
      label: "变换平面（transform 模式）",
      type: "select",
      default: "red_0",
      visibleWhen: { mode: "transform" },
      options: SS_PLANE_SPECS.map(({ value, label }) => ({ value, label })),
    },
    {
      key: "extractChannel",
      label: "提取通道（extract 模式）",
      type: "select",
      default: "rgb",
      visibleWhen: { mode: "extract" },
      options: SS_EXTRACT_CHANNELS,
    },
    {
      key: "extractBit",
      label: "提取位（extract 模式）",
      type: "select",
      default: "0",
      visibleWhen: { mode: "extract" },
      options: SS_EXTRACT_BITS,
    },
    {
      key: "bitOrder",
      label: "位序（extract 模式）",
      type: "select",
      default: "lsb",
      visibleWhen: { mode: "extract" },
      options: SS_BIT_ORDERS,
    },
    {
      key: "scanOrder",
      label: "遍历顺序（extract 模式）",
      type: "select",
      default: "row",
      visibleWhen: { mode: "extract" },
      options: SS_SCAN_ORDERS,
    },
    {
      key: "planeOrder",
      label: "通道顺序（extract 模式）",
      type: "select",
      default: "RGB",
      visibleWhen: { mode: "extract" },
      options: SS_PLANE_ORDERS,
    },
  ],
  run: stegSolveRun,
});

export default {
  LSB_DEEP_OP,
  RASTER_STEGO_OP,
  MP3_STEGO_OP,
  IMAGE_THUMB_OP,
  STEGSOLVE_OP,
};
