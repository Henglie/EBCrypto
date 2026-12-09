/*
 * hajimiCipher.js — 哈基密文（哈基密语加密器）核心算法模块。
 *
 * 协议分层（4 种模式统一注册为 hajimiCipher）：
 *   1. aead       — v2 端到端认证加密：RFC 8439 ChaCha20-Poly1305 + 自动 RFC 1950 zlib 压缩
 *                   + 256 汉字字节映射 + 哈基米装饰与前缀（哈基密语 / 哈基密密语）。
 *   2. codec      — v2 裸字节编解码：UTF-8 → 可选 zlib → 256 汉字码表 → 可选装饰与前缀。
 *   3. keyExchange — v2 身份密钥交换（哈基密钥）：X25519 ECDH（RFC 7748）+ Ed25519 签名（RFC 8032）
 *                   防中间人攻击，身份包 JSON 经 zlib + 256 汉字编码封装为「哈基密钥...」。
 *   4. base64v1   — v1 哈吉米语兼容模式：64 汉字码表（按口令种子洗牌）+「哩」填充 + 语段装饰。
 *
 * 许可与洁净室声明：
 *   - 本模块为 100% Apache-2.0 洁净室独立实现，未复制或移植任何 GPL-3.0 源码；
 *   - 全部密码学原语与随机源均复用本项目 src/core/ 自研模块，仅对齐公开线格式以保障互通；
 *   - 纯本地运算，零界面、零全局宿主环境与零网络依赖，一律使用 CSPRNG；
 *   - 严格 UTF-8 无损解码与 Poly1305 / Ed25519 认证校验，拒绝静默降级或损坏输出。
 */

import { register } from "./registry.js";
import { chacha20Poly1305Encrypt, chacha20Poly1305Decrypt } from "./poly1305.js";
import { x25519, scalarBase, hexToBytes, bytesToHex } from "./x25519.js";
import {
  publicKey as ed25519PublicKey,
  sign as ed25519Sign,
  verify as ed25519Verify,
} from "./ed25519.js";
import { streamCompress, streamDecompress } from "./compress.js";
import { sha256Hex } from "./shaExt.js";
import { randomBytes } from "./randSource.js";
import { decodeUtf8Lossless } from "./bytesIo.js";

const te = new TextEncoder();
const EMPTY_AAD = new Uint8Array(0);

// ============================================================
// 常量定义：v2 256 汉字码表、前缀、装饰词与剥离字符集
// ============================================================

export const V2_ALPHABET =
  "一十人入八儿九刀力又小了厂卜几丁七乃万才寸下上口土士大女子也己已巳干工弋三于亏丈夫天无元云专扎艺木五支厅不太犬区历尤友匹车巨牙屯比互切瓦止少日中冈贝内水见午牛手毛气升长仁什片仆化仇币仍仅斤爪反介父从今凶分乏公仓月氏勿欠风丹匀乌凤勾文六方火为斗忆订计户认心尺引丑巴孔队办以允予劝双你我他这里外前后东来去有是非对错好坏高矮胖瘦短远近快慢早晚明昨年时地图和同跟与或及在再就还更最很极常都全总只单独特每各别另其怎因果间旁边关张合收存放给拿送接交换买卖钱财物品用具衣服帽鞋袜裤衫裙被枕床椅桌凳柜箱门窗墙房屋家园校场道街巷桥";

export const V2_PREFIX_PLAIN = "哈基密语";
export const V2_PREFIX_ZLIB = "哈基密密语";
export const V2_PREFIX_KEY = "哈基密钥";

export const V2_DECORATIONS = Object.freeze([
  "哈基米",
  "那没撸多",
  "阿西噶压",
  "库路曼波",
  "哦吗吉利",
  "南北绿豆",
  "椰奶龙",
]);

const V2_CHARS = Array.from(V2_ALPHABET);
const V2_DECODE_MAP = new Map();
for (let i = 0; i < V2_CHARS.length; i++) {
  V2_DECODE_MAP.set(V2_CHARS[i], i);
}

const V2_STRIP_SET = new Set(Array.from("哈基密钥语" + V2_DECORATIONS.join("")));

// ============================================================
// 常量定义：v1 哈吉米语 64 汉字码表、填充与装饰词
// ============================================================

export const V1_BASE_ALPHABET =
  "哈基米窝那没撸多阿西噶压库路曼波哦吗吉利咋酷友达喔哪买奈诺娜美嘎呀菇啊自一漫步耶哒我找咕马子砸不南北绿豆椰奶龙瓦塔尼莫欧季里得喵";

export const V1_PAD = "哩";

