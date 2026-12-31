/*
 * jjencode.js — JJEncode（cat:'fancy'）。
 *
 * JJEncode 由 Yosuke Hasegawa（utf-8.jp）发明：把任意 JavaScript 源码编码成
 * 只用符号 [ ] ! + $ _ " . = , ; 的等价可执行代码。核心手法：
 * - 用 ~[] 得 -1，++ 递增造出数字 0..9；
 * - 从 (![]+"")="false" / (!""+"")="true" / ({}+"")="[object Object]"
 *   等表达式里按下标取字符，拼出 constructor / return / 各字母；
 * - gv.$ 最终等于 Function 构造器，末尾 gv.$(gv.$("return \"...\"")) 执行源码。
 *
 * 算法来源：照抄 utf-8.jp 官方 demo 的 jjencode 函数（编码表、位运算、转义
 * 逻辑逐字复刻，含原版对 >=0x80 非 ASCII 字符的补零 bug，不篡改不编造）。
 *
 * encode：原版 jjencode。
 * decode：确定性无 eval / 无 new Function 静态 AST 求值器——仅在隔离单变量 gv
 * 作用域内解释 JJEncode 子集语法，绝不访问全局对象或执行任何用户 JS 代码。
 */
import { register } from "./registry.js";
import { createExecutionBudget, EXEC_BUDGET_CODE } from "./limitGuard.js";
import { parseSafeJsStringLiteral, safeEvalStaticFunctionBody } from "./ctfEncodingsExt.js";

// ---- 原版编码器（逐字移植 utf-8.jp jjencode） ----
function jjEncodeRaw(gv, text) {
  var r = "";
  var n;
  var b = ["___", "__$", "_$_", "_$$", "$__", "$_$", "$$_", "$$$",
           "$___", "$__$", "$_$_", "$_$$", "$$__", "$$_$", "$$$_", "$$$$"];
  var s = "";
  for (var i = 0; i < text.length; i++) {
    n = text.charCodeAt(i);
    if (n == 0x22 || n == 0x5c) {
      s += "\\\\\\" + text.charAt(i).toString(16);
    } else if ((0x21 <= n && n <= 0x2f) || (0x3a <= n && n <= 0x40) ||
               (0x5b <= n && n <= 0x60) || (0x7b <= n && n <= 0x7f)) {
      s += text.charAt(i);
    } else if ((0x30 <= n && n <= 0x39) || (0x61 <= n && n <= 0x66)) {
      if (s) r += '"' + s + '"+';
      r += gv + "." + b[n < 0x40 ? n - 0x30 : n - 0x57] + "+";
      s = "";
    } else if (n == 0x6c) { // 'l'
      if (s) r += '"' + s + '"+';
      r += "(![]+\"\")[" + gv + "._$_]+";
      s = "";
    } else if (n == 0x6f) { // 'o'
      if (s) r += '"' + s + '"+';
      r += gv + "._$+";
      s = "";
    } else if (n == 0x74) { // 't'
      if (s) r += '"' + s + '"+';
      r += gv + ".__+";
      s = "";
    } else if (n == 0x75) { // 'u'
      if (s) r += '"' + s + '"+';
      r += gv + "._+";
      s = "";
    } else if (n < 128) {
      if (s) r += '"' + s;
      else r += '"';
      r += "\\\\\"+" + n.toString(8).replace(/[0-7]/g, function (c) {
        return gv + "." + b[c] + "+";
      });
      s = "";
    } else {
      if (s) r += '"' + s;
      else r += '"';
      r += "\\\\\"+" + gv + "._+" + n.toString(16).replace(/[0-9a-f]/gi, function (c) {
        return gv + "." + b[parseInt(c, 16)] + "+";
      });
      s = "";
    }
  }
  if (s) r += '"' + s + '"+';

  r =
    gv + "=~[];" +
    gv + "={___:++" + gv + ",$$$$:(![]+\"\")[" + gv + "],__$:++" + gv +
    ",$_$_:(![]+\"\")[" + gv + "],_$_:++" + gv + ",$_$$:({}+\"\")[" + gv +
    "],$$_$:(" + gv + "[" + gv + "]+\"\")[" + gv + "],_$$:++" + gv +
    ",$$$_:(!\"\"+\"\")[" + gv + "],$__:++" + gv + ",$_$:++" + gv +
    ",$$__:({}+\"\")[" + gv + "],$$_:++" + gv + ",$$$:++" + gv +
    ",$___:++" + gv + ",$__$:++" + gv + "};" +
    gv + ".$_=" +
    "(" + gv + ".$_=" + gv + "+\"\")[" + gv + ".$_$]+" +
    "(" + gv + "._$=" + gv + ".$_[" + gv + ".__$])+" +
    "(" + gv + ".$$=(" + gv + ".$+\"\")[" + gv + ".__$])+" +
    "((!" + gv + ")+\"\")[" + gv + "._$$]+" +
    "(" + gv + ".__=" + gv + ".$_[" + gv + ".$$_])+" +
    "(" + gv + ".$=(!\"\"+\"\")[" + gv + ".__$])+" +
    "(" + gv + "._=(!\"\"+\"\")[" + gv + "._$_])+" +
    gv + ".$_[" + gv + ".$_$]+" +
    gv + ".__+" +
    gv + "._$+" +
    gv + ".$;" +
    gv + ".$$=" +
    gv + ".$+" +
    "(!\"\"+\"\")[" + gv + "._$$]+" +
    gv + ".__+" +
    gv + "._+" +
    gv + ".$+" +
    gv + ".$$;" +
    gv + ".$=(" + gv + ".___)[" + gv + ".$_][" + gv + ".$_];" +
    gv + ".$(" + gv + ".$(" + gv + ".$$+\"\\\"\"+" + r + "\"\\\"\")())();";

  return r;
}

