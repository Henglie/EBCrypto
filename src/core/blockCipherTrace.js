/*
 * blockCipherTrace.js — SM4 (GB/T 32907-2016) & AES (FIPS 197) round-by-round trace engine.
 *
 * Pure JS, zero UI/DOM dependencies, zero network/backend API, zero randomness.
 * Reuses single-source-of-truth byte codecs (bytesIo.js) and padding (modern.js).
 */
import { register } from "./registry.js";
import { hexToBytes, bytesToHex, b64ToBytes } from "./bytesIo.js";
import { padBytes, unpadBytes, normalizePadding } from "./modern.js";

const te = new TextEncoder();

// ============================================================
// Standard Published Test Vectors (GB/T 32907-2016 & FIPS 197)
// ============================================================
export const STANDARD_BLOCK_VECTORS = Object.freeze({
  sm4_gbt32907_a1: Object.freeze({
    id: "sm4_gbt32907_a1",
    alg: "SM4",
    standard: "GB/T 32907-2016 Appendix A.1",
    labelZh: "SM4 标准向量 (GB/T 32907-2016 附录 A.1)",
    labelEn: "SM4 Standard Vector (GB/T 32907-2016 Appendix A.1)",
    mode: "ECB",
    padding: "none",
    dir: "encrypt",
    key: "0123456789abcdeffedcba9876543210",
    iv: "",
    pt: "0123456789abcdeffedcba9876543210",
    ct: "681edf34d206965e86b3e94f536e4246",
    dataEnc: "hex",
  }),
  aes128_fips197_b: Object.freeze({
    id: "aes128_fips197_b",
    alg: "AES-128",
    standard: "FIPS 197 Appendix B",
    labelZh: "AES-128 标准向量 (FIPS 197 附录 B)",
    labelEn: "AES-128 Standard Vector (FIPS 197 Appendix B)",
    mode: "ECB",
    padding: "none",
    dir: "encrypt",
    key: "2b7e151628aed2a6abf7158809cf4f3c",
    iv: "",
    pt: "3243f6a8885a308d313198a2e0370734",
    ct: "3925841d02dc09fbdc118597196a0b32",
    dataEnc: "hex",
  }),
  aes128_fips197_c1: Object.freeze({
    id: "aes128_fips197_c1",
    alg: "AES-128",
    standard: "FIPS 197 Appendix C.1",
    labelZh: "AES-128 标准向量 (FIPS 197 附录 C.1)",
    labelEn: "AES-128 Standard Vector (FIPS 197 Appendix C.1)",
    mode: "ECB",
    padding: "none",
    dir: "encrypt",
    key: "000102030405060708090a0b0c0d0e0f",
    iv: "",
    pt: "00112233445566778899aabbccddeeff",
    ct: "69c4e0d86a7b0430d8cdb78070b4c55a",
    dataEnc: "hex",
  }),
  aes192_fips197_c2: Object.freeze({
    id: "aes192_fips197_c2",
    alg: "AES-192",
    standard: "FIPS 197 Appendix C.2",
    labelZh: "AES-192 标准向量 (FIPS 197 附录 C.2)",
    labelEn: "AES-192 Standard Vector (FIPS 197 Appendix C.2)",
    mode: "ECB",
    padding: "none",
    dir: "encrypt",
    key: "000102030405060708090a0b0c0d0e0f1011121314151617",
    iv: "",
    pt: "00112233445566778899aabbccddeeff",
    ct: "dda97ca4864cdfe06eaf70a0ec0d7191",
    dataEnc: "hex",
  }),
  aes256_fips197_c3: Object.freeze({
    id: "aes256_fips197_c3",
    alg: "AES-256",
    standard: "FIPS 197 Appendix C.3",
    labelZh: "AES-256 标准向量 (FIPS 197 附录 C.3)",
    labelEn: "AES-256 Standard Vector (FIPS 197 Appendix C.3)",
    mode: "ECB",
    padding: "none",
    dir: "encrypt",
    key: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    iv: "",
    pt: "00112233445566778899aabbccddeeff",
    ct: "8ea2b7ca516745bfeafc49904b496089",
    dataEnc: "hex",
  }),
});

// ============================================================
// Shared Helpers
// ============================================================
const TRACE_MODES = new Set(["ECB", "CBC", "CTR", "OFB", "CFB"]);
const HARD_INPUT_LIMIT = 1048576; // 1 MiB safety ceiling

function hex32(v) {
  return (v >>> 0).toString(16).padStart(8, "0");
}

function hex8(v) {
  return (v & 0xff).toString(16).padStart(2, "0");
}

function readU32BE(bytes, off) {
  return ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0;
}

function writeU32BE(bytes, off, v) {
  bytes[off] = (v >>> 24) & 0xff;
  bytes[off + 1] = (v >>> 16) & 0xff;
  bytes[off + 2] = (v >>> 8) & 0xff;
  bytes[off + 3] = v & 0xff;
}

function rotl32(x, n) {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

function xorBytes(a, b) {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] ^ b[i];
  return out;
}

function incCounterBE(ctr) {
  for (let i = ctr.length - 1; i >= 0; i--) {
    ctr[i] = (ctr[i] + 1) & 0xff;
    if (ctr[i] !== 0) break;
  }
}

function resolveBytes(value, enc = "hex", label = "data") {
  if (value instanceof Uint8Array) return value;
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (Array.isArray(value)) return Uint8Array.from(value);
  if (typeof value === "string") {
    switch (enc) {
      case "hex":
        return hexToBytes(value.replace(/\s+/g, ""));
      case "base64":
        return b64ToBytes(value);
      case "latin1": {
        const out = new Uint8Array(value.length);
        for (let i = 0; i < value.length; i++) out[i] = value.charCodeAt(i) & 0xff;
        return out;
      }
      case "utf8":
        return te.encode(value);
      default:
        throw new Error(`不支持的编码格式: ${enc}`);
    }
  }
  throw new Error(`缺少或非法的 ${label} 输入`);
}

function rawBytesOrNull(p, text) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  const raw = b instanceof Uint8Array ? b : new Uint8Array(b);
  const t = te.encode(String(text == null ? "" : text));
  if (raw.length === t.length) {
    let same = true;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] !== t[i]) {
        same = false;
        break;
      }
    }
    if (same) return null;
  }
  return raw;
}

function validateTraceOptions({ mode = "ECB", padding = "none", dir = "encrypt", maxInputBytes = 4096, maxEvents = 10000 }) {
  const normMode = String(mode || "ECB").trim().toUpperCase();
  if (!TRACE_MODES.has(normMode)) {
    throw new Error(`不支持的分组模式: ${mode}（仅支持 ECB/CBC/CTR/OFB/CFB）`);
  }
  const normDir = String(dir || "encrypt").trim().toLowerCase();
  if (normDir !== "encrypt" && normDir !== "decrypt") {
    throw new Error(`不支持的方向: ${dir}（仅支持 encrypt/decrypt）`);
  }
  const normPad = normalizePadding(padding === undefined ? "none" : padding);
  const maxIn = Number(maxInputBytes);
  const maxEv = Number(maxEvents);
  if (!Number.isInteger(maxIn) || maxIn < 1) {
    throw new Error(`maxInputBytes 必须为正整数（当前 ${maxInputBytes}）`);
  }
  if (!Number.isInteger(maxEv) || maxEv < 1) {
    throw new Error(`maxEvents 必须为正整数（当前 ${maxEvents}）`);
  }
  return { normMode, normDir, normPad, maxIn, maxEv };
}

