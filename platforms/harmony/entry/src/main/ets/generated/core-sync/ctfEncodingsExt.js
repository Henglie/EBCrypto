/*
 * ctfEncodingsExt.js — Extended CTF & Classical/Phonetic Encodings (pure JS, zero DOM).
 *
 * Operations registered:
 *  1. jother       — 8-character (!+[](){}) JavaScript coercion encoding with
 *                    pure-JS safe recursive-descent AST decoder (zero eval / new Function).
 *  2. rrencode     — Ruby non-alphanumeric symbol encoding (Yuichi Yoshida style)
 *                    and Ruby reserved-keyword nibble encoding, with safe static decoder.
 *  3. shadowCipher — Maxwell Grant's 1934 "The Chain of Death" / Martin Gardner
 *                    Shadow Cipher (6-group x 4-rotation + 2 symmetric glyphs E/F +
 *                    4 orientation-pointer indicators; distinct from Babylon 5 Shadow script).
 *  4. bopomofo     — Standard Bopomofo / Zhuyin (Unicode U+3105-U+312F, CNS 11643):
 *                    bidirectional conversion with Hanyu Pinyin (ISO 7098) and
 *                    Daqian keyboard layout (1qaz2wsx...).
 */
import { register } from "./registry.js";
import { createExecutionBudget, EXEC_BUDGET_CODE } from "./limitGuard.js";

const TE = new TextEncoder();
const TD = new TextDecoder("utf-8", { fatal: true });

// ============================================================================
// 1. JOTHER — 8-character (!+[](){}) JS coercion codec (ZERO eval / new Function)
// ============================================================================

const JOTHER_ALLOWED_RE = /^[!+\[\](){}\s]+$/;
const JOTHER_MAX_INPUT = 262144;
const JOTHER_MAX_STEPS = 400000;
const JOTHER_MAX_DEPTH = 96;
const EXEC_DEFAULT_WALL_MS = 3000;

function resolveStepCap(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), fallback);
}

function jotherDigitExpr(d) {
  if (d === 0) return "+[]";
  if (d === 1) return "+!+[]";
  return Array(d).fill("!+[]").join("+");
}

function jotherIndexExpr(n) {
  if (n < 10) return `[${jotherDigitExpr(n)}]`;
  const digits = String(n).split("").map(Number);
  const head = digits[0] === 0 ? "+[]" : (digits[0] === 1 ? "+!+[]" : Array(digits[0]).fill("!+[]").join("+"));
  const rest = digits.slice(1).map((d) => `[${jotherDigitExpr(d)}]`);
  return `[${head}+${rest.join("+")}]`;
}

function jotherNumExpr(n) {
  if (n < 10) return `(${jotherDigitExpr(n)})`;
  const digits = String(n).split("").map(Number);
  const parts = digits.map((d) => `[${jotherDigitExpr(d)}]`);
  const first = digits[0] === 0 ? "+[]" : (digits[0] === 1 ? "+!+[]" : Array(digits[0]).fill("!+[]").join("+"));
  return `+(${first}+${parts.slice(1).join("+")})`;
}

// Build complete verified 8-character Jother lookup table lazily (pure string substitution).
let _jotherTable = null;
function getJotherTable() {
  if (_jotherTable) return _jotherTable;
  const FALSE_S = "(![]+[])";               // "false"
  const TRUE_S = "(!![]+[])";               // "true"
  const UNDEF_S = "([][[]]+[])";            // "undefined"
  const OBJ_S = "({}+[])";                  // "[object Object]"
  const NAN_S = "(+[![]]+[])";              // "NaN"
  // +(1e1000)+[] => "Infinity"
  const INF_S = `(+(+!+[]+(!![]+[])[!+[]+!+[]+!+[]]+[+!+[]]+[+[]]+[+[]]+[+[]])+[])`;

  const M = Object.create(null);
  // Digits 0..9 as string characters
  for (let d = 0; d <= 9; d++) {
    M[String(d)] = `(${jotherDigitExpr(d)}+[])`;
  }

  // Primary coercion glyphs from false / true / undefined / [object Object] / NaN / Infinity
  M["f"] = `${FALSE_S}${jotherIndexExpr(0)}`;
  M["a"] = `${FALSE_S}${jotherIndexExpr(1)}`;
  M["l"] = `${FALSE_S}${jotherIndexExpr(2)}`;
  M["s"] = `${FALSE_S}${jotherIndexExpr(3)}`;
  M["e"] = `${FALSE_S}${jotherIndexExpr(4)}`;
  M["t"] = `${TRUE_S}${jotherIndexExpr(0)}`;
  M["r"] = `${TRUE_S}${jotherIndexExpr(1)}`;
  M["u"] = `${TRUE_S}${jotherIndexExpr(2)}`;
  M["n"] = `${UNDEF_S}${jotherIndexExpr(1)}`;
  M["d"] = `${UNDEF_S}${jotherIndexExpr(2)}`;
  M["i"] = `${UNDEF_S}${jotherIndexExpr(5)}`;
  M["["] = `${OBJ_S}${jotherIndexExpr(0)}`;
  M["o"] = `${OBJ_S}${jotherIndexExpr(1)}`;
  M["b"] = `${OBJ_S}${jotherIndexExpr(2)}`;
  M["j"] = `${OBJ_S}${jotherIndexExpr(3)}`;
  M["c"] = `${OBJ_S}${jotherIndexExpr(5)}`;
  M[" "] = `${OBJ_S}${jotherIndexExpr(7)}`;
  M["O"] = `${OBJ_S}${jotherIndexExpr(8)}`;
  M["]"] = `${OBJ_S}${jotherIndexExpr(14)}`;
  M["N"] = `${NAN_S}${jotherIndexExpr(0)}`;
  M["I"] = `${INF_S}${jotherIndexExpr(0)}`;
  M["y"] = `${INF_S}${jotherIndexExpr(7)}`;

  const word = (s) => s.split("").map((ch) => M[ch]).join("+");
  const CTOR = word("constructor");

  // Built-in constructors via .constructor (strictly ES standard Function.prototype.toString)
  const STR_CTOR = `([]+[])[${CTOR}]`;
  const NUM_CTOR = `(+[])[${CTOR}]`;
  const ARR_CTOR = `[][${CTOR}]`;
  const BOOL_CTOR = `(![] )[${CTOR}]`.replace(/\s+/g, "");
  const FN_CTOR = `${STR_CTOR}[${CTOR}]`;

  const STR_CTOR_S = `(${STR_CTOR}+[])`;    // "function String() { [native code] }"
  const NUM_CTOR_S = `(${NUM_CTOR}+[])`;    // "function Number() { [native code] }"
  const ARR_CTOR_S = `(${ARR_CTOR}+[])`;    // "function Array() { [native code] }"
  const BOOL_CTOR_S = `(${BOOL_CTOR}+[])`;  // "function Boolean() { [native code] }"
  const FN_CTOR_S = `(${FN_CTOR}+[])`;      // "function Function() { [native code] }"

  M["S"] = `${STR_CTOR_S}${jotherIndexExpr(9)}`;
  M["g"] = `${STR_CTOR_S}${jotherIndexExpr(14)}`;
  M["("] = `${STR_CTOR_S}${jotherIndexExpr(15)}`;
  M[")"] = `${STR_CTOR_S}${jotherIndexExpr(16)}`;
  M["{"] = `${STR_CTOR_S}${jotherIndexExpr(18)}`;
  M["v"] = `${STR_CTOR_S}${jotherIndexExpr(25)}`; // "function String() { [native code] }"[25] === 'v'
  M["m"] = `${NUM_CTOR_S}${jotherIndexExpr(11)}`; // "function Number() ..."[11] === 'm'
  M["A"] = `${ARR_CTOR_S}${jotherIndexExpr(9)}`;
  M["B"] = `${BOOL_CTOR_S}${jotherIndexExpr(9)}`;
  M["F"] = `${FN_CTOR_S}${jotherIndexExpr(9)}`;

  // Remaining lowercase via Number.prototype.toString(radix)
  const TO_STRING = word("toString");
  for (const [ch, val] of [["h", 17], ["k", 20], ["p", 25], ["q", 26], ["w", 32], ["x", 33], ["z", 35]]) {
    M[ch] = `(${jotherNumExpr(val)})[${TO_STRING}](${jotherNumExpr(val + 1)})`;
  }

  // Punctuation from italics() / fontcolor() / scientific notation
  const ITALICS = word("italics");
  const FONTCOLOR = word("fontcolor");
  M["<"] = `(([]+[])[${ITALICS}]())${jotherIndexExpr(0)}`;     // "<i></i>"[0]
  M[">"] = `(([]+[])[${ITALICS}]())${jotherIndexExpr(2)}`;     // "<i></i>"[2]
  M["/"] = `(([]+[])[${ITALICS}]())${jotherIndexExpr(4)}`;     // "<i></i>"[4]
  M["="] = `(([]+[])[${FONTCOLOR}]())${jotherIndexExpr(11)}`;  // '<font color="undefined"></font>'[11]
  M['"'] = `(([]+[])[${FONTCOLOR}]())${jotherIndexExpr(12)}`;  // '<font color="undefined"></font>'[12]
  M["+"] = `(+(+!+[]+(!![]+[])[!+[]+!+[]+!+[]]+[+!+[]]+[+[]]+[+[]])+[])${jotherIndexExpr(2)}`; // (1e100+"")[2] === "+"

  // Uppercase C and % via Function("return escape")()("<i></i>") => "%3Ci%3E%3C/i%3E"
  const RET_ESC = word("return escape");
  const ESC_ITALICS = `(${FN_CTOR}(${RET_ESC})()(([]+[])[${ITALICS}]()))`;
  M["%"] = `${ESC_ITALICS}${jotherIndexExpr(0)}`;
  M["C"] = `${ESC_ITALICS}${jotherIndexExpr(2)}`;

  const FROM_CHAR_CODE = word("fromCharCode");
  _jotherTable = { M, STR_CTOR, FN_CTOR, FROM_CHAR_CODE };
  return _jotherTable;
}

