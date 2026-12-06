/*
 * sm9Ext.js — SM9 标识密码扩展协议：密钥封装机制 (KEM) 与两方密钥交换协议 (KEP)（纯 JS，零 UI/DOM 依赖）。
 *
 * 标准依据：
 *   - GM/T 0044.3-2016 / GB/T 38635-2020：SM9 标识密码算法 第3部分：密钥交换协议；
 *   - GM/T 0044.4-2016 / GB/T 38635-2020：SM9 标识密码算法 第4部分：密钥封装机制和公钥加密算法；
 *   - GM/T 0044.5-2016：SM9 标识密码算法 第5部分：参数定义（标准测试向量）；
 *   - GM/T 0028-2024：受保护商密模块软件自检门禁（smModuleGate.js）。
 *
 * 工程安全与复用：
 *   - 底层 BN256 曲线运算、R-ate 双线性对、H1、KDF 直接复用 ./pairing.js 与 ./sm9ops.js；
 *   - 临时随机数 r / r_A / r_B 统一经 ./randSource.js randomBytes 取数，绝不直连 crypto.getRandomValues；
 *   - 注册执行入口调用 assertSmModuleReadySync 实施自检门禁，并标记敏感参数/结果 sensitive: true。
 */
import { register } from "./registry.js";
import { randomBytes as randBytes } from "./randSource.js";
import { assertSmModuleReadySync } from "./smModuleGate.js";
import { sm3Bytes } from "./hashExt.js";
import {
  SM9_N, G2_GEN,
  hexToBytes, bytesToHex, concatBytes, bytesToBig,
  g1Marshal, g1MarshalUncompressed, g1Unmarshal, g2Unmarshal,
  pairing, gtExp, gtMarshal, sm9Kdf,
} from "./pairing.js";
import { sm9UserEncryptPub, g1MulAff } from "./sm9ops.js";

const TE = new TextEncoder();
const N = SM9_N;
const MAX_KLEN_BYTES = 4096;

function allZero(bytes) {
  for (const b of bytes) if (b !== 0) return false;
  return true;
}

function bytesEqualConst(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/**
 * 经统一随机源 randSource.randomBytes(64) 生成 [1, N-1] 均匀标量（FIPS 186-4 B.4.1 / GM/T 0044）。
 * 采用 512 位额外随机位归约 r = (x mod (N - 1)) + 1（偏差 < 2^-256），兼具密码学均匀性与 custom 档 100% 确定可用性。
 */
export function sm9ExtRandomScalar() {
  const raw = randBytes(64);
  if (!(raw instanceof Uint8Array) || raw.length !== 64) {
    throw new Error("SM9 随机源未返回 64 字节均匀熵");
  }
  return (bytesToBig(raw) % (N - 1n)) + 1n;
}

function assertScalarInRange(v, label) {
  if (typeof v !== "bigint" || v < 1n || v >= N) {
    throw new Error(`SM9：${label} 必须满足 1 <= scalar <= n - 1`);
  }
}

function parseScalarOptional(raw, label) {
  if (raw == null) return null;
  if (typeof raw === "bigint") {
    assertScalarInRange(raw, label);
    return raw;
  }
  const s = String(raw).trim();
  if (!s) return null;
  const clean = s.replace(/[\s:]/g, "").replace(/^0x/i, "");
  if (!clean || !/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error(`SM9：${label} 必须是偶数长十六进制标量`);
  }
  const v = BigInt("0x" + clean);
  assertScalarInRange(v, label);
  return v;
}

function parseHidByte(raw, def = 0x03) {
  if (raw == null || String(raw).trim() === "") return def;
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw < 0 || raw > 255) throw new Error("SM9：hid 须为 0..255 单字节");
    return raw;
  }
  const clean = String(raw).trim().replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (!/^[0-9a-fA-F]{1,2}$/.test(clean)) {
    throw new Error("SM9：hid 须为 1 字节十六进制（如 03）");
  }
  return parseInt(clean, 16);
}

function parseKlenBytes(raw, def = 32) {
  if (raw == null || raw === "") return def;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0 || n > MAX_KLEN_BYTES) {
    throw new Error(`SM9：密钥长度 klen 须为 1..${MAX_KLEN_BYTES} 之间的正整数（字节），收到 ${raw}`);
  }
  return n;
}

