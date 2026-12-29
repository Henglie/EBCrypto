/*
 * ukeyParse.js — USB CCID (Smart Card Interface Device Rev 1.1) 与智能密码钥匙报文解析器（cat:'forensic'，单向 run）。
 *
 * 规范依据：
 *   - USB Device Class: Specification for Integrated Circuit(s) Cards Interface Devices (USB CCID Rev 1.1)
 *     §6.1 Bulk-OUT (0x61..0x73) & §6.2 Bulk-IN (0x80..0x84) 10 字节固定消息头与状态/错误字
 *   - ISO/IEC 7816-3 (ATR 复位应答：TS/T0/TAi..TDi/历史字节/TCK 校验)
 *   - ISO/IEC 7816-4 (嵌入 APDU 报文，复用 apduParse.js)
 *   - GM/T 0016-2012 / GM/T 0017-2012 智能密码钥匙密码应用接口（COS/SKF 常见指令与 Escape 透传识别）
 *   - USBPCAP (LINKTYPE 249) & Linux USBMon (LINKTYPE 189 / 220) 容器抓包解析（复用 pcapParse.js）
 *
 * 纯前端零 UI/DOM/网络依赖，可 Node / Worker 直跑。
 */
import { register } from "./registry.js";
import { bytesToHex, hexToBytes, b64ToBytes } from "./bytesIo.js";
import { detectFormat, parseContainer } from "./pcapParse.js";
import { parseApdu, parseBerTlv } from "./apduParse.js";

// ============================================================
// 错误类型
// ============================================================
export class UkeyParseError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = "UkeyParseError";
    this.code = code;
    this.detail = detail;
  }
}

function fail(code, message, detail) {
  throw new UkeyParseError(code, message, detail);
}

// ============================================================
// USB CCID 1.1 协议常量表
// ============================================================
const CCID_TYPES = Object.freeze({
  // Bulk-OUT (PC -> RDR)
  0x61: { name: "PC_to_RDR_SetParameters", dir: "OUT", desc: "设置协议参数 (T=0/T=1)" },
  0x62: { name: "PC_to_RDR_IccPowerOn", dir: "OUT", desc: "智能卡上电请求 ATR" },
  0x63: { name: "PC_to_RDR_IccPowerOff", dir: "OUT", desc: "智能卡下电" },
  0x65: { name: "PC_to_RDR_GetSlotStatus", dir: "OUT", desc: "查询卡槽状态" },
  0x69: { name: "PC_to_RDR_T0APDU", dir: "OUT", desc: "设置 T=0 APDU 行为" },
  0x6A: { name: "PC_to_RDR_Escape", dir: "OUT", desc: "厂商/SKF 扩展 Escape 命令" },
  0x6C: { name: "PC_to_RDR_GetParameters", dir: "OUT", desc: "获取协议参数" },
  0x6D: { name: "PC_to_RDR_ResetParameters", dir: "OUT", desc: "重置协议参数" },
  0x6E: { name: "PC_to_RDR_IccClock", dir: "OUT", desc: "控制 ICC 时钟" },
  0x6F: { name: "PC_to_RDR_XfrBlock", dir: "OUT", desc: "发送数据块 (APDU/TPDU)" },
  0x70: { name: "PC_to_RDR_Secure", dir: "OUT", desc: "安全 PIN 输入/修改操作" },
  0x71: { name: "PC_to_RDR_Mechanical", dir: "OUT", desc: "机械动作控制" },
  0x72: { name: "PC_to_RDR_Abort", dir: "OUT", desc: "中止挂起请求" },
  0x73: { name: "PC_to_RDR_SetDataRateAndClockFrequency", dir: "OUT", desc: "设置波特率与时钟频率" },
  // Bulk-IN (RDR -> PC)
  0x80: { name: "RDR_to_PC_DataBlock", dir: "IN", desc: "返回数据块 (ATR / R-APDU)" },
  0x81: { name: "RDR_to_PC_SlotStatus", dir: "IN", desc: "返回卡槽状态" },
  0x82: { name: "RDR_to_PC_Parameters", dir: "IN", desc: "返回协议参数" },
  0x83: { name: "RDR_to_PC_Escape", dir: "IN", desc: "返回 Escape 响应数据" },
  0x84: { name: "RDR_to_PC_DataRateAndClockFrequency", dir: "IN", desc: "返回波特率与时钟频率" },
});

