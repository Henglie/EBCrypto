/*
 * edu-pki-cms-rfc3161.js — RFC 3161 / X.509 证书合规与签发替换 / CMS PKCS#7 构建科普卡片。
 */

const TS_REQ_HEX = "30490201013031300d06096086480165030402010500042089a222db47ff7279d51147535404e196c1e70cd21f119139ec27c4990281900406042a030401020819d83174851fa4530101ff";
const TS_RESP_SM2_B64 = "MIID8zADAgEAMIID6gYJKoZIhvcNAQcCoIID2zCCA9cCAQMxDjAMBggqgRzPVQGDEQUAMHcGCyqGSIb3DQEJEAEEoGgEZjBkAgEBBgoqgRzPVQYBBAIBMDAwDAYIKoEcz1UBgxEFAAQg+s1U6UMUclrLrKir1tfHsvm1oqmdt+GeXbF6A82B2pICAxAgMBgPMjAyNjEyMDUxMjAwMDBaMAMCAQEBAf8CA0JCQqCCAa4wggGqMIIBT6ADAgECAhQ7MpdVu+Dreo4pYz6qRSmZCgqASDAKBggqgRzPVQGDdTAoMRkwFwYDVQQDDBBFQkNyeXB0byBTTTIgVFNBMQswCQYDVQQGEwJDTjAeFw0yNjEyMDUwOTE4MDlaFw0yNzEyMDUwOTE4MDlaMCgxGTAXBgNVBAMMEEVCQ3J5cHRvIFNNMiBUU0ExCzAJBgNVBAYTAkNOMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEa2d3Xi3X7TQfRoLa9JkdGoJ657w27+5dwd606qApwa+tBcU24u4FZJB9aNw2V527s4jRJNf3ZPSDorMjtwx2YaNXMFUwDAYDVR0TAQH/BAIwADAOBgNVHQ8BAf8EBAMCB4AwFgYDVR0lAQH/BAwwCgYIKwYBBQUHAwgwHQYDVR0OBBYEFARAJOB7bqOsuitQq3yy68d/vG5YMAoGCCqBHM9VAYN1A0kAMEYCIQDmKVBgG4MWhXwMbiGskKWT+dL0Ko5+xgJKoVwWjgg82AIhAIo9YAHy9aBw12zHISRR1HGwh7/71GA0VUlzQ3eTFs/KMYIBlTCCAZECAQEwQDAoMRkwFwYDVQQDDBBFQkNyeXB0byBTTTIgVFNBMQswCQYDVQQGEwJDTgIUOzKXVbvg63qOKWM+qkUpmQoKgEgwDAYIKoEcz1UBgxEFAKCB5jAaBgkqhkiG9w0BCQMxDQYLKoZIhvcNAQkQAQQwHAYJKoZIhvcNAQkFMQ8XDTI2MTIwNTA5MTgxMFowLwYJKoZIhvcNAQkEMSIEIG2X1XaTuF29sSwdhpDgwYs9C+GkFPBpHZes5qMHiPy1MHkGCSqGSIb3DQEJDzFsMGowCwYJYIZIAWUDBAEqMAsGCWCGSAFlAwQBFjALBglghkgBZQMEAQIwCgYIKoZIhvcNAwcwDgYIKoZIhvcNAwICAgCAMA0GCCqGSIb3DQMCAgFAMAcGBSsOAwIHMA0GCCqGSIb3DQMCAgEoMAoGCCqBHM9VAYN1BEcwRQIgRw7I+I9fEFZia4aLryna5BSMKfcFMV+Ey7CNQ638N/ICIQClaWSSIJVq3B+cHY/Xr1MUoGNEzUwF2zWIUDQDpNUW2Q==";
const TS_MSG = "EBCrypto RFC 3161 & GM/T 0033 timestamp interop payload\n";

