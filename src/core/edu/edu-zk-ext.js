// 科普内容分片：CDS94 Sigma AND/OR 组合证明生成与验证、Bulletproofs 单值范围证明生成与验证。
// 纯数据，无 import、无副作用。
export default {
  "sigmaComposeProof": {
    "what": "**Sigma 组合证明生成（AND / OR）**基于 Cramer–Damgård–Schoenmakers（CRYPTO 1994）零知识组合框架，经 Fiat–Shamir 变换构造离散对数知识的非交互合取（AND）与析取（OR）证明，支持 `P256-SHA256` 与 `ristretto255-SHA512` 两条素阶椭圆曲线群；公开导出 `statement.json` 与 `proof.json`，绝不包含秘密标量或 OR 持有分支索引。",
    "principle": "给定素阶群 $\\mathbb{G}$（阶为 $q$、生成元为 $G$）与两个公开公钥 $Y_1, Y_2 \\in \\mathbb{G} \\setminus \\{O\\}$，记域分离转录挑战为 $c = H_{\\text{scalar}}(\\text{profile}, G, Y_1, Y_2, T_1, T_2, \\text{context})$（采用 RFC 9380 `HashToScalar` 消除模偏差）：\n\n1. **OR 析取模式（1-of-2 见证不可区分证明）**：证明者仅掌握其中一支的秘密标量 $x_b$（$Y_b = x_b G$）与另一支公钥 $Y_{3-b}$。先对真实分支取非零随机 $k \\in [1, q-1]$ 计算 $T_b = k G$；再对未知分支独立采样 $(c_{\\text{sim}}, r_{\\text{sim}}) \\in \\mathbb{Z}_q^2$ 并执行 CDS94 模拟 $T_{3-b} = r_{\\text{sim}} G + c_{\\text{sim}} Y_{3-b}$。计算主挑战 $c$ 后令 $c_b = (c - c_{\\text{sim}}) \\bmod q$、$r_b = (k - c_b x_b) \\bmod q$，公开输出 $(T_1, T_2, c_1, c_2, r_1, r_2)$。由于真实与模拟转录服从完全相同的分布，验证者无法分辨证明者持有哪一支秘密。\n\n2. **AND 合取模式（并行知识证明）**：证明者同时持有 $x_1, x_2 \\in [1, q-1]$，独立采样非零 $k_1, k_2$ 生成 $T_1 = k_1 G$、$T_2 = k_2 G$，共享同一转录挑战 $c$，返回 $r_1 = (k_1 - c x_1) \\bmod q$、$r_2 = (k_2 - c x_2) \\bmod q$。\n\n3. **安全边界**：所有秘密参数 `witness1`、`witness2`、`nonceSeed` 均标记敏感且不落盘；`nonceSeed` 仅用于公开向量复算，生产场景务必留空以走共享随机源。离散对数秘密在 Shor 算法下不抗量子，Fiat–Shamir 非交互安全性依赖于随机预言机模型（ROM）。",
    "usage": "主输入框填写公开上下文 `context`（UTF-8 文本，可留空，最多 4096 字节）。选择 `mode`（`or` 或 `and`）与曲线套件 `suite`（`P256-SHA256` 用 33 字节压缩点 / 32 字节**大端**标量；`ristretto255-SHA512` 用 32 字节规范点 / 32 字节**小端**标量）。\n\n- **OR 模式**：仅填写 `witness1`（配 `publicKey2`）或仅填写 `witness2`（配 `publicKey1`）；若同时提供两支见证会报错以防误填。\n- **AND 模式**：同时填写 `witness1` 与 `witness2`；若额外提供 `publicKey1`/`publicKey2`，系统会核对是否与见证匹配。\n\n```text\nmode: or\nsuite: P256-SHA256\ncontext: lower-boundary\nwitness1: 0000000000000000000000000000000000000000000000000000000000000001\npublicKey2: 037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978\n```",
    "formulas": [
      {
        "tex": "T_{\\text{sim}} = r_{\\text{sim}} G + c_{\\text{sim}} Y_{\\text{sim}},\\quad c_{\\text{real}} = (c - c_{\\text{sim}}) \\bmod q,\\quad r_{\\text{real}} = (k - c_{\\text{real}} x_{\\text{real}}) \\bmod q",
        "caption": "CDS94 OR 组合中未知分支模拟与真实分支响应方程"
      },
      {
        "tex": "c_1 + c_2 \\equiv H_{\\text{scalar}}(\\text{profile}, G, Y_1, Y_2, T_1, T_2, \\text{context}) \\pmod q",
        "caption": "Fiat–Shamir 主挑战拆分绑定（AND 模式共用同一 c）"
      }
    ],
    "examples": [
      {
        "in": "lower-boundary",
        "param": "mode=or, suite=P256-SHA256, witness1=00..01(32B BE), publicKey2=037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978, nonceSeed=01..01(32B)",
        "out": "CDS94-Sigma-OR-P256-SHA256-v1",
        "desc": "以 P-256 分支 1 秘密 x1=1 与分支 2 公钥 Y2=2G 构造 1-of-2 OR 证明，公开产物不含 x1 与分支号",
        "run": {
          "dir": "run",
          "params": {
            "mode": "or",
            "suite": "P256-SHA256",
            "witness1": "0000000000000000000000000000000000000000000000000000000000000001",
            "witness2": "",
            "publicKey1": "",
            "publicKey2": "037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978",
            "nonceSeed": "0101010101010101010101010101010101010101010101010101010101010101"
          },
          "match": "contains"
        }
      }
    ],
    "tips": [
      "切勿对真实秘密复用固定 `nonceSeed`；留空时系统从统一随机源抽取 32 字节主熵再做域分离派生。",
      "P-256 标量采用 32 字节大端 hex、点为 33 字节 SEC 1 压缩 hex；ristretto255 标量采用 32 字节小端 hex、点为 32 字节规范编码，切勿混用字节序。",
      "本配置（`CDS94-Sigma-OR/AND-<suite>-v1`）为显式域分离序列化格式，不声称与任意外部私有线格式互通。",
      "参考来源：Cramer–Damgård–Schoenmakers (CRYPTO 1994)、Damgård《On Σ-protocols》(CPT 2010) 与 RFC 9380。"
    ],
    "aka": [
      "Sigma组合证明",
      "CDS94证明",
      "OR证明生成",
      "AND证明生成",
      "见证不可区分证明",
      "部分知识证明",
      "析取零知识证明",
      "合取零知识证明",
      "sigmaComposeProof",
      "CDS94 Sigma OR",
      "CDS94 Sigma AND",
      "Witness Indistinguishable Proof",
      "Proof of Partial Knowledge",
      "Disjunctive Sigma NIZK"
    ]
  },

  "sigmaComposeVerify": {
    "what": "**Sigma 组合证明验证（AND / OR）**对 CDS94 组合证明的公开陈述 `statement` 与证明 `proof` 分槽独立校验，确认挑战拆分、椭圆曲线群方程与公开上下文绑定严格成立，全程无需任何秘密见证或分支信息。",
    "principle": "验证器按 `statement.profile`、`mode` 与 `suite` 解析对应群参数并拒绝未知配置、非规范点编码、单位元点及越界标量，随后重算 Fiat–Shamir 挑战 $c = H_{\\text{scalar}}(\\text{profile}, G, Y_1, Y_2, T_1, T_2, \\text{context})$：\n\n1. **OR 模式验证**：要求 `proof` 恰好包含 `(T1, T2, c1, c2, r1, r2)`，先校验挑战和 $(c_1 + c_2) \\bmod q \\stackrel{?}{=} c$，再同时检验两支方程 $r_1 G + c_1 Y_1 \\stackrel{?}{=} T_1$ 与 $r_2 G + c_2 Y_2 \\stackrel{?}{=} T_2$。由于两支方程完全对称，验证过程不暴露证明者持有哪一支秘密。\n\n2. **AND 模式验证**：要求 `proof` 恰好包含 `(T1, T2, r1, r2)`，使用同一主挑战 $c$ 同时检验 $r_1 G + c Y_1 \\stackrel{?}{=} T_1$ 与 $r_2 G + c Y_2 \\stackrel{?}{=} T_2$。\n\n3. **严格语义分离**：JSON 结构错误、多余字段、未知 `profile`、跨模式混用或非法曲线点编码直接抛出异常；格式合规但数学校验不通过则返回 `{\"valid\":false,...}`。",
    "usage": "在「公开陈述 JSON」与「证明 JSON」两个独立输入槽中分别粘贴或导入 `sigma-compose-statement.json` 与 `sigma-compose-proof.json`（也支持向主文本区直接粘贴包含 `{statement, proof}` 的完整 JSON 信封）。验证前务必确认 `publicKey1`、`publicKey2` 与 `context` 是你预期核验的公开目标。",
    "formulas": [
      {
        "tex": "(c_1 + c_2) \\bmod q \\stackrel{?}{=} c,\\quad r_1 G + c_1 Y_1 \\stackrel{?}{=} T_1,\\quad r_2 G + c_2 Y_2 \\stackrel{?}{=} T_2",
        "caption": "CDS94 OR 组合验证器的三条公开核验条件"
      },
      {
        "tex": "r_1 G + c Y_1 \\stackrel{?}{=} T_1 \\;\\wedge\\; r_2 G + c Y_2 \\stackrel{?}{=} T_2",
        "caption": "CDS94 AND 组合验证器的并行核验条件"
      }
    ],
    "examples": [
      {
        "in": "{\"statement\":{\"profile\":\"CDS94-Sigma-OR-P256-SHA256-v1\",\"mode\":\"or\",\"suite\":\"P256-SHA256\",\"publicKey1\":\"036b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296\",\"publicKey2\":\"037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978\",\"context\":\"lower-boundary\"},\"proof\":{\"T1\":\"03584272e9bede1434d3ce725820c5467d273aa4d62d358d928b9dc6500a9ab8a9\",\"T2\":\"028ec44655ad86d9d0c0da5ba27e6021750712dd30de0db9f4d473ef7690e77757\",\"c1\":\"8f3adbac2513f0af1ae3cd1726d88e857eb01869f46f9f4d6936cf86d25c7712\",\"c2\":\"596d68c987586b318177256f078eba11d62c961033093a35c5790980732987e9\",\"r1\":\"b80e63c8b7babe517826ee56d09195d618d6a8474984941dc713bbb251bd7669\",\"r2\":\"4c27daeaff75f35dcc9e76c82c2ae40997679ab4f5e8543b898f43319e714d1a\"}}",
        "param": "双槽或 JSON 信封输入，无需参数",
        "out": "{\"valid\":true,\"profile\":\"CDS94-Sigma-OR-P256-SHA256-v1\",\"mode\":\"or\",\"suite\":\"P256-SHA256\"}",
        "desc": "无需秘密见证独立验证 P-256 CDS94 OR 证明",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "切勿把验证器接受结果误读为「证明者持有分支 1」：OR 验证通过只保证至少知晓一支秘密，且两支在密码学上不可区分。",
      "若篡改 `c1`、`c2`、`r1`、`r2`、`publicKey1`、`publicKey2` 或 `context` 任一字节，验证均会返回 `valid:false`。",
      "验证器不消耗任何随机数，且不接受任何秘密参数；跨模式提交（如把 AND 证明喂给 OR 陈述）会立即报错拒绝。"
    ],
    "aka": [
      "Sigma组合证明验证",
      "CDS94验证",
      "OR证明验证",
      "AND证明验证",
      "见证不可区分验证",
      "析取证明验签",
      "合取证明验签",
      "sigmaComposeVerify",
      "Verify CDS94 Proof",
      "Sigma OR Verify",
      "Sigma AND Verify",
      "Disjunctive Proof Verifier",
      "Zero Knowledge Composition Verify"
    ]
  },

  "bulletproofRangeProve": {
    "what": "**Bulletproofs 范围证明生成**基于 Bünz 等（IEEE S&P 2018）在 Ristretto255 素阶群上实现单值对数长度零知识范围证明（显式洁净室配置 `Bulletproofs-Ristretto255-SHA512-v1`），无需可信设置即可证明 Pedersen 承诺 $V = vB + \\gamma B_{\\text{blinding}}$ 中的秘密整数满足 $0 \\le v < 2^n$（$n \\in \\{8, 16, 32, 64\\}$）。",
    "principle": "协议将范围约束 $v \\in [0, 2^n)$ 归约为向量内积关系，再通过 $\\log_2 n$ 轮递归折半压缩至常数量级证明（不含可信初始化 SRS）：\n\n1. **无后门正交基点与位分解**：利用 RFC 9380 `hash_to_ristretto255` 确定性派生独立基点 $B_{\\text{blinding}}$ 及向量基 $\\mathbf{G}, \\mathbf{H} \\in \\mathbb{G}^n$。将 $v$ 展开为比特向量 $\\mathbf{a}_L \\in \\{0,1\\}^n$ 并令 $\\mathbf{a}_R = \\mathbf{a}_L - \\mathbf{1}^n$，使范围条件等价于 $\\langle \\mathbf{a}_L, \\mathbf{2}^n \\rangle = v$、$\\mathbf{a}_L \\circ \\mathbf{a}_R = \\mathbf{0}$ 与 $\\mathbf{a}_L - \\mathbf{1} - \\mathbf{a}_R = \\mathbf{0}$。\n\n2. **盲化多项式与 Fiat–Shamir 挑战**：承诺 $(A, S)$ 后由滚动 SHA-512 转录派生挑战 $(y, z)$，构造一次向量多项式 $\\mathbf{l}(X) = (\\mathbf{a}_L - z\\mathbf{1}) + \\mathbf{s}_L X$、$\\mathbf{r}(X) = \\mathbf{y}^n \\circ (\\mathbf{a}_R + z\\mathbf{1} + \\mathbf{s}_R X) + z^2 \\mathbf{2}^n$ 与二次标量多项式 $t(X) = \\langle \\mathbf{l}(X), \\mathbf{r}(X) \\rangle = t_0 + t_1 X + t_2 X^2$，提交 $(T_1, T_2)$ 后在挑战 $x$ 处揭示 $(\\hat{t}, \\tau_x, \\mu)$。\n\n3. **对数级内积论证（IPA）**：基于挑战 $w$ 定义正交基 $Q = wB$，经 $k = \\log_2 n$ 轮折半输出交叉项 $(L_j, R_j)_{j=0}^{k-1}$ 与最终标量 $(a, b)$。总证明仅含 $4 + 2\\log_2 n$ 个群点与 $5$ 个标量（如 64 位证明仅 16 个点 + 5 个标量 = 672 字节载荷），公开产物绝不泄露 $v$ 或 $\\gamma$。",
    "usage": "主输入框填写公开上下文 `context`（可留空，最多 4096 字节），秘密数值**不要**写入主输入框！在敏感参数区选择位宽 `bitLength`（`8` / `16` / `32` / `64`），填写秘密非负整数 `value`（严格满足 $0 \\le v < 2^n$），`blinding`（32 字节小端 hex，留空安全随机）与 `nonceSeed`（复算用 32 字节 hex，留空安全随机）。导出 `bulletproof-range-statement.json` 与 `bulletproof-range-proof.json`。\n\n```text\nbitLength: 8\nvalue: 1\nblinding: efcdab89674523e1acef0d7c3301000000000000000000000000000000000000\ncontext: bp8-val1\n```",
    "formulas": [
      {
        "tex": "V = v B + \\gamma B_{\\text{blinding}},\\qquad 0 \\le v < 2^n,\\quad n \\in \\{8, 16, 32, 64\\}",
        "caption": "Pedersen 数值承诺与待证明的无符号整数范围"
      },
      {
        "tex": "t(x) = \\langle \\mathbf{l}(x), \\mathbf{r}(x) \\rangle,\\quad \\delta(y,z) = (z - z^2)\\langle \\mathbf{1}^n, \\mathbf{y}^n \\rangle - z^3\\langle \\mathbf{1}^n, \\mathbf{2}^n \\rangle",
        "caption": "范围约束合并后的内积多项式及其公开偏移项"
      },
      {
        "tex": "|\\pi| = (4 + 2\\log_2 n)\\cdot 32\\,\\text{B} + 5\\cdot 32\\,\\text{B} = O(\\log_2 n)",
        "caption": "单值 Bulletproofs 对数级证明载荷字节数（n=64 仅 672 字节）"
      }
    ],
    "examples": [
      {
        "in": "bp8-val1",
        "param": "bitLength=8, value=1, blinding=efcdab89674523e1acef0d7c3301000000000000000000000000000000000000, nonceSeed=a2..a2(32B)",
        "out": "ae97b875004c76513e991b0f4159f3c5cdb2e754ed8853cdf5986191d4bb2c25",
        "desc": "为 8 位秘密整数 v=1 生成承诺 V 与 3 轮内积折叠范围证明（确定性种子便于复算核对）",
        "run": {
          "dir": "run",
          "params": {
            "bitLength": "8",
            "value": "1",
            "blinding": "efcdab89674523e1acef0d7c3301000000000000000000000000000000000000",
            "nonceSeed": "a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2"
          },
          "match": "contains"
        }
      }
    ],
    "tips": [
      "本工具使用显式洁净室配置 `Bulletproofs-Ristretto255-SHA512-v1`（SHA-512 长度前缀转录 + RFC 9380 基点），**不冒充**也不兼容 Dalek Rust 的 Merlin/Strobe128 线格式。",
      "透明无信任设置（Transparent Setup）不等于抗量子安全：Ristretto255 上的 Pedersen 承诺具备信息论完美隐藏性，但绑定性与范围可靠性基于经典离散对数假设。",
      "64 位范围证明在纯 JS 中计算量较大（数百毫秒级），因此工具关闭了逐键自动运行，需点击运行按钮显式执行。",
      "所有秘密参数（`value`、`blinding`、`nonceSeed`）均标为敏感、永不自动落盘；参考论文：Bünz et al., IEEE S&P 2018 (ePrint 2017/1066)。"
    ],
    "aka": [
      "Bulletproofs范围证明",
      "子弹证明",
      "零知识范围证明",
      "内积范围证明",
      "Pedersen范围证明",
      "机密交易范围证明",
      "无信任设置范围证明",
      "bulletproofRangeProve",
      "Bulletproofs Range Proof",
      "Ristretto255 Bulletproofs",
      "Inner Product Range Proof",
      "Confidential Range Proof",
      "ZK Range Proof Prover"
    ]
  },

  "bulletproofRangeVerify": {
    "what": "**Bulletproofs 范围证明验证**接收公开陈述 `statement`（含 Pedersen 承诺 $V$、位宽 $n$ 与上下文）和证明 `proof`，通过多项式求值检查与单次多标量展开内积方程校验 $V$ 承诺的隐藏值确在 $[0, 2^n)$ 内，全程无需知道秘密值 $v$ 或盲因子 $\\gamma$。",
    "principle": "验证器先严格检查 `profile`、`bitLength`（$\\in \\{8, 16, 32, 64\\}$）、$L/R$ 数组长度是否恰为 $\\log_2 n$ 以及全部点与标量的规范 Ristretto255 编码，随后按固定 SHA-512 滚动转录重放并恢复挑战 $(y, z, x, w, u_0, \\dots, u_{k-1})$：\n\n1. **多项式求值一致性检验**：计算 $\\delta(y, z)$ 并核对 Pedersen 承诺线性关系：\n$$(\\hat{t} - \\delta(y, z)) B + \\tau_x B_{\\text{blinding}} - z^2 V - x T_1 - x^2 T_2 \\stackrel{?}{=} O$$\n\n2. **多标量展开单方程内积检验**：将 $k = \\log_2 n$ 轮折叠挑战展开为 $n$ 个基点权重 $s_i = \\prod_{j=0}^{k-1} u_j^{b(i,j)}$（满足 $s_i^{-1} = s_{n-1-i}$），将全部 $4 + 2\\log_2 n + 2n$ 个群点合并为单次 Strauss–Shamir 多标量乘法（MSM）判定是否为单位元 $O$，相比逐轮折叠显著降低验证耗时：\n$$A + xS - \\mu B_{\\text{blinding}} + (\\hat{t} - ab)w B + \\sum_{j=0}^{k-1}(u_j^2 L_j + u_j^{-2} R_j) + \\sum_{i=0}^{n-1}(-z - a s_i)G_i + \\sum_{i=0}^{n-1}\\bigl(z + z^2 y^{-i}2^i - b s_i^{-1} y^{-i}\\bigr)H_i \\stackrel{?}{=} O$$",
    "usage": "在「公开陈述 JSON」与「证明 JSON」两个独立槽位中分别导入 `bulletproof-range-statement.json` 与 `bulletproof-range-proof.json`（或向主输入框粘贴 `{statement, proof}` JSON 信封）。验证通过输出 `{\"valid\":true,\"profile\":\"Bulletproofs-Ristretto255-SHA512-v1\",\"bitLength\":n}`；任一数学字段遭篡改均返回 `valid:false`。",
    "formulas": [
      {
        "tex": "\\hat{t} B + \\tau_x B_{\\text{blinding}} \\stackrel{?}{=} z^2 V + \\delta(y,z) B + x T_1 + x^2 T_2",
        "caption": "常数项与多项式求值一致性方程（Bünz et al. 2018 eq. 65）"
      },
      {
        "tex": "s_i = \\prod_{j=0}^{\\log_2 n - 1} u_j^{b(i,j)},\\qquad s_i^{-1} = s_{n-1-i}",
        "caption": "内积递归挑战的 O(n) 展开系数，用于单次多标量验证"
      }
    ],
    "examples": [
      {
        "in": "{\"statement\":{\"profile\":\"Bulletproofs-Ristretto255-SHA512-v1\",\"bitLength\":8,\"commitment\":\"ae97b875004c76513e991b0f4159f3c5cdb2e754ed8853cdf5986191d4bb2c25\",\"context\":\"bp8-val1\"},\"proof\":{\"A\":\"e807bf4495e5528dbc9898f6cd89bc47c4a370c2d467621db568f149b8c50207\",\"S\":\"961ff23376ddd6083db74d578bcb29b1284f4c6bc86a9508a9ab397b97acae24\",\"T1\":\"6e0cbe403f1adf4e62a4b8b4c663e4adf3e436e537002a30cc736e19da376307\",\"T2\":\"9af0a04cd2fb38c4aa8ab7e0dec5034894fb63a2fc8f0155ff06a4188426107c\",\"tau_x\":\"a77f5404c4a9dac537fa436c13bb6c73588aa353e4c406664498d38204ce600f\",\"mu\":\"b9eec6fe8e5fb5369938a3d60f74334aee2362788d30209ddec26695879d8c0f\",\"t_hat\":\"779cd79fb03896d24f8e10adbb5a892aee8b7b3463507d1152443af56390d20a\",\"L\":[\"da0aee5847ed453170eb52c7c7a3519acfd6413483d09808ae16f1b29901e50f\",\"5a911dbd597dd18706da34f8389f8f5b7cf1a79a03813be856710f3f40803d3b\",\"222df810a242e94c56f874ebfef4aebf00e9214c5590ddb2b76d71038714e10b\"],\"R\":[\"a25e591b6f2636704960ae6acb2787c9e98bf01ea27a57dc8d9ff26a8f87a650\",\"54ab2e53cc303df9ce1caf854e3137a26eb1826c87d265271b0533bafe97982d\",\"7c0d747bec09cb697f93c651ba2ff382877acee8546650b42a5101a8e9713f19\"],\"a\":\"b63de564be5057edbd686da933cd89d03b532acdeae5390f867a4cbcf0bc670e\",\"b\":\"0495ec8054c11507a3d81487ecc7157df344ff4f7ababcbc2d4ad9923648a409\"}}",
        "param": "双槽或 JSON 信封输入，无需参数",
        "out": "{\"valid\":true,\"profile\":\"Bulletproofs-Ristretto255-SHA512-v1\",\"bitLength\":8}",
        "desc": "不提供秘密值 v 与盲因子，独立验证 8 位 Bulletproofs 范围证明",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "验证通过仅说明承诺 $V$ 对应的值落在 $[0, 2^n)$ 且上下文一致，应用层仍须自行绑定 $V$ 与具体业务交易或账户。",
      "篡改 $V, A, S, T_1, T_2, L_j, R_j, \\tau_x, \\mu, \\hat{t}, a, b$ 或 `context` 任一项均会返回 `valid:false`；修改 `bitLength` 导致与 $L/R$ 轮数不符会直接抛错拒绝。",
      "本验证器仅校验 `Bulletproofs-Ristretto255-SHA512-v1` 洁净室单值配置，不接受 Dalek 聚合范围证明二进制字节流。"
    ],
    "aka": [
      "Bulletproofs范围证明验证",
      "子弹证明验证",
      "零知识范围验证",
      "内积证明验签",
      "Pedersen范围验证",
      "范围证明校验器",
      "bulletproofRangeVerify",
      "Verify Bulletproof Range",
      "Bulletproofs Verifier",
      "Ristretto255 Range Verify",
      "IPA Range Proof Verify",
      "ZK Range Proof Verifier",
      "Multi-Scalar Range Check"
    ]
  }
};
