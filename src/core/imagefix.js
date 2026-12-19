/*
 * imagefix.js — 图像宽高异常检测 + 自动修复（cat:'analysis'）。
 *
 * 交付：
 * - pngSizeRecover：PNG IHDR CRC 校验（检测篡改）+ 爆破恢复真实宽高（先只爆高度
 * 再爆宽度，最后双爆兜底；CTF 90% 是改高度题，O(N) 秒出）
 * - jpegSizeRead：读 JPEG SOF0/SOF1/SOF2 marker 尺寸（宽高 + 精度 + 分量数）
 * - gifSizeRead：读 GIF 逻辑屏幕尺寸 + 列举各帧尺寸
 *
 * 说明：
 * - 零外发：纯本地字节计算。
 * - PNG CRC32 用标准 IEEE 802.3 多项式 0xEDB88320。
 * - 字节序：PNG/JPEG 大端，GIF 小端。
 */
import { register } from "./registry.js";
import { inflateRaw } from "./pcapDeep.js";

// ============================================================
// base64 ↔ bytes 工具
// ============================================================
function b64ToBytes(s) {
  const bin = atob(s.replace(/\s/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
// 读大端/小端
const u32be = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u16be = (b, o) => ((b[o] << 8) | b[o + 1]) >>> 0;
const u16le = (b, o) => (b[o] | (b[o + 1] << 8)) >>> 0;
const u32le = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] * 0x1000000)) >>> 0;

// 写大端 u32
function setU32be(b, o, v) {
  b[o] = (v >>> 24) & 0xFF;
  b[o + 1] = (v >>> 16) & 0xFF;
  b[o + 2] = (v >>> 8) & 0xFF;
  b[o + 3] = v & 0xFF;
}

// ============================================================
// CRC32（PNG chunk 校验，多项式 0xEDB88320）
// ============================================================
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xFFFFFFFF;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// ============================================================
// PNG 宽高读取 / 篡改检测 / 爆破恢复
// ============================================================
const PNG_SIG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

function isPng(buf) {
  for (let k = 0; k < PNG_SIG.length; k++) if (buf[k] !== PNG_SIG[k]) return false;
  return true;
}

// 读 PNG 宽高（IHDR 固定坐标：宽 offset 16-19，高 offset 20-23）
function readPngSize(buf) {
  return { width: u32be(buf, 16), height: u32be(buf, 20) };
}

// 检测 IHDR CRC 篡改：stored CRC (offset 29-32) vs calc CRC (覆盖 type+data = offset 12-28)
function isPngTampered(buf) {
  const stored = u32be(buf, 29);
  const calc = crc32(buf, 12, 29); // 'IHDR'(4) + IHDR_data(13) = 17 字节
  return stored !== calc;
}

/**
 * 爆破恢复真实宽高。
 * 策略：1) 只爆高度（宽度真实，CTF 90% 场景，O(N) 秒出）
 * 2) 只爆宽度
 * 3) 双爆兜底（慢）
 * @param {Uint8Array} buf PNG 字节
 * @param {number} MAX 爆破上限（默认 8192）
 * @returns {{width,height,mode}|null}
 */
function recoverPngSize(buf, MAX = 8192) {
  const stored = u32be(buf, 29);
  const rest = buf.slice(24, 29); // 5 字节尾部属性：bitdepth/colortype/comp/filter/interlace
 // 构造 IHDR type+data 共 17 字节
  const build = (w, h) => {
    const d = new Uint8Array(17);
    d[0] = 0x49; d[1] = 0x48; d[2] = 0x44; d[3] = 0x52; // 'IHDR'
    d[4] = (w >>> 24) & 0xFF; d[5] = (w >>> 16) & 0xFF; d[6] = (w >>> 8) & 0xFF; d[7] = w & 0xFF;
    d[8] = (h >>> 24) & 0xFF; d[9] = (h >>> 16) & 0xFF; d[10] = (h >>> 8) & 0xFF; d[11] = h & 0xFF;
    d.set(rest, 12);
    return d;
  };
  const curW = u32be(buf, 16);
  const curH = u32be(buf, 20);
 // 1) 只爆高度
  for (let h = 1; h <= MAX; h++) {
    if (crc32(build(curW, h)) === stored) return { width: curW, height: h, mode: "height-only" };
  }
 // 2) 只爆宽度
  for (let w = 1; w <= MAX; w++) {
    if (crc32(build(w, curH)) === stored) return { width: w, height: curH, mode: "width-only" };
  }
 // 3) 双爆兜底
  for (let h = 1; h <= MAX; h++) {
    for (let w = 1; w <= MAX; w++) {
      if (crc32(build(w, h)) === stored) return { width: w, height: h, mode: "both" };
    }
  }
  return null;
}

// 把恢复的宽高写回 buf（CRC 本就匹配，不用改 CRC）
function applyPngSize(buf, width, height) {
  const out = new Uint8Array(buf);
  setU32be(out, 16, width);
  setU32be(out, 20, height);
  return out;
}

// ============================================================
// PNG 宽高恢复第二判据：IDAT 像素流精确因式分解
// 背景：出题人改完 IHDR 宽高后可能同步重算 CRC（ctfshow misc34 类），
//   此时 CRC 判据完全失效。IDAT 解压后的像素流长度是物理约束，无法伪造：
//     n === height × (rowBytes(width) + 1)     // 每行开头 1 个滤波器字节
//   枚举能整除 n 的 stride，再用「每行首字节 ∈ {0..4}」过滤伪解。
// ============================================================