function resolveModeIv(ivInput, normMode, ivEnc) {
  if (normMode === "ECB") return new Uint8Array(16);
  if (ivInput == null || (typeof ivInput === "string" && ivInput.replace(/\s+/g, "") === "") || (ivInput.length === 0)) {
    throw new Error(`${normMode} 模式必须提供 16 字节 IV / Nonce`);
  }
  const iv = resolveBytes(ivInput, ivEnc || "hex", "IV");
  if (iv.length !== 16) {
    throw new Error(`${normMode} 模式 IV 必须为 16 字节（当前 ${iv.length} 字节）`);
  }
  return iv;
}

// ============================================================
// SM4 Core & Tracer (GB/T 32907-2016)
// ============================================================
const SM4_SBOX = new Uint8Array([
  0xd6, 0x90, 0xe9, 0xfe, 0xcc, 0xe1, 0x3d, 0xb7, 0x16, 0xb6, 0x14, 0xc2, 0x28, 0xfb, 0x2c, 0x05,
  0x2b, 0x67, 0x9a, 0x76, 0x2a, 0xbe, 0x04, 0xc3, 0xaa, 0x44, 0x13, 0x26, 0x49, 0x86, 0x06, 0x99,
  0x9c, 0x42, 0x50, 0xf4, 0x91, 0xef, 0x98, 0x7a, 0x33, 0x54, 0x0b, 0x43, 0xed, 0xcf, 0xac, 0x62,
  0xe4, 0xb3, 0x1c, 0xa9, 0xc9, 0x08, 0xe8, 0x95, 0x80, 0xdf, 0x94, 0xfa, 0x75, 0x8f, 0x3f, 0xa6,
  0x47, 0x07, 0xa7, 0xfc, 0xf3, 0x73, 0x17, 0xba, 0x83, 0x59, 0x3c, 0x19, 0xe6, 0x85, 0x4f, 0xa8,
  0x68, 0x6b, 0x81, 0xb2, 0x71, 0x64, 0xda, 0x8b, 0xf8, 0xeb, 0x0f, 0x4b, 0x70, 0x56, 0x9d, 0x35,
  0x1e, 0x24, 0x0e, 0x5e, 0x63, 0x58, 0xd1, 0xa2, 0x25, 0x22, 0x7c, 0x3b, 0x01, 0x21, 0x78, 0x87,
  0xd4, 0x00, 0x46, 0x57, 0x9f, 0xd3, 0x27, 0x52, 0x4c, 0x36, 0x02, 0xe7, 0xa0, 0xc4, 0xc8, 0x9e,
  0xea, 0xbf, 0x8a, 0xd2, 0x40, 0xc7, 0x38, 0xb5, 0xa3, 0xf7, 0xf2, 0xce, 0xf9, 0x61, 0x15, 0xa1,
  0xe0, 0xae, 0x5d, 0xa4, 0x9b, 0x34, 0x1a, 0x55, 0xad, 0x93, 0x32, 0x30, 0xf5, 0x8c, 0xb1, 0xe3,
  0x1d, 0xf6, 0xe2, 0x2e, 0x82, 0x66, 0xca, 0x60, 0xc0, 0x29, 0x23, 0xab, 0x0d, 0x53, 0x4e, 0x6f,
  0xd5, 0xdb, 0x37, 0x45, 0xde, 0xfd, 0x8e, 0x2f, 0x03, 0xff, 0x6a, 0x72, 0x6d, 0x6c, 0x5b, 0x51,
  0x8d, 0x1b, 0xaf, 0x92, 0xbb, 0xdd, 0xbc, 0x7f, 0x11, 0xd9, 0x5c, 0x41, 0x1f, 0x10, 0x5a, 0xd8,
  0x0a, 0xc1, 0x31, 0x88, 0xa5, 0xcd, 0x7b, 0xbd, 0x2d, 0x74, 0xd0, 0x12, 0xb8, 0xe5, 0xb4, 0xb0,
  0x89, 0x69, 0x97, 0x4a, 0x0c, 0x96, 0x77, 0x7e, 0x65, 0xb9, 0xf1, 0x09, 0xc5, 0x6e, 0xc6, 0x84,
  0x18, 0xf0, 0x7d, 0xec, 0x3a, 0xdc, 0x4d, 0x20, 0x79, 0xee, 0x5f, 0x3e, 0xd7, 0xcb, 0x39, 0x48,
]);

const SM4_FK = [0xa3b1bac6, 0x56aa3350, 0x677d9197, 0xb27022dc];
const SM4_CK = [
  0x00070e15, 0x1c232a31, 0x383f464d, 0x545b6269,
  0x70777e85, 0x8c939aa1, 0xa8afb6bd, 0xc4cbd2d9,
  0xe0e7eef5, 0xfc030a11, 0x181f262d, 0x343b4249,
  0x50575e65, 0x6c737a81, 0x888f969d, 0xa4abb2b9,
  0xc0c7ced5, 0xdce3eaf1, 0xf8ff060d, 0x141b2229,
  0x30373e45, 0x4c535a61, 0x686f767d, 0x848b9299,
  0xa0a7aeb5, 0xbcc3cad1, 0xd8dfe6ed, 0xf4fb0209,
  0x10171e25, 0x2c333a41, 0x484f565d, 0x646b7279,
];

function sm4Tau(a) {
  return (
    (SM4_SBOX[(a >>> 24) & 0xff] << 24) |
    (SM4_SBOX[(a >>> 16) & 0xff] << 16) |
    (SM4_SBOX[(a >>> 8) & 0xff] << 8) |
    SM4_SBOX[a & 0xff]
  ) >>> 0;
}

function sm4L(b) {
  return (b ^ rotl32(b, 2) ^ rotl32(b, 10) ^ rotl32(b, 18) ^ rotl32(b, 24)) >>> 0;
}

function sm4Lprime(b) {
  return (b ^ rotl32(b, 13) ^ rotl32(b, 23)) >>> 0;
}

function expandSm4Key(keyBytes, maxEvents, stateCounters) {
  const MK = [
    readU32BE(keyBytes, 0),
    readU32BE(keyBytes, 4),
    readU32BE(keyBytes, 8),
    readU32BE(keyBytes, 12),
  ];
  const K = new Uint32Array(36);
  for (let i = 0; i < 4; i++) K[i] = (MK[i] ^ SM4_FK[i]) >>> 0;
  const rk = new Uint32Array(32);
  const rounds = [];

  for (let i = 0; i < 32; i++) {
    const xorA = (K[i + 1] ^ K[i + 2] ^ K[i + 3] ^ SM4_CK[i]) >>> 0;
    const tauA = sm4Tau(xorA);
    const lPrime = sm4Lprime(tauA);
    const nextK = (K[i] ^ lPrime) >>> 0;
    K[i + 4] = nextK;
    rk[i] = nextK;

    if (stateCounters.events < maxEvents) {
      rounds.push({
        round: i + 1,
        i,
        window: [hex32(K[i]), hex32(K[i + 1]), hex32(K[i + 2]), hex32(K[i + 3])],
        ck: hex32(SM4_CK[i]),
        xorA: hex32(xorA),
        tauA: hex32(tauA),
        lPrime: hex32(lPrime),
        rk: hex32(nextK),
      });
      stateCounters.events++;
    } else {
      stateCounters.truncated = true;
      stateCounters.truncationReason = stateCounters.truncationReason || "maxEvents";
    }
  }

  return {
    rkWords: rk,
    keySchedule: {
      MK: MK.map(hex32),
      K_init: [hex32(K[0]), hex32(K[1]), hex32(K[2]), hex32(K[3])],
      rounds,
      rk: Array.from(rk, hex32),
    },
  };
}

