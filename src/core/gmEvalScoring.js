/*
 * gmEvalScoring.js — 商用密码应用安全性评估量化评估纯计算内核与 op 注册。
 *
 * 依据现行国家标准与行业规范：
 *   1. GB/T 39786-2021《信息安全技术 信息系统密码应用基本要求》（第6–9章及附录A，一至四级）
 *   2. GB/T 43206-2023《信息安全技术 信息系统密码应用测评要求》（由原行标 GM/T 0115-2021 升级转化）
 *   3. 《商用密码应用安全性评估量化评估规则》（2023版）与《信息系统密码应用高风险判定指引》
 *
 * 架构边界：
 *   - 100% 纯 JS、零 UI/DOM/网络/持久化/随机源依赖，可 Node 直测与 Worker 调用。
 *   - 核心纯函数：getGmEvalTemplate / getGmEvalPreset / evaluateGmAssessment /
 *     exportGmEvalMarkdown / exportGmEvalCsv / exportGmEvalJson / importGmEvalJson /
 *     scoreDakUnit / listGmEvalDomains / listGmEvalIndicators。
 */

import { register } from "./registry.js";

export const GM_EVAL_STANDARDS = Object.freeze({
  basicReq: "GB/T 39786-2021",
  evalReq: "GB/T 43206-2023",
  evalReqLegacy: "GM/T 0115-2021",
  designGuide: "GB/T 43207-2023",
  quantRule: "商用密码应用安全性评估量化评估规则（2023）",
  highRiskGuide: "信息系统密码应用高风险判定指引",
});

/**
 * 指标要求程度（GB/T 39786-2021）与量化指标权重（《商用密码应用安全性评估量化评估规则》表2）：
 *   应 (SHALL)  -> 1.0
 *   宜 (SHOULD) -> 0.7
 *   可 (MAY)    -> 0.4
 *   —  (N/A)    -> 0（该等级无此项基本要求，默认不适用）
 */
export const MODALITY_WEIGHTS = Object.freeze({
  "应": 1.0,
  "宜": 0.7,
  "可": 0.4,
  "—": 0,
});

export const MODALITY_META = Object.freeze({
  "应": { code: "shall", zh: "应", en: "SHALL", weight: 1.0 },
  "宜": { code: "should", zh: "宜", en: "SHOULD", weight: 0.7 },
  "可": { code: "may", zh: "可", en: "MAY", weight: 0.4 },
  "—": { code: "na", zh: "—", en: "N/A", weight: 0 },
});

/**
 * 8 大安全层面名义权重（技术 70 分 + 管理 30 分 = 100 分）。
 * 全等级沿用 70/30 结构与各层面基准权重；若某层面内全部指标均不适用，
 * 评估引擎将把该层面权重按其余适用层面名义权重比例自动重分配。
 */
export const GB39786_DOMAINS = Object.freeze([
  {
    id: "physical",
    order: 1,
    kind: "technical",
    weight: 10,
    weightsByLevel: Object.freeze({ 1: 10, 2: 10, 3: 10, 4: 10 }),
    name: "物理和环境安全",
    nameEn: "Physical & Environment Security",
    clausePrefix: { 1: "6.1", 2: "7.1", 3: "8.1", 4: "9.1" },
  },
  {
    id: "network",
    order: 2,
    kind: "technical",
    weight: 20,
    weightsByLevel: Object.freeze({ 1: 20, 2: 20, 3: 20, 4: 20 }),
    name: "网络和通信安全",
    nameEn: "Network & Communication Security",
    clausePrefix: { 1: "6.2", 2: "7.2", 3: "8.2", 4: "9.2" },
  },
  {
    id: "device",
    order: 3,
    kind: "technical",
    weight: 10,
    weightsByLevel: Object.freeze({ 1: 10, 2: 10, 3: 10, 4: 10 }),
    name: "设备和计算安全",
    nameEn: "Device & Computing Security",
    clausePrefix: { 1: "6.3", 2: "7.3", 3: "8.3", 4: "9.3" },
  },
  {
    id: "application",
    order: 4,
    kind: "technical",
    weight: 30,
    weightsByLevel: Object.freeze({ 1: 30, 2: 30, 3: 30, 4: 30 }),
    name: "应用和数据安全",
    nameEn: "Application & Data Security",
    clausePrefix: { 1: "6.4", 2: "7.4", 3: "8.4", 4: "9.4" },
  },
  {
    id: "management",
    order: 5,
    kind: "management",
    weight: 8,
    weightsByLevel: Object.freeze({ 1: 8, 2: 8, 3: 8, 4: 8 }),
    name: "管理制度",
    nameEn: "Security Management Policy",
    clausePrefix: { 1: "6.5", 2: "7.5", 3: "8.5", 4: "9.5" },
  },
  {
    id: "personnel",
    order: 6,
    kind: "management",
    weight: 8,
    weightsByLevel: Object.freeze({ 1: 8, 2: 8, 3: 8, 4: 8 }),
    name: "人员管理",
    nameEn: "Personnel Security Management",
    clausePrefix: { 1: "6.6", 2: "7.6", 3: "8.6", 4: "9.6" },
  },
  {
    id: "construction",
    order: 7,
    kind: "management",
    weight: 8,
    weightsByLevel: Object.freeze({ 1: 8, 2: 8, 3: 8, 4: 8 }),
    name: "建设运行",
    nameEn: "Construction & Operation",
    clausePrefix: { 1: "6.7", 2: "7.7", 3: "8.7", 4: "9.7" },
  },
  {
    id: "emergency",
    order: 8,
    kind: "management",
    weight: 6,
    weightsByLevel: Object.freeze({ 1: 6, 2: 6, 3: 6, 4: 6 }),
    name: "应急处置",
    nameEn: "Emergency Response",
    clausePrefix: { 1: "6.8", 2: "7.8", 3: "8.8", 4: "9.8" },
  },
]);

const DOMAIN_MAP = new Map(GB39786_DOMAINS.map((d) => [d.id, d]));

/**
 * 41 项标准测评指标清单（覆盖 GB/T 39786-2021 第一至第四级）。
 * 技术要求 22 项（物理3 + 网络5 + 设备6 + 应用8）采用 D/A/K 单元模型；
 * 管理要求 19 项（制度6 + 人员5 + 建设5 + 应急3）采用 符合(1.0)/部分符合(0.5)/不符合(0.0)/不适用(N/A)。
 */
