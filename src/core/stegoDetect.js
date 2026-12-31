/*
 * stegoDetect.js — 统一隐写检测 op（cat:'data'，run 型单向分析）。
 *
 * 定位：把原先散落的「只扫不嵌」纯检测 op 归一到一个入口，用 mode 参数细分。
 * 隐写按原理拆开后，编码/解码类隐写归入「文本隐写」（载体=文本字符特性）与
 * 「文件隐写」（载体=图像/音频/二进制/网络包字节结构）；而只做检测/分析、不改写
 * 载体的这一类统一收敛为本 op。
 *
 * 合并来源（旧 op id 与本 op 的 mode 一一对应，输出形态保持不变）：
 *   文本侧  zwScan / confusablesScan / unicodeNormalize / whitespaceScan /
 *           bidiScan / charInspect / invisibleViz / confusablesSkeleton
 *   文件侧  stegoQuickScan（PNG/JPEG/GIF 结构 · 元数据 · 尾随）
 *           stegdetect（JPEG DCT 系数统计 · 卡方攻击）
 *           zstegScan（LSB 位平面×通道×位序×行列全组合扫描）
 *
 * 实现说明：不做二次实现，直接 import 各原模块的导出函数按 mode 分派，
 * 保证与合并前逐字节同输出（各原实现文件保留为库，不再自我注册）。
 *
 * 参数说明：params 为各 mode 的并集。仅本 mode 用到的参数生效，其余忽略：
 *   - 文本类 mode 只读输入文本；文件类 mode 读拖入文件（rawBytes 通道）或粘贴的 hex/base64。
 *   - inputEnc 统一默认 auto（自动嗅探 hex/base64/UTF-8），较原先图片快速扫描的
 *     强制 base64 更宽松（纯文本通道的粘贴解析口径随之放宽，不改变拖文件通道行为）。
 *
 * 红线：算法层零 UI 依赖（仅 import registry + 各算法模块）；零外发；件内自注册；报告无 emoji。
 */
import { register } from "./registry.js";
import { DETECTION_EDUCATION } from "./detectionActionEducation.js";
import { zwScan, confusablesScan, unicodeNormalize, whitespaceScan, bidiScan, charInspect, INVISIBLE_NAMES, cpLabel } from "./stegoText.js";
import { invisibleViz } from "./invisibles.js";
import { skeletonReport } from "./confusables.js";
import { stegoQuickScan } from "./stegoQuickScan.js";
import { stegdetectRun } from "./stegdetect.js";
import { zstegRun } from "./zstegScan.js";

// mode → 下拉显示名（文本 / 文件两类混排，靠后缀标注载体）
const MODE_OPTIONS = [
  { value: "zwScan", label: "零宽 / 不可见字符扫描 + 二元自动试解（文本）" },
  { value: "confusablesScan", label: "同形异义字检测（文本）" },
  { value: "unicodeNormalize", label: "Unicode 规范化对比（文本）" },
  { value: "normaliseUnicode", label: "Normalise Unicode（输出规范化文本）" },
  { value: "whitespaceScan", label: "空白字符隐写检测（文本）" },
  { value: "bidiScan", label: "双向控制符检测 / Trojan Source（文本）" },
  { value: "charInspect", label: "字符属性透视（文本）" },
  { value: "invisibleViz", label: "不可见字符可视化 + 剥离（文本）" },
  { value: "confusablesSkeleton", label: "同形字骨架归一化（文本）" },
  { value: "stegoQuickScan", label: "图片隐写快速结构分析（PNG/JPEG/GIF）" },
  { value: "stegdetect", label: "JPEG DCT 隐写统计检测" },
  { value: "zstegScan", label: "PNG/BMP 联合隐写扫描（元数据 / 尾挂 / LSB）" },
];

const KNOWN_ZW_DELIMS = new Set([0x2060, 0xfeff, 0x200d]);