export const V1_DECORATIONS = Object.freeze([
  "哈基米",
  "窝那没撸多",
  "阿西噶压",
  "库路曼波",
  "奈诺娜美嘎",
  "哦吗吉利",
  "南北绿豆",
  "欧莫季里",
  "椰奶龙",
]);

export const V1_PUNCTS = Object.freeze(["，", "；", "？", "。"]);

const V1_CHAR_SET = new Set([...Array.from(V1_BASE_ALPHABET), V1_PAD]);
const V1_DECO_ALT = V1_DECORATIONS.join("|");
const V1_DECO_RE = new RegExp(`(${V1_DECO_ALT})([^，；？。\\s]{1,10})(${V1_DECO_ALT})([，；？。])`, "g");

// ============================================================
// 密码学安全随机整数（基于 randSource.randomBytes，无偏拒绝采样）
// ============================================================

function randInt(max) {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error(`随机上界必须为正整数，收到 ${max}`);
  }
  if (max === 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % max);
  let v = 0;
  // 拒绝采样消除取模偏差；设有限轮上限以兼容确定性测试随机源
  for (let attempt = 0; attempt < 16; attempt++) {
    const b = randomBytes(4);
    v = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    if (v < limit) return v % max;
  }
  return v % max;
}

// ============================================================
// v2 256 汉字字节编解码与装饰 / 剥离
// ============================================================

/** 将字节数组映射为 256 汉字纯码流（1 字节 = 1 汉字）。 */
export function hajimi256Encode(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const out = new Array(b.length);
  for (let i = 0; i < b.length; i++) {
    out[i] = V2_CHARS[b[i]];
  }
  return out.join("");
}

/** 将纯 256 汉字码流严格解码为字节数组（含非法字符则抛错）。 */
export function hajimi256Decode(str) {
  const chars = Array.from(String(str == null ? "" : str));
  const out = new Uint8Array(chars.length);
  for (let i = 0; i < chars.length; i++) {
    const idx = V2_DECODE_MAP.get(chars[i]);
    if (idx === undefined) {
      throw new Error(`哈基密文包含无效字节字符：${JSON.stringify(chars[i])}`);
    }
    out[i] = idx;
  }
  return out;
}

/** 去除全部空白字符与前缀/装饰字符，仅保留 256 汉字载荷。 */
export function stripHajimiV2(text) {
  const compact = String(text == null ? "" : text).replace(/\s+/g, "");
  let out = "";
  for (const ch of compact) {
    if (!V2_STRIP_SET.has(ch)) out += ch;
  }
  return out;
}

/** 在纯 256 汉字码流首尾及随机步长 [5, 15] 处插入装饰短语并加前缀。 */
export function decorateHajimiV2(encoded, prefix = V2_PREFIX_PLAIN) {
  const chars = Array.from(String(encoded == null ? "" : encoded));
  const pickDeco = () => V2_DECORATIONS[randInt(V2_DECORATIONS.length)];
  const parts = [pickDeco()];
  let pos = 0;
  while (pos < chars.length) {
    const step = 5 + randInt(11); // [5, 15]
    const next = pos + step;
    if (next < chars.length - 5) {
      for (let i = pos; i < next; i++) parts.push(chars[i]);
      parts.push(pickDeco());
      pos = next;
    } else {
      for (let i = pos; i < chars.length; i++) parts.push(chars[i]);
      pos = chars.length;
    }
  }
  parts.push(pickDeco());
  return String(prefix == null ? "" : prefix) + parts.join("");
}

// ============================================================
// 压缩辅助（RFC 1950 zlib，统一走 compress.js）
// ============================================================

async function applyCompression(rawBytes, compressMode = "auto") {
  const mode = compressMode || "auto";
  if (mode === "off") {
    return { payload: rawBytes, compressed: false };
  }
  if (mode === "on") {
    const comp = await streamCompress("deflate", rawBytes);
    return { payload: comp, compressed: true };
  }
  if (mode === "auto") {
    const comp = await streamCompress("deflate", rawBytes);
    if (comp.length < rawBytes.length) {
      return { payload: comp, compressed: true };
    }
    return { payload: rawBytes, compressed: false };
  }
  throw new Error(`不支持的压缩策略：${mode}（合法值：auto / on / off）`);
}

function decodeStrictUtf8(bytes, label) {
  const res = decodeUtf8Lossless(bytes);
  if (!res.ok) {
    throw new Error(`${label}不是合法 UTF-8 文本：${res.reason || "非法字节序列"}`);
  }
  return res.text;
}

// ============================================================
// Mode 1: aead — v2 端到端认证加密（ChaCha20-Poly1305）
// ============================================================

