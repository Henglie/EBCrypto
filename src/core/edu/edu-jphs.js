/*
 * edu-jphs.zh.js — JPHS v0.3 (jphide / jpseek) JPEG DCT 隐写科普卡（中文）。
 * 纯数据分片，无 import、无副作用。
 */
export default {
  jphsStego: {
    what: "JPHS（JP Hide & Seek）v0.3 双向 JPEG 系数域隐写：以口令驱动 `4` 路 `Blowfish-OFB` 伪随机流与 `256` 频段自适应稀疏调度表，在 `3` 分量基线/扩展顺序 JPEG 的量化 `DCT` 系数最低位或次低位隐藏与提取任意字节载荷，协议与原版 `jphide` / `jpseek` v0.3 命令行工具逐字节互通。",
    principle:
      "与顺序覆盖最低有效位的 `jsteg` 不同，Allan Latham（1998）设计的 `JPHS`（`jphide` / `jpseek` v0.3）按「低频优先、小幅值降权、尾部自适应稀疏」策略将载荷散布于量化 `DCT` 系数中（依据 ITU-T T.81 / ISO/IEC 10918-1 JPEG 8×8 自然行优先块结构、Bruce Schneier FSE 1993 Blowfish 密码与 Provos & Honeyman 2001 隐写分析规范）：\n\n" +
      "1. **载体 IV 抽取**：取亮度分量 `Y` 左上角第 `(0, 0)` 块自然序前 `8` 个量化 `DCT` 系数的低 `8` 位构成初始化向量 $\\mathrm{IV}_i = c_{0,0,0,i} \\bmod 256$（$0 \\le i \\le 7$）；这 `8` 个位置在嵌入全程保持只读，供提取端无歧义重建。\n" +
      "2. **4 路 Blowfish-OFB 伪随机流**：以 UTF-8 口令初始化标准大端 `Blowfish`（`18` 字 `P`-数组循环异或，有效吸收前 `72` 字节）。对 $\\mathrm{IV}$ 逐次循环左移 `1` 字节并加密生成 `4` 条独立 OFB 比特流 $S_0, S_1, S_2, S_3$（每 `64` 位迭代一次块加密），再加密左移 `4` 字节后的 $\\mathrm{IV}$ 得到校验块 $V$。\n" +
      "3. **256 频段表与模式过滤**：按 `(component, naturalPos, mode)` 预定义顺序遍历 `Y`/`Cb`/`Cr` 分量的 DC 与 AC 系数（`mode` 取值 `0, 1, 2, 3, -15, -7, -3`）：\n" +
      "   - 当 $\\mathrm{mode} \\ge 0$ 时操作幅值最低位 $|y| \\bmod 2$：对 $|y| \\le 1$ 以流 $S_0$ 降权（$\\mathrm{mode}=0$ 保留概率 $1/2$，$\\mathrm{mode} \\ge 1$ 经两次非短路测试保留概率 $1/4$）；$\\mathrm{mode}=2$ 与 $\\mathrm{mode}=3$ 额外叠加 $1/2$ 与 $1/4$ 采样；若 `y = 0` 需翻转为 `1`，则由流 $S_3$ 确定性选符号 `+1` 或 `-1`。\n" +
      "   - 当 $\\mathrm{mode} < 0$ 时跳过 $|y| \\le |\\mathrm{mode}|$ 的系数，以流 $S_0$ 经非短路或门以 $3/4$ 概率保留，并读写幅值次低位 $\\lfloor |y| / 2 \\rfloor \\bmod 2$（由于 $|\\mathrm{mode}| \\in \\{3, 7, 15\\} = 2^k - 1$，翻转第 `1` 位不会越过阈值边界）。\n" +
      "4. **尾部自适应稀疏（Tail Thinning）**：每结束一个频段表项时检查状态：剩余比特数 $< 12000$ 时从 `tail = 0` 进入 `tail = 1`；在 `tail = 1` 累计写入 $\\ge 1200$ 比特后进入 `tail = 2`；在 `tail = 2` 累计写入 $\\ge 120$ 比特后进入 `tail = 3`。当 `tail = t` 时，候选系数需连续通过 `t` 次流 $S_2$ 测试（接受概率 $2^{-t}$），从而将末端比特拉薄散布。\n" +
      "5. **校验头与载荷加密**：头部为 `8` 字节明文（`24` 位大端长度 $L$ 拼接 $V[3..7]$ 的 `40` 位校验标签），经 `Blowfish-ECB` 加密后按字节内 `LSB-first` 嵌入前 `64` 个可用位；随后 `L` 字节载荷按字节内 `MSB-first` 逐比特与流 $S_1$ 异或嵌入，最后无损重编码 JPEG 熵扫描段。",
    usage:
      "- **嵌入（`encode` / `jphide`）**：在载体槽位拖入 `3` 分量基线/扩展顺序单扫描 JPEG（`SOF0`/`SOF1`），填写非空口令 `passphrase` 与隐藏消息（支持文本 `UTF-8`/`hex`/`base64` 或拖入二进制文件），输出可下载的 `jphs_stego.jpg`。允许 `0` 字节载荷需显式勾选 `allowEmpty`。\n" +
      "- **提取（`decode` / `jpseek`）**：拖入疑似 JPHS v0.3 隐写 JPEG 并输入完全一致的口令；校验 `40` 位 Blowfish IV 标签通过后恢复精确原始字节，提供 Hex/ASCII/UTF-8 预览、常见 `flag` 线索扫描与二进制载荷下载。\n" +
      "- **失败闭合**：对非 JPEG、渐进式 `SOF2`、多扫描、非 `3` 分量（如灰度/CMYK）、空口令、错误口令、截断流、超容量载荷及过小图像（亮度 DC 可用位 $< 64$）一律显式报错。",
    formulas: [
      {
        tex: "\\mathrm{IV}_i = c_{0,0,0,i} \\bmod 256 \\quad (0 \\le i \\le 7), \\qquad H_{\\mathrm{ct}} = E_K^{\\mathrm{BF}}\\big(L_{23..16} \\parallel L_{15..8} \\parallel L_{7..0} \\parallel V_{3..7}\\big)",
        caption: "载体 IV 抽取与 8 字节 Blowfish-ECB 校验头封装（24 位大端长度 + 40 位 IV 校验标签）",
      },
      {
        tex: "b_{\\mathrm{out}}(y, m) = \\begin{cases} |y| \\bmod 2, & m \\ge 0 \\\\ \\lfloor |y|/2 \\rfloor \\bmod 2, & m < 0 \\text{ 且 } |y| > |m| \\end{cases}, \\qquad p_{\\mathrm{tail}}(t) = 2^{-t} \\; (t \\in \\{0,1,2,3\\})",
        caption: "不同模式下的幅值位平面读写规则与尾部稀疏采样概率",
      },
    ],
    examples: [
      {
        in: "flag{jphs_v03_dct_stego}",
        param: "载体: 基线 3 分量 JPEG（如 256×256） · passphrase: secret123 · payloadEnc: utf8",
        out: "产物 jphs_stego.jpg（与原版 jpseek v0.3 逐字节互通）",
        desc: "encode 方向：嵌入 24 字节文本载荷与 8 字节 Blowfish 校验头",
      },
      {
        in: "（拖入 jphs_stego.jpg 或 jphide v0.3 生成的 JPEG）",
        param: "passphrase: secret123",
        out: "40 位 Blowfish IV 校验头: 通过\nUTF-8 解读: flag{jphs_v03_dct_stego}",
        desc: "decode 方向：校验头通过后无损还原隐藏字节流",
      },
    ],
    tips: [
      "**版本兼容性边界**：本算子实现并四项往返实测了 **JPHS v0.3**（Linux `jphide`/`jpseek` 0.3 协议）；Windows GUI 版 **JPHS v0.5（`Jphswin.exe`）** 采用不兼容的 `IV[0..5] || passphrase` 密钥、16 字节双长度头与 `miniLZO v1.01` 压缩，两者不可互解（解码端若命中 v0.5 头特征会给出明确提示）。",
      "**口令长度上限**：`Blowfish` 的 `18` 字 `P`-数组循环异或有效吸收前 `72` 字节 UTF-8 口令，超出 `72` 字节的尾部不会产生额外密钥差异（与原版 `jphide`/`jpseek` v0.3 一致）；空口令被显式拒绝。",
      "**安全与抗检测边界**：`Blowfish` 为 `64` 位分组旧密码，且 JPHS v0.3 缺少口令拉伸（无 KDF/盐），面对 `stegbreak` 等离线字典爆破抗性弱；除头部 `40` 位校验外载荷无独立 MAC，且嵌入比例超过约 `10%` 后易被 Provos/Honeyman 等统计隐写分析检出。敏感内容应先用现代 AEAD 加密再隐藏。",
      "**严禁二次转码**：任何重新保存、缩放、裁剪或转 PNG 操作都会重建 `DCT` 系数并彻底销毁隐藏载荷，传输请始终保留原始 JPEG 字节。",
      "**载体限制**：仅支持 `3` 分量 YCbCr 基线/扩展顺序单扫描 JPEG（`SOF0`/`SOF1`）；灰度图、CMYK 与渐进式 `SOF2` 会显式报错。若原图使用精简优化 DHT 导致个别新系数缺码，编码器会自动切换为标准 ITU-T T.81 Annex K Huffman 表无损回写。",
    ],
    aka: [
      "JPHS",
      "jphide",
      "jpseek",
      "JP Hide and Seek",
      "JPHS v0.3",
      "JPHS 隐写",
      "jphide 隐写",
      "jpseek 提取",
      "Allan Latham 隐写",
      "Blowfish JPEG 隐写",
      "JPEG DCT 系数隐写",
      "JPHS 嵌入",
      "JPHS 解密",
      "JPHS 解码",
      "DCT 自适应稀疏隐写",
      "JPEG 频域 Blowfish 隐写",
    ],
  },
};