function runSm4Block(block16, rkWords, useReverseRk, recordRounds, maxEvents, stateCounters) {
  const X = new Uint32Array(36);
  X[0] = readU32BE(block16, 0);
  X[1] = readU32BE(block16, 4);
  X[2] = readU32BE(block16, 8);
  X[3] = readU32BE(block16, 12);

  const rounds = [];
  let blockTruncated = false;

  for (let i = 0; i < 32; i++) {
    const rkIdx = useReverseRk ? 31 - i : i;
    const roundKey = rkWords[rkIdx];
    const xorT = (X[i + 1] ^ X[i + 2] ^ X[i + 3] ^ roundKey) >>> 0;
    const tau = sm4Tau(xorT);
    const linearL = sm4L(tau);
    const xNext = (X[i] ^ linearL) >>> 0;
    X[i + 4] = xNext;

    if (recordRounds) {
      if (stateCounters.events < maxEvents) {
        rounds.push({
          round: i + 1,
          i,
          xWindow: [hex32(X[i]), hex32(X[i + 1]), hex32(X[i + 2]), hex32(X[i + 3])],
          rkIndex: rkIdx,
          rk: hex32(roundKey),
          xorT: hex32(xorT),
          tau: hex32(tau),
          linearL: hex32(linearL),
          xNext: hex32(xNext),
        });
        stateCounters.events++;
      } else {
        blockTruncated = true;
        stateCounters.truncated = true;
        stateCounters.truncationReason = stateCounters.truncationReason || "maxEvents";
      }
    }
  }

  const out = new Uint8Array(16);
  writeU32BE(out, 0, X[35]);
  writeU32BE(out, 4, X[34]);
  writeU32BE(out, 8, X[33]);
  writeU32BE(out, 12, X[32]);

  return {
    out,
    initialState: [hex32(X[0]), hex32(X[1]), hex32(X[2]), hex32(X[3])],
    finalWords: [hex32(X[32]), hex32(X[33]), hex32(X[34]), hex32(X[35])],
    reverseTransform: {
      inputWords: [hex32(X[32]), hex32(X[33]), hex32(X[34]), hex32(X[35])],
      outputWords: [hex32(X[35]), hex32(X[34]), hex32(X[33]), hex32(X[32])],
      hex: bytesToHex(out),
    },
    rounds,
    truncated: blockTruncated,
  };
}

/**
 * Trace SM4 (GB/T 32907-2016) round-by-round across ECB/CBC/CFB/OFB/CTR.
 */
export function traceSm4({
  data,
  key,
  iv,
  mode = "ECB",
  padding = "none",
  dir = "encrypt",
  dataEnc = "hex",
  keyEnc = "hex",
  ivEnc = "hex",
  maxInputBytes = 4096,
  maxEvents = 10000,
} = {}) {
  const { normMode, normDir, normPad, maxIn, maxEv } = validateTraceOptions({ mode, padding, dir, maxInputBytes, maxEvents });
  const rawKey = resolveBytes(key, keyEnc, "key");
  if (rawKey.length !== 16) {
    throw new Error(`SM4 密钥必须为 16 字节（128 位 / 32 位 Hex），当前 ${rawKey.length} 字节`);
  }
  const rawData = resolveBytes(data, dataEnc, "data");
  if (rawData.length > HARD_INPUT_LIMIT) {
    throw new Error(`输入数据过大（${rawData.length} 字节，单次追踪上限 ${HARD_INPUT_LIMIT} 字节）`);
  }
  const ivBytes = resolveModeIv(iv, normMode, ivEnc);

  const isBlockMode = normMode === "ECB" || normMode === "CBC";
  if (isBlockMode && normDir === "decrypt" && rawData.length % 16 !== 0) {
    throw new Error(`SM4-${normMode} 解密密文长度必须为 16 字节整数倍（当前 ${rawData.length} 字节）`);
  }
  const workData = isBlockMode && normDir === "encrypt" ? padBytes(rawData, 16, normPad) : rawData;

  const counters = { events: 0, truncated: false, truncationReason: null };
  const { rkWords, keySchedule } = expandSm4Key(rawKey, maxEv, counters);

  const blockCount = workData.length === 0 ? 0 : Math.ceil(workData.length / 16);
  const rawOut = new Uint8Array(workData.length);
  const blocks = [];
  const useReverseRk = isBlockMode && normDir === "decrypt";

  let prev = ivBytes.slice(0, 16);
  const ctr = ivBytes.slice(0, 16);

  if (rawData.length > maxIn) {
    counters.truncated = true;
    counters.truncationReason = "maxInputBytes";
  }

  for (let idx = 0, off = 0; off < workData.length; idx++, off += 16) {
    const sliceEnd = Math.min(off + 16, workData.length);
    const inSlice = workData.subarray(off, sliceEnd);
    const byteLength = inSlice.length;

    const withinInputCap = isBlockMode ? off + 16 <= maxIn : off < maxIn;
    const canRecord = withinInputCap && counters.events < maxEv;
    if (!withinInputCap) {
      counters.truncated = true;
      counters.truncationReason = counters.truncationReason || "maxInputBytes";
    } else if (counters.events >= maxEv) {
      counters.truncated = true;
      counters.truncationReason = counters.truncationReason || "maxEvents";
    }

    let cipherInput;
    let modeState;

    if (normMode === "ECB") {
      cipherInput = inSlice;
      modeState = { mode: "ECB" };
    } else if (normMode === "CBC") {
      if (normDir === "encrypt") {
        const xored = xorBytes(inSlice, prev);
        cipherInput = xored;
        modeState = {
          mode: "CBC",
          ivOrPrevHex: bytesToHex(prev),
          preXorHex: bytesToHex(xored),
        };
      } else {
        cipherInput = inSlice;
        modeState = {
          mode: "CBC",
          ivOrPrevHex: bytesToHex(prev),
        };
      }
    } else if (normMode === "CFB") {
      cipherInput = prev;
      modeState = {
        mode: "CFB",
        ivOrPrevHex: bytesToHex(prev),
      };
    } else if (normMode === "OFB") {
      cipherInput = prev;
      modeState = {
        mode: "OFB",
        ivOrPrevHex: bytesToHex(prev),
      };
    } else {
      // CTR
      cipherInput = ctr.slice(0, 16);
      modeState = {
        mode: "CTR",
        counterHex: bytesToHex(cipherInput),
      };
    }

    const blkTrace = runSm4Block(cipherInput, rkWords, useReverseRk, canRecord, maxEv, counters);
    let blockOut;

    if (normMode === "ECB") {
      blockOut = blkTrace.out;
    } else if (normMode === "CBC") {
      if (normDir === "encrypt") {
        blockOut = blkTrace.out;
        prev = blockOut;
      } else {
        blockOut = xorBytes(blkTrace.out, prev);
        modeState.postXorHex = bytesToHex(blockOut);
        prev = inSlice;
      }
    } else if (normMode === "CFB") {
      blockOut = new Uint8Array(byteLength);
      const nextFb = new Uint8Array(16);
      for (let j = 0; j < byteLength; j++) {
        blockOut[j] = inSlice[j] ^ blkTrace.out[j];
        nextFb[j] = normDir === "encrypt" ? blockOut[j] : inSlice[j];
      }
      modeState.keystreamHex = bytesToHex(blkTrace.out.subarray(0, byteLength));
      modeState.xorResultHex = bytesToHex(blockOut);
      prev = nextFb;
    } else if (normMode === "OFB") {
      blockOut = new Uint8Array(byteLength);
      for (let j = 0; j < byteLength; j++) {
        blockOut[j] = inSlice[j] ^ blkTrace.out[j];
      }
      modeState.keystreamHex = bytesToHex(blkTrace.out.subarray(0, byteLength));
      modeState.xorResultHex = bytesToHex(blockOut);
      prev = blkTrace.out;
    } else {
      // CTR
      blockOut = new Uint8Array(byteLength);
      for (let j = 0; j < byteLength; j++) {
        blockOut[j] = inSlice[j] ^ blkTrace.out[j];
      }
      incCounterBE(ctr);
      modeState.keystreamHex = bytesToHex(blkTrace.out.subarray(0, byteLength));
      modeState.xorResultHex = bytesToHex(blockOut);
      modeState.nextCounterHex = bytesToHex(ctr);
    }

    rawOut.set(blockOut, off);

    if (canRecord) {
      blocks.push({
        index: idx,
        byteOffset: off,
        byteLength,
        cipherDirection: useReverseRk ? "decrypt" : "encrypt",
        inputHex: bytesToHex(inSlice),
        cipherInputHex: bytesToHex(cipherInput),
        modeState,
        initialState: blkTrace.initialState,
        rounds: blkTrace.rounds,
        finalWords: blkTrace.finalWords,
        reverseTransform: blkTrace.reverseTransform,
        cipherOutputHex: bytesToHex(blkTrace.out),
        outputHex: bytesToHex(blockOut),
        truncated: blkTrace.truncated,
      });
    }
  }

  const finalOut = isBlockMode && normDir === "decrypt" ? unpadBytes(rawOut, 16, normPad) : rawOut;
  const outputHex = bytesToHex(finalOut);

  return {
    meta: {
      algorithm: "SM4",
      standard: "GB/T 32907-2016",
      mode: normMode,
      dir: normDir,
      padding: isBlockMode ? normPad : `${normPad} (ignored in stream mode)`,
      paddingNormalized: normPad,
      keyBits: 128,
      blockBits: 128,
      roundsPerBlock: 32,
      inputBytes: rawData.length,
      paddedBytes: workData.length,
      outputBytesLen: finalOut.length,
      blockCount,
      tracedBlocks: blocks.length,
      eventsCount: counters.events,
      maxInputBytes: maxIn,
      maxEvents: maxEv,
      truncated: counters.truncated,
      truncationReason: counters.truncationReason,
      keyHex: bytesToHex(rawKey),
      ivHex: normMode === "ECB" ? "" : bytesToHex(ivBytes),
      inputHex: rawData.length <= maxIn ? bytesToHex(rawData) : bytesToHex(rawData.subarray(0, maxIn)),
      paddedHex: workData.length <= maxIn ? bytesToHex(workData) : bytesToHex(workData.subarray(0, maxIn)),
      outputHex,
    },
    constants: {
      FK: SM4_FK.map(hex32),
      CK: SM4_CK.map(hex32),
    },
    keySchedule,
    blocks,
    outputHex,
    outputBytes: finalOut,
  };
}

