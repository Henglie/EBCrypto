/*
 * sm2CoopAndZe.js — SM2 预处理 Z_A / e 独立计算器 与 SM2 两方协同签名协议（纯 JS，零 UI/DOM 依赖）。
 *
 * 标准与规范依据：
 *   - GB/T 32918.2-2016《信息安全技术 SM2椭圆曲线公钥密码算法 第2部分：数字签名算法》§5.5, §6.1, §7.1
 *   - GB/T 32918.5-2017《信息安全技术 SM2椭圆曲线公钥密码算法 第5部分：参数定义》附录 A.2
 *   - GB/T 32905-2016《信息安全技术 SM3密码杂凑算法》
 *   - RFC 5280 / RFC 5480（SPKI / X.509 证书公钥提取，复用 certparse.js / pemkeys.js / rsagen.js）
 *   - 两方 SM2 协同签名协议：
 *       * inv_sign（默认约定，1+d ≡ d1*d2 mod n）：
 *         P1=[d1]G, P2=[d2]G, P=[d1*d2]G - G = [d]G (d = d1*d2 - 1 mod n);
 *         s2 = d2^-1 * k3 mod n, s3 = d2^-1 * (r + k2) mod n, s = d1^-1 * (k1*s2 + s3) - r mod n
 *       * inv_key（逆份额约定，1+d ≡ (d1*d2)^-1 mod n）：
 *         P1=[d1^-1]G, P2=[d2^-1]G, P=[d1^-1*d2^-1]G - G = [d]G (d = (d1*d2)^-1 - 1 mod n);
 *         s2 = d2 * k3 mod n, s3 = d2 * (r + k2) mod n, s = d1 * (k1*s2 + s3) - r mod n
 *     两种约定均满足标准 SM2 验签方程 s(1+d) ≡ k - r*d (mod n)，并经真实 sm2Verify 自动验签闭环。
 */
import { register } from "./registry.js";
import { computeZa, sm2Verify, CURVE, ptMul, ptAdd, ptAffine, onCurve } from "./sm2.js";
import { sm3Bytes } from "./hashExt.js";
import { randomBytes as randBytes } from "./randSource.js";
import { hexToBytes, bytesToHex, bytesToB64 } from "./bytesIo.js";
import { derDecode, derEncode, derSeq, derInt, derBytesToBigint } from "./rsagen.js";
import { parsePem, oidString } from "./pemkeys.js";
import { loadCertDer } from "./certparse.js";

const TE = new TextEncoder();
const { p, a, b, n, Gx, Gy } = CURVE;

const OID_EC_PUBLIC = "1.2.840.10045.2.1";
const OID_SM2_CURVE = "1.2.156.10197.1.301";
const OID_SM2_SIGN = "1.2.156.10197.1.501";

function mod(x, m) {
  const r = x % m;
  return r < 0n ? r + m : r;
}

function egcd(x, y) {
  let oldR = x, r = y, oldS = 1n, s = 0n, oldT = 0n, t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  return [oldR, oldS, oldT];
}

function modInverse(x, m) {
  const [g, inv] = egcd(mod(x, m), m);
  if (g !== 1n) throw new Error(`模逆不存在：gcd(${x}, ${m}) = ${g}`);
  return mod(inv, m);
}

function modPow(base, exp, modulus) {
  let res = 1n;
  let cur = mod(base, modulus);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = mod(res * cur, modulus);
    cur = mod(cur * cur, modulus);
    e >>= 1n;
  }
  return res;
}

function bytesToBig(bytes) {
  let x = 0n;
  for (const c of bytes) x = (x << 8n) | BigInt(c);
  return x;
}

function bigToBytes(x, len = 32) {
  let v = mod(x, 1n << BigInt(len * 8));
  const out = new Uint8Array(len);
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function concat(...arrays) {
  let total = 0;
  for (const arr of arrays) total += arr.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const arr of arrays) {
    out.set(arr, off);
    off += arr.length;
  }
  return out;
}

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

function decodeHexClean(raw) {
  const s = String(raw ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) return new Uint8Array(0);
  return hexToBytes(s);
}

function decodeBytesByEnc(text, enc, label) {
  const mode = String(enc || "utf8").toLowerCase();
  if (mode === "utf8") return TE.encode(String(text ?? ""));
  if (mode === "hex") return decodeHexClean(text);
  if (mode === "base64") return decodeBase64Strict(text);
  throw new Error(`${label} 编码不受支持：${enc}（合法：utf8 / hex / base64）`);
}

function validateOnSm2Curve(x, y, label = "SM2 公钥") {
  if (x < 0n || x >= p || y < 0n || y >= p || !onCurve(x, y)) {
    throw new Error(`${label} 不在 sm2p256v1 曲线上`);
  }
  if (ptMul(n, [x, y])[2] !== 0n) {
    throw new Error(`${label} 不在基点子群中`);
  }
  return [x, y];
}

