/*
 * apduParse.js — ISO/IEC 7816-4 智能卡 APDU 与 BER-TLV 解析器（cat:'forensic'，单向 run）。
 *
 * 规范依据：
 *   - ISO/IEC 7816-4 (§5.1 命令/响应 APDU 结构与全部 7 种 Case：1, 2S, 2E, 3S, 3E, 4S, 4E)
 *   - ISO/IEC 7816-4 (§5.4.1 CLA 编码、逻辑通道、安全报文 SM 与命令链；§5.1.3 状态字 SW1-SW2)
 *   - ITU-T X.690 / ISO/IEC 7816-4 BER-TLV 编码（支持单字节与多字节 Tag、短/长定长与不定长）
 *   - GlobalPlatform Card Specification / PBOC / EMV / GM/T 0016 常见 INS 与 TLV 标签词典
 *
 * 纯前端零 UI/DOM/网络依赖，可 Node / Worker 直跑。
 */
import { register } from "./registry.js";
import { bytesToHex, hexToBytes, b64ToBytes } from "./bytesIo.js";

// ============================================================
// 错误类型
// ============================================================
export class ApduParseError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = "ApduParseError";
    this.code = code;
    this.detail = detail;
  }
}

function fail(code, message, detail) {
  throw new ApduParseError(code, message, detail);
}

// ============================================================
// 权威词典：INS 指令、SW1-SW2 状态字、BER-TLV 标签
// ============================================================
const INS_DICT = Object.freeze({
  0x04: { name: "DEACTIVATE FILE", desc: "去激活文件 (ISO 7816-4)" },
  0x0C: { name: "ERASE RECORD(S)", desc: "擦除记录 (ISO 7816-4)" },
  0x0E: { name: "ERASE BINARY", desc: "擦除二进制 (ISO 7816-4)" },
  0x10: { name: "TERMINAL PROFILE", desc: "终端能力配置 (ETSI/SIM)" },
  0x12: { name: "FETCH", desc: "获取主动式命令 (ETSI/SIM)" },
  0x14: { name: "TERMINAL RESPONSE", desc: "终端响应 (ETSI/SIM)" },
  0x20: { name: "VERIFY", desc: "校验口令/PIN (ISO 7816-4 / GM/T 0016)" },
  0x21: { name: "VERIFY (EVEN)", desc: "校验口令/PIN 偶指令 (ISO 7816-4)" },
  0x22: { name: "MANAGE SECURITY ENVIRONMENT", desc: "管理安全环境 MSE (ISO 7816-4 / GM/T 0016)" },
  0x24: { name: "CHANGE REFERENCE DATA", desc: "修改参考数据/PIN (ISO 7816-4 / GM/T 0016)" },
  0x26: { name: "DISABLE VERIFICATION REQUIREMENT", desc: "关闭校验要求 (ISO 7816-4)" },
  0x28: { name: "ENABLE VERIFICATION REQUIREMENT", desc: "开启校验要求 (ISO 7816-4)" },
  0x2A: { name: "PERFORM SECURITY OPERATION", desc: "执行安全运算 PSO (ISO 7816-4 / GM/T 0016)" },
  0x2C: { name: "RESET RETRY COUNTER", desc: "重置重试计数器/解锁 PIN (ISO 7816-4)" },
  0x44: { name: "ACTIVATE FILE", desc: "激活文件 (ISO 7816-4)" },
  0x46: { name: "GENERATE ASYMMETRIC KEY PAIR", desc: "生成非对称密钥对 (ISO 7816-8 / GM/T 0016)" },
  0x50: { name: "INITIALIZE UPDATE", desc: "初始化安全通道更新 (GlobalPlatform)" },
  0x70: { name: "MANAGE CHANNEL", desc: "管理逻辑通道 (ISO 7816-4)" },
  0x82: { name: "EXTERNAL AUTHENTICATE", desc: "外部认证 (ISO 7816-4 / GlobalPlatform)" },
  0x84: { name: "GET CHALLENGE", desc: "取随机数/挑战值 (ISO 7816-4 / GM/T 0016)" },
  0x86: { name: "GENERAL AUTHENTICATE", desc: "通用认证 (ISO 7816-4)" },
  0x88: { name: "INTERNAL AUTHENTICATE", desc: "内部认证 (ISO 7816-4)" },
  0xA0: { name: "SEARCH BINARY", desc: "检索二进制 (ISO 7816-4)" },
  0xA2: { name: "SEARCH RECORD", desc: "检索记录 (ISO 7816-4)" },
  0xA4: { name: "SELECT", desc: "选择文件或应用 DF/EF/AID (ISO 7816-4)" },
  0xA8: { name: "GET PROCESSING OPTIONS", desc: "获取处理选项 GPO (EMV / PBOC)" },
  0xAE: { name: "GENERATE AC", desc: "生成应用密文 (EMV / PBOC)" },
  0xB0: { name: "READ BINARY", desc: "读取二进制文件 (ISO 7816-4)" },
  0xB1: { name: "READ BINARY (ODD)", desc: "按 TLV 偏移读取二进制 (ISO 7816-4)" },
  0xB2: { name: "READ RECORD", desc: "读取记录 (ISO 7816-4)" },
  0xB3: { name: "READ RECORD (ODD)", desc: "按 TLV 偏移读取记录 (ISO 7816-4)" },
  0xC0: { name: "GET RESPONSE", desc: "取回后续响应数据 (ISO 7816-4)" },
  0xC2: { name: "ENVELOPE", desc: "信封封装 (ISO 7816-4)" },
  0xCA: { name: "GET DATA", desc: "读取数据对象 (ISO 7816-4 / GlobalPlatform / PBOC)" },
  0xCB: { name: "GET DATA (ODD)", desc: "按 TLV 标签列表读数据对象 (ISO 7816-4)" },
  0xD0: { name: "WRITE BINARY", desc: "写入二进制 (ISO 7816-4)" },
  0xD2: { name: "WRITE RECORD", desc: "写入记录 (ISO 7816-4)" },
  0xD6: { name: "UPDATE BINARY", desc: "更新二进制 (ISO 7816-4)" },
  0xD8: { name: "PUT KEY", desc: "装载密钥 (GlobalPlatform)" },
  0xDA: { name: "PUT DATA", desc: "写入数据对象 (ISO 7816-4 / GlobalPlatform)" },
  0xDC: { name: "UPDATE RECORD", desc: "更新记录 (ISO 7816-4)" },
  0xE0: { name: "CREATE FILE", desc: "创建文件/应用容器 (ISO 7816-9 / GM/T 0016)" },
  0xE2: { name: "APPEND RECORD", desc: "追加记录 (ISO 7816-4)" },
  0xE4: { name: "DELETE FILE / OBJECT", desc: "删除文件或对象 (ISO 7816-9 / GlobalPlatform)" },
  0xE6: { name: "INSTALL", desc: "安装应用 (GlobalPlatform)" },
  0xE8: { name: "LOAD", desc: "加载可执行文件 (GlobalPlatform)" },
  0xF0: { name: "SET STATUS", desc: "设置生命周期状态 (GlobalPlatform)" },
  0xF2: { name: "GET STATUS", desc: "查询应用/安全域状态 (GlobalPlatform)" },
});

