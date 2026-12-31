/*
 * encodingLengthHint.js — 四向实时编码互转与字节长度算法匹配（纯函数，零 UI/DOM 依赖）。
 *
 * 提供：
 *   1. convertFourEncodings(value, fromFormat): UTF-8 / Hex / Base64 / 8-bit Binary 四向无损同步，
 *      显式识别非法 UTF-8 原始字节并给出清晰告警及 \xNN 无损转义。
 *   2. matchAlgorithmsByByteLength(byteLen): 按 hash / symmetric / asymmetric / mac_tag 分组返回
 *      候选算法，严格区分「输出/密钥位长 (outputOrKeyBits)」与「碰撞/安全强度 (securityStrengthBits)」，
 *      并为国密算法（SM2 / SM3 / SM4 / SM9 / ZUC）标注 isGm: true。
 */
import { hexToBytes, bytesToHex, bytesToB64, decodeUtf8Lossless, bytesToEscapedText } from "./bytesIo.js";

const TE = new TextEncoder();

const ALPHABET_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_IDX = (() => {
  const lut = new Int16Array(256).fill(-1);
  for (let i = 0; i < ALPHABET_B64.length; i++) lut[ALPHABET_B64.charCodeAt(i)] = i;
  return lut;
})();

function decodeBase64Strict(raw) {
  const s = String(raw ?? "").replace(/\s+/g, "");
  if (!s) return new Uint8Array(0);
  const eq = s.indexOf("=");
  if (eq >= 0 && !/^=+$/.test(s.slice(eq))) {
    throw new Error("Base64 非法：'=' 只能出现在末尾填充位");
  }
  const core = s.replace(/=+$/, "");
  if (core.length % 4 === 1) {
    throw new Error(`Base64 长度非法（去填充后 mod 4 = 1，共 ${core.length} 字符）`);
  }
  for (let i = 0; i < core.length; i++) {
    let ch = core.charCodeAt(i);
    if (ch === 45) ch = 43;
    else if (ch === 95) ch = 47;
    if (ch >= 256 || B64_IDX[ch] < 0) {
      throw new Error(`Base64 含非法字符：${JSON.stringify(core[i])}`);
    }
  }
  const normalized = core.replace(/-/g, "+").replace(/_/g, "/");
  const pad = (4 - (normalized.length % 4)) % 4;
  const bin = atob(normalized + "=".repeat(pad));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeHexStrict(raw) {
  const s = String(raw ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) return new Uint8Array(0);
  return hexToBytes(s);
}

function decodeBin8Strict(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return new Uint8Array(0);
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  let bits = "";
  for (const tok of tokens) {
    bits += tok.replace(/^0b/i, "").replace(/_/g, "");
  }
  if (!bits) return new Uint8Array(0);
  if (!/^[01]+$/.test(bits)) {
    throw new Error("二进制输入只能包含 0 / 1（允许空格、逗号、下划线及 0b 前缀）");
  }
  if (bits.length % 8 !== 0) {
    throw new Error(`8 位二进制长度必须为 8 的倍数（当前 ${bits.length} 位）`);
  }
  const out = new Uint8Array(bits.length / 8);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  return out;
}

function bytesToBin8(bytes, spaced = true) {
  const arr = [];
  for (let i = 0; i < bytes.length; i++) {
    arr.push(bytes[i].toString(2).padStart(8, "0"));
  }
  return spaced ? arr.join(" ") : arr.join("");
}

/**
 * 在 UTF-8 / Hex / Base64 / 8-bit Binary 四种表示之间执行无损互转。
 * 对非 UTF-8 原始字节保留 exact bytes，绝不用 U+FFFD 静默损坏，而是产出清晰告警与 \xNN 转义。
 */
export function convertFourEncodings(value, fromFormat = "utf8") {
  const fmt = String(fromFormat || "utf8").trim().toLowerCase();
  let bytes;
  if (value instanceof Uint8Array && (fmt === "bytes" || fmt === "raw")) {
    bytes = new Uint8Array(value);
  } else if (fmt === "utf8") {
    bytes = TE.encode(String(value ?? ""));
  } else if (fmt === "hex") {
    bytes = decodeHexStrict(value);
  } else if (fmt === "base64") {
    bytes = decodeBase64Strict(value);
  } else if (fmt === "bin8") {
    bytes = decodeBin8Strict(value);
  } else {
    throw new Error(`不支持的编码格式：${fromFormat}（合法：utf8 / hex / base64 / bin8）`);
  }

  const utf8Check = decodeUtf8Lossless(bytes);
  const utf8Escaped = bytesToEscapedText(bytes);
  const warnings = [];
  if (!utf8Check.ok) {
    warnings.push(
      `非 UTF-8 原始字节序列：无法无损解码为 UTF-8 文本（${utf8Check.reason}）；` +
      `已保留精确字节并展示 \\xNN 无损转义，切勿从 UTF-8 文本视图复制二进制数据。`
    );
  }

  return {
    sourceFormat: fmt,
    bytes,
    byteLen: bytes.length,
    bitLen: bytes.length * 8,
    isValidUtf8: utf8Check.ok,
    utf8: utf8Check.ok ? utf8Check.text : null,
    utf8Escaped,
    utf8Display: utf8Check.ok ? utf8Check.text : utf8Escaped,
    hex: bytesToHex(bytes),
    hexSpaced: bytesToHex(bytes, { space: true }),
    base64: bytesToB64(bytes),
    bin8: bytesToBin8(bytes, true),
    bin8Compact: bytesToBin8(bytes, false),
    warning: warnings[0] || null,
    warnings,
  };
}

// 算法长度画像表：严格区分 outputOrKeyBits 与 securityStrengthBits（遵循 NIST SP 800-57 & GB/T 标准）
export const BYTE_LENGTH_CATALOG = Object.freeze({
  4: {
    hash: [
      { id: "crc32", name: "CRC32 / CRC-32C / Adler-32", role: "checksum", outputOrKeyBits: 32, securityStrengthBits: 0, collisionBits: 0, strengthBasis: "non_cryptographic_checksum", isGm: false, standard: "IEEE 802.3 / RFC 1950", note: "32 位非加密校验和，无抗碰撞安全性" },
    ],
    mac_tag: [
      { id: "zuc_eia3", name: "ZUC-128 EIA3 MAC", role: "mac_tag", outputOrKeyBits: 32, securityStrengthBits: 32, strengthBasis: "mac_tag_forgery_bound", isGm: true, standard: "GM/T 0001.3-2012 / 3GPP", note: "32 位完整性认证码（3GPP LTE/国密 ZUC-128 完整性）" },
    ],
  },
  8: {
    hash: [
      { id: "crc64", name: "CRC-64 / FNV-1a-64 / SipHash-2-4 (64-bit)", role: "checksum", outputOrKeyBits: 64, securityStrengthBits: 0, collisionBits: 0, strengthBasis: "non_cryptographic_or_short_output", isGm: false, standard: "ECMA-182 / FNV", note: "64 位校验/非加密哈希（生日碰撞仅 32 位）" },
    ],
    symmetric: [
      { id: "des_key", name: "DES 密钥", role: "key", outputOrKeyBits: 64, securityStrengthBits: 56, strengthBasis: "56_effective_key_bits_broken", broken: true, isGm: false, standard: "FIPS 46-3 (已废止)", note: "8 字节含 8 位奇偶校验位，有效密钥仅 56 位，已不安全" },
      { id: "block_64", name: "DES / 3DES / Blowfish / TEA 单分组或 IV", role: "block_or_iv", outputOrKeyBits: 64, securityStrengthBits: 32, strengthBasis: "birthday_block_collision_n_div_2", isGm: false, standard: "Sweet32 警告", note: "64 位分组大小限制单密钥安全数据量（2^32 块生日界）" },
      { id: "chacha_nonce64", name: "ChaCha20 / Salsa20 原始 64-bit Nonce", role: "iv_nonce", outputOrKeyBits: 64, securityStrengthBits: 64, strengthBasis: "nonce_uniqueness", isGm: false, standard: "Bernstein Salsa20/ChaCha", note: "8 字节原始 nonce（IETF RFC 8439 ChaCha20 使用 12 字节）" },
    ],
    mac_tag: [
      { id: "zuc256_mac64", name: "ZUC-256 MAC-64", role: "mac_tag", outputOrKeyBits: 64, securityStrengthBits: 64, strengthBasis: "mac_tag_forgery_bound", isGm: true, standard: "ZUC-256 v1.1 (3GPP)", note: "ZUC-256 64 位认证标签" },
      { id: "siphash64", name: "SipHash-2-4 Tag", role: "mac_tag", outputOrKeyBits: 64, securityStrengthBits: 64, strengthBasis: "prf_mac_output_bits", isGm: false, standard: "SipHash Spec", note: "64 位短消息 PRF/MAC 标签" },
    ],
  },
  12: {
    symmetric: [
      { id: "sm4_gcm_iv", name: "SM4-GCM / ZUC-GXM / ZUC-MUR 推荐 Nonce (96-bit)", role: "iv_nonce", outputOrKeyBits: 96, securityStrengthBits: 96, strengthBasis: "nonce_uniqueness", isGm: true, standard: "RFC 8998 / GM/T 0001.4-2024", note: "96 位 AEAD 标准随机/计数器 Nonce，避免多步 GHASH 推导" },
      { id: "aead_iv96", name: "AES-GCM / ChaCha20-Poly1305 标准 Nonce (96-bit)", role: "iv_nonce", outputOrKeyBits: 96, securityStrengthBits: 96, strengthBasis: "nonce_uniqueness", isGm: false, standard: "NIST SP 800-38D / RFC 8439", note: "96 位 GCM/ChaCha20-Poly1305 标准 Nonce" },
    ],
    mac_tag: [
      { id: "hmac_sha1_96", name: "HMAC-SHA-1-96 / AES-GCM-96 Tag", role: "mac_tag", outputOrKeyBits: 96, securityStrengthBits: 96, strengthBasis: "truncated_mac_tag", isGm: false, standard: "RFC 2404 / SP 800-38D", note: "96 位截断认证标签" },
    ],
  },
  16: {
    hash: [
      { id: "md5", name: "MD5", role: "digest", outputOrKeyBits: 128, securityStrengthBits: 0, collisionBits: 64, strengthBasis: "collision_broken_birthday_64", broken: true, isGm: false, standard: "RFC 1321 (抗碰撞已攻破)", note: "128 位输出；理论生日碰撞 64 位，实测碰撞复杂度 < 2^18，仅用于校验" },
      { id: "md4", name: "MD4 / NTLM / RIPEMD-128 / BLAKE2s-128", role: "digest", outputOrKeyBits: 128, securityStrengthBits: 64, collisionBits: 64, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "RFC 1320 / RFC 7693", note: "128 位摘要（MD4 已攻破；BLAKE2s-128 碰撞强度 64 位）" },
    ],
    symmetric: [
      { id: "sm4_key", name: "SM4 密钥 / CBC-CTR-CFB-OFB 初始向量 (128-bit)", role: "key_or_iv", outputOrKeyBits: 128, securityStrengthBits: 128, strengthBasis: "symmetric_key_bits", isGm: true, standard: "GB/T 32907-2016", note: "国密分组密码 SM4：128 位密钥与 128 位分组（安全强度 128 位）" },
      { id: "zuc128_key", name: "ZUC-128 密钥 / IV", role: "key_or_iv", outputOrKeyBits: 128, securityStrengthBits: 128, strengthBasis: "symmetric_key_bits", isGm: true, standard: "GM/T 0001.1-2012", note: "祖冲之流密码 ZUC-128：128 位密钥与 128 位 IV" },
      { id: "aes128_key", name: "AES-128 密钥 / AES 128-bit 分组或 IV", role: "key_or_iv", outputOrKeyBits: 128, securityStrengthBits: 128, strengthBasis: "symmetric_key_bits", isGm: false, standard: "FIPS 197", note: "128 位对称密钥或分组大小（128 位安全强度）" },
      { id: "des3_2key", name: "3DES 2-Key TDEA (K1, K2)", role: "key", outputOrKeyBits: 128, securityStrengthBits: 80, strengthBasis: "meet_in_the_middle_legacy", broken: true, isGm: false, standard: "NIST SP 800-67 (已弃用)", note: "128 位原始字节含奇偶位，有效密钥 112 位，中间相遇攻击下强度 ≤ 80 位" },
    ],
    mac_tag: [
      { id: "sm4_aead_tag", name: "SM4-GCM / SM4-CCM / SM4-CMAC / ZUC-GXM / ZUC-MUR Tag", role: "mac_tag", outputOrKeyBits: 128, securityStrengthBits: 128, strengthBasis: "aead_mac_tag_bits", isGm: true, standard: "RFC 8998 / GM/T 0001.4-2024", note: "128 位完整 AEAD/CMAC 认证标签（全强度 128 位）" },
      { id: "aes_gcm_tag", name: "AES-GCM / ChaCha20-Poly1305 / AES-CMAC Tag", role: "mac_tag", outputOrKeyBits: 128, securityStrengthBits: 128, strengthBasis: "aead_mac_tag_bits", isGm: false, standard: "SP 800-38D / RFC 8439", note: "128 位认证标签（与 128 位对称安全对齐）" },
    ],
  },
  20: {
    hash: [
      { id: "sha1", name: "SHA-1", role: "digest", outputOrKeyBits: 160, securityStrengthBits: 0, collisionBits: 80, strengthBasis: "collision_broken_shattered", broken: true, isGm: false, standard: "FIPS 180-4 (碰撞已攻破)", note: "160 位输出；理论生日界 80 位，已被 SHAttered 实际碰撞攻破（< 2^64）" },
      { id: "ripemd160", name: "RIPEMD-160", role: "digest", outputOrKeyBits: 160, securityStrengthBits: 80, collisionBits: 80, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "ISO/IEC 10118-3", note: "160 位输出对应 80 位抗碰撞强度（原像强度 160 位）" },
      { id: "blake2_160", name: "BLAKE2b-160 / BLAKE2s-160 / HAS-160", role: "digest", outputOrKeyBits: 160, securityStrengthBits: 80, collisionBits: 80, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "RFC 7693", note: "160 位输出对应 80 位抗碰撞强度" },
    ],
    mac_tag: [
      { id: "hmac_sha1", name: "HMAC-SHA-1", role: "mac_tag", outputOrKeyBits: 160, securityStrengthBits: 160, strengthBasis: "prf_mac_security", isGm: false, standard: "RFC 2104 / FIPS 198-1", note: "160 位 HMAC 标签（HMAC 依赖 PRF 性质而非碰撞抗性，目前仍具较高认证安全）" },
    ],
  },
  24: {
    symmetric: [
      { id: "aes192_key", name: "AES-192 / Camellia-192 / ARIA-192 密钥", role: "key", outputOrKeyBits: 192, securityStrengthBits: 192, strengthBasis: "symmetric_key_bits", isGm: false, standard: "FIPS 197 / RFC 3713", note: "192 位对称密钥（安全强度 192 位）" },
      { id: "des3_3key", name: "3DES 3-Key TDEA (K1, K2, K3)", role: "key", outputOrKeyBits: 192, securityStrengthBits: 112, strengthBasis: "3key_tdea_mitm_112", isGm: false, standard: "NIST SP 800-67 / SP 800-57", note: "192 位原始字节含 24 位奇偶校验（168 有效位），中间相遇下安全强度仅 112 位" },
      { id: "xchacha20_nonce", name: "XChaCha20 / XSalsa20 扩展 Nonce", role: "iv_nonce", outputOrKeyBits: 192, securityStrengthBits: 192, strengthBasis: "nonce_uniqueness", isGm: false, standard: "NaCl / libsodium", note: "24 字节扩展随机 Nonce，适合高并发无状态随机生成" },
    ],
  },
  28: {
    hash: [
      { id: "sha224", name: "SHA-224 / SHA-512/224", role: "digest", outputOrKeyBits: 224, securityStrengthBits: 112, collisionBits: 112, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "FIPS 180-4", note: "224 位摘要输出 ≠ 224 位碰撞强度：抗碰撞强度为 112 位，原像强度 224 位" },
      { id: "sha3_224", name: "SHA3-224 / Keccak-224", role: "digest", outputOrKeyBits: 224, securityStrengthBits: 112, collisionBits: 112, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "FIPS 202", note: "224 位海绵摘要（抗碰撞 112 位 / 原像 224 位）" },
    ],
    asymmetric: [
      { id: "p224_scalar", name: "NIST P-224 (secp224r1) 私钥 / 坐标", role: "private_key_or_coord", outputOrKeyBits: 224, securityStrengthBits: 112, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "FIPS 186-5 / SEC 2", note: "224 位素域椭圆曲线标量（ECDLP 抗性约 112 位）" },
    ],
    mac_tag: [
      { id: "hmac_sha224", name: "HMAC-SHA-224", role: "mac_tag", outputOrKeyBits: 224, securityStrengthBits: 224, strengthBasis: "prf_mac_security", isGm: false, standard: "RFC 4231", note: "224 位完整 HMAC-SHA-224 认证标签" },
    ],
  },
  32: {
    hash: [
      { id: "sm3", name: "SM3", role: "digest", outputOrKeyBits: 256, securityStrengthBits: 128, collisionBits: 128, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: true, standard: "GB/T 32905-2016", note: "256 位国密摘要：输出长度 256 bit，抗碰撞安全强度 128 bit（生日界），原像 256 bit" },
      { id: "sha256", name: "SHA-256 / SHA-512/256", role: "digest", outputOrKeyBits: 256, securityStrengthBits: 128, collisionBits: 128, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "FIPS 180-4", note: "256 位输出；按 NIST SP 800-57 抗碰撞强度为 128 bit（切勿把 256 位输出误称 256 位安全强度）" },
      { id: "sha3_256", name: "SHA3-256 / Keccak-256", role: "digest", outputOrKeyBits: 256, securityStrengthBits: 128, collisionBits: 128, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "FIPS 202", note: "256 位海绵结构摘要（抗碰撞 128 bit / 原像 256 bit）" },
      { id: "blake2_3", name: "BLAKE2s-256 / BLAKE2b-256 / BLAKE3 / Streebog-256", role: "digest", outputOrKeyBits: 256, securityStrengthBits: 128, collisionBits: 128, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "RFC 7693 / BLAKE3 / RFC 6986", note: "256 位现代哈希摘要（抗碰撞 128 bit）" },
    ],
    symmetric: [
      { id: "zuc256_key", name: "ZUC-256 密钥", role: "key", outputOrKeyBits: 256, securityStrengthBits: 256, strengthBasis: "symmetric_key_bits", isGm: true, standard: "ZUC-256 v1.1 / GM/T 0001.4-2024", note: "国密 ZUC-256 256 位流密码密钥（256 位对称安全强度）" },
      { id: "aes256_chacha20", name: "AES-256 / ChaCha20 / Salsa20 密钥", role: "key", outputOrKeyBits: 256, securityStrengthBits: 256, strengthBasis: "symmetric_key_bits", isGm: false, standard: "FIPS 197 / RFC 8439", note: "256 位对称密钥（经典 256 位 / Grover 后 128 位量子搜索边界）" },
    ],
    asymmetric: [
      { id: "sm2_priv", name: "SM2 (sm2p256v1) 私钥 d / 单坐标 / 签名分量 r 或 s", role: "private_key_or_scalar", outputOrKeyBits: 256, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: true, standard: "GB/T 32918.2/5", note: "256 位 SM2 曲线标量，ECDLP 安全强度 128 位" },
      { id: "sm9_scalar", name: "SM9 (BN256) 主私钥 / 群阶标量", role: "private_key_or_scalar", outputOrKeyBits: 256, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635-2020", note: "256 位 BN256 标量（双线性配对下安全强度约 110–128 位）" },
      { id: "ec256_ed25519", name: "P-256 / secp256k1 / Ed25519 / X25519 密钥或坐标", role: "key_or_scalar", outputOrKeyBits: 256, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "FIPS 186-5 / RFC 8032 / RFC 7748", note: "256 位椭圆曲线私钥、坐标或 Ed25519/X25519 公钥（128 位强度）" },
    ],
    mac_tag: [
      { id: "hmac_sm3", name: "HMAC-SM3", role: "mac_tag", outputOrKeyBits: 256, securityStrengthBits: 256, strengthBasis: "prf_mac_security", isGm: true, standard: "GB/T 32905 / RFC 2104", note: "256 位 SM3 消息认证码（MAC 伪造强度随密钥可达 256 位）" },
      { id: "hmac_sha256", name: "HMAC-SHA-256 / BLAKE2s-256 Keyed / BLAKE3 Keyed", role: "mac_tag", outputOrKeyBits: 256, securityStrengthBits: 256, strengthBasis: "prf_mac_security", isGm: false, standard: "RFC 4231 / RFC 7693", note: "256 位完整 MAC 认证标签" },
    ],
  },
  33: {
    asymmetric: [
      { id: "sm2_pub_comp", name: "SM2 压缩公钥 (02/03 || x)", role: "public_key", outputOrKeyBits: 264, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: true, standard: "GB/T 32918.1 / SEC 1", note: "33 字节压缩椭圆曲线点（含 1 字节奇偶前缀 02/03）" },
      { id: "sm9_g1_comp", name: "SM9 G1 压缩点 (02/03 || x)", role: "public_key", outputOrKeyBits: 264, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635.1-2020", note: "33 字节 SM9 G1 压缩群元素" },
      { id: "ec256_pub_comp", name: "P-256 / secp256k1 压缩公钥 (02/03 || x)", role: "public_key", outputOrKeyBits: 264, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "SEC 1 v2", note: "33 字节 SEC 1 压缩公钥点" },
    ],
  },
  48: {
    hash: [
      { id: "sha384", name: "SHA-384 / SHA3-384 / BLAKE2b-384", role: "digest", outputOrKeyBits: 384, securityStrengthBits: 192, collisionBits: 192, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "FIPS 180-4 / FIPS 202 / RFC 7693", note: "384 位摘要输出（抗碰撞安全强度 192 bit，原像 384 bit）" },
    ],
    asymmetric: [
      { id: "p384_scalar", name: "NIST P-384 (secp384r1) 私钥 / 坐标", role: "private_key_or_coord", outputOrKeyBits: 384, securityStrengthBits: 192, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "FIPS 186-5", note: "384 位椭圆曲线标量（约 192 位安全强度）" },
      { id: "bls12381_g1", name: "BLS12-381 G1 压缩点 / 签名", role: "public_key_or_sig", outputOrKeyBits: 384, securityStrengthBits: 128, strengthBasis: "pairing_bls12_381", isGm: false, standard: "IETF BLS / EIP-2537", note: "48 字节压缩 G1 点（嵌入度 12 配对曲线安全强度约 128 bit）" },
    ],
    mac_tag: [
      { id: "hmac_sha384", name: "HMAC-SHA-384", role: "mac_tag", outputOrKeyBits: 384, securityStrengthBits: 384, strengthBasis: "prf_mac_security", isGm: false, standard: "RFC 4231", note: "384 位完整 HMAC 标签" },
    ],
  },
  64: {
    hash: [
      { id: "sha512", name: "SHA-512 / SHA3-512 / BLAKE2b-512 / Whirlpool / Streebog-512", role: "digest", outputOrKeyBits: 512, securityStrengthBits: 256, collisionBits: 256, strengthBasis: "collision_resistance_birthday_n_div_2", isGm: false, standard: "FIPS 180-4 / FIPS 202 / RFC 7693", note: "512 位摘要输出（抗碰撞安全强度 256 bit，原像 512 bit）" },
    ],
    symmetric: [
      { id: "xts_512", name: "AES-256-XTS 双密钥 (K1 || K2) / HMAC-SHA-512 整块密钥", role: "key", outputOrKeyBits: 512, securityStrengthBits: 256, strengthBasis: "xts_split_256_key", isGm: false, standard: "IEEE 1619 / SP 800-38E", note: "AES-256-XTS 使用两把独立 256 位密钥，整体安全强度仍为 256 位" },
    ],
    asymmetric: [
      { id: "sm2_sig_or_xy", name: "SM2 原始签名 (r || s) 或裸公钥坐标 (x || y)", role: "signature_or_pubkey", outputOrKeyBits: 512, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: true, standard: "GB/T 32918.2-2016", note: "64 字节裸 r||s 签名或无 04 前缀的公钥 x||y（128 位曲线强度）" },
      { id: "sm9_g1_raw", name: "SM9 G1 裸仿射坐标点 (x || y)", role: "public_key", outputOrKeyBits: 512, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635-2020", note: "64 字节 SM9 G1 裸坐标（无 04 前缀）" },
      { id: "ecdsa256_ed25519_sig", name: "ECDSA (P-256/secp256k1) r||s / Ed25519 签名", role: "signature_or_pubkey", outputOrKeyBits: 512, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "FIPS 186-5 / RFC 8032", note: "64 字节 256 位曲线原始签名或裸 x||y 公钥（128 位曲线强度）" },
    ],
    mac_tag: [
      { id: "hmac_sha512", name: "HMAC-SHA-512 / BLAKE2b-512 MAC", role: "mac_tag", outputOrKeyBits: 512, securityStrengthBits: 512, strengthBasis: "prf_mac_security", isGm: false, standard: "RFC 4231 / RFC 7693", note: "512 位完整 HMAC / BLAKE2b-MAC 标签" },
    ],
  },
  65: {
    asymmetric: [
      { id: "sm2_pub_uncomp", name: "SM2 非压缩公钥 (04 || x || y)", role: "public_key", outputOrKeyBits: 520, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: true, standard: "GB/T 32918.1-2016", note: "65 字节非压缩点（首字节 0x04 + 32B x + 32B y，128 位安全强度）" },
      { id: "sm9_g1_uncomp", name: "SM9 G1 非压缩点 (04 || x || y)", role: "public_key", outputOrKeyBits: 520, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635.1-2020", note: "65 字节 SM9 G1 非压缩群元素" },
      { id: "ec256_pub_uncomp", name: "NIST P-256 / secp256k1 非压缩公钥 (04 || x || y)", role: "public_key", outputOrKeyBits: 520, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "SEC 1 v2 §2.3.3", note: "65 字节 SEC 1 非压缩椭圆曲线公钥" },
    ],
  },
  96: {
    asymmetric: [
      { id: "sm9_sig_raw", name: "SM9 裸签名 (h || x_S || y_S)", role: "signature", outputOrKeyBits: 768, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635.2-2020", note: "32B h + 64B 裸 S 点（常见无 04 前缀拼接）" },
      { id: "p384_sig", name: "ECDSA P-384 原始签名 (r || s) / 裸公钥 (x || y)", role: "signature_or_pubkey", outputOrKeyBits: 768, securityStrengthBits: 192, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "FIPS 186-5", note: "96 字节 P-384 签名或裸坐标点" },
      { id: "bls12381_g2", name: "BLS12-381 G2 压缩点 / 签名", role: "public_key_or_sig", outputOrKeyBits: 768, securityStrengthBits: 128, strengthBasis: "pairing_bls12_381", isGm: false, standard: "IETF BLS", note: "96 字节压缩 G2 点（扩域 Fp2，安全强度约 128 bit）" },
    ],
  },
  97: {
    asymmetric: [
      { id: "sm2_cipher_empty", name: "SM2 空明文密文 (C1 65B || C3 32B)", role: "ciphertext", outputOrKeyBits: 776, securityStrengthBits: 128, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: true, standard: "GB/T 32918.4-2016", note: "SM2 公钥加密最短密文（97 字节为 0 字节明文）" },
      { id: "sm9_sig_uncomp", name: "SM9 签名 (h 32B || S 04||x||y 65B)", role: "signature", outputOrKeyBits: 776, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635.2-2020", note: "97 字节 SM9 标准签名（含 0x04 非压缩点前缀）" },
      { id: "p384_pub_uncomp", name: "NIST P-384 非压缩公钥 (04 || x || y)", role: "public_key", outputOrKeyBits: 776, securityStrengthBits: 192, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "SEC 1 v2", note: "97 字节 P-384 非压缩公钥" },
    ],
  },
  128: {
    asymmetric: [
      { id: "rsa_1024", name: "RSA-1024 / DSA-1024 模数 n、密文或签名", role: "modulus_or_sig", outputOrKeyBits: 1024, securityStrengthBits: 80, strengthBasis: "nfs_factoring_legacy_broken", broken: true, isGm: false, standard: "NIST SP 800-57 (已淘汰)", note: "1024 位 RSA/DH 模数对应的经典安全强度 ≤ 80 bit，已不满足现代安全要求" },
      { id: "sm9_g2_raw", name: "SM9 G2 裸点 (x0 || x1 || y0 || y1) / SM9 主加密公钥", role: "public_key", outputOrKeyBits: 1024, securityStrengthBits: 128, strengthBasis: "pairing_bn256_approx", isGm: true, standard: "GB/T 38635.1-2020", note: "128 字节 SM9 G2 扩域 Fp2 仿射坐标（无 04 前缀）" },
    ],
  },
  132: {
    asymmetric: [
      { id: "p521_sig_or_xy", name: "ECDSA P-521 原始签名 (r || s) 或裸公钥 (x || y)", role: "signature_or_pubkey", outputOrKeyBits: 1042, securityStrengthBits: 256, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "FIPS 186-5", note: "132 字节 P-521 定宽 66B×2 坐标或签名分量（约 256 位安全强度）" },
    ],
  },
  133: {
    asymmetric: [
      { id: "p521_pub_uncomp", name: "NIST P-521 非压缩公钥 (04 || x || y)", role: "public_key", outputOrKeyBits: 1064, securityStrengthBits: 256, strengthBasis: "ecdlp_pollard_rho_n_div_2", isGm: false, standard: "SEC 1 v2", note: "133 字节 P-521 非压缩公钥（1B 0x04 + 66B x + 66B y）" },
    ],
  },
  256: {
    asymmetric: [
      { id: "rsa_2048", name: "RSA-2048 / DSA-2048 / DH-2048 模数 n、密文或签名", role: "modulus_or_sig", outputOrKeyBits: 2048, securityStrengthBits: 112, strengthBasis: "nfs_factoring_sp800_57", isGm: false, standard: "RFC 8017 / NIST SP 800-57", note: "2048 位大整数模数 ≠ 2048 位安全强度：因数分解数域筛 (GNFS) 下等效对称安全强度为 112 bit" },
      { id: "sm2_cert_approx", name: "注意：256 字节常见为 RSA-2048 块；SM2 公钥为 33/65B，SM2 密文为 97+len(M) B", role: "note", outputOrKeyBits: 2048, securityStrengthBits: 128, strengthBasis: "format_distinction", isGm: true, standard: "GB/T 32918 / RFC 8017", note: "若 256 字节是 SM2 密文，对应明文约 159 字节（DER 封装约 140–155 字节）" },
    ],
  },
  384: {
    asymmetric: [
      { id: "rsa_3072", name: "RSA-3072 / DH-3072 模数 n、密文或签名", role: "modulus_or_sig", outputOrKeyBits: 3072, securityStrengthBits: 128, strengthBasis: "nfs_factoring_sp800_57", isGm: false, standard: "NIST SP 800-57", note: "3072 位 RSA/DH 等效对称安全强度为 128 bit" },
    ],
  },
  512: {
    asymmetric: [
      { id: "rsa_4096", name: "RSA-4096 / DH-4096 模数 n、密文或签名", role: "modulus_or_sig", outputOrKeyBits: 4096, securityStrengthBits: 152, strengthBasis: "nfs_factoring_sp800_57", isGm: false, standard: "RFC 8017 / NIST SP 800-57", note: "4096 位 RSA 模数等效对称安全强度约 152 bit（非 4096 bit）" },
    ],
  },
});

/**
 * 根据精确字节长度匹配候选密码学算法，按 hash / symmetric / asymmetric / mac_tag 分组返回。
 * 每个条目明确分离 outputOrKeyBits 与 securityStrengthBits，国密算法标 isGm: true。
 */
export function matchAlgorithmsByByteLength(byteLen) {
  if (!Number.isSafeInteger(byteLen) || byteLen < 0) {
    throw new Error(`字节长度必须为非负整数，收到：${byteLen}`);
  }
  const bitLen = byteLen * 8;
  const entry = BYTE_LENGTH_CATALOG[byteLen] || {};
  const cloneList = (arr) => (Array.isArray(arr) ? arr.map((x) => ({ ...x })) : []);

  const groups = {
    hash: cloneList(entry.hash),
    symmetric: cloneList(entry.symmetric),
    asymmetric: cloneList(entry.asymmetric),
    mac_tag: cloneList(entry.mac_tag),
  };

  // SM2 动态密文长度规律提示：raw C1(65B) + C3(32B) + M (>= 97B)
  if (byteLen > 97 && !groups.asymmetric.some((x) => x.id === "sm2_cipher_dynamic")) {
    groups.asymmetric.push({
      id: "sm2_cipher_dynamic",
      name: `SM2 原始密文 C1||C3||C2 (对应 ${byteLen - 97} 字节明文)`,
      role: "ciphertext",
      outputOrKeyBits: bitLen,
      securityStrengthBits: 128,
      strengthBasis: "ecdlp_pollard_rho_n_div_2",
      isGm: true,
      standard: "GB/T 32918.4-2016 / GM/T 0009-2023",
      note: `SM2 裸密文总长 = 65 + 32 + 明文长度；${byteLen} 字节对应明文 ${byteLen - 97} 字节`,
    });
  }

  const all = [...groups.hash, ...groups.symmetric, ...groups.asymmetric, ...groups.mac_tag];
  return {
    byteLen,
    bitLen,
    totalMatches: all.length,
    gmMatchesCount: all.filter((x) => x.isGm === true).length,
    groups,
  };
}