const CCID_ERRORS = Object.freeze({
  0x00: "No error / slot error",
  0xFF: "CMD_ABORTED (主机中止)",
  0xFE: "ICC_MUTE (卡无响应/超时)",
  0xFD: "XFR_PARITY_ERROR (奇偶校验错)",
  0xFC: "XFR_OVERRUN (接收溢出)",
  0xFB: "HW_ERROR (硬件错误)",
  0xF8: "BAD_ATR_TS (ATR TS 字节非法)",
  0xF7: "BAD_ATR_TCK (ATR TCK 校验错)",
  0xF6: "ICC_PROTOCOL_NOT_SUPPORTED (协议不支持)",
  0xF5: "ICC_CLASS_NOT_SUPPORTED (电压/类别不支持)",
  0xF4: "PROCEDURE_BYTE_CONFLICT",
  0xF3: "DEACTIVATED_PROTOCOL",
  0xF2: "BUSY_WITH_AUTO_SEQUENCE",
  0xF0: "PIN_TIMEOUT (PIN 输入超时)",
  0xEF: "PIN_CANCELLED (PIN 输入取消)",
  0xE0: "CMD_SLOT_BUSY (卡槽忙)",
});

const POWER_SELECT = Object.freeze({
  0: "Auto",
  1: "5.0V",
  2: "3.0V",
  3: "1.8V",
});

const ICC_STATUS_MAP = Object.freeze({
  0: "ICC present and active",
  1: "ICC present and inactive",
  2: "No ICC present",
  3: "RFU",
});

const CMD_STATUS_MAP = Object.freeze({
  0: "Processed without error",
  1: "Failed",
  2: "Time extension requested",
  3: "RFU",
});

// GM/T 0016 / 0017 智能密码钥匙常见 APDU INS 语义补充
const SKF_APDU_HINTS = Object.freeze({
  0x20: "SKF_VerifyPIN / 校验用户或管理员 PIN (GM/T 0016)",
  0x22: "GM/T 0016 MSE / 管理安全环境 (设置 SM2/SM4/SM3 算法参数)",
  0x24: "SKF_ChangePIN / 修改 PIN",
  0x2A: "GM/T 0016 PSO / 执行密码运算 (SM2 签名/解密 或 SM4 加解密)",
  0x2C: "SKF_UnblockPIN / 解锁 PIN",
  0x46: "SKF_GenECCKeyPair / SKF_GenRSAKeyPair / 生成非对称密钥对",
  0x82: "SKF_DevAuth / 设备外部认证 (SM4/SM1 挑战认证)",
  0x84: "SKF_GenRandom / 获取硬件随机数",
  0xA4: "SELECT / 选择应用或文件 (GM/T 0016 / PKCS#15)",
  0xB0: "SKF_ReadFile / 读取二进制文件",
  0xCA: "SKF_GetDevInfo / SKF_ExportPublicKey / 读取设备或公钥信息",
  0xD6: "SKF_WriteFile / 更新二进制文件",
  0xDA: "SKF_ImportCertificate / SKF_SetLabel / 写入数据对象",
  0xE0: "SKF_CreateApplication / SKF_CreateContainer / 创建应用或密钥容器",
  0xE4: "SKF_DeleteApplication / SKF_DeleteContainer / 删除应用或容器",
});

// ============================================================
// 基础整数与文本辅助
// ============================================================
function u16le(b, i) { return (b[i] | (b[i + 1] << 8)) >>> 0; }
function u32le(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] * 0x1000000)) >>> 0; }
function i32le(b, i) { const v = u32le(b, i); return v >= 0x80000000 ? v - 0x100000000 : v; }
function hex2(n) { return (n & 0xFF).toString(16).toUpperCase().padStart(2, "0"); }

