/*
 * cryptoMiscVisual.js — ECB 块频可视化分析与已知明文码本映射还原（cat:'crypto'，纯前端零 DOM）。
 *
 * 包含 2 个高复用分析/还原算子：
 *   1. ecbVisualize — AES/SM4 (16B) 与 DES/3DES (8B) 等分组密码 ECB 模式块频统计、
 *      FFT 自相关 + 非背景块边界差自动行宽估算，以及纯 JS RGBA → PNG 渲染输出（复用 stegoPixels.encodePNG）。
 *   2. codebookMap  — 确定性单记录/逐字节加密码本的已知明文反向映射与批量替换还原。
 *
 * 红线：零 UI/DOM 依赖、零外发、零原生随机调用、纯函数可独立 Node 直测。
 */
import { register } from "./registry.js";
import { encodePNG } from "./stegoPixels.js";
import { hexToBytes, bytesToHex, b64ToBytes, decodeUtf8Lossless } from "./bytesIo.js";
import { inputBytes, inputError } from "./inputContract.js";
import { namedOperand } from "./namedTextFields.js";

const MAX_VISUAL_PIXELS = 16 * 1024 * 1024; // 单次渲染像素硬护栏（16M 像素）
const TOP_PALETTE_COLORS = [
  [255, 255, 255], // #0 最高频背景块（白）
  [18, 18, 22],    // #1 墨黑
  [220, 38, 38],   // #2 深红
  [37, 99, 235],   // #3 钴蓝
  [22, 163, 74],   // #4 翠绿
  [234, 88, 12],   // #5 亮橙
  [147, 51, 234],  // #6 紫罗兰
  [8, 145, 178],   // #7 青蓝
  [219, 39, 119],  // #8 洋红
  [202, 138, 4],   // #9 琥珀黄
  [13, 148, 136],  // #10 蓝绿
  [185, 28, 28],   // #11 暗绯红
  [30, 58, 138],   // #12 藏青
  [101, 163, 13],  // #13 橄榄绿
  [244, 63, 94],   // #14 珊瑚红
  [79, 70, 229],   // #15 靛蓝
];

function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

function rawBytesOrNull(p, text) {
  const b = rawBytesOf(p);
  if (!b) return null;
  const t = new TextEncoder().encode(String(text == null ? "" : text));
  if (b.length === t.length) {
    let same = true;
    for (let i = 0; i < b.length; i++) if (b[i] !== t[i]) { same = false; break; }
    if (same) return null;
  }
  return b;
}

function parseOffsetVal(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return 0;
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw) || raw < 0) throw new Error(`offset 须为非负整数（收到 ${raw}）`);
    return raw;
  }
  const s = String(raw).trim();
  if (/^0[xX][0-9a-fA-F]+$/.test(s)) {
    const n = Number(BigInt(s));
    if (!Number.isSafeInteger(n) || n < 0) throw new Error(`offset 越界: ${s}`);
    return n;
  }
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < 0) throw new Error(`offset 越界: ${s}`);
    return n;
  }
  throw new Error(`offset 格式非法（支持十进制或 0x 十六进制）：${s}`);
}

function parseEcbInputBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) return Uint8Array.from(input);
  const s = String(input ?? "").trim();
  if (!s) throw new Error("输入为空：请拖入加密文件或粘贴 Hex / Base64 密文");
  const cleanHex = s.replace(/^0[xX]/, "").replace(/\s+/g, "");
  if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length >= 16 && cleanHex.length % 2 === 0) {
    return hexToBytes(cleanHex);
  }
  const b64Body = s.startsWith("data:") && s.includes(",") ? s.slice(s.indexOf(",") + 1) : s;
  try {
    return b64ToBytes(b64Body.replace(/\s+/g, ""));
  } catch {
    return new TextEncoder().encode(String(input ?? ""));
  }
}

