/*
 * blockModeAudit.js — 分组密码工作模式假设消除 / 证伪分析引擎（cat:'crypto'，单向 analyze）。
 *
 * 依据公开标准：
 * - NIST SP 800-38A (ECB / CBC / CFB / OFB / CTR) & GB/T 17964-2021
 * - NIST SP 800-38C (CCM), SP 800-38D (GCM), SP 800-38E / IEEE 1619 (XTS)
 * - RFC 7253 (OCB3)
 *
 * 零 UI/DOM 依赖，零随机数消耗，纯函数导出 analyzeBlockCiphertext(input) 并件内自注册 blockModeAudit。
 */

import { register } from "./registry.js";
import { hexToBytes, bytesToHex, b64ToBytes, decodeUtf8Lossless } from "./bytesIo.js";
import { inputBytes, inputError } from "./inputContract.js";

export const BLOCK_MODES = Object.freeze(["ECB", "CBC", "CFB", "OFB", "CTR", "GCM", "XTS", "CCM", "OCB"]);
export const RELATION_TYPES = Object.freeze([
  "single",
  "multi_independent",
  "multi_same_mode",
  "one_to_one_pairing",
  "perturbation_experiment",
]);

const MODES_128_ONLY = new Set(["GCM", "XTS", "CCM", "OCB"]);
const AEAD_MODES = new Set(["GCM", "CCM", "OCB"]);
const GCM_TAG_BYTES = new Set([4, 8, 12, 13, 14, 15, 16]);
const CCM_TAG_BYTES = new Set([4, 6, 8, 10, 12, 14, 16]);
const OCB_TAG_BYTES = new Set([8, 12, 16]);

const MAX_SAMPLES = 64;
const MAX_SAMPLE_BYTES = 1024 * 1024;
const te = new TextEncoder();

const MODE_RISKS = {
  ECB: {
    risk: "确定性块映射泄露重复明文块，无 IV 随机化，易受码本/块重排与替换攻击（NIST SP 800-38A / GB/T 17964-2021）",
    recommendedOpIds: ["sm4EcbCodebook"],
  },
  CBC: {
    risk: "无认证（MAC/AEAD）时易受 IV/密文块位翻转篡改与填充预言；用于 CBC-MAC 若未做长度前缀/密钥隔离可被拼接伪造",
    recommendedOpIds: ["sm4CbcBitflip", "cbcMacForge"],
  },
  CFB: {
    risk: "首块（或分段）符合流密码线性异或且无认证；同 key+IV 复用直接暴露首段密钥流并允许可控翻转",
    recommendedOpIds: ["keystreamReuse", "sm4CtrReuse"],
  },
  OFB: {
    risk: "同步流模式且无认证；同 key+IV 复用导致 two-time pad 明文异或泄露及任意比特无感篡改",
    recommendedOpIds: ["keystreamReuse", "sm4CtrReuse"],
  },
  CTR: {
    risk: "计数器模式无内置认证；nonce/counter 重叠或复用直接导致密钥流复用解密与比特位翻转篡改",
    recommendedOpIds: ["keystreamReuse", "sm4CtrReuse"],
  },
  GCM: {
    risk: "同 key+nonce 重用不仅泄露 CTR 密钥流，还可通过 GHASH 多项式求根恢复认证子密钥 H 并伪造任意 tag（SP 800-38D）",
    recommendedOpIds: ["gcmForbidden", "sm4GcmForgery", "keystreamReuse"],
  },
  XTS: {
    risk: "面向静态存储的可调块密码，无认证标签；同 tweak 重用会暴露同偏移相等明文块并易受块级篡改（SP 800-38E）",
    recommendedOpIds: [],
  },
  CCM: {
    risk: "nonce 重用会暴露 CTR 加密流并破坏认证安全边界；可控/未隔离 CBC-MAC 易受构造攻击（SP 800-38C）",
    recommendedOpIds: ["keystreamReuse", "cbcMacForge"],
  },
  OCB: {
    risk: "nonce 必须严格唯一（RFC 7253 §4.1）；nonce 重用会同时破坏机密性与完整性保护",
    recommendedOpIds: [],
  },
};

function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

function rawBytesOrNull(p, text) {
  const b = rawBytesOf(p);
  if (!b) return null;
  const t = te.encode(String(text == null ? "" : text));
  if (b.length === t.length) {
    let same = true;
    for (let i = 0; i < b.length; i++) if (b[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return b;
}

function parseBytes(value, enc = "auto", label = "input") {
  if (value instanceof Uint8Array) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value);
  const raw = String(value ?? "");
  const trimmed = raw.trim();
  if (enc === "utf8") return te.encode(raw);
  if (enc === "latin1") {
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i) & 0xff;
    return out;
  }
  if (enc === "hex") {
    const clean = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    return hexToBytes(clean);
  }
  if (enc === "base64") {
    const clean = trimmed.replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    return b64ToBytes(clean);
  }
  if (enc === "auto") {
    const cleanHex = trimmed.replace(/^0x/i, "").replace(/\s+/g, "");
    if (!cleanHex) return new Uint8Array(0);
    if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length % 2 === 0) {
      return hexToBytes(cleanHex);
    }
    try {
      return b64ToBytes(trimmed.replace(/\s+/g, ""));
    } catch {
      throw new Error(`${label} 无法按 hex 或 base64 解析`);
    }
  }
  throw new Error(`不支持的编码格式: ${enc}`);
}

function parseModesList(raw) {
  if (raw == null || raw === "") return [...BLOCK_MODES];
  const arr = Array.isArray(raw)
    ? raw
    : String(raw).split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!arr.length) return [...BLOCK_MODES];
  const out = [];
  const seen = new Set();
  for (const m of arr) {
    const u = String(m).trim().toUpperCase();
    if (!BLOCK_MODES.includes(u)) throw new Error(`不支持的工作模式: ${m}（仅支持 ${BLOCK_MODES.join("/")}）`);
    if (!seen.has(u)) { seen.add(u); out.push(u); }
  }
  return out;
}

function isTagLenCompatible(mode, tagLen) {
  if (tagLen === 0) return true; // detached-tag / body-only mode explicitly selected
  if (mode === "GCM") return GCM_TAG_BYTES.has(tagLen);
  if (mode === "CCM") return CCM_TAG_BYTES.has(tagLen);
  if (mode === "OCB") return OCB_TAG_BYTES.has(tagLen);
  return false;
}

function xorBytes(a, b) {
  const n = Math.min(a.length, b.length);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = a[i] ^ b[i];
  return out;
}

function isAllZero(bytes, start = 0, end = bytes.length) {
  for (let i = start; i < end; i++) if (bytes[i] !== 0) return false;
  return true;
}

function bytesEqualSlice(a, aOff, b, bOff, len) {
  for (let i = 0; i < len; i++) if (a[aOff + i] !== b[bOff + i]) return false;
  return true;
}

function findRepeatedBlocks(bytes, blockSize) {
  const fullBlocks = Math.floor(bytes.length / blockSize);
  const map = new Map();
  for (let i = 0; i < fullBlocks; i++) {
    const hex = bytesToHex(bytes.subarray(i * blockSize, (i + 1) * blockSize));
    let list = map.get(hex);
    if (!list) { list = []; map.set(hex, list); }
    list.push(i);
  }
  const repeated = [];
  for (const [hex, positions] of map.entries()) {
    if (positions.length >= 2) repeated.push({ hex, positions });
  }
  return repeated;
}