function encodeUid(uid, label = "用户标识 uid") {
  if (uid instanceof Uint8Array) {
    if (uid.length === 0) throw new Error(`SM9：${label} 不能为空`);
    return uid;
  }
  const s = String(uid ?? "");
  if (s.length === 0) throw new Error(`SM9：${label} 不能为空`);
  return TE.encode(s);
}

function parseG1Input(val, label) {
  if (Array.isArray(val) && val.length >= 2 && typeof val[0] === "bigint") {
    return g1Unmarshal(g1Marshal(val));
  }
  if (val instanceof Uint8Array) return g1Unmarshal(val);
  const bytes = hexToBytes(val);
  if (!bytes.length) throw new Error(`缺少参数 ${label}`);
  return g1Unmarshal(bytes);
}

function parseG2Input(val, label) {
  if (Array.isArray(val) && val.length >= 2 && val[0]?.x !== undefined) {
    return val;
  }
  if (val instanceof Uint8Array) return g2Unmarshal(val);
  const bytes = hexToBytes(val);
  if (!bytes.length) throw new Error(`缺少参数 ${label}`);
  return g2Unmarshal(bytes);
}

// ============================================================
// 一、SM9 密钥封装 / 解封装（GM/T 0044.4-2016 §6）
// ============================================================

/**
 * SM9 密钥封装（GM/T 0044.4-2016 §6.1）。
 * @returns {{ key: Uint8Array, keyHex: string, cipher: Uint8Array, cipherRaw: Uint8Array, cipherHex: string, cipherRawHex: string, qbHex: string, wHex: string, klen: number }}
 */
export function sm9Encapsulate(masterPubInput, uid, opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const masterPub = parseG1Input(masterPubInput, "加密主公钥 Ppub_e");
  const idBytes = encodeUid(uid, "接收方标识 ID_B");
  const hid = parseHidByte(o.hid, 0x03);
  const klen = parseKlenBytes(o.klen, 32);
  const fixedR = parseScalarOptional(o.fixedR, "固定随机数 r");

  const qb = sm9UserEncryptPub(idBytes, hid, masterPub);
  if (!qb) throw new Error("SM9 KEM：Q_B 为无穷远点，无法封装");
  const g = pairing(masterPub, [G2_GEN[0], G2_GEN[1]]);

  for (let attempt = 0; ; attempt++) {
    const r = fixedR == null ? sm9ExtRandomScalar() : fixedR;
    assertScalarInRange(r, "随机数 r");
    const cPoint = g1MulAff(r, qb);
    if (!cPoint) {
      if (fixedR != null) throw new Error("SM9 KEM：固定 r 下密文点 C 为无穷远点");
      continue;
    }
    const w = gtExp(g, r);
    const cRaw = g1Marshal(cPoint);
    const wBytes = gtMarshal(w);
    const key = sm9Kdf(concatBytes(cRaw, wBytes, idBytes), klen);
    if (!allZero(key)) {
      const cipher = g1MarshalUncompressed(cPoint);
      return {
        key,
        keyHex: bytesToHex(key),
        cipher,
        cipherRaw: cRaw,
        cipherHex: bytesToHex(cipher),
        cipherRawHex: bytesToHex(cRaw),
        qbHex: bytesToHex(g1MarshalUncompressed(qb)),
        wHex: bytesToHex(wBytes),
        klen,
      };
    }
    if (fixedR != null) throw new Error("SM9 KEM：固定 r 下 KDF 输出全零，已拒绝");
    if (attempt >= 128) throw new Error("SM9 KEM：随机重采样次数超限");
  }
}

/**
 * SM9 密钥解封装（GM/T 0044.4-2016 §6.2）。
 * 验证 C ∈ G_1 \ {O}（含曲线与子群阶校验），恢复 w' = e(C, de_B) 与 K' = KDF(C || w' || ID_B, klen)。
 */
