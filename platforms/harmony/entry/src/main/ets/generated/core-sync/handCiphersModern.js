/*
 * handCiphersModern.js — 现代手工 / 纸笔密码包（cat: 'classic'）。
 *
 * 收录 5 种权威可复现的现代手工/纸笔密码算法：
 *  1. lc4         — LC4 / ElsieFour（Alan Kaminsky, 2017, IACR ePrint 2017/339）：
 *                   36 字符 6×6 牌面状态 + marker 追踪 + 可选 Nonce 与 # 签名 AEAD 认证。
 *  2. gromark     — Gromark 密码（Hall 1969, ACA Classic）：
 *                   5 位数字引导序列 mod 10 链式相加（lagged Fibonacci）+ K2M 列换位混合字母表。
 *  3. mirdek      — Mirdek 扑克牌流密码（Paul Crowley, 1999）：
 *                   52 张牌分左右两半（26+26），计数切牌 + 交替发牌寻字 + 换堆混合，带 25 字母 IV。
 *  4. diana       — DIANA 互逆三字母 OTP 手工密码（越战时期美军特种部队）：
 *                   经典互逆三字母表 C = (25 - P - K) mod 26（P + K + C ≡ 25 mod 26），加解密完全同构。
 *  5. ciphersaber — CipherSaber-1 / CipherSaber-2（Arnold Reinhold, 1998/2000）：
 *                   10 字节随机 IV 前置 + N 轮 RC4 KSA（CS1 N=1，CS2 默认 N=20）+ RC4 PRGA。
 *
 * 契约：纯函数本地执行，零网络外发；随机数统一经 randSource.js 的 randomBytes 获取，禁用非密码学伪随机源。
 */

import { register } from "./registry.js";
import { randomBytes } from "./randSource.js";
import {
  hexToBytes,
  bytesToHex,
  b64ToBytes,
  bytesToB64,
  finishBytesDecode,
} from "./bytesIo.js";

const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const _te = new TextEncoder();

// ============================================================
// 通用辅助函数（无偏采样、5 字母分组、原始字节解析）
// ============================================================

/** 按 5 字符分组以空格连接（经典军用/ACA 密文排版）。 */
function groupBy5(s) {
  return String(s).replace(/(.{5})(?=.)/g, "$1 ");
}

/**
 * 从单次 randomBytes 缓冲中做无偏拒绝采样，返回 len 个 [0, max) 整数。
 * 单次批量取数兼容 randSource.js 全部四档（含 custom 确定性档，防重复调用 randomBytes(1) 死循环）。
 */
function sampleUniformInts(len, max) {
  if (!Number.isInteger(max) || max < 1 || max > 256) {
    throw new Error(`无偏采样上界非法：${max}`);
  }
  const limit = Math.floor(256 / max) * max;
  const out = [];
  let batchSize = Math.max(16, len * 2 + 8);
  for (let attempt = 0; attempt < 4 && out.length < len; attempt++) {
    const buf = randomBytes(batchSize);
    for (let i = 0; i < buf.length && out.length < len; i++) {
      if (buf[i] < limit) out.push(buf[i] % max);
    }
    batchSize = Math.min(512, batchSize * 2);
  }
  if (out.length < len) {
    throw new Error("随机源采样失败：无法获得足够的无偏随机字节");
  }
  return out;
}

/** 用 randomBytes 对长度为 26 的数组做无偏 Fisher-Yates 洗牌。 */
function randomPermutation26() {
  const arr = AZ.split("");
  let batchSize = 48;
  for (let attempt = 0; attempt < 4; attempt++) {
    const buf = randomBytes(batchSize);
    let pos = 0;
    const copy = arr.slice();
    let ok = true;
    for (let i = copy.length - 1; i > 0; i--) {
      const m = i + 1;
      const limit = Math.floor(256 / m) * m;
      let chosen = -1;
      while (pos < buf.length) {
        const b = buf[pos++];
        if (b < limit) {
          chosen = b % m;
          break;
        }
      }
      if (chosen < 0) {
        ok = false;
        break;
      }
      const tmp = copy[i];
      copy[i] = copy[chosen];
      copy[chosen] = tmp;
    }
    if (ok) return copy.join("");
    batchSize = Math.min(512, batchSize * 2);
  }
  throw new Error("随机源采样失败：无法生成 26 字母无偏排列");
}