function asciiPreview(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    s += (b >= 0x20 && b <= 0x7E) ? String.fromCharCode(b) : ".";
  }
  return s;
}

function normalizeBytesArg(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) {
    const out = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) out[i] = input[i] & 0xFF;
    return out;
  }
  return null;
}

// ============================================================
// ISO/IEC 7816-3 ATR 解析
// ============================================================
export function parseAtr(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (u8.length < 2) return null;
  const ts = u8[0];
  if (ts !== 0x3B && ts !== 0x3F) return null;
  const t0 = u8[1];
  const historicalCount = t0 & 0x0F;
  let y = (t0 >> 4) & 0x0F;
  let pos = 2;
  let level = 1;
  const protocols = new Set();
  const interfaceBytes = {};
  let hasNonZeroProto = false;

  while (y !== 0) {
    if (y & 0x01) {
      if (pos >= u8.length) return null;
      interfaceBytes[`TA${level}`] = hex2(u8[pos++]);
    }
    if (y & 0x02) {
      if (pos >= u8.length) return null;
      interfaceBytes[`TB${level}`] = hex2(u8[pos++]);
    }
    if (y & 0x04) {
      if (pos >= u8.length) return null;
      interfaceBytes[`TC${level}`] = hex2(u8[pos++]);
    }
    if (y & 0x08) {
      if (pos >= u8.length) return null;
      const td = u8[pos++];
      interfaceBytes[`TD${level}`] = hex2(td);
      const t = td & 0x0F;
      protocols.add(`T=${t}`);
      if (t !== 0) hasNonZeroProto = true;
      y = (td >> 4) & 0x0F;
      level++;
    } else {
      break;
    }
  }
  if (protocols.size === 0) protocols.add("T=0");
  if (pos + historicalCount > u8.length) return null;
  const hist = u8.subarray(pos, pos + historicalCount);
  pos += historicalCount;

  let tck = null;
  let tckValid = null;
  if (hasNonZeroProto) {
    if (pos >= u8.length) return null;
    tck = hex2(u8[pos]);
    let x = 0;
    for (let i = 1; i <= pos; i++) x ^= u8[i];
    tckValid = x === 0;
    pos++;
  }
  if (pos !== u8.length) return null;

  return {
    ts: hex2(ts),
    convention: ts === 0x3B ? "Direct (0x3B)" : "Inverse (0x3F)",
    t0: hex2(t0),
    protocols: [...protocols],
    interfaceBytes,
    historicalCount,
    historicalHex: bytesToHex(hist, { upper: true, space: true }),
    historicalAscii: asciiPreview(hist),
    tck,
    tckValid,
    rawHex: bytesToHex(u8, { upper: true, space: true }),
  };
}

// ============================================================
// CCID 单帧解析（10 字节头 + dwLength 载荷）
// ============================================================
function decodeProtocolParams(protoNum, payload) {
  if (protoNum === 0 && payload.length >= 5) {
    return {
      protocol: "T=0",
      bmFindexDindex: hex2(payload[0]),
      bmTCCKST0: hex2(payload[1]),
      bGuardTimeT0: payload[2],
      bWaitingIntegerT0: payload[3],
      bClockStop: payload[4],
    };
  }
  if (protoNum === 1 && payload.length >= 7) {
    return {
      protocol: "T=1",
      bmFindexDindex: hex2(payload[0]),
      bmTCCKST1: hex2(payload[1]),
      bGuardTimeT1: payload[2],
      bWaitingIntegerT1: payload[3],
      bClockStop: payload[4],
      bIFSC: payload[5],
      bNadValue: hex2(payload[6]),
    };
  }
  return { protocol: `proto(${protoNum})`, rawHex: bytesToHex(payload, { upper: true, space: true }) };
}