export function sm9Decapsulate(userPrivInput, uid, cipherInput, opts = {}) {
  const o = opts && typeof opts === "object" ? opts : {};
  const dB = parseG2Input(userPrivInput, "用户加密私钥 de_B");
  const idBytes = encodeUid(uid, "接收方标识 ID_B");
  const klen = parseKlenBytes(o.klen, 32);
  const cPoint = parseG1Input(cipherInput, "封装密文 C");
  const cRaw = g1Marshal(cPoint);
  const wPrime = pairing(cPoint, dB);
  const wBytes = gtMarshal(wPrime);
  const key = sm9Kdf(concatBytes(cRaw, wBytes, idBytes), klen);
  if (allZero(key)) {
    throw new Error("SM9 KEM 解封装失败：KDF 输出全零");
  }
  return {
    key,
    keyHex: bytesToHex(key),
    cipherRawHex: bytesToHex(cRaw),
    wHex: bytesToHex(wBytes),
    klen,
  };
}

// ============================================================
// 二、SM9 两方密钥交换（GM/T 0044.3-2016 §6.1）
// ============================================================

function kexConfirmHash(prefixByte, g1Bytes, g2Bytes, g3Bytes, idABytes, idBBytes, rARawBytes, rBRawBytes) {
  const inner = sm3Bytes(concatBytes(g2Bytes, g3Bytes, idABytes, idBBytes, rARawBytes, rBRawBytes));
  return sm3Bytes(concatBytes(Uint8Array.of(prefixByte), g1Bytes, inner));
}

export function sm9KeyExchangeInitStep1({ masterPubInput, idB, hid = 0x03, fixedRA = null }) {
  const masterPub = parseG1Input(masterPubInput, "加密主公钥 Ppub_e");
  const idBBytes = encodeUid(idB, "响应方标识 ID_B");
  const hidVal = parseHidByte(hid, 0x03);
  const rAParsed = parseScalarOptional(fixedRA, "发起方随机数 r_A");
  const qB = sm9UserEncryptPub(idBBytes, hidVal, masterPub);
  if (!qB) throw new Error("SM9 密钥交换：Q_B 为无穷远点");
  const rA = rAParsed == null ? sm9ExtRandomScalar() : rAParsed;
  assertScalarInRange(rA, "发起方随机数 r_A");
  const rAPoint = g1MulAff(rA, qB);
  if (!rAPoint) throw new Error("SM9 密钥交换：R_A 为无穷远点");
  return {
    rA,
    rAPoint,
    rARaw: g1Marshal(rAPoint),
    rAUncompressed: g1MarshalUncompressed(rAPoint),
    qBPoint: qB,
  };
}

export function sm9KeyExchangeRespStep({ masterPubInput, idA, idB, privBInput, rAInput, hid = 0x03, klen = 16, fixedRB = null, confirm = true }) {
  const masterPub = parseG1Input(masterPubInput, "加密主公钥 Ppub_e");
  const dB = parseG2Input(privBInput, "响应方私钥 de_B");
  const rAPoint = parseG1Input(rAInput, "发起方临时公钥 R_A");
  const idABytes = encodeUid(idA, "发起方标识 ID_A");
  const idBBytes = encodeUid(idB, "响应方标识 ID_B");
  const hidVal = parseHidByte(hid, 0x03);
  const klenBytes = parseKlenBytes(klen, 16);
  const rBParsed = parseScalarOptional(fixedRB, "响应方随机数 r_B");

  const qA = sm9UserEncryptPub(idABytes, hidVal, masterPub);
  if (!qA) throw new Error("SM9 密钥交换：Q_A 为无穷远点");
  const g = pairing(masterPub, [G2_GEN[0], G2_GEN[1]]);

  const rB = rBParsed == null ? sm9ExtRandomScalar() : rBParsed;
  assertScalarInRange(rB, "响应方随机数 r_B");
  const rBPoint = g1MulAff(rB, qA);
  if (!rBPoint) throw new Error("SM9 密钥交换：R_B 为无穷远点");

  const rARaw = g1Marshal(rAPoint);
  const rBRaw = g1Marshal(rBPoint);
  const g1 = pairing(rAPoint, dB);
  const g2 = gtExp(g, rB);
  const g3 = gtExp(g1, rB);
  const g1Bytes = gtMarshal(g1);
  const g2Bytes = gtMarshal(g2);
  const g3Bytes = gtMarshal(g3);

  const skB = sm9Kdf(concatBytes(idABytes, idBBytes, rARaw, rBRaw, g1Bytes, g2Bytes, g3Bytes), klenBytes);
  if (allZero(skB)) throw new Error("SM9 密钥交换：响应方 KDF 派生密钥全零");
  const sB = confirm ? kexConfirmHash(0x82, g1Bytes, g2Bytes, g3Bytes, idABytes, idBBytes, rARaw, rBRaw) : null;

  return {
    rB,
    rBPoint,
    rBRaw,
    rBUncompressed: g1MarshalUncompressed(rBPoint),
    g1Bytes,
    g2Bytes,
    g3Bytes,
    skB,
    sB,
  };
}

