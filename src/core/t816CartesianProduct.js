/*
 * t816CartesianProduct.js — 笛卡尔积（CyberChef #59）。
 *
 * 口径与 CyberChef src/core/operations/CartesianProduct.mjs 一致：
 * 输入按样本分隔符切成多组、每组按元素分隔符切分，输出全部组合；
 * 每个组合写成 "(元素1,元素2,...)"，组合之间用元素分隔符连接。少于 2 组时报错。
 * 纯本地计算，零依赖、零外发。
 */
import { register } from "./registry.js";
import { parseEscapedChars } from "./t816Common.js";
import { decodeUtf8Lossless } from "./bytesIo.js";
import { inputError } from "./inputContract.js";
import { namedOperand } from "./namedTextFields.js";

function slotText(slot, key) {
  if (slot == null) return null;
  if (typeof slot === "string") return slot;
  if (slot.kind === "text") return String(slot.value ?? "");
  if (slot.kind === "bytes") {
    const decoded = decodeUtf8Lossless(slot.value instanceof Uint8Array ? slot.value : new Uint8Array(slot.value));
    if (!decoded.ok) throw inputError("INPUT_FIELD_ENCODING", `Field ${key} is not valid UTF-8`);
    return decoded.text;
  }
  throw inputError("INPUT_FIELD_ADAPTER", `Field ${key} must contain text or UTF-8 bytes`);
}

function cartesian(a, b, ...c) {
  const f = (x, y) => [].concat(...x.map((d) => y.map((e) => [].concat(d, e))));
  return b ? cartesian(f(a, b), ...c) : a;
}

register({
  id: "cartesianProduct",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: {"run":"calculate"},
  tags: ["domain:data","purpose:enumeration","data:text"],
  cat: "data",
  io: "text",
  name: "笛卡尔积",
  desc: "把输入按样本分隔符分成多组、按元素分隔符切分，输出全部组合（(a,b) 形式）。支持独立集合 A/B 槽位，或在集合 A 中按样本分隔符填入 3 组以上。少于两组报错（Cartesian Product）",
  fieldsMode: "slots",
  fields: [
    namedOperand("A", "集合 A（或按样本分隔符输入多组）", { placeholder: "如 1,2,3" }),
    namedOperand("B", "集合 B（可选；留空则按样本分隔符拆分集合 A）", { required: false, allowEmpty: true, placeholder: "如 a,b,c" }),
  ],
  inputToFields(text, params = {}) {
    const sampleDelim = parseEscapedChars((params && params.sampleDelimiter != null) ? params.sampleDelimiter : "\\n\\n");
    const raw = String(text ?? "");
    const parts = sampleDelim ? raw.split(sampleDelim) : [raw];
    if (parts.length === 2) return { A: parts[0], B: parts[1] };
    return { A: raw, B: "" };
  },
  params: [
    { key: "sampleDelimiter", label: "样本分隔符", type: "text", default: "\\n\\n", placeholder: "默认两个换行" },
    { key: "itemDelimiter", label: "元素分隔符", type: "text", default: ",", placeholder: "如 , 或空格" },
  ],
  run(text, p = {}) {
    const sampleDelim = parseEscapedChars((p && p.sampleDelimiter != null) ? p.sampleDelimiter : "\\n\\n");
    const itemDelim = parseEscapedChars((p && p.itemDelimiter != null) ? p.itemDelimiter : ",");
    let sets;
    if (p && Object.prototype.hasOwnProperty.call(p, "fields") && p.fields != null) {
      if (String(text ?? "") !== "" || p.rawBytes != null) {
        throw inputError("INPUT_CONFLICT", "Field A/B and the primary input cannot both be supplied");
      }
      const a = slotText(p.fields.A, "A");
      const b = slotText(p.fields.B, "B");
      if (a == null) throw inputError("INPUT_FIELD_MISSING", "Missing field A");
      if (b != null && b !== "") {
        sets = [a, b];
      } else {
        sets = a.split(sampleDelim);
      }
    } else {
      const input = String(text == null ? "" : text);
      sets = input.split(sampleDelim);
    }
    if (!sets || sets.length < 2) {
      throw new Error("样本组数不足 2，请检查样本分隔符或补充样本");
    }
    return cartesian(...sets.map((s) => s.split(itemDelim)))
      .map((set) => "(" + set.join(",") + ")")
      .join(itemDelim);
  },
});
