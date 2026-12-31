/*
 * gmEvalView.js — 商用密码应用安全性评估量化评估交互工作台（路由 #/gmeval）。
 *
 * 严格遵循项目 UI 规范：
 *   - M3 温和红令牌（复用 theme.css / refinement.css 全部语义变量，自动适配暗/亮主题与 5 套色板）
 *   - 零液态玻璃、零彩色 Emoji（仅黑白几何 Material Symbols SVG）、无顶部多页签栏、无历史面板
 *   - 100% 纯前端离线计算、导出与草稿缓存（localStorage 显式可清空草稿），零外部网络请求
 *   - 动效归属 state-controls-and-view：使用 setDisclosure / animateFeedback / showToast
 */

import {
  GB39786_DOMAINS,
  GB39786_INDICATORS,
  MODALITY_WEIGHTS,
  scoreDakUnit,
  getGmEvalTemplate,
  getGmEvalPreset,
  evaluateGmAssessment,
  exportGmEvalMarkdown,
  exportGmEvalCsv,
  exportGmEvalJson,
  importGmEvalJson,
  switchGmEvalLevel,
} from "../engine/domains/gm.js";
import { icon as iconSvg } from "./icons.js";
import { setDisclosure, animateFeedback, enterSurface } from "./expressiveMotion.js";
import { showToast } from "./controlFeedback.js";
import { writeClipboardText } from "./clipboard.js";
import { downloadBytes } from "./download.js";
import { createNumberStepper } from "./sharedControls.js";
import { t, isCnBaseLocale, onLocaleChange } from "../i18n/index.js";

export const GM_EVAL_DRAFT_KEY = "ebctf_gmeval_draft_v1";
const STYLE_ID = "ebctf-gm-eval-styles";

const FALLBACK_TEXT = {
  "ui.gmEval.title": ["商用密码应用安全性评估量化工作台", "GB/T 43206-2023 Quantitative Evaluation Workbench"],
  "ui.gmEval.subtitle": [
    "依据 GB/T 39786-2021 与 GB/T 43206-2023（原 GM/T 0115-2021）执行 8 大安全层面 41 项指标的 D/A/K 量化打分、N/A 权重归一化、弥补修正与高风险判定，全程本地离线运行。",
    "Evaluate all 41 indicators across 8 domains under GB/T 39786-2021 & GB/T 43206-2023 (ex GM/T 0115-2021) with D/A/K scoring, N/A weight normalization, risk compensations, and high-risk veto checks strictly offline.",
  ],
  "ui.gmEval.levelLabel": ["安全保护等级", "Security Level"],
  "ui.gmEval.level1": ["第一级", "Level 1"],
  "ui.gmEval.level2": ["第二级", "Level 2"],
  "ui.gmEval.level3": ["第三级（默认）", "Level 3 (Default)"],
  "ui.gmEval.level4": ["第四级", "Level 4"],
  "ui.gmEval.loadDemo": ["加载示例系统", "Load Demo Preset"],
  "ui.gmEval.fillCompliant": ["一键全符合", "Fill All Compliant"],
  "ui.gmEval.reset": ["重置 / 清空草稿", "Reset / Clear Draft"],
  "ui.gmEval.systemName": ["被测系统名称", "Target System Name"],
  "ui.gmEval.systemNamePlaceholder": ["输入信息系统名称（可选）", "Information system name (optional)"],
  "ui.gmEval.assessor": ["测评人员 / 机构", "Assessor / Organization"],
  "ui.gmEval.assessorPlaceholder": ["输入测评员或机构（可选）", "Assessor name (optional)"],
  "ui.gmEval.date": ["测评日期", "Assessment Date"],
  "ui.gmEval.kpiTotal": ["量化总分 (0-100)", "Total Score (0-100)"],
  "ui.gmEval.kpiTechMgmt": ["技术 {0} / 70 · 管理 {1} / 30", "Tech {0} / 70 · Mgmt {1} / 30"],
  "ui.gmEval.kpiVerdict": ["综合结论", "Overall Verdict"],
  "ui.gmEval.kpiHighRisk": ["高风险项计数", "High-Risk Count"],
  "ui.gmEval.kpiComp": ["已补录弥补项", "Compensations"],
  "ui.gmEval.kpiApplicable": ["适用 {0} / {1} 项", "{0} / {1} applicable"],
  "ui.gmEval.domainBarsTitle": ["8 大安全层面得分分布", "8-Domain Score Breakdown"],
  "ui.gmEval.allDomains": ["全部层面", "All Domains"],
  "ui.gmEval.onlyIssues": ["仅看失分 / 高风险 / 已弥补", "Issues / High Risk / Compensated Only"],
  "ui.gmEval.searchPlaceholder": ["搜索指标名称 / 条款 / 记录…", "Filter indicator / clause / notes…"],
  "ui.gmEval.colDomain": ["层面", "Domain"],
  "ui.gmEval.colIndicator": ["指标要求", "Indicator & Requirement"],
  "ui.gmEval.colApplicable": ["适用", "Applicable"],
  "ui.gmEval.colD": ["D (算法)", "D (Algo)"],
  "ui.gmEval.colA": ["A (技术)", "A (Tech)"],
  "ui.gmEval.colKOrStatus": ["K (产品/密钥) / 结论", "K (Product/Key) / Status"],
  "ui.gmEval.colScore": ["弥补后得分", "Final Score"],
  "ui.gmEval.colRecord": ["测评记录与弥补说明", "Assessment Notes & Mitigation"],
  "ui.gmEval.naBadge": ["不适用 (N/A)", "N/A"],
  "ui.gmEval.applicableLabel": ["适用", "Apply"],
  "ui.gmEval.statusCompliant": ["符合 (1.0)", "Compliant (1.0)"],
  "ui.gmEval.statusPartial": ["部分符合 (0.5)", "Partial (0.5)"],
  "ui.gmEval.statusNonCompliant": ["不符合 (0.0)", "Non-Compliant (0.0)"],
  "ui.gmEval.objectsBtn": ["对象 ({0})", "Objects ({0})"],
  "ui.gmEval.addObject": ["+ 添加测评对象", "+ Add Object"],
  "ui.gmEval.removeObject": ["移除", "Remove"],
  "ui.gmEval.objectNamePlaceholder": ["测评对象名称（如 SSL VPN 网关）", "Object name (e.g., VPN Gateway)"],
  "ui.gmEval.objectNotePlaceholder": ["对象测评说明（可选）", "Object note (optional)"],
  "ui.gmEval.highRiskBtn": ["高风险", "High Risk"],
  "ui.gmEval.highRiskActive": ["高风险激活", "HIGH RISK"],
  "ui.gmEval.compensateBtn": ["+ 弥补", "+ Mitigate"],
  "ui.gmEval.recordPlaceholder": ["填写测评证据、问题说明或弥补情况…", "Evidence, findings, or mitigation details…"],
  "ui.gmEval.compSectionTitle": ["风险弥补记录管理 ({0})", "Risk Compensations / Mitigations ({0})"],
  "ui.gmEval.compTarget": ["目标指标", "Target Indicator"],
  "ui.gmEval.compScoreCap": ["弥补后得分上限 (0..1.0)", "Compensated Score Cap (0..1.0)"],
  "ui.gmEval.compDesc": ["弥补措施说明", "Mitigation Description"],
  "ui.gmEval.compDescPlaceholder": ["说明替代控制或缓解措施", "Compensating control details"],
  "ui.gmEval.compAddBtn": ["添加弥补记录", "Add Compensation"],
  "ui.gmEval.compRemoveBtn": ["删除", "Delete"],
  "ui.gmEval.compEnable": ["启用", "Active"],
  "ui.gmEval.compInvalidScore": ["弥补分值必须为 0 至 1.0 之间的有效数字", "Compensated score must be between 0 and 1.0"],
  "ui.gmEval.exportMd": ["导出 Markdown 报告", "Export Markdown"],
  "ui.gmEval.copyMd": ["复制 Markdown", "Copy Markdown"],
  "ui.gmEval.exportCsv": ["导出 CSV 表格", "Export CSV"],
  "ui.gmEval.exportJson": ["导出 JSON 工程文件", "Export JSON"],
  "ui.gmEval.importJson": ["导入 JSON 继续编辑", "Import JSON"],
  "ui.gmEval.pasteJsonBtn": ["粘贴 JSON 导入", "Paste JSON"],
  "ui.gmEval.pasteJsonPlaceholder": ["粘贴先前导出的 JSON 评估工程文件内容…", "Paste exported JSON project payload here…"],
  "ui.gmEval.pasteJsonApply": ["解析并载入工程", "Load Pasted JSON"],
  "ui.gmEval.draftSaved": ["草稿已本地保存", "Draft saved locally"],
  "ui.gmEval.draftCleared": ["已清空草稿并重置评估工作台", "Draft cleared and evaluation reset"],
  "ui.gmEval.importSuccess": ["已成功导入 JSON 评估工程", "Imported JSON evaluation project"],
  "ui.gmEval.importError": ["JSON 导入失败：{0}", "JSON import failed: {0}"],
  "ui.gmEval.exportDone": ["已生成并下载 {0}", "Exported {0}"],
  "ui.gmEval.copiedDone": ["Markdown 报告已复制到剪贴板", "Markdown report copied to clipboard"],
  "ui.gmEval.emptyRows": ["当前筛选条件下无匹配指标，请调整层面筛选或关键词。", "No indicators match the current filter."],
  "ui.gmEval.verdictCompliant": ["符合", "Compliant"],
  "ui.gmEval.verdictBasically": ["基本符合", "Basically Compliant"],
  "ui.gmEval.verdictNon": ["不符合", "Non-Compliant"],
  "ui.gmEval.verdictNa": ["不适用", "N/A"],
  "ui.gmEval.techBadge": ["技术", "Tech"],
  "ui.gmEval.mgmtBadge": ["管理", "Mgmt"],
  "ui.gmEval.rawLabel": ["原分 {0}", "Raw {0}"],
  "ui.gmEval.redistributedNote": ["存在整层面 N/A，其余层面已按比例重分配权重（原和 {0} -> 100）", "Full domain N/A detected; remaining weights redistributed ({0} -> 100)"],
};

function ensureStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
.gmeval-view {
  max-width: 1360px;
  margin: 0 auto;
  padding: var(--sp-4) var(--sp-5) var(--sp-6);
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  color: var(--on-surface);
}
.gmeval-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
}
.gmeval-title-wrap {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  min-width: 240px;
  flex: 1 1 420px;
}
.gmeval-title {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-xl);
  font-weight: 600;
  line-height: 1.3;
}
.gmeval-title > .msym {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: var(--r-md);
  background: var(--primary-container);
  color: var(--on-primary-container);
  flex: none;
}
.gmeval-title > .msym svg { width: 22px; height: 22px; }
.gmeval-std-badge {
  font-size: var(--fs-xs);
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--r-xs);
  background: var(--surface-2);
  color: var(--primary);
  border: 0;
  white-space: nowrap;
  flex-shrink: 0;
}
.gmeval-subtitle {
  font-size: var(--fs-sm);
  color: var(--on-surface-var);
  line-height: 1.55;
}
.gmeval-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: var(--sp-3);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
}
.gmeval-field-group {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex-wrap: wrap;
}
.gmeval-label {
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--on-surface-var);
}
.gmeval-select,
.gmeval-input {
  height: 36px;
  padding: 0 var(--sp-3);
  border-radius: var(--r-md);
  border: 1px solid var(--outline-var);
  background: var(--field-bg);
  color: var(--on-surface);
  font-family: inherit;
  font-size: var(--fs-sm);
  transition: border-color var(--dur-short, 150ms) var(--ease, ease);
}
.gmeval-select:hover,
.gmeval-input:hover,
.gmeval-record-input:hover,
.gmeval-textarea:hover {
  border-color: var(--outline);
}
.gmeval-select:focus-visible,
.gmeval-input:focus-visible,
.gmeval-record-input:focus-visible,
.gmeval-textarea:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -1px;
  border-color: var(--primary);
}
.gmeval-meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3);
  padding: var(--sp-3);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
}
.gmeval-meta-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.gmeval-meta-item .gmeval-input { width: 100%; }
.gmeval-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 var(--sp-3);
  border-radius: var(--r-md);
  border: 0;
  background: var(--surface-2);
  color: var(--on-surface);
  font-size: var(--fs-sm);
  font-weight: 500;
  cursor: pointer;
  transition: background-color var(--dur-short) var(--ease),
              color var(--dur-short) var(--ease),
              filter var(--dur-short) var(--ease);
}
.gmeval-btn:hover:not(:disabled) { background: var(--surface-3); }
.gmeval-btn:active:not(:disabled) { background: var(--surface-4); transform: none; }
.gmeval-btn:disabled { opacity: 0.48; cursor: not-allowed; }
.gmeval-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.gmeval-btn.primary {
  background: var(--primary);
  color: var(--on-primary);
  border: 0;
  font-weight: 600;
}
.gmeval-btn.primary:hover:not(:disabled) {
  filter: brightness(1.06);
  background: var(--primary);
}
.gmeval-btn.primary:active:not(:disabled) {
  filter: brightness(0.94);
  background: var(--primary);
  transform: none;
}
.gmeval-btn.danger {
  border: 0;
  background: color-mix(in srgb, var(--error) 12%, var(--surface-2));
  color: var(--error);
}
.gmeval-btn.danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--error) 18%, var(--surface-2));
}
.gmeval-btn.danger:active:not(:disabled) {
  background: color-mix(in srgb, var(--error) 24%, var(--surface-2));
  transform: none;
}
.gmeval-btn .msym { font-size: 18px; display: inline-flex; align-items: center; }
.gmeval-btn-sm {
  height: 28px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  font-size: var(--fs-xs);
}
.gmeval-actions-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  margin-inline-start: auto;
}
.gmeval-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--sp-3);
}
.gmeval-kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
}
.gmeval-kpi-card[data-tone="error"] {
  background: color-mix(in srgb, var(--error) 8%, var(--surface-1));
}
.gmeval-kpi-label {
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--on-surface-var);
}
.gmeval-kpi-value {
  font-size: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.gmeval-kpi-card[data-tone="success"] .gmeval-kpi-value { color: var(--success); }
.gmeval-kpi-card[data-tone="error"] .gmeval-kpi-value { color: var(--error); }
.gmeval-kpi-card[data-tone="primary"] .gmeval-kpi-value { color: var(--primary); }
.gmeval-kpi-sub {
  font-size: var(--fs-xs);
  color: var(--on-surface-var);
  font-variant-numeric: tabular-nums;
}
.gmeval-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-lg);
  background: color-mix(in srgb, var(--error) 12%, var(--surface-1));
  border: 0;
  color: var(--on-surface);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.gmeval-banner .msym { color: var(--error); flex: none; margin-top: 2px; }
