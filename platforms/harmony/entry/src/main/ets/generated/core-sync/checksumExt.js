/*
 * checksumExt.js — 校验和扩展组（cat:'hash'）。
 *
 * 覆盖：
 * - crcGeneric：通用 CRC（参数化 width/poly/init/refIn/refOut/xorOut），覆盖 CRC-8/16/32
 * - crc16Modbus：CRC-16/MODBUS（poly=0x8005, init=0xFFFF, refIn/out=true, xorOut=0）
 * - crc16CcittTrue：CRC-16/CCITT-FALSE（poly=0x1021, init=0xFFFF, refIn/out=false, xorOut=0）
 * - crc16Arc：CRC-16/ARC（poly=0x8005, init=0x0000, refIn/out=true, xorOut=0）
 * - crc16Xmodem：CRC-16/XMODEM（poly=0x1021, init=0x0000, refIn/out=false, xorOut=0）
 * - fletcher16：Fletcher-16（RFC 905 等）
 * - fletcher32：Fletcher-32（按 16 位字小端，RFC 905）
 * - bsdSum：BSD checksum（16 位寄存器逐字节右旋 1 位后累加，BSD `sum` 命令）
 * - sysvSum：SysV checksum（16-bit sum + 折叠，SysV `sum` 命令）
 *
 * 算法标准：
 * - CRC：宽度位空间内的位运算（width ∈ [8,32]），反射用 reflect 函数。
 * - Fletcher-16：8 位字节流，模 255 累加，输出 (sum2<<8)|sum1。
 * - Fletcher-32：16 位字（小端），模 65535 累加，输出 (sum2<<16)|sum1。
 * - BSD sum：crc = (crc>>1) + ((crc&1)<<15) + b，16 位截断。
 * - SysV sum：累加 + 16 位折叠。
 *
 * 红线：
 * - CRC 多项式/初值照抄 CRC Catalog（reveng.com）不编造。
 * - 纯算法无外部依赖；输入 UTF-8 → 字节流。
 * - 全部 run 单向，输出十六进制（部分附加十进制）。
 */
import { register } from "./registry.js";

// ============ 通用工具 ============
// hex 严格解析：要求非空、纯 hex、偶数长度，否则抛语义化错误（不静默剥非 hex 字符）。
function parseHexStrict(t) {
  if (t.length === 0) {
    throw new Error("hex 输入为空（去除 0x 前缀后无内容）");
  }
  const bad = t.match(/[^0-9a-fA-F]/);
  if (bad) {
    throw new Error("hex 输入含非法字符（仅允许 0-9a-fA-F，不允许空格/分隔符）：" + t);
  }
  if (t.length % 2 !== 0) {
    throw new Error("hex 输入长度须为偶数（每字节 2 个 hex 字符），实际长度 " + t.length + "：" + t);
  }
  const out = [];
  for (let i = 0; i < t.length; i += 2) {
    out.push(parseInt(t.substr(i, 2), 16));
  }
  return new Uint8Array(out);
}

// 输入编码：inputMode ∈ text|hex|auto（默认 auto，与历史行为逐字节一致）。
//  - auto：纯 hex（0x 前缀，或偶数长度 ≥2 的纯 hex）按字节解，否则 UTF-8（兼容红线，勿改）。
//  - text：强制按 UTF-8 文本解释（纯 hex 串也当文本）。
//  - hex：强制按 hex 解；非法输入显式抛错，不静默剥离。
function strToBytes(s, inputMode) {
  const mode = inputMode == null ? "auto" : String(inputMode);
  const t = String(s).trim();
  if (mode === "text") {
    return new TextEncoder().encode(s);
  }
  if (mode === "hex") {
    const body = /^0[xX]/.test(t) ? t.slice(2) : t;
    return parseHexStrict(body);
  }
 // auto：与旧实现逐字节一致
  if (/^0x[0-9a-fA-F]+$/.test(t)) {
    const hex = t.slice(2);
    const out = [];
    for (let i = 0; i < hex.length; i += 2) {
      out.push(parseInt(hex.substr(i, 2), 16));
    }
    return new Uint8Array(out);
  }
  if (/^[0-9a-fA-F]+$/.test(t) && t.length % 2 === 0 && t.length >= 2) {
 // 纯 hex 字符串（偶数长度 ≥2）当 hex 解
    const out = [];
    for (let i = 0; i < t.length; i += 2) {
      out.push(parseInt(t.substr(i, 2), 16));
    }
    return new Uint8Array(out);
  }
  return new TextEncoder().encode(s);
}

