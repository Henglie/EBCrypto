/*
 * ourSecretTool.js — OurSecret EOF 附加容器取证检测、原始尾部提取与无损载体剥离（cat:'stegoFile'）。
 *
 * 公开数字取证背景：
 * - OurSecret（闭源 Delphi Windows 隐写程序）不在像素 LSB 或变换域系数里修改载体，
 *   而是将原载体文件字节原样保留，在其文件尾（EOF）之后直接拼接私有容器。
 * - 容器起始魔数为固定 4 字节：9E 97 BA 2A，后接 36 字节私有头部元信息，共构成 40 字节头部块；
 *   偏移 +40 字节起为私有加密载荷字节流（高香农熵）。
 *
 * 诚实边界：
 * - OurSecret 未公开其加密算法、填充方式与口令密钥派生（KDF）规范；
 *   本模块绝不伪造或猜测解密算法，仅在纯前端无损执行：
 *   1) inspect        ：全字节扫描 9E 97 BA 2A，识别载体格式、列出全部命中与偏移、剖析 40 字节头部与载荷熵值，
 *                        标记不足 40 字节的截断/疑似误报命中；
 *   2) extractTrailer ：从目标签名偏移至文件尾无损切出原始 OurSecret 附加容器供留证或送原版程序；
 *   3) stripCarrier   ：无损剥除尾部附加容器，逐字节还原原始干净载体文件。
 * - 若需凭口令解密载荷内容，请配合 Windows 本地桥接启动原版程序（oursecretLaunch）。
 *
 * 工程约束：零 UI/DOM/Node 依赖、零外发、纯 LF 换行；hex/base64/魔数嗅探复用 bytesIo.js，
 * 香农熵复用 magic/scorer.js，不重复实现底层字节编解码。
 */
import { register } from "./registry.js";
import { hexToBytes, b64ToBytes, bytesToHex, sniffMagic } from "./bytesIo.js";
import { entropy } from "./magic/scorer.js";

export const OURSECRET_MAGIC = Object.freeze([0x9e, 0x97, 0xba, 0x2a]);
export const OURSECRET_HEADER_SIZE = 40;

const VALID_MODES = Object.freeze(["inspect", "extractTrailer", "stripCarrier"]);
const VALID_INPUT_ENCS = Object.freeze(["auto", "hex", "base64"]);
const HONEST_BOUNDARY_NOTE =
  "OurSecret 为闭源 Windows 私有格式，尚无公开的加密算法与口令 KDF 规范；纯前端仅执行容器取证检测、40 字节头部剖析、原始附加容器提取与原载体无损剥离，口令解密需通过本机 Windows 桥接启动原版程序（oursecretLaunch）。";

function makeError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function toUint8(value) {
  if (value == null) return new Uint8Array(0);
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value);
  throw makeError("OURSECRET_INVALID_INPUT", "输入字节必须是 Uint8Array、ArrayBuffer 或字节数组。");
}

function hexOffset(offset) {
  return "0x" + offset.toString(16).padStart(8, "0");
}

function sniffCarrierFormat(bytes) {
  const magic = sniffMagic(bytes);
  if (!magic) return null;
  if (magic.ext === "riff" && bytes.length >= 12) {
    const sub = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (sub === "WAVE") {
      return { name: "WAV 音频（RIFF/WAVE）", mime: "audio/wav", ext: "wav", src: "RIFF/WAVE" };
    }
    if (sub === "AVI ") {
      return { name: "AVI 视频（RIFF/AVI）", mime: "video/x-msvideo", ext: "avi", src: "RIFF/AVI" };
    }
  }
  return { name: magic.name, mime: magic.mime, ext: magic.ext, src: magic.src };
}

function parseOccurrence(raw, totalHits) {
  const idx = raw === undefined || raw === null || raw === "" ? 0 : Number(raw);
  if (!Number.isInteger(idx) || idx < 0) {
    throw makeError("OURSECRET_INVALID_OCCURRENCE", "目标签名序号必须为非负整数（0 表示末尾最近，1..N 表示指定序号）。");
  }
  if (totalHits > 0 && idx > totalHits) {
    throw makeError(
      "OURSECRET_INVALID_OCCURRENCE",
      `目标签名序号 ${idx} 超出范围（共命中 ${totalHits} 处，允许 0 或 1..${totalHits}）。`
    );
  }
  return idx;
}

