/**
 * 6 deterministic interactive learning & CTF forensics PNG / APNG sample generators.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { COLOR_TYPE, LovelyPngError, encodeIhdrBytes } from "./types.js";
import { PngDocument } from "./parser.js";
import { encodeScanlinesToIdat } from "./decoder.js";

const TAU = Math.PI * 2;

const SAMPLE_PRESETS = Object.freeze([
  Object.freeze({
    id: "studio_demo",
    titleZh: "工作室几何徽章",
    titleEn: "Studio Bento Emblem",
    subtitleZh: "平滑透明通道 · sRGB · gAMA · 300 DPI · bKGD 奶油垫底",
    subtitleEn: "Smooth alpha · sRGB · gAMA · 300 DPI · warm cream bKGD",
    badgeZh: "入门推荐",
    badgeEn: "Starter",
  }),
  Object.freeze({
    id: "ai_artwork",
    titleZh: "落日山脉 AI 插画",
    titleEn: "Sunset AI Illustration",
    subtitleZh: "含 SD 参数、ComfyUI 工作流 JSON、tIME 与完整 EXIF 元数据",
    subtitleEn: "Includes SD parameters, ComfyUI JSON workflow, tIME & EXIF",
    badgeZh: "AI 隐私工坊",
    badgeEn: "AI & Privacy",
  }),
  Object.freeze({
    id: "pixel_palette",
    titleZh: "16 色像素水晶猫",
    titleEn: "16-Color Pixel Crystal Cat",
    subtitleZh: "8 位索引调色板 (PLTE) + 分级透明光晕 (tRNS)",
    subtitleEn: "8-bit Indexed PLTE palette + partial alpha glow in tRNS",
    badgeZh: "调色板实验",
    badgeEn: "Palette Lab",
  }),
  Object.freeze({
    id: "bouncing_apng",
    titleZh: "弹跳光球 APNG",
    titleEn: "Bouncing Orb APNG",
    subtitleZh: "8 帧流畅动画 (acTL / fcTL / fdAT)，90ms 帧间隔",
    subtitleEn: "8-frame smooth animation (acTL / fcTL / fdAT), 90ms delay",
    badgeZh: "APNG 动图",
    badgeEn: "APNG",
  }),
  Object.freeze({
    id: "forensics_lab",
    titleZh: "隐写与滤波取证样本",
    titleEn: "Forensics & Stego Lab",
    subtitleZh: "5 种行滤波条带 + R 通道 LSB 隐写 flag + IEND 尾部隐藏数据",
    subtitleEn: "5 filter bands + Red LSB stego flag + hidden IEND trailer",
    badgeZh: "取证侦探",
    badgeEn: "Forensics",
  }),
  Object.freeze({
    id: "corrupted_demo",
    titleZh: "损坏修复演练图",
    titleEn: "Corrupted PNG Repair Lab",
    subtitleZh: "篡改 IHDR 高度但保留原始 CRC-32，支持一键 O(1) 逆向修复",
    subtitleEn: "Tampered IHDR height with preserved CRC-32 for O(1) repair",
    badgeZh: "损坏待修复",
    badgeEn: "Needs Repair",
  }),
]);

/**
 * Lists metadata for all 6 built-in interactive sample PNG presets.
 */
export function listSamplePresets() {
  return SAMPLE_PRESETS.map((p) => ({ ...p }));
}

/**
 * Deterministically generates one of the 6 built-in sample `PngDocument` instances.
 */
export function generateSamplePng(id) {
  switch (id) {
    case "studio_demo":
      return buildStudioDemo();
    case "ai_artwork":
      return buildAiArtwork();
    case "pixel_palette":
      return buildPixelPalette();
    case "bouncing_apng":
      return buildBouncingApng();
    case "forensics_lab":
      return buildForensicsLab();
    case "corrupted_demo":
      return buildCorruptedDemo();
    default:
      throw new LovelyPngError("UNKNOWN_SAMPLE_PRESET", `Unknown sample preset id: ${id}`);
  }
}

// ---------------------------------------------------------------------------
// Byte & Math Helpers
// ---------------------------------------------------------------------------

function pushChunk(doc, type, data) {
  doc.insertChunk(doc.chunks.length, type, data);
}