/** 取 acceptsBytes 真字节通道（params.rawBytes）；无则 null。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}
/** 视图 text 模式字节与文本同构时让位给文本层；真字节原样优先。 */
function rawBytesOrNull(p, text) {
  const b = rawBytesOf(p);
  if (!b) return null;
  const t = new TextEncoder().encode(String(text == null ? "" : text));
  if (b.length === t.length) {
    let same = true;
    for (let i = 0; i < b.length; i++) if (b[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return b;
}

function parseHexOrDec(s) {
 // 解析数字（支持 0x 前缀十六进制 / 十进制）
  const t = String(s).trim();
  if (/^0x[0-9a-fA-F]+$/.test(t)) return parseInt(t.slice(2), 16);
  if (/^\d+$/.test(t)) {
    const n = Number(t);
    if (n <= 0xFFFFFFFF) return n;
    return Number(t);
  }
  throw new Error("非法数字（支持十进制或 0x 十六进制）：" + s);
}

// ============ 反射函数 ============
function reflect8(b) {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    if (b & (1 << i)) r |= (1 << (7 - i));
  }
  return r & 0xff;
}
function reflect(v, width) {
  let r = 0;
  for (let i = 0; i < width; i++) {
    if (v & (1 << i)) r |= (1 << (width - 1 - i));
  }
  return r;
}

// ============ 通用 CRC 计算 ============
// 参数：{ width, poly, init, refIn, refOut, xorOut }
// width ∈ [8, 32]
function crcCompute(bytes, opts) {
  const width = opts.width;
  if (width < 8 || width > 32) throw new Error("CRC width 须 ∈ [8,32]，得到 " + width);
  const mask = (width === 32) ? 0xFFFFFFFF : ((1 << width) - 1);
  const highBit = 1 << (width - 1);
  let crc = opts.init & mask;
  const poly = opts.poly & mask;
  for (const b of bytes) {
    const byte = opts.refIn ? reflect8(b) : b;
    crc ^= (byte << (width - 8)) & mask;
    for (let i = 0; i < 8; i++) {
      if (crc & highBit) {
        crc = ((crc << 1) ^ poly) & mask;
      } else {
        crc = (crc << 1) & mask;
      }
    }
  }
  if (opts.refOut) crc = reflect(crc, width);
  return (crc ^ opts.xorOut) & mask;
}

// ============ Fletcher-16 ============
function fletcher16(bytes) {
  let sum1 = 0, sum2 = 0;
  for (const b of bytes) {
    sum1 = (sum1 + b) % 255;
    sum2 = (sum2 + sum1) % 255;
  }
  return ((sum2 << 8) | sum1) & 0xFFFF;
}

// ============ Fletcher-8（按字节模 15，两个 4 位和拼成 8 位） ============
function fletcher8(bytes) {
  let sum1 = 0, sum2 = 0;
  for (const b of bytes) {
    sum1 = (sum1 + b) % 0xF;
    sum2 = (sum2 + sum1) % 0xF;
  }
  return ((sum2 << 4) | sum1) & 0xFF;
}

// ============ Fletcher-64（32 位字小端，模 2^32-1） ============
// 用 BigInt 累加：32 位字相加会超出 Number 的安全位运算范围。
function fletcher64(bytes) {
  const MOD = 0xFFFFFFFFn;
  let sum1 = 0n, sum2 = 0n;
  const n = bytes.length;
  let i = 0;
  for (; i + 3 < n; i += 4) {
    const word = BigInt(bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24)) & 0xFFFFFFFFn;
    sum1 = (sum1 + word) % MOD;
    sum2 = (sum2 + sum1) % MOD;
  }
 // 尾部不足 4 字节：按大端拼余下字节（与权威源一致）
  if (i < n) {
    let last = 0n;
    for (let k = 0; k < n - i; k++) {
      last = (last << 8n) | BigInt(bytes[n - 1 - k]);
    }
    sum1 = (sum1 + last) % MOD;
    sum2 = (sum2 + sum1) % MOD;
  }
  return (sum2 << 32n) | sum1;
}

// ============ Fletcher-32（16 位字小端） ============
function fletcher32(bytes) {
  let sum1 = 0, sum2 = 0;
  const MOD = 65535;
  const n = bytes.length;
  const even = n - (n % 2); // 处理偶数个字节
  let i = 0;
  while (i < even) {
    const word = bytes[i] | (bytes[i + 1] << 8);
    sum1 = (sum1 + word) % MOD;
    sum2 = (sum2 + sum1) % MOD;
    i += 2;
  }
 // 奇数尾字节补 0
  if (i < n) {
    const word = bytes[i];
    sum1 = (sum1 + word) % MOD;
    sum2 = (sum2 + sum1) % MOD;
  }
 // 标准输出：sum2 高 16 位 + sum1 低 16 位
  const r = ((sum2 << 16) | sum1) >>> 0;
  return r;
}

// ============ BSD sum ============
function bsdSum(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc = (crc >> 1) + ((crc & 1) << 15) + b;
    crc = crc & 0xFFFF;
  }
  return crc & 0xFFFF;
}

// ============ SysV sum ============
function sysvSum(bytes) {
  let s = 0;
  for (const b of bytes) {
    s += b;
  }
  s = (s & 0xFFFF) + (s >>> 16);
  s = (s & 0xFFFF) + (s >>> 16);
  return s & 0xFFFF;
}

// ============ 格式化输出 ============
function toHex(n, width) {
 // width = CRC 位宽 → hex 字符数
  const chars = Math.ceil(width / 4);
 // >>> 0 把 32 位有符号整数转无符号（修复 CRC-32 负数 hex 问题）
  return (n >>> 0).toString(16).toUpperCase().padStart(chars, "0");
}