function normalizeSamples(input) {
  if (typeof input === "string" || input instanceof Uint8Array) {
    return [{ ciphertext: input }];
  }
  if (!input || typeof input !== "object") {
    throw new Error("输入必须为密文字符串、字节数组或结构化分析对象");
  }
  const defaultCtEnc = input.inputEnc || input.ciphertextEnc || "auto";
  const defaultPtEnc = input.plaintextEnc || "utf8";
  let rawList;
  if (Array.isArray(input.samples)) {
    rawList = input.samples;
  } else if (Array.isArray(input.ciphertexts)) {
    const pts = Array.isArray(input.plaintexts) ? input.plaintexts : [];
    if (pts.length > 0 && pts.length !== input.ciphertexts.length) {
      throw new Error(`plaintexts 数量 (${pts.length}) 与 ciphertexts 数量 (${input.ciphertexts.length}) 不一致`);
    }
    rawList = input.ciphertexts.map((ct, idx) => ({
      ciphertext: ct,
      plaintext: pts[idx],
    }));
  } else if (input.ciphertext !== undefined) {
    rawList = [{ ciphertext: input.ciphertext, plaintext: input.plaintext }];
  } else {
    throw new Error("缺少待分析样本（samples / ciphertexts / ciphertext）");
  }
  if (!rawList.length || rawList.length > MAX_SAMPLES) {
    throw new Error(`样本数须在 1..${MAX_SAMPLES} 之间（当前 ${rawList.length}）`);
  }
  return rawList.map((item, idx) => {
    const obj = (item && typeof item === "object" && !(item instanceof Uint8Array) && !Array.isArray(item))
      ? item
      : { ciphertext: item };
    const ctEnc = obj.ciphertextEnc || obj.inputEnc || defaultCtEnc;
    const rawCt = obj.ciphertext !== undefined ? obj.ciphertext : obj.ct;
    const rawPt = obj.plaintext !== undefined ? obj.plaintext : obj.pt;
    const ctBytes = parseBytes(rawCt, ctEnc, `样本 #${idx} 密文`);
    if (ctBytes.length > MAX_SAMPLE_BYTES) {
      throw new Error(`样本 #${idx} 密文超过 1 MiB 上限`);
    }
    const hasPlaintext = rawPt !== undefined && rawPt !== null && rawPt !== "";
    let ptBytes = null;
    if (hasPlaintext) {
      const ptEnc = obj.plaintextEnc || defaultPtEnc;
      ptBytes = parseBytes(rawPt, ptEnc, `样本 #${idx} 明文`);
      if (ptBytes.length > MAX_SAMPLE_BYTES) {
        throw new Error(`样本 #${idx} 明文超过 1 MiB 上限`);
      }
    }
    return {
      index: idx,
      ctBytes,
      ptBytes,
      hasPlaintext,
      byteLen: ctBytes.length,
      blocks: Math.floor(ctBytes.length / 1), // filled with blockSize later
      tailBytes: 0,
      plaintextLen: ptBytes ? ptBytes.length : null,
      repeatedBlocks: [],
    };
  });
}

function initState(modes) {
  const state = new Map();
  for (const m of modes) {
    state.set(m, { mode: m, status: "surviving", reasons: [], hitReasons: [] });
  }
  return state;
}

function eliminateMode(state, mode, reason) {
  const entry = state.get(mode);
  if (!entry) return;
  entry.status = "eliminated";
  if (reason && !entry.reasons.includes(reason)) entry.reasons.push(reason);
}

function hitMode(state, mode, reason) {
  const entry = state.get(mode);
  if (!entry || entry.status === "eliminated") return;
  entry.status = "hit";
  if (reason && !entry.hitReasons.includes(reason)) entry.hitReasons.push(reason);
}

function evaluateSingleSample(sample, modes, blockSize, tagLength, prefixLabel = "") {
  const state = initState(modes);
  const tag = prefixLabel ? `${prefixLabel}: ` : "";
  const cLen = sample.ctBytes.length;
  const aligned = cLen > 0 && cLen % blockSize === 0;
  const tail = cLen % blockSize;

  for (const m of modes) {
    if (blockSize === 8 && MODES_128_ONLY.has(m)) {
      eliminateMode(state, m, `${tag}${m} 仅定义于 128 位 (16B) 分组密码，不兼容 8B 分组`);
      continue;
    }
    if (cLen === 0) {
      if (m === "ECB" || m === "CBC" || m === "XTS") {
        eliminateMode(state, m, `${tag}${m} 需要至少 1 个完整分组（当前 0 字节）`);
      } else if (AEAD_MODES.has(m) && tagLength > 0) {
        eliminateMode(state, m, `${tag}${m} 至少需包含 ${tagLength}B 认证标签（当前 0 字节）`);
      }
      continue;
    }
    if ((m === "ECB" || m === "CBC") && !aligned) {
      eliminateMode(state, m, `${tag}密文长度 ${cLen}B 存在 ${tail}B 尾字节，未按 ${blockSize}B 对齐（证伪无窃取的 ${m}）`);
    }
    if (m === "XTS" && cLen < blockSize) {
      eliminateMode(state, m, `${tag}XTS 密文 stealing 至少需 ${blockSize}B（当前 ${cLen}B）`);
    }
    if (AEAD_MODES.has(m)) {
      if (!isTagLenCompatible(m, tagLength)) {
        eliminateMode(state, m, `${tag}${m} 标准不支持 ${tagLength}B 标签长度`);
      } else if (tagLength > 0 && cLen < tagLength) {
        eliminateMode(state, m, `${tag}密文长度 ${cLen}B 小于 ${tagLength}B 认证标签开销`);
      }
    }
  }

  // 内部重复块检查（仅对长度 >= 2*blockSize 的对齐块）
  if (sample.repeatedBlocks.length > 0) {
    const repDesc = sample.repeatedBlocks
      .slice(0, 3)
      .map((r) => `${r.hex.slice(0, 12)}…@[${r.positions.join(",")}]`)
      .join("; ");
    hitMode(state, "ECB", `${tag}样本内部存在重复 ${blockSize}B 密文块 (${repDesc})，直接吻合 ECB 确定性块映射`);
    if (blockSize === 16) {
      hitMode(state, "XTS", `${tag}样本内部存在重复 ${blockSize}B 块 (${repDesc})；仅当跨扇区复用同一 tweak 时 XTS 可复现，单扇区内 α^i 调校不重复`);
    }
    for (const m of ["CBC", "CFB", "OFB", "CTR", "GCM", "CCM", "OCB"]) {
      eliminateMode(state, m, `${tag}样本内部重复密文块 (${repDesc}) 违背链接/计数器/随机 IV 不可区分性（忽略 $2^{-${blockSize * 8}}$ 碰撞）`);
    }
  }

  // 若提供了对应明文，做长度差与对齐检查
  if (sample.hasPlaintext) {
    const pLen = sample.ptBytes.length;
    const delta = cLen - pLen;
    for (const m of modes) {
      if (state.get(m).status === "eliminated") continue;
      if (m === "ECB" || m === "CBC") {
        const unpaddedOk = delta === 0 && pLen > 0 && pLen % blockSize === 0;
        const paddedOk = delta >= 1 && delta <= blockSize && cLen === (Math.floor(pLen / blockSize) + 1) * blockSize;
        const zeroPadOk = delta >= 0 && delta < blockSize && pLen > 0 && cLen === Math.ceil(pLen / blockSize) * blockSize;
        if (!unpaddedOk && !paddedOk && !zeroPadOk) {
          eliminateMode(state, m, `${tag}长度差 |C|-|P|=${delta}B 与 ${blockSize}B 分组填充/对齐规则矛盾（|P|=${pLen}, |C|=${cLen}）`);
        }
      } else if (m === "CFB" || m === "OFB" || m === "CTR" || m === "XTS") {
        if (delta !== 0) {
          eliminateMode(state, m, `${tag}${m} 无填充且无标签，要求 |C|==|P|（实测 |C|-|P|=${delta}B）`);
        }
      } else if (AEAD_MODES.has(m)) {
        if (delta !== tagLength) {
          eliminateMode(state, m, `${tag}${m} 要求 |C|-|P|=${tagLength}B（标签开销），实测差值为 ${delta}B`);
        } else if (tagLength > 0) {
          hitMode(state, m, `${tag}长度差 |C|-|P|=${tagLength}B 吻合 ${m} ${tagLength}B 认证标签开销`);
        }
      }
    }
    if (delta === 0 && pLen > 0 && pLen % blockSize !== 0) {
      for (const m of ["CFB", "OFB", "CTR", "XTS"]) {
        hitMode(state, m, `${tag}非对齐明文保持 |C|==|P|=${cLen}B，吻合无填充流/CTS 模式`);
      }
    }
  }

  return state;
}

function finalizeTable(state, modes) {
  const table = [];
  const hitModes = [];
  const survivingModes = [];
  const eliminatedModes = [];
  for (const m of modes) {
    const entry = state.get(m);
    if (entry.status === "eliminated") {
      eliminatedModes.push(m);
      table.push({ mode: m, status: "eliminated", reason: entry.reasons.join("；") });
    } else if (entry.status === "hit") {
      hitModes.push(m);
      survivingModes.push(m);
      table.push({ mode: m, status: "hit", reason: entry.hitReasons.join("；") });
    } else {
      survivingModes.push(m);
      const baseNote = entry.reasons.length
        ? entry.reasons.join("；")
        : "通过全部当前约束检查，未被证伪";
      table.push({ mode: m, status: "surviving", reason: baseNote });
    }
  }
  return { table, hitModes, survivingModes, eliminatedModes };
}

