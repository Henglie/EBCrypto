/*
 * gmt0005Ops.js — GM/T 0005-2021 随机性检测统一操作入口。
 *
 * 单一入口覆盖 GM/T 0005-2021 §5.1–§5.15 全部 15 项检测、规范性附录 A 三档配置与 §6 样本集双判据。
 * 底层纯数学内核见 src/core/gmt0005.js（零 UI 依赖，可独立摘取）。
 */
import { register } from "./registry.js";
import { hexToBytes } from "./bytesIo.js";
import {
  runGmt0005Suite,
  evaluateGmt0005SampleSet,
} from "./gmt0005.js";

function parseOptionalPosInt(raw, label) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return undefined;
  const s = String(raw).trim();
  if (!/^\d+$/.test(s)) throw new Error(`${label} 必须为正整数`);
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`${label} 必须为正整数`);
  return n;
}

function parseAlpha(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return 0.01;
  const v = Number(String(raw).trim());
  if (!Number.isFinite(v) || v <= 0 || v >= 1) throw new Error("显著性水平 alpha 须在 (0, 1) 内");
  return v;
}

function extractBytesOrBits(text, rawBytes, format) {
  let bytes = rawBytes instanceof Uint8Array ? rawBytes : (rawBytes ? new Uint8Array(rawBytes) : null);
  const str = String(text ?? "");
  if (format === "raw") {
    if (bytes && bytes.length > 0) return bytes;
    return new TextEncoder().encode(str);
  }
  if (bytes && bytes.length > 0) {
    // 若用户直接导入二进制文件，与展示文本字节不同，则优先走原字节
    const encoded = new TextEncoder().encode(str);
    const same = encoded.length === bytes.length && encoded.every((b, i) => b === bytes[i]);
    if (!same) return bytes;
  }
  const trimmed = str.trim();
  if (!trimmed) throw new Error("请输入比特串、Hex 或导入二进制样本文件");

  if (format === "binary") {
    const clean = trimmed.replace(/\s+/g, "");
    if (!/^[01]+$/.test(clean)) throw new Error("二进制输入仅允许 0、1 与空白字符");
    return clean;
  }
  if (format === "hex") {
    return hexToBytes(trimmed);
  }
  // auto: 纯 0/1 串（且长度>=8 或含非偶数 hex 特征）优先按比特串；否则若是偶数长度纯 hex 则按字节；否则按 UTF-8 原字节
  const compact = trimmed.replace(/\s+/g, "");
  if (/^[01]+$/.test(compact)) return compact;
  const hexCompact = trimmed.replace(/^0x/i, "").replace(/[\s:]/g, "");
  if (hexCompact.length >= 2 && hexCompact.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hexCompact)) {
    return hexToBytes(hexCompact);
  }
  return new TextEncoder().encode(str);
}

function buildCustomParams(method, paramM, paramQ) {
  const out = {};
  const mVal = parseOptionalPosInt(paramM, "paramM");
  const qRaw = paramQ === undefined || paramQ === null ? "" : String(paramQ).trim();
  switch (method) {
    case "M02":
    case "M03":
    case "M04":
    case "M12":
    case "M13":
      if (mVal !== undefined) out.m = mVal;
      break;
    case "M07":
      if (mVal !== undefined) out.m = mVal;
      if (qRaw === "ones" || qRaw === "zeros") out.mode = qRaw;
      else if (qRaw) throw new Error("M07 附加参数仅支持 ones 或 zeros（留空同时测两项）");
      break;
    case "M08":
      if (mVal !== undefined) out.k = mVal;
      break;
    case "M09":
      if (mVal !== undefined) out.d = mVal;
      break;
    case "M11":
      if (qRaw === "forward" || qRaw === "backward") out.mode = qRaw;
      else if (qRaw) throw new Error("M11 附加参数仅支持 forward 或 backward（留空同时测两项）");
      break;
    case "M14":
      if (mVal !== undefined) out.L = mVal;
      if (qRaw) out.Q = parseOptionalPosInt(qRaw, "paramQ");
      break;
    default:
      break;
  }
  return out;
}

function fmtNum(v) {
  if (v === null || v === undefined) return "-";
  if (!Number.isFinite(v)) return String(v);
  return v.toFixed(6);
}

