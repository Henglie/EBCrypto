// Bilingual Markdown + KaTeX education cards for batch 3 pictorial alphabet codecs (20 alphabets).

const runEx = (input, output, dir = "encode") => ({
  in: input,
  out: output,
  run: { dir, params: {}, match: "exact" },
});

export default {
  "sym-illageralt": {
    zh: {
      what: "**Illageralt** 是《Minecraft》与《Minecraft Dungeons》中灾厄村民（Illagers）使用的虚构像素符文书写系统。它并非独立自然语言，而是针对英文文本的图形单表替换字母表，与附魔台所用的标准银河字母（SGA）属于两套不同文字。",
      principle: "字符集严格覆盖 $40$ 个符号：拉丁大写字母 `A–Z`（$26$ 个）、阿拉伯数字 `0–9`（$10$ 个）以及标点 `. , ! ?`（$4$ 个）。由于 Illageralt 属于游戏定制像素图形，没有正式 Unicode 码位，本工具保留全部 $40$ 张未重绘原图用于符号键盘点选与图符条导出，同时在文本框中以 `[ILL:X]` 作为无损兼容文本载体；空格与换行按词/行边界保留，超出这 $40$ 符的字符（如冒号、连字符或中文）会显式报错。",
      usage: "无参数。编码支持输入 `A–Z`（不区分大小写）、`0–9` 及 `. , ! ?` 与空白；解码粘贴 `[ILL:X]` 载体串或直接打开**图片点选**符号键盘逐个点击原图还原英文文本。\n\n```text\n编码: ILLAGER 1! -> [ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!]\n解码: [ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!] -> ILLAGER 1!\n```",
      examples: [
        runEx("ILLAGER 1!", "[ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!]", "encode"),
        runEx("[ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!]", "ILLAGER 1!", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{ILL}}| = 26 + 10 + 4 = 40",
          caption: "Illageralt 字符集规模（26 字母 + 10 数字 + 4 标点）",
        },
        {
          tex: "E(c) = \\texttt{[ILL:}c\\texttt{]},\\quad c \\in \\{\\texttt{A..Z},\\texttt{0..9},\\texttt{.},\\texttt{,},\\texttt{!},\\texttt{?}\\}",
          caption: "字符到无损方括号文本载体的双射映射",
        },
      ],
      tips: [
        "视觉特征为高度像素化的小方块拼合符文，常见于《Minecraft Dungeons》过场、装备铭文与灾厄旗帜，勿与附魔台 SGA 混淆。",
        "转写结果通常直接构成英文词句；若需要保留标点外的特殊符号，请在解码或编码前手动剥离。",
        "固定单表图形替换仅用于视觉谜题与作品彩蛋，不具备现代密码保密性。",
      ],
      aka: [
        "Illageralt",
        "Illager alphabet",
        "Illager runes",
        "Minecraft Illager",
        "Minecraft Dungeons runes",
        "Alphabet Illageralt",
        "ecriture-illageralt",
        "灾厄村民字母",
        "灾厄村民符文",
        "掠夺者文字",
        "我的世界灾厄文字",
        "MC地下城符文",
      ],
    },
    en: {
      what: "**Illageralt** is the fictional pixelated runic script associated with the hostile Illager faction in *Minecraft* and *Minecraft Dungeons*. Rather than a separate natural language, it is a monoalphabetic glyph substitution for English text—distinct from the Standard Galactic Alphabet (SGA) used on enchanting tables.",
      principle: "Its verified character set contains exactly $40$ symbols: Latin letters `A–Z` ($26$), digits `0–9` ($10$), and four punctuation marks `. , ! ?` ($4$). Because Illageralt has no official Unicode encoding, this codec pairs all $40$ unaltered original glyph PNGs (for the visual keyboard and pictorial output strip) with an explicit `[ILL:X]` lossless text carrier. Spaces and line breaks are preserved, while unsupported characters throw a clear error.",
      usage: "No parameters. Encode `A–Z` (case-insensitive), `0–9`, `. , ! ?`, and spaces/newlines; decode `[ILL:X]` tokens or click unaltered glyphs directly in the Visual Symbols keyboard.\n\n```text\nEncode: ILLAGER 1! -> [ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!]\nDecode: [ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!] -> ILLAGER 1!\n```",
      examples: [
        runEx("ILLAGER 1!", "[ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!]", "encode"),
        runEx("[ILL:I][ILL:L][ILL:L][ILL:A][ILL:G][ILL:E][ILL:R] [ILL:1][ILL:!]", "ILLAGER 1!", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{ILL}}| = 26 + 10 + 4 = 40",
          caption: "Illageralt symbol inventory (26 letters + 10 digits + 4 punctuation)",
        },
        {
          tex: "E(c) = \\texttt{[ILL:}c\\texttt{]},\\quad c \\in \\{\\texttt{A..Z},\\texttt{0..9},\\texttt{.},\\texttt{,},\\texttt{!},\\texttt{?}\\}",
          caption: "Bijective mapping from supported characters to carrier tokens",
        },
      ],
      tips: [
        "Blocky, low-resolution square pixels distinguish Illageralt from Minecraft's enchanting-table SGA.",
        "Decoded messages normally read directly in English; unsupported symbols outside `. , ! ?` are rejected.",
        "Fixed glyph substitution is an aesthetic puzzle cipher and provides no cryptographic confidentiality.",
      ],
      aka: [
        "Illageralt",
        "Illager alphabet",
        "Illager runes",
        "Minecraft Illager script",
        "Minecraft Dungeons alphabet",
        "Alphabet Illageralt",
        "ecriture-illageralt",
        "Illageralt runes",
        "Pillager script",
        "Minecraft rune cipher",
        "灾厄村民字母",
        "我的世界灾厄文字",
      ],
    },
  },

  "sym-gf-alchimie": {
    zh: {
      what: "**怪诞小镇炼金密码（Alchemic / Cipheric）** 出自《怪诞小镇》衍生书籍《比尔之书（*Gravity Falls: The Book of Bill*）》。最初粉丝将其暂称为 *Cipheric*，随后确认其字形来源于 Gilles Le Corre 创作的 *1651 Alchemy* 炼金符号字体。",
      principle: "该密码是对 $26$ 个英文字母 `A–Z` 的一对一单表替换（不包含数字或标点）。由于 *1651 Alchemy* 字体中各字母槽位并非全部对应标准 Unicode 炼金符号区块（`U+1F700`），本工具直接使用全部 $26$ 张未重绘原图驱动视觉符号键盘与图符输出，并在纯文本层采用 `[GFA:A]..[GFA:Z]` 无损载体，确保跨平台零缺字往返。",
      usage: "无参数。编码仅接受 `A–Z`（自动转大写）及空格/换行，数字与标点会显式报错；解码粘贴 `[GFA:X]` 载体或使用**图片点选**键盘对照原图输入。\n\n```text\n编码: BILL -> [GFA:B][GFA:I][GFA:L][GFA:L]\n解码: [GFA:B][GFA:I][GFA:L][GFA:L] -> BILL\n```",
      examples: [
        runEx("BILL", "[GFA:B][GFA:I][GFA:L][GFA:L]", "encode"),
        runEx("[GFA:B][GFA:I][GFA:L][GFA:L]", "BILL", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFA}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFA:A]},\\dots,\\texttt{[GFA:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26 字母炼金字形单表双射",
        },
      ],
      tips: [
        "字形主要由圆圈、竖横短线、十字 `+` 与少量三角形构成，明显区别于《怪诞小镇》的卢恩符文或棱镜密码。",
        "遇到《比尔之书》插图或 ARG 线索中的炼金样式密文时，优先对照本字母表。",
        "如原文含数字或标点，需先去除或改写为英文单词再编码。",
      ],
      aka: [
        "怪诞小镇炼金密码",
        "比尔之书炼金密码",
        "Gravity Falls Alchemic",
        "Gravity Falls Alchemy",
        "Gravity Falls Cipheric",
        "Alchemic cipher",
        "Cipheric code",
        "1651 Alchemy cipher",
        "The Book of Bill alchemy",
        "gravity-falls-alchimie",
        "重力泉炼金符",
        "神秘小镇大冒险炼金码",
      ],
    },
    en: {
      what: "The **Gravity Falls Alchemic (Cipheric) Cipher** appears in *Gravity Falls: The Book of Bill*. Fans initially nicknamed it *Cipheric* before identifying its glyphs as drawn from the *1651 Alchemy* typeface by Gilles Le Corre.",
      principle: "It is a monoalphabetic substitution mapping the $26$ Latin letters `A–Z` to $26$ alchemical emblems (digits and punctuation are not supported). Because custom font assignments do not map cleanly to the Unicode Alchemical Symbols block (`U+1F700`), this entry renders all $26$ unaltered PNGs in the symbol keyboard and output strip while serializing to explicit `[GFA:A]..[GFA:Z]` carrier tokens.",
      usage: "No parameters. Encode letters `A–Z` (case-insensitive) plus spaces/newlines; decode `[GFA:X]` tokens or click matching glyphs on the visual keyboard.\n\n```text\nEncode: BILL -> [GFA:B][GFA:I][GFA:L][GFA:L]\nDecode: [GFA:B][GFA:I][GFA:L][GFA:L] -> BILL\n```",
      examples: [
        runEx("BILL", "[GFA:B][GFA:I][GFA:L][GFA:L]", "encode"),
        runEx("[GFA:B][GFA:I][GFA:L][GFA:L]", "BILL", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFA}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFA:A]},\\dots,\\texttt{[GFA:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter monoalphabetic bijection for the Alchemic glyph set",
        },
      ],
      tips: [
        "Glyphs consist mainly of circles, bars, plus-shaped crosses, and occasional triangles.",
        "Always confirm whether a *Book of Bill* cryptogram uses Alchemic, Runic, Theraprism, or Bros' Code before transcribing.",
        "Non-letter characters are strictly rejected to reflect the 26-letter alphabet.",
      ],
      aka: [
        "Gravity Falls Alchemic",
        "Gravity Falls Alchemy",
        "Gravity Falls Cipheric",
        "Alchemic cipher",
        "Cipheric code",
        "1651 Alchemy font cipher",
        "The Book of Bill alchemy",
        "Code Gravity Falls Alchimie",
        "gravity-falls-alchimie",
        "Bill Book Alchemic",
        "怪诞小镇炼金密码",
        "比尔之书炼金码",
      ],
    },
  },

  "sym-gf-auteur": {
    zh: {
      what: "**怪诞小镇作者密码（Author's Cipher）** 出自《怪诞小镇》动画剧集与设定日志，是日志作者福特·派恩斯（Ford Pines，斯坦·派恩斯的孪生兄弟）用于记录跨维度研究笔记的专属图形字母表。",
      principle: "本表包含 $26$ 个象形几何符号，与 `A–Z` 构成一对一替换（无数字与标点）。原图字形并无标准 Unicode 编码，因此工具在符号键盘与输出条展示 $26$ 张未重绘原图，在文本层使用 `[GFAU:A]..[GFAU:Z]` 作为无损兼容载体，以与比尔密码（`[GFB:*]`）和三号日志复合密码（`[GFJ3:*]`）清晰隔离。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[GFAU:X]` 载体或点击原图符号键盘。若遇镜像书写密文，请先辨认反转字形并在 Recipe 中串联文本倒序。\n\n```text\n编码: JOURNAL -> [GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L]\n解码: [GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L] -> JOURNAL\n```",
      examples: [
        runEx("JOURNAL", "[GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L]", "encode"),
        runEx("[GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L]", "JOURNAL", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFAU}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFAU:A]},\\dots,\\texttt{[GFAU:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "作者密码 26 字母双射",
        },
      ],
      tips: [
        "部分原著密文采用**镜像书写**（符号左右翻转且文本从右向左阅读），辨形时务必检查是否左右镜像。",
        "作者密码与比尔密码（`sym-gf-bill-crypto`）及三号日志复合密码（`sym-gf-journal-3`）共享部分外观相近的象形元素，需对照具体字母表区分。",
        "若解出字母串仍不可读，可尝试叠加凯撒、阿特巴什或维吉尼亚（《怪诞小镇》常用二次加密层）。",
      ],
      aka: [
        "怪诞小镇作者密码",
        "福特密码",
        "Author's Cipher",
        "Gravity Falls Author",
        "Ford Pines cipher",
        "Chiffre de l'Auteur",
        "gravity-falls-auteur",
        "Gravity Falls Ford",
        "Author substitution",
        "重力泉作者码",
        "神秘小镇大冒险作者密码",
        "斯坦福德密码",
      ],
    },
    en: {
      what: "The **Gravity Falls Author's Cipher** is the personal symbol substitution used by Ford Pines (the revealed author of the Journals in *Gravity Falls* Season 2) across the animated series and tie-in books.",
      principle: "Each of the $26$ Latin letters `A–Z` maps bijectively to one hieroglyph-like symbol (no digits or punctuation). Because the script has no Unicode representation, this entry exposes all $26$ unaltered PNGs via the visual symbol keyboard and uses `[GFAU:A]..[GFAU:Z]` as its explicit lossless text carrier.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[GFAU:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: JOURNAL -> [GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L]\nDecode: [GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L] -> JOURNAL\n```",
      examples: [
        runEx("JOURNAL", "[GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L]", "encode"),
        runEx("[GFAU:J][GFAU:O][GFAU:U][GFAU:R][GFAU:N][GFAU:A][GFAU:L]", "JOURNAL", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFAU}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFAU:A]},\\dots,\\texttt{[GFAU:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter bijection for Ford Pines's Author alphabet",
        },
      ],
      tips: [
        "Several canon cryptograms are mirror-written (horizontally flipped glyphs reading right-to-left); reverse the letter sequence if needed.",
        "Some glyphs visually resemble Bill Cipher or Journal 3 Combined symbols—verify the chart before transcribing.",
        "If the decoded text still looks scrambled, test a second Caesar, Atbash, or Vigenere layer.",
      ],
      aka: [
        "Gravity Falls Author",
        "Author's Cipher",
        "Ford Pines cipher",
        "Chiffre de l'Auteur",
        "gravity-falls-auteur",
        "Author symbol alphabet",
        "Gravity Falls Ford cipher",
        "Stanford Pines cipher",
        "Journal author symbols",
        "The Author code",
        "怪诞小镇作者密码",
        "福特密码",
      ],
    },
  },

  "sym-gf-bill-crypto": {
    zh: {
      what: "**怪诞小镇比尔密码（Bill Cipher / Fordese）** 是《怪诞小镇》主要反派比尔·赛弗（Bill Cipher，法译 Bill Crypto）在动画与《三号日志》中使用的标志性符号替换字母表。因日志中一段密文译作 `I CALL THIS FORDESE`，该字母表亦常被称为 *Fordese*。",
      principle: "字母表由 $26$ 个象形几何符号构成，严格一一对应 `A–Z`（不含数字或标点）。无官方 Unicode 码位，本工具以 $26$ 张未重绘原图提供符号键盘与图符输出，文本层采用 `[GFB:A]..[GFB:Z]` 无损载体。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[GFB:X]` 载体或点击原图符号键盘。\n\n```text\n编码: GRAVITY -> [GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y]\n解码: [GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y] -> GRAVITY\n```",
      examples: [
        runEx("GRAVITY", "[GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y]", "encode"),
        runEx("[GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y]", "GRAVITY", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFB}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFB:A]},\\dots,\\texttt{[GFB:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "比尔密码（Fordese）26 字母单表替换",
        },
      ],
      tips: [
        "独眼三角戴礼帽领结的比尔形象常作为谜面线索提示使用本套符号。",
        "剧中部分比尔密文会额外叠加凯撒位移或单表替换，还原字母后如仍为乱码可继续用古典密码分析。",
        "部分字符与作者密码及三号日志复合密码近似或相同，请勿混用载体前缀。",
      ],
      aka: [
        "怪诞小镇比尔密码",
        "比尔赛弗密码",
        "Bill Cipher symbol",
        "Bill Crypto",
        "Fordese",
        "Gravity Falls Bill Cipher",
        "Chiffre de Bill Crypto",
        "gravity-falls-bill-crypto",
        "Bill substitution alphabet",
        "重力泉比尔码",
        "神秘小镇大冒险比尔密码",
        "比尔象形字母",
      ],
    },
    en: {
      what: "The **Gravity Falls Bill Cipher (Fordese)** is the signature substitution alphabet used by the show's main antagonist, Bill Cipher, across *Gravity Falls* episodes and *Journal 3*. A canon message translating to `I CALL THIS FORDESE` gave the script its alternate name *Fordese*.",
      principle: "It maps the $26$ Latin letters `A–Z` bijectively to $26$ hieroglyph-style symbols (no digits or punctuation). Without a Unicode standard block, this entry binds all $26$ unaltered PNGs to the visual keyboard and pictorial output strip while representing ciphertext textually as `[GFB:A]..[GFB:Z]`.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[GFB:X]` carrier strings or select glyphs from the Visual Symbols keyboard.\n\n```text\nEncode: GRAVITY -> [GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y]\nDecode: [GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y] -> GRAVITY\n```",
      examples: [
        runEx("GRAVITY", "[GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y]", "encode"),
        runEx("[GFB:G][GFB:R][GFB:A][GFB:V][GFB:I][GFB:T][GFB:Y]", "GRAVITY", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFB}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFB:A]},\\dots,\\texttt{[GFB:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter bijection for Bill Cipher / Fordese",
        },
      ],
      tips: [
        "Some canon cryptograms stack a Caesar shift or second monoalphabetic cipher underneath Bill's glyphs.",
        "Several symbols overlap visually with the Author and Journal 3 Combined alphabets; verify against the Bill chart.",
        "Triangle-with-one-eye motifs are a strong hint toward Bill Cipher.",
      ],
      aka: [
        "Bill Cipher alphabet",
        "Bill Crypto",
        "Fordese",
        "Gravity Falls Bill",
        "Chiffre de Bill Crypto",
        "gravity-falls-bill-crypto",
        "Bill Cipher symbols",
        "Bill substitution cipher",
        "Gravity Falls symbol cipher",
        "Fordese alphabet",
        "怪诞小镇比尔密码",
        "比尔赛弗密码",
      ],
    },
  },

  "sym-gf-code-freres": {
    zh: {
      what: "**怪诞小镇兄弟密码（Bros' Secret Code）** 出自《比尔之书（*The Book of Bill*）》第 161 页一张展示童年斯坦利与福特的照片旁。原书页面上的对照表因画面裁切而不完整，仅公开并确认了 **23 个字母**（`A–V` 与 `Y`）。",
      principle: "为严格忠实于已验证原图集、不凭空臆造缺失槽位，本算子仅支持 $23$ 个已确认字母 $\\Sigma_{\\mathrm{GFBR}} = \\{\\texttt{A..V}, \\texttt{Y}\\}$，**显式拒绝 `W`、`X`、`Z`** 以及数字和标点。尽管许多符号外观接近常见象形/几何 Unicode 图形（但细节不同，例如原图手掌是福特标志性的六指而非五指），本工具仍以 $23$ 张未重绘原图呈现真实形态，并以 `[GFBR:X]` 作为无损文本载体。",
      usage: "无参数。编码仅接受 `A–V`、`Y` 及空白（遇到 `W/X/Z` 立即报错提示）；解码粘贴 `[GFBR:X]` 载体或点选原图符号键盘。\n\n```text\n编码: BROS -> [GFBR:B][GFBR:R][GFBR:O][GFBR:S]\n解码: [GFBR:B][GFBR:R][GFBR:O][GFBR:S] -> BROS\n```",
      examples: [
        runEx("BROS", "[GFBR:B][GFBR:R][GFBR:O][GFBR:S]", "encode"),
        runEx("[GFBR:B][GFBR:R][GFBR:O][GFBR:S]", "BROS", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GFBR}}| = |\\{\\texttt{A..Z}\\} \\setminus \\{\\texttt{W},\\texttt{X},\\texttt{Z}\\}| = 23",
          caption: "已验证兄弟密码有效字母域（不含 W、X、Z）",
        },
      ],
      tips: [
        "原图中的日常简笔画（含六指手掌、几何图标等）与近似 Unicode 表情或符号细节并不完全等价，请以未重绘原图为准。",
        "原书第 161 页被裁切，社区曾尝试从零散密文推断缺失字母，但本工具只收录已落盘核验的 23 张原图。",
        "编码时若输入 `W`、`X`、`Z`，会显式报错而非静默丢弃或猜测替代。",
      ],
      aka: [
        "怪诞小镇兄弟密码",
        "兄弟秘密代码",
        "Bros Secret Code",
        "Bros' Secret Code",
        "Gravity Falls Bros Code",
        "Code des Freres",
        "Code des Frères",
        "gravity-falls-code-freres",
        "Stanley and Ford code",
        "The Book of Bill p161",
        "重力泉兄弟码",
        "神秘小镇大冒险兄弟密码",
      ],
    },
    en: {
      what: "The **Gravity Falls Bros' Secret Code** appears on page 161 of *The Book of Bill* alongside a childhood photo of twins Stanley and Ford Pines. Because the reference chart in the printed artwork is cropped, only **23 letters** (`A–V` and `Y`) are present in the verified glyph set.",
      principle: "To honor the exact verified inventory without inventing unconfirmed glyphs, this codec strictly restricts its alphabet to $\\Sigma_{\\mathrm{GFBR}} = \\{\\texttt{A..V}, \\texttt{Y}\\}$ ($23$ letters) and explicitly rejects `W`, `X`, `Z`, digits, and punctuation. Although many symbols resemble familiar pictograms, visual details differ from Unicode approximations (notably Ford's six-fingered hand versus a five-fingered emoji), so all $23$ unaltered PNGs are paired with `[GFBR:X]` carrier tokens.",
      usage: "No parameters. Encode letters `A–V` and `Y` plus whitespace (`W`, `X`, `Z` throw an error); decode `[GFBR:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: BROS -> [GFBR:B][GFBR:R][GFBR:O][GFBR:S]\nDecode: [GFBR:B][GFBR:R][GFBR:O][GFBR:S] -> BROS\n```",
      examples: [
        runEx("BROS", "[GFBR:B][GFBR:R][GFBR:O][GFBR:S]", "encode"),
        runEx("[GFBR:B][GFBR:R][GFBR:O][GFBR:S]", "BROS", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GFBR}}| = |\\{\\texttt{A..Z}\\} \\setminus \\{\\texttt{W},\\texttt{X},\\texttt{Z}\\}| = 23",
          caption: "Verified 23-letter Bros' Secret Code domain (excluding W, X, Z)",
        },
      ],
      tips: [
        "Do not substitute rough Unicode emoji for the original artwork—small details like six fingers matter when matching screenshots.",
        "Attempting to encode `W`, `X`, or `Z` fails explicitly instead of silently dropping characters.",
        "Page 161 of *The Book of Bill* is the primary canon clue pointing to this cipher.",
      ],
      aka: [
        "Bros Secret Code",
        "Bros' Secret Code",
        "Gravity Falls Bros Code",
        "Code Gravity Falls Freres",
        "Code des Freres",
        "gravity-falls-code-freres",
        "Stanley Ford secret code",
        "Book of Bill p161 cipher",
        "Pines twins cipher",
        "23-letter Gravity Falls cipher",
        "怪诞小镇兄弟密码",
        "兄弟秘密代码",
      ],
    },
  },

  "sym-gf-couleurs": {
    zh: {
      what: "**怪诞小镇色块密码（Color Code）** 出自《比尔之书（*The Book of Bill*）》与配套网站 `thisisnotawebsitedotcom`，以 $26$ 种彼此区分的纯色方块依次替代英文字母 `A–Z`。",
      principle: "所有 $26$ 张未重绘色块原图的中心像素 RGB 十六进制值均两两互异（如 `A=[#00C2E2]`、`B=[#01B400]`、`E=[#FE2A17]`、`Z=[#FF9C2A]`）。本算子直接采用精确 RGB 十六进制 `[#RRGGBB]` 作为文本载体（解码同时兼容不区分大小写及无括号空格分隔的 `#RRGGBB` 列表），并与 $26$ 张原始色块 PNG 一一绑定。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行，输出 `[#RRGGBB]` 载体并在图符输出条渲染真实色块；解码可点选色块键盘、粘贴 `[#RRGGBB]` 串，或粘贴空格分隔的 `#01B400 #FFE745 ...`。\n\n```text\n编码: COLORS -> [#9F3982][#B7EFFB][#0713D3][#B7EFFB][#E39BE4][#FFFCF3]\n解码: #01B400 #FFE745 #0713D3 #0713D3 -> BILL\n```",
      examples: [
        runEx("COLORS", "[#9F3982][#B7EFFB][#0713D3][#B7EFFB][#E39BE4][#FFFCF3]", "encode"),
        runEx("[#9F3982][#B7EFFB][#0713D3][#B7EFFB][#E39BE4][#FFFCF3]", "COLORS", "decode"),
        runEx("#01B400 #FFE745 #0713D3 #0713D3", "BILL", "decode"),
      ],
      formulas: [
        {
          tex: "c \\mapsto (R_c, G_c, B_c) \\in \\{0,\\dots,255\\}^3,\\quad |\\{(R_c,G_c,B_c)\\}| = 26",
          caption: "26 个字母对应 26 个互不相同的 RGB 参考色值",
        },
      ],
      tips: [
        "纸质书印刷与显示器截图往往存在色差；面对实拍照片时建议打开**图片点选**色块键盘目视比对，而非要求像素十六进制逐位一致。",
        "原著中有时会用更宽的色块矩形表示词尾边界，解码后可按英文语义切分词间空格。",
        "不存在于参考表中的 `#RRGGBB`（例如 `#000000`）会在解码时显式报错，避免误匹配。",
      ],
      aka: [
        "怪诞小镇色块密码",
        "怪诞小镇颜色密码",
        "Gravity Falls Color Code",
        "Gravity Falls Colors",
        "Code Couleurs Gravity Falls",
        "gravity-falls-couleurs",
        "Book of Bill color cipher",
        "thisisnotawebsitedotcom colors",
        "26色块替换",
        "比尔之书颜色码",
        "重力泉色块码",
        "Color substitution Gravity Falls",
      ],
    },
    en: {
      what: "The **Gravity Falls Color Code** comes from *The Book of Bill* and the tie-in site `thisisnotawebsitedotcom`, replacing the $26$ Latin letters `A–Z` with $26$ distinct solid color tiles.",
      principle: "Each of the $26$ unaltered reference PNG tiles has a unique center-pixel 24-bit RGB hex value (e.g., `A=[#00C2E2]`, `B=[#01B400]`, `E=[#FE2A17]`, `Z=[#FF9C2A]`). This codec serializes letters directly to those verified `[#RRGGBB]` tokens (decoding also accepts case-insensitive space-separated `#RRGGBB` lists) while rendering the original color PNGs on the visual keyboard and output strip.",
      usage: "No parameters. Encode `A–Z` and whitespace to `[#RRGGBB]` tokens plus a visual color strip; decode via the visual color keyboard, `[#RRGGBB]` tokens, or bare space-separated `#RRGGBB` values.\n\n```text\nEncode: COLORS -> [#9F3982][#B7EFFB][#0713D3][#B7EFFB][#E39BE4][#FFFCF3]\nDecode: #01B400 #FFE745 #0713D3 #0713D3 -> BILL\n```",
      examples: [
        runEx("COLORS", "[#9F3982][#B7EFFB][#0713D3][#B7EFFB][#E39BE4][#FFFCF3]", "encode"),
        runEx("[#9F3982][#B7EFFB][#0713D3][#B7EFFB][#E39BE4][#FFFCF3]", "COLORS", "decode"),
        runEx("#01B400 #FFE745 #0713D3 #0713D3", "BILL", "decode"),
      ],
      formulas: [
        {
          tex: "c \\mapsto (R_c, G_c, B_c) \\in \\{0,\\dots,255\\}^3,\\quad |\\{(R_c,G_c,B_c)\\}| = 26",
          caption: "All 26 reference color tiles map to unique 24-bit RGB triples",
        },
      ],
      tips: [
        "Printed book pages and photographs can shift slightly in hue—use the Visual Symbols color palette to match tiles visually.",
        "Canon messages sometimes widen a colored rectangle to mark word endings.",
        "Any hex code outside the 26 verified reference colors is rejected explicitly on decode.",
      ],
      aka: [
        "Gravity Falls Color Code",
        "Gravity Falls Colors",
        "Code Couleurs Gravity Falls",
        "gravity-falls-couleurs",
        "Book of Bill color code",
        "thisisnotawebsitedotcom color cipher",
        "Gravity Falls RGB cipher",
        "Color block cipher",
        "Bill color substitution",
        "Colors alphabet Gravity Falls",
        "怪诞小镇色块密码",
        "怪诞小镇颜色密码",
      ],
    },
  },

  "sym-gf-journal-3": {
    zh: {
      what: "**怪诞小镇三号日志复合密码（Journal 3 / Combined Cipher）** 出自《怪诞小镇》动画与精装版《三号日志》，它将比尔密码与作者密码的部分符号整合进一套 $26$ 字母替换体系，在原著中以标注序号 $1\\text{–}26$（类似 A1Z26）的同心圆盘图呈现。",
      principle: "复合表对 $26$ 个英文字母 `A–Z` 逐一映射（不含数字与标点）。本工具收录全部 $26$ 张未重绘原图用于符号键盘与图符输出，文本层采用独立前缀 `[GFJ3:A]..[GFJ3:Z]` 避免与纯比尔密码（`[GFB:*]`）或纯作者密码（`[GFAU:*]`）混淆。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[GFJ3:X]` 载体或打开**图片点选**键盘点击对应图符。\n\n```text\n编码: JOURNAL -> [GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L]\n解码: [GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L] -> JOURNAL\n```",
      examples: [
        runEx("JOURNAL", "[GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L]", "encode"),
        runEx("[GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L]", "JOURNAL", "decode"),
      ],
      formulas: [
        {
          tex: "k \\in \\{1,\\dots,26\\} \\leftrightarrow L_k \\in \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\leftrightarrow \\texttt{[GFJ3:}L_k\\texttt{]}",
          caption: "三号日志同心圆盘 1..26 编号与复合符号表双射",
        },
      ],
      tips: [
        "若同一段《怪诞小镇》密文同时出现比尔密码和作者密码里的典型字形，通常正是本套三号日志复合密码。",
        "原著同心圆盘旁标有 $1\\text{–}26$ 数字索引，可与 A1Z26 编号对照核验。",
        "单表替换不含密钥，仅支持 26 个基本英文字母。",
      ],
      aka: [
        "怪诞小镇三号日志密码",
        "三号日志复合密码",
        "Journal 3 Cipher",
        "Gravity Falls Journal 3",
        "Combined Cipher Gravity Falls",
        "Chiffre du Journal 3",
        "gravity-falls-journal-3",
        "Combined symbol cipher",
        "Journal 3 wheel cipher",
        "重力泉三号日志码",
        "神秘小镇大冒险日志3密码",
        "Journal 3 alphabet",
      ],
    },
    en: {
      what: "The **Gravity Falls Journal 3 (Combined) Cipher** appears in *Journal 3* and combines symbols drawn from both Bill Cipher's alphabet and the Author's alphabet into a single $26$-letter system, originally illustrated on concentric rings numbered $1\\text{–}26$ (A1Z26 style).",
      principle: "Each letter `A–Z` maps bijectively to one combined glyph (digits and punctuation are unsupported). All $26$ unaltered PNGs power the visual symbol keyboard and pictorial output strip, serialized textually as `[GFJ3:A]..[GFJ3:Z]` so carrier strings stay disjoint from pure Bill (`[GFB:*]`) or Author (`[GFAU:*]`) tokens.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[GFJ3:X]` tokens or click unaltered glyphs in the Visual Symbols keyboard.\n\n```text\nEncode: JOURNAL -> [GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L]\nDecode: [GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L] -> JOURNAL\n```",
      examples: [
        runEx("JOURNAL", "[GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L]", "encode"),
        runEx("[GFJ3:J][GFJ3:O][GFJ3:U][GFJ3:R][GFJ3:N][GFJ3:A][GFJ3:L]", "JOURNAL", "decode"),
      ],
      formulas: [
        {
          tex: "k \\in \\{1,\\dots,26\\} \\leftrightarrow L_k \\in \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\leftrightarrow \\texttt{[GFJ3:}L_k\\texttt{]}",
          caption: "Concentric dial 1..26 indexing mapped to Journal 3 combined glyphs",
        },
      ],
      tips: [
        "When a *Gravity Falls* cryptogram mixes Bill-style and Author-style glyphs in the same sentence, check Journal 3 Combined first.",
        "The canon concentric wheel pairs each glyph with its 1–26 A1Z26 rank.",
        "Digits and punctuation are rejected explicitly.",
      ],
      aka: [
        "Gravity Falls Journal 3",
        "Journal 3 Cipher",
        "Combined Cipher Gravity Falls",
        "Chiffre du Journal 3",
        "gravity-falls-journal-3",
        "Journal 3 wheel",
        "Bill Author combined cipher",
        "Gravity Falls combined alphabet",
        "Journal Three cipher",
        "GF Journal 3 symbols",
        "怪诞小镇三号日志密码",
        "三号日志复合密码",
      ],
    },
  },

  "sym-gf-rune": {
    zh: {
      what: "**怪诞小镇卢恩符文密码（Runic / Cipherstition）** 出自《比尔之书（*The Book of Bill*）》。该字母表在第 111 页名为 *Cipherstition*（由 *cipher* 与 *superstition* 合成）的墓碑插图上完整揭晓，造型借鉴北欧石刻卢恩文字。",
      principle: "尽管外观仿古北欧卢恩，它实际上是专为该书设计的 $26$ 字母现代单表替换（`A–Z`），与历史古弗萨克（Elder Futhark，24 符）或 Unicode 卢恩区块（`U+16A0..U+16FF`）并非同一码表。本工具保留全部 $26$ 张未重绘原图，文本层以 `[GFR:A]..[GFR:Z]` 无损序列化。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[GFR:X]` 载体或通过**图片点选**符号键盘输入。\n\n```text\n编码: RUNE -> [GFR:R][GFR:U][GFR:N][GFR:E]\n解码: [GFR:R][GFR:U][GFR:N][GFR:E] -> RUNE\n```",
      examples: [
        runEx("RUNE", "[GFR:R][GFR:U][GFR:N][GFR:E]", "encode"),
        runEx("[GFR:R][GFR:U][GFR:N][GFR:E]", "RUNE", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFR}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFR:A]},\\dots,\\texttt{[GFR:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "Cipherstition 26 符卢恩风字母表双射",
        },
      ],
      tips: [
        "字形由尖锐折角与直线笔画构成，极具石刻风格；但请勿直接套用古弗萨克（Elder/Younger Futhark）对照表。",
        "书中提示词 *Cipherstition* 或第 111 页墓碑图均指向本字母表。",
        "仅支持 26 个英文字母，不含数字和标点。",
      ],
      aka: [
        "怪诞小镇卢恩符文",
        "比尔之书符文密码",
        "Gravity Falls Runic",
        "Gravity Falls Rune",
        "Cipherstition",
        "Cipherstition runes",
        "Book of Bill p111 runes",
        "gravity-falls-rune",
        "Gravity Falls tombstone cipher",
        "重力泉符文码",
        "神秘小镇大冒险卢恩码",
        "Code Gravity Falls Runes",
      ],
    },
    en: {
      what: "The **Gravity Falls Runic (Cipherstition) Cipher** appears in *The Book of Bill*, where its complete alphabet is carved onto a tombstone on page 111 titled *Cipherstition* (a portmanteau of *cipher* and *superstition*).",
      principle: "Although visually inspired by Norse runes, this is a fictional $26$-letter English substitution (`A–Z`) and does not correspond to historical Elder/Younger Futhark or Unicode Runic (`U+16A0..U+16FF`). All $26$ unaltered PNGs drive the visual symbol keyboard and pictorial output strip, serialized textually as `[GFR:A]..[GFR:Z]`.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[GFR:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: RUNE -> [GFR:R][GFR:U][GFR:N][GFR:E]\nDecode: [GFR:R][GFR:U][GFR:N][GFR:E] -> RUNE\n```",
      examples: [
        runEx("RUNE", "[GFR:R][GFR:U][GFR:N][GFR:E]", "encode"),
        runEx("[GFR:R][GFR:U][GFR:N][GFR:E]", "RUNE", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{GFR}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[GFR:A]},\\dots,\\texttt{[GFR:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter bijection for the Cipherstition runic alphabet",
        },
      ],
      tips: [
        "Angular straight-line stone-carved strokes separate Runic from Alchemic's curved circles and crosses.",
        "Do not confuse with historical Elder Futhark (24 runes); use this dedicated 26-letter chart for *The Book of Bill*.",
        "Digits and punctuation are rejected explicitly.",
      ],
      aka: [
        "Gravity Falls Runic",
        "Gravity Falls Rune",
        "Cipherstition",
        "Cipherstition runes",
        "Code Gravity Falls Runes",
        "gravity-falls-rune",
        "Book of Bill p111",
        "Gravity Falls tombstone runes",
        "Bill Book runes",
        "GF Runic cipher",
        "怪诞小镇卢恩符文",
        "比尔之书符文密码",
      ],
    },
  },

  "sym-gf-theraprisme": {
    zh: {
      what: "**怪诞小镇疗愈棱镜密码（Theraprism）** 最早以符号形式现身于《怪诞小镇》第二季第 15 集《最后的梅宝角兽（*The Last Mabelcorn*）》福特的噩梦场景中，并在《比尔之书》的 4 段密文中得以系统破译。在设定里，Theraprism 是收容并改造已逝实体（包括比尔）的超时空康复机构。",
      principle: "原著仅出现从 `A` 到 `Y` 的 **25 个字母**，字母 `Z` 从未现身，亦无数字与标点对应。本工具严格遵循 $25$ 符域 $\\Sigma_{\\mathrm{GFT}} = \\{\\texttt{A..Y}\\}$，输入 `Z` 时显式报错，绝不编造第 26 张图符；全部 $25$ 张未重绘原图绑定至 `[GFT:A]..[GFT:Y]` 无损载体。",
      usage: "无参数。编码仅支持 `A–Y`（`Z` 与数字/标点会报错）及空格/换行；解码粘贴 `[GFT:X]` 载体或点选原图符号键盘。\n\n```text\n编码: FORD -> [GFT:F][GFT:O][GFT:R][GFT:D]\n解码: [GFT:F][GFT:O][GFT:R][GFT:D] -> FORD\n```",
      examples: [
        runEx("FORD", "[GFT:F][GFT:O][GFT:R][GFT:D]", "encode"),
        runEx("[GFT:F][GFT:O][GFT:R][GFT:D]", "FORD", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GFT}}| = |\\{\\texttt{A..Z}\\} \\setminus \\{\\texttt{Z}\\}| = 25",
          caption: "Theraprism 25 字母有效域（原著不含 Z）",
        },
      ],
      tips: [
        "符号形态混杂几何图形（圆、三角、方框）、小图标（星形、箭头）与曲线线条，缺乏统一笔划规律，使用原图键盘比肉眼记忆更可靠。",
        "遇到含 `Z` 的明文会明确报错，反映原著对照表未定义 `Z` 的事实。",
        "线索提及《最后的梅宝角兽》或疗愈棱镜轮盘图时优先使用本入口。",
      ],
      aka: [
        "怪诞小镇疗愈棱镜密码",
        "疗愈棱镜字母",
        "Theraprism",
        "Theraprism cipher",
        "Gravity Falls Theraprism",
        "Code Theraprism",
        "gravity-falls-theraprisme",
        "The Last Mabelcorn cipher",
        "Ford nightmare symbols",
        "Book of Bill Theraprism",
        "重力泉棱镜码",
        "神秘小镇大冒险疗愈棱镜",
      ],
    },
    en: {
      what: "The **Gravity Falls Theraprism Cipher** first appeared briefly in Season 2, Episode 15 (*The Last Mabelcorn*) during Ford's nightmare and later featured in four cryptograms in *The Book of Bill*. In lore, the Theraprism is an interdimensional rehabilitation facility for deceased beings such as Bill Cipher.",
      principle: "Only **25 letters** (`A–Y`) are attested in canon; `Z`, digits, and punctuation never appear. This codec strictly enforces $\\Sigma_{\\mathrm{GFT}} = \\{\\texttt{A..Y}\\}$—rejecting `Z` rather than fabricating a 26th glyph—while pairing all $25$ unaltered PNGs with `[GFT:A]..[GFT:Y]` carrier tokens.",
      usage: "No parameters. Encode `A–Y` and whitespace (`Z` throws an error); decode `[GFT:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: FORD -> [GFT:F][GFT:O][GFT:R][GFT:D]\nDecode: [GFT:F][GFT:O][GFT:R][GFT:D] -> FORD\n```",
      examples: [
        runEx("FORD", "[GFT:F][GFT:O][GFT:R][GFT:D]", "encode"),
        runEx("[GFT:F][GFT:O][GFT:R][GFT:D]", "FORD", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GFT}}| = |\\{\\texttt{A..Z}\\} \\setminus \\{\\texttt{Z}\\}| = 25",
          caption: "Canon 25-letter Theraprism domain (Z is absent)",
        },
      ],
      tips: [
        "Glyph shapes mix geometric figures, stars, arrows, and freeform curves with no uniform stroke rule.",
        "Encoding `Z` raises a descriptive error matching the 25-glyph canon reference.",
        "References to *The Last Mabelcorn* or the Theraprism wheel indicate this script.",
      ],
      aka: [
        "Theraprism",
        "Theraprism cipher",
        "Gravity Falls Theraprism",
        "Code Gravity Falls Theraprism",
        "gravity-falls-theraprisme",
        "The Last Mabelcorn symbols",
        "Ford nightmare cipher",
        "Book of Bill Theraprism",
        "Theraprism wheel cipher",
        "25-letter Gravity Falls cipher",
        "怪诞小镇疗愈棱镜密码",
        "疗愈棱镜字母",
      ],
    },
  },

  "sym-horloge-semaphore": {
    zh: {
      what: "**时钟旗语（Semaphore Clock / Horloge Sémaphore）** 将国际海事双旗旗语（Flag Semaphore）的 8 个手臂方位直观转译到模拟钟表的表盘上，用时针与分针指向的夹角组合表示 $26$ 个英文字母 `A–Z`。",
      principle: "8 个标准旗语方向每隔 $45^\\circ$ 分布，对应表盘上的 $8$ 个离散刻度：`12:00`（$0^\\circ$）、`1:30`（$45^\\circ$）、`3:00`（$90^\\circ$）、`4:30`（$135^\\circ$）、`6:00`（$180^\\circ$）、`7:30`（$225^\\circ$）、`9:00`（$270^\\circ$）、`10:30`（$315^\\circ$）。两根互异指针的无序组合共有 $\\binom{8}{2} = 28$ 种，其中 $26$ 种一一对应 `A–Z`（剩余 `12:00+1:30` 与 `4:30+10:30` 在传统旗语中作数字切换与取消信号，本字母表拒绝解码）。编码输出规范顺时针序载体 `[h1+h2]`，解码自动忽略双针先后顺序并兼容无括号空格分隔。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行，输出双针时刻对并展示 26 张未重绘表盘原图；解码可点选表盘键盘、粘贴 `[h1+h2]`，或直接输入无括号双针时刻（如 `10:30+12:00 10:30+7:30`）。\n\n```text\n编码: CLOCK -> [6:00+10:30][1:30+7:30][9:00+10:30][6:00+10:30][12:00+7:30]\n解码: 10:30+12:00 10:30+7:30 7:30+3:00 6:00+1:30 -> TIME\n```",
      examples: [
        runEx("CLOCK", "[6:00+10:30][1:30+7:30][9:00+10:30][6:00+10:30][12:00+7:30]", "encode"),
        runEx("[6:00+10:30][1:30+7:30][9:00+10:30][6:00+10:30][12:00+7:30]", "CLOCK", "decode"),
        runEx("10:30+12:00 10:30+7:30 7:30+3:00 6:00+1:30", "TIME", "decode"),
      ],
      formulas: [
        {
          tex: "\\theta_k = 45^{\\circ} \\cdot k,\\quad k \\in \\{0,1,2,3,4,5,6,7\\}",
          caption: "8 个标准旗语方位角（对应表盘 12:00 起每 1.5 小时一档）",
        },
        {
          tex: "\\binom{8}{2} = 28 = 26_{\\mathrm{A\\text{-}Z}} + 2_{\\mathrm{control}}",
          caption: "双针无序对总数（26 字母 + 2 个控制位）",
        },
      ],
      tips: [
        "解码与时针、分针哪根长哪根短无关：例如 `6:00+12:00` 与 `12:00+6:00` 均唯一解出 `D`。",
        "普通机械表指针连续滑动时常出现“不合真实走时规律的指针夹角”，这正是识别时钟旗语谜题的重要特征。",
        "注意区别于普通的 12 整点“时钟密码（Clock Cipher）”：时钟旗语必成 $45^\\circ$ 整数倍且基于双针组合而非单针小时数。",
      ],
      aka: [
        "时钟旗语",
        "表盘旗语",
        "旗语时钟",
        "Semaphore Clock",
        "Horloge Semaphore",
        "Horloge Sémaphore",
        "horloge-semaphore",
        "Clock hands semaphore",
        "Analog clock semaphore",
        "45-degree clock cipher",
        "双针旗语密码",
        "指针角度密码",
      ],
    },
    en: {
      what: "The **Semaphore Clock (*Horloge Sémaphore*)** visually transposes international flag semaphore onto an analog clock face: instead of two arms holding flags, the hour and minute hands point along two of eight discrete $45^\\circ$ bearings to encode the $26$ Latin letters `A–Z`.",
      principle: "The eight compass bearings correspond to clock positions `12:00`, `1:30`, `3:00`, `4:30`, `6:00`, `7:30`, `9:00`, and `10:30` ($45^\\circ \\cdot k$). Choosing two distinct hands yields $\\binom{8}{2} = 28$ unordered pairs: $26$ encode `A–Z` and $2$ (`12:00+1:30` Numerals, `4:30+10:30` Cancel) are outside this letter codec. Canonical tokens use clockwise-sorted `[h1+h2]` pairs backed by $26$ unaltered dial PNGs; decoding ignores hand order and also accepts space-separated bare pairs.",
      usage: "No parameters. Encode `A–Z` and whitespace to `[h1+h2]` hand pairs plus visual clock dials; decode via the visual clock keyboard, `[h1+h2]` tokens, or bare order-insensitive pairs.\n\n```text\nEncode: CLOCK -> [6:00+10:30][1:30+7:30][9:00+10:30][6:00+10:30][12:00+7:30]\nDecode: 10:30+12:00 10:30+7:30 7:30+3:00 6:00+1:30 -> TIME\n```",
      examples: [
        runEx("CLOCK", "[6:00+10:30][1:30+7:30][9:00+10:30][6:00+10:30][12:00+7:30]", "encode"),
        runEx("[6:00+10:30][1:30+7:30][9:00+10:30][6:00+10:30][12:00+7:30]", "CLOCK", "decode"),
        runEx("10:30+12:00 10:30+7:30 7:30+3:00 6:00+1:30", "TIME", "decode"),
      ],
      formulas: [
        {
          tex: "\\theta_k = 45^{\\circ} \\cdot k,\\quad k \\in \\{0,1,2,3,4,5,6,7\\}",
          caption: "Eight discrete 45-degree clock bearings (1.5-hour steps)",
        },
        {
          tex: "\\binom{8}{2} = 28 = 26_{\\mathrm{A\\text{-}Z}} + 2_{\\mathrm{control}}",
          caption: "Unordered hand pairs (26 letters plus 2 unassigned control pairs)",
        },
      ],
      tips: [
        "Swapping the hour and minute hands does not change the decoded letter (`6:00+12:00` and `12:00+6:00` both decode to `D`).",
        "Mechanically impossible clock times where hands snap strictly to $45^\\circ$ multiples are a hallmark of Semaphore Clock puzzles.",
        "Distinct from standard 12-hour Clock Cipher (`clockCipher`), which maps single hours/minutes rather than semaphore flag angles.",
      ],
      aka: [
        "Semaphore Clock",
        "Horloge Semaphore",
        "Horloge Sémaphore",
        "horloge-semaphore",
        "Clock semaphore",
        "Analog clock semaphore",
        "Flag semaphore clock",
        "Clock hands cipher",
        "45-degree clock semaphore",
        "Semaphore dial alphabet",
        "时钟旗语",
        "表盘旗语",
      ],
    },
  },

  "sym-abyss-genshin": {
    zh: {
      what: "**原神深渊文字（Abyss / Khaenri'ah Script）** 是游戏《原神（*Genshin Impact*）》中深渊教团与古国坎瑞亚遗迹常见的虚构书写系统，本套字形采用 CC0 开源社区字体 *Khaenriah* 的未重绘位图呈现。",
      principle: "字符集精确覆盖 $28$ 个符号：$26$ 个英文字母 `A–Z` 加上句号 `.` 与逗号 `,`（不含数字与其他标点）。由于深渊文字属于游戏衍生字形、无官方 Unicode 区块，本工具以 $28$ 张未重绘 PNG 驱动符号键盘与图符输出条，文本框以 `[ABY:X]` 作为无损兼容载体。",
      usage: "无参数。编码支持 `A–Z`、`.`、`,` 与空格/换行；解码粘贴 `[ABY:X]` 载体或使用**图片点选**符号键盘输入。\n\n```text\n编码: ABYSS. -> [ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.]\n解码: [ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.] -> ABYSS.\n```",
      examples: [
        runEx("ABYSS.", "[ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.]", "encode"),
        runEx("[ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.]", "ABYSS.", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{ABY}}| = 26 + 2 = 28,\\quad \\Sigma_{\\mathrm{ABY}} = \\{\\texttt{A..Z},\\texttt{.},\\texttt{,}\\}",
          caption: "深渊文字 28 符字符域（26 字母 + 句号逗号）",
        },
      ],
      tips: [
        "多数深渊字形仍保留拉丁字母的骨架特征（如 `A/B/E/F/I/J/K`），但常伴随镜像倒置或菱角化装饰。",
        "《原神》游戏内深渊铭文逐字转写后往往得到**拉丁语**短句，本工具只完成符号↔拉丁字母转写，不做拉丁语语义翻译。",
        "勿与须弥沙漠遗迹中的赤王文字（`sym-deshret-genshin`）混淆。",
      ],
      aka: [
        "原神深渊文字",
        "深渊教团文字",
        "坎瑞亚文字",
        "Genshin Impact Abyss",
        "Abyss script",
        "Khaenriah script",
        "Khaenri'ah alphabet",
        "Langage des Abysses",
        "langage-abyss-genshin-impact",
        "提瓦特深渊文",
        "Genshin Latin script",
        "Abyss Order runes",
      ],
    },
    en: {
      what: "The **Genshin Impact Abyss (Khaenri'ah) Script** is the fictional writing system used by the Abyss Order and ancient Khaenri'ah ruins in *Genshin Impact*, represented here using unaltered glyphs from the CC0 community *Khaenriah* typeface.",
      principle: "Its exact character inventory consists of $28$ symbols: Latin letters `A–Z` ($26$) plus period `.` and comma `,` ($2$). Digits and other punctuation are absent and explicitly rejected. All $28$ unaltered PNGs drive the visual keyboard and pictorial output strip, serialized textually as `[ABY:X]`.",
      usage: "No parameters. Encode `A–Z`, `.`, `,`, and whitespace; decode `[ABY:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: ABYSS. -> [ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.]\nDecode: [ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.] -> ABYSS.\n```",
      examples: [
        runEx("ABYSS.", "[ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.]", "encode"),
        runEx("[ABY:A][ABY:B][ABY:Y][ABY:S][ABY:S][ABY:.]", "ABYSS.", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{ABY}}| = 26 + 2 = 28,\\quad \\Sigma_{\\mathrm{ABY}} = \\{\\texttt{A..Z},\\texttt{.},\\texttt{,}\\}",
          caption: "Abyss script 28-symbol domain (26 letters plus period and comma)",
        },
      ],
      tips: [
        "Many Abyss glyphs visibly derive from stylized or inverted Latin letters (`A, B, E, F, I, J, K`).",
        "In-game inscriptions often transliterate into **Latin** rather than English; this tool performs symbol-to-letter transliteration only.",
        "Distinct from Sumeru's hieroglyph-inspired King Deshret script (`sym-deshret-genshin`).",
      ],
      aka: [
        "Genshin Impact Abyss",
        "Abyss script",
        "Khaenriah script",
        "Khaenri'ah alphabet",
        "Langage des Abysses",
        "langage-abyss-genshin-impact",
        "Abyss Order alphabet",
        "Teyvat Abyss script",
        "Genshin Abyss runes",
        "Latin Abyss script",
        "原神深渊文字",
        "坎瑞亚文字",
      ],
    },
  },

  "sym-covenant-halo": {
    zh: {
      what: "**光环星盟文字（Halo Covenant / Sangheili Alphabet）** 是科幻射击游戏《光环（*Halo*）》系列中星盟帝国（含精英族 Sangheili、咕噜人 Unggoy、豺狼人 Kig-Yar 等）共用的虚构书写字母表。",
      principle: "本字母表仅包含 $26$ 个由锐角三角形如七巧板般拼合而成的图形符号，一一对应拉丁字母 `A–Z`，不含 `0–9` 数字或标点符号。因无官方 Unicode 编码，本工具采用 $26$ 张未重绘 PNG 驱动符号键盘与图符输出条，文本层使用 `[COV:A]..[COV:Z]` 无损载体。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[COV:X]` 载体或点击原图符号键盘。\n\n```text\n编码: HALO -> [COV:H][COV:A][COV:L][COV:O]\n解码: [COV:H][COV:A][COV:L][COV:O] -> HALO\n```",
      examples: [
        runEx("HALO", "[COV:H][COV:A][COV:L][COV:O]", "encode"),
        runEx("[COV:H][COV:A][COV:L][COV:O]", "HALO", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{COV}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[COV:A]},\\dots,\\texttt{[COV:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "星盟 26 字母三角字形双射",
        },
      ],
      tips: [
        "字形由若干尖锐实心三角形如七巧板组合而成，视觉辨识度极高；与士官长（Master Chief / John-117）或星盟飞船相关的谜面常指向本套文字。",
        "部分星盟词汇在转写回拉丁字母后属于各物种虚构语词而非英文，本工具只执行字母表转写、不提供星盟词典翻译。",
        "数字与标点不在字母表内，编码时会显式报错。",
      ],
      aka: [
        "光环星盟文字",
        "星盟字母",
        "桑赫利文字",
        "Halo Covenant",
        "Covenant alphabet",
        "Sangheili script",
        "Sangheili alphabet",
        "Langage Covenant",
        "langage-covenant-halo",
        "Halo alien alphabet",
        "Halo triangle cipher",
        "Covenant glyph decoder",
      ],
    },
    en: {
      what: "The **Halo Covenant (Sangheili) Alphabet** is the fictional writing script used across the Covenant Empire (Sangheili, Unggoy, Kig-Yar, and allied species) in the *Halo* video game franchise.",
      principle: "It maps the $26$ Latin letters `A–Z` to $26$ geometric glyphs built from sharp triangles arranged like tangram pieces (no digits `0–9` and no punctuation). Without a Unicode block, all $26$ unaltered PNGs drive the visual keyboard and pictorial output strip, serialized textually as `[COV:A]..[COV:Z]`.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[COV:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: HALO -> [COV:H][COV:A][COV:L][COV:O]\nDecode: [COV:H][COV:A][COV:L][COV:O] -> HALO\n```",
      examples: [
        runEx("HALO", "[COV:H][COV:A][COV:L][COV:O]", "encode"),
        runEx("[COV:H][COV:A][COV:L][COV:O]", "HALO", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{COV}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[COV:A]},\\dots,\\texttt{[COV:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter bijection for the Halo Covenant script",
        },
      ],
      tips: [
        "Tangram-like assemblies of sharp triangles immediately identify Covenant text.",
        "This tool transliterates symbols to Latin letters; it does not translate species-specific Covenant vocabulary.",
        "Digits and punctuation are rejected explicitly.",
      ],
      aka: [
        "Halo Covenant",
        "Covenant alphabet",
        "Sangheili alphabet",
        "Sangheili script",
        "Langage Covenant",
        "langage-covenant-halo",
        "Halo alien script",
        "Master Chief cipher",
        "Covenant triangles",
        "Halo glyph translator",
        "光环星盟文字",
        "星盟字母",
      ],
    },
  },

  "sym-daedric": {
    zh: {
      what: "**上古卷轴魔族字母（Daedric Alphabet）** 出自角色扮演游戏系列《上古卷轴（*The Elder Scrolls*：晨风、湮灭、天际等）》，是湮灭位面魔族（Daedra）所使用的装饰性字母体系。它本质上是拉丁字母表的图形替代，并非独立语法语言。",
      principle: "26 个魔族字母均拥有官方命名：`A=Ayem`、`B=Bedt`、`C=Cess`、`D=Doht`、`E=Ekem`、`F=Hefhed`、`G=Geth`、`H=Hekem`、`I=Iya`、`J=Jeb`、`K=Koht`、`L=Lyr`、`M=Meht`、`N=Neht`、`O=Oht`、`P=Payem`、`Q=Quam`、`R=Roht`、`S=Seht`、`T=Tayem`、`U=Yoodt`、`V=Vehk`、`W=Web`、`X=Xayah`、`Y=Yahkem`、`Z=Zyr`（不含数字与标点）。本工具将 $26$ 张未重绘魔族原图直接绑定至官方字母名载体 `[Ayem]..[Zyr]`，且解码同时支持空格分隔的无括号字母名文本。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行，输出 `[Ayem]..[Zyr]` 并在图符区展示原图；解码可点选魔族符号键盘、粘贴 `[Doht][Ayem]...`，或直接粘贴官方字母名串 `Oht Bedt Lyr Iya Vehk Iya Oht Neht`。\n\n```text\n编码: DAEDRA -> [Doht][Ayem][Ekem][Doht][Roht][Ayem]\n解码: Oht Bedt Lyr Iya Vehk Iya Oht Neht -> OBLIVION\n```",
      examples: [
        runEx("DAEDRA", "[Doht][Ayem][Ekem][Doht][Roht][Ayem]", "encode"),
        runEx("[Doht][Ayem][Ekem][Doht][Roht][Ayem]", "DAEDRA", "decode"),
        runEx("Oht Bedt Lyr Iya Vehk Iya Oht Neht", "OBLIVION", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{DAE}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[Ayem]},\\dots,\\texttt{[Zyr]}\\},\\quad |\\Sigma| = 26",
          caption: "26 字母与魔族官方字母名双射",
        },
      ],
      tips: [
        "字形带有浓厚奇幻精灵/哥特尖刺曲线风格，常见于《上古卷轴》法术书封面、湮灭之门与遗迹石碑。",
        "部分 CTF 谜题会直接给出英文拼写的魔族字母名（如 `Doht Cess Oht Doht Ekem`），可直接粘贴进解码框还原。",
        "魔族体系不含阿拉伯数字（游戏内偶用计数竖线），输入数字会显式报错。",
      ],
      aka: [
        "魔族字母",
        "迪德拉字母",
        "上古卷轴魔族文",
        "Daedric",
        "Daedric alphabet",
        "Daedric script",
        "Langage Daedrique",
        "Alphabet Daedrique",
        "langage-daedrique",
        "The Elder Scrolls Daedric",
        "Oblivion alphabet",
        "Morrowind Daedric",
      ],
    },
    en: {
      what: "The **Daedric Alphabet** comes from *The Elder Scrolls* series (*Morrowind*, *Oblivion*, *Skyrim*), where it serves as the ceremonial script of the Daedra. Rather than a full language with distinct grammar, it is a $26$-letter substitution alphabet for Latin text.",
      principle: "Every Daedric letter carries a canonical lore name: `A=Ayem`, `B=Bedt`, `C=Cess`, `D=Doht`, `E=Ekem`, `F=Hefhed`, `G=Geth`, `H=Hekem`, `I=Iya`, `J=Jeb`, `K=Koht`, `L=Lyr`, `M=Meht`, `N=Neht`, `O=Oht`, `P=Payem`, `Q=Quam`, `R=Roht`, `S=Seht`, `T=Tayem`, `U=Yoodt`, `V=Vehk`, `W=Web`, `X=Xayah`, `Y=Yahkem`, `Z=Zyr`. All $26$ unaltered PNGs pair with canonical `[Ayem]..[Zyr]` tokens, and decoding also accepts case-insensitive space-separated bare letter names.",
      usage: "No parameters. Encode `A–Z` and whitespace to `[Ayem]..[Zyr]` tokens plus original Daedric glyphs; decode via the visual keyboard, bracketed tokens, or space-separated letter names.\n\n```text\nEncode: DAEDRA -> [Doht][Ayem][Ekem][Doht][Roht][Ayem]\nDecode: Oht Bedt Lyr Iya Vehk Iya Oht Neht -> OBLIVION\n```",
      examples: [
        runEx("DAEDRA", "[Doht][Ayem][Ekem][Doht][Roht][Ayem]", "encode"),
        runEx("[Doht][Ayem][Ekem][Doht][Roht][Ayem]", "DAEDRA", "decode"),
        runEx("Oht Bedt Lyr Iya Vehk Iya Oht Neht", "OBLIVION", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{DAE}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[Ayem]},\\dots,\\texttt{[Zyr]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter bijection using canonical Daedric letter names",
        },
      ],
      tips: [
        "Sharp, calligraphic elf-like strokes mark Daedric inscriptions across *Morrowind*, *Oblivion*, and *Skyrim*.",
        "Some puzzles spell out the canonical letter names in plain text (`Doht Ayem Ekem...`); paste them directly into Decode.",
        "Digits and punctuation are outside the 26-letter alphabet and rejected explicitly.",
      ],
      aka: [
        "Daedric",
        "Daedric alphabet",
        "Daedric script",
        "Langage Daedrique",
        "Alphabet Daedrique",
        "langage-daedrique",
        "Elder Scrolls Daedric",
        "Oblivion script",
        "Skyrim Daedric",
        "Ayem Bedt Cess",
        "上古卷轴魔族字母",
        "迪德拉文字",
      ],
    },
  },

  "sym-deshret-genshin": {
    zh: {
      what: "**原神赤王文字（King Deshret Script）** 出自游戏《原神（*Genshin Impact*）》须弥大赤沙海区域，常见于赤王陵、方尖碑与沙丘遗迹石板，本套未重绘原图源于社区开源字形复原。",
      principle: "赤王文字以古埃及象形文字为视觉灵感，对 $26$ 个英文字母 `A–Z` 构成一对一单表替换（不包含数字与标点）。无官方 Unicode 区块，本工具使用 $26$ 张未重绘 PNG 驱动符号键盘与图符输出条，文本层采用 `[DSH:A]..[DSH:Z]` 无损载体。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[DSH:X]` 载体或点击原图符号键盘。\n\n```text\n编码: DESHRET -> [DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T]\n解码: [DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T] -> DESHRET\n```",
      examples: [
        runEx("DESHRET", "[DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T]", "encode"),
        runEx("[DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T]", "DESHRET", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{DSH}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[DSH:A]},\\dots,\\texttt{[DSH:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "赤王文字 26 字母双射",
        },
      ],
      tips: [
        "视觉风格借鉴古埃及圣书体与沙漠几何浮雕；谜面提及须弥、赤王、金字塔或方尖碑时可优先核对本表。",
        "与《原神》另一套深渊文字（`sym-abyss-genshin`，含 `. ,`）字形体系完全不同。",
        "仅支持 `A–Z` 字母，数字与标点会显式报错。",
      ],
      aka: [
        "原神赤王文字",
        "须弥沙漠文字",
        "赤王陵铭文",
        "King Deshret script",
        "Deshret alphabet",
        "Genshin Impact Deshret",
        "Langage Deshret",
        "langage-deshret-genshin-impact",
        "Sumeru desert script",
        "Al-Ahmar script",
        "Scarlet King script",
        "Deshret hieroglyphs",
      ],
    },
    en: {
      what: "The **Genshin Impact King Deshret Script** is the fictional desert script inscribed on obelisks, pyramids, and scarlet-sand ruins across Sumeru in *Genshin Impact*.",
      principle: "Drawing visual inspiration from Egyptian hieroglyphs, it performs a $26$-letter monoalphabetic substitution over `A–Z` (no digits or punctuation). Without a Unicode standard encoding, all $26$ unaltered PNGs drive the visual symbol keyboard and pictorial output strip, paired with `[DSH:A]..[DSH:Z]` carrier tokens.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[DSH:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: DESHRET -> [DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T]\nDecode: [DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T] -> DESHRET\n```",
      examples: [
        runEx("DESHRET", "[DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T]", "encode"),
        runEx("[DSH:D][DSH:E][DSH:S][DSH:H][DSH:R][DSH:E][DSH:T]", "DESHRET", "decode"),
      ],
      formulas: [
        {
          tex: "f_{\\mathrm{DSH}}: \\{\\texttt{A},\\dots,\\texttt{Z}\\} \\xrightarrow{\\sim} \\{\\texttt{[DSH:A]},\\dots,\\texttt{[DSH:Z]}\\},\\quad |\\Sigma| = 26",
          caption: "26-letter bijection for the King Deshret desert script",
        },
      ],
      tips: [
        "Egyptian-style calligraphy and Sumeru desert clues (pyramids, obelisks, King Deshret) point to this script.",
        "Distinct from *Genshin Impact*'s Abyss/Khaenri'ah script (`sym-abyss-genshin`).",
        "Only letters `A–Z` are supported; digits and punctuation throw a clear error.",
      ],
      aka: [
        "Genshin Impact Deshret",
        "King Deshret script",
        "Deshret alphabet",
        "Langage Deshret",
        "langage-deshret-genshin-impact",
        "Sumeru desert alphabet",
        "Scarlet King script",
        "Al-Ahmar script",
        "Genshin desert hieroglyphs",
        "Deshret runes",
        "原神赤王文字",
        "须弥沙漠文字",
      ],
    },
  },

  "sym-enochian": {
    zh: {
      what: "**以诺字母（Enochian Alphabet）** 是 16 世纪末（1580 年代）英格兰学者 John Dee 与 Edward Kelley 在其灵学手稿（现藏大英图书馆）中记载的人工神秘字母与语料体系，名称源自圣经人物以诺（Enoch）。",
      principle: "传统以诺字母按文献口径含 $21$ 或 $22$ 个字母，本套未重绘原图精确收录 **$22$ 个独立字形**：`A(Un)`、`B(Pa)`、`C(Veh)`、`D(Gal)`、`E(Graph)`、`F(Or)`、`G(Ged)`、`H(Na)`、`I(Gon)`、`L(Ur)`、`M(Tal)`、`N(Drux)`、`O(Med)`、`P(Mals)`、`Q(Ger)`、`R(Don)`、`S(Fam)`、`T(Gisg)`、`U(Van)`、`X(Pal)`、`Y(GonY)`、`Z(Ceph)`。字母 **`J`、`K`、`V`、`W` 不在这 $22$ 符中**（历史文献常分别归并至 `G`、`C`、`U` 读音），因此编码遇到 `J/K/V/W` 会显式报错提示，而 `I` 与 `Y` 在本图集中拥有两张不同 PNG，分别使用 `[Gon]` 与 `[GonY]` 以保证 100% 无损往返。",
      usage: "无参数。编码仅接受 $22$ 个以诺支持字母（`A–I`、`L–U`、`X–Z`）及空白；解码可点击原图符号键盘、粘贴 `[Un]..[Ceph]`，或直接输入空格分隔的传统字母名（如 `Un Drux Ged Graph Ur`）。\n\n```text\n编码: MAGIC -> [Tal][Un][Ged][Gon][Veh]\n解码: Un Drux Ged Graph Ur -> ANGEL\n```",
      examples: [
        runEx("MAGIC", "[Tal][Un][Ged][Gon][Veh]", "encode"),
        runEx("[Tal][Un][Ged][Gon][Veh]", "MAGIC", "decode"),
        runEx("Un Drux Ged Graph Ur", "ANGEL", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{ENO}}| = |\\{\\texttt{A..Z}\\} \\setminus \\{\\texttt{J},\\texttt{K},\\texttt{V},\\texttt{W}\\}| = 22",
          caption: "以诺字母 22 符有效字符域（传统合并 C/K、G/J、U/V/W）",
        },
      ],
      tips: [
        "部分历史手稿与现代谜题会**从右向左**书写以诺符号；若左向右读不通，请尝试将解码后的字母串反转。",
        "编码英文词含 `J/K/V/W` 时，须按历史传统手动改写为 `G/C/U`（例如 `K` 写作 `C`，`V` 写作 `U`，`W` 写作 `UU`）后再编码。",
        "本工具仅执行 22 符字母表转写，不提供以诺词典语义翻译；学术界将其视为文艺复兴时期的神秘学语言建构。",
      ],
      aka: [
        "以诺字母",
        "以诺语字母",
        "天使字母",
        "Enochian",
        "Enochian alphabet",
        "Enochian script",
        "John Dee alphabet",
        "Edward Kelley script",
        "Langage Enochien",
        "Alphabet Enochien",
        "langage-enochien",
        "Angelic script",
      ],
    },
    en: {
      what: "The **Enochian Alphabet** was recorded in the late 1580s by English scholar John Dee and Edward Kelley in manuscripts now held at the British Library, named after the biblical patriarch Enoch.",
      principle: "Depending on the source, Enochian has $21$ or $22$ letters; this unaltered image set contains exactly **$22$ distinct glyphs**: `A=Un`, `B=Pa`, `C=Veh`, `D=Gal`, `E=Graph`, `F=Or`, `G=Ged`, `H=Na`, `I=Gon`, `L=Ur`, `M=Tal`, `N=Drux`, `O=Med`, `P=Mals`, `Q=Ger`, `R=Don`, `S=Fam`, `T=Gisg`, `U=Van`, `X=Pal`, `Y=GonY`, `Z=Ceph`. **`J`, `K`, `V`, and `W` are absent** (historically merged with `G`, `C`, and `U`) and are rejected explicitly on encode. Because `I` and `Y` have distinct PNGs in this corpus, they serialize as `[Gon]` and `[GonY]` for lossless round-trips.",
      usage: "No parameters. Encode the $22$ supported letters (`A–I`, `L–U`, `X–Z`) and whitespace; decode via the visual keyboard, `[Un]..[Ceph]` tokens, or space-separated traditional names.\n\n```text\nEncode: MAGIC -> [Tal][Un][Ged][Gon][Veh]\nDecode: Un Drux Ged Graph Ur -> ANGEL\n```",
      examples: [
        runEx("MAGIC", "[Tal][Un][Ged][Gon][Veh]", "encode"),
        runEx("[Tal][Un][Ged][Gon][Veh]", "MAGIC", "decode"),
        runEx("Un Drux Ged Graph Ur", "ANGEL", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{ENO}}| = |\\{\\texttt{A..Z}\\} \\setminus \\{\\texttt{J},\\texttt{K},\\texttt{V},\\texttt{W}\\}| = 22",
          caption: "22-glyph Enochian inventory (J, K, V, W omitted)",
        },
      ],
      tips: [
        "Some historical manuscripts and puzzles write Enochian **right-to-left**; reverse the decoded sequence if it reads backwards.",
        "If plaintext contains `J`, `K`, `V`, or `W`, transcribe them using traditional equivalents (`G`, `C`, `U`/`UU`) before encoding.",
        "This entry performs letter-by-letter transliteration only, not dictionary translation of Dee & Kelley's vocabulary.",
      ],
      aka: [
        "Enochian",
        "Enochian alphabet",
        "Enochian script",
        "John Dee script",
        "Edward Kelley alphabet",
        "Langage Enochien",
        "Alphabet Enochien",
        "langage-enochien",
        "Angelic alphabet",
        "Celestial Enochian",
        "以诺字母",
        "天使字母",
      ],
    },
  },

  "sym-gerudo": {
    zh: {
      what: "**塞尔达格鲁德文字（Gerudo / Geldo Alphabet）** 出自任天堂《塞尔达传说（*The Legend of Zelda*）》系列，是沙漠女战士部族格鲁德族（Gerudo）使用的竖长笔刷曲线字母表（部分设定资料称其字体名为 *Geldo*）。",
      principle: "格鲁德原图集精确收录 **$30$ 个符号**：$26$ 个英文字母 `A–Z`，加上游戏中实际出现过的 **$2$ 个数字 `1`、`5`** 与 **$2$ 个标点 `?`、`!`**。其余数字（`0, 2, 3, 4, 6, 7, 8, 9`）与其他标点均不在本表中，编码遇到时显式报错。全部 $30$ 张未重绘 PNG 绑定至 `[GER:X]` 无损文本载体。",
      usage: "无参数。编码支持 `A–Z`、`1`、`5`、`?`、`!` 与空格/换行；解码粘贴 `[GER:X]` 载体或点击原图符号键盘。\n\n```text\n编码: GERUDO 15! -> [GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!]\n解码: [GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!] -> GERUDO 15!\n```",
      examples: [
        runEx("GERUDO 15!", "[GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!]", "encode"),
        runEx("[GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!]", "GERUDO 15!", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GER}}| = 26 + 2 + 2 = 30,\\quad \\Sigma_{\\mathrm{GER}} = \\{\\texttt{A..Z},\\texttt{1},\\texttt{5},\\texttt{?},\\texttt{!}\\}",
          caption: "格鲁德文字 30 符精确字符集",
        },
      ],
      tips: [
        "字形细长竖直、弯曲流畅，类似毛笔拉出的长逗号或飘带曲线，极易与圆润的现代海拉鲁文及厚重的鼓隆文区分。",
        "游戏中多数铭文转写为英文，但少量格鲁德原生词（如 `Sav'otta`、`Voe`、`Vai`）需按设定词汇表理解。",
        "仅收录原著出现过的 `1` 与 `5`，输入其他阿拉伯数字会明确报错。",
      ],
      aka: [
        "塞尔达格鲁德文字",
        "格鲁德字母",
        "格鲁德语文字",
        "Gerudo",
        "Gerudo alphabet",
        "Gerudo script",
        "Geldo typography",
        "Zelda Gerudo",
        "Langage Gerudo",
        "langage-gerudo",
        "沙漠女战士文字",
        "海拉鲁格鲁德文",
      ],
    },
    en: {
      what: "The **Gerudo (Geldo) Alphabet** comes from *The Legend of Zelda*, used by the desert warrior Gerudo people (some references name the typography *Geldo*).",
      principle: "The verified game glyph set contains exactly **$30$ symbols**: the $26$ Latin letters `A–Z`, plus the two digits attested in game inscriptions (`1`, `5`) and two punctuation marks (`?`, `!`). All other digits (`0, 2, 3, 4, 6, 7, 8, 9`) and punctuation are rejected explicitly. All $30$ unaltered PNGs pair with `[GER:X]` carrier tokens.",
      usage: "No parameters. Encode `A–Z`, `1`, `5`, `?`, `!`, and whitespace; decode `[GER:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: GERUDO 15! -> [GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!]\nDecode: [GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!] -> GERUDO 15!\n```",
      examples: [
        runEx("GERUDO 15!", "[GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!]", "encode"),
        runEx("[GER:G][GER:E][GER:R][GER:U][GER:D][GER:O] [GER:1][GER:5][GER:!]", "GERUDO 15!", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GER}}| = 26 + 2 + 2 = 30,\\quad \\Sigma_{\\mathrm{GER}} = \\{\\texttt{A..Z},\\texttt{1},\\texttt{5},\\texttt{?},\\texttt{!}\\}",
          caption: "Exact 30-symbol Gerudo inventory",
        },
      ],
      tips: [
        "Tall, narrow, sweeping brush-like curves distinguish Gerudo from Goron, Sheikah, and Hylian scripts.",
        "Most inscriptions transliterate to English, though native Gerudo words such as `Sav'otta`, `Voe`, and `Vai` also appear in lore.",
        "Digits other than `1` and `5` throw an explicit out-of-range error.",
      ],
      aka: [
        "Gerudo",
        "Gerudo alphabet",
        "Gerudo script",
        "Geldo script",
        "Zelda Gerudo",
        "Langage Gerudo",
        "langage-gerudo",
        "Gerudo Town script",
        "Ganondorf alphabet",
        "Breath of the Wild Gerudo",
        "塞尔达格鲁德文字",
        "格鲁德字母",
      ],
    },
  },

  "sym-goron": {
    zh: {
      what: "**塞尔达鼓隆文字（Goron Alphabet）** 出自《塞尔达传说：时之笛（*Ocarina of Time*）》与《姆吉拉的假面（*Majora's Mask*）》，出现在鼓隆族（Gorons）的石碑、路标与建筑装饰中。",
      principle: "该系统没有独立语法，而是对 $36$ 个字母数字字符（`A–Z` 共 $26$ 字母 + `0–9` 共 $10$ 数字）的一对一图形替换；不含重音字母或标点。字母兼具圆弧与直线且尺寸大小交替，数字则形似罗马数字。全部 $36$ 张未重绘原图绑定至 `[GOR:X]` 无损载体。",
      usage: "无参数。编码支持 `A–Z`、`0–9` 与空格/换行；解码粘贴 `[GOR:X]` 载体或点击原图符号键盘。\n\n```text\n编码: GORON 64 -> [GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4]\n解码: [GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4] -> GORON 64\n```",
      examples: [
        runEx("GORON 64", "[GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4]", "encode"),
        runEx("[GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4]", "GORON 64", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GOR}}| = 26 + 10 = 36,\\quad \\Sigma_{\\mathrm{GOR}} = \\{\\texttt{A..Z},\\texttt{0..9}\\}",
          caption: "鼓隆文字 36 符字母数字字符集",
        },
      ],
      tips: [
        "数字字形酷似罗马数字，而字母体量大小错落，是识别鼓隆石碑文本的关键特征。",
        "谜面提及达鲁尼亚（Darunia）、达尔玛尼（Darmani）、死亡山脉或三趾红宝石徽章时常指向本表。",
        "不支持标点与带音调字符，遇到时显式报错。",
      ],
      aka: [
        "塞尔达鼓隆文字",
        "鼓隆族字母",
        "哥隆文字",
        "Goron",
        "Goron alphabet",
        "Goron script",
        "Zelda Goron",
        "Langage Goron",
        "Alphabet Goron",
        "langage-goron",
        "Ocarina of Time Goron",
        "Majoras Mask Goron",
      ],
    },
    en: {
      what: "The **Goron Alphabet** appears on signs, stone tablets, and architectural carvings of the Goron people in *The Legend of Zelda: Ocarina of Time* and *Majora's Mask*.",
      principle: "Rather than an independent language, it is a monoalphabetic substitution over **$36$ alphanumeric symbols**: `A–Z` ($26$) and `0–9` ($10$), with no punctuation or diacritics. Letters alternate between tall and small shapes while digits resemble Roman numerals. All $36$ unaltered PNGs bind to `[GOR:X]` carrier tokens.",
      usage: "No parameters. Encode `A–Z`, `0–9`, and whitespace; decode `[GOR:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: GORON 64 -> [GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4]\nDecode: [GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4] -> GORON 64\n```",
      examples: [
        runEx("GORON 64", "[GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4]", "encode"),
        runEx("[GOR:G][GOR:O][GOR:R][GOR:O][GOR:N] [GOR:6][GOR:4]", "GORON 64", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma_{\\mathrm{GOR}}| = 26 + 10 = 36,\\quad \\Sigma_{\\mathrm{GOR}} = \\{\\texttt{A..Z},\\texttt{0..9}\\}",
          caption: "Goron 36-character alphanumeric inventory",
        },
      ],
      tips: [
        "Roman-numeral-like digits and alternating glyph heights help distinguish Goron inscriptions from Hylian and Gerudo.",
        "References to Darunia, Darmani, Death Mountain, or the three-toed Goron emblem point to this script.",
        "Punctuation and accented letters are rejected explicitly.",
      ],
      aka: [
        "Goron",
        "Goron alphabet",
        "Goron script",
        "Zelda Goron",
        "Langage Goron",
        "Alphabet Goron",
        "langage-goron",
        "Ocarina of Time Goron",
        "Majora's Mask Goron",
        "Darunia script",
        "塞尔达鼓隆文字",
        "鼓隆族字母",
      ],
    },
  },

  "sym-hylian-albw": {
    zh: {
      what: "**海拉鲁文字·众神的三角力量 2（Hylian: *A Link Between Worlds*）** 是《塞尔达传说》系列在 3DS 新作《众神的三角力量 2》中定型的现代海拉鲁字母表，由《黄昏公主》与《御天之剑》的拉丁映射海拉鲁文演化而来。",
      principle: "该套字母表映射 $26$ 个英文字母 `A–Z`（无大小写、无数字与标点），但存在 **$5$ 组游戏内视觉同形字**：`D = G`、`E = W`、`F = R`、`J = T`、`O = Z`，导致视觉上只有 $26 - 5 = 21$ 种独立字形轮廓。本工具在符号键盘为这 5 组标注了 `(≈对偶字母)` 提示，并以 `[HALB:A]..[HALB:Z]` 保留全部 $26$ 张原图槽位以实现文本层无损往返；当人工从游戏截图识图解码时，需结合英文语义判断每处同形字对应的具体字母。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[HALB:X]` 载体或点击原图符号键盘（留意键盘标注的 `D (≈G)` 等 5 组同形提示）。\n\n```text\n编码: HYLIAN -> [HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N]\n解码: [HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N] -> HYLIAN\n```",
      examples: [
        runEx("HYLIAN", "[HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N]", "encode"),
        runEx("[HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N]", "HYLIAN", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma| = 26,\\quad |\\Sigma / {\\sim}| = 26 - 5 = 21",
          caption: "26 个拉丁字母槽位与 5 组同形字合并后的 21 种视觉字形",
        },
        {
          tex: "\\texttt{D}\\approx\\texttt{G},\\; \\texttt{E}\\approx\\texttt{W},\\; \\texttt{F}\\approx\\texttt{R},\\; \\texttt{J}\\approx\\texttt{T},\\; \\texttt{O}\\approx\\texttt{Z}",
          caption: "众神的三角力量 2 海拉鲁文五组视觉同形字母对",
        },
      ],
      tips: [
        "人工阅读游戏图片时，务必对 `D/G`、`E/W`、`F/R`、`J/T`、`O/Z` 做多义候选排查（例如 `ZELDA` 在字形上亦可拼作 `OWLGA`）。",
        "本作海拉鲁文与后续《旷野之息》使用同源字形体系，但不同于《御天之剑》（其 6 组同形对不同）。",
        "如需表达数字，游戏惯例是将数字拼写成英文单词后再转写。",
      ],
      aka: [
        "海拉鲁文字 ALBW",
        "众神的三角力量2海拉鲁文",
        "Hylian A Link Between Worlds",
        "Hylian ALBW",
        "ALBW Hylian",
        "Langage Hylian ALBW",
        "langage-hylian-a-link-between-worlds",
        "Zelda ALBW alphabet",
        "Hyrule script ALBW",
        "Modern Hylian script",
        "海拉鲁字母",
        "塞尔达海拉鲁文",
      ],
    },
    en: {
      what: "The **Hylian Alphabet (*A Link Between Worlds*)** is the modern Latin-based Hylian script introduced in *The Legend of Zelda: A Link Between Worlds*, evolving from earlier *Twilight Princess* and *Skyward Sword* Hylian scripts.",
      principle: "It covers all $26$ Latin letters `A–Z` (no case distinction, digits, or punctuation), but is visually imperfect: **$5$ letter pairs share glyph shapes** (`D = G`, `E = W`, `F = R`, `J = T`, `O = Z`), leaving $26 - 5 = 21$ distinct visual shapes. To keep programmatic round-trips lossless while staying honest about game ambiguity, `[HALB:A]..[HALB:Z]` preserves all $26$ unaltered PNG slots and the visual keyboard labels each homoglyph pair (e.g., `D (≈G)`).",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[HALB:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: HYLIAN -> [HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N]\nDecode: [HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N] -> HYLIAN\n```",
      examples: [
        runEx("HYLIAN", "[HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N]", "encode"),
        runEx("[HALB:H][HALB:Y][HALB:L][HALB:I][HALB:A][HALB:N]", "HYLIAN", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma| = 26,\\quad |\\Sigma / {\\sim}| = 26 - 5 = 21",
          caption: "26 Latin letter slots collapsing to 21 distinct visual glyph shapes",
        },
        {
          tex: "\\texttt{D}\\approx\\texttt{G},\\; \\texttt{E}\\approx\\texttt{W},\\; \\texttt{F}\\approx\\texttt{R},\\; \\texttt{J}\\approx\\texttt{T},\\; \\texttt{O}\\approx\\texttt{Z}",
          caption: "Five visual homoglyph pairs in A Link Between Worlds Hylian",
        },
      ],
      tips: [
        "When transcribing screenshots by eye, test both members of `D/G`, `E/W`, `F/R`, `J/T`, and `O/Z` (for example, `ZELDA` shares glyphs with `OWLGA`).",
        "*Breath of the Wild* reuses this exact 5-pair glyph layout, whereas *Skyward Sword* has 6 different duplicate pairs.",
        "Spell numbers out as English words before encoding, as digits are not part of the script.",
      ],
      aka: [
        "Hylian A Link Between Worlds",
        "Hylian ALBW",
        "ALBW Hylian alphabet",
        "Langage Hylian A Link Between Worlds",
        "langage-hylian-a-link-between-worlds",
        "Zelda ALBW script",
        "Hyrule alphabet ALBW",
        "3DS Hylian script",
        "Modern Hylian",
        "Hylian D=G E=W",
        "众神的三角力量2海拉鲁文",
        "海拉鲁文字",
      ],
    },
  },

  "sym-hylian-botw": {
    zh: {
      what: "**海拉鲁文字·旷野之息（Hylian: *Breath of the Wild*）** 出自《塞尔达传说：旷野之息（BotW）》的海拉鲁世界，常见于驿站招牌、村镇布告与海拉鲁城堡文献中。其字母字形体系直接沿用《众神的三角力量 2》版本。",
      principle: "本字母表覆盖 $26$ 个英文字母 `A–Z`（无大小写区分、数字或标点），同样包含 **$5$ 组游戏内视觉同形字**：`D = G`、`E = W`、`F = R`、`J = T`、`O = Z`（有效视觉区分度 $26 - 5 = 21$ 种）。本工具保留全部 $26$ 张未重绘 PNG，以 `[HBOTW:A]..[HBOTW:Z]` 实现精确无损文本往返，并在符号键盘明确标注同形提示。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[HBOTW:X]` 载体或点击原图符号键盘。\n\n```text\n编码: HYRULE -> [HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E]\n解码: [HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E] -> HYRULE\n```",
      examples: [
        runEx("HYRULE", "[HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E]", "encode"),
        runEx("[HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E]", "HYRULE", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma| = 26,\\quad |\\Sigma / {\\sim}| = 26 - 5 = 21",
          caption: "旷野之息海拉鲁文 26 槽位与 21 种视觉字形",
        },
        {
          tex: "\\texttt{D}\\approx\\texttt{G},\\; \\texttt{E}\\approx\\texttt{W},\\; \\texttt{F}\\approx\\texttt{R},\\; \\texttt{J}\\approx\\texttt{T},\\; \\texttt{O}\\approx\\texttt{Z}",
          caption: "旷野之息海拉鲁文五组视觉同形对（例如 ZELDA 与 OWLGA 同形）",
        },
      ],
      tips: [
        "人工识图时切记 `D/G`、`E/W`、`F/R`、`J/T`、`O/Z` 同形歧义，同一串图符常对应多个字母组合（如 `ZELDA` 与 `OWLGA`）。",
        "《旷野之息》游戏中同时存在方块点阵风格的**希卡文字（Sheikah）**与曲线圆润风格的本套**海拉鲁文字**，两者勿混淆。",
        "数字需先写成英文数词再编码，输入阿拉伯数字会显式报错。",
      ],
      aka: [
        "旷野之息海拉鲁文",
        "荒野之息海拉鲁文字",
        "Hylian Breath of the Wild",
        "Hylian BotW",
        "BotW Hylian",
        "Langage Hylian Breath of the Wild",
        "langage-hylian-breath-of-the-wild",
        "Zelda BotW alphabet",
        "Hyrule BotW script",
        "Switch Zelda Hylian",
        "海拉鲁字母旷野之息",
        "野吹海拉鲁文",
      ],
    },
    en: {
      what: "The **Hylian Alphabet (*Breath of the Wild*)** is the Hyrulean script appearing on stable signs, town posters, and castle records in *The Legend of Zelda: Breath of the Wild*, sharing the same glyph design as *A Link Between Worlds*.",
      principle: "It maps `A–Z` ($26$ letters, case-insensitive, without digits or punctuation) and retains the **$5$ in-game homoglyph pairs** `D = G`, `E = W`, `F = R`, `J = T`, and `O = Z` ($26 - 5 = 21$ distinct glyph shapes). All $26$ unaltered PNGs are wired to `[HBOTW:A]..[HBOTW:Z]` carrier tokens for lossless round-trips while displaying homoglyph hints on the visual keyboard.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[HBOTW:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: HYRULE -> [HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E]\nDecode: [HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E] -> HYRULE\n```",
      examples: [
        runEx("HYRULE", "[HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E]", "encode"),
        runEx("[HBOTW:H][HBOTW:Y][HBOTW:R][HBOTW:U][HBOTW:L][HBOTW:E]", "HYRULE", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma| = 26,\\quad |\\Sigma / {\\sim}| = 26 - 5 = 21",
          caption: "26 letter slots versus 21 distinct visual glyph shapes",
        },
        {
          tex: "\\texttt{D}\\approx\\texttt{G},\\; \\texttt{E}\\approx\\texttt{W},\\; \\texttt{F}\\approx\\texttt{R},\\; \\texttt{J}\\approx\\texttt{T},\\; \\texttt{O}\\approx\\texttt{Z}",
          caption: "Five homoglyph pairs in Breath of the Wild Hylian (e.g. ZELDA vs OWLGA)",
        },
      ],
      tips: [
        "Rounded variable-width strokes identify BotW Hylian; do not confuse it with *Breath of the Wild*'s square-grid Sheikah script.",
        "Always check alternate readings across `D/G`, `E/W`, `F/R`, `J/T`, and `O/Z` when decoding real screenshots.",
        "Numbers are not encoded directly; spell them out in words.",
      ],
      aka: [
        "Hylian Breath of the Wild",
        "Hylian BotW",
        "BotW Hylian alphabet",
        "Langage Hylian Breath of the Wild",
        "langage-hylian-breath-of-the-wild",
        "Zelda BotW script",
        "Hyrule BotW alphabet",
        "Breath of the Wild runes",
        "BotW Hyrule text",
        "Hylian ALBW BotW",
        "旷野之息海拉鲁文",
        "荒野之息海拉鲁文字",
      ],
    },
  },

  "sym-hylian-ss": {
    zh: {
      what: "**海拉鲁文字·御天之剑（Hylian: *Skyward Sword*）** 是《塞尔达传说：御天之剑（*Skyward Sword*）》中使用的海拉鲁字母表，时间线上承接《黄昏公主》并早于《众神的三角力量 2 / 旷野之息》的演化形态。",
      principle: "本字母表覆盖 $26$ 个英文字母 `A–Z`（无大小写、无数字与标点），但存在 **$6$ 组游戏内视觉同形字**：`D = W`、`E = K`、`G = Q`、`I = X`、`O = Z`、`P = T`，实际视觉区分度为 $26 - 6 = 20$ 种字形轮廓。本工具保留全部 $26$ 张未重绘 PNG，以 `[HSS:A]..[HSS:Z]` 维持无损文本往返，并在符号键盘标注全部 6 组同形提示。",
      usage: "无参数。编码支持 `A–Z` 与空格/换行；解码粘贴 `[HSS:X]` 载体或点选原图符号键盘（留意 `D (≈W)`、`E (≈K)` 等 6 组同形提示）。\n\n```text\n编码: SKYWARD -> [HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D]\n解码: [HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D] -> SKYWARD\n```",
      examples: [
        runEx("SKYWARD", "[HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D]", "encode"),
        runEx("[HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D]", "SKYWARD", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma| = 26,\\quad |\\Sigma / {\\sim}| = 26 - 6 = 20",
          caption: "御天之剑海拉鲁文 26 槽位与 6 组同形字合并后的 20 种视觉字形",
        },
        {
          tex: "\\texttt{D}\\approx\\texttt{W},\\; \\texttt{E}\\approx\\texttt{K},\\; \\texttt{G}\\approx\\texttt{Q},\\; \\texttt{I}\\approx\\texttt{X},\\; \\texttt{O}\\approx\\texttt{Z},\\; \\texttt{P}\\approx\\texttt{T}",
          caption: "御天之剑海拉鲁文六组视觉同形字母对",
        },
      ],
      tips: [
        "注意本作的同形组合（`D=W, E=K, G=Q, I=X, O=Z, P=T`）与 ALBW/BotW（`D=G, E=W, F=R, J=T, O=Z`）**完全不同**，切勿混用对照表。",
        "《御天之剑》个别场景还零星残留《黄昏公主》版海拉鲁文，若个别字母对不上需排查版本差异。",
        "仅支持 26 个英文字母，数字需拼写为英文单词。",
      ],
      aka: [
        "御天之剑海拉鲁文",
        "天空之剑海拉鲁文字",
        "Hylian Skyward Sword",
        "Skyward Sword Hylian",
        "Hylian SS",
        "Langage Hylian Skyward Sword",
        "langage-hylian-skyward-sword",
        "Zelda Skyward Sword alphabet",
        "Skyloft script",
        "Ancient Hylian SS",
        "海拉鲁字母御天之剑",
        "塞尔达天空之剑文字",
      ],
    },
    en: {
      what: "The **Hylian Alphabet (*Skyward Sword*)** is the version of Hyrulean script introduced in *The Legend of Zelda: Skyward Sword*, bridging *Twilight Princess* and the later *A Link Between Worlds* / *Breath of the Wild* forms.",
      principle: "It maps `A–Z` ($26$ letters, case-insensitive, without digits or punctuation) and contains **$6$ visual homoglyph pairs**: `D = W`, `E = K`, `G = Q`, `I = X`, `O = Z`, and `P = T`, yielding $26 - 6 = 20$ distinct visual shapes. All $26$ unaltered PNGs bind to `[HSS:A]..[HSS:Z]` carrier tokens for lossless round-trips while highlighting all six homoglyph pairs on the visual keyboard.",
      usage: "No parameters. Encode `A–Z` and whitespace; decode `[HSS:X]` tokens or click unaltered glyphs in Visual Symbols mode.\n\n```text\nEncode: SKYWARD -> [HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D]\nDecode: [HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D] -> SKYWARD\n```",
      examples: [
        runEx("SKYWARD", "[HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D]", "encode"),
        runEx("[HSS:S][HSS:K][HSS:Y][HSS:W][HSS:A][HSS:R][HSS:D]", "SKYWARD", "decode"),
      ],
      formulas: [
        {
          tex: "|\\Sigma| = 26,\\quad |\\Sigma / {\\sim}| = 26 - 6 = 20",
          caption: "26 letter slots collapsing to 20 distinct visual shapes",
        },
        {
          tex: "\\texttt{D}\\approx\\texttt{W},\\; \\texttt{E}\\approx\\texttt{K},\\; \\texttt{G}\\approx\\texttt{Q},\\; \\texttt{I}\\approx\\texttt{X},\\; \\texttt{O}\\approx\\texttt{Z},\\; \\texttt{P}\\approx\\texttt{T}",
          caption: "Six visual homoglyph pairs in Skyward Sword Hylian",
        },
      ],
      tips: [
        "The six duplicate pairs (`D=W, E=K, G=Q, I=X, O=Z, P=T`) differ markedly from ALBW/BotW (`D=G, E=W, F=R, J=T, O=Z`); verify which game version a puzzle uses.",
        "A few *Skyward Sword* assets still show minor *Twilight Princess* Hylian remnants.",
        "Digits and punctuation are rejected explicitly; spell numbers out as words.",
      ],
      aka: [
        "Hylian Skyward Sword",
        "Skyward Sword Hylian",
        "Hylian SS",
        "Langage Hylian Skyward Sword",
        "langage-hylian-skyward-sword",
        "Zelda Skyward Sword alphabet",
        "Skyloft alphabet",
        "Ancient Hylian script",
        "Wii Zelda Hylian",
        "Hylian D=W E=K",
        "御天之剑海拉鲁文",
        "天空之剑海拉鲁文字",
      ],
    },
  },
};