// ============================================================
// AES Core & Tracer (FIPS 197)
// ============================================================
const AES_SBOX = new Uint8Array(256);
const AES_INV_SBOX = new Uint8Array(256);
const AES_RCON_BYTES = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

function gmul(a, b) {
  let p = 0;
  let aa = a;
  let bb = b;
  for (let i = 0; i < 8 && aa && bb; i++) {
    if (bb & 1) p ^= aa;
    const hi = aa & 0x80;
    aa = (aa << 1) & 0xff;
    if (hi) aa ^= 0x1b;
    bb >>= 1;
  }
  return p;
}

(function initAesTables() {
  const inv = new Uint8Array(256);
  for (let i = 1; i < 256; i++) {
    for (let j = 1; j < 256; j++) {
      if (gmul(i, j) === 1) {
        inv[i] = j;
        break;
      }
    }
  }
  for (let i = 0; i < 256; i++) {
    let s = inv[i];
    let x = s;
    for (let c = 0; c < 4; c++) {
      x = ((x << 1) | (x >> 7)) & 0xff;
      s ^= x;
    }
    s ^= 0x63;
    AES_SBOX[i] = s;
    AES_INV_SBOX[s] = i;
  }
})();

function formatAesState(bytes16) {
  const hex = bytesToHex(bytes16);
  const matrix = [
    [hex8(bytes16[0]), hex8(bytes16[4]), hex8(bytes16[8]), hex8(bytes16[12])],
    [hex8(bytes16[1]), hex8(bytes16[5]), hex8(bytes16[9]), hex8(bytes16[13])],
    [hex8(bytes16[2]), hex8(bytes16[6]), hex8(bytes16[10]), hex8(bytes16[14])],
    [hex8(bytes16[3]), hex8(bytes16[7]), hex8(bytes16[11]), hex8(bytes16[15])],
  ];
  return { hex, matrix };
}

function wordsToBytes16(words, startIdx) {
  const out = new Uint8Array(16);
  for (let i = 0; i < 4; i++) writeU32BE(out, i * 4, words[startIdx + i]);
  return out;
}

function rotWord32(w) {
  return (((w << 8) | (w >>> 24)) >>> 0);
}

function subWord32(w) {
  return (
    (AES_SBOX[(w >>> 24) & 0xff] << 24) |
    (AES_SBOX[(w >>> 16) & 0xff] << 16) |
    (AES_SBOX[(w >>> 8) & 0xff] << 8) |
    AES_SBOX[w & 0xff]
  ) >>> 0;
}

function expandAesKey(keyBytes, maxEvents, stateCounters) {
  const Nk = keyBytes.length / 4;
  if (Nk !== 4 && Nk !== 6 && Nk !== 8) {
    throw new Error(`AES 密钥必须为 16/24/32 字节（128/192/256 位），当前 ${keyBytes.length} 字节`);
  }
  const Nr = Nk + 6;
  const totalWords = 4 * (Nr + 1);
  const w = new Uint32Array(totalWords);
  const initialWords = [];
  const words = [];

  for (let i = 0; i < Nk; i++) {
    w[i] = readU32BE(keyBytes, i * 4);
    const entry = { index: i, initial: true, word: hex32(w[i]) };
    initialWords.push({ index: i, word: hex32(w[i]) });
    if (stateCounters.events < maxEvents) {
      words.push(entry);
      stateCounters.events++;
    } else {
      stateCounters.truncated = true;
      stateCounters.truncationReason = stateCounters.truncationReason || "maxEvents";
    }
  }

  let rconIdx = 0;
  for (let i = Nk; i < totalWords; i++) {
    const prev = w[i - 1];
    let temp = prev;
    let rot = null;
    let sub = null;
    let rconWord = null;

    if (i % Nk === 0) {
      rot = rotWord32(prev);
      sub = subWord32(rot);
      rconWord = (AES_RCON_BYTES[rconIdx++] << 24) >>> 0;
      temp = (sub ^ rconWord) >>> 0;
    } else if (Nk > 6 && i % Nk === 4) {
      sub = subWord32(prev);
      temp = sub;
    }

    const xorWith = w[i - Nk];
    w[i] = (xorWith ^ temp) >>> 0;

    if (stateCounters.events < maxEvents) {
      const rec = {
        index: i,
        initial: false,
        prev: hex32(prev),
        xorWithIndex: i - Nk,
        xorWith: hex32(xorWith),
        word: hex32(w[i]),
      };
      if (rot !== null) rec.rotWord = hex32(rot);
      if (sub !== null) rec.subWord = hex32(sub);
      if (rconWord !== null) rec.rcon = hex32(rconWord);
      words.push(rec);
      stateCounters.events++;
    } else {
      stateCounters.truncated = true;
      stateCounters.truncationReason = stateCounters.truncationReason || "maxEvents";
    }
  }

  const roundKeyBytes = [];
  const roundKeys = [];
  for (let r = 0; r <= Nr; r++) {
    const b16 = wordsToBytes16(w, r * 4);
    roundKeyBytes.push(b16);
    const st = formatAesState(b16);
    roundKeys.push({
      round: r,
      words: [hex32(w[r * 4]), hex32(w[r * 4 + 1]), hex32(w[r * 4 + 2]), hex32(w[r * 4 + 3])],
      hex: st.hex,
      matrix: st.matrix,
    });
  }

  return {
    Nk,
    Nr,
    roundKeyBytes,
    roundKeys,
    keySchedule: {
      Nk,
      Nb: 4,
      Nr,
      totalWords,
      initialWords,
      words,
      expandedWords: words.filter((x) => !x.initial),
      roundKeys,
    },
  };
}

