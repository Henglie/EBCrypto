/*
 * gmStandardChapters.js — Original offline multi-volume tutorials organized by current
 * Chinese national (GB/T) and commercial cryptography industry (GM/T) standards.
 *
 * Pure data module: ZERO DOM / window / UI / i18n / network imports.
 * Covers 6 major standard suites and 22 bilingual chapters with KaTeX math and troubleshooting guides.
 */

export const GM_CHAPTER_GROUPS = Object.freeze([
  Object.freeze({
    id: "sm2",
    titleZh: "SM2 椭圆曲线分卷",
    titleEn: "SM2 Elliptic Curve Volumes",
    standards: Object.freeze(["GB/T 32918.1-2016", "GB/T 32918.2–5", "GM/T 0009-2023"]),
  }),
  Object.freeze({
    id: "sm9",
    titleZh: "SM9 标识密码分卷",
    titleEn: "SM9 Identity-Based Volumes",
    standards: Object.freeze(["GB/T 38635.1-2020", "GB/T 38635.2-2020", "GM/T 0044-2016"]),
  }),
  Object.freeze({
    id: "symmetric",
    titleZh: "SM3 / SM4 / ZUC 与模式填充",
    titleEn: "SM3 / SM4 / ZUC & Modes/Padding",
    standards: Object.freeze(["GB/T 32905-2016", "GB/T 32907-2016", "GB/T 17964-2021", "GB/T 15852.1-2020", "GM/T 0001.4-2024"]),
  }),
  Object.freeze({
    id: "pki",
    titleZh: "数字证书、CRL 与数字信封",
    titleEn: "Certificates, CRL & Digital Envelopes",
    standards: Object.freeze(["GB/T 20518-2018", "GM/T 0015-2023", "GM/T 0010-2023", "RFC 5652"]),
  }),
  Object.freeze({
    id: "seal",
    titleZh: "电子签章与合规排错",
    titleEn: "Electronic Seals & Troubleshooting",
    standards: Object.freeze(["GM/T 0031-2025", "GB/T 38540-2020", "ISO 32000"]),
  }),
  Object.freeze({
    id: "compliance",
    titleZh: "随机性检测、模块自检与密评量化",
    titleEn: "Randomness, Self-Test & GB/T 43206 Eval",
    standards: Object.freeze(["GM/T 0005-2021", "GM/T 0028-2024", "GB/T 39786-2021", "GB/T 43206-2023"]),
  }),
]);

