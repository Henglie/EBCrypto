/*
 * eduImages.js — op 科普卡对照图映射（opId → 图鉴对照图）。
 *
 * 定位：图鉴（public/codeimages/）里有一批「能被本箱某个 op 自动解析」的编码对照图
 * （猪圈/培根/盲文/波利比奥斯/敲击码/ADFGX/摩斯变体…）。把这些图挂到对应 op 的
 * 科普卡，用户在解码页就能直接看到字形/坐标对照表，不必翻图鉴。
 *
 * 为什么独立成表（不塞进 eduContent 分片）：
 * eduContent 的 Object.assign 是**浅合并**，同 opId 后一个分片对象会**整个覆盖**前者。
 * 若把 image 塞进新分片，会连带覆盖掉该 op 已有的 {what/principle/examples...}。
 * 故图片映射独立维护，renderEduCard 单独查本表叠加渲染，零覆盖风险、零耦合。
 *
 * 契约：opId -> [{ src: 'public/codeimages/...', cap: '中文图注' }, ...]
 */
export default {
  "element": [
    {
      "src": "public/codeimages/periodic-table.svg",
      "cap": "118 元素周期表：原子序数、元素符号与英文名，族 1–18、周期 1–7，镧系与锕系单列。依据 IUPAC 元素表独立绘制；颜色仅区分排版区域，不含原子量。"
    }
  ],
  "dcode-extras-2026-10/d4-atomic-number": [
    {
      "src": "public/codeimages/periodic-table.svg",
      "cap": "原子序数 1–118 与元素符号对照；依据 IUPAC 元素表独立绘制，可放大查看。"
    }
  ],
  "dcode-extras-2026-10/sym-klingon": [
    {
      "src": "public/codeimages/source-symbols/extended/klingon-language-complete-table-0.png",
      "cap": "pIqaD 原始字母图（标准转写 I；本地旧接口为 i）。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/sym-kaktovik-uni": [
    {
      "src": "public/codeimages/source-symbols/extended/kaktovik-numerals-complete-table-0.png",
      "cap": "Kaktovik 0..19 原始图形对照；字形列可读，Unicode列依源站字体。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/sym-braille-gs8": [
    {
      "src": "public/codeimages/source-symbols/extended/gs8-braille-code-complete-table-0.png",
      "cap": "GS8 标准字母原表；与旧版兼容映射不同，详见正文。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/sym-altcodes": [
    {
      "src": "public/codeimages/source-symbols/extended/alt-codes-converter-table-0.png",
      "cap": "原站图形控制字符表（CP850低位）；本地CP437高位不由此表覆盖。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-albhed": [
    {
      "src": "public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-0.png",
      "cap": "Al Bhed 原始大/小写字形；本地输出拉丁替换文字。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-1.png",
      "cap": "Al Bhed 原始大/小写字形；本地输出拉丁替换文字。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-code-claw": [
    {
      "src": "public/codeimages/source-symbols/extended/code-griffe-gregor-complete-table-0.png",
      "cap": "Gregor 传输树原表；爪之密码字母替换在此表示之前执行。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-rank-anchor": [
    {
      "src": "public/codeimages/source-symbols/extended/code-k7-cassette-complete-table-0.png",
      "cap": "K7 原站字母秩表；适用于 anchor=K,value=7,scheme=cyclic。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-greek-rank": [
    {
      "src": "public/codeimages/source-symbols/extended/rang-alphabet-grec-complete-table-0.png",
      "cap": "希腊字母1..24原站序号表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-cv-rank": [
    {
      "src": "public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-0.png",
      "cap": "辅音/元音原站序号表；Y归入元音是此表约定。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-1.png",
      "cap": "辅音/元音原站序号表；Y归入元音是此表约定。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-prime-subst": [
    {
      "src": "public/codeimages/source-symbols/extended/substitution-nombres-premiers-complete-table-0.png",
      "cap": "前26个素数与A..Z原站对照。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-mirror-digits": [
    {
      "src": "public/codeimages/source-symbols/extended/chiffres-miroir-complete-table-0.png",
      "cap": "真正镜像数字的左右拼合原图；不等同本地旧数字互换。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-tomtom": [
    {
      "src": "public/codeimages/source-symbols/extended/code-tom-tom-complete-table-0.png",
      "cap": "Hayden Tom-Tom 原站斜杠字母表；应保留分隔。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-naknak": [
    {
      "src": "public/codeimages/source-symbols/extended/code-nak-nak-complete-table-0.png",
      "cap": "Nak-Nak 原站16项半字节表；大小写与标点有意义。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-scream": [
    {
      "src": "public/codeimages/source-symbols/extended/code-cris-xkcd-complete-table-0.png",
      "cap": "Scream 原站变音符A字母表；多码位构成一个符号。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-mac-option": [
    {
      "src": "public/codeimages/source-symbols/extended/code-touche-option-mac-complete-table-0.png",
      "cap": "Option 原站93对字符表；四组大小写共享结果。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-tictactoe": [
    {
      "src": "public/codeimages/source-symbols/extended/tic-tac-toe-source-table-0.png",
      "cap": "Tic-Tac-Toe 原站26格位图符；第27空格未设字母。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/sym-pigpen": [
    {
      "src": "public/codeimages/source-symbols/pigpen/source-alphabet.png",
      "cap": "Pigpen 经典原表；旧扩展 W..Z 的 V 袋并非本图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/pigpen-cipher-pigpen-construction.png",
      "cap": "Pigpen 经典双井字格与双 X 格构造图；仅供参考标准格形。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d3-letterboxed": [
    {
      "src": "public/codeimages/source-games/letterboxed-source-layout.png",
      "cap": "Letter Boxed 四边字母排布示例；本地已提供可交互四边棋盘与四边输入框。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d3-card": [
    {
      "src": "public/codeimages/source-games/cards-source-figures.png",
      "cap": "dCode.fr 原站十二张法式人物牌与人物名表截图，保留法文与真实牌图，未重绘。人物身份是传统约定，不适用于所有牌式；CC-BY（未注明版本）。"
    }
  ],
  "dcode-extras-2026-10/e3-fillapix": [
    {
      "src": "public/codeimages/source-games/fillapix-source-example.png",
      "cap": "dCode.fr 原站截图：Fill-A-Pix 3×3线索及解，计数包含中心。原图未重绘；CC-BY（原页未注明版本）。"
    }
  ],
  "dcode-extras-2026-10/e3-tectonic": [
    {
      "src": "public/codeimages/source-games/tectonic-source-example.png",
      "cap": "Tectonic 区域与数字边界示例（对应 rule=standard 标准规则；另提供 rule=nonconsecutive 显式附加模式）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/game-set": [
    {
      "src": "public/codeimages/source-games/set-rule-examples.png",
      "cap": "SET 牌规则示例：上组三牌构成 SET，下组不构成（本地通过 12 个牌位输入四字符牌码如 1RSS）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/game-kakuro": [
    {
      "src": "public/codeimages/source-games/kakuro-two-digit-sums.png",
      "cap": "dCode.fr 原站两数字组合表；这是局部数字段参考，不是完整 Kakuro 棋盘。原表未重绘；CC-BY（原页未注明版本）。"
    }
  ],
  "dancingMen": [
    {
      "src": "public/codeimages/source-symbols/dancing-men/source-alphabet.png",
      "cap": "跳舞小人补全字母表（原站截图）；dCode.fr · CC-BY，原网页表格截图，未重绘。"
    }
  ],
  "bacon": [
    {
      "src": "public/codeimages/bacon.png",
      "cap": "培根密码 A/B 五位字母对照表"
    }
  ],
  "braille": [
    {
      "src": "public/codeimages/braille.png",
      "cap": "盲文 6 点位 ↔ 字母对照表"
    },
    {
      "src": "public/codeimages/source-dcode-edu/alphabet-braille-braille.png",
      "cap": "盲文 6 点位字母、数字符号（⠼）与标点原站对照图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "color": [
    {
      "src": "public/codeimages/color.webp",
      "cap": "颜色编码对照"
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-image-color-venn-diagram.png",
      "cap": "RGB 加色混色与 CMY 减色混色维恩图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dna": [
    {
      "src": "public/codeimages/dna.webp",
      "cap": "DNA 碱基密码子 ↔ 字母对照表"
    }
  ],
  "pigpen": [
    {
      "src": "public/codeimages/source-symbols/pigpen/source-alphabet.png",
      "cap": "猪圈经典字母表（原站截图）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/pigpen-cipher-pigpen-construction.png",
      "cap": "猪圈密码两组 3×3 井字格与两组 X 格构造示意（点位区分同位字母）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "semaphore": [
    {
      "src": "public/codeimages/source-symbols/semaphore/source-alphabet.png",
      "cap": "旗语正面字母表（原站截图）；dCode.fr · CC-BY，原网页表格截图，未重绘。"
    }
  ],
  "polybius": [
    {
      "src": "public/codeimages/polybius.svg",
      "cap": "波利比奥斯 5×5 方阵（字母→行列坐标）"
    }
  ],
  "adfgx": [
    {
      "src": "public/codeimages/adfgx.svg",
      "cap": "ADFGX 5×5 密码表（字母→双码 A/D/F/G/X）"
    }
  ],
  "adfgvx": [
    {
      "src": "public/codeimages/adfgvx.svg",
      "cap": "ADFGVX 6×6 密码表（26 字母+10 数字→双码 A/D/F/G/V/X）"
    }
  ],
  "tapCode": [
    {
      "src": "public/codeimages/tapcode.svg",
      "cap": "敲击码 5×5 表（行敲击·停顿·列敲击）"
    }
  ],
  "morse": [
    {
      "src": "public/codeimages/morseircle.webp",
      "cap": "圆形摩尔斯对照盘"
    },
    {
      "src": "public/codeimages/morsemountain.webp",
      "cap": "山形摩尔斯对照图"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-morse.png",
      "cap": "国际摩尔斯电码完整字母与数字点划对照表。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-tree-dot.png",
      "cap": "摩尔斯解码二叉树（点 · 优先分支，根接 E 支）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-tree-dash.png",
      "cap": "摩尔斯解码二叉树（划 − 优先分支，根接 T 支）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-morse-montagne.png",
      "cap": "山形摩尔斯（高低折线峰）字母对照图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "americanMorse": [
    {
      "src": "public/codeimages/american-morse.svg",
      "cap": "美式摩斯码对照表（.点 -划 _长划，码内空格=内部间隔）"
    }
  ],
  "morseRhythm": [
    {
      "src": "public/codeimages/morse-rhythm.svg",
      "cap": "摩斯点划符号变体规范化对照（·−↔.-）"
    }
  ],
  "wabun": [
    {
      "src": "public/codeimages/wabun.svg",
      "cap": "和文摩尔斯标准表（片假名/记号 ↔ 点划）"
    }
  ],
  "futhark": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/futhark-elder-table.png",
      "cap": "古弗萨克（Elder Futhark，24 符）原站卢恩字母表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/futhark-younger-table.png",
      "cap": "新弗萨克（Younger Futhark，16 符）原站卢恩字母表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "countingRods": [
    {
      "src": "public/codeimages/counting-rods.svg",
      "cap": "算筹纵横两式对照（一纵十横：个位纵式、十位横式）"
    }
  ],
  "alienAlphabet": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/alien-futurama1-table.png",
      "cap": "Futurama 外星字母表 1（AL1）原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/alien-futurama2-table.png",
      "cap": "Futurama 外星字母表 2（AL2）原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "chuckUnary": [
    {
      "src": "public/codeimages/chuck-unary.svg",
      "cap": "Chuck Norris 一元码规则图（位流→游程→0/00 组）"
    }
  ],
  "cardanGrille": [
    {
      "src": "public/codeimages/cardan-grille.svg",
      "cap": "卡丹格掩模原理（X 实格 _ 孔，孔位取字）"
    }
  ],
  "tadpole": [
    {
      "src": "public/codeimages/tadpole.svg",
      "cap": "蝌蚪文 16 符 ↔ 十六进制 nibble 对照表"
    }
  ],
  "wingdings": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/wingdings-table.png",
      "cap": "Wingdings 字体原站字符对照表（A–Z、a–z、0–9）。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/zapf-dingbats-table.png",
      "cap": "ITC Zapf Dingbats 原站字符对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "baudot": [
    {
      "src": "public/codeimages/baudot.svg",
      "cap": "博多码对照表（ITA2/ITA1 字母+数字，5 位码）"
    }
  ],
  "decabit": [
    {
      "src": "public/codeimages/decabit.svg",
      "cap": "Decabit 脉冲码表（值 0-126 ↔ 10 位 +/− 串）"
    }
  ],
  "pollux": [
    {
      "src": "public/codeimages/pollux.svg",
      "cap": "Pollux 密码符号映射（点/划/分隔 三组符号集）"
    }
  ],
  "morbit": [
    {
      "src": "public/codeimages/morbit.svg",
      "cap": "Morbit 密码符号对 ↔ 数字对照（9 字符密钥定秩）"
    }
  ],
  "straddleCheckerboard": [
    {
      "src": "public/codeimages/straddle-checkerboard.svg",
      "cap": "跨棋盘密码 3×10 棋盘（首行 8 高频字母 + 两空列前缀）"
    }
  ],
  "dcode-extras-2026-10/num-kaktovik": [
    {
      "src": "public/codeimages/source-symbols/extended/kaktovik-numerals-complete-table-0.png",
      "cap": "Kaktovik 0..19 原始图形对照；结构式文本载体为 [上笔数/下笔数]。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/num-sevenseg": [
    {
      "src": "public/codeimages/source-symbols/7-segments/7-segment.png",
      "cap": "七段数码管 a–g 段位定义原图。dCode.fr · CC-BY（未注明版本），原图未重绘。"
    }
  ],
  "scoutStick": [
    {
      "src": "public/codeimages/source-symbols/scout-stick/classic-chart.png",
      "cap": "原图：dCode.fr · CC-BY · Code Chinois 经典图"
    },
    {
      "src": "public/codeimages/source-symbols/scout-stick/samurai-chart.png",
      "cap": "原图：dCode.fr · CC-BY · Samurai 变体原图（含大小写书写形）"
    }
  ],
  "dcode-extras-2026-10/d3-wordfind": [
    {
      "src": "public/codeimages/source-dcode-edu/solveur-word-bites-game-pigeon-word-bites.jpg",
      "cap": "GamePigeon Word Bites 字母块拼词示例（横块、竖块与单字母块）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d3-calcspell": [
    {
      "src": "public/codeimages/source-dcode-edu/ecriture-beghilos-376006.png",
      "cap": "BEGHILOS 计算器倒置拼字示例：376006 倒看呈 GOOGLE。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "vigenere": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "维吉尼亚 26×26 方阵（Tabula Recta：行与列交叉查得密文字母）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "slidefair": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "Slidefair 使用的 26×26 维吉尼亚方阵（双字母对角矩形查表）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-rozier": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "Rozier 密码使用的 26×26 维吉尼亚方阵（沿明文列下行至密钥字 K_i、横移至 K_{i+1} 后上溯读密文）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "trithemius": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-tritheme-trithemius-grid.png",
      "cap": "Trithemius 渐进移位方阵（顶部明文列与右侧字母序号行交叉读取密文）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "turningGrille": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-grille-tournante-grille-8x8-fill-pattern.png",
      "cap": "8×8 转动格栅（Fleissner 格栅）四象限旋转轨道开孔排布图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "t9Phone": [
    {
      "src": "public/codeimages/source-dcode-edu/code-t9-keypad.png",
      "cap": "标准手机 3×4 九宫格键盘字母布局（2=ABC … 9=WXYZ）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "keyword9": [
    {
      "src": "public/codeimages/source-dcode-edu/code-t9-keypad.png",
      "cap": "九宫格数字键盘字母映射参考图（2=ABC … 9=WXYZ）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "alberti": [
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-caesar-disk.png",
      "cap": "双圈密码盘示例（外圈明文、内圈旋转移位对齐，如 DISK → FKUM）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-empty-disk.png",
      "cap": "可打印填字空白双环密码盘模板（26 格内外圈）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "caesar": [
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-caesar-disk.png",
      "cap": "凯撒移位双环密码盘示例（对齐偏移 +2：DISK → FKUM）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-cadran": [
    {
      "src": "public/codeimages/source-dcode-edu/cadran-chiffrant-armee-mexicaine-wheel.png",
      "cap": "墨西哥军密码盘五圈同心转盘原图（外环 A–Z 与四圈两位数字 01–26、27–52、53–78、79–00）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "occult": [
    {
      "src": "public/codeimages/source-dcode-edu/alphabet-celestial-celestial-page.png",
      "cap": "阿格里帕《神秘哲学》卷三 p.439 天使字母（Celestial）原书木刻版画。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/alphabet-malachim-malachim-page.png",
      "cap": "阿格里帕《神秘哲学》卷三 p.440 玛拉基姆字母（Malachim）原书版画。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/num-bibi": [
    {
      "src": "public/codeimages/source-dcode-edu/code-bibi-binaire-notation.jpg",
      "cap": "Boby Lapointe 1968 年原版 Bibi-binaire 16 个半字节字形表（原版音节 HO..DI 与本工具 BA..FO 映射不同，详见说明）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/num-cistercian": [
    {
      "src": "public/codeimages/source-dcode-edu/nombres-cisterciens-cistercian-3579.png",
      "cap": "熙笃会数字 3579 四象限组合示例（千位左下 3、百位右下 5、十位左上 7、个位右上 9）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/nombres-cisterciens-cistercian-5555.png",
      "cap": "熙笃会数字 5555 四象限对称示例（展示单数字 5 在四象限的镜像/旋转形态）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "huffmanCodec": [
    {
      "src": "public/codeimages/source-dcode-edu/codage-huffman-compression-huffman-tree-dcodemoi.png",
      "cap": "哈夫曼编码树构建示例（字符串 DCODEMOI，高频字符 D/O 获短码 00/01）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "barcodeGen": [
    {
      "src": "public/codeimages/source-dcode-edu/code-barres-dcode.png",
      "cap": "一维条形码编码示例（黑白条纹宽度编码字符及校验和）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-barres-aztec-aztec.png",
      "cap": "Aztec 二维矩阵码示例（中心回字形靶标定位）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-barcode1d": [
    {
      "src": "public/codeimages/source-dcode-edu/code-barres-planet-planet.png",
      "cap": "USPS PLANET 邮政条码结构示意（以半高/全高竖条编码数字与校验位）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "qrGen": [
    {
      "src": "public/codeimages/source-dcode-edu/code-qr-qr-code.png",
      "cap": "QR 二维码结构示例（ISO/IEC 18004 三角回字形定位符）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "imageBasic": [
    {
      "src": "public/codeimages/source-dcode-edu/canaux-image-color-venn-diagram.png",
      "cap": "RGB 与 CMY 颜色通道合成原理维恩图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-rvb-red.png",
      "cap": "RGB 红色通道分离灰度强度示例。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-rvb-green.png",
      "cap": "RGB 绿色通道分离灰度强度示例。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-rvb-blue.png",
      "cap": "RGB 蓝色通道分离灰度强度示例。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "exifExtract": [
    {
      "src": "public/codeimages/source-dcode-edu/donnees-exif-exif.jpg",
      "cap": "嵌入 EXIF UserComment 元数据的 JPEG 示例图像。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "imageGray": [
    {
      "src": "public/codeimages/source-dcode-edu/image-niveaux-gris-gray-scale-256.png",
      "cap": "256 级灰度阶梯（0 黑到 255 白的 8-bit 亮度梯度）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "imageThumb": [
    {
      "src": "public/codeimages/source-dcode-edu/miniature-exif-dcode-exif-thumbnail.jpg",
      "cap": "EXIF 缩略图隐藏示例：主图内嵌不同于主画面内容的缩略图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-mirror-text": [
    {
      "src": "public/codeimages/source-dcode-edu/ecriture-speculaire-miroir-mirror.png",
      "cap": "镜像书写（垂直轴对称反射）视觉效果示意。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/ecriture-speculaire-miroir-edocd.png",
      "cap": "垂直镜面翻转单词示例（dCode 左右镜像效果）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/e1-azimuth": [
    {
      "src": "public/codeimages/source-dcode-edu/azimut-azimuth.png",
      "cap": "方位角（Azimuth）测量示意：自正北 0° 起顺时针计量至 360°。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/e1-antipodal": [
    {
      "src": "public/codeimages/antipodal-coordinates.svg",
      "cap": "对跖点球面坐标关系示意：两点位于同一直径两端，纬度取反、经度平移 180° 并归一化。仅表示几何关系，不绘制海岸线、国家或地区边界。"
    }
  ],
  "geoPlusCode": [
    {
      "src": "public/codeimages/olc-base-grid.svg",
      "cap": "Plus Code / OLC 完整 18×9 基础经纬编码网格，每格 20°×20°；首字符表示纬度，次字符表示经度。依据 Open Location Code 定义制作的字符映射参考图，不含国家或地区边界。"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-open-location-open-location-grid.png",
      "cap": "Plus Code 逐级 20×20 细分与末级 4×5 精化网格示意。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-permutations": [
    {
      "src": "public/codeimages/source-dcode-edu/generateur-permutations-permutation-tree.png",
      "cap": "全排列递归枚举树示意图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-function": [
    {
      "src": "public/codeimages/source-dcode-edu/periode-fonction-function-period.png",
      "cap": "周期函数 f(x+T)=f(x) 波形周期示意。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-line": [
    {
      "src": "public/codeimages/source-dcode-edu/calcul-pente-slope.png",
      "cap": "直线斜率 / 坡度直角三角形参数示意（水平距离、垂直高度与角度）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-koch": [
    {
      "src": "public/codeimages/source-dcode-edu/flocon-koch-kock-flake-1-2-3.png",
      "cap": "科赫雪花（Koch Snowflake）第 1、2、3 步分形迭代示意。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-triangle": [
    {
      "src": "public/codeimages/source-dcode-edu/inconnues-triangle-triangle.png",
      "cap": "三角形边角命名约定图（三边 a,b,c 与对应内角 A,B,C）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-pick": [
    {
      "src": "public/codeimages/source-dcode-edu/theoreme-de-pick-example.png",
      "cap": "皮克定理（Pick's Theorem）格点多边形内点 i 与边界点 b 计数示例。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-matrix": [
    {
      "src": "public/codeimages/source-dcode-edu/determinant-matrice-sarrus.png",
      "cap": "3×3 矩阵行列式萨吕斯法则（Rule of Sarrus）对角线乘积示意。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-percent": [
    {
      "src": "public/codeimages/source-dcode-edu/precision-rappel-precision-recall.png",
      "cap": "二分类精确率（Precision）与召回率（Recall）TP/FP/TN/FN 关系图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "zodiac": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/zodiac-z408-table.png",
      "cap": "十二宫杀手密码（Z408 / Z340）73 符号与译文原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "clockCipher": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/clock-cipher-example.png",
      "cap": "时钟密码（Clock Cipher）钟面指针原站示例图（刻度与本工具 5 分钟间隔约定存在差异，详见正文）。dCode.fr · CC-BY（未注明版本），原网页截图，未重绘。"
    }
  ],
  "hieroglyphs": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/hieroglyphs-mdc-table.png",
      "cap": "埃及象形文字 Manuel de Codage 单音符原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/num-tally": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/unary-tally-example.png",
      "cap": "计数划痕（Tally Marks / 一元计数）五笔斜划分组原站示例（8 = 5 + 3）。dCode.fr · CC-BY（未注明版本），原网页截图，未重绘。"
    }
  ],
  "egyptianNumerals": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/egyptian-numerals-table.png",
      "cap": "古埃及十进制累加数字（1 至 1,000,000）原站象形符号表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/e1-webdings": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/webdings-table.png",
      "cap": "Webdings 字体原站字符对照表（A–Z、a–z、0–9）。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "astroSymbols": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/astro-planets-table.png",
      "cap": "天文学与太阳系行星/天体符号原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/astro-zodiac-table.png",
      "cap": "黄道十二宫与天文扩展符号原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-spiral": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/spiral-directions.png",
      "cap": "螺旋换位（Spiral Cipher）16 种起止角与内外旋向原站图标表。dCode.fr · CC-BY（未注明版本），原网页截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-route-path": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/route-path-directions.png",
      "cap": "路径换位（Route Cipher）16 种行列往返遍历轨迹原站图标表。dCode.fr · CC-BY（未注明版本），原网页截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/e2-shapes": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/shapes-2d-polygons-table.png",
      "cap": "二维正多边形名称与图形原站对照表（3 边至多边形）。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/shapes-3d-polyhedra-table.png",
      "cap": "三维多面体名称与图形原站对照表（4 面至 20 面体）。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-tarot": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/tarot-major-arcana-table.png",
      "cap": "塔罗牌 22 张大阿卡纳（Major Arcana）原站牌面与法文名对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-money": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/money-euro-banknotes-table.png",
      "cap": "欧元纸币（第一版与欧罗巴版 5–500 欧元正反面）原站对照图。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-expression": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/d2-expression-exp.png",
      "cap": "指数函数 exp(x) 曲线示意图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/d2-expression-log.png",
      "cap": "对数函数 log(x) 曲线示意图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-special": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/d2-special-dawson.png",
      "cap": "道森积分函数（Dawson Function）波形曲线原图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "sga": [
    {
      "src": "public/codeimages/galactic.webp",
      "cap": "标准银河字母（Standard Galactic Alphabet / 我的世界附魔台文字）A–Z 对照表。"
    },
    {
      "src": "public/codeimages/source-symbols/dcode-charts/sga-dcode-example.png",
      "cap": "标准银河字母原站字形示例。dCode.fr · CC-BY（未注明版本），原网页截图，未重绘。"
    }
  ],
  "dcode-extras-2026-10/num-ogham": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/ogham-table.png",
      "cap": "欧甘文（Ogham）四组（Aicmí）20 字母与补充符原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/ogham.webp",
      "cap": "欧甘文竖排/横排刻痕对照图。"
    }
  ],
  "quadoo": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/quadoo-table.png",
      "cap": "Quadoo 字母（A–Z 与 0–9 折线轨迹）原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/quadoo.webp",
      "cap": "Quadoo 字母对照图。"
    }
  ],
  "marineFlags": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/maritime-flags-letters-table.png",
      "cap": "国际海事信号旗（ICS）A–Z 26 面字母旗原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/flags.png",
      "cap": "国际海事信号旗完整彩图对照。"
    }
  ],
  "babylonianNumerals": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/babylonian-numerals-table.png",
      "cap": "古巴比伦六十进制楔形数字（1–59）原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/babylonian.webp",
      "cap": "古巴比伦楔形数字对照图。"
    }
  ],
  "mayaNumerals": [
    {
      "src": "public/codeimages/source-symbols/dcode-charts/maya-numerals-table.png",
      "cap": "玛雅二十进制点划数字（0–19 贝壳/圆点/横杠）原站对照表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"
    },
    {
      "src": "public/codeimages/mayan.webp",
      "cap": "玛雅数字点划对照图。"
    }
  ],
  "autokey": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "标准 Tabula Recta 多表查表网格（Autokey 以「关键词 + 明文」作为行密钥查表）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "beaufort": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "Tabula Recta 查表网格（Beaufort 自反查法：定位明文列，纵向找到密钥字母，读取同行首字母即密文）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "beaufortVariant": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "Tabula Recta 查表网格（变体 Beaufort 加密等价维吉尼亚反向查表：在密钥行找明文，读对应列首字母）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "colorInfo": [
    {
      "src": "public/codeimages/source-dcode-edu/canaux-image-color-venn-diagram.png",
      "cap": "RGB 加色与 CMY 减色色彩空间混色原理维恩图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "gronsfeld": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "标准 Tabula Recta 多表网格（Gronsfeld 仅使用前 10 行 A–J，对应数字密钥位移 0–9）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "rot13": [
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-caesar-disk.png",
      "cap": "双环循环密码盘示意图（图示为位移 2；将内盘旋转半圈即位移 13 时，外盘 A–M 与内盘 N–Z 严格互逆，即 ROT13）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "rotSpecial": [
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-caesar-disk.png",
      "cap": "双环循环密码盘示意图（图示为位移 +2，内盘转 N 格即得通用 ROT-N 字母循环移位）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d1-progressive-caesar": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-tritheme-trithemius-grid.png",
      "cap": "Trithemius 递进移位方阵（26 行依次递增 1 位，对应 start=0, step=1 递进移位密码）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d2-color": [
    {
      "src": "public/codeimages/source-dcode-edu/canaux-image-color-venn-diagram.png",
      "cap": "RGB 加色与 CMY 减色色彩空间混色原理维恩图（对应 RGB / #RRGGBB / 24 位颜色整数编码）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-confusion": [
    {
      "src": "public/codeimages/source-dcode-edu/precision-rappel-precision-recall.png",
      "cap": "二分类混淆矩阵四区（TP/FP/FN/TN）与精确率（Precision）、召回率（Recall）几何直观关系图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/d4-precision-recall": [
    {
      "src": "public/codeimages/source-dcode-edu/precision-rappel-precision-recall.png",
      "cap": "精确率（Precision = TP/(TP+FP)）与召回率/敏感度（Recall = TP/(TP+FN)）样本集合关系示意图。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/e1-compass-route": [
    {
      "src": "public/codeimages/source-dcode-edu/azimut-azimuth.png",
      "cap": "以正北 0° 起算顺时针量测的方位角示意图（用于对照罗盘路径终点输出方位角）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/e2-fillapix": [
    {
      "src": "public/codeimages/source-games/fillapix-source-example.png",
      "cap": "Fill-a-Pix 3×3 含中心邻域线索示例图（注意本满格算子要求每格填 0–9；含空白线索的稀疏盘面请用 e3-fillapix）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/e3-kakuro": [
    {
      "src": "public/codeimages/source-games/kakuro-two-digit-sums.png",
      "cap": "Kakuro 两格不重复数字和（3–17）速查对照表（唯一分解组合如 3={1,2}、4={1,3}、16={7,9}、17={8,9}）。dCode.fr · CC-BY（未注明版本），原站图未重绘。"
    }
  ],
  "dcode-extras-2026-10/sym-hexagram": [
    {
      "src": "public/codeimages/iching.webp",
      "cap": "《周易》六十四卦文王卦序总表（第 1 卦乾 ䷀ 至第 64 卦未济 ䷿，对应 Unicode U+4DC0..U+4DFF；区别于邵雍先天二进制卦序）。"
    }
  ],
  "kenny": [
    {
      "src": "public/codeimages/kenny.webp",
      "cap": "Kenny 语 26 字母三连音对照表（A=mmm 至 Z=ffp；不含本工具默认作空格的 fff）。"
    }
  ]
};