// ============ 通用 CRC 损坏定位与纠错（1 字节 / 限长 2 字节） ============
const CRC_ALIAS_MAP = {
  "crc-16/modbus": "crc16Modbus",
  "crc16/modbus": "crc16Modbus",
  "crc16modbus": "crc16Modbus",
  "crc-16/ccitt-false": "crc16CcittFalse",
  "crc16/ccitt-false": "crc16CcittFalse",
  "crc16ccittfalse": "crc16CcittFalse",
  "crc16ccitttrue": "crc16CcittFalse",
  "crc-16/arc": "crc16Arc",
  "crc16/arc": "crc16Arc",
  "crc16arc": "crc16Arc",
  "crc-16/xmodem": "crc16Xmodem",
  "crc16/xmodem": "crc16Xmodem",
  "crc16xmodem": "crc16Xmodem",
  "crc-32": "crc32",
  "crc-32/iso-hdlc": "crc32",
  "crc32": "crc32",
  "crc-32c": "crc32c",
  "crc-32/iscsi": "crc32c",
  "crc-32/castagnoli": "crc32c",
  "crc32c": "crc32c",
};

function resolveCrcOptsForFix(opts = {}) {
  const keyRaw = opts.preset || opts.algorithm;
  if (keyRaw && String(keyRaw).toLowerCase() !== "custom") {
    if (CRC_PRESET_MAP[keyRaw]) return { ...CRC_PRESET_MAP[keyRaw] };
    const mapped = CRC_ALIAS_MAP[String(keyRaw).trim().toLowerCase()];
    if (mapped && CRC_PRESET_MAP[mapped]) return { ...CRC_PRESET_MAP[mapped] };
    if (opts.width == null && opts.poly == null) {
      throw new Error("未知 CRC 预设：" + keyRaw);
    }
  }
  const width = Math.floor(Number(opts.width != null ? opts.width : 16));
  if (!Number.isInteger(width) || width < 8 || width > 32) {
    throw new Error("CRC 纠错位宽须为 8..32，得到 " + width);
  }
  return {
    width,
    poly: typeof opts.poly === "number" ? opts.poly : parseHexOrDec(opts.poly != null ? opts.poly : "0x1021"),
    init: typeof opts.init === "number" ? opts.init : parseHexOrDec(opts.init != null ? opts.init : "0xFFFF"),
    refIn: Boolean(opts.refIn),
    refOut: Boolean(opts.refOut),
    xorOut: typeof opts.xorOut === "number" ? opts.xorOut : parseHexOrDec(opts.xorOut != null ? opts.xorOut : "0x0000"),
  };
}

function bytesToHexLower(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

function parseFixInputBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) return Uint8Array.from(input);
  const s = String(input ?? "").trim();
  if (!s) throw new Error("CRC 纠错输入为空");
  const stripped = s.replace(/^0[xX]/, "").replace(/\s+/g, "");
  if (/^[0-9a-fA-F]+$/.test(stripped) && stripped.length % 2 === 0) {
    return parseHexStrict(stripped);
  }
  return new TextEncoder().encode(String(input));
}

function encodeCrcBytes(val, crcBytes, endian) {
  const out = new Uint8Array(crcBytes);
  const u = val >>> 0;
  if (endian === "le") {
    for (let i = 0; i < crcBytes; i++) out[i] = (u >>> (i * 8)) & 0xff;
  } else {
    for (let i = 0; i < crcBytes; i++) out[crcBytes - 1 - i] = (u >>> (i * 8)) & 0xff;
  }
  return out;
}

function decodeCrcBytes(bytes, offset, crcBytes, endian) {
  let v = 0;
  if (endian === "le") {
    for (let i = crcBytes - 1; i >= 0; i--) v = ((v << 8) | bytes[offset + i]) >>> 0;
  } else {
    for (let i = 0; i < crcBytes; i++) v = ((v << 8) | bytes[offset + i]) >>> 0;
  }
  return v >>> 0;
}

function buildShiftZeroTable(width, poly, mask, highBit) {
  const table = new Uint32Array(256);
  const shift = width - 8;
  for (let b = 0; b < 256; b++) {
    let crc = ((b << shift) & mask) >>> 0;
    for (let i = 0; i < 8; i++) {
      if (crc & highBit) crc = (((crc << 1) ^ poly) & mask) >>> 0;
      else crc = ((crc << 1) & mask) >>> 0;
    }
    table[b] = crc;
  }
  return table;
}