// 探测用的解压上限：低于 pcapDeep 的 64MiB 软阈值，避免 limitGuard 弹窗阻塞 UI。
// 超过此值的 PNG 本路径直接判「IDAT 不可用」，回退到 CRC 判据。
const PROBE_MAX_INFLATE = 48 * 1024 * 1024;

// 取出全部 IDAT 并拼接（PNG 规范：IDAT 是一条连续 zlib 流，可任意分块/空块）
function collectPngIdat(buf) {
  let off = 8;
  const parts = [];
  let total = 0;
  while (off + 8 <= buf.length) {
    const len = u32be(buf, off);
    const type = String.fromCharCode(buf[off + 4], buf[off + 5], buf[off + 6], buf[off + 7]);
    if (off + 8 + len > buf.length) break; // 越界块：停止
    if (type === "IDAT") { parts.push(buf.subarray(off + 8, off + 8 + len)); total += len; }
    if (type === "IEND") break;
    off += 12 + len;
  }
  if (!parts.length) return null;
  const z = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { z.set(p, o); o += p.length; }
  return z;
}

// zlib 流解压（RFC 1950）：与 pngChunks.js / stegoImage2.js 的 _inflateZlib 同范式
function inflateZlibStream(zb, maxOutput) {
  if (!zb || zb.length < 6) throw new Error("zlib 数据过短");
  const cmf = zb[0], flg = zb[1];
  if ((cmf & 0x0f) !== 8) throw new Error("zlib CM≠8（压缩方法非法）");
  if (((cmf << 8) | flg) % 31 !== 0) throw new Error("zlib 头校验失败（CMF/FLG 非 31 倍数）");
  return inflateRaw(zb.subarray(2, zb.length - 4), maxOutput);
}

// 读 PNG 像素流布局参数；隔行/不支持的色彩类型返回 null。
// 注意：低位深（1/2/4 bit）下「每像素字节数」不是整数，必须按整行算：
//   rowBytes = ceil(width × samplesPerPixel × bitDepth / 8)
// 若按 bpp = samples × ceil(bitDepth/8) 算，4bit 调色板图会被误判为不一致。
function pngPixelLayout(buf) {
  const bitDepth = buf[24], colorType = buf[25], interlace = buf[28];
  if (interlace !== 0) return null; // Adam7 隔行：行布局不规则，本路径不适用
  const sppMap = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }; // 每像素采样数：灰度/RGB/调色板/灰度透明/RGBA
  if (!(colorType in sppMap)) return null;
  return { bitDepth, colorType, spp: sppMap[colorType], bitsPerPixel: sppMap[colorType] * bitDepth };
}

// 给定宽度算该行像素字节数（不含滤波字节）
function pngRowBytes(width, bitsPerPixel) {
  return Math.max(1, Math.ceil((width * bitsPerPixel) / 8));
}

/**
 * 探测 IDAT 像素流，校验声明尺寸是否自洽并反推候选宽高。
 * @param {Uint8Array} buf PNG 字节
 * @param {number} MAX 边长上限（默认 8192，与 CRC 爆破口径一致）
 * @returns {{rawLen,expectedLen,consistent,bitsPerPixel,cands}|null} IDAT 缺失/解压失败/隔行图返回 null
 */
function probePngIdat(buf, MAX = 8192) {
  const zb = collectPngIdat(buf);
  if (!zb) return null;
  let raw;
  // 显式传 maxOutput：不传会落到 pcapDeep 的默认硬上限（256MiB），
  // 且超过 64MiB 软阈值时 limitGuard 会调 globalThis.confirm 弹窗阻塞 UI。
  // 本探测只需验证长度，无需解压超大载荷，超过上限直接视为不可用。
  try { raw = inflateZlibStream(zb, PROBE_MAX_INFLATE); } catch { return null; }
  const n = raw.length;
  const layout = pngPixelLayout(buf);
  if (!layout) return null;
  const { bitsPerPixel } = layout;

  const curW = u32be(buf, 16), curH = u32be(buf, 20);
  const expectedLen = curH * (pngRowBytes(curW, bitsPerPixel) + 1);
  const consistent = (n === expectedLen); // 声明尺寸与像素流吻合 → 未被篡改

  const cands = [];
  // stride = rowBytes + 1；上界按 MAX 宽度的最大 rowBytes 算，循环次数有硬上限
  const strideMax = Math.min(n, pngRowBytes(MAX, bitsPerPixel) + 1);
  for (let stride = 2; stride <= strideMax; stride++) {
    if (n % stride !== 0) continue;
    const rowBytes = stride - 1;
    if (rowBytes <= 0) continue;
    // 由 rowBytes 反推宽度区间：rowBytes = ceil(w × bitsPerPixel / 8)
    // 低位深（1/2/4 bit）下同一 rowBytes 对应多个宽度（如 1bit rb=11 → 宽 81..88），
    // 只取区间上界会漏掉真值，故保留完整区间供下游选择。
    const wMax = Math.floor((rowBytes * 8) / bitsPerPixel);
    if (wMax < 8 || wMax > MAX) continue;
    if (pngRowBytes(wMax, bitsPerPixel) !== rowBytes) continue;
    // 区间下界：满足 pngRowBytes(w) === rowBytes 的最小 w
    let wMin = wMax;
    while (wMin > 8 && pngRowBytes(wMin - 1, bitsPerPixel) === rowBytes) wMin--;
    const h = n / stride;
    if (h < 8 || h > MAX) continue;
    // 滤波器字节校验：合法 PNG 每行首字节必须是 0..4
    let validRows = 0;
    for (let r = 0; r < h; r++) { const f = raw[r * stride]; if (f >= 0 && f <= 4) validRows++; }
    if (validRows !== h) continue;
    if (wMax === curW && h === curH) continue; // 与声明相同，不算「恢复」
    // width 取区间上界（最接近 rowBytes×8/bitsPerPixel 的整数解）；
    // 低位深下真实宽度可能是区间内任意值，widthMin 供报告与人工判断参考。
    cands.push({ width: wMax, widthMin: wMin, height: h, validRows, totalRows: h });
  }
  return { rawLen: n, expectedLen, consistent, bitsPerPixel, widthAmbiguous: bitsPerPixel < 8, cands };
}