export function sm9KeyExchangeInitStep2({ masterPubInput, idA, idB, privAInput, rA, rAInput, rBInput, sBInput = null, klen = 16, confirm = true }) {
  const masterPub = parseG1Input(masterPubInput, "加密主公钥 Ppub_e");
  const dA = parseG2Input(privAInput, "发起方私钥 de_A");
  const rAPoint = parseG1Input(rAInput, "发起方临时公钥 R_A");
  const rBPoint = parseG1Input(rBInput, "响应方临时公钥 R_B");
  const idABytes = encodeUid(idA, "发起方标识 ID_A");
  const idBBytes = encodeUid(idB, "响应方标识 ID_B");
  const klenBytes = parseKlenBytes(klen, 16);
  const rAVal = parseScalarOptional(rA, "发起方随机数 r_A");
  assertScalarInRange(rAVal, "发起方随机数 r_A");

  const g = pairing(masterPub, [G2_GEN[0], G2_GEN[1]]);
  const g1p = gtExp(g, rAVal);
  const g2p = pairing(rBPoint, dA);
  const g3p = gtExp(g2p, rAVal);
  const g1pBytes = gtMarshal(g1p);
  const g2pBytes = gtMarshal(g2p);
  const g3pBytes = gtMarshal(g3p);

  const rARaw = g1Marshal(rAPoint);
  const rBRaw = g1Marshal(rBPoint);

  let s1 = null;
  let confirmedB = null;
  let sA = null;
  if (confirm) {
    s1 = kexConfirmHash(0x82, g1pBytes, g2pBytes, g3pBytes, idABytes, idBBytes, rARaw, rBRaw);
    if (sBInput != null) {
      const sBBytes = sBInput instanceof Uint8Array ? sBInput : hexToBytes(sBInput);
      confirmedB = bytesEqualConst(s1, sBBytes);
      if (!confirmedB) {
        throw new Error("SM9 密钥交换：B 到 A 密钥确认失败（S_1 != S_B，请检查主公钥、双方私钥或身份 ID）");
      }
    }
    sA = kexConfirmHash(0x83, g1pBytes, g2pBytes, g3pBytes, idABytes, idBBytes, rARaw, rBRaw);
  }

  const skA = sm9Kdf(concatBytes(idABytes, idBBytes, rARaw, rBRaw, g1pBytes, g2pBytes, g3pBytes), klenBytes);
  if (allZero(skA)) throw new Error("SM9 密钥交换：发起方 KDF 派生密钥全零");

  return {
    g1pBytes,
    g2pBytes,
    g3pBytes,
    s1,
    confirmedB,
    skA,
    sA,
  };
}

