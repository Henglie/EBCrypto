/**
 * PNG (ISO/IEC 15948 / 3rd Ed.) and APNG specification validator plus
 * 3-safety-mode smart drag-and-drop chunk ordering evaluator.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc } from "./zlibCodec.js";
import {
  CHUNK_TYPES,
  COLOR_TYPE,
  EDIT_SAFETY_MODE,
  VALIDATION_SEVERITY,
  formatChunkTypeDisplay,
  getColorTypeInfo,
  isValidBitDepth,
  isValidChunkName,
  parseIhdrBytes,
} from "./types.js";

const MAX_PNG_DIM = 0x7fffffff;

const PRE_PLTE_ANCILLARY = new Set([
  "cHRM",
  "gAMA",
  "iCCP",
  "sBIT",
  "sRGB",
  "cICP",
  "mDCV",
  "cLLI",
]);

const POST_PLTE_PRE_IDAT_ANCILLARY = new Set(["tRNS", "bKGD", "hIST"]);

const PRE_IDAT_ONLY_ANCILLARY = new Set(["pHYs", "sPLT", "acTL"]);

const SINGLETON_CHUNKS = new Set([
  "IHDR",
  "PLTE",
  "IEND",
  "cHRM",
  "gAMA",
  "iCCP",
  "sBIT",
  "sRGB",
  "cICP",
  "mDCV",
  "cLLI",
  "bKGD",
  "hIST",
  "tRNS",
  "pHYs",
  "tIME",
  "eXIf",
  "acTL",
]);

function readU32Be(data, off) {
  return ((data[off] << 24) | (data[off + 1] << 16) | (data[off + 2] << 8) | data[off + 3]) >>> 0;
}

function hex32(v) {
  return (v >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

function makeIssue(severity, chunkId, chunkIndex, code, titleZh, titleEn, messageZh, messageEn) {
  return {
    severity,
    chunkId,
    chunkIndex,
    code,
    titleZh,
    titleEn,
    messageZh,
    messageEn,
  };
}

function chunkTypeKey(chunk) {
  return formatChunkTypeDisplay(chunk.typeBytes);
}

/**
 * Validates a `PngDocument` against the PNG (ISO/IEC 15948 / 3rd Ed.) and APNG specifications.
 */