function decompressSm2Point(bytes) {
  if (bytes.length !== 33 || (bytes[0] !== 0x02 && bytes[0] !== 0x03)) {
    throw new Error("压缩 SM2 公钥必须为 33 字节且首字节为 0x02 或 0x03");
  }
  const x = bytesToBig(bytes.subarray(1));
  if (x >= p) throw new Error("压缩 SM2 公钥 x 坐标超出素域 p");
  const rhs = mod(x * x * x + a * x + b, p);
  // sm2p256v1 素数 p ≡ 3 (mod 4)
  let y = modPow(rhs, (p + 1n) / 4n, p);
  if (mod(y * y, p) !== rhs) {
    throw new Error("压缩 SM2 公钥无效：x 在 sm2p256v1 上无二次剩余平方根");
  }
  const wantOdd = bytes[0] & 1;
  if (Number(y & 1n) !== wantOdd) y = p - y;
  return validateOnSm2Curve(x, y, "SM2 压缩公钥");
}

function extractPointFromRawBytes(bytes, sourceHint) {
  if (bytes.length === 65 && bytes[0] === 0x04) {
    const x = bytesToBig(bytes.subarray(1, 33));
    const y = bytesToBig(bytes.subarray(33, 65));
    const [vx, vy] = validateOnSm2Curve(x, y);
    return { x: vx, y: vy, sourceFormat: sourceHint || "uncompressed-04" };
  }
  if (bytes.length === 33 && (bytes[0] === 0x02 || bytes[0] === 0x03)) {
    const [vx, vy] = decompressSm2Point(bytes);
    return { x: vx, y: vy, sourceFormat: sourceHint || "compressed-02-03" };
  }
  if (bytes.length === 64) {
    const x = bytesToBig(bytes.subarray(0, 32));
    const y = bytesToBig(bytes.subarray(32, 64));
    const [vx, vy] = validateOnSm2Curve(x, y);
    return { x: vx, y: vy, sourceFormat: sourceHint || "raw-xy-64" };
  }
  throw new Error(`无法识别 SM2 公钥字节长度（收到 ${bytes.length} 字节；支持 65B 非压缩 / 33B 压缩 / 64B x||y / SPKI / X.509）`);
}

function extractPointFromSpkiNode(spkiNode, sourceFormat) {
  if (!spkiNode || spkiNode.tag !== 0x30 || !spkiNode.children || spkiNode.children.length !== 2) {
    throw new Error("SubjectPublicKeyInfo 结构非法（期望 SEQUENCE{AlgorithmIdentifier, BIT STRING}）");
  }
  const [algNode, bitNode] = spkiNode.children;
  if (algNode.tag !== 0x30 || !algNode.children || !algNode.children[0] || algNode.children[0].tag !== 0x06 || bitNode.tag !== 0x03) {
    throw new Error("SPKI 算法标识或公钥 BIT STRING 非法");
  }
  const algOid = oidString(algNode.children[0].value);
  if (algOid !== OID_EC_PUBLIC && algOid !== OID_SM2_SIGN) {
    throw new Error(`非 EC/SM2 公钥算法 OID：${algOid}`);
  }
  const paramNode = algNode.children[1];
  if (paramNode && paramNode.tag === 0x06) {
    const curveOid = oidString(paramNode.value);
    if (curveOid !== OID_SM2_CURVE) {
      throw new Error(`证书/SPKI 曲线 OID 不是 sm2p256v1 (1.2.156.10197.1.301)，实际为 ${curveOid}`);
    }
  } else if (algOid === OID_EC_PUBLIC) {
    throw new Error("SPKI 缺少 SM2 命名曲线参数 OID (1.2.156.10197.1.301)");
  }
  if (!bitNode.value.length || bitNode.value[0] !== 0) {
    throw new Error("SPKI BIT STRING unused bits 必须为 0");
  }
  return extractPointFromRawBytes(bitNode.value.subarray(1), sourceFormat);
}

function extractPointFromX509Der(derBytes, sourceFormat) {
  const root = derDecode(derBytes);
  if (!root || root.tag !== 0x30 || !root.children || root.children.length !== 3) {
    throw new Error("X.509 证书顶层结构非法（RFC 5280 §4.1）");
  }
  const tbs = root.children[0];
  if (!tbs || tbs.tag !== 0x30 || !tbs.children || tbs.children.length < 6) {
    throw new Error("X.509 tbsCertificate 结构非法");
  }
  const idx = tbs.children[0].tag === 0xa0 ? 1 : 0;
  const spkiNode = tbs.children[idx + 5];
  return extractPointFromSpkiNode(spkiNode, sourceFormat);
}

function extractPointFromDerBytes(derBytes, hintPrefix) {
  const root = derDecode(derBytes);
  if (root.tag === 0x30 && root.children && root.children.length === 2) {
    return extractPointFromSpkiNode(root, `${hintPrefix}-spki`);
  }
  if (root.tag === 0x30 && root.children && root.children.length === 3) {
    return extractPointFromX509Der(derBytes, `${hintPrefix}-x509`);
  }
  throw new Error("无法识别 DER 公钥或证书结构");
}