/** 读取二进制视图通道 params.rawBytes（若提供）。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

// ============================================================
// 1. LC4 / ElsieFour (Alan Kaminsky, 2017, IACR ePrint 2017/339)
// ============================================================

const LC4_ALPHABET = "#_23456789abcdefghijklmnopqrstuvwxyz";
const LC4_N = 6;
const LC4_IDX = new Map();
for (let i = 0; i < LC4_ALPHABET.length; i++) {
  LC4_IDX.set(LC4_ALPHABET[i], i);
}

const LC4_DEFAULT_KEY = "xv7ydq#opaj_39rzut8b45wcsgehmiknf26l";

function lc4CheckRawKey(key) {
  const s = String(key == null ? "" : key).trim();
  if (s.length !== 36) {
    throw new Error(`LC4 原始密钥必须为 36 字符（6×6 排列），当前 ${s.length} 字符`);
  }
  const seen = new Set();
  for (const ch of s) {
    if (!LC4_IDX.has(ch)) {
      throw new Error(`LC4 密钥含非法字符「${ch}」（仅允许 #_23456789abcdefghijklmnopqrstuvwxyz）`);
    }
    if (seen.has(ch)) {
      throw new Error(`LC4 密钥存在重复字符「${ch}」`);
    }
    seen.add(ch);
  }
  return s;
}

function lc4RotateRowRight(grid, row, steps) {
  const s = ((steps % LC4_N) + LC4_N) % LC4_N;
  if (s === 0) return;
  const off = row * LC4_N;
  const snap = grid.slice(off, off + LC4_N);
  for (let c = 0; c < LC4_N; c++) {
    grid[off + ((c + s) % LC4_N)] = snap[c];
  }
}

function lc4RotateColDown(grid, col, steps) {
  const s = ((steps % LC4_N) + LC4_N) % LC4_N;
  if (s === 0) return;
  const snap = new Array(LC4_N);
  for (let r = 0; r < LC4_N; r++) snap[r] = grid[r * LC4_N + col];
  for (let r = 0; r < LC4_N; r++) {
    grid[((r + s) % LC4_N) * LC4_N + col] = snap[r];
  }
}

/**
 * 口令派生 36 字符 6×6 初始牌面（按 LC4 字符固有坐标交替右旋第 i 行、下旋第 i 列，与 LS47 派生思想同源）。
 */
function lc4DeriveKey(passphrase) {
  const norm = String(passphrase == null ? "" : passphrase).toLowerCase().replace(/ /g, "_");
  if (!norm.length) {
    throw new Error("LC4 口令派生模式要求非空口令");
  }
  const grid = LC4_ALPHABET.split("");
  let i = 0;
  for (const ch of norm) {
    const val = LC4_IDX.get(ch);
    if (val === undefined) {
      throw new Error(`LC4 口令含字母表外字符「${ch}」（允许小写字母、2-9、_、# 及空格）`);
    }
    const rowStep = Math.floor(val / LC4_N);
    const colStep = val % LC4_N;
    lc4RotateRowRight(grid, i, colStep);
    lc4RotateColDown(grid, i, rowStep);
    i = (i + 1) % LC4_N;
  }
  return grid.join("");
}

function lc4ResolveKey(p) {
  const mode = (p && p.keyMode) || "raw";
  const raw = p && p.key != null ? String(p.key) : LC4_DEFAULT_KEY;
  return mode === "passphrase" ? lc4DeriveKey(raw) : lc4CheckRawKey(raw);
}

function lc4NormalizeText(text, label, allowSpace = true) {
  let s = String(text == null ? "" : text);
  if (allowSpace) s = s.replace(/ /g, "_");
  for (const ch of s) {
    if (!LC4_IDX.has(ch)) {
      throw new Error(`LC4 ${label}含字母表外字符「${ch}」（仅支持 #_23456789abcdefghijklmnopqrstuvwxyz）`);
    }
  }
  return s;
}

function lc4NormalizeSignature(sig) {
  const raw = String(sig == null ? "" : sig).trim();
  if (!raw) return "";
  const body = raw.replace(/ /g, "_");
  const prefixed = body.startsWith("#") ? body : "#" + body;
  return lc4NormalizeText(prefixed, "签名标签", false);
}

/**
 * 执行单字符 LC4 状态步进（原地更新 grid 与 marker）。
 * 严格遵循 Alan Kaminsky (IACR ePrint 2017/339) 规范，含 marker 随行/列同步移位及 cr === pr 边界处理。
 */
function lc4Step(grid, marker, ch, isEncrypt) {
  const mTile = grid[marker[0] * LC4_N + marker[1]];
  const mVal = LC4_IDX.get(mTile);
  const mRow = Math.floor(mVal / LC4_N);
  const mCol = mVal % LC4_N;

  const idx = grid.indexOf(ch);
  if (idx < 0) {
    throw new Error(`LC4 内部状态异常：找不到字符「${ch}」`);
  }
  const r = Math.floor(idx / LC4_N);
  const c = idx % LC4_N;

  let pr, pc, cr, cc, out;
  if (isEncrypt) {
    pr = r;
    pc = c;
    cr = (pr + mRow) % LC4_N;
    cc = (pc + mCol) % LC4_N;
    out = grid[cr * LC4_N + cc];
  } else {
    cr = r;
    cc = c;
    pr = (cr - mRow + LC4_N) % LC4_N;
    pc = (cc - mCol + LC4_N) % LC4_N;
    out = grid[pr * LC4_N + pc];
  }
  const ct = isEncrypt ? out : ch;

  // 步骤 4：明文所在行 pr 右移 1 格（循环）
  lc4RotateRowRight(grid, pr, 1);
  if (marker[0] === pr) marker[1] = (marker[1] + 1) % LC4_N;
  if (cr === pr) cc = (cc + 1) % LC4_N;

  // 步骤 5：密文当前所在列 cc 下移 1 格（循环）
  lc4RotateColDown(grid, cc, 1);
  if (marker[1] === cc) marker[0] = (marker[0] + 1) % LC4_N;

  // 步骤 6：marker 按密文字符固有坐标 (row(ct), col(ct)) 移动
  const ctVal = LC4_IDX.get(ct);
  marker[0] = (marker[0] + Math.floor(ctVal / LC4_N)) % LC4_N;
  marker[1] = (marker[1] + (ctVal % LC4_N)) % LC4_N;

  return out;
}