// gv 名合法性：JS 标识符（这里编码只用它做属性/变量名，限定安全字符集）
function normGv(p) {
  var gv = (p && typeof p.gv === "string" && p.gv.trim()) || "$";
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(gv)) {
    throw new Error("变量名 gv 必须是合法 JS 标识符，如 $ 或 _");
  }
  return gv;
}

function jjEncode(text, p) {
  if (text == null || text === "") return "";
  return jjEncodeRaw(normGv(p), String(text));
}

// ---- 安全静态 AST 解码（零 eval / 零 new Function） ----
const JJ_MAX_INPUT = 2 * 1024 * 1024;
const JJ_MAX_STEPS = 1500000;
const JJ_MAX_DEPTH = 96;
const JJ_WALL_MS = 3000;
const JJ_TAG = Symbol("jjSafeVal");
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype"]);

function makeJjObj() {
  return { [JJ_TAG]: "Obj", props: Object.create(null) };
}

function makeJjCtor(name) {
  return { [JJ_TAG]: "Ctor", name };
}

function makeJjThunk(body) {
  return { [JJ_TAG]: "Thunk", body };
}

function jjToString(v) {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) {
    return v.map((x) => (x === null || x === undefined ? "" : jjToString(x))).join(",");
  }
  if (v && typeof v === "object") {
    if (v[JJ_TAG] === "Obj") return "[object Object]";
    if (v[JJ_TAG] === "Ctor") return `function ${v.name}() { [native code] }`;
    if (v[JJ_TAG] === "Thunk") return `function anonymous() {\n${v.body}\n}`;
    if (typeof v.code === "string") return v.code;
  }
  return "[object Object]";
}

function jjToNumber(v) {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null) return 0;
  if (v === undefined) return NaN;
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" ? 0 : Number(t);
  }
  if (Array.isArray(v)) {
    const s = jjToString(v).trim();
    return s === "" ? 0 : Number(s);
  }
  return NaN;
}

function jjToBoolean(v) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  if (typeof v === "string") return v.length > 0;
  if (v === null || v === undefined) return false;
  return true;
}

