/*
 * jpgSizeRecover.js — JPEG 宽高修复（cat:'image'）。
 *
 * 场景：CTF 经典「改高度藏图」的 JPEG 版 —— SOF 段声明的宽高被改小，
 * 查看器按声明值裁掉下方内容。JPEG 的 SOF 没有校验和（不像 PNG IHDR 有 CRC32），
 * 但基线（baseline，SOF0/SOF1）JPEG 的熵编码扫描数据里 MCU 个数是数得出来的：
 * 真实高度 = ceil(MCU 总数 / 每 MCU 行个数) × 8 × vmax（宽度通常未被篡改）。
 *
 * 两种模式：
 * - auto   自动：熵解码扫描数据只数不重建（DC 符号+幅度位 / AC run-size 到 EOB/ZRL），
 *          数出 MCU 总数反推真实高度并写回 SOF。渐进式（SOF2 等）多扫描不支持，提示切手动。
 * - manual 手动：直接把给定宽高写进 SOF（0 = 保持原值不改），用于渐进式或故意放大揭底。
 *
 * 格式依据：ITU-T T.81（ISO/IEC 10918-1）信息technology—连续色调静态图像数字压缩与编码
 * §B.2.2 帧头（SOF 分量采样因子 h/v）、§B.2.4.1 霍夫曼表规范（Annex C 的 maxcode/valptr
 * 解码法）、§B.2.3 扫描头、§F.1.2.3 MCU 内块序、§F.1.2.4 DC/AC 系数解码（S=0 无幅度位、
 * ZRL(0xF0) 跳 16 系数、EOB(0x00) 收束）、§B.1.1.5 字节填充（FF00 去填充）与
 * §B.2.1 重启间隔 DRI / RST0-7（FFD0-FFD7，重启边界丢 padding 位）。
 *
 * 输出形态对齐本项目 imagefix.js 的 pngSizeRecover/bmpSizeRecover（报告 + 修复后 base64）。
 * 输入约定：text 是 base64（可为 dataURL 前缀），或 p.rawBytes 直传 Uint8Array。
 *
 * 回归断言来源：参考实现 #[cfg(test)]「128×80 篡改 80→8 后数 MCU 恢复真高」思路，
 * 转写为本文件尾自检 IIFE（手构造的极小基线 JPEG，含灰度/采样因子/重启间隔/手动/非JPEG 边界）。
 */
import { register } from "./registry.js";
import { buildZipStore } from "./zipStore.js";

// ============ 通用工具（自包含） ============

function b64ToBytes(b64) {
  if (typeof b64 !== "string") throw new Error("需 base64 字符串输入");
  const comma = b64.indexOf(",");
  if (comma >= 0 && b64.slice(0, 5).toLowerCase().startsWith("data:")) b64 = b64.slice(comma + 1);
  b64 = b64.replace(/\s+/g, "");
  let bin;
  if (typeof atob === "function") bin = atob(b64);
  else if (typeof Buffer !== "undefined") bin = Buffer.from(b64, "base64").toString("binary");
  else throw new Error("无 atob/Buffer，无法解码 base64");
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  if (typeof btoa === "function") return btoa(bin);
  if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
  throw new Error("无 btoa/Buffer，无法编码 base64");
}

const u16be = (b, o) => ((b[o] << 8) + b[o + 1]) >>> 0;

// ============ 霍夫曼表（ITU-T T.81 Annex C 规范形态：mincode/maxcode/valptr） ============

class HuffTable {
  /** @param {number[]} counts 1..16 各长度码数（counts[0] 占位） @param {Uint8Array|number[]} symbols 符号表 */
  constructor(counts, symbols) {
    this.mincode = new Int32Array(17);
    this.maxcode = new Int32Array(17).fill(-1);
    this.valptr = new Int32Array(17);
    this.symbols = symbols;
    let code = 0, k = 0;
    for (let l = 1; l <= 16; l++) {
      if (counts[l] > 0) {
        this.valptr[l] = k;
        this.mincode[l] = code;
        code += counts[l];
        this.maxcode[l] = code - 1;
        k += counts[l];
      }
      code <<= 1;
    }
  }

  /** 从位读取器解码一个符号。位流尽头/未定义码 → undefined。 */
  decode(br) {
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      const bit = br.readBit();
      if (bit == null) return undefined;
      code = (code << 1) | bit;
      if (this.maxcode[l] >= 0 && code <= this.maxcode[l]) {
        return this.symbols[this.valptr[l] + (code - this.mincode[l])];
      }
    }
    return undefined;
  }
}

// ============ 位读取器（MSB-first，FF00 去填充，RST 重启） ============

class BitReader {
  constructor(data, start) {
    this.data = data;
    this.pos = start;
    this.cur = 0;
    this.bitsLeft = 0;
  }

  // 取下一个熵编码字节；遇真 marker（FF 且后随非 00）返回 null（pos 停在 FF）
  nextByte() {
    if (this.pos >= this.data.length) return null;
    const b = this.data[this.pos];
    if (b === 0xFF) {
      if (this.pos + 1 >= this.data.length) return null;
      const n = this.data[this.pos + 1];
      if (n === 0x00) { this.pos += 2; return 0xFF; } // 填充的 FF
      return null; // marker
    }
    this.pos++;
    return b;
  }

  readBit() {
    if (this.bitsLeft === 0) {
      const b = this.nextByte();
      if (b == null) return null;
      this.cur = b;
      this.bitsLeft = 8;
    }
    this.bitsLeft--;
    return (this.cur >> this.bitsLeft) & 1;
  }

  // 跳 n 个位（计数场景不关心值）
  skip(n) {
    for (let i = 0; i < n; i++) if (this.readBit() == null) return false;
    return true;
  }

  // 重启边界：丢 padding 位，跳过 FFD0-FFD7 标记
  restart() {
    this.bitsLeft = 0;
    while (this.pos + 1 < this.data.length
      && !(this.data[this.pos] === 0xFF && this.data[this.pos + 1] >= 0xD0 && this.data[this.pos + 1] <= 0xD7)) {
      this.pos++;
    }
    if (this.pos + 1 < this.data.length) { this.pos += 2; return true; }
    return false;
  }
}

// ============ JPEG 段解析（到 SOS 为止） ============

const SOF_MARKERS = [0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF];
const SOF_NAMES = {
  0xC0: "SOF0 基线", 0xC1: "SOF1 扩展顺序", 0xC2: "SOF2 渐进", 0xC3: "SOF3 无损",
  0xC5: "SOF5", 0xC6: "SOF6", 0xC7: "SOF7", 0xC9: "SOF9", 0xCA: "SOF10", 0xCB: "SOF11",
  0xCD: "SOF13", 0xCE: "SOF14", 0xCF: "SOF15",
};

