// Bilingual Markdown + KaTeX EDU cards for addon cat-numeral and cat-cipher ops.
export default {
  "num-dice": {
    "zh": {
      "what": "骰子数字（Dice Numerals）用六面立方骰子的点数符号 `⚀⚁⚂⚃⚄⚅`（Unicode 杂项符号区 `U+2680..U+2685`）直接表示数字 `1` 到 `6`。在古典谜题、桌游暗号与 CTF 视觉隐写中常用于替代六进制数字或方格坐标。",
      "principle": "逐字符把十进制数字 `1..6` 一一映射到 `U+2680 + (d - 1)`。由于标准六面骰没有 `0`、也没有 `7..9`，实现显式限制数字域为 `1..6`：编码遇到 `0/7/8/9` 立即报错；非数字字符（如空格或标点）编码时原样保留，但解码仅透传空白字符，遇到不在 `⚀..⚅` 表中的非空白字符会指出位置并报错。",
      "usage": "无参数。编码输入含 `1..6` 的文本（禁止 `0` 与 `7..9`）；解码输入 `⚀..⚅` 骰面符号与空白分隔符。\n\n```text\n编码: 421 -> ⚃⚁⚀\n解码: ⚃⚁⚀ -> 421\n```",
      "tips": [
        "若密文中出现 `0` 或 `7..9`，说明不是纯骰面 1–6 编码，需排查是否混用了多米诺（0–6）或 0 基偏移。",
        "解码时非空白分隔符（如逗号、字母）会触发报错，先清洗分隔符再还原。"
      ],
      "examples": [
        {
          "in": "421",
          "out": "⚃⚁⚀",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "⚃⚁⚀",
          "out": "421",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(d) = \\mathrm{U+2680} + d - 1,\\quad d \\in \\{1,2,3,4,5,6\\}",
          "caption": "骰子点数到 Unicode 码位线性映射"
        }
      ],
      "aka": ["骰子数字", "骰面编码", "六面骰符号", "Dice numerals", "Die face encoding", "U+2680 dice", "Nombres dés"]
    },
    "en": {
      "what": "Dice numerals represent digits `1` through `6` using the Unicode six-sided die face glyphs `⚀⚁⚂⚃⚄⚅` (`U+2680..U+2685`). They frequently appear in tabletop puzzles and visual CTF encodings as base-6 or coordinate tokens.",
      "principle": "Each digit `d` in `1..6` maps linearly to `U+2680 + (d - 1)`. Because a standard six-sided die lacks `0` and `7..9`, encoding explicitly rejects `0/7/8/9`. Non-digit characters pass through during encoding, while decoding only skips whitespace and throws on any unrecognized non-whitespace symbol.",
      "usage": "No parameters. Enter digits `1..6` to encode, or die face glyphs `⚀..⚅` (with optional whitespace) to decode.\n\n```text\nEncode: 421 -> ⚃⚁⚀\nDecode: ⚃⚁⚀ -> 421\n```",
      "tips": [
        "If `0` or `7..9` appears, check whether the challenge actually uses dominoes (`0..6`) or zero-based indexing.",
        "Remove punctuation separators such as commas before decoding, as only whitespace is passed through."
      ],
      "examples": [
        {
          "in": "421",
          "out": "⚃⚁⚀",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "⚃⚁⚀",
          "out": "421",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(d) = \\mathrm{U+2680} + d - 1,\\quad d \\in \\{1,2,3,4,5,6\\}",
          "caption": "Linear code-point mapping for die faces 1–6"
        }
      ],
      "aka": ["Dice numerals", "Die face encoding", "Six-sided die symbols", "Unicode dice", "U+2680 dice", "Nombres dés"]
    }
  },
  "num-domino": {
    "zh": {
      "what": "多米诺数字（Domino Tiles）利用 Unicode 多米诺骨牌区块的横置牌面（`U+1F031..U+1F061`）表示两位一组的七进制对 `00` 到 `66`。标准双六（Double-Six）多米诺每半边点数为 `0..6`，共 $7 \\times 7 = 49$ 张有序横置牌面。",
      "principle": "编码先去除所有空白字符，要求剩余数字串长度为偶数，再按两位一组 `(a, b)` 解析，其中 $a, b \\in \\{0..6\\}$ 分别对应左半与右半点数，并映射到码位 `U+1F031 + 7a + b`。解码遍历 Unicode 码位（自动跳过空白），把横置牌面还原为两位数字；`0..6` 之外的数字或奇数长度输入会立即报错。",
      "usage": "无参数。编码输入偶数位 `0..6` 数字串（允许空格分段）；解码输入横置多米诺牌面符号。\n\n```text\n编码: 0624 -> 🀷🁃\n解码: 🀷🁃 -> 0624\n```",
      "tips": [
        "只映射横置有序牌面（`00..66` 共 49 张），不处理竖置多米诺（`U+1F063..U+1F093`）或双零空背牌 `🀰`（`U+1F030`）。",
        "两位数字组天然等价于 7 进制两位或 $6 \\times 6$ 方阵之外的 $7 \\times 7$ 坐标。"
      ],
      "examples": [
        {
          "in": "0624",
          "out": "🀷🁃",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "🀷🁃",
          "out": "0624",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(a,b) = \\mathrm{U+1F031} + 7a + b,\\quad 0 \\le a,b \\le 6",
          "caption": "有序横置多米诺牌面的 Unicode 码位计算"
        }
      ],
      "aka": ["多米诺数字", "多米诺牌编码", "双六骨牌编码", "Domino numerals", "Domino tile cipher", "U+1F031 domino", "Lecteur domino"]
    },
    "en": {
      "what": "Domino numerals encode pairs of digits `00` through `66` into horizontal Unicode Domino Tiles (`U+1F031..U+1F061`). Each half of a double-six domino bears `0..6` pips, yielding $7 \\times 7 = 49$ ordered horizontal tiles.",
      "principle": "Encoding strips whitespace, verifies an even digit count, and maps each pair `(a, b)` with $a, b \\in \\{0..6\\}$ to code point `U+1F031 + 7a + b`. Decoding iterates over full Unicode code points (ignoring whitespace) and inverts the table; digits `7..9`, odd lengths, or vertical tiles raise an error.",
      "usage": "No parameters. Enter an even-length sequence of digits `0..6` to encode, or horizontal domino tiles to decode.\n\n```text\nEncode: 0624 -> 🀷🁃\nDecode: 🀷🁃 -> 0624\n```",
      "tips": [
        "Only ordered horizontal tiles (`U+1F031..U+1F061`) are handled; vertical tiles (`U+1F063..U+1F093`) and the back tile `U+1F030` are rejected.",
        "Each tile naturally carries a two-digit base-7 coordinate `(a, b)`."
      ],
      "examples": [
        {
          "in": "0624",
          "out": "🀷🁃",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "🀷🁃",
          "out": "0624",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(a,b) = \\mathrm{U+1F031} + 7a + b,\\quad 0 \\le a,b \\le 6",
          "caption": "Unicode code point for ordered horizontal domino tile (a, b)"
        }
      ],
      "aka": ["Domino numerals", "Domino tile cipher", "Double-six dominoes", "Base-7 domino pairs", "U+1F031 domino", "Horizontal dominoes"]
    }
  },
  "num-bengali": {
    "zh": {
      "what": "孟加拉数字（Bengali Numerals）是孟加拉语、阿萨姆语等东印度文字使用的十进制位置记数符号（`০১২৩৪৫৬৭৮৯`，位于 Unicode `U+09E6..U+09EF`），结构与现代阿拉伯数字完全同构。",
      "principle": "采用十进制逐位一一替换：阿拉伯数字 $d \\in \\{0..9\\}$ 映射到 `U+09E6 + d`。编码时保留非数字字符（如标点、空格、负号）；解码仅跳过空白字符，若出现不在 `০..৯` 表中的非空白符号会报错。",
      "usage": "无参数。编码输入含 `0..9` 的数字或文本；解码输入孟加拉数字串（允许空白分隔）。\n\n```text\n编码: 2026 -> ২০২৬\n解码: ২০২৬ -> 2026\n```",
      "tips": [
        "十进制位权与 ASCII 数字完全相同，只是字形替换，不涉及进制转换。",
        "Unicode 还有天城文、泰文、藏文等十进制数字块，若需切换其他 30 种文字可用「Unicode 各文字十进制数字」。"
      ],
      "examples": [
        {
          "in": "2026",
          "out": "২০২৬",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "২০২৬",
          "out": "2026",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(d) = \\mathrm{U+09E6} + d,\\quad d \\in \\{0,1,\\dots,9\\}",
          "caption": "孟加拉十进制数字的 Unicode 码位偏移"
        }
      ],
      "aka": ["孟加拉数字", "孟加拉文数字", "东印度十进制数字", "Bengali numerals", "Bangla digits", "U+09E6 digits", "Chiffres bengali"]
    },
    "en": {
      "what": "Bengali numerals (`০১২৩৪৫৬৭৮৯`, Unicode `U+09E6..U+09EF`) are the base-10 positional digits used in Bengali and Assamese, structurally identical to Western Arabic digits.",
      "principle": "Each decimal digit $d \\in \\{0..9\\}$ maps directly to `U+09E6 + d`. Encoding preserves non-digit characters verbatim, whereas decoding only skips whitespace and rejects any unrecognized non-whitespace symbol.",
      "usage": "No parameters. Enter `0..9` digits to encode, or Bengali digits `০..৯` to decode.\n\n```text\nEncode: 2026 -> ২০২৬\nDecode: ২০২৬ -> 2026\n```",
      "tips": [
        "Place values remain base 10; only the digit glyphs change.",
        "For 30 additional scripts such as Devanagari, Thai, or Tibetan, use the multi-script Unicode Decimal Digits tool."
      ],
      "examples": [
        {
          "in": "2026",
          "out": "২০২৬",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "২০২৬",
          "out": "2026",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(d) = \\mathrm{U+09E6} + d,\\quad d \\in \\{0,1,\\dots,9\\}",
          "caption": "Unicode offset for Bengali decimal digits"
        }
      ],
      "aka": ["Bengali numerals", "Bangla digits", "Eastern Nagari digits", "Unicode U+09E6", "Chiffres bengali", "Bengali decimal script"]
    }
  },
  "num-ogham": {
    "zh": {
      "what": "欧甘字母（Ogham）是公元 4 至 6 世纪主要用于拼写古爱尔兰语的早期中世纪刻碑文字，以沿竖直或水平基线排列的刻痕笔画著称，Unicode 收录于 `U+1680..U+169F`。",
      "principle": "经典欧甘字母共 20 个核心符号，分成 4 组（*aicmí*，每组 5 个由 `1–5` 划构成的字母），传统刻在石碑棱线上**自下而上竖写**（偶见自上而下或手稿增补 *Forfeda* 双元音/辅音）。\n\n**线性化边界**：本工具采用横向左→右 Unicode（`U+1680..U+169F`）实现 `19` 字母经典子集（`B/L/F/S/N/H/D/T/C/Q/M/G/Z/R/A/O/U/E/I` 对应 `ᚁ..ᚔ`），省略第 20 符 `ᚍ`（NG/nGéadal）与 Forfeda。由于原版欧甘不含 `J/K/P/V/W/X/Y`，编码遇到这些字母会原样保留；而解码基于精确反查表，仅透传空白字符，遇到未被映射的拉丁字母或 `ᚍ`/Forfeda 扩展符会报错。",
      "usage": "无参数。编码输入支持的拉丁字母（不区分大小写）；解码输入 `ᚁ..ᚔ` 欧甘字符。\n\n```text\n编码: OGHAM -> ᚑᚌᚆᚐᚋ\n解码: ᚑᚌᚆᚐᚋ -> OGHAM\n```",
      "tips": [
        "古爱尔兰语中欧甘字母 `NG`（`ᚍ`）及后续 Forfeda 补充字符未入本 19 键映射表；`ng` 会按 `N` + `G` 拆开编码。",
        "编码不会自动替换或删除 `J/K/P/V/W/X/Y`，若明文含这些字母会导致无法直接送入解码，需先做转写（如 `V->F`、`K->C`）。"
      ],
      "examples": [
        {
          "in": "OGHAM",
          "out": "ᚑᚌᚆᚐᚋ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ᚑᚌᚆᚐᚋ",
          "out": "OGHAM",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["欧甘字母", "凯尔特树枝文字", "古爱尔兰刻碑文字", "Ogham alphabet", "Beith-Luis-Nin", "Celtic tree alphabet", "Alphabet oghamique"]
    },
    "en": {
      "what": "Ogham is an Early Medieval alphabet used primarily to write Old Irish on stone monuments between the 4th and 6th centuries, characterized by notch strokes along a stemline (`U+1680..U+169F`).",
      "principle": "Classical Ogham comprises 20 core letters organized into four *aicmí* (groups of five characters with 1–5 strokes along a stemline), traditionally carved **vertically from bottom to top** on standing stones, alongside rare manuscript *Forfeda* additions.\n\n**Linearization note**: This codec outputs horizontal left-to-right Unicode (`ᚁ..ᚔ`) for the 19-letter subset (`B, L, F, S, N, H, D, T, C, Q, M, G, Z, R, A, O, U, E, I`), omitting the 20th letter `ᚍ` (`NG`) and Forfeda. Because classical Ogham lacks `J, K, P, V, W, X, Y`, encoding leaves them untouched while decoding rejects unmapped letters, `ᚍ`, and Forfeda.",
      "usage": "No parameters. Encode supported Latin letters (case-insensitive) or decode `ᚁ..ᚔ` Ogham glyphs.\n\n```text\nEncode: OGHAM -> ᚑᚌᚆᚐᚋ\nDecode: ᚑᚌᚆᚐᚋ -> OGHAM\n```",
      "tips": [
        "Digraph `NG` (`ᚍ`) and later Forfeda letters are not in the 19-entry table; `NG` encodes as `N` followed by `G`.",
        "If plaintext contains `J/K/P/V/W/X/Y`, those letters pass through on encode and will cause decode to reject them unless transliterated first."
      ],
      "examples": [
        {
          "in": "OGHAM",
          "out": "ᚑᚌᚆᚐᚋ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ᚑᚌᚆᚐᚋ",
          "out": "OGHAM",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Ogham alphabet", "Ogam script", "Beith-Luis-Nin", "Celtic tree alphabet", "Old Irish runes", "Alphabet oghamique"]
    }
  },
  "num-tifinagh": {
    "zh": {
      "what": "提非纳字母（Tifinagh / Neo-Tifinagh）是北非柏柏尔语族（Amazigh / 图阿雷格语等）的传统与现代书写系统，经摩洛哥王家柏柏尔文化研究所（IRCAM）标准化后收录于 Unicode `U+2D30..U+2D7F`。",
      "principle": "本工具按 IRCAM 现代塔马齐格特（Tamazight）转写建立 22 个基本拉丁字母（除 `C/P/V` 外）与提非纳字符的双向一对一映射（如 `A->ⴰ`、`M->ⵎ`、`Z->ⵣ`）。`C/P/V` 编码时原样透传；解码遇到非空白且不在 22 字表内的符号（含其余罕用扩展提非纳字母）会报错。",
      "usage": "无参数。编码输入不含 `C/P/V` 的拉丁字母（不区分大小写）；解码输入对应提非纳字母串。\n\n```text\n编码: AMAZIGH -> ⴰⵎⴰⵣⵉⴳⵀ\n解码: ⴰⵎⴰⵣⵉⴳⵀ -> AMAZIGH\n```",
      "tips": [
        "传统提非纳字母表不包含 `C/P/V`，遇到含这 3 个字母的英文文本时编码会保留原文，导致解码无法直接通过。",
        "部分双字母辅音（如 `gh`、`kh`、`sh`）在完整塔马齐格特正字法中有专字，但本工具按单字母拉丁转写逐字映射。"
      ],
      "examples": [
        {
          "in": "AMAZIGH",
          "out": "ⴰⵎⴰⵣⵉⴳⵀ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ⴰⵎⴰⵣⵉⴳⵀ",
          "out": "AMAZIGH",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["提非纳字母", "新提非纳", "柏柏尔字母", "阿马齐格文字", "Tifinagh alphabet", "Neo-Tifinagh", "Amazigh script", "Alphabet tifinagh"]
    },
    "en": {
      "what": "Tifinagh (modernized as Neo-Tifinagh) is the writing system of the Berber/Amazigh peoples of North Africa, standardized by IRCAM and encoded in Unicode `U+2D30..U+2D7F`.",
      "principle": "This codec maps 22 Latin letters (all `A..Z` except `C, P, V`) to their IRCAM Neo-Tifinagh glyphs (e.g., `A->ⴰ`, `M->ⵎ`, `Z->ⵣ`). `C, P, V` pass through unchanged during encoding; decoding skips only whitespace and throws on any unmapped character or extended Tifinagh glyph outside the 22-letter subset.",
      "usage": "No parameters. Encode Latin text (case-insensitive) or decode Neo-Tifinagh characters.\n\n```text\nEncode: AMAZIGH -> ⴰⵎⴰⵣⵉⴳⵀ\nDecode: ⴰⵎⴰⵣⵉⴳⵀ -> AMAZIGH\n```",
      "tips": [
        "Because `C`, `P`, and `V` have no entry in this table, encoding text containing them produces mixed output that decoding will reject.",
        "Digraphs like `gh` or `kh` are mapped letter-by-letter rather than to single Tifinagh characters."
      ],
      "examples": [
        {
          "in": "AMAZIGH",
          "out": "ⴰⵎⴰⵣⵉⴳⵀ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ⴰⵎⴰⵣⵉⴳⵀ",
          "out": "AMAZIGH",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Tifinagh alphabet", "Neo-Tifinagh", "Berber alphabet", "Amazigh script", "IRCAM Tifinagh", "Alphabet tifinagh"]
    }
  },
  "num-tally": {
    "zh": {
      "what": "计数符（Tally Marks，也称一元划线计数或欧式栅栏计数）是最古老的累加计数方式之一，每满 5 个记为一组划斜杠的五道束，相当于在 1 进制（一元系统）中引入 5 进制分组以便快速清点。",
      "principle": "对非负整数 $n$ 计算 $q = \\lfloor n/5 \\rfloor$ 与 $r = n \\bmod 5$：$n=0$ 输出 `0`；否则输出 $q$ 组以空格分隔的 `||||/`（4 竖杠加 1 斜杠）和末尾 $r$ 条竖杠 `|`。编码前会估算总字符数并受插件 20,000,000 字符预算保护。解码按空白拆分，累加每组 `||||/`（+5）与 `|+`（+长度），并禁止把 `0` 与竖杠混用。",
      "usage": "无参数。编码输入非负整数；解码输入空格分隔的 `||||/` 与 `|` 记号（零输入 `0`）。\n\n```text\n编码: 13 -> ||||/ ||||/ |||\n解码: ||||/ ||||/ ||| -> 13\n```",
      "tips": [
        "由于长度与数值 $n$ 成正比，大整数（例如 $n > 10^7$）会因超出输出字符预算而被明确拒绝。",
        "不同文化有不同 5 进制束记法（如东亚「正」字），本工具固定采用欧式 `||||/` 文本约定。"
      ],
      "examples": [
        {
          "in": "13",
          "out": "||||/ ||||/ |||",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "||||/ ||||/ |||",
          "out": "13",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "n = 5q + r,\\quad q = \\lfloor n/5 \\rfloor,\\; 0 \\le r < 5",
          "caption": "每 5 个一组 `||||/` 加余数 `|` 的一元分组分解"
        }
      ],
      "aka": ["计数符", "一元计数", "画杠计数", "五进制束计数", "Tally marks", "Unary tally system", "Marques unaires"]
    },
    "en": {
      "what": "Tally marks are an ancient unary counting notation in which units are grouped in fives—four vertical strokes crossed by a fifth—to make counting visually tractable.",
      "principle": "For a non-negative integer $n$, compute $q = \\lfloor n/5 \\rfloor$ and $r = n \\bmod 5$. Zero encodes as `0`; otherwise output $q$ space-separated `||||/` groups followed by $r$ vertical bars `|`. Output size is guarded by the 20,000,000-character budget. Decoding sums 5 per `||||/` and `length` per `|+` token, forbidding `0` mixed with strokes.",
      "usage": "No parameters. Encode non-negative integers, or decode space-separated `||||/` and `|` tokens (`0` for zero).\n\n```text\nEncode: 13 -> ||||/ ||||/ |||\nDecode: ||||/ ||||/ ||| -> 13\n```",
      "tips": [
        "Because output length grows linearly with $n$, very large integers exceed the character budget and throw explicitly.",
        "This codec uses the Western `||||/` convention rather than East Asian five-stroke tally characters."
      ],
      "examples": [
        {
          "in": "13",
          "out": "||||/ ||||/ |||",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "||||/ ||||/ |||",
          "out": "13",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "n = 5q + r,\\quad q = \\lfloor n/5 \\rfloor,\\; 0 \\le r < 5",
          "caption": "Grouping unary strokes into fives plus remainder"
        }
      ],
      "aka": ["Tally marks", "Unary counting", "Five-bar gate tally", "Hash marks", "Marques unaires", "Base-1 tally"]
    }
  },
  "num-bibi": {
    "zh": {
      "what": "Bibi 二进制（Bibi-binaire）是法国歌手兼数学爱好者 Boby Lapointe 于 1968 年发明的十六进制读音记数法。它将 4 比特十六进制数字转为易读的双字母音节，兼顾二进制直观性与口语记忆。",
      "principle": "将非负整数转换为十六进制字符串（`0` 特判为 `BA`），把每个十六进制半字节 $v \\in [0, 15]$ 拆为高 2 位 $c = \\lfloor v/4 \\rfloor$ 与低 2 位 $u = v \\bmod 4$，分别查辅音表 `B/K/D/F` 与元音表 `A/E/I/O` 拼成 2 字母音节（如 `0=BA`、`7=KO`、`15=FO`）。解码忽略空白与大小写，要求总字符数为偶数，按每 2 字母反查十六进制并转回 BigInt 十进制。\n\n**兼容差异声明**：Boby Lapointe 1968 年原版 Bibi-binaire（及附图原表）采用辅音 `H/B/K/D` 与元音 `O/A/E/I`（即 `0=HO, 1=HA, 2=HE, 3=HI, 4=BO, ..., 15=DI`），而本工具历史实现固定采用 `B/K/D/F` + `A/E/I/O`；处理外部题目时若出现 `H` 开头音节（如 `HO/HA/HE/HI`）需按原版表换算，不可直接混用。",
      "usage": "无参数。编码输入非负十进制整数；解码输入 `B/K/D/F` + `A/E/I/O` 构成的音节串（可含空格）。\n\n```text\n编码: 2000 -> KOFEBA\n解码: KOFEBA -> 2000\n```",
      "tips": ["`2000 = 0x7D0`，在本工具码表中 `7 = 01_11` 即 `K(1) + O(3) -> KO`，`D(13) = 11_01 -> FE`，`0 = BA`，故输出 `KOFEBA`；而在 Boby Lapointe 1968 年原版码表（`H/B/K/D × O/A/E/I`）中 `0x7D0` 对应 `BIDAHO`。","仅支持非负整数；若密文是按字节流编码的文本，可先转为十六进制再映射到 Bibi 音节。"],
      "examples": [
        {
          "in": "2000",
          "out": "KOFEBA",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "KOFEBA",
          "out": "2000",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "v = 4c + u,\\quad c \\in \\{0,1,2,3\\}\\mapsto\\{\\text{B,K,D,F}\\},\\; u \\in \\{0,1,2,3\\}\\mapsto\\{\\text{A,E,I,O}\\}",
          "caption": "4 比特十六进制位向辅音-元音音节的双向拆解"
        }
      ],
      "aka": ["Bibi 二进制", "Bibi-binaire", "Boby Lapointe 记数", "十六进制音节编码", "Bibi-binary", "Code Bibi-binaire"]
    },
    "en": {
      "what": "Bibi-binaire (Bibi-binary) is a phonetic base-16 numeral system invented in 1968 by French singer and mathematician Boby Lapointe to make binary and hexadecimal numbers pronounceable.",
      "principle": "A non-negative integer is written in hexadecimal (`0` maps to `BA`). Each 4-bit nibble $v \\in [0, 15]$ splits into upper 2 bits $c = \\lfloor v/4 \\rfloor$ selecting a consonant from `B, K, D, F` and lower 2 bits $u = v \\bmod 4$ selecting a vowel from `A, E, I, O` (`0=BA`, `7=KO`, `15=FO`). Decoding ignores whitespace and case, requires an even letter count, and converts the recovered hex back to decimal.\n\n**Historical table divergence**: Boby Lapointe's original 1968 Bibi-binaire (shown in the reference chart) uses consonants `H, B, K, D` and vowels `O, A, E, I` (`0=HO` through `15=DI`). Syllables starting with `H` from external puzzles follow the original 1968 standard and are not accepted by this codec's `B/K/D/F` table.",
      "usage": "No parameters. Encode non-negative decimal integers, or decode consonant-vowel syllable pairs from `{B,K,D,F} × {A,E,I,O}`.\n\n```text\nEncode: 2000 -> KOFEBA\nDecode: KOFEBA -> 2000\n```",
      "tips": ["Since $2000 = \\text{0x7D0}$, this codec maps `7` -> `KO`, `D` -> `FE`, `0` -> `BA` (`KOFEBA`), whereas Lapointe's original 1968 table (`H/B/K/D × O/A/E/I`) encodes `0x7D0` as `BIDAHO`.","To encode arbitrary byte strings in Bibi-binary, convert the bytes to uppercase hex first and split by 4-bit nibbles."],
      "examples": [
        {
          "in": "2000",
          "out": "KOFEBA",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "KOFEBA",
          "out": "2000",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "v = 4c + u,\\quad c \\in \\{0,1,2,3\\}\\mapsto\\{\\text{B,K,D,F}\\},\\; u \\in \\{0,1,2,3\\}\\mapsto\\{\\text{A,E,I,O}\\}",
          "caption": "4-bit hex nibble split into consonant-vowel syllable"
        }
      ],
      "aka": ["Bibi-binaire", "Bibi-binary", "Boby Lapointe numerals", "Hexadecimal syllable code", "Code Bibi-binaire", "Base-16 phonetic"]
    }
  },
  "num-shadok": {
    "zh": {
      "what": "Shadok 记数法出自 1968 年起播出的法国经典动画《Les Shadoks》（《沙多克一家》）。动画设定中的 Shadok 生物只会说出 `GA`、`BU`、`ZO`、`MEU` 四个音节，因而只能使用四进制计数。",
      "principle": "严格采用四进制位值展开：$0 \\mapsto \\text{GA}$、$1 \\mapsto \\text{BU}$、$2 \\mapsto \\text{ZO}$、$3 \\mapsto \\text{MEU}$。编码把非负 BigInt 转为 4 进制后逐位替换并用空格连接（`0` 输出 `GA`）；解码按空白、逗号或分号分词并忽略大小写，按 $v \\leftarrow 4v + d_i$ 累算还原十进制。",
      "usage": "无参数。编码输入非负整数；解码输入由 `GA/BU/ZO/MEU` 组成的词串（空白或逗号分隔）。\n\n```text\n编码: 42 -> ZO ZO ZO\n解码: ZO ZO ZO -> 42\n```",
      "tips": [
        "与每 2 比特对应的编码不同，Shadok 是标准 4 进制位值表示，不含前导 `GA`（零本身除外）。",
        "常见混淆点是动画里的四词顺序：`GA(0), BU(1), ZO(2), MEU(3)`，切勿记成从 1 开始。"
      ],
      "examples": [
        {
          "in": "42",
          "out": "ZO ZO ZO",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ZO ZO ZO",
          "out": "42",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i 4^i,\\quad d_i \\in \\{0:\\text{GA},\\;1:\\text{BU},\\;2:\\text{ZO},\\;3:\\text{MEU}\\}",
          "caption": "Shadok 四进制位值展开"
        }
      ],
      "aka": ["Shadok 记数", "沙多克四进制", "GA BU ZO MEU", "Shadok numerals", "Les Shadoks base 4", "Numération Shadok"]
    },
    "en": {
      "what": "Shadok numerals come from the French animated series *Les Shadoks* (1968), whose characters know only four words—`GA`, `BU`, `ZO`, `MEU`—and therefore count in base 4.",
      "principle": "The system is standard positional base-4 with `GA=0`, `BU=1`, `ZO=2`, and `MEU=3`. Encoding converts a non-negative BigInt to base 4 and emits space-separated syllables (`0` yields `GA`). Decoding splits on whitespace, commas, or semicolons (case-insensitive) and folds digits via $v \\leftarrow 4v + d_i$.",
      "usage": "No parameters. Encode non-negative integers, or decode `GA/BU/ZO/MEU` tokens.\n\n```text\nEncode: 42 -> ZO ZO ZO\nDecode: ZO ZO ZO -> 42\n```",
      "tips": [
        "Note that `GA` equals `0` (not `1`); $42 = 2\\cdot 16 + 2\\cdot 4 + 2 = \\text{ZO ZO ZO}$.",
        "Decoding expects delimited words (`GA BU...`) rather than concatenated letters."
      ],
      "examples": [
        {
          "in": "42",
          "out": "ZO ZO ZO",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ZO ZO ZO",
          "out": "42",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i 4^i,\\quad d_i \\in \\{0:\\text{GA},\\;1:\\text{BU},\\;2:\\text{ZO},\\;3:\\text{MEU}\\}",
          "caption": "Positional base-4 Shadok expansion"
        }
      ],
      "aka": ["Shadok numerals", "Shadoks base 4", "GA BU ZO MEU", "Numération Shadok", "Quaternary word numerals", "Convertisseur Shadok"]
    }
  },
  "num-soroban": {
    "zh": {
      "what": "日式算盘（Soroban，算盤）由中国算盘演变而来，采用「上 1 珠下 4 珠」的五进制-十进制混合（1-4 算盘）结构：每档横梁上方有 1 颗值为 5 的上珠，下方有 4 颗各值 1 的下珠。",
      "principle": "对非负整数的每一位十进制数字 $d = 5h + u$（$h \\in \\{0,1\\},\\; u = d \\bmod 5$），渲染一个 6 行 Unicode 框线 ASCII 图：第 2 行为上珠区（$h=1$ 时显示靠梁实心珠 `●`），第 3 行为横梁 `━`，第 4–5 行为下珠区（第 4 行显示已拨上靠梁的 $u$ 颗 `●`，第 5 行显示未拨上的 $4-u$ 颗 `●`）。解码提取第 1 条 `|` 行（上珠）与第 2 条 `|` 行（靠梁下珠）中每列的 `●` 个数并还原数字（注意：保留前导零）。",
      "usage": "无参数。编码输入非负整数生成 6 行算盘图；解码粘贴至少包含上珠行与靠梁下珠行的算盘 ASCII 图。\n\n```text\n编码: 2026 -> 6 行 Soroban ASCII 图（4 档，各档宽 4 列）\n解码: 粘贴 6 行算盘图 -> 2026\n```",
      "tips": [
        "日式算盘（1+4 珠）与中式传统算盘（2+5 珠）珠数不同，解算盘题时务必先数清每档上下珠总数。",
        "解码按每列 `|....|` 固定 5 字符步进解析，复制图画时请保持 `|` 对齐且勿破坏列宽。"
      ],
      "examples": [
        {
          "in": "2026",
          "out": "┌━━━━━━━━━━━━━━━━━┐\n|    |    |    | ●  |\n━━━━━━━━━━━━━━━━━\n|●●  |    |●●  |●   |\n|  ●●|●●●●|  ●●| ●●●|\n└━━━━━━━━━━━━━━━━━┘",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "┌━━━━━━━━━━━━━━━━━┐\n|    |    |    | ●  |\n━━━━━━━━━━━━━━━━━\n|●●  |    |●●  |●   |\n|  ●●|●●●●|  ●●| ●●●|\n└━━━━━━━━━━━━━━━━━┘",
          "out": "2026",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "d = 5h + u,\\quad h \\in \\{0,1\\},\\; u \\in \\{0,1,2,3,4\\}",
          "caption": "Soroban 单档的五升十进制编码"
        }
      ],
      "aka": ["日式算盘", "Soroban 算盘", "1+4 算盘 ASCII", "Japanese abacus", "Soroban abacus", "Bi-quinary abacus", "Boulier soroban"]
    },
    "en": {
      "what": "The Soroban is the Japanese abacus derived from the Chinese suanpan, using a bi-quinary (1+4 bead) layout per decimal column: one heaven bead of value 5 above the beam and four earth beads of value 1 below.",
      "principle": "Each decimal digit $d = 5h + u$ ($h \\in \\{0,1\\},\\; u = d \\bmod 5$) is drawn in a 6-line Unicode box-drawing ASCII frame: a heaven row (`●` when $h=1$), a divider beam `━`, an upper-earth row with $u$ active `●` beads, and a lower-earth row with $4-u$ resting `●` beads. Decoding reads the first two `|`-delimited rows in 5-character column strides to recover $5h+u$ per column.",
      "usage": "No parameters. Encode non-negative integers into a 6-line Soroban ASCII diagram, or decode a pasted diagram back to digits.\n\n```text\nEncode: 2026 -> 6-line 4-column Soroban diagram\nDecode: 6-line diagram -> 2026\n```",
      "tips": [
        "Do not confuse the 1+4 Japanese Soroban with the 2+5 Chinese Suanpan when counting beads in visual puzzles.",
        "Keep the `|` column dividers aligned (4 characters per column) when pasting diagrams for decoding."
      ],
      "examples": [
        {
          "in": "2026",
          "out": "┌━━━━━━━━━━━━━━━━━┐\n|    |    |    | ●  |\n━━━━━━━━━━━━━━━━━\n|●●  |    |●●  |●   |\n|  ●●|●●●●|  ●●| ●●●|\n└━━━━━━━━━━━━━━━━━┘",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "┌━━━━━━━━━━━━━━━━━┐\n|    |    |    | ●  |\n━━━━━━━━━━━━━━━━━\n|●●  |    |●●  |●   |\n|  ●●|●●●●|  ●●| ●●●|\n└━━━━━━━━━━━━━━━━━┘",
          "out": "2026",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "d = 5h + u,\\quad h \\in \\{0,1\\},\\; u \\in \\{0,1,2,3,4\\}",
          "caption": "Bi-quinary digit representation on a Soroban rod"
        }
      ],
      "aka": ["Soroban abacus", "Japanese abacus", "Bi-quinary abacus", "ASCII abacus", "1-4 bead abacus", "Boulier soroban"]
    }
  },
  "num-cistercian": {
    "zh": {
      "what": "熙笃会修士数字（Cistercian Numerals）是 13 至 15 世纪欧洲熙笃会修道院使用的紧凑记数法（受 13 世纪 John of Basingstoke 记数法启发，由 David A. King《The Ciphers of the Monks》考证），单根竖梁四角可表 `1` 到 `9999`。本工具用中文结构式文本描述笔画，并非直接绘制原图字形。",
      "principle": "以竖直主梁划分四个象限（遵循标准竖梁记法）：个位在右上、十位在左上、百位在右下、千位在左下；其中十位/千位相对个位/百位做左右镜像（`左杆`/`右杆` 互换）。本工具当前提供结构式文本描述（不直接绘制矢量图形），列举各非零位的象限、数字与笔画名；`0` 标记为空梁。解码既支持直接输入 `0..9999`，也支持解析 `千位/百位/十位/个位(...)=d` 结构文本。",
      "usage": "无参数。编码输入 `0..9999` 整数；解码粘贴结构式文本或 `0..9999` 数字。\n\n```text\n编码: 1992 -> 1992 = 千位(左下)=1(右杆)，百位(右下)=9(点+反向双杆)，十位(左上)=9(点+反向双杆)，个位(右上)=2(右杆)\n解码: 上述文本 -> 1992\n```",
      "tips": [
        "部分现代或横置变体把竖梁旋转 90° 变成横梁，判读碑刻或密码图时需先确认主梁方向与个位象限。",
        "当前实现输出中文结构式笔画描述而非图片/SVG，识别字形后可按象限数字直接还原。"
      ],
      "examples": [
        {
          "in": "1992",
          "out": "1992 = 千位(左下)=1(右杆)，百位(右下)=9(点+反向双杆)，十位(左上)=9(点+反向双杆)，个位(右上)=2(右杆)",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "1992 = 千位(左下)=1(右杆)，百位(右下)=9(点+反向双杆)，十位(左上)=9(点+反向双杆)，个位(右上)=2(右杆)",
          "out": "1992",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = 1000d_3 + 100d_2 + 10d_1 + d_0,\\quad 0 \\le N \\le 9999",
          "caption": "单根主梁四角分别承载千、百、十、个四位十进制数"
        }
      ],
      "aka": ["熙笃会数字", "修士数字", "Cistercian 数字", "修道院密码数字", "Cistercian numerals", "Ciphers of the monks", "Nombres cisterciens"]
    },
    "en": {
      "what": "Cistercian numerals are a compact 13th–15th century monastic notation (following John of Basingstoke's 13th-century precursor and studied in David A. King's *The Ciphers of the Monks*), encoding `1..9999` on one vertical stave. This tool outputs structural text descriptions rather than graphical strokes.",
      "principle": "Four quadrants around a vertical stave carry the four decimal places: units (top-right), tens (top-left, horizontally mirrored), hundreds (bottom-right), and thousands (bottom-left, horizontally mirrored). Rather than rendering graphics, this entry outputs a structured textual stroke specification listing each non-zero quadrant and digit (`0` yields an empty-stave note). Decoding parses either `0..9999` or the quadrant-labeled text.",
      "usage": "No parameters. Encode integers `0..9999`, or decode the structured quadrant output.\n\n```text\nEncode: 1992 -> 1992 = 千位(左下)=1(右杆)，百位(右下)=9(点+反向双杆)，十位(左上)=9(点+反向双杆)，个位(右上)=2(右杆)\nDecode: structured quadrant text -> 1992\n```",
      "tips": [
        "Some variants rotate the central stave by 90 degrees; verify which quadrant holds the units digit when reading cipher graphics.",
        "This implementation provides textual stroke descriptions rather than SVG rendering."
      ],
      "examples": [
        {
          "in": "1992",
          "out": "1992 = 千位(左下)=1(右杆)，百位(右下)=9(点+反向双杆)，十位(左上)=9(点+反向双杆)，个位(右上)=2(右杆)",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "1992 = 千位(左下)=1(右杆)，百位(右下)=9(点+反向双杆)，十位(左上)=9(点+反向双杆)，个位(右上)=2(右杆)",
          "out": "1992",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = 1000d_3 + 100d_2 + 10d_1 + d_0,\\quad 0 \\le N \\le 9999",
          "caption": "Four decimal digits mapped onto the four quadrants of one stave"
        }
      ],
      "aka": ["Cistercian numerals", "Ciphers of the monks", "Monastic numerals", "Quadrant stave numerals", "Nombres cisterciens", "Cistercian notation"]
    }
  },
  "num-frenchwords": {
    "zh": {
      "what": "法语数字读法（Nombre en lettres）用于在阿拉伯数字与法语文字拼写之间双向转换。法语数字融合了十进制与高卢-凯尔特遗留的二十进制（如 `80 = quatre-vingts`，`90 = quatre-vingt-dix`），本工具采用 1990 年法语正字法改革（rectifiée 1990）的连字符规范。",
      "principle": "编码支持 $0 \\le n < 10^{15}$（直到 `billion` 量级）：十位处理 `soixante-dix`（70）与 `quatre-vingt`（80/90）构造，按 1990 改革对复合数统一加连字符（如 `cent-un`、`neuf-cent-quatre-vingt-dix`），并保持 `mille` 不变复数、`cents`/`vingts` 仅在末尾整百/整八十带 `s`。解码把连字符、空格与撇号拆词累加，兼容传统空格拼写与单复数尾 `s`。",
      "usage": "无参数。编码输入 $0 \\le n < 10^{15}$ 整数；解码输入法语数字词串（兼容传统与 1990 拼写）。\n\n```text\n编码: 1990 -> mille neuf-cent-quatre-vingt-dix\n解码: quatre-vingt-dix-neuf -> 99\n```",
      "tips": [
        "注意法语采用长级制（long scale）：`10^9` 为 `milliard`，`10^12` 为 `billion`（而非英语短级制的十亿）。",
        "部分瑞士/比利时法语区使用的 `septante / huitante / nonante` 不在本标准法国法语解析词表内。"
      ],
      "examples": [
        {
          "in": "1990",
          "out": "mille neuf-cent-quatre-vingt-dix",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "quatre-vingt-dix-neuf",
          "out": "99",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["法语数字读法", "法文数字拼写", "法语二十进制数词", "French number words", "Nombre en lettres", "Ecriture nombre lettres", "Nombres en français"]
    },
    "en": {
      "what": "French number words (*nombre en lettres*) convert between decimal integers and spelled-out French numerals. Standard French blends base-10 with vestigial base-20 forms (`80 = quatre-vingts`, `90 = quatre-vingt-dix`), formatted here under the 1990 *rectifiée* hyphenation rules.",
      "principle": "Encoding handles $0 \\le n < 10^{15}$ (up to `billion`, French long scale), placing hyphens between compound components, keeping `mille` invariant, and retaining plural `-s` on `cents`/`vingts` only when terminal. Decoding splits on spaces, hyphens, and apostrophes, normalizing plural `-s` to parse both traditional and 1990 spellings.",
      "usage": "No parameters. Encode integers $0 \\le n < 10^{15}$, or decode French number phrases.\n\n```text\nEncode: 1990 -> mille neuf-cent-quatre-vingt-dix\nDecode: quatre-vingt-dix-neuf -> 99\n```",
      "tips": [
        "French uses the long scale: `milliard` is $10^9$ and `billion` is $10^{12}$ (unlike English short-scale billion).",
        "Regional Swiss/Belgian forms (`septante`, `huitante`, `nonante`) are not in this standard French parser."
      ],
      "examples": [
        {
          "in": "1990",
          "out": "mille neuf-cent-quatre-vingt-dix",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "quatre-vingt-dix-neuf",
          "out": "99",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["French number words", "Nombre en lettres", "French vigesimal numbers", "Rectifiée 1990 numerals", "Ecriture nombre lettres", "French numeral parser"]
    }
  },
  "num-powers10": {
    "zh": {
      "what": "10 的幂与数量级词头（Powers of 10 & SI Prefixes）用于根据整数指数 $n$ 计算 $10^n$ 的精确展开值，并查询国际单位制（SI）数量级词头（从 $10^{-30}$ 的 quecto 到 $10^{30}$ 的 quetta）。",
      "principle": "接受 `-30..30` 范围内的整数指数 $n$：使用 `BigInt` 计算 `10n ** |n|`，非负指数直接输出整数形式，负指数输出分数形式 `1/10^|n|`；并查表匹配 3 的倍数的 21 个官方 SI 词头符号（含 2022 年 CGPM 新增的 `R/Q/r/q`）。当前未输出英文短级制名称。",
      "usage": "无参数。单向执行：输入 `-30..30` 的整数指数 $n$。\n\n```text\n输入: 6  -> 10^6 = 1000000 / SI 词头：M\n输入: -6 -> 10^-6 = 1/1000000 / SI 词头：µ\n```",
      "tips": [
        "输入的是指数 $n$（如 `6` 或 `-6`），而非 `1000000` 本身。",
        "非 3 的倍数（如 $n=2$ 的百位 `h`、$n=1$ 的十位 `da`、$n=-1$ 的 `d`、$n=-2$ 的 `c`）未收入内置简表，会显示「（超出本表）」。"
      ],
      "examples": [
        {
          "in": "6",
          "out": "10^6 = 1000000\nSI 词头：M",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        },
        {
          "in": "-6",
          "out": "10^-6 = 1/1000000\nSI 词头：µ",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "10^n,\\qquad 10^{-n} = \\frac{1}{10^n},\\quad -30 \\le n \\le 30",
          "caption": "10 的整数幂与 SI 词头对应区间"
        }
      ],
      "aka": ["10 的幂", "数量级词头", "SI 词头", "国际单位制前缀", "Powers of 10", "SI prefixes", "Metric prefixes"]
    },
    "en": {
      "what": "Powers of 10 & SI Prefixes computes the exact value of $10^n$ for an integer exponent $n$ and looks up the corresponding SI metric prefix from $10^{-30}$ (quecto) to $10^{30}$ (quetta).",
      "principle": "For integer $n \\in [-30, 30]$, `BigInt` computes $10^{|n|}$, formatting non-negative exponents as integers and negative exponents as `1/10^|n|`. It looks up the 21 multiples-of-3 SI prefix symbols (`Q, R, Y, Z, E, P, T, G, M, k` and `m, µ, n, p, f, a, z, y, r, q`); English scale names are not currently emitted.",
      "usage": "No parameters. Enter an integer exponent $n$ between `-30` and `30`.\n\n```text\nInput: 6  -> 10^6 = 1000000 / SI 词头：M\nInput: -6 -> 10^-6 = 1/1000000 / SI 词头：µ\n```",
      "tips": [
        "Provide the exponent $n$ (such as `6` or `-6`), not the expanded power `1000000`.",
        "Non-multiples of 3 (`da, h, d, c`) are omitted from the prefix table and report out-of-table."
      ],
      "examples": [
        {
          "in": "6",
          "out": "10^6 = 1000000\nSI 词头：M",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        },
        {
          "in": "-6",
          "out": "10^-6 = 1/1000000\nSI 词头：µ",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "10^n,\\qquad 10^{-n} = \\frac{1}{10^n},\\quad -30 \\le n \\le 30",
          "caption": "Exact integer and reciprocal powers of 10"
        }
      ],
      "aka": ["Powers of 10", "SI prefixes", "Metric prefixes", "Order of magnitude", "Scientific prefixes", "Quetta quecto table"]
    }
  },
  "num-greek": {
    "zh": {
      "what": "希腊字母记数（Ionian / Milesian Numerals，爱奥尼亚记数法）起源于公元前 6 世纪的小亚细亚米利都，是古典与拜占庭时期最主要的希腊数字系统，使用 24 个标准希腊字母加 3 个古字母（digamma/stigma、koppa、sampi）共 27 个符号表示 `1..999`。",
      "principle": "按十进制每位分配独立字母组：个位 `α..θ`（1..9，其中 6 用 `ϝ`）、十位 `ι..ϟ`（10..90，其中 90 用 `ϟ`）、百位 `ρ..ϡ`（100..900，其中 900 用 `ϡ`），千位 `1000..9000` 在个位字母前加左下角千位符 `͵`（`U+0375`）。支持 `0..9999`（`0` 为 `0`）；解码忽略大小写、空格与右上角数字标符 keraia（`ʹ`/`'`），并兼容 `ϛ`/`στ`（6）、`ϙ`（90）、`ͳ`（900）变体累加校验。",
      "usage": "无参数。编码输入 `0..9999`；解码输入爱奥尼亚希腊数字串（可含 keraia）。\n\n```text\n编码: 2024 -> ͵βκδ\n解码: ͵βκδ -> 2024\n```",
      "tips": [
        "区分「希腊字母记数（Ionian）」与「希腊字母序号（α=1..ω=24）」：后者是按字母表顺序编号 `1..24`，而 Ionian 中 `ι=10`、`ρ=100`。",
        "古字母 `ϝ/ϛ`（6）、`ϟ/ϙ`（90）、`ϡ/ͳ`（900）在现代字体中形态各异，解码器对常见 Unicode 码位变体均做了兼容。"
      ],
      "examples": [
        {
          "in": "2024",
          "out": "͵βκδ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "͵βκδ",
          "out": "2024",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = 1000d_3 + 100d_2 + 10d_1 + d_0,\\quad 1 \\le N \\le 9999",
          "caption": "27 字母三组加千位前缀 `͵` 构成 1..9999"
        }
      ],
      "aka": ["希腊字母记数", "爱奥尼亚数字", "米利都数字", "Greek numerals", "Ionian numerals", "Milesian numerals", "Numération grecque"]
    },
    "en": {
      "what": "Ionian (Milesian) Greek numerals originated in 6th-century BCE Miletus and became the standard Greek alphabetic numeral system, pairing the 24 classical letters with 3 archaic letters (digamma/stigma, koppa, sampi) for `1..999`.",
      "principle": "Units `1..9` map to `α..θ` (`6 = ϝ`), tens `10..90` to `ι..ϟ`, and hundreds `100..900` to `ρ..ϡ`; thousands `1000..9000` prepend the left-subscripts `͵` (`U+0375`) before a unit letter. Encoding covers `0..9999`. Decoding strips spaces, case, and keraia (`ʹ`/`'`), and accepts archaic variants `ϛ`/`στ` (`6`), `ϙ` (`90`), and `ͳ` (`900`).",
      "usage": "No parameters. Encode integers `0..9999`, or decode Ionian Greek numeral strings.\n\n```text\nEncode: 2024 -> ͵βκδ\nDecode: ͵βκδ -> 2024\n```",
      "tips": [
        "Do not confuse Ionian numerals (`ι=10`, `ρ=100`) with simple Greek alphabet rank (`α=1..ω=24`).",
        "Archaic forms `ϝ/ϛ/στ` (6), `ϟ/ϙ` (90), and `ϡ/ͳ` (900) are all recognized during decoding."
      ],
      "examples": [
        {
          "in": "2024",
          "out": "͵βκδ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "͵βκδ",
          "out": "2024",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = 1000d_3 + 100d_2 + 10d_1 + d_0,\\quad 1 \\le N \\le 9999",
          "caption": "27-symbol decimal decomposition with `͵` thousands prefix"
        }
      ],
      "aka": ["Greek numerals", "Ionian numerals", "Milesian numerals", "Greek alphabetic numbers", "Numération grecque", "Keraia numerals"]
    }
  },
  "num-hebrew": {
    "zh": {
      "what": "希伯来字母记数（Hebrew Numerals / Gematria 记数）以 22 个希伯来字母按 1–9、10–90、100–400 赋值的累加记数法，传统用于犹太历纪年、经文章节编号与密码文献中的等值替换（Gematria）。",
      "principle": "支持 `0..9999`：`1..9` 为 `א..ט`，`10..90` 为 `י..צ`，`100..400` 为 `ק..ת`（`500..900` 由 `ת=400` 贪心叠加如 `תש=700`）。为避讳上帝圣名缩写 `יה`（15）与 `יו`（16），按传统分别写作 `טו`（9+6）和 `טז`（9+7）。千位后接 geresh `׳`，多位序列倒数第二与末字母间插 gershayim `״`。解码忽略标点与空格并识别词尾形字母（`ך/ם/ן/ף/ץ`）。",
      "usage": "无参数。编码输入 `0..9999` 整数；解码输入希伯来数字串（带或不带 `׳`/`״` 均可）。\n\n```text\n编码: 5784 -> ה׳תשפ״ד\n解码: תרי״ג -> 613\n```",
      "tips": [
        "15 与 16 的特殊拼写 `טו`/`טז` 是识别希伯来正规年份与编号的重要特征。",
        "遇到 `500..900` 的五个词尾字母 `ךםןףץ` 在不同 gematria 体系中有 20..90 与 500..900 两种口径，本解码器采用标准值 20/40/50/80/90。"
      ],
      "examples": [
        {
          "in": "5784",
          "out": "ה׳תשפ״ד",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "תרי״ג",
          "out": "613",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "15 \\mapsto 9 + 6,\\qquad 16 \\mapsto 9 + 7",
          "caption": "希伯来记数中 15 与 16 的避讳加法规则"
        }
      ],
      "aka": ["希伯来数字", "希伯来字母记数", "Gematria 记数", "犹太历数字", "Hebrew numerals", "Hebrew gematria", "Numération hébraïque"]
    },
    "en": {
      "what": "Hebrew numerals assign additive values (`1..9`, `10..90`, `100..400`) to the 22 letters of the Hebrew alphabet, widely used for Hebrew calendar years, textual numbering, and Gematria.",
      "principle": "Covers `0..9999`: `א..ט` (`1..9`), `י..צ` (`10..90`), and `ק..ת` (`100..400`, repeating `ת` for `500..900`). To avoid writing abbreviations of the divine name (`יה=15`, `יו=16`), `15` and `16` are encoded as `טו` (`9+6`) and `טז` (`9+7`). Thousands take geresh `׳`, and multi-letter tails insert gershayim `״` before the final letter. Decoding also accepts final letters `ך/ם/ן/ף/ץ` with standard values `20/40/50/80/90`.",
      "usage": "No parameters. Encode integers `0..9999`, or decode Hebrew numeral strings (with or without `׳`/`״`).\n\n```text\nEncode: 5784 -> ה׳תשפ״ד\nDecode: תרי״ג -> 613\n```",
      "tips": [
        "Watch for `טו` (15) and `טז` (16), which deviate from pure tens+units decomposition.",
        "Final letter forms `ך/ם/ן/ף/ץ` decode as `20/40/50/80/90` rather than `500..900`."
      ],
      "examples": [
        {
          "in": "5784",
          "out": "ה׳תשפ״ד",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "תרי״ג",
          "out": "613",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "15 \\mapsto 9 + 6,\\qquad 16 \\mapsto 9 + 7",
          "caption": "Traditional additive substitution for 15 and 16"
        }
      ],
      "aka": ["Hebrew numerals", "Hebrew gematria", "Gematria numbers", "Gershayim numerals", "Numération hébraïque", "Jewish calendar numerals"]
    }
  },
  "num-unicodedigits": {
    "zh": {
      "what": "Unicode 各文字十进制数字（Unicode Decimal Digits）集中转换 Unicode 标准中十进制数字连续排列（`Nd` 类别，0 到 9 连续 10 个码位）的 30 种文字数字系统，涵盖南亚、东南亚、东亚全角及数学粗体/双线体。",
      "principle": "内置 30 个文字区块起始码位（如天城文 `devanagari` `U+0966`、泰文 `thai` `U+0E50`、藏文 `tibetan` `U+0F20`、全角 `fullwidth` `U+FF10`、数学粗体 `mathBold` `U+1D7CE` 等）。编码把 ASCII `0..9` 偏移到 `start + d`，非数字原样保留；解码按当前选定 `script` 把 `start..start+9` 还原为 `0..9`，若遇到属于其他 29 种文字的数字字符会显式报错提醒切换文字。",
      "usage": "参数：`script`（默认 `devanagari`，可选 30 种文字之一）。编码输入含 ASCII 数字的文本；解码输入对应文字的数字串。\n\n```text\nscript=devanagari: 2026 -> २०२६\nscript=thai:       2026 -> ๒๐๒๖ / ๒๐๒๖ -> 2026\n```",
      "tips": [
        "仅收录连续 10 码位的十进制文字；阿拉伯-印地文（U+0660/U+06F0）等未列在当前 30 项下拉表中，且如泰米尔、汉语等传统非十进制记数字符不在此列。",
        "如果解码报「属于其他文字的数字」，根据报错提示切换 `script` 即可。"
      ],
      "examples": [
        {
          "in": "2026",
          "param": "script=devanagari",
          "out": "२०२६",
          "run": { "dir": "encode", "params": { "script": "devanagari" }, "match": "exact" }
        },
        {
          "in": "๒๐๒๖",
          "param": "script=thai",
          "out": "2026",
          "run": { "dir": "decode", "params": { "script": "thai" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(d) = \\mathrm{base}_{\\text{script}} + d,\\quad d \\in \\{0,1,\\dots,9\\}",
          "caption": "30 种 Unicode 十进制数字区块的通用码位偏移"
        }
      ],
      "aka": ["Unicode 十进制数字", "多文字数字转换", "天城文数字", "泰文数字", "全角数字", "Unicode decimal digits", "Multi-script digits"]
    },
    "en": {
      "what": "Unicode Decimal Digits converts ASCII digits `0..9` to and from 30 contiguous base-10 Unicode numeral blocks (`Nd` and styled mathematical blocks), including Devanagari, Thai, Tibetan, Myanmar, Khmer, Fullwidth, and Mathematical Bold/Double-Struck.",
      "principle": "Each of the 30 `script` presets defines a base code point (`devanagari` `U+0966`, `thai` `U+0E50`, `fullwidth` `U+FF10`, `mathBold` `U+1D7CE`, etc.). Encoding maps `0..9` to `base + d` while passing non-digits through; decoding recovers `0..9` for the selected `script` and throws if a digit from any of the other 29 scripts is encountered.",
      "usage": "Parameter: `script` (default `devanagari`, 30 options). Encode ASCII digits or decode digits in the chosen script.\n\n```text\nscript=devanagari: 2026 -> २०२६\nscript=thai:       2026 -> ๒๐๒๖ / ๒๐๒๖ -> 2026\n```",
      "tips": [
        "Only 30 contiguous 10-digit Unicode blocks are listed; Arabic-Indic (`U+0660`) is not in this selector.",
        "If decoding reports that a character belongs to another script, switch `script` accordingly."
      ],
      "examples": [
        {
          "in": "2026",
          "param": "script=devanagari",
          "out": "२०२६",
          "run": { "dir": "encode", "params": { "script": "devanagari" }, "match": "exact" }
        },
        {
          "in": "๒๐๒๖",
          "param": "script=thai",
          "out": "2026",
          "run": { "dir": "decode", "params": { "script": "thai" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}(d) = \\mathrm{base}_{\\text{script}} + d,\\quad d \\in \\{0,1,\\dots,9\\}",
          "caption": "Contiguous base-10 Unicode block mapping"
        }
      ],
      "aka": ["Unicode decimal digits", "Multi-script digits", "Devanagari digits", "Thai numerals", "Fullwidth digits", "Math bold digits"]
    }
  },
  "d3-magicsquare": {
    "zh": {
      "what": "幻方（Magic Square / Carré Magique）是将 $1$ 到 $n^2$ 填入 $n \\times n$ 方阵，使每行、每列及两条主对角线之和均相等（等于幻和 $M = \\frac{n(n^2+1)}{2}$）的古典组合构造。",
      "principle": "支持 `3..12` 阶标准幻方生成与校验：奇数阶采用 Siamese（楼梯）法；4 的倍数阶（双偶数）采用四角及中心 $k \\times k$ 块补数反转 $n^2+1-x$；其余偶数阶（单偶数 $n=4k+2$）采用 Strachey 四象限拼合与列交换法。生成后内部会做一次幻和校验；校验模式检查 $n \\times n$ 整数矩阵的每行、每列与双对角线是否均等于 $M$（注：仅校验和，未单独强制检验元素为 `1..n²` 不重复）。",
      "usage": "参数：`mode`（默认 `auto`，可选 `auto`/`generate`/`verify`），`n`（阶数 `3..12`，生成模式可填参数或直接写在输入）。校验时输入 $n$ 行空格分隔整数。\n\n```text\n生成: mode=generate, n=3 -> 3 阶幻方（幻和 15）\n校验: mode=verify, 输入 8 1 6 / 3 5 7 / 4 9 2 -> 是幻方：n=3，幻和=15\n```",
      "tips": [
        "校验模式只核对各行、各列与主副对角线之和等于 $n(n^2+1)/2$，若输入含重复数字但行/列/对角线和恰好相等也会判定通过。",
        "标准 3 阶幻方的幻和恒为 15，中心格恒为 5。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=generate, n=3",
          "out": "3 阶幻方（幻和 15）：\n8\t1\t6\n3\t5\t7\n4\t9\t2",
          "run": { "dir": "run", "params": { "mode": "generate", "n": "3" }, "match": "exact" }
        },
        {
          "in": "8 1 6\n3 5 7\n4 9 2",
          "param": "mode=verify",
          "out": "是幻方：n=3，幻和=15",
          "run": { "dir": "run", "params": { "mode": "verify" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "M = \\frac{n(n^2 + 1)}{2}",
          "caption": "n 阶标准 1..n^2 幻方的幻和公式"
        }
      ],
      "aka": ["幻方生成", "幻方校验", "九宫格幻方", "Magic square", "Carré magique", "Siamese method", "Strachey magic square"]
    },
    "en": {
      "what": "A normal magic square (*Carré Magique*) arranges the integers `1..n^2` in an `n × n` grid so every row, column, and both main diagonals sum to the magic constant $M = \\frac{n(n^2+1)}{2}$.",
      "principle": "Supports orders `3..12`. Generation picks the Siamese method for odd $n$, $n^2+1-x$ complement inversion on corner/center blocks for doubly-even $4 \\mid n$, and Strachey's quadrant method for singly-even $n = 4k+2$. Verification checks all row, column, and diagonal sums against $M$ (note: it checks sums only and does not verify distinctness of `1..n^2`).",
      "usage": "Parameters: `mode` (`auto` default, `generate`, `verify`), `n` (`3..12`). Pass `n` for generation or an `n × n` grid for verification.\n\n```text\nGenerate: mode=generate, n=3 -> 3x3 magic square (sum 15)\nVerify:   mode=verify, input 8 1 6 / 3 5 7 / 4 9 2\n```",
      "tips": [
        "Verification checks row/column/diagonal sums equal $n(n^2+1)/2$ without checking uniqueness of entries.",
        "Any normal 3×3 magic square has magic sum 15 and center 5."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=generate, n=3",
          "out": "3 阶幻方（幻和 15）：\n8\t1\t6\n3\t5\t7\n4\t9\t2",
          "run": { "dir": "run", "params": { "mode": "generate", "n": "3" }, "match": "exact" }
        },
        {
          "in": "8 1 6\n3 5 7\n4 9 2",
          "param": "mode=verify",
          "out": "是幻方：n=3，幻和=15",
          "run": { "dir": "run", "params": { "mode": "verify" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "M = \\frac{n(n^2 + 1)}{2}",
          "caption": "Magic constant for an order-n normal magic square"
        }
      ],
      "aka": ["Magic square", "Carré magique", "Magic sum checker", "Siamese method", "Strachey method", "Lo Shu grid"]
    }
  },
  "d3-countdown": {
    "zh": {
      "what": "算术凑数求解器统一覆盖法国《Des chiffres et des lettres》中的「Le Compte Est Bon」、经典「24 点」、允许分数的「Mathador」、纸牌游戏「Krypto」以及 4 数凑 `1..10` 的「All Ten」。",
      "principle": "基于 `BigInt` 精确有理数（分子分母约分，杜绝浮点误差）进行递归合并搜索：给定 `1..6` 个非负整数（`0..10^6`），每次任选两数做 `+ - * /`（保留非对称的 `a-b/b-a` 与 `a/b, b/a`），直到合成目标值。`mathador` 模式或 `frac=oui` 允许中间步骤出现分数（如经典 24 点 `3,3,8,8`）；默认 `frac=non` 只保留整除中间值。搜索受 `budget` 节点预算保护（默认 `300000`，最高 `2000000`），超限报错。",
      "usage": "参数：`mode`（`countdown` 默认 / `24` / `mathador` / `krypto` / `allten`）、`target`（目标整数，默认 `24`）、`nums`（可用逗号/空格分隔的数字，留空则读取主输入）、`budget`（默认 `300000`）、`frac`（`non` 默认 / `oui`）。\n\n```text\n24 点(允许分数): 输入 3 3 8 8, mode=24, target=24, frac=oui -> 8 / (3 - (8 / 3)) = 24\nCountdown:       输入 100 6 4 2, mode=countdown, target=608 -> (100 * 6) + (4 * 2) = 608\n```",
      "tips": [
        "经典 `3 3 8 8` 必须开启 `frac=oui` 或切到 `mathador` 模式才能求解，纯整数中间值会判无解。",
        "6 个数字在无解或深层分支时可能超过默认 300,000 节点预算，可适当提高 `budget`（上限 2,000,000）或减少输入个数。"
      ],
      "examples": [
        {
          "in": "3 3 8 8",
          "param": "mode=24, target=24, frac=oui",
          "out": "3,3,8,8 → 24：8 / (3 - (8 / 3)) = 24\n（搜索 1394 节点，允许分数）",
          "run": { "dir": "run", "params": { "mode": "24", "target": "24", "frac": "oui" }, "match": "exact" }
        },
        {
          "in": "100 6 4 2",
          "param": "mode=countdown, target=608, frac=non",
          "out": "100,6,4,2 → 608：(100 * 6) + (4 * 2) = 608\n（搜索 268 节点，整数中间值）",
          "run": { "dir": "run", "params": { "mode": "countdown", "target": "608", "frac": "non" }, "match": "exact" }
        }
      ],
      "aka": ["24 点求解", "数字凑目标", "Le Compte Est Bon", "Mathador 求解", "Krypto 求解", "All Ten solver", "Countdown numbers solver"]
    },
    "en": {
      "what": "This arithmetic target solver covers *Le Compte Est Bon* (French Countdown numbers), Game of 24, Mathador, Krypto, and All Ten (`1..10` from four numbers).",
      "principle": "It searches pairwise combinations of `1..6` non-negative integers (`0..10^6`) using exact `BigInt` rationals (`+`, `-`, `*`, `/`) with zero floating-point rounding error. Fractional intermediates are allowed when `mode=mathador` or `frac=oui`, and disallowed otherwise. `allten` expects 4 numbers and solves targets `1..10`. Search stops cleanly if the node `budget` (default `300000`, cap `2e6`) is exceeded.",
      "usage": "Parameters: `mode` (`countdown` default, `24`, `mathador`, `krypto`, `allten`), `target` (default `24`), `nums` (optional override), `budget` (default `300000`), `frac` (`non` default, `oui`).\n\n```text\n24 Game (fractions): 3 3 8 8, mode=24, target=24, frac=oui -> 8 / (3 - (8 / 3)) = 24\nCountdown:           100 6 4 2, mode=countdown, target=608  -> (100 * 6) + (4 * 2) = 608\n```",
      "tips": [
        "Classic `3 3 8 8 = 24` requires `frac=oui` (or `mode=mathador`) because `8/3` is fractional.",
        "With 6 numbers, hard targets may exceed the default `300000` node budget; raise `budget` up to `2000000` if needed."
      ],
      "examples": [
        {
          "in": "3 3 8 8",
          "param": "mode=24, target=24, frac=oui",
          "out": "3,3,8,8 → 24：8 / (3 - (8 / 3)) = 24\n（搜索 1394 节点，允许分数）",
          "run": { "dir": "run", "params": { "mode": "24", "target": "24", "frac": "oui" }, "match": "exact" }
        },
        {
          "in": "100 6 4 2",
          "param": "mode=countdown, target=608, frac=non",
          "out": "100,6,4,2 → 608：(100 * 6) + (4 * 2) = 608\n（搜索 268 节点，整数中间值）",
          "run": { "dir": "run", "params": { "mode": "countdown", "target": "608", "frac": "non" }, "match": "exact" }
        }
      ],
      "aka": ["24 Game solver", "Le Compte Est Bon", "Countdown numbers solver", "Mathador solver", "Krypto solver", "All Ten solver"]
    }
  },
  "d3-sudoku-n": {
    "zh": {
      "what": "广义尺寸数独求解与校验器（Generalized Sudoku / Hexadoku / Wordoku）支持标准矩形宫数独的多阶变体：`4×4`（`2×2` 宫）、`6×6`（`2×3` 宫）、`8×8`（`2×4` 宫）、`9×9`（`3×3` 宫）、`10×10`（`2×5` 宫）、`12×12`（`3×4` 宫）、`16×16` Hexadoku（`4×4` 宫）以及字母 Wordoku。",
      "principle": "先按行数判断阶数 $n$ 与标准矩形宫高宽；若不含数字（忽略 `0`）且含字母，自动切换字母字符集 `A..P`（Wordoku 模式），否则使用 `1..9, A..G`。空格用 `.`、`_` 或 `?` 表示（注意：`10×10` 盘面中字符 `0` 代表数字 `10`，不可兼作空格）。无空格时仅校验行/列/宫合法性；有空格时用最小剩余候选启发式（MRV）回溯求解，搜索节点上限 `3×10^6`。",
      "usage": "无参数。每行输入一行盘面，可用空格或逗号分隔。\n\n```text\n4x4 示例:\n1234\n3412\n2143\n432.\n```",
      "tips": [
        "在 `10×10` 数独中，`0` 被解释为符号 `10`，因此空白格务必使用 `.` 或 `_`。",
        "本工具仅处理规则矩形宫数独，不支持不规则锯齿宫（Jigsaw/Chaos Sudoku）。"
      ],
      "examples": [
        {
          "in": "1234\n3412\n2143\n432.",
          "out": "解（2 节点）：\n1234\n3412\n2143\n4321",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["广义数独", "16×16 数独", "Hexadoku 求解", "Wordoku 字母数独", "8×8 数独", "Generalized Sudoku", "Sudoku 16x16"]
    },
    "en": {
      "what": "Generalized Sudoku / Hexadoku / Wordoku solves and validates standard rectangular-box Sudoku grids of order `4` (`2×2`), `6` (`2×3`), `8` (`2×4`), `9` (`3×3`), `10` (`2×5`), `12` (`3×4`), and `16` (`4×4`), as well as letter Wordoku.",
      "principle": "Grid size $n$ is inferred from the number of rows. Letter-only grids select `A..P` (Wordoku); numeric grids use `1..9, A..G` (with `0` representing `10` on `10×10` grids). Blanks use `.`, `_`, or `?`. Complete grids are verified for row/column/box uniqueness; incomplete grids are solved via MRV backtracking capped at `3e6` nodes.",
      "usage": "No parameters. Enter `n` rows of `n` symbols (`.` or `_` for blanks).\n\n```text\n4x4 example:\n1234\n3412\n2143\n432.\n```",
      "tips": [
        "On `10×10` grids, `0` represents `10`, so always use `.` or `_` for empty cells.",
        "Only regular rectangular boxes are supported; irregular jigsaw/chaos regions are not handled."
      ],
      "examples": [
        {
          "in": "1234\n3412\n2143\n432.",
          "out": "解（2 节点）：\n1234\n3412\n2143\n4321",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Generalized Sudoku", "Hexadoku solver", "Wordoku solver", "Sudoku 16x16", "Sudoku 8x8", "Sudoku 10x10"]
    }
  },
  "d3-calcspell": {
    "zh": {
      "what": "计算器文字（Calculator Spelling）汇集两类数字拼字法：`BEGHILOS` 利用 1970–80 年代七段数码管计算器**倒置 180°** 观察时的形似性（如 `376006 -> GOOGLE`）；`TI-30` 则是网络动画 *It's Time For The*（ITFT）衍生出的 0–9 全字母不倒置映射（灵感来自 Texas Instruments 1976 年款 TI-30 计算器）。",
      "principle": "支持两套字表：`beghilos` 仅映射 `B/E/G/H/I/L/O/S/Z`（及小写 `b->9`）为 `8/3/6/4/1/7/0/5/2`，编码后把整串**倒序**模拟倒拿计算器阅读（`GOOGLE -> 376006`），解码先倒序再还原字母；`ti30` 采用 TI-30 计算器全字母数字表（`A4, B8, C2, D0...`，不倒序），因多对一映射存在碰撞，解码按位列出所有可能字母候选。",
      "usage": "参数：`table`（`beghilos` 默认 / `ti30`）、`dir`（`encode` 默认 / `decode`）。输入连续字母或数字（空白将被去除）。\n\n```text\nbeghilos 编码: GOOGLE -> 376006\nbeghilos 解码: 376006 -> GOOGLE\n```",
      "tips": [
        "`beghilos` 编码会整串反转且只接受 `BEGHILOSZ` 与小写 `b`，输入 `A` 或 `T` 等字母会报错；此时可切换 `ti30`。",
        "大小写敏感点：`beghilos` 中大写 `B->8`、小写 `b->9`，其余支持字母大小写同码。"
      ],
      "examples": [
        {
          "in": "GOOGLE",
          "param": "table=beghilos, dir=encode",
          "out": "376006",
          "run": { "dir": "run", "params": { "table": "beghilos", "dir": "encode" }, "match": "exact" }
        },
        {
          "in": "376006",
          "param": "table=beghilos, dir=decode",
          "out": "GOOGLE",
          "run": { "dir": "run", "params": { "table": "beghilos", "dir": "decode" }, "match": "exact" }
        }
      ],
      "aka": ["计算器文字", "BEGHILOS 编码", "TI-30 字母数字", "七段倒置拼词", "Calculator spelling", "BEGHILOS", "Ecriture calculette"]
    },
    "en": {
      "what": "Calculator spelling covers two distinct systems: `BEGHILOS`, which reads 7-segment digits upside down (180° rotated, e.g. `376006 -> GOOGLE`), and `TI-30`, a non-reversed all-letter `0–9` cipher derived from the Texas Instruments TI-30 (1976)-inspired character in *It's Time For The* (ITFT).",
      "principle": "`beghilos` maps `B, E, G, H, I, L, O, S, Z` (and lowercase `b -> 9`) to `8, 3, 6, 4, 1, 7, 0, 5, 2`, then **reverses** the string for upside-down reading (`decode` reverses back). `ti30` maps all `A..Z` letters without reversal using a many-to-one table (`A=4, B=8, C=2...`), so `decode` lists all matching letter candidates per digit.",
      "usage": "Parameters: `table` (`beghilos` default, `ti30`), `dir` (`encode` default, `decode`). Whitespace is stripped.\n\n```text\nbeghilos encode: GOOGLE -> 376006\nbeghilos decode: 376006 -> GOOGLE\n```",
      "tips": [
        "`beghilos` only accepts `BEGHILOSZ` (plus lowercase `b -> 9`); switch to `ti30` for full `A..Z`.",
        "`ti30` encoding is lossy because several letters share the same digit."
      ],
      "examples": [
        {
          "in": "GOOGLE",
          "param": "table=beghilos, dir=encode",
          "out": "376006",
          "run": { "dir": "run", "params": { "table": "beghilos", "dir": "encode" }, "match": "exact" }
        },
        {
          "in": "376006",
          "param": "table=beghilos, dir=decode",
          "out": "GOOGLE",
          "run": { "dir": "run", "params": { "table": "beghilos", "dir": "decode" }, "match": "exact" }
        }
      ],
      "aka": ["Calculator spelling", "BEGHILOS", "TI-30 calculator cipher", "Upside-down calculator text", "Ecriture calculette", "7-segment spelling"]
    }
  },
  "d3-constants": {
    "zh": {
      "what": "常见数学常数高精度展开与小数串检索，支持圆周率 $\\pi$、$\\tau = 2\\pi$、自然常数 $e$ 与黄金分割 $\\varphi = \\frac{1+\\sqrt{5}}{2}$，最高精确计算小数点后 `500` 位并定位数字子串首次出现的位置。",
      "principle": "全程采用 `BigInt` 定点运算并附加 12 位保护位以避免截断误差：$\\pi$ 使用 Machin 公式（收敛快且无浮点精度损失），$\\tau$ 直接取 $2\\pi$，$e$ 使用泰勒级数 $\\sum 1/k!$ 截断求和，$\\varphi$ 使用整数牛顿迭代开方求 $\\lfloor (\\sqrt{5\\cdot 10^{2N}} + 10^N)/2 \\rfloor$。若提供搜索数字串，则在小数点后第 1 位起检索首次匹配位置。",
      "usage": "参数：`constant`（`pi` 默认 / `tau` / `e` / `phi`）、`digits`（`1..500`，默认 `50`）、`search`（待查找数字串，可空，也可放主输入）。\n\n```text\nconstant=pi, digits=30, search=14159 -> 输出 π 前 30 位小数并提示「小数点后第 1 位起」\n```",
      "tips": [
        "搜索位置按小数点后第 1 位起算（如 $\\pi = 3.14159\\dots$ 中 `14159` 位于第 1 位，不含整数部分 `3`）。",
        "位数被夹紧在 `1..500` 之间，若需在几百万位中搜索常见生日串需使用专门外部 Pi 数据库。"
      ],
      "examples": [
        {
          "in": "",
          "param": "constant=pi, digits=30, search=14159",
          "out": "π = 3.141592653589793238462643383279\n（30 位小数）\n搜索「14159」：小数点后第 1 位起",
          "run": { "dir": "run", "params": { "constant": "pi", "digits": "30", "search": "14159" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\frac{\\pi}{4} = 4\\arctan\\frac{1}{5} - \\arctan\\frac{1}{239},\\qquad \\varphi = \\frac{1+\\sqrt{5}}{2}",
          "caption": "Machin 公式与黄金分割常数定义"
        }
      ],
      "aka": ["常数小数", "圆周率小数查询", "Pi 小数搜索", "自然常数 e", "黄金分割 Phi", "Pi digits", "Mathematical constants"]
    },
    "en": {
      "what": "Computes arbitrary-precision decimal expansions (up to 500 digits) of $\\pi$, $\\tau = 2\\pi$, $e$, and the golden ratio $\\varphi = \\frac{1+\\sqrt{5}}{2}$, and searches for digit substrings after the decimal point.",
      "principle": "Uses fixed-point `BigInt` arithmetic with 12 guard digits: Machin's arctangent formula for $\\pi$ (and $2\\pi$ for $\\tau$), Taylor series $\\sum 1/k!$ for $e$, and integer Newton square root for $\\varphi$. Any non-digit characters in `search` are stripped before finding the 1-based offset in the fractional digits.",
      "usage": "Parameters: `constant` (`pi` default, `tau`, `e`, `phi`), `digits` (`1..500`, default `50`), `search` (optional digit string, or supply in input).\n\n```text\nconstant=pi, digits=30, search=14159 -> 30 decimals + match at position 1\n```",
      "tips": [
        "Substring positions are 1-based in the fractional part only (the leading integer digit is excluded).",
        "`digits` is clamped to `1..500`."
      ],
      "examples": [
        {
          "in": "",
          "param": "constant=pi, digits=30, search=14159",
          "out": "π = 3.141592653589793238462643383279\n（30 位小数）\n搜索「14159」：小数点后第 1 位起",
          "run": { "dir": "run", "params": { "constant": "pi", "digits": "30", "search": "14159" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\frac{\\pi}{4} = 4\\arctan\\frac{1}{5} - \\arctan\\frac{1}{239},\\qquad \\varphi = \\frac{1+\\sqrt{5}}{2}",
          "caption": "Machin's formula for pi and exact golden ratio"
        }
      ],
      "aka": ["Pi digits", "Tau decimals", "Euler number e", "Golden ratio phi", "Decimal digit search", "Constants calculator"]
    }
  },
  "d3-birthday": {
    "zh": {
      "what": "生日悖论（Birthday Paradox）概率计算器用于计算在均匀分布的 $d$ 个可能值（默认一年 365 天）中随机抽取 $n$ 个样本时，至少有两个样本发生碰撞（同生日）的概率。",
      "principle": "先求「$n$ 人生日全不相同」的概率连乘 $\\prod_{i=0}^{n-1} \\frac{d-i}{d}$，再取补数 $P = 1 - \\prod_{i=0}^{n-1} \\frac{d-i}{d}$。当 $n > d$ 时由鸽巢原理直接返回 `100%`。允许 $1 \\le n \\le 10000$、$2 \\le d \\le 10^6$，适合估算哈希空间或随机 ID 的碰撞概率（如 23 人同生日概率约 50.73%）。",
      "usage": "参数：`n`（人数/样本数，默认读取主输入或 `23`）、`days`（总天数/桶数，默认 `365`）。\n\n```text\nn=23, days=365 -> 23 人 / 365 天：至少两人生日相同概率 = 50.7297%（约 1/1.97）\n```",
      "tips": [
        "由于使用 IEEE 754 双精度浮点连乘，当 $n$ 远小于 $\\sqrt{d}$ 或非常接近确定碰撞时，输出保留 4 位小数百分比，极小概率可能显示 `0.0000%`。",
        "在密码学中可用于近似估算 $k$-bit 随机标签在约 $2^{k/2}$ 次采样时的碰撞阈值。"
      ],
      "examples": [
        {
          "in": "",
          "param": "n=23, days=365",
          "out": "23 人 / 365 天：至少两人生日相同概率 = 50.7297%（约 1/1.97）",
          "run": { "dir": "run", "params": { "n": "23", "days": "365" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "P(n, d) = 1 - \\prod_{i=0}^{n-1} \\frac{d - i}{d},\\qquad n \\le d",
          "caption": "n 个样本在 d 个等概率槽位中至少发生一次碰撞的概率"
        }
      ],
      "aka": ["生日悖论", "碰撞概率", "生日问题", "Birthday paradox", "Birthday collision probability", "Probabilités d'anniversaire"]
    },
    "en": {
      "what": "The Birthday Paradox calculator computes the collision probability that among $n$ uniformly chosen samples from $d$ possibilities (default `365` days), at least two share the same value.",
      "principle": "Evaluates $P(n, d) = 1 - \\prod_{i=0}^{n-1} \\frac{d-i}{d}$ in floating-point arithmetic (`1 <= n <= 10000`, `2 <= days <= 10^6`), returning `100%` immediately when $n > d$ by the pigeonhole principle.",
      "usage": "Parameters: `n` (number of people/samples, fallback to input), `days` (slot count, default `365`).\n\n```text\nn=23, days=365 -> 50.7297% (approx 1/1.97)\n```",
      "tips": [
        "Results are formatted to 4 decimal percentage places; tiny probabilities near `0` underflow formatting.",
        "Useful as a quick sanity check for birthday attacks, where 50% collision occurs near $\\sqrt{d}$ samples."
      ],
      "examples": [
        {
          "in": "",
          "param": "n=23, days=365",
          "out": "23 人 / 365 天：至少两人生日相同概率 = 50.7297%（约 1/1.97）",
          "run": { "dir": "run", "params": { "n": "23", "days": "365" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "P(n, d) = 1 - \\prod_{i=0}^{n-1} \\frac{d - i}{d},\\qquad n \\le d",
          "caption": "Exact collision probability across d equally likely slots"
        }
      ],
      "aka": ["Birthday paradox", "Birthday problem", "Collision probability", "Probabilités d'anniversaire", "Birthday attack bound", "Hash collision odds"]
    }
  },
  "d3-zodiac": {
    "zh": {
      "what": "星座与生肖查询（Zodiac / Signe Astrologique）根据公历日期 `YYYY-MM-DD` 或四位年份 `YYYY` 对照西方黄道十二星座与传统中国十二生肖及十天干五行。",
      "principle": "西方星座按公历月日（`month * 100 + day`）对照标准黄道 12 区间（如 1/20–2/18 水瓶座、12/22–1/19 摩羯座）；中国生肖按公历年份计算 `(year - 4) mod 12` 对应鼠..猪，同时按 `(year - 4) mod 10` 对应木/火/土/金/水五行（每两年换一行）。仅输入 `YYYY` 时仅输出生肖与五行。",
      "usage": "参数：`date`（`YYYY-MM-DD` 或 `YYYY`，留空读取主输入）。\n\n```text\n输入: 2000-01-25 -> 西方星座：水瓶座（Aquarius） / 中国生肖：金龙（2000）\n```",
      "tips": [
        "中国传统生肖严格以农历立春或正月初一分界，本工具采用 `(year - 4) mod 12` 公历年份近似（例如 `2000-01-25` 尚未到春节仍记作龙年）。",
        "仅做文化与日期字段对照，不涉及占星或命理推算。"
      ],
      "examples": [
        {
          "in": "2000-01-25",
          "out": "西方星座：水瓶座（Aquarius）\n中国生肖：金龙（2000）",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "i_{\\text{zodiac}} = (y - 4) \\bmod 12,\\qquad i_{\\text{elem}} = \\left\\lfloor \\frac{(y - 4) \\bmod 10}{2} \\right\\rfloor",
          "caption": "公历年份对应的生肖地支与天干五行索引"
        }
      ],
      "aka": ["星座查询", "生肖查询", "黄道十二宫", "干支五行", "Western zodiac", "Chinese zodiac", "Signe astrologique"]
    },
    "en": {
      "what": "Zodiac Lookup (*Signe Astrologique*) maps a Gregorian date `YYYY-MM-DD` (or year `YYYY`) to its Western astrological sign and Chinese 12-animal zodiac with Five Elements.",
      "principle": "Western signs are determined by standard Gregorian month-day boundaries (`Aquarius` Jan 20, `Pisces` Feb 19, etc.) when month and day are supplied. The Chinese zodiac and Five Elements (`Wood, Fire, Earth, Metal, Water`) are computed arithmetically from the Gregorian year via `(year - 4) mod 12` and `(year - 4) mod 10`.",
      "usage": "Parameter: `date` (`YYYY-MM-DD` or `YYYY`, falls back to input).\n\n```text\nInput: 2000-01-25 -> Aquarius / Metal Dragon (2000)\n```",
      "tips": [
        "The Chinese zodiac calculation uses the Gregorian year directly rather than lunar New Year or solar Start of Spring boundaries.",
        "Entering only `YYYY` skips the Western sign and outputs the Chinese zodiac and element."
      ],
      "examples": [
        {
          "in": "2000-01-25",
          "out": "西方星座：水瓶座（Aquarius）\n中国生肖：金龙（2000）",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "i_{\\text{zodiac}} = (y - 4) \\bmod 12,\\qquad i_{\\text{elem}} = \\left\\lfloor \\frac{(y - 4) \\bmod 10}{2} \\right\\rfloor",
          "caption": "Gregorian year modulo 12 and modulo 10 zodiac indices"
        }
      ],
      "aka": ["Western zodiac", "Chinese zodiac", "Astrological sign", "Signe astrologique", "Five elements year", "Birth sign lookup"]
    }
  },
  "d3-holecalc": {
    "zh": {
      "what": "计算填空求解器（Calculs à Trous）用于暴力枚举并补全算术等式中的未知问号 `?`，分别支持填充 `0..99` 的整数数字空位与 `+ - * /` 四则运算符空位。",
      "principle": "将等式按单个 `=` 拆为左右两段并把 `× ÷ −` 归一为 `* / -`，统计 `?` 个数：在 `numbers` 模式下允许最多 `3` 个 `?`（逐一枚举 $100^k \\le 10^6$ 组 `0..99` 组合）；在 `operators` 模式下允许最多 `6` 个 `?`（枚举 $4^k \\le 4096$ 组运算符）。每组代入后用递归下降四则解析器（支持括号与负号）求值并在误差 `< 1e-9` 时记录解，总解超过 `2000` 条报错，输出最多显示前 `200` 条。",
      "usage": "参数：`mode`（`numbers` 填 `0..99` 数字，或 `operators` 填 `+ - * /`）。输入必须含恰好一个 `=` 且至少一个 `?`。\n\n```text\noperators: 3 ? 4 = 7   -> 3 + 4 = 7\nnumbers:   12 + ? = 30 -> 12 + 18 = 30\n```",
      "tips": [
        "数字模式仅尝试 `0..99` 的整数，如果真实答案是三位数（如 `100`）或负数会显示无解。",
        "数字模式的 `?` 代表完整独立数字槽位，不支持多位数按单数字位拼接（如 `1? = 15` 会被解析为 `1` 后接语法错误）。"
      ],
      "examples": [
        {
          "in": "3 ? 4 = 7",
          "param": "mode=operators",
          "out": "填空解 1 个：\n3 + 4 = 7",
          "run": { "dir": "run", "params": { "mode": "operators" }, "match": "exact" }
        },
        {
          "in": "12 + ? = 30",
          "param": "mode=numbers",
          "out": "填空解 1 个：\n12 + 18 = 30",
          "run": { "dir": "run", "params": { "mode": "numbers" }, "match": "exact" }
        }
      ],
      "aka": ["计算填空", "算式填数字", "算式填符号", "算术谜题求解", "Calculs à trous", "Missing number puzzle", "Missing operator solver"]
    },
    "en": {
      "what": "Equation Gap Solver (*Calculs à Trous*) exhaustively fills `?` placeholders in an arithmetic equation with either integers `0..99` or binary operators `+ - * /`.",
      "principle": "Splits the input on a single `=` (normalizing `×`, `÷`, `−`). In `numbers` mode, up to `3` `?` slots iterate over $100^k$ combinations of `0..99`; in `operators` mode, up to `6` `?` slots iterate over $4^k$ choices from `{+, -, *, /}`. A recursive-descent parser evaluates both sides (supporting parentheses and unary minus) and matches within `1e-9`. Aborts if solutions exceed `2000` and prints up to `200`.",
      "usage": "Parameter: `mode` (`numbers` default, `operators`). Input must contain one `=` and at least one `?`.\n\n```text\noperators: 3 ? 4 = 7   -> 3 + 4 = 7\nnumbers:   12 + ? = 30 -> 12 + 18 = 30\n```",
      "tips": [
        "`numbers` mode tests only `0..99` per `?` slot and cannot fill individual digits inside a multi-digit literal like `1?`.",
        "If `> 2000` solutions match, constrain the equation further."
      ],
      "examples": [
        {
          "in": "3 ? 4 = 7",
          "param": "mode=operators",
          "out": "填空解 1 个：\n3 + 4 = 7",
          "run": { "dir": "run", "params": { "mode": "operators" }, "match": "exact" }
        },
        {
          "in": "12 + ? = 30",
          "param": "mode=numbers",
          "out": "填空解 1 个：\n12 + 18 = 30",
          "run": { "dir": "run", "params": { "mode": "numbers" }, "match": "exact" }
        }
      ],
      "aka": ["Calculs à trous", "Missing number solver", "Missing operator puzzle", "Equation fill-in", "Arithmetic gap solver", "Fill-in-the-blank math"]
    }
  },
  "d4-base26": {
    "zh": {
      "what": "Base 26 字母计数（Bijective Base-26）是一种无零双射 26 进制记数法：用 `A=1..Z=26` 表示每位数值，因此 `26 -> Z`、`27 -> AA`、`52 -> AZ`，常用于电子表格列号与 CTF 数值编码。",
      "principle": "与普通 0..25 进制不同，双射 26 进制没有数字 `0`。编码对正 `BigInt` 反复执行 `n -= 1`，再取 `n mod 26` 映射到 `A..Z` 并令 `n = floor(n / 26)`；解码仅保留 `A..Z`（忽略大小写），按 `n = n * 26 + (code - 64)` 累加。仅支持正整数（$n \\ge 1$），`0` 或负数会报错。",
      "usage": "无参数。编码输入正整数；解码输入 `A..Z` 字母串（自动去除非字母字符）。\n\n```text\n编码: 27 -> AA\n解码: DCODE -> 1890881\n```",
      "tips": [
        "切勿与「A1Z26 逐字母替换」或普通 0-based `A=0..Z=25` 进制混淆：双射 Base 26 中 `AA=27`，而普通 Base 26 中 `AA` 会与 `A` 冲突。",
        "Excel 列名编码（`A..Z, AA..ZZ, XFD`）正是完全相同的双射 26 进制。"
      ],
      "examples": [
        {
          "in": "27",
          "out": "AA",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "DCODE",
          "out": "1890881",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i 26^i,\\quad d_i \\in \\{1,2,\\dots,26\\}",
          "caption": "无零双射 26 进制展开（A=1..Z=26）"
        }
      ],
      "aka": ["Base 26 字母计数", "双射 26 进制", "Excel 列号进制", "Bijective base-26", "Chiffre base 26", "Base 26 numerals"]
    },
    "en": {
      "what": "Bijective base-26 (*Chiffre Base 26*) is a zero-less positional numeral system using `A=1` through `Z=26` (`26 -> Z`, `27 -> AA`), identical to spreadsheet column naming.",
      "principle": "Encoding requires a positive `BigInt` ($n \\ge 1$) and repeatedly decrements `n` by `1` before taking `n mod 26` to emit `A..Z` and dividing by `26`. Decoding strips non-`A..Z` characters (case-insensitive) and folds $n \\leftarrow 26n + (c - 64)$.",
      "usage": "No parameters. Encode positive integers ($n \\ge 1$) or decode `A..Z` strings.\n\n```text\nEncode: 27 -> AA\nDecode: DCODE -> 1890881\n```",
      "tips": [
        "Do not confuse bijective base-26 (`A=1, AA=27`) with A1Z26 letter-by-letter substitution or zero-based base-26 (`A=0`).",
        "Zero and negative integers are outside the bijective domain and raise an error."
      ],
      "examples": [
        {
          "in": "27",
          "out": "AA",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "DCODE",
          "out": "1890881",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i 26^i,\\quad d_i \\in \\{1,2,\\dots,26\\}",
          "caption": "Bijective base-26 positional expansion (A=1 to Z=26)"
        }
      ],
      "aka": ["Bijective base-26", "Base 26 numerals", "Chiffre base 26", "Excel column numbering", "Zero-less base 26", "Alphabetical base 26"]
    }
  },
  "d4-base37": {
    "zh": {
      "what": "Base 37 编码以 `0-9`（0..9）、`A-Z`（10..35）以及空格 `' '`（36）共 37 个字符为字母表，常用于把含空格的大写短语压缩为单个大整数或反向解出带空格短语。",
      "principle": "标准位置 37 进制：编码支持任意有符号 `BigInt`（保留负号 `-`，`0` 输出 `0`），逐位取 $n \\bmod 37$ 索引 `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ `。解码仅裁剪外围格式空白 `\\r`、`\\n`、`\\t` 并忽略字母大小写，完整保留字母表中的空格 `' '`（包含首尾空格与全空格串），拒绝孤立 `\"-\"` 或表外字符，再逐位按 $n \\leftarrow 37n + v$ 还原。",
      "usage": "无参数。编码输入有符号整数（可带 `-`）；解码输入由 `0-9`、`A-Z`（不区分大小写）和空格 `' '` 构成的 Base 37 字符串（外围换行与制表符会被自动忽略，空格 `' '` 按数值 `36` 完整保留）。\n\n```text\n编码: 12345       -> 90O\n编码: 123456789   -> \"1SWB9 \"（末尾含 1 个空格）\n解码: HELLO WORLD -> 83641218461229490\n```",
      "tips": [
        "字母表第 `36` 位是空格字符 `' '`；解码器仅剥离外围 `\\r`/`\\n`/`\\t`，完整保留首尾与词间空格（例如 `123456789` 编码为 `\"1SWB9 \"` 可无损解码还原，单个空格 `\" \"` 解码为 `36`）。人工复制密文时请注意不要遗漏末尾空格。",
        "与不含空格的 Base 36（仅 `0-9A-Z`）不同，Base 37 可在单个整数内原生承载单词空格；若含空格的字母数字串能解出可读整数或反之，应优先排查 Base 37。"
      ],
      "examples": [
        {
          "in": "12345",
          "out": "90O",
          "desc": "正整数编码为 Base 37",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "123456789",
          "out": "1SWB9 ",
          "desc": "末位余数为 36 时输出尾随空格",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "1SWB9 ",
          "out": "123456789",
          "desc": "解码完整保留尾随空格并无损还原整数",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        },
        {
          "in": "HELLO WORLD",
          "out": "83641218461229490",
          "desc": "含词间空格的大写短语解码为大整数",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\pm\\sum_{i=0}^{k-1} d_i 37^i,\\quad d_i \\in \\{0,1,\\dots,36\\}",
          "caption": "Base 37（0-9, A-Z, 空格=36）位置记数展开"
        }
      ],
      "aka": [
        "Base 37 编码",
        "37 进制",
        "含空格 Base 37",
        "37 进制位置编码",
        "字母数字空格 37 进制",
        "Base 37",
        "Base37",
        "Radix 37",
        "Chiffre base 37",
        "Alphanumeric space base 37"
      ]
    },
    "en": {
      "what": "Base 37 (*Chiffre Base 37*) is a positional base-37 encoding using the 37-character alphabet `0-9` (`0..9`), `A-Z` (`10..35`), and space `' '` (`36`), allowing uppercase phrases with spaces to pack into a single integer.",
      "principle": "Encoding accepts signed `BigInt` values (preserving leading `-`, `0 -> '0'`), repeatedly extracting $n \\bmod 37$ over `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ `. Decoding strips only surrounding formatting whitespace (`\\r`, `\\n`, `\\t`), uppercases letters, preserves all alphabet spaces `' '` (including leading, trailing, and all-space inputs), rejects standalone `\"-\"` or out-of-alphabet characters, and folds each digit $v \\in [0, 36]$ via $n \\leftarrow 37n + v$.",
      "usage": "No parameters. Encode signed integers, or decode strings over `0-9`, `A-Z` (case-insensitive), and space `' '` (surrounding line breaks and tabs are ignored while space `' '` is preserved as digit `36`).\n\n```text\nEncode: 12345       -> 90O\nEncode: 123456789   -> \"1SWB9 \" (trailing space = 36)\nDecode: HELLO WORLD -> 83641218461229490\n```",
      "tips": [
        "Space `' '` is digit `36` in the alphabet; decoding only strips outer `\\r`/`\\n`/`\\t` and preserves leading/trailing spaces losslessly (`123456789 <-> \"1SWB9 \"`, `\" \" -> 36`). Take care not to lose trailing spaces when copying ciphertexts manually.",
        "Unlike Base 36 (`0-9A-Z`), Base 37 accommodates word spaces natively inside a single integer."
      ],
      "examples": [
        {
          "in": "12345",
          "out": "90O",
          "desc": "Encode positive integer to Base 37",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "123456789",
          "out": "1SWB9 ",
          "desc": "Remainder 36 produces a significant trailing space",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "1SWB9 ",
          "out": "123456789",
          "desc": "Decoding preserves trailing space and restores the exact integer",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        },
        {
          "in": "HELLO WORLD",
          "out": "83641218461229490",
          "desc": "Decode spaced uppercase phrase to integer",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\pm\\sum_{i=0}^{k-1} d_i 37^i,\\quad d_i \\in \\{0,1,\\dots,36\\}",
          "caption": "Positional base-37 expansion with space = 36"
        }
      ],
      "aka": [
        "Base 37",
        "Base37",
        "Chiffre base 37",
        "Alphanumeric space base-37",
        "Radix 37",
        "Base 37 converter",
        "Base 37 encoder",
        "Base 37 decoder",
        "Space-included base 37",
        "Positional base 37"
      ]
    }
  },
  "d4-insee": {
    "zh": {
      "what": "INSEE 市镇代码（Code Commune INSEE / Code Officiel Géographique）是法国国家统计与经济研究所（INSEE）为法国本土及海外市镇分配的 5 位官方地理识别码，前两位（海外省为前三位）标识所属省份。",
      "principle": "对输入去空白并转大写，校验是否符合法国 INSEE 5 字符格式正则 `^(\\d{5}|2[AB]\\d{3})$`（专门兼容南/北科西嘉的 `2A`、`2B` 省码），然后截取前 2 位作为省代码输出。本工具仅作格式与省前缀解析，不联网也不内置上万条法国市镇名称库。",
      "usage": "无参数。输入 5 位 INSEE 市镇代码（如巴黎 `75056` 或科西嘉 `2A004`）。\n\n```text\n输入: 75056 -> 代码: 75056 / 省: 75 / 格式: 有效\n```",
      "tips": [
        "INSEE 市镇代码不等同于法国邮政编码（例如巴黎全城有 `75001..75020` 等邮编，而其市镇主 INSEE 代码为 `75056`）。",
        "海外省（971..976）在行政上属 3 位省码，但本工具简单截取前 2 字符（如 `97101` 会显示 `97`），判读海外市镇时注意区分。"
      ],
      "examples": [
        {
          "in": "75056",
          "out": "代码: 75056\n省: 75\n格式: 有效",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["INSEE 市镇代码", "法国市镇编码", "COG 代码", "Code commune INSEE", "INSEE code", "Code officiel géographique"]
    },
    "en": {
      "what": "The INSEE commune code (*Code Officiel Géographique*) is the 5-character official identifier assigned by France's national statistics institute (INSEE) to every French municipality.",
      "principle": "Uppercases and trims the input, validates the 5-character pattern `^(\\d{5}|2[AB]\\d{3})$` (supporting Corsica `2A` and `2B`), and extracts the leading 2-character department code. This offline tool validates syntax only and does not bundle a full commune-name directory.",
      "usage": "No parameters. Enter a 5-character INSEE commune code (e.g., `75056` or `2A004`).\n\n```text\nInput: 75056 -> 代码: 75056 / 省: 75 / 格式: 有效\n```",
      "tips": [
        "INSEE commune codes differ from French postal codes (Paris uses `75056` as its INSEE commune code, vs `75001..75020` for postal codes).",
        "Overseas departments (`971..976`) use 3-digit department prefixes, whereas this checker slices the first 2 characters."
      ],
      "examples": [
        {
          "in": "75056",
          "out": "代码: 75056\n省: 75\n格式: 有效",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["INSEE commune code", "Code commune INSEE", "Code officiel géographique", "French municipality code", "INSEE validator", "COG France"]
    }
  },
  "d4-parsons": {
    "zh": {
      "what": "Parsons 旋律轮廓码（Parsons Code for Melodic Contours）由 Denys Parsons 于 1975 年在《The Directory of Tunes and Musical Themes》中提出，仅用音高相对升降趋势表示旋律轮廓，便于跨调检索曲调。",
      "principle": "将逗号/空格/换行分隔的音名（格式 `[A-G][#b♯♭]?[八度]?`，未写八度时视为同一八度 `0`）转为半音绝对值 $r = 12 \\cdot \\text{oct} + \\text{pc}$。首音输出基准符 `*`，随后逐音与前音比较：升高输出 `U`（Up）、降低输出 `D`（Down）、相同输出 `R`（Repeat）。",
      "usage": "无参数。输入空格或逗号分隔的音名序列（建议带八度编号如 `C4 D4 E4 C4`）。\n\n```text\n输入: C4 D4 E4 C4 -> *UUD\n```",
      "tips": [
        "跨八度旋律务必写出八度数字（如 `G4 C5` 为上行 `U`；若省略八度写成 `G C` 会因同八度 `G=7 > C=0` 被判为下行 `D`）。",
        "Parsons 码属于有损轮廓编码（丢失精确音程与节奏），只能单向提取不能唯一还原原谱。"
      ],
      "examples": [
        {
          "in": "C4 D4 E4 C4",
          "out": "*UUD",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Parsons 旋律码", "旋律轮廓码", "音乐轮廓编码", "Parsons code", "Melodic contour code", "Code Parsons"]
    },
    "en": {
      "what": "The Parsons code for melodic contours was introduced by Denys Parsons in 1975 (*The Directory of Tunes and Musical Themes*) to index melodies by pitch direction alone, independent of key or rhythm.",
      "principle": "Parses delimited note tokens (`[A-G][#b♯♭]?[octave]?`, defaulting octave to `0`) into MIDI-like semitone ranks $12\\cdot\\text{oct} + \\text{pc}$. Starts with `*` for the first note, then appends `U` (up), `D` (down), or `R` (repeat) for each consecutive interval.",
      "usage": "No parameters. Enter space- or comma-separated note names (include octave numbers such as `C4 D4 E4 C4` for cross-octave jumps).\n\n```text\nInput: C4 D4 E4 C4 -> *UUD\n```",
      "tips": [
        "Always include octave digits when crossing B–C boundaries (`G4 C5` is `U`, whereas `G C` treats both in octave 0 and yields `D`).",
        "Because exact intervals and durations are discarded, Parsons code is one-way."
      ],
      "examples": [
        {
          "in": "C4 D4 E4 C4",
          "out": "*UUD",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Parsons code", "Melodic contour code", "Code Parsons", "Up-down-repeat notation", "Music contour index", "Denys Parsons notation"]
    }
  },
  "d4-postal-fr": {
    "zh": {
      "what": "法国邮政编码（Code Postal Français）由法国邮政（La Poste）自 1964 年启用（现行 5 位格式于 1972 年定型），前两位（海外省/领地前三位）标识行政省份或海外领地。",
      "principle": "校验输入是否为 5 位纯数字 `^\\d{5}$`：若前两位为 `97` 或 `98` 则输出 3 位海外省/领地代码（如留尼汪 `974`）并标注「海外省/领地」；若前两位为 `20` 则标注「科西嘉」；其余输出前 2 位省代码并标注「本土」。本工具不提供市镇名称反查。",
      "usage": "无参数。输入 5 位法国数字邮编。\n\n```text\n输入: 97400 -> 邮编: 97400 / 省/领地代码: 974 / 类型: 海外省/领地\n```",
      "tips": [
        "法国本土科西嘉虽在行政 INSEE 代码上拆分为 `2A`/`2B`，但邮编仍沿用 `20000..20620` 前缀 `20`。",
        "摩纳哥（`98000`）与法军邮编（`00xxx`）也会通过 5 位数字格式检验并按前两位/三位规则归类。"
      ],
      "examples": [
        {
          "in": "97400",
          "out": "邮编: 97400\n省/领地代码: 974\n类型: 海外省/领地",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["法国邮编", "法国邮政编码", "法国省邮编校验", "French postal code", "Code postal France", "La Poste ZIP"]
    },
    "en": {
      "what": "French postal codes (*Code Postal*, introduced in 1964 and standardized to 5 digits in 1972) encode the French department or overseas territory in their leading 2 or 3 digits.",
      "principle": "Validates a 5-digit string `^\\d{5}$`. Prefixes `97` and `98` report a 3-digit overseas department/territory code (`海外省/领地`), `20` reports Corsica (`科西嘉`), and all others report the 2-digit metropolitan department code (`本土`). Does not look up individual town names.",
      "usage": "No parameters. Enter a 5-digit French postal code.\n\n```text\nInput: 97400 -> 邮编: 97400 / 省/领地代码: 974 / 类型: 海外省/领地\n```",
      "tips": [
        "Corsica uses `20xxx` for postal codes even though its administrative INSEE department codes are `2A` and `2B`.",
        "Overseas codes starting with `97` or `98` use 3 digits to identify the territory (e.g., `974` for Réunion)."
      ],
      "examples": [
        {
          "in": "97400",
          "out": "邮编: 97400\n省/领地代码: 974\n类型: 海外省/领地",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["French postal code", "Code postal", "France ZIP lookup", "La Poste postcode", "DOM-TOM postcode", "French department postcode"]
    }
  },
  "d4-codons": {
    "zh": {
      "what": "遗传密码子（Genetic Code / Codons）按标准核糖体翻译表把 DNA/RNA 碱基三联体（每 3 个 `A/C/G/T` 或 `U` 碱基）解码为对应的氨基酸单字母/三字母缩写或终止信号 `* (Stop)`。",
      "principle": "将输入统一转为大写、把 RNA 的 `U` 替换为 DNA 的 `T` 并清除非 `ACGT` 字符（支持空格或连字符分段），要求碱基总长度为 `3` 的正整数倍。随后逐个读取 3 字母密码子查标准 64 密码子表输出单字母与三字母缩写（如 `ATG -> M (Met)`、`TAA/TAG/TGA -> * (Stop)`）。注意：只做直接三联体解码，不自动搜索 `ATG` 起始框或反向编码。",
      "usage": "无参数。输入长度为 3 的倍数的 `A/C/G/T/U` 碱基序列（允许空格分段）。\n\n```text\n输入: ATGGCCATT -> ATG → M (Met) / GCC → A (Ala) / ATT → I (Ile)\n```",
      "tips": [
        "CTF 生物密码题常见「DNA 碱基 + 单字母氨基酸拼 FLAG」套路；注意有些字母（如 `B/J/O/U/X/Z`）不对应标准 20 种氨基酸。",
        "若密文从中间截断导致长度不是 3 的倍数，先检查移码（1/2 位偏移）或是否存在反向互补链。"
      ],
      "examples": [
        {
          "in": "ATGGCCATT",
          "out": "ATG → M (Met)\nGCC → A (Ala)\nATT → I (Ile)",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["遗传密码子", "DNA 密码子解码", "RNA 翻译表", "氨基酸三联体", "Genetic code", "Codon translator", "Code génétique"]
    },
    "en": {
      "what": "The genetic code (*Codons*) translates DNA/RNA nucleotide triplets (`A, C, G, T/U`) into the 20 standard amino acids (1-letter and 3-letter abbreviations) plus `* (Stop)`.",
      "principle": "Uppercases the input, normalizes `U -> T`, strips non-`ACGT` characters (ignoring spaces/hyphens), and requires a non-empty length divisible by `3`. Each triplet is mapped via the standard 64-codon table (e.g., `ATG -> M (Met)`, `TAA/TAG/TGA -> * (Stop)`). Reading frame detection (`+1/+2` shifts or reverse complement) is not automatic.",
      "usage": "No parameters. Enter a DNA/RNA sequence whose base count is a multiple of 3.\n\n```text\nInput: ATGGCCATT -> ATG → M (Met) / GCC → A (Ala) / ATT → I (Ile)\n```",
      "tips": [
        "CTF challenges often hide ASCII text in 1-letter amino acid symbols, avoiding `B, J, O, U, X, Z` which have no standard codon.",
        "If length is not divisible by 3 or translation looks scrambled, check reading-frame offsets or reverse complement."
      ],
      "examples": [
        {
          "in": "ATGGCCATT",
          "out": "ATG → M (Met)\nGCC → A (Ala)\nATT → I (Ile)",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Genetic code", "Codon translator", "DNA to amino acid", "RNA codon table", "Code génétique", "Triplet codon decoder"]
    }
  },
  "d4-electron-config": {
    "zh": {
      "what": "核外电子排布（Electron Configuration）根据构造原理（Aufbau / Madelung 能量序）、泡利不相容原理与洪特规则，计算原子序数 $Z=1..118$ 元素的基态电子排布全式及稀有气体简写式。",
      "principle": "默认按构造轨道序列 `1s, 2s, 2p, 3s, 3p, 4s, 3d, ..., 7p` 依次填充电子，并对 `Cr(24)`、`Cu(29)`、`Nb(41)`、`Mo(42)`、`Pd(46)`、`Ag(47)`、`Pt(78)`、`Au(79)`、`La/Ce/Gd` 及锕系等 20 个实验已知反常构型使用显式特例覆盖表；随后按主量子数 $n$ 与角量子数 $l$ 升序排列并生成 `[He]/[Ne]/[Ar]/[Kr]/[Xe]/[Rn]` 简写。",
      "usage": "无参数。输入 `1..118` 之间的整数原子序数 $Z$。\n\n```text\n输入: 29 -> Z=29 Cu (Copper) / 全排布: 1s2 2s2 2p6 3s2 3p6 3d10 4s1 / 简写: [Ar] 3d10 4s1\n```",
      "tips": [
        "支持直接输入原子序数，若题面只给了元素符号（如 `Cu`），先用「原子序数 / 元素符号」查出 $Z=29$。",
        "内置了 20 种半满/全满或相对论反常排布（如 `Cu` 为 `3d10 4s1` 而非 `3d9 4s2`），无需手动修正。"
      ],
      "examples": [
        {
          "in": "29",
          "out": "Z=29 Cu (Copper)\n全排布: 1s2 2s2 2p6 3s2 3p6 3d10 4s1\n简写: [Ar] 3d10 4s1",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["电子排布", "核外电子构型", "构造原理排布", "Electron configuration", "Aufbau configuration", "Configuration électronique"]
    },
    "en": {
      "what": "Electron Configuration computes the ground-state orbital filling (both full notation and noble-gas core shorthand) for atomic numbers $Z = 1..118$.",
      "principle": "Fills orbitals in Madelung (`1s..7p`) order and overrides 20 known experimental anomalies (such as `Cr(24)`, `Cu(29)`, `Mo(42)`, `Pd(46)`, `Ag(47)`, `Pt(78)`, `Au(79)`, lanthanides, and actinides). Orbitals are sorted by $(n, l)$ and compressed using `[He]`, `[Ne]`, `[Ar]`, `[Kr]`, `[Xe]`, or `[Rn]`.",
      "usage": "No parameters. Enter an integer atomic number $Z$ from `1` to `118`.\n\n```text\nInput: 29 -> Z=29 Cu (Copper) / Full: 1s2 2s2 2p6 3s2 3p6 3d10 4s1 / Short: [Ar] 3d10 4s1\n```",
      "tips": [
        "Input must be the numeric atomic number (`1..118`); look up symbols via Atomic Number first if needed.",
        "Copper (`Z=29`) and Chromium (`Z=24`) correctly reflect filled/half-filled `3d` subshell exceptions."
      ],
      "examples": [
        {
          "in": "29",
          "out": "Z=29 Cu (Copper)\n全排布: 1s2 2s2 2p6 3s2 3p6 3d10 4s1\n简写: [Ar] 3d10 4s1",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Electron configuration", "Aufbau principle", "Orbital notation", "Noble gas shorthand", "Configuration électronique", "Shell filling"]
    }
  },
  "d4-bounds": {
    "zh": {
      "what": "数值夹逼（Encadrement d'un Nombre）给出实数的相邻整数上下界，即下取整 $\\lfloor x \\rfloor$（floor）与上取整 $\\lceil x \\rceil$（ceil）构成的最紧整数区间不等式。",
      "principle": "将输入解析为有限浮点数 `Number(x)`，分别计算 `Math.floor(x)`（向负无穷取整）与 `Math.ceil(x)`（向正无穷取整），输出 `floor <= x <= ceil`（若两界相等则附加「（整数）」标注）。注意：负数向下取整指向更小整数（如 `-3.14` 的下界是 `-4`，上界是 `-3`），不同于向零截断。",
      "usage": "无参数。输入任意有限十进制整数或小数（含负数）。\n\n```text\n输入: -3.14 -> -4 ≤ -3.14 ≤ -3\n```",
      "tips": [
        "向负无穷取整时 `-3.14` 位于 `-4` 与 `-3` 之间；若把 `trunc` 误当 `floor` 会错写成 `-3`。",
        "受 JS 双精度浮点限制，超过 `10^15` 或高精度小数会被四舍五入显示。"
      ],
      "examples": [
        {
          "in": "-3.14",
          "out": "-4 ≤ -3.14 ≤ -3",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\lfloor x \\rfloor \\le x \\le \\lceil x \\rceil,\\qquad \\lceil x \\rceil - \\lfloor x \\rfloor \\in \\{0, 1\\}",
          "caption": "实数的最紧整数上下界夹逼不等式"
        }
      ],
      "aka": ["数值夹逼", "上下取整区间", "整数边界", "Floor and ceiling", "Number bounding", "Encadrement d'un nombre"]
    },
    "en": {
      "what": "Number Bounding (*Encadrement d'un Nombre*) brackets a real number between its tightest consecutive integer floor $\\lfloor x \\rfloor$ and ceiling $\\lceil x \\rceil$.",
      "principle": "Parses a finite JavaScript `Number` and outputs `Math.floor(x) <= x <= Math.ceil(x)`, noting when `x` is already an integer. For negative decimals such as `-3.14`, floor rounds toward $-\\infty$ (`-4`), not toward zero.",
      "usage": "No parameters. Enter any finite decimal or negative number.\n\n```text\nInput: -3.14 -> -4 ≤ -3.14 ≤ -3\n```",
      "tips": [
        "Negative values follow mathematical floor/ceiling (`-4 <= -3.14 <= -3`), not truncation toward zero.",
        "Values are represented in IEEE 754 double precision."
      ],
      "examples": [
        {
          "in": "-3.14",
          "out": "-4 ≤ -3.14 ≤ -3",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\lfloor x \\rfloor \\le x \\le \\lceil x \\rceil,\\qquad \\lceil x \\rceil - \\lfloor x \\rfloor \\in \\{0, 1\\}",
          "caption": "Floor and ceiling integer enclosure"
        }
      ],
      "aka": ["Floor and ceiling", "Number bounding", "Integer bracketing", "Encadrement d'un nombre", "Interval bounds", "Floor ceil"]
    }
  },
  "d4-knuth": {
    "zh": {
      "what": "Knuth 上箭头记号（Knuth's Up-Arrow Notation）由计算机科学家 Donald Knuth 于 1976 年提出，用来表达迭代幂次（超运算）：单箭头 `↑` 为乘方、双箭头 `↑↑` 为幂塔（tetration）、三箭头 `↑↑↑` 为五级运算（pentation）。",
      "principle": "按递归定义用 `BigInt` 精确计算 $a \\uparrow^k b$（支持 `arrows` 为 `1..4`、$a, b \\in [0, 10^6]$）：当 $k=1$ 时计算 $a^b$；当 $k>1$ 且 $b=0$ 时返回 `1`；否则右结合递归展开 $a \\uparrow^{k-1} (a \\uparrow^k (b-1))$。为防幂塔瞬间爆内存，每步检查上限 $10^{3000}$，一旦超出立即报错拒绝计算。",
      "usage": "参数：`a`（底数，留空读主输入或默认 `2`）、`b`（次数/高度，默认 `3`）、`arrows`（箭头数 `1..4`，默认 `2`）。\n\n```text\na=2, b=3, arrows=2 -> 2 ↑↑ 3 = 16 (即 2^(2^2))\n```",
      "tips": [
        "Knuth 箭头遵循**右结合**：$2 \\uparrow\\uparrow 3 = 2^{(2^2)} = 16$，而 $2 \\uparrow\\uparrow 4 = 2^{16} = 65536$，$2 \\uparrow\\uparrow 5 = 2^{65536}$ 远超 $10^{3000}$ 上限会报错。",
        "不要与同插件数学分类下的 `math-knuth` 表达式解析混用，本入口通过独立参数 `a`、`b`、`arrows` 传入。"
      ],
      "examples": [
        {
          "in": "",
          "param": "a=2, b=3, arrows=2",
          "out": "2 ↑↑ 3 = 16",
          "run": { "dir": "run", "params": { "a": "2", "b": "3", "arrows": "2" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "a \\uparrow^k b = \\begin{cases} a^b & k=1 \\\\ 1 & k>1,\\; b=0 \\\\ a \\uparrow^{k-1}\\!\\left(a \\uparrow^k (b-1)\\right) & \\text{otherwise} \\end{cases}",
          "caption": "Knuth 上箭头超运算的右结合递归定义"
        }
      ],
      "aka": ["Knuth 上箭头", "迭代幂次", "幂塔运算", "Knuth up-arrow", "Tetration", "Hyperoperation", "Flèches de Knuth"]
    },
    "en": {
      "what": "Knuth's up-arrow notation (Donald Knuth, 1976) expresses hyperoperations via iterated exponentiation: `↑` is exponentiation, `↑↑` is tetration (power towers), and `↑↑↑` is pentation.",
      "principle": "Evaluates $a \\uparrow^k b$ in exact `BigInt` arithmetic for `arrows` $k \\in \\{1..4\\}$ and integer $a, b \\in [0, 10^6]$. Base cases are $a^b$ for $k=1$ and `1` for $k>1, b=0$, with right-associative recursion $a \\uparrow^{k-1} (a \\uparrow^k (b-1))$. Any intermediate value exceeding $10^{3000}$ aborts with an overflow error.",
      "usage": "Parameters: `a` (base, falls back to input or `2`), `b` (height/exponent, default `3`), `arrows` (`1..4`, default `2`).\n\n```text\na=2, b=3, arrows=2 -> 2 ↑↑ 3 = 16\n```",
      "tips": [
        "Up-arrows are right-associative: $2 \\uparrow\\uparrow 3 = 2^{(2^2)} = 16$, $2 \\uparrow\\uparrow 4 = 65536$, and $2 \\uparrow\\uparrow 5 = 2^{65536}$ exceeds the $10^{3000}$ cap.",
        "Unlike expression-based calculators, pass `a`, `b`, and `arrows` directly in the parameters."
      ],
      "examples": [
        {
          "in": "",
          "param": "a=2, b=3, arrows=2",
          "out": "2 ↑↑ 3 = 16",
          "run": { "dir": "run", "params": { "a": "2", "b": "3", "arrows": "2" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "a \\uparrow^k b = \\begin{cases} a^b & k=1 \\\\ 1 & k>1,\\; b=0 \\\\ a \\uparrow^{k-1}\\!\\left(a \\uparrow^k (b-1)\\right) & \\text{otherwise} \\end{cases}",
          "caption": "Right-associative recursive definition of Knuth up-arrows"
        }
      ],
      "aka": ["Knuth up-arrow", "Tetration", "Iterated exponentiation", "Hyperoperation", "Flèches de Knuth", "Power tower"]
    }
  },
  "d4-san": {
    "zh": {
      "what": "国际象棋代数记谱法（SAN，Standard Algebraic Notation）是 FIDE 官方采用的象棋着法记录标准，用棋子缩写（`K/Q/R/B/N`，兵省略）、消歧坐标、吃子 `x`、目标格与升变/将军后缀简洁描述每步棋。",
      "principle": "对单步 SAN 字符串进行正则语法解析：支持短易位 `O-O` 与长易位 `O-O-O`（按白方 `e1-g1`/`e1-c1` 提示），以及常规走法 `[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?[+#]?`，拆分并输出棋子类型、起点消歧约束、目标格、是否吃子、升变棋子与将军/将杀标记。仅作语法字段拆解，不校验具体棋盘局面合法性。",
      "usage": "无参数。输入单步国际象棋 SAN 记谱（字母大小写严格区分：棋子大写，格坐标小写）。\n\n```text\n输入: Nf3+ -> 棋子: N / 起点约束: ? / 目标: f3 / 吃子: 否 / 升变: 无 / 将军: +\n```",
      "tips": [
        "王车易位必须用大写字母 `O-O` 或 `O-O-O`（欧字母 O），写成数字 `0-0` 会被判格式无效。",
        "仅支持单步走法，不可直接粘贴整盘 PGN（含回合号 `1. e4 e5` 或注释）整段输入。"
      ],
      "examples": [
        {
          "in": "Nf3+",
          "out": "棋子: N\n起点约束: ?\n目标: f3\n吃子: 否\n升变: 无\n将军: +\n坐标形式: Nf3",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["国际象棋 SAN", "标准代数记谱", "象棋走法解析", "Chess SAN", "Standard Algebraic Notation", "Notation algébrique échecs"]
    },
    "en": {
      "what": "Standard Algebraic Notation (SAN) is the official FIDE notation for chess moves, encoding piece letter (`K/Q/R/B/N`, omitted for pawns), disambiguation, capture `x`, destination square, promotion, and check/mate symbols.",
      "principle": "Parses a single SAN move string via syntax matching (`O-O`, `O-O-O`, or `[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?[+#]?`) into piece, origin disambiguation, target square, capture flag, promotion, and check/checkmate suffix. Performs syntactic parsing only without checking board legality.",
      "usage": "No parameters. Enter a single case-sensitive SAN move (uppercase pieces, lowercase files).\n\n```text\nInput: Nf3+ -> Piece: N / Target: f3 / Check: +\n```",
      "tips": [
        "Castling must use capital letter `O` (`O-O` or `O-O-O`), not digit `0`.",
        "Pass one move at a time rather than a full multi-move PGN string."
      ],
      "examples": [
        {
          "in": "Nf3+",
          "out": "棋子: N\n起点约束: ?\n目标: f3\n吃子: 否\n升变: 无\n将军: +\n坐标形式: Nf3",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Chess SAN", "Standard Algebraic Notation", "Chess move parser", "Notation algébrique échecs", "FIDE move notation", "Algebraic chess"]
    }
  },
  "d4-uci": {
    "zh": {
      "what": "UCI 走法坐标（Universal Chess Interface）是现代国际象棋引擎（如 Stockfish）通用的纯坐标走法协议，只记录起点方格、终点方格与可选小写升变棋子字母，不带棋子名和吃子符。",
      "principle": "支持双向模式：`parse` 模式把 4–5 字符 UCI 走法（如 `e2e4`、`e7e8q`）或空着 `0000` 拆解为起点、终点与升变（大写显示）；`build` 模式把空格/逗号/连字符分隔的 `from,to[,promo]` 方格坐标校验后拼接为 UCI 串。不检查坐标是否为合法棋子走法。",
      "usage": "参数：`mode`（`parse` 解析 UCI 默认，或 `build` 构造 UCI）。\n\n```text\nparse: e7e8q -> 起点: e7 / 终点: e8 / 升变: Q\nbuild: e2 e4 -> e2e4\n```",
      "tips": [
        "UCI 中王车易位同样以王的起止坐标表示（例如白王短易位写作 `e1g1` 而非 `O-O`）。",
        "升变后缀仅限小写 `q/r/b/n`（后/车/象/马），`0000` 固定表示引擎协议中的空着（null move）。"
      ],
      "examples": [
        {
          "in": "e7e8q",
          "param": "mode=parse",
          "out": "起点: e7\n终点: e8\n升变: Q",
          "run": { "dir": "run", "params": { "mode": "parse" }, "match": "exact" }
        },
        {
          "in": "e2 e4",
          "param": "mode=build",
          "out": "e2e4",
          "run": { "dir": "run", "params": { "mode": "build" }, "match": "exact" }
        }
      ],
      "aka": ["UCI 象棋坐标", "象棋引擎走法", "纯坐标记谱", "UCI chess notation", "Universal Chess Interface", "Long algebraic move"]
    },
    "en": {
      "what": "UCI (Universal Chess Interface) move notation is the coordinate-only move protocol used by chess engines, specifying origin square, target square, and optional lowercase promotion piece.",
      "principle": "`parse` decodes a 4–5 character UCI move (`e2e4`, `e7e8q`) or `0000` (null move) into origin, destination, and promotion piece. `build` validates `from,to[,promo]` tokens separated by spaces, commas, or hyphens and concatenates them into a UCI string.",
      "usage": "Parameter: `mode` (`parse` default, `build`).\n\n```text\nparse: e7e8q -> origin e7, dest e8, promo Q\nbuild: e2 e4 -> e2e4\n```",
      "tips": [
        "Castling in UCI is written as the king's movement (`e1g1` for white kingside castling).",
        "`0000` represents a null move in the UCI protocol."
      ],
      "examples": [
        {
          "in": "e7e8q",
          "param": "mode=parse",
          "out": "起点: e7\n终点: e8\n升变: Q",
          "run": { "dir": "run", "params": { "mode": "parse" }, "match": "exact" }
        },
        {
          "in": "e2 e4",
          "param": "mode=build",
          "out": "e2e4",
          "run": { "dir": "run", "params": { "mode": "build" }, "match": "exact" }
        }
      ],
      "aka": ["UCI chess notation", "Universal Chess Interface", "Coordinate chess move", "Notation échecs UCI", "Engine move format", "Chess long algebraic"]
    }
  },
  "d4-fen": {
    "zh": {
      "what": "FEN 局面记号（Forsyth–Edwards Notation）是国际象棋用于用单行 ASCII 文本完整描述静态棋盘局面的标准格式，由 David Forsyth 与 Steven Edwards 先后确立，包含棋子布局、轮走方、易位权、吃过路兵格及回合计数。",
      "principle": "按空白分割 FEN 字符串（至少要求前 `4` 段：棋盘/轮走方/易位/过路兵，常见完整版为 6 段）。对第 1 段按 `/` 拆成 8 行，把数字 `1..8` 展开为对应个数空位 `.`，验证棋子字母仅限 `prnbqkPRNBQK` 且每行展开后恰好 `8` 格，最终输出状态摘要、棋子总数与 8×8 ASCII 棋盘。",
      "usage": "无参数。输入标准 FEN 字符串（4 段或 6 段）。\n\n```text\n输入: rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1\n输出: 状态摘要 + 8 行 ASCII 棋盘（大写白棋，小写黑棋）\n```",
      "tips": [
        "棋盘段数字仅在 `1..8` 表示连续空格数，每行必须恰好凑够 `8` 格，否则报错。",
        "大写 `PNBRQK` 代表白方棋子，小写 `pnbrqk` 代表黑方棋子；后两段半回合钟与总回合数可选。"
      ],
      "examples": [
        {
          "in": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
          "out": "轮到: 黑\n易位: KQkq\n吃过路兵: e3\n棋子数: 32\nrnbqkbnr\npppppppp\n........\n........\n....P...\n........\nPPPP.PPP\nRNBQKBNR",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["FEN 局面", "Forsyth-Edwards 记号", "国际象棋局面文本", "FEN notation", "Chess board FEN", "Notation Forsyth-Edwards"]
    },
    "en": {
      "what": "Forsyth–Edwards Notation (FEN) is the standard single-line ASCII representation of a chess board position, recording piece placement, active side, castling rights, en passant square, and move clocks.",
      "principle": "Splits the input on whitespace (requiring at least the first `4` FEN fields), splits field 1 by `/` into 8 ranks, expands digits `1..8` into `.` empty squares, validates piece letters `prnbqkPRNBQK` and rank width `8`, and prints turn/castling/en-passant metadata, piece count, and an 8×8 ASCII board.",
      "usage": "No parameters. Enter a 4-field or 6-field FEN string.\n\n```text\nInput: rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1\n```",
      "tips": [
        "Uppercase letters `PNBRQK` denote White pieces and lowercase `pnbrqk` denote Black pieces.",
        "Each of the 8 `/` ranks must expand to exactly 8 squares."
      ],
      "examples": [
        {
          "in": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
          "out": "轮到: 黑\n易位: KQkq\n吃过路兵: e3\n棋子数: 32\nrnbqkbnr\npppppppp\n........\n........\n....P...\n........\nPPPP.PPP\nRNBQKBNR",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["FEN notation", "Forsyth-Edwards Notation", "Chess FEN parser", "Board position ASCII", "Notation Forsyth-Edwards", "Chess position string"]
    }
  },
  "d4-rpn": {
    "zh": {
      "what": "逆波兰表示法（RPN，Reverse Polish Notation，又称后缀表达式）由波兰逻辑学家 Jan Łukasiewicz 的前缀记法演化而来，将运算符置于操作数之后，无需括号即可无歧义表达运算优先级。",
      "principle": "按空白分词并用操作数栈顺序求值：遇到整数或小数即压栈；遇到二元运算符 `+ - * / ^` 时弹出栈顶两个元素 `b`、`a` 并把 `a op b` 压回栈中（`^` 为乘方 `a ** b`，`/` 遇到 `b === 0` 报错）。求值结束后要求栈内恰好剩余 `1` 个数值。注意：本入口使用 JS `Number` 浮点求值，不支持取模 `%` 或大整数。",
      "usage": "无参数。输入空格分隔的后缀算式（支持数字与 `+ - * / ^`）。\n\n```text\n输入: 3 4 + 2 * -> 14\n```",
      "tips": [
        "操作数与运算符之间必须有空格分隔（如 `3 4 +`，连写 `3 4+` 会报错）。",
        "若需大整数精确运算与取模 `%`，请使用数学分类中的 RPN 工具；本入口支持小数且不带取模。"
      ],
      "examples": [
        {
          "in": "3 4 + 2 *",
          "out": "14",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["逆波兰表达式", "后缀表达式计算", "RPN 计算器", "Reverse Polish Notation", "Postfix evaluator", "Notation polonaise inverse"]
    },
    "en": {
      "what": "Reverse Polish Notation (RPN, or postfix notation) places operators after their operands, eliminating parentheses and operator-precedence ambiguity.",
      "principle": "Splits whitespace-separated tokens and evaluates left-to-right on a `Number` stack: numeric tokens are pushed, while `+`, `-`, `*`, `/`, and `^` (`**`) pop `b` then `a` and push `a op b` (checking division by zero). Requires exactly one final stack value; modulo `%` and `BigInt` are not included here.",
      "usage": "No parameters. Enter a space-separated postfix expression over numbers and `+ - * / ^`.\n\n```text\nInput: 3 4 + 2 * -> 14\n```",
      "tips": [
        "Every token must be separated by whitespace (`3 4 +`, not `3 4+`).",
        "Evaluation uses IEEE 754 `Number`, so decimals work while huge integers lose precision."
      ],
      "examples": [
        {
          "in": "3 4 + 2 *",
          "out": "14",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Reverse Polish Notation", "RPN calculator", "Postfix notation", "Notation polonaise inverse", "NPI calculator", "Stack arithmetic"]
    }
  },
  "d4-chords": {
    "zh": {
      "what": "和弦构成音解析（Chord Notation）根据流行/爵士和弦标记拆解根音、和弦性质与在十二平均律下的全部构成音名。",
      "principle": "正则匹配根音 `[A-G][#b♯♭]?` 及 13 种内置和弦后缀（`maj`, `m`, `7`, `maj7`, `m7`, `dim`, `aug`, `sus2`, `sus4`, `6`, `m6`, `add9`, `9`，默认三和弦 `maj`）。把根音映射到半音类 `0..11`，再按半音音程表（如 `maj7: [0,4,7,11]`）计算 `(r + Δ) mod 12` 并按升号音名序列 `C, C#, ..., B` 输出构成音。",
      "usage": "无参数。输入单个标准和弦符号（如 `C`、`Am`、`F#m7`、`Cmaj7`、`Gsus4`）。\n\n```text\n输入: Cmaj7 -> 和弦: Cmaj7 / 根音: C / 性质: maj7 / 构成音: C E G B\n```",
      "tips": [
        "所有输出音名统一采用升号拼写（如 `F` 和弦的降七音等音记作 `D#` 而非 `Eb`）。",
        "不支持斜杠低音记号（如 `C/G`）或延伸变化音（如 `7b9`、`m7b5`），也不生成吉他指板图。"
      ],
      "examples": [
        {
          "in": "Cmaj7",
          "out": "和弦: Cmaj7\n根音: C\n性质: maj7\n构成音: C E G B",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "p_i = (r + \\Delta_i) \\bmod 12,\\qquad \\Delta_{\\text{maj}} = [0,4,7],\\; \\Delta_{\\text{m7}} = [0,3,7,10]",
          "caption": "十二平均律半音类模 12 偏移计算和弦构成音"
        }
      ],
      "aka": ["和弦构成音", "和弦音名解析", "十二平均律和弦", "Chord notation", "Chord tones", "Notation des accords"]
    },
    "en": {
      "what": "Chord Notation parses standard chord symbols into their root note, chord quality, and constituent pitch classes in 12-tone equal temperament.",
      "principle": "Matches root `[A-G][#b♯♭]?` and 13 built-in qualities (`maj`, `m`, `7`, `maj7`, `m7`, `dim`, `aug`, `sus2`, `sus4`, `6`, `m6`, `add9`, `9`), adds semitone intervals modulo 12, and formats the resulting notes using sharp spelling (`C, C#, ..., B`).",
      "usage": "No parameters. Enter a single chord name such as `Cmaj7`, `Am`, or `Gsus4`.\n\n```text\nInput: Cmaj7 -> Root C, Quality maj7, Notes: C E G B\n```",
      "tips": [
        "Output pitch classes always use sharp spellings (`C#`, `D#`, `F#`, `G#`, `A#`).",
        "Slash bass chords (`C/G`) and altered extensions (`m7b5`) are not matched."
      ],
      "examples": [
        {
          "in": "Cmaj7",
          "out": "和弦: Cmaj7\n根音: C\n性质: maj7\n构成音: C E G B",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "p_i = (r + \\Delta_i) \\bmod 12,\\qquad \\Delta_{\\text{maj}} = [0,4,7],\\; \\Delta_{\\text{m7}} = [0,3,7,10]",
          "caption": "12-TET pitch classes modulo 12 from semitone intervals"
        }
      ],
      "aka": ["Chord notation", "Chord tones lookup", "Music chord parser", "Notation des accords", "Triad and seventh chords", "12-TET chords"]
    }
  },
  "d4-atomic-number": {
    "zh": {
      "what": "原子序数与元素符号互查表（Atomic Number / Element Lookup）内置门捷列夫周期表全部 `1..118` 号已知化学元素（从氢 `H` 到 `Og`），常用于破解以原子序数或元素符号拼接英文单词的化学隐写密码。",
      "principle": "构建包含 `118` 种元素符号（如 `Au`）与英文标准名（如 `Gold`）的静态数组：输入纯数字且在 `1..118` 之间时直接按序数索引；否则忽略大小写精确比对元素符号或英文名称，返回符号、英文名与原子序数。",
      "usage": "无参数。单次输入一个原子序数（`1..118`）、元素符号或英文元素名。\n\n```text\n输入: Au -> 符号: Au / 名称: Gold / 原子序数: 79\n```",
      "tips": [
        "仅支持单次查询单个元素，若题目给了一串原子序数（如 `79 6 8`），需先拆开逐项查询。",
        "部分元素英文名采用 IUPAC 标准国际拼写（如铝 `Aluminium`、铯 `Caesium`、硫 `Sulfur`）。"
      ],
      "examples": [
        {
          "in": "Au",
          "out": "符号: Au\n名称: Gold\n原子序数: 79",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["原子序数查询", "元素周期表", "元素符号密码", "Atomic number", "Periodic table lookup", "Numéro atomique"]
    },
    "en": {
      "what": "Atomic Number Lookup maps between atomic numbers (`1..118`), chemical symbols, and English IUPAC element names across all 118 elements from Hydrogen (`H`) to Oganesson (`Og`).",
      "principle": "Numeric inputs in `1..118` index directly into the 118-element table; non-numeric inputs match symbol or English element name case-insensitively and return all three fields.",
      "usage": "No parameters. Enter one atomic number (`1..118`), symbol, or English element name.\n\n```text\nInput: Au -> Symbol: Au / Name: Gold / Atomic Number: 79\n```",
      "tips": [
        "Only one element is looked up per invocation; split space-separated atomic numbers before querying.",
        "Uses IUPAC spellings such as `Aluminium`, `Caesium`, and `Sulfur`."
      ],
      "examples": [
        {
          "in": "Au",
          "out": "符号: Au\n名称: Gold\n原子序数: 79",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Atomic number lookup", "Periodic table cipher", "Element symbol table", "Numéro atomique", "Chemical element numbers", "IUPAC elements"]
    }
  },
  "d4-barcode-country": {
    "zh": {
      "what": "条码国家/地区前缀查询（GS1 / EAN Country Prefix）根据商品国际条码（EAN-13 / GTIN）前 3 位数字识别该条码编号机构注册的国家或地区（注意：代表条码注册管理机构所属地，而非绝对等同商品实际原产地）。",
      "principle": "剥离输入中的所有非数字字符（要求至少 3 位），取前 3 位数字 `000..999` 顺序匹配内置 `GS1_COUNTRY` 区间表（涵盖美加 `000-019`/`060-139`、法 `300-379`、德 `400-440`、日 `450-459`/`490-499`、中 `690-699`、中国台湾 `471`、中国香港 `489`、中国澳门 `958` 等）。未收录区段（如内部码 `020-029`/`040-049`/`200-299`、ISBN `978/979`）提示「未收录」。",
      "usage": "无参数。输入至少 3 位的 EAN-13/GTIN 条码数字或前 3 位前缀。\n\n```text\n输入: 6901234567892 -> 前缀: 690 / 国家/地区: 中国\n```",
      "tips": [
        "12 位 UPC-A 条码本质上相当于前补 `0` 的 EAN-13；直接输入 12 位 UPC-A 时前 3 位前缀会偏位，应先补前导 `0`。",
        "`978/979` 属于国际标准书号（Bookland ISBN），不在国家/地区分配表中。"
      ],
      "examples": [
        {
          "in": "6901234567892",
          "out": "前缀: 690\n国家/地区: 中国",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["条码国家查询", "GS1 前缀", "EAN-13 国家码", "Barcode country code", "GS1 prefix lookup", "Pays des code-barres"]
    },
    "en": {
      "what": "Barcode Country Lookup identifies the GS1 member organization (country or region of registration) from the leading 3 digits of an EAN-13 / GTIN barcode.",
      "principle": "Strips non-digits (requiring at least 3 digits) and matches the first 3 digits against built-in GS1 prefix ranges (`000-019` US/Canada, `300-379` France/Monaco, `400-440` Germany, `450-459`/`490-499` Japan, `690-699` China, etc.). Unlisted ranges such as `200-299` (in-store) or `978/979` (ISBN) report unlisted.",
      "usage": "No parameters. Enter an EAN-13 barcode or at least its first 3 digits.\n\n```text\nInput: 6901234567892 -> Prefix: 690 / Country: 中国\n```",
      "tips": [
        "Prepend a leading `0` when checking a 12-digit UPC-A barcode as an EAN-13 prefix.",
        "GS1 prefixes indicate where the barcode number was registered, not necessarily where the product was manufactured."
      ],
      "examples": [
        {
          "in": "6901234567892",
          "out": "前缀: 690\n国家/地区: 中国",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Barcode country code", "GS1 prefix lookup", "EAN-13 country prefix", "Pays des code-barres", "GTIN country", "Barcode origin prefix"]
    }
  },
  "d4-digit-rank": {
    "zh": {
      "what": "数字位次检索（Digit Rank / Rang dans un Nombre）用于定位某个指定数字 `0..9` 在十进制整数中出现的全部位置，同时给出左起位次、右起位次以及对应的十进制位权 $10^{r-1}$。",
      "principle": "校验输入为整数字符串与单个数字 `d`（默认 `'2'`），去掉可选负号 `-` 后从左到右扫描数字串：每当字符等于 `d`，记录左起序号 $i+1$、右起序号 $r = L - i$，并用 `BigInt` 计算十进制位权 $10^{r-1}$。若未出现则提示未出现。",
      "usage": "参数：`digit`（要查找的单个数字 `0..9`，默认 `2`）。主输入填写整数。\n\n```text\n输入: 2026, digit=2 -> 左起第 1 位(位权 1000)、左起第 3 位(位权 10)\n```",
      "tips": [
        "由于位权采用 `BigInt` 计算，输入上百位的大整数也能精确输出 $10^{r-1}$ 位权而无精度溢出。",
        "仅支持纯整数字符串，不含小数点；若有前导零（如 `007`）会保留前导零一起计数。"
      ],
      "examples": [
        {
          "in": "2026",
          "param": "digit=2",
          "out": "左起第 1 位 / 右起第 4 位 / 位权 1000\n左起第 3 位 / 右起第 2 位 / 位权 10",
          "run": { "dir": "run", "params": { "digit": "2" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "w_r = 10^{r-1},\\qquad r = L - i",
          "caption": "第 i 位（0 起）对应的右起位次 r 与十进制位权"
        }
      ],
      "aka": ["数字位次", "数位权值定位", "数字位置查找", "Digit rank", "Digit place value", "Rang dans un nombre"]
    },
    "en": {
      "what": "Digit Rank finds every occurrence of a target digit `0..9` within an integer string, reporting its 1-based index from the left, 1-based index from the right, and base-10 place value $10^{r-1}$.",
      "principle": "Strips any leading `-` sign and scans left-to-right for `digit` (default `'2'`), computing `fromRight = length - i` and `BigInt` place value $10^{\\text{fromRight}-1}$ for each match.",
      "usage": "Parameter: `digit` (`0..9`, default `2`). Enter an integer in the main input.\n\n```text\nInput: 2026, digit=2 -> left pos 1 (weight 1000), left pos 3 (weight 10)\n```",
      "tips": [
        "Place weights use `BigInt`, so arbitrarily long integers remain exact.",
        "Only integer strings are accepted (decimals are rejected)."
      ],
      "examples": [
        {
          "in": "2026",
          "param": "digit=2",
          "out": "左起第 1 位 / 右起第 4 位 / 位权 1000\n左起第 3 位 / 右起第 2 位 / 位权 10",
          "run": { "dir": "run", "params": { "digit": "2" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "w_r = 10^{r-1},\\qquad r = L - i",
          "caption": "Place value at 1-based right-hand position r"
        }
      ],
      "aka": ["Digit rank", "Digit place value", "Digit position finder", "Rang dans un nombre", "Base-10 place value", "Decimal digit index"]
    }
  },
  "e3-kakuro": {
    "zh": {
      "what": "Kakuro（交叉求和谜题 / Cross Sums）是结合填字游戏结构与数独约束的数字逻辑谜题：每个横向（Across）或纵向（Down）连续白格词槽必须填入 `1..9` 中互不重复的数字，且总和等于对应黑格线索值。",
      "principle": "解析至少 `3×3` 的空白分隔网格（`#` 墙、`.` 白格、`A<和>` 横向线索、`D<和>` 纵向线索、`A<和>D<和>` 双向线索），要求所有白格均被线索覆盖且每段词槽长度 `<= 9`。求解器预计算 `1..9` 全部 512 个子集的位掩码和表 `KAKURO_COMBOS[k][sum]`，通过 MRV（最少可行候选数）启发式回溯配合词槽可行性剪枝求解，并受 `nodes`（2,000,000）与 `steps`（200,000,000）预算及深度 `5000` 保护。",
      "usage": "无参数。每行用空格分隔格符号：`#` 墙、`.` 白格、`A数字`、`D数字`、`A数字D数字`。\n\n```text\n# D4 D6\nA3 . .\nA7 . .\n```",
      "tips": [
        "每个白格都必须同时或至少被一条 `A` 或 `D` 线索覆盖，孤立未覆盖的白格会直接报错。",
        "由于使用了位掩码集合校验，长度为 $k$ 的词槽和必须在 $\\frac{k(k+1)}{2}$ 到 $\\frac{(19-k)k}{2}$ 范围内。"
      ],
      "examples": [
        {
          "in": "# D4 D6\nA3 . .\nA7 . .",
          "out": "Kakuro 3×3 解：\n# D4 D6\nA3 1 2\nA7 3 4\n词槽 4 段，全部满足和与不重复约束",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\frac{k(k+1)}{2} \\le S \\le \\frac{(19-k)k}{2},\\qquad 1 \\le k \\le 9",
          "caption": "k 格不重复数字 1..9 的最小与最大可行和"
        }
      ],
      "aka": ["Kakuro 求解", "交叉求和谜题", "数谜整盘求解", "Kakuro solver", "Cross sums", "Solveur de Kakuro"]
    },
    "en": {
      "what": "Kakuro (Cross Sums) is a numeric crossword puzzle where every contiguous horizontal (`Across`) or vertical (`Down`) run of white cells must contain distinct digits `1..9` summing to its clue.",
      "principle": "Parses a whitespace-tokenized grid (`#` wall, `.` white cell, `A<sum>`, `D<sum>`, or `A<sum>D<sum>`), enforcing `>= 3×3` dimensions, run length `<= 9`, and full white-cell coverage. Precomputes 512 subset bitmasks `KAKURO_COMBOS[k][sum]` and runs MRV backtracking with per-run feasibility pruning under node (`2M`), step (`200M`), and depth (`5000`) budgets.",
      "usage": "No parameters. Enter space-separated rows using `#`, `.`, `A<sum>`, `D<sum>`, `A<sum>D<sum>`.\n\n```text\n# D4 D6\nA3 . .\nA7 . .\n```",
      "tips": [
        "Every `.` cell must be covered by at least one `A` or `D` clue.",
        "Clue sums for a run of length $k$ must lie between $\\frac{k(k+1)}{2}$ and $\\frac{(19-k)k}{2}$."
      ],
      "examples": [
        {
          "in": "# D4 D6\nA3 . .\nA7 . .",
          "out": "Kakuro 3×3 解：\n# D4 D6\nA3 1 2\nA7 3 4\n词槽 4 段，全部满足和与不重复约束",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\frac{k(k+1)}{2} \\le S \\le \\frac{(19-k)k}{2},\\qquad 1 \\le k \\le 9",
          "caption": "Feasible sum bounds for k distinct digits in 1..9"
        }
      ],
      "aka": ["Kakuro solver", "Cross sums solver", "Solveur de Kakuro", "Sum crossword", "Kakkuro", "Combinatorial sum grid"]
    }
  },
  "cipher-myszkowski": {
    "zh": {
      "what": "Myszkowski 换位密码由 Émile Victor Myszkowski 上校于 1902 年提出，是针对含重复字母关键词的列换位密码变体，避免了标准列换位中重复字母按先后强行消歧的规则。",
      "principle": "将明文按关键词长度 $k$ 逐行写入矩阵（不补填充字符）。对关键词去重排序赋予 `1..R` 字母序秩：若某个秩只有 `1` 列，则按传统列换位自上而下整列读出；若多个列共享同一秩（即关键词中出现重复字母），则在这些同秩列内**逐行从左到右**横向读取（如 `TOMATO` 中两列 `T` 均排第 4 秩、两列 `O` 均排第 3 秩）。保留空格与原字符大小写。",
      "usage": "参数：`key`（必填，2..24 个 `A-Z` 字母，如 `TOMATO`）。加密输入明文，解密输入密文。\n\n```text\nkey=TOMATO, 加密: ATTACKATDAWN -> AATDTKTNACAW\nkey=TOMATO, 解密: AATDTKTNACAW -> ATTACKATDAWN\n```",
      "tips": [
        "若关键词没有重复字母（所有列秩唯一），Myszkowski 换位完全退化为普通列换位密码。",
        "解密时按相同秩顺序逐行回填已知有效网格位置（由 `row * k + c < len` 精确判定末行残缺列），无需额外填充字符。"
      ],
      "examples": [
        {
          "in": "ATTACKATDAWN",
          "param": "key=TOMATO",
          "out": "AATDTKTNACAW",
          "run": { "dir": "encode", "params": { "key": "TOMATO" }, "match": "exact" }
        },
        {
          "in": "AATDTKTNACAW",
          "param": "key=TOMATO",
          "out": "ATTACKATDAWN",
          "run": { "dir": "decode", "params": { "key": "TOMATO" }, "match": "exact" }
        }
      ],
      "aka": ["Myszkowski 换位", "同秩并读列换位", "重复关键词列换位", "Myszkowski transposition", "Chiffre Myszkowski", "Incomplete columnar transposition"]
    },
    "en": {
      "what": "Myszkowski transposition, introduced by Colonel Émile Victor Myszkowski in 1902, modifies columnar transposition for keywords with repeated letters instead of numbering duplicate key letters sequentially.",
      "principle": "Writes text row-by-row into a grid of width $k = |\\text{key}|$ without padding. Assigns sorted alphabetical ranks `1..R` to key letters: columns with a unique rank are read top-to-bottom, whereas tied-rank columns (repeated key letters) are read **across row-by-row** left-to-right. Preserves spaces and character case.",
      "usage": "Parameter: `key` (required, 2..24 `A-Z` letters, e.g., `TOMATO`).\n\n```text\nkey=TOMATO, encode: ATTACKATDAWN -> AATDTKTNACAW\nkey=TOMATO, decode: AATDTKTNACAW -> ATTACKATDAWN\n```",
      "tips": [
        "When the keyword has all distinct letters, Myszkowski reduces identically to standard columnar transposition.",
        "Partial bottom-row cells are tracked by `row * k + c < len`, so no padding character is required."
      ],
      "examples": [
        {
          "in": "ATTACKATDAWN",
          "param": "key=TOMATO",
          "out": "AATDTKTNACAW",
          "run": { "dir": "encode", "params": { "key": "TOMATO" }, "match": "exact" }
        },
        {
          "in": "AATDTKTNACAW",
          "param": "key=TOMATO",
          "out": "ATTACKATDAWN",
          "run": { "dir": "decode", "params": { "key": "TOMATO" }, "match": "exact" }
        }
      ],
      "aka": ["Myszkowski transposition", "Chiffre Myszkowski", "Repeated-key columnar cipher", "Tied-rank transposition", "Classical transposition cipher", "Columnar Myszkowski"]
    }
  },
  "cipher-quagmire": {
    "zh": {
      "what": "Quagmire 密码家族（美国密码协会 ACA 经典多表代换体系）结合了关键词乱序字母表与维吉尼亚式周期移位。本工具支持 Quagmire I、II、III 三种变体。",
      "principle": "构造明文字母表 $P$ 与密文字母表 $C$：变体 `I` 仅对 $P$ 用 `key1` 去重乱序（$C = A..Z$）；变体 `II` 仅对 $C$ 用 `key2` 去重乱序（$P = A..Z$）；变体 `III` 双方均用关键字乱序。指示密钥 `ind` 的第 $i$ 个字母决定移位 $s_i = \\text{code}(\\text{ind}_{i\\bmod L}) - 65$，加密把明文字母在 $P$ 中的位置加 $s_i \\pmod{26}$ 后从 $C$ 取字母（非字母透传，字母统一输出大写）。注：使用相同 `key1/key2` 时的标准 Quagmire III 固定同表，本实现未包含指示字符对齐非 `A` 的 Quagmire IV。",
      "usage": "参数：`mode`（`III` 默认 / `I` / `II`）、`key1`（明文关键字，I/III 使用）、`key2`（密文关键字，II/III 使用）、`ind`（指示密钥，必填）。\n\n```text\nmode=III, key1=CIPHER, key2=SECRET, ind=KEY: DCODE -> PTLPF\n```",
      "tips": [
        "相比经典 Vigenère，Quagmire 即使已知密钥周期也不易直接按凯撒频率移位对齐，需同时恢复乱序字母表。",
        "若密文采用了带自定义指示字母对齐（indicator letter）的 Quagmire IV，可在对应字母表上把 `ind` 先做整体平移等价转换。"
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "mode=III, key1=CIPHER, key2=SECRET, ind=KEY",
          "out": "PTLPF",
          "run": { "dir": "encode", "params": { "mode": "III", "key1": "CIPHER", "key2": "SECRET", "ind": "KEY" }, "match": "exact" }
        },
        {
          "in": "PTLPF",
          "param": "mode=III, key1=CIPHER, key2=SECRET, ind=KEY",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "mode": "III", "key1": "CIPHER", "key2": "SECRET", "ind": "KEY" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c_i = C\\big[(P^{-1}(m_i) + s_i) \\bmod 26\\big],\\qquad s_i = \\text{rank}(\\text{ind}_{i \\bmod L})",
          "caption": "Quagmire I/II/III 乱序表周期移位加密映射"
        }
      ],
      "aka": ["Quagmire 密码", "Quagmire I/II/III", "乱序多表维吉尼亚", "Quagmire cipher", "ACA Quagmire", "Chiffre Quagmire"]
    },
    "en": {
      "what": "The Quagmire ciphers (from the American Cryptogram Association) are polyalphabetic substitutions combining keyword-mixed alphabets with a repeating indicator shift, implemented here for variants I, II, and III.",
      "principle": "Variant `I` keys the plain alphabet $P$ via `key1` ($C = \\text{A..Z}$); `II` keys $C$ via `key2` ($P = \\text{A..Z}$); `III` keys both $P$ and $C$. Each letter uses shift $s_i = \\text{ord}(\\text{ind}_{i\\bmod L}) - 65$, mapping $m_i \\mapsto C[(P^{-1}(m_i) + s_i) \\bmod 26]$. Non-letters pass through; output is uppercase. Quagmire IV is not separately parameterized.",
      "usage": "Parameters: `mode` (`III` default, `I`, `II`), `key1` (plaintext keyword for I/III), `key2` (ciphertext keyword for II/III), `ind` (indicator key, required).\n\n```text\nmode=III, key1=CIPHER, key2=SECRET, ind=KEY: DCODE -> PTLPF\n```",
      "tips": [
        "Even after finding the period via Kasiski or Index of Coincidence, keyed alphabet scrambling hides standard Caesar column shifts.",
        "Make sure `key1`/`key2` match the chosen `mode` (`I` needs `key1`, `II` needs `key2`, `III` needs both)."
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "mode=III, key1=CIPHER, key2=SECRET, ind=KEY",
          "out": "PTLPF",
          "run": { "dir": "encode", "params": { "mode": "III", "key1": "CIPHER", "key2": "SECRET", "ind": "KEY" }, "match": "exact" }
        },
        {
          "in": "PTLPF",
          "param": "mode=III, key1=CIPHER, key2=SECRET, ind=KEY",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "mode": "III", "key1": "CIPHER", "key2": "SECRET", "ind": "KEY" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c_i = C\\big[(P^{-1}(m_i) + s_i) \\bmod 26\\big],\\qquad s_i = \\text{rank}(\\text{ind}_{i \\bmod L})",
          "caption": "Keyed-alphabet polyalphabetic shift for Quagmire I/II/III"
        }
      ],
      "aka": ["Quagmire cipher", "Quagmire I II III", "Chiffre Quagmire", "ACA polyalphabetic", "Keyed Vigenère variant", "Indicator-keyed cipher"]
    }
  },
  "d1-playfair": {
    "zh": {
      "what": "Playfair 密码由英国物理学家 Charles Wheatstone 于 1854 年发明，因 Lyon Playfair 勋爵大力推广而在维多利亚时期与两次世界大战中广泛使用，是最早实用的双字母组（digraph）多字符替换密码。",
      "principle": "用去重关键字填满 `5×5` 方阵并把 `J` 合并到 `I`（其余字母按 `A-Z` 补齐）。明文只保留 `A-Z` 并转 `J->I`，按两个一组切分：若一对两字母相同则在中间插入填充 `X`，末尾单字母也补 `X`。加密按同行右移 1 格、同列下移 1 格（均模 5 循环）、异行异列取矩形对角 `(r1, c2), (r2, c1)`。解密反向并可在 `cleanup=true` 时清理夹在相同字母之间的 `X` 与末尾 `X`。",
      "usage": "参数：`key`（关键字，默认 `MONARCHY`）、`cleanup`（布尔值，默认 `true`，解密后清理填充 `X`）。\n\n```text\nkey=MONARCHY: HELLO -> CFSUPM\nkey=MONARCHY, cleanup=true: CFSUPM -> HELLO\n```",
      "tips": [
        "密文长度必然为偶数且绝不会出现字母 `J`，也不存在某个明文字母加密成其自身的情况（无不动点）。",
        "若原始明文本身在相同字母间或末尾含有真实 `X`（例如 `BOX`），开启 `cleanup` 会将其误删，此时应关闭 `cleanup` 手动核对。"
      ],
      "examples": [
        {
          "in": "HELLO",
          "param": "key=MONARCHY",
          "out": "CFSUPM",
          "run": { "dir": "encode", "params": { "key": "MONARCHY" }, "match": "exact" }
        },
        {
          "in": "CFSUPM",
          "param": "key=MONARCHY, cleanup=true",
          "out": "HELLO",
          "run": { "dir": "decode", "params": { "key": "MONARCHY", "cleanup": true }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "(r_a,c_a),(r_b,c_b) \\mapsto \\begin{cases} (r_a,(c_a+1)\\bmod 5),(r_b,(c_b+1)\\bmod 5) & r_a=r_b \\\\ ((r_a+1)\\bmod 5,c_a),((r_b+1)\\bmod 5,c_b) & c_a=c_b \\\\ (r_a,c_b),(r_b,c_a) & \\text{otherwise} \\end{cases}",
          "caption": "5×5 Playfair 双字母矩形与行列循环变换"
        }
      ],
      "aka": ["Playfair 密码", "双字母方阵密码", "5×5 普莱费尔密码", "Playfair cipher", "Wheatstone cipher", "Chiffre Playfair"]
    },
    "en": {
      "what": "The Playfair cipher was invented by Charles Wheatstone in 1854 and championed by Lord Lyon Playfair as the first practical digraph substitution cipher.",
      "principle": "Constructs a `5×5` key square (merging `J -> I`). Plaintext letters are split into pairs, inserting `X` between repeated letters in a pair and padding a trailing `X` if needed. Same-row pairs shift right ($\\bmod 5$), same-column pairs shift down ($\\bmod 5$), and rectangle pairs swap columns `(r_a, c_b), (r_b, c_a)`. When `cleanup=true`, decoding strips `X` between identical neighbors and trailing `X`.",
      "usage": "Parameters: `key` (default `MONARCHY`), `cleanup` (boolean, default `true`).\n\n```text\nkey=MONARCHY: HELLO -> CFSUPM\nkey=MONARCHY: CFSUPM -> HELLO\n```",
      "tips": [
        "Ciphertext always has even length and never contains `J`.",
        "If the true plaintext legitimately ends in `X` or has `AXA`, disable `cleanup` to avoid stripping a real letter."
      ],
      "examples": [
        {
          "in": "HELLO",
          "param": "key=MONARCHY",
          "out": "CFSUPM",
          "run": { "dir": "encode", "params": { "key": "MONARCHY" }, "match": "exact" }
        },
        {
          "in": "CFSUPM",
          "param": "key=MONARCHY, cleanup=true",
          "out": "HELLO",
          "run": { "dir": "decode", "params": { "key": "MONARCHY", "cleanup": true }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "(r_a,c_a),(r_b,c_b) \\mapsto \\begin{cases} (r_a,(c_a+1)\\bmod 5),(r_b,(c_b+1)\\bmod 5) & r_a=r_b \\\\ ((r_a+1)\\bmod 5,c_a),((r_b+1)\\bmod 5,c_b) & c_a=c_b \\\\ (r_a,c_b),(r_b,c_a) & \\text{otherwise} \\end{cases}",
          "caption": "5×5 Playfair digraph substitution rules"
        }
      ],
      "aka": ["Playfair cipher", "Chiffre Playfair", "Wheatstone digraph cipher", "5x5 square cipher", "Digraphic substitution", "Bigram cipher"]
    }
  },
  "d1-prime-mult": {
    "zh": {
      "what": "素数乘法密码（Prime Multiplication Cipher）利用算术基本定理（唯一质因数分解）把整个英文单词压缩为单个整数乘积，常作为哥德尔配数（Gödel numbering）风格的谜题编码。",
      "principle": "内置前 26 个素数 $P = [2, 3, 5, \\dots, 101]$，单词长度上限 `26`。`expLetter` 模式把第 $i$ 个字母（1 起）按其字母表素数 $p_{\\text{letter}}$ 的位置次幂连乘（如 `AB -> 2^1 * 3^2 = 18`）；`expPos` 模式按哥德尔配数令第 $i$ 个素数 $p_i$ 取字母秩次幂（`DCODE -> 2^4 * 3^3 * 5^15 * 7^4 * 11^5`）。解密通过有界分解恢复指数与底数：**注意在 `expLetter` 模式下若词内出现重复字母，同底数幂合并会导致位置信息丢失且解码报错，需拆词或改用 `expPos`**。",
      "usage": "参数：`mode`（`expLetter` 字母素数^位置 默认，或 `expPos` 位置素数^字母秩）。\n\n```text\nexpLetter: AB    -> 18\nexpPos:    DCODE -> 5097877527832031250000\n```",
      "tips": [
        "`expLetter` 无法无损还原含重复字母的单词（如 `HELLO` 的两个 `L` 会合并为 $37^{3+4} = 37^7$），有重复字母时必须使用 `expPos`。",
        "长单词在 `expPos` 模式下乘积可达数十位，本工具使用 `BigInt` 与有界 Pollard-rho 分解保证小因子高效还原。"
      ],
      "examples": [
        {
          "in": "AB",
          "param": "mode=expLetter",
          "out": "18",
          "run": { "dir": "encode", "params": { "mode": "expLetter" }, "match": "exact" }
        },
        {
          "in": "5097877527832031250000",
          "param": "mode=expPos",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "mode": "expPos" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "C_{\\text{expLetter}} = \\prod_{i=1}^{L} p_{\\text{rank}(w_i)}^{\\,i},\\qquad C_{\\text{expPos}} = \\prod_{i=1}^{L} p_i^{\\,\\text{rank}(w_i)}",
          "caption": "两种素数幂乘积编码模式（p_1=2..p_{26}=101）"
        }
      ],
      "aka": ["素数乘法密码", "哥德尔配数编码", "质因数分解密码", "Prime multiplication cipher", "Gödel numbering cipher", "Chiffre multiplication nombres premiers"]
    },
    "en": {
      "what": "Prime Multiplication Cipher encodes an English word as a single integer product of prime powers, grounded in the Fundamental Theorem of Arithmetic (unique prime factorization, akin to Gödel numbering).",
      "principle": "Uses the first 26 primes $p_1=2,\\dots,p_{26}=101$ (max word length `26`). `expLetter` computes $\\prod p_{\\text{rank}(w_i)}^i$ (`AB -> 2^1 * 3^2 = 18`); `expPos` computes $\\prod p_i^{\\text{rank}(w_i)}$ (`DCODE -> 2^4 * 3^3 * 5^15 * 7^4 * 11^5`). Decoding runs bounded factorization. **Crucial limitation:** repeated letters in `expLetter` merge exponents and cannot be decoded back.",
      "usage": "Parameter: `mode` (`expLetter` default, `expPos`).\n\n```text\nexpLetter: AB    -> 18\nexpPos:    DCODE -> 5097877527832031250000\n```",
      "tips": [
        "Use `expPos` whenever words contain repeated letters (such as `HELLO` or `DCODE`), since `expLetter` merges exponents on the same prime.",
        "Because primes up to 101 are small, `BigInt` bounded factorization reverses valid products quickly."
      ],
      "examples": [
        {
          "in": "AB",
          "param": "mode=expLetter",
          "out": "18",
          "run": { "dir": "encode", "params": { "mode": "expLetter" }, "match": "exact" }
        },
        {
          "in": "5097877527832031250000",
          "param": "mode=expPos",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "mode": "expPos" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "C_{\\text{expLetter}} = \\prod_{i=1}^{L} p_{\\text{rank}(w_i)}^{\\,i},\\qquad C_{\\text{expPos}} = \\prod_{i=1}^{L} p_i^{\\,\\text{rank}(w_i)}",
          "caption": "Prime-power word products in expLetter and expPos modes"
        }
      ],
      "aka": ["Prime multiplication cipher", "Gödel numbering cipher", "Prime factorization code", "Chiffre multiplication nombres premiers", "Prime exponent cipher", "Unique factorization code"]
    }
  },
  "d1-ascii-shift": {
    "zh": {
      "what": "ASCII 表移位（ASCII Shift Cipher）是将古典凯撒移位从 26 个英文字母扩展到整个 7 位标准 ASCII 字符集（`0..127`）的简单对称移位密码。",
      "principle": "要求输入每个字符码位均在 `0..127` 范围内（遇到非 ASCII 字符立即报错），加密对每个字符计算 `(code + shift) mod 128`，解密计算 `(code - shift) mod 128`（均做非负模归约）。注意：若移位后落入 `0..31` 或 `127`，结果会包含不可见 ASCII 控制字符。",
      "usage": "参数：`shift`（整数位移，范围 `-127..127`，默认 `40`）。\n\n```text\nshift=40, 加密: ABC -> ijk\nshift=40, 解密: ijk -> ABC\n```",
      "tips": [
        "ROT47 只对可打印 ASCII `33..126` 共 94 个字符做半周移位，而本工具是对完整 `0..127` 共 128 码位循环移位，两者不同。",
        "若密文出现换行、退格或显示异常字符，很可能是移位把文本送进了 `0..31` 控制区，可尝试反向加减排查。"
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "shift=40",
          "out": "ijk",
          "run": { "dir": "encode", "params": { "shift": "40" }, "match": "exact" }
        },
        {
          "in": "ijk",
          "param": "shift=40",
          "out": "ABC",
          "run": { "dir": "decode", "params": { "shift": "40" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c' = (c \\pm s) \\bmod 128,\\qquad 0 \\le c < 128",
          "caption": "7 位 ASCII 码位模 128 移位"
        }
      ],
      "aka": ["ASCII 移位", "ASCII 凯撒密码", "全 ASCII 偏移", "ASCII shift cipher", "ASCII Caesar", "Chiffre décalage ASCII"]
    },
    "en": {
      "what": "ASCII Shift extends the Caesar cipher from 26 letters to the entire 7-bit ASCII table (`0..127`).",
      "principle": "Validates every character has code point `<= 127` and shifts `(cp + shift) mod 128` on encode (`- shift` on decode). Note that shifts may map printable characters into non-printable control codes `0..31` or `127`.",
      "usage": "Parameter: `shift` (integer in `-127..127`, default `40`).\n\n```text\nshift=40, encode: ABC -> ijk\nshift=40, decode: ijk -> ABC\n```",
      "tips": [
        "Unlike ROT47 (which cycles over the 94 printable characters `33..126`), ASCII Shift operates modulo `128`.",
        "Non-ASCII characters (`> 127`) throw an explicit range error."
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "shift=40",
          "out": "ijk",
          "run": { "dir": "encode", "params": { "shift": "40" }, "match": "exact" }
        },
        {
          "in": "ijk",
          "param": "shift=40",
          "out": "ABC",
          "run": { "dir": "decode", "params": { "shift": "40" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c' = (c \\pm s) \\bmod 128,\\qquad 0 \\le c < 128",
          "caption": "Modular 7-bit ASCII character shift"
        }
      ],
      "aka": ["ASCII shift cipher", "ASCII Caesar cipher", "Chiffre décalage ASCII", "Modulo 128 shift", "Byte-table shift", "7-bit ASCII offset"]
    }
  },
  "d1-progressive-caesar": {
    "zh": {
      "what": "递进移位密码（Progressive Shift / Chiffre par Décalages）是一种非固定密钥的多表移位密码，移位量随字母位置按等差数列线性增长，从而破坏单表替换的字母频率特征。",
      "principle": "对文本中出现的第 $i$ 个英文字母（从 `0` 起，空格与标点不消耗计数器也不被移位），计算移位量 $s_i = \\text{start} + i \\cdot \\text{step}$，再按模 26 加（解密时减）并统一输出大写字母。注：默认 `start=0, step=1`（`ABC -> ACE`），若需以 `start=1` 或按词/每 $N$ 字符换挡及保留大小写，可使用对应的「递进凯撒」op。",
      "usage": "参数：`step`（步长 `-25..25`，默认 `1`）、`start`（起始位移 `-25..25`，默认 `0`）。\n\n```text\nstep=1, start=0, 加密: ABC -> ACE\nstep=1, start=0, 解密: ACE -> ABC\n```",
      "tips": [
        "由于位移随字符位置按 `mod 26` 周期变化（当 $\\gcd(\\text{step}, 26) = 1$ 时周期为 26），它本质上是密钥为 `[start, start+step, ...]` 的特殊 Vigenère。",
        "输出统一为大写字母，原始小写信息在编码时不保留。"
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "step=1, start=0",
          "out": "ACE",
          "run": { "dir": "encode", "params": { "step": "1", "start": "0" }, "match": "exact" }
        },
        {
          "in": "ACE",
          "param": "step=1, start=0",
          "out": "ABC",
          "run": { "dir": "decode", "params": { "step": "1", "start": "0" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c_i = (p_i \\pm (\\text{start} + i \\cdot \\text{step})) \\bmod 26,\\qquad i = 0, 1, 2, \\dots",
          "caption": "逐字母线性等差递增移位"
        }
      ],
      "aka": ["递进移位密码", "等差凯撒移位", "Trithemius 变体", "Progressive Caesar shift", "Chiffre par décalages", "Linear shift cipher"]
    },
    "en": {
      "what": "Progressive Shift (*Chiffre par Décalages*) varies the Caesar shift linearly as an arithmetic progression across successive letters, flattening monoalphabetic frequency profiles.",
      "principle": "For the $i$-th `A-Z` letter (0-indexed; non-letters pass through without advancing $i$), the shift is $\\text{start} + i \\cdot \\text{step} \\pmod{26}$, uppercasing output. Defaults are `step=1, start=0` (`ABC -> ACE`). For case preservation or word/N-letter stepping, see the sibling Progressive Caesar op.",
      "usage": "Parameters: `step` (`-25..25`, default `1`), `start` (`-25..25`, default `0`).\n\n```text\nstep=1, start=0, encode: ABC -> ACE\nstep=1, start=0, decode: ACE -> ABC\n```",
      "tips": [
        "When $\\gcd(\\text{step}, 26) = 1$, this acts like a 26-letter repeating Vigenère key.",
        "Input letters are uppercased; original letter case is not preserved."
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "step=1, start=0",
          "out": "ACE",
          "run": { "dir": "encode", "params": { "step": "1", "start": "0" }, "match": "exact" }
        },
        {
          "in": "ACE",
          "param": "step=1, start=0",
          "out": "ABC",
          "run": { "dir": "decode", "params": { "step": "1", "start": "0" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c_i = (p_i \\pm (\\text{start} + i \\cdot \\text{step})) \\bmod 26,\\qquad i = 0, 1, 2, \\dots",
          "caption": "Arithmetic-progression Caesar shift modulo 26"
        }
      ],
      "aka": ["Progressive shift cipher", "Chiffre par décalages", "Arithmetic Caesar", "Trithemius-style shift", "Incremental shift", "Linear polyalphabetic"]
    }
  },
  "d1-unicode-shift": {
    "zh": {
      "what": "Unicode 码位移位（Unicode Shift）把移位运算直接施加在字符的 Unicode 标量码位上，可将拉丁文字移入亚美尼亚文、西里尔文、绘文字等其他 Unicode 区块以混淆视觉特征。",
      "principle": "遍历输入中的每个完整 Unicode 码位 `cp`，加密直接计算 `cp + shift`、解密计算 `cp - shift`（**不作模回绕**），若结果超出合法码位区间 `0..0x10FFFF` 则立即报错（默认 `shift=1234` 时，ASCII `dCode` 落入 `U+0536..` 亚美尼亚字母区 `ԶԕՁԶԷ`）。",
      "usage": "参数：`shift`（整数位移 `-1114111..1114111`，默认 `1234`）。\n\n```text\nshift=1234, 加密: dCode -> ԶԕՁԶԷ\nshift=1234, 解密: ԶԕՁԶԷ -> dCode\n```",
      "tips": [
        "若移位后恰好落在 UTF-16 代理区（`U+D800..U+DFFF`）或私有区，浏览器复制时可能产生替换符 `` 而破坏可逆性。",
        "观察密文所属 Unicode 区块偏移量（如全串集中落在亚美尼亚区 `U+0530` 左右，减去 ASCII 均值 `~100`）往往能直接猜出 `shift`。"
      ],
      "examples": [
        {
          "in": "dCode",
          "param": "shift=1234",
          "out": "ԶԕՁԶԷ",
          "run": { "dir": "encode", "params": { "shift": "1234" }, "match": "exact" }
        },
        {
          "in": "ԶԕՁԶԷ",
          "param": "shift=1234",
          "out": "dCode",
          "run": { "dir": "decode", "params": { "shift": "1234" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}' = \\mathrm{cp} \\pm s,\\qquad 0 \\le \\mathrm{cp}' \\le \\mathrm{0x10FFFF}",
          "caption": "无回绕 Unicode 标量码位加减平移"
        }
      ],
      "aka": ["Unicode 码位移位", "码位偏移密码", "Unicode 凯撒", "Unicode shift cipher", "Code point shift", "Chiffre décalage Unicode"]
    },
    "en": {
      "what": "Unicode Shift translates each character's Unicode code point by an integer offset, shifting plain Latin text into distant script blocks (such as Armenian, Cyrillic, or emoji) as a visual obfuscation.",
      "principle": "Iterates over Unicode code points and computes `cp + shift` on encode (`cp - shift` on decode) **without modular wraparound**. Any result outside `0..0x10FFFF` throws an error. With default `shift=1234`, ASCII `dCode` moves into the Armenian block (`ԶԕՁԶԷ`).",
      "usage": "Parameter: `shift` (integer in `-1114111..1114111`, default `1234`).\n\n```text\nshift=1234, encode: dCode -> ԶԕՁԶԷ\nshift=1234, decode: ԶԕՁԶԷ -> dCode\n```",
      "tips": [
        "Avoid shifts that land in the UTF-16 surrogate range (`U+D800..U+DFFF`), which cannot survive text normalization/copying cleanly.",
        "Estimating `cp(cipher) - cp('e')` quickly reveals the secret offset when ciphertext clusters in a single foreign script block."
      ],
      "examples": [
        {
          "in": "dCode",
          "param": "shift=1234",
          "out": "ԶԕՁԶԷ",
          "run": { "dir": "encode", "params": { "shift": "1234" }, "match": "exact" }
        },
        {
          "in": "ԶԕՁԶԷ",
          "param": "shift=1234",
          "out": "dCode",
          "run": { "dir": "decode", "params": { "shift": "1234" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\mathrm{cp}' = \\mathrm{cp} \\pm s,\\qquad 0 \\le \\mathrm{cp}' \\le \\mathrm{0x10FFFF}",
          "caption": "Non-wrapping Unicode code-point offset"
        }
      ],
      "aka": ["Unicode shift cipher", "Code point shift", "Chiffre décalage Unicode", "Unicode Caesar", "UTF codepoint offset", "Script-block shift"]
    }
  },
  "d1-wolseley": {
    "zh": {
      "what": "Wolseley 密码得名于 19 世纪末英国陆军元帅 Garnet Wolseley 爵士（常用于《Daily Telegraph》时代军事/游戏谜题），是一种结合关键词乱序表与首尾对合（Atbash 式反转）的可逆单表替换密码。",
      "principle": "先根据 `remove` 选项合并/剔除字母（默认删 `J` 并把 `J->I` 凑成 `25` 字母，或删 `V->U`、`W->V`、或不删保留 `26` 字母），再把 `key` 去重前置并按字母表补全得到乱序表 $T$（长度 $L=25$ 或 $26$）。加密与解密完全相同（自逆对合）：把字母在 $T$ 中的下标 $i$ 替换为 $T[L - 1 - i]$，非字母透传。",
      "usage": "参数：`key`（关键字，默认 `SECRET`）、`remove`（`J` 默认 / `V` / `W` / `none`）。加密与解密操作对称。\n\n```text\nkey=SECRET, remove=J: WOLSELEY <-> RFIZYIYE\n```",
      "tips": [
        "由于 $L - 1 - (L - 1 - i) = i$，Wolseley 是严格的自逆（对合）密码，用同一组参数再跑一次即可还原。",
        "标准 25 字母版（`remove=J`）会把原文中的 `J` 归并成 `I`，解码无法自动区分原字是 `I` 还是 `J`。"
      ],
      "examples": [
        {
          "in": "WOLSELEY",
          "param": "key=SECRET, remove=J",
          "out": "RFIZYIYE",
          "run": { "dir": "encode", "params": { "key": "SECRET", "remove": "J" }, "match": "exact" }
        },
        {
          "in": "RFIZYIYE",
          "param": "key=SECRET, remove=J",
          "out": "WOLSELEY",
          "run": { "dir": "decode", "params": { "key": "SECRET", "remove": "J" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "E(T_i) = T_{L - 1 - i},\\qquad E(E(T_i)) = T_i,\\quad L \\in \\{25, 26\\}",
          "caption": "基于关键词字母表首尾对称反转的对合替换"
        }
      ],
      "aka": ["Wolseley 密码", "Wolseley 对合替换", "关键词镜像替换", "Wolseley cipher", "Chiffre Wolseley", "Keyed Atbash involution"]
    },
    "en": {
      "what": "The Wolseley cipher, associated with 19th-century British Field Marshal Sir Garnet Wolseley, is a reciprocal (self-inverse) monoalphabetic substitution combining a keyed alphabet with Atbash-style end-to-end reversal.",
      "principle": "Depending on `remove` (`J` default with `J->I`, `V->U`, `W->V`, or `none`), constructs a `25`- or `26`-letter deduplicated keyed alphabet $T$. Encryption and decryption are identical involutions: each letter at index $i$ maps to $T[L - 1 - i]$, while non-letters pass through.",
      "usage": "Parameters: `key` (default `SECRET`), `remove` (`J` default, `V`, `W`, `none`).\n\n```text\nkey=SECRET, remove=J: WOLSELEY <-> RFIZYIYE\n```",
      "tips": [
        "Because $T[L - 1 - (L - 1 - i)] = T[i]$, Wolseley is self-reciprocal like Atbash.",
        "With `remove=J`, `I` and `J` collapse to the same slot and cannot be distinguished on decode."
      ],
      "examples": [
        {
          "in": "WOLSELEY",
          "param": "key=SECRET, remove=J",
          "out": "RFIZYIYE",
          "run": { "dir": "encode", "params": { "key": "SECRET", "remove": "J" }, "match": "exact" }
        },
        {
          "in": "RFIZYIYE",
          "param": "key=SECRET, remove=J",
          "out": "WOLSELEY",
          "run": { "dir": "decode", "params": { "key": "SECRET", "remove": "J" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "E(T_i) = T_{L - 1 - i},\\qquad E(E(T_i)) = T_i,\\quad L \\in \\{25, 26\\}",
          "caption": "Reciprocal keyed-alphabet reversal involution"
        }
      ],
      "aka": ["Wolseley cipher", "Chiffre Wolseley", "Reciprocal keyed substitution", "Keyed Atbash", "Involution alphabet cipher", "Victorian military cipher"]
    }
  },
  "d1-swagman": {
    "zh": {
      "what": "Swagman 密码是一种利用 $N \\times N$ 拉丁方阵（每行与每列均为 `1..N` 的一个排列）控制列内行序读取的周期性换位密码。",
      "principle": "校验 `grid` 是否为 `2..12` 阶合法拉丁方阵（每行、每列无重复 `1..N`）。编码去掉空白并转大写，用 `pad`（默认 `X`）补足到 $N$ 的倍数后**平分为 `N` 行**（每行 $C = L/N$ 列），对第 $c$ 列按方阵第 `c mod N` 列的数值由 `1` 到 `N` 排序读出各行字符。解密按相同列序把密文写回 $N \\times C$ 网格，`strip=true` 时剥除末尾填充字符。",
      "usage": "参数：`grid`（$N^2$ 位拉丁方阵数字串，默认 `1324341221434231`）、`pad`（默认 `X`）、`strip`（布尔，默认 `true`）。\n\n```text\ngrid=1324341221434231: DCODESWAGMANCIPHER -> DASHNECWAORCXGIDEPMX\n```",
      "tips": [
        "拉丁方阵每行每列都必须包含 `1..N` 不重复（目前网格参数只支持单个数字 `1..9`，故尽管提示 `2..12`，实际单数字写法在 $N \\le 9$ 最直接）。",
        "若原始明文尾部恰好带有字母 `X`，开启 `strip=true` 会一并去除，需要精确保留尾部时应关闭 `strip`。"
      ],
      "examples": [
        {
          "in": "DCODESWAGMANCIPHER",
          "param": "grid=1324341221434231, pad=X",
          "out": "DASHNECWAORCXGIDEPMX",
          "run": { "dir": "encode", "params": { "grid": "1324341221434231", "pad": "X" }, "match": "exact" }
        },
        {
          "in": "DASHNECWAORCXGIDEPMX",
          "param": "grid=1324341221434231, pad=X, strip=true",
          "out": "DCODESWAGMANCIPHER",
          "run": { "dir": "decode", "params": { "grid": "1324341221434231", "pad": "X", "strip": true }, "match": "exact" }
        }
      ],
      "aka": ["Swagman 密码", "拉丁方阵换位", "Swagman transposition", "Latin square cipher", "Chiffre Swagman", "Row-permutation transposition"]
    },
    "en": {
      "what": "The Swagman cipher is a transposition cipher controlled by an $N \\times N$ Latin square (each row and column a permutation of `1..N`) that permutes row readout per column.",
      "principle": "Validates `grid` as an $N \\times N$ Latin square. Encoding strips whitespace, uppercases, pads with `pad` (default `X`) to a multiple of $N$, splits text into $N$ equal rows, and reads each column $c$ in ascending order of `grid[r][c mod N]`. Decoding reverses the column order and optionally strips trailing `pad` characters when `strip=true`.",
      "usage": "Parameters: `grid` ($N^2$ digits, default `1324341221434231`), `pad` (default `X`), `strip` (boolean, default `true`).\n\n```text\nEncode: DCODESWAGMANCIPHER -> DASHNECWAORCXGIDEPMX\nDecode: DASHNECWAORCXGIDEPMX -> DCODESWAGMANCIPHER\n```",
      "tips": [
        "Every row and column of `grid` must contain `1..N` with no duplicates; single-digit parsing restricts practical grids to $N \\le 9$.",
        "Disable `strip` if legitimate plaintext ends with the `pad` character."
      ],
      "examples": [
        {
          "in": "DCODESWAGMANCIPHER",
          "param": "grid=1324341221434231, pad=X",
          "out": "DASHNECWAORCXGIDEPMX",
          "run": { "dir": "encode", "params": { "grid": "1324341221434231", "pad": "X" }, "match": "exact" }
        },
        {
          "in": "DASHNECWAORCXGIDEPMX",
          "param": "grid=1324341221434231, pad=X, strip=true",
          "out": "DCODESWAGMANCIPHER",
          "run": { "dir": "decode", "params": { "grid": "1324341221434231", "pad": "X", "strip": true }, "match": "exact" }
        }
      ],
      "aka": ["Swagman cipher", "Chiffre Swagman", "Latin square transposition", "Periodic column permutation", "Row-order transposition", "ACA Swagman"]
    }
  },
  "d1-grandpre": {
    "zh": {
      "what": "Grandpré 密码是法国密码学家（署名 Grandpré，19 世纪提出「10×10 方阵法 / Méthode de Carré 10×10」）设计的经典同音（Homophonic）坐标替换密码，通过 10 个 10 字母单词构造 100 格方阵使高频字母拥有多个密文坐标。",
      "principle": "将 `grid` 清理为恰好 `100` 个 `A-Z` 字母填入 `10×10` 方阵（默认内置 10 个 10 字母法英地名/词）。行列编号依次为 `1..9, 0`（即下标 `(r, c)` 对应数字 `(r+1) mod 10` 与 `(c+1) mod 10`）。注意实现差异：编码为每个字母缓存**首次出现**的坐标（确定性映射，不随机挑选同音坐标），而解密按空格分隔的两位数字 `(r, c)` 从方阵还原字符——因此同一明文可对应多种有效密文坐标。",
      "usage": "参数：`grid`（100 个 `A-Z` 字母的 10×10 方阵，默认内置原版方阵）。\n\n```text\n编码: GRANDPRE                -> 45 56 32 22 29 15 56 18\n解码: 73 09 78 22 29 15 03 88 -> GRANDPRE\n```",
      "tips": [
        "解码时任何合法同音坐标（如原版方阵中的 `73` 与 `45` 均为 `G`）都会正确还原出同一个明文字母。",
        "若密文两位数字没有空格分隔（如连写 16 位数字），需先每 2 位加空格再送入解码。"
      ],
      "examples": [
        {
          "in": "GRANDPRE",
          "out": "45 56 32 22 29 15 56 18",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "73 09 78 22 29 15 03 88",
          "out": "GRANDPRE",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\text{code}(r,c) = ((r+1)\\bmod 10)\\,((c+1)\\bmod 10),\\qquad 0 \\le r,c \\le 9",
          "caption": "10×10 方阵下标到 1..9,0 两位坐标的转换"
        }
      ],
      "aka": ["Grandpré 密码", "10×10 同音密码", "十词方阵密码", "Grandpré cipher", "Chiffre de Grandpré", "10x10 homophonic square"]
    },
    "en": {
      "what": "The Grandpré cipher (*Méthode de Carré 10×10*) is a classic 19th-century French homophonic substitution cipher built from ten 10-letter words arranged in a `10×10` grid so frequent letters have multiple coordinate pairs.",
      "principle": "Strips `grid` to `100` `A-Z` letters (defaulting to the classic 10×10 key words) indexed by `1..9, 0` (`(idx + 1) mod 10`). For deterministic execution, encoding picks the **first** coordinate found for each letter, while decoding accepts any valid space-separated 2-digit homophone `(r, c)` from the grid.",
      "usage": "Parameter: `grid` (100 `A-Z` letters; default classic 10×10 square).\n\n```text\nEncode: GRANDPRE                -> 45 56 32 22 29 15 56 18\nDecode: 73 09 78 22 29 15 03 88 -> GRANDPRE\n```",
      "tips": [
        "Different homophonic ciphertexts (such as `73 09...` vs `45 56...`) decode to the exact same plaintext `GRANDPRE`.",
        "Insert spaces between 2-digit coordinate pairs if your ciphertext is concatenated."
      ],
      "examples": [
        {
          "in": "GRANDPRE",
          "out": "45 56 32 22 29 15 56 18",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "73 09 78 22 29 15 03 88",
          "out": "GRANDPRE",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\text{code}(r,c) = ((r+1)\\bmod 10)\\,((c+1)\\bmod 10),\\qquad 0 \\le r,c \\le 9",
          "caption": "10×10 coordinate numbering using 1..9, 0"
        }
      ],
      "aka": ["Grandpré cipher", "Chiffre de Grandpré", "10x10 homophonic cipher", "Méthode de Carré 10x10", "Homophonic coordinates", "Ten-word grid cipher"]
    }
  },
  "d1-rozier": {
    "zh": {
      "what": "Rozier 密码是 19 世纪末法国军官 Rozier 上尉提出、并由 Félix Delastelle（1902《Traité élémentaire de cryptographie》）收录的维吉尼亚多表密码变体，利用密钥相邻两字母在方阵中的差值生成有效密钥流。",
      "principle": "对净化后的 $L$ 位大写关键字 $K$，按循环相邻差分计算每一位的有效移位量：$s_i = (K_{(i+1) \\bmod L} - K_i) \\bmod 26$。随后对明文中的每个 `A-Z` 字母做标准 Vigenère 加法 `(p + s_i) mod 26`（解密减 `s_i`），非字母原样保留、字母输出大写。\n\n在附图维吉尼亚方阵上的等效手工操作：先找明文字母所在列，沿该列向下找到密钥第 $i$ 位字母 $K_i$，再沿该行横向移动到密钥下一位字母 $K_{(i+1)\\bmod L}$，最后垂直向上读取顶部列标题即为密文字母。",
      "usage": "参数：`key`（初始关键字，默认 `DCODE`）。\n\n```text\nkey=DCODE, 加密: ROZIER -> QAOJDQ\nkey=DCODE, 解密: QAOJDQ -> ROZIER\n```",
      "tips": [
        "因为差分满足 $\\sum_{i=0}^{L-1} s_i \\equiv 0 \\pmod{26}$，有效移位向量在模 26 下之和必为 0，这是识别或验证 Rozier 派生密钥的关键结构特征。",
        "若关键字所有字母相同（如 `AAAA`），相邻差全为 0，密文将退化为明文大写。"
      ],
      "examples": [
        {
          "in": "ROZIER",
          "param": "key=DCODE",
          "out": "QAOJDQ",
          "run": { "dir": "encode", "params": { "key": "DCODE" }, "match": "exact" }
        },
        {
          "in": "QAOJDQ",
          "param": "key=DCODE",
          "out": "ROZIER",
          "run": { "dir": "decode", "params": { "key": "DCODE" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "s_i = (K_{(i+1)\\bmod L} - K_i) \\bmod 26,\\qquad c_j = (p_j \\pm s_{j \\bmod L}) \\bmod 26",
          "caption": "Rozier 相邻密钥差分与循环多表移位"
        }
      ],
      "aka": ["Rozier 密码", "差分维吉尼亚", "Rozier 变体多表", "Rozier cipher", "Chiffre Rozier", "Differential Vigenère"]
    },
    "en": {
      "what": "The Rozier cipher is a classic French Vigenère variant attributed to Captain Rozier (19th century, documented in Félix Delastelle's 1902 *Traité élémentaire de cryptographie*) that derives shifts from differences between consecutive keyword letters.",
      "principle": "Given an `A-Z` keyword $K$ of length $L$, computes cyclic adjacent differences $s_i = (K_{(i+1)\\bmod L} - K_i) \\bmod 26$, then encrypts letters with $(p_j + s_{j\\bmod L}) \\bmod 26$ (and subtracts for decryption).\n\nGeometrically on the attached Vigenère square: go down the plaintext column to $K_i$, move horizontally along that row to $K_{(i+1)\\bmod L}$, and read up to the top column header for the ciphertext letter.",
      "usage": "Parameter: `key` (default `DCODE`).\n\n```text\nkey=DCODE, encode: ROZIER -> QAOJDQ\nkey=DCODE, decode: QAOJDQ -> ROZIER\n```",
      "tips": [
        "Because the shifts are cyclic differences, their sum modulo 26 is always `0`.",
        "Any uniform keyword (such as `AAAA`) produces zero shifts and leaves letters unchanged."
      ],
      "examples": [
        {
          "in": "ROZIER",
          "param": "key=DCODE",
          "out": "QAOJDQ",
          "run": { "dir": "encode", "params": { "key": "DCODE" }, "match": "exact" }
        },
        {
          "in": "QAOJDQ",
          "param": "key=DCODE",
          "out": "ROZIER",
          "run": { "dir": "decode", "params": { "key": "DCODE" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "s_i = (K_{(i+1)\\bmod L} - K_i) \\bmod 26,\\qquad c_j = (p_j \\pm s_{j \\bmod L}) \\bmod 26",
          "caption": "Cyclic key differences driving Vigenère shifts"
        }
      ],
      "aka": ["Rozier cipher", "Chiffre Rozier", "Differential Vigenère", "Adjacent-difference cipher", "Vigenère variant", "Key-difference polyalphabetic"]
    }
  },
  "d1-cadran": {
    "zh": {
      "what": "墨西哥军密码盘（*Cadran de l'Armée Mexicaine*，墨西哥革命时期约 1914 年军用同心转盘密码）由 5 个同心圆盘组成：外盘固定 26 个字母，内侧 4 个可旋转圆盘分别刻有 `01..26`、`27..52`、`53..78`、`79..104` 编号（其中 `100` 简写为 `00`，`101..104` 为 4 个空位）。",
      "principle": "`key` 支持 4 个字母（如 `AAAA`，各字母代表每盘对齐字母 `A` 的偏置）或 8 位数字（每 2 位对应 1..4 盘的起始刻度，`00` 表 `100`）。加密时依据 `disk`（1..4）计算数字 `base_d + ((letterIdx - off_d) mod 26)`；若第 4 盘结果落入 `101..104` 空格位会显式报错提醒改用 1–3 盘。解密根据数字落入哪一盘的区间自动反推对应旋转盘上的字母（同字母可由不同盘给出同音编码）。",
      "usage": "参数：`key`（4 字母或 8 位数字，默认 `AAAA`）、`disk`（编码选盘 `1..4`，默认 `1`）。\n\n```text\nkey=AAAA, disk=1, 加密: DCODE -> 04 03 15 04 05\nkey=AAAA, 解密: 04 03 15 04 05 -> DCODE\n```",
      "tips": [
        "第 4 盘共 26 格对应 `79..104`，但 `101..104` 是空白格没有数字编码（`100` 写作 `00`），遇到 `101..104` 报错属装置物理规则。",
        "实际使用中加密方可在每个字母随机切换 1..4 盘形成同音密码；本工具编码固定使用所选 `disk`，解密能自动识别混盘密文。"
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "key=AAAA, disk=1",
          "out": "04 03 15 04 05",
          "run": { "dir": "encode", "params": { "key": "AAAA", "disk": "1" }, "match": "exact" }
        },
        {
          "in": "04 03 15 04 05",
          "param": "key=AAAA",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "key": "AAAA" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "n = B_d + ((i - o_d) \\bmod 26),\\qquad B = [1, 27, 53, 79]",
          "caption": "墨西哥军 4 内盘坐标与密钥旋转偏移关系"
        }
      ],
      "aka": ["墨西哥军密码盘", "Cadran 密码盘", "四盘同心密码", "Mexican Army cipher disk", "Cadran armée mexicaine", "Concentric disk cipher"]
    },
    "en": {
      "what": "The Mexican Army Cipher Disk (*Cadran de l'Armée Mexicaine*, used during the Mexican Revolution c. 1914) uses five concentric disks: a fixed outer 26-letter ring and four rotating inner number rings covering `01..26`, `27..52`, `53..78`, and `79..104` (`100` written `00`, `101..104` blank).",
      "principle": "Accepts a 4-letter key (e.g., `AAAA`) or 8-digit starting-position key to set offsets $o_0..o_3$. Encoding on `disk` $d \\in \\{1..4\\}$ outputs $B_d + ((i - o_{d-1}) \\bmod 26)$ (`100 -> 00`), rejecting `101..104` blank slots on disk 4. Decoding automatically identifies which ring each 2-digit token belongs to, supporting multi-disk homophonic ciphertexts.",
      "usage": "Parameters: `key` (4 letters or 8 digits, default `AAAA`), `disk` (`1..4`, default `1`).\n\n```text\nkey=AAAA, disk=1, encode: DCODE -> 04 03 15 04 05\nkey=AAAA,         decode: 04 03 15 04 05 -> DCODE\n```",
      "tips": [
        "Disk 4 slots `101..104` are unnumbered blanks; if encoding hits them, choose disk 1, 2, or 3.",
        "While encoding emits codes from one selected disk, decoding handles ciphertexts mixing all four disks."
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "key=AAAA, disk=1",
          "out": "04 03 15 04 05",
          "run": { "dir": "encode", "params": { "key": "AAAA", "disk": "1" }, "match": "exact" }
        },
        {
          "in": "04 03 15 04 05",
          "param": "key=AAAA",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "key": "AAAA" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "n = B_d + ((i - o_d) \\bmod 26),\\qquad B = [1, 27, 53, 79]",
          "caption": "Mexican Army 4-disk offset encoding formula"
        }
      ],
      "aka": ["Mexican Army cipher disk", "Cadran cipher", "Cadran armée mexicaine", "Four-ring cipher disk", "Homophonic disk cipher", "Concentric wheel cipher"]
    }
  },
  "d1-nomenclature": {
    "zh": {
      "what": "Nomenclature 词表替换（代号本 / Substitution par Mots）起源于文艺复兴时期的外交密电，用预先约定的词表把明文字母或词组替换为看似正常的单词或代号。",
      "principle": "解析 `map` 参数中的 `字母=代号词` 对照表（按行或分号分隔，严格要求字母与词均不可重复以保证可逆）。加密仅处理 `A-Z` 字母（忽略空白与其他字符），逐字母查表输出空格分隔的词串；解密按空白/逗号/分号分词并严格区分大小写精确反查字母。缺少任一出现的字母或词都会显式报错。",
      "usage": "参数：`map`（每行一条 `A=词` 对照表，默认内置 `A..E` 北约音标前 5 项）。\n\n```text\nmap=\"A=Alpha\\nB=Bravo\\nC=Charlie\", 加密: ABC -> Alpha Bravo Charlie\n```",
      "tips": [
        "自定义 `map` 时务必确保映射词不含空格且相互不重复，同时大小写必须与密文词完全一致。",
        "与真正在历史外交档案中对整词、人名地名编号的庞大 Nomenclature 密本不同，本工具专注于按单字母 `A-Z` 的可逆词表替换。"
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "map=A=Alpha;B=Bravo;C=Charlie",
          "out": "Alpha Bravo Charlie",
          "run": { "dir": "encode", "params": { "map": "A=Alpha\nB=Bravo\nC=Charlie" }, "match": "exact" }
        },
        {
          "in": "Alpha Bravo Charlie",
          "param": "map=A=Alpha;B=Bravo;C=Charlie",
          "out": "ABC",
          "run": { "dir": "decode", "params": { "map": "A=Alpha\nB=Bravo\nC=Charlie" }, "match": "exact" }
        }
      ],
      "aka": ["Nomenclature 词表替换", "词汇替换密码", "代号对照替换", "Nomenclature cipher", "Word substitution cipher", "Chiffre nomenclature"]
    },
    "en": {
      "what": "Nomenclature (word-list substitution) dates back to Renaissance diplomatic ciphers, replacing letters or plaintext units with innocent-looking code words from a shared lookup table.",
      "principle": "Parses `letter=word` lines (or semicolon-separated pairs) from `map`, enforcing one-to-one uniqueness for both keys and words. Encoding skips non-`A..Z` characters and joins mapped words with spaces; decoding splits tokens on whitespace/commas/semicolons (case-sensitive on code words) and inverts the map.",
      "usage": "Parameter: `map` (lines of `A=Word`, defaults to `A..E` NATO phonetic words).\n\n```text\nmap: A=Alpha / B=Bravo / C=Charlie\nABC <-> Alpha Bravo Charlie\n```",
      "tips": [
        "Code words cannot contain spaces and are matched case-sensitively during decoding.",
        "This implementation performs 1-to-1 single-letter word substitution rather than multi-word diplomatic codebooks."
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "map=A=Alpha;B=Bravo;C=Charlie",
          "out": "Alpha Bravo Charlie",
          "run": { "dir": "encode", "params": { "map": "A=Alpha\nB=Bravo\nC=Charlie" }, "match": "exact" }
        },
        {
          "in": "Alpha Bravo Charlie",
          "param": "map=A=Alpha;B=Bravo;C=Charlie",
          "out": "ABC",
          "run": { "dir": "decode", "params": { "map": "A=Alpha\nB=Bravo\nC=Charlie" }, "match": "exact" }
        }
      ],
      "aka": ["Nomenclature cipher", "Word substitution cipher", "Substitution par mots", "Chiffre nomenclature", "Codebook letter map", "Dictionary substitution"]
    }
  },
  "d1-modulo": {
    "zh": {
      "what": "模 N 同音密码（Modulo Cipher）利用整数同余类的多对一特性隐藏 A1Z26 序号或余数：同一字母可编码为任意满足 $c \\equiv r \\pmod N$ 的整数，从而产生看似毫无规律的大数序列。",
      "principle": "编码对 `A-Z` 字母先取 A1Z26 序号 `1..26`，再输出 `rank + k * N`（非字母原样保留，空格连接）；默认 `N=26, k=100` 时 `DCODE -> 2604 2603 2615 2604 2605`。解密按空白/逗号/分号拆分数字 token 并统一计算非负余数 $r = c \\bmod N$：当 `N=26` 时把 `1..25` 映射为 `A..Y`、余数 `0` 映射为 `Z`（无分隔拼接输出）；当 `N != 26` 时直接输出空格分隔的余数序列。",
      "usage": "参数：`N`（模数 `2..100000`，默认 `26`）、`k`（编码乘数 `0..1000000`，默认 `100`）。\n\n```text\nN=26, k=100, 加密: DCODE -> 2604 2603 2615 2604 2605\nN=26,        解密: 654 965 561 732 941 -> DCODE\n```",
      "tips": [
        "解密无需知道乘数 $k$，哪怕密文每个数字选用了不同的随机同余倍数（如 `654 965 561 732 941`），只要模 `26` 余数相同都能直接解出 `DCODE`。",
        "注意仅在 `N=26` 时解码会自动转回 `A-Z` 字母，若 `N=27` 或其他模数，解密输出的是十进制余数。"
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "N=26, k=100",
          "out": "2604 2603 2615 2604 2605",
          "run": { "dir": "encode", "params": { "N": "26", "k": "100" }, "match": "exact" }
        },
        {
          "in": "654 965 561 732 941",
          "param": "N=26",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "N": "26" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c = r + kN,\\qquad r = ((c \\bmod N) + N) \\bmod N",
          "caption": "同余类多对一编码与模 N 还原"
        }
      ],
      "aka": ["模 N 同音密码", "同余密码", "Modulo 密码", "Modulo cipher", "Congruence homophonic cipher", "Chiffre modulo"]
    },
    "en": {
      "what": "The Modulo cipher exploits modular congruence classes to hide A1Z26 ranks or residues: any integer congruent to $r \\pmod N$ decodes to the same value, enabling randomized homophonic number sequences.",
      "principle": "Encoding maps `A-Z` to `1..26` and emits `rank + k * N` (`N=26, k=100` by default). Decoding computes $((c \\bmod N) + N) \\bmod N$ for each integer token: when `N=26`, residues `1..25` map to `A..Y` and `0` maps to `Z` (joined without spaces); for other `N`, space-separated residues are returned.",
      "usage": "Parameters: `N` (`2..100000`, default `26`), `k` (`0..1000000`, default `100`).\n\n```text\nN=26, k=100, encode: DCODE -> 2604 2603 2615 2604 2605\nN=26,        decode: 654 965 561 732 941 -> DCODE\n```",
      "tips": [
        "Decryption does not need `k` and works even when every ciphertext token uses a different multiple of `N`.",
        "Only `N=26` converts residues back to letters automatically."
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "N=26, k=100",
          "out": "2604 2603 2615 2604 2605",
          "run": { "dir": "encode", "params": { "N": "26", "k": "100" }, "match": "exact" }
        },
        {
          "in": "654 965 561 732 941",
          "param": "N=26",
          "out": "DCODE",
          "run": { "dir": "decode", "params": { "N": "26" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c = r + kN,\\qquad r = ((c \\bmod N) + N) \\bmod N",
          "caption": "Homophonic modular congruence encoding and residue recovery"
        }
      ],
      "aka": ["Modulo cipher", "Chiffre modulo", "Modular congruence cipher", "Homophonic modulo A1Z26", "Residue class cipher", "Modulo 26 numbers"]
    }
  },
  "e1-mult-vigenere": {
    "zh": {
      "what": "乘法维吉尼亚密码（Multiplication Vigenère）是用整数乘法替代标准维吉尼亚加法的多表数字密码：先把消息转为数字序列（如 A1Z26 或 ASCII），再按循环数字密钥逐项相乘。",
      "principle": "将消息与参数 `key` 按空白/逗号/分号解析为安全整数数组（数量上限 `20000`；密钥不能包含 `0`，否则乘法不可逆）。加密逐项输出 $m_i \\cdot k_{i \\bmod L}$ 并校验 JS 安全整数不溢出；解密逐项检查能否被 $k_{i \\bmod L}$ 整除，不能整除即报错。",
      "usage": "参数：`key`（必填整数列表，空格或逗号分隔，如 `3 12 5`）。输入同样为整数序列。\n\n```text\nkey=3 12 5, 加密: 4 3 15 4 5 -> 12 36 75 12 60\nkey=3 12 5, 解密: 12 36 75 12 60 -> 4 3 15 4 5\n```",
      "tips": [
        "本工具直接作用于整数（不自动做字母→A1Z26 转换，也不取模 26），因此乘积会随密钥直接放大。",
        "若遇到大数且整除校验成立，注意每个密文数字的公因子往往直接暴露对应位置密钥的倍数关系。"
      ],
      "examples": [
        {
          "in": "4 3 15 4 5",
          "param": "key=3 12 5",
          "out": "12 36 75 12 60",
          "run": { "dir": "encode", "params": { "key": "3 12 5" }, "match": "exact" }
        },
        {
          "in": "12 36 75 12 60",
          "param": "key=3 12 5",
          "out": "4 3 15 4 5",
          "run": { "dir": "decode", "params": { "key": "3 12 5" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c_i = m_i \\cdot k_{i \\bmod L},\\qquad m_i = \\frac{c_i}{k_{i \\bmod L}},\\quad k_{i \\bmod L} \\ne 0",
          "caption": "无模循环整数乘法加密与整除还原"
        }
      ],
      "aka": ["乘法维吉尼亚", "整数乘积多表密码", "Multiplication Vigenère", "Multiplicative Vigenère", "Chiffre multiplication Vigenère", "Periodic integer multiplier"]
    },
    "en": {
      "what": "Multiplication Vigenère replaces modular addition with element-wise integer multiplication over a numeric message (such as A1Z26 or ASCII codes) and a repeating integer key.",
      "principle": "Parses both message and `key` into safe integers (up to `20000` items; zero keys are forbidden). Encoding multiplies $c_i = m_i \\cdot k_{i \\bmod L}$ (checking safe integer bounds); decoding verifies exact divisibility $k_{i \\bmod L} \\mid c_i$ and divides.",
      "usage": "Parameter: `key` (required space/comma-separated non-zero integers, e.g. `3 12 5`).\n\n```text\nkey=3 12 5, encode: 4 3 15 4 5 -> 12 36 75 12 60\nkey=3 12 5, decode: 12 36 75 12 60 -> 4 3 15 4 5\n```",
      "tips": [
        "Operates directly on integer lists without A1Z26 conversion or modulo-$26$ reduction.",
        "Greatest common divisors across positions at distance $L$ quickly leak key multipliers."
      ],
      "examples": [
        {
          "in": "4 3 15 4 5",
          "param": "key=3 12 5",
          "out": "12 36 75 12 60",
          "run": { "dir": "encode", "params": { "key": "3 12 5" }, "match": "exact" }
        },
        {
          "in": "12 36 75 12 60",
          "param": "key=3 12 5",
          "out": "4 3 15 4 5",
          "run": { "dir": "decode", "params": { "key": "3 12 5" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "c_i = m_i \\cdot k_{i \\bmod L},\\qquad m_i = \\frac{c_i}{k_{i \\bmod L}},\\quad k_{i \\bmod L} \\ne 0",
          "caption": "Repeating integer multiplication and exact division"
        }
      ],
      "aka": ["Multiplication Vigenère", "Multiplicative Vigenère", "Chiffre multiplication Vigenère", "Numeric key multiplication", "Periodic scaling cipher", "Integer Vigenère"]
    }
  },
  "e1-cesar-progressif": {
    "zh": {
      "what": "递进凯撒密码（Code César Progressif）是支持多档换挡策略的凯撒扩展密码，每处理一个字符、一个单词或每 `N` 个字母后移位量按公差 `step` 递增，同时完整保留原字母大小写与非字母字符。",
      "principle": "对每个 `A-Z/a-z` 字母保留其大小写并按当前索引计算移位：`char` 模式（默认）第 $i$ 个字母移位 $\\text{start} + i \\cdot \\text{step}$；`word` 模式按第 $w$ 个连续字母词移位 $\\text{start} + w \\cdot \\text{step}$；`nth` 模式每 `n` 个字母换挡一次，移位 $\\text{start} + \\lfloor i/n \\rfloor \\cdot \\text{step}$。默认 `start=1, step=1`（与传统 `start=0` 区分）。",
      "usage": "参数：`step`（递进步长，默认 `1`）、`start`（起始位移，默认 `1`）、`mode`（`char` 默认 / `word` / `nth`）、`n`（`nth` 模式每 $N$ 字符换挡，默认 `1`）。\n\n```text\nstep=1, start=3, mode=char: AAA -> DEF / DEF -> AAA\n```",
      "tips": [
        "注意默认 `start` 为 `1`（而非 `0`）；需要 `0, 1, 2, ...` 移位时请显式把 `start` 设为 `0`。",
        "`word` 模式很适合识别同一单词内部使用同一凯撒位移、但词与词之间移位等差递增的 CTF 题。"
      ],
      "examples": [
        {
          "in": "AAA",
          "param": "step=1, start=3, mode=char",
          "out": "DEF",
          "run": { "dir": "encode", "params": { "step": "1", "start": "3", "mode": "char" }, "match": "exact" }
        },
        {
          "in": "DEF",
          "param": "step=1, start=3, mode=char",
          "out": "AAA",
          "run": { "dir": "decode", "params": { "step": "1", "start": "3", "mode": "char" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "s(k) = \\text{start} + \\text{step} \\cdot k,\\qquad k = \\begin{cases} i & \\text{char} \\\\ w & \\text{word} \\\\ \\lfloor i/n \\rfloor & \\text{nth} \\end{cases}",
          "caption": "三种递进凯撒换挡策略的位移公式（模 26）"
        }
      ],
      "aka": ["递进凯撒密码", "按词递进凯撒", "分段递增凯撒", "Progressive Caesar", "Code César progressif", "Stepped Caesar cipher"]
    },
    "en": {
      "what": "Progressive Caesar (*Code César Progressif*) generalizes progressive shifting with selectable stepping granularity—per character, per word, or every `N` letters—while preserving original letter case and punctuation.",
      "principle": "Each ASCII letter shifts modulo 26 by `start + step * k` (case-preserving), where `k` is the 0-based letter index (`char`), word index (`word`), or `floor(i / n)` (`nth`). Unlike `d1-progressive-caesar`, `start` defaults to `1`.",
      "usage": "Parameters: `step` (default `1`), `start` (default `1`), `mode` (`char` default, `word`, `nth`), `n` (group size for `nth`, default `1`).\n\n```text\nstep=1, start=3, mode=char: AAA -> DEF / DEF -> AAA\n```",
      "tips": [
        "Set `start=0` explicitly if you want the first letter unshifted (`0, 1, 2, ...`).",
        "In `word` mode, every letter within a single word shares the same Caesar shift."
      ],
      "examples": [
        {
          "in": "AAA",
          "param": "step=1, start=3, mode=char",
          "out": "DEF",
          "run": { "dir": "encode", "params": { "step": "1", "start": "3", "mode": "char" }, "match": "exact" }
        },
        {
          "in": "DEF",
          "param": "step=1, start=3, mode=char",
          "out": "AAA",
          "run": { "dir": "decode", "params": { "step": "1", "start": "3", "mode": "char" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "s(k) = \\text{start} + \\text{step} \\cdot k,\\qquad k = \\begin{cases} i & \\text{char} \\\\ w & \\text{word} \\\\ \\lfloor i/n \\rfloor & \\text{nth} \\end{cases}",
          "caption": "Shift schedule for char, word, and nth stepping modes"
        }
      ],
      "aka": ["Progressive Caesar", "Code César progressif", "Per-word Caesar shift", "Block-stepped Caesar", "Trithemius progressive", "Case-preserving progressive shift"]
    }
  },
  "d4-diffie-hellman": {
    "zh": {
      "what": "Diffie–Hellman（DH）密钥交换由 Whitfield Diffie 与 Martin Hellman 于 1976 年提出，是公钥密码学的奠基协议，使通信双方在不安全信道上仅通过公开参数即可协商出相同的共享密钥。",
      "principle": "以 `BigInt` 快速模幂 `powmodBig` 计算公钥 $A = g^a \\bmod p$、$B = g^b \\bmod p$ 与共享密钥 $K = B^a \\bmod p = A^b \\bmod p$（校验 $p>2, g>1, a,b>0$ 与双方一致）。注意：本演示工具接受任意满足大小下界的整数 $p$ 而不强制检验 $p$ 是否为素数或 $g$ 是否为本原元，且不应用于生产安全参数验证。",
      "usage": "参数：`p`（模数，默认 `23`）、`g`（底数/生成元，默认 `5`）、`a`（甲方私钥，默认 `6`）、`b`（乙方私钥，默认 `15`）。主输入可留空。\n\n```text\np=23, g=5, a=6, b=15 -> A = 8, B = 19, 共享密钥 = 2\n```",
      "tips": [
        "参数全在参数框填写即可，主输入内容不参与运算。",
        "小模数（如 `p=23`）只适合教学演算；实际安全的有限域 DH 需要 2048-bit 以上安全素数或椭圆曲线 ECDH。"
      ],
      "examples": [
        {
          "in": "",
          "param": "p=23, g=5, a=6, b=15",
          "out": "p=23 g=5\nA = g^a mod p = 8\nB = g^b mod p = 19\n共享密钥 = 2",
          "run": { "dir": "run", "params": { "p": "23", "g": "5", "a": "6", "b": "15" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "A = g^a \\bmod p,\\quad B = g^b \\bmod p,\\qquad K = B^a \\bmod p = A^b \\bmod p = g^{ab} \\bmod p",
          "caption": "Diffie–Hellman 公钥派生与共享密钥一致关系"
        }
      ],
      "aka": ["Diffie-Hellman 密钥交换", "DH 密钥协商", "离散对数密钥交换", "Diffie-Hellman key exchange", "DH protocol", "Echange de clés DH"]
    },
    "en": {
      "what": "Diffie–Hellman key exchange (Whitfield Diffie and Martin Hellman, 1976) is the foundational public-key protocol enabling two parties to derive a shared secret over an insecure channel.",
      "principle": "Uses `BigInt` modular exponentiation to compute public keys $A = g^a \\bmod p$, $B = g^b \\bmod p$, and shared secret $K = B^a \\bmod p = A^b \\bmod p$ (requiring $p>2, g>1, a,b>0$). For demonstration simplicity, primality of $p$ and primitive-root order of $g$ are not enforced.",
      "usage": "Parameters: `p` (`23`), `g` (`5`), `a` (`6`), `b` (`15`). Main input is ignored.\n\n```text\np=23, g=5, a=6, b=15 -> A = 8, B = 19, shared secret = 2\n```",
      "tips": [
        "Small primes such as `p=23` are strictly pedagogical; real finite-field DH requires 2048-bit+ safe primes.",
        "Verify $g$ is a primitive root modulo $p$ when designing valid CTF DH parameters."
      ],
      "examples": [
        {
          "in": "",
          "param": "p=23, g=5, a=6, b=15",
          "out": "p=23 g=5\nA = g^a mod p = 8\nB = g^b mod p = 19\n共享密钥 = 2",
          "run": { "dir": "run", "params": { "p": "23", "g": "5", "a": "6", "b": "15" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "A = g^a \\bmod p,\\quad B = g^b \\bmod p,\\qquad K = B^a \\bmod p = A^b \\bmod p = g^{ab} \\bmod p",
          "caption": "Diffie–Hellman public keys and shared secret derivation"
        }
      ],
      "aka": ["Diffie-Hellman key exchange", "DH key agreement", "Echange de clés Diffie-Hellman", "Discrete log key exchange", "Modular exponentiation DH", "DH calculator"]
    }
  },
  "d4-cipher-identify": {
    "zh": {
      "what": "密码识别器（Cipher Identifier）根据密文的字符集组成、长度模数与转义结构，快速筛选出最可能的常见编码或古典密码候选并按置信度排序。",
      "principle": "按内置 16 条正则与结构规则打分：覆盖 Morse（`. - /` 95%）、二进制（`0/1` 90%）、URL `%XX` 与 Unicode `\\uXXXX`（85%）、盲文 `U+2800..28FF`（85%）、Hex / HTML 实体 / DNA-RNA（80%）、Base64 / ADFGX / ADFGVX（75%）、Base32 / Bacon（5 的倍数 A/B）/ ASCII 十进制（70%）、Polybius（偶数个 1-5，65%）、Base58 与 ROT13（英文高频词增量命中，60%）。仅作启发式初筛，不执行暴力解密。",
      "usage": "无参数。输入待检测密文或编码样本，返回降序排列的候选列表。\n\n```text\n输入: .- -... -.-. -> Morse (95%) — 仅含 . - / 空格\n```",
      "tips": [
        "短样本或字符集重叠严重（如全大写 hex 与 Base32/Base64）时可能同时出现多个高分候选，应结合长度对齐与词频进一步验证。",
        "ROT13 规则仅在纯英文字母中检测常见英文停用词增量，若原文是非英语或无空格串则不会触发。"
      ],
      "examples": [
        {
          "in": ".- -... -.-.",
          "out": "Morse (95%) — 仅含 . - / 空格",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["密码识别", "编码指纹检测", "密文类型识别", "Cipher identifier", "Encoding detector", "Reconnaître un chiffrement"]
    },
    "en": {
      "what": "Cipher Identifier heuristically ranks likely encodings and classical ciphers based on ciphertext alphabet, length divisibility, and escape patterns.",
      "principle": "Tests 16 built-in rules covering Morse (95%), Binary (90%), URL `%XX` / Unicode `\\uXXXX` / Braille (85%), Hex / HTML entities / DNA-RNA (80%), Base64 / ADFGX / ADFGVX (75%), Base32 / Bacon / ASCII decimal (70%), Polybius (65%), and Base58 / ROT13 word-hit gain (60%). Provides ranked triage only without cracking.",
      "usage": "No parameters. Enter ciphertext to receive sorted candidate matches.\n\n```text\nInput: .- -... -.-. -> Morse (95%) — 仅含 . - / 空格\n```",
      "tips": [
        "Short or overlapping alphabets (e.g., uppercase Hex vs Base32) can trigger multiple candidates.",
        "ROT13 detection checks for English stopword gains on pure alphabetic text."
      ],
      "examples": [
        {
          "in": ".- -... -.-.",
          "out": "Morse (95%) — 仅含 . - / 空格",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Cipher identifier", "Encoding detector", "Ciphertext analyzer", "Reconnaître un chiffrement", "Format classifier", "Crypto triage"]
    }
  },
  "d4-caesar-box": {
    "zh": {
      "what": "凯撒方阵（Caesar Box / Carré de César）是一种历史可追溯至古罗马时期的无密钥矩形换位密码，通过按行写入固定宽度矩形再按列读出打乱字符顺序。",
      "principle": "给定方阵宽度 `size`（`2..100`，默认 `3`），令行数 $R = \\lceil L / \\text{size} \\rceil$：加密按行从左到右填入 $R \\times \\text{size}$ 矩形（末行空余位留空 `null` 不填字符），再按列从上到下读出全部非空字符。解密根据 `r * size + c < L` 还原真实有效格位置，按列回填后按行读回原文本。保留空格与所有原字符。",
      "usage": "参数：`size`（每行列数 `2..100`，默认 `3`）。加密输入明文，解密输入密文。\n\n```text\nsize=3, 加密: HELLOWORLD -> HLODEORLWL\nsize=3, 解密: HLODEORLWL -> HELLOWORLD\n```",
      "tips": [
        "传统教科书定义取 $n = \\lceil \\sqrt{L} \\rceil$ 作正方形边长，本工具允许手动指定任意宽度 `size` 以适配长方形网格。",
        "由于不移除空格且保留所有符号，若密文先去掉了空格，解密前请确认原文长度与是否含有空白占位。"
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "param": "size=3",
          "out": "HLODEORLWL",
          "run": { "dir": "encode", "params": { "size": "3" }, "match": "exact" }
        },
        {
          "in": "HLODEORLWL",
          "param": "size=3",
          "out": "HELLOWORLD",
          "run": { "dir": "decode", "params": { "size": "3" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "R = \\left\\lceil \\frac{L}{\\text{size}} \\right\\rceil,\\qquad \\text{cell}(r,c) \\text{ valid} \\iff r \\cdot \\text{size} + c < L",
          "caption": "凯撒矩形的行数与末行不规则有效格边界"
        }
      ],
      "aka": ["凯撒方阵", "罗马矩形换位", "无密钥列换位", "Caesar box", "Square cipher", "Chiffre carré de César"]
    },
    "en": {
      "what": "Caesar Box (*Carré de César*) is a classic keyless transposition cipher dating to antiquity that writes plaintext row-by-row into a fixed-width rectangle and reads it out column-by-column.",
      "principle": "Given width `size` (`2..100`, default `3`), computes rows $R = \\lceil L / \\text{size} \\rceil$. Encoding fills rows left-to-right (leaving trailing slots `null` without padding) and reads columns top-to-bottom. Decoding refills only valid positions satisfying `r * size + c < L` and reads rows back.",
      "usage": "Parameter: `size` (column count `2..100`, default `3`).\n\n```text\nsize=3, encode: HELLOWORLD -> HLODEORLWL\nsize=3, decode: HLODEORLWL -> HELLOWORLD\n```",
      "tips": [
        "Unlike strict square-root Caesar Boxes, `size` lets you test any rectangular width.",
        "Whitespace and punctuation are transposed rather than stripped."
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "param": "size=3",
          "out": "HLODEORLWL",
          "run": { "dir": "encode", "params": { "size": "3" }, "match": "exact" }
        },
        {
          "in": "HLODEORLWL",
          "param": "size=3",
          "out": "HELLOWORLD",
          "run": { "dir": "decode", "params": { "size": "3" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "R = \\left\\lceil \\frac{L}{\\text{size}} \\right\\rceil,\\qquad \\text{cell}(r,c) \\text{ valid} \\iff r \\cdot \\text{size} + c < L",
          "caption": "Grid row count and ragged last-row cell condition"
        }
      ],
      "aka": ["Caesar box", "Chiffre carré de César", "Rectangle transposition", "Scytale-style grid", "Keyless columnar", "Matrix transposition"]
    }
  },
  "d4-ubchi": {
    "zh": {
      "what": "Übchi（Ubchi）是第一次世界大战初期（1914 年）德军使用的著名双列换位密码（Double Columnar Transposition），同一关键词连续执行两次列换位以大幅打散字符相邻关系。",
      "principle": "提取 `key` 中的 `A-Z` 字母（至少 `2` 个，同字母按出现位置先后排秩），加密依次执行两遍标准不完全列换位：`columnar(columnar(text, key), key)`；解密逆序执行两遍逆列换位。诚实说明：历史上德军实际在两次换位之间会按关键词词数插入若干空字（nulls）防止已知长度对齐攻击，本纯算法实现**不插空字**，属于严格可逆的同密钥双列换位核心。",
      "usage": "参数：`key`（不少于 2 字母的关键词，默认 `SECRET`）。保留空格与大小写。\n\n```text\nkey=SECRET, 加密: ATTACKATDAWN -> TADACKTATAWN\nkey=SECRET, 解密: TADACKTATAWN -> ATTACKATDAWN\n```",
      "tips": [
        "由于两次使用同一个关键词的列序，若长度恰好是密钥长度的整数倍，其整体等价于单次定长置换；非整数倍的参差末行才是强扰乱的关键。",
        "若遇到真实一战历史题含末尾随机补字，解密后末尾多出的几个字母可能是当年插入的 nulls。"
      ],
      "examples": [
        {
          "in": "ATTACKATDAWN",
          "param": "key=SECRET",
          "out": "TADACKTATAWN",
          "run": { "dir": "encode", "params": { "key": "SECRET" }, "match": "exact" }
        },
        {
          "in": "TADACKTATAWN",
          "param": "key=SECRET",
          "out": "ATTACKATDAWN",
          "run": { "dir": "decode", "params": { "key": "SECRET" }, "match": "exact" }
        }
      ],
      "aka": ["Ubchi 密码", "Übchi 双换位", "一战德军双列换位", "Ubchi cipher", "Double columnar transposition", "Chiffre Ubchi"]
    },
    "en": {
      "what": "Übchi is the WWI German double columnar transposition cipher used in 1914, applying columnar transposition twice with the same keyword.",
      "principle": "Derives column ranks from `key` (at least `2` `A-Z` letters, ties broken left-to-right) and applies standard incomplete columnar transposition twice: `columnar(columnar(text, key), key)` (`columnarDecode` twice on decode). Note: historical WWI Übchi inserted null characters between passes, whereas this deterministic codec omits nulls so encryption and decryption are exact inverses.",
      "usage": "Parameter: `key` (`>= 2` letters, default `SECRET`). Preserves spaces and case.\n\n```text\nkey=SECRET, encode: ATTACKATDAWN -> TADACKTATAWN\nkey=SECRET, decode: TADACKTATAWN -> ATTACKATDAWN\n```",
      "tips": [
        "Ragged last rows break periodic alignment between the two transposition passes.",
        "If solving a historical puzzle that inserted nulls between passes, inspect trailing decoded letters."
      ],
      "examples": [
        {
          "in": "ATTACKATDAWN",
          "param": "key=SECRET",
          "out": "TADACKTATAWN",
          "run": { "dir": "encode", "params": { "key": "SECRET" }, "match": "exact" }
        },
        {
          "in": "TADACKTATAWN",
          "param": "key=SECRET",
          "out": "ATTACKATDAWN",
          "run": { "dir": "decode", "params": { "key": "SECRET" }, "match": "exact" }
        }
      ],
      "aka": ["Ubchi cipher", "Übchi cipher", "Chiffre Ubchi", "Double columnar transposition", "WWI German cipher", "Repeated columnar"]
    }
  },
  "d4-spiral": {
    "zh": {
      "what": "螺旋方阵密码（Spiral Cipher / Chiffre par Écriture Spirale）是一种几何路径换位密码，把文本按顺时针由外向内旋入正方形网格，再按常规行序读出。",
      "principle": "构造最小正方形网格使边长 $s = \\lceil \\sqrt{L} \\rceil$，按从左上角出发顺时针向内的螺旋路径坐标序列 `spiralOrder(s)` 依次填入前 $L$ 个字符（未填到的内圈格留 `null`），最后逐行从左到右读出非空字符。解密根据前 $L$ 个螺旋坐标建立有效格掩码，先把密文按行填入有效格，再沿螺旋路径读回明文。",
      "usage": "无参数。加密输入任意文本；解密输入对应长度的螺旋密文。\n\n```text\n加密: HELLOWORLD -> HELLOWDLRO (4×4 网格写入前 10 格)\n解密: HELLOWDLRO -> HELLOWORLD\n```",
      "tips": [
        "本工具固定采用「左上角起点、顺时针由外向内写入、逐行读出」约定；若题目采用逆时针或由内向外，请尝试反转输入后再试或使用路径读写。",
        "由于 $4 \\times 4$ 可容纳 16 字符而 `HELLOWORLD` 仅 10 字符，字符尚未绕完外圈即结束，故首行与末行呈部分镜像特征。"
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "out": "HELLOWDLRO",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "HELLOWDLRO",
          "out": "HELLOWORLD",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "s = \\left\\lceil \\sqrt{L} \\right\\rceil,\\qquad |\\text{grid}| = s^2 \\ge L",
          "caption": "最小正方形螺旋方阵边长"
        }
      ],
      "aka": ["螺旋方阵", "螺旋路径换位", "顺时针螺旋写入", "Spiral cipher", "Spiral transposition", "Chiffre spirale"]
    },
    "en": {
      "what": "The Spiral cipher (*Chiffre par Écriture Spirale*) is a geometric route transposition that writes text clockwise from the outside inward into a square matrix and reads it row-by-row.",
      "principle": "Chooses square size $s = \\lceil \\sqrt{L} \\rceil$, writes the $L$ characters along the clockwise inward `spiralOrder(s)` path (leaving unused inner cells `null`), and reads non-null cells row-major. Decoding marks the first $L$ spiral coordinates as active, fills them row-major with ciphertext, and reads along the spiral.",
      "usage": "No parameters. Enter plaintext to encode or ciphertext to decode.\n\n```text\nEncode: HELLOWORLD -> HELLOWDLRO\nDecode: HELLOWDLRO -> HELLOWORLD\n```",
      "tips": [
        "Uses clockwise outside-in spiral writing and row-major reading; counterclockwise variants are not built in.",
        "When $L$ is much smaller than $s^2$, only the outer perimeter rings are populated."
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "out": "HELLOWDLRO",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "HELLOWDLRO",
          "out": "HELLOWORLD",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "s = \\left\\lceil \\sqrt{L} \\right\\rceil,\\qquad |\\text{grid}| = s^2 \\ge L",
          "caption": "Minimum square dimension for spiral transposition"
        }
      ],
      "aka": ["Spiral cipher", "Spiral transposition", "Chiffre spirale", "Route spiral", "Clockwise matrix cipher", "Geometric transposition"]
    }
  },
  "d4-transposition-key": {
    "zh": {
      "what": "换位关键词秩生成器（Transposition Key / Clé de Transposition）用于把英文关键词转换为标准列换位或双换位密码所需的字母序数字列秩及按列读取下标。",
      "principle": "提取输入中的 `A-Z` 字母（至少 `2` 个），按字母升序排列（相同字母按原下标从小到大消歧），输出每个位置对应的 1-based 列秩 `rank`（如 `SECRET -> 5 2 1 4 3 6`）以及 0-based 的「按列读取顺序」（`2 1 4 3 0 5`）。",
      "usage": "无参数。输入至少包含 2 个英文字母的关键词。\n\n```text\n输入: SECRET -> 列序: 5 2 1 4 3 6 / 按列读取顺序: 2 1 4 3 0 5\n```",
      "tips": [
        "区分「列序（每个字母的排名）」与「按列读取顺序（第 1 读第 2 列、第 2 读第 1 列…，逆置换）」：二者互为置换逆。",
        "标准列换位按「左到右顺序」区分重复字母；若需同秩并读请改用 Myszkowski 换位。"
      ],
      "examples": [
        {
          "in": "SECRET",
          "out": "关键词: SECRET\n列序: 5 2 1 4 3 6\n按列读取顺序: 2 1 4 3 0 5",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["换位关键词", "列秩置换", "列读取顺序", "Transposition key", "Columnar key rank", "Clé de transposition"]
    },
    "en": {
      "what": "Transposition Key (*Clé de Transposition*) converts an alphabetic keyword into the numeric column ranks and column-reading order used by columnar transposition ciphers.",
      "principle": "Extracts `A-Z` letters (requiring `>= 2`), sorts alphabetically with ties broken left-to-right, and outputs both the 1-based column ranks (`SECRET -> 5 2 1 4 3 6`) and the 0-based column read order (`2 1 4 3 0 5`).",
      "usage": "No parameters. Enter a keyword with at least 2 `A-Z` letters.\n\n```text\nInput: SECRET -> Ranks: 5 2 1 4 3 6 / Read order: 2 1 4 3 0 5\n```",
      "tips": [
        "Column ranks and read order are inverse permutations of each other.",
        "Duplicate letters are ordered left-to-right (standard columnar rule, unlike Myszkowski)."
      ],
      "examples": [
        {
          "in": "SECRET",
          "out": "关键词: SECRET\n列序: 5 2 1 4 3 6\n按列读取顺序: 2 1 4 3 0 5",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Transposition key", "Columnar key rank", "Clé de transposition", "Key permutation order", "Column read order", "Keyword ranking"]
    }
  },
  "d4-route-path": {
    "zh": {
      "what": "路径读写密码（Route Cipher / Écriture Chemin）是古典矩阵换位密码的通用框架：先按指定行宽排布字符，再沿水平逐行、垂直列读、蛇形折返（boustrophedon/snake）或螺旋轨迹重新扫描输出。",
      "principle": "依据 `width`（`1..500`，默认 `5`）把输入切分为 $R = \\lceil L / \\text{width} \\rceil$ 行：`rows` 原样按行输出；`cols` 按列自上而下读出（跳过末行空位）；`snake` 对奇数下标行（第 2、4、6…行）左右反转实现蛇形往返扫描；`spiral` 则直接委托给 `spiralEncode/spiralDecode`（注：`spiral` 路径按正方形边长 $\\lceil \\sqrt{L} \\rceil$ 处理，忽略 `width` 参数）。",
      "usage": "参数：`width`（每行宽度 `1..500`，默认 `5`）、`path`（`rows` 默认 / `cols` / `snake` / `spiral`）。\n\n```text\nwidth=4, path=snake, 加密: HELLOWORLD -> HELLROWOLD\nwidth=4, path=snake, 解密: HELLROWOLD -> HELLOWORLD\n```",
      "tips": [
        "选择 `path=snake` 且文本含多行时，偶数行（0 起）从左到右、奇数行从右到左读写，注意末行长度不足 `width` 时解密会自动对齐有效格位。",
        "`path=spiral` 走正方形螺旋实现，不读取 `width` 参数。"
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "param": "width=4, path=snake",
          "out": "HELLROWOLD",
          "run": { "dir": "encode", "params": { "width": "4", "path": "snake" }, "match": "exact" }
        },
        {
          "in": "HELLROWOLD",
          "param": "width=4, path=snake",
          "out": "HELLOWORLD",
          "run": { "dir": "decode", "params": { "width": "4", "path": "snake" }, "match": "exact" }
        }
      ],
      "aka": ["路径读写密码", "蛇形网格换位", "矩阵路径换位", "Route cipher", "Path transposition", "Ecriture chemin"]
    },
    "en": {
      "what": "Route Cipher (*Écriture Chemin*) arranges text into a grid of specified `width` and reads it along selectable paths: row-by-row, column-by-column, alternating snake (boustrophedon), or spiral.",
      "principle": "Splits text into rows of length `width` (`1..500`, default `5`): `rows` preserves order; `cols` reads top-to-bottom skipping ragged blanks; `snake` reverses odd-indexed rows (`1, 3, ...`); `spiral` delegates to `spiralEncode`/`spiralDecode` using a square $\\lceil\\sqrt{L}\\rceil$ grid and ignores `width`.",
      "usage": "Parameters: `width` (`1..500`, default `5`), `path` (`rows` default, `cols`, `snake`, `spiral`).\n\n```text\nwidth=4, path=snake, encode: HELLOWORLD -> HELLROWOLD\nwidth=4, path=snake, decode: HELLROWOLD -> HELLOWORLD\n```",
      "tips": [
        "Note that `path=spiral` switches to square dimensions and ignores `width`.",
        "For `cols` and `snake`, ragged trailing cells in the last row are handled automatically on decode."
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "param": "width=4, path=snake",
          "out": "HELLROWOLD",
          "run": { "dir": "encode", "params": { "width": "4", "path": "snake" }, "match": "exact" }
        },
        {
          "in": "HELLROWOLD",
          "param": "width=4, path=snake",
          "out": "HELLOWORLD",
          "run": { "dir": "decode", "params": { "width": "4", "path": "snake" }, "match": "exact" }
        }
      ],
      "aka": ["Route cipher", "Ecriture chemin", "Snake transposition", "Path cipher", "Grid route encoding", "Alternating-row matrix"]
    }
  },
  "d4-boustrophedon": {
    "zh": {
      "what": "牛耕式书写（Boustrophedon，源自希腊语「如牛耕田般往复折返」）是古希腊铭文、朗格朗格木板等古代文字常用的双向行序书写方式：一行从左到右，下一行折返从右到左，换行不跳行首。",
      "principle": "按换行符拆分每一行文本，保持下标为偶数的行（第 1、3、5…行）不变，将下标为奇数的行（第 2、4、6…行，按 Unicode 码位序列）逐字符左右反转。因为再执行一次同样操作会把奇数下标行再次反转复原，所以加密与解密完全等价（自逆对合）。注意本工具不替换镜像字母字形，只反转行内字符顺序。",
      "usage": "无参数。输入多行文本（单行输入不会变化）。加密与解密操作一致。\n\n```text\n输入:\nHELLO\nWORLD\n输出:\nHELLO\nDLROW\n```",
      "tips": [
        "单行文本完全没有奇数下标行，输入不会发生任何变化；至少需要两行文本才会看到牛耕折返效果。",
        "若密文同时还对反转行做了左右镜像字母替换（如 `b<->d`），需配合镜像书写（`d4-mirror-text`）处理。"
      ],
      "examples": [
        {
          "in": "HELLO\nWORLD",
          "out": "HELLO\nDLROW",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "HELLO\nDLROW",
          "out": "HELLO\nDLROW".replace("DLROW", "WORLD"),
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["牛耕式书写", "折返行书", "交替正反行序", "Boustrophedon", "Ecriture boustrophédon", "Alternating line reversal"]
    },
    "en": {
      "what": "Boustrophedon writing (Greek for \"as the ox turns while plowing\") alternates line reading direction—left-to-right on one line, right-to-left on the next—as seen in archaic Greek inscriptions.",
      "principle": "Splits text on line breaks and reverses odd-indexed lines (`1, 3, 5, ...`, i.e., lines 2, 4, 6...) by Unicode code points while leaving even-indexed lines unchanged. The transform is a self-inverse involution (`encode` equals `decode`) and reverses character order only without mirroring glyphs.",
      "usage": "No parameters. Enter multi-line text (a single line is returned unchanged).\n\n```text\nHELLO\\nWORLD <-> HELLO\\nDLROW\n```",
      "tips": [
        "Single-line input has no alternating second line and passes through untouched.",
        "If alternate lines also mirror character shapes (`b <-> d`), combine with Mirror Text."
      ],
      "examples": [
        {
          "in": "HELLO\nWORLD",
          "out": "HELLO\nDLROW",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "HELLO\nDLROW",
          "out": "HELLO\nWORLD",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Boustrophedon", "Ecriture boustrophédon", "Ox-turning script", "Alternating-direction text", "Snake line reversal", "Bi-directional lines"]
    }
  },
  "d4-mirror-text": {
    "zh": {
      "what": "镜像书写（Mirror Writing / Écriture Spéculaire）模拟镜面轴对称效果（最著名的历史案例是列奥纳多·达·芬奇的笔记本手稿），把每行文字从右向左排列，并可选用近似左右对称的 Unicode 字形替代。",
      "principle": "逐行先将字符按序列反转。当参数 `glyphs` 为 `non`（默认）时仅反转字符顺序；当设为 `oui` 时同时替换内置 14 对镜像字符（`b<->d`、`p<->q`、`a<->ɒ`、`e<->ɘ`、`s<->ƨ`、`z<->ƹ` 及成对括号 `[]`、`()`、`{}`）。解密在 `glyphs=oui` 时先还原字形再将整行反转。注意：多数字母（如 `c/f/g/h/k`）没有内置 Unicode 镜像字符，会保留原字形仅做位置反转。",
      "usage": "参数：`glyphs`（`non` 仅反转默认，或 `oui` 反转并替换镜像字形）。\n\n```text\nglyphs=oui, 加密: bed -> bɘd\nglyphs=oui, 解密: bɘd -> bed\n```",
      "tips": [
        "`bed` 经过反转变为 `deb` 再替换 `d->b, e->ɘ, b->d`，恰好变成外观对称但内容不同的 `bɘd`。",
        "如果题面只做了整串逆序（含跨行颠倒），请使用「倒序文本」的 `all` 模式；本工具始终逐行各自反转。"
      ],
      "examples": [
        {
          "in": "bed",
          "param": "glyphs=oui",
          "out": "bɘd",
          "run": { "dir": "encode", "params": { "glyphs": "oui" }, "match": "exact" }
        },
        {
          "in": "bɘd",
          "param": "glyphs=oui",
          "out": "bed",
          "run": { "dir": "decode", "params": { "glyphs": "oui" }, "match": "exact" }
        }
      ],
      "aka": ["镜像书写", "镜面文字", "达芬奇反写", "Mirror writing", "Specular writing", "Ecriture spéculaire"]
    },
    "en": {
      "what": "Mirror Writing (*Écriture Spéculaire*) simulates vertical-axis reflection—famously used by Leonardo da Vinci—by reversing each line and optionally substituting horizontally mirrored Unicode glyphs.",
      "principle": "Reverses each line character-by-character. When `glyphs=oui` (vs `non` default), also substitutes 14 mirrored pairs (`b<->d`, `p<->q`, `a<->ɒ`, `e<->ɘ`, `s<->ƨ`, `z<->ƹ`, `[]`, `()`, `{}`). Decoding inverts the glyph map before reversing back. Letters without a built-in mirrored glyph remain unmapped.",
      "usage": "Parameter: `glyphs` (`non` reverse-only default, `oui` reverse + mirror glyphs).\n\n```text\nglyphs=oui, encode: bed -> bɘd\nglyphs=oui, decode: bɘd -> bed\n```",
      "tips": [
        "Notice how `bed` reverses to `deb` and then glyph-mirrors into `bɘd`.",
        "Mirror Text operates line-by-line; use Reverse Text (`mode=all`) to reverse across line breaks."
      ],
      "examples": [
        {
          "in": "bed",
          "param": "glyphs=oui",
          "out": "bɘd",
          "run": { "dir": "encode", "params": { "glyphs": "oui" }, "match": "exact" }
        },
        {
          "in": "bɘd",
          "param": "glyphs=oui",
          "out": "bed",
          "run": { "dir": "decode", "params": { "glyphs": "oui" }, "match": "exact" }
        }
      ],
      "aka": ["Mirror writing", "Specular writing", "Ecriture spéculaire", "Da Vinci script", "Backwards glyph text", "Horizontal reflection"]
    }
  },
  "d4-reverse-text": {
    "zh": {
      "what": "倒序文本（Reverse Text / Écriture en Sens Inverse）将整段文本或每一行按 Unicode 码位从右向左逆序重排，是最基础的无密钥对称变换之一。",
      "principle": "支持两种模式：`all`（默认）把整个输入按 Unicode 码位数组 `[...str]` 整体前后颠倒（含换行符顺序）；`lines` 先按行拆分再把每一行各自反转、行序保持不变。由于两次反转恒等，加密与解密执行完全相同的自逆操作。",
      "usage": "参数：`mode`（`all` 整体反转默认，或 `lines` 逐行反转）。\n\n```text\nmode=lines: DCODE\\nTOOL -> EDOCD\\nLOOT\n```",
      "tips": [
        "遇到末尾看似是 `}galf{...` 的字符串，用 `mode=all` 即可一键翻转回 `{flag}`。",
        "对于带组合变音符号（NFD 拆开的重音符）文本，按码位反转可能会把组合标记移到前一个字符身上；处理纯 ASCII 或 NFC 文本最稳妥。"
      ],
      "examples": [
        {
          "in": "DCODE\nTOOL",
          "param": "mode=lines",
          "out": "EDOCD\nLOOT",
          "run": { "dir": "encode", "params": { "mode": "lines" }, "match": "exact" }
        },
        {
          "in": "EDOCD\nLOOT",
          "param": "mode=lines",
          "out": "DCODE\nTOOL",
          "run": { "dir": "decode", "params": { "mode": "lines" }, "match": "exact" }
        }
      ],
      "aka": ["倒序文本", "字符串反转", "逆序排列", "Reverse text", "String reversal", "Ecriture en sens inverse"]
    },
    "en": {
      "what": "Reverse Text (*Écriture en Sens Inverse*) reverses a string either globally across the entire text or independently on each line.",
      "principle": "Splits into Unicode code points via `[...str]` so surrogate pairs stay intact. `mode=all` (default) reverses the full string including line order; `mode=lines` reverses characters within each line while keeping line order. Self-inverse (`encode === decode`).",
      "usage": "Parameter: `mode` (`all` default, `lines`).\n\n```text\nmode=lines: DCODE\\nTOOL <-> EDOCD\\nLOOT\n```",
      "tips": [
        "Spot reversed flags (`}...{galf`) and recover them immediately with `mode=all`.",
        "Combining diacritics in decomposed (NFD) Unicode strings may attach to the opposite neighbor after code-point reversal."
      ],
      "examples": [
        {
          "in": "DCODE\nTOOL",
          "param": "mode=lines",
          "out": "EDOCD\nLOOT",
          "run": { "dir": "encode", "params": { "mode": "lines" }, "match": "exact" }
        },
        {
          "in": "EDOCD\nLOOT",
          "param": "mode=lines",
          "out": "DCODE\nTOOL",
          "run": { "dir": "decode", "params": { "mode": "lines" }, "match": "exact" }
        }
      ],
      "aka": ["Reverse text", "String reversal", "Backwards text", "Ecriture en sens inverse", "Line-by-line reverse", "Text inversion"]
    }
  },
  "d4-upside-down": {
    "zh": {
      "what": "倒置书写（Upside-Down Text / Écriture à l'Envers）模拟把文本整体旋转 `180°` 后的视觉效果，先逆序排列字符，再把每个字母、数字与常见标点替换成上下倒翻的 Unicode 字形（如 `a->ɐ`、`!->¡`）。",
      "principle": "编码先把整串按码位反转，再逐字符查询 `UPSIDE` 表（涵盖 `a..z`、`0..9` 与 `.,'?!()[]{}<>_`）；未收录字符保持不变，**大写字母先折算为小写查表**（因此编码不保留原始大小写）。解码先把输入反转再反查 `UPSIDE_REV` 还原为小写字母、数字和原标点。",
      "usage": "无参数。编码输入英文与数字/标点文本；解码输入倒置 Unicode 字符串。\n\n```text\n编码: hello! -> ¡ollǝɥ\n解码: ¡ollǝɥ -> hello!\n```",
      "tips": [
        "由于 `o`、`s`、`x`、`z`、`0`、`8`、`l` 等字符上下旋转后仍借用原 ASCII 字符，并且所有大写字母统一折成小写查表，编码后的大写字母还原时会变成小写。",
        "部分倒置字形依赖国际音标扩展区或古数字字形（如 `Ɩ`、`Ɛ`、`ϛ`），在不同字体下渲染略有差异。"
      ],
      "examples": [
        {
          "in": "hello!",
          "out": "¡ollǝɥ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "¡ollǝɥ",
          "out": "hello!",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["倒置书写", "180° 翻转文字", "上下颠倒文本", "Upside-down text", "Flipped text", "Ecriture à l'envers"]
    },
    "en": {
      "what": "Upside-Down Text (*Écriture à l'Envers*) simulates rotating text by `180°` by reversing the string and replacing letters, digits, and punctuation with inverted Unicode glyphs (`a->ɐ`, `!->¡`).",
      "principle": "Encoding reverses the code-point sequence and looks up each character in `UPSIDE` (covering `a..z`, `0..9`, and `.,'?!()[]{}<>_`), falling back to lowercase for uppercase inputs (lossy for letter case). Decoding reverses back and inverts `UPSIDE_REV`.",
      "usage": "No parameters. Encode ASCII text or decode upside-down Unicode text.\n\n```text\nEncode: hello! -> ¡ollǝɥ\nDecode: ¡ollǝɥ -> hello!\n```",
      "tips": [
        "Uppercase letters map through lowercase glyphs on encode and decode back as lowercase.",
        "Symmetric glyphs (`o, s, x, z, l, 0, 8`) map to themselves."
      ],
      "examples": [
        {
          "in": "hello!",
          "out": "¡ollǝɥ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "¡ollǝɥ",
          "out": "hello!",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Upside-down text", "180-degree flipped text", "Inverted Unicode text", "Ecriture à l'envers", "Flip text", "Rotated glyphs"]
    }
  },
  "d4-alphagram": {
    "zh": {
      "what": "字母排序词（Alphagram / Alphagramme）把每个单词内部的字母按字典序重新排列。同一组异位词（Anagram）必定拥有完全相同的 Alphagram，因此常作为词典索引键用于快速检索异位词。",
      "principle": "用正则 `[\\p{L}\\p{N}]+` 匹配每个连续词块（保留词间空格、换行与标点位置），对词内字符按 `localeCompare(b, \"en\")` 排序后重新拼接。注意：这是一种多对一的归一化签名变换，无法单向还原原始单词。",
      "usage": "无参数。输入单个词或包含多词的文本。\n\n```text\n输入: ALPHABET DCODE -> AABEHLPT CDDEO\n```",
      "tips": [
        "在多词异位词或字谜检索题中，把候选词表与密文词都先转成 Alphagram，直接比对字符串是否相等即可秒判异位关系。",
        "数字也被包含在匹配块内，混合字母数字词（如 `a2b1`）会一并排序。"
      ],
      "examples": [
        {
          "in": "ALPHABET DCODE",
          "out": "AABEHLPT CDDEO",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["字母排序词", "词内字母排序", "异位词规范键", "Alphagram", "Sorted-letter signature", "Alphagrammes"]
    },
    "en": {
      "what": "An alphagram rearranges the letters of each word into alphabetical order. Because all anagrams of a word share the same alphagram, it serves as a canonical lookup signature.",
      "principle": "Matches each `[\\p{L}\\p{N}]+` word token (preserving spacing and punctuation) and sorts its characters using `localeCompare(..., \"en\")`. Because sorting discards original order, the transform is many-to-one.",
      "usage": "No parameters. Enter one or more words.\n\n```text\nInput: ALPHABET DCODE -> AABEHLPT CDDEO\n```",
      "tips": [
        "Compare alphagrams of scrambled words against a wordlist's alphagrams to spot anagrams in $O(1)$ lookup time.",
        "Digits inside alphanumeric tokens are sorted alongside letters."
      ],
      "examples": [
        {
          "in": "ALPHABET DCODE",
          "out": "AABEHLPT CDDEO",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Alphagram", "Alphagrammes", "Alphabetical word signature", "Canonical anagram key", "Sorted letters", "Word sorting"]
    }
  },
  "d4-anagram": {
    "zh": {
      "what": "异位词枚举器（Anagram Generator）把输入字符打散并按去重全排列生成全部可能的不同排列组合，用于解短词字谜或小规模置换穷举。",
      "principle": "去掉所有空白字符，限制输入字符数在 `1..9` 之间（避免阶乘爆炸）。递归生成排列时在每层用 `seen` 集合跳过相同字符以自动去重（等价于多重集排列 $\\frac{n!}{\\prod c_i!}$），结果按换行符输出。输出条数受 `limit` 参数保护（默认 `5000`，允许 `1..50000`），超过上限立即报错。",
      "usage": "参数：`limit`（最大输出条数 `1..50000`，默认 `5000`）。输入 `1..9` 个字符（空白会被忽略）。\n\n```text\n输入: ABC, limit=50 -> 换行输出 6 条排列 (ABC..CBA)\n```",
      "tips": [
        "本工具是纯组合排列枚举，不做内置英文词典过滤；8 或 9 个不重复字母（$8!=40320$、$9!=362880$）若用默认 `limit=5000` 会触发超限保护。",
        "若有相同字符（如 `AAB`），去重逻辑保证仅输出 3 条而非 6 条。"
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "limit=50",
          "out": "ABC\nACB\nBAC\nBCA\nCAB\nCBA",
          "run": { "dir": "run", "params": { "limit": "50" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "P(n; c_1, \\dots, c_m) = \\frac{n!}{\\prod_{i=1}^{m} c_i!},\\qquad 1 \\le n \\le 9",
          "caption": "带重复字符去重的全排列总数（多重集排列）"
        }
      ],
      "aka": ["异位词枚举", "去重全排列", "字母重排生成器", "Anagram generator", "Multiset permutations", "Générateur d'anagrammes"]
    },
    "en": {
      "what": "Anagram Generator enumerates all distinct permutations of the input characters (removing whitespace), aiding short word jumbles and small permutation puzzles.",
      "principle": "Strips whitespace, enforces `1..9` characters, and recurses with per-level duplicate skipping (producing $\\frac{n!}{\\prod c_i!}$ distinct multiset permutations). Aborts with an error if the count exceeds `limit` (default `5000`, max `50000`).",
      "usage": "Parameter: `limit` (`1..50000`, default `5000`). Enter `1..9` non-whitespace characters.\n\n```text\nInput: ABC, limit=50 -> ABC / ACB / BAC / BCA / CAB / CBA\n```",
      "tips": [
        "This enumerator outputs raw permutations without dictionary filtering.",
        "9 distinct letters ($9! = 362880$) exceed the `50000` maximum limit unless repeated characters reduce the count."
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "limit=50",
          "out": "ABC\nACB\nBAC\nBCA\nCAB\nCBA",
          "run": { "dir": "run", "params": { "limit": "50" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "P(n; c_1, \\dots, c_m) = \\frac{n!}{\\prod_{i=1}^{m} c_i!},\\qquad 1 \\le n \\le 9",
          "caption": "Distinct multiset permutation count"
        }
      ],
      "aka": ["Anagram generator", "Multiset permutations", "Générateur d'anagrammes", "Distinct permutations", "Word scramble enumerator", "Letter permutations"]
    }
  },
  "d4-anacyclique": {
    "zh": {
      "what": "回环词对查找器（Anacyclique / Semordnilap）在给定词表中找出「正读与倒读均为表中有效单词且互不相同」的镜像词对（例如 `amor <-> roma`、`desserts <-> stressed`）。",
      "principle": "将输入按空白、逗号、分号与换行拆分为词元并全部转为小写，构建集合后遍历每个词 $w$：若其逆序串 $r = \\text{rev}(w)$ 同样存在于集合中且按字典序满足 $w < r$（避免自身回文与重复配对输出），则输出一条 `w ↔ r`。不依赖外部词典，结果完全由输入词表决定。",
      "usage": "无参数。输入用空格、逗号或换行分隔的待检索词表。\n\n```text\n输入: amor roma stressed desserts -> amor ↔ roma / desserts ↔ stressed\n```",
      "tips": [
        "回文词（`level`、`radar`）因满足 $w = r$ 而被主动排除，只列举互逆的成对异词（semordnilap）。",
        "若输入词表中存在重复单词且它恰好构成回环对，重复词会被再次输出一次。"
      ],
      "examples": [
        {
          "in": "amor roma stressed desserts",
          "out": "amor ↔ roma\ndesserts ↔ stressed",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["回环词对", "可逆词对", "镜像单词查找", "Anacyclique", "Semordnilap finder", "Générateur d'anacycliques"]
    },
    "en": {
      "what": "Anacyclique (Semordnilap) Finder scans a supplied word list for distinct pairs of words that are character-for-character reversals of each other, such as `amor` / `roma` or `stressed` / `desserts`.",
      "principle": "Tokenizes the input on whitespace, commas, semicolons, and newlines, lowercases words into a lookup set, and emits `w ↔ rev(w)` whenever `rev(w)` is present and `w < rev(w)` (excluding palindromes and symmetric duplicates). Operates strictly on the user-supplied list.",
      "usage": "No parameters. Provide a space-, comma-, or newline-separated word list.\n\n```text\nInput: amor roma stressed desserts -> amor ↔ roma / desserts ↔ stressed\n```",
      "tips": [
        "True palindromes (`w === rev(w)`) are excluded because `w < rev(w)` requires distinct words.",
        "Paste an entire candidate vocabulary to extract every reversible word pair."
      ],
      "examples": [
        {
          "in": "amor roma stressed desserts",
          "out": "amor ↔ roma\ndesserts ↔ stressed",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Anacyclique", "Semordnilap finder", "Reversible word pairs", "Générateur d'anacycliques", "Emordnilap", "Palindrome pair check"]
    }
  },
  "d4-palindrome-gen": {
    "zh": {
      "what": "回文生成器（Palindrome Generator）根据给定前缀串通过镜像反射补全为正读反读完全一致的回文字符串，支持偶数长度镜像与奇数长度共享中心轴两种模式。",
      "principle": "设输入字符串为 $s$：`even` 模式（默认）直接把 $s$ 与其完整反转拼接得到 $s + \\text{rev}(s)$（长度为 $2|s|$）；`odd` 模式以末字符为中心枢轴，拼接前 $|s|-1$ 个字符的反转得到 $s + \\text{rev}(s[0..-2])$（长度为 $2|s|-1$，如 `ABC -> ABCBA`）。",
      "usage": "参数：`mode`（`even` 偶数长度完全镜像默认，或 `odd` 奇数长度共享末字符）。\n\n```text\nmode=odd:  ABC -> ABCBA\nmode=even: ABC -> ABCCBA\n```",
      "tips": [
        "这是纯字符串镜像构造器，不检查生成结果是否为真实语言单词。",
        "按码位反转数组 `[...s]` 拼接，包含空格或标点时也会对称复制。"
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "mode=odd",
          "out": "ABCBA",
          "run": { "dir": "run", "params": { "mode": "odd" }, "match": "exact" }
        }
      ],
      "aka": ["回文生成器", "镜像回文构造", "奇偶回文拼接", "Palindrome generator", "Mirrored palindrome", "Générateur de palindromes"]
    },
    "en": {
      "what": "Palindrome Generator completes a seed string into a palindrome by reflecting its characters either across the boundary (`even`) or around its final character (`odd`).",
      "principle": "`even` mode (default) appends the full reversed string `s + rev(s)` (length $2|s|$); `odd` mode shares the last character as center pivot and appends `rev(s.slice(0, -1))` (length $2|s|-1$, e.g. `ABC -> ABCBA`).",
      "usage": "Parameter: `mode` (`even` default, `odd`).\n\n```text\nmode=odd:  ABC -> ABCBA\nmode=even: ABC -> ABCCBA\n```",
      "tips": [
        "Constructs syntactic character palindromes without checking dictionary validity.",
        "Spaces and punctuation in the seed string are mirrored symmetrically."
      ],
      "examples": [
        {
          "in": "ABC",
          "param": "mode=odd",
          "out": "ABCBA",
          "run": { "dir": "run", "params": { "mode": "odd" }, "match": "exact" }
        }
      ],
      "aka": ["Palindrome generator", "Générateur de palindromes", "Odd/even palindrome", "String reflection", "Symmetric text builder", "Mirror string"]
    }
  },
  "d4-javanais": {
    "zh": {
      "what": "Javanais（又称 Largonji 之外的「爪哇话黑话」）是 19 世纪下半叶兴起于法国巴黎的趣味隐语，通过在辅音与元音之间系统插入音节 `av` 来掩盖词形（著名歌曲名如《La Javanaise》）。",
      "principle": "编码使用正则 `([bcdfghjklmnpqrstvwxz]+)(?=[aeiouyàâäéèêëîïôöùûüœæ])` 在每个连续辅音群与紧随其后的法语元音之间插入固定音节 `av`（如 `gros -> gravos`，但连续元音之间或词首元音前本实现不插 `av`）。解码使用对称正则删去辅音群与元音之间的 `av`。注：若原词天然包含「辅音+`av`+元音」（如 `laver`、`savoir`），解码会误删原词中的 `av`，存在固有语言歧义。",
      "usage": "无参数。编码输入拉丁/法语文本；解码输入 Javanais 文本。\n\n```text\n编码: gros   -> gravos\n解码: gravos -> gros\n```",
      "tips": [
        "部分地区变体会在词首元音前也插入 `av`（如 `arbre -> avarbre`），而本工具只在「辅音群 + 元音」边界插入。",
        "带有 `av` 词根的原词（如 `navire -> navavire` 还原时若本身就是 `navire` 直接送入解码会变成 `nire`），判读解密词时注意语义核对。"
      ],
      "examples": [
        {
          "in": "gros",
          "out": "gravos",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "gravos",
          "out": "gros",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Javanais 黑话", "法语 av 隐语", "爪哇暗语", "Javanais slang", "Argot javanais", "French av-infix"]
    },
    "en": {
      "what": "Javanais is a 19th-century French coded slang that disguises words by inserting the syllable `av` between consonant clusters and following vowels (famously referenced in Serge Gainsbourg's *La Javanaise*).",
      "principle": "Encoding inserts `av` wherever one or more consonants `[bcdfghjklmnpqrstvwxz]+` immediately precede a French vowel (`a, e, i, o, u, y` and accented forms), turning `gros` into `gravos` (initial vowels are not prefixed). Decoding strips `av` in that same pattern; native words containing consonant+`av`+vowel (like `laver`) are inherently ambiguous.",
      "usage": "No parameters. Encode French/Latin text or decode Javanais text.\n\n```text\nEncode: gros   -> gravos\nDecode: gravos -> gros\n```",
      "tips": [
        "Some variants also prepend `av` before word-initial vowels, whereas this implementation acts only on consonant-vowel transitions.",
        "Genuine words containing `av` between a consonant and vowel will lose `av` if passed directly to decode."
      ],
      "examples": [
        {
          "in": "gros",
          "out": "gravos",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "gravos",
          "out": "gros",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Javanais slang", "Argot javanais", "French av slang", "Javanese French argot", "Syllable-insertion slang", "Largonji cousin"]
    }
  },
  "d4-louchebem": {
    "zh": {
      "what": "Louchebem（Louchébem / 巴黎屠夫黑话）是 19 世纪法国巴黎肉铺行会使用的行业隐语：名称本身就是由 `boucher`（屠夫）按规则变形后在词尾加 `em` 演变为 `louchébem` 而来。",
      "principle": "编码提取单词（`wordsOf`），若词首存在辅音群 `C`，则把 `C` 移至词尾并加前缀 `l` 与后缀 `em`（无首辅音群则直接加 `l...em`），如 `boucher -> loucherbem`。诚实说明：解码为**启发式**逆向规则，仅把剥除首 `l` 与尾 `em` 后的**单个**末位辅音移回词首；因此若原词首是双辅音（如 `froid -> loidfrem`），解码仅把 `m` 前的一个辅音或无法完全复原双辅音群（且非标准 `em` 后缀如 `-ji`/`-oc`/`-ès` 未收录）。",
      "usage": "无参数。编码输入单词或短语；解码输入 `l...em` 形态的 Louchebem 词。\n\n```text\n编码: boucher    -> loucherbem\n解码: loucherbem -> boucher\n```",
      "tips": [
        "首辅音为双辅音（如 `tr`、`fr`、`ch`）时，解码的启发式单字符回移会把 `loidfrem` 还原成 `rloidf` 而非 `froid`，需人工把辅音群整段移回。",
        "词间标点在 `wordsOf` 分词编码时会被忽略，仅保留词与空格。"
      ],
      "examples": [
        {
          "in": "boucher",
          "out": "loucherbem",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "loucherbem",
          "out": "boucher",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Louchebem 黑话", "巴黎屠夫暗语", "Largonji 隐语", "Louchebem", "Louchébem", "French butcher slang"]
    },
    "en": {
      "what": "Louchebem (*Louchébem*) is a 19th-century Parisian butchers' argot (a form of *largonji*) whose own name derives from transforming *boucher* into *louchébem*.",
      "principle": "Encoding extracts words, moves any leading consonant cluster to the end, prepends `l`, and appends `em` (`boucher -> loucherbem`). **Honest limitation:** decoding is heuristic—after stripping leading `l` and trailing `em`, it moves only a **single** trailing consonant back to the front, so multi-letter consonant clusters (`froid -> loidfrem`) require manual restoration (and non-`em` historical suffixes like `-oc`/`-ji` are not handled).",
      "usage": "No parameters. Encode words or decode `l...em` Louchebem tokens.\n\n```text\nEncode: boucher    -> loucherbem\nDecode: loucherbem -> boucher\n```",
      "tips": [
        "Multi-consonant initial clusters cannot be separated automatically from word-final consonants on decode.",
        "Punctuation is stripped when splitting words."
      ],
      "examples": [
        {
          "in": "boucher",
          "out": "loucherbem",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "loucherbem",
          "out": "boucher",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Louchebem", "Louchébem", "French butcher slang", "Largonji", "Langage louchebem", "Parisian argot"]
    }
  },
  "d4-pig-latin": {
    "zh": {
      "what": "Pig Latin（猪拉丁语）是英语世界广为流传的儿童与游戏黑话，与法语 Louchebem 异曲同工，通过移动词首辅音群并加 `-ay`/`-way` 后缀掩饰英语词汇。",
      "principle": "逐词转换：若单词以辅音群开头（`[bcdfghjklmnpqrstvwxz]+`，将 `y` 视为元音），把首辅音群移至词尾并加上 `ay`（如 `hello -> ellohay`、`strong -> ongstray`、`Swim -> imSway`）；若以元音开头，则直接追加 `way`（如 `apple -> appleway`）。解码在 `-way` 分支先校验剥离后词干不以辅音开头且未跨大小写移位边界；在 `-ay` 分支结合大小写移位边界与英语合法 2/3 字母音位节首簇（如 `str`/`spr`/`thr`/`sw`/`ch`/`th` 等）准确分离移位节首并移回词首，避免把原词干尾辅音一并吞并。",
      "usage": "无参数。编码输入英语词句；解码输入 Pig Latin 词句（分词会忽略原句标点）。\n\n```text\n编码: hello apple       -> ellohay appleway\n编码: strong World Swim -> ongstray orldWay imSway\n解码: ongstray orldWay imSway -> strong World Swim\n```",
      "tips": [
        "元音开头词在不同流派中有加 `-way`、`-yay` 或 `-hay` 三种习惯，本工具固定使用 `-way`，并将 `y` 视作元音。",
        "解码依托大小写移位边界与英语合法 2/3 字母音位节首簇集合，可正确还原 `strong`、`pig`、`latin`、`World`、`Swim` 等单/多辅音群词；对于 Pig Latin 编码本身非单射的极少数全小写同形词（如 `swim`/`ims` 均编为 `imsway`、`way`/`ay` 均编为 `ayway`），解码默认按元音规则优先还原。"
      ],
      "examples": [
        {
          "in": "hello apple",
          "out": "ellohay appleway",
          "desc": "辅音开头词加 -ay，元音开头词加 -way",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ellohay appleway",
          "out": "hello apple",
          "desc": "基础 Pig Latin 句双向还原",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        },
        {
          "in": "strong World Swim",
          "out": "ongstray orldWay imSway",
          "desc": "三辅音节首簇与首字母大写词编码",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ongstray orldWay imSway",
          "out": "strong World Swim",
          "desc": "按音位节首簇与大小写边界准确还原多辅音群及大写词",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Pig Latin", "猪拉丁语", "英语黑话", "Igpay Atinlay", "English coded slang", "Langage pig latin"]
    },
    "en": {
      "what": "Pig Latin is a classic English language game and coded slang that obscures words by moving leading consonant clusters to the end with `-ay` or appending `-way` to vowel-initial words.",
      "principle": "Tokenizes words via `wordsOf` (treating `y` as a vowel): consonant-initial words move their leading `[bcdfghjklmnpqrstvwxz]+` cluster to the end plus `ay` (`hello -> ellohay`, `strong -> ongstray`, `Swim -> imSway`), while vowel-initial words append `way` (`apple -> appleway`). Decoding validates vowel-initial stems and case boundaries before stripping `-way`, and on the `-ay` branch uses case-shift boundaries plus curated English 2- and 3-letter phonotactic onset sets (`str`, `spr`, `thr`, `sw`, `ch`, `th`, etc.) to recover the moved onset without swallowing stem-final consonants.",
      "usage": "No parameters. Encode English words or decode Pig Latin text (punctuation is stripped by word tokenization).\n\n```text\nEncode: hello apple       -> ellohay appleway\nEncode: strong World Swim -> ongstray orldWay imSway\nDecode: ongstray orldWay imSway -> strong World Swim\n```",
      "tips": [
        "Uses `-way` (rather than `-yay` or `-hay`) for vowel-initial words and treats `y` as a vowel.",
        "Phonotactic onset matching and case-boundary detection accurately round-trip multi-consonant and capitalized words (`strong`, `pig`, `latin`, `World`, `Swim`); genuinely non-injective lowercase collisions inherent to Pig Latin (such as `swim`/`ims -> imsway` or `way`/`ay -> ayway`) still resolve to the vowel-initial form unless capitalization marks the boundary."
      ],
      "examples": [
        {
          "in": "hello apple",
          "out": "ellohay appleway",
          "desc": "Consonant-initial -ay and vowel-initial -way encoding",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ellohay appleway",
          "out": "hello apple",
          "desc": "Basic Pig Latin round-trip decoding",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        },
        {
          "in": "strong World Swim",
          "out": "ongstray orldWay imSway",
          "desc": "Three-consonant onset cluster and capitalized words",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "ongstray orldWay imSway",
          "out": "strong World Swim",
          "desc": "Accurate decoding via phonotactic onset sets and case boundaries",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Pig Latin", "Igpay Atinlay", "Langage pig latin", "English argot", "Consonant-shift slang", "Word-game cipher"]
    }
  },
  "d4-tarot": {
    "zh": {
      "what": "塔罗牌序号对照（Tarot Cards / Cartes de Tarot）按 78 张标准韦特（Rider–Waite）/ 马赛结构编号 `0..77`，把数字索引与 22 张大阿卡纳（愚者 `0` 到世界 `21`）及 56 张小阿卡纳相互对照。",
      "principle": "输入 `0..77` 整数时：`0..21` 映射大阿卡纳英文名（`0 = The Fool` .. `21 = The World`）；`22..77` 按 `(n - 22) / 14` 与 `(n - 22) mod 14` 索引权杖（Wands）、圣杯（Cups）、宝剑（Swords）、星币（Pentacles）四花色的 `Ace..10, Page, Knight, Queen, King`。诚实说明：反向输入英文牌名查询序号时，**目前仅支持 22 张大阿卡纳名称**，输入小阿卡纳名称（如 `Ace of Wands`）会报错。",
      "usage": "无参数。输入 `0..77` 序号，或大阿卡纳英文名称（忽略大小写）。\n\n```text\n输入: 21        -> 21 = The World\n输入: The Fool  -> The Fool = 0\n```",
      "tips": [
        "传统马赛塔罗中「愚者（Le Mat）」常不编号或置尾、正义与力量序号和韦特系互换（8/11），本工具采用韦特体系 `8 = Strength`、`11 = Justice`、`0 = The Fool`。",
        "小阿卡纳只支持数字 `22..77` 正向查询，暂不支持按牌名反查数字。"
      ],
      "examples": [
        {
          "in": "21",
          "out": "21 = The World",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["塔罗牌编号", "78 张塔罗对照", "大阿卡纳查询", "Tarot card index", "Major and Minor Arcana", "Cartes de tarot"]
    },
    "en": {
      "what": "Tarot Card Lookup (*Cartes de Tarot*) indexes a standard 78-card Rider–Waite tarot deck (`0..77`) into the 22 Major Arcana (`0..21`) and 56 Minor Arcana (`22..77`).",
      "principle": "Integers `0..21` look up `TAROT_MAJOR` (`0 = The Fool` through `21 = The World`, with `8 = Strength`, `11 = Justice`). Integers `22..77` map `n - 22` by divmod `14` across `Wands, Cups, Swords, Pentacles` (`Ace..10, Page, Knight, Queen, King`). Reverse name lookup currently checks `TAROT_MAJOR` only and throws on Minor Arcana names.",
      "usage": "No parameters. Enter an index `0..77` or a Major Arcana English name.\n\n```text\nInput: 21 -> 21 = The World\n```",
      "tips": [
        "Follows Rider–Waite numbering (`8 = Strength`, `11 = Justice`) rather than Tarot de Marseille.",
        "Reverse name-to-index lookup works for Major Arcana (`0..21`) only."
      ],
      "examples": [
        {
          "in": "21",
          "out": "21 = The World",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Tarot card lookup", "Major Arcana numbers", "Cartes de tarot", "78-card tarot index", "Rider-Waite numbering", "Arcana converter"]
    }
  },
  "d4-playing-cards": {
    "zh": {
      "what": "扑克牌编号（Playing Cards / Cartes à Jouer）在 52 张标准法式扑克牌简码（如 `AS` 黑桃 A、`10H` 红桃 10、`KD` 方块 K）与 `0..51` 线性整数索引之间双向互转。",
      "principle": "花色固定按黑桃 `S`（0）、红桃 `H`（1）、方块 `D`（2）、梅花 `C`（3）排序，点数按 `A, 2..10, J, Q, K`（0..12）排序。牌码转索引计算 `suit * 13 + rank`（如 `AS = 0`、`KC = 51`）；输入 `0..51` 整数则通过整除 `floor(n/13)` 与取模 `n mod 13` 还原为牌码。不含大小王（Joker）。",
      "usage": "无参数。单次输入一个 `0..51` 整数或 `点数+花色` 牌码（`S/H/D/C`）。\n\n```text\n输入: AS -> AS = 0\n输入: 51 -> 51 = KC\n```",
      "tips": [
        "花色顺序为 `S-H-D-C`（黑桃、红桃、方块、梅花），这与桥牌/部分密码算法中的 `C-D-H-S` 或 `1..52` 起始索引不同，遇到纸牌密码（如 Solitaire）务必确认首牌索引与花色序。",
        "点 `10` 用两位 `10`（如 `10H`），不接受 `TH`。"
      ],
      "examples": [
        {
          "in": "AS",
          "out": "AS = 0",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\text{idx} = 13s + r,\\qquad s = \\lfloor \\text{idx}/13 \\rfloor \\in \\{0..3\\},\\; r = \\text{idx} \\bmod 13 \\in \\{0..12\\}",
          "caption": "52 张扑克牌在 S/H/D/C 与 A..K 序下的线性编码"
        }
      ],
      "aka": ["扑克牌索引", "52 张纸牌编号", "花色点数编码", "Playing cards index", "Card code converter", "Cartes à jouer"]
    },
    "en": {
      "what": "Playing Cards (*Cartes à Jouer*) converts bidirectionally between 52-card shorthand codes (`AS`, `10H`, `KD`) and `0..51` integer indices.",
      "principle": "Suits are ordered `S` (0, Spades), `H` (1, Hearts), `D` (2, Diamonds), `C` (3, Clubs) and ranks `A, 2..10, J, Q, K` (`0..12`). Card codes evaluate `suit * 13 + rank` (`AS = 0`, `KC = 51`), and integers `0..51` recover `rank + suit` via divmod 13. Jokers are excluded.",
      "usage": "No parameters. Enter one index `0..51` or card code (e.g. `AS`, `10H`, `KD`).\n\n```text\nInput: AS -> AS = 0\nInput: 51 -> 51 = KC\n```",
      "tips": [
        "Note the `0`-based indexing and `S-H-D-C` suit order (unlike `1`-based `C-D-H-S` in Schneier's Solitaire cipher).",
        "Use `10` (not `T`) for tens, such as `10H`."
      ],
      "examples": [
        {
          "in": "AS",
          "out": "AS = 0",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\text{idx} = 13s + r,\\qquad s = \\lfloor \\text{idx}/13 \\rfloor \\in \\{0..3\\},\\; r = \\text{idx} \\bmod 13 \\in \\{0..12\\}",
          "caption": "Linear 0..51 card index under S/H/D/C and A..K ordering"
        }
      ],
      "aka": ["Playing cards index", "52-card converter", "Cartes à jouer", "Deck index lookup", "Suit-rank encoding", "Card number mapper"]
    }
  },
  "d4-money": {
    "zh": {
      "what": "货币拆分器（Coins & Banknotes / Pièces et Billets）模拟收银找零中的规范找零问题（Change-making problem），把任意非负欧元金额按现有流通纸币与硬币面额拆分为张数最少的面值组合。",
      "principle": "把输入解析为非负数值（兼容小数点与法式逗号 `,`）并四舍五入为整数欧分 `Math.round(v * 100)`，随后自大到小贪心除以欧元标准面额表（`500, 200, 100, 50, 20, 10, 5, 2, 1 EUR` 及 `50, 20, 10, 5, 2, 1 cent`）。由于欧元货币体系满足规范硬币系性质（canonical coin system），贪心拆分必为总张/枚数全局最优解。",
      "usage": "无参数。输入非负金额（可用 `.` 或 `,` 作小数分隔）。\n\n```text\n输入: 123.45 -> 100 EUR × 1 / 20 EUR × 1 / 2 EUR × 1 / 1 EUR × 1 / 20 cent × 2 / 5 cent × 1\n```",
      "tips": [
        "仅支持欧元（EUR）面额体系（含已停止发行但仍具法偿效力的 500 欧元纸币及 1/2 欧分硬币）。",
        "若输入超过两位小数，会先按 `Math.round(v * 100)` 四舍五入到最接近的 1 欧分。"
      ],
      "examples": [
        {
          "in": "123.45",
          "out": "100 EUR × 1\n20 EUR × 1\n2 EUR × 1\n1 EUR × 1\n20 cent × 2\n5 cent × 1\n剩余: 0.00 EUR",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "n_i = \\left\\lfloor \\frac{r_{i-1}}{d_i} \\right\\rfloor,\\qquad r_i = r_{i-1} \\bmod d_i",
          "caption": "规范币值系统下的欧几里得贪心拆分递推"
        }
      ],
      "aka": ["货币找零拆分", "欧元纸币硬币分解", "最小张数找零", "Euro change maker", "Coin and banknote breakdown", "Pièces et billets"]
    },
    "en": {
      "what": "Currency Breakdown (*Pièces et Billets*) solves the change-making problem for Euro amounts, decomposing a sum into the minimum number of standard EUR banknotes and coins.",
      "principle": "Accepts `.` or `,` decimal separators, converts to integer cents via `Math.round(v * 100)`, and applies greedy division across the 15 canonical EUR denominations (`500 EUR` down to `1 cent`). Because Euro denominations form a canonical coin system, greedy selection guarantees the minimum total count.",
      "usage": "No parameters. Enter a non-negative amount.\n\n```text\nInput: 123.45 -> 100 EUR × 1, 20 EUR × 1, 2 EUR × 1, 1 EUR × 1, 20 cent × 2, 5 cent × 1\n```",
      "tips": [
        "Denomination list is fixed to EUR (including the `500 EUR` note and `1/2 cent` coins).",
        "Sub-cent decimals are rounded to the nearest cent."
      ],
      "examples": [
        {
          "in": "123.45",
          "out": "100 EUR × 1\n20 EUR × 1\n2 EUR × 1\n1 EUR × 1\n20 cent × 2\n5 cent × 1\n剩余: 0.00 EUR",
          "run": { "dir": "run", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "n_i = \\left\\lfloor \\frac{r_{i-1}}{d_i} \\right\\rfloor,\\qquad r_i = r_{i-1} \\bmod d_i",
          "caption": "Greedy Euclidean denomination decomposition"
        }
      ],
      "aka": ["Euro change maker", "Pièces et billets", "Coin breakdown", "Banknote decomposition", "Greedy change calculator", "EUR denominations"]
    }
  },
  "d4-scramble-alphabet": {
    "zh": {
      "what": "乱序字母表生成器（Scrambled Alphabet Generator / Alphabet Désordonné）使用密码学安全伪随机数生成器（CSPRNG）产生 `A..Z` 26 个英文字母的均匀随机排列，常用于单表替换密码密钥生成或一次性测试密钥。",
      "principle": "调用基于主程序统一随机源 `randomBytes` 拒绝采样的 Fisher–Yates 原地洗牌函数 `shuffled` 对 26 个大写字母均匀抽样（共 $26! \\approx 4.03 \\times 10^{26}$ 种等概率排列），并同步输出对应大写与小写两行字母表。由于每次运行使用真随机源，输出具有非确定性。",
      "usage": "无参数。主输入可留空，每次点击执行都会生成一组新的 26 字母随机排列。\n\n```text\n执行（空输入）->\n<26 位大写随机排列>\n小写: <对应 26 位小写随机排列>\n```",
      "tips": [
        "该生成器属于无状态纯随机抽样，不包含固定种子（seed）功能；若需要可复现的替换密钥请记录当次输出的大写串。",
        "可用于直接作为单表替换（Monoalphabetic Substitution）或乱序多表密码的字母表参数。"
      ],
      "examples": [
        {
          "in": "",
          "out": "小写: ",
          "desc": "每次执行返回随机 26 字母全排列及对应小写行（含 `小写: ` 前缀）",
          "run": { "dir": "run", "params": {}, "match": "contains" }
        }
      ],
      "formulas": [
        {
          "tex": "|S_{26}| = 26! = 403291461126605635584000000",
          "caption": "26 个拉丁字母全排列密钥空间大小"
        }
      ],
      "aka": ["乱序字母表生成", "随机替换密钥", "26 字母洗牌", "Scrambled alphabet generator", "Random permutation alphabet", "Générateur d'alphabet désordonné"]
    },
    "en": {
      "what": "Scrambled Alphabet Generator (*Générateur d'Alphabet Désordonné*) produces a uniformly random permutation of the 26 English letters `A..Z` using a CSPRNG for monoalphabetic substitution keys.",
      "principle": "Applies Fisher–Yates shuffling (`shuffled`) backed by rejection-sampled `randomBytes` over `A..Z` ($26!$ equiprobable permutations) and prints both uppercase and lowercase rows. Outputs are non-deterministic on every run.",
      "usage": "No parameters. Leave the input empty and run to generate a fresh 26-letter permutation.\n\n```text\nRun (empty) ->\n<26-letter uppercase permutation>\n小写: <26-letter lowercase permutation>\n```",
      "tips": [
        "Copy the generated alphabet if you need reproducibility, as there is no deterministic seed parameter.",
        "Useful as a key alphabet for monoalphabetic substitution or keyed polyalphabetic ciphers."
      ],
      "examples": [
        {
          "in": "",
          "out": "小写: ",
          "desc": "Generates a fresh CSPRNG 26-letter permutation with uppercase and lowercase lines",
          "run": { "dir": "run", "params": {}, "match": "contains" }
        }
      ],
      "formulas": [
        {
          "tex": "|S_{26}| = 26! = 403291461126605635584000000",
          "caption": "Size of the 26-letter substitution key space"
        }
      ],
      "aka": ["Scrambled alphabet generator", "Générateur d'alphabet désordonné", "Random substitution key", "Fisher-Yates A-Z shuffle", "Deranged alphabet", "Random 26-letter key"]
    }
  },
  "e4-trevanion": {
    "zh": {
      "what": "Trevanion 密码（Trevanion Cipher）出自 17 世纪英国内战时期的著名传说：被囚禁的保皇派军官 John Trevanion 据传收到一封看似寻常的信件，依靠标点符号后固定第 $N$ 个字母拼出越狱暗号。",
      "principle": "按参数 `punct`（默认 `.,;!?`）扫描载体文本（上限 `200000` 字符）：每命中一个触发标点，就在其后开始统计 Unicode 字母 `\\p{L}`（跳过空格、数字及非触发符号），当计数达到 `offset`（`1..100`，注：参数输入框占位提示为 `3`，代码层默认兜底值为 `1`）时提取该字母并转大写。**边界注意：**若在数够 `offset` 个字母之前就遇到了下一个触发标点，本次提取会中止并从新标点重新计数；本工具仅做提取，不虚构自然语言载体编码。",
      "usage": "参数：`offset`（标点后第 $N$ 个字母 `1..100`，建议显式填写如 `3`）、`punct`（触发标点集，默认 `.,;!?`）。输入带标点的载体文本。\n\n```text\noffset=3, punct=.,;!?: \"Hi, it did. We can, at once, is done, by end\" -> 隐藏字母 (N=3): DCODE\n```",
      "tips": [
        "注意默认值陷阱：`offset` 的输入提示 placeholder 是 `3`，但留空不填时实际代码按 `1` 执行！提取常见 Trevanion 谜题（通常是第 3 个字母）时请明确传入 `offset=3`。",
        "某些变体不计标点后字母而是数标点后单词，若 `offset=3` 按字母提不出可读信息，可检查是否按词或把空格也计入偏移。"
      ],
      "examples": [
        {
          "in": "Hi, it did. We can, at once, is done, by end",
          "param": "offset=3, punct=.,;!?",
          "out": "隐藏字母 (N=3): DCODE\n命中标点: 5",
          "run": { "dir": "run", "params": { "offset": "3", "punct": ".,;!?" }, "match": "exact" }
        }
      ],
      "aka": ["Trevanion 密码", "标点隐写提取", "标点后第 N 字母", "Trevanion cipher", "Punctuation steganography", "Code Trevanion"]
    },
    "en": {
      "what": "The Trevanion cipher is a 17th-century English Civil War steganographic method (attributed to a letter sent to imprisoned Royalist John Trevanion) that hides a secret message at the $N$-th letter following each punctuation mark.",
      "principle": "Scans the cover text (max `200000` chars) for characters in `punct` (default `.,;!?`). After each trigger punctuation mark, counts Unicode letters `\\p{L}` up to `offset` (`1..100`; placeholder shows `3` while empty fallback defaults to `1`) and extracts that uppercased letter—aborting early if another trigger punctuation mark appears before `offset` letters. Extraction only.",
      "usage": "Parameters: `offset` (`1..100`, explicitly set `3` for classic 3rd-letter Trevanion), `punct` (default `.,;!?`).\n\n```text\noffset=3: \"Hi, it did. We can, at once, is done, by end\" -> DCODE\n```",
      "tips": [
        "Always specify `offset=3` explicitly if needed; leaving `offset` blank falls back to `1` rather than the placeholder `3`.",
        "Another punctuation mark before the $N$-th letter cancels that mark's extraction and starts counting anew."
      ],
      "examples": [
        {
          "in": "Hi, it did. We can, at once, is done, by end",
          "param": "offset=3, punct=.,;!?",
          "out": "隐藏字母 (N=3): DCODE\n命中标点: 5",
          "run": { "dir": "run", "params": { "offset": "3", "punct": ".,;!?" }, "match": "exact" }
        }
      ],
      "aka": ["Trevanion cipher", "Code Trevanion", "Punctuation steganography", "Nth-letter-after-punctuation", "Null cipher extraction", "Cover-text punctuation"]
    }
  },
  "e4-digrafid": {
    "zh": {
      "what": "Digrafid 密码由 Felix Delastelle 的 Trifid 思想演变而来（后由密码学者扩展为双格分数化密码），利用 `3×9` 与 `9×3` 两个 27 字符网格配合中间 `3×3` 数字方阵实现双字母组分数化置换。",
      "principle": "字母表固定为 27 字符 `A..Z#`（`grid1Key` 生成 `3×9` 格 `g1`，`grid2Key` 生成 `9×3` 格 `g2`，留空则用默认顺序）。明文按 `6` 字符分块（不足用 `#` 补齐，每块 3 对 `(a, b)`）：每对由 `a` 在 `g1` 的位置 `(r1, c1)`、数字方阵 `G3[r1][c2]` 与 `b` 在 `g2` 的位置 `(r2, c2)` 生成三元组 `[c1+1, y, r2+1]`，随后对块内 3 个三元组作列转置再查 `g1/g2/P3` 映射回 3 对密文字母。解密按块逆向转置并默认去掉末尾填充 `#`。",
      "usage": "参数：`grid1Key`（格 1 关键字，可空）、`grid2Key`（格 2 关键字，可空）。输入 `A-Z` 或 `#`。\n\n```text\n默认网格, 加密: DCODE  -> MOLGAZ (不足 6 位补 #)\n默认网格, 解密: MOLGAZ -> DCODE\n```",
      "tips": [
        "Digrafid 将每 6 个明文字符混洗成 6 个密文字符（扩散跨越 3 对双字母），默认 `DCODE` 补 `#` 后加密得到 `MOLGAZ`。",
        "由于 27 字符包含 `#`，密文中经常出现 `#` 属于正常编码字符，而不仅仅是填充符。"
      ],
      "examples": [
        {
          "in": "DCODE",
          "out": "MOLGAZ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "MOLGAZ",
          "out": "DCODE",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "(a, b) \\mapsto \\big(c_1(a)+1,\\; G_3[r_1(a)][c_2(b)],\\; r_2(b)+1\\big) \\in \\{1..9\\}^3",
          "caption": "3×9、3×3 与 9×3 三格联合的双字母组分数化三元组"
        }
      ],
      "aka": ["Digrafid 密码", "双格分数化密码", "27 字符 Trifid 变体", "Digrafid cipher", "Chiffre digrafide", "Fractionated digraph cipher"]
    },
    "en": {
      "what": "The Digrafid cipher is a fractionating digraphic substitution related to Delastelle's Trifid cipher, pairing a `3×9` grid and a `9×3` grid (both over the 27-symbol alphabet `A..Z#`) through a central `3×3` grid.",
      "principle": "Uses `grid1Key` for the `3×9` grid and `grid2Key` for the `9×3` grid (defaulting to `A..Z#`). Input is padded with `#` to a multiple of `6` (3 digraphs per block). Each pair `(a, b)` forms a triplet `[c1(a)+1, G3[r1(a)][c2(b)], r2(b)+1]`; the 3 triplets in a block are transposed by column and mapped back into 3 ciphertext pairs. Decoding reverses the transposition and strips trailing `#`.",
      "usage": "Parameters: `grid1Key` (optional), `grid2Key` (optional). Input characters `A-Z` and `#`.\n\n```text\nDefault grids: DCODE <-> MOLGAZ\n```",
      "tips": [
        "Because `#` is the 27th symbol of both grids, `#` appearing in the middle of ciphertext is a genuine cipher symbol, not padding.",
        "Ciphertext length is always a multiple of 6."
      ],
      "examples": [
        {
          "in": "DCODE",
          "out": "MOLGAZ",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "MOLGAZ",
          "out": "DCODE",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "(a, b) \\mapsto \\big(c_1(a)+1,\\; G_3[r_1(a)][c_2(b)],\\; r_2(b)+1\\big) \\in \\{1..9\\}^3",
          "caption": "Digraphic fractionation triplet across 3×9, 3×3, and 9×3 grids"
        }
      ],
      "aka": ["Digrafid cipher", "Chiffre digrafide", "Fractionated digraph", "27-symbol grid cipher", "Delastelle-style cipher", "ACA Digrafid"]
    }
  },
  "e4-charabia": {
    "zh": {
      "what": "Charabia Latin（伪拉丁黑话 / Pseudo-Latin Gibberish）是一种戏仿拉丁语词尾的趣味加密/文字游戏：把每个单词倒序拼写，并在词尾挂上常见的拉丁语格位后缀（如 `-US`、`-UM`、`-AE`）。",
      "principle": "编码对文本中每段连续字母词 `\\p{L}+` 先反转字符顺序，再拼接参数 `suffix`（1..4 个字母，默认 `US`；例如 `LATIN -> NITALUS`），保留标点与空白。解码依次检查词尾是否匹配内置 12 种常见后缀表 `US, UM, AE, IT, IX, OS, AS, IS, EM, AM, AT, ET`（忽略大小写），命中且剥除后不为空则去尾再反转，否则直接反转整词。注意：如果原词倒序后恰好以这 12 组字母结尾或编码使用了表外自定义后缀，解码会有固有歧义。",
      "usage": "参数：`suffix`（1..4 个字母后缀，默认 `US`）。\n\n```text\nsuffix=US, 编码: LATIN   -> NITALUS\n           解码: NITALUS -> LATIN\n```",
      "tips": [
        "编码可使用任意 1..4 字母自定义后缀（如 `ORUM`），但解码仅自动识别内置 12 个短双字母后缀；遇到其他后缀需先手动剥除再反转单词。",
        "若原词是 `SU` 开头（如 `SUN -> NUSUS`），解码剥除末尾 `US` 后还原出 `SUN`，但若原文未编码且末尾恰为 `-US` 则会被误剥。"
      ],
      "examples": [
        {
          "in": "LATIN",
          "param": "suffix=US",
          "out": "NITALUS",
          "run": { "dir": "encode", "params": { "suffix": "US" }, "match": "exact" }
        },
        {
          "in": "NITALUS",
          "out": "LATIN",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Charabia Latin", "伪拉丁黑话", "倒序拉丁后缀", "Pseudo-Latin gibberish", "Latin-suffix slang", "Word reversal suffix"]
    },
    "en": {
      "what": "Charabia Latin (Pseudo-Latin gibberish) is a playful word transformation that reverses each word and appends a Latin-sounding ending such as `-US`, `-UM`, or `-AE`.",
      "principle": "Encoding reverses every `\\p{L}+` word and appends `suffix` (1..4 letters, default `US`; `LATIN -> NITALUS`), preserving spacing and punctuation. Decoding checks the 12 built-in suffixes (`US, UM, AE, IT, IX, OS, AS, IS, EM, AM, AT, ET`, case-insensitive) and strips the first matching suffix before reversing back. Custom suffixes outside that list or words naturally ending in those letters cause ambiguity.",
      "usage": "Parameter: `suffix` (`1..4` letters, default `US`).\n\n```text\nsuffix=US, encode: LATIN   -> NITALUS\n           decode: NITALUS -> LATIN\n```",
      "tips": [
        "Decoding recognizes only the 12 built-in 2-letter suffixes; longer custom suffixes (like `ORUM`) must be stripped manually before reversing.",
        "Original word punctuation and whitespace remain in place."
      ],
      "examples": [
        {
          "in": "LATIN",
          "param": "suffix=US",
          "out": "NITALUS",
          "run": { "dir": "encode", "params": { "suffix": "US" }, "match": "exact" }
        },
        {
          "in": "NITALUS",
          "out": "LATIN",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Charabia Latin", "Pseudo-Latin gibberish", "Latin-suffix slang", "Reversed Latin words", "Dog Latin variant", "Steganographic gibberish"]
    }
  },
  "e4-alphuck": {
    "zh": {
      "what": "Alphuck 是一种将 Brainfuck 全部 8 个标点指令一对一替换为纯小写英文字母的深奥编程语言（esolang）变体，在 CTF 杂项题中常伪装成一串无意义字母文本出现。",
      "principle": "使用固定替换表：`+ -> e`、`- -> i`、`> -> a`、`< -> c`、`[ -> p`、`]-> s`、`. -> j`、`, -> o`。**双方向职责不同：**`encode` 把输入的标准 Brainfuck 代码翻译为 Alphuck 字母串（非 BF 指令忽略）；`decode` 则把 Alphuck 字母反译回 BF 后**直接在 30,000 字节 8-bit 环形单元磁带上执行程序**，输出运行结果、十六进制字节、非零内存单元与执行步数（默认步数上限 `5000000`）。",
      "usage": "参数：`input`（喂给 `,` 指令的程序输入，可空）、`maxSteps`（最大执行步数，默认 `5000000`）。编码输入 BF 源码；解码输入 Alphuck 程序以运行。\n\n```text\n编码 (BF -> Alphuck): +[>.]                    -> epajs\n解码 (执行 Alphuck): eeeeeeeepaeeeeeeeecisaej -> 输出 A (0x41, 108 步)\n```",
      "tips": [
        "注意 `decode` 不是返回 `+[>.]` 文本，而是直接运行程序并报告标准输出！如果输入仅仅是片段而非完整可执行 BF（如 `epajs` 死循环或 `[` 未闭合），执行会超时或报错。",
        "遇到全是 `e/i/a/c/p/s/j/o` 八个字母组成、且 `p` 与 `s` 成对出现的长串，极可能是 Alphuck。"
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "epajs",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "eeeeeeeepaeeeeeeeecisaej",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Alphuck 语言", "字母版 Brainfuck", "Brainfuck 字母替换", "Alphuck esolang", "Alphabetic Brainfuck", "Langage alphuck"]
    },
    "en": {
      "what": "Alphuck is an esoteric programming language (Brainfuck derivative) that substitutes the 8 Brainfuck operators with lowercase letters, often disguised as random letter strings in CTF misc challenges.",
      "principle": "Maps `+,-,>,<,[,],.,,,` to `e,i,a,c,p,s,j,o`. **Asymmetric codec:** `encode` translates Brainfuck source into Alphuck letters, while `decode` translates Alphuck back to Brainfuck and **executes it** on a 30,000-byte 8-bit tape (up to `maxSteps`, default `5000000`), returning stdout, hex bytes, non-zero tape cells, and step count.",
      "usage": "Parameters: `input` (stdin for `,`), `maxSteps` (default `5000000`). Encode Brainfuck code, or decode an Alphuck program to run it.\n\n```text\nEncode (BF):     +[>.]                    -> epajs\nDecode (run):    eeeeeeeepaeeeeeeeecisaej -> A (0x41, 108 steps)\n```",
      "tips": [
        "`decode` executes the program rather than returning raw Brainfuck punctuation; incomplete or infinite-loop snippets (like `+[>.]`) will time out or fail.",
        "Strings made exclusively of `{e, i, a, c, p, s, j, o}` with balanced `p` and `s` strongly indicate Alphuck."
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "epajs",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "eeeeeeeepaeeeeeeeecisaej",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Alphuck", "Alphuck esolang", "Langage alphuck", "Alphabetic Brainfuck", "Brainfuck letter substitution", "Esolang interpreter"]
    }
  },
  "e4-binaryfuck": {
    "zh": {
      "what": "Binaryfuck 将 Brainfuck 的 8 个指令分别编码为固定 3 比特二进制码字，使整个程序变为看似普通比特流的纯 `0/1` 位串。",
      "principle": "固定 3 位码表：`+=000`、`- =001`、`>=010`、`<=011`、`.=100`、`,=101`、`[=110`、`]=111`。`encode` 把 Brainfuck 指令转换为连续 0/1 位串；`decode` 忽略非 `0/1` 字符后校验总位数必须是 `3` 的倍数，逐 3 位转回 Brainfuck 并**在 30,000 字节磁带虚拟机上运行输出**。",
      "usage": "参数：`input`（程序输入，可空）、`maxSteps`（默认 `5000000`）。编码输入 BF 源码；解码输入 3 的倍数位 Binaryfuck 比特串执行。\n\n```text\n编码: +[>.] -> 000110010100111\n解码: 72 位打印 'A' 的 Binaryfuck -> 输出 A (0x41)\n```",
      "tips": [
        "不同于普通 ASCII 字节的 8 位二进制，Binaryfuck 的比特长度是 `3` 的倍数（每条指令 3 bit），遇到总比特数被 3 整除但非 8 整除的 `01` 串时优先考虑 Binaryfuck。",
        "`decode` 直接执行程序输出字节与内存报告，因此需传入完整可终止程序。"
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "000110010100111",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "000000000000000000000000110010000000000000000000000000011001111010000100",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Binaryfuck", "3 位二进制 Brainfuck", "比特流 esolang", "Binaryfuck esolang", "3-bit Brainfuck", "Langage binaryfuck"]
    },
    "en": {
      "what": "Binaryfuck encodes each of the 8 Brainfuck instructions as a fixed 3-bit binary opcode, disguising executable Brainfuck code as a raw `0/1` bitstream.",
      "principle": "Fixed 3-bit opcodes: `+=000`, `-=001`, `>=010`, `<=011`, `.=100`, `,=101`, `[=110`, `]=111`. `encode` converts BF into a bitstring; `decode` strips non-`0/1` characters, checks length divisibility by `3`, translates to BF, and **executes it** on the 30,000-byte tape VM.",
      "usage": "Parameters: `input` (stdin for `,`), `maxSteps` (default `5000000`). Encode BF source or decode/run a Binaryfuck bitstring.\n\n```text\nEncode: +[>.] -> 000110010100111\nDecode (run): 72-bit 'A' program -> A (0x41, 108 steps)\n```",
      "tips": [
        "Unlike 8-bit ASCII binary, Binaryfuck bitstreams are multiples of `3` bits.",
        "`decode` executes the recovered BF program and prints stdout, hex, tape state, and step count."
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "000110010100111",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "000000000000000000000000110010000000000000000000000000011001111010000100",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Binaryfuck", "3-bit Brainfuck", "Langage binaryfuck", "Bitstring esolang", "Binary Brainfuck", "3-bit opcode BF"]
    }
  },
  "e4-pikalang": {
    "zh": {
      "what": "Pikalang（皮卡丘语 / Pikachu Cipher）是把 Brainfuck 指令全部替换为精灵宝可梦「皮卡丘」叫声词素的著名深奥语言（常见于趣味 CTF 隐写）。",
      "principle": "固定 8 词对照：`+=pi`、`- =ka`、`>=pipi`、`<=pichu`、`[=pika`、`]=chu`、`.=pikachu`、`,=pikapi`。`encode` 把 BF 指令转为空格分隔的 Pikalang 词串；`decode` 按最长词优先正则 `/pikachu|pikapi|pichu|pipi|pika|chu|pi|ka/g` 解析词流还原 BF 并**直接执行**输出运行报告（30,000 字节磁带，默认步数上限 `5000000`）。",
      "usage": "参数：`input`（程序输入，可空）、`maxSteps`（默认 `5000000`）。编码输入 BF 源码；解码输入 Pikalang 词串运行。\n\n```text\n编码: +[>.] -> pi pika pipi pikachu chu\n解码: 运行打印 'A' 的 Pikalang 序列 -> 输出 A (0x41)\n```",
      "tips": [
        "解码使用最长词优先正则，因此即使词之间没有空格连写在一起也能正确切分 `pikachu`、`pikapi` 与短词 `pi`/`ka`。",
        "严格区分小写词形，若密文含有大写 `Pika`，需先转成小写再解码执行。"
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "pi pika pipi pikachu chu",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "pi pi pi pi pi pi pi pi pika pipi pi pi pi pi pi pi pi pi pichu ka chu pipi pi pikachu",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Pikalang", "皮卡丘密码", "皮卡丘编程语言", "Pikachu cipher", "Pikachu Brainfuck", "Langage pikalang"]
    },
    "en": {
      "what": "Pikalang is a Brainfuck-equivalent esoteric language replacing the 8 Brainfuck commands with Pikachu vocalizations (`pi, ka, pipi, pichu, pika, chu, pikachu, pikapi`).",
      "principle": "`encode` translates BF source into space-separated Pikalang tokens. `decode` matches tokens longest-first (`/pikachu|pikapi|pichu|pipi|pika|chu|pi|ka/g`), recovers BF, and **executes** it on a 30,000-byte tape VM (up to `maxSteps`, default `5000000`).",
      "usage": "Parameters: `input` (stdin), `maxSteps` (default `5000000`). Encode BF or decode/execute Pikalang.\n\n```text\nEncode: +[>.] -> pi pika pipi pikachu chu\nDecode (run): Pikalang 'A' program -> A (0x41, 108 steps)\n```",
      "tips": [
        "Longest-match tokenization handles unspaced token streams, but tokens must be lowercase.",
        "`decode` runs the program directly rather than returning Brainfuck symbols."
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "pi pika pipi pikachu chu",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "pi pi pi pi pi pi pi pi pika pipi pi pi pi pi pi pi pi pi pichu ka chu pipi pi pikachu",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["Pikalang", "Pikachu Brainfuck", "Pikachu cipher", "Langage pikalang", "Pokemon esolang", "BF Pikachu dialect"]
    }
  },
  "e4-reversefuck": {
    "zh": {
      "what": "ReverseFuck 是将 Brainfuck 全部 8 个运算符两两互换取反的深奥语言变体：表面看似完全错乱的 BF 代码，将每对符号反演后即为合法可运行的 Brainfuck 程序。",
      "principle": "固定四组对合互换：`+<->-`、`><-><`、`[<->]`、`.<->,`。`encode` 把 BF 源码取反为 ReverseFuck；`decode` 对输入的 ReverseFuck 再次取反恢复 BF 后**在 30,000 字节磁带虚拟机上执行**并打印输出、十六进制、非零内存与步数（注意：`]` 变 `[`、`[` 变 `]`）。",
      "usage": "参数：`input`（程序输入，可空）、`maxSteps`（默认 `5000000`）。编码输入 BF；解码输入 ReverseFuck 程序执行。\n\n```text\n编码: +[>.]                    -> -]<,[\n解码: --------]<-------->+[<-, -> 输出 A (0x41, 108 步)\n```",
      "tips": [
        "由于 `[` 与 `]` 也互换，ReverseFuck 代码通常以 `]` 开头、以 `[` 结尾（且常包含大量 `-` 与 `,`），这是区分它与普通 Brainfuck 的最直观特征。",
        "与同系列语言一样，`decode` 执行程序并报告结果，直接传入未配对或死循环代码会报错或超步数上限。"
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "-]<,[",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "--------]<-------->+[<-,",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["ReverseFuck", "反转运算符 Brainfuck", "取反 BF 语言", "Inverted Brainfuck", "Opposite Brainfuck", "Langage reversefuck"]
    },
    "en": {
      "what": "ReverseFuck is a Brainfuck variant that swaps each of the 8 operators with its semantic opposite (`+<->-`, `><-><`, `[<->]`, `.<->,`).",
      "principle": "`encode` complements BF operators into ReverseFuck; `decode` applies the involution back to BF and **executes** it on the 30,000-byte tape VM (capped at `maxSteps`, default `5000000`).",
      "usage": "Parameters: `input` (stdin), `maxSteps` (default `5000000`). Encode BF source or decode/run ReverseFuck.\n\n```text\nEncode: +[>.]                    -> -]<,[\nDecode (run): --------]<-------->+[<-, -> A (0x41, 108 steps)\n```",
      "tips": [
        "Reversed brackets (`]` before `[`) and heavy use of `-` and `,` are strong visual indicators of ReverseFuck.",
        "`decode` executes the inverted Brainfuck program directly."
      ],
      "examples": [
        {
          "in": "+[>.]",
          "out": "-]<,[",
          "run": { "dir": "encode", "params": {}, "match": "exact" }
        },
        {
          "in": "--------]<-------->+[<-,",
          "out": "输出 (1 字节): A\n十六进制: 41\n内存非零: 1:65\n步数: 108",
          "run": { "dir": "decode", "params": {}, "match": "exact" }
        }
      ],
      "aka": ["ReverseFuck", "Inverted Brainfuck", "Langage reversefuck", "Complemented BF", "Opposite-operator BF", "Brainfuck involution"]
    }
  },
  "e4-crypt": {
    "zh": {
      "what": "Unix `crypt(3)` 密码哈希器（MD5-crypt / SHA-256-crypt）实现经典的 Unix/Linux `/etc/shadow` 口令派生格式：`$1$`（Poul-Henning Kamp 于 1994 年提出的 MD5-crypt）与 `$5$`（Ulrich Drepper 提出的 SHA-256-crypt）。",
      "principle": "对 UTF-8 密码（上限 `1024` 字节）与盐值 `salt` 执行标准多轮交错摘要：`salt` 若以 `$1$` 开头则取最多 8 字符盐运行 `1000` 轮 MD5-crypt 并按特定置换索引经 `crypt64`（`./0-9A-Za-z`）编码输出；若以 `$5$` 开头则支持可选 `rounds=N$`（严格要求 `1000..999999999`，不自动夹断，默认 `5000`）与最多 16 字符盐运行 SHA-256-crypt。若传入 `$2`（bcrypt）、`$6$`（SHA-512）或 1–2 字符传统 DES 盐会显式报错。仅单向计算哈希，不支持口令爆破。",
      "usage": "参数：`salt`（必填，如 `secret` 或完整前缀 `$1$secret$` / `$5$rounds=1000$secret$`）、`algo`（当 `salt` 不带 `$1$`/`$5$` 前缀时选用 `md5` 默认或 `sha256`）。主输入填写明文口令。\n\n```text\nsalt=secret, algo=md5:        dCode -> $1$secret$xoy1MxMutYIelML2TYUkO.\nsalt=$5$rounds=1000$secret$:  dCode -> $5$rounds=1000$secret$u7jT3DrLqkzDTW.cDH1cbH/rTlzBzORpz21lXFJWkUD\n```",
      "tips": [
        "验证 `/etc/shadow` 中的口令哈希时，可直接把整条 `$1$salt$hash` 或 `$5$rounds=...$salt$hash` 贴入 `salt` 参数框，程序会自动截出盐与轮数并对比输出是否一致。",
        "由于代码把纯 1–2 字符且不含 `$` 的 `salt` 视为传统 DES-crypt 格式并拒绝执行，测试 MD5/SHA-256 短盐时请写完整 `$1$ab$` 或使用 3 字符以上盐。"
      ],
      "examples": [
        {
          "in": "dCode",
          "param": "salt=secret, algo=md5",
          "out": "$1$secret$xoy1MxMutYIelML2TYUkO.",
          "run": { "dir": "run", "params": { "salt": "secret", "algo": "md5" }, "match": "exact" }
        },
        {
          "in": "dCode",
          "param": "salt=$5$rounds=1000$secret$",
          "out": "$5$rounds=1000$secret$u7jT3DrLqkzDTW.cDH1cbH/rTlzBzORpz21lXFJWkUD",
          "run": { "dir": "run", "params": { "salt": "$5$rounds=1000$secret$" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\text{MD5-crypt}:\\; 1000\\text{ rounds},\\; |\\text{salt}| \\le 8;\\qquad \\text{SHA256-crypt}:\\; 5000\\text{ default rounds},\\; |\\text{salt}| \\le 16",
          "caption": "Unix crypt(3) $1$ 与 $5$ 算法的默认迭代轮数与盐长度上限"
        }
      ],
      "aka": ["Unix crypt(3)", "MD5-crypt", "SHA-256-crypt", "shadow 密码哈希", "Linux crypt hash", "Fonction hachage crypt"]
    },
    "en": {
      "what": "Unix `crypt(3)` implements the classic `/etc/shadow` password key-derivation formats `$1$` (MD5-crypt by Poul-Henning Kamp, 1994) and `$5$` (SHA-256-crypt by Ulrich Drepper).",
      "principle": "Hashes UTF-8 passwords (`<= 1024` bytes) with `salt`: `$1$` runs 1,000 interleaved MD5 rounds using up to 8 salt characters and encodes 16 bytes via `crypt64` (`./0-9A-Za-z`); `$5$` supports optional `rounds=N$` (`1000..999999999`, default `5000`) and up to 16 salt characters. Plain salts select `algo` (`md5` default or `sha256`), while `$2` (bcrypt), `$6$` (SHA-512), and 1–2 char DES salts are explicitly rejected.",
      "usage": "Parameters: `salt` (required, e.g., `secret`, `$1$secret$`, or `$5$rounds=1000$secret$`), `algo` (`md5` default or `sha256` for plain salts). Enter the password in the main input.\n\n```text\nsalt=secret, algo=md5:        dCode -> $1$secret$xoy1MxMutYIelML2TYUkO.\nsalt=$5$rounds=1000$secret$:  dCode -> $5$rounds=1000$secret$u7jT3DrLqkzDTW.cDH1cbH/rTlzBzORpz21lXFJWkUD\n```",
      "tips": [
        "You can paste a full `$1$salt$hash` or `$5$...$salt$hash` string directly into `salt` to verify a candidate password.",
        "Plain 1- or 2-character salts without `$1$`/`$5$` prefixes are treated as unimplemented legacy DES salts and rejected."
      ],
      "examples": [
        {
          "in": "dCode",
          "param": "salt=secret, algo=md5",
          "out": "$1$secret$xoy1MxMutYIelML2TYUkO.",
          "run": { "dir": "run", "params": { "salt": "secret", "algo": "md5" }, "match": "exact" }
        },
        {
          "in": "dCode",
          "param": "salt=$5$rounds=1000$secret$",
          "out": "$5$rounds=1000$secret$u7jT3DrLqkzDTW.cDH1cbH/rTlzBzORpz21lXFJWkUD",
          "run": { "dir": "run", "params": { "salt": "$5$rounds=1000$secret$" }, "match": "exact" }
        }
      ],
      "formulas": [
        {
          "tex": "\\text{MD5-crypt}:\\; 1000\\text{ rounds},\\; |\\text{salt}| \\le 8;\\qquad \\text{SHA256-crypt}:\\; 5000\\text{ default rounds},\\; |\\text{salt}| \\le 16",
          "caption": "Iteration counts and maximum salt lengths for crypt(3) $1$ and $5$"
        }
      ],
      "aka": ["Unix crypt(3)", "MD5-crypt", "SHA-256-crypt", "Shadow password hash", "Fonction hachage crypt", "Linux password KDF"]
    }
  }
};
