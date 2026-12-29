/*
 * serial.js — 序列化格式识别组（cat:'analysis'）。
 *
 * 覆盖（全部 run 单向，返回多行报告文本）：
 * - protobufParse：Protobuf wire 格式解析（无 schema，按 wire type 解析）
 * - msgpackParse：MessagePack 解析
 * - cborParse：CBOR 解析（RFC 8949）
 * - bsonParse：BSON 文档解析（bsonspec.org）
 * - phpSerializeParse：PHP serialize 解析
 * - javaSerializeIdent：Java 序列化 magic(0xACED) 识别 + 顶层结构
 *
 * 算法标准（照公开规范实现，不编造）：
 * - Protobuf: https://protobuf.dev/programming-guides/encoding/
 * - MessagePack: https://github.com/msgpack/msgpack/blob/master/spec.md
 * - CBOR: RFC 8949
 * - BSON: http://bsonspec.org/spec.html
 * - PHP serialize: https://www.php.net/manual/en/function.serialize.php
 * - Java: Java Object Serialization Protocol (java.io.ObjectStreamConstants)
 *
 * 二进制输入复用 compress.js 的 inputToBytes（hex/base64/utf8 自动识别）。
 */
import { register } from "./registry.js";
import { inputToBytes } from "./compress.js";
import { decodeUtf8Lossless } from "./bytesIo.js";

// BOM 保真的严格 UTF-8 解码（bytesIo 单一源）：非法序列抛 TypeError（同旧 fatal TextDecoder 语义），
// 唯一行为差异是合法 BOM（U+FEFF 开头）不再被静默吞掉。
function _decodeUtf8Fatal(bytes) {
  const r = decodeUtf8Lossless(bytes);
  if (!r.ok) throw new TypeError(r.reason);
  return r.text;
}

const INPUT_ENC_PARAM = {
  key: "inputEnc", label: "输入编码", type: "select", default: "auto",
  options: [
    { value: "auto", label: "自动（hex/base64/UTF-8）" },
    { value: "hex", label: "Hex" },
    { value: "base64", label: "Base64" },
    { value: "utf8", label: "UTF-8 文本" },
  ],
};

// ============ 通用工具 ============
function bytesToHex(bytes, max = 1024) {
  const n = Math.min(bytes.length, max);
  let s = "";
  for (let i = 0; i < n; i++) s += bytes[i].toString(16).padStart(2, "0");
  if (bytes.length > max) s += `…(${bytes.length} bytes)`;
  return s;
}
function tryUtf8(bytes) {
  if (bytes.length === 0) return null;
  try {
    const s = _decodeUtf8Fatal(bytes);
    let ctrl = 0;
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (c < 0x20 && c !== 0x0A && c !== 0x0D && c !== 0x09) ctrl++;
    }
    if (ctrl / s.length < 0.1) return s;
  } catch {}
  return null;
}
function hasBigInt() { return typeof BigInt !== "undefined"; }

// ============ Protobuf wire 解析 ============
function readVarint(bytes, pos) {
  let result = 0n;
  let shift = 0n;
  for (let count = 0; count < 10; count++) {
    if (pos >= bytes.length) throw new Error("varint 读取越界");
    const b = bytes[pos++];
    result |= BigInt(b & 0x7f) << shift;
    shift += 7n;
    if ((b & 0x80) === 0) return { value: result, pos };
  }
  throw new Error("varint 超过 10 字节（损坏）");
}
function zigzagDecode(n) { return (n >> 1n) ^ -(n & 1n); }

const PROTO_WIRE_TYPES = {
  0: "Varint", 1: "64-bit", 2: "Length-delimited",
  3: "Start group", 4: "End group", 5: "32-bit",
};

function protobufParseFields(bytes, depth = 0, maxDepth = 32) {
  const fields = [];
  let pos = 0;
  while (pos < bytes.length) {
    const fieldStart = pos;
    let key;
    try { ({ value: key, pos } = readVarint(bytes, pos)); }
    catch (e) { return { fields, consumed: pos, error: "key varint: " + e.message }; }
    const wireType = Number(key & 7n);
    const fieldNumber = Number(key >> 3n);
    if (fieldNumber <= 0) return { fields, consumed: pos, error: `非法 field number: ${fieldNumber}` };
    const f = { fieldNumber, wireType, wireTypeStr: PROTO_WIRE_TYPES[wireType] || `未知(${wireType})`, offset: fieldStart };
    try {
      if (wireType === 0) {
        let v; ({ value: v, pos } = readVarint(bytes, pos));
        f.value = v.toString();
        f.valueHex = "0x" + v.toString(16).toUpperCase();
        const zz = zigzagDecode(v);
        if (zz >= -1000000n && zz <= 1000000n) f.hint = `zigzag→${zz.toString()}`;
      } else if (wireType === 1) {
        if (pos + 8 > bytes.length) throw new Error("64-bit 数据不足");
        const b = bytes.slice(pos, pos + 8); pos += 8;
        f.valueHex = "0x" + bytesToHex(b).toUpperCase();
        const dv = new DataView(new ArrayBuffer(8));
        for (let i = 0; i < 8; i++) dv.setUint8(i, b[i]);
        let i64 = "";
        if (hasBigInt()) { try { i64 = dv.getBigInt64(0, true).toString(); } catch {} }
        f.value = `int64(LE)=${i64}, double(LE)=${dv.getFloat64(0, true)}`;
      } else if (wireType === 5) {
        if (pos + 4 > bytes.length) throw new Error("32-bit 数据不足");
        const b = bytes.slice(pos, pos + 4); pos += 4;
        f.valueHex = "0x" + bytesToHex(b).toUpperCase();
        const dv = new DataView(new ArrayBuffer(4));
        for (let i = 0; i < 4; i++) dv.setUint8(i, b[i]);
        f.value = `int32(LE)=${dv.getInt32(0, true)}, float(LE)=${dv.getFloat32(0, true)}`;
      } else if (wireType === 2) {
        let v; ({ value: v, pos } = readVarint(bytes, pos));
        const len = Number(v);
        if (len < 0 || pos + len > bytes.length) throw new Error(`length-delimited 长度 ${len} 越界`);
        const data = bytes.slice(pos, pos + len); pos += len;
        f.length = len;
        const str = tryUtf8(data);
        if (str !== null) {
          f.value = `string="${str}"`;
        } else if (depth < maxDepth) {
          try {
            const sub = protobufParseFields(data, depth + 1, maxDepth);
            if (sub.fields.length > 0 && !sub.error && sub.consumed === data.length) {
              f.value = `message(${sub.fields.length} fields)`;
              f.nested = sub.fields;
            } else {
              f.value = `bytes[${len}]=${bytesToHex(data, 32)}`;
            }
          } catch { f.value = `bytes[${len}]=${bytesToHex(data, 32)}`; }
        } else {
          f.value = `bytes[${len}]=${bytesToHex(data, 32)}`;
        }
      } else if (wireType === 3) { f.value = "（start group，已弃用）"; }
      else if (wireType === 4) { f.value = "（end group，已弃用）"; }
      else { return { fields, consumed: pos, error: `未知 wire type: ${wireType}` }; }
    } catch (e) {
      f.error = e.message;
      return { fields, consumed: pos, error: e.message };
    }
    fields.push(f);
  }
  return { fields, consumed: pos, error: null };
}

function formatProtobufFields(fields, indent = "") {
  const lines = [];
  for (const f of fields) {
    let line = `${indent}field ${f.fieldNumber} (${f.wireTypeStr}): ${f.value || ""}`;
    if (f.hint) line += `  [${f.hint}]`;
    if (f.valueHex) line += `  ${f.valueHex}`;
    line += `  @off=${f.offset}`;
    lines.push(line);
    if (f.nested && f.nested.length > 0) lines.push(...formatProtobufFields(f.nested, indent + "  "));
  }
  return lines;
}