export const GB39786_INDICATORS = Object.freeze([
  // ---- 1. 物理和环境安全 (3) ----
  {
    id: "phy_auth",
    domainId: "physical",
    kind: "technical",
    name: "身份鉴别",
    nameEn: "Physical Identity Authentication",
    requirement: "采用密码技术进行物理访问身份鉴别，保证电子门禁系统进出人员身份的真实性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.1 a)", 2: "7.1 a)", 3: "8.1 a)", 4: "9.1 a)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "phy_door_log",
    domainId: "physical",
    kind: "technical",
    name: "电子门禁记录数据存储完整性",
    nameEn: "Electronic Access Record Storage Integrity",
    requirement: "采用密码技术保证电子门禁系统进出记录数据的存储完整性",
    modalities: Object.freeze({ 1: "可", 2: "可", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.1 b)", 2: "7.1 b)", 3: "8.1 b)", 4: "9.1 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "phy_video_log",
    domainId: "physical",
    kind: "technical",
    name: "视频监控记录数据存储完整性",
    nameEn: "Video Surveillance Record Storage Integrity",
    requirement: "采用密码技术保证视频监控音像记录数据的存储完整性",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.1 c)", 4: "9.1 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 2. 网络和通信安全 (5) ----
  {
    id: "net_auth",
    domainId: "network",
    kind: "technical",
    name: "身份鉴别",
    nameEn: "Communication Entity Authentication",
    requirement: "采用密码技术对通信实体进行身份鉴别，保证通信实体身份的真实性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.2 a)", 2: "7.2 a)", 3: "8.2 a)", 4: "9.2 a)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "net_integrity",
    domainId: "network",
    kind: "technical",
    name: "通信数据完整性",
    nameEn: "Communication Data Integrity",
    requirement: "采用密码技术保证通信过程中数据的完整性",
    modalities: Object.freeze({ 1: "可", 2: "可", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.2 b)", 2: "7.2 b)", 3: "8.2 b)", 4: "9.2 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "net_confidentiality",
    domainId: "network",
    kind: "technical",
    name: "通信过程中重要数据的机密性",
    nameEn: "Confidentiality of Important Transmitted Data",
    requirement: "采用密码技术保证通信过程中重要数据的机密性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.2 c)", 2: "7.2 c)", 3: "8.2 c)", 4: "9.2 c)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "net_acl_integrity",
    domainId: "network",
    kind: "technical",
    name: "网络边界访问控制信息的完整性",
    nameEn: "Network Boundary ACL Integrity",
    requirement: "采用密码技术保证网络边界访问控制信息的完整性",
    modalities: Object.freeze({ 1: "可", 2: "可", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.2 d)", 2: "7.2 d)", 3: "8.2 d)", 4: "9.2 d)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "net_access_auth",
    domainId: "network",
    kind: "technical",
    name: "安全接入认证",
    nameEn: "Secure External Device Access Authentication",
    requirement: "采用密码技术对从外部连接到内部网络的设备进行接入认证，确保接入设备身份真实性",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "可", 4: "宜" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.2 e)", 4: "9.2 e)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 3. 设备和计算安全 (6) ----
  {
    id: "dev_auth",
    domainId: "device",
    kind: "technical",
    name: "身份鉴别",
    nameEn: "Device Login User Authentication",
    requirement: "采用密码技术对登录设备的用户进行身份鉴别，保证用户身份的真实性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.3 a)", 2: "7.3 a)", 3: "8.3 a)", 4: "9.3 a)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "dev_remote_mgmt",
    domainId: "device",
    kind: "technical",
    name: "远程管理通道安全",
    nameEn: "Remote Management Channel Security",
    requirement: "远程管理设备时，采用密码技术建立安全的信息传输通道",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.3 b)", 4: "9.3 b)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "dev_acl_integrity",
    domainId: "device",
    kind: "technical",
    name: "系统资源访问控制信息完整性",
    nameEn: "System Resource ACL Integrity",
    requirement: "采用密码技术保证系统资源访问控制信息的完整性",
    modalities: Object.freeze({ 1: "可", 2: "可", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.3 b)", 2: "7.3 b)", 3: "8.3 c)", 4: "9.3 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "dev_label_integrity",
    domainId: "device",
    kind: "technical",
    name: "重要信息资源安全标记完整性",
    nameEn: "Device Security Label Integrity",
    requirement: "采用密码技术保证设备中重要信息资源安全标记的完整性",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.3 d)", 4: "9.3 d)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "dev_log_integrity",
    domainId: "device",
    kind: "technical",
    name: "日志记录完整性",
    nameEn: "Device Audit Log Integrity",
    requirement: "采用密码技术保证系统日志记录的完整性",
    modalities: Object.freeze({ 1: "可", 2: "可", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.3 c)", 2: "7.3 c)", 3: "8.3 e)", 4: "9.3 e)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "dev_exec_integrity",
    domainId: "device",
    kind: "technical",
    name: "重要可执行程序完整性及来源真实性",
    nameEn: "Important Executable Integrity & Origin Authenticity",
    requirement: "采用密码技术保证重要可执行程序的完整性及其来源的真实性",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.3 f)", 4: "9.3 f)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 4. 应用和数据安全 (8) ----
  {
    id: "app_auth",
    domainId: "application",
    kind: "technical",
    name: "身份鉴别",
    nameEn: "Application User Authentication",
    requirement: "采用密码技术对登录应用系统的用户进行身份鉴别，保证用户身份的真实性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.4 a)", 2: "7.4 a)", 3: "8.4 a)", 4: "9.4 a)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "app_acl_integrity",
    domainId: "application",
    kind: "technical",
    name: "访问控制信息完整性",
    nameEn: "Application Access Control Info Integrity",
    requirement: "采用密码技术保证应用系统访问控制信息的完整性",
    modalities: Object.freeze({ 1: "可", 2: "可", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.4 b)", 2: "7.4 b)", 3: "8.4 b)", 4: "9.4 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "app_label_integrity",
    domainId: "application",
    kind: "technical",
    name: "重要信息资源安全标记完整性",
    nameEn: "Application Security Label Integrity",
    requirement: "采用密码技术保证应用重要信息资源安全标记的完整性",
    modalities: Object.freeze({ 1: "—", 2: "宜", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "7.4 c)", 3: "8.4 c)", 4: "9.4 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "app_tx_confidentiality",
    domainId: "application",
    kind: "technical",
    name: "重要数据传输机密性",
    nameEn: "Important Data Transmission Confidentiality",
    requirement: "采用密码技术保证重要数据在传输过程中的机密性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.4 c)", 2: "7.4 d)", 3: "8.4 d)", 4: "9.4 d)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "app_store_confidentiality",
    domainId: "application",
    kind: "technical",
    name: "重要数据存储机密性",
    nameEn: "Important Data Storage Confidentiality",
    requirement: "采用密码技术保证重要数据在存储过程中的机密性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.4 d)", 2: "7.4 e)", 3: "8.4 e)", 4: "9.4 e)" }),
    highRiskAtLevels: Object.freeze([3, 4]),
  },
  {
    id: "app_tx_integrity",
    domainId: "application",
    kind: "technical",
    name: "重要数据传输完整性",
    nameEn: "Important Data Transmission Integrity",
    requirement: "采用密码技术保证重要数据在传输过程中的完整性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.4 e)", 2: "7.4 f)", 3: "8.4 f)", 4: "9.4 f)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "app_store_integrity",
    domainId: "application",
    kind: "technical",
    name: "重要数据存储完整性",
    nameEn: "Important Data Storage Integrity",
    requirement: "采用密码技术保证重要数据在存储过程中的完整性",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "宜", 4: "应" }),
    clauses: Object.freeze({ 1: "6.4 f)", 2: "7.4 g)", 3: "8.4 g)", 4: "9.4 g)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "app_non_repudiation",
    domainId: "application",
    kind: "technical",
    name: "不可否认性",
    nameEn: "Non-Repudiation",
    requirement: "在涉及法律责任认定的应用中，采用密码技术提供数据原发与接收证据，实现不可否认性",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "可", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.4 h)", 4: "9.4 h)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 5. 管理制度 (6) ----
  {
    id: "mgmt_policy",
    domainId: "management",
    kind: "management",
    name: "具备密码应用安全管理制度",
    nameEn: "Cryptographic Security Management Policy",
    requirement: "建立密码应用安全管理总则与覆盖人员、密钥、建设运行、应急处置的安全管理制度",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.5 a)", 2: "7.5 a)", 3: "8.5 a)", 4: "9.5 a)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "mgmt_key_rules",
    domainId: "management",
    kind: "management",
    name: "密钥管理规则",
    nameEn: "Key Management Rules",
    requirement: "根据密码应用方案建立覆盖密钥全生命周期的密钥管理规则",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.5 b)", 2: "7.5 b)", 3: "8.5 b)", 4: "9.5 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "mgmt_sop",
    domainId: "management",
    kind: "management",
    name: "建立操作规程",
    nameEn: "Cryptographic Operating Procedures",
    requirement: "针对密码应用安全管理与运维操作建立规范的操作规程",
    modalities: Object.freeze({ 1: "—", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "7.5 c)", 3: "8.5 c)", 4: "9.5 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "mgmt_revision",
    domainId: "management",
    kind: "management",
    name: "定期修订安全管理制度",
    nameEn: "Periodic Policy Revision",
    requirement: "定期对密码应用安全管理制度及操作规程的适用性与合理性进行论证并修订",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.5 d)", 4: "9.5 d)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "mgmt_publish",
    domainId: "management",
    kind: "management",
    name: "明确管理制度发布流程",
    nameEn: "Defined Policy Release Process",
    requirement: "明确密码应用安全管理制度的审核、批准与正式发布流程",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.5 e)", 4: "9.5 e)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "mgmt_records",
    domainId: "management",
    kind: "management",
    name: "制度执行过程记录留存",
    nameEn: "Policy Execution Record Retention",
    requirement: "对安全管理制度执行过程中的关键活动形成记录并妥善留存",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.5 f)", 4: "9.5 f)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 6. 人员管理 (5) ----
  {
    id: "per_laws",
    domainId: "personnel",
    kind: "management",
    name: "了解并遵守密码相关法律法规和密码管理制度",
    nameEn: "Compliance with Crypto Laws & Policies",
    requirement: "确保相关人员了解并遵守国家密码法律法规与单位密码应用安全管理制度",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.6 a)", 2: "7.6 a)", 3: "8.6 a)", 4: "9.6 a)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "per_roles",
    domainId: "personnel",
    kind: "management",
    name: "建立密码应用岗位责任制度",
    nameEn: "Post Responsibility & Separation of Duties",
    requirement: "建立密码应用岗位责任制度，明确密钥管理员、密码安全审计员、密码操作员等岗位职责及互斥制约关系",
    modalities: Object.freeze({ 1: "—", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "7.6 b)", 3: "8.6 b)", 4: "9.6 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "per_training",
    domainId: "personnel",
    kind: "management",
    name: "建立上岗人员培训制度",
    nameEn: "Pre-Duty Training System",
    requirement: "建立密码应用上岗人员培训制度，培训合格后方可上岗",
    modalities: Object.freeze({ 1: "—", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "7.6 c)", 3: "8.6 c)", 4: "9.6 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "per_assessment",
    domainId: "personnel",
    kind: "management",
    name: "定期进行安全岗位人员考核",
    nameEn: "Periodic Security Post Assessment",
    requirement: "定期对密码应用安全岗位人员进行技能与合规考核",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.6 d)", 4: "9.6 d)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "per_nda_leave",
    domainId: "personnel",
    kind: "management",
    name: "建立关键岗位人员保密制度和调离制度",
    nameEn: "Key Personnel Confidentiality & Offboarding",
    requirement: "建立关键岗位人员保密协议、背景审查及调离/离岗保密与权限回收制度",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.6 b)", 2: "7.6 d)", 3: "8.6 e)", 4: "9.6 e)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 7. 建设运行 (5) ----
  {
    id: "con_plan",
    domainId: "construction",
    kind: "management",
    name: "制定密码应用方案",
    nameEn: "Cryptographic Application Plan",
    requirement: "系统规划阶段制定密码应用方案并组织评审论证",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.7 a)", 2: "7.7 a)", 3: "8.7 a)", 4: "9.7 a)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "con_key_strategy",
    domainId: "construction",
    kind: "management",
    name: "制定密钥安全管理策略",
    nameEn: "Key Security Management Strategy",
    requirement: "制定覆盖密钥生成、分发、存储、使用、更新、归档、销毁的密钥安全管理策略",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.7 b)", 2: "7.7 b)", 3: "8.7 b)", 4: "9.7 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "con_impl_plan",
    domainId: "construction",
    kind: "management",
    name: "制定实施方案",
    nameEn: "Implementation Plan",
    requirement: "依据密码应用方案制定详细的密码应用实施方案并按方案建设",
    modalities: Object.freeze({ 1: "应", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.7 c)", 2: "7.7 c)", 3: "8.7 c)", 4: "9.7 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "con_preop_eval",
    domainId: "construction",
    kind: "management",
    name: "投入运行前进行密码应用安全性评估",
    nameEn: "Pre-Operation Cryptographic Assessment",
    requirement: "信息系统投入运行前，进行商用密码应用安全性评估，评估通过后方可正式运行",
    modalities: Object.freeze({ 1: "可", 2: "宜", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.7 d)", 2: "7.7 d)", 3: "8.7 d)", 4: "9.7 d)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "con_periodic_eval",
    domainId: "construction",
    kind: "management",
    name: "定期开展密码应用安全性评估及攻防对抗演习",
    nameEn: "Periodic Assessment & Adversarial Drills",
    requirement: "信息系统运行期间，定期开展密码应用安全性评估及密码安全攻防对抗演习并落实整改",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.7 e)", 4: "9.7 e)" }),
    highRiskAtLevels: Object.freeze([]),
  },

  // ---- 8. 应急处置 (3) ----
  {
    id: "emg_strategy",
    domainId: "emergency",
    kind: "management",
    name: "应急策略",
    nameEn: "Cryptographic Emergency Strategy",
    requirement: "制定密码应用安全事件应急策略并做好应急资源准备及定期演练",
    modalities: Object.freeze({ 1: "可", 2: "应", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "6.8 a)", 2: "7.8 a)", 3: "8.8 a)", 4: "9.8 a)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "emg_incident",
    domainId: "emergency",
    kind: "management",
    name: "事件处置",
    nameEn: "Cryptographic Incident Handling",
    requirement: "发生密码安全事件时立即启动应急处置措施，结合实际情况及时处置",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.8 b)", 4: "9.8 b)" }),
    highRiskAtLevels: Object.freeze([]),
  },
  {
    id: "emg_report",
    domainId: "emergency",
    kind: "management",
    name: "向有关主管部门上报处置情况",
    nameEn: "Reporting Incident Handling to Authorities",
    requirement: "事件处置完成后，及时向信息系统主管部门及归属密码管理部门上报处置情况",
    modalities: Object.freeze({ 1: "—", 2: "—", 3: "应", 4: "应" }),
    clauses: Object.freeze({ 1: "—", 2: "—", 3: "8.8 c)", 4: "9.8 c)" }),
    highRiskAtLevels: Object.freeze([]),
  },
]);

