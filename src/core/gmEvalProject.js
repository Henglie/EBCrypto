/*
 * gmEvalProject.js — 商用密码应用安全性评估项目制闭环工作流纯核心内核。
 *
 * 契约与标准依据：
 *   - schemaVersion: 1
 *   - ruleVersion  : "GB/T 39786-2021 + GM/T 0115-2021 (local-v1)"
 *   - 适用标准目录 : GB/T 39786-2021、GB/T 43206-2023（原 GM/T 0115-2021）、GB/T 43207-2023、
 *                    GB/T 32918-2016、GB/T 32905-2016、GB/T 32907-2016、GB/T 38635-2020、
 *                    GM/T 0005-2021、GM/T 0009-2023、GM/T 0010-2023、GM/T 0015-2023、
 *                    GM/T 0022-2023、GM/T 0024-2023、GM/T 0028-2024、GM/T 0031-2025、GM/T 0033-2023、GB/T 38540-2020
 *
 * 架构红线：
 *   - 100% 纯函数、零 DOM/window/UI/i18n/网络/持久化/随机源依赖，可 Node 直测。
 *   - 严格区分 6 种工作单状态（untested / missing_evidence / not_applicable / non_compliant / partial / compliant），
 *     严禁将 untested 或 missing_evidence 自动计为符合。
 *   - 严格分离工具实跑结果（toolResult）与人工复核结论（manualReview）。
 *   - 敏感材料（私钥 PEM、私钥标量、口令、种子等）自动识别并强制脱敏，默认绝不明文落盘或导出。
 */

import { sha256HexBytes } from "./smModuleGate.js";
import {
  GB39786_DOMAINS,
  evaluateGmAssessment,
  getGmEvalPreset,
  getGmEvalTemplate,
  importGmEvalJson,
} from "./gmEvalScoring.js";

const TE = new TextEncoder();
const TD_UTF8 = new TextDecoder("utf-8", { fatal: false });

export const GM_PROJECT_SCHEMA_VERSION = 1;
export const GM_PROJECT_EXPORT_VERSION = 1;
export const GM_PROJECT_RULE_VERSION = "GB/T 39786-2021 + GM/T 0115-2021 (local-v1)";

export const GM_PROJECT_DISCLAIMER_ZH =
  "本报告为本地离线工程辅助核查记录，不构成法定商用密码应用安全性评估机构出具的正式测评报告或合规认定。";
export const GM_PROJECT_DISCLAIMER_EN =
  "This report is a local offline engineering verification record and does not constitute a formal assessment report or statutory compliance determination issued by an accredited commercial cryptography evaluation body.";

export const GM_APPLICABLE_STANDARDS = Object.freeze([
  Object.freeze({ code: "GB/T 39786-2021", nameZh: "信息系统密码应用基本要求", nameEn: "Baseline Requirements for Information System Cryptography" }),
  Object.freeze({ code: "GB/T 43206-2023", nameZh: "信息系统密码应用测评要求（原 GM/T 0115-2021）", nameEn: "Assessment Requirements for Information System Cryptography (ex GM/T 0115-2021)" }),
  Object.freeze({ code: "GB/T 43207-2023", nameZh: "信息系统密码应用设计指南", nameEn: "Design Guide for Information System Cryptography" }),
  Object.freeze({ code: "GB/T 32918-2016", nameZh: "SM2 椭圆曲线公钥密码算法", nameEn: "SM2 Elliptic Curve Public Key Cryptography" }),
  Object.freeze({ code: "GB/T 32905-2016", nameZh: "SM3 密码杂凑算法", nameEn: "SM3 Cryptographic Hash Algorithm" }),
  Object.freeze({ code: "GB/T 32907-2016", nameZh: "SM4 分组密码算法", nameEn: "SM4 Block Cipher Algorithm" }),
  Object.freeze({ code: "GB/T 38635-2020", nameZh: "SM9 标识密码算法", nameEn: "SM9 Identity-Based Cryptographic Algorithms" }),
  Object.freeze({ code: "GM/T 0005-2021", nameZh: "随机性检测规范", nameEn: "Randomness Test Specification" }),
  Object.freeze({ code: "GM/T 0009-2023", nameZh: "SM2 密码算法使用规范", nameEn: "SM2 Cryptographic Algorithm Application Specification" }),
  Object.freeze({ code: "GM/T 0010-2023", nameZh: "SM2 密码算法加密签名消息语法规范", nameEn: "SM2 Cryptographic Message Syntax Specification" }),
  Object.freeze({ code: "GM/T 0015-2023", nameZh: "数字证书格式", nameEn: "Digital Certificate Format (SM2)" }),
  Object.freeze({ code: "GM/T 0022-2023", nameZh: "IPSec VPN 技术规范", nameEn: "IPSec VPN Technical Specification" }),
  Object.freeze({ code: "GM/T 0024-2023", nameZh: "SSL VPN 技术规范", nameEn: "SSL VPN Technical Specification (TLCP)" }),
  Object.freeze({ code: "GM/T 0028-2024", nameZh: "密码模块安全要求", nameEn: "Security Requirements for Cryptographic Modules" }),
  Object.freeze({ code: "GM/T 0031-2025", nameZh: "安全电子签章密码技术规范（代替 0031-2014）", nameEn: "Secure Electronic Seal Cryptographic Specification (supersedes 0031-2014)" }),
  Object.freeze({ code: "GM/T 0033-2023", nameZh: "时间戳接口规范", nameEn: "Time-Stamp Interface Specification" }),
  Object.freeze({ code: "GB/T 38540-2020", nameZh: "安全电子签章密码技术规范（v4）", nameEn: "Secure Electronic Seal Technical Specification (v4)" }),
]);

const STANDARD_CODE_SET = new Set([
  ...GM_APPLICABLE_STANDARDS.map((s) => s.code),
  // 向后兼容历史导出工程中的旧标准号
  "GM/T 0115-2021",
  "GM/T 0015-2021",
  "GM/T 0031-2014",
]);

export const WORKSHEET_CATEGORIES = Object.freeze([
  Object.freeze({
    id: "algo_vector",
    nameZh: "算法标准向量核对",
    nameEn: "Algorithm Standard Vectors",
    tools: Object.freeze(["sm2Sign", "sm3", "sm4", "sm9Sign"]),
    defaultClause: "GB/T 32918 / 32905 / 32907",
  }),
  Object.freeze({
    id: "rng_selftest",
    nameZh: "随机质量与模块自检",
    nameEn: "Randomness & Module Self-Test",
    tools: Object.freeze(["gmt0005", "smModuleSelfTest"]),
    defaultClause: "GM/T 0005-2021 / GM/T 0028-2024",
  }),
  Object.freeze({
    id: "cert_seal",
    nameZh: "证书、ASN.1 与电子签章验证",
    nameEn: "Cert, ASN.1 & Electronic Seals",
    tools: Object.freeze(["certComplianceCheck", "asn1Parse", "ofdSealVerify"]),
    defaultClause: "GM/T 0015-2023 / GB/T 38540-2020",
  }),
  Object.freeze({
    id: "protocol_eval",
    nameZh: "协议合规与密评指标核对",
    nameEn: "Protocol & GB/T 43206 Indicators",
    tools: Object.freeze(["gmEvalScore", "cmsVerify", "ocspParse"]),
    defaultClause: "GB/T 39786-2021 / GB/T 43206-2023",
  }),
]);

const CATEGORY_SET = new Set(WORKSHEET_CATEGORIES.map((c) => c.id));

export const WORKSHEET_STATUSES = Object.freeze([
  Object.freeze({ id: "untested", labelZh: "未测", labelEn: "Untested", countsAsCompliant: false }),
  Object.freeze({ id: "missing_evidence", labelZh: "缺证", labelEn: "Missing Evidence", countsAsCompliant: false }),
  Object.freeze({ id: "not_applicable", labelZh: "不适用", labelEn: "Not Applicable", countsAsCompliant: false }),
  Object.freeze({ id: "non_compliant", labelZh: "不符合", labelEn: "Non-Compliant", countsAsCompliant: false }),
  Object.freeze({ id: "partial", labelZh: "部分符合", labelEn: "Partially Compliant", countsAsCompliant: false }),
  Object.freeze({ id: "compliant", labelZh: "符合", labelEn: "Compliant", countsAsCompliant: true }),
]);

