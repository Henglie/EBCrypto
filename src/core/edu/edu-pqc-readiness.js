/*
 * edu-pqc-readiness.js — pqcReadinessAudit 中文科普卡分片。
 * 契约：纯数据导出对象、无 import、无副作用；aka >= 15；所有示例附可执行 run 规格。
 */
export default {
  pqcReadinessAudit: {
    what: "纯离线后量子密码（PQC）迁移就绪度与 CBOM 合规审计工具：自动解析 CycloneDX 1.6 CBOM JSON、PEM X.509 证书 / PKCS#10 CSR / SPKI 公钥与纯文本算法清单，对照 NSA CNSA 2.0（2025/2027/2030/2033 节点）、NIST IR 8547（Final, Oct 2026：2030 弃用 / 2035 禁用）与 2026-12 加速迁移基线输出量子风险评级、密码敏捷度（数学家族多样性）诊断、Markdown 审计报告与 CycloneDX 1.6 CBOM JSON。",
    principle:
      "密码资产清点（Cryptographic Discovery & Inventory）是组织实施后量子迁移的第一步。经典公钥算法（RSA、ECDSA、ECDH、EdDSA、XDH、DH、DSA、SM2、SM9）的困难性依赖大整数分解或离散对数问题，在容错量子计算机（CRQC）上可被 **Shor 算法**在多项式时间攻破，量子安全位归零（$b_{\\mathrm{q}} = 0$）；而对称密码与杂凑函数仅受 **Grover 搜索**二次加速影响，密钥空间有效折半（$b_{\\mathrm{q}} = k / 2$）。\n\n" +
      "本工具依据四项核心现行规范与 2026 年末行业共识执行确定性离线映射：\n" +
      "- **ECMA-424 / CycloneDX 1.6 CBOM**：读取 `components[]` 中的 `cryptoProperties`（`algorithmProperties`、`certificateProperties`、`protocolProperties` 与 `relatedCryptoMaterialProperties`），通过 `bom-ref` 关联证书有效期与底层算法，并回吐补全合规与数学家族属性的 CycloneDX 1.6 JSON。\n" +
      "- **NSA CNSA 2.0**：面向高保障与国家安全系统（NSS），核定后量子与对称基线为 `ML-KEM-1024`（FIPS 203）、`ML-DSA-87`（FIPS 204）、`LMS` / `XMSS`（SP 800-208）、`AES-256`（FIPS 197）及 `SHA-384` / `SHA-512`（FIPS 180-4），对应 2025（优先启用）、2027（新购强制）、2030（Web/云/网络/软件固件签名独占）与 2033（全量独占）里程碑。\n" +
      "- **NIST IR 8547 (Final, Oct 2026)**：确立商用与联邦迁移总时间表——112 位经典公钥算法（如 `RSA-2048`、`DH-2048`）于 **2030** 年后弃用，所有易受 Shor 攻击的经典公钥体系于 **2035** 年后全面禁用，过渡期认可 `ML-KEM`、`ML-DSA`、`SLH-DSA` 与 `X25519MLKEM768` 等 RFC 10024 混合方案。\n" +
      "- **2026-12 加速迁移基线与密码敏捷度（Crypto-Agility）**：2026 年 12 月美国 ONCD/NSA/CISA 联合通报前沿 AI 辅助密码分析在经典公钥数学（尤其是 ECC 与分解体系）上发现未公开弱点，虽暂无公开实破利用或被分解的 RSA-2048，但主流基础设施已将 PQC 迁移目标前移至 **2027 H1**；同时，尽管 2026 年 11 月末结构化格（Ring/Module-LWE）的拟多项式量子算法仍属理论级“天文复杂度”（$>2^{1000}$ 量子运算，FIPS 203/204 在工程上依然安全），审计器仍会检测 PQC 资产是否单一集中于结构化格，并建议预留基于编码（`HQC` / `Classic McEliece`）、杂凑（`SLH-DSA` / `LMS` / `XMSS`）或非结构化格（`FrodoKEM`）的多家族切换能力。",
    formulas: [
      {
        tex: "b_{\\mathrm{q}}(\\text{RSA/ECC/DH/SM2}) = 0, \\qquad b_{\\mathrm{q}}(\\text{Symmetric}_k) = \\frac{k}{2}",
        caption: "Shor 算法与 Grover 算法对非对称与对称原语的渐近量子安全位影响",
      },
      {
        tex: "S_{\\mathrm{ready}} = \\mathrm{round}\\!\\left(\\frac{1}{N}\\sum_{i=1}^{N} w(r_i)\\right), \\quad w \\in \\{100, 85, 60, 20, 0, 30\\}",
        caption: "按风险等级（SAFE / LOW / MEDIUM / HIGH / CRITICAL / UNKNOWN）加权的 0-100 迁移就绪度评分",
      },
    ],
    usage:
      "在输入区直接粘贴 **CycloneDX 1.6 CBOM JSON**、单个或多个 **PEM X.509 证书 / CSR / SPKI 公钥**（含 `-----BEGIN ...-----` 块），或按行书写的 **算法清单 / TLS 密码套件**：\n" +
      "- `inputFormat`：默认 `auto` 自动判别；也可显式锁定 `cbom`、`pem` 或 `list`；\n" +
      "- `profile`：选择 `both`（双标准联合审计）、`cnsa2`（严格按 NSA CNSA 2.0 5 级门限核查）、`nist8547`（按 NIST IR 8547 商用标准核查）或 `accelerated2027`（按 2026-12 ONCD/NSA/CISA 联合通报与 2027 H1 加速基线将所有独立经典公钥在 `targetYear >= 2027` 时升级为 `CRITICAL`）；\n" +
      "- `targetYear`：目标合规年份（`2025`–`2045`，默认 `2030`），用于判定证书到期时间与阶段截止线紧迫度；\n" +
      "- `outputFormat`：主视图支持 `markdown`（可读审计报告）、`cbom`（可直接归档的 CycloneDX 1.6 CBOM JSON）或 `json`（完整结构化结果），同时提供 `.md` 与 `.cdx.json` 一键下载产物。",
    examples: [
      {
        in: "Gateway TLS: RSA-2048\nAuth Signing: ECDSA P-256\nStorage Cipher: AES-128\nPQ KEM Pilot: ML-KEM-1024\nFirmware Sign: LMS",
        param: "inputFormat=list, profile=both, targetYear=2030, outputFormat=markdown",
        out: "CRITICAL_REMEDIATION_REQUIRED",
        desc: "混合清单审计：同时识别 RSA-2048、ECDSA P-256、AES-128 与合规的 ML-KEM-1024 / LMS",
        run: {
          dir: "run",
          params: {
            inputFormat: "list",
            profile: "both",
            targetYear: 2030,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "{\"bomFormat\":\"CycloneDX\",\"specVersion\":\"1.6\",\"components\":[{\"type\":\"cryptographic-asset\",\"bom-ref\":\"kem-1\",\"name\":\"ML-KEM-1024\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"oid\":\"2.16.840.1.101.3.4.4.3\",\"algorithmProperties\":{\"primitive\":\"kem\",\"parameterSetIdentifier\":\"1024\"}}},{\"type\":\"cryptographic-asset\",\"bom-ref\":\"sig-1\",\"name\":\"ML-DSA-87\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"oid\":\"2.16.840.1.101.3.4.3.19\",\"algorithmProperties\":{\"primitive\":\"signature\",\"parameterSetIdentifier\":\"87\"}}},{\"type\":\"cryptographic-asset\",\"bom-ref\":\"aes-1\",\"name\":\"AES-256-GCM\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"algorithmProperties\":{\"primitive\":\"ae\",\"parameterSetIdentifier\":\"256\"}}},{\"type\":\"cryptographic-asset\",\"bom-ref\":\"hash-1\",\"name\":\"SHA-384\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"algorithmProperties\":{\"primitive\":\"hash\",\"parameterSetIdentifier\":\"384\"}}}]}",
        param: "inputFormat=cbom, profile=cnsa2, targetYear=2030, outputFormat=cbom",
        out: "\"pqc:overallVerdict\",\n        \"value\": \"READY\"",
        desc: "解析全量 CNSA 2.0 合规 CycloneDX 1.6 CBOM JSON 并导出带合规属性的 CBOM",
        run: {
          dir: "run",
          params: {
            inputFormat: "cbom",
            profile: "cnsa2",
            targetYear: 2030,
            outputFormat: "cbom",
          },
          match: "contains",
        },
      },
      {
        in: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAGb9ECWmEzf6FQbrBZ9w7lshQhqowtrbLDFw4rXAxZuE=\n-----END PUBLIC KEY-----",
        param: "inputFormat=pem, profile=both, targetYear=2030, outputFormat=markdown",
        out: "`Ed25519`",
        desc: "离线解析 RFC 8410 Ed25519 SPKI PEM 公钥并标记 Shor 风险与 ML-DSA 替代建议",
        run: {
          dir: "run",
          params: {
            inputFormat: "pem",
            profile: "both",
            targetYear: 2030,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "TLS KEM: ML-KEM-768\nApp Sign: ML-DSA-65\nBackup KEM: HQC-192\nRoot Sign: SLH-DSA-256\nBulk: AES-256-GCM",
        param: "inputFormat=list, profile=accelerated2027, targetYear=2027, outputFormat=markdown",
        out: "MULTI_FAMILY_RESILIENT",
        desc: "2026-12 加速迁移基线与多数学家族密码敏捷度评估（结构化格 + 编码 + 杂凑三家族冗余）",
        run: {
          dir: "run",
          params: {
            inputFormat: "list",
            profile: "accelerated2027",
            targetYear: 2027,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "区分标准门槛：`ML-KEM-768`、`ML-DSA-65`、`AES-128` 与 `SHA-256` 在 NIST IR 8547 商用场景下获批，但 NSA CNSA 2.0 明确要求 `ML-KEM-1024`、`ML-DSA-87`、`LMS`/`XMSS`、`AES-256` 与 `SHA-384`/`SHA-512`。",
      "若所有 PQC 资产仅使用 `ML-KEM` / `ML-DSA` / `FN-DSA`（结构化格），报告会提示 `SINGLE_FAMILY_STRUCTURED_LATTICE`——并非说明 FIPS 203/204 已被实破，而是建议从协议层保持向 `HQC` / `Classic McEliece`（编码）、`SLH-DSA` / `LMS` / `XMSS`（杂凑）或 `FrodoKEM`（非结构化格）平滑切换的密码敏捷度。",
      "若粘贴了未加密的 PKCS#8 `PRIVATE KEY` PEM，工具仅在本地内存读取其 `AlgorithmIdentifier` OID/模长元数据，严禁在报告、JSON 或导出 CBOM 中回显任何私钥字节。",
      "若 PEM X.509 证书仍使用经典 RSA/ECC 且 `notAfter` 跨越 2027（加速基线）、2030 或 2035 年，审计报告会自动触发证书超期告警。",
      "国密 `SM2` 与 `SM9` 同样面临 Shor 椭圆曲线离散对数威胁，长期保密业务应提前规划 PQC+SM2 混合过渡；`SM3` 与 `SM4` 不受 Shor 影响。",
    ],
    aka: [
      "PQC 审计",
      "PQC 迁移就绪度",
      "后量子合规检查",
      "CBOM 审计",
      "CycloneDX CBOM",
      "CycloneDX 1.6",
      "密码物料清单",
      "CNSA 2.0",
      "NSA CNSA 2.0",
      "NIST IR 8547",
      "后量子迁移评估",
      "量子安全审计",
      "证书 PQC 检查",
      "X.509 抗量子评估",
      "PQC Readiness Audit",
      "CBOM Auditor",
      "Post-Quantum Compliance",
      "量子迁移时间表",
    ],
  },
};
