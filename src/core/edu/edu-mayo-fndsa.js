/*
 * edu-mayo-fndsa.js — MAYO-1（NIST Additional Signatures Round 3 候选）与 FIPS 206 FN-DSA 草案对齐科普卡（中文）。
 * 纯数据模块，无 import、无副作用。
 * 规范依据：MAYO Spec v1.1（NIST Round 2 -> Round 3，NIST IR 8610 2026-05）、Falcon v1.2、FIPS 206 草案设计说明。
 */
export default {
  mayoKeyGen: {
    what: "生成 MAYO-1（NIST Additional Signatures Round 3 候选，Spec v1.1）多元二次签名密钥对：输出 `1420 B` 紧凑公钥 `cpk` 与仅 `24 B` 的紧凑私钥 `csk`。",
    principle:
      "MAYO 是由 Ward Beullens 等人提出的油醋（Unbalanced Oil and Vinegar, UOV）后量子签名改进方案，在 2026 年 5 月发布的 NIST IR 8610 中晋级 NIST 附加数字签名标准化第三轮（Round 3）。\n\n" +
      "经典 UOV 为保证签名可解必须令油空间维数 $o \\ge m$，导致公钥体积动辄数十 KB；MAYO-1 在有限域 $\\mathbb{F}_{16} = \\mathbb{F}_2[x]/(x^4+x+1)$ 上把油空间压低到 $o = 8$（其余参数 $n = 86, m = 78, v = n - o = 78, k = 10$），再用鞭打（whipping）参数 $k = 10$ 将基映射扩增为 $k \\cdot o = 80 \\ge m$ 个未知数，从而把紧凑公钥压到仅 `1420 B`。\n\n" +
      "密钥生成核心流程（Spec v1.1 Algorithm 4）：\n\n" +
      "1. 由 `24 B` 私钥种子 `seed_sk` 经 `SHAKE256` 扩展出 `16 B` 公钥种子 `seed_pk` 与行主序油空间矩阵 $O \\in \\mathbb{F}_{16}^{78 \\times 8}$（`312 B`）。\n" +
      "2. 用 `AES-128-CTR`（大端 16 字节计数器，`IV = 0`）从 `seed_pk` 确定性展开公开醋-醋上三角矩阵组 $\\{P_a^{(1)}\\}$ 与醋-油交叉矩阵组 $\\{P_a^{(2)}\\}$。\n" +
      "3. 为使基础二次映射 $P_a$ 在油子空间 $\\mathcal{O} = \\operatorname{colspan}\\binom{O}{I_o}$ 上恒为零，在特征 2 域上计算 $P_a^{(3)} = \\mathrm{Upper}(O^\\top P_a^{(1)} O + O^\\top P_a^{(2)})$，仅保存 `seed_pk ‖ EncodeP3(P3)` 即得 `1420 B` 紧凑公钥 `cpk`。",
    formulas: [
      {
        tex: "P_a^{(3)} = \\mathrm{Upper}\\!\\left(O^\\top P_a^{(1)} O + O^\\top P_a^{(2)}\\right) \\in \\mathbb{F}_{16}^{8 \\times 8}, \\quad a = 0, \\dots, 77",
        caption: "特征 2 下令基础二次型在秘密油空间 $\\mathcal{O}$ 上恒为零的陷门方程",
      },
      {
        tex: "|\\mathrm{cpk}| = 16 + \\binom{8+1}{2}\\cdot\\frac{78}{2} = 16 + 36\\times 39 = 1420\\text{ B}, \\quad |\\mathrm{csk}| = 24\\text{ B}",
        caption: "MAYO-1（Spec v1.1 Table 2.2）紧凑公私钥字节长度核对",
      },
    ],
    usage:
      "参数 `seed` 留空时经由统一安全随机源生成 24 字节 `seed_sk`；填入 48 位 hex（24 B）可确定性复现相同密钥对。生成的 `cpk`（1420 B）交由「MAYO-1 验签」，`csk`（24 B）交由「MAYO-1 签名」。",
    examples: [
      {
        in: "",
        param: "seed=000102030405060708090a0b0c0d0e0f1011121314151617（公开测试种子）",
        out: "714951231ff70f18f44ad30645433c0b",
        desc: "由 24B 公开测试种子确定性派生 `seed_pk` 与 `1420 B` 紧凑公钥 `cpk`（测试种子严禁用于生产）",
      },
    ],
    tips: [
      "参数核查：Spec v1.1（Round 2/3）中 MAYO-1 的精确参数元组为 $(n,m,o,k,q)=(86,78,8,10,16)$，对应 `cpk=1420 B`、`csk=24 B`、`sig=454 B`（早期 Round 1 v1.0 曾为 $n=66,m=64,o=8,k=9$、`cpk=1168 B`）。",
      "扩展域多项式 $f_{78}(z) = z^{78} + z^2 + z + x^3 \\in \\mathbb{F}_{16}[z]$ 经 Rabin 不可约测试确认不可约，用于构造乳化（emulsifier）矩阵 $E_\\ell$。",
      "标准化状态（2026-12 复核）：MAYO-1 为 NIST 附加签名 Round 3 在审候选（同批晋级的 HAWK 已于 2026-07-29 因密钥恢复攻击撤回，当前保留 8 个候选），尚未发布终版 FIPS 标准。",
      "侧信道边界：纯 JS 查表乘法与常规流程并非恒定时间实现，仅适用于教学、协议测试与规范复核，不可替代抗侧信道硬件/C 生产签名器。",
    ],
    aka: [
      "MAYO 密钥生成", "MAYO-1 keygen", "MAYO 公私钥", "MAYO CompactKeyGen",
      "多元二次签名密钥", "油醋签名密钥", "UOV 改进签名密钥", "NIST Round 3 MAYO",
      "NIST IR 8610 MAYO", "F16 油空间密钥", "Whipped UOV keygen", "后量子多变量密钥",
      "MAYO cpk csk", "multivariate signature keygen",
    ],
  },

  mayoSign: {
    what: "执行 MAYO-1（Spec v1.1 Algorithm 8）多元二次签名：将 `24 B` 紧凑私钥 `csk` 展开为油空间 $O$ 与线性交叉矩阵组 $L_a$，在 $\\mathbb{F}_{16}$ 上求解鞭打线性方程组输出 `454 B` 紧凑签名。",
    principle:
      "MAYO-1 签名将消息 $M$ 先经 `SHAKE256` 压缩为 `32 B` 摘要 $M_{\\mathrm{digest}}$，结合随机性 $R$（`24 B`，默认走统一随机源）与 `seed_sk` 派生防重放盐值 `salt`（`24 B`），再派生目标向量 $t \\in \\mathbb{F}_{16}^{78}$。\n\n" +
      "展开私钥得到线性层 $L_a = (P_a^{(1)} + (P_a^{(1)})^\\top) O + P_a^{(2)} \\in \\mathbb{F}_{16}^{78 \\times 8}$ 后，按计数器 $\\mathrm{ctr} = 0, \\dots, 255$ 迭代：\n\n" +
      "1. 由 `SHAKE256(M_digest ‖ salt ‖ seed_sk ‖ ctr)` 采样 $k = 10$ 组醋向量 $v_0, \\dots, v_9 \\in \\mathbb{F}_{16}^{78}$ 与均匀偏移 $r \\in \\mathbb{F}_{16}^{80}$。\n" +
      "2. 令候选签名分块 $s_i = (v_i + O x_i) \\parallel x_i$。因油子空间满足 $P_a(O x_i, x_i) = 0$，所有关于 $x$ 的二次项完全抵消，鞭打方程 $P^*(s) = t$ 退化为规模仅 $78 \\times 80$ 的线性方程组 $A x = y$。\n" +
      "3. 通过 `SampleSolution(A, y, r)` 在 $\\mathbb{F}_{16}$ 上做增广矩阵行阶梯消元（EF）与回代；若满秩（单轮概率约 $1 - 16^{-3} \\approx 99.976\\%$），拼接 `EncodeVec(s_0 ‖ ... ‖ s_9)`（`430 B`）与 `salt`（`24 B`）即得 `454 B` 签名。",
    formulas: [
      {
        tex: "L_a = \\left(P_a^{(1)} + (P_a^{(1)})^\\top\\right) O + P_a^{(2)} \\in \\mathbb{F}_{16}^{78 \\times 8}, \\quad s_i = \\begin{pmatrix} v_i + O x_i \\\\ x_i \\end{pmatrix}",
        caption: "私钥展开线性层 $L_a$ 与签名向量分块构造（油空间二次项恒消去）",
      },
      {
        tex: "A x = y \\pmod{\\mathbb{F}_{16}}, \\quad \\mathrm{sig} = \\mathrm{EncodeVec}(s_0 \\mathbin{\\|} \\dots \\mathbin{\\|} s_9)\\,(430\\text{ B}) \\mathbin{\\|} \\mathrm{salt}\\,(24\\text{ B}) = 454\\text{ B}",
        caption: "在 $\\mathbb{F}_{16}$ 上求解 $78 \\times 80$ 线性系统并按规范字节序封装 454B 签名",
      },
    ],
    usage:
      "主输入框填写待签消息（支持文本或字节视图），参数 `csk` 填入 24 字节紧凑私钥 hex；可选 `rnd` 留空走统一随机源，填入 24 字节 hex 可确定性复现签名。输出 454 字节 hex 签名与 `.sig` 文件。",
    examples: [
      {
        in: "MAYO-1 NIST Round 3 test",
        param: "csk=000102030405060708090a0b0c0d0e0f1011121314151617, rnd=a0a1...b7",
        out: "4e715357e1b52e2f4dee7d882c2920e0",
        desc: "公开测试密钥与固定随机性 `R` 下于第 1 轮（`ctr=0`）满秩求解并产出 454B 签名",
      },
    ],
    tips: [
      "签名字节布局为 `EncodeVec(s) ‖ salt`（向量在前、24B 盐值在尾部），每字节低半字节存偶数索引元素、高半字节存奇数索引元素。",
      "因 `salt = SHAKE256(M_digest ‖ R ‖ seed_sk)` 混入了私钥种子，属于 hedged 随机化机制，可缓解弱 RNG 导致的盐值碰撞风险。",
      "若签名输出末尾 24B 盐值被篡改，目标向量 $t$ 将完全改变，验签必然失败。",
      "安全边界：本纯 JS 高斯消元含数据相关分支与查表，不具备抗计时/功耗侧信道防护，切勿在生产服务端处理真实机密私钥。",
    ],
    aka: [
      "MAYO 签名", "MAYO-1 sign", "MAYO Sign", "多元二次签名",
      "油醋签名", "Whipped UOV sign", "F16 高斯消元签名", "NIST Round 3 签名",
      "MQ 签名", "SampleSolution F16", "454 字节后量子签名", "多变量后量子签名",
      "MAYO hedged sign", "post-quantum multivariate sign",
    ],
  },

  mayoVerify: {
    what: "验证 MAYO-1（Spec v1.1 Algorithm 9）签名：由 `1420 B` 紧凑公钥 `cpk` 经 `AES-128-CTR` 展开完整二次映射 $P$，直接求值鞭打多项式 $P^*(s)$ 并与目标向量 $t$ 逐元素比对。",
    principle:
      "验签完全公开、无随机性且无需任何私钥信息：\n\n" +
      "1. 严格检查 `cpk` 长度须为 `1420 B`、`sig` 长度须为 `454 B`；切分 `s = DecodeVec(860, sig[0:430])` 为 $s_0, \\dots, s_9 \\in \\mathbb{F}_{16}^{86}$ 与末尾 `salt = sig[430:454]`。\n" +
      "2. 重算 $M_{\\mathrm{digest}} = \\mathrm{SHAKE256}(M, 32)$ 与 $t = \\mathrm{DecodeVec}(78, \\mathrm{SHAKE256}(M_{\\mathrm{digest}} \\mathbin{\\|} \\mathrm{salt}, 39))$。\n" +
      "3. 按 `AES-128-CTR(seed_pk)` 展开 $P_a^{(1)}, P_a^{(2)}$ 并拼上 `cpk` 携带的 $P_a^{(3)}$，构成 78 个 $86 \\times 86$ 上三角二次型矩阵 $P_a$。\n" +
      "4. 按规范循环顺序 $i = 0 \\dots 9$、$j = 9$ 递减至 $i$（计数器 $\\ell = 0 \\dots 54$），用乳化矩阵 $E_\\ell$（等价于在 $\\mathbb{F}_{16}[z]/(z^{78}+z^2+z+x^3)$ 中乘以 $z^\\ell$）累加 $P(s_i)$ 与极化双线性型 $P'(s_i, s_j) = s_i^\\top (P + P^\\top) s_j$，检验是否满足 $P^*(s) = t$。",
    formulas: [
      {
        tex: "P^*(s) = \\sum_{i=0}^{k-1} \\sum_{j=k-1}^{i} E_{\\ell(i,j)} \\cdot \\begin{cases} P(s_i), & i = j \\\\ P'(s_i, s_j), & i < j \\end{cases} \\stackrel{?}{=} t \\in \\mathbb{F}_{16}^{78}",
        caption: "MAYO-1 鞭打二次映射求值与目标向量验证方程",
      },
      {
        tex: "E_\\ell(u) \\equiv z^\\ell \\cdot \\left(\\sum_{a=0}^{77} u_a z^a\\right) \\pmod{z^{78} + z^2 + z + x^3}",
        caption: "乳化矩阵 $E_\\ell$ 与扩展环多项式移位约减的代数等价关系",
      },
    ],
    usage:
      "主输入框填入原文消息（须与签名时编码一致），参数 `cpk` 粘贴 1420 B 公钥 hex，`sig` 粘贴 454 B 签名 hex。输出目标向量 `t`、实算 `P*(s)` 与逐元素比对结论。",
    examples: [
      {
        in: "MAYO-1 NIST Round 3 test",
        param: "cpk=71495123...（1420B 公开测试公钥）, sig=4e715357...（454B 公开测试签名）",
        out: "✓ 合法（P*(s) == t）",
        desc: "实算 78 个 $\\mathbb{F}_{16}$ 分量与目标向量 `t` 逐半字节完全一致；任意 1-bit 篡改立即失效",
      },
    ],
    tips: [
      "预计算 $U_j = P \\cdot s_j$ 可把 55 次二次型/极化型求值降为线性点积，纯 JS 验签仅需约 20 ms。",
      "若 `cpk` 或 `sig` 字节数不是严格的 `1420 B` / `454 B`，工具会明确返回不合法及长度原因，不做截断或补零猜解。",
      "验签是确定性运算，不消耗任何随机字节；可与独立 Python 伴生矩阵脚本交叉验证 $P^*(s) = t$。",
      "注意 MAYO-1 仍为 NIST Round 3 候选，跨库互操作时须确认双方均采用 Spec v1.1（$n=86, m=78, o=8, k=10$）而非早期 Round 1 v1.0 参数。",
    ],
    aka: [
      "MAYO 验签", "MAYO-1 verify", "MAYO Verify", "多元二次验签",
      "油醋验签", "Whipped UOV verify", "P*(s)=t 验证", "NIST Round 3 验签",
      "MQ 签名验证", "MAYO 公钥验签", "F16 多项式求值验证", "后量子多变量验签",
      "MAYO signature verification", "post-quantum multivariate verify",
    ],
  },

  fndsaDraftSign: {
    what: "FIPS 206（FN-DSA）草案对齐签名：复用经 KAT 核验的 Falcon v1.2 格采样与 NTRU 核心，补齐 `ctx` 上下文域分隔、`HashFN-DSA` 预哈希、`hpk` 公钥绑定与定长补零签名容器（`666 B` / `1280 B`）。",
    principle:
      "NIST FIPS 206（FN-DSA）是 Falcon 格签名方案的标准化草案。相对原始 Falcon v1.2（直接把 `nonce ‖ M` 送入 `SHAKE256` 哈希到点），FIPS 206 草案参考 ML-DSA（FIPS 204）与 Thomas Pornin 的 `c-fn-dsa` 设计，引入了三项关键协议加固：\n\n" +
      "1. **公钥哈希绑定（BUFF / SUF-CMA）**：从私钥自动派生规范公钥 $h = g / f \\bmod (x^n+1, q)$ 并计算 `hpk = SHAKE256(pk, 64)`，置于 `HashToPoint` 输入前端，防止多用户与公钥替换攻击。\n" +
      "2. **显式域分隔与上下文 `ctx`（$0 \\le |\\mathrm{ctx}| \\le 255$ B）**：纯模式前缀 `0x00 ‖ len(ctx) ‖ ctx ‖ M`；预哈希模式 `HashFN-DSA` 前缀 `0x01 ‖ len(ctx) ‖ ctx ‖ OID_DER(11B) ‖ PH(M)`，支持 `SHA-256`、`SHA-512`、`SHAKE128`、`SHAKE256` 四种标准 DER OID。\n" +
      "3. **定长补零签名容器**：`FN-DSA-512` 固定 `0x39` + `40 B nonce` + `625 B` 补零压缩流 = `666 B`；`FN-DSA-1024` 固定 `0x3A` + `40 B nonce` + `1239 B` = `1280 B`，并同时报告 L2 范数与无穷范数 $\\|s_2\\|_\\infty$（对照草案建议界 840）。",
    formulas: [
      {
        tex: "\\mathrm{Pure}:\\quad c = \\mathrm{HashToPoint}\\!\\left(\\mathrm{nonce} \\mathbin{\\|} \\mathrm{hpk}_{64} \\mathbin{\\|} \\texttt{0x00} \\mathbin{\\|} |\\mathrm{ctx}| \\mathbin{\\|} \\mathrm{ctx} \\mathbin{\\|} M\\right)",
        caption: "FIPS 206 草案纯模式 `HashToPoint` 域分隔与公钥绑定输入结构",
      },
      {
        tex: "\\mathrm{HashFN\\text{-}DSA}:\\quad c = \\mathrm{HashToPoint}\\!\\left(\\mathrm{nonce} \\mathbin{\\|} \\mathrm{hpk}_{64} \\mathbin{\\|} \\texttt{0x01} \\mathbin{\\|} |\\mathrm{ctx}| \\mathbin{\\|} \\mathrm{ctx} \\mathbin{\\|} \\mathrm{OID}_{\\mathrm{DER}} \\mathbin{\\|} \\mathrm{PH}(M)\\right)",
        caption: "`HashFN-DSA` 预哈希模式（DER OID 防哈希替换攻击）",
      },
    ],
    usage:
      "主输入框填写消息，参数 `privKey` 粘贴由「Falcon 密钥生成」生成的官方私钥（`0x59` 1281B 或 `0x5A` 2305B）；选择协议档位 `profile`（默认 `fips206-draft`）、可选上下文 `ctx`（≤255B）与预哈希模式 `preHash`。`nonce`（40B）与 `seed`（48B）留空时走统一安全随机源。",
    examples: [
      {
        in: "FN-DSA FIPS 206 draft test",
        param: "profile=fips206-draft, ctx=ebctf-fips206-demo, preHash=SHA-256, 测试私钥+固定 nonce/seed",
        out: "3911111111111111111111111111111111111111111111111111111111111111111111111111111111e16ad5a884cd69",
        desc: "产出严格 666B 定长补零 `HashFN-DSA(SHA-256)` 签名，‖(s1,s2)‖² = 26,980,514 ≤ 34,034,726，‖s2‖∞ = 512 ≤ 840",
      },
    ],
    tips: [
      "如实声明草案边界：NIST FIPS 206 尚未发布终版与冻结 ACVP 向量；本模块保留 Falcon v1.2 密钥与大端 Golomb-Rice 编码以直接兼容现有密钥，而终版 FIPS 206 预计还将引入小端位流、位反转 NTT 公钥编码与定点整数 FFT（届时与 v1.2 线格式不兼容）。",
      "三种档位严格隔离：`fips206-draft` 绑定 `hpk`；`domain-prefix` 仅加 `0x00/0x01‖len(ctx)‖ctx`；`falcon-v1.2` 明确拒绝非空 `ctx` 与预哈希，杜绝静默降级。",
      "若 `ctx` UTF-8 编码超过 255 字节，将直接抛错拒绝（单字节长度前缀上限）。",
      "纯 JS IEEE-754 浮点 FFT 采样不具备恒定时间防护，仅限教学、草案研究与测试使用。",
    ],
    aka: [
      "FN-DSA 签名", "FIPS 206 签名", "FN-DSA draft sign", "HashFN-DSA 签名",
      "Falcon FIPS 206", "FN-DSA-512 签名", "FN-DSA-1024 签名", "Falcon 预哈希签名",
      "FN-DSA 上下文签名", "Falcon ctx domain separation", "BUFF Falcon sign", "FIPS 206 pre-hash",
      "格签名 FN-DSA", "post-quantum FN-DSA sign",
    ],
  },

  fndsaDraftVerify: {
    what: "FIPS 206（FN-DSA）草案对齐验签：严格校验 `0x39`/`0x3A` 头字节、定长 `666 B`/`1280 B` 补零容器与域分隔参数（`hpk`、`ctx`、`HashFN-DSA` OID），并复用 Falcon 核心完成格范数验证。",
    principle:
      "验签先执行 FIPS 206 草案容器层强校验，再进入格数学验证：\n\n" +
      "1. 解析 `897 B`（`0x09`）或 `1793 B`（`0x0A`）公钥 $h \\in R_q$（$q = 12289$），全部 14-bit 系数须严格 $< q$。\n" +
      "2. 在 `fips206-draft` 与 `domain-prefix` 档位下，拒绝非 `0x30 + logn` 头字节（如 CT `0x59`、NIST R3 `0x29`）以及长度不等于精确 `666 B` / `1280 B` 的签名。\n" +
      "3. 按与签名端一致的 `profile`、`ctx` 与 `preHash` 重组 `HashToPoint` 输入（含 64B `hpk = SHAKE256(pk, 64)` 与 11B 预哈希 DER OID），解压 $s_2$（严格拒绝 `-0` 与非零尾部填充位/字节），计算 $s_1 = c - s_2 h \\bmod (x^n+1, q)$ 并居中到 $[-6144, 6144]$。\n" +
      "4. 判定 $\\|(s_1, s_2)\\|_2^2 \\le \\lfloor \\beta^2 \\rfloor$（512 档 `34,034,726`，1024 档 `70,265,242`），并附报 $\\|s_2\\|_\\infty$ 对照草案建议界 840。",
    formulas: [
      {
        tex: "s_1 \\equiv c - s_2 \\cdot h \\pmod{x^n + 1, 12289}, \\quad \\|(s_1, s_2)\\|_2^2 = \\sum_{i=0}^{n-1}(s_{1,i}^2 + s_{2,i}^2) \\le \\lfloor \\beta^2 \\rfloor",
        caption: "FN-DSA / Falcon 格验签核心方程与 L2 范数接受界",
      },
      {
        tex: "|\\mathrm{sig}_{512}| = 666\\text{ B}\\;(\\texttt{0x39}), \\quad |\\mathrm{sig}_{1024}| = 1280\\text{ B}\\;(\\texttt{0x3A})",
        caption: "FIPS 206 草案定长补零签名容器长度校验规则",
      },
    ],
    usage:
      "主输入框填原文消息，参数填 `publicKey`、`signature` 与与签名时完全一致的 `profile`、`ctx`、`preHash`。结构错误（头字节/长度/非法压缩流）与数学失败（范数超界）分类报告。",
    examples: [
      {
        in: "FN-DSA FIPS 206 draft test",
        param: "profile=fips206-draft, ctx=ebctf-fips206-demo, preHash=SHA-256, 匹配 pk + 666B sig",
        out: "✓ 有效",
        desc: "修改 `ctx`、切换 `preHash`、翻转签名/消息 1-bit 或去掉尾部零填充均被严格拒绝",
      },
    ],
    tips: [
      "在 `fips206-draft` 档位下，哪怕消息相同但 `ctx` 或 `preHash` 不同、或签名是未补零的变长 Falcon v1.2 字节串，都会被立即拒绝。",
      "若需验证传统 Falcon v1.2（无 `ctx`、无预哈希、含变长或 NIST R3 格式）签名，可将 `profile` 切至 `falcon-v1.2` 或直接使用「Falcon 验签」。",
      "验签完全确定性，不调用任何随机源；对非规范补零位（末字节残余位非零或尾随非零字节）按唯一编码规则严格拒收。",
      "同样须注意：本模块对应的是兼容 Falcon v1.2 密钥的 FIPS 206 草案域分隔/预哈希/定长容器层，终版 FIPS 206 发布后仍需按最终 ACVP 向量升级小端与 NTT 密钥编码。",
    ],
    aka: [
      "FN-DSA 验签", "FIPS 206 验签", "FN-DSA draft verify", "HashFN-DSA 验签",
      "Falcon FIPS 206 验证", "FN-DSA-512 验签", "FN-DSA-1024 验签", "Falcon 预哈希验签",
      "FN-DSA 上下文验签", "FIPS 206 签名校验", "FN-DSA 定长签名验证", "BUFF Falcon verify",
      "格签名验签 FN-DSA", "post-quantum FN-DSA verify",
    ],
  },

  fndsaDraftInspect: {
    what: "检查 Falcon v1.2 与 FIPS 206（FN-DSA）草案公钥、私钥或签名的头字节、长度、定长补零合规性、Golomb-Rice 压缩流、`‖s2‖∞` 界与 `hpk` 哈希。",
    principle:
      "Falcon v1.2 与 FIPS 206 草案并存了多种字节容器格式，首字节高 4 位编码类型、低 4 位编码 `logn`（`9` 对应 $n=512$，`10` 对应 $n=1024$）：\n\n" +
      "- `0x09` / `0x0A`：公钥（`897 B` / `1793 B`），附带计算 `hpk = SHAKE256(pk, 64)`。\n" +
      "- `0x39` / `0x3A`：压缩签名（`1B 头 ‖ 40B nonce ‖ Golomb-Rice 流`），检查是否严格补零至 `666 B` / `1280 B`、末字节未用低位与尾随字节是否全零，并解码计算无穷范数 $\\|s_2\\|_\\infty$ 与草案建议界 `840` 的关系。\n" +
      "- `0x59` / `0x5A`：按长度精确区分官方三段私钥（`1281 B` / `2305 B`）与 Falcon v1.2 CT 未压缩 12-bit 签名（`809 B` / `1577 B`）。\n" +
      "- 2B 大端长度前缀 + 尾部 `0x29`/`0x2A`：识别 NIST Round-3 KAT `signed-message` 封装。",
    formulas: [
      {
        tex: "\\mathrm{header} = \\texttt{0cc1}\\,nnnn_2 \\implies \\texttt{0x39}\\;(512,\\,666\\text{ B}), \\quad \\texttt{0x3A}\\;(1024,\\,1280\\text{ B})",
        caption: "压缩签名头字节位布局与定长规格",
      },
      {
        tex: "\\|s_2\\|_\\infty = \\max_{0 \\le i < n} |s_{2,i}| \\le 840 \\quad (\\text{FIPS 206 草案建议无穷范数界})",
        caption: "对解码后的 $s_2$ 系数流校验草案建议无穷范数边界",
      },
    ],
    usage:
      "在主输入框粘贴任意 Falcon / FN-DSA 公钥、私钥或签名的 hex 或 base64 字符串（选择对应 `inputEnc`），即可输出结构化字段解析、`hpk` 与 FIPS 206 草案合规诊断。",
    examples: [
      {
        in: "09...（897B Falcon-512 公钥 hex）",
        param: "inputEnc=hex",
        out: "publicKey",
        desc: "识别为 `0x09` 公钥，输出 `hpk = SHAKE256(pk, 64)` 并列出与 FIPS 206 草案 NTT/小端编码的差异",
      },
    ],
    tips: [
      "CTF 或协议排障拿到一串 `39...` 或 `3a...` 开头的二进制签名时，可先用本工具一眼判断它是变长 Falcon v1.2、定长 666/1280B 草案容器还是被篡改了尾零填充。",
      "若签名末尾存在非零残余比特或非零尾字节，即使解码出的 $s_2$ 相同也会触发唯一编码违规警告。",
      "对于官方私钥（`0x59`/`0x5A`），工具会在本地派生对应公钥 `hpk` 以便与验签端快速核对密钥配对，切勿把生产私钥粘贴到不可信环境。",
      "本工具同时列出 Falcon v1.2 与 FIPS 206 草案的全部关键差异项，避免将草案容器误认为终版 FIPS 206。",
    ],
    aka: [
      "FN-DSA 头部检查", "FIPS 206 签名解析", "Falcon 签名格式检查", "FN-DSA inspect",
      "Falcon header parser", "0x39 0x3A 检查", "FN-DSA 666 1280 检查", "Golomb-Rice 签名解析",
      "Falcon hpk 计算", "FIPS 206 草案差异", "FN-DSA 无穷范数 840", "Falcon CT vs Padded",
      "NIST R3 signed-message 解析", "post-quantum signature inspector",
    ],
  },
};
