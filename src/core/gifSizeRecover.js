/*
 * gifSizeRecover.js — GIF 宽高异常检测（cat:'image'）。
 *
 * 场景：CTF 经典「改尺寸藏图」的 GIF 版。GIF 的逻辑屏幕描述符与图像描述符
 * 都没有校验和（不像 PNG IHDR 有 CRC32），只看头字段无法判断宽高是否被改。
 * 但 LZW 像素流是物理约束：解出的像素总数必须等于 帧宽 × 帧高。
 * 两者不等 = 声明尺寸不可信（出题人改了头字段，或往流里塞了额外像素）。
 *
 * 为什么只「检测 + 报告」而不自动定解：
 * 实测 misc36（ctfshow）LZW 实解 243000 像素，声明 900×150（135000）。
 * 真解 940×250（235000）并不是 243000 的约数 —— 多出的 8000 像素是尾部全白填充。
 * 即「真实宽高」不满足 n % w === 0，任何基于整除的自动定解都会给出错误答案
 * （n 的约数里 972×250 恰好整除，但它渲染出的内容是扭曲的）。
 * 因此本算子定位为「发现异常 + 列出整除候选供人工验证」，自动模式下绝不
 * 断言唯一解；需要确定尺寸时用 manual 模式（强制写回头字段）。
 *
 * 格式依据：GIF89a 规范（CompuServe）——逻辑屏幕描述符（宽/高小端 u16）、
 * 图像描述符 0x2C（left/top/width/height 小端 u16 + packed）、局部色彩表、
 * LZW 最小码长 1 字节 + sub-block 数据链（0x00 终止）。
 * LZW 解码复用 compressExt2.js 的 lzwDecodeGif（已与真实 GIF 逐像素对拍）。
 *
 * 零外发：纯本地字节计算。
 */
import { register } from "./registry.js";
import { lzwDecodeGif } from "./compressExt2.js";
import { buildZipStore } from "./zipStore.js";