function runMultiIndependent(samples, modes, blockSize, tagLength) {
  const combined = initState(modes);
  for (const s of samples) {
    const st = evaluateSingleSample(s, modes, blockSize, tagLength, `样本#${s.index}`);
    for (const m of modes) {
      const sub = st.get(m);
      if (sub.status === "eliminated") {
        eliminateMode(combined, m, sub.reasons.join("；"));
      } else if (sub.status === "hit") {
        hitMode(combined, m, sub.hitReasons.join("；"));
      }
    }
  }
  return combined;
}

function runMultiSameMode(samples, modes, blockSize, tagLength) {
  const combined = runMultiIndependent(samples, modes, blockSize, tagLength);
  const extraRisks = [];

  for (let a = 0; a < samples.length; a++) {
    for (let b = a + 1; b < samples.length; b++) {
      const sa = samples[a], sb = samples[b];
      const ba = sa.ctBytes, bb = sb.ctBytes;
      const blocksA = Math.floor(ba.length / blockSize);
      const blocksB = Math.floor(bb.length / blockSize);
      const minBlocks = Math.min(blocksA, blocksB);

      let commonPrefixBlocks = 0;
      while (
        commonPrefixBlocks < minBlocks &&
        bytesEqualSlice(ba, commonPrefixBlocks * blockSize, bb, commonPrefixBlocks * blockSize, blockSize)
      ) {
        commonPrefixBlocks++;
      }

      if (sa.hasPlaintext && sb.hasPlaintext) {
        const samePt = sa.ptBytes.length === sb.ptBytes.length &&
          bytesEqualSlice(sa.ptBytes, 0, sb.ptBytes, 0, sa.ptBytes.length);
        const sameCt = ba.length === bb.length && bytesEqualSlice(ba, 0, bb, 0, ba.length);
        if (samePt && sameCt) {
          hitMode(combined, "ECB", `样本#${a}与#${b}相同明文产生完全相同密文（符合 ECB 确定性或非随机 IV 复用）`);
          hitMode(combined, "XTS", `样本#${a}与#${b}相同明文产生相同密文（符合同 tweak XTS 或 IV 复用）`);
          extraRisks.push(`样本#${a}与#${b}相同明文产出相同密文：若非 ECB，则确认存在 IV/nonce/tweak 重用`);
        } else if (samePt && !sameCt) {
          eliminateMode(combined, "ECB", `样本#${a}与#${b}相同明文产出不同密文（同密钥假设下直接证伪确定性 ECB）`);
        }

        // 检查前缀明文块关联
        const ptMinBlocks = Math.floor(Math.min(sa.ptBytes.length, sb.ptBytes.length) / blockSize);
        let ptPrefixBlocks = 0;
        while (
          ptPrefixBlocks < ptMinBlocks &&
          bytesEqualSlice(sa.ptBytes, ptPrefixBlocks * blockSize, sb.ptBytes, ptPrefixBlocks * blockSize, blockSize)
        ) {
          ptPrefixBlocks++;
        }
        if (ptPrefixBlocks >= 1) {
          if (commonPrefixBlocks >= ptPrefixBlocks) {
            hitMode(combined, "ECB", `样本#${a}与#${b}共享 ${ptPrefixBlocks} 个明文前缀块并产生 ${commonPrefixBlocks} 个相同密文前缀块`);
            extraRisks.push(`样本#${a}与#${b}共享 ${ptPrefixBlocks} 个前缀明文块且密文前缀重合，提示确定性 ECB 或 IV/nonce 复用`);
          } else {
            eliminateMode(combined, "ECB", `样本#${a}与#${b}共享 ${ptPrefixBlocks} 个明文前缀块但密文首块即不同（证伪同密钥 ECB）`);
          }
        }
      }

      // 跨样本对齐块重合检查
      const posA = new Map();
      for (let i = 0; i < blocksA; i++) {
        const h = bytesToHex(ba.subarray(i * blockSize, (i + 1) * blockSize));
        if (!posA.has(h)) posA.set(h, []);
        posA.get(h).push(i);
      }
      const crossHitsSameOffsetAfterDiff = [];
      const crossHitsDiffOffset = [];
      for (let j = 0; j < blocksB; j++) {
        const h = bytesToHex(bb.subarray(j * blockSize, (j + 1) * blockSize));
        const listA = posA.get(h);
        if (!listA) continue;
        for (const i of listA) {
          if (i !== j) crossHitsDiffOffset.push(`#${a}[${i}]=#${b}[${j}]`);
          else if (i > commonPrefixBlocks) crossHitsSameOffsetAfterDiff.push(`#${a}[${i}]=#${b}[${j}]`);
        }
      }
      if (crossHitsDiffOffset.length > 0) {
        const desc = crossHitsDiffOffset.slice(0, 3).join(", ");
        hitMode(combined, "ECB", `跨样本错位重复块 (${desc}) 直接指示 ECB`);
        for (const m of ["CBC", "CFB", "OFB", "CTR", "GCM", "CCM", "OCB", "XTS"]) {
          eliminateMode(combined, m, `跨样本错位重复密文块 (${desc}) 证伪 ${m}（链接/计数器/α^i 位置调校无法在错位产出相同密文块）`);
        }
      } else if (crossHitsSameOffsetAfterDiff.length > 0) {
        const desc = crossHitsSameOffsetAfterDiff.slice(0, 3).join(", ");
        hitMode(combined, "ECB", `前置块已分叉后在同偏移再现相同密文块 (${desc})`);
        hitMode(combined, "XTS", `前置块分叉后同偏移密文块重合 (${desc})，符合 ECB 或同 tweak XTS`);
        for (const m of ["CBC", "CFB"]) {
          eliminateMode(combined, m, `前置块已分叉后仍出现相同密文块 (${desc})，直接证伪前向链接模式 ${m}`);
        }
        extraRisks.push(`分叉后同偏移密文重合 (${desc})：除 ECB/XTS 外，仅同 key+nonce 的流模式在对应位置明文恰好相等时可出现`);
      } else if (commonPrefixBlocks >= 1 && (blocksA > commonPrefixBlocks || blocksB > commonPrefixBlocks)) {
        hitMode(combined, "ECB", `样本#${a}与#${b}共享 ${commonPrefixBlocks} 块相同密文前缀（符合 ECB 共同前缀或同 key+IV 复用）`);
        extraRisks.push(`样本#${a}与#${b}共享 ${commonPrefixBlocks} 块相同密文前缀：提示同 key+IV/nonce 重用或 ECB`);
      }
    }
  }
  return { state: combined, extraRisks };
}

