/*
 * edu-gm-eval-scoring.en.js — Commercial Cryptography Application Security Assessment Quantitative Scoring (GB/T 39786-2021 / GB/T 43206-2023, ex GM/T 0115-2021) English edu card.
 * Pure data module, no imports, no side effects.
 */
export default {
  gmEvalScore: {
    what:
      "An offline quantitative scoring engine and interactive workbench aligned with **GB/T 39786-2021** (*Information security technology — Baseline for classified cryptographic application of information systems*) and **GB/T 43206-2023** (*Information system cryptography application assessment requirements*, elevating GM/T 0115-2021 alongside design guide GB/T 43207-2023): " +
      "supports Security Levels 1–4 across all 8 domains (70 technical points + 30 management points, 41 indicators total) with D/A/K unit scoring, multi-object averaging, N/A weight normalization, risk compensations, and high-risk veto evaluation.",
    principle:
      "**1. Eight Security Domains & Level-Aware Weights**\n" +
      "The total score scales to 100 points split between **Technical Requirements (70 pts)** — Physical & Environment ($10$), Network & Communication ($20$), Device & Computing ($10$), Application & Data ($30$) — and **Management Requirements (30 pts)** — Policy ($8$), Personnel ($8$), Construction & Operation ($8$), Emergency Response ($6$).\n" +
      "Across GB/T 39786-2021 Chapters 6–9 and Appendix A, the 41 indicators map per level to `SHALL / 应` ($w_{i,j}=1.0$), `SHOULD / 宜` ($w_{i,j}=0.7$), `MAY / 可` ($w_{i,j}=0.4$), or `—` (not required / default N/A at that level).\n\n" +
      "**2. Technical D / A / K Unit Model & Multi-Object Averaging**\n" +
      "Each technical object is evaluated across **D** (compliant commercial crypto algorithm), **A** (compliant protocol & correct usage), and **K** (certified crypto module & compliant key management) in $\\{0, 1\\}$:\n" +
      "- $D=0 \\Rightarrow 0.0$ (non-compliant);\n" +
      "- $(1,0,0) \\Rightarrow 0.25$ (partial);\n" +
      "- $(1,1,0)$ or $(1,0,1) \\Rightarrow 0.5$ (partial);\n" +
      "- $(1,1,1) \\Rightarrow 1.0$ (compliant).\n" +
      "When an indicator spans multiple assessment objects, its raw score is the arithmetic mean of all applicable objects; management indicators score directly as `compliant (1.0)`, `partial (0.5)`, `non_compliant (0.0)`, or `N/A`.\n\n" +
      "**3. N/A Weight Normalization, Compensations & High-Risk Veto**\n" +
      "- Indicators marked `N/A` are removed from the domain denominator so remaining indicator weights normalize cleanly; if an **entire domain** is `N/A`, its nominal weight is redistributed proportionally across the remaining applicable domains.\n" +
      "- **Compensations (`compensations[]`)** adjust indicator scores upward to a bounded cap (default $0.5$, strictly $\\le 1.0$, rejecting negative or out-of-range caps) while **never silently bypassing the high-risk veto notice**.\n" +
      "- **Overall Verdict**: `Compliant` if total $=100$ with zero high risks; `Basically Compliant` if total $\\ge 60$ with zero high risks; `Non-Compliant` if total $<60$ or any unmitigated high-risk item exists.",
    usage:
      "1. In the operator workbench: paste an exported JSON assessment project into the input box (or choose a built-in `preset` such as `demo_l3`, `compliant_l1..compliant_l4`, or `high_risk_demo`) and pick `markdown`, `json`, or `csv` output;\n" +
      "2. In the `#/gmeval` interactive workbench: select Security Level 1–4, toggle indicator applicability (N/A), click D/A/K controls or expand multi-object lists, add compensation controls, inspect live 8-domain score bars, and export/import Markdown, CSV, or JSON offline.",
    examples: [
      {
        in: "",
        param: "preset=compliant_l3, outputFormat=markdown",
        out: "**100.00 / 100.00**",
        desc: "GB/T 39786-2021 Level 3 full-compliance baseline (100.00 score, Compliant)",
        run: { dir: "run", params: { preset: "compliant_l3", outputFormat: "markdown" }, match: "contains" },
      },
      {
        in: "",
        param: "preset=high_risk_demo, outputFormat=markdown",
        out: "**综合结论**：**不符合**",
        desc: "Level 3 plaintext remote management (D=0) triggers high-risk veto -> Non-Compliant even when all other 40 indicators score 1.0",
        run: { dir: "run", params: { preset: "high_risk_demo", outputFormat: "markdown" }, match: "contains" },
      },
      {
        in: "{\"level\":3,\"systemName\":\"API Sample\",\"indicators\":{\"phy_door_log\":{\"d\":1,\"a\":1,\"k\":0},\"phy_video_log\":{\"applicable\":false}}}",
        param: "preset=json, outputFormat=json",
        out: "\"verdict\": \"不符合\"",
        desc: "Evaluate a custom JSON assessment payload and return structured JSON results",
        run: { dir: "run", params: { preset: "json", level: "0", outputFormat: "json" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "s_{\\mathrm{DAK}}(D,A,K)=\\begin{cases}0,&D=0\\\\0.25,&D=1,A=0,K=0\\\\0.5,&D=1,(A\\oplus K)=1\\\\1.0,&D=1,A=1,K=1\\end{cases}",
        caption: "Technical unit D/A/K quantization scoring rule (D=Algorithm, A=Protocol/Usage, K=Product/Key Mgmt)",
      },
      {
        tex: "S_i = W_i \\cdot \\frac{\\sum_{j \\in A_i} w_{i,j}\\, s_{i,j}^{\\mathrm{final}}}{\\sum_{j \\in A_i} w_{i,j}},\\qquad s_{i,j}^{\\mathrm{final}} = \\min\\!\\left(1,\\,\\max\\!\\left(s_{i,j}^{\\mathrm{raw}},\\, c_{i,j}\\right)\\right)",
        caption: "In-domain N/A weight normalization and bounded risk-compensation adjustment",
      },
      {
        tex: "S_{\\mathrm{total}} = 100 \\cdot \\frac{\\sum_{i \\in \\mathcal{D}_{\\mathrm{app}}} W_i \\cdot R_i}{\\sum_{i \\in \\mathcal{D}_{\\mathrm{app}}} W_i},\\qquad R_i = \\frac{\\sum_{j \\in A_i} w_{i,j}\\, s_{i,j}^{\\mathrm{final}}}{\\sum_{j \\in A_i} w_{i,j}}",
        caption: "Weighted total score and cross-domain weight redistribution for full-domain N/A",
      },
    ],
    tips: [
      "Algorithm compliance (D) is a strict prerequisite: whenever D=0 (missing or non-compliant cryptography), the technical object scores 0.0 regardless of protocol or key settings.",
      "Scoring >= 60 is necessary but not sufficient for passing: any unmitigated high-risk finding enforces an immediate Non-Compliant overall verdict.",
      "Compensating controls raise quantitative scores within [0, 1.0] (typically capped at 0.5) while keeping high-risk veto warnings visible until formally resolved.",
      "Normative standards: GB/T 39786-2021 (Baseline for classified cryptographic application), GB/T 43206-2023 (Assessment requirements, elevating GM/T 0115-2021), and GB/T 43207-2023 (Design guide).",
    ],
    aka: [
      "commercial cryptography assessment",
      "GB/T 39786-2021",
      "GB/T 43206-2023",
      "GM/T 0115-2021",
      "GM evaluation scoring",
      "DAK scoring model",
      "cryptographic compliance calculator",
      "high-risk veto check",
      "N/A weight normalization",
      "gmEvalScore",
      "gmEvalView",
      "密评量化评估",
      "商用密码应用安全性评估",
      "密评打分",
      "密评计算器",
      "DAK量化",
      "密评高风险判定",
    ],
  },
};