// 修复宽高并同步重算 IHDR CRC。
// IDAT 路径恢复出的尺寸与原 CRC 不匹配，必须重算，否则严格解码器会拒读。
function applyPngSizeWithCrc(buf, width, height) {
  const out = applyPngSize(buf, width, height);
  setU32be(out, 29, crc32(out, 12, 29));
  return out;
}

/**
 * IDAT 候选排序。
 *
 * 排序依据（从强到弱）：
 * 1. 与声明尺寸的相对改动越小越可信（对数比）。出题人改尺寸通常只改几倍，
 *    伪解往往是「宽度放大数倍、高度缩小数倍」，总改动量明显更大。
 * 2. 保留声明单边者次之 —— 只改一边的题，真值必然与声明共享另一边。
 * 3. 滤波器有效行占比高者优先。
 *
 * 为何 drift 优先于 anchor：实测「宽高都改」时（真 300×200 假 150×100），
 * 伪解 601×100 与声明共享高度、anchor=1，但其 drift=1.388 大于真值的 1.386；
 * 若 anchor 优先会把伪解排到首位。反之「只改一边」时真值 anchor=1 且 drift 最小，
 * 两项同时满足，drift 优先不会误伤。
 *
 * @param {Array<{width,height,validRows,totalRows}>} cands
 * @param {number} curW 声明宽度
 * @param {number} curH 声明高度
 * @returns {Array} 排序后的候选（原数组副本）
 */
function sortPngIdatCandidates(cands, curW, curH) {
  const score = (c) => {
    const keepW = c.width === curW, keepH = c.height === curH;
    // 保留单边 = 1；宽高都变 = 0；与声明完全相同已在 probePngIdat 过滤
    const anchor = (keepW ? 1 : 0) + (keepH ? 1 : 0);
    // 相对改动量（对数比），越小越可信
    const drift = Math.abs(Math.log(c.width / curW)) + Math.abs(Math.log(c.height / curH));
    return { anchor, drift, ratio: c.validRows / c.totalRows };
  };
  return cands.slice().sort((a, b) => {
    const sa = score(a), sb = score(b);
    if (Math.abs(sb.drift - sa.drift) > 1e-9) return sa.drift - sb.drift; // 改动小优先
    if (sb.anchor !== sa.anchor) return sb.anchor - sa.anchor; // 保留单边次之
    return sb.ratio - sa.ratio;
  });
}

// ============================================================
// BMP 宽高修复（无 CRC，靠像素数据量反推）
// BITMAPINFOHEADER：offset 10=数据偏移(u32le)，14=头大小(u32le)，18=宽(i32le)，
// 22=高(i32le，负值表示自顶向下)，28=位深(u16le)，30=压缩方式(u32le)，
// 34=图像数据字节数 biSizeImage(u32le，未压缩时可能为0)。
// 修复思路：优先读取权威 biSizeImage，结合文件尾可用字节，兼容 1/4/8/16/24/32 bpp
// 与 1~3 字节尾部填充/附加数据，输出按来源与方形度排序的候选列表。
// ============================================================
const BMP_SUPPORTED_BPP = new Set([1, 4, 8, 16, 24, 32]);
const BMP_COMP_NAMES = {
  0: "BI_RGB (未压缩)",
  1: "BI_RLE8",
  2: "BI_RLE4",
  3: "BI_BITFIELDS",
  4: "BI_JPEG",
  5: "BI_PNG",
  6: "BI_ALPHABITFIELDS",
};
function isBmp(buf) {
  return buf && buf.length >= 26 && buf[0] === 0x42 && buf[1] === 0x4D; // "BM"
}
function readBmpSize(buf) {
  const dibSize = u32le(buf, 14);
  const isCore = dibSize === 12;
  const width = isCore ? u16le(buf, 18) : _i32le(buf, 18);
  const height = isCore ? u16le(buf, 20) : _i32le(buf, 22);
  const bpp = isCore ? u16le(buf, 24) : (buf.length >= 30 ? u16le(buf, 28) : 0);
  const compression = (!isCore && dibSize >= 40 && buf.length >= 34) ? u32le(buf, 30) : 0;
  const imgSize = (!isCore && dibSize >= 40 && buf.length >= 38) ? u32le(buf, 34) : 0;
  return {
    width,
    height,
    bpp,
    dataOff: u32le(buf, 10),
    dibSize,
    compression,
    imgSize,
  };
}
function _i32le(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] * 0x1000000)) | 0; }
function bmpRowSize(bpp, w) { return Math.floor((bpp * w + 31) / 32) * 4; }
/**
 * BMP 宽高候选反推（多来源 biSizeImage / fileTail + 容忍填充与尾挂 + 候选排序）。
 * @returns {Array<{width:number,height:number,mode:string,src:string,remainder:number}>|null}
 */