/**
 * 解析 JPEG 头部：SOF（宽高/分量采样/是否基线）+ DHT（霍夫曼表）+ DRI + SOS（扫描分量）。
 * @returns {{sof:{off,height,width,comps:[{h,v}],baseline,name,precision,nc}, dht:Map, dri:number, scanComps:[{comp,td,ta}], scanStart:number}}
 */
function jpegParse(jpeg) {
  if (jpeg.length < 4 || jpeg[0] !== 0xFF || jpeg[1] !== 0xD8) {
    throw new Error("非 JPEG 文件（无 SOI FFD8）");
  }
  let o = 2;
  let sof = null;
  const dht = new Map(); // key "tc,th" → HuffTable
  let dri = 0;
  while (o + 1 < jpeg.length) {
    if (jpeg[o] !== 0xFF) { o++; continue; }
    const m = jpeg[o + 1];
    if (m === 0xFF) { o++; continue; }
    if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { o += 2; continue; }
    if (m === 0xD9) break; // EOI
    if (o + 4 > jpeg.length) break;
    const len = u16be(jpeg, o + 2);
    const segEnd = o + 2 + len;
    if (segEnd > jpeg.length) break;
    if (SOF_MARKERS.includes(m)) {
      const nc = jpeg[o + 9];
      const comps = [];
      for (let i = 0; i < nc; i++) {
        const c = o + 10 + i * 3;
        comps.push({ h: jpeg[c + 1] >> 4, v: jpeg[c + 1] & 0xF });
      }
      sof = {
        off: o,
        height: u16be(jpeg, o + 5),
        width: u16be(jpeg, o + 7),
        comps,
        baseline: m === 0xC0 || m === 0xC1,
        name: SOF_NAMES[m] || "SOF",
        precision: jpeg[o + 4],
        nc,
      };
    } else if (m === 0xC4) { // DHT（段内可含多张表）
      let p = o + 4;
      while (p < segEnd) {
        const tc = jpeg[p] >> 4, th = jpeg[p] & 0xF;
        const counts = [0];
        let tot = 0;
        for (let i = 1; i <= 16; i++) { counts.push(jpeg[p + i]); tot += jpeg[p + i]; }
        const syms = jpeg.slice(p + 17, p + 17 + tot);
        dht.set(tc + "," + th, new HuffTable(counts, syms));
        p += 17 + tot;
      }
    } else if (m === 0xDD) { // DRI
      dri = u16be(jpeg, o + 4);
    } else if (m === 0xDA) { // SOS
      if (!sof) throw new Error("SOS 出现在 SOF 之前，结构异常");
      const ns = jpeg[o + 4];
      const scanComps = [];
      for (let i = 0; i < ns; i++) {
        const c = o + 5 + i * 2;
        const id = jpeg[c];
        const comp = Math.min(Math.max(id - 1, 0), sof.comps.length - 1); // SOS 分量按 SOF 序映射
        scanComps.push({ comp, td: jpeg[c + 1] >> 4, ta: jpeg[c + 1] & 0xF });
      }
      return { sof, dht, dri, scanComps, scanStart: segEnd };
    }
    o = segEnd;
  }
  throw new Error("未找到扫描数据（SOS）");
}

// ============ 核心：数 MCU（基线扫描，只数不重建像素） ============

/**
 * 熵解码基线扫描，数出 MCU 总数 → 换算「满 MCU 行」对应的高度。
 * @returns {number|null} 真实高度（像素，向上取整到 MCU 高度）；数不出返回 null
 */
function countMcus(jpeg, p) {
  const table = (cls, id) => p.dht.get(cls + "," + id);
  const br = new BitReader(jpeg, p.scanStart);
  let mcu = 0;
  let sinceRst = 0;
  const hmax = Math.max(1, ...p.sof.comps.map((c) => c.h));
  const vmax = Math.max(1, ...p.sof.comps.map((c) => c.v));
  const mcuW = 8 * hmax;
  const mcusPerRow = Math.ceil(p.sof.width / Math.max(1, mcuW));
  if (mcusPerRow === 0) return null;
  // 防损坏数据死循环：上限与声明宽度解耦（原 mcusPerRow×200000 在宽度被篡改时会失真，
  // 真实 MCU 总数可能远大于按假宽度算出的行数）。
  const safety = 64 * 1024 * 1024;
  outer:
  for (;;) {
    for (const sc of p.scanComps) {
      const comp = p.sof.comps[sc.comp];
      const dc = table(0, sc.td);
      const ac = table(1, sc.ta);
      if (!dc || !ac) return null; // 缺表，数不下去
      for (let b = 0; b < comp.h * comp.v; b++) {
        // DC：一个符号 S → S 个幅度位（S=0 无幅度位）
        const s = dc.decode(br);
        if (s == null) break outer;
        if (s > 0 && !br.skip(s)) break outer;
        // AC：run/size 符号直到 EOB / ZRL / 63 系数满
        let k = 1;
        while (k < 64) {
          const rs = ac.decode(br);
          if (rs == null) break outer;
          const r = rs >> 4;
          const ss = rs & 0xF;
          if (ss === 0) {
            if (r === 15) { k += 16; continue; } // ZRL：跳 16 个全零系数
            break; // EOB
          }
          k += r;
          if (!br.skip(ss)) break outer;
          k++;
        }
      }
    }
    mcu++;
    sinceRst++;
    if (p.dri > 0 && sinceRst === p.dri) {
      sinceRst = 0;
      if (!br.restart()) break;
    }
    if (mcu > safety) break;
  }
  if (mcu === 0) return null;
  return mcu;
}

/**
 * MCU 几何：给定 MCU 总数与每行 MCU 数，换算满 MCU 行对应的高度（像素）。
 * @returns {number} 高度（向上取整到 MCU 高度）
 */
function mcuRowsToHeight(mcu, mcusPerRow, vmax) {
  const mcuRows = Math.ceil(mcu / mcusPerRow);
  return mcuRows * 8 * vmax;
}

/**
 * 宽度被篡改时枚举候选宽高：只保留「MCU 总数能被每行 MCU 数整除」的组合。
 * 判据是纯算术约束（无视觉假设），因此不会像启发式打分那样在边界样本上选错；
 * 代价是可能给出多个候选，由用户逐个验证。
 * @param {number} mcu MCU 总数
 * @param {number} mcuW MCU 宽度（8×hmax）
 * @param {number} mcuH MCU 高度（8×vmax）
 * @param {number} curW 声明宽度（用于排序）
 * @param {number} curH 声明高度（用于排序）
 * @returns {Array<{width:number,height:number,cols:number,rows:number}>}
 */
