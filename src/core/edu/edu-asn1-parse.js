/*
 * edu-asn1-parse.js — asn1Parse 中文科普卡分片。
 * 契约：纯数据导出对象、无 import、无副作用；aka >= 15；所有示例附可执行 run 规格。
 */
export default {
  asn1Parse: {
    what: "独立通用 ASN.1 / DER 结构解析器（ITU-T X.690 02/2021）：将 X.509 证书、PKCS#1/#7/#8/#10/#12、国密数字信封、电子印章、OCSP 与时间戳令牌等二进制 TLV 数据还原为带偏移量、长度、OID 语义及 DER 合规告警的结构树或 JSON AST。",
    principle:
      "ASN.1（Abstract Syntax Notation One）是密码学与安全协议中最常用的数据描述语言，而 DER（Distinguished Encoding Rules，ITU-T X.690 / ISO/IEC 8825-1）规定了每种值的唯一确定性二进制序列化，以便数字签名对字节流做精确哈希。\n\n每个节点由三段组成——标签（Tag）、长度（Length）与内容（Value）：\n- **Tag**：首字节高 2 位决定标签类（Universal / Application / Context-Specific / Private），第 6 位区分原始类型（Primitive）与构造类型（Constructed），低 5 位为标签号；当低 5 位全为 `1`（`0x1F`）时，后续字节按 Base-128 变长编码表示高编号标签。\n- **Length**：首字节小于 `0x80` 为短定长；大于 `0x80` 时低 7 位指示后续长度字节数（大端整数）；BER 允许构造类型用 `0x80 ... 0x00 0x00` 表示不定长，但严格 DER（X.690 §10.1）强制使用最短定长。\n- **OID 与整数**：`OBJECT IDENTIFIER` 前两段合并为 $40 X + Y$，后续每段以 Base-128 变长编码；`INTEGER` 采用最小长度大端有符号补码，正数若最高位为 `1` 需补单个前导 `0x00`。本工具同时支持递归展开 `OCTET STRING` 与 `BIT STRING` 内部封装的合法 DER 结构（如 X.509 扩展项与 SPKI 公钥）。",
    formulas: [
      { tex: "\\text{TLV} = \\underbrace{\\text{Tag}}_{1\\text{--}k\\text{ B}} \\;\\|\\; \\underbrace{\\text{Length}}_{1\\text{--}m\\text{ B}} \\;\\|\\; \\underbrace{\\text{Value}}_{L\\text{ B}}", caption: "ITU-T X.690 标签-长度-值基本帧结构" },
      { tex: "v_0 = 40 \\cdot a_0 + a_1, \\qquad a_k = \\sum_{i=0}^{r-1} (b_i \\bmod 128)\\cdot 128^{r-1-i}", caption: "OBJECT IDENTIFIER 首弧合并与 Base-128 VLQ 解码" },
    ],
    usage:
      "直接粘贴 PEM（支持多块）、Hex、Base64，或拖入 `.der` / `.cer` / `.crt` / `.pem` / `.p7b` / `.crl` / `.csr` / `.key` 文件：\n- `inputFormat`：默认 `auto` 自动识别，也可显式固定 `pem` / `hex` / `base64` / `raw`；\n- `outputFormat`：`tree` 输出带偏移与 `hl+l` 的缩进树（对标 `openssl asn1parse`），`json` 输出可机读 JSON AST，`summary` 输出字节/节点统计、OID 清单与 DER 合规结论；\n- `strictDer`：开启后按 X.690 §10–§11 拒绝 BER 不定长、非最小长度/整数、非 `0x00/0xFF` 布尔值与尾随字节；\n- `expandNested`：默认开启，自动尝试解析内嵌于 `OCTET STRING` / `BIT STRING` 中的完整 DER 子树。",
    examples: [
      {
        in: "301306072a8648ce3d020106082a811ccf5501822d",
        param: "inputFormat=hex, outputFormat=tree",
        out: "sm2p256v1",
        desc: "解析 SM2 椭圆曲线 AlgorithmIdentifier（id-ecPublicKey + sm2p256v1 OID 1.2.156.10197.1.301）",
        run: {
          dir: "run",
          params: {
            inputFormat: "hex",
            outputFormat: "tree",
            strictDer: false,
            expandNested: true,
            startIndex: 0,
          },
          match: "contains",
        },
      },
      {
        in: "3045022100f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b30220b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa",
        param: "inputFormat=hex, outputFormat=tree, strictDer=true",
        out: "DER: COMPLIANT",
        desc: "严格 DER 模式解析标准 SM2 签名 SEQUENCE{ INTEGER r, INTEGER s }（含正整数 0x00 符号填充）",
        run: {
          dir: "run",
          params: {
            inputFormat: "hex",
            outputFormat: "tree",
            strictDer: true,
            expandNested: true,
            startIndex: 0,
          },
          match: "contains",
        },
      },
      {
        in: "302a300f0603551d130101ff040530030101ff30170603551d0e0410040e0102030405060708090a0b0c0d0e",
        param: "inputFormat=hex, outputFormat=summary, expandNested=true",
        out: "basicConstraints",
        desc: "展开内嵌在 OCTET STRING 中的 X.509 BasicConstraints 与 SKI 扩展并输出摘要",
        run: {
          dir: "run",
          params: {
            inputFormat: "hex",
            outputFormat: "summary",
            strictDer: false,
            expandNested: true,
            startIndex: 0,
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "日常排查证书、签章或 CMS 互操作异常时，优先开启 `expandNested` 查看扩展项与公钥内层结构，再切 `strictDer` 捕捉非最小长度或 BER 不定长编码。",
      "解析含私钥的 PEM/DER 文件仅在本地浏览器内存完成、不会外发，但导出或复制 AST 前请注意脱敏保存位置。",
      "内置预算上限为 2 MiB、最大嵌套深度 32、最大节点数 10000，遇到极端畸形构造数据会显式报错而不会卡死页面。",
    ],
    aka: [
      "ASN.1", "ASN.1 解析", "DER 解析", "BER 解析", "TLV 解析", "X.690",
      "ISO 8825-1", "ASN.1 TLV", "DER TLV", "ASN.1 解码器", "DER 解码",
      "PEM ASN.1", "OID 解析", "Abstract Syntax Notation One",
      "openssl asn1parse", "asn1parse", "证书 DER 树", "国密 OID 查询",
    ],
  },
};
