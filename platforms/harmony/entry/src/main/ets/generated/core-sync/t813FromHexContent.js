/*
 * t813FromHexContent.js — 兼容转发入口。
 *
 * 原独立拆分项 fromHexContent 与 toHexContent 已合并为双向算子 `hexContent`
 * （见 t813ToHexContent.js），并通过 registerAlias 永久保留旧 id 兼容。
 */
export { hexContentEncode, hexContentDecode } from "./t813ToHexContent.js";