function enumerateJpegWidthCandidates(mcu, mcuW, mcuH, curW, curH) {
  const out = [];
  for (let cols = 1; cols <= mcu; cols++) {
    if (mcu % cols !== 0) continue;
    const rows = mcu / cols;
    const width = cols * mcuW;
    const height = rows * mcuH;
    if (width < 1 || width > 65535 || height < 1 || height > 65535) continue;
    out.push({ width, height, cols, rows });
  }
  // 排序：与声明尺寸的改动量小者优先（对数比避免大尺寸被过度惩罚）。
  // 仅用于排序可读性，不影响候选集合本身。
  const drift = (c) =>
    Math.abs(Math.log(c.width / Math.max(1, curW))) + Math.abs(Math.log(c.height / Math.max(1, curH)));
  out.sort((a, b) => drift(a) - drift(b));
  return out;
}

/** 把宽高写回 SOF 段（高 @off+5，宽 @off+7，均大端）。 */
function setJpegDims(buf, sofOff, w, h) {
  const out = new Uint8Array(buf);
  out[sofOff + 5] = (h >> 8) & 0xFF; out[sofOff + 6] = h & 0xFF;
  out[sofOff + 7] = (w >> 8) & 0xFF; out[sofOff + 8] = w & 0xFF;
  return out;
}

// ============ run（报告形态对齐 pngSizeRecover/bmpSizeRecover） ============

/**
 * jpgSizeRecover run：JPEG 宽高修复。
 * @param {string} text base64 JPEG（或空，配 p.rawBytes）
 * @param {object} p { rawBytes?, mode?("auto"|"manual"), width?, height? }
 * @returns {string} 多行报告（修复成功附修复后 base64）
 */