// ============================================================
// base64 ↔ bytes 工具
// ============================================================
function b64ToBytes(s) {
  if (typeof s !== "string") throw new Error("需 base64 字符串输入");
  const comma = s.indexOf(",");
  if (comma >= 0 && s.slice(0, 5).toLowerCase().startsWith("data:")) s = s.slice(comma + 1);
  s = s.replace(/\s+/g, "");
  let bin;
  if (typeof atob === "function") bin = atob(s);
  else if (typeof Buffer !== "undefined") bin = Buffer.from(s, "base64").toString("binary");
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

const u16le = (b, o) => (b[o] | (b[o + 1] << 8)) >>> 0;

// LZW 解码单帧的输出上限：GIF 最大 65535×65535，但实测用途只需判定
// 「像素数是否等于声明值」。超过此值直接判「不可用」而不是解到底，
// 避免损坏/恶意流撑爆内存（与 imagefix 的 PROBE_MAX_INFLATE 同口径）。
const PROBE_MAX_PIXELS = 64 * 1024 * 1024;

function isGif(buf) {
  return buf && buf.length >= 13
    && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46; // "GIF"
}

/**
 * 解析 GIF 容器：逻辑屏幕 + 各帧描述符 + LZW 数据块。
 * @param {Uint8Array} buf
 * @returns {{version:string,screenWidth:number,screenHeight:number,frames:Array}|null} 非 GIF 返回 null
 */
function parseGif(buf) {
  if (!isGif(buf)) return null;
  const version = String.fromCharCode(buf[3], buf[4], buf[5]);
  const screenWidth = u16le(buf, 6);
  const screenHeight = u16le(buf, 8);
  const packed = buf[10];
  const hasGlobal = (packed & 0x80) !== 0;
  const globalSize = hasGlobal ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
  let i = 13 + globalSize;
  const frames = [];
  while (i < buf.length) {
    const b = buf[i];
    if (b === 0x3B) break; // trailer
    if (b === 0x21) { // 扩展块：0x21 + label + sub-blocks
      i += 2;
      while (i < buf.length && buf[i] !== 0x00) i += 1 + buf[i];
      i++;
      continue;
    }
    if (b === 0x2C) { // 图像描述符
      if (i + 10 > buf.length) break;
      const left = u16le(buf, i + 1);
      const top = u16le(buf, i + 3);
      const width = u16le(buf, i + 5);
      const height = u16le(buf, i + 7);
      const localPacked = buf[i + 9];
      const hasLocal = (localPacked & 0x80) !== 0;
      const localSize = hasLocal ? 3 * (1 << ((localPacked & 0x07) + 1)) : 0;
      let j = i + 10 + localSize;
      if (j >= buf.length) break;
      const minCodeSize = buf[j];
      j++;
      const parts = [];
      while (j < buf.length && buf[j] !== 0x00) {
        const len = buf[j];
        parts.push(buf.subarray(j + 1, j + 1 + len));
        j += 1 + len;
      }
      j++;
      let total = 0;
      for (const p of parts) total += p.length;
      const data = new Uint8Array(total);
      let o = 0;
      for (const p of parts) { data.set(p, o); o += p.length; }
      frames.push({ left, top, width, height, minCodeSize, data, interlace: (localPacked & 0x40) !== 0 });
      i = j;
      continue;
    }
    i++;
  }
  return { version, screenWidth, screenHeight, frames };
}

/**
 * 枚举「像素总数能被宽度整除」的候选宽高。
 * 仅作参考列表：真实宽高可能不是 n 的约数（尾部填充 / 隐藏块），故不可据此自动定解。
 * @returns {Array<{width:number,height:number}>}
 */
function enumerateGifWidthCandidates(n, curW, curH, MAX = 8192) {
  const out = [];
  for (let w = 1; w <= Math.min(n, MAX); w++) {
    if (n % w !== 0) continue;
    const h = n / w;
    if (h < 1 || h > 65535) continue;
    out.push({ width: w, height: h });
  }
  const drift = (c) =>
    Math.abs(Math.log(c.width / Math.max(1, curW))) + Math.abs(Math.log(c.height / Math.max(1, curH)));
  out.sort((a, b) => drift(a) - drift(b));
  return out;
}

/** 把宽高写回逻辑屏幕描述符（offset 6/8）与首帧图像描述符（小端 u16）。 */
function applyGifSize(buf, g, width, height) {
  const out = new Uint8Array(buf);
  out[6] = width & 0xFF; out[7] = (width >>> 8) & 0xFF;
  out[8] = height & 0xFF; out[9] = (height >>> 8) & 0xFF;
  // 帧描述符位置需重扫（前面可能有扩展块与全局色彩表）
  const packed = out[10];
  let i = 13 + ((packed & 0x80) ? 3 * (1 << ((packed & 0x07) + 1)) : 0);
  while (i < out.length) {
    const b = out[i];
    if (b === 0x3B) break;
    if (b === 0x21) {
      i += 2;
      while (i < out.length && out[i] !== 0x00) i += 1 + out[i];
      i++;
      continue;
    }
    if (b === 0x2C) {
      out[i + 5] = width & 0xFF; out[i + 6] = (width >>> 8) & 0xFF;
      out[i + 7] = height & 0xFF; out[i + 8] = (height >>> 8) & 0xFF;
      break; // 只改首帧
    }
    i++;
  }
  return out;
}

/**
 * gifSizeRecover run：GIF 宽高异常检测。
 * @param {string} text base64 GIF（或空，配 p.rawBytes）
 * @param {object} p { rawBytes?, mode?("auto"|"manual"), width?, height? }
 * @returns {string|object} auto 返回报告；manual 返回 { text, files }
 */
function gifSizeRecoverRun(text, p) {
  const buf = (p && p.rawBytes && p.rawBytes.length)
    ? (p.rawBytes instanceof Uint8Array ? p.rawBytes : new Uint8Array(p.rawBytes))
    : b64ToBytes(text);
  const mode = (p && p.mode) || "auto";
  // 批量导出：把全部候选写回头字段并打成 ZIP（默认关闭，避免误产大包）。
  const exportAll = !!(p && p.exportAll);
  // 参数校验：非法值一律显式报错，不能静默夹取后当作用户要求的尺寸。
  // 静默夹取的危害：用户填 -5 想扫负区间、或填 99999 想扫大图，夹取成 0 / 65535
  // 后会得到一个「看起来跑成功了」的结果，但扫的根本不是用户要的区间。
  const readInt = (raw, name, { min, max, allowEmpty = false }) => {
    if (raw === undefined || raw === null || raw === "") {
      if (allowEmpty) return 0;
      return 0;
    }
    const s = String(raw).trim();
    if (s === "") return allowEmpty ? 0 : 0;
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
  // 只导出排序靠前的 N 个候选（0 = 全部）。排序口径见 enumerateGifWidthCandidates。
  const topN = readInt(p && p.topN, "自动候选·只取前 N 个", { min: 0, max: 1000 });
  // 非约数型真解的宽度扫描中心与半径（见下方 scanW）。
  // 0 = 不扫描；仅 exportAll 时生效。
  const scanWidth = readInt(p && p.scanWidth, "自动候选·补扫宽度中心", { min: 0, max: 65535 });
  const scanRadius = readInt(p && p.scanRadius, "自动候选·补扫半径", { min: 0, max: 200 });
  // 导出内容：auto = 整除候选 + 补扫，range = 只导范围爆破，both = 两者都导。
  // 默认 both——之前只有「范围爆破」一个开关时，ZIP 里会混进自动候选，
  // 用户以为「爆破出来的就是这些」，实际一半是整除候选。
  const exportScope = (p && p.exportScope) || "both";
  if (!["auto", "range", "both"].includes(exportScope)) {
    throw new Error(`参数「导出内容」只能是 auto / range / both，收到「${exportScope}」。`);
  }
  const wantAuto = exportScope === "auto" || exportScope === "both";
  const wantRange = exportScope === "range" || exportScope === "both";
  // 范围爆破：直接枚举 [rangeWMin, rangeWMax] × [rangeHMin, rangeHMax] 的每个宽高组合。
  // 整除候选、补扫都覆盖不到真解时的兜底手段（misc36 真解 940×250 既不是
  // 243000 的约数，也不在任何启发式评分的首位）。
  // **每个维度都可留空**：留空 = 沿用声明值（只爆另一个维度）。
  // 例：只填高起/高止 → 宽度固定为声明宽度，只穷举高度（misc36 常用这一招）。
  // 四个框全空 = 不启用范围爆破。
  const rangeWMinIn = readInt(p && p.rangeWMin, "范围爆破·宽起", { min: 0, max: 65535, allowEmpty: true });
  const rangeWMaxIn = readInt(p && p.rangeWMax, "范围爆破·宽止", { min: 0, max: 65535, allowEmpty: true });
  const rangeHMinIn = readInt(p && p.rangeHMin, "范围爆破·高起", { min: 0, max: 65535, allowEmpty: true });
  const rangeHMaxIn = readInt(p && p.rangeHMax, "范围爆破·高止", { min: 0, max: 65535, allowEmpty: true });
  const rangeTouched = (rangeWMinIn | rangeWMaxIn | rangeHMinIn | rangeHMaxIn) !== 0;
  // 声明尺寸在 parseGif 之后才有，故区间先记原始输入，解析后再补默认值。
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
  // 范围爆破是「用户明确要求跑」的兜底手段：它不依赖 LZW 校验是否判出异常，
  // 也不依赖 exportAll 开关。若填了区间却因为「未勾批量导出」或「像素数一致」
  // 而被静默跳过，等于骗用户说「扫过了，没有真解」——必须明确报错。
  if (rangeOn && !exportAll) {
    throw new Error("范围爆破需要先勾选「批量导出全部候选(ZIP)」——区间枚举的结果要靠 ZIP 交付。");
  }
  if (rangeOn && mode !== "auto") {
    throw new Error("范围爆破只在「自动」模式生效：手动模式直接输出单个指定尺寸，无需枚举。");
  }
  if (rangeTouched && !wantRange) {
    throw new Error(`已填范围爆破区间，但「导出内容」选的是「只导自动候选」——请改选「只导范围爆破」或「两者都导」。`);
  }
  // 体积护栏：每条候选 ≈ 原文件大小（只改头字段，像素流原样复制）。
  // 实测 buildZipStore 峰值 RSS ≈ ZIP 体积 × 2.4（entries 副本 + chunks 分片 +
  // 最终 out 各占一份），故按峰值内存反推 ZIP 上限；无上限时手滑填 1-65535
  // 会产生 43 亿条、直接撑爆标签页。
  const RANGE_PEAK_BYTES = 512 * 1024 * 1024;
  const RANGE_MAX_BYTES = Math.floor(RANGE_PEAK_BYTES / 2.4);
  const RANGE_MAX_ENTRIES = 20000;
  const g = parseGif(buf);
  if (!g) throw new Error("非 GIF 文件（签名非 GIF）");

  // 区间补默认值：留空的维度沿用声明值（只爆另一个维度）。
  // 例：只填高起/高止 → 宽度固定为声明宽度 900，只穷举高度。
  if (rangeOn) {
    rangeWMin = rangeWMinIn || g.screenWidth;
    rangeWMax = rangeWMaxIn || g.screenWidth;
    rangeHMin = rangeHMinIn || g.screenHeight;
    rangeHMax = rangeHMaxIn || g.screenHeight;
    if (rangeWMin < 1 || rangeHMin < 1) {
      throw new Error(`范围爆破：宽起(${rangeWMin}) 与 高起(${rangeHMin}) 必须 ≥ 1（声明尺寸为 0 时请显式填写）。`);
    }
  }

  const lines = [];
  lines.push(`GIF 宽高检测（模式：${mode === "manual" ? "手动" : "自动"}，文件 ${buf.length} 字节）`);
  lines.push(`逻辑屏幕尺寸: ${g.screenWidth} × ${g.screenHeight}（${g.version}，帧数 ${g.frames.length}）`);

  if (mode === "manual") {
    // 0 = 不改（沿用声明值）；非法值显式报错，不静默夹取。
    let w = readInt(p && p.width, "宽(手动)", { min: 0, max: 65535 });
    let h = readInt(p && p.height, "高(手动)", { min: 0, max: 65535 });
    if (w === 0) w = g.screenWidth;
    if (h === 0) h = g.screenHeight;
    const fixed = applyGifSize(buf, g, w, h);
    lines.push(`手动设置宽高 = ${w} × ${h}（原 ${g.screenWidth} × ${g.screenHeight}）。`);
    lines.push("");
    lines.push("修复后 base64（已写回逻辑屏幕与首帧描述符）：");
    lines.push(bytesToB64(fixed));
    return { text: lines.join("\n"), files: [{ name: "out.gif", mime: "image/gif", bytes: fixed }] };
  }

  if (!g.frames.length) {
    lines.push("未找到图像描述符（0x2C），无法校验像素数。");
    return lines.join("\n");
  }

  let suspicious = false;
  // 帧级状态必须分开统计：跳过 / 损坏 / 截断 / 已验证一致 / 已验证不一致。
  // 「解码失败」不是「一致」，把所有帧未验证的情况输出成「通过」会把
  // 损坏样本谎报成正常文件（复核 P1）。
  let nVerifiedMatch = 0;   // 已验证且与声明一致
  let nVerifiedMismatch = 0; // 已验证且与声明不一致
  let nSkipped = 0;          // 声明超探测上限，未解码
  let nFailed = 0;           // LZW 解码抛错
  let nTruncated = 0;        // 解出像素但流未正常结束（缺 EOD）
  const frameReports = [];
  // 总帧预算：每帧解码前先扣减剩余额度，避免多帧累加后无界。
  let budgetLeft = PROBE_MAX_PIXELS;
  // 首帧解码结果缓存：循环里解过一次，后面算候选时必须复用，
  // 否则同一帧会被解两次并绕开声明值检查（复核 P1）。
  let firstFrameDecoded = null;
  let firstFrameTried = false;
  for (const [idx, f] of g.frames.entries()) {
    const declared = f.width * f.height;
    if (declared > PROBE_MAX_PIXELS) {
      frameReports.push(`  [帧 ${idx + 1}] 声明 ${f.width}×${f.height} = ${declared} 像素，超过探测上限 ${PROBE_MAX_PIXELS}，跳过。`);
      nSkipped++;
      if (idx === 0) firstFrameTried = true;
      continue;
    }
    let decoded = null;
    let note = "";
    let truncated = false;
    try {
      // 传 _allowLimitOverride：放宽 8 MiB 软阈值到 64 MiB 硬上限，与 PROBE_MAX_PIXELS
      // 同口径。**硬上限仍然生效**（limitGuard 的 LZW_OUTPUT_HARD = 64 MiB），
      // 所以「实际输出受硬预算约束」这一条依然成立。
      //
      // 不能传 null：软阈值 8 MiB 会把 4000×4000（1600 万像素）的正常 GIF 拦成
      // 「解码失败 → 未验证」，这是回归。实测 20 MB 像素流传 override 可正常解出。
      const r = lzwDecodeGif(f.data, f.minCodeSize, 12, { _allowLimitOverride: true });
      decoded = r.bytes.length;
      if (idx === 0) { firstFrameDecoded = decoded; firstFrameTried = true; }
      if (!r.sawEod) { note = "（LZW 流未正常结束，可能截断）"; truncated = true; }
    } catch (e) {
      note = `（LZW 解码失败：${e && e.message ? e.message : "未知错误"}）`;
      nFailed++;
      if (idx === 0) firstFrameTried = true;
    }
    // 解码后立即扣减实际产出并校验总预算（分配已在 lzwDecodeGif 内部受 limitGuard 约束，
    // 这里防的是多帧累加超出 PROBE_MAX_PIXELS）。
    if (decoded != null) {
      budgetLeft -= decoded;
      if (budgetLeft < 0) {
        frameReports.push(`  [帧 ${idx + 1}] 累计解码输出超出总预算 ${PROBE_MAX_PIXELS}，后续帧不再校验。`);
        const remaining = g.frames.length - idx - 1;
        nSkipped += 1 + remaining;
        if (remaining > 0) {
          frameReports.push(`  [后续 ${remaining} 帧] 因累计解码预算耗尽，全部未验证。`);
        }
        break;
      }
    }
    if (decoded == null) {
      frameReports.push(`  [帧 ${idx + 1}] 声明 ${f.width}×${f.height} = ${declared} 像素；LZW 像素数**未知**（未验证）${note}`);
      continue;
    }
    if (truncated) nTruncated++;
    const match = decoded === declared;
    if (!match) { suspicious = true; nVerifiedMismatch++; } else { nVerifiedMatch++; }
    frameReports.push(
      `  [帧 ${idx + 1}] 声明 ${f.width}×${f.height} = ${declared} 像素；LZW 实解 ${decoded} 像素`
      + (match ? "（一致）" : `（不一致，${decoded > declared ? "多出 " + (decoded - declared) : "缺少 " + (declared - decoded)} 像素）`) + note);
  }
  for (const l of frameReports) lines.push(l);

  const f0 = g.frames[0];
  // 复用循环里的首帧结果，不再重复解码。
  let decoded0 = firstFrameDecoded;
  if (!firstFrameTried && f0) {
    try {
    // 与循环内同口径：放宽软阈值到硬上限，避免大图在补解时又被 8 MiB 软阈值拦下。
    decoded0 = lzwDecodeGif(f0.data, f0.minCodeSize, 12, { _allowLimitOverride: true }).bytes.length;
    } catch (_) { decoded0 = null; }
  }
  // 复算标志位，供报告与 json 使用（注意 suspicious 只统计「已验证不一致」）。
  const nUnverified = nSkipped + nFailed;

  // 整除候选只在「检出篡改」时才有意义（像素数与声明不符才需要按整除反推）。
  let cands = [];
  if (suspicious) {
    lines.push("");
    lines.push("⚠ LZW 像素数与声明尺寸不一致（宽高已被篡改，或流内含额外像素）。");
  } else if (nVerifiedMatch === 0) {
    // 没有任何一帧被成功验证 —— 不能输出「通过」。
    lines.push("");
    lines.push(`⚠ ${g.frames.length} 帧中没有任何一帧完成像素数校验（跳过 ${nSkipped} / 解码失败 ${nFailed}）。`);
    lines.push("   无法判定宽高是否被篡改：这既不是「一致」也不是「不一致」，是**未验证**。");
    lines.push("   请检查文件是否损坏/截断，或换用「手动」模式直接指定宽高。");
  } else {
    lines.push("");
    lines.push(`已校验 ${nVerifiedMatch} 帧，LZW 像素数与声明尺寸一致，未发现宽高篡改。`);
    if (nUnverified > 0) {
      lines.push(`⚠ 另有 ${nUnverified} 帧未验证（跳过 ${nSkipped} / 解码失败 ${nFailed}），这些帧未纳入结论。`);
    }
    if (nTruncated > 0) {
      lines.push(`⚠ ${nTruncated} 帧的 LZW 流未正常结束（缺 EOD），像素数可能不完整，结论仅供参考。`);
    }
    // 范围爆破是用户显式要求：检测未见篡改也照跑。否则「填了区间却没结果」
    // 会被误读成「这个区间里没有真解」，而真相是压根没扫。
    if (!rangeOn) {
      // 勾了批量导出却无候选可导：说明原因，否则等于骗用户「导出过了」。
      if (exportAll) {
        lines.push("");
        lines.push("⚠ 已勾选「批量导出」但没有任何候选可导出，未生成 ZIP：未检出篡改，整除候选为空。");
        lines.push("   若仍怀疑尺寸被改，填「范围爆破」的宽起/宽止/高起/高止可直接穷举指定区间。");
      }
      return lines.join("\n");
    }
    lines.push("");
    lines.push("已指定范围爆破：检测未见篡改，但仍按区间穷举导出（不依赖上面的结论）。");
  }

  if (decoded0 != null && suspicious) {
    cands = enumerateGifWidthCandidates(decoded0, f0.width, f0.height);
    if (cands.length) {
      lines.push(`按「像素数 ${decoded0} 能被宽度整除」列出候选（共 ${cands.length} 个，按与声明尺寸的接近度排序）：`);
      for (const [idx, c] of cands.slice(0, 12).entries()) {
        lines.push(`  #${idx + 1}  ${c.width} × ${c.height}`);
      }
      if (cands.length > 12) lines.push(`  …… 其余 ${cands.length - 12} 个已省略`);
      lines.push("");
      lines.push("⚠ 这份列表**不保证包含真解**，也**不保证首个候选正确**：");
      lines.push(`   像素数 ${decoded0} 可能大于真实宽×高（尾部填充 / 隐藏块），此时真解不是 ${decoded0} 的约数。`);
      lines.push("   实测 misc36：LZW 实解 243000 像素，真解 940×250（235000）不在候选中，");
      lines.push("   而候选里的 972×250 虽能整除，渲染出的内容却是扭曲的。");
    }
  }

  // 批量导出：整除候选 + 补扫 + 范围爆破，全部写回头字段打成 ZIP。
  // 出口条件是「用户要求导出」而非「检出篡改」——范围爆破是显式兜底手段，
  // LZW 解不出（decoded0 为 null）或检测未见篡改时同样必须执行，
  // 否则「填了区间却没结果」会被误读成「区间内没有真解」。
  if (exportAll) {
    const entries = [];
    const seen = new Set();
    // ---- 统一体积预算：在生成任何副本之前估算全部条目数与总字节 ----
    // 原实现只在 range 分支做检查，而 divisor / nearW 候选已先经 pushCand 复制完
    // 原图——预算超了才发现，内存已经占掉（复核要求）。这里把三类来源一并估算，
    // 超限即报错，不分配任何 entries。
    const planDivisor = wantAuto ? (topN > 0 ? Math.min(topN, cands.length) : cands.length) : 0;
    const planNearW = (wantAuto && scanWidth && decoded0 != null)
      ? Math.max(0, Math.min(scanWidth + scanRadius, Math.max(1, decoded0)) - Math.max(1, scanWidth - scanRadius) + 1)
      : 0;
    const planRange = rangeOn ? (rangeWMax - rangeWMin + 1) * (rangeHMax - rangeHMin + 1) : 0;
    const planTotal = planDivisor + planNearW + planRange;
    // seen 去重会略减条目，故这是上界估计；按上界拦是安全的。
    const estTotal = planTotal * buf.length;
    if (planTotal > RANGE_MAX_ENTRIES || estTotal > RANGE_MAX_BYTES) {
      const afford = Math.min(RANGE_MAX_ENTRIES, Math.floor(RANGE_MAX_BYTES / Math.max(1, buf.length)));
      const parts = [];
      if (planDivisor) parts.push(`整除候选 ${planDivisor}`);
      if (planNearW) parts.push(`补扫 ${planNearW}`);
      if (planRange) parts.push(`范围爆破 ${planRange}`);
      // 给出可直接照抄的收窄区间，否则用户只能盲目试。
      let advice = "请收窄范围爆破区间、减小补扫半径，或用「只取前 N 个」截断整除候选。";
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
      const fixed = applyGifSize(buf, g, w, h);
      entries.push({
        name: `${String(entries.length + 1).padStart(3, "0")}_${w}x${h}_${tag}.gif`,
        bytes: fixed,
      });
    };
    // topN 只截断约数候选；nearW / range 不受影响——它们本就是用户
    // 明确指向的区间，截断会直接丢掉真解。
    // exportScope=range 时不导自动候选：用户明确只要范围爆破的结果，
    // 混进整除候选会让人误以为「爆破出来的就是这些」。
    if (wantAuto) {
      const picked = topN > 0 ? cands.slice(0, topN) : cands;
      for (const c of picked) pushCand(c.width, c.height, "divisor");
      // 非约数型真解（尾部填充 / 隐藏块）：真解的宽高不一定是像素数的约数
      // （misc36 真解 940×250 = 235000，而像素数 243000 —— 940 不是它的约数）。
      // 这类图渲染时末尾行会被截断或补白，肉眼仍可辨认，故按宽度区间扫描补齐：
      // 高度取 floor(像素数 ÷ 宽)，覆盖约数列表漏掉的真解。
      if (scanWidth && decoded0 != null) {
        for (let w = Math.max(1, scanWidth - scanRadius); w <= scanWidth + scanRadius; w++) {
          const h = Math.floor(decoded0 / w);
          if (h < 1) break;
          pushCand(w, h, "nearW");
        }
      } else if (scanWidth) {
        lines.push("");
        lines.push(`⚠ 补扫宽度中心(${scanWidth}) 未执行：LZW 像素数未知，无法按 floor(像素数 ÷ 宽) 推高度。`);
      }
    }
    // 范围爆破：枚举用户指定区间内的每个宽高组合，不做任何算术或启发式筛选。
    // 兜底手段——整除候选与补扫都覆盖不到真解时用它穷举。
    // 体积已在函数入口处与整除候选、补扫一并估算（见「统一体积预算」），
    // 这里不再重复检查，直接枚举。
    if (rangeOn) {
      for (let w = rangeWMin; w <= rangeWMax; w++) {
        for (let h = rangeHMin; h <= rangeHMax; h++) {
          pushCand(w, h, "range");
        }
      }
    }
    if (entries.length) {
      const byTag = { divisor: 0, nearW: 0, range: 0 };
      for (const e of entries) {
        const m = /_(divisor|nearW|range)\.gif$/.exec(e.name);
        if (m) byTag[m[1]]++;
      }
      entries.push({
        name: "README.txt",
        bytes: new TextEncoder().encode(
          `GIF 宽高候选批量导出\n`
          + `原文件: ${buf.length} 字节，声明 ${g.screenWidth} × ${g.screenHeight}\n`
          + `LZW 实解像素数: ${decoded0 == null ? "未知（解码失败）" : decoded0}`
          + `（声明 ${f0.width}×${f0.height} = ${f0.width * f0.height}）\n`
          + `导出内容: ${{ auto: "只导自动候选", range: "只导范围爆破", both: "自动候选 + 范围爆破" }[exportScope]}\n`
          + `整除候选总数: ${cands.length}，本次导出条目: ${entries.length - 1}`
          + `（divisor ${byTag.divisor} / nearW ${byTag.nearW} / range ${byTag.range}）`
          + (topN > 0 ? `，约数候选按与声明尺寸的改动量由小到大取前 ${topN} 个` : "")
          + `\n\n`
          + `文件名格式: 序号_宽x高_来源.gif\n`
          + `  divisor — 像素数能被该宽度整除\n`
          + `  nearW  — 指定宽度附近扫描（高度 = floor(像素数 ÷ 宽)，非约数）\n`
          + `  range  — 指定宽高区间穷举（不做任何筛选）\n\n`
          + `请逐个打开，找出内容可读（文字不扭曲、图像连贯）的那个即为真实尺寸。\n`
          + `注意：真实宽高不一定是像素数的约数（尾部填充 / 隐藏块会让像素数偏大），\n`
          + `所以 divisor 类候选不保证含真解。\n`,
        ),
      });
      const zip = buildZipStore(entries);
      lines.push("");
      lines.push(
        `已批量导出 ${entries.length - 1} 个候选到 gif_candidates.zip`
        + `（divisor ${byTag.divisor} / nearW ${byTag.nearW} / range ${byTag.range}，含 README.txt 说明），`
        + `点击下方按钮下载后逐个打开验证。`,
      );
      return {
        status: "ok",
        text: lines.join("\n"),
        json: { sizeSuspicious: suspicious, declared: f0.width * f0.height, decoded: decoded0 },
        files: [{ name: "gif_candidates.zip", mime: "application/zip", bytes: zip }],
      };
    }
    // 勾了批量导出却一条候选都没有：必须说明原因，否则用户会以为「导出过了，
    // ZIP 里没有真解」，而真相是压根没东西可导。
    lines.push("");
    lines.push("⚠ 已勾选「批量导出」但没有任何候选可导出，未生成 ZIP。原因可能是：");
    if (decoded0 == null) lines.push("   · LZW 解码失败，无法按像素数枚举整除候选；");
    else if (!suspicious) lines.push("   · 未检出篡改，整除候选为空；");
    else lines.push(`   · 像素数 ${decoded0} 在 1~8192 宽度范围内没有合法约数；`);
    lines.push("   · 未填「补扫宽度中心」与「范围爆破」区间。");
    lines.push("   建议：填「范围爆破」的宽起/宽止/高起/高止直接穷举指定区间。");
  }
  lines.push("");
  lines.push("自动模式只做检测，不给出唯一解。请切「手动」模式填入宽高逐个验证。");
  if (!exportAll) {
    lines.push("💡 勾选参数「批量导出全部候选(ZIP)」可一次导出候选到 ZIP，省去逐个手动试。");
    lines.push("   注意：真解若不在整除候选里（尾部填充），需另填「补扫宽度中心」才会导到。");
  }
  return {
    status: "ok",
    text: lines.join("\n"),
    json: { sizeSuspicious: suspicious, declared: f0.width * f0.height, decoded: decoded0 },
  };
}

// ============ register ============

register({
  id: "gifSizeRecover",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"inspect"},
  tags: ["domain:analysis","purpose:inspection","data:image"], family: "gif", familyLabel: "sizerecover",
  cat: "image", name: "GIF 宽高检测",
  desc: "LZW 实解像素数 vs 帧声明尺寸校验，检测 GIF 宽高篡改（GIF 头无校验和，只看字段无法判断；像素流长度是物理约束）+ 手动强制宽高，输出修复后 base64",
  params: [
    { key: "mode", label: "模式", type: "select", default: "auto",
      options: [
        { value: "auto", label: "自动（校验像素数，报告异常）" },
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
    { key: "scanWidth", label: "自动候选·补扫宽度中心(0=不扫)", type: "number", default: 0, placeholder: "真解不在整除候选里时填，如 940", visibleWhen: { exportAll: true, exportScope: ["auto", "both"] } },
    { key: "scanRadius", label: "自动候选·补扫半径(±)", type: "number", default: 10, placeholder: "配合补扫宽度中心", visibleWhen: { exportAll: true, exportScope: ["auto", "both"] } },
    // 范围爆破：整除候选与补扫都覆盖不到真解时的兜底穷举。
    // **每个框都可留空**——留空表示沿用声明值，只穷举另一个维度。
    // 例：只填「高起/高止」→ 宽度固定为声明宽度，只穷举高度。
    { key: "rangeWMin", label: "范围爆破·宽起(空=沿用声明宽)", type: "number", default: 0, placeholder: "留空 = 沿用声明宽", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
    { key: "rangeWMax", label: "范围爆破·宽止(空=沿用声明宽)", type: "number", default: 0, placeholder: "留空 = 沿用声明宽", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
    { key: "rangeHMin", label: "范围爆破·高起(空=沿用声明高)", type: "number", default: 0, placeholder: "留空 = 沿用声明高", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
    { key: "rangeHMax", label: "范围爆破·高止(空=沿用声明高)", type: "number", default: 0, placeholder: "留空 = 沿用声明高", visibleWhen: { exportAll: true, exportScope: ["range", "both"] } },
  ],
  run: gifSizeRecoverRun,
  acceptsBytes: true,
});

export { gifSizeRecoverRun, parseGif, isGif, applyGifSize, enumerateGifWidthCandidates };