function recoverBmpSizeCandidates(buf, MAX = 20000) {
  if (!isBmp(buf)) return null;
  const cur = readBmpSize(buf);
  const { bpp, dataOff, compression, imgSize } = cur;
  if (compression !== 0) return null;
  if (!BMP_SUPPORTED_BPP.has(bpp)) return null;
  const raw = buf.length - dataOff;
  if (raw <= 0) return null;
  const curW = cur.width;
  const curH = Math.abs(cur.height);
  const out = [];
  const push = (w, h, mode, src, size) => {
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || w > MAX || h < 1 || h > MAX) return;
    if (w === curW && h === curH) return;
    const expected = bmpRowSize(bpp, w) * h;
    if (expected <= 0 || expected > size) return;
    out.push({ width: w, height: h, mode, src, remainder: size - expected });
  };

  // 多来源：权威 biSizeImage 优先（可绕开尾部附加数据）
  const sizes = [];
  if (imgSize > 0 && imgSize <= raw) sizes.push([imgSize, "biSizeImage"]);
  if (raw !== imgSize) sizes.push([raw, "fileTail"]);

  const bytesPP = bpp / 8;
  for (const [size, src] of sizes) {
    // A) 行对齐法（精确整除 + 容忍 1~3B 填充 + 尾挂 floor 推导）
    if (curW > 0 && curW <= MAX) {
      const rs = bmpRowSize(bpp, curW);
      if (rs > 0) {
        const h = Math.floor(size / rs);
        const rem = size - rs * h;
        if (h >= 1 && h <= MAX) {
          if (rem === 0) push(curW, h, "height-rowalign", src, size);
          else if (rem <= 3) push(curW, h, "height-rowalign-pad", src, size);
          else if (src === "fileTail") push(curW, h, "height-rowalign-tail", src, size);
        }
      }
    }
    if (curH > 0 && curH <= MAX) {
      let exactW = 0, padW = 0, padRem = 4, tailW = 0, tailRem = Infinity;
      for (let w = 1; w <= MAX; w++) {
        const need = bmpRowSize(bpp, w) * curH;
        if (need > size) break;
        const rem = size - need;
        if (rem === 0) exactW = w;
        else if (rem <= 3 && rem <= padRem) { padRem = rem; padW = w; }
        else if (src === "fileTail" && rem < tailRem) { tailRem = rem; tailW = w; }
      }
      if (exactW) push(exactW, curH, "width-rowalign", src, size);
      else if (padW) push(padW, curH, "width-rowalign-pad", src, size);
      else if (tailW && tailRem <= bmpRowSize(bpp, tailW)) push(tailW, curH, "width-rowalign-tail", src, size);
    }

    // B) 像素数法：floor() 抹掉 1~3 字节填充
    const px = Math.floor(size / bytesPP);
    if (curW > 0 && px >= curW && px % curW === 0) push(curW, px / curW, "height-from-pixels", src, size);
    if (curH > 0 && px >= curH && px % curH === 0) push(px / curH, curH, "width-from-pixels", src, size);

    // C) 双改兜底：枚举宽度取近方形（同时支持 0~3B 填充）
    let bestExact = null, bestExactDiff = Infinity;
    let bestPad = null, bestPadDiff = Infinity;
    for (let w = 1; w <= MAX; w++) {
      const rs = bmpRowSize(bpp, w);
      if (rs <= 0 || rs > size) break;
      const h = Math.floor(size / rs);
      if (h < 1 || h > MAX) continue;
      const rem = size - rs * h;
      const diff = Math.abs(w - h);
      if (rem === 0 && diff < bestExactDiff) { bestExactDiff = diff; bestExact = { w, h }; }
      else if (rem > 0 && rem <= 3 && diff < bestPadDiff) { bestPadDiff = diff; bestPad = { w, h }; }
    }
    if (bestExact) push(bestExact.w, bestExact.h, "both-enum", src, size);
    else if (bestPad) push(bestPad.w, bestPad.h, "both-enum-pad", src, size);
  }
  if (!out.length) return null;

  const srcRank = { biSizeImage: 0, fileTail: 1 };
  const modeRank = {
    "height-rowalign": 0,
    "height-rowalign-pad": 1,
    "height-from-pixels": 2,
    "width-rowalign": 3,
    "width-rowalign-pad": 4,
    "width-from-pixels": 5,
    "both-enum": 6,
    "both-enum-pad": 7,
    "height-rowalign-tail": 8,
    "width-rowalign-tail": 9,
  };
  const isBoth = (c) => (c.mode === "both-enum" || c.mode === "both-enum-pad" ? 1 : 0);
  const isExtreme = (c) => (Math.max(c.width, c.height) / Math.min(c.width, c.height) > 20 ? 1 : 0);
  const aspectRatio = (c) => Math.max(c.width, c.height) / Math.min(c.width, c.height);
  out.sort((a, b) =>
    (srcRank[a.src] - srcRank[b.src]) ||
    (isExtreme(a) - isExtreme(b)) ||
    (isBoth(a) - isBoth(b)) ||
    ((a.remainder <= 3 ? 0 : 1) - (b.remainder <= 3 ? 0 : 1)) ||
    (aspectRatio(a) - aspectRatio(b)) ||
    ((modeRank[a.mode] ?? 99) - (modeRank[b.mode] ?? 99))
  );
  const seen = new Set();
  const uniq = [];
  for (const c of out) {
    const k = `${c.width}x${c.height}`;
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(c);
  }
  return uniq.length ? uniq : null;
}
/**
 * 返回排名第一的 BMP 宽高恢复候选（兼容旧调用），附带完整 candidates 列表。
 * @returns {{width:number,height:number,mode:string,src:string,remainder:number,candidates:Array}|null}
 */
