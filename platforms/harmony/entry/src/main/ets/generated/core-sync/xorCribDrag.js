/*
 * xorCribDrag.js — XOR crib-drag 已知明文拖动异或 + Many-Time Pad 多密文分析（cat:'analysis'，单向 run）。
 *
 * 原理：
 * 1. 单密文 crib-drag：C = P XOR K，逐位置拖动已知明文 crib 输出 C[i:i+L] XOR crib 及可打印率。
 * 2. 多密文 Many-Time Pad（同密钥流复用）：粘贴 ≥2 行 Hex/Base64 密文（自动忽略说明行与 `01. ` 编号前缀），
 *    利用「空格 0x20 与英文字母异或仍落入字母区」的统计学特征自动推断密钥流；同时支持指定 (pinLine, pinOffset)
 *    钉死已知明文覆盖密钥字节，或在不指定行号时对全部密文行自动 crib-drag 定位最佳对齐并批量解密全部行。
 *
 * 红线：算法层零 UI 依赖，件内自注册，单向 run 输出报告。
 */
import { register } from "./registry.js";

// ============================================================
// 工具：hex / base64 → bytes
// ============================================================
function hexToBytes(s) {
  const clean = s.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length % 2) {
    throw new Error("hex 长度必须为偶数（实为 " + clean.length + "）");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.substr(i * 2, 2), 16);
  }
  return out;
}

