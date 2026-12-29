/*
 * t816FangUrl.js — 兼容转发入口。
 *
 * 原独立拆分项 fangUrl 与 defangUrl 已合并为双向算子 `urlDefang`
 * （见 t816DefangUrl.js），并通过 registerAlias 永久保留旧 id 兼容。
 */
export { defangUrlRun, fangUrlRun } from "./t816DefangUrl.js";