function lc4RandomNonce(len = 6) {
  const ints = sampleUniformInts(len, LC4_ALPHABET.length);
  let out = "";
  for (const v of ints) out += LC4_ALPHABET[v];
  return out;
}

function lc4Encode(text, p) {
  const key = lc4ResolveKey(p);
  const nonceMode = (p && p.nonceMode) || "separate";
  const rawNonce = String((p && p.nonce) || "").trim();
  const sig = lc4NormalizeSignature(p && p.signature);
  const plain = lc4NormalizeText(text, "明文", true);

  const grid = key.split("");
  const marker = [0, 0];

  if (nonceMode === "inline") {
    const nonce = rawNonce ? lc4NormalizeText(rawNonce, "Nonce", false) : lc4RandomNonce(6);
    const full = nonce + plain + sig;
    let out = "";
    for (const ch of full) out += lc4Step(grid, marker, ch, true);
    return out;
  }

  // separate 模式（Kaminsky 2017/339 Appendix A 口径）：Nonce 先推进状态，密文仅输出正文+签名
  if (rawNonce) {
    const nonce = lc4NormalizeText(rawNonce, "Nonce", false);
    for (const ch of nonce) lc4Step(grid, marker, ch, true);
  }
  const body = plain + sig;
  let out = "";
  for (const ch of body) out += lc4Step(grid, marker, ch, true);
  return out;
}

function lc4Decode(text, p) {
  const key = lc4ResolveKey(p);
  const nonceMode = (p && p.nonceMode) || "separate";
  const rawNonce = String((p && p.nonce) || "").trim();
  const sig = lc4NormalizeSignature(p && p.signature);
  const cipher = lc4NormalizeText(String(text == null ? "" : text).trim(), "密文", false);

  const grid = key.split("");
  const marker = [0, 0];

  let body;
  if (nonceMode === "inline") {
    const expectedNonce = rawNonce ? lc4NormalizeText(rawNonce, "Nonce", false) : "";
    const nonceLen = expectedNonce ? expectedNonce.length : 6;
    if (cipher.length < nonceLen + sig.length) {
      throw new Error(
        `LC4 密文长度不足：内联 Nonce（${nonceLen}）与签名标签（${sig.length}）共需至少 ${nonceLen + sig.length} 字符，当前仅 ${cipher.length} 字符`
      );
    }
    let full = "";
    for (const ch of cipher) full += lc4Step(grid, marker, ch, false);
    const decNonce = full.slice(0, nonceLen);
    if (expectedNonce && decNonce !== expectedNonce) {
      throw new Error(`LC4 Nonce 校验失败：解密前置 Nonce 与预期不符（密文或密钥有误）`);
    }
    body = full.slice(nonceLen);
  } else {
    if (rawNonce) {
      const nonce = lc4NormalizeText(rawNonce, "Nonce", false);
      // 独立 Nonce 始终按加密方向驱动初始状态，与发送端严格同步
      for (const ch of nonce) lc4Step(grid, marker, ch, true);
    }
    if (cipher.length < sig.length) {
      throw new Error(`LC4 密文长度（${cipher.length}）小于期望签名标签长度（${sig.length}）`);
    }
    body = "";
    for (const ch of cipher) body += lc4Step(grid, marker, ch, false);
  }

  if (sig) {
    if (!body.endsWith(sig)) {
      throw new Error("LC4 认证失败：解密末尾签名标签与预期不匹配，密文已被篡改或密钥/Nonce 错误");
    }
    return body.slice(0, body.length - sig.length);
  }
  return body;
}