function decodeInnerPayload(msgType, payload, headerInfo, pairedOutType = null) {
  if (!payload || payload.length === 0) return null;

  if (msgType === 0x61 || msgType === 0x82) {
    return { kind: "ccidParameters", params: decodeProtocolParams(headerInfo.bProtocolNum ?? 0, payload) };
  }

  if (msgType === 0x6F) {
    try {
      const apdu = parseApdu(payload, { direction: "command" });
      const insVal = apdu.ins.value;
      const skfHint = SKF_APDU_HINTS[insVal] || (apdu.cla.value === 0x80 || apdu.cla.value === 0x84 ? "GM/T 0016 / COS 专有指令" : null);
      return { kind: "apduCommand", apdu, skfHint };
    } catch {
      const tlv = parseBerTlv(payload);
      return {
        kind: "vendorOrPartialBlock",
        length: payload.length,
        hex: bytesToHex(payload, { upper: true, space: true }),
        ascii: asciiPreview(payload),
        tlv: tlv.ok ? tlv.nodes : null,
      };
    }
  }

  if (msgType === 0x80) {
    const atrCandidate = (pairedOutType === 0x62 || payload[0] === 0x3B || payload[0] === 0x3F) ? parseAtr(payload) : null;
    if (atrCandidate) {
      return { kind: "atr", atr: atrCandidate };
    }
    if (payload.length >= 2) {
      try {
        const apdu = parseApdu(payload, { direction: "response" });
        return { kind: "apduResponse", apdu };
      } catch { /* fallback below */ }
    }
    return {
      kind: "dataBlock",
      length: payload.length,
      hex: bytesToHex(payload, { upper: true, space: true }),
      ascii: asciiPreview(payload),
    };
  }

  if (msgType === 0x6A || msgType === 0x83) {
    const tlv = parseBerTlv(payload);
    let apdu = null;
    if (payload.length >= 4 && msgType === 0x6A) {
      try { apdu = parseApdu(payload, { direction: "command" }); } catch { /* not APDU */ }
    } else if (payload.length >= 2 && msgType === 0x83) {
      try { apdu = parseApdu(payload, { direction: "response" }); } catch { /* not APDU */ }
    }
    return {
      kind: "escapePayload",
      standardNote: "厂商/GM/T 0017 SKF 扩展透传数据",
      length: payload.length,
      hex: bytesToHex(payload, { upper: true, space: true }),
      ascii: asciiPreview(payload),
      apdu,
      tlv: tlv.ok ? tlv.nodes : null,
    };
  }

  return {
    kind: "rawPayload",
    length: payload.length,
    hex: bytesToHex(payload, { upper: true, space: true }),
    ascii: asciiPreview(payload),
  };
}