function stripDataUrlPrefix(text) {
  if (!/^data:/i.test(text)) return null;
  const comma = text.indexOf(",");
  if (comma < 0) {
    throw makeError("OURSECRET_INVALID_INPUT", "DataURL 缺少逗号分隔符，无法解析 Base64 内容。");
  }
  return text.slice(comma + 1);
}

function decodeInputToBytes(input, params = {}) {
  if (params && params.rawBytes !== undefined && params.rawBytes !== null) {
    return toUint8(params.rawBytes);
  }
  if (input instanceof Uint8Array || input instanceof ArrayBuffer || ArrayBuffer.isView(input)) {
    return toUint8(input);
  }
  const raw = String(input == null ? "" : input).trim();
  if (!raw) return new Uint8Array(0);

  const enc = params && params.inputEnc !== undefined ? params.inputEnc : "auto";
  if (!VALID_INPUT_ENCS.includes(enc)) {
    throw makeError("OURSECRET_INVALID_PARAM", `不支持的输入编码：${String(enc)}`);
  }

  try {
    if (enc === "hex") {
      return hexToBytes(raw.replace(/\s+/g, ""));
    }
    if (enc === "base64") {
      const body = stripDataUrlPrefix(raw);
      return b64ToBytes(body !== null ? body : raw);
    }
    const dataBody = stripDataUrlPrefix(raw);
    if (dataBody !== null) return b64ToBytes(dataBody);
    const compact = raw.replace(/\s+/g, "");
    if (/^[0-9a-fA-F]+$/.test(compact) && compact.length % 2 === 0) {
      return hexToBytes(compact);
    }
    return b64ToBytes(compact);
  } catch (err) {
    if (err && typeof err.code === "string" && err.code.startsWith("OURSECRET_")) throw err;
    throw makeError("OURSECRET_INVALID_INPUT", `输入解码失败（${enc}）：${(err && err.message) || String(err)}`);
  }
}

/**
 * 扫描完整字节流中所有 OurSecret 签名（9E 97 BA 2A）出现位置。
 * 返回升序命中列表（1-based 序号），含载体字节数、尾部字节数与截断判定。
 *
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView|number[]} bytes
 * @returns {Array<{index:number, offset:number, offsetHex:string, carrierBytes:number, trailerBytes:number, headerBytes:number, payloadBytes:number, truncated:boolean}>}
 */
export function findOurSecretSignatures(bytes) {
  const u8 = toUint8(bytes);
  const n = u8.length;
  const hits = [];
  if (n < 4) return hits;
  const m0 = OURSECRET_MAGIC[0];
  const m1 = OURSECRET_MAGIC[1];
  const m2 = OURSECRET_MAGIC[2];
  const m3 = OURSECRET_MAGIC[3];
  for (let i = 0; i <= n - 4; i++) {
    if (u8[i] === m0 && u8[i + 1] === m1 && u8[i + 2] === m2 && u8[i + 3] === m3) {
      const trailerBytes = n - i;
      const truncated = trailerBytes < OURSECRET_HEADER_SIZE;
      hits.push({
        index: hits.length + 1,
        offset: i,
        offsetHex: hexOffset(i),
        carrierBytes: i,
        trailerBytes,
        headerBytes: Math.min(OURSECRET_HEADER_SIZE, trailerBytes),
        payloadBytes: Math.max(0, trailerBytes - OURSECRET_HEADER_SIZE),
        truncated,
      });
    }
  }
  return hits;
}

/**
 * 对输入字节流执行完整 OurSecret 容器取证剖析。
 * 列出所有 9E 97 BA 2A 命中、载体魔数、40 字节头部分解、加密载荷长度与香农熵，
 * 并在存在截断（<40 B）时给出明确标记。
 *
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView|number[]} bytes
 * @param {{occurrence?:number}} [opts]
 */