const EXACT_SW = Object.freeze({
  0x9000: { level: "normal", meaning: "Normal processing: Command executed successfully (成功)" },
  0x6200: { level: "warning", meaning: "Warning (NV unchanged): No information given" },
  0x6281: { level: "warning", meaning: "Warning: Part of returned data may be corrupted" },
  0x6282: { level: "warning", meaning: "Warning: End of file or record reached before reading Ne bytes" },
  0x6283: { level: "warning", meaning: "Warning: Selected file deactivated" },
  0x6284: { level: "warning", meaning: "Warning: File control information (FCI) not formatted per 7816-4" },
  0x6285: { level: "warning", meaning: "Warning: Selected file in termination state" },
  0x6286: { level: "warning", meaning: "Warning: No input data available from a sensor on the card" },
  0x6300: { level: "warning", meaning: "Warning (NV changed): Verification/Authentication failed or no info" },
  0x6381: { level: "warning", meaning: "Warning: File filled up by the last write" },
  0x6400: { level: "error", meaning: "Execution error (NV unchanged): No specific diagnosis" },
  0x6401: { level: "error", meaning: "Execution error: Immediate response required by the card" },
  0x6500: { level: "error", meaning: "Execution error (NV changed): No information given" },
  0x6581: { level: "error", meaning: "Execution error: Memory failure" },
  0x6700: { level: "error", meaning: "Checking error: Wrong length (Lc/Le incorrect)" },
  0x6800: { level: "error", meaning: "Checking error: Functions in CLA not supported" },
  0x6881: { level: "error", meaning: "Checking error: Logical channel not supported" },
  0x6882: { level: "error", meaning: "Checking error: Secure messaging not supported" },
  0x6883: { level: "error", meaning: "Checking error: Last command of the chain expected" },
  0x6884: { level: "error", meaning: "Checking error: Command chaining not supported" },
  0x6900: { level: "error", meaning: "Checking error: Command not allowed" },
  0x6981: { level: "error", meaning: "Checking error: Command incompatible with file structure" },
  0x6982: { level: "error", meaning: "Checking error: Security status not satisfied" },
  0x6983: { level: "error", meaning: "Checking error: Authentication method blocked (PIN locked)" },
  0x6984: { level: "error", meaning: "Checking error: Reference data not usable / invalidated" },
  0x6985: { level: "error", meaning: "Checking error: Conditions of use not satisfied" },
  0x6986: { level: "error", meaning: "Checking error: Command not allowed (no current EF)" },
  0x6987: { level: "error", meaning: "Checking error: Expected secure messaging data objects missing" },
  0x6988: { level: "error", meaning: "Checking error: Incorrect secure messaging data objects" },
  0x6A00: { level: "error", meaning: "Checking error: Wrong parameters P1-P2 (no further info)" },
  0x6A80: { level: "error", meaning: "Checking error: Incorrect parameters in the command data field" },
  0x6A81: { level: "error", meaning: "Checking error: Function not supported" },
  0x6A82: { name: "FILE_NOT_FOUND", level: "error", meaning: "Checking error: File or application not found" },
  0x6A83: { level: "error", meaning: "Checking error: Record not found" },
  0x6A84: { level: "error", meaning: "Checking error: Not enough memory space in the file" },
  0x6A85: { level: "error", meaning: "Checking error: Nc inconsistent with TLV structure" },
  0x6A86: { level: "error", meaning: "Checking error: Incorrect parameters P1-P2" },
  0x6A87: { level: "error", meaning: "Checking error: Nc inconsistent with parameters P1-P2" },
  0x6A88: { level: "error", meaning: "Checking error: Referenced data or reference data not found" },
  0x6A89: { level: "error", meaning: "Checking error: File already exists" },
  0x6A8A: { level: "error", meaning: "Checking error: DF name already exists" },
  0x6B00: { level: "error", meaning: "Checking error: Wrong parameters P1-P2 (offset outside EF)" },
  0x6D00: { level: "error", meaning: "Checking error: Instruction code (INS) not supported or invalid" },
  0x6E00: { level: "error", meaning: "Checking error: Class (CLA) not supported" },
  0x6F00: { level: "error", meaning: "Checking error: Technical problem, no precise diagnosis" },
});

