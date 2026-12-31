/*
 * crc32Reverse.js — CRC32 反向碰撞（表驱动，cat:'analysis'）。
 *
 * 给定目标 CRC32 值，直接反推 4 字节 patch（不穷举）：
 * 标准 CRC32（poly 0xEDB88320，初始 0xFFFFFFFF，最终异或）逐字节前向表 + 反查表，
 * 从目标值逆推 4 字节使 calc(patch) == target。可附加「可打印字符前缀」搜索
 * （在指定字符集内枚举 2 字符前缀，再反推 4 字节补丁，得到可读的碰撞串）。
 *
 * 用途：CTF 中伪造文件 CRC（ZIP 伪加密/文件修复）、构造指定校验和的数据。
 * 与 crc32Collision（穷举式）互补：本 op 是解析解，O(1) 查表，快几个数量级。
 *
 * 红线：算法层零 UI 依赖（仅 registry）；零外发纯本地；件内自注册。
 * 契约：register({ id:"crc32Reverse", cat:"analysis", name, desc, params, run })。
 */
import { register } from "./registry.js";

const POLY = 0xedb88320 >>> 0;

// 标准前向表 + 反查表（MSB → 候选字节）
let TABLE = null;
let REV = null;
function ensureTables() {
  if (TABLE) return;
  TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? ((c >>> 1) ^ POLY) >>> 0 : (c >>> 1) >>> 0;
    TABLE[i] = c >>> 0;
  }
  REV = new Array(256);
  for (let i = 0; i < 256; i++) REV[i] = [];
  for (let j = 0; j < 256; j++) {
    const msb = TABLE[j] >>> 24;
    REV[msb].push(j);
  }
}

/** 前向 CRC32（累加器风格）：语义对齐参考 calc(bytes, accum)——内部从 ~init 开始 */
function crcStep(accum, b) {
  return (TABLE[(accum ^ b) & 0xff] ^ (accum >>> 8)) >>> 0;
}
function crcBytes(bytes, init) {
  let a = (~(init === undefined ? 0 : init)) >>> 0;
  for (const b of bytes) a = crcStep(a, b);
  return (~a) >>> 0;
}

/** 反向求解：给定目标 CRC（最终值）与当前累加器，反推 4 字节 patch。返回字节数组集合。 */
function findReverse(desiredFinal, accumInit) {
  ensureTables();
  const accum = (~accumInit) >>> 0;
  const target = (~desiredFinal) >>> 0;
  const solutions = [];
  // DFS 4 层：node = (寄存器高位, ...已选字节)
  const stack = [[target >>> 0]];
  while (stack.length) {
    const node = stack.pop();
    const msb = (node[0] >>> 24) & 0xff;
    for (const j of REV[msb]) {
      if (node.length === 4) {
        // 第 4 层：反推 4 字节
        let a = accum;
        const bytes = [];
        const full = node.slice(1).concat([j]);
        for (let i = 3; i >= 0; i--) {
          bytes.push((a ^ full[i]) & 0xff);
          a >>>= 8;
          a = (a ^ TABLE[full[i]]) >>> 0;
        }
        // 验证
        if (crcBytes(bytes, accumInit) === (desiredFinal >>> 0)) {
          solutions.push(bytes);
        }
      } else {
        stack.push([((node[0] ^ TABLE[j]) << 8) >>> 0].concat(node.slice(1), [j]));
      }
    }
  }
  // 去重
  const seen = new Set();
  const out = [];
  for (const sol of solutions) {
    const key = sol.join(",");
    if (!seen.has(key)) { seen.add(key); out.push(sol); }
  }
  return out;
}

function fmtHex(b) {
  return b.map((x) => x.toString(16).padStart(2, "0")).join(" ");
}

function crc16CcittFalse(bytes) {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xffff) : ((crc << 1) & 0xffff);
    }
  }
  return crc >>> 0;
}

function hexStrToBytes(hex) {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length < 6 || clean.length % 2 !== 0) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToCompactHex(b) {
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}

