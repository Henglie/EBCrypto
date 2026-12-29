// Bilingual EDU for original-image symbol keyboard ops.
export default {
  "num-kaktovik": {
    "zh": {
      "what": "Kaktovik 因纽特数字是 1994 年阿拉斯加 Kaktovik 中学师生（在教师 William Bartley 指导下）为 Iñupiaq 语二十进制口语计数创制的数字系统（2022 年纳入 Unicode 15.0 `U+1D2C0–U+1D2D3`），采用 5 为子基的结构笔画表示 0–19。",
      "principle": "将非负整数按二十进制展开，每位 0–19 的图形上半记录 5 的个数（0–3 笔），下半记录余数（0–4 笔），0 为交叉线。本结构式入口用 `[上笔数/下笔数]` 与 `[X]` 作为兼容文本载体，并非原始几何笔画本身；原图对照与可点击键盘可逐位输入 0–19。",
      "usage": "无参数。编码输入非负整数，输出十进制与 `[...]` 结构式序列；解码粘贴 `[上/下]` 块或纯数字还原十进制。",
      "examples": [
        {
          "in": "123",
          "out": "123 = [¯/|] [/|||]",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "[¯/|] [/|||]",
          "out": "123",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i 20^i,\\quad 0 \\le d_i < 20",
          "caption": "Kaktovik 二十进制展开（每位 0..19）"
        }
      ],
      "tips": ["本入口使用 `[上笔数/下笔数]` 结构化转写（如 `[¯/|]`）规避旧系统缺字问题；若题目直接给出 Unicode 15.0 字符 `𝋀..𝋓`（`U+1D2C0–U+1D2D3`），请使用 `sym-kaktovik-uni` 算子。","来源：[dCode Kaktovik 数字说明](https://www.dcode.fr/numeration-kaktovik)。"],
      "aka": [
        "Kaktovik 数字",
        "因纽特数字",
        "Iñupiaq numerals",
        "二十进制笔画数字",
        "num-kaktovik"
      ]
    },
    "en": {
      "what": "Kaktovik numerals were devised in 1994 by students and teacher William Bartley in Kaktovik, Alaska for Iñupiaq base-20 counting using sub-base 5 tally strokes for `0–19` (encoded in Unicode 15.0 at `U+1D2C0–U+1D2D3`).",
      "principle": "Integers are expanded in base 20. Each glyph represents $0..19$ with upper strokes for multiples of 5 ($0..3$) and lower strokes for the remainder ($0..4$), with cross-strokes for 0. This structural entry uses `[upper/lower]` and `[X]` as a compatible text carrier rather than drawing the strokes directly.",
      "usage": "No parameters. Encode non-negative integers to structured `[...]` blocks, or decode `[upper/lower]` blocks back to decimal.",
      "examples": [
        {
          "in": "123",
          "out": "123 = [¯/|] [/|||]",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "[¯/|] [/|||]",
          "out": "123",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i 20^i,\\quad 0 \\le d_i < 20",
          "caption": "Kaktovik base-20 expansion"
        }
      ],
      "tips": ["This entry uses structural `[upper/lower]` tokens so glyphs work without special fonts; for raw Unicode 15.0 characters `𝋀..𝋓` (`U+1D2C0–U+1D2D3`), use `sym-kaktovik-uni`.","Source: [dCode Kaktovik Numerals](https://www.dcode.fr/numeration-kaktovik)."],
      "aka": [
        "Kaktovik numerals",
        "Inupiaq numerals",
        "Kaktovik structural",
        "base-20 numerals"
      ]
    }
  },
  "num-sevenseg": {
    "zh": {
      "what": "七段数码管（7-segment display，最早由 Frank W. Wood 于 1908–1910 年取得专利并在 1970 年代电子表与计算器普及）通过亮灭 `a`–`g` 七根笔画显示字符；本工具提供 `0–9` 数字的 3 行 ASCII 线段块双向转换。",
      "principle": "7 个笔画（按附图 `a–g` 定义）共有 $2^7 = 128$ 种组合；十进制数字 `0–9` 对应固定 7 位掩码（如 `0` 为 `63`/`abcdef`，`1` 为 `6`/`bc`，`8` 为 `127`/`abcdefg`）。\n\n**兼容边界**：原站可输入/输出 `abcdefg` 串、7 位二进制（共阴极 CC 或反相共阳极 CA）以及部分英文字母；而本算子作为线性文本载体，仅支持 `0–9` 数字与 3 行高 ASCII 线段块（`_` 与 `|`）之间的转换，不支持字母或 `abcdefg` 串直接解码。",
      "usage": "无参数。编码输入数字串输出 3 行 ASCII 字形；解码粘贴 3 行字形（或用原图七段数字键盘点击输入）还原数字。",
      "examples": [
        {
          "in": "12",
          "out": "     _ \n  |  _|\n  | |_ ",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "     _ \n  |  _|\n  | |_ ",
          "out": "12",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "formulas": [
        {
          "tex": "2^7 = 128",
          "caption": "7 个独立段位共有 128 种亮灭组合"
        }
      ],
      "tips": [
        "解码要求恰好 3 行且每位占 3 列宽加 1 列间隔。",
        "来源：[dCode 七段数码管说明](https://www.dcode.fr/afficheur-7-segments)。"
      ],
      "aka": [
        "七段数码管",
        "7-segment display",
        "7段显示",
        "数码管数字",
        "LED 数码管"
      ]
    },
    "en": {
      "what": "A 7-segment display (patented by Frank W. Wood in 1908–1910 and popularized in 1970s LED/LCD calculators and watches) lights subsets of bars `a`–`g`; this entry converts digits `0–9` to and from 3-row ASCII art.",
      "principle": "Seven segments (`a`–`g` in the diagram) yield $2^7 = 128$ bitmasks (`0` = `63`/`abcdef`, `1` = `6`/`bc`, `8` = `127`/`abcdefg`).\n\n**Scope note**: Unlike tools that accept `abcdefg` segment lists, 7-bit common-cathode/common-anode binary masks, and 7-segment letters, this codec solely converts digits `0–9` to and from 3-row ASCII art (`_` and `|`).",
      "usage": "No parameters. Encode digits into 3-row ASCII segment art, or decode 3-row blocks (or click the original 7-segment digit keyboard) back to digits.",
      "examples": [
        {
          "in": "12",
          "out": "     _ \n  |  _|\n  | |_ ",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "     _ \n  |  _|\n  | |_ ",
          "out": "12",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "formulas": [
        {
          "tex": "2^7 = 128",
          "caption": "Total on/off combinations for seven independent segments"
        }
      ],
      "tips": [
        "Decoding expects 3 lines with 3-column cells separated by 1-space gutters.",
        "Source: [dCode 7-Segment Display](https://www.dcode.fr/afficheur-7-segments)."
      ],
      "aka": [
        "7-segment display",
        "seven segment",
        "LED digits",
        "seven-segment ASCII"
      ]
    }
  },
  "e1-webdings": {
    "zh": {
      "what": "**Webdings** 是微软 1997 年由 Vincent Connare 等人为 Windows 与 Internet Explorer 4 推出的图形符号字体，将 `ASCII` 与 `Latin-1` 字符槽位映射为象形图标；部分字形后被 `Unicode 7.0` 收录，但并非 100% 跨平台一一对应。",
      "principle": "该字体本质上是一张确定性字形替换表 $f: c \\mapsto u$，不改变底层字符编码；现代 Unicode 逐步收录了对应的象形符号（如建筑起重机、奖杯、太阳镜等）。本入口依据 Webdings–Unicode 对照表在码点范围 $c \\in [32, 126] \\cup [128, 255]$（`ASCII 32–126` 与 `Latin-1 128–255`）与对应 Unicode 象形符号间执行双向转换。",
      "usage": "无参数，支持双向 `encode`/`decode`：\n\n- **`encode`**：将 `ASCII`/`Latin-1` 文本转为 Webdings Unicode 符号；遇到控制字符 `127` 或超出 `Latin-1` 范围会显式报错。\n- **`decode`**：粘贴 Webdings Unicode 符号或点击原图符号键盘还原原始字符。\n\n```text\nABC -> 🏗🏘🏙\n```",
      "examples": [
        {
          "in": "ABC",
          "out": "🏗🏘🏙",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "🏗🏘🏙",
          "out": "ABC",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "formulas": [
        {
          "tex": "f(c) = \\mathrm{Webdings}[c], \\qquad c \\in [32, 126] \\cup [128, 255]",
          "caption": "ASCII 与 Latin-1 码位到 Webdings Unicode 象形符号的查表映射"
        }
      ],
      "tips": ["`Webdings` 与 `Wingdings` 属于不同符号字体，码表互不通用；2001 年流传的「`NYC` 在字体中呈眼-心-城市」属于 Webdings 梗而非 Wingdings。","原站明确提示 Unicode 象形符号与 Webdings 原字体并非 100% 兼容，部分字符在不同系统字体下可能回退为方框或彩色 emoji 变体。","来源：[dCode Webdings 字体对照](https://www.dcode.fr/police-webdings)。"],
      "aka": [
        "Webdings",
        "Webdings 字体",
        "Webdings 符号",
        "符号字体替换",
        "e1-webdings"
      ]
    },
    "en": {
      "what": "Webdings is a decorative dingbat font introduced by Microsoft in 1997 for Windows and Internet Explorer 4 (designed by Vincent Connare et al.), mapping ASCII and Latin-1 slots to pictograms—later only partially standardized in Unicode 7.0.",
      "principle": "As a deterministic font-level substitution $f: c \\mapsto u$, Webdings alters displayed glyphs rather than text semantics; many pictograms were later standardized in `Unicode 7.0`. This codec maps code points $c \\in [32, 126] \\cup [128, 255]$ (`ASCII 32–126` and `Latin-1 128–255`) to and from their corresponding Webdings Unicode symbols.",
      "usage": "No parameters (`encode`/`decode`):\n\n- **`encode`**: converts `ASCII`/`Latin-1` text to Webdings Unicode symbols (code point `127` or values above `255` raise an error).\n- **`decode`**: paste Webdings symbols or use the original Webdings glyph keyboard to restore text.\n\n```text\nABC -> 🏗🏘🏙\n```",
      "examples": [
        {
          "in": "ABC",
          "out": "🏗🏘🏙",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "🏗🏘🏙",
          "out": "ABC",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "formulas": [
        {
          "tex": "f(c) = \\mathrm{Webdings}[c], \\qquad c \\in [32, 126] \\cup [128, 255]",
          "caption": "Lookup mapping from ASCII/Latin-1 code points to Webdings Unicode pictograms"
        }
      ],
      "tips": ["Webdings and Wingdings use completely distinct tables; the 2001 `\"NYC\"` eye-heart-city trick comes from Webdings, not Wingdings.","Unicode pictograms are not 100% identical to original Webdings font glyphs across all operating systems and fonts.","Source: [dCode Webdings](https://www.dcode.fr/police-webdings)."],
      "aka": [
        "Webdings",
        "Webdings font",
        "Microsoft Webdings",
        "dingbat font"
      ]
    }
  }
};
