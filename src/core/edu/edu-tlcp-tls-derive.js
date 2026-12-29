/*
 * edu-tlcp-tls-derive.js — TLS / TLCP PRF、会话密钥展开与 TLCP 双证书流量分析科普卡。
 */
export default {
  "tlsPrf": {
    "what": "TLS 与国密 TLCP 伪随机函数（PRF）密钥派生器——严格遵循 RFC 5246 §5、RFC 4346 §5 与 GM/T 0024-2014 / GB/T 38636-2020，支持基于 SM3、SHA-256、SHA-384、SHA-512、SHA-224、SHA-1、MD5 的单一摘要 $P_{\\mathrm{hash}}$ 展开，以及 TLS 1.0 / 1.1 的 $\\mathrm{MD5} \\oplus \\mathrm{SHA\\text{-}1}$ 分裂密钥 PRF。",
    "principle": "**1. 数据扩展核心 $P_{\\mathrm{hash}}(\\mathrm{secret}, \\mathrm{seed})$（RFC 5246 §5 / GM/T 0024-2014 §5）**：\n设递归序列 $A(0) = \\mathrm{seed}$，$A(i) = \\mathrm{HMAC}_H(\\mathrm{secret}, A(i-1))$（$i \\ge 1$）。PRF 将确定性扩展流定义为连接每轮混合输出并截断至目标字节长度 `outLen`：\n\n$$P_{\\mathrm{hash}}(\\mathrm{secret}, \\mathrm{seed}) = \\mathrm{HMAC}_H(\\mathrm{secret}, A(1) \\parallel \\mathrm{seed}) \\parallel \\mathrm{HMAC}_H(\\mathrm{secret}, A(2) \\parallel \\mathrm{seed}) \\parallel \\cdots$$\n\n**2. 单一摘要 TLS 1.2 / TLCP PRF**：\n将 ASCII 标签与种子直接串联作为 `seed'`：\n\n$$\\mathrm{PRF}(\\mathrm{secret}, \\mathrm{label}, \\mathrm{seed}) = P_H(\\mathrm{secret}, \\mathrm{label} \\parallel \\mathrm{seed})$$\n\n- **GM/T 0024-2014 / GB/T 38636-2020 (TLCP 1.1)** 默认取 $H = \\mathrm{SM3}$（分组 64 字节、摘要 32 字节）；\n- **RFC 5246 (TLS 1.2)** 默认取 $H = \\mathrm{SHA\\text{-}256}$（部分高安全 GCM 套件如 AES-256-GCM-SHA384 使用 $H = \\mathrm{SHA\\text{-}384}$）。\n\n**3. TLS 1.0 / 1.1 分裂 PRF（RFC 4346 §5 / RFC 2246 §5）**：\n将长度为 $L$ 的秘密分为可重叠（奇长度重叠中间 1 字节）的两半 $L_{S_1} = L_{S_2} = \\lceil L / 2 \\rceil$，$S_1$ 驱动 $P_{\\mathrm{MD5}}$、$S_2$ 驱动 $P_{\\mathrm{SHA\\text{-}1}}$，按字节异或融合，避免单一哈希弱点直接破坏整条派生链。",
    "usage": "参数说明：\n- `hashAlg`：选择 `SM3`、`SHA-256`、`SHA-384`、`SHA-512`、`SHA-224`、`SHA-1`、`MD5` 或 `MD5+SHA1`（TLS 1.0/1.1 分裂 PRF）。\n- `secret` 与 `secretEnc`：输入主/预主密钥或测试秘密材料（默认 Hex，可切 UTF-8/Base64；已标记 `sensitive: true` 不落盘缓存）。\n- `label` 与 `labelEnc`：ASCII 标签（如 `master secret`、`extended master secret`、`key expansion`、`client finished`、`server finished`），注意与 TLS 标签约定一致（无末尾 NUL 字节）。\n- `seed`（留空回退主输入）与 `seedEnc`：协议约定的随机/上下文串联（如 `client_random || server_random`）。\n- `outLen`：期望输出字节数（如 `48`、`128`），可配合 `iterations` 指定最小或固定轮次（与 `outLen` 矛盾时严格报错）。",
    "examples": [
      {
        "in": "secret = 48B Hex, label = \"master secret\", seed = client_random || server_random (64B), hashAlg = SM3, outLen = 48",
        "out": "SM3",
        "desc": "GM/T 0024-2014 / GB/T 38636-2020 SM3-PRF 计算主密钥",
        "run": {
          "dir": "run",
          "inputHex": "01010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101",
          "params": {
            "hashAlg": "SM3",
            "secret": "0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b",
            "label": "master secret",
            "outLen": 48
          },
          "match": "contains"
        }
      },
      {
        "in": "secret = 47B（奇数长度）, hashAlg = MD5+SHA1, label = \"test label\", outLen = 64",
        "out": "MD5+SHA1",
        "desc": "TLS 1.0 / 1.1 奇长度秘密分裂 PRF",
        "run": {
          "dir": "run",
          "inputHex": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "params": {
            "hashAlg": "MD5+SHA1",
            "secret": "1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111",
            "label": "test label",
            "outLen": 64
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "A(0)=\\mathrm{seed},\\quad A(i)=\\mathrm{HMAC}_H(\\mathrm{secret}, A(i-1))",
        "caption": "RFC 5246 §5 / GM/T 0024-2014 A(i) 递归种子序列"
      },
      {
        "tex": "\\mathrm{PRF}_{\\mathrm{TLCP}}(\\mathrm{secret}, \\mathrm{label}, \\mathrm{seed}) = P_{\\mathrm{SM3}}(\\mathrm{secret}, \\mathrm{label} \\parallel \\mathrm{seed})",
        "caption": "TLCP SM3-PRF 公式"
      },
      {
        "tex": "\\mathrm{PRF}_{\\mathrm{TLS1.0}}(\\mathrm{secret}, L, S) = P_{\\mathrm{MD5}}(S_1, L\\parallel S) \\oplus P_{\\mathrm{SHA\\text{-}1}}(S_2, L\\parallel S),\\quad |S_1|=|S_2|=\\lceil |\\mathrm{secret}|/2\\rceil",
        "caption": "RFC 4346 分裂 PRF（支持奇字节长度中间字节重叠）"
      }
    ],
    "tips": [
      "`label` 绝不能自带引号或末尾 `\\0`，RFC 5246 / GM/T 0024 直接将 ASCII 字母与空格按原样字节前置到 `seed`。",
      "`master secret` 与 `extended master secret` 固定派生 48 字节；`client finished` / `server finished` 的 `verify_data` 为 12 字节。",
      "与 TLS 1.3 的 `HKDF-Extract / HKDF-Expand-Label` 不同，TLCP 1.1 与 TLS 1.2 使用基于 HMAC 循环反馈的 `P_hash` 构造。"
    ],
    "aka": [
      "TLS PRF",
      "TLCP PRF",
      "P_hash",
      "SM3-PRF",
      "RFC 5246 PRF",
      "RFC 4346 PRF",
      "GM/T 0024 PRF",
      "GB/T 38636 PRF",
      "TLS 1.2 PRF",
      "TLS 1.0 PRF",
      "TLS 密钥派生",
      "HMAC P_hash 扩展",
      "tlsPrf"
    ]
  },
  "tlsKeyGen": {
    "what": "TLS 与 TLCP 会话密钥调度展开器——从 `pre_master_secret`（或已知 `master_secret`）严格按 RFC 5246 §6.3 / §8.1、RFC 7627（Extended Master Secret）、RFC 5288 及 GM/T 0024-2014 / GB/T 38636-2020 计算标准或扩展主密钥（48 字节），并切分出完整的客户端/服务端写 MAC 密钥、写加密密钥与写 IV / Salt。",
    "principle": "**1. 标准主密钥 vs Extended Master Secret (EMS, RFC 7627 / GM/T 0024-2014 / GB/T 38636-2020)**：\n- **标准主密钥（RFC 5246 §8.1）**：$\\mathrm{master\\_secret} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"master secret\"}, \\mathrm{client\\_random} \\parallel \\mathrm{server\\_random})[0..48)$。\n- **扩展主密钥 EMS（RFC 7627 §4）**：为防御中间人跨会话重协商注入攻击（Triple Handshake），将会话身份与全部握手消息摘要绑定：\n\n$$\\mathrm{session\\_hash} = \\mathrm{Hash}(\\mathrm{handshake\\_messages}), \\quad \\mathrm{ms} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"extended master secret\"}, \\mathrm{session\\_hash})[0..48)$$\n\n当提供原始串联握手消息（从 `ClientHello` 至 `ClientKeyExchange`）时，工具会自动按对应套件的 PRF 哈希（如 SM3 或 SHA-256）先算 `session_hash`，也可直接传入预计算的定长摘要。\n\n**2. Key Block 展开与切片顺序（RFC 5246 §6.3 / GM/T 0024-2014 §6.3）**：\n注意此处随机数顺序与主密钥恰好**相反**（`server_random || client_random`）：\n\n$$\\mathrm{key\\_block} = \\mathrm{PRF}(\\mathrm{master\\_secret}, \\text{\"key expansion\"}, \\mathrm{server\\_random} \\parallel \\mathrm{client\\_random})$$\n\n依次按以下 6 段切分：`client_write_MAC_key` → `server_write_MAC_key` → `client_write_key` → `server_write_key` → `client_write_IV` → `server_write_IV`。\n\n**3. CBC 与 GCM/AEAD 套件长度差**：\n- **CBC（如 TLCP `SM4-CBC-SM3`、TLS 1.2 `AES-CBC-SHA256`）**：`mac_key_length = 32`（SM3/SHA-256）、`enc_key_length = 16`（SM4/AES-128）；TLCP 1.1 与 TLS 1.1/1.2 在每条加密记录前携带 16 字节显式 IV，因此 `key_block` 内 `fixed_iv_length = 0`（TLS 1.0 则取 16 字节隐式 IV）。\n- **GCM AEAD（如 TLCP `SM4-GCM-SM3`、TLS 1.2 `AES-128-GCM-SHA256`）**：无独立 MAC 密钥（`mac_key_length = 0`），`fixed_iv_length = 4` 字节 Salt（RFC 5288 §3），与每条记录中的 8 字节 `nonce_explicit` 拼成 12 字节 GCM Nonce。",
    "usage": "参数说明：\n- `mode`：`full`（从 PMS 算到 Key Block）、`masterOnly`（仅导出 48B Master Secret 与 NSS `CLIENT_RANDOM` 行）或 `keyBlockOnly`（已知 Master Secret 展开 6 段会话密钥）。\n- `cipherSuite`：提供 `SM4-CBC-SM3`、`SM4-GCM-SM3`、`SM4-CCM-SM3`、`AES-128/256-GCM`、`AES-128/192/256-CBC`、TLS 1.0 及 `custom` 自定义。\n- `extended` + `sessionHash` + `sessionHashMode`：开启 EMS 后，可在 `sessionHash`（或主输入）粘贴定长摘要 Hex 或更长的原始握手字节流（`auto` 自动区分定长摘要与超长握手流，也可强制指定 `precomputed` / `rawHandshake`）。\n- `preMasterSecret` 与 `masterSecret` 均标 `sensitive: true`，不会写入自动草稿缓存。",
    "examples": [
      {
        "in": "cipherSuite = SM4-GCM-SM3, extended = true, sessionHash = <握手串联字节 Hex>, preMasterSecret = <48B>, clientRandom + serverRandom",
        "out": "Extended Master Secret",
        "desc": "TLCP SM4-GCM-SM3 扩展主密钥 (EMS) 全链路密钥派生",
        "run": {
          "dir": "run",
          "params": {
            "mode": "full",
            "cipherSuite": "SM4-GCM-SM3",
            "extended": true,
            "sessionHash": "abababababababababababababababababababababababababababababababab",
            "preMasterSecret": "010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101",
            "clientRandom": "1111111111111111111111111111111111111111111111111111111111111111",
            "serverRandom": "2222222222222222222222222222222222222222222222222222222222222222"
          },
          "match": "contains"
        }
      },
      {
        "in": "mode = keyBlockOnly, cipherSuite = SM4-CBC-SM3, masterSecret = <48B>, clientRandom + serverRandom",
        "out": "TLCP SM4-CBC-SM3",
        "desc": "已知 Master Secret 还原 SM4-CBC-SM3 会话密钥",
        "run": {
          "dir": "run",
          "params": {
            "mode": "keyBlockOnly",
            "cipherSuite": "SM4-CBC-SM3",
            "masterSecret": "333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333",
            "clientRandom": "1111111111111111111111111111111111111111111111111111111111111111",
            "serverRandom": "2222222222222222222222222222222222222222222222222222222222222222"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\mathrm{ms}_{\\mathrm{std}} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"master secret\"}, \\mathrm{CR} \\parallel \\mathrm{SR})[0..48)",
        "caption": "RFC 5246 / GM/T 0024 标准主密钥派生"
      },
      {
        "tex": "\\mathrm{ms}_{\\mathrm{EMS}} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"extended master secret\"}, H(\\mathrm{HS\\_msgs}))[0..48)",
        "caption": "RFC 7627 Extended Master Secret（绑定握手转录摘要）"
      },
      {
        "tex": "\\mathrm{key\\_block} = \\mathrm{PRF}(\\mathrm{ms}, \\text{\"key expansion\"}, \\mathrm{SR} \\parallel \\mathrm{CR})",
        "caption": "会话密钥块派生（注意 server_random 在前、client_random 在后）"
      }
    ],
    "tips": [
      "`master secret` 与 `key expansion` 两个步骤的随机数拼接顺序相反：`master` 用 `client_random || server_random`，而 `key expansion` 用 `server_random || client_random`。",
      "若开启 Encrypt-Then-MAC（RFC 7366）或修改套件长度，可通过 `encKeyLen` / `macKeyLen` / `ivLen` 覆盖预设。",
      "本工具用于精确离线密码派生与密钥审计；`preMasterSecret` 与 `masterSecret` 仅在当前进程内存参与运算。"
    ],
    "aka": [
      "TLS key_block",
      "TLS Master Secret",
      "Extended Master Secret",
      "EMS RFC 7627",
      "TLCP 密钥派生",
      "SM4-CBC-SM3 密钥块",
      "SM4-GCM-SM3 密钥块",
      "key expansion",
      "client_write_key",
      "server_write_key",
      "client_write_MAC_key",
      "PMS to Master Secret",
      "tlsKeyGen"
    ]
  },
  "tlcpAnalyze": {
    "what": "国密 TLCP 1.1（GM/T 0024-2014 / GB/T 38636-2020）与 TLS 1.2 / 1.3 流量解析、双证书合规核验与离线密钥解密分析器——支持 PCAP / PCAPNG / 原始 TLS/TLCP 记录流，识别国密套件与版本协商，提取并校验证书链中的签名证书与加密证书双证书结构，并可在提供 NSS keylog、`masterSecret` 或 `preMasterSecret` 时认证解密 `ECC_SM4_CBC_SM3`、`ECC_SM4_GCM_SM3` 及 TLS 1.2 AES-GCM/CBC 会话载荷。",
    "principle": "**1. 容器与协议层解析（RFC 5246 / GM/T 0024-2014 / GB/T 38636-2020）**：\n- 自动识别 PCAP（LE/BE，微秒/纳秒）、PCAPNG（SHB/IDB/EPB/SPB）或裸 TLS/TLCP 记录字节流，并校验尾随截断与长度一致（拒绝把截断文件静默报 PASS）。\n- 准确区分 **TLCP 1.1 (`0x0101`)** 与 **TLS 1.0~1.3 (`0x0301..0x0304`)**，覆盖官方国密套件（`0xE011 ECDHE_SM4_CBC_SM3`、`0xE013 ECC_SM4_CBC_SM3`、`0xE019 IBC_SM4_CBC_SM3`、`0xE01B RSA_SM4_CBC_SM3`、`0xE051 ECDHE_SM4_GCM_SM3`、`0xE053 ECC_SM4_GCM_SM3`、`0xE059 IBC_SM4_GCM_SM3`、`0xE05B RSA_SM4_GCM_SM3`、`0x00C6 TLS_SM4_GCM_SM3`、`0x00C7 TLS_SM4_CCM_SM3`）与主流 AES 套件。\n- 严格按 `ChangeCipherSpec (type=20)` 切分明文握手区段与密文序列号计数起点（CCS 后的加密 `Finished` 与应用数据共享单向 64 位 `seq`）。\n\n**2. TLCP 双证书模型解析与合规性核验（GM/T 0024-2014 §7.4.2）**：\n与国际 TLS 单证书不同，TLCP 服务端 `Certificate` 消息必须按序携带两张独立证书：**证书 #1 为签名证书**（`KeyUsage` 应包含 `digitalSignature`），**证书 #2 为加密证书**（`KeyUsage` 应包含 `keyEncipherment` 或 `keyAgreement`），实现签名密钥与加密密钥物理分离。分析器提取每张证书的主体、签发者、SM2 曲线 OID (`1.2.156.10197.1.301`)、签名算法 OID (`1.2.156.10197.1.501`)、有效期、SHA-256 指纹并核对双证书分离合规性。\n\n**3. 离线已知密钥认证解密（含 RFC 7627 EMS 握手绑定）**：\n- 给定 `CLIENT_RANDOM` keylog、`masterSecret` 或 `preMasterSecret`（含对 `0x0017` EMS 自动串联完整明文握手消息算 `SM3(transcript)`），经 SM3-PRF 展开会话密钥；\n- **`ECC_SM4_CBC_SM3`**：取记录头 16 字节显式 IV 解密 SM4-CBC（无自动填充），常时间核对 TLS/TLCP 填充规则（末字节 $p$，共 $p+1$ 字节均等于 $p$）及 $\\mathrm{HMAC\\text{-}SM3}(K_{\\mathrm{mac}}, \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel 0x0101 \\parallel |P| \\parallel P)$；\n- **`ECC_SM4_GCM_SM3`**：拼合 4 字节 Salt 与 8 字节显式 Nonce 成 12 字节 GCM Nonce，构建 13 字节认证附加数据 $\\mathrm{AAD} = \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel \\mathrm{ver} \\parallel |P|$，验证 16 字节 SM4-GCM 标签后才释放明文；任一比特篡改均精确报 `MAC_MISMATCH` / `INVALID_TLS_PADDING` / `GCM_TAG_MISMATCH`。",
    "usage": "主输入：直接拖入 `.pcap` / `.pcapng` 文件或粘贴 Hex / Base64 编码的捕获/TLS 记录流。\n\n可选参数：\n- `srcIp` / `dstIp` / `port` / `sessionState`（`all` / `complete` / `incomplete`）：多会话流量精确过滤。\n- `keylog` / `masterSecret` / `preMasterSecret`（均标记 `sensitive: true`）：任选其一即可触发认证解密并导出 `c2s` / `s2c` 还原明文附件（`tlcp_sessionX_c2s.bin` / `_s2c.bin`）。",
    "examples": [
      {
        "in": "TLCP 1.1 ECC_SM4_CBC_SM3 (0xE013) PCAP 抓包 + masterSecret / CLIENT_RANDOM keylog",
        "out": "TLCP 1.1 (0x0101)",
        "desc": "国密 TLCP SM4-CBC-SM3 抓包解析与离线解密",
        "run": {
          "dir": "run",
          "inputHex": "160101061302000036010122222222222222222222222222222222222222222222222222222222222222221022222222222222222222222222222222e013000b0005d10005ce0001ff308201fb308201a1a003020102021404fd953222d0c9ba84e4d4ad3e24c09ecf27016a300a06082a811ccf550183753040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f74204341301e170d3236313230353039303135345a170d3239313230343039303135345a3044310b300906035504061302434e31163014060355040a0c0d544c43502054657374204f7267311d301b06035504030c14746c63702d7369676e2e6578616d706c652e636e3059301306072a8648ce3d020106082a811ccf5501822d03420004e6fbb95faca88fe44c4831c00ef26a76665e738684deba3d518da2479ad36e2a4d1962b30a2641f8a0b03e9474da1891dccb976291eba6f46c0b427c481bb171a3753073300c0603551d130101ff04023000300e0603551d0f0101ff0404030206c030130603551d25040c300a06082b06010505070301301d0603551d0e041604143b24960b62434ebd944ffe56c055a40f9638c224301f0603551d23041830168014482ff30a827672951a9e51100fc7caafc89b6e39300a06082a811ccf55018375034800304502207640a33ac60cdb6d71cf306175464313b652d4967affb01211a028157545bce5022100f0f35a640ec70a653c49619b809f3317dd642e027527ca7b42ecbcc5c5c3a8a70001fe308201fa308201a0a003020102021404fd953222d0c9ba84e4d4ad3e24c09ecf27016b300a06082a811ccf550183753040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f74204341301e170d3236313230353039303135345a170d3239313230343039303135345a3043310b300906035504061302434e31163014060355040a0c0d544c43502054657374204f7267311c301a06035504030c13746c63702d656e632e6578616d706c652e636e3059301306072a8648ce3d020106082a811ccf5501822d034200041aa53af0f1d749134d036663120d67dee36583435ccb547fd8417a8b67ece16b0006dac720d5a01fe50eadc5ba9436c7b5abf6af28317a5995acd18bff58b6a2a3753073300c0603551d130101ff04023000300e0603551d0f0101ff04040302033830130603551d25040c300a06082b06010505070301301d0603551d0e041604145b13b7f091b327d5a4861dca8368b8beca4d9500301f0603551d23041830168014482ff30a827672951a9e51100fc7caafc89b6e39300a06082a811ccf550183750348003045022019f0d9ec18b057ab756a1b790cd5a99c97b10fb50781ac725d3f74369edbae39022100868a2da5d1962e3c938e03ee03c0b4914acffe855e072b8875a843ba51277a810001c8308201c43082016aa003020102021432e3326da1fa7290f1b1484151182c550ec15de7300a06082a811ccf550183753040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f74204341301e170d3236313230353039303135345a170d3336313230323039303135345a3040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f742043413059301306072a8648ce3d020106082a811ccf5501822d034200040fd3f0a8320866ee2b6da25d518c11398e81eb18cdf768a92b88fa5f89e27d5d5cbae07f3528dd6bace65305a9cf6a7a21bd4efaf995f9d301fb764a5e295674a3423040300f0603551d130101ff040530030101ff300e0603551d0f0101ff040403020106301d0603551d0e04160414482ff30a827672951a9e51100fc7caafc89b6e39300a06082a811ccf550183750348003045022100c7fabe6118b9ed0e339247fd0897f36ea41e45534643f47c0b598e3cfe84c9be02204b807e963090cbcb5f5fdbd3894d4829eb2bec279b37d0c66ce224eeab18eb890e0000001401010001011601010050b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b05286d8c9fac02a9ce327f8a5916447492743a32be888b253bdc3d844bfceb34f94091e7832897e204a7be2408928c9e4a61ed60f9f5d651073ebd5ae565c45c41701010090b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b188445d016b62dfb782181cf064e522d0e51524a531ff3b911c0e88c67c5666d09934b223c62e91e50c5e314ab0270556bf29d1b8279939ae385a0c26f025225068c864e5295b1f7ac873f3fd708a2dc5c4a823bde806dab9f034fa9adcd7c980ca006ebe520493b2c4b2a4560966205f7ea1131a6c413ebee9215fe4a67ddf42",
          "params": {},
          "match": "contains"
        }
      },
      {
        "in": "TLCP 1.1 ECC_SM4_GCM_SM3 (0xE053, 含 EMS 0x0017) PCAPNG 抓包 + preMasterSecret",
        "out": "TLS_SM4_GCM_SM3 (0x00c6)",
        "desc": "TLCP SM4-GCM-SM3 + EMS 扩展主密钥全链路还原",
        "run": {
          "dir": "run",
          "inputHex": "d4c3b2a1020004000000000000000000ffff00000100000000f1536500000000360000003600000002000000000202000000000108004500002800010000400600000a1400010a140002c35101bb000003e8000000005002ffff0000000000f15365e8030000360000003600000002000000000102000000000208004500002800010000400600000a1400020a14000101bbc35100001388000003e95012ffff0000000000f15365d0070000360000003600000002000000000202000000000108004500002800010000400600000a1400010a140002c35101bb000003e9000013895010ffff0000000000f15365b80b0000730000007300000002000000000202000000000108004500006500010000400600000a1400010a140002c35101bb000003e9000013895018ffff000000001603030038010000340303e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e100000400c6130101000007002b000302030400f15365a00f00007d0000007d00000002000000000102000000000208004500006f00010000400600000a1400020a14000101bbc35100001389000004265018ffff0000000016030300420200003e0303e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2102222222222222222222222222222222200c6000006002b0002030400f1536588130000630000006300000002000000000102000000000208004500005500010000400600000a1400020a14000101bbc351000013d0000004265018ffff0000000017030300287a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a00f1536570170000360000003600000002000000000202000000000108004500002800010000400600000a1400010a140002c35101bb00000426000013fd5011ffff0000000000f15365581b0000360000003600000002000000000102000000000208004500002800010000400600000a1400020a14000101bbc351000013fd000004275011ffff00000000",
          "params": {},
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\mathrm{MAC}_{\\mathrm{TLCP\\text{-}CBC}} = \\mathrm{HMAC}_{\\mathrm{SM3}}(K_{\\mathrm{mac}},\\; \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel \\mathrm{ver} \\parallel \\mathrm{len}(P) \\parallel P)",
        "caption": "GM/T 0024-2014 TLCP CBC 记录完整性校验构造"
      },
      {
        "tex": "\\mathrm{Nonce}_{96} = \\mathrm{write\\_IV}_{32} \\parallel \\mathrm{nonce\\_explicit}_{64}, \\qquad \\mathrm{AAD}_{13} = \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel \\mathrm{ver} \\parallel \\mathrm{len}(P)",
        "caption": "SM4-GCM / AES-GCM TLS 记录 96 位 Nonce 与 13 字节 AAD 布局"
      }
    ],
    "tips": [
      "TLCP 与 TLS 1.2 CBC 的填充字节与 PKCS#7 差 1：1 字节填充为 `0x00`（`padding_length = 0`），16 字节整块填充为 16 个 `0x0f`；校验失败或 MAC 不符绝不释放明文。",
      "若抓包中 TLS 1.3（`0x0304` / `0x1301` / `0x00C6`）协商成功，分析器可完整展示握手与套件信息，但会明确拒绝对其使用 TLCP/TLS1.2 PRF 解密（TLS 1.3 使用 HKDF 多期密钥调度）。",
      "TLCP 双证书缺任一张或 KeyUsage 错位时，工具会在双证书合规栏明确标出具体违例项。"
    ],
    "aka": [
      "TLCP 解析",
      "国密 SSL 分析",
      "国密 TLS 抓包",
      "TLCP 双证书",
      "GM/T 0024",
      "GB/T 38636",
      "ECC_SM4_CBC_SM3",
      "ECC_SM4_GCM_SM3",
      "ECDHE_SM4_GCM_SM3",
      "TLCP 离线解密",
      "国密 PCAP 解密",
      "签名证书 加密证书",
      "tlcpAnalyze"
    ]
  }
};