function protobufParseRun(text, p) {
  const bytes = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : inputToBytes(text, p);
  if (bytes.length === 0) return "请输入 protobuf 二进制数据（hex 或 base64）";
  const lines = ["=== Protobuf Wire 解析 ===", `输入: ${bytes.length} 字节`, ""];
  const r = protobufParseFields(bytes);
  if (r.fields.length === 0) { lines.push("未解析出任何字段（输入可能不是合法 protobuf wire 格式）"); return lines.join("\n"); }
  lines.push(...formatProtobufFields(r.fields));
  if (r.error) { lines.push(""); lines.push(`⚠ 解析中断: ${r.error}`); }
  if (r.consumed < bytes.length) { lines.push(""); lines.push(`⚠ 仅消费 ${r.consumed}/${bytes.length} 字节，剩余 ${bytes.length - r.consumed} 字节未解析`); }
  return lines.join("\n");
}

// ============ MessagePack 解析 ============
function msgpackParse(bytes, pos = 0, depth = 0, maxDepth = 128) {
  if (depth > maxDepth) throw new Error("嵌套深度超限");
  if (pos < 0 || pos >= bytes.length) throw new Error("msgpack 读取越界");
  const ensure = (n, label) => {
    if (!Number.isSafeInteger(n) || n < 0 || pos + n > bytes.length) {
      throw new Error(`msgpack ${label} 截断越界（需要 ${n} 字节，仅剩 ${bytes.length - pos} 字节）`);
    }
  };
  const readU8 = (label) => { ensure(1, label); return bytes[pos++]; };
  const readU16 = (label) => { ensure(2, label); const v = (bytes[pos] << 8) | bytes[pos + 1]; pos += 2; return v; };
  const readU32 = (label) => {
    ensure(4, label);
    const v = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    pos += 4;
    return v;
  };
  const readSlice = (len, label) => { ensure(len, label); const d = bytes.slice(pos, pos + len); pos += len; return d; };
  const parseArray = (n) => {
    if (n > bytes.length - pos) throw new Error(`msgpack array 长度 ${n} 超出剩余字节数（${bytes.length - pos}）`);
    const arr = [];
    for (let i = 0; i < n; i++) { const v = msgpackParse(bytes, pos, depth + 1, maxDepth); pos = v.pos; arr.push(v); }
    return { value: arr, pos, type: "array", count: n };
  };
  const parseMap = (n) => {
    if (n > Math.floor((bytes.length - pos) / 2)) {
      throw new Error(`msgpack map 项数 ${n} 超出剩余字节数（${bytes.length - pos}）`);
    }
    const map = [];
    for (let i = 0; i < n; i++) {
      const k = msgpackParse(bytes, pos, depth + 1, maxDepth); pos = k.pos;
      const v = msgpackParse(bytes, pos, depth + 1, maxDepth); pos = v.pos;
      map.push({ key: k, value: v });
    }
    return { value: map, pos, type: "map", count: n };
  };

  const b = bytes[pos++];
  if (b <= 0x7f) return { value: b, pos, type: "uint8" };
  if (b >= 0x80 && b <= 0x8f) return parseMap(b & 0x0f);
  if (b >= 0x90 && b <= 0x9f) return parseArray(b & 0x0f);
  if (b >= 0xa0 && b <= 0xbf) {
    const d = readSlice(b & 0x1f, "fixstr");
    return { value: new TextDecoder("utf-8", { fatal: false }).decode(d), pos, type: "str" };
  }
  if (b === 0xc0) return { value: null, pos, type: "nil" };
  if (b === 0xc2) return { value: false, pos, type: "bool" };
  if (b === 0xc3) return { value: true, pos, type: "bool" };
  if (b === 0xc4) { const len = readU8("bin8 长度"); const d = readSlice(len, "bin8"); return { value: d, pos, type: "bin", length: len }; }
  if (b === 0xc5) { const len = readU16("bin16 长度"); const d = readSlice(len, "bin16"); return { value: d, pos, type: "bin", length: len }; }
  if (b === 0xc6) { const len = readU32("bin32 长度"); const d = readSlice(len, "bin32"); return { value: d, pos, type: "bin", length: len }; }
  if (b === 0xc7) { const len = readU8("ext8 长度"); const t = readU8("ext8 类型"); const d = readSlice(len, "ext8"); return { value: d, pos, type: "ext", extType: t, length: len }; }
  if (b === 0xc8) { const len = readU16("ext16 长度"); const t = readU8("ext16 类型"); const d = readSlice(len, "ext16"); return { value: d, pos, type: "ext", extType: t, length: len }; }
  if (b === 0xc9) { const len = readU32("ext32 长度"); const t = readU8("ext32 类型"); const d = readSlice(len, "ext32"); return { value: d, pos, type: "ext", extType: t, length: len }; }
  if (b === 0xca) { ensure(4, "float32"); const dv = new DataView(new ArrayBuffer(4)); for (let i = 0; i < 4; i++) dv.setUint8(i, bytes[pos + i]); pos += 4; return { value: dv.getFloat32(0, false), pos, type: "float32" }; }
  if (b === 0xcb) { ensure(8, "float64"); const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]); pos += 8; return { value: dv.getFloat64(0, false), pos, type: "float64" }; }
  if (b === 0xcc) return { value: readU8("uint8"), pos, type: "uint8" };
  if (b === 0xcd) return { value: readU16("uint16"), pos, type: "uint16" };
  if (b === 0xce) return { value: readU32("uint32"), pos, type: "uint32" };
  if (b === 0xcf) { ensure(8, "uint64"); const hi = readU32("uint64 高位"); const lo = readU32("uint64 低位"); return { value: hasBigInt() ? (BigInt(hi) << 32n | BigInt(lo)) : (hi * 0x100000000 + lo), pos, type: "uint64" }; }
  if (b === 0xd0) { const v = readU8("int8"); return { value: v > 0x7f ? v - 0x100 : v, pos, type: "int8" }; }
  if (b === 0xd1) { const v = readU16("int16"); return { value: v > 0x7fff ? v - 0x10000 : v, pos, type: "int16" }; }
  if (b === 0xd2) return { value: readU32("int32") | 0, pos, type: "int32" };
  if (b === 0xd3) { ensure(8, "int64"); const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]); pos += 8; return { value: hasBigInt() ? dv.getBigInt64(0, false) : dv.getFloat64(0, false), pos, type: "int64" }; }
  if (b >= 0xd4 && b <= 0xd8) { const sizes = { 0xd4: 1, 0xd5: 2, 0xd6: 4, 0xd7: 8, 0xd8: 16 }; const len = sizes[b]; const t = readU8("fixext 类型"); const d = readSlice(len, "fixext"); return { value: d, pos, type: "ext", extType: t, length: len }; }
  if (b === 0xd9) { const len = readU8("str8 长度"); const d = readSlice(len, "str8"); return { value: new TextDecoder("utf-8", { fatal: false }).decode(d), pos, type: "str" }; }
  if (b === 0xda) { const len = readU16("str16 长度"); const d = readSlice(len, "str16"); return { value: new TextDecoder("utf-8", { fatal: false }).decode(d), pos, type: "str" }; }
  if (b === 0xdb) { const len = readU32("str32 长度"); const d = readSlice(len, "str32"); return { value: new TextDecoder("utf-8", { fatal: false }).decode(d), pos, type: "str" }; }
  if (b === 0xdc) return parseArray(readU16("array16 长度"));
  if (b === 0xdd) return parseArray(readU32("array32 长度"));
  if (b === 0xde) return parseMap(readU16("map16 长度"));
  if (b === 0xdf) return parseMap(readU32("map32 长度"));
  if (b >= 0xe0) return { value: b - 0x100, pos, type: "int8" };
  throw new Error(`未知 msgpack 字节: 0x${b.toString(16).padStart(2, "0")} @pos=${pos - 1}`);
}