function _isPrintableCodePoint(cp) {
  if (cp === 0xfffd) return false;
  if ((cp >= 0x20 && cp <= 0x7e) || cp === 0x09 || cp === 0x0a || cp === 0x0d) return true;
  if (cp >= 0x4e00 && cp <= 0x9fff) return true;
  if (cp >= 0x3000 && cp <= 0x303f) return true;
  if (cp >= 0xff00 && cp <= 0xffef) return true;
  if (cp >= 0x00a1 && cp <= 0x024f) return true;
  return false;
}

function _textPrintableStats(str) {
  const chars = [...str];
  if (!chars.length) return { ratio: 0, asciiScore: 0 };
  let printable = 0, asciiWord = 0;
  for (const ch of chars) {
    const cp = ch.codePointAt(0);
    if (_isPrintableCodePoint(cp)) printable++;
    if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0x30 && cp <= 0x39)
      || cp === 0x20 || cp === 0x7b || cp === 0x7d || cp === 0x5f || cp === 0x2d) {
      asciiWord++;
    }
  }
  return { ratio: printable / chars.length, asciiScore: asciiWord / chars.length };
}

/**
 * 2 符号二元零宽自动试解：
 * 提取文本中的不可见格式字符序列，剔除首尾少量定界符（如 U+2060/U+FEFF）或
 * 明确的低频分组分隔符；若主体恰含 2 种零宽字符且长度 >= 8，双向尝试 A=0/B=1 与
 * A=1/B=0 按 8-bit MSB-first 打包为 UTF-8，保留可打印率 >= 75% 的明文候选。
 */