function u32Be(val) {
  const v = val >>> 0;
  return new Uint8Array([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
}

function asciiBytes(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function utf8Bytes(str) {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.codePointAt(i);
    if (cp > 0xffff) i++;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return Uint8Array.from(out);
}

function makeTextPayload(keyword, text) {
  const k = asciiBytes(keyword);
  const t = asciiBytes(text);
  const out = new Uint8Array(k.length + 1 + t.length);
  out.set(k, 0);
  out[k.length] = 0;
  out.set(t, k.length + 1);
  return out;
}

function makeItxtPayload(keyword, text) {
  const k = asciiBytes(keyword);
  const t = utf8Bytes(text);
  const out = new Uint8Array(k.length + 5 + t.length);
  out.set(k, 0);
  // NUL, compressionFlag=0, compressionMethod=0, empty lang NUL, empty translatedKey NUL
  out.set(t, k.length + 5);
  return out;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * clamp01(t);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - (hx - r);
  const qy = Math.abs(py - cy) - (hy - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

function blendOver(dst, sr, sg, sb, saRaw) {
  const sa = clamp01(saRaw);
  const da = clamp01(dst[3]);
  const outA = sa + da * (1 - sa);
  if (outA <= 1e-6) {
    dst[0] = 0;
    dst[1] = 0;
    dst[2] = 0;
    dst[3] = 0;
    return;
  }
  const inv = da * (1 - sa);
  dst[0] = clamp01((sr * sa + dst[0] * inv) / outA);
  dst[1] = clamp01((sg * sa + dst[1] * inv) / outA);
  dst[2] = clamp01((sb * sa + dst[2] * inv) / outA);
  dst[3] = clamp01(outA);
}

function writeRgba8(row, off, col) {
  row[off] = (clamp01(col[0]) * 255 + 0.5) | 0;
  row[off + 1] = (clamp01(col[1]) * 255 + 0.5) | 0;
  row[off + 2] = (clamp01(col[2]) * 255 + 0.5) | 0;
  row[off + 3] = (clamp01(col[3]) * 255 + 0.5) | 0;
}

// ---------------------------------------------------------------------------
// 1. studio_demo
// ---------------------------------------------------------------------------

function buildStudioDemo() {
  const w = 256;
  const h = 256;
  const ihdr = {
    width: w,
    height: h,
    bitDepth: 8,
    colorType: COLOR_TYPE.RGBA,
    compression: 0,
    filter: 0,
    interlace: 0,
  };

  const rows = new Array(h);
  const col = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) {
    const row = new Uint8Array(w * 4);
    const fy = y + 0.5;
    for (let x = 0; x < w; x++) {
      const fx = x + 0.5;
      col[0] = 0;
      col[1] = 0;
      col[2] = 0;
      col[3] = 0;

      const sdShadow = sdRoundedBox(fx, fy, 128, 136, 96, 96, 34);
      const shadowA = (1 - smoothstep(-2, 22, sdShadow)) * 0.24;
      if (shadowA > 0) blendOver(col, 0.18, 0.14, 0.22, shadowA);

      const sdCard = sdRoundedBox(fx, fy, 128, 124, 96, 96, 34);
      const cardCov = 1 - smoothstep(-0.75, 0.75, sdCard);
      if (cardCov > 0) {
        const t = clamp01(((fx - 32) / 192) * 0.45 + ((fy - 28) / 192) * 0.55);
        blendOver(col, lerp(1.0, 0.99, t), lerp(0.98, 0.92, t), lerp(0.95, 0.87, t), cardCov);

        const sdTl = sdRoundedBox(fx, fy, 92, 88, 44, 44, 18);
        const tlCov = (1 - smoothstep(-0.75, 0.75, sdTl)) * cardCov;
        if (tlCov > 0) {
          const gt = ((fx - 48) / 88 + (fy - 44) / 88) * 0.5;
          blendOver(col, lerp(1.0, 0.96, gt), lerp(0.49, 0.34, gt), lerp(0.42, 0.48, gt), tlCov);
        }

        const sdTr = sdRoundedBox(fx, fy, 168, 76, 24, 32, 14);
        const trCov = (1 - smoothstep(-0.75, 0.75, sdTr)) * cardCov;
        if (trCov > 0) {
          const gt = clamp01((fy - 44) / 64);
          blendOver(col, lerp(0.16, 0.12, gt), lerp(0.76, 0.62, gt), lerp(0.72, 0.68, gt), trCov);
        }

        const sdBl = sdRoundedBox(fx, fy, 108, 166, 60, 24, 14);
        const blCov = (1 - smoothstep(-0.75, 0.75, sdBl)) * cardCov;
        if (blCov > 0) {
          const gt = clamp01((fx - 48) / 120);
          blendOver(col, lerp(0.99, 0.96, gt), lerp(0.78, 0.62, gt), lerp(0.32, 0.24, gt), blCov);
        }

        const dBr = Math.hypot(fx - 180, fy - 166) - 24;
        const brCov = (1 - smoothstep(-0.75, 0.75, dBr)) * cardCov;
        if (brCov > 0) blendOver(col, 0.32, 0.42, 0.86, brCov);

        const dLens = Math.hypot(fx - 134, fy - 122) - 42;
        const lensCov = (1 - smoothstep(-0.75, 0.75, dLens)) * cardCov;
        if (lensCov > 0) {
          blendOver(col, 1, 1, 1, lensCov * 0.46);
          const ring = (1 - smoothstep(0, 2.2, Math.abs(dLens + 2))) * cardCov;
          blendOver(col, 1, 1, 1, ring * 0.75);
        }

        const border = (1 - smoothstep(0, 1.8, Math.abs(sdCard + 1))) * cardCov;
        blendOver(col, 0.9, 0.84, 0.78, border * 0.75);
      }

      const dDot = Math.hypot(fx - 224, fy - 40) - 14;
      const dotCov = 1 - smoothstep(-0.75, 0.75, dDot);
      if (dotCov > 0) blendOver(col, 1.0, 0.45, 0.52, dotCov * 0.72);

      writeRgba8(row, x * 4, col);
    }
    rows[y] = row;
  }

  const idat = encodeScanlinesToIdat(rows, ihdr, "adaptive", 5);
  const phys = new Uint8Array(9);
  phys.set(u32Be(11811), 0);
  phys.set(u32Be(11811), 4);
  phys[8] = 1;

  const doc = PngDocument.newEmpty();
  pushChunk(doc, "IHDR", encodeIhdrBytes(ihdr));
  pushChunk(doc, "sRGB", new Uint8Array([0]));
  pushChunk(doc, "gAMA", u32Be(45455));
  pushChunk(doc, "pHYs", phys);
  pushChunk(doc, "bKGD", new Uint8Array([0, 250, 0, 245, 0, 236]));
  pushChunk(doc, "tEXt", makeTextPayload("Author", "LovelyPNG Studio"));
  pushChunk(doc, "tEXt", makeTextPayload("Title", "Studio Bento Emblem"));
  pushChunk(doc, "IDAT", idat);
  pushChunk(doc, "IEND", new Uint8Array(0));
  return doc;
}

// ---------------------------------------------------------------------------
// 2. ai_artwork
// ---------------------------------------------------------------------------

function buildSampleExif() {
  const tags = [
    [0x010f, asciiBytes("LovelyCam Studio\0")],
    [0x0110, asciiBytes("Virtual Lens X1\0")],
    [0x0131, asciiBytes("LovelyPNG AI Workshop\0")],
    [0x0132, asciiBytes("2026:12:09 08:30:00\0")],
    [0x013b, asciiBytes("Studio Illustrator\0")],
  ];

  const headerSize = 8 + 2 + tags.length * 12 + 4;
  const valueParts = [];
  let valueLen = 0;
  const entries = [];

  for (const [tagId, val] of tags) {
    let offsetOrInline = 0;
    if (val.length > 4) {
      offsetOrInline = headerSize + valueLen;
      valueParts.push(val);
      valueLen += val.length;
      if (val.length % 2 === 1) {
        valueParts.push(new Uint8Array([0]));
        valueLen += 1;
      }
    }
    entries.push({ tagId, val, offsetOrInline });
  }

  const out = new Uint8Array(headerSize + valueLen);
  // TIFF header: Big-Endian "MM", magic 42, IFD0 offset 8
  out[0] = 0x4d;
  out[1] = 0x4d;
  out[2] = 0;
  out[3] = 42;
  out.set(u32Be(8), 4);
  // IFD0 entry count
  out[8] = (tags.length >>> 8) & 0xff;
  out[9] = tags.length & 0xff;

  let pos = 10;
  for (const e of entries) {
    out[pos] = (e.tagId >>> 8) & 0xff;
    out[pos + 1] = e.tagId & 0xff;
    out[pos + 2] = 0;
    out[pos + 3] = 2; // ASCII
    out.set(u32Be(e.val.length), pos + 4);
    if (e.val.length <= 4) {
      out.set(e.val, pos + 8);
    } else {
      out.set(u32Be(e.offsetOrInline), pos + 8);
    }
    pos += 12;
  }
  // Next IFD offset = 0
  pos += 4;
  for (const part of valueParts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function buildAiArtwork() {
  const w = 320;
  const h = 240;
  const ihdr = {
    width: w,
    height: h,
    bitDepth: 8,
    colorType: COLOR_TYPE.RGB,
    compression: 0,
    filter: 0,
    interlace: 0,
  };

  const horizonY = 158.0;
  const sunCx = 162.0;
  const sunCy = 104.0;
  const rows = new Array(h);

  for (let y = 0; y < h; y++) {
    const row = new Uint8Array(w * 3);
    const fy = y + 0.5;
    for (let x = 0; x < w; x++) {
      const fx = x + 0.5;
      const nx = fx / w;

      const inLake = fy > horizonY;
      let sampleY = fy;
      if (inLake) {
        const dy = fy - horizonY;
        const ripple =
          (Math.sin(dy * 0.55) * 2.4 + Math.sin(fx * 0.11 + dy * 0.2) * 1.1) *
          Math.min(1, Math.max(0.15, dy / 82));
        sampleY = Math.min(horizonY, Math.max(0, horizonY - dy * 1.15 + ripple));
      }

      const skyT = clamp01(sampleY / horizonY);
      let r = skyT < 0.5 ? lerp(0.16, 0.78, skyT * 2) : lerp(0.78, 1.0, (skyT - 0.5) * 2);
      let g = skyT < 0.5 ? lerp(0.18, 0.36, skyT * 2) : lerp(0.36, 0.74, (skyT - 0.5) * 2);
      let b = skyT < 0.5 ? lerp(0.42, 0.52, skyT * 2) : lerp(0.52, 0.44, (skyT - 0.5) * 2);

      const dSun = Math.hypot(fx - sunCx, sampleY - sunCy);
      const halo = Math.exp(-dSun * 0.022) * 0.55;
      r = Math.min(1, r + halo * 0.65);
      g = Math.min(1, g + halo * 0.42);
      b = Math.min(1, b + halo * 0.18);

      const sunDisc = 1 - smoothstep(28.5, 30.5, dSun);
      if (sunDisc > 0) {
        const sy = clamp01((sampleY - (sunCy - 30)) / 60);
        r = lerp(r, 1.0, sunDisc);
        g = lerp(g, lerp(0.95, 0.66, sy), sunDisc);
        b = lerp(b, lerp(0.74, 0.32, sy), sunDisc);
      }

      const dyCloud = sampleY - 62;
      const cloudBand =
        Math.exp(-(dyCloud * dyCloud) / 140) *
        (Math.sin(nx * 14) * 0.5 + 0.5) *
        (Math.cos(nx * 29 + 1.2) * 0.5 + 0.5);
      if (cloudBand > 0.25) {
        const cA = Math.min(0.45, Math.max(0, (cloudBand - 0.25) * 0.65));
        r = lerp(r, 1.0, cA);
        g = lerp(g, 0.78, cA);
        b = lerp(b, 0.68, cA);
      }

      const dxM1 = nx - 0.52;
      const m1H =
        112 -
        26 * Math.abs(Math.sin(nx * 4.7 + 0.3)) -
        12 * Math.cos(nx * 11.3) +
        18 * dxM1 * dxM1 * 3;
      if (sampleY > m1H) {
        const edge = smoothstep(m1H, m1H + 1.8, sampleY);
        const depth = clamp01((sampleY - m1H) / 50);
        r = lerp(r, lerp(0.42, 0.3, depth), edge);
        g = lerp(g, lerp(0.28, 0.22, depth), edge);
        b = lerp(b, lerp(0.5, 0.42, depth), edge);
      }

      const v2 = (nx - 0.51) * 5.2;
      const m2H =
        128 -
        32 * Math.min(1, Math.abs(nx - 0.14) * 4.5) +
        28 * Math.exp(-(v2 * v2)) -
        11 * Math.sin(nx * 19 + 0.8);
      if (sampleY > m2H) {
        const edge = smoothstep(m2H, m2H + 1.6, sampleY);
        const shade = clamp01((sampleY - m2H) / 40);
        r = lerp(r, lerp(0.26, 0.17, shade), edge);
        g = lerp(g, lerp(0.18, 0.14, shade), edge);
        b = lerp(b, lerp(0.36, 0.28, shade), edge);
      }

      const treeZig = Math.abs(Math.sin(fx * 0.45)) * 4.5 + Math.abs(Math.cos(fx * 1.1)) * 2.0;
      const bL = (nx - 0.08) * 5.5;
      const bR = (nx - 0.92) * 5.5;
      const bC = (nx - 0.5) * 4.0;
      const m3H =
        152 -
        24 * Math.exp(-(bL * bL)) -
        20 * Math.exp(-(bR * bR)) -
        treeZig * (1 - Math.exp(-(bC * bC)));
      if (sampleY > m3H) {
        const edge = smoothstep(m3H, m3H + 1.4, sampleY);
        r = lerp(r, 0.11, edge);
        g = lerp(g, 0.1, edge);
        b = lerp(b, 0.18, edge);
      }

      if (inLake) {
        const lakeT = clamp01((fy - horizonY) / (h - horizonY));
        r = lerp(r * 0.86, 0.14, lakeT * 0.55);
        g = lerp(g * 0.82, 0.15, lakeT * 0.55);
        b = lerp(b * 0.92, 0.26, lakeT * 0.45);

        const colDist = Math.abs(fx - sunCx) / (16 + lakeT * 28);
        const sWave = Math.sin(fy * 0.9 + Math.sin(fx * 0.08) * 2) * 0.5 + 0.5;
        const shimmer = (1 - smoothstep(0, 1, colDist)) * sWave * sWave;
        r = Math.min(1, r + shimmer * 0.48);
        g = Math.min(1, g + shimmer * 0.34);
        b = Math.min(1, b + shimmer * 0.14);
      }

      const off = x * 3;
      row[off] = (clamp01(r) * 255 + 0.5) | 0;
      row[off + 1] = (clamp01(g) * 255 + 0.5) | 0;
      row[off + 2] = (clamp01(b) * 255 + 0.5) | 0;
    }
    rows[y] = row;
  }

  const idat = encodeScanlinesToIdat(rows, ihdr, "adaptive", 5);
  const sdParams =
    "masterpiece, best quality, cozy sunset over alpine mountains, glowing golden sun, tranquil lake reflection, studio illustration\n" +
    "Negative prompt: lowres, blurry, watermark, text, jpeg artifacts\n" +
    "Steps: 28, Sampler: DPM++ 2M Karras, CFG scale: 7.0, Seed: 20261209, Size: 320x240, Model hash: 9a7f4c2e1b, Model: cozyStudioXL_v2";
  const comfyPrompt = JSON.stringify({
    3: {
      class_type: "KSampler",
      inputs: {
        seed: 20261209,
        steps: 28,
        cfg: 7.0,
        sampler_name: "dpmpp_2m",
        scheduler: "karras",
        denoise: 1.0,
        model: ["4", 0],
        positive: ["6", 0],
        negative: ["7", 0],
        latent_image: ["5", 0],
      },
    },
    4: {
      class_type: "CheckpointLoaderSimple",
      inputs: { ckpt_name: "cozyStudioXL_v2.safetensors" },
    },
    6: {
      class_type: "CLIPTextEncode",
      inputs: {
        text: "cozy sunset over alpine mountains, tranquil lake reflection, studio illustration",
        clip: ["4", 1],
      },
    },
    7: {
      class_type: "CLIPTextEncode",
      inputs: { text: "lowres, blurry, watermark", clip: ["4", 1] },
    },
  });
  const comfyWorkflow = JSON.stringify({
    last_node_id: 9,
    last_link_id: 7,
    nodes: [
      { id: 4, type: "CheckpointLoaderSimple", widgets_values: ["cozyStudioXL_v2.safetensors"] },
      {
        id: 6,
        type: "CLIPTextEncode",
        widgets_values: ["cozy sunset over alpine mountains, tranquil lake reflection"],
      },
      { id: 3, type: "KSampler", widgets_values: [20261209, "fixed", 28, 7.0, "dpmpp_2m", "karras", 1.0] },
    ],
    version: 0.4,
  });

  const doc = PngDocument.newEmpty();
  pushChunk(doc, "IHDR", encodeIhdrBytes(ihdr));
  pushChunk(doc, "sRGB", new Uint8Array([0]));
  pushChunk(doc, "gAMA", u32Be(45455));
  pushChunk(doc, "tEXt", makeTextPayload("parameters", sdParams));
  pushChunk(doc, "iTXt", makeItxtPayload("prompt", comfyPrompt));
  pushChunk(doc, "iTXt", makeItxtPayload("workflow", comfyWorkflow));
  pushChunk(doc, "tEXt", makeTextPayload("Software", "NovelAI"));
  pushChunk(doc, "tEXt", makeTextPayload("Description", "Cozy studio illustration"));
  pushChunk(doc, "tIME", new Uint8Array([0x07, 0xea, 12, 9, 8, 30, 0]));
  pushChunk(doc, "eXIf", buildSampleExif());
  pushChunk(doc, "IDAT", idat);
  pushChunk(doc, "IEND", new Uint8Array(0));
  return doc;
}

// ---------------------------------------------------------------------------
// 3. pixel_palette
// ---------------------------------------------------------------------------

function buildPixelPalette() {
  const palette = [
    [248, 244, 238], // 0: transparent bg (tRNS = 0)
    [136, 232, 238], // 1: outer crystal glow (tRNS = 72)
    [255, 174, 198], // 2: inner warm halo (tRNS = 156)
    [44, 34, 54],    // 3: deep plum outline
    [255, 246, 234], // 4: cream highlight fur
    [255, 214, 174], // 5: warm peach main fur
    [235, 168, 124], // 6: toasted caramel shade
    [255, 146, 166], // 7: rosy ears & cheek blush
    [72, 224, 218],  // 8: bright mint crystal
    [44, 178, 196],  // 9: medium teal crystal
    [32, 126, 166],  // 10: deep ocean crystal
    [255, 255, 255], // 11: specular highlight
    [255, 218, 92],  // 12: golden sparkle star
    [246, 108, 134], // 13: coral collar gem
    [156, 126, 218], // 14: lavender scarf
    [102, 82, 162],  // 15: violet scarf shade
  ];

  const sprite = [
    "0000011c11000000",
    "0000118b81100000",
    "00011389a3110000",
    "0011339a9331100c",
    "0113533333531100",
    "0135754445753100",
    "0235754445753200",
    "0234455555443200",
    "02353b5553b53200",
    "0235335753353200",
    "0237554445573200",
    "0123655555632100",
    "0013eefdfee31000",
    "0013efffdfe31000",
    "0001336663310000",
    "0000113331100000",
  ];

  const w = 256;
  const h = 256;
  const ihdr = {
    width: w,
    height: h,
    bitDepth: 8,
    colorType: COLOR_TYPE.INDEXED,
    compression: 0,
    filter: 0,
    interlace: 0,
  };

  const rows = new Array(h);
  for (let y = 0; y < h; y++) {
    const line = sprite[(y / 16) | 0];
    const row = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      row[x] = parseInt(line[(x / 16) | 0], 16);
    }
    rows[y] = row;
  }

  const idat = encodeScanlinesToIdat(rows, ihdr, "adaptive", 5);
  const plte = new Uint8Array(palette.length * 3);
  for (let i = 0; i < palette.length; i++) {
    plte[i * 3] = palette[i][0];
    plte[i * 3 + 1] = palette[i][1];
    plte[i * 3 + 2] = palette[i][2];
  }

  const doc = PngDocument.newEmpty();
  pushChunk(doc, "IHDR", encodeIhdrBytes(ihdr));
  pushChunk(doc, "sRGB", new Uint8Array([0]));
  pushChunk(doc, "PLTE", plte);
  pushChunk(doc, "tRNS", new Uint8Array([0, 72, 156]));
  pushChunk(doc, "bKGD", new Uint8Array([0]));
  pushChunk(
    doc,
    "tEXt",
    makeTextPayload("Comment", "16-color Indexed PNG (PLTE + tRNS partial alpha) for LovelyPNG Palette Lab")
  );
  pushChunk(doc, "IDAT", idat);
  pushChunk(doc, "IEND", new Uint8Array(0));
  return doc;
}

// ---------------------------------------------------------------------------
// 4. bouncing_apng
// ---------------------------------------------------------------------------

function renderBouncingOrbFrame(frameIdx, numFrames, w, h) {
  const phase = (frameIdx / numFrames) * TAU;
  const bounce = Math.pow(Math.sin(phase) * 0.5 + 0.5, 0.8);
  const cy = lerp(170, 82, bounce);
  const cx = 128 + Math.sin(phase * 0.5) * 6;

  const invBounce = 1 - bounce;
  const squash = 1 + invBounce * invBounce * invBounce * 0.18 - bounce * 0.06;
  const rx = 46 * squash;
  const ry = 46 / squash;

  const groundY = 216;
  const shadowRx = lerp(52, 26, bounce);
  const shadowRy = lerp(13, 7, bounce);
  const shadowStrength = lerp(0.42, 0.16, bounce);

  const starCoords = [];
  for (let s = 0; s < 3; s++) {
    const ang = phase + s * (TAU / 3);
    starCoords.push([cx + Math.cos(ang) * 68, cy + Math.sin(ang) * 32 - 8]);
  }

  const rows = new Array(h);
  const col = [0, 0, 0, 0];

  for (let y = 0; y < h; y++) {
    const row = new Uint8Array(w * 4);
    const fy = y + 0.5;
    for (let x = 0; x < w; x++) {
      const fx = x + 0.5;
      col[0] = 0;
      col[1] = 0;
      col[2] = 0;
      col[3] = 0;

      const sDist = Math.hypot((fx - cx) / shadowRx, (fy - groundY) / shadowRy);
      if (sDist < 1.35) {
        const sA = (1 - smoothstep(0.25, 1.25, sDist)) * shadowStrength;
        blendOver(col, 0.16, 0.12, 0.24, sA);
      }

      const glowD = Math.hypot(fx - cx, fy - cy);
      if (glowD < 86) {
        const g1 = 1 - smoothstep(34, 86, glowD);
        blendOver(col, 1.0, 0.56, 0.42, g1 * g1 * (0.28 + 0.12 * bounce));
      }

      const ex = (fx - cx) / rx;
      const ey = (fy - cy) / ry;
      const eDist = Math.hypot(ex, ey);
      const orbCov = 1 - smoothstep(0.97, 1.02, eDist);
      if (orbCov > 0) {
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, ex * ex + ey * ey)));
        const light = clamp01(ex * -0.45 + ey * -0.55 + nz * 0.72);
        const rim = Math.pow(1 - nz, 2.4);
        const grad = clamp01((ey + 1) * 0.5);

        let r = lerp(1.0, 0.92, grad) * (0.45 + 0.55 * light) + rim * 0.34;
        let g = lerp(0.58, 0.28, grad) * (0.42 + 0.58 * light) + rim * 0.24;
        let b = lerp(0.42, 0.48, grad) * (0.48 + 0.52 * light) + rim * 0.16;

        const specD = Math.hypot((ex + 0.34) * 1.4, (ey + 0.36) * 1.4);
        const spec1 = 1 - smoothstep(0.05, 0.32, specD);
        const spec = spec1 * spec1 * 0.85;
        r += spec;
        g += spec;
        b += spec;

        const coreD = (Math.abs(ex) + Math.abs(ey)) * 2.2;
        const core = (1 - smoothstep(0.42, 0.5, coreD)) * 0.32;
        r = Math.min(1, r + core);
        g = Math.min(1, g + core * 0.92);
        b = Math.min(1, b + core * 0.65);

        blendOver(col, r, g, b, orbCov);
      }

      for (let s = 0; s < 3; s++) {
        const sd = Math.abs(fx - starCoords[s][0]) + Math.abs(fy - starCoords[s][1]);
        if (sd < 9) {
          const sa = (1 - smoothstep(1.5, 8.5, sd)) * 0.85;
          blendOver(col, 1.0, 0.94, 0.62, sa);
        }
      }

      writeRgba8(row, x * 4, col);
    }
    rows[y] = row;
  }
  return rows;
}

function makeFctlBytes(seq, w, h, xOff, yOff, delayNum, delayDen, disposeOp, blendOp) {
  const out = new Uint8Array(26);
  out.set(u32Be(seq), 0);
  out.set(u32Be(w), 4);
  out.set(u32Be(h), 8);
  out.set(u32Be(xOff), 12);
  out.set(u32Be(yOff), 16);
  out[20] = (delayNum >>> 8) & 0xff;
  out[21] = delayNum & 0xff;
  out[22] = (delayDen >>> 8) & 0xff;
  out[23] = delayDen & 0xff;
  out[24] = disposeOp & 0xff;
  out[25] = blendOp & 0xff;
  return out;
}

function buildBouncingApng() {
  const w = 256;
  const h = 256;
  const numFrames = 8;
  const ihdr = {
    width: w,
    height: h,
    bitDepth: 8,
    colorType: COLOR_TYPE.RGBA,
    compression: 0,
    filter: 0,
    interlace: 0,
  };

  const doc = PngDocument.newEmpty();
  pushChunk(doc, "IHDR", encodeIhdrBytes(ihdr));
  pushChunk(doc, "sRGB", new Uint8Array([0]));

  const actl = new Uint8Array(8);
  actl.set(u32Be(numFrames), 0);
  actl.set(u32Be(0), 4); // infinite loop
  pushChunk(doc, "acTL", actl);

  let seq = 0;
  for (let frameIdx = 0; frameIdx < numFrames; frameIdx++) {
    const fctl = makeFctlBytes(seq++, w, h, 0, 0, 90, 1000, 1, 0);
    pushChunk(doc, "fcTL", fctl);

    const rows = renderBouncingOrbFrame(frameIdx, numFrames, w, h);
    const compressed = encodeScanlinesToIdat(rows, ihdr, "adaptive", 4);

    if (frameIdx === 0) {
      pushChunk(doc, "IDAT", compressed);
    } else {
      const fdat = new Uint8Array(4 + compressed.length);
      fdat.set(u32Be(seq++), 0);
      fdat.set(compressed, 4);
      pushChunk(doc, "fdAT", fdat);
    }
  }

  pushChunk(doc, "tEXt", makeTextPayload("Comment", "8-frame APNG generated by LovelyPNG"));
  pushChunk(doc, "IEND", new Uint8Array(0));
  return doc;
}

// ---------------------------------------------------------------------------
// 5. forensics_lab
// ---------------------------------------------------------------------------

const GLYPH_P = ["11110", "10001", "10001", "11110", "10000", "10000", "10000"];
const GLYPH_N = ["10001", "11001", "10101", "10011", "10001", "10001", "10001"];
const GLYPH_G = ["01110", "10001", "10000", "10111", "10001", "10001", "01110"];

function watermarkBitmapPixel(x, y) {
  const onOuterFrame =
    ((y === 28 || y === 29 || y === 226 || y === 227) && x >= 20 && x <= 236) ||
    ((x === 20 || x === 21 || x === 235 || x === 236) && y >= 28 && y <= 227);
  if (onOuterFrame) return true;

  const dx = Math.abs(x - 128);
  const dy = Math.abs(y - 72);
  if ((dx + dy >= 18 && dx + dy <= 24) || dx + dy <= 8) return true;

  if (y >= 116 && y < 172 && x >= 44 && x < 212) {
    const localY = ((y - 116) / 8) | 0;
    const relX = x - 44;
    const glyphSlot = (relX / 56) | 0;
    const inGlyphX = relX % 56;
    if (inGlyphX < 40) {
      const gx = (inGlyphX / 8) | 0;
      const glyph = glyphSlot === 0 ? GLYPH_P : glyphSlot === 1 ? GLYPH_N : glyphSlot === 2 ? GLYPH_G : null;
      if (glyph && localY < 7 && gx < 5) {
        return glyph[localY][gx] === "1";
      }
    }
  }

  if (y >= 192 && y < 204 && x >= 44 && x < 212) {
    return ((((x / 6) | 0) & 1) === 0) !== ((((x / 18) | 0) & 1) === 0);
  }
  return false;
}

function buildForensicsLab() {
  const w = 256;
  const h = 256;
  const ihdr = {
    width: w,
    height: h,
    bitDepth: 8,
    colorType: COLOR_TYPE.RGBA,
    compression: 0,
    filter: 0,
    interlace: 0,
  };

  // Embed clear CTF flag MSB-first in Red channel Bit 0 starting at (0, 0)
  const secretMsg = asciiBytes("flag{lovely_png_lab}\0");
  const msgBitLen = secretMsg.length * 8;

  const rows = new Array(h);
  const perRowFilters = new Uint8Array(h);

  for (let y = 0; y < h; y++) {
    const filterBand = y <= 50 ? 0 : y <= 101 ? 1 : y <= 152 ? 2 : y <= 203 ? 3 : 4;
    perRowFilters[y] = filterBand;
    const row = new Uint8Array(w * 4);
    const fy = y / h;

    for (let x = 0; x < w; x++) {
      const fx = x / w;
      const wave = (Math.sin(fx * TAU * 2 + fy * 4) * 0.5 + 0.5) * 0.25;
      let br, bg, bb;
      if (filterBand === 0) {
        br = 0.19 + wave * 0.4;
        bg = 0.26 + fx * 0.28;
        bb = 0.42 + fy * 0.2;
      } else if (filterBand === 1) {
        br = 0.16 + fx * 0.22;
        bg = 0.42 + wave * 0.35;
        bb = 0.48 + fx * 0.2;
      } else if (filterBand === 2) {
        br = 0.28 + wave * 0.3;
        bg = 0.46 + fx * 0.24;
        bb = 0.34 + fx * 0.16;
      } else if (filterBand === 3) {
        br = 0.58 + fx * 0.24;
        bg = 0.42 + wave * 0.3;
        bb = 0.22 + fx * 0.18;
      } else {
        br = 0.52 + wave * 0.32;
        bg = 0.26 + fx * 0.22;
        bb = 0.44 + fx * 0.24;
      }

      const dist = Math.sin(Math.hypot(x - 128, y - 128) / 16) * 0.04;
      let r = (clamp01(br + dist) * 255) | 0;
      const g = (clamp01(bg + dist) * 255) | 0;
      const b = (clamp01(bb + dist) * 255) | 0;

      const pixelLinear = y * w + x;
      let lsb = 0;
      if (pixelLinear < msgBitLen) {
        const byte = secretMsg[pixelLinear >>> 3];
        const bitShift = 7 - (pixelLinear & 7);
        lsb = (byte >>> bitShift) & 1;
      } else if (watermarkBitmapPixel(x, y)) {
        lsb = 1;
      }
      r = (r & 0xfe) | lsb;

      const off = x * 4;
      row[off] = r;
      row[off + 1] = g;
      row[off + 2] = b;
      row[off + 3] = 255;
    }
    rows[y] = row;
  }

  const idat = encodeScanlinesToIdat(rows, ihdr, { perRow: perRowFilters }, 5);
  const doc = PngDocument.newEmpty();
  pushChunk(doc, "IHDR", encodeIhdrBytes(ihdr));
  pushChunk(doc, "sRGB", new Uint8Array([0]));
  pushChunk(
    doc,
    "tEXt",
    makeTextPayload(
      "Hint",
      "Forensics Lab: Check 5 Scanline Filter bands, Red Bit-Plane 0 (LSB), and hidden payload after IEND!"
    )
  );
  pushChunk(doc, "IDAT", idat);
  pushChunk(doc, "IEND", new Uint8Array(0));
  doc.trailingData = asciiBytes(
    "PK\x03\x04LOVELYPNG_HIDDEN_TRAILER: Secret payload hidden after IEND chunk!"
  );
  return doc;
}

// ---------------------------------------------------------------------------
// 6. corrupted_demo (Tampered IHDR height with preserved genuine CRC-32)
// ---------------------------------------------------------------------------

function sdShield(px, py, cx, cy, halfW, halfH) {
  const dx = Math.abs(px - cx);
  const dy = py - cy;
  if (dy <= 0) {
    return sdRoundedBox(px, py, cx, cy, halfW, halfH, 24);
  }
  const t = Math.min(1.2, Math.max(0, dy / halfH));
  const maxX = halfW * Math.max(0, 1 - t * t * 0.92);
  const dSide = dx - maxX;
  const dBottom = dy - halfH;
  if (dBottom > 0 && dSide > 0) return Math.hypot(dSide, dBottom);
  return Math.max(dSide, dBottom);
}

function buildCorruptedDemo() {
  const trueW = 256;
  const trueH = 256;
  const trueIhdr = {
    width: trueW,
    height: trueH,
    bitDepth: 8,
    colorType: COLOR_TYPE.RGBA,
    compression: 0,
    filter: 0,
    interlace: 0,
  };

  const rows = new Array(trueH);
  const col = [0, 0, 0, 0];

  for (let y = 0; y < trueH; y++) {
    const row = new Uint8Array(trueW * 4);
    const fy = y + 0.5;
    for (let x = 0; x < trueW; x++) {
      const fx = x + 0.5;
      col[0] = 0;
      col[1] = 0;
      col[2] = 0;
      col[3] = 0;

      const sdPlateShadow = sdRoundedBox(fx, fy, 128, 136, 102, 102, 38);
      const shA = (1 - smoothstep(-2, 20, sdPlateShadow)) * 0.28;
      if (shA > 0) blendOver(col, 0.05, 0.16, 0.14, shA);

      const sdPlate = sdRoundedBox(fx, fy, 128, 126, 102, 102, 38);
      const plateCov = 1 - smoothstep(-0.75, 0.75, sdPlate);
      if (plateCov > 0) {
        const diag = (fx - 26 + (fy - 24)) / 408;
        blendOver(col, lerp(0.99, 0.94, diag), lerp(0.97, 0.9, diag), lerp(0.91, 0.8, diag), plateCov);

        const rim = (1 - smoothstep(0, 2.4, Math.abs(sdPlate + 3))) * plateCov;
        blendOver(col, 0.88, 0.69, 0.26, rim * 0.85);

        const angle = Math.atan2(fy - 122, fx - 128);
        const c12 = Math.cos(angle * 12) * 0.5 + 0.5;
        const rays = c12 * c12 * c12;
        const distCenter = Math.hypot(fx - 128, fy - 122);
        const rayA = (1 - smoothstep(30, 108, distCenter)) * rays * 0.22 * plateCov;
        if (rayA > 0) blendOver(col, 0.98, 0.76, 0.24, rayA);

        const sdSh = sdShield(fx, fy, 128, 122, 68, 76);
        const shCov = (1 - smoothstep(-0.75, 0.75, sdSh)) * plateCov;
        if (shCov > 0) {
          const ny = clamp01((fy - 46) / 152);
          const rightFacet = fx >= 128 ? 1 : 0;
          blendOver(
            col,
            lerp(0.06, 0.03, ny) + rightFacet * 0.02,
            lerp(0.56, 0.36, ny) - rightFacet * 0.06,
            lerp(0.46, 0.34, ny) - rightFacet * 0.03,
            shCov
          );

          const chevronY = 128 + Math.abs(fx - 128) * 0.55;
          const stripe1 = (1 - smoothstep(0, 5.5, Math.abs(fy - chevronY + 18))) * shCov;
          const stripe2 = (1 - smoothstep(0, 4.0, Math.abs(fy - chevronY - 2))) * shCov;
          blendOver(col, 0.22, 0.84, 0.68, stripe1 * 0.45);
          blendOver(col, 0.99, 0.82, 0.34, stripe2 * 0.65);

          const shBorder = (1 - smoothstep(0, 3.2, Math.abs(sdSh + 2.5))) * shCov;
          blendOver(col, 0.98, 0.78, 0.28, shBorder * 0.95);
        }

        const dSun = Math.hypot(fx - 128, fy - 108) - 22;
        const sunCov = (1 - smoothstep(-0.75, 0.75, dSun)) * plateCov;
        if (sunCov > 0) {
          const sy = clamp01((fy - 86) / 44);
          blendOver(col, lerp(1.0, 0.96, sy), lerp(0.92, 0.66, sy), lerp(0.52, 0.16, sy), sunCov);
        }

        const starD = Math.pow(Math.abs(fx - 128), 0.65) + Math.pow(Math.abs(fy - 108), 0.65);
        const starCov = (1 - smoothstep(5.2, 6.2, starD)) * plateCov;
        if (starCov > 0) blendOver(col, 1.0, 0.99, 0.94, starCov);

        const dBar = sdRoundedBox(fx, fy, 128, 152, 26, 7, 4);
        const barCov = (1 - smoothstep(-0.75, 0.75, dBar)) * plateCov;
        if (barCov > 0) blendOver(col, 0.99, 0.96, 0.88, barCov * 0.95);
      }

      writeRgba8(row, x * 4, col);
    }
    rows[y] = row;
  }

  const idat = encodeScanlinesToIdat(rows, trueIhdr, "adaptive", 5);
  const doc = PngDocument.newEmpty();
  pushChunk(doc, "IHDR", encodeIhdrBytes(trueIhdr));
  pushChunk(doc, "sRGB", new Uint8Array([0]));
  pushChunk(doc, "gAMA", u32Be(45455));
  pushChunk(
    doc,
    "tEXt",
    makeTextPayload(
      "RepairLab",
      "Intentionally damaged demo: IHDR height tampered 256->144 while preserving original CRC-32 for O(1) repair."
    )
  );
  pushChunk(doc, "IDAT", idat);
  pushChunk(doc, "IEND", new Uint8Array(0));

  // Tamper IHDR height from 256 -> 144 WITHOUT recalculating CRC (preserving genuine CRC-32!)
  const ihdrId = doc.chunks[0].id;
  const tamperedIhdr = { ...trueIhdr, height: 144 };
  doc.replaceChunkData(ihdrId, encodeIhdrBytes(tamperedIhdr), false);

  return doc;
}
