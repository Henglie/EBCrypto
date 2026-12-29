// Bilingual Markdown + KaTeX EDU cards for Pictorial & Unicode Scripts Batch 5 (5 entries).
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
  "sym-coptic": card({
    zh: {
      what: "科普特字母表（Coptic Alphabet）用于书写古埃及语最后历史阶段的科普特语，形成于公元初几个世纪。它以 24 个希腊字母为主干，并吸收 7 个源自埃及世俗体（Demotic）的补充字母以记录希腊语所缺的辅音音位，至今仍用于科普特礼仪文献与古手稿研究。",
      principle: "本算子严格采用标准原生 Unicode 科普特字符实现双向编解码，而不依赖非标准位图：其中 24 个希腊源字母与阿赫米姆方言符 `Ⳉ/ⳉ` 位于 Unicode **Coptic** 区块（`U+2C80–U+2CFF`），7 个世俗体补充字母（`Ϣ/ϣ`、`Ϥ/ϥ`、`Ϧ/ϧ`、`Ϩ/ϩ`、`Ϫ/ϫ`、`Ϭ/ϭ`、`Ϯ/ϯ`）位于 **Greek and Coptic** 区块（`U+03E2–U+03EF`），合计 $25 + 7 = 32$ 组大小写字母；另支持科普特传统的米利都式字母记数（含 `Ⲋ = 6` 与 `Ⳁ = 900`，覆盖 $1 \\le n \\le 999$）。\n\n**表示与边界说明**：键盘与视觉输出条均直接渲染标准 Unicode 文本字形（`glyphText`），不虚构任何位图。拉丁转写属于固定音值对照，不含英语 `Q/V/W/Y`；理解真实科普特古文仍需词汇与语法知识。",
      usage: "提供三项参数：① `mode`：`translit`（默认 32 字母拉丁转写）或 `numeral`（1–999 科普特字母记数）；② `letterCase`：`upper`（默认大写 `ⲀⲂⲄ`）、`lower`（小写 `ⲁⲃⲅ`）或 `preserve`（按输入保留大小写）；③ `digraphs`（默认开启，优先合字 `TH->Ⲑ`、`KH->Ⲭ`、`PH->Ⲫ`、`KS->Ⲝ`、`PS->Ⲯ`、`TI->Ϯ`、`SH->Ϣ`）。空格与换行保留，越界字符显式报错。\n\n```text\n转写编码: ALPHABET -> ⲀⲖⲪⲀⲂⲈⲦ\n小写编码: KOPTOS   -> ⲕⲟⲡⲧⲟⲥ\n记数编码: 966      -> ⳀⲜⲊ\n```",
      tips: [
        "识别特征：正文主体外观近希腊安色尔体，但混有 `ϣ`、`ϥ`、`ϧ`、`ϩ`、`ϫ`、`ϭ`、`ϯ` 等世俗体特有字形，常见于古埃及与宗教文献谜题。",
        "科普特字母记数模式（`numeral`）遵循百位 $\\to$ 十位 $\\to$ 个位严格递减次序，解码时自动兼容古抄本常见的上横线 `U+0305` 记数标注。",
      ],
    },
    en: {
      what: "The Coptic alphabet was developed in the early centuries CE to write Coptic, the final historical stage of the Egyptian language. It adapts 24 Greek letters and adds 7 Demotic-derived letters for Egyptian phonemes absent from Greek, remaining in liturgical and manuscript use today.",
      principle: "This codec uses native standard Unicode characters rather than custom bitmaps: 24 Greek-derived letters plus Akhmimic `Ⳉ/ⳉ` come from the Unicode **Coptic** block (`U+2C80–U+2CFF`), while the 7 Demotic letters (`Ϣ/ϣ`, `Ϥ/ϥ`, `Ϧ/ϧ`, `Ϩ/ϩ`, `Ϫ/ϫ`, `Ϭ/ϭ`, `Ϯ/ϯ`) reside in **Greek and Coptic** (`U+03E2–U+03EF`), totaling $25 + 7 = 32$ cased letters. A dedicated `numeral` mode also encodes and validates classical Milesian alphabetic numerals ($1 \\le n \\le 999$, including `Ⲋ = 6` and `Ⳁ = 900`).\n\n**Representation note**: Keys and visual output render native Unicode text glyphs (`glyphText`) with zero fabricated bitmaps. Transliteration is deterministic and excludes `Q/V/W/Y`; semantic translation of historical Coptic requires linguistic knowledge.",
      usage: "Parameters: `mode` (`translit` for 32-letter transliteration, or `numeral` for integers `1–999`), `letterCase` (`upper`, `lower`, or `preserve`), and `digraphs` (default `true`, matching `TH/KH/PH/KS/PS/TI/SH`). Spaces and newlines are preserved; unsupported symbols raise explicit errors.\n\n```text\nTranslit encode: ALPHABET -> ⲀⲖⲪⲀⲂⲈⲦ\nLowercase mode:  KOPTOS   -> ⲕⲟⲡⲧⲟⲥ\nNumeral mode:    966      -> ⳀⲜⲊ\n```",
      tips: [
        "Visual cue: Greek-like uncial letterforms interspersed with Demotic characters (`ϣ, ϥ, ϧ, ϩ, ϫ, ϭ, ϯ`) immediately identify Coptic.",
        "In `numeral` mode, values must follow strictly descending place order (hundreds, tens, units); optional combining overlines (`U+0305`) are accepted on decode.",
      ],
    },
    examples: [
      ex("ALPHABET", "ⲀⲖⲪⲀⲂⲈⲦ", { mode: "translit", letterCase: "upper", digraphs: true }),
      ex("KOPTOS", "ⲕⲟⲡⲧⲟⲥ", { mode: "translit", letterCase: "lower", digraphs: true }),
      ex("ⲀⲖⲪⲀⲂⲈⲦ", "ALPHABET", { mode: "translit", letterCase: "upper" }, "decode"),
      ex("966", "ⳀⲜⲊ", { mode: "numeral", letterCase: "upper" }),
      ex("ⳀⲜⲊ", "966", { mode: "numeral" }, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Coptic}}| = 24_{\\text{Greek}} + 7_{\\text{Demotic}} + 1_{\\text{Akhmimic}} = 32", caption: "32 个标准 Unicode 科普特字母构成（不含专用数值符 Sou 与 Sampi）" },
      { tex: "N = 100h + 10t + u,\\qquad 1 \\le N \\le 999", caption: "科普特米利都式字母记数分解（百位、十位、个位各至多一位）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Coptic}}| = 24_{\\text{Greek}} + 7_{\\text{Demotic}} + 1_{\\text{Akhmimic}} = 32", caption: "Composition of the 32 cased Coptic transliteration letters in Unicode" },
      { tex: "N = 100h + 10t + u,\\qquad 1 \\le N \\le 999", caption: "Milesian Coptic alphabetic numeral decomposition across hundreds, tens, and units" },
    ],
    akaZh: ["科普特字母", "科普特文", "科普特语字母表", "Coptic alphabet", "Coptic Unicode", "Alphabet Copte", "古埃及科普特文", "世俗体字母", "科普特数字", "U+2C80", "Coptic transliteration", "Coptic numerals", "sym-coptic"],
    akaEn: ["Coptic alphabet", "Coptic script", "Coptic Unicode", "Alphabet Copte", "Coptic transliteration", "Coptic numerals", "Demotic Coptic", "Egyptian Coptic", "U+2C80", "Milesian Coptic", "Coptic decoder", "Coptic encoder", "sym-coptic"],
  }),

  "sym-amharic": card({
    zh: {
      what: "阿姆哈拉语（Amharic）是埃塞俄比亚的主要官方工作语言，采用历史悠久的吉兹元音附标音节文字（Ethiopic / Ge'ez Abugida，当地称 Fidel）。与拉丁字母不同，每个基础辅音字形通过笔画弯钩、短横或圆环变形衍生出 7 个元音阶（外加唇化音），单字符即代表一个完整音节。",
      principle: "本算子完整收录标准 Unicode **Ethiopic** 区块（`U+1200–U+137F`）中的 278 个阿姆哈拉常用音节（`ሀ U+1200` 至 `ፗ U+1357`），全部通过原生 Unicode 文本键帽（`glyphText`）呈现而不使用外部位图。对 4 组唇化软腭音首阶字形（`ቈ`、`ኈ`、`ኰ`、`ጐ`），本算子采用国际标准转写 `k’we`、`ḫwe`、`kwe`、`gwe`（区别于第七阶 `ቆ k’o`、`ኆ ḫo`、`ኮ ko`、`ጎ go`），从而使 278 个音节之间达到严格双射，任意两音节拼接的 $278^2 = 77284$ 组序列均可无歧义可逆还原。\n\n**音译边界声明**：本算子执行确定性音节音译（transliteration），不含自然语言词典翻译功能。",
      usage: "参数 `asciiAlias`（默认开启）：自动将键盘直引号 `'` 与反引号 `` ` `` 归一为 `’` / `‘`，兼容 `aa/ee/ii` 替代长元音 `ā/ē/ī`，并将未跟元音的尾辅音与裸元音分别映至第六阶（säds）与喉塞音 `አ` 族；关闭后仅接受严格的 278 个规范音节串。编码不区分大小写，保留空格与换行，显式拒收数字与标点。\n\n```text\n标准音译: ’āmarinya -> አማርኛ\n简易拼写: dekode    -> ደኮደ\n音节解码: ሰላም      -> selami\n```",
      tips: [
        "识别特征：字符多呈现由统一辅音骨架（如 `ሰ`、`ተ`、`ነ`、`ደ`）附加不同小勾与横杠组成的七阶变形，线索常涉及埃塞俄比亚或非洲之角。",
        "若需保证任意序列严格逐字往返（`encode(decode(x)) == x`），直接使用解码输出的规范 NFC 音译串或通过音节键盘点选输入即可。",
      ],
    },
    en: {
      what: "Amharic is the primary working language of Ethiopia and is written in the Ge'ez / Ethiopic abugida (Fidel). Instead of separate consonant and vowel letters, each base consonant modifies its strokes across seven vowel orders (plus labialized forms) so every single Unicode character represents a full syllable.",
      principle: "This codec covers all 278 standard Amharic syllables from the Unicode **Ethiopic** block (`U+1200–U+137F`, spanning `ሀ U+1200` to `ፗ U+1357`), rendered natively via Unicode text keycaps (`glyphText`) with no custom bitmaps. The four first-order labiovelar syllables (`ቈ, ኈ, ኰ, ጐ`) use standard `k’we, ḫwe, kwe, gwe` transliterations (distinct from `ቆ k’o, ኆ ḫo, ኮ ko, ጎ go`), making all 278 syllables strictly bijective with zero ambiguity across all $278^2 = 77284$ pairwise concatenations.\n\n**Scope note**: This tool performs deterministic syllabic transliteration rather than natural-language dictionary translation.",
      usage: "Parameter `asciiAlias` (default `true`): normalizes ASCII `'` and `` ` `` to `’`/`‘`, accepts `aa/ee/ii` for `ā/ē/ī`, and maps bare coda consonants or standalone vowels to 6th-order (säds) / glottal forms. Disable it for strict canonical-only input. Case-insensitive on encode; spaces and newlines are preserved while digits and punctuation raise errors.\n\n```text\nCanonical: ’āmarinya -> አማርኛ\nASCII:     dekode    -> ደኮደ\nDecode:    ሰላም      -> selami\n```",
      tips: [
        "Visual cue: recognizable consonant stems (`ሰ, ተ, ነ, ደ`) recurring with small loops, bars, or foot bends point directly to Ethiopic/Ge'ez.",
        "Every canonical decoded string obeys exact lossless round-trip recovery (`encode(decode(x)) === x`) over the full 278-syllable set.",
      ],
    },
    examples: [
      ex("dekode", "ደኮደ", { asciiAlias: true }),
      ex("’āmarinya", "አማርኛ", { asciiAlias: false }),
      ex("selam", "ሰላም", { asciiAlias: true }),
      ex("አማርኛ", "’āmarinya", {}, "decode"),
      ex("ደኮደ", "dekode", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Amharic}}| = 278 \\subset [\\text{U+1200},\\,\\text{U+137F}],\\qquad 278^2 = 77284", caption: "完整 278 音节集合及其全量 77,284 组二元拼接零冲突可逆性" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Amharic}}| = 278 \\subset [\\text{U+1200},\\,\\text{U+137F}],\\qquad 278^2 = 77284", caption: "278 Ethiopic Amharic syllables with zero-collision invertibility over all 77,284 pairs" },
    ],
    akaZh: ["阿姆哈拉语", "吉兹文字", "埃塞俄比亚音节", "Amharic", "Ethiopic", "Ge'ez", "Fidel 音节表", "Langage Amharique", "U+1200", "阿姆哈拉转写", "吉兹音节字母", "Ethiopic abugida", "sym-amharic"],
    akaEn: ["Amharic alphabet", "Amharic syllabary", "Ethiopic script", "Ge'ez abugida", "Fidel script", "Langage Amharique", "Amharic Unicode", "Ethiopic Unicode", "U+1200", "Amharic transliteration", "Amharic decoder", "Amharic encoder", "sym-amharic"],
  }),

  "sym-inuktitut": card({
    zh: {
      what: "因纽特音节文字（Inuktitut Syllabics，本地称 Qaniujaaqpait）通行于加拿大北部努纳武特（Nunavut）与努纳维克（Nunavik）等因纽特人地区。它是典型的几何旋转音节体系：相同辅音族共享基本几何轮廓（尖角或半圆弧），通过朝上、朝下、朝左、朝右旋转表示元音 `i / u / a / ai`，顶部加圆点表示长元音，右上角小符号表示独立韵尾辅音。",
      principle: "本算子完整覆盖标准 Unicode **Unified Canadian Aboriginal Syllabics** 区块（`U+1400–U+167F`）中因纽特语官方使用的 127 个音节符（含 7 个纯元音、2 种方言 `h` 字形 `ᕼ/ᐦ` 及 `p, t, k, g, m, n, s, l, j, v, r, q, ng, nng, ł` 十五组辅音族），全程采用标准原生 Unicode 文本字形（`glyphText`）而非外部位图。\n\n**正字法与边界说明**：编解码对应官方拉丁正字法（Qaliujaaqpait）与音节文字（Qaniujaaqpait）之间的确定性音节转换，不含英语/法语词典语义翻译；拉丁字符 `b, c, d, e, f, o, w, x, y, z` 不属于因纽特音节正字法，将显式拒收。",
      usage: "参数 `hVariant`：选择辅音 `h` 的编码输出字形——`nunavut`（默认努纳武特标准 `ᕼ U+157C`）或 `nunavik`（努纳维克/东部形式 `ᐦ U+1426`）；解码时自动同时识别两种字形。编码不区分大小写（含 `Ł -> ł`），按最长音节贪心匹配（如 `nngaa > ng > n`、`pai > paa > pa > p`），保留空格与换行。\n\n```text\n标准编码: INUKTITUT -> ᐃᓄᒃᑎᑐᑦ\n地名编码: NUNAVUT   -> ᓄᓇᕗᑦ\n音节解码: ᐃᖃᓗᐃᑦ    -> iqaluit\n```",
      tips: [
        "识别特征：大量朝向各异的 `V` 形尖角（`ᐊ ᐃ ᐅ`）、半圆形弓弧（`ᐸ ᐱ ᐳ`）及右上角小型辅音尾标（`ᑦ ᒃ ᓐ ᖅ`），配合加拿大或北极线索几乎可直接锁定。",
        "输入清边擦音 `ł`（`U+0142`）可从音节键盘 `ł` 组直接点选，或直接粘贴带斜杠字母 `ł`。",
      ],
    },
    en: {
      what: "Inuktitut syllabics (*Qaniujaaqpait*) are used across Nunavut and Nunavik in northern Canada. It is a featural geometric syllabary: each consonant series shares a core shape (triangles, arcs, hooks) rotated up, down, left, or right to indicate vowels (`i, u, a, ai`), dotted on top for long vowels (`ii, uu, aa`), with raised miniature finals for syllable-closing consonants.",
      principle: "This codec implements all 127 Inuktitut syllabic characters natively from the Unicode **Unified Canadian Aboriginal Syllabics** block (`U+1400–U+167F`), spanning the vowel series, both dialect forms of `h` (`ᕼ` and `ᐦ`), and the 15 consonant series (`p, t, k, g, m, n, s, l, j, v, r, q, ng, nng, ł`), rendered via standard Unicode `glyphText` keycaps with zero bitmaps.\n\n**Scope note**: Conversion is a deterministic orthography bridge between Roman *Qaliujaaqpait* and syllabic *Qaniujaaqpait* (not a dictionary translator). Letters outside Inuktitut Roman orthography (`b, c, d, e, f, o, w, x, y, z`) are explicitly rejected.",
      usage: "Parameter `hVariant` selects `nunavut` (default `ᕼ U+157C`) or `nunavik` (`ᐦ U+1426`) when encoding `h`; decoding accepts both. Encoding is case-insensitive (`Ł -> ł`), uses greedy longest-syllable matching (`nngaa > ng > n`, `pai > paa > pa > p`), and preserves spaces and newlines.\n\n```text\nEncode: INUKTITUT -> ᐃᓄᒃᑎᑐᑦ\nPlace:  NUNAVUT   -> ᓄᓇᕗᑦ\nDecode: ᐃᖃᓗᐃᑦ    -> iqaluit\n```",
      tips: [
        "Visual cue: rotated triangular `V` wedges (`ᐊ ᐃ ᐅ`), curved loops (`ᐸ ᐱ ᐳ`), and small superscript finals (`ᑦ ᒃ ᓐ ᖅ`) are hallmark Canadian Aboriginal Syllabics.",
        "Use the `ł` group on the visual keyboard if your OS keyboard cannot easily type barred-L (`U+0142`).",
      ],
    },
    examples: [
      ex("INUKTITUT", "ᐃᓄᒃᑎᑐᑦ", { hVariant: "nunavut" }),
      ex("nunavut", "ᓄᓇᕗᑦ", { hVariant: "nunavut" }),
      ex("ha", "ᐦᐊ", { hVariant: "nunavik" }),
      ex("ᐃᓄᒃᑎᑐᑦ", "inuktitut", {}, "decode"),
      ex("ᐃᖃᓗᐃᑦ", "iqaluit", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{Inuktitut}}| = 127 \\subset [\\text{U+1400},\\,\\text{U+167F}]", caption: "Unicode 加拿大原住民音节区块内的 127 个因纽特标准音节" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{Inuktitut}}| = 127 \\subset [\\text{U+1400},\\,\\text{U+167F}]", caption: "127 Inuktitut syllabics inside Unicode block U+1400-U+167F" },
    ],
    akaZh: ["因纽特音节文字", "因纽特语", "伊努克提图特文", "加拿大原住民音节", "Inuktitut", "Inuit syllabics", "Qaniujaaqpait", "Qaliujaaqpait", "Langage Inuktitut", "U+1400", "努纳武特音节", "爱斯基摩音节文", "sym-inuktitut"],
    akaEn: ["Inuktitut syllabics", "Inuktitut alphabet", "Inuit syllabics", "Canadian Aboriginal Syllabics", "Qaniujaaqpait", "Qaliujaaqpait", "Langage Inuktitut", "Inuktitut Unicode", "U+1400", "Nunavut syllabics", "Inuktitut decoder", "Inuktitut transliterator", "sym-inuktitut"],
  }),

  "sym-enderwalk": card({
    zh: {
      what: "Enderwalk（末影行者字母表，又称 Enderman / Enderian 语言）是在《Minecraft》玩家社区与创作者 Ranboo 剧情视频中流行起来的虚构替换字母表，用以表现末影人（Enderman）相关的神秘铭文。它并非游戏内置的附魔台标准银河字母（SGA），而是直接沿用了互联网广为流传的 26 符外星字母 Unicode 映射。",
      principle: "全部 26 个 Enderwalk 字形均由标准 Unicode 字符构成，主要分布于数学运算符（`U+2200–U+22FF`）、杂项技术/APL 符号（`U+2300–U+23FF`）、杂项符号（`U+2600–U+26FF`）与杂项数学符号-A（`U+27C0–U+27EF`），与 `A = ⏃` 至 `Z = ⋉` 一一对应（$|\\Sigma| = 26$），与经典外星字母（Alien Language）的 Unicode 表完全同构。\n\n**表示说明**：本算子直接使用标准原生 Unicode 符号与文本键帽（`glyphText`）完成无损双向编解码，不依赖像素化字体截图位图；与主工具箱内置的外星字母 `unicode` 档映射完全一致，便于按 Enderwalk / Ranboo 检索与独立调用。",
      usage: "无参数。编码不区分大小写，接受 `A–Z` 及空格/换行，显式拒收数字与标点；解码将 26 个标准 Unicode 符号（`⏃..⋉`）还原为大写英文字母 `A–Z`。\n\n```text\n编码: MINECRAFT -> ⋔⟟⋏⟒☊⍀⏃⎎⏁\n编码: RANBOO    -> ⍀⏃⋏⏚⍜⍜\n解码: ⟒⋏⎅⟒⍀⍙⏃⌰☍ -> ENDERWALK\n```",
      tips: [
        "注意区分：Minecraft 游戏附魔台官方字体是 Standard Galactic Alphabet（SGA），而 Ranboo 剧情与社区中的 Enderwalk 使用的是 APL/技术符号区块的 `⏃⏚☊⎅⟒...`。",
        "单表字符替换保留明文字母频率，仅用于社区彩蛋与谜题文本，不具密码学安全性。",
      ],
    },
    en: {
      what: "Enderwalk (also called Enderman or Enderian script) is a fan-created substitution alphabet popularized in *Minecraft* community lore and Ranboo's videos. Distinct from *Minecraft*'s built-in Standard Galactic Alphabet (SGA), Enderwalk adopts the exact 26-symbol Unicode substitution table widely known as the Alien Language.",
      principle: "All 26 glyphs are standard Unicode characters drawn from Mathematical Operators (`U+2200–U+22FF`), Miscellaneous Technical / APL (`U+2300–U+23FF`), Miscellaneous Symbols (`U+2600–U+26FF`), and Misc Math Symbols-A (`U+27C0–U+27EF`), forming a strict bijection from `A = ⏃` through `Z = ⋉` ($|\\Sigma| = 26$).\n\n**Representation note**: This codec operates directly on native Unicode characters with text keycaps (`glyphText`) instead of partial pixelated screenshots, providing the exact same mapping as the Unicode Alien Language table under the Enderwalk / Ranboo identity.",
      usage: "No parameters. Encoding is case-insensitive over `A–Z`, preserves spaces and newlines, and rejects digits or punctuation. Decoding maps the 26 Unicode symbols (`⏃..⋉`) back to uppercase `A–Z`.\n\n```text\nEncode: MINECRAFT -> ⋔⟟⋏⟒☊⍀⏃⎎⏁\nEncode: RANBOO    -> ⍀⏃⋏⏚⍜⍜\nDecode: ⟒⋏⎅⟒⍀⍙⏃⌰☍ -> ENDERWALK\n```",
      tips: [
        "Do not confuse Enderwalk (`⏃⏚☊⎅⟒...`) with *Minecraft*'s official enchanting-table script (Standard Galactic Alphabet).",
        "Fixed monoalphabetic substitution preserves English letter frequencies and offers no cryptographic confidentiality.",
      ],
    },
    examples: [
      ex("MINECRAFT", "⋔⟟⋏⟒☊⍀⏃⎎⏁"),
      ex("RANBOO", "⍀⏃⋏⏚⍜⍜"),
      ex("⋔⟟⋏⟒☊⍀⏃⎎⏁", "MINECRAFT", {}, "decode"),
      ex("⟒⋏⎅⟒⍀⍙⏃⌰☍", "ENDERWALK", {}, "decode"),
    ],
    formulasZh: [
      { tex: "E: \\{A,\\dots,Z\\} \\xrightarrow{\\sim} \\Sigma_{\\text{Enderwalk}},\\qquad |\\Sigma_{\\text{Enderwalk}}| = 26", caption: "Enderwalk 26 字母标准 Unicode 双向一一映射" },
    ],
    formulasEn: [
      { tex: "E: \\{A,\\dots,Z\\} \\xrightarrow{\\sim} \\Sigma_{\\text{Enderwalk}},\\qquad |\\Sigma_{\\text{Enderwalk}}| = 26", caption: "Bijective 26-letter Unicode mapping for Enderwalk" },
    ],
    akaZh: ["Enderwalk", "末影行者字母", "末影语", "Enderman 字母", "Enderian", "Ranboo 字母表", "Langage Enderwalk", "Minecraft 末影文", "APL 外星符号", "末影人密码", "Enderwalk Unicode", "Enderwalk 解码", "sym-enderwalk"],
    akaEn: ["Enderwalk", "Enderwalk alphabet", "Enderman language", "Enderian script", "Ranboo alphabet", "Langage Enderwalk", "Minecraft Enderman cipher", "Enderwalk Unicode", "APL alien symbols", "Enderman runes", "Enderwalk decoder", "Enderwalk translator", "sym-enderwalk"],
  }),

  "sym-alpha-angle": card({
    zh: {
      what: "国际 Alpha Angle 标记系统（International Alpha Angle System）是一种用于马匹（尤其是美国土地管理局 BLM 管理的野马 Mustang）与牲畜冷烙印（freeze branding）的数字识别编码。它由 R. Keith Farrell 博士于 1960 年代末提出，通常烙印在马匹颈部左侧以记录出生年份与个体注册号。",
      principle: "整个系统精确包含 $10$ 个数字图符（`0–9`），仅由直角折线与平行双杠两种简单几何模具旋转组合而成，大幅减少冷烙铁工具数量并防止伪造涂改：数字 `0` 与 `1` 为两道平行横/竖杠，数字 `2–9` 为八个不同朝向的直角（四个正向方位与四个对角方位）。\n\n**原图与载体说明**：本算子完整收录全部 $10/10$ 张未重绘原始位图（`char-48.png` 至 `char-57.png`），逐字节校验 SHA-256。文本框中的 `[0]..[9]` 为显式兼容文本载体，真实几何烙印由视觉键盘与图片输出条直接呈现并支持离线 PNG 导出。",
      usage: "无参数。编码仅接受十进制数字 `0–9` 及空格/换行，字母或标点会显式报错；解码支持直接点选原图数字烙印或粘贴 `[0]..[9]` 载体串。\n\n```text\n编码: 123       -> [1][2][3]\n编码: 2026 0489 -> [2][0][2][6] [0][4][8][9]\n解码: [1][9][7][8] -> 1978\n```",
      tips: [
        "识别特征：通篇仅出现直角折线（八个朝向）与双杠符号，外观略似猪圈密码但**不含任何圆点**，且总字符种类不超过 10 种。",
        "实际美国 BLM 野马颈部烙印常以 2 位出生年份叠加 6 位个体编号组成，谜题中遇到马匹、野马、牛仔或冷烙印线索时优先尝试本表。",
      ],
    },
    en: {
      what: "The International Alpha Angle System is a numeric freeze-branding notation developed in the late 1960s by Dr. R. Keith Farrell for identifying horses—especially wild mustangs managed by the U.S. Bureau of Land Management (BLM)—and livestock, typically branded on the left side of the neck.",
      principle: "The complete symbol set consists of exactly $10$ digits (`0–9`), built from just two simple iron shapes rotated across orientations to minimize branding tools and resist tampering: parallel bars represent `0` and `1`, while right angles rotated across the 4 cardinal and 4 diagonal orientations represent `2–9`.\n\n**Source bitmap & carrier note**: All $10/10$ unredrawn source PNGs (`char-48.png`–`char-57.png`) are preserved byte-for-byte with verified SHA-256 digests. Bracketed tokens `[0]..[9]` serve as the compatible linear text carrier while the visual keyboard and output strip render the unaltered branding marks.",
      usage: "No parameters. Encoding accepts decimal digits `0–9`, spaces, and newlines, rejecting letters or punctuation. Decoding accepts clicked source marks or `[0]..[9]` bracketed tokens.\n\n```text\nEncode: 123       -> [1][2][3]\nEncode: 2026 0489 -> [2][0][2][6] [0][4][8][9]\nDecode: [1][9][7][8] -> 1978\n```",
      tips: [
        "Visual cue: right-angle brackets in 8 orientations plus parallel double bars—similar at a glance to Pigpen, but **with no dots** and at most 10 distinct glyphs.",
        "Clues referencing horses, mustangs, BLM freeze brands, livestock, or cowboys strongly point to Alpha Angle digits.",
      ],
    },
    examples: [
      ex("123", "[1][2][3]"),
      ex("2026 0489", "[2][0][2][6] [0][4][8][9]"),
      ex("[1][9][7][8]", "1978", {}, "decode"),
      ex("[0][1][2][3][4][5][6][7][8][9]", "0123456789", {}, "decode"),
    ],
    formulasZh: [
      { tex: "|\\Sigma_{\\text{AlphaAngle}}| = |\\{0,1,\\dots,9\\}| = 2_{\\text{bars}} + 8_{\\text{angles}} = 10", caption: "Alpha Angle 10 位数字烙印完整构成（2 组平行杠 + 8 方位直角）" },
    ],
    formulasEn: [
      { tex: "|\\Sigma_{\\text{AlphaAngle}}| = |\\{0,1,\\dots,9\\}| = 2_{\\text{bars}} + 8_{\\text{angles}} = 10", caption: "Complete 10-digit Alpha Angle branding inventory (2 bar marks + 8 right-angle orientations)" },
    ],
    akaZh: ["Alpha Angle", "Alpha Angle 标记", "野马冷烙印数字", "牲畜烙印编码", "直角数字烙印", "BLM Mustang brand", "Marquage Alpha Angle", "International Alpha Angle", "Freeze brand code", "马匹颈部烙印", "Alpha Angle 解码", "十进制直角密码", "sym-alpha-angle"],
    akaEn: ["Alpha Angle", "Alpha Angle system", "International Alpha Angle", "Marquage Alpha Angle", "BLM freeze brand", "Mustang freeze branding", "Horse neck brand code", "Livestock branding digits", "Keith Farrell brand", "Right angle digit cipher", "Alpha Angle decoder", "Alpha Angle numbers", "sym-alpha-angle"],
  }),
};