function solveBipartiteAllReachable(perSampleModes, allModes) {
  const n = perSampleModes.length;
  const m = allModes.length;
  const modeIndex = new Map(allModes.map((mode, idx) => [mode, idx]));
  const masks = perSampleModes.map((list) => {
    let mask = 0;
    for (const mode of list) mask |= (1 << modeIndex.get(mode));
    return mask;
  });
  if (n > m || masks.some((x) => x === 0)) {
    return {
      totalAssignments: 0,
      globallyReachable: perSampleModes.map(() => []),
      sampleAssignments: [],
    };
  }

  // Exact bitmask DP to count total valid injective assignments in O(n * 2^m)
  const size = 1 << m;
  let dp = new Float64Array(size);
  dp[0] = 1;
  for (let i = 0; i < n; i++) {
    const next = new Float64Array(size);
    const allowed = masks[i];
    for (let used = 0; used < size; used++) {
      const ways = dp[used];
      if (!ways) continue;
      let cand = allowed & (~used);
      while (cand) {
        const lsb = cand & -cand;
        next[used | lsb] += ways;
        cand ^= lsb;
      }
    }
    dp = next;
  }
  let totalAssignments = 0;
  for (let used = 0; used < size; used++) totalAssignments += dp[used];

  // Backward DP to compute exact global reachability per (sample, mode)
  const suffixReach = new Array(n + 1).fill(0).map(() => new Uint8Array(size));
  suffixReach[n].fill(1);
  for (let i = n - 1; i >= 0; i--) {
    const allowed = masks[i];
    for (let used = 0; used < size; used++) {
      let cand = allowed & (~used);
      while (cand) {
        const lsb = cand & -cand;
        if (suffixReach[i + 1][used | lsb]) {
          suffixReach[i][used] = 1;
          break;
        }
        cand ^= lsb;
      }
    }
  }
  const prefixReach = new Array(n + 1).fill(0).map(() => new Uint8Array(size));
  prefixReach[0][0] = 1;
  for (let i = 0; i < n; i++) {
    const allowed = masks[i];
    for (let used = 0; used < size; used++) {
      if (!prefixReach[i][used]) continue;
      let cand = allowed & (~used);
      while (cand) {
        const lsb = cand & -cand;
        prefixReach[i + 1][used | lsb] = 1;
        cand ^= lsb;
      }
    }
  }

  const globallyReachable = perSampleModes.map((_, i) => {
    const valid = [];
    for (let k = 0; k < m; k++) {
      if (!(masks[i] & (1 << k))) continue;
      const bit = 1 << k;
      let ok = false;
      for (let used = 0; used < size; used++) {
        if ((used & bit) === 0 && prefixReach[i][used] && suffixReach[i + 1][used | bit]) {
          ok = true;
          break;
        }
      }
      if (ok) valid.push(allModes[k]);
    }
    return valid;
  });

  // Collect up to 24 concrete sample assignments via DFS
  const sampleAssignments = [];
  const chosen = new Array(n);
  function dfs(i, used) {
    if (sampleAssignments.length >= 24) return;
    if (i === n) {
      sampleAssignments.push(chosen.slice());
      return;
    }
    for (let k = 0; k < m; k++) {
      const bit = 1 << k;
      if ((masks[i] & bit) && !(used & bit) && suffixReach[i + 1][used | bit]) {
        chosen[i] = allModes[k];
        dfs(i + 1, used | bit);
        if (sampleAssignments.length >= 24) return;
      }
    }
  }
  if (totalAssignments > 0) dfs(0, 0);

  return { totalAssignments, globallyReachable, sampleAssignments };
}

function runOneToOnePairing(samples, modes, blockSize, tagLength) {
  const perSampleStates = samples.map((s) => evaluateSingleSample(s, modes, blockSize, tagLength, `样本#${s.index}`));
  const perSampleIndividual = perSampleStates.map((st) =>
    modes.filter((m) => st.get(m).status !== "eliminated")
  );
  const solved = solveBipartiteAllReachable(perSampleIndividual, modes);
  const overall = initState(modes);

  const perSample = samples.map((s, idx) => ({
    sampleIndex: s.index,
    individuallyCompatible: perSampleIndividual[idx],
    globallyCompatible: solved.globallyReachable[idx],
    forcedMode: solved.globallyReachable[idx].length === 1 ? solved.globallyReachable[idx][0] : null,
  }));

  if (solved.totalAssignments === 0) {
    for (const m of modes) {
      eliminateMode(
        overall,
        m,
        samples.length > modes.length
          ? `鸽巢冲突：样本数 (${samples.length}) 超过候选模式数 (${modes.length})，不存在单射配对`
          : "一一配对约束不可满足（Hall 婚姻条件不成立），不存在有效单射分配",
      );
    }
  } else {
    const usedSomewhere = new Set();
    const forcedModes = new Set();
    for (const row of perSample) {
      for (const m of row.globallyCompatible) usedSomewhere.add(m);
      if (row.forcedMode) forcedModes.add(row.forcedMode);
    }
    for (const m of modes) {
      if (!usedSomewhere.has(m)) {
        eliminateMode(overall, m, "在全部有效单射配对方案中均无法分配给任何样本");
      } else if (forcedModes.has(m)) {
        const owners = perSample.filter((r) => r.forcedMode === m).map((r) => `#${r.sampleIndex}`);
        hitMode(overall, m, `唯一强制配对给样本 ${owners.join(",")}`);
      } else {
        const owners = perSample.filter((r) => r.globallyCompatible.includes(m)).map((r) => `#${r.sampleIndex}`);
        overall.get(m).reasons.push(`可配对给样本 ${owners.join("/")}（总计 ${solved.totalAssignments} 种有效分配）`);
      }
    }
  }

  return {
    state: overall,
    pairing: {
      satisfiable: solved.totalAssignments > 0,
      totalAssignments: solved.totalAssignments,
      perSample,
      sampleAssignments: solved.sampleAssignments,
    },
  };
}