function autoDecodeBinaryZeroWidth(text) {
  const s = String(text ?? "");
  const seq = [];
  const counts = new Map();
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (INVISIBLE_NAMES[cp]) {
      seq.push(cp);
      counts.set(cp, (counts.get(cp) || 0) + 1);
    }
  }
  const distinctCps = [...counts.keys()];
  if (seq.length < 8 || distinctCps.length < 2) {
    return { totalInvisible: seq.length, distinctCps, bodyLength: 0, strippedDelimiters: [], twoSymbol: false, candidates: [] };
  }

  let body = seq;
  const strippedDelimiters = [];

  if (distinctCps.length > 2) {
    // 1) 尝试剔除首尾少量定界符（如 U+2060/U+FEFF 或仅在首尾少量出现的符号）
    const edgeSet = new Set();
    for (const cp of distinctCps) {
      const cnt = counts.get(cp) || 0;
      const atEdge = seq[0] === cp || seq[seq.length - 1] === cp;
      if (atEdge && (KNOWN_ZW_DELIMS.has(cp) || cnt <= 4 || cnt <= seq.length * 0.1)) {
        edgeSet.add(cp);
      }
    }
    if (edgeSet.size) {
      let lo = 0, hi = seq.length;
      const removed = new Map();
      while (lo < hi && edgeSet.has(seq[lo])) {
        removed.set(seq[lo], (removed.get(seq[lo]) || 0) + 1);
        lo++;
      }
      while (hi > lo && edgeSet.has(seq[hi - 1])) {
        removed.set(seq[hi - 1], (removed.get(seq[hi - 1]) || 0) + 1);
        hi--;
      }
      const trimmed = seq.slice(lo, hi);
      if (new Set(trimmed).size === 2) {
        body = trimmed;
        for (const [cp, cnt] of removed.entries()) strippedDelimiters.push({ cp, count: cnt, mode: "edge" });
      }
    }
  }

  if (new Set(body).size > 2) {
    // 2) 兜底：若存在 3 种不可见字符且其中一种为常见定界/分隔符（U+2060/U+FEFF/U+200D）
    //    且过滤它后主体恰剩 2 种字符，则剥离该定界符再试解
    const bodyCounts = new Map();
    for (const cp of body) bodyCounts.set(cp, (bodyCounts.get(cp) || 0) + 1);
    const bodyKeys = [...bodyCounts.keys()];
    if (bodyKeys.length === 3) {
      const delimCand = bodyKeys
        .filter((cp) => KNOWN_ZW_DELIMS.has(cp))
        .sort((a, b) => (bodyCounts.get(a) || 0) - (bodyCounts.get(b) || 0))[0];
      if (delimCand != null) {
        const filtered = body.filter((cp) => cp !== delimCand);
        if (new Set(filtered).size === 2) {
          strippedDelimiters.push({ cp: delimCand, count: bodyCounts.get(delimCand) || 0, mode: "delim" });
          body = filtered;
        }
      }
    }
  }

  const bodyUnique = [];
  for (const cp of body) {
    if (!bodyUnique.includes(cp)) bodyUnique.push(cp);
  }
  if (bodyUnique.length !== 2 || body.length < 8) {
    return {
      totalInvisible: seq.length, distinctCps, bodyLength: body.length,
      strippedDelimiters, twoSymbol: false, candidates: [],
    };
  }

  const [symA, symB] = bodyUnique;
  const candidates = [];
  const pairs = [
    [symA, symB],
    [symB, symA],
  ];
  for (const [zeroCp, oneCp] of pairs) {
    const byteLen = Math.floor(body.length / 8);
    if (byteLen <= 0) continue;
    const bytes = new Uint8Array(byteLen);
    for (let i = 0; i < byteLen; i++) {
      let v = 0;
      for (let b = 0; b < 8; b++) {
        v = (v << 1) | (body[i * 8 + b] === oneCp ? 1 : 0);
      }
      bytes[i] = v;
    }
    let decoded = "";
    let validUtf8 = true;
    try {
      decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      validUtf8 = false;
      decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
    const { ratio, asciiScore } = _textPrintableStats(decoded);
    if (decoded.length > 0 && ratio >= 0.75) {
      candidates.push({
        zeroCp,
        oneCp,
        mapping: `${cpLabel(zeroCp)}=0, ${cpLabel(oneCp)}=1`,
        text: decoded,
        bytes,
        bitLength: body.length,
        printableRatio: ratio,
        asciiScore,
        validUtf8,
      });
    }
  }

  candidates.sort((a, b) => {
    if (a.validUtf8 !== b.validUtf8) return a.validUtf8 ? -1 : 1;
    if (Math.abs(b.printableRatio - a.printableRatio) > 1e-6) return b.printableRatio - a.printableRatio;
    return b.asciiScore - a.asciiScore;
  });

  return {
    totalInvisible: seq.length,
    distinctCps,
    bodyLength: body.length,
    strippedDelimiters,
    twoSymbol: true,
    candidates,
  };
}

function zwScanEnhanced(text, p = {}) {
  const base = zwScan(text, p);
  const auto = autoDecodeBinaryZeroWidth(text);
  if (!auto.twoSymbol && !auto.candidates.length) return base;
  const lines = [base, "", "--- 2 符号二元零宽自动试解 ---"];
  if (auto.strippedDelimiters.length) {
    const dDesc = auto.strippedDelimiters.map((d) => `${cpLabel(d.cp)} ×${d.count}`).join("、");
    lines.push(`已剔除定界符：${dDesc}（主体 ${auto.bodyLength} 比特）`);
  } else {
    lines.push(`主体共 ${auto.bodyLength} 比特`);
  }
  if (auto.candidates.length) {
    lines.push(`自动反解候选明文（共 ${auto.candidates.length} 组，可打印率 ≥ 75%）：`);
    auto.candidates.forEach((c, idx) => {
      lines.push(`  [${idx + 1}] ${c.mapping}（可打印率 ${(c.printableRatio * 100).toFixed(1)}%，${c.bytes.length} 字节${c.validUtf8 ? "" : "，含非严格 UTF-8"}）：`);
      lines.push(`      ${c.text}`);
    });
  } else {
    lines.push("（双向 8-bit UTF-8 试解可打印率均 < 75%，未生成可读候选明文）");
  }
  return lines.join("\n");
}

