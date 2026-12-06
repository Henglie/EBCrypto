/*
 * edu-protocol-eval-suite.js — 智能卡 APDU / USB CCID UKey / IPsec / HAR 1.2 协议解析科普卡（中文）。
 * 纯数据模块，无副作用、无 import。
 */
export default {
  apduParse: {
    what: "ISO/IEC 7816-4 智能卡 APDU 与 BER-TLV 解析器：拆解智能卡命令 APDU（全部 7 种 Case）与响应 APDU（Data + SW1-SW2），并自动展开 FCI/FCP/EMV/PBOC BER-TLV 模板。",
    principle:
      "**1. 命令 APDU 七种结构（ISO/IEC 7816-4 §5.1）**\n" +
      "命令头固定 4 字节：`CLA | INS | P1 | P2`。其中 `CLA` 编码行业分类、逻辑通道（`ch 0..19`）、命令链（chaining）及安全报文（SM）标志；随后根据体长严格分为 7 类：\n" +
      "- **Case 1**：4 字节，无 $L_c$ 无 $L_e$；\n" +
      "- **Case 2S / 2E**：仅期望响应长度 $L_e$，短格式 5 字节（`0x00` 表示 $N_e=256$），扩展格式 7 字节（`00 B1 B2`，`0000` 表示 $N_e=65536$）；\n" +
      "- **Case 3S / 3E**：仅命令数据 $L_c \\parallel Data$，短格式 $5+L_c$ 字节，扩展格式 `00 Lc1 Lc2` 共 $7+L_c$ 字节；\n" +
      "- **Case 4S / 4E**：同时带 $L_c \\parallel Data$ 与 $L_e$，短格式 $6+L_c$ 字节，扩展格式 $9+L_c$ 字节。\n\n" +
      "**2. 响应 APDU 与状态字 SW1-SW2（ISO/IEC 7816-4 §5.1.3）**\n" +
      "响应体为可选 `Data` 加末尾 2 字节 `SW1 SW2`：`9000` 表示正常完成；`61XX` 提示仍有 `XX` 字节可通过 `GET RESPONSE (00 C0 00 00 XX)` 取回；`63CX` 给出剩余验证次数 `X`；`6CXX` 提示需以 `Le=XX` 重发；`6982`/`6A82`/`6D00`/`6E00` 等对应安全状态或参数错误。\n\n" +
      "**3. BER-TLV 解码**：支持单字节与多字节标签（如 `5F20`、`9F26`、`BF0C`）、短/长长度编码及构造型嵌套展开。",
    usage:
      "输入单条 Hex/Base64，或粘贴带 `>>` / `<<`（或 `C-APDU:` / `R-APDU:`）的多行交互日志。可指定方向（自动/命令/响应）、是否展开 BER-TLV，以及可读报告或 JSON 输出。",
    examples: [
      {
        in: "00 A4 04 00 08 A0 00 00 03 33 01 01 01 00",
        param: "direction=auto, decodeTlv=true",
        out: "[Command APDU] Case 4S (Short) | len=14 B",
        desc: "PBOC 应用选择命令 (Case 4S: Lc=8, Le=256)",
        run: { dir: "run", params: { direction: "auto", decodeTlv: true }, match: "contains" },
      },
      {
        in: "6F 0E 84 07 A0 00 00 03 33 01 01 A5 03 50 01 41 90 00",
        param: "direction=response, decodeTlv=true",
        out: "Tag 6F (File Control Information (FCI) Template)",
        desc: "带 FCI BER-TLV 模板的 SELECT 响应 APDU (SW=9000)",
        run: { dir: "run", params: { direction: "response", decodeTlv: true }, match: "contains" },
      },
    ],
    tips: [
      "短格式中字节 `0x00` 作为 `Le` 代表 256 字节，而在扩展格式 `00 00 00` 中作为 `Le` 代表 65536 字节。",
      "批量分析智能卡通信日志时，用 `>>` 标记主机命令、`<<` 标记卡片响应即可一次输出整段会话。",
      "若命令数据长度与 `Lc` 不一致或报文不足 4 字节，解析器会严格报错而非猜测补齐。",
    ],
    aka: [
      "APDU 解析", "ISO 7816-4", "ISO/IEC 7816-4", "智能卡 APDU", "C-APDU",
      "R-APDU", "BER-TLV", "SW1 SW2", "Case 4E", "SELECT AID",
      "智能卡指令", "smartcard apdu", "PBOC APDU", "GlobalPlatform APDU",
    ],
  },

  ukeyPacketParse: {
    what: "USB CCID 1.1 与智能密码钥匙（UKey）报文解析器：解析 Bulk-OUT / Bulk-IN 10 字节协议头及 USBPCAP/PCAPNG 抓包，按 `bSeq` 配对并自动解码内嵌 ATR、ISO/IEC 7816-4 APDU 与 GM/T 0016/0017 SKF 交互。",
    principle:
      "**1. USB CCID Rev 1.1 10 字节固定消息头**\n" +
      "每条 CCID 帧以小端序封装：`bMessageType (1B) | dwLength (4B LE) | bSlot (1B) | bSeq (1B) | 消息专有字段 (3B)`，后随 `dwLength` 字节载荷。\n" +
      "- **Bulk-OUT (PC → 读卡器/UKey)**：`0x62 PC_to_RDR_IccPowerOn`（上电复位）、`0x63 PowerOff`、`0x65 GetSlotStatus`、`0x6F XfrBlock`（传输 APDU/TPDU）、`0x61 SetParameters`、`0x6C GetParameters`、`0x6A Escape`（厂商/SKF 扩展）；\n" +
      "- **Bulk-IN (读卡器/UKey → PC)**：`0x80 RDR_to_PC_DataBlock`（返回 ATR 或响应 APDU）、`0x81 SlotStatus`、`0x82 Parameters`、`0x83 Escape`，并在 `bStatus`/`bError` 中指示 ICC 状态与命令执行结果。\n\n" +
      "**2. 内嵌协议与抓包配对**\n" +
      "对 `0x62 ↔ 0x80` 返回的复位应答按 ISO/IEC 7816-3 解析 `TS/T0/TAi..TDi/历史字节/TCK`；对 `0x6F ↔ 0x80` 自动调用 ISO/IEC 7816-4 APDU 解析并标注 GM/T 0016 / GM/T 0017 SKF 智能密码钥匙常用指令（如 `SKF_VerifyPIN`、`SKF_GenRandom`、`SKF_GenECCKeyPair`、`MSE`/`PSO`）；支持直接解析 `LINKTYPE 249` (USBPCAP) 及 `189/220` USB 抓包。",
    usage:
      "粘贴单帧或多帧连续 CCID Hex/Base64，或直接拖入 USBPCAP / PCAPNG 抓包文件。支持输出可读配对摘要报告或结构化 JSON。",
    examples: [
      {
        in: "62000000000001010000800800000000010000003b640000534b4631",
        param: "inputEnc=hex",
        out: "[ATR] Direct (0x3B) | Protocols: T=0 | Historical (4 B): 53 4B 46 31",
        desc: "PC_to_RDR_IccPowerOn (bSeq=1) 与 RDR_to_PC_DataBlock ATR 配对",
        run: { dir: "run", params: { inputEnc: "hex" }, match: "contains" },
      },
      {
        in: "6f0800000000020000008020000003313233800200000000020000009000",
        param: "inputEnc=hex",
        out: "SKF_VerifyPIN",
        desc: "XfrBlock 携带 GM/T 0016 VERIFY PIN 命令及 9000 响应配对",
        run: { dir: "run", params: { inputEnc: "hex" }, match: "contains" },
      },
    ],
    tips: [
      "USB CCID 帧头中的 `dwLength` 为小端序 32 位整数，而内嵌 ISO/IEC 7816-4 APDU 与 TLV 仍为大端序。",
      "解析 USBPCAP 文件时会自动跳过零长度 URB 握手包，仅提取 Bulk 端点上的有效 CCID 帧并按 `(bus, device, bSlot, bSeq)` 匹配命令与响应。",
      "`0x6A / 0x83 Escape` 通道常用于传输国产 UKey 的 SKF 厂商专有扩展指令。",
    ],
    aka: [
      "USB CCID", "CCID 1.1", "USB CCID 1.1", "UKey 解析", "智能密码钥匙",
      "GM/T 0016", "GM/T 0017", "SKF", "USBPCAP", "XfrBlock",
      "IccPowerOn", "ATR 解析", "RDR_to_PC_DataBlock", "USB 智能卡抓包",
    ],
  },

  ipsecParse: {
    what: "IPsec / IKE / GM/T 0022-2014 报文解析器：解析 IKEv1 (RFC 2409)、IKEv2 (RFC 7296)、GM/T 0022-2014 国密 IPSec VPN、NAT-T (UDP 4500)、ESP (Proto 50) 与 AH (Proto 51) 原始报文及 PCAP/PCAPNG 抓包。",
    principle:
      "**1. 28 字节 ISAKMP / IKE 固定头（RFC 2409 / RFC 7296）**\n" +
      "结构为 `Initiator SPI (8B) | Responder SPI (8B) | Next Payload (1B) | Version (1B) | Exchange Type (1B) | Flags (1B) | Message ID (4B) | Length (4B BE)`。随后按 `Next Payload` 链表逐跳遍历各载荷（`SA`、`Proposal`、`Transform`、`KE`、`IDi`/`IDr`、`CERT`、`CERTREQ`、`AUTH`、`Nonce`、`Notify`、`Delete`、`Vendor ID`、`TSi`/`TSr`、`SK`）。\n\n" +
      "**2. 国密 GM/T 0022-2014 与标准算法套件**\n" +
      "在 `SA -> Proposal -> Transform` 中同时识别 RFC 7296/2409 标准算法（AES-CBC/GCM、ChaCha20-Poly1305、HMAC-SHA2、MODP/ECP/Curve25519）与 **GM/T 0022-2014** 商用密码变换（`SM1-CBC`、`SM4-CBC`、`SM4-GCM`、`SM3`/`HMAC-SM3`、`SM2` 签名与 SM2-256 群）。\n\n" +
      "**3. NAT-T 与传输保护头**\n" +
      "UDP 4500 上前缀 `00000000` Non-ESP Marker 按 RFC 3948 剥离后进入 IKE 解析，非零前导按 UDP 封装 ESP 解析；同时拆解 IP 协议号 `50` (ESP: `SPI | Seq | EncryptedPayload`) 与 `51` (AH: `NextHeader | PayloadLen | SPI | Seq | ICV`)。",
    usage:
      "拖入 PCAP/PCAPNG 或粘贴单包 Hex/Base64；`proto=auto` 自动区分 PCAP、NAT-T、IPv4/IPv6 与裸 IKE，解析裸 ESP/AH 字节时可切换 `proto=esp` 或 `proto=ah`。",
    examples: [
      {
        in: "112233445566778800000000000000002120220800000000000000440000002800000024010100030300000c01000014800e008003000008020000050000000804000013",
        param: "proto=ike, inputEnc=hex",
        out: "ENCR: ENCR_AES_GCM_16 [Key Length=128 bits]",
        desc: "IKEv2 IKE_SA_INIT SA 提议 (AES-GCM-16 + PRF-SHA2-256 + ECP-256)",
        run: { dir: "run", params: { proto: "ike", inputEnc: "hex" }, match: "contains" },
      },
      {
        in: "112233445566778800000000000000000110020000000000000000540000003800000001000000010000002c01010001000000240101000080010081800200808003008080040080800b0001000c000400007080",
        param: "proto=ike, inputEnc=hex",
        out: "SM4-CBC (GM/T 0022-2014)",
        desc: "IKEv1 / GM/T 0022-2014 国密 SA 提议 (SM4-CBC + SM3 + SM2)",
        run: { dir: "run", params: { proto: "ike", inputEnc: "hex" }, match: "contains" },
      },
    ],
    tips: [
      "IKEv1 若头部置位 `Encryption (0x01)`，后续载荷已加密，解析器会显式标注并停止明文载荷遍历。",
      "RFC 3948 NAT-T 在 UDP 4500 复用 IKE 与 ESP：前 4 字节为 `00000000` 时为 IKE 控制信令，否则为 ESP 封装包。",
      "AH 头部总字节数按 `(PayloadLen + 2) × 4` 计算（RFC 4302 §2.2）。",
    ],
    aka: [
      "IPsec 解析", "IKEv1", "IKEv2", "RFC 2409", "RFC 7296",
      "GM/T 0022-2014", "国密 IPSec", "ISAKMP", "ESP 解析", "AH 解析",
      "NAT-T 4500", "SM4 IPsec", "IKE SA Proposal", "ipsec packet parse",
    ],
  },

  harParse: {
    what: "W3C HAR 1.2 HTTP 归档离线解析与安全取证工具：在不联网前提下统计 HAR 归档概览、按 URL/方法/状态码过滤，并提取敏感认证头、Cookie 属性、JWT 解码、明文 HTTP 凭据泄漏及 Base64/JSON 响应体。",
    principle:
      "**1. W3C HAR 1.2 结构与指标聚合**\n" +
      "校验根对象 `log` 与 `log.entries` 数组，汇总 `creator`/`browser`/`pages` 与逐条 `request`/`response`/`timings`，统计 HTTP 状态码分布、请求方法、MIME 类型、HTTPS/HTTP 传输比例与耗时（`dns`/`connect`/`ssl`/`send`/`wait`/`receive`）。\n\n" +
      "**2. 离线安全与取证审计视图**\n" +
      "- **Tokens (`tokens`)**：正则检出 Header / Cookie / URL / Body 中的 JWT（三段式 Base64URL），本地解码 Header 与 Payload 并高亮 `alg=none` 等异常；\n" +
      "- **明文风险**：标记在非 TLS 的 `http://` 通道上发送 `Authorization`、`Cookie`、`X-API-Key` 或表单凭据字段的请求；\n" +
      "- **Headers / Cookies**：审计 `Set-Cookie` 是否缺失 `HttpOnly` / `Secure`，以及 HTML/JSON 响应缺失 HSTS/CSP/`X-Content-Type-Options` 或危险 CORS 通配配置；\n" +
      "- **Bodies (`bodies`)**：自动解码 `encoding: \"base64\"` 响应体、识别二进制魔数并展开 JSON 内容。",
    usage:
      "粘贴 HAR 1.2 JSON 文本或拖入 `.har` 文件；通过 `extractMode` 切换 `summary`/`entries`/`headers`/`cookies`/`tokens`/`bodies` 视图，并可按 `urlFilter`、`methodFilter`、`statusFilter` 精确筛选。",
    examples: [
      {
        in: '{"log":{"version":"1.2","creator":{"name":"TestAgent","version":"1.0"},"entries":[{"startedDateTime":"2026-12-05T00:00:00Z","time":42,"request":{"method":"GET","url":"https://api.example.test/v1/me","headers":[{"name":"Authorization","value":"Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhZG1pbiJ9."}]},"response":{"status":200,"statusText":"OK","headers":[],"content":{"size":11,"mimeType":"application/json","text":"eyJvayI6dHJ1ZX0=","encoding":"base64"}}}]}}',
        param: "extractMode=tokens",
        out: "CRITICAL: alg=none (unsigned JWT)",
        desc: "检出并本地解码 Authorization Bearer JWT 令牌",
        run: { dir: "run", params: { extractMode: "tokens" }, match: "contains" },
      },
      {
        in: '{"log":{"version":"1.2","creator":{"name":"TestAgent","version":"1.0"},"entries":[{"startedDateTime":"2026-12-05T00:00:00Z","time":12,"request":{"method":"GET","url":"https://api.example.test/v1/me","headers":[]},"response":{"status":200,"statusText":"OK","headers":[],"content":{"size":11,"mimeType":"application/json","text":"eyJvayI6dHJ1ZX0=","encoding":"base64"}}}]}}',
        param: "extractMode=bodies",
        out: 'JSON: {"ok":true}',
        desc: "解码 Base64 编码的 JSON 响应体",
        run: { dir: "run", params: { extractMode: "bodies" }, match: "contains" },
      },
    ],
    tips: [
      "所有 JWT 解码、Base64 还原与头部分析均 100% 在本地完成，适合审计含真实会话令牌的抓包归档。",
      "`statusFilter` 支持单码（`200`）、状态类（`4xx`）与区间（`400..499`）。",
      "`urlFilter` 支持大小写不敏感子串或 `/pattern/flags` 正则格式。",
    ],
    aka: [
      "HAR 解析", "HAR 1.2", "W3C HAR 1.2", "HTTP Archive", "har 取证",
      "HAR 令牌提取", "HAR JWT 提取", "HAR Cookie 审计", "HAR Base64 解码", "HAR 安全分析",
      "HTTP 归档分析", "har analyzer", "网络日志解析", "HTTP session forensics",
    ],
  },
};