function runPerturbationExperiment(samples, modes, blockSize, tagLength) {
  if (samples.length < 2) {
    throw new Error("perturbation_experiment 至少需要 2 组同 key+IV 下的受控明密文样本");
  }
  for (const s of samples) {
    if (!s.hasPlaintext) {
      throw new Error(`perturbation_experiment 要求所有样本都提供明文（样本 #${s.index} 缺少 plaintext）`);
    }
  }

  const combined = runMultiIndependent(samples, modes, blockSize, tagLength);
  const pairFindings = [];

  for (let b = 1; b < samples.length; b++) {
    const sa = samples[0], sb = samples[b];
    const pA = sa.ptBytes, pB = sb.ptBytes;
    const cA = sa.ctBytes, cB = sb.ctBytes;

    // 变长对照（测试块粒度填充 vs 流模式增量）
    if (pA.length !== pB.length) {
      const lenDeltaP = Math.abs(pB.length - pA.length);
      const lenDeltaC = Math.abs(cB.length - cA.length);
      const shorter = pA.length <= pB.length ? { p: pA, c: cA } : { p: pB, c: cB };
      const longer = pA.length <= pB.length ? { p: pB, c: cB } : { p: pA, c: cA };
      const isPrefixP = bytesEqualSlice(shorter.p, 0, longer.p, 0, shorter.p.length);
      if (lenDeltaC === lenDeltaP && lenDeltaP % blockSize !== 0) {
        for (const m of ["ECB", "CBC"]) {
          eliminateMode(combined, m, `样本#0 vs #${b} 明文长差 ${lenDeltaP}B 对应密文长差 ${lenDeltaC}B，违背 ${blockSize}B 离散块填充`);
        }
      }
      if (isPrefixP) {
        const fullPrefixBlocks = Math.floor(shorter.p.length / blockSize);
        const bodyLen = Math.min(shorter.p.length, shorter.c.length, longer.c.length);
        const streamPrefixMatch = bytesEqualSlice(shorter.c, 0, longer.c, 0, bodyLen);
        if (streamPrefixMatch) {
          for (const m of ["CFB", "OFB", "CTR"]) {
            if (combined.get(m)?.status !== "eliminated") hitMode(combined, m, `样本#0 vs #${b} 前缀延拓保持密文前缀逐字节一致`);
          }
          for (const m of ["GCM", "CCM"]) {
            if (combined.get(m)?.status !== "eliminated") hitMode(combined, m, `样本#0 vs #${b} 载荷前缀一致且随明文线性增长 + ${tagLength}B 标签`);
          }
          if (fullPrefixBlocks >= 1) {
            eliminateMode(combined, "ECB", `样本#0 vs #${b} 非整块前缀延拓密文仍逐字节一致，不符合块填充行为`);
          }
        }
      }
      pairFindings.push({
        pair: [0, b],
        type: "length_perturbation",
        ptLenA: pA.length,
        ptLenB: pB.length,
        ctLenA: cA.length,
        ctLenB: cB.length,
      });
      continue;
    }

    // 等长受控扰动分析
    const n = pA.length;
    if (cA.length !== cB.length) {
      throw new Error(`样本#0 与 #${b} 明文等长 (${n}B)，但密文长度不等 (${cA.length}B vs ${cB.length}B)，不符合同模式同参数前提`);
    }
    const dP = xorBytes(pA, pB);
    const dC = xorBytes(cA, cB);

    if (isAllZero(dP)) {
      if (!isAllZero(dC)) {
        throw new Error(`样本#0 与 #${b} 明文完全相同但密文不同：违背 perturbation_experiment 同 key+IV 前提`);
      }
      pairFindings.push({ pair: [0, b], type: "identical_control", firstDiffByte: -1 });
      continue;
    }

    let firstDiffByte = -1;
    let lastDiffByte = -1;
    for (let i = 0; i < n; i++) {
      if (dP[i] !== 0) {
        if (firstDiffByte < 0) firstDiffByte = i;
        lastDiffByte = i;
      }
    }
    const firstDiffBlock = Math.floor(firstDiffByte / blockSize);
    const lastDiffBlock = Math.floor(lastDiffByte / blockSize);
    const fullPtBlocks = Math.floor(n / blockSize);
    const totalPtBlocks = Math.ceil(n / blockSize);
    const diffPtBlocks = [];
    for (let blk = 0; blk < totalPtBlocks; blk++) {
      const start = blk * blockSize;
      const end = Math.min(n, start + blockSize);
      if (!isAllZero(dP, start, end)) diffPtBlocks.push(blk);
    }

    // 检查第一扰动块之前的前缀保护（所有9种模式同 key+IV 都应保持块 < firstDiffBlock 不变；XTS CTS 特例仅混最后两块）
    const ctTotalBlocks = Math.ceil(cA.length / blockSize);
    const unalignedXtsTail = blockSize === 16 && cA.length === n && n > 16 && (n % 16 !== 0);
    const xtsCtsStartBlock = unalignedXtsTail ? totalPtBlocks - 2 : totalPtBlocks;
    for (let blk = 0; blk < firstDiffBlock; blk++) {
      const start = blk * blockSize;
      const end = Math.min(cA.length, start + blockSize);
      if (!isAllZero(dC, start, end)) {
        for (const m of modes) {
          if (m === "XTS" && unalignedXtsTail && blk >= xtsCtsStartBlock) continue;
          eliminateMode(combined, m, `明文在块 ${firstDiffBlock} 才首次改变，但密文前序块 ${blk} 已变化（同 key+IV 假设不成立或前缀损坏）`);
        }
      }
    }

    const bodyXorLinearAll = bytesEqualSlice(dC, 0, dP, 0, n);
    const extraLen = cA.length - n;
    const tagDiffNonZero = extraLen > 0 && !isAllZero(dC, n, cA.length);
    const firstBlkStart = firstDiffBlock * blockSize;
    const firstBlkEnd = Math.min(n, firstBlkStart + blockSize);
    const firstBlockXorLinear = bytesEqualSlice(dC, firstBlkStart, dP, firstBlkStart, firstBlkEnd - firstBlkStart);

    // 观察块 firstDiffBlock 内 firstDiffByte 之前的字节是否也发生雪崩（区分 CBC 与 CFB-8 / CFB-block）
    const prefixInsideFirstBlockZero = isAllZero(dC, firstBlkStart, firstDiffByte);
    const firstDiffByteXorLinear = dC[firstDiffByte] === dP[firstDiffByte];

    // 检查是否存在任何在第一扰动块之后且未被修改的明文区域却在密文中发生了变化
    const postPropagationBytes = [];
    for (let i = firstBlkEnd; i < n; i++) {
      if (dP[i] === 0 && dC[i] !== 0) postPropagationBytes.push(i);
    }
    const hasPostBlockPropagation = postPropagationBytes.length > 0;
    const hasTrailingUnmodifiedPtBlock = diffPtBlocks.length > 0 && lastDiffBlock < totalPtBlocks - 1;

    // 检查未修改明文块是否保持密文零差分
    let allUnmodifiedPtBlocksZeroCt = true;
    for (let blk = 0; blk < totalPtBlocks; blk++) {
      if (diffPtBlocks.includes(blk)) continue;
      const start = blk * blockSize;
      const end = Math.min(n, start + blockSize);
      if (!isAllZero(dC, start, end)) { allUnmodifiedPtBlocksZeroCt = false; break; }
    }

    // 情况 1：正文逐字节满足 ΔC[0..n-1] == ΔP[0..n-1]（纯 XOR 线性差分）
    if (bodyXorLinearAll) {
      if (extraLen === 0) {
        hitMode(combined, "CTR", `样本#0 vs #${b} 在 |C|==|P|=${n}B 下全程满足 C1⊕C2 == P1⊕P2（零错误传播）`);
        hitMode(combined, "OFB", `样本#0 vs #${b} 在 |C|==|P|=${n}B 下全程满足 C1⊕C2 == P1⊕P2（零错误传播）`);
        if (lastDiffBlock < totalPtBlocks - 1) {
          eliminateMode(combined, "CFB", `第 ${lastDiffBlock} 块修改后后续块密文零差分，证伪 CFB 密文反馈传播`);
        } else if (lastDiffByte < n - 1) {
          combined.get("CFB")?.reasons.push("尾部字节无反馈传播（仅末块末尾扰动在全块 CFB 下尚未暴露后续块）");
        }
        for (const m of ["ECB", "CBC", "XTS"]) {
          eliminateMode(combined, m, `块 ${firstDiffBlock} 满足线性差分 ΔC==ΔP 且无块内雪崩，直接证伪分组置换模式 ${m}`);
        }
        if (tagLength > 0) {
          for (const m of ["GCM", "CCM", "OCB"]) {
            eliminateMode(combined, m, `|C|-|P|=0 缺少 ${tagLength}B AEAD 认证标签开销（若剥离标签仅看 body，GCM/CCM 与 CTR 同构）`);
          }
        } else {
          hitMode(combined, "GCM", `body-only (tagLength=0) 满足 ΔC==ΔP，吻合 GCM GCTR 行为`);
          hitMode(combined, "CCM", `body-only (tagLength=0) 满足 ΔC==ΔP，吻合 CCM CTR body 行为`);
          if (diffPtBlocks.some((blk) => blk < fullPtBlocks)) {
            eliminateMode(combined, "OCB", "OCB 对完整块应呈非线性雪崩而非 ΔC==ΔP");
          }
        }
      } else if (extraLen === tagLength && tagLength > 0) {
        if (tagDiffNonZero) {
          hitMode(combined, "GCM", `样本#0 vs #${b} 正文满足 ΔC==ΔP 且末尾 ${tagLength}B 标签改变 (ΔT≠0)，吻合 GCM`);
          hitMode(combined, "CCM", `样本#0 vs #${b} 正文满足 ΔC==ΔP 且末尾 ${tagLength}B 标签改变 (ΔT≠0)，吻合 CCM`);
          const touchedFullBlock = diffPtBlocks.some((blk) => blk < fullPtBlocks);
          if (touchedFullBlock) {
            eliminateMode(combined, "OCB", "OCB 对完整分组应产生非线性雪崩（ΔC_j ≠ ΔP_j），不会呈全正文 ΔC==ΔP");
          } else {
            hitMode(combined, "OCB", "仅修改不足一块的尾部片段，OCB 尾块采用流式异或加密且伴随标签变化");
          }
        } else {
          for (const m of ["GCM", "CCM", "OCB"]) {
            eliminateMode(combined, m, `明文改变但末尾 ${tagLength}B 区域 ΔT==0，违背认证标签完整性灵敏性`);
          }
        }
        for (const m of ["ECB", "CBC", "CFB", "OFB", "CTR", "XTS"]) {
          eliminateMode(combined, m, `存在 ${extraLen}B 认证标签增量且正文线性异或，证伪无标签模式 ${m}`);
        }
      }
    } else if (firstBlockXorLinear && hasPostBlockPropagation && extraLen === 0) {
      // 情况 2A：全块 CFB（块 j 满足 ΔC_j == ΔP_j，块 > j 雪崩传播）
      hitMode(combined, "CFB", `样本#0 vs #${b} 首扰动块 #${firstDiffBlock} 精确满足 ΔC_j==ΔP_j，且后续块发生雪崩传播（全块 CFB）`);
      for (const m of ["CTR", "OFB"]) {
        eliminateMode(combined, m, `第 #${firstDiffBlock} 块扰动向后续字节传播 (ΔC≠ΔP)，证伪无反馈流模式 ${m}`);
      }
      for (const m of ["CBC", "ECB", "XTS"]) {
        eliminateMode(combined, m, `首扰动块 #${firstDiffBlock} 呈现纯线性异或 ΔC_j==ΔP_j 而非块加密雪崩，且后续块发生传播，证伪 ${m}`);
      }
      for (const m of ["GCM", "CCM", "OCB"]) {
        eliminateMode(combined, m, `存在跨块传播且无标签开销，证伪 ${m}`);
      }
    } else if (!firstBlockXorLinear && prefixInsideFirstBlockZero && firstDiffByteXorLinear && hasPostBlockPropagation && extraLen === 0) {
      // 情况 2B：CFB-8（首字节 ΔC[k*]==ΔP[k*]，之前字节为0，紧随字节雪崩）
      hitMode(combined, "CFB", `样本#0 vs #${b} 首扰动字节偏移 ${firstDiffByte} 满足 ΔC[k]==ΔP[k]（前序字节为0）且紧随字节雪崩，吻合 CFB-8 字节反馈`);
      for (const m of ["CTR", "OFB", "CBC", "ECB", "XTS", "GCM", "CCM", "OCB"]) {
        eliminateMode(combined, m, `首扰动字节精确线性异或后立即触发字节级雪崩传播，证伪 ${m}`);
      }
    } else if (allUnmodifiedPtBlocksZeroCt && !firstBlockXorLinear) {
      // 情况 3：局域单块雪崩（仅被修改块雪崩，其余未改明文块零差分）
      if (extraLen === tagLength && tagLength > 0 && tagDiffNonZero) {
        const cbcPadAmbiguous =
          !hasTrailingUnmodifiedPtBlock &&
          n % blockSize === 0 &&
          cA.length % blockSize === 0 &&
          tagLength === blockSize;
        hitMode(combined, "OCB", `样本#0 vs #${b} 仅修改块 #${diffPtBlocks.join(",")} 雪崩、未改正文块零差分，且末尾 ${tagLength}B 改变，吻合 OCB`);
        if (cbcPadAmbiguous) {
          hitMode(combined, "CBC", `末块扰动同步改变末尾 ${blockSize}B 块（可能是 CBC+PKCS#7 填充块传播，与 OCB 标签在末块单组对比时等效）`);
        } else {
          eliminateMode(combined, "CBC", `局域单块雪崩 + 尾部 ${tagLength}B 标签敏感改变 (ΔT≠0) 证伪 CBC`);
        }
        for (const m of ["ECB", "CFB", "OFB", "CTR", "XTS", "GCM", "CCM"]) {
          eliminateMode(combined, m, `局域单块雪崩 + 尾部 ${tagLength}B 标签敏感改变 (ΔT≠0) 证伪 ${m}`);
        }
      } else if (extraLen === 0 && unalignedXtsTail) {
        hitMode(combined, "XTS", `样本#0 vs #${b} 非对齐 ${n}B 密文保持 |C|==|P| 且局域雪崩，唯一指向 XTS`);
        for (const m of ["ECB", "CBC", "CFB", "OFB", "CTR", "GCM", "CCM", "OCB"]) {
          eliminateMode(combined, m, `非对齐局域块雪崩 (|C|==|P|=${n}B) 证伪 ${m}`);
        }
      } else if (cA.length % blockSize === 0) {
        const hasSeparatePaddingBlock = extraLen === blockSize && (n % blockSize === 0);
        const separatePadUnchanged = hasSeparatePaddingBlock && isAllZero(dC, n, cA.length);
        if (extraLen === 0) {
          hitMode(combined, "ECB", `样本#0 vs #${b} 仅被扰动块 #${diffPtBlocks.join(",")} 非线性雪崩，未改块零差分`);
          if (blockSize === 16) {
            hitMode(combined, "XTS", `样本#0 vs #${b} 在 |C|==|P|=${n}B 下呈局域块雪崩，吻合 XTS`);
          }
          if (hasTrailingUnmodifiedPtBlock) {
            eliminateMode(combined, "CBC", `扰动块 #${diffPtBlocks.join(",")} 之后未见错误传播，证伪 CBC`);
          }
        } else if (separatePadUnchanged) {
          hitMode(combined, "ECB", `样本#0 vs #${b} 仅被扰动块雪崩，且末尾独立填充块保持零差分（ΔC_pad=0），唯一吻合带填充 ECB`);
          eliminateMode(combined, "XTS", `存在 ${extraLen}B 填充扩展，证伪无填充 XTS`);
          eliminateMode(combined, "OCB", `末尾 ${extraLen}B 区域未随明文改变 (ΔT=0)，证伪 OCB 认证标签`);
          eliminateMode(combined, "CBC", `末尾独立填充块保持零差分 (ΔC_pad=0)，证伪 CBC 前向链式传播`);
        } else if (!hasTrailingUnmodifiedPtBlock && !hasSeparatePaddingBlock) {
          // 仅修改非整块消息的最后一块（该块内同时包含明文尾与填充字节）：ECB 与 CBC 在该块均雪崩，不可仅凭该组区分
          hitMode(combined, "ECB", `扰动位于含填充的末块 #${firstDiffBlock} 且前序块零差分（与带填充 CBC 在末块不可区分）`);
          hitMode(combined, "CBC", `扰动位于含填充的末块 #${firstDiffBlock} 且前序块零差分（与带填充 ECB 在末块不可区分）`);
          eliminateMode(combined, "XTS", `存在 ${extraLen}B 填充扩展，证伪无填充 XTS`);
          eliminateMode(combined, "OCB", `长度增量 ${extraLen}B 不匹配 ${tagLength}B 标签开销，证伪 OCB`);
        }
        eliminateMode(combined, "CFB", `首扰动块呈非线性全块雪崩且未见 CFB 线性段，证伪 CFB`);
        for (const m of ["CTR", "OFB", "GCM", "CCM"]) {
          eliminateMode(combined, m, `扰动块呈现非线性全块雪崩 (ΔC_j ≠ ΔP_j)，证伪线性流/AEAD 模式 ${m}`);
        }
      }
    } else if (unalignedXtsTail && firstDiffBlock >= xtsCtsStartBlock && !firstBlockXorLinear) {
      // XTS CTS 末尾两块耦合特例：仅最后两块变化，之前块为 0
      const prefixAllZero = isAllZero(dC, 0, xtsCtsStartBlock * blockSize);
      if (prefixAllZero && extraLen === 0) {
        hitMode(combined, "XTS", `非对齐 ${n}B 末两块耦合雪崩且前序块零差分，符合 XTS 密文窃取 (CTS)`);
        for (const m of ["ECB", "CBC", "CFB", "OFB", "CTR", "GCM", "CCM", "OCB"]) {
          eliminateMode(combined, m, `末两块耦合雪崩且 |C|==|P|=${n}B 证伪 ${m}`);
        }
      }
    } else if (!firstBlockXorLinear && !allUnmodifiedPtBlocksZeroCt) {
      // 情况 4：首扰动块雪崩 + 全部后续块传播（包括填充块）
      let allLaterBlocksChanged = true;
      for (let blk = firstDiffBlock + 1; blk < ctTotalBlocks; blk++) {
        const s0 = blk * blockSize, e0 = Math.min(cA.length, s0 + blockSize);
        if (isAllZero(dC, s0, e0)) { allLaterBlocksChanged = false; break; }
      }
      if (allLaterBlocksChanged && cA.length % blockSize === 0) {
        hitMode(combined, "CBC", `样本#0 vs #${b} 首扰动块 #${firstDiffBlock} 全块雪崩且所有后续块（含填充块）持续传播，吻合 CBC`);
        if (!prefixInsideFirstBlockZero || !firstDiffByteXorLinear) {
          eliminateMode(combined, "CFB", `首扰动块 #${firstDiffBlock} 整体非线性雪崩（含扰动字节前导部分），证伪 CFB`);
        }
        for (const m of ["ECB", "XTS", "OCB"]) {
          eliminateMode(combined, m, `扰动向全部后续块持续传播，证伪局部块/可调模式 ${m}`);
        }
        for (const m of ["CTR", "OFB", "GCM", "CCM"]) {
          eliminateMode(combined, m, `首块全块雪崩且跨块传播，证伪线性计数器流模式 ${m}`);
        }
      }
    }

    pairFindings.push({
      pair: [0, b],
      type: "equal_length_differential",
      byteLen: n,
      ciphertextLen: cA.length,
      firstDiffByte,
      firstDiffBlock,
      diffPtBlocks,
      bodyXorLinearAll,
      firstBlockXorLinear,
      hasPostBlockPropagation,
      tagDiffNonZero,
    });
  }

  // 若提供至少4条等长样本且满足 P0⊕P1⊕P2⊕P3 == 0，利用 GHASH 线性性进一步区分 GCM 与 CCM
  if (samples.length >= 4 && samples.every((s) => s.hasPlaintext && s.ptBytes.length === samples[0].ptBytes.length)) {
    const n = samples[0].ptBytes.length;
    const cLen = samples[0].ctBytes.length;
    if (cLen === n + tagLength && tagLength > 0 && samples.every((s) => s.ctBytes.length === cLen)) {
      const xorP = new Uint8Array(n);
      const xorT = new Uint8Array(tagLength);
      for (const s of samples.slice(0, 4)) {
        for (let i = 0; i < n; i++) xorP[i] ^= s.ptBytes[i];
        for (let i = 0; i < tagLength; i++) xorT[i] ^= s.ctBytes[n + i];
      }
      if (isAllZero(xorP)) {
        if (isAllZero(xorT)) {
          hitMode(combined, "GCM", "4 组等长样本满足 ⊕P=0 且认证标签同样满足 ⊕T=0（符合 GHASH 在 GF(2^128) 上的仿射线性性）");
          eliminateMode(combined, "CCM", "4 组等长 ⊕P=0 样本产出 ⊕T=0，不符合非线性 CBC-MAC 认证标签（区分 GCM 与 CCM）");
        } else {
          hitMode(combined, "CCM", "4 组等长样本满足 ⊕P=0 但认证标签 ⊕T≠0（符合非线性 CBC-MAC，证伪 GCM GHASH 线性性）");
          eliminateMode(combined, "GCM", "4 组等长 ⊕P=0 样本未能满足 ⊕T=0，违背 GCM GHASH 仿射关系");
        }
      }
    }
  }

  return { state: combined, pairFindings };
}