register({
  id: "lc4",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "LC4 / ElsieFour 手工认证密码",
  desc: "Alan Kaminsky 2017 (IACR ePrint 2017/339) 设计的 6×6 牌面现代手工认证加密算法：36 字符动态行列移位 + marker 追踪 + 可选 Nonce 与 # 签名标签严格校验",
  params: [
    {
      key: "keyMode",
      label: "密钥方式",
      type: "select",
      default: "raw",
      options: [
        { value: "raw", label: "36 字符原始牌面（标准 2017/339）" },
        { value: "passphrase", label: "口令派生 6×6 牌面" },
      ],
    },
    {
      sensitive: true,
      key: "key",
      label: "密钥 / 口令",
      type: "password",
      default: LC4_DEFAULT_KEY,
      placeholder: "raw 模式须 36 字符排列；passphrase 模式填口令",
    },
    {
      key: "nonceMode",
      label: "Nonce 模式",
      type: "select",
      default: "separate",
      options: [
        { value: "separate", label: "独立 Nonce（仅推进状态，不混入密文）" },
        { value: "inline", label: "内联加密 Nonce 前缀（留空自动随机 6 字符）" },
      ],
    },
    {
      key: "nonce",
      label: "Nonce（可选）",
      type: "text",
      default: "",
      placeholder: "如 solwbf；inline 模式留空自动随机生成 6 字符",
    },
    {
      key: "signature",
      label: "认证签名标签（可选，自动补 #）",
      type: "text",
      default: "",
      placeholder: "如 #rubberduck；解密严格校验不匹配即报错",
    },
  ],
  encode: (t, p) => lc4Encode(t, p),
  decode: (t, p) => lc4Decode(t, p),
});

// ============================================================
// 2. Gromark Cipher (Hall 1969, ACA Classic)
// ============================================================

/** 构造 ACA K2M 关键词列换位混合字母表。 */
function gromarkBuildK2M(keyword) {
  const clean = String(keyword == null ? "" : keyword).toUpperCase().replace(/[^A-Z]/g, "");
  const seen = new Set();
  let kw = "";
  for (const ch of clean) {
    if (!seen.has(ch)) {
      seen.add(ch);
      kw += ch;
    }
  }
  if (!kw.length) return AZ;

  const rest = [];
  for (const ch of AZ) if (!seen.has(ch)) rest.push(ch);
  const full = kw + rest.join("");
  const cols = kw.length;
  const order = kw
    .split("")
    .map((ch, idx) => [ch, idx])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]))
    .map(([, idx]) => idx);

  let out = "";
  for (const c of order) {
    for (let i = c; i < full.length; i += cols) {
      out += full[i];
    }
  }
  return out;
}

/** 由引导数字 primer（标准 5 位）经 mod 10 链式相加生成长度为 len 的运行密钥。 */
function gromarkRunningKey(primer, len) {
  const p = String(primer == null ? "" : primer).trim();
  if (!/^\d{2,}$/.test(p)) {
    throw new Error(`Gromark 引导数字 primer 必须为至少 2 位纯数字（标准 5 位），当前「${p}」`);
  }
  const L = p.length;
  const ks = new Array(Math.max(len, L));
  for (let i = 0; i < L; i++) ks[i] = Number(p[i]);
  for (let i = L; i < len; i++) {
    ks[i] = (ks[i - L] + ks[i - L + 1]) % 10;
  }
  return ks.slice(0, len);
}

function gromarkEncode(text, p) {
  const keyword = p && p.keyword != null ? String(p.keyword) : "ENIGMA";
  const primer = p && p.primer != null ? String(p.primer).trim() : "23452";
  const format = (p && p.format) || "groups";

  const pt = String(text == null ? "" : text).toUpperCase().replace(/[^A-Z]/g, "");
  if (!pt.length) {
    throw new Error("Gromark 明文不含任何 A-Z 字母");
  }
  const k2m = gromarkBuildK2M(keyword);
  const ks = gromarkRunningKey(primer, pt.length);

  let ct = "";
  for (let i = 0; i < pt.length; i++) {
    const idx = (pt.charCodeAt(i) - 65 + ks[i]) % 26;
    ct += k2m[idx];
  }
  if (format === "raw") return ct;
  if (format === "aca") return `${primer} ${groupBy5(ct)} ${ks[pt.length - 1]}`;
  return groupBy5(ct);
}