function recoverBmpSize(buf, MAX = 20000) {
  const candidates = recoverBmpSizeCandidates(buf, MAX);
  if (!candidates || !candidates.length) return null;
  return { ...candidates[0], candidates };
}
function applyBmpSize(buf, width, height) {
  const out = new Uint8Array(buf);
  const dibSize = u32le(buf, 14);
  if (dibSize === 12) {
    out[18] = width & 0xFF; out[19] = (width >>> 8) & 0xFF;
    out[20] = height & 0xFF; out[21] = (height >>> 8) & 0xFF;
    return out;
  }
  const origH = _i32le(buf, 22);
  const signedH = origH < 0 ? -Math.abs(height) : Math.abs(height);
  const setI32le = (o, v) => { out[o] = v & 0xFF; out[o + 1] = (v >>> 8) & 0xFF; out[o + 2] = (v >>> 16) & 0xFF; out[o + 3] = (v >>> 24) & 0xFF; };
  setI32le(18, width);
  setI32le(22, signedH);
  return out;
}
function formatBmpRecoverReport(buf) {
  if (!isBmp(buf)) return { text: "非 BMP 文件（签名非 BM）。", fixed: null, candidates: [] };
  const cur = readBmpSize(buf);
  const lines = [];
  lines.push(`当前宽高: ${cur.width} × ${cur.height}（位深 ${cur.bpp} bpp）`);
  const raw = buf.length - cur.dataOff;
  const imgSizeInfo = cur.imgSize > 0 ? `，头声明 biSizeImage=${cur.imgSize}` : "";
  lines.push(`像素数据: 文件尾可用 ${raw} 字节（数据偏移 ${cur.dataOff}${imgSizeInfo}）`);
  if (cur.compression !== 0) {
    const cname = BMP_COMP_NAMES[cur.compression] || `未知压缩方式(${cur.compression})`;
    lines.push(`反推失败：不支持压缩或自定义掩码位图（biCompression=${cur.compression} · ${cname}），像素字节数与宽高无线性整除关系。`);
    return { text: lines.join("\n"), fixed: null, candidates: [] };
  }
  if (!BMP_SUPPORTED_BPP.has(cur.bpp)) {
    lines.push(`反推失败：不支持的位深 ${cur.bpp} bpp（支持 1/4/8/16/24/32 bpp）。`);
    return { text: lines.join("\n"), fixed: null, candidates: [] };
  }
  const curAbsH = Math.abs(cur.height);
  const expect = (cur.width > 0 && curAbsH > 0) ? bmpRowSize(cur.bpp, cur.width) * curAbsH : 0;
  const matchesSize = (sz) => expect > 0 && sz >= expect && (sz - expect) <= 3;
  const consistent = matchesSize(raw) || (cur.imgSize > 0 && cur.imgSize <= raw && matchesSize(cur.imgSize));
  if (consistent) {
    if (cur.imgSize > 0 && raw > cur.imgSize) {
      lines.push(`宽高与 biSizeImage 一致（文件尾部含 ${raw - cur.imgSize} 字节附加数据），无需修复宽高。`);
    } else {
      lines.push("宽高与像素数据量一致，无需修复。");
    }
    return { text: lines.join("\n"), fixed: null, candidates: [] };
  }
  lines.push("宽高与像素数据量不一致（可能被篡改）。\n开始反推真实宽高...");
  const candidates = recoverBmpSizeCandidates(buf);
  if (!candidates || !candidates.length) {
    lines.push("反推失败：未找到与像素数据量匹配的合法宽高组合。");
    return { text: lines.join("\n"), fixed: null, candidates: [] };
  }
  const top = candidates[0];
  lines.push(`恢复成功 [首选 · ${top.src} / ${top.mode}]：真实宽高 = ${top.width} × ${top.height}` + (top.remainder ? `（余 ${top.remainder} 字节填充/尾挂）` : ""));
  if (candidates.length > 1) {
    lines.push(`全部候选（共 ${candidates.length} 个，按来源与方形度排序）：`);
    candidates.slice(0, 8).forEach((c, idx) => {
      lines.push(`  #${idx + 1}  ${c.width} × ${c.height}  [${c.src} / ${c.mode}${c.remainder ? `, 余 ${c.remainder}B` : ""}]`);
    });
  }
  const fixed = applyBmpSize(buf, top.width, top.height);
  lines.push(`\n已按首选候选生成修复后的文件（out.bmp），用下载按钮保存。`);
  return { text: lines.join("\n"), fixed, candidates };
}