function aesSubBytesState(s) {
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = AES_SBOX[s[i]];
  return out;
}

function aesInvSubBytesState(s) {
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = AES_INV_SBOX[s[i]];
  return out;
}

function aesShiftRowsState(s) {
  const out = new Uint8Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[r + 4 * c] = s[r + 4 * ((c + r) % 4)];
    }
  }
  return out;
}

function aesInvShiftRowsState(s) {
  const out = new Uint8Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[r + 4 * c] = s[r + 4 * ((c + 4 - r) % 4)];
    }
  }
  return out;
}

function aesMixColumnsState(s) {
  const out = new Uint8Array(16);
  for (let c = 0; c < 4; c++) {
    const o = c * 4;
    const a0 = s[o], a1 = s[o + 1], a2 = s[o + 2], a3 = s[o + 3];
    out[o] = gmul(a0, 2) ^ gmul(a1, 3) ^ a2 ^ a3;
    out[o + 1] = a0 ^ gmul(a1, 2) ^ gmul(a2, 3) ^ a3;
    out[o + 2] = a0 ^ a1 ^ gmul(a2, 2) ^ gmul(a3, 3);
    out[o + 3] = gmul(a0, 3) ^ a1 ^ a2 ^ gmul(a3, 2);
  }
  return out;
}

function aesInvMixColumnsState(s) {
  const out = new Uint8Array(16);
  for (let c = 0; c < 4; c++) {
    const o = c * 4;
    const a0 = s[o], a1 = s[o + 1], a2 = s[o + 2], a3 = s[o + 3];
    out[o] = gmul(a0, 14) ^ gmul(a1, 11) ^ gmul(a2, 13) ^ gmul(a3, 9);
    out[o + 1] = gmul(a0, 9) ^ gmul(a1, 14) ^ gmul(a2, 11) ^ gmul(a3, 13);
    out[o + 2] = gmul(a0, 13) ^ gmul(a1, 9) ^ gmul(a2, 14) ^ gmul(a3, 11);
    out[o + 3] = gmul(a0, 11) ^ gmul(a1, 13) ^ gmul(a2, 9) ^ gmul(a3, 14);
  }
  return out;
}

function runAesEncryptBlock(block16, Nr, roundKeyBytes, roundKeysMeta, recordRounds, maxEvents, stateCounters) {
  let state = xorBytes(block16, roundKeyBytes[0]);
  const initialAddRoundKey = recordRounds
    ? {
        roundKeyIndex: 0,
        inputState: formatAesState(block16),
        roundKey: roundKeysMeta[0],
        afterAddRoundKey: formatAesState(state),
      }
    : null;

  const rounds = [];
  let blockTruncated = false;

  for (let r = 1; r <= Nr; r++) {
    const start = state;
    const sb = aesSubBytesState(start);
    const sr = aesShiftRowsState(sb);
    const mc = r < Nr ? aesMixColumnsState(sr) : null;
    const end = xorBytes(mc || sr, roundKeyBytes[r]);
    state = end;

    if (recordRounds) {
      if (stateCounters.events < maxEvents) {
        rounds.push({
          round: r,
          startState: formatAesState(start),
          subBytes: formatAesState(sb),
          shiftRows: formatAesState(sr),
          mixColumns: mc ? formatAesState(mc) : null,
          roundKeyIndex: r,
          roundKey: roundKeysMeta[r],
          endState: formatAesState(end),
        });
        stateCounters.events++;
      } else {
        blockTruncated = true;
        stateCounters.truncated = true;
        stateCounters.truncationReason = stateCounters.truncationReason || "maxEvents";
      }
    }
  }

  return {
    out: state,
    initialAddRoundKey,
    rounds,
    truncated: blockTruncated,
  };
}

// Standard Inverse Cipher (FIPS 197 Section 5.3) so intermediate states align with FIPS 197 Appendix C.
function runAesDecryptBlock(block16, Nr, roundKeyBytes, roundKeysMeta, recordRounds, maxEvents, stateCounters) {
  let state = xorBytes(block16, roundKeyBytes[Nr]);
  const initialAddRoundKey = recordRounds
    ? {
        roundKeyIndex: Nr,
        inputState: formatAesState(block16),
        roundKey: roundKeysMeta[Nr],
        afterAddRoundKey: formatAesState(state),
      }
    : null;

  const rounds = [];
  let blockTruncated = false;

  for (let r = 1; r <= Nr; r++) {
    const rkIdx = Nr - r;
    const start = state;
    const isr = aesInvShiftRowsState(start);
    const isb = aesInvSubBytesState(isr);
    const add = xorBytes(isb, roundKeyBytes[rkIdx]);
    const imc = r < Nr ? aesInvMixColumnsState(add) : null;
    const end = imc || add;
    state = end;

    if (recordRounds) {
      if (stateCounters.events < maxEvents) {
        rounds.push({
          round: r,
          fipsRound: rkIdx,
          startState: formatAesState(start),
          invShiftRows: formatAesState(isr),
          invSubBytes: formatAesState(isb),
          roundKeyIndex: rkIdx,
          roundKey: roundKeysMeta[rkIdx],
          afterAddRoundKey: formatAesState(add),
          invMixColumns: imc ? formatAesState(imc) : null,
          endState: formatAesState(end),
        });
        stateCounters.events++;
      } else {
        blockTruncated = true;
        stateCounters.truncated = true;
        stateCounters.truncationReason = stateCounters.truncationReason || "maxEvents";
      }
    }
  }

  return {
    out: state,
    initialAddRoundKey,
    rounds,
    truncated: blockTruncated,
  };
}

/**
 * Trace AES-128 / AES-192 / AES-256 (FIPS 197) round-by-round across ECB/CBC/CFB/OFB/CTR.
 */