export function validateDocument(doc) {
  const issues = [];

  if (!doc.signatureValid) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        null,
        "INVALID_SIGNATURE",
        "PNG 签名无效",
        "Invalid PNG Signature",
        "PNG 文件头 8 字节签名无效（标准签名应为 89 50 4E 47 0D 0A 1A 0A）。",
        "Invalid 8-byte PNG file signature (expected 89 50 4E 47 0D 0A 1A 0A)."
      )
    );
  }

  if (!doc.chunks || doc.chunks.length === 0) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        null,
        "NO_CHUNKS",
        "缺少数据块",
        "No PNG Chunks",
        "文档不包含任何数据块。",
        "Document contains no PNG chunks."
      )
    );
    return issues;
  }

  const ihdrIndices = [];
  const plteIndices = [];
  const idatIndices = [];
  const iendIndices = [];
  const seenSingletons = new Map();
  let hasSrgb = false;
  let hasIccp = false;

  for (let idx = 0; idx < doc.chunks.length; idx++) {
    const chunk = doc.chunks[idx];
    const tb = chunk.typeBytes;
    const ct = chunk.type;
    const disp = chunkTypeKey(chunk);

    // 1. Chunk type name & reserved bit validation
    if (!isValidChunkName(tb)) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          chunk.id,
          idx,
          "INVALID_CHUNK_NAME",
          "非法块类型名",
          "Invalid Chunk Name",
          `第 ${idx} 个块的类型名 \`${disp}\` 包含非 ASCII 字母。`,
          `Chunk #${idx} type \`${disp}\` contains non-ASCII-letter bytes.`
        )
      );
    } else if ((tb[2] & 0x20) !== 0) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.warning,
          chunk.id,
          idx,
          "RESERVED_BIT_SET",
          "保留位异常",
          "Reserved Bit Set",
          `块 \`${disp}\` 第 3 字节为小写，违反 PNG 保留位规范。`,
          `Chunk \`${disp}\` has a lowercase 3rd byte (reserved bit must be uppercase).`
        )
      );
    }

    // 2. CRC-32 validation
    const expectedCrc = computeChunkCrc(tb, chunk.data);
    if (!chunk.crcValid || (chunk.crc >>> 0) !== expectedCrc) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          chunk.id,
          idx,
          "BAD_CRC",
          "CRC-32 校验失败",
          "Bad CRC-32 Checksum",
          `块 \`${disp}\` 的 CRC-32 校验失败（当前 0x${hex32(chunk.crc)}，应为 0x${hex32(expectedCrc)}）。`,
          `Chunk \`${disp}\` failed CRC-32 check (stored 0x${hex32(chunk.crc)}, expected 0x${hex32(expectedCrc)}).`
        )
      );
    }

    // 3. Apple CgBI / private / unknown chunk classification
    if (ct === "CgBI") {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.warning,
          chunk.id,
          idx,
          "APPLE_CGBI",
          "Apple CgBI 私有块",
          "Apple CgBI Chunk",
          "检测到 Apple 私有 CgBI 块（非标准 iOS 预处理 PNG，部分标准解码器无法直接读取）。",
          "Apple private CgBI chunk detected (non-standard pre-processed iOS PNG)."
        )
      );
    } else if (isValidChunkName(tb)) {
      const isPublic = (tb[1] & 0x20) === 0;
      const isKnown = Object.prototype.hasOwnProperty.call(CHUNK_TYPES, ct);
      if (!isPublic) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.info,
            chunk.id,
            idx,
            "PRIVATE_CHUNK",
            "私有扩展块",
            "Private Chunk",
            `块 \`${disp}\` 为软件私有扩展块（第 2 字节小写）。`,
            `Chunk \`${disp}\` is a private application chunk (lowercase 2nd byte).`
          )
        );
      } else if (!isKnown) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.info,
            chunk.id,
            idx,
            "UNKNOWN_CHUNK",
            "未知数据块",
            "Unknown Chunk",
            `块 \`${disp}\` 不在标准 PNG/APNG 块目录中，请检查其载荷内容。`,
            `Chunk \`${disp}\` is not in the standard PNG/APNG catalog; inspect its raw payload.`
          )
        );
      }
    }

    if (ct === "IHDR") ihdrIndices.push(idx);
    else if (ct === "PLTE") plteIndices.push(idx);
    else if (ct === "IDAT") idatIndices.push(idx);
    else if (ct === "IEND") iendIndices.push(idx);

    if (ct === "sRGB") hasSrgb = true;
    if (ct === "iCCP") hasIccp = true;

    if (SINGLETON_CHUNKS.has(ct)) {
      if (seenSingletons.has(ct)) {
        const first = seenSingletons.get(ct);
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "DUPLICATE_SINGLETON",
            "唯一块重复出现",
            "Duplicate Singleton Chunk",
            `块 \`${disp}\` 只能出现一次，但已在第 ${first} 项出现过。`,
            `Chunk \`${disp}\` must appear at most once (already seen at index ${first}).`
          )
        );
      } else {
        seenSingletons.set(ct, idx);
      }
    }
  }

  // IHDR validation
  let parsedIhdr = null;
  if (ihdrIndices.length === 0) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        null,
        "MISSING_IHDR",
        "缺少 IHDR 头块",
        "Missing IHDR Chunk",
        "缺少必要的 IHDR 图像头块。",
        "Missing critical IHDR image header chunk."
      )
    );
  } else {
    const ihdrIdx = ihdrIndices[0];
    const ihdrChunk = doc.chunks[ihdrIdx];
    if (ihdrIdx !== 0) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          ihdrChunk.id,
          ihdrIdx,
          "IHDR_NOT_FIRST",
          "IHDR 未居首位",
          "IHDR Not First",
          "IHDR 必须是 PNG 文件的第一个数据块。",
          "IHDR must be the very first chunk in the PNG file."
        )
      );
    }
    try {
      const info = parseIhdrBytes(ihdrChunk.data);
      if (
        info.width === 0 ||
        info.width > MAX_PNG_DIM ||
        info.height === 0 ||
        info.height > MAX_PNG_DIM
      ) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            ihdrChunk.id,
            ihdrIdx,
            "IHDR_INVALID_DIMENSIONS",
            "IHDR 尺寸无效",
            "Invalid IHDR Dimensions",
            `IHDR 尺寸无效：${info.width}x${info.height}（宽高必须大于 0 且 ≤ 2^31-1）。`,
            `Invalid IHDR dimensions: ${info.width}x${info.height} (must be 1..=2^31-1).`
          )
        );
      }
      if (!isValidBitDepth(info.colorType, info.bitDepth)) {
        const ctInfo = getColorTypeInfo(info.colorType);
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            ihdrChunk.id,
            ihdrIdx,
            "IHDR_INVALID_BIT_DEPTH",
            "色型与位深不兼容",
            "Invalid Bit Depth",
            `色彩模式 ${ctInfo ? ctInfo.labelZh : info.colorType} 不支持 ${info.bitDepth} 位色深。`,
            `Bit depth ${info.bitDepth} is invalid for color type ${ctInfo ? ctInfo.labelEn : info.colorType}.`
          )
        );
      }
      if (info.compression !== 0) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            ihdrChunk.id,
            ihdrIdx,
            "IHDR_INVALID_COMPRESSION",
            "压缩方法无效",
            "Invalid Compression Method",
            `IHDR 压缩方法值 ${info.compression} 无效（PNG 标准仅允许 0）。`,
            `Invalid IHDR compression method ${info.compression} (must be 0).`
          )
        );
      }
      if (info.filter !== 0) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            ihdrChunk.id,
            ihdrIdx,
            "IHDR_INVALID_FILTER",
            "滤波方法无效",
            "Invalid Filter Method",
            `IHDR 滤波方法值 ${info.filter} 无效（PNG 标准仅允许 0）。`,
            `Invalid IHDR filter method ${info.filter} (must be 0).`
          )
        );
      }
      if (info.interlace > 1) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            ihdrChunk.id,
            ihdrIdx,
            "IHDR_INVALID_INTERLACE",
            "交错方式无效",
            "Invalid Interlace Method",
            `IHDR 交错方式值 ${info.interlace} 无效（仅允许 0=无交错 或 1=Adam7）。`,
            `Invalid IHDR interlace method ${info.interlace} (must be 0 or 1).`
          )
        );
      }
      parsedIhdr = info;
    } catch (err) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          ihdrChunk.id,
          ihdrIdx,
          "INVALID_IHDR",
          "IHDR 载荷损坏",
          "Invalid IHDR Payload",
          `IHDR 数据解析失败：${err.message}`,
          `Failed to parse IHDR chunk: ${err.message}`
        )
      );
    }
  }

  // IEND validation
  if (iendIndices.length === 0) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        null,
        "MISSING_IEND",
        "缺少 IEND 结束块",
        "Missing IEND Chunk",
        "缺少文件结束块 IEND。",
        "Missing critical IEND end-of-image chunk."
      )
    );
  } else {
    const lastIdx = doc.chunks.length - 1;
    for (const iendIdx of iendIndices) {
      const chunk = doc.chunks[iendIdx];
      if (iendIdx !== lastIdx) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            iendIdx,
            "IEND_NOT_LAST",
            "IEND 未居末尾",
            "IEND Not Last",
            "IEND 必须是 PNG 文件的最后一个数据块。",
            "IEND must be the final chunk in the PNG file."
          )
        );
      }
      if (chunk.data.length !== 0) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            iendIdx,
            "IEND_NON_EMPTY",
            "IEND 载荷非空",
            "Non-Empty IEND",
            `IEND 数据长度必须为 0 字节，当前为 ${chunk.data.length} 字节。`,
            `IEND chunk must have 0 data bytes, got ${chunk.data.length}.`
          )
        );
      }
    }
  }

  // Trailing data after IEND
  if (doc.trailingData && doc.trailingData.length > 0) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.warning,
        null,
        null,
        "TRAILING_DATA_AFTER_IEND",
        "存在尾部附加数据",
        "Trailing Data After IEND",
        `检测到 IEND 之后存在 ${doc.trailingData.length} 字节的隐藏尾部数据（可能是附加文件、隐写载体或未清理残留）。`,
        `Detected ${doc.trailingData.length} bytes of hidden trailing data after IEND (possible polyglot payload or leftover bytes).`
      )
    );
  }

  // IDAT presence & contiguity
  const firstIdat = idatIndices.length > 0 ? idatIndices[0] : null;
  const lastIdat = idatIndices.length > 0 ? idatIndices[idatIndices.length - 1] : null;
  if (idatIndices.length === 0) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        null,
        "MISSING_IDAT",
        "缺少 IDAT 像素块",
        "Missing IDAT Chunk",
        "缺少 IDAT 压缩像素数据块。",
        "Missing critical IDAT image data chunk."
      )
    );
  } else if (idatIndices.length > 1) {
    for (let i = 0; i < idatIndices.length - 1; i++) {
      if (idatIndices[i + 1] !== idatIndices[i] + 1) {
        const badIdx = idatIndices[i + 1];
        const badChunk = doc.chunks[badIdx];
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            badChunk.id,
            badIdx,
            "NON_CONTIGUOUS_IDAT",
            "IDAT 块不连续",
            "Non-Contiguous IDAT",
            "多个 IDAT 数据块必须紧密连续排列，中间不能夹杂其他数据块。",
            "Multiple IDAT chunks must appear consecutively with no intervening chunks."
          )
        );
        break;
      }
    }
  }

  // PLTE validation
  const plteIdx = plteIndices.length > 0 ? plteIndices[0] : null;
  let plteEntries = null;
  if (plteIdx !== null) {
    const pChunk = doc.chunks[plteIdx];
    if (pChunk.data.length === 0 || pChunk.data.length % 3 !== 0 || pChunk.data.length > 768) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          pChunk.id,
          plteIdx,
          "INVALID_PLTE_LENGTH",
          "PLTE 长度无效",
          "Invalid PLTE Length",
          `PLTE 调色板长度 ${pChunk.data.length} 无效（必须是 3 的正整数倍且 ≤ 768 字节）。`,
          `Invalid PLTE length ${pChunk.data.length} (must be a non-zero multiple of 3 and <= 768 bytes).`
        )
      );
    } else {
      const count = pChunk.data.length / 3;
      plteEntries = count;
      if (
        parsedIhdr &&
        parsedIhdr.colorType === COLOR_TYPE.INDEXED &&
        isValidBitDepth(parsedIhdr.colorType, parsedIhdr.bitDepth)
      ) {
        const maxEntries = 1 << parsedIhdr.bitDepth;
        if (count > maxEntries) {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.warning,
              pChunk.id,
              plteIdx,
              "PLTE_EXCEEDS_BIT_DEPTH",
              "PLTE 项数超出位深",
              "PLTE Exceeds Bit Depth",
              `PLTE 包含 ${count} 种颜色，超过了 ${parsedIhdr.bitDepth} 位索引色允许的最大值 ${maxEntries}。`,
              `PLTE contains ${count} entries, exceeding the ${maxEntries} limit for ${parsedIhdr.bitDepth}-bit indexed color.`
            )
          );
        }
      }
    }

    if (
      parsedIhdr &&
      (parsedIhdr.colorType === COLOR_TYPE.GRAYSCALE ||
        parsedIhdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA)
    ) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          pChunk.id,
          plteIdx,
          "PLTE_FORBIDDEN_FOR_GRAYSCALE",
          "灰度图禁用 PLTE",
          "PLTE Forbidden For Grayscale",
          "灰度模式 PNG 不允许包含 PLTE 调色板块。",
          "PLTE chunk must not appear in Grayscale or Grayscale+Alpha PNG images."
        )
      );
    }

    if (firstIdat !== null && plteIdx > firstIdat) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          pChunk.id,
          plteIdx,
          "PLTE_AFTER_IDAT",
          "PLTE 位于 IDAT 之后",
          "PLTE After IDAT",
          "PLTE 调色板必须位于第一个 IDAT 块之前。",
          "PLTE chunk must appear before the first IDAT chunk."
        )
      );
    }
  } else if (parsedIhdr && parsedIhdr.colorType === COLOR_TYPE.INDEXED) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        null,
        "MISSING_PLTE",
        "索引色缺少 PLTE",
        "Missing PLTE Chunk",
        "索引色（Indexed）PNG 必须包含 PLTE 调色板块。",
        "Indexed-color PNG requires a PLTE palette chunk."
      )
    );
  }

  if (hasSrgb && hasIccp) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.warning,
        null,
        null,
        "SRGB_AND_ICCP_BOTH_PRESENT",
        "sRGB 与 iCCP 共存",
        "Both sRGB and iCCP Present",
        "同时存在 sRGB 与 iCCP 块：PNG 规范建议仅保留其一以避免色彩空间冲突。",
        "Both sRGB and iCCP chunks are present; PNG spec advises keeping only one."
      )
    );
  }

  // Ancillary ordering & payload checks
  for (let idx = 0; idx < doc.chunks.length; idx++) {
    const chunk = doc.chunks[idx];
    const ct = chunk.type;
    const disp = chunkTypeKey(chunk);

    if (PRE_PLTE_ANCILLARY.has(ct)) {
      if (plteIdx !== null && idx > plteIdx) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "CHUNK_MUST_PRECEDE_PLTE",
            `${disp} 须位于 PLTE 之前`,
            `${disp} Must Precede PLTE`,
            `块 \`${disp}\` 必须位于 PLTE 调色板之前。`,
            `Chunk \`${disp}\` must appear before PLTE.`
          )
        );
      }
      if (firstIdat !== null && idx > firstIdat) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "CHUNK_MUST_PRECEDE_IDAT",
            `${disp} 须位于 IDAT 之前`,
            `${disp} Must Precede IDAT`,
            `块 \`${disp}\` 必须位于第一个 IDAT 块之前。`,
            `Chunk \`${disp}\` must appear before the first IDAT.`
          )
        );
      }
    } else if (POST_PLTE_PRE_IDAT_ANCILLARY.has(ct)) {
      if (plteIdx !== null && idx < plteIdx) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "CHUNK_MUST_FOLLOW_PLTE",
            `${disp} 须位于 PLTE 之后`,
            `${disp} Must Follow PLTE`,
            `块 \`${disp}\` 必须位于 PLTE 调色板之后。`,
            `Chunk \`${disp}\` must appear after PLTE.`
          )
        );
      }
      if (firstIdat !== null && idx > firstIdat) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "CHUNK_MUST_PRECEDE_IDAT",
            `${disp} 须位于 IDAT 之前`,
            `${disp} Must Precede IDAT`,
            `块 \`${disp}\` 必须位于第一个 IDAT 块之前。`,
            `Chunk \`${disp}\` must appear before the first IDAT.`
          )
        );
      }
    } else if (PRE_IDAT_ONLY_ANCILLARY.has(ct)) {
      if (firstIdat !== null && idx > firstIdat) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "CHUNK_MUST_PRECEDE_IDAT",
            `${disp} 须位于 IDAT 之前`,
            `${disp} Must Precede IDAT`,
            `块 \`${disp}\` 必须位于第一个 IDAT 块之前。`,
            `Chunk \`${disp}\` must appear before the first IDAT.`
          )
        );
      }
    }

    // Payload structure checks
    switch (ct) {
      case "tRNS": {
        if (parsedIhdr) {
          if (
            parsedIhdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA ||
            parsedIhdr.colorType === COLOR_TYPE.RGBA
          ) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "TRNS_FORBIDDEN_WITH_ALPHA",
                "Alpha 图禁用 tRNS",
                "tRNS Forbidden With Alpha",
                "含 Alpha 通道的图片不应再包含 tRNS 块。",
                "tRNS chunk is prohibited for images that already have an alpha channel."
              )
            );
          } else if (parsedIhdr.colorType === COLOR_TYPE.GRAYSCALE && chunk.data.length !== 2) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "INVALID_TRNS_LENGTH",
                "tRNS 长度无效",
                "Invalid tRNS Length",
                `灰度图的 tRNS 长度必须为 2 字节，当前为 ${chunk.data.length}。`,
                `Grayscale tRNS must be 2 bytes, got ${chunk.data.length}.`
              )
            );
          } else if (parsedIhdr.colorType === COLOR_TYPE.RGB && chunk.data.length !== 6) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "INVALID_TRNS_LENGTH",
                "tRNS 长度无效",
                "Invalid tRNS Length",
                `RGB 图的 tRNS 长度必须为 6 字节，当前为 ${chunk.data.length}。`,
                `RGB tRNS must be 6 bytes, got ${chunk.data.length}.`
              )
            );
          } else if (
            parsedIhdr.colorType === COLOR_TYPE.INDEXED &&
            plteEntries !== null &&
            chunk.data.length > plteEntries
          ) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "INVALID_TRNS_LENGTH",
                "tRNS 长度超出调色板",
                "tRNS Exceeds Palette",
                `索引色 tRNS 长度 (${chunk.data.length}) 不能超过 PLTE 颜色数 (${plteEntries})。`,
                `Indexed tRNS length (${chunk.data.length}) exceeds PLTE entry count (${plteEntries}).`
              )
            );
          }
        }
        break;
      }
      case "gAMA": {
        if (chunk.data.length !== 4) {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.error,
              chunk.id,
              idx,
              "INVALID_GAMA_LENGTH",
              "gAMA 长度无效",
              "Invalid gAMA Length",
              `gAMA 块长度必须为 4 字节，当前为 ${chunk.data.length}。`,
              `gAMA chunk must be 4 bytes, got ${chunk.data.length}.`
            )
          );
        }
        break;
      }
      case "sRGB": {
        if (chunk.data.length !== 1 || chunk.data[0] > 3) {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.error,
              chunk.id,
              idx,
              "INVALID_SRGB",
              "sRGB 载荷无效",
              "Invalid sRGB Chunk",
              "sRGB 块必须为 1 字节且渲染意图值在 0..=3 之间。",
              "sRGB chunk must be 1 byte with rendering intent in 0..=3."
            )
          );
        }
        break;
      }
      case "cHRM": {
        if (chunk.data.length !== 32) {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.error,
              chunk.id,
              idx,
              "INVALID_CHRM_LENGTH",
              "cHRM 长度无效",
              "Invalid cHRM Length",
              `cHRM 块长度必须为 32 字节，当前为 ${chunk.data.length}。`,
              `cHRM chunk must be 32 bytes, got ${chunk.data.length}.`
            )
          );
        }
        break;
      }
      case "pHYs": {
        if (chunk.data.length !== 9 || chunk.data[8] > 1) {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.error,
              chunk.id,
              idx,
              "INVALID_PHYS",
              "pHYs 载荷无效",
              "Invalid pHYs Chunk",
              "pHYs 块必须为 9 字节且单位标识为 0（未知）或 1（米）。",
              "pHYs chunk must be 9 bytes with unit specifier 0 or 1."
            )
          );
        }
        break;
      }
      case "tIME": {
        if (chunk.data.length !== 7) {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.error,
              chunk.id,
              idx,
              "INVALID_TIME_LENGTH",
              "tIME 长度无效",
              "Invalid tIME Length",
              `tIME 块长度必须为 7 字节，当前为 ${chunk.data.length}。`,
              `tIME chunk must be 7 bytes, got ${chunk.data.length}.`
            )
          );
        }
        break;
      }
      case "bKGD": {
        if (parsedIhdr) {
          const expected =
            parsedIhdr.colorType === COLOR_TYPE.INDEXED
              ? 1
              : parsedIhdr.colorType === COLOR_TYPE.GRAYSCALE ||
                  parsedIhdr.colorType === COLOR_TYPE.GRAYSCALE_ALPHA
                ? 2
                : 6;
          if (chunk.data.length !== expected) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "INVALID_BKGD_LENGTH",
                "bKGD 长度无效",
                "Invalid bKGD Length",
                `当前色彩模式下 bKGD 长度应为 ${expected} 字节，实际为 ${chunk.data.length}。`,
                `bKGD length for this color type must be ${expected} bytes, got ${chunk.data.length}.`
              )
            );
          } else if (
            parsedIhdr.colorType === COLOR_TYPE.INDEXED &&
            plteEntries !== null &&
            chunk.data[0] >= plteEntries
          ) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "BKGD_INDEX_OUT_OF_RANGE",
                "bKGD 索引越界",
                "bKGD Index Out Of Range",
                `bKGD 调色板索引 ${chunk.data[0]} 超出 PLTE 范围 (0..${plteEntries})。`,
                `bKGD palette index ${chunk.data[0]} is out of PLTE bounds (0..${plteEntries}).`
              )
            );
          }
        }
        break;
      }
      case "hIST": {
        if (plteEntries !== null) {
          if (chunk.data.length !== plteEntries * 2) {
            issues.push(
              makeIssue(
                VALIDATION_SEVERITY.error,
                chunk.id,
                idx,
                "INVALID_HIST_LENGTH",
                "hIST 长度无效",
                "Invalid hIST Length",
                `hIST 长度 (${chunk.data.length}) 必须等于 2 × PLTE 颜色数 (${plteEntries * 2})。`,
                `hIST length (${chunk.data.length}) must equal 2 * PLTE entries (${plteEntries * 2}).`
              )
            );
          }
        } else {
          issues.push(
            makeIssue(
              VALIDATION_SEVERITY.error,
              chunk.id,
              idx,
              "HIST_WITHOUT_PLTE",
              "hIST 缺少 PLTE",
              "hIST Without PLTE",
              "存在 hIST 块但缺少 PLTE 调色板。",
              "hIST chunk present without a PLTE chunk."
            )
          );
        }
        break;
      }
      default:
        break;
    }
  }

  validateApng(doc, parsedIhdr, lastIdat, issues);
  return issues;
}

