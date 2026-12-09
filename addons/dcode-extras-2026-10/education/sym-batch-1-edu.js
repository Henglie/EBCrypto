// Bilingual Markdown + KaTeX EDU cards for Pictorial Alphabets Batch 1 (20 entries).
// Pure data module; zero DOM, network, or external dependencies.

const ex = (input, output, params = {}, dir = "encode") => ({
  in: input,
  out: output,
  run: { dir, params, match: "exact" },
});

function card({ zh, en, examples, formulasZh, formulasEn, akaZh, akaEn }) {
  return {
    zh: {
      what: zh.what,
      principle: zh.principle,
      usage: zh.usage,
      tips: zh.tips,
      examples,
      formulas: formulasZh,
      aka: akaZh,
    },
    en: {
      what: en.what,
      principle: en.principle,
      usage: en.usage,
      tips: en.tips,
      examples,
      formulas: formulasEn,
      aka: akaEn,
    },
  };
}

export default {
  "sym-alternian": card({
    zh: {
      what: "Alternian（阿特尼亚字母表）是网络漫画《Homestuck》及其衍生游戏《Hiveswap》中巨魔（Troll）文明使用的两套虚构文字。早期连载（2009–2016）直接将《上古卷轴》魔族文（Daedric）整体旋转 $180^\\circ$ 倒置作为巨魔文字；2017 年起《Hiveswap》为规避版权而改用全新原创棱角字形。",
      principle: "本算子严格区分大小写以保留两代文字，共覆盖 $26 + 26 = 52$ 个未重绘原始位图：大写 `A–Z` 对应旧版 Homestuck 倒置魔族文，小写 `a–z` 对应新版 Hiveswap 原创阿特尼亚文。\n\n**网页载体说明**：Alternian 并无官方 Unicode 码位；文本框中的 `[A]..[Z]` 与 `[a]..[z]` 仅为兼容线性文本载体，用于复制、配方链传递与无损往返，不等同于原始字形本身。点选图片键盘或查看编码输出条即可直接呈现并导出原始位图。",
      usage: "无参数。编码区分大小写：全大写输出旧版 Homestuck 字形，全小写输出新版 Hiveswap 字形，允许混排并保留空格与换行；数字和标点会显式报错。解码支持点击原图键盘或粘贴方括号载体串。\n\n```text\n旧版编码: HOMESTUCK -> [H][O][M][E][S][T][U][C][K]\n新版编码: hiveswap  -> [h][i][v][e][s][w][a][p]\n解码还原: [T][R][O][L][L] -> TROLL\n```",
      tips: [
        "识别技巧：若字符形似倒立的魔族文（上下翻转 $180^\\circ$），请选旧版大写区 `A–Z`；若笔画尖锐不规则偏外星符文风，请选新版小写区 `a–z`。",
        "固定单表字符替换保留英文字母频率，仅具视觉风格化作用，不提供现代密码学保密性。",
      ],
    },
    en: {
      what: "The Alternian alphabet refers to two fictional scripts used by Trolls in the webcomic *Homestuck* and its spinoff game *Hiveswap*. Classic *Homestuck* (2009–2016) inverted the Daedric alphabet from *The Elder Scrolls* by $180^\\circ$; starting in 2017, *Hiveswap* introduced an original angular script to avoid copyright issues.",
      principle: "This codec is case-sensitive to preserve both scripts across all $26 + 26 = 52$ unredrawn source bitmaps: uppercase `A–Z` maps to the classic *Homestuck* inverted-Daedric set, while lowercase `a–z` maps to the newer *Hiveswap* set.\n\n**Web representation note**: Alternian has no official Unicode block. Bracketed tokens `[A]..[Z]` and `[a]..[z]` act strictly as an explicit text carrier for copying, chaining, and lossless round-trips, distinct from the original bitmap glyphs displayed in the visual keyboard and pictorial output strip.",
      usage: "No parameters. Encoding is case-sensitive (uppercase selects classic glyphs, lowercase selects *Hiveswap* glyphs) and preserves spaces and newlines while rejecting digits or punctuation. Decoding accepts visual-keyboard selections or bracketed carrier strings.\n\n```text\nClassic encode: HOMESTUCK -> [H][O][M][E][S][T][U][C][K]\nNew encode:     hiveswap  -> [h][i][v][e][s][w][a][p]\nDecode:         [T][R][O][L][L] -> TROLL\n```",
      tips: [
        "Visual distinction: upside-down Daedric shapes belong to classic `A–Z`; sharper, irregular alien-rune strokes belong to *Hiveswap* `a–z`.",
        "This is a fixed monoalphabetic visual script rather than a keyed cryptographic cipher.",
      ],
    },
    examples: [
      ex("HOMESTUCK", "[H][O][M][E][S][T][U][C][K]"),
      ex("hiveswap", "[h][i][v][e][s][w][a][p]"),
      ex("[T][R][O][L][L]", "TROLL", {}, "decode"),
      ex("[a][l][t][e][r][n][i][a]", "alternia", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Alternian}}| = |\\{A..Z\\}| + |\\{a..z\\}| = 26 + 26 = 52", caption: "两代阿特尼亚字母表合计 52 个区分大小写字形" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Alternian}}| = |\\{A..Z\\}| + |\\{a..z\\}| = 26 + 26 = 52", caption: "Combined 52 case-sensitive glyphs across both Alternian eras" },
    ],
    akaZh: ["Alternian", "Alternian 字母表", "阿特尼亚文", "阿特尼亚字母", "Homestuck 字母", "Hiveswap 字母", "巨魔文字", "倒置魔族文", "Alphabet Alternien", "Troll script", "Daedric inverted", "Homestuck glyphs", "sym-alternian"],
    akaEn: ["Alternian alphabet", "Alternian script", "Homestuck alphabet", "Hiveswap alphabet", "Troll alphabet", "Troll script", "Inverted Daedric", "Alternia runes", "Alphabet Alternien", "Homestuck cipher", "Alternian glyphs", "Alternian decoder", "sym-alternian"],
  }),

  "sym-amphibia": card({
    zh: {
      what: "Amphibia 字母表（新托邦蛙文，Frog Runes）是迪士尼动画剧集《奇幻沼泽》（*Amphibia*）世界观中的虚构替换字母表，广泛出现于新托邦（Newtopia）的石碑、书籍与古迹中；最终集《The Hardest Thing》尾声中斯普里格（Sprig）研读的文献里展示了官方对照表。",
      principle: "该系统并非独立自然语言，而是对 26 个拉丁字母 `A–Z` 的固定单表图形替换（共 $|\\Sigma| = 26$ 符），字形圆润且多由分离的弧线、短竖与圆点组成。剧集画面中偶尔存在拼写错误或字母颠倒，解码真实截图时需结合英文上下文核对。\n\n**网页载体说明**：蛙文无 Unicode 编码；文本框中的 `[A]..[Z]` 是显式兼容载体，原图键盘与视觉输出条则直接展示未重绘原始位图。",
      usage: "无参数。编码不区分大小写（统一映射至大写 `A–Z`），保留空格与换行；数字与标点会显式报错。解码可用原图键盘点选或输入 `[A]..[Z]` 载体串。\n\n```text\n编码: AMPHIBIA -> [A][M][P][H][I][B][I][A]\n解码: [N][E][W][T][O][P][I][A] -> NEWTOPIA\n```",
      tips: [
        "仅覆盖 26 个英文字母，不含数字 `0–9` 或标点符号；题目若含多词，请用空格分隔。",
        "原剧动画背景铭文常出现官方制作笔误（如个别字母错拼），遇到疑似拼写偏差时可人工复核字形。",
      ],
    },
    en: {
      what: "The Amphibia alphabet (Newtopian frog runes) is a fictional substitution script featured throughout Disney's animated series *Amphibia*, especially on monuments and books in Newtopia. A decoding table appears among Sprig's notes in the series finale epilogue, *The Hardest Thing*.",
      principle: "Rather than a separate constructed language, the script is a fixed monoalphabetic substitution for the 26 Latin letters `A–Z` ($|\\Sigma| = 26$), characterized by rounded multi-stroke shapes with dots and short dashes. On-screen inscriptions in the show occasionally contain spelling typos.\n\n**Web representation note**: Amphibia runes have no Unicode allocation. Bracketed tokens `[A]..[Z]` provide a lossless text carrier while the visual keyboard and pictorial output strip render the unredrawn source PNGs.",
      usage: "No parameters. Encoding is case-insensitive (`a–z` normalizes to `A–Z`), preserves spaces and newlines, and rejects digits or punctuation. Decoding accepts visual clicks or `[A]..[Z]` tokens.\n\n```text\nEncode: AMPHIBIA -> [A][M][P][H][I][B][I][A]\nDecode: [N][E][W][T][O][P][I][A] -> NEWTOPIA\n```",
      tips: [
        "Only `A–Z` is supported; digits `0–9` and punctuation are outside the glyph table.",
        "If a screenshot from the series decodes to a slightly misspelled English word, double-check individual glyphs—on-screen typos occur in several episodes.",
      ],
    },
    examples: [
      ex("AMPHIBIA", "[A][M][P][H][I][B][I][A]"),
      ex("[N][E][W][T][O][P][I][A]", "NEWTOPIA", {}, "decode"),
    ],
    formulasZh: [
      { tex: "E: \\{A,\\dots,Z\\} \\xrightarrow{\\sim} \\Sigma_{\\text{Amphibia}},\\qquad |\\Sigma_{\\text{Amphibia}}| = 26", caption: "Amphibia 26 字母一一替换映射" },
    ],
    formulasEn: [
      { tex: "E: \\{A,\\dots,Z\\} \\xrightarrow{\\sim} \\Sigma_{\\text{Amphibia}},\\qquad |\\Sigma_{\\text{Amphibia}}| = 26", caption: "Bijective 26-letter Amphibia substitution mapping" },
    ],
    akaZh: ["Amphibia", "Amphibia 字母表", "奇幻沼泽字母", "奇幻沼泽蛙文", "新托邦符文", "青蛙符文", "Newtopia runes", "Frog runes", "Runes des Grenouilles", "Alphabet Amphibia", "Disney Amphibia script", "蛙文字母", "sym-amphibia"],
    akaEn: ["Amphibia alphabet", "Amphibia runes", "Frog runes", "Newtopia alphabet", "Newtopian script", "Runes des Grenouilles", "Disney Amphibia cipher", "Amphibia glyphs", "Amphibia code", "Sprig alphabet", "Amphibia decoder", "Amphibia substitution", "sym-amphibia"],
  }),

  "sym-aurebesh": card({
    zh: {
      what: "Aurebesh（奥瑞贝什文）是《星球大战》（*Star Wars*）宇宙中用于书写银河标准通用语（Galactic Basic Standard）的标志性字母表，得名于前两个字母 `Aurek` 与 `Besh`。该体系于 1990 年代在官方设定集中正式定型，源自早期电影银幕上的几何图形元素。",
      principle: "本图集完整收录 35 个原始未重绘位图：$26$ 个基础字母 `A–Z`（`Aurek` 至 `Zerek`）、$8$ 个官方双字母合字（`CH` Cherek、`AE/Æ` Enth、`EO` Onith、`KH` Krenth、`NG` Nen、`OO` Orenth、`SH` Shen、`TH` Thesh）以及银河信用点货币符号 `` `$` ``（Credit）。\n\n**网页载体说明**：Aurebesh 无正式 Unicode 区块；方括号记号 `[A]..[Z]`、`[CH]..[TH]` 与 `[$]` 仅作为无歧义前缀自由的兼容文本载体，确保双字母合字 `[SH]` 绝不与单字母 `[S][H]` 混淆，原图则由视觉键盘与输出条逐帧呈现。",
      usage: "参数 `digraphs`（默认开启）：开启时编码按最长匹配优先将 `CH/AE/EO/KH/NG/OO/SH/TH` 及 `Æ` 合并为单枚合字图符；关闭时仅使用 26 基础字母与 `` `$` ``（`Æ` 拆为 `[A][E]`）。编码不区分大小写，保留空格与换行，不含数字。\n\n```text\n合并合字: AUREBESH -> [A][U][R][E][B][E][SH]\n不合字:   AUREBESH -> [A][U][R][E][B][E][S][H]\n货币与词: THE $ -> [TH][E] [$]\n```",
      tips: [
        "现代星战影视作品常省去双字母合字而直接拼写 `S+H`、`T+H`，遇到此类截图时可在编码或比对时关闭 `digraphs` 开关。",
        "部分星战排版会通过左右镜像单个字母表示大写字母，本原图集按标准正形 35 符收录。",
      ],
    },
    en: {
      what: "Aurebesh is the iconic fictional script used across *Star Wars* media to write Galactic Basic Standard, named after its first two letters, *Aurek* and *Besh*. Formalized in official 1990s visual guides, it expanded graphic motifs seen on screens in the original films.",
      principle: "This glyph set contains all 35 unredrawn source bitmaps: 26 base letters `A–Z` (*Aurek*–*Zerek*), 8 official digraphs (`CH` Cherek, `AE/Æ` Enth, `EO` Onith, `KH` Krenth, `NG` Nen, `OO` Orenth, `SH` Shen, `TH` Thesh), and the Galactic Credit sign `` `$` ``.\n\n**Web representation note**: Aurebesh is not encoded in standard Unicode. Bracketed tokens `[A]..[Z]`, `[CH]..[TH]`, and `[$]` provide a prefix-free text carrier so `[SH]` never collides with `[S][H]`, while the symbol keyboard and output strip display the exact source PNGs.",
      usage: "Parameter `digraphs` (default `true`): greedily matches the 8 official digraphs (and maps `Æ` to `[AE]`); set `false` to emit only single base letters and `` `$` ``. Encoding is case-insensitive, preserves spaces and newlines, and rejects digits or unsupported punctuation.\n\n```text\nWith digraphs:    AUREBESH -> [A][U][R][E][B][E][SH]\nWithout digraphs: AUREBESH -> [A][U][R][E][B][E][S][H]\nCurrency:         THE $    -> [TH][E] [$]\n```",
      tips: [
        "Many recent *Star Wars* productions omit digraph glyphs and spell `CH`/`SH`/`TH` letter by letter; toggle `digraphs` accordingly.",
        "Reversed/mirrored uppercase glyphs sometimes seen in fan fonts are not separate PNGs in this 35-glyph set.",
      ],
    },
    examples: [
      ex("AUREBESH", "[A][U][R][E][B][E][SH]", { digraphs: true }),
      ex("AUREBESH", "[A][U][R][E][B][E][S][H]", { digraphs: false }),
      ex("[TH][E] [$]", "THE $", { digraphs: true }, "decode"),
      ex("[B][A][S][I][C]", "BASIC", { digraphs: true }, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Aurebesh}}| = 26_{\\text{字母}} + 8_{\\text{合字}} + 1_{\\text{信用点}} = 35", caption: "Aurebesh 35 符完整构成（含 8 双字母合字与货币符）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Aurebesh}}| = 26_{\\text{letters}} + 8_{\\text{digraphs}} + 1_{\\text{credit}} = 35", caption: "Composition of the 35-glyph Aurebesh set" },
    ],
    akaZh: ["Aurebesh", "奥瑞贝什文", "奥瑞贝什字母", "星球大战文字", "星战字母表", "银河标准语", "Galactic Basic", "Star Wars alphabet", "Aurek Besh", "星战双字母合字", "银河信用点", "Alphabet Aurebesh", "sym-aurebesh"],
    akaEn: ["Aurebesh", "Aurebesh alphabet", "Star Wars alphabet", "Galactic Basic", "Galactic Basic Standard", "Aurek Besh", "Star Wars script", "Aurebesh digraphs", "Aurebesh credit", "Aurebesh decoder", "Star Wars Basic", "Alphabet Aurebesh", "sym-aurebesh"],
  }),

  "sym-ballet": card({
    zh: {
      what: "芭蕾舞姿字母表（Ballet Alphabet）由创作者 someshinzz 于 2004 年发布，用一系列芭蕾舞者的剪影动作分别对应拉丁字母与数字。各姿势与字母之间属于视觉约定对应，与专业芭蕾术语无直接语义关联。",
      principle: "本原图集共收录 $26 + 26 + 9 = 61$ 个未重绘剪影位图：大写 `A–Z` 为一组舞姿，小写 `a–z` 为对应大写剪影的水平镜像，数字仅覆盖 `1–9`（原表不含数字 `0`）。\n\n**网页载体说明**：剪影图形无法用标准 Unicode 表达；方括号记号 `[A]..[Z]`、`[a]..[z]` 与 `[1]..[9]` 为区分大小写的兼容文本载体，真实舞姿由原图键盘和图片输出条呈现。",
      usage: "无参数。编码严格区分大小写，接受 `A–Z`、`a–z`、`1–9` 及空格/换行；输入数字 `0` 或标点符号会显式报错。解码接受点击剪影或输入对应方括号记号。\n\n```text\n大写编码: BALLET -> [B][A][L][L][E][T]\n混排编码: Pas2 -> [P][a][s][2]\n解码还原: [D][A][N][S][E] -> DANSE\n```",
      tips: [
        "特别注意原表缺失数字 `0`；若密文中需要区分镜像舞姿，请留心大小写方向（`A` 与 `a` 互为左右对称）。",
        "CTF 题目线索若出现芭蕾、天鹅湖、柴可夫斯基、舞鞋 `🩰` 或 `pas de deux`，常指向本字母表。",
      ],
    },
    en: {
      what: "The Ballet alphabet is a set of dancer silhouettes mapped to Latin letters and digits, published in 2004 by someshinzz. The pose assignments are visual conventions rather than standard ballet terminology.",
      principle: "All $26 + 26 + 9 = 61$ unredrawn source silhouettes are preserved: uppercase `A–Z`, horizontally mirrored lowercase silhouettes `a–z`, and digits `1–9` (zero `0` is absent from the original table).\n\n**Web representation note**: Dancer silhouettes have no Unicode representation. Case-sensitive bracketed tokens `[A]..[Z]`, `[a]..[z]`, and `[1]..[9]` serve as the compatible text carrier while the visual keyboard and output strip display the unaltered PNGs.",
      usage: "No parameters. Encoding is case-sensitive and accepts `A–Z`, `a–z`, `1–9`, spaces, and newlines; digit `0` and punctuation raise an out-of-range error. Decoding accepts clicked silhouettes or bracketed tokens.\n\n```text\nUppercase: BALLET -> [B][A][L][L][E][T]\nMixed:     Pas2   -> [P][a][s][2]\nDecode:    [D][A][N][S][E] -> DANSE\n```",
      tips: [
        "Digit `0` does not exist in this alphabet and is intentionally rejected.",
        "Pay close attention to left/right silhouette orientation: lowercase glyphs mirror the corresponding uppercase poses.",
      ],
    },
    examples: [
      ex("BALLET", "[B][A][L][L][E][T]"),
      ex("Pas2", "[P][a][s][2]"),
      ex("[D][A][N][S][E]", "DANSE", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Ballet}}| = 26_{\\text{大写}} + 26_{\\text{镜像小写}} + 9_{\\text{数字 }1..9} = 61", caption: "芭蕾剪影 61 符构成（不含数字 0）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Ballet}}| = 26_{\\text{upper}} + 26_{\\text{mirrored lower}} + 9_{\\text{digits }1..9} = 61", caption: "61 ballet silhouette glyphs (digits 1–9 only, no 0)" },
    ],
    akaZh: ["芭蕾字母表", "芭蕾舞姿密码", "舞蹈剪影字母", "Ballet alphabet", "Dance silhouettes", "Alphabet Ballet", "Silhouettes danse", "someshinzz ballet", "镜像舞姿字母", "芭蕾剪影", "舞者密码", "Ballet cipher", "sym-ballet"],
    akaEn: ["Ballet alphabet", "Ballet cipher", "Dance silhouette alphabet", "Dancer silhouettes", "Alphabet Ballet", "Silhouettes Danse", "someshinzz alphabet", "Mirrored dancer glyphs", "Ballet font cipher", "Ballet code", "Ballet decoder", "Dancing silhouettes", "sym-ballet"],
  }),

  "sym-outer-rim": card({
    zh: {
      what: "外环星域字母表（Outer Rim Basic，法语 *Alphabet de la Bordure Extérieure*）是《星球大战》宇宙中外环星域外星种族与飞船标牌使用的字母数字书写系统，在影视剧、书籍与游戏场景中常作为区别于 Aurebesh 的异星字体出现。",
      principle: "外环字母表属于标准的字母数字单表替换，共收录 $26 + 10 = 36$ 个未重绘原始位图（`A–Z` 与 `0–9`），笔画尖锐锋利、常呈现爪痕般的斜切造型。\n\n**网页载体说明**：该字体未收入 Unicode；方括号记号 `[A]..[Z]` 与 `[0]..[9]` 为兼容线性文本载体，实际爪痕字形通过原图键盘与图片输出条完整展示。",
      usage: "无参数。编码不区分大小写（字母统一转大写），支持 `A–Z`、`0–9` 及空格/换行；标点符号会显式报错。解码可点选原图或粘贴方括号载体串。\n\n```text\n编码: OUTERRIM 77 -> [O][U][T][E][R][R][I][M] [7][7]\n解码: [S][T][A][R][W][A][R][S] -> STARWARS\n```",
      tips: [
        "与同属星战体系的 Aurebesh 不同，外环字母表没有 8 个双字母合字，但完整支持 `0–9` 十个数字。",
        "笔画多呈锐利爪痕感，在星战相关谜题中若排除 Aurebesh 后可优先核对本表。",
      ],
    },
    en: {
      what: "Outer Rim Basic (*Alphabet de la Bordure Extérieure*) is a fictional alphanumeric script from *Star Wars*, used for signage and alien names across the galaxy's Outer Rim territories in films, series, books, and games.",
      principle: "It operates as a straightforward monoalphabetic substitution across $26 + 10 = 36$ unredrawn source bitmaps (`A–Z` and `0–9`), distinguished by sharp, claw-like strokes.\n\n**Web representation note**: Outer Rim Basic has no Unicode block. Bracketed tokens `[A]..[Z]` and `[0]..[9]` serve as the explicit text carrier while the visual keyboard and output strip display the exact source PNGs.",
      usage: "No parameters. Encoding is case-insensitive (`a–z` normalizes to `A–Z`), supports `A–Z`, `0–9`, spaces, and newlines, and rejects punctuation. Decoding accepts clicked glyphs or bracketed tokens.\n\n```text\nEncode: OUTERRIM 77 -> [O][U][T][E][R][R][I][M] [7][7]\nDecode: [S][T][A][R][W][A][R][S] -> STARWARS\n```",
      tips: [
        "Unlike Aurebesh, Outer Rim Basic has no digraphs but includes all ten digits `0–9`.",
        "Distinctive claw-like angular shapes help separate it from Aurebesh in *Star Wars* themed puzzles.",
      ],
    },
    examples: [
      ex("OUTERRIM 77", "[O][U][T][E][R][R][I][M] [7][7]"),
      ex("[S][T][A][R][W][A][R][S]", "STARWARS", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{OuterRim}}| = 26_{\\text{字母}} + 10_{\\text{数字}} = 36", caption: "外环星域字母表 36 个字母数字图符" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{OuterRim}}| = 26_{\\text{letters}} + 10_{\\text{digits}} = 36", caption: "36 alphanumeric Outer Rim Basic glyphs" },
    ],
    akaZh: ["外环星域字母表", "外环字母", "Outer Rim Basic", "Outer Rim alphabet", "Alphabet de la Bordure Extérieure", "Bordure Extérieure", "星球大战外环文字", "星战外环字体", "AurekFonts Outer Rim", "爪痕星战字母", "Outer Rim script", "Star Wars Outer Rim", "sym-outer-rim"],
    akaEn: ["Outer Rim Basic", "Outer Rim alphabet", "Outer Rim script", "Bordure Exterieure", "Alphabet de la Bordure Exterieure", "Star Wars Outer Rim", "Star Wars alien alphabet", "Outer Rim cipher", "Outer Rim glyphs", "AurekFonts Outer Rim", "Outer Rim decoder", "Galactic Outer Rim", "sym-outer-rim"],
  }),

  "sym-chappe": card({
    zh: {
      what: "夏普光学电报字母表（Chappe Alphabet）源自法国发明家克劳德·夏普（C. Chappe）于 1793 年提出的光学信号塔（Télégraphe Aérien）。历史上的夏普系统主要以编号词典（Code Chappe）传输整词，而文献中另记有一套用于逐字拼写生僻词或专名的 36 信号拼字表。",
      principle: "本原图集完整保留 36 个夏普信号臂位原图：$25$ 个字母（`A–I`、`K–Z`，原表**不含字母 `J`**）、$10$ 个数字 `0–9`（部分文献记 `0` 亦可代表 `10`）以及连字符号 `&`。\n\n**历史与载体边界**：历史学者对这套拼字表在实际运营中的使用范围仍有讨论；本入口对应逐字符拼字表而非词典页码电报。文本框中的 `[A]..[Z]`/`[0]..[9]`/`[&]` 为兼容载体，信号臂角度原图由键盘与图片输出条直接呈现。",
      usage: "无参数。编码不区分大小写，接受 `A–I`、`K–Z`、`0–9`、`&` 及空格/换行；输入字母 `J`（历史表缺失）或其他标点会显式报错。解码接受原图点击或方括号记号。\n\n```text\n编码: CHAPPE 1793 & -> [C][H][A][P][P][E] [1][7][9][3] [&]\n解码: [T][O][U][R] -> TOUR\n```",
      tips: [
        "原表没有 `J`；法语或古典密文中若出现 `J`，历史拼写惯例常以 `I` 替代，编码前请按题目约定决定是否人工替换。",
        "不要与基于编号词典的夏普电报码（Code Chappe）或现代海军双旗旗语（Semaphore）混用。",
      ],
    },
    en: {
      what: "The Chappe optical-telegraph alphabet derives from the 1793 French aerial semaphore (*Télégraphe Aérien*) devised by C. Chappe. While operational Chappe lines mainly sent numbered codebook entries (*Code Chappe*), historical sources also record a 36-signal spelling alphabet for out-of-vocabulary words and proper names.",
      principle: "All 36 unredrawn tower-arm bitmaps are preserved: 25 letters (`A–I`, `K–Z`—**omitting `J`**), 10 digits `0–9` (some accounts also use `0` for `10`), and the ampersand `&`.\n\n**Historical & carrier note**: Historians note uncertainty around how widely this spelling table was used operationally, and it is distinct from Chappe codebook telegrams. Bracketed tokens `[A]..[Z]`/`[0]..[9]`/`[&]` act as the text carrier while the keyboard and output strip render the exact arm-angle PNGs.",
      usage: "No parameters. Encoding is case-insensitive for the 36 supported symbols plus spaces and newlines; `J` and unsupported punctuation explicitly raise an error. Decoding accepts clicked signals or bracketed tokens.\n\n```text\nEncode: CHAPPE 1793 & -> [C][H][A][P][P][E] [1][7][9][3] [&]\nDecode: [T][O][U][R] -> TOUR\n```",
      tips: [
        "Letter `J` is absent from the 36-signal spelling table; if a historical text folds `J` into `I`, perform that substitution explicitly before encoding.",
        "Do not confuse Chappe tower-arm spelling positions with handheld maritime flag semaphore or numeric Chappe codebooks.",
      ],
    },
    examples: [
      ex("CHAPPE 1793 &", "[C][H][A][P][P][E] [1][7][9][3] [&]"),
      ex("[T][O][U][R]", "TOUR", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Chappe}}| = 25_{\\text{字母 (无 }J\\text{)}} + 10_{\\text{数字}} + 1_{\\&} = 36", caption: "夏普拼字表 36 个信号臂位构成" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Chappe}}| = 25_{\\text{letters (no }J\\text{)}} + 10_{\\text{digits}} + 1_{\\&} = 36", caption: "36 Chappe optical-telegraph spelling signals (omitting J)" },
    ],
    akaZh: ["夏普光学电报字母", "夏普字母表", "克劳德夏普", "光学信号塔字母", "Chappe alphabet", "C. Chappe 1793", "Télégraphe Chappe", "Alphabet Chappe", "1793 光学电报", "信号臂字母表", "Chappe semaphore", "法国信号塔密码", "sym-chappe"],
    akaEn: ["Chappe alphabet", "Chappe telegraph alphabet", "C. Chappe", "Chappe semaphore", "Telegraphe Chappe", "French optical telegraph", "Aerial telegraph alphabet", "1793 Chappe signals", "Chappe spelling table", "Chappe tower cipher", "Alphabet Chappe", "Chappe decoder", "sym-chappe"],
  }),

  "sym-circular-glyphs": card({
    zh: {
      what: "Circular Glyphs（圆弧象限字母表）是由创作者 Irolan 设计的几何图形替换字母表，所有符号均在固定方形网格内按四个象限由圆弧组合构成，排列多行时整体呈现规整的圆弧栅格纹理。",
      principle: "本图集完整收录 $26 + 10 + 1 = 37$ 个未重绘原始位图：`A–Z`（不区分大小写）、`0–9` 以及 $1$ 个专用的空白空格图符（`[SP]`）。其显著几何特征是双圆弧图符从不同时占据对角象限。\n\n**网页载体说明**：圆弧象限图符无 Unicode 编码；文本框以 `[A]..[Z]`、`[0]..[9]` 与 `[SP]` 作为精确文本载体，编码输出的 `[SP]` 会直接映射回独立空格原图位图，实现多词网格完整渲染。",
      usage: "无参数。编码不区分大小写，空格自动编码为独立空格图符记号 `[SP]`，保留换行；标点符号会显式报错。解码接受点击原图（含空格图符键或工具栏词间空格键）与方括号载体。\n\n```text\n编码: CIRCLE 360 -> [C][I][R][C][L][E][SP][3][6][0]\n解码: [P][I][SP][3] -> PI 3\n```",
      tips: [
        "词间空格在 Circular Glyphs 中拥有独立方形空格图符（`[SP]`），因此视觉输出条会保留等宽网格对齐。",
        "识别特征：所有字形仅由四象限圆弧构成，且两段圆弧绝不落在相对象限。",
      ],
    },
    en: {
      what: "Circular Glyphs is a geometric substitution alphabet created by Irolan, constructed from circular arcs placed inside four quadrants of a uniform square grid so multiline messages form a regular geometric lattice.",
      principle: "All $26 + 10 + 1 = 37$ unredrawn source PNGs are preserved: case-insensitive `A–Z`, digits `0–9`, and a dedicated blank space glyph (`[SP]`). A hallmark rule of the design is that two-arc glyphs never occupy diagonally opposite quadrants.\n\n**Web representation note**: Circular Glyphs has no Unicode block. Bracketed tokens `[A]..[Z]`, `[0]..[9]`, and `[SP]` provide a lossless carrier so even the dedicated space bitmap renders in the pictorial output strip.",
      usage: "No parameters. Encoding is case-insensitive, maps spaces to `[SP]`, preserves newlines, and rejects punctuation. Decoding accepts visual-keyboard selections or bracketed tokens.\n\n```text\nEncode: CIRCLE 360 -> [C][I][R][C][L][E][SP][3][6][0]\nDecode: [P][I][SP][3] -> PI 3\n```",
      tips: [
        "Word spaces map to their own square bitmap (`[SP]`), preserving uniform grid alignment across lines.",
        "Identification cue: quadrant arcs only, with no two-arc symbol occupying opposing quadrants.",
      ],
    },
    examples: [
      ex("CIRCLE 360", "[C][I][R][C][L][E][SP][3][6][0]"),
      ex("[P][I][SP][3]", "PI 3", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Circular}}| = 26_{\\text{字母}} + 10_{\\text{数字}} + 1_{\\text{空格图符}} = 37", caption: "Circular Glyphs 37 符（含独立空格图符）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Circular}}| = 26_{\\text{letters}} + 10_{\\text{digits}} + 1_{\\text{space}} = 37", caption: "37 Circular Glyphs including the dedicated space tile" },
    ],
    akaZh: ["Circular Glyphs", "圆弧象限字母表", "圆形象限密码", "四象限圆弧字母", "Irolan 字母表", "Alphabet Circular Glyphs", "圆弧网格字母", "圆形几何字母", "扇区圆弧密码", "四分圆弧字母", "Circular cipher", "圆弧替换码", "sym-circular-glyphs"],
    akaEn: ["Circular Glyphs", "Circular Glyphs alphabet", "Irolan alphabet", "Quadrant arc alphabet", "Circular arc cipher", "Grid circle glyphs", "Alphabet Circular Glyphs", "Geometric arc script", "Four-quadrant glyphs", "Circle cipher", "Circular glyphs decoder", "Arc substitution", "sym-circular-glyphs"],
  }),

  "sym-dinotopia": card({
    zh: {
      what: "恐龙帝国字母表（Dinotopia Footprint Alphabet，亦称 Dinotopien）出自画家兼作家詹姆斯·格尼（James Gurney）创作的奇幻绘本系列《恐龙帝国》（*Dinotopia*，后改编为电视剧），设定为岛上恐龙以三趾足迹刻画的书写系统。",
      principle: "本原图集完整收录 $26 + 10 = 36$ 个未重绘三趾爪印位图（`A–Z` 与 `0–9`），部分字符由单个三趾足印旋转构成，另一部分由双足印组合构成。\n\n**网页载体说明**：爪印图形不属于 Unicode 标准字符集；方括号记号 `[A]..[Z]` 与 `[0]..[9]` 作为兼容文本载体，原图键盘与视觉输出条负责呈现真实爪印位图。",
      usage: "无参数。编码不区分大小写，支持 `A–Z`、`0–9` 及空格/换行；标点符号会显式报错。解码可点击爪印图符或粘贴方括号载体。\n\n```text\n编码: DINO 1992 -> [D][I][N][O] [1][9][9][2]\n解码: [D][I][N][O][T][O][P][I][A] -> DINOTOPIA\n```",
      tips: [
        "视觉辨识要点：所有字符皆由三趾恐龙爪印单枚或双枚排布而成，区别于《星球大战》外环字母的尖刺折线。",
        "大小写共享同一套 26 字母爪印，解码固定输出大写。",
      ],
    },
    en: {
      what: "The Dinotopia footprint alphabet (*Dinotopien*) comes from James Gurney's illustrated fantasy book series *Dinotopia* (later adapted for television), depicting a script formed from three-toed dinosaur footprints.",
      principle: "All $26 + 10 = 36$ unredrawn footprint bitmaps (`A–Z` and `0–9`) are preserved. Each glyph consists of either one or two oriented three-toed claw impressions.\n\n**Web representation note**: Footprint symbols have no Unicode code points. Bracketed tokens `[A]..[Z]` and `[0]..[9]` act as the compatible text carrier while the visual keyboard and pictorial output strip show the exact source PNGs.",
      usage: "No parameters. Encoding is case-insensitive for `A–Z` and `0–9`, preserves spaces and newlines, and rejects punctuation. Decoding accepts clicked footprint glyphs or bracketed tokens.\n\n```text\nEncode: DINO 1992 -> [D][I][N][O] [1][9][9][2]\nDecode: [D][I][N][O][T][O][P][I][A] -> DINOTOPIA\n```",
      tips: [
        "Every glyph is built from one or two three-toed footprint stamps, making Dinotopia easy to recognize visually.",
        "Letter case is not distinguished; decoding always outputs uppercase `A–Z` and digits `0–9`.",
      ],
    },
    examples: [
      ex("DINO 1992", "[D][I][N][O] [1][9][9][2]"),
      ex("[D][I][N][O][T][O][P][I][A]", "DINOTOPIA", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Dinotopia}}| = 26_{\\text{字母}} + 10_{\\text{数字}} = 36", caption: "恐龙帝国爪印字母表 36 个字母数字图符" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Dinotopia}}| = 26_{\\text{letters}} + 10_{\\text{digits}} = 36", caption: "36 alphanumeric Dinotopia footprint glyphs" },
    ],
    akaZh: ["Dinotopia", "恐龙帝国字母表", "恐龙爪印密码", "三趾爪印字母", "Dinotopien", "James Gurney 字母", "Alphabet Dinotopia", "恐龙足迹文字", "Dinosaur footprint alphabet", "Dinotopia script", "恐龙脚印字母", "Dinotopia cipher", "sym-dinotopia"],
    akaEn: ["Dinotopia alphabet", "Dinotopian script", "Dinotopien", "James Gurney alphabet", "Dinosaur footprint alphabet", "Claw print cipher", "Three-toed footprint script", "Alphabet Dinotopia", "Dinotopia glyphs", "Dinotopia numerals", "Dinotopia decoder", "Footprint substitution", "sym-dinotopia"],
  }),

  "sym-dothraki": card({
    zh: {
      what: "多斯拉克字母表（Dothraki Script）是剧迷 Carlos & Patrícia Carrion 为《权力的游戏》（*Game of Thrones*）中游牧民族多斯拉克人设计的**非官方同人文字**。语言学家 David J. Peterson 在原剧与乔治·R·R·马丁原著基础上创作的多斯拉克语本身是纯口语，并无官方文字。",
      principle: "本原图集完整收录 34 个未重绘弯曲笔画位图：$23$ 个基础字母（**无独立 `C`、`U`、`X`**）、$9$ 个双字母合字（`AA`、`CH`、`EE`、`II`、`KH`、`OO`、`SH`、`TH`、`ZH`）、$1$ 个独立空格图符 `[SP]` 以及 $1$ 个句号/逗号通用标点图符 `[.]`。\n\n**网页载体说明**：该同人文字未收录进 Unicode；方括号记号为最长匹配前缀自由的兼容载体，空格与句逗号均按原表规则映射至对应未重绘位图。本工具仅做文字转写，不翻译多斯拉克语语义。",
      usage: "无参数。编码不区分大小写，优先匹配 9 组双字母合字（因此 `CH` 合法，而未接 `H` 的单独 `C`、以及 `U`、`X`、数字会显式报错）；空格编码为 `[SP]`，句号 `.` 与逗号 `,` 均编码为 `[.]`（解码统一还原为 `.`）。\n\n```text\n编码: DOTHRAKI. -> [D][O][TH][R][A][K][I][.]\n编码: KHAL DROGO -> [KH][A][L][SP][D][R][O][G][O]\n解码: [D][A][E][N][E][R][Y][S] -> DAENERYS\n```",
      tips: [
        "因多斯拉克音系不含独立 `C`、`U`、`X`，原表缺失这三枚单字母（`C` 仅能作为 `CH` 合字出现）；编码逗号 `,` 与句号 `.` 共用同一标点图符 `[.]`，因此逗号无法在解码时与句号区分。",
        "该文字属同人创作，网络上还存在其他多斯拉克同人变体（含两位作者另行设计的古多斯拉克象形版）。",
      ],
    },
    en: {
      what: "This Dothraki script is an **unofficial fan-created alphabet** designed by Carlos and Patrícia Carrion for the Dothraki language of *Game of Thrones* (*A Song of Ice and Fire*). Linguist David J. Peterson's canonical Dothraki language is strictly oral with no official writing system.",
      principle: "All 34 unredrawn curved-stroke PNGs are preserved: 23 single letters (**omitting standalone `C`, `U`, and `X`**), 9 digraphs (`AA`, `CH`, `EE`, `II`, `KH`, `OO`, `SH`, `TH`, `ZH`), 1 dedicated space glyph (`[SP]`), and 1 shared period/comma glyph (`[.]`).\n\n**Web representation note**: This fan script has no Unicode block. Bracketed tokens provide a prefix-free text carrier and render every glyph—including `[SP]` and `[.]`—as exact source bitmaps. This tool transliterates letters only; it does not translate Dothraki vocabulary.",
      usage: "No parameters. Encoding is case-insensitive and greedily matches the 9 digraphs first (so `CH` succeeds while standalone `C`, `U`, `X`, and digits raise errors). Spaces map to `[SP]`, and both `.` and `,` map to `[.]` (decoding outputs `.`).\n\n```text\nEncode: DOTHRAKI.  -> [D][O][TH][R][A][K][I][.]\nEncode: KHAL DROGO -> [KH][A][L][SP][D][R][O][G][O]\nDecode: [D][A][E][N][E][R][Y][S] -> DAENERYS\n```",
      tips: [
        "Standalone `C` (not followed by `H`), `U`, and `X` are absent from the script; commas `,` share the same glyph `[.]` as periods `.`.",
        "Because written Dothraki is unofficial, other fan scripts—including the same authors' ancient pictographic Dothraki—also circulate online.",
      ],
    },
    examples: [
      ex("DOTHRAKI.", "[D][O][TH][R][A][K][I][.]"),
      ex("KHAL DROGO", "[KH][A][L][SP][D][R][O][G][O]"),
      ex("[D][A][E][N][E][R][Y][S]", "DAENERYS", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Dothraki}}| = 23_{\\text{单字母}} + 9_{\\text{合字}} + 1_{\\text{空格}} + 1_{\\text{句逗号}} = 34", caption: "多斯拉克同人字母表 34 图符构成" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Dothraki}}| = 23_{\\text{letters}} + 9_{\\text{digraphs}} + 1_{\\text{space}} + 1_{\\text{punct}} = 34", caption: "34 unofficial Dothraki script glyphs" },
    ],
    akaZh: ["Dothraki", "多斯拉克字母表", "多斯拉克文字", "权力的游戏文字", "冰与火之歌字母", "Alphabet Dothraki", "Carrion Dothraki", "David Peterson Dothraki", "多斯拉克合字", "Khal Drogo 文字", "Daenerys 字母", "多斯拉克同人字体", "sym-dothraki"],
    akaEn: ["Dothraki alphabet", "Dothraki script", "Game of Thrones alphabet", "A Song of Ice and Fire script", "Carrion Dothraki", "Dothraki fan script", "Dothraki digraphs", "Alphabet Dothraki", "Dothraki glyphs", "Dothraki cipher", "Dothraki decoder", "Khal Drogo script", "sym-dothraki"],
  }),

  "sym-fez": card({
    zh: {
      what: "FEZ 字母表（又称 Zu 文 / Zuish）是独立解谜游戏《FEZ》中古代 Zu 文明使用的方形几何书写系统。游戏内“罗塞塔石碑房间”（Rosetta Stone Room）的石柱刻有英文全字母句 *The quick brown fox jumps over the lazy dog*，供玩家自行破译整套字母。",
      principle: "本原图集完整收录 40 个未重绘方形线段位图：$24$ 个字母（**`Q` 与 `K` 共形，`V` 与 `U` 共形**）、$10$ 个主数字 `0–9`、$5$ 个数字 `3–7` 的异体构形（`[3b]..[7b]`）以及 $1$ 个表示 `10` 的独立数字图符（`[10]`）。\n\n**游戏阅读与载体说明**：游戏场景中的 Zu 铭文按**竖排从上到下、列序从右到左**书写（且常见黑白反色）；本工具按线性顺序承载方括号记号，图片键盘覆盖全部 40 枚原图（包括全部异体数字与 `10`）。",
      usage: "参数 `digitVariant` 选择编码数字使用 `primary` 主字形（`[0]..[9]`）或 `alternate` 异体字形（`3–7` 用 `[3b]..[7b]`，`10` 用 `[10]`）；参数 `mergeQV` 默认关闭（遇到 `Q/V` 严格报错），开启后按游戏规则自动归并 `Q→K`、`V→U`。解码始终兼容全部 40 枚图符。\n\n```text\n标准编码: GOMEZ 123 -> [G][O][M][E][Z] [1][2][3]\n异体数字: 34567 10  -> [3b][4b][5b][6b][7b] [10]\n合并 Q/V: QUICK     -> [K][U][I][C][K]\n```",
      tips: [
        "从《FEZ》游戏截图人工抄录铭文时，请务必先将列从右向左、每列从上到下旋转读正，再点选原图解码。",
        "FEZ 数字方块在外观上与《神秘岛》（Myst）的 D'ni 数字颇为相近，但两者码表完全不同，切勿混用。",
      ],
    },
    en: {
      what: "The FEZ alphabet (Zu / Zuish) is the square geometric script of the ancient Zu civilization in the puzzle video game *FEZ*. In-game, the Rosetta Stone Room monument bears the pangram *The quick brown fox jumps over the lazy dog*, enabling players to decipher the script.",
      principle: "All 40 unredrawn square-segment PNGs are preserved: 24 letters (**`Q` shares `K`, and `V` shares `U`**), 10 primary digits `0–9`, 5 alternate digit forms for `3–7` (`[3b]..[7b]`), and 1 dedicated glyph for `10` (`[10]`).\n\n**Reading-order & carrier note**: In-game Zu inscriptions run **vertically top-to-bottom in columns from right to left** (sometimes color-inverted). This codec serializes linearly with bracketed tokens while the symbol keyboard exposes all 40 source bitmaps.",
      usage: "`digitVariant` switches encoding between `primary` (`[0]..[9]`) and `alternate` (`[3b]..[7b]` for `3–7`, `[10]` for `10`). `mergeQV` defaults to `false` (rejecting `Q`/`V`); enable it to fold `Q→K` and `V→U` as in-game. Decoding always accepts all 40 tokens.\n\n```text\nPrimary:   GOMEZ 123 -> [G][O][M][E][Z] [1][2][3]\nAlternate: 34567 10  -> [3b][4b][5b][6b][7b] [10]\nMerge Q/V: QUICK     -> [K][U][I][C][K]\n```",
      tips: [
        "When transcribing vertical inscriptions from *FEZ* screenshots, read each column top-to-bottom starting from the rightmost column before decoding.",
        "FEZ numerals visually resemble D'ni numerals from *Myst*, but their values and stroke rules are distinct.",
      ],
    },
    examples: [
      ex("GOMEZ 123", "[G][O][M][E][Z] [1][2][3]", { digitVariant: "primary", mergeQV: false }),
      ex("34567 10", "[3b][4b][5b][6b][7b] [10]", { digitVariant: "alternate", mergeQV: false }),
      ex("[3b][4b][5b][6b][7b] [10]", "34567 10", { digitVariant: "primary", mergeQV: false }, "decode"),
      ex("QUICK", "[K][U][I][C][K]", { digitVariant: "primary", mergeQV: true }),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{FEZ}}| = 24_{\\text{字母 (}Q=K,\\,V=U\\text{)}} + 10_{\\text{主数字}} + 5_{\\text{异体 }3..7} + 1_{10} = 40", caption: "FEZ Zu 字母与数字 40 符完整构成" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{FEZ}}| = 24_{\\text{letters (}Q=K,\\,V=U\\text{)}} + 10_{\\text{primary}} + 5_{\\text{alt }3..7} + 1_{10} = 40", caption: "Complete 40-glyph FEZ Zu alphabet and numeral set" },
    ],
    akaZh: ["FEZ 字母表", "FEZ 密码", "Zu 文字", "Zuish", "Alphabet FEZ", "Langue Zu", "Gomez 字母", "罗塞塔石碑房间", "方块几何密码", "FEZ 数字", "FEZ 异体数字", "FEZ script", "sym-fez"],
    akaEn: ["FEZ alphabet", "FEZ cipher", "Zu alphabet", "Zuish", "FEZ numerals", "Gomez script", "Rosetta Stone Room", "Alphabet FEZ", "Langue Zu", "FEZ square script", "FEZ decoder", "Zu writing system", "sym-fez"],
  }),

  "sym-goblin-tolkien": card({
    zh: {
      what: "托尔金地精字母表（Tolkien's Goblin Alphabet）是 J.R.R. 托尔金于 1930 年代在《圣诞老爸的来信》（*Letters from Father Christmas*）中为孩子们创作的人形火柴人字母。现存两份史料：1932 年 12 月 23 日托尔金假托北极熊 Karhu 竖排 9 列 15 行写就的圣诞信，以及 1936 年附带 17 符横排句 *LOVE FROM POLAR BEAR* 的对照表。",
      principle: "本原图集完整保留捕获到的 31 个未重绘人形位图（源自 BabelStone 的 SIL OFL 1.1 复刻字形）：26 个基础字母 `A–Z`、表示字母重叠的下划线重复符 `_`（`[_]`）、两组 `EE` 组合示例原图（`[EE]` 带下划线、`[EE2]` 双 E 连写），以及 2 个托尔金 1932 年手稿抄写勘误原图（键盘中标注禁用仅供视觉参考）。\n\n**收录边界与载体说明**：1936 年原表另含 `CK/NG/GH/SH/TH/WH` 等英语合字，本批 31 张原图不含这些独立合字 PNG；方括号记号仅为兼容文本载体。",
      usage: "无参数。编码不区分大小写，支持 `A–Z` 与重复标记 `_` 及空格/换行；数字与其余标点会显式报错。解码同时识别 `[A]..[Z]`、`[_]` 以及 `[EE]`/`[EE2]`（均解码为 `EE`）。\n\n```text\n编码: TOLKIEN -> [T][O][L][K][I][E][N]\n重复: E_      -> [E][_]\n解码: [B][EE] -> BEE\n```",
      tips: [
        "1932 年原始圣诞信按 9 列 15 行竖排（自上而下、自左向右）书写；若破译仿原信竖排谜题，请先按列提取序列。",
        "原图中 2 枚手稿勘误符号无稳定拉丁字母对应，在原图键盘中被诚实标为仅参考禁用项，不伪造映射。",
      ],
    },
    en: {
      what: "Tolkien's Goblin alphabet was invented by J.R.R. Tolkien in the 1930s for *Letters from Father Christmas*. Two historical examples survive: a December 23, 1932 vertical 9-column by 15-row letter written in the persona of Karhu the Polar Bear, and a 1936 key chart accompanied by the horizontal 17-glyph message *LOVE FROM POLAR BEAR*.",
      principle: "All 31 captured unredrawn humanoid bitmaps (based on BabelStone's SIL OFL 1.1 recreation) are preserved: 26 base letters `A–Z`, the underline letter-doubling mark `_` (`[_]`), two `EE` example glyphs (`[EE]` underlined and `[EE2]` doubled), plus 2 disabled reference glyphs documenting Tolkien's 1932 manuscript transcription errata.\n\n**Scope & carrier note**: English digraphs such as `CK/NG/GH/SH/TH/WH` from the 1936 chart are outside these 31 captured PNGs. Bracketed tokens act strictly as the compatible text carrier.",
      usage: "No parameters. Encoding is case-insensitive for `A–Z` and `_`, preserves spaces and newlines, and rejects digits or other punctuation. Decoding accepts `[A]..[Z]`, `[_]`, and `[EE]`/`[EE2]` (both decoding to `EE`).\n\n```text\nEncode: TOLKIEN -> [T][O][L][K][I][E][N]\nRepeat: E_      -> [E][_]\nDecode: [B][EE] -> BEE\n```",
      tips: [
        "Tolkien's 1932 Karhu letter reads vertically top-to-bottom across columns from left to right.",
        "The two 1932 transcription-error PNGs are retained as disabled visual references rather than assigned fabricated letters.",
      ],
    },
    examples: [
      ex("TOLKIEN", "[T][O][L][K][I][E][N]"),
      ex("E_", "[E][_]"),
      ex("[B][EE]", "BEE", {}, "decode"),
      ex("[K][A][R][H][U]", "KARHU", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Goblin}}| = 26_{\\text{字母}} + 1_{\\text{重复符 }\\_} + 2_{\\text{EE示例}} + 2_{\\text{禁用勘误}} = 31", caption: "托尔金地精字母表 31 张已捕获原图构成" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Goblin}}| = 26_{\\text{letters}} + 1_{\\text{repeat }\\_} + 2_{\\text{EE forms}} + 2_{\\text{errata refs}} = 31", caption: "31 captured Tolkien Goblin bitmap glyphs (29 active, 2 disabled errata)" },
    ],
    akaZh: ["托尔金地精字母", "地精字母表", "圣诞老爸的来信字母", "Tolkien Goblin alphabet", "Alphabet Gobelin de Tolkien", "Father Christmas Letters", "Karhu 字母", "人形地精密码", "BabelStone Goblin", "托尔金火柴人字母", "Goblin script", "Polar Bear cipher", "sym-goblin-tolkien"],
    akaEn: ["Tolkien Goblin alphabet", "Goblin alphabet", "Alphabet Gobelin de Tolkien", "Father Christmas Letters cipher", "Karhu letter alphabet", "Polar Bear alphabet", "JRR Tolkien goblin script", "BabelStone Goblin", "Humanoid stick-figure cipher", "Goblin runes Tolkien", "Tolkien 1932 goblin", "Goblin decoder", "sym-goblin-tolkien"],
  }),

  "sym-hymnos": card({
    zh: {
      what: "Hymnos 字母表出自土屋晓（Akira Tsuchiya）主导的日式 RPG 系列《魔塔大陆》（*Ar Tonelico*），设定为公元 3700 年前后与诗魔法共鸣的虚构语言 Hymnos 的书写文字，由复杂的同心圆、圆弧与交切线构成。",
      principle: "本原图集完整保留区分大小写的 $26 + 26 = 52$ 个未重绘圆形位图（`A–Z` 与 `a–z`）。\n\n**转写与翻译区分**：Hymnos 拥有独立词典与情感语法体系（以元音与辅音表达情绪强度）；本工具仅执行**拉丁字母 ↔ Hymnos 字形**的字符级双向转写，不进行自然语言语义翻译。文本框中的 `[A]..[Z]`/`[a]..[z]` 是兼容线性载体，原始圆弧图符由视觉键盘与输出条展示。",
      usage: "无参数。编码严格区分大小写（`A–Z` 与 `a–z` 对应不同圆弧结构），保留空格与换行；数字和标点会显式报错。解码接受原图点击或方括号载体串。\n\n```text\n编码: HYMNOS -> [H][Y][M][N][O][S]\n混排: ArTonelico -> [A][r][T][o][n][e][l][i][c][o]\n解码: [E][x][e] -> Exe\n```",
      tips: [
        "若解码后的拉丁字母串看似“乱码”（如 `Was yea ra`），它很可能是合法的 Hymnos 语原文，需再查 Hymnos 语词典而非误判解码失败。",
        "大小写字形差异显著，点选原图解码时请核对大小写分区。",
      ],
    },
    en: {
      what: "The Hymnos alphabet comes from Akira Tsuchiya's *Ar Tonelico* JRPG series, representing the script of the constructed song-magic language Hymnos set around the year 3700. Its glyphs are intricate compositions of circles, arcs, and intersecting chords.",
      principle: "All $26 + 26 = 52$ unredrawn case-sensitive bitmaps (`A–Z` and `a–z`) are preserved.\n\n**Transliteration vs. translation**: Hymnos is also a full constructed language with its own lexicon and emotion grammar; this entry performs strictly character-level script transliteration, not semantic translation. Bracketed tokens `[A]..[Z]`/`[a]..[z]` serve as the lossless text carrier while the visual keyboard and output strip render the unaltered source PNGs.",
      usage: "No parameters. Encoding is case-sensitive (`A–Z` and `a–z` use distinct glyphs), preserves spaces and newlines, and rejects digits or punctuation. Decoding accepts clicked glyphs or bracketed tokens.\n\n```text\nEncode: HYMNOS     -> [H][Y][M][N][O][S]\nMixed:  ArTonelico -> [A][r][T][o][n][e][l][i][c][o]\nDecode: [E][x][e]  -> Exe\n```",
      tips: [
        "If decoded Latin text looks unfamiliar (e.g., *Was yea ra*), it may be actual Hymnos-language lyrics requiring a Hymnos dictionary rather than a decoding error.",
        "Uppercase and lowercase shapes differ markedly; check both palette groups when transcribing screenshots.",
      ],
    },
    examples: [
      ex("HYMNOS", "[H][Y][M][N][O][S]"),
      ex("ArTonelico", "[A][r][T][o][n][e][l][i][c][o]"),
      ex("[E][x][e]", "Exe", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Hymnos}}| = |\\{A..Z\\}| + |\\{a..z\\}| = 52", caption: "Hymnos 字母表 52 个区分大小写圆弧字形" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Hymnos}}| = |\\{A..Z\\}| + |\\{a..z\\}| = 52", caption: "52 case-sensitive circular Hymnos glyphs" },
    ],
    akaZh: ["Hymnos", "Hymnos 字母表", "魔塔大陆字母", "Ar Tonelico 字母", "诗魔法文字", "土屋晓 Hymnos", "Akira Tsuchiya", "Alphabet Hymnos", "圆形诗魔法字形", "Hymnos 转写", "塔语字母", "Hymnos script", "sym-hymnos"],
    akaEn: ["Hymnos alphabet", "Hymnos script", "Ar Tonelico alphabet", "Ar Tonelico script", "Akira Tsuchiya Hymnos", "Song magic script", "Alphabet Hymnos", "Circular Hymnos glyphs", "Hymnos transliteration", "Hymnos cipher", "Hymnos decoder", "Reyvateil script", "sym-hymnos"],
  }),

  "sym-infernal": card({
    zh: {
      what: "炼狱语字母表（Infernal Alphabet）是桌面角色扮演游戏《龙与地下城》（*Dungeons & Dragons*，D&D 第五版《玩家手册》*Player's Handbook* 收录标准对照）中九层地狱魔鬼（Baatezu）使用的虚构书写文字，常见于炼狱契约、羊皮纸卷轴与地下城谜题。",
      principle: "本原图集完整保留全部 $26 + 26 + 10 = 62$ 个未重绘原始位图，严格区分大写 `A–Z`、小写 `a–z` 与数字 `0–9`，字形呈尖锐符印与仪式刻印风格。\n\n**网页载体说明**：D&D 炼狱文字未收入 Unicode 标准；方括号记号 `[A]..[Z]`、`[a]..[z]` 与 `[0]..[9]` 为精确区分大小写的兼容文本载体，原始符印由图片键盘与输出条直接渲染。",
      usage: "无参数。编码严格区分大小写，接受 `A–Z`、`a–z`、`0–9` 及空格/换行；标点符号会显式报错。解码接受原图点击或方括号记号。\n\n```text\n编码: Dragon 5e -> [D][r][a][g][o][n] [5][e]\n解码: [D][E][V][I][L] -> DEVIL\n```",
      tips: [
        "炼狱语是本批覆盖面最全的字母表之一，同时支持大小写与 `0–9` 数字共 62 符。",
        "部分跑团材料只用全大写排印，而完整字体区分大小写，输入时请核对字符高度与笔画细节。",
      ],
    },
    en: {
      what: "The Infernal alphabet is the fictional script associated with devils of the Nine Hells (Baatezu) in *Dungeons & Dragons*, published in official rulebooks including the 5th Edition *Player's Handbook* and widely used for infernal contracts, scrolls, and tabletop puzzles.",
      principle: "All $26 + 26 + 10 = 62$ unredrawn sigil-like bitmaps are preserved with distinct shapes for uppercase `A–Z`, lowercase `a–z`, and digits `0–9`.\n\n**Web representation note**: Infernal has no standard Unicode encoding. Case-sensitive bracketed tokens `[A]..[Z]`, `[a]..[z]`, and `[0]..[9]` serve as the lossless carrier while the visual keyboard and pictorial output strip display the exact source PNGs.",
      usage: "No parameters. Encoding is case-sensitive across `A–Z`, `a–z`, and `0–9`, preserves spaces and newlines, and rejects punctuation. Decoding accepts clicked glyphs or bracketed tokens.\n\n```text\nEncode: Dragon 5e -> [D][r][a][g][o][n] [5][e]\nDecode: [D][E][V][I][L] -> DEVIL\n```",
      tips: [
        "With all 62 alphanumeric glyphs, Infernal supports mixed case and digits without loss.",
        "Check uppercase versus lowercase groups carefully when transcribing tabletop handouts.",
      ],
    },
    examples: [
      ex("Dragon 5e", "[D][r][a][g][o][n] [5][e]"),
      ex("[D][E][V][I][L]", "DEVIL", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Infernal}}| = 26_{\\text{大写}} + 26_{\\text{小写}} + 10_{\\text{数字}} = 62", caption: "D&D 炼狱语 62 个全字母数字图符" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Infernal}}| = 26_{\\text{upper}} + 26_{\\text{lower}} + 10_{\\text{digits}} = 62", caption: "62 case-sensitive alphanumeric D&D Infernal glyphs" },
    ],
    akaZh: ["炼狱语字母表", "D&D 炼狱文", "龙与地下城炼狱字母", "Infernal alphabet", "DnD Infernal", "Alphabet Infernal", "九层地狱文字", "Baatezu script", "魔鬼契约文字", "D&D 5e Infernal", "Infernal runes", "地狱符印字母", "sym-infernal"],
    akaEn: ["Infernal alphabet", "D&D Infernal", "DnD Infernal script", "Dungeons and Dragons Infernal", "Nine Hells script", "Baatezu alphabet", "Alphabet Infernal", "Devil contract runes", "PHB 5e Infernal", "Infernal glyphs", "Infernal cipher", "Infernal decoder", "sym-infernal"],
  }),

  "sym-kirby-forgotten": card({
    zh: {
      what: "《星之卡比 探索发现》新世界字母表（*Kirby and the Forgotten Land* Alphabet）源自 2022 年 3 月任天堂 Switch 发售的游戏场景招牌与告示牌。玩家社区（Reddit 与字体整理者）通过比对游戏内大量英文标牌破译并整理出整套字母表。",
      principle: "本原图集完整保留 $26 + 10 + 2 = 38$ 个未重绘圆润几何位图：`A–Z`（不区分大小写）、`0–9` 以及感叹号 `!` 与问号 `?`。其视觉特征通常由一段直线、一段圆弧配 $1$ 到 $2$ 个圆点构成，其中字母 `O` 直接呈闭合圆形。\n\n**网页载体说明**：游戏文字未收入 Unicode；方括号记号 `[A]..[Z]`、`[0]..[9]`、`[!]`、`[?]` 为兼容线性载体，原始招牌字形由图片键盘与视觉输出条展示。",
      usage: "无参数。编码不区分大小写，支持 `A–Z`、`0–9`、`!`、`?` 及空格/换行；其他标点符号会显式报错。解码接受原图点击或方括号载体。\n\n```text\n编码: KIRBY 2022! -> [K][I][R][B][Y] [2][0][2][2][!]\n解码: [W][A][D][D][L][E] [D][E][E][?] -> WADDLE DEE?\n```",
      tips: [
        "视觉辨识提示：字母 `O` 几乎就是一个普通圆圈，搭配其余“直线 + 圆弧 + 1–2 个圆点”的造型极易确认属于《星之卡比 探索发现》。",
        "支持数字 `0–9` 与 `! ?`，但不含逗号或句号。",
      ],
    },
    en: {
      what: "The *Kirby and the Forgotten Land* alphabet was deciphered by players from signs and billboards throughout the March 2022 Nintendo Switch release (*Hoshi no Kirby: Discovery*).",
      principle: "All $26 + 10 + 2 = 38$ unredrawn source PNGs are preserved: case-insensitive `A–Z`, digits `0–9`, `!`, and `?`. Glyphs typically pair a straight segment and curved stroke with one or two dots, while `O` appears as a plain circle.\n\n**Web representation note**: The script has no Unicode block. Bracketed tokens `[A]..[Z]`, `[0]..[9]`, `[!]`, and `[?]` provide a lossless text carrier while the visual keyboard and output strip display the exact source PNGs.",
      usage: "No parameters. Encoding is case-insensitive for `A–Z`, `0–9`, `!`, and `?`, preserves spaces and newlines, and rejects other punctuation. Decoding accepts clicked tiles or bracketed tokens.\n\n```text\nEncode: KIRBY 2022! -> [K][I][R][B][Y] [2][0][2][2][!]\nDecode: [W][A][D][D][L][E] [D][E][E][?] -> WADDLE DEE?\n```",
      tips: [
        "Quick visual check: `O` is an unadorned circle, and most other glyphs mix one straight stroke, one curve, and 1–2 dots.",
        "Only `!` and `?` are included among punctuation marks.",
      ],
    },
    examples: [
      ex("KIRBY 2022!", "[K][I][R][B][Y] [2][0][2][2][!]"),
      ex("[W][A][D][D][L][E] [D][E][E][?]", "WADDLE DEE?", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Kirby}}| = 26_{\\text{字母}} + 10_{\\text{数字}} + 2_{\\{!,?\\}} = 38", caption: "《星之卡比 探索发现》字母表 38 符构成" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Kirby}}| = 26_{\\text{letters}} + 10_{\\text{digits}} + 2_{\\{!,?\\}} = 38", caption: "38 Kirby and the Forgotten Land glyphs" },
    ],
    akaZh: ["星之卡比探索发现字母", "卡比新世界文字", "Kirby Forgotten Land", "Alphabet Kirby Monde Oublié", "星のカービィ ディスカバリー 文字", "Waddle Dee 字母", "卡比招牌文字", "Kirby alphabet", "Forgotten Land script", "Switch 卡比密码", "卡比几何字母", "Kirby cipher", "sym-kirby-forgotten"],
    akaEn: ["Kirby Forgotten Land alphabet", "Kirby and the Forgotten Land script", "Kirby alphabet", "New World language Kirby", "Alphabet Kirby Monde Oublie", "Waddle Dee alphabet", "Kirby sign language", "Kirby cipher", "Forgotten Land glyphs", "Nintendo Kirby script", "Kirby decoder", "Discovery alphabet", "sym-kirby-forgotten"],
  }),

  "sym-kromagg": card({
    zh: {
      what: "Kromagg 字母表出自 1995–2000 年科幻美剧《旅行者》（*Sliders*），用于剧中平行宇宙反派种族 Kromagg 的布景与道具文字。剧集从未官方公布完整字母表，现行 20 符字体由 Michael H. Lee 与 Josh Dixon 根据剧照与道具实拍整理还原。",
      principle: "本原图集诚实保留已考证的 20 个未重绘曲线图符：`A B D E F H I J L M N O P Q R S T U V X`；**原表缺失 `C、G、K、W、Y、Z` 六个字母且无任何数字**，字形流畅圆曲、形似微型简笔涂鸦。\n\n**网页载体说明**：Kromagg 文字无 Unicode 码位；方括号记号为严格覆盖这 20 字母的兼容载体，不伪造未考证的 6 个缺失字母。",
      usage: "无参数。编码不区分大小写，仅接受 `ABDEFHIJLMNOPQRSTUVX` 及空格/换行；输入缺失的 `C/G/K/W/Y/Z`、数字或标点会显式报错。解码接受原图点击或方括号记号。\n\n```text\n编码: SLIDERS -> [S][L][I][D][E][R][S]\n解码: [Q][U][I][N][N] -> QUINN\n```",
      tips: [
        "缺失的 6 个字母（`C, G, K, W, Y, Z`）在原剧道具中从未出现过对应字形，因此编码遇到它们会直接报错而非静默丢弃。",
        "识别特征：线条高度弯曲圆润，常搭配《旅行者》（Sliders）、Quinn Mallory 或平行宇宙线索。",
      ],
    },
    en: {
      what: "The Kromagg alphabet comes from the 1995–2000 sci-fi television series *Sliders*, appearing on props and set dressings for the antagonistic Kromagg species. Never officially documented on-screen, the attested 20-letter set was reconstructed from props by Michael H. Lee and Josh Dixon.",
      principle: "All 20 attested unredrawn curved glyphs are preserved: `A B D E F H I J L M N O P Q R S T U V X`. **Six letters (`C, G, K, W, Y, Z`) and all digits are absent** from the known set, and no missing glyphs are fabricated.\n\n**Web representation note**: Kromagg has no Unicode allocation. Bracketed tokens provide a lossless text carrier over the exact 20 attested letters while the visual keyboard and output strip show the source PNGs.",
      usage: "No parameters. Encoding is case-insensitive over `ABDEFHIJLMNOPQRSTUVX` plus spaces and newlines; `C, G, K, W, Y, Z`, digits, and punctuation explicitly fail. Decoding accepts clicked glyphs or bracketed tokens.\n\n```text\nEncode: SLIDERS -> [S][L][I][D][E][R][S]\nDecode: [Q][U][I][N][N] -> QUINN\n```",
      tips: [
        "Because `C, G, K, W, Y, Z` are unattested in *Sliders* props, they trigger explicit out-of-range errors rather than silent drops.",
        "Curvy, doodle-like silhouettes paired with *Sliders* or Quinn Mallory references point straight to this table.",
      ],
    },
    examples: [
      ex("SLIDERS", "[S][L][I][D][E][R][S]"),
      ex("[Q][U][I][N][N]", "QUINN", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Kromagg}}| = 26 - |\\{C,G,K,W,Y,Z\\}| = 20", caption: "Kromagg 字母表仅含 20 个已考证字母" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Kromagg}}| = 26 - |\\{C,G,K,W,Y,Z\\}| = 20", caption: "20 attested Kromagg letters (omitting C, G, K, W, Y, Z)" },
    ],
    akaZh: ["Kromagg 字母表", "Sliders 字母", "旅行者美剧文字", "Alphabet Kromagg", "Kromagg script", "Kromagg Sliders", "Quinn Mallory 密码", "20 字母外星文", "Michael H Lee Kromagg", "Josh Dixon Kromagg", "平行宇宙文字", "Kromagg cipher", "sym-kromagg"],
    akaEn: ["Kromagg alphabet", "Kromagg script", "Sliders alphabet", "Alphabet Kromagg Sliders", "Kromagg cipher", "Sliders TV script", "Michael H Lee Kromagg", "Josh Dixon Kromagg", "20-letter alien script", "Kromagg glyphs", "Kromagg decoder", "Quinn Mallory cipher", "sym-kromagg"],
  }),

  "sym-kryptonian": card({
    zh: {
      what: "氪星字母表（Smallville Kryptonian Alphabet）是美剧《超人前传》（*Smallville*）为超人故乡氪星（Krypton）打造的虚构书写文字，广泛出现在洞穴壁画、氪石遗迹与超人徽记相关的剧情线索中。",
      principle: "本原图集完整保留 $26 + 10 = 36$ 个未重绘几何位图（`A–Z` 与 `0–9`），由菱形、方框、圆环、短杠与圆点组合构成，其中字母 `S` 与标志性的超人盾牌徽标高度相似。\n\n**网页载体说明**：氪星文字未收录于 Unicode；方括号记号 `[A]..[Z]` 与 `[0]..[9]` 仅作兼容文本载体，真实氪星字形通过原图键盘与图片输出条直接呈现。",
      usage: "无参数。编码不区分大小写，支持 `A–Z`、`0–9` 及空格/换行；标点符号会显式报错。解码接受点击氪星图符或粘贴方括号载体。\n\n```text\n编码: SUPERMAN 1938 -> [S][U][P][E][R][M][A][N] [1][9][3][8]\n解码: [K][E][N][T] -> KENT\n```",
      tips: [
        "视觉辨认标志：字母 `S` 形似经典超人标志；若题目涉及克拉克·肯特（Clark Kent）、莱克斯·卢瑟、氪石或《超人前传》，可优先排查此表。",
        "漫威或 DC 不同影视宇宙中存在多种氪星字体设计，本表对应《超人前传》（Smallville）36 符经典版本。",
      ],
    },
    en: {
      what: "The Kryptonian alphabet featured here was created for the television series *Smallville* to represent the writing of Superman's home planet, Krypton, appearing across cave walls, artifacts, and clues throughout the show.",
      principle: "All $26 + 10 = 36$ unredrawn geometric bitmaps (`A–Z` and `0–9`) are preserved. Glyphs combine diamonds, squares, circles, bars, and dots, with the letter `S` closely echoing Superman's emblem.\n\n**Web representation note**: Kryptonian has no Unicode block. Bracketed tokens `[A]..[Z]` and `[0]..[9]` act as the lossless text carrier while the visual keyboard and output strip render the unaltered PNGs.",
      usage: "No parameters. Encoding is case-insensitive over `A–Z` and `0–9`, preserves spaces and newlines, and rejects punctuation. Decoding accepts clicked tiles or bracketed tokens.\n\n```text\nEncode: SUPERMAN 1938 -> [S][U][P][E][R][M][A][N] [1][9][3][8]\nDecode: [K][E][N][T] -> KENT\n```",
      tips: [
        "Spotting `S` shaped like the Superman crest alongside diamonds, bars, and dots confirms the *Smallville* Kryptonian set.",
        "DC comics and films have introduced several distinct Kryptonian fonts; this set specifically matches the 36-glyph *Smallville* table.",
      ],
    },
    examples: [
      ex("SUPERMAN 1938", "[S][U][P][E][R][M][A][N] [1][9][3][8]"),
      ex("[K][E][N][T]", "KENT", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Kryptonian}}| = 26_{\\text{字母}} + 10_{\\text{数字}} = 36", caption: "《超人前传》氪星字母表 36 个字母数字图符" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Kryptonian}}| = 26_{\\text{letters}} + 10_{\\text{digits}} = 36", caption: "36 alphanumeric Smallville Kryptonian glyphs" },
    ],
    akaZh: ["氪星字母表", "氪星文字", "超人前传字母", "Smallville Kryptonian", "Alphabet Kryptonien", "Superman alphabet", "超人密码", "Clark Kent 字母", "Krypton script", "氪星数字", "Smallville runes", "DC 氪星文", "sym-kryptonian"],
    akaEn: ["Kryptonian alphabet", "Smallville Kryptonian", "Superman alphabet", "Alphabet Kryptonien", "Krypton script", "Smallville glyphs", "Clark Kent cipher", "Kryptonian numerals", "Kryptonian cipher", "Kryptonian decoder", "Smallville language", "Superman script", "sym-kryptonian"],
  }),

  "sym-magi-raphael": card({
    zh: {
      what: "术士字母表（*Alphabet of the Magi*），史称**拉斐尔天使字母**（*Caractères de l'Ange Raphaël*）或**提阿纳的阿波罗尼乌斯字母**（*Alphabet d'Apollonius de Tyane*），是一套源自希伯来字母的文艺复兴神秘学符号系统。最早见于 Theseus Ambrosius（1539，《*Introductio in chaldaicam linguam*》），此后被布莱兹·德·维吉尼亚（16 世纪）、克洛德·迪雷（C. Duret，1613）、Edmund Fry（1799，《*Pantographia*》）及 S. L. MacGregor Mathers（1888，《所罗门之钥》相关出版物）反复收录。",
      principle: "本原图集完整保留 20 个未重绘手写折角原图，对应 20 个希伯来辅音字母（`א ב ג ד ה ו ז ח י כ ל מ נ ס ע פ ק ר ש ת`；不含 `ט` 与 `צ`）。\n\n**希伯来辅音表与拉丁转写边界**：希伯来文属辅音文字（Abjad），与拉丁字母不存在严格 1:1 对应。本算子提供两档：`hebrew` 档（默认）在 20 个希伯来字母与载体 `[א]..[ת]` 间完全无损 1:1 双向转换；`latin` 档按历史对照将 `V/F/U/W/Y` 归入 `ו`、`I/J` 归入 `י`（原表无 `C`），解码返回主对应拉丁字母（`V` 与 `I`）。",
      usage: "参数 `script` 选择 `hebrew`（默认，精确 1:1 希伯来字母）或 `latin`（历史拉丁转写，无 `C`）。原图键盘点击始终写入规范希伯来载体 `[א]..[ת]`，并在两档下均可直接解码与渲染原图。\n\n```text\n希伯来档: רפאל -> [ר][פ][א][ל] -> רפאל (RAPHAEL)\n拉丁转写: MAGI -> [מ][א][ג][י] -> MAGI\n```",
      tips: [
        "传统神秘学护身符与手稿中，希伯来原词常从右向左书写，且常省略元音（如 `רפאל` = R-P-A-L 表 RAPHAEL）。",
        "切勿把 `latin` 档的多对一归并（如 `F/U/W/Y → ו → V`）误当成无损英语加密。",
      ],
    },
    en: {
      what: "The *Alphabet of the Magi*—historically also titled the *Characters of the Angel Raphael* (*Caractères de l'Ange Raphaël*) or *Alphabet of Apollonius of Tyana*—is a Renaissance esoteric script derived from Hebrew. First printed by Theseus Ambrosius (1539, *Introductio in chaldaicam linguam*), it was later reproduced by Blaise de Vigenère (16th c.), C. Duret (1613), Edmund Fry (1799, *Pantographia*), and S. L. MacGregor Mathers (1888).",
      principle: "All 20 unredrawn angular manuscript bitmaps are preserved, mapped to 20 Hebrew letters (`א ב ג ד ה ו ז ח י כ ל מ נ ס ע פ ק ר ש ת`; `ט` Tet and `צ` Tsadi are absent).\n\n**Abjad & carrier boundary**: Because Hebrew is a consonantal abjad, there is no strict 1:1 Latin bijection. Default `script=\"hebrew\"` performs an exact 1:1 lossless round-trip between the 20 Hebrew letters and `[א]..[ת]`; `script=\"latin\"` applies the traditional correspondence (`V/F/U/W/Y → ו`, `I/J → י`, omitting `C`) and decodes to primary Latin letters (`V`, `I`).",
      usage: "Set `script` to `hebrew` (default, lossless 20-letter Hebrew) or `latin` (historical Latin transliteration without `C`). Clicking tiles on the original-image keyboard always emits `[א]..[ת]`, which decodes cleanly in either mode.\n\n```text\nHebrew mode: רפאל -> [ר][פ][א][ל] -> רפאל (RAPHAEL)\nLatin mode:  MAGI -> [מ][א][ג][י] -> MAGI\n```",
      tips: [
        "Historical talismans and grimoires often write Hebrew words right-to-left without vowel letters (e.g., `רפאל` = R-P-A-L for *Raphael*).",
        "In `latin` mode, multi-letter conflations (`V/F/U/W/Y → ו`, `I/J → י`) are inherently many-to-one.",
      ],
    },
    examples: [
      ex("רפאל", "[ר][פ][א][ל]", { script: "hebrew" }),
      ex("[ר][פ][א][ל]", "רפאל", { script: "hebrew" }, "decode"),
      ex("MAGI", "[מ][א][ג][י]", { script: "latin" }),
      ex("[מ][א][ג][י]", "MAGI", { script: "latin" }, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Magi}}| = 20,\\qquad \\{V,F,U,W,Y\\}\\mapsto\\mathrm{Vav},\\quad \\{I,J\\}\\mapsto\\mathrm{Yod}", caption: "术士字母表 20 个希伯来衍生字形与传统拉丁归并关系（Vav=ו, Yod=י）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Magi}}| = 20,\\qquad \\{V,F,U,W,Y\\}\\mapsto\\mathrm{Vav},\\quad \\{I,J\\}\\mapsto\\mathrm{Yod}", caption: "20 Hebrew-derived Magi glyphs and traditional Latin conflations (Vav=ו, Yod=י)" },
    ],
    akaZh: ["术士字母表", "拉斐尔字母", "拉斐尔天使字母", "阿波罗尼乌斯字母", "Alphabet of the Magi", "Alphabet Magi", "Caractères de l'Ange Raphaël", "Apollonius of Tyana", "Theseus Ambrosius 1539", "C. Duret 1613", "所罗门之钥字母", "希伯来神秘学字母", "sym-magi-raphael"],
    akaEn: ["Alphabet of the Magi", "Magi alphabet", "Characters of the Angel Raphael", "Raphael alphabet", "Apollonius of Tyana alphabet", "Alphabet Magi Raphael", "Theseus Ambrosius 1539", "Duret 1613", "Pantographia 1799", "Key of Solomon alphabet", "Occult Hebrew script", "Paracelsus talisman alphabet", "sym-magi-raphael"],
  }),

  "sym-monklish": card({
    zh: {
      what: "Monklish（猴语字母表）是新西兰工作室 Ninja Kiwi 开发的塔防游戏系列《气球塔防》（*Bloons TD*）中猴子角色在地图、招牌与宣传图里使用的虚构文字，风格极简，由圆圈、短线段与圆点构成。",
      principle: "本原图集完整保留 $26 + 2 = 28$ 个未重绘极简位图：`A–Z`（不区分大小写）以及游戏开发者偶尔使用的两个标点 `!` 与 `?`；**原表不含数字 `0–9`**。\n\n**网页载体说明**：Monklish 无 Unicode 码位；方括号记号 `[A]..[Z]`、`[!]`、`[?]` 仅作为兼容线性载体，原始极简字形由原图键盘与图片输出条直接呈现。",
      usage: "无参数。编码不区分大小写，支持 `A–Z`、`!`、`?` 及空格/换行；数字 `0–9` 及其他标点会显式报错。解码接受点击原图或方括号载体。\n\n```text\n编码: BLOONS! -> [B][L][O][O][N][S][!]\n解码: [N][I][N][J][A] [K][I][W][I][?] -> NINJA KIWI?\n```",
      tips: [
        "Monklish 没有任何数字字形，若密文中同时出现圆点圆圈与数字 `0–9`，请优先排查《星之卡比 探索发现》字母表（38 符）。",
        "线索出现 Bloons TD、猴子、气球或开发商 Ninja Kiwi 时，通常指向本表。",
      ],
    },
    en: {
      what: "Monklish is the fictional alphabet used by monkeys on maps, banners, and promotional artwork across Ninja Kiwi's *Bloons TD* (Tower Defense) video game series, built from minimalist circles, strokes, and dots.",
      principle: "All $26 + 2 = 28$ unredrawn source PNGs are preserved: case-insensitive `A–Z` plus the two game punctuation marks `!` and `?`. **No digits `0–9` exist** in the alphabet.\n\n**Web representation note**: Monklish has no Unicode allocation. Bracketed tokens `[A]..[Z]`, `[!]`, and `[?]` serve as the lossless text carrier while the visual keyboard and pictorial output strip show the exact source PNGs.",
      usage: "No parameters. Encoding is case-insensitive for `A–Z`, `!`, and `?`, preserves spaces and newlines, and explicitly rejects digits `0–9` and other punctuation. Decoding accepts clicked tiles or bracketed tokens.\n\n```text\nEncode: BLOONS! -> [B][L][O][O][N][S][!]\nDecode: [N][I][N][J][A] [K][I][W][I][?] -> NINJA KIWI?\n```",
      tips: [
        "Digits `0–9` are absent from Monklish; if a minimalist dot-and-arc puzzle includes digits, compare against *Kirby and the Forgotten Land* (38 glyphs).",
        "References to *Bloons TD*, monkeys, darts, or Ninja Kiwi strongly signal Monklish.",
      ],
    },
    examples: [
      ex("BLOONS!", "[B][L][O][O][N][S][!]"),
      ex("[N][I][N][J][A] [K][I][W][I][?]", "NINJA KIWI?", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Monklish}}| = 26_{\\text{字母}} + 2_{\\{!,?\\}} = 28", caption: "Monklish 字母表 28 符（不含数字 0–9）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Monklish}}| = 26_{\\text{letters}} + 2_{\\{!,?\\}} = 28", caption: "28 Monklish glyphs (A–Z, !, ?; no digits)" },
    ],
    akaZh: ["Monklish", "Monklish 字母表", "气球塔防字母", "猴语字母表", "Bloons TD 字母", "Ninja Kiwi 字母", "Alphabet Monklish", "Bloons 密码", "气球塔防密码", "BTD6 字母表", "圆点短线字母", "Monkey alphabet", "sym-monklish"],
    akaEn: ["Monklish", "Monklish alphabet", "Bloons alphabet", "Bloons TD alphabet", "BTD6 alphabet", "Ninja Kiwi script", "Monkey alphabet", "Alphabet Monklish", "Bloons cipher", "Monklish glyphs", "Monklish decoder", "Bloons Tower Defense script", "sym-monklish"],
  }),

  "sym-moon": card({
    zh: {
      what: "Moon 盲用凸线字母表（Moon System of Embossed Reading）由英国盲人教育家威廉·穆恩（William Moon）于 1845 年发明，专为后天失明、触觉灵敏度下降或觉得点字盲文（Braille）过细难辨的视障读者设计。与盲文点阵不同，Moon 采用 9 种简明开放几何线形旋转翻转，大量保留印刷拉丁字母轮廓（如 `C, I, J, L, N, O, U, V, Z`）。",
      principle: "本原图集完整保留 $26 + 1 = 27$ 个未重绘凸线位图：`A–Z` 与专用数字前缀符 `#`（`[#]`）。按 1845 年传统规则，数字以数字前缀 `#` 引导，后接 `A..I` 表 `1..9`、`J` 表 `0`，直至空格或换行结束数字域。\n\n**网页载体说明**：标准 Unicode 尚未正式编码 Moon 字母；方括号记号 `[A]..[Z]` 与 `[#]` 作为精确文本载体，数字自动双向转译并在输出条完整呈现含 `#` 前缀的原始凸线位图。",
      usage: "无参数。编码不区分大小写，自动把连续数字串转为 `[#]` 加 `[A]..[J]`（例如 `1845 → [#][A][H][D][E]`）；数字与后续字母间需有空格或换行分隔以避免数字域歧义。解码在 `[#]` 后遇到 `[K]..[Z]` 或孤立 `[#]` 会显式报错。\n\n```text\n字母编码: WILLIAM   -> [W][I][L][L][I][A][M]\n数字编码: MOON 1845 -> [M][O][O][N] [#][A][H][D][E]\n解码还原: [#][A][B][J] -> 120\n```",
      tips: [
        "在历史印刷中，Moon 也存在使用盲文压印机打出的点状凸线变体（Dotty Moon）以及手持塑料压字框（Moon Frame）。",
        "辨认特征：字母 `H` 酷似圆环/满月，其余字符均为粗朗折线与半圆弧，易与点阵盲文区分。",
      ],
    },
    en: {
      what: "The Moon tactile alphabet (*Moon System of Embossed Reading*) was invented in 1845 by William Moon for blind and visually impaired readers, especially late-blinded adults or learners who find fine Braille dots difficult to distinguish. Built from 9 basic open geometric lines and curves rotated or reflected, many glyphs retain familiar printed Latin shapes (`C, I, J, L, N, O, U, V, Z`).",
      principle: "All $26 + 1 = 27$ unredrawn embossed-line bitmaps are preserved: `A–Z` plus the numeral indicator `#` (`[#]`). Following traditional Moon rules, numbers are prefixed by `#` followed by `A=1..I=9, J=0` until the next space or newline.\n\n**Web representation note**: Moon script is not yet encoded in standard Unicode. Bracketed tokens `[A]..[Z]` and `[#]` provide a lossless text carrier while the visual keyboard and pictorial output strip render the unaltered source PNGs.",
      usage: "No parameters. Encoding is case-insensitive and converts contiguous decimal runs into `[#]` followed by `[A]..[J]` (e.g., `1845 → [#][A][H][D][E]`); separate digits from following letters with whitespace to avoid termination ambiguity. Decoding rejects `[K]..[Z]` or trailing empty `[#]` in numeral mode.\n\n```text\nLetters:  WILLIAM   -> [W][I][L][L][I][A][M]\nNumerals: MOON 1845 -> [M][O][O][N] [#][A][H][D][E]\nDecode:   [#][A][B][J] -> 120\n```",
      tips: [
        "Historically, Moon has also been embossed as *Dotty Moon* on Braille printers or written manually with a *Moon Frame*.",
        "Unlike 6-dot/8-dot Braille cells, Moon glyphs are bold open strokes, angles, and semicircles (with `H` forming a circle).",
      ],
    },
    examples: [
      ex("WILLIAM", "[W][I][L][L][I][A][M]"),
      ex("MOON 1845", "[M][O][O][N] [#][A][H][D][E]"),
      ex("[#][A][B][J]", "120", {}, "decode"),
    ],
    formulasZh: [
      { tex: "d \\in \\{1..9,0\\} \\xleftrightarrow{\\text{前缀 }\\#} \\{A..I,J\\},\\qquad |\\Sigma_{\\text{Moon}}| = 26 + 1_{\\#} = 27", caption: "Moon 字母表 27 符及 # 前缀数字映射规则" },
    ],
    formulasEn: [
      { tex: "d \\in \\{1..9,0\\} \\xleftrightarrow{\\text{prefix }\\#} \\{A..I,J\\},\\qquad |\\Sigma_{\\text{Moon}}| = 26 + 1_{\\#} = 27", caption: "27 Moon glyphs and the # numeral-prefix mapping" },
    ],
    akaZh: ["Moon 字母表", "穆恩盲文", "威廉穆恩字母", "盲用凸线字母", "Moon tactile alphabet", "William Moon 1845", "Alphabet Moon", "Lecture tactile", "Dotty Moon", "Moon Type", "凸线阅读系统", "Moon numeral prefix", "sym-moon"],
    akaEn: ["Moon alphabet", "Moon type", "Moon tactile alphabet", "William Moon 1845", "Moon System of Embossed Reading", "Alphabet Moon", "Dotty Moon", "Moon Frame", "Embossed blind alphabet", "Moon numerals", "Moon code", "Moon decoder", "sym-moon"],
  }),

  "sym-mourier": card({
    zh: {
      what: "Mourier 字母表由丹麦平面设计师埃里克·穆里耶（Eric Mourier）于 1971 年创作，每个字母均在固定 $7 \\times 7$ 方格（49 格）内由互不交叉的等宽线条与等宽空白勾勒而成，整段排布时宛如连续的几何迷宫。2002 年法国设计师 Sébastien Hayez 将其数字化为开源字体（SIL Open Font License v1.1），2020 年发布含西里尔字母扩展的 v2.0。",
      principle: "本原图集完整保留 1971 年经典 26 个大写字母原图（`A–Z`，$7 \\times 7$ 方格构型，$|\\Sigma| = 26$）。\n\n**版本范围与载体说明**：2002 年 v1.0 数字化字库扩充的小写、数字及部分 ASCII 符号未收录于当前 26 张核心原图内，本算子严格限定 1971 原版 `A–Z`（不区分大小写）以与原图一一对应；方括号记号 `[A]..[Z]` 为兼容文本载体。",
      usage: "无参数。编码不区分大小写，支持 `A–Z` 及空格/换行；数字与标点会显式报错。解码接受原图点击或方括号载体。\n\n```text\n编码: MOURIER -> [M][O][U][R][I][E][R]\n解码: [M][A][Z][E] -> MAZE\n```",
      tips: [
        "视觉识别要点：固定 $7 \\times 7$ 网格内线条严格互不交叉、线宽与间隙等宽，拼排后酷似方形迷宫或回形纹。",
        "引用原始字库设计时请遵循 *Mourier* 字体的 SIL Open Font License v1.1 署名要求。",
      ],
    },
    en: {
      what: "The Mourier geometric alphabet was designed in 1971 by Danish graphic designer Eric Mourier. Each letter fits inside a fixed $7 \\times 7$ square grid (49 cells) formed strictly from non-crossing strokes separated by equal-width gaps, producing a maze-like visual pattern. Sébastien Hayez digitized it in 2002 under the SIL Open Font License v1.1, with a v2.0 Cyrillic extension released in 2020.",
      principle: "All 26 unredrawn bitmaps of Mourier's original 1971 uppercase alphabet (`A–Z`, $|\\Sigma| = 26$) are preserved.\n\n**Scope & carrier note**: Later 2002/2020 font additions (lowercase, digits, extra symbols) are outside this 26-glyph source set, so the codec strictly covers `A–Z` (case-insensitive) to match the exact captured bitmaps. Bracketed tokens `[A]..[Z]` act as the compatible text carrier.",
      usage: "No parameters. Encoding is case-insensitive over `A–Z`, preserves spaces and newlines, and rejects digits or punctuation. Decoding accepts clicked tiles or bracketed tokens.\n\n```text\nEncode: MOURIER -> [M][O][U][R][I][E][R]\nDecode: [M][A][Z][E] -> MAZE\n```",
      tips: [
        "Every glyph is a $7 \\times 7$ labyrinth of non-crossing lines with uniform stroke and gap widths.",
        "Credit *Mourier* (Eric Mourier / Sébastien Hayez, SIL Open Font License v1.1) when distributing font-derived artwork.",
      ],
    },
    examples: [
      ex("MOURIER", "[M][O][U][R][I][E][R]"),
      ex("[M][A][Z][E]", "MAZE", {}, "decode"),
    ],
    formulasZh: [
      { tex: "G_{\\text{Mourier}} \\subseteq \\{0,1\\}^{7 \\times 7},\\qquad |\\Sigma_{\\text{Mourier},1971}| = 26", caption: "Mourier 1971 原版 7×7 迷宫方格 26 字母集合" },
    ],
    formulasEn: [
      { tex: "G_{\\text{Mourier}} \\subseteq \\{0,1\\}^{7 \\times 7},\\qquad |\\Sigma_{\\text{Mourier},1971}| = 26", caption: "Original 1971 Mourier 7×7 grid alphabet (26 letters)" },
    ],
    akaZh: ["Mourier 字母表", "Eric Mourier 1971", "7×7 迷宫字母", "几何方格字母表", "Alphabet de Mourier", "Sébastien Hayez Mourier", "丹麦几何字母", "无交叉迷宫字形", "Velvetyne Mourier", "SIL OFL Mourier", "迷宫方格密码", "Mourier cipher", "sym-mourier"],
    akaEn: ["Mourier alphabet", "Alphabet de Mourier", "Eric Mourier 1971", "7x7 labyrinth alphabet", "Geometric maze alphabet", "Sebastien Hayez Mourier", "Velvetyne Mourier", "Non-crossing grid alphabet", "Danish geometric alphabet", "Mourier cipher", "Mourier glyphs", "Mourier decoder", "sym-mourier"],
  }),
};
