/*
 * radixStringOps.js — 进制数值串异或族（双向 / 穷举）。
 *
 * 数值语义：ECMAScript Number 的按位 XOR（ToInt32），以及按 radix 解析的整数 token。
 * 参考：https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-binary-bitwise-operators
 * 口径要点：这里的「异或」是**按数值**异或（2/8/10 进制 token 各自 int 后 XOR），
 * 不是现有 xor/xorStrings 的「按字节」异或——后者无法靠参数档覆盖本族。
 */
import { register } from "./registry.js";
import { RADIX_ACTION_EDUCATION } from "./radixActionEducation.js";

function cleanTokens(text, base) {
  const raw = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  const out = [];
  for (let p of raw) {
    const prefix = { 2: /^0[bB]/, 8: /^0[oO]/, 10: /^0[dD]/, 16: /^0[xX]/ }[base];
    if (prefix) p = p.replace(prefix, "");
    if (!p) continue;
    const re = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-fA-F]+$/ }[base];
    if (!re.test(p)) throw new Error(`无效的 ${base} 进制数值：${p}`);
    out.push(p);
  }
  return out;
}

function xorNumeric(aTokens, bTokens, base) {
  const ml = Math.max(aTokens.length, bTokens.length);
  const pad = (arr) => {
    const out = arr.slice();
    return out.length < ml ? new Array(ml - out.length).fill("0").concat(out) : out;
  };
  const A = pad(aTokens), B = pad(bTokens);
  return A.map((x, i) => parseInt(x, base) ^ parseInt(B[i], base));
}

function radixStringXorRun(text, p = {}) {
  ({ text, params: p } = radixXorInputs(text, p));
  const base = Number(p.base || 2);
  const key = String(p.key ?? "");
  const action = p.action ?? "auto";
  if (!["auto", "xor", "ones", "brute"].includes(action)) throw new Error("Unknown radix XOR action");
  if (action === "xor" && !key.trim()) throw new Error("XOR requires operand B");
  if (action === "ones" && base !== 2) throw new Error("All-ones mode requires base 2");
  if (action === "brute" && ![8, 10, 16].includes(base)) throw new Error("Brute-force mode requires base 8, 10 or 16");
  if (["ones", "brute"].includes(action) && key.trim()) throw new Error("This action does not accept operand B");
  const limit = Math.max(0, Math.min(65535, Number(p.limit ?? 256)));
  if (String(text ?? "").length > 262144 || key.length > 262144) throw new Error("Each XOR operand is limited to 262144 characters");
  const a = cleanTokens(text, base);
  if (a.length > 16384 || key.trim().split(/\s+/).length > 16384) throw new Error("Each XOR operand is limited to 16384 tokens");
  if (!Number.isFinite(limit)) throw new Error("XOR limit must be finite");
  if (!key.trim() && base !== 2 && (Math.floor(limit) + 1) * (3 * a.length + 24) > 4194304) throw new Error("XOR candidate output exceeds the 4 MiB budget; lower the limit or shorten operand A");
  if (!a.length) return "（空输入）";
  const width = a.reduce((max, token) => Math.max(max, token.length), 0);
  const tokenCount = Math.max(a.length, key.trim() ? key.trim().split(/\s+/).length : 0);
  if (base === 2 && 2 * Math.max(width, 33) * tokenCount + 256 > 4194304) throw new Error("XOR binary output exceeds the 4 MiB budget; shorten operands before padding");

  if (action === "ones" || action === "brute" || !key.trim()) {
    // Binary empty-B compatibility uses all ones; other radixes enumerate 0..limit.
    if (base === 2) {
      const b = a.map(() => "1".repeat(width));
      const nums = xorNumeric(a.map((x) => parseInt(x, 2).toString()), b.map((x) => parseInt(x, 2).toString()), 10);
      const bitstr = nums.map((n) => n.toString(2).padStart(width, "0")).join("");
      const spaced = bitstr.match(/.{1,8}/g)?.join(" ") ?? "";
      let s8 = "", s16 = "";
      for (let i = 0; i < bitstr.length; i += 8) s8 += String.fromCharCode(parseInt(bitstr.slice(i, i + 8), 2));
      for (let i = 0; i < bitstr.length; i += 16) s16 += String.fromCharCode(parseInt(bitstr.slice(i, i + 16), 2));
      return `【bin】:${spaced}\n\n【en】:${s8}\n\n【cn】:${s16}`;
    }
    const lines = [];
    for (let i = 0; i <= limit; i++) {
      const vals = a.map((t) => parseInt(t, base) ^ i);
      lines.push(`【XOR-${i}】:\t${vals.map((v) => String.fromCharCode(v & 0xffff)).join("")}`);
    }
    return lines.join("\n");
  }

  const b = cleanTokens(key, base);
  const nums = xorNumeric(a, b, base);
  if (base === 2) {
    // Character views split the resulting bit string into 8-bit or 16-bit groups.
    const bitstr = nums.map((n) => n.toString(2).padStart(width, "0")).join("");
    const spaced = bitstr.match(/.{1,8}/g)?.join(" ") ?? "";
    let s8 = "", s16 = "";
    for (let i = 0; i < bitstr.length; i += 8) s8 += String.fromCharCode(parseInt(bitstr.slice(i, i + 8), 2) || 0);
    for (let i = 0; i < bitstr.length; i += 16) s16 += String.fromCharCode(parseInt(bitstr.slice(i, i + 16), 2) || 0);
    return `【bin】:${spaced}\n\n【en】:${s8}\n\n【cn】:${s16}`;
  }
  const fmt = (n) => (base === 8 ? n.toString(8).padStart(2, "0") : base === 16 ? n.toString(16).padStart(2, "0") : String(n));
  const out = nums.map(fmt).join(" ");
  const tag = { 8: "oct", 10: "dec", 16: "hex" }[base] || "num";
  // The octal report intentionally contains only its numeric representation.
  if (base === 8) return `【oct】:${out}`;
  const str = nums.map((n) => (n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "")).join("");
  return `【${tag}】:${out}\n\n【str】:${str}`;
}

