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
  // 只导出排序靠前的 N 个候选（0 = 全部）。排序口径见 enumerateGifWidthCandidates。
  const topN = Math.max(0, Math.min(1000, Math.round((p && p.topN) || 0)));
  // 非约数型真解的宽度扫描中心与半径（见下方 scanW）。
  // 0 = 不扫描；仅 exportAll 时生效。
  const scanWidth = Math.max(0, Math.min(65535, Math.round((p && p.scanWidth) || 0)));
  const scanRadius = Math.max(0, Math.min(200, Math.round((p && p.scanRadius) || 0)));
  const g = parseGif(buf);
  if (!g) throw new Error("非 GIF 文件（签名非 GIF）");

  const lines = [];
  lines.push(`GIF 宽高检测（模式：${mode === "manual" ? "手动" : "自动"}，文件 ${buf.length} 字节）`);
  lines.push(`逻辑屏幕尺寸: ${g.screenWidth} × ${g.screenHeight}（${g.version}，帧数 ${g.frames.length}）`);

  if (mode === "manual") {
    let w = Math.max(0, Math.min(65535, Math.round((p && p.width) || 0)));
    let h = Math.max(0, Math.min(65535, Math.round((p && p.height) || 0)));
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
  const frameReports = [];
  for (const [idx, f] of g.frames.entries()) {
    const declared = f.width * f.height;
    if (declared > PROBE_MAX_PIXELS) {
      frameReports.push(`  [帧 ${idx + 1}] 声明 ${f.width}×${f.height} = ${declared} 像素，超过探测上限 ${PROBE_MAX_PIXELS}，跳过。`);
      continue;
    }
    let decoded = null;
    let note = "";
    try {
      const r = lzwDecodeGif(f.data, f.minCodeSize, 12, { _allowLimitOverride: true });
      decoded = r.bytes.length;
      if (!r.sawEod) note = "（LZW 流未正常结束，可能截断）";
    } catch (e) {
      note = `（LZW 解码失败：${e && e.message ? e.message : "未知错误"}）`;
    }
    if (decoded == null) {
      frameReports.push(`  [帧 ${idx + 1}] 声明 ${f.width}×${f.height} = ${declared} 像素；LZW 像素数未知${note}`);
      continue;
    }
    const match = decoded === declared;
    if (!match) suspicious = true;
    frameReports.push(
      `  [帧 ${idx + 1}] 声明 ${f.width}×${f.height} = ${declared} 像素；LZW 实解 ${decoded} 像素`
      + (match ? "（一致）" : `（不一致，${decoded > declared ? "多出 " + (decoded - declared) : "缺少 " + (declared - decoded)} 像素）`) + note);
  }
  for (const l of frameReports) lines.push(l);

  if (!suspicious) {
    lines.push("");
    lines.push("各帧 LZW 像素数与声明尺寸一致，未发现宽高篡改。");
    return lines.join("\n");
  }

  const f0 = g.frames[0];
  let decoded0 = null;
  try {
    decoded0 = lzwDecodeGif(f0.data, f0.minCodeSize, 12, { _allowLimitOverride: true }).bytes.length;
  } catch (_) { decoded0 = null; }

  lines.push("");
  lines.push("⚠ LZW 像素数与声明尺寸不一致（宽高已被篡改，或流内含额外像素）。");
  if (decoded0 != null) {
    const cands = enumerateGifWidthCandidates(decoded0, f0.width, f0.height);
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
    // 批量导出：整除候选 + 声明尺寸附近的常见宽高，全部写回头字段打成 ZIP。
    // GIF 的真解可能不是像素数的约数（尾部填充），故额外补入「像素数够用」的
    // 邻近宽高（保持声明宽度或高度之一不变），否则真解永远不在包里。
    if (exportAll && decoded0 != null) {
      const entries = [];
      const seen = new Set();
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
      // topN 只截断约数候选；nearW（指定宽度扫描）不受影响——它本就是用户
      // 明确指向的区间，截断会直接丢掉真解。
      const picked = topN > 0 ? cands.slice(0, topN) : cands;
      for (const c of picked) pushCand(c.width, c.height, "divisor");
      // 非约数型真解（尾部填充 / 隐藏块）：真解的宽高不一定是像素数的约数
      // （misc36 真解 940×250 = 235000，而像素数 243000 —— 940 不是它的约数）。
      // 这类图渲染时末尾行会被截断或补白，肉眼仍可辨认，故按宽度区间扫描补齐：
      // 高度取 floor(像素数 ÷ 宽)，覆盖约数列表漏掉的真解。
      const scanW = (lo, hi, tag) => {
        for (let w = lo; w <= hi; w++) {
          const h = Math.floor(decoded0 / w);
          if (h < 1) break;
          pushCand(w, h, tag);
        }
      };
      if (scanWidth) {
        scanW(Math.max(1, scanWidth - scanRadius), scanWidth + scanRadius, "nearW");
      }
      if (entries.length) {
        entries.push({
          name: "README.txt",
          bytes: new TextEncoder().encode(
            `GIF 宽高候选批量导出\n`
            + `原文件: ${buf.length} 字节，声明 ${g.screenWidth} × ${g.screenHeight}\n`
            + `LZW 实解像素数: ${decoded0}（声明 ${f0.width}×${f0.height} = ${f0.width * f0.height}）\n`
            + `整除候选总数: ${cands.length}，本次导出条目: ${entries.length - 1}`
            + (topN > 0 ? `（topN=${topN}，约数候选按与声明尺寸的改动量由小到大取前 ${topN} 个）` : "（全部）")
            + `\n\n`
            + `文件名格式: 序号_宽x高_来源.gif\n`
            + `  divisor — 像素数能被该宽度整除\n`
            + `  nearW  — 指定宽度附近扫描（高度 = floor(像素数 ÷ 宽)，非约数）\n\n`
            + `请逐个打开，找出内容可读（文字不扭曲、图像连贯）的那个即为真实尺寸。\n`
            + `注意：真实宽高不一定是像素数的约数（尾部填充 / 隐藏块会让像素数偏大），\n`
            + `所以 divisor 类候选不保证含真解。\n`,
          ),
        });
        const zip = buildZipStore(entries);
        lines.push("");
        lines.push(`已批量导出 ${entries.length - 1} 个候选到 gif_candidates.zip（含 README.txt 说明），点击下方按钮下载后逐个打开验证。`);
        return {
          status: "ok",
          text: lines.join("\n"),
          json: { sizeSuspicious: true, declared: f0.width * f0.height, decoded: decoded0 },
          files: [{ name: "gif_candidates.zip", mime: "application/zip", bytes: zip }],
        };
      }
    }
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
    json: { sizeSuspicious: true, declared: f0.width * f0.height, decoded: decoded0 },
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
    // 以下三个只在打开批量导出后显示——与「宽/高」这类真实尺寸参数放在一起
    // 会被误读成「导出图片的宽高」。visibleWhen 由 UI 按 bool 参数显隐。
    { key: "topN", label: "只导出前 N 个(0=全部)", type: "number", default: 0, placeholder: "按与声明尺寸的改动量由小到大", visibleWhen: { exportAll: true } },
    { key: "scanWidth", label: "补扫宽度中心(0=不扫)", type: "number", default: 0, placeholder: "真解不在整除候选里时填，如 940", visibleWhen: { exportAll: true } },
    { key: "scanRadius", label: "补扫半径(±)", type: "number", default: 10, placeholder: "配合补扫宽度中心", visibleWhen: { exportAll: true } },
  ],
  run: gifSizeRecoverRun,
  acceptsBytes: true,
});

export { gifSizeRecoverRun, parseGif, isGif, applyGifSize, enumerateGifWidthCandidates };