const INDICATOR_MAP = new Map(GB39786_INDICATORS.map((ind) => [ind.id, ind]));

const MANAGEMENT_STATUS_SCORES = Object.freeze({
  compliant: 1.0,
  "符合": 1.0,
  partial: 0.5,
  "部分符合": 0.5,
  non_compliant: 0.0,
  "不符合": 0.0,
});

const LEVEL_NAMES = Object.freeze({
  1: { zh: "第一级", en: "Level 1" },
  2: { zh: "第二级", en: "Level 2" },
  3: { zh: "第三级", en: "Level 3" },
  4: { zh: "第四级", en: "Level 4" },
});

function assertLevel(level) {
  const num = Number(level);
  if (!Number.isInteger(num) || num < 1 || num > 4) {
    throw new RangeError(`安全保护等级必须为 1、2、3 或 4（当前收到: ${String(level)}）`);
  }
  return num;
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round4(n) {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

function normalizeBit(value, label) {
  if (value === 1 || value === true) return 1;
  if (value === 0 || value === false) return 0;
  throw new RangeError(`${label} 必须为 0/1 或布尔值（收到: ${String(value)}）`);
}

/**
 * 单个技术测评对象（或单指标）D/A/K 量化打分：
 *   D (密码算法合规性) = 0 -> 0.0 (不符合)
 *   D=1, A=0, K=0 -> 0.25 (部分符合)
 *   D=1, A=1, K=0 -> 0.5  (部分符合)
 *   D=1, A=0, K=1 -> 0.5  (部分符合)
 *   D=1, A=1, K=1 -> 1.0  (符合)
 */
export function scoreDakUnit(d, a, k) {
  const dv = normalizeBit(d, "D(密码算法合规性)");
  const av = normalizeBit(a, "A(密码技术/协议合规性)");
  const kv = normalizeBit(k, "K(密码产品与密钥管理合规性)");
  if (dv === 0) return 0.0;
  if (av === 1 && kv === 1) return 1.0;
  if (av === 1 || kv === 1) return 0.5;
  return 0.25;
}

function normalizeManagementStatus(status, label = "管理指标结论") {
  if (typeof status === "number") {
    if (status === 1) return "compliant";
    if (status === 0.5) return "partial";
    if (status === 0) return "non_compliant";
  }
  if (typeof status === "string") {
    const key = status.trim();
    if (key in MANAGEMENT_STATUS_SCORES) {
      const score = MANAGEMENT_STATUS_SCORES[key];
      return score === 1 ? "compliant" : score === 0.5 ? "partial" : "non_compliant";
    }
  }
  throw new RangeError(`${label} 必须为 compliant/partial/non_compliant 或 1/0.5/0（收到: ${String(status)}）`);
}

export function listGmEvalDomains() {
  return GB39786_DOMAINS.map((d) => ({ ...d, weightsByLevel: { ...d.weightsByLevel }, clausePrefix: { ...d.clausePrefix } }));
}

export function listGmEvalIndicators(level) {
  if (level === undefined || level === null) {
    return GB39786_INDICATORS.map((ind) => ({
      ...ind,
      modalities: { ...ind.modalities },
      clauses: { ...ind.clauses },
      highRiskAtLevels: [...ind.highRiskAtLevels],
    }));
  }
  const lv = assertLevel(level);
  return GB39786_INDICATORS.map((ind) => {
    const modality = ind.modalities[lv];
    return {
      ...ind,
      level: lv,
      modality,
      clause: ind.clauses[lv],
      weight: MODALITY_WEIGHTS[modality],
      defaultApplicable: modality !== "—",
      highRiskEligible: ind.highRiskAtLevels.includes(lv),
    };
  });
}

function makeDefaultIndicatorState(ind, level, compliantDefault) {
  const modality = ind.modalities[level];
  const applicable = modality !== "—";
  if (ind.kind === "technical") {
    const bit = compliantDefault ? 1 : 0;
    return {
      applicable,
      d: bit,
      a: bit,
      k: bit,
      objects: [],
      highRisk: undefined,
      record: "",
    };
  }
  return {
    applicable,
    status: compliantDefault ? "compliant" : "non_compliant",
    highRisk: undefined,
    record: "",
  };
}

/**
 * 生成指定等级（1-4，默认 3）的标准化密评评估工程模板。
 * 默认使用空白安全基线（applicable 按 GB/T 39786-2021 分级适用性预设，
 * 技术指标默认 D=0,A=0,K=0，管理指标默认 non_compliant），亦可通过 options.preset 指定 "compliant" 或 "demo"。
 */
export function getGmEvalTemplate(level = 3, options = {}) {
  const lv = assertLevel(level);
  const preset = options?.preset || "blank";
  if (preset === "demo") return getGmEvalPreset("demo_l3", lv);
  if (preset !== "blank" && preset !== "compliant") {
    throw new RangeError(`不支持的模板预设: ${String(preset)}`);
  }
  const compliantDefault = preset === "compliant";
  const indicators = {};
  for (const ind of GB39786_INDICATORS) {
    indicators[ind.id] = makeDefaultIndicatorState(ind, lv, compliantDefault);
  }
  return {
    schemaVersion: 1,
    format: "ebcrypto-gm-eval-v1",
    standard: GM_EVAL_STANDARDS.basicReq,
    evalSpec: GM_EVAL_STANDARDS.evalReq,
    level: lv,
    systemName: "",
    assessor: "",
    assessmentDate: "",
    indicators,
    compensations: [],
  };
}

export function getGmEvalPreset(presetName = "demo_l3", levelOverride) {
  const name = String(presetName || "demo_l3").trim();
  if (name === "compliant_l1") return getGmEvalTemplate(1, { preset: "compliant" });
  if (name === "compliant_l2") return getGmEvalTemplate(2, { preset: "compliant" });
  if (name === "compliant_l3") return getGmEvalTemplate(3, { preset: "compliant" });
  if (name === "compliant_l4") return getGmEvalTemplate(4, { preset: "compliant" });

  if (name === "demo_l3") {
    const lv = levelOverride ? assertLevel(levelOverride) : 3;
    const base = getGmEvalTemplate(lv, { preset: "compliant" });
    base.systemName = "示例三级政务业务平台";
    base.assessor = "商用密码测评示例组";
    base.assessmentDate = "2026-12-05";
    // 物理层面：视频监控不适用（无视频系统或不在范围），门禁记录部分符合 (D=1,A=1,K=0)
    base.indicators.phy_video_log.applicable = false;
    base.indicators.phy_video_log.record = "机房视频监控由独立安防外包托管，不纳入本次系统边界";
    base.indicators.phy_door_log.d = 1;
    base.indicators.phy_door_log.a = 1;
    base.indicators.phy_door_log.k = 0;
    base.indicators.phy_door_log.record = "门禁记录使用 SM3 HMAC 校验，但密钥存储未依托经认证的密码模块";
    // 网络层面：多对象评测（SSL VPN 网关符合 + 边界防火墙隧道部分符合）
    base.indicators.net_auth.objects = [
      { id: "obj-vpn", name: "边界 SSL VPN 网关（SM2 双向认证）", applicable: true, d: 1, a: 1, k: 1, note: "GM/T 0024 SSL VPN 通道实测通过" },
      { id: "obj-ext", name: "分支专线 IPSec 网关", applicable: true, d: 1, a: 1, k: 0, note: "算法协议合规，I/O 密钥管理存在手工配置残留" },
    ];
    base.indicators.net_access_auth.applicable = false;
    base.indicators.net_access_auth.record = "系统仅部署于政务专网内部，无外部移动接入终端";
    // 设备层面：安全标记不适用；重要可执行程序待补齐签名校验 (D=1,A=0,K=0)
    base.indicators.dev_label_integrity.applicable = false;
    base.indicators.dev_exec_integrity.d = 1;
    base.indicators.dev_exec_integrity.a = 0;
    base.indicators.dev_exec_integrity.k = 0;
    base.indicators.dev_exec_integrity.record = "仅在上线包校验 SM3 摘要，未接入可信根验证";
    // 应用层面：存储机密性 D=1,A=0,K=1；不可否认性不适用
    base.indicators.app_store_confidentiality.d = 1;
    base.indicators.app_store_confidentiality.a = 0;
    base.indicators.app_store_confidentiality.k = 1;
    base.indicators.app_store_confidentiality.record = "使用 SM4 与服务器密码机加密敏感字段，ECB 封装待改为 CBC/GCM";
    base.indicators.app_non_repudiation.applicable = false;
    // 管理层面：部分制度修订与定期攻防演习部分符合
    base.indicators.mgmt_revision.status = "partial";
    base.indicators.mgmt_revision.record = "制度已编制发布，但近两年尚未形成定期修订评审记录";
    base.indicators.con_periodic_eval.status = "partial";
    base.indicators.con_periodic_eval.record = "已完成年度密评，密码攻防对抗演习记录待补充";
    // 弥补记录：针对设备重要可执行程序完整性补充离线签名白名单与主机加固弥补
    base.compensations.push({
      id: "comp-1",
      targetIndicatorId: "dev_exec_integrity",
      description: "部署主机应用程序白名单与只读文件系统挂载，弥补程序启动阶段签名校验缺失（折算 0.5）",
      compensatedScore: 0.5,
      enabled: true,
      mitigatesHighRisk: false,
    });
    return base;
  }

  if (name === "high_risk_demo") {
    const lv = levelOverride ? assertLevel(levelOverride) : 3;
    const base = getGmEvalTemplate(lv, { preset: "compliant" });
    base.systemName = "高风险一票否决演示系统";
    base.assessor = "商用密码测评示例组";
    base.assessmentDate = "2026-12-05";
    // 即使其余 40 项全满分，远程管理明文通道 (D=0) 仍触发高风险一票否决 -> 综合结论「不符合」
    base.indicators.dev_remote_mgmt.d = 0;
    base.indicators.dev_remote_mgmt.a = 0;
    base.indicators.dev_remote_mgmt.k = 0;
    base.indicators.dev_remote_mgmt.record = "发现管理员通过明文 HTTP/Telnet 远程运维核心主机（未采用合规密码通道）";
    return base;
  }

  throw new RangeError(`未知密评预设: ${name}`);
}

function normalizeObjectEntry(obj, idx, indId) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new TypeError(`指标 ${indId} 的 objects[${idx}] 必须为对象`);
  }
  const applicable = obj.applicable !== false;
  return {
    id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `obj-${idx + 1}`,
    name: typeof obj.name === "string" ? obj.name : `测评对象 ${idx + 1}`,
    applicable,
    d: normalizeBit(obj.d ?? 0, `${indId}.objects[${idx}].d`),
    a: normalizeBit(obj.a ?? 0, `${indId}.objects[${idx}].a`),
    k: normalizeBit(obj.k ?? 0, `${indId}.objects[${idx}].k`),
    note: typeof obj.note === "string" ? obj.note : "",
  };
}

