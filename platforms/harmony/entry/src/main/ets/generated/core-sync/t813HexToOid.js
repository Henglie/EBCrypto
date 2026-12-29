/*
 * t813HexToOid.js — 兼容转发入口。
 *
 * 原独立拆分项 hexToOid 与 oidToHex 已合并为双向算子 `oidHex`
 * （见 t813OidToHex.js），并通过 registerAlias 永久保留旧 id 兼容。
 */
export { oidToHexRun, hexToOidRun } from "./t813OidToHex.js";
