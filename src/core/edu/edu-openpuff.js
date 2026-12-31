/*
 * edu-openpuff.js — OpenPuff 多载体隐写与取证中文科普卡数据分片（纯数据，无副作用）。
 */
export default {
  openPuffTool: {
    what: "多载体隐写结构取证与三层口令离散 LSB 工作台：分析 BMP / PNG / JPEG / WAV / MP3 / PDF / MP4 等 OpenPuff 常见载体容量与异常线索，并支持 24/32-bit BMP 与 16-bit PCM WAV 的三口令加白离散嵌入与认证提取。",
    principle:
      "OpenPuff 的核心思路是把隐藏数据经过**多层口令派生、流式加密、加白（Whitening）与伪随机位置打散**后再写入载体低比特位，避免顺序 LSB 带来的明显统计峰值。\n\n" +
      "本工作台提供两类能力：\n" +
      "1. **载体取证与容量审计（`inspect`）**：解析 BMP、PNG、JPEG、WAV、MP3、PDF、MP4/3GP 等常见载体容器，计算 `Level 1 / 2 / 4` 位选择级别下的理论容量，统计未压缩载体的 LSB `1`-位占比与卡方值 $\\chi^2$，并标记尾部附加数据、非标准 PNG 块、MP3 `private` 位、PDF 多重 `%%EOF` 与 MP4 `free/skip` 块等线索。\n" +
      "2. **三口令离散隐写工作台（`hide` / `unhide`）**：针对无损 `24/32-bit` BMP 与 `16-bit` PCM WAV，以三层口令 $(A, B, C)$ 经 2048 轮迭代 HMAC-SHA256 派生出独立的加密密钥 $K_{\\mathrm{enc}}$、置换密钥 $K_{\\mathrm{perm}}$、加白密钥 $K_{\\mathrm{white}}$ 与认证密钥 $K_{\\mathrm{mac}}$，构造带 `16` 字节 HMAC-SHA256 校验标签的 `OPWB` 认证帧，经 SHA-256 CTR 加白加密后按确定性 Fisher-Yates 置换写入离散槽位。\n\n" +
      "```text\n" +
      "OPWB Frame (26 + N bytes):\n" +
      "[0..3]   Magic = \"OPWB\" (4F 50 57 42)\n" +
      "[4]      Version = 1\n" +
      "[5]      Bit-selection level (1 | 2 | 4)\n" +
      "[6..9]   Payload length N (uint32 BE)\n" +
      "[10..25] HMAC-SHA256(K_mac, header[0..9] || payload)[0..15]\n" +
      "[26..]   Payload bytes (N bytes)\n" +
      "```\n\n" +
      "**格式边界说明**：`hide` / `unhide` 使用自包含 Apache-2.0 `OPWB` 帧格式，与原版 OpenPuff v4.01 的 LGPL `libObfuscate` 16 密码级联格式不二进制互通；检测外部 OpenPuff 样本请使用 `inspect` 模式。",
    formulas: [
      {
        tex: "C_{\\mathrm{payload}} = \\left\\lfloor \\frac{S \\cdot L}{8} \\right\\rfloor - 26 \\quad (L \\in \\{1, 2, 4\\})",
        caption: "载体可用字节容量与槽位数 S、位选择级别 L 及 26 字节认证头的关系",
      },
      {
        tex: "\\chi^2 = \\sum_{k=0}^{127} \\frac{(n_{2k} - \\bar{n}_k)^2 + (n_{2k+1} - \\bar{n}_k)^2}{\\bar{n}_k}, \\qquad \\bar{n}_k = \\frac{n_{2k} + n_{2k+1}}{2}",
        caption: "成对值（PoV）卡方统计量，用于辅助评估未压缩载体 LSB 异常",
      },
    ],
    usage:
      "拖入载体文件或粘贴 Hex / Base64：\n" +
      "1. `mode = inspect`：查看格式结构、各级别容量、LSB 卡方统计与异常取证线索。\n" +
      "2. `mode = hide`：对 24/32-bit BMP 或 16-bit PCM WAV 填写主口令 `passwordA`（可选加填 `passwordB` / `passwordC`）、选择 `level`（1/2/4）与 `payload`，生成离散隐写文件供下载。\n" +
      "3. `mode = unhide`：使用相同三层口令与 `level` 从隐写载体中验证 HMAC 并还原原始内容。",
    examples: [
      {
        in: "424d460000000000000036000000280000000200000002000000010018000000000010000000130b0000130b000000000000000000001020304050600000708090a0b0c00000",
        param: "mode=inspect, inputEnc=hex",
        out: "载体格式: BMP (70 B)",
        desc: "解析 2×2 24-bit BMP 载体头、尺寸、容量与 LSB 统计。",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex" },
          match: "contains",
        },
      },
      {
        in: "255044462d312e370a25e2e3cfd30a312030206f626a0a3c3c2f46696c7465722f466c6174654465636f64653e3e0a656e646f626a0a2525454f460a2525454f46",
        param: "mode=inspect, inputEnc=hex",
        out: "PDF 含 2 个 %%EOF 增量尾",
        desc: "检测 PDF 版本、FlateDecode 流计数与多重 %%EOF 增量尾线索。",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex" },
          match: "contains",
        },
      },
    ],
    tips: [
      "遇到多载体隐写或提示「三层密码」时，先用 `inspect` 逐一排查尾部附加、MP3 `private` 位、PNG 扩展块与 PDF 多重 `%%EOF`。",
      "`hide` / `unhide` 要求 `passwordA`、`passwordB`、`passwordC` 与 `level` 完全一致；任一位出错都会因魔数或 HMAC-SHA256 校验失败而被明确拒绝。",
      "Level 1 仅改最低 1 bit，视觉与听觉失真最小；需要更大容量时再切到 Level 2 或 Level 4。",
    ],
    aka: [
      "OpenPuff",
      "openpuff",
      "OpenPuff 取证",
      "OpenPuff 工作台",
      "多载体隐写",
      "三层密码隐写",
      "离散 LSB",
      "加白隐写",
      "carrier chain",
      "Cosimo Oliboni",
      "BMP 隐写",
      "WAV 隐写",
      "MP3 隐写检测",
      "PDF 隐写检测",
      "OPWB",
      "steganography workbench",
    ],
  },
};
