/*
 * ntruCca2.js — NTRU CCA-2 重加密校验变体（hash-based SVES，教学演示口径）。
 *
 * 基础 PKE 与 SVES 字节映射完全复用 ntruReal.js（EESS1 v3.1 口径，P1363.1 §9.2.2/9.2.3
 * 的 3bit→2 系数映射）。本文件在其上叠加 Fujisaki-Okamoto 风格的确定性盲化与完整重加密校验：
 *   - b = MGF1-SHA256(域分隔 ‖ 参数集 ‖ 明文)，r = sampleF(H(域分隔 ‖ b ‖ 明文))；
 *   - 解密端从恢复的 M 中校验长度、零填充与 b == MGF1(明文)，并重算 m 与 r，
 *     完整执行重加密校验 e' = (r∗h + m) mod q，逐系数、逐字节比对 e' === e；
 *   - 任意单系数（包括 e[0]+3 mod 2048）或单比特（含尾部填充位）篡改均严格拒绝。
 *
 * 诚实边界：
 *   本实现为教学演示变体，无官方测试向量；为保持同输入可复现且不消耗随机源，
 *   b 由明文确定性派生，故不具备随机化 IND-CPA 语义安全。生产环境请使用经标准审定的
 *   随机化 KEM（如 FIPS 203 ML-KEM）。
 *
 * 红线：件内自注册，零 UI 依赖；加密路径全确定性（不消耗随机源），randOps 无需登记。
 */

import { register, registerAlias } from "./registry.js";
import { __ntruReal } from "./ntruReal.js";
import { decodeUtf8Lossless } from "./bytesIo.js";

const {
  SETS, polyMulMod, invModQ, fromSves, toSves, unpackCoefs, packCoefs,
  makeRng, sampleF, combineProd, buildF, centerLift, mod3, mLenBytes,
} = __ntruReal;

const QBITS = 11; // 全部内置参数集 q = 2^11（与 ntruReal.js 一致）

// ============================================================
// 基础工具与分圆环逆元（用于仅持私钥时验证完整重加密 e' === e）
// ============================================================

