/*
 * edu-pqc-protocol-rfcs.js — 后量子密码协议线格式与密钥/签名封装（8 项现行 IETF PQC RFC + OpenSSH 混合 KEX）中文科普卡。
 * 纯数据模块，无 import、无副作用；全条目 aka >= 12，所有公式通过 KaTeX 校验，所有示例附可执行 run 规格。
 */

const RFC9909_SLH128S_PEM =
  "-----BEGIN PRIVATE KEY-----\n" +
  "MFICAQAwCwYJYIZIAWUDBAMUBECiJjvKRYYINlIxYASVI9YhZ3+tkNUetgZ6Mn4N\n" +
  "HmSlASuBCex3fKpOHwJMz8+Ul9mRgFCSgPQlavKwevgCibSU\n" +
  "-----END PRIVATE KEY-----";

const RFC9936_KEMRI512_HEX =
  "a4820370060b2a864886f70d0109100d033082035f0201008008aabbccdd11223344300b060960864801650304040104820300" +
  "11".repeat(768) +
  "300d060b2a864886f70d010910031c020110a0060404aabbccdd300b06096086480165030401050418" +
  "22".repeat(24);

const RFC9882_CMS_MLDSA44_HEX =
  "308209e206092a864886f70d010702a08209d3308209cf020103310d300b0609608648016503040203301406092a864886f70d010701a007040568656c6c6f318209a33082099f02010380080102030405060708300b0609608648016503040203300b060960864801650304031104820974" +
  "ab".repeat(2420);

const RFC10082_CMS_COMP44_HEX =
  "30820a2106092a864886f70d010702a0820a1230820a0e020103310d300b0609608648016503040203301406092a864886f70d010701a007040568656c6c6f318209e2308209de02010380080102030405060708300b0609608648016503040203300a06082b06010505070627048209b4" +
  "ab".repeat(2420) +
  "cd".repeat(64);

const RFC10024_TLS_X25519MLKEM768_SRV_HEX = "11ec0460" + "33".repeat(1088) + "44".repeat(32);
const RFC9941_SSH_SNTRUP761_INIT_HEX = "1e000004a6" + "55".repeat(1158) + "66".repeat(32);

const RFC9964_JWK44_PUB =
  "unH59k4RuutY-pxvu24U5h8YZD2rSVtHU5qRZsoBmBMcRPgmu9VuNOVdteXi1zNIXjnqJg_GAAxepLqA00Vc3lO0bzRIKu39VFD8Lhuk8l0V-cFEJC-zm7UihxiQMMUEmOFxe3x1ixkKZ0jqmqP3rKryx8tSbtcXyfea64QhT6XNje2SoMP6FViBDxLHBQo2dwjRls0k5a-XSQSu2OTOiHLoaWsLe8pQ5FLNfTDqmkrawDEdZyxr3oSWJAsHQxRjcIiVzZuvwxYy1zl2STiP2vy_fTBaPemkleynQzqPg7oPCyXEE8bjnJbrfWkbNNN8438e6tHPIX4l7zTuzz98YPhLjt_d6EBdT4MldsYe-Y4KLyjaGHcAlTkk9oa5RhRwW89T0z_t1DSO3dvfKLUGXh8gd1BD6Fz5MfgpF5NjoafnQEqDjsAAhrCXY4b-Y3yYJEdX4_dp3dRGdHG_rWcPmgX4JG7lCnser4f8QGnDriqiAzJYEXeS8LzUngg_0bx0lqv_KcyU5IaLISFO0xZSU5mmEPvdSoDnyAcV8pV44qhLtAvd29n0ehG259oRihtljTWeiu9V60a1N2tbZVl5mEqSK-6_xZvNYA1TCdzNctvweH24unV7U3wer9XA9Q6kvJWDVJ4oKaQsKMrCSMlteBJMRxWbGK7ddUq6F7GdQw-3j2M-qdJvVKm9UPjY9rc1lPgol25-oJxTu7nxGlbJUH-4m5pevAN6NyZ6lfhbjWTKlxkrEKZvQXs_Yf6cpXEwpI_ZJeriq1UC1XHIpRkDwdOY9MH3an4RdDl2r9vGl_IwlKPNdh_5aF3jLgn7PCit1FNJAwC8fIncAXgAlgcXIpRXdfJk4bBiO89GGccSyDh2EgXYdpG3XvNgGWy7npuSoNTE7WIyblAk13UQuO4sdCbMIuriCdyfE73mvwj15xgb07RZRQtFGlFTmnFcIdZ90zDrWXDbANntv7KCKwNvoTuv64bY3HiGbj-NQ-U9eMylWVpvr4hrXcES8c9K3PqHWADZC0iIOvlzFv4VBoc_wVflcOrL_SIoaNFCNBAZZq-2v5lAgpJTqVOtqJ_HVraoSfcKy5g45p-qULunXj6Jwq21fobQiKubBKKOZwcJFyJD7F4ACKXOrz-HIvSHMCWW_9dVrRuCpJw0s0aVFbRqopDNhu446nqb4_EDYQM1tTHMozPd_jKxRRD0sH75X8ZoToxFSpLBDbtdWcenxj-zBf6IGWfZnmaetjKEBYJWC7QDQx1A91pJVJCEgieCkoIfTqkeQuePpIyu48g2FG3P1zjRF-kumhUTfSjo5qS0YiZQy0E1BMs6M11EvuxXRsHClLHoy5nLYI2Sj4zjVjYyxSHyPRPGGo9hwB34yWxzYNtPPGiqXS_dNCpi_zRZwRY4lCGrQ-hYTEWIK1Dm5OlttvC4_eiQ1dv63NiGkLRJ5kJA3bICN0fzCDY-MBqnd1cWn8YVBijVkgtaoascjL9EywDgJdeHnXK0eeOvUxHHhXJVkNqcibn8O4RQdpVU60TSA-uiu675ytIjcBHC6kTv8A8pmkj_4oypPd-F92YIJC741swkYQoeIHj8rE-ThcMUkF7KqC5VORbZTRp8HsZSqgiJcIPaouuxd1-8Rxrid3fXkE6p8bkrysPYoxWEJgh7ZFsRCPDWX-yTeJwFN0PKFP1j0F6YtlLfK5wv-c4F8ZQHA_-yc_gODicy7KmWDZgbTP07e7gEWzw4MFRrndjbDQ";