function normalizeCompensationEntry(comp, idx) {
  if (!comp || typeof comp !== "object" || Array.isArray(comp)) {
    throw new TypeError(`弥补记录 compensations[${idx}] 必须为对象`);
  }
  const targetIndicatorId = String(comp.targetIndicatorId || "").trim();
  if (!INDICATOR_MAP.has(targetIndicatorId)) {
    throw new RangeError(`弥补记录 compensations[${idx}] 指向未知指标 ID: ${targetIndicatorId}`);
  }
  let rawCompScore = 0.5;
  if (comp.compensatedScore !== undefined) {
    if (
      comp.compensatedScore === null
      || typeof comp.compensatedScore === "boolean"
      || (typeof comp.compensatedScore === "string" && comp.compensatedScore.trim() === "")
    ) {
      throw new RangeError(
        `弥补记录 compensations[${idx}].compensatedScore 必须为 [0, 1.0] 内的有效数字（收到: ${String(comp.compensatedScore)}）`
      );
    }
    rawCompScore = Number(comp.compensatedScore);
  }
  if (!Number.isFinite(rawCompScore) || rawCompScore < 0 || rawCompScore > 1) {
    throw new RangeError(
      `弥补记录 compensations[${idx}].compensatedScore 必须在 [0, 1.0] 范围内（收到: ${String(comp.compensatedScore)}）`
    );
  }
  return {
    id: typeof comp.id === "string" && comp.id.trim() ? comp.id.trim() : `comp-${idx + 1}`,
    targetIndicatorId,
    description: typeof comp.description === "string" ? comp.description : "",
    compensatedScore: rawCompScore,
    enabled: comp.enabled !== false,
    mitigatesHighRisk: comp.mitigatesHighRisk === true,
  };
}

