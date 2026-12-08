/*
 * sstv.js — SSTV（慢扫描电视）多制式编/解 + 自动 VIS 识别（cat:'audio'，acceptsBytes）。
 *
 * 标准来源：
 * - J.L. Barber (N7CXI), "Proposal for SSTV Mode Specifications" (Dayton SSTV Forum, May 2000)
 * - pySSTV (MIT) 发射侧频率/时序与 BT.601 全范围 YCbCr 色彩口径
 *
 * 支持制式（共 12 种标准制式，编码与解码双向往返）：
 * - Martin M1  (VIS 0x2c, 320×256, G-B-R)
 * - Martin M2  (VIS 0x28, 320×256, G-B-R)
 * - Scottie 1  (VIS 0x3c, 320×256, 起始同步 + 行中同步 G-B-R)
 * - Scottie 2  (VIS 0x38, 320×256, 起始同步 + 行中同步 G-B-R)
 * - Scottie DX (VIS 0x4c, 320×256, 起始同步 + 行中同步 G-B-R)
 * - Robot 8    (VIS 0x02, 160×120, 黑白亮度 Y)
 * - Robot36    (VIS 0x08, 320×240, YCbCr 4:2:0)
 * - Robot 72   (VIS 0x0c, 320×240, YCbCr 4:2:2)
 * - PD 50      (VIS 0x5d, 320×256, 双行 Y0-Cr-Cb-Y1)
 * - PD 90      (VIS 0x63, 320×256, 双行 Y0-Cr-Cb-Y1)
 * - PD 120     (VIS 0x5f, 640×496, 双行 Y0-Cr-Cb-Y1)
 * - PD 180     (VIS 0x60, 640×496, 双行 Y0-Cr-Cb-Y1)
 *
 * decode 默认 mode="auto"：自动从音频头部的 VIS 码识别制式并选档解码；也支持手工指定制式。
 * 复用 sstvCodec.js 的底层 DSP/WAV 原语（正交下变频、低通抽取、FM 鉴频、VIS 解析、行同步）。
 */
import { register } from "./registry.js";
import {
  decodeSSTV,
  encodeSSTV,
  FREQ_BLACK,
  FREQ_WHITE,
  FREQ_SYNC,
  FREQ_VIS_START,
  byteToFreq,
  rgbToYcbcr,
  ycbcrToRgb,
  visTuples,
  readWavMono,
  writeWav,
  instFreqStream,
  boxcarSmooth,
  decodeVis,
  findLineSync,
  demodScanLine,
} from "./sstvCodec.js";
import { encodePNG } from "./mcMap.js";
import { isWavBytes, ensureWavBytes } from "./audioDecodeHelper.js";

// ============================================================
// 标准 SSTV 制式表（Dayton Paper / pySSTV 逐项对齐）
// ============================================================

const SSTV_MODES = Object.freeze({
  "Martin M1": Object.freeze({
    vis: 0x2c, width: 320, height: 256, family: "martin",
    sync: 4.862, gap: 0.572, scan: 146.432,
    lineMs: 4.862 + 3 * 146.432 + 4 * 0.572,
  }),
  "Martin M2": Object.freeze({
    vis: 0x28, width: 320, height: 256, family: "martin",
    sync: 4.862, gap: 0.572, scan: 73.216,
    lineMs: 4.862 + 3 * 73.216 + 4 * 0.572,
  }),
  "Scottie 1": Object.freeze({
    vis: 0x3c, width: 320, height: 256, family: "scottie",
    sync: 9.0, gap: 1.5, scan: 138.240,
    lineMs: 9.0 + 3 * 1.5 + 3 * 138.240,
  }),
  "Scottie 2": Object.freeze({
    vis: 0x38, width: 320, height: 256, family: "scottie",
    sync: 9.0, gap: 1.5, scan: 88.064,
    lineMs: 9.0 + 3 * 1.5 + 3 * 88.064,
  }),
  "Scottie DX": Object.freeze({
    vis: 0x4c, width: 320, height: 256, family: "scottie",
    sync: 9.0, gap: 1.5, scan: 345.600,
    lineMs: 9.0 + 3 * 1.5 + 3 * 345.600,
  }),
  "Robot 8": Object.freeze({
    vis: 0x02, width: 160, height: 120, family: "bw",
    sync: 7.5, scan: 60.0,
    lineMs: 7.5 + 60.0,
  }),
  "Robot36": Object.freeze({
    vis: 0x08, width: 320, height: 240, family: "robot36",
    sync: 9.0, syncPorch: 3.0, yScan: 88.0, interChGap: 4.5, porch: 1.5, cScan: 44.0,
    lineMs: 9.0 + 3.0 + 88.0 + 4.5 + 1.5 + 44.0,
  }),
  "Robot 72": Object.freeze({
    vis: 0x0c, width: 320, height: 240, family: "robot72",
    sync: 9.0, syncPorch: 3.0, yScan: 138.0, interChGap: 4.5, porch: 1.5, cScan: 69.0,
    lineMs: 9.0 + 3.0 + 138.0 + 4.5 + 1.5 + 69.0 + 4.5 + 1.5 + 69.0,
  }),
  "PD 50": Object.freeze({
    vis: 0x5d, width: 320, height: 256, family: "pd",
    sync: 20.0, porch: 2.08, scan: 91.520,
    pairMs: 20.0 + 2.08 + 4 * 91.520,
  }),
  "PD 90": Object.freeze({
    vis: 0x63, width: 320, height: 256, family: "pd",
    sync: 20.0, porch: 2.08, scan: 170.240,
    pairMs: 20.0 + 2.08 + 4 * 170.240,
  }),
  "PD 120": Object.freeze({
    vis: 0x5f, width: 640, height: 496, family: "pd",
    sync: 20.0, porch: 2.08, scan: 121.600,
    pairMs: 20.0 + 2.08 + 4 * 121.600,
  }),
  "PD 180": Object.freeze({
    vis: 0x60, width: 640, height: 496, family: "pd",
    sync: 20.0, porch: 2.08, scan: 183.040,
    pairMs: 20.0 + 2.08 + 4 * 183.040,
  }),
});

