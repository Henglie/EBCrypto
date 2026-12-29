/*
 * kdf.js — 密钥派生函数组。
 *
 * 覆盖：PBKDF2（RFC 2898 / 8018）/ HKDF（RFC 5869）。
 * 均走 WebCrypto subtle.deriveBits（globalThis.crypto.subtle，浏览器/Node 一致）
 * 与 hash.js / hashExt.js 完全解耦，独立实现。
 *
 * 契约：单向 run(text, params) → hex 串（哈希/派生类不需双向）。
 * PBKDF2：input 文本 = 口令（UTF-8），salt/iterations/keyLen/hash 为参数。
 * HKDF： input 文本 = IKM 输入密钥材料，salt/info/keyLen/hash 为参数。
 *
 * 权威向量：
 * PBKDF2 RFC 6070（HMAC-SHA1）。
 * HKDF RFC 5869 附录 A（SHA-256）。
 */
import { register } from "./registry.js";
import { aesDecrypt } from "./modern.js";

const te = (s) => new TextEncoder().encode(s);
const td = (bytes) => new TextDecoder("utf-8", { fatal: false }).decode(bytes);
const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

const ALLOWED_FORMATS = new Set(["utf8", "hex", "base64"]);
const HASH_LENGTHS = Object.freeze({
  "SHA-1": 20,
  "SHA-256": 32,
  "SHA-384": 48,
  "SHA-512": 64,
});
const PBKDF2_MAX_ITERATIONS = 5_000_000;
const PBKDF2_MAX_KEYLEN = 1_048_576;
const PBE_MAX_TOTAL_ITERATIONS = 20_000_000;
const PBE_MAX_WORDS = 100_000;
const STRICT_INT_RE = /^-?(?:0|[1-9]\d*)$/;

function hasOwn(obj, key) {
  return obj != null && Object.prototype.hasOwnProperty.call(obj, key);
}

function resolveFormat(p, key, defVal) {
  if (!hasOwn(p, key) || p[key] === undefined) return defVal;
  const val = p[key];
  if (typeof val !== "string" || !ALLOWED_FORMATS.has(val)) {
    throw new Error(`未知编码格式 ${key}=${JSON.stringify(val)}（仅支持 utf8 / hex / base64）`);
  }
  return val;
}

function resolveHash(p) {
  if (!hasOwn(p, "hash") || p.hash === undefined) return "SHA-256";
  const val = p.hash;
  if (typeof val !== "string" || !Object.prototype.hasOwnProperty.call(HASH_LENGTHS, val)) {
    throw new Error(`不支持的哈希算法: ${JSON.stringify(val)}（仅支持 SHA-1 / SHA-256 / SHA-384 / SHA-512）`);
  }
  return val;
}

function resolveStrictInt(p, key, defVal, min, max, label) {
  if (!hasOwn(p, key) || p[key] === undefined) return defVal;
  const raw = p[key];
  let n;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw)) {
      throw new Error(`${label} 须为整数（实为 ${JSON.stringify(raw)}）`);
    }
    if (!Number.isSafeInteger(raw)) {
      throw new Error(`${label} 超出安全整数范围（实为 ${raw}）`);
    }
    n = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed || !STRICT_INT_RE.test(trimmed)) {
      throw new Error(`${label} 须为整数（实为 ${JSON.stringify(raw)}）`);
    }
    n = Number(trimmed);
    if (!Number.isSafeInteger(n)) {
      throw new Error(`${label} 超出安全整数范围（实为 ${JSON.stringify(raw)}）`);
    }
  } else {
    throw new Error(`${label} 须为整数（实为 ${JSON.stringify(raw)}）`);
  }
  if (n < min || n > max) {
    throw new Error(`${label} 超出合法范围 [${min}, ${max}]（实为 ${n}）`);
  }
  return n;
}