/**
 * 规范化并校验评估状态对象（纯函数，不修改入参）。
 */
export function normalizeGmEvalState(rawState) {
  if (!rawState || typeof rawState !== "object" || Array.isArray(rawState)) {
    throw new TypeError("评估工程数据必须为非空 JSON 对象");
  }
  const lv = assertLevel(rawState.level ?? 3);
  const rawIndicators = rawState.indicators;
  if (rawIndicators !== undefined && (!rawIndicators || typeof rawIndicators !== "object" || Array.isArray(rawIndicators))) {
    throw new TypeError("评估工程字段 indicators 必须为键值映射对象");
  }
  if (rawIndicators) {
    for (const k of Object.keys(rawIndicators)) {
      if (!INDICATOR_MAP.has(k)) {
        throw new RangeError(`存在未知测评指标 ID: ${k}`);
      }
    }
  }
  const indicators = {};
  for (const ind of GB39786_INDICATORS) {
    const provided = rawIndicators && rawIndicators[ind.id];
    const fallback = makeDefaultIndicatorState(ind, lv, false);
    if (!provided) {
      indicators[ind.id] = fallback;
      continue;
    }
    if (typeof provided !== "object" || Array.isArray(provided)) {
      throw new TypeError(`指标 ${ind.id} 的配置必须为对象`);
    }
    const applicable = provided.applicable === undefined ? fallback.applicable : Boolean(provided.applicable);
    const highRisk = provided.highRisk === undefined ? undefined : Boolean(provided.highRisk);
    const record = provided.record === undefined ? "" : String(provided.record);

    if (ind.kind === "technical") {
      const objects = Array.isArray(provided.objects)
        ? provided.objects.map((o, idx) => normalizeObjectEntry(o, idx, ind.id))
        : [];
      const d = provided.d === undefined ? (objects.length ? objects[0].d : fallback.d) : normalizeBit(provided.d, `${ind.id}.d`);
      const a = provided.a === undefined ? (objects.length ? objects[0].a : fallback.a) : normalizeBit(provided.a, `${ind.id}.a`);
      const k = provided.k === undefined ? (objects.length ? objects[0].k : fallback.k) : normalizeBit(provided.k, `${ind.id}.k`);
      indicators[ind.id] = { applicable, d, a, k, objects, highRisk, record };
    } else {
      const status = provided.status === undefined
        ? fallback.status
        : normalizeManagementStatus(provided.status, `${ind.id}.status`);
      indicators[ind.id] = { applicable, status, highRisk, record };
    }
  }

  let compensations = [];
  if (rawState.compensations !== undefined) {
    if (!Array.isArray(rawState.compensations)) {
      throw new TypeError("compensations 必须为数组");
    }
    compensations = rawState.compensations.map((c, idx) => normalizeCompensationEntry(c, idx));
  }

  return {
    schemaVersion: 1,
    format: "ebcrypto-gm-eval-v1",
    standard: GM_EVAL_STANDARDS.basicReq,
    evalSpec: GM_EVAL_STANDARDS.evalReq,
    level: lv,
    systemName: rawState.systemName === undefined ? "" : String(rawState.systemName),
    assessor: rawState.assessor === undefined ? "" : String(rawState.assessor),
    assessmentDate: rawState.assessmentDate === undefined ? "" : String(rawState.assessmentDate),
    indicators,
    compensations,
  };
}

function scoreToVerdictLabel(score) {
  if (score >= 1 - 1e-12) return "符合";
  if (score > 0) return "部分符合";
  return "不符合";
}

/**
 * 执行 GB/T 39786-2021 + GB/T 43206-2023（原 GM/T 0115-2021）量化评估核心计算。
 * 支持：
 *   1. 一至四级指标适用性与分级权重（应 1.0 / 宜 0.7 / 可 0.4 / — 0）
 *   2. 技术指标 D/A/K 模型与多测评对象算术均值
 *   3. 管理指标三档评分（1.0 / 0.5 / 0.0）
 *   4. 指标级 N/A 权重层面内自动归一化、整层面 N/A 权重跨层面比例重分配
 *   5. 弥补记录修正（上限 1.0，绝不静默绕过高风险一票否决提示）
 *   6. 综合结论判定（符合 = 100 无高风险；基本符合 >= 60 无高风险；不符合 < 60 或存在高风险）
 */