const STATUS_SET = new Set(WORKSHEET_STATUSES.map((s) => s.id));
const STATUS_MAP = new Map(WORKSHEET_STATUSES.map((s) => [s.id, s]));

export const EVIDENCE_KINDS = Object.freeze([
  Object.freeze({ id: "cert", labelZh: "数字证书", labelEn: "Certificate" }),
  Object.freeze({ id: "seal", labelZh: "电子签章", labelEn: "Electronic Seal" }),
  Object.freeze({ id: "rng_sample", labelZh: "随机样本", labelEn: "RNG Sample" }),
  Object.freeze({ id: "asn1", labelZh: "ASN.1 / DER 报文", labelEn: "ASN.1 / DER" }),
  Object.freeze({ id: "vector", labelZh: "算法向量", labelEn: "Test Vector" }),
  Object.freeze({ id: "config", labelZh: "配置/核查记录", labelEn: "Config / Record" }),
  Object.freeze({ id: "note", labelZh: "人工访谈/核查说明", labelEn: "Review Note" }),
]);

const EVIDENCE_KIND_SET = new Set(EVIDENCE_KINDS.map((k) => k.id));

export const ASSET_TYPES = Object.freeze([
  Object.freeze({ id: "cert", labelZh: "证书 / CA 体系", labelEn: "Certificate / PKI" }),
  Object.freeze({ id: "gateway", labelZh: "密码网关 / SSL VPN", labelEn: "Crypto Gateway / VPN" }),
  Object.freeze({ id: "application", labelZh: "业务应用系统", labelEn: "Application System" }),
  Object.freeze({ id: "crypto_module", labelZh: "软件/硬件密码模块", labelEn: "Crypto Module" }),
  Object.freeze({ id: "seal", labelZh: "电子签章系统", labelEn: "Electronic Seal" }),
  Object.freeze({ id: "device", labelZh: "主机 / 安全设备", labelEn: "Host / Device" }),
  Object.freeze({ id: "key_system", labelZh: "密钥管理系统", labelEn: "Key Management" }),
  Object.freeze({ id: "other", labelZh: "其他对象", labelEn: "Other" }),
]);

const ASSET_TYPE_SET = new Set(ASSET_TYPES.map((a) => a.id));
const DOMAIN_ID_SET = new Set(GB39786_DOMAINS.map((d) => d.id));

const SOURCE_ORIGINS = new Set(["local_upload", "pasted_synthetic", "tool_output"]);

let _idSeq = 1;
function nextLocalId(prefix) {
  const ts = Date.now().toString(36);
  const seq = (_idSeq++).toString(36).padStart(3, "0");
  return `${prefix}-${ts}-${seq}`;
}

function nowIso() {
  return new Date().toISOString();
}

function todayIso() {
  return nowIso().slice(0, 10);
}

function cloneJson(v) {
  return JSON.parse(JSON.stringify(v));
}

function canonicalize(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  const out = {};
  for (const k of Object.keys(value).sort()) {
    if (value[k] !== undefined) out[k] = canonicalize(value[k]);
  }
  return out;
}

export function computeBytesSha256(bytes) {
  const u8 = bytes instanceof Uint8Array
    ? bytes
    : bytes instanceof ArrayBuffer
      ? new Uint8Array(bytes)
      : ArrayBuffer.isView(bytes)
        ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        : TE.encode(String(bytes ?? ""));
  return sha256HexBytes(u8);
}

export function computeTextSha256(text) {
  return sha256HexBytes(TE.encode(String(text ?? "")));
}

// ============================================================
// Sensitive Material Detection & Forced Redaction
// ============================================================