// ============================================================
// JPEG SOF 尺寸读取
// SOF0=FFC0, SOF1=FFC1, SOF2=FFC2, SOF3=FFC3（ progressives）
// 段结构: FF Cn | 2字节段长 | 1字节精度 | 2字节高度 | 2字节宽度 | 1字节分量数 ...
// ============================================================
const SOF_MARKERS = [0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF];
const SOF_NAMES = {
  0xC0: "SOF0 (基线)", 0xC1: "SOF1 (扩展顺序)", 0xC2: "SOF2 (渐进)",
  0xC3: "SOF3 (无损)", 0xC5: "SOF5", 0xC6: "SOF6", 0xC7: "SOF7",
  0xC9: "SOF9", 0xCA: "SOF10", 0xCB: "SOF11", 0xCD: "SOF13", 0xCE: "SOF14", 0xCF: "SOF15",
};

function readJpegSize(buf) {
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) return null; // SOI
  const results = [];
  let i = 2;
  while (i < buf.length - 1) {
    if (buf[i] !== 0xFF) { i++; continue; }
    const marker = buf[i + 1];
 // SOS 开始 = 熵编码，停止
    if (marker === 0xDA) break;
 // SOF marker
    if (SOF_MARKERS.includes(marker)) {
      if (i + 10 > buf.length) break; // 需读到 buf[i+9]（分量数），故边界 +10
      const segLen = u16be(buf, i + 2);
      const precision = buf[i + 4];
      const height = u16be(buf, i + 5);
      const width = u16be(buf, i + 7);
      const components = buf[i + 9];
      results.push({ marker: "FF" + marker.toString(16).toUpperCase().padStart(2, "0"), name: SOF_NAMES[marker] || "SOF", precision, height, width, components, offset: i });
      i += 2 + segLen;
      continue;
    }
 // 其他 marker 段（有段长）：跳过
    if (marker >= 0xC0 && marker !== 0xFF && marker !== 0x00 && marker !== 0xD8 && marker !== 0xD9) {
      if (i + 4 > buf.length) break;
      const segLen = u16be(buf, i + 2);
      i += 2 + segLen;
      continue;
    }
    i++;
  }
  return results;
}

// ============================================================
// GIF 尺寸读取
// 逻辑屏幕：offset 6-7 宽，8-9 高（小端 2 字节）
// 图像描述符 0x2C 后 +5 宽 +7 高
// ============================================================
function readGifSize(buf) {
  const sig = String.fromCharCode(buf[0], buf[1], buf[2]);
  const ver = String.fromCharCode(buf[3], buf[4], buf[5]);
  if (sig !== "GIF") return null;
  const screenW = u16le(buf, 6);
  const screenH = u16le(buf, 8);
  const frames = [];
  let i = 10;
 // 跳过全局色彩表。GIF 逻辑屏幕描述符紧跟 sig+ver(6B)：width(2)+height(2)+packed(1)+bgcolor(1)+pixelaspect(1)
 // 故 packed 位在 offset 10（sig6 + width2 + height2）。
  const packed = buf[10];
  const hasGlobal = (packed & 0x80) !== 0;
  const globalSize = hasGlobal ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
  i = 13 + globalSize;
  while (i < buf.length) {
    const b = buf[i];
    if (b === 0x3B) break; // trailer
    if (b === 0x21) { // 扩展块
      i += 2; // 0x21 + label
      while (i < buf.length && buf[i] !== 0x00) { i += 1 + buf[i]; } // sub-blocks
      i++; // 终止子 0x00
      continue;
    }
    if (b === 0x2C) { // 图像描述符
      if (i + 9 > buf.length) break;
      const left = u16le(buf, i + 1);
      const top = u16le(buf, i + 3);
      const w = u16le(buf, i + 5);
      const h = u16le(buf, i + 7);
      frames.push({ left, top, width: w, height: h });
      i += 9;
 // 跳过局部色彩表
      const localPacked = buf[i - 1];
      const hasLocal = (localPacked & 0x80) !== 0;
      const localSize = hasLocal ? 3 * (1 << ((localPacked & 0x07) + 1)) : 0;
      i += localSize;
 // LZW 最小码长 1 字节 + 数据 sub-blocks
      i++; // LZW min code size
      while (i < buf.length && buf[i] !== 0x00) { i += 1 + buf[i]; }
      i++; // 0x00 终止
      continue;
    }
    i++;
  }
  return { version: sig + ver, screenWidth: screenW, screenHeight: screenH, frames };
}