function validateApng(doc, ihdr, lastIdat, issues) {
  let actlIdx = -1;
  let actlChunk = null;
  for (let i = 0; i < doc.chunks.length; i++) {
    if (doc.chunks[i].type === "acTL") {
      actlIdx = i;
      actlChunk = doc.chunks[i];
      break;
    }
  }

  let expectedFrames = null;
  if (actlChunk) {
    if (actlChunk.data.length !== 8) {
      issues.push(
        makeIssue(
          VALIDATION_SEVERITY.error,
          actlChunk.id,
          actlIdx,
          "INVALID_ACTL_LENGTH",
          "acTL 长度无效",
          "Invalid acTL Length",
          `APNG acTL 块必须为 8 字节，当前为 ${actlChunk.data.length}。`,
          `APNG acTL chunk must be 8 bytes, got ${actlChunk.data.length}.`
        )
      );
    } else {
      const numFrames = readU32Be(actlChunk.data, 0);
      if (numFrames === 0) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            actlChunk.id,
            actlIdx,
            "APNG_ZERO_FRAMES",
            "APNG 帧数为 0",
            "APNG Zero Frames",
            "APNG acTL 声明的帧数不能为 0。",
            "APNG acTL num_frames must be >= 1."
          )
        );
      }
      expectedFrames = numFrames;
    }
  }

  let nextSeq = 0;
  let fctlCount = 0;
  let hasApngChunks = false;

  for (let idx = 0; idx < doc.chunks.length; idx++) {
    const chunk = doc.chunks[idx];
    if (chunk.type === "fcTL") {
      hasApngChunks = true;
      fctlCount++;
      if (chunk.data.length !== 26) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "INVALID_FCTL_LENGTH",
            "fcTL 长度无效",
            "Invalid fcTL Length",
            `APNG fcTL 块必须为 26 字节，当前为 ${chunk.data.length}。`,
            `APNG fcTL chunk must be 26 bytes, got ${chunk.data.length}.`
          )
        );
        continue;
      }
      const seq = readU32Be(chunk.data, 0);
      if (seq !== nextSeq) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "APNG_BAD_SEQUENCE",
            "APNG 序列号断层",
            "APNG Sequence Mismatch",
            `APNG 序列号不连续：期望 ${nextSeq}，实际为 ${seq}。`,
            `APNG sequence number mismatch: expected ${nextSeq}, got ${seq}.`
          )
        );
      }
      nextSeq = (seq + 1) >>> 0;

      const fw = readU32Be(chunk.data, 4);
      const fh = readU32Be(chunk.data, 8);
      const fx = readU32Be(chunk.data, 12);
      const fy = readU32Be(chunk.data, 16);
      const disposeOp = chunk.data[24];
      const blendOp = chunk.data[25];

      if (fw === 0 || fh === 0) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "APNG_ZERO_FRAME_SIZE",
            "APNG 帧尺寸为 0",
            "APNG Zero Frame Size",
            "APNG fcTL 帧宽高必须大于 0。",
            "APNG fcTL width and height must be > 0."
          )
        );
      }
      if (ihdr && (fx + fw > ihdr.width || fy + fh > ihdr.height)) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "APNG_FRAME_OUT_OF_BOUNDS",
            "APNG 帧区域越界",
            "APNG Frame Out Of Bounds",
            `APNG fcTL 帧区域 (${fx},${fy} ${fw}x${fh}) 超出画布尺寸 ${ihdr.width}x${ihdr.height}。`,
            `APNG fcTL frame rect (${fx},${fy} ${fw}x${fh}) exceeds canvas ${ihdr.width}x${ihdr.height}.`
          )
        );
      }
      if (disposeOp > 2 || blendOp > 1) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "APNG_INVALID_OPS",
            "APNG 处置/混合方式无效",
            "Invalid APNG Ops",
            `APNG fcTL 处置/混合方式无效 (dispose=${disposeOp}, blend=${blendOp})。`,
            `Invalid APNG fcTL ops (dispose=${disposeOp}, blend=${blendOp}).`
          )
        );
      }
    } else if (chunk.type === "fdAT") {
      hasApngChunks = true;
      if (lastIdat !== null && idx < lastIdat) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "FDAT_BEFORE_IDAT",
            "fdAT 位于 IDAT 之前",
            "fdAT Before IDAT",
            "APNG fdAT 帧数据块必须位于 IDAT 块之后。",
            "APNG fdAT chunk must appear after IDAT."
          )
        );
      }
      if (chunk.data.length < 4) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "INVALID_FDAT_LENGTH",
            "fdAT 长度不足",
            "Invalid fdAT Length",
            "APNG fdAT 块长度至少需要 4 字节（序列号）。",
            "APNG fdAT chunk must be at least 4 bytes (sequence number)."
          )
        );
        continue;
      }
      const seq = readU32Be(chunk.data, 0);
      if (seq !== nextSeq) {
        issues.push(
          makeIssue(
            VALIDATION_SEVERITY.error,
            chunk.id,
            idx,
            "APNG_BAD_SEQUENCE",
            "APNG fdAT 序列号断层",
            "APNG fdAT Sequence Mismatch",
            `APNG fdAT 序列号不连续：期望 ${nextSeq}，实际为 ${seq}。`,
            `APNG fdAT sequence number mismatch: expected ${nextSeq}, got ${seq}.`
          )
        );
      }
      nextSeq = (seq + 1) >>> 0;
    }
  }

  if (hasApngChunks && !actlChunk) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.warning,
        null,
        null,
        "APNG_MISSING_ACTL",
        "缺少 acTL 动画头",
        "Missing acTL Chunk",
        "存在 fcTL/fdAT 动画块但缺少 acTL 动画控制头。",
        "Found APNG fcTL/fdAT chunks without an acTL animation control header."
      )
    );
  }

  if (expectedFrames !== null && fctlCount !== expectedFrames) {
    issues.push(
      makeIssue(
        VALIDATION_SEVERITY.error,
        actlChunk ? actlChunk.id : null,
        actlIdx >= 0 ? actlIdx : null,
        "APNG_FRAME_COUNT_MISMATCH",
        "APNG 帧数不一致",
        "APNG Frame Count Mismatch",
        `acTL 声明有 ${expectedFrames} 帧，但实际检测到 ${fctlCount} 个 fcTL 帧头。`,
        `acTL declares ${expectedFrames} frames, but found ${fctlCount} fcTL chunks.`
      )
    );
  }
}