/**
 * 统一解析 SM2 公钥（支持 04||x||y、压缩 02/03||x、裸 64B x||y、Base64、PEM SPKI、X.509 证书 PEM/DER 及坐标对）。
 */
export function parseSm2PublicKey(pubInput) {
  if (pubInput == null || (typeof pubInput === "string" && !pubInput.trim())) {
    throw new Error("缺少 SM2 公钥（支持 04||x||y / 02|03||x / 64B x||y / PEM SPKI / X.509 PEM|DER）");
  }
  if (pubInput instanceof Uint8Array || ArrayBuffer.isView(pubInput)) {
    const u8 = pubInput instanceof Uint8Array ? pubInput : new Uint8Array(pubInput.buffer, pubInput.byteOffset, pubInput.byteLength);
    if (u8.length > 0 && u8[0] === 0x30 && ![33, 64, 65].includes(u8.length)) {
      return formatParsedPub(extractPointFromDerBytes(u8, "der-bytes"));
    }
    try {
      return formatParsedPub(extractPointFromRawBytes(u8, "raw-bytes"));
    } catch (err) {
      if (u8.length > 0 && u8[0] === 0x30) {
        return formatParsedPub(extractPointFromDerBytes(u8, "der-bytes"));
      }
      throw err;
    }
  }
  if (typeof pubInput === "object") {
    if (pubInput.x != null && pubInput.y != null) {
      const x = typeof pubInput.x === "bigint" ? pubInput.x : BigInt("0x" + String(pubInput.x).trim().replace(/^0x/i, ""));
      const y = typeof pubInput.y === "bigint" ? pubInput.y : BigInt("0x" + String(pubInput.y).trim().replace(/^0x/i, ""));
      const [vx, vy] = validateOnSm2Curve(x, y);
      return formatParsedPub({ x: vx, y: vy, sourceFormat: "coords-object" });
    }
    throw new Error("公钥对象必须包含 x 与 y 字段");
  }

  const src = String(pubInput).trim();

  // 1. PEM（CERTIFICATE 或 PUBLIC KEY）
  if (src.includes("-----BEGIN")) {
    if (/-----BEGIN\s+CERTIFICATE-----/.test(src)) {
      const { der } = loadCertDer(src);
      return formatParsedPub(extractPointFromX509Der(der, "x509-pem"));
    }
    const { label, der } = parsePem(src);
    if (label === "PUBLIC KEY") {
      return formatParsedPub(extractPointFromSpkiNode(derDecode(der), "spki-pem"));
    }
    throw new Error(`不支持的 PEM 类型：${label}（请提供 PUBLIC KEY 或 CERTIFICATE）`);
  }

  // 2. 逗号/空格分隔的两个 32B 坐标 x,y
  const coordParts = src.split(/[\s,;]+/).filter(Boolean);
  if (coordParts.length === 2 && coordParts.every((part) => /^(?:0x)?[0-9a-fA-F]{1,64}$/.test(part))) {
    const x = BigInt("0x" + coordParts[0].replace(/^0x/i, ""));
    const y = BigInt("0x" + coordParts[1].replace(/^0x/i, ""));
    const [vx, vy] = validateOnSm2Curve(x, y);
    return formatParsedPub({ x: vx, y: vy, sourceFormat: "coords-pair" });
  }

  // 3. 十六进制（raw point 或 DER）
  const hexClean = src.replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length % 2 === 0) {
    const bytes = hexToBytes(hexClean);
    if (bytes.length > 0 && bytes[0] === 0x30 && ![33, 64, 65].includes(bytes.length)) {
      return formatParsedPub(extractPointFromDerBytes(bytes, "der-hex"));
    }
    if ([33, 64, 65].includes(bytes.length)) {
      return formatParsedPub(extractPointFromRawBytes(bytes));
    }
    return formatParsedPub(extractPointFromDerBytes(bytes, "der-hex"));
  }

  // 4. Base64（raw point 或 DER）
  const b64Bytes = decodeBase64Strict(src);
  if (b64Bytes.length > 0 && b64Bytes[0] === 0x30 && ![33, 64, 65].includes(b64Bytes.length)) {
    return formatParsedPub(extractPointFromDerBytes(b64Bytes, "der-base64"));
  }
  if ([33, 64, 65].includes(b64Bytes.length)) {
    return formatParsedPub(extractPointFromRawBytes(b64Bytes, "base64-point"));
  }
  return formatParsedPub(extractPointFromDerBytes(b64Bytes, "der-base64"));
}