const SSTV_VIS_TO_MODE = Object.freeze(
  Object.fromEntries(Object.entries(SSTV_MODES).map(([name, m]) => [m.vis, name])),
);

const MODE_ALIAS_MAP = {
  auto: "auto",
  "martin m1": "Martin M1", martin1: "Martin M1", martinm1: "Martin M1",
  "martin m2": "Martin M2", martin2: "Martin M2", martinm2: "Martin M2",
  "scottie 1": "Scottie 1", "scottie s1": "Scottie 1", scottie1: "Scottie 1", scotties1: "Scottie 1",
  "scottie 2": "Scottie 2", "scottie s2": "Scottie 2", scottie2: "Scottie 2", scotties2: "Scottie 2",
  "scottie dx": "Scottie DX", scottiedx: "Scottie DX",
  "robot 8": "Robot 8", robot8: "Robot 8", "robot 8 bw": "Robot 8", robot8bw: "Robot 8",
  robot36: "Robot36", "robot 36": "Robot36",
  "robot 72": "Robot 72", robot72: "Robot 72",
  "pd 50": "PD 50", pd50: "PD 50",
  "pd 90": "PD 90", pd90: "PD 90",
  "pd 120": "PD 120", pd120: "PD 120",
  "pd 180": "PD 180", pd180: "PD 180",
};

function resolveSstvMode(name) {
  const s = String(name ?? "").trim();
  if (!s) return "auto";
  if (SSTV_MODES[s]) return s;
  const key = s.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  return MODE_ALIAS_MAP[key] || MODE_ALIAS_MAP[key.replace(/\s+/g, "")] || null;
}

// ============================================================
// 通用辅助
// ============================================================

function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  const s = String(input ?? "");
  const b64 = s.replace(/^data:[^,]*,/, "").trim();
  const isHex = /^[0-9a-fA-F\s]+$/.test(s) && s.replace(/\s/g, "").length % 2 === 0;
  try {
    if (/^[A-Za-z0-9+/=\s]+$/.test(b64) && b64.replace(/\s/g, "").length >= 24 && !isHex) {
      const bin = atob(b64.replace(/\s/g, ""));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
  } catch { /* 落回 hex/原文 */ }
  if (isHex) {
    const h = s.replace(/\s/g, "");
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  return new TextEncoder().encode(s);
}

function pngFromRgb(data, width, height) {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3) {
    rgba[j++] = data[i]; rgba[j++] = data[i + 1]; rgba[j++] = data[i + 2]; rgba[j++] = 255;
  }
  return encodePNG(rgba, width, height);
}

// ============================================================
// 多制式编码器（连续相位 FSK 合成，对齐 Dayton Paper / pySSTV）
// ============================================================