function jjAdd(a, b) {
  const isObjOrStr = (x) =>
    typeof x === "string" || Array.isArray(x) || (x !== null && typeof x === "object");
  if (isObjOrStr(a) || isObjOrStr(b)) {
    return jjToString(a) + jjToString(b);
  }
  return jjToNumber(a) + jjToNumber(b);
}

function jjGetMember(obj, rawKey) {
  const key = jjToString(rawKey);
  if (obj === null || obj === undefined) {
    throw new Error(`JJEncode AST: 无法读取 ${obj} 的属性 "${key}"`);
  }
  if (key === "constructor") {
    if (typeof obj === "string") return makeJjCtor("String");
    if (typeof obj === "number") return makeJjCtor("Number");
    if (typeof obj === "boolean") return makeJjCtor("Boolean");
    if (Array.isArray(obj)) return makeJjCtor("Array");
    if (obj[JJ_TAG] === "Obj") return makeJjCtor("Object");
    if (obj[JJ_TAG] === "Ctor" || obj[JJ_TAG] === "Thunk") return makeJjCtor("Function");
    return undefined;
  }
  if (obj && typeof obj === "object" && obj[JJ_TAG] === "Obj") {
    if (FORBIDDEN_KEYS.has(key)) return undefined;
    return obj.props[key];
  }
  if (typeof obj === "string") {
    if (/^(0|[1-9]\d*)$/.test(key)) {
      const idx = Number(key);
      return idx < obj.length ? obj[idx] : undefined;
    }
    if (key === "length") return obj.length;
    return undefined;
  }
  if (Array.isArray(obj)) {
    if (/^(0|[1-9]\d*)$/.test(key)) {
      const idx = Number(key);
      return idx < obj.length ? obj[idx] : undefined;
    }
    if (key === "length") return obj.length;
    return undefined;
  }
  return undefined;
}