.gmeval-banner.info {
  background: color-mix(in srgb, var(--warning-text) 12%, var(--surface-1));
  border: 0;
}
.gmeval-banner.info .msym { color: var(--warning-text); }
.gmeval-domain-panel {
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}
.gmeval-sec-title {
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--on-surface);
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}
.gmeval-domain-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--sp-3);
}
.gmeval-domain-bar-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--sp-2) var(--sp-3);
  border-radius: var(--r-md);
  background: var(--surface-2);
  border: 0;
  text-align: start;
  cursor: pointer;
  transition: background-color var(--dur-short) var(--ease),
              box-shadow var(--dur-short) var(--ease);
}
.gmeval-domain-bar-card:hover {
  background: var(--surface-3);
}
.gmeval-domain-bar-card:active {
  background: var(--surface-4);
  transform: none;
}
.gmeval-domain-bar-card:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.gmeval-domain-bar-card.active {
  background: color-mix(in srgb, var(--primary) 14%, var(--surface-2));
  box-shadow: inset 0 0 0 1.5px var(--primary);
}
.gmeval-domain-bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-1);
  font-size: var(--fs-xs);
  font-weight: 600;
}
.gmeval-domain-bar-val {
  font-family: var(--mono);
  font-variant-numeric: tabular-nums;
  color: var(--on-surface-var);
}
.gmeval-bar-track {
  height: 7px;
  border-radius: 4px;
  background: var(--surface-4);
  overflow: hidden;
}
.gmeval-bar-fill {
  height: 100%;
  width: 100%;
  border-radius: 4px;
  background: var(--primary);
  transform-origin: left center;
  transform: scaleX(0);
  will-change: transform;
  transition: transform calc(180ms * var(--motion-scale, 1)) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
html[dir="rtl"] .gmeval-bar-fill { transform-origin: right center; }
html.reduce-motion .gmeval-bar-fill { transition: none !important; }
.gmeval-bar-fill[data-tier="full"] { background: var(--success); }
.gmeval-bar-fill[data-tier="low"] { background: var(--error); }
.gmeval-bar-fill[data-tier="na"] { transform: scaleX(0); background: var(--outline); }
.gmeval-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: var(--sp-2) var(--sp-3);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
}
.gmeval-pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex: 1 1 520px;
}
.gmeval-pill {
  height: 30px;
  padding: 0 12px;
  border-radius: var(--r-sm);
  border: 0;
  background: var(--surface-2);
  color: var(--on-surface-var);
  font-size: var(--fs-xs);
  font-weight: 500;
  cursor: pointer;
  transition: background-color calc(180ms * var(--motion-scale, 1)) var(--tg-ease, var(--ease)),
              color calc(180ms * var(--motion-scale, 1)) var(--tg-ease, var(--ease)),
              filter calc(180ms * var(--motion-scale, 1)) var(--tg-ease, var(--ease));
}
.gmeval-pill:hover:not(:disabled) {
  background: var(--surface-3);
  color: var(--on-surface);
}
.gmeval-pill:active:not(:disabled) {
  background: var(--surface-4);
  transform: none;
}
.gmeval-pill:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.gmeval-pill[aria-pressed="true"] {
  background: var(--primary-container);
  color: var(--on-primary-container);
  font-weight: 500;
}
.gmeval-pill[aria-pressed="true"]:hover:not(:disabled) {
  background: var(--primary-container);
  color: var(--on-primary-container);
  filter: brightness(1.04);
}
.gmeval-pill[aria-pressed="true"]:active:not(:disabled) {
  background: var(--primary-container);
  filter: brightness(0.94);
  transform: none;
}
.gmeval-filter-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  margin-inline-start: auto;
}
.gmeval-check-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-xs);
  color: var(--on-surface-var);
  cursor: pointer;
  user-select: none;
}
.gmeval-table-wrap {
  width: 100%;
  overflow-x: auto;
  border-radius: var(--r-lg);
  border: 1px solid var(--outline-var);
  background: var(--surface-1);
}
.gmeval-table {
  width: 100%;
  min-width: 960px;
  border-collapse: collapse;
  font-size: var(--fs-sm);
}
.gmeval-table th {
  text-align: start;
  padding: 10px 12px;
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--on-surface-var);
  background: var(--surface-2);
  border-bottom: 1px solid var(--outline-var);
  white-space: nowrap;
}
.gmeval-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--outline-var);
  vertical-align: top;
}
.gmeval-table tbody tr:last-child td {
  border-bottom: 0;
}
.gmeval-row.is-na { opacity: 0.68; background: var(--surface-2); }
.gmeval-row.is-high-risk {
  background: color-mix(in srgb, var(--error) 7%, var(--surface-1));
}
.gmeval-ind-name { font-weight: 600; color: var(--on-surface); }
.gmeval-ind-req { font-size: var(--fs-xs); color: var(--on-surface-var); margin-top: 2px; line-height: 1.45; }
.gmeval-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: var(--r-xs);
  font-size: var(--fs-xs);
  font-weight: 600;
  border: 0;
  background: var(--surface-2);
  color: var(--on-surface-var);
  margin-inline-end: 4px;
}
.gmeval-badge.shall { background: color-mix(in srgb, var(--primary) 14%, transparent); color: var(--primary); }
.gmeval-badge.should { background: color-mix(in srgb, var(--warning-text) 14%, transparent); color: var(--warning-text); }
.gmeval-badge.risk { background: var(--error); color: var(--on-error); }
.gmeval-badge.comp { background: color-mix(in srgb, var(--success) 16%, transparent); color: var(--success); }
.gmeval-dak-btn {
  min-width: 44px;
  height: 30px;
  padding: 0 8px;
  border-radius: var(--r-sm);
  border: 0;
  background: var(--surface-2);
  font-family: var(--mono);
  font-size: var(--fs-xs);
  font-weight: 700;
  color: var(--on-surface-var);
  cursor: pointer;
  transition: background-color var(--dur-short) var(--ease),
              color var(--dur-short) var(--ease),
              filter var(--dur-short) var(--ease);
}
.gmeval-dak-btn:hover:not(:disabled) {
  filter: brightness(1.06);
}
.gmeval-dak-btn:active:not(:disabled) {
  filter: brightness(0.94);
  transform: none;
}
.gmeval-dak-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
.gmeval-dak-btn:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.gmeval-dak-btn[data-bit="1"] {
  background: var(--primary-container);
  color: var(--on-primary-container);
}
.gmeval-dak-btn[data-bit="0"] {
  background: color-mix(in srgb, var(--error) 16%, var(--surface-2));
  color: var(--error);
}
.gmeval-score-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 110px;
}
.gmeval-score-num {
  font-family: var(--mono);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.gmeval-row-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.gmeval-record-input {
  width: 100%;
  min-width: 180px;
  min-height: 54px;
  padding: 6px 8px;
  border-radius: var(--r-sm);
  border: 1px solid var(--outline-var);
  background: var(--field-bg);
  color: var(--on-surface);
  font-family: inherit;
  font-size: var(--fs-xs);
  resize: vertical;
  transition: border-color var(--dur-short, 150ms) var(--ease, ease);
}
.gmeval-obj-drawer {
  background: var(--surface-2);
  padding: var(--sp-3);
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
.gmeval-obj-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  padding: 6px 8px;
  border-radius: var(--r-sm);
  background: var(--surface-1);
  border: 0;
}
.gmeval-comp-card {
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}
.gmeval-comp-form {
  display: grid;
  grid-template-columns: minmax(180px, 1.2fr) 150px minmax(200px, 2fr) auto;
  gap: var(--sp-2);
  align-items: end;
}
.gmeval-comp-list {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
.gmeval-comp-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-2) var(--sp-3);
  border-radius: var(--r-sm);
  background: var(--surface-2);
  border: 0;
  font-size: var(--fs-xs);
}
.gmeval-export-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-3);
  border-radius: var(--r-lg);
  background: var(--surface-1);
  border: 0;
}
.gmeval-paste-box {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-3);
  border-radius: var(--r-lg);
  background: var(--surface-2);
  border: 0;
}
.gmeval-textarea {
  width: 100%;
  min-height: 96px;
  padding: var(--sp-2);
  border-radius: var(--r-sm);
  border: 1px solid var(--outline-var);
  background: var(--field-bg);
  color: var(--on-surface);
  font-family: var(--mono);
  font-size: var(--fs-xs);
  resize: vertical;
}
.gmeval-status-line {
  font-size: var(--fs-xs);
  color: var(--on-surface-var);
  min-height: 1.2em;
}
.gmeval-status-line[data-state="error"] { color: var(--error); font-weight: 600; }
.gmeval-status-line[data-state="success"] { color: var(--success); font-weight: 600; }
@media (max-width: 960px) {
  .gmeval-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gmeval-domain-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gmeval-meta-grid { grid-template-columns: 1fr; }
  .gmeval-comp-form { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .gmeval-view { padding: var(--sp-3); gap: var(--sp-3); }
  .gmeval-kpi-grid { grid-template-columns: 1fr; }
  .gmeval-domain-grid { grid-template-columns: 1fr; }
  .gmeval-actions-right { margin-inline-start: 0; width: 100%; }
  .gmeval-btn { min-height: 40px; }
  .gmeval-table { min-width: 820px; }
}
html.reduce-motion .gmeval-btn,
html.reduce-motion .gmeval-pill,
html.reduce-motion .gmeval-dak-btn,
html.reduce-motion .gmeval-domain-bar-card,
html.reduce-motion .gmeval-bar-fill { transition: none !important; }
/* ---- Embedded mode inside #/gm (Telegram flat dense above-the-fold layout) ---- */
.gmeval-view.is-embedded {
  max-width: none;
  width: 100%;
  margin: 0;
  padding: 0;
  gap: 10px;
}
.gmeval-view.is-embedded .gmeval-toolbar,
.gmeval-view.is-embedded .gmeval-meta-grid,
.gmeval-view.is-embedded .gmeval-kpi-card,
.gmeval-view.is-embedded .gmeval-banner,
.gmeval-view.is-embedded .gmeval-domain-panel,
.gmeval-view.is-embedded .gmeval-filter-bar,
.gmeval-view.is-embedded .gmeval-table-wrap,
.gmeval-view.is-embedded .gmeval-comp-card,
.gmeval-view.is-embedded .gmeval-export-bar {
  border-radius: var(--r-lg, 10px);
  box-shadow: none;
}
.gmeval-view.is-embedded .gmeval-toolbar {
  padding: 10px 14px;
}
.gmeval-view.is-embedded .gmeval-meta-grid {
  padding: 10px 14px;
  gap: 10px;
}
.gmeval-view.is-embedded .gmeval-meta-item {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.gmeval-view.is-embedded .gmeval-meta-item .gmeval-label {
  white-space: nowrap;
  flex-shrink: 0;
}
.gmeval-view.is-embedded .gmeval-label {
  font-size: var(--fs-xs, 12px);
  font-weight: 500;
}
.gmeval-view.is-embedded .gmeval-select,
.gmeval-view.is-embedded .gmeval-input {
  height: 32px;
  min-height: 32px;
  padding: 0 10px;
  border-radius: var(--r-md, 8px);
  font-size: var(--fs-sm, 14px);
}
.gmeval-view.is-embedded .gmeval-btn {
  height: 32px;
  padding: 0 12px;
  border-radius: var(--r-md, 8px);
  font-size: var(--fs-sm, 14px);
  font-weight: 500;
}
.gmeval-view.is-embedded .gmeval-btn.primary {
  font-weight: 600;
}
.gmeval-view.is-embedded .gmeval-btn-sm {
  height: 26px;
  padding: 0 8px;
  border-radius: var(--r-sm, 6px);
  font-size: var(--fs-xs, 12px);
}
.gmeval-view.is-embedded .gmeval-kpi-grid {
  gap: 8px;
}
.gmeval-view.is-embedded .gmeval-kpi-card {
  padding: 10px 14px;
  gap: 2px;
}
.gmeval-view.is-embedded .gmeval-kpi-label,
.gmeval-view.is-embedded .gmeval-kpi-sub {
  font-size: var(--fs-xs, 12px);
}
.gmeval-view.is-embedded .gmeval-kpi-value {
  font-size: 20px;
}
.gmeval-view.is-embedded .gmeval-banner {
  padding: 8px 14px;
  font-size: var(--fs-xs, 12px);
  line-height: 1.45;
}
.gmeval-view.is-embedded .gmeval-domain-panel {
  padding: 10px 14px;
  gap: 8px;
}
.gmeval-view.is-embedded .gmeval-sec-title {
  font-size: var(--fs-md, 15px);
}
.gmeval-view.is-embedded .gmeval-domain-grid {
  gap: 8px;
}
.gmeval-view.is-embedded .gmeval-domain-bar-card {
  padding: 7px 10px;
  gap: 4px;
  border-radius: var(--r-md, 8px);
}
.gmeval-view.is-embedded .gmeval-filter-bar {
  padding: 8px 14px;
}
.gmeval-view.is-embedded .gmeval-pill {
  height: 26px;
  padding: 0 10px;
  border-radius: var(--r-sm, 6px);
  font-size: var(--fs-xs, 12px);
}
.gmeval-view.is-embedded .gmeval-dak-btn {
  height: 26px;
  border-radius: var(--r-sm, 6px);
}
.gmeval-view.is-embedded .gmeval-badge {
  border-radius: var(--r-xs, 4px);
  white-space: nowrap;
}
.gmeval-view.is-embedded .gmeval-table th,
.gmeval-view.is-embedded .gmeval-table td {
  padding: 8px 10px;
}
@media (max-width: 960px) {
  .gmeval-view.is-embedded .gmeval-meta-item {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
  }
}
`;
  document.head.append(style);
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

function msym(name, cls = "") {
  const span = el("span", { class: "msym" + (cls ? " " + cls : ""), "aria-hidden": "true" });
  span.innerHTML = iconSvg(name);
  return span;
}

function readDraft() {
  try {
    const raw = globalThis.localStorage?.getItem(GM_EVAL_DRAFT_KEY);
    if (!raw) return null;
    return importGmEvalJson(raw);
  } catch {
    return null;
  }
}

function writeDraft(state) {
  try {
    globalThis.localStorage?.setItem(GM_EVAL_DRAFT_KEY, exportGmEvalJson(state));
    return true;
  } catch {
    return false;
  }
}

export function clearGmEvalDraft() {
  try {
    globalThis.localStorage?.removeItem(GM_EVAL_DRAFT_KEY);
  } catch { /* ignore */ }
}

/**
 * 渲染商用密码应用安全性评估量化工作台至目标容器。
 */
export function renderGmEvalView(container, options = {}) {
  if (!container) throw new Error("renderGmEvalView requires a mount container");
  ensureStyles();

  let overrideLang = options.lang || null;
  const isZh = () => (overrideLang ? overrideLang === "zh" : isCnBaseLocale());
  const lt = (key, ...args) => {
    let raw = null;
    const currentAppIsZh = isCnBaseLocale();
    if (!overrideLang || (overrideLang === "zh") === currentAppIsZh) {
      try {
        const v = t(key);
        if (v && v !== key) raw = v;
      } catch { /* fallback */ }
    }
    if (!raw) {
      const pair = FALLBACK_TEXT[key];
      raw = pair ? (isZh() ? pair[0] : pair[1]) : key;
    }
    if (args.length) {
      return String(raw).replace(/\{(\d+)\}/g, (m, i) => (args[Number(i)] !== undefined ? args[Number(i)] : m));
    }
    return raw;
  };

  let state = options.initialState
    ? importGmEvalJson(typeof options.initialState === "string" ? options.initialState : JSON.stringify(options.initialState))
    : (readDraft() || getGmEvalTemplate(3));

  let domainFilter = "all";
  let onlyIssues = false;
  let searchQuery = "";
  const expandedObjects = new Set();
  let pasteOpen = false;
  let disposed = false;

  const embedded = Boolean(options.embedded);
  container.innerHTML = "";
  const root = el("div", { class: embedded ? "gmeval-view is-embedded" : "gmeval-view", "data-gm-view": "true" });
  container.append(root);

  const headMount = embedded ? null : el("div");
  const toolbarMount = el("div");
  const metaMount = el("div");
  const kpiMount = el("div");
  const bannerMount = el("div");
  const domainBarsMount = el("div");
  const filterMount = el("div");
  const tableMount = el("div");
  const compMount = el("div");
  const exportMount = el("div");
  const statusMount = el("div", { class: "gmeval-status-line", role: "status", "aria-live": "polite" });

  if (headMount) root.append(headMount);
  root.append(
    toolbarMount,
    metaMount,
    kpiMount,
    bannerMount,
    domainBarsMount,
    filterMount,
    tableMount,
    compMount,
    exportMount,
    statusMount,
  );

  function setStatus(msg, tone = "info") {
    statusMount.textContent = msg || "";
    statusMount.dataset.state = tone;
    if (msg) animateFeedback(statusMount);
  }

  function saveAndRefreshSummary(msg) {
    writeDraft(state);
    renderSummaryAndTable();
    if (msg) setStatus(msg, "success");
  }

  function getResult() {
    return evaluateGmAssessment(state);
  }

  function renderHeaderAndChrome() {
    if (headMount) {
      headMount.replaceChildren(
        el("div", { class: "gmeval-head" },
          el("div", { class: "gmeval-title-wrap" },
            el("div", { class: "gmeval-title" },
              el("span", { text: lt("ui.gmEval.title") }),
              el("span", { class: "gmeval-std-badge", text: "GB/T 39786-2021 · GB/T 43206-2023 (原 GM/T 0115-2021)" }),
            ),
            el("p", { class: "gmeval-subtitle", text: lt("ui.gmEval.subtitle") }),
          ),
        ),
      );
    }

    const levelSel = el("select", {
      class: "gmeval-select",
      "data-gm-control": "level",
      "aria-label": lt("ui.gmEval.levelLabel"),
    },
      el("option", { value: "1", text: lt("ui.gmEval.level1") }),
      el("option", { value: "2", text: lt("ui.gmEval.level2") }),
      el("option", { value: "3", text: lt("ui.gmEval.level3") }),
      el("option", { value: "4", text: lt("ui.gmEval.level4") }),
    );
    levelSel.value = String(state.level);
    levelSel.addEventListener("change", () => {
      state = switchGmEvalLevel(state, Number(levelSel.value));
      saveAndRefreshSummary();
      renderMetaAndComps();
    });

    const loadDemoBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "load-demo",
      onclick: () => {
        state = getGmEvalPreset("demo_l3");
        renderHeaderAndChrome();
        saveAndRefreshSummary(lt("ui.gmEval.draftSaved"));
        renderMetaAndComps();
      },
    }, msym("auto_awesome"), el("span", { text: lt("ui.gmEval.loadDemo") }));

    const fillCompliantBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "fill-compliant",
      onclick: () => {
        state = getGmEvalTemplate(state.level, { preset: "compliant" });
        saveAndRefreshSummary(lt("ui.gmEval.draftSaved"));
        renderMetaAndComps();
      },
    }, msym("check_circle"), el("span", { text: lt("ui.gmEval.fillCompliant") }));

    const resetBtn = el("button", {
      type: "button",
      class: "gmeval-btn danger",
      "data-gm-action": "reset",
      onclick: () => {
        clearGmEvalDraft();
        state = getGmEvalTemplate(state.level, { preset: "blank" });
        expandedObjects.clear();
        renderSummaryAndTable();
        renderMetaAndComps();
        setStatus(lt("ui.gmEval.draftCleared"), "info");
        try { showToast(lt("ui.gmEval.draftCleared")); } catch { /* ignore */ }
      },
    }, msym("restart_alt"), el("span", { text: lt("ui.gmEval.reset") }));

    toolbarMount.replaceChildren(
      el("div", { class: "gmeval-toolbar" },
        el("div", { class: "gmeval-field-group" },
          el("span", { class: "gmeval-label", text: lt("ui.gmEval.levelLabel") }),
          levelSel,
        ),
        el("div", { class: "gmeval-actions-right" },
          loadDemoBtn,
          fillCompliantBtn,
          resetBtn,
        ),
      ),
    );
  }

  function renderMetaAndComps() {
    const sysInput = el("input", {
      type: "text",
      class: "gmeval-input",
      "data-gm-meta": "systemName",
      placeholder: lt("ui.gmEval.systemNamePlaceholder"),
    });
    sysInput.value = state.systemName || "";
    sysInput.addEventListener("input", () => { state.systemName = sysInput.value; writeDraft(state); });

    const assessorInput = el("input", {
      type: "text",
      class: "gmeval-input",
      "data-gm-meta": "assessor",
      placeholder: lt("ui.gmEval.assessorPlaceholder"),
    });
    assessorInput.value = state.assessor || "";
    assessorInput.addEventListener("input", () => { state.assessor = assessorInput.value; writeDraft(state); });

    const dateInput = el("input", {
      type: "date",
      class: "gmeval-input",
      "data-gm-meta": "assessmentDate",
    });
    dateInput.value = state.assessmentDate || "";
    dateInput.addEventListener("change", () => { state.assessmentDate = dateInput.value; writeDraft(state); });

    metaMount.replaceChildren(
      el("div", { class: "gmeval-meta-grid" },
        el("div", { class: "gmeval-meta-item" },
          el("label", { class: "gmeval-label", text: lt("ui.gmEval.systemName") }),
          sysInput,
        ),
        el("div", { class: "gmeval-meta-item" },
          el("label", { class: "gmeval-label", text: lt("ui.gmEval.assessor") }),
          assessorInput,
        ),
        el("div", { class: "gmeval-meta-item" },
          el("label", { class: "gmeval-label", text: lt("ui.gmEval.date") }),
          dateInput,
        ),
      ),
    );

    renderCompensationsSection();
    renderExportBar();
  }

  function renderCompensationsSection() {
    const targetSel = el("select", { class: "gmeval-select", "data-gm-comp-control": "target" });
    for (const ind of GB39786_INDICATORS) {
      const dom = GB39786_DOMAINS.find((d) => d.id === ind.domainId);
      const domLabel = isZh() ? dom.name : dom.nameEn;
      const indLabel = isZh() ? ind.name : ind.nameEn;
      targetSel.append(el("option", { value: ind.id, text: `[${domLabel}] ${ind.clauses[state.level]} ${indLabel}` }));
    }

    const scoreStepper = createNumberStepper({
      step: 0.05,
      min: 0,
      max: 1,
      decimal: true,
      value: "0.5",
      inputClassName: "gmeval-input",
      attrs: { "data-gm-comp-control": "score" },
    });
    const scoreInput = scoreStepper.input;

    const descInput = el("input", {
      type: "text",
      class: "gmeval-input",
      "data-gm-comp-control": "desc",
      placeholder: lt("ui.gmEval.compDescPlaceholder"),
    });

    const addBtn = el("button", {
      type: "button",
      class: "gmeval-btn primary",
      "data-gm-action": "add-comp",
      onclick: () => {
        const rawVal = Number(scoreInput.value);
        if (scoreInput.value.trim() === "" || !Number.isFinite(rawVal) || rawVal < 0 || rawVal > 1) {
          setStatus(lt("ui.gmEval.compInvalidScore"), "error");
          return;
        }
        state.compensations.push({
          id: `comp-${Date.now()}-${state.compensations.length + 1}`,
          targetIndicatorId: targetSel.value,
          compensatedScore: rawVal,
          description: descInput.value.trim(),
          enabled: true,
          mitigatesHighRisk: false,
        });
        descInput.value = "";
        saveAndRefreshSummary(lt("ui.gmEval.draftSaved"));
        renderCompensationsSection();
      },
    }, msym("add"), el("span", { text: lt("ui.gmEval.compAddBtn") }));

    const listEl = el("div", { class: "gmeval-comp-list" });
    state.compensations.forEach((comp, idx) => {
      const ind = GB39786_INDICATORS.find((x) => x.id === comp.targetIndicatorId);
      const enableCb = el("input", { type: "checkbox", "data-gm-comp-enable": String(idx) });
      enableCb.checked = comp.enabled !== false;
      enableCb.addEventListener("change", () => {
        comp.enabled = enableCb.checked;
        saveAndRefreshSummary();
      });

      const delBtn = el("button", {
        type: "button",
        class: "gmeval-btn gmeval-btn-sm danger",
        "data-gm-comp-remove": String(idx),
        onclick: () => {
          state.compensations.splice(idx, 1);
          saveAndRefreshSummary(lt("ui.gmEval.draftSaved"));
          renderCompensationsSection();
        },
      }, msym("delete"), el("span", { text: lt("ui.gmEval.compRemoveBtn") }));

      listEl.append(
        el("div", { class: "gmeval-comp-item" },
          el("label", { class: "gmeval-check-label" }, enableCb, el("span", { text: lt("ui.gmEval.compEnable") })),
          el("span", { class: "gmeval-badge comp", text: `${ind ? (isZh() ? ind.name : ind.nameEn) : comp.targetIndicatorId} <= ${Number(comp.compensatedScore).toFixed(2)}` }),
          el("span", { text: comp.description || "—" }),
          el("span", { style: "margin-inline-start:auto" }, delBtn),
        ),
      );
    });

    compMount.replaceChildren(
      el("section", { class: "gmeval-comp-card", "data-gm-comp-panel": "true" },
        el("div", { class: "gmeval-sec-title" },
          msym("tune"),
          el("span", { text: lt("ui.gmEval.compSectionTitle", state.compensations.length) }),
        ),
        el("div", { class: "gmeval-comp-form" },
          el("div", { class: "gmeval-meta-item" },
            el("label", { class: "gmeval-label", text: lt("ui.gmEval.compTarget") }),
            targetSel,
          ),
          el("div", { class: "gmeval-meta-item" },
            el("label", { class: "gmeval-label", text: lt("ui.gmEval.compScoreCap") }),
            scoreStepper.wrap,
          ),
          el("div", { class: "gmeval-meta-item" },
            el("label", { class: "gmeval-label", text: lt("ui.gmEval.compDesc") }),
            descInput,
          ),
          addBtn,
        ),
        listEl,
      ),
    );
  }

  function renderExportBar() {
    const fileInput = el("input", {
      type: "file",
      accept: ".json,application/json",
      hidden: true,
      "data-gm-control": "import-file",
    });
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      try {
        const text = await f.text();
        state = importGmEvalJson(text);
        saveAndRefreshSummary(lt("ui.gmEval.importSuccess"));
        renderHeaderAndChrome();
        renderMetaAndComps();
        try { showToast(lt("ui.gmEval.importSuccess")); } catch { /* ignore */ }
      } catch (err) {
        setStatus(lt("ui.gmEval.importError", err?.message || String(err)), "error");
      }
      fileInput.value = "";
    });

    const pasteBox = el("div", { class: "gmeval-paste-box", id: "gmeval-paste-box" });
    pasteBox.hidden = !pasteOpen;
    const pasteArea = el("textarea", {
      class: "gmeval-textarea",
      "data-gm-control": "paste-json-input",
      placeholder: lt("ui.gmEval.pasteJsonPlaceholder"),
    });
    const pasteApply = el("button", {
      type: "button",
      class: "gmeval-btn primary gmeval-btn-sm",
      "data-gm-action": "apply-pasted-json",
      onclick: () => {
        try {
          state = importGmEvalJson(pasteArea.value);
          pasteOpen = false;
          saveAndRefreshSummary(lt("ui.gmEval.importSuccess"));
          renderHeaderAndChrome();
          renderMetaAndComps();
        } catch (err) {
          setStatus(lt("ui.gmEval.importError", err?.message || String(err)), "error");
        }
      },
    }, msym("check_circle"), el("span", { text: lt("ui.gmEval.pasteJsonApply") }));
    pasteBox.append(pasteArea, el("div", {}, pasteApply));

    const triggerDownload = (filename, content, mime) => {
      const bytes = new TextEncoder().encode(content);
      downloadBytes(bytes, filename, mime);
      setStatus(lt("ui.gmEval.exportDone", filename), "success");
      try { showToast(lt("ui.gmEval.exportDone", filename)); } catch { /* ignore */ }
    };

    const mdBtn = el("button", {
      type: "button",
      class: "gmeval-btn primary",
      "data-gm-action": "export-md",
      onclick: () => triggerDownload(`gm-eval-L${state.level}.md`, exportGmEvalMarkdown(getResult()), "text/markdown;charset=utf-8"),
    }, msym("description"), el("span", { text: lt("ui.gmEval.exportMd") }));

    const copyMdBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "copy-md",
      onclick: async () => {
        try {
          await writeClipboardText(exportGmEvalMarkdown(getResult()));
          setStatus(lt("ui.gmEval.copiedDone"), "success");
          try { showToast(lt("ui.gmEval.copiedDone")); } catch { /* ignore */ }
        } catch (err) {
          setStatus(err?.message || "clipboard unavailable", "error");
        }
      },
    }, msym("content_copy"), el("span", { text: lt("ui.gmEval.copyMd") }));

    const csvBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "export-csv",
      onclick: () => triggerDownload(`gm-eval-L${state.level}.csv`, exportGmEvalCsv(getResult(), { bom: true }), "text/csv;charset=utf-8"),
    }, msym("bar_chart"), el("span", { text: lt("ui.gmEval.exportCsv") }));

    const jsonBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "export-json",
      onclick: () => triggerDownload(`gm-eval-L${state.level}.json`, exportGmEvalJson(state), "application/json;charset=utf-8"),
    }, msym("download"), el("span", { text: lt("ui.gmEval.exportJson") }));

    const importBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "import-json",
      onclick: () => fileInput.click(),
    }, msym("upload"), el("span", { text: lt("ui.gmEval.importJson") }));

    const togglePasteBtn = el("button", {
      type: "button",
      class: "gmeval-btn",
      "data-gm-action": "toggle-paste-json",
      "aria-expanded": String(pasteOpen),
      "aria-controls": "gmeval-paste-box",
      onclick: () => {
        pasteOpen = !pasteOpen;
        togglePasteBtn.setAttribute("aria-expanded", String(pasteOpen));
        setDisclosure(pasteBox, pasteOpen);
      },
    }, msym("content_paste"), el("span", { text: lt("ui.gmEval.pasteJsonBtn") }));

    exportMount.replaceChildren(
      el("div", { class: "gmeval-export-bar" },
        mdBtn, copyMdBtn, csvBtn, jsonBtn, importBtn, togglePasteBtn, fileInput,
      ),
      pasteBox,
    );
  }

  function verdictDisplay(res) {
    if (res.verdictCode === "compliant") return { label: lt("ui.gmEval.verdictCompliant"), tone: "success" };
    if (res.verdictCode === "basically_compliant") return { label: lt("ui.gmEval.verdictBasically"), tone: "primary" };
    if (res.verdictCode === "not_applicable") return { label: lt("ui.gmEval.verdictNa"), tone: "neutral" };
    return { label: lt("ui.gmEval.verdictNon"), tone: "error" };
  }

  function renderSummaryAndTable() {
    if (disposed) return;
    const res = getResult();
    const vd = verdictDisplay(res);

    kpiMount.replaceChildren(
      el("div", { class: "gmeval-kpi-grid" },
        el("div", { class: "gmeval-kpi-card", "data-gm-kpi": "total", "data-tone": res.totalScore >= 60 ? (res.totalScore >= 100 ? "success" : "primary") : "error" },
          el("span", { class: "gmeval-kpi-label", text: lt("ui.gmEval.kpiTotal") }),
          el("span", { class: "gmeval-kpi-value", text: res.totalScore.toFixed(2) }),
          el("span", { class: "gmeval-kpi-sub", text: lt("ui.gmEval.kpiTechMgmt", res.technicalScore.toFixed(2), res.managementScore.toFixed(2)) }),
        ),
        el("div", { class: "gmeval-kpi-card", "data-gm-kpi": "verdict", "data-tone": vd.tone },
          el("span", { class: "gmeval-kpi-label", text: lt("ui.gmEval.kpiVerdict") }),
          el("span", { class: "gmeval-kpi-value", text: vd.label }),
          el("span", { class: "gmeval-kpi-sub", text: isZh() ? res.levelLabel : res.levelLabelEn }),
        ),
        el("div", { class: "gmeval-kpi-card", "data-gm-kpi": "highrisk", "data-tone": res.highRiskCount > 0 ? "error" : "success" },
          el("span", { class: "gmeval-kpi-label", text: lt("ui.gmEval.kpiHighRisk") }),
          el("span", { class: "gmeval-kpi-value", text: String(res.highRiskCount) }),
          el("span", { class: "gmeval-kpi-sub", text: lt("ui.gmEval.kpiApplicable", res.summary.applicableIndicators, res.summary.totalIndicators) }),
        ),
        el("div", { class: "gmeval-kpi-card", "data-gm-kpi": "compensations", "data-tone": "primary" },
          el("span", { class: "gmeval-kpi-label", text: lt("ui.gmEval.kpiComp") }),
          el("span", { class: "gmeval-kpi-value", text: String(res.compensationCount) }),
          el("span", { class: "gmeval-kpi-sub", text: `${res.summary.compensatedCount} / ${res.summary.applicableIndicators}` }),
        ),
      ),
    );

    const banners = [];
    if (res.highRiskNotice) {
      banners.push(
        el("div", { class: "gmeval-banner", role: "alert", "data-gm-highrisk-banner": "true" },
          msym("warning"),
          el("div", { text: res.highRiskNotice }),
        ),
      );
    }
    if (res.hasDomainWeightRedistribution) {
      banners.push(
        el("div", { class: "gmeval-banner info", role: "status" },
          msym("info"),
          el("div", { text: lt("ui.gmEval.redistributedNote", res.applicableDomainWeightSum) }),
        ),
      );
    }
    bannerMount.replaceChildren(...banners);

    // 8 大层面得分条
    const domCards = res.domains.map((d) => {
      const pct = d.applicable ? Math.max(0, Math.min(100, d.normalizedRatio * 100)) : 0;
      const tier = !d.applicable ? "na" : pct >= 99.99 ? "full" : pct >= 60 ? "mid" : "low";
      const barFill = el("div", { class: "gmeval-bar-fill", "data-tier": tier });
      barFill.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;

      const valText = d.applicable
        ? `${d.effectiveContribution.toFixed(2)} / ${d.effectiveWeight.toFixed(1)}`
        : lt("ui.gmEval.naBadge");

      return el("button", {
        type: "button",
        class: "gmeval-domain-bar-card" + (domainFilter === d.id ? " active" : ""),
        "data-gm-domain-bar": d.id,
        onclick: () => {
          domainFilter = domainFilter === d.id ? "all" : d.id;
          renderSummaryAndTable();
        },
      },
        el("div", { class: "gmeval-domain-bar-head" },
          el("span", { text: isZh() ? d.name : d.nameEn }),
          el("span", { class: "gmeval-domain-bar-val", text: valText }),
        ),
        el("div", { class: "gmeval-bar-track" }, barFill),
        el("div", { class: "gmeval-kpi-sub", text: `${isZh() ? (d.kind === "technical" ? "技术" : "管理") : (d.kind === "technical" ? "Tech" : "Mgmt")} · ${d.applicableCount}/${d.totalIndicatorCount}` }),
      );
    });

    domainBarsMount.replaceChildren(
      el("section", { class: "gmeval-domain-panel" },
        el("div", { class: "gmeval-sec-title" },
          msym("bar_chart"),
          el("span", { text: lt("ui.gmEval.domainBarsTitle") }),
        ),
        el("div", { class: "gmeval-domain-grid" }, ...domCards),
      ),
    );

    // 层面筛选条
    const pillRow = el("div", { class: "gmeval-pill-row", role: "group" });
    pillRow.append(
      el("button", {
        type: "button",
        class: "gmeval-pill",
        "aria-pressed": String(domainFilter === "all"),
        "data-gm-filter": "all",
        onclick: () => { domainFilter = "all"; renderSummaryAndTable(); },
      }, `${lt("ui.gmEval.allDomains")} (${res.indicators.length})`),
    );
    for (const d of res.domains) {
      pillRow.append(
        el("button", {
          type: "button",
          class: "gmeval-pill",
          "aria-pressed": String(domainFilter === d.id),
          "data-gm-filter": d.id,
          onclick: () => { domainFilter = d.id; renderSummaryAndTable(); },
        }, `${isZh() ? d.name : d.nameEn} (${d.applicableCount}/${d.totalIndicatorCount})`),
      );
    }

    const onlyIssuesCb = el("input", { type: "checkbox", "data-gm-control": "only-issues" });
    onlyIssuesCb.checked = onlyIssues;
    onlyIssuesCb.addEventListener("change", () => { onlyIssues = onlyIssuesCb.checked; renderTableOnly(res, true); });

    const searchInp = el("input", {
      type: "search",
      class: "gmeval-input",
      "data-gm-control": "search",
      placeholder: lt("ui.gmEval.searchPlaceholder"),
    });
    searchInp.value = searchQuery;
    searchInp.addEventListener("input", () => { searchQuery = searchInp.value; renderTableOnly(res); });

    filterMount.replaceChildren(
      el("div", { class: "gmeval-filter-bar" },
        pillRow,
        el("div", { class: "gmeval-filter-right" },
          el("label", { class: "gmeval-check-label" }, onlyIssuesCb, el("span", { text: lt("ui.gmEval.onlyIssues") })),
          searchInp,
        ),
      ),
    );

    renderTableOnly(res);
  }

  let lastExpandedObjId = "";
  function renderTableOnly(res, animateWrap = false) {
    const q = searchQuery.trim().toLowerCase();
    const filtered = res.indicators.filter((ind) => {
      if (domainFilter !== "all" && ind.domainId !== domainFilter) return false;
      if (onlyIssues) {
        const hasIssue = ind.highRisk || ind.compensated || (ind.applicable && ind.finalScore < 1 - 1e-9);
        if (!hasIssue) return false;
      }
      if (q) {
        const dom = GB39786_DOMAINS.find((d) => d.id === ind.domainId);
        const hay = [ind.id, ind.name, ind.nameEn, ind.clause, ind.requirement, ind.record, dom?.name, dom?.nameEn]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      tableMount.replaceChildren(
        el("div", { class: "gmeval-table-wrap", style: "padding:24px;text-align:center;color:var(--on-surface-var)" },
          lt("ui.gmEval.emptyRows"),
        ),
      );
      return;
    }

    const tbody = el("tbody");
    for (const ind of filtered) {
      const indState = state.indicators[ind.id];
      const dom = GB39786_DOMAINS.find((d) => d.id === ind.domainId);
      const modalityCls = ind.modality === "应" ? "shall" : ind.modality === "宜" ? "should" : "";

      const appCb = el("input", {
        type: "checkbox",
        "data-gm-applicable": ind.id,
        "aria-label": `${ind.id} ${lt("ui.gmEval.colApplicable")}`,
      });
      appCb.checked = ind.applicable;
      appCb.addEventListener("change", () => {
        indState.applicable = appCb.checked;
        saveAndRefreshSummary();
      });

      let cellD = el("td", { text: "—" });
      let cellA = el("td", { text: "—" });
      let cellKOrStatus = el("td", { text: "—" });

      if (ind.kind === "technical") {
        const hasObjects = indState.objects.length > 0;
        const makeDakBtn = (axis, label) => {
          const bit = indState[axis];
          const btn = el("button", {
            type: "button",
            class: "gmeval-dak-btn",
            "data-gm-dak": `${ind.id}:${axis}`,
            "data-bit": String(bit),
            disabled: !ind.applicable || hasObjects,
            title: hasObjects ? lt("ui.gmEval.objectsBtn", indState.objects.length) : label,
            text: `${axis.toUpperCase()}=${bit}`,
            onclick: () => {
              indState[axis] = indState[axis] ? 0 : 1;
              saveAndRefreshSummary();
            },
          });
          return btn;
        };

        cellD = el("td", {}, makeDakBtn("d", "D"));
        cellA = el("td", {}, makeDakBtn("a", "A"));

        const objBtn = el("button", {
          type: "button",
          class: "gmeval-btn gmeval-btn-sm",
          "data-gm-objects-toggle": ind.id,
          disabled: !ind.applicable,
          text: lt("ui.gmEval.objectsBtn", indState.objects.length),
          onclick: () => {
            if (expandedObjects.has(ind.id)) { expandedObjects.delete(ind.id); lastExpandedObjId = ""; }
            else { expandedObjects.add(ind.id); lastExpandedObjId = ind.id; }
            renderTableOnly(getResult());
          },
        });
        cellKOrStatus = el("td", {},
          el("div", { style: "display:flex;flex-direction:column;gap:4px;align-items:flex-start" },
            makeDakBtn("k", "K"),
            objBtn,
          ),
        );
      } else {
        const statusSel = el("select", {
          class: "gmeval-select",
          "data-gm-status": ind.id,
          disabled: !ind.applicable,
        },
          el("option", { value: "compliant", text: lt("ui.gmEval.statusCompliant") }),
          el("option", { value: "partial", text: lt("ui.gmEval.statusPartial") }),
          el("option", { value: "non_compliant", text: lt("ui.gmEval.statusNonCompliant") }),
        );
        statusSel.value = indState.status;
        statusSel.addEventListener("change", () => {
          indState.status = statusSel.value;
          saveAndRefreshSummary();
        });
        cellKOrStatus = el("td", { colspan: "1" }, statusSel);
      }

      const hrBtn = el("button", {
        type: "button",
        class: "gmeval-btn gmeval-btn-sm" + (ind.highRisk ? " danger" : ""),
        "data-gm-highrisk": ind.id,
        disabled: !ind.applicable,
        text: ind.highRisk ? lt("ui.gmEval.highRiskActive") : lt("ui.gmEval.highRiskBtn"),
        onclick: () => {
          indState.highRisk = !ind.highRisk;
          saveAndRefreshSummary();
        },
      });

      const addQuickCompBtn = el("button", {
        type: "button",
        class: "gmeval-btn gmeval-btn-sm",
        "data-gm-add-comp": ind.id,
        disabled: !ind.applicable,
        text: lt("ui.gmEval.compensateBtn"),
        onclick: () => {
          state.compensations.push({
            id: `comp-${Date.now()}-${state.compensations.length + 1}`,
            targetIndicatorId: ind.id,
            compensatedScore: 0.5,
            description: isZh() ? "补充等效密码/安全控制措施（折算 0.5）" : "Compensating control applied (0.5 cap)",
            enabled: true,
            mitigatesHighRisk: false,
          });
          saveAndRefreshSummary(lt("ui.gmEval.draftSaved"));
          renderCompensationsSection();
        },
      });

      const recInput = el("textarea", {
        class: "gmeval-record-input",
        "data-gm-record": ind.id,
        placeholder: lt("ui.gmEval.recordPlaceholder"),
      });
      recInput.value = indState.record || "";
      recInput.addEventListener("input", () => {
        indState.record = recInput.value;
        writeDraft(state);
      });

      const scoreText = !ind.applicable
        ? lt("ui.gmEval.naBadge")
        : (ind.compensated ? `${ind.rawScore.toFixed(2)} -> ${ind.finalScore.toFixed(2)}` : ind.finalScore.toFixed(2));

      const tr = el("tr", {
        class: "gmeval-row" + (!ind.applicable ? " is-na" : "") + (ind.highRisk ? " is-high-risk" : ""),
        "data-gm-row": ind.id,
      },
        el("td", {},
          el("div", { style: "font-weight:600" }, isZh() ? dom.name : dom.nameEn),
          el("div", { class: "gmeval-kpi-sub", text: ind.clause }),
        ),
        el("td", {},
          el("div", { class: "gmeval-ind-name", text: isZh() ? ind.name : ind.nameEn }),
          el("div", { style: "margin-top:4px" },
            el("span", { class: `gmeval-badge ${modalityCls}`, text: `${ind.modality} (${(MODALITY_WEIGHTS[ind.modality] || 0).toFixed(1)})` }),
            el("span", { class: "gmeval-badge", text: isZh() ? (ind.kind === "technical" ? "技术" : "管理") : (ind.kind === "technical" ? "Tech" : "Mgmt") }),
            ind.highRisk ? el("span", { class: "gmeval-badge risk", text: lt("ui.gmEval.highRiskActive") }) : null,
            ind.compensated ? el("span", { class: "gmeval-badge comp", text: lt("ui.gmEval.rawLabel", ind.rawScore.toFixed(2)) }) : null,
          ),
          el("div", { class: "gmeval-ind-req", text: ind.requirement }),
        ),
        el("td", {},
          el("label", { class: "gmeval-check-label" }, appCb, el("span", { text: lt("ui.gmEval.applicableLabel") })),
        ),
        cellD,
        cellA,
        cellKOrStatus,
        el("td", {},
          el("div", { class: "gmeval-score-cell" },
            el("span", { class: "gmeval-score-num", "data-gm-row-score": ind.id, text: scoreText }),
            el("div", { class: "gmeval-row-tools" }, hrBtn, addQuickCompBtn),
          ),
        ),
        el("td", {},
          recInput,
          ind.compensationNote
            ? el("div", { class: "gmeval-kpi-sub", style: "margin-top:4px;color:var(--primary)" }, ind.compensationNote)
            : null,
        ),
      );

      tbody.append(tr);

      // 可展开多对象测评子面板
      if (ind.kind === "technical" && expandedObjects.has(ind.id)) {
        const objDrawer = el("div", { class: "gmeval-obj-drawer", "data-gm-objects-panel": ind.id });
        indState.objects.forEach((obj, oIdx) => {
          const objName = el("input", {
            type: "text",
            class: "gmeval-input",
            style: "flex:1 1 180px",
            placeholder: lt("ui.gmEval.objectNamePlaceholder"),
            "data-gm-obj-name": `${ind.id}:${oIdx}`,
          });
          objName.value = obj.name || "";
          objName.addEventListener("input", () => { obj.name = objName.value; writeDraft(state); });

          const makeObjDak = (axis) => {
            const b = el("button", {
              type: "button",
              class: "gmeval-dak-btn",
              "data-bit": String(obj[axis]),
              "data-gm-obj-dak": `${ind.id}:${oIdx}:${axis}`,
              text: `${axis.toUpperCase()}=${obj[axis]}`,
              onclick: () => {
                obj[axis] = obj[axis] ? 0 : 1;
                saveAndRefreshSummary();
              },
            });
            return b;
          };

          const oScore = obj.applicable ? scoreDakUnit(obj.d, obj.a, obj.k).toFixed(2) : "N/A";
          const delObjBtn = el("button", {
            type: "button",
            class: "gmeval-btn gmeval-btn-sm danger",
            "data-gm-obj-remove": `${ind.id}:${oIdx}`,
            text: lt("ui.gmEval.removeObject"),
            onclick: () => {
              indState.objects.splice(oIdx, 1);
              saveAndRefreshSummary();
            },
          });

          objDrawer.append(
            el("div", { class: "gmeval-obj-row" },
              objName,
              makeObjDak("d"),
              makeObjDak("a"),
              makeObjDak("k"),
              el("span", { class: "gmeval-score-num", text: oScore }),
              delObjBtn,
            ),
          );
        });

        const addObjBtn = el("button", {
          type: "button",
          class: "gmeval-btn gmeval-btn-sm primary",
          "data-gm-obj-add": ind.id,
          text: lt("ui.gmEval.addObject"),
          onclick: () => {
            indState.objects.push({
              id: `obj-${indState.objects.length + 1}`,
              name: `${isZh() ? "测评对象" : "Object"} ${indState.objects.length + 1}`,
              applicable: true,
              d: indState.d,
              a: indState.a,
              k: indState.k,
              note: "",
            });
            saveAndRefreshSummary();
          },
        });
        objDrawer.append(el("div", {}, addObjBtn));
        tbody.append(el("tr", {}, el("td", { colspan: "8", style: "padding:0" }, objDrawer)));
      }
    }

    const table = el("table", { class: "gmeval-table" },
      el("thead", {},
        el("tr", {},
          el("th", { text: lt("ui.gmEval.colDomain") }),
          el("th", { text: lt("ui.gmEval.colIndicator") }),
          el("th", { text: lt("ui.gmEval.colApplicable") }),
          el("th", { text: lt("ui.gmEval.colD") }),
          el("th", { text: lt("ui.gmEval.colA") }),
          el("th", { text: lt("ui.gmEval.colKOrStatus") }),
          el("th", { text: lt("ui.gmEval.colScore") }),
          el("th", { text: lt("ui.gmEval.colRecord") }),
        ),
      ),
      tbody,
    );
    const tableWrap = el("div", { class: "gmeval-table-wrap" }, table);
    tableMount.replaceChildren(tableWrap);
    if (animateWrap) enterSurface(tableWrap, 5, { duration: 155 });
    if (lastExpandedObjId) {
      const opened = tableWrap.querySelector(`.gmeval-obj-drawer[data-gm-objects-panel="${lastExpandedObjId}"]`);
      lastExpandedObjId = "";
      if (opened) enterSurface(opened, -6, { duration: 165 });
    }
  }

  function renderAll() {
    renderHeaderAndChrome();
    renderMetaAndComps();
    renderSummaryAndTable();
  }

  renderAll();
  const stopLocale = typeof onLocaleChange === "function"
    ? onLocaleChange(() => { if (!disposed) renderAll(); })
    : () => {};

  return {
    element: root,
    getState: () => importGmEvalJson(exportGmEvalJson(state)),
    setState: (nextState) => {
      state = importGmEvalJson(typeof nextState === "string" ? nextState : JSON.stringify(nextState));
      writeDraft(state);
      renderAll();
    },
    getResult,
    setLocale: (loc) => {
      overrideLang = loc || null;
      renderAll();
    },
    destroy: () => {
      disposed = true;
      stopLocale();
      root.remove();
    },
  };
}