function gromarkDecode(text, p) {
  const keyword = p && p.keyword != null ? String(p.keyword) : "ENIGMA";
  let primer = p && p.primer != null ? String(p.primer).trim() : "23452";
  const raw = String(text == null ? "" : text).trim();
  if (!raw) throw new Error("Gromark 密文为空");
  if (/[^A-Za-z0-9\s]/.test(raw)) {
    throw new Error("Gromark 密文含非法字符（仅允许字母、数字与空格）");
  }

  let ctPart = raw;
  let checkDigit = null;

  // 自动识别 ACA 封装：<引导数字> <密文字母组> <末位校验数字>
  const leadMatch = /^(\d+)\s+([\s\S]+)$/.exec(ctPart);
  if (leadMatch) {
    primer = leadMatch[1];
    ctPart = leadMatch[2].trim();
  }
  const tailMatch = /^([\s\S]+?)\s+(\d)$/.exec(ctPart);
  if (tailMatch) {
    ctPart = tailMatch[1].trim();
    checkDigit = Number(tailMatch[2]);
  }
  if (/\d/.test(ctPart)) {
    throw new Error("Gromark 密文正文中混入了意外数字");
  }

  const ct = ctPart.toUpperCase().replace(/\s+/g, "");
  if (!ct.length) throw new Error("Gromark 密文不含任何有效字母");

  const k2m = gromarkBuildK2M(keyword);
  const inv = new Map();
  for (let i = 0; i < 26; i++) inv.set(k2m[i], i);

  const ks = gromarkRunningKey(primer, ct.length);
  if (checkDigit !== null && checkDigit !== ks[ct.length - 1]) {
    throw new Error(
      `Gromark 校验位不匹配：密文末尾校验位为 ${checkDigit}，按引导数字 ${primer} 计算应为 ${ks[ct.length - 1]}`
    );
  }

  let pt = "";
  for (let i = 0; i < ct.length; i++) {
    const j = inv.get(ct[i]);
    pt += AZ[(j - ks[i] + 26) % 26];
  }
  return pt;
}

register({
  id: "gromark",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "Gromark 链加混合表密码",
  desc: "Hall 1969 (ACA Classic)：5 位引导数字经 mod 10 滞后斐波那契生成运行密钥，结合 K2M 关键词列换位混合字母表加密，支持标准 ACA 含引导位与校验位格式",
  params: [
    { key: "keyword", label: "K2M 关键词（留空=标准 A-Z）", type: "text", default: "ENIGMA", placeholder: "如 ENIGMA" },
    { key: "primer", label: "引导数字（标准 5 位）", type: "text", default: "23452", placeholder: "如 23452" },
    {
      key: "format",
      label: "密文输出格式",
      type: "select",
      default: "groups",
      options: [
        { value: "groups", label: "5 字母分组" },
        { value: "aca", label: "ACA 标准（引导位 + 5 字母组 + 校验位）" },
        { value: "raw", label: "连续字母" },
      ],
    },
  ],
  encode: (t, p) => gromarkEncode(t, p),
  decode: (t, p) => gromarkDecode(t, p),
});

// ============================================================
// 3. Mirdek (Paul Crowley, 1999)
// ============================================================

function mirdekCompleteIv(ivRaw) {
  const s = String(ivRaw == null ? "" : ivRaw).toUpperCase().replace(/\s+/g, "");
  if (/[^A-Z]/.test(s)) {
    throw new Error("Mirdek IV 仅允许 A-Z 字母与空格");
  }
  if (s.length !== 25 && s.length !== 26) {
    throw new Error(`Mirdek IV 必须为 25 或 26 个互不相同的字母，当前 ${s.length} 个`);
  }
  const seen = new Set();
  for (const ch of s) {
    if (seen.has(ch)) throw new Error(`Mirdek IV 存在重复字母「${ch}」`);
    seen.add(ch);
  }
  if (s.length === 26) return s;
  for (const ch of AZ) {
    if (!seen.has(ch)) return s + ch;
  }
  throw new Error("Mirdek IV 补全异常");
}

function mirdekCleanLetters(str, label, allowEmpty = false) {
  const s = String(str == null ? "" : str).toUpperCase().replace(/\s+/g, "");
  if (/[^A-Z]/.test(s)) {
    throw new Error(`Mirdek ${label}仅允许 A-Z 字母与空格`);
  }
  if (!allowEmpty && !s.length) {
    throw new Error(`Mirdek ${label}为空`);
  }
  return s;
}

/**
 * 构造 Mirdek 牌堆引擎（严格对照 Paul Crowley ciphergoth.org/crypto/mirdek/example.html）。
 * - right: 桌面面朝下右堆（右端为顶牌）
 * - left:  手中面朝上左堆（左端为顶牌）
 * - discard: 桌面面朝上弃牌堆（左端为顶牌）
 */
function createMirdekEngine(iv26, keyLetters) {
  let right = iv26;
  let left = AZ;
  let discard = "";

  function swapPiles() {
    const newLeft = discard + right;
    const newRight = left;
    left = newLeft;
    right = newRight;
    discard = "";
  }

  function popRight() {
    if (right.length === 0) swapPiles();
    const top = right[right.length - 1];
    right = right.slice(0, -1);
    discard = top + discard;
    return top;
  }

  function countCut() {
    const card = popRight();
    const n = card.charCodeAt(0) - 64; // A=1..Z=26
    left = left.slice(n) + left.slice(0, n);
    return card;
  }

  function dealAndReassemble(idx) {
    const dealt = left.slice(0, idx + 1);
    const rest = left.slice(idx + 1);
    let p0 = "";
    let p1 = "";
    for (let i = 0; i < dealt.length; i++) {
      if (i % 2 === 0) p0 = dealt[i] + p0;
      else p1 = dealt[i] + p1;
    }
    left = rest + (idx % 2 === 0 ? p0 + p1 : p1 + p0);
  }

  function letterSearchByChar(ch) {
    const idx = left.indexOf(ch);
    dealAndReassemble(idx);
    return idx + 1;
  }

  function letterSearchByCount(count) {
    const idx = count - 1;
    const found = left[idx];
    dealAndReassemble(idx);
    return found;
  }

  // 1. Keying 阶段：逐字符做计数切牌 + 寻字发牌
  for (const ch of keyLetters) {
    countCut();
    letterSearchByChar(ch);
  }

  // 2. Mixing 阶段：换堆后对右堆全部 26 张牌逐张翻入弃牌堆并在左堆寻字
  swapPiles();
  while (right.length > 0) {
    const card = popRight();
    letterSearchByChar(card);
  }

  return {
    encryptChar(ptCh) {
      countCut();
      const count = letterSearchByChar(ptCh);
      return String.fromCharCode(64 + count);
    },
    decryptChar(ctCh) {
      countCut();
      const count = ctCh.charCodeAt(0) - 64;
      return letterSearchByCount(count);
    },
  };
}