function formatMsgpack(node, indent = "") {
  const lines = [];
  const v = node.value, t = node.type;
  if (v === null && t === "nil") lines.push(`${indent}nil`);
  else if (t === "bool") lines.push(`${indent}${v}`);
  else if (t === "str") lines.push(`${indent}str: "${v}"`);
  else if (t === "bin") lines.push(`${indent}bin[${node.length}]: ${bytesToHex(v, 32)}`);
  else if (t === "ext") lines.push(`${indent}ext[${node.length}] type=${node.extType}: ${bytesToHex(v, 32)}`);
  else if (t === "float32" || t === "float64") lines.push(`${indent}${t}: ${v}`);
  else if (t === "array") { lines.push(`${indent}array[${node.count}]:`); for (const it of v) lines.push(...formatMsgpack(it, indent + "  ")); }
  else if (t === "map") { lines.push(`${indent}map[${node.count}]:`); for (const e of v) { const ks = e.key.type === "str" ? `"${e.key.value}"` : e.key.value; lines.push(`${indent}  ${ks}:`); lines.push(...formatMsgpack(e.value, indent + "    ")); } }
  else lines.push(`${indent}${t}: ${typeof v === "bigint" ? v.toString() : v}`);
  return lines;
}

function msgpackParseRun(text, p) {
  const bytes = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : inputToBytes(text, p);
  if (bytes.length === 0) return "请输入 MessagePack 二进制数据（hex 或 base64）";
  const lines = ["=== MessagePack 解析 ===", `输入: ${bytes.length} 字节`, ""];
  try {
    const r = msgpackParse(bytes, 0);
    lines.push(...formatMsgpack(r));
    if (r.pos < bytes.length) { lines.push(""); lines.push(`⚠ 仅消费 ${r.pos}/${bytes.length} 字节，剩余 ${bytes.length - r.pos} 字节`); }
  } catch (e) { lines.push(`⚠ 解析失败: ${e.message}`); }
  return lines.join("\n");
}

// ============ CBOR 解析（RFC 8949） ============
function cborReadHead(bytes, pos) {
  if (pos < 0 || pos >= bytes.length) throw new Error("cbor 读取越界");
  const b = bytes[pos++];
  const mt = b >> 5;          // major type 0-7
  const ai = b & 0x1f;        // additional info 0-31
  const need = (n) => {
    if (pos + n > bytes.length) throw new Error(`cbor 读取越界（截断：需要 ${n} 字节，仅剩 ${bytes.length - pos} 字节）`);
  };
  let value = null, rawAi = ai;
  if (ai < 24) value = ai;
  else if (ai === 24) { need(1); value = bytes[pos++]; }
  else if (ai === 25) { need(2); const dv = new DataView(new ArrayBuffer(2)); dv.setUint8(0, bytes[pos]); dv.setUint8(1, bytes[pos + 1]); pos += 2; value = dv.getUint16(0, false); }
  else if (ai === 26) { need(4); const dv = new DataView(new ArrayBuffer(4)); for (let i = 0; i < 4; i++) dv.setUint8(i, bytes[pos + i]); pos += 4; value = dv.getUint32(0, false); }
  else if (ai === 27) {
    need(8);
    if (hasBigInt()) {
      const dv = new DataView(new ArrayBuffer(8));
      for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]);
      pos += 8;
      value = dv.getBigUint64(0, false);
    } else {
      const hi = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
      const lo = ((bytes[pos + 4] << 24) | (bytes[pos + 5] << 16) | (bytes[pos + 6] << 8) | bytes[pos + 7]) >>> 0;
      pos += 8;
      value = hi * 0x100000000 + lo;
    }
  }
  else if (ai === 31) {
    // RFC 8949 §3.2.1：ai=31 仅允许用于 mt=2/3/4/5（不定长）与 mt=7（break）
    if (mt === 0 || mt === 1 || mt === 6) throw new Error(`cbor 非法 ai=31（major type ${mt} 不允许不定长标记）`);
    value = null;
  }
  else throw new Error(`cbor 保留 ai=${ai}`);
  return { mt, ai: rawAi, value, pos };
}

function cborLengthToSafeNum(aiVal, label, maxAvailable) {
  if (typeof aiVal === "bigint") {
    if (aiVal < 0n || aiVal > BigInt(maxAvailable)) {
      throw new Error(`cbor ${label} 长度 ${aiVal.toString()} 越界（剩余可用 ${maxAvailable}）`);
    }
    return Number(aiVal);
  }
  if (!Number.isSafeInteger(aiVal) || aiVal < 0 || aiVal > maxAvailable) {
    throw new Error(`cbor ${label} 长度 ${aiVal} 越界（剩余可用 ${maxAvailable}）`);
  }
  return aiVal;
}