/** 完整执行 GM/T 0044.3-2016 两方密钥交换（含可选双向确认 S_B/S_1 与 S_A/S_2）。 */
export function sm9KeyExchangeFull({
  masterPubInput,
  idA = "Alice",
  idB = "Bob",
  privAInput,
  privBInput,
  hid = 0x03,
  klen = 16,
  fixedRA = null,
  fixedRB = null,
  confirm = true,
}) {
  const idABytes = encodeUid(idA, "发起方标识 ID_A");
  const idBBytes = encodeUid(idB, "响应方标识 ID_B");
  const klenBytes = parseKlenBytes(klen, 16);
  const stepA1 = sm9KeyExchangeInitStep1({ masterPubInput, idB: idBBytes, hid, fixedRA });
  const stepB = sm9KeyExchangeRespStep({
    masterPubInput,
    idA: idABytes,
    idB: idBBytes,
    privBInput,
    rAInput: stepA1.rAPoint,
    hid,
    klen: klenBytes,
    fixedRB,
    confirm,
  });
  const stepA2 = sm9KeyExchangeInitStep2({
    masterPubInput,
    idA: idABytes,
    idB: idBBytes,
    privAInput,
    rA: stepA1.rA,
    rAInput: stepA1.rAPoint,
    rBInput: stepB.rBPoint,
    sBInput: stepB.sB,
    klen: klenBytes,
    confirm,
  });
  if (!bytesEqualConst(stepA2.skA, stepB.skB)) {
    throw new Error("SM9 密钥交换内部自检失败：SK_A != SK_B（双方私钥或主公钥不配套）");
  }
  let s2 = null;
  let confirmedA = null;
  if (confirm) {
    s2 = kexConfirmHash(0x83, stepB.g1Bytes, stepB.g2Bytes, stepB.g3Bytes, idABytes, idBBytes, stepA1.rARaw, stepB.rBRaw);
    confirmedA = bytesEqualConst(s2, stepA2.sA);
    if (!confirmedA) {
      throw new Error("SM9 密钥交换：A 到 B 密钥确认失败（S_2 != S_A）");
    }
  }

  return {
    klen: klenBytes,
    rA: stepA1.rA,
    rB: stepB.rB,
    rAHex: bytesToHex(stepA1.rARaw),
    rAUncompressedHex: bytesToHex(stepA1.rAUncompressed),
    rBHex: bytesToHex(stepB.rBRaw),
    rBUncompressedHex: bytesToHex(stepB.rBUncompressed),
    g1Hex: bytesToHex(stepB.g1Bytes),
    g2Hex: bytesToHex(stepB.g2Bytes),
    g3Hex: bytesToHex(stepB.g3Bytes),
    skHex: bytesToHex(stepA2.skA),
    skBHex: bytesToHex(stepB.skB),
    sBHex: stepB.sB ? bytesToHex(stepB.sB) : null,
    s1Hex: stepA2.s1 ? bytesToHex(stepA2.s1) : null,
    sAHex: stepA2.sA ? bytesToHex(stepA2.sA) : null,
    s2Hex: s2 ? bytesToHex(s2) : null,
    confirmedB: stepA2.confirmedB,
    confirmedA,
  };
}

// ============================================================
// op 注册
// ============================================================

