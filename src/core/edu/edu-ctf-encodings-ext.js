/*
 * edu-ctf-encodings-ext.js — 扩展 CTF 与古典/语音编码 4 项中文科普卡分片
 * （jother / rrencode / shadowCipher / bopomofo）。
 * 纯数据分片，零依赖、无副作用。
 */
export default {
  jother: {
    what:
      "Jother 是一种仅使用 **8 个字符** `!`、`+`、`[`、`]`、`(`、`)`、`{`、`}` 构造任意 JavaScript 字符串或可执行脚本的深奥类型强制编码。与仅用 6 字符 `[]()!+` 的 JSFuck 相比，Jother 额外引入了空对象字面量 `{}`，从而能直接通过 `({}+[])` 获得 `\"[object Object]\"`，大幅缩短 `o`、`b`、`j`、`c`、`O`、`[`、`]` 与空格的表达式长度。",
    principle:
      "JavaScript 规范（ECMA-262）的隐式类型转换（ToPrimitive / ToNumber / ToString）与下标访问机制允许从极简原语合成全部字符：\n\n" +
      "- **基础布尔与空值串**：`![]+[]` 得 `\"false\"`、`!![]+[]` 得 `\"true\"`、`[][[]]+[]` 得 `\"undefined\"`、`+[![]]+[]` 得 `\"NaN\"`、`({}+[])` 得 `\"[object Object]\"`。\n" +
      "- **整数下标合成**：`+[]` 为 $0$、`+!+[]` 为 $1$，重复相加 `!+[]+!+[]+...` 可构造 $0 \\le d \\le 9$，再借字符串拼接转数字 `+(d_1+[d_2]+...)` 构造任意自然数 $n$。\n" +
      "- **构造器与任意码点**：由前一步已集齐 `c,o,n,s,t,r,u` 拼出 `\"constructor\"`，访问 `([]+[])[\"constructor\"]`（即 `String`）及其 `toString(r)`（$17 \\le r \\le 36$）补全小写字母，再经 `String[\"fromCharCode\"](c)` 覆盖全部 BMP 字符 $c \\in [0, 65535]$。\n\n" +
      "**零 `eval` 安全解码**：本工具解码端**绝不调用** `eval()` 或 `new Function()`，而是使用带步数与嵌套深度硬预算的确定性递归下降静态 AST 求值器，仅解释安全的字面量强制转换与白名单只读方法；遇到 `Function(code)()` 脚本壳时仅安全剥壳还原源码文本，绝不执行其中任意脚本。",
    usage:
      "- **编码（encode）**：输入任意 ASCII 或 UTF-16 文本（编码上限 `4,096` 码元）。参数 `mode` 控制输出形态：`string`（默认）生成求值即原文的纯字符串表达式；`script` 在外层包裹 `[...][\"constructor\"][\"constructor\"](expr)()`。\n" +
      "- **解码（decode）**：粘贴仅含 `!+[](){}` 与空白的 Jother（亦兼容常见 JSFuck 子集）表达式，解码端静态求值还原原始字符串或脚本源码。",
    examples: [
      {
        in: "ab",
        param: "mode=string",
        out: "(![]+[])[+!+[]]+({}+[])[!+[]+!+[]]",
        desc: "最直观展示 `{}` 的作用：`(![]+[])[+!+[]]` 取 `\"false\"[1]` 得 `a`，`({}+[])[!+[]+!+[]]` 取 `\"[object Object]\"[2]` 得 `b`",
        run: { dir: "encode", params: { mode: "string" } },
      },
      {
        in: "(![]+[])[+[]]+(![]+[])[+!+[]]+(![]+[])[!+[]+!+[]]+(![]+[])[!+[]+!+[]+!+[]]+(![]+[])[!+[]+!+[]+!+[]+!+[]]",
        param: "mode=string",
        out: "false",
        desc: "零 eval 静态 AST 解码示例：逐项解析 `(![]+[])[0..4]` 拼回 `\"false\"`",
        run: { dir: "decode", params: { mode: "string" } },
      },
    ],
    formulas: [
      {
        tex: "\\Sigma_{\\text{Jother}} = \\{\\,!,\\; +,\\; [,\\; ],\\; (,\\; ),\\; \\{,\\; \\}\\,\\}, \\quad |\\Sigma_{\\text{Jother}}| = 8",
        caption: "Jother 的 8 字符合法字母表，比 6 字符 JSFuck 多出花括号 `{` 与 `}`",
      },
      {
        tex: "\\mathrm{encode}(c) = \\mathrm{String}[\\text{\"fromCharCode\"}](c), \\quad c \\in [0,\\, 2^{16}-1]",
        caption: "表外任意 UTF-16 码元通过 `String.fromCharCode` 统一编码",
      },
    ],
    tips: [
      "一眼区分 Jother 与 JSFuck：全串仅含 `[]()!+` 六字符的是 JSFuck；额外出现 `{` 与 `}`（典型片段如 `({}+[])`）的则是 Jother。",
      "CTF 中拿到陌生 Jother 载荷时切忌直接丢进浏览器控制台执行，以免触发恶意 XSS 或重定向；本工具静态 AST 求值器零 `eval`、零副作用，可直接安全拆出内层明文或脚本文本。",
      "若原始输入包含单字符构造器调用之外的自定义运行时语句（如依赖宿主 `window`/`document` 动态属性），静态求值器会显式报错或仅解包外层脚本字符串，不会静默吞错。",
    ],
    aka: [
      "Jother", "Jother 编码", "8字符JS编码", "八字符JS编码",
      "JS 八符号混淆", "!+[](){} 编码", "JavaScript 8-char encoding",
      "Jother Obfuscation", "JSFuck 变体", "对象强制转换编码",
      "无字母JS编码", "前端符号混淆", "ESolang JS", "tcatfly Jother",
    ],
  },

  rrencode: {
    what:
      "rrencode 是面向 Ruby 语言的经典非字母数字代码混淆编码（源自 Yuichi Yoshida 受 Perl `ppencode` 启发设计的 Ruby 符号混淆方案），同时在 CTF 语境中也常与 Ruby 保留字编码成对出现。本工具提供 `symbol`（无字母数字纯 Ruby 符号语句）与 `keyword`（Ruby 保留字 4-bit 编码）两种确定性双向变体，解码端走纯 JS 零执行静态解释器。",
    principle:
      "- **无字母符号模式（`symbol`）**：利用 Ruby 内置行号全局变量 `$.` 在未读入输入前恒为整数 $0$，配合按位取反加负号 `-~_` 得到 $-(\\sim 0) = 1$，再经左移 `<<` 构造 8 个二进制位权 $2^0, 2^1, \\dots, 2^7$ 存入纯下划线局部变量 `_` 至 `_________`。任意 UTF-8 字节 $b \\in [0, 255]$ 按位或重构后经 `$_ << (...)` 写入缓冲区，末尾由 `$> << $_` 输出至标准输出，全串不含任何 ASCII 字母 `[A-Za-z]` 与数字 `[0-9]`。\n" +
      "- **保留字模式（`keyword`）**：选用 16 个互异 Ruby 保留关键字（`and`、`or`、`not`、`nil`、`true`、`false`、`self`、`if`、`then`、`else`、`elsif`、`case`、`when`、`for`、`in`、`do`）建立到半字节 $0\\text{x}0 \\dots 0\\text{xF}$ 的双射，每个 UTF-8 字节拆分为高低两个半字节并用 `begin ... end` 包裹。\n\n" +
      "**零执行安全解码**：解码端在纯 JavaScript 内静态解析赋值与位运算 AST（不调用任何外部 Ruby 进程，也不调用 `eval`），按字节还原原始 UTF-8 文本。",
    usage:
      "- 参数 `variant` 切换变体：`symbol`（默认，无字母数字纯符号 Ruby 脚本）或 `keyword`（Ruby 保留字序列）。\n" +
      "- **编码（encode）**：输入任意 UTF-8 字符串（单次上限 `65,536` 字节），输出对应变体的 rrencode 文本。\n" +
      "- **解码（decode）**：粘贴对应变体的 rrencode 文本，静态计算字节流并按严格 UTF-8 解码还原。",
    examples: [
      {
        in: "Hi",
        param: "variant=symbol",
        out: "_=$.;__=-~_;___=__+__;____=___<<__;_____=____<<__;______=_____<<__;_______=______<<__;________=_______<<__;_________=________<<__;$_=\"\";$_<<(_____|________);$_<<(__|_____|_______|________);$><<$_",
        desc: "无字母符号编码示例：`'H'=72=8|64`、`'i'=105=1|8|32|64`，全串零字母零数字且为合法可执行 Ruby 语句",
        run: { dir: "encode", params: { variant: "symbol" } },
      },
      {
        in: "begin true nil false true true self end",
        param: "variant=keyword",
        out: "CTF",
        desc: "Ruby 保留字解码示例：6 个保留字对应 3 字节 `0x43 0x54 0x46`，还原 ASCII 串 `CTF`",
        run: { dir: "decode", params: { variant: "keyword" } },
      },
    ],
    formulas: [
      {
        tex: "-(\\sim 0) = 1, \\quad b = \\sum_{k=0}^{7} b_k \\cdot 2^k = \\bigvee_{\\{k \\mid b_k = 1\\}} (1 \\ll k), \\quad b \\in [0, 255]",
        caption: "`symbol` 模式中利用 `$. = 0`、`-~_` 与左移按位或无数字构造单字节",
      },
      {
        tex: "b = 16 \\cdot h + l, \\quad h = \\lfloor b / 16 \\rfloor \\in [0,15], \\; l = b \\bmod 16 \\in [0,15]",
        caption: "`keyword` 模式将每字节拆分为高低两个 4-bit 半字节，双射到 16 个 Ruby 保留关键字",
      },
    ],
    tips: [
      "识别特征：整段代码充满 `$.`、`$_`、`$=`, `$>`、`<<`、`|`、`-~` 且完全没有英文字母和数字的脚本通常就是 Ruby `rrencode`；若全是 Perl 保留字则是 `ppencode`。",
      "若遇到依赖旧版 Ruby 1.8 `$=`、正则匹配全局变量 `$~`/`$&` 或复杂闭包求值的野生 `rrencode` 题目，需在隔离沙箱中改写末尾输出槽（把 `eval` 改为 `puts`）安全查看，切勿直接裸跑未知载荷。",
      "本工具编码生成的 `symbol` 载荷刻意避开 Ruby 1.9+ 已废弃的 `$=` 赋值，仅用标准 `$.`、`$_`、`$>` 与下划线局部变量，同时兼容 Ruby 1.8 / 1.9 / 2.x / 3.x。",
    ],
    aka: [
      "rrencode", "Ruby 符号编码", "Ruby 无字母编码", "Ruby 保留字编码",
      "Ruby 混淆编码", "Ruby Obfuscation", "Yuichi Yoshida rrencode",
      "Ruby ppencode", "Non-alphanumeric Ruby", "Ruby Symbol Encoding",
      "Ruby Keyword Encoding", "rrencode.rb", "符号 Ruby", "CTF Ruby 编码",
    ],
  },

  shadowCipher: {
    what:
      "夏多密码（Shadow Cipher，又称曲折密码 / The Shadow's Code）出自美国作家麦克斯韦·格兰特（Maxwell Grant，本名 Walter B. Gibson）1934 年侦探中篇《死亡之链》（*The Chain of Death*），并被马丁·加德纳（Martin Gardner）收入名著《趣味密码与秘密写作》（*Codes, Ciphers and Secret Writing*）第七章。**注意区分**：本算法是 1934 年《死亡之链》的方向旋转图形密码，与科幻剧《巴比伦 5 号》中的 Shadow 外星字母表完全无关。",
    principle:
      "夏多密码以「几何基本形 + 四方位旋转指针」实现类似多表代换的视觉混淆效果：\n\n" +
      "- **6 组 × 4 方位循环表（24 字母）**：将除 `E`、`F` 外的 24 个字母按 6 种几何基本形（记作第 `1`–`6` 组）各配 4 个正交方位 $d \\in \\{0:\\uparrow,\\; 1:\\rightarrow,\\; 2:\\downarrow,\\; 3:\\leftarrow\\}$：`1={A,B,C,D}`、`2={G,H,I,J}`、`3={K,L,M,N}`、`4={O,P,Q,R}`、`5={S,T,U,V}`、`6={W,X,Y,Z}`。\n" +
      "- **2 个旋转对称不变字（`E` / `F`）**：原著中 `E` 与 `F` 对应具有四重旋转对称性的图形，无论纸张旋转 $0^\\circ / 90^\\circ / 180^\\circ / 270^\\circ$ 外观均不变，本工具分别以 `0○`/`0E`（`E`）与 `0●`/`0F`（`F`）忠实建模。\n" +
      "- **4 个方向指针控制符**：密文中任意位置可插入方向指针 `@↑`/`@1`（$0^\\circ$）、`@→`/`@2`（顺时针 $90^\\circ$）、`@↓`/`@3`（$180^\\circ$）、`@←`/`@4`（$270^\\circ$）。方向符本身不译作字母，而是立即把后续字符的旋转状态更新为 $r \\in \\mathbb{Z}_4$。\n\n" +
      "**记号诚实说明**：1934 年原著符号为手绘几何线条圆图，Unicode 中无对应码位；本工具采用结构化标准文本记号（箭头 `1↑..6←` / ASCII `1U..6L`）完整还原其 $\\mathbb{Z}_4$ 旋转代数与中途换向规则。",
    usage:
      "- 参数 `format` 选择编码输出记号：`arrow`（默认，`1↑..6←`、`0○`/`0●`、`@↑..@←`）或 `ascii`（`1U..6L`、`0E`/`0F`、`@1..@4`）；解码端同时兼容两套记号混写。\n" +
      "- 参数 `orientation` 设定初始纸张方位（`up`/`right`/`down`/`left`）；非 `up` 编码时自动在句首写入对应 `@` 方向指针，解码端遇到密文中途任意 `@` 指针均会即时切换当前旋转角 $r$。\n" +
      "- 词间空格以 `/` 分隔，支持 A–Z（自动转大写）及常见数字与标点。",
    examples: [
      {
        in: "SHADOW",
        param: "format=arrow, orientation=up",
        out: "5↑ 2→ 1↑ 1← 4↑ 6↑",
        desc: "标准正位（$0^\\circ$）箭头记号编码：`S=5↑`、`H=2→`、`A=1↑`、`D=1←`、`O=4↑`、`W=6↑`",
        run: { dir: "encode", params: { format: "arrow", orientation: "up" } },
      },
      {
        in: "1↑ @→ 1↓ @↓ 1↑ 0○ 0●",
        param: "orientation=up",
        out: "ABCEF",
        desc: "中途方向指针切换解码：`1↑`（$r=0$）→ `A`；遇 `@→`（$r=1$）后 `1↓` 逆转 $90^\\circ$ 还原 `B`；遇 `@↓`（$r=2$）后 `1↑` 逆转 $180^\\circ$ 还原 `C`；对称字 `0○`/`0●` 恒解 `E`/`F`",
        run: { dir: "decode", params: { orientation: "up" } },
      },
    ],
    formulas: [
      {
        tex: "d_{\\text{eff}} = (d + r) \\bmod 4, \\quad d = (d_{\\text{eff}} - r + 4) \\bmod 4, \\quad r \\in \\{0, 1, 2, 3\\}",
        caption: "非对称 24 字母在 4 阶循环旋转群 $\\mathbb{Z}_4$ 下的编解码方位变换",
      },
      {
        tex: "\\forall r \\in \\mathbb{Z}_4:\\quad \\rho_r(\\text{E}) = \\text{E}, \\quad \\rho_r(\\text{F}) = \\text{F}",
        caption: "对称字母 `E` 与 `F` 在任意 $90^\\circ$ 倍数旋转下保持不变",
      },
    ],
    tips: [
      "遇到 CTF 图片题里的夏多密码（圆圈+线条+钟表指针）时，先按密码表抄录为组号+方位（如 `1↑`、`@→`），再粘贴到本工具解码，即可自动追踪所有中途换向，避免手工转纸算错。",
      "切勿与《巴比伦 5 号》Shadow 外星字体、猪圈密码（Pigpen）或旗语密码混淆：夏多密码最核心的特征是密文中穿插不占明文长度的 4 种方向指针符，且 `E`/`F` 具有旋转不变性。",
      "若题目对方向指针采用相对累加旋转而非绝对朝向，只需在解码前按累计角度写明绝对指针 `@↑/@→/@↓/@←` 即可精确求值。",
    ],
    aka: [
      "夏多密码", "曲折密码", "Shadow Cipher", "The Shadow's Code",
      "Chain of Death Cipher", "死亡之链密码", "Maxwell Grant Cipher",
      "Walter Gibson Cipher", "Martin Gardner Shadow", "方向旋转密码",
      "指针图形密码", "Challinor Cipher", "Shadow Code 1934", "四方位密码",
    ],
  },

  bopomofo: {
    what:
      "台湾注音符号（Bopomofo / 注音字母，Unicode 区块 `U+3105–U+312F`、国家标准 CNS 11643）是汉语官话标准音标体系，由 37 个基本注音符号与 4 个声调符号构成。本工具同时提供**注音 ↔ 汉语拼音（ISO 7098 / GB/T 16159）**与**注音 ↔ 大千标准键位（`1qaz2wsx...` 41 键）**两种双向无损模式。",
    principle:
      "- **37 符号音系结构**：包含 21 个声母（`ㄅ`–`ㄙ`）、3 个介音（`ㄧ`、`ㄨ`、`ㄩ`）与 13 个韵母（`ㄚ`–`ㄦ`）；一声（阴平）不标调，二声 `ˊ`、三声 `ˇ`、四声 `ˋ` 记于音节末尾，轻声 `˙` 在标准排版中置于音节前（如 `˙ㄉㄜ`），键盘输入序列中常置于末尾（如 `ㄉㄜ˙`），本工具解码端自动兼容两种位置。\n" +
      "- **ISO 7098 拼音正词规则**：完整处理 `ㄓㄔㄕㄖㄗㄘㄙ` 零韵母补 `i`（`zhi..si`）、`ㄐㄑㄒ` 拼 `ㄩ` 省两点（`ju/qu/xu/jue/juan/jun` 而 `lü/nü` 保留）、零声母 `y`/`w` 改写（`ㄧ→yi`、`ㄨ→wu`、`ㄩ→yu`、`ㄩㄥ→yong`）以及缩略韵母（`ㄧㄡ→iu`、`ㄨㄟ→ui`、`ㄨㄣ→un`、`ㄨㄥ→ong`、`ㄩㄥ→iong`）。\n" +
      "- **大千标准键位双射（41 键）**：美式 QWERTY 键盘按自左向右、自上而下直行排布 37 个注音与 4 个调号键（如 `1qaz` = `ㄅㄆㄇㄈ`、`2wsx` = `ㄉㄊㄋㄌ`、`6/3/4/7` = `ˊ/ˇ/ˋ/˙`），构成一一对应双射。",
    usage:
      "- 参数 `mode` 切换模式：`pinyin`（默认，编码：拼音 → 注音；解码：注音 → 拼音）或 `daqian`（编码：大千 QWERTY 键串 → 注音；解码：注音 → 大千键串）。\n" +
      "- 参数 `toneStyle`（仅 `pinyin` 解码生效）：控制拼音输出格式为数字声调（`ni3`）、调号字母（`nǐ`）或无声调（`ni`）；编码端自动兼容数字声调、`v`/`ü` 及带调号拼音。\n" +
      "- 连续无空格注音串（如 `ㄋㄧˇㄏㄠˇ`）会自动按「轻声/声母/介音/韵母/调号」结构切分音节。",
    examples: [
      {
        in: "ni3 hao3",
        param: "mode=pinyin",
        out: "ㄋㄧˇ ㄏㄠˇ",
        desc: "汉语拼音转标准注音符号（支持数字声调、调号字母及 `v` 代 `ü`）",
        run: { dir: "encode", params: { mode: "pinyin" } },
      },
      {
        in: "ㄓㄨㄥ ㄍㄨㄛˊ",
        param: "mode=pinyin, toneStyle=diacritic",
        out: "zhōng guó",
        desc: "注音转带声调符号的 ISO 7098 汉语拼音（无调号注音默认为阴平第一声）",
        run: { dir: "decode", params: { mode: "pinyin", toneStyle: "diacritic" } },
      },
      {
        in: "ji32k7au4a83",
        param: "mode=daqian",
        out: "ㄨㄛˇㄉㄜ˙ㄇㄧˋㄇㄚˇ",
        desc: "经典大千键位盲打解密：`ji32k7au4a83` 逐键映射为「ㄨㄛˇ ㄉㄜ˙ ㄇㄧˋ ㄇㄚˇ」（我的密碼）",
        run: { dir: "encode", params: { mode: "daqian" } },
      },
    ],
    formulas: [
      {
        tex: "|\\Sigma_{\\text{Bopomofo}}| = 21_{\\text{initial}} + 3_{\\text{medial}} + 13_{\\text{final}} = 37, \\quad |K_{\\text{Daqian}}| = 37 + 4_{\\text{tone}} = 41",
        caption: "注音符号音素构成与大千标准键位 41 键一一对应集合",
      },
    ],
    tips: [
      "CTF 常见套路「忘切输入法密码」：看到看似乱码的字母数字混排（含 `; , . / -` 且夹杂 `3 4 6 7` 声调键，如 `ji32k7au4a83`、`su3cl3`、`1qaz2wsx`），立即切到 `daqian` 模式编码，立刻显现注音读音。",
      "若想把大千乱码直接还原成易读拼音，可做两步流水线：`bopomofo(encode, mode=daqian)` → `bopomofo(decode, mode=pinyin)`（例如 `su3cl3` → `ㄋㄧˇㄏㄠˇ` → `ni3 hao3`）。",
      "第一声（阴平）在大千键盘对应空格键，若原始盲打串里空格被去掉或保留，按大千模式逐键还原后再用拼音解码可快速核对每个音节边界。",
    ],
    aka: [
      "注音符号", "台湾注音", "注音字母", "Bopomofo", "Zhuyin",
      "Zhuyin Fuhao", "ㄅㄆㄇㄈ", "大千键位", "大千注音键盘",
      "Daqian Keyboard", "注音转拼音", "拼音转注音", "CNS 11643",
      "1qaz2wsx", "ji32k7au4a83", "台湾键盘密码",
    ],
  },
};