export function inspectOurSecret(bytes, opts = {}) {
  const u8 = toUint8(bytes);
  const carrierFormat = sniffCarrierFormat(u8);
  const rawHits = findOurSecretSignatures(u8);
  const occIdx = parseOccurrence(opts && opts.occurrence, rawHits.length);

  const occurrences = rawHits.map((hit) => {
    const headerEnd = hit.offset + hit.headerBytes;
    const magicHex = bytesToHex(u8.subarray(hit.offset, hit.offset + 4), { space: true, upper: true });
    const headerBodyHex = hit.headerBytes > 4
      ? bytesToHex(u8.subarray(hit.offset + 4, headerEnd), { space: true, upper: true })
      : "";
    const payloadOffset = hit.truncated ? null : hit.offset + OURSECRET_HEADER_SIZE;
    const payloadSlice = hit.payloadBytes > 0 ? u8.subarray(payloadOffset, u8.length) : null;
    const payloadEntropy = payloadSlice ? Number(entropy(payloadSlice).toFixed(4)) : null;
    const payloadPreviewHex = payloadSlice
      ? bytesToHex(payloadSlice.subarray(0, Math.min(32, payloadSlice.length)), { space: true, upper: true })
      : "";
    const status = hit.truncated ? "truncated" : (hit.payloadBytes > 0 ? "complete" : "header_only");

    return {
      ...hit,
      status,
      headerComplete: !hit.truncated,
      magicHex,
      headerBodyHex,
      payloadOffset,
      payloadOffsetHex: payloadOffset !== null ? hexOffset(payloadOffset) : null,
      payloadEntropy,
      payloadPreviewHex,
    };
  });

  const completeHits = occurrences.filter((x) => !x.truncated).length;
  const truncatedHits = occurrences.length - completeHits;
  const selected = occurrences.length === 0
    ? null
    : (occIdx === 0 ? occurrences[occurrences.length - 1] : occurrences[occIdx - 1]);

  return {
    totalBytes: u8.length,
    magic: "9E 97 BA 2A",
    headerSize: OURSECRET_HEADER_SIZE,
    carrierFormat,
    found: occurrences.length > 0,
    hasCompleteHeader: completeHits > 0,
    totalHits: occurrences.length,
    completeHits,
    truncatedHits,
    selectedOccurrenceIndex: selected ? selected.index : null,
    selectedOccurrence: selected,
    occurrences,
    decryptionSupportedInPureJs: false,
    decryptionNote: HONEST_BOUNDARY_NOTE,
  };
}

/**
 * 从目标签名偏移至文件尾无损提取原始 OurSecret 附加容器字节。
 * idx = 0（默认）选取最靠近 EOF 的末尾命中；idx = 1..N 选取第 idx 处命中。
 *
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView|number[]} bytes
 * @param {number} [idx=0]
 */
export function extractOurSecretTrailer(bytes, idx = 0) {
  const u8 = toUint8(bytes);
  const hits = findOurSecretSignatures(u8);
  const occ = parseOccurrence(idx, hits.length);
  if (!hits.length) {
    throw makeError("OURSECRET_NOT_FOUND", "未在输入中检测到 OurSecret 签名（9E 97 BA 2A），无法提取附加容器。");
  }
  const hit = occ === 0 ? hits[hits.length - 1] : hits[occ - 1];
  const trailer = u8.slice(hit.offset);
  const payloadEntropy = hit.payloadBytes > 0
    ? Number(entropy(trailer.subarray(OURSECRET_HEADER_SIZE)).toFixed(4))
    : null;

  return {
    occurrence: hit.index,
    totalOccurrences: hits.length,
    offset: hit.offset,
    offsetHex: hit.offsetHex,
    carrierBytes: hit.carrierBytes,
    trailerBytes: trailer.length,
    headerBytes: hit.headerBytes,
    payloadBytes: hit.payloadBytes,
    truncated: hit.truncated,
    magicHex: bytesToHex(trailer.subarray(0, 4), { space: true, upper: true }),
    headerBodyHex: hit.headerBytes > 4
      ? bytesToHex(trailer.subarray(4, hit.headerBytes), { space: true, upper: true })
      : "",
    payloadEntropy,
    bytes: trailer,
  };
}

/**
 * 剥除尾部附加的 OurSecret 容器，无损还原偏移 [0, offset) 的干净原始载体字节。
 * idx = 0（默认）按最靠近 EOF 的末尾命中切分；idx = 1..N 按第 idx 处命中切分。
 *
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView|number[]} bytes
 * @param {number} [idx=0]
 */
export function stripOurSecretCarrier(bytes, idx = 0) {
  const u8 = toUint8(bytes);
  const hits = findOurSecretSignatures(u8);
  const occ = parseOccurrence(idx, hits.length);
  if (!hits.length) {
    throw makeError("OURSECRET_NOT_FOUND", "未在输入中检测到 OurSecret 签名（9E 97 BA 2A），无需剥离载体。");
  }
  const hit = occ === 0 ? hits[hits.length - 1] : hits[occ - 1];
  const carrier = u8.slice(0, hit.offset);
  const carrierFormat = sniffCarrierFormat(carrier);

  return {
    occurrence: hit.index,
    totalOccurrences: hits.length,
    offset: hit.offset,
    offsetHex: hit.offsetHex,
    originalBytes: u8.length,
    carrierBytes: carrier.length,
    strippedTrailerBytes: u8.length - hit.offset,
    truncated: hit.truncated,
    carrierFormat,
    bytes: carrier,
  };
}