function jpgSizeRecoverRun(text, p) {
  const buf = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : b64ToBytes(text);
  const mode = (p && p.mode) || "auto";
  // 批量导出：宽度被篡改时把全部候选写回 SOF 并打成 ZIP（默认关闭，避免误产大包）。
  const exportAll = !!(p && p.exportAll);
  // 参数校验：非法值一律显式报错，不能静默夹取后当作用户要求的尺寸。
  // 静默夹取的危害：用户填 -5 想扫负区间、或填 99999 想扫大图，夹取成 0 / 65535
  // 后会得到一个「看起来跑成功了」的结果，但扫的根本不是用户要的区间。
  const readInt = (raw, name, { min, max }) => {
    if (raw === undefined || raw === null) return 0;
    const s = String(raw).trim();
    if (s === "") return 0;
    if (!/^-?\d+$/.test(s)) {
      throw new Error(`参数「${name}」必须是非负整数，收到「${raw}」（含小数点/字母/符号的值不接受）。`);
    }
    const v = Number(s);
    if (!Number.isSafeInteger(v)) {
      throw new Error(`参数「${name}」数值过大：${raw}。`);
    }
    if (v < 0) {
      throw new Error(`参数「${name}」不能为负数，收到 ${v}（尺寸与数量均不接受负值）。`);
    }
    if (v < min || v > max) {
      throw new Error(`参数「${name}」超出允许范围 ${min}~${max}，收到 ${v}。`);
    }
    return v;
  };
  // 只导出排序靠前的 N 个候选（0 = 全部）。排序口径见 enumerateJpegWidthCandidates。
  const topN = readInt(p && p.topN, "自动候选·只取前 N 个", { min: 0, max: 1000 });
  // 导出内容：auto = 整除候选，range = 只导范围爆破，both = 两者都导。
  // 默认 both——之前只有「范围爆破」一个开关时，ZIP 里会混进自动候选，
  // 用户以为「爆破出来的就是这些」，实际一半是整除候选。
  const exportScope = (p && p.exportScope) || "both";
  if (!["auto", "range", "both"].includes(exportScope)) {
    throw new Error(`参数「导出内容」只能是 auto / range / both，收到「${exportScope}」。`);
  }
  const wantAuto = exportScope === "auto" || exportScope === "both";
  const wantRange = exportScope === "range" || exportScope === "both";
  // 范围爆破：直接枚举 [rangeWMin, rangeWMax] × [rangeHMin, rangeHMax] 的每个宽高组合。
  // 整除候选覆盖不到真解时的兜底手段（misc35 真解 1000×504 满足整除，但真解
  // 未必总在候选集合内；MCU 计数也可能因编码器补齐而与真实尺寸错位）。
  // **每个维度都可留空**：留空 = 沿用声明值（只爆另一个维度）。
  // 四个框全空 = 不启用范围爆破。
  const rangeWMinIn = readInt(p && p.rangeWMin, "范围爆破·宽起", { min: 0, max: 65535 });
  const rangeWMaxIn = readInt(p && p.rangeWMax, "范围爆破·宽止", { min: 0, max: 65535 });
  const rangeHMinIn = readInt(p && p.rangeHMin, "范围爆破·高起", { min: 0, max: 65535 });
  const rangeHMaxIn = readInt(p && p.rangeHMax, "范围爆破·高止", { min: 0, max: 65535 });
  const rangeTouched = (rangeWMinIn | rangeWMaxIn | rangeHMinIn | rangeHMaxIn) !== 0;
  // 声明尺寸在 jpegParse 之后才有，故区间先记原始输入，解析后再补默认值。
  let rangeOn = false;
  let rangeWMin = 0, rangeWMax = 0, rangeHMin = 0, rangeHMax = 0;
  if (rangeTouched) {
    if (rangeWMaxIn && rangeWMinIn && rangeWMaxIn < rangeWMinIn) {
      throw new Error(`范围爆破：宽止(${rangeWMaxIn}) 小于 宽起(${rangeWMinIn})，区间为空。`);
    }
    if (rangeHMaxIn && rangeHMinIn && rangeHMaxIn < rangeHMinIn) {
      throw new Error(`范围爆破：高止(${rangeHMaxIn}) 小于 高起(${rangeHMinIn})，区间为空。`);
    }
    rangeOn = true;
  }
  if (rangeOn && !exportAll) {
    throw new Error("范围爆破需要先勾选「批量导出全部候选(ZIP)」——区间枚举的结果要靠 ZIP 交付。");
  }
  if (rangeOn && mode !== "auto") {
    throw new Error("范围爆破只在「自动」模式生效：手动模式直接输出单个指定尺寸，无需枚举。");
  }
  if (rangeTouched && !wantRange) {
    throw new Error(`已填范围爆破区间，但「导出内容」选的是「只导自动候选」——请改选「只导范围爆破」或「两者都导」。`);
  }
  // 体积护栏：每条候选 ≈ 原文件大小（只改 SOF 两个字段，熵数据原样复制）。
  // 实测（misc35，36 KB）buildZipStore 峰值 RSS ≈ ZIP 体积 × 2.4
  // （entries 副本 + chunks 分片 + 最终 out 各占一份），故按峰值内存反推 ZIP 上限。
  const RANGE_PEAK_BYTES = 512 * 1024 * 1024;
  const RANGE_MAX_BYTES = Math.floor(RANGE_PEAK_BYTES / 2.4);
  const RANGE_MAX_ENTRIES = 20000;
  // 体积先估后跑：超限直接报错，不让浏览器分配几十 GB 后静默崩溃。
  // 报错要给出「本文件最多能扫多少条」，否则用户只能盲目收窄。
  const assertRangeSize = () => {
    const nW = rangeWMax - rangeWMin + 1;
    const nH = rangeHMax - rangeHMin + 1;
    const plan = nW * nH;
    const est = plan * buf.length;
    if (plan > RANGE_MAX_ENTRIES || est > RANGE_MAX_BYTES) {
      const afford = Math.min(RANGE_MAX_ENTRIES, Math.floor(RANGE_MAX_BYTES / Math.max(1, buf.length)));
      const perW = Math.max(1, Math.floor(afford / nW));
      const hStop = rangeHMin + perW - 1;
      throw new Error(
        `范围爆破范围过大：${nW} × ${nH} = ${plan} 个组合，预计 ZIP ${(est / 1048576).toFixed(0)} MB`
        + `（上限 ${RANGE_MAX_ENTRIES} 条 / ${(RANGE_MAX_BYTES / 1048576).toFixed(0)} MB，峰值内存约 ${(RANGE_PEAK_BYTES / 1048576).toFixed(0)} MB）。`
        + `本文件 ${(buf.length / 1024).toFixed(1)} KB 最多可扫 ${afford} 条。`
        + (hStop <= rangeHMax
          ? `保持宽 ${rangeWMin}~${rangeWMax} 时，请把高收窄到 ${rangeHMin}~${hStop}。`
          : `请同比收窄宽高区间。`),
      );
    }
    return plan;
  };
  // 注意：非 JPEG 输入**必须抛错**（本文件末尾自检④写死了该契约），
  // 调用方（如 imageAnalysis 的拖入路径）自行 try/catch 判容器。
  const parsed = jpegParse(buf);
  const { sof, dri } = parsed;
  const hmax = Math.max(1, ...sof.comps.map((c) => c.h));
  const vmax = Math.max(1, ...sof.comps.map((c) => c.v));

  // 区间补默认值：留空的维度沿用声明值（只爆另一个维度）。
  if (rangeOn) {
    rangeWMin = rangeWMinIn || sof.width;
    rangeWMax = rangeWMaxIn || sof.width;
    rangeHMin = rangeHMinIn || sof.height;
    rangeHMax = rangeHMaxIn || sof.height;
    if (rangeWMin < 1 || rangeHMin < 1) {
      throw new Error(`范围爆破：宽起(${rangeWMin}) 与 高起(${rangeHMin}) 必须 ≥ 1（声明尺寸为 0 时请显式填写）。`);
    }
  }

  const lines = [];
  lines.push(`JPEG 宽高修复（模式：${mode === "manual" ? "手动" : "自动"}，文件 ${buf.length} 字节）`);
  lines.push(`${sof.name} @ 偏移 ${sof.off}：当前宽高 ${sof.width} × ${sof.height}（精度 ${sof.precision}bit，分量 ${sof.nc} 个，最大采样 ${hmax}×${vmax}${dri ? `，重启间隔 ${dri} MCU` : ""}）`);

  // 范围爆破产物：MCU 计数不可用时也能跑（区间穷举不依赖算术判据）。
  const exportRangeOnly = (reason) => {
    assertRangeSize();
    const entries = [];
    for (let w = rangeWMin; w <= rangeWMax; w++) {
      for (let h = rangeHMin; h <= rangeHMax; h++) {
        entries.push({
          name: `${String(entries.length + 1).padStart(4, "0")}_${w}x${h}_range.jpg`,
          bytes: setJpegDims(buf, sof.off, w, h),
        });
      }
    }
    entries.push({
      name: "README.txt",
      bytes: new TextEncoder().encode(
        `JPEG 宽高范围爆破导出\n`
        + `原文件: ${buf.length} 字节，声明 ${sof.width} × ${sof.height}\n`
        + `原因: ${reason}（无法按 MCU 整除枚举候选，改用区间穷举）\n`
        + `区间: 宽 ${rangeWMin}~${rangeWMax} × 高 ${rangeHMin}~${rangeHMax}，共 ${entries.length - 1} 条\n\n`
        + `文件名格式: 序号_宽x高_range.jpg\n`
        + `请逐个打开，找出内容可读（文字不扭曲、图像连贯）的那个即为真实尺寸。\n`,
      ),
    });
    const zip = buildZipStore(entries);
    lines.push("");
    lines.push(`已按范围爆破导出 ${entries.length - 1} 个候选到 jpeg_candidates.zip（含 README.txt 说明），点击下方按钮下载后逐个打开验证。`);
    return {
      status: "ok",
      text: lines.join("\n"),
      json: { widthSuspicious: false, rangeBruteForce: true },
      files: [{ name: "jpeg_candidates.zip", mime: "application/zip", bytes: zip }],
    };
  };

  if (mode === "manual") {
    // 0 = 不改（沿用声明值）；非法值显式报错，不静默夹取。
    let w = readInt(p && p.width, "宽(手动)", { min: 0, max: 65535 });
    let h = readInt(p && p.height, "高(手动)", { min: 0, max: 65535 });
    if (w === 0) w = sof.width;
    if (h === 0) h = sof.height;
    const fixed = setJpegDims(buf, sof.off, w, h);
    lines.push(`手动设置宽高 = ${w} × ${h}（原 ${sof.width} × ${sof.height}）。`);
    lines.push("");
    lines.push("修复后 base64（已写回 SOF）：");
    lines.push(bytesToB64(fixed));
    // 产物协议 2026-09-02：修复后的 JPEG 字节走 files 下载按钮，text 保留原报告 + base64 行（链式/复制兼容）。
    return { text: lines.join("\n"), files: [{ name: "out.jpg", mime: "image/jpeg", bytes: fixed }] };
  }

  // 自动：仅基线可数 MCU
  if (!sof.baseline) {
    lines.push(`当前是渐进式/非基线 JPEG（${sof.name}），自动数 MCU 不支持。`);
    lines.push("请切「手动」模式指定高度（把高度调大可显示被裁掉的隐藏内容）。");
    // 范围爆破不依赖 MCU 计数：渐进式同样可以穷举宽高区间写回 SOF。
    // 早退会让「填了区间却没结果」被误读成「区间内没有真解」。
    if (!rangeOn) return lines.join("\n");
    lines.push("");
    lines.push("已指定范围爆破：MCU 计数不可用，但仍按区间穷举导出（不依赖上面的结论）。");
    return exportRangeOnly("MCU 计数不可用（非基线 JPEG）");
  }

  const mcu = countMcus(buf, parsed);
  if (mcu == null) {
    lines.push("无法从扫描数据恢复高度（可能重启标记异常或编码非标准）。");
    lines.push("请切「手动」模式指定高度。");
    if (!rangeOn) return lines.join("\n");
    lines.push("");
    lines.push("已指定范围爆破：MCU 计数不可用，但仍按区间穷举导出（不依赖上面的结论）。");
    return exportRangeOnly("MCU 计数不可用（扫描数据异常）");
  }

  const mcuW = 8 * hmax;
  const mcuH = 8 * vmax;
  const mcusPerRow = Math.ceil(sof.width / Math.max(1, mcuW));
  const trueH = mcuRowsToHeight(mcu, mcusPerRow, vmax);

  // 整除校验：MCU 总数必须能被「每行 MCU 数」整除（最后一行允许不足一整行由编码器补齐，
  // 但补齐只会让总数**多于**理论值，不会出现非整数行）。除不尽 = 声明宽度不可信，
  // 此时按假宽度算出的高度没有任何意义 —— 这是「宽度被篡改」的唯一可靠信号。
  // 典型：misc35 声明 900×150，MCU 总数 7875 ÷ 113 = 69.69，除不尽。
  if (mcu % mcusPerRow !== 0) {
    lines.push(`MCU 总数 ${mcu}，按声明宽度 ${sof.width} 每行 ${mcusPerRow} 个 MCU → ${mcu} ÷ ${mcusPerRow} = ${(mcu / mcusPerRow).toFixed(2)}，除不尽。`);
    lines.push("⚠ 声明宽度不可信（宽度已被篡改），按该宽度反推的高度无意义。");
    const cands = enumerateJpegWidthCandidates(mcu, mcuW, mcuH, sof.width, sof.height);
    if (cands.length) {
      lines.push("");
      lines.push(`满足「MCU 总数整除每行 MCU 数」的候选宽高（共 ${cands.length} 个，按与声明尺寸的接近度排序）：`);
      for (const [idx, c] of cands.slice(0, 12).entries()) {
        lines.push(`  #${idx + 1}  ${c.width} × ${c.height}（每行 ${c.cols} MCU × ${c.rows} 行）`);
      }
      if (cands.length > 12) lines.push(`  …… 其余 ${cands.length - 12} 个已省略`);
      lines.push("");
      lines.push("请切「手动」模式填入上表中的宽高逐个验证（自动模式无法判定哪个候选是视觉上的真解）。");
    } else {
      lines.push("未找到合法的整除候选宽高（MCU 总数可能为损坏数据）。");
      lines.push("请切「手动」模式指定宽高。");
    }
    // widthSuspicious 供拖入路径（imageAnalysis）识别「检测到篡改但无可信产物」，
    // 产出纯报告卡而不是静默丢弃；files 缺省即不产出下载按钮。
    // 批量导出：把每个候选都写回 SOF 打成 ZIP，用户逐个打开看哪个是视觉真解，
    // 省去「手动模式填一次、下载一次、看一次」的重复劳动。
    const files = [];
    if (exportAll) {
      const entries = [];
      const seen = new Set();
      // ---- 统一体积预算：在生成任何副本之前估算全部条目数与总字节 ----
      // 原实现只在 range 分支检查（assertRangeSize），而 divisor 候选已先经
      // pushCand 复制完原图（setJpegDims）——预算超了才发现，内存已经占掉
      // （复核要求）。这里把两类来源一并估算，超限即报错，不分配任何 entries。
      const planDivisor = wantAuto ? (topN > 0 ? Math.min(topN, cands.length) : cands.length) : 0;
      const planRange = rangeOn ? (rangeWMax - rangeWMin + 1) * (rangeHMax - rangeHMin + 1) : 0;
      const planTotal = planDivisor + planRange;
      // seen 去重会略减条目，故这是上界估计；按上界拦是安全的。
      const estTotal = planTotal * buf.length;
      if (planTotal > RANGE_MAX_ENTRIES || estTotal > RANGE_MAX_BYTES) {
        const afford = Math.min(RANGE_MAX_ENTRIES, Math.floor(RANGE_MAX_BYTES / Math.max(1, buf.length)));
        const parts = [];
        if (planDivisor) parts.push(`整除候选 ${planDivisor}`);
        if (planRange) parts.push(`范围爆破 ${planRange}`);
        // 给出可直接照抄的收窄区间，否则用户只能盲目试。
        let advice = "请收窄范围爆破区间，或用「只取前 N 个」截断整除候选。";
        if (rangeOn) {
          const nW = rangeWMax - rangeWMin + 1;
          const perW = Math.max(1, Math.floor(afford / nW));
          const hStop = rangeHMin + perW - 1;
          advice = hStop <= rangeHMax
            ? `保持宽 ${rangeWMin}~${rangeWMax} 时，请把高收窄到 ${rangeHMin}~${hStop}。`
            : `请同比收窄宽高区间。`;
        }
        throw new Error(
          `导出总量过大：${parts.join(" + ")} = ${planTotal} 条，预计 ZIP ${(estTotal / 1048576).toFixed(0)} MB`
          + `（上限 ${RANGE_MAX_ENTRIES} 条 / ${(RANGE_MAX_BYTES / 1048576).toFixed(0)} MB，峰值内存约 ${(RANGE_PEAK_BYTES / 1048576).toFixed(0)} MB）。`
          + `本文件 ${(buf.length / 1024).toFixed(1)} KB 最多可导出 ${afford} 条。`
          + advice,
        );
      }
      const pushCand = (w, h, tag) => {
        if (w < 1 || h < 1 || w > 65535 || h > 65535) return;
        const key = `${w}x${h}`;
        if (seen.has(key)) return;
        seen.add(key);
        entries.push({
          name: `${String(entries.length + 1).padStart(4, "0")}_${w}x${h}_${tag}.jpg`,
          bytes: setJpegDims(buf, sof.off, w, h),
        });
      };
      // 排序即「与声明尺寸的改动量」由小到大；topN 取前若干个。
      // 注意：这是启发式排序而非概率，不保证真解在 topN 内（misc36 类尾部填充样本
      // 的真解根本不在候选集合里，topN 再大也取不到）。
      // range 不受 topN 影响——它是用户明确指向的区间，截断会直接丢掉真解。
      // exportScope=range 时不导自动候选：用户明确只要范围爆破的结果。
      if (wantAuto) {
        const picked = topN > 0 ? cands.slice(0, topN) : cands;
        for (const c of picked) pushCand(c.width, c.height, "divisor");
      }
      const divisorN = entries.length;
      if (rangeOn) {
        for (let w = rangeWMin; w <= rangeWMax; w++) {
          for (let h = rangeHMin; h <= rangeHMax; h++) pushCand(w, h, "range");
        }
      }
      if (entries.length) {
        entries.push({
          name: "README.txt",
          bytes: new TextEncoder().encode(
            `JPEG 宽高候选批量导出\n`
            + `原文件: ${buf.length} 字节，声明 ${sof.width} × ${sof.height}\n`
            + `MCU 总数: ${mcu}（每行 ${mcusPerRow} 个 MCU，除不尽 → 宽度已被篡改）\n`
          + `导出内容: ${{ auto: "只导自动候选", range: "只导范围爆破", both: "自动候选 + 范围爆破" }[exportScope]}\n`
            + `候选总数: ${cands.length}，本次导出: ${entries.length - 1}`
            + `（divisor ${divisorN} / range ${entries.length - 1 - divisorN}）`
            + (topN > 0 ? `，约数候选按与声明尺寸的改动量由小到大取前 ${topN} 个` : "")
            + `\n\n`
            + `文件名格式: 序号_宽x高_来源.jpg\n`
            + `  divisor — MCU 总数能整除每行 MCU 数\n`
            + `  range   — 指定宽高区间穷举（不做任何筛选）\n\n`
            + `请逐个打开，找出内容可读（文字不扭曲、图像连贯）的那个即为真实尺寸。\n`
            + `注意：候选仅满足「MCU 总数能整除每行 MCU 数」的算术约束，不保证是视觉真解。\n`
            + `排序是启发式（与声明尺寸的改动量），不是概率——topN 靠前的候选同样不保证正确。\n`,
          ),
        });
        const zip = buildZipStore(entries);
        files.push({ name: "jpeg_candidates.zip", mime: "application/zip", bytes: zip });
        lines.push("");
        lines.push(
          `已批量导出 ${entries.length - 1} 个候选到 jpeg_candidates.zip`
          + `（divisor ${divisorN} / range ${entries.length - 1 - divisorN}，含 README.txt 说明），`
          + `点击下方按钮下载后逐个打开验证。`,
        );
      } else {
        // 勾了导出却无候选：必须说明原因，否则等于骗用户「导出过了」。
        lines.push("");
        lines.push("⚠ 已勾选「批量导出」但没有任何候选可导出，未生成 ZIP：MCU 总数在合法范围内没有约数，且未填「范围爆破」区间。");
        lines.push("   建议：填「范围爆破」的宽起/宽止/高起/高止直接穷举指定区间。");
      }
    } else if (cands.length) {
      lines.push("");
      lines.push("💡 勾选参数「批量导出全部候选(ZIP)」可一次导出全部候选到 ZIP，省去逐个手动试。");
    }
    return {
      status: "ok",
      text: lines.join("\n"),
      json: { widthSuspicious: true, mcuTotal: mcu, mcusPerRow, candidates: cands },
      ...(files.length ? { files } : {}),
    };
  }

  if (trueH === sof.height) {
    lines.push(`高度 ${sof.height} 与扫描数据一致（${sof.width} × ${sof.height}），无需修复。`);
    // 范围爆破是显式兜底：MCU 校验未见篡改也照跑，否则「填了区间却没结果」
    // 会被误读成「区间内没有真解」，而真相是压根没扫。
    if (!rangeOn) return lines.join("\n");
    lines.push("");
    lines.push("已指定范围爆破：MCU 校验未见篡改，但仍按区间穷举导出（不依赖上面的结论）。");
    return exportRangeOnly("MCU 校验未见篡改（高度与扫描数据一致）");
  }
  const fixed = setJpegDims(buf, sof.off, sof.width, trueH);
  lines.push(`按扫描数据恢复：真实高度 ${trueH}（原记录 ${sof.height}，宽度 ${sof.width} 不变）。`);
  lines.push("（真实高度按 MCU 块对齐向上取整，末尾多余数行通常为纯色填充，属正常。）");
  // 宽度可信、高度已自动恢复：这是「算术上已定解」的路径，默认直接给修复后单图。
  // 但用户显式要求范围爆破时仍要跑——真解未必唯一（例如隐藏块藏在更靠下的行），
  // 静默跳过等于替用户下结论。
  if (rangeOn) {
    lines.push("");
    lines.push("已指定范围爆破：高度已按 MCU 恢复，但仍按区间穷举导出（不依赖上面的结论）。");
    return exportRangeOnly("高度已按 MCU 恢复（宽度可信），区间穷举用于交叉验证");
  }
  lines.push("");
  lines.push("修复后 base64（已写回 SOF 高度）：");
  lines.push(bytesToB64(fixed));
  // 产物协议 2026-09-02：修复后的 JPEG 字节走 files 下载按钮，text 保留原报告 + base64 行（链式/复制兼容）。
  return { text: lines.join("\n"), files: [{ name: "out.jpg", mime: "image/jpeg", bytes: fixed }] };
}