function buildRiskConditions(survivingModes, hitModes, samples, extraNotes = []) {
  const anyRepeats = samples.some((s) => s.repeatedBlocks.length > 0);
  const ordered = [
    ...hitModes,
    ...survivingModes.filter((m) => !hitModes.includes(m)),
  ];
  return ordered.map((mode) => {
    const base = MODE_RISKS[mode] || { risk: "需进一步评估认证与 IV 唯一性", recommendedOpIds: [] };
    let risk = base.risk;
    if (mode === "ECB" && anyRepeats) {
      risk = `【已观测重复密文块】${risk}`;
    } else if (extraNotes.length > 0 && ["CBC", "CFB", "OFB", "CTR", "GCM", "CCM", "OCB", "XTS"].includes(mode)) {
      risk = `${risk}；${extraNotes[0]}`;
    }
    return {
      mode,
      risk,
      recommendedOpIds: [...base.recommendedOpIds],
    };
  });
}

/**
 * 分组模式假设消除 / 证伪审计主函数。
 */
export function analyzeBlockCiphertext(input) {
  const obj = (typeof input === "string" || input instanceof Uint8Array)
    ? { samples: [{ ciphertext: input }], relation: "single" }
    : (input || {});

  const relation = String(obj.relation || "single");
  if (!RELATION_TYPES.includes(relation)) {
    throw new Error(`不支持的样本关系 relation: ${relation}（允许：${RELATION_TYPES.join("/")}）`);
  }
  const blockSize = Number(obj.blockSize ?? 16);
  if (blockSize !== 16 && blockSize !== 8) {
    throw new Error(`blockSize 必须为 16（AES/SM4）或 8（DES/3DES），当前 ${obj.blockSize}`);
  }
  const tagLength = Number(obj.tagLength ?? 16);
  if (!Number.isInteger(tagLength) || tagLength < 0 || tagLength > 32) {
    throw new Error(`tagLength 须为 0..32 的整数（当前 ${obj.tagLength}）`);
  }
  const modesChecked = parseModesList(obj.selectedModes ?? obj.modes);
  const samples = normalizeSamples(obj);

  if (relation === "single" && samples.length !== 1) {
    throw new Error(`relation="single" 仅接受 1 组密文样本（当前 ${samples.length} 组）；多组请切换对应样本关系`);
  }
  if (["multi_independent", "multi_same_mode", "perturbation_experiment"].includes(relation) && samples.length < 2) {
    throw new Error(`relation="${relation}" 至少需要 2 组样本（当前 ${samples.length} 组）`);
  }

  for (const s of samples) {
    s.blocks = Math.floor(s.ctBytes.length / blockSize);
    s.tailBytes = s.ctBytes.length % blockSize;
    s.repeatedBlocks = findRepeatedBlocks(s.ctBytes, blockSize);
  }

  let finalState;
  let pairing;
  let perturbation;
  let extraRisks = [];

  if (relation === "single") {
    finalState = evaluateSingleSample(samples[0], modesChecked, blockSize, tagLength);
  } else if (relation === "multi_independent") {
    finalState = runMultiIndependent(samples, modesChecked, blockSize, tagLength);
  } else if (relation === "multi_same_mode") {
    const res = runMultiSameMode(samples, modesChecked, blockSize, tagLength);
    finalState = res.state;
    extraRisks = res.extraRisks;
  } else if (relation === "one_to_one_pairing") {
    const res = runOneToOnePairing(samples, modesChecked, blockSize, tagLength);
    finalState = res.state;
    pairing = res.pairing;
  } else {
    const res = runPerturbationExperiment(samples, modesChecked, blockSize, tagLength);
    finalState = res.state;
    perturbation = res.pairFindings;
  }

  const { table, hitModes, survivingModes, eliminatedModes } = finalizeTable(finalState, modesChecked);
  const publicSamples = samples.map((s) => ({
    index: s.index,
    byteLen: s.byteLen,
    blocks: s.blocks,
    tailBytes: s.tailBytes,
    hasPlaintext: s.hasPlaintext,
    ...(s.hasPlaintext ? { plaintextLen: s.plaintextLen } : {}),
    repeatedBlocks: s.repeatedBlocks,
  }));
  const riskConditions = buildRiskConditions(survivingModes, hitModes, samples, extraRisks);

  const summaryParts = [
    `关系=${relation}，分组=${blockSize}B，标签假设=${tagLength}B，样本数=${samples.length}`,
    `正命中(hit)=[${hitModes.join(", ") || "无"}]`,
    `存活(surviving)=[${survivingModes.join(", ") || "无"}]`,
    `已证伪(eliminated)=[${eliminatedModes.join(", ") || "无"}]`,
  ];
  if (pairing) {
    summaryParts.push(`单射配对数=${pairing.totalAssignments}`);
  }

  return {
    relation,
    blockSize,
    tagLength,
    modesChecked,
    hitModes,
    survivingModes,
    eliminatedModes,
    summary: summaryParts.join("；"),
    table,
    samples: publicSamples,
    riskConditions,
    ...(pairing ? { pairing } : {}),
    ...(perturbation ? { perturbation } : {}),
  };
}

