/*
 * edu-matrix-keyconv-sm9ext.js — matrixModCalc / eccPointCompress / keyFormatConvert / sm9KeyEncaps / sm9KeyExchange 中文科普卡分片。
 * 契约：纯数据导出对象、无 import、无副作用；aka >= 12；全部示例附可执行 run 规格。
 */
export default {
  matrixModCalc: {
    what: "在模环 Z/mZ（含合数模）、精确大整数环 Z 与二元域 GF(2) 上执行任意精度 BigInt 矩阵乘法、加减、行列式、逆矩阵、行最简形（RREF）、转置与二进制快速幂。",
    principle: "密码学、编码理论（如 Hill 密码、Reed-Solomon、纠错码、LFSR 状态转移与格基归约）中经常需要对矩阵执行精确整数或模算术运算，而普通浮点数矩阵在大于 $2^{53}$ 时就会丢失精度，并在合数模 $m$（如 Hill 密码常用的 $\\mathbb{Z}/26\\mathbb{Z}$）下容易因局部主元与 $m$ 不互素导致高斯消元报错。\n\n本工具采用三种针对性精确算法：\n- **模环 $\\mathbb{Z}/m\\mathbb{Z}$**：使用行列式恒为 $+1$ 的 $SL_n(\\mathbb{Z})$ 幺模 Bézout 行组合（由扩展欧几里得 `egcd(a, b)` 给出系数）完成上三角化，从而在任何合数模 $m \\ge 2$ 下准确算出 $\\det(A) \\bmod m$；仅当 $\\gcd(\\det(A), m) = 1$ 时按标准判定存在模逆矩阵 $A^{-1} \\bmod m$ 并完成回代。\n- **精确整数 $\\mathbb{Z}$ / 有理数 $\\mathbb{Q}$**：用 Bareiss 无分母算法精确计算整数行列式，仅当 $|\\det(A)| = 1$（幺模矩阵）时存在整数逆矩阵 $A^{-1} \\in M_n(\\mathbb{Z})$；RREF 则在约分 BigInt 有理数上精确化简。\n- **二元域 $\\mathrm{GF}(2)$**：基于 $\\mathbb{F}_2$ 按位异或消元（加减等同于异或），适合二进制线性变换与线性密码分析。",
    formulas: [
      { tex: "A^{-1} \\bmod m \\text{ 存在} \\iff \\gcd(\\det(A), m) = 1, \\quad \\det \\begin{pmatrix} u & v \\\\ -b/g & a/g \\end{pmatrix} = 1", caption: "合数模可逆判据与幺模 Bézout 消元矩阵" },
      { tex: "A^k \\equiv \\prod_{b_i = 1} A^{2^i} \\pmod{m}, \\quad A^{-k} \\equiv (A^{-1})^k \\pmod{m}", caption: "二进制快速幂与负指数求逆幂" },
    ],
    usage: "主输入框填矩阵 A（支持标准二维数组 `[[1,2],[3,4]]`、MATLAB 风格 `[1 2; 3 4]` 或换行/分号/逗号分隔行，支持 `0x` 十六进制与超大整数）；二元运算（`mul`/`add`/`sub`）在参数 `matrixB` 填矩阵 B；`domain` 选 `mod`/`int`/`gf2`，`mod` 下填模数 `modulus >= 2`，`pow` 下填整数幂次 `exponent`。",
    examples: [
      {
        in: "[[2, 3], [3, 2]]",
        param: "op=inv, domain=mod, modulus=6",
        out: "[[2, 3], [3, 2]]",
        desc: "合数模 m=6 下各元素均为零因子但 det≡1 (mod 6)，SL_n(Z) 消元准确求出逆矩阵",
        run: {
          dir: "run",
          params: { op: "inv", domain: "mod", modulus: "6", matrixB: "", exponent: "2", outputFormat: "report" },
          match: "contains",
        },
      },
      {
        in: "[[1, 1], [0, 1]]",
        param: "op=mul, domain=gf2, B=[[1, 0], [1, 1]]",
        out: "[[0, 1], [1, 1]]",
        desc: "GF(2) 二元域上执行模 2 矩阵乘法（加法等价按位异或）",
        run: {
          dir: "run",
          params: { op: "mul", domain: "gf2", modulus: "2", matrixB: "[[1, 0], [1, 1]]", exponent: "2", outputFormat: "report" },
          match: "contains",
        },
      },
      {
        in: "[[1, 1], [1, 0]]",
        param: "op=pow, domain=int, exponent=10",
        out: "[[89, 55], [55, 34]]",
        desc: "精确 BigInt 整数矩阵快速幂计算斐波那契第 10 项矩阵",
        run: {
          dir: "run",
          params: { op: "pow", domain: "int", modulus: "257", matrixB: "", exponent: "10", outputFormat: "report" },
          match: "contains",
        },
      },
    ],
    tips: [
      "CTF 中 Hill 密码常取 $m=26$ 或 $m=256$ 这类合数模，即使某列全是 $2$ 和 $3$ 的倍数（各自不可逆），只要组合后 $\\gcd(\\det, m) = 1$ 依然可求逆。",
      "若输入包含超过 `Number.MAX_SAFE_INTEGER`（$2^{53}-1$）的格密码大整数，本工具解析器直接按十进制文本切分出 `BigInt`，不经过浮点数。",
      "整数环 $\\mathbb{Z}$ 上仅有 $\\det = \\pm 1$ 的幺模矩阵才有整数逆矩阵；若需查看非幺模整数矩阵的化简结果，可使用 `RREF` 模式得到精确分数形式。",
    ],
    aka: [
      "矩阵模运算", "模矩阵求逆", "矩阵行列式", "矩阵快速幂", "GF(2) 矩阵",
      "行最简形", "RREF", "Modular Matrix Calculator", "Matrix Inverse Modulo m",
      "Matrix Determinant BigInt", "Hill Cipher Matrix", "GF2 Matrix Algebra", "线性代数计算器",
    ],
  },

  eccPointCompress: {
    what: "遵循 SEC 1 v2.0 规范，对 SM2、NIST P-192/224/256/384/521、secp256k1 与 Brainpool P256r1/P384r1/P512r1 椭圆曲线点执行压缩（02/03‖x）与 Tonelli-Shanks 解压缩（04‖x‖y）。",
    principle: "素域 $E(\\mathbb{F}_p): y^2 \\equiv x^3 + ax + b \\pmod p$ 上每个横坐标 $x$ 至多对应两个对称纵坐标 $y$ 与 $p-y$。因为奇素数 $p$ 为奇数，一正一负恰为一奇一偶，所以只需保留 $x$ 与 $y \\bmod 2$（`0x02` 表示偶数，`0x03` 表示奇数），即可将公钥长度缩短近一半。\n\n压缩前工具会校验坐标满足 $0 \\le x, y < p$、曲线方程 $y^2 \\equiv x^3+ax+b \\pmod p$ 以及 $[n]P = \\mathcal{O}$ 子群阶条件；解压缩时不仅用快速公式处理 $p \\equiv 3 \\pmod 4$ 曲线，还使用完整的 **Tonelli-Shanks** 算法处理诸如 NIST P-224（$p \\equiv 1 \\pmod 4$）等一般素域，并在无二次剩余或 $x \\ge p$ 时立即报错拒绝。",
    formulas: [
      { tex: "y^2 \\equiv x^3 + a x + b \\pmod{p}, \\qquad \\text{prefix} = \\mathtt{0x02} + (y \\bmod 2)", caption: "SEC 1 压缩点前缀与奇偶性编码" },
      { tex: "\\left(\\frac{x^3+ax+b}{p}\\right) = 1 \\implies y^2 \\equiv x^3+ax+b \\pmod p \\;(\\text{Tonelli-Shanks})", caption: "勒让德符号检验与一般奇素数模二次剩余开方" },
    ],
    usage: "在参数 `curve` 选择目标椭圆曲线。切换为「编码 (`encode`)」时输入非压缩点 `04||x||y`、裸 `x||y` 或逗号分隔坐标 `x,y`，输出规范 SEC 1 压缩点 `02/03||x`；切换为「解码 (`decode`)」时输入 `02||x` 或 `03||x`，还原出 `04||x||y`。默认 `outputFormat=\"hex\"` 便于直接串联与对拍，`report`/`json` 可看详细坐标。",
    examples: [
      {
        in: "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0",
        param: "encode, curve=sm2p256v1, outputFormat=hex",
        out: "0232c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7",
        desc: "GB/T 32918.5 sm2p256v1 基点 G 压缩为 33 字节 02||x",
        run: {
          dir: "encode",
          params: { curve: "sm2p256v1", outputFormat: "hex" },
          match: "exact",
        },
      },
      {
        in: "02b70e0cbd6bb4bf7f321390b94a03c1d356c21122343280d6115c1d21",
        param: "decode, curve=p224, outputFormat=hex",
        out: "04b70e0cbd6bb4bf7f321390b94a03c1d356c21122343280d6115c1d21bd376388b5f723fb4c22dfe6cd4375a05a07476444d5819985007e34",
        desc: "NIST P-224（p ≡ 1 (mod 4)）通过 Tonelli-Shanks 解压缩基点 G",
        run: {
          dir: "decode",
          params: { curve: "p224", outputFormat: "hex" },
          match: "exact",
        },
      },
    ],
    tips: [
      "NIST P-521 素数占 521 位，单坐标按字节对齐需 `66` 字节（`132` 个十六进制字符），因此压缩点为 `67` 字节，非压缩为 `133` 字节。",
      "若在解压缩时收到无二次剩余的 $x$ 坐标（不在曲线上，或伪造私钥探针点），算法会直接抛错，避免无效曲线风险。",
    ],
    aka: [
      "ECC 点压缩", "公钥点解压缩", "SEC 1 Point Compression", "EC Public Key Decompress",
      "Tonelli-Shanks", "SM2 公钥压缩", "P-224 解压缩", "Brainpool 点压缩",
      "secp256k1 压缩公钥", "02 03 04 转换", "Elliptic Curve Point Codec", "eccPointCompress",
    ],
  },

  keyFormatConvert: {
    what: "自动识别 PEM、DER（Hex / Base64 / 原始字节）、JWK JSON 与 Raw hex，在各标准密钥封装格式间无损转换，覆盖 RSA、SM2、P-256/384/521、secp256k1、Ed25519 与 X25519。",
    principle: "不同密码库和协议栈对同一把非对称密钥往往使用不同编码包装：\n- **PEM (RFC 7468)** 与 **DER (ITU-T X.690 ASN.1)**：`PUBLIC KEY`（SPKI, RFC 5280）、`PRIVATE KEY`（PKCS#8, RFC 5208 / RFC 5958）、`RSA PRIVATE/PUBLIC KEY`（PKCS#1, RFC 8017）、`EC PRIVATE KEY`（SEC 1, RFC 5915）与 `CERTIFICATE`（X.509 证书公钥提取）。\n- **JWK JSON (RFC 7517 / RFC 7518 / RFC 8037)**：以 Base64url 无填充字段（RSA `n/e/d/p/q/dp/dq/qi`、EC `crv/x/y/d`、OKP `crv/x/d`）表达密钥。\n- **Raw Hex**：EC / SM2 裸公钥点 `04||x||y` 或标量 `d`，以及 Ed25519 / X25519 的 32 字节原始公钥/种子。\n\n本工具解析后还会核对关键数学一致性（RSA $p \\cdot q = n$、EC $[d]G = (x,y)$、Ed25519 公钥重算等），并输出可直连 OpenSSL 3.x 验证的标准化 ASN.1。",
    formulas: [
      { tex: "\\text{SPKI} = \\text{SEQ}\\{\\text{AlgId}(\\text{oid}, \\text{curve}),\\; \\text{BIT STRING}(K_{\\text{pub}})\\}", caption: "SubjectPublicKeyInfo 与 PKCS#8 统一封装结构" },
      { tex: "\\text{Base64url}(v) = \\mathrm{Base64}_{\\text{url}}(v)\\text{ without }\\mathtt{=}", caption: "RFC 7517 / RFC 7518 JWK 坐标编码" },
    ],
    usage: "粘贴或导入任意格式的公钥、私钥或 X.509 证书（支持直接上传 `.pem` / `.der` / `.jwk` 原始文件字节），在 `targetFormat` 选择目标格式，可选指定 `keyStructure`（如 `pkcs1`、`sec1`、`pkcs8` 或用 `spki` 从私钥提取公钥）。输入为无结构标签的裸字节时可通过 `ecCurve` 与 `rawKeyKind` 消除长度歧义。含私钥的转换自动标为 `sensitive: true`。",
    examples: [
      {
        in: "302a300506032b6570032100d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
        param: "targetFormat=pem, keyStructure=auto",
        out: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\n-----END PUBLIC KEY-----",
        desc: "将 Ed25519 RFC 8032 SPKI DER Hex 转换为标准 PEM PUBLIC KEY",
        run: {
          dir: "run",
          params: { targetFormat: "pem", keyStructure: "auto", ecCurve: "auto", rawKeyKind: "auto", outputMode: "value" },
          match: "exact",
        },
      },
      {
        in: "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0",
        param: "targetFormat=jwk, ecCurve=sm2p256v1",
        out: "\"crv\": \"SM2\"",
        desc: "将 SM2 65 字节非压缩点转为 JWK JSON（自动计算 Base64url 坐标）",
        run: {
          dir: "run",
          params: { targetFormat: "jwk", keyStructure: "auto", ecCurve: "sm2p256v1", rawKeyKind: "auto", outputMode: "value" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Ed25519 与 X25519 的 32 字节原始私钥和 32 字节原始公钥长度完全相同，转换裸字节时务必在 `rawKeyKind` 中显式选择 `public` 或 `private`。",
      "若需要将传统 OpenSSL SM2 私钥导出给只认 PKCS#8 的库使用，可把 SEC 1 / JWK 转为 `targetFormat=\"pem\"`、`keyStructure=\"pkcs8\"`。",
    ],
    aka: [
      "密钥格式转换", "PEM DER JWK 互转", "RSA SM2 Ed25519 转换", "Key Format Converter",
      "PKCS8 to PKCS1", "SEC1 to PKCS8", "JWK Converter RFC 7517", "X509 Public Key Extract",
      "SPKI DER Hex", "OKP JWK Converter", "OpenSSL Key Converter", "keyFormatConvert",
    ],
  },

  sm9KeyEncaps: {
    what: "基于 GM/T 0044.4-2016 §6 与 GM/T 0044.5-2016 的 SM9 标识密钥封装机制（KEM）：只需接收方标识 ID_B 与加密主公钥即可封装出共享密钥 K 及密文 C，接收方用 de_B 校验并解封装还原。",
    principle: "SM9 密钥封装允许发送方 A 在不预先交互的情况下直接为身份标识为 $ID_B$ 的用户 B 生成并封装一段定长会话密钥 $K$：\n- **封装 (`encode`)**：先算 $Q_B = [H_1(ID_B \\parallel h_{id}, N)]P_1 + P_{pub\\text{-}e} \\in \\mathbb{G}_1$，随机取 $r \\in [1, N-1]$（通过统一随机源 `randSource.randomBytes` 生成），算密文点 $C = [r]Q_B \\in \\mathbb{G}_1$ 与双线性对幂 $w = e(P_{pub\\text{-}e}, P_2)^r \\in \\mathbb{G}_T$，最后经基于 SM3 的计数器式 $\\mathrm{KDF}(C \\parallel w \\parallel ID_B, klen)$ 派生密钥 $K$。\n- **解封装 (`decode`)**：接收方 B 首先必须严格校验 $C \\in \\mathbb{G}_1 \\setminus \\{\\mathcal{O}\\}$（包含域边界、曲线方程 $y^2=x^3+5$ 与 $[N]C=\\mathcal{O}$ 子群检验），再算 $w' = e(C, de_B)$，由双线性性质可得 $w' = w$，从而恢复完全一致的密钥 $K'$。",
    formulas: [
      { tex: "Q_B = [H_1(ID_B \\parallel h_{id}, N)]P_1 + P_{pub\\text{-}e}, \\quad C = [r]Q_B, \\quad w = e(P_{pub\\text{-}e}, P_2)^r", caption: "GM/T 0044.4-2016 §6.1 SM9 密钥封装主流程" },
      { tex: "w' = e(C, de_B) = e([r]Q_B, [k_e t_1^{-1}]P_2) = w, \\quad K = \\mathrm{KDF}(C \\parallel w \\parallel ID_B, klen)", caption: "R-ate 双线性对正确性关系与 KDF 派生" },
    ],
    usage: "「编码 (`encode`)」执行封装：填入 65B（或 64B）加密主公钥 `masterPub`、接收方标识 `uid`、函数标识 `hid`（默认 `03`）与输出字节长度 `klen`（如 `32`），随机数 `fixedR` 留空时走统一随机源；「解码 (`decode`)」在主输入框填入密文点 `C`、参数 `userPriv` 填接收方加密私钥 `de_B`（129B/128B G2 点）即可解封装。所有私钥与封装输出均标为 `sensitive: true`。",
    examples: [
      {
        in: "",
        param: "encode, GM/T 0044.5 密钥封装向量 (uid=Bob, klen=32)",
        out: "K (32B)  = 4ff5cf86d2ad40c8f4bac98d76abdbde0c0e2f0a829d3f911ef5b2bce0695480",
        desc: "GM/T 0044.5-2016 密钥封装官方向量（C 与 K 逐字节匹配）",
        run: {
          dir: "encode",
          params: {
            masterPub: "04787ed7b8a51f3ab84e0a66003f32da5c720b17eca7137d39abc66e3c80a892ff769de61791e5adc4b9ff85a31354900b202871279a8c49dc3f220f644c57a7b1",
            uid: "Bob",
            hid: "03",
            klen: 32,
            fixedR: "000074015f8489c01ef4270456f9e6475bfb602bde7f33fd482ab4e3684a6722",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "041edee2c3f465914491de44cefb2cb434ab02c308d9dc5e2067b4fed5aaac8a0f1c9b4c435eca35ab83bb734174c0f78fde81a53374aff3b3602bbc5e37be9a4c",
        param: "decode, GM/T 0044.5 密钥封装向量 de_B",
        out: "解封装密钥 K' (32B) = 4ff5cf86d2ad40c8f4bac98d76abdbde0c0e2f0a829d3f911ef5b2bce0695480",
        desc: "接收方 Bob 用私钥 de_B 校验密文 C 并解封装还原 K'",
        run: {
          dir: "decode",
          params: {
            uid: "Bob",
            klen: 32,
            userPriv: "0494736acd2c8c8796cc4785e938301a139a059d3537b6414140b2d31eecf41683115bae85f5d8bc6c3dbd9e5342979acccf3c2f4f28420b1cb4f8c0b59a19b1587aa5e47570da7600cd760a0cf7beaf71c447f3844753fe74fa7ba92ca7d3b55f27538a62e7f7bfb51dce08704796d94c9d56734f119ea44732b50e31cdeb75c1",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "封装密文 $C$ 是 $\\mathbb{G}_1$ 上的点，标准中参与 KDF 拼接的是未压缩的 `64` 字节 `x||y`（不含 `04` 前缀），而传输序列化常用 `65` 字节 `04||x||y`；本工具解封装自动兼容两种长度。",
      "若 `C` 不在曲线 $y^2=x^3+5$ 或不在 $N$ 阶子群中，`decode` 会明确报错拒绝，防止无效点或小子群攻击。",
    ],
    aka: [
      "SM9 密钥封装", "SM9 KEM", "GM/T 0044.4 密钥封装", "GM/T 0044.5 密钥封装",
      "GB/T 38635.4 密钥封装", "SM9 Key Encapsulation", "SM9 Key Decapsulation",
      "SM9 WrapKey", "SM9 身份加密密钥协商", "国密 SM9 封装解封装", "BN256 KEM", "sm9KeyEncaps",
    ],
  },

  sm9KeyExchange: {
    what: "遵循 GM/T 0044.3-2016 §6.1 与 GM/T 0044.5-2016 的 SM9 两方标识密钥交换协议：基于双方身份与加密私钥交互计算临时点 R_A/R_B、双线性对分量 g_1/g_2/g_3、会话密钥 SK 与双向密钥确认哈希 S_B/S_1/S_A/S_2。",
    principle: "在 SM9 两方认证密钥交换中，发起方 A 持有身份 $ID_A$ 与私钥 $de_A$，响应方 B 持有身份 $ID_B$ 与私钥 $de_B$：\n1. A 取随机数 $r_A \\in [1, N-1]$，算 $Q_B = [H_1(ID_B \\parallel h_{id}, N)]P_1 + P_{pub\\text{-}e}$ 与临时点 $R_A = [r_A]Q_B$；\n2. B 取随机数 $r_B \\in [1, N-1]$，验证 $R_A \\in \\mathbb{G}_1$ 后计算 $R_B = [r_B]Q_A$ 与 $g_1 = e(R_A, de_B),\\; g_2 = e(P_{pub\\text{-}e}, P_2)^{r_B},\\; g_3 = g_1^{r_B}$，并得出 $SK_B = \\mathrm{KDF}(ID_A \\parallel ID_B \\parallel R_A \\parallel R_B \\parallel g_1 \\parallel g_2 \\parallel g_3, klen)$ 与确认哈希 $S_B$；\n3. A 验证 $R_B \\in \\mathbb{G}_1$，算 $g_1' = e(P_{pub\\text{-}e}, P_2)^{r_A},\\; g_2' = e(R_B, de_A),\\; g_3' = (g_2')^{r_A}$，核对 $S_1 = S_B$ 后产出 $SK_A$ 与 $S_A$；最终 B 校验 $S_2 = S_A$。\n\n留空临时标量 `fixedRA`/`fixedRB` 时一律经统一随机源 `randSource.randomBytes` 生成。",
    formulas: [
      { tex: "g_1 = e(R_A, de_B) = e(P_{pub\\text{-}e}, P_2)^{r_A}, \\quad g_2 = e(P_{pub\\text{-}e}, P_2)^{r_B} = e(R_B, de_A), \\quad g_3 = e(P_{pub\\text{-}e}, P_2)^{r_A r_B}", caption: "SM9 密钥交换三对 GT 共享元素一致性" },
      { tex: "SK = \\mathrm{KDF}(ID_A \\parallel ID_B \\parallel R_A \\parallel R_B \\parallel g_1 \\parallel g_2 \\parallel g_3, klen)", caption: "GM/T 0044.3-2016 会话密钥派生与 S_B/S_1 (0x82)、S_A/S_2 (0x83) 确认" },
    ],
    usage: "填入加密主公钥 `masterPub`、双方私钥 `privA` 与 `privB`、双方身份 `idA`/`idB` 与目标长度 `klen`（字节）。若要复现标准测试向量，可在 `fixedRA` / `fixedRB` 填入 32 字节十六进制标量；若留空则自动通过统一随机源生成新会话。勾选 `confirm` 可同时计算并验证 $S_B/S_1/S_A/S_2$。私钥与结果均标为 `sensitive: true`。",
    examples: [
      {
        in: "",
        param: "GM/T 0044.5 密钥交换向量 (Alice↔Bob, klen=16, 含双向确认)",
        out: "协商密钥 SK (16B) = 68b20d3077ea6e2b825315836fdbc633",
        desc: "GM/T 0044.5-2016 密钥交换官方向量（SK 与 S_B/S_1/S_A/S_2 逐字节一致）",
        run: {
          dir: "run",
          params: {
            masterPub: "049174542668e8f14ab273c0945c3690c66e5dd09678b86f734c4350567ed0628354e598c6bf749a3dacc9fffedd9db6866c50457cfc7aa2a4ad65c3168ff74210",
            privA: "044c5ec9c8ca8deba238cc3e500458f5147911f2251a4bd0aa903bb5f8d5fd23b40360dbbdd69a05730775bb3f8ad799cc571dcb883d417b8d239302bd90097c6b21f05a64f659287400f2d20272329f2a80eb60767c9ff9d23ce8046af5c950d068afffd503c768a765731f62fc3cb7b7705456d40830e868cc17a7f951855678",
            privB: "04713e27fb1c09a61a0862654578d4a6450e1493efec23db0f7c428b99ddfddde80d9c3b422aebb8abfc847d8aab1348b6f96f103dcedcd7a5dc9071036706af2283f7ced774b11e44d56fd48137e97ac751bdf497e442dcfead9411998293a4d9011d5e966fedb249e02f1a539e362c42cd9e70d0ce83f33de494583f6dd04276",
            idA: "Alice",
            idB: "Bob",
            hid: "03",
            klen: 16,
            fixedRA: "005879dd1d51e175946f23b1b41e93ba31c584ae59a426ec1046a4d03b06c8",
            fixedRB: "00018b98c44bef9f8537fb7d071b2c928b3bc65bd3d69e1eee213564905634fe",
            confirm: true,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "历史印刷版标准文本的步骤 A1/B1 示例拼接曾误印 `hid=02`，实际紧随其后的 `H1` 与私钥生成均采用 `hid=03`（`416c69636503` / `426f6203`）。",
      "双方必须校验收到的临时点 $R_A, R_B$ 落在 $\\mathbb{G}_1$ 的 $N$ 阶子群内；未检查子群的点可能诱发配对退化错误。",
    ],
    aka: [
      "SM9 密钥交换", "SM9 密钥协商", "GM/T 0044.3 密钥交换", "GM/T 0044.5 密钥交换",
      "GB/T 38635.3 密钥交换", "SM9 Key Exchange", "SM9 Key Agreement",
      "SM9 两方密钥交换", "国密 SM9 密钥协商", "Identity-Based Key Exchange",
      "SM9 KEP", "sm9KeyExchange",
    ],
  },
};
