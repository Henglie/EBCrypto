/*
 * elgamal.js — ElGamal 公钥加密（P1，cat:'modern'）。
 *
 * 算法照 Menezes Handbook of Applied Cryptography §8.4（Algorithm 8.81/8.82）实现：
 * 密钥生成：选大素数 p + 原根 g，私钥 x ∈ [1,p-2]，公钥 y = g^x mod p
 * 加密（m < p）：
 * 选随机 k ∈ [1,p-2]
 * c1 = g^k mod p
 * c2 = m · y^k mod p
 * 密文 = (c1, c2)
 * 解密：
 * s = c1^x mod p（共享密钥）
 * s⁻¹ = s^(p-2) mod p（Fermat 小定理，p 素数时 s·s^(p-2) ≡ 1 mod p）
 * m = c2 · s⁻¹ mod p
 *
 * 红线：
 * - 算法照 HAC §8.4 实现，不编造。
 * - 随机 k 用 crypto.getRandomValues，不用 Math.random。
 * - 明文 m 必须 < p（与 RSA 同约束，CTF 场景短消息转 BigInt < p）。
 * - 零外发：纯本地计算。
 * - core 层零 UI 依赖（仅 registry）。
 *
 * 契约：register({id, cat:"modern", name, desc, params, encode, decode})。
 * 密文格式：c1,c2（十进制逗号分隔，或 hex:c1hex,c2hex）。
 * 复用 modern.js 的 bytesToBigInt/bigIntToBytes + decodeInput/encodeOutput。
 */
import { register } from "./registry.js";
import { bytesToBigInt, bigIntToBytes } from "./modern.js";
import { randomBytes as randBytes } from "./randSource.js"; // 统一随机源（默认档 system 逐字节零回归）

// ============================================================
// 编码工具（与 cryptoGap.js 范式一致，modern.js 未导出 decodeInput/encodeOutput 故自备）
// ============================================================
const te = (s) => new TextEncoder().encode(s);
const td = (b) => new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(b));

/** 规范化 hex：允许空白、冒号分隔与 0x 前缀；非法字符/奇数长度抛错，绝不静默删除。 */
function cleanHex(s, label = "hex") {
  const raw = String(s == null ? "" : s).trim();
  const clean = raw.replace(/\s+/g, "").replace(/:/g, "").replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error(`${label} 含非法字符（仅允许 0-9a-fA-F、空白、冒号、0x 前缀）`);
  }
  if (clean.length % 2) throw new Error(`${label} 长度必须为偶数（当前 ${clean.length} 个 hex 字符）`);
  return clean;
}
function hexToBytes(s) {
  const clean = cleanHex(s);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}