function deriveAeadKey(key, keyFormat = "auto") {
  const rawKey = String(key == null ? "" : key);
  const trimmed = rawKey.trim();
  if (!trimmed) {
    throw new Error("AEAD 端到端加解密必须提供密钥或口令（不能为空）");
  }
  const fmt = keyFormat || "auto";
  if (fmt === "hex") {
    const cleaned = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
    if (!/^[0-9a-fA-F]{64}$/.test(cleaned)) {
      throw new Error(`AEAD 严格 Hex 密钥需恰好 64 位十六进制字符（32 字节），当前有效长度 ${cleaned.length}`);
    }
    return hexToBytes(cleaned);
  }
  if (fmt === "passphrase") {
    return hexToBytes(sha256Hex(te.encode(rawKey)));
  }
  if (fmt === "auto") {
    const hexCandidate = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
    if (/^[0-9a-fA-F]{64}$/.test(hexCandidate)) {
      return hexToBytes(hexCandidate);
    }
    return hexToBytes(sha256Hex(te.encode(rawKey)));
  }
  throw new Error(`不支持的 AEAD 密钥格式：${fmt}（合法值：auto / hex / passphrase）`);
}

/** v2 ChaCha20-Poly1305 AEAD 加密 → 哈基密语 / 哈基密密语。 */
export async function hajimiAeadEncrypt(plaintext, key, opts = {}) {
  const key32 = deriveAeadKey(key, opts.keyFormat || "auto");
  const raw = te.encode(String(plaintext == null ? "" : plaintext));
  const { payload, compressed } = await applyCompression(raw, opts.compress || "auto");
  const nonce = randomBytes(12);
  const { ciphertext, tag } = chacha20Poly1305Encrypt(key32, nonce, payload, EMPTY_AAD);
  const packed = new Uint8Array(12 + ciphertext.length + 16);
  packed.set(nonce, 0);
  packed.set(ciphertext, 12);
  packed.set(tag, 12 + ciphertext.length);
  const encoded = hajimi256Encode(packed);
  return decorateHajimiV2(encoded, compressed ? V2_PREFIX_ZLIB : V2_PREFIX_PLAIN);
}

/** v2 哈基密语 / 哈基密密语 → ChaCha20-Poly1305 AEAD 认证解密。 */
export async function hajimiAeadDecrypt(ciphertextText, key, opts = {}) {
  const key32 = deriveAeadKey(key, opts.keyFormat || "auto");
  const compact = String(ciphertextText == null ? "" : ciphertextText).replace(/\s+/g, "");
  let compressed;
  if (compact.startsWith(V2_PREFIX_ZLIB)) {
    compressed = true;
  } else if (compact.startsWith(V2_PREFIX_PLAIN)) {
    compressed = false;
  } else {
    throw new Error("无效的哈基密文前缀：AEAD 密文必须以「哈基密语」或「哈基密密语」开头");
  }
  const stripped = stripHajimiV2(compact);
  const bytes = hajimi256Decode(stripped);
  if (bytes.length < 28) {
    throw new Error(`哈基密文数据长度不足（至少需要 28 字节，当前 ${bytes.length} 字节）`);
  }
  const nonce = bytes.subarray(0, 12);
  const ct = bytes.subarray(12, bytes.length - 16);
  const tag = bytes.subarray(bytes.length - 16);
  const res = chacha20Poly1305Decrypt(key32, nonce, ct, tag, EMPTY_AAD);
  if (!res.ok) {
    throw new Error("解密失败：密钥错误或密文在传输途中被篡改（Poly1305 认证标签校验未通过）");
  }
  let plainBytes = res.plaintext;
  if (compressed) {
    try {
      plainBytes = await streamDecompress("deflate", plainBytes);
    } catch (e) {
      throw new Error(`哈基密密语 zlib 解压失败：${e && e.message ? e.message : String(e)}`);
    }
  }
  return decodeStrictUtf8(plainBytes, "AEAD 解密结果");
}

// ============================================================
// Mode 2: codec — v2 裸字节 256 汉字编解码
// ============================================================

async function hajimiCodecEncode(text, opts = {}) {
  const raw = te.encode(String(text == null ? "" : text));
  const { payload, compressed } = await applyCompression(raw, opts.compress || "auto");
  const encoded = hajimi256Encode(payload);
  const decorate = opts.decorate || "on";
  if (decorate === "off") return encoded;
  if (decorate === "on") {
    return decorateHajimiV2(encoded, compressed ? V2_PREFIX_ZLIB : V2_PREFIX_PLAIN);
  }
  throw new Error(`不支持的装饰选项：${decorate}（合法值：on / off）`);
}