/**
 * 通用 CRC 单字节（及限长双字节）损坏定位与纠错。
 * 利用 CRC 在 GF(2) 上的线性性在 O(256·L) 内定位所有候选并逐一用 crcCompute 复验。
 *
 * @param {Uint8Array|string} input 完整数据包（payload + 尾校验）或纯 payload（配合 targetCrc）
 * @param {object} [opts]
 *   - preset/algorithm: 预设名（如 "crc16CcittFalse" / "CRC-16/CCITT-FALSE" / "crc32"）
 *   - width/poly/init/refIn/refOut/xorOut: 自定义 CRC 参数
 *   - targetCrc: 可选显式期望 CRC（十进制/0x/hex 串或整数）；留空则取末尾 ceil(width/8) 字节
 *   - endian: "be"（默认大端）| "le"（小端）
 *   - maxErrors: 1（默认单字节）| 2（限长双字节）
 *   - maxLen: 长度护栏（默认 1B=4096, 2B=256）
 *   - maxCandidates: 最大返回候选数（默认 100）
 *   - includeCrcBytes: 尾校验内嵌时是否同时检查校验字节自身损坏（默认 true）
 */
function crcErrorFix(input, opts = {}) {
  const bytes = parseFixInputBytes(input);
  const crcOpts = resolveCrcOptsForFix(opts);
  const width = crcOpts.width;
  const mask = (width === 32) ? 0xFFFFFFFF : ((1 << width) - 1);
  const highBit = (1 << (width - 1)) >>> 0;
  const crcBytes = Math.ceil(width / 8);
  const endian = String(opts.endian || "be").toLowerCase() === "le" ? "le" : "be";
  const maxErrors = Number(opts.maxErrors) === 2 ? 2 : 1;
  const maxLen = Number.isInteger(opts.maxLen) && opts.maxLen > 0
    ? opts.maxLen
    : (maxErrors === 2 ? 256 : 4096);
  const maxCandidates = Number.isInteger(opts.maxCandidates) && opts.maxCandidates > 0 ? opts.maxCandidates : 100;
  const includeCrcBytes = opts.includeCrcBytes !== false;

  const hasExplicitTarget = opts.targetCrc !== undefined && opts.targetCrc !== null && String(opts.targetCrc).trim() !== "";
  let payload;
  let targetCrc;
  let hasEmbeddedCrc = false;
  if (hasExplicitTarget) {
    payload = bytes;
    if (typeof opts.targetCrc === "number") {
      targetCrc = (opts.targetCrc & mask) >>> 0;
    } else {
      const ts = String(opts.targetCrc).trim();
      const parsed = /^0[xX][0-9a-fA-F]+$/.test(ts)
        ? parseInt(ts.slice(2), 16)
        : (/^[0-9a-fA-F]+$/.test(ts) ? parseInt(ts, 16) : parseHexOrDec(ts));
      targetCrc = (parsed & mask) >>> 0;
    }
  } else {
    if (bytes.length <= crcBytes) {
      throw new Error(`数据包长度 (${bytes.length}B) 须大于 CRC 字节宽度 (${crcBytes}B)`);
    }
    hasEmbeddedCrc = true;
    payload = bytes.subarray(0, bytes.length - crcBytes);
    targetCrc = (decodeCrcBytes(bytes, bytes.length - crcBytes, crcBytes, endian) & mask) >>> 0;
  }

  if (payload.length > maxLen) {
    throw new Error(`Payload 长度 (${payload.length}B) 超过 ${maxErrors} 字节纠错长度护栏 (${maxLen}B)`);
  }

  const actualCrc = (crcCompute(payload, crcOpts) & mask) >>> 0;
  const syndrome = ((actualCrc ^ targetCrc) & mask) >>> 0;
  const targetCrcHex = toHex(targetCrc, width).toLowerCase();
  const actualCrcHex = toHex(actualCrc, width).toLowerCase();

  if (syndrome === 0) {
    return {
      valid: true,
      crcWidth: width,
      crcBytes,
      endian,
      hasEmbeddedCrc,
      targetCrc,
      targetCrcHex,
      actualCrc,
      actualCrcHex,
      maxErrors,
      truncated: false,
      candidates: [],
      payloadHex: bytesToHexLower(payload),
      fullHex: bytesToHexLower(bytes),
    };
  }

  const shiftZeroTable = buildShiftZeroTable(width, crcOpts.poly & mask, mask, highBit);
  const shiftW = width - 8;
  const payloadLen = payload.length;
  const candidates = [];
  let truncated = false;

  const pushCandidate = (fixes) => {
    if (candidates.length >= maxCandidates) { truncated = true; return false; }
    const fixedBytes = new Uint8Array(bytes);
    for (const f of fixes) fixedBytes[f.offset] = f.newByte;
    const fixedPayload = hasEmbeddedCrc ? fixedBytes.subarray(0, payloadLen) : fixedBytes;
    const expected = hasEmbeddedCrc
      ? (decodeCrcBytes(fixedBytes, payloadLen, crcBytes, endian) & mask) >>> 0
      : targetCrc;
    const verify = (crcCompute(fixedPayload, crcOpts) & mask) >>> 0;
    if (verify !== expected) return true;
    const sortedFixes = fixes.slice().sort((a, b) => a.offset - b.offset);
    candidates.push({
      errors: sortedFixes.length,
      offset: sortedFixes[0].offset,
      oldByte: sortedFixes[0].oldByte,
      newByte: sortedFixes[0].newByte,
      inChecksum: sortedFixes.some((f) => f.inChecksum),
      fixes: sortedFixes,
      fixedBytes,
      fixedHex: bytesToHexLower(fixedBytes),
      payloadBytes: fixedPayload.slice(),
      payloadHex: bytesToHexLower(fixedPayload),
      crcHex: toHex(verify, width).toLowerCase(),
    });
    return candidates.length < maxCandidates;
  };

  // 线性基：对每个 payload 位置计算 8 个比特基对最终 CRC 的异或贡献
  const basisRaw = new Uint32Array(8);
  const basisOut = new Uint32Array(8);
  const eff = new Uint32Array(256);
  // 若 maxErrors===2，按位置逆序维护 meet-in-the-middle 映射表
  const mitmMap = maxErrors === 2 ? new Map() : null;

  for (let bit = 0; bit < 8; bit++) {
    const d = 1 << bit;
    const inp = crcOpts.refIn ? reflect8(d) : d;
    basisRaw[bit] = shiftZeroTable[inp];
  }

  const posEffects = maxErrors === 2 ? new Array(payloadLen) : null;

  for (let pos = payloadLen - 1; pos >= 0; pos--) {
    for (let bit = 0; bit < 8; bit++) {
      basisOut[bit] = crcOpts.refOut ? ((reflect(basisRaw[bit], width) & mask) >>> 0) : basisRaw[bit];
    }
    eff[0] = 0;
    for (let bit = 0; bit < 8; bit++) {
      const step = 1 << bit;
      const bVal = basisOut[bit];
      for (let k = 0; k < step; k++) eff[step | k] = (eff[k] ^ bVal) >>> 0;
    }

    // 1 字节 payload 损坏匹配
    for (let d = 1; d < 256; d++) {
      if (eff[d] === syndrome) {
        const oldByte = payload[pos];
        pushCandidate([{ offset: pos, oldByte, newByte: oldByte ^ d, inChecksum: false }]);
        if (truncated) break;
      }
    }

    if (maxErrors === 2) {
      posEffects[pos] = new Uint32Array(eff);
    }

    // 推进 8 个基向量一字节（乘 x^8 mod poly）
    if (pos > 0) {
      for (let bit = 0; bit < 8; bit++) {
        const cur = basisRaw[bit];
        basisRaw[bit] = ((((cur << 8) & mask) ^ shiftZeroTable[(cur >>> shiftW) & 0xff]) & mask) >>> 0;
      }
    }
  }

  // 1 字节尾校验损坏检查
  if (hasEmbeddedCrc && includeCrcBytes && !truncated) {
    const actualBytes = encodeCrcBytes(actualCrc, crcBytes, endian);
    const storedBytes = bytes.subarray(payloadLen);
    const diffs = [];
    for (let i = 0; i < crcBytes; i++) {
      if (actualBytes[i] !== storedBytes[i]) {
        diffs.push({ offset: payloadLen + i, oldByte: storedBytes[i], newByte: actualBytes[i], inChecksum: true });
      }
    }
    if (diffs.length === 1) pushCandidate(diffs);
  }

  // 2 字节损坏（Meet-in-the-Middle：2B payload / 1B payload + 1B CRC / 2B CRC）
  if (maxErrors === 2 && !truncated) {
    // 2a: 2 字节都在 payload 中
    for (let pos = payloadLen - 1; pos >= 0 && !truncated; pos--) {
      const curEff = posEffects[pos];
      for (let d = 1; d < 256 && !truncated; d++) {
        const need = ((syndrome ^ curEff[d]) & mask) >>> 0;
        const list = mitmMap.get(need);
        if (list) {
          const old1 = payload[pos];
          const new1 = old1 ^ d;
          for (let li = 0; li < list.length; li++) {
            const p2 = list[li];
            const old2 = payload[p2.pos];
            if (!pushCandidate([
              { offset: pos, oldByte: old1, newByte: new1, inChecksum: false },
              { offset: p2.pos, oldByte: old2, newByte: old2 ^ p2.d, inChecksum: false },
            ])) break;
          }
        }
      }
      for (let d = 1; d < 256; d++) {
        const key = curEff[d];
        let arr = mitmMap.get(key);
        if (!arr) { arr = []; mitmMap.set(key, arr); }
        arr.push({ pos, d });
      }
    }

    // 2b: 1 字节在 payload + 1 字节在尾校验
    if (hasEmbeddedCrc && includeCrcBytes && !truncated) {
      const storedBytes = bytes.subarray(payloadLen);
      for (let ci = 0; ci < crcBytes && !truncated; ci++) {
        const bitShift = endian === "le" ? ci * 8 : (crcBytes - 1 - ci) * 8;
        for (let cd = 1; cd < 256 && !truncated; cd++) {
          const crcDelta = ((cd << bitShift) & mask) >>> 0;
          if (crcDelta === 0) continue;
          const need = ((syndrome ^ crcDelta) & mask) >>> 0;
          const list = mitmMap.get(need);
          if (list) {
            const oldC = storedBytes[ci];
            const newC = oldC ^ cd;
            for (let li = 0; li < list.length; li++) {
              const p1 = list[li];
              const old1 = payload[p1.pos];
              if (!pushCandidate([
                { offset: p1.pos, oldByte: old1, newByte: old1 ^ p1.d, inChecksum: false },
                { offset: payloadLen + ci, oldByte: oldC, newByte: newC, inChecksum: true },
              ])) break;
            }
          }
        }
      }

      // 2c: 2 字节都在尾校验
      if (!truncated) {
        const actualBytes = encodeCrcBytes(actualCrc, crcBytes, endian);
        const diffs = [];
        for (let i = 0; i < crcBytes; i++) {
          if (actualBytes[i] !== storedBytes[i]) {
            diffs.push({ offset: payloadLen + i, oldByte: storedBytes[i], newByte: actualBytes[i], inChecksum: true });
          }
        }
        if (diffs.length === 2) pushCandidate(diffs);
      }
    }
  }

  // 按错误字节数升序、首偏移升序排序
  candidates.sort((a, b) => (a.errors - b.errors) || (a.offset - b.offset) || (a.newByte - b.newByte));

  return {
    valid: false,
    crcWidth: width,
    crcBytes,
    endian,
    hasEmbeddedCrc,
    targetCrc,
    targetCrcHex,
    actualCrc,
    actualCrcHex,
    maxErrors,
    truncated,
    candidates,
  };
}