// ============================================================
// 文本报告格式化
// ============================================================
function formatPngRecoverReport(buf) {
  if (!isPng(buf)) return { text: "非 PNG 文件（签名不符）。", fixed: null };
  const lines = [];
  const cur = readPngSize(buf);
  const tampered = isPngTampered(buf);
  const stored = u32be(buf, 29).toString(16).padStart(8, "0");
  const calc = crc32(buf, 12, 29).toString(16).padStart(8, "0");
  lines.push(`当前宽高: ${cur.width} × ${cur.height}`);
  lines.push(`IHDR CRC32: 存=${stored} / 算=${calc} ${tampered ? "（不符，宽高可能被篡改）" : "（校验通过）"}`);

  // 统一先探一次 IDAT：CRC 判据在「改宽高后重算 CRC」时完全失效，
  // 而 IDAT 像素流长度是物理约束，无法伪造，两条判据互为兜底。
  const probe = probePngIdat(buf);
  if (probe) {
    lines.push(`IDAT 像素流: ${probe.rawLen} 字节，声明尺寸需要 ${probe.expectedLen} 字节`
      + `（每像素 ${probe.bitsPerPixel} bit）→ ${probe.consistent ? "一致" : "不一致（宽高已被篡改）"}`);
  }

  // ---- 路径 1：CRC 不符 → 原有 CRC 爆破（判据可靠，优先） ----
  if (tampered) {
    lines.push("\n开始爆破恢复真实宽高（先只爆高度，再爆宽度，最后双爆兜底）...");
    const r = recoverPngSize(buf);
    if (r) {
      lines.push(`恢复成功 [模式: ${r.mode}]：真实宽高 = ${r.width} × ${r.height}`);
      const fixed = applyPngSize(buf, r.width, r.height); // CRC 本就匹配，无需重算
      lines.push(`\n已生成修复后的文件（out.png），用下载按钮保存。`);
      return { text: lines.join("\n"), fixed };
    }
    lines.push("CRC 爆破未命中，继续尝试 IDAT 像素流精确分解...");
  }

  // ---- 路径 2：IDAT 精确因式分解（对 CRC 自洽/不自洽均有效） ----
  if (!probe) {
    lines.push(tampered
      ? "爆破失败：CRC 与 IDAT 两条路径均不可用（IDAT 缺失/解压失败/隔行图）。"
      : "IDAT 不可用（缺失/解压失败/隔行图），且 CRC 校验通过，视为正常文件。");
    return { text: lines.join("\n"), fixed: null };
  }

  // CRC 自洽 + 像素流与声明尺寸吻合 + 无其他候选 → 确实未被篡改（正常文件零误报）
  if (probe.consistent) {
    // 声明尺寸与像素流长度吻合 → 正常文件，绝不能改。
    // 全零/纯色等退化图的像素流在其他 stride 下同样满足滤波器校验，
    // cands 非空不代表尺寸有问题，此处必须停止而不是继续走恢复路径。
    lines.push("宽高与 IDAT 像素流长度一致，未发现篡改，无需爆破恢复。");
    if (probe.cands.length) {
      lines.push(`（另有 ${probe.cands.length} 组宽高也能分解同一像素流，但声明尺寸已自洽，`
        + `属全零/纯色等退化内容的数学巧合，不作为篡改依据。）`);
    }
    return { text: lines.join("\n"), fixed: null };
  }

  if (!probe.cands.length) {
    lines.push("未找到能精确分解像素流的宽高组合（数据可能被截断或色彩类型异常）。");
    return { text: lines.join("\n"), fixed: null };
  }

  // 多解排序：CTF 常见手法是「只改一边」，此时真值必然与声明共享另一边，
  // 故优先「保留声明单边」的候选；同类再按「与声明的接近程度」排（改动越小越可信）。
  const cands = sortPngIdatCandidates(probe.cands, cur.width, cur.height);
  const best = cands[0];
  const mode = (best.width !== cur.width && best.height !== cur.height) ? "idat-both"
    : (best.width !== cur.width) ? "idat-width-only" : "idat-height-only";
  // 滤波器有效行比例只说明「该候选与像素流兼容」，不等于「这就是真实尺寸」。
  // 多组可行候选时更不能报 100%，否则会把伪解当成确定结论。
  const ratio = Math.round((best.validRows / best.totalRows) * 100);
  const confidence = cands.length > 1 ? null : ratio;

  lines.push(`\nIDAT 像素流可精确分解为 ${cands.length} 组候选宽高：`);
  for (const c of cands.slice(0, 5)) {
    // 低位深下同一 rowBytes 对应多个宽度，必须标出区间，避免误当唯一解
    const wText = (c.widthMin && c.widthMin !== c.width) ? `${c.widthMin}~${c.width}` : `${c.width}`;
    lines.push(`  候选 宽${wText} × 高${c.height}（滤波器有效行 ${c.validRows}/${c.totalRows}）`);
  }
  if (cands.length > 5) lines.push(`  …其余 ${cands.length - 5} 组略`);
  if (cands.length === 1) {
    lines.push(`恢复成功 [模式: ${mode}]：真实宽高 = ${best.width} × ${best.height}`
      + `（滤波器有效行 ${ratio}%，唯一候选）`);
  } else {
    lines.push(`首选候选 [模式: ${mode}]：${best.width} × ${best.height}`
      + `（滤波器有效行 ${ratio}%，但共 ${cands.length} 组可行候选，需人工复核后确认）`);
    lines.push(`⚠ 滤波器校验只能排除「与像素流不兼容」的宽高，无法区分同样兼容的多组解；`
      + `请用手动模式或「PNG 宽高爆破恢复」逐个验证，不要把首选当作确定答案。`);
  }
  if (probe.widthAmbiguous && best.widthMin && best.widthMin !== best.width) {
    lines.push(`注意：每像素 ${probe.bitsPerPixel} bit 时，同一 rowBytes 对应宽度 ${best.widthMin}~${best.width}，`
      + `像素流完全相同，无法仅凭长度区分；请按图像内容确认实际宽度。`);
  }

  // IDAT 路径恢复出的尺寸与原 CRC 不匹配 → 必须同步重算
  const fixed = applyPngSizeWithCrc(buf, best.width, best.height);
  lines.push(`已同步重算 IHDR CRC。\n\n已生成修复后的文件（out.png），用下载按钮保存。`);
  return { text: lines.join("\n"), fixed }; // 产物协议 2026-09-02：fixed 字节交 run 包 files
}