// ============ 自检用手造极小基线 JPEG（手写熵编码，不依赖外部编码器） ============

/**
 * 手造极小基线 JPEG：灰度，1×1 采样，DQT 全 1；DC 表单符号类别 0（1bit 码 '0'），
 * AC 表单符号 EOB（1bit 码 '0'）→ 每块恰好 2 bit。
 * @param {number} w 宽 @param {number} h 高 @param {number} mcuCount 需要编码的 MCU 总数
 *   （扫描数据按每 MCU 2bit 打包，调用方保证与 w×h 匹配且能整字节对齐）
 */
function makeBaselineJpeg(w, h, mcuCount) {
  const parts = [];
  const push = (...bs) => { for (const b of bs) parts.push(b & 0xFF); };
  const pushU16 = (v) => push((v >> 8) & 0xFF, v & 0xFF);
  const seg = (marker, bodyLen) => { push(0xFF, marker); pushU16(bodyLen + 2); };

  push(0xFF, 0xD8); // SOI
  seg(0xDB, 1 + 64); push(0x00); for (let i = 0; i < 64; i++) push(0x01); // DQT
  seg(0xC0, 6 + 3); // SOF0：body = P(1)+H(2)+W(2)+nc(1) + 3/分量 = 9（nc=1；段长=8+3×nc）
  push(0x08); pushU16(h); pushU16(w); push(0x01);
  push(0x01, 0x11, 0x00); // 分量 id=1 采样1×1 量化表0
  // DHT：DC0（counts[1]=1，符号0）+ AC0（counts[1]=1，符号0x00 EOB）
  seg(0xC4, (1 + 16 + 1) * 2);
  push(0x00); push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); push(0x00); // DC
  push(0x10); push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); push(0x00); // AC EOB
  seg(0xDA, 6); // SOS：body = ns(1) + 2×ns + 3 = 6（ns=1）
  push(0x01); push(0x01, 0x00); push(0x00, 0x3F, 0x00);
  // 扫描：mcuCount × 2bit 全 0（每块 DC类别0 + AC EOB），整字节对齐由调用方保证
  const totalBits = mcuCount * 2;
  if (totalBits % 8 !== 0) throw new Error("测试构造需 MCU 数 ×2bit 整字节对齐");
  for (let i = 0; i < totalBits / 8; i++) push(0x00);
  push(0xFF, 0xD9); // EOI
  return new Uint8Array(parts);
}

