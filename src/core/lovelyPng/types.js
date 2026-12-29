/**
 * Core PNG / APNG type definitions, chunk metadata catalog, IHDR helpers,
 * preview option defaults, and RGBA pixel buffer helpers.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

export const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function isValidPngSignature(bytes) {
  if (!bytes || bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

export class LovelyPngError extends Error {
  constructor(code, message, details = null) {
    super(message);
    this.name = "LovelyPngError";
    this.code = code;
    if (details !== null) this.details = details;
  }
}

export const CHUNK_CATEGORY = Object.freeze({
  critical: "critical",
  color: "color",
  transparency: "transparency",
  metadata: "metadata",
  animation: "animation",
  physical: "physical",
  private: "private",
  unknown: "unknown",
});

export const CHUNK_CATEGORY_INFO = Object.freeze({
  critical: Object.freeze({ id: "critical", labelZh: "核心必要块", labelEn: "Critical" }),
  color: Object.freeze({ id: "color", labelZh: "色彩与伽马", labelEn: "Color" }),
  transparency: Object.freeze({ id: "transparency", labelZh: "透明与背景", labelEn: "Transparency" }),
  metadata: Object.freeze({ id: "metadata", labelZh: "文本与元数据", labelEn: "Metadata" }),
  animation: Object.freeze({ id: "animation", labelZh: "APNG 动画", labelEn: "Animation" }),
  physical: Object.freeze({ id: "physical", labelZh: "物理与时间", labelEn: "Physical" }),
  private: Object.freeze({ id: "private", labelZh: "私有扩展块", labelEn: "Private" }),
  unknown: Object.freeze({ id: "unknown", labelZh: "未知数据块", labelEn: "Unknown" }),
});

/**
 * Converts a 4-char ASCII string or 4-byte typed array into a fresh 4-byte Uint8Array.
 */
export function chunkTypeToBytes(typeOrBytes) {
  if (typeOrBytes instanceof Uint8Array) {
    if (typeOrBytes.length !== 4) {
      throw new LovelyPngError("INVALID_CHUNK_TYPE", `Chunk type must be 4 bytes, got ${typeOrBytes.length}`);
    }
    return new Uint8Array(typeOrBytes);
  }
  if (ArrayBuffer.isView(typeOrBytes)) {
    const view = new Uint8Array(typeOrBytes.buffer, typeOrBytes.byteOffset, typeOrBytes.byteLength);
    if (view.length !== 4) {
      throw new LovelyPngError("INVALID_CHUNK_TYPE", `Chunk type must be 4 bytes, got ${view.length}`);
    }
    return new Uint8Array(view);
  }
  if (typeof typeOrBytes === "string") {
    if (typeOrBytes.length !== 4) {
      throw new LovelyPngError("INVALID_CHUNK_TYPE", `Chunk type string must be 4 chars, got "${typeOrBytes}"`);
    }
    const out = new Uint8Array(4);
    for (let i = 0; i < 4; i++) out[i] = typeOrBytes.charCodeAt(i) & 0xff;
    return out;
  }
  if (Array.isArray(typeOrBytes) && typeOrBytes.length === 4) {
    return Uint8Array.from(typeOrBytes);
  }
  if (typeOrBytes && typeof typeOrBytes === "object" && typeOrBytes.bytes instanceof Uint8Array) {
    return new Uint8Array(typeOrBytes.bytes);
  }
  throw new LovelyPngError("INVALID_CHUNK_TYPE", "Invalid chunk type input");
}

function isAsciiGraphic(b) {
  return b >= 0x21 && b <= 0x7e;
}

function isAsciiAlpha(b) {
  return (b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a);
}

/**
 * Returns the 4-char printable ASCII string or `"????"` for non-printable bytes.
 */
export function bytesToChunkType(bytes4) {
  if (!bytes4 || bytes4.length !== 4) return "????";
  for (let i = 0; i < 4; i++) {
    if (!isAsciiGraphic(bytes4[i])) return "????";
  }
  return String.fromCharCode(bytes4[0], bytes4[1], bytes4[2], bytes4[3]);
}

/**
 * Lossy display string: printable 4-char ASCII or uppercase hex `"XX XX XX XX"`.
 */