function cborParse(bytes, pos = 0, depth = 0, maxDepth = 128) {
  if (depth > maxDepth) throw new Error("嵌套深度超限");
  const head = cborReadHead(bytes, pos);
  pos = head.pos;
  const { mt, ai, value: aiVal } = head;
  if (mt === 0) { // unsigned int
    return { value: aiVal, pos, type: "uint", mt: 0 };
  }
  if (mt === 1) { // negative int: -1 - n
    let n = aiVal;
    if (typeof n === "bigint") return { value: -1n - n, pos, type: "nint", mt: 1 };
    return { value: -1 - n, pos, type: "nint", mt: 1 };
  }
  if (mt === 2) { // byte string
    if (ai === 31) { // indefinite
      const chunks = [];
      while (true) {
        if (pos >= bytes.length) throw new Error("cbor indefinite bstr 未结束");
        if (bytes[pos] === 0xFF) { pos++; break; }
        const sub = cborParse(bytes, pos, depth + 1, maxDepth);
        pos = sub.pos;
        if (sub.mt !== 2 || sub.indefinite) throw new Error("indefinite bstr 含非定长 bstr 项");
        chunks.push(sub.value);
      }
      const total = chunks.reduce((a, c) => a + c.length, 0);
      const out = new Uint8Array(total); let o = 0;
      for (const c of chunks) { out.set(c, o); o += c.length; }
      return { value: out, pos, type: "bstr", mt: 2, indefinite: true };
    }
    const len = cborLengthToSafeNum(aiVal, "bstr", bytes.length - pos);
    const d = bytes.slice(pos, pos + len); pos += len;
    return { value: d, pos, type: "bstr", mt: 2, length: len };
  }
  if (mt === 3) { // text string
    if (ai === 31) {
      const chunks = [];
      while (true) {
        if (pos >= bytes.length) throw new Error("cbor indefinite tstr 未结束");
        if (bytes[pos] === 0xFF) { pos++; break; }
        const sub = cborParse(bytes, pos, depth + 1, maxDepth);
        pos = sub.pos;
        if (sub.mt !== 3 || sub.indefinite) throw new Error("indefinite tstr 含非定长 tstr 项");
        chunks.push(sub.value);
      }
      return { value: chunks.join(""), pos, type: "tstr", mt: 3, indefinite: true };
    }
    const len = cborLengthToSafeNum(aiVal, "tstr", bytes.length - pos);
    const s = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + len));
    pos += len;
    return { value: s, pos, type: "tstr", mt: 3, length: len };
  }
  if (mt === 4) { // array
    if (ai === 31) { // indefinite
      const arr = [];
      while (true) {
        if (pos >= bytes.length) throw new Error("cbor indefinite array 未结束");
        if (bytes[pos] === 0xFF) { pos++; break; }
        const sub = cborParse(bytes, pos, depth + 1, maxDepth);
        pos = sub.pos;
        arr.push(sub);
      }
      return { value: arr, pos, type: "array", mt: 4, indefinite: true };
    }
    const count = cborLengthToSafeNum(aiVal, "array", bytes.length - pos);
    const arr = [];
    for (let i = 0; i < count; i++) { const sub = cborParse(bytes, pos, depth + 1, maxDepth); pos = sub.pos; arr.push(sub); }
    return { value: arr, pos, type: "array", mt: 4, count };
  }
  if (mt === 5) { // map
    if (ai === 31) {
      const map = [];
      while (true) {
        if (pos >= bytes.length) throw new Error("cbor indefinite map 未结束");
        if (bytes[pos] === 0xFF) { pos++; break; }
        const k = cborParse(bytes, pos, depth + 1, maxDepth); pos = k.pos;
        const v = cborParse(bytes, pos, depth + 1, maxDepth); pos = v.pos;
        map.push({ key: k, value: v });
      }
      return { value: map, pos, type: "map", mt: 5, indefinite: true };
    }
    const count = cborLengthToSafeNum(aiVal, "map", Math.floor((bytes.length - pos) / 2));
    const map = [];
    for (let i = 0; i < count; i++) { const k = cborParse(bytes, pos, depth + 1, maxDepth); pos = k.pos; const v = cborParse(bytes, pos, depth + 1, maxDepth); pos = v.pos; map.push({ key: k, value: v }); }
    return { value: map, pos, type: "map", mt: 5, count };
  }
  if (mt === 6) { // tag
    const sub = cborParse(bytes, pos, depth + 1, maxDepth);
    pos = sub.pos;
    return { value: sub, pos, type: "tag", mt: 6, tag: aiVal };
  }
  if (mt === 7) { // simple/float/break（aiVal 已由 cborReadHead 读取后续字节）
    if (ai === 20) return { value: false, pos, type: "bool", mt: 7 };
    if (ai === 21) return { value: true, pos, type: "bool", mt: 7 };
    if (ai === 22) return { value: null, pos, type: "null", mt: 7 };
    if (ai === 23) return { value: undefined, pos, type: "undefined", mt: 7 };
    if (ai === 25) { // half-float (16 bit)，aiVal 是 uint16
      const h = aiVal;
      const sign = (h >> 15) & 1;
      const exp = (h >> 10) & 0x1f;
      const frac = h & 0x3ff;
      let val;
      if (exp === 0) val = (sign ? -1 : 1) * Math.pow(2, -14) * (frac / 1024);
      else if (exp === 31) val = frac ? NaN : (sign ? -Infinity : Infinity);
      else val = (sign ? -1 : 1) * Math.pow(2, exp - 15) * (1 + frac / 1024);
      return { value: val, pos, type: "float16", mt: 7 };
    }
    if (ai === 26) { // float32，aiVal 是 uint32
      const dv = new DataView(new ArrayBuffer(4)); dv.setUint32(0, aiVal, false);
      return { value: dv.getFloat32(0, false), pos, type: "float32", mt: 7 };
    }
    if (ai === 27) { // float64，aiVal 是 BigUint64 或 number
      const dv = new DataView(new ArrayBuffer(8));
      if (typeof aiVal === "bigint") dv.setBigUint64(0, aiVal, false);
      else { dv.setUint32(0, Math.floor(aiVal / 0x100000000), false); dv.setUint32(4, aiVal & 0xFFFFFFFF, false); }
      return { value: dv.getFloat64(0, false), pos, type: "float64", mt: 7 };
    }
    if (ai === 31) return { value: "break", pos, type: "break", mt: 7 };
    const sv = ai === 24 ? aiVal : ai;
    return { value: sv, pos, type: "simple", mt: 7, simple: sv };
  }
  throw new Error(`cbor 未知 major type: ${mt}`);
}

function formatCbor(node, indent = "") {
  const lines = [];
  const v = node.value, t = node.type;
  if (t === "uint") lines.push(`${indent}uint: ${typeof v === "bigint" ? v.toString() : v}`);
  else if (t === "nint") lines.push(`${indent}nint: ${typeof v === "bigint" ? v.toString() : v}`);
  else if (t === "bstr") lines.push(`${indent}bstr[${node.length ?? "?"}]: ${bytesToHex(v, 32)}${node.indefinite ? " (indefinite)" : ""}`);
  else if (t === "tstr") lines.push(`${indent}tstr: "${v}"${node.indefinite ? " (indefinite)" : ""}`);
  else if (t === "array") { lines.push(`${indent}array[${node.count ?? "?"}]:${node.indefinite ? " (indefinite)" : ""}`); for (const it of v) lines.push(...formatCbor(it, indent + "  ")); }
  else if (t === "map") { lines.push(`${indent}map[${node.count ?? "?"}]:${node.indefinite ? " (indefinite)" : ""}`); for (const e of v) { const ks = e.key.type === "tstr" ? `"${e.key.value}"` : (typeof e.key.value === "bigint" ? e.key.value.toString() : e.key.value); lines.push(`${indent}  ${ks}:`); lines.push(...formatCbor(e.value, indent + "    ")); } }
  else if (t === "tag") { lines.push(`${indent}tag(${typeof node.tag === "bigint" ? node.tag.toString() : node.tag}):`); lines.push(...formatCbor(v, indent + "  ")); }
  else if (t === "bool" || t === "null" || t === "undefined") lines.push(`${indent}${v}`);
  else if (t === "break") lines.push(`${indent}break`);
  else if (t.startsWith("float") || t === "simple") lines.push(`${indent}${t}: ${v}`);
  return lines;
}

function cborParseRun(text, p) {
  const bytes = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : inputToBytes(text, p);
  if (bytes.length === 0) return "请输入 CBOR 二进制数据（hex 或 base64）";
  const lines = ["=== CBOR 解析（RFC 8949） ===", `输入: ${bytes.length} 字节`, ""];
  try {
    const r = cborParse(bytes, 0);
    lines.push(...formatCbor(r));
    if (r.pos < bytes.length) { lines.push(""); lines.push(`⚠ 仅消费 ${r.pos}/${bytes.length} 字节，剩余 ${bytes.length - r.pos} 字节`); }
  } catch (e) { lines.push(`⚠ 解析失败: ${e.message}`); }
  return lines.join("\n");
}

// ============ BSON 解析（bsonspec.org） ============
const BSON_TYPES = {
  0x01: "double", 0x02: "string", 0x03: "document", 0x04: "array",
  0x05: "binary", 0x06: "undefined", 0x07: "ObjectId", 0x08: "bool",
  0x09: "datetime", 0x0A: "null", 0x0B: "regex", 0x0C: "dbPointer",
  0x0F: "javascript", 0x10: "int32", 0x11: "timestamp", 0x12: "int64",
  0x13: "decimal128", 0xFF: "minKey", 0x7F: "maxKey",
};
const BSON_BIN_SUBTYPES = {
  0x00: "generic", 0x01: "function", 0x02: "old binary", 0x03: "old UUID",
  0x04: "UUID", 0x05: "MD5", 0x06: "encrypted", 0x07: "column",
};

function readCString(bytes, pos, limit = bytes.length) {
  let end = pos;
  while (end < limit && bytes[end] !== 0) end++;
  if (end >= limit) throw new Error("cstring 无终止符");
  const s = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, end));
  return { value: s, pos: end + 1 };
}

