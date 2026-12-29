/*
 * gmProjectView.js — 密评项目制闭环工作流交互视图（挂接于 #/gm?section=eval）。
 *
 * 严格遵循项目架构与视觉契约：
 *   - 动效归属 state-controls-and-view（使用 enterSurface / setDisclosure / animateFeedback / showToast）
 *   - Telegram 紧凑直角几何（border-radius <= 12px）、三层边框克制、零玻璃态、零彩色 Emoji（仅 icons.js 单色 SVG）
 *   - 纯前端离线运行，localStorage 仅落盘强制脱敏后的项目对象，零静默外发
 *   - 严格区分 6 种状态（untested / missing_evidence / not_applicable / non_compliant / partial / compliant）
 *   - 严格区分工具实跑发现（toolResult）与人工复核结论（manualReview）
 */

import {
  GM_PROJECT_DISCLAIMER_ZH,
  GM_PROJECT_DISCLAIMER_EN,
  GM_PROJECT_RULE_VERSION,
  GM_APPLICABLE_STANDARDS,
  WORKSHEET_CATEGORIES,
  WORKSHEET_STATUSES,
  EVIDENCE_KINDS,
  ASSET_TYPES,
  createGmEvalProject,
  createSyntheticDemoProject,
  addProjectTarget,
  updateProjectTarget,
  removeProjectTarget,
  addProjectEvidence,
  removeProjectEvidence,
  addProjectWorksheet,
  updateProjectWorksheet,
  removeProjectWorksheet,
  recordWorksheetToolResult,
  recordWorksheetManualReview,
  summarizeProject,
  validateProjectIntegrity,
  exportProjectJson,
  importProjectJson,
  exportProjectMarkdown,
  exportProjectCsv,
} from "../engine/domains/gm.js";
import { GB39786_DOMAINS, importGmEvalJson } from "../engine/domains/gm.js";
import { ASN1_SAMPLE_DER } from "../engine/domains/gm.js";
import { getOp } from "../engine/domains/registry.js";
import { ensureOp } from "../engine/domains/registry.js";
import { ensureSmModuleReady, isProtectedSmOp } from "../engine/domains/registry.js";
import { sm3Bytes } from "../engine/domains/gm.js";
import { bytesToHex } from "../engine/domains/io.js";
import { icon as iconSvg } from "./icons.js";
import { enterSurface, setDisclosure, animateFeedback } from "./expressiveMotion.js";
import { showToast } from "./controlFeedback.js";
import { writeClipboardText } from "./clipboard.js";
import { downloadBytes, fmtByteSize } from "./download.js";
import { attachTextContextMenu } from "./textContextMenu.js";
import { getLocale, onLocaleChange } from "../i18n/index.js";

export const GM_PROJECTS_STORAGE_KEY = "ebctf_gm_projects_v1";
const GM_EVAL_DRAFT_KEY = "ebctf_gmeval_draft_v1";
const STYLE_LINK_ATTR = "data-gmproject-style";
const TE = new TextEncoder();
const TD_UTF8 = new TextDecoder("utf-8", { fatal: false });

function ensureStyles() {
  if (typeof document === "undefined") return;
  const existing = document.querySelector(`link[${STYLE_LINK_ATTR}], link[href*="gmProjectView.css"]`);
  if (existing) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./gmProjectView.css", import.meta.url).href;
  link.setAttribute(STYLE_LINK_ATTR, "1");
  document.head.append(link);
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  let deferredValue;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "html") node.innerHTML = String(v);
    else if (k === "value") deferredValue = String(v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) {
    if (c == null || c === false) continue;
    node.append(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
  if (deferredValue !== undefined) {
    if (tag === "input" || tag === "textarea" || tag === "select") node.value = deferredValue;
    else node.setAttribute("value", deferredValue);
  }
  if (tag === "textarea" || (tag === "input" && !["file", "checkbox", "radio", "range", "hidden", "date"].includes(node.type))) {
    attachTextContextMenu(node);
  } else if (tag === "pre") {
    attachTextContextMenu(node, { readonly: true });
  }
  return node;
}

function msym(name) {
  return el("span", { class: "msym", "aria-hidden": "true", html: iconSvg(name) });
}

function isZhLoc(loc) {
  return /^(zh|bo|ug|za|mn)/i.test(String(loc || "zh"));
}

function makeTr(explicitLang) {
  const lang = explicitLang || getLocale() || "zh";
  const zh = isZhLoc(lang);
  return {
    zh,
    lang,
    pair(zhStr, enStr) {
      return zh ? zhStr : enStr;
    },
  };
}

function loadStore() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(GM_PROJECTS_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        const validProjects = [];
        for (const p of parsed.projects) {
          try {
            const res = importProjectJson(p);
            validProjects.push(res.project);
          } catch {
            // Skip malformed historical project entry
          }
        }
        if (validProjects.length > 0) {
          const activeId = validProjects.some((p) => p.projectId === parsed.activeProjectId)
            ? parsed.activeProjectId
            : validProjects[0].projectId;
          return { activeProjectId: activeId, projects: validProjects };
        }
      }
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }
  const initial = createGmEvalProject();
  return { activeProjectId: initial.projectId, projects: [initial] };
}