export function formatChunkTypeDisplay(typeOrBytes) {
  const b = chunkTypeToBytes(typeOrBytes);
  if (isAsciiGraphic(b[0]) && isAsciiGraphic(b[1]) && isAsciiGraphic(b[2]) && isAsciiGraphic(b[3])) {
    return String.fromCharCode(b[0], b[1], b[2], b[3]);
  }
  const hex = (v) => v.toString(16).toUpperCase().padStart(2, "0");
  return `${hex(b[0])} ${hex(b[1])} ${hex(b[2])} ${hex(b[3])}`;
}

/**
 * True if all 4 bytes are ASCII letters (A-Z / a-z), as required by the PNG spec.
 */
export function isValidChunkName(typeOrBytes) {
  const b = chunkTypeToBytes(typeOrBytes);
  return isAsciiAlpha(b[0]) && isAsciiAlpha(b[1]) && isAsciiAlpha(b[2]) && isAsciiAlpha(b[3]);
}

function makeChunkMeta(type, category, plainNameZh, plainNameEn, plainDescZh, plainDescEn) {
  const bytes = chunkTypeToBytes(type);
  return Object.freeze({
    type,
    bytes,
    display: type,
    isValidAsciiName: isValidChunkName(bytes),
    isCritical: (bytes[0] & 0x20) === 0,
    isPublic: (bytes[1] & 0x20) === 0,
    isReservedValid: (bytes[2] & 0x20) === 0,
    isSafeToCopy: (bytes[3] & 0x20) !== 0,
    category,
    plainNameZh,
    plainNameEn,
    plainDescZh,
    plainDescEn,
  });
}

/**
 * Complete catalog of 33 PNG (ISO/IEC 15948 / 3rd Ed.), APNG, and Apple/third-party chunks.
 */
