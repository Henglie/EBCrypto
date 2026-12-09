/*
 * edu-quantum-resource.js — quantumResourceEst 中文科普卡分片。
 * 契约：纯数据导出对象、无 import、无副作用；aka >= 15；所有示例附可执行 run 规格。
 */
export default {
  quantumResourceEst: {
    what: "可溯源文献级量子密码破译资源与 HNDL 风险估算器：对照 Gidney & Ekerå 2021 与 Gidney 2025（RSA/DH）、Roetteler 2017 / Häner 2020 与 Google Quantum AI 2026（ECC/SM2）、Grassl 2016 / Jaques 2020（AES/SM4/SHA/SM3 在 NIST MAXDEPTH 下的 Grover 代价）、Mosca 不等式与 2026-12 AI 密码分析加速窗口，计算逻辑/物理量子比特数、表面码距、运行时间、并行实例数、DW 代价与迁移紧迫度结论。",
    principle:
      "评估密码系统面临容错量子计算机（CRQC）与前沿算法进展的真实工程门槛，需要严格区分 **容错量子硬件开销**、**经典/AI 辅助密码分析压缩窗口** 与 **后量子格密码理论界**：\n\n" +
      "- **表面码纠错模型**：平面表面码在物理门错误率 $p < p_{\\mathrm{th}} = 10^{-2}$ 时的单周期逻辑错误率近似满足 $\\epsilon_{\\mathrm{cycle}}(p, d) \\approx \\frac{0.1}{d}\\left(\\frac{p}{10^{-2}}\\right)^{(d+1)/2}$，每个逻辑补丁占用约 $2d^2$ 个物理量子比特。\n" +
      "- **RSA / DH（Shor 分解与离散对数）**：**Gidney & Ekerå 2021**（*Quantum* 5, 433）给出 `RSA-2048` 在 $p=10^{-3}, t_c=1\\,\\mu\\mathrm{s}$ 下约需 **2,000 万物理量子比特 / 8 小时**（约 6,190 逻辑比特、码距 $d=27$）；**Gidney 2025**（`arXiv:2505.15917`）结合近似余数算术（RNS）、热冷分层 **Yoked 表面码** 与 **魔态培育（Magic State Cultivation）**，将 `RSA-2048` 压至 **<100 万（约 89.8 万）含噪物理量子比特 / 不足 1 周（约 5 天）**。\n" +
      "- **ECC / SM2（Shor 椭圆曲线离散对数）**：**Roetteler et al. 2017** 需要 $9n + 2\\lceil\\log_2 n\\rceil + 10$ 个逻辑比特，**Häner et al. 2020** 将 256 位曲线降至 2,124 逻辑比特；**Google Quantum AI 2026** 进一步将 256 位曲线（`P-256`、`secp256k1`、`SM2`、`Curve25519`）压缩至 **$\\le 1{,}200$ 逻辑比特、$<500\\mathrm{K}$ 含噪物理比特，在超导时钟下仅需分钟级**。\n" +
      "- **对称密码与杂凑（Grover + NIST `MAXDEPTH`）**：在串行深度硬上限 $M \\in \\{2^{40}, 2^{64}, 2^{96}\\}$ 约束下，Grover 无法线性并行，必须将密钥空间切分到 $S = \\lceil (D_{\\mathrm{serial}}/M)^2 \\rceil$ 台并行量子机上，使总时空代价 $\\mathrm{DW} = D_{\\mathrm{eff}} \\cdot S \\cdot W_{\\mathrm{inst}}$ 呈二次增长，从而保证 `AES-256` 与 `SHA-384` 在可预见未来仍保持计算不可行。\n" +
      "- **Mosca 不等式与 2026-12 AI 密码分析加速预警**：标准模型设数据保密寿命 $X$、迁移耗时 $Y$、CRQC 出现预估 $Z$，当 $X + Y > Z$ 时存在 HNDL 暴露。2026 年 12 月美国 ONCD/NSA/CISA 联合通报前沿 AI 辅助密码分析在经典公钥数学（尤其是 ECC/分解体系）上发现未公开弱点（当前尚无公开实破利用），推动主流基础设施将 PQC 迁移前移至 **2027 H1**；开启 `threatModel = accelerated_2026` 可按压缩规划窗口 $Z_{\\mathrm{eff}} = \\min(Z, Z_{\\mathrm{ai}})$（ECC 取 $2$ 年、RSA/DH 取 $3$ 年）进行对比评估，同时客观澄清 2026 年 11 月末结构化格拟多项式量子算法仍处“天文复杂度”（$>2^{1000}$）阶段，不影响 FIPS 203/204 的实际部署安全。",
    formulas: [
      {
        tex: "\\epsilon_{\\mathrm{cycle}}(p, d) \\approx \\frac{0.1}{d}\\left(\\frac{p}{10^{-2}}\\right)^{(d+1)/2}, \\qquad Q_{\\mathrm{phys}} \\approx Q_{\\mathrm{patches}} \\cdot 2d^2",
        caption: "平面表面码单周期逻辑错误率与物理量子比特开销（Fowler 2012 / Gidney-Ekerå 2021）",
      },
      {
        tex: "S = \\max\\!\\left(1,\\; \\left(\\frac{R_{\\mathrm{full}} \\cdot D_{\\mathrm{oracle}}}{M}\\right)^2\\right), \\qquad \\mathrm{DW} = D_{\\mathrm{eff}} \\cdot S \\cdot W_{\\mathrm{inst}}",
        caption: "NIST MAXDEPTH 深度约束下 Grover 并行实例数 S 与总 DW 成本（Jaques et al. 2020）",
      },
      {
        tex: "X + Y > Z \\implies \\text{HNDL Exposed}, \\qquad Z_{\\mathrm{eff}} = \\min(Z, Z_{\\mathrm{ai}}), \\qquad \\Delta = Z - (X + Y)",
        caption: "Mosca 不等式及 2026-12 AI 密码分析加速压缩规划窗口 Z_eff 对照",
      },
    ],
    usage:
      "主输入区可留空直接使用下方表单参数，也可直接输入目标名（如 `RSA-2048`、`P-256`、`SM2`、`AES-128`、`ALL_COMPARE`）或 JSON 参数覆盖对象（如 `{\"target\":\"RSA-2048\",\"shelfLifeYears\":15,\"migrationYears\":4,\"crqcHorizonYears\":12}`）：\n" +
      "- `target`：选择 RSA/DH、主流及国密 ECC 曲线、AES/SM4/SHA/SM3，或 `ALL_COMPARE` 全原语横向对比表；\n" +
      "- `customBitSize`：填 `0` 使用默认位长，或为 RSA/DH（`512`–`16384`）与 ECC（`160`–`1024`）指定自定义位长；\n" +
      "- `physicalErrorRate` / `cycleTimeUs`：调节物理门错误率 $p \\in [10^{-6}, 5\\times 10^{-3}]$ 与表面码周期 $t_c$（超导默认 `1` us，离子阱可设为 `100` us）；\n" +
      "- `maxDepth`：选择 NIST `MAXDEPTH` 档位（`2^40` / `2^64` / `2^96` / `unbounded`）；\n" +
      "- `shelfLifeYears` ($X$)、`migrationYears` ($Y$)、`crqcHorizonYears` ($Z$)：配置 Mosca HNDL 风险参数；\n" +
      "- `threatModel`：默认 `crqc_baseline`（标准 CRQC 文献基准）；切换 `accelerated_2026` 可叠加 2026-12 ONCD/NSA/CISA 加速迁移窗口 $Z_{\\mathrm{eff}} = \\min(Z, Z_{\\mathrm{ai}})$ 对照评估。",
    examples: [
      {
        in: "",
        param: "target=RSA-2048, physicalErrorRate=0.001, cycleTimeUs=1, X=10, Y=5, Z=10",
        out: "898.7K",
        desc: "RSA-2048 基准对拍：Gidney & Ekerå 2021 (~20M/8h) vs Gidney 2025 (~898K/<1 周) 与 HNDL 暴露判定",
        run: {
          dir: "run",
          params: {
            target: "RSA-2048",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "P-256",
        param: "target=P-256, physicalErrorRate=0.001, cycleTimeUs=1",
        out: "Google Quantum AI 2026",
        desc: "NIST P-256 椭圆曲线对比：Roetteler 2017 / Häner 2020 vs Google Quantum AI 2026 (<500K 物理比特、分钟级)",
        run: {
          dir: "run",
          params: {
            target: "P-256",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "AES-128",
        param: "target=AES-128, maxDepth=64",
        out: "2^97.92",
        desc: "AES-128 在 NIST MAXDEPTH = 2^64 下的 Jaques et al. 2020 Grover DW 成本与并行实例估算",
        run: {
          dir: "run",
          params: {
            target: "AES-128",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "{\"target\":\"SM2\",\"X\":3,\"Y\":2,\"Z\":12}",
        param: "JSON override: SM2 with X=3, Y=2, Z=12",
        out: "HNDL_WINDOW_OPEN",
        desc: "通过 JSON 覆盖估算国密 SM2 的 Google 2026 资源开销并验证 Mosca 正裕度场景 (X+Y < Z)",
        run: {
          dir: "run",
          params: {
            target: "RSA-2048",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "{\"target\":\"P-256\",\"X\":3,\"Y\":2,\"Z\":12,\"threatModel\":\"accelerated_2026\"}",
        param: "JSON override: P-256 with X=3, Y=2, Z=12 under accelerated_2026",
        out: "ACCELERATED_2027_MIGRATION_REQUIRED",
        desc: "2026-12 AI 加速压缩窗口对照：即使标准 CRQC 预估 Z=12 有正裕度，在 ECC 压缩窗口 Z_eff=2 下仍触发 2027 H1 优先迁移",
        run: {
          dir: "run",
          params: {
            target: "P-256",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 3,
            migrationYears: 2,
            crqcHorizonYears: 12,
            threatModel: "accelerated_2026",
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "对比 `RSA-2048`（约 89.8 万物理比特、5 天）与 `P-256` / `SM2`（约 46.1 万物理比特、约 18 分钟）可见：256 位椭圆曲线在量子计算机上的破译门槛反而低于 RSA-2048。",
      "切勿混淆三类新闻：2026 年 12 月经典公钥/ECC 的 AI 密码分析预警（压缩迁移窗口、暂无公开实破）、容错 CRQC 硬件门槛（本工具上表模型）与 2026 年 11 月结构化格拟多项式量子理论界（$>2^{1000}$ 天文复杂度，不构成 FIPS 203/204 实破）。",
      "物理门错误率 $p$ 必须严格低于表面码阈值 $p_{\\mathrm{th}} = 10^{-2}$（本工具上限约束为 $5\\times 10^{-3}$）；若 $p$ 从 $10^{-3}$ 降至 $10^{-4}$，所需表面码距近乎减半、物理量子比特可下降数倍。",
      "对于仅做身份认证而非保密传输的数字签名，被动 HNDL 窃听通常不会造成历史密文泄露，风险窗口主要集中在 $Y > Z$ 时的在线伪造与长期不可抵赖场景。",
      "对称密码与杂凑的 Grover 攻击在 NIST `MAXDEPTH` 限制下受并行二次惩罚，且不受经典公钥 AI 数学弱点影响；但面向 CNSA 2.0 仍推荐 `AES-256` 与 `SHA-384`/`SHA-512`。",
    ],
    aka: [
      "量子资源估算",
      "量子破译估算器",
      "Shor 资源估算",
      "Grover 资源估算",
      "Gidney 2025",
      "Gidney Ekera 2021",
      "Google Quantum AI 2026",
      "HNDL 风险计算",
      "Mosca 不等式",
      "先窃取后解密",
      "NIST MAXDEPTH",
      "量子比特估算",
      "RSA-2048 量子破译",
      "ECC 量子破译",
      "Quantum Resource Estimator",
      "HNDL Calculator",
      "CRQC 资源评估",
      "表面码开销计算",
    ],
  },
};