const P256_CERT_PEM = [
  "-----BEGIN CERTIFICATE-----",
  "MIIBpzCCAU2gAwIBAgIUbI7Qzm33rVswGEpxKa4BNpWCIfwwCgYIKoZIzj0EAwIw",
  "ITESMBAGA1UEAwwJUDI1NiBUZXN0MQswCQYDVQQGEwJDTjAeFw0yNjEyMDUwOTE4",
  "MDhaFw0yNzEyMDUwOTE4MDhaMCExEjAQBgNVBAMMCVAyNTYgVGVzdDELMAkGA1UE",
  "BhMCQ04wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAT3+I6UgnQIdN3cqlHb8FuM",
  "Rk1Mhj/80OsFtsIMJMrhK7LDgM1DN6Z16XqZ315nJng7ngh4mSblLF84KleWuv46",
  "o2MwYTAPBgNVHRMBAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBBjAdBgNVHQ4EFgQU",
  "7IOUCrbHXSLZ8PcwgzmFGsvYb80wHwYDVR0jBBgwFoAU7IOUCrbHXSLZ8PcwgzmF",
  "GsvYb80wCgYIKoZIzj0EAwIDSAAwRQIhAKchW0ceYtAhvFjvHu6zuluU2a69cXXO",
  "/xI+fSciOFHnAiAMEHX3ahw1UNmhKqEq3VdlHoDFwXwaKoBzeFQo2aWCaQ==",
  "-----END CERTIFICATE-----",
].join("\n");

const BAD_CA_PEM = [
  "-----BEGIN CERTIFICATE-----",
  "MIIDJDCCAgygAwIBAgIUfK4e8dJ6vggA0G/RarBVMOFTvrowDQYJKoZIhvcNAQEL",
  "BQAwKjEbMBkGA1UEAwwSQmFkQ0FOb0tleUNlcnRTaWduMQswCQYDVQQGEwJDTjAe",
  "Fw0yNjEyMDUwOTE4MDlaFw0yNzEyMDUwOTE4MDlaMCoxGzAZBgNVBAMMEkJhZENB",
  "Tm9LZXlDZXJ0U2lnbjELMAkGA1UEBhMCQ04wggEiMA0GCSqGSIb3DQEBAQUAA4IB",
  "DwAwggEKAoIBAQCqCBXXh88p7Ob0yPdvkXOnoUJWtzqcPI/mjJ6VZdYpmXE505AK",
  "xYgoJGfpzrRw2kJSDgXV2MvAiyFCB7OfFWoHwSOAfXI44YxiPDO9jEiMJkq960Ne",
  "60H8uI9E+j29FFSVQLSUWldkpCtlM5WSW5ZSi7iBxaARc/BiyAN/Wcipt1JAdfiS",
  "fc+UjVLOtgLX4qZiIRs9SDbwvd/wtQxMmQ/MQo9P+28SQpm3niZk0voqONKlVz5y",
  "x9sVGU/TZLCvypHu0wNcwpk6KXOfIQSFkOx6a9IaE1aUDjXdYnZdHVx9i3eIMDuR",
  "l1oW7zV1QyYdUfpHK6kD6fBPgsxu501bm40jAgMBAAGjQjBAMA8GA1UdEwEB/wQF",
  "MAMBAf8wDgYDVR0PAQH/BAQDAgeAMB0GA1UdDgQWBBSf+CrCMTrL2lqzMg7ngVc/",
  "0SnINDANBgkqhkiG9w0BAQsFAAOCAQEAZWT6+J5wWQiTgW3wdlM9UvWy/kfGA4a/",
  "IiHxMBHo5cMXYbfq76HhpbfaRYyhvSeQA0MOiIJcRamxW3eTKs+y9tFXLdFDpzX2",
  "ThU5iJqCJIfN4iZOyJRyVwAXW6nplJAyXm4DNhYUVCMh3981TohoAgX9NUeFxWb7",
  "lGblCWAVDZtEvvonWrxPSLxic3OBq6AdHsv3YmGTO5Hp9b0itfp7JxL7cvc6aqY1",
  "v0MF9BPY2m9+QqagiT+8XNfsYcLbu5xEl4a3HP0xD37Hqmv5BLB2tuLV+F/syBLQ",
  "cl+iRrkUGzqNJ9gmUKxUqdz7bbFEc+07T9Y4wqarDy/MVuI+Uz8w+w==",
  "-----END CERTIFICATE-----",
].join("\n");

const ENC_SM4_B64 = "MH8GCSqGSIb3DQEHBqByMHACAQAwawYJKoZIhvcNAQcBMBwGCCqBHM9VAWgCBBC30obMEXjtg/K+3i0STUtagEApvxjJtg+YQcOgFvPka0q7Fs/2/kyLrsgEkSAcJgUvNLyuCtaqlxY+3soNBoi8sqfixk/BL10cEz1KsU7ERXCC";