function formatCrcFixReport(res, label) {
  const lines = [
    `=== CRC 损坏定位与纠错 (${label}, width=${res.crcWidth}, endian=${res.endian}, maxErrors=${res.maxErrors}) ===`,
    `期望 CRC: 0x${res.targetCrcHex} | 实算 CRC: 0x${res.actualCrcHex}`,
  ];
  if (res.valid) {
    lines.push("✓ 校验完全通过（0 字节损坏），无需修复。");
    lines.push(`Payload Hex: ${res.payloadHex}`);
    return lines.join("\n");
  }
  lines.push(`匹配候选数: ${res.candidates.length}${res.truncated ? "（已达上限截断）" : ""}`);
  if (res.candidates.length === 0) {
    lines.push("✗ 未找到符合条件的单/双字节修复方案（可能损坏超过限定字节数，或 CRC 参数/字节序不匹配）。");
    return lines.join("\n");
  }
  lines.push("");
  res.candidates.forEach((c, idx) => {
    const desc = c.fixes.map((f) => {
      const o = f.oldByte.toString(16).padStart(2, "0");
      const n = f.newByte.toString(16).padStart(2, "0");
      return `offset=${f.offset}${f.inChecksum ? "(CRC)" : ""}: 0x${o} -> 0x${n}`;
    }).join(" ; ");
    lines.push(`[#${idx + 1}] (${c.errors}B) ${desc}`);
    lines.push(`  Payload Hex: ${c.payloadHex}`);
    lines.push(`  Full Hex:    ${c.fixedHex}`);
    lines.push(`  Verified CRC: 0x${c.crcHex}`);
  });
  return lines.join("\n");
}