function buildModeImageTuples(modeName, img) {
  const m = SSTV_MODES[modeName];
  const segs = [];
  const data = img.data;
  const w = m.width, h = m.height;
  const isGray1 = m.family === "bw" && data.length === w * h;
  const px3 = (x, y) => {
    const i = (y * w + x) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  };

  if (m.family === "martin") {
    const d = m.scan / w;
    for (let y = 0; y < h; y++) {
      segs.push([FREQ_SYNC, m.sync]);
      segs.push([FREQ_BLACK, m.gap]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(px3(x, y)[1]), d]); // G
      segs.push([FREQ_BLACK, m.gap]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(px3(x, y)[2]), d]); // B
      segs.push([FREQ_BLACK, m.gap]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(px3(x, y)[0]), d]); // R
      segs.push([FREQ_BLACK, m.gap]);
    }
  } else if (m.family === "scottie") {
    const d = m.scan / w;
    segs.push([FREQ_SYNC, m.sync]); // 仅第 0 行前的起始同步脉冲（9.0 ms @ 1200 Hz）
    for (let y = 0; y < h; y++) {
      segs.push([FREQ_BLACK, m.gap]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(px3(x, y)[1]), d]); // G
      segs.push([FREQ_BLACK, m.gap]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(px3(x, y)[2]), d]); // B
      segs.push([FREQ_SYNC, m.sync]); // 行中同步脉冲位于 B 后、R 前
      segs.push([FREQ_BLACK, m.gap]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(px3(x, y)[0]), d]); // R
    }
  } else if (m.family === "bw") {
    const d = m.scan / w;
    for (let y = 0; y < h; y++) {
      segs.push([FREQ_SYNC, m.sync]);
      for (let x = 0; x < w; x++) {
        const lum = isGray1 ? data[y * w + x] : rgbToYcbcr(...px3(x, y))[0];
        segs.push([byteToFreq(lum), d]);
      }
    }
  } else if (m.family === "robot72") {
    const yd = m.yScan / w;
    const cd = m.cScan / w;
    for (let y = 0; y < h; y++) {
      const yArr = new Uint8Array(w);
      const cbArr = new Uint8Array(w);
      const crArr = new Uint8Array(w);
      for (let x = 0; x < w; x++) {
        const [yy, cb, cr] = rgbToYcbcr(...px3(x, y));
        yArr[x] = yy; cbArr[x] = cb; crArr[x] = cr;
      }
      segs.push([FREQ_SYNC, m.sync]);
      segs.push([FREQ_BLACK, m.syncPorch]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(yArr[x]), yd]);
      segs.push([FREQ_BLACK, m.interChGap]);
      segs.push([FREQ_VIS_START, m.porch]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(crArr[x]), cd]); // R-Y (Cr)
      segs.push([FREQ_WHITE, m.interChGap]);
      segs.push([FREQ_BLACK, m.porch]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(cbArr[x]), cd]); // B-Y (Cb)
    }
  } else if (m.family === "pd") {
    const d = m.scan / w;
    for (let y = 0; y < h; y += 2) {
      const y0 = new Uint8Array(w);
      const y1 = new Uint8Array(w);
      const crAvg = new Uint8Array(w);
      const cbAvg = new Uint8Array(w);
      for (let x = 0; x < w; x++) {
        const [aY, aCb, aCr] = rgbToYcbcr(...px3(x, y));
        const [bY, bCb, bCr] = rgbToYcbcr(...px3(x, Math.min(h - 1, y + 1)));
        y0[x] = aY;
        y1[x] = bY;
        crAvg[x] = (aCr + bCr + 1) >> 1;
        cbAvg[x] = (aCb + bCb + 1) >> 1;
      }
      segs.push([FREQ_SYNC, m.sync]);
      segs.push([FREQ_BLACK, m.porch]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(y0[x]), d]);
      for (let x = 0; x < w; x++) segs.push([byteToFreq(crAvg[x]), d]); // R-Y
      for (let x = 0; x < w; x++) segs.push([byteToFreq(cbAvg[x]), d]); // B-Y
      for (let x = 0; x < w; x++) segs.push([byteToFreq(y1[x]), d]);
    }
  } else {
    throw new Error(`未支持的制式家族: ${m.family}`);
  }
  return segs;
}

/**
 * 扩展多制式 SSTV 编码（支持全部 12 种标准制式）。
 * Martin M1 / Robot36 保持与 sstvCodec.encodeSSTV 完全兼容。
 */
function encodeSSTVExt(modeName, img, rate = 44100, bits = 16) {
  const key = resolveSstvMode(modeName);
  if (!key || key === "auto") {
    throw new Error(`未实现的 SSTV 模式: ${modeName}（可选：${Object.keys(SSTV_MODES).join(" / ")}）`);
  }
  if (key === "Martin M1" || key === "Robot36") {
    return encodeSSTV(key, img, rate, bits);
  }
  const m = SSTV_MODES[key];
  if (!img || !img.width || !img.height || !img.data) throw new Error("encode 需要图像 {width,height,data}");
  if (img.width !== m.width || img.height !== m.height) {
    throw new Error(`图像尺寸须为 ${m.width}×${m.height}（${key}），收到 ${img.width}×${img.height}`);
  }
  const minLen = m.family === "bw" ? m.width * m.height : m.width * m.height * 3;
  if (img.data.length < minLen) {
    throw new Error(`图像 data 长度不足（需 ${m.width * m.height * 3} 字节 RGB${m.family === "bw" ? ` 或 ${m.width * m.height} 字节灰度` : ""}）`);
  }
  if (![8, 16].includes(bits)) throw new Error("encode 位深仅支持 8/16 bit（收到 " + bits + "）");
  if (!(rate >= 6000 && rate <= 384000)) throw new Error("采样率 " + rate + " Hz 非法（6000-384000）");

  // 尾部附 25ms 1500Hz 余量，避免接收端 FIR 群延迟截断末行末尾像素
  const segs = [...visTuples(m.vis), ...buildModeImageTuples(key, img), [FREQ_BLACK, 25]];
  const spms = rate / 1000;
  let totalF = 0;
  for (let i = 0; i < segs.length; i++) totalF += segs[i][1] * spms;
  const out = new Float32Array(Math.ceil(totalF) + 4);
  const twoPi = 2 * Math.PI;
  let pos = 0, acc = 0, phase = 0;
  for (let sIdx = 0; sIdx < segs.length; sIdx++) {
    const freq = segs[sIdx][0], msec = segs[sIdx][1];
    acc += msec * spms;
    const tx = Math.floor(acc);
    acc -= tx;
    const w = (twoPi * freq) / rate;
    for (let i = 0; i < tx; i++) out[pos + i] = Math.sin(i * w + phase);
    phase = (phase + tx * w) % twoPi;
    pos += tx;
  }
  const samples = out.subarray(0, pos);
  const wav = writeWav(samples, rate, bits);
  return { mode: key, vis: m.vis, rate, bits, durationMs: pos / spms, wav, samples };
}