function fmtParams(obj) {
  const entries = Object.entries(obj || {});
  return entries.length ? entries.map(([k, v]) => `${k}=${v}`).join(", ") : "-";
}

function formatSingleReport(res) {
  const lines = [
    `=== GM/T 0005-2021 随机性检测报告（单样本） ===`,
    `标准依据：${res.standard} | 位序：${res.bitOrder} | 有效位长：${res.bitLength} bit` +
      (res.discardedPaddingBits ? `（已舍弃尾部 ${res.discardedPaddingBits} bit）` : ""),
    `检测档位：${res.profile} | 显著性水平 α = ${res.alpha}` +
      (res.profile.startsWith("A") && !res.lengthMatchesNormative ? " | 注意：样本长度低于所选附录 A 规范长度" : ""),
    `单样本汇总：适用 ${res.applicableCount} 项，通过 ${res.passedCount} 项，未通过 ${res.failedCount} 项，不适用 ${res.notApplicableCount} 项 | 结论：${res.singleSamplePass ? "PASS" : (res.incomplete ? "FAIL（样本长度不足规范要求或跳过必测项）" : "FAIL")}`,
    "",
    "方法 | 条款 | 参数 | 统计量 V | P_value | Q_value | 结论 / 说明",
    "---|---|---|---|---|---|---",
  ];
  for (const it of res.items) {
    if (!it.applicable) {
      lines.push(`${it.method} ${it.name} | §${it.clause} | ${fmtParams(it.params)} | - | - | - | 不适用：${it.reason}`);
    } else {
      const tag = it.pass ? "PASS" : "FAIL";
      const note = it.degenerate ? ` (${it.note})` : (it.domainWarning ? ` (${it.domainWarning})` : "");
      lines.push(
        `${it.method} ${it.name} | §${it.clause} | ${fmtParams(it.params)} | ${fmtNum(it.statistic)} | ${fmtNum(it.P)} | ${fmtNum(it.Q)} | ${tag}${note}`
      );
    }
  }
  lines.push("");
  lines.push("声明：单样本统计通过仅表明本次序列未检出对应统计偏差，不等于密码学不可预测性或核准随机源证明；标准合规判定须按 §6 对 1000 个样本同时检验通过率（α=0.01，≥981）与 Q 值 10 分箱分布均匀性（α_T=0.0001）。");
  return lines.join("\n");
}

function formatSampleSetReport(evalRes, sampleBits) {
  const lines = [
    `=== GM/T 0005-2021 样本集总判定报告（§6） ===`,
    `样本数 s = ${evalRes.sampleCount} | 样本位长：${sampleBits} | α = ${evalRes.alpha} | α_T = ${evalRes.alphaT} | 均匀性分箱 k = ${evalRes.bins}`,
    `总判定：${evalRes.overallPass ? "PASS（全部独立项同时满足通过率与均匀性）" : (evalRes.incomplete ? "FAIL（样本长度/数量不足或跳过必测项，不满足 §6 完整判定前提）" : "FAIL（存在未通过项）")}`,
  ];
  if (evalRes.note) lines.push(`边界提示：${evalRes.note}`);
  lines.push("");
  lines.push("检测项 | 通过数/下限 | 通过率 | P_T (均匀性) | 10 分箱计数 | 结论");
  lines.push("---|---|---|---|---|---");
  for (const it of evalRes.items) {
    lines.push(
      `${it.key} | ${it.passCount}/${it.minPassCount} | ${(it.passRate * 100).toFixed(2)}% | ${fmtNum(it.uniformity.P_T)} | [${it.uniformity.counts.join(",")}] | ${it.itemPass ? "PASS" : "FAIL"}`
    );
  }
  lines.push("");
  lines.push("声明：统计检测用于识别随机序列统计缺陷，不单独证明物理熵源或硬件随机源合规。");
  return lines.join("\n");
}