function formatAuditReport(res) {
  const lines = [
    "=== 分组密码工作模式证伪审计 / Block Cipher Mode Falsification Audit ===",
    res.summary,
    "",
    "--- 模式判定表 (Mode Table) ---",
  ];
  for (const row of res.table) {
    const tag = row.status === "hit" ? "[HIT]" : row.status === "surviving" ? "[SURVIVING]" : "[ELIMINATED]";
    lines.push(`${row.mode.padEnd(4)} ${tag.padEnd(12)} ${row.reason}`);
  }
  lines.push("", "--- 样本结构 (Samples) ---");
  for (const s of res.samples) {
    const ptInfo = s.hasPlaintext ? `, plaintext=${s.plaintextLen}B` : "";
    const repInfo = s.repeatedBlocks.length ? `, repeated=${s.repeatedBlocks.length}` : "";
    lines.push(`#${s.index}: len=${s.byteLen}B (${s.blocks} blocks + ${s.tailBytes}B tail${ptInfo}${repInfo})`);
  }
  if (res.pairing) {
    lines.push("", `--- 一一配对结果 (totalAssignments=${res.pairing.totalAssignments}) ---`);
    for (const p of res.pairing.perSample) {
      lines.push(`样本#${p.sampleIndex}: 单组兼容=[${p.individuallyCompatible.join(",")}] → 全局兼容=[${p.globallyCompatible.join(",")}]${p.forcedMode ? ` (唯一确定: ${p.forcedMode})` : ""}`);
    }
  }
  if (res.riskConditions.length) {
    lines.push("", "--- 风险条件与推荐工具 (Risk Conditions) ---");
    for (const rc of res.riskConditions) {
      const ops = rc.recommendedOpIds.length ? ` [建议 op: ${rc.recommendedOpIds.join(", ")}]` : "";
      lines.push(`• ${rc.mode}: ${rc.risk}${ops}`);
    }
  }
  return lines.join("\n");
}