const RFC9964_JWK44_JSON = JSON.stringify({
  kid: "T4xl70S7MT6Zeq6r9V9fPJGVn76wfnXJ21-gyo0Gu6o",
  kty: "AKP",
  alg: "ML-DSA-44",
  pub: RFC9964_JWK44_PUB,
  priv: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
});

export default {
  pqcX509KeyRfc: {
    what: "按现行 IETF PKIX 标准 RFC 9881（ML-DSA）、RFC 9909（SLH-DSA 全 12 OID）、RFC 9935（ML-KEM）与 RFC 10073（Composite ML-DSA 全 18 OID）对 X.509 `SubjectPublicKeyInfo` 与 PKCS#8 `OneAsymmetricKey` 执行严格 ASN.1 DER 编解码与一致性校验。",
    principle:
      "后量子密码算法接入 X.509 与 PKCS#8 时，必须统一算法标识 OID、`AlgorithmIdentifier` 无参数约束以及私钥内层封装形态：\n\n" +
      "- **RFC 9881（2025-10，ML-DSA / FIPS 204）**：注册 OID `2.16.840.1.101.3.4.3.17..19`（`ML-DSA-44/65/87`），`AlgorithmIdentifier.parameters` **必须省略**（严禁附加 `NULL`）。PKCS#8 `privateKey OCTET STRING` 内部封装 `CHOICE`：`seed [0] IMPLICIT`（tag `0x80`，32 B 种子 $\\xi$）、`expandedKey`（tag `0x04`，2560/4032/4896 B）或 `both SEQUENCE { seed, expandedKey }`（tag `0x30`，解析时强制执行 FIPS 204 派生一致性核验）。\n" +
      "- **RFC 9909（2025-12，SLH-DSA / FIPS 205）**：注册全部 12 个纯 SLH-DSA OID `2.16.840.1.101.3.4.3.20..31`（SHA2 与 SHAKE 的 `128s/128f/192s/192f/256s/256f`）。其公钥为 $2n$ 字节 $\\mathrm{PK.seed} \\parallel \\mathrm{PK.root}$；PKCS#8 `privateKey OCTET STRING` **直接存放 $4n$ 字节原始私钥** $\\mathrm{SK.seed} \\parallel \\mathrm{SK.prf} \\parallel \\mathrm{PK.seed} \\parallel \\mathrm{PK.root}$，不含内层 `CHOICE` 包装。\n" +
      "- **RFC 9935（2026-03，ML-KEM / FIPS 203）**：注册 OID `2.16.840.1.101.3.4.4.1..3`（`ML-KEM-512/768/1024`），SPKI 公钥额外执行 FIPS 203 §7.2 模数检查（每个 12-bit 系数满足 $c < 3329$）；PKCS#8 采用与 RFC 9881 同构的三选一 `CHOICE`（其中 `seed [0]` 为 64 B $d \\parallel z$）。\n" +
      "- **RFC 10073（2026-11，Composite ML-DSA）**：注册 `1.3.6.1.5.5.7.6.37..54` 共 18 组 PQ/T 复合签名 OID，SPKI 载荷为 $\\mathrm{mldsaPK} \\parallel \\mathrm{tradPK}$，PKCS#8 载荷为 32 B $\\mathrm{mldsaSeed} \\parallel \\mathrm{tradSK}$。",
    formulas: [
      {
        tex: "\\mathrm{SPKI} = \\mathrm{SEQ}\\{\\mathrm{SEQ}\\{\\mathrm{OID}\\},\\; \\mathrm{BIT\\,STRING}(0\\mathrm{x}00 \\parallel \\mathrm{pk})\\},\\quad \\mathrm{params} = \\varnothing",
        caption: "RFC 9881 / 9909 / 9935 / 10073 统一的 SubjectPublicKeyInfo 无参数 DER 结构",
      },
      {
        tex: "\\mathrm{SLH\\text{-}DSA}:\\; |\\mathrm{pk}| = 2n,\\; |\\mathrm{sk}| = 4n,\\quad n \\in \\{16, 24, 32\\};\\qquad \\mathrm{ML\\text{-}KEM\\,ek}:\\; \\forall i,\\; c_i < q = 3329",
        caption: "RFC 9909 SLH-DSA 原始密钥长度关系与 RFC 9935 ML-KEM 封装密钥模数约束",
      },
    ],
    usage:
      "- `action`：默认 `parse`（自动识别 PEM/DER/Hex/Base64 中的 SPKI 或 PKCS#8 并完成严格 DER 与参数省略检查）；`encodeSpki` 与 `encodePkcs8` 将原始十六进制公钥、种子或私钥封装为标准 PEM + DER。\n" +
      "- `algorithm`：编码模式下必选具体算法（ML-DSA 3 档、SLH-DSA 12 档、ML-KEM 3 档）；解析模式下可留 `auto` 由 OID 唯一确定。\n" +
      "- `privForm`：ML-DSA / ML-KEM PKCS#8 编码形态，默认推荐 `seed`（`[0] IMPLICIT`，体积最小），也支持 `expanded` 与 `both`。\n" +
      "- `verifyConsistency`：默认开启，解析 `both` 形态或含 `[1] publicKey` 的 `OneAsymmetricKey` 时重跑 FIPS 203/204 派生核验。",
    examples: [
      {
        in: RFC9909_SLH128S_PEM,
        param: "action=parse, algorithm=auto",
        out: "SLH-DSA-SHA2-128s",
        desc: "解析 RFC 9909 附录 C.2 官方 `SLH-DSA-SHA2-128s` PKCS#8 PEM 向量（OID `2.16.840.1.101.3.4.3.20`，64 B 原始私钥）",
        run: { dir: "run", params: { action: "parse", algorithm: "auto", privForm: "seed", verifyConsistency: true }, match: "contains" },
      },
      {
        in: "00".repeat(32),
        param: "action=encodePkcs8, algorithm=ML-DSA-44, privForm=seed",
        out: "3034020100300b060960864801650304031104228020",
        desc: "将 32 B 全零测试种子编码为 RFC 9881 `ML-DSA-44` `seed [0]`（tag `0x80`）PKCS#8 DER/PEM（54 B，与 OpenSSL 3.6.1 逐字节一致）",
        run: { dir: "run", params: { action: "encodePkcs8", algorithm: "ML-DSA-44", privForm: "seed", verifyConsistency: true }, match: "contains" },
      },
      {
        in: "00".repeat(64),
        param: "action=encodePkcs8, algorithm=ML-KEM-768, privForm=seed",
        out: "3054020100300b060960864801650304040204428040",
        desc: "将 64 B 测试种子编码为 RFC 9935 `ML-KEM-768` `seed [0]` PKCS#8 DER/PEM（86 B）",
        run: { dir: "run", params: { action: "encodePkcs8", algorithm: "ML-KEM-768", privForm: "seed", verifyConsistency: true }, match: "contains" },
      },
    ],
    tips: [
      "RFC 9881、RFC 9909、RFC 9935 与 RFC 10073 均要求 `AlgorithmIdentifier.parameters` **完全省略**；若旧工具写入了 `05 00`（`NULL`），本校验器会按规范显式拒绝。",
      "SLH-DSA（RFC 9909）没有 `seed [0]` 内层 CHOICE 包装，64/96/128 B 原始私钥直接放入 PKCS#8 `OCTET STRING` 中，且支持输入 $3n$ 字节种子自动派生 `PK.root`。",
      "严禁将生产私钥粘贴到不可信环境；本工具纯本地计算、零外发，且不调用随机数。",
    ],
    aka: [
      "RFC 9881", "RFC 9909", "RFC 9935", "RFC 10073",
      "ML-DSA X.509 OID", "SLH-DSA X.509 OID", "ML-KEM PKIX OID", "Composite ML-DSA X.509",
      "PQC SPKI PKCS#8", "OneAsymmetricKey PQC", "ML-DSA seed expanded both", "SLH-DSA PKCS#8 DER",
      "后量子 X.509 密钥编码", "后量子 PKCS#8 解析",
    ],
  },

  pqcCmsRfc: {
    what: "解析并合规校验 CMS（Cryptographic Message Syntax）中的后量子签名与密钥封装结构：RFC 9882（ML-DSA `SignedData`/`SignerInfo`）、RFC 9936 + RFC 9629（ML-KEM `KEMRecipientInfo` 与 `CMSORIforKEMOtherInfo`）以及 RFC 10082（Composite ML-DSA CMS `SignerInfo`）。",
    principle:
      "CMS / S/MIME 向后量子迁移依赖三项核心 IETF 规范协同：\n\n" +
      "- **RFC 9882（2025-10，ML-DSA in CMS）**：纯 ML-DSA 签名直接作用于消息或 DER 编码的 `signedAttrs`。`SignerInfo.signatureAlgorithm` 为 `2.16.840.1.101.3.4.3.17..19`（无参数），签名长度必须严格等于 $2420 / 3309 / 4627$ B。存在 `signedAttrs` 时，`digestAlgorithm` 碰撞强度须不低于对应安全档（ML-DSA-44 $\\ge 128$ bit、ML-DSA-65 $\\ge 192$ bit、ML-DSA-87 $\\ge 256$ bit，禁止 MD5/SHA-1）；无 `signedAttrs` 时发送方须填 `id-sha512`（`2.16.840.1.101.3.4.2.3`）以确保互操作。\n" +
      "- **RFC 9936（2026-03，ML-KEM in CMS）与 RFC 9629（2024-08）**：通过 CMS `OtherRecipientInfo`（tag `[4]` `0xA4`）引入 **`id-ori-kem`**（权威 OID 为 **`1.2.840.113549.1.9.16.13.3`**，注意 `1.2.840.113549.1.9.16.3.18` 是 RFC 8103 `id-alg-AEADChaCha20Poly1305` 内容加密 OID，不可误作 `oriType`）。`KEMRecipientInfo` 要求 `version = 0`、`kem` 为 ML-KEM OID（无参数）、`kemct` 长度严格为 $768/1088/1568$ B、`kdf` 必支持 `id-alg-hkdf-with-sha256`（`1.2.840.113549.1.9.16.3.28`，无参数）、`wrap` 为 AES-KW（`id-aes128-wrap` / `id-aes256-wrap`），并以 `CMSORIforKEMOtherInfo` 的 DER 字节作为 HKDF `info` 上下文。\n" +
      "- **RFC 10082（2026-11，Composite ML-DSA in CMS）**：采用 RFC 10073 全部 18 个复合 OID（`1.3.6.1.5.5.7.6.37..54`），强制按 Table 1 匹配 `digestAlgorithm`（`SHA-256` / `SHA-512` / `SHAKE256`，无参数），将 `signature` 拆分为 $\\mathrm{mldsaSig} \\parallel \\mathrm{tradSig}$ 并校验传统签名长度或 ECDSA DER 结构。",
    formulas: [
      {
        tex: "\\mathrm{KEMRecipientInfo} = \\mathrm{SEQ}\\{0,\\; \\mathrm{rid},\\; \\mathrm{kem},\\; \\mathrm{kemct},\\; \\mathrm{kdf},\\; L_{\\mathrm{KEK}},\\; [0]\\,\\mathrm{ukm}^?,\\; \\mathrm{wrap},\\; \\mathrm{encKey}\\}",
        caption: "RFC 9629 / RFC 9936 CMS KEMRecipientInfo 完整 ASN.1 结构",
      },
      {
        tex: "\\mathrm{KEK} = \\mathrm{HKDF\\text{-}Expand}(\\mathrm{HKDF\\text{-}Extract}(\\varepsilon,\\; \\mathrm{ss}_{\\mathrm{ML\\text{-}KEM}}),\\; \\mathrm{DER}(\\mathrm{CMSORIforKEMOtherInfo}),\\; L_{\\mathrm{KEK}})",
        caption: "RFC 9936 基于共享密钥与 CMSORIforKEMOtherInfo 上下文绑定派生 KEK",
      },
    ],
    usage:
      "- `mode`：默认 `auto` 自动区分 `SignedData`/`SignerInfo` 与 `EnvelopedData`/`OtherRecipientInfo`/`KEMRecipientInfo`，也可显式锁定 `signedData` 或 `kemRecipientInfo`。\n" +
      "- `strictInterop`：开启后对无 `signedAttrs` 但未填写 `id-sha512` 的 RFC 9882 `SignerInfo` 直接报错（默认输出合规告警）。\n" +
      "- 支持粘贴 PEM、DER 十六进制、Base64 或直接传入 `.p7s` / `.p7m` / `.der` 文件字节。",
    examples: [
      {
        in: RFC9936_KEMRI512_HEX,
        param: "mode=kemRecipientInfo",
        out: "1.2.840.113549.1.9.16.13.3",
        desc: "解析 RFC 9936 / RFC 9629 `ML-KEM-512` `OtherRecipientInfo(KEMRecipientInfo)` 并导出 `CMSORIforKEMOtherInfo` DER",
        run: { dir: "run", params: { mode: "kemRecipientInfo", strictInterop: false }, match: "contains" },
      },
      {
        in: RFC9882_CMS_MLDSA44_HEX,
        param: "mode=signedData",
        out: "ML-DSA-44",
        desc: "解析并校验 RFC 9882 `CMS SignedData`（`ML-DSA-44`，2420 B 签名，`id-sha512` 互操作摘要）",
        run: { dir: "run", params: { mode: "signedData", strictInterop: true }, match: "contains" },
      },
      {
        in: RFC10082_CMS_COMP44_HEX,
        param: "mode=signedData",
        out: "id-MLDSA44-Ed25519-SHA512",
        desc: "解析并校验 RFC 10082 复合签名 `CMS SignedData`（`1.3.6.1.5.5.7.6.39`，`2420 B ML-DSA-44 || 64 B Ed25519`）",
        run: { dir: "run", params: { mode: "signedData", strictInterop: false }, match: "contains" },
      },
    ],
    tips: [
      "`id-ori-kem` 的 IANA 正式 OID 为 `1.2.840.113549.1.9.16.13.3`（RFC 9629 §4）；若报文误将 `1.2.840.113549.1.9.16.3.18`（ChaCha20-Poly1305）填入 `oriType`，本工具会直接指出 OID 错配并拒绝。",
      "RFC 9936 要求 `ML-KEM-768` 与 `ML-KEM-1024` 搭配至少 32 B KEK（如 `id-aes256-wrap`），低位宽 `kekLength` 会触发合规拒绝。",
      "本算子聚焦于 CMS 线格式结构与参数合规审计，不替代完整证书链信任锚验证。",
    ],
    aka: [
      "RFC 9882", "RFC 9936", "RFC 9629", "RFC 10082",
      "CMS ML-DSA", "CMS KEMRecipientInfo", "id-ori-kem", "CMSORIforKEMOtherInfo",
      "Composite ML-DSA CMS", "S/MIME PQC", "CMS SignedData ML-DSA", "CMS EnvelopedData ML-KEM",
      "后量子 CMS 解析", "后量子数字信封",
    ],
  },

  pqcTlsSshWireRfc: {
    what: "解析并校验 TLS 1.3 后量子混合密钥交换 `KeyShare` 线结构（RFC 10024）以及 OpenSSH 后量子混合 KEX 报文（RFC 10042 ML-KEM 混合族与 RFC 9941 `sntrup761x25519-sha512`）。",
    principle:
      "TLS 1.3 与 OpenSSH 的 PQ/T 混合密钥交换均通过定长拼接组合经典与后量子分量，但**拼接顺序存在极易混淆的协议差异**：\n\n" +
      "- **TLS 1.3（RFC 10024，2026-08 + RFC 8446 §4.2.8）**：`KeyShareEntry` 为 `uint16 group || uint16 len || key_exchange`，外层可封装为 `KeyShareClientHello`（`uint16 list_len || entries`）或 TLS 扩展 `0x0033`（`key_share`）。\n" +
      "  - `X25519MLKEM768`（`0x11EC`）：**ML-KEM-768 在前**，X25519 在后（客户端 $1184 + 32 = 1216$ B，服务端 $1088 + 32 = 1120$ B）。\n" +
      "  - `SecP256r1MLKEM768`（`0x11EB`）：**SecP256r1 在前**（65 B `0x04` 非压缩点），ML-KEM-768 在后（客户端 $65 + 1184 = 1249$ B，服务端 $65 + 1088 = 1153$ B）。\n" +
      "  - `SecP384r1MLKEM1024`（`0x11ED`）：**SecP384r1 在前**（97 B `0x04` 非压缩点），ML-KEM-1024 在后（客户端与服务端均为 $97 + 1568 = 1665$ B）。\n" +
      "- **OpenSSH PQ Hybrid KEX（RFC 10042，2026-08；RFC 9941，2026-04）**：使用 SSH 消息号 `30`（`SSH_MSG_KEX_HYBRID_INIT` / `SSH_MSG_KEX_ECDH_INIT`）与 `31`（`REPLY`），后跟大端 4 字节长度前缀 `string`；**全部 4 种方法一律把后量子分量放在前面**：\n" +
      "  - `mlkem768x25519-sha256`：$1184 + 32 = 1216$ B / $1088 + 32 = 1120$ B；\n" +
      "  - `mlkem768nistp256-sha256`：$1184 + 65 = 1249$ B / $1088 + 65 = 1153$ B（与 TLS `SecP256r1MLKEM768` **顺序相反**）；\n" +
      "  - `mlkem1024nistp384-sha384`：$1568 + 97 = 1665$ B / $1568 + 97 = 1665$ B（与 TLS `SecP384r1MLKEM1024` **顺序相反**）；\n" +
      "  - `sntrup761x25519-sha512`（RFC 9941）：$1158 + 32 = 1190$ B / $1039 + 32 = 1071$ B。",
    formulas: [
      {
        tex: "\\mathrm{KeyShareEntry} = \\mathrm{uint16}(\\mathrm{group}) \\parallel \\mathrm{uint16}(L) \\parallel \\mathrm{key\\_exchange}[L],\\quad \\mathrm{group} \\in \\{\\mathrm{0x11EB},\\mathrm{0x11EC},\\mathrm{0x11ED}\\}",
        caption: "RFC 8446 / RFC 10024 TLS 1.3 混合 KeyShareEntry 线格式",
      },
      {
        tex: "\\mathrm{SSH\\;C\\_INIT} = \\mathrm{C\\_PK}_2\\;(\\mathrm{PQ}) \\parallel \\mathrm{C\\_PK}_1\\;(\\mathrm{EC}),\\qquad \\mathrm{SSH\\;S\\_REPLY} = \\mathrm{S\\_CT}_2\\;(\\mathrm{PQ}) \\parallel \\mathrm{S\\_PK}_1\\;(\\mathrm{EC})",
        caption: "RFC 10042 / RFC 9941 OpenSSH 混合 KEX 载荷统一顺序（PQ 在前、经典在后）",
      },
    ],
    usage:
      "- `protocol`：选择 `tls13`（RFC 10024）或 `openssh`（RFC 10042 / RFC 9941）。\n" +
      "- `framing`（仅 TLS 1.3）：默认 `auto` 自动识别 `KeyShareEntry`、`KeyShareClientHello` 或 `0x0033` TLS 扩展包，也可显式固定。\n" +
      "- `sshMethod`（仅 OpenSSH）：默认 `auto` 按 `C_INIT`/`S_REPLY` 精确字节长度自动识别，支持显式指定 4 种算法之一。\n" +
      "- 对所有 ML-KEM 客户端公钥分量自动执行 FIPS 203 §7.2 模数检查（$c_i < 3329$），对 NIST 曲线点强制检查 `0x04` 非压缩前缀。",
    examples: [
      {
        in: RFC10024_TLS_X25519MLKEM768_SRV_HEX,
        param: "protocol=tls13, framing=entry",
        out: "X25519MLKEM768 (0x11EC)",
        desc: "解析 RFC 10024 TLS 1.3 `X25519MLKEM768` (`0x11EC`) 服务端 `KeyShareEntry`（`1088 B ML-KEM-768 ct || 32 B X25519`）",
        run: { dir: "run", params: { protocol: "tls13", framing: "entry", sshMethod: "auto" }, match: "contains" },
      },
      {
        in: RFC9941_SSH_SNTRUP761_INIT_HEX,
        param: "protocol=openssh, sshMethod=sntrup761x25519-sha512",
        out: "sntrup761x25519-sha512",
        desc: "解析 RFC 9941 OpenSSH `SSH_MSG_KEX_ECDH_INIT` (30) 报文（`1158 B sntrup761 pk || 32 B X25519`）",
        run: { dir: "run", params: { protocol: "openssh", framing: "auto", sshMethod: "sntrup761x25519-sha512" }, match: "contains" },
      },
    ],
    tips: [
      "排错时务必留意：`SecP256r1MLKEM768` 在 TLS 1.3 中是 **P-256 在前**，而 `mlkem768nistp256-sha256` 在 OpenSSH RFC 10042 中是 **ML-KEM-768 在前**，切勿直接混用切片偏移。",
      "若在抓包解析中遇到 `SecP384r1MLKEM1024` 裸 `KeyShareEntry`（客户端与服务端同为 1665 B），建议连同 `ClientHello` / `key_share` 扩展外层一起粘贴以消除角色歧义。",
      "需要实际执行 RFC 10024 混合封装/解封装密钥运算时，请配合使用同分类下的 `tlsHybridKemKeyGen` / `tlsHybridKemEncaps` / `tlsHybridKemDecaps`。",
    ],
    aka: [
      "RFC 10024", "RFC 10042", "RFC 9941", "X25519MLKEM768",
      "SecP256r1MLKEM768", "SecP384r1MLKEM1024", "0x11EC", "0x11EB",
      "mlkem768x25519-sha256", "sntrup761x25519-sha512", "TLS 1.3 KeyShare PQC", "OpenSSH PQ KEX",
      "SSH_MSG_KEX_HYBRID_INIT", "后量子混合密钥交换线格式",
    ],
  },

  pqcJoseCoseRfc: {
    what: "按 RFC 9964（2026-05）解析、校验并无损互转 ML-DSA-44/65/87 的 JOSE（JWK `kty=\"AKP\"` / JWS Compact 与 Protected Header）与 COSE（CBOR `COSE_Key` `kty=7` / `COSE_Sign1` Tag 18）结构，含 RFC 7638 JWK Thumbprint 与可选 FIPS 204 真验签。",
    principle:
      "RFC 9964 为后量子签名 ML-DSA 定义了统一的算法绑定密钥对类型 **AKP（Algorithm Key Pair）**，消除传统 `RSA`/`EC` 键型不适配问题：\n\n" +
      "- **JOSE JWK（JSON）**：要求 `\"kty\": \"AKP\"`、`\"alg\"` 取值严格区分大小写（`\"ML-DSA-44\"` / `\"ML-DSA-65\"` / `\"ML-DSA-87\"`）、`\"pub\"` 为无填充 base64url 编码的原始公钥（$1312 / 1952 / 2592$ B）。若含私钥 `\"priv\"`，**RFC 9964 强制仅允许 32 字节种子 $\\xi$**（严禁放入 2560/4032/4896 B 展开私钥），解析时会重跑 `ML-DSA.KeyGen` 核验 `priv` 与 `pub` 派生一致。\n" +
      "- **RFC 7638 / RFC 9964 §6 JWK Thumbprint**：仅取按字典序排列的 3 个必需成员 `{\"alg\":\"...\",\"kty\":\"AKP\",\"pub\":\"...\"}` 做紧凑 UTF-8 序列化并计算 $\\mathrm{Base64url}(\\mathrm{SHA\\text{-}256}(\\cdot))$。\n" +
      "- **COSE_Key（RFC 9052 + RFC 9964，确定性 CBOR Map）**：标签映射为 `1`（`kty`）$= 7$（`AKP`）、`3`（`alg`）$\\in \\{-48, -49, -50\\}$ 分别对应 `ML-DSA-44/65/87`、`-1`（`pub`）为公钥字节串、`-2`（`priv`）仅允许 32 B 种子字节串。\n" +
      "- **JWS 与 `COSE_Sign1`**：校验无填充 base64url（及 RFC 7797 `\"b64\": false` 必须声明 `\"crit\": [\"b64\"]`）、CBOR Tag `18` 四元组与精确签名长度（$2420 / 3309 / 4627$ B）；填入 `verifyPubHex` 后可按 RFC 7515 / RFC 9052 `Sig_structure` 直接执行 FIPS 204 真验签。",
    formulas: [
      {
        tex: "\\mathrm{Thumbprint}_{\\mathrm{AKP}} = \\mathrm{Base64url}\\!\\left(\\mathrm{SHA\\text{-}256}\\!\\left(\\text{{\"alg\":}a\\text{,\"kty\":\"AKP\",\"pub\":}p\\text{\\}}}\\right)\\right)",
        caption: "RFC 9964 §6 / RFC 7638 AKP JWK Thumbprint 规范计算式",
      },
      {
        tex: "\\mathrm{COSE\\_Key}:\\; \\{1 \\mapsto 7,\\; 3 \\mapsto -48/-49/-50,\\; -1 \\mapsto \\mathrm{pk},\\; -2 \\mapsto \\xi_{32\\mathrm{B}}\\},\\quad \\mathrm{Sig\\_structure} = [\\text{\"Signature1\"},\\; h_p,\\; \\mathrm{aad},\\; m]",
        caption: "RFC 9964 COSE_Key 整数标签映射与 RFC 9052 COSE_Sign1 待签结构",
      },
    ],
    usage:
      "- `mode`：默认 `auto` 自动识别 JWK JSON、JWS Compact/Protected Header、CBOR `COSE_Key` 或 `COSE_Sign1`；选择 `jwkToCose` / `coseToJwk` 可在 JOSE JWK 与确定性 CBOR `COSE_Key` 之间无损双向互转。\n" +
      "- `verifyPubHex`：可选 1312/1952/2592 B 原始公钥 hex；填入后在解析 JWS Compact 或 `COSE_Sign1` 时同步执行真实 FIPS 204 ML-DSA 验签。",
    examples: [
      {
        in: RFC9964_JWK44_JSON,
        param: "mode=jwk",
        out: "T4xl70S7MT6Zeq6r9V9fPJGVn76wfnXJ21-gyo0Gu6o",
        desc: "解析 RFC 9964 官方全零种子 `ML-DSA-44` JWK（`kty=\"AKP\"`），校验证书种子↔公钥一致性并复现标准 Thumbprint",
        run: { dir: "run", params: { mode: "jwk", verifyPubHex: "" }, match: "contains" },
      },
      {
        in: "{\"alg\":\"ML-DSA-65\",\"typ\":\"JWT\"}",
        param: "mode=jws",
        out: "ML-DSA-65",
        desc: "校验 RFC 9964 JWS Protected Header（`ML-DSA-65`，期望签名长度 3309 B）",
        run: { dir: "run", params: { mode: "jws", verifyPubHex: "" }, match: "contains" },
      },
      {
        in: RFC9964_JWK44_JSON,
        param: "mode=jwkToCose",
        out: "a5010702582b",
        desc: "将 RFC 9964 `ML-DSA-44` JWK 无损转换为确定性 CBOR `COSE_Key`（`kty=7`, `alg=-48`）",
        run: { dir: "run", params: { mode: "jwkToCose", verifyPubHex: "" }, match: "contains" },
      },
    ],
    tips: [
      "RFC 9964 明确禁止在 JWK `priv` 或 COSE_Key `-2` 中存入 FIPS 204 展开私钥（2560/4032/4896 B）；遇到展开私钥时本工具会显式报错拒绝。",
      "JWK 与 JWS 中的 base64url 字符串严禁带 `=` 填充或标准 base64 的 `+`/`/` 字符，且末尾多余非零填充位会被按 RFC 4648 §3.5 严格拦截。",
      "若 JWS 使用 RFC 7797 无编码载荷（`\"b64\": false`），必须在头部同时声明 `\"crit\": [\"b64\"]`，否则会被拒绝。",
    ],
    aka: [
      "RFC 9964", "JOSE ML-DSA", "COSE ML-DSA", "AKP JWK",
      "kty AKP", "COSE_Key kty 7", "COSE alg -48 -49 -50", "JWS ML-DSA-44",
      "COSE_Sign1 ML-DSA", "JWK Thumbprint AKP", "JWT 后量子签名", "CBOR PQC 密钥",
      "后量子 JOSE COSE", "ML-DSA JWK 转换",
    ],
  },
};