// ============ 注册 op ============

// 1. crcGeneric：通用 CRC（参数化 width/poly/init/refIn/refOut/xorOut）
const CRC_PRESETS = [
  { value: "custom", label: "自定义" },
  { value: "crc16Modbus", label: "CRC-16/MODBUS (poly=0x8005,init=0xFFFF,ref)" },
  { value: "crc16CcittFalse", label: "CRC-16/CCITT-FALSE (poly=0x1021,init=0xFFFF,noref)" },
  { value: "crc16Arc", label: "CRC-16/ARC (poly=0x8005,init=0x0000,ref)" },
  { value: "crc16Xmodem", label: "CRC-16/XMODEM (poly=0x1021,init=0x0000,noref)" },
  { value: "crc32", label: "CRC-32/ISO-HDLC (poly=0x04C11DB7,init=0xFFFFFFFF,ref,xor=0xFFFFFFFF)" },
  { value: "crc32c", label: "CRC-32C (poly=0x1EDC6F41,init=0xFFFFFFFF,ref,xor=0xFFFFFFFF)" },
];
const CRC_PRESET_MAP = {
  crc16Modbus: { width: 16, poly: 0x8005, init: 0xFFFF, refIn: true, refOut: true, xorOut: 0x0000 },
  crc16CcittFalse: { width: 16, poly: 0x1021, init: 0xFFFF, refIn: false, refOut: false, xorOut: 0x0000 },
  crc16Arc: { width: 16, poly: 0x8005, init: 0x0000, refIn: true, refOut: true, xorOut: 0x0000 },
  crc16Xmodem: { width: 16, poly: 0x1021, init: 0x0000, refIn: false, refOut: false, xorOut: 0x0000 },
  crc32: { width: 32, poly: 0x04C11DB7, init: 0xFFFFFFFF, refIn: true, refOut: true, xorOut: 0xFFFFFFFF },
  crc32c: { width: 32, poly: 0x1EDC6F41, init: 0xFFFFFFFF, refIn: true, refOut: true, xorOut: 0xFFFFFFFF },
};