function radixXorInputs(text, params = {}) {
  if (params?.fields == null) return { text, params: params || {} };
  const fields = params.fields;
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) throw new Error("XOR fields must be a record");
  for (const key of Object.keys(fields)) if (!["A", "B"].includes(key)) throw new Error("Unknown XOR field: " + key);
  const read = key => {
    if (!Object.prototype.hasOwnProperty.call(fields, key)) return undefined;
    const field = fields[key];
    if (typeof field === "string") return field;
    if (!field || field.kind !== "text" || typeof field.value !== "string") throw new Error("XOR fields require text values");
    return field.value;
  };
  const a = read("A"), b = read("B"), legacy = String(params.key ?? "");
  if (a !== undefined && (String(text ?? "") !== "" || params.rawBytes != null)) throw new Error("Operand A conflicts with primary input");
  if (b !== undefined && legacy !== "" && legacy !== b) throw new Error("Operand B conflicts with legacy key");
  return { text: a === undefined ? text : a, params: { ...params, key: b === undefined ? legacy : b } };
}

function xorNumberAddRun(text, p) {
  const limit = Number(p.number ?? 256);
  const n = Number.isFinite(limit) && limit >= 0 ? Math.min(limit, 65535) : 256;
  const chars = Array.from(String(text ?? ""));
  const lines = [`【${String(text ?? "")}】 xor 穷举0-${n}的所有结果如下：`];
  for (let i = 0; i <= n; i++) {
    let res = "";
    for (let k = 0; k < chars.length; k++) res += String.fromCharCode(chars[k].codePointAt(0) ^ (k + i));
    lines.push(`${i}:\t${res}`);
  }
  return lines.join("\n");
}

register({
  id: "radixStringXor", cat: "radix", name: "进制数值串异或",
  education: RADIX_ACTION_EDUCATION.radixStringXor,
  metadataVersion: 1,
  actionDefault: "unreviewed",
  actionModes: [{"when":{"action":"xor"},"actionKind":"transform","verbs":{"run":"calculate"}},{"when":{"action":"ones"},"actionKind":"transform","verbs":{"run":"calculate"}},{"when":{"action":"brute"},"actionKind":"attack","verbs":{"run":"attack"}}],
  tags: ["domain:mathematics","data:number"],
  batchExample: { inputKind: "none", input: "", params: { action: "xor", base: "10", limit: 256 }, fields: { A: "65 66 67", B: "1 2 3" } },
  fieldsMode: "slots",
  fields: [
    { key: "A", label: "输入 A", labelKey: "ui.actionMode.operandA", accepts: ["text"], fileImport: "text", rows: 4 },
    { key: "B", label: "输入 B", labelKey: "ui.actionMode.operandB", mirrorParam: "key", accepts: ["text"], fileImport: "text", required: false, rows: 4 },
  ],
  inputToFields: (text, params = {}) => ({ A: String(text ?? ""), B: String(params.key ?? "") }),
  desc: "对两组 2/8/10 进制数值进行 32 位按位异或；可选二进制全 1 掩码或有界候选穷举。A/B 是独立操作数，旧 key 调用保留。",
  params: [
    {"key":"action","label":"操作模式","labelKey":"ui.actionMode.label","type":"select","default":"auto","options":[{"value":"auto","label":"兼容自动模式","labelKey":"ui.actionMode.auto"},{"value":"xor","label":"两组数值异或","labelKey":"ui.actionMode.xor"},{"value":"ones","label":"二进制全 1 掩码","labelKey":"ui.actionMode.ones"},{"value":"brute","label":"穷举异或值","labelKey":"ui.actionMode.brute"}]},
    { key: "base", label: "数值进制", type: "select", default: "2", options: [
      { value: "2", label: "2 进制" }, { value: "8", label: "8 进制" }, { value: "10", label: "10 进制" },
    ] },
    { key: "key", uiHidden: true, label: "输入 B（旧调用兼容）", type: "text", default: "" },
    { key: "limit", label: "穷举上限", type: "number", default: 256 },
  ],
  run: radixStringXorRun,
});

register({
  id: "xorNumberAdd",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"attack"},
  tags: ["domain:security","purpose:cryptanalysis","data:text"], cat: "analysis", name: "字符串异或数字+1 穷举",
  desc: "第 k 字符 XOR (k+i)，i 从 0 穷举到指定上限（默认 256）；异或值随位置递增。",
  params: [
    { key: "number", label: "穷举上限", type: "number", default: 256 },
  ],
  run: xorNumberAddRun,
});

export { radixStringXorRun, xorNumberAddRun };