async function hajimiCodecDecode(text, opts = {}) {
  const compress = opts.compress || "auto";
  if (!["auto", "on", "off"].includes(compress)) {
    throw new Error(`不支持的压缩策略：${compress}（合法值：auto / on / off）`);
  }
  const compact = String(text == null ? "" : text).replace(/\s+/g, "");
  let forceInflate = false;
  let hasPrefix = false;
  if (compact.startsWith(V2_PREFIX_ZLIB)) {
    forceInflate = true;
    hasPrefix = true;
  } else if (compact.startsWith(V2_PREFIX_PLAIN) || compact.startsWith(V2_PREFIX_KEY)) {
    hasPrefix = true;
  }
  const stripped = stripHajimiV2(compact);
  let bytes = hajimi256Decode(stripped);
  if (forceInflate || compress === "on") {
    try {
      bytes = await streamDecompress("deflate", bytes);
    } catch (e) {
      throw new Error(`zlib 解压失败：${e && e.message ? e.message : String(e)}`);
    }
  } else if (
    compress === "auto" &&
    !hasPrefix &&
    bytes.length >= 6 &&
    bytes[0] === 0x78 &&
    (((bytes[0] << 8) | bytes[1]) % 31 === 0)
  ) {
    try {
      bytes = await streamDecompress("deflate", bytes);
    } catch {
      // 非合法 zlib 流则按原始未压缩字节保留
    }
  }
  return decodeStrictUtf8(bytes, "256 汉字解码结果");
}

// ============================================================
// Mode 3: keyExchange — v2 哈基密钥（X25519 + Ed25519）
// ============================================================

function parseKeyExchangePrivateKeys(keyInput) {
  const raw = String(keyInput == null ? "" : keyInput).trim();
  if (!raw) return { xPriv: null, edPriv: null };
  const parts = raw
    .split(/[\s,:;]+/)
    .filter(Boolean)
    .map((s) => s.replace(/^0x/i, ""));
  if (parts.length === 1) {
    if (!/^[0-9a-fA-F]{64}$/.test(parts[0])) {
      throw new Error(`X25519 私钥必须为 64 位十六进制字符（32 字节），当前有效长度 ${parts[0].length}`);
    }
    return { xPriv: hexToBytes(parts[0]), edPriv: null };
  }
  if (parts.length === 2) {
    if (!/^[0-9a-fA-F]{64}$/.test(parts[0])) {
      throw new Error(`第 1 段（X25519 私钥）必须为 64 位十六进制字符，当前有效长度 ${parts[0].length}`);
    }
    if (!/^[0-9a-fA-F]{64}$/.test(parts[1])) {
      throw new Error(`第 2 段（Ed25519 私钥）必须为 64 位十六进制字符，当前有效长度 ${parts[1].length}`);
    }
    return { xPriv: hexToBytes(parts[0]), edPriv: hexToBytes(parts[1]) };
  }
  throw new Error(
    "密钥交换私钥格式错误：请留空（随机生成），或填入 64 位 Hex（X25519 私钥），或「64位Hex:64位Hex」（X25519:Ed25519 私钥）"
  );
}

/** 生成并签名己方「哈基密钥」身份交换包（X25519 公钥经 Ed25519 签名）。 */
export async function hajimiKeyBundleGenerate(keyParam = "") {
  const parsed = parseKeyExchangePrivateKeys(keyParam);
  const xPriv = parsed.xPriv || randomBytes(32);
  const edPriv = parsed.edPriv || randomBytes(32);
  const xPub = scalarBase(xPriv);
  const edPub = ed25519PublicKey(edPriv);
  const dhSig = ed25519Sign(edPriv, xPub);

  const xPrivHex = bytesToHex(xPriv);
  const edPrivHex = bytesToHex(edPriv);
  const xPubHex = bytesToHex(xPub);
  const edPubHex = bytesToHex(edPub);
  const dhSigHex = bytesToHex(dhSig);

  const identityJson = JSON.stringify([xPubHex, dhSigHex, edPubHex]);
  const compressed = await streamCompress("deflate", te.encode(identityJson));
  const bundle = decorateHajimiV2(hajimi256Encode(compressed), V2_PREFIX_KEY);

  return {
    bundle,
    identityJson,
    xPrivHex,
    edPrivHex,
    xPubHex,
    edPubHex,
    dhSigHex,
  };
}