// ---------------------------------------------------------------------------
// 3-Mode Smart Chunk Drag-and-Drop Rule Evaluator
// ---------------------------------------------------------------------------

function rangeArray(lo, hi) {
  const out = [];
  for (let i = lo; i <= hi; i++) out.push(i);
  return out;
}

function computeLegalSlots(remaining, ct) {
  const maxPos = remaining.length;
  let ihdrIdx = -1;
  let iendIdx = -1;
  let plteIdx = -1;
  let firstIdat = -1;
  let lastIdat = -1;

  for (let i = 0; i < remaining.length; i++) {
    const t = remaining[i].type;
    if (t === "IHDR" && ihdrIdx < 0) ihdrIdx = i;
    if (t === "IEND") iendIdx = i;
    if (t === "PLTE" && plteIdx < 0) plteIdx = i;
    if (t === "IDAT") {
      if (firstIdat < 0) firstIdat = i;
      lastIdat = i;
    }
  }

  const baseMin = ihdrIdx >= 0 ? ihdrIdx + 1 : 0;
  const baseMax = iendIdx >= 0 ? iendIdx : maxPos;

  if (ct === "IHDR") {
    return {
      slots: [0],
      code: "RULE_IHDR_FIRST",
      titleZh: "IHDR 必须居首",
      titleEn: "IHDR Must Stay First",
      reasonZh: "IHDR 图像头必须固定在最顶部（位置 0）。",
      reasonEn: "IHDR image header must stay at position 0.",
    };
  }

  if (ct === "IEND") {
    return {
      slots: [maxPos],
      code: "RULE_IEND_LAST",
      titleZh: "IEND 必须居末",
      titleEn: "IEND Must Stay Last",
      reasonZh: "IEND 结束块必须固定在最末尾。",
      reasonEn: "IEND end-of-image chunk must stay at the very end.",
    };
  }

  if (ct === "IDAT") {
    if (firstIdat >= 0 && lastIdat >= 0) {
      const slots = rangeArray(firstIdat, lastIdat + 1).filter((s) => s >= baseMin && s <= baseMax);
      return {
        slots,
        code: "RULE_IDAT_CONTIGUOUS",
        titleZh: "IDAT 必须连续",
        titleEn: "IDAT Must Stay Contiguous",
        reasonZh: "所有 IDAT 像素块必须彼此连续相邻。",
        reasonEn: "All IDAT pixel chunks must stay contiguous.",
      };
    }
    let lo = baseMin;
    let hi = baseMax;
    for (let i = 0; i < remaining.length; i++) {
      const t = remaining[i].type;
      if (
        t === "PLTE" ||
        PRE_PLTE_ANCILLARY.has(t) ||
        POST_PLTE_PRE_IDAT_ANCILLARY.has(t) ||
        PRE_IDAT_ONLY_ANCILLARY.has(t)
      ) {
        lo = Math.max(lo, i + 1);
      }
      if (t === "fdAT") {
        hi = Math.min(hi, i);
      }
    }
    return {
      slots: lo <= hi ? rangeArray(lo, hi) : [],
      code: "RULE_IDAT_ORDER",
      titleZh: "IDAT 顺序约束",
      titleEn: "IDAT Ordering Constraint",
      reasonZh: "IDAT 必须位于 PLTE 及色彩/透明辅助块之后、fdAT 与 IEND 之前。",
      reasonEn: "IDAT must be placed after PLTE and pre-IDAT ancillary chunks, and before fdAT/IEND.",
    };
  }

  if (ct === "PLTE") {
    let lo = baseMin;
    let hi = firstIdat >= 0 ? Math.min(baseMax, firstIdat) : baseMax;
    for (let i = 0; i < remaining.length; i++) {
      const t = remaining[i].type;
      if (PRE_PLTE_ANCILLARY.has(t)) lo = Math.max(lo, i + 1);
      if (POST_PLTE_PRE_IDAT_ANCILLARY.has(t)) hi = Math.min(hi, i);
    }
    return {
      slots: lo <= hi ? rangeArray(lo, hi) : [],
      code: "RULE_PLTE_ORDER",
      titleZh: "PLTE 顺序约束",
      titleEn: "PLTE Ordering Constraint",
      reasonZh: "PLTE 调色板必须位于色彩配置块之后、tRNS/bKGD 与 IDAT 之前。",
      reasonEn: "PLTE palette must appear after color chunks and before tRNS/bKGD and IDAT.",
    };
  }

  if (PRE_PLTE_ANCILLARY.has(ct)) {
    let hi = baseMax;
    if (plteIdx >= 0) hi = Math.min(hi, plteIdx);
    if (firstIdat >= 0) hi = Math.min(hi, firstIdat);
    return {
      slots: baseMin <= hi ? rangeArray(baseMin, hi) : [],
      code: "RULE_PRE_PLTE_ORDER",
      titleZh: "色彩块须在 PLTE/IDAT 前",
      titleEn: "Color Chunk Before PLTE/IDAT",
      reasonZh: "色彩/伽马类辅助块必须位于 IHDR 之后、PLTE 和 IDAT 之前。",
      reasonEn: "Color/gamma chunks must appear after IHDR and before PLTE and IDAT.",
    };
  }

  if (POST_PLTE_PRE_IDAT_ANCILLARY.has(ct)) {
    let lo = baseMin;
    if (plteIdx >= 0) lo = Math.max(lo, plteIdx + 1);
    let hi = firstIdat >= 0 ? Math.min(baseMax, firstIdat) : baseMax;
    return {
      slots: lo <= hi ? rangeArray(lo, hi) : [],
      code: "RULE_POST_PLTE_PRE_IDAT",
      titleZh: "须在 PLTE 后、IDAT 前",
      titleEn: "Must Be After PLTE & Before IDAT",
      reasonZh: "tRNS / bKGD / hIST 必须位于 PLTE 之后、第一个 IDAT 之前。",
      reasonEn: "tRNS / bKGD / hIST must appear after PLTE and before the first IDAT.",
    };
  }

  if (PRE_IDAT_ONLY_ANCILLARY.has(ct)) {
    let hi = firstIdat >= 0 ? Math.min(baseMax, firstIdat) : baseMax;
    return {
      slots: baseMin <= hi ? rangeArray(baseMin, hi) : [],
      code: "RULE_PRE_IDAT_ORDER",
      titleZh: "须位于 IDAT 之前",
      titleEn: "Must Precede IDAT",
      reasonZh: "该辅助块（pHYs / sPLT / acTL）必须位于 IHDR 之后、第一个 IDAT 之前。",
      reasonEn: "This ancillary chunk (pHYs / sPLT / acTL) must appear after IHDR and before IDAT.",
    };
  }

  if (ct === "fdAT") {
    const lo = Math.max(baseMin, lastIdat >= 0 ? lastIdat + 1 : baseMin);
    return {
      slots: lo <= baseMax ? rangeArray(lo, baseMax) : [],
      code: "RULE_FDAT_AFTER_IDAT",
      titleZh: "fdAT 须在 IDAT 之后",
      titleEn: "fdAT Must Follow IDAT",
      reasonZh: "APNG fdAT 帧数据块必须位于 IDAT 之后、IEND 之前。",
      reasonEn: "APNG fdAT chunks must appear after IDAT and before IEND.",
    };
  }

  // General ancillary / metadata / text / private chunks:
  // anywhere between IHDR and IEND, without splitting a contiguous IDAT run.
  const slots = [];
  for (let pos = baseMin; pos <= baseMax; pos++) {
    if (firstIdat >= 0 && lastIdat >= 0 && pos > firstIdat && pos <= lastIdat) {
      continue;
    }
    slots.push(pos);
  }
  return {
    slots,
    code: "RULE_GENERAL_ANCILLARY",
    titleZh: "辅助块顺序约束",
    titleEn: "Ancillary Chunk Constraint",
    reasonZh: "文本/元数据块必须位于 IHDR 之后、IEND 之前，且不能插在连续的 IDAT 块中间。",
    reasonEn: "Ancillary/metadata chunks must stay between IHDR and IEND and cannot split consecutive IDAT chunks.",
  };
}