register({
  id: "crcGeneric",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"],
  actionModes: [{"when":{"mode":"all"},"verbs":{"run":"hashAll"}}], cat: "hash", name: "通用 CRC（参数化）",
  desc: "CRC 通用计算与单/双字节损坏定位纠错（width/poly/init/refIn/refOut/xorOut 可配置，含 CRC-16/CRC-32 常用预设）。",
  params: [
    { key: "mode", label: "模式", type: "select", default: "single", options: [
      { value: "single", label: "单预设（原有模式）" },
      { value: "all", label: "全部预设" },
      { value: "fix1Byte", label: "单字节损坏定位与纠错 (1B)" },
      { value: "fix2Byte", label: "双字节损坏定位与纠错 (限长 ≤256B)" },
    ] },
    { key: "includeNames", label: "全预设：包含名称", type: "bool", default: true },
    { key: "preset", label: "预设", type: "select", default: "crc16Modbus", options: CRC_PRESETS },
    { key: "width", label: "位宽（8/16/32，自定义时生效）", type: "number", default: 16, placeholder: "8/16/32" },
    { key: "poly", label: "多项式（0x 十六进制）", type: "text", default: "0x8005", placeholder: "如 0x1021" },
    { key: "init", label: "初值（0x 十六进制）", type: "text", default: "0xFFFF", placeholder: "如 0xFFFF" },
    { key: "refIn", label: "输入反射", type: "bool", default: true },
    { key: "refOut", label: "输出反射", type: "bool", default: true },
    { key: "xorOut", label: "输出异或（0x 十六进制）", type: "text", default: "0x0000", placeholder: "如 0x0000" },
    { key: "endian", label: "尾校验字节序（纠错模式）", type: "select", default: "be", options: [
      { value: "be", label: "大端 (Big-Endian)" },
      { value: "le", label: "小端 (Little-Endian)" },
    ] },
    { key: "targetCrc", label: "目标 CRC（纠错模式可选，留空取末尾字节）", type: "text", default: "", placeholder: "如 0x2912；留空则取数据包末尾 2B/4B" },
  ],
  run: function (t, p) {
    const raw = rawBytesOrNull(p, t);
    if (p && (p.mode === "fix1Byte" || p.mode === "fix2Byte")) {
      const inputBytes = raw != null ? raw : parseFixInputBytes(t);
      const fixRes = crcErrorFix(inputBytes, {
        preset: p.preset,
        width: p.width,
        poly: p.poly,
        init: p.init,
        refIn: p.refIn,
        refOut: p.refOut,
        xorOut: p.xorOut,
        endian: p.endian || "be",
        targetCrc: p.targetCrc,
        maxErrors: p.mode === "fix2Byte" ? 2 : 1,
      });
      const label = (p.preset && p.preset !== "custom") ? p.preset : `custom-${fixRes.crcWidth}`;
      return formatCrcFixReport(fixRes, label);
    }
    const bytes = raw != null ? raw : strToBytes(t);
    if (p && p.mode === "all") {
      const names = Object.keys(CRC_PRESET_MAP);
      return names.map((name) => {
        const o = CRC_PRESET_MAP[name];
        const v = crcCompute(bytes, o);
        return (p.includeNames === false ? "" : name + ": ") + toHex(v, o.width);
      }).join("\n");
    }
    let opts;
    if (p.preset && p.preset !== "custom" && CRC_PRESET_MAP[p.preset]) {
      opts = CRC_PRESET_MAP[p.preset];
    } else {
      const width = Math.floor(Number(p.width) || 16);
      opts = {
        width: width,
        poly: parseHexOrDec(p.poly != null ? p.poly : "0x8005"),
        init: parseHexOrDec(p.init != null ? p.init : "0xFFFF"),
        refIn: p.refIn !== false,
        refOut: p.refOut !== false,
        xorOut: parseHexOrDec(p.xorOut != null ? p.xorOut : "0x0000"),
      };
    }
    const crc = crcCompute(bytes, opts);
    return toHex(crc, opts.width) + "  // " + crc + " (width=" + opts.width + ")";
  },
});

// 2. crc16Modbus：CRC-16/MODBUS
register({
  id: "crc16Modbus",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], family: "crc", familyLabel: "modbus", cat: "hash", name: "CRC-16/MODBUS",
  desc: "CRC-16/MODBUS（poly=0x8005, init=0xFFFF, refIn/refOut=true, xorOut=0x0000，Modbus RTU 用）",
  params: [],
  run: function (t) {
    const crc = crcCompute(strToBytes(t), CRC_PRESET_MAP.crc16Modbus);
    return toHex(crc, 16) + "  // " + crc;
  },
});

// 3. crc16CcittTrue：CRC-16/CCITT-FALSE
register({
  id: "crc16CcittTrue",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], family: "crc", familyLabel: "ccittfalse", cat: "hash", name: "CRC-16/CCITT-FALSE",
  desc: "CRC-16/CCITT-FALSE（poly=0x1021, init=0xFFFF, refIn/refOut=false, xorOut=0x0000）",
  params: [],
  run: function (t) {
    const crc = crcCompute(strToBytes(t), CRC_PRESET_MAP.crc16CcittFalse);
    return toHex(crc, 16) + "  // " + crc;
  },
});