/** 篡改 SOF 高度（CTF 改高度手法：只改声明不动扫描）。 */
function tamperHeight(jpeg, fakeH) {
  const out = new Uint8Array(jpeg);
  const sofOff = jpegParse(jpeg).sof.off;
  out[sofOff + 5] = (fakeH >> 8) & 0xFF; out[sofOff + 6] = fakeH & 0xFF;
  return out;
}

// ============ 加载期自检（import 即跑） ============

(() => {
  // 产物协议 2026-09-02：run 可返回 { text, files }，自检统一取 text；
  // 产物字节优先从 files[0].bytes 拿（旧字符串路径仅兜底兼容）。
  const asText = (o) => (typeof o === "string" ? o : o.text);
  const asBytes = (o) => (o && o.files && o.files[0] && o.files[0].bytes instanceof Uint8Array)
    ? o.files[0].bytes
    : (typeof o === "string" ? b64ToBytes(o.split("\n").pop()) : null);

  // ① 主路径：8×32（4 MCU）篡改高 32→8，自动数 MCU 恢复 32
  let jpg = makeBaselineJpeg(8, 32, 4);
  let out = jpgSizeRecoverRun("", { rawBytes: tamperHeight(jpg, 8), mode: "auto" });
  if (!asText(out).includes("真实高度 32") || !asText(out).includes("原记录 8")) throw new Error(`jpgSizeRecover 自检①失败：\n${asText(out)}`);

  // ② 未篡改：高度与扫描数据一致
  out = jpgSizeRecoverRun("", { rawBytes: makeBaselineJpeg(8, 32, 4), mode: "auto" });
  if (!out.includes("无需修复")) throw new Error(`jpgSizeRecover 自检②失败：\n${out}`);

  // ③ 手动模式：写高 64（宽 0 不改）
  out = jpgSizeRecoverRun("", { rawBytes: makeBaselineJpeg(8, 32, 4), mode: "manual", width: 0, height: 64 });
  const redone = asBytes(out);
  const reparsed = jpegParse(redone);
  if (reparsed.sof.height !== 64 || reparsed.sof.width !== 8) throw new Error(`jpgSizeRecover 自检③失败：${reparsed.sof.width}×${reparsed.sof.height}`);

  // ④ 非 JPEG 报错
  let threw = false;
  try { jpgSizeRecoverRun("", { rawBytes: new Uint8Array([0x89, 0x50, 0x4E, 0x47]) }); }
  catch { threw = true; }
  if (!threw) throw new Error("jpgSizeRecover 自检④失败：非 JPEG 未报错");

  // ⑤ 多 MCU 行：16×16 → mcusPerRow=2，4 MCU → 2 行 → 真高 16；篡改 16→8 应恢复 16
  jpg = makeBaselineJpeg(16, 16, 4); // 每 MCU 行 2 个，2 行共 4 MCU（每字节 4 MCU？——2bit/MCU，4MCU=1 字节）
  out = jpgSizeRecoverRun("", { rawBytes: tamperHeight(jpg, 8), mode: "auto" });
  if (!asText(out).includes("真实高度 16")) throw new Error(`jpgSizeRecover 自检⑤失败：\n${asText(out)}`);

  // ⑥ 采样因子路径：2 分量（0x21 采样 + 0x11），每 MCU 3 块 6bit
  //   W=64 → mcusPerRow = ceil(64/16) = 4，H=8 → 1 行 4 MCU = 24bit = 3 字节
  const multi = (() => {
    const parts = [];
    const push = (...bs) => { for (const b of bs) parts.push(b & 0xFF); };
    const pushU16 = (v) => push((v >> 8) & 0xFF, v & 0xFF);
    const seg = (marker, bodyLen) => { push(0xFF, marker); pushU16(bodyLen + 2); };
    push(0xFF, 0xD8);
    seg(0xDB, 1 + 64); push(0x00); for (let i = 0; i < 64; i++) push(0x01);
    seg(0xC0, 6 + 3 * 2); // SOF0：body = 6 + 3×2 = 12（nc=2）
    push(0x08); pushU16(8); pushU16(64); push(0x02);
    push(0x01, 0x21, 0x00); // 分量1：h=2 v=1
    push(0x02, 0x11, 0x00); // 分量2：1×1
    seg(0xC4, (1 + 16 + 1) * 2);
    push(0x00); push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); push(0x00);
    push(0x10); push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); push(0x00);
    seg(0xDA, 8); // SOS：body = 1 + 2×2 + 3 = 8（ns=2）
    push(0x02); push(0x01, 0x00); push(0x02, 0x00); push(0x00, 0x3F, 0x00);
    // 每 MCU：分量1 两块 + 分量2 一块 = 3 块 ×2bit = 6bit；4 MCU = 24bit = 3 字节
    push(0x00, 0x00, 0x00);
    push(0xFF, 0xD9);
    return new Uint8Array(parts);
  })();
  out = jpgSizeRecoverRun("", { rawBytes: multi, mode: "auto" });
  if (!out.includes("无需修复") || !out.includes("64 × 8")) throw new Error(`jpgSizeRecover 自检⑥失败：\n${out}`);

  // ⑦ 渐进式（SOF2）：自动拒绝并提示手动
  const prog = (() => {
    const base = makeBaselineJpeg(8, 32, 4);
    const outB = new Uint8Array(base);
    const sofOff = jpegParse(base).sof.off;
    outB[sofOff + 1] = 0xC2; // SOF0 → SOF2
    return outB;
  })();
  out = jpgSizeRecoverRun("", { rawBytes: prog, mode: "auto" });
  if (!out.includes("渐进式") || !out.includes("手动")) throw new Error(`jpgSizeRecover 自检⑦失败：\n${out}`);

  // ⑧ FF00 去填充路径：扫描数据里塞一个字节 0xFF 需写成 FF00。
  //   构造：8×40（5 MCU，10bit 数据流手动混入 stuffed FF）——直接手工拼扫描段：
  //   bits: 00 00 00 00 00（5 MCU 各 '00'）= 10 bit + pad111111 → 字节 0x00 0x3F。
  //   把 0x3F 换成含 FF 的：改用「每 MCU 2bit」，第 9-16 bit 造 FF00 不可行（全 0 码流），
  //   此处改为验证 BitReader 层：读 stuffed FF00 应得 0xFF 且不停。
  const br = new BitReader(new Uint8Array([0xFF, 0x00, 0xFF, 0x00, 0xFF, 0xD9]), 0);
  const byte1 = br.nextByte();
  const byte2 = br.nextByte();
  const byte3 = br.nextByte();
  if (byte1 !== 0xFF || byte2 !== 0xFF || byte3 !== null) {
    throw new Error(`jpgSizeRecover 自检⑧失败：FF00 去填充 ${byte1},${byte2},${byte3}`);
  }

  // ⑨ 重启间隔路径：DRI=2，8×24（3 MCU），2 MCU 后 FFD0
  const rst = (() => {
    const parts = [];
    const push = (...bs) => { for (const b of bs) parts.push(b & 0xFF); };
    const pushU16 = (v) => push((v >> 8) & 0xFF, v & 0xFF);
    const seg = (marker, bodyLen) => { push(0xFF, marker); pushU16(bodyLen + 2); };
    push(0xFF, 0xD8);
    seg(0xDB, 1 + 64); push(0x00); for (let i = 0; i < 64; i++) push(0x01);
    seg(0xC0, 6 + 3); // SOF0：body = 9（nc=1）
    push(0x08); pushU16(24); pushU16(8); push(0x01); push(0x01, 0x11, 0x00);
    seg(0xC4, (1 + 16 + 1) * 2);
    push(0x00); push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); push(0x00);
    push(0x10); push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); push(0x00);
    seg(0xDD, 2); pushU16(2); // DRI = 2 MCU
    seg(0xDA, 6); // SOS：body = 1 + 2×1 + 3 = 6（ns=1）
    push(0x01); push(0x01, 0x00); push(0x00, 0x3F, 0x00);
    push(0x00); // MCU1+MCU2（4bit + 4bit padding）
    push(0xFF, 0xD0); // RST0
    push(0x3F); // MCU3（2bit '00' + 6bit pad '1'，T.81 规定补 1 → 解码器不会把 padding 误读为新 MCU）
    push(0xFF, 0xD9);
    return new Uint8Array(parts);
  })();
  const parsedRst = jpegParse(rst);
  const mcuRst = countMcus(rst, parsedRst);
  const vmaxRst = Math.max(1, ...parsedRst.sof.comps.map((c) => c.v));
  const hRst = mcuRst == null ? null
    : mcuRowsToHeight(mcuRst, Math.ceil(parsedRst.sof.width / (8 * Math.max(1, ...parsedRst.sof.comps.map((c) => c.h)))), vmaxRst);
  if (hRst !== 24) throw new Error(`jpgSizeRecover 自检⑨失败：DRI 路径真高 ${hRst}（期望 24）`);
})();