// ============================================================
// run 主入口：按 mode 分派到原实现（逐字节同输出）
// ============================================================
/** 取 acceptsBytes 真字节通道（params.rawBytes）；无则 null，并归一化为 Uint8Array。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  if (ArrayBuffer.isView(b)) return b instanceof Uint8Array ? b : new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  return new Uint8Array(b);
}

function stegoDetectRun(text, p = {}) {
  const mode = p.mode || "zwScan";
  const zstegAction = p.zstegAction ?? "auto";
  if (!["auto", "scan", "extract"].includes(zstegAction)) throw new Error("Unknown LSB action");
  if (mode === "zstegScan") {
    const combo = String(p.exportCombo ?? "").trim();
    if (zstegAction === "scan" && combo) throw new Error("Scan mode does not accept an extraction combination");
    if (zstegAction === "extract" && !combo) throw new Error("Extract mode requires a bit/channel/order combination");
  }
 // 文件类 mode 共用：把 ArrayBuffer / DataView / 数组统一成 Uint8Array 再下传，
 // 否则下游 `rawBytes.length` 为 undefined（ArrayBuffer）或长度 0（DataView）会退回文本层。
  const rawBytes = rawBytesOf(p) ?? undefined;
  switch (mode) {
    case "zwScan": return zwScanEnhanced(text, {});
    case "confusablesScan": return confusablesScan(text, {});
    case "unicodeNormalize": return unicodeNormalize(text, { form: p.form });
    case "normaliseUnicode": {
      const form = String(p.form || "NFC").toUpperCase();
      if (!["NFC", "NFD", "NFKC", "NFKD"].includes(form)) throw new Error("Unknown Normalisation Form");
      return String(text == null ? "" : text).normalize(form);
    }
    case "whitespaceScan": return whitespaceScan(text, {});
    case "bidiScan": return bidiScan(text, {});
    case "charInspect": return charInspect(text, {});
    case "invisibleViz": return invisibleViz(text, {});
    case "confusablesSkeleton": return skeletonReport(text);
    case "stegoQuickScan":
      return stegoQuickScan(text, { inputEnc: p.inputEnc, rawBytes });
    case "stegdetect":
      return stegdetectRun(text, { comp: p.comp, sens: p.sens, rawBytes });
    case "zstegScan": {
      const zAct = String(p.zstegAction || "auto");
      const effectiveExport = zAct === "scan" ? "" : p.exportCombo;
      return zstegRun(text, {
        inputEnc: p.inputEnc, maxBit: p.maxBit, columnMajor: p.columnMajor,
        flagRegex: p.flagRegex, exportCombo: effectiveExport,
        exportMaxBytes: p.exportMaxBytes, rawBytes,
      });
    }
    default:
      return "未知检测模式：" + mode + "（可选：" + MODE_OPTIONS.map((o) => o.value).join(" / ") + "）";
  }
}

// ============================================================
// 注册
// ============================================================
register({
  id: "stegoDetect",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  education: DETECTION_EDUCATION.stegoDetect,
  metadataVersion: 1,
  actionDefault: "unreviewed",
  actionModes: [{"when":{"mode":"zwScan"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"confusablesScan"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"unicodeNormalize"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"normaliseUnicode"},"actionKind":"transform","verbs":{"run":"convert"}},{"when":{"mode":"whitespaceScan"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"bidiScan"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"charInspect"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"invisibleViz"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"confusablesSkeleton"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"stegoQuickScan"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"stegdetect"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"zstegScan","zstegAction":"scan"},"actionKind":"analyze","verbs":{"run":"analyze"}},{"when":{"mode":"zstegScan","zstegAction":"extract"},"actionKind":"transform","verbs":{"run":"extract"}}],
  tags: ["domain:analysis", "purpose:steganography"],
  cat: "data",
  name: "隐写检测（文本 / 文件）",
  desc: "统一隐写检测入口，mode 细分 12 种分析：文本侧零宽/不可见字符扫描（含 2 符号二元自动反解）、同形异义字、Unicode 规范化、空白隐写、双向控制符（Trojan Source）、字符属性透视、不可见字符可视化；文件侧 PNG/JPEG/GIF 结构快速分析、JPEG DCT 卡方检测、PNG/BMP 元数据+尾挂+LSB 联合扫描。只分析不改写载体，纯前端零外发。",
  acceptsBytes: true,
  params: [
    { key: "mode", label: "检测模式", type: "select", default: "zwScan", options: MODE_OPTIONS },
    { key: "form", label: "规范化形式（unicodeNormalize）", type: "select", default: "NFC",
      visibleWhen: { mode: ["unicodeNormalize", "normaliseUnicode"] },
      options: [
        { value: "NFC", label: "NFC（规范分解 + 合成）" },
        { value: "NFD", label: "NFD（规范分解）" },
        { value: "NFKC", label: "NFKC（兼容分解 + 合成）" },
        { value: "NFKD", label: "NFKD（兼容分解）" },
      ],
    },
    { key: "comp", label: "分析分量（stegdetect）", type: "select", default: "y",
      visibleWhen: { mode: "stegdetect" },
      options: [
        { value: "y", label: "仅 Y 亮度分量（快，jsteg/F5 主战场）" },
        { value: "all", label: "全部分量（Y+Cb+Cr，更全但更慢）" },
      ],
    },
    { key: "sens", label: "阈值灵敏度（stegdetect）", type: "select", default: "std",
      visibleWhen: { mode: "stegdetect" },
      options: [
        { value: "loose", label: "宽松（p≥0.2 即判出，易误报）" },
        { value: "std", label: "标准（p≥0.5）" },
        { value: "strict", label: "严格（p≥0.8，更少误报）" },
      ],
    },
    { key: "inputEnc", label: "输入编码（文本输入时）", type: "select", default: "auto",
      visibleWhen: { mode: ["stegoQuickScan", "zstegScan"] },
      options: [
        { value: "auto", label: "自动（hex/base64/UTF-8）" },
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
        { value: "utf8", label: "UTF-8 文本" },
      ],
    },
    { key: "zstegAction", label: "LSB 操作", labelKey: "ui.detectionMode.lsb", type: "select", default: "auto", visibleWhen: { mode: "zstegScan" }, options: [
      { value: "auto", label: "兼容自动模式", labelKey: "ui.actionMode.auto" },
      { value: "scan", label: "扫描分析", labelKey: "ui.detectionMode.scan" },
      { value: "extract", label: "提取指定组合", labelKey: "ui.detectionMode.extract" },
    ] },
    { key: "maxBit", label: "最大 bit 位（zstegScan，0..7）", type: "number", default: 0, visibleWhen: { mode: "zstegScan" } },
    { key: "columnMajor", label: "含列优先遍历（zstegScan）", type: "bool", default: false, visibleWhen: { mode: "zstegScan" } },
    { key: "flagRegex", label: "flag 正则（zstegScan，空=不加成）", type: "text", default: "flag\\{", visibleWhen: { mode: "zstegScan" } },
    { key: "exportCombo", label: "导出组合（zstegScan，如 bit0 rgb msb；空=扫描）", type: "text", default: "", visibleWhen: { mode: "zstegScan", zstegAction: ["auto", "extract"] } },
    { key: "exportMaxBytes", label: "导出上限字节（zstegScan，最大1048576）", type: "number", default: 65536, visibleWhen: { mode: "zstegScan", zstegAction: ["auto", "extract"] } },
  ],
  run: stegoDetectRun,
});

export { stegoDetectRun, MODE_OPTIONS, autoDecodeBinaryZeroWidth, zwScanEnhanced };