export function traceAes({
  data,
  key,
  iv,
  mode = "ECB",
  padding = "none",
  dir = "encrypt",
  dataEnc = "hex",
  keyEnc = "hex",
  ivEnc = "hex",
  maxInputBytes = 4096,
  maxEvents = 10000,
} = {}) {
  const { normMode, normDir, normPad, maxIn, maxEv } = validateTraceOptions({ mode, padding, dir, maxInputBytes, maxEvents });
  const rawKey = resolveBytes(key, keyEnc, "key");
  if (![16, 24, 32].includes(rawKey.length)) {
    throw new Error(`AES 密钥必须为 16/24/32 字节（128/192/256 位），当前 ${rawKey.length} 字节`);
  }
  const keyBits = rawKey.length * 8;
  const algName = `AES-${keyBits}`;

  const rawData = resolveBytes(data, dataEnc, "data");
  if (rawData.length > HARD_INPUT_LIMIT) {
    throw new Error(`输入数据过大（${rawData.length} 字节，单次追踪上限 ${HARD_INPUT_LIMIT} 字节）`);
  }
  const ivBytes = resolveModeIv(iv, normMode, ivEnc);

  const isBlockMode = normMode === "ECB" || normMode === "CBC";
  if (isBlockMode && normDir === "decrypt" && rawData.length % 16 !== 0) {
    throw new Error(`${algName}-${normMode} 解密密文长度必须为 16 字节整数倍（当前 ${rawData.length} 字节）`);
  }
  const workData = isBlockMode && normDir === "encrypt" ? padBytes(rawData, 16, normPad) : rawData;

  const counters = { events: 0, truncated: false, truncationReason: null };
  const { Nk, Nr, roundKeyBytes, roundKeys, keySchedule } = expandAesKey(rawKey, maxEv, counters);

  const blockCount = workData.length === 0 ? 0 : Math.ceil(workData.length / 16);
  const rawOut = new Uint8Array(workData.length);
  const blocks = [];
  const useDecryptKernel = isBlockMode && normDir === "decrypt";

  let prev = ivBytes.slice(0, 16);
  const ctr = ivBytes.slice(0, 16);

  if (rawData.length > maxIn) {
    counters.truncated = true;
    counters.truncationReason = "maxInputBytes";
  }

  for (let idx = 0, off = 0; off < workData.length; idx++, off += 16) {
    const sliceEnd = Math.min(off + 16, workData.length);
    const inSlice = workData.subarray(off, sliceEnd);
    const byteLength = inSlice.length;

    const withinInputCap = isBlockMode ? off + 16 <= maxIn : off < maxIn;
    const canRecord = withinInputCap && counters.events < maxEv;
    if (!withinInputCap) {
      counters.truncated = true;
      counters.truncationReason = counters.truncationReason || "maxInputBytes";
    } else if (counters.events >= maxEv) {
      counters.truncated = true;
      counters.truncationReason = counters.truncationReason || "maxEvents";
    }

    let cipherInput;
    let modeState;

    if (normMode === "ECB") {
      cipherInput = inSlice;
      modeState = { mode: "ECB" };
    } else if (normMode === "CBC") {
      if (normDir === "encrypt") {
        const xored = xorBytes(inSlice, prev);
        cipherInput = xored;
        modeState = {
          mode: "CBC",
          ivOrPrevHex: bytesToHex(prev),
          preXorHex: bytesToHex(xored),
        };
      } else {
        cipherInput = inSlice;
        modeState = {
          mode: "CBC",
          ivOrPrevHex: bytesToHex(prev),
        };
      }
    } else if (normMode === "CFB") {
      cipherInput = prev;
      modeState = {
        mode: "CFB",
        ivOrPrevHex: bytesToHex(prev),
      };
    } else if (normMode === "OFB") {
      cipherInput = prev;
      modeState = {
        mode: "OFB",
        ivOrPrevHex: bytesToHex(prev),
      };
    } else {
      cipherInput = ctr.slice(0, 16);
      modeState = {
        mode: "CTR",
        counterHex: bytesToHex(cipherInput),
      };
    }

    const blkTrace = useDecryptKernel
      ? runAesDecryptBlock(cipherInput, Nr, roundKeyBytes, roundKeys, canRecord, maxEv, counters)
      : runAesEncryptBlock(cipherInput, Nr, roundKeyBytes, roundKeys, canRecord, maxEv, counters);

    let blockOut;
    if (normMode === "ECB") {
      blockOut = blkTrace.out;
    } else if (normMode === "CBC") {
      if (normDir === "encrypt") {
        blockOut = blkTrace.out;
        prev = blockOut;
      } else {
        blockOut = xorBytes(blkTrace.out, prev);
        modeState.postXorHex = bytesToHex(blockOut);
        prev = inSlice;
      }
    } else if (normMode === "CFB") {
      blockOut = new Uint8Array(byteLength);
      const nextFb = new Uint8Array(16);
      for (let j = 0; j < byteLength; j++) {
        blockOut[j] = inSlice[j] ^ blkTrace.out[j];
        nextFb[j] = normDir === "encrypt" ? blockOut[j] : inSlice[j];
      }
      modeState.keystreamHex = bytesToHex(blkTrace.out.subarray(0, byteLength));
      modeState.xorResultHex = bytesToHex(blockOut);
      prev = nextFb;
    } else if (normMode === "OFB") {
      blockOut = new Uint8Array(byteLength);
      for (let j = 0; j < byteLength; j++) {
        blockOut[j] = inSlice[j] ^ blkTrace.out[j];
      }
      modeState.keystreamHex = bytesToHex(blkTrace.out.subarray(0, byteLength));
      modeState.xorResultHex = bytesToHex(blockOut);
      prev = blkTrace.out;
    } else {
      blockOut = new Uint8Array(byteLength);
      for (let j = 0; j < byteLength; j++) {
        blockOut[j] = inSlice[j] ^ blkTrace.out[j];
      }
      incCounterBE(ctr);
      modeState.keystreamHex = bytesToHex(blkTrace.out.subarray(0, byteLength));
      modeState.xorResultHex = bytesToHex(blockOut);
      modeState.nextCounterHex = bytesToHex(ctr);
    }

    rawOut.set(blockOut, off);

    if (canRecord) {
      blocks.push({
        index: idx,
        byteOffset: off,
        byteLength,
        cipherDirection: useDecryptKernel ? "decrypt" : "encrypt",
        inputHex: bytesToHex(inSlice),
        cipherInputHex: bytesToHex(cipherInput),
        modeState,
        initialAddRoundKey: blkTrace.initialAddRoundKey,
        rounds: blkTrace.rounds,
        cipherOutputHex: bytesToHex(blkTrace.out),
        cipherOutputMatrix: formatAesState(blkTrace.out).matrix,
        outputHex: bytesToHex(blockOut),
        truncated: blkTrace.truncated,
      });
    }
  }

  const finalOut = isBlockMode && normDir === "decrypt" ? unpadBytes(rawOut, 16, normPad) : rawOut;
  const outputHex = bytesToHex(finalOut);

  return {
    meta: {
      algorithm: algName,
      standard: "FIPS 197",
      mode: normMode,
      dir: normDir,
      padding: isBlockMode ? normPad : `${normPad} (ignored in stream mode)`,
      paddingNormalized: normPad,
      keyBits,
      Nk,
      Nr,
      blockBits: 128,
      roundsPerBlock: Nr,
      inputBytes: rawData.length,
      paddedBytes: workData.length,
      outputBytesLen: finalOut.length,
      blockCount,
      tracedBlocks: blocks.length,
      eventsCount: counters.events,
      maxInputBytes: maxIn,
      maxEvents: maxEv,
      truncated: counters.truncated,
      truncationReason: counters.truncationReason,
      keyHex: bytesToHex(rawKey),
      ivHex: normMode === "ECB" ? "" : bytesToHex(ivBytes),
      inputHex: rawData.length <= maxIn ? bytesToHex(rawData) : bytesToHex(rawData.subarray(0, maxIn)),
      paddedHex: workData.length <= maxIn ? bytesToHex(workData) : bytesToHex(workData.subarray(0, maxIn)),
      outputHex,
    },
    constants: {
      Nk,
      Nb: 4,
      Nr,
      Rcon: AES_RCON_BYTES.slice(0, Nr === 10 ? 10 : Nr === 12 ? 8 : 7).map((b) => hex32((b << 24) >>> 0)),
    },
    keySchedule,
    blocks,
    outputHex,
    outputBytes: finalOut,
  };
}

// ============================================================
// Readable Text / Table Formatter (CLI / MCP / Op Output)
// ============================================================
function formatMatrixLines(matrix, indent = "      ") {
  return matrix.map((row) => indent + "[ " + row.join("  ") + " ]");
}