export const CHUNK_TYPES = Object.freeze({
  IHDR: makeChunkMeta(
    "IHDR",
    CHUNK_CATEGORY.critical,
    "图像基础信息",
    "Image Header",
    "记录图片宽高、色深、色彩模式和交错方式，必须是 PNG 的第一个块。",
    "Stores width, height, bit depth, color type, and interlacing. Must be the very first chunk."
  ),
  PLTE: makeChunkMeta(
    "PLTE",
    CHUNK_CATEGORY.critical,
    "调色板",
    "Color Palette",
    "为索引色图片提供最多 256 种 RGB 颜色表，每个像素只需保存编号。",
    "Defines up to 256 RGB palette colors for indexed images, letting each pixel store a small index."
  ),
  IDAT: makeChunkMeta(
    "IDAT",
    CHUNK_CATEGORY.critical,
    "压缩像素数据",
    "Compressed Pixels",
    "经过行滤波与 zlib 压缩后的真实图像像素流，可拆分到多个连续 IDAT 块中。",
    "Contains scanline-filtered, zlib-compressed pixel data; may span multiple consecutive IDAT chunks."
  ),
  IEND: makeChunkMeta(
    "IEND",
    CHUNK_CATEGORY.critical,
    "文件结束标记",
    "End of Image",
    "标记 PNG 数据流正式结束，固定为 0 字节数据；它后面的任何内容都属于隐藏尾部数据。",
    "Marks the official end of the PNG stream (0 bytes). Anything after IEND is hidden trailing data."
  ),
  tRNS: makeChunkMeta(
    "tRNS",
    CHUNK_CATEGORY.transparency,
    "透明通道映射",
    "Transparency Table",
    "为索引色、灰度或 RGB 图片指定透明色或每个调色板项的透明度。",
    "Provides simple transparency for indexed, grayscale, or RGB images without a full alpha channel."
  ),
  gAMA: makeChunkMeta(
    "gAMA",
    CHUNK_CATEGORY.color,
    "伽马亮度曲线",
    "Gamma Curve",
    "告诉显示器如何校正画面明暗曲线（常见值 1/2.2 ≈ 0.45455）。",
    "Specifies image gamma brightness encoding (typically 1/2.2 ≈ 0.45455)."
  ),
  cHRM: makeChunkMeta(
    "cHRM",
    CHUNK_CATEGORY.color,
    "原色色度坐标",
    "Primary Chromaticities",
    "定义红绿蓝三原色与白点的 CIE xy 坐标，配合 gAMA 还原精准色彩。",
    "Specifies CIE xy coordinates for RGB primaries and white point."
  ),
  sRGB: makeChunkMeta(
    "sRGB",
    CHUNK_CATEGORY.color,
    "sRGB 标准色彩",
    "sRGB Color Space",
    "声明图像采用标准 sRGB 色彩空间及渲染意图，优先级高于 gAMA/cHRM。",
    "Declares standard sRGB color space and rendering intent (overrides gAMA/cHRM)."
  ),
  iCCP: makeChunkMeta(
    "iCCP",
    CHUNK_CATEGORY.color,
    "ICC 色彩配置文件",
    "ICC Color Profile",
    "嵌入压缩后的完整 ICC 色彩配置文件，保证跨屏幕色彩一致。",
    "Embeds a zlib-compressed ICC color profile for accurate color management."
  ),
  cICP: makeChunkMeta(
    "cICP",
    CHUNK_CATEGORY.color,
    "HDR/CICP 色彩编码",
    "HDR/CICP Color Coding",
    "PNG 第三版规范引入的 HDR 与广色域色彩编码标识。",
    "PNG 3rd Edition HDR and wide-gamut coding-independent code points."
  ),
  mDCV: makeChunkMeta(
    "mDCV",
    CHUNK_CATEGORY.color,
    "主控显示色彩范围",
    "Mastering Display Volume",
    "记录 HDR 调色监视器的亮度与色域范围。",
    "Mastering display color volume metadata for HDR PNG images."
  ),
  cLLI: makeChunkMeta(
    "cLLI",
    CHUNK_CATEGORY.color,
    "HDR 内容亮度级别",
    "Content Light Level",
    "记录 HDR 内容的最大亮度与平均帧亮度。",
    "Content light level metadata for HDR PNG images."
  ),
  sBIT: makeChunkMeta(
    "sBIT",
    CHUNK_CATEGORY.color,
    "有效色深位数",
    "Significant Bits",
    "记录原始图像每个通道的有效比特数。",
    "Records original significant bit depth per color channel."
  ),
  bKGD: makeChunkMeta(
    "bKGD",
    CHUNK_CATEGORY.transparency,
    "默认背景色",
    "Default Background",
    "为不支持透明显示的查看器指定默认垫底背景色。",
    "Suggests a default background matte color for viewers that do not render alpha."
  ),
  hIST: makeChunkMeta(
    "hIST",
    CHUNK_CATEGORY.color,
    "调色板使用直方图",
    "Palette Histogram",
    "统计调色板中每种颜色的使用频次，便于颜色量化降色。",
    "Stores approximate usage frequency of each palette color."
  ),
  pHYs: makeChunkMeta(
    "pHYs",
    CHUNK_CATEGORY.physical,
    "物理打印尺寸 (DPI)",
    "Physical Pixel Size (DPI)",
    "记录每米像素数或宽高比，决定打印或高分屏上的物理尺寸（DPI）。",
    "Defines intended physical pixel dimensions / DPI or pixel aspect ratio."
  ),
  sPLT: makeChunkMeta(
    "sPLT",
    CHUNK_CATEGORY.color,
    "建议替代调色板",
    "Suggested Palette",
    "为低色深显示设备提供推荐的减色调色板。",
    "Provides a suggested reduced palette for low-color displays."
  ),
  tIME: makeChunkMeta(
    "tIME",
    CHUNK_CATEGORY.physical,
    "最后修改时间",
    "Last Modified Time",
    "记录图片最后一次修改的 UTC 年月日时分秒，可能暴露编辑时间隐私。",
    "Records the last modification UTC timestamp of the image."
  ),
  tEXt: makeChunkMeta(
    "tEXt",
    CHUNK_CATEGORY.metadata,
    "纯文本备注",
    "Plain Text Note",
    "未压缩的 Latin-1 键值对文本，常保存作者、版权或 AI 绘图 Prompt。",
    "Uncompressed Latin-1 key-value text (often stores author, copyright, or AI prompts)."
  ),
  zTXt: makeChunkMeta(
    "zTXt",
    CHUNK_CATEGORY.metadata,
    "压缩文本备注",
    "Compressed Text Note",
    "使用 zlib 压缩的文本键值对，适合较长的说明或参数记录。",
    "Zlib-compressed Latin-1 key-value text for longer annotations."
  ),
  iTXt: makeChunkMeta(
    "iTXt",
    CHUNK_CATEGORY.metadata,
    "国际化文本 (UTF-8)",
    "International Text (UTF-8)",
    "支持 UTF-8 与可选压缩的国际化文本，ComfyUI 工作流 JSON 常存于此。",
    "UTF-8 international text with optional compression (commonly holds ComfyUI workflows)."
  ),
  eXIf: makeChunkMeta(
    "eXIf",
    CHUNK_CATEGORY.metadata,
    "EXIF 拍摄/软件元数据",
    "EXIF Metadata",
    "嵌入标准 EXIF/TIFF 元数据，可能包含设备型号、GPS 定位或创作软件信息。",
    "Embeds raw EXIF/TIFF metadata (camera model, software, or GPS tags)."
  ),
  acTL: makeChunkMeta(
    "acTL",
    CHUNK_CATEGORY.animation,
    "动画控制头 (APNG)",
    "Animation Control (APNG)",
    "声明这是一张 APNG 动图，包含总帧数与循环播放次数。",
    "Declares an Animated PNG (APNG) with total frame count and loop count."
  ),
  fcTL: makeChunkMeta(
    "fcTL",
    CHUNK_CATEGORY.animation,
    "动画帧参数 (APNG)",
    "Frame Control (APNG)",
    "定义单帧 APNG 的尺寸、位置偏移、停留时长以及合成/清除方式。",
    "Controls a single APNG frame's bounds, delay, dispose op, and blend op."
  ),
  fdAT: makeChunkMeta(
    "fdAT",
    CHUNK_CATEGORY.animation,
    "动画帧像素 (APNG)",
    "Frame Pixel Data (APNG)",
    "存储 APNG 后续动画帧的压缩像素数据，带有严格递增的序列号。",
    "Stores compressed pixel data for subsequent APNG animation frames."
  ),
  CgBI: makeChunkMeta(
    "CgBI",
    CHUNK_CATEGORY.private,
    "Apple 私有优化头",
    "Apple CgBI Header",
    "Apple Xcode/iOS 私有预处理块（非标准 PNG，会改变通道顺序与压缩方式）。",
    "Apple private pre-processed iOS PNG header (non-standard byte order & deflate)."
  ),
  iDOT: makeChunkMeta(
    "iDOT",
    CHUNK_CATEGORY.private,
    "Apple 并行解码索引",
    "Apple Decode Hints",
    "Apple 写入的多线程分块解码提示数据，可安全清理以减小体积。",
    "Apple parallel-decode hint block; safe to strip for smaller files."
  ),
  vpAg: makeChunkMeta(
    "vpAg",
    CHUNK_CATEGORY.private,
    "虚拟画布偏移",
    "Virtual Canvas Page",
    "记录图像在虚拟画布中的位置与大小（ImageMagick 等工具生成）。",
    "Stores virtual canvas page geometry (used by ImageMagick/PNG tools)."
  ),
  oFFs: makeChunkMeta(
    "oFFs",
    CHUNK_CATEGORY.physical,
    "图像打印偏移",
    "Image Offset",
    "记录图像在打印页面上的 X/Y 偏移位置。",
    "Specifies image offset on a printed page."
  ),
  pCAL: makeChunkMeta(
    "pCAL",
    CHUNK_CATEGORY.physical,
    "像素物理校准",
    "Pixel Calibration",
    "记录科学图像像素值到物理量的映射公式。",
    "Maps stored pixel values to physical measurement units."
  ),
  sCAL: makeChunkMeta(
    "sCAL",
    CHUNK_CATEGORY.physical,
    "物理比例尺",
    "Physical Scale",
    "记录单个像素对应的物理宽高尺寸。",
    "Specifies physical width and height of each pixel."
  ),
  prVW: makeChunkMeta(
    "prVW",
    CHUNK_CATEGORY.private,
    "Fireworks 缩略图",
    "Fireworks Preview",
    "Adobe Fireworks 保存的内部预览缩略图。",
    "Internal preview thumbnail stored by Adobe Fireworks."
  ),
  dSIG: makeChunkMeta(
    "dSIG",
    CHUNK_CATEGORY.metadata,
    "数字签名块",
    "Digital Signature",
    "存储用于校验图像完整性的数字签名数据。",
    "Stores digital signature data for image authenticity verification."
  ),
});