// ============================================================
// 多制式解码器（默认 auto 自动识别 VIS，也支持显式指定制式）
// ============================================================

/** 在无 VIS 头或指定制式兜底时，扫描前段音频寻找首个同步脉冲起点。 */
function findFallbackFirstSync(f, fs2, syncMs) {
  const spms = fs2 / 1000;
  const maxIdx = Math.min(f.length, Math.round(1500 * spms));
  const hit = findLineSync(f, fs2, 0, maxIdx, 0, syncMs);
  return hit ? hit.start : 0;
}

/**
 * 扩展多制式 SSTV 解码。
 * @param {Uint8Array} wavBytes 整数 PCM WAV 字节
 * @param {object} opts { mode="auto" }
 */
function decodeSSTVExt(wavBytes, opts = {}) {
  const reqRaw = String(opts.mode || "auto").trim();
  const reqMode = resolveSstvMode(reqRaw);
  if (!reqMode) {
    return { ok: false, error: `未知的 SSTV 制式: ${reqRaw}（可选 auto 或 ${Object.keys(SSTV_MODES).join(" / ")}）` };
  }

  let wav;
  try { wav = readWavMono(wavBytes); }
  catch (e) { return { ok: false, error: e && e.message ? e.message : String(e) }; }
  const { rate, samples } = wav;
  const N = samples.length;
  if (N < rate * 0.5) return { ok: false, error: "音频过短（<0.5s），不含完整 SSTV 头" };

  const { f, fs2 } = instFreqStream(samples, rate);
  const spms = fs2 / 1000;
  const fhdr = boxcarSmooth(f, fs2, 3);
  const hdr = decodeVis(fhdr, fs2);

  let modeName = null;
  let detectedVis = hdr ? hdr.vis : null;
  if (reqMode === "auto") {
    if (!hdr) return { ok: false, error: "未检测到 SSTV 头（未找到 1900Hz 领头段→断开→领头→起始位序列）" };
    modeName = SSTV_VIS_TO_MODE[hdr.vis];
    if (!modeName) {
      return {
        ok: false,
        error: `未实现的 SSTV 制式（VIS=0x${hdr.vis.toString(16).padStart(2, "0")}），当前支持：${Object.entries(SSTV_MODES).map(([k, v]) => `${k}(0x${v.vis.toString(16).padStart(2, "0")})`).join(" / ")}`,
      };
    }
  } else {
    modeName = reqMode;
  }

  // 原有 Martin M1 / Robot36 且与 VIS 匹配（或 auto）时直通 sstvCodec.decodeSSTV，保持逐像素 100% 兼容
  if ((modeName === "Martin M1" || modeName === "Robot36") && hdr && SSTV_VIS_TO_MODE[hdr.vis] === modeName) {
    return decodeSSTV(wavBytes);
  }

  const m = SSTV_MODES[modeName];
  const data = new Uint8Array(m.width * m.height * 3);
  const imageStart = hdr ? hdr.imageStart : findFallbackFirstSync(f, fs2, m.sync);
  let rho = 1, syncFound = 0, syncMiss = 0;

  if (m.family === "martin") {
    let lineStart = imageStart;
    const lineSamples = m.lineMs * spms;
    const frac = (m.scan / m.width) < 0.3 ? 0.15 : 0.2;
    for (let y = 0; y < m.height; y++) {
      const expect = y === 0 ? lineStart : lineStart + lineSamples * rho;
      const sync = findLineSync(f, fs2, expect - 15 * spms, expect + (m.sync + 15) * spms, expect, m.sync * rho);
      if (sync) {
        if (y > 0) rho = rho * 0.85 + ((sync.start - lineStart) / lineSamples) * 0.15;
        lineStart = sync.start;
        syncFound++;
      } else {
        syncMiss++;
        lineStart = expect;
        if (syncMiss > 16 && syncMiss > y / 2) {
          return { ok: false, error: `行同步丢失过多（${syncMiss}/${y + 1} 行），信号不可解` };
        }
      }
      let cur = lineStart + (m.sync + m.gap) * rho * spms;
      const d = (m.scan / m.width) * rho * spms;
      const gs = demodScanLine(f, cur, d, m.width, frac, rho);
      cur += (m.scan + m.gap) * rho * spms;
      const bs = demodScanLine(f, cur, d, m.width, frac, rho);
      cur += (m.scan + m.gap) * rho * spms;
      const rs = demodScanLine(f, cur, d, m.width, frac, rho);
      for (let x = 0; x < m.width; x++) {
        const i = (y * m.width + x) * 3;
        data[i] = rs[x]; data[i + 1] = gs[x]; data[i + 2] = bs[x];
      }
    }
  } else if (m.family === "scottie") {
    // 锁定第 0 行前的起始 9.0ms 同步脉冲，再用每行中段（B 后 R 前）同步脉冲精锁 G/B/R
    const startSync = findLineSync(f, fs2, imageStart - 15 * spms, imageStart + (m.sync + 15) * spms, imageStart, m.sync);
    const anchor0 = startSync ? startSync.start : imageStart;
    const lineSamples = m.lineMs * spms;
    const firstMidOffset = (m.sync + 2 * m.gap + 2 * m.scan) * spms;
    const frac = (m.scan / m.width) < 0.3 ? 0.15 : 0.2;
    let prevMidSync = anchor0;
    for (let y = 0; y < m.height; y++) {
      const expect = y === 0 ? (anchor0 + firstMidOffset * rho) : (prevMidSync + lineSamples * rho);
      const sync = findLineSync(f, fs2, expect - 15 * spms, expect + (m.sync + 15) * spms, expect, m.sync * rho);
      if (sync) {
        if (y > 0) rho = rho * 0.85 + ((sync.start - prevMidSync) / lineSamples) * 0.15;
        prevMidSync = sync.start;
        syncFound++;
      } else {
        syncMiss++;
        prevMidSync = expect;
        if (syncMiss > 16 && syncMiss > y / 2) {
          return { ok: false, error: `Scottie 行同步丢失过多（${syncMiss}/${y + 1} 行），信号不可解` };
        }
      }
      const sp = prevMidSync;
      const d = (m.scan / m.width) * rho * spms;
      const gStart = sp - (2 * m.scan + m.gap) * rho * spms;
      const bStart = sp - m.scan * rho * spms;
      const rStart = sp + (m.sync + m.gap) * rho * spms;
      const gs = demodScanLine(f, gStart, d, m.width, frac, rho);
      const bs = demodScanLine(f, bStart, d, m.width, frac, rho);
      const rs = demodScanLine(f, rStart, d, m.width, frac, rho);
      for (let x = 0; x < m.width; x++) {
        const i = (y * m.width + x) * 3;
        data[i] = rs[x]; data[i + 1] = gs[x]; data[i + 2] = bs[x];
      }
    }
  } else if (m.family === "bw") {
    let lineStart = imageStart;
    const lineSamples = m.lineMs * spms;
    for (let y = 0; y < m.height; y++) {
      const expect = y === 0 ? lineStart : lineStart + lineSamples * rho;
      const sync = findLineSync(f, fs2, expect - 15 * spms, expect + (m.sync + 15) * spms, expect, m.sync * rho);
      if (sync) {
        if (y > 0) rho = rho * 0.85 + ((sync.start - lineStart) / lineSamples) * 0.15;
        lineStart = sync.start;
        syncFound++;
      } else {
        syncMiss++;
        lineStart = expect;
        if (syncMiss > 16 && syncMiss > y / 2) {
          return { ok: false, error: `行同步丢失过多（${syncMiss}/${y + 1} 行），信号不可解` };
        }
      }
      const yStart = lineStart + m.sync * rho * spms;
      const d = (m.scan / m.width) * rho * spms;
      const ys = demodScanLine(f, yStart, d, m.width, 0.2, rho);
      for (let x = 0; x < m.width; x++) {
        const i = (y * m.width + x) * 3;
        data[i] = ys[x]; data[i + 1] = ys[x]; data[i + 2] = ys[x];
      }
    }
  } else if (m.family === "robot36") {
    let lineStart = imageStart;
    const lineSamples = m.lineMs * spms;
    const rows = [];
    for (let y = 0; y < m.height; y++) {
      const expect = y === 0 ? lineStart : lineStart + lineSamples * rho;
      const sync = findLineSync(f, fs2, expect - 15 * spms, expect + (m.sync + 15) * spms, expect, m.sync * rho);
      if (sync) {
        if (y > 0) rho = rho * 0.85 + ((sync.start - lineStart) / lineSamples) * 0.15;
        lineStart = sync.start;
        syncFound++;
      } else {
        syncMiss++;
        lineStart = expect;
        if (syncMiss > 16 && syncMiss > y / 2) {
          return { ok: false, error: `行同步丢失过多（${syncMiss}/${y + 1} 行），信号不可解` };
        }
      }
      const yStart = lineStart + (m.sync + m.syncPorch) * rho * spms;
      const cStart = yStart + (m.yScan + m.interChGap + m.porch) * rho * spms;
      const ys = demodScanLine(f, yStart, (m.yScan / m.width) * rho * spms, m.width, 0.15, rho);
      const cs = demodScanLine(f, cStart, (m.cScan / m.width) * rho * spms, m.width, 0.15, rho);
      const channel = 2 - (y % 2);
      rows[y] = { ys, cs, channel };
      if (channel === 1) {
        const crPrev = y > 0 ? rows[y - 1].cs : cs;
        for (let x = 0; x < m.width; x++) {
          const [r, g, b] = ycbcrToRgb(ys[x], cs[x], crPrev[x]);
          const i = (y * m.width + x) * 3;
          data[i] = r; data[i + 1] = g; data[i + 2] = b;
        }
        if (y > 0 && rows[y - 1].channel === 2) {
          const ev = rows[y - 1];
          for (let x = 0; x < m.width; x++) {
            const [r, g, b] = ycbcrToRgb(ev.ys[x], cs[x], ev.cs[x]);
            const i = ((y - 1) * m.width + x) * 3;
            data[i] = r; data[i + 1] = g; data[i + 2] = b;
          }
        }
      } else {
        for (let x = 0; x < m.width; x++) {
          const [r, g, b] = ycbcrToRgb(ys[x], cs[x], cs[x]);
          const i = (y * m.width + x) * 3;
          data[i] = r; data[i + 1] = g; data[i + 2] = b;
        }
      }
    }
  } else if (m.family === "robot72") {
    let lineStart = imageStart;
    const lineSamples = m.lineMs * spms;
    for (let y = 0; y < m.height; y++) {
      const expect = y === 0 ? lineStart : lineStart + lineSamples * rho;
      const sync = findLineSync(f, fs2, expect - 15 * spms, expect + (m.sync + 15) * spms, expect, m.sync * rho);
      if (sync) {
        if (y > 0) rho = rho * 0.85 + ((sync.start - lineStart) / lineSamples) * 0.15;
        lineStart = sync.start;
        syncFound++;
      } else {
        syncMiss++;
        lineStart = expect;
        if (syncMiss > 16 && syncMiss > y / 2) {
          return { ok: false, error: `Robot 72 行同步丢失过多（${syncMiss}/${y + 1} 行），信号不可解` };
        }
      }
      const yStart = lineStart + (m.sync + m.syncPorch) * rho * spms;
      const crStart = yStart + (m.yScan + m.interChGap + m.porch) * rho * spms;
      const cbStart = crStart + (m.cScan + m.interChGap + m.porch) * rho * spms;
      const ys = demodScanLine(f, yStart, (m.yScan / m.width) * rho * spms, m.width, 0.2, rho);
      const crs = demodScanLine(f, crStart, (m.cScan / m.width) * rho * spms, m.width, 0.15, rho);
      const cbs = demodScanLine(f, cbStart, (m.cScan / m.width) * rho * spms, m.width, 0.15, rho);
      for (let x = 0; x < m.width; x++) {
        const [r, g, b] = ycbcrToRgb(ys[x], cbs[x], crs[x]);
        const i = (y * m.width + x) * 3;
        data[i] = r; data[i + 1] = g; data[i + 2] = b;
      }
    }
  } else if (m.family === "pd") {
    let pairStart = imageStart;
    const pairCount = m.height >> 1;
    const pairSamples = m.pairMs * spms;
    const frac = (m.scan / m.width) < 0.25 ? 0.15 : 0.2;
    for (let pIdx = 0; pIdx < pairCount; pIdx++) {
      const expect = pIdx === 0 ? pairStart : pairStart + pairSamples * rho;
      // 重要：PD 同步脉宽 20ms，搜索上界必须覆盖 sync 全长 + 容差
      const sync = findLineSync(f, fs2, expect - 15 * spms, expect + (m.sync + 15) * spms, expect, m.sync * rho);
      if (sync) {
        if (pIdx > 0) rho = rho * 0.85 + ((sync.start - pairStart) / pairSamples) * 0.15;
        pairStart = sync.start;
        syncFound++;
      } else {
        syncMiss++;
        pairStart = expect;
        if (syncMiss > 16 && syncMiss > pIdx / 2) {
          return { ok: false, error: `PD 行对同步丢失过多（${syncMiss}/${pIdx + 1} 对），信号不可解` };
        }
      }
      const d = (m.scan / m.width) * rho * spms;
      const t0 = pairStart + (m.sync + m.porch) * rho * spms;
      const y0s = demodScanLine(f, t0, d, m.width, frac, rho);
      const crs = demodScanLine(f, t0 + m.scan * rho * spms, d, m.width, frac, rho);
      const cbs = demodScanLine(f, t0 + 2 * m.scan * rho * spms, d, m.width, frac, rho);
      const y1s = demodScanLine(f, t0 + 3 * m.scan * rho * spms, d, m.width, frac, rho);
      const row0 = pIdx * 2;
      const row1 = row0 + 1;
      for (let x = 0; x < m.width; x++) {
        const [r0, g0, b0] = ycbcrToRgb(y0s[x], cbs[x], crs[x]);
        const i0 = (row0 * m.width + x) * 3;
        data[i0] = r0; data[i0 + 1] = g0; data[i0 + 2] = b0;
        const [r1, g1, b1] = ycbcrToRgb(y1s[x], cbs[x], crs[x]);
        const i1 = (row1 * m.width + x) * 3;
        data[i1] = r1; data[i1 + 1] = g1; data[i1 + 2] = b1;
      }
    }
  }

  return {
    ok: true,
    vis: detectedVis != null ? detectedVis : m.vis,
    mode: modeName,
    image: { width: m.width, height: m.height, data },
    info: {
      rate,
      decimatedRate: fs2,
      bits: wav.bits,
      channels: wav.channels,
      parityOk: hdr ? hdr.parityOk : false,
      stopOk: hdr ? hdr.stopOk : false,
      visBits: hdr ? hdr.visBits : [],
      visAutoDetected: reqMode === "auto",
      clockRatio: rho,
      syncFound,
      syncMiss,
      headerEndMs: imageStart / spms,
      durationMs: N / (rate / 1000),
    },
  };
}

