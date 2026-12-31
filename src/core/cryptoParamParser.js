/**
 * cryptoParamParser.js — Flexible cryptographic parameter, expression, byte,
 * PEM/DER/X.509/JWK, and free-form CTF challenge dump parser.
 *
 * Pure ES module with zero UI/DOM dependencies. Reuses project primitives from
 * bytesIo.js, rsagen.js, pemkeys.js, certparse.js, rsaKeyCheck.js, bigmath.js.
 */

import { hexToBytes, bytesToHex, b64ToBytes, decodeUtf8Lossless } from "./bytesIo.js";
import { derDecode, derBytesToBigint } from "./rsagen.js";
import { parsePem, parseKeyDer, parseKeyText } from "./pemkeys.js";
import { loadCertDer, x509ParseRun, parseSshInput, parseSshBlob } from "./certparse.js";
import { rsaKeyWarnings } from "./rsaKeyCheck.js";
import { bitLenOf } from "./bigmath.js";

const MAX_EXPR_BITS = 65536;
const MAX_EXPR_TOKENS = 512;
const MAX_EXPR_DEPTH = 64;

function failBigInt(message, hint) {
  return { ok: false, message, hint };
}

function failBytes(message, hint) {
  return { ok: false, message, hint };
}

function bigIntMeta(value, format) {
  const abs = value < 0n ? -value : value;
  const bits = abs === 0n ? 0 : abs.toString(2).length;
  const bytes = bits === 0 ? 0 : Math.ceil(bits / 8);
  return { ok: true, value, format, bits, bytes };
}

function bytesToBigIntBE(bytes) {
  let v = 0n;
  for (let i = 0; i < bytes.length; i++) {
    v = (v << 8n) | BigInt(bytes[i]);
  }
  return v;
}

function isLikelyAutoBase64(compact) {
  if (!compact || compact.length < 2) return false;
  if (/=/.test(compact)) {
    if (!/^[A-Za-z0-9+/_-]+={1,2}$/.test(compact)) return false;
    return compact.length % 4 === 0;
  }
  if (!/^[A-Za-z0-9+/_-]+$/.test(compact)) return false;
  if (compact.length % 4 === 1) return false;
  if (compact.startsWith("-") || compact.endsWith("-") || compact.startsWith("_") || compact.endsWith("_")) {
    return false;
  }
  if (/[+/]/.test(compact)) return true;
  // Require mixed case / digits so plain lowercase English words are not misread as Base64.
  const hasUpper = /[A-Z]/.test(compact);
  const hasLower = /[a-z]/.test(compact);
  const hasDigit = /[0-9]/.test(compact);
  if (compact.length === 4 && hasUpper && !/[_-]/.test(compact)) return true;
  if (compact.length >= 8 && compact.length % 4 === 0 && ((hasUpper && hasLower) || (hasUpper && hasDigit) || (hasLower && hasDigit))) {
    return true;
  }
  return false;
}

function parseIntegerLiteralToken(tok) {
  let s = tok.replace(/[_\s,]/g, "");
  if (/[Ll]$/.test(s)) s = s.slice(0, -1);
  if (!s) return null;
  if (/^0[xX][0-9a-fA-F]+$/.test(s)) return BigInt(s);
  if (/^0[bB][01]+$/.test(s)) return BigInt(s);
  if (/^0[oO][0-7]+$/.test(s)) return BigInt(s);
  if (/^\d+$/.test(s)) return BigInt(s);
  return null;
}

function safeGcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) { const t = x % y; x = y; y = t; }
  return x;
}

function safeModInv(a, m) {
  if (m <= 1n) throw new Error("Modulus for modular inverse must be > 1");
  let oldR = ((a % m) + m) % m, r = m;
  let oldS = 1n, s = 0n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) throw new Error("Modular inverse does not exist (gcd != 1)");
  return ((oldS % m) + m) % m;
}

function safeIsqrt(n) {
  if (n < 0n) throw new Error("isqrt() of negative integer is undefined");
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

function safeModPow(base, exp, mod) {
  if (mod < 1n) throw new Error("Modulus in pow(a, b, m) must be >= 1");
  if (mod === 1n) return 0n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  if (e < 0n) {
    b = safeModInv(b, mod);
    e = -e;
  }
  let r = 1n;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return r;
}

function safePow(base, exp) {
  if (exp < 0n) throw new Error("Negative exponent cannot yield an integer BigInt");
  if (exp === 0n) return 1n;
  if (base === 0n) return 0n;
  if (base === 1n) return 1n;
  if (base === -1n) return (exp & 1n) === 0n ? 1n : -1n;
  const bBits = BigInt(bitLenOf(base));
  if (exp > BigInt(MAX_EXPR_BITS) || (bBits - 1n) * exp > BigInt(MAX_EXPR_BITS)) {
    throw new Error(`Power result exceeds safe limit (${MAX_EXPR_BITS} bits)`);
  }
  return base ** exp;
}

function floorDiv(a, b) {
  if (b === 0n) throw new Error("Division by zero");
  let q = a / b;
  if (a % b !== 0n && (a < 0n) !== (b < 0n)) q -= 1n;
  return q;
}

function tokenizeExpr(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (expr.startsWith("**", i)) { tokens.push({ t: "op", v: "**" }); i += 2; continue; }
    if (expr.startsWith("//", i)) { tokens.push({ t: "op", v: "//" }); i += 2; continue; }
    if (expr.startsWith("<<", i)) { tokens.push({ t: "op", v: "<<" }); i += 2; continue; }
    if (expr.startsWith(">>", i)) { tokens.push({ t: "op", v: ">>" }); i += 2; continue; }
    if ("+-*/%^(),".includes(ch)) {
      tokens.push({ t: ch === "(" || ch === ")" || ch === "," ? ch : "op", v: ch });
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      if (expr[i] === "0" && /[xXbBoO]/.test(expr[i + 1] || "")) {
        j += 2;
        while (j < expr.length && /[0-9a-fA-F_]/.test(expr[j])) j++;
      } else {
        while (j < expr.length && /[0-9_,]/.test(expr[j])) {
          // Stop before a comma that separates pow() arguments.
          if (expr[j] === ",") {
            const after = expr.slice(j + 1);
            if (!/^\d{3}(?:[,\s]|$)/.test(after)) break;
          }
          j++;
        }
      }
      if (j < expr.length && (expr[j] === "L" || expr[j] === "l")) j++;
      const val = parseIntegerLiteralToken(expr.slice(i, j));
      if (val === null) throw new Error(`Invalid integer literal "${expr.slice(i, j)}"`);
      tokens.push({ t: "num", v: val });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      const ident = expr.slice(i, j);
      let k = j;
      while (k < expr.length && /\s/.test(expr[k])) k++;
      const lower = ident.toLowerCase();
      if (expr[k] === "(" && ["pow", "inverse", "invert", "inv", "modinv", "gcd", "lcm", "abs", "isqrt"].includes(lower)) {
        tokens.push({ t: "fn", v: lower });
      } else {
        tokens.push({ t: "id", v: ident });
      }
      i = j;
      continue;
    }
    throw new Error(`Unexpected token near "${expr.slice(i, i + 16)}"`);
  }
  if (tokens.length > MAX_EXPR_TOKENS) throw new Error("Expression has too many tokens");
  return tokens;
}

function evalSafeExpr(expr, env = null) {
  const tokens = tokenizeExpr(expr);
  if (!tokens.length) throw new Error("Empty expression");
  let pos = 0;
  let depth = 0;
  const peek = () => tokens[pos] || null;
  const next = () => tokens[pos++] || null;

  function enter() {
    if (++depth > MAX_EXPR_DEPTH) throw new Error("Expression nesting exceeds safe depth");
  }
  function leave() { depth--; }

  function parseAddSub() {
    enter();
    let left = parseShift();
    while (peek() && peek().t === "op" && (peek().v === "+" || peek().v === "-")) {
      const op = next().v;
      const right = parseShift();
      left = op === "+" ? left + right : left - right;
    }
    leave();
    return left;
  }

  function parseShift() {
    enter();
    let left = parseMulDiv();
    while (peek() && peek().t === "op" && (peek().v === "<<" || peek().v === ">>")) {
      const op = next().v;
      const right = parseMulDiv();
      if (right < 0n || right > BigInt(MAX_EXPR_BITS)) {
        throw new Error(`Shift amount ${right} exceeds safe limit (${MAX_EXPR_BITS})`);
      }
      if (op === "<<") {
        if (left !== 0n && BigInt(bitLenOf(left)) + right > BigInt(MAX_EXPR_BITS)) {
          throw new Error(`Shifted value exceeds safe limit (${MAX_EXPR_BITS} bits)`);
        }
        left = left << right;
      } else {
        left = left >> right;
      }
    }
    leave();
    return left;
  }

  function parseMulDiv() {
    enter();
    let left = parseUnary();
    while (peek() && peek().t === "op" && (peek().v === "*" || peek().v === "/" || peek().v === "//" || peek().v === "%")) {
      const op = next().v;
      const right = parseUnary();
      if (op === "*") {
        if (left !== 0n && right !== 0n && bitLenOf(left) + bitLenOf(right) > MAX_EXPR_BITS + 2) {
          throw new Error(`Product exceeds safe limit (${MAX_EXPR_BITS} bits)`);
        }
        left = left * right;
      } else if (op === "//") {
        left = floorDiv(left, right);
      } else if (op === "/") {
        if (right === 0n) throw new Error("Division by zero");
        if (left % right !== 0n) throw new Error("Non-exact '/' division; use '//' for integer floor division");
        left = left / right;
      } else {
        if (right === 0n) throw new Error("Modulo by zero");
        const m = right < 0n ? -right : right;
        left = ((left % m) + m) % m;
      }
    }
    leave();
    return left;
  }

  function parseUnary() {
    enter();
    if (peek() && peek().t === "op" && (peek().v === "+" || peek().v === "-")) {
      const op = next().v;
      const val = parseUnary();
      leave();
      return op === "-" ? -val : val;
    }
    const val = parsePower();
    leave();
    return val;
  }

  function parsePower() {
    enter();
    const base = parsePrimary();
    if (peek() && peek().t === "op" && (peek().v === "**" || peek().v === "^")) {
      next();
      const exp = parseUnary();
      const res = safePow(base, exp);
      leave();
      return res;
    }
    leave();
    return base;
  }

  function parsePrimary() {
    enter();
    const tok = next();
    if (!tok) throw new Error("Unexpected end of expression");
    if (tok.t === "num") { leave(); return tok.v; }
    if (tok.t === "id") {
      const val = env && (typeof env[tok.v] === "bigint" ? env[tok.v] : (typeof env[tok.v.toLowerCase()] === "bigint" ? env[tok.v.toLowerCase()] : undefined));
      if (val !== undefined) { leave(); return val; }
      throw new Error(`Undefined variable "${tok.v}"`);
    }
    if (tok.t === "(") {
      const val = parseAddSub();
      const close = next();
      if (!close || close.t !== ")") throw new Error("Unclosed parenthesis in expression");
      leave();
      return val;
    }
    if (tok.t === "fn") {
      const fn = tok.v;
      const open = next();
      if (!open || open.t !== "(") throw new Error(`Expected '(' after ${fn}`);
      const args = [parseAddSub()];
      while (peek() && peek().t === ",") {
        next();
        args.push(parseAddSub());
        if (args.length > 4) throw new Error(`Too many arguments to ${fn}()`);
      }
      const close = next();
      if (!close || close.t !== ")") throw new Error(`Unclosed ${fn}(...) call`);
      let res;
      if (fn === "pow") {
        if (args.length === 2) res = safePow(args[0], args[1]);
        else if (args.length === 3) res = safeModPow(args[0], args[1], args[2]);
        else throw new Error("pow() requires 2 or 3 arguments");
      } else if (fn === "inverse" || fn === "invert" || fn === "inv" || fn === "modinv") {
        if (args.length !== 2) throw new Error(`${fn}() requires 2 arguments`);
        res = safeModInv(args[0], args[1]);
      } else if (fn === "gcd") {
        if (args.length !== 2) throw new Error("gcd() requires 2 arguments");
        res = safeGcd(args[0], args[1]);
      } else if (fn === "lcm") {
        if (args.length !== 2) throw new Error("lcm() requires 2 arguments");
        const g = safeGcd(args[0], args[1]);
        res = g === 0n ? 0n : (args[0] < 0n ? -args[0] : args[0]) / g * (args[1] < 0n ? -args[1] : args[1]);
      } else if (fn === "abs") {
        if (args.length !== 1) throw new Error("abs() requires 1 argument");
        res = args[0] < 0n ? -args[0] : args[0];
      } else if (fn === "isqrt") {
        if (args.length !== 1) throw new Error("isqrt() requires 1 argument");
        res = safeIsqrt(args[0]);
      } else {
        throw new Error(`Unsupported function "${fn}"`);
      }
      leave();
      return res;
    }
    throw new Error(`Unexpected token "${tok.v}"`);
  }

  const result = parseAddSub();
  if (pos !== tokens.length) throw new Error(`Trailing expression token "${tokens[pos].v}"`);
  return result;
}