export function evaluateGmAssessment(assessmentState, options = {}) {
  const state = normalizeGmEvalState(assessmentState);
  const lv = state.level;
  const autoHighRiskCheck = options?.autoHighRiskCheck !== false;

  const compByTarget = new Map();
  for (const comp of state.compensations) {
    if (!compByTarget.has(comp.targetIndicatorId)) compByTarget.set(comp.targetIndicatorId, []);
    compByTarget.get(comp.targetIndicatorId).push(comp);
  }

  const appliedCompensations = [];
  const highRiskIndicators = [];
  const compensationNotices = [];
  const evaluatedIndicators = [];

  for (const ind of GB39786_INDICATORS) {
    const indState = state.indicators[ind.id];
    const modality = ind.modalities[lv];
    const clause = ind.clauses[lv];
    const baseWeight = MODALITY_WEIGHTS[modality];
    // 若用户显式将标准中 "—" 项启用为适用，赋予最低权重 0.4（可）以避免权重为 0 导致除法失效
    const weight = indState.applicable ? (baseWeight > 0 ? baseWeight : 0.4) : 0;

    let effectiveApplicable = indState.applicable;
    let rawScore = null;
    let objectDetails = [];

    if (effectiveApplicable) {
      if (ind.kind === "technical") {
        if (indState.objects.length > 0) {
          objectDetails = indState.objects.map((o) => ({
            ...o,
            score: o.applicable ? scoreDakUnit(o.d, o.a, o.k) : null,
          }));
          const activeObjs = objectDetails.filter((o) => o.applicable);
          if (activeObjs.length === 0) {
            effectiveApplicable = false;
          } else {
            const sum = activeObjs.reduce((acc, o) => acc + o.score, 0);
            rawScore = sum / activeObjs.length;
          }
        } else {
          rawScore = scoreDakUnit(indState.d, indState.a, indState.k);
        }
      } else {
        rawScore = MANAGEMENT_STATUS_SCORES[indState.status];
      }
    }

    const effectiveWeight = effectiveApplicable ? weight : 0;
    const comps = compByTarget.get(ind.id) || [];
    let finalScore = rawScore;
    let compensated = false;
    let bestComp = null;

    if (effectiveApplicable) {
      for (const comp of comps) {
        if (!comp.enabled) continue;
        const candidate = Math.min(1.0, Math.max(finalScore, comp.compensatedScore));
        if (candidate > finalScore || (comp.mitigatesHighRisk && indState.highRisk !== false)) {
          bestComp = comp;
        }
        if (candidate > finalScore) {
          finalScore = candidate;
          compensated = true;
        }
        appliedCompensations.push({
          ...comp,
          rawScoreBefore: rawScore,
          finalScoreAfter: finalScore,
          active: true,
        });
      }
    } else {
      for (const comp of comps) {
        if (!comp.enabled) continue;
        appliedCompensations.push({
          ...comp,
          rawScoreBefore: null,
          finalScoreAfter: null,
          active: false,
          skippedReason: "indicator_not_applicable",
        });
      }
    }

    // 高风险判定（绝不允许通过单纯数值弥补静默取消高风险否决警示）
    const isAutoHighRisk = effectiveApplicable
      && autoHighRiskCheck
      && ind.highRiskAtLevels.includes(lv)
      && rawScore === 0;
    let isHighRisk = false;
    let highRiskReason = "";

    if (effectiveApplicable) {
      if (indState.highRisk === true) {
        isHighRisk = true;
        highRiskReason = "评估人员显式标记高风险项";
      } else if (indState.highRisk === false) {
        isHighRisk = false;
        if (isAutoHighRisk) {
          compensationNotices.push(
            `${ind.domainId}/${ind.id} (${ind.name}) 原始得分为 0，已由评估人员人工解除自动高风险标记`
          );
        }
      } else if (isAutoHighRisk) {
        isHighRisk = true;
        highRiskReason = `第${lv}级关键“应”项（${clause} ${ind.name}）原始测评结果为不符合 (D=0)`;
      }
    }

    if (isHighRisk && bestComp) {
      compensationNotices.push(
        `[${ind.id} ${ind.name}] 已记录弥补控制将量化分值由 ${rawScore.toFixed(2)} 修正为 ${finalScore.toFixed(2)}，但高风险一票否决警示仍保留（需整改或评估师显式确认等效缓解）`
      );
    }

    const row = {
      id: ind.id,
      domainId: ind.domainId,
      kind: ind.kind,
      name: ind.name,
      nameEn: ind.nameEn,
      requirement: ind.requirement,
      clause,
      modality,
      weight: effectiveWeight,
      nominalWeight: baseWeight,
      applicable: effectiveApplicable,
      d: ind.kind === "technical" ? indState.d : null,
      a: ind.kind === "technical" ? indState.a : null,
      k: ind.kind === "technical" ? indState.k : null,
      status: ind.kind === "management" ? indState.status : null,
      objects: objectDetails,
      objectCount: objectDetails.length,
      rawScore,
      finalScore,
      compensated,
      compensationIds: comps.filter((c) => c.enabled).map((c) => c.id),
      compensationNote: comps.filter((c) => c.enabled).map((c) => c.description).filter(Boolean).join("; "),
      verdict: effectiveApplicable ? scoreToVerdictLabel(finalScore) : "不适用",
      highRisk: isHighRisk,
      highRiskReason,
      highRiskInput: indState.highRisk,
      record: indState.record,
    };

    evaluatedIndicators.push(row);
    if (isHighRisk) {
      highRiskIndicators.push({
        id: row.id,
        domainId: row.domainId,
        clause: row.clause,
        name: row.name,
        rawScore: row.rawScore,
        finalScore: row.finalScore,
        compensated: row.compensated,
        reason: highRiskReason,
      });
    }
  }

  // 第一遍：计算各层面内适用指标归一化得分
  const domainDrafts = GB39786_DOMAINS.map((dom) => {
    const items = evaluatedIndicators.filter((item) => item.domainId === dom.id);
    const activeItems = items.filter((item) => item.applicable);
    const weightSum = activeItems.reduce((acc, item) => acc + item.weight, 0);
    const applicable = activeItems.length > 0 && weightSum > 0;
    const nominalWeight = dom.weightsByLevel[lv] ?? dom.weight;
    let normalizedRatio = null;
    let rawDomainScore = 0;

    if (applicable) {
      const weightedSum = activeItems.reduce((acc, item) => acc + item.weight * item.finalScore, 0);
      normalizedRatio = weightedSum / weightSum;
      rawDomainScore = nominalWeight * normalizedRatio;
    }

    return {
      id: dom.id,
      order: dom.order,
      kind: dom.kind,
      name: dom.name,
      nameEn: dom.nameEn,
      clausePrefix: dom.clausePrefix[lv],
      nominalWeight,
      effectiveWeight: applicable ? nominalWeight : 0,
      applicable,
      applicableCount: activeItems.length,
      totalIndicatorCount: items.length,
      applicableWeightSum: round4(weightSum),
      normalizedRatio,
      rawScore: rawDomainScore,
      score: applicable ? round2(rawDomainScore) : 0,
      effectiveContribution: 0,
      redistributed: false,
      indicators: items,
    };
  });

  // 第二遍：若存在整层面 N/A，将该层面权重按适用层面名义权重比例重分配
  const applicableDomains = domainDrafts.filter((d) => d.applicable);
  const applicableDomainWeightSum = applicableDomains.reduce((acc, d) => acc + d.nominalWeight, 0);
  const allDomainsNotApplicable = applicableDomains.length === 0 || applicableDomainWeightSum <= 0;
  const hasRedistribution = !allDomainsNotApplicable && applicableDomainWeightSum !== 100;

  let exactTotalScore = 0;
  let technicalScoreExact = 0;
  let managementScoreExact = 0;

  if (!allDomainsNotApplicable) {
    const scaleFactor = 100 / applicableDomainWeightSum;
    for (const d of domainDrafts) {
      if (!d.applicable) {
        d.effectiveWeight = 0;
        d.effectiveContribution = 0;
        d.redistributed = true;
        continue;
      }
      const exactEffectiveWeight = d.nominalWeight * scaleFactor;
      const contrib = exactEffectiveWeight * d.normalizedRatio;
      d.effectiveWeight = round4(exactEffectiveWeight);
      d.effectiveContribution = round2(contrib);
      d.redistributed = hasRedistribution;
      exactTotalScore += contrib;
      if (d.kind === "technical") technicalScoreExact += contrib;
      else managementScoreExact += contrib;
    }
  }

  const totalScore = round2(exactTotalScore);
  const technicalScore = round2(technicalScoreExact);
  const managementScore = round2(managementScoreExact);

  const activeIndicators = evaluatedIndicators.filter((i) => i.applicable);
  const allApplicablePerfect = !allDomainsNotApplicable
    && activeIndicators.every((i) => i.finalScore >= 1 - 1e-12);
  const highRiskCount = highRiskIndicators.length;

  let verdict = "不符合";
  let verdictCode = "non_compliant";
  if (allDomainsNotApplicable) {
    verdict = "不适用";
    verdictCode = "not_applicable";
  } else if (highRiskCount > 0 || totalScore < 60) {
    verdict = "不符合";
    verdictCode = "non_compliant";
  } else if (allApplicablePerfect && exactTotalScore >= 100 - 1e-9) {
    verdict = "符合";
    verdictCode = "compliant";
  } else {
    verdict = "基本符合";
    verdictCode = "basically_compliant";
  }

  const highRiskNotice = highRiskCount > 0
    ? `检测到 ${highRiskCount} 项高风险问题（${highRiskIndicators.map((h) => `${h.clause} ${h.name}`).join("、")}），依据高风险一票否决原则，综合结论直接判定为「不符合」。`
    : (compensationNotices.length > 0 ? compensationNotices.join("；") : "");

  return {
    schemaVersion: 1,
    standard: GM_EVAL_STANDARDS.basicReq,
    evalSpec: GM_EVAL_STANDARDS.evalReq,
    level: lv,
    levelLabel: LEVEL_NAMES[lv].zh,
    levelLabelEn: LEVEL_NAMES[lv].en,
    systemName: state.systemName,
    assessor: state.assessor,
    assessmentDate: state.assessmentDate,
    totalScore,
    exactTotalScore,
    verdict,
    verdictCode,
    technicalScore,
    managementScore,
    applicableDomainWeightSum,
    hasDomainWeightRedistribution: hasRedistribution,
    allDomainsNotApplicable,
    highRiskCount,
    highRiskIndicators,
    highRiskNotice,
    compensationCount: appliedCompensations.filter((c) => c.active).length,
    appliedCompensations,
    compensationNotices,
    domains: domainDrafts,
    indicators: evaluatedIndicators,
    summary: {
      totalIndicators: evaluatedIndicators.length,
      applicableIndicators: activeIndicators.length,
      notApplicableIndicators: evaluatedIndicators.length - activeIndicators.length,
      compliantCount: activeIndicators.filter((i) => i.finalScore >= 1 - 1e-12).length,
      partialCount: activeIndicators.filter((i) => i.finalScore > 0 && i.finalScore < 1 - 1e-12).length,
      nonCompliantCount: activeIndicators.filter((i) => i.finalScore <= 0).length,
      compensatedCount: activeIndicators.filter((i) => i.compensated).length,
      highRiskCount,
    },
  };
}

