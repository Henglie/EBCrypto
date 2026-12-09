/*
 * edu-lovely-png.js — LovelyPNG 中文权威科普卡。
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 */
export default {
  lovelyPng: {
    "what": "LovelyPNG 图像工作台：集可视化 PNG 数据块（Chunk）积木工坊、9 引擎智能修复室、6 大类深度隐写搜查、APNG 动图帧取证、调色板与色彩实验室、AI 生成元数据/隐私脱敏及纯 JS 无损体积优化于一体的全功能 PNG/APNG 取证与编辑平台。默认打开交互工作台，并同步提供 9 种无头纯 JS 分析与修复模式。",
    "principle": "**1. PNG 签名、Chunk 字节结构与 4 字母大小写属性位**\n\n依据 ISO/IEC 15948 规范，标准 PNG 文件由 8 字节魔数签名 `89 50 4E 47 0D 0A 1A 0A`（用于检测 7 位截断、DOS/Unix 换行符转换与 `0x1A` EOF 截断）和若干顺序排列的数据块（Chunk）组成。每个 Chunk 严格按 `Length`（4 字节大端无符号整数，$L \\in [0, 2^{31}-1]$）、`Type`（4 字节 ASCII 字母 $T_0 T_1 T_2 T_3$）、`Data`（$L$ 字节载荷）与 `CRC-32`（4 字节大端校验码，覆盖 `Type || Data` 共 $4 + L$ 字节）排列，单块总长度为 $S_{\\mathrm{chunk}} = 12 + L$。\n\n块类型 4 个字母各自的第 5 位（掩码 `0x20` = $32$，即大写为 $0$、小写为 $1$）编码了 4 项语义属性位：\n\n$$b_i = \\left\\lfloor \\frac{T_i}{32} \\right\\rfloor \\bmod 2 \\in \\{0, 1\\}, \\qquad i \\in \\{0, 1, 2, 3\\}$$\n\n- **$b_0$（Ancillary 位，首字母）**：$0$ 为关键块（Critical，如 `IHDR`、`PLTE`、`IDAT`、`IEND`），解码器不可跳过；$1$ 为辅助块（Ancillary，如 `tEXt`、`gAMA`、`tRNS`、`acTL`），未知时可安全忽略。\n- **$b_1$（Private 位，次字母）**：$0$ 为标准公开块；$1$ 为私有扩展块（如 Apple iOS 专用的 `CgBI`、`iDOT`）。\n- **$b_2$（Reserved 位，第三字母）**：规范保留位，合法 PNG 中恒为 $0$（大写）。\n- **$b_3$（Safe-to-Copy 位，末字母）**：$0$ 表示关键图像数据变更后不可盲目保留；$1$ 表示编辑工具可安全拷贝。\n\n**2. IEEE CRC-32 多项式模 2 运算与 $O(1)$ 寄存器逆向反推宽高**\n\nPNG 采用 IEEE 802.3 CRC-32 校验，在二元域 $\\mathbb{F}_2[x]$ 上使用 32 次不可约生成多项式 $G(x)$（位反射常量为 `0xEDB88320`），初值与终值异或掩码均为 `0xFFFFFFFF`（记为 $\\mathbf{1}_{32}(x) = \\sum_{k=0}^{31} x^k$）：\n\n$$\\mathrm{CRC}_{32}(M) = \\Big(\\big(x^{32} M(x) + x^{8N} \\mathbf{1}_{32}(x)\\big) \\bmod G(x)\\Big) \\oplus \\mathbf{1}_{32}(x)$$\n\n按字节查表递推时，寄存器状态满足 $S_{k+1} = (S_k \\gg 8) \\oplus T[(S_k \\oplus m_k) \\mathbin{\\&} \\mathtt{0xFF}]$。由于 256 项查找表 $T[i]$ 的高 8 位 $T[i] \\gg 24$ 构成 $\\{0, \\dots, 255\\}$ 上的双射，存在唯一逆表 $\\mathrm{InvTop}$ 使得任意已知字节 $m_k$ 都可在 **$O(1)$ 时间内逆向回退**：\n\n$$i = \\mathrm{InvTop}\\big[S_{k+1} \\gg 24\\big], \\qquad S_k = \\Big(\\big((S_{k+1} \\oplus T[i]) \\ll 8\\big) \\mathbin{\\&} \\mathtt{0xFFFFFFFF}\\Big) \\;\\Big|\\; (i \\oplus m_k)$$\n\n对 17 字节 `IHDR` 校验输入 `\"IHDR\" || W || H || tail5`（其中 `W`、`H` 各占 4 字节大端，`tail5` 为位深/色型/压缩/滤波/隔行 5 字节）：当固定一维（或枚举 $W \\in [1, 16384]$）时，正向推进前缀得 $S_0$，从 $S_{\\mathrm{end}} = \\mathrm{CRC}_{\\mathrm{IHDR}} \\oplus \\mathtt{0xFFFFFFFF}$ 逆向回退 `tail5` 得 $S_4$；对 $S_4$ 连续 4 次逆推高字节即可唯一锁定 4 个查表索引 $i_3, i_2, i_1, i_0$，再自 $S_0$ 正向经 $b_j = (S_j \\mathbin{\\&} \\mathtt{0xFF}) \\oplus i_j$ 直接解出唯一的 4 字节高度 $H$（或宽度 $W$）。单维反推复杂度由暴力 $O(2^{32})$ 降至 **$O(1)$**，全 2D 宽高搜索复杂度由 $O(W_{\\max} H_{\\max})$（$16384^2 \\approx 2.68 \\times 10^8$）骤降至 **$O(W_{\\max})$**。\n\n**3. PNG 5 种扫描行滤波与 IDAT 精确因数分解**\n\n非隔行 PNG 解压后的原始像素流包含 $H$ 条扫描行，每行前缀 1 字节滤波类型 $f \\in \\{0, 1, 2, 3, 4\\}$，总字节数满足 $N_{\\mathrm{raw}} = H \\cdot (1 + \\lceil W \\cdot C \\cdot d / 8 \\rceil)$（$C$ 为通道数，$d$ 为位深）。设像素字节步长 $\\mathrm{bpp} = \\max(1, \\lceil C \\cdot d / 8 \\rceil)$，当前滤波字节为 $\\hat{x}$，左邻、上邻、左上邻已重建字节分别为 $a, b, c$（越界取 $0$），5 种反滤波公式如下：\n\n1. **Type 0（None）**：$x = \\hat{x}$。\n2. **Type 1（Sub）**：$x = (\\hat{x} + a) \\bmod 256$。\n3. **Type 2（Up）**：$x = (\\hat{x} + b) \\bmod 256$。\n4. **Type 3（Average）**：$x = (\\hat{x} + \\lfloor (a + b) / 2 \\rfloor) \\bmod 256$。\n5. **Type 4（Paeth）**：先计算线性预测值 $p = a + b - c$ 及三邻距离 $p_a = |p - a|$、$p_b = |p - b|$、$p_c = |p - c|$，再按确定性平局规则选最近邻：\n\n$$x = \\big(\\hat{x} + \\mathrm{Paeth}(a, b, c)\\big) \\bmod 256, \\qquad \\mathrm{Paeth}(a, b, c) = \\begin{cases} a & \\text{if } p_a \\le p_b \\text{ and } p_a \\le p_c, \\\\ b & \\text{else if } p_b \\le p_c, \\\\ c & \\text{otherwise.} \\end{cases}$$\n\n当 `IHDR` CRC 被归零或随伪造宽高一并重算时，Engine B 直接对 $N_{\\mathrm{raw}}$ 做因数分解，结合每行滤波头 $f_y \\in \\{0..4\\}$ 合法性与相邻像素空间连贯性评分，精准找回真实宽高、色型与位深。\n\n**4. 9 大修复引擎与 CRC 侧信道隐写保护守卫**\n\n1. **Engine A（IHDR CRC 宽高反推）**：$O(1)$ 寄存器逆向求解单维/二维真实尺寸，自动跳过全零 `0x00000000` CRC。\n2. **Engine B（IDAT 像素流因数分解）**：无合法 CRC 锚点时跨色型/位深求解真实分辨率并按空间连贯性排序。\n3. **Engine C（60fps 边缘拖拽实时对齐）**：双行滚动缓冲与快速降采样，拖动主画布边缘即可直观消除错位斜纹。\n4. **Engine D（截断 IDAT 残缺流挽救）**：基于截断容错 `inflatePartial` 恢复已解码扫描行，支持透明补齐（`padTransparent`）或裁剪至已恢复行（`cropToRecoveredRows`）。\n5. **Engine E（原始字节流重同步）**：剥离前缀垃圾字节、还原 FTP 文本模式造成的 `CRLF` / `LF` 换行损坏，并借助已知 Chunk 标签与 CRC 锚点重建受损的块长度字段。\n6. **Engine F（Apple iOS `CgBI` 还原）**：识别并转换 iOS 私有压缩格式为标准 PNG。\n7. **Engine G（结构/大小写/块序/IEND/CRC 批量修复 + 侧信道保护守卫）**：修复坏签名、小写关键块名（`ihdr`/`idat`/`iend`）、非法块序、缺失 `IEND` 与错 CRC；重算 `IDAT` CRC 前自动触发**CRC 侧信道隐写保护守卫**——若检测到坏 `IDAT` CRC 字节携带可读 ASCII 或有效/无效 0/1 位流隐写，则告警并保留原 CRC，避免自动修复抹除 Flag。\n8. **Engine H（尾随/内嵌隐藏 PNG 提取）**：扫描并一键导出 `IEND` 之后或异常块尾部隐藏的完整 PNG。\n9. **Engine I（乱序 IDAT 排列还原）**：对 2–8 块被打乱次序的多分片 `IDAT` 枚举排列并校验 zlib/Adler-32 完整性，自动还原正确顺序。\n\n**5. 深度隐写搜索 6 大类**\n\n1. **`pixelBits`（6 向 Zsteg 位平面与稀疏掩码）**：遍历 `xy`/`yx`/`xY`/`Yx`/`Xy`/`YX` 六种扫描方向、`LSB`/`MSB` 位序、单/多通道与稀疏掩码（如 `4:2:1`），每像素嵌入 $k$ 比特时理论载荷容量为 $C_{\\mathrm{bytes}} = \\lfloor W \\cdot H \\cdot k / 8 \\rfloor$；命中后输出真实 8 位像素二进制还原步骤与画布聚光灯坐标。\n2. **`chunkSideChannel`（Chunk 侧信道隐写）**：解析连续 `IDAT` 长度 ASCII 映射、坏 `IDAT` CRC 原始字节文本，以及 `IDAT` CRC 有效/无效位流（0/1）。\n3. **`unusedIdatStream`（IDAT 尾随未使用流）**：利用 `inflatePartial` 精确记录 zlib 实际消费偏移 `bytesConsumed`，捕获 zlib 结束后隐藏在 `IDAT` 合并流尾部的冗余载荷（支持 zlib/gzip/bzip2/LZMA 解压、内嵌 PNG 重构与 stride-2 提取）。\n4. **`iendTrailing`（IEND 尾随数据）**：扫描 `IEND` 结束后的附加字节、压缩归档、内嵌文件与偏移提示。\n5. **`pixelBufferFile`（像素缓冲签名雕刻）**：在解码像素缓冲区直接搜索 `BMP`/`GZIP`/`PNG`/`ZIP`/`JPEG` 魔数并雕刻输出。\n6. **`apngStego`（APNG 动图取证）**：检测极短闪现帧、提取 `fcTL` 的 `delay_num`/`delay_den` 隐写编码，并绘制帧 `(x_offset, y_offset)` 散点图还原隐藏轨迹。\n\n**6. Apple iOS `CgBI` 非标准 PNG 差异与预乘 Alpha 反演**\n\nXcode 预处理生成的 iOS `CgBI` PNG 与标准规范存在 4 处核心差异：① `IHDR` 前置私有块 `CgBI`（及可选 `iDOT`）；② `IDAT` 使用**裸 Deflate（RFC 1951）**而非标准 RFC 1950 zlib（无 2 字节头与 4 字节 Adler-32 尾）；③ 像素字节序由 `RGB`/`RGBA` 交换为 **`BGR`/`BGRA`**（$R \\leftrightarrow B$）；④ 颜色通道经预乘 Alpha 缩放 $C_{\\mathrm{pre}} = \\mathrm{round}(C \\cdot A / M)$（位深 $d \\in \\{8, 16\\}$，最大值 $M = 2^d - 1 \\in \\{255, 65535\\}$）。Engine F 在移除 `CgBI`/`iDOT`、按裸 Deflate 解压反滤波并换回 `RGBA` 后，对 $0 < A < M$ 的像素按整数舍入反演直通 Alpha（$A = 0$ 置 $0$，$A = M$ 保持不变）：\n\n$$C_{\\mathrm{straight}} = \\min\\!\\left(M,\\; \\left\\lfloor \\frac{C_{\\mathrm{pre}} \\cdot M + \\lfloor A / 2 \\rfloor}{A} \\right\\rfloor\\right)$$\n\n随后以标准 zlib 压缩与有效 CRC 重编码为通用 PNG。\n\n**7. 参考标准与开源致谢**\n\n算法设计与工作台功能架构参考开源项目 **LovelyPNG**（MIT License，Copyright (c) 2026 Tokeii0，[https://github.com/Tokeii0/LovelyPNG](https://github.com/Tokeii0/LovelyPNG)），本工具箱采用纯 ES Module JavaScript 从零重新实现，零外部二进制依赖、零联网自动更新；格式与压缩规范遵循 ISO/IEC 15948:2004（PNG）、RFC 1950（ZLIB）、RFC 1951（DEFLATE）及 Mozilla APNG 规范。",
    "usage": "**交互工作台模式（默认 `mode=page`）**：从左侧「图像 / 二维码」或全局搜索打开 `LovelyPNG`，拖入本地 PNG/APNG 文件或一键加载 6 个内置学习与取证演练样本（`studio_demo`、`ai_artwork`、`pixel_palette`、`bouncing_apng`、`forensics_lab`、`corrupted_demo`）。在画布区可自由缩放、切换 5 种原图对比（卷帘/并排/像素热力图/按住看原图）、叠加位平面/滤波热力图/隐写聚光灯并直接拖拽图像边缘 60fps 校准错位宽高；右侧 7 大工具面板依次覆盖 Chunk 积木工坊（含 3 安全拖拽模式、静音开关、预设积木与 16 字节 Hex 补丁）、9 引擎修复室、深度隐写搜查、APNG 帧工坊、调色板与色彩实验室、元数据/AI 提示词/隐私脱敏及无损体积优化。\n\n**无头纯 JS 模式（CLI / MCP / Worker / 配方链）**：将 `mode` 设为 `inspect`（结构解析与校验）、`repair`（配合 `repairAction` 执行体检或指定修复引擎）、`forensics`（全量 6 类深度搜索或指定通道/位平面/扫描序/位序自定义 LSB 提取）、`carve`（IDAT 尾随流、Chunk 侧信道与像素缓冲雕刻）、`apng`（帧信息、闪现帧与延迟/偏移取证）、`color`（调色板与色彩配置分析）、`metadata`（文本/EXIF/AI 生成提示词与隐私审计）、`optimize`（体积构成拆解与纯 JS 无损重压缩，可配置 `stripMetadata` 与 `compressionLevel`）或 `sample`（按 `sampleId` 生成内置演练样本）。全部运算 100% 本地完成，数据绝不外发。",
    "examples": [
      {
        "in": "内置演练样本 corrupted_demo（或宽高被篡改/CRC 损坏的 CTF PNG）",
        "param": "mode=repair, repairAction=auto",
        "out": "自动体检并触发 Engine A（IHDR CRC O(1) 逆向）与结构修复，精确恢复真实宽高并输出完整无损 PNG",
        "desc": "若 IHDR CRC 被归零或重算，工作台会自动衔接 Engine B（IDAT 流因数分解）与 Engine C（画布边缘拖拽对齐）。"
      },
      {
        "in": "内置演练样本 forensics_lab（含多类隐藏载荷的 PNG）",
        "param": "mode=forensics",
        "out": "一站式输出 6 大类深搜命中清单（6 向 Zsteg 位平面、Chunk 侧信道、IDAT 尾随流、IEND 尾部、像素雕刻与 APNG 异常），附 8 位二进制还原证明步骤",
        "desc": "在交互工作台点击任意命中条目即可在画布上点亮区域聚光灯与扫描方向箭头，或一键直出内嵌文件。"
      },
      {
        "in": "内置演练样本 bouncing_apng（APNG 动图取证样本）",
        "param": "mode=apng",
        "out": "解析 acTL/fcTL/fdAT 帧序列、检出异常短时闪现帧与延迟隐写，并生成帧 (x_offset, y_offset) 偏移散点图",
        "desc": "交互模式下可在 APNG 帧工坊逐帧播放、修改延迟与 dispose/blend 合成策略。"
      },
      {
        "in": "内置演练样本 ai_artwork（含 Stable Diffusion / 节点工作流 AI 提示词与隐私块）",
        "param": "mode=optimize, stripMetadata=true, compressionLevel=6",
        "out": "拆解文件体积占比、清理敏感文本与 EXIF 块、合并 IDAT 并择优滤波无损重压（保证字节严格不增且像素逐比特一致）",
        "desc": "亦可用 mode=metadata 单独查看/编辑 SD、节点工作流 JSON、NovelAI 与 Midjourney 参数。"
      }
    ],
    "formulas": [
      {
        "tex": "S_{\\mathrm{chunk}} = 12 + L, \\qquad b_i = \\left\\lfloor \\frac{T_i}{32} \\right\\rfloor \\bmod 2 \\in \\{0, 1\\} \\quad (i = 0,1,2,3)",
        "caption": "PNG 数据块总字节长度（4B Length + 4B Type + L 字节 Data + 4B CRC）与 4 字母大小写语义属性位（Critical / Public / Reserved / Safe-to-Copy）"
      },
      {
        "tex": "G(x) = x^{32} + x^{26} + x^{23} + x^{22} + x^{16} + x^{12} + x^{11} + x^{10} + x^{8} + x^{7} + x^{5} + x^{4} + x^{2} + x + 1",
        "caption": "IEEE 802.3 CRC-32 在二元域上的生成多项式（位反射十六进制常量 0xEDB88320）"
      },
      {
        "tex": "S_{k+1} = (S_k \\gg 8) \\oplus T\\big[(S_k \\oplus m_k) \\mathbin{\\&} \\mathtt{0xFF}\\big], \\qquad i = \\mathrm{InvTop}[S_{k+1} \\gg 24], \\qquad m_k = i \\oplus (S_k \\mathbin{\\&} \\mathtt{0xFF})",
        "caption": "Engine A 的 O(1) CRC-32 寄存器逆向步退与 4 字节宽高唯一反推方程"
      },
      {
        "tex": "N_{\\mathrm{raw}} = H \\cdot \\left(1 + \\left\\lceil \\frac{W \\cdot C \\cdot d}{8} \\right\\rceil\\right)",
        "caption": "Engine B 非隔行 PNG 解压像素流精确字节数约束（用于无有效 CRC 时的宽高/色型/位深因数分解）"
      },
      {
        "tex": "\\begin{aligned} x_0 &= \\hat{x}, & x_1 &= (\\hat{x} + a) \\bmod 256, & x_2 &= (\\hat{x} + b) \\bmod 256, \\\\ x_3 &= \\left(\\hat{x} + \\left\\lfloor \\frac{a + b}{2} \\right\\rfloor\\right) \\bmod 256, & x_4 &= \\big(\\hat{x} + \\mathrm{Paeth}(a, b, c)\\big) \\bmod 256 \\end{aligned}",
        "caption": "PNG 5 种扫描行滤波（None / Sub / Up / Average / Paeth）的模 256 反滤波重建公式"
      },
      {
        "tex": "p = a + b - c, \\qquad \\mathrm{Paeth}(a, b, c) = \\begin{cases} a & \\text{if } |p - a| \\le |p - b| \\text{ and } |p - a| \\le |p - c|, \\\\ b & \\text{else if } |p - b| \\le |p - c|, \\\\ c & \\text{otherwise.} \\end{cases}",
        "caption": "ISO/IEC 15948 Paeth 预测器（线性外推 p = a + b - c 后取最近邻并按 a、b、c 顺序打破平局）"
      },
      {
        "tex": "C_{\\mathrm{straight}} = \\min\\!\\left(M,\\; \\left\\lfloor \\frac{C_{\\mathrm{pre}} \\cdot M + \\lfloor A / 2 \\rfloor}{A} \\right\\rfloor\\right), \\qquad 0 < A < M = 2^d - 1",
        "caption": "Engine F 还原 Apple iOS CgBI 预乘 Alpha 至标准直通 Alpha 的整数舍入反演公式（配合 BGRA 转 RGBA 与裸 Deflate 转标准 zlib）"
      },
      {
        "tex": "C_{\\mathrm{bytes}} = \\left\\lfloor \\frac{W \\cdot H \\cdot k}{8} \\right\\rfloor",
        "caption": "每像素提取 k 比特时的位平面 LSB/MSB 隐写理论最大字节容量"
      }
    ],
    "tips": [
      "遇到高度被截断但 `IHDR` CRC 未改动的 CTF 题，优先运行 Engine A：$O(1)$ CRC 逆向可在毫秒内还原真实宽高；若 CRC 已被清零或一并重算，立刻改用 Engine B（IDAT 因数分解）或直接在画布拖拽边缘（Engine C）对齐。",
      "遇到 `IDAT` CRC 报错时切勿盲目全部重算——Engine G 内置 CRC 侧信道保护守卫；先运行「深度隐写搜查」查看坏 CRC 字节是否本身就是 ASCII 文本或有效/无效 0/1 位流。",
      "从 iOS `.ipa` 应用包提取的 PNG 若打不开或颜色偏蓝，十有八九是 Apple 私有 `CgBI` 格式（裸 Deflate + 预乘 BGRA），直接触发 Engine F 一键转为标准 PNG 即可。",
      "深度搜索未在 `xy` 行优先 LSB 命中时，不要忽视 `yx`/`xY`/`Yx`/`Xy`/`YX` 其余 5 种 Zsteg 扫描方向、稀疏位掩码（如 `4:2:1`）、`IDAT` 尾随未使用流（`unusedIdatStream`）以及索引色 `PLTE`/`tRNS` 调色板隐藏通道。",
      "APNG 题若肉眼看不出异常，务必检查 `fcTL` 极短闪现帧、`delay_num`/`delay_den` 数值编码，以及帧 `(x_offset, y_offset)` 散点图——不少题目把 Flag 直接画在帧偏移坐标轨迹上。",
      "需要对外分享 AI 绘画或截图前，可在「元数据与隐私清理」面板先做风险审计，再一键清除 `eXIf`/GPS、`tIME` 及 Stable Diffusion / 节点工作流 AI 提示词块；若只需在隐写与多图运算间切换，可随时一键发送到 `StegSolve`。"
    ],
    "aka": [
      "LovelyPNG",
      "PNG积木",
      "PNG块编辑器",
      "PNG修复",
      "IHDR宽高爆破",
      "PNG隐写",
      "Zsteg",
      "APNG取证",
      "CgBI还原",
      "PNG无损优化",
      "PNG元数据清理",
      "IDAT修复",
      "PNG Chunk 编辑器",
      "PNG 宽高修复",
      "IDAT 乱序还原",
      "PNG 深度搜索",
      "PNG 隐私清理",
      "AI 生成元数据"
    ]
  },
};
