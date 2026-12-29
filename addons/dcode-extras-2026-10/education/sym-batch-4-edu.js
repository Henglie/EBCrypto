/*
 * Bilingual Markdown + KaTeX education cards for the 19 offline pictorial
 * alphabets (batch 4). Every example is executable against sym-batch-4.js and
 * every formula is strictly KaTeX-compatible.
 */

const ex = (input, output, params = {}, dir = "encode") => ({
  in: input,
  out: output,
  run: { dir, params, match: "exact" },
});

const f = (tex, caption) => ({ tex, caption });

export default {
  "sym-hylian-wind-waker": {
    zh: {
      what: "《塞尔达传说：风之杖》海拉鲁文（The Wind Waker Hylian）是任天堂为海拉鲁王国设计的音节书写体系，又称现代海拉鲁文，并沿用于多部后续作品。与拉丁字母替换不同，该文字以日语五十音假名为基础，字形由竖横折线与点标记构成。",
      principle: "本套离线未重绘原图完整覆盖 $|\\Sigma| = 71$ 个片假名音节（46 个基础清音 `ア..ン`、20 个浊音 `ガ..ボ`、5 个半浊音 `パ..ポ`），不含数字 `0–9`、小假名或拉丁字母。编码接受对应片假名或平假名（自动归并至片假名）并输出方括号记号 `[ア]..[ポ]`。**网页表示说明**：可视化键盘与图符输出直接展示原始未重绘 PNG 字形，而文本模式中的 `[ゼ][ル][ダ]` 仅为无歧义的文本载体，并非原始图形本身。",
      usage: "无参数。编码输入 71 音节范围内的片假名或平假名（保留空格与换行）；解码输入 `[ゼ][ル][ダ]` 形式的方括号记号，或在图符键盘直接点选原图。\n\n```text\n编码: ゼルダ -> [ゼ][ル][ダ]\n解码: [ゼ][ル][ダ] -> ゼルダ\n```",
      tips: [
        "与《时之笛》46 清音版相比，《风之杖》版多了 20 个浊音与 5 个半浊音（共 71 符），因此可以直接拼写 `ゼルダ`（ZERUDA）而无需省略浊点。",
        "遇到拉丁罗马音（如 `ZELDA`）时需先人工转写为对应日语假名，因为罗马音与 71 假名并非一一对应（例如 `ジ`/`ヂ` 同读 `ji`）。",
        "数字 `0–9` 与促音/拗音小假名（如 `ッ`/`ャ`）不在本套 71 原图字符集中，输入时会显式报错。"
      ],
      examples: [
        ex("ゼルダ", "[ゼ][ル][ダ]"),
        ex("[ゼ][ル][ダ]", "ゼルダ", {}, "decode"),
        ex("ぜるだ", "[ゼ][ル][ダ]"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{WW}}| = 46 + 20 + 5 = 71", "风之杖海拉鲁音节集构成（清音 + 浊音 + 半浊音）"),
        f("E: \\Sigma_{\\mathrm{WW}} \\to T,\\quad c \\mapsto [c]", "音节到文本载体的双射关系"),
      ],
      aka: [
        "风之杖海拉鲁文", "海拉鲁文字风之杖", "塞尔达风之杖文字", "现代海拉鲁文",
        "海拉鲁71假名", "海拉鲁音节文字", "Hylian Wind Waker", "The Wind Waker Hylian",
        "Langage Hylian The Wind Waker", "Modern Hylian", "Zelda Wind Waker script",
        "Wind Waker syllabary", "Hyrule katakana script"
      ],
    },
    en: {
      what: "Wind Waker Hylian is the syllabic writing system introduced in Nintendo's *The Legend of Zelda: The Wind Waker* (sometimes called Modern Hylian) and reused in several later titles. Rather than substituting Latin letters, each angular glyph of strokes and dots represents a Japanese kana syllable.",
      principle: "The offline unredrawn image set covers exactly $|\\Sigma| = 71$ katakana syllables: 46 basic gojuon (`ア..ン`), 20 voiced dakuten (`ガ..ボ`), and 5 semi-voiced handakuten (`パ..ポ`), excluding digits `0–9`, small kana, and Latin letters. Encoding accepts katakana or matching hiragana (normalized to katakana) and emits bracketed tokens `[ア]..[ポ]`. **Honest web representation**: the visual keyboard and pictorial output display the unaltered source PNG glyphs, whereas bracketed strings such as `[ゼ][ル][ダ]` are an explicit text carrier, not the glyphs themselves.",
      usage: "No parameters. Encode any of the 71 supported katakana or hiragana syllables (spaces and newlines preserved); decode bracketed tokens or click unaltered glyphs on the visual keyboard.\n\n```text\nEncode: ゼルダ -> [ゼ][ル][ダ]\nDecode: [ゼ][ル][ダ] -> ゼルダ\n```",
      tips: [
        "Unlike the 46-glyph Ocarina of Time syllabary, Wind Waker includes 20 dakuten and 5 handakuten glyphs, allowing direct spelling of `ゼルダ` (ZERUDA).",
        "Convert romaji to kana manually before encoding, because romaji is not bijective with katakana (both `ジ` and `ヂ` romanize as `ji`, and `ズ`/`ヅ` as `zu`).",
        "Digits `0–9` and small kana (`ッ`, `ャ`, etc.) are absent from the 71-glyph set and are strictly rejected."
      ],
      examples: [
        ex("ゼルダ", "[ゼ][ル][ダ]"),
        ex("[ゼ][ル][ダ]", "ゼルダ", {}, "decode"),
        ex("ぜるだ", "[ゼ][ル][ダ]"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{WW}}| = 46 + 20 + 5 = 71", "Wind Waker Hylian syllabary cardinality"),
        f("E: \\Sigma_{\\mathrm{WW}} \\to T,\\quad c \\mapsto [c]", "Bijective syllable-to-carrier mapping"),
      ],
      aka: [
        "Hylian Wind Waker", "The Wind Waker Hylian", "Wind Waker script", "Modern Hylian",
        "Langage Hylian The Wind Waker", "Zelda Wind Waker alphabet", "Hylian 71 katakana",
        "Hyrule syllabary", "Wind Waker kana cipher", "风之杖海拉鲁文", "现代海拉鲁文",
        "海拉鲁71假名"
      ],
    },
  },

  "sym-hylian-twilight-princess": {
    zh: {
      what: "《塞尔达传说：黄昏公主》海拉鲁文（Twilight Princess Hylian）是任天堂为该作路牌与地图设计的虚构拉丁字母表，外观为带点或三角装饰的圆弧笔画。它在设定上不区分大小写，且并非拥有独立语法的自然语言。",
      principle: "由于任天堂 Wii 版本将整个游戏世界（连同文字路牌）相对 GameCube 版本做了**水平镜像翻转**，本套 52 张未重绘原图用大写 `A–Z`（26 符）对应 GameCube 正向字形、用小写 `a–z`（26 符）对应 Wii 镜像字形，满足 $|\\Sigma| = 26 + 26 = 52$ 且不含数字。**网页表示说明**：可视化模式直接呈现两套未重绘原图；文本模式中的 `[A]..[Z]` 与 `[a]..[z]` 仅作为区分正向/镜像原图的文本载体。",
      usage: "无参数。严格区分大小写：大写输入编码为 GameCube 正向图符，小写输入编码为 Wii 镜像图符；保留空格与换行，数字与标点将报错。\n\n```text\n编码: ZELDA zelda -> [Z][E][L][D][A] [z][e][l][d][a]\n解码: [Z][E][L][D][A] [z][e][l][d][a] -> ZELDA zelda\n```",
      tips: [
        "在 CTF 或游戏考据题中，若符号朝向与常见对照表左右相反，优先按 Wii 水平镜像（小写 `a–z` 分组）检索。",
        "黄昏公主海拉鲁文没有独立数字字形，原文中表示数字通常需以英文单词拼写。",
        "该字母表与《风之杖》《时之笛》的日语假名海拉鲁文完全不同，切勿混用。"
      ],
      examples: [
        ex("ZELDA zelda", "[Z][E][L][D][A] [z][e][l][d][a]"),
        ex("[H][Y][L][I][A][N]", "HYLIAN", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{TP}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{a..z}\\}| = 26 + 26 = 52", "GameCube 正向集与 Wii 镜像集大小"),
      ],
      aka: [
        "黄昏公主海拉鲁文", "海拉鲁文黄昏公主", "塞尔达黄昏公主文字", "Wii镜像海拉鲁文",
        "GameCube海拉鲁文", "Hylian Twilight Princess", "Twilight Princess Hylian",
        "Langage Hylian Twilight Princess", "TP Hylian", "Zelda Twilight Princess script",
        "Mirrored Wii Hylian", "Hyrule Latin alphabet"
      ],
    },
    en: {
      what: "Twilight Princess Hylian is a fictional monoalphabetic Latin writing system designed by Nintendo for signs and maps in *The Legend of Zelda: Twilight Princess*. Its rounded strokes, dots, and triangles visually transcribe English letters without inventing an independent grammar.",
      principle: "Because the Nintendo Wii edition horizontally mirrored the entire game world relative to the GameCube edition, the 52 unaltered source images encode uppercase `A–Z` (26 glyphs) as the GameCube standard orientation and lowercase `a–z` (26 glyphs) as the mirrored Wii orientation, giving $|\\Sigma| = 26 + 26 = 52$ with no numerals. **Honest web representation**: the visual keyboard renders the original PNG glyphs directly, while `[A]..[Z]` and `[a]..[z]` serve strictly as orientation-preserving text carriers.",
      usage: "No parameters. Case-sensitive: use uppercase `A–Z` for GameCube standard glyphs and lowercase `a–z` for Wii mirrored glyphs. Spaces and newlines are preserved; digits and punctuation raise an error.\n\n```text\nEncode: ZELDA zelda -> [Z][E][L][D][A] [z][e][l][d][a]\nDecode: [Z][E][L][D][A] [z][e][l][d][a] -> ZELDA zelda\n```",
      tips: [
        "If an inscription appears left-right flipped compared with standard charts, check the Wii mirrored lowercase group (`a–z`).",
        "Twilight Princess Hylian has no numeric glyphs; numbers in-universe are spelled out as words.",
        "Do not confuse this Latin-based script with the Japanese katakana syllabaries of Ocarina of Time or Wind Waker."
      ],
      examples: [
        ex("ZELDA zelda", "[Z][E][L][D][A] [z][e][l][d][a]"),
        ex("[H][Y][L][I][A][N]", "HYLIAN", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{TP}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{a..z}\\}| = 26 + 26 = 52", "Combined GameCube standard and Wii mirrored glyph sets"),
      ],
      aka: [
        "Hylian Twilight Princess", "Twilight Princess Hylian", "TP Hylian",
        "Langage Hylian Twilight Princess", "Zelda Twilight Princess alphabet",
        "Wii mirrored Hylian", "GameCube Hylian", "Hyrule script TP",
        "Twilight Princess cipher", "黄昏公主海拉鲁文", "海拉鲁文黄昏公主",
        "Wii镜像海拉鲁文"
      ],
    },
  },

  "sym-hylian-ocarina-of-time": {
    zh: {
      what: "《塞尔达传说：时之笛》海拉鲁文（Ocarina of Time Hylian，1998）是系列中最早的完整音节文字，字形呈棱角分明的像素几何风格，用于表现海拉鲁铭文与告示牌。",
      principle: "本字母表严格对应日语 46 个基础五十音（`ア..ン`），满足 $|\\Sigma_{\\mathrm{OoT}}| = 46$，**不包含**浊音（`ガ..ボ`）、半浊音（`パ..ポ`）、拉丁字母或数字。编码接受对应的 46 个片假名或平假名并规整为 `[ア]..[ン]` 记号。**网页表示说明**：图符键盘与视觉输出使用 46 张原始未重绘 PNG；方括号假名记号仅为网页文本载体，不表示原始图形本身。",
      usage: "无参数。编码输入 46 个基础清音片假名或平假名（如 `オカリナ`），解码输入 `[オ][カ][リ][ナ]` 记号；输入浊音（如 `ゼ`、`ダ`）或拉丁字母会立即报错。\n\n```text\n编码: オカリナ -> [オ][カ][リ][ナ]\n解码: [オ][カ][リ][ナ] -> オカリナ\n```",
      tips: [
        "游戏内文本多无词间空格，且由于缺少浊音符，像 `ZELDA`（ゼルダ）在古海拉鲁铭文中常借用清音 `セルタ` 近似记写。",
        "若密文出现带浊点/半浊点区分的 71 音节，请改用「海拉鲁文（风之杖）」入口。",
        "字符频率符合日语音节分布而非英语字母频率，可据此快速与拉丁海拉鲁文区分。"
      ],
      examples: [
        ex("オカリナ", "[オ][カ][リ][ナ]"),
        ex("[オ][カ][リ][ナ]", "オカリナ", {}, "decode"),
        ex("おかりな", "[オ][カ][リ][ナ]"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{OoT}}| = 46,\\quad \\Sigma_{\\mathrm{OoT}} \\subset \\Sigma_{\\mathrm{WW}}", "时之笛 46 清音集合（风之杖 71 音节集的真子集）"),
      ],
      aka: [
        "时之笛海拉鲁文", "海拉鲁文时之笛", "古海拉鲁文", "塞尔达时之笛文字",
        "海拉鲁46五十音", "Ocarina of Time Hylian", "Hylian Ocarina of Time",
        "Langage Hylien Ocarina of Time", "Old Hylian", "OoT Hylian",
        "Zelda 1998 script", "Gojuon Hylian"
      ],
    },
    en: {
      what: "Ocarina of Time Hylian (1998) is the earliest full syllabic writing system in *The Legend of Zelda* series, featuring angular, pixelated strokes carved onto Hyrule signs and monuments.",
      principle: "The script maps one-to-one onto the 46 base Japanese gojuon kana (`ア..ン`), so $|\\Sigma_{\\mathrm{OoT}}| = 46$, with **no** dakuten (`ガ..ボ`), handakuten (`パ..ポ`), Latin letters, or digits. Matching hiragana are normalized to katakana during encoding. **Honest web representation**: the symbol keyboard displays the 46 unaltered source PNGs; bracketed tokens such as `[オ][カ][リ][ナ]` are strictly a text carrier.",
      usage: "No parameters. Encode any of the 46 base gojuon katakana or hiragana (e.g., `オカリナ`), or decode bracketed tokens. Voiced kana such as `ゼ`/`ダ` and Latin letters are explicitly rejected.\n\n```text\nEncode: オカリナ -> [オ][カ][リ][ナ]\nDecode: [オ][カ][リ][ナ] -> オカリナ\n```",
      tips: [
        "In-game inscriptions typically omit word spaces and approximate voiced syllables using unvoiced base kana (e.g., `セルタ` for `ゼルダ`).",
        "If voiced/semi-voiced distinctions appear, switch to the 71-glyph Wind Waker Hylian entry.",
        "Syllable repetition patterns follow Japanese phonotactics rather than English letter frequencies."
      ],
      examples: [
        ex("オカリナ", "[オ][カ][リ][ナ]"),
        ex("[オ][カ][リ][ナ]", "オカリナ", {}, "decode"),
        ex("おかりな", "[オ][カ][リ][ナ]"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{OoT}}| = 46,\\quad \\Sigma_{\\mathrm{OoT}} \\subset \\Sigma_{\\mathrm{WW}}", "46-syllable gojuon subset of Wind Waker Hylian"),
      ],
      aka: [
        "Ocarina of Time Hylian", "Hylian Ocarina of Time", "Old Hylian", "OoT Hylian",
        "Langage Hylien Ocarina of Time", "Zelda 1998 Hylian", "Hylian 46 kana",
        "Gojuon Hylian", "Hyrule ancient script", "时之笛海拉鲁文", "古海拉鲁文",
        "海拉鲁46五十音"
      ],
    },
  },

  "sym-genshin-inazuman": {
    zh: {
      what: "稻妻文字（Inazuman Script）是游戏《原神》稻妻地区使用的虚构书写系统，常见于招牌、石碑与任务告示。其笔触灵感源于日语平假名书法，实际为面向拉丁字母的符号替换表。",
      principle: "本套未重绘原图收录 $|\\Sigma| = 27$ 个字形：26 个标准大写字母 `A–Z` 外加第 27 个异体字形 `s`（游戏考据中偶用于表示 `S` 或 `Z`）。为保证 27 张原图严格一一往返，本工具要求标准字母使用大写 `A–Z`，仅以小写 `s` 触发第 27 个异体原图。**网页表示说明**：图符键盘展示 27 张原始未重绘 PNG，文本域 `[A]..[Z]` 与 `[s]` 仅为结构化文本载体。",
      usage: "无参数。编码输入大写 `A–Z`（如需异体 S/Z 字形则输入小写 `s`），保留空格与换行；其他小写字母与数字会报错。解码输入方括号记号。\n\n```text\n编码: INAZUMA -> [I][N][A][Z][U][M][A]\n编码: GENsHIN -> [G][E][N][s][H][I][N]\n解码: [I][N][A][Z][U][M][A] -> INAZUMA\n```",
      tips: [
        "游戏场景中的稻妻招牌常按日式习惯**竖排且从右向左**书写，抄录成横排时需注意阅读顺序。",
        "解出拉丁字母后，游戏内原文常为日语罗马音拼写而非英语单词，需结合罗马音进一步辨义。",
        "若遇到 `S`/`Z` 异体字形，在键盘「异体字形（s）」分组点选或输入 `[s]` 即可精确还原。"
      ],
      examples: [
        ex("INAZUMA", "[I][N][A][Z][U][M][A]"),
        ex("[G][E][N][s][H][I][N]", "GENsHIN", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Inazuma}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{s}\\}| = 27", "稻妻文字 26 标准字母与 1 个异体符"),
      ],
      aka: [
        "稻妻文字", "原神稻妻文字", "稻妻字母表", "原神文字稻妻",
        "Inazuman", "Inazuman script", "Inazuma alphabet", "Genshin Impact Inazuman",
        "Langage Inazuman", "Langage Inazuman Genshin Impact", "Inazuma cipher",
        "Genshin Japanese script"
      ],
    },
    en: {
      what: "Inazuman Script is the fictional writing system of the Inazuma region in *Genshin Impact*, seen on shop banners, signs, and inscriptions. Although its brushwork visually evokes Japanese hiragana calligraphy, it functions as a letter-by-letter Latin substitution.",
      principle: "The unaltered image bundle contains $|\\Sigma| = 27$ glyphs: standard uppercase `A–Z` plus a 27th alternate glyph `s` occasionally used in-game for `S` or `Z`. To preserve a strict bijection across all 27 images, uppercase `A–Z` selects the 26 primary glyphs while lowercase `s` explicitly selects the alternate glyph. **Honest web representation**: the keyboard displays the original PNG images, while `[A]..[Z]` and `[s]` act strictly as a text carrier.",
      usage: "No parameters. Enter uppercase `A–Z` (and lowercase `s` only for the alternate S/Z glyph) to encode; other lowercase letters and digits are rejected. Decode bracketed tokens back to text.\n\n```text\nEncode: INAZUMA -> [I][N][A][Z][U][M][A]\nEncode: GENsHIN -> [G][E][N][s][H][I][N]\nDecode: [I][N][A][Z][U][M][A] -> INAZUMA\n```",
      tips: [
        "In-game Inazuma signs are frequently laid out vertically from right to left, following traditional Japanese signage.",
        "Decoded Latin strings in-game often represent romanized Japanese words rather than English.",
        "Use `[s]` (or the Alternate Glyph group in the visual keyboard) to match the variant S/Z sign."
      ],
      examples: [
        ex("INAZUMA", "[I][N][A][Z][U][M][A]"),
        ex("[G][E][N][s][H][I][N]", "GENsHIN", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Inazuma}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{s}\\}| = 27", "26 primary Inazuman letters plus 1 alternate S/Z glyph"),
      ],
      aka: [
        "Inazuman", "Inazuman script", "Inazuma alphabet", "Genshin Impact Inazuman",
        "Langage Inazuman", "Langage Inazuman Genshin Impact", "Genshin Inazuma script",
        "Inazuma hiragana cipher", "Inazuma sign language", "稻妻文字", "原神稻妻文字",
        "稻妻字母表"
      ],
    },
  },

  "sym-iokharic": {
    zh: {
      what: "约卡里克文字（Iokharic，又称 D&D 龙语文字 Draconic）是桌面角色扮演游戏《龙与地下城》（Dungeons & Dragons）中龙族所使用的虚构书写系统，笔画锐利如龙爪刻痕，常见于玩家手册与模组谜题。",
      principle: "字符集由 26 个拉丁字母 `A–Z` 与 10 个阿拉伯数字 `0–9` 构成，基数为 $|\\Sigma| = 26 + 10 = 36$，不区分大小写且不含标点。编解码在字母数字与方括号记号之间建立双射。**网页表示说明**：可视化键盘与输出渲染全部 36 张未重绘原始字形 PNG；文本模式中的 `[D][R][A][G][O][N]` 仅为兼容载体，不执行 D&D 龙语专有词典翻译。",
      usage: "无参数。编码输入 `A–Z`（自动转大写）与 `0–9`（保留空格与换行）；解码输入 `[A]..[Z]`、`[0]..[9]` 记号。标点与非 ASCII 字符会报错。\n\n```text\n编码: DRAGON 42 -> [D][R][A][G][O][N] [4][2]\n解码: [D][R][A][G][O][N] [4][2] -> DRAGON 42\n```",
      tips: [
        "字形多由 1 到 3 条交叉尖锐竖横爪痕组成，易与同属 RPG 龙语的 Dovahzul（上古卷轴龙语）区分。",
        "官方设定里约卡里克主要是书面代码体，没有统一口语读音标准；若解出的拉丁串不像英语，可能是模组内置的龙语词根。",
        "不支持标点符号，处理含标点的线索前请先剥离标点。"
      ],
      examples: [
        ex("DRAGON 42", "[D][R][A][G][O][N] [4][2]"),
        ex("[D][R][A][G][O][N]", "DRAGON", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Iokharic}}| = 26 + 10 = 36", "约卡里克字母与数字总字符集大小"),
      ],
      aka: [
        "约卡里克文字", "约卡里克龙语", "龙语字母", "D&D龙语文字", "龙与地下城龙语",
        "Iokharic", "Iokharic script", "Iokharic alphabet", "Langage Iokharique",
        "D&D Draconic", "Draconic alphabet", "Dungeons and Dragons Draconic",
        "Dragon claw script"
      ],
    },
    en: {
      what: "Iokharic (also called the Draconic script) is the fictional writing system used by dragons in *Dungeons & Dragons* (D&D). Its sharp, claw-like strokes of one to three horizontal and vertical slashes appear across rulebooks and tabletop puzzle handouts.",
      principle: "The captured glyph set comprises 26 uppercase Latin letters `A–Z` and 10 digits `0–9`, giving $|\\Sigma| = 26 + 10 = 36$ with case-insensitive encoding and no punctuation. **Honest web representation**: the visual keyboard and output show all 36 unaltered PNG glyphs, while `[D][R][A][G][O][N]` is strictly a text carrier and does not translate in-universe Draconic vocabulary.",
      usage: "No parameters. Encode `A–Z` (uppercased automatically) and `0–9` with spaces and newlines preserved; decode bracketed tokens back to alphanumeric text.\n\n```text\nEncode: DRAGON 42 -> [D][R][A][G][O][N] [4][2]\nDecode: [D][R][A][G][O][N] [4][2] -> DRAGON 42\n```",
      tips: [
        "Iokharic differs from other fantasy dragon scripts such as *Skyrim*'s Dovahzul; look for crisp 1–3 stroke claw marks.",
        "Official D&D sources treat Iokharic primarily as a written script without standardized spoken pronunciation; decoded text may still be Draconic lexicon rather than English.",
        "Punctuation is unsupported and raises an explicit error."
      ],
      examples: [
        ex("DRAGON 42", "[D][R][A][G][O][N] [4][2]"),
        ex("[D][R][A][G][O][N]", "DRAGON", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Iokharic}}| = 26 + 10 = 36", "Iokharic alphanumeric alphabet cardinality"),
      ],
      aka: [
        "Iokharic", "Iokharic script", "Iokharic alphabet", "Langage Iokharique",
        "D&D Draconic", "Draconic script", "Draconic alphabet", "Dungeons & Dragons script",
        "Dragon claw alphabet", "约卡里克文字", "约卡里克龙语", "D&D龙语文字"
      ],
    },
  },

  "sym-matoran": {
    zh: {
      what: "马托兰文字（Matoran Alphabet）源自乐高《生化战士》（Lego Bionicle）世界观，是马托兰宇宙与马塔·努伊（Mata Nui）通用书面符号。每个标准字形由一个外圆配内部 1–2 个圆点与 1–3 条线段组成。",
      principle: "本套未重绘原图包含 $|\\Sigma| = 27$ 个符号：26 个标准圆形大写字母 `A–Z` 外加 1 个六边形外框变体 `k`（六边形马托兰变体内部笔画与圆形版一致，唯独字母 K 构造不同）。为精确区分全部 27 张原图，编码要求标准字母使用大写 `A–Z`，仅小写 `k` 映射六边形变体 `[k]`。**网页表示说明**：可视化模式直接渲染 27 张原始 PNG，文本方括号记号仅为载体。",
      usage: "无参数。编码输入大写 `A–Z` 与可选小写变体 `k`（保留空格与换行）；其他小写字母、数字和标点将显式报错。解码输入方括号记号。\n\n```text\n编码: MATA NUI -> [M][A][T][A] [N][U][I]\n编码: LEGO k -> [L][E][G][O] [k]\n解码: [M][A][T][A] -> MATA\n```",
      tips: [
        "辨认特征为等大圆形外框内嵌圆点与放射短线；若线索外框呈正六边形，字母 `K` 需核对 `k` 六边形变体图符。",
        "解出的词可能是生化战士专有词汇（例如 `MATA` 在设定中意为「精神/灵魂」），属于字母转写而非自动词典翻译。",
        "本套未重绘原图不含数字 `0–9` 图像，故严格限定于 27 个字母与变体符号。"
      ],
      examples: [
        ex("MATA NUI", "[M][A][T][A] [N][U][I]"),
        ex("[L][E][G][O] [k]", "LEGO k", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Matoran}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{k}\\}| = 27", "马托兰 26 圆形字母与 1 个六边形 K 变体"),
      ],
      aka: [
        "马托兰文字", "马托兰字母", "生化战士文字", "乐高生化战士字母", "马塔努伊文字",
        "Matoran", "Matoran alphabet", "Matoran script", "Langage Matoran",
        "Bionicle alphabet", "Lego Bionicle script", "Mata Nui alphabet",
        "Circular Bionicle cipher"
      ],
    },
    en: {
      what: "The Matoran Alphabet comes from the Lego *Bionicle* universe (home of Mata Nui). Each standard glyph consists of an outer circle enclosing one or two small dots and one to three straight strokes.",
      principle: "The unaltered image archive provides $|\\Sigma| = 27$ glyphs: the 26 circular uppercase letters `A–Z` plus 1 hexagonal-frame variant `k` (in the hexagonal Matoran variant, interior lines match the circular set except for `K`). Uppercase `A–Z` maps to the circular letters and lowercase `k` maps strictly to the hexagonal `K` glyph. **Honest web representation**: the visual keyboard shows the original PNG files directly, while bracketed tokens act only as a text carrier.",
      usage: "No parameters. Enter uppercase `A–Z` (and lowercase `k` for the hexagonal K variant) with spaces and newlines preserved; other lowercase letters, digits, and punctuation raise errors.\n\n```text\nEncode: MATA NUI -> [M][A][T][A] [N][U][I]\nEncode: LEGO k -> [L][E][G][O] [k]\nDecode: [M][A][T][A] -> MATA\n```",
      tips: [
        "Look for uniform circles filled with dots and bars; if the puzzle uses hexagonal frames, check the lowercase `k` tile for the distinct `K` form.",
        "Decoded strings may be in-universe Bionicle words (for instance, `MATA` means 'Spirit'); this codec transcribes letters rather than translating lore vocabulary.",
        "Digits `0–9` are outside the 27 bundled source images and are rejected."
      ],
      examples: [
        ex("MATA NUI", "[M][A][T][A] [N][U][I]"),
        ex("[L][E][G][O] [k]", "LEGO k", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Matoran}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{k}\\}| = 27", "26 circular Matoran letters plus the hexagonal K variant"),
      ],
      aka: [
        "Matoran", "Matoran alphabet", "Matoran script", "Langage Matoran",
        "Bionicle alphabet", "Lego Bionicle cipher", "Mata Nui script", "Bionicle symbols",
        "Circular Matoran", "马托兰文字", "生化战士文字", "乐高生化战士字母"
      ],
    },
  },

  "sym-sheikah": {
    zh: {
      what: "希卡文字（Sheikah Script）出自任天堂《塞尔达传说：旷野之息》（Breath of the Wild），广泛出现于希卡之石、神庙终端与古代遗迹界面。其外观呈方形迷宫状，由正交直线段与孤立圆点构成。",
      principle: "希卡文字是覆盖完整字母、数字与常用标点的单表替换系统，共 $|\\Sigma| = 26 + 10 + 4 = 40$ 个未重绘原图：`A–Z`、`0–9` 以及 4 个标点 `!`、`-`、`.`、`?`。编码不区分大小写（统一大写），保留空格与换行。**网页表示说明**：图符键盘与视觉输出直接展示 40 张原始 PNG；文本模式中的 `[S][H][E][I][K][A][H]` 仅为等价载体。",
      usage: "无参数。编码支持 `A–Z`、`0–9` 与 `! - . ?`（自动转大写，保留空格换行）；解码输入方括号记号。超出 40 符范围的标点会报错。\n\n```text\n编码: SHEIKAH-01?! -> [S][H][E][I][K][A][H][-][0][1][?][!]\n解码: [Z][E][L][D][A] -> ZELDA\n```",
      tips: [
        "游戏界面里希卡符号可能以实心底或镂空底出现，但底色反转不改变其对应字母含义。",
        "与格鲁德文（Gerudo）、海拉鲁文（Hylian）等其他塞尔达体系独立，切勿混淆；希卡文最显著特征是等宽正方网格与孤立圆点。",
        "常见游戏内铭文多为英语词组（如 `SHEIKAH`、`DUNGEON`、`MASTER`），非常适合 CTF 图符替换题。"
      ],
      examples: [
        ex("SHEIKAH-01?!", "[S][H][E][I][K][A][H][-][0][1][?][!]"),
        ex("[Z][E][L][D][A]", "ZELDA", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Sheikah}}| = 26 + 10 + 4 = 40", "希卡字符集规模（字母 + 数字 + 4 标点）"),
      ],
      aka: [
        "希卡文字", "希卡字母", "旷野之息文字", "塞尔达希卡文", "希卡之石文字",
        "Sheikah", "Sheikah script", "Sheikah alphabet", "Langage Sheikah",
        "Breath of the Wild script", "BOTW Sheikah", "Zelda Sheikah cipher",
        "Ancient Sheikah glyphs"
      ],
    },
    en: {
      what: "Sheikah Script comes from Nintendo's *The Legend of Zelda: Breath of the Wild*, appearing across Sheikah Slate screens, shrines, and ancient terminals. Each glyph fills a square tile with maze-like horizontal/vertical bars and isolated dots.",
      principle: "Sheikah is a monoalphabetic alphanumeric substitution covering $|\\Sigma| = 26 + 10 + 4 = 40$ unaltered source images: uppercase `A–Z`, digits `0–9`, and four punctuation signs `!`, `-`, `.`, and `?`. Encoding uppercases input automatically and preserves spaces and newlines. **Honest web representation**: the visual keyboard renders all 40 unaltered PNG tiles; bracketed tokens are solely a text carrier.",
      usage: "No parameters. Encode `A–Z`, `0–9`, and `! - . ?` (case-insensitive) or decode bracketed tokens. Any character outside these 40 symbols throws an error.\n\n```text\nEncode: SHEIKAH-01?! -> [S][H][E][I][K][A][H][-][0][1][?][!]\nDecode: [Z][E][L][D][A] -> ZELDA\n```",
      tips: [
        "In-game glyphs appear on both solid and hollow square backgrounds without changing their character values.",
        "Sheikah is independent of Hylian, Gerudo, and Goron scripts; its hallmark is a uniform square maze grid with corner dots.",
        "Unlike kana-based Hylian scripts, Breath of the Wild Sheikah inscriptions usually spell English words directly."
      ],
      examples: [
        ex("SHEIKAH-01?!", "[S][H][E][I][K][A][H][-][0][1][?][!]"),
        ex("[Z][E][L][D][A]", "ZELDA", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Sheikah}}| = 26 + 10 + 4 = 40", "Sheikah character set size (letters + digits + 4 punctuation marks)"),
      ],
      aka: [
        "Sheikah", "Sheikah script", "Sheikah alphabet", "Langage Sheikah",
        "Breath of the Wild alphabet", "BOTW Sheikah", "Zelda Sheikah cipher",
        "Sheikah Slate glyphs", "Ancient Sheikah writing", "希卡文字", "旷野之息文字",
        "希卡之石文字"
      ],
    },
  },

  "sym-simlish": {
    zh: {
      what: "模拟市民文字（Simlish）由 Maxis 工作室的 Will Wright 为《模拟市民》（The Sims）与《模拟城市》系列创造。Simlish 原本设计为不可直译的虚构拟声语以激发玩家想象，但玩家社区依据其酷似拉丁/希腊字母的外观整理出了逐字母对照字体。",
      principle: "本套未重绘原图完整覆盖 52 个区分大小写的 Simlish 字形（大写 `A–Z` 与小写 `a–z` 形状各不相同），基数 $|\\Sigma| = 26 + 26 = 52$，不含数字与标点。编解码严格区分大小写以实现 52 字形无损往返。**网页表示说明**：图符键盘渲染原始未重绘 PNG，文本模式 `[S][i][m][s]` 仅为结构化载体，不涉及语义翻译。",
      usage: "无参数。严格区分大小写：编码支持 `A–Z` 与 `a–z`（保留空格与换行）；解码输入方括号记号。数字与标点将报错。\n\n```text\n编码: Sims Maxis -> [S][i][m][s] [M][a][x][i][s]\n解码: [M][A][X][I][S] -> MAXIS\n```",
      tips: [
        "游戏中角色看板与海报上的 Simlish 往往本就是无意义的装饰字符，只有人工按玩家字母表编写的彩蛋或谜题才可译出有意义文本。",
        "大小写字形存在明显差异，按视觉抄录时需区分键盘上的「大写」与「小写」两组原图。",
        "Simlish 外观接近变形拉丁或希腊字符，常与《模拟市民》《Maxis》或绿菱形晶体线索相伴出现。"
      ],
      examples: [
        ex("Sims Maxis", "[S][i][m][s] [M][a][x][i][s]"),
        ex("[M][A][X][I][S]", "MAXIS", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Simlish}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{a..z}\\}| = 52", "Simlish 大小写独立字形总数"),
      ],
      aka: [
        "模拟市民文字", "模拟市民字母", "模拟人生文字", "Simlish", "Simlish alphabet",
        "Simlish script", "Langage Simlish", "The Sims alphabet", "Les Sims alphabet",
        "Maxis Simlish", "Will Wright Simlish", "Sims font cipher"
      ],
    },
    en: {
      what: "Simlish was invented by Will Wright at Maxis for *The Sims* and *SimCity*. Although created as untranslatable gibberish so players could imagine character dialogue, fans compiled letter-by-letter correspondence charts based on Simlish glyphs' visual similarity to Latin and Greek letters.",
      principle: "The unaltered image collection provides $|\\Sigma| = 26 + 26 = 52$ distinct glyphs for uppercase `A–Z` and lowercase `a–z` (no digits or punctuation). Encoding and decoding are strictly case-sensitive to guarantee a lossless 52-symbol bijection. **Honest web representation**: the visual keyboard displays the unaltered PNGs, while `[S][i][m][s]` is strictly a text carrier, not semantic translation.",
      usage: "No parameters. Case-sensitive encoding accepts `A–Z` and `a–z` with spaces and newlines preserved; decoding maps bracketed tokens back to exact case.\n\n```text\nEncode: Sims Maxis -> [S][i][m][s] [M][a][x][i][s]\nDecode: [M][A][X][I][S] -> MAXIS\n```",
      tips: [
        "In-game Simlish posters are often intentional nonsense; meaningful English text appears mainly in fan-crafted puzzles or Easter eggs.",
        "Uppercase and lowercase glyphs differ visually, so verify both keyboard groups when transcribing an image.",
        "Digits and punctuation are outside the 52-glyph set and raise an explicit error."
      ],
      examples: [
        ex("Sims Maxis", "[S][i][m][s] [M][a][x][i][s]"),
        ex("[M][A][X][I][S]", "MAXIS", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Simlish}}| = |\\{\\mathrm{A..Z}\\}| + |\\{\\mathrm{a..z}\\}| = 52", "Distinct upper- and lowercase Simlish glyph count"),
      ],
      aka: [
        "Simlish", "Simlish alphabet", "Simlish script", "Langage Simlish",
        "The Sims alphabet", "Les Sims script", "Maxis Simlish", "Will Wright Simlish",
        "Sims cipher", "模拟市民文字", "模拟市民字母", "模拟人生文字"
      ],
    },
  },

  "sym-genshin-sumeru": {
    zh: {
      what: "须弥文字（Sumeru Script）是游戏《原神》须弥地区的虚构书写体系，见于须弥城公告牌、遗迹石刻与学术文书。其字形借鉴印度天城体（Devanagari）顶横线与曲线书法美感，本质为 26 个拉丁字母的单表替换。",
      principle: "字符集精确包含 26 个大写拉丁字母 `A–Z`，基数 $|\\Sigma_{\\mathrm{Sumeru}}| = 26$，不含数字与标点。编码自动将小写转为大写并输出 `[A]..[Z]`，解码严格还原大写字母。**网页表示说明**：可视化键盘与输出展示 26 张原始未重绘 PNG，方括号记号仅为文本载体。",
      usage: "无参数。编码输入拉丁字母（保留空格与换行，自动转大写）；解码输入 `[A]..[Z]` 记号。数字与标点会报错。\n\n```text\n编码: SUMERU -> [S][U][M][E][R][U]\n解码: [G][E][N][S][H][I][N] -> GENSHIN\n```",
      tips: [
        "显著视觉特征是仿天城体的水平顶杠与连贯弧线，易于同提瓦特哥特体、稻妻平假名体区分。",
        "游戏内铭文解码后常为英文或拉丁语词汇，可结合《原神》须弥教令院背景校验拼写。",
        "不支持数字 `0–9` 与标点符号，输入前需剔除非字母字符。"
      ],
      examples: [
        ex("SUMERU", "[S][U][M][E][R][U]"),
        ex("[G][E][N][S][H][I][N]", "GENSHIN", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Sumeru}}| = 26,\\quad E(c) = [\\mathrm{upper}(c)]", "须弥文字 26 字母映射关系"),
      ],
      aka: [
        "须弥文字", "原神须弥文字", "须弥字母表", "须弥天城体文字",
        "Sumeru", "Sumeru script", "Sumeru alphabet", "Genshin Impact Sumeru",
        "Langage Sumeru", "Langage Sumeru Genshin Impact", "Sumeru Devanagari script",
        "Akademiya script"
      ],
    },
    en: {
      what: "Sumeru Script is the fictional alphabet of the Sumeru region in *Genshin Impact*, appearing on Akademiya notices, signs, and ruin tablets. Its calligraphic horizontal top bars and curves draw inspiration from Devanagari, while encoding a 26-letter Latin substitution.",
      principle: "The unaltered glyph set covers exactly the 26 Latin letters `A–Z` ($|\\Sigma_{\\mathrm{Sumeru}}| = 26$), without digits or punctuation. Encoding uppercases letters automatically; decoding restores uppercase `A–Z`. **Honest web representation**: the keyboard renders the 26 original PNG glyphs, and `[A]..[Z]` serves purely as a text carrier.",
      usage: "No parameters. Encode Latin letters (spaces and newlines preserved) or decode bracketed tokens.\n\n```text\nEncode: SUMERU -> [S][U][M][E][R][U]\nDecode: [G][E][N][S][H][I][N] -> GENSHIN\n```",
      tips: [
        "Distinguish Sumeru from other *Genshin Impact* scripts by its Devanagari-like top bar and curved flourishes.",
        "In-game Sumeru inscriptions frequently decode to English or Latin words.",
        "Digits and punctuation are outside the 26-glyph set and are rejected."
      ],
      examples: [
        ex("SUMERU", "[S][U][M][E][R][U]"),
        ex("[G][E][N][S][H][I][N]", "GENSHIN", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Sumeru}}| = 26,\\quad E(c) = [\\mathrm{upper}(c)]", "Sumeru 26-letter substitution bijection"),
      ],
      aka: [
        "Sumeru", "Sumeru script", "Sumeru alphabet", "Genshin Impact Sumeru",
        "Langage Sumeru", "Langage Sumeru Genshin Impact", "Sumeru Devanagari cipher",
        "Genshin Sumeru letters", "Akademiya alphabet", "须弥文字", "原神须弥文字",
        "须弥字母表"
      ],
    },
  },

  "sym-genshin-teyvat": {
    zh: {
      what: "提瓦特文字（Teyvat Script，又称提瓦特通用文字）是《原神》提瓦特大陆最广泛使用的虚构字母表，常见于蒙德、璃月等地的商铺招牌与界面装饰。其风格类似欧洲哥特体（Fraktur）的变形拉丁字母。",
      principle: "字符集涵盖 26 个拉丁字母 `A–Z`（$|\\Sigma_{\\mathrm{Teyvat}}| = 26$），不含数字与标点。编码不区分大小写并统一输出大写载体 `[A]..[Z]`。**网页表示说明**：图符键盘展示 26 张未重绘原图 PNG，文本方括号记号仅为网页载体。",
      usage: "无参数。编码输入 `A–Z`（自动转大写，保留空格与换行）；解码输入方括号记号。\n\n```text\n编码: TEYVAT -> [T][E][Y][V][A][T]\n解码: [I][M][P][A][C][T] -> IMPACT\n```",
      tips: [
        "视觉辨认提示：提瓦特文字中字母 `S` 与 `Z` 的字形非常相近，人工抄录时极易互换混淆，解码不顺时建议互换检查。",
        "提瓦特文字偏哥特/花体衬线，与稻妻（类平假名）及须弥（类天城体）风格截然不同。",
        "不含数字与标点，且仅做字母转写，不涉及游戏专有名词翻译。"
      ],
      examples: [
        ex("TEYVAT", "[T][E][Y][V][A][T]"),
        ex("[I][M][P][A][C][T]", "IMPACT", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Teyvat}}| = 26,\\quad D(E(x)) = \\mathrm{upper}(x)", "提瓦特通用 26 字母往返恒等式"),
      ],
      aka: [
        "提瓦特文字", "提瓦特通用文字", "原神提瓦特文字", "原神通用文字", "蒙德文字",
        "Teyvat", "Teyvat script", "Teyvat alphabet", "Teyvat common script",
        "Genshin Impact Teyvat", "Langage Teyvat", "Langage Teyvat Genshin Impact",
        "Mondstadt Liyue script"
      ],
    },
    en: {
      what: "Teyvat Script (the Teyvat Common Script) is the most widespread fictional writing system in *Genshin Impact*, appearing across Mondstadt, Liyue, and general game signage. Its angular strokes resemble stylized Gothic/Fraktur Latin letters.",
      principle: "The unaltered glyph collection covers the 26 Latin letters `A–Z` ($|\\Sigma_{\\mathrm{Teyvat}}| = 26$), excluding digits and punctuation. Encoding normalizes input to uppercase and emits `[A]..[Z]`. **Honest web representation**: the visual keyboard displays the 26 original PNG images directly; bracketed tokens are purely a text carrier.",
      usage: "No parameters. Encode `A–Z` (case-insensitive, spaces and newlines preserved) or decode bracketed tokens.\n\n```text\nEncode: TEYVAT -> [T][E][Y][V][A][T]\nDecode: [I][M][P][A][C][T] -> IMPACT\n```",
      tips: [
        "The glyphs for `S` and `Z` are visually very similar and easy to swap during manual transcription.",
        "Its Fraktur-like blackletter feel clearly separates it from Inazuman (hiragana-inspired) and Sumeru (Devanagari-inspired) scripts.",
        "Digits and punctuation are rejected."
      ],
      examples: [
        ex("TEYVAT", "[T][E][Y][V][A][T]"),
        ex("[I][M][P][A][C][T]", "IMPACT", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Teyvat}}| = 26,\\quad D(E(x)) = \\mathrm{upper}(x)", "Round-trip identity over the 26-letter Teyvat alphabet"),
      ],
      aka: [
        "Teyvat", "Teyvat script", "Teyvat alphabet", "Teyvat common script",
        "Genshin Impact Teyvat", "Langage Teyvat", "Langage Teyvat Genshin Impact",
        "Mondstadt script", "Genshin common alphabet", "提瓦特文字", "提瓦特通用文字",
        "原神通用文字"
      ],
    },
  },

  "sym-vulcan": {
    zh: {
      what: "瓦肯文字（Vulcan Script）源自《星际迷航》（Star Trek）中的瓦肯星文明（如斯波克 Spock）。传统瓦肯书法以纵排主干与螺旋圆弧著称；互联网广泛流传了一套将 26 个拉丁字母一一映射为纵长螺旋符号的简化对照表。",
      principle: "本工具收录该简化 26 字母对照表的全部未重绘原图（$|\\Sigma_{\\mathrm{Vulcan}}| = 26$，仅含 `A–Z`，无数字与标点）。需如实说明：据瓦肯语言研究所（Vulcan Language Institute）指出，网传 26 字母单表替换属于简化约定，并不等同于设定中完整的纵排瓦肯书法语法。**网页表示说明**：图符键盘呈现 26 张原始 PNG，文本 `[S][P][O][C][K]` 仅为结构化载体。",
      usage: "无参数。编码支持 `A–Z`（自动转大写，保留空格换行）；解码输入方括号记号。数字 `0–9` 与标点将显式报错。\n\n```text\n编码: SPOCK -> [S][P][O][C][K]\n解码: [S][T][A][R][T][R][E][K] -> STARTREK\n```",
      tips: [
        "单枚字形呈纵长比例（高约宽的 2.4 倍），带有纵轴直线与顶部同心螺旋/靶环状弧线，极具辨识度。",
        "此类简化 26 字母表常用于谜题与粉丝彩蛋；若遇到带音节连写的传统瓦肯书法（Vulcan Calligraphy），需查阅专门的音位规则而非简单字母替换。",
        "不支持数字 `0–9` 与标点符号。"
      ],
      examples: [
        ex("SPOCK", "[S][P][O][C][K]"),
        ex("[S][T][A][R][T][R][E][K]", "STARTREK", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Vulcan}}| = 26,\\quad \\Sigma_{\\mathrm{Vulcan}} = \\{\\mathrm{A},\\dots,\\mathrm{Z}\\}", "简化瓦肯 26 字母替换域"),
      ],
      aka: [
        "瓦肯文字", "瓦肯字母", "星际迷航瓦肯文", "斯波克文字", "瓦肯书法替换表",
        "Vulcan", "Vulcan script", "Vulcan alphabet", "Langage Vulcain",
        "Star Trek Vulcan", "Spock alphabet", "Vulcan calligraphy cipher",
        "Vulcan A-Z substitution"
      ],
    },
    en: {
      what: "Vulcan Script represents the fictional writing associated with the Vulcans (such as Spock) in *Star Trek*. While traditional Vulcan calligraphy is a complex vertical aesthetic of stems and spirals, a simplified 26-letter Latin substitution chart circulates widely in puzzles and fan fonts.",
      principle: "This codec binds the 26 unaltered source PNGs for `A–Z` ($|\\Sigma_{\\mathrm{Vulcan}}| = 26$, no digits or punctuation). As noted by the Vulcan Language Institute, simplified 26-letter online charts do not reflect full canonical Vulcan calligraphic phonology and should be treated strictly as a monoalphabetic puzzle table. **Honest web representation**: the visual keyboard shows the unaltered PNG glyphs; bracketed tokens are solely a text carrier.",
      usage: "No parameters. Encode `A–Z` (uppercased automatically, spaces and newlines preserved) or decode bracketed tokens. Digits `0–9` and punctuation throw an error.\n\n```text\nEncode: SPOCK -> [S][P][O][C][K]\nDecode: [S][T][A][R][T][R][E][K] -> STARTREK\n```",
      tips: [
        "Glyphs are tall and vertical with central stems and wide target-like upper spirals.",
        "Keep in mind the distinction between this fan-circulated 26-letter substitution and full syllabic Vulcan calligraphy.",
        "Digits and punctuation have no representation in this 26-glyph chart."
      ],
      examples: [
        ex("SPOCK", "[S][P][O][C][K]"),
        ex("[S][T][A][R][T][R][E][K]", "STARTREK", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Vulcan}}| = 26,\\quad \\Sigma_{\\mathrm{Vulcan}} = \\{\\mathrm{A},\\dots,\\mathrm{Z}\\}", "Simplified Vulcan 26-letter substitution domain"),
      ],
      aka: [
        "Vulcan", "Vulcan script", "Vulcan alphabet", "Langage Vulcain",
        "Star Trek Vulcan", "Spock script", "Vulcan calligraphy", "Star Trek alphabet",
        "Vulcan substitution", "瓦肯文字", "瓦肯字母", "星际迷航瓦肯文"
      ],
    },
  },

  "sym-atlantean": {
    zh: {
      what: "亚特兰蒂斯文字（Atlantean）由语言学家 Marc Okrand（也是克林贡语创作者）为 2001 年迪士尼动画电影《亚特兰蒂斯：失落的帝国》专门创作，包含独立词汇、简化语法以及受原始印欧与古老铭文启发的圆弧字形。",
      principle: "完整设定包含拉丁字母、英语二合字母（`CH`/`SH`/`TH`）及点横数字，且多行铭文采用**牛耕式转行书写（boustrophedon）**（奇偶行左右交替方向）。**严格离线未重绘边界**：本工具箱恪守零人工重绘原则，精确收录离线完整采集到的 $|\\Sigma_{\\mathrm{Atl,20}}| = 20$ 张原始 PNG：`A, D, E, I, L, N, S, T, Y`（9 字母）、二合字母 `CH`（1 符）以及全部 10 个数字 `0–9`（1–10 亚特兰蒂斯语读法依次为 `din, dut, sey, kut, sha, luk, tos, ya, nit, ehep`）。编码最长匹配优先识别 `CH`，对未采集字母显式报错而不臆造图形。**网页表示说明**：图符键盘渲染这 20 张原图，文本 `[A]..[CH]..[9]` 为结构化载体。",
      usage: "无参数。编码支持已采集的 20 符（`A D E I L N S T Y`、`CH` 与 `0–9`，不区分大小写，保留空格换行）；解码输入对应方括号记号。输入未采集字母（如 `M`、`O` 或单独的 `C`）会立即报错。\n\n```text\n编码: ATLANTIS 1996 CH -> [A][T][L][A][N][T][I][S] [1][9][9][6] [CH]\n编码: DISNEY -> [D][I][S][N][E][Y]\n解码: [D][I][S][N][E][Y] -> DISNEY\n```",
      tips: [
        "二合字母 `CH` 对应单个独立原图，编码时自动优先匹配两位 `CH` 并输出 `[CH]`；单独出现 `C` 或 `H` 因不在已采集 20 符内会显式拒绝。",
        "遇到多行电影铭文时，注意第二、四等偶数行需按牛耕式从右向左反向抄录。",
        "本入口诚实声明仅覆盖离线原图已核验的 20 符子集，绝不以矢量重绘冒充未采集原图。"
      ],
      examples: [
        ex("ATLANTIS 1996 CH", "[A][T][L][A][N][T][I][S] [1][9][9][6] [CH]"),
        ex("[D][I][S][N][E][Y]", "DISNEY", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Atl,20}}| = 9 + 1 + 10 = 20", "已离线采集未重绘亚特兰蒂斯原图构成（9 字母 + CH + 10 数字）"),
      ],
      aka: [
        "亚特兰蒂斯文字", "亚特兰蒂斯字母", "亚特兰蒂斯失落的帝国文字", "迪士尼亚特兰蒂斯文",
        "牛耕式亚特兰蒂斯文", "Atlantean", "Atlantean alphabet", "Atlantean script",
        "Langue Atlante", "Atlantis The Lost Empire", "Marc Okrand Atlantean",
        "Atlantean numerals", "Boustrophedon Atlantean"
      ],
    },
    en: {
      what: "Atlantean is a constructed language and writing system created by linguist Marc Okrand (creator of Klingon) for Disney's 2001 animated film *Atlantis: The Lost Empire*, featuring rounded glyphs inspired by Proto-Indo-European and ancient inscriptions.",
      principle: "The full fictional system adds English digraphs (`CH`, `SH`, `TH`), dot-and-bar numerals (1–10 named `din, dut, sey, kut, sha, luk, tos, ya, nit, ehep`), and multi-line **boustrophedon** reading (alternating left-to-right and right-to-left). **Strict unredrawn boundary**: honoring the zero-redraw rule, this entry covers the exact $|\\Sigma_{\\mathrm{Atl,20}}| = 20$ unaltered offline-captured PNGs: `A, D, E, I, L, N, S, T, Y` (9 letters), digraph `CH` (1 glyph), and all 10 digits `0–9`. Encoding matches `CH` first and explicitly rejects uncaptured letters instead of fabricating glyphs. **Honest web representation**: the keyboard renders those 20 original PNGs while bracketed tokens serve as the text carrier.",
      usage: "No parameters. Encode any combination of the 20 captured units (`A D E I L N S T Y`, `CH`, and `0–9`, case-insensitive) or decode bracketed tokens. Uncaptured letters (such as `M`, `O`, or lone `C`) raise an error.\n\n```text\nEncode: ATLANTIS 1996 CH -> [A][T][L][A][N][T][I][S] [1][9][9][6] [CH]\nEncode: DISNEY -> [D][I][S][N][E][Y]\nDecode: [D][I][S][N][E][Y] -> DISNEY\n```",
      tips: [
        "Digraph `CH` maps to its own single glyph (`[CH]`), matched ahead of single characters.",
        "For multi-line film inscriptions, remember boustrophedon order: reverse every second line when transcribing.",
        "Only the 20 verified offline original images are enabled; missing letters are honestly rejected rather than redrawn."
      ],
      examples: [
        ex("ATLANTIS 1996 CH", "[A][T][L][A][N][T][I][S] [1][9][9][6] [CH]"),
        ex("[D][I][S][N][E][Y]", "DISNEY", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Atl,20}}| = 9 + 1 + 10 = 20", "Offline-captured Atlantean glyph set (9 letters + CH + 10 digits)"),
      ],
      aka: [
        "Atlantean", "Atlantean script", "Atlantean alphabet", "Langue Atlante",
        "Atlantis The Lost Empire", "Disney Atlantean", "Marc Okrand Atlantean",
        "Atlantean digraph CH", "Atlantean numerals", "Boustrophedon script",
        "亚特兰蒂斯文字", "亚特兰蒂斯字母"
      ],
    },
  },

  "sym-asl": {
    zh: {
      what: "美国手语指拼字母表（ASL / American Manual Alphabet，简称 AMA）用于以单手手指与手掌形态逐字母拼读人名、专有名词或拼写词汇。手语本身包含丰富的整词动作与空间语法，本工具专门处理单手 26 字母指拼。",
      principle: "字符集严格对应 `A–Z` 共 $|\\Sigma_{\\mathrm{ASL}}| = 26$ 个单手手势原图，不含数字手势或整词动作。编码自动转大写并生成 `[A]..[Z]`，解码将记号还原为大写拉丁字母。**网页表示说明**：可视化键盘与输出直接展示 26 张原始未重绘手势 PNG；文本模式中的 `[U][S][A]` 仅为结构化载体，不等同于视觉手势本身。",
      usage: "无参数。编码支持 `A–Z`（自动转大写，保留空格与换行）；解码输入方括号记号，或在图符键盘按手势形态直接点选。\n\n```text\n编码: USA ASL -> [U][S][A] [A][S][L]\n解码: [H][E][L][L][O] -> HELLO\n```",
      tips: [
        "美国手语字母表（ASL/AMA）与法国手语（LSF）在多数字母上高度相近，但与双手拼读的英国手语（BSL）截然不同；静态图集里 `J` 与 `Z` 在真实手语中还带有手腕运动轨迹。",
        "日常手语交流中大量词汇使用整词手势而非逐字母拼写，切勿把字母指拼等同于完整 ASL 语言翻译。",
        "不含数字 `0–9` 与标点，输入数字会显式报错。"
      ],
      examples: [
        ex("USA ASL", "[U][S][A] [A][S][L]"),
        ex("[H][E][L][L][O]", "HELLO", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{ASL}}| = 26,\\quad E: \\{\\mathrm{A..Z}\\} \\to \\{[\\mathrm{A}]..[\\mathrm{Z}]\\}", "ASL 单手 26 字母指拼双射"),
      ],
      aka: [
        "美国手语字母", "ASL手语", "美国手语指拼", "单手手语字母", "手势字母表",
        "ASL", "ASL alphabet", "American Sign Language", "American Manual Alphabet",
        "AMA fingerspelling", "Langue des Signes Americaine", "Fingerspelling cipher",
        "One-handed sign alphabet"
      ],
    },
    en: {
      what: "The American Sign Language manual alphabet (ASL / American Manual Alphabet, AMA) spells out letters `A` through `Z` using single-handed finger and palm configurations. Full ASL relies on whole-word signs and spatial grammar; this entry specifically handles 26-letter fingerspelling.",
      principle: "The unaltered image bundle contains $|\\Sigma_{\\mathrm{ASL}}| = 26$ single-handed letter glyphs (`A–Z`), excluding number signs and full-word gestures. Encoding uppercases input automatically; decoding restores uppercase `A–Z`. **Honest web representation**: the visual keyboard displays the 26 original handshape PNGs directly, while `[U][S][A]` serves purely as a text carrier.",
      usage: "No parameters. Encode `A–Z` (case-insensitive, spaces and newlines preserved) or decode bracketed tokens, or click matching handshapes on the visual keyboard.\n\n```text\nEncode: USA ASL -> [U][S][A] [A][S][L]\nDecode: [H][E][L][L][O] -> HELLO\n```",
      tips: [
        "ASL fingerspelling is one-handed (closely related to French LSF, unlike two-handed British BSL); in live signing, `J` and `Z` involve motion traced in the air.",
        "Fingerspelling only covers letter-by-letter spelling and does not translate whole-word ASL signs.",
        "Digits and punctuation are outside the 26-glyph set and are rejected."
      ],
      examples: [
        ex("USA ASL", "[U][S][A] [A][S][L]"),
        ex("[H][E][L][L][O]", "HELLO", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{ASL}}| = 26,\\quad E: \\{\\mathrm{A..Z}\\} \\to \\{[\\mathrm{A}]..[\\mathrm{Z}]\\}", "Bijection for the 26-letter ASL manual alphabet"),
      ],
      aka: [
        "ASL", "ASL alphabet", "American Sign Language", "American Manual Alphabet",
        "AMA fingerspelling", "Langue des Signes Americaine", "ASL handshapes",
        "Fingerspelling alphabet", "One-handed sign cipher", "美国手语字母", "ASL手语",
        "美国手语指拼"
      ],
    },
  },

  "sym-voynich-eva": {
    zh: {
      what: "伏尼契手稿（Voynich Manuscript）是一部 20 世纪初由 Wilfrid M. Voynich 在意大利弗拉斯卡蒂发现的无名插图古抄本，至今尚未获得公认破译。EVA（Extensible/European Voynich Alphabet）是学界为便于计算机记录手稿字形而设计的拉丁转写字母表。",
      principle: "EVA 基础字符集仅包含 **25 个小写拉丁字母**（`a–v` 与 `x–z`，**刻意不含字母 `w`**），外加带中央横杠的变体 `K`（与小写 `k` 对应手稿中同一类绞架符的两种写法），因此离线未重绘原图精确为 $|\\Sigma_{\\mathrm{EVA}}| = 25 + 1 = 26$ 符。编解码严格区分小写字母与大写变体 `K`，输入 `w` 或其他大写字母会显式报错。**网页表示说明**：图符键盘显示 26 张伏尼契原图 PNG，文本 `[v][o][y][n][i][c][h]` 为 EVA 载体，**绝不意味手稿已被翻译或破译**。",
      usage: "无参数。编码输入小写 `a–v`、`x–z` 及可选大写横杠变体 `K`（禁止 `w` 与其他大写字母，保留空格换行）；解码输入方括号 EVA 记号。\n\n```text\n编码: voynich -> [v][o][y][n][i][c][h]\n编码: Kai -> [K][a][i]\n解码: [m][a][n][u][s][c][r][i][p][t] -> manuscript\n```",
      tips: [
        "字母 `w` 在标准 EVA 基础表中不存在，遇到含 `w` 的测试串会明确报错以忠实反映 EVA 规范。",
        "小写 `k` 与大写 `K` 分别对应无横杠与带中央横杠的两种绞架符字形，请按手稿视觉细节选择。",
        "EVA 只是便于文本检索的字形转写约定，把现代英语写成 EVA 图符属于趣味视觉替换，不是真实手稿语言破译。"
      ],
      examples: [
        ex("voynich", "[v][o][y][n][i][c][h]"),
        ex("[m][a][n][u][s][c][r][i][p][t]", "manuscript", {}, "decode"),
        ex("Kai", "[K][a][i]"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{EVA}}| = |(\\{\\mathrm{a..z}\\} \\setminus \\{\\mathrm{w}\\}) \\cup \\{\\mathrm{K}\\}| = 26", "伏尼契 EVA 25 小写字母（无 w）与变体 K"),
      ],
      aka: [
        "伏尼契手稿", "伏尼契字母", "伏尼契EVA", "EVA转写字母表", "伏尼契密码",
        "Voynich", "Voynich Manuscript", "Voynich EVA", "European Voynich Alphabet",
        "Extensible Voynich Alphabet", "Manuscrit Voynich", "Chiffre de Voynich",
        "Voynichese transcription"
      ],
    },
    en: {
      what: "The Voynich Manuscript is an undeciphered, anonymously authored illustrated manuscript book acquired by Wilfrid M. Voynich in Frascati, Italy, in the early 20th century. EVA (Extensible/European Voynich Alphabet) is a scholarly Latin transcription scheme created to record its glyphs digitally.",
      principle: "The base EVA alphabet contains **25 lowercase letters** (`a–v` and `x–z`, **omitting `w`**), plus an uppercase crossbar variant `K` distinct from plain `k`, yielding $|\\Sigma_{\\mathrm{EVA}}| = 25 + 1 = 26$ unaltered source PNGs. Encoding and decoding strictly enforce lowercase `a–v, x–z` plus `K`, rejecting `w` and other uppercase letters. **Honest web representation**: the keyboard renders the 26 Voynich glyphs; bracketed tokens are an EVA transcription carrier and do **not** represent a decipherment of the manuscript.",
      usage: "No parameters. Enter lowercase `a–v`, `x–z`, and optional uppercase `K` (no `w` or other capitals; spaces and newlines preserved), or decode bracketed EVA tokens.\n\n```text\nEncode: voynich -> [v][o][y][n][i][c][h]\nEncode: Kai -> [K][a][i]\nDecode: [m][a][n][u][s][c][r][i][p][t] -> manuscript\n```",
      tips: [
        "The letter `w` is intentionally absent from base EVA and raises a clear error if supplied.",
        "Use `k` versus `K` to distinguish the plain and crossbarred gallows glyphs.",
        "EVA is a visual transcription convention; encoding modern English in EVA does not decipher the historical Voynich language."
      ],
      examples: [
        ex("voynich", "[v][o][y][n][i][c][h]"),
        ex("[m][a][n][u][s][c][r][i][p][t]", "manuscript", {}, "decode"),
        ex("Kai", "[K][a][i]"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{EVA}}| = |(\\{\\mathrm{a..z}\\} \\setminus \\{\\mathrm{w}\\}) \\cup \\{\\mathrm{K}\\}| = 26", "Voynich EVA 25-letter core (without w) plus crossbar variant K"),
      ],
      aka: [
        "Voynich", "Voynich Manuscript", "Voynich EVA", "European Voynich Alphabet",
        "Extensible Voynich Alphabet", "Manuscrit Voynich", "Chiffre de Voynich",
        "Voynich cipher", "Voynichese glyphs", "伏尼契手稿", "伏尼契EVA",
        "伏尼契字母"
      ],
    },
  },

  "sym-new-alphabet-crouwel": {
    zh: {
      what: "新字母表（New Alphabet）由荷兰平面设计师 Wim Crouwel 于 1967 年设计，旨在适应早期阴极射线管（CRT）光栅显示难以绘制弧线与斜线的硬件局限。该字体完全由水平、垂直线段与直角构成，并于 2011 年入选纽约现代艺术博物馆（MoMA）数字字体馆藏。",
      principle: "本套未重绘原图完整覆盖 `A–Z`（26 字母）与 `0–9`（10 数字），共 $|\\Sigma| = 36$ 符，编码不区分大小写。**原图同形提示**：在原始字体中，数字 `0` 与字母 `O` 的位图字形字节级完全相同，因此仅凭图像阅读需结合上下文区分，但本工具文本记号 `[0]` 与 `[O]` 仍保持严格可逆区分。**网页表示说明**：图符键盘展示 36 张原始 PNG，方括号记号仅为文本载体。",
      usage: "无参数。编码支持 `A–Z`（自动转大写）与 `0–9`（保留空格换行）；解码输入方括号记号。标点与非字母数字会报错。\n\n```text\n编码: ALPHABET 1967 -> [A][L][P][H][A][B][E][T] [1][9][6][7]\n解码: [1][9][6][7] -> 1967\n```",
      tips: [
        "辨认要点：所有笔画均严格正交（仅横线、竖线与 90 度转角），部分字母在上方或下方附加短横或点以消除歧义，整体类似抽象化七段数码管。",
        "由于 `0` 与 `O` 共享同一原图字形，人工抄录含零/字母 O 的编号时需结合词义判断。",
        "设计年代 `1967`、设计师 `Wim Crouwel` 或 `MoMA` 均是题目常见背景提示。"
      ],
      examples: [
        ex("ALPHABET 1967", "[A][L][P][H][A][B][E][T] [1][9][6][7]"),
        ex("[1][9][6][7]", "1967", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Crouwel}}| = 26 + 10 = 36,\\quad \\mathrm{glyph}(0) = \\mathrm{glyph}(\\mathrm{O})", "克劳威尔新字母表 36 符与 0/O 同形关系"),
      ],
      aka: [
        "克劳威尔新字母表", "新字母表1967", "Wim Crouwel新字母表", "CRT正交字母表",
        "New Alphabet", "New Alphabet Wim Crouwel", "Wim Crouwel 1967",
        "New Alphabet de Crouwel", "Crouwel typeface", "CRT grid alphabet",
        "MoMA New Alphabet", "Orthogonal pixel alphabet"
      ],
    },
    en: {
      what: "New Alphabet was designed in 1967 by Dutch graphic designer Wim Crouwel to accommodate the orthogonal raster limits of early CRT displays, which struggled with curves and diagonals. Composed solely of horizontal and vertical strokes at right angles, it entered the Museum of Modern Art (MoMA) collection in 2011.",
      principle: "The unaltered glyph bundle covers `A–Z` (26 letters) and `0–9` (10 digits), yielding $|\\Sigma| = 36$ with case-insensitive encoding. **Identical-glyph note**: in the original font, `0` and `O` share byte-identical PNG glyphs, so visual reading requires context while carrier tokens `[0]` and `[O]` stay unambiguous. **Honest web representation**: the visual keyboard renders the 36 original PNGs; bracketed tokens are solely a text carrier.",
      usage: "No parameters. Encode `A–Z` (uppercased automatically) and `0–9` with spaces and newlines preserved; decode bracketed tokens back to alphanumeric text.\n\n```text\nEncode: ALPHABET 1967 -> [A][L][P][H][A][B][E][T] [1][9][6][7]\nDecode: [1][9][6][7] -> 1967\n```",
      tips: [
        "Every glyph consists purely of horizontal and vertical segments with occasional diacritic dots or bars, reminiscent of stylized seven-segment displays.",
        "Because `0` and `O` have identical source PNGs, double-check context when transcribing mixed alphanumeric codes.",
        "Hints mentioning 1967, Wim Crouwel, CRT grids, or MoMA point directly to this typeface."
      ],
      examples: [
        ex("ALPHABET 1967", "[A][L][P][H][A][B][E][T] [1][9][6][7]"),
        ex("[1][9][6][7]", "1967", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Crouwel}}| = 26 + 10 = 36,\\quad \\mathrm{glyph}(0) = \\mathrm{glyph}(\\mathrm{O})", "36-character New Alphabet and identical 0/O glyph note"),
      ],
      aka: [
        "New Alphabet", "Wim Crouwel New Alphabet", "New Alphabet 1967",
        "New Alphabet de Crouwel", "Crouwel alphabet", "CRT orthogonal font",
        "MoMA New Alphabet", "Dutch grid typeface", "Crouwel cipher",
        "克劳威尔新字母表", "新字母表1967", "CRT正交字母表"
      ],
    },
  },

  "sym-dni-numerals": {
    zh: {
      what: "德尼数字（D'ni Numerals）出自经典解谜游戏系列《神秘岛》（Myst）与《神秘岛 II：星空断层》（Riven），是地下德尼文明使用的**二十五进制（Base-25）**位值记数系统。每个数符为方形边框内嵌直线、对角线或圆弧。",
      principle: "德尼记数采用以 25 为底的位值展开：$N = \\sum_{i=0}^{k-1} d_i 25^i$，其中各位数符 $d_i \\in \\{0,\\dots,24\\}$（每组 5 进制子结构叠加旋转构成 0–24）。此外，系统还存在第 26 个独立单符表示精确整数 $25$（与两位位值 `[1][0]` 等价），离线未重绘原图完整覆盖全部 26 符。**网页表示说明**：图符键盘渲染全部 26 张原始方形德尼 PNG；文本模式以 `[0]..[24]` 连续拼接表示单个二十五进制整数，以 `[25]` 表示独立 25，并以空格分隔多个整数。",
      usage: "可选参数 `form25` 控制整数 `25` 的编码形态：默认 `positional` 输出标准二十五进制 `[1][0]`，`single25` 对精确等于 25 的整数输出独立第 26 符 `[25]`。编码接受非负十进制整数（支持空格/换行分隔多个，上限 $10^{30}$）；解码同时兼容 `[1][0]` 与独立 `[25]`，但拒绝把 `[25]` 拼入多位数。\n\n```text\n编码: 123 -> [4][23]  (4×25 + 23)\n编码 (single25): 25 -> [25]\n解码: [4][23] [25] -> 123 25\n```",
      tips: [
        "德尼数字 0–24 本身由 0–4 基本笔画与逆时针旋转 90° 后的 5/10/15/20 倍笔画叠加组合而成，熟记 1–4 与 5 的形状即可快速心算任意单格数值。",
        "独立单符 `[25]` 只能单独作为一个数出现（值等于 25），不能写成 `[1][25]` 等多位混合形式。",
        "例如 `123 = 4 × 25 + 23`，故编码为 `[4][23]`；编码多个数字时用空格隔开（如 `0 25 123`）。"
      ],
      examples: [
        ex("123", "[4][23]", { form25: "positional" }),
        ex("[4][23]", "123", {}, "decode"),
        ex("25", "[25]", { form25: "single25" }),
        ex("[25]", "25", {}, "decode"),
      ],
      formulas: [
        f("N = \\sum_{i=0}^{k-1} d_i \\cdot 25^i,\\qquad d_i \\in \\{0, 1, \\dots, 24\\}", "德尼二十五进制位值展开公式"),
        f("123_{10} = 4 \\times 25^1 + 23 \\times 25^0 = [4][23]_{25}", "典型换算示例"),
      ],
      aka: [
        "德尼数字", "德尼二十五进制", "神秘岛数字", "星空断层数字", "Myst二十五进制",
        "D'ni numerals", "Dni numerals", "D'ni numbers", "Numeration D'ni",
        "Myst base 25", "Riven numbers", "Base-25 D'ni", "Cyan Myst numerals"
      ],
    },
    en: {
      what: "D'ni Numerals originate from Cyan's classic puzzle games *Myst* and *Riven*, serving as the **base-25** positional number system of the subterranean D'ni civilization. Each square glyph combines interior straight lines, diagonals, or quarter-circle arcs.",
      principle: "Any nonnegative integer expands in base 25 as $N = \\sum_{i=0}^{k-1} d_i 25^i$ with digits $d_i \\in \\{0,\\dots,24\\}$. The system also includes a 26th standalone glyph representing exact value $25$ (equivalent to two-digit `[1][0]`), and all 26 unaltered PNG glyphs are bundled offline. **Honest web representation**: the symbol keyboard displays the 26 original square PNGs; text mode concatenates `[0]..[24]` for one base-25 integer (or standalone `[25]`), separated by spaces across multiple integers.",
      usage: "Parameter `form25` selects how exact `25` encodes: `positional` (default, `[1][0]`) or `single25` (`[25]`). Encode nonnegative decimal integers up to $10^{30}$ (whitespace-separated for multiple values). Decoding accepts both `[1][0]` and standalone `[25]`, while rejecting `[25]` inside multi-digit numbers.\n\n```text\nEncode: 123 -> [4][23]  (4×25 + 23)\nEncode (single25): 25 -> [25]\nDecode: [4][23] [25] -> 123 25\n```",
      tips: [
        "Each digit 0–24 superimposes a 0–4 ones stroke with a rotated 5-multiple stroke (5, 10, 15, 20), making mental recognition quick once 1–4 are learned.",
        "The standalone `[25]` glyph is valid only by itself (`[25]` -> `25`), never inside a multi-digit sequence such as `[1][25]`.",
        "For example, $123 = 4 \\times 25 + 23$ becomes `[4][23]`; separate multiple numbers with spaces."
      ],
      examples: [
        ex("123", "[4][23]", { form25: "positional" }),
        ex("[4][23]", "123", {}, "decode"),
        ex("25", "[25]", { form25: "single25" }),
        ex("[25]", "25", {}, "decode"),
      ],
      formulas: [
        f("N = \\sum_{i=0}^{k-1} d_i \\cdot 25^i,\\qquad d_i \\in \\{0, 1, \\dots, 24\\}", "D'ni base-25 positional expansion"),
        f("123_{10} = 4 \\times 25^1 + 23 \\times 25^0 = [4][23]_{25}", "Worked base-25 conversion example"),
      ],
      aka: [
        "D'ni numerals", "Dni numerals", "D'ni numbers", "Numeration D'ni",
        "Myst numerals", "Riven base 25", "Base-25 numerals", "D'ni base-25",
        "Cyan Myst numbers", "德尼数字", "德尼二十五进制", "神秘岛数字"
      ],
    },
  },

  "sym-nyctography": {
    zh: {
      what: "夜写字母表（Nyctography）由《爱丽丝梦游仙境》作者刘易斯·卡罗尔（Charles Lutwidge Dodgson）于 1891 年 9 月发明。为了在冬夜失眠时无需点蜡烛也能摸黑记录灵感，他设计了方孔格板「夜写器（Nyctograph）」及配套的方形边框加角点字母表。",
      principle: "每个字形均限定在正方形方孔内部，由沿四边绘制的折线与标示起笔方位的角落圆点构成，方便盲写而不走形。本套离线未重绘原图完整覆盖 `A–Z`（26 字母）与 `0–9`（10 数字），共 $|\\Sigma_{\\mathrm{Nycto}}| = 36$ 符，编码自动转大写。**网页表示说明**：图符键盘渲染 36 张原始方形 PNG；方括号记号 `[A]..[9]` 仅作网页文本载体。",
      usage: "无参数。编码支持 `A–Z`（自动转大写）与 `0–9`（保留空格与换行）；解码输入方括号记号。标点与非字母数字会显式报错。\n\n```text\n编码: ALICE 1891 -> [A][L][I][C][E] [1][8][9][1]\n解码: [N][Y][C][T][O] -> NYCTO\n```",
      tips: [
        "辨认关键：正方形框架边缘折线配角落小圆点（尤其是左上角定位点），容易与仅用九宫格边的猪圈密码（Pigpen）区分。",
        "凡涉及「在黑暗中书写」「盲写」「失眠」「爱丽丝」「Lewis Carroll」「1891」的谜题提示，均强指向夜写字母。",
        "本套未重绘原图限定为 36 个字母与数字，不含额外标点符号。"
      ],
      examples: [
        ex("ALICE 1891", "[A][L][I][C][E] [1][8][9][1]"),
        ex("[N][Y][C][T][O]", "NYCTO", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Nycto}}| = 26 + 10 = 36", "夜写字母表 36 个字母数字原图集合"),
      ],
      aka: [
        "夜写字母", "刘易斯·卡罗尔夜写字母", "卡罗尔盲写密码", "黑暗书写字母",
        "爱丽丝夜写密码", "Nyctography", "Nyctograph", "Lewis Carroll alphabet",
        "Nyctographie Lewis Carroll", "Charles Dodgson cipher", "Writing in the dark alphabet",
        "1891 Nyctography", "Square dot-corner cipher"
      ],
    },
    en: {
      what: "Nyctography was invented in September 1891 by Charles Lutwidge Dodgson, better known as Lewis Carroll (author of *Alice's Adventures in Wonderland*). Frustrated by having to light a candle during winter insomnia to jot down notes, he devised a square-grid stencil (the nyctograph) paired with a square-frame alphabet.",
      principle: "Each glyph is drawn inside a square cell using edge strokes and corner positioning dots so it can be written accurately by touch in the dark. The unaltered offline image set covers `A–Z` and `0–9` ($|\\Sigma_{\\mathrm{Nycto}}| = 36$), with case-insensitive encoding. **Honest web representation**: the symbol keyboard displays the 36 original PNGs; bracketed tokens are solely a text carrier.",
      usage: "No parameters. Encode `A–Z` (uppercased automatically) and `0–9` with spaces and newlines preserved; decode bracketed tokens back to alphanumeric text.\n\n```text\nEncode: ALICE 1891 -> [A][L][I][C][E] [1][8][9][1]\nDecode: [N][Y][C][T][O] -> NYCTO\n```",
      tips: [
        "Look for square-boundary strokes accented by corner dots (distinct from Pigpen's tic-tac-toe grid walls without corner orientation dots).",
        "Clues referencing Lewis Carroll, Charles Dodgson, Alice, 1891, insomnia, or writing in the dark strongly point to Nyctography.",
        "Only the 36 alphanumeric glyphs are included in this unaltered offline set; punctuation is rejected."
      ],
      examples: [
        ex("ALICE 1891", "[A][L][I][C][E] [1][8][9][1]"),
        ex("[N][Y][C][T][O]", "NYCTO", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Nycto}}| = 26 + 10 = 36", "Alphanumeric cardinality of the 1891 Nyctography chart"),
      ],
      aka: [
        "Nyctography", "Nyctograph", "Lewis Carroll alphabet", "Lewis Carroll cipher",
        "Nyctographie Lewis Carroll", "Charles Dodgson alphabet", "1891 Nyctography",
        "Writing in the dark cipher", "Alice in Wonderland cipher", "夜写字母",
        "刘易斯·卡罗尔夜写字母", "卡罗尔盲写密码"
      ],
    },
  },

  "sym-unown": {
    zh: {
      what: "未知图腾字母（Pokémon Unown / 法语称 Zarbi）出自任天堂《宝可梦》第二世代全国图鉴 #201 的超能力系宝可梦。该宝可梦外形扁平，共有 28 种形态，分别酷似 26 个拉丁字母以及后来新增的 `?` 与 `!` 两个标点形态。",
      principle: "字符集严格覆盖 `A–Z` 与 `?`、`!`，共 $|\\Sigma_{\\mathrm{Unown}}| = 26 + 2 = 28$ 个未重绘原图，**不存在**数字 `0–9` 形态。编码自动转大写并输出 `[A]..[Z]`、`[?]`、`[!]`。**网页表示说明**：可视化键盘与输出展示全部 28 张未知图腾原图 PNG，文本方括号记号仅为载体。",
      usage: "无参数。编码支持 `A–Z`（自动转大写）与 `? !`（保留空格与换行）；解码输入方括号记号。数字 `0–9` 及其他标点将显式报错。\n\n```text\n编码: UNOWN?! -> [U][N][O][W][N][?][!]\n解码: [P][O][K][E][M][O][N] -> POKEMON\n```",
      tips: [
        "每枚符号核心均有一只圆形「眼睛」外接直线或弧线肢体，轮廓与对应拉丁字母高度相似，肉眼几乎可直接辨读。",
        "未知图腾没有数字 `0–9` 形态；若密文中出现数字需排查是否为混合编码。",
        "英文名 `Unown` 取自 `unknown`（未知），法语名 `Zarbi` 来自 `bizarre` 的反读俚语（verlan）。"
      ],
      examples: [
        ex("UNOWN?!", "[U][N][O][W][N][?][!]"),
        ex("[P][O][K][E][M][O][N]", "POKEMON", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Unown}}| = 26 + |\\{\\mathrm{?}, \\mathrm{!}\\}| = 28", "未知图腾 28 种形态字符集规模"),
      ],
      aka: [
        "未知图腾", "未知图腾字母", "宝可梦未知图腾", "口袋妖怪未知图腾", "图腾字母表",
        "Unown", "Pokemon Unown", "Pokémon Unown alphabet", "Zarbi", "Pokemon Zarbi",
        "Pokemon Zarbi alphabet", "Pokedex 201 alphabet", "Unown cipher"
      ],
    },
    en: {
      what: "The Pokémon Unown alphabet (French: *Zarbi*, from verlan of *bizarre*) comes from Generation II Psychic-type Pokémon #201. Unown appears in 28 flat, eye-centered forms resembling the 26 Latin letters plus `?` and `!` introduced in later generations.",
      principle: "The unaltered glyph archive covers all 28 forms: `A–Z`, `?`, and `!` ($|\\Sigma_{\\mathrm{Unown}}| = 26 + 2 = 28$), with **no** forms for digits `0–9`. Encoding uppercases input automatically and emits bracketed tokens. **Honest web representation**: the visual keyboard renders all 28 original Unown PNGs directly, while `[U][N][O][W][N][?][!]` serves purely as a text carrier.",
      usage: "No parameters. Encode `A–Z` (case-insensitive) plus `?` and `!` with spaces and newlines preserved; decode bracketed tokens. Digits `0–9` and other punctuation raise an error.\n\n```text\nEncode: UNOWN?! -> [U][N][O][W][N][?][!]\nDecode: [P][O][K][E][M][O][N] -> POKEMON\n```",
      tips: [
        "Every glyph features a central eye joined to straight stems or arcs mirroring its Latin letter shape, making visual reading fast.",
        "There are no Unown forms for digits `0–9`.",
        "References to Pokédex #201, Ruins of Alph, Psychic-type, Levitate, or Zarbi identify this alphabet."
      ],
      examples: [
        ex("UNOWN?!", "[U][N][O][W][N][?][!]"),
        ex("[P][O][K][E][M][O][N]", "POKEMON", {}, "decode"),
      ],
      formulas: [
        f("|\\Sigma_{\\mathrm{Unown}}| = 26 + |\\{\\mathrm{?}, \\mathrm{!}\\}| = 28", "Total 28 Pokémon Unown / Zarbi forms"),
      ],
      aka: [
        "Unown", "Pokemon Unown", "Pokémon Unown alphabet", "Zarbi", "Pokemon Zarbi",
        "Pokemon Zarbi alphabet", "Unown cipher", "Ruins of Alph script",
        "Pokedex 201 glyphs", "未知图腾", "未知图腾字母", "宝可梦未知图腾"
      ],
    },
  },

  "sym-symbol-font": {
    zh: {
      what: "Symbol 字体（`Symbol.ttf`）最初伴随 Apple LaserWriter 推出并由 Microsoft Windows 广泛内置，在 Unicode 普及之前长期被用于在科学文档中输入希腊字母与数学符号。现代网页与排版已由标准 Unicode 取代该遗留字体编码。",
      principle: "在传统 Adobe/Windows Symbol 字体中，52 个拉丁字母键位 `A–Z` 与 `a–z` 一一映射到 52 个互不冲突的标准 Unicode 希腊及变体符号（含 `C↔Χ`、`F↔Φ`、`G↔Γ`、`J↔ϑ`、`Q↔Θ`、`V↔ς`、`W↔Ω`、`X↔Ξ`、`Y↔Ψ`、`f↔ϕ`、`j↔φ`、`v↔ϖ`），满足 $|\\Sigma_{\\mathrm{Sym}}| = 52$ 的严格双射。**网页表示说明**：与无 Unicode 的虚构图符不同，本入口文本输出本身即为标准 Unicode 希腊/数学字符，同时可视化键盘与输出面板仍完整保留 52 张未重绘原图 PNG 以供视觉核对。",
      usage: "无参数。严格区分大小写：编码将拉丁字母 `A–Z / a–z` 直接转为 Symbol 字体对应的 Unicode 希腊字符；解码将这 52 个希腊/变体字符还原为原始拉丁字母（保留空格与换行）。\n\n```text\n编码: SYMBOL -> ΣΨΜΒΟΛ\n编码: Symbol -> Σψμβολ\n解码: ΣΨΜΒΟΛ -> SYMBOL\n```",
      tips: [
        "注意非直觉键位对应：`C→Χ`、`Q→Θ`、`J→ϑ`（弯体 theta）、`V→ς`（词尾 sigma）、`W→Ω`、`f→ϕ`（直竖 phi）、`j→φ`（弯体 phi）、`v→ϖ`（omega-pi）。",
        "若旧 PDF 或 Word 文档复制出来的英文变成了满屏希腊字母（例如 `Σψμβολ`），通常是误用了 Symbol 字体编码，可直接用本入口解码还原。",
        "本工具覆盖标准 52 个拉丁字母键位原图，不含标点数学算符区（如 `∀`、`∃`、`∑`）。"
      ],
      examples: [
        ex("SYMBOL", "ΣΨΜΒΟΛ"),
        ex("ΣΨΜΒΟΛ", "SYMBOL", {}, "decode"),
        ex("Symbol", "Σψμβολ"),
      ],
      formulas: [
        f("f: \\{\\mathrm{A..Z}, \\mathrm{a..z}\\} \\xrightarrow{\\sim} \\Sigma_{\\mathrm{Greek+Var}},\\quad |\\Sigma_{\\mathrm{Sym}}| = 52", "Adobe/Windows Symbol 字体 52 键位到 Unicode 希腊符号双射"),
      ],
      aka: [
        "Symbol字体", "Symbol字体映射", "Windows Symbol字体", "Symbol希腊字母",
        "Symbol.ttf编码", "Adobe Symbol编码", "Police Symbol", "Symbol font",
        "Symbol font decoder", "Symbol Greek mapping", "Legacy Symbol typeface",
        "LaserWriter Symbol font", "Symbol font cipher"
      ],
    },
    en: {
      what: "The legacy Symbol font (`Symbol.ttf`), introduced with Apple's LaserWriter and bundled across Microsoft Windows, mapped ASCII Latin keys onto Greek letters and scientific symbols before Unicode became universal. It is now deprecated in favor of native Unicode code points.",
      principle: "Across the 52 Latin letter keys `A–Z` and `a–z`, Adobe/Windows Symbol encoding defines an exact bijection onto 52 distinct Unicode Greek and Greek-symbol code points—including `C↔Χ`, `F↔Φ`, `G↔Γ`, `J↔ϑ`, `Q↔Θ`, `V↔ς`, `W↔Ω`, `X↔Ξ`, `Y↔Ψ`, `f↔ϕ`, `j↔φ`, and `v↔ϖ` ($|\\Sigma_{\\mathrm{Sym}}| = 52$). **Honest web representation**: unlike fictional pictorial scripts, Symbol font letters have exact standardized Unicode counterparts emitted directly in text mode, while the visual keyboard also preserves all 52 unaltered source PNGs.",
      usage: "No parameters. Case-sensitive: encode `A–Z` / `a–z` directly to their Adobe/Windows Symbol Unicode Greek characters, or decode those 52 characters back to Latin letters (spaces and newlines preserved).\n\n```text\nEncode: SYMBOL -> ΣΨΜΒΟΛ\nEncode: Symbol -> Σψμβολ\nDecode: ΣΨΜΒΟΛ -> SYMBOL\n```",
      tips: [
        "Watch non-obvious key mappings: `C→Χ`, `Q→Θ`, `J→ϑ` (theta symbol), `V→ς` (final sigma), `W→Ω`, `f→ϕ` (straight phi), `j→φ` (curly phi), and `v→ϖ` (pi symbol).",
        "When copy-pasting legacy PDF/Office text yields garbled Greek words like `Σψμβολ`, decoding with Symbol font restores the original Latin text.",
        "This 52-glyph chart covers the Latin letter keys `A–Z` and `a–z`, excluding math-operator punctuation slots."
      ],
      examples: [
        ex("SYMBOL", "ΣΨΜΒΟΛ"),
        ex("ΣΨΜΒΟΛ", "SYMBOL", {}, "decode"),
        ex("Symbol", "Σψμβολ"),
      ],
      formulas: [
        f("f: \\{\\mathrm{A..Z}, \\mathrm{a..z}\\} \\xrightarrow{\\sim} \\Sigma_{\\mathrm{Greek+Var}},\\quad |\\Sigma_{\\mathrm{Sym}}| = 52", "52-key bijection from Latin letters to Symbol-font Unicode Greek glyphs"),
      ],
      aka: [
        "Symbol font", "Police Symbol", "Symbol.ttf", "Adobe Symbol encoding",
        "Windows Symbol font", "LaserWriter Symbol", "Symbol Greek mapping",
        "Symbol font cipher", "Symbol font decoder", "Symbol字体", "Symbol字体映射",
        "Symbol希腊字母"
      ],
    },
  },
};