function slotUtf8Text(slot, key) {
  if (slot == null) return "";
  if (typeof slot === "string") return slot;
  if (slot.kind === "text") return String(slot.value ?? "");
  if (slot.kind === "bytes") {
    const decoded = decodeUtf8Lossless(inputBytes(slot.value));
    if (!decoded.ok) throw inputError("INPUT_FIELD_ENCODING", `Field ${key} is not valid UTF-8`);
    return decoded.text;
  }
  throw inputError("INPUT_FIELD_ADAPTER", `Field ${key} must contain text or bytes`);
}

function parseUiInput(text, params = {}) {
  let effectiveText = text;
  let effectiveParams = params;
  if (params && Object.prototype.hasOwnProperty.call(params, "fields") && params.fields != null) {
    const f = params.fields;
    if (typeof f !== "object" || Array.isArray(f)) throw inputError("INPUT_FIELD_ADAPTER", "Named fields must be a plain object");
    for (const k of Object.keys(f)) {
      if (k !== "ciphertexts" && k !== "plaintexts") throw inputError("INPUT_FIELD_UNKNOWN", `Unknown structured field: ${k}`);
    }
    if ((text != null && String(text) !== "") || rawBytesOf(params) != null) {
      throw inputError("INPUT_CONFLICT", "Named fields cannot be combined with a primary input");
    }
    if (!Object.prototype.hasOwnProperty.call(f, "ciphertexts")) {
      throw inputError("INPUT_FIELD_MISSING", "Missing own field ciphertexts");
    }
    const ctSlot = f.ciphertexts;
    effectiveParams = { ...params };
    delete effectiveParams.fields;
    if (ctSlot && typeof ctSlot === "object" && ctSlot.kind === "bytes") {
      effectiveParams.rawBytes = inputBytes(ctSlot.value);
      effectiveText = "";
    } else {
      effectiveText = slotUtf8Text(ctSlot, "ciphertexts");
    }
    if (Object.prototype.hasOwnProperty.call(f, "plaintexts")) {
      const ptText = slotUtf8Text(f.plaintexts, "plaintexts");
      if (params.plaintexts != null && String(params.plaintexts) !== "" && String(params.plaintexts) !== ptText) {
        throw inputError("INPUT_CONFLICT", "Field plaintexts conflicts with parameter plaintexts");
      }
      effectiveParams.plaintexts = ptText;
    }
  }
  const raw = rawBytesOrNull(effectiveParams, effectiveText);
  const relation = String(effectiveParams.relation || "single");
  const blockSize = Number(effectiveParams.blockSize || 16);
  const tagLength = Number(effectiveParams.tagLength ?? 16);
  const inputEnc = String(effectiveParams.inputEnc || "auto");
  const plaintextEnc = String(effectiveParams.plaintextEnc || "utf8");
  const selectedModes = effectiveParams.selectedModes || "";

  if (raw) {
    const pts = String(effectiveParams.plaintexts || "").trim();
    return {
      relation,
      blockSize,
      tagLength,
      selectedModes,
      inputEnc: "auto",
      plaintextEnc,
      samples: [{ ciphertext: raw, ...(pts ? { plaintext: pts } : {}) }],
    };
  }

  const trimmed = String(effectiveText ?? "").trim();
  if (!trimmed) throw new Error("请输入待审计密文（单组或多行密文，或结构化 JSON）");

  if (trimmed.startsWith("{")) {
    let parsed;
    try { parsed = JSON.parse(trimmed); } catch { parsed = null; }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return {
        relation,
        blockSize,
        tagLength,
        inputEnc,
        plaintextEnc,
        ...(selectedModes ? { selectedModes } : {}),
        ...parsed,
      };
    }
  }

  const ctLines = trimmed.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const ptRaw = String(effectiveParams.plaintexts ?? "");
  const hasPts = ptRaw.trim().length > 0;
  const ptLines = hasPts ? ptRaw.split(/\r?\n/) : [];
  if (hasPts && ptLines.length !== ctLines.length) {
    throw new Error(`明文行数 (${ptLines.length}) 必须与密文行数 (${ctLines.length}) 一致`);
  }
  const samples = ctLines.map((ct, idx) => ({
    ciphertext: ct,
    ...(hasPts ? { plaintext: ptLines[idx] } : {}),
  }));
  return { relation, blockSize, tagLength, selectedModes, inputEnc, plaintextEnc, samples };
}

register({
  id: "blockModeAudit",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:cryptography", "purpose:analysis", "data:bytes"],
  cat: "crypto",
  name: "分组密码模式证伪审计",
  desc: "基于结构对齐、重复块、一一配对与受控扰动差分，对 ECB/CBC/CFB/OFB/CTR/GCM/XTS/CCM/OCB 九种模式执行假设消除与风险条件识别。",
  io: "text",
  autoRun: false,
  acceptsBytes: true,
  fieldsMode: "slots",
  fields: [
    {
      key: "ciphertexts",
      label: "密文样本（每行一组 Hex/Base64，或结构化 JSON，或拖入文件）",
      accepts: ["text", "bytes"],
      fileImport: "bytes",
      required: true,
      allowEmpty: false,
      rows: 5,
      placeholder: "每行一条密文（Hex/Base64），或粘贴结构化 JSON，或直接拖入密文文件",
    },
    {
      key: "plaintexts",
      label: "可选对应明文（每行一组，与密文行对齐；扰动实验必填）",
      accepts: ["text", "bytes"],
      fileImport: "text",
      mirrorParam: "plaintexts",
      required: false,
      allowEmpty: true,
      rows: 4,
      placeholder: "扰动实验必填；单组/多组可填以校验长度差与前缀关联",
    },
  ],
  inputToFields: (text, params = {}) => ({
    ciphertexts: String(text ?? ""),
    plaintexts: params && params.plaintexts != null ? String(params.plaintexts) : "",
  }),
  params: [
    {
      key: "relation",
      label: "样本关系",
      type: "select",
      default: "single",
      options: [
        { value: "single", label: "单组密文 (single)" },
        { value: "multi_independent", label: "多组独立 (multi_independent)" },
        { value: "multi_same_mode", label: "多组同模式 (multi_same_mode)" },
        { value: "one_to_one_pairing", label: "一一配对 (one_to_one_pairing)" },
        { value: "perturbation_experiment", label: "扰动实验 (perturbation_experiment)" },
      ],
    },
    {
      key: "blockSize",
      label: "分组字节长度",
      type: "select",
      default: "16",
      options: [
        { value: "16", label: "16 字节（AES / SM4）" },
        { value: "8", label: "8 字节（DES / 3DES）" },
      ],
    },
    {
      key: "inputEnc",
      label: "密文输入编码",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动（Hex / Base64）" },
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
      ],
    },
    {
      key: "plaintexts",
      uiHidden: true,
      label: "可选对应明文（每行一组，与密文行对齐）",
      type: "textarea",
      rows: 3,
      default: "",
      placeholder: "扰动实验必填；单组/多组可填以校验长度差与前缀关联",
    },
    {
      key: "plaintextEnc",
      label: "明文编码",
      type: "select",
      default: "utf8",
      options: [
        { value: "utf8", label: "UTF-8" },
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
      ],
    },
    {
      key: "tagLength",
      label: "AEAD 标签长度（字节）",
      type: "select",
      default: "16",
      options: [
        { value: "16", label: "16 字节（128 位，默认）" },
        { value: "12", label: "12 字节（96 位）" },
        { value: "8", label: "8 字节（64 位）" },
        { value: "0", label: "0 字节（分离标签 / 仅密文体）" },
      ],
    },
    {
      key: "selectedModes",
      label: "限定候选模式（留空=全部 9 种）",
      type: "text",
      default: "",
      placeholder: "例如 ECB,CBC,CTR,GCM",
    },
    {
      key: "outputFormat",
      label: "输出格式",
      type: "select",
      default: "report",
      options: [
        { value: "report", label: "可读审计报告" },
        { value: "json", label: "结构化 JSON" },
      ],
    },
  ],
  run(text, params = {}) {
    const parsed = parseUiInput(text, params);
    const res = analyzeBlockCiphertext(parsed);
    return params.outputFormat === "json"
      ? JSON.stringify(res, null, 2)
      : formatAuditReport(res);
  },
});