function extractInviteJsonFromUrl(input) {
  let extracted = null;
  try {
    if (/^https?:\/\//i.test(input)) {
      const u = new URL(input);
      extracted = u.searchParams.get("invite");
      if (extracted == null && u.hash) {
        const frag = u.hash.slice(1);
        const q = frag.indexOf("?");
        extracted = new URLSearchParams(q >= 0 ? frag.slice(q + 1) : frag).get("invite");
      }
    }
  } catch {
    // 回落到通用查询串解析
  }
  if (extracted == null) {
    const qIdx = input.indexOf("?");
    const afterQ = qIdx >= 0 ? input.slice(qIdx + 1) : input.replace(/^[#&]/, "");
    const hashIdx = afterQ.indexOf("#");
    const queryPart = hashIdx >= 0 ? afterQ.slice(0, hashIdx) : afterQ;
    extracted = new URLSearchParams(queryPart).get("invite");
    if (extracted == null && hashIdx >= 0) {
      const frag = afterQ.slice(hashIdx + 1);
      const fq = frag.indexOf("?");
      extracted = new URLSearchParams(fq >= 0 ? frag.slice(fq + 1) : frag).get("invite");
    }
  }
  if (!extracted) {
    throw new Error("未能从邀请链接中解析出 invite 参数");
  }
  return extracted;
}

/** 验证对方「哈基密钥」/ 邀请链接 / 原始身份 JSON 的 Ed25519 签名，并可选派生 X25519 共享密钥。 */
export async function hajimiKeyBundleVerify(input, myKeyParam = "") {
  const trimmed = String(input == null ? "" : input).trim();
  if (!trimmed) {
    throw new Error("请输入对方的「哈基密钥」、含 invite= 的邀请链接或身份 JSON");
  }
  const compact = trimmed.replace(/\s+/g, "");
  let jsonStr;
  if (compact.startsWith(V2_PREFIX_KEY)) {
    const stripped = stripHajimiV2(compact);
    const compBytes = hajimi256Decode(stripped);
    let rawBytes;
    try {
      rawBytes = await streamDecompress("deflate", compBytes);
    } catch (e) {
      throw new Error(`哈基密钥 zlib 解压失败：${e && e.message ? e.message : String(e)}`);
    }
    jsonStr = decodeStrictUtf8(rawBytes, "哈基密钥解压内容");
  } else if (/(?:^|[?&#])invite=/.test(trimmed)) {
    jsonStr = extractInviteJsonFromUrl(trimmed);
  } else {
    jsonStr = trimmed;
  }

  let arr;
  try {
    arr = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error(`身份包 JSON 解析失败：${e && e.message ? e.message : String(e)}`);
  }
  if (!Array.isArray(arr) || arr.length !== 3 || arr.some((x) => typeof x !== "string")) {
    throw new Error("身份包格式无效：必须为 3 元素数组 [dhPubHex, dhSigHex, edPubHex]");
  }
  const [dhPubStr, dhSigStr, edPubStr] = arr.map((s) => s.trim().replace(/^0x/i, ""));
  if (!/^[0-9a-fA-F]{64}$/.test(dhPubStr)) {
    throw new Error("对方 X25519 公钥格式无效（需要 64 位 Hex / 32 字节）");
  }
  if (!/^[0-9a-fA-F]{128}$/.test(dhSigStr)) {
    throw new Error("Ed25519 签名格式无效（需要 128 位 Hex / 64 字节）");
  }
  if (!/^[0-9a-fA-F]{64}$/.test(edPubStr)) {
    throw new Error("对方 Ed25519 公钥格式无效（需要 64 位 Hex / 32 字节）");
  }

  const dhPub = hexToBytes(dhPubStr);
  const dhSig = hexToBytes(dhSigStr);
  const edPub = hexToBytes(edPubStr);

  if (!ed25519Verify(edPub, dhPub, dhSig)) {
    throw new Error("Ed25519 签名验证失败：对方 X25519 公钥可能被篡改！");
  }

  const { xPriv } = parseKeyExchangePrivateKeys(myKeyParam);
  let sharedKeyHex = null;
  if (xPriv) {
    sharedKeyHex = bytesToHex(x25519(xPriv, dhPub));
  }

  return {
    verified: true,
    peerXPubHex: bytesToHex(dhPub),
    peerEdPubHex: bytesToHex(edPub),
    peerSigHex: bytesToHex(dhSig),
    sharedKeyHex,
  };
}

function formatKeyBundleOutput(info) {
  return [
    "=== 哈基密钥（X25519 + Ed25519 身份交换包）===",
    "",
    "【哈基密钥（发送给对方）】",
    info.bundle,
    "",
    "【邀请 JSON（[x25519Pub, ed25519Sig, ed25519Pub]）】",
    info.identityJson,
    "",
    "【己方私钥（敏感请妥善保管；验证对方密钥并协商时填入密钥框）】",
    `X25519 私钥 (32B): ${info.xPrivHex}`,
    `Ed25519 私钥 (32B): ${info.edPrivHex}`,
    "",
    "【己方公钥与签名】",
    `X25519 公钥 (32B): ${info.xPubHex}`,
    `Ed25519 公钥 (32B): ${info.edPubHex}`,
    `Ed25519 签名 (64B): ${info.dhSigHex}`,
  ].join("\n");
}

function formatKeyVerifyOutput(res) {
  const lines = [
    "=== 哈基密钥验证结果 ===",
    "✓ Ed25519 签名验证通过（对方 X25519 公钥已认证，未被篡改）",
    "",
  ];
  if (res.sharedKeyHex) {
    lines.push("【X25519 共享密钥（32B Hex — 可直接复制到 AEAD 模式密钥框）】");
    lines.push(res.sharedKeyHex);
    lines.push("");
  }
  lines.push("【对方公开身份】");
  lines.push(`对方 X25519 公钥 (32B): ${res.peerXPubHex}`);
  lines.push(`对方 Ed25519 公钥 (32B): ${res.peerEdPubHex}`);
  if (!res.sharedKeyHex) {
    lines.push("");
    lines.push("提示：将己方 X25519 私钥（64 位 Hex）填入「密钥 / 口令 / 种子」参数框后重新执行，即可派生 32 字节共享密钥。");
  }
  return lines.join("\n");
}

// ============================================================
// Mode 4: base64v1 — v1 哈吉米语（种子洗牌 Base64 + 语段装饰）
// ============================================================

/** 根据口令种子生成确定性洗牌后的 64 汉字码表。 */
export function hajimiV1Alphabet(seed) {
  const s = seed == null || String(seed) === "" ? "哈基米" : String(seed);
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  const nextRand = () => {
    hash = (hash * 9301 + 49297) % 233280;
    return hash / 233280;
  };
  const arr = Array.from(V1_BASE_ALPHABET);
  for (let i = arr.length - 1; i >= 1; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function v1Base64Encode(bytes, table) {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += table[(n >>> 18) & 63];
    out += table[(n >>> 12) & 63];
    out += has1 ? table[(n >>> 6) & 63] : V1_PAD;
    out += has2 ? table[n & 63] : V1_PAD;
  }
  return out;
}

function v1Base64Decode(b64Str, table) {
  const clean = String(b64Str == null ? "" : b64Str).replace(/\s+/g, "");
  if (clean.length === 0) return new Uint8Array(0);
  const chars = Array.from(clean);
  const rev = new Map();
  for (let i = 0; i < table.length; i++) rev.set(table[i], i);

  let padCount = 0;
  while (padCount < chars.length && chars[chars.length - 1 - padCount] === V1_PAD) {
    padCount++;
  }
  if (padCount > 2) {
    throw new Error(`v1 哈吉米语填充符「${V1_PAD}」数量过多（${padCount}）`);
  }
  if (padCount > 0 && chars.length % 4 !== 0) {
    throw new Error(`v1 哈吉米语含填充时长度须为 4 的倍数（当前 ${chars.length}）`);
  }
  const dataLen = chars.length - padCount;
  if (dataLen % 4 === 1) {
    throw new Error(`v1 哈吉米语有效码长非法（${dataLen}）`);
  }
  const vals = new Uint8Array(dataLen);
  for (let i = 0; i < dataLen; i++) {
    const v = rev.get(chars[i]);
    if (v === undefined) {
      throw new Error(`v1 哈吉米语包含无效字符：${JSON.stringify(chars[i])}`);
    }
    vals[i] = v;
  }
  const fullGroups = Math.floor(dataLen / 4);
  const rem = dataLen % 4;
  const outLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const out = new Uint8Array(outLen);
  let o = 0;
  for (let i = 0; i < fullGroups * 4; i += 4) {
    const n = (vals[i] << 18) | (vals[i + 1] << 12) | (vals[i + 2] << 6) | vals[i + 3];
    out[o++] = (n >>> 16) & 0xff;
    out[o++] = (n >>> 8) & 0xff;
    out[o++] = n & 0xff;
  }
  if (rem === 2) {
    const n = (vals[fullGroups * 4] << 18) | (vals[fullGroups * 4 + 1] << 12);
    out[o++] = (n >>> 16) & 0xff;
  } else if (rem === 3) {
    const n =
      (vals[fullGroups * 4] << 18) |
      (vals[fullGroups * 4 + 1] << 12) |
      (vals[fullGroups * 4 + 2] << 6);
    out[o++] = (n >>> 16) & 0xff;
    out[o++] = (n >>> 8) & 0xff;
  }
  return out;
}

/** v1 哈吉米语编码（支持传入 seed 字符串或 { seed/key, decorate }）。 */
export function hajimiV1Encode(text, opts = {}) {
  const o = typeof opts === "string" ? { seed: opts } : opts || {};
  const seed = o.seed != null && o.seed !== "" ? o.seed : o.key || "哈基米";
  const decorate = o.decorate || "on";
  if (decorate !== "on" && decorate !== "off") {
    throw new Error(`不支持的装饰选项：${decorate}（合法值：on / off）`);
  }
  const table = hajimiV1Alphabet(seed);
  const bytes = te.encode(String(text == null ? "" : text));
  const b64 = v1Base64Encode(bytes, table);
  if (decorate === "off" || b64.length === 0) return b64;

  const b64Chars = Array.from(b64);
  const chunks = [];
  let idx = 0;
  while (idx < b64Chars.length) {
    const size = 4 + randInt(4); // [4, 7]
    chunks.push(b64Chars.slice(idx, idx + size).join(""));
    idx += size;
  }

  let prevPunct = "";
  const parts = [];
  for (let i = 0; i < chunks.length; i++) {
    const prefix = V1_DECORATIONS[randInt(V1_DECORATIONS.length)];
    const suffix = V1_DECORATIONS[randInt(V1_DECORATIONS.length)];
    let punct;
    if (i === chunks.length - 1) {
      punct = "。";
    } else {
      const disallowStop = prevPunct === "？" || prevPunct === "。";
      const nextIsLast = i === chunks.length - 2;
      const candidates = V1_PUNCTS.filter((p) => {
        if (disallowStop && (p === "？" || p === "。")) return false;
        if (nextIsLast && (p === "？" || p === "。")) return false;
        return true;
      });
      punct = candidates[randInt(candidates.length)];
    }
    prevPunct = punct;
    parts.push(`${prefix}${chunks[i]}${suffix}${punct}`);
  }
  return parts.join("");
}

/** v1 哈吉米语解码（自动识别装饰语段或裸 Base64 码流；"哈" → "哈气！"）。 */
export function hajimiV1Decode(text, opts = {}) {
  const o = typeof opts === "string" ? { seed: opts } : opts || {};
  const seed = o.seed != null && o.seed !== "" ? o.seed : o.key || "哈基米";
  const trimmed = String(text == null ? "" : text).trim();
  if (trimmed === "哈") return "哈气！";
  if (trimmed === "") return "";

  const compact = trimmed.replace(/\s+/g, "");
  const matches = [];
  V1_DECO_RE.lastIndex = 0;
  let m;
  while ((m = V1_DECO_RE.exec(compact)) !== null) {
    matches.push(m[2]);
  }
  const b64 = matches.length > 0 ? matches.join("") : compact;
  const table = hajimiV1Alphabet(seed);
  const bytes = v1Base64Decode(b64, table);
  return decodeStrictUtf8(bytes, "v1 哈吉米语解码结果");
}

// ============================================================
// 自动识别（detect）
// ============================================================

/** 识别哈基密文（v2 哈基密语 / 哈基密密语 / 哈基密钥，或 v1 装饰语段），返回 0..1 置信度。 */
export function hajimiDetect(text) {
  if (typeof text !== "string") return 0;
  const compact = text.replace(/\s+/g, "");
  if (compact.length < 4) return 0;

  // v2 协议前缀校验：前缀匹配且剥离后全部字符均属于 256 汉字码表
  let v2Score = 0;
  if (compact.startsWith(V2_PREFIX_ZLIB)) v2Score = 0.95;
  else if (compact.startsWith(V2_PREFIX_KEY)) v2Score = 0.95;
  else if (compact.startsWith(V2_PREFIX_PLAIN)) v2Score = 0.93;

  if (v2Score > 0) {
    const stripped = stripHajimiV2(compact);
    if (stripped.length === 0) return 0;
    for (const ch of stripped) {
      if (!V2_DECODE_MAP.has(ch)) return 0;
    }
    return v2Score;
  }

  // v1 装饰语段校验：整段由 (装饰词)(1..10 有效 v1 字符)(装饰词)([，；？。]) 组成
  V1_DECO_RE.lastIndex = 0;
  let matchedLen = 0;
  let matchCount = 0;
  let allValidChars = true;
  let m;
  while ((m = V1_DECO_RE.exec(compact)) !== null) {
    matchCount++;
    matchedLen += m[0].length;
    for (const ch of m[2]) {
      if (!V1_CHAR_SET.has(ch)) {
        allValidChars = false;
        break;
      }
    }
    if (!allValidChars) break;
  }
  if (matchCount > 0 && allValidChars && matchedLen === compact.length) {
    return 0.88;
  }

  return 0;
}

// ============================================================
// op 统一入口（encode / decode）与注册
// ============================================================

async function hajimiOpEncode(text, p = {}) {
  const mode = (p && p.mode) || "aead";
  const key = p && p.key != null ? String(p.key) : "";
  const compress = (p && p.compress) || "auto";
  const decorate = (p && p.decorate) || "on";
  const keyFormat = (p && p.keyFormat) || "auto";

  if (mode === "aead") {
    return hajimiAeadEncrypt(text, key, { compress, keyFormat });
  }
  if (mode === "codec") {
    return hajimiCodecEncode(text, { compress, decorate });
  }
  if (mode === "keyExchange") {
    const info = await hajimiKeyBundleGenerate(key);
    return formatKeyBundleOutput(info);
  }
  if (mode === "base64v1") {
    return hajimiV1Encode(text, { key, decorate });
  }
  throw new Error(`不支持的模式：${mode}（合法值：aead / codec / keyExchange / base64v1）`);
}

async function hajimiOpDecode(text, p = {}) {
  const mode = (p && p.mode) || "aead";
  const key = p && p.key != null ? String(p.key) : "";
  const compress = (p && p.compress) || "auto";
  const keyFormat = (p && p.keyFormat) || "auto";

  if (mode === "aead") {
    return hajimiAeadDecrypt(text, key, { keyFormat });
  }
  if (mode === "codec") {
    return hajimiCodecDecode(text, { compress });
  }
  if (mode === "keyExchange") {
    const res = await hajimiKeyBundleVerify(text, key);
    return formatKeyVerifyOutput(res);
  }
  if (mode === "base64v1") {
    return hajimiV1Decode(text, { key });
  }
  throw new Error(`不支持的模式：${mode}（合法值：aead / codec / keyExchange / base64v1）`);
}

register({
  id: "hajimiCipher",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  actionModes: [
    { when: { mode: "codec" }, actionKind: "codec", verbs: { encode: "encode", decode: "decode" } },
    { when: { mode: "keyExchange" }, actionKind: "generate", verbs: { encode: "generateKeyPair", decode: "verify" } },
    { when: { mode: "base64v1" }, actionKind: "codec", verbs: { encode: "encode", decode: "decode" } },
  ],
  tags: ["domain:cryptography", "domain:encoding", "purpose:confidentiality", "data:text"],
  cat: "cn",
  name: "哈基密文（哈基密语加密器）",
  desc: "真正的哈基密语加密协议（区别于纯混淆的哈基米三进制）：v2 模式采用 RFC 8439 ChaCha20-Poly1305 AEAD 认证加密 + 自动 zlib 压缩 + 256 汉字字节映射与哈基米装饰，并支持 X25519 + Ed25519 密钥交换与签名防篡改；兼容 v1 哈吉米语种子洗牌 Base64",
  params: [
    {
      key: "mode",
      label: "模式",
      type: "select",
      default: "aead",
      options: [
        { value: "aead", label: "v2 端到端加密（ChaCha20-Poly1305）" },
        { value: "codec", label: "v2 裸字节编解码（256汉字表）" },
        { value: "keyExchange", label: "v2 密钥交换（X25519 + Ed25519）" },
        { value: "base64v1", label: "v1 哈吉米语（种子洗牌 Base64）" },
      ],
    },
    {
      sensitive: true,
      key: "key",
      label: "密钥 / 口令 / 种子",
      type: "text",
      default: "",
      placeholder: "AEAD 填 64 位 Hex 密钥或口令；密钥交换填己方 X25519 私钥(留空随机)；v1 填种子",
    },
    {
      key: "compress",
      label: "压缩策略",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动（压缩更短才启用）" },
        { value: "on", label: "强制 zlib 压缩（哈基密密语）" },
        { value: "off", label: "不压缩（哈基密语）" },
      ],
    },
    {
      key: "decorate",
      label: "哈基米装饰",
      type: "select",
      default: "on",
      options: [
        { value: "on", label: "带前缀与装饰词（默认）" },
        { value: "off", label: "纯码流不装饰（codec / v1）" },
      ],
    },
    {
      key: "keyFormat",
      label: "AEAD 密钥格式",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动（64位Hex直用，其余SHA-256派生）" },
        { value: "hex", label: "严格 64 位 Hex（32B 原始密钥）" },
        { value: "passphrase", label: "口令（SHA-256 派生 32B）" },
      ],
    },
  ],
  encode: hajimiOpEncode,
  decode: hajimiOpDecode,
  detect: hajimiDetect,
});
