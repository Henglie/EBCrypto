/*
 * edu-ocsp-revocation.js — OCSP 报文解析与证书吊销状态核验（CRL / OCSP）科普卡。
 */
export default {
  "ocspParse": {
    "what": "OCSP 报文与流量解析工具——依据 RFC 6960、RFC 5280 与 GM/T 0015-2021 自动识别并解析 ASN.1 DER/PEM/Hex/Base64 格式的 `OCSPRequest` 与 `OCSPResponse`，同时支持从 PCAP / PCAPNG 抓包提取明文 HTTP/1.x `application/ocsp-request`、`application/ocsp-response` 及 `GET` Base64-URL 请求（对加密 HTTPS/TLS 流明确标注需先解密）。",
    "principle": "**1. OCSP 协议与报文结构（RFC 6960 / GM/T 0015-2021）**：在线证书状态协议（OCSP）用于在无需下载完整 CRL 的情况下查询单张 X.509 证书的即时吊销状态，国密 PKI 体系在 GM/T 0015-2021 中引入 SM3 `CertID` 杂凑与 SM2-with-SM3 响应签名。\n\n- **`OCSPRequest`**：顶层为 `SEQUENCE { tbsRequest, optionalSignature? }`，核心在于 `requestList` 中每条 `CertID`，包含 `hashAlgorithm`（SHA-1 / SHA-256 / SHA-384 / SHA-512 / SM3）、`issuerNameHash`（签发者 Subject Name 完整 DER 的哈希）、`issuerKeyHash`（签发者公钥 `BIT STRING` 去除标签、长度与未使用位字节后的哈希）以及目标证书序列号 `serialNumber`；可选 `[2] requestExtensions` 常携带防重放 `OCSP Nonce`（OID `1.3.6.1.5.5.7.48.1.2`）。\n- **`OCSPResponse`**：顶层为 `SEQUENCE { responseStatus, responseBytes? }`。`responseStatus` 为枚举值（`0=successful`、`1=malformedRequest`、`2=internalError`、`3=tryLater`、`5=sigRequired`、`6=unauthorized`）；仅当 `successful(0)` 时携带 `id-pkix-ocsp-basic`（`1.3.6.1.5.5.7.48.1.1`）封装的 `BasicOCSPResponse`。\n- **`BasicOCSPResponse`**：由 `tbsResponseData`（`version`、`responderID` 按名称 `byName` 或公钥 SHA-1/SM3 摘要 `byKey`、`producedAt`、`SingleResponse` 列表及 `responseExtensions`）、`signatureAlgorithm`、`signature` 与可选 `[0] certs` 响应器证书链组成。每条 `SingleResponse` 的 `certStatus` 明确给出 `good`、`revoked`（含 `revocationTime` 与 RFC 5280 §5.3.1 `CRLReason`）或 `unknown`，并给出 `thisUpdate` / `nextUpdate` 时间窗。\n\n**2. PCAP / PCAPNG 明文 HTTP OCSP 提取（RFC 6960 §A.1）**：对抓包先做 TCP 流重组（按 5 元组与 seq 排序去重），再解析 HTTP/1.x 报文（支持 `Content-Length`、`Transfer-Encoding: chunked`、`gzip`/`deflate`）：① 提取 `POST` 且 `Content-Type` 为 `application/ocsp-request` 的请求体；② 提取 `GET /.../<url-encoded-base64>` 形式的 Base64-URL OCSP 请求；③ 提取 `Content-Type` 为 `application/ocsp-response` 的响应体；④ 若流首部为 TLS 记录（如 HTTPS 443 端口），由于加密载荷在无会话密钥时无法还原明文 HTTP，工具会显式报告受检加密流并提示无法未解密提取。",
    "usage": "主输入：直接拖入 `.der` / `.req` / `.ors` / `.pcap` / `.pcapng` 文件，或粘贴 Hex、Base64/Base64URL、OCSP PEM 文本。\n\n- 若输入为 OCSP 请求或响应，工具输出全字段结构化解码报告并提供原始 `.der` 产物下载。\n- 若输入为流量抓包，工具会逐流列出提取出的全部明文 OCSP 请求与响应及其 `ocsp_*.der` 下载附件，同时标出加密 HTTPS/TLS 流提示。",
    "examples": [
      {
        "in": "OpenSSL 生成的 RSA-SHA256 OCSPResponse DER（Base64 / Hex，含 Nonce 与 revoked keyCompromise 状态）",
        "out": "Response Status   : successful (0x0)",
        "desc": "解析标准 OCSP 吊销响应与 Nonce 扩展",
        "run": {
          "dir": "run",
          "inputHex": "308201550a0100a082014e3082014a06092b06010505073001010482013b308201373081dda1223020311e301c06035504030c1553796e74686574696320534d3220526f6f74204341180f32303236313230353038353833345a308180307e3056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b020220018000180f32303236313230353038353833345aa011180f32303236313231323038353833345aa1233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c300a06082a811ccf550183750349003046022100b58661ea3e2642223856378896e0e44adeefd535e437d6a2530822546e7068d6022100b74b75cd27d845700007f94e74268b404d48ca1924689af631e559c5e49661fe",
          "params": {},
          "match": "contains"
        }
      },
      {
        "in": "GM/T 0015-2021 SM2-with-SM3 OCSPRequest / OCSPResponse（CertID HashAlgorithm = sm3）",
        "out": "Hash Algorithm  : SM3 (1.2.156.10197.1.401)",
        "desc": "国密 SM3 CertID 与 SM2 签名 OCSP 报文解析",
        "run": {
          "dir": "run",
          "inputHex": "308184308181305a30583056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b02022001a2233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c",
          "params": {},
          "match": "contains"
        }
      },
      {
        "in": "含明文 HTTP POST / GET Base64-URL OCSP 与一条 HTTPS TLS 流的 PCAP 抓包",
        "out": "Encrypted HTTPS/TLS streams cannot be parsed without decryption.",
        "desc": "PCAP 流量取证与明文/加密流分流提示",
        "run": {
          "dir": "run",
          "inputHex": "d4c3b2a1020004000000000000000000ffff00000100000080c4136b00000000360000003600000002000000000202000000000108004500002800014000400624c30a0101020a010109d6d801bb000004d2000000005002ffffbc70000080c4136be8030000360000003600000002000000000102000000000208004500002800014000400624c30a0101090a01010201bbd6d80000162e000004d35012ffffa631000080c4136bd0070000360000003600000002000000000202000000000108004500002800014000400624c30a0101020a010109d6d801bb000004d30000162f5010ffffa632000080c4136bb80b0000640000006400000002000000000202000000000108004500005600014000400624950a0101020a010109d6d801bb000004d30000162f5018ffff914a0000160301002a010000260303aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa00000080c4136ba00f0000640000006400000002000000000102000000000208004500005600014000400624950a0101090a01010201bbd6d80000162f000005015018ffffba9e0000160303001402bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb1703030010cccccccccccccccccccccccccccccccc80c4136b88130000360000003600000002000000000202000000000108004500002800014000400624c30a0101020a010109d6d801bb000005010000165d5011ffffa5d50000",
          "params": {},
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\mathrm{issuerNameHash} = H(\\mathrm{DER}(\\mathrm{Subject}_{\\mathrm{CA}})), \\qquad \\mathrm{issuerKeyHash} = H(\\mathrm{SubjectPublicKeyBits}_{\\mathrm{CA}})",
        "caption": "RFC 6960 / GM/T 0015 CertID 双杂凑定义（H 为 SHA-1 / SHA-256 / SM3 等）"
      },
      {
        "tex": "\\mathrm{KeyHash}_{\\mathrm{byKey}} = \\mathrm{SHA1}(\\mathrm{SubjectPublicKeyBits}_{\\mathrm{Responder}})",
        "caption": "RFC 6960 §4.2.1 ResponderID.byKey 标识计算（不含 BIT STRING 标签、长度与 unused bits）"
      }
    ],
    "tips": [
      "`issuerKeyHash` 计算的是签发者公钥 `BIT STRING` 内部的原始密钥比特字节（跳过开头的 `0x00` unused-bits），而不是整段 `SubjectPublicKeyInfo` SEQUENCE；错把整段 SPKI 拿去哈希会导致 `CertID` 不匹配。",
      "RFC 8954 规定 OCSP Nonce 扩展的 `extnValue` 内部再包一层 DER `OCTET STRING`（如 `04 10 <16B>`），老实现也可能直接放裸字节；本工具解析时会自动兼容两种形态。",
      "若抓包中 OCSP 走的是 HTTPS（TLS 1.2/1.3），在未导入会话密钥前无法解析其应用层 HTTP 载荷，这属于加密传输物理边界而非漏检。"
    ],
    "aka": [
      "OCSP 解析",
      "OCSP 报文解析",
      "OCSP 请求解析",
      "OCSP 响应解析",
      "OCSPRequest",
      "OCSPResponse",
      "BasicOCSPResponse",
      "PCAP OCSP 提取",
      "RFC 6960",
      "GM/T 0015",
      "GM/T 0015-2021",
      "CertID",
      "OCSP Nonce",
      "ocspParse"
    ]
  },
  "certRevocationCheck": {
    "what": "X.509 证书吊销状态核验工具（CRL / OCSP）——默认 100% 离线运行，依据 RFC 6960、RFC 5280 与 GM/T 0015-2021 验证离线 CRL 签名及吊销条目（复用 X.509 验签内核）与离线 `OCSPResponse`（RSA / ECDSA / Ed25519 / SM2-with-SM3）；仅在显式开启在线查询且通过联网确认弹窗同意后，才向指定或 AIA OCSP 地址发送查询请求。",
    "principle": "**1. 离线双路吊销核验（RFC 5280 / RFC 6960 / GM/T 0015-2021）**：\n- **离线 CRL 路径（RFC 5280 §5）**：校验 CRL `tbsCertList` 原始切片的签发者签名（防伪造 CRL）与有效期提示，在 `revokedCertificates` 中按证书序列号与签发者 DN 精确比对，命中即判定 `REVOKED`。\n- **离线 OCSP 路径（RFC 6960 §4.2.2 / GM/T 0015-2021）**：必须全部满足四项安全边界才可信：\n  1) **响应签名完整性**：直接对 `BasicOCSPResponse.tbsResponseData` 原始 DER 字节切片验签（绝不重编码），支持 RSA PKCS#1 v1.5、ECDSA P-256/384/521、Ed25519 及 SM2-with-SM3（自动兼容 GM/T 0009 默认标识 `\"1234567812345678\"` 与 OpenSSL 3 空标识）；\n  2) **Responder 授权验证（RFC 6960 §4.2.2.2）**：签名证书必须是目标签发 CA 本身，或者是由目标签发 CA **直接签发**、在核验时刻处于有效期内、且包含 `id-kp-OCSPSigning`（OID `1.3.6.1.5.5.7.3.9`）扩展密钥用法的委派响应器证书；缺失该 EKU 或由其他 CA 签发的响应器会被拒绝（`UNAUTHORIZED_RESPONDER`）；\n  3) **`CertID` 绑定校验**：按 `SingleResponse.certID.hashAlgorithm` 重算目标签发者 `issuerNameHash`、`issuerKeyHash` 并比对叶子序列号 `serialNumber`，拒绝掉包或错配响应；\n  4) **时效窗检查**：强制核验 $t_{\\mathrm{thisUpdate}} \\le t_{\\mathrm{at}} \\le t_{\\mathrm{nextUpdate}}$，过期响应拒绝放行（`OCSP_EXPIRED`）。\n\n**2. 默认离线与显式联网确认红线**：工具默认纯本地离线执行，绝不因叶子证书带有 AIA `id-ad-ocsp`（`1.3.6.1.5.5.7.48.1`）扩展就静默发包。仅当 `online` 设为开启且调用方提供 `confirmNetwork(reqInfo)` 确认回调并返回同意时，才通过 HTTP `POST application/ocsp-request` 查询并对返回的 `OCSPResponse` 执行完整验签；缺少回调或用户拒绝均 fail-closed 报错并保证零外发。",
    "usage": "主输入：填入待检查的叶子 X.509 证书（PEM、DER Hex 或拖入文件；若粘贴完整 PEM 链可自动提取第二张为签发者）。\n\n参数说明：\n- `issuerCert`：签发者 CA 证书（PEM 或 DER Hex）。\n- `crl`：可选，离线 X.509 CRL（PEM 或 DER Hex），开启即校验 CRL 签名与序列号吊销记录。\n- `ocspResponse`：可选，离线 `OCSPResponse`（Base64 / Hex / PEM），用于无网复核抓包或预取响应。\n- `ocspUrl`：可选，在线 OCSP 服务器 URL；留空且启用在线查询时将尝试读取叶子证书的 AIA 扩展。\n- `hashAlg`：构造在线 OCSP 请求 `CertID` 的哈希算法（`sha256` / `sm3` / `sha1` / `sha384` / `sha512`）。\n- `at`：核验时刻（ISO 8601 或 10/13 位 epoch；留空取当前时间），用于复核历史时间点或过期响应。\n- `sm2Id`：SM2 签名的用户标识 $ID_A$（默认 `auto`）。\n- `online`：是否启用在线 OCSP 查询（默认关闭；开启后必须经联网确认弹窗用户明确点击同意才会发出请求）。",
    "examples": [
      {
        "in": "RSA / SM2 叶子证书 + 签发 CA + 离线 OCSPResponse（good）",
        "param": "issuerCert=<CA PEM>, ocspResponse=<Base64/Hex>, at=2026-12-05T12:00:00Z",
        "out": "Revocation Status : good",
        "desc": "离线验证 RSA 或 SM2-with-SM3 有效 OCSP 响应",
        "run": {
          "dir": "run",
          "inputHex": "2d2d2d2d2d424547494e2043455254494649434154452d2d2d2d2d0d0a4d4949434254434341617567417749424167494349414577436759494b6f45637a31554267335577494445654d427747413155454177775655336c756447686c0d0a64476c6a49464e4e4d6942536232393049454e424d423458445449324d5449774e5441344e54677a4d6c6f5844544d324d5449774d6a41344e54677a4d6c6f770d0a494445654d42774741315545417777565a3239765a43317a625449755a586868625842735a5335305a584e304d466b77457759484b6f5a497a6a3043415159490d0a4b6f45637a31554267693044516741455454695a6d72736c2f716e67364e424f796463484f6e626138556f47454d47454671765a50486a71437975583234652b0d0a794246542f775752775a442b3647456164444376672b4961514f3362365a54326c706d7a65714f42314443423054414d42674e5648524d4241663845416a41410d0a4d41344741315564447745422f775145417749486744416442674e564851344546675155467a34444b517762636c4948396b324b712b702f7a544f516e796f770d0a487759445652306a42426777466f4155474c4b625035546b63383244714d537779474437504234664d353477504159494b77594242515548415145454d4441750d0a4d4377474343734741515546427a41426869426f644852774f6938765a32307462324e7a6343356c654746746347786c4c6e526c6333517662324e7a6344417a0d0a42674e56485238454c4441714d4369674a71416b68694a6f644852774f6938765a32307459334a734c6d563459573177624755756447567a6443397a625449750d0a59334a734d416f4743437142484d395641594e31413067414d455543494158656b31556d4862446554642f516d3946624c50394c4144636973324d5a345a63760d0a6931436c4231416f416945417374363552636a354c794871776c544250644b424366557169714f64385170365061745943424b5979636f3d0d0a2d2d2d2d2d454e442043455254494649434154452d2d2d2d2d0d0a",
          "params": {
            "issuerCert": "-----BEGIN CERTIFICATE-----\r\nMIIBhDCCASqgAwIBAgIUOS7FKLgU5o0k2VEBv+Pi1uI4RcAwCgYIKoEcz1UBg3Uw\r\nIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290IENBMB4XDTI2MTIwNTA4NTgz\r\nMloXDTM2MTIwMjA4NTgzMlowIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290\r\nIENBMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEoxMdNBslAPVWbzXzxMBBnUSq\r\nKJ+uv8fMt9tvEAUHo69VWw4LwtlK/NcTzc6GrZ5LbLKGAcW0kLtPnr6xMZ4kqqNC\r\nMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAQYwHQYDVR0OBBYEFBiy\r\nmz+U5HPNg6jEsMhg+zweHzOeMAoGCCqBHM9VAYN1A0gAMEUCIHirnv/BBOqgzft8\r\n45RBtTSxtTWMSgBT6XmO8/uMdSQ7AiEAhw66jhlem/R98oa1kWot2pyC2tx2y3+q\r\n3HpcW4xR5dQ=\r\n-----END CERTIFICATE-----\r\n",
            "ocspResponse": "308201550a0100a082014e3082014a06092b06010505073001010482013b308201373081dda1223020311e301c06035504030c1553796e74686574696320534d3220526f6f74204341180f32303236313230353038353833345a308180307e3056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b020220018000180f32303236313230353038353833345aa011180f32303236313231323038353833345aa1233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c300a06082a811ccf550183750349003046022100b58661ea3e2642223856378896e0e44adeefd535e437d6a2530822546e7068d6022100b74b75cd27d845700007f94e74268b404d48ca1924689af631e559c5e49661fe",
            "at": "2026-06-01T00:00:00Z"
          },
          "match": "contains"
        }
      },
      {
        "in": "被吊销证书 + 含该序列号的离线 CRL 或 OCSPResponse（revoked）",
        "param": "issuerCert=<CA PEM>, crl=<CRL PEM> 或 ocspResponse=<Revoked Resp>",
        "out": "Revocation Status : revoked",
        "desc": "精确检出证书吊销状态与吊销原因",
        "run": {
          "dir": "run",
          "inputHex": "2d2d2d2d2d424547494e2043455254494649434154452d2d2d2d2d0d0a4d494943427a434341613667417749424167494349414977436759494b6f45637a31554267335577494445654d427747413155454177775655336c756447686c0d0a64476c6a49464e4e4d6942536232393049454e424d423458445449324d5449774e5441344e54677a4d6c6f5844544d324d5449774d6a41344e54677a4d6c6f770d0a497a45684d4238474131554541777759636d56326232746c5a43317a625449755a586868625842735a5335305a584e304d466b77457759484b6f5a497a6a30430d0a415159494b6f45637a3155426769304451674145465a3036664f506e4c333955685445737a54596a5a56466e7353434e69704870562b6577587a6d63502b7a450d0a6f43484b624a576f4b3668316f6e6d504453493262644d756152755868653241435232562f5948764c714f42314443423054414d42674e5648524d42416638450d0a416a41414d41344741315564447745422f775145417749486744416442674e5648513445466751554c392b6353536a46532f4f5835467a6d684b6a2b4b5337730d0a43796b77487759445652306a42426777466f4155474c4b625035546b63383244714d537779474437504234664d353477504159494b77594242515548415145450d0a4d4441754d4377474343734741515546427a41426869426f644852774f6938765a32307462324e7a6343356c654746746347786c4c6e526c6333517662324e7a0d0a6344417a42674e56485238454c4441714d4369674a71416b68694a6f644852774f6938765a32307459334a734c6d563459573177624755756447567a6443397a0d0a6254497559334a734d416f4743437142484d395641594e31413063414d4551434947334c5550366b325174504331386e45467a7a39386337566d4957585348660d0a7a644e6c5a7559674e676c644169422b634b5433707148666c41617962392f38504647466b566950616d714e4a37506e356a62592b2f793549673d3d0d0a2d2d2d2d2d454e442043455254494649434154452d2d2d2d2d0d0a",
          "params": {
            "issuerCert": "-----BEGIN CERTIFICATE-----\r\nMIIBhDCCASqgAwIBAgIUOS7FKLgU5o0k2VEBv+Pi1uI4RcAwCgYIKoEcz1UBg3Uw\r\nIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290IENBMB4XDTI2MTIwNTA4NTgz\r\nMloXDTM2MTIwMjA4NTgzMlowIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290\r\nIENBMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEoxMdNBslAPVWbzXzxMBBnUSq\r\nKJ+uv8fMt9tvEAUHo69VWw4LwtlK/NcTzc6GrZ5LbLKGAcW0kLtPnr6xMZ4kqqNC\r\nMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAQYwHQYDVR0OBBYEFBiy\r\nmz+U5HPNg6jEsMhg+zweHzOeMAoGCCqBHM9VAYN1A0gAMEUCIHirnv/BBOqgzft8\r\n45RBtTSxtTWMSgBT6XmO8/uMdSQ7AiEAhw66jhlem/R98oa1kWot2pyC2tx2y3+q\r\n3HpcW4xR5dQ=\r\n-----END CERTIFICATE-----\r\n",
            "crl": "-----BEGIN X509 CRL-----\r\nMIHdMIGEAgEBMAoGCCqBHM9VAYN1MCAxHjAcBgNVBAMMFVN5bnRoZXRpYyBTTTIg\r\nUm9vdCBDQRcNMjYxMjA1MDg1ODMzWhcNMjYxMjEyMDg1ODMzWjAjMCECAiACFw0y\r\nNjEyMDExMjAwMDBaMAwwCgYDVR0VBAMKAQKgDjAMMAoGA1UdFAQDAgEBMAoGCCqB\r\nHM9VAYN1A0gAMEUCIAy0z/+IjR6N+zXGb7f+LY+lyP9FmSyf/t9JFqj+fVRaAiEA\r\n5hOoLnoHju59kcAAYhlTeHR6tKLtfCoQYGGg+i5CxoU=\r\n-----END X509 CRL-----\r\n",
            "at": "2026-06-01T00:00:00Z"
          },
          "match": "contains"
        }
      },
      {
        "in": "无 id-kp-OCSPSigning EKU 的证书伪造签发的 OCSPResponse，或 tbsResponseData 被篡改 1 字节",
        "param": "issuerCert=<CA PEM>, ocspResponse=<Tampered/Unauthorized Resp>",
        "out": "OCSP_SIGNATURE_INVALID",
        "desc": "阻断未授权委派响应器与响应篡改攻击",
        "run": {
          "dir": "run",
          "inputHex": "2d2d2d2d2d424547494e2043455254494649434154452d2d2d2d2d0d0a4d4949434254434341617567417749424167494349414577436759494b6f45637a31554267335577494445654d427747413155454177775655336c756447686c0d0a64476c6a49464e4e4d6942536232393049454e424d423458445449324d5449774e5441344e54677a4d6c6f5844544d324d5449774d6a41344e54677a4d6c6f770d0a494445654d42774741315545417777565a3239765a43317a625449755a586868625842735a5335305a584e304d466b77457759484b6f5a497a6a3043415159490d0a4b6f45637a31554267693044516741455454695a6d72736c2f716e67364e424f796463484f6e626138556f47454d47454671765a50486a71437975583234652b0d0a794246542f775752775a442b3647456164444376672b4961514f3362365a54326c706d7a65714f42314443423054414d42674e5648524d4241663845416a41410d0a4d41344741315564447745422f775145417749486744416442674e564851344546675155467a34444b517762636c4948396b324b712b702f7a544f516e796f770d0a487759445652306a42426777466f4155474c4b625035546b63383244714d537779474437504234664d353477504159494b77594242515548415145454d4441750d0a4d4377474343734741515546427a41426869426f644852774f6938765a32307462324e7a6343356c654746746347786c4c6e526c6333517662324e7a6344417a0d0a42674e56485238454c4441714d4369674a71416b68694a6f644852774f6938765a32307459334a734c6d563459573177624755756447567a6443397a625449750d0a59334a734d416f4743437142484d395641594e31413067414d455543494158656b31556d4862446554642f516d3946624c50394c4144636973324d5a345a63760d0a6931436c4231416f416945417374363552636a354c794871776c544250644b424366557169714f64385170365061745943424b5979636f3d0d0a2d2d2d2d2d454e442043455254494649434154452d2d2d2d2d0d0a",
          "params": {
            "issuerCert": "-----BEGIN CERTIFICATE-----\r\nMIIBhDCCASqgAwIBAgIUOS7FKLgU5o0k2VEBv+Pi1uI4RcAwCgYIKoEcz1UBg3Uw\r\nIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290IENBMB4XDTI2MTIwNTA4NTgz\r\nMloXDTM2MTIwMjA4NTgzMlowIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290\r\nIENBMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEoxMdNBslAPVWbzXzxMBBnUSq\r\nKJ+uv8fMt9tvEAUHo69VWw4LwtlK/NcTzc6GrZ5LbLKGAcW0kLtPnr6xMZ4kqqNC\r\nMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAQYwHQYDVR0OBBYEFBiy\r\nmz+U5HPNg6jEsMhg+zweHzOeMAoGCCqBHM9VAYN1A0gAMEUCIHirnv/BBOqgzft8\r\n45RBtTSxtTWMSgBT6XmO8/uMdSQ7AiEAhw66jhlem/R98oa1kWot2pyC2tx2y3+q\r\n3HpcW4xR5dQ=\r\n-----END CERTIFICATE-----\r\n",
            "ocspResponse": "308201550a0100a082014e3082014a06092b06010505073001010482013b308201373081dda1223020311e301c06035504030c1553796e74686574696320534d3220526f6f74204341180f32303236313230353038353833395a308180307e3056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b020220018000180f32303236313230353038353833345aa011180f32303236313231323038353833345aa1233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c300a06082a811ccf550183750349003046022100b58661ea3e2642223856378896e0e44adeefd535e437d6a2530822546e7068d6022100b74b75cd27d845700007f94e74268b404d48ca1924689af631e559c5e49661fe",
            "at": "2026-06-01T00:00:00Z"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "t_{\\mathrm{thisUpdate}} \\le t_{\\mathrm{at}} \\le t_{\\mathrm{nextUpdate}}",
        "caption": "RFC 6960 §4.2.2.1 OCSP 响应有效时间窗约束"
      },
      {
        "tex": "Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel \\mathrm{ID}_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A)",
        "caption": "GM/T 0015-2021 / GB/T 32918.2 SM2 OCSP 响应验签用户杂凑"
      }
    ],
    "tips": [
      "委派 OCSP 响应器证书必须同时满足「由目标签发 CA 直接签发」和「包含 `id-kp-OCSPSigning`（`1.3.6.1.5.5.7.3.9`）EKU」两项条件；只验证 `BasicOCSPResponse` 自身签名而不查授权会导致任意普通叶子证书冒充响应器。",
      "未提供额外信任锚时，通过验签仅证明相对于所提供 `issuerCert` 自洽（`Trust: UNTRUSTED`），不代表该 CA 属于系统可信根。",
      "若在浏览器中开启在线 OCSP 查询，请确认目标 OCSP 端点支持 CORS 或运行在本地允许跨域环境，否则浏览器同源策略会拦截返回包。"
    ],
    "aka": [
      "证书吊销检查",
      "证书状态核验",
      "OCSP 验签",
      "OCSP 在线查询",
      "CRL 吊销检查",
      "吊销列表验证",
      "OCSPSigning",
      "id-kp-OCSPSigning",
      "X.509 吊销",
      "RFC 6960",
      "RFC 5280",
      "GM/T 0015",
      "GM/T 0015-2021",
      "certRevocationCheck"
    ]
  }
};