function saveStore(store) {
  try {
    if (typeof localStorage === "undefined") return;
    // Always re-verify and sanitize via export/import boundary so raw secrets never persist
    const safeProjects = [];
    for (const p of store.projects) {
      try {
        const imported = importProjectJson(exportProjectJson(p));
        safeProjects.push(imported.project);
      } catch {
        safeProjects.push(p);
      }
    }
    localStorage.setItem(
      GM_PROJECTS_STORAGE_KEY,
      JSON.stringify({ activeProjectId: store.activeProjectId, projects: safeProjects })
    );
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

function makeDeterministicRngHex() {
  const seed = new Uint8Array(32);
  seed[0] = 0x47;
  seed[1] = 0x4d;
  seed[2] = 0x35;
  let state = seed;
  const parts = [];
  for (let i = 0; i < 79; i++) {
    state = sm3Bytes(state);
    parts.push(bytesToHex(state));
  }
  return parts.join("").slice(0, 5000);
}

const TOOL_OPTIONS = [
  { id: "smModuleSelfTest", labelZh: "GM/T 0028 模块自检 (smModuleSelfTest)", labelEn: "GM/T 0028 Self-Test (smModuleSelfTest)" },
  { id: "asn1Parse", labelZh: "ASN.1 / DER 解析 (asn1Parse)", labelEn: "ASN.1 / DER Parser (asn1Parse)" },
  { id: "certComplianceCheck", labelZh: "证书合规检查 (certComplianceCheck)", labelEn: "Cert Compliance (certComplianceCheck)" },
  { id: "gmt0005", labelZh: "GM/T 0005 随机检测 (gmt0005)", labelEn: "GM/T 0005 Randomness (gmt0005)" },
  { id: "sm3", labelZh: "SM3 向量校验 (sm3)", labelEn: "SM3 Vector Check (sm3)" },
  { id: "ofdSealVerify", labelZh: "OFD/PDF 电子签章验签 (ofdSealVerify)", labelEn: "OFD/PDF Seal Verify (ofdSealVerify)" },
];

function defaultToolForCategory(cat) {
  if (cat === "algo_vector") return "sm3";
  if (cat === "rng_selftest") return "smModuleSelfTest";
  if (cat === "cert_seal") return "asn1Parse";
  return "smModuleSelfTest";
}

async function execLocalWorksheetTool(toolId, rawInput) {
  await ensureOp(toolId);
  if (isProtectedSmOp(toolId) || toolId === "smModuleSelfTest" || toolId === "certComplianceCheck" || toolId === "ofdSealVerify") {
    await ensureSmModuleReady();
  }
  const op = getOp(toolId);
  if (!op) throw new Error(`未找到本地算子：${toolId}`);

  const trimmed = String(rawInput || "").trim();

  if (toolId === "smModuleSelfTest") {
    const raw = await op.run("", { action: "status", outputFormat: "json" });
    const snap = JSON.parse(typeof raw === "string" ? raw : String(raw?.text || "{}"));
    const katPass = (snap.katChecks || []).filter((k) => k.pass).length;
    const katTotal = (snap.katChecks || []).length;
    const intPass = (snap.integrityChecks || []).filter((f) => f.pass).length;
    const intTotal = (snap.integrityChecks || []).length;
    const verdict = snap.state === "ready" ? "PASS" : "FAIL";
    const summary = `GM/T 0028 state=${snap.state} | KAT ${katPass}/${katTotal} | Integrity ${intPass}/${intTotal} | elapsed=${snap.elapsedMs ?? "-"}ms`;
    return { verdict, summary, rawOutput: JSON.stringify(snap, null, 2), paramsSummary: "action=status" };
  }

  if (toolId === "asn1Parse") {
    const sample = trimmed || ASN1_SAMPLE_DER.sm2SpkiPem;
    const out = await op.run(sample, { inputFormat: "auto", outputFormat: "summary", strictDer: true, expandNested: true });
    const txt = typeof out === "string" ? out : String(out?.text || "");
    const hasWarn = /DER Compliance\s*:\s*WARN/i.test(txt);
    const verdict = hasWarn ? "WARN" : "PASS";
    const summary = txt.split(/\r?\n/).slice(0, 6).join(" | ");
    return { verdict, summary, rawOutput: txt, paramsSummary: trimmed ? "custom input" : "built-in SM2 SPKI sample" };
  }

  if (toolId === "certComplianceCheck") {
    let certInput = trimmed;
    let paramsSummary = "custom cert input";
    if (!certInput) {
      await ensureOp("certIssue");
      const issued = await getOp("certIssue").run("", {
        mode: "sign_cert",
        alg: "sm2",
        subject: "/CN=synthetic-check.local/O=GM Project/C=CN",
        isCa: false,
        days: 365,
      });
      const crt = issued?.files?.find((f) => /\.crt$/i.test(f.name) || /cert/i.test(f.name));
      if (!crt) throw new Error("无法生成合成测试证书");
      certInput = TD_UTF8.decode(crt.bytes);
      paramsSummary = "synthetic local SM2 cert";
    }
    const out = await op.run(certInput, { profile: "auto", requireRevocationInfo: false, outputFormat: "report" });
    const txt = typeof out === "string" ? out : String(out?.text || "");
    const verdict = /FAIL|不通过|不合规/i.test(txt) ? "FAIL" : /WARN|告警/i.test(txt) ? "WARN" : "PASS";
    const summary = txt.split(/\r?\n/).filter(Boolean).slice(0, 4).join(" | ");
    return { verdict, summary, rawOutput: txt, paramsSummary };
  }

  if (toolId === "gmt0005") {
    const sampleHex = trimmed || makeDeterministicRngHex();
    const out = await op.run(sampleHex, {
      inputFormat: trimmed ? "auto" : "hex",
      profile: trimmed ? "auto" : "A1",
      method: "all",
      alpha: "0.01",
      outputFormat: "report",
    });
    const txt = typeof out === "string" ? out : String(out?.text || "");
    const passMatch = txt.match(/通过\s*[:：]?\s*(\d+)\s*\/\s*(\d+)|PASS\s*[:：]?\s*(\d+)\s*\/\s*(\d+)/i);
    const hasFail = /FAIL|不通过/i.test(txt) && !/FAIL\s*[:：]?\s*0\b/i.test(txt);
    const verdict = hasFail ? "WARN" : "PASS";
    const summary = passMatch
      ? `GM/T 0005-2021 15 项检测完成 (${passMatch[0]})`
      : txt.split(/\r?\n/).filter(Boolean).slice(0, 3).join(" | ");
    return { verdict, summary, rawOutput: txt, paramsSummary: trimmed ? "custom sequence" : "20,000-bit A1 demo sample" };
  }

  if (toolId === "sm3") {
    const msg = trimmed || "abc";
    const out = await op.run(msg, {});
    const digest = (typeof out === "string" ? out : String(out?.text || "")).trim().toLowerCase();
    const isStd = msg === "abc";
    const expected = "66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0";
    const verdict = isStd ? (digest === expected ? "PASS" : "FAIL") : "INFO";
    const summary = isStd
      ? `SM3("abc")=${digest} [${digest === expected ? "MATCH GB/T 32905 App A.1" : "MISMATCH"}]`
      : `SM3(${msg.length} chars)=${digest}`;
    return { verdict, summary, rawOutput: summary, paramsSummary: isStd ? 'GB/T 32905 App A.1 ("abc")' : "custom message" };
  }

  if (toolId === "ofdSealVerify") {
    if (!trimmed) {
      throw new Error("请先粘贴 Base64/Hex 签章数据，或在「证据库」上传并粘贴签章样本后再执行验章");
    }
    const out = await op.run(trimmed, { sm2Id: "auto" });
    const txt = typeof out === "string" ? out : String(out?.text || "");
    const valid = /VALID|PASS|通过/i.test(txt) && !/INVALID|FAIL|ERROR/i.test(txt);
    return {
      verdict: valid ? "PASS" : "FAIL",
      summary: txt.split(/\r?\n/).filter(Boolean).slice(0, 3).join(" | "),
      rawOutput: txt,
      paramsSummary: "sm2Id=auto",
    };
  }

  throw new Error(`暂不支持的工具：${toolId}`);
}

export function renderGmProjectView(host, options = {}) {
  if (!host) return null;
  ensureStyles();

  let disposed = false;
  let tr = makeTr(options.lang);
  let store = loadStore();
  let activeSubTab = "worksheets"; // worksheets | targets | evidences | meta
  let activeCategoryFilter = "all";
  let confirmDeleteProj = false;
  let pasteImportOpen = false;
  let newWsOpen = false;
  let pendingCascadeTargetId = "";
  let pendingCascadeEvidenceId = "";

  const root = el("div", { class: "gmp-view" });
  const stage = el("div", { class: "gmp-stage" });

  function getProject() {
    let p = store.projects.find((x) => x.projectId === store.activeProjectId);
    if (!p) {
      p = store.projects[0] || createGmEvalProject();
      if (!store.projects.length) store.projects.push(p);
      store.activeProjectId = p.projectId;
    }
    return p;
  }

  function persist() {
    saveStore(store);
  }

  function statusLabel(id) {
    const s = WORKSHEET_STATUSES.find((x) => x.id === id);
    if (!s) return id;
    return tr.zh ? s.labelZh : s.labelEn;
  }

  function categoryLabel(id) {
    const c = WORKSHEET_CATEGORIES.find((x) => x.id === id);
    if (!c) return id;
    return tr.zh ? c.nameZh : c.nameEn;
  }

  function domainLabel(id) {
    const d = GB39786_DOMAINS.find((x) => x.id === id);
    return d ? d.name : id;
  }

  function assetLabel(id) {
    const a = ASSET_TYPES.find((x) => x.id === id);
    return a ? (tr.zh ? a.labelZh : a.labelEn) : id;
  }

  function evidenceKindLabel(id) {
    const k = EVIDENCE_KINDS.find((x) => x.id === id);
    return k ? (tr.zh ? k.labelZh : k.labelEn) : id;
  }

  function render() {
    if (disposed) return;
    tr = makeTr(options.lang);
    const project = getProject();
    const sum = summarizeProject(project);

    root.replaceChildren();

    // 1. Disclaimer banner
    root.append(
      el(
        "div",
        { class: "gmp-disclaimer", role: "note" },
        msym("info"),
        el(
          "div",
          {},
          el("span", { text: tr.zh ? GM_PROJECT_DISCLAIMER_ZH : GM_PROJECT_DISCLAIMER_EN }),
          el("span", { class: "gmp-disclaimer-meta", text: `schema v${project.schemaVersion} · ${project.ruleVersion || GM_PROJECT_RULE_VERSION}` })
        )
      )
    );

    // 2. Top toolbar
    const projSel = el("select", {
      class: "gmp-proj-select",
      "aria-label": tr.pair("切换密评项目", "Select GM Project"),
      onchange: () => {
        store.activeProjectId = projSel.value;
        confirmDeleteProj = false;
        persist();
        render();
      },
    });
    for (const p of store.projects) {
      projSel.append(
        el("option", { value: p.projectId, selected: p.projectId === project.projectId }, `${p.name} (L${p.securityLevel})`)
      );
    }

    const importFileIn = el("input", { type: "file", hidden: true, accept: ".json,application/json" });
    importFileIn.addEventListener("change", async () => {
      const f = importFileIn.files?.[0];
      importFileIn.value = "";
      if (!f) return;
      try {
        const text = await f.text();
        applyImportedJson(text);
      } catch (e) {
        showToast(e?.message || String(e));
      }
    });

    const pasteBoxWrap = el("div", { class: "gmp-disclosure-box" });
    const pasteArea = el("textarea", {
      class: "gmp-textarea mono",
      "data-gmp-paste-input": "1",
      placeholder: tr.pair("粘贴先前导出的密评项目 JSON（自动校验 schemaVersion 与 manifestSha256）…", "Paste exported project JSON (validates schemaVersion & manifestSha256)…"),
    });
    pasteBoxWrap.append(
      pasteArea,
      el(
        "div",
        { class: "gmp-toolbar-group" },
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn primary",
            "data-gmp-action": "apply-paste-import",
            onclick: () => applyImportedJson(pasteArea.value),
          },
          msym("check_circle"),
          el("span", { text: tr.pair("校验并重开项目", "Verify & Re-Open Project") })
        ),
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn",
            onclick: () => {
              pasteImportOpen = false;
              setDisclosure(pasteBoxWrap, false);
            },
          },
          tr.pair("收起", "Close")
        )
      )
    );
    setDisclosure(pasteBoxWrap, pasteImportOpen, { immediate: true });

    const delBtn = el(
      "button",
      {
        type: "button",
        class: `gmp-btn${confirmDeleteProj ? " danger" : ""}`,
        "data-gmp-action": "delete-project",
        onclick: () => {
          if (!confirmDeleteProj) {
            confirmDeleteProj = true;
            render();
            return;
          }
          confirmDeleteProj = false;
          store.projects = store.projects.filter((x) => x.projectId !== project.projectId);
          if (!store.projects.length) {
            const fresh = createGmEvalProject();
            store.projects.push(fresh);
            store.activeProjectId = fresh.projectId;
          } else {
            store.activeProjectId = store.projects[0].projectId;
          }
          persist();
          showToast(tr.pair("已删除项目", "Project deleted"));
          render();
        },
      },
      msym("delete"),
      el("span", { text: confirmDeleteProj ? tr.pair("再次点击确认删除", "Confirm Delete") : tr.pair("删除项目", "Delete") })
    );

    const toolbar = el(
      "div",
      { class: "gmp-toolbar" },
      el(
        "div",
        { class: "gmp-toolbar-group" },
        projSel,
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn",
            "data-gmp-action": "new-project",
            onclick: () => {
              const p = createGmEvalProject({ name: tr.pair(`密评核查项目 #${store.projects.length + 1}`, `GM Project #${store.projects.length + 1}`) });
              store.projects.unshift(p);
              store.activeProjectId = p.projectId;
              confirmDeleteProj = false;
              persist();
              showToast(tr.pair("已新建空白密评项目", "Created new project"));
              render();
            },
          },
          msym("add"),
          el("span", { text: tr.pair("新建项目", "New") })
        ),
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn tonal",
            "data-gmp-action": "load-demo",
            onclick: () => {
              const demo = createSyntheticDemoProject();
              const idx = store.projects.findIndex((x) => x.projectId === demo.projectId);
              if (idx >= 0) store.projects[idx] = demo;
              else store.projects.unshift(demo);
              store.activeProjectId = demo.projectId;
              confirmDeleteProj = false;
              persist();
              showToast(tr.pair("已载入纯合成演示项目", "Loaded synthetic demo project"));
              render();
            },
          },
          msym("bolt"),
          el("span", { text: tr.pair("载入合成演示", "Load Demo") })
        ),
        delBtn
      ),
      el(
        "div",
        { class: "gmp-toolbar-group" },
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn primary",
            "data-gmp-action": "export-json",
            onclick: (ev) => {
              try {
                const json = exportProjectJson(project);
                downloadBytes(TE.encode(json), `${project.projectId}.gm-project.json`, "application/json");
                animateFeedback(ev.currentTarget);
                showToast(tr.pair("已导出可重开项目 JSON（含 SHA-256 清单）", "Exported project JSON with SHA-256 manifest"));
              } catch (e) {
                showToast(e?.message || String(e));
              }
            },
          },
          msym("download"),
          el("span", { text: tr.pair("导出 JSON", "Export JSON") })
        ),
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn",
            "data-gmp-action": "export-md",
            onclick: (ev) => {
              const md = exportProjectMarkdown(project);
              downloadBytes(TE.encode(md), `${project.projectId}.report.md`, "text/markdown");
              animateFeedback(ev.currentTarget);
              showToast(tr.pair("已导出 Markdown 工程核查报告", "Exported Markdown report"));
            },
          },
          msym("description"),
          el("span", { text: "Markdown" })
        ),
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn",
            "data-gmp-action": "export-csv",
            onclick: (ev) => {
              const csv = "\uFEFF" + exportProjectCsv(project);
              downloadBytes(TE.encode(csv), `${project.projectId}.worksheets.csv`, "text/csv");
              animateFeedback(ev.currentTarget);
              showToast(tr.pair("已导出 CSV 工作单明细", "Exported CSV worksheets"));
            },
          },
          msym("list"),
          el("span", { text: "CSV" })
        ),
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn",
            "data-gmp-action": "import-json-file",
            onclick: () => importFileIn.click(),
          },
          msym("upload"),
          el("span", { text: tr.pair("导入文件", "Import File") })
        ),
        importFileIn,
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn",
            "data-gmp-action": "toggle-paste-import",
            onclick: () => {
              pasteImportOpen = !pasteImportOpen;
              setDisclosure(pasteBoxWrap, pasteImportOpen);
            },
          },
          msym("content_paste"),
          el("span", { text: tr.pair("粘贴重开", "Paste JSON") })
        )
      )
    );

    root.append(toolbar, pasteBoxWrap);

    // 3. KPI Summary Strip (explicitly separates all 6 statuses + quantitative score)
    const qScore = sum.quantitativeScore;
    const kpiGrid = el(
      "div",
      { class: "gmp-kpi-grid" },
      makeKpi(tr.pair("符合", "Compliant"), String(sum.statusCounts.compliant), `${sum.complianceRate}%`, "ok"),
      makeKpi(tr.pair("部分符合", "Partial"), String(sum.statusCounts.partial), tr.pair("待完善", "Partial"), "warn"),
      makeKpi(tr.pair("不符合", "Non-Compliant"), String(sum.statusCounts.non_compliant), tr.pair("需整改", "Action needed"), sum.statusCounts.non_compliant > 0 ? "err" : ""),
      makeKpi(tr.pair("缺证", "Missing Ev."), String(sum.statusCounts.missing_evidence), tr.pair("不得计符合", "Never compliant"), sum.statusCounts.missing_evidence > 0 ? "warn" : ""),
      makeKpi(tr.pair("未测", "Untested"), String(sum.statusCounts.untested), tr.pair("待核查", "Pending"), ""),
      makeKpi(tr.pair("不适用", "N/A"), String(sum.statusCounts.not_applicable), tr.pair("已剔除", "Excluded"), ""),
      makeKpi(
        tr.pair("证据 / 人工确认", "Ev. / Manual"),
        `${sum.evidenceCoverageRate}%`,
        `${tr.pair("确认", "Manual")} ${sum.manualConfirmationRate}%`,
        "accent"
      ),
      makeKpi(
        tr.pair("关联量化打分", "Linked Score"),
        qScore ? `${qScore.totalScore.toFixed(1)}` : "—",
        qScore ? `${qScore.verdict} · HR ${qScore.highRiskCount}` : tr.pair("未关联", "Unlinked"),
        qScore && qScore.highRiskCount > 0 ? "err" : "accent"
      )
    );
    root.append(kpiGrid);

    // 4. Sub-view navigation + bidirectional scoring sync buttons
    const subtabs = el("div", { class: "gmp-subtabs", role: "tablist", "data-segment-key": "gmp-subtabs" });
    const subDef = [
      { id: "worksheets", label: tr.pair(`工作单 (${project.worksheets.length})`, `Worksheets (${project.worksheets.length})`), icon: "check_circle" },
      { id: "targets", label: tr.pair(`测评对象 (${project.targets.length})`, `Targets (${project.targets.length})`), icon: "layers" },
      { id: "evidences", label: tr.pair(`受控证据 (${project.evidences.length})`, `Evidence (${project.evidences.length})`), icon: "attach_file" },
      { id: "meta", label: tr.pair("元数据与标准", "Meta & Standards"), icon: "edit" },
    ];
    for (const tab of subDef) {
      subtabs.append(
        el(
          "button",
          {
            type: "button",
            role: "tab",
            class: tab.id === activeSubTab ? "on" : "",
            "aria-selected": tab.id === activeSubTab ? "true" : "false",
            "data-gmp-tab": tab.id,
            onclick: () => {
              activeSubTab = tab.id;
              renderSubStage();
              for (const b of subtabs.querySelectorAll("button")) {
                const on = b.dataset.gmpTab === activeSubTab;
                b.classList.toggle("on", on);
                b.setAttribute("aria-selected", on ? "true" : "false");
              }
            },
          },
          msym(tab.icon),
          el("span", { text: tab.label })
        )
      );
    }

    const syncBar = el(
      "div",
      { class: "gmp-toolbar-group" },
      el(
        "button",
        {
          type: "button",
          class: "gmp-btn",
          "data-gmp-action": "sync-from-eval",
          onclick: () => {
            try {
              const rawDraft = typeof localStorage !== "undefined" ? localStorage.getItem(GM_EVAL_DRAFT_KEY) : null;
              if (!rawDraft) {
                showToast(tr.pair("量化打分工作台尚无已保存草稿", "No saved draft found in scoring workbench"));
                return;
              }
              project.gmEvalData = importGmEvalJson(rawDraft);
              project.securityLevel = project.gmEvalData.level || project.securityLevel;
              project.updatedAt = new Date().toISOString();
              persist();
              showToast(tr.pair("已从量化评估打分表同步最新得分与指标", "Synced latest draft from Quantitative Scoring"));
              render();
            } catch (e) {
              showToast(e?.message || String(e));
            }
          },
        },
        msym("sync"),
        el("span", { text: tr.pair("拉取打分表草稿", "Pull Scoring Draft") })
      ),
      el(
        "button",
        {
          type: "button",
          class: "gmp-btn",
          "data-gmp-action": "sync-to-eval",
          onclick: () => {
            try {
              if (project.gmEvalData && typeof localStorage !== "undefined") {
                localStorage.setItem(GM_EVAL_DRAFT_KEY, JSON.stringify(project.gmEvalData));
                showToast(tr.pair("已将项目量化打分推送至打分工作台", "Pushed project scoring data to Scoring tab"));
                if (typeof options.onSwitchToScoring === "function") options.onSwitchToScoring();
              }
            } catch (e) {
              showToast(e?.message || String(e));
            }
          },
        },
        msym("bar_chart"),
        el("span", { text: tr.pair("在打分表中打开", "Open in Scoring") })
      )
    );

    root.append(el("div", { class: "gmp-nav-row" }, subtabs, syncBar), stage);
    renderSubStage();
  }

  function makeKpi(label, val, sub, tone) {
    return el(
      "div",
      { class: "gmp-kpi", "data-tone": tone || undefined },
      el("span", { class: "gmp-kpi-label", text: label }),
      el("span", { class: "gmp-kpi-val", text: val }),
      el("span", { class: "gmp-kpi-sub", text: sub })
    );
  }

  function applyImportedJson(rawText) {
    try {
      const res = importProjectJson(rawText);
      const imported = res.project;
      const idx = store.projects.findIndex((x) => x.projectId === imported.projectId);
      if (idx >= 0) store.projects[idx] = imported;
      else store.projects.unshift(imported);
      store.activeProjectId = imported.projectId;
      pasteImportOpen = false;
      persist();
      showToast(
        tr.pair(
          `已重开项目「${imported.name}」${res.manifestVerified ? "（SHA-256 清单验证通过）" : ""}`,
          `Re-opened "${imported.name}"${res.manifestVerified ? " (SHA-256 manifest verified)" : ""}`
        )
      );
      render();
    } catch (e) {
      showToast(e?.message || String(e));
    }
  }

  function renderSubStage() {
    stage.replaceChildren();
    const project = getProject();
    if (activeSubTab === "worksheets") renderWorksheetsPane(project);
    else if (activeSubTab === "targets") renderTargetsPane(project);
    else if (activeSubTab === "evidences") renderEvidencesPane(project);
    else renderMetaPane(project);
    enterSurface(stage, 6);
  }

  // ---- Pane A: Worksheets (4 categories, 6 statuses, separated toolResult & manualReview) ----
  function renderWorksheetsPane(project) {
    const filterRow = el("div", { class: "gmp-filter-row" });
    const filters = [
      { id: "all", label: tr.pair(`全部 (${project.worksheets.length})`, `All (${project.worksheets.length})`) },
      ...WORKSHEET_CATEGORIES.map((c) => {
        const cnt = project.worksheets.filter((w) => w.category === c.id).length;
        return { id: c.id, label: `${tr.zh ? c.nameZh : c.nameEn} (${cnt})` };
      }),
    ];
    for (const f of filters) {
      filterRow.append(
        el(
          "button",
          {
            type: "button",
            class: `gmp-chip${activeCategoryFilter === f.id ? " on" : ""}`,
            onclick: () => {
              activeCategoryFilter = f.id;
              renderSubStage();
            },
          },
          f.label
        )
      );
    }

    // Add worksheet disclosure form
    const addWrap = el("div", { class: "gmp-disclosure-box" });
    const wsTitleIn = el("input", { class: "gmp-input", type: "text", placeholder: tr.pair("输入核查工作单标题…", "Worksheet title…") });
    const wsCatSel = el("select", { class: "gmp-select" });
    for (const c of WORKSHEET_CATEGORIES) {
      wsCatSel.append(el("option", { value: c.id }, tr.zh ? c.nameZh : c.nameEn));
    }
    const wsTgtSel = el("select", { class: "gmp-select" }, el("option", { value: "" }, tr.pair("（未绑定测评对象）", "(No target)")));
    for (const t of project.targets) wsTgtSel.append(el("option", { value: t.id }, `${t.name} (${domainLabel(t.domain)})`));
    const wsClauseIn = el("input", { class: "gmp-input", type: "text", placeholder: "GM/T 0015-2021 §5 / GB/T 39786" });
    addWrap.append(
      el(
        "div",
        { class: "gmp-form-grid" },
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("工作单标题", "Title") }), wsTitleIn),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("工作单类别", "Category") }), wsCatSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("关联对象", "Target") }), wsTgtSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("标准条款", "Clause Ref") }), wsClauseIn)
      ),
      el(
        "div",
        { class: "gmp-toolbar-group" },
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn primary",
            "data-gmp-action": "add-ws",
            onclick: () => {
              try {
                addProjectWorksheet(project, {
                  title: wsTitleIn.value,
                  category: wsCatSel.value,
                  targetId: wsTgtSel.value,
                  clauseRef: wsClauseIn.value,
                  status: "untested",
                });
                newWsOpen = false;
                persist();
                showToast(tr.pair("已新增工作单（初始状态：未测）", "Worksheet added (status: Untested)"));
                render();
              } catch (e) {
                showToast(e?.message || String(e));
              }
            },
          },
          msym("add"),
          el("span", { text: tr.pair("确认添加工作单", "Add Worksheet") })
        )
      )
    );
    setDisclosure(addWrap, newWsOpen, { immediate: true });

    const topBar = el(
      "div",
      { class: "gmp-card-head" },
      filterRow,
      el(
        "button",
        {
          type: "button",
          class: "gmp-btn tonal",
          "data-gmp-action": "toggle-new-ws",
          onclick: () => {
            newWsOpen = !newWsOpen;
            setDisclosure(addWrap, newWsOpen);
          },
        },
        msym("add"),
        el("span", { text: tr.pair("新增工作单", "New Worksheet") })
      )
    );

    const listEl = el("div", { class: "gmp-ws-list" });
    const visible = project.worksheets.filter((w) => activeCategoryFilter === "all" || w.category === activeCategoryFilter);

    if (!visible.length) {
      listEl.append(
        el("div", { class: "gmp-card" }, el("span", { class: "gmp-label", text: tr.pair("当前分类下暂无工作单。", "No worksheets in this category.") }))
      );
    }

    for (const ws of visible) {
      listEl.append(buildWorksheetCard(project, ws));
    }

    stage.append(el("div", { class: "gmp-card" }, topBar, addWrap), listEl);
  }

  function buildWorksheetCard(project, ws) {
    const statusSel = el("select", {
      class: "gmp-select",
      style: "width:auto;min-width:128px;height:30px",
      "data-gmp-ws-status": ws.id,
      onchange: () => {
        try {
          updateProjectWorksheet(project, ws.id, { status: statusSel.value });
          persist();
          render();
        } catch (e) {
          showToast(e?.message || String(e));
        }
      },
    });
    for (const st of WORKSHEET_STATUSES) {
      statusSel.append(el("option", { value: st.id, selected: ws.status === st.id }, tr.zh ? st.labelZh : st.labelEn));
    }

    const tgtSel = el("select", {
      class: "gmp-select",
      style: "width:auto;min-width:150px;height:30px",
      onchange: () => {
        try {
          updateProjectWorksheet(project, ws.id, { targetId: tgtSel.value });
          persist();
          render();
        } catch (e) {
          showToast(e?.message || String(e));
        }
      },
    }, el("option", { value: "" }, tr.pair("未绑定对象", "Unassigned Target")));
    for (const t of project.targets) {
      tgtSel.append(el("option", { value: t.id, selected: ws.targetId === t.id }, t.name));
    }

    // Evidence checkbox pills
    const evPicks = el("div", { class: "gmp-ev-picks" });
    if (project.evidences.length) {
      for (const ev of project.evidences) {
        const checked = (ws.evidenceIds || []).includes(ev.id);
        const chk = el("input", {
          type: "checkbox",
          checked,
          onchange: () => {
            const nextIds = new Set(ws.evidenceIds || []);
            if (chk.checked) nextIds.add(ev.id);
            else nextIds.delete(ev.id);
            updateProjectWorksheet(project, ws.id, { evidenceIds: [...nextIds] });
            persist();
            render();
          },
        });
        evPicks.append(el("label", { class: "gmp-ev-pick" }, chk, el("span", { text: `${ev.title} (${ev.sha256.slice(0, 8)})` })));
      }
    } else {
      evPicks.append(el("span", { class: "gmp-label", text: tr.pair("尚无证据可绑定（可在「受控证据」页录入）", "No evidences yet (add in Evidence tab)") }));
    }

    // Left pane: Local Tool Execution (toolResult)
    const toolSel = el("select", { class: "gmp-select", style: "height:30px" });
    const defTool = ws.toolResult?.toolId || defaultToolForCategory(ws.category);
    for (const opt of TOOL_OPTIONS) {
      toolSel.append(el("option", { value: opt.id, selected: opt.id === defTool }, tr.zh ? opt.labelZh : opt.labelEn));
    }
    const toolInput = el("input", {
      class: "gmp-input mono",
      type: "text",
      placeholder: tr.pair("可选自定义输入（留空使用标准样本/自检）", "Optional input (blank uses standard sample)"),
    });
    const runBtn = el(
      "button",
      {
        type: "button",
        class: "gmp-btn primary",
        "data-gmp-ws-run": ws.id,
        onclick: async () => {
          runBtn.disabled = true;
          try {
            const res = await execLocalWorksheetTool(toolSel.value, toolInput.value);
            // Attach tool output as controlled evidence with SHA-256
            const evRec = addProjectEvidence(project, {
              title: `${toolSel.value} 输出 (${ws.id})`,
              kind: toolSel.value === "asn1Parse" ? "asn1" : toolSel.value === "gmt0005" ? "rng_sample" : "vector",
              targetId: ws.targetId || "",
              clauseRef: ws.clauseRef || "",
              fileName: `${ws.id}-${toolSel.value}.txt`,
              sourceOrigin: "tool_output",
              content: res.rawOutput || res.summary,
            });
            recordWorksheetToolResult(project, ws.id, {
              toolId: toolSel.value,
              verdict: res.verdict,
              summary: res.summary,
              evidenceId: evRec.id,
              paramsSummary: res.paramsSummary,
            });
            persist();
            showToast(tr.pair(`工具 ${toolSel.value} 已执行：${res.verdict}`, `Tool ${toolSel.value} ran: ${res.verdict}`));
            render();
          } catch (e) {
            showToast(e?.message || String(e));
          } finally {
            runBtn.disabled = false;
          }
        },
      },
      msym("bolt"),
      el("span", { text: tr.pair("运行本地工具", "Run Local Tool") })
    );

    const toolResultBox = ws.toolResult
      ? el(
          "pre",
          { class: "gmp-ws-output", "data-gmp-tool-output": ws.id },
          `[${ws.toolResult.toolId} · ${ws.toolResult.verdict}] ${ws.toolResult.ranAt}\n` +
            `${ws.toolResult.summary}` +
            (ws.toolResult.evidenceId ? `\nEvidence: ${ws.toolResult.evidenceId}` : "")
        )
      : el("div", { class: "gmp-label", text: tr.pair("尚未执行本地工具实跑检测。", "No local tool run recorded yet.") });

    const toolPane = el(
      "div",
      { class: "gmp-ws-pane" },
      el(
        "div",
        { class: "gmp-ws-pane-head" },
        el("span", { text: tr.pair("1. 本地工具实跑发现 (toolResult)", "1. Local Tool Finding (toolResult)") }),
        ws.toolResult
          ? el("span", { class: `gmp-badge ${ws.toolResult.verdict === "PASS" ? "ok" : ws.toolResult.verdict === "FAIL" ? "err" : "warn"}`, text: ws.toolResult.verdict })
          : el("span", { class: "gmp-badge", text: tr.pair("未运行", "Idle") })
      ),
      el("div", { class: "gmp-toolbar-group" }, toolSel, runBtn),
      toolInput,
      toolResultBox
    );

    // Right pane: Manual Assessor Review (manualReview)
    const reviewerIn = el("input", {
      class: "gmp-input",
      type: "text",
      style: "height:30px",
      value: ws.manualReview?.reviewer || project.assessor || "",
      placeholder: tr.pair("复核人署名", "Reviewer name"),
    });
    const manConcSel = el("select", { class: "gmp-select", style: "height:30px" });
    const curConc = ws.manualReview?.conclusion || ws.status;
    for (const st of WORKSHEET_STATUSES) {
      manConcSel.append(el("option", { value: st.id, selected: st.id === curConc }, tr.zh ? st.labelZh : st.labelEn));
    }
    const rationaleIn = el("textarea", {
      class: "gmp-textarea",
      style: "min-height:54px",
      value: ws.manualReview?.rationale || "",
      placeholder: tr.pair("填写人工复核依据、现场访谈或整改要求（自动拦截并脱敏敏感凭据）…", "Manual review rationale (sensitive secrets auto-redacted)…"),
    });
    const confirmReviewBtn = el(
      "button",
      {
        type: "button",
        class: "gmp-btn tonal",
        "data-gmp-ws-review": ws.id,
        onclick: () => {
          try {
            recordWorksheetManualReview(project, ws.id, {
              reviewer: reviewerIn.value,
              conclusion: manConcSel.value,
              rationale: rationaleIn.value,
            });
            persist();
            showToast(tr.pair("已记录人工复核结论", "Manual review confirmed"));
            render();
          } catch (e) {
            showToast(e?.message || String(e));
          }
        },
      },
      msym("verified_user"),
      el("span", { text: tr.pair("确认人工复核", "Confirm Review") })
    );

    const manualPane = el(
      "div",
      { class: "gmp-ws-pane" },
      el(
        "div",
        { class: "gmp-ws-pane-head" },
        el("span", { text: tr.pair("2. 人工复核结论 (manualReview)", "2. Manual Review (manualReview)") }),
        ws.manualReview
          ? el("span", { class: "gmp-badge ok", text: `${ws.manualReview.reviewer || tr.pair("已复核", "Reviewed")} · ${ws.manualReview.confirmedAt.slice(0, 10)}` })
          : el("span", { class: "gmp-badge", text: tr.pair("待人工确认", "Unconfirmed") })
      ),
      el("div", { class: "gmp-form-grid", style: "grid-template-columns:1fr 1fr" }, reviewerIn, manConcSel),
      rationaleIn,
      el("div", { class: "gmp-toolbar-group" }, confirmReviewBtn)
    );

    return el(
      "article",
      { class: "gmp-ws-card", "data-gmp-ws-id": ws.id },
      el(
        "div",
        { class: "gmp-ws-head" },
        el(
          "div",
          { class: "gmp-toolbar-group" },
          el("span", { class: "gmp-badge", text: categoryLabel(ws.category) }),
          el("span", { class: "gmp-badge", "data-status": ws.status, text: statusLabel(ws.status) }),
          el("h4", { class: "gmp-ws-title", text: ws.title })
        ),
        el(
          "div",
          { class: "gmp-toolbar-group" },
          tgtSel,
          statusSel,
          el(
            "button",
            {
              type: "button",
              class: "gmp-btn danger",
              title: tr.pair("删除工作单", "Delete worksheet"),
              onclick: () => {
                removeProjectWorksheet(project, ws.id);
                persist();
                render();
              },
            },
            msym("delete")
          )
        )
      ),
      el(
        "div",
        { class: "gmp-label" },
        `${tr.pair("编号", "ID")}: ${ws.id} · ${tr.pair("条款", "Clause")}: ${ws.clauseRef || "—"}`
      ),
      evPicks,
      el("div", { class: "gmp-ws-split" }, toolPane, manualPane)
    );
  }

  // ---- Pane B: Targets CRUD with Duplicate & Orphan Protection ----
  function renderTargetsPane(project) {
    const nameIn = el("input", { class: "gmp-input", type: "text", "data-gmp-target-name": "1", placeholder: tr.pair("如：边界国密 SSL VPN 网关", "e.g., SM2 SSL VPN Gateway") });
    const domSel = el("select", { class: "gmp-select" });
    for (const d of GB39786_DOMAINS) domSel.append(el("option", { value: d.id }, d.name));
    const typeSel = el("select", { class: "gmp-select" });
    for (const a of ASSET_TYPES) typeSel.append(el("option", { value: a.id }, tr.zh ? a.labelZh : a.labelEn));
    const descIn = el("input", { class: "gmp-input", type: "text", placeholder: tr.pair("部署位置、密码算法或职责说明", "Deployment scope or crypto notes") });

    const formCard = el(
      "section",
      { class: "gmp-card" },
      el("div", { class: "gmp-card-head" }, el("h3", { class: "gmp-card-title" }, msym("layers"), el("span", { text: tr.pair("新增测评对象", "Add Assessment Target") }))),
      el(
        "div",
        { class: "gmp-form-grid" },
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("对象名称", "Target Name") }), nameIn),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("所属安全层面", "Domain") }), domSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("资产类型", "Asset Type") }), typeSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("说明", "Description") }), descIn)
      ),
      el(
        "div",
        { class: "gmp-toolbar-group" },
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn primary",
            "data-gmp-action": "add-target",
            onclick: () => {
              try {
                addProjectTarget(project, {
                  name: nameIn.value,
                  domain: domSel.value,
                  assetType: typeSel.value,
                  description: descIn.value,
                });
                persist();
                showToast(tr.pair("已登记测评对象", "Target added"));
                render();
              } catch (e) {
                showToast(e?.message || String(e));
              }
            },
          },
          msym("add"),
          el("span", { text: tr.pair("登记对象", "Add Target") })
        )
      )
    );

    const tbody = el("tbody");
    for (const t of project.targets) {
      const wsCnt = project.worksheets.filter((w) => w.targetId === t.id).length;
      const evCnt = project.evidences.filter((e) => e.targetId === t.id).length;
      const isPendingCascade = pendingCascadeTargetId === t.id;
      tbody.append(
        el(
          "tr",
          {},
          el("td", { class: "gmp-mono", text: t.id }),
          el("td", {}, el("strong", { text: t.name })),
          el("td", { text: domainLabel(t.domain) }),
          el("td", { text: assetLabel(t.assetType) }),
          el("td", { text: `${wsCnt} / ${evCnt}` }),
          el("td", { text: t.description || "—" }),
          el(
            "td",
            {},
            el(
              "div",
              { class: "gmp-toolbar-group" },
              el(
                "button",
                {
                  type: "button",
                  class: "gmp-btn",
                  onclick: () => {
                    const nextName = t.name.endsWith("（已核）") ? t.name : `${t.name}（已核）`;
                    try {
                      updateProjectTarget(project, t.id, { name: nextName });
                      persist();
                      render();
                    } catch (e) {
                      showToast(e?.message || String(e));
                    }
                  },
                },
                msym("edit"),
                el("span", { text: tr.pair("标记已核", "Mark") })
              ),
              el(
                "button",
                {
                  type: "button",
                  class: "gmp-btn danger",
                  "data-gmp-target-del": t.id,
                  onclick: () => {
                    try {
                      removeProjectTarget(project, t.id, { cascade: isPendingCascade });
                      pendingCascadeTargetId = "";
                      persist();
                      showToast(tr.pair("已删除测评对象", "Target deleted"));
                      render();
                    } catch (e) {
                      pendingCascadeTargetId = t.id;
                      showToast(e?.message || String(e));
                      renderSubStage();
                    }
                  },
                },
                msym("delete"),
                el("span", { text: isPendingCascade ? tr.pair("解除关联并删除", "Unlink & Delete") : tr.pair("删除", "Delete") })
              )
            )
          )
        )
      );
    }

    const listCard = el(
      "section",
      { class: "gmp-card" },
      el("div", { class: "gmp-card-head" }, el("h3", { class: "gmp-card-title" }, msym("list"), el("span", { text: tr.pair(`测评对象台账 (${project.targets.length})`, `Targets Register (${project.targets.length})`) }))),
      project.targets.length
        ? el(
            "div",
            { class: "gmp-table-wrap" },
            el(
              "table",
              { class: "gmp-table" },
              el(
                "thead",
                {},
                el(
                  "tr",
                  {},
                  el("th", { text: "ID" }),
                  el("th", { text: tr.pair("名称", "Name") }),
                  el("th", { text: tr.pair("层面", "Domain") }),
                  el("th", { text: tr.pair("类型", "Type") }),
                  el("th", { text: tr.pair("工作单/证据", "WS / Ev") }),
                  el("th", { text: tr.pair("说明", "Notes") }),
                  el("th", { text: tr.pair("操作", "Action") })
                )
              ),
              tbody
            )
          )
        : el("span", { class: "gmp-label", text: tr.pair("尚未登记测评对象，可在上方表单录入或载入合成演示项目。", "No targets yet.") })
    );

    stage.append(formCard, listCard);
  }

  // ---- Pane C: Controlled Evidences (SHA-256 + Automatic Secret Redaction) ----
  function renderEvidencesPane(project) {
    let uploadedBytes = null;
    let uploadedFileName = "";
    const fileBadge = el("span", { class: "gmp-badge", text: tr.pair("未选择文件", "No file") });
    const fileIn = el("input", { type: "file", hidden: true, accept: ".pem,.cer,.crt,.der,.p7b,.crl,.txt,.json,.ofd,.pdf,.bin" });
    fileIn.addEventListener("change", async () => {
      const f = fileIn.files?.[0];
      fileIn.value = "";
      if (!f) return;
      uploadedBytes = new Uint8Array(await f.arrayBuffer());
      uploadedFileName = f.name;
      fileBadge.textContent = `${f.name} (${fmtByteSize(uploadedBytes.length)})`;
      if (!titleIn.value.trim()) titleIn.value = f.name;
    });

    const titleIn = el("input", { class: "gmp-input", type: "text", "data-gmp-ev-title": "1", placeholder: tr.pair("证据标题（如：网关证书 PEM / 随机数采样）", "Evidence title") });
    const kindSel = el("select", { class: "gmp-select" });
    for (const k of EVIDENCE_KINDS) kindSel.append(el("option", { value: k.id }, tr.zh ? k.labelZh : k.labelEn));
    const tgtSel = el("select", { class: "gmp-select" }, el("option", { value: "" }, tr.pair("（未绑定对象）", "(No target)")));
    for (const t of project.targets) tgtSel.append(el("option", { value: t.id }, t.name));
    const clauseIn = el("input", { class: "gmp-input", type: "text", placeholder: "GM/T 0015-2021 §5" });
    const contentIn = el("textarea", {
      class: "gmp-textarea mono",
      "data-gmp-ev-content": "1",
      placeholder: tr.pair("粘贴证据文本/合成样本（若含 PRIVATE KEY 或口令将自动强制脱敏，绝不明文落盘）…", "Paste evidence text (PRIVATE KEY / password fields are automatically redacted)…"),
    });

    const formCard = el(
      "section",
      { class: "gmp-card" },
      el(
        "div",
        { class: "gmp-card-head" },
        el("h3", { class: "gmp-card-title" }, msym("attach_file"), el("span", { text: tr.pair("录入受控证据（SHA-256 指纹 + 自动脱敏）", "Add Controlled Evidence (SHA-256 + Auto-Redaction)") })),
        el(
          "div",
          { class: "gmp-toolbar-group" },
          el("button", { type: "button", class: "gmp-btn tonal", onclick: () => fileIn.click() }, msym("cloud_upload"), el("span", { text: tr.pair("上传本地证据文件", "Upload File") })),
          fileIn,
          fileBadge
        )
      ),
      el(
        "div",
        { class: "gmp-form-grid" },
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("证据标题", "Title") }), titleIn),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("证据类型", "Kind") }), kindSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("关联对象", "Target") }), tgtSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("条款编号", "Clause") }), clauseIn)
      ),
      el("div", { class: "gmp-field wide" }, el("span", { class: "gmp-label", text: tr.pair("文本证据内容（或使用上方上传文件）", "Text Content (or uploaded file)") }), contentIn),
      el(
        "div",
        { class: "gmp-toolbar-group" },
        el(
          "button",
          {
            type: "button",
            class: "gmp-btn primary",
            "data-gmp-action": "add-evidence",
            onclick: () => {
              try {
                const rec = addProjectEvidence(project, {
                  title: titleIn.value || uploadedFileName,
                  kind: kindSel.value,
                  targetId: tgtSel.value,
                  clauseRef: clauseIn.value,
                  fileName: uploadedFileName,
                  sourceOrigin: uploadedBytes ? "local_upload" : "pasted_synthetic",
                  bytes: uploadedBytes || undefined,
                  content: uploadedBytes ? undefined : contentIn.value,
                });
                uploadedBytes = null;
                uploadedFileName = "";
                persist();
                if (rec.sensitiveDetected) {
                  showToast(tr.pair("检测到敏感私钥/口令特征，已强制脱敏，明文未落盘！", "Sensitive key/password detected and force-redacted!"));
                } else {
                  showToast(tr.pair(`已录入证据，SHA-256=${rec.sha256.slice(0, 12)}…`, `Evidence recorded (${rec.sha256.slice(0, 12)}…)`));
                }
                render();
              } catch (e) {
                showToast(e?.message || String(e));
              }
            },
          },
          msym("add"),
          el("span", { text: tr.pair("计算指纹并录入", "Hash & Record Evidence") })
        )
      )
    );

    const targetMap = new Map(project.targets.map((t) => [t.id, t.name]));
    const tbody = el("tbody");
    for (const ev of project.evidences) {
      const isPendingCascade = pendingCascadeEvidenceId === ev.id;
      tbody.append(
        el(
          "tr",
          { "data-gmp-ev-id": ev.id },
          el("td", { class: "gmp-mono", text: ev.id }),
          el(
            "td",
            {},
            el("strong", { text: ev.title }),
            ev.fileName ? el("div", { class: "gmp-label", text: ev.fileName }) : null
          ),
          el("td", { text: evidenceKindLabel(ev.kind) }),
          el("td", { text: targetMap.get(ev.targetId) || "—" }),
          el("td", { class: "gmp-mono", text: `${ev.byteLength} B\n${ev.sha256.slice(0, 20)}…` }),
          el(
            "td",
            {},
            ev.sensitiveDetected
              ? el("span", { class: "gmp-badge warn", "data-gmp-redacted": "1" }, msym("warning"), el("span", { text: tr.pair("已拦截脱敏", "Redacted") }))
              : el("span", { class: "gmp-badge ok", text: tr.pair("正常", "Clean") }),
            el("div", { class: "gmp-ev-excerpt", text: ev.excerpt })
          ),
          el(
            "td",
            {},
            el(
              "button",
              {
                type: "button",
                class: "gmp-btn danger",
                "data-gmp-ev-del": ev.id,
                onclick: () => {
                  try {
                    removeProjectEvidence(project, ev.id, { cascade: isPendingCascade });
                    pendingCascadeEvidenceId = "";
                    persist();
                    showToast(tr.pair("已删除证据", "Evidence deleted"));
                    render();
                  } catch (e) {
                    pendingCascadeEvidenceId = ev.id;
                    showToast(e?.message || String(e));
                    renderSubStage();
                  }
                },
              },
              msym("delete"),
              el("span", { text: isPendingCascade ? tr.pair("解除引用并删除", "Unlink & Delete") : tr.pair("删除", "Delete") })
            )
          )
        )
      );
    }

    const listCard = el(
      "section",
      { class: "gmp-card" },
      el("div", { class: "gmp-card-head" }, el("h3", { class: "gmp-card-title" }, msym("verified_user"), el("span", { text: tr.pair(`受控证据索引 (${project.evidences.length})`, `Evidence Index (${project.evidences.length})`) }))),
      project.evidences.length
        ? el(
            "div",
            { class: "gmp-table-wrap" },
            el(
              "table",
              { class: "gmp-table" },
              el(
                "thead",
                {},
                el(
                  "tr",
                  {},
                  el("th", { text: "ID" }),
                  el("th", { text: tr.pair("标题", "Title") }),
                  el("th", { text: tr.pair("类型", "Kind") }),
                  el("th", { text: tr.pair("对象", "Target") }),
                  el("th", { text: "Bytes / SHA-256" }),
                  el("th", { text: tr.pair("脱敏状态与摘要", "Sanitized Excerpt") }),
                  el("th", { text: tr.pair("操作", "Action") })
                )
              ),
              tbody
            )
          )
        : el("span", { class: "gmp-label", text: tr.pair("尚未录入任何证据。", "No evidences recorded yet.") })
    );

    stage.append(formCard, listCard);
  }

  // ---- Pane D: Metadata, Applicable Standards & Integrity Check ----
  function renderMetaPane(project) {
    const nameIn = el("input", { class: "gmp-input", type: "text", value: project.name });
    const sysIn = el("input", { class: "gmp-input", type: "text", value: project.systemName });
    const levelSel = el("select", { class: "gmp-select" });
    for (const lv of [1, 2, 3, 4]) {
      levelSel.append(el("option", { value: String(lv), selected: project.securityLevel === lv }, tr.pair(`第 ${lv} 级`, `Level ${lv}`)));
    }
    const assessorIn = el("input", { class: "gmp-input", type: "text", value: project.assessor });
    const dateIn = el("input", { class: "gmp-input mono", type: "date", value: project.assessmentDate });
    const notesIn = el("textarea", { class: "gmp-textarea", value: project.notes || "" });

    const stdGrid = el("div", { class: "gmp-std-grid" });
    const selectedStds = new Set(project.applicableStandards || []);
    for (const std of GM_APPLICABLE_STANDARDS) {
      const chk = el("input", {
        type: "checkbox",
        checked: selectedStds.has(std.code),
        onchange: () => {
          if (chk.checked) selectedStds.add(std.code);
          else selectedStds.delete(std.code);
          project.applicableStandards = [...selectedStds];
          project.updatedAt = new Date().toISOString();
          persist();
        },
      });
      stdGrid.append(
        el(
          "label",
          { class: "gmp-std-item" },
          chk,
          el("div", {}, el("code", { text: std.code }), el("div", { class: "gmp-label", text: tr.zh ? std.nameZh : std.nameEn }))
        )
      );
    }

    const saveMetaBtn = el(
      "button",
      {
        type: "button",
        class: "gmp-btn primary",
        onclick: () => {
          const nextName = nameIn.value.trim();
          if (!nextName) {
            showToast(tr.pair("项目名称不能为空", "Project name is required"));
            return;
          }
          project.name = nextName;
          project.systemName = sysIn.value.trim();
          project.securityLevel = Number(levelSel.value) || 3;
          project.assessor = assessorIn.value.trim();
          project.assessmentDate = dateIn.value.trim();
          project.notes = notesIn.value;
          project.updatedAt = new Date().toISOString();
          persist();
          showToast(tr.pair("已保存项目元数据", "Saved project metadata"));
          render();
        },
      },
      msym("save"),
      el("span", { text: tr.pair("保存元数据", "Save Metadata") })
    );

    const integrity = validateProjectIntegrity(project);
    const mdPreview = exportProjectMarkdown(project);

    const metaCard = el(
      "section",
      { class: "gmp-card" },
      el("div", { class: "gmp-card-head" }, el("h3", { class: "gmp-card-title" }, msym("edit"), el("span", { text: tr.pair("项目元数据与适用标准", "Project Metadata & Standards") })), saveMetaBtn),
      el(
        "div",
        { class: "gmp-form-grid" },
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("项目名称", "Project Name") }), nameIn),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("被测信息系统", "System Name") }), sysIn),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("安全保护等级", "Security Level") }), levelSel),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("核查人员", "Assessor") }), assessorIn),
        el("div", { class: "gmp-field" }, el("span", { class: "gmp-label", text: tr.pair("核查日期", "Date") }), dateIn)
      ),
      el("div", { class: "gmp-field wide" }, el("span", { class: "gmp-label", text: tr.pair("项目备注", "Notes") }), notesIn),
      el("div", { class: "gmp-label", text: tr.pair("适用现行标准编号（可多选）", "Applicable Standards") }),
      stdGrid
    );

    const previewCard = el(
      "section",
      { class: "gmp-card" },
      el(
        "div",
        { class: "gmp-card-head" },
        el("h3", { class: "gmp-card-title" }, msym("description"), el("span", { text: tr.pair("完整性校验与 Markdown 报告预览", "Integrity Check & Markdown Preview") })),
        el(
          "div",
          { class: "gmp-toolbar-group" },
          el("span", { class: `gmp-badge ${integrity.ok ? "ok" : "err"}`, text: integrity.ok ? `Integrity PASS (${integrity.warnings.length} warn)` : `Integrity FAIL (${integrity.errors.length})` }),
          el(
            "button",
            {
              type: "button",
              class: "gmp-btn",
              onclick: async () => {
                try {
                  await writeClipboardText(mdPreview);
                  showToast(tr.pair("已复制 Markdown 报告", "Copied Markdown report"));
                } catch {
                  // Ignore clipboard restrictions
                }
              },
            },
            msym("content_copy"),
            el("span", { text: tr.pair("复制 Markdown", "Copy Markdown") })
          )
        )
      ),
      el("pre", { class: "gmp-ws-output", style: "max-height:280px" }, mdPreview)
    );

    stage.append(metaCard, previewCard);
  }

  host.replaceChildren(root);
  render();
  enterSurface(root, 8);

  const stopLocale = typeof onLocaleChange === "function"
    ? onLocaleChange(() => {
      if (!disposed) render();
    })
    : () => {};

  return {
    root,
    getActiveProject: () => getProject(),
    destroy() {
      disposed = true;
      stopLocale();
      root.remove();
    },
  };
}