function bsonParseDocument(bytes, pos = 0, depth = 0, maxDepth = 64, maxEnd = bytes.length) {
  if (depth > maxDepth) throw new Error("BSON 嵌套深度超限");
  const start = pos;
  if (pos + 4 > maxEnd) throw new Error("BSON 文档长度不足");
  const len = ((bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) | 0);
  pos += 4;
  if (len < 5 || start + len > maxEnd) throw new Error(`BSON 文档长度 ${len} 非法/越界`);
  const docEnd = start + len;
  const contentEnd = docEnd - 1; // 末字节（docEnd - 1）必须为文档终止符 0x00
  if (bytes[contentEnd] !== 0x00) throw new Error("BSON 文档缺少末尾 0x00 终止符");
  const need = (n, label) => {
    if (pos + n > contentEnd) throw new Error(`BSON ${label} 截断越界`);
  };
  const fields = [];
  while (pos < contentEnd) {
    const type = bytes[pos++];
    const name = readCString(bytes, pos, contentEnd); pos = name.pos;
    const typeName = BSON_TYPES[type] || `未知(0x${type.toString(16)})`;
    const field = { name: name.value, type, typeName };
    if (type === 0x01) { // double
      need(8, "double");
      const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]); pos += 8;
      field.value = dv.getFloat64(0, true);
    } else if (type === 0x02 || type === 0x0F) { // string / javascript
      need(4, "string 长度");
      const slen = (bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) | 0; pos += 4;
      if (slen < 1 || pos + slen > contentEnd) throw new Error(`BSON 字符串长度 ${slen} 非法/越界`);
      if (bytes[pos + slen - 1] !== 0x00) throw new Error("BSON 字符串缺少末尾 0x00 终止符");
      field.value = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + slen - 1)); pos += slen;
    } else if (type === 0x03) { // document
      const sub = bsonParseDocument(bytes, pos, depth + 1, maxDepth, contentEnd); pos = sub.pos;
      field.value = sub.fields; field.nested = true;
    } else if (type === 0x04) { // array
      const sub = bsonParseDocument(bytes, pos, depth + 1, maxDepth, contentEnd); pos = sub.pos;
      field.value = sub.fields; field.nested = true; field.isArray = true;
    } else if (type === 0x05) { // binary
      need(4, "binary 长度");
      const blen = (bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) | 0; pos += 4;
      if (blen < 0 || pos + 1 + blen > contentEnd) throw new Error(`BSON binary 长度 ${blen} 非法/越界`);
      const subtype = bytes[pos++];
      field.subtype = BSON_BIN_SUBTYPES[subtype] || `0x${subtype.toString(16)}`;
      field.value = bytes.slice(pos, pos + blen); pos += blen;
    } else if (type === 0x06) { // undefined (deprecated)
      field.value = undefined;
    } else if (type === 0x07) { // ObjectId
      need(12, "ObjectId");
      field.value = bytesToHex(bytes.slice(pos, pos + 12)); pos += 12;
    } else if (type === 0x08) { // bool
      need(1, "bool");
      field.value = bytes[pos++] !== 0;
    } else if (type === 0x09) { // datetime (int64 ms)
      need(8, "datetime");
      const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]); pos += 8;
      let ms = hasBigInt() ? dv.getBigInt64(0, true) : dv.getFloat64(0, true);
      field.value = `${ms} ms`;
    } else if (type === 0x0A) { // null
      field.value = null;
    } else if (type === 0x0B) { // regex
      const pat = readCString(bytes, pos, contentEnd); pos = pat.pos;
      const opt = readCString(bytes, pos, contentEnd); pos = opt.pos;
      field.value = `/${pat.value}/${opt.value}`;
    } else if (type === 0x10) { // int32
      need(4, "int32");
      field.value = (bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) | 0; pos += 4;
    } else if (type === 0x11) { // timestamp
      need(8, "timestamp");
      const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]); pos += 8;
      const inc = dv.getUint32(0, true); const t = dv.getUint32(4, true);
      field.value = `T:${t} I:${inc}`;
    } else if (type === 0x12) { // int64
      need(8, "int64");
      const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, bytes[pos + i]); pos += 8;
      field.value = hasBigInt() ? dv.getBigInt64(0, true).toString() : dv.getFloat64(0, true);
    } else if (type === 0x13) { // decimal128
      need(16, "decimal128");
      field.value = bytesToHex(bytes.slice(pos, pos + 16)); pos += 16;
    } else if (type === 0xFF || type === 0x7F) { // minKey/maxKey
      field.value = type === 0xFF ? "minKey" : "maxKey";
    } else {
      throw new Error(`BSON 类型 0x${type.toString(16)} 未实现`);
    }
    fields.push(field);
  }
  if (pos !== contentEnd || bytes[pos] !== 0x00) {
    throw new Error("BSON 文档元素边界与声明长度不匹配");
  }
  pos++; // 显式消费文档终止符 0x00，确保 pos === start + len
  return { fields, pos };
}

function formatBson(fields, indent = "") {
  const lines = [];
  for (const f of fields) {
    let valStr;
    if (f.value === null) valStr = "null";
    else if (typeof f.value === "boolean") valStr = String(f.value);
    else if (typeof f.value === "string") valStr = `"${f.value}"`;
    else if (typeof f.value === "number" || typeof f.value === "bigint") valStr = String(f.value);
    else if (f.value instanceof Uint8Array) valStr = `bin[${f.value.length}](${f.subtype || "?"}): ${bytesToHex(f.value, 32)}`;
    else if (f.nested) valStr = f.isArray ? `[${f.value.length} items]` : `{${f.value.length} fields}`;
    else valStr = String(f.value);
    lines.push(`${indent}"${f.name}" (${f.typeName}): ${valStr}`);
    if (f.nested) lines.push(...formatBson(f.value, indent + "  "));
  }
  return lines;
}

function bsonParseRun(text, p) {
  const bytes = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : inputToBytes(text, p);
  if (bytes.length === 0) return "请输入 BSON 二进制数据（hex 或 base64）";
  const lines = ["=== BSON 文档解析 ===", `输入: ${bytes.length} 字节`, ""];
  try {
    const r = bsonParseDocument(bytes, 0);
    lines.push(...formatBson(r.fields));
    if (r.pos < bytes.length) { lines.push(""); lines.push(`⚠ 仅消费 ${r.pos}/${bytes.length} 字节`); }
  } catch (e) { lines.push(`⚠ 解析失败: ${e.message}`); }
  return lines.join("\n");
}

// ============ PHP serialize 解析 ============
const _PHP_TE = new TextEncoder();
const _PHP_TD = new TextDecoder("utf-8", { fatal: false });

