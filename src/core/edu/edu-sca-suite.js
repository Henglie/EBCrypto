/*
 * edu-sca-suite.js — 纯 JS 离线侧信道分析套件 4 项中文科普卡分片
 * （scaCpa / scaDpa / scaTvla / scaTimingTest）。
 * 纯数据分片，零依赖、无副作用。
 */

const SAMPLE_TIMING_LEAK =
  "fixed_A: 1198, 1201, 1195, 1204, 1199, 1202, 1197, 1203, 1200, 1196, 1205, 1198\n" +
  "random_B: 1228, 1232, 1226, 1235, 1229, 1231, 1227, 1234, 1230, 1225, 1233, 1229";

const SAMPLE_TVLA_LEAK = JSON.stringify({
  fixed: [
    [50.1, 56.2, 49.8, 50.0],
    [49.9, 55.8, 50.2, 49.9],
    [50.0, 56.5, 49.9, 50.1],
    [50.2, 56.0, 50.1, 49.8],
    [49.8, 55.9, 50.0, 50.2],
    [50.1, 56.3, 49.7, 50.0],
  ],
  random: [
    [50.0, 50.1, 49.9, 50.1],
    [50.1, 49.8, 50.0, 49.8],
    [49.8, 50.2, 50.1, 50.0],
    [50.2, 49.9, 49.8, 50.2],
    [49.9, 50.0, 50.2, 49.9],
    [50.0, 50.1, 49.9, 50.1],
  ],
});