// ============================================================
// op 入口（decode / encode）
// ============================================================

/** decode 通道：WAV 字节 → SSTV 图像 PNG + 诊断报告（默认 auto 根据 VIS 自动识别制式） */
function sstvDecodeOp(input, p = {}) {
  const bytes = p && p.rawBytes && p.rawBytes.length
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : toBytes(input);
  if (!isWavBytes(bytes) && (typeof globalThis.AudioContext === "function" || typeof globalThis.webkitAudioContext === "function" || typeof globalThis.OfflineAudioContext === "function")) {
    return ensureWavBytes(bytes).then((wavBytes) => sstvDecodeOp("", { ...(p || {}), rawBytes: wavBytes }));
  }
  const mode = String((p && p.mode) || "auto");
  const r = decodeSSTVExt(bytes, { mode });
  if (!r.ok) throw new Error(r.error || "SSTV 解码失败");
  const png = pngFromRgb(r.image.data, r.image.width, r.image.height);
  const i = r.info;
  const visHex = `0x${r.vis.toString(16).padStart(2, "0")}`;
  const lines = [
    `SSTV 解码成功：${r.mode}（VIS=${visHex}${i.visAutoDetected === false ? "，手工指定制式" : "，VIS 自动识别"}），图像 ${r.image.width}×${r.image.height}`,
    `采样率 ${i.rate} Hz（抽取后 ${i.decimatedRate} Hz），时钟比 ${i.clockRatio.toFixed(4)}`,
    `VIS 校验：奇校验${i.parityOk ? "通过" : "不符"} / 停止位${i.stopOk ? "符合" : "不符"}（位串 ${i.visBits}）`,
    `行同步：命中 ${i.syncFound} / 丢失 ${i.syncMiss}`,
    `产物：sstv_decoded.png（${png.length} 字节）`,
  ];
  return {
    status: "ok",
    text: lines.join("\n"),
    files: [{ name: "sstv_decoded.png", mime: "image/png", bytes: png }],
    meta: { vis: r.vis, mode: r.mode, ...i },
    json: { direction: "decode", vis: visHex, mode: r.mode, width: r.image.width, height: r.image.height, rate: i.rate },
  };
}