// 按格式把字符串解析为字节（utf8 / hex / base64），供 salt / info / IKM 用。
function parseBytes(str, fmt = "utf8") {
  const format = fmt === undefined ? "utf8" : fmt;
  if (typeof format !== "string" || !ALLOWED_FORMATS.has(format)) {
    throw new Error(`未知编码格式: ${JSON.stringify(format)}（仅支持 utf8 / hex / base64）`);
  }
  const text = str == null ? "" : String(str);
  if (format === "hex") {
    const s = text.replace(/\s+/g, "");
    if (s.length % 2 !== 0 || /[^0-9a-fA-F]/.test(s)) {
      throw new Error("十六进制格式非法：须为偶数个 hex 字符（可含空白分隔）");
    }
    const out = new Uint8Array(s.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  if (format === "base64") {
    const s = text.replace(/\s+/g, "");
    if (!s) return new Uint8Array(0);
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || (s.length % 4) === 1 || (s.includes("=") && (s.length % 4) !== 0)) {
      throw new Error("Base64 格式非法");
    }
    const padded = s.length % 4 === 0 ? s : s + "=".repeat(4 - (s.length % 4));
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return te(text); // utf8
}

function ensureSubtle() {
  if (!globalThis.crypto?.subtle) throw new Error("当前环境不支持 WebCrypto");
}

// ============ PBKDF2（RFC 2898 / RFC 8018，WebCrypto 原生） ============
async function pbkdf2(password, p) {
  ensureSubtle();
  const saltFmt = resolveFormat(p, "saltFormat", "utf8");
  const salt = parseBytes(hasOwn(p, "salt") && p.salt !== undefined ? p.salt : "", saltFmt);
  const iterations = resolveStrictInt(p, "iterations", 1000, 1, PBKDF2_MAX_ITERATIONS, "PBKDF2 iterations");
  const dkLen = resolveStrictInt(p, "keyLen", 32, 1, PBKDF2_MAX_KEYLEN, "PBKDF2 keyLen");
  const hash = resolveHash(p);
  const keyMaterial = await crypto.subtle.importKey(
    "raw", te(password == null ? "" : String(password)), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash }, keyMaterial, dkLen * 8
  );
  return toHex(new Uint8Array(bits));
}

// ============ HKDF（RFC 5869，extract+expand，WebCrypto 原生） ============
async function hkdf(ikmStr, p) {
  ensureSubtle();
  const ikmFmt = resolveFormat(p, "ikmFormat", "hex");
  const saltFmt = resolveFormat(p, "saltFormat", "hex");
  const infoFmt = resolveFormat(p, "infoFormat", "hex");
  const hash = resolveHash(p);
  const maxKeyLen = 255 * HASH_LENGTHS[hash];
  const dkLen = resolveStrictInt(p, "keyLen", 32, 0, maxKeyLen, "HKDF keyLen");
  const ikm = parseBytes(ikmStr == null ? "" : ikmStr, ikmFmt);
  const salt = parseBytes(hasOwn(p, "salt") && p.salt !== undefined ? p.salt : "", saltFmt);
  const info = parseBytes(hasOwn(p, "info") && p.info !== undefined ? p.info : "", infoFmt);
  if (dkLen === 0) return ""; // RFC 5869 §2.3: L = 0 合法返回 0 字节空串
  const keyMaterial = await crypto.subtle.importKey(
    "raw", ikm, "HKDF", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", salt, info, hash }, keyMaterial, dkLen * 8
  );
  return toHex(new Uint8Array(bits));
}

// ============ 参数声明公用片段 ============
const HASH_OPTIONS = [
  { value: "SHA-1", label: "SHA-1" },
  { value: "SHA-256", label: "SHA-256" },
  { value: "SHA-384", label: "SHA-384" },
  { value: "SHA-512", label: "SHA-512" },
];
const FORMAT_OPTIONS = [
  { value: "utf8", label: "UTF-8 文本" },
  { value: "hex", label: "十六进制" },
  { value: "base64", label: "Base64" },
];

// ============ 注册 ============
register({
  id: "pbkdf2", cat: "hash", name: "PBKDF2",
  metadataVersion: 1, actionKind: 'derive', actionVerbs: { run: 'derive' },
  tags: ['domain:cryptography', 'purpose:key-derivation'],
  desc: "PBKDF2 密钥派生（RFC 2898/8018，input=口令，输出 hex；CTF 高频）",
  params: [
    { key: "salt", label: "盐值 salt", type: "text", default: "", placeholder: "盐值" },
    { key: "saltFormat", label: "盐值格式", type: "select", default: "utf8", options: FORMAT_OPTIONS },
    { key: "iterations", label: "迭代次数", type: "number", default: 1000, placeholder: "迭代次数" },
    { key: "keyLen", label: "密钥长度(字节)", type: "number", default: 32, placeholder: "输出字节数" },
    { key: "hash", label: "哈希算法", type: "select", default: "SHA-256", options: HASH_OPTIONS },
  ],
  run: (t, p) => pbkdf2(t, p || {}),
});

register({
  id: "hkdf",
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: {"run":"derive"},
  tags: ["domain:cryptography","purpose:key-derivation"], cat: "hash", name: "HKDF",
  desc: "HKDF 密钥派生（RFC 5869，input=IKM 输入密钥材料，输出 hex）",
  params: [
    { key: "ikmFormat", label: "IKM 格式", type: "select", default: "hex", options: FORMAT_OPTIONS },
    { key: "salt", label: "盐值 salt", type: "text", default: "", placeholder: "盐值（可空）" },
    { key: "saltFormat", label: "盐值格式", type: "select", default: "hex", options: FORMAT_OPTIONS },
    { key: "info", label: "info 上下文", type: "text", default: "", placeholder: "info（可空）" },
    { key: "infoFormat", label: "info 格式", type: "select", default: "hex", options: FORMAT_OPTIONS },
    { key: "keyLen", label: "密钥长度(字节)", type: "number", default: 32, placeholder: "输出字节数" },
    { key: "hash", label: "哈希算法", type: "select", default: "SHA-256", options: HASH_OPTIONS },
  ],
  run: (t, p) => hkdf(t, p || {}),
});

// ============ PBE-AES 口令字典爆破 ============
// input = 密文（hex 或 base64），口令字典逐行 → PBKDF2 派生 key → AES 解密 → crib/可打印率判定。
// 覆盖 openssl enc -aes-256-cbc -pbkdf2 及一般 PBKDF2+AES 场景。
// 参数：salt/saltFormat、iterations、hash、keyBits(128/192/256)、mode(CBC/ECB)、
//      ivHex（CBC 用，默认全0）、cipherFormat(hex/base64)、crib、wordlist（多行口令，input 为空时用内置小字典）。
function _hexToBytes(s) {
  return parseBytes(s == null ? "" : String(s), "hex");
}
function _b64ToBytes(s) {
  return parseBytes(s == null ? "" : String(s), "base64");
}
function _printableRatio(str) {
  if (!str.length) return 0;
  let ok = 0;
  for (const ch of str) {
    const c = ch.codePointAt(0);
    if (c === 9 || c === 10 || c === 13 || (c >= 32 && c < 127) || c > 0x2e80) ok++;
  }
  return ok / str.length;
}
// 内置小字典（CTF 高频弱口令），input 密文外若未提供 wordlist 用它兜底。
const PBE_DEFAULT_WORDS = [
  "password", "123456", "admin", "root", "flag", "ctf", "secret", "key",
  "letmein", "qwerty", "123456789", "12345678", "111111", "000000", "toor",
  "pass", "test", "hello", "welcome", "master", "dragon", "monkey", "abc123",
];
/** 取 acceptsBytes 真字节通道（params.rawBytes）；无则 null，并归一化为 Uint8Array。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}
async function pbeAesBrute(cipherInput, p) {
  ensureSubtle();
  const saltFmt = resolveFormat(p, "saltFormat", "utf8");
  const salt = parseBytes(hasOwn(p, "salt") && p.salt !== undefined ? p.salt : "", saltFmt);
  const iterations = resolveStrictInt(p, "iterations", 1000, 1, PBKDF2_MAX_ITERATIONS, "PBE-AES iterations");
  const hash = resolveHash(p);
  const keyBitsRaw = hasOwn(p, "keyBits") && p.keyBits !== undefined ? p.keyBits : 256;
  const keyBits = resolveStrictInt({ keyBits: keyBitsRaw }, "keyBits", 256, 128, 256, "PBE-AES keyBits");
  if (keyBits !== 128 && keyBits !== 192 && keyBits !== 256) {
    throw new Error(`不支持的 AES 密钥位数: ${keyBits}（仅支持 128 / 192 / 256）`);
  }
  const modeRaw = hasOwn(p, "mode") && p.mode !== undefined ? p.mode : "CBC";
  if (typeof modeRaw !== "string") throw new Error(`不支持的 AES 模式: ${JSON.stringify(modeRaw)}`);
  const mode = modeRaw.toUpperCase();
  if (mode !== "CBC" && mode !== "ECB") {
    throw new Error(`不支持的 AES 模式: ${JSON.stringify(modeRaw)}（仅支持 CBC / ECB）`);
  }
  const cipherFormat = hasOwn(p, "cipherFormat") && p.cipherFormat !== undefined ? p.cipherFormat : "hex";
  if (cipherFormat !== "hex" && cipherFormat !== "base64") {
    throw new Error(`不支持的密文格式: ${JSON.stringify(cipherFormat)}（仅支持 hex / base64）`);
  }
  const crib = (p && p.crib) || "";
  // hex/base64 视图或拖入文件已给出真字节 → 无条件优先，跳过 cipherFormat 文本解析。
  const cipherBytes = rawBytesOf(p) || (cipherFormat === "base64" ? _b64ToBytes(cipherInput) : _hexToBytes(cipherInput));
  if (!cipherBytes.length) return "密文为空或格式错误（应为 hex 或 base64）。";
  let iv = null;
  if (mode !== "ECB") {
    const ivRaw = hasOwn(p, "ivHex") && p.ivHex !== undefined ? String(p.ivHex) : "";
    if (ivRaw.trim() !== "") {
      iv = _hexToBytes(ivRaw);
      if (iv.length !== 16) {
        throw new Error(`CBC 模式 IV 须恰好为 16 字节（32 位 hex），实为 ${iv.length} 字节`);
      }
    } else {
      iv = new Uint8Array(16);
    }
  }
  // 口令来源：wordlist 参数（多行）优先，否则内置字典
  const rawList = (p && p.wordlist) ? String(p.wordlist).split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : PBE_DEFAULT_WORDS;
  if (rawList.length > PBE_MAX_WORDS) {
    throw new Error(`PBE-AES 字典条目数 ${rawList.length} 超过安全上限 ${PBE_MAX_WORDS}`);
  }
  const totalIterations = rawList.length * iterations;
  if (!Number.isSafeInteger(totalIterations) || totalIterations > PBE_MAX_TOTAL_ITERATIONS) {
    throw new Error(`PBE-AES 总迭代工作量 ${rawList.length} × ${iterations} 超过安全预算上限 ${PBE_MAX_TOTAL_ITERATIONS}，已拒绝`);
  }
  const dkLen = keyBits / 8;
  let cribRe = null;
  if (crib) { try { cribRe = new RegExp(crib); } catch { cribRe = null; } }
  const hits = [];
  let tried = 0;
  for (const pw of rawList) {
    tried++;
    let plainText;
    try {
      const km = await crypto.subtle.importKey("raw", te(pw), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash }, km, dkLen * 8);
      const key = new Uint8Array(bits);
      const plain = aesDecrypt(cipherBytes, key, { mode, iv, pad: true });
      plainText = td(plain);
    } catch { continue; } // PKCS7 校验失败等 = 口令错，正常
    const hit = cribRe ? cribRe.test(plainText) : (crib ? plainText.includes(crib) : false);
    const ratio = _printableRatio(plainText);
    if (hit || ratio >= 0.9) {
      hits.push({ pw, plainText, hit, ratio });
      if (hit) break; // crib 命中即停
    }
  }
  if (!hits.length) return `已试 ${tried} 个口令，未找到能解出（crib 命中或高可打印率）的口令。\n可在参数里提供更大的口令字典（wordlist，多行）。`;
  hits.sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0) || b.ratio - a.ratio);
  const lines = [`已试 ${tried} 个口令，命中 ${hits.length} 个候选：\n`];
  for (const h of hits.slice(0, 10)) {
    lines.push(`口令="${h.pw}"${h.hit ? "（crib 命中）" : `（可打印率 ${(h.ratio * 100).toFixed(0)}%）`}`);
    lines.push(`  → ${h.plainText.slice(0, 200)}`);
  }
  return lines.join("\n");
}
register({
  cryptoTags: ["scope:education"],
  id: "pbeAesBrute",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"attack"},
  tags: ["domain:cryptography","purpose:cryptanalysis"], cat: "crypto", name: "PBE-AES 口令爆破（小字典演示）",
  desc: "PBKDF2+AES 弱口令小字典演示：input=密文(hex/base64)，逐口令 PBKDF2 派生 key 解 AES，crib 命中或高可打印率即报，覆盖 openssl enc -pbkdf2 密文。本工具不做大规模爆破——正式爆破请把密文喂给 John the Ripper / hashcat 的 PBKDF2 格式（https://www.openwall.com/john、https://hashcat.net）",
  params: [
    { key: "cipherFormat", label: "密文格式", type: "select", default: "hex", options: [
      { value: "hex", label: "十六进制" }, { value: "base64", label: "Base64" },
    ] },
    { key: "wordlist", label: "口令字典（每行一个，空=内置弱口令表）", type: "text", default: "", placeholder: "password\\n123456\\nadmin..." },
    { key: "salt", label: "盐值 salt", type: "text", default: "", placeholder: "盐值" },
    { key: "saltFormat", label: "盐值格式", type: "select", default: "utf8", options: FORMAT_OPTIONS },
    { key: "iterations", label: "迭代次数", type: "number", default: 1000 },
    { key: "hash", label: "哈希算法", type: "select", default: "SHA-256", options: HASH_OPTIONS },
    { key: "keyBits", label: "AES 密钥位数", type: "select", default: 256, options: [
      { value: 128, label: "128" }, { value: 192, label: "192" }, { value: 256, label: "256" },
    ] },
    { key: "mode", label: "AES 模式", type: "select", default: "CBC", options: [
      { value: "CBC", label: "CBC" }, { value: "ECB", label: "ECB" },
    ] },
    { key: "ivHex", label: "IV (hex, CBC 用，空=全0)", type: "text", default: "", placeholder: "全0 IV" },
    { key: "crib", label: "已知明文特征 (crib, 正则/子串)", type: "text", default: "", placeholder: "如 flag\\{" },
  ],
  run: (t, p) => pbeAesBrute(t, p || {}),
  acceptsBytes: true,
});

export { pbkdf2, hkdf, parseBytes, pbeAesBrute };