register({
  id: "sm9KeyEncaps",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:key-agreement", "data:bytes"],
  cat: "asym",
  family: "sm9",
  familyLabel: "encaps",
  name: "SM9 密钥封装",
  desc: "SM9 标识密钥封装机制 KEM（GM/T 0044.4-2016 §6）：encode 用加密主公钥 Ppub_e（G1）+ 接收方标识 ID_B 封装生成共享密钥 K 与 G1 密文 C=[r]Q_B；decode 用接收方私钥 de_B（G2）校验 C∈G1 并解封装恢复 K'。",
  params: [
    { key: "masterPub", dir: "encode", label: "加密主公钥 Ppub_e (G1, hex)", labelKey: "op.sm9KeyEncaps.param.masterPub", type: "text", default: "", placeholder: "G1 点 65B (04||x||y) 或 64B" },
    { key: "uid", label: "接收方标识 ID_B", labelKey: "op.sm9KeyEncaps.param.uid", type: "text", default: "Bob", placeholder: "如 Bob" },
    { key: "hid", dir: "encode", label: "hid (hex)", labelKey: "op.sm9KeyEncaps.param.hid", type: "text", default: "03", placeholder: "加密私钥生成函数标识，默认 03" },
    { key: "klen", label: "封装密钥长度 klen (字节)", labelKey: "op.sm9KeyEncaps.param.klen", type: "number", default: 32, placeholder: "正整数字节数，如 16 / 32" },
    { sensitive: true, dir: "encode", key: "fixedR", label: "固定随机数 r (hex，可选)", labelKey: "op.sm9KeyEncaps.param.fixedR", type: "text", default: "", placeholder: "留空走统一随机源；32 字节 hex（KAT 复现用）" },
    { sensitive: true, dir: "decode", key: "userPriv", label: "接收方加密私钥 de_B (G2, hex)", labelKey: "op.sm9KeyEncaps.param.userPriv", type: "text", default: "", placeholder: "G2 点 129B (04||...) 或 128B" },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.sm9KeyEncaps.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "封装/解封装报告", labelKey: "op.sm9KeyEncaps.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.sm9KeyEncaps.outputFormat.json" },
      ],
    },
  ],
  encode: (_text, p = {}) => {
    assertSmModuleReadySync("sm9KeyEncaps");
    const uid = p.uid == null || String(p.uid) === "" ? "Bob" : String(p.uid);
    const res = sm9Encapsulate(p.masterPub, uid, {
      hid: p.hid ?? "03",
      klen: p.klen ?? 32,
      fixedR: p.fixedR,
    });
    const outFmt = String(p.outputFormat || "report").toLowerCase();
    if (outFmt === "json") {
      return {
        text: JSON.stringify({
          mode: "encapsulate",
          uid,
          hid: parseHidByte(p.hid, 0x03),
          klen: res.klen,
          keyHex: res.keyHex,
          cipherHex: res.cipherHex,
          cipherRawHex: res.cipherRawHex,
          qbHex: res.qbHex,
          wHex: res.wHex,
        }, null, 2),
        sensitive: true,
      };
    }
    const text = [
      `=== SM9 密钥封装 (GM/T 0044.4-2016) ===`,
      `接收方 ID_B = ${uid}，hid = 0x${parseHidByte(p.hid, 0x03).toString(16).padStart(2, "0")}，klen = ${res.klen} 字节`,
      `Q_B = ${res.qbHex}`,
      `封装密文 C (65B, 04||x||y) = ${res.cipherHex}`,
      `封装密文 C (64B, x||y)     = ${res.cipherRawHex}`,
      `共享密钥 K (${res.klen}B)  = ${res.keyHex}`,
      `⚠ 警告：K 属于会话密钥敏感材料，已禁止自动缓存落盘。`,
    ].join("\n");
    return { text, sensitive: true };
  },
  decode: (text, p = {}) => {
    assertSmModuleReadySync("sm9KeyEncaps");
    const uid = p.uid == null || String(p.uid) === "" ? "Bob" : String(p.uid);
    const res = sm9Decapsulate(p.userPriv, uid, text, { klen: p.klen ?? 32 });
    const outFmt = String(p.outputFormat || "report").toLowerCase();
    if (outFmt === "json") {
      return {
        text: JSON.stringify({
          mode: "decapsulate",
          uid,
          klen: res.klen,
          keyHex: res.keyHex,
          cipherRawHex: res.cipherRawHex,
          wHex: res.wHex,
        }, null, 2),
        sensitive: true,
      };
    }
    const outText = [
      `=== SM9 密钥解封装 (GM/T 0044.4-2016) ===`,
      `接收方 ID_B = ${uid}，klen = ${res.klen} 字节`,
      `验证 C ∈ G1 \\ {O} = 通过 ✓`,
      `解封装密钥 K' (${res.klen}B) = ${res.keyHex}`,
      `⚠ 警告：K' 属于会话密钥敏感材料，已禁止自动缓存落盘。`,
    ].join("\n");
    return { text: outText, sensitive: true };
  },
});