/**
 * Returns full PNG chunk metadata for any known, private, or unknown 4-byte chunk type.
 */
export function getChunkTypeInfo(typeOrBytes) {
  const bytes = chunkTypeToBytes(typeOrBytes);
  const type = bytesToChunkType(bytes);
  if (Object.prototype.hasOwnProperty.call(CHUNK_TYPES, type)) {
    return CHUNK_TYPES[type];
  }
  const isCritical = (bytes[0] & 0x20) === 0;
  const isPublic = (bytes[1] & 0x20) === 0;
  const isReservedValid = (bytes[2] & 0x20) === 0;
  const isSafeToCopy = (bytes[3] & 0x20) !== 0;
  const isPriv = !isPublic;
  return {
    type,
    bytes,
    display: formatChunkTypeDisplay(bytes),
    isValidAsciiName: isValidChunkName(bytes),
    isCritical,
    isPublic,
    isReservedValid,
    isSafeToCopy,
    category: isPriv ? CHUNK_CATEGORY.private : CHUNK_CATEGORY.unknown,
    plainNameZh: isPriv ? "软件私有数据块" : "未知扩展块",
    plainNameEn: isPriv ? "Private App Chunk" : "Unknown Chunk",
    plainDescZh: isPriv
      ? "由特定软件写入的私有块，通常可安全检查或清理。"
      : "标准之外的自定义数据块，可通过十六进制检视器查看内容。",
    plainDescEn: isPriv
      ? "Private application-specific chunk; usually safe to inspect or strip."
      : "Unrecognized extension chunk; inspect its raw bytes in the hex inspector.",
  };
}

