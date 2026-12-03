/*
 * sssEFs v1.2 兼容文件加密科普卡（纯数据）。
 * 格式依据：52pojie 原帖 v1.2 与原始 Python 构建的静态字节码核对。
 */
export default {
  sssEFs: {
    what:
      "`sssEFs` 是吾爱破解论坛发布的 Windows 文件加密工具。本工具实现其 **v1.2 文件格式**：加密后保留原文件大部分字节，只异或文件头和按比例分布的若干字节，并把加密信息追加到文件尾。它可以与原版 Windows 工具互解。",
    principle:
      "设原文件大小为 `size`，加密字节数为 `rounds`，文件头加密字节数为 `headRounds`，随机字节列表为 `randoms`。\n\n" +
      "当 `rounds < size` 时，先处理文件头 `headRounds` 个字节，再以 `offset = int((size - headRounds) / (rounds - headRounds))` 为步长处理剩余位置；每个被选中的字节执行 `byte = byte XOR randoms[index mod rounds]`。当 `rounds >= size` 时，前 `size` 个字节全部异或。\n\n" +
      "尾部信息为 `AES-256-ECB(PKCS#7, JSON)`，密钥是 `MD5(口令 UTF-8)` 的 32 位十六进制 ASCII 字符串。JSON 保存原文件名、大小、随机列表、加密字节数和文件头字节数。随后追加 16 字节的 AES 加密长度字段，最后是带固定异或掩码的文件标识 `@sssEFs@`。\n\n" +
      "**安全边界**：这是为网盘防和谐设计的轻量格式，不是现代认证加密。正文大部分字节未变，尾部 AES-ECB 也没有 MAC；不能把它当作强保密或强完整性方案。",
    usage:
      "加密：选择「加密」，拖入任意文件，填写口令；需要与原版互通时保持默认文件标识 `sssEFs`、加密字节数 `4096`。输出 `<原文件名>.sssEFs`，原文件不会被修改。\n" +
      "解密：选择「解密」，拖入 `.sssEFs` 文件，填写相同口令和文件标识；工具校验尾标识、解密元数据并按记录恢复原文件。错误口令、标识不符、截断或元数据损坏会明确报错，不输出伪造成功。",
    examples: [
      {
        in: "任意二进制文件（含 NUL、非 UTF-8 字节）",
        param: "mode=encrypt, pwd=测试口令, signature=sssEFs, rounds=4096",
        out: "生成 <原文件名>.sssEFs；下载后可用本工具或原版 sssEFs 解密",
      },
      {
        in: "sample.bin.sssEFs",
        param: "mode=decrypt, pwd=测试口令, signature=sssEFs",
        out: "恢复 sample.bin，字节与原文件完全一致",
      },
    ],
    tips: [
      "默认 `rounds=4096` 与原版一致；增大它会异或更多字节，也会增加尾部随机列表体积。",
      "自定义 `signature` 会同时改变文件尾标识；解密必须填写同一个值。",
      "原版默认文件头加密字节数在 `rounds/32` 到 `rounds/8` 之间随机；本工具留空时按同范围取值。",
      "该格式不保护未选中的正文字节，也不要把它用于需要抗篡改证明的场景。",
      "口令只用于本次运算，请勿把真实口令写进公开夹具或分享配方。",
    ],
    aka: [
      "sssEFs 加密", "sssEFs 解密", "sssEFs 文件加密", "sssEFs 文件解密", "网盘防和谐加密",
      "sssEFs decrypt", "sssEFs encrypt", "sssEFs file encryption", "sssEFs compatible", "sssEFs v1.2",
      "文件头异或加密", "按比例异或文件", "sssEFs 格式", "sssEFs 容器", "sssEFs password",
    ],
  },
};