register({
  id: "sm9KeyExchange",
  metadataVersion: 1,
  actionKind: "derive",
  actionVerbs: { run: "derive" },
  tags: ["domain:cryptography", "purpose:key-agreement", "data:bytes"],
  cat: "asym",
  family: "sm9",
  familyLabel: "shared",
  name: "SM9 密钥交换",
  desc: "SM9 标识密钥交换协议（GM/T 0044.3-2016 §6.1）：双方加密私钥 de_A/de_B + 主公钥 Ppub_e + 身份 ID_A/ID_B 协商共享会话密钥 SK（支持固定 r_A/r_B 复现官方向量与双向密钥确认哈希 S_B/S_1/S_A/S_2）。",
  params: [
    { key: "masterPub", label: "加密主公钥 Ppub_e (G1, hex)", labelKey: "op.sm9KeyExchange.param.masterPub", type: "text", default: "", placeholder: "G1 点 65B (04||x||y) 或 64B" },
    { sensitive: true, key: "privA", label: "发起方 A 加密私钥 de_A (G2, hex)", labelKey: "op.sm9KeyExchange.param.privA", type: "text", default: "", placeholder: "G2 点 129B (04||...) 或 128B" },
    { sensitive: true, key: "privB", label: "响应方 B 加密私钥 de_B (G2, hex)", labelKey: "op.sm9KeyExchange.param.privB", type: "text", default: "", placeholder: "G2 点 129B (04||...) 或 128B" },
    { key: "idA", label: "发起方标识 ID_A", labelKey: "op.sm9KeyExchange.param.idA", type: "text", default: "Alice", placeholder: "如 Alice" },
    { key: "idB", label: "响应方标识 ID_B", labelKey: "op.sm9KeyExchange.param.idB", type: "text", default: "Bob", placeholder: "如 Bob" },
    { key: "hid", label: "hid (hex)", labelKey: "op.sm9KeyExchange.param.hid", type: "text", default: "03", placeholder: "默认 03" },
    { key: "klen", label: "共享密钥长度 klen (字节)", labelKey: "op.sm9KeyExchange.param.klen", type: "number", default: 16, placeholder: "正整数字节数，如 16 / 32" },
    { sensitive: true, key: "fixedRA", label: "固定发起方随机数 r_A (hex，可选)", labelKey: "op.sm9KeyExchange.param.fixedRA", type: "text", default: "", placeholder: "留空走统一随机源；KAT 复现用" },
    { sensitive: true, key: "fixedRB", label: "固定响应方随机数 r_B (hex，可选)", labelKey: "op.sm9KeyExchange.param.fixedRB", type: "text", default: "", placeholder: "留空走统一随机源；KAT 复现用" },
    { key: "confirm", label: "计算双向密钥确认值 (S_B / S_1 / S_A / S_2)", labelKey: "op.sm9KeyExchange.param.confirm", type: "bool", default: true },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.sm9KeyExchange.param.outputFormat",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "密钥交换报告", labelKey: "op.sm9KeyExchange.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.sm9KeyExchange.outputFormat.json" },
      ],
    },
  ],
  run: (_text, p = {}) => {
    assertSmModuleReadySync("sm9KeyExchange");
    const idA = p.idA == null || String(p.idA) === "" ? "Alice" : String(p.idA);
    const idB = p.idB == null || String(p.idB) === "" ? "Bob" : String(p.idB);
    const res = sm9KeyExchangeFull({
      masterPubInput: p.masterPub,
      idA,
      idB,
      privAInput: p.privA,
      privBInput: p.privB,
      hid: p.hid ?? "03",
      klen: p.klen ?? 16,
      fixedRA: p.fixedRA,
      fixedRB: p.fixedRB,
      confirm: p.confirm !== false,
    });
    const outFmt = String(p.outputFormat || "report").toLowerCase();
    if (outFmt === "json") {
      return {
        text: JSON.stringify({
          idA,
          idB,
          hid: parseHidByte(p.hid, 0x03),
          klen: res.klen,
          rAHex: res.rAHex,
          rAUncompressedHex: res.rAUncompressedHex,
          rBHex: res.rBHex,
          rBUncompressedHex: res.rBUncompressedHex,
          g1Hex: res.g1Hex,
          g2Hex: res.g2Hex,
          g3Hex: res.g3Hex,
          skHex: res.skHex,
          skBHex: res.skBHex,
          sBHex: res.sBHex,
          s1Hex: res.s1Hex,
          sAHex: res.sAHex,
          s2Hex: res.s2Hex,
          confirmedB: res.confirmedB,
          confirmedA: res.confirmedA,
        }, null, 2),
        sensitive: true,
      };
    }
    const lines = [
      `=== SM9 两方密钥交换 (GM/T 0044.3-2016) ===`,
      `发起方 ID_A = ${idA}，响应方 ID_B = ${idB}，klen = ${res.klen} 字节`,
      `临时公钥 R_A (65B) = ${res.rAUncompressedHex}`,
      `临时公钥 R_B (65B) = ${res.rBUncompressedHex}`,
      `协商密钥 SK (${res.klen}B) = ${res.skHex}`,
      `双方派生一致性 (SK_A == SK_B) = 通过 ✓`,
    ];
    if (res.sBHex) {
      lines.push(`密钥确认 B→A: S_B = S_1 = ${res.sBHex} (${res.confirmedB ? "校验通过 ✓" : "失败 ✗"})`);
      lines.push(`密钥确认 A→B: S_A = S_2 = ${res.sAHex} (${res.confirmedA ? "校验通过 ✓" : "失败 ✗"})`);
    }
    lines.push(`⚠ 警告：SK 与临时私钥材料敏感，已禁止自动缓存落盘。`);
    return { text: lines.join("\n"), sensitive: true };
  },
});