register({
  id: "gmt0005",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputFormat"}}},
  cat: "analysis",
  name: "GM/T 0005 随机性检测",
  desc: "GM/T 0005-2021 全部 15 项二元序列随机性检测（支持附录 A 档位、单方法调试与 §6 样本集双判据）",
  acceptsBytes: true,
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:cryptography", "domain:analysis", "purpose:inspection", "data:bytes"],
  params: [
    {
      key: "inputFormat",
      label: "输入格式",
      labelKey: "param.gmt0005.inputFormat",
      type: "select",
      default: "auto",
      options: ["auto", "binary", "hex", "raw", "sampleSet"],
    },
    {
      key: "profile",
      label: "附录 A 档位",
      labelKey: "param.gmt0005.profile",
      type: "select",
      default: "auto",
      options: ["auto", "A1", "A2", "A3"],
    },
    {
      key: "method",
      label: "检测方法",
      labelKey: "param.gmt0005.method",
      type: "select",
      default: "all",
      options: ["all", "M01", "M02", "M03", "M04", "M05", "M06", "M07", "M08", "M09", "M10", "M11", "M12", "M13", "M14", "M15"],
    },
    {
      key: "bitLength",
      label: "有效位长（空为全部）",
      labelKey: "param.gmt0005.bitLength",
      type: "text",
      default: "",
    },
    {
      key: "alpha",
      label: "显著性水平 α",
      labelKey: "param.gmt0005.alpha",
      type: "text",
      default: "0.01",
    },
    {
      key: "paramM",
      label: "单方法主参数 (m/k/d/L)",
      labelKey: "param.gmt0005.paramM",
      type: "text",
      default: "",
    },
    {
      key: "paramQ",
      label: "单方法附加参数 (Q/模式)",
      labelKey: "param.gmt0005.paramQ",
      type: "text",
      default: "",
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "param.gmt0005.outputFormat",
      type: "select",
      default: "report",
      options: ["report", "json"],
    },
  ],
  run(text, p = {}) {
    const format = p.inputFormat || "auto";
    const profile = p.profile || "auto";
    const method = p.method || "all";
    const alpha = parseAlpha(p.alpha);
    const bitLength = parseOptionalPosInt(p.bitLength, "bitLength");
    const customParams = method !== "all" ? buildCustomParams(method, p.paramM, p.paramQ) : {};
    const outFmt = p.outputFormat || "report";

    if (format === "sampleSet") {
      const lines = String(text ?? "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw new Error("样本集模式需要至少 2 行样本（每行一条二进制串或 Hex 样本）");
      }
      const seriesMap = new Map();
      const bitLengths = new Set();
      let anyIncomplete = false;
      let totalSkipped = 0;
      for (let idx = 0; idx < lines.length; idx++) {
        const sampleInput = extractBytesOrBits(lines[idx], null, "auto");
        const suite = runGmt0005Suite(sampleInput, {
          profile,
          method,
          alpha,
          bitLength,
          customParams,
        });
        bitLengths.add(suite.bitLength);
        if (suite.incomplete) anyIncomplete = true;
        totalSkipped += suite.notApplicableCount;
        for (const it of suite.items) {
          if (!it.applicable) continue;
          const key = `${it.method}(${fmtParams(it.params)})`;
          if (!seriesMap.has(key)) seriesMap.set(key, []);
          seriesMap.get(key).push({ P: it.P, Q: it.Q });
        }
      }
      if (seriesMap.size === 0) {
        throw new Error("样本集中无适用检测项（请检查样本长度或所选档位/方法）");
      }
      const itemSeries = Array.from(seriesMap.entries()).map(([key, results]) => ({ key, results }));
      const evalRes = evaluateGmt0005SampleSet(itemSeries, {
        alpha,
        alphaT: 0.0001,
        bins: 10,
        incomplete: anyIncomplete || totalSkipped > 0,
        incompleteReason: (anyIncomplete || totalSkipped > 0)
          ? `One or more samples fell below normative length or skipped mandatory checks (skipped=${totalSkipped}).`
          : undefined,
      });
      if (outFmt === "json") return JSON.stringify(evalRes, null, 2);
      return formatSampleSetReport(evalRes, Array.from(bitLengths).join("/") + " bit");
    }

    const input = extractBytesOrBits(text, p.rawBytes, format);
    const res = runGmt0005Suite(input, {
      profile,
      method,
      alpha,
      bitLength,
      customParams,
    });
    if (outFmt === "json") return JSON.stringify(res, null, 2);
    return formatSingleReport(res);
  },
});
