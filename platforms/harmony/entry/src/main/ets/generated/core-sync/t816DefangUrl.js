/*
 * t816DefangUrl.js — URL Defang / Fang 双向脱敏与还原（urlDefang）。
 *
 * 合并原独立拆分项 defangUrl（脱敏）与 fangUrl（还原）为单一双向 op `urlDefang`，
 * 并通过 registerAlias + LEGACY_OP_IDS 永久保留旧 id `defangUrl` / `fangUrl` 的 100% 兼容。
 *
 * - encode（Defang）：. → [.]、http → hxxp、:// → [://]，可选仅处理完整 URL / 域名 / 全文。
 * - decode（Fang）：[.] → .、hxxp → http、[://] → ://，三项可分别开关。
 * 纯本地计算，零依赖、零外发。
 */
import { register, registerAlias } from "./registry.js";

const PROTOCOL = "[A-Z]+://";
const HOSTNAME = "[-\\w]+(?:\\.\\w[-\\w]*)+";
const PORT = ":\\d+";
const PATH = "/[^.!,?\"<>\\[\\]{}\\s\\x7F-\\xFF]*" +
  "(?:[.!,?]+[^.!,?\"<>\\[\\]{}\\s\\x7F-\\xFF]+)*";
const URL_REGEX = new RegExp(PROTOCOL + HOSTNAME + "(?:" + PORT + ")?(?:" + PATH + ")?", "ig");
const DOMAIN_REGEX = /\b((?=[a-z0-9-]{1,63}\.)(xn--)?[a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,63}\b/ig;

function defangURL(url, dots, http, slashes) {
  let s = url;
  if (dots) s = s.replace(/\./g, "[.]");
  if (http) s = s.replace(/http/gi, "hxxp");
  if (slashes) s = s.replace(/:\/\//g, "[://]");
  return s;
}

function fangURL(url, dots, http, slashes) {
  let s = url;
  if (dots) s = s.replace(/\[\.\]/g, ".");
  if (http) s = s.replace(/hxxp/g, "http");
  if (slashes) s = s.replace(/\[:\/\/\]/g, "://");
  return s;
}

export function defangUrlRun(text, p) {
  const dots = !(p && p.dots === false);
  const http = !(p && p.http === false);
  const slashes = !(p && p.slashes === false);
  const process = (p && p.process) ? String(p.process) : "domains";
  let input = String(text == null ? "" : text);
  if (process === "domains") {
    input = input.replace(URL_REGEX, (x) => defangURL(x, dots, http, slashes));
    input = input.replace(DOMAIN_REGEX, (x) => defangURL(x, dots, http, slashes));
  } else if (process === "fullUrls") {
    input = input.replace(URL_REGEX, (x) => defangURL(x, dots, http, slashes));
  } else if (process === "everything") {
    input = defangURL(input, dots, http, slashes);
  }
  return input;
}

export function fangUrlRun(text, p) {
  const dots = !(p && p.dots === false);
  const http = !(p && p.http === false);
  const slashes = !(p && p.slashes === false);
  return fangURL(String(text == null ? "" : text), dots, http, slashes);
}

register({
  id: "urlDefang",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:forensics", "purpose:sanitization", "data:text"],
  cat: "forensic",
  io: "text",
  name: "URL Defang / Fang（脱敏与还原）",
  desc: "IOC 链接双向脱敏与还原：encode（Defang）将 URL/域名改写为不可点击形式（. → [.]、http → hxxp、:// → [://]），decode（Fang）将其还原为原始链接",
  params: [
    { key: "dots", label: "处理点号（. ↔ [.]）", labelKey: "op.urlDefang.param.dots", type: "bool", default: true },
    { key: "http", label: "处理协议头（http ↔ hxxp）", labelKey: "op.urlDefang.param.http", type: "bool", default: true },
    { key: "slashes", label: "处理分隔符（:// ↔ [://]）", labelKey: "op.urlDefang.param.slashes", type: "bool", default: true },
    {
      key: "process",
      dir: "encode",
      label: "脱敏范围",
      labelKey: "op.urlDefang.param.process",
      type: "select",
      default: "domains",
      options: [
        { value: "domains", label: "有效域名与完整 URL", labelKey: "op.urlDefang.process.domains" },
        { value: "fullUrls", label: "仅完整 URL", labelKey: "op.urlDefang.process.fullUrls" },
        { value: "everything", label: "全文", labelKey: "op.urlDefang.process.everything" },
      ],
    },
  ],
  encode: defangUrlRun,
  decode: fangUrlRun,
});

registerAlias({
  id: "defangUrl",
  aliasOf: "urlDefang",
  dir: "encode",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { encode: "convert", run: "convert" },
  tags: ["domain:forensics", "purpose:sanitization", "data:text"],
  io: "text",
  name: "Defang URL",
  desc: "把 URL/域名改写成不可直接点击的 IOC 形式：. → [.]、http → hxxp、:// → [://]；可只处理完整 URL、域名或全文（Defang URL）",
  params: [
    { key: "dots", label: "转义点号（. → [.]）", type: "bool", default: true },
    { key: "http", label: "转义 http（http → hxxp）", type: "bool", default: true },
    { key: "slashes", label: "转义 ://（:// → [://]）", type: "bool", default: true },
    {
      key: "process",
      label: "处理范围",
      type: "select",
      default: "domains",
      options: [
        { value: "domains", label: "有效域名与完整 URL" },
        { value: "fullUrls", label: "仅完整 URL" },
        { value: "everything", label: "全文" },
      ],
    },
  ],
  encode: defangUrlRun,
  run: defangUrlRun,
});

registerAlias({
  id: "fangUrl",
  aliasOf: "urlDefang",
  dir: "decode",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { decode: "convert", run: "convert" },
  tags: ["domain:forensics", "purpose:sanitization", "data:text"],
  io: "text",
  name: "Fang URL（还原）",
  desc: "把 Defang 后的 URL 还原：[.] → .、hxxp → http、[://] → ://；三项可分别开关（Fang URL）",
  params: [
    { key: "dots", label: "还原 [.]", type: "bool", default: true },
    { key: "http", label: "还原 hxxp", type: "bool", default: true },
    { key: "slashes", label: "还原 [://]", type: "bool", default: true },
  ],
  decode: fangUrlRun,
  run: fangUrlRun,
});
