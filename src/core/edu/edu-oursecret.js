/*
 * edu-oursecret.zh.js — OurSecret 容器取证与剥离中文科普卡数据分片（纯数据，无副作用）。
 */
export default {
  ourSecretTool: {
    what: "扫描并剖析 **OurSecret** 的 EOF 附加隐写容器（签名 `9E 97 BA 2A` 与 `40` 字节头部），计算尾部加密载荷香农熵，支持无损提取原始附加容器与无损剥离还原干净载体；私有加密载荷的口令解密需配合原版 Windows 程序（`oursecretLaunch`）。",
    principle:
      "与修改图像像素最低有效位（LSB）或 JPEG 变换域（DCT）系数的传统隐写不同，Windows 闭源免费隐写工具 **OurSecret** 采用**文件尾附加（EOF Appending）**机制：原始载体文件 $C$ 从字节 $0$ 到 $L_{\\mathrm{carrier}} - 1$ 保持原样不被改动，工具仅在载体文件尾（$\\mathrm{EOF}$）之后顺序拼接一个私有容器 $T$，形成 $F = C \\parallel T$。\n\n" +
      "公开数字取证资料确认，OurSecret 附加容器以固定 `4` 字节魔数 `9E 97 BA 2A` 开头，紧随 `36` 字节私有头部元数据，共同构成总长 $H = 40$ 字节的容器头；偏移 $+40$ 字节至文件末尾为长度 $L_{\\mathrm{payload}} = L_{\\mathrm{trailer}} - 40$ 的加密载荷字节流：\n\n" +
      "```text\n" +
      "[0 .. off-1]        : Original Carrier Bytes C (JPEG / PNG / WAV / ...)\n" +
      "[off .. off+3]      : Magic Signature = 9E 97 BA 2A (4 B)\n" +
      "[off+4 .. off+39]   : Proprietary Header Metadata (36 B, total header = 40 B)\n" +
      "[off+40 .. EOF-1]   : Encrypted Payload Stream P_enc (high Shannon entropy)\n" +
      "```\n\n" +
      "取证识别依赖三项可验证信号：\n" +
      "1. 全字节扫描所有 `9E 97 BA 2A` 偏移，对每处命中检查剩余长度 $L_{\\mathrm{trailer}} = L_{\\mathrm{total}} - \\mathrm{off}$；若 $L_{\\mathrm{trailer}} < 40$，则判定为**截断容器或载体正文中的偶发字节碰撞**，避免误报。\n" +
      "2. 对偏移 $+40$ 之后的载荷段计算香农熵 $H(P_{\\mathrm{enc}})$；真实加密载荷通常接近 $7.5\\text{--}8.0\\ \\mathrm{bits/byte}$ 的高随机分布。\n" +
      "3. 当压缩或媒体载体内部偶发出现 `9E 97 BA 2A` 时，默认按**最靠近 EOF 的末尾命中**（`occurrence = 0`）定位真正的附加容器起点，同时在剖析模式列出全部命中供人工核验。\n\n" +
      "**诚实边界声明**：OurSecret 为闭源 Delphi Windows 程序，其私有加密算法、填充格式与口令密钥派生（KDF）从未公开发布规范。本工具绝不伪造或猜测解密流程，仅提供无损检测、头部剖析、原始容器提取与载体剥离；需要凭口令解密载荷时，应通过本机 Windows 桥接调用 `oursecretLaunch` 在原版程序中解密。",
    formulas: [
      {
        tex: "L_{\\mathrm{total}} = L_{\\mathrm{carrier}} + L_{\\mathrm{trailer}}, \\qquad L_{\\mathrm{trailer}} = 40 + L_{\\mathrm{payload}} \\quad (L_{\\mathrm{trailer}} \\ge 40)",
        caption: "EOF 附加容器总长度、载体长度与 40 字节头部长度关系",
      },
      {
        tex: "C = F[0 : \\mathrm{off}), \\qquad T = F[\\mathrm{off} : L_{\\mathrm{total}}), \\qquad T[0 : 4) = \\texttt{9E 97 BA 2A}",
        caption: "无损载体剥离与原始附加容器切片边界",
      },
      {
        tex: "H_{\\mathrm{hdr}} = T[0 : 40), \\qquad P_{\\mathrm{enc}} = T[40 : L_{\\mathrm{trailer}})",
        caption: "40 字节容器头与后续私有加密载荷分区",
      },
      {
        tex: "H(P_{\\mathrm{enc}}) = -\\sum_{b=0}^{255} p(b)\\log_{2} p(b) \\in [0, 8]\\ \\mathrm{bits/byte}",
        caption: "加密载荷字节香农熵（真实密文通常位于 7.5 到 8.0 bits/byte）",
      },
    ],
    usage:
      "直接拖入待检文件（JPEG/PNG/WAV/PDF 等任意载体），或在输入框粘贴文件的 Hex / Base64 / DataURL 并设置 `inputEnc`（默认 `auto`）：\n" +
      "1. `mode = inspect`（默认）：全文扫描所有 `9E 97 BA 2A` 签名，报告载体魔数、每处命中的十进制与十六进制偏移、载体与尾部字节数、`40` 字节头部分解、加密载荷香农熵及截断告警。\n" +
      "2. `mode = extractTrailer`：自目标签名偏移至文件尾无损切出原始 `.ourse` 附加容器并导出下载文件，便于取证留档或与其他工具交叉核对。\n" +
      "3. `mode = stripCarrier`：移除尾部附加容器并逐字节还原干净原始载体（自动按魔数补齐 `.jpg`/`.png`/`.wav` 等扩展名），可用于比对载体哈希或排除尾部干扰。\n" +
      "4. `occurrence`：默认 `0` 自动选取最靠近 EOF 的末尾命中；若载体正文中偶发碰撞导致多处命中，可填 `1..N` 显式指定目标序号。",
    examples: [
      {
        in: "ffd8ffe000104a46494600010100000100010000ffd99e97ba2a0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f2021222324a3f15c89e4207b6d12c8903f56a7d4eb",
        param: "mode=inspect, inputEnc=hex",
        out: "载体字节: 22 B | 附加容器: 56 B",
        desc: "22 字节最小 JPEG 后附加 40 字节 OurSecret 头部与 16 字节载荷，在偏移 0x00000016 (22) 精确检出。",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex", occurrence: 0 },
          match: "contains",
        },
      },
      {
        in: "ffd8ffe000104a46494600010100000100010000ffd99e97ba2a0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f2021222324a3f15c89e4207b6d12c8903f56a7d4eb",
        param: "mode=stripCarrier, inputEnc=hex",
        out: "原始文件: 78 B -> 干净载体: 22 B（已移除尾部 56 B）",
        desc: "无损剥离 56 字节附加容器，导出与原图逐字节一致的 22 字节 JPEG 载体（oursecret_carrier_clean.jpg）。",
        run: {
          dir: "run",
          params: { mode: "stripCarrier", inputEnc: "hex", occurrence: 0 },
          match: "contains",
        },
      },
      {
        in: "89504e470d0a1a0a9e97ba2a0011223344556677",
        param: "mode=inspect, inputEnc=hex",
        out: "截断/疑似误报（剩余不足 40B 头部）",
        desc: "签名后仅余 12 字节（不足 40 字节完整头部），工具明确标记为截断或偶发字节碰撞。",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex", occurrence: 0 },
          match: "contains",
        },
      },
    ],
    tips: [
      "在拖入文件自动取证或 `trailerCarve` 中看到尾部起始魔数 `9E 97 BA 2A`（`OurSecret`）时，应第一时间切到本工具核对 `40` 字节头部完整性与载荷熵值。",
      "OurSecret 不会破坏载体像素或音频采样，使用 `stripCarrier` 还原后的载体与原始文件 SHA-256 完全一致，可辅助判断载体是否同时藏有 LSB/EXIF 等二层线索。",
      "若媒体压缩流中偶发出现 `9E 97 BA 2A`，`inspect` 会列出全部命中；通常最靠近 EOF 且剩余长度 $\\ge 40$ 字节的末尾命中才是真正的附加容器。",
      "如果某处命中剩余不足 `40` 字节，大概率是文件传输截断或普通二进制数据中的 `4` 字节巧合碰撞，不应将其误判为完整 OurSecret 容器。",
      "提取出完整容器确认属于 OurSecret 后，请优先从题干、EXIF、注释或前置步骤寻找口令，再在 Windows 下用 `oursecretLaunch` 启动原版程序完成解密。",
    ],
    aka: [
      "OurSecret",
      "Our Secret",
      "oursecret",
      "OurSecret 取证",
      "OurSecret 容器检测",
      "OurSecret 剥离",
      "OurSecret 提取",
      "OurSecret 魔数",
      "9E 97 BA 2A",
      "9e97ba2a",
      "OurSecret EOF",
      "40字节头隐写",
      "EOF 附加容器",
      "尾部附加隐写",
      "OurSecret trailer",
      "OurSecret carver",
      "OurSecret carrier strip",
      "私有容器取证",
    ],
  },
};