export function parseCcidFrame(bytes, offset = 0, pairedOutType = null) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const avail = u8.length - offset;
  if (avail < 10) {
    fail("CCID_TRUNCATED", `CCID 帧头不足 10 字节（偏移 ${offset} 处仅剩 ${avail} 字节）`);
  }
  const bMessageType = u8[offset];
  const meta = CCID_TYPES[bMessageType];
  if (!meta) {
    fail("CCID_INVALID_MESSAGE_TYPE", `未知 CCID bMessageType: 0x${hex2(bMessageType)}`);
  }
  const dwLength = u32le(u8, offset + 1);
  if (10 + dwLength > avail) {
    fail(
      "CCID_LENGTH_MISMATCH",
      `CCID ${meta.name} 声明载荷长度 dwLength=${dwLength} 字节，超出剩余缓冲区 (${avail - 10} 字节)`
    );
  }
  const bSlot = u8[offset + 5];
  const bSeq = u8[offset + 6];
  const b7 = u8[offset + 7];
  const b8 = u8[offset + 8];
  const b9 = u8[offset + 9];
  const payload = u8.subarray(offset + 10, offset + 10 + dwLength);

  const headerSpecific = {};
  if (meta.dir === "OUT") {
    if (bMessageType === 0x62) {
      headerSpecific.bPowerSelect = b7;
      headerSpecific.powerSelectName = POWER_SELECT[b7] || `RFU(${b7})`;
    } else if (bMessageType === 0x6F) {
      headerSpecific.bBWI = b7;
      headerSpecific.wLevelParameter = (b8 | (b9 << 8)) >>> 0;
    } else if (bMessageType === 0x61) {
      headerSpecific.bProtocolNum = b7;
    } else if (bMessageType === 0x6E) {
      headerSpecific.bClockCommand = b7 === 0 ? "Restart clock" : b7 === 1 ? "Stop clock" : `0x${hex2(b7)}`;
    } else {
      headerSpecific.abRFU = `${hex2(b7)} ${hex2(b8)} ${hex2(b9)}`;
    }
  } else {
    const iccBits = b7 & 0x03;
    const cmdBits = (b7 >> 6) & 0x03;
    headerSpecific.bStatus = hex2(b7);
    headerSpecific.iccStatus = ICC_STATUS_MAP[iccBits];
    headerSpecific.cmdStatusCode = cmdBits;
    headerSpecific.cmdStatus = CMD_STATUS_MAP[cmdBits];
    headerSpecific.bError = hex2(b8);
    if (cmdBits === 1) {
      headerSpecific.errorDesc = CCID_ERRORS[b8] || `Vendor/Unknown error 0x${hex2(b8)}`;
    }
    if (bMessageType === 0x80) headerSpecific.bChainParameter = hex2(b9);
    else if (bMessageType === 0x81) {
      const clkMap = { 0: "Clock running", 1: "Stopped in L state", 2: "Stopped in H state", 3: "Stopped in unknown state" };
      headerSpecific.bClockStatus = clkMap[b9] || `RFU(${b9})`;
    } else if (bMessageType === 0x82) headerSpecific.bProtocolNum = b9;
    else headerSpecific.bRFU = hex2(b9);
  }

  const inner = decodeInnerPayload(bMessageType, payload, headerSpecific, pairedOutType);

  return {
    bMessageType: `0x${hex2(bMessageType)}`,
    messageTypeCode: bMessageType,
    messageName: meta.name,
    messageDesc: meta.desc,
    direction: meta.dir,
    dwLength,
    bSlot,
    bSeq,
    headerSpecific,
    payloadHex: payload.length ? bytesToHex(payload, { upper: true, space: true }) : "",
    inner,
    totalBytes: 10 + dwLength,
    nextOffset: offset + 10 + dwLength,
  };
}

// ============================================================
// USBPCAP / Linux USBMon 包提取
// ============================================================
function extractUsbTransfer(raw, linkType) {
  if (linkType === 249) {
    // LINKTYPE_USBPCAP
    if (raw.length < 27) fail("USBPCAP_TRUNCATED", `USBPcap 包头不足 27 字节 (实际 ${raw.length})`);
    const headerLen = u16le(raw, 0);
    if (headerLen < 27 || headerLen > raw.length) {
      fail("USBPCAP_INVALID_HEADER", `USBPcap headerLen=${headerLen} 非法或超出包长 (${raw.length})`);
    }
    const status = u32le(raw, 10);
    const func = u16le(raw, 14);
    const info = raw[16];
    const bus = u16le(raw, 17);
    const device = u16le(raw, 19);
    const endpoint = raw[21];
    const transfer = raw[22];
    const dataLength = u32le(raw, 23);
    if (headerLen + dataLength > raw.length) {
      fail("USBPCAP_PAYLOAD_TRUNCATED", `USBPcap dataLength=${dataLength} 超出可用长度 (${raw.length - headerLen})`);
    }
    return {
      linkFormat: "USBPCAP",
      bus,
      device,
      endpoint,
      epNum: endpoint & 0x0F,
      epDir: (endpoint & 0x80) ? "IN" : "OUT",
      transferType: transfer,
      transferName: ["ISO", "INT", "CTRL", "BULK"][transfer] || `Type(${transfer})`,
      status,
      func,
      info,
      payload: raw.subarray(headerLen, headerLen + dataLength),
    };
  }

  if (linkType === 220 || linkType === 189) {
    // LINKTYPE_USB_LINUX_MMAPPED (64B) / LINKTYPE_USB_LINUX (48B)
    const hdrSize = linkType === 220 ? 64 : 48;
    if (raw.length < hdrSize) fail("USBMON_TRUNCATED", `USBMon 包头不足 ${hdrSize} 字节`);
    const urbType = String.fromCharCode(raw[8]);
    const xferType = raw[9];
    const epnum = raw[10];
    const devnum = raw[11];
    const busnum = u16le(raw, 12);
    const status = i32le(raw, 28);
    const lenCap = u32le(raw, 36);
    const payloadEnd = Math.min(raw.length, hdrSize + lenCap);
    return {
      linkFormat: linkType === 220 ? "USB_LINUX_MMAPPED" : "USB_LINUX",
      urbType,
      bus: busnum,
      device: devnum,
      endpoint: epnum,
      epNum: epnum & 0x0F,
      epDir: (epnum & 0x80) ? "IN" : "OUT",
      transferType: xferType,
      transferName: ["ISO", "INT", "CTRL", "BULK"][xferType] || `Type(${xferType})`,
      status,
      payload: raw.subarray(hdrSize, payloadEnd),
    };
  }

  return null;
}