function formatJpegSizeReport(buf) {
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) return "非 JPEG 文件（无 SOI FFD8）。";
  const results = readJpegSize(buf);
  if (!results || results.length === 0) return "未找到 SOF marker（可能 JPEG 结构异常或被截断）。";
  const lines = [`找到 ${results.length} 个 SOF marker：`];
  for (const r of results) {
    lines.push(`  @ 偏移 ${r.offset} (0x${r.offset.toString(16)}) — ${r.marker} ${r.name}`);
    lines.push(`    精度=${r.precision}bit, 高=${r.height}, 宽=${r.width}, 分量数=${r.components}`);
  }
  return lines.join("\n");
}

function formatGifSizeReport(buf) {
  const r = readGifSize(buf);
  if (!r) return "非 GIF 文件（签名非 GIF）。";
  const lines = [];
  lines.push(`版本: ${r.version}`);
  lines.push(`逻辑屏幕尺寸: ${r.screenWidth} × ${r.screenHeight}`);
  if (r.frames.length > 0) {
    lines.push(`\n图像帧数: ${r.frames.length}`);
    for (let i = 0; i < r.frames.length; i++) {
      const f = r.frames[i];
      lines.push(`  [帧 ${i + 1}] 位置=(${f.left},${f.top}) 尺寸=${f.width}×${f.height}`);
    }
  }
  return lines.join("\n");
}

// ============================================================
// register 注册
// ============================================================

// PNG 宽高爆破恢复
register({
  id: "pngSizeRecover",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: {"run":"recover"},
  tags: ["domain:analysis","data:image"], family: "png", familyLabel: "sizerecover",
  cat: "image",
  name: "PNG 宽高爆破恢复",
  desc: "检测 PNG IHDR CRC 篡改 + 爆破恢复真实宽高（CTF 改高度藏图经典；先只爆高度 O(N) 秒出，再爆宽度，最后双爆兜底；输出报告与修复后文件）",
  params: [],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "恢复报告", format: "text", source: "text" },
      { key: "repaired", label: "是否已修复", format: "text", source: "json", path: ["repaired"], optional: true },
      { key: "repairedBytes", label: "修复后 PNG 字节", format: "bytes", source: "bytes", optional: true },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  run: (text, p) => {
    const buf = (p && p.rawBytes && p.rawBytes.length)
      ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
      : b64ToBytes(text);
    const r = formatPngRecoverReport(buf);
    if (r.fixed) {
      return {
        status: "ok",
        text: r.text,
        files: [{ name: "out.png", mime: "image/png", bytes: r.fixed }],
        bytes: r.fixed,
        json: { repaired: true, byteLength: r.fixed.length },
      };
    }
    if (!isPng(buf) || r.text.includes("爆破失败")) {
      return { status: "error", error: { code: "PNG_RECOVER_ERROR", message: r.text }, text: r.text };
    }
    return { status: "ok", text: r.text, json: { repaired: false, byteLength: buf.length } };
  },
  acceptsBytes: true,
});

// BMP 宽高修复（无 CRC，靠像素数据量反推）
register({
  id: "bmpSizeRecover",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: {"run":"recover"},
  tags: ["domain:analysis","data:image"], family: "bmp", familyLabel: "sizerecover",
  cat: "image",
  name: "BMP 宽高修复",
  desc: "检测 BMP 宽高与像素数据量不一致 + 反推真实宽高（BMP 无 CRC，用像素字节数整除 rowSize 反推；CTF 改 BMP 宽高藏图；输出报告与修复后文件）",
  params: [],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", label: "恢复报告", format: "text", source: "text" },
      { key: "repaired", label: "是否已修复", format: "text", source: "json", path: ["repaired"], optional: true },
      { key: "repairedBytes", label: "修复后 BMP 字节", format: "bytes", source: "bytes", optional: true },
      { key: "status", label: "状态", format: "text", source: "status" },
    ],
  },
  run: (text, p) => {
    const buf = (p && p.rawBytes && p.rawBytes.length)
      ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
      : b64ToBytes(text);
    const r = formatBmpRecoverReport(buf);
    if (r.fixed) {
      return {
        status: "ok",
        text: r.text,
        files: [{ name: "out.bmp", mime: "image/bmp", bytes: r.fixed }],
        bytes: r.fixed,
        json: { repaired: true, byteLength: r.fixed.length, candidates: r.candidates },
      };
    }
    if (!isBmp(buf) || r.text.includes("反推失败")) {
      return { status: "error", error: { code: "BMP_RECOVER_ERROR", message: r.text }, text: r.text };
    }
    return { status: "ok", text: r.text, json: { repaired: false, byteLength: buf.length } };
  },
  acceptsBytes: true,
});

// C7-C14 合并：jpegSizeRead/gifSizeRead 已被 imageStructUnified（analysis「图像结构分析(归一)」）
// 完整覆盖——它用同一 readJpegSize/readGifSize，输出字段一致且是超集。此处删 register
// 函数 readJpegSize/readGifSize + formatJpegSizeReport/formatGifSizeReport 保留（imageStructUnified
// 仍 import）。pngSizeRecover 不删：唯一产出「修复后文件」，imageStructUnified 只给宽高文字建议。

export { isPng, readPngSize, isPngTampered, recoverPngSize, applyPngSize, probePngIdat, applyPngSizeWithCrc, sortPngIdatCandidates, isBmp, readBmpSize, recoverBmpSize, recoverBmpSizeCandidates, applyBmpSize, readJpegSize, readGifSize, crc32 };