/** 单字节 CRC-16/32 错误定位与自动纠错：输入为「数据 + 尾部 2B/4B 校验值」的十六进制串（支持多行/带标签提取）。 */
function crcSingleByteRepairRun(text, p) {
  ensureTables();
  const algo = String((p && p.algo) || "crc16_ccitt_false");
  const crcLen = algo === "crc32" ? 4 : 2;
  const isCrc32 = algo === "crc32";
  const algoLabel = isCrc32 ? "CRC-32/IEEE (poly=0xEDB88320, 尾 4B 大端)" : "CRC-16/CCITT-FALSE (poly=0x1021, init=0xFFFF, 尾 2B 大端)";

  // 提取输入中每条 ≥(crcLen*2+4) 位的十六进制串（自动兼容门禁卡等带前缀标签文本）
  const entries = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const matches = trimmed.match(/(?:0x)?[0-9a-fA-F]{10,}/g);
    if (!matches) continue;
    // 取本行最长的偶数长度十六进制串
    const best = matches
      .map((m) => m.replace(/^0x/i, ""))
      .filter((m) => m.length >= (crcLen + 2) * 2 && m.length % 2 === 0)
      .sort((a, b) => b.length - a.length)[0];
    if (best) {
      const labelMatch = trimmed.match(/^([A-Za-z0-9_-]{2,24})\b/);
      entries.push({ label: labelMatch ? labelMatch[1] : `#${entries.length + 1}`, hex: best });
    }
  }
  if (!entries.length) {
    throw new Error("未检测到有效的「数据 + 尾部 CRC」十六进制串（请粘贴 hex，支持多行或带标签文本）");
  }

  const calc = (data) => (isCrc32 ? crcBytes(data, 0) : crc16CcittFalse(data));
  const readTail = (buf) => {
    const o = buf.length - crcLen;
    if (isCrc32) return ((buf[o] << 24) | (buf[o + 1] << 16) | (buf[o + 2] << 8) | buf[o + 3]) >>> 0;
    return ((buf[o] << 8) | buf[o + 1]) >>> 0;
  };
  const fmtCrc = (v) => "0x" + v.toString(16).padStart(crcLen * 2, "0");

  const lines = [];
  lines.push(`=== CRC 单字节错误定位与自动纠错（${algoLabel}）===`);
  lines.push(`共解析 ${entries.length} 条十六进制记录：`);
  lines.push("");

  for (const e of entries) {
    const buf = hexStrToBytes(e.hex);
    const data = buf.subarray(0, buf.length - crcLen);
    const expected = readTail(buf);
    const actual = calc(data);
    if (actual === expected) {
      lines.push(`[${e.label}] ✓ CRC 校验通过（数据 ${data.length}B，CRC=${fmtCrc(expected)}）`);
      continue;
    }
    lines.push(`[${e.label}] ✗ CRC 不匹配：期望 ${fmtCrc(expected)}，实算 ${fmtCrc(actual)}（尝试全字节单字节纠错…）`);
    const fixes = [];
    // 检查数据区单字节损坏
    const work = new Uint8Array(data);
    for (let pos = 0; pos < work.length; pos++) {
      const orig = work[pos];
      for (let cand = 0; cand < 256; cand++) {
        if (cand === orig) continue;
        work[pos] = cand;
        if (calc(work) === expected) {
          const full = new Uint8Array(buf);
          full[pos] = cand;
          fixes.push({ pos, orig, fixed: cand, dataHex: bytesToCompactHex(work), fullHex: bytesToCompactHex(full) });
        }
      }
      work[pos] = orig;
    }
    if (fixes.length === 0) {
      lines.push("  未找到单字节可修复解（可能存在多字节损坏或校验位本身损坏）。");
    } else {
      lines.push(`  ★ 找到 ${fixes.length} 个单字节修复候选（偏移 0 起）：`);
      for (const f of fixes.slice(0, 8)) {
        lines.push(`    offset=${f.pos} (0x${f.pos.toString(16)})  0x${f.orig.toString(16).padStart(2, "0")} → 0x${f.fixed.toString(16).padStart(2, "0")}`);
        lines.push(`    修复后数据(${data.length}B): ${f.dataHex}`);
        lines.push(`    修复后完整(${buf.length}B): ${f.fullHex}`);
      }
      if (fixes.length > 8) lines.push(`    … 其余 ${fixes.length - 8} 个候选已省略`);
    }
  }
  return lines.join("\n");
}