/** encode 通道：hex RGB（恰为模式尺寸）→ SSTV WAV */
function sstvEncodeOp(input, p = {}) {
  const rate = Number(p.rate) || 44100;
  const bits = Number(p.bits) === 8 ? 8 : 16;
  const hex = String(input ?? "").replace(/^0x/i, "").replace(/[\s,]/g, "");
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length === 0) {
    throw new Error("encode 输入须为 RGB 像素 hex（每像素 6 个 hex 字符，无分隔）。");
  }
  if (hex.length % 6 !== 0) {
    throw new Error(`RGB hex 长度须为 6 的倍数（每像素 3 字节），当前 ${hex.length} 个字符。`);
  }
  const byteLen = hex.length / 2;
  let modeName = resolveSstvMode(p.mode || "auto");
  if (!modeName) {
    throw new Error(`未实现的 SSTV 模式: ${p.mode}（支持：${Object.keys(SSTV_MODES).join(" / ")}）`);
  }
  if (modeName === "auto") {
    if (byteLen === 320 * 240 * 3) modeName = "Robot36";
    else if (byteLen === 160 * 120 * 3) modeName = "Robot 8";
    else if (byteLen === 640 * 496 * 3) modeName = "PD 120";
    else modeName = "Martin M1";
  }
  const m = SSTV_MODES[modeName];
  const [w, h] = [m.width, m.height];
  const data = new Uint8Array(byteLen);
  for (let i = 0; i < data.length; i++) data[i] = parseInt(hex.substr(i * 2, 2), 16);
  if (data.length !== w * h * 3) {
    throw new Error(`输入须恰为 ${modeName} 尺寸 ${w}×${h} 的 RGB 数据（${w * h * 3} 字节），当前 ${data.length} 字节。不做缩放——先用图像工具转好尺寸再取 hex。`);
  }
  const r = encodeSSTVExt(modeName, { width: w, height: h, data }, rate, bits);
  const lines = [
    `SSTV 编码成功：${r.mode}（VIS=0x${r.vis.toString(16).padStart(2, "0")}），${w}×${h}`,
    `WAV：${r.rate} Hz / ${r.bits}bit 单声道，时长 ${r.durationMs.toFixed(0)} ms，${r.wav.length} 字节`,
    `产物：sstv_encoded.wav（可用本工具 decode 方向 auto 自动识别读回验证）`,
  ];
  return {
    status: "ok",
    text: lines.join("\n"),
    files: [{ name: "sstv_encoded.wav", mime: "audio/wav", bytes: r.wav }],
    meta: { mode: r.mode, vis: r.vis, rate: r.rate, bits: r.bits, durationMs: r.durationMs },
    json: { direction: "encode", mode: r.mode, vis: `0x${r.vis.toString(16).padStart(2, "0")}`, rate: r.rate, bits: r.bits, durationMs: r.durationMs },
  };
}