/**
 * Flexibly parse a BigInt from decimal, 0x hex, bare hex with [a-fA-F],
 * Base64, trailing L, commas/underscores/whitespace, or safe power expressions.
 */
export function parseFlexibleBigInt(raw, hintFormat = "auto", env = null) {
  if (typeof raw === "bigint") return bigIntMeta(raw, "bigint");
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw)) {
      return failBigInt(`Number ${raw} is not a safe integer`, "Pass large integers as strings to avoid float64 precision loss.");
    }
    return bigIntMeta(BigInt(raw), "number");
  }
  if (raw === null || raw === undefined) {
    return failBigInt("Input is missing", "Provide a decimal, 0x-hex, bare hex, Base64, or power expression.");
  }

  let s = String(raw).trim();
  if (!s) {
    return failBigInt("Input is empty", "Provide a decimal, 0x-hex, bare hex, Base64, or power expression.");
  }

  const fmt = String(hintFormat || "auto").toLowerCase();

  // Strip optional surrounding quotes if caller passed a quoted scalar.
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
    if (!s) return failBigInt("Quoted input is empty", "Provide a non-empty integer representation.");
  }

  // Handle common Python CTF scalar wrappers: int("...", base), bytes.fromhex("..."), bytes_to_long(b"..."), int.from_bytes(...)
  const pyIntMatch = /^int\(\s*(['"])([^'"]+)\1\s*(?:,\s*(0|2|8|10|16)\s*)?\)$/i.exec(s);
  if (pyIntMatch) {
    const body = pyIntMatch[2].trim().replace(/[\s_]/g, "");
    const base = pyIntMatch[3] ? Number(pyIntMatch[3]) : 10;
    if (base === 16) return parseFlexibleBigInt(body, "hex", env);
    if (base === 2) return parseFlexibleBigInt(body, "bin", env);
    if (base === 8) return parseFlexibleBigInt(body, "oct", env);
    if (base === 10) return parseFlexibleBigInt(body, "dec", env);
    return parseFlexibleBigInt(body, "auto", env);
  }
  const pyFromHexMatch = /^(?:bytes|bytearray)\.fromhex\(\s*(['"])([^'"]+)\1\s*\)$/i.exec(s);
  if (pyFromHexMatch) {
    return parseFlexibleBigInt(pyFromHexMatch[2], "hex", env);
  }
  const pyBtlNestedHex = /^(?:bytes_to_long|int\.from_bytes)\(\s*(?:bytes|bytearray)\.fromhex\(\s*(['"])([^'"]+)\1\s*\)(?:\s*,\s*(['"])(big|little)\3)?\s*\)$/i.exec(s);
  if (pyBtlNestedHex) {
    const cleanHex = pyBtlNestedHex[2].replace(/\s+/g, "");
    if (cleanHex && cleanHex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(cleanHex)) {
      const u8 = hexToBytes(cleanHex);
      if (pyBtlNestedHex[4]?.toLowerCase() === "little") u8.reverse();
      return bigIntMeta(bytesToBigIntBE(u8), "hex");
    }
  }
  const pyBtlNestedB64 = /^(?:bytes_to_long|int\.from_bytes)\(\s*(?:base64\.)?b64decode\(\s*b?(['"])([^'"]+)\1\s*\)(?:\s*,\s*(['"])(big|little)\3)?\s*\)$/i.exec(s);
  if (pyBtlNestedB64) {
    try {
      const u8 = b64ToBytes(pyBtlNestedB64[2].replace(/\s+/g, ""));
      if (pyBtlNestedB64[4]?.toLowerCase() === "little") u8.reverse();
      if (u8.length > 0) return bigIntMeta(bytesToBigIntBE(u8), "base64");
    } catch { /* fall through */ }
  }
  const pyBtlMatch = /^(?:bytes_to_long|int\.from_bytes)\(\s*b(['"])([\s\S]*)\1(?:\s*,\s*(['"])(big|little)\3)?\s*\)$/i.exec(s);
  if (pyBtlMatch) {
    const u8 = unescapeBytesLiteral(pyBtlMatch[2]);
    if (pyBtlMatch[4]?.toLowerCase() === "little") u8.reverse();
    return bigIntMeta(bytesToBigIntBE(u8), "bytes");
  }

  if (fmt === "hex") {
    let body = s.replace(/[\s_,:]/g, "");
    let sign = 1n;
    if (body.startsWith("+")) body = body.slice(1);
    else if (body.startsWith("-")) { sign = -1n; body = body.slice(1); }
    if (/^0x/i.test(body)) body = body.slice(2);
    if (/[Ll]$/.test(body)) body = body.slice(0, -1);
    if (!body || !/^[0-9a-fA-F]+$/.test(body)) {
      return failBigInt("Invalid hexadecimal integer", "Use digits 0-9 and letters A-F with optional 0x prefix.");
    }
    return bigIntMeta(sign * BigInt("0x" + body), "hex");
  }

  if (fmt === "dec" || fmt === "decimal") {
    let body = s.replace(/[\s_,]/g, "");
    if (/[Ll]$/.test(body)) body = body.slice(0, -1);
    if (!/^[+-]?\d+$/.test(body)) {
      return failBigInt("Invalid decimal integer", "Use digits 0-9 with optional +/-, commas, underscores, or trailing L.");
    }
    return bigIntMeta(BigInt(body), "dec");
  }

  if (fmt === "base64" || fmt === "b64") {
    const compact = s.replace(/\s+/g, "");
    try {
      const bytes = b64ToBytes(compact);
      if (!bytes.length) return failBigInt("Base64 decoded to 0 bytes", "Provide non-empty Base64 big-endian integer bytes.");
      return bigIntMeta(bytesToBigIntBE(bytes), "base64");
    } catch (e) {
      return failBigInt(`Invalid Base64 integer: ${e.message}`, "Provide valid Base64/Base64url big-endian integer bytes.");
    }
  }

  if (fmt === "bin") {
    let body = s.replace(/[\s_,]/g, "");
    let sign = 1n;
    if (body.startsWith("+")) body = body.slice(1);
    else if (body.startsWith("-")) { sign = -1n; body = body.slice(1); }
    if (/^0b/i.test(body)) body = body.slice(2);
    if (/[Ll]$/.test(body)) body = body.slice(0, -1);
    if (!body || !/^[01]+$/.test(body)) {
      return failBigInt("Invalid binary integer", "Use digits 0 and 1 with optional 0b prefix.");
    }
    return bigIntMeta(sign * BigInt("0b" + body), "bin");
  }

  if (fmt === "oct") {
    let body = s.replace(/[\s_,]/g, "");
    let sign = 1n;
    if (body.startsWith("+")) body = body.slice(1);
    else if (body.startsWith("-")) { sign = -1n; body = body.slice(1); }
    if (/^0o/i.test(body)) body = body.slice(2);
    if (/[Ll]$/.test(body)) body = body.slice(0, -1);
    if (!body || !/^[0-7]+$/.test(body)) {
      return failBigInt("Invalid octal integer", "Use digits 0-7 with optional 0o prefix.");
    }
    return bigIntMeta(sign * BigInt("0o" + body), "oct");
  }

  if (fmt === "expr") {
    try {
      return bigIntMeta(evalSafeExpr(s, env), "expr");
    } catch (e) {
      return failBigInt(`Invalid integer expression: ${e.message}`, "Supported operators: +, -, *, //, %, **, ^, <<, >>, pow(), inverse(), gcd(), lcm().");
    }
  }

  // ---- Auto-detection ----
  // 0. Exact variable reference when an expression environment is provided
  if (env && /^[A-Za-z_][A-Za-z0-9_]*$/.test(s)) {
    const refVal = typeof env[s] === "bigint" ? env[s] : (typeof env[s.toLowerCase()] === "bigint" ? env[s.toLowerCase()] : undefined);
    if (refVal !== undefined) return bigIntMeta(refVal, "expr");
  }
  // 1. Explicit prefixed single integer: 0x / 0b / 0o (allowing separators + trailing L)
  const strippedSep = s.replace(/[\s_,:]/g, "");
  const prefMatch = /^([+-]?)(0[xXbBoO])([0-9a-fA-F]+)([Ll]?)$/.exec(strippedSep);
  if (prefMatch) {
    const sign = prefMatch[1] === "-" ? -1n : 1n;
    const prefix = prefMatch[2].toLowerCase();
    const digits = prefMatch[3];
    if (prefix === "0x" && /^[0-9a-fA-F]+$/.test(digits)) return bigIntMeta(sign * BigInt("0x" + digits), "hex");
    if (prefix === "0b" && /^[01]+$/.test(digits)) return bigIntMeta(sign * BigInt("0b" + digits), "bin");
    if (prefix === "0o" && /^[0-7]+$/.test(digits)) return bigIntMeta(sign * BigInt("0o" + digits), "oct");
  }

  // 2. Pure decimal integer (with optional sign, commas/underscores/whitespace, trailing L)
  const decCandidate = s.replace(/[\s_,]/g, "");
  const decMatch = /^([+-]?\d+)([Ll]?)$/.exec(decCandidate);
  if (decMatch) {
    return bigIntMeta(BigInt(decMatch[1]), "dec");
  }

  // 3. Colon-separated hex bytes e.g. 00:ab:cd:ef
  if (/^[0-9a-fA-F]{2}(?::[0-9a-fA-F]{2})+$/.test(s.replace(/\s+/g, ""))) {
    const hexBody = s.replace(/[:\s]/g, "");
    return bigIntMeta(BigInt("0x" + hexBody), "hex");
  }

  // 4. Bare hex containing [a-fA-F] (optional separators + trailing L when body is pure hex)
  const bareHexNoColon = s.replace(/[\s_]/g, "");
  const bareHexMatch = /^([+-]?)([0-9a-fA-F]+)([Ll]?)$/.exec(bareHexNoColon);
  if (bareHexMatch && /[a-fA-F]/.test(bareHexMatch[2]) && !/[g-zG-Z]/.test(bareHexMatch[2])) {
    // Reject short plain words like "dead" unless >= 4 chars? Actually 4+ hex chars or 2+ with digits/mixed
    // Wait: "cafe" or "deadbeef" -> if no non-hex chars and at least one [a-fA-F]:
    const digits = bareHexMatch[2];
    const hasDigit = /[0-9]/.test(digits);
    const allLowerHex = /^[0-9a-f]+$/.test(digits);
    const allUpperHex = /^[0-9A-F]+$/.test(digits);
    if (hasDigit || digits.length >= 6 || allLowerHex || (allUpperHex && digits.length >= 4 && !/^[A-Z]{4}$/.test(digits))) {
      const sign = bareHexMatch[1] === "-" ? -1n : 1n;
      return bigIntMeta(sign * BigInt("0x" + digits), "hex");
    }
  }

  // 5. Safe power / arithmetic / symbolic expression (e.g. p*q, (p-1)*(q-1), pow(e,-1,phi), 2**1024 + 1)
  if (/[+*^/%()]|<<|>>|\b(?:pow|inverse|invert|inv|modinv|gcd|lcm|abs|isqrt)\(/i.test(s) && !/^[A-Za-z0-9+/_-]+={0,2}$/.test(s)) {
    try {
      return bigIntMeta(evalSafeExpr(s, env), "expr");
    } catch (e) {
      return failBigInt(`Expression evaluation failed: ${e.message}`, "Check parentheses, variable names, integer literals, and safe bit bounds.");
    }
  }
  if (env && /\s*[-+*/%^]\s*/.test(s)) {
    try {
      return bigIntMeta(evalSafeExpr(s, env), "expr");
    } catch { /* fallthrough */ }
  }

  // 6. Base64 big-endian integer (strict heuristic so arbitrary English words are rejected)
  const noWs = s.replace(/\s+/g, "");
  if (!/\s/.test(s.trim()) || /^([A-Za-z0-9+/]{4,}[\r\n]+)+[A-Za-z0-9+/=]+$/.test(s)) {
    if (isLikelyAutoBase64(noWs)) {
      try {
        const bytes = b64ToBytes(noWs);
        if (bytes.length > 0) return bigIntMeta(bytesToBigIntBE(bytes), "base64");
      } catch {
        // Fall through to structured error
      }
    }
  }

  return failBigInt(
    `Cannot parse BigInt from "${s.slice(0, 48)}${s.length > 48 ? "..." : ""}"`,
    "Use decimal, 0x-hex, bare hex, Base64 (or pass hintFormat='base64'/'hex'/'dec'), or expressions like 2**1024 + 1."
  );
}

function unescapeBytesLiteral(body) {
  const out = [];
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch !== "\\") {
      const cp = body.codePointAt(i);
      if (cp > 0xff) {
        const encoded = new TextEncoder().encode(String.fromCodePoint(cp));
        for (const b of encoded) out.push(b);
        if (cp > 0xffff) i++;
      } else {
        out.push(cp);
      }
      continue;
    }
    const nxt = body[++i];
    if (nxt === undefined) break;
    if (nxt === "x" && /^[0-9a-fA-F]{2}$/.test(body.slice(i + 1, i + 3))) {
      out.push(parseInt(body.slice(i + 1, i + 3), 16));
      i += 2;
    } else if (nxt === "n") out.push(0x0a);
    else if (nxt === "r") out.push(0x0d);
    else if (nxt === "t") out.push(0x09);
    else if (nxt === "0") out.push(0x00);
    else if (nxt === "\\" || nxt === "'" || nxt === '"') out.push(nxt.charCodeAt(0));
    else out.push(nxt.charCodeAt(0));
  }
  return Uint8Array.from(out);
}

/**
 * Flexibly parse bytes from Uint8Array, byte array, Python bytes literal,
 * hex, Base64, decimal integer, or UTF-8 string.
 */
export function parseFlexibleBytes(raw, enc = "auto") {
  if (raw instanceof Uint8Array) return { ok: true, bytes: raw, format: "bytes" };
  if (ArrayBuffer.isView(raw)) {
    return { ok: true, bytes: new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength), format: "bytes" };
  }
  if (Array.isArray(raw)) {
    const valid = raw.every((x) => Number.isInteger(x) && x >= 0 && x <= 255);
    if (!valid) return failBytes("Byte array contains values outside 0..255", "Provide integers in [0, 255].");
    return { ok: true, bytes: Uint8Array.from(raw), format: "bytes" };
  }
  if (raw === null || raw === undefined) {
    return failBytes("Input is missing", "Provide bytes, hex, Base64, b'...' literal, or UTF-8 string.");
  }

  const s = String(raw);
  const mode = String(enc || "auto").toLowerCase();
  const trimmed = s.trim();
  if (!trimmed && mode !== "utf8") {
    return failBytes("Input is empty", "Provide non-empty bytes, hex, Base64, or text.");
  }

  if (mode === "utf8") {
    return { ok: true, bytes: new TextEncoder().encode(s), format: "utf8" };
  }
  if (mode === "hex") {
    const clean = trimmed.replace(/^0x/i, "").replace(/[\s_:]/g, "");
    if (!clean) return failBytes("Hex string is empty", "Provide even-length hex digits.");
    try {
      return { ok: true, bytes: hexToBytes(clean), format: "hex" };
    } catch (e) {
      return failBytes(e.message, "Hex input must have an even number of 0-9/a-f characters.");
    }
  }
  if (mode === "base64" || mode === "b64") {
    try {
      return { ok: true, bytes: b64ToBytes(trimmed), format: "base64" };
    } catch (e) {
      return failBytes(e.message, "Provide valid Base64 or Base64url text.");
    }
  }
  if (mode === "dec" || mode === "int" || mode === "bigint") {
    const parsed = parseFlexibleBigInt(trimmed, "auto");
    if (!parsed.ok) return failBytes(parsed.message, parsed.hint);
    if (parsed.value < 0n) return failBytes("Negative integer cannot encode unsigned bytes", "Use non-negative integer.");
    if (parsed.value === 0n) return { ok: true, bytes: new Uint8Array([0]), format: parsed.format };
    let hex = parsed.value.toString(16);
    if (hex.length % 2) hex = "0" + hex;
    return { ok: true, bytes: hexToBytes(hex), format: parsed.format };
  }

  // ---- Auto mode ----
  const pyBytes = /^b(['"])([\s\S]*)\1$/.exec(trimmed);
  if (pyBytes) {
    return { ok: true, bytes: unescapeBytesLiteral(pyBytes[2]), format: "bytes-literal" };
  }

  if (/^0x/i.test(trimmed)) {
    const clean = trimmed.slice(2).replace(/[\s_]/g, "");
    if (!clean || !/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) {
      return failBytes("Invalid 0x hex byte string", "0x byte string must contain an even number of hex digits.");
    }
    return { ok: true, bytes: hexToBytes(clean), format: "hex" };
  }

  if (/^[0-9a-fA-F]{2}(?:[: ][0-9a-fA-F]{2})+$/.test(trimmed)) {
    return { ok: true, bytes: hexToBytes(trimmed.replace(/[:\s]/g, "")), format: "hex" };
  }

  const compact = trimmed.replace(/\s+/g, "");
  if (compact.length >= 16 && compact.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(compact) && /[a-fA-F]/.test(compact)) {
    return { ok: true, bytes: hexToBytes(compact), format: "hex" };
  }

  if (/^[A-Za-z0-9+/]+={1,2}$/.test(compact) && compact.length >= 4 && compact.length % 4 === 0) {
    try {
      return { ok: true, bytes: b64ToBytes(compact), format: "base64" };
    } catch {
      // Fall back to UTF-8
    }
  }

  return { ok: true, bytes: new TextEncoder().encode(s), format: "utf8" };
}

/**
 * Summarize byte length, bit length, and detected format for BigInt, Uint8Array, or string.
 */
export function formatBytesBitsMeta(raw, kind = "auto") {
  if (typeof raw === "bigint") {
    const abs = raw < 0n ? -raw : raw;
    const bits = abs === 0n ? 0 : abs.toString(2).length;
    return { bytes: bits === 0 ? 0 : Math.ceil(bits / 8), bits, format: "bigint" };
  }
  if (raw instanceof Uint8Array) {
    return { bytes: raw.length, bits: raw.length * 8, format: "bytes" };
  }
  const s = String(raw ?? "").trim();
  if (!s) return { bytes: 0, bits: 0, format: "empty" };
  const k = String(kind || "auto").toLowerCase();
  if (k === "bigint" || k === "int") {
    const r = parseFlexibleBigInt(s);
    return r.ok ? { bytes: r.bytes, bits: r.bits, format: r.format } : { bytes: 0, bits: 0, format: "invalid" };
  }
  if (k === "bytes") {
    const r = parseFlexibleBytes(s);
    return r.ok ? { bytes: r.bytes.length, bits: r.bytes.length * 8, format: r.format } : { bytes: 0, bits: 0, format: "invalid" };
  }
  const intAttempt = parseFlexibleBigInt(s);
  if (intAttempt.ok) return { bytes: intAttempt.bytes, bits: intAttempt.bits, format: intAttempt.format };
  const bytesAttempt = parseFlexibleBytes(s);
  return bytesAttempt.ok
    ? { bytes: bytesAttempt.bytes.length, bits: bytesAttempt.bytes.length * 8, format: bytesAttempt.format }
    : { bytes: 0, bits: 0, format: "invalid" };
}

// ============================================================
// Free-form CTF challenge dump + PEM/DER/JSON/Python parser
// ============================================================

const CANONICAL_ALIAS = {
  n: "n", modulus: "n", mod: "n",
  e: "e", exp: "e", pubexp: "e", publicexponent: "e", pub_exp: "e", public_exponent: "e",
  c: "c", cipher: "c", ciphertext: "c", enc: "c", ct: "ct",
  m: "m", plain: "m", plaintext: "m", msg: "m", message: "m", pt: "pt",
  p: "p", prime1: "p",
  q: "q", prime2: "q",
  r: "r",
  d: "d", priv: "d", privateexponent: "d", private_exponent: "d",
  dlow: "dLow", d_low: "dLow", dlsb: "dLow", d_lsb: "dLow",
  dhigh: "dHigh", d_high: "dHigh", dmsb: "dHigh", d_msb: "dHigh",
  knownbits: "knownBits", known_bits: "knownBits",
  s_fault: "sFault", sfault: "sFault", sig_fault: "sFault", s_bad: "sFault", fault_sig: "sFault",
  s_valid: "sValid", svalid: "sValid", sig_valid: "sValid", s_ok: "sValid", sig_ok: "sValid", s_good: "sValid",
  phi: "phi", phin: "phi", phi_n: "phi", totient: "phi",
  dp: "dp", dmp1: "dp",
  dq: "dq", dmq1: "dq",
  qinv: "qinv", iqmp: "qinv",
  hint: "hint",
  knownprefix: "knownPrefix", known_prefix: "knownPrefix", prefix: "knownPrefix",
  knownsuffix: "knownSuffix", known_suffix: "knownSuffix", suffix: "knownSuffix",
  unknownbytes: "unknownBytes", unknown_bytes: "unknownBytes",
  unknownbits: "unknownBits", unknown_bits: "unknownBits", kbits: "unknownBits", k_bits: "unknownBits", shift: "unknownBits",
  unknown_low_bits: "unknownBits", unknownlowbits: "unknownBits", low_bits: "unknownBits", lowbits: "unknownBits",
  unknown_high_bits: "unknownBits", unknownhighbits: "unknownBits", high_bits: "unknownBits", highbits: "unknownBits",
  phigh: "pHigh", p_high: "pHigh", pmsb: "pHigh", p_msb: "pHigh",
  plow: "pLow", p_low: "pLow", plsb: "pLow", p_lsb: "pLow",
  pbits: "pBits", p_bits: "pBits",
  padbits: "padBits", pad_bits: "padBits",
  deltashiftbits: "deltaShiftBits", delta_shift_bits: "deltaShiftBits", deltabits: "deltaShiftBits", delta_bits: "deltaShiftBits",
  deltabase: "deltaBase", delta_base: "deltaBase", d0: "deltaBase",
  counter: "counter", counters: "counter", offset: "counter", offsets: "counter",
  beta: "beta",
  a: "a", b: "b", diff: "diff", delta: "delta",
  k: "k", s: "s", z: "z",
  nonce: "nonce", iv: "iv", tag: "tag",
};

const TEXT_OR_BYTES_KEYS = new Set([
  "knownPrefix", "knownSuffix", "nonce", "iv", "tag", "ct", "pt",
]);

function normalizeVarName(rawName) {
  const clean = rawName.trim();
  const low = clean.toLowerCase();
  // Exact alias match first (so snake_case names like unknown_low_bits / d0 / p_high stay intact).
  if (CANONICAL_ALIAS[low]) {
    if (low === "counters" || low === "offsets") {
      return { canonical: "counter", isList: true, index: null, rawKey: clean };
    }
    return { canonical: CANONICAL_ALIAS[low], index: null, rawKey: clean };
  }
  // Double-indexed variables such as c1_1, c1_2, ct2_3, c_1_2 (group index + sub-index).
  const subIdxMatch = /^([A-Za-z]+?)_?(\d+)_(\d+)$/.exec(clean);
  if (subIdxMatch) {
    const baseRaw = subIdxMatch[1].toLowerCase();
    const mapped = CANONICAL_ALIAS[baseRaw];
    if (mapped === "c" || mapped === "ct" || mapped === "counter") {
      return {
        canonical: mapped === "ct" ? "c" : mapped,
        index: subIdxMatch[2],
        subIndex: Number(subIdxMatch[3]),
        rawKey: clean,
      };
    }
  }
  // Match indexed variables: n1, n_1, n[1], N1, c_2, counter1, etc.
  const idxMatch = /^([A-Za-z][A-Za-z0-9]*?)(?:_?(\d+)|\[(\d+)\])$/.exec(clean);
  if (idxMatch) {
    const baseRaw = idxMatch[1].toLowerCase();
    const index = idxMatch[2] ?? idxMatch[3];
    // Plural arrays (ns, cs, es) are list names, not indexed singletons.
    if (CANONICAL_ALIAS[baseRaw]) {
      return { canonical: CANONICAL_ALIAS[baseRaw], index, rawKey: clean };
    }
    return { canonical: baseRaw, index, rawKey: clean };
  }
  if (low === "ns" || low === "n_list") return { canonical: "n", isList: true, rawKey: clean };
  if (low === "cs" || low === "c_list") return { canonical: "c", isList: true, rawKey: clean };
  if (low === "es" || low === "e_list") return { canonical: "e", isList: true, rawKey: clean };
  if (low === "ps" || low === "factors" || low === "primes") return { canonical: "factors", isList: true, rawKey: clean };
  return { canonical: clean, index: null, rawKey: clean };
}

function unquoteScalar(rawVal) {
  const t = String(rawVal).trim();
  if (/^b(['"])[\s\S]*\1$/.test(t)) return { value: t, wasQuoted: true, isBytesLit: true };
  if ((t.startsWith('"""') && t.endsWith('"""') && t.length >= 6) ||
      (t.startsWith("'''") && t.endsWith("'''") && t.length >= 6)) {
    return { value: t.slice(3, -3), wasQuoted: true, isBytesLit: false };
  }
  if ((t.startsWith('"') && t.endsWith('"') && t.length >= 2) ||
      (t.startsWith("'") && t.endsWith("'") && t.length >= 2)) {
    return { value: t.slice(1, -1), wasQuoted: true, isBytesLit: false };
  }
  return { value: t, wasQuoted: false, isBytesLit: false };
}

function parseListItems(rawList) {
  const inner = rawList.trim().slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let cur = "";
  let quote = null;
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === "\\" && i + 1 < inner.length) { cur += inner[++i]; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      if (cur.trim()) items.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}

/**
 * Normalize JSON or Python-dict literal so unquoted huge integers and 0x hex
 * literals do not lose precision under JSON.parse.
 */
function parseJsonOrPyDictSafe(text) {
  const trimmed = text.trim();
  if (!trimmed || (trimmed[0] !== "{" && trimmed[0] !== "[")) return null;
  // Walk text outside string literals to quote huge integers, 0x-hex, single quotes, Python bools.
  let out = "";
  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (ch === '"' || ch === "'") {
      const q = ch;
      let s = '"';
      i++;
      while (i < trimmed.length) {
        const c = trimmed[i];
        if (c === "\\" && i + 1 < trimmed.length) {
          const nxt = trimmed[i + 1];
          if (nxt === "'") s += "'";
          else if (nxt === '"' && q === "'") s += '\\"';
          else s += c + nxt;
          i += 2;
          continue;
        }
        if (c === q) { i++; break; }
        if (c === '"' && q === "'") s += '\\"';
        else if (c === "\n") s += "\\n";
        else if (c === "\r") s += "\\r";
        else if (c === "\t") s += "\\t";
        else s += c;
        i++;
      }
      s += '"';
      out += s;
      continue;
    }
    // Python b"..." bytes literal
    if ((ch === "b" || ch === "B") && (trimmed[i + 1] === '"' || trimmed[i + 1] === "'")) {
      const q = trimmed[i + 1];
      let rawBody = "";
      i += 2;
      while (i < trimmed.length) {
        const c = trimmed[i];
        if (c === "\\" && i + 1 < trimmed.length) { rawBody += c + trimmed[i + 1]; i += 2; continue; }
        if (c === q) { i++; break; }
        rawBody += c;
        i++;
      }
      out += JSON.stringify("b" + q + rawBody + q);
      continue;
    }
    // Hex or large integer literal outside strings
    if (/[0-9]/.test(ch) || ((ch === "-" || ch === "+") && /[0-9]/.test(trimmed[i + 1] || ""))) {
      let j = i + (ch === "-" || ch === "+" ? 1 : 0);
      if (trimmed[j] === "0" && /[xXbBoO]/.test(trimmed[j + 1] || "")) {
        j += 2;
        while (j < trimmed.length && /[0-9a-fA-F_]/.test(trimmed[j])) j++;
        if (j < trimmed.length && (trimmed[j] === "L" || trimmed[j] === "l")) j++;
        out += JSON.stringify(trimmed.slice(i, j));
        i = j;
        continue;
      }
      while (j < trimmed.length && /[0-9_]/.test(trimmed[j])) j++;
      if (j < trimmed.length && (trimmed[j] === "L" || trimmed[j] === "l")) j++;
      const tok = trimmed.slice(i, j);
      const isDecimalFloat = trimmed[j] === "." || trimmed[j] === "e" || trimmed[j] === "E";
      if (!isDecimalFloat && (tok.length >= 15 || /[_Ll]/.test(tok))) {
        out += JSON.stringify(tok);
        i = j;
        continue;
      }
      if (ch === "+") { out += tok.slice(1); i = j; continue; }
      out += tok;
      i = j;
      continue;
    }
    if (trimmed.startsWith("True", i) && !/\w/.test(trimmed[i + 4] || "")) { out += "true"; i += 4; continue; }
    if (trimmed.startsWith("False", i) && !/\w/.test(trimmed[i + 5] || "")) { out += "false"; i += 5; continue; }
    if (trimmed.startsWith("None", i) && !/\w/.test(trimmed[i + 4] || "")) { out += "null"; i += 4; continue; }
    if (ch === "#") {
      while (i < trimmed.length && trimmed[i] !== "\n") i++;
      continue;
    }
    out += ch;
    i++;
  }
  // Remove trailing commas before } or ]
  out = out.replace(/,(\s*[}\]])/g, "$1");
  try {
    return JSON.parse(out);
  } catch {
    return null;
  }
}

function extractPemAndSsh(text, warnings) {
  const pemKeys = [];
  let remaining = text;
  const pemRe = /-----BEGIN ([A-Za-z0-9 ]+)-----([\s\S]*?)-----END ([A-Za-z0-9 ]+)-----/g;
  const spans = [];
  let match;
  while ((match = pemRe.exec(text)) !== null) {
    spans.push({ start: match.index, end: match.index + match[0].length, block: match[0], label: match[1], endLabel: match[3] });
  }

  for (const sp of spans) {
    if (sp.label !== sp.endLabel) {
      warnings.push(`PEM header/footer mismatch: BEGIN ${sp.label} / END ${sp.endLabel}`);
      continue;
    }
    if (sp.label === "EC PARAMETERS") continue;
    try {
      if (sp.label === "CERTIFICATE") {
        const { der } = loadCertDer(sp.block);
        const spkiHex = x509ParseRun(sp.block, { output: "publicKeyDerHex" });
        const keyInfo = parseKeyDer(hexToBytes(spkiHex));
        if (keyInfo.kty === "RSA") {
          pemKeys.push({
            kind: "x509-rsa",
            pemLabel: sp.label,
            derBytes: der.length,
            n: keyInfo.n,
            e: keyInfo.e,
            warnings: rsaKeyWarnings(keyInfo.n, keyInfo.e),
          });
        } else {
          pemKeys.push({
            kind: "x509-ec",
            pemLabel: sp.label,
            derBytes: der.length,
            curve: keyInfo.curve?.crv,
            x: keyInfo.x,
            y: keyInfo.y,
            warnings: [],
          });
        }
      } else {
        const { der, label } = parsePem(sp.block);
        const keyInfo = parseKeyDer(der);
        if (keyInfo.kty === "RSA") {
          pemKeys.push({
            kind: keyInfo.d != null ? "rsa-private" : "rsa-public",
            pemLabel: label,
            srcKind: keyInfo.srcKind,
            n: keyInfo.n,
            e: keyInfo.e,
            ...(keyInfo.d != null ? { d: keyInfo.d, p: keyInfo.p, q: keyInfo.q, dp: keyInfo.dp, dq: keyInfo.dq, qinv: keyInfo.qinv } : {}),
            warnings: rsaKeyWarnings(keyInfo.n, keyInfo.e),
          });
        } else {
          pemKeys.push({
            kind: keyInfo.d != null ? "ec-private" : "ec-public",
            pemLabel: label,
            srcKind: keyInfo.srcKind,
            curve: keyInfo.curve?.crv,
            ...(keyInfo.d != null ? { d: keyInfo.d } : {}),
            x: keyInfo.x,
            y: keyInfo.y,
            warnings: [],
          });
        }
      }
    } catch (e) {
      warnings.push(`PEM (${sp.label}) parse failed: ${e.message}`);
    }
  }

  // Strip parsed PEM spans from remaining text so base64 lines are not treated as variables.
  if (spans.length) {
    let cursor = 0;
    let buf = "";
    for (const sp of spans) {
      buf += text.slice(cursor, sp.start) + "\n";
      cursor = sp.end;
    }
    buf += text.slice(cursor);
    remaining = buf;
  }

  // Also check SSH public keys line by line.
  const keptLines = [];
  for (const line of remaining.split(/\r?\n/)) {
    const t = line.trim();
    if (/^(?:ssh-rsa|ssh-ed25519|ecdsa-sha2-nistp\d+)\s+[A-Za-z0-9+/=]{16,}/.test(t)) {
      try {
        const parsed = parseSshInput(t);
        const info = parsed.info || parseSshBlob(parsed.blob);
        if (info.kind === "RSA") {
          pemKeys.push({
            kind: "ssh-rsa",
            pemLabel: "SSH PUBLIC KEY",
            n: info.n,
            e: info.e,
            warnings: rsaKeyWarnings(info.n, info.e),
          });
          continue;
        }
      } catch (e) {
        warnings.push(`SSH key parse failed: ${e.message}`);
      }
    }
    keptLines.push(line);
  }
  return { pemKeys, remaining: keptLines.join("\n") };
}

function tryParseRawDerOrJwk(trimmed, warnings) {
  const pemKeys = [];
  if (!trimmed) return { handled: false, pemKeys };

  // Raw DER hex (SEQUENCE 0x30 ...)
  const compactHex = trimmed.replace(/[\s:]/g, "");
  if (/^30(?:8[1234]|[0-7][0-9a-fA-F])[0-9a-fA-F]{12,}$/.test(compactHex) && compactHex.length % 2 === 0) {
    try {
      const der = hexToBytes(compactHex);
      derDecode(der);
      try {
        const spkiHex = x509ParseRun(compactHex, { output: "publicKeyDerHex" });
        const keyInfo = parseKeyDer(hexToBytes(spkiHex));
        if (keyInfo.kty === "RSA") {
          pemKeys.push({ kind: "x509-rsa", pemLabel: "DER CERTIFICATE", n: keyInfo.n, e: keyInfo.e, warnings: rsaKeyWarnings(keyInfo.n, keyInfo.e) });
          return { handled: true, pemKeys };
        }
      } catch {
        // Not an X.509 cert; try PKCS#1 / PKCS#8 / SPKI / SEC1 key DER
      }
      const keyInfo = parseKeyDer(der);
      if (keyInfo.kty === "RSA") {
        pemKeys.push({
          kind: keyInfo.d != null ? "rsa-private" : "rsa-public",
          pemLabel: `DER ${keyInfo.srcLabel}`,
          n: keyInfo.n,
          e: keyInfo.e,
          ...(keyInfo.d != null ? { d: keyInfo.d, p: keyInfo.p, q: keyInfo.q, dp: keyInfo.dp, dq: keyInfo.dq, qinv: keyInfo.qinv } : {}),
          warnings: rsaKeyWarnings(keyInfo.n, keyInfo.e),
        });
        return { handled: true, pemKeys };
      }
      if (keyInfo.kty === "EC") {
        pemKeys.push({
          kind: keyInfo.d != null ? "ec-private" : "ec-public",
          pemLabel: `DER ${keyInfo.srcLabel}`,
          curve: keyInfo.curve?.crv,
          ...(keyInfo.d != null ? { d: keyInfo.d } : {}),
          x: keyInfo.x,
          y: keyInfo.y,
          warnings: [],
        });
        return { handled: true, pemKeys };
      }
    } catch (e) {
      warnings.push(`DER hex parse skipped: ${e.message}`);
    }
  }

  // JWK JSON
  if (/^\s*\{[\s\S]*"kty"\s*:/.test(trimmed)) {
    try {
      const keyInfo = parseKeyText(trimmed);
      if (keyInfo.kty === "RSA") {
        pemKeys.push({
          kind: keyInfo.d != null ? "rsa-private" : "rsa-public",
          pemLabel: "JWK",
          n: keyInfo.n,
          e: keyInfo.e,
          ...(keyInfo.d != null ? { d: keyInfo.d, p: keyInfo.p, q: keyInfo.q, dp: keyInfo.dp, dq: keyInfo.dq, qinv: keyInfo.qinv } : {}),
          warnings: rsaKeyWarnings(keyInfo.n, keyInfo.e),
        });
        return { handled: true, pemKeys };
      }
    } catch (e) {
      warnings.push(`JWK parse failed: ${e.message}`);
    }
  }

  return { handled: false, pemKeys };
}

export function preprocessMultilineAssignText(text) {
  return splitTopStatements(text).join("\n");
}

function splitTopStatements(text) {
  // Strip markdown triple-backtick code fences (e.g. ```python / ```) and backslash line continuations
  const cleaned = String(text || "")
    .replace(/^\s*```[^\r\n]*$/gm, "")
    .replace(/\\\r?\n/g, " ");

  const rawStatements = [];
  let cur = "";
  let quote = null;
  let triple = false;
  let depth = 0;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (quote) {
      if (triple) {
        if (cleaned.slice(i, i + 3) === quote.repeat(3)) {
          cur += quote.repeat(3);
          i += 2;
          quote = null;
          triple = false;
          continue;
        }
        cur += ch;
        continue;
      }
      cur += ch;
      if (ch === "\\" && i + 1 < cleaned.length) { cur += cleaned[++i]; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if ((ch === '"' || ch === "'") && cleaned.slice(i, i + 3) === ch.repeat(3)) {
      quote = ch;
      triple = true;
      cur += ch.repeat(3);
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === "#" || (ch === "/" && cleaned[i + 1] === "/")) {
      // Do not strip ordinal labels like "电报 #1（原件）：c1 = 86400..." or "Msg #2: c2 = ..."
      if (ch === "#" && /^#\d+/.test(cleaned.slice(i))) {
        const nl = cleaned.indexOf("\n", i);
        const lineRest = nl < 0 ? cleaned.slice(i) : cleaned.slice(i, nl);
        if (/[:：]\s*[A-Za-z_][A-Za-z0-9_]*\s*=\s*(?:0[xXbBoO][0-9a-fA-F_]+|\d{2,})/.test(lineRest)) {
          cur += ch;
          continue;
        }
      }
      while (i < cleaned.length && cleaned[i] !== "\n") i++;
      if (depth === 0 && cur.trim()) { rawStatements.push(cur.trim()); cur = ""; }
      continue;
    }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);

    if (depth === 0 && (ch === "\n" || ch === ";")) {
      if (cur.trim()) rawStatements.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) rawStatements.push(cur.trim());

  // Join multi-line value continuations:
  //   1. Previous line ends with '=', ':', or an arithmetic operator (e.g. "c =\n4842...")
  //   2. Previous line is a key=val assignment and next line is a wrapped numeric/hex chunk
  const merged = [];
  for (const st of rawStatements) {
    if (!merged.length) { merged.push(st); continue; }
    const prev = merged[merged.length - 1];
    const isNewAssign = /^[A-Za-z_][A-Za-z0-9_[\]]*\s*(?:=(?!=)|:)/.test(st);
    if (!isNewAssign && /(?:[=:,+\-*/%]|<<|>>)\s*$/.test(prev)) {
      merged[merged.length - 1] = `${prev} ${st}`;
      continue;
    }
    const prevAssign = /^([A-Za-z_][A-Za-z0-9_[\]]*)\s*(?:=|:(?!=))\s*([\s\S]*)$/.exec(prev);
    if (prevAssign && !isNewAssign) {
      const rhs = prevAssign[2].trim();
      if (/^[0-9_]+$/.test(st) && /^[+-]?[0-9_]+$/.test(rhs)) {
        merged[merged.length - 1] = `${prev}${st}`;
        continue;
      }
      if (/^[0-9a-fA-F_]+$/.test(st) && /^(?:0[xX])?[0-9a-fA-F_]+$/.test(rhs) && (rhs.startsWith("0x") || rhs.startsWith("0X") || rhs.length >= 16)) {
        merged[merged.length - 1] = `${prev}${st}`;
        continue;
      }
    }
    merged.push(st);
  }
  return merged;
}

function splitInlineAssignments(stmt) {
  // Split "p=61, q=53, e=17" or "n=55 e=3 c=8" while preserving "n = 1,234,567" and tuple "r1, s1, z1 = 1, 2, 3"
  const eqIdx = stmt.indexOf("=");
  if (eqIdx < 0) return [stmt];
  const lhs = stmt.slice(0, eqIdx).trim();
  // Tuple assignment on LHS (contains comma) -> keep single statement
  if (lhs.includes(",") || lhs.startsWith("(")) return [stmt];

  // Space-separated inline key=literal pairs without parens/quotes: "n=55 e=3 c=8"
  if (!/[()"'[\]{},]/.test(stmt)) {
    const inlineMatches = stmt.match(/(?:^|\s)[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)\s*(?:0[xXbBoO][0-9a-fA-F_]+|[+-]?\d[0-9_]*)/g);
    if (inlineMatches && inlineMatches.length >= 2) {
      return stmt.split(/\s+(?=[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)\s*(?:0[xXbBoO][0-9a-fA-F_]+|[+-]?\d[0-9_]*))/).map((x) => x.trim()).filter(Boolean);
    }
  }

  const pieces = [];
  let start = 0;
  let quote = null;
  let depth = 0;
  for (let i = 0; i < stmt.length; i++) {
    const ch = stmt[i];
    if (quote) {
      if (ch === "\\" && i + 1 < stmt.length) { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      const rest = stmt.slice(i + 1);
      if (/^\s*[A-Za-z_][A-Za-z0-9_[\]]*\s*=(?!=)/.test(rest)) {
        pieces.push(stmt.slice(start, i).trim());
        start = i + 1;
      }
    }
  }
  pieces.push(stmt.slice(start).trim());
  return pieces.filter(Boolean);
}

/**
 * Parse free-form CTF challenge dumps, Python assignments/dicts/lists, JSON,
 * key:value lines, and PEM/DER X.509 certificates or RSA/EC keys.
 */
export function parseCryptoParams(rawText) {
  const warnings = [];
  const errors = [];

  let textInput = "";
  if (rawText instanceof Uint8Array || ArrayBuffer.isView(rawText)) {
    const u8 = rawText instanceof Uint8Array ? rawText : new Uint8Array(rawText.buffer, rawText.byteOffset, rawText.byteLength);
    if (!u8.length) {
      return { ok: false, vars: {}, rawVars: {}, groups: [], pemKeys: [], warnings, errors: ["Input byte buffer is empty"] };
    }
    if (u8[0] === 0x30) {
      const derRes = tryParseRawDerOrJwk(bytesToHex(u8), warnings);
      if (derRes.handled) {
        const groups = derRes.pemKeys.filter((k) => k.n != null).map((k, idx) => ({
          index: idx, source: `der:${idx}`, n: k.n, e: k.e,
          ...(k.d != null ? { d: k.d, p: k.p, q: k.q, dp: k.dp, dq: k.dq, qinv: k.qinv } : {}),
        }));
        const vars = groups[0] ? { ...groups[0] } : {};
        return { ok: true, vars, rawVars: {}, groups, pemKeys: derRes.pemKeys, warnings, errors };
      }
    }
    const decoded = decodeUtf8Lossless(u8);
    if (!decoded.ok) {
      return { ok: false, vars: {}, rawVars: {}, groups: [], pemKeys: [], warnings, errors: ["Binary input is neither valid ASN.1 DER nor UTF-8 text"] };
    }
    textInput = decoded.text;
  } else {
    textInput = String(rawText ?? "");
  }

  if (!textInput.trim()) {
    return { ok: false, vars: {}, rawVars: {}, groups: [], pemKeys: [], warnings, errors: ["Input is empty"] };
  }

  const vars = {};
  const rawVars = {};
  const symEnv = {};
  const deferredAssignments = [];
  const numberedGroups = new Map();
  const subCipherGroups = new Map();
  const blockGroups = [];
  let currentBlock = {};
  const listFields = {};

  function recordSymEnv(rawName, canonical, index, val) {
    if (typeof val !== "bigint") return;
    if (rawName) {
      symEnv[rawName] = val;
      symEnv[rawName.toLowerCase()] = val;
    }
    if (index !== null && index !== undefined) {
      symEnv[`${canonical}${index}`] = val;
    } else {
      symEnv[canonical] = val;
    }
  }

  function getNumberedGroup(idx) {
    const key = String(idx);
    if (!numberedGroups.has(key)) numberedGroups.set(key, { source: `numbered:${key}` });
    return numberedGroups.get(key);
  }

  function flushBlockIfNeeded(incomingCanonical) {
    if (Object.keys(currentBlock).length === 0) return;
    if ((incomingCanonical === "n" && currentBlock.n !== undefined) ||
        (incomingCanonical === "c" && currentBlock.c !== undefined)) {
      blockGroups.push({ ...currentBlock, source: `block:${blockGroups.length}` });
      currentBlock = {};
    }
  }

  function assignParsedField(rawName, rawValue, allowDefer = true) {
    const norm = normalizeVarName(rawName);
    const { canonical, index, subIndex, isList } = norm;
    const rawStr = typeof rawValue === "string" ? rawValue : JSON.stringify(rawValue);

    // Handle list assignment: ns = [...], cs = [...], es = [...], factors = [...], counter1 = [...]
    if (isList || (typeof rawValue === "string" && rawValue.trim().startsWith("[") && rawValue.trim().endsWith("]")) || Array.isArray(rawValue)) {
      const items = Array.isArray(rawValue) ? rawValue : parseListItems(rawValue);
      const parsedItems = [];
      for (const item of items) {
        const uq = typeof item === "string" ? unquoteScalar(item).value : item;
        const bi = parseFlexibleBigInt(uq);
        if (bi.ok) parsedItems.push(bi.value);
        else warnings.push(`List item in ${rawName} could not parse as integer: ${String(item).slice(0, 32)}`);
      }
      if (parsedItems.length > 0) {
        if (index !== null && index !== undefined) {
          const grp = getNumberedGroup(index);
          grp[`${canonical}List`] = parsedItems;
          vars[`${canonical}${index}`] = parsedItems;
        } else {
          listFields[canonical] = parsedItems;
          vars[`${canonical}List`] = parsedItems;
        }
        rawVars[rawName] = rawStr;
        return true;
      }
    }

    const unquoted = typeof rawValue === "string" ? unquoteScalar(rawValue) : { value: rawValue, wasQuoted: false, isBytesLit: false };
    let valToStore = null;

    if (unquoted.isBytesLit) {
      const b = parseFlexibleBytes(unquoted.value);
      valToStore = b.ok ? b.bytes : unquoted.value;
    } else if (canonical === "beta") {
      const f = Number(unquoted.value);
      if (Number.isFinite(f) && f > 0 && f <= 1) valToStore = f;
      else warnings.push(`Invalid beta value: ${unquoted.value}`);
    } else if (canonical === "unknownBytes" || canonical === "unknownBits" || canonical === "pBits" || canonical === "padBits" || canonical === "deltaShiftBits") {
      const bi = parseFlexibleBigInt(unquoted.value);
      if (bi.ok && bi.value >= 0n && bi.value <= 100000n) valToStore = Number(bi.value);
      else warnings.push(`Invalid bit/byte count for ${rawName}: ${unquoted.value}`);
    } else if (TEXT_OR_BYTES_KEYS.has(canonical)) {
      // Preserve knownPrefix/knownSuffix/iv/nonce/tag/ct/pt cleanly; also parse ct/pt bigint if pure integer
      if ((canonical === "ct" || canonical === "pt") && !unquoted.wasQuoted) {
        const bi = parseFlexibleBigInt(unquoted.value);
        valToStore = bi.ok ? bi.value : unquoted.value;
      } else if (canonical === "knownPrefix" || canonical === "knownSuffix") {
        valToStore = String(unquoted.value);
      } else {
        const bi = parseFlexibleBigInt(unquoted.value);
        valToStore = bi.ok ? bi.value : String(unquoted.value);
      }
    } else {
      // Numeric/BigInt cryptographic parameter (supports symbolic expressions like p*q, (p-1)*(q-1), pow(e,-1,phi))
      const bi = parseFlexibleBigInt(unquoted.value, "auto", symEnv);
      if (bi.ok) {
        valToStore = bi.value;
      } else if (canonical === "hint") {
        // Hint may be textual description
        valToStore = String(unquoted.value);
      } else if (allowDefer && typeof unquoted.value === "string" && /[A-Za-z_]/.test(unquoted.value)) {
        deferredAssignments.push({ rawName, rawValue });
        return false;
      } else {
        warnings.push(`Could not parse ${rawName} as BigInt: ${bi.message}`);
        return false;
      }
    }

    const isSymbolicOrCall = typeof rawValue === "string"
      && !/^(?:0[xXbBoO])?[0-9a-fA-F_:\s]{2,}$/.test(rawValue.trim())
      && /[A-Za-z_*+\-/()<>%]/.test(rawValue);
    rawVars[rawName] = typeof valToStore === "bigint" && isSymbolicOrCall
      ? valToStore.toString()
      : rawStr;
    recordSymEnv(rawName, canonical, index, valToStore);

    if (subIndex !== undefined && index !== null && index !== undefined) {
      const key = String(index);
      getNumberedGroup(key);
      if (!subCipherGroups.has(key)) subCipherGroups.set(key, []);
      subCipherGroups.get(key).push({ canonical, subIndex, value: valToStore });
      vars[rawName] = valToStore;
      return true;
    }

    if (index !== null && index !== undefined) {
      const grp = getNumberedGroup(index);
      grp[canonical] = valToStore;
      // Also preserve exact raw numbered key in top-level vars (e.g. vars.c1, vars.n1, vars.r1)
      vars[`${canonical}${index}`] = valToStore;
      if (canonical === "ct" && typeof valToStore === "bigint" && grp.c === undefined) grp.c = valToStore;
      return true;
    }

    if (canonical === "n" || canonical === "e" || canonical === "c" || canonical === "p" || canonical === "q" ||
        canonical === "d" || canonical === "phi" || canonical === "dp" || canonical === "dq" || canonical === "qinv" ||
        canonical === "m" || canonical === "ct") {
      flushBlockIfNeeded(canonical);
      currentBlock[canonical] = valToStore;
      if (canonical === "ct" && typeof valToStore === "bigint" && currentBlock.c === undefined) {
        currentBlock.c = valToStore;
      }
    }

    if (vars[canonical] === undefined) vars[canonical] = valToStore;
    if (canonical === "ct" && typeof valToStore === "bigint" && vars.c === undefined) vars.c = valToStore;
    if ((canonical === "diff" || canonical === "delta") && vars.b === undefined && typeof valToStore === "bigint") {
      vars.b = valToStore;
    }
    return true;
  }

  // Step 1: Extract PEM and SSH public/private keys
  const { pemKeys, remaining } = extractPemAndSsh(textInput, warnings);

  // Step 2: Try raw DER hex or JWK JSON on remaining text
  const rawDerOrJwk = tryParseRawDerOrJwk(remaining.trim(), warnings);
  for (const pk of rawDerOrJwk.pemKeys) pemKeys.push(pk);

  let parsedAnything = pemKeys.length > 0;

  if (!rawDerOrJwk.handled) {
    const remTrim = remaining.trim();
    // Step 3: Try top-level JSON / Python dict / JSON array
    const obj = remTrim.startsWith("{") || remTrim.startsWith("[") ? parseJsonOrPyDictSafe(remTrim) : null;
    if (obj && typeof obj === "object") {
      if (Array.isArray(obj)) {
        for (let idx = 0; idx < obj.length; idx++) {
          const item = obj[idx];
          if (item && typeof item === "object" && !Array.isArray(item)) {
            const grp = getNumberedGroup(idx);
            grp.source = `json:${idx}`;
            for (const [k, v] of Object.entries(item)) {
              const norm = normalizeVarName(k);
              if (v === null || v === undefined) continue;
              if (TEXT_OR_BYTES_KEYS.has(norm.canonical) && typeof v === "string") {
                grp[norm.canonical] = v;
                if (vars[norm.canonical] === undefined) vars[norm.canonical] = v;
              } else {
                const bi = parseFlexibleBigInt(v);
                if (bi.ok) {
                  grp[norm.canonical] = bi.value;
                  if (vars[norm.canonical] === undefined) vars[norm.canonical] = bi.value;
                }
              }
            }
            parsedAnything = true;
          }
        }
      } else {
        if (Array.isArray(obj.groups)) {
          for (let idx = 0; idx < obj.groups.length; idx++) {
            const item = obj.groups[idx];
            if (item && typeof item === "object") {
              const grp = getNumberedGroup(idx);
              grp.source = `json:${idx}`;
              for (const [k, v] of Object.entries(item)) {
                const norm = normalizeVarName(k);
                const bi = parseFlexibleBigInt(v);
                if (bi.ok) grp[norm.canonical] = bi.value;
                else if (v != null) grp[norm.canonical] = v;
              }
              parsedAnything = true;
            }
          }
        }
        for (const [k, v] of Object.entries(obj)) {
          if (k === "groups" || v === null || v === undefined) continue;
          if (assignParsedField(k, v)) parsedAnything = true;
        }
      }
    } else if (remTrim) {
      // Step 4: Statement-by-statement parsing of Python assignments / key:value / tuple unpacking
      const stmts = splitTopStatements(remaining);
      for (const rawStmt of stmts) {
        for (const stmt of splitInlineAssignments(rawStmt)) {
          // Skip obvious boilerplate print/assert lines
          if (/^(?:from\s+\S+\s+import|import\s+|def\s+|class\s+|assert\s+)/.test(stmt)) continue;
          // 4a. Tuple assignment: r1, s1, z1 = 11, 22, 33  or  (p, q) = (61, 53)
          // Also allow prose prefixes with colon before variable name: "电报 #1：c1 = 12345" or "Msg 1: c1 = 12345"
          const eqMatch = /^([^=]+?)\s*=(?!=)\s*([\s\S]+)$/.exec(stmt);
          if (eqMatch) {
            let lhs = eqMatch[1].trim();
            let rhs = eqMatch[2].trim();
            if (lhs.startsWith("(") && lhs.endsWith(")")) lhs = lhs.slice(1, -1).trim();
            if (!/^[A-Za-z_][A-Za-z0-9_[\],\s]*$/.test(lhs)) {
              const colonVar = /[:：]\s*([A-Za-z_][A-Za-z0-9_[\]]*)$/.exec(lhs);
              if (colonVar) lhs = colonVar[1].trim();
            }
            if (lhs.includes(",")) {
              const names = lhs.split(",").map((x) => x.trim()).filter(Boolean);
              if (rhs.startsWith("(") && rhs.endsWith(")")) rhs = rhs.slice(1, -1).trim();
              const vals = parseListItems(`[${rhs}]`);
              if (names.length === vals.length && names.every((n) => /^[A-Za-z_][A-Za-z0-9_[\]]*$/.test(n))) {
                for (let idx = 0; idx < names.length; idx++) {
                  if (assignParsedField(names[idx], vals[idx])) parsedAnything = true;
                }
                continue;
              }
            }
            if (/^[A-Za-z_][A-Za-z0-9_[\]]*$/.test(lhs)) {
              if (assignParsedField(lhs, rhs)) parsedAnything = true;
              continue;
            }
          }
          // 4b. key: value line (e.g. "n: 12345" or "Modulus: 0x...")
          const kvMatch = /^([A-Za-z_][A-Za-z0-9_]{0,31})\s*:\s*([\s\S]+)$/.exec(stmt);
          if (kvMatch) {
            const keyCandidate = kvMatch[1].trim();
            const valCandidate = kvMatch[2].trim();
            // Avoid mistaking colon-hex ("aa:bb:cc") for key:value
            if (!/^[0-9a-fA-F]{2}$/.test(keyCandidate) || !/^[0-9a-fA-F]{2}(?::[0-9a-fA-F]{2})*$/.test(valCandidate)) {
              if (assignParsedField(keyCandidate, valCandidate)) parsedAnything = true;
              continue;
            }
          }
        }
      }
    }
  }

  // Multi-pass resolution for symbolic assignments defined before their dependencies (e.g. "n = p*q" before "p = ...")
  let pending = deferredAssignments;
  for (let pass = 0; pass < 6 && pending.length > 0; pass++) {
    const nextPending = [];
    let progressed = false;
    for (const item of pending) {
      if (assignParsedField(item.rawName, item.rawValue, false)) {
        parsedAnything = true;
        progressed = true;
      } else {
        nextPending.push(item);
      }
    }
    pending = nextPending;
    if (!progressed) break;
  }
  // If any remained unresolved across passes, keep warning from final pass only (strip duplicates from earlier passes).
  if (pending.length) {
    for (const item of pending) {
      const bi = parseFlexibleBigInt(typeof item.rawValue === "string" ? unquoteScalar(item.rawValue).value : item.rawValue, "auto", symEnv);
      if (!bi.ok) {
        const msg = `Could not parse ${item.rawName} as BigInt: ${bi.message}`;
        if (!warnings.includes(msg)) warnings.push(msg);
      }
    }
  }

  // Flush final unnumbered block
  if (Object.keys(currentBlock).length > 0) {
    blockGroups.push({ ...currentBlock, source: `block:${blockGroups.length}` });
  }

  // Promote small integer k <= 512 to unknownBits when co-occurring with partial prime bits.
  if (vars.unknownBits === undefined && typeof vars.k === "bigint" && vars.k > 0n && vars.k <= 512n &&
      (vars.pHigh !== undefined || vars.pLow !== undefined)) {
    vars.unknownBits = Number(vars.k);
  }

  // Extract Short-Pad / structured-message bit-layout hints from pasted challenge prose or formulas,
  // e.g. "M = (batch << 384) | (m << 64) | r" + "64 bit 随机" + "流水号加 1".
  if (typeof textInput === "string" && textInput.length > 0) {
    if (vars.deltaShiftBits === undefined || vars.padBits === undefined) {
      const bitLayoutMatch = /\(\s*[A-Za-z_]\w*\s*<<\s*(\d{2,4})\s*\)\s*[|+]\s*\(\s*[A-Za-z_]\w*\s*<<\s*(\d{1,3})\s*\)\s*[|+]\s*[A-Za-z_]\w*/.exec(textInput);
      if (bitLayoutMatch) {
        const hiShift = Number(bitLayoutMatch[1]);
        const loShift = Number(bitLayoutMatch[2]);
        if (vars.deltaShiftBits === undefined && hiShift >= 64 && hiShift <= 4096) vars.deltaShiftBits = hiShift;
        if (vars.padBits === undefined && loShift >= 8 && loShift <= 256) vars.padBits = loShift;
      }
    }
    if (vars.padBits === undefined) {
      const padProse = /(\d{1,3})\s*(?:bit|bits|位)[^\n]{0,18}(?:随机|噪声|填充|邮票|pad|nonce|salt|rand)|(?:随机|噪声|填充|邮票|pad|nonce|salt|rand)[^\n]{0,18}(\d{1,3})\s*(?:bit|bits|位)/i.exec(textInput);
      const pv = padProse ? Number(padProse[1] || padProse[2]) : NaN;
      if (Number.isFinite(pv) && pv >= 8 && pv <= 256) vars.padBits = pv;
    }
  }

  // Assemble unified groups[]
  const groups = [];

  // List-style groups (ns / cs / es / counter)
  const listLen = Math.max(
    listFields.n?.length || 0,
    listFields.c?.length || 0,
    listFields.e?.length || 0
  );
  if (listLen > 0) {
    const counters = Array.isArray(listFields.counter) ? listFields.counter : null;
    const bStep = counters && counters.length >= 2 ? counters[1] - counters[0] : undefined;
    if (bStep !== undefined) {
      if (vars.a === undefined) vars.a = 1n;
      if (vars.b === undefined) vars.b = bStep;
    }
    for (let i = 0; i < listLen; i++) {
      const cnt = counters && counters[i] !== undefined ? counters[i] : undefined;
      const bLocal = counters && i > 0 && counters[i] !== undefined && counters[i - 1] !== undefined
        ? counters[i] - counters[i - 1]
        : bStep;
      groups.push({
        index: groups.length,
        source: `list:${i}`,
        ...(listFields.n?.[i] !== undefined ? { n: listFields.n[i] } : vars.n !== undefined ? { n: vars.n, inheritedN: true } : {}),
        ...(listFields.e?.[i] !== undefined ? { e: listFields.e[i] } : vars.e !== undefined ? { e: vars.e, inheritedE: true } : {}),
        ...(listFields.c?.[i] !== undefined ? { c: listFields.c[i] } : {}),
        ...(cnt !== undefined ? { counter: cnt } : {}),
        ...(bLocal !== undefined ? { a: 1n, b: bLocal } : {}),
      });
    }
  }

  // Numbered groups (n1/e1/c1, n2/e2/c2, or double-indexed n1 + counter1 + c1_1/c1_2/c1_3)
  const numberedEntries = [...numberedGroups.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  // Check whether numbered p1, p2 are multi-prime factors of a single n instead of separate groups.
  const hasGroupKeys = numberedEntries.some(([idxKey, g]) =>
    g.n !== undefined || g.c !== undefined || g.e !== undefined || g.r !== undefined ||
    g.s !== undefined || g.z !== undefined || Array.isArray(g.cList) || subCipherGroups.has(idxKey)
  );
  const onlyFactorsNumbered = !hasGroupKeys && numberedEntries.length >= 2 && numberedEntries.every(([, g]) => g.p !== undefined && Object.keys(g).length === 2);
  if (onlyFactorsNumbered && vars.n !== undefined) {
    vars.factors = numberedEntries.map(([, g]) => g.p);
  } else if (numberedEntries.length > 0) {
    const sharedCounters = Array.isArray(listFields.counter) && listFields.counter.length >= 2 ? listFields.counter : null;
    for (let entryPos = 0; entryPos < numberedEntries.length; entryPos++) {
      const [idxKey, g] = numberedEntries[entryPos];
      const baseN = g.n !== undefined ? g.n : (vars.n !== undefined && blockGroups.length <= 1 ? vars.n : undefined);
      const inheritedN = g.n === undefined && baseN !== undefined;
      const baseE = g.e !== undefined ? g.e : (vars.e !== undefined && blockGroups.length <= 1 ? vars.e : undefined);
      const inheritedE = g.e === undefined && baseE !== undefined;

      const subEntries = subCipherGroups.get(idxKey) || [];
      const subCs = subEntries.filter((it) => it.canonical === "c").sort((a, b) => a.subIndex - b.subIndex);
      const subCountersFromItems = subEntries.filter((it) => it.canonical === "counter").sort((a, b) => a.subIndex - b.subIndex).map((it) => it.value);
      const cSeries = subCs.length > 0
        ? subCs.map((it) => ({ c: it.value, subIndex: it.subIndex }))
        : Array.isArray(g.cList)
          ? g.cList.map((val, i) => ({ c: val, subIndex: i + 1 }))
          : null;

      if (cSeries && cSeries.length > 0) {
        const counters = Array.isArray(g.counterList)
          ? g.counterList
          : subCountersFromItems.length > 0
            ? subCountersFromItems
            : (numberedEntries.length === 1 && sharedCounters ? sharedCounters : null);
        const bStep = counters && counters.length >= 2 ? counters[1] - counters[0] : undefined;
        if (bStep !== undefined) {
          if (vars.a === undefined) vars.a = 1n;
          if (vars.b === undefined) vars.b = bStep;
        }
        for (let k = 0; k < cSeries.length; k++) {
          const cnt = counters && counters[k] !== undefined ? counters[k] : undefined;
          const bLocal = counters && k > 0 && counters[k] !== undefined && counters[k - 1] !== undefined
            ? counters[k] - counters[k - 1]
            : bStep;
          groups.push({
            index: groups.length,
            source: `numbered:${idxKey}_${cSeries[k].subIndex}`,
            seriesKey: idxKey,
            ...(baseN !== undefined ? { n: baseN, ...(inheritedN ? { inheritedN: true } : {}) } : {}),
            ...(baseE !== undefined ? { e: baseE, ...(inheritedE ? { inheritedE: true } : {}) } : {}),
            c: cSeries[k].c,
            ...(cnt !== undefined ? { counter: cnt } : {}),
            ...(bLocal !== undefined ? { a: 1n, b: bLocal } : {}),
            ...(g.p !== undefined ? { p: g.p } : vars.p !== undefined && blockGroups.length <= 1 ? { p: vars.p } : {}),
            ...(g.q !== undefined ? { q: g.q } : vars.q !== undefined && blockGroups.length <= 1 ? { q: vars.q } : {}),
            ...(g.d !== undefined ? { d: g.d } : vars.d !== undefined && blockGroups.length <= 1 ? { d: vars.d } : {}),
            ...(g.phi !== undefined ? { phi: g.phi } : vars.phi !== undefined && blockGroups.length <= 1 ? { phi: vars.phi } : {}),
          });
        }
        continue;
      }

      const grp = {
        index: groups.length,
        ...g,
      };
      if (grp.n === undefined && vars.n !== undefined && blockGroups.length <= 1) {
        grp.n = vars.n;
        grp.inheritedN = true;
      }
      if (grp.e === undefined && vars.e !== undefined && blockGroups.length <= 1) {
        grp.e = vars.e;
        grp.inheritedE = true;
      }
      if (grp.p === undefined && vars.p !== undefined && blockGroups.length <= 1) grp.p = vars.p;
      if (grp.q === undefined && vars.q !== undefined && blockGroups.length <= 1) grp.q = vars.q;
      if (grp.d === undefined && vars.d !== undefined && blockGroups.length <= 1) grp.d = vars.d;
      if (grp.phi === undefined && vars.phi !== undefined && blockGroups.length <= 1) grp.phi = vars.phi;
      // Attach top-level counter[] to numbered c1, c2, c3 when sharing a modulus
      if (sharedCounters && grp.c !== undefined && grp.counter === undefined && sharedCounters[entryPos] !== undefined) {
        grp.counter = sharedCounters[entryPos];
        const bStep = sharedCounters[1] - sharedCounters[0];
        const bLocal = entryPos > 0 && sharedCounters[entryPos - 1] !== undefined
          ? sharedCounters[entryPos] - sharedCounters[entryPos - 1]
          : bStep;
        if (grp.a === undefined) grp.a = 1n;
        if (grp.b === undefined) grp.b = bLocal;
        if (vars.a === undefined) vars.a = 1n;
        if (vars.b === undefined) vars.b = bStep;
      }
      groups.push(grp);
    }
  }

  // Unnumbered block groups (if not already covered by list/numbered groups)
  if (blockGroups.length > 0 && groups.length === 0) {
    for (const bg of blockGroups) {
      const grp = { index: groups.length, ...bg };
      // If multi-block shares single e defined in first block or top-level
      if (grp.e === undefined && vars.e !== undefined) {
        grp.e = vars.e;
        grp.inheritedE = true;
      }
      groups.push(grp);
    }
  } else if (blockGroups.length > 1) {
    for (const bg of blockGroups) {
      if (bg.n !== undefined || bg.c !== undefined) {
        groups.push({ index: groups.length, ...bg });
      }
    }
  }

  // Integrate RSA keys from PEM/DER/JWK/SSH
  const rsaPems = pemKeys.filter((k) => k.n !== undefined);
  if (rsaPems.length > 0) {
    for (let i = 0; i < rsaPems.length; i++) {
      const pk = rsaPems[i];
      const targetNoN = groups.find((g) => g.n === undefined && (g.c !== undefined || g.dp !== undefined || g.p !== undefined));
      if (targetNoN && rsaPems.length === 1) {
        targetNoN.n = pk.n;
        if (targetNoN.e === undefined && pk.e !== undefined) targetNoN.e = pk.e;
        if (targetNoN.d === undefined && pk.d !== undefined) targetNoN.d = pk.d;
        if (targetNoN.p === undefined && pk.p !== undefined) targetNoN.p = pk.p;
        if (targetNoN.q === undefined && pk.q !== undefined) targetNoN.q = pk.q;
        if (targetNoN.dp === undefined && pk.dp !== undefined) targetNoN.dp = pk.dp;
        if (targetNoN.dq === undefined && pk.dq !== undefined) targetNoN.dq = pk.dq;
        if (targetNoN.qinv === undefined && pk.qinv !== undefined) targetNoN.qinv = pk.qinv;
        targetNoN.pemSource = pk.pemLabel;
      } else {
        const already = groups.find((g) => g.n === pk.n && g.e === pk.e);
        if (already) {
          if (already.d === undefined && pk.d !== undefined) already.d = pk.d;
          if (already.p === undefined && pk.p !== undefined) already.p = pk.p;
          if (already.q === undefined && pk.q !== undefined) already.q = pk.q;
          if (already.dp === undefined && pk.dp !== undefined) already.dp = pk.dp;
          if (already.dq === undefined && pk.dq !== undefined) already.dq = pk.dq;
          already.pemSource = pk.pemLabel;
        } else {
          groups.push({
            index: groups.length,
            source: `pem:${i}`,
            pemSource: pk.pemLabel,
            n: pk.n,
            e: pk.e,
            ...(pk.d !== undefined ? { d: pk.d, p: pk.p, q: pk.q, dp: pk.dp, dq: pk.dq, qinv: pk.qinv } : {}),
          });
        }
      }
      if (vars.n === undefined) vars.n = pk.n;
      if (vars.e === undefined && pk.e !== undefined) vars.e = pk.e;
      if (vars.d === undefined && pk.d !== undefined) vars.d = pk.d;
      if (vars.p === undefined && pk.p !== undefined) vars.p = pk.p;
      if (vars.q === undefined && pk.q !== undefined) vars.q = pk.q;
      if (vars.dp === undefined && pk.dp !== undefined) vars.dp = pk.dp;
      if (vars.dq === undefined && pk.dq !== undefined) vars.dq = pk.dq;
    }
  }

  // If still no groups but we have non-empty vars (e.g., hint/knownPrefix/r/s/z), emit group 0 if RSA-related
  if (groups.length === 0 && Object.keys(vars).length > 0) {
    groups.push({ index: 0, source: "global", ...vars });
  }

  // Auto-derive missing n = p * q (or product of factors) when prime factors are known
  for (const g of groups) {
    if (g.n === undefined && typeof g.p === "bigint" && typeof g.q === "bigint" && g.p > 1n && g.q > 1n) {
      let prod = g.p * g.q;
      if (typeof g.r === "bigint" && g.r > 1n) prod *= g.r;
      g.n = prod;
      g.derivedN = true;
      if (vars.n === undefined) vars.n = prod;
    } else if (g.n === undefined && Array.isArray(g.factors) && g.factors.length >= 2 && g.factors.every((f) => typeof f === "bigint" && f > 1n)) {
      g.n = g.factors.reduce((a, b) => a * b, 1n);
      g.derivedN = true;
      if (vars.n === undefined) vars.n = g.n;
    }
  }

  if (!parsedAnything && pemKeys.length === 0 && groups.length === 0) {
    errors.push("No recognizable RSA/EC/CTF parameters, JSON, or PEM/DER certificates were found in the input.");
  }

  return {
    ok: errors.length === 0 && (parsedAnything || pemKeys.length > 0),
    vars,
    rawVars,
    groups,
    pemKeys,
    warnings,
    errors,
  };
}

export default {
  parseFlexibleBigInt,
  parseFlexibleBytes,
  formatBytesBitsMeta,
  preprocessMultilineAssignText,
  parseCryptoParams,
};