function formatInspectReport(rep, requestedOccurrence) {
  const lines = [];
  lines.push("OurSecret 容器取证报告");
  lines.push(`文件大小: ${rep.totalBytes} 字节`);
  lines.push(
    rep.carrierFormat
      ? `载体格式: ${rep.carrierFormat.name}（${rep.carrierFormat.src}，.${rep.carrierFormat.ext}）`
      : "载体格式: 未命中已知文件头魔数"
  );
  lines.push(
    `签名命中（9E 97 BA 2A）: ${rep.totalHits} 处（完整 >=40B: ${rep.completeHits}，截断/疑似误报 <40B: ${rep.truncatedHits}）`
  );

  if (!rep.found) {
    lines.push("");
    lines.push("结论: 未检测到 OurSecret EOF 附加容器签名（9E 97 BA 2A）。");
    lines.push("提示: 若文件使用了其他隐写工具，请尝试文件分析流水线或通用尾部剥离（trailerCarve）。");
    return lines.join("\n");
  }

  const selNote = requestedOccurrence === 0
    ? `#${rep.selectedOccurrenceIndex}（默认末尾最近，可避开载体正文偶发碰撞）`
    : `#${rep.selectedOccurrenceIndex}（手动指定）`;
  lines.push(`当前选中命中: ${selNote}`);

  for (const occ of rep.occurrences) {
    const tag = occ.index === rep.selectedOccurrenceIndex ? " [已选中]" : "";
    const statusText = occ.truncated
      ? "截断/疑似误报（剩余不足 40B 头部）"
      : (occ.payloadBytes > 0 ? "完整 40B 头部 + 载荷" : "仅含完整 40B 头部（载荷 0B）");
    lines.push("");
    lines.push(`[#${occ.index}] 偏移 ${occ.offsetHex} (${occ.offset})${tag} — ${statusText}`);
    lines.push(`  载体字节: ${occ.carrierBytes} B | 附加容器: ${occ.trailerBytes} B`);
    lines.push(`  头部 [0..3]  魔数 (4B): ${occ.magicHex}`);
    if (occ.headerBytes > 4) {
      lines.push(`  头部 [4..${occ.headerBytes - 1}] 元信息 (${occ.headerBytes - 4}B): ${occ.headerBodyHex}`);
    } else {
      lines.push("  头部 [4..39] 元信息: （缺失，仅命中 4B 魔数）");
    }
    if (occ.truncated) {
      lines.push(`  [!] 警告: 自该偏移至 EOF 仅余 ${occ.trailerBytes} 字节，不足 OurSecret 40 字节头部长度，可能为截断容器或载体字节偶发碰撞。`);
    } else if (occ.payloadBytes > 0) {
      const entLevel = occ.payloadEntropy >= 7.5
        ? "高熵，符合密文/压缩特征"
        : (occ.payloadEntropy >= 6.0 ? "中高熵" : "偏低熵，可能含填充或短载荷");
      lines.push(
        `  载荷 [40..]  起始 ${occ.payloadOffsetHex} (${occ.payloadOffset}) | 大小 ${occ.payloadBytes} B | 香农熵 ${occ.payloadEntropy.toFixed(4)} bits/byte（${entLevel}）`
      );
      lines.push(`  载荷预览 (前 ${Math.min(32, occ.payloadBytes)}B): ${occ.payloadPreviewHex}${occ.payloadBytes > 32 ? " ..." : ""}`);
    } else {
      lines.push("  载荷 [40..]  0 B（40B 头部之后无加密载荷字节）");
    }
  }

  lines.push("");
  lines.push("边界说明: " + HONEST_BOUNDARY_NOTE);
  return lines.join("\n");
}

function errorResult(code, message, extraJson = {}) {
  return {
    status: "error",
    error: { code, message },
    text: `错误 [${code}]：${message}`,
    json: { ok: false, code, ...extraJson },
  };
}