export default {
  scaCpa: {
    what:
      "相关功耗分析（Correlation Power Analysis，CPA，Brier et al. CHES 2004）是最经典的离线侧信道功耗分析方法之一。它以汉明重量（HW）或汉明距离（HD）建模密码芯片处理中间值时的动态功耗，通过逐时刻计算假想功耗与实测波形之间的 Pearson 相关系数，分字节高效恢复 AES-128（FIPS 197）与 SM4（GB/T 32907-2016）密钥，同时输出 Top-5 候选、兴趣点（POI）与信噪比（SNR）。",
    principle:
      "数字 CMOS 电路在寄存器翻转或总线充放电时，瞬时功耗与中间字节的比特跳变数或置位比特数近似呈线性关系：\n\n" +
      "- **目标中间值**：\n" +
      "  - **AES-128 首轮 SubBytes**：第 $b \\in [0, 15]$ 字节的 S 盒输出 $v_{i,k} = \\mathrm{Sbox}_{\\text{AES}}(p_{i,b} \\oplus k)$；\n" +
      "  - **SM4 首轮 $\\tau$ 变换（GB/T 32907-2016）**：128 位明文拆作 4 个大端 32 位字 $(X_0, X_1, X_2, X_3)$，首轮 S 盒输入字节为 $a_{i,b} = x_{1,b} \\oplus x_{2,b} \\oplus x_{3,b} \\oplus rk_{0,b}$（$b \\in [0, 3]$），$v_{i,k} = \\mathrm{Sbox}_{\\text{SM4}}(a_{i,b})$；在 `sm4_full` 模式下，依次恢复前 4 轮轮密钥 $rk_0, rk_1, rk_2, rk_3$ 后经精确逆密钥扩展可直接反演完整 16 字节主密钥 $MK$。\n" +
      "- **泄漏模型**：`hw` 取 $H = \\mathrm{HW}(v)$；`hd` 取原位寄存器覆盖距离 $H = \\mathrm{HW}(v \\oplus u)$；`hd_pt` 取明文/前字参考距离（AES 为 $\\mathrm{HW}(v \\oplus p_b)$，SM4 为 $\\mathrm{HW}(v \\oplus x_{0,b})$）。\n" +
      "- **数值稳定的 Pearson 相关系数**：本模块先用 Welford 在线算法对每个采样时刻 $t$ 去均值并归一化，完全避免大直流偏置导致的灾难性相消，再对 256 个密钥猜测 $k \\in [0, 255]$ 精确计算线性相关系数 $r_{k,t}$ 与 Mangard 信噪比 $\\mathrm{SNR}(t^*)$。",
    usage:
      "- **离线波形模式（`inputMode=parse`）**：在主输入框粘贴以下三种格式之一（单次上限 `20,000` 条波形、`4,096` 采样点、`4,000,000` 浮点单元）：\n" +
      "  - **CSV**：每行 `<32位hex明文>,s0,s1,...,s_{M-1}`（可选首行表头 `plaintext,t0,t1,...`）；\n" +
      "  - **JSON**：`{\"plaintexts\":[\"...\"],\"traces\":[[...],...]}` 或对象数组 `[{\"pt\":\"...\",\"trace\":[...]}]`；\n" +
      "  - **紧凑 Hex-Float**：每行 `<32位hex明文>:<IEEE-754 float32 小端 hex 串>`（每采样点 8 个 hex 字符，支持 `f32be:` 大端前缀）。\n" +
      "- **确定性合成演示（`inputMode=synthetic`）**：无需外部波形文件，使用给定整数种子 `synthSeed` 与噪声标准差 `synthNoise` 确定性生成带高斯噪声的 AES-128 或 SM4 演示波形并立即执行全密钥恢复（输入框可留空，或填入 32 位 hex 自定义演示密钥）。",
    examples: [
      {
        in: "",
        param: "cipher=aes128; model=hw; inputMode=synthetic; synthTraces=120; synthNoise=1.2; synthSeed=20260401",
        out: "Recovered AES-128 Key:           2b7e151628aed2a6abf7158809cf4f3c",
        desc: "FIPS 197 附录 B 密钥在带高斯噪声（$\\sigma=1.2$）的 120 条合成波形下 16/16 字节 100% 恢复",
        run: {
          dir: "run",
          params: {
            cipher: "aes128",
            model: "hw",
            inputMode: "synthetic",
            polarity: "abs",
            targetByte: -1,
            synthTraces: 120,
            synthNoise: 1.2,
            synthSeed: 20260401,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "cipher=sm4; model=hw; inputMode=synthetic; synthTraces=120; synthNoise=1.2; synthSeed=20260401",
        out: "Recovered SM4 Round-Key 0 (rk0): f12186f9",
        desc: "GB/T 32907-2016 附录 A.1 测试密钥首轮 $rk_0 = \\text{0xf12186f9}$ 的 4/4 字节全恢复",
        run: {
          dir: "run",
          params: {
            cipher: "sm4",
            model: "hw",
            inputMode: "synthetic",
            polarity: "abs",
            targetByte: -1,
            synthTraces: 120,
            synthNoise: 1.2,
            synthSeed: 20260401,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "r_{k,t} = \\frac{\\sum_{i=1}^{N} (H_{i,k} - \\bar{H}_k)(T_{i,t} - \\bar{T}_t)}{\\sqrt{\\sum_{i=1}^{N} (H_{i,k} - \\bar{H}_k)^2 \\cdot \\sum_{i=1}^{N} (T_{i,t} - \\bar{T}_t)^2}}",
        caption: "Brier et al. (CHES 2004) 密钥猜测 $k$ 与时刻 $t$ 波形的样本 Pearson 相关系数",
      },
      {
        tex: "\\mathrm{SNR}(t) = \\frac{\\mathrm{Var}_l\\!\\left(\\mathbb{E}[T_t \\mid L = l]\\right)}{\\mathbb{E}_l\\!\\left(\\mathrm{Var}[T_t \\mid L = l]\\right)}, \\quad z = \\frac{1}{2}\\ln\\!\\left(\\frac{1+|r|}{1-|r|}\\right)\\sqrt{N-3}",
        caption: "Mangard (2007) 泄漏信噪比 $\\mathrm{SNR}$ 与 Fisher-$z$ 显著性统计量",
      },
      {
        tex: "v_{\\text{SM4}} = \\mathrm{Sbox}_{\\text{SM4}}\\!\\left(x_{1,b} \\oplus x_{2,b} \\oplus x_{3,b} \\oplus rk_{0,b}\\right), \\quad b \\in \\{0,1,2,3\\}",
        caption: "SM4 首轮非线性变换 $\\tau$ 的单字节目标中间值（GB/T 32907-2016 §7.2）",
      },
    ],
    tips: [
      "若硬件探头采得反相波形（功耗越高电压越低），默认 `polarity=abs` 仍能靠 $|r|$ 准确命中，并保留原始负号方便排查探头极性。",
      "工程防御对策：一阶/高阶布尔掩码（Boolean Masking / DOM / TI）、指令随机乱序（Shuffling）、双轨预充电逻辑（WDDL）与随机时钟抖动（Hiding）可大幅压低一阶 CPA 相关性。",
      "本工具完全离线运行于纯 JavaScript 内存数组，不连接示波器或外网；大数据集请按需裁剪至目标时钟窗口以保持毫秒级响应。",
    ],
    aka: [
      "CPA", "相关功耗分析", "Correlation Power Analysis", "Brier CPA",
      "汉明重量功耗分析", "汉明距离功耗分析", "AES CPA", "SM4 CPA",
      "Pearson 侧信道", "功耗侧信道", "Power Analysis", "CHES 2004 CPA",
      "S-box 功耗攻击", "侧信道密钥恢复",
    ],
  },

  scaDpa: {
    what:
      "差分功耗分析（Differential Power Analysis，DPA，Kocher et al. CRYPTO 1999）是侧信道攻击领域的奠基算法。它利用选择函数将所有功耗波形按某中间比特（或汉明重量高低）划分为两组，通过计算两组波形逐时刻的均值差（Difference of Means，DoM）放大微弱的数据相关泄漏，从而恢复 AES-128 与 SM4 S 盒密钥字节。",
    principle:
      "对每个候选密钥字节 $k \\in [0, 255]$，计算目标 S 盒输出 $v_{i,k}$ 并由选择函数 $D(v_{i,k})$ 划分集合 $S_1$ 与 $S_0$：\n\n" +
      "- **单比特 DPA（Kocher 1999）**：`lsb` 选最低位 $v \\& 1$、`msb` 选最高位 $(v \\gg 7) \\& 1$、`bit` 选任意位 $(v \\gg j) \\& 1$。在正确密钥下，$S_1$ 与 $S_0$ 在处理该 S 盒的 POI 时刻呈现显著均值差尖峰 $\\Delta_k(t^*)$；错误密钥因 S 盒雪崩效应近似随机划分，均值差趋近 $0$。\n" +
      "- **多比特 DPA（Messerges 2002 / Bevan-Knudsen 2002）**：`multibit_hw` 按 $\\mathrm{HW}(v) \\ge 5$ 与 $\\mathrm{HW}(v) \\le 3$ 划分（丢弃中性类 $\\mathrm{HW}=4$），显著放大峰高；`multibit_sum` 将全部 8 比特的单比特 DoM 曲线同相累加，在汉明重量模型下可带来约 $\\sqrt{8} \\approx 2.83\\times$ 的信噪比增益。\n" +
      "- **零相消优化**：计算前先经 Welford 算法减去全局均值曲线 $\\bar{T}_t$（对均值差 $\\mu_1 - \\mu_0$ 数学恒等），彻底规避直流偏置引起的浮点精度损失。",
    usage:
      "- 支持与 `scaCpa` 完全一致的 **CSV / JSON / 紧凑 Hex-Float** 三种离线波形格式以及 `inputMode=synthetic` 确定性合成演示模式。\n" +
      "- 选择 `cipher`（`aes128`、`sm4` 或 `sm4_full`）与 `selection`（`lsb` / `msb` / `bit` / `multibit_hw` / `multibit_sum`）；使用 `bit` 时以 `targetBit` 指定 $0 \\dots 7$。\n" +
      "- 输出包含恢复的完整密钥 hex、各字节峰值 DoM、POI 样本索引、分组样本数 $n_1/n_0$ 及 Top-5 候选列表。",
    examples: [
      {
        in: "",
        param: "cipher=aes128; selection=lsb; inputMode=synthetic; synthTraces=800; synthNoise=1.0; synthSeed=20260402",
        out: "Recovered AES-128 Key:           2b7e151628aed2a6abf7158809cf4f3c",
        desc: "经典 Kocher 单比特 LSB 选择函数在 800 条带噪合成波形上恢复全部 16 字节 AES-128 密钥",
        run: {
          dir: "run",
          params: {
            cipher: "aes128",
            selection: "lsb",
            targetBit: 0,
            inputMode: "synthetic",
            targetByte: -1,
            synthTraces: 800,
            synthNoise: 1.0,
            synthSeed: 20260402,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "cipher=sm4; selection=multibit_hw; inputMode=synthetic; synthTraces=200; synthNoise=1.0; synthSeed=20260402",
        out: "Recovered SM4 Round-Key 0 (rk0): f12186f9",
        desc: "Messerges 多比特 HW 阈值 DPA 在带噪波形上恢复 SM4 首轮轮密钥 $rk_0$ 全部 4 字节",
        run: {
          dir: "run",
          params: {
            cipher: "sm4",
            selection: "multibit_hw",
            targetBit: 0,
            inputMode: "synthetic",
            targetByte: -1,
            synthTraces: 200,
            synthNoise: 1.0,
            synthSeed: 20260402,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "\\Delta_k(t) = \\frac{1}{|S_{1,k}|}\\sum_{i \\in S_{1,k}} T_{i,t} - \\frac{1}{|S_{0,k}|}\\sum_{i \\in S_{0,k}} T_{i,t}",
        caption: "Kocher et al. (CRYPTO 1999) 单比特/多比特差分均值曲线（Difference of Means）",
      },
      {
        tex: "\\Delta_k^{\\text{multi}}(t) = \\sum_{j=0}^{7} \\left(\\mu_{1,k}^{(j)}(t) - \\mu_{0,k}^{(j)}(t)\\right)",
        caption: "Bevan & Knudsen (2002) 全 8 比特聚合多比特 DPA 差分统计量",
      },
    ],
    tips: [
      "单比特 DPA 仅利用目标字节 1 个比特的信息，通常比 CPA 需要多 $4\\text{--}8\\times$ 的波形数量；当噪声较大时优先切换 `multibit_hw`、`multibit_sum` 或改用 `scaCpa`。",
      "若某些字节出现鬼峰（ghost peak，如与真实密钥存在固定比特相关），可换用不同 `targetBit` 交叉验证以确认真实密钥字节。",
      "安全防护要点：对 S 盒查表或复合域计算引入独立随机掩码并消除跨周期寄存器共享，可使任意单比特/一阶多比特差分均值归零。",
    ],
    aka: [
      "DPA", "差分功耗分析", "Differential Power Analysis", "Kocher DPA",
      "CRYPTO 1999 DPA", "差分均值攻击", "Difference of Means", "DoM 侧信道",
      "单比特 DPA", "多比特 DPA", "AES DPA", "SM4 DPA",
      "选择函数功耗分析", "功耗差分攻击",
    ],
  },

  scaTvla: {
    what:
      "测试向量泄漏评估（Test Vector Leakage Assessment，TVLA，Goodwill et al. NIST 2011 / ISO/IEC 17825）是密码模块侧信道抗性检测的国际通用防御性评估标准。它无需猜测密钥，只需将固定明文组与随机明文组波形逐时刻做 Welch $t$-test，超过 $|t| > 4.5$ 阈值即表明存在显著统计泄漏。",
    principle:
      "非特定固定-vs-随机 TVLA 检验零假设 $H_0: \\mu_F(t) = \\mu_R(t)$：\n\n" +
      "- **一阶 TVLA（`order=1`）**：对固定组（$n_F$ 条）与随机组（$n_R$ 条）在每个采样点 $t$ 使用 Welford 在线单遍算法精确计算均值与无偏样本方差 $s_F^2(t), s_R^2(t)$，随后计算不要求等方差的 Welch $t$ 统计量与 Welch-Satterthwaite 有效自由度 $\\nu(t)$，并通过正则化不完全 Beta 函数给出精确双侧 $p$ 值。\n" +
      "- **二阶中心矩 TVLA（`order=2`，Schneider & Moradi CHES 2015）**：先将每条波形按组内均值中心化并平方得 $Y_{i,t} = (T_{i,t} - \\mu_{g,t})^2$，再执行 Welch $t$-test。即使受测实现已通过一阶均值掩码消除均值差，只要方差/二阶矩依赖秘密数据，二阶 TVLA 仍可敏锐捕获泄漏。\n" +
      "- **NIST 4.5 判据**：在大自由度下 $|t| > 4.5$ 对应双侧 $p \\approx 6.8 \\times 10^{-6}$（置信度 $> 99.999\\%$），被 NIST NIAT 2011 与 ISO/IEC 17825 广泛采用为失败判定线。",
    usage:
      "- **离线波形模式（`inputMode=parse`）**：支持四种常见离线格式：\n" +
      "  - **JSON**：`{\"fixed\":[[...],...], \"random\":[[...],...]}` 或 `{\"labels\":[0,1,...], \"traces\":[[...],...]}`；\n" +
      "  - **标签 CSV**：每行 `fixed,s0,s1,...` 或 `random,s0,s1,...`（亦接受 `0`/`1`/`F`/`R`）；\n" +
      "  - **紧凑 Hex-Float**：每行 `F:<f32le_hex>` 或 `R:<f32le_hex>`；\n" +
      "  - **`---` 分段纯数值**：上半段固定组波形、中间一行 `---`、下半段随机组波形。\n" +
      "- **确定性对照演示**：可切换 `synthetic_leaky`（注入明确 POI 泄漏）与 `synthetic_clean`（零泄漏对照）直观验证 $|t| > 4.5$ 检测与假阳性边界。",
    examples: [
      {
        in: SAMPLE_TVLA_LEAK,
        param: "inputMode=parse; order=1; threshold=4.5",
        out: "Verdict: FAIL_LEAKAGE_DETECTED",
        desc: "真实离线 JSON 波形解析：样本 #1 存在显著固定-vs-随机均值差，立即检出 $|t| > 4.5$ 泄漏点",
        run: {
          dir: "run",
          params: {
            inputMode: "parse",
            order: "1",
            threshold: 4.5,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "inputMode=synthetic_clean; order=1; threshold=4.5; synthTraces=200; synthSeed=20260403",
        out: "Verdict: PASS_NO_SIGNIFICANT_LEAKAGE",
        desc: "无泄漏双组对照（各 200 条高斯噪声波形）：全部 32 采样点保持 $|t| \\le 4.5$，零误报通过",
        run: {
          dir: "run",
          params: {
            inputMode: "synthetic_clean",
            order: "1",
            threshold: 4.5,
            synthTraces: 200,
            synthSeed: 20260403,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "t(j) = \\frac{\\mu_{F,j} - \\mu_{R,j}}{\\sqrt{\\dfrac{s_{F,j}^2}{n_F} + \\dfrac{s_{R,j}^2}{n_R}}}",
        caption: "Goodwill et al. (NIST 2011) 逐时刻 Welch $t$ 统计量，显著判据 $|t(j)| > 4.5$",
      },
      {
        tex: "\\nu(j) = \\frac{\\left(\\dfrac{s_{F,j}^2}{n_F} + \\dfrac{s_{R,j}^2}{n_R}\\right)^2}{\\dfrac{(s_{F,j}^2/n_F)^2}{n_F - 1} + \\dfrac{(s_{R,j}^2/n_R)^2}{n_R - 1}}, \\quad p = I_{\\frac{\\nu}{\\nu + t^2}}\\!\\left(\\frac{\\nu}{2},\\, \\frac{1}{2}\\right)",
        caption: "Welch-Satterthwaite 有效自由度 $\\nu$ 与基于正则化不完全 Beta 函数的双侧 $p$ 值",
      },
    ],
    tips: [
      "TVLA 发现 $|t| > 4.5$ 说明存在**可检测的统计泄漏**，但不直接等同于可直接恢复密钥；反之 TVLA 通过也仅代表在当前测试向量、阶数与样本量下未发现泄漏，绝不能在样本量过小（如 $n < 100$）时宣称抗侧信道合规。",
      "当采样点数 $M$ 很大（例如数千点）时存在多重比较效应，工程复核通常要求在**独立采集的第二批波形**上同一 POI 位置再次复现 $|t| > 4.5$。",
      "若一阶 TVLA 通过但怀疑掩码随机源不足或存在毛刺耦合，请切换 `order=2` 排查二阶方差泄漏。",
    ],
    aka: [
      "TVLA", "Welch t-test", "侧信道泄漏评估", "Test Vector Leakage Assessment",
      "NIST 2011 TVLA", "ISO 17825", "固定对随机检验", "Fixed vs Random",
      "t检验侧信道", "4.5 阈值", "二阶 TVLA", "密码模块侧信道测试",
      "Goodwill TVLA", "非特定泄漏评估",
    ],
  },

  scaTimingTest: {
    what:
      "时序侧信道统计分析器用于离线检测密码实现是否违反恒定时间（Constant-Time）契约。它融合 `dudect`（DATE 2017）以及 KyberSlash、Marvin、EUCLEAK 等现代时序漏洞研究的统计方法，对纳秒或 CPU 周期测量数组同时执行 Welch $t$-test、非参数 Mann-Whitney $U$ 检验与分位数（p10/p50/p90/p95/p99）对比。",
    principle:
      "真实系统的执行耗时往往呈右偏重尾分布（受操作系统调度、缓存缺失、分支预测与频率缩放影响），单一均值检验容易漏报或被极端异常值干扰，因此本工具并行采用三类互补统计指标：\n\n" +
      "- **Welch 双样本 $t$-test**：经 Welford 在线算法精确估计均值与方差，输出 $t$ 统计量、Welch-Satterthwaite 自由度 $\\nu$ 与精确双侧 $p$ 值；可选 `cropPercent`（`dudect` 风格联合上尾裁剪）过滤极端 OS 抢占毛刺。\n" +
      "- **非参数 Mann-Whitney $U$ 检验**：以 $O(N \\log N)$ 排序并赋予并列值平均秩（midrank），计算带精确并列项修正的方差 $\\sigma_U^2$、标准化 $z$ 分数、双侧 $p$ 值与秩双列相关效应量 $r_{\\text{rb}} \\in [-1, 1]$，无需正态分布假设且天然抗重尾离群点。\n" +
      "- **分位数剖面（p10 / p50 / p90 / p95 / p99）**：按线性插值分位数（Hyndman-Fan Type 7）对比尾部与中位差值，可迅速定位仅在罕见分支（如模约减进位、除法早退或 RSA 填充异常分支）中触发的尾部时序差。",
    usage:
      "- **离线输入格式（`inputMode=parse`）**：支持 2 至 16 组耗时测量数据（每组上限 `100,000` 个样本）：\n" +
      "  - **命名行**：每行 `groupA: 1200, 1205, ...`；\n" +
      "  - **JSON**：`{\"groupA\":[...], \"groupB\":[...]}`、`{\"groups\":{...}}` 或二维数组 `[[...],[...]]`；\n" +
      "  - **`---` 分段**：每段以空格/逗号/换行列出该组全部耗时样本；\n" +
      "  - **标签 CSV**：每行 `group,time_ns`（可选表头）。\n" +
      "- **确定性演示**：切换 `synthetic_leaky`（注入 15 ns 分支时序偏移）与 `synthetic_clean`（恒定时间同分布对照）可立即观察三类统计量差异。",
    examples: [
      {
        in: SAMPLE_TIMING_LEAK,
        param: "inputMode=parse; threshold=4.5; unit=ns",
        out: "Verdict: FAIL_TIMING_LEAK_DETECTED",
        desc: "真实离线两组纳秒耗时（约 30 ns 差异）：Welch $t$-test 与 Mann-Whitney $U$ 同步检出显著时序泄漏",
        run: {
          dir: "run",
          params: {
            inputMode: "parse",
            threshold: 4.5,
            cropPercent: 0,
            unit: "ns",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "inputMode=synthetic_clean; threshold=4.5; unit=ns; synthSamples=300; synthSeed=20260404",
        out: "Verdict: PASS_NO_SIGNIFICANT_TIMING_LEAK",
        desc: "恒定时间同分布合成对照（每组 300 样本）：Welch $|t|$ 与 Mann-Whitney $|z|$ 均远低于阈值",
        run: {
          dir: "run",
          params: {
            inputMode: "synthetic_clean",
            threshold: 4.5,
            cropPercent: 0,
            unit: "ns",
            synthSamples: 300,
            synthSeed: 20260404,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "U_1 = R_1 - \\frac{n_1(n_1 + 1)}{2}, \\quad U = \\min(U_1,\\, n_1 n_2 - U_1)",
        caption: "Mann-Whitney $U$ 非参数秩和统计量（$R_1$ 为第一组秩和）",
      },
      {
        tex: "\\sigma_U^2 = \\frac{n_1 n_2}{12}\\!\\left[(N + 1) - \\frac{\\sum_r (t_r^3 - t_r)}{N(N - 1)}\\right], \\quad z = \\frac{U_1 - n_1 n_2 / 2}{\\sigma_U}",
        caption: "含并列秩长度 $t_r$ 精确修正的 Mann-Whitney $U$ 方差与正态近似 $z$ 分数",
      },
      {
        tex: "r_{\\text{rb}} = \\frac{2 U_1}{n_1 n_2} - 1 \\in [-1,\\, 1]",
        caption: "秩双列相关效应量（Cliff's $\\delta$）：衡量实际分离幅度而非仅看样本量放大的 $p$ 值",
      },
    ],
    tips: [
      "消除时序侧信道的根本工程方法：绝不以秘密字节作为分支条件（`if`）或查表下标、避免可变周期硬件除法指令（如 KyberSlash 中用 Barrett/Montgomery 常数时间乘法替代除法）、使用按位掩码条件选择（`cmov`）与统一错误处理路径（防御 Marvin 类 Oracle）。",
      "采集端应将两组输入随机交错（interleaved）测量而非先测完 A 组再测 B 组，否则系统温度漂移或后台进程会造成虚假的显著 $t$ 值。",
      "当原始耗时包含少量极端系统中断尖峰时，可适当设置 `cropPercent=5` 对联合上尾做 `dudect` 裁剪后复核，并与未裁剪结果并列对比。",
    ],
    aka: [
      "时序侧信道", "Timing Analysis", "Timing Side-Channel", "恒定时间检测",
      "Constant-Time Test", "dudect", "Mann-Whitney U", "曼-惠特尼 U 检验",
      "Welch t检验", "KyberSlash", "Marvin 时序分析", "EUCLEAK",
      "耗时分位数对比", "时序攻击统计",
    ],
  },
};