/**
 * Evaluates dragging the chunk at `fromIndex` to `toIndex` under `safetyMode`:
 * - `guided`: snaps invalid drops to the nearest spec-legal slot (`snapped = true`)
 * - `expertWarn`: rejects invalid drops (`allowed = false`) with an error diagnostic
 * - `freeExperiment`: allows any drop (`allowed = true`) while annotating the spec violation
 */
export function evaluateChunkDrop(
  doc,
  fromIndex,
  toIndex,
  safetyMode = EDIT_SAFETY_MODE.guided
) {
  if (!doc.chunks || doc.chunks.length === 0 || fromIndex < 0 || fromIndex >= doc.chunks.length) {
    return {
      allowed: false,
      targetIndex: fromIndex,
      snapped: false,
      violation: makeIssue(
        VALIDATION_SEVERITY.error,
        null,
        fromIndex,
        "DROP_OUT_OF_BOUNDS",
        "拖拽索引越界",
        "Drop Index Out Of Bounds",
        "拖拽源数据块索引越界。",
        "Source chunk index is out of bounds."
      ),
    };
  }

  const clampedDesired = Math.max(0, Math.min(toIndex, doc.chunks.length - 1));
  if (fromIndex === clampedDesired) {
    return {
      allowed: true,
      targetIndex: clampedDesired,
      snapped: false,
      violation: null,
    };
  }

  const moving = doc.chunks[fromIndex];
  const remaining = [];
  for (let i = 0; i < doc.chunks.length; i++) {
    if (i !== fromIndex) remaining.push(doc.chunks[i]);
  }

  const rule = computeLegalSlots(remaining, moving.type);
  if (rule.slots.includes(clampedDesired)) {
    return {
      allowed: true,
      targetIndex: clampedDesired,
      snapped: false,
      violation: null,
    };
  }

  const buildViolation = (severity, zhExtra = "", enExtra = "") =>
    makeIssue(
      severity,
      moving.id,
      clampedDesired,
      rule.code,
      rule.titleZh,
      rule.titleEn,
      `${rule.reasonZh}${zhExtra}`,
      `${rule.reasonEn}${enExtra}`
    );

  if (safetyMode === EDIT_SAFETY_MODE.guided) {
    if (rule.slots.length > 0) {
      let nearest = rule.slots[0];
      let bestDist = Math.abs(nearest - clampedDesired);
      for (let i = 1; i < rule.slots.length; i++) {
        const d = Math.abs(rule.slots[i] - clampedDesired);
        if (d < bestDist) {
          bestDist = d;
          nearest = rule.slots[i];
        }
      }
      return {
        allowed: true,
        targetIndex: nearest,
        snapped: true,
        violation: buildViolation(
          VALIDATION_SEVERITY.info,
          ` 已自动吸附到合法位置 #${nearest}。`,
          ` Snapped to nearest valid slot #${nearest}.`
        ),
      };
    }
    return {
      allowed: false,
      targetIndex: fromIndex,
      snapped: false,
      violation: buildViolation(VALIDATION_SEVERITY.warning),
    };
  }

  if (safetyMode === EDIT_SAFETY_MODE.expertWarn) {
    return {
      allowed: false,
      targetIndex: fromIndex,
      snapped: false,
      violation: buildViolation(VALIDATION_SEVERITY.error),
    };
  }

  // freeExperiment
  return {
    allowed: true,
    targetIndex: clampedDesired,
    snapped: false,
    violation: buildViolation(
      VALIDATION_SEVERITY.warning,
      "（自由实验模式已放行该排布）",
      " (Allowed in Free Experiment mode)"
    ),
  };
}
