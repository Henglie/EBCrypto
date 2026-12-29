// 科普内容分片：高级 RSA 密码分析（Boneh-Durfee 真求解 / 部分私钥泄露 / ROCA 漏洞检测与演示分解）。纯数据模块，无外部依赖与副作用。
export default {
  rsaBonehDurfeeSolve: {
    what: "RSA Boneh-Durfee 真求解：当私钥指数满足 $d < N^{0.292}$ 时，利用二元模多项式格规约与精确 Sylvester 结式求小根，真突破 Wiener 连分数 $d < N^{0.25}$ 的界限，直接恢复完整素因子 $p, q$ 与私钥 $d$。",
    principle:
      "算法实现 **Boneh-Durfee (EUROCRYPT 1999)** 与 **Herrmann-May (PKC 2010) 展开线性化（Unravelled Linearization）** 完整求解流程：\n\n" +
      "1. **二元模方程建模**：由 $e d = 1 + k \\varphi(N) = 1 + k(N + 1 - p - q)$，取 $s_0 = \\lfloor \\sqrt{N} \\rfloor$、$A = N + 1 - 2 s_0$，令 $x = k$、$y = 2 s_0 - (p + q)$，得到二元模多项式\n" +
      "   $$f(x, y) = x(A + y) + 1 \\equiv 0 \\pmod{e}$$\n" +
      "   其中小根满足 $|x_0| \\le X \\approx 2 e N^{\\delta}/N$、$|y_0| \\le Y \\approx \\sqrt{N}/2$。\n\n" +
      "2. **展开线性化构格与 LLL 规约**：引入线性化变量 $u = 1 + x y$ 使 $\\bar{f}(u, x) = u + A x \\equiv 0 \\pmod{e}$。构造严格下三角 $(w \\times w)$ 整数格，包含 $x$-平移 $g_{i,k} = x^i \\bar{f}^k e^{m-k}$（$0 \\le k \\le m,\\; 0 \\le i \\le m-k$）与满足有效对角条件的 $y$-平移 $h_{j,k} = y^j \\bar{f}^k e^{m-k}$（展开 $x y = u - 1$，斜率 $k \\ge \\lceil j \\ln Y / (\\ln e - \\ln X - \\ln Y) \\rceil$）。经高精度确定性 BigFloat LLL 规约后，长度低于 Howgrave-Graham 界 $e^m / \\sqrt{w}$ 的短向量还原为在 $\\mathbb{Z}[x, y]$ 上精确为零的多项式 $g_1(x, y), g_2(x, y)$。\n\n" +
      "3. **Sylvester 结式消元与验算**：对代数独立对 $(g_1, g_2)$ 计算关于 $y$ 的精确 **Sylvester 结式** $R(x) = \\mathrm{Res}_y(g_1, g_2) \\in \\mathbb{Z}[x]$（无分式 Bareiss 行列式，高维时自动走确定性大素域投影并回代 $\\mathbb{Z}$ 精验），以确定性 Cantor-Zassenhaus 求小整数根 $x_0 = k$，再代回 $g_1(x_0, y) = 0$ 解出 $y_0$，由 $p + q = 2 s_0 - y_0$ 解二次方程恢复 $p, q, d$，并强制验证 $p \\cdot q = N$ 与 $e d \\equiv 1 \\pmod{\\varphi(N)}$。\n\n" +
      "4. **适用范围与安全边界**：适用于 $d < N^{0.292}$（实践在有限格维 $m \\le 6$ 下可稳健攻破 $d \\le N^{0.28}$），且要求 $e$ 与 $N$ 同量级；若 $e < N^{0.70}$ 则必有 $d > N^{0.30}$，工具将立即拒绝而不空转。受 `maxDim` 与 `maxMs` 双重硬预算保护，绝不阻塞界面。",
    usage:
      "在参数框填入 `n`、`e`（十进制或 `0x` 十六进制，亦可在主输入框直接粘贴 Python/JSON/PEM 参数），可选填 `c` 在恢复私钥后自动解密验证。`delta` 默认 `0.275`（可按需调至 `0.26`~`0.285`），`m` 设为 `0` 时按 $m = 3 \\to 6$ 自动渐进尝试，`maxDim` 与 `maxMs` 控制最大格维与时间预算，`outputFormat` 可切换可读报告或 `json`。",
    examples: [
      {
        in: "",
        param: "n=29037295412536063951059503917073611616990476938964431285472325556052609373689, e=2116386814261177874157786040166780717392188845413592811175517625770668009329, c=913227417036268952928002917417311922147505713306680964091722568481185094016, delta=0.275",
        out: "UTF-8 = HELLO",
        desc: "256-bit RSA 密钥，私钥 d 约 N^0.2706（Wiener 连分数完全失效），Herrmann-May 格 + 精确 Z[x] Sylvester 结式直接恢复 p, q, d 并解出明文 HELLO",
        run: {
          dir: "run",
          params: {
            n: "29037295412536063951059503917073611616990476938964431285472325556052609373689",
            e: "2116386814261177874157786040166780717392188845413592811175517625770668009329",
            c: "913227417036268952928002917417311922147505713306680964091722568481185094016",
            delta: 0.275,
            maxMs: 5000,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "f(x, y) = x(A + y) + 1 \\equiv 0 \\pmod{e}, \\quad A = N + 1 - 2\\lfloor\\sqrt{N}\\rfloor,\\; u = 1 + x y",
        caption: "Boneh-Durfee 二元模多项式与 Herrmann-May 展开线性化变量",
      },
      {
        tex: "R(x) = \\mathrm{Res}_y\\big(g_1(x, y),\\; g_2(x, y)\\big) \\in \\mathbb{Z}[x], \\quad d < N^{1 - 1/\\sqrt{2}} \\approx N^{0.29289}",
        caption: "Sylvester 结式消元求解 x_0 = k 与理论可攻指数上界",
      },
    ],
    tips: [
      "经典信号：公钥指数 $e$ 与模数 $N$ 位长几乎相同（$e \\approx N$），且 `rsaWiener` 连分数攻击返回失败，说明 $d$ 很可能落在 $(N^{0.25}, N^{0.292})$ 区间。",
      "保持 `m=0` 自动渐进模式可在 $d \\approx N^{0.26}$ 时百毫秒出解，在 $d \\approx N^{0.27}$ 时于 $m=5$（25 维格）秒级收敛。",
      "若 $d$ 逼近 $N^{0.28}$，可将 `delta` 调为 `0.282`、适当增大 `maxDim`（如 `40`）与 `maxMs`。",
    ],
    aka: [
      "Boneh-Durfee真求解",
      "Boneh-Durfee求解器",
      "rsaBonehDurfeeSolve",
      "Herrmann-May攻击",
      "展开线性化",
      "Sylvester结式",
      "二元Coppersmith",
      "小私钥格攻击",
      "低解密指数攻击",
      "突破Wiener界",
      "Boneh Durfee solver",
      "bivariate Coppersmith",
      "unravelled linearization",
      "Sylvester resultant RSA",
      "small private exponent",
      "d < N^0.292",
    ],
  },

  rsaPartialKeyExposure: {
    what: "RSA 部分私钥泄露攻击（Boneh-Durfee-Frankel 1998）：当小公钥指数 $e$ 的私钥 $d$ 泄露了部分最低有效位（LSB）或最高有效位（MSB）时，通过 2-adic Hensel 提升、$k$ 恢复与 Coppersmith 格分解还原完整 $p, q, d$。",
    principle:
      "基于 **Boneh, Durfee & Frankel (ASIACRYPT 1998)** 与 **Blömer-May (CRYPTO 2003)** 定理，针对小 $e$（如 `3`、`17`、`65537`）提供两条严格验证的攻击路径：\n\n" +
      "1. **LSB 模式（已知 $d_0 = d \\bmod 2^t$）**：对候选 $k \\in [1, e-1]$（满足 $e d = 1 + k \\varphi(N)$），令 $k = 2^v k'$（$k'$ 为奇），首先由 $4 \\mid \\varphi(N)$ 用 $2^{v+2} \\mid (e d_0 - 1)$ 快速过滤；再经二次牛顿 2-adic 模逆求出 $s_0 = (p+q) \\bmod 2^{t-v}$。因为 $s_0$ 为偶数，判别式 $\\Delta = (s_0^2 - 4N) \\bmod 2^{t-v+2}$ 精确等于 $(p-q)^2 \\bmod 2^{t-v+2}$。对其执行 2-adic 二次剩余检验与牛顿 Hensel 开方提升，直接提取素因子低位 $p_0 = p \\bmod 2^L$（$L = t - v - v_2(\\Delta)/2$）：\n" +
      "   - 当 $L \\ge \\lceil \\text{bitLen}(N)/2 \\rceil$ 时直接试除 $p_0 \\mid N$，即使 $e = 65537$ 也能百毫秒级分解 1024-bit 密钥；\n" +
      "   - 当 $\\text{bitLen}(N)/4 \\le L < \\text{bitLen}(N)/2$ 时，将 $p \\equiv p_0 \\pmod{2^L}$ 交由单变量 Coppersmith 格分解还原完整 $p, q, d$。\n\n" +
      "2. **MSB 模式（已知 $d$ 的高位近似 $\\tilde{d}$）**：由 $k = (e d - 1)/\\varphi(N)$，在 $\\tilde{k} = \\lfloor (e \\tilde{d} - 1)/N \\rfloor$ 的极窄邻域内以 $\\tilde{s}(k) = N + 1 - \\lfloor (e \\tilde{d} - 1)/k \\rfloor \\in [2\\sqrt{N} - \\Delta_s,\\; 4\\sqrt{N} + \\Delta_s]$ 唯一锁定真实 $k$（对 $e = 65537$ 同样 $O(1)$ 锁定）。利用免费同余 $s \\equiv N + 1 + k^{-1} \\pmod{e}$ 在误差较小时直接步进扫描；当未知低位 $u < \\text{bitLen}(N)/4$（即已知约 $3/4$ 以上高位）时，计算 $\\tilde{p} = \\lfloor (\\tilde{s} + \\sqrt{\\tilde{s}^2 - 4N})/2 \\rfloor$ 并运行 Coppersmith 近邻分解，秒级还原 512/1024-bit 私钥。\n\n" +
      "3. **安全边界**：LSB 模式理论下界约 $\\text{bitLen}(N)/4$ 比特且需枚举 $k < e$（超大规模 $e$ 受时间预算限制）；MSB 模式若仅知约 $1/2$ 高位，工具仍会如实返回精确 $k$ 与高半部 $d$ 近似并说明分解 $N$ 需约 $3/4$ 高位。",
    usage:
      "选择 `mode`（`auto` 自动判断、`lsb` 低位泄露、`msb` 高位泄露），填入 `n`、`e`（可选 `c` 用于自动解密验证）。LSB 模式填 `dLow` 与已知位数 `dLowBits`（`0` 表示自动取 `bitLen(dLow)`）；MSB 模式填 `dHigh`（支持已对齐高位或右移截断值）与未知低位数 `unknownBits`。",
    examples: [
      {
        in: "",
        param: "mode=lsb, n=29435294046685961187713352221820359442883173408848205806735139757707784890007, e=3, dLow=805950546409752783143835, dLowBits=80",
        out: "d = 19623529364457307458475568147880239628360023003267797742277989344180423017371",
        desc: "256-bit RSA 仅泄露 80 位 LSB（约 31%），经 2-adic Hensel 提升与 Coppersmith 分解还原完整私钥 d",
        run: {
          dir: "run",
          params: {
            mode: "lsb",
            n: "29435294046685961187713352221820359442883173408848205806735139757707784890007",
            e: "3",
            dLow: "805950546409752783143835",
            dLowBits: 80,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=msb, n=29549916429248703827308429852918284653395968577736684428554122337608513094437, e=17, dHigh=1929823387970653031526546685001804339161257169184061477818127, unknownBits=52",
        out: "d = 8691151890955501125678949956740671956780047780430304302000803837241958920653",
        desc: "256-bit RSA 缺失 52 位低位（MSB 截断泄露，e=17），精确锁定 k 后经 Coppersmith 近邻分解还原完整 d",
        run: {
          dir: "run",
          params: {
            mode: "msb",
            n: "29549916429248703827308429852918284653395968577736684428554122337608513094437",
            e: "17",
            dHigh: "1929823387970653031526546685001804339161257169184061477818127",
            unknownBits: 52,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "e d_0 \\equiv 1 + k(N + 1 - p - q) \\pmod{2^t} \\;\\Rightarrow\\; (p - q)^2 \\equiv s_0^2 - 4N \\pmod{2^{t - v + 2}}",
        caption: "LSB 泄露 2-adic 判别式与 Hensel 开方提升关系",
      },
      {
        tex: "\\tilde{k} = \\left\\lfloor \\frac{e\\tilde{d} - 1}{N} \\right\\rfloor, \\quad \\tilde{s} = N + 1 - \\left\\lfloor \\frac{e\\tilde{d} - 1}{k} \\right\\rfloor, \\quad \\tilde{p} = \\left\\lfloor \\frac{\\tilde{s} + \\sqrt{\\tilde{s}^2 - 4N}}{2} \\right\\rfloor",
        caption: "MSB 泄露恢复 k 与素因子近似值后接入 Coppersmith 分解",
      },
    ],
    tips: [
      "LSB 模式下若已知位数 $t$ 的最高几位恰好为 `0`，请务必显式填写 `dLowBits`，否则按 `bitLen(dLow)` 推断会少算前导零位。",
      "MSB 模式同时兼容「低位清零的对齐值 $\\tilde{d}$」与「右移后的截断值 `d >> u`」，填写准确的 `unknownBits` 可避免对齐枚举误差。",
      "对 $e = 65537$，当已知 LSB $\\ge \\text{bitLen}(N)/2$ 时直接 Hensel 试除毫秒级命中；MSB 模式在已知 $\\ge 78\\%$ 高位时同样百毫秒级命中。",
    ],
    aka: [
      "部分私钥泄露",
      "RSA部分d泄露",
      "rsaPartialKeyExposure",
      "Boneh-Durfee-Frankel",
      "BDF攻击",
      "私钥低位泄露",
      "私钥高位泄露",
      "Hensel提升分解",
      "d LSB leak",
      "d MSB leak",
      "partial key exposure",
      "known LSB of d",
      "known MSB of d",
      "Blomer-May RSA",
      "私钥碎片恢复",
      "部分密钥暴露攻击",
    ],
  },

  rsaRocaAudit: {
    what: "RSA ROCA 漏洞检测与演示分解（CVE-2017-15361）：依据 Nemec 等人 ACM CCS 2017 官方规范执行全密钥长度离散对数 CRT 指纹审计（零误报），并在严格预算内提供小模数及 512-bit 窗口化 Coppersmith 演示分解。",
    principle:
      "针对 Infineon RSALib 生成的弱结构素数漏洞 **ROCA（Return of Coppersmith's Attack，CVE-2017-15361）**，按 **Nemec, Sys, Svenda, Klinec & Matyas (ACM CCS 2017)** 完整实现检测与演示分解：\n\n" +
      "1. **ROCA 弱素数代数结构**：受影响芯片生成的素数满足\n" +
      "   $$p = k \\cdot M_n + \\big(65537^{a_p} \\bmod M_n\\big), \\quad M_n = \\prod_{i=1}^{n} p_i$$\n" +
      "   不同密钥长度对应官方四档素数阶乘（Primorial）：512~960 bit 取 $M_{39} = 167\\#$（39 个素数），1024 bit 取 $M_{71} = 353\\#$，2048 bit 取 $M_{126} = 701\\#$，4096 bit 取 $M_{225} = 1427\\#$。因此模数 $N = p q$ 必然满足 $N \\equiv 65537^{a_p + a_q} \\pmod{M_n}$。\n\n" +
      "2. **三阶段零误报指纹检测**：\n" +
      "   - **阶段 1（17 素数快筛）**：检查 $\\le 167$ 中所有满足 $\\mathrm{ord}_{p_i}(65537) < p_i - 1$ 的 17 个非原根标记素数，瞬间剔除 $1 - 4.5 \\times 10^{-10}$ 的正常公钥。\n" +
      "   - **阶段 2（通用 167# 39 素数离散对数 CRT 一致性检验）**：对前 39 个素数（$2 \\dots 167$）查表计算 $c_i = \\log_{65537}(N \\bmod p_i) \\pmod{o_i}$，并用广义中国剩余定理校验所有同余式两两相容且合成为唯一指数 $c \\equiv a_p + a_q \\pmod{\\mathrm{ord}_{M_{39}}(65537)}$。由于 $\\mathrm{ord}_{M_{39}}(65537) / M_{39} \\approx 2^{62} / 2^{220} = 2^{-158}$，该检验对 **512 / 1024 / 2048 / 4096-bit 全长度通用**且误报率低至 $2^{-158}$。\n" +
      "   - **阶段 3（225 素数扩展分档）**：命中 $M_{39}$ 后继续检验至第 225 个素数 $1427$，自动判定所属官方档位（`M39` / `M71` / `M126` / `M225`）。\n\n" +
      "3. **预算受控 Coppersmith 演示分解**：自动选取 Nemec 等人平滑子阶乘 $M' \\mid M_n$（在 $\\log_2 M' > \\text{bitLen}(N)/4$ 前提下最小化群阶 $O' = \\mathrm{ord}_{M'}(65537)$），利用对称折半性质（$a_p, a_q$ 之一落于 $[c/2, c/2 + O'/2]$）对 $f(x) = x + (65537^{a'} \\bmod M') \\cdot (M')^{-1} \\equiv 0 \\pmod{p}$ 执行单变量 Coppersmith 格分解。小/教学 ROCA 模数可无提示全盲分解；512-bit 真实 $M_{39}$ 密钥支持通过 `aStart` 窗口化毫秒级演示，完整 512/1024/2048-bit 穷举则受 `maxTrials` 与 `maxMs` 保护绝不卡死。",
    usage:
      "在 `n` 或主输入框粘贴待检 RSA 模数（十进制、`0x` 十六进制或 PEM 公钥/证书）。`mode` 可选 `detect`（仅做 CVE-2017-15361 指纹检测，毫秒级返回）、`audit`（检测并在命中后尝试预算内演示分解）或 `factor`（直接演示分解）；512-bit 教学演示可填 `aStart` 指定指数搜索窗口，并用 `maxTrials` / `maxMs` 限制算力。",
    examples: [
      {
        in: "",
        param: "mode=detect, n=3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309",
        out: "VULNERABLE to CVE-2017-15361 (ROCA)",
        desc: "512-bit 精确 M39 (167#) ROCA 结构模数，0.15 ms 内通过 39 素数离散对数 CRT 指纹校验",
        run: {
          dir: "run",
          params: {
            mode: "detect",
            n: "3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=factor, n=3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309, aStart=123456788, maxTrials=20",
        out: "Coppersmith ROCA Factorization Succeeded",
        desc: "对 512-bit 真实 M39 ROCA 模数在窗口起点 aStart=123456788 执行 Coppersmith 格分解，2 次试探恢复精确 256-bit 素因子",
        run: {
          dir: "run",
          params: {
            mode: "factor",
            n: "3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309",
            aStart: "123456788",
            maxTrials: 20,
            maxMs: 4000,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "p = k \\cdot M_n + \\big(65537^{a_p} \\bmod M_n\\big) \\;\\Rightarrow\\; N \\equiv 65537^{a_p + a_q} \\pmod{M_n}",
        caption: "ROCA 素数构造与公开模数 N 暴露的离散对数指纹",
      },
      {
        tex: "f(x) = x + \\big(65537^{a'} \\bmod M'\\big)\\cdot (M')^{-1} \\equiv 0 \\pmod{p}, \\quad |x_0| < \\frac{p}{M'} < N^{1/4}",
        caption: "平滑子阶乘 M' 降阶与单变量 Coppersmith 格分解方程",
      },
    ],
    tips: [
      "日常公钥合规体检只需 `mode=detect`：直接粘贴 X.509 PEM 证书或 RSA 公钥即可在 1 毫秒内完成 512~4096-bit 全档位 CVE-2017-15361 排查。",
      "与仅查 17 个标记素数位图的简化检测不同，本工具同时执行完整 39 素数 CRT 离散对数相容检验，可防人为构造的伪子群残差误报。",
      "真实 512-bit ROCA 的全量折半搜索空间约 $6 \\times 10^5$ 次 LLL（1024-bit 约 $2^{33}$ 次），浏览器端演示分解请通过小模数或 `aStart` 窗口体验核心原理。",
    ],
    aka: [
      "ROCA漏洞检测",
      "ROCA攻击",
      "CVE-2017-15361",
      "rsaRocaAudit",
      "英飞凌RSA漏洞",
      "Infineon RSALib漏洞",
      "ROCA指纹检测",
      "ROCA分解",
      "Return of Coppersmith",
      "ROCA detector",
      "ROCA vulnerability",
      "ROCA fingerprint",
      "primorial RSA prime",
      "167# dlog check",
      "Nemec CCS 2017",
      "TPM弱RSA检测",
    ],
  },
};