function phpSerializeParseBytes(bytes, pos = 0, depth = 0, maxDepth = 128) {
  if (depth > maxDepth) throw new Error("嵌套深度超限");
  const isWs = (b) => b === 0x20 || b === 0x09 || b === 0x0a || b === 0x0d;
  const skipWs = (p) => { while (p < bytes.length && isWs(bytes[p])) p++; return p; };
  const readUntil = (start, delimByte, label) => {
    let i = start;
    while (i < bytes.length && bytes[i] !== delimByte) i++;
    if (i >= bytes.length) throw new Error(label);
    return { text: _PHP_TD.decode(bytes.subarray(start, i)), next: i + 1 };
  };
  const parseNonNegInt = (str, label) => {
    if (!/^\d+$/.test(str)) throw new Error(`${label} 非法: ${str}`);
    const n = Number(str);
    if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${label} 越界: ${str}`);
    return n;
  };
  const expectByte = (idx, code, msg) => {
    if (idx >= bytes.length || bytes[idx] !== code) throw new Error(msg);
  };

  pos = skipWs(pos);
  if (pos >= bytes.length) throw new Error("PHP serialize: 输入结束");
  const t = String.fromCharCode(bytes[pos]);
  if (t === "N") { // null
    expectByte(pos + 1, 0x3b, "PHP N; 格式错");
    return { value: null, pos: pos + 2, type: "null" };
  }
  if (t === "b") { // bool
    expectByte(pos + 1, 0x3a, "PHP b: 格式错");
    if (pos + 2 >= bytes.length || (bytes[pos + 2] !== 0x30 && bytes[pos + 2] !== 0x31)) {
      throw new Error("PHP b:x; 布尔值须为 0 或 1");
    }
    expectByte(pos + 3, 0x3b, "PHP b:x; 格式错");
    return { value: bytes[pos + 2] === 0x31, pos: pos + 4, type: "bool" };
  }
  if (t === "i") { // int
    expectByte(pos + 1, 0x3a, "PHP i: 格式错");
    const r = readUntil(pos + 2, 0x3b, "PHP i:N; 缺 ;");
    if (!/^-?\d+$/.test(r.text)) throw new Error(`PHP int 非法: ${r.text}`);
    return { value: parseInt(r.text, 10), pos: r.next, type: "int" };
  }
  if (t === "d") { // float
    expectByte(pos + 1, 0x3a, "PHP d: 格式错");
    const r = readUntil(pos + 2, 0x3b, "PHP d:N; 缺 ;");
    if (!r.text) throw new Error("PHP float 为空");
    const fv = r.text === "INF" ? Infinity : (r.text === "-INF" ? -Infinity : (r.text === "NAN" ? NaN : Number(r.text)));
    if (Number.isNaN(fv) && r.text !== "NAN") throw new Error(`PHP float 非法: ${r.text}`);
    return { value: fv, pos: r.next, type: "float" };
  }
  if (t === "s") { // string: s:LEN:"VAL";（LEN 为 UTF-8 字节长度）
    expectByte(pos + 1, 0x3a, "PHP s: 格式错");
    const lr = readUntil(pos + 2, 0x3a, "PHP s:LEN: 缺 :");
    const len = parseNonNegInt(lr.text, "PHP string 长度");
    let i = lr.next;
    expectByte(i, 0x22, 'PHP s:LEN:" 缺 "');
    i++;
    if (i + len > bytes.length) throw new Error(`PHP string 声明长度 ${len} 字节超出剩余输入（${bytes.length - i} 字节）`);
    const val = _PHP_TD.decode(bytes.subarray(i, i + len));
    i += len;
    expectByte(i, 0x22, 'PHP s:LEN:"VAL" 缺闭合 "');
    i++;
    expectByte(i, 0x3b, 'PHP s:LEN:"VAL"; 缺 ;');
    i++;
    return { value: val, pos: i, type: "string", length: len };
  }
  if (t === "a") { // array: a:LEN:{ key;val;... }
    expectByte(pos + 1, 0x3a, "PHP a: 格式错");
    const lr = readUntil(pos + 2, 0x3a, "PHP a:LEN: 缺 :");
    const len = parseNonNegInt(lr.text, "PHP array 长度");
    let i = lr.next;
    expectByte(i, 0x7b, "PHP a:LEN:{ 缺 {");
    i++;
    if (len > Math.floor((bytes.length - i) / 4)) {
      throw new Error(`PHP array 声明项数 ${len} 超出剩余字节范围`);
    }
    const entries = [];
    for (let k = 0; k < len; k++) {
      const key = phpSerializeParseBytes(bytes, i, depth + 1, maxDepth); i = key.pos;
      const val = phpSerializeParseBytes(bytes, i, depth + 1, maxDepth); i = val.pos;
      entries.push({ key: key.value, value: val.value, keyType: key.type, valueType: val.type });
    }
    i = skipWs(i);
    expectByte(i, 0x7d, "PHP a:LEN:{... 缺 }");
    i++;
    return { value: entries, pos: i, type: "array", count: len };
  }
  if (t === "O") { // object: O:LEN:"Name":N:{ prop;... }
    expectByte(pos + 1, 0x3a, "PHP O: 格式错");
    const nr = readUntil(pos + 2, 0x3a, "PHP O:LEN: 缺 :");
    const nameLen = parseNonNegInt(nr.text, "PHP object 类名长度");
    let i = nr.next;
    expectByte(i, 0x22, 'PHP O:LEN:" 缺 "');
    i++;
    if (i + nameLen > bytes.length) throw new Error(`PHP object 类名长度 ${nameLen} 越界`);
    const className = _PHP_TD.decode(bytes.subarray(i, i + nameLen));
    i += nameLen;
    expectByte(i, 0x22, 'PHP O:LEN:"Name" 缺闭合 "');
    i++;
    expectByte(i, 0x3a, 'PHP O:LEN:"Name": 缺 :');
    i++;
    const pr = readUntil(i, 0x3a, 'PHP O:LEN:"Name":N: 缺 :');
    const propCount = parseNonNegInt(pr.text, "PHP object 属性数");
    i = pr.next;
    expectByte(i, 0x7b, "PHP O:...:{ 缺 {");
    i++;
    if (propCount > Math.floor((bytes.length - i) / 4)) {
      throw new Error(`PHP object 声明属性数 ${propCount} 超出剩余字节范围`);
    }
    const props = [];
    for (let k = 0; k < propCount; k++) {
      const key = phpSerializeParseBytes(bytes, i, depth + 1, maxDepth); i = key.pos;
      const val = phpSerializeParseBytes(bytes, i, depth + 1, maxDepth); i = val.pos;
      props.push({ key: key.value, value: val.value, keyType: key.type, valueType: val.type });
    }
    i = skipWs(i);
    expectByte(i, 0x7d, "PHP O:...:{... 缺 }");
    i++;
    return { value: props, pos: i, type: "object", className, count: propCount };
  }
  if (t === "C") { // serializable: C:LEN:"Name":DLEN:{DATA}
    expectByte(pos + 1, 0x3a, "PHP C: 格式错");
    const nr = readUntil(pos + 2, 0x3a, "PHP C:LEN: 缺 :");
    const nameLen = parseNonNegInt(nr.text, "PHP C 类名长度");
    let i = nr.next;
    expectByte(i, 0x22, 'PHP C:" 缺 "');
    i++;
    if (i + nameLen > bytes.length) throw new Error(`PHP C 类名长度 ${nameLen} 越界`);
    const className = _PHP_TD.decode(bytes.subarray(i, i + nameLen));
    i += nameLen;
    expectByte(i, 0x22, 'PHP C:"Name" 缺 "');
    i++;
    expectByte(i, 0x3a, "PHP C:...: 缺 :");
    i++;
    const dr = readUntil(i, 0x3a, "PHP C:...:DLEN: 缺 :");
    const dataLen = parseNonNegInt(dr.text, "PHP C 数据长度");
    i = dr.next;
    expectByte(i, 0x7b, "PHP C:...:{ 缺 {");
    i++;
    if (i + dataLen > bytes.length) throw new Error(`PHP C 数据长度 ${dataLen} 越界`);
    const data = _PHP_TD.decode(bytes.subarray(i, i + dataLen));
    i += dataLen;
    expectByte(i, 0x7d, "PHP C:...:{... 缺 }");
    i++;
    return { value: data, pos: i, type: "serializable", className, length: dataLen };
  }
  if (t === "r" || t === "R") { // reference
    expectByte(pos + 1, 0x3a, "PHP r: 格式错");
    const rr = readUntil(pos + 2, 0x3b, "PHP r:N; 缺 ;");
    const refId = parseNonNegInt(rr.text, "PHP reference 编号");
    return { value: refId, pos: rr.next, type: t === "r" ? "ref" : "refObj" };
  }
  throw new Error(`PHP serialize 未知类型 '${t}' @byte=${pos}`);
}

function phpSerializeParse(text, pos = 0, depth = 0, maxDepth = 128) {
  const s = String(text == null ? "" : text);
  const slice = pos > 0 ? s.slice(pos) : s;
  const bytes = _PHP_TE.encode(slice);
  const res = phpSerializeParseBytes(bytes, 0, depth, maxDepth);
  const consumedChars = _PHP_TD.decode(bytes.subarray(0, res.pos)).length;
  return { ...res, pos: pos + consumedChars };
}

function formatPhp(node, indent = "") {
  const lines = [];
  const v = node.value, t = node.type;
  if (t === "null") lines.push(`${indent}null`);
  else if (t === "bool") lines.push(`${indent}bool: ${v}`);
  else if (t === "int") lines.push(`${indent}int: ${v}`);
  else if (t === "float") lines.push(`${indent}float: ${v}`);
  else if (t === "string") lines.push(`${indent}string[${node.length}]: "${v}"`);
  else if (t === "array") { lines.push(`${indent}array[${node.count}]:`); for (const e of v) { lines.push(`${indent}  [${e.key}] (${e.keyType}):`); lines.push(...formatPhp({ value: e.value, type: e.valueType }, indent + "    ")); } }
  else if (t === "object") { lines.push(`${indent}object(${node.className})[${node.count}]:`); for (const e of v) { lines.push(`${indent}  ${e.key} (${e.keyType}):`); lines.push(...formatPhp({ value: e.value, type: e.valueType }, indent + "    ")); } }
  else if (t === "serializable") lines.push(`${indent}serializable(${node.className})[${node.length}]: "${v}"`);
  else if (t === "ref") lines.push(`${indent}&${v} (reference)`);
  else if (t === "refObj") lines.push(`${indent}&${v} (object reference)`);
  return lines;
}

function phpSerializeParseRun(text) {
  const s = String(text).trim();
  if (!s) return "请输入 PHP serialize() 字符串";
  const lines = ["=== PHP serialize 解析 ===", `输入: ${s.length} 字符`, ""];
  try {
    const r = phpSerializeParse(s, 0);
    lines.push(...formatPhp(r));
    if (r.pos < s.length) { lines.push(""); lines.push(`⚠ 仅消费 ${r.pos}/${s.length} 字符，剩余: "${s.slice(r.pos, r.pos + 40)}"`); }
  } catch (e) { lines.push(`⚠ 解析失败: ${e.message}`); }
  return lines.join("\n");
}

// ============ Java 序列化识别 ============
const JAVA_TC = {
  0x70: "TC_NULL", 0x71: "TC_REFERENCE", 0x72: "TC_CLASSDESC",
  0x73: "TC_OBJECT", 0x74: "TC_STRING", 0x75: "TC_ARRAY",
  0x76: "TC_CLASS", 0x77: "TC_BLOCKDATA", 0x78: "TC_ENDBLOCKDATA",
  0x79: "TC_RESET", 0x7A: "TC_BLOCKDATALONG", 0x7B: "TC_EXCEPTION",
  0x7C: "TC_LONGSTRING", 0x7D: "TC_PROXYCLASSDESC", 0x7E: "TC_ENUM",
};
const JAVA_BASE_WIRE_HANDLE = 0x7E0000;

function javaSerializeIdentRun(text, p) {
  const bytes = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : inputToBytes(text, p);
  if (bytes.length === 0) return "请输入 Java 序列化二进制数据（hex 或 base64）";
  const lines = ["=== Java 序列化识别 ===", `输入: ${bytes.length} 字节`, ""];

 // magic 0xACED + version 0x0005
  if (bytes.length < 4) { lines.push("⚠ 输入不足 4 字节，无法识别 Java magic"); return lines.join("\n"); }
  const magic = (bytes[0] << 8) | bytes[1];
  const version = (bytes[2] << 8) | bytes[3];
  if (magic !== 0xACED) {
    lines.push(`⚠ magic 不匹配: 期望 0xACED，得到 0x${magic.toString(16).toUpperCase()}`);
    lines.push("  （Java 序列化流必须以 0xACED 0x0005 开头）");
    return lines.join("\n");
  }
  lines.push(`✓ Magic: 0xACED (Java Object Serialization)`);
  lines.push(`✓ Version: 0x${version.toString(16).toUpperCase()}${version === 5 ? " (正确)" : " (非标准，期望 0x0005)"}`);
  lines.push("");

 // 顶层结构扫描（严格边界检查 + 字段数/行数护栏，防止截断流放大垃圾输出）
  const MAX_JAVA_FIELDS = 4096;
  const MAX_BLOCK_LINES = 2000;
  let pos = 4;
  const handles = [];
  const blockLines = [];
  const ensure = (n, label) => {
    if (!Number.isSafeInteger(n) || n < 0 || pos + n > bytes.length) {
      throw new Error(`${label} 截断越界（需要 ${n} 字节，仅剩 ${bytes.length - pos} 字节）`);
    }
  };
  const readU16 = (label) => { ensure(2, label); const v = (bytes[pos] << 8) | bytes[pos + 1]; pos += 2; return v; };
  const readU32 = (label) => {
    ensure(4, label);
    const v = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    pos += 4;
    return v;
  };
  const pushLine = (line) => {
    if (blockLines.length >= MAX_BLOCK_LINES) {
      throw new Error(`输出行数超过安全上限 ${MAX_BLOCK_LINES}，已中止扫描`);
    }
    blockLines.push(line);
  };
  try {
    while (pos < bytes.length) {
      const tc = bytes[pos];
      const tcName = JAVA_TC[tc] || `0x${tc.toString(16).padStart(2, "0")}`;
      if (tc === 0x78) { // TC_ENDBLOCKDATA
        pos++;
        pushLine(`  @${pos - 1}: TC_ENDBLOCKDATA`);
        continue;
      }
      if (tc === 0x70) { // TC_NULL
        pos++;
        handles.push({ type: "null" });
        pushLine(`  @${pos - 1}: TC_NULL`);
        continue;
      }
      if (tc === 0x74) { // TC_STRING
        const start = pos++;
        const len = readU16("TC_STRING 长度");
        ensure(len, "TC_STRING 内容");
        const str = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + len));
        pos += len;
        handles.push({ type: "string", value: str });
        pushLine(`  @${start}: TC_STRING (handle #${handles.length - 1}): "${str}"`);
        continue;
      }
      if (tc === 0x7C) { // TC_LONGSTRING
        const start = pos++;
        const hi = readU32("TC_LONGSTRING 高 32 位长度");
        const lo = readU32("TC_LONGSTRING 低 32 位长度");
        const lenBig = hasBigInt() ? (BigInt(hi) << 32n | BigInt(lo)) : BigInt(hi * 0x100000000 + lo);
        if (lenBig > BigInt(bytes.length - pos)) {
          throw new Error(`TC_LONGSTRING 长度 ${lenBig.toString()} 越界（仅剩 ${bytes.length - pos} 字节）`);
        }
        const len = Number(lenBig);
        const str = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + len));
        pos += len;
        handles.push({ type: "longstring", value: str });
        pushLine(`  @${start}: TC_LONGSTRING (handle #${handles.length - 1}): "${str}"`);
        continue;
      }
      if (tc === 0x72) { // TC_CLASSDESC
        const start = pos++;
        const nameLen = readU16("TC_CLASSDESC 类名长度");
        ensure(nameLen, "TC_CLASSDESC 类名");
        const className = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + nameLen));
        pos += nameLen;
        ensure(8, "TC_CLASSDESC serialVersionUID");
        const suid = bytesToHex(bytes.slice(pos, pos + 8)); pos += 8;
        ensure(1, "TC_CLASSDESC flags");
        const flags = bytes[pos++];
        const flagStr = [];
        if (flags & 0x01) flagStr.push("SC_WRITE_METHOD");
        if (flags & 0x02) flagStr.push("SC_BLOCK_DATA");
        if (flags & 0x04) flagStr.push("SC_SERIALIZABLE");
        if (flags & 0x08) flagStr.push("SC_EXTERNALIZABLE");
        if (flags & 0x10) flagStr.push("SC_ENUM");
        const fieldCount = readU16("TC_CLASSDESC fieldCount");
        // 每个字段描述至少占 3 字节（1B 类型码 + 2B 字段名长度），先验上界拦截截断流放大
        if (fieldCount > MAX_JAVA_FIELDS || fieldCount * 3 > bytes.length - pos) {
          throw new Error(`TC_CLASSDESC 声明字段数 ${fieldCount} 超出剩余字节范围（仅剩 ${bytes.length - pos} 字节）`);
        }
        const fields = [];
        for (let i = 0; i < fieldCount; i++) {
          ensure(3, "TC_CLASSDESC 字段头");
          const ftype = String.fromCharCode(bytes[pos++]);
          const fnameLen = readU16("TC_CLASSDESC 字段名长度");
          ensure(fnameLen, "TC_CLASSDESC 字段名");
          const fname = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + fnameLen));
          pos += fnameLen;
          let className2 = "";
          if (ftype === "L" || ftype === "[") {
            ensure(1, "TC_CLASSDESC 对象字段类型标记");
            const ref = bytes[pos++];
            if (ref === 0x74) { // TC_STRING
              const slen = readU16("TC_CLASSDESC 对象类型名长度");
              ensure(slen, "TC_CLASSDESC 对象类型名");
              className2 = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + slen));
              pos += slen;
            } else if (ref === 0x7C) { // TC_LONGSTRING
              const rhi = readU32("TC_CLASSDESC 对象长类型名高位");
              const rlo = readU32("TC_CLASSDESC 对象长类型名低位");
              const rlenBig = (BigInt(rhi) << 32n) | BigInt(rlo);
              if (rlenBig > BigInt(bytes.length - pos)) {
                throw new Error(`TC_CLASSDESC 对象长类型名长度 ${rlenBig.toString()} 越界`);
              }
              const rlen = Number(rlenBig);
              className2 = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(pos, pos + rlen));
              pos += rlen;
            } else if (ref === 0x71) { // TC_REFERENCE
              ensure(4, "TC_CLASSDESC 对象类型句柄引用");
              pos += 4;
            } else {
              throw new Error(`TC_CLASSDESC 对象字段非法类型标记 0x${ref.toString(16).padStart(2, "0")}`);
            }
          }
          fields.push({ type: ftype, name: fname, className: className2 });
        }
        handles.push({ type: "classdesc", className, suid, flags: flagStr.join("|"), fields });
        pushLine(`  @${start}: TC_CLASSDESC (handle #${handles.length - 1}):`);
        pushLine(`    className: ${className}`);
        pushLine(`    serialVersionUID: ${suid}`);
        pushLine(`    flags: ${flagStr.join(" | ") || "(none)"}`);
        pushLine(`    fields (${fieldCount}):`);
        for (const f of fields) {
          pushLine(`      ${f.type} ${f.name}${f.className ? ` : ${f.className}` : ""}`);
        }
        continue;
      }
      if (tc === 0x73) { // TC_OBJECT
        const start = pos++;
        pushLine(`  @${start}: TC_OBJECT`);
        continue;
      }
      if (tc === 0x77) { // TC_BLOCKDATA
        const start = pos++;
        ensure(1, "TC_BLOCKDATA 长度");
        const len = bytes[pos++];
        ensure(len, "TC_BLOCKDATA 数据");
        const data = bytes.slice(pos, pos + len); pos += len;
        pushLine(`  @${start}: TC_BLOCKDATA (${len} bytes): ${bytesToHex(data, 32)}`);
        continue;
      }
      if (tc === 0x7A) { // TC_BLOCKDATALONG
        const start = pos++;
        const len = readU32("TC_BLOCKDATALONG 长度");
        ensure(len, "TC_BLOCKDATALONG 数据");
        const data = bytes.slice(pos, pos + len); pos += len;
        pushLine(`  @${start}: TC_BLOCKDATALONG (${len} bytes): ${bytesToHex(data, 32)}`);
        continue;
      }
      if (tc === 0x71) { // TC_REFERENCE
        const start = pos++;
        const handle = readU32("TC_REFERENCE 句柄");
        pushLine(`  @${start}: TC_REFERENCE → handle 0x${handle.toString(16).toUpperCase()} (#${handle - JAVA_BASE_WIRE_HANDLE})`);
        continue;
      }
      if (tc === 0x79) { // TC_RESET
        pos++;
        pushLine(`  @${pos - 1}: TC_RESET`);
        continue;
      }
      pushLine(`  @${pos}: ${tcName} (未深入解析)`);
      pos++;
    }
  } catch (e) {
    blockLines.push(`  ⚠ 扫描中断 @pos=${pos}: ${e.message}`);
  }

  lines.push("--- 顶层结构 ---");
  if (blockLines.length === 0) lines.push("  （无顶层内容标记）");
  else lines.push(...blockLines);
  lines.push("");
  lines.push(`句柄数: ${handles.length}`);
  lines.push("说明: 完整 Java 序列化解析复杂，此处识别 magic + 扫描顶层 TC_* 标记（TC_STRING/TC_CLASSDESC/TC_BLOCKDATA 等提取关键信息）。");
  return lines.join("\n");
}