function base64ToBytes(s) {
  const clean = s.replace(/\s/g, "");
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToHex(b) {
  let s = "";
  for (const x of b) s += x.toString(16).padStart(2, "0");
  return s;
}

// ============================================================
// parseInput：解析单条密文输入为字节数组
// ============================================================
export function parseInput(text, inputEnc = "auto") {
  const s = String(text || "").trim();
  if (!s) return new Uint8Array(0);
  if (inputEnc === "hex") return hexToBytes(s);
  if (inputEnc === "base64") return base64ToBytes(s);
  const stripped = s.replace(/\s/g, "");
  if (/^[0-9a-fA-F]+$/.test(stripped) && stripped.length % 2 === 0) {
    return hexToBytes(s);
  }
  return base64ToBytes(s);
}

/** 解析多行密文（自动剥离 `01. ` / `1:` / `c1 = ` 等前缀，跳过非密文中文/说明行）。 */
export function parseMultiLineCiphers(text, inputEnc = "auto") {
  const rawLines = String(text || "").split(/\r?\n/);
  const items = [];
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    // 剥离行首序号或赋值前缀，如 "01. ouKV..." / "1: aabb..." / "c1 = ..."
    let payload = trimmed.replace(/^(?:\d+\s*[.):：-]\s*|[A-Za-z_]\w*\s*[=:]\s*)/, "").trim();
    // 去掉行尾引号或逗号
    payload = payload.replace(/^["']|["'],?$/g, "").trim();
    if (payload.length < 8) continue;
    // 跳过含中文或明显自然语言空格句子的说明行
    if (/[^\x20-\x7e]/.test(payload)) continue;
    if (/\s/.test(payload) && !/^[0-9a-fA-F\s]+$/.test(payload)) continue;

    let bytes = null;
    if (inputEnc === "hex") {
      if (/^[0-9a-fA-F\s]+$/.test(payload)) {
        try { bytes = hexToBytes(payload); } catch { /* skip */ }
      }
    } else if (inputEnc === "base64") {
      if (/^[A-Za-z0-9+/=]+$/.test(payload) && payload.length % 4 === 0) {
        try { bytes = base64ToBytes(payload); } catch { /* skip */ }
      }
    } else {
      const compact = payload.replace(/\s+/g, "");
      if (/^[0-9a-fA-F]+$/.test(compact) && compact.length % 2 === 0 && compact.length >= 16) {
        try { bytes = hexToBytes(compact); } catch { /* skip */ }
      } else if (/^[A-Za-z0-9+/]+={0,2}$/.test(compact) && compact.length >= 12 && compact.length % 4 === 0) {
        try { bytes = base64ToBytes(compact); } catch { /* skip */ }
      }
    }
    if (bytes && bytes.length >= 6) {
      items.push({ raw: payload, bytes });
    }
  }
  return items;
}

/** 取视图真字节通道（params.rawBytes）；无则 null。 */
function rawBytesOf(p) {
  const b = p && p.rawBytes;
  if (b == null) return null;
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

// ============================================================
// 单密文 cribDrag：核心算法
// ============================================================
export function cribDrag(cipherBytes, cribBytes) {
  const results = [];
  const cLen = cipherBytes.length;
  const pLen = cribBytes.length;
  if (pLen === 0 || cLen === 0 || pLen > cLen) return results;
  for (let i = 0; i <= cLen - pLen; i++) {
    const xorBytes = new Uint8Array(pLen);
    let printableCount = 0;
    let printable = "";
    for (let j = 0; j < pLen; j++) {
      const b = cipherBytes[i + j] ^ cribBytes[j];
      xorBytes[j] = b;
      if (b >= 0x20 && b <= 0x7e) {
        printableCount++;
        printable += String.fromCharCode(b);
      } else {
        printable += ".";
      }
    }
    results.push({
      offset: i,
      xorBytes,
      printable,
      printableRatio: printableCount / pLen,
    });
  }
  return results;
}

// ============================================================
// 多密文 Many-Time Pad（同密钥流复用）统计与联合解密
// ============================================================
const EN_FREQ = {
  E: 12.7, T: 9.1, A: 8.2, O: 7.5, I: 7.0, N: 6.7, S: 6.3, H: 6.1, R: 6.0,
  D: 4.3, L: 4.0, C: 2.8, U: 2.8, M: 2.4, W: 2.4, F: 2.2, G: 2.0, Y: 2.0,
  P: 1.9, B: 1.5, V: 1.0, K: 0.8, J: 0.2, X: 0.2, Q: 0.1, Z: 0.1,
};

function scorePlainByte(b) {
  if (b === 0x20) return 4.6;
  if (b >= 0x61 && b <= 0x7a) return 2.8 + (EN_FREQ[String.fromCharCode(b - 32)] || 0.1) * 0.10;
  if (b >= 0x41 && b <= 0x5a) return 2.75 + (EN_FREQ[String.fromCharCode(b)] || 0.1) * 0.10;
  if (b >= 0x30 && b <= 0x39) return 1.8;
  if (b === 0x5f || b === 0x7b || b === 0x7d || b === 0x2d) return 1.6;
  if (b === 0x2e || b === 0x2c || b === 0x3a || b === 0x21 || b === 0x3f || b === 0x27 || b === 0x22) return 1.1;
  if (b >= 0x20 && b <= 0x7e) return -0.8;
  return -14.0;
}

export function solveManyTimePad(ciphers, opts = {}) {
  const maxLen = ciphers.reduce((m, c) => Math.max(m, c.length), 0);
  const key = new Uint8Array(maxLen);
  const known = new Uint8Array(maxLen); // 0=未知, 1=统计推断, 2=明文钉死

  // 1. 全 0..255 枚举 + 空格互异或投票 + 大小写一致性 + 英文频率联合打分
  for (let col = 0; col < maxLen; col++) {
    const active = [];
    for (let i = 0; i < ciphers.length; i++) {
      if (col < ciphers[i].length) active.push(ciphers[i][col]);
    }
    if (active.length < 2) continue;

    const spaceVotes = new Map();
    for (let i = 0; i < active.length; i++) {
      let votes = 0;
      for (let j = 0; j < active.length; j++) {
        if (i === j) continue;
        const x = active[i] ^ active[j];
        if (x === 0 || (x >= 0x41 && x <= 0x5a) || (x >= 0x61 && x <= 0x7a)) votes++;
      }
      const k = active[i] ^ 0x20;
      if (votes > (spaceVotes.get(k) || 0)) spaceVotes.set(k, votes);
    }

    let bestK = 0;
    let bestScore = -1e9;
    let bestPrintable = 0;
    for (let k = 0; k < 256; k++) {
      let sc = 0;
      let pr = 0;
      let upper = 0, lower = 0, alphaSpace = 0;
      for (let i = 0; i < active.length; i++) {
        const p = active[i] ^ k;
        if (p >= 0x20 && p <= 0x7e) pr++;
        if (p >= 0x41 && p <= 0x5a) { upper++; alphaSpace++; }
        else if (p >= 0x61 && p <= 0x7a) { lower++; alphaSpace++; }
        else if (p === 0x20) { alphaSpace++; }
        sc += scorePlainByte(p);
      }
      // 同一列若全为纯大写+空格或纯小写+空格，给予强一致性加分（大幅消除大小写/符号混杂）
      if (upper > 0 && lower === 0 && alphaSpace === active.length) sc += 2.2;
      else if (lower > 0 && upper === 0 && alphaSpace === active.length) sc += 2.2;
      const v = spaceVotes.get(k) || 0;
      if (v >= Math.max(2, Math.floor((active.length - 1) * 0.6))) sc += 1.2 + v * 0.2;
      if (sc > bestScore) {
        bestScore = sc;
        bestK = k;
        bestPrintable = pr;
      }
    }
    key[col] = bestK;
    known[col] = bestPrintable === active.length ? 1 : 0;
  }

  // 2. 若提供 crib + pinLine（1-based），钉死对应列的精确密钥字节
  const cribBytes = opts.cribBytes && opts.cribBytes.length ? opts.cribBytes : null;
  const pinLine = Number(opts.pinLine) || 0;
  const pinOffset = Math.max(0, Number(opts.pinOffset) || 0);
  if (cribBytes && pinLine >= 1 && pinLine <= ciphers.length) {
    const target = ciphers[pinLine - 1];
    for (let j = 0; j < cribBytes.length && pinOffset + j < target.length; j++) {
      key[pinOffset + j] = target[pinOffset + j] ^ cribBytes[j];
      known[pinOffset + j] = 2;
    }
  }

  // 3. 若提供 crib 但未指定 pinLine（=0），全行自动 crib-drag 找让所有行同时最可读的对齐
  const cribAlignments = [];
  if (cribBytes && pinLine === 0) {
    for (let li = 0; li < ciphers.length; li++) {
      const ci = ciphers[li];
      if (cribBytes.length > ci.length) continue;
      for (let off = 0; off <= ci.length - cribBytes.length; off++) {
        let totalSc = 0;
        let allPrint = true;
        let totalCells = 0;
        let printCells = 0;
        for (let j = 0; j < cribBytes.length; j++) {
          const kByte = ci[off + j] ^ cribBytes[j];
          for (let lj = 0; lj < ciphers.length; lj++) {
            if (off + j >= ciphers[lj].length) continue;
            const pb = ciphers[lj][off + j] ^ kByte;
            totalCells++;
            if (pb >= 0x20 && pb <= 0x7e) printCells++;
            else allPrint = false;
            totalSc += scorePlainByte(pb);
          }
        }
        if (printCells / (totalCells || 1) >= 0.9) {
          cribAlignments.push({
            line: li + 1,
            offset: off,
            allPrint,
            ratio: printCells / (totalCells || 1),
            avgScore: totalSc / (totalCells || 1),
          });
        }
      }
    }
    cribAlignments.sort((a, b) => (b.allPrint - a.allPrint) || (b.avgScore - a.avgScore));
    // 自动采用最高分全可打印对齐钉死密钥列，直接帮用户解出全部行
    if (cribAlignments.length > 0 && cribAlignments[0].allPrint) {
      const top = cribAlignments[0];
      const target = ciphers[top.line - 1];
      for (let j = 0; j < cribBytes.length && top.offset + j < target.length; j++) {
        key[top.offset + j] = target[top.offset + j] ^ cribBytes[j];
        known[top.offset + j] = 2;
      }
    }
  }

  // 4. 用最终密钥流解密所有行
  const plainLines = ciphers.map((c) => {
    let s = "";
    for (let i = 0; i < c.length; i++) {
      const b = c[i] ^ key[i];
      s += (b >= 0x20 && b <= 0x7e) ? String.fromCharCode(b) : ".";
    }
    return s;
  });

  // 提取潜在 flag
  const flags = [];
  const flagRe = /[A-Za-z0-9_]{2,12}\{[ -~]{4,120}\}/g;
  for (const pl of plainLines) {
    let m;
    while ((m = flagRe.exec(pl)) !== null) {
      if (!flags.includes(m[0])) flags.push(m[0]);
    }
  }

  return { maxLen, key, known, plainLines, cribAlignments, flags };
}

function xorMtpReport(text, p, parsedCiphers) {
  const crib = String((p && p.crib) || "");
  const cribBytes = crib ? new TextEncoder().encode(crib) : null;
  const pinLine = Number((p && p.pinLine) || 0);
  const pinOffset = Math.max(0, Number((p && p.pinOffset) || 0));

  const res = solveManyTimePad(parsedCiphers.map((x) => x.bytes), { cribBytes, pinLine, pinOffset });
  const lines = [];
  lines.push("=== Many-Time Pad（同密钥流多密文联合分析）===");
  lines.push(`解析密文行数: ${parsedCiphers.length}，最大长度: ${res.maxLen} 字节`);
  let statCols = 0, pinCols = 0;
  for (let i = 0; i < res.maxLen; i++) {
    if (res.known[i] === 1) statCols++;
    else if (res.known[i] === 2) pinCols++;
  }
  lines.push(`密钥流恢复状态: 统计高置信 ${statCols} 列，已知明文钉死 ${pinCols} 列（共 ${res.maxLen} 列）`);
  if (crib) {
    if (pinLine >= 1 && pinLine <= parsedCiphers.length) {
      lines.push(`已钉死明文: 第 ${pinLine} 行 @ 偏移 ${pinOffset} = "${crib}"`);
    } else if (res.cribAlignments.length > 0) {
      const top = res.cribAlignments[0];
      lines.push(`自动 crib-drag 命中 ${res.cribAlignments.length} 处高可读对齐，已采用 Top #1：第 ${top.line} 行 @ 偏移 ${top.offset}（可读率 ${(top.ratio * 100).toFixed(0)}%）`);
    } else {
      lines.push(`未找到与所有行兼容的 crib "${crib}" 对齐位置，已仅按空格统计输出。`);
    }
  }
  if (res.flags.length) {
    lines.push("");
    lines.push(`★ 检出疑似 Flag: ${res.flags.join(" , ")}`);
  }
  lines.push("");
  lines.push("--- 联合解密结果（可挑不顺畅的片段填入 crib + pinLine + pinOffset 迭代钉死）---");
  res.plainLines.forEach((pl, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    lines.push(`[${num}] ${pl.replace(/\s+$/, "")}`);
  });
  if (res.cribAlignments.length > 1) {
    lines.push("");
    lines.push("--- 其他高分 crib 对齐候选（前 5）---");
    res.cribAlignments.slice(0, 5).forEach((a, i) => {
      lines.push(`  #${i + 1}  第 ${a.line} 行 @ 偏移 ${a.offset}  可读率 ${(a.ratio * 100).toFixed(0)}%  均分 ${a.avgScore.toFixed(2)}`);
    });
  }
  lines.push("");
  lines.push("--- 推断密钥流（hex）---");
  lines.push(bytesToHex(res.key));
  return lines.join("\n");
}

// ============================================================
// run：自动分流（多密文 MTP vs 单密文 crib-drag）
// ============================================================
function xorCribDragRun(text, p) {
  const mode = String((p && p.mode) || "auto");
  const crib = String((p && p.crib) || "");
  const inputEnc = String((p && p.inputEnc) || "auto");
  const rawBytes = rawBytesOf(p);

  // 多密文 Many-Time Pad 模式（显式 mtp，或 auto 下检测到 ≥2 条密文行且无二进制 rawBytes）
  if (!rawBytes && (mode === "mtp" || mode === "auto")) {
    const multi = parseMultiLineCiphers(text, inputEnc);
    if (multi.length >= 2) {
      return xorMtpReport(text, p, multi);
    }
    if (mode === "mtp") {
      return "=== Many-Time Pad（同密钥流多密文联合分析）===\n✗ 至少需要 2 行有效 Hex 或 Base64 密文（当前解析到 " + multi.length + " 行）。";
    }
  }

  const lines = [];
  lines.push("=== XOR crib-drag 已知明文拖动异或 ===");

  let cipherBytes;
  try {
    cipherBytes = rawBytes || parseInput(text, inputEnc);
  } catch (err) {
    lines.push("✗ 密文解析失败：" + err.message);
    return lines.join("\n");
  }

  const cribBytes = new TextEncoder().encode(crib);

  lines.push(`密文长度: ${cipherBytes.length} 字节`);
  lines.push(`crib: "${crib}" (${cribBytes.length} 字节)`);
  lines.push("");

  if (cipherBytes.length === 0) {
    lines.push("✗ 密文为空");
    return lines.join("\n");
  }
  if (cribBytes.length === 0) {
    lines.push("✗ crib 为空，请输入已知明文片段（若为多密文同密钥流，直接粘贴 ≥2 行 Base64/Hex 密文即可自动空格统计恢复）");
    return lines.join("\n");
  }
  if (cribBytes.length > cipherBytes.length) {
    lines.push(
      `✗ crib 长度 (${cribBytes.length}) 大于密文长度 (${cipherBytes.length})，无法拖动`
    );
    return lines.join("\n");
  }

  const results = cribDrag(cipherBytes, cribBytes);
  lines.push(`拖动位置: 0 .. ${results.length - 1}（共 ${results.length} 个）`);
  lines.push("");

  lines.push("偏移\t可打印率\thex\t\t\tASCII");
  lines.push("-".repeat(64));
  for (const r of results) {
    const hex = bytesToHex(r.xorBytes);
    const pct = (r.printableRatio * 100).toFixed(0);
    const marker =
      r.printableRatio === 1 ? " ★" : r.printableRatio >= 0.8 ? " ○" : "";
    lines.push(`${r.offset}\t${pct}%\t\t${hex}\t\t${r.printable}${marker}`);
  }
  lines.push("");
  lines.push("说明: ★ = 全可打印（疑似正确对齐），○ = 高可打印率（≥80%）");
  lines.push(
    "原理: C[i:i+L] XOR crib = K[i:i+L]（密钥片段）；密钥为可打印文本时该位置可打印率高"
  );
  return lines.join("\n");
}

// ============================================================
// 注册
// ============================================================
register({
  id: "xorCribDrag",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputEnc"}}},
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"attack"},
  tags: ["domain:cryptography","purpose:analysis","data:bytes"],
  acceptsBytes: true,
  cat: "analysis",
  name: "XOR crib-drag / 多密文流密码分析",
  desc: "单密文已知明文拖动异或（C XOR crib）+ 多密文 Many-Time Pad（同密钥流复用）联合工作台：粘贴 ≥2 行 Base64/Hex 密文自动按空格统计恢复密钥流，支持指定行偏移钉死已知明文与跨行 crib-drag 自动对齐",
  params: [
    {
      key: "mode",
      label: "分析模式",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动（单行=单密文拖动；多行≥2=多密文 MTP）" },
        { value: "single", label: "单密文 crib-drag 拖动" },
        { value: "mtp", label: "多密文 Many-Time Pad 联合分析" },
      ],
    },
    { key: "crib", label: "已知明文片段 (crib)", type: "text", default: "" },
    {
      key: "pinLine",
      label: "钉死明文所在行（1起；0=自动跨行匹配）",
      type: "number",
      default: 0,
      visibleWhen: { mode: ["auto", "mtp"] },
    },
    {
      key: "pinOffset",
      label: "钉死明文起始偏移（字节，0起）",
      type: "number",
      default: 0,
      visibleWhen: { mode: ["auto", "mtp"] },
    },
    {
      key: "inputEnc",
      label: "密文编码",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动" },
        { value: "hex", label: "hex" },
        { value: "base64", label: "base64" },
      ],
    },
  ],
  run: xorCribDragRun,
});

export { xorCribDragRun };