const TLV_TAGS = Object.freeze({
  "4F": "Application Identifier (AID)",
  "50": "Application Label",
  "57": "Track 2 Equivalent Data",
  "5A": "Application PAN",
  "5F20": "Cardholder Name",
  "5F24": "Application Expiration Date",
  "5F25": "Application Effective Date",
  "5F28": "Issuer Country Code",
  "5F2A": "Transaction Currency Code",
  "5F2D": "Language Preference",
  "5F34": "Application PAN Sequence Number",
  "61": "Application Template",
  "62": "File Control Parameters (FCP) Template",
  "64": "File Management Data (FMD) Template",
  "6F": "File Control Information (FCI) Template",
  "70": "READ RECORD Response Message Template",
  "71": "Issuer Script Template 1",
  "72": "Issuer Script Template 2",
  "73": "Directory Discretionary Template",
  "77": "Response Message Template Format 2",
  "80": "Response Message Template Format 1",
  "81": "File Size (excluding structural info)",
  "82": "File Descriptor Byte / AIP",
  "83": "File Identifier",
  "84": "Dedicated File (DF) Name",
  "87": "Application Priority Indicator",
  "88": "Short File Identifier (SFI)",
  "8A": "Life Cycle Status Byte / ARC",
  "8C": "Card Risk Management DOL 1 (CDOL1)",
  "8D": "Card Risk Management DOL 2 (CDOL2)",
  "8E": "Cardholder Verification Method (CVM) List",
  "8F": "CA Public Key Index",
  "90": "Issuer Public Key Certificate",
  "92": "Issuer Public Key Remainder",
  "93": "Signed Static Application Data",
  "94": "Application File Locator (AFL)",
  "95": "Terminal Verification Results (TVR)",
  "9A": "Transaction Date",
  "9C": "Transaction Type",
  "9F02": "Amount, Authorised (Numeric)",
  "9F10": "Issuer Application Data",
  "9F12": "Application Preferred Name",
  "9F1A": "Terminal Country Code",
  "9F26": "Application Cryptogram (AC)",
  "9F27": "Cryptogram Information Data",
  "9F36": "Application Transaction Counter (ATC)",
  "9F37": "Unpredictable Number",
  "9F38": "Processing Options Data Object List (PDOL)",
  "9F42": "Application Currency Code",
  "9F4D": "Log Entry",
  "9F66": "Terminal Transaction Qualifiers (TTQ)",
  "A5": "FCI Proprietary Template",
  "BF0C": "FCI Issuer Discretionary Data",
  "DF60": "PBOC / Proprietary Extension Tag",
});

// ============================================================
// 通用字节与文本辅助
// ============================================================
function hex2(n) {
  return (n & 0xFF).toString(16).toUpperCase().padStart(2, "0");
}

function hex4(n) {
  return (n & 0xFFFF).toString(16).toUpperCase().padStart(4, "0");
}

function asciiPreview(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    out += (b >= 0x20 && b <= 0x7E) ? String.fromCharCode(b) : ".";
  }
  return out;
}

function normalizeBytesArg(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) {
    const u8 = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) u8[i] = input[i] & 0xFF;
    return u8;
  }
  return null;
}

function parseHexTokenText(raw) {
  let cleaned = String(raw || "").trim();
  // 去掉可选 0x / \x 前缀、冒号、连字符、空白与逗号
  cleaned = cleaned.replace(/(?:0x|\\x)/gi, " ").replace(/[\s:,\-]+/g, "");
  if (!cleaned.length) fail("APDU_EMPTY_INPUT", "输入为空");
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    fail("APDU_INVALID_HEX", `包含非法十六进制字符: ${cleaned.slice(0, 32)}`);
  }
  if (cleaned.length % 2 !== 0) {
    fail("APDU_ODD_HEX", `十六进制长度必须为偶数（当前 ${cleaned.length} 字符）`);
  }
  return hexToBytes(cleaned);
}