export function ourSecretRun(input, p = {}) {
  const params = p || {};
  const mode = params.mode === undefined || params.mode === "" ? "inspect" : params.mode;
  if (!VALID_MODES.includes(mode)) {
    return errorResult("OURSECRET_INVALID_MODE", `未知模式：${String(mode)}（可选 inspect / extractTrailer / stripCarrier）。`, { mode: String(mode) });
  }

  let bytes;
  try {
    bytes = decodeInputToBytes(input, params);
  } catch (err) {
    return errorResult(err.code || "OURSECRET_INVALID_INPUT", err.message || String(err), { mode });
  }

  if (bytes.length === 0) {
    return errorResult("OURSECRET_EMPTY_INPUT", "输入为空：请拖入文件或粘贴 Hex / Base64 字节数据。", { mode, totalBytes: 0 });
  }

  if (mode === "inspect") {
    let report;
    try {
      report = inspectOurSecret(bytes, { occurrence: params.occurrence });
    } catch (err) {
      return errorResult(err.code || "OURSECRET_INVALID_OCCURRENCE", err.message || String(err), { mode, totalBytes: bytes.length });
    }
    const requested = params.occurrence === undefined || params.occurrence === null || params.occurrence === ""
      ? 0
      : Number(params.occurrence);
    const warnings = [];
    if (report.truncatedHits > 0) {
      warnings.push(`检测到 ${report.truncatedHits} 处不足 40 字节的截断/疑似误报命中。`);
    }
    return {
      status: "ok",
      text: formatInspectReport(report, requested),
      json: { mode: "inspect", ...report },
      ...(warnings.length ? { warnings } : {}),
    };
  }

  if (mode === "extractTrailer") {
    let res;
    try {
      res = extractOurSecretTrailer(bytes, params.occurrence);
    } catch (err) {
      return errorResult(err.code || "OURSECRET_EXTRACT_ERROR", err.message || String(err), { mode, totalBytes: bytes.length });
    }
    const outName = `oursecret_trailer_${res.offsetHex}.ourse`;
    const warnings = [];
    if (res.truncated) {
      warnings.push(`所选命中 #${res.occurrence} 仅 ${res.trailerBytes} 字节，不足 40 字节完整头部，疑似截断或误报。`);
    }
    const lines = [
      `已提取 OurSecret 原始附加容器（命中 #${res.occurrence}/${res.totalOccurrences}）`,
      `签名偏移: ${res.offsetHex} (${res.offset})`,
      `原载体字节: ${res.carrierBytes} B | 提取容器大小: ${res.trailerBytes} B（头部 ${res.headerBytes} B，载荷 ${res.payloadBytes} B）`,
      `魔数 [0..3]: ${res.magicHex}`,
      res.headerBodyHex ? `头部 [4..${res.headerBytes - 1}]: ${res.headerBodyHex}` : "头部 [4..39]: （缺失）",
      res.payloadEntropy !== null
        ? `载荷香农熵: ${res.payloadEntropy.toFixed(4)} bits/byte`
        : "载荷香农熵: N/A（无有效载荷字节）",
      ...(res.truncated ? ["[!] 警告: 提取区间不足 40 字节完整头部，可能为截断容器或载体偶发签名碰撞。"] : []),
      `导出产物: ${outName}（已按原字节打包供下载）`,
      "",
      "边界说明: " + HONEST_BOUNDARY_NOTE,
    ];
    const { bytes: trailerBytes, ...meta } = res;
    return {
      status: "ok",
      text: lines.join("\n"),
      bytes: trailerBytes,
      files: [{ name: outName, mime: "application/octet-stream", bytes: trailerBytes }],
      json: { mode: "extractTrailer", fileName: outName, decryptionSupportedInPureJs: false, ...meta },
      ...(warnings.length ? { warnings } : {}),
    };
  }

  // mode === "stripCarrier"
  let res;
  try {
    res = stripOurSecretCarrier(bytes, params.occurrence);
  } catch (err) {
    return errorResult(err.code || "OURSECRET_STRIP_ERROR", err.message || String(err), { mode, totalBytes: bytes.length });
  }
  if (res.carrierBytes === 0) {
    return errorResult(
      "OURSECRET_EMPTY_CARRIER",
      `命中 #${res.occurrence} 位于偏移 0x00000000（文件开头），前面无宿主载体字节可剥离。`,
      { mode, totalBytes: bytes.length, occurrence: res.occurrence, offset: 0 }
    );
  }
  const ext = res.carrierFormat ? res.carrierFormat.ext : "bin";
  const mime = res.carrierFormat ? res.carrierFormat.mime : "application/octet-stream";
  const outName = `oursecret_carrier_clean.${ext}`;
  const warnings = [];
  if (res.truncated) {
    warnings.push(`所选命中 #${res.occurrence} 尾部仅 ${res.strippedTrailerBytes} 字节，不足 40 字节完整头部，请核对是否为载体偶发字节碰撞。`);
  }
  const lines = [
    `已无损剥离 OurSecret 附加容器并还原干净载体（命中 #${res.occurrence}/${res.totalOccurrences}）`,
    `切分偏移: ${res.offsetHex} (${res.offset})`,
    `原始文件: ${res.originalBytes} B -> 干净载体: ${res.carrierBytes} B（已移除尾部 ${res.strippedTrailerBytes} B）`,
    res.carrierFormat
      ? `还原载体识别: ${res.carrierFormat.name}（${res.carrierFormat.src}，.${ext}）`
      : "还原载体识别: 未命中已知文件头魔数（按 .bin 导出）",
    ...(res.truncated ? ["[!] 警告: 被移除的尾部不足 40 字节完整头部，请确认未误切载体正文。"] : []),
    `导出产物: ${outName}（逐字节无损还原，可直接下载校验哈希）`,
  ];
  const { bytes: carrierBytes, ...meta } = res;
  return {
    status: "ok",
    text: lines.join("\n"),
    bytes: carrierBytes,
    files: [{ name: outName, mime, bytes: carrierBytes }],
    json: { mode: "stripCarrier", fileName: outName, mime, ...meta },
    ...(warnings.length ? { warnings } : {}),
  };
}