function jotherEncodeChar(ch) {
  const { M, STR_CTOR, FROM_CHAR_CODE } = getJotherTable();
  if (Object.prototype.hasOwnProperty.call(M, ch)) return M[ch];
  const code = ch.charCodeAt(0);
  return `${STR_CTOR}[${FROM_CHAR_CODE}](${jotherNumExpr(code)})`;
}

function jotherEncode(text, params = {}) {
  const s = String(text ?? "");
  const mode = (params && params.mode) || "string";
  if (mode !== "string" && mode !== "script") {
    throw new Error(`Jother: unsupported mode "${mode}" (expected "string" or "script")`);
  }
  if (!s.length) {
    const emptyExpr = "[]+[]";
    if (mode === "script") {
      const { FN_CTOR } = getJotherTable();
      return `${FN_CTOR}(${emptyExpr})()`;
    }
    return emptyExpr;
  }
  if (s.length > 4096) {
    throw new Error("Jother: input exceeds 4,096 UTF-16 code units safety limit for encoding");
  }
  const parts = [];
  for (let i = 0; i < s.length; i++) {
    parts.push(jotherEncodeChar(s[i]));
  }
  const expr = parts.join("+");
  if (mode === "script") {
    const { FN_CTOR } = getJotherTable();
    return `${FN_CTOR}(${expr})()`;
  }
  return expr;
}

// ---- Safe deterministic recursive-descent AST evaluator for Jother / JSFuck ----
// Strictly interprets ONLY the 8-character coercion grammar !+[](){} with whitelisted
// value semantics. NEVER invokes eval() or new Function().
const SAFE_TAG = Symbol("safeJsObj");

function makeSafeBuiltin(kind, extra = {}) {
  return { [SAFE_TAG]: kind, ...extra };
}

function safeToPrimitiveString(v) {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map((x) => (x === null || x === undefined ? "" : safeToPrimitiveString(x))).join(",");
  if (v && typeof v === "object" && v[SAFE_TAG]) {
    switch (v[SAFE_TAG]) {
      case "PlainObject": return "[object Object]";
      case "ArrayIterator": return "[object Array Iterator]";
      case "RegExp": return `/${v.pattern || "(?:)"}/${v.flags || ""}`;
      case "Ctor": return `function ${v.name}() { [native code] }`;
      case "Method": return `function ${v.name}() { [native code] }`;
      case "ScriptCapture": return v.code;
      default: return "[object Object]";
    }
  }
  return "[object Object]";
}

function safeToNumber(v) {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null) return 0;
  if (v === undefined) return NaN;
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" ? 0 : Number(t);
  }
  if (Array.isArray(v)) {
    const s = safeToPrimitiveString(v).trim();
    return s === "" ? 0 : Number(s);
  }
  return NaN;
}

function safeToBoolean(v) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  if (typeof v === "string") return v.length > 0;
  if (v === null || v === undefined) return false;
  return true; // arrays, plain objects, safe builtins are all truthy in JS
}

function safeAdd(a, b) {
  const isObjOrStr = (x) =>
    typeof x === "string" ||
    Array.isArray(x) ||
    (x !== null && typeof x === "object");
  if (isObjOrStr(a) || isObjOrStr(b)) {
    return safeToPrimitiveString(a) + safeToPrimitiveString(b);
  }
  return safeToNumber(a) + safeToNumber(b);
}

function safeEscape(str) {
  const s = String(str);
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const ch = s[i];
    if (/[A-Za-z0-9@*_+\-./]/.test(ch)) out += ch;
    else if (c < 256) out += "%" + c.toString(16).toUpperCase().padStart(2, "0");
    else out += "%u" + c.toString(16).toUpperCase().padStart(4, "0");
  }
  return out;
}