// ============================================================
// 状态字 SW1-SW2 解码（ISO/IEC 7816-4 §5.1.3）
// ============================================================
export function decodeStatusWord(sw1, sw2) {
  const sw = ((sw1 & 0xFF) << 8) | (sw2 & 0xFF);
  const swHex = hex4(sw);
  if (EXACT_SW[sw]) {
    return { sw, swHex, sw1, sw2, ...EXACT_SW[sw] };
  }
  if (sw1 === 0x61) {
    const avail = sw2 === 0 ? 256 : sw2;
    return {
      sw, swHex, sw1, sw2, level: "normal",
      meaning: `Normal processing: ${sw2} (0x${hex2(sw2)}) bytes of response data available via GET RESPONSE (Le=${avail})`,
    };
  }
  if (sw1 === 0x62) {
    return { sw, swHex, sw1, sw2, level: "warning", meaning: `Warning (NV unchanged): card-specific code 0x${hex2(sw2)}` };
  }
  if (sw1 === 0x63) {
    if ((sw2 & 0xF0) === 0xC0) {
      const retries = sw2 & 0x0F;
      return {
        sw, swHex, sw1, sw2, level: "warning", retriesLeft: retries,
        meaning: `Warning (NV changed): verification counter = ${retries} retries remaining`,
      };
    }
    return { sw, swHex, sw1, sw2, level: "warning", meaning: `Warning (NV changed): code 0x${hex2(sw2)}` };
  }
  if (sw1 === 0x64) {
    return { sw, swHex, sw1, sw2, level: "error", meaning: `Execution error (NV unchanged): code 0x${hex2(sw2)}` };
  }
  if (sw1 === 0x65) {
    return { sw, swHex, sw1, sw2, level: "error", meaning: `Execution error (NV changed): code 0x${hex2(sw2)}` };
  }
  if (sw1 === 0x66) {
    return { sw, swHex, sw1, sw2, level: "error", meaning: `Security-related issue: 0x${swHex}` };
  }
  if (sw1 === 0x6C) {
    const exactLe = sw2 === 0 ? 256 : sw2;
    return {
      sw, swHex, sw1, sw2, level: "error", expectedLe: exactLe,
      meaning: `Checking error: Wrong Le field; exact length available is ${exactLe} (0x${hex2(sw2)})`,
    };
  }
  if (sw1 === 0x68) return { sw, swHex, sw1, sw2, level: "error", meaning: `Checking error: CLA function not supported (0x${swHex})` };
  if (sw1 === 0x69) return { sw, swHex, sw1, sw2, level: "error", meaning: `Checking error: Command not allowed (0x${swHex})` };
  if (sw1 === 0x6A) return { sw, swHex, sw1, sw2, level: "error", meaning: `Checking error: Wrong parameters P1-P2 (0x${swHex})` };
  if (sw1 === 0x6F) return { sw, swHex, sw1, sw2, level: "error", meaning: `Checking error: No precise diagnosis (0x${swHex})` };
  if (sw1 >= 0x91 && sw1 <= 0x9F) {
    return { sw, swHex, sw1, sw2, level: "normal", meaning: `Application / SIM toolkit status word 0x${swHex}` };
  }
  return { sw, swHex, sw1, sw2, level: "unknown", meaning: `Proprietary or unknown status word 0x${swHex}` };
}

function isKnownSw(sw1, sw2) {
  if (sw1 === 0x90 && sw2 === 0x00) return true;
  if (sw1 === 0x61 || sw1 === 0x6C) return true;
  if (sw1 === 0x63 && (sw2 & 0xF0) === 0xC0) return true;
  const sw = ((sw1 & 0xFF) << 8) | (sw2 & 0xFF);
  if (EXACT_SW[sw]) return true;
  return sw1 >= 0x62 && sw1 <= 0x6F;
}

// ============================================================
// ISO/IEC 7816-4 / ITU-T X.690 BER-TLV 解析
// ============================================================
function readBerTag(bytes, pos) {
  if (pos >= bytes.length) return null;
  const b0 = bytes[pos];
  const clsBits = (b0 >> 6) & 0x03;
  const classNames = ["Universal", "Application", "Context-Specific", "Private"];
  const constructed = (b0 & 0x20) !== 0;
  let end = pos + 1;
  if ((b0 & 0x1F) === 0x1F) {
    let count = 0;
    while (end < bytes.length) {
      const bn = bytes[end++];
      count++;
      if ((bn & 0x80) === 0) break;
      if (count >= 4) return null;
    }
    if (end === pos + 1 || (bytes[end - 1] & 0x80) !== 0) return null;
  }
  const tagBytes = bytes.subarray(pos, end);
  const tagHex = bytesToHex(tagBytes, { upper: true });
  return {
    tagHex,
    tagClass: classNames[clsBits],
    constructed,
    nextPos: end,
  };
}

function readBerLength(bytes, pos) {
  if (pos >= bytes.length) return null;
  const b = bytes[pos];
  if (b < 0x80) {
    return { length: b, indefinite: false, nextPos: pos + 1 };
  }
  if (b === 0x80) {
    return { length: -1, indefinite: true, nextPos: pos + 1 };
  }
  const n = b & 0x7F;
  if (n === 0 || n > 4 || pos + 1 + n > bytes.length) return null;
  let len = 0;
  for (let i = 0; i < n; i++) len = (len * 256) + bytes[pos + 1 + i];
  return { length: len, indefinite: false, nextPos: pos + 1 + n };
}

export function parseBerTlv(bytes, depth = 0) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (u8.length === 0 || depth > 16) return { ok: false, nodes: [] };
  const nodes = [];
  let pos = 0;
  while (pos < u8.length) {
    // ISO 7816-4 允许 TLV 对象之间存在 0x00 / 0xFF 填充字节（首字节 0x00 不视作前导 TLV，防与 CLA=0x00 混淆）
    if ((u8[pos] === 0x00 || u8[pos] === 0xFF) && (pos > 0 || depth > 0)) {
      pos++;
      continue;
    }
    const tagInfo = readBerTag(u8, pos);
    if (!tagInfo) return { ok: false, nodes: [] };
    const lenInfo = readBerLength(u8, tagInfo.nextPos);
    if (!lenInfo) return { ok: false, nodes: [] };
    let valStart = lenInfo.nextPos;
    let valEnd;
    let nextPos;
    if (lenInfo.indefinite) {
      let scan = valStart;
      let foundEoc = false;
      while (scan + 1 < u8.length) {
        if (u8[scan] === 0x00 && u8[scan + 1] === 0x00) {
          valEnd = scan;
          nextPos = scan + 2;
          foundEoc = true;
          break;
        }
        scan++;
      }
      if (!foundEoc) return { ok: false, nodes: [] };
    } else {
      valEnd = valStart + lenInfo.length;
      if (valEnd > u8.length) return { ok: false, nodes: [] };
      nextPos = valEnd;
    }
    const valBytes = u8.subarray(valStart, valEnd);
    let children = null;
    if (tagInfo.constructed && valBytes.length > 0) {
      const sub = parseBerTlv(valBytes, depth + 1);
      if (!sub.ok) return { ok: false, nodes: [] };
      children = sub.nodes;
    }
    nodes.push({
      tag: tagInfo.tagHex,
      name: TLV_TAGS[tagInfo.tagHex] || null,
      tagClass: tagInfo.tagClass,
      constructed: tagInfo.constructed,
      length: valBytes.length,
      valueHex: bytesToHex(valBytes, { upper: true }),
      ascii: asciiPreview(valBytes),
      children,
    });
    pos = nextPos;
  }
  return { ok: nodes.length > 0, nodes };
}