// 4. crc16Arc：CRC-16/ARC
register({
  id: "crc16Arc",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], family: "crc", familyLabel: "arc", cat: "hash", name: "CRC-16/ARC",
  desc: "CRC-16/ARC（poly=0x8005, init=0x0000, refIn/refOut=true, xorOut=0x0000，LHA/ARC 用）",
  params: [],
  run: function (t) {
    const crc = crcCompute(strToBytes(t), CRC_PRESET_MAP.crc16Arc);
    return toHex(crc, 16) + "  // " + crc;
  },
});

// 5. crc16Xmodem：CRC-16/XMODEM
register({
  id: "crc16Xmodem",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], family: "crc", familyLabel: "xmodem", cat: "hash", name: "CRC-16/XMODEM",
  desc: "CRC-16/XMODEM（poly=0x1021, init=0x0000, refIn/refOut=false, xorOut=0x0000，XMODEM 协议用）",
  params: [],
  run: function (t) {
    const crc = crcCompute(strToBytes(t), CRC_PRESET_MAP.crc16Xmodem);
    return toHex(crc, 16) + "  // " + crc;
  },
});

// 6. fletcher（16/32 合并）
register({
  id: "fletcher",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], cat: "hash", name: "Fletcher", acceptsBytes: true,
  desc: "Fletcher 校验和（位宽可选 8/16/32/64；8 位模 15，16 位按字节流模 255，32 位按 16 位字小端模 65535，64 位按 32 位字小端模 2^32-1）。输入模式 inputMode：auto（默认，纯 hex 偶数长度按字节解，否则 UTF-8）/ text（强制 UTF-8）/ hex（强制十六进制，非法输入报错）",
  params: [
    { key: "bits", label: "输出位数", type: "select", default: 16, options: [
      { value: 8, label: "8" },
      { value: 16, label: "16" },
      { value: 32, label: "32" },
      { value: 64, label: "64" },
    ] },
  ],
  run: function (t, p) {
  if (p && p.inputMode != null && String(p.inputMode).toLowerCase() !== "auto") {
    throw new Error("inputMode 该参数已废弃，请改用输入视图");
  }
    const bits = Number((p && p.bits != null) ? p.bits : 16);
 // 位宽仅 8/16/32/64 合法（与下拉枚举一致）；其余显式报错，不静默回落 16 位
    if (bits !== 8 && bits !== 16 && bits !== 32 && bits !== 64) {
      throw new Error("Fletcher 位宽须为 8/16/32/64，得到 " + String(p && p.bits));
    }
    const raw = rawBytesOrNull(p, t);
    const bytes = raw != null ? raw : strToBytes(t, "auto");
    if (bits === 8) {
      const v = fletcher8(bytes);
      return toHex(v, 8) + "  // " + v;
    }
    if (bits === 32) {
      const v = fletcher32(bytes);
      return toHex(v, 32) + "  // " + v;
    }
    if (bits === 64) {
      const v = fletcher64(bytes);
      return v.toString(16).padStart(16, "0").toUpperCase() + "  // " + v.toString();
    }
    const v = fletcher16(bytes);
    return toHex(v, 16) + "  // " + v;
  },
});

// 8. bsdSum
register({
  id: "bsdSum",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], cat: "hash", name: "BSD checksum", acceptsBytes: true,
  desc: "BSD checksum（16 位寄存器逐字节右旋 1 位后累加，BSD `sum` 命令，输出 16 位）。输入模式 inputMode：auto（默认）/ text（强制 UTF-8）/ hex（强制十六进制，非法输入报错）",
  params: [],
  run: function (t, p) {
  if (p && p.inputMode != null && String(p.inputMode).toLowerCase() !== "auto") {
    throw new Error("inputMode 该参数已废弃，请改用输入视图");
  }
    const raw = rawBytesOrNull(p, t);
    const v = bsdSum(raw != null ? raw : strToBytes(t, "auto"));
    return toHex(v, 16) + "  // " + v;
  },
});

// 9. sysvSum
register({
  id: "sysvSum",
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hash"},
  tags: ["domain:cryptography","data:bytes"], cat: "hash", name: "SysV checksum", acceptsBytes: true,
  desc: "SysV checksum（按字节求和后折叠至 16 位，SysV `sum` 命令，输出 16 位）。输入模式 inputMode：auto（默认）/ text（强制 UTF-8）/ hex（强制十六进制，非法输入报错）",
  params: [],
  run: function (t, p) {
  if (p && p.inputMode != null && String(p.inputMode).toLowerCase() !== "auto") {
    throw new Error("inputMode 该参数已废弃，请改用输入视图");
  }
    const raw = rawBytesOrNull(p, t);
    const v = sysvSum(raw != null ? raw : strToBytes(t, "auto"));
    return toHex(v, 16) + "  // " + v;
  },
});

export {
  crcCompute, crcErrorFix, fletcher16, fletcher32, bsdSum, sysvSum,
  reflect8, reflect, strToBytes, parseHexOrDec, toHex,
  CRC_PRESET_MAP, CRC_PRESETS,
};