register({
  id: "sstv",
  family: "sstv", familyLabel: "encdec",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: {"encode":"encode","decode":"decode"},
  tags: ["domain:encoding","data:audio","data:image","data:file"],

  cat: "audio",
  name: "SSTV 慢扫描电视 编/解",
  desc: "WAV 里的 SSTV 信号双向编解码：覆盖 Martin M1/M2、Scottie 1/2/DX、Robot 8/36/72、PD 50/90/120/180 共 12 种标准制式。decode 默认 auto 根据 VIS 头自动识别制式并逐行再同步还原 PNG；encode 输入制式尺寸的 RGB hex 合成标准 PCM WAV。浮点/压缩 WAV 显式拒绝。",
  acceptsBytes: true,
  params: [
    {
      key: "mode", label: "制式（decode 默认 auto 自动识别 VIS；encode 指定制式）", type: "select", default: "auto",
      options: [
        { value: "auto", label: "自动识别 VIS（decode 推荐；encode 按尺寸匹配）" },
        { value: "Martin M1", label: "Martin M1（320×256，VIS 0x2c）" },
        { value: "Martin M2", label: "Martin M2（320×256，VIS 0x28）" },
        { value: "Scottie 1", label: "Scottie 1（320×256，VIS 0x3c）" },
        { value: "Scottie 2", label: "Scottie 2（320×256，VIS 0x38）" },
        { value: "Scottie DX", label: "Scottie DX（320×256，VIS 0x4c）" },
        { value: "Robot 8", label: "Robot 8 B&W（160×120，VIS 0x02）" },
        { value: "Robot36", label: "Robot36（320×240，VIS 0x08）" },
        { value: "Robot 72", label: "Robot 72（320×240，VIS 0x0c）" },
        { value: "PD 50", label: "PD 50（320×256，VIS 0x5d）" },
        { value: "PD 90", label: "PD 90（320×256，VIS 0x63）" },
        { value: "PD 120", label: "PD 120（640×496，VIS 0x5f）" },
        { value: "PD 180", label: "PD 180（640×496，VIS 0x60）" },
      ],
    },
    {
      key: "rate", label: "采样率（encode）", type: "select", default: "44100",
      options: [
        { value: "44100", label: "44100 Hz" },
        { value: "22050", label: "22050 Hz" },
        { value: "11025", label: "11025 Hz" },
      ],
    },
    {
      key: "bits", label: "位深（encode）", type: "select", default: "16",
      options: [
        { value: "16", label: "16 bit" },
        { value: "8", label: "8 bit" },
      ],
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "SSTV 报告", format: "text", source: "text" },
      { key: "mode", label: "制式", format: "text", source: "json", path: ["mode"] },
      { key: "vis", label: "VIS 码", format: "text", source: "json", path: ["vis"] },
      { key: "direction", label: "方向", format: "text", source: "json", path: ["direction"] },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  decode: sstvDecodeOp,
  encode: sstvEncodeOp,
});

export {
  sstvDecodeOp,
  sstvEncodeOp,
  encodeSSTVExt,
  decodeSSTVExt,
  SSTV_MODES,
  SSTV_VIS_TO_MODE,
  resolveSstvMode,
};