function hexToBytes(hex) {
  const h = String(hex || "").replace(/^0x/i, "").replace(/[\s_-]+/g, "");
  if (!h) throw new Error("输入为空（需要 hex）");
  if (h.length % 2) throw new Error("hex 长度为奇数");
  if (!/^[0-9a-fA-F]+$/.test(h)) throw new Error("含非 hex 字符");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function bytesToHex(b) { let s = ""; for (const x of b) s += x.toString(16).padStart(2, "0"); return s; }
function te(s) { return new TextEncoder().encode(String(s)); }
function concat(...parts) {
  const n = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function modInvInt(a, m) {
  let r0 = ((a % m) + m) % m;
  let r1 = m;
  let s0 = 1;
  let s1 = 0;
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  if (r0 !== 1) throw new Error("内部错误：整数模逆不存在");
  return ((s0 % m) + m) % m;
}

const bitLen = (x) => (x <= 0n ? 0n : BigInt(x.toString(2).length));

function gf2DivMod(a, b) {
  const db = bitLen(b);
  let q = 0n;
  let r = a;
  let shift = bitLen(a) - db;
  while (shift >= 0n) {
    if (bitLen(r) === db + shift) {
      r ^= b << shift;
      q |= 1n << shift;
    }
    shift -= 1n;
  }
  return [q, r];
}

function gf2Mul(a, b) {
  let r = 0n;
  let x = a;
  let y = b;
  while (y !== 0n) {
    if (y & 1n) r ^= x;
    x <<= 1n;
    y >>= 1n;
  }
  return r;
}

function gf2ReduceModPhi(v, phi) {
  const [, rem] = gf2DivMod(v, phi);
  return rem;
}

/**
 * 在 Z_q[x]/(x^N - 1) 中求满足 poly(1)=0 的多项式在 Φ_N(x)=(x^N-1)/(x-1) 分量上的伪逆 t：
 * 满足 t(1) ≡ 0 (mod q) 且 poly·t ≡ 1 - N^{-1}·Φ_N (mod x^N - 1, q)。
 * 对任何 g(1) = 0 的多项式，(poly·g)·t ≡ g (mod x^N - 1, q)。
 */
function invModPhiQ(poly, N, q) {
  const phi = (1n << BigInt(N)) - 1n;
  let aBits = 0n;
  for (let i = 0; i < N; i++) {
    if (((poly[i] % 2) + 2) % 2 === 1) aBits |= 1n << BigInt(i);
  }
  aBits = gf2ReduceModPhi(aBits, phi);
  let r0 = phi, s0 = 0n;
  let r1 = aBits, s1 = 1n;
  while (r1 !== 0n) {
    const [qv, rem] = gf2DivMod(r0, r1);
    [r0, r1] = [r1, rem];
    [s0, s1] = [s1, gf2ReduceModPhi(s0 ^ gf2Mul(qv, s1), phi)];
  }
  if (r0 !== 1n) return null;

  // N 为奇素数，Φ_N(1) = N ≡ 1 (mod 2)，调整常数使 s0(1) ≡ 0 (mod 2)
  let pop = 0;
  for (let i = 0; i < N; i++) if ((s0 >> BigInt(i)) & 1n) pop ^= 1;
  if (pop) s0 ^= phi;

  let tArr = new Array(N);
  for (let i = 0; i < N; i++) tArr[i] = Number((s0 >> BigInt(i)) & 1n);

  const E = Math.log2(q);
  let exp = 1;
  while (exp < E) {
    exp = Math.min(exp * 2, E);
    const mod = 2 ** exp;
    const rt = polyMulMod(poly, tArr, N, mod);
    const t2 = rt.map((x, j) => (((j === 0 ? 2 : 0) - x) % mod + mod) % mod);
    tArr = polyMulMod(tArr, t2, N, mod);
    let sum = 0;
    for (let i = 0; i < N; i++) sum = (sum + tArr[i]) % mod;
    const corr = (sum * modInvInt(N, mod)) % mod;
    for (let i = 0; i < N; i++) tArr[i] = (tArr[i] - corr + mod) % mod;
  }
  return tArr;
}

async function sha256(bytes) {
  if (!globalThis.crypto?.subtle) throw new Error("当前环境不支持 WebCrypto（需 HTTPS 或 localhost）");
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

/** MGF1-SHA256（PKCS#1 v2.2 附录 B.2.1 口径）：seed 派生任意长度掩码 */
async function mgf1(seed, len) {
  const out = new Uint8Array(len);
  let off = 0;
  for (let counter = 0; off < len; counter++) {
    const block = await sha256(concat(seed, new Uint8Array([counter >>> 24, (counter >>> 16) & 0xff, (counter >>> 8) & 0xff, counter & 0xff])));
    const take = Math.min(32, len - off);
    out.set(block.subarray(0, take), off);
    off += take;
  }
  return out;
}

function setByTag(tag) {
  const set = SETS[tag - 1];
  if (!set) throw new Error(`密钥标签字节 ${tag} 不在参数集范围内（1..${SETS.length}）`);
  return set;
}

/** 解析公钥（tag ‖ h 紧凑系数流）→ { set, h } */
function parsePub(pubBytes) {
  if (!pubBytes.length) throw new Error("公钥为空");
  const set = setByTag(pubBytes[0]);
  const expectedLen = 1 + Math.ceil((set.N * QBITS) / 8);
  if (pubBytes.length !== expectedLen) {
    throw new Error(`公钥长度不符：${set.name} 应为 ${expectedLen} 字节，当前 ${pubBytes.length}`);
  }
  const h = unpackCoefs(pubBytes.subarray(1), set.N, QBITS);
  return { set, h };
}
/** 解析私钥（tag ‖ 成分 ×2bit 紧凑流；产品式 3 成分 / 标准式 1 成分）→ { set, parts } */
function parsePriv(privBytes) {
  if (!privBytes.length) throw new Error("私钥为空");
  const set = setByTag(privBytes[0]);
  const partLen = Math.ceil((set.N * 2) / 8);
  const cnt = set.prod ? 3 : 1;
  if (privBytes.length !== 1 + cnt * partLen) {
    throw new Error(`私钥长度不符：${set.name} 应为 ${1 + cnt * partLen} 字节，当前 ${privBytes.length}`);
  }
  const parts = [];
  for (let i = 0; i < cnt; i++) parts.push(unpackCoefs(privBytes.subarray(1 + i * partLen, 1 + (i + 1) * partLen), set.N, 2));
  return { set, parts };
}

// ============================================================
// hash 绑定内核：b = MGF1(域分隔 ‖ 明文)；r = sampleF(H(b‖明文))
// ============================================================

async function deriveB(set, msg) {
  return mgf1(concat(te("ntru-cca2-b|" + set.name + "|"), msg), set.db / 8);
}
async function deriveR(set, b, msg) {
  const seed = await sha256(concat(te("ntru-cca2-r|" + set.name + "|"), b, msg));
  return sampleF(set, makeRng(bytesToHex(seed)));
}

/** 加密内核：M = b‖octL‖msg‖0 → m → e = r∗h + m (mod q) → eBytes */
export async function cca2EncryptCore(set, h, msg) {
  const N = set.N, q = set.q;
  const Mlen = mLenBytes(N);
  const maxMsg = Mlen - set.db / 8 - 2;
  if (msg.length > maxMsg) throw new Error(`明文过长：${set.name} 上限 ${maxMsg} 字节，当前 ${msg.length} 字节（超长请先对称压缩/分片）`);
  const b = await deriveB(set, msg);
  const M = new Uint8Array(Mlen);
  M.set(b, 0);
  M[set.db / 8] = msg.length;
  M.set(msg, set.db / 8 + 1);
  const m = fromSves(M, N);
  const { F: r } = await deriveR(set, b, msg);
  const R = polyMulMod(r, h, N, q);
  const e = new Array(N);
  for (let i = 0; i < N; i++) e[i] = ((R[i] + m[i]) % q + q) % q;
  const eBytes = new Uint8Array(1 + Math.ceil((N * QBITS) / 8));
  eBytes[0] = SETS.indexOf(set) + 1;
  eBytes.set(packCoefs(e, QBITS), 1);
  return { eBytes, b, M, e };
}

/**
 * 解密内核（ntruReal 解密数学 + b 重算 + 完整 FO 重加密校验 e' === e）。
 * 当调用方提供公钥 h（pubH）时直接以 pubH 重加密；仅提供私钥时利用
 * f·(e - m) ≡ 3·r·g (mod q) 与 r 在 Φ_N(x) 上的逆恢复并验证三元多项式 g ∈ T_N(dg,dg)，
 * 再还原 h = 3·g·f^{-1} (mod q) 并逐系数、逐字节校验重算密文 e' === e。
 */
export async function cca2DecryptCore(set, parts, eBytes, pubH = null) {
  const N = set.N, q = set.q;
  const expectedCtLen = 1 + Math.ceil((N * QBITS) / 8);
  if (eBytes.length !== expectedCtLen) {
    throw new Error(`密文长度不符：${set.name} 应为 ${expectedCtLen} 字节，当前 ${eBytes.length} 字节`);
  }
  const e = unpackCoefs(eBytes.subarray(1), N, QBITS);
  if (!bytesEqual(packCoefs(e, QBITS), eBytes.subarray(1))) {
    throw new Error("CCA-2 重加密校验失败：密文尾部填充位非零（密文已被篡改）");
  }

  const F = set.prod ? combineProd(N, parts) : parts[0];
  const f = buildF(set, F);
  const a = centerLift(polyMulMod(f, e, N, q), q);
  const m012 = mod3(a);
  const Mlen = mLenBytes(N);
  let M;
  try {
    M = toSves(m012, Mlen);
  } catch {
    throw new Error("SVES 解码失败：密文被篡改或损坏（出现非法系数对）");
  }
  const blen = set.db / 8;
  const maxMsg = Mlen - blen - 2;
  const cl = M[blen];
  if (cl > maxMsg) throw new Error("长度字段非法：解密失败或密文被篡改");
  for (let i = blen + 1 + cl; i < Mlen; i++) {
    if (M[i] !== 0) throw new Error("零填充校验失败：解密失败或密文被篡改");
  }
  const msg = M.slice(blen + 1, blen + 1 + cl);
  const bRec = M.slice(0, blen);
  const bExp = await deriveB(set, msg);
  if (!bytesEqual(bRec, bExp)) {
    throw new Error("CCA-2 校验失败：恢复的 b 与 MGF(明文) 不一致（密文被篡改或非本方案密文）");
  }

  // 重建规范明文多项式 m 与盲化多项式 r，执行完整 FO 重加密校验 e' === e
  const mExp = fromSves(M, N);
  const { F: r } = await deriveR(set, bExp, msg);

  let hVerify = pubH;
  if (!hVerify) {
    const eMinusM = new Array(N);
    let eMinusMSum = 0;
    for (let i = 0; i < N; i++) {
      const v = ((e[i] - mExp[i]) % q + q) % q;
      eMinusM[i] = v;
      eMinusMSum = (eMinusMSum + v) % q;
    }
    // 合法密文满足 (e - m)(1) = r(1)·h(1) ≡ 0 (mod q)
    if (eMinusMSum !== 0) {
      throw new Error("CCA-2 重加密校验失败：重算密文 e' 与输入密文 e 不一致（密文已被篡改）");
    }
    const fe = polyMulMod(f, eMinusM, N, q);
    const inv3 = modInvInt(3, q);
    const u = new Array(N);
    let uSum = 0;
    for (let i = 0; i < N; i++) {
      const v = (fe[i] * inv3) % q;
      u[i] = v;
      uSum = (uSum + v) % q;
    }
    if (uSum !== 0) {
      throw new Error("CCA-2 重加密校验失败：重算密文 e' 与输入密文 e 不一致（密文已被篡改）");
    }
    const rInv = invModPhiQ(r, N, q);
    if (!rInv) {
      throw new Error("CCA-2 重加密校验失败：无法由私钥独立重算公钥分量，请同时提供公钥 pub");
    }
    const gRec = centerLift(polyMulMod(u, rInv, N, q), q);
    let posCnt = 0;
    let negCnt = 0;
    for (let i = 0; i < N; i++) {
      const c = gRec[i];
      if (c === 1) posCnt++;
      else if (c === -1) negCnt++;
      else if (c !== 0) {
        throw new Error("CCA-2 重加密校验失败：重算密文 e' 与输入密文 e 不一致（密文已被篡改）");
      }
    }
    if (posCnt !== set.dg || negCnt !== set.dg) {
      throw new Error("CCA-2 重加密校验失败：重算密文 e' 与输入密文 e 不一致（密文已被篡改）");
    }
    const fq = invModQ(f, N, q);
    if (!fq) throw new Error("私钥非法：f 在模 q 环上不可逆");
    hVerify = polyMulMod(gRec, fq, N, q).map((x) => (x * 3) % q);
  }

  const R = polyMulMod(r, hVerify, N, q);
  const ePrime = new Array(N);
  let mismatch = false;
  for (let i = 0; i < N; i++) {
    const v = ((R[i] + mExp[i]) % q + q) % q;
    ePrime[i] = v;
    if (v !== e[i]) mismatch = true;
  }
  const ePrimeBody = packCoefs(ePrime, QBITS);
  if (mismatch || !bytesEqual(ePrimeBody, eBytes.subarray(1))) {
    throw new Error("CCA-2 重加密校验失败：重算密文 e' 与输入密文 e 不一致（密文已被篡改）");
  }

  return { msg, b: bRec, reencrypted: true };
}

// ============================================================
// op 注册：加密 / 解密 两档
// ============================================================

const cca2EncRun = async (_text, p = {}) => {
  const pubBytes = hexToBytes(String((p && p.pub) || ""));
  const { set, h } = parsePub(pubBytes);
  const msg = te(String(_text ?? ""));
  if (!msg.length) throw new Error("明文为空");
  const { eBytes } = await cca2EncryptCore(set, h, msg);
  return {
    text: [
      `=== NTRU CCA-2 加密（${set.name}，hash-based SVES 教学演示）===`,
      `参数集 = ${set.name}（N=${set.N}, q=${set.q}）`,
      `明文 ${msg.length} 字节 → 密文 ${eBytes.length} 字节（含 1 字节参数集标签）`,
      "",
      "安全边界说明（教学演示口径）：本变体使用确定性 b = MGF1-SHA256(参数集‖明文) 与 r = sampleF(H(b‖明文))，",
      "同 (公钥, 明文) 输出可复现，因此不具备随机化 IND-CPA 语义安全（生产请用 FIPS 203 ML-KEM）。",
      "解密端会执行完整的重加密校验 e' == e（逐系数全等），任何 1 系数或 1 比特密文篡改均被严格拒绝。",
    ].join("\n"),
    files: [{ name: "ntru_cca2_e.hex", mime: "text/plain", bytes: new TextEncoder().encode(bytesToHex(eBytes) + "\n") }],
  };
};
const cca2DecRun = async (_text, p = {}) => {
  const privBytes = hexToBytes(String((p && p.priv) || ""));
  const eBytes = hexToBytes(String((p && p.ct) || _text || ""));
  const { set, parts } = parsePriv(privBytes);
  let pubH = null;
  if (p && p.pub && String(p.pub).trim()) {
    const parsedPub = parsePub(hexToBytes(String(p.pub)));
    if (parsedPub.set !== set) {
      throw new Error(`公钥参数集（${parsedPub.set.name}）与私钥（${set.name}）不匹配`);
    }
    pubH = parsedPub.h;
  }
  if (!eBytes.length) throw new Error("密文为空");
  if (eBytes[0] !== SETS.indexOf(set) + 1) throw new Error(`密文参数集标签（${eBytes[0]}）与私钥（${SETS.indexOf(set) + 1}）不匹配`);
  const { msg } = await cca2DecryptCore(set, parts, eBytes, pubH);
  const dec = decodeUtf8Lossless(msg);
  return {
    text: [
      `=== NTRU CCA-2 解密（${set.name}）===`,
      `CCA-2 重加密校验：✓ 通过（b == MGF1-SHA256(明文) 且重算密文 e' == e 逐系数全等）`,
      `明文 ${msg.length} 字节 = ${bytesToHex(msg)}`,
      dec.ok ? `按 UTF-8 解释：${dec.text}` : "（非 UTF-8，按 hex 呈现）",
    ].join("\n"),
  };
};

// ============ 合并后的双向 op（旧 ntruCca2Encrypt/ntruCca2Decrypt 变别名；核心函数升级为真重加密校验） ============
register({
  cryptoTags: ["scope:education"],
  id: "ntruCca2",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "asym",
  name: "NTRU CCA-2 加解密",
  desc: "NTRU CCA-2 变体双向（hash-based SVES 教学演示）：encode 的 b 与盲化 r 由明文哈希确定性派生（教学可复现、不具备 IND-CPA）；decode 还原明文后执行完整 FO 重加密校验 e' == e（逐系数与逐字节全等），拒绝任何单系数/单比特密文篡改。生产请用 ML-KEM；密钥来自「NTRU 密钥生成」",
  params: [
    { key: "pub", dir: "encode", label: "公钥（hex，NTRU 密钥生成的公钥，仅加密）", type: "text", default: "", placeholder: "01 开头的公钥 hex" },
    { sensitive: true, key: "priv", dir: "decode", label: "私钥（hex，NTRU 密钥生成的私钥，仅解密）", type: "text", default: "", placeholder: "01 开头的私钥 hex" },
    { key: "ct", dir: "decode", label: "密文（hex，仅解密；也可直接作首参输入）", type: "text", default: "", placeholder: "ntru_cca2_e.hex 的内容" },
  ],
  encode: cca2EncRun,
  decode: cca2DecRun,
});

// 旧 id 兼容（不进 OPS；默认方向按真实语义 Encrypt→encode、Decrypt→decode）
registerAlias({
  id: "ntruCca2Encrypt", aliasOf: "ntruCca2", dir: "encode",
  name: "NTRU CCA-2 加密",
  desc: "NTRU CCA-2 变体加密（hash-based SVES 教学演示）：b 与盲化 r 由明文哈希确定性派生（同输入可复现，不具备 IND-CPA）；解密端执行完整重加密校验 e' == e 拒绝任何密文篡改。生产请用 ML-KEM 等标准 KEM。明文 UTF-8，密钥来自「NTRU 密钥生成」",
  params: [
    { key: "pub", label: "公钥（hex，NTRU 密钥生成的公钥）", type: "text", default: "", placeholder: "01 开头的公钥 hex" },
  ],
  encode: cca2EncRun, run: cca2EncRun,
});
registerAlias({
  id: "ntruCca2Decrypt", aliasOf: "ntruCca2", dir: "decode",
  name: "NTRU CCA-2 解密",
  desc: "NTRU CCA-2 变体解密（与「NTRU CCA-2 加密」配对）：EESS1 解密还原 M 后，重算 MGF1-SHA256(明文) 并执行完整重加密校验 e' == e（逐系数全等）——任何篡改均严格拒绝。教学演示口径（无官方 KAT），底层 PKE/SVES 与「NTRU 系列原语」同源",
  params: [
    { sensitive: true, key: "priv", label: "私钥（hex，NTRU 密钥生成的私钥）", type: "text", default: "", placeholder: "01 开头的私钥 hex" },
    { key: "ct", label: "密文（hex，含参数集标签）", type: "text", default: "", placeholder: "加密产物 ntru_cca2_e.hex 的内容" },
  ],
  decode: cca2DecRun, run: cca2DecRun,
});