export default {
  timestampTokenParse: {
    what: "RFC 3161 / GM/T 0033-2014 时间戳请求（TSQ）与响应/令牌（TSR / TimeStampToken / TSTInfo）离线解析与验签工具。",
    principle:
      "时间戳协议通过可信第三方时间戳权威（TSA）对文档摘要签发不可否认的时间绑定凭证，核心标准为 RFC 3161（通用 PKI）与 GM/T 0033-2014（国密 SM3+SM2）：\n\n" +
      "- **TimeStampReq (TSQ)**：包含协议版本 `v1`、`MessageImprint(hashAlgorithm, hashedMessage)`、可选策略 OID `reqPolicy`、防重放随机数 `nonce`、是否内嵌证书 `certReq` 及扩展项。\n" +
      "- **TimeStampResp (TSR)**：由 `PKIStatusInfo`（状态码 `0=granted`..`5=revocationNotification`、`statusString`、`failInfo` 位标志）与可选 `timeStampToken`（CMS `SignedData`，`eContentType = 1.2.840.113549.1.9.16.1.4` `id-ct-TSTInfo`）组成。\n" +
      "- **验签与原文核对**：内部复用 CMS SignedData 验签内核校验 `SignedData` 对 `TSTInfo` 原始 DER 切片及 `signedAttrs` 的 RSA / ECDSA / SM2-with-SM3 签名，查验 TSA 证书的 `id-kp-timeStamping` 扩展密钥用法，并在提供原始数据时重算 `MessageImprint` 摘要逐字节核对。",
    usage: "粘贴或拖入 `.tsq` / `.tsr` / DER Hex / Base64 / PEM 格式的时间戳报文；如需核对原文，可在参数 `data` 填入原文并选定编码，缺内嵌证书时可在 `tsaCert` 补充 TSA 证书 PEM。",
    examples: [
      {
        in: TS_REQ_HEX,
        param: "data=<原文>; dataEnc=utf8; verifySig=true",
        out: "MATCH ✓ (SHA-256",
        desc: "解析 OpenSSL 生成的 RFC 3161 SHA-256 TimeStampReq 并核对原文 MessageImprint",
        run: { dir: "run", params: { data: TS_MSG, dataEnc: "utf8", verifySig: true }, match: "contains" },
      },
      {
        in: TS_RESP_SM2_B64,
        param: "data=<原文>; verifySig=true",
        out: "总体结论        : PASS",
        desc: "解析并验证 GM/T 0033-2014 SM2-with-SM3 TimeStampResp（含 TSTInfo 验签与原文 SM3 摘要核对）",
        run: { dir: "run", params: { data: TS_MSG, dataEnc: "utf8", verifySig: true }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{MessageImprint} = \\bigl(\\mathrm{HashAlgOID},\\; H(\\mathrm{Data})\\bigr)",
        caption: "RFC 3161 §2.4.1 / GM/T 0033-2014 原文摘要绑定结构（H 可取 SHA-256 / SHA-384 / SHA-512 / SM3 等）",
      },
      {
        tex: "\\mathrm{TimeStampToken} = \\mathrm{ContentInfo}\\bigl(\\mathrm{id\\text{-}signedData},\\; \\mathrm{Sign}_{\\mathrm{TSA}}(\\mathrm{DER}(\\mathrm{TSTInfo}))\\bigr)",
        caption: "时间戳令牌以 CMS SignedData 封装 TSTInfo 与 TSA 签章，t_genTime 记录 UTC 授权时刻",
      },
    ],
    tips: [
      "TSA 签名证书依据 RFC 3161 §2.3 必须包含扩展密钥用法 `id-kp-timeStamping`（`1.3.6.1.5.5.7.3.8`）且推荐设为 `critical`。",
      "被 TSA 拒绝的 `TimeStampResp`（`status >= 2`）不含 `timeStampToken`，工具会清晰展示 `statusString` 与 `failInfo` 位而不报错崩溃。",
    ],
    aka: [
      "RFC 3161",
      "GM/T 0033-2014",
      "时间戳解析",
      "时间戳验签",
      "TSQ 解析",
      "TSR 解析",
      "TimeStampReq",
      "TimeStampResp",
      "TimeStampToken",
      "TSTInfo",
      "MessageImprint",
      "PKIStatusInfo",
      "timestampTokenParse",
    ],
  },

  certComplianceCheck: {
    what: "依据 RFC 5280 与 GM/T 0015-2021 的 X.509 数字证书结构化合规审计工具（PASS / WARN / FAIL）。",
    principle:
      "对 X.509 证书依次审计 9 项标准基线：\n\n" +
      "- **基础结构与序列号**：强制 X.509 `v3`，禁止显式 v1；序列号须为正整数且 DER 编码长度不超过 20 字节（RFC 5280 §4.1.2.2）。\n" +
      "- **算法强度与一致性**：比对 `tbsCertificate.signature` 与外层 `signatureAlgorithm` 逐字节一致，拒绝 MD2/MD4/MD5/SHA-1 等已破损摘要算法，识别 `sm2-with-SM3`（`1.2.156.10197.1.501`）、`Ed25519` 及 SHA-256+；校验 RSA 模数 $\\ge 2048$ 位、SM2 `sm2p256v1`、ECDSA 曲线 $\\ge 256$ 位（拒绝 P-192/P-224）。\n" +
      "- **扩展语义与链验证**：校验 `BasicConstraints` `cA` 与 `KeyUsage`（特别是 CA 证书 `BasicConstraints=TRUE` 却缺少 `keyCertSign` 或非 CA 证书误置 `keyCertSign`）、`SKI/AKI`、`SAN/CRLDP/AIA`，并可选调用 X.509 链验签核对自签名或上级链签名。",
    usage: "粘贴或上传证书 PEM / DER Hex / Base64；检查历史或未来有效期可在 `at` 指定 ISO 时间，检查完整信任链请在 `issuerChain` 填入上级 CA PEM。",
    examples: [
      {
        in: P256_CERT_PEM,
        param: "profile=auto; at=2026-12-06T00:00:00Z",
        out: "总体结论  : PASS",
        desc: "审计合规自签 ECDSA P-256 v3 CA 证书（全部 9 项通过）",
        run: { dir: "run", params: { profile: "auto", at: "2026-12-06T00:00:00Z" }, match: "contains" },
      },
      {
        in: BAD_CA_PEM,
        param: "profile=auto; at=2026-12-06T00:00:00Z",
        out: "[FAIL] BasicConstraints 与 KeyUsage 一致性",
        desc: "检出 BasicConstraints CA=TRUE 但 KeyUsage 缺少 keyCertSign 的违规 CA 证书",
        run: { dir: "run", params: { profile: "auto", at: "2026-12-06T00:00:00Z" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\text{Serial} \\in \\mathbb{Z}^+,\\quad 1 \\le |\\mathrm{DER}(\\mathrm{Serial})| \\le 20,\\quad \\mathrm{RSA\\ bits} \\ge 2048,\\quad \\mathrm{EC\\ bits} \\ge 256",
        caption: "RFC 5280 §4.1.2.2 与现代密码强度下限约束",
      },
      {
        tex: "\\mathrm{BC}.cA = \\mathrm{true} \\implies \\mathrm{BC}.\\mathrm{critical} = \\mathrm{true} \\land \\mathrm{keyCertSign} \\in \\mathrm{KeyUsage}",
        caption: "RFC 5280 §4.2.1.9 / §4.2.1.3 CA 证书密钥用途一致性条件",
      },
    ],
    tips: [
      "对于服务器 TLS 叶子证书（`rfc5280_server` 或含 `serverAuth` EKU），仅在 Subject CN 写域名而未填 `SAN`（`2.5.29.17`）将被判定为 FAIL。",
      "自签发根证书可不带 `AKI`；若同时存在 `SKI` 与 `AKI`，二者 `keyIdentifier` 必须相等。",
    ],
    aka: [
      "证书合规检查",
      "X.509 合规审计",
      "RFC 5280 检查",
      "GM/T 0015 检查",
      "证书体检",
      "KeyUsage 一致性",
      "BasicConstraints",
      "keyCertSign",
      "RSA-1024 检测",
      "SHA-1 淘汰检查",
      "certComplianceCheck",
      "certificate lint",
    ],
  },

  certIssue: {
    what: "支持国密 SM2 与国际标准（ECDSA P-256/P-384、RSA-2048、Ed25519）的 X.509 v3 证书签发、PKCS#10 CSR 与 PKCS#12 (.p12) 构建工具。",
    principle:
      "全部密钥生成、随机正序列号（16 字节清零符号位）、签名随机数 $k$ 及 PFX 盐/IV 均通过统一随机源 `randSource` 采样：\n\n" +
      "- **PKCS#10 CSR（RFC 2986）**：组装 `CertificationRequestInfo(version=0, subject, subjectPKInfo, attributes)` 并可附带 `extensionRequest` SAN 扩展，对 `CertificationRequestInfo` 原始切片签名生成 CSR PEM。\n" +
      "- **X.509 v3 证书与 PFX 导出**：签发自签 CA 或由外部 CA 签发的叶子/中间证书（支持验证 CSR 自签名 PoP 后再签发），自动生成 RFC 5280 `BasicConstraints`、`KeyUsage`、SHA-1 `SKI`、匹配签发者的 `AKI` 以及可选 `EKU`/`SAN`/`CRLDP`/`AIA`；导出 `.p12` 时使用 PBES2（PBKDF2-HMAC-SHA256 $\\times 2048$ + AES-256-CBC）加密密钥包/证书包，并按 RFC 7292 §4 计算 PKCS#12 KDF + HMAC-SHA256 `macData`。",
    usage: "选择 `mode=csr` 生成请求与密钥对；选择 `mode=sign_cert` 签发自签 CA 或填入 `caCertPem`/`caKeyPem` 签发下级证书（开启 `exportPfx` 可同时下载 `.p12` 文件）。",
    examples: [
      {
        in: "",
        param: "mode=csr; alg=sm2; subject=/CN=demo.ebcrypto.local/O=EBCrypto/C=CN",
        out: "-----BEGIN CERTIFICATE REQUEST-----",
        desc: "使用 randSource 生成 SM2 密钥对并签发 PKCS#10 CSR（可通过 OpenSSL req -verify）",
        run: { dir: "run", params: { mode: "csr", alg: "sm2", subject: "/CN=demo.ebcrypto.local/O=EBCrypto/C=CN" }, match: "contains" },
      },
      {
        in: "",
        param: "mode=sign_cert; alg=ed25519; isCa=true; subject=/CN=DemoEd25519CA/C=CN",
        out: "-----BEGIN CERTIFICATE-----",
        desc: "签发 Ed25519 自签 X.509 v3 CA 根证书",
        run: { dir: "run", params: { mode: "sign_cert", alg: "ed25519", isCa: true, subject: "/CN=DemoEd25519CA/C=CN" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{SKI} = \\mathrm{SHA1}(\\mathrm{SubjectPublicKeyBits}),\\qquad \\mathrm{AKI}.\\mathrm{keyId} = \\mathrm{SKI}_{\\mathrm{Issuer}}",
        caption: "RFC 5280 §4.2.1.2 / §4.2.1.1 主题与颁发者密钥标识符计算约定",
      },
      {
        tex: "\\mathrm{Cert} = \\mathrm{DER}(\\mathrm{tbsCertificate}) \\parallel \\mathrm{SigAlg} \\parallel \\mathrm{Sign}_{d_{\\mathrm{CA}}}(\\mathrm{DER}(\\mathrm{tbsCertificate}))",
        caption: "X.509 v3 证书签发结构；PFX 导出采用 PBES2(AES-256-CBC) + PKCS#12 SHA-256 MAC",
      },
    ],
    tips: [
      "SM2 签名默认使用空用户标识 ID（OpenSSL 3 互操作默认），如对接强制 GM/T 0009 默认标识的系统，可在 `sm2Id` 填入 `1234567812345678`。",
      "生成的私钥、`privKeyPem`、`caKeyPem`、`pfxPassphrase` 及 `.p12` 结果均标记 `sensitive: true`，切勿在公开环境粘贴生产私钥。",
    ],
    aka: [
      "X.509 证书签发",
      "CSR 生成",
      "PKCS#10 生成",
      "PKCS#12 导出",
      "PFX 生成",
      "自签 CA 证书",
      "SM2 证书签发",
      "Ed25519 证书",
      "ECDSA 证书",
      "RSA-2048 证书",
      "certIssue",
      "CA signing",
    ],
  },

  certReplace: {
    what: "X.509 证书公钥替换、单证书重签与整条证书链（Leaf + Intermediate + Root）批量换钥重签工具。",
    principle:
      "在保留证书主体 DN、有效期与业务扩展的同时重构信任签名链：\n\n" +
      "- **`replace_pubkey`**：替换目标叶子证书的 `SubjectPublicKeyInfo`（可输入新公/私钥 PEM 或按指定算法自动由 `randSource` 新生成），使用给定 CA 或自动生成的匹配 CA 重签。\n" +
      "- **`resign_single`**：完全保留原证书的公钥、主体与扩展，仅替换签发者 DN/签名算法并使用新 CA 私钥重新签名。\n" +
      "- **`replace_chain`**：对输入的多证书链自顶向下（Root → Intermediate → Leaf）依次替换密钥并逐级重新签发。\n" +
      "- **`skiAkiMode` 控制**：`auto` 按新公钥重新计算 20 字节 SHA-1 SKI 并使每级 AKI 精确指向新上级 CA 的 SKI；`preserve` 则逐字节原样保留输入证书的 SKI 与 AKI 扩展八位组。",
    usage: "在主输入粘贴待处理的单张证书或完整 PEM 证书链（Leaf+Intermediate+Root），选定 `mode` 与 `skiAkiMode` 后执行，可下载整链 PEM 与新生成的全部私钥 PEM。",
    examples: [
      {
        in: P256_CERT_PEM,
        param: "mode=replace_pubkey; alg=sm2; skiAkiMode=auto",
        out: "skiAkiMode=auto",
        desc: "将证书公钥替换为新生成的 SM2 密钥对并按 auto 策略重算 SKI/AKI 后重签",
        run: { dir: "run", params: { mode: "replace_pubkey", alg: "sm2", skiAkiMode: "auto" }, match: "contains" },
      },
      {
        in: P256_CERT_PEM,
        param: "mode=replace_pubkey; alg=p256; skiAkiMode=preserve",
        out: "skiAkiMode=preserve",
        desc: "替换为新 P-256 密钥但逐字节保留原 SKI/AKI 扩展字节",
        run: { dir: "run", params: { mode: "replace_pubkey", alg: "p256", skiAkiMode: "preserve" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{TBS}' = \\mathrm{Update}(\\mathrm{TBS},\\, \\mathrm{SPKI}',\\, \\mathrm{Issuer}_{\\mathrm{CA}'},\\, \\mathrm{SKI/AKI}),\\qquad \\mathrm{Cert}' = (\\mathrm{TBS}',\\, \\mathrm{Alg}_{\\mathrm{CA}'},\\, \\mathrm{Sign}_{d_{\\mathrm{CA}'}}(\\mathrm{TBS}'))",
        caption: "证书替换重签在 TBS 域更新公钥/签发者与 SKI/AKI 策略后重新签发",
      },
    ],
    tips: [
      "在真实联调与 PKI 排障中建议选用 `skiAkiMode=\"auto\"` 使 SKI/AKI 与新公钥和上级 CA 严格一致；仅在做兼容性对比测试或需要保留历史密钥标识字节时选用 `preserve`。",
    ],
    aka: [
      "证书公钥替换",
      "证书重签",
      "证书链替换",
      "证书链重签",
      "SKI AKI 保持",
      "replace_pubkey",
      "resign_single",
      "replace_chain",
      "SubjectPublicKeyInfo 替换",
      "PKI 链重构",
      "certReplace",
      "certificate re-sign",
    ],
  },

  cmsSignEnvelope: {
    what: "RFC 5652 与 GM/T 0010-2012 标准的 CMS / PKCS#7 签名、数字信封、签密组合、对称加密容器构建、解封与解析工具。",
    principle:
      "全面覆盖密码消息语法（CMS / PKCS#7）四类安全容器：\n\n" +
      "- **`SignedData`（签名）**：支持内嵌正文（attached）与分离原文（detached），生成含 `contentType`、`signingTime`、`messageDigest` 的 DER 排序 `signedAttrs SET OF`，支持 RSA-SHA256、ECDSA P-256/P-384 与 SM2-with-SM3。\n" +
      "- **`EnvelopedData`（数字信封）**：随机生成内容加密密钥 CEK 与 CBC IV（全走 `randSource`），内容支持 AES-128/256-CBC 与国密 SM4-CBC；密钥传输（`KeyTransRecipientInfo`）支持 RSAES-PKCS1-v1_5、RSAES-OAEP（SHA-256）以及国密 SM2（`SM2Cipher` ASN.1 DER 编码 `SEQUENCE{X, Y, C3, C2}`）。\n" +
      "- **`SignedAndEnvelopedData`（签密）**：默认生成 RFC 5652 嵌套 `EnvelopedData(SignedData)`（可被 OpenSSL `cms -decrypt` + `cms -verify` 互解），并可选 GM/T 0010 / RFC 2315 原生 `SignedAndEnvelopedData` 单层签密容器。\n" +
      "- **`EncryptedData` / `decrypt_envelope` / `parse`**：支持对称加密容器读写、数字信封与签密自动解封验签，以及全类型 CMS ASN.1 结构深度解析。",
    usage: "在 `mode` 选择所需动作：构建 `sign`/`envelope`/`sign_and_envelope`/`encrypted_data` 时在主输入框放入原文；执行 `decrypt_envelope` 或 `parse` 时在主输入框放入 DER Hex / Base64 / CMS PEM 容器。",
    examples: [
      {
        in: TS_MSG,
        param: "mode=encrypted_data; cipher=sm4-cbc; symKeyHex=00112233445566778899aabbccddeeff",
        out: "-----BEGIN CMS-----",
        desc: "使用 SM4-CBC 构造符合 RFC 5652 / GM/T 0010 的 CMS EncryptedData 容器",
        run: { dir: "run", params: { mode: "encrypted_data", cipher: "sm4-cbc", symKeyHex: "00112233445566778899aabbccddeeff", outFormat: "pem" }, match: "contains" },
      },
      {
        in: ENC_SM4_B64,
        param: "mode=decrypt_envelope; symKeyHex=00112233445566778899aabbccddeeff",
        out: "EBCrypto CMS RFC 5652 & GM/T 0010 interop test data",
        desc: "解密 OpenSSL 生成的 SM4-CBC CMS EncryptedData 容器",
        run: { dir: "run", params: { mode: "decrypt_envelope", symKeyHex: "00112233445566778899aabbccddeeff" }, match: "contains" },
      },
      {
        in: ENC_SM4_B64,
        param: "mode=parse",
        out: "\"contentType\": \"1.2.840.113549.1.7.6\"",
        desc: "深度解析 CMS EncryptedData 容器 ASN.1 结构树",
        run: { dir: "run", params: { mode: "parse" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{EnvelopedData}:\\quad C_{\\mathrm{key}} = \\mathrm{Enc}_{PK_{\\mathrm{recip}}}(\\mathrm{CEK}),\\quad C_{\\mathrm{msg}} = \\mathrm{CBC}_{\\mathrm{CEK},\\mathrm{IV}}(\\mathrm{PKCS7}(M))",
        caption: "数字信封双层封装（RSA/OAEP 或 SM2 封装 CEK，AES-CBC / SM4-CBC 加密消息）",
      },
      {
        tex: "\\mathrm{SM2Cipher} = \\mathrm{DER}\\;\\mathrm{SEQUENCE}\\{X\\in\\mathbb{Z},\\; Y\\in\\mathbb{Z},\\; C_3=\\mathrm{SM3}(x_2\\parallel M\\parallel y_2),\\; C_2=M\\oplus\\mathrm{KDF}(x_2\\parallel y_2)\\}",
        caption: "GM/T 0009 / GM/T 0010 SM2 密钥传输密文 ASN.1 DER 编码格式",
      },
    ],
    tips: [
      "构建 DER 编码的 `SignedData` 时，`signedAttrs` 必须按各属性 DER 字节序升序排列后再构造 `SET OF (0x31)` 计算摘要与签名，否则 OpenSSL 等严格实现将拒绝。",
      "用命令行 `openssl cms` 加解密二进制载荷或嵌套 SignedData 时请务必加上 `-binary` 参数，避免换行符 CRLF 规范化破坏 DER 编码或哈希。",
    ],
    aka: [
      "CMS 构建",
      "PKCS#7 构建",
      "数字信封",
      "SignedData 构建",
      "EnvelopedData",
      "SignedAndEnvelopedData",
      "EncryptedData",
      "SM2 数字信封",
      "SM4-CBC CMS",
      "RSA-OAEP CMS",
      "GM/T 0010",
      "RFC 5652",
      "cmsSignEnvelope",
    ],
  },
};