function formatParsedPub({ x, y, sourceFormat }) {
  const xBytes = bigToBytes(x, 32);
  const yBytes = bigToBytes(y, 32);
  const prefix = (y & 1n) === 0n ? "02" : "03";
  return {
    x,
    y,
    xHex: bytesToHex(xBytes),
    yHex: bytesToHex(yBytes),
    uncompressedHex: "04" + bytesToHex(concat(xBytes, yBytes)),
    compressedHex: prefix + bytesToHex(xBytes),
    sourceFormat,
  };
}

/**
 * 独立计算 GB/T 32918.2-2016 Z_A 与 e = SM3(Z_A || M)。
 */
export function computeSm2Ze({
  pubkey,
  userId = "1234567812345678",
  userIdEnc = "utf8",
  message = "",
  msgEnc = "utf8",
} = {}) {
  const pub = parseSm2PublicKey(pubkey);
  const idBytes = userId instanceof Uint8Array
    ? userId
    : ArrayBuffer.isView(userId)
      ? new Uint8Array(userId.buffer, userId.byteOffset, userId.byteLength)
      : decodeBytesByEnc(userId === undefined || userId === null ? "1234567812345678" : String(userId), userIdEnc, "userId");
  const msgBytes = message instanceof Uint8Array
    ? message
    : ArrayBuffer.isView(message)
      ? new Uint8Array(message.buffer, message.byteOffset, message.byteLength)
      : decodeBytesByEnc(message, msgEnc, "message");

  const zaBytes = computeZa(idBytes, pub.x, pub.y);
  const eBytes = sm3Bytes(concat(zaBytes, msgBytes), 64, 256);
  const entlHex = bigToBytes(BigInt(idBytes.length * 8), 2);

  return {
    sourceFormat: pub.sourceFormat,
    pubX: pub.xHex,
    pubY: pub.yHex,
    pubkeyUncompressed: pub.uncompressedHex,
    pubkeyCompressed: pub.compressedHex,
    userIdBytes: idBytes.length,
    entlHex: bytesToHex(entlHex),
    messageBytes: msgBytes.length,
    zaHex: bytesToHex(zaBytes),
    zaBase64: bytesToB64(zaBytes),
    eHex: bytesToHex(eBytes),
    eBase64: bytesToB64(eBytes),
  };
}

function parseOptionalScalar(raw, label, max = n - 1n) {
  if (raw === undefined || raw === null) return null;
  const s = typeof raw === "bigint" ? raw.toString(16) : String(raw).trim();
  if (!s) return null;
  let v;
  if (/^0x/i.test(s)) {
    const clean = s.slice(2).replace(/[\s_]+/g, "");
    if (!clean || !/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`${label} Hex 格式非法`);
    v = BigInt("0x" + clean);
  } else if (/[a-fA-F]/.test(s) || (s.length >= 32 && /^[0-9a-fA-F]+$/.test(s))) {
    v = BigInt("0x" + s.replace(/[\s_]+/g, ""));
  } else if (/^\d+$/.test(s)) {
    v = BigInt(s);
  } else {
    throw new Error(`${label} 标量格式非法：期望 Hex 或十进制整数`);
  }
  if (v < 1n || v > max) {
    throw new Error(`${label} 标量越界（需满足 1 ≤ ${label} ≤ ${max === n - 1n ? "n-1" : max}）`);
  }
  return v;
}

function randomScalar(max = n - 1n, randOverride = undefined) {
  const bytes = new Uint8Array(32);
  for (let tries = 0; tries < 256; tries++) {
    bytes.set(randBytes(32, randOverride));
    const v = bytesToBig(bytes);
    if (v >= 1n && v <= max) return v;
  }
  throw new Error("SM2 随机源连续 256 次未生成有效标量");
}

function hexPtUncomp(pt) {
  return "04" + bytesToHex(concat(bigToBytes(pt[0], 32), bigToBytes(pt[1], 32)));
}

/**
 * 将 (r, s) 编码为标准 X9.62/GB/T 32918 ASN.1 DER 签名 SEQUENCE{INTEGER r, INTEGER s}。
 */
export function derEncodeSm2Sig(r, s) {
  return derEncode(derSeq(derInt(r), derInt(s)));
}

/**
 * SM2 两方协同签名协议（纯 JS，含真实 sm2Verify 自动验签闭环）。
 *
 * protocolMode:
 *   - "inv_sign" (默认，对应 1+d ≡ d1*d2 mod n):
 *       P1=[d1]G, P2=[d2]G, P=[d1*d2]G-G=[d]G (d = d1*d2 - 1 mod n)
 *       s2 = d2^-1 * k3 mod n, s3 = d2^-1 * (r + k2) mod n, s = d1^-1 * (k1*s2 + s3) - r mod n
 *   - "inv_key" (逆份额约定，对应 1+d ≡ (d1*d2)^-1 mod n):
 *       P1=[d1^-1]G, P2=[d2^-1]G, P=[d1^-1*d2^-1]G-G=[d]G (d = (d1*d2)^-1 - 1 mod n)
 *       s2 = d2 * k3 mod n, s3 = d2 * (r + k2) mod n, s = d1 * (k1*s2 + s3) - r mod n
 */