function mirdekEncode(text, p) {
  const key = mirdekCleanLetters(p && p.key != null ? p.key : "KEYPHRASE", "密钥", true);
  const pt = mirdekCleanLetters(text, "明文", false);
  const includeIv = !(p && p.includeIv === false);
  const group5 = !(p && p.group5 === false);

  const ivRaw = String((p && p.iv) || "").trim();
  const iv26 = ivRaw ? mirdekCompleteIv(ivRaw) : randomPermutation26();

  const eng = createMirdekEngine(iv26, key);
  let ctBody = "";
  for (const ch of pt) ctBody += eng.encryptChar(ch);

  const full = includeIv ? iv26.slice(0, 25) + ctBody : ctBody;
  return group5 ? groupBy5(full) : full;
}

function mirdekDecode(text, p) {
  const key = mirdekCleanLetters(p && p.key != null ? p.key : "KEYPHRASE", "密钥", true);
  const raw = mirdekCleanLetters(text, "密文", false);
  const includeIv = !(p && p.includeIv === false);

  let iv26;
  let ctBody;
  if (includeIv) {
    if (raw.length < 26) {
      throw new Error(`Mirdek 含 IV 密文至少需 26 个字母（25 位 IV + 至少 1 位密文），当前仅 ${raw.length} 个`);
    }
    iv26 = mirdekCompleteIv(raw.slice(0, 25));
    ctBody = raw.slice(25);
  } else {
    const ivRaw = String((p && p.iv) || "").trim();
    if (!ivRaw) {
      throw new Error("Mirdek 在不包含前置 IV 模式下必须在参数中提供 25/26 字母 IV");
    }
    iv26 = mirdekCompleteIv(ivRaw);
    ctBody = raw;
  }

  const eng = createMirdekEngine(iv26, key);
  let pt = "";
  for (const ch of ctBody) pt += eng.decryptChar(ch);
  return pt;
}

register({
  id: "mirdek",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "Mirdek 扑克牌流密码",
  desc: "Paul Crowley 1999 设计的 52 张扑克牌手工流密码（Solitaire 改进探索）：双 26 张牌堆经计数切牌、交替发牌寻字与换堆混合生成密文，支持随机或指定 25 字母 IV",
  params: [
    {
      sensitive: true,
      key: "key",
      label: "口令密钥（A-Z，可空）",
      type: "password",
      default: "KEYPHRASE",
      placeholder: "如 KEYPHRASE",
    },
    {
      key: "iv",
      label: "初始排列 IV（25/26 互异字母，留空自动洗牌）",
      type: "text",
      default: "",
      placeholder: "留空自动随机洗牌；如 IPDZO WKGST VARME QYBCF JNHUL",
    },
    {
      key: "includeIv",
      label: "密文前置 25 字母 IV",
      type: "bool",
      default: true,
    },
    {
      key: "group5",
      label: "密文按 5 字母分组",
      type: "bool",
      default: true,
    },
  ],
  encode: (t, p) => mirdekEncode(t, p),
  decode: (t, p) => mirdekDecode(t, p),
});

// ============================================================
// 4. DIANA (U.S. Army Special Forces Vietnam-era Reciprocal OTP Trigraph)
// ============================================================

function dianaCleanLetters(str, label) {
  const s = String(str == null ? "" : str).toUpperCase().replace(/\s+/g, "");
  if (/[^A-Z]/.test(s)) {
    throw new Error(`DIANA ${label}仅允许 A-Z 字母与空格`);
  }
  if (!s.length) {
    throw new Error(`DIANA ${label}为空`);
  }
  return s;
}