// ============================================================
// 纯 JS 基 2 快速傅里叶变换（用于 O(M log M) 精确前景自相关估算）
// ============================================================
function nextPow2(n) {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

function fftRadix2(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >>> 1;
    for (; j & bit; bit >>>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (2 * Math.PI / len) * sign;
    const wLenRe = Math.cos(ang);
    const wLenIm = Math.sin(ang);
    const half = len >>> 1;
    for (let i = 0; i < n; i += len) {
      let wRe = 1, wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextWRe;
      }
    }
  }
  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

function hashBlockColor(blockBytes, invert) {
  // FNV-1a 32-bit + 混洗，把分组字节映射为视觉区分度清晰的 RGB
  let h = 0x811c9dc5;
  for (let i = 0; i < blockBytes.length; i++) {
    h ^= blockBytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let r = (h >>> 16) & 0xff;
  let g = (h >>> 8) & 0xff;
  let b = h & 0xff;
  if (invert) { r = 255 - r; g = 255 - g; b = 255 - b; }
  return [r, g, b];
}

function buildBlockIndex(bytes, offset, blockSize) {
  if (offset >= bytes.length) {
    throw new Error(`offset (${offset}) 越界（数据总长 ${bytes.length} 字节）`);
  }
  const data = bytes.subarray(offset);
  const totalBlocks = Math.floor(data.length / blockSize);
  if (totalBlocks < 1) {
    throw new Error(`偏移后剩余 ${data.length} 字节，不足 1 个分组（blockSize=${blockSize}B）`);
  }

  const keyToRawId = new Map();
  const rawCounts = [];
  const rawHexes = [];
  const rawIds = new Uint32Array(totalBlocks);

  for (let bi = 0; bi < totalBlocks; bi++) {
    const off = bi * blockSize;
    const hex = bytesToHex(data.subarray(off, off + blockSize));
    let id = keyToRawId.get(hex);
    if (id === undefined) {
      id = rawCounts.length;
      keyToRawId.set(hex, id);
      rawCounts.push(1);
      rawHexes.push(hex);
    } else {
      rawCounts[id]++;
    }
    rawIds[bi] = id;
  }

  // 按出现频次降序重排 ID：rank 0 即最高频背景块
  const uniqueBlocks = rawCounts.length;
  const order = new Uint32Array(uniqueBlocks);
  for (let i = 0; i < uniqueBlocks; i++) order[i] = i;
  order.sort((a, b) => (rawCounts[b] - rawCounts[a]) || (a - b));

  const rawToRank = new Uint32Array(uniqueBlocks);
  for (let rank = 0; rank < uniqueBlocks; rank++) rawToRank[order[rank]] = rank;

  const rankIds = new Uint32Array(totalBlocks);
  for (let bi = 0; bi < totalBlocks; bi++) rankIds[bi] = rawToRank[rawIds[bi]];

  const topCount = Math.min(16, uniqueBlocks);
  const topBlocks = [];
  for (let r = 0; r < topCount; r++) {
    const orig = order[r];
    topBlocks.push({
      rank: r,
      hex: rawHexes[orig],
      count: rawCounts[orig],
      ratio: rawCounts[orig] / totalBlocks,
    });
  }

  return { data, totalBlocks, uniqueBlocks, rankIds, topBlocks };
}

function estimateBlockWidths(rankIds, totalBlocks, blockSize) {
  const fallbackBlockWidth = Math.max(4, Math.min(totalBlocks, Math.round(Math.sqrt(totalBlocks))));
  const minLag = 4;
  const maxLagGlobal = Math.min(Math.floor(totalBlocks / 3), 2048);
  if (maxLagGlobal < minLag) {
    return [{
      blockWidth: fallbackBlockWidth,
      pixelWidth: fallbackBlockWidth * blockSize,
      height: Math.ceil(totalBlocks / fallbackBlockWidth),
      score: 0,
      confidence: 0,
      corr: 0,
      edgeRatio: 0,
      exactDivisor: totalBlocks % fallbackBlockWidth === 0,
    }];
  }

  // 统计前景块区间（rankId !== 0）
  let firstFg = -1, lastFg = -1, fgTotal = 0;
  for (let i = 0; i < totalBlocks; i++) {
    if (rankIds[i] !== 0) {
      if (firstFg === -1) firstFg = i;
      lastFg = i;
      fgTotal++;
    }
  }
  if (fgTotal < 4 || fgTotal >= totalBlocks - 2) {
    return [{
      blockWidth: fallbackBlockWidth,
      pixelWidth: fallbackBlockWidth * blockSize,
      height: Math.ceil(totalBlocks / fallbackBlockWidth),
      score: 0,
      confidence: 0,
      corr: 0,
      edgeRatio: 0,
      exactDivisor: totalBlocks % fallbackBlockWidth === 0,
    }];
  }

  // 取包含前景核心区的最多 65536 个连续块做 FFT 精确自相关（对 8MB 图像同样 <20ms）
  const MAX_SLICE = 65536;
  let sliceStart = 0;
  let sliceLen = totalBlocks;
  if (totalBlocks > MAX_SLICE) {
    const fgSpan = lastFg - firstFg + 1;
    if (fgSpan <= MAX_SLICE) {
      const margin = Math.floor((MAX_SLICE - fgSpan) / 2);
      sliceStart = Math.max(0, Math.min(totalBlocks - MAX_SLICE, firstFg - margin));
    } else {
      sliceStart = Math.max(0, Math.min(totalBlocks - MAX_SLICE, firstFg));
    }
    sliceLen = MAX_SLICE;
  }

  const maxLag = Math.min(maxLagGlobal, Math.floor(sliceLen / 3));
  let fgSliceCount = 0;
  for (let i = 0; i < sliceLen; i++) if (rankIds[sliceStart + i] !== 0) fgSliceCount++;
  const mean = fgSliceCount / sliceLen;

  const fftSize = nextPow2(sliceLen * 2);
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  let varSum = 0;
  for (let i = 0; i < sliceLen; i++) {
    const v = (rankIds[sliceStart + i] !== 0 ? 1 : 0) - mean;
    re[i] = v;
    varSum += v * v;
  }

  const corr = new Float64Array(maxLag + 1);
  if (varSum > 1e-9) {
    fftRadix2(re, im, false);
    for (let k = 0; k < fftSize; k++) {
      re[k] = re[k] * re[k] + im[k] * im[k];
      im[k] = 0;
    }
    fftRadix2(re, im, true);
    for (let lag = 1; lag <= maxLag; lag++) {
      const norm = varSum * ((sliceLen - lag) / sliceLen);
      corr[lag] = norm > 1e-9 ? Math.max(-1, Math.min(1, re[lag] / norm)) : 0;
    }
  }

  // 非背景块边界跃变差值直方图（同方向 0->1 与 1->0 跃变间隔投票）
  const edgePos = [];
  const edgeDir = [];
  let prevFg = rankIds[sliceStart] !== 0 ? 1 : 0;
  for (let i = 1; i < sliceLen; i++) {
    const curFg = rankIds[sliceStart + i] !== 0 ? 1 : 0;
    if (curFg !== prevFg) {
      edgePos.push(i);
      edgeDir.push(curFg - prevFg);
      prevFg = curFg;
      if (edgePos.length >= 6000) break;
    }
  }
  const edgeHist = new Uint32Array(maxLag + 1);
  let maxEdgeVotes = 0;
  const eCount = edgePos.length;
  for (let a = 0; a < eCount; a++) {
    const pa = edgePos[a];
    const da = edgeDir[a];
    const bLim = Math.min(eCount, a + 48);
    for (let b = a + 1; b < bLim; b++) {
      if (edgeDir[b] !== da) continue;
      const diff = edgePos[b] - pa;
      if (diff > maxLag) break;
      if (diff >= minLag) {
        const nv = ++edgeHist[diff];
        if (nv > maxEdgeVotes) maxEdgeVotes = nv;
      }
    }
  }

  // 逐滞后评估峰突出度 + 自相关 + 边界差投票
  const rawCands = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    const c = corr[lag];
    const er = maxEdgeVotes > 0 ? edgeHist[lag] / maxEdgeVotes : 0;
    // 局部峰值检查：排除单调衰减的水平笔画连段
    const isPeak = (c >= corr[lag - 1] && (lag === maxLag || c >= corr[lag + 1])) || er >= 0.45;
    if (!isPeak) continue;
    if (c < 0.05 && er < 0.25) continue;

    // 邻域基线（避开 lag±1..2 以兼容斜线/微移边缘）
    let bgSum = 0, bgCnt = 0;
    for (let off = 3; off <= 6; off++) {
      if (lag - off >= 1) { bgSum += corr[lag - off]; bgCnt++; }
      if (lag + off <= maxLag) { bgSum += corr[lag + off]; bgCnt++; }
    }
    const localBase = bgCnt > 0 ? bgSum / bgCnt : 0;
    const prominence = Math.max(0, c - localBase);
    const exactDiv = totalBlocks % lag === 0;
    const preScore = c * 0.55 + prominence * 0.35 + er * 0.30 + (exactDiv ? 0.06 : 0);
    rawCands.push({ lag, corr: c, prominence, edgeRatio: er, exactDiv, preScore });
  }

  if (rawCands.length === 0) {
    return [{
      blockWidth: fallbackBlockWidth,
      pixelWidth: fallbackBlockWidth * blockSize,
      height: Math.ceil(totalBlocks / fallbackBlockWidth),
      score: 0,
      confidence: 0,
      corr: 0,
      edgeRatio: 0,
      exactDivisor: totalBlocks % fallbackBlockWidth === 0,
    }];
  }

  rawCands.sort((a, b) => b.preScore - a.preScore);
  const topPool = rawCands.slice(0, 32);

  // 对 Top-32 候选补测非背景精确同块纵向匹配率，并抑制高次谐波（2L/3L/4L）
  for (const cand of topPool) {
    const lag = cand.lag;
    let fgChecked = 0, exactHits = 0;
    const step = Math.max(1, Math.floor((sliceLen - lag) / 8192));
    for (let i = 0; i + lag < sliceLen; i += step) {
      const id = rankIds[sliceStart + i];
      if (id !== 0) {
        fgChecked++;
        if (rankIds[sliceStart + i + lag] === id) exactHits++;
      }
    }
    cand.exactBlockMatch = fgChecked > 0 ? exactHits / fgChecked : 0;
    cand.score = cand.preScore + cand.exactBlockMatch * 0.15;
  }

  // 谐波抑制：若存在强基频 d（lag = m*d, m∈{2,3,4} 且 corr[d] >= 0.72*corr[lag]），衰减倍频得分
  for (const cand of topPool) {
    for (const m of [2, 3, 4]) {
      if (cand.lag % m !== 0) continue;
      const baseLag = cand.lag / m;
      if (baseLag < minLag) continue;
      if (corr[baseLag] >= Math.max(0.18, cand.corr * 0.72)) {
        cand.score *= 0.80;
        break;
      }
    }
  }

  topPool.sort((a, b) => b.score - a.score);
  const bestScore = Math.max(topPool[0].score, 1e-6);
  return topPool.slice(0, 5).map((c) => {
    const conf = Math.max(0, Math.min(1, c.corr * 0.6 + c.edgeRatio * 0.3 + (c.score / bestScore) * 0.1));
    return {
      blockWidth: c.lag,
      pixelWidth: c.lag * blockSize,
      height: Math.ceil(totalBlocks / c.lag),
      score: Number(c.score.toFixed(4)),
      confidence: Number(conf.toFixed(3)),
      corr: Number(c.corr.toFixed(4)),
      edgeRatio: Number(c.edgeRatio.toFixed(3)),
      exactDivisor: c.exactDiv,
    };
  });
}

/**
 * 分析密文中的 ECB 重复块频率分布并自动估算候选像素行宽 Top-5。
 */
export function analyzeEcbBlocks(bytesInput, opts = {}) {
  const bytes = parseEcbInputBytes(bytesInput);
  const offset = parseOffsetVal(opts.offset ?? "0");
  const blockSize = Number(opts.blockSize) === 8 ? 8 : 16;
  const idx = buildBlockIndex(bytes, offset, blockSize);
  const repeatedBlocks = idx.totalBlocks - idx.uniqueBlocks;
  const repetitionRatio = repeatedBlocks / idx.totalBlocks;
  const bg = idx.topBlocks[0];
  const candidates = estimateBlockWidths(idx.rankIds, idx.totalBlocks, blockSize);
  const best = candidates[0];

  return {
    offset,
    blockSize,
    dataLength: idx.data.length,
    totalBlocks: idx.totalBlocks,
    uniqueBlocks: idx.uniqueBlocks,
    repeatedBlocks,
    repetitionRatio: Number(repetitionRatio.toFixed(4)),
    bgBlockHex: bg.hex,
    bgCount: bg.count,
    bgRatio: Number(bg.ratio.toFixed(4)),
    topBlocks: idx.topBlocks,
    candidates,
    recommendedWidth: best.pixelWidth,
    recommendedBlockWidth: best.blockWidth,
  };
}

/**
 * 将 ECB 密文按块频/调色板/哈希渲染为 RGBA 与纯 JS PNG（复用 stegoPixels.encodePNG）。
 */
export function renderEcbImage(bytesInput, opts = {}) {
  const bytes = parseEcbInputBytes(bytesInput);
  const offset = parseOffsetVal(opts.offset ?? "0");
  const blockSize = Number(opts.blockSize) === 8 ? 8 : 16;
  const flipY = opts.flipY !== false;
  const colorMode = ["binary", "topPalette", "hash"].includes(opts.colorMode) ? opts.colorMode : "binary";
  const invert = Boolean(opts.invert);

  const idx = buildBlockIndex(bytes, offset, blockSize);
  const repeatedBlocks = idx.totalBlocks - idx.uniqueBlocks;
  const repetitionRatio = repeatedBlocks / idx.totalBlocks;
  const bg = idx.topBlocks[0];
  const candidates = estimateBlockWidths(idx.rankIds, idx.totalBlocks, blockSize);
  const best = candidates[0];

  const stats = {
    offset,
    blockSize,
    dataLength: idx.data.length,
    totalBlocks: idx.totalBlocks,
    uniqueBlocks: idx.uniqueBlocks,
    repeatedBlocks,
    repetitionRatio: Number(repetitionRatio.toFixed(4)),
    bgBlockHex: bg.hex,
    bgCount: bg.count,
    bgRatio: Number(bg.ratio.toFixed(4)),
    topBlocks: idx.topBlocks,
    candidates,
    recommendedWidth: best.pixelWidth,
    recommendedBlockWidth: best.blockWidth,
  };

  const reqWidth = Math.floor(Number(opts.width || 0));
  const width = reqWidth > 0 ? reqWidth : best.pixelWidth;
  if (width < 1 || width > 32768) {
    throw new Error(`渲染像素宽度 width 须在 1..32768 之间（得到 ${width}）`);
  }
  const alignedBytes = idx.totalBlocks * blockSize;
  const height = Math.max(1, Math.ceil(alignedBytes / width));
  if (width * height > MAX_VISUAL_PIXELS) {
    throw new Error(`目标图像 ${width}×${height} 超过 ${MAX_VISUAL_PIXELS} 像素护栏，请调小范围或指定合理宽度`);
  }

  // 预计算每个 block 的 RGBA 颜色（对 binary/topPalette/hash 统一快速查色）
  const blockColors = new Uint8Array(idx.totalBlocks * 3);
  if (colorMode === "binary") {
    const bgVal = invert ? 0 : 255;
    const fgVal = invert ? 255 : 0;
    for (let bi = 0; bi < idx.totalBlocks; bi++) {
      const c = idx.rankIds[bi] === 0 ? bgVal : fgVal;
      const o = bi * 3;
      blockColors[o] = c;
      blockColors[o + 1] = c;
      blockColors[o + 2] = c;
    }
  } else if (colorMode === "topPalette") {
    for (let bi = 0; bi < idx.totalBlocks; bi++) {
      const r = idx.rankIds[bi];
      let rgb;
      if (r < TOP_PALETTE_COLORS.length) {
        const base = TOP_PALETTE_COLORS[r];
        rgb = invert ? [255 - base[0], 255 - base[1], 255 - base[2]] : base;
      } else {
        rgb = hashBlockColor(idx.data.subarray(bi * blockSize, (bi + 1) * blockSize), invert);
      }
      const o = bi * 3;
      blockColors[o] = rgb[0];
      blockColors[o + 1] = rgb[1];
      blockColors[o + 2] = rgb[2];
    }
  } else {
    for (let bi = 0; bi < idx.totalBlocks; bi++) {
      const rgb = hashBlockColor(idx.data.subarray(bi * blockSize, (bi + 1) * blockSize), invert);
      const o = bi * 3;
      blockColors[o] = rgb[0];
      blockColors[o + 1] = rgb[1];
      blockColors[o + 2] = rgb[2];
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  // 未满尾行用背景色填充（alpha = 255）
  const fillVal = invert ? 0 : 255;
  for (let p = 0; p < width * height; p++) {
    const o4 = p * 4;
    rgba[o4] = fillVal;
    rgba[o4 + 1] = fillVal;
    rgba[o4 + 2] = fillVal;
    rgba[o4 + 3] = 255;
  }

  for (let byteIdx = 0; byteIdx < alignedBytes; byteIdx++) {
    const bi = Math.floor(byteIdx / blockSize);
    const x = byteIdx % width;
    const rawY = Math.floor(byteIdx / width);
    const y = flipY ? (height - 1 - rawY) : rawY;
    const dst = (y * width + x) * 4;
    const src = bi * 3;
    rgba[dst] = blockColors[src];
    rgba[dst + 1] = blockColors[src + 1];
    rgba[dst + 2] = blockColors[src + 2];
    rgba[dst + 3] = 255;
  }

  const pngBytes = encodePNG(rgba, width, height);
  return { width, height, rgba, pngBytes, stats };
}

// ============================================================
// op 1: ecbVisualize
// ============================================================
register({
  id: "ecbVisualize",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:cryptography", "purpose:cryptanalysis", "data:bytes"],
  cat: "crypto",
  name: "ECB 块频可视化分析",
  desc: "针对 AES/SM4 (16B) 与 DES/3DES (8B) 等分组密码 ECB 模式密文：统计重复分组与背景块占比，结合自相关与非背景块边界差自动估算像素行宽，并渲染可读 PNG 图像。",
  acceptsBytes: true,
  params: [
    { key: "offset", label: "起始字节偏移（支持十进制或 0x）", type: "text", default: "0", placeholder: "如 0 或 0x109" },
    {
      key: "blockSize", label: "分组大小（字节）", type: "select", default: 16,
      options: [
        { value: 16, label: "16 字节 (AES / SM4)" },
        { value: 8, label: "8 字节 (DES / 3DES)" },
      ],
    },
    { key: "width", label: "像素宽度（0 = 自动估算）", type: "number", default: 0, min: 0, max: 32768 },
    { key: "flipY", label: "上下翻转（适配 BMP 倒置行序）", type: "bool", default: true },
    {
      key: "colorMode", label: "着色模式", type: "select", default: "binary",
      options: [
        { value: "binary", label: "二值（最高频背景=白，其余=黑）" },
        { value: "topPalette", label: "Top-16 高频块独立高对比色" },
        { value: "hash", label: "按块内容哈希着色" },
      ],
    },
    { key: "invert", label: "反色", type: "bool", default: false },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "可视化分析报告", format: "text", source: "text" },
      { key: "recommendedWidth", label: "推荐像素宽度", format: "text", source: "json", path: ["recommendedWidth"] },
      { key: "stats", label: "统计与候选宽 (JSON)", format: "json", source: "json", path: ["stats"] },
      { key: "image", label: "PNG 图像字节", format: "bytes", source: "bytes" },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  run(text, params = {}) {
    const raw = rawBytesOrNull(params, text);
    const inputBytes = raw != null ? raw : parseEcbInputBytes(text);
    const res = renderEcbImage(inputBytes, {
      offset: params.offset ?? "0",
      blockSize: params.blockSize ?? 16,
      width: params.width ?? 0,
      flipY: params.flipY !== false,
      colorMode: params.colorMode || "binary",
      invert: Boolean(params.invert),
    });
    const st = res.stats;
    const lines = [
      `=== ECB 块频可视化分析 (offset=0x${st.offset.toString(16)}, blockSize=${st.blockSize}B) ===`,
      `有效长度: ${st.dataLength}B | 总块数: ${st.totalBlocks} | 去重块数: ${st.uniqueBlocks} | 重复率: ${(st.repetitionRatio * 100).toFixed(2)}%`,
      `最高频背景块: ${st.bgBlockHex}（出现 ${st.bgCount} 次，占比 ${(st.bgRatio * 100).toFixed(2)}%）`,
      `渲染尺寸: ${res.width} × ${res.height} px | colorMode=${params.colorMode || "binary"} | flipY=${params.flipY !== false} | invert=${Boolean(params.invert)}`,
      "",
      "--- 候选像素行宽 Top-5 ---",
    ];
    st.candidates.forEach((c, i) => {
      lines.push(
        `#${i + 1} width=${c.pixelWidth}px (${c.blockWidth} blocks × ${st.blockSize}B, height≈${c.height}) | ` +
        `conf=${(c.confidence * 100).toFixed(1)}% | corr=${c.corr} | edge=${c.edgeRatio}${c.exactDivisor ? " | 整除" : ""}`,
      );
    });
    lines.push("", `已生成可视化 PNG：ecb_visual.png（${res.pngBytes.length} 字节）。`);
    return {
      status: "ok",
      text: lines.join("\n"),
      bytes: res.pngBytes,
      files: [{ name: "ecb_visual.png", mime: "image/png", bytes: res.pngBytes }],
      json: {
        recommendedWidth: st.candidates[0]?.pixelWidth || res.width,
        width: res.width,
        height: res.height,
        stats: st,
      },
    };
  },
});

// ============================================================
// op 2: codebookMap（已知明文码本映射还原）
// ============================================================
function parseCodePoint(tok) {
  const s = tok.trim();
  if (/^0[xX][0-9a-fA-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  throw new Error(`字符码点范围非法：${tok}`);
}

/**
 * 解析明文规范：
 *   - `ascii:0x20-0x7e` / `range:32-126`（支持逗号分隔多段范围或单码点）
 *   - 多行明文（每行对应一条记录）
 *   - 逐字符明文（单行字符序列）
 */
export function parsePlainSpec(spec, expectedCount = 0) {
  const raw = String(spec ?? "");
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("plainSpec 不能为空（默认 ascii:0x20-0x7e）");

  const rangeMatch = trimmed.match(/^(?:ascii|range|chr)\s*:\s*(.+)$/i);
  if (rangeMatch) {
    const out = [];
    for (const part of rangeMatch[1].split(",")) {
      const seg = part.trim();
      if (!seg) continue;
      const rm = seg.match(/^([^\s-]+)\s*-\s*([^\s-]+)$/);
      if (rm) {
        const start = parseCodePoint(rm[1]);
        const end = parseCodePoint(rm[2]);
        if (end < start || end > 0x10ffff || end - start > 65535) {
          throw new Error(`明文字符范围越界：${seg}`);
        }
        for (let cp = start; cp <= end; cp++) out.push(String.fromCodePoint(cp));
      } else {
        const cp = parseCodePoint(seg);
        if (cp < 0 || cp > 0x10ffff) throw new Error(`明文码点越界：${seg}`);
        out.push(String.fromCodePoint(cp));
      }
    }
    if (!out.length) throw new Error("plainSpec 范围未生成任何字符");
    return out;
  }

  if (/[\r\n]/.test(raw)) {
    const lines = raw.split(/\r?\n/);
    if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
    const chars = Array.from(raw);
    if (expectedCount > 0 && lines.length !== expectedCount && chars.length === expectedCount) {
      return chars;
    }
    return lines;
  }

  return Array.from(raw);
}

/**
 * 切分密文记录序列：支持 auto / line / whitespace / fixedLen。
 */
export function splitCipherRecords(text, recordSplit = "auto", fixedLen = 0, expectedCount = 0) {
  const raw = String(text ?? "");
  const mode = String(recordSplit || "auto");
  const fl = Math.floor(Number(fixedLen || 0));

  const chunkFixed = (src, len) => {
    const clean = src.replace(/\s+/g, "");
    if (!clean) return [];
    if (len <= 0) throw new Error("fixedLen 切分模式要求 fixedLen > 0");
    const recs = [];
    for (let i = 0; i < clean.length; i += len) recs.push(clean.slice(i, i + len));
    return recs;
  };

  if (mode === "fixedLen") {
    return { records: chunkFixed(raw, fl), modeUsed: "fixedLen", effectiveFixedLen: fl };
  }
  if (mode === "line") {
    const records = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
    return { records, modeUsed: "line", effectiveFixedLen: 0 };
  }
  if (mode === "whitespace") {
    const records = raw.trim() ? raw.trim().split(/\s+/) : [];
    return { records, modeUsed: "whitespace", effectiveFixedLen: 0 };
  }
  if (mode !== "auto") {
    throw new Error(`不支持的 recordSplit 模式：${mode}`);
  }

  if (fl > 0) {
    return { records: chunkFixed(raw, fl), modeUsed: "fixedLen", effectiveFixedLen: fl };
  }
  const nonEmptyLines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (nonEmptyLines.length >= 2) {
    return { records: nonEmptyLines, modeUsed: "line", effectiveFixedLen: 0 };
  }
  const wsTokens = raw.trim() ? raw.trim().split(/\s+/) : [];
  if (wsTokens.length >= 2) {
    return { records: wsTokens, modeUsed: "whitespace", effectiveFixedLen: 0 };
  }
  const compact = raw.replace(/\s+/g, "");
  if (compact && expectedCount > 1 && compact.length % expectedCount === 0) {
    const inferred = compact.length / expectedCount;
    return { records: chunkFixed(compact, inferred), modeUsed: "fixedLen", effectiveFixedLen: inferred };
  }
  return { records: compact ? [compact] : [], modeUsed: "line", effectiveFixedLen: 0 };
}

/**
 * 根据已知明文规范与自检密文记录构建 `cipherRecord -> plainToken` 反向码本字典。
 */
export function buildCodebook(plainSpec, selfcheckCipher, opts = {}) {
  const recordSplit = opts.recordSplit || "auto";
  const fixedLen = Math.floor(Number(opts.fixedLen || 0));

  // 先粗解析明文数量以便 auto 推断连续密文的定长块大小
  const prePlain = parsePlainSpec(plainSpec, 0);
  const splitRes = splitCipherRecords(selfcheckCipher, recordSplit, fixedLen, prePlain.length);
  const plainTokens = parsePlainSpec(plainSpec, splitRes.records.length);

  if (splitRes.records.length === 0) {
    throw new Error("selfcheckCipher 不能为空：请提供与已知明文一一对应的密文记录");
  }
  if (plainTokens.length !== splitRes.records.length) {
    throw new Error(
      `码本长度不匹配：已知明文共 ${plainTokens.length} 项，自检密文切分出 ${splitRes.records.length} 条记录` +
      `（mode=${splitRes.modeUsed}${splitRes.effectiveFixedLen ? `, fixedLen=${splitRes.effectiveFixedLen}` : ""}）`,
    );
  }

  const map = new Map();
  const collisions = [];
  for (let i = 0; i < splitRes.records.length; i++) {
    const rec = splitRes.records[i];
    const ch = plainTokens[i];
    if (map.has(rec) && map.get(rec) !== ch) {
      collisions.push({ index: i, record: rec, prev: map.get(rec), next: ch });
    } else {
      map.set(rec, ch);
    }
  }

  return {
    map,
    entryCount: map.size,
    plainCount: plainTokens.length,
    recordCount: splitRes.records.length,
    modeUsed: splitRes.modeUsed,
    effectiveFixedLen: splitRes.effectiveFixedLen,
    collisions,
  };
}

/**
 * 使用已知明文自检密文建反向码本，并批量替换目标密文记录还原明文。
 */
export function applyCodebook(targetCipher, plainSpec, selfcheckCipher, opts = {}) {
  const cb = buildCodebook(plainSpec, selfcheckCipher, opts);
  const splitMode = opts.recordSplit === "auto" || !opts.recordSplit ? cb.modeUsed : opts.recordSplit;
  const effectiveLen = cb.effectiveFixedLen || Math.floor(Number(opts.fixedLen || 0));
  const targetSplit = splitCipherRecords(targetCipher, splitMode, effectiveLen, 0);
  if (targetSplit.records.length === 0) {
    throw new Error("目标密文为空：请在主输入框粘贴待还原的密文记录");
  }

  const missPlaceholder = opts.missPlaceholder ?? "?";
  const outParts = new Array(targetSplit.records.length);
  const misses = [];
  let hits = 0;
  for (let i = 0; i < targetSplit.records.length; i++) {
    const rec = targetSplit.records[i];
    if (cb.map.has(rec)) {
      outParts[i] = cb.map.get(rec);
      hits++;
    } else {
      outParts[i] = missPlaceholder;
      misses.push({ index: i, record: rec });
    }
  }

  const total = targetSplit.records.length;
  const coverage = total > 0 ? hits / total : 1;
  return {
    plaintext: outParts.join(""),
    hits,
    missCount: misses.length,
    total,
    coverage,
    misses,
    codebookSize: cb.entryCount,
    collisions: cb.collisions,
    modeUsed: targetSplit.modeUsed,
    effectiveFixedLen: effectiveLen,
  };
}

function codebookSlotText(slot, key) {
  if (slot == null) return "";
  if (typeof slot === "string") return slot;
  if (slot.kind === "text") return String(slot.value ?? "");
  if (slot.kind === "bytes") {
    const decoded = decodeUtf8Lossless(inputBytes(slot.value));
    if (!decoded.ok) throw inputError("INPUT_FIELD_ENCODING", `Field ${key} is not valid UTF-8`);
    return decoded.text;
  }
  throw inputError("INPUT_FIELD_ADAPTER", `Field ${key} must contain text or UTF-8 bytes`);
}

register({
  id: "codebookMap",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "recover" },
  tags: ["domain:cryptography", "purpose:cryptanalysis", "data:text"],
  cat: "crypto",
  name: "已知明文码本映射还原",
  desc: "针对确定性逐字节/逐符号加密：利用已知明文（如 ascii:0x20-0x7e）与其对应密文记录建立 cipher→plain 反向码本字典，批量替换还原目标密文并报告覆盖率与未命中项。",
  fieldsMode: "slots",
  fields: [
    namedOperand("ciphertext", "目标密文记录（待还原）", { placeholder: "粘贴待还原的密文记录（按行/空格/定长）", rows: 4 }),
    namedOperand("pairs", "已知明文对应的密文记录（码本样本）", { mirrorParam: "selfcheckCipher", placeholder: "粘贴与已知明文规范（plainSpec）一一对应的密文记录", rows: 4 }),
  ],
  inputToFields: (text, params = {}) => ({
    ciphertext: String(text ?? ""),
    pairs: params && params.selfcheckCipher != null ? String(params.selfcheckCipher) : "",
  }),
  params: [
    { key: "plainSpec", label: "已知明文规范", type: "text", default: "ascii:0x20-0x7e", placeholder: "如 ascii:0x20-0x7e、逐行明文或逐字符明文" },
    { key: "selfcheckCipher", uiHidden: true, label: "已知明文对应的密文记录", type: "textarea", rows: 4, default: "", placeholder: "粘贴与已知明文一一对应的密文记录（按行/空格/定长）" },
    {
      key: "recordSplit", label: "记录切分方式", type: "select", default: "auto",
      options: [
        { value: "auto", label: "自动推断" },
        { value: "line", label: "按行切分" },
        { value: "whitespace", label: "按空白切分" },
        { value: "fixedLen", label: "按固定长度切分" },
      ],
    },
    { key: "fixedLen", label: "固定记录长度（fixedLen 用）", type: "number", default: 0, min: 0 },
  ],
  run(text, params = {}) {
    let targetCipher = text;
    let selfcheckCipher = params.selfcheckCipher ?? "";
    if (params && Object.prototype.hasOwnProperty.call(params, "fields") && params.fields != null) {
      const f = params.fields;
      if (typeof f !== "object" || Array.isArray(f)) throw inputError("INPUT_FIELD_ADAPTER", "Named fields must be a plain object");
      for (const k of Object.keys(f)) {
        if (k !== "ciphertext" && k !== "pairs") throw inputError("INPUT_FIELD_UNKNOWN", `Unknown structured field: ${k}`);
      }
      if (text != null && String(text) !== "") {
        throw inputError("INPUT_CONFLICT", "Named fields cannot be combined with a primary input");
      }
      if (!Object.prototype.hasOwnProperty.call(f, "ciphertext")) throw inputError("INPUT_FIELD_MISSING", "Missing own field ciphertext");
      if (!Object.prototype.hasOwnProperty.call(f, "pairs")) throw inputError("INPUT_FIELD_MISSING", "Missing own field pairs");
      targetCipher = codebookSlotText(f.ciphertext, "ciphertext");
      selfcheckCipher = codebookSlotText(f.pairs, "pairs");
      if (params.selfcheckCipher != null && String(params.selfcheckCipher) !== "" && String(params.selfcheckCipher) !== selfcheckCipher) {
        throw inputError("INPUT_CONFLICT", "Field pairs conflicts with parameter selfcheckCipher");
      }
    }
    const res = applyCodebook(
      targetCipher,
      params.plainSpec ?? "ascii:0x20-0x7e",
      selfcheckCipher,
      {
        recordSplit: params.recordSplit || "auto",
        fixedLen: params.fixedLen ?? 0,
      },
    );
    const lines = [
      `=== 已知明文码本映射还原 (split=${res.modeUsed}${res.effectiveFixedLen ? `:${res.effectiveFixedLen}` : ""}) ===`,
      `码本条目: ${res.codebookSize} | 目标记录: ${res.total} | 命中: ${res.hits} | 未命中: ${res.missCount} | 覆盖率: ${(res.coverage * 100).toFixed(2)}%`,
    ];
    if (res.collisions.length > 0) {
      lines.push(`⚠ 码本冲突 ${res.collisions.length} 处（不同明文映射到相同密文记录，映射非单射）。`);
    }
    lines.push("", "--- 还原明文 ---", res.plaintext);
    if (res.misses.length > 0) {
      lines.push("", `--- 未命中记录（前 ${Math.min(20, res.misses.length)} 条） ---`);
      for (const m of res.misses.slice(0, 20)) {
        lines.push(`  [#${m.index}] ${m.record}`);
      }
    }
    return lines.join("\n");
  },
});