function parseCcidSequence(framesMeta) {
  const pendingOut = new Map();
  const pairs = [];
  const frames = [];

  for (const item of framesMeta) {
    const u8 = item.bytes;
    let off = 0;
    while (off < u8.length) {
      const peekType = u8[off];
      const peekSlot = off + 5 < u8.length ? u8[off + 5] : 0;
      const peekSeq = off + 6 < u8.length ? u8[off + 6] : 0;
      const key = `${item.bus ?? 0}:${item.device ?? 0}:${peekSlot}:${peekSeq}`;
      const pairedOut = CCID_TYPES[peekType]?.dir === "IN" ? pendingOut.get(key) : null;

      const frame = parseCcidFrame(u8, off, pairedOut ? pairedOut.messageTypeCode : null);
      const fullFrame = {
        frameIndex: frames.length,
        ...(item.packetIndex != null ? { packetIndex: item.packetIndex } : {}),
        ...(item.endpoint != null ? { usbEndpoint: `EP${item.epNum} ${item.epDir}`, bus: item.bus, device: item.device } : {}),
        ...frame,
      };
      frames.push(fullFrame);

      if (frame.direction === "OUT") {
        pendingOut.set(key, fullFrame);
      } else if (frame.direction === "IN" && pairedOut) {
        pairs.push({
          slot: frame.bSlot,
          seq: frame.bSeq,
          command: pairedOut,
          response: fullFrame,
        });
        pendingOut.delete(key);
      }
      off = frame.nextOffset;
    }
  }
  return { frames, pairs };
}

function decodeTextToBytes(raw, enc = "auto") {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) fail("UKEY_EMPTY_INPUT", "空输入：请输入 USB CCID / UKey 十六进制帧或 USBPCAP/PCAPNG 文件");
  const mode = String(enc || "auto").toLowerCase();
  const hexClean = s.replace(/(?:0x|\\x)/gi, " ").replace(/[\s:,\-]+/g, "");
  if (mode === "hex") {
    if (!/^[0-9a-fA-F]+$/.test(hexClean) || hexClean.length % 2 !== 0) {
      fail("UKEY_INVALID_HEX", "输入不是合法偶数长度十六进制串");
    }
    return hexToBytes(hexClean);
  }
  if (mode === "base64") {
    try { return b64ToBytes(s); } catch (e) { fail("UKEY_INVALID_BASE64", `输入不是合法 Base64: ${e.message}`); }
  }
  if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length >= 2) {
    if (hexClean.length % 2 !== 0) fail("UKEY_ODD_HEX", `十六进制长度必须为偶数（当前 ${hexClean.length}）`);
    return hexToBytes(hexClean);
  }
  const compact = s.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/=_-]+$/.test(compact) && compact.length >= 8 && compact.length % 4 === 0) {
    try { return b64ToBytes(compact); } catch { /* fall through */ }
  }
  fail("UKEY_INVALID_INPUT", "输入既不是合法 Hex 也不是合法 Base64 / 二进制字节");
}

