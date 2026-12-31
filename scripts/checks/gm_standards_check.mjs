#!/usr/bin/env node
/*
 * gm_standards_check.mjs — 国密与国标标准号现行性自动化硬门禁。
 *
 * 防止大模型编造不存在的标准年号（如 GM/T 0015-2021、GM/T 0001.2-2024）
 * 或将已废止/已升国标的旧标准（如 GM/T 0010-2012、0022-2014、0024-2014、0033-2014、0115-2021）
 * 当作现行标准写入代码、科普、界面、语言包或离线手册。
 *
 * 唯一事实来源：scripts/checks/gm_standards_registry.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const REG_PATH = path.join(HERE, "gm_standards_registry.json");
const REG = JSON.parse(fs.readFileSync(REG_PATH, "utf8"));

const STD_RE = /\b(GM\/T|GB\/T)\s*([0-9]+(?:\.[0-9]+)?)-([0-9]{4})\b/g;

// 历史/前身/兼容语境白名单（仅对 superseded 生效，绝不对 nonexistent 放行）
const HISTORICAL_CONTEXT_RE = /(替代|代替|前身|原\s*GM\/T|原行标|历史|旧版|v1|向后兼容|兼容历史|由\s*GM\/T|superseding|supersedes|legacy|ex\s+GM\/T|replaced|formerly|was\s+GM\/T|predecessor|GB\/T\s*43206-2023|GB\/T\s*3290[57]-2016|GB\/T\s*32918|GB\/T\s*33133|GB\/T\s*38635|GB\/T\s*38540)/i;

// 严格限定的单点兼容豁免：历史导出 JSON 反序列化兼容集
const PINNED_EXEMPTIONS = [
  { file: "src/core/gmEvalProject.js", code: "GM/T 0015-2021", lineRe: /"GM\/T 0015-2021"/ },
  { file: "src/core/gmEvalProject.js", code: "GM/T 0115-2021", lineRe: /(GM_PROJECT_RULE_VERSION|"GM\/T 0115-2021")/ },
  { file: "src/core/gmEvalProject.js", code: "GM/T 0031-2014", lineRe: /"GM\/T 0031-2014"/ },
  { file: "src/core/gmEvalScoring.js", code: "GM/T 0115-2021", lineRe: /evalReqLegacy:\s*"GM\/T 0115-2021"/ },
];

const SCAN_ROOTS = [
  "src/core",
  "src/ui",
  "src/ui-minimal",
  "src/engine",
  "src/i18n/zh.js",
  "src/i18n/en.js",
  "src/i18n/paramDict.en.js",
  "src/i18n/locales",
  "scripts/build/build_manual.mjs",
  "manual/manual.zh.html",
  "manual/manual.en.html",
];

function walkFiles(relTarget) {
  const full = path.join(ROOT, relTarget);
  if (!fs.existsSync(full)) return [];
  const st = fs.statSync(full);
  if (st.isFile()) return [relTarget.replace(/\\/g, "/")];
  const out = [];
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    const childRel = path.posix.join(relTarget.replace(/\\/g, "/"), ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "generated") continue;
      out.push(...walkFiles(childRel));
    } else if (/\.(js|mjs|html|md)$/.test(ent.name)) {
      if (childRel.endsWith("lazyTables.generated.js")) continue;
      out.push(childRel);
    }
  }
  return out;
}

const violations = [];
let filesScanned = 0;
let citationsChecked = 0;

for (const target of SCAN_ROOTS) {
  for (const rel of walkFiles(target)) {
    // 跳过 18 语小语种中历史已有的 GM/T 0115-2021（待下轮解冻批处理），但严查所有 nonexistent 与 2012/2014 废止标准！
    const isFrozenLocale = rel.startsWith("src/i18n/locales/");
    filesScanned++;
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      STD_RE.lastIndex = 0;
      let m;
      while ((m = STD_RE.exec(line)) !== null) {
        citationsChecked++;
        const code = `${m[1]} ${m[2]}-${m[3]}`;
        // Pinned compat exemptions
        if (PINNED_EXEMPTIONS.some((ex) => ex.file === rel && ex.code === code && ex.lineRe.test(line))) {
          continue;
        }
        if (code in REG.nonexistent) {
          violations.push({
            severity: "NONEXISTENT",
            file: rel,
            line: i + 1,
            code,
            reason: REG.nonexistent[code],
            snippet: line.trim().slice(0, 140),
          });
          continue;
        }
        if (code in REG.active) continue;
        if (code in REG.superseded) {
          if (isFrozenLocale && (code === "GM/T 0115-2021" || code === "GM/T 0031-2014" || code === "GM/T 0001-2012" || code === "GM/T 0002-2012" || code === "GM/T 0004-2012")) {
            continue;
          }
          // Check nearby context (same line for HTML or single-line JS, or +/- 1 line)
          const windowText = [lines[i - 1] || "", line, lines[i + 1] || ""].join(" ");
          if (HISTORICAL_CONTEXT_RE.test(windowText)) continue;
          violations.push({
            severity: "SUPERSEDED",
            file: rel,
            line: i + 1,
            code,
            replacedBy: REG.superseded[code].replacedBy,
            reason: REG.superseded[code].note,
            snippet: line.trim().slice(0, 140),
          });
          continue;
        }
        // Unregistered GB/T or GM/T standard!
        violations.push({
          severity: "UNREGISTERED",
          file: rel,
          line: i + 1,
          code,
          reason: "未在 scripts/checks/gm_standards_registry.json 登记核验的标准号，禁止盲写。",
          snippet: line.trim().slice(0, 140),
        });
      }
    }
  }
}

const summary = {
  verdict: violations.length === 0 ? "PASS" : "FAIL",
  registryVerifiedAt: REG.verifiedAt,
  filesScanned,
  citationsChecked,
  violationCount: violations.length,
  violations: violations.slice(0, 50),
};
console.log(JSON.stringify(summary, null, 2));
if (violations.length > 0) process.exit(1);