function crc32ReverseRun(text, p) {
  const mode = String((p && p.mode) || "reverse");
  if (mode === "singleByteRepair") return crcSingleByteRepairRun(text, p);
  const raw = String(text || "").trim();
  const crc = parseCrc(raw);
  if (crc === null) throw new Error("请输入目标 CRC32（hex，1-8 位，可带 0x 前缀）");
  const charSet = (p && p.charset) || "printable";
  const usePrefix = (p && p.prefix !== "none") ? (p.prefix || "printable") : "none";

  const lines = [];
  // 1. 纯 4 字节 patch
  const patches = findReverse(crc, 0);
  lines.push("== 4 字节补丁（使 CRC32 命中目标）==");
  for (const patch of patches.slice(0, 8)) {
    lines.push(`  ${fmtHex(patch)}  验证: ${crcBytes(patch, 0) === crc ? "OK" : "ERROR"}`);
  }
  if (!patches.length) lines.push("  （无解）");

  // 2. 可打印字符前缀搜索（2 字符前缀 + 4 字节补丁 → 6 字节可读串）
  if (usePrefix !== "none") {
    const cs = buildCharset(usePrefix);
    lines.push("== 可打印前缀 + 补丁（可读碰撞串）==");
    let n = 0;
    outer:
    for (const i of cs) {
      for (const j of cs) {
        const pre = [i, j];
        const sub = findReverse(crc, crcBytes(pre, 0));
        for (const patch of sub) {
          if (patch.every((b) => cs.includes(b))) {
            const full = pre.concat(patch);
            const s = String.fromCharCode(...full);
            lines.push(`  "${s}"  验证: ${crcBytes(full, 0) === crc ? "OK" : "ERROR"}`);
            if (++n >= 8) break outer;
          }
        }
      }
    }
    if (!n) lines.push("  （前缀字符集内无解）");
  }
  return lines.join("\n");
}

function parseCrc(raw) {
  let s = String(raw).trim().replace(/^0x/i, "").replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]{1,8}$/.test(s)) return null;
  return parseInt(s, 16) >>> 0;
}

function buildCharset(name) {
  if (name === "alnum") return [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((c) => c.charCodeAt(0));
  if (name === "digits") return [..."0123456789"].map((c) => c.charCodeAt(0));
  if (name === "hex") return [..."0123456789abcdef"].map((c) => c.charCodeAt(0));
  // printable 默认：ASCII 可见字符
  return Array.from({ length: 95 }, (_, i) => i + 32);
}

register({
  id: "crc32Reverse",
  metadataVersion: 1,
  actionKind: "attack",
  actionVerbs: {"run":"recover"},
  tags: ["domain:cryptography","purpose:cryptanalysis","data:text"],
  cat: "analysis",
  name: "CRC32 反向碰撞 / 单字节纠错",
  desc: "表驱动 CRC32 反向求解（给定目标 CRC32 反推 4 字节补丁 + 可打印前缀搜索）与 CRC-16/32 单字节错误定位自动纠错（直接粘贴含尾部 CRC 校验值的多行十六进制记录即可定位损坏字节并还原）",
  params: [
    { key: "mode", label: "模式", type: "select", default: "reverse",
      options: [
        { value: "reverse", label: "CRC32 反向碰撞（反推 4 字节补丁）" },
        { value: "singleByteRepair", label: "CRC-16/32 单字节错误定位与纠错" },
      ] },
    { key: "algo", label: "校验算法", type: "select", default: "crc16_ccitt_false", visibleWhen: { mode: "singleByteRepair" },
      options: [
        { value: "crc16_ccitt_false", label: "CRC-16/CCITT-FALSE (0x1021, init=0xFFFF)" },
        { value: "crc32", label: "CRC-32/IEEE (0xEDB88320)" },
      ] },
    { key: "prefix", label: "前缀字符集", type: "select", default: "printable", visibleWhen: { mode: "reverse" },
      options: [{ value: "printable", label: "可打印 ASCII" }, { value: "alnum", label: "字母数字" }, { value: "digits", label: "纯数字" }, { value: "hex", label: "hex 字符" }, { value: "none", label: "不搜前缀" }] },
  ],
  run: (text, p) => crc32ReverseRun(text, p),
});

export { crcBytes, crc16CcittFalse, findReverse, crc32ReverseRun, crcSingleByteRepairRun };
