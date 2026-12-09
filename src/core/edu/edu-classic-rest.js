/*
 * edu-classic-rest.js — classic 经典密码科普补全。
 *
 * 覆盖 11 个 classic 分类 op：
 * vigenere / hill / affine / bifid / polybius / adfgvx
 * otp / multiplicative / keywordcipher / simplesub / runningkey
 *
 * 样例值由实跑取得（输入 'HELLO'）。
 * 纯数据导出，无 import / 无副作用 / 无 register。
 */
export default {
  vigenere: {
    what: "维吉尼亚密码（Vigenère Cipher）：经典的周期多表替换密码，最早由意大利密码学家 Giovan Battista Bellaso 于 1553 年发表，19 世纪起被普遍归名于法国外交官 Blaise de Vigenère（1586 年著《Traicté des chiffres》），曾长期被称为「不可破译的密码」（*le chiffre indéchiffrable*）。",
    principle: "使用一个字母密钥循环延伸至与明文等长：代数上将明文字母与对应密钥字母做模 26 加法（`A=0..Z=25`）得到密文，解密做模 26 减法；在附图的 26×26 **Tabula Recta**（维吉尼亚方阵）中，等价于取「明文字母所在列」与「密钥字母所在行」的交叉格字母。由于同一明文字母在不同位置对应不同密钥字母，单表频率统计被有效打散。",
    usage: "输入明文与密钥（默认 key），自动循环密钥并做模 26 加减。大小写保留，非字母字符原样输出。",
    examples: [
      { in: "HELLO", param: { key: "KEY" }, out: "RIJVS", desc: "H+K=R, E+E=I, L+Y=J, L+K=V（(11+10) mod 26 = 21）, O+E=S" },
      { in: "RIJVS", param: { key: "KEY" }, out: "HELLO", desc: "解密为加密的逆运算" }
    ],
    formulas: [
      { tex: "C_i = (P_i + K_{i \\bmod m}) \\bmod 26", caption: "加密：明文字母 + 密钥字母 mod 26" },
      { tex: "P_i = (C_i - K_{i \\bmod m} + 26) \\bmod 26", caption: "解密：密文字母 - 密钥字母 mod 26" }
    ],
    tips: [
      "密钥越长越安全，密钥长度等于明文长度时退化为一次一密（OTP）",
      "Kasiski 测试法和重合指数法可破解密钥长度，再逐列频率分析",
      "大小写保留，非字母字符原样通过不消耗密钥流"
    ],
    aka: ["Vigenère", "维吉尼亚", "多表替换", "le chiffre indéchiffrable", "Vigenere", "维吉尼亚密码",
      "维热纳尔", "polyalphabetic", "多表代换", "Vigenere cipher", "维吉尼亚加密", "不可破译密码", "表格密码"]
  },

  hill: {
    what: "**希尔密码（Hill Cipher）**：美国数学家 **Lester S. Hill** 于 1929 年发表在《*American Mathematical Monthly*》的多字母线性代数密码，首次将模矩阵乘法引入密码学。",
    principle: "将明文字母按 $n$ 个一组排成列向量 $\\mathbf{P}$，左乘 $n \\times n$ 密钥矩阵 $\\mathbf{K}$ 并在模 $m$（默认 $m = 26$）下计算 $\\mathbf{C} = (\\mathbf{K} \\cdot \\mathbf{P}) \\bmod m$。解密需存在模逆矩阵 $\\mathbf{K}^{-1} \\bmod m$，充要条件是 $\\gcd(\\det(\\mathbf{K}), m) = 1$。支持自定义字母表（如 29 字符表），模数自动切换为表长。",
    usage: "参数 `key` 填字母串或数字串，长度须为完全平方数（$\\ge 4$，如 `9` 字母对应 `3×3` 矩阵 `GYBNQKURP`）；明文不足整组时补 `X`。可选自定义 `alphabet` 参数（留空默认 26 大写字母）。",
    examples: [
      { in: "HELLO", param: { key: "GYBNQKURP" }, out: "TFJJZX", desc: "3×3 矩阵 [[6,24,1],[13,16,10],[20,17,15]]，HELLO 补 X 成 HELLOX，分两组加密" },
      { in: "TFJJZX", param: { key: "GYBNQKURP" }, out: "HELLOX", desc: "用逆矩阵解密，末尾 X 为填充" }
    ],
    formulas: [
      { tex: "\\mathbf{C} = (\\mathbf{K} \\cdot \\mathbf{P}) \\bmod 26", caption: "加密：密钥矩阵 × 明文向量 mod 26" },
      { tex: "\\mathbf{P} = (\\mathbf{K}^{-1} \\cdot \\mathbf{C}) \\bmod 26", caption: "解密：逆矩阵 × 密文向量 mod 26" },
      { tex: "\\gcd(\\det(\\mathbf{K}), 26) = 1", caption: "可逆条件：行列式与 26 互质" }
    ],
    tips: [
      "密钥矩阵必须在模 26 下可逆（行列式与 26 互质），否则无法解密",
      "已知明文攻击可线性代数求解密钥矩阵",
      "默认密钥 GYBNQKURP 是经典的 3×3 教学矩阵",
      "中文 CTF 常见 29 字母表（26 字母+空格+逗号+句点）变体：解题先问出题人的字母表和模数；重复密钥串（如 sbzl×4）查表后行列式为 0 属数学必然，须换可逆密钥"
    ],
    aka: ["Hill", "希尔", "矩阵密码", "希尔密码", "Hill cipher", "Hill Cipher",
      "线性代数密码", "矩阵加密", "希尔加密", "多字母替换", "Lester Hill", "模26矩阵",
      "自定义字母表", "29字母表", "字母表希尔", "yunser hill", "hill 自定义"]
  },

  affine: {
    what: "**仿射密码（Affine Cipher）**：基于模 $26$ 线性同余函数的单表替换密码，将乘法密码与凯撒移位合并为 $y = (ax + b) \\bmod 26$。",
    principle: "加密对每个字母序号 $x \\in [0, 25]$ 计算 $y = (a \\cdot x + b) \\bmod 26$；解密借助 $a$ 在模 $26$ 下的乘法逆元 $a^{-1}$ 计算 $x = a^{-1}(y - b) \\bmod 26$。为保证一一映射可逆，必须满足 $\\gcd(a, 26) = 1$，故有效乘数仅 `12` 个（$a \\in \\{1,3,5,7,9,11,15,17,19,21,23,25\\}$），总密钥空间 $12 \\times 26 = 312$。",
    usage: "参数 `a`（乘数，默认 `5`，须与 `26` 互质）与 `b`（位移，默认 `8`），双向 `encode`/`decode`；保留大小写，非字母原样输出。",
    examples: [
      { in: "HELLO", param: { a: 5, b: 8 }, out: "RCLLA", desc: "H(7): 5×7+8=43%26=17=R; E(4):28%26=2=C; L(11):63%26=11=L" },
      { in: "RCLLA", param: { a: 5, b: 8 }, out: "HELLO", desc: "a⁻¹=21（5×21=105≡1 (mod 26)），x=21×(y-8) mod 26" }
    ],
    formulas: [
      { tex: "y = (a \\cdot x + b) \\bmod 26", caption: "加密" },
      { tex: "x = a^{-1} \\cdot (y - b) \\bmod 26", caption: "解密（a⁻¹ 为 a 模 26 的乘法逆元）" },
      { tex: "\\gcd(a, 26) = 1", caption: "可逆条件：a 与 26 互质" }
    ],
    tips: [
      "a=1 时退化为凯撒移位密码，b=0 时退化为乘法密码",
      "a 只有 12 个有效值（与 26 互质的奇数非 13 倍数）",
      "密钥空间小（12×26=312），易暴力破解"
    ],
    aka: ["Affine", "仿射", "ax+b", "仿射密码", "Affine cipher", "Affine Cipher",
      "仿射加密", "线性同余密码", "乘法移位密码", "y=ax+b", "仿射变换密码", "affine cipher"]
  },

  bifid: {
    what: "**Bifid 双分密码**：法国密码学家 **Félix-Marie Delastelle** 于 1901 年发明并在《*Traité Élémentaire de Cryptographie*》（1902）中公开的分数化（fractionation）密码，通过拆散并重组 Polybius 方阵坐标实现扩散。",
    principle: "先用 `5×5` Polybius 方阵（`I`/`J` 合并）把每个明文字母转为行列坐标 $(r_i, c_i)$；按周期 `period`（默认 `5`）分块，每块将全部行号 $r_1 r_2 \\dots$ 与全部列号 $c_1 c_2 \\dots$ 顺序串联，再每两位重新配对查回方阵字母。单字符被拆成两半并跨位置重组，从而打乱单表频率。",
    usage: "默认标准 `5×5` 方阵（无 `J`）与 `period=5`，双向 `encode`/`decode`；仅处理字母。",
    examples: [
      { in: "HELLO", param: {}, out: "FNNVD", desc: "HELLO→坐标(23,15,31,31,34)→行21333列35114→重组(21,33,33,51,14)→FNNVD" }
    ],
    formulas: [
      { tex: "\\text{row}_i, \\text{col}_i = \\text{divmod}(\\text{idx}_i, 5)", caption: "字母→行列坐标" },
      { tex: "\\text{重组}: (r_1 r_2 \\cdots c_1 c_2 \\cdots) \\to \\text{新坐标对}", caption: "分块内行坐标拼接+列坐标拼接后重新配对" }
    ],
    tips: [
      "period 越大混淆越强，period=1 退化为普通 Polybius",
      "I 和 J 合并到同一格，解密时需根据语境还原",
      "属于分块替换（fractionation），抗频率分析强于单表"
    ],
    aka: ["Bifid", "德尔斯特勒", "分块替换", "双分密码", "Bifid cipher", "Bifid Cipher",
      "德拉斯泰尔", "Delastelle", "二分密码", "坐标重组密码", "fractionation", "波利比奥斯变体"]
  },

  polybius: {
    what: "**波利比奥斯方阵（Polybius Square）**：公元前 2 世纪古希腊历史学家 **波利比奥斯（Polybius）** 在《历史》（*Histories*，卷十）中为远距离火把通信发明的 `5×5` 坐标编码表，是 `ADFGX`、`Bifid`、`Tap Code` 等众多古典密码的共同底座。",
    principle: "将 26 个拉丁字母排入 `5×5` 方阵（传统将 `I`/`J` 合并同格），行号与列号各取 `1`–`5`。加密把字母替换为两位坐标数字 $\\text{row} \\parallel \\text{col}$（行在前、列在后，如 `H=(2,3) -> 23`），解密每两位还原一字母。",
    usage: "默认标准 `5×5` 方阵（`ABCDE / FGHIK / …`，无 `J`）与坐标字符 `12345`，双向 `encode`/`decode`；非字母原样透传。",
    examples: [
      { in: "HELLO", param: {}, out: "2315313134", desc: "H=(2,3)→23, E=(1,5)→15, L=(3,1)→31, L→31, O=(3,4)→34" },
      { in: "2315313134", param: {}, out: "HELLO", desc: "每两位数字还原一个字母" }
    ],
    formulas: [
      { tex: "\\text{code} = 5 \\cdot (\\text{row}-1) + (\\text{col}-1)", caption: "字母序号→方阵位置" },
      { tex: "\\text{密文} = \\text{row} \\| \\text{col}", caption: "行列拼接为两位数" }
    ],
    tips: [
      "I 和 J 共用一格（5×5=25 格容纳 26 字母）",
      "是最古老的密码之一，也是 ADFGX/Bifid 等密码的基础",
      "可使用关键字打乱方阵顺序增强安全性"
    ],
    aka: ["Polybius", "波利比奥斯", "棋盘密码", "Polybius Square", "波利比奥斯方阵", "波利比乌斯",
      "波利比奥斯棋盘", "Polybius square", "5x5方阵", "坐标密码", "方阵密码", "棋盘格密码"]
  },

  adfgvx: {
    what: "**ADFGVX 密码**：1918 年 6 月由德军密码专家 **Fritz Nebel** 在 `ADFGX` 基础上扩展而成的 `6×6` 分数化 + 列换位野战密码，同年被法国密码学家 **Georges Painvin** 成功破译，史称一战密码学里程碑。",
    principle: "将 `A`–`Z` 与 `0`–`9` 共 `36` 字符填入 `6×6` 方阵，行列以摩尔斯码最不易混淆的 `A, D, F, G, V, X` 标记：\n\n1. **分数化**：每字符映射为两位行列标记字母（长度翻倍）。\n2. **列换位**：按关键词（默认 `BATTLE` 去重为 `BATLE`）的字母序逐列读出最终密文。",
    usage: "默认 36 字符方阵 `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789`、标记 `ADFGVX` 与列密钥 `BATTLE`，双向 `encode`/`decode`。",
    examples: [
      { in: "HELLO", param: {}, out: "DDDXDFVFAX", desc: "第一步：H=DD E=AV L=DX L=DX O=FF → DDAVDXDXFF；第二步：按列密钥 BATTLE（去重 BATLE）列换位得 DDDXDFVFAX" }
    ],
    formulas: [
      { tex: "\\text{row} = \\text{ADFGVX}[\\lfloor i/6 \\rfloor], \\quad \\text{col} = \\text{ADFGVX}[i \\bmod 6]", caption: "第一步：字符 i 在 6×6 方阵中的行列标记" },
      { tex: "\\text{密文} = \\text{列移位}(\\text{行列标记序列}, K)", caption: "第二步：按列移位密钥 K 重排得到最终密文" }
    ],
    tips: [
      "6×6 方阵容纳 36 字符（26 字母 + 10 数字），故选 6 个标记字母 ADFGVX",
      "完整 ADFGVX 由方阵替换 + 列移位（columnar transposition）两步组成；本工具两步均已实现",
      "一战中被法国密码学家 Painvin 破解，是密码史里程碑"
    ],
    aka: ["ADFGVX", "ADFGX", "一战德军密码", "Painvin", "ADFGVX密码", "ADFGVX cipher",
      "6x6方阵密码", "德军字段密码", "Nebel", "字段密码", "方阵加列移位", "一战密码"]
  },

  otp: {
    what: "**一次一密（One-Time Pad, OTP）**：最早由 **Frank Miller**（1882）描述并由 **Gilbert Vernam**（1917）与 **Joseph Mauborgne** 正式化、经 **Claude Shannon**（1949）在信息论中严格证明具备**完美保密性（Perfect Secrecy）**的密码体制。",
    principle: "本算子实现古典字母模 $26$ 版 OTP：$C_i = (P_i + K_i) \\bmod 26$，解密 $P_i = (C_i - K_i + 26) \\bmod 26$。当且仅当密钥**真随机、长度不小于明文且绝不复用**时，密文与明文在信息论意义下完全独立（$I(P; C) = 0$）。",
    usage: "参数 `key` 默认 `SECRETKEY`，须为纯字母且长度不少于明文字母数（不足会显式报错），双向 `encode`/`decode`；如需字节逐位异或版 OTP 请使用现代密码分类下的 `xor`。",
    examples: [
      { in: "HELLO", param: { key: "SECRETKEY" }, out: "ZINCS", desc: "H+S=Z, E+E=I→(4+4)%26=8=I... 逐字母模26加" },
      { in: "ZINCS", param: { key: "SECRETKEY" }, out: "HELLO", desc: "模 26 减法还原" }
    ],
    formulas: [
      { tex: "C_i = (P_i + K_i) \\bmod 26", caption: "加密：逐字母模 26 加" },
      { tex: "P_i = (C_i - K_i + 26) \\bmod 26", caption: "解密：逐字母模 26 减" }
    ],
    tips: [
      "完美保密的三条件：密钥真随机、密钥等长、密钥不复用——缺一不可",
      "密钥复用（two-time pad）会致命泄露，可逐位差分攻击",
      "本工具为字母版模 26，与字节异或版 OTP 不同（后者见 modern 分类的 xor）"
    ],
    aka: ["One-Time Pad", "OTP", "一次一密", "Vernam", "完美保密", "一次性密码本",
      "one time pad", "维尔南密码", "Vernam cipher", "perfect secrecy", "密钥本", "香农保密"]
  },

  keywordcipher: {
    what: "**关键字密码（Keyword Cipher）**：经典单表替换密码的易记构造法，通过一个英文关键词生成 26 字母替换表。",
    principle: "先将 `keyword` 中的重复字母去掉放在表头，再把剩余未出现的 `A`–`Z` 字母按顺序补在后面得到替换表 $\\mathrm{Beta}$；加密执行逐字母查表 $C = \\mathrm{Beta}[P]$，解密反向查表 $P = \\mathrm{Beta}^{-1}[C]$。因其本质仍是单表替换，单字母频率特征完整保留。",
    usage: "参数 `key` 默认 `KEYWORD`，双向 `encode`/`decode`；保留大小写，非字母原样输出。",
    examples: [
      { in: "HELLO", param: { key: "KEYWORD" }, out: "AOGGJ", desc: "Beta=KEYWORDABCFGHIJLMNPQSTUVXZ; H→Beta[7]=A, E→Beta[4]=O, L→Beta[11]=G, O→Beta[14]=J" },
      { in: "AOGGJ", param: { key: "KEYWORD" }, out: "HELLO", desc: "反向查表还原" }
    ],
    formulas: [
      { tex: "\\text{Beta} = \\text{dedup}(\\text{keyword}) + (\\text{AZ} \\setminus \\text{keyword})", caption: "替换表构造" },
      { tex: "C = \\text{Beta}[P], \\quad P = \\text{Beta}^{-1}[C]", caption: "加解密查表" }
    ],
    tips: [
      "关键字去重后打头是关键步骤（如 SECRET 的第二个 E 会被去除，保留 SECRT）",
      "本质是带密钥的单表替换，频率分析可破",
      "与 Playfair/Bifid 的关键字用法不同（那些用于构造方阵）"
    ],
    aka: ["Keyword", "关键字密码", "keyword cipher", "Keyword cipher", "关键词密码", "密钥词密码",
      "关键字替换", "keyword substitution", "关键字单表", "keyed alphabet", "键控字母表", "关键字加密"]
  },

  simplesub: {
    what: "**简单替换密码（Simple / Monoalphabetic Substitution）**：直接指定完整 26 字母置换表的经典单表代换密码；9 世纪阿拉伯学者 **Al-Kindi** 在《破译密码手稿》中首次用字母频率分析系统攻破此类密码。",
    principle: "密钥 $K$ 为 `A`–`Z` 的一个 26 字母全排列，加密直接将明文字母 $P$ 替换为 $C = K[P]$，解密按逆置换查回 $P = K^{-1}[C]$。虽然密钥空间高达 $26! \\approx 4.03 \\times 10^{26}$，但因同一明文字母恒映射到同一密文字母，结合词频与常见词模式即可快速还原。",
    usage: "参数 `key` 须为 26 个互不重复的英文字母（默认 `AJPCZWRLFBDKOTYUQGENHXMIVS`），双向 `encode`/`decode`；保留大小写。",
    examples: [
      { in: "HELLO", param: { key: "AJPCZWRLFBDKOTYUQGENHXMIVS" }, out: "LZKKY", desc: "H(7)→密钥[7]=L, E(4)→密钥[4]=Z, L(11)→密钥[11]=K, O(14)→密钥[14]=Y" },
      { in: "LZKKY", param: { key: "AJPCZWRLFBDKOTYUQGENHXMIVS" }, out: "HELLO", desc: "反向：L 在密钥位置 7→H" }
    ],
    formulas: [
      { tex: "C = K[P], \\quad P = K^{-1}[C]", caption: "K 为 26 字母置换表，加解密互逆查表" }
    ],
    tips: [
      "密钥空间 $26! \\approx 4 \\times 10^{26}$，暴力不可行但频率分析极易",
      "英文频率分析（E/T/A/O/I…）是经典密码学入门题",
      "密钥须为 26 个不重复字母（A-Z 的一个排列），否则报错"
    ],
    aka: ["Simple Substitution", "简单替换", "monoalphabetic", "单表替换", "简单替换密码", "单字母替换",
      "substitution cipher", "替换密码", "单表代换", "monoalphabetic substitution", "字母置换密码", "26字母置换"]
  },

  runningkey: {
    what: "**滚动密钥密码（Running Key Cipher）**：维吉尼亚多表替换的长文本密钥变体，使用一页公开书籍或长文章（而非短周期关键词）作为密钥流。",
    principle: "加解密公式与维吉尼亚相同：$C_i = (P_i + K_i) \\bmod 26$ 与 $P_i = (C_i - K_i + 26) \\bmod 26$，区别在于密钥流取自一段不重复（或极长）的自然语言文本。虽然规避了短周期 Kasiski 攻击，但因明文与密钥文本都具有自然语言冗余度，仍可通过常见短语拖曳（crib dragging）破译。",
    usage: "参数 `key` 默认 `THEQUICKBROWNFOX`（密钥短于明文时才会回绕），双向 `encode`/`decode`；保留大小写，非字母原样透传。",
    examples: [
      { in: "HELLO", param: { key: "THEQUICKBROWNFOX" }, out: "ALPBI", desc: "H+T=A, E+H=L, L+E=P, L+Q=B, O+U=I（模26加）" },
      { in: "ALPBI", param: { key: "THEQUICKBROWNFOX" }, out: "HELLO", desc: "模 26 减法还原" }
    ],
    formulas: [
      { tex: "C_i = (P_i + K_i) \\bmod 26", caption: "加密（K_i 取自长文本第 i 个字母，不循环直到用完）" },
      { tex: "P_i = (C_i - K_i + 26) \\bmod 26", caption: "解密" }
    ],
    tips: [
      "密钥文本越长越安全，理想情况是用一次性随机文本（退化为 OTP）",
      "若密钥文本有规律（如重复短语），仍可被重合指数法攻击",
      "与 vigenere 算法等价，区别仅在密钥来源和长度策略"
    ],
    aka: ["Running Key", "滚动密钥", "running key cipher", "Running key", "滚动密钥密码", "流动密钥",
      "长密钥维吉尼亚", "running key", "文本密钥密码", "书本密钥", "长文本密钥", "维吉尼亚变体"]
  }
};