// ============================================================
// 主入口：parseUkeyPacket(bytes, opts?)
// ============================================================
export function parseUkeyPacket(input, opts = {}) {
  const o = opts || {};
  let bytes = normalizeBytesArg(input);
  if (!bytes) {
    bytes = decodeTextToBytes(input, o.inputEnc || "auto");
  }
  if (!bytes || bytes.length === 0) fail("UKEY_EMPTY_INPUT", "空字节输入");

  const fmt = detectFormat(bytes);
  if (fmt === "pcap" || fmt === "pcapng") {
    const container = parseContainer(bytes);
    const chunks = [];
    for (const pkt of container.packets) {
      const lt = pkt.linkType !== undefined ? pkt.linkType : container.linkType;
      const usb = extractUsbTransfer(pkt.raw, lt);
      if (!usb) continue;
      // 仅提取 Bulk 传输中的有效载荷（跳过长度为 0 的 URB 握手/确认包）
      if (usb.transferType === 3 && usb.payload.length > 0) {
        if (usb.payload.length < 10) {
          fail("CCID_TRUNCATED", `PCAP 包 #${pkt.index} 的 USB Bulk 载荷不足 10 字节 (${usb.payload.length} B)`);
        }
        chunks.push({
          bytes: usb.payload,
          packetIndex: pkt.index,
          bus: usb.bus,
          device: usb.device,
          endpoint: usb.endpoint,
          epNum: usb.epNum,
          epDir: usb.epDir,
        });
      }
    }
    if (chunks.length === 0) {
      fail("CCID_NO_PACKETS_FOUND", `已在 ${fmt.toUpperCase()} 中解析 ${container.packets.length} 个包，但未发现 USB CCID Bulk 数据帧 (仅支持 LINKTYPE 249 USBPCAP / 220 / 189)`);
    }
    const { frames, pairs } = parseCcidSequence(chunks);
    return {
      sourceType: fmt,
      totalPackets: container.packets.length,
      ccidFrameCount: frames.length,
      pairedCount: pairs.length,
      frames,
      pairs,
    };
  }

  // 原始 CCID 帧（单帧或连续拼接多帧）
  const { frames, pairs } = parseCcidSequence([{ bytes }]);
  return {
    sourceType: "raw-ccid",
    ccidFrameCount: frames.length,
    pairedCount: pairs.length,
    frames,
    pairs,
  };
}

// ============================================================
// 文本报告格式化
// ============================================================
function formatInnerSummary(inner) {
  if (!inner) return [];
  const out = [];
  if (inner.kind === "atr") {
    const a = inner.atr;
    out.push(`    [ATR] ${a.convention} | Protocols: ${a.protocols.join(", ")} | Historical (${a.historicalCount} B): ${a.historicalHex || "(none)"}`);
    if (a.historicalAscii) out.push(`          Historical ASCII: "${a.historicalAscii}"`);
    if (a.tck !== null) out.push(`          TCK=${a.tck} (${a.tckValid ? "OK" : "INVALID"})`);
  } else if (inner.kind === "apduCommand") {
    const c = inner.apdu;
    out.push(`    [C-APDU] ${c.apduCase} | ${c.cla.hex} ${c.ins.hex} ${c.p1.hex} ${c.p2.hex} | ${c.ins.name}`);
    if (inner.skfHint) out.push(`             SKF/GM: ${inner.skfHint}`);
    if (c.dataLength > 0) out.push(`             Data (${c.dataLength} B): ${c.dataHex}`);
  } else if (inner.kind === "apduResponse") {
    const r = inner.apdu;
    out.push(`    [R-APDU] SW=${r.swHex} (${r.swLevel}) — ${r.swMeaning}`);
    if (r.dataLength > 0) out.push(`             Data (${r.dataLength} B): ${r.dataHex}`);
  } else if (inner.kind === "ccidParameters") {
    out.push(`    [Parameters] ${JSON.stringify(inner.params)}`);
  } else if (inner.kind === "escapePayload") {
    out.push(`    [Escape] ${inner.standardNote} (${inner.length} B): ${inner.hex}`);
    if (inner.ascii) out.push(`             ASCII: "${inner.ascii}"`);
  } else if (inner.hex) {
    out.push(`    [Payload ${inner.length} B] ${inner.hex}`);
  }
  return out;
}