// ============================================================
// CLA & INS 语义解析
// ============================================================
function decodeCla(cla) {
  const claHex = hex2(cla);
  if (cla === 0xFF) {
    return {
      value: cla,
      hex: claHex,
      scope: "Invalid / PPS Reserved (0xFF)",
      interindustry: false,
      logicalChannel: 0,
      secureMessaging: "N/A",
      chaining: false,
    };
  }
  const proprietary = (cla & 0x80) !== 0;
  const furtherEncoding = (cla & 0x40) !== 0;
  let logicalChannel;
  let smCode;
  let smDesc;
  let chaining;

  if (!furtherEncoding) {
    logicalChannel = cla & 0x03;
    smCode = (cla >> 2) & 0x03;
    chaining = (cla & 0x10) !== 0;
    const smMap = [
      "No SM or no indication",
      "Proprietary SM format",
      "SM (command header not authenticated)",
      "SM (command header authenticated)",
    ];
    smDesc = smMap[smCode];
  } else {
    logicalChannel = 4 + (cla & 0x0F);
    chaining = (cla & 0x10) !== 0;
    const smBit = (cla & 0x20) !== 0;
    smCode = smBit ? 2 : 0;
    smDesc = smBit ? "SM (command header not authenticated)" : "No SM or no indication";
  }

  let scope;
  if (!proprietary) {
    scope = "Interindustry (ISO/IEC 7816-4)";
  } else if (cla === 0x80 || cla === 0x84 || cla === 0x88 || cla === 0x8C) {
    scope = "Proprietary / GlobalPlatform / PBOC / GM/T 0016";
  } else {
    scope = "Proprietary";
  }

  return {
    value: cla,
    hex: claHex,
    scope,
    interindustry: !proprietary,
    logicalChannel,
    secureMessagingCode: smCode,
    secureMessaging: smDesc,
    chaining,
  };
}

function decodeSelectParams(p1, p2) {
  const p1Map = {
    0x00: "Select MF, DF or EF (by File ID or empty)",
    0x01: "Select child DF",
    0x02: "Select EF under current DF",
    0x03: "Select parent DF of current DF",
    0x04: "Select by DF name / AID",
    0x08: "Select by path from MF",
    0x09: "Select by path from current DF",
  };
  const p2RetMap = {
    0x00: "Return FCI template",
    0x04: "Return FCP template",
    0x08: "Return FMD template",
    0x0C: "No response data requested",
  };
  const occMap = ["First or only occurrence", "Last occurrence", "Next occurrence", "Previous occurrence"];
  const retBits = p2 & 0x0C;
  const occ = occMap[p2 & 0x03];
  return `${p1Map[p1] || `P1=0x${hex2(p1)}`}; ${p2RetMap[retBits] || `P2ret=0x${hex2(retBits)}`} (${occ})`;
}

// ============================================================
// Command APDU 7 种 Case 精确判别与解析（ISO/IEC 7816-4 §5.1）
// ============================================================
function classifyCommandCase(bytes) {
  const n = bytes.length;
  if (n < 4) {
    fail("APDU_TRUNCATED", `Command APDU 长度不足 4 字节（当前 ${n} 字节）`);
  }
  if (n === 4) {
    return {
      apduCase: "Case 1",
      extended: false,
      lc: null,
      le: null,
      data: new Uint8Array(0),
    };
  }
  if (n === 5) {
    const b4 = bytes[4];
    return {
      apduCase: "Case 2S",
      extended: false,
      lc: null,
      le: b4 === 0 ? 256 : b4,
      leRawHex: hex2(b4),
      data: new Uint8Array(0),
    };
  }
  const b4 = bytes[4];
  if (b4 !== 0x00) {
    // 短格式：b4 = Lc (1..255)
    const lc = b4;
    if (n === 5 + lc) {
      return {
        apduCase: "Case 3S",
        extended: false,
        lc,
        le: null,
        data: bytes.subarray(5, 5 + lc),
      };
    }
    if (n === 5 + lc + 1) {
      const leByte = bytes[5 + lc];
      return {
        apduCase: "Case 4S",
        extended: false,
        lc,
        le: leByte === 0 ? 256 : leByte,
        leRawHex: hex2(leByte),
        data: bytes.subarray(5, 5 + lc),
      };
    }
    fail(
      "APDU_LENGTH_MISMATCH",
      `短格式 Command APDU 长度不匹配：Lc=${lc} 期望总长 ${5 + lc} (Case 3S) 或 ${6 + lc} (Case 4S)，实际 ${n} 字节`
    );
  }

  // b4 === 0x00 且 n >= 6：扩展长度格式
  if (n === 6) {
    fail("APDU_LENGTH_MISMATCH", "Command APDU 字节[4]=0x00 后仅 1 字节，无法构成 2 字节扩展字段");
  }
  const l16 = (bytes[5] << 8) | bytes[6];
  if (n === 7) {
    return {
      apduCase: "Case 2E",
      extended: true,
      lc: null,
      le: l16 === 0 ? 65536 : l16,
      leRawHex: bytesToHex(bytes.subarray(4, 7), { upper: true }),
      data: new Uint8Array(0),
    };
  }
  if (l16 === 0) {
    fail("APDU_INVALID_EXTENDED_LC", "扩展格式 Command APDU 存在命令数据但 Lc=0x0000 非法");
  }
  if (n === 7 + l16) {
    return {
      apduCase: "Case 3E",
      extended: true,
      lc: l16,
      le: null,
      data: bytes.subarray(7, 7 + l16),
    };
  }
  if (n === 7 + l16 + 2) {
    const le16 = (bytes[7 + l16] << 8) | bytes[7 + l16 + 1];
    return {
      apduCase: "Case 4E",
      extended: true,
      lc: l16,
      le: le16 === 0 ? 65536 : le16,
      leRawHex: bytesToHex(bytes.subarray(7 + l16, 7 + l16 + 2), { upper: true }),
      data: bytes.subarray(7, 7 + l16),
    };
  }
  fail(
    "APDU_LENGTH_MISMATCH",
    `扩展格式 Command APDU 长度不匹配：Lc=${l16} 期望总长 ${7 + l16} (Case 3E) 或 ${9 + l16} (Case 4E)，实际 ${n} 字节`
  );
}