// ---------------------------------------------------------------------------
// PNG Color Types & IHDR Utilities
// ---------------------------------------------------------------------------

export const COLOR_TYPE = Object.freeze({
  GRAYSCALE: 0,
  RGB: 2,
  INDEXED: 3,
  GRAYSCALE_ALPHA: 4,
  RGBA: 6,
});

export const COLOR_TYPE_INFO = Object.freeze({
  0: Object.freeze({
    code: 0,
    key: "grayscale",
    channels: 1,
    hasAlpha: false,
    usesPalette: false,
    validBitDepths: Object.freeze([1, 2, 4, 8, 16]),
    labelZh: "灰度 (Grayscale)",
    labelEn: "Grayscale",
  }),
  2: Object.freeze({
    code: 2,
    key: "rgb",
    channels: 3,
    hasAlpha: false,
    usesPalette: false,
    validBitDepths: Object.freeze([8, 16]),
    labelZh: "真彩色 (RGB)",
    labelEn: "RGB",
  }),
  3: Object.freeze({
    code: 3,
    key: "indexed",
    channels: 1,
    hasAlpha: false,
    usesPalette: true,
    validBitDepths: Object.freeze([1, 2, 4, 8]),
    labelZh: "索引调色板 (Indexed)",
    labelEn: "Indexed Palette",
  }),
  4: Object.freeze({
    code: 4,
    key: "grayscaleAlpha",
    channels: 2,
    hasAlpha: true,
    usesPalette: false,
    validBitDepths: Object.freeze([8, 16]),
    labelZh: "灰度+透明 (Gray+Alpha)",
    labelEn: "Grayscale + Alpha",
  }),
  6: Object.freeze({
    code: 6,
    key: "rgba",
    channels: 4,
    hasAlpha: true,
    usesPalette: false,
    validBitDepths: Object.freeze([8, 16]),
    labelZh: "真彩色+透明 (RGBA)",
    labelEn: "RGBA",
  }),
});

export function getColorTypeInfo(colorType) {
  return COLOR_TYPE_INFO[colorType] || null;
}

export function isValidColorType(colorType) {
  return Object.prototype.hasOwnProperty.call(COLOR_TYPE_INFO, colorType);
}

export function isValidBitDepth(colorType, bitDepth) {
  const info = getColorTypeInfo(colorType);
  if (!info) return false;
  return info.validBitDepths.includes(bitDepth);
}

/**
 * Parses a 13-byte PNG `IHDR` payload.
 */
export function parseIhdrBytes(data) {
  if (!data || data.length !== 13) {
    throw new LovelyPngError("INVALID_IHDR", `IHDR must be 13 bytes, got ${data ? data.length : 0}`);
  }
  const width = ((data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]) >>> 0;
  const height = ((data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]) >>> 0;
  const bitDepth = data[8];
  const colorType = data[9];
  if (!isValidColorType(colorType)) {
    throw new LovelyPngError("INVALID_IHDR", `Invalid PNG color type: ${colorType}`);
  }
  const compression = data[10];
  const filter = data[11];
  const interlace = data[12];
  return {
    width,
    height,
    bitDepth,
    colorType,
    compression,
    filter,
    interlace,
  };
}

/**
 * Encodes an IHDR descriptor object into a 13-byte Uint8Array.
 */