/** 经典 DIANA 互逆三字母变换：C = (25 - P - K) mod 26（P + K + C ≡ 25 mod 26）。 */
function dianaCore(text, p, applyGrouping) {
  const msg = dianaCleanLetters(text, "消息");
  const key = dianaCleanLetters(p && p.key != null ? p.key : "VAXPMIPIXU", "密钥本");
  const keyMode = (p && p.keyMode) || "strict";

  if (keyMode === "strict" && key.length < msg.length) {
    throw new Error(
      `DIANA 严格一次性密码本模式要求密钥长度不少于消息长度（消息 ${msg.length} 字母，密钥仅 ${key.length} 字母）`
    );
  }

  let out = "";
  for (let i = 0; i < msg.length; i++) {
    const pVal = msg.charCodeAt(i) - 65;
    const kVal = key.charCodeAt(i % key.length) - 65;
    const cVal = (25 - pVal - kVal + 52) % 26;
    out += String.fromCharCode(65 + cVal);
  }
  if (applyGrouping && ((p && p.grouping) || "group5") === "group5") {
    return groupBy5(out);
  }
  return out;
}

register({
  id: "diana",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "DIANA 互逆三字母 OTP 密码",
  desc: "越战时期美军特种部队手工一次性密码本（OTP）三字母系统：C = (25 - P - K) mod 26 完全自互逆，支持严格 OTP 长度校验与 5 字母电报分组",
  params: [
    {
      sensitive: true,
      key: "key",
      label: "一次性密码本密钥（A-Z）",
      type: "password",
      default: "VAXPM IPIXU",
      placeholder: "至少与明文等长的随机 A-Z 密钥序列",
    },
    {
      key: "keyMode",
      label: "密钥长度策略",
      type: "select",
      default: "strict",
      options: [
        { value: "strict", label: "严格 OTP（密钥短于消息即报错）" },
        { value: "repeat", label: "循环密钥（仅限教学/CTF，破坏 OTP 安全性）" },
      ],
    },
    {
      key: "grouping",
      label: "密文分组",
      type: "select",
      default: "group5",
      options: [
        { value: "group5", label: "5 字母军用电报分组" },
        { value: "none", label: "连续字母（无空格）" },
      ],
    },
  ],
  encode: (t, p) => dianaCore(t, p, true),
  decode: (t, p) => dianaCore(t, p, false),
});

// ============================================================
// 5. CipherSaber-1 & CipherSaber-2 (Arnold Reinhold, 1998/2000)
// ============================================================

function csResolveRounds(p) {
  const ver = (p && p.version) || "cs2";
  if (ver === "cs1") return 1;
  if (ver === "cs2") return 20;
  if (ver !== "custom") {
    throw new Error(`CipherSaber 未知规范版本：${ver}（仅支持 cs1 / cs2 / custom）`);
  }
  const n = Number(p && p.rounds != null ? p.rounds : 20);
  if (!Number.isInteger(n) || n < 1 || n > 10000) {
    throw new Error(`CipherSaber 自定义 KSA 轮数须为 1..10000 的整数，当前 ${p && p.rounds}`);
  }
  return n;
}

function csValidateKey(keyStr, rounds) {
  const keyBytes = _te.encode(String(keyStr == null ? "" : keyStr));
  if (!keyBytes.length) {
    throw new Error("CipherSaber 密钥不能为空");
  }
  // CS1/CS2 规范均要求 key + 10B IV <= 256B：RC4 KSA 仅遍历 i=0..255，超 246B 会导致 IV 无法完整进入密钥调度。
  if (keyBytes.length > 246) {
    throw new Error(`CipherSaber（N=${rounds}）用户密钥长度不得超过 246 字节（含 10 字节 IV 上限 256 字节），当前 ${keyBytes.length} 字节`);
  }
  return keyBytes;
}

function csRc4Transform(data, keyBytes, ivBytes, rounds) {
  if (ivBytes.length !== 10) {
    throw new Error(`CipherSaber IV 必须恰好为 10 字节，当前 ${ivBytes.length} 字节`);
  }
  const fullKey = new Uint8Array(keyBytes.length + 10);
  fullKey.set(keyBytes, 0);
  fullKey.set(ivBytes, keyBytes.length);

  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;

  let j = 0;
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < 256; i++) {
      j = (j + S[i] + fullKey[i % fullKey.length]) & 0xff;
      const tmp = S[i];
      S[i] = S[j];
      S[j] = tmp;
    }
  }

  const out = new Uint8Array(data.length);
  let i = 0;
  j = 0;
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) & 0xff;
    j = (j + S[i]) & 0xff;
    const tmp = S[i];
    S[i] = S[j];
    S[j] = tmp;
    out[k] = data[k] ^ S[(S[i] + S[j]) & 0xff];
  }
  return out;
}

function latin1ToBytes(str) {
  const s = String(str == null ? "" : str);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code > 0xff) {
      throw new Error(`Latin-1 编码含超出 0xFF 的字符（位置 ${i}，U+${code.toString(16).toUpperCase()}）`);
    }
    out[i] = code;
  }
  return out;
}