const SENSITIVE_PATTERNS = [
  {
    code: "PEM_PRIVATE_KEY",
    re: /-----BEGIN\s+[A-Z0-9 ._-]*PRIVATE KEY-----/i,
    reason: "检测到 PEM 私钥块（PRIVATE KEY）",
  },
  {
    code: "PGP_PRIVATE_KEY",
    re: /-----BEGIN\s+PGP PRIVATE KEY BLOCK-----/i,
    reason: "检测到 PGP 私钥块",
  },
  {
    code: "PRIVATE_KEY_FIELD",
    re: /(?:^|[\s,{;"'])(?:privKey|privateKey|private_key|priv_key|masterPriv|userPriv|secretKey|secret_key|dA|d_A|d1|d2)\s*[:=]\s*["']?[0-9a-fA-F]{16,}/i,
    reason: "检测到明文私钥字段或十六进制私钥标量",
  },
  {
    code: "PRIVATE_X_OUTPUT",
    re: /Private\s+[xd]\s*[:=]\s*[0-9a-fA-F]{16,}/i,
    reason: "检测到明文 Private Key 标量输出",
  },
  {
    code: "PASSWORD_CREDENTIAL",
    re: /(?:^|[\s,{;"'])(?:password|passwd|passphrase|pin_code|pinCode|secret_token|api_secret|mnemonic|seed_phrase)\s*[:=]\s*["']?(?!\[REDACTED_)[^\s"',;}]{4,}/i,
    reason: "检测到口令、PIN 或助记词字段",
  },
];

export function detectSensitiveMaterial(text) {
  const raw = String(text ?? "");
  if (!raw) return { detected: false, codes: [], reasons: [] };
  const codes = [];
  const reasons = [];
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.re.test(raw)) {
      codes.push(rule.code);
      reasons.push(rule.reason);
    }
  }
  return { detected: codes.length > 0, codes, reasons };
}

export function redactSensitiveText(text, maxLen = 600) {
  let out = String(text ?? "");
  // Redact full PEM private key blocks (even truncated ones)
  out = out.replace(
    /-----BEGIN\s+([A-Z0-9 ._-]*PRIVATE KEY(?:\s+BLOCK)?)-----[\s\S]*?(?:-----END\s+\1-----|$)/gi,
    "[REDACTED_PRIVATE_KEY_PEM]"
  );
  // Redact secret key/value fields
  out = out.replace(
    /((?:^|[\s,{;"'])(?:privKey|privateKey|private_key|priv_key|masterPriv|userPriv|secretKey|secret_key|dA|d_A|d1|d2|password|passwd|passphrase|pin_code|pinCode|secret_token|api_secret|mnemonic|seed_phrase)\s*[:=]\s*["']?)[^\s"',;}]{4,}/gi,
    "$1[REDACTED_SENSITIVE_VALUE]"
  );
  // Redact Private x / Private d lines
  out = out.replace(/(Private\s+[xd]\s*[:=]\s*)[0-9a-fA-F]{16,}/gi, "$1[REDACTED_PRIVATE_SCALAR]");

  if (maxLen > 0 && out.length > maxLen) {
    out = out.slice(0, maxLen) + "… [truncated]";
  }
  return out;
}

function sanitizeProjectCopy(project) {
  const copy = cloneJson(project);
  copy.notes = redactSensitiveText(copy.notes || "", 4000);
  if (Array.isArray(copy.targets)) {
    for (const t of copy.targets) {
      t.description = redactSensitiveText(t.description || "", 1000);
    }
  }
  if (Array.isArray(copy.evidences)) {
    for (const ev of copy.evidences) {
      // Strip any accidental raw payload properties
      delete ev.rawContent;
      delete ev.rawBytes;
      const scan = detectSensitiveMaterial(ev.excerpt || "");
      if (scan.detected) ev.sensitiveDetected = true;
      ev.excerpt = redactSensitiveText(ev.excerpt || "", 600);
    }
  }
  if (Array.isArray(copy.worksheets)) {
    for (const ws of copy.worksheets) {
      ws.notes = redactSensitiveText(ws.notes || "", 2000);
      if (ws.toolResult && typeof ws.toolResult.summary === "string") {
        ws.toolResult.summary = redactSensitiveText(ws.toolResult.summary, 1200);
      }
      if (ws.manualReview && typeof ws.manualReview.rationale === "string") {
        ws.manualReview.rationale = redactSensitiveText(ws.manualReview.rationale, 2000);
      }
    }
  }
  return copy;
}

// ============================================================
// Project Creation & Starter Worksheets
// ============================================================

function assertSecurityLevel(level) {
  const n = Number(level);
  if (!Number.isInteger(n) || n < 1 || n > 4) {
    throw new RangeError(`安全保护等级必须为 1–4 整数（当前收到: ${String(level)}）`);
  }
  return n;
}

function makeStarterWorksheets() {
  return [
    {
      id: "ws-algo-1",
      category: "algo_vector",
      title: "国密核心算法标准向量核对（SM2 / SM3 / SM4）",
      targetId: "",
      clauseRef: "GB/T 32918 / GB/T 32905 / GB/T 32907",
      indicatorId: "",
      status: "untested",
      evidenceIds: [],
      toolResult: null,
      manualReview: null,
      notes: "",
    },
    {
      id: "ws-rng-1",
      category: "rng_selftest",
      title: "随机性统计检测与商密模块上电自检核查",
      targetId: "",
      clauseRef: "GM/T 0005-2021 / GM/T 0028-2024",
      indicatorId: "dev_auth",
      status: "untested",
      evidenceIds: [],
      toolResult: null,
      manualReview: null,
      notes: "",
    },
    {
      id: "ws-cert-1",
      category: "cert_seal",
      title: "数字证书规范性、ASN.1 结构与电子签章离线验证",
      targetId: "",
      clauseRef: "GM/T 0015-2023 / GB/T 38540-2020",
      indicatorId: "app_non_repudiation",
      status: "untested",
      evidenceIds: [],
      toolResult: null,
      manualReview: null,
      notes: "",
    },
    {
      id: "ws-proto-1",
      category: "protocol_eval",
      title: "通信与数据保护协议及 8 层面密评指标核对",
      targetId: "",
      clauseRef: "GB/T 39786-2021 §8.2 / §8.4",
      indicatorId: "net_auth",
      status: "untested",
      evidenceIds: [],
      toolResult: null,
      manualReview: null,
      notes: "",
    },
  ];
}

export function createGmEvalProject(opts = {}) {
  const securityLevel = assertSecurityLevel(opts.securityLevel ?? 3);
  const standards = Array.isArray(opts.applicableStandards) && opts.applicableStandards.length
    ? [...new Set(opts.applicableStandards.map((s) => String(s).trim()).filter(Boolean))]
    : ["GB/T 39786-2021", "GB/T 43206-2023", "GB/T 32918-2016", "GB/T 32905-2016", "GB/T 32907-2016", "GM/T 0015-2023", "GM/T 0028-2024"];

  const createdAt = opts.createdAt || nowIso();
  return {
    schemaVersion: GM_PROJECT_SCHEMA_VERSION,
    ruleVersion: GM_PROJECT_RULE_VERSION,
    projectId: String(opts.projectId || nextLocalId("gmproj")),
    name: String(opts.name || "新建密评核查项目").trim(),
    systemName: String(opts.systemName || "").trim(),
    securityLevel,
    applicableStandards: standards,
    assessor: String(opts.assessor || "").trim(),
    assessmentDate: String(opts.assessmentDate || todayIso()).trim(),
    notes: redactSensitiveText(opts.notes || "", 4000),
    disclaimer: GM_PROJECT_DISCLAIMER_ZH,
    createdAt,
    updatedAt: createdAt,
    targets: Array.isArray(opts.targets) ? cloneJson(opts.targets) : [],
    evidences: Array.isArray(opts.evidences) ? cloneJson(opts.evidences) : [],
    worksheets: Array.isArray(opts.worksheets)
      ? cloneJson(opts.worksheets)
      : (opts.withStarterWorksheets === false ? [] : makeStarterWorksheets()),
    gmEvalData: opts.gmEvalData ? importGmEvalJson(typeof opts.gmEvalData === "string" ? opts.gmEvalData : JSON.stringify(opts.gmEvalData)) : getGmEvalTemplate(securityLevel, { preset: "blank" }),
  };
}

// ============================================================
// Targets CRUD with Duplicate & Orphan Protection
// ============================================================

export function addProjectTarget(project, input = {}) {
  const name = String(input.name || "").trim();
  if (!name) throw new Error("测评对象名称不能为空");
  const domain = String(input.domain || "application").trim();
  if (!DOMAIN_ID_SET.has(domain)) {
    throw new RangeError(`测评对象安全层面非法：${domain}`);
  }
  const assetType = String(input.assetType || "application").trim();
  if (!ASSET_TYPE_SET.has(assetType)) {
    throw new RangeError(`测评对象资产类别非法：${assetType}`);
  }
  const id = String(input.id || nextLocalId("tgt")).trim();
  if (!id) throw new Error("测评对象 ID 不能为空");
  if (project.targets.some((t) => t.id === id)) {
    throw new Error(`测评对象 ID 重复：${id}`);
  }
  if (project.targets.some((t) => t.name.toLowerCase() === name.toLowerCase() && t.domain === domain)) {
    throw new Error(`同一安全层面下已存在同名测评对象：${name}`);
  }
  const record = {
    id,
    name,
    domain,
    assetType,
    description: redactSensitiveText(input.description || "", 1000),
  };
  project.targets.push(record);
  project.updatedAt = nowIso();
  return record;
}

export function updateProjectTarget(project, targetId, patch = {}) {
  const target = project.targets.find((t) => t.id === targetId);
  if (!target) throw new Error(`未找到测评对象：${targetId}`);
  const nextName = patch.name !== undefined ? String(patch.name).trim() : target.name;
  const nextDomain = patch.domain !== undefined ? String(patch.domain).trim() : target.domain;
  const nextAssetType = patch.assetType !== undefined ? String(patch.assetType).trim() : target.assetType;
  if (!nextName) throw new Error("测评对象名称不能为空");
  if (!DOMAIN_ID_SET.has(nextDomain)) throw new RangeError(`安全层面非法：${nextDomain}`);
  if (!ASSET_TYPE_SET.has(nextAssetType)) throw new RangeError(`资产类别非法：${nextAssetType}`);
  if (project.targets.some((t) => t.id !== targetId && t.name.toLowerCase() === nextName.toLowerCase() && t.domain === nextDomain)) {
    throw new Error(`同一安全层面下已存在同名测评对象：${nextName}`);
  }
  target.name = nextName;
  target.domain = nextDomain;
  target.assetType = nextAssetType;
  if (patch.description !== undefined) {
    target.description = redactSensitiveText(patch.description, 1000);
  }
  project.updatedAt = nowIso();
  return target;
}

export function removeProjectTarget(project, targetId, { cascade = false } = {}) {
  const idx = project.targets.findIndex((t) => t.id === targetId);
  if (idx < 0) throw new Error(`未找到测评对象：${targetId}`);
  const linkedWs = project.worksheets.filter((w) => w.targetId === targetId);
  const linkedEv = project.evidences.filter((e) => e.targetId === targetId);
  if ((linkedWs.length > 0 || linkedEv.length > 0) && !cascade) {
    throw new Error(
      `拒绝删除测评对象 ${targetId}：仍被 ${linkedWs.length} 条工作单（${linkedWs.map((w) => w.id).join(", ")}）` +
      `与 ${linkedEv.length} 条证据（${linkedEv.map((e) => e.id).join(", ")}）引用；请先解除关联或启用 cascade 清理`
    );
  }
  if (cascade) {
    for (const w of linkedWs) w.targetId = "";
    for (const e of linkedEv) e.targetId = "";
  }
  const [removed] = project.targets.splice(idx, 1);
  project.updatedAt = nowIso();
  return { removed, unlinkedWorksheets: linkedWs.length, unlinkedEvidences: linkedEv.length };
}

// ============================================================
// Controlled Evidences (SHA-256 + Automatic Secret Redaction)
// ============================================================

export function addProjectEvidence(project, input = {}) {
  const title = String(input.title || input.fileName || "").trim();
  if (!title) throw new Error("证据标题不能为空");
  const kind = String(input.kind || "note").trim();
  if (!EVIDENCE_KIND_SET.has(kind)) throw new RangeError(`未知证据类型：${kind}`);
  const targetId = String(input.targetId || "").trim();
  if (targetId && !project.targets.some((t) => t.id === targetId)) {
    throw new Error(`证据关联的测评对象不存在：${targetId}`);
  }
  const sourceOrigin = SOURCE_ORIGINS.has(input.sourceOrigin) ? input.sourceOrigin : "pasted_synthetic";

  // Extract bytes & text for SHA-256 and sensitivity inspection
  let bytes;
  let textForScan = "";
  if (input.bytes instanceof Uint8Array || input.bytes instanceof ArrayBuffer || ArrayBuffer.isView(input.bytes)) {
    bytes = input.bytes instanceof Uint8Array
      ? input.bytes
      : input.bytes instanceof ArrayBuffer
        ? new Uint8Array(input.bytes)
        : new Uint8Array(input.bytes.buffer, input.bytes.byteOffset, input.bytes.byteLength);
    textForScan = TD_UTF8.decode(bytes.subarray(0, Math.min(bytes.length, 65536)));
  } else {
    const rawStr = String(input.content ?? input.text ?? input.excerpt ?? "");
    bytes = TE.encode(rawStr);
    textForScan = rawStr;
  }

  if (bytes.length === 0) {
    throw new Error("证据内容为空（0 字节），拒绝录入空证据");
  }

  const sha256 = sha256HexBytes(bytes);
  const scan = detectSensitiveMaterial(textForScan);
  const id = String(input.id || nextLocalId("ev")).trim();
  if (project.evidences.some((e) => e.id === id)) {
    throw new Error(`证据 ID 重复：${id}`);
  }

  // Always redact excerpt; never persist raw private key or password content
  const baseExcerpt = input.excerpt != null ? String(input.excerpt) : textForScan;
  const excerpt = redactSensitiveText(baseExcerpt, 600);

  const record = {
    id,
    title,
    kind,
    targetId,
    clauseRef: String(input.clauseRef || "").trim(),
    fileName: String(input.fileName || "").trim(),
    byteLength: bytes.length,
    sha256,
    sourceOrigin,
    excerpt,
    sensitiveDetected: scan.detected,
    sensitiveReasons: scan.reasons,
    corrupt: Boolean(input.corrupt),
    addedAt: input.addedAt || nowIso(),
  };
  project.evidences.push(record);
  project.updatedAt = nowIso();
  return record;
}

export function removeProjectEvidence(project, evidenceId, { cascade = false } = {}) {
  const idx = project.evidences.findIndex((e) => e.id === evidenceId);
  if (idx < 0) throw new Error(`未找到证据：${evidenceId}`);
  const linkedWs = project.worksheets.filter(
    (w) => (w.evidenceIds || []).includes(evidenceId) || w.toolResult?.evidenceId === evidenceId
  );
  if (linkedWs.length > 0 && !cascade) {
    throw new Error(
      `拒绝删除证据 ${evidenceId}：仍被 ${linkedWs.length} 条工作单（${linkedWs.map((w) => w.id).join(", ")}）引用；请先解除关联或启用 cascade`
    );
  }
  if (cascade) {
    for (const w of linkedWs) {
      w.evidenceIds = (w.evidenceIds || []).filter((id) => id !== evidenceId);
      if (w.toolResult?.evidenceId === evidenceId) w.toolResult.evidenceId = "";
    }
  }
  const [removed] = project.evidences.splice(idx, 1);
  project.updatedAt = nowIso();
  return { removed, unlinkedWorksheets: linkedWs.length };
}

// ============================================================
// Worksheets, Tool Findings & Manual Review Separation
// ============================================================

export function addProjectWorksheet(project, input = {}) {
  const category = String(input.category || "cert_seal").trim();
  if (!CATEGORY_SET.has(category)) throw new RangeError(`未知工作单类别：${category}`);
  const title = String(input.title || "").trim();
  if (!title) throw new Error("工作单标题不能为空");
  const status = String(input.status || "untested").trim();
  if (!STATUS_SET.has(status)) throw new RangeError(`未知工作单状态：${status}`);

  const targetId = String(input.targetId || "").trim();
  if (targetId && !project.targets.some((t) => t.id === targetId)) {
    throw new Error(`工作单关联的测评对象不存在：${targetId}`);
  }
  const evidenceIds = [...new Set((Array.isArray(input.evidenceIds) ? input.evidenceIds : []).map((x) => String(x).trim()).filter(Boolean))];
  for (const eid of evidenceIds) {
    if (!project.evidences.some((e) => e.id === eid)) {
      throw new Error(`工作单关联的证据不存在：${eid}`);
    }
  }
  const id = String(input.id || nextLocalId("ws")).trim();
  if (project.worksheets.some((w) => w.id === id)) {
    throw new Error(`工作单 ID 重复：${id}`);
  }

  const ws = {
    id,
    category,
    title,
    targetId,
    clauseRef: String(input.clauseRef || "").trim(),
    indicatorId: String(input.indicatorId || "").trim(),
    status,
    evidenceIds,
    toolResult: null,
    manualReview: null,
    notes: redactSensitiveText(input.notes || "", 2000),
  };
  project.worksheets.push(ws);
  project.updatedAt = nowIso();
  return ws;
}

export function updateProjectWorksheet(project, wsId, patch = {}) {
  const ws = project.worksheets.find((w) => w.id === wsId);
  if (!ws) throw new Error(`未找到工作单：${wsId}`);
  if (patch.category !== undefined) {
    if (!CATEGORY_SET.has(patch.category)) throw new RangeError(`未知工作单类别：${patch.category}`);
    ws.category = patch.category;
  }
  if (patch.title !== undefined) {
    const t = String(patch.title).trim();
    if (!t) throw new Error("工作单标题不能为空");
    ws.title = t;
  }
  if (patch.status !== undefined) {
    if (!STATUS_SET.has(patch.status)) throw new RangeError(`未知工作单状态：${patch.status}`);
    ws.status = patch.status;
  }
  if (patch.targetId !== undefined) {
    const tid = String(patch.targetId || "").trim();
    if (tid && !project.targets.some((t) => t.id === tid)) {
      throw new Error(`关联测评对象不存在：${tid}`);
    }
    ws.targetId = tid;
  }
  if (patch.evidenceIds !== undefined) {
    const eids = [...new Set((Array.isArray(patch.evidenceIds) ? patch.evidenceIds : []).map((x) => String(x).trim()).filter(Boolean))];
    for (const eid of eids) {
      if (!project.evidences.some((e) => e.id === eid)) {
        throw new Error(`关联证据不存在：${eid}`);
      }
    }
    ws.evidenceIds = eids;
  }
  if (patch.clauseRef !== undefined) ws.clauseRef = String(patch.clauseRef || "").trim();
  if (patch.indicatorId !== undefined) ws.indicatorId = String(patch.indicatorId || "").trim();
  if (patch.notes !== undefined) ws.notes = redactSensitiveText(patch.notes || "", 2000);
  project.updatedAt = nowIso();
  return ws;
}

export function removeProjectWorksheet(project, wsId) {
  const idx = project.worksheets.findIndex((w) => w.id === wsId);
  if (idx < 0) throw new Error(`未找到工作单：${wsId}`);
  const [removed] = project.worksheets.splice(idx, 1);
  project.updatedAt = nowIso();
  return removed;
}

/**
 * Record structured local tool output onto a worksheet.
 * Keeps toolResult strictly distinct from manualReview, and never marks untested/missing_evidence as compliant without evidence.
 */
export function recordWorksheetToolResult(project, wsId, result = {}) {
  const ws = project.worksheets.find((w) => w.id === wsId);
  if (!ws) throw new Error(`未找到工作单：${wsId}`);
  const toolId = String(result.toolId || "").trim();
  if (!toolId) throw new Error("toolId 不能为空");
  const verdict = String(result.verdict || "INFO").toUpperCase();
  if (!["PASS", "WARN", "FAIL", "INFO", "ERROR"].includes(verdict)) {
    throw new RangeError(`工具结论 verdict 非法：${verdict}`);
  }
  const evidenceId = String(result.evidenceId || "").trim();
  if (evidenceId) {
    if (!project.evidences.some((e) => e.id === evidenceId)) {
      throw new Error(`工具记录引用的证据不存在：${evidenceId}`);
    }
    if (!ws.evidenceIds.includes(evidenceId)) ws.evidenceIds.push(evidenceId);
  }

  ws.toolResult = {
    toolId,
    ranAt: result.ranAt || nowIso(),
    verdict,
    summary: redactSensitiveText(result.summary || "", 1200),
    evidenceId,
    paramsSummary: redactSensitiveText(result.paramsSummary || "", 400),
  };

  // Update status conservatively if not already confirmed by manualReview (or if explicitly requested)
  if (result.updateStatus !== false && ws.status !== "not_applicable") {
    if (verdict === "FAIL" || verdict === "ERROR") {
      ws.status = "non_compliant";
    } else if (verdict === "WARN") {
      ws.status = "partial";
    } else if (verdict === "PASS") {
      ws.status = ws.evidenceIds.length > 0 ? "compliant" : "missing_evidence";
    }
  }
  project.updatedAt = nowIso();
  return ws;
}

/**
 * Record explicit human assessor review conclusion on a worksheet.
 * Stored independently from toolResult.
 */
export function recordWorksheetManualReview(project, wsId, review = {}) {
  const ws = project.worksheets.find((w) => w.id === wsId);
  if (!ws) throw new Error(`未找到工作单：${wsId}`);
  const conclusion = String(review.conclusion || "").trim();
  if (!STATUS_SET.has(conclusion)) {
    throw new RangeError(`人工复核结论非法：${conclusion}`);
  }
  const reviewer = String(review.reviewer || project.assessor || "").trim();
  const rationale = redactSensitiveText(review.rationale || "", 2000);
  ws.manualReview = {
    reviewer,
    conclusion,
    rationale,
    confirmedAt: review.confirmedAt || nowIso(),
  };
  ws.status = conclusion;
  project.updatedAt = nowIso();
  return ws;
}

// ============================================================
// Integrity Validation & Summary
// ============================================================

export function validateProjectIntegrity(project) {
  const errors = [];
  const warnings = [];
  if (!project || typeof project !== "object") {
    return { ok: false, errors: ["项目对象为空或结构非法"], warnings };
  }
  if (project.schemaVersion !== GM_PROJECT_SCHEMA_VERSION) {
    errors.push(`schemaVersion 非法：期望 ${GM_PROJECT_SCHEMA_VERSION}，实际 ${String(project.schemaVersion)}`);
  }
  if (!String(project.projectId || "").trim()) errors.push("缺少 projectId");
  if (!String(project.name || "").trim()) errors.push("缺少项目名称 name");
  if (![1, 2, 3, 4].includes(Number(project.securityLevel))) {
    errors.push(`安全保护等级 securityLevel 非法：${String(project.securityLevel)}`);
  }

  const targetIds = new Set();
  for (const t of project.targets || []) {
    if (!t || !String(t.id || "").trim()) {
      errors.push("存在缺少 id 的测评对象");
      continue;
    }
    if (targetIds.has(t.id)) errors.push(`测评对象 ID 重复：${t.id}`);
    targetIds.add(t.id);
    if (!DOMAIN_ID_SET.has(t.domain)) errors.push(`测评对象 ${t.id} 层面非法：${t.domain}`);
  }

  const evidenceIds = new Set();
  for (const ev of project.evidences || []) {
    if (!ev || !String(ev.id || "").trim()) {
      errors.push("存在缺少 id 的证据");
      continue;
    }
    if (evidenceIds.has(ev.id)) errors.push(`证据 ID 重复：${ev.id}`);
    evidenceIds.add(ev.id);
    if (ev.targetId && !targetIds.has(ev.targetId)) {
      errors.push(`证据 ${ev.id} 引用了不存在的测评对象（孤链）：${ev.targetId}`);
    }
    if (!Number.isFinite(ev.byteLength) || ev.byteLength <= 0) {
      errors.push(`证据 ${ev.id} 字节长度为 0 或非法（空证据）`);
    }
    if (!/^[0-9a-f]{64}$/i.test(String(ev.sha256 || ""))) {
      errors.push(`证据 ${ev.id} 缺少有效的 SHA-256 指纹`);
    }
    if (ev.corrupt) {
      warnings.push(`证据 ${ev.id} (${ev.title}) 标记为损坏或解析不完整`);
    }
    if (detectSensitiveMaterial(ev.excerpt || "").detected) {
      errors.push(`证据 ${ev.id} 摘要中检测到未脱敏敏感凭据`);
    }
  }

  const wsIds = new Set();
  for (const ws of project.worksheets || []) {
    if (!ws || !String(ws.id || "").trim()) {
      errors.push("存在缺少 id 的工作单");
      continue;
    }
    if (wsIds.has(ws.id)) errors.push(`工作单 ID 重复：${ws.id}`);
    wsIds.add(ws.id);
    if (!CATEGORY_SET.has(ws.category)) errors.push(`工作单 ${ws.id} 类别非法：${ws.category}`);
    if (!STATUS_SET.has(ws.status)) errors.push(`工作单 ${ws.id} 状态非法：${ws.status}`);
    if (ws.targetId && !targetIds.has(ws.targetId)) {
      errors.push(`工作单 ${ws.id} 引用了不存在的测评对象（孤链）：${ws.targetId}`);
    }
    for (const eid of ws.evidenceIds || []) {
      if (!evidenceIds.has(eid)) {
        errors.push(`工作单 ${ws.id} 引用了不存在的证据（孤链）：${eid}`);
      }
    }
    if (ws.toolResult?.evidenceId && !evidenceIds.has(ws.toolResult.evidenceId)) {
      errors.push(`工作单 ${ws.id} 工具记录引用了不存在的证据（孤链）：${ws.toolResult.evidenceId}`);
    }
    if (ws.status === "compliant" && (!ws.evidenceIds || ws.evidenceIds.length === 0) && !ws.toolResult) {
      warnings.push(`工作单 ${ws.id}（${ws.title}）结论为「符合」但尚未关联工具记录或证据`);
    }
    if (ws.manualReview && !STATUS_SET.has(ws.manualReview.conclusion)) {
      errors.push(`工作单 ${ws.id} 人工复核结论非法：${ws.manualReview.conclusion}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function summarizeProject(project) {
  const integrity = validateProjectIntegrity(project);
  const statusCounts = {
    untested: 0,
    missing_evidence: 0,
    not_applicable: 0,
    non_compliant: 0,
    partial: 0,
    compliant: 0,
  };
  const categoryBreakdown = Object.fromEntries(
    WORKSHEET_CATEGORIES.map((c) => [
      c.id,
      { total: 0, compliant: 0, partial: 0, non_compliant: 0, missing_evidence: 0, untested: 0, not_applicable: 0 },
    ])
  );

  let withEvidenceCount = 0;
  let withToolResultCount = 0;
  let manualConfirmedCount = 0;

  const worksheets = project.worksheets || [];
  for (const ws of worksheets) {
    if (ws.status in statusCounts) statusCounts[ws.status]++;
    if (ws.category in categoryBreakdown) {
      categoryBreakdown[ws.category].total++;
      if (ws.status in categoryBreakdown[ws.category]) {
        categoryBreakdown[ws.category][ws.status]++;
      }
    }
    if (Array.isArray(ws.evidenceIds) && ws.evidenceIds.length > 0) withEvidenceCount++;
    if (ws.toolResult) withToolResultCount++;
    if (ws.manualReview && ws.manualReview.confirmedAt) manualConfirmedCount++;
  }

  const totalWorksheets = worksheets.length;
  const applicableWorksheets = totalWorksheets - statusCounts.not_applicable;
  // Strictly: untested & missing_evidence NEVER count as tested or compliant!
  const testedCount = statusCounts.compliant + statusCounts.partial + statusCounts.non_compliant;
  const complianceRate = applicableWorksheets > 0
    ? Number(((statusCounts.compliant / applicableWorksheets) * 100).toFixed(1))
    : 0;
  const evidenceCoverageRate = applicableWorksheets > 0
    ? Number(((Math.min(withEvidenceCount, applicableWorksheets) / applicableWorksheets) * 100).toFixed(1))
    : 0;
  const manualConfirmationRate = totalWorksheets > 0
    ? Number(((manualConfirmedCount / totalWorksheets) * 100).toFixed(1))
    : 0;

  const evidences = project.evidences || [];
  const sensitiveEvidenceCount = evidences.filter((e) => e.sensitiveDetected).length;
  const corruptEvidenceCount = evidences.filter((e) => e.corrupt || !e.byteLength).length;

  let quantitativeScore = null;
  if (project.gmEvalData) {
    try {
      const evalRes = evaluateGmAssessment(project.gmEvalData);
      quantitativeScore = {
        level: evalRes.level,
        totalScore: evalRes.totalScore,
        technicalScore: evalRes.technicalScore,
        managementScore: evalRes.managementScore,
        verdictCode: evalRes.verdictCode,
        verdict: evalRes.verdict,
        highRiskCount: evalRes.highRiskCount,
        applicableIndicators: evalRes.applicableIndicators,
      };
    } catch {
      quantitativeScore = null;
    }
  }

  return {
    projectId: project.projectId,
    name: project.name,
    securityLevel: project.securityLevel,
    targetCount: (project.targets || []).length,
    evidenceCount: evidences.length,
    sensitiveEvidenceCount,
    corruptEvidenceCount,
    totalWorksheets,
    applicableWorksheets,
    testedCount,
    statusCounts,
    categoryBreakdown,
    withEvidenceCount,
    withToolResultCount,
    manualConfirmedCount,
    complianceRate,
    evidenceCoverageRate,
    manualConfirmationRate,
    hasUnresolvedGaps: statusCounts.untested > 0 || statusCounts.missing_evidence > 0 || statusCounts.non_compliant > 0,
    quantitativeScore,
    integrity,
  };
}

// ============================================================
// Export & Re-Open Closed Loop (JSON / Markdown / CSV)
// ============================================================

export function exportProjectJson(project, { includeRawSensitive = false } = {}) {
  // Note: includeRawSensitive is intentionally never allowed to bypass forced secret redaction
  // because project objects do not retain raw private keys at rest.
  void includeRawSensitive;
  const safeProject = sanitizeProjectCopy(project);
  const integrity = validateProjectIntegrity(safeProject);
  if (!integrity.ok) {
    throw new Error(`项目完整性校验未通过，无法导出：${integrity.errors.join("；")}`);
  }
  const summary = summarizeProject(safeProject);
  const evidenceIndex = safeProject.evidences.map((e) => ({
    id: e.id,
    title: e.title,
    kind: e.kind,
    targetId: e.targetId,
    clauseRef: e.clauseRef,
    fileName: e.fileName,
    byteLength: e.byteLength,
    sha256: e.sha256,
    sourceOrigin: e.sourceOrigin,
    sensitiveDetected: Boolean(e.sensitiveDetected),
  }));

  const body = {
    format: "ebcrypto-gm-project-v1",
    exportVersion: GM_PROJECT_EXPORT_VERSION,
    schemaVersion: GM_PROJECT_SCHEMA_VERSION,
    ruleVersion: safeProject.ruleVersion || GM_PROJECT_RULE_VERSION,
    exportedAt: nowIso(),
    disclaimer: GM_PROJECT_DISCLAIMER_ZH,
    disclaimerEn: GM_PROJECT_DISCLAIMER_EN,
    project: safeProject,
    summary,
    evidenceIndex,
  };

  const manifestSha256 = computeTextSha256(JSON.stringify(canonicalize(body)));
  return JSON.stringify({ ...body, manifestSha256 }, null, 2);
}

export function importProjectJson(rawText) {
  let parsed;
  try {
    parsed = typeof rawText === "string" ? JSON.parse(rawText) : rawText;
  } catch (e) {
    throw new Error(`密评项目 JSON 语法解析失败：${e && e.message ? e.message : String(e)}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("密评项目 JSON 根节点必须为对象");
  }

  let manifestVerified = false;
  let exportedAt = null;
  let ruleVersion = GM_PROJECT_RULE_VERSION;
  let projRaw = parsed;

  if (parsed.format === "ebcrypto-gm-project-v1" || parsed.project) {
    if (parsed.schemaVersion === undefined || parsed.schemaVersion === null) {
      throw new Error("导出文件缺少 schemaVersion 字段");
    }
    if (parsed.schemaVersion !== GM_PROJECT_SCHEMA_VERSION) {
      throw new Error(`不支持的项目 schemaVersion=${parsed.schemaVersion}（当前仅支持 v${GM_PROJECT_SCHEMA_VERSION}）`);
    }
    if (parsed.manifestSha256) {
      const { manifestSha256, ...bodyWithoutHash } = parsed;
      const expected = computeTextSha256(JSON.stringify(canonicalize(bodyWithoutHash)));
      if (expected !== String(manifestSha256).toLowerCase()) {
        throw new Error(
          `项目导出文件完整性摘要校验失败（manifestSha256 不匹配：期望 ${expected.slice(0, 16)}…，文件记录 ${String(manifestSha256).slice(0, 16)}…），文件可能已被篡改或损坏`
        );
      }
      manifestVerified = true;
    }
    exportedAt = parsed.exportedAt || null;
    ruleVersion = parsed.ruleVersion || GM_PROJECT_RULE_VERSION;
    projRaw = parsed.project;
  }

  if (!projRaw || typeof projRaw !== "object") {
    throw new Error("导入数据中缺少有效 project 对象");
  }
  if (projRaw.schemaVersion !== GM_PROJECT_SCHEMA_VERSION) {
    throw new Error(`项目 schemaVersion=${String(projRaw.schemaVersion)} 不受支持（期望 ${GM_PROJECT_SCHEMA_VERSION}）`);
  }

  // Re-sanitize before integrity check so imported files cannot carry unredacted secrets
  const cleanProject = sanitizeProjectCopy(projRaw);
  cleanProject.disclaimer = GM_PROJECT_DISCLAIMER_ZH;
  cleanProject.ruleVersion = cleanProject.ruleVersion || ruleVersion;
  if (cleanProject.gmEvalData) {
    cleanProject.gmEvalData = importGmEvalJson(JSON.stringify(cleanProject.gmEvalData));
  }

  const integrity = validateProjectIntegrity(cleanProject);
  if (!integrity.ok) {
    throw new Error(`导入项目完整性校验失败：${integrity.errors.join("；")}`);
  }

  return {
    project: cleanProject,
    manifestVerified,
    exportedAt,
    ruleVersion: cleanProject.ruleVersion,
    warnings: integrity.warnings,
  };
}

function mdEsc(s) {
  return String(s ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportProjectMarkdown(project) {
  const safe = sanitizeProjectCopy(project);
  const sum = summarizeProject(safe);
  const targetMap = new Map(safe.targets.map((t) => [t.id, t]));
  const catMap = new Map(WORKSHEET_CATEGORIES.map((c) => [c.id, c]));
  const domainMap = new Map(GB39786_DOMAINS.map((d) => [d.id, d]));

  const lines = [];
  lines.push(`# 密评项目工程核查报告 — ${safe.name}`);
  lines.push("");
  lines.push(`> **合规边界声明**：${GM_PROJECT_DISCLAIMER_ZH}`);
  lines.push("");
  lines.push("## 1. 项目元数据");
  lines.push("");
  lines.push("| 字段 | 值 |");
  lines.push("| --- | --- |");
  lines.push(`| 项目编号 | \`${safe.projectId}\` |`);
  lines.push(`| 被测信息系统 | ${mdEsc(safe.systemName || "—")} |`);
  lines.push(`| 安全保护等级 | 第 ${safe.securityLevel} 级 |`);
  lines.push(`| 规则版本 | \`${safe.ruleVersion || GM_PROJECT_RULE_VERSION}\` |`);
  lines.push(`| 核查人员 | ${mdEsc(safe.assessor || "—")} |`);
  lines.push(`| 核查日期 | ${mdEsc(safe.assessmentDate || "—")} |`);
  lines.push(`| 适用现行标准 | ${(safe.applicableStandards || []).map((s) => `\`${s}\``).join("、") || "—"} |`);
  if (safe.notes) lines.push(`| 项目备注 | ${mdEsc(safe.notes)} |`);

  lines.push("");
  lines.push("## 2. 汇总结论与状态分布");
  lines.push("");
  lines.push("| 统计维度 | 数值 |");
  lines.push("| --- | --- |");
  lines.push(`| 工作单总数 / 适用数 | ${sum.totalWorksheets} / ${sum.applicableWorksheets} |`);
  lines.push(`| 符合 (compliant) | ${sum.statusCounts.compliant} |`);
  lines.push(`| 部分符合 (partial) | ${sum.statusCounts.partial} |`);
  lines.push(`| 不符合 (non_compliant) | ${sum.statusCounts.non_compliant} |`);
  lines.push(`| 缺证 (missing_evidence) | ${sum.statusCounts.missing_evidence} |`);
  lines.push(`| 未测 (untested) | ${sum.statusCounts.untested} |`);
  lines.push(`| 不适用 (not_applicable) | ${sum.statusCounts.not_applicable} |`);
  lines.push(`| 证据覆盖率 / 人工确认率 | ${sum.evidenceCoverageRate}% / ${sum.manualConfirmationRate}% |`);
  if (sum.quantitativeScore) {
    const q = sum.quantitativeScore;
    lines.push(`| 关联量化评估得分 | **${q.totalScore.toFixed(2)} / 100**（技术 ${q.technicalScore.toFixed(2)} + 管理 ${q.managementScore.toFixed(2)}，结论：${q.verdict}，高风险：${q.highRiskCount}） |`);
  }

  lines.push("");
  lines.push("## 3. 测评对象台账");
  lines.push("");
  if (!safe.targets.length) {
    lines.push("（尚未登记测评对象）");
  } else {
    lines.push("| ID | 对象名称 | 安全层面 | 资产类型 | 说明 |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const t of safe.targets) {
      const domName = domainMap.get(t.domain)?.name || t.domain;
      lines.push(`| \`${t.id}\` | ${mdEsc(t.name)} | ${mdEsc(domName)} | \`${t.assetType}\` | ${mdEsc(t.description || "—")} |`);
    }
  }

  lines.push("");
  lines.push("## 4. 核查工作单明细（工具发现与人工复核分列）");
  lines.push("");
  lines.push("| ID | 类别 | 工作单 | 对象 | 条款 | 结论 | 工具实跑发现 | 人工复核意见 | 关联证据 |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const ws of safe.worksheets) {
    const cat = catMap.get(ws.category)?.nameZh || ws.category;
    const st = STATUS_MAP.get(ws.status)?.labelZh || ws.status;
    const tgt = targetMap.get(ws.targetId)?.name || "—";
    const toolText = ws.toolResult
      ? `[${ws.toolResult.toolId} / ${ws.toolResult.verdict}] ${ws.toolResult.summary}`
      : "—（未运行工具）";
    const manText = ws.manualReview
      ? `[${STATUS_MAP.get(ws.manualReview.conclusion)?.labelZh || ws.manualReview.conclusion} · ${ws.manualReview.reviewer || "未署名"}] ${ws.manualReview.rationale}`
      : "—（未人工确认）";
    const evList = (ws.evidenceIds || []).length ? ws.evidenceIds.map((id) => `\`${id}\``).join(", ") : "—";
    lines.push(
      `| \`${ws.id}\` | ${mdEsc(cat)} | ${mdEsc(ws.title)} | ${mdEsc(tgt)} | ${mdEsc(ws.clauseRef || "—")} | **${st}** | ${mdEsc(toolText)} | ${mdEsc(manText)} | ${evList} |`
    );
  }

  const gapList = safe.worksheets.filter((w) => w.status === "untested" || w.status === "missing_evidence" || w.status === "non_compliant");
  lines.push("");
  lines.push("## 5. 待补测、缺证与不符合项清单");
  lines.push("");
  if (!gapList.length) {
    lines.push("无未测、缺证或不符合工作单。");
  } else {
    for (const w of gapList) {
      const st = STATUS_MAP.get(w.status)?.labelZh || w.status;
      lines.push(`- **[${st}]** \`${w.id}\` ${w.title}（条款：${w.clauseRef || "—"}）`);
    }
  }

  lines.push("");
  lines.push("## 6. 受控证据 SHA-256 索引（敏感凭据已自动脱敏）");
  lines.push("");
  if (!safe.evidences.length) {
    lines.push("（尚未录入证据）");
  } else {
    lines.push("| 证据 ID | 标题 | 类型 | 对象 | 字节 | SHA-256 指纹 | 来源 | 脱敏标记 |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const ev of safe.evidences) {
      const tgt = targetMap.get(ev.targetId)?.name || "—";
      lines.push(
        `| \`${ev.id}\` | ${mdEsc(ev.title)} | \`${ev.kind}\` | ${mdEsc(tgt)} | ${ev.byteLength} | \`${ev.sha256}\` | \`${ev.sourceOrigin}\` | ${ev.sensitiveDetected ? "已拦截脱敏" : "正常"} |`
      );
    }
  }

  if (sum.integrity.warnings.length) {
    lines.push("");
    lines.push("## 7. 完整性提醒");
    lines.push("");
    for (const w of sum.integrity.warnings) lines.push(`- ${w}`);
  }

  return lines.join("\n");
}

export function exportProjectCsv(project) {
  const safe = sanitizeProjectCopy(project);
  const targetMap = new Map(safe.targets.map((t) => [t.id, t]));
  const evMap = new Map(safe.evidences.map((e) => [e.id, e]));

  const headers = [
    "ProjectId",
    "ProjectName",
    "SecurityLevel",
    "RuleVersion",
    "WorksheetId",
    "Category",
    "Title",
    "TargetId",
    "TargetName",
    "ClauseRef",
    "Status",
    "ToolId",
    "ToolVerdict",
    "ToolRanAt",
    "ToolSummary",
    "ManualReviewer",
    "ManualConclusion",
    "ManualConfirmedAt",
    "ManualRationale",
    "EvidenceCount",
    "EvidenceSha256List",
    "Disclaimer",
  ];
  const rows = [headers.map(csvCell).join(",")];
  for (const ws of safe.worksheets) {
    const tgt = targetMap.get(ws.targetId);
    const evHashes = (ws.evidenceIds || []).map((id) => evMap.get(id)?.sha256 || "").filter(Boolean).join(";");
    rows.push(
      [
        safe.projectId,
        safe.name,
        safe.securityLevel,
        safe.ruleVersion || GM_PROJECT_RULE_VERSION,
        ws.id,
        ws.category,
        ws.title,
        ws.targetId || "",
        tgt?.name || "",
        ws.clauseRef || "",
        ws.status,
        ws.toolResult?.toolId || "",
        ws.toolResult?.verdict || "",
        ws.toolResult?.ranAt || "",
        ws.toolResult?.summary || "",
        ws.manualReview?.reviewer || "",
        ws.manualReview?.conclusion || "",
        ws.manualReview?.confirmedAt || "",
        ws.manualReview?.rationale || "",
        (ws.evidenceIds || []).length,
        evHashes,
        GM_PROJECT_DISCLAIMER_ZH,
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return rows.join("\n");
}

// ============================================================
// Built-in Pure Synthetic Demo Project (ZERO real keys/data)
// ============================================================

export function createSyntheticDemoProject() {
  const proj = createGmEvalProject({
    projectId: "gmproj-demo-synthetic-l3",
    name: "合成演示：三级政务通签平台密评工程",
    systemName: "政务通签业务信息系统（合成演示）",
    securityLevel: 3,
    applicableStandards: [
      "GB/T 39786-2021",
      "GM/T 0115-2021",
      "GB/T 32918-2016",
      "GB/T 32905-2016",
      "GB/T 32907-2016",
      "GM/T 0005-2021",
      "GM/T 0015-2023",
      "GM/T 0024-2023",
      "GM/T 0028-2024",
      "GB/T 38540-2020",
    ],
    assessor: "合成演示评估组",
    assessmentDate: "2026-12-06",
    notes: "本工程全部资产、证书与样本均为本地合成非生产数据，用于演示四类工作单与证据追溯闭环。",
    withStarterWorksheets: false,
    gmEvalData: getGmEvalPreset("demo_l3", 3),
  });

  const tGw = addProjectTarget(proj, {
    id: "tgt-gateway",
    name: "边界国密 SSL VPN 网关（合成）",
    domain: "network",
    assetType: "gateway",
    description: "GM/T 0024 双证书通信网关（仅测试环境模拟对象）",
  });
  const tMod = addProjectTarget(proj, {
    id: "tgt-module",
    name: "本地软件密码模块边界（合成）",
    domain: "device",
    assetType: "crypto_module",
    description: "支持 SM2/SM3/SM4/ZUC/SM9 上电 KAT 与 SHA-256 完整性自检",
  });
  const tSeal = addProjectTarget(proj, {
    id: "tgt-seal",
    name: "电子公文签章服务（合成）",
    domain: "application",
    assetType: "seal",
    description: "依据 GB/T 38540-2020 生成与离线校验 OFD/PDF 电子签章",
  });

  const evSpki = addProjectEvidence(proj, {
    id: "ev-sm2-spki",
    title: "合成 SM2 SPKI 公钥 DER 样本",
    kind: "asn1",
    targetId: tGw.id,
    clauseRef: "GM/T 0015-2023 §5",
    fileName: "synthetic_sm2_spki.pem",
    sourceOrigin: "pasted_synthetic",
    content:
      "-----BEGIN PUBLIC KEY-----\n" +
      "MFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEJ/nfMR5UIaFQ3X0WHkvcxnIXn60Y\n" +
      "M/wHa7CP81bzUCAM7kpM4md1pS3G6nGMwaZgCu0F+/NeCEpmMvYHLamhEw==\n" +
      "-----END PUBLIC KEY-----",
  });

  const evVec = addProjectEvidence(proj, {
    id: "ev-sm3-vec",
    title: "GB/T 32905-2016 附录 A.1 向量比对记录",
    kind: "vector",
    targetId: tMod.id,
    clauseRef: "GB/T 32905-2016 App A.1",
    fileName: "sm3_vector_check.txt",
    sourceOrigin: "tool_output",
    content: 'SM3("abc") = 66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0 [MATCH]',
  });

  const ws1 = addProjectWorksheet(proj, {
    id: "ws-demo-algo",
    category: "algo_vector",
    title: "SM2/SM3/SM4 国家标准附录向量逐字节核对",
    targetId: tMod.id,
    clauseRef: "GB/T 32918 / 32905 / 32907",
    indicatorId: "app_tx_integrity",
    status: "untested",
    evidenceIds: [evVec.id],
  });
  recordWorksheetToolResult(proj, ws1.id, {
    toolId: "smModuleSelfTest",
    verdict: "PASS",
    summary: "6/6 官方 KAT 向量与 12/12 受保护商密源码 SHA-256 完整性核验通过",
    evidenceId: evVec.id,
    paramsSummary: "action=status",
  });
  recordWorksheetManualReview(proj, ws1.id, {
    reviewer: "合成演示评估组",
    conclusion: "compliant",
    rationale: "SM2/SM3/SM4/ZUC/SM9 官方向量与软件完整性自检全部核验一致。",
  });

  const ws2 = addProjectWorksheet(proj, {
    id: "ws-demo-rng",
    category: "rng_selftest",
    title: "随机数样本 GM/T 0005-2021 15 项二元统计检测",
    targetId: tMod.id,
    clauseRef: "GM/T 0005-2021 App A.1",
    indicatorId: "dev_auth",
    status: "untested",
    evidenceIds: [],
  });
  ws2.notes = "可在工作单内点击「运行本地检测」执行 GM/T 0005 样本检测或模块自检。";

  const ws3 = addProjectWorksheet(proj, {
    id: "ws-demo-cert",
    category: "cert_seal",
    title: "网关 SM2 证书与 ASN.1 DER 编码结构合规核查",
    targetId: tGw.id,
    clauseRef: "GM/T 0015-2023 / X.690",
    indicatorId: "net_auth",
    status: "partial",
    evidenceIds: [evSpki.id],
  });
  recordWorksheetToolResult(proj, ws3.id, {
    toolId: "asn1Parse",
    verdict: "PASS",
    summary: "识别 id-ecPublicKey (1.2.840.10045.2.1) + sm2p256v1 (1.2.156.10197.1.301)，DER 编码合规",
    evidenceId: evSpki.id,
    paramsSummary: "strictDer=true, expandNested=true",
    updateStatus: false,
  });
  recordWorksheetManualReview(proj, ws3.id, {
    reviewer: "合成演示评估组",
    conclusion: "partial",
    rationale: "SPKI 公钥曲线 OID 合规，尚待补充完整签发链证书与 CRL/OCSP 证据。",
  });

  addProjectWorksheet(proj, {
    id: "ws-demo-seal",
    category: "cert_seal",
    title: "OFD 电子公文签章 v4 验章与印章结构核验",
    targetId: tSeal.id,
    clauseRef: "GB/T 38540-2020 §6",
    indicatorId: "app_non_repudiation",
    status: "missing_evidence",
    evidenceIds: [],
    notes: "尚未获取签章样本文件（标记为缺证，不得计入符合）。",
  });

  const ws5 = addProjectWorksheet(proj, {
    id: "ws-demo-proto",
    category: "protocol_eval",
    title: "应用存储机密性与密评量化打分核对",
    targetId: tGw.id,
    clauseRef: "GB/T 39786-2021 §8.4 e)",
    indicatorId: "app_store_confidentiality",
    status: "non_compliant",
    evidenceIds: [],
  });
  recordWorksheetManualReview(proj, ws5.id, {
    reviewer: "合成演示评估组",
    conclusion: "non_compliant",
    rationale: "历史归档表存在未采用认证密码模块保护密钥的字段，需落实整改。",
  });

  addProjectWorksheet(proj, {
    id: "ws-demo-na",
    category: "protocol_eval",
    title: "外部移动终端安全接入认证核查",
    targetId: tGw.id,
    clauseRef: "GB/T 39786-2021 §8.2 e)",
    indicatorId: "net_access_auth",
    status: "not_applicable",
    evidenceIds: [],
    notes: "系统仅部署于政务专网内部，无外部移动终端接入场景。",
  });

  return proj;
}