function jjIsIdentStart(ch) {
  return (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z") || ch === "_" || ch === "$";
}

function jjIsIdentPart(ch) {
  return jjIsIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function jjEvalSubset(setupSrc, innerSrc, gv) {
  const budget = createExecutionBudget({
    maxSteps: JJ_MAX_STEPS,
    maxWallMs: JJ_WALL_MS,
    label: "JJEncode AST",
  });
  let gvVal = undefined;

  const tick = () => {
    if (!budget.tick()) {
      const err = new Error(budget.reason());
      err.code = EXEC_BUDGET_CODE;
      throw err;
    }
  };

  function runFragment(src, { allowStatements, allowCalls }) {
    let pos = 0;
    let depth = 0;

    const enter = () => {
      if (++depth > JJ_MAX_DEPTH) throw new Error("JJEncode AST: 嵌套深度超限");
    };
    const leave = () => { depth--; };

    function skipWs() {
      while (pos < src.length) {
        const ch = src[pos];
        if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n" || ch === "\f" || ch === "\v") {
          pos++;
          continue;
        }
        if (ch === "/" && src[pos + 1] === "*") {
          const end = src.indexOf("*/", pos + 2);
          if (end < 0) throw new Error("JJEncode AST: 未闭合块注释");
          pos = end + 2;
          continue;
        }
        break;
      }
    }

    function readIdent() {
      const start = pos;
      if (pos >= src.length || !jjIsIdentStart(src[pos])) return null;
      pos++;
      while (pos < src.length && jjIsIdentPart(src[pos])) pos++;
      return src.slice(start, pos);
    }

    function readString() {
      const quote = src[pos];
      pos++;
      const start = pos;
      while (pos < src.length) {
        const ch = src[pos];
        if (ch === "\\") {
          pos += 2;
          continue;
        }
        if (ch === quote) {
          const raw = src.slice(start, pos);
          pos++;
          const decoded = parseSafeJsStringLiteral(raw, quote);
          if (decoded === null) throw new Error("JJEncode AST: 字符串字面量转义非法");
          return decoded;
        }
        pos++;
      }
      throw new Error("JJEncode AST: 未闭合字符串字面量");
    }

    function parseExpression() {
      enter();
      try {
        return parseAssignment();
      } finally {
        leave();
      }
    }

    function parseAssignment() {
      const left = parseAdditive();
      skipWs();
      if (pos < src.length && src[pos] === "=" && src[pos + 1] !== "=") {
        tick();
        if (!left.lval) throw new Error("JJEncode AST: 非法赋值左值");
        pos++;
        const rhs = parseAssignment();
        const val = rhs.val;
        if (left.lval.kind === "var") {
          gvVal = val;
        } else if (left.lval.kind === "prop") {
          const target = left.lval.obj;
          const key = jjToString(left.lval.key);
          if (!target || typeof target !== "object" || target[JJ_TAG] !== "Obj") {
            throw new Error("JJEncode AST: 仅允许对 JJEncode 对象赋值属性");
          }
          if (FORBIDDEN_KEYS.has(key)) {
            throw new Error(`JJEncode AST: 禁止写入保留属性 "${key}"`);
          }
          target.props[key] = val;
        }
        return { val, lval: null };
      }
      return left;
    }

    function parseAdditive() {
      let left = parseUnary();
      while (true) {
        skipWs();
        if (pos < src.length && src[pos] === "+" && src[pos + 1] !== "+") {
          tick();
          pos++;
          const right = parseUnary();
          left = { val: jjAdd(left.val, right.val), lval: null };
          continue;
        }
        break;
      }
      return left;
    }

    function parseUnary() {
      tick();
      skipWs();
      if (pos >= src.length) throw new Error("JJEncode AST: 表达式意外结束");
      const ch = src[pos];
      if (ch === "+" && src[pos + 1] === "+") {
        pos += 2;
        skipWs();
        const id = readIdent();
        if (id !== gv) throw new Error(`JJEncode AST: 不允许自增未知标识符 "${id || ""}"`);
        gvVal = jjToNumber(gvVal) + 1;
        return { val: gvVal, lval: null };
      }
      if (ch === "-" && src[pos + 1] === "-") {
        pos += 2;
        skipWs();
        const id = readIdent();
        if (id !== gv) throw new Error(`JJEncode AST: 不允许自减未知标识符 "${id || ""}"`);
        gvVal = jjToNumber(gvVal) - 1;
        return { val: gvVal, lval: null };
      }
      if (ch === "~") {
        pos++;
        return { val: ~(jjToNumber(parseUnary().val) | 0), lval: null };
      }
      if (ch === "!") {
        pos++;
        return { val: !jjToBoolean(parseUnary().val), lval: null };
      }
      if (ch === "+") {
        pos++;
        return { val: jjToNumber(parseUnary().val), lval: null };
      }
      if (ch === "-") {
        pos++;
        return { val: -jjToNumber(parseUnary().val), lval: null };
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (true) {
        skipWs();
        if (pos >= src.length) break;
        const ch = src[pos];
        if (ch === ".") {
          tick();
          pos++;
          skipWs();
          const prop = readIdent();
          if (!prop) throw new Error(`JJEncode AST: 位置 ${pos} 缺少属性名`);
          const obj = node.val;
          node = {
            val: jjGetMember(obj, prop),
            lval: obj && typeof obj === "object" && obj[JJ_TAG] === "Obj"
              ? { kind: "prop", obj, key: prop }
              : null,
          };
          continue;
        }
        if (ch === "[") {
          tick();
          pos++;
          const idxNode = parseExpression();
          skipWs();
          if (src[pos] !== "]") throw new Error(`JJEncode AST: 位置 ${pos} 期望 "]"`);
          pos++;
          const obj = node.val;
          const key = jjToString(idxNode.val);
          node = {
            val: jjGetMember(obj, key),
            lval: obj && typeof obj === "object" && obj[JJ_TAG] === "Obj"
              ? { kind: "prop", obj, key }
              : null,
          };
          continue;
        }
        if (ch === "(") {
          tick();
          if (!allowCalls) throw new Error("JJEncode AST: 初始化段不允许函数调用");
          pos++;
          skipWs();
          const args = [];
          if (pos < src.length && src[pos] !== ")") {
            args.push(parseExpression().val);
            skipWs();
            while (pos < src.length && src[pos] === ",") {
              pos++;
              args.push(parseExpression().val);
              skipWs();
            }
          }
          if (src[pos] !== ")") throw new Error(`JJEncode AST: 位置 ${pos} 期望 ")"`);
          pos++;
          const callee = node.val;
          if (callee && typeof callee === "object" && callee[JJ_TAG] === "Ctor" && callee.name === "Function") {
            const body = args.length ? jjToString(args[args.length - 1]) : "";
            node = { val: makeJjThunk(body), lval: null };
          } else if (callee && typeof callee === "object" && callee[JJ_TAG] === "Thunk") {
            const res = safeEvalStaticFunctionBody(callee.body);
            node = { val: typeof res === "string" ? res : jjToString(res), lval: null };
          } else {
            throw new Error("JJEncode AST: 禁止调用非受控函数");
          }
          continue;
        }
        break;
      }
      return node;
    }

    function parsePrimary() {
      tick();
      skipWs();
      if (pos >= src.length) throw new Error("JJEncode AST: 表达式意外结束");
      const ch = src[pos];
      if (ch === "(") {
        pos++;
        const inner = parseExpression();
        skipWs();
        if (src[pos] !== ")") throw new Error(`JJEncode AST: 位置 ${pos} 期望 ")"`);
        pos++;
        return { val: inner.val, lval: null };
      }
      if (ch === "[") {
        pos++;
        skipWs();
        if (src[pos] === "]") {
          pos++;
          return { val: [], lval: null };
        }
        const items = [parseExpression().val];
        skipWs();
        while (pos < src.length && src[pos] === ",") {
          pos++;
          skipWs();
          if (src[pos] === "]") break;
          items.push(parseExpression().val);
          skipWs();
        }
        if (src[pos] !== "]") throw new Error(`JJEncode AST: 位置 ${pos} 期望 "]"`);
        pos++;
        return { val: items, lval: null };
      }
      if (ch === "{") {
        pos++;
        const obj = makeJjObj();
        skipWs();
        while (pos < src.length && src[pos] !== "}") {
          tick();
          let key;
          if (src[pos] === '"' || src[pos] === "'") {
            key = readString();
          } else {
            key = readIdent();
          }
          if (key === null) throw new Error(`JJEncode AST: 位置 ${pos} 期望对象属性名`);
          skipWs();
          if (src[pos] !== ":") throw new Error(`JJEncode AST: 位置 ${pos} 期望 ":"`);
          pos++;
          const valNode = parseExpression();
          if (!FORBIDDEN_KEYS.has(key)) {
            obj.props[key] = valNode.val;
          }
          skipWs();
          if (src[pos] === ",") {
            pos++;
            skipWs();
          } else if (src[pos] !== "}") {
            throw new Error(`JJEncode AST: 位置 ${pos} 期望 "," 或 "}"`);
          }
        }
        if (src[pos] !== "}") throw new Error(`JJEncode AST: 位置 ${pos} 期望 "}"`);
        pos++;
        return { val: obj, lval: null };
      }
      if (ch === '"' || ch === "'") {
        return { val: readString(), lval: null };
      }
      if (ch >= "0" && ch <= "9") {
        const start = pos;
        while (pos < src.length && src[pos] >= "0" && src[pos] <= "9") pos++;
        return { val: Number(src.slice(start, pos)), lval: null };
      }
      if (jjIsIdentStart(ch)) {
        const id = readIdent();
        if (id !== gv) {
          throw new Error(`JJEncode AST: 包含非法标识符 "${id}"`);
        }
        return { val: gvVal, lval: { kind: "var" } };
      }
      throw new Error(`JJEncode AST: 位置 ${pos} 遇到非法字符 "${ch}"`);
    }

    let lastVal = undefined;
    skipWs();
    if (allowStatements) {
      while (pos < src.length) {
        if (src[pos] === ";") {
          pos++;
          skipWs();
          continue;
        }
        lastVal = parseExpression().val;
        skipWs();
        if (pos < src.length) {
          if (src[pos] !== ";") throw new Error(`JJEncode AST: 位置 ${pos} 期望 ";"`);
          pos++;
          skipWs();
        }
      }
    } else {
      lastVal = parseExpression().val;
      skipWs();
      if (pos < src.length) {
        throw new Error(`JJEncode AST: 位置 ${pos} 存在多余字符 "${src[pos]}"`);
      }
    }
    return lastVal;
  }

  runFragment(setupSrc, { allowStatements: true, allowCalls: false });
  const out = runFragment(innerSrc, { allowStatements: false, allowCalls: true });
  return jjToString(out);
}

// 识别 JJEncode 首部，取出 gv 名。
function detectGv(code) {
  var m = code.match(/^\s*(\$|[A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*~\s*\[\s*\]\s*;\s*\1\s*=\s*\{\s*___\s*:\s*\+\+\s*\1/);
  return m ? m[1] : null;
}

function jjDecode(code, p) {
  code = String(code == null ? "" : code).trim();
  if (!code) return "";
  if (code.length > JJ_MAX_INPUT) {
    throw new Error(`JJEncode 输入超过 ${JJ_MAX_INPUT} 字符安全上限`);
  }
  var gv = detectGv(code);
  if (!gv) {
    // 允许用户手动指定 gv（首部被截断时）
    var g = p && typeof p.gv === "string" && p.gv.trim();
    if (g && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(g)) gv = g;
  }
  if (!gv) throw new Error("未识别到 JJEncode 结构（缺少 gv=~[];gv={___:++gv...} 首部）");

  // 定位执行段：setup 中不含函数调用，gv.$( 只在末尾执行段出现一次。
  var call = gv + ".$(";
  var idx = code.indexOf(call);
  if (idx < 0) throw new Error("未找到 JJEncode 执行段");
  var setup = code.slice(0, idx);
  var rest = code.slice(idx); // 形如 gv.$( INNER )();

  // 剥掉最外层 gv.$( ... ) 执行（这层才真正跑 payload），保留内层求值。
  if (rest.slice(0, call.length) !== call) throw new Error("JJEncode 执行段格式异常");
  var inner = rest.slice(call.length); // <INNER> )() ;
  inner = inner.replace(/;+\s*$/, "");
  if (!/\)\s*\(\s*\)\s*$/.test(inner)) throw new Error("JJEncode 执行段尾部格式异常");
  inner = inner.replace(/\)\s*\(\s*\)\s*$/, ""); // 去掉最外层 )()

  return jjEvalSubset(setup, inner, gv);
}

register({
  id: "jjencode",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: {"encode":"encode","decode":"decode"},
  tags: ["domain:encoding","data:text"],
  cat: "fancy",
  name: "JJEncode",
  desc: "JavaScript 符号混淆编码（Yosuke Hasegawa），源码 → 仅 []()!+$_ 符号（无 eval 静态 AST 解码）",
  params: [
    { key: "gv", label: "全局变量名", type: "text", default: "$", placeholder: "$ 或 _ 等合法标识符" },
  ],
  encode: jjEncode,
  decode: jjDecode,
  // 保持手动运行，不参与一键解码自动池（避免大表达式拖慢自动扫描）。
  noAuto: true,
  detect(s) {
    if (typeof s !== "string" || s.length < 40) return 0;
    var t = s.trim();
    if (!detectGv(t)) return 0;
    var score = 0.6;
    if (/\(!\[\]\+""\)/.test(t)) score += 0.15;       // (![]+"")
    if (/\{\}\+""/.test(t)) score += 0.1;              // ({}+"")
    if (/\.\$\(.*\)\(\)\(\)\s*;?\s*$/.test(t)) score += 0.15; // 末尾 .$(...)()()
    return Math.min(1, score);
  },
});

export { jjEncode, jjDecode };