function isValidCommandApduShape(bytes) {
  try {
    classifyCommandCase(bytes);
    return true;
  } catch {
    return false;
  }
}

export function parseCommandApdu(bytes, opts = {}) {
  const info = classifyCommandCase(bytes);
  const cla = decodeCla(bytes[0]);
  const ins = bytes[1];
  const p1 = bytes[2];
  const p2 = bytes[3];
  const insEntry = INS_DICT[ins] || null;
  const decodeTlv = opts.decodeTlv !== false;
  const tlvRes = decodeTlv && info.data.length > 0 ? parseBerTlv(info.data) : { ok: false, nodes: [] };
  let paramNote = null;
  if (ins === 0xA4) paramNote = decodeSelectParams(p1, p2);
  else if (ins === 0xB0 || ins === 0xD6) {
    if (p1 & 0x80) paramNote = `SFI=${p1 & 0x1F}, offset=${p2}`;
    else paramNote = `Offset=${(p1 << 8) | p2}`;
  } else if (ins === 0xB2) {
    paramNote = `Record=${p1}, SFI=${(p2 >> 3) & 0x1F}, mode=0x${hex2(p2 & 0x07)}`;
  }

  return {
    kind: "command",
    length: bytes.length,
    rawHex: bytesToHex(bytes, { upper: true, space: true }),
    apduCase: info.apduCase,
    extended: info.extended,
    cla,
    ins: {
      value: ins,
      hex: hex2(ins),
      name: insEntry ? insEntry.name : "PROPRIETARY / UNKNOWN INS",
      desc: insEntry ? insEntry.desc : `未知/专有指令 0x${hex2(ins)}`,
    },
    p1: { value: p1, hex: hex2(p1) },
    p2: { value: p2, hex: hex2(p2) },
    paramNote,
    lc: info.lc,
    le: info.le,
    leRawHex: info.leRawHex || null,
    dataLength: info.data.length,
    dataHex: info.data.length ? bytesToHex(info.data, { upper: true, space: true }) : "",
    dataAscii: info.data.length ? asciiPreview(info.data) : "",
    tlv: tlvRes.ok ? tlvRes.nodes : null,
  };
}

export function parseResponseApdu(bytes, opts = {}) {
  if (bytes.length < 2) {
    fail("APDU_RESPONSE_TRUNCATED", `Response APDU 长度不足 2 字节（当前 ${bytes.length} 字节）`);
  }
  const data = bytes.subarray(0, bytes.length - 2);
  const sw1 = bytes[bytes.length - 2];
  const sw2 = bytes[bytes.length - 1];
  const swInfo = decodeStatusWord(sw1, sw2);
  const decodeTlv = opts.decodeTlv !== false;
  const tlvRes = decodeTlv && data.length > 0 ? parseBerTlv(data) : { ok: false, nodes: [] };
  return {
    kind: "response",
    length: bytes.length,
    rawHex: bytesToHex(bytes, { upper: true, space: true }),
    dataLength: data.length,
    dataHex: data.length ? bytesToHex(data, { upper: true, space: true }) : "",
    dataAscii: data.length ? asciiPreview(data) : "",
    tlv: tlvRes.ok ? tlvRes.nodes : null,
    sw1: hex2(sw1),
    sw2: hex2(sw2),
    swHex: swInfo.swHex,
    swLevel: swInfo.level,
    swMeaning: swInfo.meaning,
    retriesLeft: swInfo.retriesLeft ?? null,
    expectedLe: swInfo.expectedLe ?? null,
  };
}