function formatModeStateLines(b) {
  const m = b.modeState;
  const lines = [];
  if (!m) return lines;
  if (m.mode === "ECB") {
    lines.push(`  Mode Step (ECB): direct block input = ${b.cipherInputHex}`);
  } else if (m.mode === "CBC") {
    lines.push(`  Mode Step (CBC): prev/IV = ${m.ivOrPrevHex}`);
    if (m.preXorHex) lines.push(`    Pre-XOR  (P ⊕ prev)   = ${m.preXorHex}`);
    if (m.postXorHex) lines.push(`    Post-XOR (D ⊕ prev)   = ${m.postXorHex}`);
  } else if (m.mode === "CFB") {
    lines.push(`  Mode Step (CFB): feedback = ${m.ivOrPrevHex}`);
    lines.push(`    Keystream = ${m.keystreamHex} | Output (in ⊕ ks) = ${m.xorResultHex}`);
  } else if (m.mode === "OFB") {
    lines.push(`  Mode Step (OFB): feedback = ${m.ivOrPrevHex}`);
    lines.push(`    Keystream = ${m.keystreamHex} | Output (in ⊕ ks) = ${m.xorResultHex}`);
  } else if (m.mode === "CTR") {
    lines.push(`  Mode Step (CTR): counter = ${m.counterHex} -> next = ${m.nextCounterHex}`);
    lines.push(`    Keystream = ${m.keystreamHex} | Output (in ⊕ ks) = ${m.xorResultHex}`);
  }
  return lines;
}

export function formatTraceText(trace) {
  if (!trace || !trace.meta) throw new Error("无效的 trace 数据");
  const { meta, constants, keySchedule, blocks } = trace;
  const lines = [];

  lines.push(`=== ${meta.algorithm} (${meta.standard}) Round-by-Round Trace ===`);
  lines.push(
    `Direction: ${meta.dir} | Mode: ${meta.mode} | Padding: ${meta.padding} | ` +
    `Input: ${meta.inputBytes} B | Padded: ${meta.paddedBytes} B | Blocks: ${meta.tracedBlocks}/${meta.blockCount}`
  );
  lines.push(`Key (${meta.keyBits}-bit): ${meta.keyHex}`);
  if (meta.ivHex) lines.push(`IV / Nonce: ${meta.ivHex}`);
  lines.push(`Input Hex : ${meta.inputHex || "(empty)"}`);
  if (meta.paddedHex !== meta.inputHex) lines.push(`Padded Hex: ${meta.paddedHex}`);
  lines.push(`Output Hex: ${meta.outputHex || "(empty)"}`);
  if (meta.truncated) {
    lines.push(
      `[TRUNCATED: reason=${meta.truncationReason}, tracedBlocks=${meta.tracedBlocks}/${meta.blockCount}, events=${meta.eventsCount}/${meta.maxEvents}]`
    );
  }
  lines.push("");

  if (meta.algorithm === "SM4") {
    lines.push("--- Constants (GB/T 32907-2016) ---");
    lines.push(`  FK = [${constants.FK.join(", ")}]`);
    for (let i = 0; i < constants.CK.length; i += 8) {
      lines.push(`  CK[${String(i).padStart(2, "0")}..${String(Math.min(i + 7, 31)).padStart(2, "0")}] = ${constants.CK.slice(i, i + 8).join(" ")}`);
    }
    lines.push("");

    lines.push("--- Key Schedule (32 Rounds) ---");
    lines.push(`  MK     = [${keySchedule.MK.join(", ")}]`);
    lines.push(`  K_init = [${keySchedule.K_init.join(", ")}]  (MK ⊕ FK)`);
    lines.push("  Round | K[i..i+3]                             | CK[i]    | XorA     | Tau(A)   | L'(Tau)  | rk[i]=K[i+4]");
    for (const r of keySchedule.rounds) {
      lines.push(
        `  ${String(r.round).padStart(5)} | ${r.window.join(" ")} | ${r.ck} | ${r.xorA} | ${r.tauA} | ${r.lPrime} | ${r.rk}`
      );
    }
    lines.push("");

    lines.push(`--- Block Cipher Trace (${blocks.length} traced) ---`);
    for (const b of blocks) {
      lines.push(`Block #${b.index} (offset=${b.byteOffset}, len=${b.byteLength}B, kernel=${b.cipherDirection})`);
      lines.push(...formatModeStateLines(b));
      lines.push(`  Initial X[0..3] = [${b.initialState.join(", ")}]`);
      lines.push("  Round | X[i..i+3]                             | rk       | XorT     | Tau(T)   | L(Tau)   | X[i+4]");
      for (const r of b.rounds) {
        lines.push(
          `  ${String(r.round).padStart(5)} | ${r.xWindow.join(" ")} | ${r.rk} | ${r.xorT} | ${r.tau} | ${r.linearL} | ${r.xNext}`
        );
      }
      if (b.truncated) lines.push("  [Block rounds truncated by maxEvents]");
      lines.push(`  Reverse R(X35,X34,X33,X32) = [${b.reverseTransform.outputWords.join(", ")}] -> ${b.cipherOutputHex}`);
      lines.push(`  Block Output Hex = ${b.outputHex}`);
      lines.push("");
    }
  } else {
    lines.push(`--- Constants (${meta.algorithm}, FIPS 197) ---`);
    lines.push(`  Nk=${constants.Nk}, Nb=${constants.Nb}, Nr=${constants.Nr}, Rcon=[${constants.Rcon.join(", ")}]`);
    lines.push("");

    lines.push(`--- Key Schedule (${keySchedule.totalWords} Words -> ${keySchedule.roundKeys.length} Round Keys) ---`);
    lines.push("  Initial Words: " + keySchedule.initialWords.map((w) => `w[${w.index}]=${w.word}`).join(" "));
    lines.push("  Idx | Prev     | RotWord  | SubWord  | Rcon     | w[i-Nk]  | w[i]");
    for (const w of keySchedule.expandedWords) {
      lines.push(
        `  w${String(w.index).padStart(2, "0")} | ${w.prev} | ${w.rotWord || "--------"} | ${w.subWord || "--------"} | ${w.rcon || "--------"} | ${w.xorWith} | ${w.word}`
      );
    }
    lines.push("  Round Keys (4x4 column-major):");
    for (const rk of keySchedule.roundKeys) {
      lines.push(`    RK[${String(rk.round).padStart(2, "0")}] = ${rk.hex}  ([${rk.words.join(" ")}])`);
    }
    lines.push("");

    lines.push(`--- Block Cipher Trace (${blocks.length} traced) ---`);
    for (const b of blocks) {
      lines.push(`Block #${b.index} (offset=${b.byteOffset}, len=${b.byteLength}B, kernel=${b.cipherDirection})`);
      lines.push(...formatModeStateLines(b));
      if (b.initialAddRoundKey) {
        lines.push(
          `  Round 00 AddRoundKey(RK[${b.initialAddRoundKey.roundKeyIndex}]): ` +
          `${b.initialAddRoundKey.inputState.hex} ⊕ ${b.initialAddRoundKey.roundKey.hex} = ${b.initialAddRoundKey.afterAddRoundKey.hex}`
        );
      }
      for (const r of b.rounds) {
        if (b.cipherDirection === "decrypt") {
          lines.push(
            `  Round ${String(r.round).padStart(2, "0")} (RK[${r.roundKeyIndex}]): ` +
            `start=${r.startState.hex} -> invShiftRows=${r.invShiftRows.hex} -> invSubBytes=${r.invSubBytes.hex}`
          );
          lines.push(
            `           afterAddRK=${r.afterAddRoundKey.hex}` +
            (r.invMixColumns ? ` -> invMixCols=${r.invMixColumns.hex}` : " -> (final, no InvMixColumns)") +
            ` -> end=${r.endState.hex}`
          );
        } else {
          lines.push(
            `  Round ${String(r.round).padStart(2, "0")} (RK[${r.roundKeyIndex}]): ` +
            `start=${r.startState.hex} -> subBytes=${r.subBytes.hex} -> shiftRows=${r.shiftRows.hex}`
          );
          lines.push(
            `          ` +
            (r.mixColumns ? `mixCols=${r.mixColumns.hex}` : "(final, no MixColumns)") +
            ` ⊕ RK=${r.roundKey.hex} -> end=${r.endState.hex}`
          );
        }
        lines.push(...formatMatrixLines(r.endState.matrix, "           "));
      }
      if (b.truncated) lines.push("  [Block rounds truncated by maxEvents]");
      lines.push(`  Block Output Hex = ${b.outputHex}`);
      lines.push("");
    }
  }

  return lines.join("\n").trimEnd();
}