export function coopSignSm2({
  message = "",
  msgEnc = "utf8",
  userId = "1234567812345678",
  userIdEnc = "utf8",
  protocolMode = "inv_sign",
  d1: rawD1 = "",
  d2: rawD2 = "",
  k1: rawK1 = "",
  k2: rawK2 = "",
  k3: rawK3 = "",
  randOverride = undefined,
} = {}) {
  const mode = String(protocolMode || "inv_sign").trim();
  if (!["inv_sign", "inv_key"].includes(mode)) {
    throw new Error(`不支持的协同协议模式：${mode}（合法：inv_sign / inv_key）`);
  }

  const msgBytes = message instanceof Uint8Array
    ? message
    : ArrayBuffer.isView(message)
      ? new Uint8Array(message.buffer, message.byteOffset, message.byteLength)
      : decodeBytesByEnc(message, msgEnc, "message");
  const idBytes = userId instanceof Uint8Array
    ? userId
    : ArrayBuffer.isView(userId)
      ? new Uint8Array(userId.buffer, userId.byteOffset, userId.byteLength)
      : decodeBytesByEnc(userId === undefined || userId === null ? "1234567812345678" : String(userId), userIdEnc, "userId");

  const fixedD1 = parseOptionalScalar(rawD1, "d1", n - 1n);
  const fixedD2 = parseOptionalScalar(rawD2, "d2", n - 1n);
  const fixedK1 = parseOptionalScalar(rawK1, "k1", n - 1n);
  const fixedK2 = parseOptionalScalar(rawK2, "k2", n - 1n);
  const fixedK3 = parseOptionalScalar(rawK3, "k3", n - 1n);

  let d1, d2, dJoint;
  for (let tries = 0; tries < 256; tries++) {
    d1 = fixedD1 ?? randomScalar(n - 1n, randOverride);
    d2 = fixedD2 ?? randomScalar(n - 1n, randOverride);
    const prod = mod(d1 * d2, n);
    dJoint = mode === "inv_sign" ? mod(prod - 1n, n) : mod(modInverse(prod, n) - 1n, n);
    if (dJoint >= 1n && dJoint <= n - 2n) break;
    if (fixedD1 !== null && fixedD2 !== null) {
      throw new Error("协同密钥份额退化：等效联合私钥 d 超出 SM2 签名域 [1, n-2]（例如 d1*d2 ≡ 1 mod n）");
    }
    dJoint = 0n;
  }
  if (!dJoint || dJoint < 1n || dJoint > n - 2n) {
    throw new Error("无法生成有效的 SM2 协同密钥份额对");
  }

  const shareExp1 = mode === "inv_sign" ? d1 : modInverse(d1, n);
  const shareExp2 = mode === "inv_sign" ? d2 : modInverse(d2, n);
  const P1 = ptAffine(ptMul(shareExp1, [Gx, Gy]));
  const P2 = ptAffine(ptMul(shareExp2, [Gx, Gy]));
  const Pjoint = ptAffine(ptAdd(ptMul(shareExp1, [P2[0], P2[1]]), [Gx, mod(p - Gy, p), 1n]));
  const Pcheck = ptAffine(ptMul(dJoint, [Gx, Gy]));
  if (!Pjoint || !Pcheck || Pjoint[0] !== Pcheck[0] || Pjoint[1] !== Pcheck[1]) {
    throw new Error("协同联合公钥自检失败：P 与 [d]G 不一致");
  }

  const zaBytes = computeZa(idBytes, Pjoint[0], Pjoint[1]);
  const eBytes = sm3Bytes(concat(zaBytes, msgBytes), 64, 256);
  const e = bytesToBig(eBytes);

  const allKFixed = fixedK1 !== null && fixedK2 !== null && fixedK3 !== null;
  let k1, k2, k3, Q1, Q2, Q, kEff, r, s2, s3, s;
  let signed = false;

  for (let tries = 0; tries < 256; tries++) {
    k1 = fixedK1 ?? randomScalar(n - 1n, randOverride);
    k2 = fixedK2 ?? randomScalar(n - 1n, randOverride);
    k3 = fixedK3 ?? randomScalar(n - 1n, randOverride);

    Q1 = ptAffine(ptMul(k1, [Gx, Gy]));
    Q2 = ptAffine(ptMul(k2, [Gx, Gy]));
    Q = ptAffine(ptAdd(ptMul(k3, [Q1[0], Q1[1]]), [Q2[0], Q2[1], 1n]));
    if (!Q) {
      if (allKFixed) throw new Error("协同临时点 Q = [k3]Q1 + Q2 为无穷远点");
      continue;
    }

    kEff = mod(k1 * k3 + k2, n);
    r = mod(e + Q[0], n);
    if (r === 0n || mod(r + kEff, n) === 0n) {
      if (allKFixed) throw new Error("给定固定随机数导致 r = 0 或 r + k ≡ 0 (mod n)");
      continue;
    }

    const mult2 = mode === "inv_sign" ? modInverse(d2, n) : d2;
    const mult1 = mode === "inv_sign" ? modInverse(d1, n) : d1;

    s2 = mod(mult2 * k3, n);
    s3 = mod(mult2 * mod(r + k2, n), n);
    s = mod(mult1 * mod(mod(k1 * s2, n) + s3, n) - r, n);

    if (s === 0n) {
      if (allKFixed) throw new Error("给定固定随机数导致签名分量 s = 0");
      continue;
    }
    signed = true;
    break;
  }
  if (!signed) {
    throw new Error("SM2 协同签名生成失败（重试超限）");
  }

  // 强制执行真实 SM2 验签闭环
  const verified = sm2Verify(msgBytes, r, s, Pjoint[0], Pjoint[1], idBytes);
  if (!verified) {
    throw new Error("SM2 协同签名内部验签未通过");
  }

  const rHex = bytesToHex(bigToBytes(r, 32));
  const sHex = bytesToHex(bigToBytes(s, 32));
  const derBytes = derEncodeSm2Sig(r, s);
  const k3EqualsK2 = k3 === k2;

  return {
    sensitive: true,
    protocolMode: mode,
    verified,
    k3EqualsK2Warning: k3EqualsK2,
    messageBytes: msgBytes.length,
    userIdBytes: idBytes.length,
    publicInfo: {
      P1: hexPtUncomp(P1),
      P2: hexPtUncomp(P2),
      P: hexPtUncomp(Pjoint),
      Px: bytesToHex(bigToBytes(Pjoint[0], 32)),
      Py: bytesToHex(bigToBytes(Pjoint[1], 32)),
      PCompressed: ((Pjoint[1] & 1n) === 0n ? "02" : "03") + bytesToHex(bigToBytes(Pjoint[0], 32)),
      zaHex: bytesToHex(zaBytes),
      eHex: bytesToHex(eBytes),
      Q1: hexPtUncomp(Q1),
      Q2: hexPtUncomp(Q2),
      Q: hexPtUncomp(Q),
      r: rHex,
      s2: bytesToHex(bigToBytes(s2, 32)),
      s3: bytesToHex(bigToBytes(s3, 32)),
      s: sHex,
      signatureHex: rHex + sHex,
      signatureDerHex: bytesToHex(derBytes),
      signatureBase64: bytesToB64(concat(bigToBytes(r, 32), bigToBytes(s, 32))),
    },
    secretShares: {
      d1: bytesToHex(bigToBytes(d1, 32)),
      d2: bytesToHex(bigToBytes(d2, 32)),
      k1: bytesToHex(bigToBytes(k1, 32)),
      k2: bytesToHex(bigToBytes(k2, 32)),
      k3: bytesToHex(bigToBytes(k3, 32)),
      equivalentK: bytesToHex(bigToBytes(kEff, 32)),
      equivalentD: bytesToHex(bigToBytes(dJoint, 32)),
    },
  };
}