function safeUnescape(str) {
  return String(str)
    .replace(/%u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/%([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function parseSafeJsStringLiteral(raw, quote) {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      if (ch === quote) return null;
      out += ch;
      continue;
    }
    i++;
    if (i >= raw.length) return null;
    const e = raw[i];
    if (e === "n") out += "\n";
    else if (e === "r") out += "\r";
    else if (e === "t") out += "\t";
    else if (e === "b") out += "\b";
    else if (e === "f") out += "\f";
    else if (e === "v") out += "\v";
    else if (e === "\\" || e === '"' || e === "'") out += e;
    else if (e === "x") {
      const hex = raw.slice(i + 1, i + 3);
      if (!/^[0-9a-fA-F]{2}$/.test(hex)) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 2;
    } else if (e === "u") {
      const hex = raw.slice(i + 1, i + 5);
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 4;
    } else if (e >= "0" && e <= "7") {
      let oct = e;
      if (i + 1 < raw.length && raw[i + 1] >= "0" && raw[i + 1] <= "7") {
        oct += raw[++i];
        if (oct[0] <= "3" && i + 1 < raw.length && raw[i + 1] >= "0" && raw[i + 1] <= "7") {
          oct += raw[++i];
        }
      }
      out += String.fromCharCode(parseInt(oct, 8));
    } else {
      out += e;
    }
  }
  return out;
}

function safeEvalStaticFunctionBody(body) {
  const src = String(body).trim();
  if (src === "return escape") return makeSafeBuiltin("GlobalFn", { name: "escape" });
  if (src === "return unescape") return makeSafeBuiltin("GlobalFn", { name: "unescape" });
  if (src === "return RegExp") return makeSafeBuiltin("Ctor", { name: "RegExp" });
  if (src === "return String") return makeSafeBuiltin("Ctor", { name: "String" });
  if (src === "return Number") return makeSafeBuiltin("Ctor", { name: "Number" });
  if (src === "return Array") return makeSafeBuiltin("Ctor", { name: "Array" });
  if (src === "return Boolean") return makeSafeBuiltin("Ctor", { name: "Boolean" });
  if (src === "return Object") return makeSafeBuiltin("Ctor", { name: "Object" });
  if (src === "return Date") return makeSafeBuiltin("Ctor", { name: "Date" });
  if (src === "return this") return makeSafeBuiltin("GlobalThis");

  // Match return "..." or return '...'
  const mStr = src.match(/^return\s*(["'])([\s\S]*)\1\s*;?$/);
  if (mStr) {
    const parsed = parseSafeJsStringLiteral(mStr[2], mStr[1]);
    if (parsed !== null) return parsed;
  }
  // Match return /.../flags
  const mRe = src.match(/^return\s*\/([\s\S]*)\/([a-z]*)\s*;?$/);
  if (mRe) {
    return makeSafeBuiltin("RegExp", { pattern: mRe[1], flags: mRe[2] });
  }
  // Any other executable payload: DO NOT execute — return safely unwrapped code string!
  return makeSafeBuiltin("ScriptCapture", { code: src });
}

function safeGetMember(obj, rawKey) {
  const key = safeToPrimitiveString(rawKey);
  if (obj === null || obj === undefined) {
    throw new Error(`Jother AST: cannot read property "${key}" of ${obj}`);
  }
  if (key === "constructor") {
    if (typeof obj === "string") return makeSafeBuiltin("Ctor", { name: "String" });
    if (typeof obj === "number") return makeSafeBuiltin("Ctor", { name: "Number" });
    if (typeof obj === "boolean") return makeSafeBuiltin("Ctor", { name: "Boolean" });
    if (Array.isArray(obj)) return makeSafeBuiltin("Ctor", { name: "Array" });
    if (obj[SAFE_TAG] === "PlainObject") return makeSafeBuiltin("Ctor", { name: "Object" });
    if (obj[SAFE_TAG] === "RegExp") return makeSafeBuiltin("Ctor", { name: "RegExp" });
    if (obj[SAFE_TAG] === "Ctor" || obj[SAFE_TAG] === "Method" || obj[SAFE_TAG] === "GlobalFn" || obj[SAFE_TAG] === "StaticFn") {
      return makeSafeBuiltin("Ctor", { name: "Function" });
    }
    return undefined;
  }
  if (key === "name" && obj && obj[SAFE_TAG] && obj.name) {
    return obj.name;
  }
  if (typeof obj === "string") {
    if (/^(0|[1-9]\d*)$/.test(key)) {
      const idx = Number(key);
      return idx < obj.length ? obj[idx] : undefined;
    }
    if (key === "length") return obj.length;
    if (["italics", "fontcolor", "at", "slice", "concat", "toString", "big", "bold", "fixed", "link", "small", "strike", "sub", "sup", "split"].includes(key)) {
      return makeSafeBuiltin("Method", { name: key, receiver: obj, receiverType: "string" });
    }
    return undefined;
  }
  if (typeof obj === "number") {
    if (key === "toString") return makeSafeBuiltin("Method", { name: "toString", receiver: obj, receiverType: "number" });
    return undefined;
  }
  if (Array.isArray(obj)) {
    if (/^(0|[1-9]\d*)$/.test(key)) {
      const idx = Number(key);
      return idx < obj.length ? obj[idx] : undefined;
    }
    if (key === "length") return obj.length;
    if (["at", "entries", "concat", "flat", "filter", "fill", "join", "slice", "sort", "toString"].includes(key)) {
      return makeSafeBuiltin("Method", { name: key, receiver: obj, receiverType: "array" });
    }
    return undefined;
  }
  if (obj[SAFE_TAG] === "Ctor") {
    if (obj.name === "String" && key === "fromCharCode") {
      return makeSafeBuiltin("StaticFn", { name: "String.fromCharCode" });
    }
    return undefined;
  }
  if (obj[SAFE_TAG] === "GlobalThis") {
    if (key === "escape" || key === "unescape") return makeSafeBuiltin("GlobalFn", { name: key });
    return undefined;
  }
  return undefined;
}

function safeCall(callee, args) {
  if (!callee || typeof callee !== "object" || !callee[SAFE_TAG]) {
    throw new Error("Jother AST: attempted call on non-callable value");
  }
  if (callee[SAFE_TAG] === "Ctor") {
    if (callee.name === "Function") {
      const body = args.length ? safeToPrimitiveString(args[args.length - 1]) : "";
      return makeSafeBuiltin("StaticThunk", { body });
    }
    if (callee.name === "RegExp") {
      const pat = args.length && args[0] !== undefined ? safeToPrimitiveString(args[0]) : "(?:)";
      const fl = args.length > 1 && args[1] !== undefined ? safeToPrimitiveString(args[1]) : "";
      return makeSafeBuiltin("RegExp", { pattern: pat === "/" ? "\\/" : pat, flags: fl });
    }
    if (callee.name === "String") return args.length ? safeToPrimitiveString(args[0]) : "";
    if (callee.name === "Number") return args.length ? safeToNumber(args[0]) : 0;
    if (callee.name === "Boolean") return args.length ? safeToBoolean(args[0]) : false;
    if (callee.name === "Date") return "Thu Jan 01 1970 00:00:00 GMT+0000 (Coordinated Universal Time)";
    throw new Error(`Jother AST: unsupported constructor call "${callee.name}"`);
  }
  if (callee[SAFE_TAG] === "StaticThunk") {
    return safeEvalStaticFunctionBody(callee.body);
  }
  if (callee[SAFE_TAG] === "StaticFn" && callee.name === "String.fromCharCode") {
    return String.fromCharCode(...args.map((a) => safeToNumber(a) & 0xffff));
  }
  if (callee[SAFE_TAG] === "GlobalFn") {
    if (callee.name === "escape") return safeEscape(args.length ? safeToPrimitiveString(args[0]) : "undefined");
    if (callee.name === "unescape") return safeUnescape(args.length ? safeToPrimitiveString(args[0]) : "undefined");
  }
  if (callee[SAFE_TAG] === "Method") {
    const r = callee.receiver;
    const rt = callee.receiverType;
    if (rt === "number" && callee.name === "toString") {
      const radix = args.length && args[0] !== undefined ? Math.trunc(safeToNumber(args[0])) : 10;
      if (radix < 2 || radix > 36) throw new Error("Jother AST: invalid radix in Number.toString");
      return r.toString(radix);
    }
    if (rt === "string") {
      const a0 = args.length && args[0] !== undefined ? safeToPrimitiveString(args[0]) : undefined;
      switch (callee.name) {
        case "italics": return `<i>${r}</i>`;
        case "fontcolor": return `<font color="${a0 === undefined ? "undefined" : a0.replace(/"/g, "&quot;")}">${r}</font>`;
        case "bold": return `<b>${r}</b>`;
        case "big": return `<big>${r}</big>`;
        case "small": return `<small>${r}</small>`;
        case "fixed": return `<tt>${r}</tt>`;
        case "strike": return `<strike>${r}</strike>`;
        case "sub": return `<sub>${r}</sub>`;
        case "sup": return `<sup>${r}</sup>`;
        case "link": return `<a href="${a0 === undefined ? "undefined" : a0.replace(/"/g, "&quot;")}">${r}</a>`;
        case "toString": return r;
        case "at": {
          const i = args.length ? Math.trunc(safeToNumber(args[0])) : 0;
          const idx = i < 0 ? r.length + i : i;
          return idx >= 0 && idx < r.length ? r[idx] : undefined;
        }
        case "slice": {
          const s = args.length ? Math.trunc(safeToNumber(args[0])) : 0;
          const e = args.length > 1 && args[1] !== undefined ? Math.trunc(safeToNumber(args[1])) : undefined;
          return r.slice(s, e);
        }
        case "concat": return r + args.map(safeToPrimitiveString).join("");
        case "split": return a0 === undefined ? [r] : r.split(a0);
      }
    }
    if (rt === "array") {
      switch (callee.name) {
        case "entries": return makeSafeBuiltin("ArrayIterator");
        case "concat": {
          const out = r.slice();
          for (const a of args) {
            if (Array.isArray(a)) out.push(...a);
            else out.push(a);
          }
          return out;
        }
        case "join": {
          const sep = args.length && args[0] !== undefined ? safeToPrimitiveString(args[0]) : ",";
          return r.map((x) => (x === null || x === undefined ? "" : safeToPrimitiveString(x))).join(sep);
        }
        case "at": {
          const i = args.length ? Math.trunc(safeToNumber(args[0])) : 0;
          const idx = i < 0 ? r.length + i : i;
          return idx >= 0 && idx < r.length ? r[idx] : undefined;
        }
        case "toString": return safeToPrimitiveString(r);
      }
    }
  }
  throw new Error(`Jother AST: unsupported call "${callee.name || callee[SAFE_TAG]}"`);
}

function evalSafeJsCoercionAst(text, opts = {}) {
  const raw = String(text ?? "").trim();
  if (!raw) return "";
  const label = opts.label || "Jother AST";
  const maxInput = Number.isFinite(opts.maxInput) && opts.maxInput > 0 ? opts.maxInput : JOTHER_MAX_INPUT;
  const maxStepsCap = Number.isFinite(opts.maxStepsCap) && opts.maxStepsCap > 0 ? opts.maxStepsCap : JOTHER_MAX_STEPS;
  const maxDepth = Number.isFinite(opts.maxDepth) && opts.maxDepth > 0 ? opts.maxDepth : JOTHER_MAX_DEPTH;
  const allowedRe = opts.allowedRe || JOTHER_ALLOWED_RE;
  const allowedError = opts.allowedError || "Jother: input may contain ONLY the 8 characters ! + [ ] ( ) { } and whitespace";

  if (raw.length > maxInput) {
    throw new Error(`${label}: input exceeds ${maxInput} character safety limit`);
  }
  if (!allowedRe.test(raw)) {
    throw new Error(allowedError);
  }
  const src = raw.replace(/\s+/g, "");
  let pos = 0;
  let depth = 0;
  const budget = createExecutionBudget({
    maxSteps: resolveStepCap(opts.maxSteps, maxStepsCap),
    maxWallMs: opts.maxWallMs != null ? opts.maxWallMs : EXEC_DEFAULT_WALL_MS,
    label,
  });

  const tick = () => {
    if (!budget.tick()) {
      const err = new Error(budget.reason());
      err.code = EXEC_BUDGET_CODE;
      throw err;
    }
  };
  const enter = () => {
    if (++depth > maxDepth) {
      throw new Error(`${label}: nesting depth limit exceeded`);
    }
  };
  const leave = () => { depth--; };

  function parseAdditive() {
    enter();
    try {
      let left = parseUnary();
      while (pos < src.length && src[pos] === "+") {
        tick();
        pos++;
        const right = parseUnary();
        left = safeAdd(left, right);
      }
      return left;
    } finally {
      leave();
    }
  }

  function parseUnary() {
    tick();
    if (pos >= src.length) throw new Error(`${label}: unexpected end of expression`);
    const ch = src[pos];
    if (ch === "!") {
      pos++;
      return !safeToBoolean(parseUnary());
    }
    if (ch === "+") {
      pos++;
      return safeToNumber(parseUnary());
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let val = parsePrimary();
    while (pos < src.length) {
      const ch = src[pos];
      if (ch === "[") {
        tick();
        pos++;
        const idx = parseAdditive();
        if (src[pos] !== "]") throw new Error(`${label}: expected "]" at position ${pos}`);
        pos++;
        val = safeGetMember(val, idx);
      } else if (ch === "(") {
        tick();
        pos++;
        const args = [];
        if (pos < src.length && src[pos] !== ")") {
          args.push(parseAdditive());
        }
        if (src[pos] !== ")") throw new Error(`${label}: expected ")" at position ${pos}`);
        pos++;
        val = safeCall(val, args);
      } else {
        break;
      }
    }
    return val;
  }

  function parsePrimary() {
    tick();
    if (pos >= src.length) throw new Error(`${label}: unexpected end of expression`);
    const ch = src[pos];
    if (ch === "(") {
      pos++;
      const v = parseAdditive();
      if (src[pos] !== ")") throw new Error(`${label}: expected ")" at position ${pos}`);
      pos++;
      return v;
    }
    if (ch === "[") {
      pos++;
      if (src[pos] === "]") {
        pos++;
        return [];
      }
      const item = parseAdditive();
      if (src[pos] !== "]") throw new Error(`${label}: expected "]" at position ${pos}`);
      pos++;
      return [item];
    }
    if (ch === "{") {
      pos++;
      if (src[pos] !== "}") throw new Error(`${label}: expected "}" after "{" at position ${pos}`);
      pos++;
      return makeSafeBuiltin("PlainObject");
    }
    throw new Error(`${label}: unexpected token "${ch}" at position ${pos}`);
  }

  const result = parseAdditive();
  if (pos !== src.length) {
    throw new Error(`${label}: trailing unexpected token "${src[pos]}" at position ${pos}`);
  }
  return safeToPrimitiveString(result);
}

function jotherDecode(text, params = {}) {
  return evalSafeJsCoercionAst(text, {
    label: "Jother AST",
    allowedRe: JOTHER_ALLOWED_RE,
    allowedError: "Jother: input may contain ONLY the 8 characters ! + [ ] ( ) { } and whitespace",
    maxInput: JOTHER_MAX_INPUT,
    maxStepsCap: JOTHER_MAX_STEPS,
    maxSteps: params && params.maxSteps,
    maxWallMs: params && params.maxWallMs,
    maxDepth: JOTHER_MAX_DEPTH,
  });
}

// ============================================================================
// 2. RRENCODE — Ruby non-alphanumeric symbol & reserved-keyword encoding
//    (Inspired by Yuichi Yoshida's rrencode; pure-JS safe static decoder)
// ============================================================================

const RR_KEYWORDS = Object.freeze([
  "and", "or", "not", "nil", "true", "false", "self", "if",
  "then", "else", "elsif", "case", "when", "for", "in", "do",
]);
const RR_KEYWORD_REV = new Map(RR_KEYWORDS.map((w, i) => [w, i]));

const RR_BIT_VARS = Object.freeze([
  "__",          // 1   (2^0)
  "___",         // 2   (2^1)
  "____",        // 4   (2^2)
  "_____",       // 8   (2^3)
  "______",      // 16  (2^4)
  "_______",     // 32  (2^5)
  "________",    // 64  (2^6)
  "_________",   // 128 (2^7)
]);

const RR_SYMBOL_HEADER =
  "_=$.;__=-~_;___=__+__;____=___<<__;_____=____<<__;" +
  "______=_____<<__;_______=______<<__;________=_______<<__;_________=________<<__;" +
  '$_=""';

function rrencodeSymbolEncode(text) {
  const bytes = TE.encode(String(text ?? ""));
  if (bytes.length > 65536) {
    throw new Error("rrencode: input exceeds 65,536 byte safety limit");
  }
  const stmts = [RR_SYMBOL_HEADER];
  for (const b of bytes) {
    if (b === 0) {
      stmts.push("$_<<_");
      continue;
    }
    const terms = [];
    for (let bit = 0; bit < 8; bit++) {
      if (b & (1 << bit)) terms.push(RR_BIT_VARS[bit]);
    }
    stmts.push(`$_<<(${terms.join("|")})`);
  }
  stmts.push("$><<$_");
  return stmts.join(";");
}

function rrencodeKeywordEncode(text) {
  const bytes = TE.encode(String(text ?? ""));
  if (bytes.length > 65536) {
    throw new Error("rrencode: input exceeds 65,536 byte safety limit");
  }
  const tokens = ["begin"];
  for (const b of bytes) {
    tokens.push(RR_KEYWORDS[(b >> 4) & 0x0f]);
    tokens.push(RR_KEYWORDS[b & 0x0f]);
  }
  tokens.push("end");
  return tokens.join(" ");
}

function evalRubyIntExpr(expr, env, budget = null) {
  const src = expr.replace(/\s+/g, "");
  let pos = 0;
  let steps = 0;

  const tick = () => {
    if (++steps > 10000) throw new Error("rrencode: integer expression budget exceeded");
    if (budget && !budget.tick()) {
      const err = new Error(budget.reason());
      err.code = EXEC_BUDGET_CODE;
      throw err;
    }
  };

  function parseBitOr() {
    let v = parseBitXor();
    while (pos < src.length && src[pos] === "|") {
      tick(); pos++;
      v = (v | parseBitXor()) | 0;
    }
    return v;
  }
  function parseBitXor() {
    let v = parseBitAnd();
    while (pos < src.length && src[pos] === "^") {
      tick(); pos++;
      v = (v ^ parseBitAnd()) | 0;
    }
    return v;
  }
  function parseBitAnd() {
    let v = parseShift();
    while (pos < src.length && src[pos] === "&") {
      tick(); pos++;
      v = (v & parseShift()) | 0;
    }
    return v;
  }
  function parseShift() {
    let v = parseAdd();
    while (pos + 1 < src.length && (src.slice(pos, pos + 2) === "<<" || src.slice(pos, pos + 2) === ">>")) {
      tick();
      const op = src.slice(pos, pos + 2);
      pos += 2;
      const r = parseAdd();
      v = op === "<<" ? ((v << r) | 0) : ((v >> r) | 0);
    }
    return v;
  }
  function parseAdd() {
    let v = parseMul();
    while (pos < src.length && (src[pos] === "+" || src[pos] === "-")) {
      tick();
      const op = src[pos++];
      const r = parseMul();
      v = op === "+" ? ((v + r) | 0) : ((v - r) | 0);
    }
    return v;
  }
  function parseMul() {
    let v = parseUnary();
    while (pos < src.length && src[pos] === "*") {
      tick(); pos++;
      v = Math.imul(v, parseUnary());
    }
    return v;
  }
  function parseUnary() {
    tick();
    if (src[pos] === "-") { pos++; return (-parseUnary()) | 0; }
    if (src[pos] === "+") { pos++; return parseUnary() | 0; }
    if (src[pos] === "~") { pos++; return (~parseUnary()) | 0; }
    return parseAtom();
  }
  function parseAtom() {
    tick();
    if (src[pos] === "(") {
      pos++;
      const v = parseBitOr();
      if (src[pos] !== ")") throw new Error(`rrencode: expected ")" at offset ${pos}`);
      pos++;
      return v;
    }
    if (src.slice(pos, pos + 2) === "$.") {
      pos += 2;
      return 0;
    }
    if (src[pos] === "$") {
      let end = pos + 1;
      while (end < src.length && /[_=.~<>]/.test(src[end])) end++;
      const name = src.slice(pos, end);
      pos = end;
      if (env.has(name)) return env.get(name);
      throw new Error(`rrencode: unknown Ruby global "${name}"`);
    }
    if (src[pos] === "_") {
      let end = pos;
      while (end < src.length && src[end] === "_") end++;
      const name = src.slice(pos, end);
      pos = end;
      if (env.has(name)) return env.get(name);
      throw new Error(`rrencode: undefined local "${name}"`);
    }
    if (src[pos] >= "0" && src[pos] <= "9") {
      let end = pos;
      while (end < src.length && src[end] >= "0" && src[end] <= "9") end++;
      const num = parseInt(src.slice(pos, end), 10);
      pos = end;
      return num | 0;
    }
    throw new Error(`rrencode: unexpected symbol "${src[pos] || "EOF"}" in expression`);
  }

  const res = parseBitOr();
  if (pos !== src.length) {
    throw new Error(`rrencode: trailing token "${src.slice(pos)}" in expression`);
  }
  return res;
}

function rrencodeSymbolDecode(text, params = {}) {
  const s = String(text ?? "").trim();
  if (!s) return "";
  if (s.length > 524288) throw new Error("rrencode: input exceeds safety size limit");
  if (/[a-zA-Z]/.test(s)) {
    throw new Error("rrencode (symbol): non-alphanumeric symbol stream must not contain ASCII letters");
  }
  const stmts = s.split(/[;\r\n]+/).map((x) => x.trim()).filter(Boolean);
  const env = new Map([["$.", 0]]);
  const buffers = new Map();
  let outputVar = "$_";
  const budget = createExecutionBudget({
    maxSteps: resolveStepCap(params && params.maxSteps, 1_000_000),
    maxWallMs: params && params.maxWallMs != null ? params.maxWallMs : EXEC_DEFAULT_WALL_MS,
    label: "rrencode",
  });

  for (const stmt of stmts) {
    if (!budget.tick()) {
      const err = new Error(budget.reason());
      err.code = EXEC_BUDGET_CODE;
      throw err;
    }
    // Output statement: $> << $_
    const mOut = stmt.match(/^\$>\s*<<\s*(\$[_]+|_+|""|''|\([^)]*\))$/);
    if (mOut) {
      const target = mOut[1];
      if (buffers.has(target)) outputVar = target;
      continue;
    }
    // Empty string init: $_ = ""
    const mInitStr = stmt.match(/^(\$[_]+|_+)\s*=\s*(?:""|'')$/);
    if (mInitStr) {
      buffers.set(mInitStr[1], []);
      outputVar = mInitStr[1];
      continue;
    }
    // Byte append: $_ << expr
    const mAppend = stmt.match(/^(\$[_]+|_+)\s*<<\s*(.+)$/);
    if (mAppend) {
      const target = mAppend[1];
      if (!buffers.has(target)) buffers.set(target, []);
      const val = evalRubyIntExpr(mAppend[2], env, budget);
      if (val < 0 || val > 255) {
        throw new Error(`rrencode: appended byte value ${val} out of 0..255 range`);
      }
      buffers.get(target).push(val);
      outputVar = target;
      continue;
    }
    // Integer assignment: _ = expr
    const mAssign = stmt.match(/^(\$[_=]+|_+)\s*=\s*(.+)$/);
    if (mAssign) {
      const val = evalRubyIntExpr(mAssign[2], env, budget);
      env.set(mAssign[1], val);
      continue;
    }
    throw new Error(`rrencode: unsupported statement "${stmt.slice(0, 40)}"`);
  }

  const outBytes = buffers.get(outputVar);
  if (!outBytes) {
    throw new Error("rrencode: no byte stream buffer reconstructed from symbol statements");
  }
  return TD.decode(new Uint8Array(outBytes));
}

function rrencodeKeywordDecode(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return "";
  let tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2 && tokens[0] === "begin" && tokens[tokens.length - 1] === "end") {
    tokens = tokens.slice(1, -1);
  }
  if (tokens.length === 0) return "";
  if (tokens.length % 2 !== 0) {
    throw new Error(`rrencode (keyword): expected even number of Ruby keywords (got ${tokens.length})`);
  }
  const bytes = new Uint8Array(tokens.length / 2);
  for (let i = 0; i < tokens.length; i += 2) {
    const hi = RR_KEYWORD_REV.get(tokens[i]);
    const lo = RR_KEYWORD_REV.get(tokens[i + 1]);
    if (hi === undefined) throw new Error(`rrencode (keyword): unknown Ruby keyword "${tokens[i]}"`);
    if (lo === undefined) throw new Error(`rrencode (keyword): unknown Ruby keyword "${tokens[i + 1]}"`);
    bytes[i / 2] = (hi << 4) | lo;
  }
  return TD.decode(bytes);
}

function rrencodeEncode(text, params = {}) {
  const variant = (params && params.variant) || "symbol";
  if (variant === "symbol") return rrencodeSymbolEncode(text);
  if (variant === "keyword") return rrencodeKeywordEncode(text);
  throw new Error(`rrencode: unknown variant "${variant}"`);
}

function rrencodeDecode(text, params = {}) {
  const variant = (params && params.variant) || "symbol";
  if (variant === "symbol") return rrencodeSymbolDecode(text, params);
  if (variant === "keyword") return rrencodeKeywordDecode(text);
  throw new Error(`rrencode: unknown variant "${variant}"`);
}

// ============================================================================
// 3. SHADOW CIPHER — Maxwell Grant's "The Chain of Death" (1934) / 夏多密码
//    (Martin Gardner, Codes, Ciphers and Secret Writing, Ch. 7)
//    Explicitly distinct from Babylon 5's Shadow alien alphabet.
// ============================================================================

// 6 cyclic geometric groups x 4 cardinal orientations (0=Up, 1=Right, 2=Down, 3=Left) = 24 letters
// + 2 rotation-invariant symmetric glyphs: E (0○ / 0E) and F (0● / 0F).
const SHADOW_GROUPS = Object.freeze([
  ["A", "B", "C", "D"], // Group 1
  ["G", "H", "I", "J"], // Group 2
  ["K", "L", "M", "N"], // Group 3
  ["O", "P", "Q", "R"], // Group 4
  ["S", "T", "U", "V"], // Group 5
  ["W", "X", "Y", "Z"], // Group 6
]);

const SHADOW_ARROWS = Object.freeze(["↑", "→", "↓", "←"]);
const SHADOW_DIRS_ASCII = Object.freeze(["U", "R", "D", "L"]);
const SHADOW_ORIENT_INDEX = Object.freeze({ up: 0, right: 1, down: 2, left: 3 });

const SHADOW_LETTER_POS = new Map();
SHADOW_GROUPS.forEach((grp, gIdx) => {
  grp.forEach((ch, dIdx) => {
    SHADOW_LETTER_POS.set(ch, { group: gIdx + 1, dir: dIdx });
  });
});

function shadowEncode(text, params = {}) {
  const src = String(text ?? "");
  if (!src) return "";
  const format = (params && params.format) || "arrow";
  const orientation = (params && params.orientation) || "up";
  if (format !== "arrow" && format !== "ascii") {
    throw new Error(`shadowCipher: unknown format "${format}"`);
  }
  if (!Object.prototype.hasOwnProperty.call(SHADOW_ORIENT_INDEX, orientation)) {
    throw new Error(`shadowCipher: unknown orientation "${orientation}"`);
  }
  const rot = SHADOW_ORIENT_INDEX[orientation];
  const dirGlyphs = format === "arrow" ? SHADOW_ARROWS : SHADOW_DIRS_ASCII;
  const tokens = [];

  if (rot !== 0) {
    tokens.push(format === "arrow" ? `@${SHADOW_ARROWS[rot]}` : `@${rot + 1}`);
  }

  for (const ch of src.toUpperCase()) {
    if (ch === " ") {
      tokens.push("/");
      continue;
    }
    if (ch === "E") {
      tokens.push(format === "arrow" ? "0○" : "0E");
      continue;
    }
    if (ch === "F") {
      tokens.push(format === "arrow" ? "0●" : "0F");
      continue;
    }
    const info = SHADOW_LETTER_POS.get(ch);
    if (info) {
      const effDir = (info.dir + rot) & 3;
      tokens.push(`${info.group}${dirGlyphs[effDir]}`);
    } else if (/[0-9.,!?;:'"()-]/.test(ch)) {
      tokens.push(ch);
    } else if (/\s/.test(ch)) {
      tokens.push("/");
    } else {
      throw new Error(`shadowCipher: unsupported character "${ch}" (A-Z letters, spaces, and basic punctuation only)`);
    }
  }
  return tokens.join(" ");
}

function parseShadowPointer(tok) {
  const m = tok.match(/^@(↑|→|↓|←|[1-4]|[URDL])$/i);
  if (!m) return -1;
  const v = m[1].toUpperCase();
  if (v === "↑" || v === "1" || v === "U") return 0;
  if (v === "→" || v === "2" || v === "R") return 1;
  if (v === "↓" || v === "3" || v === "D") return 2;
  if (v === "←" || v === "4" || v === "L") return 3;
  return -1;
}

function shadowDecode(text, params = {}) {
  const raw = String(text ?? "").trim();
  if (!raw) return "";
  const orientation = (params && params.orientation) || "up";
  if (!Object.prototype.hasOwnProperty.call(SHADOW_ORIENT_INDEX, orientation)) {
    throw new Error(`shadowCipher: unknown orientation "${orientation}"`);
  }
  let rot = SHADOW_ORIENT_INDEX[orientation];
  const tokens = raw.split(/\s+/).filter(Boolean);
  let out = "";

  for (const tok of tokens) {
    if (tok === "/") {
      out += " ";
      continue;
    }
    const ptr = parseShadowPointer(tok);
    if (ptr >= 0) {
      rot = ptr;
      continue;
    }
    if (tok === "0○" || tok === "0E" || tok === "0e") {
      out += "E";
      continue;
    }
    if (tok === "0●" || tok === "0F" || tok === "0f") {
      out += "F";
      continue;
    }
    const m = tok.match(/^([1-6])(↑|→|↓|←|[URDL])$/i);
    if (m) {
      const gIdx = Number(m[1]) - 1;
      const dRaw = m[2].toUpperCase();
      const dEff = dRaw === "↑" || dRaw === "U" ? 0
        : dRaw === "→" || dRaw === "R" ? 1
        : dRaw === "↓" || dRaw === "D" ? 2 : 3;
      const origDir = (dEff - rot + 4) & 3;
      out += SHADOW_GROUPS[gIdx][origDir];
      continue;
    }
    if (tok.length === 1 && /[0-9.,!?;:'"()-]/.test(tok)) {
      out += tok;
      continue;
    }
    throw new Error(`shadowCipher: unrecognized token "${tok}" (expected 1↑..6← / 1U..6L, 0○/0● or 0E/0F, @↑..@← / @1..@4, or /)`);
  }
  return out;
}

// ============================================================================
// 4. BOPOMOFO — 台湾注音符号 (Unicode U+3105-U+312F / CNS 11643)
//    Mode 1: Hanyu Pinyin (ISO 7098) <-> Bopomofo
//    Mode 2: Daqian (大千标准键位, 41 keys) QWERTY <-> Bopomofo
// ============================================================================

// Standard 41-key Daqian (大千) Bopomofo keyboard layout (CNS 11643 / Microsoft Standard)
const DAQIAN_KEY_TO_BPMF = Object.freeze({
  "1": "ㄅ", "q": "ㄆ", "a": "ㄇ", "z": "ㄈ",
  "2": "ㄉ", "w": "ㄊ", "s": "ㄋ", "x": "ㄌ",
  "e": "ㄍ", "d": "ㄎ", "c": "ㄏ",
  "r": "ㄐ", "f": "ㄑ", "v": "ㄒ",
  "5": "ㄓ", "t": "ㄔ", "g": "ㄕ", "b": "ㄖ",
  "y": "ㄗ", "h": "ㄘ", "n": "ㄙ",
  "u": "ㄧ", "j": "ㄨ", "m": "ㄩ",
  "8": "ㄚ", "i": "ㄛ", "k": "ㄜ", ",": "ㄝ",
  "9": "ㄞ", "o": "ㄟ", "l": "ㄠ", ".": "ㄡ",
  "0": "ㄢ", "p": "ㄣ", ";": "ㄤ", "/": "ㄥ",
  "-": "ㄦ",
  "6": "ˊ", "3": "ˇ", "4": "ˋ", "7": "˙",
});

const BPMF_TO_DAQIAN_KEY = Object.freeze(
  Object.fromEntries(Object.entries(DAQIAN_KEY_TO_BPMF).map(([k, v]) => [v, k]))
);

// Standard 21 initials
const PY_TO_BPMF_INITIAL = Object.freeze({
  b: "ㄅ", p: "ㄆ", m: "ㄇ", f: "ㄈ",
  d: "ㄉ", t: "ㄊ", n: "ㄋ", l: "ㄌ",
  g: "ㄍ", k: "ㄎ", h: "ㄏ",
  j: "ㄐ", q: "ㄑ", x: "ㄒ",
  zh: "ㄓ", ch: "ㄔ", sh: "ㄕ", r: "ㄖ",
  z: "ㄗ", c: "ㄘ", s: "ㄙ",
});
const BPMF_TO_PY_INITIAL = Object.freeze(
  Object.fromEntries(Object.entries(PY_TO_BPMF_INITIAL).map(([k, v]) => [v, k]))
);

// Finals when preceded by a consonant initial
const PY_TO_BPMF_FINAL = Object.freeze({
  a: "ㄚ", o: "ㄛ", e: "ㄜ", ê: "ㄝ",
  ai: "ㄞ", ei: "ㄟ", ao: "ㄠ", ou: "ㄡ",
  an: "ㄢ", en: "ㄣ", ang: "ㄤ", eng: "ㄥ",
  er: "ㄦ",
  i: "ㄧ", ia: "ㄧㄚ", io: "ㄧㄛ", ie: "ㄧㄝ", iai: "ㄧㄞ",
  iao: "ㄧㄠ", iu: "ㄧㄡ", iou: "ㄧㄡ",
  ian: "ㄧㄢ", in: "ㄧㄣ", iang: "ㄧㄤ", ing: "ㄧㄥ", iong: "ㄩㄥ",
  u: "ㄨ", ua: "ㄨㄚ", uo: "ㄨㄛ", uai: "ㄨㄞ", ui: "ㄨㄟ", uei: "ㄨㄟ",
  uan: "ㄨㄢ", un: "ㄨㄣ", uen: "ㄨㄣ", uang: "ㄨㄤ", ueng: "ㄨㄥ", ong: "ㄨㄥ",
  ü: "ㄩ", v: "ㄩ", üe: "ㄩㄝ", ve: "ㄩㄝ", üan: "ㄩㄢ", van: "ㄩㄢ", ün: "ㄩㄣ", vn: "ㄩㄣ",
});

// Zero-initial (standalone) syllables in ISO 7098 Pinyin -> Bopomofo
const PY_ZERO_INITIAL = Object.freeze({
  a: "ㄚ", o: "ㄛ", e: "ㄜ", ê: "ㄝ", ai: "ㄞ", ei: "ㄟ", ao: "ㄠ", ou: "ㄡ",
  an: "ㄢ", en: "ㄣ", ang: "ㄤ", eng: "ㄥ", er: "ㄦ",
  yi: "ㄧ", ya: "ㄧㄚ", yo: "ㄧㄛ", ye: "ㄧㄝ", yai: "ㄧㄞ", yao: "ㄧㄠ",
  you: "ㄧㄡ", yan: "ㄧㄢ", yin: "ㄧㄣ", yang: "ㄧㄤ", ying: "ㄧㄥ", yong: "ㄩㄥ",
  wu: "ㄨ", wa: "ㄨㄚ", wo: "ㄨㄛ", wai: "ㄨㄞ", wei: "ㄨㄟ",
  wan: "ㄨㄢ", wen: "ㄨㄣ", wang: "ㄨㄤ", weng: "ㄨㄥ",
  yu: "ㄩ", yue: "ㄩㄝ", yuan: "ㄩㄢ", yun: "ㄩㄣ",
  zhi: "ㄓ", chi: "ㄔ", shi: "ㄕ", ri: "ㄖ", zi: "ㄗ", ci: "ㄘ", si: "ㄙ",
});

// Reverse maps for Bopomofo -> Pinyin
const BPMF_ZERO_TO_PY = Object.freeze({
  "ㄚ": "a", "ㄛ": "o", "ㄜ": "e", "ㄝ": "ê", "ㄞ": "ai", "ㄟ": "ei", "ㄠ": "ao", "ㄡ": "ou",
  "ㄢ": "an", "ㄣ": "en", "ㄤ": "ang", "ㄥ": "eng", "ㄦ": "er",
  "ㄧ": "yi", "ㄧㄚ": "ya", "ㄧㄛ": "yo", "ㄧㄝ": "ye", "ㄧㄞ": "yai", "ㄧㄠ": "yao",
  "ㄧㄡ": "you", "ㄧㄢ": "yan", "ㄧㄣ": "yin", "ㄧㄤ": "yang", "ㄧㄥ": "ying", "ㄩㄥ": "yong",
  "ㄨ": "wu", "ㄨㄚ": "wa", "ㄨㄛ": "wo", "ㄨㄞ": "wai", "ㄨㄟ": "wei",
  "ㄨㄢ": "wan", "ㄨㄣ": "wen", "ㄨㄤ": "wang", "ㄨㄥ": "weng",
  "ㄩ": "yu", "ㄩㄝ": "yue", "ㄩㄢ": "yuan", "ㄩㄣ": "yun",
  "ㄓ": "zhi", "ㄔ": "chi", "ㄕ": "shi", "ㄖ": "ri", "ㄗ": "zi", "ㄘ": "ci", "ㄙ": "si",
});

const BPMF_FINAL_TO_PY = Object.freeze({
  "ㄚ": "a", "ㄛ": "o", "ㄜ": "e", "ㄝ": "ê",
  "ㄞ": "ai", "ㄟ": "ei", "ㄠ": "ao", "ㄡ": "ou",
  "ㄢ": "an", "ㄣ": "en", "ㄤ": "ang", "ㄥ": "eng",
  "ㄧ": "i", "ㄧㄚ": "ia", "ㄧㄛ": "io", "ㄧㄝ": "ie", "ㄧㄞ": "iai",
  "ㄧㄠ": "iao", "ㄧㄡ": "iu", "ㄧㄢ": "ian", "ㄧㄣ": "in", "ㄧㄤ": "iang", "ㄧㄥ": "ing",
  "ㄨ": "u", "ㄨㄚ": "ua", "ㄨㄛ": "uo", "ㄨㄞ": "uai", "ㄨㄟ": "ui",
  "ㄨㄢ": "uan", "ㄨㄣ": "un", "ㄨㄤ": "uang", "ㄨㄥ": "ong",
  "ㄩ": "ü", "ㄩㄝ": "üe", "ㄩㄢ": "üan", "ㄩㄣ": "ün", "ㄩㄥ": "iong",
});

const TONE_DIACRITIC_MAP = Object.freeze({
  "ā": ["a", 1], "á": ["a", 2], "ǎ": ["a", 3], "à": ["a", 4],
  "ō": ["o", 1], "ó": ["o", 2], "ǒ": ["o", 3], "ò": ["o", 4],
  "ē": ["e", 1], "é": ["e", 2], "ě": ["e", 3], "è": ["e", 4],
  "ī": ["i", 1], "í": ["i", 2], "ǐ": ["i", 3], "ì": ["i", 4],
  "ū": ["u", 1], "ú": ["u", 2], "ǔ": ["u", 3], "ù": ["u", 4],
  "ǖ": ["ü", 1], "ǘ": ["ü", 2], "ǚ": ["ü", 3], "ǜ": ["ü", 4],
});

const VOWEL_TONES = Object.freeze({
  a: ["a", "ā", "á", "ǎ", "à"],
  o: ["o", "ō", "ó", "ǒ", "ò"],
  e: ["e", "ē", "é", "ě", "è"],
  i: ["i", "ī", "í", "ǐ", "ì"],
  u: ["u", "ū", "ú", "ǔ", "ù"],
  "ü": ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
});

const TONE_TO_BPMF_MARK = Object.freeze({ 1: "", 2: "ˊ", 3: "ˇ", 4: "ˋ", 5: "˙", 0: "" });
const BPMF_MARK_TO_TONE = Object.freeze({ "ˊ": 2, "ˇ": 3, "ˋ": 4, "˙": 5 });

function stripPinyinDiacritics(syl) {
  let tone = 0;
  let base = "";
  for (const ch of syl.toLowerCase()) {
    const m = TONE_DIACRITIC_MAP[ch];
    if (m) {
      base += m[0];
      tone = m[1];
    } else {
      base += ch;
    }
  }
  const mNum = base.match(/^([a-züê]+)([1-5])$/);
  if (mNum) {
    base = mNum[1];
    tone = Number(mNum[2]);
  }
  return { base, tone };
}

function applyPinyinTone(base, tone, toneStyle) {
  if (toneStyle === "none" || tone === 0) return base;
  if (toneStyle === "number") return `${base}${tone}`;
  // Standard ISO 7098 diacritic placement: a/e first, then o in ou, else last vowel (i/u/ü)
  if (tone === 5) return base; // neutral tone has no diacritic in standard Pinyin
  let idx = base.indexOf("a");
  if (idx < 0) idx = base.indexOf("e");
  if (idx < 0 && base.includes("ou")) idx = base.indexOf("o");
  if (idx < 0) {
    for (let i = base.length - 1; i >= 0; i--) {
      if ("iouü".includes(base[i])) { idx = i; break; }
    }
  }
  if (idx < 0) return base;
  const v = base[idx];
  const rep = VOWEL_TONES[v]?.[tone] || v;
  return base.slice(0, idx) + rep + base.slice(idx + 1);
}

function pinyinSyllableToBpmf(rawSyl) {
  const { base, tone } = stripPinyinDiacritics(rawSyl);
  if (!base) return rawSyl;
  const toneMark = TONE_TO_BPMF_MARK[tone] ?? "";

  // Check zero-initial / apical standalone syllable first
  if (Object.prototype.hasOwnProperty.call(PY_ZERO_INITIAL, base)) {
    return PY_ZERO_INITIAL[base] + toneMark;
  }

  // Split initial (check 2-char zh/ch/sh first)
  let init = "";
  let fin = base;
  if (base.startsWith("zh") || base.startsWith("ch") || base.startsWith("sh")) {
    init = base.slice(0, 2);
    fin = base.slice(2);
  } else if (Object.prototype.hasOwnProperty.call(PY_TO_BPMF_INITIAL, base[0])) {
    init = base[0];
    fin = base.slice(1);
  }

  if (!init) {
    throw new Error(`bopomofo: unrecognized Pinyin syllable "${rawSyl}"`);
  }

  // After j/q/x, u/ue/uan/un represent ü/üe/üan/ün (ISO 7098 orthographic omission)
  if (init === "j" || init === "q" || init === "x") {
    if (fin === "u") fin = "ü";
    else if (fin === "ue") fin = "üe";
    else if (fin === "uan") fin = "üan";
    else if (fin === "un") fin = "ün";
  }

  const bInit = PY_TO_BPMF_INITIAL[init];
  const bFin = PY_TO_BPMF_FINAL[fin];
  if (!bFin) {
    throw new Error(`bopomofo: invalid initial+final combination "${rawSyl}"`);
  }
  return bInit + bFin + toneMark;
}

function bpmfSyllableToPinyin(rawSyl, toneStyle) {
  let s = rawSyl;
  let tone = 1; // Unmarked Bopomofo syllable is Tone 1 (阴平)
  if (s.startsWith("˙")) {
    tone = 5;
    s = s.slice(1);
  } else if (s.length && Object.prototype.hasOwnProperty.call(BPMF_MARK_TO_TONE, s[s.length - 1])) {
    tone = BPMF_MARK_TO_TONE[s[s.length - 1]];
    s = s.slice(0, -1);
  }
  if (!s) throw new Error(`bopomofo: empty Bopomofo syllable "${rawSyl}"`);

  // Standalone zero-initial or apical vowel (ㄓ/ㄔ/ㄕ/ㄖ/ㄗ/ㄘ/ㄙ)
  if (Object.prototype.hasOwnProperty.call(BPMF_ZERO_TO_PY, s)) {
    return applyPinyinTone(BPMF_ZERO_TO_PY[s], tone, toneStyle);
  }

  const first = s[0];
  const pyInit = BPMF_TO_PY_INITIAL[first];
  if (!pyInit) {
    throw new Error(`bopomofo: unrecognized Bopomofo syllable "${rawSyl}"`);
  }
  const rest = s.slice(1);
  let pyFin = BPMF_FINAL_TO_PY[rest];
  if (!pyFin) {
    throw new Error(`bopomofo: invalid Bopomofo final "${rest}" in "${rawSyl}"`);
  }
  // Drop umlaut after j/q/x per ISO 7098 (jú -> ju, què -> que, xuǎn -> xuan, jūn -> jun)
  if ((pyInit === "j" || pyInit === "q" || pyInit === "x") && pyFin.startsWith("ü")) {
    pyFin = "u" + pyFin.slice(1);
  }
  return applyPinyinTone(pyInit + pyFin, tone, toneStyle);
}

// Segment contiguous Bopomofo stream (e.g. "ㄋㄧˇㄏㄠˇ" or "ㄓㄨㄥ ㄍㄨㄛˊ") into syllable tokens
const BPMF_INITIAL_SET = new Set(Object.keys(BPMF_TO_PY_INITIAL));
const BPMF_MEDIAL_SET = new Set(["ㄧ", "ㄨ", "ㄩ"]);
const BPMF_FINAL_ONLY_SET = new Set(["ㄚ", "ㄛ", "ㄜ", "ㄝ", "ㄞ", "ㄟ", "ㄠ", "ㄡ", "ㄢ", "ㄣ", "ㄤ", "ㄥ", "ㄦ"]);
const BPMF_TONE_SET = new Set(["ˊ", "ˇ", "ˋ", "˙"]);

function tokenizeBpmfRun(run) {
  const out = [];
  let i = 0;
  while (i < run.length) {
    let syl = "";
    // Optional leading neutral tone mark (MOE Taiwan convention: ˙ㄉㄜ)
    if (run[i] === "˙") {
      syl += run[i++];
    }
    if (i < run.length && BPMF_INITIAL_SET.has(run[i])) {
      syl += run[i++];
    }
    if (i < run.length && BPMF_MEDIAL_SET.has(run[i])) {
      syl += run[i++];
    }
    if (i < run.length && BPMF_FINAL_ONLY_SET.has(run[i])) {
      syl += run[i++];
    }
    if (i < run.length && BPMF_TONE_SET.has(run[i]) && !syl.startsWith("˙")) {
      syl += run[i++];
    }
    if (!syl || (syl.length === 1 && BPMF_TONE_SET.has(syl))) {
      throw new Error(`bopomofo: stray tone or invalid symbol "${run[i] || syl}"`);
    }
    out.push(syl);
  }
  return out;
}

function bopomofoEncode(text, params = {}) {
  const src = String(text ?? "");
  if (!src) return "";
  const mode = (params && params.mode) || "pinyin";
  if (mode === "daqian") {
    let out = "";
    for (const ch of src) {
      const lower = ch.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(DAQIAN_KEY_TO_BPMF, lower)) {
        out += DAQIAN_KEY_TO_BPMF[lower];
      } else {
        out += ch;
      }
    }
    return out;
  }
  if (mode === "pinyin") {
    // Convert Pinyin syllable tokens while preserving punctuation/separators
    return src.replace(/[A-Za-zāáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜüê]+[1-5]?/g, (tok) => pinyinSyllableToBpmf(tok));
  }
  throw new Error(`bopomofo: unknown mode "${mode}" (expected "pinyin" or "daqian")`);
}

function bopomofoDecode(text, params = {}) {
  const src = String(text ?? "");
  if (!src) return "";
  const mode = (params && params.mode) || "pinyin";
  const toneStyle = (params && params.toneStyle) || "number";
  if (mode === "daqian") {
    let out = "";
    for (const ch of src) {
      if (Object.prototype.hasOwnProperty.call(BPMF_TO_DAQIAN_KEY, ch)) {
        out += BPMF_TO_DAQIAN_KEY[ch];
      } else {
        out += ch;
      }
    }
    return out;
  }
  if (mode === "pinyin") {
    if (toneStyle !== "number" && toneStyle !== "diacritic" && toneStyle !== "none") {
      throw new Error(`bopomofo: unknown toneStyle "${toneStyle}"`);
    }
    // Convert contiguous Bopomofo runs (including tone marks) to space-separated Pinyin
    return src.replace(/[\u3105-\u312Fˊˇˋ˙]+/g, (run) => {
      const syls = tokenizeBpmfRun(run);
      return syls.map((syl) => bpmfSyllableToPinyin(syl, toneStyle)).join(" ");
    });
  }
  throw new Error(`bopomofo: unknown mode "${mode}" (expected "pinyin" or "daqian")`);
}

// ============================================================================
// REGISTRATIONS (metadataVersion: 1, actionKind: "codec", zero DOM)
// ============================================================================

register({
  id: "jother",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  cat: "esolang",
  name: "Jother 编码",
  desc: "8 字符 !+[](){} JS 类型强制编码（与 6 字符 JSFuck 相比增加 {} 缩短串构造）；解码走零 eval 安全静态 AST 求值器",
  params: [
    {
      key: "mode",
      label: "编码形态",
      labelKey: "op.jother.param.mode",
      type: "select",
      control: "segmented",
      default: "string",
      options: [
        { value: "string", label: "字符串表达式", labelKey: "op.jother.param.mode.string" },
        { value: "script", label: "脚本封装", labelKey: "op.jother.param.mode.script" },
      ],
    },
  ],
  encode: jotherEncode,
  decode: jotherDecode,
  detect: (t) => {
    const s = String(t || "").trim();
    if (s.length < 12 || s.length > JOTHER_MAX_INPUT) return 0;
    if (!JOTHER_ALLOWED_RE.test(s)) return 0;
    return s.includes("{") && s.includes("}") ? 0.85 : 0;
  },
});

register({
  id: "rrencode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  cat: "esolang",
  name: "rrencode (Ruby 混淆编码)",
  desc: "Ruby 无字母符号混淆（Yuichi Yoshida 风格，基于 $. / $_ / $> 位运算构造字节流）与 Ruby 保留字 4-bit 编码；解码走零执行静态求值器",
  params: [
    {
      key: "variant",
      label: "编码变体",
      labelKey: "op.rrencode.param.variant",
      type: "select",
      control: "segmented",
      default: "symbol",
      options: [
        { value: "symbol", label: "无字母符号 (Ruby)", labelKey: "op.rrencode.param.variant.symbol" },
        { value: "keyword", label: "保留字编码", labelKey: "op.rrencode.param.variant.keyword" },
      ],
    },
  ],
  encode: rrencodeEncode,
  decode: rrencodeDecode,
  detect: (t) => {
    const s = String(t || "").trim();
    if (s.length >= 24 && /\$=|\$_|\$\./.test(s) && /\$>/.test(s) && !/[a-zA-Z]/.test(s)) return 0.78;
    return 0;
  },
});

register({
  id: "shadowCipher",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "domain:classic", "data:text"],
  cat: "classic",
  name: "夏多密码 (Shadow Cipher)",
  desc: "Maxwell Grant《死亡之链》(1934) 方向旋转图形密码（6 组 × 4 方位 ↑→↓← + 对称不变字 E/F + 方向指针 @↑@→@↓@←；区别于巴比伦 5 号外星文字）",
  params: [
    {
      key: "format",
      label: "记号格式",
      labelKey: "op.shadowCipher.param.format",
      type: "select",
      control: "segmented",
      default: "arrow",
      options: [
        { value: "arrow", label: "箭头记号 (1↑..6←)", labelKey: "op.shadowCipher.param.format.arrow" },
        { value: "ascii", label: "ASCII 简写 (1U..6L)", labelKey: "op.shadowCipher.param.format.ascii" },
      ],
    },
    {
      key: "orientation",
      label: "初始方位",
      labelKey: "op.shadowCipher.param.orientation",
      type: "select",
      control: "segmented",
      default: "up",
      options: [
        { value: "up", label: "↑ 0°", labelKey: "op.shadowCipher.param.orientation.up" },
        { value: "right", label: "→ 90°", labelKey: "op.shadowCipher.param.orientation.right" },
        { value: "down", label: "↓ 180°", labelKey: "op.shadowCipher.param.orientation.down" },
        { value: "left", label: "← 270°", labelKey: "op.shadowCipher.param.orientation.left" },
      ],
    },
  ],
  encode: shadowEncode,
  decode: shadowDecode,
  detect: (t) => {
    const toks = String(t || "").trim().split(/\s+/).filter(Boolean);
    if (toks.length < 3) return 0;
    const valid = toks.every((x) => /^([1-6][↑→↓←]|0[○●]|@[↑→↓←]|\/)$/.test(x));
    return valid ? 0.72 : 0;
  },
});

register({
  id: "bopomofo",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  cat: "cn",
  name: "台湾注音符号 (Bopomofo)",
  desc: "标准注音符号（Unicode U+3105–U+312F / CNS 11643）：支持与汉语拼音（ISO 7098）及大千标准键位（1qaz2wsx...）双向互转",
  params: [
    {
      key: "mode",
      label: "转换模式",
      labelKey: "op.bopomofo.param.mode",
      type: "select",
      control: "segmented",
      default: "pinyin",
      options: [
        { value: "pinyin", label: "注音 ↔ 汉语拼音", labelKey: "op.bopomofo.param.mode.pinyin" },
        { value: "daqian", label: "注音 ↔ 大千键位", labelKey: "op.bopomofo.param.mode.daqian" },
      ],
    },
    {
      key: "toneStyle",
      label: "拼音声调格式",
      labelKey: "op.bopomofo.param.toneStyle",
      type: "select",
      control: "segmented",
      default: "number",
      options: [
        { value: "number", label: "数字声调 (ni3)", labelKey: "op.bopomofo.param.toneStyle.number" },
        { value: "diacritic", label: "声调符号 (nǐ)", labelKey: "op.bopomofo.param.toneStyle.diacritic" },
        { value: "none", label: "无声调 (ni)", labelKey: "op.bopomofo.param.toneStyle.none" },
      ],
    },
  ],
  encode: bopomofoEncode,
  decode: bopomofoDecode,
  detect: (t) => {
    const s = String(t || "");
    const m = s.match(/[\u3105-\u312F]/g);
    return m && m.length >= 2 ? 0.85 : 0;
  },
});

export {
  evalSafeJsCoercionAst,
  parseSafeJsStringLiteral,
  safeEvalStaticFunctionBody,
  jotherEncode,
  jotherDecode,
  rrencodeEncode,
  rrencodeDecode,
  shadowEncode,
  shadowDecode,
  bopomofoEncode,
  bopomofoDecode,
  DAQIAN_KEY_TO_BPMF,
  BPMF_TO_DAQIAN_KEY,
  SHADOW_GROUPS,
  RR_KEYWORDS,
};