function bytesToLatin1(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function ciphersaberEncode(text, p) {
  const rounds = csResolveRounds(p);
  const keyBytes = csValidateKey(p && p.key != null ? p.key : "asdfg", rounds);
  const outFormat = (p && p.outFormat) || "hex";

  const plainBytes = rawBytesOf(p) || _te.encode(String(text == null ? "" : text));
  const ivHexClean = String((p && p.ivHex) || "").replace(/\s+/g, "");
  let ivBytes;
  if (ivHexClean) {
    ivBytes = hexToBytes(ivHexClean);
    if (ivBytes.length !== 10) {
      throw new Error(`CipherSaber 自定义 IV（Hex）必须恰好 10 字节（20 位 Hex），当前 ${ivBytes.length} 字节`);
    }
  } else {
    ivBytes = randomBytes(10);
  }

  const body = csRc4Transform(plainBytes, keyBytes, ivBytes, rounds);
  const blob = new Uint8Array(10 + body.length);
  blob.set(ivBytes, 0);
  blob.set(body, 10);

  let formatted;
  if (outFormat === "base64") formatted = bytesToB64(blob);
  else if (outFormat === "latin1") formatted = bytesToLatin1(blob);
  else formatted = bytesToHex(blob);

  return { text: formatted, bytes: blob };
}

function ciphersaberDecode(text, p) {
  const rounds = csResolveRounds(p);
  const keyBytes = csValidateKey(p && p.key != null ? p.key : "asdfg", rounds);
  const outFormat = (p && p.outFormat) || "hex";

  let blob = rawBytesOf(p);
  if (!blob) {
    const s = String(text == null ? "" : text);
    if (outFormat === "base64") blob = b64ToBytes(s);
    else if (outFormat === "latin1") blob = latin1ToBytes(s);
    else blob = hexToBytes(s.replace(/\s+/g, ""));
  }

  if (blob.length < 10) {
    throw new Error(`CipherSaber 密文长度不足 10 字节，无法提取 10 字节前置 IV（当前 ${blob.length} 字节）`);
  }
  const ivBytes = blob.subarray(0, 10);
  const body = blob.subarray(10);
  const plainBytes = csRc4Transform(body, keyBytes, ivBytes, rounds);
  return finishBytesDecode(plainBytes);
}

register({
  id: "ciphersaber",
  ioPresentation: {"version":1,"input":{"encode":{"owner":"view","defaultView":"text"},"decode":{"owner":"operation","defaultView":"text","parameter":"outFormat"}},"output":{"encode":{"owner":"operation","defaultView":"text","parameter":"outFormat"}}},
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:bytes"],
  cat: "classic",
  acceptsBytes: true,
  name: "CipherSaber-1 / CipherSaber-2 极简流密码",
  desc: "Arnold Reinhold 1998/2000 设计的「可背诵手工实现级」极简 RC4 流密码：10 字节随机 IV 前置 + N 轮 KSA（CS1 N=1，CS2 默认 N=20），支持确定性 Hex IV 复现官方测试向量",
  params: [
    {
      key: "version",
      label: "规范版本",
      type: "select",
      default: "cs2",
      options: [
        { value: "cs2", label: "CipherSaber-2（推荐，N=20 轮 KSA）" },
        { value: "cs1", label: "CipherSaber-1（经典，N=1 轮 KSA）" },
        { value: "custom", label: "自定义 KSA 轮数 N" },
      ],
    },
    {
      key: "rounds",
      label: "自定义 KSA 轮数 N（custom 模式生效）",
      type: "number",
      default: 20,
      placeholder: "1..10000（官方 cstest2.cs2 为 10）",
    },
    {
      sensitive: true,
      key: "key",
      label: "用户密钥",
      type: "password",
      default: "asdfg",
      placeholder: "上限 246 字节（含 10 字节 IV 共 256 字节）；如 asdfg",
    },
    {
      key: "ivHex",
      label: "可选固定 10 字节 IV（20 位 Hex，仅加密生效，留空自动随机）",
      type: "text",
      default: "",
      placeholder: "留空自动由随机源生成 10 字节 IV",
    },
    {
      key: "outFormat",
      label: "密文编码格式",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "Hex 十六进制" },
        { value: "base64", label: "Base64" },
        { value: "latin1", label: "Latin-1 原始字节串（兼容 Adam Back 向量）" },
      ],
    },
  ],
  encode: (t, p) => ciphersaberEncode(t, p),
  decode: (t, p) => ciphersaberDecode(t, p),
});

export {
  LC4_ALPHABET,
  LC4_DEFAULT_KEY,
  lc4CheckRawKey,
  lc4DeriveKey,
  lc4Step,
  lc4Encode,
  lc4Decode,
  gromarkBuildK2M,
  gromarkRunningKey,
  gromarkEncode,
  gromarkDecode,
  mirdekCompleteIv,
  createMirdekEngine,
  mirdekEncode,
  mirdekDecode,
  dianaCore,
  csRc4Transform,
  ciphersaberEncode,
  ciphersaberDecode,
};
