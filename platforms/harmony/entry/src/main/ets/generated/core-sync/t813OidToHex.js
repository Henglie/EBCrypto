/*
 * t813OidToHex.js — ASN.1 OID ↔ 十六进制双向编解码（oidHex，ITU-T X.690 §8.19）。
 *
 * 合并原独立拆分项 oidToHex（编码）与 hexToOid（解码）为单一双向 op `oidHex`，
 * 并通过 registerAlias + LEGACY_OP_IDS 永久保留旧 id `oidToHex` / `hexToOid` 的 100% 兼容。
 *
 * - encode：点分十进制 OID → ASN.1 内容字节小写连续十六进制（首段 40*X+Y + base-128 varint）。
 * - decode：ASN.1 内容字节十六进制（不含 06 标签与长度）→ 点分十进制 OID。
 * 纯本地计算，零依赖、零外发。
 */
import { register, registerAlias } from "./registry.js";
import { encodeBase128, decodeBase128, parseHexBytes, bytesToHexLower } from "./t813Common.js";

export function oidToHexRun(text) {
  const raw = String(text == null ? "" : text).trim();
  if (!raw) throw new Error("OID 输入为空");
  const arcs = raw.split(".").map((s) => s.trim());
  if (arcs.length < 2) throw new Error("OID 至少需要两段：X.Y");
  const nums = arcs.map((s) => {
    if (!/^\d+$/.test(s)) throw new Error("OID 段必须是非负十进制整数：" + JSON.stringify(s));
    return Number(s);
  });
  const first = nums[0], second = nums[1];
  if (first > 2) throw new Error("OID 首段必须为 0/1/2，得到 " + first);
  if (first < 2 && second > 39) throw new Error("首段为 " + first + " 时第二段必须 ≤ 39，得到 " + second);
  const out = encodeBase128(40 * first + second);
  for (let i = 2; i < nums.length; i++) {
    const enc = encodeBase128(nums[i]);
    for (const b of enc) out.push(b);
  }
  return bytesToHexLower(Uint8Array.from(out));
}

export function hexToOidRun(text) {
  const bytes = parseHexBytes(text);
  const parts = [];
  let i = 0;
  while (i < bytes.length) {
    const [v, next] = decodeBase128(bytes, i);
    parts.push(v);
    i = next;
  }
  const first = parts.shift();
  const x = first < 40 ? 0 : (first < 80 ? 1 : 2);
  const y = first - 40 * x;
  return [x, y].concat(parts).join(".");
}

register({
  id: "oidHex",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  cat: "asym",
  name: "ASN.1 OID ↔ 十六进制",
  desc: "ITU-T X.690 §8.19 ASN.1 OBJECT IDENTIFIER 内容字节双向编解码：encode 将点分 OID 编成十六进制（首段 40*X+Y + base-128 varint），decode 将十六进制还原为点分 OID",
  params: [],
  encode: oidToHexRun,
  decode: hexToOidRun,
});

registerAlias({
  id: "oidToHex",
  aliasOf: "oidHex",
  dir: "encode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", run: "encode" },
  tags: ["domain:encoding", "data:text"],
  name: "对象标识符 → 十六进制",
  desc: "把点分十进制 OID 编码为 ASN.1 内容字节的十六进制（首段 40*X+Y + base-128 varint）。依据 ITU-T X.690 §8.19",
  params: [],
  encode: oidToHexRun,
  run: oidToHexRun,
});

registerAlias({
  id: "hexToOid",
  aliasOf: "oidHex",
  dir: "decode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { decode: "decode", run: "decode" },
  tags: ["domain:encoding", "data:text"],
  name: "十六进制 → 对象标识符",
  desc: "把 ASN.1 OBJECT IDENTIFIER 的十六进制内容（不含 06/长度）解为点分十进制，首段按 40*X+Y 还原。依据 ITU-T X.690 §8.19",
  params: [],
  decode: hexToOidRun,
  run: hexToOidRun,
});