// ============ register ============

register({
  id: "jpgSizeRecover",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: {"run":"recover"},
  tags: ["domain:analysis","data:image"], family: "jpeg", familyLabel: "sizerecover", cat: "image", name: "JPEG 宽高修复",
  desc: "基线 JPEG 数 MCU 反推真实高度（SOF 无校验和，熵解码扫描数据数块即得；CTF 改高度藏图的 JPEG 版）+ 手动强制宽高，输出修复后 base64",
  params: [
    { key: "mode", label: "模式", type: "select", default: "auto",
      options: [
        { value: "auto", label: "自动（数 MCU 恢复高度）" },
        { value: "manual", label: "手动（强制宽高）" },
      ] },
    { key: "width", label: "宽(手动,0=不改)", type: "number", default: 0, placeholder: "仅手动模式生效" },
    { key: "height", label: "高(手动,0=不改)", type: "number", default: 0, placeholder: "仅手动模式生效" },
    { key: "exportAll", label: "批量导出全部候选(ZIP)", type: "bool", default: false },
    // 导出内容：决定 ZIP 里装什么。默认「两者都导」——但只想看爆破结果时
    // 选「只导范围爆破」，避免自动候选混进来让人误判。
    { key: "exportScope", label: "导出内容", type: "select", default: "both",
      options: [
        { value: "both", label: "自动候选 + 范围爆破" },
        { value: "range", label: "只导范围爆破" },
        { value: "auto", label: "只导自动候选" },
      ], visibleWhen: { exportAll: true } },
    // 自动候选子参数：只在「导出内容」含自动候选时显示。
    { key: "topN", label: "自动候选·只取前 N 个(0=全部)", type: "number", default: 0, placeholder: "按与声明尺寸的改动量由小到大", visibleWhen: { exportAll: true, exportScope: ["auto", "both"] } },
    // 范围爆破：整除候选覆盖不到真解时的兜底穷举。
    // **每个框都可留空**——留空表示沿用声明值，只穷举另一个维度。
    { key: "rangeWMin", label: "范围爆破·宽起(空=沿用声明宽)", type: "number", default: 0, placeholder: "留空 = 沿用声明宽", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
    { key: "rangeWMax", label: "范围爆破·宽止(空=沿用声明宽)", type: "number", default: 0, placeholder: "留空 = 沿用声明宽", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
    { key: "rangeHMin", label: "范围爆破·高起(空=沿用声明高)", type: "number", default: 0, placeholder: "留空 = 沿用声明高", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
    { key: "rangeHMax", label: "范围爆破·高止(空=沿用声明高)", type: "number", default: 0, placeholder: "留空 = 沿用声明高", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
  ],
  run: jpgSizeRecoverRun,
  acceptsBytes: true,
});

export {
  jpgSizeRecoverRun,
  jpegParse,
  countMcus,
  mcuRowsToHeight,
  enumerateJpegWidthCandidates,
  HuffTable,
  BitReader,
  makeBaselineJpeg, // 供回归脚本构造已知结构的测试 JPEG
};