// ============ 注册 ============
const SERIAL_PARSE_IO_PRESENTATION = {
  version: 1,
  input: { run: { owner: "operation", defaultView: "text", parameter: "inputEnc" } },
};
register({
  id: "protobufParse",
  ioPresentation: SERIAL_PARSE_IO_PRESENTATION,
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"parse"},
  tags: ["domain:encoding","scope:format","data:bytes"],
  cat: "data", name: "Protobuf Wire 解析",
  desc: "无 schema 解析 protobuf wire 格式（varint/64-bit/length-delimited/32-bit，自动尝试嵌套 message 与字符串）",
  params: [INPUT_ENC_PARAM],
  run: protobufParseRun,
  acceptsBytes: true,
});
register({
  id: "msgpackParse",
  ioPresentation: SERIAL_PARSE_IO_PRESENTATION,
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"parse"},
  tags: ["domain:encoding","scope:format","data:bytes"],
  cat: "data", name: "MessagePack 解析",
  desc: "解析 MessagePack 二进制（全类型：nil/bool/int/float/str/bin/array/map/ext）",
  params: [INPUT_ENC_PARAM],
  run: msgpackParseRun,
  acceptsBytes: true,
});
register({
  id: "cborParse",
  ioPresentation: SERIAL_PARSE_IO_PRESENTATION,
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"parse"},
  tags: ["domain:encoding","scope:format","data:bytes"],
  cat: "data", name: "CBOR 解析",
  desc: "解析 CBOR 二进制（RFC 8949，含 major type 0-7、indefinite length、tag、half/float）",
  params: [INPUT_ENC_PARAM],
  run: cborParseRun,
  acceptsBytes: true,
});
register({
  id: "bsonParse",
  ioPresentation: SERIAL_PARSE_IO_PRESENTATION,
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"parse"},
  tags: ["domain:encoding","scope:format","data:bytes"],
  cat: "data", name: "BSON 文档解析",
  desc: "解析 BSON 文档（bsonspec.org：double/string/document/array/binary/ObjectId/bool/datetime/null/int32/int64 等）",
  params: [INPUT_ENC_PARAM],
  run: bsonParseRun,
  acceptsBytes: true,
});
register({
  id: "phpSerializeParse",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"parse"},
  tags: ["domain:encoding","scope:format","data:text"],
  cat: "data", name: "PHP serialize 解析",
  desc: "解析 PHP serialize() 字符串（N/b/i/d/s/a/O/C/r/R 全类型，递归嵌套）",
  params: [],
  run: phpSerializeParseRun,
});
register({
  id: "javaSerializeIdent",
  ioPresentation: SERIAL_PARSE_IO_PRESENTATION,
  metadataVersion: 1,
  actionKind: "identify",
  actionVerbs: {"run":"inspect"},
  tags: ["domain:forensics","scope:format","data:bytes"],
  cat: "data", name: "Java 序列化识别",
  desc: "识别 Java Object Serialization magic(0xACED) + 扫描顶层 TC_* 标记（TC_STRING/TC_CLASSDESC/TC_BLOCKDATA 等关键信息）",
  params: [INPUT_ENC_PARAM],
  run: javaSerializeIdentRun,
  acceptsBytes: true,
});

export {
  protobufParseFields, msgpackParse, cborParse, bsonParseDocument,
  phpSerializeParse, readVarint, cborReadHead,
};
