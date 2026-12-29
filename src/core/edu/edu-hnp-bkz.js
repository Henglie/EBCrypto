// 科普内容分片：BKZ-β 精确 BigInt 格基归约 与 256 位 HNP 偏置 Nonce 格攻击。纯数据，无 import 无副作用。
export default {
  bkzReduce: {
    what: "BKZ-$\\beta$ 精确 `BigInt` 格基归约（Block Korkine–Zolotarev）：以精确 `BigInt` 维护格基与 Gram 矩阵，结合自适应多精度 $L^2$ `LLL` 预处理与 Schnorr–Euchner 投影块 SVP 枚举（支持 $\\beta \\in [2, 24]$），用于高维大整数格攻击中突破普通 `LLL` 的近似因子上限。",
    principle:
      "普通 `LLL` 仅对相邻二维投影块检查 Lovász 条件，高维下根 Hermite 因子约 $\\delta_0 \\approx 1.0219$；当目标短向量被隐藏在 $45\\text{–}80$ 维的 256 位格中时，`LLL` 常功亏一篑。`BKZ`-$\\beta$（Schnorr–Euchner 1994）将局部最优条件推广到连续 $\\beta$ 维投影子格：\n\n" +
      "- **自适应多精度 $L^2$ 预处理**：基向量 $B$ 与 Gram 矩阵 $G = B B^T$ 全程以精确 `BigInt` 维护，浮点 GSO 统一按位缩放避免 $>512$ 位溢出 `Infinity`；一旦检测到大数相消导致有效位不足，自动回退至定点 `BigInt` Cholesky 正交化，彻底消除 `Number.MAX_SAFE_INTEGER`（$2^{53}-1$）截断误差。\n" +
      "- **Schnorr–Euchner 投影块 SVP 枚举**：对每个滑窗 $[j, \\min(j+\\beta-1, d-1)]$，在 Gram–Schmidt 系数 $\\mu_{i,t}$ 与正交模长平方 $B_t = \\|b_t^*\\|^2$ 上执行非递归锯齿枚举，寻找满足 $\\|\\pi_j(\\sum v_t b_{j+t})\\|^2 < 0.99\\,B_j$ 的更短非零整数线性组合；$\\beta \\le 20$ 默认无剪枝精确枚举，$\\beta \\in [21, 24]$ 启用保留顶层下界的温和凹剪枝（Gama–Nguyen–Regev 2010）。\n" +
      "- **幺模扩展欧几里得插入**：对找到的短向量系数约去 $\\gcd$ 化为本原向量，用初等整数行变换补全 $GL_L(\\mathbb{Z})$ 将新向量精确插入位置 $j$，保证 $\\det(L)$ 绝对不变且不引入冗余相关行，随后局部复跑 `LLL`。\n" +
      "- **确定性硬预算**：严格执行 `maxTours`、`maxNodes`、`timeoutMs` 上限，触限时立即有序返回当前合法归约基及预算状态。",
    usage:
      "- **输入格式**：支持逐行空格/逗号分隔整数（支持十进制、`0x` 十六进制、分号分行），或直接粘贴 JSON / 二维数组 `[[...], [...]]`。\n" +
      "- **核心参数**：`beta`（`2..24`，默认 `12`；`2` 等价纯 `LLL`）、`delta`（`0.99` 或 `0.75`）、`pruning`（`auto` / `none` / `gentle`）、`progressive`（是否按 `10 → 14 → 18 → β` 渐进预热），以及 `maxTours`、`maxNodes`、`timeoutMs` 硬预算。\n" +
      "- **输出与判读**：输出归约基、最短非零基向量 $b_0$、对比 `LLL` 前后的 $\\log_2(\\|b_0\\|)$ 与根 Hermite 因子 $\\delta_0$，以及结构化 JSON 端口。",
    examples: [
      {
        in: "1 1 1\n-1 0 2\n3 5 6",
        param: "beta=3, delta=0.99",
        out: "最短非零基向量 b_0 = [0, 1, 0]",
        desc: "3×3 经典教科书整数格，BKZ-3 精确求出全局最短向量（‖b_0‖=1）",
      },
      {
        in: "1000000007 0 0\n0 1000000007 0\n123456789 987654321 1",
        param: "beta=3, delta=0.99",
        out: "归约基与根 Hermite 因子 δ_0、预算状态 JSON",
        desc: "3 维模同余格归约，可进一步扩展至 50+ 维 256 位格基",
      },
    ],
    formulas: [
      {
        tex: "\\left\\|\\pi_j\\!\\left(\\sum_{t=j}^{k} v_t\\, b_t\\right)\\right\\|^2 = \\sum_{t=j}^{k} \\left(v_t + \\sum_{i=t+1}^{k} v_i\\, \\mu_{i,t}\\right)^2 \\|b_t^*\\|^2",
        caption: "投影块 [j, k] 上 Schnorr–Euchner 枚举的平方范数目标函数",
      },
      {
        tex: "\\delta_0 = \\left(\\frac{\\|b_0\\|}{\\det(L)^{1/r}}\\right)^{1/r}, \\qquad \\log_2 \\det(L) = \\frac{1}{2}\\sum_{i=0}^{r-1} \\log_2 \\|b_i^*\\|^2",
        caption: "格基归约质量核心指标：根 Hermite 因子 δ_0（越小越强）",
      },
    ],
    tips: [
      "普通 20 维以下问题优先用 `beta=2`（纯 `LLL`）或 `beta=10`；45–75 维紧边界格攻击再调至 `beta=14..22`。",
      "若 `budgetHit` 为 `true`，返回的基仍是严格等价的合法格基，可适当提高 `maxNodes` 或 `timeoutMs` 继续深挖。",
      "矩阵输入允许含线性相关或全零行：引擎会自动做 MLLL 消去并将零行归置末尾，在结果中报告真实有效秩 `rank`。",
    ],
    aka: [
      "bkz",
      "bkz归约",
      "bkz-beta",
      "bkz格基归约",
      "块korkine zolotarev",
      "block korkine zolotarev",
      "schnorr euchner",
      "svp枚举",
      "pruned enumeration",
      "剪枝枚举",
      "高精度lll",
      "l2 lll",
      "bigint格归约",
      "根hermite因子",
      "lattice reduction bkz",
      "最短向量枚举",
    ],
  },

  hnpLattice256: {
    what: "256 位隐藏数问题（HNP）偏置 Nonce 格攻击：针对真实 256 位 `ECDSA`、`DSA` 与国密 `SM2` 签名，在一次性随机数 $k_i$ 存在高位（`MSB`）、低位（`LSB`）或任意中间位窗（`window`）泄露时，构造居中 Kannan 嵌入格并联合 `LLL` 与 `BKZ`-$\\beta$ 精确恢复 256 位私钥 $d$。",
    principle:
      "密码学签名方案对每次签名的临时随机数 $k_i$ 的均匀随机性极其敏感，哪怕每次仅泄露 $4\\text{–}8$ 比特（如侧信道计时泄露、有偏 PRNG 或低位截断），收集 $40\\text{–}75$ 条签名即可完全攻破 256 位长期私钥：\n\n" +
      "- **统一线性同余建模**：\n" +
      "  - `ECDSA` / `DSA`（FIPS 186-5）：由 $s_i k_i \\equiv z_i + r_i d \\pmod n$ 得 $k_i \\equiv (s_i^{-1} r_i) d + (s_i^{-1} z_i) \\pmod n$。\n" +
      "  - `SM2`（GB/T 32918.2-2016 §6.1）：由 $s_i(1 + d) \\equiv k_i - r_i d \\pmod n$ 直接化为 $k_i \\equiv (r_i + s_i) d + s_i \\pmod n$（甚至无需消息摘要 $e_i$ 即可建格，提供 $e_i$ 时额外做曲线点验签）。\n" +
      "- **三种偏置模式的紧凑格与分裂格构造**：\n" +
      "  - `MSB`（高 $\\ell$ 位已知）：减去已知高位后 $0 \\le x_i < B = 2^{L-\\ell}$，消元 $d$ 构造 $(m+1)\\times(m+1)$ 紧凑格。\n" +
      "  - `LSB`（低 $\\ell$ 位已知）：两侧乘 $2^{-\\ell} \\bmod n$ 规约回小整数 $0 \\le x_i < \\lceil n / 2^\\ell \\rceil$，同样落入 $(m+1)\\times(m+1)$ 紧凑格。\n" +
      "  - `window`（中间位窗 $[w, w+\\ell)$ 已知）：将未知部分拆为低段 $k_i^{\\mathrm{lo}} < 2^w$ 与高段 $k_i^{\\mathrm{hi}} < 2^{L-w-\\ell}$，构造精确 $(2m+2)\\times(2m+2)$ 双段分裂平衡格（贴边时自动退化回 $(m+1)$ 紧凑格）。\n" +
      "- **$B/2$ 居中平移与最优嵌入权重**：令 $e_i = x_i - \\lfloor B/2 \\rfloor \\in [-B/2, B/2]$ 将目标向量范数减半，并按 AM-GM 最优性取 Kannan 嵌入权重 $W_K = \\lfloor B / \\sqrt{12} \\rfloor$，随后运行两段 `LLL` 与渐进式 `BKZ`-$\\beta$（每步命中即早停）。\n" +
      "- **零误报多维验证**：候选私钥 $d$ 必须同时通过全量 $m$ 条签名的 nonce 位段偏置校验、椭圆曲线点签名核验（`ECDSA` 核 $x(k_i G) \\bmod n = r_i$，`SM2` 核 $(e_i + x(k_i G)) \\bmod n = r_i$）以及可选公钥核验 $d G = Q$。",
    usage:
      "- **输入格式**：支持 JSON 数组 `[{\"r\":\"0x...\",\"s\":\"0x...\",\"z\":\"0x...\",\"known\":\"0x0\"}]`，或每行一条签名：`ECDSA` 填 `r s z [known]`，`SM2` 填 `r s [e] [known]`（十进制或 `0x` 十六进制，支持 `#` 注释行）。\n" +
      "- **核心参数**：`curve`（`secp256k1` / `p256` / `sm2p256v1` / `custom`）、`scheme`（`auto` / `ecdsa` / `sm2`）、`biasMode`（`msb` / `lsb` / `window`）、`knownBits`（泄露位数 $\\ell$）、`bitOffset`（位窗低位偏移）、`knownValue`（默认已知位值）、可选 `pubKey`（校验 $dG=Q$），以及 `beta`、`maxTours`、`maxNodes`、`timeoutMs` 预算。\n" +
      "- **安全与合规边界**：本算子用于密码学教学演示、CTF 格攻击解题与自有签名实现随机数偏置审计；工程防护应采用 RFC 6979 确定性 nonce 或经过均匀拒绝采样与常时间实现的 CSPRNG。",
    examples: [
      {
        in: "0x7f1a... 0x3b2c... 0x9e01...\n0x4a88... 0x1d9f... 0x5c30...",
        param: "curve=secp256k1, biasMode=msb, knownBits=8, beta=16",
        out: "恢复并验证 256 位私钥 d (hex/dec) + 公钥 Q + 曲线验签统计",
        desc: "secp256k1 高 8 位清零偏置 nonce（约 36–45 条签名，秒级恢复）",
      },
      {
        in: "[{\"r\":\"0x...\",\"s\":\"0x...\",\"e\":\"0x...\"}]",
        param: "curve=sm2p256v1, scheme=sm2, biasMode=lsb, knownBits=6, beta=16",
        out: "恢复 SM2 私钥 d 并核验 d·G = Q 与全部 (e_i + x(k_i·G)) mod n = r_i",
        desc: "国密 SM2 签名低 6 位已知偏置 nonce（约 48–55 条签名，BKZ-16 恢复）",
      },
    ],
    formulas: [
      {
        tex: "\\text{ECDSA: } k_i \\equiv s_i^{-1} r_i\\, d + s_i^{-1} z_i \\pmod n, \\qquad \\text{SM2: } k_i \\equiv (r_i + s_i)\\, d + s_i \\pmod n",
        caption: "ECDSA 与 SM2（GB/T 32918.2）统一的 HNP 线性同余方程",
      },
      {
        tex: "e_i = x_i - \\left\\lfloor \\frac{B}{2} \\right\\rfloor \\in \\left[-\\frac{B}{2}, \\frac{B}{2}\\right], \\qquad W_K = \\left\\lfloor \\frac{B}{\\sqrt{12}} \\right\\rfloor",
        caption: "居中平移与 AM-GM 最优 Kannan 嵌入权重（最大化 GH(L) / ‖v‖）",
      },
      {
        tex: "\\frac{\\mathrm{GH}(L)}{\\|v_{\\text{target}}\\|} \\approx \\sqrt{\\frac{12}{2\\pi e}}\\; 2^{\\frac{m\\ell - L - 1}{m + 1}}",
        caption: "紧凑 (m+1) 维 HNP 格的理论高斯启发式信噪比（信息论下界 m·ℓ > L）",
      },
    ],
    tips: [
      "签名数量经验参考（256 位曲线）：`ℓ=8` 约需 `36–42` 条（`LLL` 即可命中）；`ℓ=6` 约需 `46–52` 条（`BKZ-14` 秒破）；`ℓ=5` 约需 `58–65` 条（`BKZ-18`）；`ℓ=4` 极紧边界需 `75–90+` 条与更高 `beta`。",
      "若 `ECDSA` 签名做过低-$s$ 规范化（把 $s > n/2$ 翻成 $n-s$），相当于把 $k_i$ 翻成 $n-k_i$，会破坏高位为 0 的单侧偏置假设。",
      "国密 `SM2` 攻击在没有消息哈希 `e` 时也能建格恢复 $d$（靠全量 $m$ 条 nonce 偏置约束零误报筛选）；若同时提供 `pubKey` 或 `e`，则额外完成精确椭圆曲线点校验。",
    ],
    aka: [
      "hnp 256",
      "256位hnp",
      "hnp格攻击",
      "隐藏数问题格攻击",
      "ecdsa偏置nonce",
      "biased nonce attack",
      "ecdsa lattice attack",
      "sm2偏置nonce",
      "sm2 hnp",
      "minerva攻击",
      "kannan embedding",
      "kannan嵌入",
      "ecdsa弱随机数",
      "msb泄露",
      "lsb泄露",
      "hidden number problem lattice",
      "dsa biased nonce",
      "nonce泄露恢复私钥",
    ],
  },
};