export function formatUkeyReport(parsed) {
  const lines = [];
  lines.push(`=== USB CCID / 智能密码钥匙报文解析 (${parsed.sourceType.toUpperCase()}) ===`);
  lines.push(`CCID 帧数: ${parsed.ccidFrameCount} | 已配对命令-响应 (bSeq): ${parsed.pairedCount}`);
  lines.push("");

  for (const f of parsed.frames) {
    const pktTag = f.packetIndex != null ? ` [Pkt #${f.packetIndex} ${f.usbEndpoint}]` : "";
    lines.push(`#${f.frameIndex}${pktTag} ${f.messageName} (${f.bMessageType}, ${f.direction}) | slot=${f.bSlot} seq=${f.bSeq} dwLength=${f.dwLength}`);
    if (f.direction === "IN") {
      lines.push(`  Status: ${f.headerSpecific.iccStatus} | ${f.headerSpecific.cmdStatus}${f.headerSpecific.errorDesc ? ` (${f.headerSpecific.errorDesc})` : ""}`);
    } else if (f.headerSpecific.powerSelectName) {
      lines.push(`  Power: ${f.headerSpecific.powerSelectName}`);
    } else if (f.headerSpecific.wLevelParameter !== undefined) {
      lines.push(`  BWI=${f.headerSpecific.bBWI} wLevelParameter=0x${f.headerSpecific.wLevelParameter.toString(16).padStart(4, "0")}`);
    }
    lines.push(...formatInnerSummary(f.inner));
    lines.push("");
  }

  if (parsed.pairs.length > 0) {
    lines.push("--- 命令-响应配对摘要 (bSlot / bSeq) ---");
    for (const pair of parsed.pairs) {
      const reqDesc = pair.command.inner?.kind === "apduCommand"
        ? `${pair.command.inner.apdu.ins.name} (${pair.command.inner.apdu.apduCase})`
        : pair.command.messageName;
      const rspDesc = pair.response.inner?.kind === "atr"
        ? `ATR (${pair.response.inner.atr.protocols.join(",")})`
        : pair.response.inner?.kind === "apduResponse"
          ? `SW=${pair.response.inner.apdu.swHex}`
          : pair.response.messageName;
      lines.push(`  Slot ${pair.slot} Seq ${pair.seq}: ${reqDesc} -> ${rspDesc}`);
    }
  }
  return lines.join("\n").trimEnd();
}

function ukeyPacketParseRun(text, p = {}) {
  const rb = normalizeBytesArg(p.rawBytes);
  const input = (rb && rb.length) ? rb : text;
  const parsed = parseUkeyPacket(input, { inputEnc: p.inputEnc || "auto" });
  if (p.outputFormat === "json") {
    return JSON.stringify(parsed, null, 2);
  }
  return formatUkeyReport(parsed);
}

register({
  id: "ukeyPacketParse",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:analysis", "purpose:inspection", "data:bytes"],
  cat: "forensic",
  acceptsBytes: true,
  name: "USB CCID / UKey 报文解析",
  desc: "解析 USB CCID Rev 1.1 Bulk-OUT/IN 10 字节帧与 USBPCAP/PCAPNG 抓包，按 bSeq 配对并自动解码内嵌 ISO 7816-4 APDU、ATR 与 GM/T 0016/0017 SKF 智能密码钥匙交互",
  params: [
    {
      key: "inputEnc",
      label: "输入编码",
      labelKey: "op.ukeyPacketParse.param.inputEnc",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别 (Hex/Base64/PCAP)", labelKey: "op.ukeyPacketParse.param.inputEnc.auto" },
        { value: "hex", label: "Hex 十六进制", labelKey: "op.ukeyPacketParse.param.inputEnc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.ukeyPacketParse.param.inputEnc.base64" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.ukeyPacketParse.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读解析报告", labelKey: "op.ukeyPacketParse.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.ukeyPacketParse.param.outputFormat.json" },
      ],
    },
  ],
  run: ukeyPacketParseRun,
});