function parseSingleApduBytes(bytes, direction = "auto", opts = {}) {
  const dir = String(direction || "auto").toLowerCase();
  if (dir === "command") return parseCommandApdu(bytes, opts);
  if (dir === "response") return parseResponseApdu(bytes, opts);
  if (dir !== "auto") fail("APDU_INVALID_DIRECTION", `不支持的 direction: ${direction}`);

  const n = bytes.length;
  if (n < 2) fail("APDU_TRUNCATED", `APDU 长度不足 2 字节（当前 ${n} 字节）`);

  const sw1 = bytes[n - 2];
  const sw2 = bytes[n - 1];
  const swKnown = isKnownSw(sw1, sw2);

  if (n === 2 || n === 3) {
    if (swKnown) return parseResponseApdu(bytes, opts);
    fail("APDU_TRUNCATED", `长度 ${n} 字节不足 Command APDU (≥4B)，且尾部 ${hex2(sw1)}${hex2(sw2)} 不是标准 SW1-SW2`);
  }

  const cmdValid = isValidCommandApduShape(bytes);
  if (n >= 5 && swKnown) {
    // 优先判断是否为带 BER-TLV 载荷并以 9000/61XX 结尾的 Response APDU
    const payload = bytes.subarray(0, n - 2);
    const hasTlv = payload.length > 0 && parseBerTlv(payload).ok;
    if (hasTlv || !cmdValid || (sw1 === 0x90 && sw2 === 0x00 && ![0x00, 0x04, 0x0C, 0x80, 0x84].includes(bytes[0]))) {
      return parseResponseApdu(bytes, opts);
    }
  }
  if (cmdValid) {
    return parseCommandApdu(bytes, opts);
  }
  if (swKnown && !(n > 5 && bytes[4] > 0 && [0x00, 0x04, 0x0C, 0x80, 0x84].includes(bytes[0]))) {
    return parseResponseApdu(bytes, opts);
  }
  // 触发精确的 Command APDU 长度/格式异常
  return parseCommandApdu(bytes, opts);
}

