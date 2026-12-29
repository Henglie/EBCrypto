/*
 * t813ToHexContent.js — SNORT Hex Content 双向编解码（hexContent）。
 *
 * 合并原独立拆分项 toHexContent（编码）与 fromHexContent（解码）为单一双向 op `hexContent`，
 * 同时通过 registerAlias + LEGACY_OP_IDS 永久保留旧 id `toHexContent` / `fromHexContent`
 * 对配方、深链、批处理与 CLI/MCP 的 100% 向后兼容。
 *
 * 规则口径（SNORT / Suricata content 竖线十六进制语法）：
 * - encode：把不可打印/特殊字节转为 |hh hh| 段；支持 special / specialSpaces / all 与字节间空格开关；
 *   输入按原始字节流（字节视图优先，否则 UTF-8）。
 * - decode：匹配 |HH HH ...| 段并还原为原始字节（Latin-1 输出），段外文本原样保留；
 *   段内按空白分组、每组每 2 个 hex 字符取 1 字节。
 * 纯本地计算，零依赖、零外发。
 */
import { register, registerAlias } from "./registry.js";
import { bytesOf, bytesToHexLower } from "./t813Common.js";

export function hexContentEncode(text, p) {
  const bytes = bytesOf(text, p);
  const convert = (p && p.convert) ? String(p.convert) : "special";
  const spaces = !!(p && p.spaces);
  if (convert === "all") {
    const result = "|" + bytesToHexLower(bytes, " ") + "|";
    return spaces ? result : result.replace(/ /g, "");
  }
  let output = "";
  let inHex = false;
  const convertSpaces = convert === "specialSpaces";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    const special = (b === 32 && convertSpaces) || (b < 48 && b !== 32) ||
      (b > 57 && b < 65) || (b > 90 && b < 97) || b > 122;
    if (special) {
      if (!inHex) {
        output += "|";
        inHex = true;
      } else if (spaces) output += " ";
      output += (b >>> 4).toString(16) + (b & 0x0f).toString(16);
    } else {
      if (inHex) {
        output += "|";
        inHex = false;
      }
      output += String.fromCharCode(b);
    }
  }
  if (inHex) output += "|";
  return output;
}

export function hexContentDecode(text) {
  const input = String(text == null ? "" : text);
  const regex = /\|([a-f\d ]{2,})\|/gi;
  const out = [];
  let m, i = 0;
  while ((m = regex.exec(input))) {
    while (i < m.index) out.push(input[i++]);
    for (const chunk of m[1].split(" ")) {
      if (!chunk) continue;
      for (let j = 0; j < chunk.length; j += 2) {
        out.push(String.fromCharCode(parseInt(chunk.substr(j, 2), 16)));
      }
    }
    i = regex.lastIndex;
  }
  while (i < input.length) out.push(input[i++]);
  return out.join("");
}

const ENCODE_PARAMS = [
  {
    key: "convert",
    dir: "encode",
    label: "转换范围",
    labelKey: "op.hexContent.param.convert",
    type: "select",
    default: "special",
    options: [
      { value: "special", label: "仅特殊字符", labelKey: "op.hexContent.convert.special" },
      { value: "specialSpaces", label: "特殊字符 + 空格", labelKey: "op.hexContent.convert.specialSpaces" },
      { value: "all", label: "全部字符", labelKey: "op.hexContent.convert.all" },
    ],
  },
  {
    key: "spaces",
    dir: "encode",
    label: "字节间加空格",
    labelKey: "op.hexContent.param.spaces",
    type: "bool",
    default: false,
  },
];

register({
  id: "hexContent",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:bytes", "data:text"],
  cat: "data",
  name: "SNORT Hex Content",
  desc: "SNORT / Suricata 规则 content 竖线十六进制段双向编解码：编码将不可打印或特殊字节转为 |hh hh|，解码将 |41 42 3a| 还原为字符，段外文本原样保留",
  acceptsBytes: true,
  params: ENCODE_PARAMS,
  encode: hexContentEncode,
  decode: hexContentDecode,
});

// 旧 id 兼容别名（不进入 OPS，保持旧配方 / 深链 / CLI / MCP / CSV 批处理 100% 可用）
registerAlias({
  id: "toHexContent",
  aliasOf: "hexContent",
  dir: "encode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", run: "encode" },
  tags: ["domain:encoding", "data:bytes"],
  name: "SNORT Hex Content 编码",
  desc: "把不可打印/特殊字节编码为 SNORT 的 |hh hh| 内容段；可选包含空格或全字符转 hex（To Hex Content）",
  acceptsBytes: true,
  params: ENCODE_PARAMS.map(({ dir: _dir, ...rest }) => rest),
  encode: hexContentEncode,
  run: hexContentEncode,
});

registerAlias({
  id: "fromHexContent",
  aliasOf: "hexContent",
  dir: "decode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { decode: "decode", run: "decode" },
  tags: ["domain:encoding", "data:text"],
  name: "SNORT Hex Content 解码",
  desc: "把 SNORT 规则里的 |41 42 3a| 十六进制内容段还原为字符；段外文本保持不变（From Hex Content）",
  acceptsBytes: false,
  params: [],
  decode: hexContentDecode,
  run: hexContentDecode,
});
