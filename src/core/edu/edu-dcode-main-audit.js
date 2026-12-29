// Encyclopedic provenance, dialect boundary, and Markdown/KaTeX fixes across core operations.
export default {
  "a1z26": {
    "usage": "参数 `delimiter`（分隔符，默认 `Auto`，可选空格/逗号/分号/冒号/换行），双向 `encode`/`decode`。编码仅映射 `A`–`Z` 为 `1`–`26`（空白与非字母不输出为 `0`），解码输出小写字母；请勿与按词内字符顺序标注的 `C1 O2 D3 E4` 格式混淆。",
    "tips": [
      "最基础的字母-数字序数编码，常作为古典密码或多层套娃题的中间数字层。",
      "本工具固定采用 `A=1..Z=26` 且不把空格编码为 `0`；若题目出现 `0` 往往表示空格或 `A=0..Z=25` 零起变体，需先确认索引基。",
      "编码本身不区分大小写（解码统一输出小写），且不同于按词内位置配对的 `C1 O2 D3 E4` 记法。"
    ]
  },
  "aaencode": {
    "what": "**AAEncode**：日本安全研究员 **Yosuke Hasegawa** 于 `2009` 年发布的颜文字（Kaomoji）JavaScript 混淆编码，可将任意 JS 代码转为仅由日式表情符号与标点构成的可执行脚本。",
    "principle": "脚本先用 `ﾟωﾟﾉ`、`ﾟΘﾟ`、`ﾟｰﾟ`、`o^_^o`、`c^_^o` 等合法 Unicode 标识符建立数值 `0`–`15` 的颜文字常量表，并从布尔/对象字符串中拼出 `constructor`（等价 `Function` 构造器）；随后把目标源码逐字符转为八进制或十六进制转义序列，用对应颜文字表达式拼接，最后通过 `Function(...)(...)` 执行。\n\n本工具解码端通过静态解析颜文字转义序列还原源码，不直接执行不受信任的恶意载荷。",
    "usage": "无参数，双向 `encode`/`decode`：`encode` 将文本或 JS 片段编为可执行 AAEncode 颜文字脚本，`decode` 静态提取还原被混淆的原始字符串。"
  },
  "adfgvx": {
    "tips": [
      "6×6 方阵容纳 36 字符（26 字母 + 10 数字），6 个标记字母 `A/D/F/G/V/X` 在摩斯电码中听辨差异最大。",
      "**实现差异声明**：本工具对列换位关键词会**去重**（如默认 `BATTLE` 实按 `BATLE` 排 5 列），而一战德军原制及部分在线实现保留重复字母并按从左到右编号（6 列）；含重复字母的密钥跨工具对拍时须注意此差异。",
      "1918 年 6 月被法国密码学家 Georges Painvin 破译，是古典密码学史的重要里程碑。"
    ]
  },
  "adfgx": {
    "what": "**ADFGX 密码**：1918 年 3 月由一战德军密码专家 **Fritz Nebel** 设计、后被法国密码学家 **Georges Painvin** 破译的野战密码，结合 `5×5` 分数化方阵（仅用 `A/D/F/G/X`）与关键词列换位（`ADFGVX` 的前身）。",
    "principle": "加密分两阶段执行：\n\n1. **分数化**：将 25 字母（`J` 并入 `I`）填入 `5×5` 方阵，行列以摩斯电码听辨差异最大的 `A, D, F, G, X` 标号，每个明文字母转为 `2` 个标记字母。\n2. **列换位**：将双字母流按行写入网格后按关键词字母序逐列读出。\n\n**实现差异声明**：本工具会对 `key` 中的重复字母**去重**（例如默认 `BATTLE` 实际按去重后的 `BATLE` 排 `5` 列而非 `6` 列），与一战历史标准保留重复字母按先后编号的做法不同。"
  },
  "amsco": {
    "usage": "两个参数：`key` 为关键词（仅取字母，按升序稳定排序决定列序）；`cut` 为交替容量序列（逗号分隔的 `1`/`2`，默认 `1,2`）。仅保留 `A`–`Z` 并输出大写；编码与解码须使用完全一致的 `key` 与 `cut`。",
    "tips": [
      "识别：密文只打乱顺序、单字母频率与重合指数与明文完全一致，但各列长度不均（含双字母格与单字母格交替）。",
      "`cut` 是最易出错的参数：常见起步为 `1,2`（首格单字）与 `2,1`（首格双字），两种切割结果不同，破译时应分别尝试。",
      "AMSCO 得名于 19 世纪密码作者 **A. M. Scott** 的姓名缩写，后被美国密码协会（ACA）收录为标准古典换位密码。",
      "本工具对密钥中重复字母按「字母升序、同字母保持原列顺序」稳定排序。",
      "安全边界：纯换位不隐藏单字母统计特征，仅适用于密码史教学与 CTF，不可用于真实保密。"
    ]
  },
  "asciiRadix": {
    "what": "**ASCII 进制编解码**：依据 **ASA X3.4-1963 / ANSI X3.4-1967（ISO/IEC 646）** 7 位编码规范及其 UTF-8 扩展，将文本按字节值在二进制（8/7 位）、八进制（3 位）、十进制（3 位）或十六进制（2 位）间定宽双向转换。",
    "usage": "选择 `base`（`2`/`8`/`10`/`16`）、二进制位宽 `bits`（`8`/`7` 或自定义 `byteLength`）、分隔符 `delimiter`（默认 `Auto`），可选 `invert`（0/1 取反）、`bitReverse`（位序反转）、`signed`（有符号 `-128..127`）、`compat`（不补前导零）或 `charcodeMode`（按 Unicode 码点以 `2`–`36` 进制编解码）。"
  },
  "bacon": {
    "usage": "参数：`version` 可选 `26`（默认，Complete 26 字母表）或 `24`（培根 1605 原版，`I=J`、`U=V`，对应附图标准表）；`translation` 支持 `a/b`、`0/1`、`A/B`、`Case`（大小写载体）与 `A-M/N-Z first letter`；另提供 `keepExtra`（保留非字母）与 `invert`（翻转两态）。"
  },
  "barcodeGen": {
    "principle": "内核基于 `bwip-js`（BWIPP PostScript 条码库移植）原始模块几何自绘无损 PNG，涵盖 8 种标准化符号体系：\n\n1. **Code 128**（Computer Identics `1981`，**ISO/IEC 15417**）：自动在 A/B/C 三字符集切换，采用起始符 + 数据 + 模 `103` 校验 + 终止符的 11 模块码字结构。\n2. **Code 39**（Intermec `1974`，**ISO/IEC 16388**）：43 字符 + `*` 起止符，每字符 9 元素（5 条 4 空）中恰 3 宽 6 窄。\n3. **EAN-13 / UPC-A / ITF-14**（**ISO/IEC 15420 / GS1**）：12/13 位零售与物流条码，内置加权模 `10` 校验位自动补全/校验。\n4. **DataMatrix**（**ISO/IEC 16022** ECC 200 Reed–Solomon）、**PDF417**（Symbol Technologies `1991`，**ISO/IEC 15438**）与 **Aztec**（Andrew Longacre Jr. & Robert Hussey `1995`，**ISO/IEC 24778**，中心同心回字靶标定位）。\n\n输出 PNG 默认附带静区（1D 约 `10`–`11` 模块，DataMatrix `2` 模块），静区不足是扫码失败主因。"
  },
  "base100": {
    "principle": "**Adam Niederer** 于 `2016` 年设计的趣味字节-Emoji 一一映射编码（常写作 `Base💯`）：将每个输入字节 $b \\in [0, 255]$ 线性映射到 Unicode 码点 $\\text{cp} = \\text{U+1F3F7} + b$（区间 `U+1F3F7`–`U+1F4F6`，共 `256` 个 Emoji）。\n\n按字符计每个字节恰占 `1` 个 Unicode 码点，但在 UTF-8 传输中每个 Emoji 占 `4` 字节（体积膨胀 `4\\times`）；它并非真正的 100 进制算术，也不提供校验、压缩或加密。"
  },
  "base32": {
    "what": "**Base32 编码**（**RFC 4648**，`2006`，取代 2003 年 RFC 3548）：以 `32` 个易分辨字符（标准为 `A`–`Z` 与 `2`–`7`）表示任意二进制字节流，同时内置 `rfc4648`、`hex`（Base32hex）、`crockford` 与 `zbase32` 四种变体。",
    "principle": "每 `5` 字节（`40` 比特）切分为 `8` 组、每组 `5` 比特，查 `32` 字符表映射：\n\n$$5\\text{ 字节} \\times 8\\text{ 位} = 40\\text{ 位} = 8 \\times 5\\text{ 位}$$\n\n不足 `5` 字节时末尾补零比特并用 `=` 填充至 `8` 字符整数倍（理论体积膨胀率 $8/5 = 1.6\\times$）。`hex` 档遵循 RFC 4648 §7（`0-9A-V` 保持字典序），`crockford` 与 `zbase32` 默认不输出 `=`。",
    "usage": "参数：`variant` 选择 `rfc4648`（默认）、`hex`、`crockford` 或 `zbase32`；`padding` 控制 `=` 补位（仅 `rfc4648`/`hex`）；`removeNonAlphabet` 解码时忽略非表字符；`dict` 可覆盖 32 字符表。"
  },
  "base36": {
    "principle": "将输入 UTF-8 字节串视为大端无符号整数 $N = \\sum_{i=0}^{n-1} b_i \\cdot 256^{n-1-i}$，反复除以 $36$ 取余并映射至 `0-9a-z`（前导 `0x00` 字节保留为前导 `0`）。\n\n**方向口径声明**：本工具执行的是「**字节串 ↔ 36 进制文本**」（如 `Hi` 编码为 `eax`）；而部分传统在线进制工具将英文字母数字词直接当作 36 进制整数转成十进制数（如 `B36` → `14370`），两者语义与方向相反，跨工具比对时切勿混用。"
  },
  "base45": {
    "what": "**Base45 编码**（**RFC 9285**，P. Fältström、F. Ljunggren、D. van Gulik，`2022`）：专为 **ISO/IEC 18004 QR 码字母数字模式**（45 字符集）设计的紧凑二进制-文本编码，欧盟数字新冠证书（EU DCC）即采用此格式。",
    "usage": "粘贴 Base45 文本执行 `decode`，或输入原文执行 `encode`。参数支持自定义 45 字符 `dict` 与 `removeNonAlphabet`；注意空格（`0x20`）是码表 **0 起索引 `36`**（第 37 个字符）的合法符号，解码默认不要随手删除空格。"
  },
  "base58": {
    "what": "**Base58 编码**：由 **Satoshi Nakamoto** 于 `2008`–`2009` 年在 Bitcoin 中推广的 58 进制大整数编码，从 62 字母数字中剔除易混淆的 `0`/`O`/`I`/`l`（纯 Base58 不含校验和）。"
  },
  "base62": {
    "tips": [
      "若密文全由 `0-9A-Za-z` 组成、不含 `+/=` 且长度无固定 4 字符对齐约束，可优先排查 Base62。",
      "Base62 没有单一 RFC 国际标准：本工具默认 `0-9A-Za-z`，部分工具采用 `0-9a-zA-Z` 或 `A-Za-z0-9`，跨工具对拍失败时请通过 `dict` 调整字表顺序。",
      "因采用整串大整数转换且无分组边界，单字符改动会影响整段解码结果。"
    ]
  },
  "base64": {
    "what": "**Base64 编码**（**RFC 4648**，`2006`，源自 PEM RFC 1421 与 MIME RFC 2045）：将任意二进制字节按每 3 字节映射为 4 个可打印 ASCII 字符（`A-Za-z0-9+/`），用于邮件、Data URL、JWT 与证书封装，不是加密。",
    "principle": "将输入字节流按每 `3` 字节（`24` 比特）拆成 `4` 组 `6` 比特整数（值域 `0`–`63`），查 `64` 字符表输出；体积膨胀率固定为 $4/3 \\approx 1.333$。末尾余 `1` 或 `2` 字节时在低位补零比特并分别追加 `==` 或 `=`（RFC 4648 §4）。\n\n`URL-safe` 变体（RFC 4648 §5）将 `+`/`/` 换为 `-`/`_`，JWT 等协议常省略尾部 `=`。",
    "usage": "默认标准 RFC 4648 字表与 `=` 补位；可切换 `urlsafe`（`+/`→`-_`）、关闭 `padding`（JWT 口径）、启用 `strictMode` 严格拒收非法字符或 `removeNonAlphabet` 自动过滤空白，支持自定义 `dict` 与 `showOffsets` 3 种字节对齐偏移分析。"
  },
  "base65536": {
    "what": "**Base65536**（**Sam Hughes / qntm**，`2015`，v2 规范）：面向按码点计数的文本通道（如早期推文），将每 `2` 字节映射为 `1` 个跨平面安全 Unicode 码点（$2^{16} = 65536$）。",
    "principle": "每次读取 `16` 比特（2 字节无符号值 $v \\in [0, 65535]$）映射到经筛选避开控制符、空白与组合标记的 Unicode 区块（横跨 `U+3400`–`U+285FF` 中日韩统一表意文字、楔形文字、埃及圣书体等）；若总字节数为奇数，末字节映射到专用 256 码点单字节尾区（`U+1500`–`U+15FF`）。\n\n本工具采用 **v2 规范字表**（与早期 v1 字表不兼容）；按 UTF-8 存储时每码点占 `3`–`4` 字节，仅在按 Unicode 码点限长场景下才比 Base64 更省字符数。"
  },
  "base85": {
    "what": "**Base85 / Ascii85 编码**：源自 **Paul E. Rutter**（`1984` 年 `btoa`）、由 **Adobe PostScript/PDF** 推广的高密度编码，每 `4` 字节映射为 `5` 个可打印字符（体积膨胀仅 `25%`），同族涵盖 **ZeroMQ Z85**（Pieter Hintjens，`2013`）与 **RFC 1924**（`1996`）。",
    "usage": "参数：`alphabet` 可切换 `Standard`（Adobe Ascii85，码点 `33`–`117`，即 `!`–`u`）、`Z85`（ZeroMQ 源码安全表）与 `IPv6`（RFC 1924）；`customAlphabet` 支持 85 字符自定义表；`includeDelimiter` / `compat` 控制 `<~ ~>` 包裹；`allZeroGroupChar` 指定全零 4 字节压缩符（默认 `z`）；`removeNonAlphabet` 解码时过滤表外字符。"
  },
  "base91": {
    "what": "**basE91 编码**：由 **Joachim Henke** 于 `2005` 年设计的高密度二进制-文本编码，使用 `91` 个可打印 ASCII 字符，平均膨胀率仅约 `22.9%`（优于 Base64 的 `33.3%` 与 Base85 的 `25%`）。",
    "principle": "利用 $91^2 = 8281 > 2^{13} = 8192$ 的冗余空间，采用 `13`/`14` 比特动态缓冲窗口：\n\n1. 若当前低 `13` 位数值 $v > 88$，仅消费 `13` 比特；若 $v \\le 88$，因 $v + 8192 \\le 8280 < 91^2$，可安全消费 `14` 比特。\n2. 每次输出两个 91 进制字符：低位索引 $v \\bmod 91$、高位索引 $\\lfloor v / 91 \\rfloor$。\n3. 每对字符（`16` 输出比特）承载 `13` 或 `14` 输入比特，故体积膨胀率介于 $\\frac{16}{14} \\approx 1.143$（`+14.3%`）与 $\\frac{16}{13} \\approx 1.231$（`+23.1%`）之间，均匀随机字节下均值约 `+22.9%`。"
  },
  "base92": {
    "what": "**Base92 编码**：由 **Nathan Thelen** 于 `2010` 年提出的高密度二进制-文本编码，以 `91` 个可打印字符作 13 位分块主表、第 92 个字符 `~` 专作空串哨兵。",
    "principle": "将输入字节拼为比特流并按 `13` 比特分块（值域 $0..8191 < 91^2 = 8281$），每满 `13` 比特拆为两位 `91` 进制字符（高位 $\\lfloor v/91 \\rfloor$、低位 $v \\bmod 91$，膨胀率 $16/13 \\approx 1.231$）。\n\n末尾不足 `13` 比特的残块分两种情况：\n- 残余 `1`–`6` 比特：右侧补零至 `6` 比特，输出 `1` 个字符；\n- 残余 `7`–`12` 比特：右侧补零至 `13` 比特，输出 `2` 个字符（如单字节 `A` 占 8 位 → 输出 2 字符 `8q`）。\n\n空输入固定输出 `~`（码表第 92 符）。"
  },
  "baudot": {
    "principle": "每个码字仅占 `5` 比特（$2^5 = 32$ 种状态），因而划分**字母档（LTRS）**与**数字/符号档（FIGS）**两套字符集；在 **ITA2**（Donald Murray `1901` 年改良，CCITT `1932` 年标准化）中通过 `LTRS = 11111` 与 `FIGS = 11011` 切换。\n\n**范围与位序声明**：本工具按高位在前（MSB-first）实现 `ita2` 与 `ita1` 两种码表；历史电报系统中尚有原始法式/英式 Baudot、US-TTY、俄文 MTK-2 及低位在前（LSB-first）串口线序，跨源解码失败时需排查位序反转或地区变体。"
  },
  "bazeries": {
    "principle": "单个正整数密钥 $N$（如 `81257`，不含 `0`）同时驱动换位与双 5×5 方阵替换（**注意：本密码输出字母而非数字坐标**）：\n\n1. **构造两张 5×5 方阵**（`I`/`J` 合并为 25 字母）：标准方阵 $S_1$ 按**列**竖直填入 `A`–`Z`（第 1 列 `A B C D E`，第 2 列 `F G H I K`，…）；密钥方阵 $S_2$ 先将 $N$ 拼写为英文数词（如 `81257` → `EIGHTY ONE THOUSAND TWO HUNDRED FIFTY SEVEN`；Bazeries 1901 年法国原版按法文数词拼写，如 `23` → `VINGT-TROIS`），去重打头并顺补剩余字母后按**行**水平填入。\n2. **分组反转 + 双表同位替换**：明文按 $N$ 的各位数字循环分段并在每段内部反转字母顺序，再对每个字母在 $S_1$ 中查其行列坐标 $(r, c)$，直接替换为 $S_2$ 中同一坐标处的字母 $E(p) = S_2[r, c]$。\n\n解密先反向查 $S_2 \\to S_1$，再按同样数字分组反转还原。",
    "tips": [
      "Bazeries 是「分组反转换位 + 双 5×5 方阵字母替换」的复合密码，不输出数字坐标。",
      "**语言差异声明**：本工具按**英文**数词拼写构造 $S_2$，而 Bazeries 1901 年原著及法语工具按**法文**拼写（如 `23` 用 `VINGT-TROIS`），同一数字密钥会产生不同的 $S_2$ 方阵与密文。"
    ]
  },
  "bcd": {
    "what": "**BCD（Binary-Coded Decimal，二进码十进数）**：自 `1950` 年代 IBM 大型机延续至今的十进制位编码，把每位十进制数字独立映射为 `4` 比特码组，同时支持传统 8421 与 `Excess-3`、`7421`、`2421`、`84-2-1` 等 7 种编码方案。",
    "principle": "标准 **8421 BCD** 将每位十进制数字 $d \\in [0, 9]$ 编为对应的 4 位二进制（`0000`–`1001`），避免二进制浮点对十进制小数的舍入误差；每字节可打包 `2` 位数字（Packed BCD），保留的 `0xA`–`0xF` 在 IBM 大型机有符号 Packed BCD 中常作符号位（`C`/`F` 正/无符号，`D` 负）。\n\n本工具另提供扩展模式（`mode=cc`），支持 `8 4 2 1`、`7 4 2 1`、`4 2 2 1`、`2 4 2 1`（Aiken）、`8 4 -2 -1`、`Excess-3`（余三码，每位加 3 实现自补）与 `IBM 8 4 2 1` 共 7 种方案。",
    "usage": "默认 `legacy` 档将数字串与紧凑 BCD 十六进制互转，勾选 `compat` 输出空格分隔的 4 位二进制半字节（如 `1234` → `0001 0010 0011 0100`）；切换 `mode=cc` 可选 7 种 `scheme`、`packed`（压缩/非压缩）、`signed`（符号半字节）及 `ioFormat`（`Nibbles`/`Bytes`/`Raw`）。"
  },
  "beaufortVariant": {
    "tips": [
      "三者一眼分辨：维吉尼亚 $c=(p+k)\\bmod 26$；标准 Beaufort $c=(k-p)\\bmod 26$ 且自反；变体 Beaufort $c=(p-k)\\bmod 26$ 且**不**自反。",
      "判别技巧：把密文当明文再跑一次「加密」——若得到可读文本，那是标准 Beaufort（自反）；变体 Beaufort 必须切到解码方向。",
      "等价用法：变体 Beaufort 的加密式恰好等于标准维吉尼亚的解密式，两者互为逆操作。",
      "历史上常称「德意志变体」（*Variante allemande de Beaufort*），属 19 世纪经典 Vigenère/Beaufort 多表代换家族。",
      "密钥含非字母会被忽略；若过滤后无字母会显式报错。安全边界同周期多表替换，仅用于古典密码教学与 CTF。"
    ]
  },
  "bellaso": {
    "what": "**Bellaso 密码**：`1553` 年意大利密码学家 **Giovan Battista Bellaso** 发表于《*La cifra del Sig. Giovan Battista Bellaso*》的互反多表代换，历史上首次引入可更换密钥的双钥体系；本工具采用生成密钥构造互反字母表族并按**词**取密钥字母选表的常见复原口径。",
    "tips": [
      "识别：整体重合指数低于明文语言，但每个单词内部仍是单表替换（同型词如 `ABCBA` 保持词型特征）。",
      "**历史口径声明**：Bellaso `1553` 年原著包含多组互反索引表与逐字母/逐词变体；本工具实现的是双密钥（`genkey` 建 $N$ 张表 + `keyword` 按词推进）的经典 20/26 字母互反表复原口径。",
      "词密钥的推进单位是「词」而非「字母」，这是它与 Vigenère 密码最直观的区别。",
      "字母表长度须为偶数以保证前后两半互反，`20`（经典意大利语，无 `J/K/U/W/Y/Z`）与 `26` 两档均满足。",
      "安全边界：词内保留单表结构，仅适用于密码史教学与 CTF。"
    ]
  },
  "bifid": {
    "tips": [
      "**重要边界**：`period=1` 时每个字母的 `(row, col)` 拆开后立刻原位重拼，因此**退化为恒等映射（密文 = 明文，无加密效果）**，并非普通 Polybius 坐标输出；至少需 `period >= 2` 才产生扩散。",
      "`I` 与 `J` 合并到同一格，解密时需结合语境区分；本工具固定采用「行-列（Row-Column）」读序，未内置「列-行」互换档。",
      "属于分数化（fractionation）密码，单字符信息被拆散到两个密文位，抗单表频率分析强于简单替换。"
    ]
  },
  "bin2img": {
    "what": "**二进制转图片（Bits → PNG）**：将 `0`/`1` 比特流按指定行宽排布渲染为黑白像素点阵 PNG，常用于识别隐藏文字、二维码或像素画位流（单向渲染，不执行图像到 0/1 的反向二值化）。",
    "tips": [
      "若比特总长恰好为 $W \\times H$ 的合成数，建议枚举总长度的因数（尤其是 `21`/`25`/`29`/`33` 等常见 QR 码边长）尝试对齐 `width`。",
      "**方向边界声明**：本算子仅将 `0`/`1` 文本渲染为点阵图；若需把普通彩色/灰度图像按 Rec. 601 亮度阈值转成 `0`/`1` 矩阵，请配合图像灰度与位平面工具处理。"
    ]
  },
  "binaryComplement": {
    "what": "**原码 / 反码 / 补码计算**：依据计算机有符号整数表示体系（补码由 **John von Neumann** 在 `1945` 年 EDVAC 报告中推广确立），按自适应 8/16/32 位宽输出给定十进制整数的原码、反码与补码。",
    "principle": "设位宽为 $n \\in \\{8, 16, 32\\}$：\n- **原码**：最高位为符号位（`0` 正 `1` 负），其余 $n-1$ 位为绝对值二进制；\n- **反码**：正数同原码，负数将数值位逐位取反；\n- **补码**：正数同原码，负数为反码加 `1`，其数值恒满足\n\n$$V = -b_{n-1} 2^{n-1} + \\sum_{i=0}^{n-2} b_i 2^i$$\n\n**功能边界声明**：本工具专用于十进制整数的有符号编码换算，**并非**对任意文本/字节流做逐位 NOT 翻转（Bit Flip）；如需对任意字节流按位取反，请使用 `asciiRadix`（开启 `invert`）或 `xor`（密钥 `0xFF`）。"
  },
  "bitReverse": {
    "what": "**位序反转（Bit Reversal）**：按选定粒度（单字节 8 位、16 位字、32 位双字或整段比特流）将比特序列左右镜像颠倒（第 $i$ 位与第 $W-1-i$ 位互换），严格自反。",
    "principle": "对每个宽度为 $W$ 比特的分组，将第 $i$ 位映射至第 $W - 1 - i$ 位（单字节 `byte` 档 $W=8$，等价分治交换高/低 4 位、2 位、1 位；`word16` 档 $W=16$、`dword32` 档 $W=32$、`whole` 档对整条比特流首尾倒序）。文本先按 UTF-8 转为字节流再反转输出 Hex，解密时执行同一操作即还原。",
    "usage": "参数 `period` 选择翻转粒度：`byte`（逐字节 8 位，默认）、`word16`（16 位）、`dword32`（32 位）或 `whole`（整段位流全反转）。`encode` 文本→Hex，`decode` Hex→文本（同参数下自反）。"
  },
  "bitRotate": {
    "principle": "对每个 8 位字节 $b \\in [0, 255]$，循环左移 $n \\in [1, 7]$ 位定义为\n\n$$\\mathrm{ROL}_8(b, n) = \\bigl((b \\ll n) \\mid (b \\gg (8 - n))\\bigr) \\bmod 256$$\n\n循环右移 $\\mathrm{ROR}_8(b, n) = \\mathrm{ROL}_8(b, 8 - n)$ 无比特丢失、严格可逆；勾选 `carryThrough` 可将移出位串接至相邻字节形成跨字节循环。另提供非循环的 `shiftLeft` 与 `shiftRight`（可选逻辑零补或算术符号位扩展，**会丢弃移出位且不可逆**）。\n\n**粒度声明**：旋转/移位默认以 `8` 位字节为单位（跨字节需开启 `carryThrough`），不支持任意自定义 $B$ 位非字节对齐块宽。",
    "usage": "参数：`opMode` 可选 `rotate`（循环移位，默认）、`shiftLeft` 或 `shiftRight`；`dir`（`left`/`right`，仅 `rotate`）；`bits`（移位步数 `1`–`7`）；`carryThrough`（跨字节进位贯穿）；`shiftType`（右移可选 `logical` 逻辑或 `arithmetic` 算术）。`encode` 文本→Hex，`decode` 反向旋转还原。"
  },
  "blub": {
    "what": "**Blub! 语言**：由 **Frank Buss** 于 `2003` 年设计的鱼类主题奇异编程语言（源自 **Urban Müller** `1993` 年的 Brainfuck 与 David Morgan-Mar 的 Ook!），以 `Blub.`、`Blub?`、`Blub!` 两两配对映射 Brainfuck 的 8 条指令。",
    "tips": [
      "满屏 `Blub.` `Blub?` `Blub!` 即为 Blub!（Ook! 鱼语同构方言），token 总数恒为偶数，两个一组对应 1 条 Brainfuck 指令。",
      "**解析口径提示**：本工具按标准完整记号 `Blub.` / `Blub?` / `Blub!` 解析；部分 CTF 题目会省略单词 `Blub` 仅保留 `.` `?` `!` 标点流，遇该简写时需先补回 `Blub` 前缀再解码。"
    ]
  },
  "bookCipher": {
    "what": "**书卷密码（Book Cipher）**：溯源至公元前 4 世纪 **Aeneas Tacticus** 针孔标字法并因 `1885` 年 **Beale 密码**（以 1776 年美国《独立宣言》为密钥书）闻名，加解密双方共享同一参考文本，将每个词编码为其在书中的位置编号。",
    "tips": [
      "CTF 中给出一段长正文配一串数字（或 `行.词` 对）时优先考虑书卷密码，参考文本往往直接嵌在题面中。",
      "`next` 策略下重复词编号单调推进，而 `first` 策略下重复词始终复用同一最小编号。",
      "**模式边界声明**：本工具实现的是整词索引的 1 维（`word`）与 2 维（`line-word`）书卷密码，不直接处理 3/4 维排版坐标（`页-行-词-字母`）或 Beale 密码那种「取第 $N$ 词**首字母**」的变体。"
    ]
  },
  "brainfuck": {
    "what": "**Brainfuck**：由瑞士程序员 **Urban Müller** 于 `1993` 年创造的图灵完备极简奇异编程语言（初衷是写出 Amiga 上最小的编译器，体积仅约 `240` 字节），全部语法仅由 `8` 个字符指令构成。",
    "principle": "模型等价于一台操作 `30000` 字节一维磁带（每格 8 位无符号整数 `0`–`255` 模 `256` 回绕）与数据指针的图灵机，8 条指令为：\n\n- `>` / `<`：指针右移 / 左移一格；\n- `+` / `-`：当前单元加 `1` / 减 `1`；\n- `.` / `,`：输出当前单元字节 / 读入一字节；\n- `[` / `]`：当前单元为 `0` 时跳至匹配 `]` 后 / 非 `0` 时跳回匹配 `[`。\n\n其余一切非指令字符均视作注释忽略。"
  },
  "bwt": {
    "what": "**Burrows–Wheeler 变换（BWT）**：由 **Michael Burrows** 与 **David Wheeler** 于 `1994` 年（DEC SRC 技术报告 124）发表的可逆块排序变换，是 `bzip2` 压缩的核心前置步骤（可逆但不加密）。",
    "principle": "构造长度为 $n$ 的输入串全部 $n$ 个循环移位并按字典序排序成 $n \\times n$ 矩阵，取**最后一列** $L$ 作为 BWT 输出，并记录原串所在行号 `primary`（0 起）。因相同上下文字符聚拢（如 `banana` → `nnbaaa`），极利于后续 MTF + RLE + 熵编码压缩；逆变换借助 **LF-mapping** 从 `primary` 迭代 $n$ 步无损还原。\n\n**哨兵口径声明**：开启 `eofSentinel` 时，末尾追加的 `$` 按「严格小于所有字符」的虚拟 EOF 哨兵排序（无需另存行号），与把 `$` 当作普通 ASCII 36 参与字典序比较的做法不同。"
  },
  "byteSwap": {
    "what": "**字节序反转（Endianness / Byte Swap）**：在网络大端（Big-Endian）与 x86 小端（Little-Endian）间按 2/4/8 字节（或自定义字长）分组逆序排列字节；术语由 **Danny Cohen** 于 `1980` 年在 IEN 137 备忘录借用《格列佛游记》典故确立。",
    "principle": "对 $n$ 字节无符号整数 $N = \\sum_{i=0}^{n-1} b_i \\cdot 256^i$，大端序按 $b_{n-1}, \\dots, b_0$（高位在前）存放，小端序按 $b_0, \\dots, b_{n-1}$（低位在前）存放；分组反转仅调换组内字节顺序（$0 \\leftrightarrow w-1$），**不改变单个字节内部的 8 位比特顺序**（那是 `bitReverse`）。",
    "usage": "参数：`mode` 可选 `text`（默认，文本↔Hex）、`hex`（十六进制输入输出）或 `raw`；`group` 选 `2`/`4`/`8` 字节分组（或由 `wordLength` 指定任意字长）；`padIncomplete` 控制末组不足时是否补 `0x00`。同参数下严格自反。"
  },
  "caesar": {
    "usage": "参数：`shift` 初始位移（默认 `3`；`shift=1` 即史称奥古斯都密码 / `ROT1`，`shift=13` 即自反 `ROT13`）；`mode` 可选 `standard`（固定移位）、`progInc`（递进递增）或 `progDec`（递进递减），配 `step` 步长与 `advanceOn`（`all` 全部字符 / `alpha` 仅字母推进）；`charset` 可选 `alpha`（26 字母）或 `ascii`（可打印 ASCII）。"
  },
  "cardanGrille": {
    "principle": "掩模是一串任意长度的 `X`（实格）与 `_`（孔位）：\n\n- **`fill` 档**：明文逐字填入孔位（若明文短于孔位数，默认用 `padChar` 即 `X` 补齐），实位填入可控种子 `seed` 生成的随机大写字母或自定义 `filler` 循环串；\n- **`hide` 档（黎塞留红衣主教形态）**：明文入孔位，掩护文本 `coverText` 依序补满实位，产出自然可读的伪装文段。\n\n解密将等长掩模覆于密文上直接读出孔位字符。",
    "tips": [
      "密文长度必须严格等于掩模长度——逐格对齐是全部前提。",
      "`hide` 档掩护文本贴合日常书信语境时极具隐蔽性（17 世纪法国黎塞留红衣主教曾使用类似手法）。",
      "卡丹格不旋转（区别于 1881 年 Fleissner 四次 90° 旋转的转动格栅 `turningGrille`）；无掩模时需依赖疑似词（probable-word）与孔密度分析。"
    ]
  },
  "chineseNum": {
    "what": "**中文数字逐位互转**：在阿拉伯数字 `0`–`9` 与中文数字 `零一二三四五六七八九` 之间做**逐位**一一替换（`2024 ↔ 二零二四`），**不是**带「十/百/千/万/亿」位权的传统中文读数。",
    "principle": "历史上中文数字自商代甲骨文起即采用十进制乘法位权记数，组合 `零一二三四五六七八九` 与位权字 `十、百、千、万、亿`（按四位万进分级），另有防涂改的财务大写 `零壹贰叁肆伍陆柒捌玖拾佰仟万`。\n\n**实现范围声明**：本工具仅执行无位权的**逐位符号映射**（`0`–`9` ↔ `零`–`九`，负号 `-` ↔ `负`），故 `21` 编为 `二一` 而非 `二十一`；解码仅识别 `零`，不识别圆圈 `〇`、位权字（`十/百/千/万`）或大写财务数字。"
  },
  "chuckUnary": {
    "what": "**Chuck Norris 一元游程码**：源自编程挑战平台 **CodinGame**（`2012`）经典谜题「Chuck Norris」的纯 `0` 游程编码——只用 `0` 与空格表达完整二进制位流。",
    "usage": "参数 `width` 默认 `7` 位 ASCII（CodinGame 原题标准，仅收 `0`–`127`），遇扩展字节可切 `8` 位（`0`–`255`）；越界或密文含非 `0`/空白字符均显式报错。",
    "tips": [
      "识别特征：通篇仅含 `0` 与空格且分组数为偶数（每对中首组只能是 `0` 或 `00`，分别表示位值 `1` 和 `0`）。",
      "还原出的总比特数必须是 `width` 的整数倍；7 位解不动时优先切换 `width=8`。",
      "实际题目有时会把符号 `0` 替换为其他单字符，或先套 A1Z26 再做游程编码，解码前可先将自定义字符统一替换为 `0`。"
    ]
  },
  "collon": {
    "what": "**Collon 密码**：归名于 20 世纪初法国古典密码学（**Émile Collon**）的 `5×5` 边坐标分数化密码，将每个明文字母替换为同行首字母与同列末字母，再按周期 $N$ 分组分离前后半。",
    "usage": "两个参数：`grid` 为 25 字母方阵（默认标准 `A`–`Z` 去 `J`；输入短于 25 字则按关键词去重补全生成）与 `series` 分组周期 $N$（默认 `2`）。仅处理 `A`–`Z` 并输出大写；编码密文恒为明文两倍长，解码要求偶数长。",
    "tips": [
      "识别特征：密文长度为偶数，全篇至多仅含 `9` 种不同字母（左列 5 个行首 + 底行 5 个列末，共享左下角 1 格）；每组 $2N$ 字符的前 $N$ 位必属左列、后 $N$ 位必属底行。",
      "**方向口径声明**：Collon 的行首/行末 × 列首/列末与输出先后共可组合 `8` 种方向，本工具固定实现经典默认组合（行首 + 列末、先输出行首再输出列末）；若外部密文采用行末/列首组合，须按对应边坐标换算。",
      "若解码报字符不在网格内，请检查 5×5 方阵省略的字母（常见为去 `J`、去 `W` 或去 `Q`）。",
      "安全边界：单字母频率与边集合结构明显暴露，仅适用于古典密码教学与 CTF。"
    ]
  },
  "colorInfo": {
    "what": "**颜色全息信息**：依据 **W3C CSS Color Module / X11** 色彩规范（24 位 sRGB `#RRGGBB` / `#RGB` 与 `147` 个 CSS3/SVG 标准命名色），输入任意格式颜色即可一次性输出全部色彩空间表示与最近命名色。"
  },
  "columnar": {
    "principle": "将关键词的 $m$ 个字母按字母表升序稳定编号（同字母从左到右先后编号）确定读列次序 $\\pi$，将明文按行写入 $m$ 列网格后依 $\\pi$ 逐列读出密文。\n\n**实现口径声明**：本工具采用**不完整列换位**（Incomplete Columnar Transposition，末尾不补 `X` 填充，例如 `COLUMNS` 配密钥 `COL` 输出 `CUSLNOM` 而非补齐后的 `CUSLNXOMX`），且固定为「按行写入、按列读出」；纯换位不改变单字母频率，可用双字母图统计破译。"
  },
  "crc16": {
    "what": "**CRC-16/IBM-3740（CCITT-FALSE）**：基于 **W. Wesley Peterson**（`1961`）循环冗余校验理论的 16 位检错码独立参数组，不是密码学哈希。",
    "principle": "CRC 将输入位串视为有限域 $\\mathrm{GF}(2)$ 上的多项式，用 16 次生成多项式\n\n$$G(x) = x^{16} + x^{12} + x^5 + 1 \\quad (\\text{简记 } \\texttt{0x1021})$$\n\n执行模 2 除法取 16 位余数（以下列出正常形式参数）：\n\n```text\npoly=0x1021\ninit=0xffff\nrefin=false\nrefout=false\nxorout=0x0000\n```\n\n**参数组边界**：本算子固定计算 `CRC-16/IBM-3740 (CCITT-FALSE)`；`CRC-16/MODBUS`、`ARC (IBM)`、`XMODEM`、`KERMIT`、`X-25` 等使用不同多项式或初始/反射参数，请切换对应 CRC 档位。"
  },
  "crc32": {
    "what": "**CRC-32/ISO-HDLC（IEEE 802.3）**：基于 **W. Wesley Peterson**（`1961`）循环冗余校验理论、广泛用于以太网、ZIP、PNG 与 Gzip 的 32 位检错校验码，不是密码学哈希。",
    "principle": "CRC-32 将输入位串视为 $\\mathrm{GF}(2)$ 上的多项式，除以标准 32 次生成多项式（正常记法 `0x04C11DB7`，反射实现记作 `0xEDB88320`）：\n\n$$G(x) = x^{32} + x^{26} + x^{23} + x^{22} + x^{16} + x^{12} + x^{11} + x^{10} + x^8 + x^7 + x^5 + x^4 + x^2 + x + 1$$\n\n```text\npoly=0x04c11db7\ninit=0xffffffff\nrefin=true\nrefout=true\nxorout=0xffffffff\n```"
  },
  "deadfish": {
    "what": "**Deadfish** 是由 **Jonathan Todd Skinner** 设计的极简非图灵完备深奥编程语言（esolang）：仅有一个初值为 `0` 的整数累加器和四条指令——`i`（加 1）、`d`（减 1）、`s`（平方）、`o`（输出），且每当累加器等于 `-1` 或 `256` 时强制归零。",
    "principle": "解释器维护单一整数寄存器 $x$（初值 $0$），按顺序扫描指令字符并忽略未知字符：\n- `i`：$x \\leftarrow x + 1$\n- `d`：$x \\leftarrow x - 1$\n- `s`：$x \\leftarrow x^2$\n- `o`：记录当前值 $x$\n\n每步执行后立即检查溢出规则：若 $x = -1$ 或 $x = 256$（含 `s` 平方恰得 $16^2=256$），则立即重置 $x \\leftarrow 0$。除标准 `idso` 外，还支持 `xkcd`（`x/d/k/c`）、`numbered`（`1/2/3/4`）和 `helper`（`+/-/²/=`）三种指令方言；`encode` 方向则将文本 ASCII 码转换为对应的 Deadfish 指令序列。",
    "usage": "双向 `decode`（执行 Deadfish 代码）/ `encode`（将文本编为 Deadfish 指令）。参数：\n- `variant`：指令变体，可选 `idso`（默认）、`xkcd`、`numbered`、`helper`；\n- `output`：解码输出格式，可选 `numbers`（数值及 ASCII 预览，默认）、`ascii`（按 ASCII 字节还原文本）、`a1z26`（按 1–26 映射字母）。",
    "examples": [
      {
        "in": "iiisdo",
        "param": "decode, variant=idso, output=numbers",
        "out": "8\n(chars: ·)",
        "desc": "0 → +3=3 → 平方=9 → -1=8 → 输出 8",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "idso",
            "output": "numbers"
          },
          "match": "exact"
        }
      },
      {
        "in": "iiiiiiiiisdddddddddoiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiio",
        "param": "decode, variant=idso, output=ascii",
        "out": "Hi",
        "desc": "9²-9=72 ('H')，再 +33=105 ('i')，ASCII 输出 Hi",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "idso",
            "output": "ascii"
          },
          "match": "exact"
        }
      },
      {
        "in": "HI",
        "param": "encode, variant=idso, output=ascii",
        "out": "iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiioio",
        "desc": "将文本 HI 编码为标准 idso 指令串",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "idso",
            "output": "ascii"
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "看到大段仅含 `i/d/s/o`（或 `x/d/k/c`）的重复字符串，大概率是 Deadfish；若输出全是 `65..122` 之间的整数，直接把 `output` 切到 `ascii` 即可还原明文。",
      "归零触发点精确为 `-1` 与 `256`（不是模 256 截断！例如 $17^2 = 289$ 不会归零，而 $16^2 = 256$ 会立即归零）。",
      "由于 Deadfish 没有循环、分支与内存数组，它不是图灵完备语言；本工具单次运行设有 `1,000,000` 步上限以防恶意超长载荷。"
    ],
    "aka": [
      "Deadfish",
      "死鱼语言",
      "idso 编码",
      "idso 语言",
      "Deadfish 累加器",
      "xkcd Deadfish",
      "Deadfish esolang",
      "Deadfish language",
      "Deadfish accumulator",
      "Jonathan Todd Skinner Deadfish"
    ]
  },
  "decabit": {
    "what": "**Decabit（十位脉冲码）**：由瑞士电气公司 **Zellweger AG**（苏黎世乌斯特，`1960–1970` 年代）为交流电网音频纹波控制（*Rundsteuerung*，远程切换电价与路灯）设计的 10 脉冲等重抗噪编码，后来常被借用为 7-bit ASCII（`0–126`）的 `+`/`-` 字符编码。",
    "principle": "每个码字由 10 个脉冲（`+` 或 `-`）构成。由于 10 位中恰好含 `5` 个 `+` 与 `5` 个 `-` 的组合共有 $\\binom{10}{5} = 252$ 种，将互补对称码字成对归并后得到 `126` 个等重抗噪码字（对应 `0–125`），再以全 `+`（`++++++++++`）补作第 `127` 个码位（`126` = `~`）。\n\n`encode` 读取输入文本中 ASCII 码位 `0–126` 的每个字符查表输出 10 字符 `+`/`-` 脉冲组（以空格分隔，跳过 `127` 及更高码位）；`decode` 过滤出 `+`/`-` 字符并每 10 位查反表还原。",
    "usage": "双向 `encode`/`decode`。参数 `asNumber`（布尔，默认 `false`，**仅作用于 `decode`**）：\n- `encode`：固定将 ASCII `0–126` 文本转为每组 10 位的 `+`/`-` 脉冲串；\n- `decode`（`asNumber=false`）：将脉冲串还原为 ASCII 字符；\n- `decode`（`asNumber=true`）：还原为空格分隔的 `0–126` 十进制整数。",
    "examples": [
      {
        "in": "HI",
        "param": "encode",
        "out": "--+-+-+++- +----++++-",
        "desc": "将 HI（ASCII 72, 73）编码为两组 10 位 Decabit 脉冲",
        "run": {
          "dir": "encode",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "--+-+-+++- +----++++-",
        "param": "decode, asNumber=false",
        "out": "HI",
        "desc": "将 10 位脉冲组解码回 ASCII 文本",
        "run": {
          "dir": "decode",
          "params": {
            "asNumber": false
          },
          "match": "exact"
        }
      },
      {
        "in": "--+-+-+++- +----++++-",
        "param": "decode, asNumber=true",
        "out": "72 73 ",
        "desc": "以十进制码值模式解码（72='H', 73='I'）",
        "run": {
          "dir": "decode",
          "params": {
            "asNumber": true
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "识别特征：整段密文仅含 `+` 与 `-`（有时以空格分隔），去除空白后总长度必为 `10` 的整数倍，且绝大多数 10 位组内恰好有 `5` 个 `+` 和 `5` 个 `-`（仅 `126` 对应 `++++++++++`）。",
      "编码域严格覆盖 `0..126`（共 127 个值），不含 ASCII `127`（DEL）与多字节 UTF-8 汉字；脉冲若用 `1/0` 表示，只需先将 `1→+`、`0→-` 替换即可解码。"
    ],
    "aka": [
      "Decabit",
      "十位脉冲码",
      "Zellweger 脉码",
      "Zellweger Decabit",
      "电网纹波控制码",
      "十比特等重码",
      "+/- 脉冲编码",
      "10-bit pulse code",
      "ripple control code",
      "5-of-10 constant-weight code"
    ]
  },
  "deflateRawCodec": {
    "what": "**Raw Deflate（裸 DEFLATE，RFC 1951）**：由 **Phil Katz** 于 `1993` 年为 PKZIP 2.0 设计、**L. Peter Deutsch** 于 `1996` 年在 **RFC 1951** 标准化的无损压缩裸流格式（组合 `1977` 年 LZ77 滑动窗口与 `1952` 年 Huffman 编码），不含 zlib（RFC 1950）或 gzip（RFC 1952）外层头尾。",
    "examples": [
      {
        "in": "cb48cdc9c957c8409000",
        "param": "decode, inputEnc=hex",
        "out": "hello hello hello",
        "desc": "将十六进制裸 DEFLATE 流解压为原文",
        "run": {
          "dir": "decode",
          "params": {
            "inputEnc": "hex"
          },
          "match": "exact"
        }
      },
      {
        "in": "hello hello hello",
        "param": "encode, inputEnc=utf8, Dynamic Huffman",
        "out": "y0jNyclXyECQAA==",
        "desc": "以动态哈夫曼裸 DEFLATE 压缩并输出 Base64",
        "run": {
          "dir": "encode",
          "params": {
            "inputEnc": "utf8",
            "compressionType": "Dynamic Huffman Coding"
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "裸 DEFLATE **没有固定魔数**（既无 zlib 的 `78 9C` 头与 4 字节 Adler-32 尾，也无 gzip 的 `1F 8B` 头与 CRC-32 尾）；在 ZIP 内部压缩体、PDF `/FlateDecode`（去 2 字节 zlib 头后）及 HTTP/WebSocket `permessage-deflate` 中极为常见。",
      "若数据以 `78 01 / 78 9C / 78 DA` 开头请改用 **Zlib** 算子，以 `1F 8B` 开头请改用 **Gzip** 算子；本算子 `encode` 输出 Base64（可同时导出 `.deflate` 文件），`decode` 支持 `hex`、`base64` 与原始字节。"
    ]
  },
  "doubleTrans": {
    "what": "**双列换位密码（Double Columnar Transposition）**：先后用两个独立关键词连续执行两次不完全列换位的经典手工军用密码。一战德军 **ÜBCHI** 密码、二战英美 **SOE/OSS** 特工通信及冷战苏联 **VIC** 密码均以其为核心换位层，在仅有单条密文时抗分析能力远胜单次列换位。",
    "examples": [
      {
        "in": "ATTACKATDAWN",
        "param": "encode, key1=ZEBRA, key2=STRIPE",
        "out": "AWTATKTDCNAA",
        "desc": "以 ZEBRA 与 STRIPE 执行两轮列换位加密",
        "run": {
          "dir": "encode",
          "params": {
            "key1": "ZEBRA",
            "key2": "STRIPE"
          },
          "match": "exact"
        }
      },
      {
        "in": "AWTATKTDCNAA",
        "param": "decode, key1=ZEBRA, key2=STRIPE",
        "out": "ATTACKATDAWN",
        "desc": "逆序先解 STRIPE 再解 ZEBRA 还原明文",
        "run": {
          "dir": "decode",
          "params": {
            "key1": "ZEBRA",
            "key2": "STRIPE"
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "单字母频率统计（IC 重合指数）与原文完全一致，这是识别所有纯换位密码的首要特征；当两关键词长度互素时，二次列换位能彻底打散单轮换位残留的周期结构。",
      "**实现细节说明**：本工具在关键词含重复字母时**保留全部列**并按从左到右稳定排序（如 `BATTLE` 排 `6` 列）；`encode` 会自动剥离非字母，但 **`decode` 不会剥离空格/标点**（密文含空格会错位列长，解密前请先去除空白）。本算子固定为「列换位 + 列换位」，不含行换位模式。"
    ],
    "aka": [
      "双列换位",
      "双重换位密码",
      "双重列换位",
      "二次列移位",
      "ÜBCHI 密码",
      "双关键词换位",
      "Double Transposition",
      "Double Columnar Transposition",
      "SOE double transposition",
      "two-key columnar cipher"
    ]
  },
  "dtmf": {
    "what": "**DTMF 拨号音频率表（Dual-Tone Multi-Frequency / 双音多频）**：由贝尔实验室研发、AT&T 于 `1963` 年 11 月 18 日以 **Touch-Tone** 商用的电话按键双音信令（国际标准 **ITU-T Q.23**）。本工具为**单向查表算子**：输入按键字符（`0–9`、`*`、`#`、`A–D`），逐键输出对应的低频行 + 高频列频率对。",
    "principle": "DTMF 将 16 个按键排成 $4 \\times 4$ 矩阵，每个按键同时叠加一个低频组频率 $f_L \\in \\{697, 770, 852, 941\\}\\,\\text{Hz}$ 与一个高频组频率 $f_H \\in \\{1209, 1336, 1477, 1633\\}\\,\\text{Hz}$（第 4 列 `A/B/C/D` 源自美军 Autovon 优先级呼叫键）：\n\n```text\n           1209 Hz   1336 Hz   1477 Hz   1633 Hz\n697 Hz  |    1         2         3         A\n770 Hz  |    4         5         6         B\n852 Hz  |    7         8         9         C\n941 Hz  |    *         0         #         D\n```\n\n各频率按近似非谐波比（约 $21/19$）选取，使日常人声共振峰极难同时命中一对有效双音。本算子扫描输入中的合法按键并逐行输出 `key → f_L Hz + f_H Hz`。",
    "usage": "无参数，单向 `run`（**按键序列 → 频率对**）：输入由 `0–9`、`*`、`#`、`A–D`（不区分大小写）组成的按键串，非按键字符会被忽略。\n\n```text\n输入: 123*#\n输出:\n1 → 697 Hz + 1209 Hz\n2 → 697 Hz + 1336 Hz\n3 → 697 Hz + 1477 Hz\n* → 941 Hz + 1209 Hz\n# → 941 Hz + 1477 Hz\n```",
    "examples": [
      {
        "in": "123*#",
        "param": "run",
        "out": "1 → 697 Hz + 1209 Hz\n2 → 697 Hz + 1336 Hz\n3 → 697 Hz + 1477 Hz\n* → 941 Hz + 1209 Hz\n# → 941 Hz + 1477 Hz",
        "desc": "查询按键 123*# 对应的 DTMF 双音频率对",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "1A*#",
        "param": "run",
        "out": "1 → 697 Hz + 1209 Hz\nA → 697 Hz + 1633 Hz\n* → 941 Hz + 1209 Hz\n# → 941 Hz + 1477 Hz",
        "desc": "包含第 4 列扩展键 A（1633 Hz）的查表输出",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "**方向与范围声明**：本算子仅执行**按键 → 频率对**单向查表，**不接受** `697+1209` 反向文本解码或音频文件解析；如需从 `.wav` 录音识别按键（Goertzel/FFT）或合成真实双音音频，请使用主工具箱的 **`dtmfWav`** 算子。",
      "CTF 音频题遇到电话拨号「嘟嘟」声，在频谱图（Spectrogram）中读取每段声音的两条水平亮线频率，即可对照上述 4×4 矩阵直接还原按键序列。"
    ],
    "aka": [
      "DTMF",
      "双音多频",
      "电话拨号音",
      "按键音频率表",
      "Touch-Tone",
      "ITU-T Q.23",
      "拨号双音频率",
      "Dual-Tone Multi-Frequency",
      "DTMF frequency table",
      "telephone keypad tones"
    ]
  },
  "ean13": {
    "what": "**EAN-13 校验位计算与验证（GS1 GTIN-13 / ISBN-13，ISO/IEC 15420）**：EAN-13 于 `1976–1977` 年在 IBM 工程师 George Laurer `1973` 年设计的 12 位 UPC-A 基础上扩展为 13 位国际商品条码，其 1/3 交替加权模 10 校验规则同样用于 `2005` 年推行的 **ISBN-13**（前缀 `978`/`979`）。本工具专注于第 13 位校验码计算与合法性校验。",
    "usage": "无参数，双向 `encode`/`decode`（自动剥离输入中的连字符与非数字）：\n- `encode`：输入前 `12` 位数字，**仅返回单个第 13 位校验数字**（如 `978030640615` → `7`）；\n- `decode`：输入完整 `13` 位数字，校验末位是否符合模 10 权重并提示正确校验位。",
    "examples": [
      {
        "in": "978030640615",
        "param": "encode",
        "out": "7",
        "desc": "经典 ISBN-13/EAN-13 前 12 位计算得校验位 7（完整码 9780306406157）",
        "run": {
          "dir": "encode",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "9780306406157",
        "param": "decode",
        "out": "合法（EAN-13 模 10 校验通过）",
        "desc": "验证完整 13 位 EAN-13 / ISBN-13 合法性",
        "run": {
          "dir": "decode",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "690123456789",
        "param": "encode",
        "out": "2",
        "desc": "中国大陆前缀 690 示例：加权和 128，模 10 校验位为 2",
        "run": {
          "dir": "encode",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "**功能边界声明**：本算子仅执行 **12→1 位 Mod-10 校验位计算**与 **13 位校验验证**，不生成或解码 95 模块黑白条空比特串（L/G/R 左侧奇偶编码）；如需绘制光学一维条形码图像，请使用条形码生成算子。",
      "EAN-13 模 10 校验可检出全部单数字录入错误及绝大多数相邻对调错误（仅当相邻两数字差值为 `5` 时，$(1-3)\\cdot 5 \\equiv 0 \\pmod{10}$ 会漏检）。"
    ],
    "aka": [
      "EAN-13",
      "EAN13",
      "GTIN-13",
      "ISBN-13 校验位",
      "国际商品条码",
      "13位条形码校验",
      "条码模10校验",
      "GS1 GTIN-13",
      "EAN-13 check digit",
      "ISO/IEC 15420"
    ]
  },
  "ebcdic": {
    "what": "**EBCDIC（Extended Binary Coded Decimal Interchange Code）**：**IBM** 于 `1963`–`1964` 年随 **System/360** 大型机推出、衍生自 6 位穿孔卡 BCDIC 的 8 位字符编码，广泛遗存于 IBM z/OS、AS/400 与金融/政企老系统。",
    "usage": "参数：`codepage` 仅内置 `cp1047`（默认，POSIX/C 符号齐全）与 `cp037`（北美 IBM 主机常用）；`format` 选择字节表示（`hex`/`latin1`/`auto`）。双向 `encode`/`decode`，遇码页未定义字符显式报错；不包含日本/欧洲其他区域 EBCDIC 码页。"
  },
  "elias": {
    "what": "**Elias Gamma / Delta 编码**：由信息论先驱 **Peter Elias** 于 `1975` 年（*IEEE Transactions on Information Theory*）提出的两种通用无前缀整数编码，无需预先指定上界或分隔符即可自定界编码任意正整数 $x \\ge 1$。"
  },
  "enigma": {
    "what": "**Enigma 密码机（Wehrmacht Enigma I）**：德国工程师 **Arthur Scherbius** 于 `1918` 年取得专利、二战德军大规模使用的机电转子密码机（先由波兰 Marian Rejewski 团队于 `1932` 年首破，后由布莱切利园 Alan Turing 等人批量攻破）；本工具精确模拟经典 3 转子 **Enigma I**（转子 `I`–`V` + 反射器 `B`/`C`）。",
    "usage": "参数：`rotors`（左→右 3 枚转子，默认 `I II III`，支持 `I`–`V`）、`reflector`（`B` 或 `C`）、`ring`（环设置 Ringstellung，如 `AAA`）、`position`（初始窗口 `AAA`）、`plugboard`（插线板配对如 `AB CD EF`）。严格自反；非字母原样透传。\n\n**型号范围声明**：本算子实现标准陆空军 3 转子 **Enigma I**（不含海军 4 转子 M4、双缺口转子 `VI`–`VIII`、薄反射器 `B-thin`/`C-thin` 或 UKW-A）。"
  },
  "entropy": {
    "what": "**香农熵（Shannon Entropy）**：信息论之父 **Claude E. Shannon** 于 `1948` 年《通信的数学理论》提出的不确定性度量，单位 `bit/符号`，用于量化数据随机性与可压缩下界。"
  },
  "exifExtract": {
    "what": "**EXIF 元数据提取**：依据 **JEIDA / CIPA DC-008**（`1995` 年首次发布 Exif 1.0）规范，只读解析 JPEG `APP1` 段中的 TIFF/EXIF IFD 标签树，提取设备型号、拍摄时间、注释与 GPS 经纬度。",
    "usage": "上传 JPEG 图像直接运行（无额外参数），输出全部解析出的 EXIF 标签键值。\n\n**功能边界声明**：本工具执行只读 EXIF 提取（支持 JPEG `APP1` 段），不包含一键清除 EXIF 或独立 XMP/IPTC XML 解析功能。"
  },
  "filetime": {
    "what": "**Windows FILETIME 时间戳**：自 `1993` 年 **Windows NT** 确立并沿用于 NTFS `$MFT`、注册表、事件日志与 Active Directory 的 64 位 100 纳秒时间戳格式。"
  },
  "foursquare": {
    "what": "**Four-Square 四方密码**：法国密码学家 **Félix-Marie Delastelle** 于 `1902` 年在《*Traité Élémentaire de Cryptographie*》中提出的双字母方阵密码，由两张标准明文方阵与两张独立密钥方阵组成 2×2 田字阵。",
    "usage": "填入两个完整 25 字母排列 `key1`（右上）与 `key2`（左下，均不含 `J`），双向 `encode`/`decode`；明文奇数长末尾补 `X`。\n\n**口径声明**：本实现采用 Delastelle 经典两密钥形式（左上与右下固定为标准字母表，且 `key1`/`key2` 须给足 25 字母而非自动展开短关键词），不同于允许四张方阵全部自定义的变体。"
  },
  "freqAnalysis": {
    "what": "**频率分析（n-gram Frequency Analysis）**：源自公元 9 世纪阿拉伯学者 **Al-Kindi**《破译密码信息手稿》（*Manuscript on Deciphering Cryptographic Messages*）的统计破译法，统计密文单字母（1-gram）、双字母（2-gram）与三字母（3-gram）分布并绘制条形图。"
  },
  "gcd": {
    "what": "**最大公约数（GCD）与最小公倍数（LCM）**：基于约公元前 `300` 年欧几里得《几何原本》第七卷辗转相除法，计算多个整数的 $\\gcd$ 与 $\\operatorname{lcm}$。",
    "principle": "使用欧几里得辗转相除法 $\\gcd(a, b) = \\gcd(b, a \\bmod b)$ 两两归并求最大公约数，并利用恒等式 $\\gcd(a, b) \\cdot \\operatorname{lcm}(a, b) = |a \\cdot b|$ 递推求得最小公倍数。"
  },
  "geoHash": {
    "what": "**Geohash 地理空间编码**：由 **Gustavo Niemeyer** 于 `2008` 年发明并释放至公有领域的递归空间网格编码，把经纬度压缩为短 Base32 字符串并支持解码回格心坐标。",
    "principle": "将经度 `[-180, 180]` 与纬度 `[-90, 90]` 各自反复二分（右/上半区记 `1`，左/下半区记 `0`），按**经度在偶数位（第 0,2,4…位）、纬度在奇数位（第 1,3,5…位）**交错拼成 Z 序（Morton）比特流，每 `5` 比特查专用 Base32 表 `0123456789bcdefghjkmnpqrstuvwxyz`（跳过 `a/i/l/o`）。\n\n解码返回对应矩形网格的中心坐标；注意跨赤道或本初子午线等大格边界时，物理相邻两点可能拥有截然不同的前缀。"
  },
  "geoUtm": {
    "what": "**UTM 通用横轴墨卡托坐标**：`1940` 年代由美军工兵测绘体系确立、现基于 **WGS84**（`1984`）椭球的全球 60 带米制网格投影（覆盖 `80°S`–`84°N`），格式如 `50S 448709 4416831`。",
    "principle": "基于 **WGS84** 椭球（长半轴 $a = 6378137\\text{ m}$）与横轴墨卡托投影（中央经线比例因子 $k_0 = 0.9996$，Snyder/USGS 公式）：地球按 `6°` 经度划为 `1`–`60` 号投影带（$\\text{zone} = \\lfloor(\\lambda + 180)/6\\rfloor + 1$），纬度带从 `C` 至 `X`（跳过 `I`/`O`，每 `8°` 一带，`X` 带宽 `12°`）。\n\n中央经线东距加 `500000 m`，南半球北距加 `10000000 m` 以免出现负值；两极以外（`>84°N` 或 `<80°S`）在标准测绘中改用 UPS 投影，本工具聚焦常规 UTM 区域。"
  },
  "goldbug": {
    "what": "**金甲虫密码（The Gold-Bug Cipher）**：出自美国作家 **Edgar Allan Poe** 于 `1843` 年发表的著名推理小说《金甲虫》（*The Gold-Bug*）中的基德船长藏宝单表符号替换密码。",
    "principle": "默认采用通行完整 26 字母教学表：`A5 B2 C- D† E8 F1 G3 H4 I6 J, K7 L0 M9 N* O‡ P. Q$ R( S) T; U? V¶ W] X¢ Y: Z[`（严格一对一单表替换）。\n\n**史实说明**：爱伦坡 `1843` 年原著密文中实际仅使用了 `20` 个英文字母，表中其余字母（如 `J/K/Q/W/X/Z` 等）由后世密码学教材补齐成完整 26 字母表；`alphabet=legacy` 保留旧版自定义兼容表，两者不可混用。"
  },
  "graycode": {
    "what": "**格雷码（Gray Code / Reflected Binary Code）**：由贝尔实验室物理学家 **Frank Gray** 于 `1947` 年申请、`1953` 年获颁专利（US 2,632,058）的相邻仅变 1 比特二进制编码，支持文本比特流（`text`）、整数（`num`）与逐字节（`bytes`）三种模式。",
    "principle": "对无符号整数 $B$，其二进制格雷码定义为 $G = B \\oplus (B \\gg 1)$，即最高位保持不变，其余各位 $g_i = b_i \\oplus b_{i-1}$；逆变换逐位递推 $b_i = g_i \\oplus b_{i-1}$。\n\n相邻整数的汉明距离恒为 `1`，可消除机械编码器与异步硬件总线翻转毛刺。本工具支持 `text`（UTF-8 全位流连续格雷变换）、`num`（十进制整数↔格雷二进制，可设固定位宽 `bits`）与 `bytes`（逐字节独立变换）。",
    "usage": "参数：`mode` 可选 `text`（默认，整段文本比特流）、`num`（整数格雷码，配 `bits` 指定补零位宽，`0`=不定宽）或 `bytes`（逐字节独立变换）。双向 `encode`/`decode`。"
  },
  "gzipCodec": {
    "what": "**Gzip 压缩 / 解压（RFC 1952）**：由 **Jean-loup Gailly** 与 **Mark Adler** 于 `1992` 年发布（**RFC 1952**，`1996` 标准化）的无损封装格式，以 `1F 8B` 魔数头与 CRC-32 尾封装 **DEFLATE（RFC 1951）** 流。",
    "principle": "三层标准分工明确：**DEFLATE（RFC 1951）** 是底层 LZ77 + Huffman 压缩算法；**zlib（RFC 1950）** 以 2 字节头 + 4 字节 Adler-32 尾封装 DEFLATE；**gzip（RFC 1952）** 以 `10+` 字节头（魔数 `1F 8B`、压缩法 `08`、可选 `FNAME`/`FCOMMENT`/`FHCRC`）与 `8` 字节尾（`CRC-32` + 原始长度 $\\bmod 2^{32}$）封装 DEFLATE。",
    "usage": "参数：`inputEnc`（`auto`/`hex`/`base64`/`utf8`）、`toFile`（输出为二进制文件）、`compressionType`（`Dynamic Huffman Coding` / `Fixed Huffman Coding` / `None (Store)`），以及可选 gzip 头部字段 `gzipFilename`（FNAME）、`gzipComment`（FCOMMENT）与 `gzipChecksum`（FHCRC）。"
  },
  "hammingCode": {
    "what": "**海明码（Hamming Code）**：由贝尔实验室数学家 **Richard W. Hamming** 于 `1950` 年（*Bell System Technical Journal*）提出的单比特纠错线性分组码（SEC），在 2 的幂位置插入偶校验位实现单错定位与自动纠正。",
    "tips": [
      "经典 `(7,4)` 海明码每 4 位数据配 3 位校验，`(15,11)` 每 11 位配 4 位校验，均可自动定位并纠正块内 1 位错误。",
      "校验子（syndrome）为 `0` 表示无错；非 `0` 时其数值恰好等于出错位的 1 起位置编号。",
      "**范围边界**：本工具实现标准单错纠正（SEC）海明码（如 `(7,4)`、`(15,11)`），不含额外总偶校验位的扩展双检单纠（SECDED，如 `(8,4)`、`(16,11)`）；若单块内错 2 位，SEC 会误纠另一位。"
    ]
  },
  "hammingDistance": {
    "what": "**汉明距离（Hamming Distance）**：以 **Richard W. Hamming**（`1950`）命名的信息论差异度量；本工具比较两段文本 UTF-8 字节的逐**比特**差异数（不等长时附显式尾部每字节 `+8` 位惩罚，而非按字符位置计数）。"
  },
  "hashTypeIdentify": {
    "tips": [
      "32 位 hex 在 Windows 取证场景优先怀疑 NTLM（`MD4(UTF-16LE)`），Web 场景优先 MD5；64 位 hex 除 SHA-256 外还可能是 SHA3-256、BLAKE2s 或国密 SM3。",
      "**识别边界**：多种算法会输出相同长度的十六进制摘要，因此仅凭长度/字符集给出的只是概率候选而非唯一证明；密码学哈希严格单向不可数学「解密」，须靠字典/规则离线碰撞验证。",
      "`$2b$`（bcrypt）与 Argon2 属慢速口令哈希，不适合普通快速哈希字典直跑。"
    ]
  },
  "hexdump": {
    "what": "**Hexdump（十六进制转储）**：将字节流按行展开为「偏移: 十六进制 + ASCII」三栏的经典视图（`xxd` 与 `hexdump -C` 是逆向工程与取证标准格式）。本工具编码方向逐字节兼容 `xxd` 默认输出，解码方向兼容 `xxd`、`hexdump -C` 及常见工具生成的十六进制转储文本。"
  },
  "hill": {
    "usage": "参数：`key` 填字母或数字串（长度须为完全平方数 $\\ge 4$，如 `9` 字母对应 `3×3` 矩阵 `GYBNQKURP`）；`alphabet` 可自定义字母表（留空默认 26 大写字母）；`padding` 指定末块不足时的填充策略（`x` 补 X，默认；或 `repeat` 重复末字符）。"
  },
  "hmac": {
    "what": "**HMAC（基于哈希的消息认证码，RFC 2104 / FIPS 198-1）**：由 **Mihir Bellare**、**Ran Canetti** 与 **Hugo Krawczyk** 于 `1996` 年提出，将共享密钥与密码学哈希双层嵌套以同时验证消息完整性与来源真实性（广泛用于 JWT `HS256`、Webhook 与 API 签名）。",
    "principle": "将密钥 $K$ 规范化至底层哈希分组长度 $B$（超长则先哈希、不足则右侧补零得 $K'$），分别与固定内/外填充常量 `ipad = 0x36…`、`opad = 0x5c…` 异或后执行两层哈希：\n\n$$\\mathrm{HMAC}_H(K,m) = H\\bigl((K'\\oplus \\mathrm{opad})\\,\\|\\,H((K'\\oplus \\mathrm{ipad})\\,\\|\\,m)\\bigr)$$\n\n双层嵌套结构使 HMAC 即使基于 SHA-1 / SHA-256 也能免疫 Merkle–Damgård 长度扩展攻击；注意 HMAC 属对称认证，不提供公钥数字签名意义上的不可否认性。"
  },
  "homophonic": {
    "what": "**同音替换密码（Homophonic Substitution）**：最早可溯至 `1401` 年意大利曼图亚公爵通信（后衍生出路易十四 Rossignol 大密码与 `1969` 年 Zodiac Z408），为每个明文字母分配多个密文符号以抹平单字母频率峰值。",
    "tips": [
      "数字池模式下明文不可包含阿拉伯数字，否则与 `00`–`99` 密文符号冲突（工具会显式报错）。",
      "同音替换虽能摊平单字母频率，但仍可通过重复多字母模式与已知词/双字母统计攻破。",
      "按英文词频分配时高频字母 `E` 约分配 `12` 个同音符，而低频 `Z` 仅 `1` 个；表结构由 `key` 经 FNV-1a + mulberry32 确定性派生，双方共享同一组参数即可无损复原。"
    ]
  },
  "htmlCommentExtract": {
    "usage": "粘贴 HTML 源码，选择 `mode`（`standard` 严格遵循 WHATWG HTML Living Standard 13.2.4/13.2.5 分词语义，或 `nested` 嵌套容错档），可配 `minLen` 与 `showOffset`。\n\n**范围声明**：本工具专提取 HTML `<!-- ... -->` 注释，不提取独立 JavaScript（`//`、`/* */`）或 CSS（`/* */`）注释。"
  },
  "htmlEntity": {
    "what": "**HTML 实体编解码**：依据 **W3C / WHATWG HTML** 字符引用规范，在保留标记字符（`<`, `>`, `&`, 引号）与命名实体（`&lt;`）、十进制实体（`&#60;`）及十六进制实体（`&#x3C;`）之间双向转换。",
    "principle": "HTML 定义三类字符引用：命名实体（如 `&amp;`、`&lt;`、`&gt;`、`&quot;`）、十进制数字引用 `&#d;` 与十六进制数字引用 `&#xH;`（对应任意 Unicode 码点）。\n\n`encode` 仅转义 HTML 关键保留符号（不把普通 ASCII 字母全转成 `&#...;`）；`decode` 则统一还原命名、十进制与十六进制三类实体。"
  },
  "icAnalysis": {
    "what": "**重合指数分析（Index of Coincidence, IC）**：由美国密码学之父 **William F. Friedman** 于 `1922` 年在《*The Index of Coincidence and Its Applications in Cryptography*》中提出的统计量，同时计算整体 IC 与各候选周期分组平均 IC 以推断多表密码密钥长度。",
    "usage": "粘贴密文并设置最大探测周期 `maxKeyLen`（默认 `16`），输出整体 IC 与 $L = 1..\\text{maxKeyLen}$ 的分组平均 IC 排行；整体 IC 近 `0.0667` 偏单表/英文明文，近 `0.0385`（$1/26$）偏多表或均匀随机。"
  },
  "imageBasic": {
    "usage": "上传图像（`solid` 档可直接生成纯色图），选择 `op`（`invert` 反色、`flipH`/`flipV` 翻转、`channelR`/`channelG`/`channelB` 单通道分离、`bitplane` 位平面提取配合 `channel`/`bit`、`solid` 纯色图配合宽高与 RGB）。\n\n**通道范围声明**：通道分离覆盖加色模型 **RGB** 三通道及位平面，不含印刷减色 CMYK 或 HSL/HSV 通道拆解。"
  },
  "imageGray": {
    "usage": "拖入图片，选择 `mode`：`gray`（ITU-R BT.601 256 级灰度）、`binary`（配合 `threshold` `0`–`255` 二值化）或 `sepia`（复古褐色调）。注：灰度权重固定采用 **ITU-R BT.601**（$0.299R + 0.587G + 0.114B$），而非 HDTV 用的 **BT.709**（$0.2126R + 0.7152G + 0.0722B$）。"
  },
  "imageThumb": {
    "tips": [
      "认题：题面提示「缩略图」「thumbnail」「EXIF 里还有一张图」，或主图打码后预览图未同步更新时，优先运行本算子。",
      "EXIF 缩略图可能与主图内容截然不同（仅修改主图而未重建 IFD1），导出后请放大细看。",
      "JFIF APP0 缩略图为原始裸 RGB 像素，本工具自动重封为 PNG 方便直接查看。",
      "无内嵌缩略图的文件会显式提示「未发现」，绝不误把主图当缩略图返回；藏于文件尾部或自定义块的附加图片需用文件雕刻工具提取。"
    ]
  },
  "ipv4Int": {
    "what": "**IPv4 与 32 位整数互转**：依据 **RFC 791**（`1981`）IPv4 32 位地址规范，在点分十进制（如 `192.168.1.1`）与 32 位无符号整数（十/十六/八/二进制）之间离线互转（纯本地换算，不执行在线 DNS 或 GeoIP 查询）。",
    "usage": "输入点分 IPv4 转整数，或输入整数还原 IPv4；参数 `format` 可选 `dec`/`hex`/`oct`/`bin`，勾选 `compat` 可省略 `0x`/`0b`/前导 `0` 前缀。"
  },
  "ipv6Format": {
    "what": "**IPv6 地址规范格式化**：依据 **RFC 8200**（原 RFC 2460）128 位 IPv6 规范与 **RFC 5952**（`2010`）文本表示标准，在规范压缩与完整 8 组展开写法间离线互转，并支持过渡地址解析。",
    "usage": "`encode` 执行 RFC 5952 规范压缩，`decode` 展开为完整 8 组 32 位十六进制（支持末尾内嵌 IPv4 如 `::ffff:1.2.3.4`）。参数另支持 `report`（输出详细结构报告）、`transitionMode`（解析 6to4/Teredo/IPv4 映射等过渡地址，配 `ignoreRanges` 与 `removeHeaders`）。纯离线换算，不做联网 DNS/GeoIP 查询。"
  },
  "isbn": {
    "what": "**ISBN 国际标准书号校验**：依据 **ISO 2108** 规范（源于 `1966` 年 Gordon Foster 的 9 位 SBN，`1970` 年标准化为 ISBN-10，`2007` 年 1 月 1 日起全面升至 13 位 ISBN-13），按长度自动区分并执行校验位计算与合法性校验（离线校验，不联网查书目）。",
    "principle": "- **ISBN-10（模 11）**：前 9 位按权 $10, 9, \\dots, 2$ 加权求和，校验位 $d_{10}$ 满足\n\n$$\\sum_{i=1}^{9} (11 - i)\\,d_i + d_{10} \\equiv 0 \\pmod{11}$$\n\n若 $d_{10} = 10$ 则写作 `X`。\n- **ISBN-13（模 10，与 EAN-13 同构）**：前 12 位交替乘 `1` 与 `3`，校验位 $d_{13} = \\bigl(10 - (\\sum_{i=1}^{12} w_i d_i \\bmod 10)\\bigr) \\bmod 10$（前缀为 `978` 或 `979`）。"
  },
  "jefferson": {
    "what": "**杰斐逊轮盘（Jefferson Disk / Bazeries Cylinder）**：美国国父 **Thomas Jefferson** 约于 `1795` 年发明（后由法国密码学家 **Étienne Bazeries** 于 `1891` 年独立重新发明，美军据此制出 `1922`–`1942` 年服役的 25 盘 **M-94**），由一串同轴乱序字母圆盘组成多表密码。",
    "tips": [
      "识别：题面出现「圆盘 / 转轮 / cylinder / M-94」，或给出一组 26 字母乱序表配盘序密钥。",
      "`offset` 是关键参数：未知时可枚举 `1`–`25` 全部行偏移寻找通顺明文行。",
      "每个圆盘必须是 `A`–`Z` 完整无重复排列，长度不符或重复字母会显式报错。",
      "历史后继 **M-94**（美军 `1922`–`1942`）采用 25 枚铝盘，第 17 盘以 `ARMYOFTHEUS` 开头；本工具默认使用经典 10 盘教学例，也可替换为 25 盘配置。",
      "安全边界：古典机械密码在统一偏移与有限盘序下仅具历史与教学价值，不可用于真实保密。"
    ]
  },
  "jsfuck": {
    "what": "**JSFuck**：由德国开发者 **Martin Kleppe（`@aemkei`）** 于 `2012` 年系统化发布（承接 Yosuke Hasegawa `2009`–`2010` 年无字母 JS 研究）的极简 JavaScript 编码，仅用 `[ ] ( ) ! +` 六个字符即可表达任意字符串与可执行代码。"
  },
  "kasiskiTest": {
    "what": "**Kasiski 检验**：普鲁士军官 **Friedrich Wilhelm Kasiski** 于 `1863` 年公开发表（英国数学家 **Charles Babbage** 早在 `1840`–`1850` 年代已独立发现但未刊布）的古典破译法，通过分析密文重复子串的间距公因子推断多表密码密钥长度。"
  },
  "kenny": {
    "what": "**Kenny 语（Kenny Speak）**：源自 `1997` 年动画《南方公园》（*South Park*，Trey Parker & Matt Stone）角色 Kenny McCormick 的含糊台词，用 `m`/`p`/`f` 三个字母的三元组编码 `A`–`Z`（$3^3 = 27$ 种组合）。",
    "principle": "本质上是三进制编码：`M=0`、`P=1`、`F=2`，字母 `A`–`Z` 按 0–25 写成 3 位三进制：\n\n$$v = 9 d_1 + 3 d_2 + d_3, \\quad A{=}000(\\texttt{MMM}),\\ B{=}001(\\texttt{MMP}),\\ \\ldots,\\ Z{=}221(\\texttt{FFP})$$\n\n第 27 个组合 `222`（`FFF`）在原始 26 字母表中未分配——本工具默认（`spaceMode=fff`）将其扩展为空格，切换 `spaceMode=strict` 则严格维持 26 字母表（遇 `FFF` 报错）。",
    "tips": [
      "看到仅由 `m`/`p`/`f` 组成且总长为 3 的倍数的文本，基本就是 Kenny 语。",
      "与培根密码（5 位二进制）数学同构，只是基数换为 3 位三进制。",
      "`spaceMode=fff` 默认把 `FFF` 当空格；若外部题面严格限定 26 字母无 `FFF`，切换 `spaceMode=strict` 即可对齐。"
    ]
  },
  "keyboardShift": {
    "what": "**键盘同行位移密码（Keyboard Shift）**：基于标准美式 **QWERTY** 键盘物理排布（源自 **Christopher Latham Sholes** `1873` 年打字机布局），将每个按键沿所在横行向左或向右循环平移固定键数。",
    "principle": "将 QWERTY 各物理按键行视为循环序列，按 `direction`（`right`/`left`）与步长 `shift` 替换同行相邻键（例如右移 `1` 位：`h -> j`, `e -> r`, `o -> p`）。\n\n**范围声明**：本算子固定使用美式 **QWERTY** 布局且仅做同行水平左/右循环平移；不含 AZERTY/QWERTZ/Dvorak 布局切换或垂直/斜向移位。"
  },
  "keyboardSurround": {
    "what": "**键盘包围键 / 键盘坐标编码（Keyboard Surround & Coordinates）**：基于美式 QWERTY 键盘物理几何位置的双向趣味编码，支持**包围键模式**（`surround`：用按键周围邻居键群表示该键）与**坐标模式**（`coord`：用 3 字母行 1 起行列坐标表示）。",
    "principle": "提供两种双向编解码模式：\n\n1. **`surround`（包围键）**：编码将每个目标字母替换为其在 QWERTY 键盘上相邻的包围键串（如 `H -> TNBYGJU`、`E -> W4DR3S`），解码由给定邻居键集反推被包围的中心键。\n2. **`coord`（键盘坐标）**：按 3 行标准字母区（第 1 行 `QWERTYUIOP`，第 2 行 `ASDFGHJKL`，第 3 行 `ZXCVBNM`）输出 1 起 `行+列` 两位数字（如 `E=13`、`H=26`、`L=28`、`O=19`）。\n\n**坐标基差异声明**：部分在线键盘坐标工具包含功能键行与数字行（6 行全键盘，如 `A=32`）；本工具 `coord` 档仅计 3 行字母区（`A=21`），跨工具对拍时注意行号差 `1`–`2`。",
    "usage": "参数 `mode` 选择 `surround`（默认，包围键群）或 `coord`（3 行 QWERTY 行列坐标），支持双向 `encode`/`decode`。",
    "tips": [
      "CTF 常见「键盘画圈/包围键」题：给出一组像 `W4DR3S`、`TNBYGJU` 的按键串，在 QWERTY 键盘上围住的中心键即原文（`E`、`H`）。",
      "`coord` 档仅按 3 行字母区编号（`Q=11`, `A=21`, `Z=31`）；若外部题目出现 `32=A` 等 6 行全键盘坐标，需将行号减 1 或 2 换算。"
    ]
  },
  "keyCode": {
    "what": "**JavaScript 键盘键码识别（`KeyboardEvent.keyCode`）**：依据早期浏览器 DOM `KeyboardEvent.keyCode` 与 Windows 虚拟键码（`VK_*`）规范（现代 Web 已弃用并由 `key`/`code` 替代），将十进制键码序列解析为对应按键或字符。",
    "principle": "在传统 JavaScript `keydown`/`keyup` 事件中，大写字母 `A`–`Z`（`65`–`90`）与数字 `0`–`9`（`48`–`57`）的 `keyCode` 与 ASCII 码一致，控制与功能键则沿用 Windows 虚拟键码（如 `8=Backspace`、`9=Tab`、`13=Enter`、`27=Escape`、`32=Space`、`112`–`123=F1`–`F12`）。\n\n**范围声明**：本算子为单向 `run` 解析器（键码数字序列 → 按键/字符列表），不提供字符→键码的反向编码。"
  },
  "layoutMap": {
    "what": "**键盘布局映射（Keyboard Layout Map）**：模拟在相同物理键位上切换键盘布局产生的字符替换，内置 **Dvorak**（August Dvorak & William Dealey，`1936`）与 **Colemak**（Shai Coleman，`2006`）两种经典人体工学布局与美式 QWERTY 双向互转。",
    "principle": "当用户按美式 QWERTY 肌肉记忆键入而系统激活了另一种布局时，每个物理键会输出目标布局同位置的字符（例如 QWERTY 的 `hello` 在 Dvorak 下输出 `d.nnr`），本质是固定单表字符置换。\n\n**布局范围声明**：本算子支持 `QWERTY ↔ Dvorak` 与 `QWERTY ↔ Colemak` 双向映射，不含法语 AZERTY、德语 QWERTZ 或 BÉPO 布局。"
  },
  "leetSpeak": {
    "what": "**Leet Speak（1337 黑客语）**：源自 `1980` 年代电子布告栏（BBS）与黑客文化的象形替换写法（`elite` → `leet` → `1337`），采用基础单字符数字/符号表进行字母与 `1337` 写法互转。",
    "principle": "使用确定性单字符象形映射表（如 `A->4`、`E->3`、`I/L->1`、`O->0`、`S->5`、`T->7`）实现快速编解码。\n\n**变体边界声明**：网络 Leet 语并无唯一规范，高阶写法常用多字符 ASCII 组合（如 `|\\/|` 代 `M`、`|)` 代 `D`、`\\/` 代 `V`）；本算子仅覆盖单字符基础表，遇多字符拼字需人工识别。"
  },
  "levenshtein": {
    "what": "**Levenshtein 编辑距离**：由苏联数学家 **Vladimir I. Levenshtein** 于 `1965` 年提出的串相似度度量，计算把字符串 A 变为 B 所需的最小插入、删除与替换代价（不含 Damerau–Levenshtein 的单步相邻换位操作）。"
  },
  "lolcode": {
    "what": "**LOLCODE 分段字符移位（CTF 编码）**：一种借用 `2007` 年 **Adam Lindsay** 所创恶搞编程语言 **LOLCODE** 名号的 CTF 分段 ASCII 移位替换（**重要声明**：本算子**不是** `HAI ... VISIBLE ... KTHXBYE` 语法的 LOLCODE 解释器）。",
    "principle": "解码规则对每字符计算 `num = ord(c) - 3`，若 `num > 69` 则 `+5`，否则 `+2`，再取 `chr(num)`；加密为其逆运算。因映射非双射，明文 `H`/`I`/`J` 无合法密文字符，编码遇到将显式报错。\n\n**范围差异声明**：真正的 **LOLCODE**（Adam Lindsay，`2007`）是一门以 `HAI` 开头、`VISIBLE` 输出、`KTHXBYE` 结尾的图灵完备奇异编程语言；本算子仅实现国内 CTF 题库中同名的分段 ASCII 移位编码，不解释执行 LOLCODE 源码。"
  },
  "luhn": {
    "what": "**Luhn 校验算法（Mod-10 / Luhn mod N）**：由 IBM 工程师 **Hans Peter Luhn** 于 `1954` 年发明（`1960` 年获专利 **US2950048A**，纳入 ISO/IEC 7812 银行卡与 IMEI 校验），用于检错而非保密或身份认证。"
  },
  "lzw": {
    "what": "**LZW 字典压缩（Lempel–Ziv–Welch）**：由 **Terry A. Welch** 于 `1984` 年（*IEEE Computer*）在 **Abraham Lempel** 与 **Jacob Ziv** `1978` 年 LZ78 基础上改良而成的无损字典压缩，广泛用于 GIF、TIFF 6.0、UNIX `compress` 与 PDF `LZWDecode` 流（TIFF 采用 MSB-first 与提前 1 码升宽）。"
  },
  "malbolge": {
    "what": "**Malbolge 装载形式校验**：以但丁《神曲》第八层地狱命名的极端难解奇异语言（**Ben Olmstead**，`1998`，基于 $3^{10}=59049$ 单元三进制自修改虚拟机；首个 `Hello, World!` 直至 `2000` 年才由 Andrew Cooke 用 Lisp 搜索生成）；本算子执行严格装载字符规则校验，**不执行**程序。"
  },
  "md4": {
    "what": "**MD4 消息摘要算法（RFC 1320）**：由 **Ronald L. Rivest** 于 `1990` 年设计（RFC 1186、`1992` 年 **RFC 1320**）的 `128` 位（`32` 十六进制字符）单向哈希；抗碰撞性已被彻底攻破（如 `2004` 年王小云团队手算级碰撞），但仍作为 Windows `NTLM` 口令哈希的底层算法广泛遗存。"
  },
  "md5": {
    "what": "**MD5 消息摘要算法（RFC 1321）**：由 **Ronald L. Rivest** 于 `1992` 年发布（**RFC 1321**）的经典 `128` 位（`32` 十六进制字符）单向哈希函数；自 `2004` 年王小云团队给出实用碰撞攻击后已不具备抗碰撞安全性。",
    "principle": "采用 Merkle–Damgård 迭代结构：消息末尾填充 `0x80`、若干零字节与 64 位小端原始比特长度，按 `512` 位（64 字节）分块；每块经 4 轮共 `64` 步非线性位函数 $F, G, H, I$、正弦派生常量与模 $2^{32}$ 旋转累加更新 4 个 32 位寄存器 $(A, B, C, D)$。\n\n哈希严格单向不可逆：所谓「解密 MD5」实质是通过字典或彩虹表正向计算比对弱口令，而非数学逆运算。"
  },
  "monomeBinome": {
    "principle": "默认 `3×10` 网格（行键 `3`、`7`）：\n\n```text\n列:  0 1 2 3 4 5 6 7 8 9\n行1: A B C   D E F   G H  （3、7 两列留空作行键）\n行3: I J K L M N O P Q R\n行7: S T U V W X Y Z ␣ *\n```\n\n首行字母仅输出 1 位列号（如 `E→5`）；第 2、3 行输出「行键+列号」2 位数（如 `M→34`、`S→70`），共覆盖 `28` 字符（`A`–`Z`、空格与 `*`）。因行键数字（`3`/`7`）绝不单独出现在首行，数字流从左到右可唯一无歧义切分（前缀码性质）。\n\n`3×8` 档为 24 字母紧凑版（`J→I`、`U→V` 合并）；填入 `keyword` 时按去重打头重排网格字母。例：`MONOME` → `34363536345`，`4303536345` → `DINOME`。",
    "tips": [
      "识别：密文全为数字、长度非简单偶数倍，且有两个特定数字频率明显偏高（即作为所有 2 位数前缀的两个行键数字）。",
      "更换行键或填入关键词即改变整张坐标表；`3×10` 档把空格与 `*` 也纳入码位，`3×8` 档不含此二符。",
      "与固定 2 位的 Polybius/ADFGVX 不同，Monome-Binome 混用 1 位与 2 位编码（即简化版跨步棋盘原理），史载曾在 `1936` 年西班牙内战中使用。",
      "安全边界：古典替换密码，仅适用于密码史教学与 CTF。"
    ]
  },
  "morbit": {
    "what": "**Morbit 密码**：20 世纪古典分数化摩斯密码（收录于美国密码协会 ACA《*The Cryptogram*》体系），将含分隔符的摩斯电码流按每 **2 个符号**分组（共 $3^2 = 9$ 种组合），用 9 字符密钥秩排列映射为数字 `1`–`9`。",
    "principle": "9 种二符号组合的标准顺序（`.` 点、`-` 划、`/` 分隔）：\n\n`..`(1)　`.-`(2)　`./`(3)　`-.`(4)　`--`(5)　`-/`(6)　`/.`(7)　`/-`(8)　`//`(9)\n\n对 9 字符密钥按字母表升序稳定编号得 `1`–`9` 排列（如 `MORSECODE` → `568931724`），第 $i$ 组符号映射为密钥第 $i$ 位的秩。加密先将明文转摩斯流（字间 `/`、词间 `//`），若流长为奇数则在末尾补一个 `/`，每两位查表输出数字；解密全程反演并丢弃尾部补位 `/`。",
    "usage": "参数 `key` 须恰好为 `9` 个字符（默认 `MORSECODE`；重复字母按从左到右先后定秩，绝不冲突）。双向 `encode`/`decode`。",
    "tips": [
      "密文仅含数字 `1`–`9` 而绝不含 `0`——这是与 Pollux（含 `0`）最快的区分特征。",
      "无密钥穷举空间仅 $9! = 362880$，结合摩斯语法（如不可能出现连续三个 `/`）可极快剪枝。",
      "密钥长度非 9 或输入含非标准摩斯字符时会显式报错。"
    ]
  },
  "musicNotation": {
    "what": "**乐谱音高记法转换**：在英美科学音高记法（`C4`/`D#4`）、**MIDI 1.0** 编号（`1983` MMA 规范，中央 `C4 = 60`）、数字**简谱**（19 世纪 Galin–Paris–Chevé 体系）与拉丁**唱名**（11 世纪 Guido of Arezzo `Do-Re-Mi-Fa-Sol-La-Si/Ti`）间双向换算。",
    "usage": "参数：`from`（`auto`/`noteName`/`midi`/`jianpu`/`solfeggio`，默认 `auto`）、`to`（目标格式，默认 `midi`）、`key`（调号，默认 `C`）、`preferFlat`（偏好降号记谱，默认 `false`）。\n\n**范围边界声明**：每次输入**单个音符**（如 `C4`、`60`），不支持空格连输多音符整段转换；支持英美音名/MIDI/简谱/唱名 4 种体系，不含德语 `H` 记法、印度 Svara、日本伊吕波或传统工尺谱。"
  },
  "natoAlphabet": {
    "what": "**NATO / ICAO 北约音标字母**：国际民航组织（**ICAO**）于 `1956` 年定型、北约（**NATO**）与国际电信联盟通用的无线电语音拼写表，用 `Alpha`–`Zulu` 等无歧义单词替代英文字母 `A`–`Z` 与数字。",
    "tips": [
      "见到一串 `Alpha`/`Bravo`/`Charlie`/`Delta`/`Zulu` 等无线电单词时，取各词对应字母即为原文。",
      "**拼写差异提示**：ICAO 国际官方规范为便于非英语母语者发音将 `A`/`J` 写作 `Alfa`/`Juliett`、`9` 写作 `Nine`（读作 `Niner`）；本工具编码输出通行英语拼法 `Alpha`/`Juliet`/`Niner`，解码兼容常见拼写。"
    ]
  },
  "nihilistCipher": {
    "principle": "1. 用方阵关键词 `keyword` 去重填入 `5×5` Polybius 方阵（固定合并 `I`/`J`），剩余字母按序补全，行列编号 `1`–`5`。\n2. 将明文字母与加密密钥 `key` 各自按「行号×10 + 列号」转为两位数序列 $P_i$ 与 $K_j$（如 `11`–`55`）。\n3. 逐位执行无模整数相加（不进位）：\n\n$$C_i = P_i + K_{i \\bmod L}$$\n\n因此密文数值介于 `22`–`110`（可能出现三位数如 `55 + 51 = 106`）；解密只需 $P_i = C_i - K_{i \\bmod L}$ 后反查方阵。\n\n**口径声明**：本算子固定采用 `I/J` 合并与「行-列」坐标序（不含去 `V`/`W` 或「列-行」变体）。"
  },
  "manchester": {
    "what": "**曼彻斯特编码（Manchester Encoding）**：由 **G. E. Thomas** 于 `1949` 年在曼彻斯特大学提出、后被 **IEEE 802.3（10BASE-T 以太网）** 等标准广泛采用的自同步双相线路编码，每位周期中点必发生一次电平跳变。",
    "principle": "每个原始比特占用两个半位时隙并在中点强制跳变以携带时钟信息（等价于数据位流与方波时钟做异或 $\\oplus$，因此编码后位串长度翻倍）：\n\n- **IEEE 规约（`ieee`，IEEE 802.3 / 802.4，默认）**：`0` 编码为高→低（`10`），`1` 编码为低→高（`01`）；\n- **G. E. Thomas 原版规约（`thomas`，1949）**：极性相反，`0` 编码为低→高（`01`），`1` 编码为高→低（`10`）。"
  },
  "ntlm": {
    "what": "**NTLM（NT Hash）**：**Microsoft** 自 `1993` 年 **Windows NT 3.1** 起取代旧式 DES 基 LM 哈希所采用的口令摘要格式，定义为 UTF-16LE 口令字节的 **MD4**（Ronald Rivest，`1990` / RFC 1320）单向哈希，常见于 SAM/NTDS.dit 取证与 Pass-the-Hash 场景。",
    "usage": "输入明文口令（无参数，单向 `run`），输出 `32` 位大写十六进制 NT 哈希。本算子仅做正向计算，不含离线字典反查（爆破请使用 `hashDictCrack`），也不处理抓包中的 Net-NTLMv1/v2 挑战响应帧。"
  },
  "ook": {
    "what": "**Ook! 深奥编程语言**：由 **David Morgan-Mar** 于 `2001` 年设计（灵感取自 Terry Pratchett《碟形世界》中的猩猩图书管理员），是将 Urban Müller 的 **Brainfuck**（`1993`）全部 8 条指令一一重写为 `Ook.`、`Ook?`、`Ook!` 成对组合的图灵完备语言。",
    "principle": "每两条 `Ook.`/`Ook?`/`Ook!` 词元构成一条 Brainfuck 指令（总词元数必为偶数）：\n\n```text\nOok. Ook. -> +   Ook! Ook! -> -\nOok. Ook? -> >   Ook? Ook. -> <\nOok! Ook? -> [   Ook? Ook! -> ]\nOok! Ook. -> .   Ook. Ook! -> ,\n```\n\n语义、磁带内存与循环语义与 Brainfuck 完全同构。",
    "usage": "无参数，双向 `encode`/`decode`：`encode` 生成打印输入文本的 Ook! 程序；`decode` 执行标准 `Ook.`/`Ook?`/`Ook!` 源码并输出控制台文本（词元数为奇数会报错）。**格式边界**：仅接受完整 `Ook.`/`Ook?`/`Ook!` 记号，不解析省略 `Ook` 前缀的纯 `.`/`?`/`!` 三元简写。"
  },
  "pbkdf2": {
    "what": "**PBKDF2（Password-Based Key Derivation Function 2）**：由 **RSA Laboratories**（Burt Kaliski）于 `1999` 年在 **PKCS #5 v2.0** 提出并经 **IETF RFC 2898**（`2000`）与 **RFC 8018**（`2017`）标准化的口令密钥派生函数，通过高迭代次数伪随机函数（HMAC-SHA）将口令与盐值拉伸为任意长度密钥。",
    "usage": "输入口令（UTF-8），配置 `salt`、`saltFormat`（`utf8`/`hex`/`base64`）、`iterations`（默认 `1000`）、`keyLen`（输出字节数，默认 `32`）与 `hash`（`SHA-1`/`SHA-256`/`SHA-384`/`SHA-512`），单向 `run` 输出原始十六进制派生密钥。不生成或解析 `$pbkdf2-...$` / `pbkdf2_sha256$...` 存储格式串，亦不做逆向破解。"
  },
  "phillips": {
    "what": "**Phillips 密码**：20 世纪初由 **Alexander R. Phillips** 构想并经美国密码协会（ACA）《*The Cryptogram*》普及的周期多表代换密码——由一个 `5×5` 字母方阵按固定行移规则演化出 8 张方阵，明文每 `period`（经典为 5）个字母切换一张方阵并向右下方移格代换。",
    "tips": [
      "识别：重合指数低（0.04–0.05）但字母集至多 25 种，且每隔 5 个字母替换表切换——周期攻击优先按 40 字母测试。",
      "本工具严格以美国密码协会（ACA）自洽算例为口径（关键词模式去重并按序补全 A–Z 去 J；自定义 25 字母网格可直接贴入）。",
      "另有行、列同时逐块移位的 Phillips-RC 变体，本工具仅实现标准行移 Phillips，遇到 RC 密文需另行处理。",
      "网格默认值 `DIAGOCBSLNEFHKMUTRQPVWXYZ` 是 ACA 经典专用排布，而非关键词 `DIAGONALS` 的普通去重填充。",
      "安全边界：8 张方阵整体周期仅 40（且方阵 1 与 5、2 与 8 行排布高度相关），仅用于 CTF 与古典密码教学。"
    ]
  },
  "pngChunkList": {
    "what": "**PNG 全块解析**：依据 **PNG** 标准（Thomas Boutell 等人于 `1995`–`1996` 年制定，W3C 1996 / RFC 2083 / ISO/IEC 15948:2004）枚举 PNG 中所有数据块（`IHDR`、`PLTE`、`tEXt`、`zTXt`、`iTXt`、`IDAT`、`IEND` 及私有块），输出偏移、长度、类型、CRC 校验与解码文本内容。"
  },
  "pollux": {
    "what": "**Pollux 密码**：美国密码协会（ACA）《*The Cryptogram*》体系中的摩斯同音分馏密码（以双子座 $\\beta$ 星 Pollux 命名）——先将明文转为摩斯电码，再把点、划、分隔符分别随机或轮转映射到三组互斥字符池中，隐去肉眼可见的摩斯结构。",
    "principle": "先约定三组互不重叠的符号集（经典 10 数字默认分区）：\n\n- 点 `.` → `0,4,7`\n- 划 `-` → `1,5,8`\n- 分隔 → `2,3,6,9`\n\n10 个数字恰好各归一类。加密：明文先转摩斯（字母间单分隔；词间默认采用双分隔 `sepPolicy=double` 以保证往返无损，也提供 `single` 单分隔兼容档），随后将每个点/划/分隔符替换为对应集合中的符号（支持 `roundrobin` 轮转或按 `seed` 伪随机选取）。\n\n解密只需判断符号归属哪一组即可还原摩斯与文本，无需知晓具体抽取序号。",
    "usage": "参数：`mapSpec`（三组逗号分隔的互斥符号池，默认 `047,158,2369`，亦支持字母数字扩展表如 `0378AEFMOPQXYZ,145BCGJNRTW,269DHIKLSUV`）、`sepPolicy`（`double`/`single`）、`selection`（`roundrobin`/`random`）与 `seed`。双向 `encode`/`decode`；本算子要求已知三组映射表，不内置无密钥 MCMC 统计破译。",
    "tips": [
      "密文为纯数字且 0–9 分布较均匀、无明显进制或校验特征时，优先怀疑 Pollux。",
      "三组符号池必须严格互斥，否则解密产生歧义——工具会直接拒绝并报告冲突符号。",
      "选择 `single` 单分隔档会丢弃词间空格信息，但字母序列仍可完整还原。"
    ]
  },
  "polybius": {
    "usage": "参数：`table` 填入自定义 25 字母方阵（默认标准去 J 表 `ABCDEFGHIKLMNOPQRSTUVWXYZ`），双向 `encode`/`decode`；输入中的 `J` 自动归一为 `I`，非字母原样透传。坐标固定采用数字 `1`–`5`（不支持自定义坐标字符；如需 `ADFGX` 字母坐标请见 `adfgx`）。"
  },
  "porta": {
    "what": "**Porta 密码**：由意大利博学者 **Giambattista della Porta** 于 `1563` 年在《*De Furtivis Literarum Notis*》发表的严格自反多表替换密码——原著面向 22 字母意大利语（不含 `J/K/U/W`）设 `11` 张互逆表，现代 26 字母拉丁化版本扩展为 `13` 张表，同一密钥再执行一次即还原明文。",
    "principle": "将 `26` 个英文字母划分为前后两半（$A\\text{--}M$ 与 $N\\text{--}Z$），密钥字母两两共享一张表（`A`/`B` 共表 `0`、`C`/`D` 共表 `1`……共 13 张表，$k = \\lfloor (\\mathrm{ord}(\\text{key}_i) - 65) / 2 \\rfloor \\in \\{0,\\dots,12\\}$）。本实现第 $k$ 张表将前半段 $x \\in [0, 12]$ 与后半段按**左旋**对换：\n\n$$E_k(x) = \\begin{cases} 13 + (x + k) \\bmod 13, & 0 \\le x < 13 \\\\ (x - 13 - k + 13) \\bmod 13, & 13 \\le x < 26 \\end{cases}$$\n\n因 $E_k(E_k(x)) = x$，加解密完全等价且任一字母永不映射到自身。**口径差异提示**：ACA 及部分现代参考采用**右旋**表（$13 + (x - k) \\bmod 13$，如 `C/D` 表 `A↔Z`），而本工具为左旋表（`C/D` 表 `A↔O`）；两者同属严格自反 13 表 Porta，但密钥表号 $k$ 与 $(13-k) \\bmod 13$ 互为镜像。",
    "usage": "参数 `key` 填入英文字母密钥（默认 `FORTIFICATION`），非字母字符原样保留；由于严格自反，`encode` 与 `decode` 完全等价。若需核对右旋 ACA 口径的外部密文，只需将密钥每个字母表号 $k$ 替换为 $(13 - k) \\bmod 13$ 对应的字母即可互通。"
  },
  "primeFactor": {
    "what": "**质因数分解（Prime Factorization）**：依据算术基本定理（**欧几里得**《几何原本》约公元前 300 年、**高斯**《算术研究》`1801` 年严格证明），任何大于 1 的整数均可唯一分解为素数幂乘积，例如 $360 = 2^{3} \\times 3^{2} \\times 5$。",
    "usage": "无参数，输入非负整数直接 `run` 输出标准素数幂连乘式（内部采用 `BigInt`）。**算法边界**：本算子采用试除法，适合中小整数或含小因子的合数；面对百位级 RSA 大半素数请改用 `rsaPollard` / `rsaFermat` 等专项分解工具。"
  },
  "punycode": {
    "what": "**Punycode（RFC 3492）**：由 **Adam M. Costello** 于 `2003` 年 3 月在 **IETF RFC 3492** 标准化（配合 IDNA2003 / IDNA2008 RFC 5890–5894），利用 Bootstring 算法将含中文、重音或 emoji 的国际化域名（IDN）无损转换为纯 ASCII `xn--` 标签。",
    "usage": "无参数，双向 `encode`/`decode`：按 `.` 切分每个域名标签独立处理，纯 ASCII 标签保持原样，含非 ASCII 码点的标签自动增删 `xn--` 前缀。纯本地离线编解码，不联网查询 DNS。"
  },
  "qrGen": {
    "what": "**QR 码生成（Quick Response Code）**：由日本 **Denso Wave** 工程师 **原昌宏（Masahiro Hara）** 团队于 `1994` 年发明、经 **ISO/IEC 18004** 标准化的矩阵二维码；本算子纯 JS 实现编码并输出 `0`/`1` 矩阵 JSON（`1` 黑模块、`0` 白模块）及预览数据，便于结构研究与 `qrDecode` 联动。"
  },
  "ragbaby": {
    "what": "**Ragbaby 密码**：由美国密码协会（ACA）成员 **SHERLAC** 于 `1955` 年 7–8 月在《*The Cryptogram*》首次发表的递进位移多表代换密码——位移量由「全文第几个词」与「词内第几个字母」共同决定，词首递增、词内逐位递增，从而抹平常规单表频率特征。",
    "usage": "参数：`keyword` 构造去重关键词字母表（留空用标准序）；`alphabet` 选 `24`（传统去 J/X，J→I、X→W）或 `26`（无损往返）；`startShift` 设首词首位初始位移（默认 `1`）；`letterStep` 设词内逐字母增量（默认 `1`）。双向 `encode`/`decode`，保留空格作为换词界标，词内标点不重置计数。",
    "tips": [
      "识别：密文保留原词长与空格位置，但同一明文字母在词内不同位置映射到不同密文字母，经典频率分析失效。",
      "每个词首字母的位移仅取决于词序号，短词（如 1–2 字母词 A / OF / TO）配合递进位移关系是经典破译突破口。",
      "24 字母档将 J→I、X→W 归一化；若需无损往返请切换 `alphabet=26`。",
      "口诀（ACA 口径）：当 `startShift=1, letterStep=1` 时，$\\text{shift}(w, p) = w + p - 1$。",
      "安全边界：位移规律完全由词结构决定、无独立密钥流，仅适用于 CTF 与古典密码教学。"
    ]
  },
  "rc4": {
    "what": "**RC4（Rivest Cipher 4 / ARCFOUR）**：由 **Ronald L. Rivest** 于 `1987` 年在 RSA Data Security 设计的字节流密码（原为商业机密，`1994` 年匿名泄露至密码朋克邮件列表），曾广泛用于 WEP 与早期 TLS（已于 `2015` 年经 **RFC 7465** 正式禁止）；加解密同为异或自反操作。"
  },
  "redefence": {
    "what": "**Redefence（重栅栏密码）**：由美国密码协会（ACA）成员 **RED E. RASER** 于 `1952` 年在《*The Cryptogram*》提出（`1965` 年正式定名 Redefence）的键控栅栏换位密码——明文仍沿 W 型锯齿写入 $N$ 行，但按指定行序或关键词排序后的行序读出；行序取自然序时退化为标准栅栏密码。",
    "tips": [
      "先判断是否为栅栏族：纯换位不改字符频次与重合指数，仅重排字符位置。",
      "两步爆破：先枚举行数 $N$，再枚举行读出排列（$N \\le 5$ 时至多 120 种，人工或脚本皆可快速检验）。",
      "自检技巧：将 `order` 与 `key` 同时留空即退化为标准 W 型栅栏密码。",
      "关键词含重复字母时，本工具按稳定升序编号（同字母靠前者先读）。",
      "注意区分 `Redefence`（改变读行顺序）与标准栅栏 `offset`（改变起始写入相位）。",
      "安全边界：仍为纯换位密码，仅用于 CTF 与古典密码教学。"
    ]
  },
  "regexTool": {
    "what": "**正则表达式提取 / 替换**：正则语言由数学家 **Stephen Cole Kleene** 于 `1951`–`1956` 年形式化并由 **Ken Thompson** 于 `1968` 年引入 Unix 工具链（`qed`/`grep`）。本算子基于原生 JS `RegExp` 提供可链式调用的 `extract`（按整段/指定捕获组/全组提取，含内置提取预设）与 `replace`（支持 `$1`–`$9`、`$&`、`$$` 替换），并在编译前通过结构白名单阻断灾难性回溯（ReDoS）。",
    "usage": "**extract 模式**（默认）：可选内置 `preset`（`emails`/`urls`/`domains`/`ipv4`/`ipv6`/`mac`/`dates`/`filepath`/`hashes`/`flag`/`keyValue`）或设为 `custom` 填写 `pattern` 与 `flags`；`group` 选 `0`（整段）、`1..n`（第 n 组）或 `all`（制表符拼接全组）；支持 `dedupe`、`firstOnly` 与 `sep`（支持 `\\n`/`\\t` 转义）。\n\n**replace 模式**：通过 `findMode`（`regex`/`extended`/`simple`）与 `replaceMode`（`literal`/`extended`）控制查找与替换转义；正则替换串支持 `$1..$9`、`$&`（整段匹配）与 `$$`（字面量 `$`），越界组号或未支持的 `$0`、<code class=\"edu-code\">$&#96;</code>、末尾孤立 `$` 均**原样保留**。\n\n**边界**：`pattern` 最长 256 字符、输入最长 100000 字符、最多 5000 条命中；零匹配一律显式报错以避免链式配方静默透传。",
    "tips": [
      "抽 flag 用 `flag\\{[^}]+\\}` 比 `flag\\{.*\\}` 稳：`.*` 在缺少 `s` 标志时不跨行。",
      "只要第一条命中请启用显式参数 `firstOnly`，避免依赖去掉 `g` 后的 `lastIndex` 状态。",
      "看到「不支持嵌套量词」时：内层 `*`/`+` 属真实 ReDoS 风险，可改分步提取；内层定长如 `{2}` 允许放行；若 `(abc|abd)+` 遭保守误拒，可改写展开。",
      "零匹配显式报错是有意设计，便于在多步配方中立刻定位失配环节。",
      "替换串字面量 `$` 请写 `$$`；`$0`、<code class=\"edu-code\">$&#96;</code>、`$&#39;` 本算子不支持（原样保留），不触发 JS `String.replace` 的前后文扩展。",
      "所有匹配完全在本地执行，不上传数据，无 `eval` 或动态代码。"
    ]
  },
  "rle": {
    "what": "**RLE 行程编码（Run-Length Encoding）**：自 1960 年代起广泛应用于通信与图像压缩（**ITU-T T.4/T.6** 传真 `1980`、Apple **PackBits** `1984`、**PCX** `1985`、Windows **BMP** 及 **bzip2** 前置层）的无损压缩思想——将连续重复符号替换为「计数 + 符号」，重复率高时大幅缩减体积，无重复时反而膨胀。",
    "principle": "支持三种常见口径：\n\n- 计前式（`countFirst`，默认）：`4A3B` 表示 `AAAABBB`。\n- 计后式（`charFirst`）：`A4B3` 表示 `AAAABBB`（解码时省略的计数 1 亦可兼容）。\n- 打包式（`packed`）：每组 `(count, value)` 两字节十六进制对，如 `02410342` 表示 `AABBB`（单段计数 `1`–`255`）。\n\n文本两式支持变长计数（`var`，如 `12W`）与定长 $N$ 位计数（`fixed`，如 `04A`）。变长模式下若原文自身含数字则会产生歧义（如 `121` 无法区分 12 个 `1` 与 1 个 `21`），纯数字载荷需切换定长或打包式。压缩率定义为 $\\frac{L_{\\text{原}} - L_{\\text{编}}}{L_{\\text{原}}}$，无重复时为负值。",
    "usage": "参数：`fmt`（`countFirst`/`charFirst`/`packed`）、`countMode`（`var`/`fixed`，文本两式生效）、`fixedDigits`（定长位数 `1`–`4`，默认 `2`，超长行程自动分段如 `99A`）与 `inputEnc`（打包式解码输入 `auto`/`hex`/`base64`）。**范围声明**：不实现无字符的纯二进制游程计数列表（如 `000111 -> 3,3`），也不内置自动口径爆破。",
    "tips": [
      "密文呈现「数字与字母交替且计数多为 1–2 位」时优先排查 RLE；若载荷本身为纯数字，需改用定长或打包口径。",
      "打包式（`packed`）采用类似 PCX/BMP 的 `(count, value)` 字节对并以十六进制呈现，适合二进制载荷。",
      "RLE 仅压缩长度、不改变字符集合；文本口径可一眼看出原文字符种类。"
    ]
  },
  "roman": {
    "what": "**罗马数字（Roman Numerals）**：源自古代伊特鲁里亚计数符号、通行于古罗马并在中世纪定型减法记法的非位置进制数制，使用 `I`、`V`、`X`、`L`、`C`、`D`、`M` 七个字母表示 `1`–`3999` 范围内的正整数。",
    "usage": "无参数，双向 `encode`/`decode`：`encode` 将 `1`–`3999` 阿拉伯整数转为标准罗马数字；`decode` 将罗马数字还原为十进制整数。**范围边界**：不支持 `0`、超过 `3999` 的上横线（Vinculum）或古体记号（`ↀ`/`ↁ`/`ↂ`），也不自动切分多段日期字符串。"
  },
  "rot8000": {
    "what": "**ROT8000**：由 **Daniel Temkin**（`rottytooth/rot8000`，`2016`）受 `ROT13` 启发设计的 Unicode 基本多文种平面（BMP）旋转编码——默认在排除控制符、空白与代理区后的 `63,404` 个有效码位表上执行半周自反旋转，并额外提供 `31753` 全字符平移兼容模式。",
    "principle": "两种偏移机制共存：\n\n1. **标准表旋转（`offset=8000`）**：在 BMP（`U+0000`–`U+FFFF`）内剔除 C0/C1 控制符、空白分隔符与代理区（`U+D800`–`U+DFFF`），得到 `63,404` 个有效码位的有序表，对表内下标执行半周移位 $f(i) = (i + 31702) \\bmod 63404$，严格自反（因区间内跳过了 51 个无效码位，ASCII `A` `U+0041` 恰好落到 `籊` `U+7C4A` = $65 + 31753$）。\n2. **平移兼容版（`offset=31753`）**：对除普通空格外的所有字符直接做码点 $+31753$（编码）与 $-31753$（解码），**非自反**。\n\n空白、控制符与 BMP 以外的辅助平面字符（如大部分 emoji）在标准模式下原样透传。",
    "usage": "参数 `offset` 可选：`auto`（默认——编码走标准 `8000`，解码同时尝试 `8000` 与 `31753` 并按中英文可读性择优）、`8000`（强制自反标准表旋转）或 `31753`（强制非自反 $\\pm 31753$ 码点平移）。"
  },
  "rotSpecial": {
    "what": "**ROT 任意位移（ROT-N）**：经典凯撒移位密码（约公元前 58 年）及 `ROT13`/`ROT18`/`ROT47` 家族的通用参数化版本，可在选定字符表内按任意整数位移量 $N$ 循环移位。",
    "usage": "参数：`shift` 填任意整数位移（默认 `13`，编码正向 $+N$、解码反向 $-N$）；`alphabet` 选 `letters`（仅 `A-Z`/`a-z` 模 26）、`alnum`（字母模 26 与数字模 10 **各自独立**循环，非 36 字符合并表）或 `ascii94`（`0x21..0x7E` 模 94）。表外字符（空格、重音字母等）原样保留；如需未知位移自动枚举请使用 `caesarBrute` / `rotBrute`。"
  },
  "rsa": {
    "what": "**RSA 教科书版加解密**：由 **Ron Rivest**、**Adi Shamir** 与 **Leonard Adleman** 于 `1977` 年在 MIT 提出（`1978` 年发表于 *CACM*；英国 GCHQ **Clifford Cocks** 曾于 `1973` 年独立秘密发现）的非对称公钥密码体制；本算子执行无填充大数模幂 $c = m^e \\bmod n$ 与 $m = c^d \\bmod n$，支持多种输入输出编码与由 $p, q$ 自动推导 $d$。",
    "usage": "参数：模数 `n`、公钥指数 `e`（默认 `65537`）、私钥指数 `d`，解密时若留空 `d` 可改填素数 `p`、`q` 由工具自动求逆得 $d = e^{-1} \\bmod \\varphi(n)$；`dataEnc` 与 `outEnc` 均支持 `dec`/`hex`/`base64`/`utf8`（不仅限十进制）。**安全边界**：本算子为无 OAEP/PSS 填充的教科书级原始 RSA，且不解析 PEM/DER 密钥文件（密钥解析见 `x509Parse`/`pemDer`）。"
  },
  "rsaModpow": {
    "what": "**大数快速模幂（Modular Exponentiation）**：采用历史悠久的二进制「平方-乘」算法（溯源至古印度 Pingala 约公元前 200 年及 Al-Kashi `1427`，配高斯 `1801` 年模算术体系），以 $O(\\log \\mathrm{exp})$ 步计算 $\\mathrm{base}^{\\mathrm{exp}} \\bmod m$，是 Diffie-Hellman（`1976`）与 RSA（`1977`）的核心算子。",
    "usage": "在参数框填入 `base`、`exp`、`mod`（十进制整数，`BigInt` 任意精度），直接 `run` 输出 $\\mathrm{base}^{\\mathrm{exp}} \\bmod \\mathrm{mod}$。**功能边界**：仅执行正向模幂，不求解离散对数 $a^x \\equiv c \\pmod m$ 或模 $n$ 开方。"
  },
  "scytale": {
    "what": "**Scytale 斯巴达密码棒**：古希腊斯巴达（约公元前 5 世纪，见普鲁塔克《*吕山德传*》与奥卢斯·格利乌斯《*阿提卡之夜*》记载）使用的柱面螺旋换位器具——将羊皮纸带缠绕在固定直径木棒上横向书写，解开后即形成等价于矩形行列转置的密文。",
    "principle": "设栏数（列数）为 $C$、行数为 $R = \\lceil L / C \\rceil$：加密按行填入 $R \\times C$ 矩形网格（末行不足以补位符填齐，默认 `|`，兼容档可选 `_`），再按列自上而下读出。密钥可按「栏数」（`keyMode=column`）或「每栏字数」（`keyMode=perCol`）解释。\n\n解码按同样维度回填各列并按行读出；默认保留全部格子字符而不擅自删除末尾 `|`，因密文不含原长信息，无法区分真实末尾字符与填充符。",
    "usage": "参数：`column`（正整数，默认 `2`）、`keyMode`（`column` 栏数 / `perCol` 每栏字数），以及三项兼容开关：**补位符**（`|` 默认或 `_`）、**编码前剥非字母数字**（默认关）与**解码裁尾部补位**（默认关）。注意：切换非默认补位 `_` 或开启剥离开关仅支持 `keyMode=column`；网格上限 `100` 万格。",
    "tips": [
      "纯换位密码，密文字母频次与重合指数与明文一致；未知栏数时枚举密文长度的因数即可快速试破。",
      "传统在线工具常使用 `_` 补位、编码前剥离标点并在解码时裁尾，可对应勾选兼容参数实现无缝互通。",
      "当明文自身以 `|` 或 `_` 结尾时，关闭裁尾开关可避免真实数据被误删。"
    ]
  },
  "sha1": {
    "what": "**SHA-1（Secure Hash Algorithm 1）**：由美国国家安全局（**NSA**）设计、**NIST** 于 `1995` 年在 **FIPS PUB 180-1**（现纳入 FIPS 180-4）发布并修正 `1993` 年 SHA-0 缺陷的 `160` 位（`40` 位十六进制）密码学哈希函数；已于 `2017` 年被 **SHAttered** 攻击攻破抗碰撞性。"
  },
  "sha256": {
    "what": "**SHA-256（SHA-2 家族）**：由 **NSA** 设计、**NIST** 于 `2001`–`2002` 年在 **FIPS PUB 180-2**（现 **FIPS 180-4**）标准化的 `256` 位（`64` 位十六进制）单向密码学哈希函数，广泛用于 TLS、数字签名、区块链与完整性校验。"
  },
  "sha512": {
    "what": "**SHA-512（SHA-2 家族）**：由 **NSA** 设计、**NIST** 于 `2001`–`2002` 年在 **FIPS PUB 180-2**（现 **FIPS 180-4**）标准化的 `512` 位（`128` 位十六进制）64 位字长哈希函数，在 64 位处理器上常比 SHA-256 具有更高吞吐率。"
  },
  "simplesub": {
    "usage": "参数 `subMode` 支持两档：`table`（默认）在 `key` 填入 26 个互不重复字母的置换表（默认 `AJPCZWRLFBDKOTYUQGENHXMIVS`），保留大小写；`bytes` 模式可自定义任意等长 `plaintext` → `ciphertext` 映射串（支持 `ignoreCase` 忽略大小写）。双向 `encode`/`decode`；本算子要求已知映射表，无密钥自动破译请使用频率分析/替换求解器。"
  },
  "skipCipher": {
    "principle": "设过滤后消息长度为 $N$、跳步为 $s$、起点为 $\\text{start}$。密文第 $j$ 个字符取自明文下标 $(\\text{start} + j \\cdot s) \\bmod N$。\n\n等价视角：把消息首尾相接循环展开，从起点起每隔 $s$ 个字符取一位。例如 `HELLO`（$N=5$）取 $s=3, \\text{start}=0$，依次取下标 `0, 3, 1, 4, 2`，得到 `HLEOL`。\n\n解密把密文第 $j$ 个字符放回下标 $(\\text{start} + j \\cdot s) \\bmod N$。当且仅当 $\\gcd(s, N) = 1$（跳步与长度互素）时映射为双射；否则会反复踩在同一子集上漏字（如长度 4 的 `SKIP` 取 $s=2$ 只得 `SISI`），本工具直接报错拒绝。",
    "usage": "参数：`skip`（跳步 $s$，须与过滤后长度 $N$ 互素）、`start`（0 起起始偏移，默认 `0`）与 `chars`（`alnum` 仅留字母数字 / `all` 保留含空格标点的全部字符）。双向 `encode`/`decode`；注意切换 `chars` 会改变 $N$ 进而影响互素判定，加解密须保持一致。",
    "tips": [
      "识别：密文字符集合、字频与重合指数均与明文一致（纯换位密码通性）。",
      "未知跳步时，只需枚举所有满足 $\\gcd(s, N) = 1$ 的 $s$（共 $\\varphi(N)$ 个）逐一测试。",
      "短文本易撞非互素陷阱（如 $N=4$ 仅 $s=1,3$ 合法），本工具会显式报「不互素」。",
      "是否保留空格与标点会直接改变长度 $N$，加解密须约定一致的 `chars` 选项。",
      "安全边界：有效密钥空间不超过 $N \\cdot \\varphi(N)$，已知片段或暴力枚举立破，仅用于 CTF 与教学。"
    ]
  },
  "solitaire": {
    "what": "**Solitaire 扑克流密码（Pontifex）**：由密码学家 **Bruce Schneier** 于 `1999` 年为 **Neal Stephenson** 科幻小说《*Cryptonomicon*》（编码宝典）专门设计的手工流密码，以一副 `54` 张扑克牌（52 张常规牌 + 大小王 A/B）作为状态机生成模 26 密钥流。",
    "usage": "参数 `key` 可选填英文字母口令用于预排初始牌堆（留空则直接使用默认有序牌组 `1..52, A, B`）。双向 `encode`/`decode`，仅处理英文字母并忽略非字母字符。**边界声明**：当前通过标准初始牌序 + `key` 派生状态，不支持直接输入任意手工洗好的 54 张自定义牌堆序列。"
  },
  "spectrogram": {
    "what": "**音频频谱图（STFT Spectrogram）**：声音频谱图由 **贝尔实验室（Bell Labs）** 于 `1940` 年代发明（Ralph Potter，《*Visible Speech*》，`1946`），数字化分析则依托 **Cooley–Tukey FFT**（`1965`）。本算子离线将 WAV 音频绘制为 PNG 频谱图，直接肉眼识别藏于频域中的旗帜、文字或图形。",
    "usage": "拖入 WAV 文件（或粘贴 hex/base64/dataURL），可调 `fftSize`（`256`/`512`/`1024`/`2048`，默认 `1024`）、`channel`（声道号，默认 `0`）、`dbFloor`（动态范围底 dB，默认 `80`）与 `previewMinutes`（仅分析前 $N$ 分钟，`0` 为全长）。仅分析输出 PNG dataURL；**范围边界**：仅解析未压缩 WAV PCM（不含 MP3/FLAC/OGG），频率纵轴为线性刻度（暂不含对数/Mel 频率轴）。"
  },
  "spoon": {
    "what": "**Spoon 深奥语言**：由 **Steven Goodwin** 于 `1998` 年设计的二进制深奥编程语言——将 Urban Müller 的 **Brainfuck**（`1993`）8 条指令映射为一套类霍夫曼变长前缀码，使整段程序成为紧凑的 `0`/`1` 比特流。",
    "usage": "无参数，双向 `encode`/`decode`：`encode` 将 Brainfuck 源码转为 Spoon `0`/`1` 比特串；`decode` 过滤非 `0`/`1` 字符后贪婪还原为 Brainfuck 源码（支持忽略 `Debug` 码 `00101110`，但不收录 `EXIT` 码 `00101111`）。**边界声明**：本算子仅做 `Brainfuck ↔ Spoon` 语法转译，不直接执行程序（执行结果请串接 `brainfuck`）。"
  },
  "tapCode": {
    "usage": "参数：`merge` 可选 `ij`（默认，`I/J` 合并）或 `kc`（传统战俘营 `K→C` 合并）；`compat` 控制坐标输出是否省去空格连写（`2315313134`）。双向 `encode`/`decode`。**格式边界**：本算子以 1–5 两位数字坐标编解码，不直接解析点号敲击串（如 `. .... . ...`）。"
  },
  "threeSquare": {
    "what": "**三方密码（Three-Square Cipher）**：承袭法国密码学家 **Félix-Marie Delastelle**（`1902`）多方 Polybius 密码族的古典多码双字母替换体制——使用三张 `5×5` 键控方阵将每 `2` 个明文字母编码为 `3` 个密文字母（密文膨胀 50%），兼具多表与同音抗频能力。",
    "principle": "三张 `5×5` 关键词方阵按 `S_1`（首字母阵）、`S_2`（次字母阵）、`S_3`（中间交点阵）分工。加密明文双字母对 $(P_1, P_2)$：\n\n1. 在 $S_1$ 定位 $P_1=(r_1, c_1)$，在 $S_2$ 定位 $P_2=(r_2, c_2)$；\n2. 在公共阵 $S_3$ 取行列交点 $B = S_3[r_1][c_2]$；\n3. 按经典 `1-3-2` 次序输出三字母组 $A B C$：其中 $A$ 任取自 $S_1$ 的第 $c_1$ 列，$C$ 任取自 $S_2$ 的第 $r_2$ 行。\n\n解密仅依赖 $\\mathrm{col}_{S_1}(A)$、$B$ 在 $S_3$ 的行列坐标以及 $\\mathrm{row}_{S_2}(C)$，故任取同列/同行字母皆严格可逆。为保证离线复现与单测确定性，本算子把原本随机的 $A, C$ 选择参数化为 `rotate`（按组序 $i \\bmod 5$ 轮转）与 `top`（固定取列首/行首）两档，且三字母输出次序固定为 `1-3-2`。",
    "usage": "参数：`key1`/`key2`/`key3`（三张方阵关键词，默认 `ONE`/`TWO`/`THREE`）、`alphabet`（`noz` 省 Z / `ij` 合并 I-J / `noq` 省 Q）与 `pick`（`rotate` 轮转 / `top` 取首）。编码遇奇数明文固定补 `X`，输出长度必为 3 的倍数；解码要求三字母依次落在 $S_1/S_3/S_2$ 内。不支持自定义非 `1-3-2` 的三元组重排顺序。",
    "tips": [
      "识别：密文长度恒为 3 的倍数（比明文长 50%），至多含 25 种字母，重合指数接近随机分布。",
      "三阵分工：`S_1` 定位首字母、`S_2` 定位次字母、`S_3` 只提供行列交点字母。",
      "务必核对 25 字母表约定（`noz` 省 Z、`ij` 合并 I/J、`noq` 省 Q），缺字不匹配会直接导致查表报错。",
      "对比四方密码（2→2）与双方密码（2→2），2→3 的 50% 密文膨胀是三方密码最显著的结构特征。",
      "安全边界：三张 `5×5` 方阵密钥空间有限，密文足够长时可被多码爬山分析攻破，仅用于 CTF 与教学。"
    ]
  },
  "trifid": {
    "what": "**Trifid 三分密码**：由法国密码学家 **Félix-Marie Delastelle** 于 `1901` 年发明并载于 `1902` 年《*Traité Élémentaire de Cryptographie*》的三维分馏密码，是 `Bifid` 密码从 `5×5` 平面推广至 `3×3×3` 立方体的代表作。",
    "usage": "参数：`key` 须直接提供恰好 `27` 个互不重复字符的完整立方体表（默认 `ABCDEFGHIJKLMNOPQRSTUVWXYZ.`，不自动从短关键词补全）与分组周期 `period`（默认 `5`），双向 `encode`/`decode`；表外字符原样忽略/不参与分馏。"
  },
  "trilitere": {
    "what": "**Trilitère（三元替换密码）**：文艺复兴密码文献中与 **Francis Bacon**（`1605`）二元密码并行的三进制代换族（见于 Cardano `1550`、Vigenère `1586`、Wilkins `1641` 与 Friderici `1685` 等著作），以 3 个符号构成长度 3 的三元组编码 26 字母与空格（$3^3 = 27$）。",
    "tips": [
      "识别：密文仅由 3 种不同符号组成且分布较均匀（常见 `A/B/C`、`1/2/3`、`0/1/2` 或三种字体/样式），长度恒为 3 的倍数。",
      "与培根密码类似，常借三种字体、粗细或大小写载体隐蔽嵌入普通文本中。",
      "长度不能被 3 整除通常说明抄录漏位或混入了无关符号。",
      "范围声明：本工具仅实现两张严格双射的标准三进制表（`base3` 空格=CCC 与 `base3space` 空格=AAA），未收录历史上不同印本存在重复三元组歧义的 Friderici / Cardano / Vigenère / Wilkins 变体表。",
      "安全边界：本质为单表替换（27 三元组一对一映射），频率分析依然有效，仅用于 CTF 与教学。"
    ]
  },
  "twinHex": {
    "tips": [
      "密文长度恒为 3 的倍数，仅由 `0-9`、`a-z` 与空格构成（无大写字母），是最直接的识别指纹。",
      "仅支持 `ASCII 32..127`（含 127 DEL），中文及控制字符会直接报错。",
      "切勿被名称误导：Twin-Hex 实际采用 **Base36**（3 位可表示 $36^3 = 46656 > 9216$），而非十六进制 Base16。",
      "由于奇数长度明文以空格补齐且格式不含原长字段，`\"a\"` 与 `\"a \"` 编码完全一致，解码默认保留补位空格。"
    ]
  },
  "twosquare": {
    "what": "**Two-Square 双方密码（Double Playfair）**：由 **Charles Wheatstone**（`1854`）Playfair 密码演化出的双 `5×5` 键控方阵替换体制（曾用于二战德军野战 *Doppelkastenschlüssel* 等手工作业），横排或纵排摆放两张方阵并具备严格自反性。",
    "principle": "两张由关键词去重补全生成的 `5×5` 方阵支持 `vertical`（上下纵排）与 `horizontal`（左右横排）：\n\n1. **纵排**：明文对 $(a, b)$ 分别定位上方阵 $(r_1, c_1)$ 与下方阵 $(r_2, c_2)$；若同列（$c_1 = c_2$）则**原样输出** $(a, b)$，否则取交叉格 $\\mathrm{top}[r_1][c_2]$ 与 $\\mathrm{bottom}[r_2][c_1]$。\n2. **横排**：分别在左/右方阵定位；若同行（$r_1 = r_2$）则**原样输出** $(a, b)$，否则取交叉格 $\\mathrm{left}[r_2][c_1]$ 与 $\\mathrm{right}[r_1][c_2]$。\n\n因矩形对角交换对称，加解密为同一自反函数。**变体差异声明**：本工具遵循 Wikipedia / ACA「同列/同行原样保留」口径；部分欧洲/在线实现会对同行或同列对执行位置互换 $(b, a)$，且本工具仅内置 `ij`（合并 I/J）与 `noq`（省 Q）两档（不含省 W/省 Z 方阵），奇数明文固定尾补 `X`。",
    "usage": "参数：`key1`（上/左方阵关键词）、`key2`（下/右方阵关键词）、`orientation`（`vertical` 纵排默认 / `horizontal` 横排）与 `alphabet`（`ij` 合并 I/J / `noq` 省 Q）。严格自反，同参数再运行一次即解密；遇到采用「同行互换」或「省 W」方阵的外部密文时需注意口径差异。"
  },
  "unicodeEscape": {
    "what": "**Unicode 码点转义**：依据 **Unicode 标准**（Unicode Consortium，`1991` 年发布 1.0）将字符与源码级转义形式双向互转，覆盖 Java/JSON/JS 的 `\\uXXXX`（解码亦认 ES6 `\\u{X}`）、旧式 `%uXXXX`、标准记号 `U+XXXX` 及 HTML 十六进制实体 `&#xXXXX;`。",
    "principle": "每个字符先取其 Unicode 标量值（码点），再按所选格式以 `padding`（4–8 位）十六进制表示：在 `uXXXX` 与 `%u` 模式下，超出 BMP（`> U+FFFF`，如 emoji）的字符自动按 **UTF-16 代理对** 拆成两个 16 位转义（如 `😀` → `\\uD83D\\uDE00`）；`U+` 与 `hex`（`&#xXXXX;`）直接输出完整码点。解码可同时识别 `\\uXXXX`、`\\u{1..6}`、`%uXXXX`、`U+XXXX`、`&#xHH;` 并自动合并合法代理对，孤立代理码元保持原文不变。",
    "usage": "双向 `encode`/`decode`。编码支持 **4** 种格式 `fmt`：`uXXXX`（`\\uXXXX`）、`%u`（`%uXXXX`）、`U+`（`U+XXXX`）与 `hex`（输出 HTML 十六进制实体 `&#xXXXX;`）；`encodeAll=true` 转义全部字符，`false` 仅转义可打印 ASCII（`0x20`–`0x7E`）以外的字符；可调 `padding`（`4`–`8` 位）与 `upperHex`。解码自动通吃全部 4 种格式及 ES6 `\\u{X}`。"
  },
  "unixTime": {
    "what": "**Unix 时间戳 ↔ ISO 8601**：自 **Bell Labs**（Ken Thompson 与 Dennis Ritchie，`1971`）确立并以 `1970-01-01T00:00:00Z` 为零点的 **POSIX** 纪元时间，与 **ISO 8601**（`1988`）/ **RFC 3339** 标准时间字符串之间的高精度互转，支持秒、毫秒、微秒与纳秒四档单位。",
    "principle": "以 `1970-01-01T00:00:00Z` 为零点（允许负时间戳表示 1970 年以前），换算倍率依次为秒（$1$）、毫秒（$10^3$）、微秒（$10^6$）、纳秒（$10^9$）。\n\n**自动检测边界（实测）**：解码选 `unit=auto` 时仅按 $|t| < 10^{10}$ 判秒、$|t| < 10^{13}$ 判毫秒、其余一律判**微秒**——不会自动识别 19 位纳秒（输入纳秒请显式选择 `unit=ns`，否则会按微秒误解出公元 5 万余年）；编码选 `auto` 时默认输出秒。",
    "usage": "参数：`unit`（`auto`/`sec`/`ms`/`us`/`ns`）、`treatAsUTC`（编码解析无时区后缀字符串时是否按 UTC，默认 `true`，关闭按本机时区）与 `showParsed`（编码时附加可读 UTC 日期括号说明，默认 `false`）。解码固定输出 UTC `Z` 后缀 ISO 8601；如需其他时区偏移转换请配合 `tzConvert`（本算子不内置 IANA 城市时区库）。"
  },
  "url": {
    "what": "**URL 百分号编码（Percent-Encoding）**：由 **IETF RFC 1738**（`1994`）确立、现行标准为 **RFC 3986 §2.1**（`2005`）的 URI 字符转义机制，将不安全或非 ASCII 的 UTF-8 字节写作 `%XX`，表单查询串规范（`application/x-www-form-urlencoded`）另将空格编码为 `+`。",
    "usage": "参数 `mode` 控制编码强度：`standard`（默认）对应 JS `encodeURIComponent`，保留 `A-Za-z0-9_.!~*'()-`；`full` 额外编码 `! * ' ( )` 以严格对齐 RFC 3986 未保留集 `A-Za-z0-9_.~-`（字母数字仍不编码）；`plus` 在 `full` 基础上将 `%20` 转为 `+`。解码同时还原 `%XX` 与 `+` 空格。"
  },
  "uuencode": {
    "what": "**UUencode（Unix-to-Unix Encoding）**：由 **Mary Ann Horton** 于 `1980` 年在 **4.0BSD** 为 UUCP 邮件与新闻组二进制传输编写（后纳入 **POSIX.1**），在 Base64 普及前长期作为 Unix 文本附件的标准封装格式。",
    "usage": "参数 `compat`（默认 `false`）：关闭时输出完整 `begin 644 -` 至 `end` 框架（数据行中 0 值 6 位组编码为空格 `0x20`，末行用反引号收尾）；开启 `compat=true` 则仅输出裸数据行并将空格全部替换为反引号 <code class=\"edu-code\">&#96;</code>（`0x60`），防止复制时尾空格被裁剪。解码侧同时兼容带框/裸行与空格/反引号两种 0 值写法。"
  },
  "varint": {
    "what": "**VarInt（ULEB128 / Protobuf ZigZag）**：结合 **DWARF**（`1992`–`1993`）确立的小端 7 位变长编码 **LEB128** 与 **Google Protocol Buffers**（`2008`）的 **ZigZag** 有符号映射，使用 `BigInt` 支持任意精度整数变长编解码。",
    "principle": "无符号档（`signed=false`）执行标准 **ULEB128**：将整数按低位在前的 7 位组切分，每字节最高位（bit 7）作续接标志（`1` 还有后续、`0` 为末字节）。\n\n有符号档（`signed=true`）采用 **Protobuf ZigZag + ULEB128**：先经双射 $n \\ge 0 \\mapsto 2n,\\; n < 0 \\mapsto -2n - 1$ 将绝对值小的负数映射为小正数（`0→0, -1→1, 1→2, -2→3`），再按 ULEB128 编码。\n\n**协议口径声明**：本算子有符号模式实现的是 **Protobuf `sint32`/`sint64` ZigZag 变长整数**（如 `-1` 编码为 `01`），**不是** DWARF / WebAssembly / Android DEX 所用的二进制补码符号扩展 **SLEB128**（SLEB128 中 `-1` 编码为 `7f`）。",
    "usage": "参数 `signed`：关闭为标准无符号 `ULEB128`（负数报错），开启为 `Protobuf ZigZag + ULEB128`。编码输入十进制整数输出 hex 字节，解码输入 hex 还原十进制整数；逆向 DWARF/WASM 负数 SLEB128 字节时请勿直接套用本算子 ZigZag 档。"
  },
  "verhoeff": {
    "what": "**Verhoeff 校验算法**：由荷兰数学家 **Jacobus Verhoeff** 于 `1969` 年在其博士论文《*Error Detecting Decimal Codes*》中提出、基于正五边形 10 阶二面体群 $D_5$ 构造的十进制校验位算法——可 100% 检出任意单数字错写与全部相邻换位错（含 Luhn 漏检的 `09↔90`），广泛用于印度 Aadhaar 与德国旧版纸币编号。",
    "usage": "参数 `mode` 支持三档：`validate`（校验整串并指出应有校验位）、`generate`（计算并追加校验位，纯数字可链式传递）与 `strip`（校验通过后剥除末位校验位），容忍空格与连字符。不提供未知中间位缺失数字的反推求解模式。"
  },
  "wabun": {
    "what": "**和文摩尔斯电码（和文モールス符号 / Wabun Code）**：日本明治初期（`1870` 年代，继 `1869` 年引入西方电报后由日本递信省逐步标准化）为日语假名音节制定的点划电报码，是日语无线电与古董电报通信的专用标准。",
    "usage": "无参数，双向 `encode`/`decode`：`encode` 将平假名/片假名（自动 NFD 拆浊点并归一为片假名）转为点划码（假名间空格分隔、词间 ` / `）；`decode` 将点划还原为假名并 NFC 合成浊音/半浊音。**输入边界**：仅接收日语假名，不支持直接输入罗马音（如 `DE-KO-DE`）自动转假名。"
  },
  "whitespace": {
    "what": "**Whitespace 栈机编程语言**：由英国杜伦大学 **Edwin Brady** 与 **Chris Morris** 于 `2003` 年 4 月 1 日发布的深奥栈机语言——源码中仅空格 `Space`（`S`）、制表符 `Tab`（`T`）与换行符 `LF`（`N`）具语法意义，其余可见字符一律视为注释忽略（区别于行尾空白隐写 `SNOW`）。"
  },
  "x509Parse": {
    "what": "**X.509 证书解析**：依据 **ITU-T X.509**（`1988` 年随 X.500 目录服务发布，`1996` 年定型 v3）与 **IETF RFC 5280**（`2008`）规范，只读拆解 PEM 或 DER hex 证书中的版本号、序列号、签发者、主体、有效期、公钥参数、扩展项与签名字段。"
  },
  "xor": {
    "what": "**XOR 逐字节异或密码**：基于 **George Boole**（`1854`）布尔代数异或算子与 **Gilbert Vernam**（`1917`）电传异或流思想，支持经典重复密钥自反异或以及差分/级联与空字节保护模式，是 CTF 逆向与杂项最常见的轻量混淆方式。",
    "usage": "参数：`key`（重复密钥）、`keyEnc`（`utf8`/`hex`/`base64`/`latin1`）、`scheme`（`Standard` 标准循环异或默认、`Input differential` 输入差分、`Output differential` 输出差分、`Cascade` 级联）与 `nullPreserving`（跳过 `0x00` 或等于密钥字节的位置，常见于恶意代码/shellcode 混淆）。消息编解码视图由界面字节视图接管，`outEnc` 保留用于脚本/配方兼容。"
  },
  "zipBrute": {
    "what": "**ZIP 弱口令爆破（ZipCrypto）**：面向 **Phil Katz** 于 `1989` 年在 **PKWARE ZIP** 规范中定义的传统 ZipCrypto 加密归档（其三密钥状态机曾于 `1994` 年被 Biham 与 Kocher 提出已知明文攻击），通过内置字典、自定义字典与纯数字掩码快速校验 12 字节加密头。仅验证口令，不执行解密提取。"
  },
  "zipCommentExtract": {
    "what": "**ZIP 注释域提取**：依据 **Phil Katz** 于 `1989` 年制定的 **PKWARE ZIP** 规范（`APPNOTE.TXT` §4.3.16 与 §4.3.7），只读提取整个压缩包的 EOCD 档案注释以及中央目录中每个文件条目的独立注释（`unzip -z` 常遗漏后者），支持图文拼接文件的相对偏移修正，不修改原文件也不解析 ZIP64。"
  },
  "zlibCodec": {
    "what": "**Zlib 压缩 / 解压（RFC 1950）**：由 **Jean-loup Gailly** 与 **Mark Adler** 于 `1995` 年设计并在 **IETF RFC 1950**（`1996` 年 5 月）标准化的轻量无损压缩封装格式——在 RFC 1951 **DEFLATE** 裸流外增加 2 字节头与 4 字节 **Adler-32** 校验尾，广泛用于 PNG `IDAT` 块、Git 对象及各类网络协议。",
    "usage": "参数：`inputEnc`（输入解释 `auto`/`hex`/`base64`/`utf8`）、`toFile`（二进制结果是否导出为文件）与 `compressionType`（编码压缩方式：`Dynamic Huffman Coding` 动态哈夫曼默认、`Fixed Huffman Coding` 静态哈夫曼、`None (Store)` 无压缩存储）。双向 `encode`/`decode`；原始无头 DEFLATE 流请改用 `deflate`，GZIP（`1F 8B`）请用 `gzip`。"
  }
};