export function encodeIhdrBytes(ihdr) {
  const out = new Uint8Array(13);
  const w = ihdr.width >>> 0;
  const h = ihdr.height >>> 0;
  out[0] = (w >>> 24) & 0xff;
  out[1] = (w >>> 16) & 0xff;
  out[2] = (w >>> 8) & 0xff;
  out[3] = w & 0xff;
  out[4] = (h >>> 24) & 0xff;
  out[5] = (h >>> 16) & 0xff;
  out[6] = (h >>> 8) & 0xff;
  out[7] = h & 0xff;
  out[8] = ihdr.bitDepth & 0xff;
  out[9] = ihdr.colorType & 0xff;
  out[10] = (ihdr.compression || 0) & 0xff;
  out[11] = (ihdr.filter || 0) & 0xff;
  out[12] = (ihdr.interlace || 0) & 0xff;
  return out;
}

export function isInterlaced(ihdr) {
  return ihdr.interlace === 1;
}

export function bitsPerPixel(ihdr) {
  const info = getColorTypeInfo(ihdr.colorType);
  if (!info) return 0;
  return info.channels * ihdr.bitDepth;
}

/**
 * Filter byte stride (`bpp` in PNG spec: ceil(bitsPerPixel / 8), minimum 1).
 */
export function filterBpp(ihdr) {
  const bpp = Math.ceil(bitsPerPixel(ihdr) / 8);
  return bpp < 1 ? 1 : bpp;
}

/**
 * Raw byte payload length of a single scanline of `width` pixels (excluding the 1-byte filter type).
 */
export function scanlineByteLen(ihdr, width = ihdr.width) {
  const totalBits = width * bitsPerPixel(ihdr);
  return Math.ceil(totalBits / 8);
}

// ---------------------------------------------------------------------------
// Editing Modes, Validation Severities, Channel Views & Preview Options
// ---------------------------------------------------------------------------

export const EDIT_SAFETY_MODE = Object.freeze({
  guided: "guided",
  expertWarn: "expertWarn",
  freeExperiment: "freeExperiment",
});

export const CHANNEL_VIEW = Object.freeze({
  rgba: "rgba",
  red: "red",
  green: "green",
  blue: "blue",
  alpha: "alpha",
  matte: "matte",
});

export const VALIDATION_SEVERITY = Object.freeze({
  info: "info",
  warning: "warning",
  error: "error",
});

export function defaultPreviewOptions(overrides = {}) {
  return {
    applyGamma: true,
    overrideGamma: null,
    applyTrns: true,
    applyBkgd: false,
    overrideBkgd: null,
    channel: CHANNEL_VIEW.rgba,
    matteColor: [255, 255, 255],
    highlightPaletteIndex: null,
    highlightTransparent: false,
    disabledChunkIds: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// RGBA8 Pixel Buffer Utilities
// ---------------------------------------------------------------------------

/**
 * Creates a standardized `{ width, height, data: Uint8ClampedArray }` RGBA buffer.
 */
export function createRgbaBuffer(width, height, pixels = null) {
  const w = width >>> 0;
  const h = height >>> 0;
  const expected = w * h * 4;
  if (pixels != null) {
    if (pixels.length !== expected) {
      throw new LovelyPngError(
        "INVALID_CHUNK_DATA",
        `RGBA buffer length mismatch: expected ${expected}, got ${pixels.length}`
      );
    }
    const data = pixels instanceof Uint8ClampedArray ? new Uint8ClampedArray(pixels) : new Uint8ClampedArray(pixels);
    return { width: w, height: h, data };
  }
  return { width: w, height: h, data: new Uint8ClampedArray(expected) };
}

export function getPixel(buf, x, y) {
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return null;
  const idx = (y * buf.width + x) * 4;
  if (idx + 4 > buf.data.length) return null;
  return [buf.data[idx], buf.data[idx + 1], buf.data[idx + 2], buf.data[idx + 3]];
}

export function setPixel(buf, x, y, rgba) {
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return;
  const idx = (y * buf.width + x) * 4;
  if (idx + 4 <= buf.data.length) {
    buf.data[idx] = rgba[0];
    buf.data[idx + 1] = rgba[1];
    buf.data[idx + 2] = rgba[2];
    buf.data[idx + 3] = rgba[3];
  }
}

export function cloneRgbaBuffer(buf) {
  return {
    width: buf.width,
    height: buf.height,
    data: new Uint8ClampedArray(buf.data),
  };
}

export function rgbaToBgraBytes(buf) {
  const out = new Uint8Array(buf.data.length);
  const src = buf.data;
  for (let i = 0; i < src.length; i += 4) {
    out[i] = src[i + 2];
    out[i + 1] = src[i + 1];
    out[i + 2] = src[i];
    out[i + 3] = src[i + 3];
  }
  return out;
}