function rawBytesOrNull(p, text) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  const u8 = b instanceof Uint8Array ? b : new Uint8Array(b);
  const t = TE.encode(String(text ?? ""));
  if (u8.length === t.length) {
    let same = true;
    for (let i = 0; i < u8.length; i++) if (u8[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return u8;
}

function formatZeReport(res) {
  const lines = [
    "SM2 预处理摘要 Z_A / e 计算结果（GB/T 32918.2-2016 §5.5）",
    `公钥来源格式   : ${res.sourceFormat}`,
    `公钥 P (04||x||y): ${res.pubkeyUncompressed}`,
    `公钥 P (压缩)  : ${res.pubkeyCompressed}`,
    `ID_A 长度      : ${res.userIdBytes} 字节（ENTL_A = 0x${res.entlHex}）`,
    `消息 M 长度    : ${res.messageBytes} 字节`,
    "",
    `Z_A (Hex)      : ${res.zaHex}`,
    `Z_A (Base64)   : ${res.zaBase64}`,
    `e = SM3(ZA||M) : ${res.eHex}`,
    `e   (Base64)   : ${res.eBase64}`,
  ];
  return lines.join("\n");
}

function formatCoopReport(res) {
  const pub = res.publicInfo;
  const sec = res.secretShares;
  const modeDesc = res.protocolMode === "inv_sign"
    ? "inv_sign（1+d ≡ d1·d2 mod n，s2 = d2⁻¹·k3，s3 = d2⁻¹·(r+k2)，s = d1⁻¹·(k1·s2+s3)-r）"
    : "inv_key（1+d ≡ (d1·d2)⁻¹ mod n，P1=[d1⁻¹]G，P2=[d2⁻¹]G，s2=d2·k3，s3=d2·(r+k2)，s=d1·(k1·s2+s3)-r）";
  const lines = [
    "SM2 两方协同签名协议执行与自动验签报告（GB/T 32918.2-2016）",
    `协议约定 : ${modeDesc}`,
    `自动验签 : ${res.verified ? "✓ SM2 验签通过（真实 sm2Verify([d]G == P)）" : "✗ 验签失败"}`,
  ];
  if (res.k3EqualsK2Warning) {
    lines.push("⚠ 安全告警：检测到 k3 == k2！服务端响应 s3 - s2 将泄露 d2（s3 - s2 ≡ d2⁻¹·r 或 d2·r）。");
  }
  lines.push(
    "",
    "[公开参数与协同点]",
    `P1               : ${pub.P1}`,
    `P2               : ${pub.P2}`,
    `联合公钥 P (04)  : ${pub.P}`,
    `联合公钥 P (压缩): ${pub.PCompressed}`,
    `Z_A              : ${pub.zaHex}`,
    `摘要 e           : ${pub.eHex}`,
    `Q1 = [k1]G       : ${pub.Q1}`,
    `Q2 = [k2]G       : ${pub.Q2}`,
    `Q = [k3]Q1 + Q2  : ${pub.Q}`,
    "",
    "[中间响应与最终签名]",
    `s2               : ${pub.s2}`,
    `s3               : ${pub.s3}`,
    `r                : ${pub.r}`,
    `s                : ${pub.s}`,
    `签名 r||s (Hex)  : ${pub.signatureHex}`,
    `签名 ASN.1 DER   : ${pub.signatureDerHex}`,
    "",
    "[本次会话内存敏感份额与临时标量（勿落盘）]",
    `客户端份额 d1    : ${sec.d1}`,
    `服务端份额 d2    : ${sec.d2}`,
    `客户端随机数 k1  : ${sec.k1}`,
    `服务端随机数 k2  : ${sec.k2}`,
    `服务端盲化因子 k3: ${sec.k3}`,
    `等效随机数 k     : ${sec.equivalentK}`,
    `等效联合私钥 d   : ${sec.equivalentD}`,
  );
  return lines.join("\n");
}

// ---- Op 1: sm2ZeCalc ----
register({
  id: "sm2ZeCalc",
  ioPresentation: {"version":1,"input":{"run":{"owner":"view","defaultView":"text","parameter":"msgEnc","values":{"utf8":"text","hex":"hex","base64":"base64"}}}},
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: { run: "hash" },
  tags: ["domain:cryptography", "purpose:integrity", "data:bytes"],
  cat: "asym",
  family: "sm2",
  familyLabel: "zeCalc",
  name: "SM2 Z_A / e 预处理摘要计算",
  desc: "依据 GB/T 32918.2-2016 独立计算 SM2 预处理杂凑 Z_A = SM3(ENTL_A || ID_A || a || b || x_G || y_G || x_A || y_A) 与消息摘要 e = SM3(Z_A || M)。支持 04||x||y、02/03 压缩公钥、64B 裸坐标、SPKI PEM 与 X.509 证书 PEM/DER",
  acceptsBytes: true,
  params: [
    {
      key: "pubkey",
      label: "SM2 公钥或 X.509 证书",
      labelKey: "op.sm2ZeCalc.param.pubkey",
      type: "text",
      default: "",
      placeholder: "04||x||y / 02|03||x / 64B x||y / PEM SPKI / X.509 PEM|DER",
    },
    {
      key: "userId",
      label: "用户标识 ID_A",
      labelKey: "op.sm2ZeCalc.param.userId",
      type: "text",
      default: "1234567812345678",
      placeholder: "默认 1234567812345678（最多 8191 字节）",
    },
    {
      key: "userIdEnc",
      label: "ID_A 编码",
      labelKey: "op.sm2ZeCalc.param.userIdEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8", labelKey: "op.sm2ZeCalc.enc.utf8" },
        { value: "hex", label: "Hex", labelKey: "op.sm2ZeCalc.enc.hex" },
      ],
    },
    {
      key: "msgEnc",
      label: "消息 M 编码",
      labelKey: "op.sm2ZeCalc.param.msgEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.sm2ZeCalc.enc.utf8" },
        { value: "hex", label: "十六进制 (Hex)", labelKey: "op.sm2ZeCalc.enc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.sm2ZeCalc.enc.base64" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.sm2ZeCalc.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "计算报告", labelKey: "op.sm2ZeCalc.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.sm2ZeCalc.outputFormat.json" },
      ],
    },
  ],
  run: (text, p = {}) => {
    const raw = rawBytesOrNull(p, text);
    const res = computeSm2Ze({
      pubkey: p.pubkey,
      userId: p.userId !== undefined ? p.userId : "1234567812345678",
      userIdEnc: p.userIdEnc || "utf8",
      message: raw ?? String(text ?? ""),
      msgEnc: raw ? "utf8" : (p.msgEnc || "utf8"),
    });
    if (String(p.outputFormat || "report") === "json") {
      return JSON.stringify(res, null, 2);
    }
    return formatZeReport(res);
  },
});

