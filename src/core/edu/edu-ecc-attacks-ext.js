/*
 * edu-ecc-attacks-ext.js — ECC 经典数学攻击与 Poly1305 Nonce 复用攻击 4 项中文科普卡分片
 * （eccSmartAttack / eccPohligHellman / eccMovAttack / poly1305NonceReuse）。
 * 纯数据分片，零依赖、无副作用。
 */
export default {
  eccSmartAttack: {
    what:
      "Smart 反常曲线攻击（Smart's Anomalous Curve Attack）针对阶恰好等于特征素数 $p$ 的椭圆曲线（即满足 $\\#E(\\mathbb{F}_p) = p$、Frobenius 迹 $t = 1$ 的 **反常曲线 / anomalous curve**），由 Nigel Smart（1999）、Semaev（1998）与 Satoh–Araki（1998）独立提出。该攻击借助 $p$-adic Hensel 提升与形式群对数同态，在 $O(\\log p)$ 时间内完全瓦解反常曲线上的椭圆曲线离散对数问题（ECDLP），即使 256-bit 以上素域也能在毫秒级求出精确私钥 $d$。",
    principle:
      "在普通素数阶安全曲线上，ECDLP 需要 $O(\\sqrt{n})$ 通用群步数；但当 $\\#E(\\mathbb{F}_p) = p$ 时，群 $E(\\mathbb{F}_p)$ 同构于加法群 $(\\mathbb{Z}/p\\mathbb{Z}, +)$，且存在可高效计算的 $p$-adic 提升同态：\n\n" +
      "- **Hensel 提升至 $\\mathbb{Z}/p^2\\mathbb{Z}$**：选取任意非规范提升曲线 $\\tilde{E}: y^2 = x^3 + \\tilde{a}x + \\tilde{b} \\pmod{p^2}$（满足 $\\tilde{a} \\equiv a, \\tilde{b} \\equiv b \\pmod p$），将基点 $P=(x_P, y_P)$ 与目标点 $Q=(x_Q, y_Q)$ 保持 $x$ 不变、由 $y_1 = y_0 + k p$ 满足 $2 y_0 k \\equiv (x_0^3 + \\tilde{a}x_0 + \\tilde{b} - y_0^2)/p \\pmod p$ 唯一提升为 $\\tilde{P}, \\tilde{Q} \\in \\tilde{E}(\\mathbb{Z}/p^2\\mathbb{Z})$。\n" +
      "- **核子群倍点与形式群对数**：因 $[p]P = \\mathcal{O} \\pmod p$，提升后的倍点 $[p]\\tilde{P}$ 落入约化核 $E_1(\\mathbb{Q}_p)$，其中存在形式群群同态 $\\psi: E_1(\\mathbb{Q}_p)/E_2(\\mathbb{Q}_p) \\xrightarrow{\\sim} p\\mathbb{Z}_p/p^2\\mathbb{Z}_p$，由 $\\psi(\\tilde{R}) = -\\tilde{x}/\\tilde{y} \\pmod{p^2}$ 给出。令 $[p-1]\\tilde{P} = (x_{p-1}, y_{p-1}) \\pmod{p^2}$，在 $\\mathbb{Q}_p$ 中合并 $[p]\\tilde{P} = [p-1]\\tilde{P} + \\tilde{P}$ 可得精确恒等式 $\\phi(P) = \\psi([p]\\tilde{P})/p \\equiv \\frac{(x_P - x_{p-1})/p}{2 y_P} \\pmod p$。\n" +
      "- **线性求解与规范提升规避**：因 $\\phi$ 为群同态，有 $\\phi(Q) \\equiv d \\cdot \\phi(P) \\pmod p$，从而 $d \\equiv \\phi(Q)\\,\\phi(P)^{-1} \\pmod p$。若首次提升恰好命中规范提升（canonical lift，使 $\\phi(P) \\equiv 0 \\pmod p$），工具会自动按确定性偏移表微调 $(\\tilde{a}, \\tilde{b}) = (a + c_a p, b + c_b p)$ 重新提升，并在最后于 $E(\\mathbb{F}_p)$ 上强制验证 $[d]P = Q$。",
    usage:
      "- **预设曲线或自定义参数**：参数 `preset` 支持内置 204-bit `safecurves-anomalous`（源自 SafeCurves 教学反常曲线）与 256-bit `anomalous-256`（由复乘法 $D=11$ 构造），也可选 `custom` 后填写素模数 `p`、系数 `a`、`b`、基点 `P` 与目标点 `Q`（支持十进制或 `0x` 十六进制，坐标格式 `(x, y)` 或 `x, y`）。\n" +
      "- **JSON 批量粘入**：亦可在主输入框直接粘贴 JSON 对象（如 `{\"p\":\"...\",\"a\":\"...\",\"b\":\"...\",\"P\":[...],\"Q\":[...]}`），参数面板非空字段会优先覆盖同名键。\n" +
      "- **合法域与安全边界**：仅适用于 $p \\ge 5$（上限 `1024` bit）且满足 $[p]P = \\mathcal{O}$ 的反常曲线；若输入非反常曲线（如 secp256k1 或 NIST P-256），工具会在计算前明确报错拒绝。",
    examples: [
      {
        in: "",
        param: "preset=safecurves-anomalous; Q=(0x81e81f..., 0x502ea1...); outputFormat=text",
        out: "0x5a1f2026c0ffee123456789abcdef0123456789abcdef0123",
        desc: "在 204-bit `SafeCurves-Anomalous` 曲线上毫秒级恢复 195-bit 标量 $d$ 并通过 $[d]P = Q$ 核验",
        run: {
          dir: "run",
          params: {
            preset: "safecurves-anomalous",
            Q: "(0x81e81fbca084241b558f657093e8a88259d47c6de945fc0b95f, 0x502ea114aad161bd66faddba15ef3d1297187310c72a9692039)",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "preset=anomalous-256; Q=(0x4592e9..., 0x7cfa94...); outputFormat=json",
        out: "0x7319a8b4c5d6e7f80123456789abcdef0fedcba9876543210abcdef123456789",
        desc: "在 256-bit CM ($D=11$) 反常曲线上通过 $p$-adic Hensel 提升恢复完整 255-bit 离散对数 $d$",
        run: {
          dir: "run",
          params: {
            preset: "anomalous-256",
            Q: "(0x4592e9ccffc55a3470f4f1c1843022899741d8d93f22d8b8734b05e055bfcede, 0x7cfa94382256d7932114c231d5593bce81404e5c7e247a3bc05949e152c5fc)",
            outputFormat: "json",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "\\#E(\\mathbb{F}_p) = p \\iff t = p + 1 - \\#E(\\mathbb{F}_p) = 1, \\quad [p]P = \\mathcal{O}",
        caption: "反常曲线的充要特征：Frobenius 迹 $t = 1$，群阶与域特征 $p$ 完全相等",
      },
      {
        tex: "\\tilde{y} \\equiv y_0 + p \\cdot \\frac{x_0^3 + \\tilde{a}x_0 + \\tilde{b} - y_0^2}{p} (2y_0)^{-1} \\pmod{p^2}",
        caption: "将仿射点 $(x_0, y_0) \\in E(\\mathbb{F}_p)$ Hensel 提升至 $\\tilde{E}(\\mathbb{Z}/p^2\\mathbb{Z})$",
      },
      {
        tex: "\\psi(\\tilde{R}) = -\\frac{\\tilde{x}}{\\tilde{y}} \\in p\\mathbb{Z}_p / p^2\\mathbb{Z}_p, \\qquad d \\equiv \\frac{\\psi([p]\\tilde{Q})}{\\psi([p]\\tilde{P})} \\equiv \\frac{(x_Q - x_{[p-1]\\tilde{Q}})/(2p y_Q)}{(x_P - x_{[p-1]\\tilde{P}})/(2p y_P)} \\pmod{p}",
        caption: "形式群 $p$-adic 对数同态线性恢复离散对数 $d \\pmod p$（总复杂度 $O(\\log p)$）",
      },
    ],
    tips: [
      "CTF 与审计识别信号：当题目给出的自定义短 Weierstrass 曲线阶 $n = p$（或实测 $[p]P = \\mathcal{O}$）时，无论素数 $p$ 有多大（192/256/512 bit），Smart 攻击都能在几毫秒内秒杀。",
      "规范提升（canonical lift）陷阱：若直接把 $(a, b)$ 原样当成 $\\mathbb{Z}/p^2\\mathbb{Z}$ 系数时偶遇规范提升，会导致 $[p]\\tilde{P} \\in E_2(\\mathbb{Q}_p)$ 即 $\\phi(P) = 0$；给 $\\tilde{a}$ 或 $\\tilde{b}$ 加上 $p$ 的非零倍数即可逃逸。",
      "标准安全防护：SEC 1 / FIPS 186-5 / SafeCurves 明确要求禁止选择 $\\#E(\\mathbb{F}_p) = p$（迹 $t = 1$）的曲线，正规生产曲线均满足 $n \\neq p$。",
    ],
    aka: [
      "Smart 攻击",
      "Smart's attack",
      "反常曲线攻击",
      "Anomalous curve attack",
      "SSSA attack",
      "Satoh-Araki attack",
      "Semaev attack",
      "Trace one elliptic curve",
      "迹为1椭圆曲线",
      "p-adic Hensel lift ECDLP",
      "形式群对数攻击",
      "SafeCurves-Anomalous",
      "n=p ECDLP",
      "异常曲线离散对数",
    ],
  },

  eccPohligHellman: {
    what:
      "Pohlig–Hellman 椭圆曲线离散对数攻击（Stephen Pohlig & Martin Hellman, 1978）专门利用群阶 $n = \\mathrm{ord}(G)$ 为 **光滑数**（即 $n$ 仅由较小的素数幂因子 $q_i^{e_i}$ 组成）的结构弱点，将大群上的 ECDLP 分解为若干小素数阶子群上的独立离散对数问题，再通过 $p$-adic 逐位提升与中国剩余定理（CRT）合并还原完整标量 $d$。",
    principle:
      "设基点 $G \\in E(\\mathbb{F}_p)$ 的精确阶为 $n_G = \\prod_{i=1}^{k} q_i^{e_i}$，目标点 $Q = [d]G \\in \\langle G \\rangle$：\n\n" +
      "- **光滑阶分解与精确缩减**：先通过试除（至 $10^4$）与确定性 Brent 改进 Pollard Rho（受 `maxSteps` 硬预算约束）分解 $n$，并逐素因子检验 $[n/q]G = \\mathcal{O}$ 将其缩减为 $G$ 的精确阶 $n_G$，避免余因子干扰子群投影。\n" +
      "- **素数幂子群的 $q$-adic 提升**：对每个素数幂 $q^e \\parallel n_G$，令 $G_0 = [n_G / q]G$（确切素数阶 $q$），将 $d \\bmod q^e$ 展开为 $d_i = \\sum_{j=0}^{e-1} c_j q^j$（$0 \\le c_j < q$）。第 $j$ 轮计算 $H_j = [n_G / q^{j+1}](Q - [d^{(j)}]G) = [c_j]G_0$，使用大步小步法（BSGS，复杂度 $O(\\sqrt{q})$）或在超表上限时使用确定性 Pollard Rho 求解 $c_j$。\n" +
      "- **中国剩余定理合并与验证**：收集各素数幂同余 $d \\equiv d_i \\pmod{q_i^{e_i}}$ 后经 CRT 合成唯一解 $d \\in [0, n_G - 1]$，并在 $E(\\mathbb{F}_p)$ 上强制核验 $[d]G = Q$。",
    usage:
      "- 填写短 Weierstrass 曲线参数 `p`、`a`、`b`，基点 `G` 与目标点 `Q`，以及群阶或子群阶 `n`（当 $p \\le 10^8$ 时 `n` 可留空，工具会自动在 Hasse 区间内做 BSGS 定阶）。\n" +
      "- 若已知群阶素因子分解，可在 `factors` 中填写如 `2^2 * 3^2 * 5 * 1051` 或 JSON 数组 `[[2,2],[3,2]]` 跳过自动分解；参数 `maxSteps`（默认 `200000`，硬上限 `1000000`）控制自动分解与单素因子 BSGS/Pollard-Rho 的算力预算。\n" +
      "- 若 $n_G$ 含有过大的素因子（$\\sqrt{q} > \\text{maxSteps}$）或 $Q \\notin \\langle G \\rangle$，工具将立即给出明确错误提示而不会卡死浏览器或进程。",
    examples: [
      {
        in: "",
        param: "69-bit 光滑阶超奇异曲线 y^2 = x^3 + x（自动分解 15 个素因子并缩减 ord(G)）",
        out: "123456789012345678901",
        desc: "在 69-bit 光滑阶曲线上自动完成群阶分解、子群 BSGS、素数幂提升与 CRT 合成",
        run: {
          dir: "run",
          params: {
            p: "412499464787556045899",
            a: "1",
            b: "0",
            G: "(10, 159342225154137699837)",
            Q: "(215968952862838732161, 190568633081149496983)",
            n: "412499464787556045900",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "显式传入 factors，演示素数幂 2^2 * 3 * 5^2 ... 的 JSON 结构化输出",
        out: "\"verified\": true",
        desc: "指定显式分解 `factors` 并输出包含各子群同余与校验标志的 JSON 报告",
        run: {
          dir: "run",
          params: {
            p: "412499464787556045899",
            a: "1",
            b: "0",
            G: "(10, 159342225154137699837)",
            Q: "(215968952862838732161, 190568633081149496983)",
            factors: "2^2 * 3 * 5^2 * 7 * 11 * 13 * 17 * 19 * 23 * 29 * 31 * 37 * 41 * 43 * 1051",
            outputFormat: "json",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "n_G = \\prod_{i=1}^{k} q_i^{e_i}, \\qquad T_{\\mathrm{PH}} = O\\!\\left(\\sum_{i=1}^{k} e_i \\left(\\log n_G + \\sqrt{q_i}\\right)\\right)",
        caption: "Pohlig–Hellman 总时间复杂度由最大素因子 $\\max_i q_i$ 决定，而非群阶 $n_G$ 自身",
      },
      {
        tex: "d \\bmod q^e = \\sum_{j=0}^{e-1} c_j q^j, \\qquad \\left[\\frac{n_G}{q^{j+1}}\\right]\\!\\left(Q - \\left[\\sum_{t=0}^{j-1} c_t q^t\\right]G\\right) = [c_j]\\!\\left(\\left[\\frac{n_G}{q}\\right]G\\right)",
        caption: "素数幂子群 $q^e$ 上的 $q$-adic 逐位提升方程，每步化归为素数阶 $q$ 子群 BSGS",
      },
      {
        tex: "d \\equiv d_i \\pmod{q_i^{e_i}} \\quad (1 \\le i \\le k) \\;\\xRightarrow{\\mathrm{CRT}}\\; d \\in [0,\\, n_G - 1]",
        caption: "各素数幂同余经中国剩余定理合并得到唯一完整离散对数 $d$",
      },
    ],
    tips: [
      "密码曲线安全性只取决于群阶的 **最大素因子** $q_{\\max}$：即便 $p$ 为 256-bit，只要 $\\#E(\\mathbb{F}_p)$ 是 $B$-光滑数（$B \\le 2^{36}$），Pohlig–Hellman 仍可高效求解。",
      "若输入的是整条曲线的阶 $N = h \\cdot n_G$（含余因子 $h > 1$），本工具会自动将 $N$ 缩减为 $G$ 的精确阶 $n_G$，确保不会因 $[N/q]G = \\mathcal{O}$ 产生退化。",
      "与无效曲线攻击（Invalid Curve Attack）天然互补：无效曲线攻击把受害者标量乘诱入光滑阶无效曲线 $E'$，再用 Pohlig–Hellman / CRT 恢复私钥。",
    ],
    aka: [
      "Pohlig-Hellman 攻击",
      "Pohlig-Hellman ECDLP",
      "光滑阶椭圆曲线攻击",
      "Smooth-order ECDLP",
      "子群分解离散对数",
      "BSGS CRT ECDLP",
      "椭圆曲线光滑群阶",
      "Small subgroup DLP",
      "Pohlig Hellman 1978",
      "ECC CRT 恢复私钥",
      "素数幂子群提升",
      "Smooth order curve attack",
      "ECDLP 因子分解归约",
      "B-smooth ECC attack",
    ],
  },

  eccMovAttack: {
    what:
      "MOV 配对归约攻击（Menezes–Okamoto–Vanstone, 1993）针对 **嵌入度（embedding degree）$k$ 极小** 的弱椭圆曲线（最典型为 $k = 1$ 或超奇异曲线 $k = 2$）。本工具实现了完整的 **Miller 算法**，在素域 $\\mathbb{F}_p$（$k=1$）与二次扩域 $\\mathbb{F}_{p^2}$（对 $p \\equiv 3 \\pmod 4$ 精确取 $\\mathbb{F}_p[i]/(i^2+1)$）上计算真实 **Weil 配对** 与 **约化 Tate 配对**，将椭圆曲线群上的 ECDLP $(P, Q)$ 映射至有限域乘法群 $\\mathbb{F}_{p^k}^*$ 中的离散对数 $\\mu_1^d = \\mu_2$，再于 $\\mathbb{F}_{p^k}^*$ 中求解并验证 $[d]P = Q$。",
    principle:
      "设基点 $P \\in E(\\mathbb{F}_p)$ 的阶为 $n$（$\\gcd(n, p) = 1$），嵌入度 $k$ 定义为满足 $n \\mid (p^k - 1)$ 的最小正整数：\n\n" +
      "- **双线性非退化配对（Miller 算法）**：在扩域 $\\mathbb{K} = \\mathbb{F}_{p^k}$ 中，Miller 循环按 $n$ 的二进制展开同步倍加点 $T$ 并累乘切线/割线函数 $\\ell_{T_1, T_2}(B)$ 与垂线 $v_T(B)$，算出满足 $\\mathrm{div}(f_{n, A}) = n(A) - n(\\mathcal{O})$ 的有理函数值 $f_{n, A}(B)$。\n" +
      "  - **Weil 配对**：对线性无关的 $n$-挠点 $A, B \\in E(\\mathbb{K})[n]$，计算 $e_n(A, B) = (-1)^n \\frac{f_{n, A}(B)}{f_{n, B}(A)} \\in \\mu_n \\subset \\mathbb{K}^*$（支撑重合时自动切换移位除子公式）。\n" +
      "  - **约化 Tate 配对**：对 $A \\in E(\\mathbb{K})[n]$ 与 $B \\in E(\\mathbb{K})$，计算 $e_T(A, B) = f_{n, A}(D_B)^{(p^k - 1)/n} \\in \\mu_n$。\n" +
      "- **超奇异畸变映射与挠点构造**：对 $y^2 = x^3 + ax$（$p \\equiv 3 \\pmod 4$）直接使用畸变映射 $\\phi(x, y) = (-x, i y)$；对 $y^2 = x^3 + b$（$p \\equiv 2 \\pmod 3$）使用三次单位根映射 $\\phi(x, y) = (\\zeta_3 x, y)$；对一般 $k=1, 2$ 曲线则在 $E(\\mathbb{F}_{p^k})$ 上确定性采样并按精确阶投影到 $E(\\mathbb{K})[n]$，必要时多点 CRT 覆盖完整阶 $n$。\n" +
      "- **有限域乘法群归约求解**：由双线性性得 $\\mu_2 = e(Q, R) = e([d]P, R) = e(P, R)^d = \\mu_1^d \\in \\mathbb{F}_{p^k}^*$，在 $\\mathbb{F}_{p^k}^*$ 中以 Pohlig–Hellman + BSGS 求解 $d$ 并回代曲线验证 $[d]P = Q$。",
    usage:
      "- 填写曲线参数 `p`、`a`、`b`，基点 `P` 与目标点 `Q`。参数 `n` 为 $P$ 的阶（对超奇异曲线 $y^2 = x^3 + ax, p \\equiv 3 \\pmod 4$ 或 $y^2 = x^3 + b, p \\equiv 2 \\pmod 3$ 可留空，自动按 $\\#E(\\mathbb{F}_p) = p + 1$ 缩减得精确阶）。\n" +
      "- 参数 `pairing` 可选 `auto`（自动）、`weil`（强制 Weil 配对）或 `tate`（强制约化 Tate 配对）；对一般非超奇异 $k=1,2$ 曲线选填完整群阶 `curveOrder` 可通过 Weil 定理 $\\#E(\\mathbb{F}_{p^2}) = N(2p + 2 - N)$ 加速挠点投影。\n" +
      "- **算力与范围边界**：仅支持嵌入度 $k \\in \\{1, 2\\}$；对 $k > 2$ 的安全曲线直接拒绝。归约后的 $\\mathbb{F}_{p^k}^*$ 乘法群 DLP 受 `maxSteps`（默认 `200000`，硬上限 `1000000`）预算限制，不执行无界指标演算。",
    examples: [
      {
        in: "",
        param: "62-bit 超奇异曲线 y^2 = x^3 + x (p ≡ 3 mod 4, k=2), 素数阶子群 n=100000007, pairing=weil",
        out: "42424242",
        desc: "在 $\\mathbb{F}_{p^2} = \\mathbb{F}_p[i]/(i^2+1)$ 上通过畸变映射与真实 Miller Weil 配对求解 62-bit 超奇异曲线 ECDLP",
        run: {
          dir: "run",
          params: {
            p: "3435974087718169303",
            a: "1",
            b: "0",
            P: "(2366419312315591508, 2395750755701065576)",
            Q: "(960937620971037931, 690367111115247387)",
            n: "100000007",
            pairing: "weil",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "同组超奇异曲线切换 pairing=tate（约化 Tate 配对）并输出 JSON 追踪结果",
        out: "\"pairingUsed\": \"tate\"",
        desc: "使用约化 Tate 配对 $e_T(P, R) = f_{n,P}(R)^{(p^2-1)/n}$ 同样还原 $d = 42424242$ 并核验 $[d]P = Q$",
        run: {
          dir: "run",
          params: {
            p: "3435974087718169303",
            a: "1",
            b: "0",
            P: "(2366419312315591508, 2395750755701065576)",
            Q: "(960937620971037931, 690367111115247387)",
            n: "100000007",
            pairing: "tate",
            outputFormat: "json",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "k = \\min\\{\\, m \\ge 1 \\mid n \\mid (p^m - 1) \\,\\}, \\qquad e\\colon E[n] \\times E[n] \\to \\mu_n \\subset \\mathbb{F}_{p^k}^{\\times}",
        caption: "嵌入度 $k$ 决定目标有限域扩域次数；超奇异素域曲线（$p \\ge 5$）总有 $t = 0$ 且 $k = 2$",
      },
      {
        tex: "e_n(A, B) = (-1)^n \\frac{f_{n, A}(B)}{f_{n, B}(A)}, \\qquad e_T(A, B) = \\left(\\frac{f_{n, A}(B + S)}{f_{n, A}(S)}\\right)^{\\!(p^k - 1)/n}",
        caption: "Miller 算法实现的 Weil 配对与约化 Tate 配对（$\\mathrm{div}(f_{n,A}) = n(A) - n(\\mathcal{O})$）",
      },
      {
        tex: "\\mu_1 = e(P, R), \\quad \\mu_2 = e(Q, R) = e([d]P, R) = \\mu_1^d \\in \\mathbb{F}_{p^k}^{\\times}",
        caption: "MOV 归约：借双线性性把椭圆曲线点乘转化为有限域乘法群求幂",
      },
    ],
    tips: [
      "为什么超奇异曲线默认不安全用于普通 ECDH/ECDSA？对 $p \\ge 5$ 的素域超奇异曲线（如 $y^2 = x^3 + ax, p \\equiv 3 \\pmod 4$ 或 $y^2 = x^3 + b, p \\equiv 2 \\pmod 3$），有 $t = 0$、$\\#E(\\mathbb{F}_p) = p + 1 \\mid p^2 - 1$，嵌入度恒为 $k = 2$，使 ECDLP 退化为二次扩域上的有限域 DLP。",
      "Frey–Rück 攻击采用约化 Tate 配对，即使在 $k = 1$ 且 $E(\\mathbb{F}_p)[n]$ 为循环群（导致 Weil 配对在 $\\mathbb{F}_p$ 上恒为 1）的场景下也能通过移位自配对 $e_T(P, P)$ 生效。",
      "现代配对友好曲线（如 BLS12-381）并非消除配对，而是精确设计较大嵌入度 $k = 12$ 使 $\\mathbb{F}_{p^{12}}^*$ 同样达到 128-bit 抗指标演算安全强度。",
    ],
    aka: [
      "MOV 攻击",
      "MOV attack",
      "Menezes-Okamoto-Vanstone",
      "Miller 算法配对",
      "Weil pairing attack",
      "Tate pairing attack",
      "Frey-Ruck attack",
      "超奇异曲线攻击",
      "Supersingular curve ECDLP",
      "双线性配对归约",
      "Embedding degree attack",
      "嵌入度攻击",
      "配对降维攻击",
      "Distortion map MOV",
    ],
  },

  poly1305NonceReuse: {
    what:
      "Poly1305 Nonce 复用攻击（对应 RFC 8439 ChaCha20-Poly1305 中的 **Forbidden Attack** 密码分析）利用 Poly1305 作为一次性多项式 MAC 的代数结构：当同一 32 字节一次性密钥 $(r, s)$（即 ChaCha20-Poly1305 中同一 `key + nonce` 生成的 block 0 前 32 字节）被复用于两条不同消息时，仅凭两组 `(消息/密文, tag)` 即可在素域 $\\mathbb{F}_{2^{130}-5}$ 上求多项式全根恢复精确 $(r, s)$，进而对任意目标消息生成可通过 RFC 8439 验证的合法 16 字节认证标签。",
    principle:
      "按 RFC 8439 §2.5，Poly1305 在素数模 $p = 2^{130} - 5$ 上将 16 字节分块消息编码为多项式 $P(r) = \\sum_{i=1}^{q} c_i r^{q + 1 - i} \\bmod p$（每块追加高位字节 `0x01`），最终标签为 $t = ((P(r) \\bmod p) + s) \\bmod 2^{128}$，其中 $0 \\le a = P(r) \\bmod p < 2^{130} - 5$ 且 $0 \\le s < 2^{128}$：\n\n" +
      "- **消除密钥 $s$ 与精确进位差界**：由于 $0 \\le a + s < 5 \\cdot 2^{128} - 5$，存在整数进位 $u_1, u_2 \\in \\{0, 1, 2, 3, 4\\}$ 使 $a_1 + s = t_1 + u_1 2^{128}$ 且 $a_2 + s = t_2 + u_2 2^{128}$。两式相减消去 $s$ 后模 $p$，得到 $f_k(r) = P_1(r) - P_2(r) - (t_1 - t_2 + k \\cdot 2^{128}) \\equiv 0 \\pmod{2^{130}-5}$，其中进位差必然落在 $k = u_1 - u_2 \\in \\{-4, -3, \\dots, 4\\}$ 共 9 个值内。\n" +
      "- **$\\mathbb{F}_{2^{130}-5}[x]$ 确定性 Cantor–Zassenhaus 求根**：对每个 $k$ 计算 $g(x) = \\gcd(f_k(x),\\, x^p - x)$ 剥离全部 $\\mathbb{F}_p$ 一次因子，二次式借 $p \\equiv 3 \\pmod 4$ 直接开方求解，三次及以上用零 `Math.random()` 的确定性 Cantor–Zassenhaus 分裂 $\\gcd(g(x), (x + a)^{(p-1)/2} - 1)$ 找出全部根。\n" +
      "- **RFC 8439 Clamp 掩码筛选与真校验**：逐根检验 $r < 2^{128}$ 且满足 RFC 8439 §2.5 钳位掩码 `r & 0x0ffffffc0ffffffc0ffffffc0fffffff === r`，反算 $s = (t_1 - (P_1(r) \\bmod p)) \\bmod 2^{128}$，并直接调用仓库现行 RFC 8439 实现 `poly1305Mac` 验证两条输入（及可选第 3 条）标签全部逐字节匹配后，为目标消息计算伪造 tag。",
    usage:
      "- **模式选择（`mode`）**：`raw` 用于直接输入 Poly1305 原始消息与 16B tag（`inputFormat` 可选 `hex` 或 `utf8`）；`aead` 用于 RFC 8439 §2.8 ChaCha20-Poly1305，工具会按 `aad || pad16 || ct || pad16 || le64(|aad|) || le64(|ct|)` 自动装帧。\n" +
      "- **输入与伪造**：填写两组不同消息的 `msg1`/`tag1` 与 `msg2`/`tag2`（`aead` 模式下 `msg1`/`msg2` 填密文 hex，可配 `aad1`/`aad2`）；若填写 `targetMsg`（及可选 `targetAad`），输出中直接给出经 `poly1305Mac` 交叉验算的 16 字节伪造 tag。\n" +
      "- **硬预算与约束**：多项式最高度数默认上限 `512` 块（硬上限 `1024` 块，约 16 KiB 消息）；若两条消息完全相同或 tag 被篡改/出自不同密钥，工具会显式报错拒绝。",
    examples: [
      {
        in: "",
        param: "mode=raw; inputFormat=utf8; 复用 RFC 8439 §2.5.2 密钥签两条消息并伪造目标 tag",
        out: "e5cc276341857b4d6b2a29ace55d4d3e",
        desc: "复用 RFC 8439 §2.5.2 官方向量密钥，恢复精确 clamped `(r, s)` 并伪造第 3 条消息的合法 Poly1305 tag",
        run: {
          dir: "run",
          params: {
            mode: "raw",
            inputFormat: "utf8",
            msg1: "Cryptographic Forum Research Group",
            tag1: "a8061dc1305136c6c22b8baf0c0127a9",
            msg2: "Poly1305 one-time key reuse breaks authenticity completely!",
            tag2: "d6ec4ebd124824dd8181a727fdd30cd1",
            targetMsg: "Forged RFC 8439 Poly1305 message verified cleanly",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=aead; ChaCha20-Poly1305 同一 nonce 两条密文/AAD（非零进位差 k=2）伪造目标密文 tag",
        out: "883f2954fdeefeb713dccd794f401fda",
        desc: "在 RFC 8439 §2.8 AEAD 模式下从两条同 nonce 密文与 AAD 恢复一次性 `(r, s)`，伪造任意密文+AAD 认证标签",
        run: {
          dir: "run",
          params: {
            mode: "aead",
            msg1: "d31a8d34648e60db7b86afbc53ef7ec2a4aded51296e08fea9e2b5a736ee62d63dbea45e8cb767119893d42fb3fb31870068d64ed10f0b2a1284fca06498743790c8e4302c7cced8851af0",
            aad1: "50515253c0c1c2c3c4c5c6c7",
            tag1: "b1700b4f43da01a6606a8d1a074d6961",
            msg2: "d11e9f3873dd32df6091eadb57a149c6a083e05e3b31438eb2e6a9b666b2368520f1a55bc9ae2b45dcbfc02f8eb337c80665df0b9e02083641",
            aad2: "feedface01020304",
            tag2: "bff91e4678ebfa873bedcd9e0c1271d3",
            targetMsg: "deadbeefcafebabe00112233445566778899aabbccddeeff",
            targetAad: "aabbccdd",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "a = P(r) \\bmod (2^{130} - 5) = \\sum_{i=1}^{q} c_i r^{q + 1 - i} \\bmod p, \\qquad t = (a + s) \\bmod 2^{128}",
        caption: "RFC 8439 §2.5 Poly1305 多项式求值与一次性掩码加法（$p = 2^{130}-5$）",
      },
      {
        tex: "P_1(r) - P_2(r) - \\left(t_1 - t_2 + k \\cdot 2^{128}\\right) \\equiv 0 \\pmod{2^{130}-5}, \\qquad k = u_1 - u_2 \\in \\{-4,\\,-3,\\dots,4\\}",
        caption: "消除 $s$ 后的多项式求根方程，精确枚举全部 9 种可能的 $2^{128}$ 进位差 $k$",
      },
      {
        tex: "r \\mathbin{\\&} \\mathtt{0x0ffffffc0ffffffc0ffffffc0fffffff} = r, \\qquad s = (t_1 - (P_1(r) \\bmod p)) \\bmod 2^{128}",
        caption: "RFC 8439 钳位掩码（clamp mask）筛选唯一合法乘子 $r$ 并反解 $s$",
      },
    ],
    tips: [
      "为什么 RFC 8439 §2.6 严禁 ChaCha20-Poly1305 复用 nonce？复用 nonce 不仅使流密码密钥流暴露（$C_1 \\oplus C_2 = P_1 \\oplus P_2$），更会复用完全相同的 Poly1305 一次性密钥 $(r, s)$，导致任意密文伪造。",
      "与 AES-GCM 的 Forbidden Attack 对比：GCM 在特征 2 域 $\\mathrm{GF}(2^{128})$ 上用异或消去 $E_K(J_0)$，无需枚举进位；Poly1305 因先模 $2^{130}-5$ 再模 $2^{128}$ 加 $s$，故需枚举 $k \\in \\{-4..4\\}$ 并在素域 $\\mathbb{F}_{2^{130}-5}[x]$ 上执行 Cantor–Zassenhaus 因子分解。",
      "若极少数情况下两条极短消息产生多个通过 clamp 的候选 $(r, s)$，传入第 3 条同 nonce 消息（`msg3`/`tag3`）即可唯一锁定真密钥。",
    ],
    aka: [
      "Poly1305 Nonce 复用攻击",
      "Poly1305 nonce reuse",
      "Poly1305 Forbidden Attack",
      "ChaCha20-Poly1305 伪造标签",
      "Poly1305 key recovery",
      "Poly1305 tag forgery",
      "Poly1305 多项式求根",
      "Cantor-Zassenhaus Poly1305",
      "RFC 8439 nonce reuse",
      "AEAD Forbidden Attack",
      "Poly1305 一次性密钥复用",
      "Poly1305 密钥恢复",
      "2^130-5 polynomial roots",
      "Poly1305 MAC 伪造",
    ],
  },
};