export const OURSECRET_OP = {
  id: "ourSecretTool",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "inspect" },
  actionModes: [
    { when: { mode: "inspect" }, actionKind: "analyze", verbs: { run: "inspect" } },
    { when: { mode: "extractTrailer" }, actionKind: "transform", verbs: { run: "extract" } },
    { when: { mode: "stripCarrier" }, actionKind: "transform", verbs: { run: "convert" } },
  ],
  tags: ["domain:steganography", "purpose:extraction", "data:bytes"],
  cat: "stegoFile",
  name: "OurSecret 容器取证与剥离",
  desc: "扫描 OurSecret EOF 附加容器签名（9E 97 BA 2A）并解析 40 字节头部与载荷熵值，支持无损提取原始附加容器及还原干净载体；私有加密载荷解密需配合原版 Windows 程序（oursecretLaunch）",
  noAuto: true,
  acceptsBytes: true,
  ioPresentation: {
    version: 1,
    input: {
      run: { owner: "operation", defaultView: "text", parameter: "inputEnc" },
    },
  },
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "OurSecret 取证摘要 JSON" },
      { key: "artifact", source: "bytes", format: "bytes", optional: true, label: "提取容器或干净载体字节" },
      { key: "status", source: "status", format: "text", label: "执行状态" },
    ],
  },
  params: [
    {
      key: "mode",
      label: "模式",
      labelKey: "op.ourSecretTool.param.mode",
      type: "select",
      default: "inspect",
      options: [
        { value: "inspect", label: "容器检测与 40B 头部剖析", labelKey: "op.ourSecretTool.param.mode.inspect" },
        { value: "extractTrailer", label: "提取原始 OurSecret 附加容器", labelKey: "op.ourSecretTool.param.mode.extractTrailer" },
        { value: "stripCarrier", label: "剥离附加容器还原干净载体", labelKey: "op.ourSecretTool.param.mode.stripCarrier" },
      ],
    },
    {
      key: "occurrence",
      label: "目标签名序号（0=末尾最近，1..N=指定）",
      labelKey: "op.ourSecretTool.param.occurrence",
      type: "number",
      default: 0,
      min: 0,
      max: 1000,
    },
    {
      key: "inputEnc",
      label: "输入编码（文本输入时）",
      labelKey: "op.ourSecretTool.param.inputEnc",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动（Hex / Base64 / DataURL）", labelKey: "op.ourSecretTool.param.inputEnc.auto" },
        { value: "hex", label: "Hex", labelKey: "op.ourSecretTool.param.inputEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.ourSecretTool.param.inputEnc.base64" },
      ],
    },
  ],
  run: ourSecretRun,
};

register(OURSECRET_OP);

export default {
  OURSECRET_MAGIC,
  OURSECRET_HEADER_SIZE,
  OURSECRET_OP,
  findOurSecretSignatures,
  inspectOurSecret,
  extractOurSecretTrailer,
  stripOurSecretCarrier,
  ourSecretRun,
};