export const GM_STANDARD_CHAPTERS = Object.freeze([
  // ============================================================
  // 1. SM2 Volumes (5 chapters)
  // ============================================================
  Object.freeze({
    id: "sm2-p1-params",
    groupId: "sm2",
    topicId: "sm2",
    volumeLabelZh: "SM2 卷一",
    volumeLabelEn: "SM2 Vol. 1",
    standardRef: "GB/T 32918.1-2016 §§4–6 / GB/T 32918.5-2017",
    titleZh: "SM2 总则、素域椭圆曲线 sm2p256v1 与域参数校验",
    titleEn: "SM2 General Principles, sm2p256v1 Curve & Domain Validation",
    summaryZh: "明确素数域短 Weierstrass 曲线方程、sm2p256v1 推荐参数、余因子 h=1 与点/私钥合法性边界。",
    summaryEn: "Prime-field short Weierstrass equation, recommended sm2p256v1 parameters, cofactor h=1, and key/point validation.",
    bodyZh:
      "GB/T 32918.1-2016 定义了 SM2 所依托的有限域运算、椭圆曲线群结构与基础数据类型转换规则。工程生产中统一采用 GB/T 32918.5-2017 推荐的 256 位素数域曲线 `sm2p256v1`（OID `1.2.156.10197.1.301`），其阶 $n$ 为大素数且余因子 $h = 1$。\n\n" +
      "- **曲线合法性**：任意外部输入的公钥点 $P = (x_P, y_P)$ 必须先验证非无穷远点 $O$、坐标满足 $0 \\le x_P, y_P < p$ 且精确满足曲线方程，避免无效曲线攻击（Invalid Curve Attack）。\n" +
      "- **点编码约定**：未压缩点以 `0x04` 开头后接 32 字节大端 $x$ 与 32 字节大端 $y$（共 65 字节）；压缩点以 `0x02`（$y$ 为偶）或 `0x03`（$y$ 为奇）开头后接 32 字节 $x$（共 33 字节）。\n" +
      "- **数据类型转换**：标准第 4 章规定所有域元素与整数均按大端字节序（Big-Endian）与定长字节串互转，高位不足补 `0x00`。",
    bodyEn:
      "GB/T 32918.1-2016 establishes the finite-field arithmetic, elliptic-curve group laws, and data-conversion rules underlying SM2. Production deployments standardize on the 256-bit prime curve `sm2p256v1` (OID `1.2.156.10197.1.301`) with prime order $n$ and cofactor $h = 1$.\n\n" +
      "- **Public-key validation**: Every externally received point $P = (x_P, y_P)$ must be verified not to be the point at infinity $O$, have coordinates in $[0, p-1]$, and satisfy the curve equation before scalar multiplication.\n" +
      "- **Point encoding**: Uncompressed points use `0x04 || x || y` (65 bytes); compressed points use `0x02` (even $y$) or `0x03` (odd $y$) followed by 32-byte big-endian $x$ (33 bytes).\n" +
      "- **Endianness**: All field elements and scalars convert strictly in fixed-width big-endian byte order with leading `0x00` padding.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "E(\\mathbb{F}_p):\\; y^2 \\equiv x^3 + a x + b \\pmod p, \\qquad 4a^3 + 27b^2 \\not\\equiv 0 \\pmod p",
        captionZh: "素数域短 Weierstrass 椭圆曲线方程与非奇异判别式",
        captionEn: "Prime-field short Weierstrass curve equation and non-singularity condition",
      }),
      Object.freeze({
        tex: "p = 2^{256} - 2^{224} - 2^{96} + 2^{64} - 1, \\qquad h = \\#E(\\mathbb{F}_p) / n = 1",
        captionZh: "sm2p256v1 广义梅森素数模数与余因子",
        captionEn: "sm2p256v1 generalized Mersenne prime modulus and cofactor",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "切勿将 NIST P-256 (`1.2.840.10045.3.1.7`) 与 `sm2p256v1` (`1.2.156.10197.1.301`) 混淆；二者虽然 $a = p - 3$ 形态相近，但 $p, b, G, n$ 完全不同。",
      "接收外部公钥或密文点 $C_1$ 时遗漏 `onCurve` 校验，可能被诱导落入小阶扭曲曲线泄露私钥。",
    ]),
    pitfallsEn: Object.freeze([
      "Never confuse NIST P-256 (`1.2.840.10045.3.1.7`) with `sm2p256v1` (`1.2.156.10197.1.301`); their prime, $b$, base point $G$, and order $n$ differ completely.",
      "Skipping curve-membership checks on external public keys or ciphertext $C_1$ exposes implementations to invalid-curve attacks.",
    ]),
    tryOpIds: Object.freeze(["sm2KeyGen", "eccPointCompress", "ecCurveIdent"]),
  }),

  Object.freeze({
    id: "sm2-p2-sign",
    groupId: "sm2",
    topicId: "sm2",
    volumeLabelZh: "SM2 卷二",
    volumeLabelEn: "SM2 Vol. 2",
    standardRef: "GB/T 32918.2-2016 §§5–7 / Appendix A.2",
    titleZh: "SM2 数字签名算法（ZA、摘要 e、签名 (r, s) 与私钥域 [1, n-2]）",
    titleEn: "SM2 Digital Signatures (ZA, Digest e, (r, s) & Key Range [1, n-2])",
    summaryZh: "详解用户标识预处理 ZA、签名私钥合法域 [1, n-2]、随机数 k 不可复用原则与验签方程。",
    summaryEn: "Covers user-ID pre-hash ZA, valid private key range [1, n-2], strict nonce uniqueness, and verification checks.",
    bodyZh:
      "与 ECDSA 直接对消息摘要签名不同，GB/T 32918.2-2016 要求先将用户标识 $ID_A$、曲线参数与公钥 $P_A$ 拼装做一次 SM3 得到 256 位预处理值 $Z_A$，再计算 $e = \\mathrm{SM3}(Z_A \\| M)$，从而把签名绑定到特定主体身份与曲线域参数。\n\n" +
      "- **私钥域边界**：由于签名计算需要求 $(1 + d_A)^{-1} \\bmod n$，当 $d_A = n - 1$ 时 $1 + d_A \\equiv 0 \\pmod n$ 不可逆，因此标准严格限定私钥 $d_A \\in [1, n - 2]$（注意区别于 ECDSA 的 $[1, n - 1]$）。\n" +
      "- **默认 ID 约定**：GM/T 0009-2023 规定通用互操作默认 `ID_A = \"1234567812345678\"`（16 字节，比特长度 `ENTL_A = 0x0080`）。\n" +
      "- **随机数 k 致命性**：同一私钥对不同消息复用同一 $k$，或 $k$ 被侧信道泄露，攻击者可一步线性反推出完整私钥 $d_A$。",
    bodyEn:
      "Unlike ECDSA, GB/T 32918.2-2016 binds the signature to user identity and curve parameters by computing a 256-bit pre-hash $Z_A = \\mathrm{SM3}(ENTL_A \\| ID_A \\| a \\| b \\| x_G \\| y_G \\| x_A \\| y_A)$ and then $e = \\mathrm{SM3}(Z_A \\| M)$.\n\n" +
      "- **Private key domain**: Computing $(1 + d_A)^{-1} \\bmod n$ fails if $d_A = n - 1$, so SM2 signing strictly restricts $d_A \\in [1, n - 2]$.\n" +
      "- **Default user ID**: GM/T 0009-2023 specifies `\"1234567812345678\"` (16 bytes, `ENTL_A = 0x0080`) as the interoperable default.\n" +
      "- **Nonce safety**: Reusing $k$ across two messages or leaking a single $k$ directly recovers $d_A$ via elementary modular algebra.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "Z_A = \\mathrm{SM3}(ENTL_A \\| ID_A \\| a \\| b \\| x_G \\| y_G \\| x_A \\| y_A), \\quad e = \\mathrm{SM3}(Z_A \\| M)",
        captionZh: "GB/T 32918.2 预处理值 ZA 与待签摘要 e",
        captionEn: "GB/T 32918.2 user pre-hash ZA and message digest e",
      }),
      Object.freeze({
        tex: "r = (e + x_1) \\bmod n, \\qquad s = (1 + d_A)^{-1}(k - r \\cdot d_A) \\bmod n, \\qquad d_A \\in [1, n-2]",
        captionZh: "SM2 签名核心方程（须检 r≠0、r+k≠n、s≠0）",
        captionEn: "SM2 signing equations (reject r=0, r+k=n, or s=0)",
      }),
      Object.freeze({
        tex: "t = (r' + s') \\bmod n \\neq 0, \\qquad (x_1', y_1') = [s']G + [t]P_A, \\qquad R = (e' + x_1') \\bmod n \\stackrel{?}{=} r'",
        captionZh: "SM2 验签方程（需先校验 r', s' ∈ [1, n-1]）",
        captionEn: "SM2 signature verification equation",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "验签两端 `ID_A` 不一致（如一方用空串，另一方用 `1234567812345678`）是跨库验签失败的第一大原因。",
      "输出签名格式存在裸 64 字节 `r || s` 与 ASN.1 DER `SEQUENCE { INTEGER r, INTEGER s }` 两种形态，接入前须确认接口契约。",
      "测试私钥边界时必须拒绝 $d_A = 0$、$d_A = n - 1$ 与 $d_A \\ge n$。",
    ]),
    pitfallsEn: Object.freeze([
      "Mismatched `ID_A` values (empty string vs. default `1234567812345678`) are the most common cause of cross-library verification failures.",
      "Distinguish raw 64-byte `r || s` signatures from ASN.1 DER `SEQUENCE { INTEGER r, INTEGER s }` encodings.",
      "Boundary enforcement must reject $d_A = 0$, $d_A = n - 1$, and $d_A \\ge n$.",
    ]),
    tryOpIds: Object.freeze(["sm2ZeCalc", "sm2Sign", "sm2Verify", "sm2CoopSign", "sm2NonceRecover"]),
  }),

  Object.freeze({
    id: "sm2-p3-kex",
    groupId: "sm2",
    topicId: "sm2",
    volumeLabelZh: "SM2 卷三",
    volumeLabelEn: "SM2 Vol. 3",
    standardRef: "GB/T 32918.3-2016 §§5–6 / Appendix A.2",
    titleZh: "SM2 两方密钥交换协议（x̄ 截断、余因子与双向确认 S1/S2）",
    titleEn: "SM2 Two-Party Key Exchange (x̄ Truncation, Cofactor & S1/S2 Confirmation)",
    summaryZh: "剖析 MQV 风格 SM2 密钥协商流程、半长掩码 x̄ 运算、共享点 U/V 推导及可选显式密钥确认。",
    summaryEn: "Explains MQV-style SM2 key agreement, half-width x̄ masking, shared point U/V derivation, and key confirmation.",
    bodyZh:
      "GB/T 32918.3-2016 定义了一种类似 HMQV 的认证密钥交换协议：发起方 A 与响应方 B 各自持有长期静态密钥对 $(d_A, P_A)$、$(d_B, P_B)$ 及临时密钥对 $(r_A, R_A)$、$(r_B, R_B)$，将双方临时公钥横坐标映射到半阶掩码 $\\bar{x}$ 后线性组合导出共享椭圆曲线点 $U = V$。\n\n" +
      "- **身份绑定**：最终会话密钥经 `KDF(x_U || y_U || Z_A || Z_B, klen)` 派生，明确区分发起方 $Z_A$ 在前、响应方 $Z_B$ 在后。\n" +
      "- **临时点校验**：收到对端临时公钥 $R_B$（或 $R_A$）必须校验其在曲线上且最终共享点不为无穷远点 $O$。\n" +
      "- **显式密钥确认**：协议支持双方交换基于标签 `0x02` 与 `0x03` 的确认杂凑值 $S_B / S_1$ 和 $S_A / S_2$，用于及时发现中间人篡改或身份错配。",
    bodyEn:
      "GB/T 32918.3-2016 defines an authenticated key-exchange protocol combining static keys $(d_A, P_A)$, $(d_B, P_B)$ and ephemeral keys $(r_A, R_A)$, $(r_B, R_B)$ via half-bit masked coordinates $\\bar{x}$ to derive a common elliptic-curve point $U = V$.\n\n" +
      "- **Role ordering**: Session keys derive from `KDF(x_U || y_U || Z_A || Z_B, klen)` with initiator $Z_A$ strictly preceding responder $Z_B$.\n" +
      "- **Point validation**: Received ephemeral points must be validated on-curve, and the resulting shared point must not be the point at infinity $O$.\n" +
      "- **Key confirmation**: Optional hashes $S_B/S_1$ (tag `0x02`) and $S_A/S_2$ (tag `0x03`) provide mutual explicit key confirmation.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "w = \\lceil \\lceil \\log_2(n) \\rceil / 2 \\rceil - 1 = 127, \\qquad \\bar{x} = 2^w + (x \\;\\&\\; (2^w - 1))",
        captionZh: "半阶掩码变换 x̄（sm2p256v1 下 w = 127）",
        captionEn: "Half-order masking function x̄ (w = 127 for sm2p256v1)",
      }),
      Object.freeze({
        tex: "t_A = (d_A + \\bar{x}_1 r_A) \\bmod n, \\qquad U = [h \\cdot t_A](P_B + [\\bar{x}_2] R_B)",
        captionZh: "发起方共享点 U 计算公式（响应方对称求得 V = U）",
        captionEn: "Initiator shared point U (responder computes matching V = U)",
      }),
      Object.freeze({
        tex: "K = \\mathrm{KDF}(x_U \\| y_U \\| Z_A \\| Z_B, \\; klen)",
        captionZh: "共享会话密钥派生（注意发起方 ZA 必须在 ZB 之前）",
        captionEn: "Session key derivation (ZA must precede ZB)",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "把发起方与响应方的 `Z_A`、`Z_B` 顺序写反会导致 KDF 派生密钥完全不一致，即使共享点 $U = V$ 相同。",
      "部分老旧资料遗漏乘余因子 $h$ 或将 $w$ 误算为 128；对 `sm2p256v1` 而言 $\\lceil \\log_2(n) \\rceil = 256$，故 $w = 127$。",
    ]),
    pitfallsEn: Object.freeze([
      "Swapping initiator $Z_A$ and responder $Z_B$ yields divergent session keys even when shared points $U = V$ agree.",
      "For `sm2p256v1`, $\\lceil \\log_2(n) \\rceil = 256$, so $w = 127$ (not 128).",
    ]),
    tryOpIds: Object.freeze(["sm2KeyExchange", "sm2ZeCalc"]),
  }),

  Object.freeze({
    id: "sm2-p4-enc",
    groupId: "sm2",
    topicId: "sm2",
    volumeLabelZh: "SM2 卷四",
    volumeLabelEn: "SM2 Vol. 4",
    standardRef: "GB/T 32918.4-2016 §§6–7 / GM/T 0009-2023",
    titleZh: "SM2 公钥加密（C1||C3||C2 与 C1||C2||C3 序、KDF 及解密完整性校验）",
    titleEn: "SM2 Public-Key Encryption (C1C3C2 vs C1C2C3, KDF & Integrity Check)",
    summaryZh: "对比国标新旧密文拼装序、SM3-KDF 计数器机制、全零掩码重选 k 及解密常时间比对 C3。",
    summaryEn: "Compares C1C3C2 vs C1C2C3 ciphertext layouts, SM3-KDF counter derivation, zero-mask checks, and C3 authentication.",
    bodyZh:
      "GB/T 32918.4-2016 的 SM2 加密本质上是基于椭圆曲线 Diffie-Hellman 与 SM3 密钥派生函数的混合加密方案（ECIES 结构）。发送方选随机 $k \\in [1, n-1]$ 生成临时公钥 $C_1 = [k]G$，计算共享点 $(x_2, y_2) = [k]P_B$，经 `KDF(x_2 || y_2, klen)` 生成与明文等长的掩码流 $t$ 并异或得 $C_2$，同时以 $C_3 = \\mathrm{SM3}(x_2 \\| M \\| y_2)$ 提供完整性校验。\n\n" +
      "- **两种字节拼装序**：现行国标 GB/T 32918.4-2016 规定 `C1 || C3 || C2`；早期 GM/T 0003.4-2012 曾采用 `C1 || C2 || C3`。而 ASN.1 DER 编码（GM/T 0009-2023）固定为 `SEQUENCE { XCoordinate INTEGER, YCoordinate INTEGER, HASH OCTET STRING(32), CipherText OCTET STRING }`，天然与 `C1C3C2` 顺序一致。\n" +
      "- **全零掩码拦截**：若派生出的 $t$ 全为 0 比特，加密端必须重新生成随机数 $k$，解密端必须报错拒绝。\n" +
      "- **C3 认证**：解密计算 $u = \\mathrm{SM3}(x_2 \\| M' \\| y_2)$ 后必须与 $C_3$ 逐字节恒定时间比对，不相等则禁止输出明文 $M'$。",
    bodyEn:
      "GB/T 32918.4-2016 implements an ECIES-style public-key encryption scheme using ephemeral $C_1 = [k]G$, shared point $(x_2, y_2) = [k]P_B$, SM3-based KDF stream masking $C_2 = M \\oplus t$, and integrity tag $C_3 = \\mathrm{SM3}(x_2 \\| M \\| y_2)$.\n\n" +
      "- **Ciphertext ordering**: Current GB/T 32918.4-2016 specifies `C1 || C3 || C2`, while legacy 2012 deployments sometimes used `C1 || C2 || C3`. GM/T 0009-2023 ASN.1 DER encodes `SEQUENCE { x, y, hash(32), cipher }`.\n" +
      "- **Zero-mask rejection**: If KDF output $t$ is all zeros, encryption retries with a fresh $k$ and decryption aborts.\n" +
      "- **Tag verification**: Decryption must recompute $u = \\mathrm{SM3}(x_2 \\| M' \\| y_2)$ and reject the ciphertext before releasing $M'$ on mismatch.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "C_1 = [k]G, \\quad (x_2, y_2) = [k]P_B, \\quad t = \\mathrm{KDF}(x_2 \\| y_2, klen) \\neq 0",
        captionZh: "临时点 C1、共享坐标与 SM3-KDF 掩码流",
        captionEn: "Ephemeral point C1, shared coordinates, and SM3-KDF mask",
      }),
      Object.freeze({
        tex: "C_2 = M \\oplus t, \\qquad C_3 = \\mathrm{SM3}(x_2 \\| M \\| y_2), \\qquad C = C_1 \\| C_3 \\| C_2",
        captionZh: "GB/T 32918.4-2016 标准密文拼装与完整性校验标签 C3",
        captionEn: "GB/T 32918.4-2016 ciphertext assembly and integrity tag C3",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "跨系统解密失败最常见两类原因：① `C1C3C2` 与 `C1C2C3` 顺序错配；② `C1` 是否包含未压缩前缀 `0x04`（65 字节 vs 64 字节裸坐标）。",
      "严禁在未通过 $C_3$ 校验前向调用方返回明文，否则易被构造自适应密文预言机。",
    ]),
    pitfallsEn: Object.freeze([
      "Most SM2 decryption interop errors stem from `C1C3C2` vs. `C1C2C3` ordering or whether `C1` carries the `0x04` uncompressed prefix.",
      "Never release plaintext bytes before verifying $C_3$ in constant time.",
    ]),
    tryOpIds: Object.freeze(["sm2Cipher", "sm2KnownPlaintext"]),
  }),

  Object.freeze({
    id: "sm2-p5-interop",
    groupId: "sm2",
    topicId: "sm2",
    volumeLabelZh: "SM2 卷五",
    volumeLabelEn: "SM2 Vol. 5",
    standardRef: "GB/T 32918.5-2017 / GM/T 0009-2023",
    titleZh: "SM2 密码使用规范、ASN.1 编码与工程互操作排错清单",
    titleEn: "SM2 Usage Spec, ASN.1 Encodings & Interoperability Checklist",
    summaryZh: "汇总 GM/T 0009-2023 密钥/签名/密文 DER 结构、OID 约定及 OpenSSL / 硬件密码机互操作要点。",
    summaryEn: "Summarizes GM/T 0009-2023 ASN.1 encodings for keys, signatures, and ciphertexts plus cross-vendor troubleshooting.",
    bodyZh:
      "GB/T 32918.5-2017 给出标准曲线推荐参数，而 GM/T 0009-2023《SM2 密码算法使用规范》规定了跨厂商系统互操作所需的数据结构编码、密钥格式、默认用户标识与数字信封封装方式。\n\n" +
      "- **公钥 SPKI OID**：现代 X.509 与 OpenSSL 3.x 采用 `AlgorithmIdentifier { id-ecPublicKey (1.2.840.10045.2.1), sm2p256v1 (1.2.156.10197.1.301) }`，公钥位串直接放 `04 || x || y`。\n" +
      "- **ASN.1 签名与密文**：DER 签名 `SM2Signature ::= SEQUENCE { r INTEGER, s INTEGER }` 中若 `r` 或 `s` 最高位为 `1`，DER 必须前置 `0x00`（33 字节），而密码卡接口常使用定长 64 字节裸 `r || s`。\n" +
      "- **排错顺序**：遇到跨端验签/解密不通，按「OID 与曲线 → DER vs Raw 格式 → C1 是否带 `04` → `C1C3C2` vs `C1C2C3` → `ID_A` 与 `Z_A` → 字节序」六步逐一核对。",
    bodyEn:
      "GB/T 32918.5-2017 publishes recommended domain parameters, while GM/T 0009-2023 defines interoperable ASN.1 formats, default user identifiers, and key/envelope structures across software and HSM vendors.\n\n" +
      "- **SPKI OIDs**: Modern X.509 and OpenSSL 3.x encode SM2 public keys with `AlgorithmIdentifier { id-ecPublicKey (1.2.840.10045.2.1), sm2p256v1 (1.2.156.10197.1.301) }`.\n" +
      "- **DER vs. Raw**: ASN.1 `SM2Signature` prepends `0x00` to positive `INTEGER` values whose MSB is 1 (33 bytes), whereas HSM APIs typically expect fixed 64-byte `r || s`.\n" +
      "- **Six-step triage**: Verify OID/curve, DER vs. raw layout, `0x04` prefix on `C1`, `C1C3C2` vs. `C1C2C3`, `ID_A` / `Z_A`, and big-endian alignment.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{SM2Cipher} ::= \\mathrm{SEQUENCE}\\{\\; X:\\mathrm{INT},\\; Y:\\mathrm{INT},\\; \\mathrm{Hash}:\\mathrm{OCTET}(32),\\; \\mathrm{Cipher}:\\mathrm{OCTET} \\;\\}",
        captionZh: "GM/T 0009-2023 SM2 密文 ASN.1 DER 结构",
        captionEn: "GM/T 0009-2023 SM2 ciphertext ASN.1 DER schema",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "ASN.1 解码 SM2 密文 `XCoordinate` / `YCoordinate` 后，若坐标不足 32 字节（高位为 `0x00`），转成原始点必须左侧补零到 32 字节。",
      "使用本工具箱「ASN.1 / DER 结构解析」可直接展开检查 SM2 证书、签名与密文的每一层 TLV 与 OID。",
    ]),
    pitfallsEn: Object.freeze([
      "When extracting `XCoordinate` / `YCoordinate` from DER `SM2Cipher`, always left-pad coordinates to 32 bytes if leading zero octets were stripped.",
      "Use the built-in ASN.1 / DER Parser (`asn1Parse`) to inspect every TLV layer and OID of SM2 certificates, signatures, and ciphertexts.",
    ]),
    tryOpIds: Object.freeze(["asn1Parse", "keyFormatConvert", "sm2ZeCalc"]),
  }),

  // ============================================================
  // 2. SM9 Volumes (5 chapters)
  // ============================================================
  Object.freeze({
    id: "sm9-p1-pairing",
    groupId: "sm9",
    topicId: "sm9",
    volumeLabelZh: "SM9 卷一",
    volumeLabelEn: "SM9 Vol. 1",
    standardRef: "GB/T 38635.1-2020 §§4–6 / Appendix B",
    titleZh: "SM9 总则、BN256 曲线与 R-ate 双线性对扩域塔",
    titleEn: "SM9 General Principles, BN256 Curve & R-ate Bilinear Pairing Tower",
    summaryZh: "讲解无证书标识密码（IBC）信任模型、256 位 BN 曲线、G1/G2/GT 三群与 R-ate 对双线性性质。",
    summaryEn: "Explains identity-based cryptography (IBC), the 256-bit BN curve, groups G1/G2/GT, and R-ate pairing bilinearity.",
    bodyZh:
      "GB/T 38635.1-2020（对应原 GM/T 0044.1-2016）定义了 SM9 标识密码算法的数学底座。与依赖数字证书的 PKI 不同，SM9 直接把用户邮箱、设备编号等字符串标识作为公钥，由密钥生成中心（KGC）持有主私钥并为用户签发对应私钥，适用于大规模物联网与免证书管理场景。\n\n" +
      "- **BN256 曲线与扩域塔**：嵌入次数 $k = 12$，曲线参数 $t = \\text{0x600000000058F98A}$；基域 $\\mathbb{F}_p$ 上定义群 $G_1 = E(\\mathbb{F}_p)[N]$，扭曲曲线 $E'(\\mathbb{F}_{p^2})$ 上定义群 $G_2$，目标群 $G_T \\subset \\mathbb{F}_{p^{12}}^*$ 经二次/三次扩域塔 $\\mathbb{F}_p \\to \\mathbb{F}_{p^2} \\to \\mathbb{F}_{p^4} \\to \\mathbb{F}_{p^{12}}$ 构造。\n" +
      "- **群阶与子群校验**：接收来自外部的 $G_1$ 或 $G_2$ 点时，必须验证曲线方程及阶检查（尤其 $G_2$ 扭曲曲线含大余因子，不能只验在曲线上）。",
    bodyEn:
      "GB/T 38635.1-2020 defines the mathematical foundation of SM9 Identity-Based Cryptography (IBC), where a user's string identity acts directly as their public key and a Key Generation Center (KGC) derives user private keys from a master secret.\n\n" +
      "- **BN256 & Extension Tower**: With embedding degree $k = 12$ and parameter $t = \\text{0x600000000058F98A}$, SM9 pairs $G_1 = E(\\mathbb{F}_p)[N]$ and twisted group $G_2 \\subset E'(\\mathbb{F}_{p^2})$ into $G_T \\subset \\mathbb{F}_{p^{12}}^*$ via the tower $\\mathbb{F}_p \\to \\mathbb{F}_{p^2} \\to \\mathbb{F}_{p^4} \\to \\mathbb{F}_{p^{12}}$.\n" +
      "- **Subgroup validation**: External $G_1$ and especially $G_2$ points must be verified for both curve membership and prime-order-$N$ subgroup membership.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "e: G_1 \\times G_2 \\to G_T, \\qquad e([a]P_1,\\; [b]P_2) = e(P_1, P_2)^{ab}",
        captionZh: "R-ate 双线性对的核心双线性性质",
        captionEn: "Bilinearity property of the R-ate pairing",
      }),
      Object.freeze({
        tex: "E(\\mathbb{F}_p): y^2 = x^3 + 5, \\qquad E'(\\mathbb{F}_{p^2}): y^2 = x^3 + 5u",
        captionZh: "SM9 BN256 主曲线与二次扩域上的六次扭曲曲线",
        captionEn: "SM9 BN256 base curve and sextic twist over Fp2",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "SM9 签名体系主公钥在 $G_2$（128 字节坐标）、用户私钥在 $G_1$（64 字节）；加密/KEM/KEX 体系恰好相反——主公钥在 $G_1$、用户私钥在 $G_2$，切勿混用。",
      "扩域元素 $\\mathbb{F}_{p^2}$ 字节序按标准高位虚部在前、低位实部在后（`x1 || x0`），跨库对接时极易写反。",
    ]),
    pitfallsEn: Object.freeze([
      "Signing places the master public key in $G_2$ and user private keys in $G_1$; encryption/KEM/KEX swaps them ($G_1$ master pub, $G_2$ user priv).",
      "SM9 serializes $\\mathbb{F}_{p^2}$ elements with the imaginary coefficient before the real coefficient (`x1 || x0`).",
    ]),
    tryOpIds: Object.freeze(["sm9KeyGen", "sm9Sign"]),
  }),

  Object.freeze({
    id: "sm9-p2-sign",
    groupId: "sm9",
    topicId: "sm9",
    volumeLabelZh: "SM9 卷二",
    volumeLabelEn: "SM9 Vol. 2",
    standardRef: "GB/T 38635.2-2020 §6 / Appendix A",
    titleZh: "SM9 第 6 章：数字签名算法与附录 A 向量核对要点",
    titleEn: "SM9 Ch. 6: Digital Signature Algorithm & Appendix A Vector Checks",
    summaryZh: "完整拆解签名主密钥/用户私钥派生、密码函数 H1/H2 域分隔前缀、签名 (h, S) 生成与双线性对验签。",
    summaryEn: "Details signing key derivation, domain-separated H1/H2 hashes, (h, S) signing, and pairing verification.",
    bodyZh:
      "GB/T 38635.2-2020 第 6 章规定了 SM9 数字签名体制：KGC 选取签名主私钥 $ks \\in [1, N-1]$ 并公开 $P_{pub\\text{-}s} = [ks]P_2 \\in G_2$。对于用户标识 $ID_A$ 与签名私钥生成函数标识 `hid = 0x01`，KGC 计算 $t_1 = (H_1(ID_A \\| hid, N) + ks) \\bmod N$，签发用户签名私钥 $ds_A = [t_2]P_1 \\in G_1$（其中 $t_2 = ks \\cdot t_1^{-1} \\bmod N$）。\n\n" +
      "- **密码函数域分隔**：$H_1$ 使用前缀字节 `0x01`，$H_2$ 使用前缀字节 `0x02`，内部基于 SM3 计数器循环拼接并模 $(N-1)$ 后加 1，确保输出严格落入 $[1, N-1]$。\n" +
      "- **验签加速**：基对 $g = e(P_1, P_{pub\\text{-}s})$ 仅依赖系统主公钥，可预先缓存；验签仅需一次在线对运算 $u = e(S', P)$ 与 $G_T$ 模幂 $t = g^{h'}$。",
    bodyEn:
      "Section 6 of GB/T 38635.2-2020 specifies SM9 digital signatures: the KGC picks master key $ks \\in [1, N-1]$, publishes $P_{pub\\text{-}s} = [ks]P_2 \\in G_2$, and derives user private key $ds_A = [ks \\cdot (H_1(ID_A \\| hid, N) + ks)^{-1} \\bmod N]P_1 \\in G_1$ with `hid = 0x01`.\n\n" +
      "- **Domain separation**: $H_1$ prepends `0x01` and $H_2$ prepends `0x02` to SM3 counter hashing, mapping outputs into $[1, N-1]$.\n" +
      "- **Verification optimization**: $g = e(P_1, P_{pub\\text{-}s})$ can be precomputed once per KGC, leaving a single pairing $u = e(S', P)$ per verification.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "g = e(P_1, P_{pub\\text{-}s}), \\quad w = g^r, \\quad h = H_2(M \\| w, N), \\quad S = [(r - h) \\bmod N] ds_A",
        captionZh: "SM9 数字签名生成核心公式（r ∈ [1, N-1]，要求 l=(r-h) mod N ≠ 0）",
        captionEn: "SM9 signature generation formulas",
      }),
      Object.freeze({
        tex: "P = [H_1(ID_A \\| hid, N)]P_2 + P_{pub\\text{-}s}, \\qquad w' = e(S', P) \\cdot g^{h'}, \\qquad H_2(M' \\| w', N) \\stackrel{?}{=} h'",
        captionZh: "SM9 双线性对验签恒等式",
        captionEn: "SM9 pairing verification identity",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "随机数 $r$ 必须位于 $[1, N-1]$ 且不可复用；若 $l = (r - h) \\bmod N = 0$，必须重选 $r$。",
      "附录 A 标准向量中 `ID_A = \"Alice\"`、`hid = 0x01`、`M = \"Chinese IBS standard\"`，核对时注意 $w \\in \\mathbb{F}_{p^{12}}$ 字节序列化顺序（共 384 字节）。",
    ]),
    pitfallsEn: Object.freeze([
      "Nonce $r$ must lie in $[1, N-1]$ and never repeat; retry if $l = (r - h) \\bmod N = 0$.",
      "When checking Appendix A vectors (`Alice`, `hid=0x01`, `Chinese IBS standard`), ensure canonical 384-byte $\\mathbb{F}_{p^{12}}$ serialization of $w$.",
    ]),
    tryOpIds: Object.freeze(["sm9KeyGen", "sm9Sign", "sm9Verify"]),
  }),

  Object.freeze({
    id: "sm9-p3-kex",
    groupId: "sm9",
    topicId: "sm9",
    volumeLabelZh: "SM9 卷三",
    volumeLabelEn: "SM9 Vol. 3",
    standardRef: "GB/T 38635.2-2020 §7 / GM/T 0044.3-2016",
    titleZh: "SM9 第 7 章：两方标识密钥交换协议（RA/RB 与三对值 g1, g2, g3）",
    titleEn: "SM9 Ch. 7: Two-Party Identity-Based Key Exchange (g1, g2, g3)",
    summaryZh: "详解 SM9 密钥交换中双方临时点 RA/RB 构造、三项双线性对值 g1/g2/g3 对称推导与双向密钥确认。",
    summaryEn: "Details SM9 ephemeral points RA/RB, symmetric derivation of g1/g2/g3 pairing values, and mutual confirmation.",
    bodyZh:
      "GB/T 38635.2-2020 第 7 章（对应 GM/T 0044.3）给出了基于加密主公钥 $P_{pub\\text{-}e} = [ke]P_1 \\in G_1$ 的两方认证密钥交换协议（默认 `hid = 0x02` 或按具体参数集 `0x03` 约定）。\n\n" +
      "- **临时公钥生成**：发起方 A 计算对端公钥点 $Q_B = [H_1(ID_B \\| hid, N)]P_1 + P_{pub\\text{-}e}$ 并发送 $R_A = [r_A]Q_B \\in G_1$；响应方 B 对称计算 $Q_A$ 并发送 $R_B = [r_B]Q_A \\in G_1$。\n" +
      "- **三对值对齐**：双方独立算出 $g_1, g_2, g_3 \\in G_T$，使得无论哪一方视角均满足相同的三元组 $(g_1, g_2, g_3)$，随后送入 `KDF(ID_A || ID_B || R_A || R_B || g_1 || g_2 || g_3, klen)`。\n" +
      "- **确认哈希**：可选校验 $S_B$（标签 `0x82`）与 $S_A$（标签 `0x83`）确保双方派生出完全一致的会话密钥且无未知密钥共享漏洞。",
    bodyEn:
      "Section 7 of GB/T 38635.2-2020 (GM/T 0044.3) defines two-party authenticated key exchange under encryption master public key $P_{pub\\text{-}e} = [ke]P_1 \\in G_1$.\n\n" +
      "- **Ephemeral points**: Initiator A forms $Q_B = [H_1(ID_B \\| hid, N)]P_1 + P_{pub\\text{-}e}$ and sends $R_A = [r_A]Q_B$; responder B symmetrically sends $R_B = [r_B]Q_A$.\n" +
      "- **Symmetric pairing triple**: Both sides derive identical $(g_1, g_2, g_3) \\in G_T^3$ and invoke `KDF(ID_A || ID_B || R_A || R_B || g_1 || g_2 || g_3, klen)`.\n" +
      "- **Confirmation tags**: Optional hashes $S_B$ (`0x82`) and $S_A$ (`0x83`) confirm mutual key agreement.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "g_1 = e(P_{pub\\text{-}e}, P_2)^{r_A} = e(R_A, de_B), \\quad g_2 = e(R_B, de_A) = e(P_{pub\\text{-}e}, P_2)^{r_B}, \\quad g_3 = g_2^{r_A} = g_1^{r_B}",
        captionZh: "SM9 密钥交换中发起方与响应方的三对值同构关系",
        captionEn: "Symmetric pairing identities for (g1, g2, g3) in SM9 key exchange",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "收到对端临时点 $R_A$ 或 $R_B$ 后必须校验其属于 $G_1$（在曲线上且非无穷远点），否则立即中止交换。",
      "确认杂凑 $S_B/S_1$ 的标签字节为 `0x82`、$S_A/S_2$ 为 `0x83`，且先对 $g_2 \\| g_3 \\| ID_A \\| ID_B \\| R_A \\| R_B$ 做一次内层 SM3 摘要再与 $g_1$ 拼装。",
    ]),
    pitfallsEn: Object.freeze([
      "Validate received $R_A$ / $R_B \\in G_1$ (on-curve and non-infinity) before computing pairings.",
      "Confirmation tags use `0x82` ($S_B/S_1$) and `0x83` ($S_A/S_2$) over `g1 || SM3(g2 || g3 || ID_A || ID_B || R_A || R_B)`.",
    ]),
    tryOpIds: Object.freeze(["sm9KeyExchange", "sm9KeyGen"]),
  }),

  Object.freeze({
    id: "sm9-p4-kem",
    groupId: "sm9",
    topicId: "sm9",
    volumeLabelZh: "SM9 卷四",
    volumeLabelEn: "SM9 Vol. 4",
    standardRef: "GB/T 38635.2-2020 §8 / GM/T 0044.4-2016 §6",
    titleZh: "SM9 第 8 章：密钥封装机制 KEM（QB、封装密文 C∈G1 与解封装）",
    titleEn: "SM9 Ch. 8: Key Encapsulation Mechanism (KEM)",
    summaryZh: "阐述 SM9 KEM 封装/解封装两步流程、共享密钥派生输入拼装顺序及解封点合法性校验。",
    summaryEn: "Explains SM9 KEM encapsulation and decapsulation, KDF input ordering, and ciphertext point validation.",
    bodyZh:
      "GB/T 38635.2-2020 第 8 章（GM/T 0044.4 §6）将标识公钥封装为标准的密钥封装机制（KEM），既可单独用于分发对称会话密钥，也是第 9 章 SM9 公钥加密的核心构件。\n\n" +
      "- **封装（Encapsulate）**：发送方依据接收方标识 $ID_B$ 与 `hid = 0x03` 算出 $Q_B = [H_1(ID_B \\| hid, N)]P_1 + P_{pub\\text{-}e}$，取随机 $r \\in [1, N-1]$ 得密文点 $C = [r]Q_B \\in G_1$，再算 $w = e(P_{pub\\text{-}e}, P_2)^r$，最终输出 $K = \\mathrm{KDF}(C \\| w \\| ID_B, klen)$。\n" +
      "- **解封装（Decapsulate）**：接收方校验 $C \\in G_1$ 后，用自身加密私钥 $de_B \\in G_2$ 计算 $w' = e(C, de_B)$，由双线性性质直接还原 $w' = w$ 并派生出同一密钥 $K'$。",
    bodyEn:
      "Section 8 of GB/T 38635.2-2020 (GM/T 0044.4 §6) defines an identity-based Key Encapsulation Mechanism (KEM), used both standalone for symmetric key transport and as the core of SM9 encryption.\n\n" +
      "- **Encapsulation**: Derive $Q_B = [H_1(ID_B \\| hid, N)]P_1 + P_{pub\\text{-}e}$ (`hid = 0x03`), choose $r \\in [1, N-1]$, compute $C = [r]Q_B \\in G_1$ and $w = e(P_{pub\\text{-}e}, P_2)^r$, then derive $K = \\mathrm{KDF}(C \\| w \\| ID_B, klen)$.\n" +
      "- **Decapsulation**: Verify $C \\in G_1$, compute $w' = e(C, de_B) = w$, and re-derive $K'$ via KDF (rejecting all-zero $K'$).",
    formulas: Object.freeze([
      Object.freeze({
        tex: "C = [r]Q_B \\in G_1, \\qquad w = e(P_{pub\\text{-}e}, P_2)^r = e(C, de_B), \\qquad K = \\mathrm{KDF}(C \\| w \\| ID_B, klen)",
        captionZh: "SM9 KEM 封装与解封装双线性对消元关系",
        captionEn: "SM9 KEM encapsulation and decapsulation pairing relation",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "送入 `KDF` 的密文点 $C$ 必须是 64 字节裸坐标 `x_C || y_C`（不含未压缩前缀 `0x04`），否则与国标附录 D 测试向量不符。",
      "若 KDF 派生出全零密钥 $K = 0$，封装端须重新生成 $r$，解封端须直接报错。",
    ]),
    pitfallsEn: Object.freeze([
      "Serialize $C$ into KDF as the raw 64-byte `x_C || y_C` coordinates (without the `0x04` uncompressed marker) to match Appendix D vectors.",
      "Reject any all-zero KDF output $K = 0$ on both encapsulation and decapsulation.",
    ]),
    tryOpIds: Object.freeze(["sm9KeyEncaps", "sm9KeyGen"]),
  }),

  Object.freeze({
    id: "sm9-p5-enc",
    groupId: "sm9",
    topicId: "sm9",
    volumeLabelZh: "SM9 卷五",
    volumeLabelEn: "SM9 Vol. 5",
    standardRef: "GB/T 38635.2-2020 §9 / GM/T 0044.4 Appendix D",
    titleZh: "SM9 第 9 章：公钥加密双模式（流密码/SM4 分组）与 MAC 校验",
    titleEn: "SM9 Ch. 9: Public-Key Encryption (Stream & Block Modes) & MAC",
    summaryZh: "对比 KDF 流异或模式与 SM4 分组加密模式、C3=MAC(K2, C2) 认证流程及附录 D 向量对拍要点。",
    summaryEn: "Compares KDF-XOR stream mode vs. SM4 block mode, MAC(K2, C2) authentication, and Appendix D verification.",
    bodyZh:
      "GB/T 38635.2-2020 第 9 章在 KEM 之上提供两种加密封装模式，最终密文均为 `C1 || C3 || C2`：\n\n" +
      "- **基于 KDF 的流密码模式**：调用 KEM 派生总长度为 `mlen + k2_len` 字节的密钥流 $K = K_1 \\| K_2$，计算 $C_2 = M \\oplus K_1$，再以 $K_2$ 计算 $C_3 = \\mathrm{MAC}(K_2, C_2) = \\mathrm{SM3}(C_2 \\| K_2)$。\n" +
      "- **结合分组密码（SM4）模式**：派生 `K1`（16 字节 SM4 密钥）与 `K2`（32 字节 MAC 密钥），对填充后的明文执行 SM4 加密得 $C_2$，再计算 $C_3 = \\mathrm{MAC}(K_2, C_2)$。\n" +
      "- **先验 MAC 后解密**：解密端在解封出 $(K_1', K_2')$ 后必须**先验证 $C_3' \\stackrel{?}{=} C_3$**，校验通过后再还原明文 $M'$，防止选择密文攻击。",
    bodyEn:
      "Section 9 of GB/T 38635.2-2020 builds authenticated encryption `C1 || C3 || C2` atop SM9 KEM in two modes:\n\n" +
      "- **KDF stream mode**: Derive $K = K_1 \\| K_2$ of length `mlen + k2_len`, compute $C_2 = M \\oplus K_1$, and authenticate $C_3 = \\mathrm{SM3}(C_2 \\| K_2)$.\n" +
      "- **Block-cipher (SM4) mode**: Derive 16-byte SM4 key $K_1$ and 32-byte MAC key $K_2$, encrypt padded plaintext to $C_2$, and compute $C_3 = \\mathrm{SM3}(C_2 \\| K_2)$.\n" +
      "- **Encrypt-then-MAC**: Decryption MUST verify $C_3$ before unmasking or unpadding $C_2$.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "K_1 \\| K_2 = \\mathrm{KDF}(C_1 \\| w \\| ID_B, \\; k_1 + k_2), \\qquad C_3 = \\mathrm{SM3}(C_2 \\| K_2)",
        captionZh: "SM9 加密密钥切分与 Encrypt-then-MAC 标签计算",
        captionEn: "SM9 encryption key split and Encrypt-then-MAC tag",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "注意区分 SM2 与 SM9 的 `C3` 定义：SM2 为 $\\mathrm{SM3}(x_2 \\| M \\| y_2)$（对明文做摘要），而 SM9 为 $\\mathrm{SM3}(C_2 \\| K_2)$（对密文做 MAC）。",
      "核对附录 D 向量（`Bob`、`hid=0x03`、`\"Chinese IBE standard\"`）时需保持 `K2` 为 32 字节。",
    ]),
    pitfallsEn: Object.freeze([
      "Contrast SM2 and SM9 tags: SM2 hashes plaintext $\\mathrm{SM3}(x_2 \\| M \\| y_2)$, while SM9 authenticates ciphertext $\\mathrm{SM3}(C_2 \\| K_2)$.",
      "Appendix D test vector (`Bob`, `hid=0x03`, `Chinese IBE standard`) uses a 32-byte MAC key $K_2$.",
    ]),
    tryOpIds: Object.freeze(["sm9Cipher", "sm9KeyEncaps"]),
  }),

  // ============================================================
  // 3. SM3 / SM4 / ZUC & Modes/Padding (4 chapters)
  // ============================================================
  Object.freeze({
    id: "sym-sm3-hash",
    groupId: "symmetric",
    topicId: "sm3",
    volumeLabelZh: "杂凑分卷",
    volumeLabelEn: "Hash Vol.",
    standardRef: "GB/T 32905-2016 §§4–5 / Appendix A",
    titleZh: "SM3 密码杂凑算法结构、64 轮压缩与长度扩展安全边界",
    titleEn: "SM3 Hash Structure, 64-Round Compression & Length-Extension Boundary",
    summaryZh: "详解 SM3 512 位分组填充、消息扩展 W/W'、双阶段布尔函数与 Merkle-Damgard 长度扩展防护。",
    summaryEn: "Covers SM3 512-bit padding, W/W' message expansion, two-phase compression, and length-extension defenses.",
    bodyZh:
      "GB/T 32905-2016 定义了输出 256 位摘要的 SM3 密码杂凑算法，采用经典的 Merkle-Damgard 迭代压缩结构，分组长度 512 比特，最大支持消息长度 $2^{64} - 1$ 比特。\n\n" +
      "- **消息填充与扩展**：末尾补比特 `1` 与若干 `0` 至长度模 512 余 448，再附加 64 位大端原始比特长度；每组 16 个 32 位字经置换 $P_1(X) = X \\oplus (X \\lll 15) \\oplus (X \\lll 23)$ 扩展为 68 个字 $W_0..W_{67}$ 及 64 个导出字 $W'_j = W_j \\oplus W_{j+4}$。\n" +
      "- **两段非线性轮函数**：第 0–15 轮使用异或型布尔函数与常量 `0x79cc4519`，第 16–63 轮切换为多数/选择函数与常量 `0x7a879d8a`，并经 $P_0(X) = X \\oplus (X \\lll 9) \\oplus (X \\lll 17)$ 快速扩散。\n" +
      "- **长度扩展攻击边界**：因最终摘要即内部状态 $V^{(n)}$，切忌直接用 $\\mathrm{SM3}(\\text{key} \\| \\text{msg})$ 充当 MAC，必须采用 `HMAC-SM3`（两层嵌套密钥异或）或截断派生。",
    bodyEn:
      "GB/T 32905-2016 specifies the 256-bit SM3 hash using a 512-bit Merkle-Damgard compression function for messages up to $2^{64}-1$ bits.\n\n" +
      "- **Padding & Expansion**: Append bit `1`, zero-pad to length $\\equiv 448 \\pmod{512}$, and append the 64-bit big-endian bit length. Each 16-word block expands via $P_1$ to $W_0..W_{67}$ and $W'_j = W_j \\oplus W_{j+4}$.\n" +
      "- **Two-phase rounds**: Rounds 0–15 use XOR boolean functions with `0x79cc4519`; rounds 16–63 switch to majority/choice functions with `0x7a879d8a` plus diffusion $P_0$.\n" +
      "- **Length-extension boundary**: Because the output exposes the final chaining value, never build MACs as $\\mathrm{SM3}(key \\| msg)$; always use `HMAC-SM3`.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "P_0(X) = X \\oplus (X \\lll 9) \\oplus (X \\lll 17), \\qquad P_1(X) = X \\oplus (X \\lll 15) \\oplus (X \\lll 23)",
        captionZh: "SM3 线性置换函数 P0（压缩）与 P1（消息扩展）",
        captionEn: "SM3 linear diffusion permutations P0 and P1",
      }),
      Object.freeze({
        tex: "\\mathrm{HMAC\\text{-}SM3}(K, m) = \\mathrm{SM3}\\big((K' \\oplus opad) \\;\\|\\; \\mathrm{SM3}((K' \\oplus ipad) \\| m)\\big)",
        captionZh: "抗长度扩展的标准 HMAC-SM3 构造",
        captionEn: "Standard HMAC-SM3 construction immune to length extension",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "用 `SM3(secret || data)` 做接口签名会被直接长度扩展伪造，可在「SM3 长度扩展」算子中复现验证。",
      "普通 SM3 速度极快，不能用于存储用户口令；口令存储应使用 PBKDF2-HMAC-SM3 / scrypt / Argon2。",
    ]),
    pitfallsEn: Object.freeze([
      "Using `SM3(secret || data)` as a MAC permits trivial length-extension forgery.",
      "Fast hashes are unsuitable for password storage; pair SM3 with PBKDF2 or use memory-hard KDFs.",
    ]),
    tryOpIds: Object.freeze(["sm3", "sm3LengthExtension", "hashGuess"]),
  }),

  Object.freeze({
    id: "sym-sm4-modes",
    groupId: "symmetric",
    topicId: "sm4",
    volumeLabelZh: "分组与模式",
    volumeLabelEn: "Block & Modes",
    standardRef: "GB/T 32907-2016 / GB/T 17964-2021 / RFC 8998",
    titleZh: "SM4 轮函数架构与 GB/T 17964 分组工作模式 / AEAD 选型",
    titleEn: "SM4 Round Function & GB/T 17964 Mode / AEAD Selection",
    summaryZh: "拆解 SM4 32 轮非平衡 Feistel 结构，系统对比 ECB/CBC/CTR/GCM/CCM 安全性与密评合规选型。",
    summaryEn: "Breaks down SM4's 32-round unbalanced Feistel design and compares ECB/CBC/CTR/GCM/CCM security & compliance.",
    bodyZh:
      "GB/T 32907-2016 定义了 128 位分组、128 位密钥的 SM4 对称分组密码。其加解密结构完全同构，仅将 32 轮轮密钥 $rk_0..rk_{31}$ 反序输入即可完成解密，非常适合硬件与嵌入式实现。\n\n" +
      "- **轮函数 $T$**：每轮输入 4 个 32 位字，将后 3 字与轮密钥异或后送入非线性 S 盒变换 $\\tau$ 与线性扩散 $L$，异或首字得到新状态，共迭代 32 轮并做末轮反序。\n" +
      "- **工作模式选型（GB/T 17964-2021 / RFC 8998）**：\n" +
      "  - **禁止 ECB**：相同明文块映射为相同密文块，泄露数据模式且可任意重排块。\n" +
      "  - **CBC 须配随机 IV + 独立 MAC**：固定/可预测 IV 或缺少完整认证会遭遇比特翻转与 Padding Oracle 攻击。\n" +
      "  - **CTR / GCM / CCM 严禁 Nonce 复用**：一旦同一密钥下复用 Nonce，CTR 直接泄露两明文异或，GCM 更会触发 Forbidden Attack 恢复认证密钥 $H$ 从而任意伪造标签。",
    bodyEn:
      "GB/T 32907-2016 specifies SM4, a 128-bit block cipher with a 128-bit key and 32-round unbalanced Feistel network whose decryption simply reverses the round-key schedule $rk_{31}..rk_0$.\n\n" +
      "- **Round function $T$**: Combines 4 parallel 8-bit S-box lookups ($\\tau$) with 32-bit linear diffusion $L$ over 32 rounds.\n" +
      "- **Mode selection (GB/T 17964-2021 / RFC 8998)**:\n" +
      "  - Avoid ECB completely (leaks block equality and allows reordering).\n" +
      "  - CBC requires unpredictable random IVs plus Encrypt-then-MAC authentication.\n" +
      "  - Prefer AEAD (`SM4-GCM` / `SM4-CCM`) with strictly unique nonces per key; nonce reuse breaks both confidentiality and GCM GHASH authenticity.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "X_{i+4} = X_i \\oplus T(X_{i+1} \\oplus X_{i+2} \\oplus X_{i+3} \\oplus rk_i), \\qquad i = 0, 1, \\dots, 31",
        captionZh: "SM4 32 轮非线性迭代方程（解密仅将轮密钥逆序）",
        captionEn: "SM4 32-round iteration equation",
      }),
      Object.freeze({
        tex: "L(B) = B \\oplus (B \\lll 2) \\oplus (B \\lll 10) \\oplus (B \\lll 18) \\oplus (B \\lll 24)",
        captionZh: "SM4 线性变换 L（密钥扩展用 L'(B) = B ⊕ (B ⋘ 13) ⊕ (B ⋘ 23)）",
        captionEn: "SM4 linear diffusion transform L (key schedule uses L'(B) = B ⊕ (B ⋘ 13) ⊕ (B ⋘ 23))",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "密评应用数据存储与传输加密强烈推荐 `SM4-GCM` 或 `SM4-CBC + HMAC-SM3`，同时对关联数据 AAD 纳入认证。",
      "在「计算过程追踪 (Trace)」抽屉中可逐轮查看 SM4 全部 32 轮状态字与轮密钥，便于与底层固件或 HSM 对拍。",
    ]),
    pitfallsEn: Object.freeze([
      "Prefer `SM4-GCM` (with AAD) or `SM4-CBC + HMAC-SM3` to satisfy both confidentiality and integrity.",
      "Use the built-in Step Trace drawer (`cipherStepTrace`) to inspect all 32 SM4 round words and round keys against hardware outputs.",
    ]),
    tryOpIds: Object.freeze(["sm4", "cipherStepTrace", "sm4EcbCodebook", "sm4CbcBitflip", "sm4CtrReuse", "sm4GcmForgery"]),
  }),

  Object.freeze({
    id: "sym-mac-padding",
    groupId: "symmetric",
    topicId: "sm4",
    volumeLabelZh: "MAC 与填充",
    volumeLabelEn: "MAC & Padding",
    standardRef: "GB/T 15852.1-2020 / RFC 4493 / RFC 5652 §6.3",
    titleZh: "消息鉴别码（CBC-MAC / CMAC）与 PKCS#7 / ISO 7816-4 填充陷阱",
    titleEn: "MACs (CBC-MAC / CMAC) & PKCS#7 / ISO 7816-4 Padding Pitfalls",
    summaryZh: "辨析定长 CBC-MAC 拼接伪造风险、CMAC 双子密钥 K1/K2 消歧机制，以及五类数据填充的可逆性与解填边界。",
    summaryEn: "Distinguishes variable-length CBC-MAC forgery vs. CMAC K1/K2 subkeys and explains safe padding/unpadding rules.",
    bodyZh:
      "分组密码用于消息完整性保护时，GB/T 15852.1-2020 定义了基于分组密码的多种 MAC 构造，工程中最常见的是 `SM4-CMAC`（对应算法 5 / RFC 4493）。\n\n" +
      "- **原始 CBC-MAC 仅对定长消息安全**：若直接将原始 CBC-MAC 用于变长消息，已知 $(M_1, T_1)$ 与 $(M_2, T_2)$ 即可构造拼接消息 $M_1 \\| (M_{2,1} \\oplus T_1) \\| M_{2,2\\dots}$ 复用相同标签 $T_2$ 完成伪造。\n" +
      "- **CMAC 消歧原理**：通过对全零块加密生成子密钥 $K_1, K_2$（在 $\\mathrm{GF}(2^{128})$ 上倍乘），完整末块异或 $K_1$，不满块经 ISO 7816-4（`0x80 00...`）填充后异或 $K_2$，彻底阻断变长扩展伪造。\n" +
      "- **填充方案对比**：`PKCS#7` 在整块对齐时仍必须追加整块 `0x10×16` 保证无歧义去填充；`ISO/IEC 7816-4` 追加 `0x80` 与若干 `0x00`；`Zero Padding` 对尾部含 `0x00` 的二进制数据不可逆，严禁用于任意二进制协议。",
    bodyEn:
      "GB/T 15852.1-2020 standardizes block-cipher-based MACs, with `SM4-CMAC` (RFC 4493) preferred for variable-length messages.\n\n" +
      "- **Raw CBC-MAC forgery**: On variable-length inputs, knowing $(M_1, T_1)$ and $(M_2, T_2)$ lets an attacker forge $M_1 \\| (M_{2,1} \\oplus T_1) \\| M_{2,2\\dots}$ with valid tag $T_2$.\n" +
      "- **CMAC subkeys**: Deriving $K_1$ (complete final block) and $K_2$ (`0x80 00...` padded partial block) over $\\mathrm{GF}(2^{128})$ eliminates length-extension and concatenation forgeries.\n" +
      "- **Padding rules**: `PKCS#7` always appends a full padding block when aligned; `ISO/IEC 7816-4` appends `0x80` + zeros; `Zero Padding` is ambiguous for binary payloads ending in `0x00`.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{CBC\\text{-}MAC}(K,\\; M_1 \\| (M_{2,1} \\oplus T_1) \\| M_{2,2\\dots}) = T_2",
        captionZh: "变长原始 CBC-MAC 拼接伪造恒等式",
        captionEn: "Variable-length raw CBC-MAC concatenation forgery identity",
      }),
      Object.freeze({
        tex: "L = E_K(0^{128}), \\quad K_1 \\equiv L \\cdot x, \\quad K_2 \\equiv K_1 \\cdot x \\pmod{x^{128}+x^7+x^2+x+1}",
        captionZh: "CMAC 子密钥 K1 / K2 有限域倍乘生成",
        captionEn: "CMAC subkey K1 / K2 generation in GF(2^128)",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "服务端在解密 CBC 密文时把「填充校验错误」与「MAC 校验失败」区分报错，会直接构成 Padding Oracle 漏洞。",
      "若在未认证的 CBC 密文上实施去填充，必须严格检查所有填充字节相等且长度在 $[1, \\text{blockSize}]$ 范围内。",
    ]),
    pitfallsEn: Object.freeze([
      "Returning distinct errors for bad padding vs. bad MAC creates a Padding Oracle vulnerability.",
      "Always verify Encrypt-then-MAC before unpadding, and validate every padding byte strictly within $[1, \\text{blockSize}]$.",
    ]),
    tryOpIds: Object.freeze(["sm4Cmac", "cbcMacForge", "dataPadding"]),
  }),

  Object.freeze({
    id: "sym-zuc-aead",
    groupId: "symmetric",
    topicId: "zuc",
    volumeLabelZh: "流密码分卷",
    volumeLabelEn: "Stream Vol.",
    standardRef: "GB/T 33133.1-2016 / GM/T 0001.4-2024",
    titleZh: "祖冲之算法 ZUC-128 核心结构与 ZUC-GXM / ZUC-MUR 鉴别加密",
    titleEn: "ZUC-128 Stream Core & GM/T 0001.4 ZUC-GXM / ZUC-MUR AEAD",
    summaryZh: "解析 ZUC 素域 LFSR、比特重组、非线性函数 F，以及 2024 新标 ZUC-GXM/MUR 认证加密与 IV 唯一性约束。",
    summaryEn: "Explains ZUC prime-field LFSR, bit reorganization, nonlinear F-box, and GM/T 0001.4 ZUC-GXM/MUR AEAD.",
    bodyZh:
      "GB/T 33133.1-2016 规定的祖冲之算法（ZUC-128）是我国 4G/5G 通信国际标准核心流密码，由三层流水构成：16 级定义在素域 $\\mathbb{F}_{2^{31}-1}$ 上的线性反馈移位寄存器（LFSR）、128 位比特重组（BR）层，以及含两个 32 位记忆单元 $(R_1, R_2)$ 与 S 盒变换的非线性函数 $F$。\n\n" +
      "- **GM/T 0001.4-2024 鉴别加密模式**：传统 ZUC-128 仅提供机密性，新版行业标准新增了 **ZUC-GXM**（基于 $\\mathrm{GF}(2^{128})$ 通用哈希多项式认证的单遍 AEAD）与 **ZUC-MUR**（基于 $\\mathrm{GF}(2^{128})$ GHASH 合成向量的双密钥抗 IV 误用 AEAD）两种鉴别式加密模式，支持关联数据 AAD 与 1–128 位认证标签。\n" +
      "- **IV 唯一性铁律**：与所有同步流密码一致，ZUC-128 与 ZUC-GXM 在同一密钥下绝不可复用 IV；否则密文直接异或即抵消密钥流 $C_1 \\oplus C_2 = P_1 \\oplus P_2$ 并破坏 ZUC-GXM 认证安全性（仅 ZUC-MUR 针对 IV 误用场景提供抵抗能力）。",
    bodyEn:
      "GB/T 33133.1-2016 defines ZUC-128 across three layers: a 16-stage LFSR over the prime field $\\mathbb{F}_{2^{31}-1}$, a 128-bit Bit Reorganization (BR) layer, and a nonlinear function $F$ with memory registers $(R_1, R_2)$.\n\n" +
      "- **GM/T 0001.4-2024 AEAD modes**: Adds **ZUC-GXM** (single-pass polynomial universal-hash AEAD over $\\mathrm{GF}(2^{128})$) and **ZUC-MUR** (two-key misuse-resistant SIV-style AEAD using $\\mathrm{GF}(2^{128})$ GHASH) to provide combined confidentiality and AAD-bound integrity with 1–128-bit tags.\n" +
      "- **Strict IV uniqueness**: Reusing `(Key, IV)` in ZUC-128 or ZUC-GXM cancels the keystream ($C_1 \\oplus C_2 = P_1 \\oplus P_2$) and invalidates ZUC-GXM authentication security (only ZUC-MUR is designed to resist IV misuse).",
    formulas: Object.freeze([
      Object.freeze({
        tex: "s_{16} = \\big(2^{15} s_{15} + 2^{17} s_{13} + 2^{21} s_{10} + 2^{20} s_4 + (1 + 2^8) s_0\\big) \\bmod (2^{31} - 1)",
        captionZh: "ZUC 素域 LFSR 线性递推关系（零状态映射为 2^31 - 1）",
        captionEn: "ZUC prime-field LFSR recurrence relation",
      }),
      Object.freeze({
        tex: "Z = \\big((X_0 \\oplus R_1) \\boxplus R_2\\big) \\oplus X_3",
        captionZh: "ZUC 每拍 32 位密钥字输出方程",
        captionEn: "ZUC 32-bit keystream word generation",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "ZUC-128 初始化阶段要运行 32 拍丢弃 $W$ 反馈回 LFSR，随后再空转 1 拍丢弃首个输出字，工作阶段才开始取密钥字。",
      "对接 GM/T 0001.4 附录 C 向量时注意 ZUC-GXM 额外输入子密钥 $H$ 与 `tagBits` 位数对齐。",
    ]),
    pitfallsEn: Object.freeze([
      "ZUC initialization runs 32 feedback rounds followed by 1 discarded working round before emitting the first keystream word.",
      "When verifying GM/T 0001.4 Appendix C vectors, confirm AAD alignment, tag bit width, and GXM hash key $H$.",
    ]),
    tryOpIds: Object.freeze(["zuc", "zucGxm", "zucMur", "zucNonceReuse"]),
  }),

  // ============================================================
  // 4. Certificates, CRL & Digital Envelopes (3 chapters)
  // ============================================================
  Object.freeze({
    id: "pki-cert-dual",
    groupId: "pki",
    topicId: "pki",
    volumeLabelZh: "证书分卷",
    volumeLabelEn: "PKI Vol. 1",
    standardRef: "GB/T 20518-2018 §5.1 / GM/T 0015-2023 §§5–7",
    titleZh: "X.509 v3 证书 ASN.1 结构与 GM/T 0015 国密双证书体系",
    titleEn: "X.509 v3 ASN.1 Structure & GM/T 0015 Dual-Certificate Architecture",
    summaryZh: "详解 TBSCertificate 逐字段 DER 编码、签名证书与加密证书分离原因，以及密钥托管合规要求。",
    summaryEn: "Covers TBSCertificate DER encoding, why GM PKI separates signing vs. encryption certs, and key-escrow rules.",
    bodyZh:
      "GB/T 20518-2018 与 GM/T 0015-2023《数字证书格式》（替代 GM/T 0015-2012）规定了基于 SM2 算法的数字证书格式：外层 `Certificate` 为三元 ASN.1 序列 `SEQUENCE { tbsCertificate, signatureAlgorithm, signatureValue }`，其中对 `tbsCertificate` 的精确 DER 字节流计算 SM2-with-SM3（OID `1.2.156.10197.1.501`）签名。\n\n" +
      "- **为何采用国密双证书**：\n" +
      "  1. **签名证书（KeyUsage 仅 `digitalSignature` / `nonRepudiation`）**：私钥必须在用户端或密码模块内部生成并永不离开、永不备份托管，确保法律意义上的不可否认性。\n" +
      "  2. **加密证书（KeyUsage 仅 `keyEncipherment` / `dataEncipherment` / `keyAgreement`）**：私钥可由密钥管理中心（KMC）安全生成、备份与归档恢复，避免设备损毁导致历史密文永久丢失。\n" +
      "- **TLCP（GM/T 0024-2023 / GB/T 38636-2020）双证握手**：服务端在 `Certificate` 握手消息中连续发送「签名证书 + 加密证书」两张证书，前者认证身份，后者封装预主密钥。",
    bodyEn:
      "GB/T 20518-2018 and GM/T 0015-2023 (superseding GM/T 0015-2012) define X.509 v3 certificates using SM2-with-SM3 (OID `1.2.156.10197.1.501`) over the exact DER encoding of `tbsCertificate`.\n\n" +
      "- **Why dual certificates exist in GM PKI**:\n" +
      "  1. **Signing certificate (`digitalSignature` / `nonRepudiation`)**: Private key is generated locally and never escrowed, preserving non-repudiation.\n" +
      "  2. **Encryption certificate (`keyEncipherment` / `dataEncipherment` / `keyAgreement`)**: Private key may be backed up by a KMC so encrypted archives remain recoverable.\n" +
      "- **TLCP handshake**: Servers present both certificates consecutively so identity authentication and key exchange remain cryptographically separated.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{Certificate} ::= \\mathrm{SEQUENCE}\\{\\; \\mathrm{tbsCertificate},\\; \\mathrm{signatureAlgorithm},\\; \\mathrm{signatureValue} \\;\\}",
        captionZh: "X.509 v3 / GM/T 0015 证书顶层 ASN.1 DER 签名覆盖关系",
        captionEn: "Top-level X.509 v3 / GM/T 0015 DER signature coverage",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "合规检查要求证书必须为 X.509 v3（`version = 2`）、序列号为正整数且 DER 编码不超过 20 字节、且 `tbsCertificate.signature` 与外层 `signatureAlgorithm` 必须完全一致。",
      "SM2 证书验签时需先取签发者 CA 公钥计算 $Z_{CA}$（默认 `1234567812345678`），再对 `tbsCertificate` 原始 DER 字节做 SM3。",
    ]),
    pitfallsEn: Object.freeze([
      "Compliance checks enforce X.509 v3 (`version = 2`), positive serial numbers <= 20 DER octets, and exact equality between inner and outer `signatureAlgorithm`.",
      "Verifying SM2 certificates computes $Z_{CA}$ from the issuer CA public key over the exact `tbsCertificate` DER bytes.",
    ]),
    tryOpIds: Object.freeze(["asn1Parse", "x509Parse", "certComplianceCheck", "certIssue"]),
  }),

  Object.freeze({
    id: "pki-ext-crl",
    groupId: "pki",
    topicId: "pki",
    volumeLabelZh: "扩展与撤销",
    volumeLabelEn: "Ext & Revocation",
    standardRef: "GB/T 20518-2018 §§5.2.4 / 5.3 / RFC 5280 / RFC 6960",
    titleZh: "证书扩展项（KeyUsage/BC/SAN/SKI/AKI）与 CRL / OCSP 撤销核验",
    titleEn: "Certificate Extensions & CRL / OCSP Revocation Verification",
    summaryZh: "详解关键扩展 critical 约束、CA 证书 BasicConstraints/KeyUsage 联动、CRL 与 OCSP CertID 离线/在线核验。",
    summaryEn: "Explains critical extension rules, CA BasicConstraints/KeyUsage alignment, CRL parsing, and OCSP CertID checks.",
    bodyZh:
      "X.509 v3 扩展项以 `SEQUENCE { extnID OID, critical BOOLEAN DEFAULT FALSE, extnValue OCTET STRING }` 编码，其中 `extnValue` 内部再封装一层完整 DER 结构。GB/T 20518-2018 第 5.2.4 条与 RFC 5280 对关键扩展提出了严格约束：\n\n" +
      "- **BasicConstraints (`2.5.29.19`) 与 KeyUsage (`2.5.29.15`)**：CA 证书必须置 `cA = TRUE` 且标记 `critical`，并配套 `keyCertSign` 位；终端叶子证书必须为 `cA = FALSE`（或省略）且严禁携带 `keyCertSign`。\n" +
      "- **SKI (`2.5.29.14`) 与 AKI (`2.5.29.35`)**：用于精确构链与区分同 DN 的新旧 CA 密钥；使用 `certReplace` 替换证书公钥后必须同步更新 SKI/AKI 并重新签名。\n" +
      "- **CRL 与 OCSP（GB/T 20518 §5.3 / RFC 6960）**：离线 CRL 列出已吊销序列号、吊销时间与原因码；OCSP 通过 `CertID { hashAlgorithm, issuerNameHash, issuerKeyHash, serialNumber }` 实时查询单张证书状态，国密场景支持以 SM3 计算 `CertID` 哈希。",
    bodyEn:
      "Each X.509 v3 extension wraps an inner DER payload inside an `OCTET STRING` paired with an OID and `critical` flag.\n\n" +
      "- **BasicConstraints & KeyUsage**: CA certs MUST mark `BasicConstraints(cA=TRUE)` critical and assert `keyCertSign`; end-entity leaf certs must never assert `keyCertSign`.\n" +
      "- **SKI & AKI**: Bind child certs to specific issuer keys; replacing a public key requires regenerating SKI/AKI and re-signing.\n" +
      "- **CRL & OCSP**: Offline CRLs enumerate revoked serial numbers; OCSP identifies certificates via `CertID { hashAlg, issuerNameHash, issuerKeyHash, serialNumber }` (supporting SHA-256 or SM3).",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{CertID} = \\big(\\mathrm{HashAlg},\\; H(\\mathrm{IssuerDN_{DER}}),\\; H(\\mathrm{IssuerPubKey_{BIT}}),\\; \\mathrm{Serial}\\big)",
        captionZh: "RFC 6960 / GM/T 0015 OCSP CertID 构造（注意是对公钥 BIT STRING 内容不含 unusedBits 字节哈希）",
        captionEn: "OCSP CertID fields (issuerKeyHash hashes public key bit-string payload without unused-bits octet)",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "计算 OCSP `issuerKeyHash` 时是对 `subjectPublicKey` BIT STRING **去掉首字节 unusedBits 后的纯公钥字节**做摘要，而非整个 SPKI。",
      "密评核查时应确认在线 OCSP 请求仅在明确授权后发起，且离线环境可通过导入 CRL 或预采 OCSP 响应完成零外发核验。",
    ]),
    pitfallsEn: Object.freeze([
      "`issuerKeyHash` hashes the raw public key bytes inside the SPKI `BIT STRING` (excluding the unused-bits prefix byte), not the full SPKI.",
      "In offline audits, validate revocation via imported CRLs or pre-captured OCSP responses without initiating outbound traffic.",
    ]),
    tryOpIds: Object.freeze(["certComplianceCheck", "ocspParse", "certRevocationCheck", "crlParse", "certReplace"]),
  }),

  Object.freeze({
    id: "pki-envelope",
    groupId: "pki",
    topicId: "pki",
    volumeLabelZh: "数字信封",
    volumeLabelEn: "Digital Envelope",
    standardRef: "GM/T 0010-2023 / RFC 5652 (CMS)",
    titleZh: "GM/T 0010 国密数字信封与 CMS 加密签名消息语法",
    titleEn: "GM/T 0010 SM2 Digital Envelopes & CMS Syntax",
    summaryZh: "剖析国密 CMS 专属 OID、EnvelopedData 混合加密信封流程与 SignedAndEnvelopedData 结构差异。",
    summaryEn: "Details GM/T 0010 CMS OIDs, EnvelopedData hybrid encryption flow, and SignedAndEnvelopedData vs. nested CMS.",
    bodyZh:
      "GM/T 0010-2023（替代 GM/T 0010-2012）定义了基于 SM2/SM3/SM4 的加密签名消息语法（国密版 PKCS#7 / CMS），核心解决大文件/多接收者安全传输时的混合加密与签名封装问题。\n\n" +
      "- **数字信封（EnvelopedData）流程**：发送方随机生成一次性对称数据加密密钥 DEK（如 16 字节 SM4 密钥），用 `SM4-CBC`（或 `SM4-GCM`）加密业务正文得密文；再分别用每位接收者的 SM2 加密证书公钥加密 DEK 生成多个 `RecipientInfo`，封装为单个 ASN.1 `ContentInfo`。\n" +
      "- **OID 体系差异**：国际 CMS 使用 `1.2.840.113549.1.7.*`，而国密标准定义专用 OID 弧 `1.2.156.10197.6.1.4.2.1`（Data）、`.2`（SignedData）、`.3`（EnvelopedData）、`.4`（SignedAndEnvelopedData）。\n" +
      "- **先签后封 vs 同步签封**：RFC 5652 推荐外层 `EnvelopedData` 嵌套内层 `SignedData`；GM/T 0010 同时保留了传统 `SignedAndEnvelopedData` 单层结构，工程对接时须明确双方采用哪种封包风格。",
    bodyEn:
      "GM/T 0010-2023 defines the SM2/SM3/SM4 Cryptographic Message Syntax (CMS) for hybrid digital envelopes and signed containers.\n\n" +
      "- **EnvelopedData flow**: Generate a fresh symmetric DEK (e.g. 128-bit SM4 key), encrypt payload content symmetrically, and wrap the DEK separately under each recipient's SM2 encryption public key inside `RecipientInfo`.\n" +
      "- **OID namespaces**: Standard CMS uses `1.2.840.113549.1.7.*`, whereas GM/T 0010 uses `1.2.156.10197.6.1.4.2.1`–`.6`.\n" +
      "- **Combined signing & encryption**: Choose explicitly between RFC 5652 nested `EnvelopedData(SignedData)` and GM/T 0010 single-layer `SignedAndEnvelopedData`.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{Envelope} = \\big\\{\\; \\mathrm{SM2Enc}(P_{B_i}, \\mathrm{DEK})_{i=1..m},\\; \\mathrm{SM4Enc}(\\mathrm{DEK}, IV, M) \\;\\big\\}",
        captionZh: "多接收者数字信封混合加密抽象模型",
        captionEn: "Multi-recipient digital envelope hybrid encryption model",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "国密数字信封中 `encryptedKey` 存放的 SM2 密文为 ASN.1 `SM2Cipher` DER 编码，而非裸 `C1C3C2` 字节串。",
      "解析第三方 CMS 报文若出现「未知 ContentType」，优先用 `asn1Parse` 查看外层 OID 是 PKCS#7 弧还是 `1.2.156.10197.6.1.4.2.*` 国密弧。",
    ]),
    pitfallsEn: Object.freeze([
      "In GM/T 0010 envelopes, `encryptedKey` wraps an ASN.1 DER `SM2Cipher` structure rather than raw `C1C3C2` bytes.",
      "Inspect unfamiliar CMS containers with `asn1Parse` to distinguish `1.2.840.113549.1.7.*` from GM/T `1.2.156.10197.6.1.4.2.*` OIDs.",
    ]),
    tryOpIds: Object.freeze(["cmsSignEnvelope", "cmsVerify", "asn1Parse", "timestampTokenParse"]),
  }),

  // ============================================================
  // 5. Electronic Seals & Troubleshooting (2 chapters)
  // ============================================================
  Object.freeze({
    id: "seal-ofd-v1v4",
    groupId: "seal",
    topicId: "seal",
    volumeLabelZh: "OFD 电子印章",
    volumeLabelEn: "OFD Seal v1/v4",
    standardRef: "GM/T 0031-2025（代替 0031-2014） / GB/T 38540-2020 §§5–6",
    titleZh: "OFD 电子印章 v1 与 v4 结构对比、双层验签链与排错要点",
    titleEn: "OFD Electronic Seals (v1 vs v4), Dual Signature Chain & Troubleshooting",
    summaryZh: "逐字段对照历史 v1（GM/T 0031-2014）与现行 v4（GB/T 38540-2020 / GM/T 0031-2025）的 SESeal / SES_Signature ASN.1 差异与验章四步闭环。",
    summaryEn: "Compares legacy v1 (GM/T 0031-2014) and current v4 (GB/T 38540-2020 / GM/T 0031-2025) SESeal/SES_Signature structures and the 4-step verification chain.",
    bodyZh:
      "我国电子公文与版式文件（OFD）的电子签章主要遵循 **GB/T 38540-2020（版本 v4）** 与行业标准 **GM/T 0031-2025**（2026-07-01 实施，代替 **GM/T 0031-2014（历史版本 v1）**）。实际验章仍需同时兼容存量 v1 与现行 v4 签章，一个完整的 OFD 签章验证必须跑通「文件摘要 → 签章值验签 → 印章制章人验签 → 证书与有效期核验」四重闭环。\n\n" +
      "- **v1 与 v4 核心结构差异**：\n" +
      "  1. `SESeal`：v1 使用 `SES_SignInfo` 将制章人证书、签名算法 OID 与签名值打包成嵌套序列；v4 将 `cert`、`signAlgID`、`signedValue` 直接平铺在 `SESeal` 顶层，并允许在 `SES_ESPropertyInfo` 放签章人证书摘要列表（`certListType = 2`）。\n" +
      "  2. `SES_Signature`：v4 新增了外层 `cert`、`signatureAlgID` 与可选时间戳 `timeStamp` 字段，且 `toSign` 内部 `timeInfo` 改用标准 `GeneralizedTime`（v1 为 `BIT STRING`）。\n" +
      "- **OFD 容器内定位**：从 `OFD.xml` → `Doc_0/Signs/Signatures.xml` → `Sign_N/Signature.xml` 读取待校验文件列表与摘要算法，对每个引用路径的实际 ZIP 条目字节重算 SM3/SHA-256 后，再校验 `SignedValue.dat` 中的 `SES_Signature`。",
    bodyEn:
      "OFD electronic seals follow two generations: **GM/T 0031-2014 (v1)** and **GB/T 38540-2020 (v4)**. Complete offline verification closes four checks: referenced file digests, `SES_Signature` verification, embedded `SESeal` maker verification, and certificate/validity checks.\n\n" +
      "- **v1 vs. v4 structural differences**:\n" +
      "  1. `SESeal`: v1 groups maker cert, algorithm OID, and signature inside `SES_SignInfo`; v4 flattens `cert`, `signAlgID`, and `signedValue` at top level and adds digest-based `certListType = 2`.\n" +
      "  2. `SES_Signature`: v4 adds top-level `cert`, `signatureAlgID`, and optional `timeStamp`, and upgrades `timeInfo` from `BIT STRING` to `GeneralizedTime`.\n" +
      "- **OFD traversal**: Follow `OFD.xml` → `Signatures.xml` → `Signature.xml` to hash every referenced ZIP member before verifying `SignedValue.dat`.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{Verify}(\\mathrm{OFD}) = \\mathrm{HashMatch}(\\mathrm{Refs}) \\;\\land\\; \\mathrm{SigOK}(\\mathrm{TBS\\_Sign}) \\;\\land\\; \\mathrm{SealOK}(\\mathrm{eSealInfo}) \\;\\land\\; \\mathrm{CertMatch}",
        captionZh: "OFD 电子签章四重完整离线验章判据",
        captionEn: "Four-stage offline OFD electronic seal verification criteria",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "部分厂商签章时对 `SignedValue.dat` 使用了 SM2 默认 `ID_A = \"1234567812345678\"`，另有少数旧版使用空串，排错时可切换 `sm2Id=auto` 定位。",
      "若篡改 OFD 内任意正文 XML 或页内容，即使 `SignedValue.dat` 自身签名未变，文件引用摘要比对也会立即检出 `DATA_HASH_MISMATCH`。",
    ]),
    pitfallsEn: Object.freeze([
      "Most vendors sign `SES_Signature` with default SM2 `ID_A = \"1234567812345678\"`, while legacy systems may use an empty ID; use `sm2Id=auto` to diagnose.",
      "Tampering any OFD page XML triggers `DATA_HASH_MISMATCH` even if `SignedValue.dat` remains untouched.",
    ]),
    tryOpIds: Object.freeze(["ofdSealVerify", "asn1Parse", "certComplianceCheck"]),
  }),

  Object.freeze({
    id: "seal-pdf-cms",
    groupId: "seal",
    topicId: "seal",
    volumeLabelZh: "PDF 电子签章",
    volumeLabelEn: "PDF CMS Seal",
    standardRef: "ISO 32000-1 §12.8 / RFC 5652",
    titleZh: "PDF ByteRange 电子签章 CMS 验签与增量篡改检测要点",
    titleEn: "PDF ByteRange CMS Signature Verification & Tamper Detection",
    summaryZh: "解析 PDF 签名字典 /ByteRange 与 /Contents 定位机制、分离式 CMS SignedData 验签及增量更新风险。",
    summaryEn: "Explains PDF /ByteRange and /Contents slicing, detached CMS SignedData verification, and incremental-update risks.",
    bodyZh:
      "PDF 电子签章（ISO 32000 §12.8）在文件尾部或增量修订段中写入 `/Type /Sig` 字典，核心包含两个字段：`/ByteRange [a b c d]` 与 `/Contents <HEX_CMS>`。\n\n" +
      "- **精确字节覆盖范围**：被签名的原文是 PDF 文件中偏移 `[a, a+b)` 与 `[c, c+d)` 两段字节的直接拼接，恰好挖空 `<HEX_CMS>` 十六进制占位槽本身；将 `/Contents` 去除尾随填充零字节后即得到完整的 ASN.1 DER CMS `SignedData` 报文。\n" +
      "- **CMS 属性与验签**：验证 `SignerInfo` 中的 `messageDigest` 属性（OID `1.2.840.113549.1.9.4`）是否与上述拼接字节的摘要完全相等，再对 `signedAttrs` 改写隐式标签为 `0x31 (SET OF)` 后的 DER 字节验签。\n" +
      "- **全文件覆盖检查**：若 `c + d < file.length`，说明签名之后还存在后续增量更新或未受保护的尾随字节，审核时必须显式告警。",
    bodyEn:
      "PDF digital signatures (ISO 32000 §12.8) embed a `/Type /Sig` dictionary containing `/ByteRange [a b c d]` and hex-encoded `/Contents <HEX_CMS>`.\n\n" +
      "- **Exact signed bytes**: Concatenate byte slices `[a, a+b)` and `[c, c+d)` (excluding only the `<HEX_CMS>` placeholder) and strip trailing zero padding from `/Contents` to obtain the detached DER CMS `SignedData`.\n" +
      "- **Authenticated attributes**: Confirm the `messageDigest` attribute equals the hash of the concatenated slices, then verify the signature over DER-encoded `signedAttrs` with explicit tag `0x31` (`SET OF`).\n" +
      "- **Trailing coverage**: Flag any case where `c + d < file.length`, indicating post-signature incremental modifications.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "B_{\\text{signed}} = \\mathrm{PDF}[a \\,:\\, a+b] \\;\\|\\; \\mathrm{PDF}[c \\,:\\, c+d], \\qquad \\mathrm{Digest}(B_{\\text{signed}}) \\stackrel{?}{=} \\mathrm{attr}_{\\text{messageDigest}}",
        captionZh: "PDF ByteRange 待签字节拼接与 CMS messageDigest 核对",
        captionEn: "PDF ByteRange concatenation and CMS messageDigest verification",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "篡改 PDF 文本流中哪怕 1 个字节（保持长度不变），也会立即破坏 `messageDigest` 比对；本工具箱离线验章会逐字节重算并定位错误码。",
      "构造或验证 CMS `signedAttrs` 签名时，必须将上下文隐式标签 `[0]` (`0xA0`) 替换为 `SET` (`0x31`) 再做哈希，这是 RFC 5652 §5.4 的硬性规定。",
    ]),
    pitfallsEn: Object.freeze([
      "Even a single-byte in-place modification inside the signed PDF body immediately fails `messageDigest` verification.",
      "RFC 5652 §5.4 requires re-tagging `signedAttrs` from implicit `[0]` (`0xA0`) to `SET` (`0x31`) before hashing for signature verification.",
    ]),
    tryOpIds: Object.freeze(["ofdSealVerify", "cmsVerify", "asn1Parse"]),
  }),

  // ============================================================
  // 6. Randomness, Module Self-Test & GM/T 0115 Eval (3 chapters)
  // ============================================================
  Object.freeze({
    id: "comp-gmt0005",
    groupId: "compliance",
    topicId: "random",
    volumeLabelZh: "随机性检测",
    volumeLabelEn: "RNG Testing",
    standardRef: "GM/T 0005-2021 §§5–6 / Appendix A",
    titleZh: "GM/T 0005-2021 随机性 15 项检测与附录 A / §6 双判据",
    titleEn: "GM/T 0005-2021 15 Randomness Tests & Appendix A / §6 Dual Criteria",
    summaryZh: "详解 15 项二元序列统计检验原理、A1/A2/A3 样本长度档位，以及样本集通过率与 Q 值分布均匀性双判据。",
    summaryEn: "Explains all 15 binary statistical tests, Appendix A length profiles, and §6 pass-rate + Q-value uniformity.",
    bodyZh:
      "GM/T 0005-2021（替代 GM/T 0005-2012）规定了商用密码随机数发生器输出序列的 **15 项二元统计检测方法**，涵盖频数、块内频数、扑克、重叠子序列、游程总数、游程分布、块内最大 1 游程、二元推导、自相关、矩阵秩、累加和、近似熵、线性复杂度、Maurer 通用统计与离散傅里叶检测。\n\n" +
      "- **单样本与样本集双层判据（§6）**：\n" +
      "  1. **单样本通过判据**：显著性水平默认 $\\alpha = 0.01$，每一项检测的统计量对应 $P\\text{-value} \\ge \\alpha$ 判单次通过。\n" +
      "  2. **样本集通过率判据**：对 $s$ 组独立样本，通过比例须不低于下界 $1 - \\alpha - 3\\sqrt{\\alpha(1-\\alpha)/s}$。\n" +
      "  3. **分布均匀性判据**：将 $s$ 个样本的 $P$ 值（或 $Q$ 值）均分 10 个区间 $[0,0.1)\\dots[0.9,1]$ 做卡方拟合优度检验，要求 $P_T \\ge 0.0001$。\n" +
      "- **大文件离线采样策略**：标准附录 A 分为 A1（20,000 bit）、A2（1,000,000 bit）与 A3（100,000,000 bit）；浏览器端测试大文件时应采用按偏移窗口分片读取（`File.slice`），避免整文件读入爆内存。",
    bodyEn:
      "GM/T 0005-2021 defines **15 statistical tests** for binary random sequences—from monobit frequency and poker tests to linear complexity, Maurer's universal test, and DFT spectral analysis.\n\n" +
      "- **Section 6 dual sample-set criteria**:\n" +
      "  1. Individual test passes when $P\\text{-value} \\ge \\alpha$ (default $\\alpha = 0.01$).\n" +
      "  2. Across $s$ samples, the pass proportion must meet $1 - \\alpha - 3\\sqrt{\\alpha(1-\\alpha)/s}$.\n" +
      "  3. A 10-bin chi-squared uniformity check over the sample P/Q-values must satisfy $P_T \\ge 0.0001$.\n" +
      "- **Appendix A profiles**: A1 (20,000 bits), A2 (1,000,000 bits), and A3 (100,000,000 bits). Use windowed `File.slice` sampling for large local files.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\hat{p} \\ge 1 - \\alpha - 3\\sqrt{\\frac{\\alpha(1 - \\alpha)}{s}}, \\qquad \\chi^2 = \\sum_{i=1}^{10} \\frac{(F_i - s/10)^2}{s/10}, \\quad P_T = \\mathrm{igamc}(9/2, \\chi^2/2) \\ge 0.0001",
        captionZh: "GM/T 0005-2021 §6 样本集通过率下限与十区间均匀性检验",
        captionEn: "GM/T 0005-2021 §6 sample-set pass-rate threshold and 10-bin uniformity check",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "通过统计随机性检测是**必要条件而非充分条件**：确定性 PRNG（如 SM3 计数器输出）也能通过 15 项统计检验，但不能替代真熵源或合规物理噪声源。",
      "若样本过短（例如不足 20,000 bit），Maurer 通用统计与线性复杂度等项按规范标为不适用或参数降档，切勿忽略告警直接判通过。",
    ]),
    pitfallsEn: Object.freeze([
      "Passing statistical tests is necessary but NOT sufficient for cryptographic unpredictability—deterministic hashes can also pass all 15 tests.",
      "Samples shorter than 20,000 bits cannot satisfy full Appendix A parameters for Maurer's test or linear complexity.",
    ]),
    tryOpIds: Object.freeze(["gmt0005", "randomSecure"]),
  }),

  Object.freeze({
    id: "comp-gmt0028",
    groupId: "compliance",
    topicId: "selftest",
    volumeLabelZh: "模块自检",
    volumeLabelEn: "Module Self-Test",
    standardRef: "GM/T 0028-2024 §§7.2.3 / 7.5 / 7.10",
    titleZh: "GM/T 0028-2024 软件密码模块上电自检、完整性校验与闭锁边界",
    titleEn: "GM/T 0028-2024 Software Module Self-Tests, Integrity & Error Lockout",
    summaryZh: "明确软件密码模块逻辑边界、上电 KAT 已知答案测试、逐文件 SHA-256 完整性校验及 fail-closed 阻断原则。",
    summaryEn: "Explains software module logical boundaries, power-up KAT vectors, file SHA-256 integrity, and fail-closed lockout.",
    bodyZh:
      "GM/T 0028-2024《密码模块安全要求》对软件密码模块的自测试与完整性保护设立了明确门禁：任何受保护的商密算法在对外提供密码服务前，必须自动完成**上电自检（Power-Up Self-Test）**并允许用户随时触发**按需自检（On-Demand Self-Test）**。\n\n" +
      "- **已知答案测试（KAT）**：必须对照国家/行业标准附录冻结的权威测试向量（零运行时自算预期）覆盖 SM2/SM3/SM4/ZUC/SM9 的加解密、签名验签、密钥交换与篡改拒绝负控。\n" +
      "- **软件完整性测试**：对密码边界内所有受保护核心模块文件逐字节计算 SHA-256 并与构建期冻结的完整性清单比对，防止源码被意外损坏或恶意篡改。\n" +
      "- **错误状态闭锁（Fail-Closed）**：一旦任一项 KAT 或文件完整性校验失败，模块立即进入 `error` 状态，**禁止输出任何商密运算结果**，直至修复后重新通过全量自检。",
    bodyEn:
      "GM/T 0028-2024 mandates that a software cryptographic module pass **power-up self-tests** before serving any approved algorithm and support **on-demand re-testing**.\n\n" +
      "- **Known Answer Tests (KATs)**: Verify SM2, SM3, SM4, ZUC, and SM9 against frozen published standard vectors (never circular self-roundtrips), including tamper-rejection negative controls.\n" +
      "- **Software Integrity**: Hash every protected core module file byte-for-byte with SHA-256 against the frozen manifest.\n" +
      "- **Fail-Closed Lockout**: Any KAT or integrity failure transitions the module to `error`, blocking all protected SM operations until a full re-test succeeds.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "\\mathrm{State} \\in \\{\\text{init},\\; \\text{testing},\\; \\text{ready},\\; \\text{error}\\}, \\qquad \\text{serve}(op) \\iff \\mathrm{State} = \\text{ready}",
        captionZh: "GM/T 0028 软件密码模块有限状态机与闭锁门禁",
        captionEn: "GM/T 0028 software module FSM and fail-closed execution gate",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "纯浏览器/静态站点环境下，GM/T 0028 自检属于应用层软件逻辑边界保障，不能替代具备物理防拆与独立密钥存储的二级/三级硬件密码模块（如 HSM、密码卡、UKey）。",
      "严禁使用缓存版本号或静态文件名代替真实文件字节的 SHA-256 逐文件哈希核验。",
    ]),
    pitfallsEn: Object.freeze([
      "A browser-based software boundary provides Level-1-style logical self-test assurance and does NOT replace certified physical HSMs/smartcards required at higher levels.",
      "Never substitute cache revision strings for real byte-level SHA-256 verification of protected source files.",
    ]),
    tryOpIds: Object.freeze(["smModuleSelfTest"]),
  }),

  Object.freeze({
    id: "comp-gb39786",
    groupId: "compliance",
    topicId: "gmeval",
    volumeLabelZh: "密评量化规则",
    volumeLabelEn: "GB/T 43206 Scoring",
    standardRef: "GB/T 39786-2021 §§6–9 / GB/T 43206-2023（原 GM/T 0115-2021）",
    titleZh: "GB/T 39786 与 GB/T 43206-2023（原 GM/T 0115）密评 D/A/K 量化打分与高风险否决规则",
    titleEn: "GB/T 39786 & GB/T 43206-2023 (ex GM/T 0115) D/A/K Quantitative Scoring & High-Risk Veto",
    summaryZh: "系统梳理 8 大安全层面 41 项指标权重、技术单元 D/A/K 判定表、整层面 N/A 权重重分配及高风险一票否决。",
    summaryEn: "Summarizes the 8 domains, 41 indicators, D/A/K technical scoring table, N/A weight normalization, and high-risk veto.",
    bodyZh:
      "GB/T 39786-2021《信息系统密码应用基本要求》与国家标准 **GB/T 43206-2023《信息系统密码应用测评要求》**（2023 年发布、2024-04-01 实施，由原行标 GM/T 0115-2021 升级转化，配套设计指南 GB/T 43207-2023 与 2023 版《量化评估规则》）按一至四级将信息系统划分为 **4 个技术层面（总权 70 分：物理 10、网络 20、设备 10、应用 30）** 与 **4 个管理层面（总权 30 分：制度 8、人员 8、建设 8、应急 6）**，共 41 项指标。\n\n" +
      "- **技术指标 D/A/K 三元模型**：每个测评对象独立评估密码算法合规性 $D$、密码技术/协议合规性 $A$、密码产品与密钥管理合规性 $K$：\n" +
      "  - 若 $D = 0$（未使用合规商密算法），无论 $A, K$ 如何直接得 **0 分**；\n" +
      "  - $D=1$ 时：$(A,K)=(0,0) \\to 0.25$；$(1,0)$ 或 $(0,1) \\to 0.50$；$(1,1) \\to 1.00$；多对象取算术均值。\n" +
      "- **要求程度权重与 N/A 归一化**：`应 (1.0)`、`宜 (0.7)`、`可 (0.4)`；不适用项自动剔除并在层内/层间按名义权重等比例重分配，保持满分基准为 100。\n" +
      "- **高风险否决与弥补**：若存在高风险判定项未通过风险弥补消除，即使总分达到 60 分以上，最终综合结论仍**一票否决判为「不符合」**。",
    bodyEn:
      "GB/T 39786-2021 and national standard **GB/T 43206-2023** (effective 2024-04-01, elevating GM/T 0115-2021 alongside design guide GB/T 43207-2023 and the 2023 quantitative scoring rules) organize 41 indicators across **4 technical domains (70 pts: Physical 10, Network 20, Device 10, Application 30)** and **4 management domains (30 pts: Policy 8, Personnel 8, Construction 8, Emergency 6)**.\n\n" +
      "- **D/A/K technical unit model**: Each object scores Algorithm compliance ($D$), Technique/Protocol compliance ($A$), and Product/Key-management compliance ($K$). If $D = 0$, the score is strictly **0**; for $D = 1$, scores are $0.25$ ($A=K=0$), $0.5$ ($A \\oplus K = 1$), or $1.0$ ($A=K=1$).\n" +
      "- **Modality weights & N/A normalization**: SHALL (`1.0`), SHOULD (`0.7`), MAY (`0.4`); N/A items/domains redistribute weight proportionally across applicable entries so total scale remains 100.\n" +
      "- **High-risk veto**: Any unmitigated high-risk finding forces an overall **Non-Compliant** verdict regardless of numeric score.",
    formulas: Object.freeze([
      Object.freeze({
        tex: "S_{\\text{DAK}}(D, A, K) = \\begin{cases} 0 & D = 0 \\\\ 0.25 & D=1, A=0, K=0 \\\\ 0.50 & D=1, A + K = 1 \\\\ 1.00 & D=1, A=1, K=1 \\end{cases}",
        captionZh: "密评技术测评对象 D/A/K 量化打分函数",
        captionEn: "GB/T 43206-2023 (ex GM/T 0115) D/A/K quantitative scoring function",
      }),
      Object.freeze({
        tex: "S_{\\text{total}} = \\sum_{i \\in \\mathcal{A}} W'_i \\cdot \\frac{\\sum_{j \\in \\mathcal{A}_i} w_{i,j} \\cdot s_{i,j}}{\\sum_{j \\in \\mathcal{A}_i} w_{i,j}}, \\qquad W'_i = 100 \\cdot \\frac{W_i}{\\sum_{k \\in \\mathcal{A}} W_k}",
        captionZh: "适用指标加权得分与整层面 N/A 权重归一化公式",
        captionEn: "Weighted domain scoring and full-domain N/A weight normalization",
      }),
    ]),
    pitfallsZh: Object.freeze([
      "切勿将「未测（untested）」或「缺证（missing_evidence）」项默认填为符合；在「密评项目工作流」中，缺证与未测会单独汇总提醒。",
      "本地量化工作台用于工程自查与整改模拟，正式法定密评报告须由具备国家商用密码检测机构资质的单位出具。",
    ]),
    pitfallsEn: Object.freeze([
      "Never mark `untested` or `missing_evidence` items as compliant; the Project Workflow tracks untested and missing-evidence gaps explicitly.",
      "Local quantitative scores assist engineering self-checks and do not replace formal reports from accredited commercial cryptography evaluation bodies.",
    ]),
    tryOpIds: Object.freeze(["gmEvalScore"]),
  }),
]);

export function getChaptersForTopic(topicId) {
  return GM_STANDARD_CHAPTERS.filter((c) => c.topicId === topicId);
}

export function getChaptersByGroup(groupId) {
  return GM_STANDARD_CHAPTERS.filter((c) => c.groupId === groupId);
}