function bytesToHex(b) {
  let s = "";
  for (const x of b) s += x.toString(16).padStart(2, "0");
  return s;
}
function b64ToBytes(s) {
  const bin = atob(s.replace(/\s/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(b) {
  let bin = "";
  for (const x of b) bin += String.fromCharCode(x);
  return btoa(bin);
}
function decodeInput(text, enc) {
  switch (enc) {
    case "hex": return hexToBytes(text);
    case "base64": return b64ToBytes(text);
    case "utf8":
    default: return te(text);
  }
}
function encodeOutputText(bytes, enc) {
  switch (enc) {
    case "hex": return bytesToHex(bytes);
    case "base64": return bytesToB64(bytes);
    case "utf8":
    default: return td(bytes);
 
 }
}
/** 统一输出契约：text 保持旧值（配方/产物/文案不变），bytes 供全局输出视图渲染 hex/base64。 */
function encodeOutput(bytes, enc) {
  const t = encodeOutputText(bytes, enc);
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // 原分支可能已返回产物对象（含 text/files）：合并而非嵌套
  if (t && typeof t === "object") return { ...t, bytes: t.bytes || b };
  return { text: t, bytes: b };
}


/** 取 acceptsBytes 真字节通道（params.rawBytes）；无则 null，并归一化为 Uint8Array。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}
/** 旧载体（dataEnc）未删前的兼容桥：text 视图同构字节让位给旧载体；其余 rawBytes 优先。 */
function rawBytesOrNull(p, text) {
  const b = rawBytesOf(p);
  if (!b) return null;
  const t = te(String(text == null ? "" : text));
  if (b.length === t.length) {
    let same = true;
    for (let i = 0; i < b.length; i++) if (b[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return b;
}

// ============================================================
// 模幂 (base^exp) mod m — BigInt 快速幂
// ============================================================
function modPow(base, exp, m) {
  if (m === 1n) return 0n;
  let result = 1n;
  base = base % m;
  if (base < 0n) base += m;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % m;
    exp >>= 1n;
    base = (base * base) % m;
  }
  return result;
}

// ============================================================
// ElGamal 加密
// ============================================================

/**
 * 生成随机 k ∈ [1, p-2]
 * k 不需要与 p-1 互质（ElGamal 安全性要求 k 对每条消息唯一即可）
 */
function randomK(p) {
  const pMinus2 = p - 2n;
 // 生成 [0, p-3] 范围随机数再 +1 → [1, p-2]
  const bits = pMinus2.toString(2).length;
  const bytes = Math.ceil(bits / 8);
  const buf = new Uint8Array(bytes);
  let k;
  do {
    buf.set(randBytes(buf.length));
    k = 0n;
    for (const b of buf) k = (k << 8n) | BigInt(b);
    k = (k % (pMinus2)) + 1n; // [1, p-2]
  } while (k < 1n);
  return k;
}

/**
 * 文本 → BigInt（复用 rsa 范式）
 * dec: 直接十进制, hex: hex→BigInt, base64: base64→bytes→BigInt, utf8: UTF-8→bytes→BigInt
 */
function textToBigInt(text, enc) {
  if (enc === "dec") return BigInt(text.trim());
  if (enc === "hex") {
    const hex = cleanHex(text, "明文 hex");
    return hex ? BigInt("0x" + hex) : 0n;
  }
 // base64 / utf8 → bytes → BigInt
  const bytes = decodeInput(text, enc);
  return bytesToBigInt(new Uint8Array(bytes));
}

/**
 * BigInt → 文本
 */
function bigIntToText(n, enc) {
  if (enc === "dec") return n.toString(10);
  if (enc === "hex") return n.toString(16);
 // base64 / utf8 → bytes → text
  const bytes = bigIntToBytes(n);
  return encodeOutput(bytes, enc);
}

/**
 * ElGamal 加密
 * @param {bigint} m 明文（m < p）
 * @param {bigint} p 素数
 * @param {bigint} g 原根
 * @param {bigint} y 公钥 y=g^x mod p
 * @returns {{c1: bigint, c2: bigint}} 密文对
 */
function elgamalEncrypt(m, p, g, y) {
  if (p <= 3n) throw new Error(`素数 p 过小（当前 p=${p}）`);
  if (!(y > 1n && y < p)) throw new Error(`公钥 y 不合法：需满足 1 < y < p（当前 y=${y}，p=${p}）`);
  if (m < 0n || m >= p) throw new Error(`明文 m 必须 < p（m 位数 ${m.toString(2).length} ≥ p 位数 ${p.toString(2).length}）`);
  const k = randomK(p);
  const c1 = modPow(g, k, p);
  const yk = modPow(y, k, p);
  const c2 = (m * yk) % p;
  return { c1, c2 };
}

/**
 * ElGamal 解密
 * @param {bigint} c1
 * @param {bigint} c2
 * @param {bigint} p 素数
 * @param {bigint} x 私钥
 * @returns {bigint} 明文 m
 */
function elgamalDecrypt(c1, c2, p, x) {
  if (p <= 3n) throw new Error(`素数 p 过小（当前 p=${p}）`);
  if (!(c1 > 0n && c1 < p)) throw new Error(`密文 c1 不合法：需满足 0 < c1 < p（当前 c1=${c1}，p=${p}）`);
  if (!(c2 >= 0n && c2 < p)) throw new Error(`密文 c2 不合法：需满足 0 ≤ c2 < p（当前 c2=${c2}，p=${p}）`);
 // s = c1^x mod p
  const s = modPow(c1, x, p);
 // s⁻¹ = s^(p-2) mod p（Fermat 小定理，p 素数）
  const sInv = modPow(s, p - 2n, p);
 // m = c2 · s⁻¹ mod p
  return (c2 * sInv) % p;
}

// ============================================================
// 密文格式：c1,c2（十进制逗号分隔）
// ============================================================
function parseCipher(text) {
  const s = text.trim().replace(/[\s\n\r]/g, "");
  const parts = s.split(",");
  if (parts.length !== 2) throw new Error('密文格式：c1,c2（逗号分隔）');
  try {
    return { c1: BigInt(parts[0].trim()), c2: BigInt(parts[1].trim()) };
  } catch {
    throw new Error("密文 c1/c2 不是合法十进制整数");
  }
}

function formatCipher(c1, c2) {
  return `${c1.toString(10)},${c2.toString(10)}`;
}

// ============================================================
// op 注册
// ============================================================
const ELGAMAL_DATA_ENC = [
  { value: "dec", label: "十进制" },
  { value: "hex", label: "Hex" },
  { value: "base64", label: "Base64" },
  { value: "utf8", label: "UTF-8" },
];

register({
  id: "elgamal", metadataVersion: 1, actionKind: "cipher", actionVerbs: {"encode":"encrypt","decode":"decrypt"}, tags: ["domain:cryptography","purpose:confidentiality","data:bytes"], family: "elgamal", familyLabel: "encdec", cat: "asym", name: "ElGamal",
  ioPresentation: {"version":1,"input":{"encode":{"owner":"operation","defaultView":"text","parameter":"dataEnc"}},"output":{"decode":{"owner":"operation","defaultView":"text","parameter":"outEnc"}}},
  desc: "ElGamal 公钥加密：密文 (c1,c2)，c1=g^k c2=m·y^k，解密 m=c2·(c1^x)⁻¹。密文格式 c1,c2（逗号分隔）",
  params: [
    { key: "p", label: "素数 p", type: "text", default: "", placeholder: "十进制大素数" },
    { key: "g", label: "原根 g", type: "text", default: "", placeholder: "十进制" },
    { key: "y", label: "公钥 y", type: "text", default: "", placeholder: "y=g^x mod p（加密用）" },
    { sensitive: true, key: "x", label: "私钥 x", type: "text", default: "", placeholder: "x ∈ [1,p-2]（解密用）" },
    { key: "dataEnc", label: "明文编码", type: "select", default: "dec", options: ELGAMAL_DATA_ENC },
    { key: "outEnc", label: "解密输出", type: "select", default: "dec", options: ELGAMAL_DATA_ENC },
  ],
  acceptsBytes: true,
  encode: (text, p) => {
    const pp = (p.p || "").trim();
    const gg = (p.g || "").trim();
    const yy = (p.y || "").trim();
    if (!pp || !gg || !yy) throw new Error("加密需填 p, g, y");
    const rb = rawBytesOrNull(p, text);
    const m = rb ? bytesToBigInt(rb) : textToBigInt(text, p.dataEnc || "dec");
    const { c1, c2 } = elgamalEncrypt(m, BigInt(pp), BigInt(gg), BigInt(yy));
    return formatCipher(c1, c2);
  },
  decode: (text, p) => {
    const pp = (p.p || "").trim();
    const xx = (p.x || "").trim();
    if (!pp || !xx) throw new Error("解密需填 p, x");
    const rb = rawBytesOrNull(p, text);
    const { c1, c2 } = parseCipher(rb ? td(rb) : text);
    const m = elgamalDecrypt(c1, c2, BigInt(pp), BigInt(xx));
    return bigIntToText(m, p.outEnc || "dec");
  },
});

export { modPow, elgamalEncrypt, elgamalDecrypt, randomK };