// ---- Op 2: sm2CoopSign ----
register({
  id: "sm2CoopSign",
  ioPresentation: {"version":1,"input":{"run":{"owner":"view","defaultView":"text","parameter":"msgEnc","values":{"utf8":"text","hex":"hex","base64":"base64"}}}},
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: { run: "sign" },
  tags: ["domain:cryptography", "purpose:authentication", "data:bytes"],
  cat: "asym",
  family: "sm2",
  familyLabel: "coopSign",
  name: "SM2 两方协同签名（含自动验签）",
  desc: "执行标准 SM2 两方协同签名协议：缺失份额与临时随机数 d1/d2/k1/k2/k3 自动经统一随机源 randSource.randomBytes 生成，派生联合公钥 P、中间交互量 (Q1,Q2,Q,s2,s3) 与最终签名 (r,s)，并强制经真实 sm2Verify 自动验签闭环",
  acceptsBytes: true,
  params: [
    {
      key: "protocolMode",
      label: "协同密钥约定",
      labelKey: "op.sm2CoopSign.param.protocolMode",
      type: "select",
      default: "inv_sign",
      options: [
        { value: "inv_sign", label: "1+d ≡ d1·d2（签名取逆 d1⁻¹/d2⁻¹，标准协同攻击对拍约定）", labelKey: "op.sm2CoopSign.mode.inv_sign" },
        { value: "inv_key", label: "1+d ≡ (d1·d2)⁻¹（公钥份额取逆 P1=[d1⁻¹]G, P2=[d2⁻¹]G）", labelKey: "op.sm2CoopSign.mode.inv_key" },
      ],
    },
    { sensitive: true, key: "d1", label: "客户端私钥份额 d1（hex，留空自动生成）", labelKey: "op.sm2CoopSign.param.d1", type: "text", default: "", placeholder: "∈ [1, n-1]，留空由 randSource 自动生成" },
    { sensitive: true, key: "d2", label: "服务端私钥份额 d2（hex，留空自动生成）", labelKey: "op.sm2CoopSign.param.d2", type: "text", default: "", placeholder: "∈ [1, n-1]，留空由 randSource 自动生成" },
    { sensitive: true, key: "k1", label: "客户端随机数 k1（hex，留空自动生成）", labelKey: "op.sm2CoopSign.param.k1", type: "text", default: "", placeholder: "∈ [1, n-1]，留空由 randSource 自动生成" },
    { sensitive: true, key: "k2", label: "服务端随机数 k2（hex，留空自动生成）", labelKey: "op.sm2CoopSign.param.k2", type: "text", default: "", placeholder: "∈ [1, n-1]，留空由 randSource 自动生成" },
    { sensitive: true, key: "k3", label: "服务端盲化因子 k3（hex，留空自动生成）", labelKey: "op.sm2CoopSign.param.k3", type: "text", default: "", placeholder: "∈ [1, n-1]，若设 k3=k2 可演示协同泄露" },
    { key: "userId", label: "用户标识 ID_A", labelKey: "op.sm2CoopSign.param.userId", type: "text", default: "1234567812345678", placeholder: "默认 1234567812345678" },
    {
      key: "userIdEnc",
      label: "ID_A 编码",
      labelKey: "op.sm2CoopSign.param.userIdEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8", labelKey: "op.sm2CoopSign.enc.utf8" },
        { value: "hex", label: "Hex", labelKey: "op.sm2CoopSign.enc.hex" },
      ],
    },
    {
      key: "msgEnc",
      label: "消息编码",
      labelKey: "op.sm2CoopSign.param.msgEnc",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8 文本", labelKey: "op.sm2CoopSign.enc.utf8" },
        { value: "hex", label: "十六进制 (Hex)", labelKey: "op.sm2CoopSign.enc.hex" },
        { value: "base64", label: "Base64", labelKey: "op.sm2CoopSign.enc.base64" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.sm2CoopSign.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "协同签名报告", labelKey: "op.sm2CoopSign.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.sm2CoopSign.outputFormat.json" },
      ],
    },
  ],
  run: (text, p = {}) => {
    const raw = rawBytesOrNull(p, text);
    const res = coopSignSm2({
      message: raw ?? String(text ?? ""),
      msgEnc: raw ? "utf8" : (p.msgEnc || "utf8"),
      userId: p.userId !== undefined ? p.userId : "1234567812345678",
      userIdEnc: p.userIdEnc || "utf8",
      protocolMode: p.protocolMode || "inv_sign",
      d1: p.d1 ?? "",
      d2: p.d2 ?? "",
      k1: p.k1 ?? "",
      k2: p.k2 ?? "",
      k3: p.k3 ?? "",
    });
    return {
      text: String(p.outputFormat || "report") === "json" ? JSON.stringify(res, null, 2) : formatCoopReport(res),
      sensitive: true,
    };
  },
});