// ============================================================
// 批处理 / 多行 APDU 交互文本解析
// ============================================================
function detectBatchLine(line) {
  let s = line.trim();
  // 去掉行尾注释 (# ... 或 // ...)
  s = s.replace(/\s+(?:#|\/\/).*$/, "").trim();
  if (!s || s.startsWith("#") || s.startsWith("//") || s.startsWith(";")) return null;

  let dir = "auto";
  const prefixPatterns = [
    [/^(?:>>|->|C-APDU:|CMD:|C:|>)\s*/i, "command"],
    [/^(?:<<|<-|R-APDU:|RSP:|RESP:|R:|<)\s*/i, "response"],
    [/^APDU:\s*/i, "auto"],
  ];
  for (const [re, d] of prefixPatterns) {
    if (re.test(s)) {
      dir = d;
      s = s.replace(re, "").trim();
      break;
    }
  }
  if (!s) return null;
  return { dir, hexText: s };
}

/**
 * 解析单条 APDU 或多行 APDU 交互日志。
 * @param {string|Uint8Array|ArrayBuffer} input
 * @param {object} [opts]
 */
export function parseApdu(input, opts = {}) {
  const o = opts || {};
  const direction = o.direction || "auto";
  const inputEnc = o.inputEnc || "auto";

  const rawBytes = normalizeBytesArg(input);
  if (rawBytes) {
    return parseSingleApduBytes(rawBytes, direction, o);
  }

  const text = String(input == null ? "" : input).trim();
  if (!text) {
    fail("APDU_EMPTY_INPUT", "空输入：请输入 APDU 十六进制串、Base64 或交互日志");
  }

  if (inputEnc === "base64") {
    let decoded;
    try {
      decoded = b64ToBytes(text);
    } catch (e) {
      fail("APDU_INVALID_BASE64", `Base64 解码失败: ${e.message}`);
    }
    return parseSingleApduBytes(decoded, direction, o);
  }

  const lines = text.split(/\r?\n/);
  const hasBatchPrefix = lines.some((l) => /^(?:>>|<<|->|<-|>|<|C-APDU:|R-APDU:|CMD:|RSP:|RESP:|C:|R:|APDU:)/i.test(l.trim()));
  const nonCommentLines = lines.map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("//") && !l.startsWith(";"));

  if (hasBatchPrefix || nonCommentLines.length > 1) {
    const records = [];
    for (let i = 0; i < lines.length; i++) {
      const entry = detectBatchLine(lines[i]);
      if (!entry) continue;
      const bytes = parseHexTokenText(entry.hexText);
      const effDir = entry.dir !== "auto" ? entry.dir : direction;
      const parsed = parseSingleApduBytes(bytes, effDir, o);
      records.push({ line: i + 1, ...parsed });
    }
    if (records.length === 0) {
      fail("APDU_EMPTY_INPUT", "未找到有效的 APDU 记录行");
    }
    if (records.length === 1 && !hasBatchPrefix) {
      const { line: _line, ...single } = records[0];
      return single;
    }
    const commands = records.filter((r) => r.kind === "command").length;
    const responses = records.filter((r) => r.kind === "response").length;
    const warnings = records.filter((r) => r.kind === "response" && r.swLevel === "warning").length;
    const errors = records.filter((r) => r.kind === "response" && r.swLevel === "error").length;
    return {
      kind: "batch",
      count: records.length,
      summary: { commands, responses, warningResponses: warnings, errorResponses: errors },
      records,
    };
  }

  if (inputEnc === "auto") {
    const compact = text.replace(/\s+/g, "");
    const strippedHex = text.replace(/(?:0x|\\x)/gi, "").replace(/[\s:,\-]+/g, "");
    if (!/^[0-9a-fA-F]+$/.test(strippedHex) && /^[A-Za-z0-9+/=_-]+$/.test(compact) && compact.length >= 4) {
      try {
        return parseSingleApduBytes(b64ToBytes(compact), direction, o);
      } catch { /* 继续按 hex 报准确错误 */ }
    }
  }

  const bytes = parseHexTokenText(text);
  return parseSingleApduBytes(bytes, direction, o);
}

// ============================================================
// 文本报告格式化
// ============================================================
function formatTlvLines(nodes, indent = "    ") {
  const out = [];
  for (const node of nodes) {
    const label = node.name ? ` (${node.name})` : "";
    if (node.children && node.children.length > 0) {
      out.push(`${indent}Tag ${node.tag}${label} [len=${node.length}, Constructed]`);
      out.push(...formatTlvLines(node.children, indent + "  "));
    } else {
      const asc = /[\x20-\x7E]/.test(node.ascii) ? `  ASCII="${node.ascii}"` : "";
      out.push(`${indent}Tag ${node.tag}${label} [len=${node.length}]: ${node.valueHex}${asc}`);
    }
  }
  return out;
}

function formatSingleApduLines(apdu, prefix = "") {
  const lines = [];
  if (apdu.kind === "command") {
    lines.push(`${prefix}[Command APDU] ${apdu.apduCase}${apdu.extended ? " (Extended)" : " (Short)"} | len=${apdu.length} B`);
    lines.push(`${prefix}  Header: CLA=${apdu.cla.hex} INS=${apdu.ins.hex} P1=${apdu.p1.hex} P2=${apdu.p2.hex}`);
    lines.push(`${prefix}  CLA   : ${apdu.cla.scope} | ch=${apdu.cla.logicalChannel} | SM=${apdu.cla.secureMessaging}${apdu.cla.chaining ? " | Chaining" : ""}`);
    lines.push(`${prefix}  INS   : ${apdu.ins.name} — ${apdu.ins.desc}`);
    if (apdu.paramNote) lines.push(`${prefix}  Params: ${apdu.paramNote}`);
    lines.push(`${prefix}  Lc/Le : Lc=${apdu.lc === null ? "-" : apdu.lc}  Le=${apdu.le === null ? "-" : apdu.le}`);
    if (apdu.dataLength > 0) {
      lines.push(`${prefix}  Data  (${apdu.dataLength} B): ${apdu.dataHex}`);
      lines.push(`${prefix}  ASCII : ${apdu.dataAscii}`);
    }
    if (apdu.tlv) {
      lines.push(`${prefix}  BER-TLV:`);
      lines.push(...formatTlvLines(apdu.tlv, `${prefix}    `));
    }
  } else {
    lines.push(`${prefix}[Response APDU] SW=${apdu.swHex} (${apdu.swLevel.toUpperCase()}) | len=${apdu.length} B`);
    lines.push(`${prefix}  Status: ${apdu.swMeaning}`);
    if (apdu.dataLength > 0) {
      lines.push(`${prefix}  Data  (${apdu.dataLength} B): ${apdu.dataHex}`);
      lines.push(`${prefix}  ASCII : ${apdu.dataAscii}`);
    }
    if (apdu.tlv) {
      lines.push(`${prefix}  BER-TLV:`);
      lines.push(...formatTlvLines(apdu.tlv, `${prefix}    `));
    }
  }
  return lines;
}

export function formatApduReport(parsed) {
  if (parsed.kind === "batch") {
    const lines = [
      `=== ISO/IEC 7816-4 APDU 批量交互解析 (共 ${parsed.count} 条：Command ${parsed.summary.commands} / Response ${parsed.summary.responses} / ErrorSW ${parsed.summary.errorResponses}) ===`,
      "",
    ];
    for (let i = 0; i < parsed.records.length; i++) {
      const rec = parsed.records[i];
      lines.push(`#${i + 1} (line ${rec.line})`);
      lines.push(...formatSingleApduLines(rec, "  "));
      lines.push("");
    }
    return lines.join("\n").trimEnd();
  }
  return ["=== ISO/IEC 7816-4 APDU 解析 ===", ...formatSingleApduLines(parsed)].join("\n");
}

function apduParseRun(text, p = {}) {
  const rb = normalizeBytesArg(p.rawBytes);
  const input = (rb && rb.length) ? rb : text;
  const parsed = parseApdu(input, {
    direction: p.direction || "auto",
    inputEnc: p.inputEnc || "auto",
    decodeTlv: p.decodeTlv !== false,
  });
  if (p.outputFormat === "json") {
    return JSON.stringify(parsed, null, 2);
  }
  return formatApduReport(parsed);
}

register({
  id: "apduParse",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:analysis", "purpose:inspection", "data:bytes"],
  cat: "forensic",
  acceptsBytes: true,
  name: "ISO 7816-4 APDU 解析",
  desc: "解析 ISO/IEC 7816-4 智能卡命令与响应 APDU（覆盖 Case 1/2S/2E/3S/3E/4S/4E、CLA/INS/SW1-SW2、BER-TLV 与批量交互日志）",
  params: [
    {
      key: "direction",
      label: "报文方向",
      labelKey: "op.apduParse.param.direction",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别", labelKey: "op.apduParse.param.direction.auto" },
        { value: "command", label: "命令 APDU (C-APDU)", labelKey: "op.apduParse.param.direction.command" },
        { value: "response", label: "响应 APDU (R-APDU)", labelKey: "op.apduParse.param.direction.response" },
      ],
    },
    {
      key: "inputEnc",
      label: "输入编码",
      labelKey: "op.apduParse.param.inputEnc",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别 (Hex/日志/Base64)", labelKey: "op.apduParse.param.inputEnc.auto" },
        { value: "hex", label: "Hex 十六进制", labelKey: "op.apduParse.param.inputEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.apduParse.param.inputEnc.base64" },
      ],
    },
    {
      key: "decodeTlv",
      label: "解析 BER-TLV 结构",
      labelKey: "op.apduParse.param.decodeTlv",
      type: "bool",
      default: true,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.apduParse.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读解析报告", labelKey: "op.apduParse.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.apduParse.param.outputFormat.json" },
      ],
    },
  ],
  run: apduParseRun,
});