function ensureEvaluatedResult(input) {
  if (input && typeof input === "object" && Array.isArray(input.domains) && typeof input.totalScore === "number") {
    return input;
  }
  return evaluateGmAssessment(input);
}

/**
 * 导出标准 Markdown 量化评估报告（纯函数、离线可用）。
 */
export function exportGmEvalMarkdown(resultOrState) {
  const res = ensureEvaluatedResult(resultOrState);
  const lines = [];
  lines.push(`# 商用密码应用安全性评估量化评估报告`);
  lines.push("");
  lines.push(`- **依据标准**：${res.standard} / ${res.evalSpec}`);
  lines.push(`- **安全保护等级**：${res.levelLabel} (${res.levelLabelEn})`);
  if (res.systemName) lines.push(`- **信息系统名称**：${res.systemName}`);
  if (res.assessor) lines.push(`- **测评机构/人员**：${res.assessor}`);
  if (res.assessmentDate) lines.push(`- **测评日期**：${res.assessmentDate}`);
  lines.push(`- **量化总分**：**${res.totalScore.toFixed(2)} / 100.00**（技术要求 ${res.technicalScore.toFixed(2)} + 管理要求 ${res.managementScore.toFixed(2)}）`);
  lines.push(`- **综合结论**：**${res.verdict}**`);
  lines.push(`- **高风险项数**：${res.highRiskCount} | **有效弥补项数**：${res.compensationCount}`);
  lines.push(`- **指标统计**：适用 ${res.summary.applicableIndicators} 项 / 不适用 ${res.summary.notApplicableIndicators} 项（符合 ${res.summary.compliantCount}，部分符合 ${res.summary.partialCount}，不符合 ${res.summary.nonCompliantCount}）`);
  lines.push("");

  if (res.highRiskNotice) {
    lines.push(`> **高风险与一票否决提示**：${res.highRiskNotice}`);
    lines.push("");
  }

  if (res.hasDomainWeightRedistribution) {
    lines.push(`> **层面权重重分配说明**：存在整层面不适用情形（适用层面原权重和 = ${res.applicableDomainWeightSum}），已按比例重分配至其余适用层面以维持满分 100 分。`);
    lines.push("");
  }

  lines.push("## 一、八大安全层面得分汇总");
  lines.push("");
  lines.push("| 层面 | 类别 | 名义权重 | 有效权重 | 适用指标 | 归一化得分率 | 有效得分 |");
  lines.push("|---|---|---:|---:|---:|---:|---:|");
  for (const d of res.domains) {
    const kindLbl = d.kind === "technical" ? "技术要求" : "管理要求";
    const ratioStr = d.applicable ? `${(d.normalizedRatio * 100).toFixed(2)}%` : "N/A";
    const effScoreStr = d.applicable ? d.effectiveContribution.toFixed(2) : "不适用";
    lines.push(
      `| ${d.name} (${d.clausePrefix}) | ${kindLbl} | ${d.nominalWeight} | ${d.effectiveWeight.toFixed(2)} | ${d.applicableCount}/${d.totalIndicatorCount} | ${ratioStr} | ${effScoreStr} |`
    );
  }
  lines.push("");

  lines.push("## 二、全量测评指标明细");
  lines.push("");
  lines.push("| 编号 | 层面 | 条款 | 指标要求 | 级别 | 权重 | 适用 | D/A/K 或状态 | 原始分 | 弥补后 | 结论 | 高风险 | 测评记录与弥补说明 |");
  lines.push("|---|---|---|---|---|---:|:---:|---|---:|---:|---|---|---|");
  for (const ind of res.indicators) {
    const domName = DOMAIN_MAP.get(ind.domainId)?.name || ind.domainId;
    const dakOrStatus = !ind.applicable
      ? "不适用"
      : ind.kind === "technical"
        ? (ind.objectCount > 0 ? `${ind.objectCount}对象均值` : `D=${ind.d} A=${ind.a} K=${ind.k}`)
        : (ind.status === "compliant" ? "符合" : ind.status === "partial" ? "部分符合" : "不符合");
    const rawStr = ind.applicable ? ind.rawScore.toFixed(2) : "N/A";
    const finalStr = ind.applicable ? ind.finalScore.toFixed(2) : "N/A";
    const hrStr = ind.highRisk ? "是" : "否";
    const noteParts = [ind.record, ind.compensationNote ? `弥补: ${ind.compensationNote}` : ""].filter(Boolean);
    const noteEsc = noteParts.join(" | ").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    lines.push(
      `| \`${ind.id}\` | ${domName} | ${ind.clause} | ${ind.name} | ${ind.modality} | ${ind.weight.toFixed(1)} | ${ind.applicable ? "是" : "否"} | ${dakOrStatus} | ${rawStr} | ${finalStr} | ${ind.verdict} | ${hrStr} | ${noteEsc} |`
    );
  }
  lines.push("");

  if (res.appliedCompensations.length > 0) {
    lines.push("## 三、风险弥补记录");
    lines.push("");
    lines.push("| 序号 | 目标指标 | 状态 | 弥补前 | 弥补后 | 弥补控制说明 |");
    lines.push("|---|---|---|---:|---:|---|");
    for (const c of res.appliedCompensations) {
      const targetName = INDICATOR_MAP.get(c.targetIndicatorId)?.name || c.targetIndicatorId;
      const st = c.active ? "已生效" : "跳过(指标不适用)";
      const before = c.rawScoreBefore == null ? "N/A" : c.rawScoreBefore.toFixed(2);
      const after = c.finalScoreAfter == null ? "N/A" : c.finalScoreAfter.toFixed(2);
      const descEsc = String(c.description || "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
      lines.push(`| ${c.id} | \`${c.targetIndicatorId}\` ${targetName} | ${st} | ${before} | ${after} | ${descEsc} |`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

function csvCell(val) {
  const s = val == null ? "" : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * 导出 RFC 4180 CSV 指标评分表（可选 UTF-8 BOM 以适配 Excel）。
 */
export function exportGmEvalCsv(resultOrState, options = {}) {
  const res = ensureEvaluatedResult(resultOrState);
  const bom = options?.bom === true ? "\uFEFF" : "";
  const headers = [
    "domainId",
    "domainName",
    "indicatorId",
    "clause",
    "indicatorName",
    "modality",
    "weight",
    "applicable",
    "d",
    "a",
    "k",
    "rawScore",
    "finalScore",
    "verdict",
    "highRisk",
    "objectCount",
    "compensationNote",
    "record",
  ];
  const rows = [headers.join(",")];
  for (const ind of res.indicators) {
    const domName = DOMAIN_MAP.get(ind.domainId)?.name || ind.domainId;
    rows.push([
      ind.domainId,
      domName,
      ind.id,
      ind.clause,
      ind.name,
      ind.modality,
      ind.weight.toFixed(2),
      ind.applicable ? "true" : "false",
      ind.applicable && ind.kind === "technical" ? ind.d : "",
      ind.applicable && ind.kind === "technical" ? ind.a : "",
      ind.applicable && ind.kind === "technical" ? ind.k : "",
      ind.applicable ? ind.rawScore.toFixed(4) : "",
      ind.applicable ? ind.finalScore.toFixed(4) : "",
      ind.verdict,
      ind.highRisk ? "true" : "false",
      ind.objectCount,
      ind.compensationNote || "",
      ind.record || "",
    ].map(csvCell).join(","));
  }
  return bom + rows.join("\r\n");
}

/**
 * 导出无损 JSON 评估工程文件（可由 importGmEvalJson 原样恢复）。
 */
export function exportGmEvalJson(state) {
  const normalized = normalizeGmEvalState(state);
  return JSON.stringify(normalized, null, 2);
}

/**
 * 解析并校验 JSON 评估工程文件字符串，返回规范化 state。
 */
export function importGmEvalJson(jsonStr) {
  if (typeof jsonStr !== "string" || !jsonStr.trim()) {
    throw new Error("导入内容不能为空，请提供有效的 JSON 评估工程文本");
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(`JSON 解析失败: ${err?.message || String(err)}`);
  }
  return normalizeGmEvalState(parsed);
}

/**
 * 将现有评估状态迁移到新安全保护等级（保留已有测评记录、对象与弥补条目，
 * 对原本为当前等级 “—” 且未手工启用或未录对象的指标按新等级重新套用默认适用性）。
 */
export function switchGmEvalLevel(state, nextLevel) {
  const current = normalizeGmEvalState(state);
  const lv = assertLevel(nextLevel);
  if (current.level === lv) return current;
  const oldLv = current.level;
  const nextIndicators = {};
  for (const ind of GB39786_INDICATORS) {
    const prev = current.indicators[ind.id];
    const wasDefaultApplicable = ind.modalities[oldLv] !== "—";
    const nextDefaultApplicable = ind.modalities[lv] !== "—";
    const touchedRecord = Boolean(prev.record && prev.record.trim());
    const hasObjects = ind.kind === "technical" && prev.objects.length > 0;
    const keepManualOverride = prev.applicable !== wasDefaultApplicable || touchedRecord || hasObjects;
    nextIndicators[ind.id] = {
      ...prev,
      applicable: keepManualOverride ? prev.applicable : nextDefaultApplicable,
      ...(ind.kind === "technical" ? { objects: prev.objects.map((o) => ({ ...o })) } : {}),
    };
  }
  return {
    ...current,
    level: lv,
    indicators: nextIndicators,
    compensations: current.compensations.map((c) => ({ ...c })),
  };
}

function resolveUtf8Input(text, rawBytes) {
  if (rawBytes && typeof rawBytes.length === "number" && rawBytes.length > 0) {
    const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    if (!text || !text.trim() || decoded !== text) return decoded;
  }
  return String(text ?? "");
}

export function gmEvalScoreRun(text, p = {}) {
  const preset = String(p?.preset || "json").trim();
  const levelOpt = Number(p?.level ?? 0);
  const outputFormat = String(p?.outputFormat || "markdown").trim();
  if (!["markdown", "json", "csv"].includes(outputFormat)) {
    throw new RangeError(`不支持的输出格式: ${outputFormat}`);
  }

  let state;
  if (preset === "json") {
    const rawText = resolveUtf8Input(text, p?.rawBytes);
    if (!rawText.trim()) {
      throw new Error("请在主输入框提供评估工程 JSON，或将「预设模式」切换为内置演示/全符合基准");
    }
    state = importGmEvalJson(rawText);
    if (levelOpt >= 1 && levelOpt <= 4) {
      state = switchGmEvalLevel(state, levelOpt);
    }
  } else {
    state = getGmEvalPreset(preset, levelOpt >= 1 && levelOpt <= 4 ? levelOpt : undefined);
  }

  const result = evaluateGmAssessment(state);
  if (outputFormat === "json") return JSON.stringify(result, null, 2);
  if (outputFormat === "csv") return exportGmEvalCsv(result);
  return exportGmEvalMarkdown(result);
}

register({
  id: "gmEvalScore",
  cat: "analysis",
  name: "密评量化评估计算（GB/T 39786-2021）",
  desc: "依据 GB/T 39786-2021 与 GB/T 43206-2023（原 GM/T 0115-2021）对 8 大安全层面 41 项指标执行 D/A/K 量化打分、N/A 权重归一化、弥补修正与高风险一票否决判定",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:cryptography", "purpose:compliance", "data:structured"],
  acceptsBytes: true,
  noAuto: true,
  params: [
    {
      key: "preset",
      label: "评估输入模式 / 预设",
      labelKey: "param.gmEvalScore.preset",
      type: "select",
      default: "json",
      options: [
        { value: "json", label: "解析主输入 JSON 评估工程" },
        { value: "demo_l3", label: "内置三级典型系统演示" },
        { value: "compliant_l1", label: "第一级全符合基准 (100分)" },
        { value: "compliant_l2", label: "第二级全符合基准 (100分)" },
        { value: "compliant_l3", label: "第三级全符合基准 (100分)" },
        { value: "compliant_l4", label: "第四级全符合基准 (100分)" },
        { value: "high_risk_demo", label: "高风险一票否决演示" },
      ],
    },
    {
      key: "level",
      label: "安全保护等级覆盖",
      labelKey: "param.gmEvalScore.level",
      type: "select",
      default: "0",
      options: [
        { value: "0", label: "沿用 JSON / 预设等级" },
        { value: "1", label: "第一级 (Level 1)" },
        { value: "2", label: "第二级 (Level 2)" },
        { value: "3", label: "第三级 (Level 3)" },
        { value: "4", label: "第四级 (Level 4)" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出报告格式",
      labelKey: "param.gmEvalScore.outputFormat",
      type: "select",
      default: "markdown",
      options: [
        { value: "markdown", label: "Markdown 量化评估报告" },
        { value: "json", label: "JSON 结构化评估结果" },
        { value: "csv", label: "CSV 指标评分表" },
      ],
    },
  ],
  run: gmEvalScoreRun,
});