// ============================================================
// Operation Runner & Registry Entry
// ============================================================
function resolveOpRunConfig(text, p = {}) {
  const presetId = String(p.preset || "custom");
  const dir = String(p.dir || "encrypt").toLowerCase();

  if (presetId !== "custom") {
    const vec = STANDARD_BLOCK_VECTORS[presetId];
    if (!vec) throw new Error(`未知标准向量 preset: ${presetId}`);
    return {
      alg: vec.alg,
      dir: dir === "decrypt" ? "decrypt" : "encrypt",
      mode: vec.mode,
      padding: vec.padding,
      keyBytes: hexToBytes(vec.key),
      ivBytes: vec.iv ? hexToBytes(vec.iv) : new Uint8Array(0),
      dataBytes: hexToBytes(dir === "decrypt" ? vec.ct : vec.pt),
    };
  }

  const alg = String(p.alg || "SM4").toUpperCase();
  const mode = String(p.mode || "ECB").toUpperCase();
  const padding = p.padding || "none";
  const keyEnc = p.keyEnc || "hex";
  const ivEnc = p.ivEnc || "hex";
  const dataEnc = p.dataEnc || "hex";

  const keyRaw = String(p.key || "");
  if (!keyRaw.trim()) {
    throw new Error("请填写密钥（或将预设选为官方标准测试向量）");
  }
  const keyBytes = resolveBytes(keyRaw, keyEnc, "key");
  const expectedKeyLen = alg === "SM4" ? 16 : alg === "AES-128" ? 16 : alg === "AES-192" ? 24 : alg === "AES-256" ? 32 : null;
  if (!expectedKeyLen) throw new Error(`不支持的算法: ${alg}`);
  if (keyBytes.length !== expectedKeyLen) {
    throw new Error(`${alg} 密钥长度必须为 ${expectedKeyLen} 字节，当前为 ${keyBytes.length} 字节`);
  }

  const ivRaw = String(p.iv || "");
  const ivBytes = ivRaw.trim() ? resolveBytes(ivRaw, ivEnc, "iv") : new Uint8Array(0);
  const rawCh = p && p.rawBytes != null ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes)) : null;
  const dataBytes = rawCh || resolveBytes(String(text == null ? "" : text), dataEnc, "data");

  return { alg, dir, mode, padding, keyBytes, ivBytes, dataBytes };
}

export function runCipherStepTraceObject(text, p = {}) {
  const cfg = resolveOpRunConfig(text, p);
  const maxInputBytes = p.maxInputBytes != null ? Number(p.maxInputBytes) : 4096;
  const maxEvents = p.maxEvents != null ? Number(p.maxEvents) : 10000;
  if (cfg.alg === "SM4") {
    return traceSm4({
      data: cfg.dataBytes,
      key: cfg.keyBytes,
      iv: cfg.ivBytes,
      mode: cfg.mode,
      padding: cfg.padding,
      dir: cfg.dir,
      maxInputBytes,
      maxEvents,
    });
  }
  return traceAes({
    data: cfg.dataBytes,
    key: cfg.keyBytes,
    iv: cfg.ivBytes,
    mode: cfg.mode,
    padding: cfg.padding,
    dir: cfg.dir,
    maxInputBytes,
    maxEvents,
  });
}

export function cipherStepTraceRun(text, p = {}) {
  return formatTraceText(runCipherStepTraceObject(text, p));
}

register({
  id: "cipherStepTrace",
  ioPresentation: {"version":1,"input":{"run":{"owner":"view","defaultView":"hex","parameter":"dataEnc","values":{"hex":"hex","utf8":"text","base64":"base64"}}}},
  cat: "teaching",
  name: "分组密码轮级过程追踪（SM4 / AES）",
  desc: "逐轮展示 SM4（GB/T 32907-2016 32轮）与 AES-128/192/256（FIPS 197 10/12/14轮）的密钥扩展、S盒非线性层、线性扩散/4×4矩阵状态及 ECB/CBC/CTR/OFB/CFB 工作模式完整过程",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:cryptography", "scope:education", "data:structured"],
  acceptsBytes: true,
  noAuto: true,
  params: [
    {
      key: "preset",
      label: "标准测试向量预设",
      labelKey: "param.cipherStepTrace.preset",
      type: "select",
      default: "custom",
      options: [
        { value: "custom", label: "自定义输入与密钥" },
        { value: "sm4_gbt32907_a1", label: "SM4 (GB/T 32907-2016 A.1)" },
        { value: "aes128_fips197_b", label: "AES-128 (FIPS 197 Appendix B)" },
        { value: "aes128_fips197_c1", label: "AES-128 (FIPS 197 Appendix C.1)" },
        { value: "aes192_fips197_c2", label: "AES-192 (FIPS 197 Appendix C.2)" },
        { value: "aes256_fips197_c3", label: "AES-256 (FIPS 197 Appendix C.3)" },
      ],
    },
    {
      key: "alg",
      label: "分组算法",
      labelKey: "param.cipherStepTrace.alg",
      type: "select",
      default: "SM4",
      options: [
        { value: "SM4", label: "SM4 (128-bit, 32轮)" },
        { value: "AES-128", label: "AES-128 (10轮)" },
        { value: "AES-192", label: "AES-192 (12轮)" },
        { value: "AES-256", label: "AES-256 (14轮)" },
      ],
    },
    {
      key: "dir",
      label: "运算方向",
      labelKey: "param.cipherStepTrace.dir",
      type: "select",
      default: "encrypt",
      options: [
        { value: "encrypt", label: "加密 (Encrypt)" },
        { value: "decrypt", label: "解密 (Decrypt)" },
      ],
    },
    {
      key: "mode",
      label: "工作模式",
      labelKey: "param.cipherStepTrace.mode",
      type: "select",
      default: "ECB",
      options: ["ECB", "CBC", "CTR", "OFB", "CFB"],
    },
    {
      key: "padding",
      label: "填充方式（ECB/CBC）",
      labelKey: "param.cipherStepTrace.padding",
      type: "select",
      default: "none",
      options: [
        { value: "none", label: "NoPadding（块对齐）" },
        { value: "pkcs7", label: "PKCS#7" },
        { value: "zero", label: "ZeroPadding" },
      ],
    },
    {
      key: "key",
      label: "密钥（Hex）",
      labelKey: "param.cipherStepTrace.key",
      type: "text",
      default: "",
      placeholder: "SM4/AES-128: 32 Hex | AES-192: 48 Hex | AES-256: 64 Hex",
    },
    {
      key: "iv",
      label: "IV / Nonce（Hex，非 ECB 必填 16 字节）",
      labelKey: "param.cipherStepTrace.iv",
      type: "text",
      default: "",
      placeholder: "32 位 Hex（16 字节）",
    },
    {
      key: "dataEnc",
      label: "主输入编码",
      labelKey: "param.cipherStepTrace.dataEnc",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "Hex" },
        { value: "utf8", label: "UTF-8" },
        { value: "base64", label: "Base64" },
      ],
    },
  ],
  run: cipherStepTraceRun,
});
