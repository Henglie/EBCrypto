// Bilingual (ZH + EN) Markdown + LaTeX EDU cards for dcode-extras-2026-10/cat-text (113 ops).
export default {
  "txt-typoglycemia": {
    zh: {
      what: "Typoglycemia（剑桥阅读效应）变换：保留每个单词的首尾字母不动，仅打乱内部字母顺序，用来演示人脑在阅读英文或法文时依赖词形轮廓与首尾锚点识别单词的现象。",
      principle: "正则匹配长度 $\\ge 3$ 的拉丁字母词 `[A-Za-zà-ÿ]{3,}`，拆分首字母 `w[0]`、末字母 `w[w.length-1]` 与中间切片 `w.slice(1, -1)`。`mode=fixe` 时对中间字符数组执行默认 Unicode 码位排序，输出完全确定；`mode=random` 时调用统一随机源执行 Fisher–Yates 洗牌。长度 $< 3$ 的词与非字母分隔符原样保留。",
      usage: "参数 `mode` 可选 `fixe`（确定排序，默认）或 `random`（随机打乱）。直接输入待处理文本即可。\n\n```text\nCambridge reading test\n```",
      tips: [
        "长度为 1 或 2 的单词没有中间字母可换位，输出与原文完全一致；3 字母词只有 1 个中间字母，同样保持不变。",
        "仅作用于 ASCII 与 `à-ÿ` 拉丁字母词；汉字、数字和符号不会参与打乱。",
        "来源：[dCode Typoglycémie](https://www.dcode.fr/typoglycemie)。",
      ],
      examples: [
        {
          in: "Cambridge reading test",
          param: "mode=fixe",
          out: "Cabdgimre radeing test",
          desc: "确定性模式下中间字母按码位升序排列。",
          run: { dir: "run", params: { mode: "fixe" }, match: "exact" },
        },
      ],
      aka: ["Typoglycemia", "Typoglycémie", "Cambridge effect", "剑桥效应乱序", "首尾保留打乱", "词内字母重排"],
    },
    en: {
      what: "Typoglycemia transformation keeps each word's first and last letters fixed while scrambling the interior letters, demonstrating how readers recognize words from outer boundary anchors.",
      principle: "Matches Latin words of length $\\ge 3$ via `[A-Za-zà-ÿ]{3,}`, isolates `w[0]` and `w[w.length-1]`, and rearranges `w.slice(1, -1)`. When `mode=fixe`, interior characters are sorted deterministically by UTF-16 code unit; when `mode=random`, they are shuffled via the shared CSPRNG Fisher–Yates helper. Words shorter than 3 characters and delimiters pass through untouched.",
      usage: "Parameter `mode` accepts `fixe` (deterministic sort, default) or `random` (random shuffle). Enter plain text directly.\n\n```text\nCambridge reading test\n```",
      tips: [
        "Words of length 1–3 cannot change under this rule because 0 or 1 interior character has only one arrangement.",
        "Only `[A-Za-zà-ÿ]` sequences are transformed; uppercase interior letters sort before lowercase in `fixe` mode due to code-point order.",
        "Source: [dCode Typoglycemia](https://www.dcode.fr/typoglycemie).",
      ],
      examples: [
        {
          in: "Cambridge reading test",
          param: "mode=fixe",
          out: "Cabdgimre radeing test",
          desc: "Deterministic mode sorts interior letters by code unit.",
          run: { dir: "run", params: { mode: "fixe" }, match: "exact" },
        },
      ],
      aka: ["Typoglycemia", "Typoglycémie", "Cambridge reading effect", "scrambled inner letters", "word interior shuffle", "首尾保留打乱"],
    },
  },
  "txt-boustrophedon": {
    zh: {
      what: "牛耕式转行（Boustrophédon）模仿古希腊与早期铭文的书写方式：一行从左向右、下一行从右向左往返折叠，形成连续 S 形阅读路径。",
      principle: "先将输入中的连续空白归并为单个空格并去除首尾空白，再按固定宽度 $w$（整数 $2 \\le w \\le 200$）切片。设第 $k$ 行从 $0$ 起算：偶数行（$k \\equiv 0 \\pmod 2$）正向输出，奇数行（$k \\equiv 1 \\pmod 2$）按 Unicode 码位反转后输出。",
      usage: "参数 `width` 为每行字符宽度（默认 `5`，范围 `2..200`）。由于只归并空白并在偶数行后反转奇数行，用相同 `width` 将输出换行去掉或按行再处理前需注意末尾短行并未填充。\n\n```text\nHELLO WORLD\n```",
      tips: [
        "末尾不足 $w$ 个字符的奇数行会直接反转剩余字符（如 `D` 保持 `D`，两位 `XY` 变为 `YX`），不补空格。",
        "原输入中的连续空格和换行会被先压成单空格再按固定宽度切分，因此不保留原始段落换行；若需逐行原地翻转请使用对应按行模式。",
        "来源：[dCode Boustrophedon](https://www.dcode.fr/ecriture-boustrophedon)。",
      ],
      examples: [
        {
          in: "HELLO WORLD",
          param: "width=5",
          out: "HELLO\nLROW \nD",
          desc: "第 0 行正向 `HELLO`，第 1 行将 ` WORL` 反转为 `LROW `，第 2 行输出 `D`。",
          run: { dir: "run", params: { width: "5" }, match: "exact" },
        },
      ],
      aka: ["Boustrophedon", "Boustrophédon", "牛耕式书写", "蛇形折行", "奇偶行反向", "往返转行"],
    },
    en: {
      what: "Boustrophedon line wrapping emulates ancient inscriptions that alternate reading direction on every line—left-to-right on even lines and right-to-left on odd lines.",
      principle: "Normalizes whitespace runs to single spaces and trims ends, then slices the string into chunks of integer width $w$ ($2 \\le w \\le 200$). For 0-based line index $k$, even rows ($k \\bmod 2 = 0$) stay forward and odd rows ($k \\bmod 2 = 1$) are reversed by Unicode code point.",
      usage: "Parameter `width` sets the wrap width (default `5`, allowed `2..200`). Enter any text string.\n\n```text\nHELLO WORLD\n```",
      tips: [
        "Short trailing odd lines are reversed as-is without padding to width $w$.",
        "All original line breaks and multiple spaces collapse into single spaces before slicing.",
        "Source: [dCode Boustrophedon](https://www.dcode.fr/ecriture-boustrophedon).",
      ],
      examples: [
        {
          in: "HELLO WORLD",
          param: "width=5",
          out: "HELLO\nLROW \nD",
          desc: "Line 0 is forward, line 1 reverses `' WORL'` to `'LROW '`, line 2 is `'D'`.",
          run: { dir: "run", params: { width: "5" }, match: "exact" },
        },
      ],
      aka: ["Boustrophedon", "Boustrophédon", "alternating line direction", "ox-turning writing", "牛耕式书写", "往返转行"],
    },
  },
  "txt-reverse": {
    zh: {
      what: "整串反转（Sens Inverse）把整段文本从末尾到开头完全倒序排列，是对合变换（执行两次即可还原原文），常见于 CTF 倒写提示与回文构造。",
      principle: "使用展开运算符 `[...String(t)]` 按 Unicode 码位切分为字符数组后调用 `.reverse().join('')`，因此代理对（如 Emoji）不会被拆成乱码，但含组合变音符时组合符与基字符的相对顺序会颠倒。",
      usage: "无参数。直接输入需要倒序的字符串或密文。\n\n```text\nstressed\n```",
      tips: [
        "整串反转是自逆操作：对输出再次运行即可恢复原串。",
        "若文本含 NFD 组合重音符（如 `e\\u0301`），码位反转会把重音符移到前一个字符之后；需要保留字素簇时应先做 NFC 归一化。",
        "来源：[dCode Sens Inverse](https://www.dcode.fr/ecriture-sens-inverse)。",
      ],
      examples: [
        {
          in: "stressed",
          out: "desserts",
          desc: "整串码位完全倒序，还原为另一英文单词。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Reverse text", "Sens Inverse", "整串反转", "字符串倒序", "倒写文本", "字符串逆序"],
    },
    en: {
      what: "Reverse text flips the entire input from end to start, forming an involution commonly seen in backward-written CTF clues and semordnilap puzzles.",
      principle: "Splits the input by Unicode code point via `[...String(t)]` and joins `.reverse()`, keeping surrogate pairs intact while reversing code-point order.",
      usage: "No parameters. Enter any string to reverse.\n\n```text\nstressed\n```",
      tips: [
        "Applying the operation twice restores the original code-point sequence.",
        "Decomposed combining marks (NFD) move to the opposite neighbor after reversal; normalize to NFC first if needed.",
        "Source: [dCode Reverse Writing](https://www.dcode.fr/ecriture-sens-inverse).",
      ],
      examples: [
        {
          in: "stressed",
          out: "desserts",
          desc: "Full code-point reversal turns stressed into desserts.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Reverse text", "Sens Inverse", "backward text", "string reversal", "semordnilap", "整串反转"],
    },
  },
  "txt-updown": {
    zh: {
      what: "上下颠倒（À l'envers）将拉丁字母、数字及常见标点替换为旋转 180° 的 Unicode 倒置字形（如 `a→ɐ`、`e→ǝ`），同时把整串倒序，使文本从视觉上呈现上下倒置效果。",
      principle: "编码时按码位数组反转整串，再查 `FLIP` 表映射字符（如 `a↔ɐ`、`b↔q`、`d↔p`、`e↔ǝ`、`1↔Ɩ`、`2↔ᄅ`、`?↔¿`），未收录字符原样保留。解码时构造 `FLIP` 逆映射表并再次反转整串还原。注意表中 `l→l`、`o→o`、`s→s`、`x→x`、`z→z`、`0→0`、`8→8` 与部分大写字母保持自身字形。",
      usage: "无参数，支持双向转换：`encode` 生成倒置文本，`decode` 还原。\n\n```text\nhello\n```",
      tips: [
        "因为 `d↔p`、`b↔q`、`6↔9`、`l→l`、`o→o` 在部分映射下共用视觉对称符号，少量字符与原字母重合时反向查表会映射到表内对应键。",
        "如果输入本身已包含倒置字符再执行 `encode`，未在正表键集中的字符会原样保留；请确认方向为 `decode` 再还原。",
        "来源：[dCode Écriture à l'Envers](https://www.dcode.fr/ecriture-a-l-envers)。",
      ],
      examples: [
        {
          in: "hello",
          out: "ollǝɥ",
          desc: "整串倒序并替换为倒置字形。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "ollǝɥ",
          out: "hello",
          desc: "反向查表并反转还原原文。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Upside down text", "À l'envers", "上下颠倒", "倒置文字", "180度翻转文本", "倒写字形"],
    },
    en: {
      what: "Upside-down text rotates Latin letters, digits, and punctuation by 180 degrees using Unicode flipped glyphs (such as `a→ɐ`, `e→ǝ`) and reverses character order so lines read upside down.",
      principle: "Encoding reverses the code-point sequence and substitutes characters via the `FLIP` lookup table (`a→ɐ`, `e→ǝ`, `h→ɥ`, `1→Ɩ`, `?→¿`, etc.), passing unmapped characters through. Decoding reverses again using the inverse map. Note that letters such as `l`, `o`, `s`, `x`, `z` map to themselves.",
      usage: "No parameters. Use `encode` to flip text and `decode` to restore.\n\n```text\nhello\n```",
      tips: [
        "Some pairs (`b/q`, `d/p`, `6/9`) are mutual inversions while symmetric letters (`l`, `o`, `s`, `x`, `z`) stay unchanged.",
        "Only characters in the `FLIP` table are transformed; non-Latin scripts remain untouched in reversed order.",
        "Source: [dCode Upside Down](https://www.dcode.fr/ecriture-a-l-envers).",
      ],
      examples: [
        {
          in: "hello",
          out: "ollǝɥ",
          desc: "Encodes hello to flipped and reversed glyphs.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "ollǝɥ",
          out: "hello",
          desc: "Decodes flipped glyphs back to hello.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Upside down text", "À l'envers", "flip text", "180 degree text", "inverted Unicode text", "上下颠倒"],
    },
  },
  "txt-case": {
    zh: {
      what: "大小写变换（Majuscules & Minuscules）对文本中的拉丁字母执行全部大写、全部小写、交替大小写、逐字符反转大小写或随机大小写变换。",
      principle: "遍历码位，对满足 `[a-zA-Zà-ÿÀ-Ÿ]` 的字母按 `mode` 转换：`upper`/`lower` 调用 `.toUpperCase()`/`.toLowerCase()`；`alt` 使用仅对字母递增的计数器 `i` 使偶数位大写、奇数位小写；`invert` 翻转原有大小写；`random` 通过统一随机源等概率二选一。非字母字符原样保留且不推进 `alt` 计数。",
      usage: "参数 `mode` 可选 `upper`（默认）、`lower`、`alt`、`invert`、`random`。\n\n```text\nHello World!\n```",
      tips: [
        "`alt`（交替式）只对字母推进奇偶计数，空格和标点不会打乱交替节拍。",
        "大小写变换在密码题中常配合隐写（如大小写编码二进制位）或规范化密文格式使用；`upper`/`lower` 为有损归并，`invert` 为自逆操作。",
        "来源：[dCode Majuscule et Minuscule](https://www.dcode.fr/majuscules-minuscules)。",
      ],
      examples: [
        {
          in: "Hello World!",
          param: "mode=alt",
          out: "HeLlO wOrLd!",
          desc: "仅字母推进奇偶交替，空格保持原样。",
          run: { dir: "run", params: { mode: "alt" }, match: "exact" },
        },
        {
          in: "Hello World!",
          param: "mode=invert",
          out: "hELLO wORLD!",
          desc: "逐字母反转大小写（自逆）。",
          run: { dir: "run", params: { mode: "invert" }, match: "exact" },
        },
      ],
      aka: ["Case converter", "Majuscules Minuscules", "大小写变换", "交替大小写", "大小写反转", "sponge case"],
    },
    en: {
      what: "Case converter transforms Latin letters into uppercase, lowercase, alternating case, inverted case, or random case while preserving non-letter characters.",
      principle: "Iterates code points matching `[a-zA-Zà-ÿÀ-Ÿ]`: `upper` and `lower` normalize case; `alt` alternates upper/lower using a letter-only index counter `i`; `invert` flips each letter's current case; `random` picks upper/lower via `randInt(2)`. Non-letters pass through without advancing the `alt` counter.",
      usage: "Parameter `mode` selects `upper` (default), `lower`, `alt`, `invert`, or `random`.\n\n```text\nHello World!\n```",
      tips: [
        "In `alt` mode, spaces and punctuation do not consume an alternation step.",
        "`invert` is an involution (self-inverse), whereas `upper` and `lower` erase original casing.",
        "Source: [dCode Case Converter](https://www.dcode.fr/majuscules-minuscules).",
      ],
      examples: [
        {
          in: "Hello World!",
          param: "mode=alt",
          out: "HeLlO wOrLd!",
          desc: "Alternating case skipping whitespace.",
          run: { dir: "run", params: { mode: "alt" }, match: "exact" },
        },
        {
          in: "Hello World!",
          param: "mode=invert",
          out: "hELLO wORLD!",
          desc: "Inverts every letter's case.",
          run: { dir: "run", params: { mode: "invert" }, match: "exact" },
        },
      ],
      aka: ["Case converter", "Majuscules Minuscules", "toggle case", "alternating caps", "invert case", "大小写变换"],
    },
  },
  "txt-sortchars": {
    zh: {
      what: "字符排序（Tri de Lettres）把输入字符串中的所有字符作为一个整体按序列排序，可用于构造字母指纹（canonical anagram key）或分析字符组成。",
      principle: "将文本按码位拆分为数组 `[...String(t)]`（包含空格与标点）。`ci=non` 时按 JavaScript 默认 UTF-16 码元字典序排序（大写字母 `A-Z` 排在小写 `a-z` 之前）；`ci=oui` 时按 `.toLowerCase()` 结果比较，保留原始大小写但将同字母归并相邻（稳定排序下维持相对顺序）。",
      usage: "参数 `ci` 控制是否忽略大小写：`non`（区分大小写，默认）或 `oui`（忽略大小写）。\n\n```text\ndcbaDCBA\n```",
      tips: [
        "本工具会保留输入中的所有空白符和换行符（排在可打印字符之前），若只想排序纯字母可先去除空格。",
        "两段文本若经 `txt-sortchars` 后结果完全相同，说明它们构成精确的字符多重集互为变位（anagram）。",
        "来源：[dCode Tri de Lettres](https://www.dcode.fr/tri-lettres)。",
      ],
      examples: [
        {
          in: "dcbaDCBA",
          param: "ci=non",
          out: "ABCDabcd",
          desc: "区分大小写时大写码位 65–90 排在 97–122 之前。",
          run: { dir: "run", params: { ci: "non" }, match: "exact" },
        },
        {
          in: "dcbaDCBA",
          param: "ci=oui",
          out: "aAbBcCdD",
          desc: "忽略大小写归并同字母并保持稳定相对顺序。",
          run: { dir: "run", params: { ci: "oui" }, match: "exact" },
        },
      ],
      aka: ["Sort characters", "Tri de Lettres", "字符排序", "字母表排序", "字母指纹", "alphagram string"],
    },
    en: {
      what: "Character sorter sorts all characters in the input string as a single sequence, useful for building canonical anagram signatures or inspecting character multisets.",
      principle: "Splits the string into code points `[...String(t)]` (including spaces and punctuation). With `ci=non`, sorting uses standard UTF-16 code-unit order (`A-Z` before `a-z`); with `ci=oui`, comparisons use `.toLowerCase()`, grouping matching letters together while preserving stable order.",
      usage: "Parameter `ci` toggles case-insensitive comparison: `non` (case-sensitive, default) or `oui` (case-insensitive).\n\n```text\ndcbaDCBA\n```",
      tips: [
        "Whitespace and newlines are included in the sort and move to the beginning of the output.",
        "If two strings produce identical output, they are exact character-level permutations of each other.",
        "Source: [dCode Sort Letters](https://www.dcode.fr/tri-lettres).",
      ],
      examples: [
        {
          in: "dcbaDCBA",
          param: "ci=non",
          out: "ABCDabcd",
          desc: "Case-sensitive sort places uppercase before lowercase.",
          run: { dir: "run", params: { ci: "non" }, match: "exact" },
        },
        {
          in: "dcbaDCBA",
          param: "ci=oui",
          out: "aAbBcCdD",
          desc: "Case-insensitive sort groups matching letters together.",
          run: { dir: "run", params: { ci: "oui" }, match: "exact" },
        },
      ],
      aka: ["Sort characters", "Tri de Lettres", "sort letters", "character sort", "anagram signature", "字符排序"],
    },
  },
  "txt-sortlist": {
    zh: {
      what: "列表排序（Tri de Liste）按行读取列表条目，支持字典序（含中文拼音序）、数值序与字符长度序，并可一键倒序或去重。",
      principle: "通过 `parseList(t)` 按换行切分并过滤空行、去除每行首尾空白。`mode=lex` 调用 `localeCompare(..., 'zh-Hans-u-co-pinyin')`；`mode=num` 按 `Number(a) - Number(b)` 排序（非数值或相等时回退 `localeCompare`）；`mode=len` 按字符串 `.length` 升序（同长按字典序）。随后按 `desc=oui` 整体反转，再按 `dedup=oui` 使用 `Set` 去重。",
      usage: "参数 `mode`（`lex`/`num`/`len`，默认 `lex`）、`desc`（`non`/`oui`，默认 `non`）、`dedup`（`non`/`oui`，默认 `non`）。每行输入一项。\n\n```text\n10\n2\n30\n```",
      tips: [
        "由于代码先执行 `desc` 反转再执行 `dedup` 去重，在降序＋去重时重复项会保留最后一次（反转后最先出现）的位置顺序。",
        "输入带逗号的单行列表不会被自动拆项，若需按逗号切分请先使用分隔符转换。",
        "来源：[dCode Tri de Liste](https://www.dcode.fr/tri-liste)。",
      ],
      examples: [
        {
          in: "10\n2\n30",
          param: "mode=num",
          out: "2\n10\n30",
          desc: "按数值大小升序排列，而非字典序 `10, 2, 30`。",
          run: { dir: "run", params: { mode: "num", desc: "non", dedup: "non" }, match: "exact" },
        },
        {
          in: "pear\napple\npear",
          param: "mode=lex, dedup=oui",
          out: "apple\npear",
          desc: "字典序排序并去除重复行。",
          run: { dir: "run", params: { mode: "lex", desc: "non", dedup: "oui" }, match: "exact" },
        },
      ],
      aka: ["Sort list", "Tri de Liste", "列表排序", "按行排序", "数值排序", "去重排序"],
    },
    en: {
      what: "List sorter sorts line-delimited items lexicographically, numerically, or by string length, with optional descending reversal and deduplication.",
      principle: "Splits input by newlines via `parseList(t)` (trimming lines and dropping blanks). `mode=lex` uses `localeCompare(..., 'zh-Hans-u-co-pinyin')`; `mode=num` sorts by `Number(a) - Number(b)`; `mode=len` sorts by `.length`. Optional `desc=oui` reverses the sorted list before `dedup=oui` deduplicates with `Set`.",
      usage: "Parameters: `mode` (`lex` default, `num`, `len`), `desc` (`non` default, `oui`), `dedup` (`non` default, `oui`). Supply one item per line.\n\n```text\n10\n2\n30\n```",
      tips: [
        "Comma-separated single lines are treated as one item; split by delimiter first if needed.",
        "`num` mode relies on `Number(x)`, so non-numeric lines fall back to `localeCompare`.",
        "Source: [dCode Sort List](https://www.dcode.fr/tri-liste).",
      ],
      examples: [
        {
          in: "10\n2\n30",
          param: "mode=num",
          out: "2\n10\n30",
          desc: "Numeric sort orders 2 before 10.",
          run: { dir: "run", params: { mode: "num", desc: "non", dedup: "non" }, match: "exact" },
        },
        {
          in: "pear\napple\npear",
          param: "mode=lex, dedup=oui",
          out: "apple\npear",
          desc: "Lexicographical sort with deduplication.",
          run: { dir: "run", params: { mode: "lex", desc: "non", dedup: "oui" }, match: "exact" },
        },
      ],
      aka: ["Sort list", "Tri de Liste", "line sorter", "numeric line sort", "unique line sort", "列表排序"],
    },
  },
  "txt-duplicates": {
    zh: {
      what: "重复项检测（Doublons）统计按行列表中各项的出现频次，列出所有出现次数 $> 1$ 的重复条目（按频次降序），并可选附上完整去重列表。",
      principle: "调用 `parseList(t)` 按行解析并去除每行首尾空白，利用 `Map` 累加精确字符串频次。筛选计数 $> 1$ 的条目并按计数降序输出；当 `uniq=oui` 时按首次出现顺序输出全部去重条目。",
      usage: "参数 `uniq` 可选 `non`（默认，仅报告重复项）或 `oui`（附加去重列表）。每行填写一项。\n\n```text\nflag\ntest\nflag\nkey\n```",
      tips: [
        "严格区分大小写（`Flag` 与 `flag` 视为不同项），如需忽略大小写请先统一大小写。",
        "空行会被 `parseList` 自动忽略，每行前后的空白也会被裁掉再做比对。",
        "来源：[dCode Détecteur de Doublons](https://www.dcode.fr/detecteur-doublon)。",
      ],
      examples: [
        {
          in: "flag\ntest\nflag\nkey",
          param: "uniq=oui",
          out: "共 4 项，去重后 3 项，重复 1 种：\nflag × 2\n\n去重列表：\nflag\ntest\nkey",
          desc: "统计重复条目 `flag × 2` 并附加去重列表。",
          run: { dir: "run", params: { uniq: "oui" }, match: "exact" },
        },
      ],
      aka: ["Find duplicates", "Doublons", "重复项检测", "列表去重", "行频次统计", "deduplicate list"],
    },
    en: {
      what: "Duplicate detector counts line occurrences in a list, reports every item appearing more than once sorted by frequency, and optionally appends a deduplicated list.",
      principle: "Parses lines via `parseList(t)` (trimming whitespace and skipping empty lines) and counts exact string frequencies in a `Map`. Entries with count $> 1$ are sorted descending by count; `uniq=oui` appends unique keys in first-seen order.",
      usage: "Parameter `uniq` accepts `non` (default) or `oui` (append unique items). Enter one item per line.\n\n```text\nflag\ntest\nflag\nkey\n```",
      tips: [
        "Comparison is case-sensitive (`Flag` and `flag` are counted separately).",
        "Leading/trailing spaces on each line and blank lines are stripped before counting.",
        "Source: [dCode Duplicate Finder](https://www.dcode.fr/detecteur-doublon).",
      ],
      examples: [
        {
          in: "flag\ntest\nflag\nkey",
          param: "uniq=oui",
          out: "共 4 项，去重后 3 项，重复 1 种：\nflag × 2\n\n去重列表：\nflag\ntest\nkey",
          desc: "Reports duplicate frequency and appends unique entries (headings remain Chinese).",
          run: { dir: "run", params: { uniq: "oui" }, match: "exact" },
        },
      ],
      aka: ["Duplicate detector", "Détecteur de Doublons", "find duplicate lines", "unique list", "frequency list", "重复项检测"],
    },
  },
  "txt-despace": {
    zh: {
      what: "空白处理（Suppression des Espaces）提供四种常用空白清理策略：仅删半角空格、删除全部空白符（含制表符与换行）、压缩连续空白，以及逐行去除首尾空白。",
      principle: "`spaces` 执行 `.replace(/ /g, '')`（保留制表符和换行）；`all` 执行 `.replace(/\\s+/g, '')` 移除一切空白字符；`squeeze` 将连续 `[ \\t]+` 压成单个空格并去掉换行前后的空格后整体 `.trim()`；`trim` 按行切分后逐行 `.trim()` 并保留换行结构。",
      usage: "参数 `mode` 可选 `all`（默认）、`spaces`、`squeeze`、`trim`。\n\n```text\n  a   b \n c  \n```",
      tips: [
        "在 CTF 中清理十六进制串、Base64 或分组密文里的换行与空格时常用 `all` 模式。",
        "`spaces` 只删 ASCII `U+0020` 空格，不会清除制表符 `\\t`、换行 `\\n` 或全角空格 `\\u3000`；处理全角空格请用 `all`。",
        "来源：[dCode Suppression des Espaces](https://www.dcode.fr/suppression-espaces)。",
      ],
      examples: [
        {
          in: "  a   b \n c  ",
          param: "mode=squeeze",
          out: "a b\nc",
          desc: "压缩行内连续空白并清理行首尾空格，保留换行。",
          run: { dir: "run", params: { mode: "squeeze" }, match: "exact" },
        },
        {
          in: "a b\nc d",
          param: "mode=all",
          out: "abcd",
          desc: "清除所有空格与换行符。",
          run: { dir: "run", params: { mode: "all" }, match: "exact" },
        },
      ],
      aka: ["Remove spaces", "Suppression des Espaces", "空白处理", "删除空格", "压缩空白", "strip whitespace"],
    },
    en: {
      what: "Whitespace cleaner removes ASCII spaces only, strips all whitespace (including tabs and newlines), squeezes repeated horizontal whitespace, or trims each line.",
      principle: "`spaces` runs `.replace(/ /g, '')`; `all` removes all `\\s+`; `squeeze` collapses `[ \\t]+` to single spaces, strips spaces adjacent to newlines, and trims ends; `trim` trims each line independently while preserving line breaks.",
      usage: "Parameter `mode` selects `all` (default), `spaces`, `squeeze`, or `trim`.\n\n```text\n  a   b \n c  \n```",
      tips: [
        "Use `all` to compact wrapped Base64, hex dumps, or spaced cipher blocks.",
        "`spaces` targets only ASCII `U+0020`, leaving tabs, newlines, and non-ASCII spaces intact.",
        "Source: [dCode Remove Spaces](https://www.dcode.fr/suppression-espaces).",
      ],
      examples: [
        {
          in: "  a   b \n c  ",
          param: "mode=squeeze",
          out: "a b\nc",
          desc: "Collapses horizontal spaces while keeping line breaks.",
          run: { dir: "run", params: { mode: "squeeze" }, match: "exact" },
        },
        {
          in: "a b\nc d",
          param: "mode=all",
          out: "abcd",
          desc: "Removes all whitespace including newlines.",
          run: { dir: "run", params: { mode: "all" }, match: "exact" },
        },
      ],
      aka: ["Remove spaces", "Suppression des Espaces", "strip whitespace", "trim lines", "collapse spaces", "空白处理"],
    },
  },
  "txt-blocks": {
    zh: {
      what: "分块切分（Blocs de Lettres）把文本按固定长度 $N$ 切分成等宽字符块并用分隔符连接（如古典密码常见的 5 字母一组），也支持反向去掉分隔符并回整串。",
      principle: "`dir=cut` 时按 UTF-16 索引步长 $n$（整数 $1 \\le n \\le 1000$）调用 `s.slice(i, i + n)` 切块，最后一段不足 $n$ 时原样保留，再用 `sep` 拼接。`dir=join` 时执行 `s.split(sep).join('')` 移除指定分隔符。",
      usage: "参数 `size`（块大小，默认 `5`，范围 `1..1000`）、`sep`（分隔符，默认单个空格）、`dir`（`cut` 切块，默认；`join` 并块）。注意本工具按原文本字符切片，不会自动删空格。\n\n```text\nHELLOWORLD\n```",
      tips: [
        "如果原输入自带空格或换行，`txt-blocks` 会把它们当作普通字符一起计入块长；处理古典密码前可先用 `txt-despace` 清除空白。",
        "`sep` 留空时默认回退为空格 `' '`；若要按换行分块，可直接把参数设为实际换行或改用 `txt-wordwrap`。",
        "来源：[dCode Découpage en Blocs de Lettres](https://www.dcode.fr/decoupage-blocs-letters)。",
      ],
      examples: [
        {
          in: "HELLOWORLD",
          param: "size=3, sep=-, dir=cut",
          out: "HEL-LOW-ORL-D",
          desc: "每 3 个字符切一块，末尾余 1 个字符 `D`。",
          run: { dir: "run", params: { size: "3", sep: "-", dir: "cut" }, match: "exact" },
        },
        {
          in: "HEL-LOW-ORL-D",
          param: "sep=-, dir=join",
          out: "HELLOWORLD",
          desc: "移除分隔符还原整串。",
          run: { dir: "run", params: { size: "3", sep: "-", dir: "join" }, match: "exact" },
        },
      ],
      aka: ["Split into blocks", "Découpage en Blocs de Lettres", "分块切分", "固定长度分组", "五字母分组", "group characters"],
    },
    en: {
      what: "Block splitter chunks text into fixed-length segments joined by a separator (such as 5-letter cipher groups) and reverses the process by stripping the separator.",
      principle: "When `dir=cut`, slices the string every $n$ UTF-16 code units ($1 \\le n \\le 1000$) via `s.slice(i, i + n)`, keeping any shorter trailing chunk, and joins with `sep`. When `dir=join`, runs `s.split(sep).join('')`.",
      usage: "Parameters: `size` (default `5`, range `1..1000`), `sep` (default single space), `dir` (`cut` default, or `join`). Existing spaces/newlines count as characters.\n\n```text\nHELLOWORLD\n```",
      tips: [
        "Strip spaces/newlines first if you want pure letter groups.",
        "Leaving `sep` empty falls back to a single space `' '`.",
        "Source: [dCode Letter Blocks](https://www.dcode.fr/decoupage-blocs-letters).",
      ],
      examples: [
        {
          in: "HELLOWORLD",
          param: "size=3, sep=-, dir=cut",
          out: "HEL-LOW-ORL-D",
          desc: "Chunks into 3-character blocks joined by hyphens.",
          run: { dir: "run", params: { size: "3", sep: "-", dir: "cut" }, match: "exact" },
        },
        {
          in: "HEL-LOW-ORL-D",
          param: "sep=-, dir=join",
          out: "HELLOWORLD",
          desc: "Joins blocks back by removing hyphens.",
          run: { dir: "run", params: { size: "3", sep: "-", dir: "join" }, match: "exact" },
        },
      ],
      aka: ["Block splitter", "Découpage en Blocs de Lettres", "fixed-width chunks", "5-letter groups", "chunk text", "分块切分"],
    },
  },
  "txt-joindelim": {
    zh: {
      what: "换分隔符（Virgules 等）用于在「每行一项的列表」与「指定分隔符连接的单行串」之间互相转换，方便快速把多行数据拼成逗号/分号列表或拆回多行。",
      principle: "`dir=join` 调用 `parseList(t)` 按行切分并去除每行首尾空白，再用 `sep` 连接。`dir=split` 当 `sep` 首字符为 `,` 时按 `/,\\s*/` 拆行，否则将 `sep` 正则转义后全局拆分，再逐项 `.trim()` 并过滤空项。",
      usage: "参数 `sep`（分隔符，默认 `', '`）与 `dir`（`join` 并成一行，默认；`split` 拆成多行）。\n\n```text\nalpha\nbeta\ngamma\n```",
      tips: [
        "在 `split` 模式下如果 `sep` 以逗号开头（如 `,` 或 `, `），会自动兼容逗号后有无空格，避免拆出多余前导空格。",
        "空行或拆分出的空项会被自动过滤，不会产生空白行。",
        "来源：[dCode Séparation par des Virgules](https://www.dcode.fr/separation-valeurs)。",
      ],
      examples: [
        {
          in: "alpha\nbeta\ngamma",
          param: "sep=, , dir=join",
          out: "alpha, beta, gamma",
          desc: "多行列表合并为逗号分隔的单行。",
          run: { dir: "run", params: { sep: ", ", dir: "join" }, match: "exact" },
        },
        {
          in: "alpha, beta, gamma",
          param: "sep=, , dir=split",
          out: "alpha\nbeta\ngamma",
          desc: "按逗号拆回每行一项。",
          run: { dir: "run", params: { sep: ", ", dir: "split" }, match: "exact" },
        },
      ],
      aka: ["Join or split delimiter", "Séparation par des Virgules", "换分隔符", "逗号分隔", "多行转单行", "CSV join split"],
    },
    en: {
      what: "Delimiter converter switches between newline-separated lists and single-line delimiter-separated strings (commas, semicolons, pipes, etc.).",
      principle: "`dir=join` parses trimmed non-empty lines via `parseList(t)` and joins them with `sep`. `dir=split` splits on `/,\\s*/` when `sep` starts with `,`, or on the escaped literal `sep` otherwise, trimming and dropping empty items.",
      usage: "Parameters: `sep` (default `', '`) and `dir` (`join` default, or `split`).\n\n```text\nalpha\nbeta\ngamma\n```",
      tips: [
        "When `sep` starts with a comma, `split` handles both `,` and `, ` cleanly.",
        "Empty lines and empty split segments are automatically removed.",
        "Source: [dCode Comma Separation](https://www.dcode.fr/separation-valeurs).",
      ],
      examples: [
        {
          in: "alpha\nbeta\ngamma",
          param: "sep=, , dir=join",
          out: "alpha, beta, gamma",
          desc: "Joins multiline entries with comma-space.",
          run: { dir: "run", params: { sep: ", ", dir: "join" }, match: "exact" },
        },
        {
          in: "alpha, beta, gamma",
          param: "sep=, , dir=split",
          out: "alpha\nbeta\ngamma",
          desc: "Splits comma-separated values back into lines.",
          run: { dir: "run", params: { sep: ", ", dir: "split" }, match: "exact" },
        },
      ],
      aka: ["Delimiter joiner", "Séparation par des Virgules", "comma separator", "lines to CSV", "CSV to lines", "换分隔符"],
    },
  },
  "txt-zeropad": {
    zh: {
      what: "前导零（Zéros Initiaux）对文本行内出现的整数执行定宽补零（如把编号 `1, 42` 补成 `0001, 0042`），或反向剥离多余的前导零。",
      principle: "逐行匹配正则 `/-?\\d+/g`：`dir=pad` 时保留负号并调用 `.padStart(w, '0')` 将数字主体补足到宽度 $w$（整数 $1 \\le w \\le 64$，若已达到或超过宽度则不截断）；`dir=strip` 时用 `/^(-?)0+(?=\\d)/` 去掉多余前导零，全零串如 `0000` 保留最后一个 `0`。",
      usage: "参数 `width`（目标位数，默认 `4`，范围 `1..64`）与 `dir`（`pad` 补零，默认；`strip` 去前导零）。支持负数与一行中多个数字。\n\n```text\n1\n42\n-7\n```",
      tips: [
        "注意小数（如 `3.05`）会被正则拆成两段整数 `3` 和 `05` 处理，因此 `pad` 会把小数部分也补成 4 位 `0005`；小数场景请使用 `d4-strip-zeros`。",
        "负号算在符号前缀外，`width` 只约束数字位数（`-7` 补 4 位得到 `-0007`）。",
        "来源：[dCode Zéros Initiaux](https://www.dcode.fr/zeros-initiaux)。",
      ],
      examples: [
        {
          in: "1\n42\n-7",
          param: "width=4, dir=pad",
          out: "0001\n0042\n-0007",
          desc: "正负数按 4 位数字主体补前导零。",
          run: { dir: "run", params: { width: "4", dir: "pad" }, match: "exact" },
        },
        {
          in: "0001\n0042\n-0007",
          param: "dir=strip",
          out: "1\n42\n-7",
          desc: "剥离前导零还原整数。",
          run: { dir: "run", params: { width: "4", dir: "strip" }, match: "exact" },
        },
      ],
      aka: ["Leading zeros", "Zéros Initiaux", "前导零", "整数补零", "去前导零", "zero padding"],
    },
    en: {
      what: "Leading-zero processor pads integers in text to a target digit width with leading zeros or strips redundant leading zeros.",
      principle: "Matches `/-?\\d+/g` line by line. For `dir=pad`, keeps an optional `-` sign and pads the digit body with `'0'` via `.padStart(w, '0')` ($1 \\le w \\le 64$, leaving wider numbers intact). For `dir=strip`, removes leading zeros before at least one remaining digit via `/^(-?)0+(?=\\d)/`.",
      usage: "Parameters: `width` (default `4`, range `1..64`) and `dir` (`pad` default, or `strip`).\n\n```text\n1\n42\n-7\n```",
      tips: [
        "Because `/-?\\d+/g` matches digit runs independently, decimals such as `3.05` are treated as two integer runs; use `d4-strip-zeros` for decimal numbers.",
        "`width` counts digits only, not the minus sign (`-7` padded to width 4 becomes `-0007`).",
        "Source: [dCode Leading Zeros](https://www.dcode.fr/zeros-initiaux).",
      ],
      examples: [
        {
          in: "1\n42\n-7",
          param: "width=4, dir=pad",
          out: "0001\n0042\n-0007",
          desc: "Pads signed integers to 4 digits.",
          run: { dir: "run", params: { width: "4", dir: "pad" }, match: "exact" },
        },
        {
          in: "0001\n0042\n-0007",
          param: "dir=strip",
          out: "1\n42\n-7",
          desc: "Strips leading zeros.",
          run: { dir: "run", params: { width: "4", dir: "strip" }, match: "exact" },
        },
      ],
      aka: ["Leading zeros", "Zéros Initiaux", "zero pad integers", "strip leading zeros", "padStart numbers", "前导零"],
    },
  },
  "txt-accents": {
    zh: {
      what: "重音剥离（Accents / Diacritiques）移除拉丁字母上的变音符与重音标记（如 `é→e`、`ç→c`、`ï→i`），常用于古典密码预处理和跨语言词表归一化。",
      principle: "对文本先做 Unicode 标准分解（NFD），使组合重音字符拆为基字符与附加变音符，再用正则删除 Unicode 组合变音符区块 `U+0300..U+036F`，最后执行 NFC 重组。注意如 `œ`、`æ`、`ß`、`ø`、`ł` 等连字或非组合变形字符不属于 NFD 分解范围，会原样保留；由于重音信息已丢弃，该变换为单向有损操作。",
      usage: "无参数，单向转换。直接粘贴含重音字符的法语、西班牙语等文本。\n\n```text\nCafé crème, naïve!\n```",
      tips: [
        "仅剥离 `U+0300..U+036F` 组合变音符；若遇 `œ/æ/ß/ø` 等特殊拉丁字母，不会自动拆成 `oe/ae/ss/o`。",
        "古典密码（如维吉尼亚、凯撒）分析法语或西语密文前剥离重音，可统一归入 26 字母表。",
        "来源：[dCode Accents et Diacritiques](https://www.dcode.fr/accents-diacritiques)。",
      ],
      examples: [
        {
          in: "Café crème, naïve!",
          out: "Cafe creme, naive!",
          desc: "通过 NFD 分解剥离法语重音符号。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Remove accents", "Accents et Diacritiques", "重音剥离", "去除变音符", "拉丁字母归一化", "strip diacritics"],
    },
    en: {
      what: "Accent stripper removes diacritical marks from Latin letters (`é→e`, `ç→c`, `ï→i`), commonly used to normalize French/Spanish plaintext into 26 ASCII letters for classical ciphers.",
      principle: "Applies Unicode NFD canonical decomposition, strips combining diacritical marks in `U+0300..U+036F`, and recomposes with NFC. Non-decomposable ligatures or stroked letters such as `œ`, `æ`, `ß`, `ø` remain untouched. Lossy one-way transform.",
      usage: "No parameters. Enter accented text directly.\n\n```text\nCafé crème, naïve!\n```",
      tips: [
        "Only combining marks in `U+0300..U+036F` are removed; ligatures like `œ` or `ß` are not expanded.",
        "This operation is lossy: original accents cannot be automatically restored.",
        "Source: [dCode Accents and Diacritics](https://www.dcode.fr/accents-diacritiques).",
      ],
      examples: [
        {
          in: "Café crème, naïve!",
          out: "Cafe creme, naive!",
          desc: "Strips acute, grave, and diaeresis marks via NFD.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Strip accents", "Accents et Diacritiques", "remove diacritics", "NFD accent removal", "ASCII folding", "重音剥离"],
    },
  },
  "txt-vowelcons": {
    zh: {
      what: "元音/辅音处理（Voyelles & Consonnes）统计、提取或剔除文本中的拉丁元音与辅音字母，可用于检测「只保留辅音骨架」或「元音/辅音分离隐写」类谜题。",
      principle: "在拉丁字母域（`[a-zà-ÿ]`，忽略大小写）内判断元音与辅音：元音规则为 `[aeiouyà-ÿ]`（**注意将 `y` 及带重音块 `à-ÿ` 整体计入元音口径**），其余拉丁字母为辅音。支持五种模式：`stats` 输出数量与序列，`keepV`/`keepC` 仅保留元音或辅音，`dropV`/`dropC` 删除对应字母并保留非字母字符。",
      usage: "参数 `mode` 可选 `stats`（默认）、`keepV`、`keepC`、`dropV`、`dropC`。\n\n```text\nCryptography\n```",
      tips: [
        "本工具口径将 `y` 计入元音，且 `à-ÿ` 区间内的 `ç`/`ñ` 在粗粒度正则下也会匹配元音正则；若需精确区分法语 `œ/æ/ç`，请对比 `d4-vowel-consonant`。",
        "`keepV`/`keepC` 会丢弃空格和标点，而 `dropV`/`dropC` 会保留空格、数字和标点。",
        "来源：[dCode Voyelles et Consonnes](https://www.dcode.fr/voyelles-consonnes)。",
      ],
      examples: [
        {
          in: "Cryptography",
          param: "mode=stats",
          out: "元音 4 个：yoay\n辅音 8 个：Crptgrph\n（y 计入元音口径）",
          desc: "按 `y` 计入元音的口径分别统计元音与辅音。",
          run: { dir: "run", params: { mode: "stats" }, match: "exact" },
        },
        {
          in: "Cryptography",
          param: "mode=keepV",
          out: "yoay",
          desc: "仅提取元音序列。",
          run: { dir: "run", params: { mode: "keepV" }, match: "exact" },
        },
      ],
      aka: ["Vowels and consonants", "Voyelles et Consonnes", "元音辅音统计", "提取元音", "提取辅音", "remove vowels"],
    },
    en: {
      what: "Vowel & consonant processor counts, extracts, or removes Latin vowels and consonants, helpful for consonant-skeleton puzzles and vowel-based steganography.",
      principle: "Operates on `[a-zà-ÿ]` (case-insensitive), matching vowels via `[aeiouyà-ÿ]` (including `y` and the `à-ÿ` range) and treating remaining letters in `[a-zà-ÿ]` as consonants. Modes: `stats` (report counts and sequences), `keepV`/`keepC` (extract only vowels/consonants), and `dropV`/`dropC` (remove vowels/consonants while preserving spaces/punctuation).",
      usage: "Parameter `mode` selects `stats` (default), `keepV`, `keepC`, `dropV`, or `dropC`.\n\n```text\nCryptography\n```",
      tips: [
        "`y` is counted as a vowel here; note that `[aeiouyà-ÿ]` also matches non-vowel characters in `à-ÿ` such as `ç` or `ñ`—use `d4-vowel-consonant` for stricter accented-vowel matching.",
        "`keepV`/`keepC` discard non-letters, whereas `dropV`/`dropC` preserve spaces and punctuation.",
        "Source: [dCode Vowels and Consonants](https://www.dcode.fr/voyelles-consonnes).",
      ],
      examples: [
        {
          in: "Cryptography",
          param: "mode=stats",
          out: "元音 4 个：yoay\n辅音 8 个：Crptgrph\n（y 计入元音口径）",
          desc: "Counts vowels (with y) and consonants (report labels remain Chinese).",
          run: { dir: "run", params: { mode: "stats" }, match: "exact" },
        },
        {
          in: "Cryptography",
          param: "mode=keepV",
          out: "yoay",
          desc: "Extracts only vowels.",
          run: { dir: "run", params: { mode: "keepV" }, match: "exact" },
        },
      ],
      aka: ["Vowels and consonants", "Voyelles et Consonnes", "extract vowels", "extract consonants", "disemvowel", "元音辅音处理"],
    },
  },
  "txt-count": {
    zh: {
      what: "文本统计（Compteur）一次性统计一段文本的字符数（含空白与去空白）、单词数、行数、段落数与句子数。",
      principle: "字符数用 `[...s].length` 按 Unicode 码位计数（区别于 UTF-16 `.length`）；去空白字符先移除 `\\s+` 再计码位数；单词用 `/[\\p{L}\\p{N}'’-]+/gu` 匹配；行数按 `\\r?\\n` 切分（空串为 0）；段落数先 `.trim()` 再按空行 `\\n\\s*\\n` 切分；句数按终结标点 `[.!?。！？]+(\\s|$)` 统计。",
      usage: "无参数。直接输入待统计的多行或单行文本。\n\n```text\nHello world!\nSecond line.\n```",
      tips: [
        "句数严格按中英文终结标点后接空白或结尾判定，末尾不加句号的短语不会计入句数。",
        "中文连续文本未加空格分隔时，`[\\p{L}\\p{N}'’-]+` 会把连续汉字整体算作 1 个「词」；按字符分类统计请用 `d4-char-count`。",
        "来源：[dCode Longueur de Texte](https://www.dcode.fr/longueur-texte)。",
      ],
      examples: [
        {
          in: "Hello world!\nSecond line.",
          out: "字符数（含空白）= 25\n字符数（去空白）= 22\n单词数 = 4\n行数 = 2\n段落数 = 1\n句数（按标点计）= 2",
          desc: "统计两行两句英文文本的各项基础指标。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Text counter", "Longueur de Texte", "文本统计", "字数统计", "行数统计", "word and character count"],
    },
    en: {
      what: "Text counter computes code-point character counts (with and without whitespace), word count, line count, paragraph count, and sentence count in one pass.",
      principle: "Counts Unicode code points via `[...s].length`; strips `\\s+` for non-whitespace count; matches words with `/[\\p{L}\\p{N}'’-]+/gu`; splits lines on `\\r?\\n` (0 for empty input); splits paragraphs on blank lines `\\n\\s*\\n`; and counts sentences via `[.!?。！？]+(\\s|$)`.",
      usage: "No parameters. Enter any single-line or multiline text.\n\n```text\nHello world!\nSecond line.\n```",
      tips: [
        "Sentence count requires terminal punctuation (`.!?。！？`) followed by whitespace or end of string.",
        "Unspaced CJK runs are counted as single word tokens by the Unicode letter regex; use `d4-char-count` for UTF-8 byte counts.",
        "Source: [dCode Text Length](https://www.dcode.fr/longueur-texte).",
      ],
      examples: [
        {
          in: "Hello world!\nSecond line.",
          out: "字符数（含空白）= 25\n字符数（去空白）= 22\n单词数 = 4\n行数 = 2\n段落数 = 1\n句数（按标点计）= 2",
          desc: "Reports character, word, line, paragraph, and sentence counts (headings remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Text counter", "Longueur de Texte", "character counter", "line counter", "sentence count", "文本统计"],
    },
  },
  "txt-extract": {
    zh: {
      what: "按位置取字符（Extraction de Lettres）支持按固定步长采样、按 1 起下标序列提取，或抽取每行首尾字符，常用于破解间隔隐写与栅栏/跳过（Skip）特征提取。",
      principle: "将 `\\r\\n` 规范为 `\\n` 后按 `mode` 处理：`every` 从索引 0 起每步长 $n$（整数 $1 \\le n \\le 1000$）取字符；`indices` 解析 1 起整数序列（逗号或空白分隔），取 `s[i - 1]`（越界返回空串）；`first`/`last` 分别按 `\\n` 切行并取每行首字符或末字符。",
      usage: "参数 `mode` 可选 `every`（默认）、`indices`、`first`、`last`；`n` 在 `every` 模式为步长（默认 `2`），在 `indices` 模式为 1 起序号列表（默认 `1,3,5`）。\n\n```text\nABCDEFGH\n```",
      tips: [
        "`every` 模式从第 1 个字符（0-based 下标 0）开始采样，如 `n=2` 取第 1、3、5、7 位；空白符和换行也会计入索引。",
        "`indices` 模式下标从 1 开始计数，若某索引超出字符串长度则静默跳过。",
        "来源：[dCode Extraction de Lettres](https://www.dcode.fr/extraction-lettres)。",
      ],
      examples: [
        {
          in: "ABCDEFGH",
          param: "mode=every, n=2",
          out: "ACEG",
          desc: "从下标 0 起每隔 2 个字符抽取。",
          run: { dir: "run", params: { mode: "every", n: "2" }, match: "exact" },
        },
        {
          in: "ABCDEFGH",
          param: "mode=indices, n=1,3,8",
          out: "ACH",
          desc: "按 1 起位置序号 1、3、8 抽取字符。",
          run: { dir: "run", params: { mode: "indices", n: "1,3,8" }, match: "exact" },
        },
      ],
      aka: ["Extract letters", "Extraction de Lettres", "按位置取字符", "步长抽字", "下标提取", "nth letter extraction"],
    },
    en: {
      what: "Character extractor picks characters by fixed step, by 1-based index list, or from the start/end of each line—useful for skip-step steganography and positional extraction.",
      principle: "Normalizes `\\r\\n` to `\\n`: `every` takes characters at indices $0, n, 2n, \\dots$ ($1 \\le n \\le 1000$); `indices` parses 1-based integers separated by commas/whitespace and reads `s[i - 1]`; `first` and `last` split on `\\n` and extract each line's first or last character.",
      usage: "Parameters: `mode` (`every` default, `indices`, `first`, `last`) and `n` (step size default `2`, or 1-based list such as `1,3,5`).\n\n```text\nABCDEFGH\n```",
      tips: [
        "`every` starts at the very first character (0-based index 0), and whitespace/newlines count toward character positions.",
        "Out-of-bounds indices in `indices` mode produce empty strings without throwing an error.",
        "Source: [dCode Letter Extraction](https://www.dcode.fr/extraction-lettres).",
      ],
      examples: [
        {
          in: "ABCDEFGH",
          param: "mode=every, n=2",
          out: "ACEG",
          desc: "Extracts every 2nd character starting at index 0.",
          run: { dir: "run", params: { mode: "every", n: "2" }, match: "exact" },
        },
        {
          in: "ABCDEFGH",
          param: "mode=indices, n=1,3,8",
          out: "ACH",
          desc: "Extracts 1-based positions 1, 3, and 8.",
          run: { dir: "run", params: { mode: "indices", n: "1,3,8" }, match: "exact" },
        },
      ],
      aka: ["Extract letters", "Extraction de Lettres", "step extraction", "positional character extract", "every nth char", "按位置取字符"],
    },
  },
  "txt-acrostic": {
    zh: {
      what: "藏头提取（Acrostiche）从多行文本或诗句中提取每行的首字母、尾字母或第 $N$ 个字母并拼成隐藏短语，是处理藏头诗、藏尾诗隐写的经典工具。",
      principle: "通过 `parseList(t)` 按行切分并去除每行首尾空白及空行。`mode=first` 取每行 `l[0]`；`mode=last` 取 `l[l.length - 1]`；`mode=nth` 取每行 1 起第 $N$ 个字符 `l[n - 1]`（若该行短于 $N$ 则为空）。",
      usage: "参数 `mode` 可选 `first`（首字母，默认）、`last`（尾字母）、`nth`（第 $N$ 字母）；`n` 在 `nth` 模式指定 1 起位置（默认 `2`）。输入多行文本。\n\n```text\nCode\nText\nFlag\n```",
      tips: [
        "本工具按「行」提取；若需要按「单词」提取首字母或第 $N$ 字母，请使用 `d4-letter-extract`。",
        "`parseList` 会忽略空行并裁掉每行前导空格，因此缩进空格不会干扰藏头字符提取。",
        "来源：[dCode Extracteur d'Acrostiche](https://www.dcode.fr/extraction-acrostiche)。",
      ],
      examples: [
        {
          in: "Code\nText\nFlag",
          param: "mode=first",
          out: "CTF",
          desc: "提取每行首字母拼出 CTF。",
          run: { dir: "run", params: { mode: "first", n: "2" }, match: "exact" },
        },
        {
          in: "Code\nText\nFlag",
          param: "mode=nth, n=2",
          out: "oel",
          desc: "提取每行第 2 个字符。",
          run: { dir: "run", params: { mode: "nth", n: "2" }, match: "exact" },
        },
      ],
      aka: ["Acrostic extractor", "Extracteur d'Acrostiche", "藏头提取", "藏尾提取", "行首字母提取", "mesostic"],
    },
    en: {
      what: "Acrostic extractor reads multiline text or verse and concatenates the first, last, or $N$-th character of each line to uncover hidden messages.",
      principle: "Splits input into trimmed non-empty lines via `parseList(t)`. `first` reads `l[0]`, `last` reads `l[l.length - 1]`, and `nth` reads 1-based `l[n - 1]` (skipping lines shorter than $N$).",
      usage: "Parameters: `mode` (`first` default, `last`, or `nth`) and `n` (1-based position for `nth`, default `2`). Supply multiline text.\n\n```text\nCode\nText\nFlag\n```",
      tips: [
        "Extraction is line-based; for word-based acrostics, use `d4-letter-extract`.",
        "Blank lines and leading indentation are stripped before picking characters.",
        "Source: [dCode Acrostic Extractor](https://www.dcode.fr/extraction-acrostiche).",
      ],
      examples: [
        {
          in: "Code\nText\nFlag",
          param: "mode=first",
          out: "CTF",
          desc: "Extracts the first character of each line.",
          run: { dir: "run", params: { mode: "first", n: "2" }, match: "exact" },
        },
        {
          in: "Code\nText\nFlag",
          param: "mode=nth, n=2",
          out: "oel",
          desc: "Extracts the 2nd character of each line.",
          run: { dir: "run", params: { mode: "nth", n: "2" }, match: "exact" },
        },
      ],
      aka: ["Acrostic extractor", "Extracteur d'Acrostiche", "telestich", "mesostic", "line initials", "藏头提取"],
    },
  },
  "txt-setops": {
    zh: {
      what: "列表交并差（Communs / Non Communs）把两份按行列表视为数学集合，计算它们的交集、并集、单侧差集或对称差。",
      principle: "对集合 A 与集合 B 分别调用 `parseList` 切分并利用 `Set` 去重：`inter` 求 $A \\cap B$；`union` 求 $A \\cup B$；`diffAB` 求 $A \\setminus B$；`diffBA` 求 $B \\setminus A$；`sym` 求对称差 $A \\triangle B = (A \\setminus B) \\cup (B \\setminus A)$。结果保持各元素在原列表中的首次出现顺序。",
      usage: "界面提供独立双槽输入框 `A` 与 `B`（每行一项）；旧直接调用也可在单框中用单独一行 `===` 分隔两段列表。参数 `mode` 可选 `inter`（交集，默认）、`union`、`diffAB`、`diffBA`、`sym`。\n\n```text\napple\nbanana\n===\nbanana\ncherry\n```",
      tips: [
        "集合运算会自动对 A 和 B 各自去重，再计算集合关系；注意使用双槽模式时两段内容中不要出现单独一行 `===`。",
        "严格区分大小写与空格差异（仅去除每行首尾空白）。",
        "来源：[dCode Éléments en Commun](https://www.dcode.fr/elements-communs) 与 [Éléments Non Communs](https://www.dcode.fr/elements-non-communs)。",
      ],
      formulas: [
        { tex: "A \\triangle B = (A \\setminus B) \\cup (B \\setminus A)", caption: "两列表的对称差集定义" },
      ],
      examples: [
        {
          in: "apple\nbanana\n===\nbanana\ncherry",
          param: "mode=inter",
          out: "A 2 项 / B 2 项 → 结果 1 项：\nbanana",
          desc: "双槽 A 与 B 的集合交集。",
          run: { dir: "run", params: { mode: "inter" }, fields: { A: "apple\nbanana", B: "banana\ncherry" }, match: "exact" },
        },
        {
          in: "apple\nbanana\n===\nbanana\ncherry",
          param: "mode=sym",
          out: "A 2 项 / B 2 项 → 结果 2 项：\napple\ncherry",
          desc: "仅在 A 或仅在 B 中出现的对称差。",
          run: { dir: "run", params: { mode: "sym" }, fields: { A: "apple\nbanana", B: "banana\ncherry" }, match: "exact" },
        },
      ],
      aka: ["Set operations", "Communs Non Communs", "列表交并差", "集合交集", "集合差集", "symmetric difference"],
    },
    en: {
      what: "List set operations treat two line-delimited lists as mathematical sets and compute their intersection, union, difference, or symmetric difference.",
      principle: "Parses lists A and B via `parseList` and deduplicates each into a `Set`: `inter` ($A \\cap B$), `union` ($A \\cup B$), `diffAB` ($A \\setminus B$), `diffBA` ($B \\setminus A$), and `sym` ($A \\triangle B$). Output preserves first-seen order.",
      usage: "Uses dual input slots `A` and `B` (one item per line); legacy single-box calls separate A and B with a `===` line. Parameter `mode` chooses `inter` (default), `union`, `diffAB`, `diffBA`, or `sym`.\n\n```text\napple\nbanana\n===\nbanana\ncherry\n```",
      tips: [
        "Each input list is deduplicated before applying the set operation; avoid literal `===` separator lines inside slots `A` or `B`.",
        "Comparisons are case-sensitive after trimming each line.",
        "Sources: [dCode Common Elements](https://www.dcode.fr/elements-communs) & [Non-Common Elements](https://www.dcode.fr/elements-non-communs).",
      ],
      formulas: [
        { tex: "A \\triangle B = (A \\setminus B) \\cup (B \\setminus A)", caption: "Symmetric difference of sets A and B" },
      ],
      examples: [
        {
          in: "apple\nbanana\n===\nbanana\ncherry",
          param: "mode=inter",
          out: "A 2 项 / B 2 项 → 结果 1 项：\nbanana",
          desc: "Intersection of sets A and B (report header remains Chinese).",
          run: { dir: "run", params: { mode: "inter" }, fields: { A: "apple\nbanana", B: "banana\ncherry" }, match: "exact" },
        },
        {
          in: "apple\nbanana\n===\nbanana\ncherry",
          param: "mode=sym",
          out: "A 2 项 / B 2 项 → 结果 2 项：\napple\ncherry",
          desc: "Symmetric difference containing items unique to either list.",
          run: { dir: "run", params: { mode: "sym" }, fields: { A: "apple\nbanana", B: "banana\ncherry" }, match: "exact" },
        },
      ],
      aka: ["Set operations", "Communs Non Communs", "list intersection", "list difference", "union of lists", "列表交并差"],
    },
  },
  "txt-common": {
    zh: {
      what: "最长公共子串（Point Commun）在两段文本之间找出连续出现的最长相同片段（Longest Common Substring），不同于允许跳字的最长公共子序列（LCS）。",
      principle: "对文本 A 与文本 B 分别 `.trim()` 后执行滚动一维动态规划求最长公共连续子串：若 `A[i-1] === B[j-1]`，则 $L_{i,j} = L_{i-1,j-1} + 1$，否则归零。受长度乘积预算 $|A| \\cdot |B| \\le 4\\times 10^6$（约 $2000 \\times 2000$ 字符）保护，超限显式报错；并列最长时返回最先匹配到的子串。",
      usage: "无参数。界面提供双槽输入框 `A` 与 `B`；直接调用也可在单框中用单独一行 `===` 分隔两段文本。\n\n```text\nABABC\n===\nBABCA\n```",
      tips: [
        "区分连续子串（Substring）与非连续子序列（Subsequence）：本工具只匹配连续片段。",
        "最大支持 $|A| \\cdot |B| \\le 4\\times 10^6$ 字符乘积，过长文本请先分段比较。",
        "来源：[dCode Point Commun](https://www.dcode.fr/point-commun)。",
      ],
      formulas: [
        { tex: "L(i,j) = \\begin{cases} L(i-1,j-1)+1, & A_i = B_j \\\\ 0, & A_i \\ne B_j \\end{cases}", caption: "最长公共连续子串动态规划转移方程" },
      ],
      examples: [
        {
          in: "ABABC\n===\nBABCA",
          out: "最长公共子串（4 字符）：BABC",
          desc: "找出两段序列共有的 4 字符连续片段 `BABC`。",
          run: { dir: "run", params: {}, fields: { A: "ABABC", B: "BABCA" }, match: "exact" },
        },
      ],
      aka: ["Longest common substring", "Point Commun", "最长公共子串", "共同片段", "连续公共子串", "LCS substring"],
    },
    en: {
      what: "Longest common substring finds the longest contiguous character sequence shared by two texts (distinct from non-contiguous longest common subsequence).",
      principle: "Trims both inputs A and B and runs rolling-array dynamic programming ($L(i,j) = L(i-1,j-1)+1$ on match, else $0$). Guarded by a $|A|\\cdot|B| \\le 4\\times 10^6$ budget; returns the earliest match on ties.",
      usage: "No parameters. Uses dual slots `A` and `B` (or a `===` separator line in single-input calls).\n\n```text\nABABC\n===\nBABCA\n```",
      tips: [
        "Finds contiguous substrings only, not gapped subsequences.",
        "Inputs exceeding $|A|\\cdot|B| > 4\\times 10^6$ throw an explicit budget error.",
        "Source: [dCode Common Point](https://www.dcode.fr/point-commun).",
      ],
      formulas: [
        { tex: "L(i,j) = \\begin{cases} L(i-1,j-1)+1, & A_i = B_j \\\\ 0, & A_i \\ne B_j \\end{cases}", caption: "Dynamic programming recurrence for longest common substring" },
      ],
      examples: [
        {
          in: "ABABC\n===\nBABCA",
          out: "最长公共子串（4 字符）：BABC",
          desc: "Finds the 4-character common substring BABC (report label remains Chinese).",
          run: { dir: "run", params: {}, fields: { A: "ABABC", B: "BABCA" }, match: "exact" },
        },
      ],
      aka: ["Longest common substring", "Point Commun", "common substring", "shared snippet", "contiguous LCS", "最长公共子串"],
    },
  },
  "txt-diff": {
    zh: {
      what: "文本差异（Différences）对两段文本逐行计算最长公共子序列（LCS）差异，标出相同行（空格前缀）、删除行（`-`）与新增行（`+`）并汇总行数。",
      principle: "移除 `\\r` 并按行切分两段文本（裁去每行尾随空白与首尾空行），随后执行二维表行级 LCS 回溯 `lineDiff(aLines, bLines)`。复杂度 $O(n \\cdot m)$，受 $n \\cdot m \\le 4\\times 10^6$ 保护。",
      usage: "无参数。使用双槽 `A` 和 `B` 输入两段文本，或在单框中用单独一行 `===` 分隔。\n\n```text\na\nb\nc\n===\na\nd\nc\n```",
      tips: [
        "本工具会忽略行尾空白，并将首尾空行裁除；若需要严格逐字对比行尾空格请用 `d4-text-diff`。",
        "总行数乘积上限为 $4\\times 10^6$（约 $2000\\times 2000$ 行）。",
        "来源：[dCode Différences entre 2 Textes](https://www.dcode.fr/differences-2-textes)。",
      ],
      examples: [
        {
          in: "a\nb\nc\n===\na\nd\nc",
          out: "   a\n- b\n+ d\n   c\n\n统计：相同 2 行，删除 1 行，新增 1 行",
          desc: "行级 diff 标出第 2 行由 `b` 替换为 `d`。",
          run: { dir: "run", params: {}, fields: { A: "a\nb\nc", B: "a\nd\nc" }, match: "exact" },
        },
      ],
      aka: ["Line diff", "Différences entre textes", "文本差异", "行级对比", "LCS diff", "text compare"],
    },
    en: {
      what: "Text diff computes a line-by-line Longest Common Subsequence (LCS) diff between two texts, marking unchanged, deleted (`-`), and inserted (`+`) lines with summary counts.",
      principle: "Strips `\\r`, trims trailing line spaces and outer blank lines, then runs `lineDiff(aLines, bLines)` via $O(n\\cdot m)$ LCS dynamic programming, bounded at $n\\cdot m \\le 4\\times 10^6$.",
      usage: "No parameters. Enter texts into slots `A` and `B` (or separate with a `===` line).\n\n```text\na\nb\nc\n===\na\nd\nc\n```",
      tips: [
        "Trailing whitespace on lines and leading/trailing blank lines are normalized; use `d4-text-diff` for exact line-ending whitespace comparison.",
        "Line count product $n\\cdot m$ is capped at $4\\times 10^6$.",
        "Source: [dCode Text Differences](https://www.dcode.fr/differences-2-textes).",
      ],
      examples: [
        {
          in: "a\nb\nc\n===\na\nd\nc",
          out: "   a\n- b\n+ d\n   c\n\n统计：相同 2 行，删除 1 行，新增 1 行",
          desc: "Shows deleted line b and inserted line d (summary remains Chinese).",
          run: { dir: "run", params: {}, fields: { A: "a\nb\nc", B: "a\nd\nc" }, match: "exact" },
        },
      ],
      aka: ["Line diff", "Différences entre textes", "text comparison", "LCS line diff", "file diff", "文本差异"],
    },
  },
  "txt-draw": {
    zh: {
      what: "抽签/洗牌（Tirage au Sort）使用加密安全伪随机源对候选列表执行等概率全排列洗牌，或从中无放回抽取 $K$ 个中签项。",
      principle: "调用 `parseList(t)` 解析每行一项（上限 100000 项），利用统一随机源 `shuffled(items)` 执行无偏 Fisher–Yates 洗牌。当 `k=0` 时输出完整洗牌结果；当 $1 \\le k \\le N$ 时截取前 $k$ 项输出，保证所有 $\\binom{N}{k}$ 组合等概率出现。",
      usage: "参数 `k` 为抽取个数（默认 `0` 表示全部洗牌；正整数表示无放回抽取 $k$ 项）。每行输入一个候选项。\n\n```text\nalice\nbob\ncarol\n```",
      tips: [
        "底层采用主程序统一 CSPRNG 随机源与拒绝采样 `randInt`，避免模偏差。",
        "除单元素输入外，多元素输出每次运行均随机变化；示例中的多元素用例不固定结果。",
        "来源：[dCode Tirage au Sort](https://www.dcode.fr/tirage-au-sort)。",
      ],
      formulas: [
        { tex: "P(\\text{subset}) = \\frac{1}{\\binom{N}{k}},\\qquad 1 \\le k \\le N", caption: "无放回抽签中每个 k 元子集的等概率分布" },
      ],
      examples: [
        {
          in: "solo",
          param: "k=0",
          out: "solo",
          desc: "单元素列表洗牌结果确定为自身。",
          run: { dir: "run", params: { k: "0" }, match: "exact" },
        },
        {
          in: "alice\nbob\ncarol",
          param: "k=2",
          out: "carol\nalice",
          desc: "多元素随机抽签（每次调用由 CSPRNG 随机生成，故不设自动断言）。",
        },
      ],
      aka: ["Random draw", "Tirage au Sort", "抽签", "列表洗牌", "无放回抽样", "shuffle lines"],
    },
    en: {
      what: "Random draw & shuffle performs an unbiased Fisher–Yates shuffle on a line-delimited candidate list or draws $K$ distinct winners without replacement.",
      principle: "Parses up to 100,000 trimmed non-empty lines via `parseList(t)` and shuffles via CSPRNG-backed `shuffled(items)`. With `k=0`, all items are returned in shuffled order; with $1 \\le k \\le N$, the first $k$ items are emitted.",
      usage: "Parameter `k` sets draw count (`0` default = full shuffle; $1..N$ = draw $k$ items). Enter one candidate per line.\n\n```text\nalice\nbob\ncarol\n```",
      tips: [
        "Uses rejection sampling (`randInt`) over `randomBytes` to eliminate modulo bias.",
        "Multi-item outputs vary randomly on every run.",
        "Source: [dCode Random Draw](https://www.dcode.fr/tirage-au-sort).",
      ],
      formulas: [
        { tex: "P(\\text{subset}) = \\frac{1}{\\binom{N}{k}},\\qquad 1 \\le k \\le N", caption: "Uniform probability for every k-subset drawn without replacement" },
      ],
      examples: [
        {
          in: "solo",
          param: "k=0",
          out: "solo",
          desc: "Single-item list has only one permutation.",
          run: { dir: "run", params: { k: "0" }, match: "exact" },
        },
        {
          in: "alice\nbob\ncarol",
          param: "k=2",
          out: "carol\nalice",
          desc: "Representative multi-item draw (non-deterministic CSPRNG output, so auto-run is omitted).",
        },
      ],
      aka: ["Random draw", "Tirage au Sort", "Fisher-Yates shuffle", "random sample", "lottery picker", "抽签洗牌"],
    },
  },
  "txt-keysmash": {
    zh: {
      what: "键盘乱敲生成（Keysmash）模拟手指在键盘中排（ASDF/JKL 行）快速乱按生成的无规律字符序列。",
      principle: "忽略主框文本，按指定长度 `len`（默认 `20`，上限 `500`）反复从字符集 `asdfghjkl` 中调用 `randInt(9)` 均匀随机选取字符拼接输出。",
      usage: "参数 `len` 指定生成长度（默认 `20`，上限 `500`）。无需主输入文本。\n\n```text\nlen=16\n```",
      tips: [
        "本工具仅使用主键盘中排 9 个字母 `asdfghjkl`，每次运行输出均为真随机序列，无法从输出反推输入。",
        "由于输出完全随机且每次不同，示例仅展示合法输出形态。",
        "来源：[dCode Keysmash](https://www.dcode.fr/keysmash-clavier)。",
      ],
      examples: [
        {
          in: "",
          param: "len=16",
          out: "kfjdhslgajfhdksg",
          desc: "长度 16 的 `asdfghjkl` 随机串示例（每次运行完全随机，故不设自动断言）。",
        },
      ],
      aka: ["Keysmash", "Keysmash generator", "键盘乱敲", "手滑字符串", "asdfghjkl随机串", "keyboard mash"],
    },
    en: {
      what: "Keysmash generator creates random keyboard-mashing strings drawn from the home-row letters `asdfghjkl`.",
      principle: "Ignores primary input text and draws `len` characters (default `20`, capped at `500`) uniformly at random from `asdfghjkl` using `randInt(9)`.",
      usage: "Parameter `len` sets output length (default `20`, max `500`). Primary input is optional.\n\n```text\nlen=16\n```",
      tips: [
        "Outputs are strictly lowercase letters from `asdfghjkl` and vary randomly on every execution.",
        "Intended for mock/dummy text; not a reversible encoding or password generator.",
        "Source: [dCode Keysmash](https://www.dcode.fr/keysmash-clavier).",
      ],
      examples: [
        {
          in: "",
          param: "len=16",
          out: "kfjdhslgajfhdksg",
          desc: "Sample 16-character home-row keysmash (genuinely random output, auto-run omitted).",
        },
      ],
      aka: ["Keysmash", "Keysmash generator", "keyboard mash", "home-row random string", "asdfghjkl", "键盘乱敲"],
    },
  },
  "txt-typos": {
    zh: {
      what: "打字错误生成（Fautes de Frappe）在输入文本中按给定错误率随机注入邻键误触、相邻字母对调或双打重复字母三种常见敲击失误，支持 AZERTY 与 QWERTY 布局。",
      principle: "按选定键盘布局（`azerty` 或 `qwerty`）建立每键上下左右邻接表。遍历字符时若该字符属于布局键且随机数小于错误率 `rate`（默认 `0.2`，上限 `0.9`），等概率触发三种错字之一：1) 邻键替换（保留原大小写）；2) 与后一位英文字母交换位置；3) 重复敲击两次该字符。",
      usage: "参数 `layout` 可选 `azerty`（默认）或 `qwerty`；`rate` 为单字符错误概率（默认 `0.2`，上限 `0.9`）。输入任意待加噪文本。\n\n```text\nbonjour\n```",
      tips: [
        "注意法语 `azerty` 为默认布局（如 `a` 的邻键含 `q/z`），英文键盘请切到 `qwerty`。",
        "数字、标点以及不在字母布局中的字符不会被注入错误（输入纯数字串时输出确定不变）；含字母文本每次随机生成不同结果。",
        "来源：[dCode Fautes de Frappe](https://www.dcode.fr/generateur-fautes-frappe)。",
      ],
      examples: [
        {
          in: "12345",
          param: "layout=qwerty, rate=0.2",
          out: "12345",
          desc: "数字不在键盘字母邻接表中，确定原样保留。",
          run: { dir: "run", params: { layout: "qwerty", rate: "0.2" }, match: "exact" },
        },
        {
          in: "bonjour",
          param: "layout=azerty, rate=0.2",
          out: "bonjpour",
          desc: "字母文本会随机触发邻键替换/对调/重复（非确定性输出，故不设自动断言）。",
        },
      ],
      aka: ["Typo generator", "Fautes de Frappe", "打字错误生成", "邻键误触", "QWERTY错字", "AZERTY错字"],
    },
    en: {
      what: "Typo generator injects realistic keyboard mistakes—adjacent-key substitutions, adjacent transpositions, and accidental double taps—according to AZERTY or QWERTY key layouts.",
      principle: "Builds a 4-neighbor map for `azerty` or `qwerty`. For each key character, with probability `rate` (default `0.2`, max `0.9`), applies one of three random mutations: neighbor replacement (preserving case), swap with the following ASCII letter, or character duplication.",
      usage: "Parameters: `layout` (`azerty` default, or `qwerty`) and `rate` (default `0.2`, cap `0.9`).\n\n```text\nbonjour\n```",
      tips: [
        "Note that `azerty` is the default layout; switch to `qwerty` for English keyboards.",
        "Digits and punctuation have no entries in the letter map and pass through deterministically, whereas letter inputs produce randomized typos.",
        "Source: [dCode Typos Generator](https://www.dcode.fr/generateur-fautes-frappe).",
      ],
      examples: [
        {
          in: "12345",
          param: "layout=qwerty, rate=0.2",
          out: "12345",
          desc: "Digits are outside the letter neighbor table and remain unchanged.",
          run: { dir: "run", params: { layout: "qwerty", rate: "0.2" }, match: "exact" },
        },
        {
          in: "bonjour",
          param: "layout=azerty, rate=0.2",
          out: "bonjpour",
          desc: "Representative typo injection on letters (random output, auto-run omitted).",
        },
      ],
      aka: ["Typo generator", "Fautes de Frappe", "fat-finger text", "keyboard typo simulator", "QWERTY typos", "打字错误生成"],
    },
  },
  "txt-mixletters": {
    zh: {
      what: "逐词打乱字母（Lettres Mélangées）将文本中每个词的所有字母（含首尾）重新排列，同时保留词与词之间的空格和标点位置。",
      principle: "使用正则 `[A-Za-zà-ÿ]{2,}` 匹配长度 $\\ge 2$ 的拉丁单词：`mode=fixe` 时将整个单词按 UTF-16 码位升序排列（即生成每个词的 alphagram，完全确定）；`mode=random` 时用随机比较函数打乱词内字母顺序。",
      usage: "参数 `mode` 可选 `fixe`（确定排序，默认）或 `random`（随机打乱）。直接输入句子或段落。\n\n```text\nhello world\n```",
      tips: [
        "与 `txt-typoglycemia` 的区别在于：本工具会连同单词的首尾字母一起重排，`fixe` 模式下结果等价于逐词字母升序排列。",
        "标点符号和数字不参与重排，保留在原位置。",
        "来源：[dCode Lettres Mélangées](https://www.dcode.fr/lettres-melangees)。",
      ],
      examples: [
        {
          in: "hello world",
          param: "mode=fixe",
          out: "ehllo dlorw",
          desc: "确定性模式下每个词内部字母全部按码位升序排列。",
          run: { dir: "run", params: { mode: "fixe" }, match: "exact" },
        },
      ],
      aka: ["Mix letters", "Lettres Mélangées", "逐词打乱字母", "词内字母全重排", "逐词排序字母", "scramble word letters"],
    },
    en: {
      what: "Word-letter mixer rearranges all letters inside every word (including first and last characters) while keeping word order, spaces, and punctuation intact.",
      principle: "Matches `[A-Za-zà-ÿ]{2,}` words. With `mode=fixe`, sorts every word's characters deterministically by code unit (producing its alphagram); with `mode=random`, permutes letters using `randInt(2)`.",
      usage: "Parameter `mode` accepts `fixe` (deterministic sort, default) or `random`.\n\n```text\nhello world\n```",
      tips: [
        "Unlike `txt-typoglycemia`, boundary letters are not kept fixed.",
        "Numbers and punctuation remain in place outside matched Latin words.",
        "Source: [dCode Mixed Letters](https://www.dcode.fr/lettres-melangees).",
      ],
      examples: [
        {
          in: "hello world",
          param: "mode=fixe",
          out: "ehllo dlorw",
          desc: "Deterministic mode sorts each word's letters individually.",
          run: { dir: "run", params: { mode: "fixe" }, match: "exact" },
        },
      ],
      aka: ["Mix letters", "Lettres Mélangées", "scramble letters per word", "word alphagram", "letter shuffler", "逐词打乱字母"],
    },
  },
  "txt-mixwords": {
    zh: {
      what: "词序打乱（Mélangeur de Mots）把文本按空白切分为单词列表并随机洗牌词序，再用单个空格重新拼回一句话。",
      principle: "调用 `.split(/\\s+/).filter(Boolean)` 抽取所有非空词元（附着在词上的标点会随词一起移动），再执行基于统一 CSPRNG 的 Fisher–Yates 洗牌 `shuffled(words)` 并以 `' '` 连接。",
      usage: "无参数。输入至少含一个词的文本。\n\n```text\none two three four\n```",
      tips: [
        "由于使用单空格重组，原有换行和多空格会被归一化为单空格；标点紧贴词尾时不会与单词拆开。",
        "多词文本每次运行结果随机；仅当输入为单个词时输出确定为该词本身。",
        "来源：[dCode Mélangeur de Mots](https://www.dcode.fr/melangeur-mots)。",
      ],
      examples: [
        {
          in: "singleword",
          out: "singleword",
          desc: "单个词元只有一种排列，确定输出自身。",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "one two three four",
          out: "three one four two",
          desc: "多词语句会经 CSPRNG 随机重排词序（非确定性输出，故不设自动断言）。",
        },
      ],
      aka: ["Word shuffler", "Mélangeur de Mots", "词序打乱", "随机重排单词", "句子打乱", "shuffle words"],
    },
    en: {
      what: "Word mixer splits text on whitespace, shuffles the word order randomly, and joins the result with single spaces.",
      principle: "Splits by `/\\s+/` (dropping empty tokens, keeping attached punctuation with its word), applies CSPRNG Fisher–Yates `shuffled(words)`, and joins with `' '`.",
      usage: "No parameters. Enter text containing one or more words.\n\n```text\none two three four\n```",
      tips: [
        "Newlines and multiple spaces are normalized to single spaces.",
        "Multi-word inputs produce randomized orders on each run; a single token is trivially deterministic.",
        "Source: [dCode Word Mixer](https://www.dcode.fr/melangeur-mots).",
      ],
      examples: [
        {
          in: "singleword",
          out: "singleword",
          desc: "A single word has only one ordering.",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "one two three four",
          out: "three one four two",
          desc: "Representative multi-word shuffle (CSPRNG output, auto-run omitted).",
        },
      ],
      aka: ["Word shuffler", "Mélangeur de Mots", "shuffle words", "word scrambler", "sentence mixer", "词序打乱"],
    },
  },
  "txt-wordpyramid": {
    zh: {
      what: "单词金字塔（Pyramide de Mots）从一个单词出发，每行删去一个字母（末字母、首字母或随机位置），逐行缩短成单字母塔形文本。",
      principle: "去除首尾空白后要求输入为不含空白的单个词（长度 $1 \\le L \\le 60$）。从原词开始循环到长度为 1：若 `mode=last` 删末尾；`mode=first` 删首位；`mode=random` 用 `randInt(w.length)` 随机删一位，共输出 $L$ 行。",
      usage: "参数 `mode` 可选 `last`（去末字母，默认）、`first`（去首字母）或 `random`（随机去一位）。输入单个不含空格的单词（$\\le 60$ 字符）。\n\n```text\nCIPHER\n```",
      tips: [
        "如果输入含空格（多个词）或长度超过 60 个字符，会直接报错。",
        "与「词梯缩减词表金字塔」不同，本工具做纯字符串逐位删减，不校验中间步骤是否为合法英语/法语单词。",
        "来源：[dCode Pyramide de Mots](https://www.dcode.fr/pyramide-mots)。",
      ],
      examples: [
        {
          in: "CIPHER",
          param: "mode=last",
          out: "CIPHER\nCIPHE\nCIPH\nCIP\nCI\nC",
          desc: "每行截去末尾字母生成递减金字塔。",
          run: { dir: "run", params: { mode: "last" }, match: "exact" },
        },
        {
          in: "CIPHER",
          param: "mode=first",
          out: "CIPHER\nIPHER\nPHER\nHER\nER\nR",
          desc: "每行截去首字母生成右缩金字塔。",
          run: { dir: "run", params: { mode: "first" }, match: "exact" },
        },
      ],
      aka: ["Word pyramid", "Pyramide de Mots", "单词金字塔", "逐行减字", "词塔生成", "letter drop pyramid"],
    },
    en: {
      what: "Word pyramid shortens a single word by one character per line—from the end, the start, or a random position—down to a single character.",
      principle: "Requires a single whitespace-free token of length $\\le 60$. Starting with the full word, iterates while length $> 1$, removing `last`, `first`, or `randInt(w.length)` character on each step, producing $L$ lines.",
      usage: "Parameter `mode` chooses `last` (default), `first`, or `random`. Enter a single word ($\\le 60$ chars).\n\n```text\nCIPHER\n```",
      tips: [
        "Inputs containing spaces or exceeding 60 characters raise an explicit error.",
        "This is purely structural slicing and does not check whether intermediate substrings are dictionary words.",
        "Source: [dCode Word Pyramid](https://www.dcode.fr/pyramide-mots).",
      ],
      examples: [
        {
          in: "CIPHER",
          param: "mode=last",
          out: "CIPHER\nCIPHE\nCIPH\nCIP\nCI\nC",
          desc: "Drops the last letter on each line.",
          run: { dir: "run", params: { mode: "last" }, match: "exact" },
        },
        {
          in: "CIPHER",
          param: "mode=first",
          out: "CIPHER\nIPHER\nPHER\nHER\nER\nR",
          desc: "Drops the first letter on each line.",
          run: { dir: "run", params: { mode: "first" }, match: "exact" },
        },
      ],
      aka: ["Word pyramid", "Pyramide de Mots", "shrinking word tower", "letter drop pyramid", "word triangle", "单词金字塔"],
    },
  },
  "txt-piglatin": {
    zh: {
      what: "Pig Latin（儿童黑话/拉丁猪语）是英语文化圈常见的语音变形游戏：把词首辅音簇移到词尾并加 `ay`，元音开头的词则在词尾加 `way`。",
      principle: "匹配 `[A-Za-z]+` 单词，以 `aeiouy`（**含 `y`**）作为元音集合。编码时提取词首连续非元音前缀 `m`：若为空（元音开头）则输出 `lower + 'way'`，否则输出 `lower.slice(m.length) + m + 'ay'`，并依据首字母原大小写恢复首字母大写。解码时若以 `way` 结尾且首字母为元音则去 `way`；若以 `ay` 结尾则把词干末尾连续非元音移回词首，否则报错。",
      usage: "参数 `dir` 可选 `enc`（编码，默认）或 `dec`（解码）。输入英文句子或单词。\n\n```text\nhello apple\n```",
      tips: [
        "由于编码将任意长度的首辅音簇移到词尾再加 `ay`，如果原词本来就以辅音结尾（如 `string` → `ingstray`），解码会贪心把末尾全部连续辅音 `ngstr` 都移回词首（变成 `ngstri`），属于 Pig Latin 的固有音节切分歧义。",
        "`y` 在本实现中被视为元音（`yes` → `yesway`），且仅处理 ASCII 字母 `A-Za-z`。",
        "来源：[dCode Pig Latin](https://www.dcode.fr/langage-pig-latin)。",
      ],
      examples: [
        {
          in: "hello apple",
          param: "dir=enc",
          out: "ellohay appleway",
          desc: "辅音开头词移首辅音加 `ay`，元音开头加 `way`。",
          run: { dir: "run", params: { dir: "enc" }, match: "exact" },
        },
        {
          in: "ellohay appleway",
          param: "dir=dec",
          out: "hello apple",
          desc: "逆向还原无歧义词例。",
          run: { dir: "run", params: { dir: "dec" }, match: "exact" },
        },
      ],
      aka: ["Pig Latin", "Igpay Atinlay", "儿童黑话", "拉丁猪语", "辅音后移ay", "元音加way"],
    },
    en: {
      what: "Pig Latin is a classic English language game that moves a word's leading consonant cluster to the end plus `ay`, or appends `way` to vowel-initial words.",
      principle: "Matches `[A-Za-z]+` tokens using `aeiouy` as vowels. On `dir=enc`, strips leading non-vowels `m`: if empty, emits `lower + 'way'`, else `lower.slice(m.length) + m + 'ay'`, preserving initial capitalization. On `dir=dec`, strips `way` from vowel-initial words or strips `ay` and moves all trailing consonants of the stem back to the front (raising an error on invalid tokens).",
      usage: "Parameter `dir` selects `enc` (default) or `dec`. Enter English words or sentences.\n\n```text\nhello apple\n```",
      tips: [
        "Decoding is inherently ambiguous when the original stem ended in consonants (e.g., `string` → `ingstray` decodes greedily to `ngstri` because `ngstr` are all consonants).",
        "`y` is treated as a vowel here (`yes` → `yesway`).",
        "Source: [dCode Pig Latin](https://www.dcode.fr/langage-pig-latin).",
      ],
      examples: [
        {
          in: "hello apple",
          param: "dir=enc",
          out: "ellohay appleway",
          desc: "Moves initial h to end + ay; appends way to apple.",
          run: { dir: "run", params: { dir: "enc" }, match: "exact" },
        },
        {
          in: "ellohay appleway",
          param: "dir=dec",
          out: "hello apple",
          desc: "Decodes unambiguous Pig Latin words.",
          run: { dir: "run", params: { dir: "dec" }, match: "exact" },
        },
      ],
      aka: ["Pig Latin", "Langage Pig Latin", "Igpay Atinlay", "English word game", "consonant cluster shift", "拉丁猪语"],
    },
  },
  "txt-javanais": {
    zh: {
      what: "Javanais（法语行话/爪哇语黑话）诞生于 19 世纪法国，通过在每个紧接元音的辅音群之后插入音节 `av` 来伪装口语单词（如 `bonjour → bavonjavour`）。",
      principle: "编码 `dir=enc` 使用正则 `/[bcdfghjklmnpqrstvwxz]+(?=[aeiouy])/gi` 匹配后接元音的连续辅音群并在其后插入 `av`。解码 `dir=dec` 删除「单个辅音之后紧跟 `av` 且后接元音」的模式 `([bcdfghjklmnpqrstvwxz])av(?=[aeiouy])`。",
      usage: "参数 `dir` 可选 `enc`（编码，默认）或 `dec`（解码）。输入拉丁文本。\n\n```text\ncat bonjour\n```",
      tips: [
        "若原词自身恰好包含「辅音+`av`+元音」（如 `java`、`lavage`、`savoir`），解码时也会删去其中的 `av`，这是 Javanais 固有的语言学歧义。",
        "本正则仅匹配无重音 ASCII 辅音与 `aeiouy`；法语带重音元音如 `é/à` 请视情况先使用 `d4-javanais`（支持重音元音）。",
        "来源：[dCode Argot Javanais](https://www.dcode.fr/argot-javanais)。",
      ],
      examples: [
        {
          in: "cat bonjour",
          param: "dir=enc",
          out: "cavat bavonjavour",
          desc: "在每个辅音-元音过渡处插入 `av`。",
          run: { dir: "run", params: { dir: "enc" }, match: "exact" },
        },
        {
          in: "cavat bavonjavour",
          param: "dir=dec",
          out: "cat bonjour",
          desc: "删除插入的 `av` 还原原文。",
          run: { dir: "run", params: { dir: "dec" }, match: "exact" },
        },
      ],
      aka: ["Javanais", "Argot Javanais", "法语行话", "插入av黑话", "法国暗语", "av syllable cipher"],
    },
    en: {
      what: "Javanais is a 19th-century French slang game that disguises words by inserting `av` between every consonant cluster and a following vowel (e.g., `bonjour → bavonjavour`).",
      principle: "`dir=enc` replaces `/[bcdfghjklmnpqrstvwxz]+(?=[aeiouy])/gi` with `$&av`. `dir=dec` removes `av` whenever preceded by a consonant and followed by `[aeiouy]`.",
      usage: "Parameter `dir` chooses `enc` (default) or `dec`.\n\n```text\ncat bonjour\n```",
      tips: [
        "Words naturally containing consonant+`av`+vowel (such as `java` or `lavage`) will lose their native `av` during decoding.",
        "This variant matches ASCII `aeiouy` vowels; for accented French vowels (`é`, `à`, etc.), use `d4-javanais`.",
        "Source: [dCode Javanais Slang](https://www.dcode.fr/argot-javanais).",
      ],
      examples: [
        {
          in: "cat bonjour",
          param: "dir=enc",
          out: "cavat bavonjavour",
          desc: "Inserts av before vowels after consonants.",
          run: { dir: "run", params: { dir: "enc" }, match: "exact" },
        },
        {
          in: "cavat bavonjavour",
          param: "dir=dec",
          out: "cat bonjour",
          desc: "Strips inserted av tokens.",
          run: { dir: "run", params: { dir: "dec" }, match: "exact" },
        },
      ],
      aka: ["Javanais", "Argot Javanais", "French av slang", "av insertion", "French word obfuscation", "法语行话"],
    },
  },
  "txt-numwords-en": {
    zh: {
      what: "英文数词转换（Numbers to Words）按美式短级制（Short Scale）在十进制整数与英文数词之间双向精确互转，支持负数且上限小于 $10^{15}$（trillion 级）。",
      principle: "编码端使用 `BigInt` 解析整数（$|n| < 10^{15}$），按 `trillion` ($10^{12}$)、`billion` ($10^9$)、`million` ($10^6$)、`thousand` ($10^3$) 与千内余数分组，十位与个位用连字符拼接（不插入 `and`），负数加 `minus ` 前缀。解码端忽略标点、`and` 与连字符，累加千位内数词并在遇到量级词时乘以对应 $10^k$ 汇总为整数，可识别 `minus`/`negative`。",
      usage: "无参数，支持双向转换：`encode` 为整数转英文词，`decode` 为英文词转整数。\n\n```text\n123\n```",
      tips: [
        "编码上限为 $|n| < 10^{15}$，达到或超过 $10^{15}$ 会显式报错；解码可兼容英式带 `and` 的写法（如 `one hundred and twenty-three`）。",
        "仅处理整数，不支持小数点（如 `point five`）或序数词（如 `first`、`twenty-first`）。",
        "来源：[dCode Nombre en Lettres](https://www.dcode.fr/ecriture-nombre-lettres)。",
      ],
      examples: [
        {
          in: "123",
          out: "one hundred twenty-three",
          desc: "美式短级制不加 `and`。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "one hundred twenty-three",
          out: "123",
          desc: "将英文数词精确还原为十进制整数。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Numbers to words", "English number words", "英文数词", "数字转英文", "英文数字拼写", "short scale numbers"],
    },
    en: {
      what: "English number words converts integers (up to $|n| < 10^{15}$) to and from US short-scale English words (`thousand`, `million`, `billion`, `trillion`).",
      principle: "Uses `BigInt` arithmetic to group three-digit chunks across `10^12`, `10^9`, `10^6`, `10^3` with hyphenated tens/ones and no `and` (negatives prefixed with `minus`). Decoding strips commas/hyphens, skips `and`, recognizes `minus`/`negative`, and accumulates scale multipliers.",
      usage: "No parameters. Use `encode` (integer to words) and `decode` (words to integer).\n\n```text\n123\n```",
      tips: [
        "Encoding strictly rejects integers with $|n| \\ge 10^{15}$; decoding accepts optional `and` tokens.",
        "Supports whole integers only—decimals and ordinals are not parsed.",
        "Source: [dCode Numbers in Words](https://www.dcode.fr/ecriture-nombre-lettres).",
      ],
      examples: [
        {
          in: "123",
          out: "one hundred twenty-three",
          desc: "Encodes integer in US short-scale words.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "one hundred twenty-three",
          out: "123",
          desc: "Decodes English number words back to digits.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Numbers to words", "English number words", "spell out numbers", "words to integer", "short scale", "英文数词"],
    },
  },
  "txt-casestyle": {
    zh: {
      what: "命名风格转换（camel/snake/kebab…）自动切分驼峰或分隔符标识符，转换为编程与配置文件中常见的八种大小写命名约定。",
      principle: "分词器先在 `[a-z0-9]` 与 `[A-Z]` 边界插入空格以拆分驼峰，再将 `_`、`.`、`/`、`\\`、`-` 视作分隔符并匹配 Unicode 字母数字词 `[\\p{L}\\p{N}]+` 统一转小写。随后按 `mode` 重组为 `camelCase`、`PascalCase`、`snake_case`、`kebab-case`、`CONSTANT_CASE`、`Title Case`、`dot.case` 或 `path/case`。",
      usage: "参数 `mode` 可选 `camel`（默认）、`pascal`、`snake`、`kebab`、`constant`、`title`、`dot`、`path`。输入任意变量名或短语。\n\n```text\nhello_world_test\n```",
      tips: [
        "连续全大写缩写词如 `HTTPServer` 因为只匹配 `[a-z0-9][A-Z]` 边界，内部无小写前缀故整体合为一个词 `httpserver`；若需拆开请在词间加分隔符。",
        "需要至少包含一个字母或数字词元，纯符号输入会报错。",
      ],
      examples: [
        {
          in: "hello_world_test",
          param: "mode=camel",
          out: "helloWorldTest",
          desc: "下划线命名转为小驼峰命名。",
          run: { dir: "run", params: { mode: "camel" }, match: "exact" },
        },
        {
          in: "helloWorldTest",
          param: "mode=snake",
          out: "hello_world_test",
          desc: "驼峰命名转为蛇形命名。",
          run: { dir: "run", params: { mode: "snake" }, match: "exact" },
        },
      ],
      aka: ["Case style converter", "camelCase snake_case", "命名风格转换", "驼峰转蛇形", "kebab-case", "CONSTANT_CASE"],
    },
    en: {
      what: "Naming style converter splits identifiers across camelCase boundaries and punctuation delimiters and reformats them into eight standard programming conventions.",
      principle: "Inserts breaks at `([a-z0-9])([A-Z])`, normalizes `[_./\\\\-]+` to spaces, extracts `[\\p{L}\\p{N}]+` lowercase words, and formats them as `camelCase`, `PascalCase`, `snake_case`, `kebab-case`, `CONSTANT_CASE`, `Title Case`, `dot.case`, or `path/case`.",
      usage: "Parameter `mode` selects `camel` (default), `pascal`, `snake`, `kebab`, `constant`, `title`, `dot`, or `path`.\n\n```text\nhello_world_test\n```",
      tips: [
        "All-uppercase runs without a preceding lowercase boundary (e.g., `HTTPServer`) stay a single token unless delimited.",
        "Input must contain at least one alphanumeric token.",
      ],
      examples: [
        {
          in: "hello_world_test",
          param: "mode=camel",
          out: "helloWorldTest",
          desc: "Converts snake_case to camelCase.",
          run: { dir: "run", params: { mode: "camel" }, match: "exact" },
        },
        {
          in: "helloWorldTest",
          param: "mode=snake",
          out: "hello_world_test",
          desc: "Converts camelCase to snake_case.",
          run: { dir: "run", params: { mode: "snake" }, match: "exact" },
        },
      ],
      aka: ["Case style converter", "camelCase converter", "snake_case", "kebab-case", "PascalCase", "命名风格转换"],
    },
  },
  "txt-palindrome": {
    zh: {
      what: "回文 / 异形词 / 全字母句检测一次性对文本做三项经典文字结构检验：回文（正读反读相同）、异形词（Heterogram，所有字母互不重复）与全字母句（Pangram，覆盖 `a-z` 全部 26 个字母）。",
      principle: "回文检验先执行 NFD 分解并去除 `U+0300..U+036F` 组合重音符、转小写并移除非字母数字字符，再与码位反转串比对。异形词检验统计去重音后的所有 `\\p{L}` 字母集合大小是否等于总字母数。全字母句检验统计去重后的 ASCII 小写字母 `a-z` 覆盖个数是否等于 26。",
      usage: "无参数。输入任意单词或句子（需至少含一个字母或数字）。\n\n```text\nÉsope reste ici et se repose\n```",
      tips: [
        "回文检测会自动忽略空格、标点、大小写及拉丁重音（如法语经典回文 `Ésope reste ici et se repose`），且同时保留数字参与回文比对。",
        "异形词判定会包含法语重音字母在内的一般字母（去重音后比对）；全字母句仅检查基础 ASCII `a-z` 26 字母。",
        "来源：[dCode Palindrome](https://www.dcode.fr/palindrome)、[Hétérogramme](https://www.dcode.fr/heterogramme)、[Pangramme](https://www.dcode.fr/pangramme)。",
      ],
      examples: [
        {
          in: "Ésope reste ici et se repose",
          out: "规范化长度 = 23\n回文：是\n异形词（无重复字母）：否（唯一字母 8 / 总字母 23）\n全字母句：否（覆盖 a-z 8/26）",
          desc: "剥离重音和空格后判定为合法回文。",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "The quick brown fox jumps over the lazy dog",
          out: "规范化长度 = 35\n回文：否\n异形词（无重复字母）：否（唯一字母 26 / 总字母 35）\n全字母句：是（覆盖 a-z 26/26）",
          desc: "经典英文全字母句覆盖全部 26 个字母。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Palindrome checker", "Pangram detector", "Heterogram test", "回文检测", "全字母句检测", "异形词检测"],
    },
    en: {
      what: "Palindrome, heterogram & pangram detector evaluates three classic wordplay properties at once: palindrome symmetry, heterogram uniqueness (no repeated letters), and `a-z` pangram coverage.",
      principle: "Palindrome check NFD-strips diacritics (`U+0300..U+036F`), lowercases, removes non-alphanumerics, and compares with its reversed code-point sequence. Heterogram check verifies $|\\operatorname{set}(\\text{letters})| = |\\text{letters}|$ across Unicode `\\p{L}` after accent folding. Pangram check counts distinct ASCII `a-z` letters against 26.",
      usage: "No parameters. Enter text containing at least one letter or digit.\n\n```text\nÉsope reste ici et se repose\n```",
      tips: [
        "Palindrome normalization ignores whitespace, punctuation, case, and combining accents, while keeping digits.",
        "Pangram coverage checks only the 26 ASCII letters `a-z`.",
        "Sources: [dCode Palindrome](https://www.dcode.fr/palindrome) & [Pangram](https://www.dcode.fr/pangramme).",
      ],
      examples: [
        {
          in: "Ésope reste ici et se repose",
          out: "规范化长度 = 23\n回文：是\n异形词（无重复字母）：否（唯一字母 8 / 总字母 23）\n全字母句：否（覆盖 a-z 8/26）",
          desc: "Recognizes classic French palindrome after accent/space folding (report labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "The quick brown fox jumps over the lazy dog",
          out: "规范化长度 = 35\n回文：否\n异形词（无重复字母）：否（唯一字母 26 / 总字母 35）\n全字母句：是（覆盖 a-z 26/26）",
          desc: "Detects full 26-letter pangram.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Palindrome detector", "Pangram checker", "Heterogram test", "wordplay checker", "isogram test", "回文全字母句检测"],
    },
  },
  "txt-wordwrap": {
    zh: {
      what: "按宽度换行（Word Wrap）按指定最大行宽对文本进行贪心折行，优先在词边界换行，遇到超长单个单词时可选择硬切或报错。",
      principle: "保留输入中已有的段落换行与空行；对每一非空行按 `/\\s+/` 拆词后贪心拼接：若 `cur.length + 1 + word.length <= width`（宽度 $2 \\le w \\le 200$）则接在当前行，否则另起一行。当单个词长度 $> w$ 时，`hard=oui` 按 $w$ 步长硬切，`hard=non` 则显式抛错。",
      usage: "参数 `width`（最大行宽，默认 `40`，范围 `2..200`）与 `hard`（`oui` 允许超长词硬切，默认；`non` 超长词报错）。\n\n```text\nalpha beta gamma delta\n```",
      tips: [
        "行内多余连续空格和制表符会在按词重组时折叠为单空格，但原有段落空行会保留。",
        "行宽按 UTF-16 字符个数计算，不针对全角字符做双倍视觉宽度折算。",
      ],
      examples: [
        {
          in: "alpha beta gamma delta",
          param: "width=10, hard=oui",
          out: "alpha beta\ngamma\ndelta",
          desc: "`alpha beta` 恰占 10 字符，后续单词依次折行。",
          run: { dir: "run", params: { width: "10", hard: "oui" }, match: "exact" },
        },
      ],
      aka: ["Word wrap", "Line wrap", "按宽度换行", "自动折行", "文本排版换行", "hard wrap"],
    },
    en: {
      what: "Word wrapper formats text to a specified maximum column width using greedy word wrapping, with configurable hard-splitting or erroring on oversized words.",
      principle: "Preserves existing empty lines and line breaks, splits each line on `/\\s+/`, and greedily packs words while `cur.length + 1 + word.length <= width` ($2 \\le w \\le 200$). Words exceeding `width` are sliced into $w$-char segments when `hard=oui` or throw an error when `hard=non`.",
      usage: "Parameters: `width` (default `40`, range `2..200`) and `hard` (`oui` default = split long words, `non` = error).\n\n```text\nalpha beta gamma delta\n```",
      tips: [
        "Multiple spaces within a line collapse to single spaces while blank lines stay intact.",
        "Width is measured in UTF-16 code units, not visual monospace column width.",
      ],
      examples: [
        {
          in: "alpha beta gamma delta",
          param: "width=10, hard=oui",
          out: "alpha beta\ngamma\ndelta",
          desc: "Packs alpha beta (10 chars) onto line 1 and wraps subsequent words.",
          run: { dir: "run", params: { width: "10", hard: "oui" }, match: "exact" },
        },
      ],
      aka: ["Word wrap", "Line wrap", "text wrapper", "column wrap", "hard wrap", "按宽度换行"],
    },
  },
  "txt-rovar": {
    zh: {
      what: "Rövarspråket（强盗语言）出自瑞典作家 Astrid Lindgren 的侦探小说《卡莱·布隆奎斯特》，规则是在每个辅音字母后插入 `o` 再重复该辅音（如 `hello → hohelollolo`）。",
      principle: "编码端匹配所有 ASCII 辅音字母 `[b-df-hj-np-tv-z]`（区分大小写时保留原字母大小写，中间插入小写 `o`，如 `C` 变为 `CoC`），元音与非字母不变。解码端扫描字符串，遇到「辅音 + `o`/`O` + 完全相同的该辅音」三元组时折叠回单个辅音，其余字符步进 1 原样保留。",
      usage: "无参数，支持双向：`encode` 编码为强盗语言，`decode` 还原。\n\n```text\nhello\n```",
      tips: [
        "如果原明文自身恰好含有「辅音 + `o` + 同辅音」片段（例如英文 `bob`、`pop`、`noon`），在 `encode → decode` 后会把原片段误当作编码三元组折叠（如 `bob` 编码为 `bobobob` 后解码会丢失结构）。",
        "仅作用于 21 个 ASCII 辅音（`y` 视作元音不加倍），带重音的瑞典字母 `å/ä/ö` 也保持不变。",
      ],
      examples: [
        {
          in: "hello",
          out: "hohelollolo",
          desc: "每个辅音 `h/l/l` 变为 `hoh`/`lol`/`lol`。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "hohelollolo",
          out: "hello",
          desc: "折叠三元组还原 `hello`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Rövarspråket", "Robber language", "强盗语言", "瑞典儿童黑话", "辅音o辅音", "Rovarspraket"],
    },
    en: {
      what: "Rövarspråket (The Robber Language) is a Swedish word game popularized by Astrid Lindgren's Kalle Blomkvist novels: every consonant is doubled with an `o` inserted in between (`hello → hohelollolo`).",
      principle: "`encode` replaces each ASCII consonant `[b-df-hj-np-tv-z]` (treating `y` as a vowel) with `ch + 'o' + ch`, leaving vowels and punctuation unchanged. `decode` collapses any triple matching `consonant + o/O + same consonant` back into one consonant.",
      usage: "No parameters. Use `encode` to transform text and `decode` to reverse.\n\n```text\nhello\n```",
      tips: [
        "Ambiguity exists if plaintext naturally contains `consonant + o + same consonant` (e.g., `bob`, `noon`), which collapses on decoding.",
        "Uppercase consonants keep their casing on both sides of `o` (e.g., `B` → `BoB`).",
      ],
      examples: [
        {
          in: "hello",
          out: "hohelollolo",
          desc: "Doubles each consonant around o.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "hohelollolo",
          out: "hello",
          desc: "Restores hello by collapsing consonant-o-consonant triples.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Rövarspråket", "Robber language", "Swedish language game", "Kalle Blomkvist code", "consonant doubling", "强盗语言"],
    },
  },
  "txt-ubbi": {
    zh: {
      what: "Ubbi Dubbi 是美式英语儿童黑话，曾在电视节目《Zoom》中广为流传，规则是在每个元音音节（连续元音簇）之前插入 `ub`（如 `hello → hubellubo`）。",
      principle: "编码端匹配连续元音簇 `[aeiou]+`（忽略大小写），若元音簇首字母为大写则前置 `Ub`，否则前置 `ub`（如 `book → bubook`）。解码端逐字符扫描，遇到不区分大小写的 `ub` 且其后紧跟元音 `[aeiou]` 时跳过该 `ub` 前缀，其余保留。",
      usage: "无参数，支持双向：`encode` 插入 `ub`，`decode` 剥离。\n\n```text\nhello\n```",
      tips: [
        "如果原明文自身含有 `ub` 后接元音的片段（例如 `cube`、`subway`、`uber`），解码时会把原词中的 `ub` 一并剥离，这是该规则的固有歧义。",
        "连续多个元音（如 `book` 中的 `oo`）视作一个元音簇，只在簇前插入一次 `ub`（`bubook`），而不是每个元音都插。",
      ],
      examples: [
        {
          in: "hello",
          out: "hubellubo",
          desc: "在元音 `e` 与 `o` 前各自插入 `ub`。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "hubellubo",
          out: "hello",
          desc: "剥离元音前的 `ub` 还原 `hello`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Ubbi Dubbi", "Obby Dobby", "儿童黑话", "ub前缀黑话", "元音前加ub", "Zoom language game"],
    },
    en: {
      what: "Ubbi Dubbi is an English spoken language game popularized by the children's show Zoom, inserting `ub` before every contiguous vowel cluster (`hello → hubellubo`).",
      principle: "`encode` matches `[aeiou]+` runs and prepends `Ub` if the cluster starts uppercase, or `ub` otherwise (so `oo` in `book` gets a single prefix: `bubook`). `decode` skips any `ub` (case-insensitive) immediately followed by `[aeiou]`.",
      usage: "No parameters. Use `encode` to insert `ub` and `decode` to strip it.\n\n```text\nhello\n```",
      tips: [
        "Plaintext words natively containing `ub` followed by a vowel (such as `cube` or `uber`) lose their original `ub` when decoded.",
        "Only `[aeiou]` count as vowels (`y` is not treated as a vowel here).",
      ],
      examples: [
        {
          in: "hello",
          out: "hubellubo",
          desc: "Inserts ub before e and o.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "hubellubo",
          out: "hello",
          desc: "Removes ub before vowels to restore hello.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Ubbi Dubbi", "Obby Dobby", "Zoom language game", "ub vowel prefix", "English pig-latin cousin", "儿童黑话"],
    },
  },
  "d1-ascii-controls": {
    zh: {
      what: "ASCII 控制字符编解码器在原始 ASCII 控制码（`0..31`、`32 (SP)`、`127 (DEL)`）与三种可读表示之间互转：标准短名（`NUL`, `SOH`, `LF`, `ESC`, `DEL`）、Unicode 控制图符（`U+2400..U+2421`）以及十进制码号。",
      principle: "内置 34 项对照表覆盖 `0..31`、`32` 与 `127`。`encode` 逐码位遍历：遇到 `0..31` 或 `127` 时按 `mode`（`name` / `symbol` / `code`）替换，注意空格 `32 (SP)` 在编码时保持原样不被展开为 `SP` 或 `␠`；其余字符原样保留并用单空格拼接后压缩连续空白。`decode` 解析空白分隔的短名（大小写不敏感）、图符或 `0..32/127` 十进制数并还原为对应单字节字符，遇到未知记号显式报错。",
      usage: "参数 `mode` 仅控制编码输出格式：`name`（短名，默认）、`symbol`（Unicode 控制图符）、`code`（十进制码）。支持 `encode` 与 `decode` 双向。\n\n```text\nNUL SOH LF\n```",
      tips: [
        "`encode` 时 `U+0020` 空格字符本身不转成 `SP`/`␠`（因为空格被用于输出分隔），但 `decode` 支持显式输入 `SP`、`␠` 或 `32` 还原空格。",
        "`decode` 要求控制记号之间必须有空白分隔，不支持直接粘贴无空格的普通混合明文。",
        "来源：[dCode Caractères de Contrôle ASCII](https://www.dcode.fr/caracteres-controle-ascii)。",
      ],
      examples: [
        {
          in: "\u0000\u0001\n",
          param: "mode=name",
          out: "NUL SOH LF",
          desc: "将不可见控制字节转换为标准 ASCII 短名。",
          run: { dir: "encode", params: { mode: "name" }, match: "exact" },
        },
        {
          in: "NUL SOH LF",
          out: "\u0000\u0001\n",
          desc: "将控制短名还原为原始控制字符。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["ASCII control characters", "Caractères de Contrôle ASCII", "ASCII控制字符", "NUL SOH ETX", "Unicode控制图符", "C0 controls"],
    },
    en: {
      what: "ASCII control characters codec translates between raw C0/DEL control bytes (`0..31`, `32 SP`, `127 DEL`) and readable mnemonics (`NUL`, `SOH`, `LF`), Unicode Control Pictures (`␀`–`␡`), or decimal codes.",
      principle: "Uses a 34-entry table for codes `0..31`, `32`, and `127`. `encode` replaces `0..31` and `127` according to `mode` (`name`, `symbol`, or `code`) while leaving `32` (space) literal as a separator, then normalizes whitespace runs. `decode` splits on whitespace and maps mnemonics (case-insensitive), Unicode control symbols, or decimal codes (`0..32`, `127`) back to characters, rejecting unknown tokens.",
      usage: "Parameter `mode` selects `name` (default), `symbol`, or `code`. Bidirectional (`encode` / `decode`).\n\n```text\nNUL SOH LF\n```",
      tips: [
        "`encode` keeps literal space (`0x20`) unexpanded so tokens remain space-separated, while `decode` accepts `SP`, `␠`, or `32`.",
        "`decode` expects whitespace-delimited control tokens rather than unseparated prose.",
        "Source: [dCode ASCII Control Characters](https://www.dcode.fr/caracteres-controle-ascii).",
      ],
      examples: [
        {
          in: "\u0000\u0001\n",
          param: "mode=name",
          out: "NUL SOH LF",
          desc: "Encodes control bytes as mnemonic names.",
          run: { dir: "encode", params: { mode: "name" }, match: "exact" },
        },
        {
          in: "NUL SOH LF",
          out: "\u0000\u0001\n",
          desc: "Decodes mnemonics back to control bytes.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["ASCII control characters", "Caractères de Contrôle ASCII", "C0 control codes", "Unicode control pictures", "NUL SOH LF", "ASCII控制字符"],
    },
  },
  "d1-word-pattern": {
    zh: {
      what: "单词模式/去替换（Motif de Mot / Isomorphic Word Pattern）将单词映射为由 `0, 1, 2…` 构成的同构结构指纹（例如 `BOB → 010`、`HELLO → 01223`），用于在已知密文结构时从候选词表中筛选同模式单词破解单表替换密码。",
      principle: "编码 `encode` 提取输入中的所有 `[A-Za-z]+` 单词（忽略大小写），按字母首次出现顺序依次编号 `0, 1, 2…`，得到同构模式串。解码 `decode` 读取空白分隔的指纹序列，并在参数 `words`（以空白、逗号或分号分隔的候选词列表）中遍历比对，返回每个指纹对应的同构命中词。内置大词典不随插件加载，须由 `words` 参数提供候选集合。",
      usage: "参数 `words` 为解码时使用的候选词表（逗号、分号或换行分隔）。`encode` 输入英文词输出指纹；`decode` 输入指纹串（如 `010 01234`）并在 `words` 中匹配。\n\n```text\n010 01234\nwords: BOB,EVE,DCODE,HELLO\n```",
      tips: [
        "注意当单词出现超过 10 种不同字母时，编号会继续使用两位数 `10, 11…`（如第 11 个新字母编为 `'10'`），与单个字母占位符拼接时可能产生多位拼接歧义。",
        "由于不内置海量英文/法文词典，`decode` 必须配合 `words` 参数传入自备候选词才能命中结果。",
        "来源：[dCode Motif de Mot](https://www.dcode.fr/motif-mot)。",
      ],
      examples: [
        {
          in: "BOB DCODE",
          out: "010 01203",
          desc: "计算 `BOB` 与 `DCODE` 的同构重复字母模式。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "010 01234",
          param: "words=BOB,EVE,DCODE,HELLO",
          out: "010: BOB, EVE\n01234: 无匹配",
          desc: "在候选词表中匹配指纹 `010` 与 `01234`（`DCODE` 为 `01203` 故不匹配 `01234`）。",
          run: { dir: "decode", params: { words: "BOB,EVE,DCODE,HELLO" }, match: "exact" },
        },
      ],
      aka: ["Word pattern", "Motif de Mot", "单词模式", "同构词指纹", "单表替换模式匹配", "isomorphic word pattern"],
    },
    en: {
      what: "Word pattern (isomorphic pattern) encodes each word's letter-repetition structure as a `0, 1, 2…` signature (`BOB → 010`, `DCODE → 01203`) and filters user-supplied candidate words sharing that pattern to aid monoalphabetic cipher solving.",
      principle: "`encode` extracts `[A-Za-z]+` words (case-insensitive) and assigns sequential digits starting from `0` on first appearance of each letter. `decode` reads whitespace-separated pattern strings and scans the `words` parameter (split on whitespace, commas, or semicolons) for matching signatures. No built-in dictionary is bundled.",
      usage: "Parameter `words` supplies candidate words for `decode` (comma, semicolon, or newline separated).\n\n```text\n010 01234\nwords: BOB,EVE,DCODE,HELLO\n```",
      tips: [
        "If a word has more than 10 distinct letters, indices continue with multi-digit strings (`10`, `11`, …), which concatenate without delimiters.",
        "`decode` requires a non-empty `words` list because no external dictionary is bundled.",
        "Source: [dCode Word Pattern](https://www.dcode.fr/motif-mot).",
      ],
      examples: [
        {
          in: "BOB DCODE",
          out: "010 01203",
          desc: "Encodes words into repetition-pattern fingerprints.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "010 01234",
          param: "words=BOB,EVE,DCODE,HELLO",
          out: "010: BOB, EVE\n01234: 无匹配",
          desc: "Matches patterns against the user-supplied `words` list (labels remain Chinese).",
          run: { dir: "decode", params: { words: "BOB,EVE,DCODE,HELLO" }, match: "exact" },
        },
      ],
      aka: ["Word pattern", "Motif de Mot", "isomorphic pattern", "cipher word pattern", "letter pattern matcher", "单词模式"],
    },
  },
  "d1-chinese-zodiac": {
    zh: {
      what: "中国生肖/五行（按年）根据公元年份计算对应的十二生肖动物与天干五行属性，或由英文生肖名反查 `1900..2100` 年间的对应年份列表。",
      principle: "以公元年 $y$ 对 12 和 10 取模（采用非负余数 $((y \\bmod m)+m)\\bmod m$）：十二生肖以 `y % 12 === 0` 对应 `Monkey`（猴）依次排至 `8` 为 `Dragon`（龙）；五行按十天干两两配属（尾数 `0/1` 金 Metal、`2/3` 水 Water、`4/5` 木 Wood、`6/7` 火 Fire、`8/9` 土 Earth）。若输入为生肖英文名（`Rat/Ox/Tiger/Rabbit/Dragon/Snake/Horse/Goat/Monkey/Rooster/Dog/Pig`），则枚举 `1900..2100` 全部同生肖年份。",
      usage: "参数 `year`（可选，非空时优先于主输入）或主输入框填写整数年份或英文生肖名。\n\n```text\n2024\n```",
      tips: [
        "本工具仅按公历年份整年取模计算，未细分每年 1–2 月农历春节交界日期（如 1 月出生按传统农历仍属上一年生肖）。",
        "支持负整数年份（按数学正模计算），但反查动物名固定枚举 `1900..2100` 区间。",
        "来源：[dCode Astrologie Chinoise](https://www.dcode.fr/astrologie-chinoise)。",
      ],
      formulas: [
        { tex: "a = ((y \\bmod 12) + 12) \\bmod 12,\\qquad e = \\lfloor (((y \\bmod 10) + 10) \\bmod 10) / 2 \\rfloor", caption: "由公元年份计算生肖索引与五行索引" },
      ],
      examples: [
        {
          in: "2024",
          out: "2024: Dragon, Wood（中国新年 1-2 月边界未细分）",
          desc: "2024 年对应木龙年（甲辰年）。",
          run: { dir: "run", params: { year: "" }, match: "exact" },
        },
        {
          in: "Dragon",
          out: "Dragon: 1904, 1916, 1928, 1940, 1952, 1964, 1976, 1988, 2000, 2012, 2024, 2036, 2048, 2060, 2072, 2084, 2096",
          desc: "反查 1900–2100 年间的全部龙年。",
          run: { dir: "run", params: { year: "" }, match: "exact" },
        },
      ],
      aka: ["Chinese zodiac", "Astrologie Chinoise", "中国生肖", "干支五行", "十二生肖年份", "Wu Xing year"],
    },
    en: {
      what: "Chinese zodiac & five elements maps a Gregorian year to its twelve-year animal sign and ten-year Wu Xing element, or lists all years in `1900..2100` matching a given English animal name.",
      principle: "Computes non-negative remainders $y \\bmod 12$ (`0=Monkey`, …, `4=Rat`, …, `8=Dragon`) and $y \\bmod 10$ (`0/1=Metal`, `2/3=Water`, `4/5=Wood`, `6/7=Fire`, `8/9=Earth`). Entering a zodiac animal name enumerates matching years across `1900..2100`.",
      usage: "Supply an integer year or English zodiac animal name in primary input or parameter `year`.\n\n```text\n2024\n```",
      tips: [
        "Solar/lunar New Year boundaries in January–February are not split; the whole Gregorian year uses one sign.",
        "Reverse animal lookup is bounded to `1900..2100`.",
        "Source: [dCode Chinese Astrology](https://www.dcode.fr/astrologie-chinoise).",
      ],
      formulas: [
        { tex: "a = ((y \\bmod 12) + 12) \\bmod 12,\\qquad e = \\lfloor (((y \\bmod 10) + 10) \\bmod 10) / 2 \\rfloor", caption: "Zodiac animal and Wu Xing element indices from year y" },
      ],
      examples: [
        {
          in: "2024",
          out: "2024: Dragon, Wood（中国新年 1-2 月边界未细分）",
          desc: "2024 maps to Wood Dragon (caveat note remains Chinese).",
          run: { dir: "run", params: { year: "" }, match: "exact" },
        },
        {
          in: "Dragon",
          out: "Dragon: 1904, 1916, 1928, 1940, 1952, 1964, 1976, 1988, 2000, 2012, 2024, 2036, 2048, 2060, 2072, 2084, 2096",
          desc: "Lists Dragon years in 1900..2100.",
          run: { dir: "run", params: { year: "" }, match: "exact" },
        },
      ],
      aka: ["Chinese zodiac", "Astrologie Chinoise", "Wu Xing elements", "lunar zodiac year", "12-year animal cycle", "中国生肖"],
    },
  },
  "d3-random": {
    zh: {
      what: "随机生成套件整合了八种常用随机数据生成器：随机大写字母、随机数字串、区间随机整数、随机单词、随机发扑克牌、整副 52 张牌、列表抽签与随机假名。",
      principle: "全部随机分支统一调用主程序 CSPRNG 与无偏拒绝采样 `randInt`：`letter`/`digits` 生成 $n$ 位字符（$1 \\le n \\le 1000$）；`numbers` 在 $[\\lceil\\min\\rceil, \\lfloor\\max\\rfloor]$（跨度 $< 2^{31}$）均匀抽样；`word` 从随包 `en`/`fr` 词典或自定义词表抽取；`card`/`deck` 使用法式花色牌面 `2..10, V, D, R, A`；`draw` 无放回洗牌抽取前 $n$ 项；`pseudo` 拼接法语形容词＋名词＋两位数字。",
      usage: "参数 `mode`（`letter`/`digits`/`numbers`/`word`/`card`/`deck`/`draw`/`pseudo`，默认 `letter`）、`n`（数量 `1..1000`）、`min`/`max`（整数范围）、`lang`（`en`/`fr`）。`draw`/`word` 可在输入框或 `===` 后附每行一项候选表。\n\n```text\nmode=deck\n```",
      tips: [
        "扑克牌人头牌采用法语习惯字母 `V`（Valet/J）、`D`（Dame/Q）、`R`（Roi/K）与 `A`（As）。",
        "除 `deck`（固定输出完整 52 张牌序列）外，其余模式每次调用均为 CSPRNG 真随机输出。",
        "来源：[dCode Nombre Aléatoire](https://www.dcode.fr/nombre-aleatoire) 与 [Tirage au Sort](https://www.dcode.fr/tirage-au-sort)。",
      ],
      examples: [
        {
          in: "",
          param: "mode=deck",
          out: "52 张牌：\n2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ V♠ D♠ R♠ A♠ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ V♥ D♥ R♥ A♥ 2♦ 3♦ 4♦ 5♦ 6♦ 7♦ 8♦ 9♦ 10♦ V♦ D♦ R♦ A♦ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣ 10♣ V♣ D♣ R♣ A♣",
          desc: "`deck` 模式确定性输出完整 52 张法式花色扑克牌。",
          run: { dir: "run", params: { mode: "deck", n: "1", min: "1", max: "100", lang: "en" }, match: "exact" },
        },
        {
          in: "",
          param: "mode=numbers, n=5, min=1, max=100",
          out: "42 7 91 18 65",
          desc: "随机整数示例（每次由 CSPRNG 生成，故不设自动断言）。",
        },
      ],
      aka: ["Random generator", "Nombres Aléatoires", "随机生成", "随机抽牌", "随机整数", "随机假名"],
    },
    en: {
      what: "Random generator suite provides eight CSPRNG-powered generators: random letters, digit strings, bounded integers, dictionary/custom words, playing-card deals, a full 52-card deck, list draws, and random French-style pseudonyms.",
      principle: "Uses `randInt` rejection sampling over `randomBytes`: `letter`/`digits` emit $n$ items ($1 \\le n \\le 1000$); `numbers` samples uniformly in $[\\lceil\\min\\rceil, \\lfloor\\max\\rfloor]$ (span $< 2^{31}$); `word` draws from bundled `en`/`fr` lists or user input; `card`/`deck` use French court ranks `V, D, R, A`; `draw` samples without replacement; `pseudo` combines French adjectives, nouns, and two digits.",
      usage: "Parameters: `mode` (`letter`, `digits`, `numbers`, `word`, `card`, `deck`, `draw`, `pseudo`), `n`, `min`, `max`, `lang` (`en`/`fr`). Supply candidate items for `draw` or custom `word` mode.\n\n```text\nmode=deck\n```",
      tips: [
        "Playing cards use French court abbreviations `V` (Jack), `D` (Queen), `R` (King), and `A` (Ace).",
        "Except for `deck` (which emits all 52 ordered cards), all modes produce non-deterministic CSPRNG output.",
        "Sources: [dCode Random Number](https://www.dcode.fr/nombre-aleatoire) & [Random Draw](https://www.dcode.fr/tirage-au-sort).",
      ],
      examples: [
        {
          in: "",
          param: "mode=deck",
          out: "52 张牌：\n2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ V♠ D♠ R♠ A♠ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ V♥ D♥ R♥ A♥ 2♦ 3♦ 4♦ 5♦ 6♦ 7♦ 8♦ 9♦ 10♦ V♦ D♦ R♦ A♦ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣ 10♣ V♣ D♣ R♣ A♣",
          desc: "Deterministic 52-card deck listing (heading remains Chinese).",
          run: { dir: "run", params: { mode: "deck", n: "1", min: "1", max: "100", lang: "en" }, match: "exact" },
        },
        {
          in: "",
          param: "mode=numbers, n=5, min=1, max=100",
          out: "42 7 91 18 65",
          desc: "Sample random integers (CSPRNG non-deterministic output, auto-run omitted).",
        },
      ],
      aka: ["Random generator", "Nombres Aléatoires", "random digits", "playing card deal", "pseudonym generator", "随机生成"],
    },
  },
  "d3-date": {
    zh: {
      what: "日期计算器提供基于公历 UTC 的六项日期运算：星期查询、两日期间隔天数、日期加减（年/月/日）、年内第几天及闰年判定、所属世纪，以及 ISO/Unix 时间戳多格式输出。",
      principle: "使用 `Date.UTC` 严格校验 `YYYY-MM-DD[THH:MM[:SS]]` 防止 `2月30日` 等非法日期自动溢出。`diff` 用 `===` 分隔两日期并按每日 $86400000\\text{ ms}$ 计算差值；`add` 先加年月并按目标月天数截断日期（如 1 月 31 日加 1 个月得闰年 2 月 29 日），再加减天数；`century` 按 $\\lfloor (y-1)/100 \\rfloor + 1$ 计算公元世纪（要求年份 $1..999999$）。",
      usage: "参数 `mode` 可选 `weekday`（默认）、`diff`、`add`、`doy`、`century`、`format`；`add` 模式使用 `days`/`months`/`years` 参数（默认 `0`）。`diff` 模式用单独一行 `===` 分隔两个日期。\n\n```text\n2024-01-01\n===\n2024-12-31\n```",
      tips: [
        "`add` 模式支持负数偏移（如 `days=-10` 可向前回退日期），且先处理年月再处理天数。",
        "严格遵循公历外推（Proleptic Gregorian Calendar）与 UTC 零时区，不涉及历史儒略历改历跳日或本地夏令时偏移。",
        "来源：[dCode Calcul avec des Dates](https://www.dcode.fr/calcul-dates) 与 [Jour de la Semaine](https://www.dcode.fr/jour-semaine)。",
      ],
      examples: [
        {
          in: "2024-02-29",
          param: "mode=doy",
          out: "2024-02-29 是 2024 年第 60 天（闰年）",
          desc: "判定 2024 年为闰年并计算年内序号。",
          run: { dir: "run", params: { mode: "doy" }, match: "exact" },
        },
        {
          in: "2024-01-01\n===\n2024-12-31",
          param: "mode=diff",
          out: "2024-01-01 → 2024-12-31：365 天（52 周 1 天）",
          desc: "用 `===` 分隔计算两日期跨度。",
          run: { dir: "run", params: { mode: "diff" }, match: "exact" },
        },
      ],
      aka: ["Date calculator", "Calcul avec des Dates", "日期计算", "日期间隔", "星期计算", "年内第几天"],
    },
    en: {
      what: "Date calculator performs six UTC Gregorian date operations: weekday lookup, days between two dates, date addition/subtraction, day-of-year & leap check, century calculation, and ISO/Unix formatting.",
      principle: "Validates `YYYY-MM-DD[THH:MM[:SS]]` strictly via `Date.UTC` (rejecting calendar overflows). `diff` splits two dates on `===` and divides by $86400000\\text{ ms}$; `add` shifts years and months (clamping day to month length) before adding days; `century` computes $\\lfloor (y-1)/100 \\rfloor + 1$ for years $1..999999$.",
      usage: "Parameters: `mode` (`weekday` default, `diff`, `add`, `doy`, `century`, `format`) and `days`/`months`/`years` for `add`. In `diff` mode, separate the two dates with a `===` line.\n\n```text\n2024-01-01\n===\n2024-12-31\n```",
      tips: [
        "`add` accepts negative offsets to subtract years, months, or days.",
        "Uses proleptic Gregorian UTC without local DST or historical Julian-to-Gregorian gaps.",
        "Sources: [dCode Date Calculations](https://www.dcode.fr/calcul-dates) & [Day of Week](https://www.dcode.fr/jour-semaine).",
      ],
      examples: [
        {
          in: "2024-02-29",
          param: "mode=doy",
          out: "2024-02-29 是 2024 年第 60 天（闰年）",
          desc: "Computes day-of-year 60 in leap year 2024 (labels remain Chinese).",
          run: { dir: "run", params: { mode: "doy" }, match: "exact" },
        },
        {
          in: "2024-01-01\n===\n2024-12-31",
          param: "mode=diff",
          out: "2024-01-01 → 2024-12-31：365 天（52 周 1 天）",
          desc: "Date difference across a `===` separator.",
          run: { dir: "run", params: { mode: "diff" }, match: "exact" },
        },
      ],
      aka: ["Date calculator", "Calcul avec des Dates", "date difference", "day of year", "century lookup", "日期计算"],
    },
  },
  "d3-latin-date": {
    zh: {
      what: "拉丁语日期（Date en Latin）把标准公历日期转换为古罗马历法的拉丁文日期表达，采用朔日（Kalendae）、弦日（Nonae）与望日（Idus）三个月内锚点及古罗马包含计数法。",
      principle: "古罗马每月有三个基准日：1 日为 `Kalendae`；3/5/7/10 月（`Martius, Maius, Iulius, October`）的 `Nonae` 为 7 日、`Idus` 为 15 日，其余月份分别为 5 日与 13 日。锚点当日用夺格（如 `Idibus Martiis`），锚点前一天为 `Pridie ...`，其余日期采用包含起止两端的倒数计数 $c = d_{\\text{ref}} - d + 1$，表示为 `Ante diem <序数> Nonas/Idus/Kalendas <月名>`（过 `Idus` 后指向下一月的 `Kalendas`）。",
      usage: "无参数。输入 `YYYY-MM-DD` 格式日期（仅取首行）。\n\n```text\n2024-03-15\n```",
      tips: [
        "古罗马采用「包含计数」（inclusive counting），所以比锚点早 2 天计为 `tertium`（3）而非 2，早 1 天为 `Pridie`（前一日）。",
        "输出依据输入公历月份的现代天数确定下月 `Kalendas` 倒数基准（如闰年 2 月按 29 天计，非传统罗马闰月插入规则）。",
        "来源：[dCode Date en Latin](https://www.dcode.fr/date-latin)。",
      ],
      examples: [
        {
          in: "2024-03-15",
          out: "2024-03-15 = Idibus Martiis\n（Martius，罗马历包含计数）",
          desc: "3 月 15 日为著名的三月望日（Ides of March）。",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "2024-03-31",
          out: "2024-03-31 = Pridie Kalendas Apriles\n（Martius，罗马历包含计数）",
          desc: "3 月 31 日为四月朔日前一日。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Latin date", "Date en Latin", "拉丁语日期", "古罗马历法", "Kalendae Nonae Idus", "Ides of March"],
    },
    en: {
      what: "Latin date converter formats `YYYY-MM-DD` calendar dates into classical Roman calendar notation using Kalendae, Nonae, Idus, and inclusive backward counting.",
      principle: "In Roman dating, Kalendae falls on day 1; Nonae and Idus fall on days 7 and 15 in March, May, July, and October, and on days 5 and 13 in other months. Anchor days take the ablative (`Idibus Martiis`), the day before takes `Pridie`, and earlier days count inclusively ($d_{\\text{ref}} - d + 1$) with `Ante diem ...`, referencing the next month's Kalendae after the Idus.",
      usage: "No parameters. Enter a `YYYY-MM-DD` date on the first line.\n\n```text\n2024-03-15\n```",
      tips: [
        "Inclusive counting includes both the current day and the target anchor day, so two days before is `tertium` (3rd).",
        "Uses modern Gregorian month lengths for Kalendae countdowns rather than historical intercalary rules.",
        "Source: [dCode Latin Date](https://www.dcode.fr/date-latin).",
      ],
      examples: [
        {
          in: "2024-03-15",
          out: "2024-03-15 = Idibus Martiis\n（Martius，罗马历包含计数）",
          desc: "March 15 is the Ides of March (caveat note remains Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "2024-03-31",
          out: "2024-03-31 = Pridie Kalendas Apriles\n（Martius，罗马历包含计数）",
          desc: "March 31 is the eve of the April Kalends.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Latin date", "Date en Latin", "Roman calendar date", "Kalends Nones Ides", "Ides of March", "拉丁语日期"],
    },
  },
  "d3-timedilation": {
    zh: {
      what: "相对论时间膨胀（Dilatation du Temps）根据狭义相对论洛伦兹因子计算高速运动参考系与静止参考系之间的时间比例关系。",
      principle: "当输入速度比 $\\beta = v/c$（`mode=beta`）或绝对速度 $v$（`mode=velocity`，单位 $\\text{m/s}$，按真空光速 $c = 299792458\\text{ m/s}$ 换算为 $\\beta$）满足 $0 \\le \\beta < 1$ 时，计算洛伦兹因子 $\\gamma = (1 - \\beta^2)^{-1/2}$。运动系固有时经过 $1$ 年时，外部静止参考系经过 $\\gamma$ 年；若 $\\beta \\ge 1$ 或输入为负则报错。",
      usage: "参数 `mode` 可选 `beta`（默认，输入 $\\beta = v/c$）或 `velocity`（输入速度 $\\text{m/s}$）；参数 `value` 若非空优先于主输入（默认占位 `0.8`）。\n\n```text\n0.8\n```",
      tips: [
        "当 $\\beta$ 非常接近 $1$（如 `0.9999999999999999`）时，IEEE 754 双精度浮点数可能因舍入使 $1 - \\beta^2$ 下溢为零或失真。",
        "仅考虑惯性系狭义相对论速度膨胀，不包含广义相对论引力场时间膨胀。",
        "来源：[dCode Dilatation du Temps](https://www.dcode.fr/dilatation-temps)。",
      ],
      formulas: [
        { tex: "\\gamma = \\frac{1}{\\sqrt{1 - \\beta^2}},\\qquad \\beta = \\frac{v}{c},\\quad c = 299792458\\,\\mathrm{m/s}", caption: "狭义相对论洛伦兹因子与外部参考系时间换算" },
      ],
      examples: [
        {
          in: "0.8",
          param: "mode=beta",
          out: "β = v/c = 0.8\nγ = 1.666666667\n固有时 1 年 → 外部参考系 1.666667 年",
          desc: "经典的 $0.8c$ 速度对应 $3\\text{-}4\\text{-}5$ 直角三角形，精确洛伦兹因子为 $5/3$。",
          run: { dir: "run", params: { value: "", mode: "beta" }, match: "exact" },
        },
      ],
      aka: ["Time dilation", "Dilatation du Temps", "时间膨胀", "洛伦兹因子", "狭义相对论计算", "Lorentz factor"],
    },
    en: {
      what: "Relativistic time dilation computes the special-relativity Lorentz factor $\\gamma$ relating proper time in a moving frame to coordinate time in a stationary frame.",
      principle: "Converts input velocity $v$ in $\\text{m/s}$ via $c = 299792458\\text{ m/s}$ when `mode=velocity`, or takes $\\beta = v/c$ directly when `mode=beta`. Requiring $0 \\le \\beta < 1$, evaluates $\\gamma = 1/\\sqrt{1-\\beta^2}$ and reports $\\gamma$ years of coordinate time per year of proper time.",
      usage: "Parameters: `mode` (`beta` default, or `velocity` in m/s) and optional `value` (overrides primary input when non-empty).\n\n```text\n0.8\n```",
      tips: [
        "Values with $\\beta \\ge 1$ or $\\beta < 0$ are rejected; extreme values near $1 - 10^{-16}$ suffer IEEE-754 precision loss.",
        "Models special-relativistic kinematic dilation only (no gravitational potential term).",
        "Source: [dCode Time Dilation](https://www.dcode.fr/dilatation-temps).",
      ],
      formulas: [
        { tex: "\\gamma = \\frac{1}{\\sqrt{1 - \\beta^2}},\\qquad \\beta = \\frac{v}{c},\\quad c = 299792458\\,\\mathrm{m/s}", caption: "Lorentz factor in special relativity" },
      ],
      examples: [
        {
          in: "0.8",
          param: "mode=beta",
          out: "β = v/c = 0.8\nγ = 1.666666667\n固有时 1 年 → 外部参考系 1.666667 年",
          desc: "At 0.8c, the exact Lorentz factor is 5/3 (labels remain Chinese).",
          run: { dir: "run", params: { value: "", mode: "beta" }, match: "exact" },
        },
      ],
      aka: ["Time dilation", "Dilatation du Temps", "Lorentz factor", "special relativity", "gamma factor", "时间膨胀"],
    },
  },
  "d3-ami": {
    zh: {
      what: "AMI（Alternate Mark Inversion，交替传号反转码）是电信线路与 DS1/E1 载波广泛采用的三电平基带线路编码，通过正负交替脉冲消除直流分量。",
      principle: "编码 `dir=encode` 剥离非 `0/1` 字符后逐位映射：比特 `0` 输出零电平 `0`；比特 `1` 交替输出 `+` 与 `-`（首 `1` 固定为 `+`，用空格分隔）。解码 `dir=decode` 解析空白或逗号分隔的符号序列，将 `0` 还原为 `0`，将 `+`/`-`/`+1`/`-1`/`1` 全部还原为 `1`，遇到其他记号报错。",
      usage: "参数 `dir` 可选 `encode`（位串→电平，默认）或 `decode`（电平→位串）。\n\n```text\n1011001\n```",
      tips: [
        "解码端刻意不强制检查连续非零脉冲的极性是否严格交替，也不执行 B8ZS/HDB3 零替换扰码或时钟恢复。",
        "编码时非 `0/1` 字符（如空格）会被自动忽略；全非 `0/1` 输入会报错。",
        "来源：[dCode Code AMI](https://www.dcode.fr/code-ami)。",
      ],
      examples: [
        {
          in: "1011001",
          param: "dir=encode",
          out: "+ 0 - + 0 0 -",
          desc: "比特 `1` 按 `+`, `-`, `+`, `-` 交替，比特 `0` 保持 `0`。",
          run: { dir: "run", params: { dir: "encode" }, match: "exact" },
        },
        {
          in: "+ 0 - + 0 0 -",
          param: "dir=decode",
          out: "1011001",
          desc: "将三电平序列还原为原始二进制位串。",
          run: { dir: "run", params: { dir: "decode" }, match: "exact" },
        },
      ],
      aka: ["AMI encoding", "Alternate Mark Inversion", "AMI交替反转码", "三电平线路码", "bipolar encoding", "双极性归零码"],
    },
    en: {
      what: "AMI (Alternate Mark Inversion) is a three-level telecommunication line code used on DS1/E1 carriers to eliminate DC bias by alternating the polarity of consecutive `1` bits.",
      principle: "`dir=encode` strips non-`0/1` characters, maps `0` to `0`, and alternates `1` between `+` and `-` starting with `+` (space-separated). `dir=decode` splits tokens on whitespace/commas, maps `0` to `0`, and maps `+`, `-`, `+1`, `-1`, `1` to `1`.",
      usage: "Parameter `dir` chooses `encode` (default) or `decode`.\n\n```text\n1011001\n```",
      tips: [
        "Decoding does not reject polarity violations or decode B8ZS/HDB3 zero-substitution sequences.",
        "Non-binary characters are ignored when encoding; unknown level tokens fail during decoding.",
        "Source: [dCode AMI Code](https://www.dcode.fr/code-ami).",
      ],
      examples: [
        {
          in: "1011001",
          param: "dir=encode",
          out: "+ 0 - + 0 0 -",
          desc: "Encodes 1 bits as alternating + and - marks.",
          run: { dir: "run", params: { dir: "encode" }, match: "exact" },
        },
        {
          in: "+ 0 - + 0 0 -",
          param: "dir=decode",
          out: "1011001",
          desc: "Decodes line levels back to binary.",
          run: { dir: "run", params: { dir: "decode" }, match: "exact" },
        },
      ],
      aka: ["AMI code", "Alternate Mark Inversion", "bipolar line code", "DS1 line coding", "三电平线路码", "AMI交替反转码"],
    },
  },
  "d3-midi": {
    zh: {
      what: "MIDI 音符 / MIDI 文件提取工具在音名（支持英美字母记谱及法语唱名 solfège）、MIDI 编号（`0..127`）与十二平均律频率（Hz）之间互转，并内置标准 MIDI 二进制文件（SMF）解析器。",
      principle: "音高换算以中央 C `C4 = 60` 与标准音 `A4 = 69 = 440 Hz` 为基准，按十二平均律公式 $f(m) = 440 \\cdot 2^{(m-69)/12}$ 计算频率；支持升降号 `#/b/♯/♭` 及 `do/ré/re/mi/fa/sol/la/si/ut`。`mode=file` 读取十六进制或 Base64 编码的 SMF 字节流，解析 `MThd` 头、`MTrk` 音轨、可变长度时间差（VLQ）、Running Status、Note On/Off 事件及 Tempo 元事件（`0xFF 0x51`），输出各音符的秒级时刻与时值（不支持 SMPTE 帧率时间基准，最多 64 轨 / 10 万音符）。",
      usage: "参数 `mode` 可选 `note`（音名→MIDI/频率，默认）、`midi`（MIDI号→音名/频率）、`freq`（同 `midi`）、`file`（十六进制或 Base64 格式 MIDI 文件提取）。\n\n```text\nA4\n```",
      tips: [
        "MIDI 编号有效范围为整数 `0..127`（对应 `C-1` 至 `G9`），`file` 模式截断显示每轨前 500 个音符以防页面卡顿。",
        "仅支持英语/法语传统音名与十二平均律换算，未覆盖德国 `H` 记谱、印度 svara、日本工尺等体系。",
        "来源：[dCode Notes MIDI](https://www.dcode.fr/notes-midi) 与 [Notes de Musique](https://www.dcode.fr/notes-musique)。",
      ],
      formulas: [
        { tex: "f(m) = 440 \\cdot 2^{(m - 69)/12},\\qquad m = 12(\\text{octave} + 1) + \\text{pc}", caption: "十二平均律（A4=69=440Hz）MIDI 编号与频率关系" },
      ],
      examples: [
        {
          in: "A4",
          param: "mode=note",
          out: "A4 = MIDI 69 = A4 = 440.000 Hz",
          desc: "音名转 MIDI 编号与基准频率。",
          run: { dir: "run", params: { mode: "note" }, match: "exact" },
        },
        {
          in: "60",
          param: "mode=midi",
          out: "MIDI 60 = C4 = 261.626 Hz",
          desc: "MIDI 编号 60 对应中央 C4。",
          run: { dir: "run", params: { mode: "midi" }, match: "exact" },
        },
      ],
      aka: ["MIDI notes", "Notes MIDI", "MIDI音符频率", "MIDI文件解析", "SMF parser", "音名转MIDI"],
    },
    en: {
      what: "MIDI note & file extractor converts between pitch names (English or French solfège), MIDI note numbers (`0..127`), and equal-temperament frequencies (Hz), and parses Standard MIDI Files (SMF).",
      principle: "Anchors `C4 = 60` and `A4 = 69 = 440 Hz` via $f(m) = 440 \\cdot 2^{(m-69)/12}$, accepting `#/b/♯/♭` and `do/ré/mi/fa/sol/la/si/ut`. In `mode=file`, decodes hex or Base64 SMF streams: parses `MThd`, `MTrk`, VLQ delta times, running status, Note On/Off pairs, and tempo meta-events (`0xFF 0x51`), computing note start/duration in seconds (SMPTE timing unsupported; max 64 tracks / 100k notes).",
      usage: "Parameter `mode` selects `note` (default), `midi`, `freq`, or `file` (hex or Base64 MIDI bytes).\n\n```text\nA4\n```",
      tips: [
        "MIDI note numbers must be integers in `0..127` (`C-1` to `G9`); `file` mode displays up to 500 notes per track.",
        "Covers English pitch letters and French solfège under 12-TET; German `H` and non-Western pitch systems are not handled.",
        "Sources: [dCode MIDI Notes](https://www.dcode.fr/notes-midi) & [Musical Notes](https://www.dcode.fr/notes-musique).",
      ],
      formulas: [
        { tex: "f(m) = 440 \\cdot 2^{(m - 69)/12},\\qquad m = 12(\\mathrm{octave} + 1) + \\mathrm{pc}", caption: "12-tone equal temperament frequency from MIDI note number m" },
      ],
      examples: [
        {
          in: "A4",
          param: "mode=note",
          out: "A4 = MIDI 69 = A4 = 440.000 Hz",
          desc: "Converts pitch A4 to MIDI 69 and 440 Hz.",
          run: { dir: "run", params: { mode: "note" }, match: "exact" },
        },
        {
          in: "60",
          param: "mode=midi",
          out: "MIDI 60 = C4 = 261.626 Hz",
          desc: "MIDI 60 corresponds to middle C (C4).",
          run: { dir: "run", params: { mode: "midi" }, match: "exact" },
        },
      ],
      aka: ["MIDI note converter", "Notes MIDI", "SMF parser", "pitch to frequency", "solfege MIDI", "MIDI音符提取"],
    },
  },
  "d3-chartype": {
    zh: {
      what: "字符类型 / 特殊字符分析器逐一识别输入文本中每个字符的 Unicode 码位（`U+XXXX`）、字符类别（大写/小写/数字/空白/标点/符号/组合符/控制符）与所属文字系统（Script），便于快速揪出隐写零宽字符、同形字混排或异常控制符。",
      principle: "按 Unicode 码位拆分为字符数组：`type` 模式去重后逐个输出码位、Unicode 属性类（`\\p{Lu}`, `\\p{Ll}`, `\\p{Nd}`, `\\s`, `\\p{M}`, `\\p{P}`, `\\p{S}`, `\\p{C}`）与码段区间判定（`Latin`, `Greek`, `Cyrillic`, `Hebrew`, `Arabic`, `Devanagari`, `Thai`, `CJK/Kana`, `Hangul`, `Other`）；`count` 按类别汇总数量降序输出；`special` 仅提取非字母数字非空白字符。",
      usage: "参数 `mode` 可选 `type`（逐字符去重详情，默认）、`count`（按类汇总计数）、`special`（仅列特殊字符）。\n\n```text\nAé9!\n```",
      tips: [
        "当文本疑似混入西里尔或希腊字母同形字（homoglyph）时，`type` 模式会直接暴露 `Cyrillic`/`Greek` 文字系统与码位。",
        "`type` 模式对唯一字符数设上限 500 个，超限会提示缩小输入；`count` 模式无此限制。",
        "来源：[dCode Type de Caractères](https://www.dcode.fr/type-caracteres) 与 [Caractères Spéciaux](https://www.dcode.fr/caracteres-speciaux)。",
      ],
      examples: [
        {
          in: "Aé9!",
          param: "mode=type",
          out: "A  U+0041  大写字母  Latin\né  U+00E9  小写字母  Latin\n9  U+0039  数字  Latin\n!  U+0021  标点  Latin",
          desc: "列出每个唯一字符的码位、分类与文字系统。",
          run: { dir: "run", params: { mode: "type" }, match: "exact" },
        },
        {
          in: "Aé9!",
          param: "mode=count",
          out: "总字符 4：\n大写字母: 1\n小写字母: 1\n数字: 1\n标点: 1",
          desc: "按字符类别汇总出现次数。",
          run: { dir: "run", params: { mode: "count" }, match: "exact" },
        },
      ],
      aka: ["Character type", "Type de Caractères", "特殊字符检测", "Unicode文字系统", "码位分类", "unicode inspector"],
    },
    en: {
      what: "Character type & special-character inspector reports each unique character's Unicode code point (`U+XXXX`), general category (uppercase, lowercase, digit, whitespace, combining mark, punctuation, symbol, control), and script block.",
      principle: "Splits by code point: `type` deduplicates (capped at 500 unique characters) and prints code point, Unicode property class (`\\p{Lu}`, `\\p{Ll}`, `\\p{Nd}`, `\\p{M}`, `\\p{P}`, `\\p{S}`, `\\p{C}`), and script (`Latin`, `Greek`, `Cyrillic`, `CJK/Kana`, etc.); `count` aggregates counts by class; `special` filters non-alphanumeric non-whitespace characters.",
      usage: "Parameter `mode` selects `type` (default), `count`, or `special`.\n\n```text\nAé9!\n```",
      tips: [
        "Ideal for spotting hidden Cyrillic/Greek homoglyphs or zero-width control characters (`\\p{C}`).",
        "`type` limits unique characters to 500; use `count` for larger inputs.",
        "Sources: [dCode Character Type](https://www.dcode.fr/type-caracteres) & [Special Characters](https://www.dcode.fr/caracteres-speciaux).",
      ],
      examples: [
        {
          in: "Aé9!",
          param: "mode=type",
          out: "A  U+0041  大写字母  Latin\né  U+00E9  小写字母  Latin\n9  U+0039  数字  Latin\n!  U+0021  标点  Latin",
          desc: "Displays code point, category, and script per character (labels remain Chinese).",
          run: { dir: "run", params: { mode: "type" }, match: "exact" },
        },
        {
          in: "Aé9!",
          param: "mode=count",
          out: "总字符 4：\n大写字母: 1\n小写字母: 1\n数字: 1\n标点: 1",
          desc: "Counts occurrences per character category.",
          run: { dir: "run", params: { mode: "count" }, match: "exact" },
        },
      ],
      aka: ["Character type", "Type de Caractères", "special character finder", "Unicode script inspector", "code point classifier", "字符类型分析"],
    },
  },
  "d3-readability": {
    zh: {
      what: "可读性评分（Score de Lisibilité）一次性计算六种经典英语/法语文本可读性指数：Flesch Reading Ease（英/法系数切换）、Flesch-Kincaid Grade、Gunning Fog、SMOG、ARI 与 Coleman-Liau。",
      principle: "提取 `[A-Za-zÀ-ÿ]+` 单词数 $W$、以 `[.!?。！？]+` 计句数 $S$（至少为 1）、字母数与复杂词数（$\\ge 3$ 音节）。**音节数通过启发式正则估算**（长度 $\\le 3$ 计 1 音节，剥离词尾哑音 `e/es/ed` 后统计元音簇 `[aeiouyà-ÿ]{1,3}`），未加载词典音节库。Flesch 在 `lang=en` 用 $206.835 - 1.015(W/S) - 84.6(\\text{Syl}/W)$，在 `lang=fr` 切换为 Kandel-Moles 系数 $207 - 1.015(W/S) - 73.6(\\text{Syl}/W)$。",
      usage: "参数 `lang` 可选 `en`（英语，默认）或 `fr`（法语）。输入含标点的英文或法文段落。\n\n```text\nThe cat sat on the mat. It was a sunny day.\n```",
      tips: [
        "因音节数采用纯规则启发式估计，专有名词、缩写词或法语连音词可能存在误差，适合同一语言下的相对比较。",
        "如果输入不含任何 `[A-Za-zÀ-ÿ]` 单词会报错；超短文本（如 1 句简单词）算出负年级分值属于各经验回归公式的正常边界表现。",
        "来源：[dCode Score de Lisibilité](https://www.dcode.fr/score-lisibilite)。",
      ],
      formulas: [
        { tex: "\\mathrm{FRE}_{\\mathrm{en}} = 206.835 - 1.015\\frac{W}{S} - 84.6\\frac{\\mathrm{Syl}}{W}", caption: "Flesch 英语可读性指数（法语系数为 207 与 73.6）" },
        { tex: "\\mathrm{FK} = 0.39\\frac{W}{S} + 11.8\\frac{\\mathrm{Syl}}{W} - 15.59", caption: "Flesch-Kincaid 年级水平公式" },
      ],
      examples: [
        {
          in: "The cat sat on the mat. It was a sunny day.",
          param: "lang=en",
          out: "单词 11，句子 2，音节 12，复杂词 0（≥3 音节）\nFlesch Reading Ease（英）= 108.96\nFlesch-Kincaid Grade = -0.57\nGunning Fog = 2.20\nSMOG = 3.13\nARI = -5.41\nColeman-Liau = -4.61\n（音节为规则启发式，专名/缩写会偏差；用于相对比较）",
          desc: "简短儿童句子的各项可读性指标。",
          run: { dir: "run", params: { lang: "en" }, match: "exact" },
        },
      ],
      aka: ["Readability score", "Score de Lisibilité", "Flesch Reading Ease", "Flesch-Kincaid", "可读性评分", "Gunning Fog SMOG"],
    },
    en: {
      what: "Readability score computes six standard English/French readability indices: Flesch Reading Ease (EN/FR), Flesch-Kincaid Grade, Gunning Fog, SMOG, ARI, and Coleman-Liau.",
      principle: "Counts words $W$ (`[A-Za-zÀ-ÿ]+`), sentences $S$ (at least 1, split on `[.!?。！？]+`), letters, and complex words ($\\ge 3$ syllables). **Syllables are estimated heuristically** (length $\\le 3 \\Rightarrow 1$, stripping silent suffixes, counting `[aeiouyà-ÿ]{1,3}` groups) without a pronunciation dictionary. Flesch switches constants between `en` ($206.835, 84.6$) and `fr` ($207, 73.6$).",
      usage: "Parameter `lang` chooses `en` (default) or `fr`. Enter punctuated English or French text.\n\n```text\nThe cat sat on the mat. It was a sunny day.\n```",
      tips: [
        "Heuristic syllable counting can drift on proper nouns and acronyms; treat indices as relative measures.",
        "Very short simple sentences can yield negative grade levels on regression formulas.",
        "Source: [dCode Readability Score](https://www.dcode.fr/score-lisibilite).",
      ],
      formulas: [
        { tex: "\\mathrm{FRE}_{\\mathrm{en}} = 206.835 - 1.015\\frac{W}{S} - 84.6\\frac{\\mathrm{Syl}}{W}", caption: "Flesch Reading Ease formula for English (207 and 73.6 for French)" },
        { tex: "\\mathrm{FK} = 0.39\\frac{W}{S} + 11.8\\frac{\\mathrm{Syl}}{W} - 15.59", caption: "Flesch-Kincaid Grade Level formula" },
      ],
      examples: [
        {
          in: "The cat sat on the mat. It was a sunny day.",
          param: "lang=en",
          out: "单词 11，句子 2，音节 12，复杂词 0（≥3 音节）\nFlesch Reading Ease（英）= 108.96\nFlesch-Kincaid Grade = -0.57\nGunning Fog = 2.20\nSMOG = 3.13\nARI = -5.41\nColeman-Liau = -4.61\n（音节为规则启发式，专名/缩写会偏差；用于相对比较）",
          desc: "Evaluates all six readability metrics (headings remain Chinese).",
          run: { dir: "run", params: { lang: "en" }, match: "exact" },
        },
      ],
      aka: ["Readability score", "Score de Lisibilité", "Flesch-Kincaid", "Gunning Fog", "Coleman-Liau", "可读性评分"],
    },
  },
  "d3-strings": {
    zh: {
      what: "可打印字符串提取器（Extracteur de Chaines）类似 Unix `strings` 命令，从文本或十六进制字节流中扫描并提取连续的可打印 ASCII 字符串及其十六进制起始偏移。",
      principle: "若 `enc=hex`，先过滤非十六进制字符（要求偶数长度）并按字节解码为单字节序列；否则按输入码元扫描。连续匹配字节值落于可打印 ASCII 区间 `0x20..0x7E` 的片段，达到最短长度 `min`（默认 `4`，限制 `1..100`）即输出 `0x偏移\\t字符串`。",
      usage: "参数 `min`（最短长度，默认 `4`，范围 `1..100`）与 `enc`（`text` 默认，或 `hex` 十六进制字节）。\n\n```text\n0048656c6c6f0043544600\n```",
      tips: [
        "仅扫描单字节 ASCII `0x20..0x7E`（含空格，不含换行 `\\n`/`\\r` 或制表符 `\\t`），不做 UTF-16LE 宽字符或未知编码自动探测。",
        "`hex` 模式会先剥离空格与逗号等非十六进制字符，可直接粘贴带空格分隔的 hex dump。",
        "来源：[dCode Extracteur de Chaînes](https://www.dcode.fr/extracteur-chaines)。",
      ],
      examples: [
        {
          in: "0048656c6c6f0043544600",
          param: "min=3, enc=hex",
          out: "可打印字符串 2 段（≥3）：\n0x0001\tHello\n0x0007\tCTF",
          desc: "从零字节间隔的十六进制字节流提取 `Hello` 与 `CTF`。",
          run: { dir: "run", params: { min: "3", enc: "hex" }, match: "exact" },
        },
      ],
      aka: ["Strings extractor", "Extracteur de Chaines", "可打印字符串提取", "hex strings", "ASCII提取", "binary strings"],
    },
    en: {
      what: "Printable strings extractor mimics Unix `strings`, scanning raw text or hex byte dumps for contiguous printable ASCII (`0x20..0x7E`) runs of length $\\ge N$ along with their hex byte offsets.",
      principle: "When `enc=hex`, strips non-hex characters (requiring even length) and decodes bytes; otherwise inspects character codes directly. Emits every contiguous run in `0x20..0x7E` with length $\\ge \\text{min}$ (default `4`, clamped to `1..100`) formatted as `0x<offset>\\t<string>`.",
      usage: "Parameters: `min` (minimum run length, default `4`, `1..100`) and `enc` (`text` default, or `hex`).\n\n```text\n0048656c6c6f0043544600\n```",
      tips: [
        "Scans single-byte ASCII `0x20..0x7E` only (excluding `\\n`/`\\t`); UTF-16LE wide strings are not automatically decoded.",
        "Hex mode ignores spaces and separators, so raw hex dumps can be pasted directly.",
        "Source: [dCode String Extractor](https://www.dcode.fr/extracteur-chaines).",
      ],
      examples: [
        {
          in: "0048656c6c6f0043544600",
          param: "min=3, enc=hex",
          out: "可打印字符串 2 段（≥3）：\n0x0001\tHello\n0x0007\tCTF",
          desc: "Extracts Hello and CTF from hex bytes (heading remains Chinese).",
          run: { dir: "run", params: { min: "3", enc: "hex" }, match: "exact" },
        },
      ],
      aka: ["Strings extractor", "Extracteur de Chaines", "Unix strings", "printable ASCII finder", "hex string dump", "可打印字符串提取"],
    },
  },
  "d3-fakeid": {
    zh: {
      what: "虚构身份 / 假名生成（Fausse Identité / Pseudo）使用统一加密随机源生成明确标注为虚构测试用途的姓名、出生日期、街道地址、示例邮箱（`example.fr`/`example.com`）、虚构电话或随机网络昵称。",
      principle: "内置 10 组英语/法语常用名与姓氏、法式城市与街道词表以及形容词/名词昵称词表，利用 `randInt` 随机组合。`identity` 模式每次生成带明确免责声明标题的完整身份卡片（年份 `1960..2004`，月份 `1..12`，日 `1..28`）；`pseudo` 模式拼出 `形容词+名词+3位以内数字` 昵称，单次上限 `20` 条。",
      usage: "参数 `mode`（`identity` 虚构身份，默认；`pseudo` 随机假名）、`lang`（`fr` 默认，或 `en`）、`n`（生成数量 `1..20`，默认 `1`）。无需主输入。\n\n```text\nmode=identity, lang=fr, n=1\n```",
      tips: [
        "所有地址与邮箱均指向保留域名 `example.fr`/`example.com` 且仅用于测试占位，不对应任何真实人物。",
        "由于输出内容由 CSPRNG 随机抽取，仅顶部声明行固定，具体姓名与字段每次运行均不同。",
        "来源：[dCode Fausse Identité](https://www.dcode.fr/generateur-fausse-identite) 与 [Générateur de Pseudo](https://www.dcode.fr/generateur-pseudo)。",
      ],
      examples: [
        {
          in: "",
          param: "mode=identity, lang=fr, n=1",
          out: "（虚构数据，仅用于演示/测试，非真实身份）",
          desc: "生成带显式测试声明的法语虚构身份卡片（用 `contains` 校验固定声明头）。",
          run: { dir: "run", params: { mode: "identity", lang: "fr", n: "1" }, match: "contains" },
        },
      ],
      aka: ["Fake identity", "Fausse Identité", "Pseudonym generator", "虚构身份生成", "随机假名", "test persona"],
    },
    en: {
      what: "Fake identity & pseudonym generator uses the CSPRNG to assemble clearly labeled dummy profiles (name, birthdate, street address, `example.fr`/`example.com` email, phone) or random nicknames for software testing.",
      principle: "Draws from small built-in English/French name, city, street, adjective, and noun pools via `randInt`. `identity` emits up to 20 profiles (birth years `1960..2004`, days `1..28`, `example.*` domains) prefixed with a fixed disclaimer header; `pseudo` combines `adj + noun + 0..999`.",
      usage: "Parameters: `mode` (`identity` default, or `pseudo`), `lang` (`fr` default, or `en`), and `n` (`1..20`, default `1`).\n\n```text\nmode=identity, lang=fr, n=1\n```",
      tips: [
        "All outputs are synthetic dummy data using reserved `example.*` domains and are not real personal records.",
        "Profile fields are randomized on every execution, while the disclaimer header is constant.",
        "Sources: [dCode Fake Identity](https://www.dcode.fr/generateur-fausse-identite) & [Pseudo Generator](https://www.dcode.fr/generateur-pseudo).",
      ],
      examples: [
        {
          in: "",
          param: "mode=identity, lang=fr, n=1",
          out: "（虚构数据，仅用于演示/测试，非真实身份）",
          desc: "Verifies the fixed non-real-identity disclaimer header (output labels are Chinese).",
          run: { dir: "run", params: { mode: "identity", lang: "fr", n: "1" }, match: "contains" },
        },
      ],
      aka: ["Fake identity generator", "Fausse Identité", "Pseudonym generator", "dummy profile", "mock user data", "虚构身份生成"],
    },
  },
  "d3-passvariants": {
    zh: {
      what: "密码变体生成（Variations de Mot de Passe）根据给定基础密码生成大小写变化、整串反转、Leet 字符替换以及末尾追加数字/年份/常见符号的候选用词典，用于口令审计与 CTF 弱口令字典构造。",
      principle: "对 1..64 字符的基础词构建去重集合：依次加入原词、全小写、全大写、首字母大写、倒序串、`LEET_MAP`（`a→@`, `e→3`, `i→1`, `o→0`, `s→$`, `t→7`, `l→1`, `g→9`, `b→8`）整词替换及首字母大写 Leet 版，随后追加 `0..9`、`2020..2026` 与常见符号 `!@#$?*_ -`。按不超过 80 字符过滤并截断至参数 `max`（默认 `300`，上限 `500`）。",
      usage: "参数 `max` 控制最多输出变体条数（默认 `300`，上限 `500`）。输入 1..64 字符的基础词。\n\n```text\nctf\n```",
      tips: [
        "与 `d4-pass-variants` 的差异：本工具会生成倒序、追加 `2020..2026` 年份及 `a→@`/`s→$` 等全词 Leet 替换，而 `d4-pass-variants` 则偏重单字符逐位替换及前缀数字组合。",
        "由于输出受 `max`（上限 500）截断，仅覆盖常见启发式规则，并非穷举所有字符替换组合。",
        "来源：[dCode Variations de Mot de Passe](https://www.dcode.fr/variation-mot-passe)。",
      ],
      examples: [
        {
          in: "ctf",
          param: "max=10",
          out: "基础「ctf」变体 10 个（截断到 10）：\nctf\nCTF\nCtf\nftc\nc7f\nC7f\nctf0\nctf1\nctf2\nctf3",
          desc: "生成前 10 个包含大小写、反转、Leet 与数字后缀的变体。",
          run: { dir: "run", params: { max: "10" }, match: "exact" },
        },
      ],
      aka: ["Password variations", "Variations de Mot de Passe", "密码变体生成", "弱口令字典", "Leet密码变体", "wordlist mutator"],
    },
    en: {
      what: "Password variants generator expands a base word into common mutations—case shifts, reversal, Leet substitutions, and appended digits, years (`2020..2026`), or symbols—for dictionary testing.",
      principle: "Requires a 1..64 char base string. Builds a deduplicated `Set` containing original, lowercase, uppercase, capitalized, reversed, full `LEET_MAP` (`a→@`, `e→3`, `i→1`, `o→0`, `s→$`, `t→7`, `l→1`, `g→9`, `b→8`), and suffixes `0..9`, `2020..2026`, `!@#$?*_-`, filtering length $\\le 80$ and capping at `max` (default `300`, max `500`).",
      usage: "Parameter `max` caps output count (default `300`, max `500`). Enter a 1..64 character base word.\n\n```text\nctf\n```",
      tips: [
        "Differs from `d4-pass-variants`, which mutates single-character positions and prepends digits instead of appending `2020..2026` or reversing.",
        "Outputs are heuristic and truncated at `max`, not exhaustive.",
        "Source: [dCode Password Variations](https://www.dcode.fr/variation-mot-passe).",
      ],
      examples: [
        {
          in: "ctf",
          param: "max=10",
          out: "基础「ctf」变体 10 个（截断到 10）：\nctf\nCTF\nCtf\nftc\nc7f\nC7f\nctf0\nctf1\nctf2\nctf3",
          desc: "Produces the first 10 password variants (header remains Chinese).",
          run: { dir: "run", params: { max: "10" }, match: "exact" },
        },
      ],
      aka: ["Password variations", "Variations de Mot de Passe", "password mutator", "leet wordlist", "dictionary rules", "密码变体生成"],
    },
  },
  "d3-homoglyph": {
    zh: {
      what: "同形异义字生成（Homoglyphes / Homographes）将拉丁字母替换为外观极度相似的西里尔（Cyrillic）Unicode 字母（如 `a→а`、`e→е`、`o→о`、`d→ԁ`），常用于演示 IDN 钓鱼域名混淆与文本指纹绕过。",
      principle: "内置 29 项 `HOMOGLYPH` 1 对 1 双向映射表（覆盖 `a,c,e,o,p,x,y,i,j,s,h,d,q,w` 等小写与 `A,B,C,E,H,I,J,K,M,O,P,S,T,X,Y` 大写）。`dir=encode` 逐字符查表替换为西里尔字符，其余字符保留；`dir=decode` 用逆表精确还原。请注意这只是常见双射子集，而非完整 Unicode UTS #39 confusables 列表。",
      usage: "参数 `dir` 可选 `encode`（拉丁→同形字，默认）或 `decode`（同形字→拉丁）。输入非空文本。\n\n```text\nadmin\n```",
      tips: [
        "本表所有目标字符与源字符均不碰撞，因而在该 29 字母子集内可严格无损往返；注意 `d3-homoglyph` 与 `d4-homoglyph` 在 `d/q/w` 与 `l` 的映射覆盖上略有不同。",
        "人眼几乎无法分辨 `admin` 与 `аԁmіn`，但二者的 UTF-8 字节与码位完全不同；可用 `d3-chartype` 一键识破。",
        "来源：[dCode Homoglyphes](https://www.dcode.fr/generateur-homoglyphes-homographes)。",
      ],
      examples: [
        {
          in: "admin",
          param: "dir=encode",
          out: "аԁmіn",
          desc: "将 `a`, `d`, `i` 替换为西里尔同形字符（`m`, `n` 保留）。",
          run: { dir: "run", params: { dir: "encode" }, match: "exact" },
        },
        {
          in: "аԁmіn",
          param: "dir=decode",
          out: "admin",
          desc: "利用逆映射表还原纯拉丁 ASCII 字符串。",
          run: { dir: "run", params: { dir: "decode" }, match: "exact" },
        },
      ],
      aka: ["Homoglyphs", "Homographes", "同形异义字", "同形字混淆", "IDN钓鱼字形", "Cyrillic lookalikes"],
    },
    en: {
      what: "Homoglyph generator replaces Latin letters with visually similar Cyrillic Unicode characters (`a→а`, `e→е`, `o→о`, `d→ԁ`) to demonstrate homograph attacks and text-filter evasion.",
      principle: "Uses a 29-character bijective `HOMOGLYPH` map (`a,c,e,o,p,x,y,i,j,s,h,d,q,w` and `A,B,C,E,H,I,J,K,M,O,P,S,T,X,Y`). `dir=encode` substitutes mapped Latin letters with Cyrillic counterparts; `dir=decode` applies the exact inverse map. Not the full Unicode UTS #39 confusables table.",
      usage: "Parameter `dir` chooses `encode` (default) or `decode`.\n\n```text\nadmin\n```",
      tips: [
        "Every substitution in this 29-letter map is 1-to-1 and cleanly reversible; note `d4-homoglyph` covers `l` instead of `d/q/w`.",
        "Use `d3-chartype` to inspect mixed Latin/Cyrillic scripts in suspicious strings.",
        "Source: [dCode Homoglyphs](https://www.dcode.fr/generateur-homoglyphes-homographes).",
      ],
      examples: [
        {
          in: "admin",
          param: "dir=encode",
          out: "аԁmіn",
          desc: "Substitutes a, d, and i with Cyrillic lookalikes.",
          run: { dir: "run", params: { dir: "encode" }, match: "exact" },
        },
        {
          in: "аԁmіn",
          param: "dir=decode",
          out: "admin",
          desc: "Restores pure ASCII admin.",
          run: { dir: "run", params: { dir: "decode" }, match: "exact" },
        },
      ],
      aka: ["Homoglyphs", "Homographes", "homograph spoofing", "Cyrillic confusables", "lookalike text", "同形异义字"],
    },
  },
  "d3-maze": {
    zh: {
      what: "迷宫生成（Générateur de Labyrinthe）使用随机深度优先搜索（Randomized DFS / Recursive Backtracker）生成任意宽高的完美迷宫（Perfect Maze），即任意两点间恰有唯一简单路径的无环迷宫。",
      principle: "给定格数宽 $w$ 与高 $h$（各限制在整数 $2..30$），构造 $(2h+1) \\times (2w+1)$ 的 ASCII 字符网格（`#` 为墙，空格为通路）。从 `(0,0)` 出发通过显式栈随机探索未访问四邻域并打通墙体，最后在左上 `(1,0)` 与右下 `(H-2, W-1)` 开口作为出入口。",
      usage: "参数 `w`（宽，默认 `10`，也可用主输入传递）与 `h`（高，默认 `10`），范围均需为整数 `2..30`。\n\n```text\nw=3, h=3\n```",
      tips: [
        "因为每次打通分支均由 CSPRNG 随机选择，相同尺寸每次运行生成的迷宫拓扑不同；仅首行尺寸标题确定。",
        "生成的迷宫不含环路且全连通，是标准的树形迷宫（生成树有 $wh - 1$ 条内部通道）。",
        "来源：[dCode Générateur de Labyrinthe](https://www.dcode.fr/generateur-labyrinthe)。",
      ],
      formulas: [
        { tex: "W = 2w + 1,\\qquad H = 2h + 1,\\qquad |E| = wh - 1", caption: "ASCII 网格尺寸与 w×h 完美迷宫生成树边数" },
      ],
      examples: [
        {
          in: "",
          param: "w=3, h=3",
          out: "3×3 perfect maze：",
          desc: "生成 $(2\\times 3+1)\\times(2\\times 3+1)=7\\times 7$ ASCII 迷宫（拓扑随机，使用 `contains` 校验标题行）。",
          run: { dir: "run", params: { w: "3", h: "3" }, match: "contains" },
        },
      ],
      aka: ["Maze generator", "Générateur de Labyrinthe", "迷宫生成", "ASCII迷宫", "DFS迷宫", "perfect maze"],
    },
    en: {
      what: "Maze generator builds a randomized ASCII perfect maze (a spanning-tree maze with a unique path between every pair of cells) using iterative Depth-First Search.",
      principle: "For grid dimensions $w \\times h$ ($2 \\le w, h \\le 30$), initializes a $(2h+1) \\times (2w+1)$ `#` grid, carves passages from `(0,0)` via an explicit stack and random unvisited neighbor selection (`randInt`), and opens top-left `(1,0)` and bottom-right `(2h-1, 2w)` portals.",
      usage: "Parameters: `w` (width, default `10` or primary input) and `h` (height, default `10`), integers `2..30`.\n\n```text\nw=3, h=3\n```",
      tips: [
        "Maze layout is CSPRNG-randomized per run; only the dimension header line is fixed.",
        "Every $w \\times h$ perfect maze is acyclic and has exactly $wh - 1$ carved internal edges.",
        "Source: [dCode Maze Generator](https://www.dcode.fr/generateur-labyrinthe).",
      ],
      formulas: [
        { tex: "W = 2w + 1,\\qquad H = 2h + 1,\\qquad |E| = wh - 1", caption: "ASCII grid dimensions and spanning-tree edges for a w×h perfect maze" },
      ],
      examples: [
        {
          in: "",
          param: "w=3, h=3",
          out: "3×3 perfect maze：",
          desc: "Verifies the 3×3 maze header (cell layout is randomized on each call).",
          run: { dir: "run", params: { w: "3", h: "3" }, match: "contains" },
        },
      ],
      aka: ["Maze generator", "Générateur de Labyrinthe", "ASCII maze", "DFS maze", "perfect maze", "迷宫生成"],
    },
  },
  "d3-portmanteau": {
    zh: {
      what: "混成词生成（Générateur de Mot-Valise）将两个单词在共同字母或公共子串处拼接融合（例如 `smoke + fog → smog`、`breakfast + lunch → brunch`），生成所有符合交叉重叠条件的混成词候选。",
      principle: "读取用 `+` 或逗号分隔的两个纯拉丁词 `a`、`b`（转小写，匹配 `[a-zà-ÿ]+`）。从最长到最短枚举 `a` 的所有非空子串 `sub`：只要 `b` 中出现 `sub`，即构造拼接词 `a.slice(0, i) + sub + b.slice(j + len)`，保留长度 $\\ge 3$ 且不等于原词 `a` 或 `b` 的所有去重候选并按字母序输出。",
      usage: "无参数。用 `+` 或 `,` 连接两个纯字母单词（如 `smoke+fog`）。\n\n```text\nsmoke+fog\n```",
      tips: [
        "本工具是纯结构重叠拼接（非对称：取 `a` 前缀接 `b` 后缀），不会过滤出词典真实词汇；若想尝试 `b` 在前、`a` 在后，可交换两词顺序再运行一次。",
        "遇到 `b` 中存在多次同一公共子串时，`b.indexOf(sub)` 仅取首次出现位置拼接。",
        "来源：[dCode Mot-Valise](https://www.dcode.fr/generateur-mot-valise)。",
      ],
      examples: [
        {
          in: "smoke+fog",
          out: "「smoke」+「fog」候选 1 个：\nsmog",
          desc: "在公共字母 `o` 处将 `smoke` 前缀与 `fog` 后缀融合成 `smog`。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Portmanteau generator", "Mot-Valise", "混成词生成", "拼合词", "词干融合", "word blend"],
    },
    en: {
      what: "Portmanteau generator blends two words across shared substrings (`smoke + fog → smog`) by joining the prefix of the first word with the suffix of the second at every matching overlap.",
      principle: "Parses two lowercase `[a-zà-ÿ]+` words separated by `+` or `,`. For each substring `sub` of `a` (from longest to length 1) found at index `j = b.indexOf(sub)`, forms `a.slice(0, i) + sub + b.slice(j + len)`, keeping unique candidates of length $\\ge 3$ distinct from `a` and `b`, sorted alphabetically.",
      usage: "No parameters. Enter two alphabetic words separated by `+` or `,`.\n\n```text\nsmoke+fog\n```",
      tips: [
        "Blending is ordered (`a` prefix + `b` suffix); swap the two words to inspect reverse blends.",
        "Candidates are structural blends and are not filtered against a dictionary.",
        "Source: [dCode Portmanteau Generator](https://www.dcode.fr/generateur-mot-valise).",
      ],
      examples: [
        {
          in: "smoke+fog",
          out: "「smoke」+「fog」候选 1 个：\nsmog",
          desc: "Blends smoke and fog across the shared o into smog (header remains Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Portmanteau generator", "Mot-Valise", "word blender", "blend words", "portmanteau maker", "混成词生成"],
    },
  },
  "d3-life": {
    zh: {
      what: "生命游戏（Jeu de la Vie）模拟 John Conway 于 1970 年提出的 B3/S23 二维元胞自动机，本入口采用固定死边界（网格之外视作恒死细胞）演化指定代数。",
      principle: "读取矩形网格（`2..100` 行、`2..100` 列，每行须等长），将 `1`/`#`/`O` 识别为活细胞，其余字符为死细胞。每代对每个细胞统计 Moore 8 邻域活细胞数 $N$：活细胞仅当 $N \\in \\{2, 3\\}$ 存活，死细胞仅当 $N = 3$ 诞生，边界外越界格不计入邻居。同步更新 `gens` 代（`0..1000`）后输出 `#`/`.` 盘面。",
      usage: "参数 `gens` 指定迭代代数（默认 `10`，`0..1000`）。输入每行等宽的 `0/1` 或 `./#` 矩阵。\n\n```text\n.#.\n.#.\n.#.\n```",
      tips: [
        "注意与 `d4-life` 的关键区别：本工具采用**固定死边界**（超出边界视为死细胞），而 `d4-life` 采用环形卷绕（Toroidal）边界且默认 `gens=1`。",
        "输入每行必须严格等宽（`2..100`）；3 格竖线闪烁子（Blinker）在 1 代后会变为横线，2 代复原。",
        "来源：[dCode Jeu de la Vie](https://www.dcode.fr/jeu-de-la-vie)。",
      ],
      formulas: [
        { tex: "s'_{r,c} = \\begin{cases} 1, & (s_{r,c}=1 \\land N\\in\\{2,3\\}) \\lor (s_{r,c}=0 \\land N=3) \\\\ 0, & \\text{otherwise} \\end{cases}", caption: "Conway B3/S23 生命游戏状态转移规则" },
      ],
      examples: [
        {
          in: ".#.\n.#.\n.#.",
          param: "gens=1",
          out: "迭代 1 代（3×3）：\n...\n###\n...",
          desc: "经典三格闪烁子（Blinker）经过 1 代后由竖直变为水平。",
          run: { dir: "run", params: { gens: "1" }, match: "exact" },
        },
      ],
      aka: ["Game of Life", "Jeu de la Vie", "Conway生命游戏", "元胞自动机", "B3/S23", "固定边界生命游戏"],
    },
    en: {
      what: "Conway's Game of Life simulates the classic B3/S23 cellular automaton over a finite grid with dead boundary conditions for up to 1000 generations.",
      principle: "Parses an equal-width rectangular grid (`2..100` rows/cols) treating `1`, `#`, or `O` as alive. In each step, counts Moore 8-neighbors $N$ (out-of-bounds cells count as 0): live cells survive iff $N \\in \\{2,3\\}$; dead cells become alive iff $N = 3$. Outputs `#`/`.` after `gens` generations (`0..1000`).",
      usage: "Parameter `gens` sets generation count (default `10`, range `0..1000`). Enter an equal-width `0/1` or `./#` grid.\n\n```text\n.#.\n.#.\n.#.\n```",
      tips: [
        "Unlike `d4-life` (which uses toroidal wrap-around borders and defaults to `gens=1`), this op treats out-of-bounds cells as dead.",
        "Every row must have identical length between 2 and 100.",
        "Source: [dCode Game of Life](https://www.dcode.fr/jeu-de-la-vie).",
      ],
      formulas: [
        { tex: "s'_{r,c} = \\begin{cases} 1, & (s_{r,c}=1 \\land N\\in\\{2,3\\}) \\lor (s_{r,c}=0 \\land N=3) \\\\ 0, & \\text{otherwise} \\end{cases}", caption: "Conway B3/S23 state transition rule" },
      ],
      examples: [
        {
          in: ".#.\n.#.\n.#.",
          param: "gens=1",
          out: "迭代 1 代（3×3）：\n...\n###\n...",
          desc: "Vertical blinker oscillates to horizontal in 1 generation (header remains Chinese).",
          run: { dir: "run", params: { gens: "1" }, match: "exact" },
        },
      ],
      aka: ["Game of Life", "Jeu de la Vie", "Conway automaton", "B3/S23 cellular automaton", "blinker grid", "生命游戏"],
    },
  },
  "d4-acronym": {
    zh: {
      what: "首字母缩写生成（Acronymes）从给定短语自动抽取全大写首字母缩写、每词前 4 字母音节组合（类似法式混合缩写）以及词数统计。",
      principle: "调用 Unicode 单词正则 `wordsOf(t)`（匹配 `[\\p{L}\\p{N}]+(?:['’-][\\p{L}\\p{N}]+)*`）分词后转大写：`initial` 模式仅拼接每词首字符；`all` 模式同时输出首字母缩写、`-` 连接的每词前 4 字母截断组合及词数。",
      usage: "参数 `mode` 可选 `all`（默认，输出完整三项）或 `initial`（仅输出首字母缩写）。仅做正向生成，不反查缩写词典。\n\n```text\nCapture The Flag\n```",
      tips: [
        "带连字符或撇号的复合词（如 `well-known`）会被 `wordsOf` 视作单个词而只取最前面一个首字母。",
        "至少需要包含一个有效字母数字词，纯标点会报错。",
        "来源：[dCode Générateur d'Acronyme](https://www.dcode.fr/generateur-acronyme)。",
      ],
      examples: [
        {
          in: "Capture The Flag",
          param: "mode=all",
          out: "首字母缩写: CTF\n每词前 4 字母: CAPT-THE-FLAG\n单词数: 3",
          desc: "生成首字母缩写 `CTF` 与前 4 字母音节串。",
          run: { dir: "run", params: { mode: "all" }, match: "exact" },
        },
        {
          in: "Capture The Flag",
          param: "mode=initial",
          out: "CTF",
          desc: "仅输出首字母缩写。",
          run: { dir: "run", params: { mode: "initial" }, match: "exact" },
        },
      ],
      aka: ["Acronym generator", "Acronymes", "首字母缩写", "缩写生成", "单词首字母拼串", "initialism generator"],
    },
    en: {
      what: "Acronym generator extracts uppercase initials, 4-letter word prefixes, and word counts from a phrase (forward generation only; no reverse acronym lookup).",
      principle: "Tokenizes words using `wordsOf(t)` (`[\\p{L}\\p{N}]+(?:['’-][\\p{L}\\p{N}]+)*`). `initial` returns concatenated uppercase first characters; `all` additionally emits hyphen-joined 4-character uppercase prefixes and total word count.",
      usage: "Parameter `mode` selects `all` (default) or `initial`.\n\n```text\nCapture The Flag\n```",
      tips: [
        "Hyphenated words and contractions count as single tokens, contributing only one initial.",
        "Pure punctuation with no alphanumeric tokens throws an error.",
        "Source: [dCode Acronym Generator](https://www.dcode.fr/generateur-acronyme).",
      ],
      examples: [
        {
          in: "Capture The Flag",
          param: "mode=all",
          out: "首字母缩写: CTF\n每词前 4 字母: CAPT-THE-FLAG\n单词数: 3",
          desc: "Generates acronym CTF and 4-letter prefixes (labels remain Chinese).",
          run: { dir: "run", params: { mode: "all" }, match: "exact" },
        },
        {
          in: "Capture The Flag",
          param: "mode=initial",
          out: "CTF",
          desc: "Outputs initials only.",
          run: { dir: "run", params: { mode: "initial" }, match: "exact" },
        },
      ],
      aka: ["Acronym generator", "Acronymes", "initialism maker", "first-letter acronym", "phrase abbreviation", "首字母缩写"],
    },
  },
  "d4-expr-frac": {
    zh: {
      what: "有理数表达式求值（Analyseur d'Expression Rationnelle）使用精确 `BigInt` 分数算术对含整数、小数、括号及四则运算的表达式求值，消除 IEEE-754 浮点舍入误差，输出最简既约分数与十进制近似值。",
      principle: "递归下降解析器识别 `+ - * /` 与圆括号 `()`，将十进制小数（如 `2.5`）精确转换为分母为 $10^k$ 的分数，再以 `BigInt` 分子分母与欧几里得 `gcd` 实时约分，保持分母 $> 0$。算式长度上限 `20000` 字符；不解析字母变量、幂运算或三角函数。",
      usage: "无参数。输入纯数值四则算式（如 `(1/3 + 1/6) * 2.5`）。\n\n```text\n(1/3 + 1/6) * 2.5\n```",
      tips: [
        "由于使用 `BigInt` 分子分母运算，`0.1 + 0.2` 会得到精确既约分数 `3/10` 而不会出现 `0.30000000000000004`。",
        "近似小数行通过 `Number(n)/Number(d)` 转为 12 位有效数字；若分子或分母超出双精度范围，既约分数行依然精确，小数行显示 `?`。",
        "来源：[dCode Analyseur d'Expression Rationnelle](https://www.dcode.fr/analyseur-expression-rationnelle)。",
      ],
      formulas: [
        { tex: "\\frac{a}{b} \\pm \\frac{c}{d} = \\frac{ad \\pm bc}{bd},\\qquad \\text{reduced by } \\gcd(|ad \\pm bc|, |bd|)", caption: "BigInt 有理数精确通分与约分" },
      ],
      examples: [
        {
          in: "(1/3 + 1/6) * 2.5",
          out: "既约分数: 5/4\n小数: 1.25",
          desc: "自动将 `2.5` 化为 `5/2` 并给出精确既约分数 `5/4`。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Rational expression evaluator", "Analyseur d'Expression Rationnelle", "有理数求值", "精确分数计算", "既约分数求值", "exact fraction calculator"],
    },
    en: {
      what: "Rational expression evaluator parses arithmetic expressions with integers, decimals, fractions, parentheses, and `+ - * /` using exact `BigInt` rationals, avoiding IEEE-754 rounding errors.",
      principle: "Recursive-descent parser (capped at 20,000 chars) converts decimals like `2.5` into $25/10$ and reduces every intermediate fraction via `BigInt` Euclidean GCD with positive denominator. Variables and functions are not supported.",
      usage: "No parameters. Enter an arithmetic expression.\n\n```text\n(1/3 + 1/6) * 2.5\n```",
      tips: [
        "Decimal rounding bugs such as `0.1 + 0.2` vanish: exact output is `3/10`.",
        "If reduced numerator/denominator exceed `Number` range, the exact fraction remains valid while the decimal line prints `?`.",
        "Source: [dCode Rational Expression Analyzer](https://www.dcode.fr/analyseur-expression-rationnelle).",
      ],
      formulas: [
        { tex: "\\frac{a}{b} \\pm \\frac{c}{d} = \\frac{ad \\pm bc}{bd}", caption: "Exact BigInt rational arithmetic reduced by GCD" },
      ],
      examples: [
        {
          in: "(1/3 + 1/6) * 2.5",
          out: "既约分数: 5/4\n小数: 1.25",
          desc: "Evaluates to exact fraction 5/4 (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Rational expression evaluator", "Analyseur d'Expression Rationnelle", "exact fraction arithmetic", "BigInt fraction parser", "有理数表达式求值", "分数计算器"],
    },
  },
  "d4-round": {
    zh: {
      what: "四舍五入 / 取整计算器按指定小数位对一批数字执行对称四舍五入（半远离零）、向下取整、向上取整或向零截断。",
      principle: "通过 `parseNums` 解析空白、逗号或分号分隔的浮点数列表，缩放因子 $f = 10^d$（$0 \\le d \\le 12$）：`floor` 用 $\\lfloor xf \\rfloor / f$；`ceil` 用 $\\lceil xf \\rceil / f$；`trunc` 用向零截断；`round` 采用**对称半远离零**（`Math.sign(x) * Math.round(Math.abs(x) * f) / f`，使 `-2.5` 取整为 `-3` 而非 JS 默认的 `-2`）。$d > 0$ 时用 `.toFixed(d)` 补齐小数位。",
      usage: "参数 `decimals`（保留小数位 `0..12`，默认 `2`）与 `mode`（`round` 四舍五入，默认；`floor` 向下；`ceil` 向上；`trunc` 截断）。\n\n```text\n3.14159 -2.71828\n```",
      tips: [
        "在双精度浮点数下极大数值乘以 $10^{12}$ 可能损失精度或受限于二进制浮点表示（如 `1.005 * 100 = 100.49999999999999`）。",
        "`decimals=0` 时直接输出整数形式字符串，不保留小数点。",
        "来源：[dCode Calculatrice d'Arrondi](https://www.dcode.fr/calculatrice-arrondi)。",
      ],
      examples: [
        {
          in: "3.14159 -2.71828",
          param: "decimals=2, mode=round",
          out: "3.14\n-2.72",
          desc: "保留两位小数的半远离零四舍五入。",
          run: { dir: "run", params: { decimals: "2", mode: "round" }, match: "exact" },
        },
        {
          in: "3.14159 -2.71828",
          param: "decimals=0, mode=floor",
          out: "3\n-3",
          desc: "向负无穷方向取整，`-2.71828` 变为 `-3`。",
          run: { dir: "run", params: { decimals: "0", mode: "floor" }, match: "exact" },
        },
      ],
      aka: ["Rounding calculator", "Calculatrice d'Arrondi", "四舍五入", "取整计算器", "floor ceil trunc", "decimal rounding"],
    },
    en: {
      what: "Rounding calculator rounds a list of numbers to $d$ decimal places ($0..12$) using round-half-away-from-zero, floor, ceiling, or truncation toward zero.",
      principle: "Parses numbers via `parseNums` and scales by $f = 10^d$: `floor` uses `Math.floor(x*f)/f`, `ceil` uses `Math.ceil(x*f)/f`, `trunc` uses `Math.trunc(x*f)/f`, and `round` uses symmetric half-away-from-zero (`Math.sign(x) * Math.round(Math.abs(x) * f) / f`).",
      usage: "Parameters: `decimals` (`0..12`, default `2`) and `mode` (`round` default, `floor`, `ceil`, `trunc`).\n\n```text\n3.14159 -2.71828\n```",
      tips: [
        "Binary floating-point representation can affect edge tie cases such as `1.005 * 100`.",
        "When `decimals=0`, integer strings are returned without trailing decimal points.",
        "Source: [dCode Rounding Calculator](https://www.dcode.fr/calculatrice-arrondi).",
      ],
      examples: [
        {
          in: "3.14159 -2.71828",
          param: "decimals=2, mode=round",
          out: "3.14\n-2.72",
          desc: "Rounds to 2 decimal places.",
          run: { dir: "run", params: { decimals: "2", mode: "round" }, match: "exact" },
        },
        {
          in: "3.14159 -2.71828",
          param: "decimals=0, mode=floor",
          out: "3\n-3",
          desc: "Floors toward negative infinity.",
          run: { dir: "run", params: { decimals: "0", mode: "floor" }, match: "exact" },
        },
      ],
      aka: ["Rounding calculator", "Calculatrice d'Arrondi", "floor and ceil", "truncate decimals", "round half away from zero", "四舍五入计算器"],
    },
  },
  "d4-count-substr": {
    zh: {
      what: "表达式 / 子串出现次数统计固定字面子串在文本中出现的次数，支持「不重叠」与「允许重叠」两种匹配口径。",
      principle: "循环调用 `String.prototype.indexOf(needle, i)` 查找精确子串（区分大小写，不做正则转义或解析）：`overlap=non` 每次命中后游标推进 `needle.length`；`overlap=oui` 每次命中仅推进 `1` 个 UTF-16 码元以统计重叠出现（例如 `ana` 在 `banana` 中不重叠计 1 次，允许重叠计 2 次）。",
      usage: "参数 `needle` 为待查找的非空字面子串；`overlap` 可选 `non`（不重叠，默认）或 `oui`（允许重叠）。\n\n```text\nbanana\nneedle=ana, overlap=oui\n```",
      tips: [
        "虽然名称含「表达式」，本实现严格按字面子串 `indexOf` 匹配，不支持正则表达式通配；需要正则检索请使用主库正则工具。",
        "大小写敏感；若 `needle` 为空会显式报错。",
        "来源：[dCode Compteur d'Expressions](https://www.dcode.fr/compteur-expressions)。",
      ],
      examples: [
        {
          in: "banana",
          param: "needle=ana, overlap=non",
          out: "出现次数: 1",
          desc: "不重叠模式下匹配位置 1 后跳过 `ana`，仅计 1 次。",
          run: { dir: "run", params: { needle: "ana", overlap: "non" }, match: "exact" },
        },
        {
          in: "banana",
          param: "needle=ana, overlap=oui",
          out: "出现次数: 2",
          desc: "允许重叠模式下分别在下标 1 与 3 命中两次。",
          run: { dir: "run", params: { needle: "ana", overlap: "oui" }, match: "exact" },
        },
      ],
      aka: ["Substring counter", "Compteur d'Expressions", "子串计数", "重叠匹配次数", "occurrences count", "substring frequency"],
    },
    en: {
      what: "Substring counter counts exact occurrences of a literal substring inside text, with a toggle for non-overlapping vs. overlapping matches.",
      principle: "Iteratively calls `indexOf(needle, i)` (case-sensitive literal match, not regex). When `overlap=non`, advances `i` by `needle.length`; when `overlap=oui`, advances `i` by `1` to capture overlapping hits.",
      usage: "Parameters: `needle` (non-empty literal substring) and `overlap` (`non` default, or `oui`).\n\n```text\nbanana\nneedle=ana, overlap=oui\n```",
      tips: [
        "Matches literal characters only—regex metacharacters are not interpreted.",
        "Case-sensitive; an empty `needle` throws an error.",
        "Source: [dCode Expression Counter](https://www.dcode.fr/compteur-expressions).",
      ],
      examples: [
        {
          in: "banana",
          param: "needle=ana, overlap=non",
          out: "出现次数: 1",
          desc: "Non-overlapping match finds 1 occurrence (label remains Chinese).",
          run: { dir: "run", params: { needle: "ana", overlap: "non" }, match: "exact" },
        },
        {
          in: "banana",
          param: "needle=ana, overlap=oui",
          out: "出现次数: 2",
          desc: "Overlapping match finds 2 occurrences at indices 1 and 3.",
          run: { dir: "run", params: { needle: "ana", overlap: "oui" }, match: "exact" },
        },
      ],
      aka: ["Substring counter", "Compteur d'Expressions", "overlapping substring count", "literal match count", "occurrence counter", "子串出现次数"],
    },
  },
  "d4-word-count": {
    zh: {
      what: "词数 / 字符数统计（Compteur de Mots）统计一段文本的单词数、含空白与不含空白字符数、行数、句子数与段落数。",
      principle: "单词按 `/[\\p{L}\\p{N}]+(?:['’-][\\p{L}\\p{N}]+)*/gu` 匹配（支持连字符和撇号连接词）；字符数按 `[...s].length` Unicode 码位计数；行数为按 `\\r?\\n` 拆分数组长度（空串返回 1 行）；句子按 `[.!?…]+(?=\\s|$)` 切分非空片段；段落按空行 `\\n\\s*\\n` 切分非空片段。",
      usage: "无参数。直接输入待统计文本。\n\n```text\nHello world! Testing one two.\n```",
      tips: [
        "与 `txt-count` 的细节差异：空字符串在 `d4-word-count` 中因直接 `split` 而计 `行数: 1`，且句子匹配包含省略号 `…` 但不含中文句号 `。！？`。",
        "连字符词（如 `well-known`）和缩写（如 `don't`）在此处被计为单个单词。",
        "来源：[dCode Compteur de Mots](https://www.dcode.fr/compteur-mots)。",
      ],
      examples: [
        {
          in: "Hello world! Testing one two.",
          out: "单词数: 5\n字符数（含空白）: 29\n字符数（不含空白）: 25\n行数: 1\n句子数: 2\n段落数: 1",
          desc: "统计 5 词、2 句英文文本的各维度计数。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Word counter", "Compteur de Mots", "词数统计", "字数与句数", "段落计数", "word count tool"],
    },
    en: {
      what: "Word counter computes word count, code-point character counts (with/without whitespace), line count, sentence count, and paragraph count.",
      principle: "Matches words via `/[\\p{L}\\p{N}]+(?:['’-][\\p{L}\\p{N}]+)*/gu`, counts Unicode code points with `[...s].length`, counts lines by `\\r?\\n`, splits sentences on `[.!?…]+(?=\\s|$)`, and splits paragraphs on blank lines `\\n\\s*\\n`.",
      usage: "No parameters. Enter any text.\n\n```text\nHello world! Testing one two.\n```",
      tips: [
        "Hyphenated words and contractions (`don't`) count as one word; sentence splitting checks ASCII `.!?…` rather than CJK punctuation.",
        "Empty input yields `行数: 1` because `linesOf('')` returns `['']`.",
        "Source: [dCode Word Counter](https://www.dcode.fr/compteur-mots).",
      ],
      examples: [
        {
          in: "Hello world! Testing one two.",
          out: "单词数: 5\n字符数（含空白）: 29\n字符数（不含空白）: 25\n行数: 1\n句子数: 2\n段落数: 1",
          desc: "Counts 5 words and 2 sentences (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Word counter", "Compteur de Mots", "word and sentence count", "paragraph counter", "text metrics", "词数统计"],
    },
  },
  "d4-text-diff": {
    zh: {
      what: "两段文本差异（Différences entre 2 Textes）对两份文本执行逐行最长公共子序列（LCS）对比，保留每行原始尾随空格，输出带 `=`、`-`、`+` 前缀的行级差异结果。",
      principle: "统一换行符为 `\\n` 后按 `sep`（默认 `---`）首次出现位置切分文本 A 与文本 B（跳过分隔符紧邻的单个换行），再对两段行数组调用 `lineDiff(a, b)`（受 $n \\cdot m \\le 4\\times 10^6$ 保护），逐行输出 `= `（相同）、`- `（A 有 B 无）或 `+ `（B 新增）。",
      usage: "界面提供独立双槽输入框 `A` 与 `B`；也可在单框中输入两段文本并用 `sep` 行（默认 `---`）分隔。\n\n```text\nalpha\nbeta\ngamma\n---\nalpha\ndelta\ngamma\n```",
      tips: [
        "与 `txt-diff` 相比，本工具不会裁掉每行末尾空格，也不会剥离空行，适合校验严格空白差异。",
        "直接用单框输入时，若文本 A 本身包含 `---`，请将 `sep` 改为独特标记；在双槽界面模式下适配器会自动避让冲突分隔符。",
        "来源：[dCode Différences entre 2 Textes](https://www.dcode.fr/differences-2-textes)。",
      ],
      examples: [
        {
          in: "alpha\nbeta\ngamma\n---\nalpha\ndelta\ngamma",
          param: "sep=---",
          out: "= alpha\n- beta\n+ delta\n= gamma",
          desc: "标出第 2 行由 `beta` 替换为 `delta`。",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "alpha\nbeta\ngamma", B: "alpha\ndelta\ngamma" }, match: "exact" },
        },
      ],
      aka: ["Two-text diff", "Différences entre 2 Textes", "两段文本差异", "精确行对比", "LCS text diff", "line compare"],
    },
    en: {
      what: "Two-text diff computes an exact line-by-line LCS diff between texts A and B, prefixing lines with `=`, `-`, or `+` while preserving trailing line whitespace.",
      principle: "Normalizes `\\r\\n` to `\\n`, splits A and B at `sep` (default `---`), and runs `lineDiff(a, b)` ($O(n\\cdot m)$, capped at $n\\cdot m \\le 4\\times 10^6$).",
      usage: "Uses dual input slots `A` and `B` (or a single box separated by `sep`, default `---`).\n\n```text\nalpha\nbeta\ngamma\n---\nalpha\ndelta\ngamma\n```",
      tips: [
        "Unlike `txt-diff`, trailing spaces and blank lines are preserved verbatim during comparison.",
        "When using dual slots `A`/`B`, the slot adapter automatically chooses a safe separator if your text contains `---`.",
        "Source: [dCode Differences Between 2 Texts](https://www.dcode.fr/differences-2-textes).",
      ],
      examples: [
        {
          in: "alpha\nbeta\ngamma\n---\nalpha\ndelta\ngamma",
          param: "sep=---",
          out: "= alpha\n- beta\n+ delta\n= gamma",
          desc: "Line-by-line LCS diff across slots A and B.",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "alpha\nbeta\ngamma", B: "alpha\ndelta\ngamma" }, match: "exact" },
        },
      ],
      aka: ["Two-text diff", "Différences entre 2 Textes", "exact line diff", "LCS diff", "side-by-side compare", "两段文本差异"],
    },
  },
  "d4-list-dupes": {
    zh: {
      what: "列表重复项检测（Doublons）解析由换行、空格、逗号或分号分隔的列表条目，筛选出出现次数 $\\ge 2$ 的重复项并列出其重复次数。",
      principle: "先将换行替换为逗号，再按 `/[\\s,;]+/` 拆分为非空词元 `items`，通过 `Map` 累计出现次数并过滤出计数 $> 1$ 的条目按首次出现顺序输出 `项 ×次数`；若无重复返回 `无重复项`。",
      usage: "无参数。支持每行一项，或使用逗号、分号、空格混合分隔。\n\n```text\nred\nblue\nred\ngreen\nblue\nblue\n```",
      tips: [
        "因按空白与逗号切分，单个条目内部如果含空格（如 `ice cream`）会被拆成两个独立词元；含空格的整行列表请改用 `txt-duplicates`。",
        "大小写敏感，不会自动将 `Red` 与 `red` 合并计数。",
        "来源：[dCode Doublons dans une Liste](https://www.dcode.fr/detecteur-doublon)。",
      ],
      examples: [
        {
          in: "red\nblue\nred\ngreen\nblue\nblue",
          out: "red ×2\nblue ×3",
          desc: "找出重复词元 `red`（2 次）与 `blue`（3 次）。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["List duplicates", "Doublons dans une Liste", "列表重复项", "重复词元检测", "find duplicates", "token frequency"],
    },
    en: {
      what: "List duplicate detector splits token lists on newlines, spaces, commas, or semicolons and outputs items occurring at least twice with their counts.",
      principle: "Normalizes newlines to commas, splits via `/[\\s,;]+/`, counts exact occurrences in a `Map`, and lists entries with count $> 1$ in first-seen order (`无重复项` if none).",
      usage: "No parameters. Enter items separated by newlines, spaces, commas, or semicolons.\n\n```text\nred\nblue\nred\ngreen\nblue\nblue\n```",
      tips: [
        "Spaces split tokens; if your list items contain internal spaces, use `txt-duplicates` (line-only splitting).",
        "Comparisons are case-sensitive.",
        "Source: [dCode Duplicates in List](https://www.dcode.fr/detecteur-doublon).",
      ],
      examples: [
        {
          in: "red\nblue\nred\ngreen\nblue\nblue",
          out: "red ×2\nblue ×3",
          desc: "Reports repeated tokens and frequencies.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["List duplicates", "Doublons dans une Liste", "repeated tokens", "duplicate counter", "CSV duplicates", "列表重复项检测"],
    },
  },
  "d4-block-split": {
    zh: {
      what: "按字母块切分（Découpage en Blocs de Lettres）先剥离输入中的所有空白字符，再按每 $N$ 个字符切块并用单空格连接输出，是古典密码密文标准化的常用工具。",
      principle: "首先执行 `.replace(/\\s+/gu, '')` 删除全部空白（空格、制表符、换行），要求非空；再按步长 $n$（整数 $1 \\le n \\le 1000$）调用 `s.slice(i, i + n)` 切片并用 `' '` 拼接。末尾不足 $n$ 字符保留原长。",
      usage: "参数 `n` 指定块长度（默认 `5`，范围 `1..1000`）。输入任意文本。\n\n```text\nFLAG CTF 2026\n```",
      tips: [
        "与 `txt-blocks` 不同，本工具会**自动先删除所有空白符**再分块，输出固定以单空格分隔。",
        "仅切分 Unicode 空白之外的所有字符，标点符号不会被删除而会一起编入字符块。",
        "来源：[dCode Découpage en Blocs de Lettres](https://www.dcode.fr/decoupage-blocs-letters)。",
      ],
      examples: [
        {
          in: "FLAG CTF 2026",
          param: "n=4",
          out: "FLAG CTF2 026",
          desc: "先去除空格得 `FLAGCTF2026`，再按每 4 字符分组。",
          run: { dir: "run", params: { n: "4" }, match: "exact" },
        },
      ],
      aka: ["Letter block split", "Découpage en Blocs de Lettres", "去空白分块", "密码五位分组", "chunk letters", "group by N"],
    },
    en: {
      what: "Letter block splitter strips all whitespace from text and regroups the remaining characters into space-separated blocks of fixed size $N$.",
      principle: "Removes all `\\s+` (`u` flag), requires non-empty output, slices every $n$ UTF-16 code units ($1 \\le n \\le 1000$), and joins with spaces.",
      usage: "Parameter `n` sets block size (default `5`, range `1..1000`).\n\n```text\nFLAG CTF 2026\n```",
      tips: [
        "Unlike `txt-blocks`, whitespace is stripped automatically before chunking, and the delimiter is always a single space.",
        "Punctuation is kept and counted toward block length.",
        "Source: [dCode Letter Block Splitting](https://www.dcode.fr/decoupage-blocs-letters).",
      ],
      examples: [
        {
          in: "FLAG CTF 2026",
          param: "n=4",
          out: "FLAG CTF2 026",
          desc: "Strips spaces first, then outputs 4-character groups.",
          run: { dir: "run", params: { n: "4" }, match: "exact" },
        },
      ],
      aka: ["Letter block split", "Découpage en Blocs de Lettres", "cipher grouping", "strip and chunk", "N-char blocks", "按字母块切分"],
    },
  },
  "d4-text-split": {
    zh: {
      what: "文本切分器（Découpeur de Texte）支持按指定字面分隔符拆分并带编号列出各段，或按固定字符宽度硬切分文本为多行。",
      principle: "`mode=sep` 使用字面 `String.prototype.split(sep)`（不做正则解析、不裁剪片段空白），以 `[1] ...` 编号逐行输出；`mode=width` 按固定宽度 $w$（整数 $1 \\le w \\le 1000$）直接切片为多行（保留原有换行与空格作为普通字符）。",
      usage: "参数 `mode` 可选 `sep`（按分隔符，默认）或 `width`（按宽度）；`sep` 默认 `','`，`width` 默认 `'20'`。\n\n```text\na,b,c\n```",
      tips: [
        "`sep` 模式保留每个分段内的原始空格（如 `a, b` 会得到 `[1] a` 与 `[2]  b`），便于精确查看边界字符；`width` 模式不带 `[1]` 编号前缀。",
        "`sep` 不能为空字符串，否则显式报错。",
        "来源：[dCode Découpeur de Texte](https://www.dcode.fr/decoupeur-texte)。",
      ],
      examples: [
        {
          in: "a,b,c",
          param: "mode=sep, sep=,",
          out: "[1] a\n[2] b\n[3] c",
          desc: "按逗号切分并输出 1 起索引编号。",
          run: { dir: "run", params: { mode: "sep", sep: ",", width: "20" }, match: "exact" },
        },
        {
          in: "HELLOWORLD",
          param: "mode=width, width=4",
          out: "HELL\nOWOR\nLD",
          desc: "按每行 4 个字符硬切。",
          run: { dir: "run", params: { mode: "width", sep: ",", width: "4" }, match: "exact" },
        },
      ],
      aka: ["Text splitter", "Découpeur de Texte", "文本切分器", "分隔符拆分", "定宽切行", "split string"],
    },
    en: {
      what: "Text splitter splits text by a literal delimiter (emitting 1-based indexed lines) or slices text into fixed-width lines.",
      principle: "`mode=sep` runs literal `split(sep)` without trimming and numbers segments `[1] ...`; `mode=width` slices every $w$ code units ($1 \\le w \\le 1000$) into newline-separated chunks.",
      usage: "Parameters: `mode` (`sep` default, or `width`), `sep` (default `,`), `width` (default `20`).\n\n```text\na,b,c\n```",
      tips: [
        "`sep` mode preserves whitespace inside segments and requires a non-empty separator.",
        "`width` mode treats spaces and newlines as ordinary characters.",
        "Source: [dCode Text Splitter](https://www.dcode.fr/decoupeur-texte).",
      ],
      examples: [
        {
          in: "a,b,c",
          param: "mode=sep, sep=,",
          out: "[1] a\n[2] b\n[3] c",
          desc: "Splits on comma with 1-based indices.",
          run: { dir: "run", params: { mode: "sep", sep: ",", width: "20" }, match: "exact" },
        },
        {
          in: "HELLOWORLD",
          param: "mode=width, width=4",
          out: "HELL\nOWOR\nLD",
          desc: "Hard-wraps every 4 characters.",
          run: { dir: "run", params: { mode: "width", sep: ",", width: "4" }, match: "exact" },
        },
      ],
      aka: ["Text splitter", "Découpeur de Texte", "delimiter splitter", "fixed width split", "indexed split", "文本切分器"],
    },
  },
  "d4-plagiarism": {
    zh: {
      what: "文本相似度 / 抄袭检测（Détecteur de Plagiat）对两段文本从词集合与连续字符两个维度量化相似程度，输出词集合 Jaccard 系数、小集合共词覆盖率、最长公共子串及阈值判定。",
      principle: "分别抽取文本 A、B 的小写单词集合 $W_A, W_B$，计算交集大小 $k = |W_A \\cap W_B|$：Jaccard 相似度 $J = k / |W_A \\cup W_B|$，共词覆盖率 $C = k / \\min(|W_A|, |W_B|)$，并运行 `longestCommonSubstr(A, B)` 求最长连续相同片段（受 $|A|\\cdot|B| \\le 4\\times 10^6$ 限制）。按 $J \\ge 0.8$ 判高度相似、$J \\ge 0.5$ 判中度相似、其余判差异较大。",
      usage: "界面提供双槽 `A` 与 `B`；单框输入用 `sep`（默认 `---`）分隔两段文本。两段均需含至少 1 个词。\n\n```text\nthe quick brown fox\n---\nthe quick red fox\n```",
      tips: [
        "Jaccard 与共词覆盖忽略词序、词频和标点，因此调换语序的改写仍保持高 Jaccard 分值，而最长公共子串反映原文连续照搬长度。",
        "结果纯算法计算，不连接任何外部论文库或互联网搜索引擎。",
        "来源：[dCode Détecteur de Plagiat](https://www.dcode.fr/detecteur-plagiat)。",
      ],
      formulas: [
        { tex: "J(W_A, W_B) = \\frac{|W_A \\cap W_B|}{|W_A \\cup W_B|},\\qquad C(W_A, W_B) = \\frac{|W_A \\cap W_B|}{\\min(|W_A|, |W_B|)}", caption: "词集合 Jaccard 相似度与 Szymkiewicz-Simpson 重叠系数" },
      ],
      examples: [
        {
          in: "the quick brown fox\n---\nthe quick red fox",
          param: "sep=---",
          out: "词集合 Jaccard: 60.00%\n共词覆盖: 75.00%\n最长公共子串: 10 字符（the quick ）\n判定: 中度相似",
          desc: "4 词中共有 3 词，Jaccard 为 $3/5=60\\%$，覆盖率为 $3/4=75\\%$。",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "the quick brown fox", B: "the quick red fox" }, match: "exact" },
        },
      ],
      aka: ["Plagiarism detector", "Détecteur de Plagiat", "文本相似度", "Jaccard相似度", "抄袭检测", "overlap coefficient"],
    },
    en: {
      what: "Text similarity & plagiarism detector quantifies overlap between two texts using word-set Jaccard similarity, Szymkiewicz–Simpson overlap coverage, and Longest Common Substring.",
      principle: "Extracts lowercase word sets $W_A, W_B$, computes $J = |W_A\\cap W_B|/|W_A\\cup W_B|$ and $C = |W_A\\cap W_B|/\\min(|W_A|,|W_B|)$, and finds the longest contiguous common substring (bounded at $|A|\\cdot|B| \\le 4\\times 10^6$). Classifies $J \\ge 0.8$ as high, $J \\ge 0.5$ as moderate, else low similarity.",
      usage: "Uses dual slots `A` and `B` (or a single box split on `sep`, default `---`). Both texts must contain at least one word.\n\n```text\nthe quick brown fox\n---\nthe quick red fox\n```",
      tips: [
        "Word-set metrics ignore word order and repetition, whereas longest common substring detects verbatim contiguous copying.",
        "Runs completely offline without any external corpus or search engine.",
        "Source: [dCode Plagiarism Detector](https://www.dcode.fr/detecteur-plagiat).",
      ],
      formulas: [
        { tex: "J(W_A, W_B) = \\frac{|W_A \\cap W_B|}{|W_A \\cup W_B|},\\qquad C(W_A, W_B) = \\frac{|W_A \\cap W_B|}{\\min(|W_A|, |W_B|)}", caption: "Word-set Jaccard index and overlap coefficient" },
      ],
      examples: [
        {
          in: "the quick brown fox\n---\nthe quick red fox",
          param: "sep=---",
          out: "词集合 Jaccard: 60.00%\n共词覆盖: 75.00%\n最长公共子串: 10 字符（the quick ）\n判定: 中度相似",
          desc: "3 of 5 union words match (60% Jaccard) with 10-char LCS (labels remain Chinese).",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "the quick brown fox", B: "the quick red fox" }, match: "exact" },
        },
      ],
      aka: ["Plagiarism detector", "Détecteur de Plagiat", "Jaccard text similarity", "overlap coefficient", "document compare", "文本相似度检测"],
    },
  },
  "d4-set-diff": {
    zh: {
      what: "列表差集（Éléments Non Communs）求仅存在于第一份列表而不在第二份列表中出现的元素集合（$A \\setminus B$）。",
      principle: "按分隔符拆出 A、B 两段并调用 `tokensOf`（按空白、逗号、分号切分），将 B 存入 `Set` 后对去重后的 A 过滤不在 B 中的元素，按 A 中的首次出现顺序逐行输出（空则显示 `无差集项`）。",
      usage: "界面提供双槽 `A` 与 `B`；单框用 `sep`（默认 `---`）分隔。每段支持换行、空格、逗号或分号分隔。\n\n```text\napple\nbanana\ncherry\n---\nbanana\ndate\n```",
      tips: [
        "注意这是单侧差集 $A \\setminus B$（非对称差）；若需同时求 $B \\setminus A$ 或对称差 $A \\triangle B$，请对调槽位或使用 `txt-setops`。",
        "由于 `tokensOf` 会按空格拆词，含空格的短语列表应使用 `txt-setops`（按整行切分）。",
        "来源：[dCode Éléments Non Communs](https://www.dcode.fr/elements-non-communs)。",
      ],
      formulas: [
        { tex: "A \\setminus B = \\{x \\in A \\mid x \\notin B\\}", caption: "列表 A 对 B 的集合差" },
      ],
      examples: [
        {
          in: "apple\nbanana\ncherry\n---\nbanana\ndate",
          param: "sep=---",
          out: "apple\ncherry",
          desc: "输出只在列表 A 中出现的元素。",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "apple\nbanana\ncherry", B: "banana\ndate" }, match: "exact" },
        },
      ],
      aka: ["Set difference", "Éléments Non Communs", "列表差集", "A减B", "非共同元素", "list diff"],
    },
    en: {
      what: "List set difference computes the one-sided set difference $A \\setminus B$, returning deduplicated items present in list A but absent from list B.",
      principle: "Splits A and B on `sep` (default `---`), tokenizes each via `tokensOf` (whitespace, commas, semicolons), and filters unique elements of A not in `Set(B)`.",
      usage: "Uses dual slots `A` and `B` (or single input separated by `sep`, default `---`).\n\n```text\napple\nbanana\ncherry\n---\nbanana\ndate\n```",
      tips: [
        "Computes one-sided $A \\setminus B$; swap A and B for $B \\setminus A$, or use `txt-setops` for symmetric difference.",
        "Because `tokensOf` splits on spaces, use `txt-setops` if your items contain internal spaces.",
        "Source: [dCode Non-Common Elements](https://www.dcode.fr/elements-non-communs).",
      ],
      formulas: [
        { tex: "A \\setminus B = \\{x \\in A \\mid x \\notin B\\}", caption: "Relative complement of B in A" },
      ],
      examples: [
        {
          in: "apple\nbanana\ncherry\n---\nbanana\ndate",
          param: "sep=---",
          out: "apple\ncherry",
          desc: "Elements appearing in A but not in B.",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "apple\nbanana\ncherry", B: "banana\ndate" }, match: "exact" },
        },
      ],
      aka: ["Set difference", "Éléments Non Communs", "list complement", "A minus B", "unique to A", "列表差集"],
    },
  },
  "d4-set-common": {
    zh: {
      what: "列表交集（Éléments en Commun）找出同时出现在列表 A 与列表 B 中的共同元素（$A \\cap B$）。",
      principle: "拆出 A、B 两段后分别经 `tokensOf`（按空白、逗号、分号）分词，构造 `Set(A)` 后对去重后的 B 过滤出同时属于 `Set(A)` 的元素并逐行输出（无共同项返回 `无共同项`）。",
      usage: "界面提供双槽 `A` 与 `B`；单框用 `sep`（默认 `---`）分隔。两段均不能为空。\n\n```text\napple\nbanana\ncherry\n---\nbanana\ndate\napple\n```",
      tips: [
        "输出顺序按去重后在列表 **B** 中出现的先后顺序排列。",
        "内部按空白与逗号分词；若条目自身包含空格，请改用按行切分的 `txt-setops`。",
        "来源：[dCode Éléments en Commun](https://www.dcode.fr/elements-communs)。",
      ],
      formulas: [
        { tex: "A \\cap B = \\{x \\mid x \\in A \\land x \\in B\\}", caption: "两列表的集合交集" },
      ],
      examples: [
        {
          in: "apple\nbanana\ncherry\n---\nbanana\ndate\napple",
          param: "sep=---",
          out: "banana\napple",
          desc: "按列表 B 中的出现顺序输出交集元素。",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "apple\nbanana\ncherry", B: "banana\ndate\napple" }, match: "exact" },
        },
      ],
      aka: ["Set intersection", "Éléments en Commun", "列表交集", "共同元素", "overlap list", "common items"],
    },
    en: {
      what: "List set intersection computes $A \\cap B$, returning unique items shared by both token lists.",
      principle: "Splits A and B on `sep` (default `---`), tokenizes via `tokensOf` (whitespace, commas, semicolons), and filters deduplicated elements of B that belong to `Set(A)`.",
      usage: "Uses dual slots `A` and `B` (or single input separated by `sep`, default `---`). Neither list may be empty.\n\n```text\napple\nbanana\ncherry\n---\nbanana\ndate\napple\n```",
      tips: [
        "Results preserve first-seen order in list B.",
        "For items containing spaces, use line-based `txt-setops`.",
        "Source: [dCode Common Elements](https://www.dcode.fr/elements-communs).",
      ],
      formulas: [
        { tex: "A \\cap B = \\{x \\mid x \\in A \\land x \\in B\\}", caption: "Intersection of sets A and B" },
      ],
      examples: [
        {
          in: "apple\nbanana\ncherry\n---\nbanana\ndate\napple",
          param: "sep=---",
          out: "banana\napple",
          desc: "Common elements ordered by first occurrence in B.",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "apple\nbanana\ncherry", B: "banana\ndate\napple" }, match: "exact" },
        },
      ],
      aka: ["Set intersection", "Éléments en Commun", "common items", "shared tokens", "list overlap", "列表交集"],
    },
  },
  "d4-letter-extract": {
    zh: {
      what: "抽取字母（Extraction de Lettres / Acrostiche）按单词抽取每词首字母、每词第 $N$ 字母，或从整段文本提取全部元音、全部辅音或全部纯字母。",
      principle: "`acrostic` 与 `nth` 先调用 `wordsOf(t)` 分词，分别取每个词的 `w[0]` 或 1 起第 $N$ 字母 `w[n - 1]`；`vowels`/`consonants`/`letters` 过滤出全部 Unicode 字母 `\\p{L}`，其中元音正则覆盖 `[aeiouyàâäéèêëîïôöùûüœæ]`（含 `y` 与常见法语带重音元音及连字）。",
      usage: "参数 `mode` 可选 `acrostic`（每词首字母，默认）、`nth`（每词第 $N$ 字母）、`vowels`、`consonants`、`letters`；`n` 为 `nth` 模式的 1 起位置（默认 `1`）。\n\n```text\nCapture The Flag\n```",
      tips: [
        "本工具的 `acrostic`/`nth` 按**每个单词**提取（适合一句话横向藏头），而 `txt-acrostic` 按**每一行**提取（适合多行诗纵向藏头）。",
        "支持保留提取字符原有的大小写形式。",
        "来源：[dCode Extraction de Lettres](https://www.dcode.fr/extraction-lettres) 与 [Extracteur d'Acrostiche](https://www.dcode.fr/extraction-acrostiche)。",
      ],
      examples: [
        {
          in: "Capture The Flag",
          param: "mode=acrostic",
          out: "CTF",
          desc: "抽取每个单词的首字母。",
          run: { dir: "run", params: { mode: "acrostic", n: "1" }, match: "exact" },
        },
        {
          in: "Capture The Flag",
          param: "mode=nth, n=2",
          out: "ahl",
          desc: "抽取每个单词的第 2 个字母。",
          run: { dir: "run", params: { mode: "nth", n: "2" }, match: "exact" },
        },
      ],
      aka: ["Letter extraction", "Extraction de Lettres", "单词藏头", "提取第N字母", "提取元音辅音", "word acrostic"],
    },
    en: {
      what: "Word-level letter extractor pulls each word's first or $N$-th letter (horizontal acrostic), or filters all vowels, consonants, or letters from text.",
      principle: "`acrostic` and `nth` tokenize via `wordsOf(t)` and pick `w[0]` or 1-based `w[n - 1]`. `vowels`, `consonants`, and `letters` filter `\\p{L}` characters using `[aeiouyàâäéèêëîïôöùûüœæ]` as the vowel set.",
      usage: "Parameters: `mode` (`acrostic` default, `nth`, `vowels`, `consonants`, `letters`) and `n` (1-based index for `nth`, default `1`).\n\n```text\nCapture The Flag\n```",
      tips: [
        "Operates word-by-word (`acrostic`/`nth`), whereas `txt-acrostic` extracts line-by-line.",
        "`y` and French accented vowels/ligatures (`œ`, `æ`) are classified as vowels.",
        "Sources: [dCode Letter Extraction](https://www.dcode.fr/extraction-lettres) & [Acrostic](https://www.dcode.fr/extraction-acrostiche).",
      ],
      examples: [
        {
          in: "Capture The Flag",
          param: "mode=acrostic",
          out: "CTF",
          desc: "Extracts first letter of each word.",
          run: { dir: "run", params: { mode: "acrostic", n: "1" }, match: "exact" },
        },
        {
          in: "Capture The Flag",
          param: "mode=nth, n=2",
          out: "ahl",
          desc: "Extracts 2nd letter of each word.",
          run: { dir: "run", params: { mode: "nth", n: "2" }, match: "exact" },
        },
      ],
      aka: ["Letter extraction", "Extraction de Lettres", "word acrostic", "nth letter per word", "vowel filter", "抽取字母"],
    },
  },
  "d4-typo-gen": {
    zh: {
      what: "拼写错误变体生成（Fautes de Frappe）确定性枚举输入单词在 QWERTY 键盘上单字符邻键误触产生的全部候选错字列表（如 `cat → xat, dat, ...`），可用于模糊搜索或常见域名前缀 typo 探测。",
      principle: "提取 `wordsOf(t)` 词表，对每个词的每个位置查 QWERTY 邻键表 `KEY_NEI`（覆盖小写 `a-z` 四邻键，如 `c → xdfv`），依次替换单个字母并存入 `Set` 去重，上限 `500` 条逐行输出。",
      usage: "无参数。输入一个或多个英文单词。\n\n```text\ncat\n```",
      tips: [
        "与随机加噪的 `txt-typos` 不同，本工具输出**完全确定**的 1-edit QWERTY 邻键替换枚举，只生成单字符误按邻键变体，不包含漏字、多字或相邻对调。",
        "由于 `KEY_NEI` 查找前先 `.toLowerCase()` 并直接用小写邻键替换，大写字母位置被替换后会变为小写邻键；总输出上限为 500 行。",
        "来源：[dCode Fautes de Frappe](https://www.dcode.fr/generateur-fautes-frappe)。",
      ],
      examples: [
        {
          in: "cat",
          out: "xat\ndat\nfat\nvat\ncqt\ncst\nczt\ncar\ncay\ncag",
          desc: "枚举 `cat` 在 QWERTY 键盘上的全部单键邻位错字变体。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Typo enumeration", "Fautes de Frappe", "拼写错误变体", "QWERTY邻键枚举", "typosquatting generator", "1-edit keyboard typos"],
    },
    en: {
      what: "Deterministic typo variant generator enumerates every single-character QWERTY adjacent-key substitution for each input word (useful for fuzzy matching and typosquatting checks).",
      principle: "Tokenizes words via `wordsOf(t)`, looks up lowercase QWERTY neighbors in `KEY_NEI` for each position, substitutes one letter at a time into a deduplicated `Set`, and stops at 500 lines.",
      usage: "No parameters. Enter one or more words.\n\n```text\ncat\n```",
      tips: [
        "Unlike randomized `txt-typos`, output is 100% deterministic and covers single-key neighbor substitutions only (no insertions, deletions, or swaps).",
        "Replacement characters are always lowercase according to `KEY_NEI`.",
        "Source: [dCode Typos Generator](https://www.dcode.fr/generateur-fautes-frappe).",
      ],
      examples: [
        {
          in: "cat",
          out: "xat\ndat\nfat\nvat\ncqt\ncst\nczt\ncar\ncay\ncag",
          desc: "Enumerates all 10 QWERTY neighbor-key typos for cat.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Typo generator", "Fautes de Frappe", "QWERTY typo variants", "typosquatting list", "adjacent key substitutions", "拼写错误变体"],
    },
  },
  "d4-combo-filter": {
    zh: {
      what: "组合 / 行过滤（Filtres de Combinaisons）按行对枚举结果或字典列表执行子串包含、正则匹配或子串排除过滤，等价于轻量级行级 `grep`。",
      principle: "按换行切分文本 `linesOf(t)` 后根据 `mode` 逐行判定：`contains` 检查 `line.includes(pat)`；`exclude` 检查 `!line.includes(pat)`；`regex` 使用 `new RegExp(pat, 'u')` 校验（非法正则显式报错）并保留匹配行。",
      usage: "参数 `mode` 可选 `contains`（包含子串，默认）、`regex`（正则匹配）、`exclude`（排除子串）；`pat` 为非空匹配串或正则表达式。\n\n```text\nflag{one}\ntest\nflag{two}\n```",
      tips: [
        "`contains` 与 `exclude` 为严格区分大小写的字面子串匹配；若需忽略大小写可使用 `regex` 模式配合 `(?i)`? 注意 JS RegExp 不支持内联 `(?i)`，请改用字符类如 `[Ff][Ll][Aa][Gg]`。",
        "`regex` 模式传入无效正则语法时会直接报告错误原因。",
        "来源：[dCode Filtres de Combinaisons](https://www.dcode.fr/filtre-combinaisons)。",
      ],
      examples: [
        {
          in: "flag{one}\ntest\nflag{two}",
          param: "mode=contains, pat=flag",
          out: "flag{one}\nflag{two}",
          desc: "过滤出包含 `flag` 的所有行。",
          run: { dir: "run", params: { mode: "contains", pat: "flag" }, match: "exact" },
        },
        {
          in: "flag{123}\nabc\nflag{456}",
          param: "mode=regex, pat=^flag\\{\\d+\\}$",
          out: "flag{123}\nflag{456}",
          desc: "使用 Unicode 正则表达式匹配纯数字花括号格式。",
          run: { dir: "run", params: { mode: "regex", pat: "^flag\\{\\d+\\}$" }, match: "exact" },
        },
      ],
      aka: ["Line filter", "Filtres de Combinaisons", "组合过滤", "行过滤", "正则筛选行", "grep lines"],
    },
    en: {
      what: "Combination & line filter filters multiline text or candidate lists by literal substring inclusion, literal exclusion, or Unicode regular expression.",
      principle: "Splits input via `linesOf(t)` and retains lines matching `pat` under `mode`: `contains` (`line.includes(pat)`), `exclude` (`!line.includes(pat)`), or `regex` (`new RegExp(pat, 'u')`).",
      usage: "Parameters: `mode` (`contains` default, `regex`, `exclude`) and `pat` (non-empty pattern).\n\n```text\nflag{one}\ntest\nflag{two}\n```",
      tips: [
        "JavaScript `RegExp` does not support inline `(?i)` flags; use character classes if case-insensitivity is needed.",
        "Invalid regular expressions throw a descriptive syntax error.",
        "Source: [dCode Combination Filters](https://www.dcode.fr/filtre-combinaisons).",
      ],
      examples: [
        {
          in: "flag{one}\ntest\nflag{two}",
          param: "mode=contains, pat=flag",
          out: "flag{one}\nflag{two}",
          desc: "Keeps lines containing `flag`.",
          run: { dir: "run", params: { mode: "contains", pat: "flag" }, match: "exact" },
        },
        {
          in: "flag{123}\nabc\nflag{456}",
          param: "mode=regex, pat=^flag\\{\\d+\\}$",
          out: "flag{123}\nflag{456}",
          desc: "Filters lines matching a numeric flag regex.",
          run: { dir: "run", params: { mode: "regex", pat: "^flag\\{\\d+\\}$" }, match: "exact" },
        },
      ],
      aka: ["Line filter", "Filtres de Combinaisons", "regex line filter", "grep lines", "exclude lines", "行过滤"],
    },
  },
  "d4-homoglyph": {
    zh: {
      what: "同形字生成（Homoglyphes / Homographes）通过双向映射把拉丁字母替换为视觉高度近似的西里尔 Unicode 同形字母（含 `l → ӏ` 小写西里尔小棍字母 palochka），用于同形字混淆与反向还原。",
      principle: "内置 27 项双射表 `HOMO`（覆盖小写 `a,c,e,h,i,j,l,o,p,s,x,y` 与大写 `A,B,C,E,H,I,J,K,M,O,P,S,T,X,Y`）。`encode` 将表内拉丁字母替换为西里尔同形字，其余保留；`decode` 利用逆表 `HOMO_REV` 还原。",
      usage: "无参数，支持双向操作：`encode` 混淆为同形字，`decode` 还原为标准 ASCII 拉丁字母。\n\n```text\nhello\n```",
      tips: [
        "与 `d3-homoglyph` 的表覆盖差异：本工具额外支持 `l → ӏ`（U+04CF），但不含 `d3-homoglyph` 中的 `d/q/w`。",
        "因映射表为严格 1 对 1 关系，在表内字符范围内往返完全无损。",
        "来源：[dCode Générateur d'Homoglyphes](https://www.dcode.fr/generateur-homoglyphes-homographes)。",
      ],
      examples: [
        {
          in: "hello",
          out: "һеӏӏо",
          desc: "将 `hello` 全部五个字母替换为西里尔同形字。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "һеӏӏо",
          out: "hello",
          desc: "还原为纯 ASCII `hello`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Homoglyph codec", "Homoglyphes Homographes", "同形字编码", "西里尔同形替换", "lookalike letters", "IDN homograph"],
    },
    en: {
      what: "Homoglyph encoder/decoder swaps Latin letters with visually identical Cyrillic Unicode lookalikes (including `l → ӏ` U+04CF palochka) and reverses them cleanly.",
      principle: "Uses a 27-character bijective table `HOMO` covering `a,c,e,h,i,j,l,o,p,s,x,y` and `A,B,C,E,H,I,J,K,M,O,P,S,T,X,Y`. `encode` maps Latin letters to Cyrillic; `decode` applies `HOMO_REV`.",
      usage: "No parameters. Bidirectional (`encode` and `decode`).\n\n```text\nhello\n```",
      tips: [
        "Differs slightly from `d3-homoglyph`: maps `l → ӏ` (U+04CF), while `d3-homoglyph` maps `d/q/w` instead of `l`.",
        "Bijective within the 27-letter map, allowing exact round-trip decoding.",
        "Source: [dCode Homoglyph Generator](https://www.dcode.fr/generateur-homoglyphes-homographes).",
      ],
      examples: [
        {
          in: "hello",
          out: "һеӏӏо",
          desc: "Encodes all five letters of hello into Cyrillic lookalikes.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "һеӏӏо",
          out: "hello",
          desc: "Decodes back to ASCII hello.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Homoglyph codec", "Homoglyphes Homographes", "Cyrillic spoofing", "confusable characters", "homograph text", "同形字生成"],
    },
  },
  "d4-abbrev": {
    zh: {
      what: "缩写列表生成（Liste d'Abréviations）为多词短语同时构造三种常见英文/法文缩略格式：首字母缩写、每词前 3 字母拼接，以及每词辅音骨架拼接。",
      principle: "通过 `wordsOf(t)` 分词后统一转大写：1) `首字母` 取每词首字符连接；2) `前3字母` 取每词前 3 字符无间隔拼接；3) `辅音骨架` 过滤非 `[BCDFGHJKLMNPQRSTVWXZ]` 字符后取每词前 4 个辅音拼接。",
      usage: "无参数。输入包含至少一个单词的短语。\n\n```text\nHypertext Transfer Protocol\n```",
      tips: [
        "辅音骨架仅保留基础 ASCII 辅音字母（`Y` 及重音字母会被剔除）。",
        "属纯机械式缩略候选生成，不根据读音习惯或词典删减虚词（如 `of/the`）。",
        "来源：[dCode Liste d'Abréviations](https://www.dcode.fr/generateur-liste-abreviation)。",
      ],
      examples: [
        {
          in: "Hypertext Transfer Protocol",
          out: "首字母: HTP\n前3字母: HYPTRAPRO\n辅音骨架: HPRTTRNSPRTC",
          desc: "生成三种风格的缩略候选。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Abbreviation list", "Liste d'Abréviations", "缩写列表生成", "辅音骨架缩写", "三字母缩写", "shortener"],
    },
    en: {
      what: "Abbreviation list generator produces three deterministic abbreviation forms for a phrase: initials, 3-letter prefixes, and consonant skeletons.",
      principle: "Tokenizes words via `wordsOf(t)` in uppercase and concatenates: (1) first letter of each word, (2) first 3 letters of each word, and (3) first 4 ASCII consonants (`[BCDFGHJKLMNPQRSTVWXZ]`) of each word.",
      usage: "No parameters. Enter a phrase with one or more words.\n\n```text\nHypertext Transfer Protocol\n```",
      tips: [
        "Consonant skeleton strips `Y`, vowels, and accented letters; function words like `of` or `the` are not skipped.",
        "Use `d4-acronym` if you want hyphenated 4-letter prefixes instead.",
        "Source: [dCode Abbreviation Generator](https://www.dcode.fr/generateur-liste-abreviation).",
      ],
      examples: [
        {
          in: "Hypertext Transfer Protocol",
          out: "首字母: HTP\n前3字母: HYPTRAPRO\n辅音骨架: HPRTTRNSPRTC",
          desc: "Generates initialism, 3-letter concatenation, and consonant skeleton (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Abbreviation list", "Liste d'Abréviations", "consonant skeleton", "prefix abbreviation", "phrase shortener", "缩写列表生成"],
    },
  },
  "d4-markov": {
    zh: {
      what: "马尔可夫文本生成（Chaîne de Markov）仅以用户输入文本本身作为语料构建一阶词转移表，并使用由输入哈希确定性播撒的伪随机序列续写指定长度的新文本。",
      principle: "通过 `wordsOf(t)` 提取全部小写词序列（至少需 2 个词），构建一阶转移映射 `word[i] → [word[i+1], ...]`（重复转移自然保留经验频率权重）。以输入字符串做 FNV-1a 32 位哈希作为线性同余生成器（LCG: $s_{k+1} = (1664525 s_k + 1013904223) \\bmod 2^{32}$）初始种子，从某词出发迭代生成 `count` 个词（`1..2000`）；遇到死端无后继词时从词表中伪随机跳转。",
      usage: "参数 `count` 为生成单词数（默认 `30`，范围 `1..2000`）。直接输入至少 2 个单词的样本文本。\n\n```text\nthe cat sat on the mat\n```",
      tips: [
        "本工具**完全确定且可复现**：相同输入文本与 `count` 总是产出完全相同的序列，且绝不引入外部语料库。",
        "输入文本越长、常见词衔接越多，转移链越不容易频繁随机跳回词表。",
        "来源：[dCode Chaîne de Markov](https://www.dcode.fr/chaine-markov-texte)。",
      ],
      formulas: [
        { tex: "P(w_{t+1} = v \\mid w_t = u) = \\frac{\\operatorname{count}(u, v)}{\\sum_{v'} \\operatorname{count}(u, v')}", caption: "一阶词级马尔可夫转移概率" },
      ],
      examples: [
        {
          in: "the cat sat on the mat",
          param: "count=10",
          out: "on the mat sat on the mat the mat the",
          desc: "基于 6 词输入构建一阶转移链并确定性生成 10 词序列。",
          run: { dir: "run", params: { count: "10" }, match: "exact" },
        },
      ],
      aka: ["Markov chain text", "Chaîne de Markov", "马尔可夫文本生成", "一阶词链", "n-gram文本生成", "markov babbler"],
    },
    en: {
      what: "Markov chain text generator builds a first-order word transition table strictly from your input text and synthesizes a deterministic sequence of $N$ words seeded by a hash of the input.",
      principle: "Extracts lowercase tokens via `wordsOf(t)` (minimum 2 words) and records every consecutive transition `ws[i] -> ws[i+1]` (preserving empirical multiplicity). Seeds a 32-bit LCG (`1664525 * seed + 1013904223`) from a 32-bit FNV-1a hash of the input, sampling `count` words (`1..2000`) and jumping randomly into the token list at dead ends.",
      usage: "Parameter `count` sets generated word count (default `30`, range `1..2000`). Enter at least 2 words.\n\n```text\nthe cat sat on the mat\n```",
      tips: [
        "Output is 100% deterministic for identical input and `count` (seeded by FNV-1a, not CSPRNG) and uses zero external corpora.",
        "Short inputs produce repetitive loops; longer passages yield richer transitions.",
        "Source: [dCode Markov Chain Text](https://www.dcode.fr/chaine-markov-texte).",
      ],
      formulas: [
        { tex: "P(w_{t+1} = v \\mid w_t = u) = \\frac{\\operatorname{count}(u, v)}{\\sum_{v'} \\operatorname{count}(u, v')}", caption: "First-order Markov transition probability" },
      ],
      examples: [
        {
          in: "the cat sat on the mat",
          param: "count=10",
          out: "on the mat sat on the mat the mat the",
          desc: "Deterministically generates 10 words from the 6-word input chain.",
          run: { dir: "run", params: { count: "10" }, match: "exact" },
        },
      ],
      aka: ["Markov chain text", "Chaîne de Markov", "1st-order Markov generator", "deterministic text synthesis", "bigram word chain", "马尔可夫文本生成"],
    },
  },
  "d4-benford": {
    zh: {
      what: "本福特定律分析（Loi de Benford）统计一组自然数或十进制数值中首位非零数字 `1..9` 的经验分布，并与本福特首位数定律期望分布（`1` 约占 $30.1\\%$、`9` 仅占 $4.6\\%$）逐位对比，常用于财务审计与异常/人工伪造数据检测。",
      principle: "正则匹配文本中全部 `-?\\d+(?:\\.\\d+)?` 数值，剥离正负号与前导零（如 `0.0045` 的首位有效数字为 `4`）后提取首个 `1..9` 数字，纯零项跳过。统计每位 $d \\in \\{1..9\\}$ 的观测百分比并与理论期望 $P(d) = \\log_{10}(1 + 1/d)$ 对照输出。",
      usage: "无参数。直接粘贴包含一批数值的文本（空格、逗号或换行混合皆可）。\n\n```text\n12 19 23 31 45 108 150 290 810\n```",
      tips: [
        "本福特定律适用于跨越多个数量级、自然增长或乘积过程的数据（如城市人口、账单金额）；均匀分布的随机号或固定范围编号（如身份证、身高）不服从本福特定律。",
        "小数如 `0.025` 会跳过 `0.` 后提取首位有效数字 `2`，而非忽略该数。",
        "来源：[dCode Loi de Benford](https://www.dcode.fr/loi-benford)。",
      ],
      formulas: [
        { tex: "P(d) = \\log_{10}\\!\\left(1 + \\frac{1}{d}\\right),\\qquad d \\in \\{1, 2, \\dots, 9\\}", caption: "Benford 首位数概率分布律（Newcomb 1881 / Benford 1938）" },
      ],
      examples: [
        {
          in: "12 19 23 31 45 108 150 290 810",
          out: "1: 观测 44.44% / 期望 30.10% (4/9)\n2: 观测 22.22% / 期望 17.61% (2/9)\n3: 观测 11.11% / 期望 12.49% (1/9)\n4: 观测 11.11% / 期望 9.69% (1/9)\n5: 观测 0.00% / 期望 7.92% (0/9)\n6: 观测 0.00% / 期望 6.69% (0/9)\n7: 观测 0.00% / 期望 5.80% (0/9)\n8: 观测 11.11% / 期望 5.12% (1/9)\n9: 观测 0.00% / 期望 4.58% (0/9)",
          desc: "统计 9 个样本数的首位数字分布并与期望百分比对照。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Benford's law", "Loi de Benford", "本福特定律", "首位数分布", "财务异常检测", "first-digit law"],
    },
    en: {
      what: "Benford's Law analyzer tabulates the empirical distribution of the first significant digit (`1..9`) in numeric data and compares each digit against Benford's logarithmic expectation ($P(1) \\approx 30.1\\%$, $P(9) \\approx 4.6\\%$).",
      principle: "Extracts all `-?\\d+(?:\\.\\d+)?` numbers, strips signs and leading zeros (including `0.00...` before the first non-zero digit), skips pure zeros, and compares observed percentages for digits $1..9$ against $P(d) = \\log_{10}(1 + 1/d)$.",
      usage: "No parameters. Paste numeric values separated by spaces, commas, newlines, or embedded in text.\n\n```text\n12 19 23 31 45 108 150 290 810\n```",
      tips: [
        "Benford's Law applies to scale-invariant datasets spanning multiple orders of magnitude, not uniformly bounded IDs or random draws.",
        "Pure `0` values are excluded from the denominator.",
        "Source: [dCode Benford's Law](https://www.dcode.fr/loi-benford).",
      ],
      formulas: [
        { tex: "P(d) = \\log_{10}\\!\\left(1 + \\frac{1}{d}\\right),\\qquad d \\in \\{1, 2, \\dots, 9\\}", caption: "Benford's leading-digit probability distribution" },
      ],
      examples: [
        {
          in: "12 19 23 31 45 108 150 290 810",
          out: "1: 观测 44.44% / 期望 30.10% (4/9)\n2: 观测 22.22% / 期望 17.61% (2/9)\n3: 观测 11.11% / 期望 12.49% (1/9)\n4: 观测 11.11% / 期望 9.69% (1/9)\n5: 观测 0.00% / 期望 7.92% (0/9)\n6: 观测 0.00% / 期望 6.69% (0/9)\n7: 观测 0.00% / 期望 5.80% (0/9)\n8: 观测 11.11% / 期望 5.12% (1/9)\n9: 观测 0.00% / 期望 4.58% (0/9)",
          desc: "Compares observed leading digits against Benford expectations (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Benford's law", "Loi de Benford", "first-digit law", "leading digit analysis", "fraud detection math", "本福特定律"],
    },
  },
  "d4-confusion": {
    zh: {
      what: "混淆矩阵（Matrice de Confusion）根据逐样本「真实标签,预测标签」配对记录生成多分类混淆矩阵、总体准确率（Accuracy）以及每个类别的精确率（Precision）与召回率（Recall）。",
      principle: "按行读取每条样本，以逗号、分号或空白分隔取前两列 `[actual, predicted]`。收集所有标签按字典序排序构造 $K \\times K$ 计数矩阵（行=真实值，列=预测值）。对每个类别 $l$ 令 $\\mathrm{TP}_l = M_{l,l}$、$\\mathrm{FP}_l = \\sum_{i \\ne l} M_{i,l}$、$\\mathrm{FN}_l = \\sum_{j \\ne l} M_{l,j}$，计算总体准确率及逐类 precision 与 recall（分母为 0 时记 `0.0%`）。",
      usage: "无参数。每行输入一对 `actual,predicted` 标签（逗号、分号或空格分隔）。\n\n```text\ncat,cat\ncat,dog\ndog,dog\ndog,dog\n```",
      tips: [
        "本工具从原始样本对列表统计矩阵；如果手里已经有汇总好的四个整数 `TP,FP,FN,TN`，请直接使用 `d4-precision-recall`。",
        "标签名区分大小写，且同一行超过两列时多余列会被忽略。",
        "来源：[dCode Matrice de Confusion](https://www.dcode.fr/matrice-de-confusion)。",
      ],
      formulas: [
        { tex: "\\mathrm{Precision}_l = \\frac{\\mathrm{TP}_l}{\\mathrm{TP}_l + \\mathrm{FP}_l},\\qquad \\mathrm{Recall}_l = \\frac{\\mathrm{TP}_l}{\\mathrm{TP}_l + \\mathrm{FN}_l}", caption: "各类别的精确率与召回率（宏平均视角）" },
      ],
      examples: [
        {
          in: "cat,cat\ncat,dog\ndog,dog\ndog,dog",
          out: "标签: cat, dog\n矩阵(行=actual,列=predicted):\n\tcat\tdog\ncat\t1\t1\ndog\t0\t2\n准确率: 75.00% (3/4)\ncat: precision 100.0% recall 50.0%\ndog: precision 66.7% recall 100.0%",
          desc: "从 4 条分类样本对生成二分类混淆矩阵及逐类指标。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Confusion matrix", "Matrice de Confusion", "混淆矩阵", "分类评估矩阵", "多分类精确率召回率", "error matrix"],
    },
    en: {
      what: "Confusion matrix builds a multiclass $K \\times K$ confusion matrix from `actual,predicted` pairs and reports overall accuracy alongside per-class precision and recall.",
      principle: "Reads each line split by comma, semicolon, or whitespace as `[actual, predicted]`, sorts unique labels into rows (actual) and columns (predicted), and computes accuracy $\\sum_l M_{l,l}/N$ as well as per-class $\\mathrm{TP}/(\\mathrm{TP}+\\mathrm{FP})$ and $\\mathrm{TP}/(\\mathrm{TP}+\\mathrm{FN})$ (0.0% when denominator is 0).",
      usage: "No parameters. Supply one `actual,predicted` pair per line.\n\n```text\ncat,cat\ncat,dog\ndog,dog\ndog,dog\n```",
      tips: [
        "Accepts raw observation pairs; if you already have aggregated counts `TP,FP,FN,TN`, use `d4-precision-recall`.",
        "Labels are case-sensitive.",
        "Source: [dCode Confusion Matrix](https://www.dcode.fr/matrice-de-confusion).",
      ],
      formulas: [
        { tex: "\\mathrm{Precision}_l = \\frac{\\mathrm{TP}_l}{\\mathrm{TP}_l + \\mathrm{FP}_l},\\qquad \\mathrm{Recall}_l = \\frac{\\mathrm{TP}_l}{\\mathrm{TP}_l + \\mathrm{FN}_l}", caption: "Per-class precision and recall" },
      ],
      examples: [
        {
          in: "cat,cat\ncat,dog\ndog,dog\ndog,dog",
          out: "标签: cat, dog\n矩阵(行=actual,列=predicted):\n\tcat\tdog\ncat\t1\t1\ndog\t0\t2\n准确率: 75.00% (3/4)\ncat: precision 100.0% recall 50.0%\ndog: precision 66.7% recall 100.0%",
          desc: "Builds a 2×2 confusion matrix from 4 labeled samples (headings remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Confusion matrix", "Matrice de Confusion", "error matrix", "classification metrics", "per-class precision recall", "混淆矩阵"],
    },
  },
  "d4-list-stats": {
    zh: {
      what: "列表统计整合八种常见列表聚合统计量：最大值（`max`）、最小值（`min`）、算术均值（`mean`）、几何均值（`geomean`）、加权均值（`weighted`）、中位数（`median`）、任意分位数（`quantile`）与四分位数/四分位距（`quartiles`）。",
      principle: "非加权模式经 `parseNums` 解析数值列表并排序：`geomean` 要求全部为正数并按 $\\exp(\\frac{1}{n}\\sum \\ln x_i)$ 计算以防连乘溢出；`quantile` 使用线性插值位置 $p(n-1)$（$0 \\le p \\le 1$）；`quartiles` 按 Tukey 切分法（奇长度时中位数不纳入上下半区）分别求 Q1、Q2、Q3 及 $\\mathrm{IQR} = Q_3 - Q_1$。`weighted` 模式按行读取 `value,weight` 核算 $\\sum v_i w_i / \\sum w_i$。",
      usage: "参数 `mode` 可选 `mean`（默认）、`max`、`min`、`geomean`、`weighted`、`median`、`quantile`、`quartiles`；`p` 为分位数位置（`0..1`，默认 `0.5`）。`weighted` 模式每行填 `值,权重`。\n\n```text\n1 2 3 4 10\n```",
      tips: [
        "四分位数 `Q1/Q3` 在不同统计教材有多种定义（Tukey 切分 vs 线性插值 `quantile(0.25/0.75)`），本工具 `quartiles` 采用的是不含奇数中位数的 Tukey 切分法（如 5 项 `1 2 3 4 10` 下半 `[1,2]` 得 `Q1=1.5`）。",
        "`geomean` 遇到 `0` 或负数会显式报错。",
        "来源：[dCode Moyenne](https://www.dcode.fr/moyenne)、[Médiane](https://www.dcode.fr/mediane)、[Quartiles](https://www.dcode.fr/calcul-quartiles)。",
      ],
      formulas: [
        { tex: "\\bar{x}_w = \\frac{\\sum_{i=1}^n w_i x_i}{\\sum_{i=1}^n w_i},\\qquad G = \\exp\\!\\left(\\frac{1}{n}\\sum_{i=1}^n \\ln x_i\\right)", caption: "加权算术均值与对数稳定几何平均数" },
      ],
      examples: [
        {
          in: "1 2 3 4 10",
          param: "mode=mean",
          out: "4",
          desc: "计算算术平均值 $(1+2+3+4+10)/5 = 4$。",
          run: { dir: "run", params: { mode: "mean", p: "0.5" }, match: "exact" },
        },
        {
          in: "1 2 3 4 10",
          param: "mode=quartiles",
          out: "Q1=1.5 Q2=3 Q3=7 IQR=5.5",
          desc: "按 Tukey 切分求四分位数与四分位距。",
          run: { dir: "run", params: { mode: "quartiles", p: "0.5" }, match: "exact" },
        },
      ],
      aka: ["List statistics", "Moyenne Médiane Quartiles", "列表统计", "加权平均", "几何平均", "分位数计算"],
    },
    en: {
      what: "List statistics computes eight numerical summaries: `max`, `min`, `mean`, `geomean`, `weighted` mean, `median`, linear `quantile`, and `quartiles` (Q1/Q2/Q3/IQR).",
      principle: "`geomean` requires strictly positive inputs and uses $\\exp(\\frac{1}{n}\\sum\\ln x_i)$ to avoid overflow. `quantile` linearly interpolates at index $p(n-1)$ ($0 \\le p \\le 1$). `quartiles` uses Tukey hinges (excluding the median when $n$ is odd). `weighted` expects `value,weight` pairs per line.",
      usage: "Parameters: `mode` (`mean` default, `max`, `min`, `geomean`, `weighted`, `median`, `quantile`, `quartiles`) and `p` (`0..1`, default `0.5`).\n\n```text\n1 2 3 4 10\n```",
      tips: [
        "Note that `quartiles` uses Tukey's split rather than `quantile` linear interpolation at 0.25/0.75.",
        "`geomean` rejects zero or negative values; `weighted` rejects zero total weight.",
        "Sources: [dCode Mean](https://www.dcode.fr/moyenne), [Median](https://www.dcode.fr/mediane) & [Quartiles](https://www.dcode.fr/calcul-quartiles).",
      ],
      formulas: [
        { tex: "\\bar{x}_w = \\frac{\\sum_{i=1}^n w_i x_i}{\\sum_{i=1}^n w_i},\\qquad G = \\exp\\!\\left(\\frac{1}{n}\\sum_{i=1}^n \\ln x_i\\right)", caption: "Weighted arithmetic mean and geometric mean" },
      ],
      examples: [
        {
          in: "1 2 3 4 10",
          param: "mode=mean",
          out: "4",
          desc: "Arithmetic mean is 4.",
          run: { dir: "run", params: { mode: "mean", p: "0.5" }, match: "exact" },
        },
        {
          in: "1 2 3 4 10",
          param: "mode=quartiles",
          out: "Q1=1.5 Q2=3 Q3=7 IQR=5.5",
          desc: "Tukey quartiles and interquartile range.",
          run: { dir: "run", params: { mode: "quartiles", p: "0.5" }, match: "exact" },
        },
      ],
      aka: ["List statistics", "Moyenne Médiane Quartiles", "geometric mean", "weighted average", "quartiles IQR", "列表统计"],
    },
  },
  "d4-metaphone": {
    zh: {
      what: "Metaphone 语音编码是 Lawrence Philips 于 1990 年提出的英语发音索引算法，通过合并同音辅音组合、静音字母与非首元音来识别读音相近的英文单词（较 Soundex 更贴近英语拼写发音规律）。",
      principle: "先剥离重音转大写仅保留 `A-Z`：去除词首静音字母（`AE/GN/KN/PN/WR` 去首字，`WH`→`W`，`X`→`S`）；随后遍历字符，跳过非 `C` 的连续重复字母，丢弃词中元音仅留词首元音，并将 `PH→F`、`SH/SIO/SIA/CH/CIA→X`、`TH→0`（数字零代表齿擦音 `/θ/`）、`DG(I/E/Y)→J`、`C(I/E/Y)→S`、`C→K`、`Q→K`、`V→F`、`X→KS`、`Z→S` 等规则化简。",
      usage: "无参数。输入单个或多个英文单词，逐词输出 Metaphone 语音码。\n\n```text\nKnight Smith\n```",
      tips: [
        "输出中的 `0`（数字零）不是字母 `O`，而是经典 Metaphone 专门用来表示 `th` 发音的符号（如 `Smith → SM0`）。",
        "针对英语拼写习惯设计（法语、德语或中文拼音仅作粗略近似），且编码为多对一不可逆归并。",
        "来源：[dCode Clé Metaphone](https://www.dcode.fr/cle-metaphone)。",
      ],
      examples: [
        {
          in: "Knight Smith",
          out: "Knight → NT\nSmith → SM0",
          desc: "`Knight` 去掉静音 `K` 与 `gh` 得 `NT`；`Smith` 的 `th` 映射为 `0`。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Metaphone", "Clé Metaphone", "Metaphone语音编码", "英语同音编码", "Lawrence Philips Metaphone", "phonetic key"],
    },
    en: {
      what: "Metaphone is a phonetic algorithm published by Lawrence Philips in 1990 to index English words by pronunciation, improving on Soundex with multi-letter rules (`PH→F`, `KN→N`, `TH→0`).",
      principle: "Strips accents to uppercase `A-Z`, drops silent initial prefixes (`AE/GN/KN/PN/WR`), collapses `WH→W` and initial `X→S`, drops repeated letters (except `CC`), drops non-initial vowels, and applies classic English consonant-cluster rules (`TH→0`, `SH/CH/CIA→X`, `PH→F`, `Q→K`, `V→F`, `X→KS`, `Z→S`).",
      usage: "No parameters. Enter one or more English words.\n\n```text\nKnight Smith\n```",
      tips: [
        "The digit `0` in Metaphone output represents the `th` sound (e.g., `Smith → SM0`), not the letter `O`.",
        "Tailored to English orthography; non-English words are only approximated.",
        "Source: [dCode Metaphone Key](https://www.dcode.fr/cle-metaphone).",
      ],
      examples: [
        {
          in: "Knight Smith",
          out: "Knight → NT\nSmith → SM0",
          desc: "Drops silent K and gh in Knight; maps th to 0 in Smith.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Metaphone", "Clé Metaphone", "phonetic encoding", "English sound code", "Lawrence Philips", "Metaphone语音编码"],
    },
  },
  "d4-char-count": {
    zh: {
      what: "字符分类统计（Nombre de Caractères）按 Unicode 属性统计文本中的字母、数字、空白、标点、总 Unicode 码点数以及 UTF-8 编码后的实际字节数。",
      principle: "通过 `[...String(t)]` 拆分全部 Unicode 码位（代理对计 1 个码点），分别用 `/\\p{L}/u`、`/\\p{N}/u`、`/\\s/u`、`/\\p{P}/u` 统计四大类计数，同时调用 `new TextEncoder().encode(s).length` 精确测量 UTF-8 字节长度。",
      usage: "无参数。直接输入任意 UTF-8 文本。\n\n```text\nHi 123!\n```",
      tips: [
        "货币符号、数学运算符和 Emoji（`\\p{S}`）及控制符（`\\p{C}`）不计入前四类，但会计入总码点数与 UTF-8 字节数，因此前四类之和可能小于总码点数。",
        "对比码点数与 UTF-8 字节数可以直观判断文本是否包含非 ASCII 多字节字符或隐形控制码。",
        "来源：[dCode Nombre de Caractères](https://www.dcode.fr/compter-caracteres-lettres-texte)。",
      ],
      examples: [
        {
          in: "Hi 123!",
          out: "字母: 2\n数字: 3\n空白: 1\n标点: 1\n码点数: 7\nUTF-8 字节数: 7",
          desc: "纯 ASCII 文本码点数等于 UTF-8 字节数。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Character count", "Nombre de Caractères", "字符分类统计", "UTF-8字节统计", "码点计数", "Unicode stats"],
    },
    en: {
      what: "Character classifier counts letters, digits, whitespace, punctuation, total Unicode code points, and encoded UTF-8 byte length.",
      principle: "Splits by Unicode code point `[...String(t)]`, counts `\\p{L}`, `\\p{N}`, `\\s`, and `\\p{P}` categories, and measures exact UTF-8 byte length via `TextEncoder`.",
      usage: "No parameters. Enter any UTF-8 text.\n\n```text\nHi 123!\n```",
      tips: [
        "Symbols (`\\p{S}`, e.g. `+`, `=`, emoji) and control characters (`\\p{C}`) are included in code-point and byte totals even though they are outside the first four buckets.",
        "Comparing code points vs. UTF-8 bytes quickly reveals multi-byte or invisible Unicode characters.",
        "Source: [dCode Character Count](https://www.dcode.fr/compter-caracteres-lettres-texte).",
      ],
      examples: [
        {
          in: "Hi 123!",
          out: "字母: 2\n数字: 3\n空白: 1\n标点: 1\n码点数: 7\nUTF-8 字节数: 7",
          desc: "Classifies characters and reports UTF-8 byte count (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Character count", "Nombre de Caractères", "UTF-8 byte count", "code point counter", "Unicode category count", "字符分类统计"],
    },
  },
  "d4-numbers-ending": {
    zh: {
      what: "以指定数字结尾的数（Nombres Finissant Par…）在 $[0, \\max]$ 范围内枚举十进制表示以给定数字后缀 `suffix` 结尾的非负整数。",
      principle: "解析非负上限 `max`（范围 $0..10^9$）与纯数字后缀 `suffix`（默认 `7`）。从 `0` 起枚举 `i <= max`，检查 `String(i).endsWith(suffix)`，最多输出前 `1000` 个匹配项。",
      usage: "参数 `max`（上限，默认 `100`，非空时优先于主输入）与 `suffix`（十进制后缀串，默认 `7`）。\n\n```text\nmax=50, suffix=7\n```",
      tips: [
        "注意输出数量硬上限为 `1000` 个（如 `max=100000, suffix=7` 只返回前 1000 个即 `7..9997`），不是无限枚举。",
        "由于代码使用 `Number((p && p.max) || String(t || '100'))`，`max` 参数非空时会覆盖主框输入的数字；若想用主框控制上限请保持参数 `max` 为空。",
        "来源：[dCode Nombres Finissant Par](https://www.dcode.fr/nombres-finissant-par-certains-chiffres)。",
      ],
      examples: [
        {
          in: "50",
          param: "max=50, suffix=7",
          out: "7, 17, 27, 37, 47",
          desc: "列出 $0..50$ 内以 `7` 结尾的整数。",
          run: { dir: "run", params: { max: "50", suffix: "7" }, match: "exact" },
        },
      ],
      aka: ["Numbers ending with", "Nombres Finissant Par", "指定结尾数字", "尾数筛选", "decimal suffix numbers", "numbers ending in digit"],
    },
    en: {
      what: "Numbers ending with a suffix enumerates non-negative integers in $[0, \\max]$ whose decimal string ends with `suffix`, up to 1,000 results.",
      principle: "Validates `max` ($0..10^9$) and digit-only `suffix` (default `7`), scanning $0 \\le i \\le \\max$ for `String(i).endsWith(suffix)` until `out.length === 1000`.",
      usage: "Parameters: `max` (default `100`, overrides primary input when set) and `suffix` (digits only, default `7`).\n\n```text\nmax=50, suffix=7\n```",
      tips: [
        "Results are capped at the first 1,000 matches.",
        "Leave parameter `max` empty if supplying the upper bound in the primary input box.",
        "Source: [dCode Numbers Ending With](https://www.dcode.fr/nombres-finissant-par-certains-chiffres).",
      ],
      examples: [
        {
          in: "50",
          param: "max=50, suffix=7",
          out: "7, 17, 27, 37, 47",
          desc: "Lists integers from 0 to 50 ending in 7.",
          run: { dir: "run", params: { max: "50", suffix: "7" }, match: "exact" },
        },
      ],
      aka: ["Numbers ending with", "Nombres Finissant Par", "decimal suffix filter", "trailing digits", "integer suffix list", "指定结尾数字"],
    },
  },
  "d4-odd-even": {
    zh: {
      what: "奇数 / 偶数分类（Nombres Pairs ou Impairs）把输入的一批数值拆分为奇数与偶数两组并统计各自个数。",
      principle: "调用 `parseNums` 解析空白、逗号或分号分隔的数字：满足 `Math.abs(x % 2) === 1` 归入奇数（兼容负奇数如 `-3`），满足 `x % 2 === 0` 归入偶数（含 `0`），非整数小数两项均不满足会被跳过。",
      usage: "无参数。输入以空格、逗号、分号或换行分隔的数字列表。\n\n```text\n1 2 3 4 5 6\n```",
      tips: [
        "超过 JavaScript 安全整数范围（$> 2^{53}-1$）的极大整数在 `Number` 精度下末位可能失去奇偶分辨能力；普通小数因余数非 0 或 1 会被略过。",
        "负奇数因 `Math.abs(-3 % 2) === 1` 仍能被正确归类为奇数。",
        "来源：[dCode Pair ou Impair](https://www.dcode.fr/pair-impair)。",
      ],
      examples: [
        {
          in: "1 2 3 4 5 6",
          out: "奇数 (3): 1, 3, 5\n偶数 (3): 2, 4, 6",
          desc: "将 1..6 拆分为奇数与偶数列表并计数。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Odd and even", "Nombres Pairs ou Impairs", "奇偶分类", "奇数偶数", "parity split", "even odd filter"],
    },
    en: {
      what: "Odd/even classifier partitions a list of numbers into odd and even groups with counts.",
      principle: "Parses numbers via `parseNums`, classifying `Math.abs(x % 2) === 1` as odd (handling negative odd integers) and `x % 2 === 0` as even; non-integer decimals fall into neither group.",
      usage: "No parameters. Enter numbers separated by spaces, commas, semicolons, or newlines.\n\n```text\n1 2 3 4 5 6\n```",
      tips: [
        "Integers exceeding `Number.MAX_SAFE_INTEGER` ($2^{53}-1$) lose least-significant-bit precision.",
        "Non-integer floats are silently skipped because `x % 2` is neither 0 nor $\\pm 1$.",
        "Source: [dCode Even or Odd](https://www.dcode.fr/pair-impair).",
      ],
      examples: [
        {
          in: "1 2 3 4 5 6",
          out: "奇数 (3): 1, 3, 5\n偶数 (3): 2, 4, 6",
          desc: "Splits 1..6 into odd and even sets (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Odd even split", "Nombres Pairs ou Impairs", "parity classifier", "even and odd numbers", "integer parity", "奇偶分类"],
    },
  },
  "d4-common-substr": {
    zh: {
      what: "最长公共子串（Point Commun）计算两段文本之间的最长连续公共子串及其精确字符长度。",
      principle: "按分隔符 `sep`（默认 `---`）切出文本 A 与文本 B（不自动裁剪两段文本内部的空格与换行，若其中一段为空则报错），随后执行滚动 DP `longestCommonSubstr(a, b)`（受 $|A|\\cdot|B| \\le 4\\times 10^6$ 预算限制）。",
      usage: "界面提供双槽 `A` 与 `B`；单框输入用 `sep`（默认 `---`）分隔两段文本。\n\n```text\nABCDEF\n---\nZBCDXY\n```",
      tips: [
        "与 `txt-common` 的差异：本工具默认分隔符为 `---`（双槽自动适配），且不会对两段文本做 `.trim()`，因此末尾换行或空格也会参与最长子串匹配。",
        "字符乘积超过 $4\\times 10^6$ 时显式报错。",
        "来源：[dCode Point Commun](https://www.dcode.fr/point-commun)。",
      ],
      formulas: [
        { tex: "\\max\\{\\,|s| : s \\sqsubseteq A \\land s \\sqsubseteq B\\,\\}", caption: "两字符串之间的最长连续公共子串长度" },
      ],
      examples: [
        {
          in: "ABCDEF\n---\nZBCDXY",
          param: "sep=---",
          out: "长度: 3\n最长公共子串: BCD",
          desc: "提取双槽文本共有连续子串 `BCD`。",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "ABCDEF", B: "ZBCDXY" }, match: "exact" },
        },
      ],
      aka: ["Common substring", "Point Commun", "最长公共子串", "双槽公共片段", "longest shared substring", "LCS contiguous"],
    },
    en: {
      what: "Longest common substring finds the longest contiguous substring shared between texts A and B along with its length.",
      principle: "Splits A and B on `sep` (default `---`) without trimming internal whitespace, requires both to be non-empty, and executes rolling-array DP `longestCommonSubstr(a, b)` (bounded at $|A|\\cdot|B| \\le 4\\times 10^6$).",
      usage: "Uses dual slots `A` and `B` (or single box separated by `sep`, default `---`).\n\n```text\nABCDEF\n---\nZBCDXY\n```",
      tips: [
        "Unlike `txt-common`, inputs are not trimmed before comparison, so spaces/newlines participate in matching.",
        "Throws a budget error if $|A|\\cdot|B| > 4\\times 10^6$.",
        "Source: [dCode Common Point](https://www.dcode.fr/point-commun).",
      ],
      formulas: [
        { tex: "\\max\\{\\,|s| : s \\sqsubseteq A \\land s \\sqsubseteq B\\,\\}", caption: "Maximum length of a contiguous common substring" },
      ],
      examples: [
        {
          in: "ABCDEF\n---\nZBCDXY",
          param: "sep=---",
          out: "长度: 3\n最长公共子串: BCD",
          desc: "Finds BCD across slots A and B (labels remain Chinese).",
          run: { dir: "run", params: { sep: "---" }, fields: { A: "ABCDEF", B: "ZBCDXY" }, match: "exact" },
        },
      ],
      aka: ["Common substring", "Point Commun", "longest common substring", "shared substring", "substring overlap", "最长公共子串"],
    },
  },
  "d4-precision-recall": {
    zh: {
      what: "精确率 / 召回率 / 敏感度 / 特异度计算器根据二分类混淆矩阵的四个非负整数 `TP, FP, FN, TN`，一次性计算 Precision、Recall（Sensitivity）、Specificity、$F_1$ 分数与 Accuracy。",
      principle: "严格要求输入恰为 4 个非负整数（顺序 `TP, FP, FN, TN`）。按标准二分类指标公式计算并保留两位小数百分比；当某个指标分母为 0 时显式报告「无定义（分母 0）」，不静默输出 `NaN` 或 `0%`。",
      usage: "无参数。按 `TP, FP, FN, TN` 顺序输入 4 个非负整数（空格或逗号分隔）。\n\n```text\n80, 10, 20, 90\n```",
      tips: [
        "务必核对输入顺序为 `TP, FP, FN, TN`（真阳、假阳、假阴、真阴）；若输入只有样本原始标签对而非汇总计数，请用 `d4-confusion`。",
        "Recall（召回率）与 Sensitivity（敏感度/真阳率）是同一指标。",
        "来源：[dCode Précision et Rappel](https://www.dcode.fr/precision-rappel) 与 [Sensibilité et Spécificité](https://www.dcode.fr/sensibilite-specificite)。",
      ],
      formulas: [
        { tex: "\\mathrm{Precision} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FP}},\\quad \\mathrm{Recall} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FN}},\\quad \\mathrm{Spec} = \\frac{\\mathrm{TN}}{\\mathrm{TN}+\\mathrm{FP}}", caption: "二分类精确率、召回率与特异度" },
        { tex: "F_1 = \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}},\\qquad \\mathrm{Acc} = \\frac{\\mathrm{TP}+\\mathrm{TN}}{\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}+\\mathrm{TN}}", caption: "F1 调和平均分数与总体准确率" },
      ],
      examples: [
        {
          in: "80, 10, 20, 90",
          out: "precision = 88.89%\nrecall / sensitivity = 80.00%\nspecificity = 90.00%\nF1 = 84.21%\naccuracy = 85.00%",
          desc: "由 TP=80, FP=10, FN=20, TN=90 计算二分类全部核心指标。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Precision and recall", "Précision et Rappel", "Sensibilité Spécificité", "F1 score", "二分类指标", "精确率召回率"],
    },
    en: {
      what: "Precision, recall, sensitivity & specificity calculator computes Precision, Recall (Sensitivity), Specificity, $F_1$-score, and Accuracy from four non-negative integers `TP, FP, FN, TN`.",
      principle: "Requires exactly 4 non-negative integers in order `(TP, FP, FN, TN)`. Evaluates each metric as a two-decimal percentage, explicitly reporting zero-denominator cases as undefined instead of `NaN`.",
      usage: "No parameters. Enter `TP, FP, FN, TN` separated by commas or whitespace.\n\n```text\n80, 10, 20, 90\n```",
      tips: [
        "Input order is fixed as `TP, FP, FN, TN`; use `d4-confusion` if you have raw `actual,predicted` pairs.",
        "Recall and Sensitivity are mathematically identical ($\\mathrm{TP}/(\\mathrm{TP}+\\mathrm{FN})$).",
        "Sources: [dCode Precision & Recall](https://www.dcode.fr/precision-rappel) & [Sensitivity & Specificity](https://www.dcode.fr/sensibilite-specificite).",
      ],
      formulas: [
        { tex: "\\mathrm{Precision} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FP}},\\quad \\mathrm{Recall} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FN}},\\quad \\mathrm{Spec} = \\frac{\\mathrm{TN}}{\\mathrm{TN}+\\mathrm{FP}}", caption: "Binary classification precision, recall, and specificity" },
        { tex: "F_1 = \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}},\\qquad \\mathrm{Acc} = \\frac{\\mathrm{TP}+\\mathrm{TN}}{\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}+\\mathrm{TN}}", caption: "F1 score and accuracy" },
      ],
      examples: [
        {
          in: "80, 10, 20, 90",
          out: "precision = 88.89%\nrecall / sensitivity = 80.00%\nspecificity = 90.00%\nF1 = 84.21%\naccuracy = 85.00%",
          desc: "Computes all five metrics for TP=80, FP=10, FN=20, TN=90.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Precision and recall", "Précision et Rappel", "sensitivity specificity", "F1 score calculator", "binary classifier metrics", "精确率召回率"],
    },
  },
  "d4-lang-detect": {
    zh: {
      what: "语言识别（Reconnaissance de Langue）基于英语（EN）、法语（FR）、西班牙语（ES）、德语（DE）与意大利语（IT）五种西欧语言的高频停用词命中率进行语种打分，输出前三候选。",
      principle: "分词后剥离重音并统一转小写（要求至少 3 个词），将所有词与内置五套约 60–100 词的常见停用词表（如 `the/be/to/of`、`le/la/les/de`、`el/la/los`、`der/die/das`、`il/lo/la`）逐一比对，计算命中词数占总词数比例并降序输出前 3 名。",
      usage: "无参数。输入至少包含 3 个单词的文本。\n\n```text\nthe quick brown fox and the lazy dog\n```",
      tips: [
        "仅支持 EN/FR/ES/DE/IT 五种语言且依赖高频功能词/虚词；极短句、专有名词表或纯中文/俄文等非支持语种会全部评分为 `0.0%`。",
        "由于对比前先剥离重音，法语/西语/意语部分共有词根（如 `la`, `de`, `in`, `no`）在短文本中可能同时命中多门语言。",
        "来源：[dCode Reconnaissance de Langue](https://www.dcode.fr/reconnaissance-langue)。",
      ],
      examples: [
        {
          in: "the quick brown fox and the lazy dog",
          out: "英语 EN: 37.5%\n法语 FR: 0.0%\n西班牙语 ES: 0.0%",
          desc: "8 词中有 3 个英文停用词（`the`, `and`, `the`）命中，占比 $37.5\\%$。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Language detection", "Reconnaissance de Langue", "语言识别", "语种检测", "停用词语言分类", "EN FR ES DE IT detect"],
    },
    en: {
      what: "Language detector scores text against built-in stopword lists for five European languages—English (EN), French (FR), Spanish (ES), German (DE), and Italian (IT)—and returns the top three candidates.",
      principle: "Tokenizes words, strips accents, lowercases (requiring at least 3 words), computes the fraction of tokens present in each language's ~60–100 stopword set, and prints the top 3 scores.",
      usage: "No parameters. Enter text containing at least 3 words.\n\n```text\nthe quick brown fox and the lazy dog\n```",
      tips: [
        "Only EN, FR, ES, DE, and IT are supported; unsupported languages or content-word-only snippets score 0.0%.",
        "Accent stripping means short Romance-language inputs may overlap on shared particles like `de` or `la`.",
        "Source: [dCode Language Recognition](https://www.dcode.fr/reconnaissance-langue).",
      ],
      examples: [
        {
          in: "the quick brown fox and the lazy dog",
          out: "英语 EN: 37.5%\n法语 FR: 0.0%\n西班牙语 ES: 0.0%",
          desc: "3 of 8 words (the, and, the) match English stopwords (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Language detector", "Reconnaissance de Langue", "stopword language ID", "detect EN FR ES DE IT", "text language guesser", "语言识别"],
    },
  },
  "d4-sign": {
    zh: {
      what: "正负号判定（Signe Positif/Négatif）对列表中的每个实数判定其符号属性（正数 `+`、负数 `-` 或零），常用于批量校验带符号测量序列。",
      principle: "调用 `parseNums` 切分空白、逗号或分号分隔的浮点数，逐个判断 `x > 0`、`x < 0` 或 `x === 0`（`-0` 亦按 `零` 输出）。",
      usage: "无参数。输入以空格、逗号、分号或换行分隔的一批数字。\n\n```text\n-5 0 42\n```",
      tips: [
        "非数字单词会被 `parseNums` 过滤，至少需包含一个有效有限数值。",
        "科学记数法（如 `1e-3`、`-2.5e4`）也能被正常识别并判定正负。",
        "来源：[dCode Signe Positif ou Négatif](https://www.dcode.fr/signe-positif-negatif)。",
      ],
      examples: [
        {
          in: "-5 0 42",
          out: "-5: 负 (-)\n0: 零\n42: 正 (+)",
          desc: "逐个判定负数、零与正数。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Sign check", "Signe Positif Négatif", "正负号判定", "符号函数", "sgn function", "positive negative zero"],
    },
    en: {
      what: "Number sign checker classifies each number in a list as positive (`+`), negative (`-`), or zero.",
      principle: "Parses numbers via `parseNums` and tests `x > 0`, `x < 0`, or zero (including `-0`).",
      usage: "No parameters. Enter numbers separated by spaces, commas, semicolons, or newlines.\n\n```text\n-5 0 42\n```",
      tips: [
        "Scientific notation such as `-2.5e4` is parsed accurately.",
        "Non-numeric tokens are filtered out; at least one finite number is required.",
        "Source: [dCode Positive/Negative Sign](https://www.dcode.fr/signe-positif-negatif).",
      ],
      examples: [
        {
          in: "-5 0 42",
          out: "-5: 负 (-)\n0: 零\n42: 正 (+)",
          desc: "Identifies negative, zero, and positive signs (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Sign checker", "Signe Positif Négatif", "signum function", "positive negative check", "number sign", "正负号判定"],
    },
  },
  "d4-simplify-frac": {
    zh: {
      what: "有理式化简（Simplificateur d'Expressions Rationnelles）使用任意精度 `BigInt` 对含分数、小数与括号的四则算式精确求值并化简为最简既约分数 `n/d`（整数输出 `n/1`）。",
      principle: "复用精确有理数解析器 `parseFracExpr`（支持 `+ - * /`、括号、负号及十进制小数自动转分数），每步通过 `BigInt` 欧几里得 `gcd` 约分并保持分母为正，最后直接返回 `v.n + '/' + v.d`（不附带浮点近似）。不支持含未知数变量（如 `x`）的符号代数化简。",
      usage: "无参数。输入纯数值有理算式（长度上限 20000 字符）。\n\n```text\n2/4 + 1/6\n```",
      tips: [
        "与 `d4-expr-frac` 相比，本工具只输出纯最简分数串（如整数 2 输出 `2/1`），适合直接拿结果做进一步精确运算。",
        "仅针对常数值算式，不支持变量多项式约分（如 `(x^2-1)/(x-1)`）。",
        "来源：[dCode Simplificateur d'Expressions Rationnelles](https://www.dcode.fr/simplification-expressions-rationnelles)。",
      ],
      formulas: [
        { tex: "\\frac{a}{b} \\longrightarrow \\frac{a / \\gcd(|a|, b)}{b / \\gcd(|a|, b)},\\qquad b > 0", caption: "既约分数标准化表示" },
      ],
      examples: [
        {
          in: "2/4 + 1/6",
          out: "2/3",
          desc: "精确通分相加并约分为最简分数 `2/3`。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Simplify fraction", "Simplificateur d'Expressions Rationnelles", "有理式化简", "分数约分", "既约分数", "reduce fraction"],
    },
    en: {
      what: "Rational expression simplifier evaluates constant arithmetic expressions containing fractions, decimals, and parentheses using exact `BigInt` rationals and outputs the reduced fraction `n/d`.",
      principle: "Uses `parseFracExpr` (`+ - * /`, parentheses, decimals converted to base-10 rationals) with Euclidean `BigInt` GCD reduction after every operation and positive denominator normalization. Does not simplify symbolic variables.",
      usage: "No parameters. Enter a constant rational expression (max 20,000 chars).\n\n```text\n2/4 + 1/6\n```",
      tips: [
        "Whole integers print with denominator 1 (e.g. `2/1`), unlike `d4-expr-frac` which also prints decimal approximations.",
        "Symbolic polynomial variables like `x` are rejected.",
        "Source: [dCode Rational Simplifier](https://www.dcode.fr/simplification-expressions-rationnelles).",
      ],
      formulas: [
        { tex: "\\frac{a}{b} \\longrightarrow \\frac{a / \\gcd(|a|, b)}{b / \\gcd(|a|, b)},\\qquad b > 0", caption: "Reduced rational canonical form" },
      ],
      examples: [
        {
          in: "2/4 + 1/6",
          out: "2/3",
          desc: "Adds and reduces fractions to lowest terms.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Simplify fraction", "Simplificateur d'Expressions Rationnelles", "reduce fraction", "exact rational simplify", "GCD fraction", "有理式化简"],
    },
  },
  "d4-soundex": {
    zh: {
      what: "Soundex 语音编码（美国国家档案馆标准美式 Soundex）由 Robert C. Russell 与 Margaret King Odell 于 1918 年发明，将英文姓氏与单词压缩为「1 位首字母 + 3 位数字」的定长音近索引码。",
      principle: "剥离重音转大写保留 `A-Z`，保留首字母 `w[0]`。对其余字母查美式六组辅音表（`1: BFPV`, `2: CGJKQSXZ`, `3: DT`, `4: L`, `5: MN`, `6: R`；元音 `AEIOUY` 记空），相邻同码去重；特别遵循美式 H/W 规则：`H` 与 `W` 不更新 `prev`，因此中间仅隔 `H` 或 `W` 的同码辅音（如 `Ashcraft` 的 `s` 与 `c` 均为 `2`）视作同组折叠而不重复编码，最后右侧补 `0` 或截断至 4 位。",
      usage: "无参数。输入单个或多个英文单词，逐词输出 4 位 Soundex 编码。\n\n```text\nRobert Rupert Ashcraft\n```",
      tips: [
        "`Robert` 与 `Rupert` 同为 `R163`，`Ashcraft` 为 `A261`（若用不区分 H/W 的简化变体 `Ashcraft` 会误得 `A226`）。",
        "首字母若为非英语重音字母会先被 NFD 剥离重音后再映射；不同语言的拼写规则与美式发音差异较大。",
        "来源：[dCode Clé Soundex](https://www.dcode.fr/cle-soundex)。",
      ],
      examples: [
        {
          in: "Robert Rupert Ashcraft",
          out: "Robert → R163\nRupert → R163\nAshcraft → A261",
          desc: "演示同音姓氏同码以及 H/W 穿透合并规则（`Ashcraft` 得 `A261`）。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Soundex", "Clé Soundex", "Soundex语音编码", "美式Soundex", "NARA Soundex", "phonetic surname code"],
    },
    en: {
      what: "Soundex is the classic 1918 Russell–Odell American phonetic algorithm (standardized by US NARA) that indexes surnames and words into a 4-character code: initial letter plus 3 digits.",
      principle: "Strips accents to uppercase `A-Z`, keeps `w[0]`, and maps consonants (`1:BFPV`, `2:CGJKQSXZ`, `3:DT`, `4:L`, `5:MN`, `6:R`). Consecutive identical codes collapse; crucially, `H` and `W` do not reset `prev` (so `s` and `c` in `Ashcraft` merge into a single `2`), whereas vowels (`AEIOUY`) separate equal codes. Pads with `0` or truncates to 4 characters.",
      usage: "No parameters. Enter one or more words.\n\n```text\nRobert Rupert Ashcraft\n```",
      tips: [
        "Follows US NARA H/W coalescence (`Ashcraft → A261`, while `Robert` and `Rupert` both yield `R163`).",
        "Designed for English surnames; French or non-English spellings are only approximated.",
        "Source: [dCode Soundex Key](https://www.dcode.fr/cle-soundex).",
      ],
      examples: [
        {
          in: "Robert Rupert Ashcraft",
          out: "Robert → R163\nRupert → R163\nAshcraft → A261",
          desc: "Demonstrates equivalent codes (R163) and the NARA H/W rule on Ashcraft.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Soundex", "Clé Soundex", "American Soundex", "NARA Soundex", "phonetic indexing", "Soundex语音编码"],
    },
  },
  "d4-strip-spaces": {
    zh: {
      what: "删除空格（Suppression des Espaces）清理文本中的空白字符：支持删除全部空白（含换行）、仅删行内空白保留换行，或把所有连续空白压缩成单个空格。",
      principle: "`all` 模式执行 `s.replace(/\\s+/g, '')`；`inline` 模式按行切分并对每行执行 `l.replace(/[^\\S\\r\\n]+/g, '')`（清除空格与制表符但保留行结构）；`squash` 模式将任意连续空白（含换行）压为单个空格 `' '` 并 `.trim()`。",
      usage: "参数 `mode` 可选 `all`（删除全部空白，默认）、`inline`（仅删行内空白）、`squash`（连续空白压成一个空格）。\n\n```text\n  hello   world \n next  line \n```",
      tips: [
        "与 `txt-despace` 相比，本工具 `squash` 会把换行也压进单空格变成单行输出，而 `txt-despace` 的 `squeeze` 模式保留换行。",
        "`inline` 不会删除换行符，适合清理多行十六进制或矩阵每行内部的空格对齐。",
        "来源：[dCode Suppression des Espaces](https://www.dcode.fr/suppression-espaces)。",
      ],
      examples: [
        {
          in: "  hello   world \n next  line ",
          param: "mode=squash",
          out: "hello world next line",
          desc: "将连续空格与换行全部压成单空格并裁剪首尾。",
          run: { dir: "run", params: { mode: "squash" }, match: "exact" },
        },
        {
          in: "  hello   world \n next  line ",
          param: "mode=inline",
          out: "helloworld\nnextline",
          desc: "仅清除每行内空白，保留换行结构。",
          run: { dir: "run", params: { mode: "inline" }, match: "exact" },
        },
      ],
      aka: ["Strip spaces", "Suppression des Espaces", "删除空格", "压缩空白为单空格", "行内去空白", "whitespace remover"],
    },
    en: {
      what: "Space stripper removes all whitespace, strips horizontal whitespace per line while keeping newlines, or squashes all whitespace runs into single spaces.",
      principle: "`all` removes `/\\s+/g`; `inline` runs `/[^\\S\\r\\n]+/g` on each line individually; `squash` replaces `/\\s+/g` (including newlines) with `' '` and trims.",
      usage: "Parameter `mode` selects `all` (default), `inline`, or `squash`.\n\n```text\n  hello   world \n next  line \n```",
      tips: [
        "`squash` collapses newlines into spaces, producing a single line (use `txt-despace` `squeeze` to preserve line breaks).",
        "`inline` is handy for stripping spacing within multiline hex/cipher blocks without merging lines.",
        "Source: [dCode Space Removal](https://www.dcode.fr/suppression-espaces).",
      ],
      examples: [
        {
          in: "  hello   world \n next  line ",
          param: "mode=squash",
          out: "hello world next line",
          desc: "Collapses all whitespace runs into single spaces.",
          run: { dir: "run", params: { mode: "squash" }, match: "exact" },
        },
        {
          in: "  hello   world \n next  line ",
          param: "mode=inline",
          out: "helloworld\nnextline",
          desc: "Strips horizontal whitespace while preserving line breaks.",
          run: { dir: "run", params: { mode: "inline" }, match: "exact" },
        },
      ],
      aka: ["Strip spaces", "Suppression des Espaces", "remove whitespace", "squash spaces", "inline whitespace strip", "删除空格"],
    },
  },
  "d4-syllables": {
    zh: {
      what: "音节切分（Séparateur de Syllabes）对单词按元音组与后续辅音的启发式正交规则插入连字符 `-`，给出近似音节切分结果（不保证符合标准词典音节边界）。",
      principle: "提取 `wordsOf(t)` 词表：长度 $\\le 3$ 的短词原样保留；较长词先转小写，再通过正则 `/([aeiouy]+)([bcdfghjklmnpqrstvwxz])([bcdfghjklmnpqrstvwxz]?)(?=[aeiouy])/g` 在 `V+C[C]?V` 模式后插入 `-`（即在元音组与辅音后、下一元音前断开）。每词一行输出。",
      usage: "无参数。输入一个或多个英文/拉丁单词。\n\n```text\ncomputer cryptography\n```",
      tips: [
        "本工具是纯启发式正则表达式切分（非词典查表，也不等同于语言学最大节首原则或各站专有切分库），遇到辅音连缀（如 `str`/`th`）或哑音尾 `e` 时会与词典音节不同。",
        "由于正则先执行 `.toLowerCase()`，长度 $> 3$ 的单词输出均为小写。",
        "来源：[dCode Séparateur de Syllabes](https://www.dcode.fr/separateur-syllabes)。",
      ],
      examples: [
        {
          in: "computer cryptography",
          out: "com-put-er\ncryp-tog-rap-hy",
          desc: "按元音簇与后续辅音规则对两个单词做启发式连字符切分。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Syllable separator", "Séparateur de Syllabes", "音节切分", "单词分音节", "hyphenation heuristic", "syllabification"],
    },
    en: {
      what: "Syllable splitter inserts hyphens (`-`) heuristically between vowel-consonant groups in words (approximate structural split, not a pronunciation dictionary).",
      principle: "Tokenizes words via `wordsOf(t)`. Words of length $\\le 3$ pass through unchanged; longer words are lowercased and split via `/([aeiouy]+)([bcdfghjklmnpqrstvwxz])([bcdfghjklmnpqrstvwxz]?)(?=[aeiouy])/g` into `$1$2-$3`.",
      usage: "No parameters. Enter one or more words.\n\n```text\ncomputer cryptography\n```",
      tips: [
        "Uses a simple regex heuristic rather than a phonetic dictionary or TeX Liang hyphenation patterns, so digraphs and silent letters can split differently from dictionaries.",
        "Words longer than 3 letters are converted to lowercase.",
        "Source: [dCode Syllable Separator](https://www.dcode.fr/separateur-syllabes).",
      ],
      examples: [
        {
          in: "computer cryptography",
          out: "com-put-er\ncryp-tog-rap-hy",
          desc: "Applies heuristic hyphenation to each word.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Syllable separator", "Séparateur de Syllabes", "word hyphenator", "heuristic syllabification", "syllable split", "音节切分"],
    },
  },
  "d4-comma-sep": {
    zh: {
      what: "逗号分隔（Séparation par des Virgules）在「多项列表」与「逗号/自定义分隔符串」之间进行双向格式转换。",
      principle: "`mode=to` 将换行符转为逗号后经 `tokensOf`（按空白、逗号、分号拆分）提取所有非空项，再用 `sep + ' '` 拼成单行；`mode=from` 构造字符类正则 `[sep;]` 拆行、逐项 `.trim()` 并过滤空项后逐行输出。",
      usage: "参数 `mode` 可选 `to`（→ 逗号串，默认）或 `from`（→ 每行一项）；`sep` 为分隔字符（默认 `,`）。\n\n```text\nred\ngreen\nblue\n```",
      tips: [
        "`to` 模式内部使用 `tokensOf`，因此单项内部若含有空格会被拆为两项；需要保留含空格的整行请使用 `txt-joindelim`。",
        "`from` 模式除了 `sep` 外还会同时识别分号 `;` 作为分隔符。",
        "来源：[dCode Séparation par des Virgules](https://www.dcode.fr/separation-valeurs)。",
      ],
      examples: [
        {
          in: "red\ngreen\nblue",
          param: "mode=to, sep=,",
          out: "red, green, blue",
          desc: "多行列表转为逗号＋空格分隔的单行串。",
          run: { dir: "run", params: { mode: "to", sep: "," }, match: "exact" },
        },
        {
          in: "red, green; blue",
          param: "mode=from, sep=,",
          out: "red\ngreen\nblue",
          desc: "将逗号与分号混合串拆回每行一项。",
          run: { dir: "run", params: { mode: "from", sep: "," }, match: "exact" },
        },
      ],
      aka: ["Comma separator", "Séparation par des Virgules", "逗号分隔", "列表转逗号串", "CSV splitter", "join with comma"],
    },
    en: {
      what: "Comma separator converts between multiline token lists and comma-separated (or custom single-character delimited) strings.",
      principle: "`mode=to` extracts tokens via `tokensOf` (splitting on whitespace, commas, semicolons) and joins with `sep + ' '`. `mode=from` splits on character class `[sep;]`, trims tokens, and joins with newlines.",
      usage: "Parameters: `mode` (`to` default, or `from`) and `sep` (default `,`).\n\n```text\nred\ngreen\nblue\n```",
      tips: [
        "`to` splits on spaces as well; use `txt-joindelim` if list items contain spaces.",
        "`from` treats both `sep` and `;` as delimiters.",
        "Source: [dCode Comma Separation](https://www.dcode.fr/separation-valeurs).",
      ],
      examples: [
        {
          in: "red\ngreen\nblue",
          param: "mode=to, sep=,",
          out: "red, green, blue",
          desc: "Joins multiline tokens into comma-space format.",
          run: { dir: "run", params: { mode: "to", sep: "," }, match: "exact" },
        },
        {
          in: "red, green; blue",
          param: "mode=from, sep=,",
          out: "red\ngreen\nblue",
          desc: "Splits comma/semicolon text into lines.",
          run: { dir: "run", params: { mode: "from", sep: "," }, match: "exact" },
        },
      ],
      aka: ["Comma separator", "Séparation par des Virgules", "list to CSV", "CSV to lines", "delimiter converter", "逗号分隔"],
    },
  },
  "d4-sort-letters": {
    zh: {
      what: "字母排序（Tri de Lettres）过滤空白符后对文本中的全部字符执行升序/降序、可选去重与可选小写归一排序。",
      principle: "先按 Unicode 码位过滤掉所有空白字符 `\\S`（不保留空格与换行）；若 `case=lower` 则先统一转小写；若 `uniq=oui` 则使用 `Set` 去重；随后调用 `localeCompare(y, 'en')` 排序（注意英文区域序下相同字母的小写排在大写之前，如 `d < D < e`），若 `order=desc` 则反转输出。",
      usage: "参数 `order`（`asc` 默认，或 `desc`）、`uniq`（`non` 默认，或 `oui`）、`case`（`keep` 默认，或 `lower`）。\n\n```text\nHelloWorld\n```",
      tips: [
        "与 `txt-sortchars` 的两个主要差异：本工具会自动剥离全部空白符，且采用 `localeCompare('en')`（同字母小写排在大写前，而非 ASCII 码位的大写在前）。",
        "支持 `uniq=oui` 一键提取排序后的唯一字符集（alphabet extraction）。",
        "来源：[dCode Tri de Lettres](https://www.dcode.fr/tri-lettres)。",
      ],
      examples: [
        {
          in: "HelloWorld",
          param: "order=asc, uniq=non, case=keep",
          out: "deHllloorW",
          desc: "保留大小写按英语区域字典序升序排列（去掉空白）。",
          run: { dir: "run", params: { order: "asc", uniq: "non", case: "keep" }, match: "exact" },
        },
        {
          in: "HelloWorld",
          param: "order=asc, uniq=oui, case=lower",
          out: "dehlorw",
          desc: "统一小写并去重输出有序字母集合。",
          run: { dir: "run", params: { order: "asc", uniq: "oui", case: "lower" }, match: "exact" },
        },
      ],
      aka: ["Sort letters", "Tri de Lettres", "字母排序", "去重字母集", "alphagram", "sort non-whitespace chars"],
    },
    en: {
      what: "Letter sorter strips whitespace and sorts all remaining characters in ascending or descending order, with optional deduplication and lowercasing.",
      principle: "Filters `[...String(t)]` for non-whitespace `\\S`, optionally lowercases (`case=lower`) and deduplicates (`uniq=oui`), sorts using `localeCompare(y, 'en')` (which groups same letters together with lowercase before uppercase), and reverses if `order=desc`.",
      usage: "Parameters: `order` (`asc` default, `desc`), `uniq` (`non` default, `oui`), and `case` (`keep` default, `lower`).\n\n```text\nHelloWorld\n```",
      tips: [
        "Unlike `txt-sortchars`, whitespace is stripped automatically and sorting uses `en` locale collation rather than raw code-point order.",
        "Combining `uniq=oui` and `case=lower` extracts a clean sorted character alphabet.",
        "Source: [dCode Sort Letters](https://www.dcode.fr/tri-lettres).",
      ],
      examples: [
        {
          in: "HelloWorld",
          param: "order=asc, uniq=non, case=keep",
          out: "deHllloorW",
          desc: "Ascending English-locale character sort.",
          run: { dir: "run", params: { order: "asc", uniq: "non", case: "keep" }, match: "exact" },
        },
        {
          in: "HelloWorld",
          param: "order=asc, uniq=oui, case=lower",
          out: "dehlorw",
          desc: "Lowercased and deduplicated sorted letters.",
          run: { dir: "run", params: { order: "asc", uniq: "oui", case: "lower" }, match: "exact" },
        },
      ],
      aka: ["Sort letters", "Tri de Lettres", "unique sorted alphabet", "alphagram", "character sorter", "字母排序"],
    },
  },
  "d4-sort-list": {
    zh: {
      what: "列表排序（Tri de Liste）解析换行、逗号、分号或空白分隔的词元列表，按英语字典序、数值大小、字符串长度或字典倒序排列。",
      principle: "通过 `tokensOf` 解析列表后按 `mode` 排序：`alpha` 与 `desc` 调用 `localeCompare(..., 'en')`（`desc` 最后反转）；`numeric` 按 `Number(x) - Number(y)` 升序；`length` 按字符长度升序（同长回退 `localeCompare`）。",
      usage: "参数 `mode` 可选 `alpha`（字典序，默认）、`numeric`（数值）、`length`（长度）、`desc`（字典序倒序）。\n\n```text\n10\n2\n30\n```",
      tips: [
        "与 `txt-sortlist` 的区别：本工具支持逗号/空格/换行混排输入（`tokensOf`），字典序采用 `'en'` 区域序；若列表项内含空格或需去重请用 `txt-sortlist`。",
        "`numeric` 模式依赖 `Number(x)`，非数字项会产生 `NaN` 比较退化，仅用于纯数字列表。",
        "来源：[dCode Tri de Liste](https://www.dcode.fr/tri-liste)。",
      ],
      examples: [
        {
          in: "10\n2\n30",
          param: "mode=numeric",
          out: "2\n10\n30",
          desc: "按数值大小升序排列。",
          run: { dir: "run", params: { mode: "numeric" }, match: "exact" },
        },
        {
          in: "pear\nfig\napple",
          param: "mode=length",
          out: "fig\npear\napple",
          desc: "按单词长度从短到长排序。",
          run: { dir: "run", params: { mode: "length" }, match: "exact" },
        },
      ],
      aka: ["List sorter", "Tri de Liste", "列表排序", "数值排序", "按长度排序", "sort tokens"],
    },
    en: {
      what: "List sorter sorts lists separated by newlines, spaces, commas, or semicolons alphabetically (`en` locale), numerically, by length, or in reverse alphabetical order.",
      principle: "Tokenizes input via `tokensOf` and sorts according to `mode`: `alpha` and `desc` use `localeCompare(..., 'en')`, `numeric` sorts by `Number(x) - Number(y)`, and `length` sorts by `.length` with `localeCompare` tie-breaking.",
      usage: "Parameter `mode` selects `alpha` (default), `numeric`, `length`, or `desc`.\n\n```text\n10\n2\n30\n```",
      tips: [
        "Accepts mixed comma/space/newline separators; for multi-word lines or deduplication use `txt-sortlist`.",
        "Use `numeric` only on valid numbers.",
        "Source: [dCode Sort List](https://www.dcode.fr/tri-liste).",
      ],
      examples: [
        {
          in: "10\n2\n30",
          param: "mode=numeric",
          out: "2\n10\n30",
          desc: "Sorts numbers numerically.",
          run: { dir: "run", params: { mode: "numeric" }, match: "exact" },
        },
        {
          in: "pear\nfig\napple",
          param: "mode=length",
          out: "fig\npear\napple",
          desc: "Sorts items by string length.",
          run: { dir: "run", params: { mode: "length" }, match: "exact" },
        },
      ],
      aka: ["List sorter", "Tri de Liste", "sort by length", "numeric list sort", "alphabetical sort", "列表排序"],
    },
  },
  "d4-pass-variants": {
    zh: {
      what: "密码变体生成（Variations de Mot de Passe）以单个基础词为核心，生成大小写变体、逐位单点 Leet 替换、全词 Leet 替换以及前后缀常见数字/感叹号组合（上限 300 条）。",
      principle: "对 `.trim()` 后的输入词构建去重 `Set`：先加入原词、全小写、全大写、首字母大写；随后对小写串的每一位依次尝试 `leet` 单字符替换（`a→4/@`, `e→3`, `i→1/!`, `o→0`, `s→5/$`, `t→7`, `b→8`, `g→9`）并生成全替换版；最后分别在原词前后追加 `0, 1, 12, 123, 2024, !`，截取前 `300` 条输出。",
      usage: "无参数。输入一个基础密码词。\n\n```text\nflag\n```",
      tips: [
        "本工具会同时生成**单字母位** Leet 替换与**前缀+数字**（如 `123flag`），而 `d3-passvariants` 侧重全词 Leet、反转与 `2020..2026` 后缀且支持自定义上限。",
        "固定规则去重截断至 300 项，用于快速生成 CTF/审计小字典。",
        "来源：[dCode Variations de Mot de Passe](https://www.dcode.fr/variation-mot-passe)。",
      ],
      examples: [
        {
          in: "flag",
          out: "flag\nFLAG\nFlag\nfl4g\nfl@g\nfla9\nfl49\nflag0\n0flag\nflag1\n1flag\nflag12\n12flag\nflag123\n123flag\nflag2024\n2024flag\nflag!\n!flag",
          desc: "生成 `flag` 的大小写、单点/全词 Leet 及前后缀组合变体。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Password variants", "Variations de Mot de Passe", "密码变体", "单点Leet变体", "字典规则扩展", "password mangler"],
    },
    en: {
      what: "Password variants generator expands a base password into casing variants, single-character and full Leet substitutions, and common numeric/symbol prefixes and suffixes (up to 300 entries).",
      principle: "Builds a deduplicated `Set` with original, lowercase, uppercase, and capitalized forms; applies single-position substitutions from `leet` (`a→4/@`, `e→3`, `i→1/!`, `o→0`, `s→5/$`, `t→7`, `b→8`, `g→9`) plus a full-Leet string; and adds both suffixes and prefixes for `0, 1, 12, 123, 2024, !` (capped at 300).",
      usage: "No parameters. Enter a base word.\n\n```text\nflag\n```",
      tips: [
        "Generates single-character Leet positions and numeric prefixes (`123flag`), complementing `d3-passvariants`.",
        "Outputs are fixed-rule heuristic candidates, capped at 300.",
        "Source: [dCode Password Variations](https://www.dcode.fr/variation-mot-passe).",
      ],
      examples: [
        {
          in: "flag",
          out: "flag\nFLAG\nFlag\nfl4g\nfl@g\nfla9\nfl49\nflag0\n0flag\nflag1\n1flag\nflag12\n12flag\nflag123\n123flag\nflag2024\n2024flag\nflag!\n!flag",
          desc: "Produces 19 casing, Leet, and prefix/suffix variants for flag.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Password variants", "Variations de Mot de Passe", "single-char leet", "prefix suffix mutator", "wordlist generator", "密码变体生成"],
    },
  },
  "d4-vowel-consonant": {
    zh: {
      what: "元音与辅音（Voyelles et Consonnes）统计文本中所有 Unicode 字母的元音与辅音分布，按法语标准重音元音及连字 `œ/æ` 精确划分，输出各自字符序列与元音占比百分比。",
      principle: "先提取全部 Unicode 字母 `/\\p{L}/u`，使用元音集合 `[aeiouyàâäéèêëîïôöùûüœæ]`（**包含 `y` 及法语全部带重音元音与连字 `œ/æ`**，而 `ç/ñ` 正确归为辅音）切分元音与辅音，计算元音占总字母数的百分比（保留一位小数）。",
      usage: "无参数。输入任意包含字母的文本。\n\n```text\nChiffrement\n```",
      tips: [
        "与 `txt-vowelcons` 相比，本工具精确区分了法语带重音辅音（如 `ç` 不会误算进元音）并额外输出元音占比，适合法语/英语密码统计分析。",
        "自然英文和法文文本的元音占比通常在 $38\\%\\text{–}45\\%$ 左右；占比极低往往提示去元音缩写或辅音骨架密文。",
        "来源：[dCode Voyelles et Consonnes](https://www.dcode.fr/voyelles-consonnes)。",
      ],
      examples: [
        {
          in: "Chiffrement",
          out: "元音 (3): iee\n辅音 (8): Chffrmnt\n元音占比: 27.3%",
          desc: "提取 `Chiffrement` 的 3 个元音与 8 个辅音，元音占比 $3/11 = 27.3\\%$。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Vowels and consonants", "Voyelles et Consonnes", "元音辅音占比", "法语元音识别", "vowel ratio", "consonant extractor"],
    },
    en: {
      what: "Vowels & consonants analyzer separates Unicode letters into vowels and consonants (accurately handling French accented vowels and `œ`/`æ`) and computes the vowel percentage.",
      principle: "Filters `\\p{L}` characters and classifies `[aeiouyàâäéèêëîïôöùûüœæ]` (including `y`) as vowels and remaining letters as consonants, computing the vowel ratio to 1 decimal place.",
      usage: "No parameters. Enter text containing letters.\n\n```text\nChiffrement\n```",
      tips: [
        "Accurately classifies accented consonants like `ç` as consonants, unlike the broader `à-ÿ` check in `txt-vowelcons`.",
        "Natural English/French prose typically has ~38%–45% vowels; anomalously low ratios suggest disemvoweled text.",
        "Source: [dCode Vowels and Consonants](https://www.dcode.fr/voyelles-consonnes).",
      ],
      examples: [
        {
          in: "Chiffrement",
          out: "元音 (3): iee\n辅音 (8): Chffrmnt\n元音占比: 27.3%",
          desc: "Separates vowels/consonants and computes 27.3% vowel ratio (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Vowels and consonants", "Voyelles et Consonnes", "vowel percentage", "French vowel classifier", "consonant ratio", "元音辅音分析"],
    },
  },
  "d4-strip-zeros": {
    zh: {
      what: "去除前导零（Zeros Initiaux）按行剥离整数与十进制小数整数部分的前导零，同时完整保留正负号与小数部分末尾数字（包括小数尾零）。",
      principle: "逐行裁剪首尾空白后匹配 `/^[-+]?\\d*\\.\\d+$|^[-+]?\\d+$/`（注意源码实际正则为 `/^[-+]?\\d*\\.?\\d+$/`）：保留可选正负号 `+`/`-`；若含小数点则仅对整数部分执行 `.replace(/^0+/, '') || '0'`，小数部分原样保留；纯整数剥离前导零后若为空则输出 `0`。非数值行原样透传。",
      usage: "无参数。每行输入一个整数或小数。\n\n```text\n0042\n-007.50\n0000\n```",
      tips: [
        "与 `txt-zeropad`（strip 模式）的差异：本工具专门针对每行一个数字，能正确处理小数如 `-007.50 → -7.50` 和 `.5 → 0.5`，而不会损坏小数部分。",
        "一行有多个空格隔开的数字时因整行不匹配单数正则而会原样保留；请每行放一个数值。",
        "来源：[dCode Zéros Initiaux](https://www.dcode.fr/zeros-initiaux)。",
      ],
      examples: [
        {
          in: "0042\n-007.50\n0000",
          out: "42\n-7.50\n0",
          desc: "剥离前导零，保留负号与小数部分尾零。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Strip leading zeros", "Zéros Initiaux", "去除前导零", "小数去零", "trim zeros", "normalize numbers"],
    },
    en: {
      what: "Leading-zero stripper removes leading zeros per line from signed integers and decimals while preserving signs and fractional digits.",
      principle: "Trims each line and matches `/^[-+]?\\d*\\.?\\d+$/` (non-matching lines pass through unchanged). Preserves leading `+`/`-`, replaces leading zeros in the integer part via `.replace(/^0+/, '') || '0'`, and leaves fractional digits untouched.",
      usage: "No parameters. Supply one number per line.\n\n```text\n0042\n-007.50\n0000\n```",
      tips: [
        "Handles decimals safely (`-007.50 → -7.50`, `.5 → 0.5`), whereas `txt-zeropad` splits integer runs across dots.",
        "Multiple numbers on a single line fail the full-line regex and pass through unaltered.",
        "Source: [dCode Leading Zeros](https://www.dcode.fr/zeros-initiaux).",
      ],
      examples: [
        {
          in: "0042\n-007.50\n0000",
          out: "42\n-7.50\n0",
          desc: "Strips leading zeros while keeping sign and decimal trailing zero.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Strip leading zeros", "Zéros Initiaux", "remove leading zeros", "trim zero prefix", "decimal zero strip", "去除前导零"],
    },
  },
  "d4-bit-positions": {
    zh: {
      what: "二进制 1 位位置（Position des Bits）将非负大整数转为二进制展开，按从最高有效位到最低有效位顺序列出所有置位（`1`）比特的 0 起位序号、1 起位序号以及对应的 2 的幂位权。",
      principle: "使用 `BigInt` 解析非负整数 $n \\ge 0$，生成 `n.toString(2)`，扫描每个比特 `'1'` 并计算其从最低位（LSB）算起的位索引 $p = \\text{len} - 1 - i$（从高到低输出），对应 1 起位号 $p + 1$ 与位权 $2^p$（`BigInt` 精确输出）。",
      usage: "无参数。输入任意非负十进制整数（支持任意精度 `BigInt`）。\n\n```text\n13\n```",
      tips: [
        "输出顺序从**最高位（MSB）到最低位（LSB）**排列，例如 $13 = 1101_2$ 依次报告 0 起位置 `3, 2, 0`（位权 `8, 4, 1`）。",
        "可用于快速拆解 Linux 权限掩码、标志位（bitmask）或背包密码中的 2 的幂分量。",
        "来源：[dCode Position des Bits](https://www.dcode.fr/position-bits-binaire)。",
      ],
      formulas: [
        { tex: "n = \\sum_{p \\in S} 2^p,\\qquad S = \\{p \\ge 0 : \\operatorname{bit}_p(n) = 1\\}", caption: "非负整数按置位比特位置进行的二进制分解" },
      ],
      examples: [
        {
          in: "13",
          out: "二进制: 1101\n1 位位置（从 0）: 3, 2, 0\n1 位位置（从 1）: 4, 3, 1\n位权: 8, 4, 1",
          desc: "拆解 $13 = 2^3 + 2^2 + 2^0$ 的所有置位比特位置。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Bit positions", "Position des Bits", "二进制1位位置", "位掩码拆解", "set bits index", "power of two decomposition"],
    },
    en: {
      what: "Set-bit position inspector converts a non-negative `BigInt` into binary and lists all `1` bit indices (0-based and 1-based from LSB) together with their exact $2^p$ weights.",
      principle: "Parses $n \\ge 0$ as a `BigInt`, converts via `n.toString(2)`, and scans from MSB to LSB: each `'1'` bit at string index $i$ has 0-based bit position $p = L - 1 - i$, 1-based position $p + 1$, and exact weight $2^p$.",
      usage: "No parameters. Enter any non-negative decimal integer.\n\n```text\n13\n```",
      tips: [
        "Positions are ordered from most-significant bit to least-significant bit.",
        "Useful for decoding bitmasks, Unix flag combinations, and powers-of-two subsets.",
        "Source: [dCode Bit Positions](https://www.dcode.fr/position-bits-binaire).",
      ],
      formulas: [
        { tex: "n = \\sum_{p \\in S} 2^p,\\qquad S = \\{p \\ge 0 : \\operatorname{bit}_p(n) = 1\\}", caption: "Binary decomposition over set-bit indices" },
      ],
      examples: [
        {
          in: "13",
          out: "二进制: 1101\n1 位位置（从 0）: 3, 2, 0\n1 位位置（从 1）: 4, 3, 1\n位权: 8, 4, 1",
          desc: "Decomposes 13 = 8 + 4 + 1 (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Bit positions", "Position des Bits", "set bit indices", "bitmask decoder", "powers of 2 decomposition", "二进制1位位置"],
    },
  },
  "d4-lfsr": {
    zh: {
      what: "线性反馈移位寄存器（LFSR）模拟 Fibonacci 结构的二进制伪随机序列发生器，广泛用于流密码（如 A5/1、RC4 变体、E0）、CRC 校验与扩频通信。",
      principle: "维护长度 $L$ 的二进制状态数组（初始为 `seed`，禁止全零）。每步输出最左端 `state[0]`，计算抽头位置（1 起编号 `taps`）所对应比特的异或反馈值 $f = \\bigoplus_{t \\in T} \\text{state}[t-1]$，随后整体右移丢弃末位并将 $f$ 推入最左端 `state[0]`。输出长度为 `count`（`1..100000`）的比特流，并从当前状态向前最多探测 $\\min(4096, 2^L)$ 步统计状态周期数。",
      usage: "所有配置通过参数提供（主输入框可留空）：`seed`（二进制初态，默认 `1001`）、`taps`（1 起抽头序号，默认 `4,1`）、`count`（输出位数，默认 `20`，上限 `100000`）。\n\n```text\nseed=1001, taps=4,1, count=15\n```",
      tips: [
        "抽头编号从左起 `1` 开始（`1..seed.length`），因此 `seed=1001, taps=4,1` 对应本原多项式 $x^4 + x + 1$，产生满周期 $2^4 - 1 = 15$ 的 m-序列。",
        "状态转移规则为新反馈比特写入最左端、同时输出旧最左位（Fibonacci 左向移出实现）。",
        "来源：[dCode LFSR](https://www.dcode.fr/registre-decalage-retroaction-lineaire)。",
      ],
      formulas: [
        { tex: "f_k = \\bigoplus_{t \\in T} s_{k, t},\\qquad \\text{max period} = 2^L - 1", caption: "Fibonacci LFSR 异或反馈与满周期上界" },
      ],
      examples: [
        {
          in: "",
          param: "seed=1001, taps=4,1, count=15",
          out: "序列: 100011110101100\n周期检查: 15",
          desc: "4 级本原 LFSR 生成完整 15 位 m-序列周期。",
          run: { dir: "run", params: { seed: "1001", taps: "4,1", count: "15" }, match: "exact" },
        },
      ],
      aka: ["LFSR", "Linear Feedback Shift Register", "线性反馈移位寄存器", "m-sequence", "Fibonacci LFSR", "stream cipher keystream"],
    },
    en: {
      what: "Linear Feedback Shift Register (LFSR) simulates a binary Fibonacci shift-register keystream generator used in stream ciphers, PRNGs, and spread-spectrum codes.",
      principle: "Initializes an $L$-bit state vector from `seed` (all-zero forbidden). Each step emits `state[0]`, computes bitwise $\\oplus$ feedback $f = \\bigoplus_{t \\in \\mathrm{taps}} \\text{state}[t-1]$ (1-based indices), and shifts `[f, ...state.slice(0, -1)]`. Emits `count` bits (`1..100000`) and checks distinct visited states over $\\min(4096, 2^L)$ steps.",
      usage: "All inputs are parameters (primary input unused): `seed` (binary string, default `1001`), `taps` (1-based comma list, default `4,1`), and `count` (`1..100000`, default `20`).\n\n```text\nseed=1001, taps=4,1, count=15\n```",
      tips: [
        "Tap indices are 1-based from the left (`1..L`). With `seed=1001` and `taps=4,1`, the register achieves the maximal period $2^4 - 1 = 15$.",
        "All-zero seeds remain stuck at zero and are explicitly rejected.",
        "Source: [dCode LFSR](https://www.dcode.fr/registre-decalage-retroaction-lineaire).",
      ],
      formulas: [
        { tex: "f_k = \\bigoplus_{t \\in T} s_{k, t},\\qquad T_{\\max} = 2^L - 1", caption: "XOR feedback tap sum and maximal-length m-sequence period" },
      ],
      examples: [
        {
          in: "",
          param: "seed=1001, taps=4,1, count=15",
          out: "序列: 100011110101100\n周期检查: 15",
          desc: "Generates a full 15-bit m-sequence period (labels remain Chinese).",
          run: { dir: "run", params: { seed: "1001", taps: "4,1", count: "15" }, match: "exact" },
        },
      ],
      aka: ["LFSR", "Linear Feedback Shift Register", "Fibonacci LFSR", "maximal length sequence", "PRNG shift register", "线性反馈移位寄存器"],
    },
  },
  "d4-android-pattern": {
    zh: {
      what: "Android 解锁图案（Schéma de Verrouillage）校验 $3\\times 3$ 九宫格解锁路径的合法性并输出各节点二维坐标：禁止重复经过同一点，且两节点连线若正中跨过第三点（共线中点），则该中点必须已在之前访问过。",
      principle: "过滤出 `1-9` 数字序列，按上到下、左到右映射坐标 `1=(1,1)` 至 `9=(3,3)`。维护已访问集合 `seen` 并查 16 条共线中点规则表（如 `1-3` 经 `2`、`1-9` 经 `5`、`3-7` 经 `5`、`4-6` 经 `5` 等）：若点已访问或跨过未访问中点，逐条记录违规原因并判为非法。",
      usage: "无参数。输入 `1..9` 组成的数字路径（非 `1-9` 字符会自动忽略）。\n\n```text\n12369\n```",
      tips: [
        "注意只有**正交或主对角共线**跨越中点才受阻（共 8 对 16 个方向），骑士跳步（如 `1→6`、`2→9`）不会经过任何格点中心，属于合法连接。",
        "标准 Android 解锁至少要求 4 个点，本校验器对合法单步/短路径也仅检验重复与跳点规则，不强制最小长度 4。",
        "来源：[dCode Schéma de Verrouillage Android](https://www.dcode.fr/schema-verrouillage-android)。",
      ],
      examples: [
        {
          in: "12369",
          out: "路径: 1 → 2 → 3 → 6 → 9\n坐标(列,行): 1=(1,1) 2=(2,1) 3=(3,1) 6=(3,2) 9=(3,3)\n合法性: 合法",
          desc: "顺序经过中间点，路径合法。",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "139",
          out: "路径: 1 → 3 → 9\n坐标(列,行): 1=(1,1) 3=(3,1) 9=(3,3)\n合法性: 非法\n1→3 跳过未访问的 2\n3→9 跳过未访问的 6",
          desc: "跳过未访问的中点 `2` 与 `6`，判定非法并报告原因。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Android lock pattern", "Schéma de Verrouillage", "Android解锁图案", "九宫格手势校验", "pattern lock validator", "3x3 gesture lock"],
    },
    en: {
      what: "Android lock pattern validator checks $3\\times 3$ unlock paths (`1..9`) for repeated nodes and skipped unvisited collinear midpoints, and prints 1-based `(col, row)` coordinates.",
      principle: "Extracts digits `1..9`, maps `1=(1,1)`..`9=(3,3)`, tracks visited nodes in a `Set`, and enforces all 16 collinear midpoint rules (`1-3` via `2`, `1-9` via `5`, `3-7` via `5`, etc.), listing every violation.",
      usage: "No parameters. Enter a path of digits `1..9`.\n\n```text\n12369\n```",
      tips: [
        "Knight-move transitions (such as `1→6` or `2→9`) pass between grid centers and are valid without intermediate nodes.",
        "This geometric validator does not enforce Android's 4-dot minimum length policy.",
        "Source: [dCode Android Lock Pattern](https://www.dcode.fr/schema-verrouillage-android).",
      ],
      examples: [
        {
          in: "12369",
          out: "路径: 1 → 2 → 3 → 6 → 9\n坐标(列,行): 1=(1,1) 2=(2,1) 3=(3,1) 6=(3,2) 9=(3,3)\n合法性: 合法",
          desc: "Valid sequential path (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
        {
          in: "139",
          out: "路径: 1 → 3 → 9\n坐标(列,行): 1=(1,1) 3=(3,1) 9=(3,3)\n合法性: 非法\n1→3 跳过未访问的 2\n3→9 跳过未访问的 6",
          desc: "Detects skipped midpoints 2 and 6.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Android lock pattern", "Schéma de Verrouillage", "3x3 pattern validator", "gesture lock checker", "grid unlock path", "Android解锁图案"],
    },
  },
  "d4-uuid": {
    zh: {
      what: "UUID 生成 / 解析工具支持按 RFC 4122 规范生成加密随机 UUID v4（128 位），或解析给定 UUID 字符串的版本号、变体标识、时间字段与节点段。",
      principle: "`mode=generate` 从主程序统一 CSPRNG 抽取 16 字节，将第 6 字节高 4 位设为 `0100`（版本 4）、第 8 字节高 2 位设为 `10`（RFC 4122 变体），格式化为 `8-4-4-4-12` 小写十六进制。`mode=parse` 剥离可选 `{}` 并校验 `8-4-4-4-12` 十六进制结构，提取版本半字节、判断 `8/9/a/b` RFC 4122 变体并拆分时间低/高段与节点段。",
      usage: "参数 `mode` 可选 `generate`（生成 v4，默认）或 `parse`（解析给定 UUID）。`parse` 模式在主框填写标准 UUID。\n\n```text\n550e8400-e29b-41d4-a716-446655440000\n```",
      tips: [
        "生成的 UUID v4 共含 $122$ 个随机比特（6 位用于固定版本与变体标识），碰撞概率可忽略不计。",
        "由于 `generate` 使用 CSPRNG 每次输出不同，仅有版本号位置 `-4` 固定；`parse` 对任意合法版本（v1/v3/v4/v5/v7 等）均能提取字段。",
        "来源：[dCode Identifiant UUID](https://www.dcode.fr/identifiant-uuid)。",
      ],
      formulas: [
        { tex: "H_{\\text{v4}} = 128 - 6 = 122\\text{ bits}", caption: "RFC 4122 UUID v4 的有效随机熵位数" },
      ],
      examples: [
        {
          in: "550e8400-e29b-41d4-a716-446655440000",
          param: "mode=parse",
          out: "版本: 4\n变体: RFC 4122\n时间低位/高: 550e8400/e29b\n节点: 446655440000\n规范化: 550e8400-e29b-41d4-a716-446655440000",
          desc: "解析标准 RFC 4122 UUID v4 各字段。",
          run: { dir: "run", params: { mode: "parse" }, match: "exact" },
        },
        {
          in: "",
          param: "mode=generate",
          out: "-4",
          desc: "生成的 UUID v4 必含版本标记 `-4`（随机位部分每次变化，故用 `contains` 校验固定不变特征）。",
          run: { dir: "run", params: { mode: "generate" }, match: "contains" },
        },
      ],
      aka: ["UUID generator", "Identifiant UUID", "UUID v4", "GUID parser", "RFC 4122 UUID", "UUID生成解析"],
    },
    en: {
      what: "UUID generator & parser creates cryptographically random RFC 4122 version-4 UUIDs or inspects any `8-4-4-4-12` UUID string for version, variant, time fields, and node ID.",
      principle: "`mode=generate` reads 16 bytes from the CSPRNG, sets version bits (`0100`) at byte 6 and RFC 4122 variant bits (`10`) at byte 8, and formats `8-4-4-4-12` lowercase hex. `mode=parse` validates format (stripping optional braces), extracts the version nibble, checks `8/9/a/b` RFC 4122 variant, and displays fields.",
      usage: "Parameter `mode` selects `generate` (default) or `parse`.\n\n```text\n550e8400-e29b-41d4-a716-446655440000\n```",
      tips: [
        "UUID v4 carries 122 random bits (6 bits are fixed for version and variant).",
        "`generate` output is CSPRNG-random except for the fixed `-4` version nibble and variant bits.",
        "Source: [dCode UUID](https://www.dcode.fr/identifiant-uuid).",
      ],
      formulas: [
        { tex: "H_{\\mathrm{v4}} = 128 - 6 = 122\\text{ bits}", caption: "Random entropy bits in an RFC 4122 UUID v4" },
      ],
      examples: [
        {
          in: "550e8400-e29b-41d4-a716-446655440000",
          param: "mode=parse",
          out: "版本: 4\n变体: RFC 4122\n时间低位/高: 550e8400/e29b\n节点: 446655440000\n规范化: 550e8400-e29b-41d4-a716-446655440000",
          desc: "Parses UUID fields (labels remain Chinese).",
          run: { dir: "run", params: { mode: "parse" }, match: "exact" },
        },
        {
          in: "",
          param: "mode=generate",
          out: "-4",
          desc: "Verifies the fixed `-4` version nibble invariant in generated v4 UUIDs.",
          run: { dir: "run", params: { mode: "generate" }, match: "contains" },
        },
      ],
      aka: ["UUID generator", "Identifiant UUID", "GUID parser", "RFC 4122", "UUID v4", "UUID生成与解析"],
    },
  },
  "d4-int32": {
    zh: {
      what: "32 位整数转换（Entiers 32 Bits）将十进制整数按 32 位机器字长截断（2 的补码语义），同时输出有符号 `int32`、无符号 `uint32`、8 位十六进制与 32 位二进制位串。",
      principle: "解析整数后调用 `BigInt.asUintN(32, BigInt(x))` 与 `BigInt.asIntN(32, BigInt(x))` 计算低 32 位截断结果（等价于对 $2^{32}$ 取模再映射回 $[0, 2^{32}-1]$ 与 $[-2^{31}, 2^{31}-1]$）。",
      usage: "无参数。输入一个或多个十进制整数（空格、逗号或换行分隔）。\n\n```text\n-1 255\n```",
      tips: [
        "因为先用 `parseNums` 解析为 JS `Number` 再检查 `Number.isInteger(x)`，超出安全整数 $\\pm(2^{53}-1)$ 的数会损失精度。",
        "常用于逆向工程与 Pwn/Crypto 题中快速核对有符号整数溢出（如 `-1 ↔ 0xFFFFFFFF ↔ 4294967295`）。",
        "来源：[dCode Entiers 32 Bits](https://www.dcode.fr/entiers-32-bits)。",
      ],
      formulas: [
        { tex: "u = x \\bmod 2^{32},\\qquad s = \\begin{cases} u, & u < 2^{31} \\\\ u - 2^{32}, & u \\ge 2^{31} \\end{cases}", caption: "32 位无符号值与二进制补码有符号值换算" },
      ],
      examples: [
        {
          in: "-1 255",
          out: "-1: signed=-1 unsigned=4294967295 hex=0xFFFFFFFF bin=11111111111111111111111111111111\n255: signed=255 unsigned=255 hex=0x000000FF bin=00000000000000000000000011111111",
          desc: "展示 `-1` 与 `255` 的 32 位补码有符号、无符号与十六进制/二进制表示。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["32-bit integers", "Entiers 32 Bits", "int32 uint32", "二进制补码", "32位整数转换", "two's complement 32-bit"],
    },
    en: {
      what: "32-bit integer converter truncates integers to 32-bit machine words (two's complement) and prints signed `int32`, unsigned `uint32`, 8-digit hex, and 32-bit binary.",
      principle: "Applies `BigInt.asUintN(32, ...)` and `BigInt.asIntN(32, ...)` after parsing integers via `parseNums` (requiring `Number.isInteger`).",
      usage: "No parameters. Enter one or more decimal integers.\n\n```text\n-1 255\n```",
      tips: [
        "Input numbers pass through JavaScript `Number`, so keep inputs within safe integer bounds ($\\pm(2^{53}-1)$).",
        "Handy for checking integer overflows (`-1 ↔ 0xFFFFFFFF ↔ 4294967295`).",
        "Source: [dCode 32-Bit Integers](https://www.dcode.fr/entiers-32-bits).",
      ],
      formulas: [
        { tex: "u = x \\bmod 2^{32},\\qquad s = \\begin{cases} u, & u < 2^{31} \\\\ u - 2^{32}, & u \\ge 2^{31} \\end{cases}", caption: "32-bit unsigned and two's-complement signed mapping" },
      ],
      examples: [
        {
          in: "-1 255",
          out: "-1: signed=-1 unsigned=4294967295 hex=0xFFFFFFFF bin=11111111111111111111111111111111\n255: signed=255 unsigned=255 hex=0x000000FF bin=00000000000000000000000011111111",
          desc: "Converts -1 and 255 into signed/unsigned 32-bit representations.",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["32-bit integer", "Entiers 32 Bits", "int32 uint32", "two's complement 32", "32-bit hex binary", "32位整数"],
    },
  },
  "d4-bitcalc": {
    zh: {
      what: "按位计算器（Calculatrice Bit-à-Bit）对无符号 32 位整数执行逐位逻辑运算（`AND`/`OR`/`XOR`/`NOT`）或移位运算（`SHL`/`SHR`），并同时展示十进制、十六进制与 32 位二进制结果。",
      principle: "将主输入操作数 $a$ 与参数 `b`（默认 `0`）均以 `BigInt.asUintN(32, ...)` 截断为 32 位无符号整数。`AND`/`OR`/`XOR` 分别计算 `a & b`、`a | b`、`a ^ b`；`NOT` 计算 `~a` 低 32 位；`SHL`/`SHR` 将移位量截断为低 5 位 `b & 31n`（即移位 `0..31` 位），执行 32 位无符号逻辑左移/右移。",
      usage: "主框填第一个整数 `a`，参数 `op` 可选 `AND`（默认）、`OR`、`XOR`、`NOT`、`SHL`、`SHR`，参数 `b` 填第二个整数（`NOT` 忽略 `b`）。\n\n```text\n12\nop=XOR, b=10\n```",
      tips: [
        "移位运算对移位量执行 `b & 31n` 掩码，即移位 32 位等同移位 0 位（与常见硬件移位器一致），且右移 `SHR` 为无符号逻辑右移（高位补 0）。",
        "支持 `0x...` 十六进制与十进制 `BigInt` 格式输入第一操作数 `a`；但参数 `b` 经 `Number` 转换后再截断 32 位。",
        "来源：[dCode Calculatrice Bit-à-Bit](https://www.dcode.fr/calculatrice-bit-a-bit)。",
      ],
      examples: [
        {
          in: "12",
          param: "op=XOR, b=10",
          out: "十进制: 6\n十六进制: 0x00000006\n二进制: 00000000000000000000000000000110",
          desc: "计算 `12 ^ 10 = 6`（`1100 ^ 1010 = 0110`）。",
          run: { dir: "run", params: { op: "XOR", b: "10" }, match: "exact" },
        },
        {
          in: "5",
          param: "op=SHL, b=3",
          out: "十进制: 40\n十六进制: 0x00000028\n二进制: 00000000000000000000000000101000",
          desc: "将 `5` 逻辑左移 3 位得 `40`。",
          run: { dir: "run", params: { op: "SHL", b: "3" }, match: "exact" },
        },
      ],
      aka: ["Bitwise calculator", "Calculatrice Bit-à-Bit", "按位计算器", "位运算", "AND OR XOR NOT", "32-bit shift"],
    },
    en: {
      what: "Bitwise calculator executes 32-bit unsigned `AND`, `OR`, `XOR`, `NOT`, `SHL`, and `SHR` operations and renders the result in decimal, 8-digit hex, and 32-bit binary.",
      principle: "Masks operands to `uint32` via `BigInt.asUintN(32, ...)`. `AND/OR/XOR` compute binary logic; `NOT` inverts all 32 bits of `a`; `SHL` and logical `SHR` mask shift count to `b & 31n` ($0..31$).",
      usage: "Enter operand `a` in the main box; set `op` (`AND` default, `OR`, `XOR`, `NOT`, `SHL`, `SHR`) and `b` (default `0`).\n\n```text\n12\nop=XOR, b=10\n```",
      tips: [
        "Shift amounts wrap modulo 32 (`b & 31n`), and `SHR` is logical (zero-fill) right shift.",
        "`a` accepts any `BigInt` literal (including `0x...`), while `b` is parsed via `Number`.",
        "Source: [dCode Bitwise Calculator](https://www.dcode.fr/calculatrice-bit-a-bit).",
      ],
      examples: [
        {
          in: "12",
          param: "op=XOR, b=10",
          out: "十进制: 6\n十六进制: 0x00000006\n二进制: 00000000000000000000000000000110",
          desc: "12 XOR 10 = 6 (labels remain Chinese).",
          run: { dir: "run", params: { op: "XOR", b: "10" }, match: "exact" },
        },
        {
          in: "5",
          param: "op=SHL, b=3",
          out: "十进制: 40\n十六进制: 0x00000028\n二进制: 00000000000000000000000000101000",
          desc: "5 shifted left by 3 bits equals 40.",
          run: { dir: "run", params: { op: "SHL", b: "3" }, match: "exact" },
        },
      ],
      aka: ["Bitwise calculator", "Calculatrice Bit-à-Bit", "32-bit logic", "XOR calculator", "bit shift tool", "按位计算器"],
    },
  },
  "d4-keypad-art": {
    zh: {
      what: "数字键盘绘图（Dessin sur Clavier Numérique）把一串 `1–9` 按键序列绘制到计算机标准小键盘（顶行 `7 8 9`、中行 `4 5 6`、底行 `1 2 3`）的 $3\\times 3$ 网格上，标记访问步序与各键直角坐标，用于视觉化破解小键盘笔画/字母隐写。",
      principle: "提取输入中所有 `1..9` 数字，建立 `数字 → 最后出现步序(1起)` 的映射，在计算机小键盘排布 `[[7,8,9],[4,5,6],[1,2,3]]` 上用步号（未经过用 `.`）绘制矩阵，同时输出每个按键以左下角 `1=(0,0)`? 注意代码坐标 `x=(d-1)%3, y=2-Math.floor((d-1)/3)` 以左上角 `7` 为 `(0,0)`、右下角 `3` 为 `(2,2)`。",
      usage: "无参数。输入小键盘数字按键序列（如 `7412369` 可画出一个 `U` 形）。\n\n```text\n7412369\n```",
      tips: [
        "注意计算机数字小键盘布局是 **`7 8 9` 在最上方、`1 2 3` 在最下方**，与手机/电话拨号盘及 Android 解锁图案（`1 2 3` 在最上方）上下颠倒，切勿混淆。",
        "若同一按键在路径中出现多次，网格上只显示最后一次经过的步数序号。",
        "来源：[dCode Dessin sur Clavier Numérique](https://www.dcode.fr/dessin-clavier-numerique)。",
      ],
      examples: [
        {
          in: "7412369",
          out: "键盘布局（数字=第几步）:\n 1  .  7\n 2  .  6\n 3  4  5\n坐标: 7=(0,0) 4=(0,1) 1=(0,2) 2=(1,2) 3=(2,2) 6=(2,1) 9=(2,0)",
          desc: "在小键盘上沿 `7→4→1→2→3→6→9` 绘制出字母 `U` 轮廓。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Numpad art", "Dessin sur Clavier Numérique", "数字键盘绘图", "小键盘笔画", "numpad glyph", "numeric keypad path"],
    },
    en: {
      what: "Numeric keypad art plots a sequence of digits `1–9` onto a standard computer numpad layout (`7 8 9` on top, `1 2 3` on bottom), showing visit step numbers and coordinates to reveal drawn letters or shapes.",
      principle: "Filters digits `1..9`, maps each visited key to its 1-based step index on `[[7,8,9],[4,5,6],[1,2,3]]` (`.` for unvisited), and reports `(x, y)` coordinates with top-left `7=(0,0)` and bottom-right `3=(2,2)`.",
      usage: "No parameters. Enter a sequence of digits `1–9`.\n\n```text\n7412369\n```",
      tips: [
        "Uses a PC numpad (`7 8 9` at top), NOT a telephone keypad (`1 2 3` at top).",
        "If a digit appears multiple times, the grid displays its latest step index.",
        "Source: [dCode Numeric Keypad Drawing](https://www.dcode.fr/dessin-clavier-numerique).",
      ],
      examples: [
        {
          in: "7412369",
          out: "键盘布局（数字=第几步）:\n 1  .  7\n 2  .  6\n 3  4  5\n坐标: 7=(0,0) 4=(0,1) 1=(0,2) 2=(1,2) 3=(2,2) 6=(2,1) 9=(2,0)",
          desc: "Draws a U shape on the PC numpad (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Numeric keypad drawing", "Dessin sur Clavier Numérique", "numpad cipher", "keypad path plot", "PC numpad glyph", "数字键盘绘图"],
    },
  },
  "d4-zbase32": {
    zh: {
      what: "Z-Base-32 编码由 Zooko Wilcox-O'Hearn（MojoNation / Tahoe-LAFS）于 2002 年设计，是一种面向人类口述与手动抄写优化的 Base32 变体，把最容易手写拼错的字母放在最不常使用的高位索引上且不使用 `=` 填充符。",
      principle: "采用 32 字符定制字母表 `ybndrfg8ejkmcpqxot1uwisza345h769`（不含易混淆的 `0, l, v, 2`）。编码将输入按 UTF-8 字节流以大端每 5 比特分组映射（末组不足 5 位右侧补 0 比特），**不输出任何 `=` 填充**；解码忽略空白与末尾可选 `=`，按 5 比特流重组 UTF-8 字节并校验字符全部属于 Z-Base-32 字母表（忽略大小写）。",
      usage: "无参数，支持双向转换：`encode` 编码 UTF-8 文本，`decode` 解码 Z-Base-32 串。\n\n```text\nhello\n```",
      tips: [
        "与 RFC 4648 标准 Base32（`A-Z2-7`）与 Crockford Base32 字母表顺序完全不同；若密文出现 `8`, `9`, `1` 且完全不含 `0, 2, l, v` 和 `=`，往往提示 Z-Base-32。",
        "因不使用 `=` 填充，解码端在流末尾可能留下 1–4 个未凑满 8 位字节的填充尾零，在标准 UTF-8 编码数据下直接丢弃即可。",
        "来源：[dCode Z-Base-32](https://www.dcode.fr/code-z-base-32)。",
      ],
      formulas: [
        { tex: "L_{\\mathrm{zb32}}(n) = \\left\\lceil \\frac{8n}{5} \\right\\rceil", caption: "n 字节输入经无填充 Z-Base-32 编码后的字符长度" },
      ],
      examples: [
        {
          in: "hello",
          out: "pb1sa5dx",
          desc: "将 `hello` 编码为无填充 8 字符 Z-Base-32。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "pb1sa5dx",
          out: "hello",
          desc: "解码还原为 `hello`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Z-Base-32", "zbase32", "Zooko Base32", "Tahoe-LAFS encoding", "human-oriented base32", "Z-Base-32编码"],
    },
    en: {
      what: "Z-Base-32 is a human-oriented Base32 encoding designed by Zooko Wilcox-O'Hearn to minimize transcription errors by omitting ambiguous characters (`0, l, v, 2`) and omitting `=` padding.",
      principle: "Packs UTF-8 bytes into 5-bit groups mapped onto `ybndrfg8ejkmcpqxot1uwisza345h769` (zero-padding final partial bits without `=`). Decoding lowercases input, ignores whitespace and trailing `=`, validates every symbol, and unpacks 8-bit UTF-8 bytes.",
      usage: "No parameters. Bidirectional (`encode` and `decode`).\n\n```text\nhello\n```",
      tips: [
        "Contains `1, 8, 9` and omits `0, 2, l, v`, distinguishing it from RFC 4648 Base32 (`A-Z2-7`) and Crockford Base32.",
        "Unused trailing padding bits (< 8 bits) at the end of a stream are discarded during decoding.",
        "Source: [dCode Z-Base-32](https://www.dcode.fr/code-z-base-32).",
      ],
      formulas: [
        { tex: "L_{\\mathrm{zb32}}(n) = \\left\\lceil \\frac{8n}{5} \\right\\rceil", caption: "Output character length for n input bytes without padding" },
      ],
      examples: [
        {
          in: "hello",
          out: "pb1sa5dx",
          desc: "Encodes hello without padding.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "pb1sa5dx",
          out: "hello",
          desc: "Decodes Z-Base-32 back to hello.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Z-Base-32", "zbase32", "Zooko Base32", "human-readable base32", "Tahoe-LAFS base32", "Z-Base-32编码"],
    },
  },
  "d4-excess3": {
    zh: {
      what: "余 3 码（Excess-3 / Stibitz Code）是 George Stibitz 在早期十进制计算机中使用的自补码二进制编码十进制（BCD）方案：每位十进制数字加上偏置 `3` 后用 4 位二进制表示。",
      principle: "编码要求输入去除空白后全为十进制数字 `0..9`，将每位 $d$ 映射为 $(d + 3)$ 的 4 位二进制（范围 `0011` 至 `1100`），组间以空格分隔。解码过滤非 `0/1` 字符后每 4 位解析整数再减 `3`，若结果超出 `0..9`（即遇到 `0000..0010` 或 `1101..1111`）则显式报错。",
      usage: "无参数，支持双向转换：`encode` 十进制数字串转余 3 码，`decode` 余 3 码转十进制数字。\n\n```text\n42\n```",
      tips: [
        "余 3 码最大的数学特性是**自互补性**：数字 $d$ 与 $9-d$ 的 4 位二进制按位取反恰好互相等价（因为 $(d+3)+(9-d+3)=15=1111_2$），早期机械/继电器加法器借此简化十进制减法。",
        "由于 4 位编码只使用 `3..12`（即 `0011..1100`），首尾各 3 种编码状态为非法码字。",
        "来源：[dCode Code Excess-3](https://www.dcode.fr/code-excess-3)。",
      ],
      formulas: [
        { tex: "\\mathrm{XS3}(d) = (d + 3)_2,\\qquad \\mathrm{XS3}(9 - d) = \\overline{\\mathrm{XS3}(d)},\\quad d \\in \\{0..9\\}", caption: "余 3 码偏置映射与九补按位取反自补性质" },
      ],
      examples: [
        {
          in: "42",
          out: "0111 0101",
          desc: "`4+3=7 (0111)`，`2+3=5 (0101)`。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "0111 0101",
          out: "42",
          desc: "每 4 位减 3 还原十进制数 `42`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Excess-3", "Stibitz code", "余3码", "XS-3", "自补BCD码", "biased BCD"],
    },
    en: {
      what: "Excess-3 (XS-3 / Stibitz code) is a self-complementing binary-coded decimal (BCD) representation where each decimal digit $d$ is encoded as the 4-bit binary value of $d + 3$.",
      principle: "`encode` validates decimal digits (ignoring whitespace) and formats each digit as `(d + 3).toString(2).padStart(4, '0')`, space-separated. `decode` strips non-`0/1` characters, splits into 4-bit nibbles, subtracts 3, and rejects invalid states outside `0..9` (`0000..0010` and `1101..1111`).",
      usage: "No parameters. Bidirectional (`encode` and `decode`).\n\n```text\n42\n```",
      tips: [
        "Excess-3 is self-complementing: the bitwise NOT of `XS3(d)` equals `XS3(9 - d)`, simplifying 9's-complement decimal subtraction in hardware.",
        "Only 4-bit patterns `0011` through `1100` (`3..12`) are valid codewords.",
        "Source: [dCode Excess-3 Code](https://www.dcode.fr/code-excess-3).",
      ],
      formulas: [
        { tex: "\\mathrm{XS3}(d) = (d + 3)_2,\\qquad \\mathrm{XS3}(9 - d) = \\overline{\\mathrm{XS3}(d)}", caption: "Excess-3 bias and 9's-complement bitwise symmetry" },
      ],
      examples: [
        {
          in: "42",
          out: "0111 0101",
          desc: "4+3=7 (0111) and 2+3=5 (0101).",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "0111 0101",
          out: "42",
          desc: "Decodes Excess-3 nibbles back to 42.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Excess-3", "Stibitz code", "XS-3 BCD", "self-complementing BCD", "余3码", "biased decimal binary"],
    },
  },
  "d4-zalgo": {
    zh: {
      what: "Zalgo 组合字符（Écriture Zalgo）在每个原始字符后叠加若干 Unicode 组合变音符号（Combining Diacritical Marks, `U+0300..U+036F`），制造上下溢出叠加的「故障/诅咒字体」效果，并支持一键剥离全部组合记号还原干净文本。",
      principle: "编码时对每个码位附加强度 `level`（`1..3`）个组合字符，其码位由确定性公式 `0x0300 + ((cp * 7 + k * 13) % 0x70)` 计算（因而相同输入每次编码结果固定）。解码时先执行 NFD 分解，再清除 `U+0300..U+036F`、`U+1AB0..U+1AFF`、`U+1DC0..U+1DFF`、`U+20D0..U+20FF`、`U+FE20..U+FE2F` 五个组合符号区块，最后做 NFC 重组。",
      usage: "参数 `level` 仅在编码时生效，可选 `1`、`2`（默认）或 `3` 控制每个字符叠加的变音符个数。支持 `encode` 与 `decode`。\n\n```text\nHi\n```",
      tips: [
        "注意：由于 `decode` 会通过 NFD 剥离全部标准组合变音符号，如果原明文本身含有带重音的拉丁字符（如 `é`、`ç`），往返解码后也会一并失去原有重音（变成 `e`、`c`）。",
        "编码算法使用确定性取模公式而非随机数，方便测试与比对。",
        "来源：[dCode Écriture Zalgo](https://www.dcode.fr/obfuscation-diacritiques)。",
      ],
      examples: [
        {
          in: "Hi",
          param: "level=2",
          out: "H̸ͅi̿͌",
          desc: "确定性为每个字符附加 2 个组合变音符。",
          run: { dir: "encode", params: { level: "2" }, match: "exact" },
        },
        {
          in: "H̸ͅi̿͌",
          out: "Hi",
          desc: "剥离组合变音符并 NFC 重组还原 `Hi`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Zalgo text", "Écriture Zalgo", "Zalgo组合字符", "故障文字", "组合变音符混淆", "strip combining marks"],
    },
    en: {
      what: "Zalgo text obfuscator attaches Unicode combining diacritical marks (`U+0300..U+036F`) after each character for glitch/corrupted text effects, and cleans all combining blocks on decode.",
      principle: "`encode` appends `level` (`1..3`, default `2`) deterministic combining marks per character using `0x0300 + ((cp * 7 + k * 13) % 0x70)`. `decode` runs NFD decomposition, strips combining ranges `U+0300..U+036F`, `U+1AB0..U+1AFF`, `U+1DC0..U+1DFF`, `U+20D0..U+20FF`, `U+FE20..U+FE2F`, and recomposes with NFC.",
      usage: "Parameter `level` (`1`, `2` default, `3`) controls mark density when encoding. Bidirectional (`encode` / `decode`).\n\n```text\nHi\n```",
      tips: [
        "Because `decode` strips all standard combining diacritics after NFD, accented letters like `é` in the original text also become plain ASCII (`e`).",
        "Encoding is deterministic rather than random.",
        "Source: [dCode Zalgo Writing](https://www.dcode.fr/obfuscation-diacritiques).",
      ],
      examples: [
        {
          in: "Hi",
          param: "level=2",
          out: "H̸ͅi̿͌",
          desc: "Attaches 2 deterministic combining marks per character.",
          run: { dir: "encode", params: { level: "2" }, match: "exact" },
        },
        {
          in: "H̸ͅi̿͌",
          out: "Hi",
          desc: "Strips combining marks to restore Hi.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Zalgo text", "Écriture Zalgo", "glitch text", "combining diacritics obfuscation", "strip Zalgo", "Zalgo组合字符"],
    },
  },
  "d4-zwsp": {
    zh: {
      what: "零宽空格隐写（Espace Invisible ZWSP）把秘密文本的 UTF-8 字节逐比特编码为肉眼不可见的零宽字符序列：`U+200B`（Zero Width Space）表示比特 `0`，`U+200C`（Zero Width Non-Joiner）表示比特 `1`。",
      principle: "编码端用 `TextEncoder` 将文本转为 UTF-8 字节流，对每字节从最高位（bit 7）到最低位（bit 0）依次映射为 `\\u200b`（0）或 `\\u200c`（1）。解码端过滤输入中所有 `\\u200b` 与 `\\u200c`（忽略周围普通载体文字），要求总位数为 8 的正整数倍，再每 8 位拼回字节并以 UTF-8 解码。",
      usage: "无参数，支持双向：`encode` 生成纯零宽隐写串，`decode` 可直接从含普通可见文字的载体文本中提取隐写内容。\n\n```text\nAB\n```",
      tips: [
        "解码端会自动忽略除 `U+200B` 和 `U+200C` 之外的所有可见字符，因此可以直接把整段带有零宽水印的文本贴入 `decode` 提取秘密消息。",
        "部分聊天软件或剪贴板工具会自动剥离零宽字符；此外若隐写同时使用了 `U+200D`/`U+FEFF` 等其他零宽字符，本 op 只提取 `U+200B/U+200C`。",
        "来源：[dCode Espace Invisible ZWSP](https://www.dcode.fr/espace-sans-chasse)。",
      ],
      formulas: [
        { tex: "L_{\\mathrm{zw}} = 8 \\cdot B_{\\mathrm{UTF8}}", caption: "每个 UTF-8 字节编码为 8 个零宽比特字符" },
      ],
      examples: [
        {
          in: "AB",
          out: "\u200b\u200c\u200b\u200b\u200b\u200b\u200b\u200c\u200b\u200c\u200b\u200b\u200b\u200b\u200c\u200b",
          desc: "将 `AB`（`0x41 0x42`）编码为 16 个不可见零宽字符。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "\u200b\u200c\u200b\u200b\u200b\u200b\u200b\u200c\u200b\u200c\u200b\u200b\u200b\u200b\u200c\u200b",
          out: "AB",
          desc: "从零宽位流解码还原 `AB`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["ZWSP steganography", "Espace Invisible ZWSP", "零宽空格隐写", "零宽字符水印", "U+200B U+200C", "zero width binary"],
    },
    en: {
      what: "Zero-width space steganography encodes UTF-8 bytes bit-by-bit using invisible Unicode characters: `U+200B` (ZWSP) for `0` and `U+200C` (ZWNJ) for `1`.",
      principle: "`encode` reads UTF-8 bytes via `TextEncoder` and emits 8 bits MSB-first per byte (`\\u200b` for `0`, `\\u200c` for `1`). `decode` extracts only `\\u200b`/`\\u200c` from any carrier string, verifies total count is a non-zero multiple of 8, and decodes UTF-8.",
      usage: "No parameters. Bidirectional (`encode` and `decode`; `decode` ignores visible carrier characters).\n\n```text\nAB\n```",
      tips: [
        "You can paste an entire carrier paragraph containing hidden `U+200B`/`U+200C` bits into `decode` without stripping visible text first.",
        "Schemes that also encode bits with `U+200D` or `U+FEFF` are not covered by this two-symbol codec.",
        "Source: [dCode Invisible Space](https://www.dcode.fr/espace-sans-chasse).",
      ],
      formulas: [
        { tex: "L_{\\mathrm{zw}} = 8 \\cdot B_{\\mathrm{UTF8}}", caption: "Zero-width bit-string length for UTF-8 byte count" },
      ],
      examples: [
        {
          in: "AB",
          out: "\u200b\u200c\u200b\u200b\u200b\u200b\u200b\u200c\u200b\u200c\u200b\u200b\u200b\u200b\u200c\u200b",
          desc: "Encodes AB (0x41 0x42) into 16 invisible zero-width characters.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "\u200b\u200c\u200b\u200b\u200b\u200b\u200b\u200c\u200b\u200c\u200b\u200b\u200b\u200b\u200c\u200b",
          out: "AB",
          desc: "Recovers AB from the 16-bit zero-width stream.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["ZWSP steganography", "Espace Invisible ZWSP", "zero-width watermark", "invisible Unicode bits", "U+200B U+200C", "零宽空格隐写"],
    },
  },
  "d4-barcode1d": {
    zh: {
      what: "一维条码模块串编码器计算 EAN-8、POSTNET 与 PLANET 三种标准条码的校验位及对应的 `1/0` 条/空模块比特串（输出纯文本模块串；若需 PNG 图像渲染请使用主程序条码生成工具）。",
      principle: "`ean8` 读取 7 或 8 位数字（8 位时校验末位），按偶数位×3 奇数位×1 计算模 10 补数校验位，输出 67 模块串：`101`（起始）+ 4 个 L 码字 + `01010`（中隔）+ 3 个 R 码字 + R 校验字 + `101`（结束）。`postnet` 与 `planet` 共享 2-of-5 编码表，计算数字之和模 10 补数校验位并在首尾加护框 `1`。",
      usage: "参数 `sym` 可选 `ean8`（默认）、`postnet`、`planet`；参数 `data` 非空时优先于主输入框。\n\n```text\n1234567\n```",
      tips: [
        "注意：源码中 `postnet` 与 `planet` 共用同一份 5-bit `POSTNET` 码表（标准 USPS PLANET 在物理上实际上是 POSTNET 的高低条反转，即 3 高 2 低，因此两者作为高低条电平正好互补反转；本 op 对两者都输出同一 2-of-5 比特串）。",
        "EAN-8 输入 7 位自动补算第 8 位校验码，输入 8 位则会严格验证第 8 位是否正确。",
        "来源：[dCode EAN-8](https://www.dcode.fr/code-barres-ean8) 与 [POSTNET](https://www.dcode.fr/code-barres-code-postnet)。",
      ],
      formulas: [
        { tex: "c_{\\mathrm{EAN8}} = (10 - ((3(d_1+d_3+d_5+d_7) + (d_2+d_4+d_6)) \\bmod 10)) \\bmod 10", caption: "EAN-8 第 8 位校验码计算公式" },
      ],
      examples: [
        {
          in: "1234567",
          param: "sym=ean8",
          out: "数据: 12345670\n校验位: 0\n模块数: 67\n模块串: 1010011001001001101111010100011010101001110101000010001001110010101",
          desc: "生成 7 位数据的 EAN-8 校验位 `0` 与 67 位模块串。",
          run: { dir: "run", params: { sym: "ean8", data: "" }, match: "exact" },
        },
        {
          in: "75001",
          param: "sym=postnet",
          out: "数据: 750017\n校验位: 7\n模块数: 32\n模块串: 11000101010110001100000011100011",
          desc: "生成 5 位邮编的 POSTNET 校验位 `7` 与 32 位条高度串。",
          run: { dir: "run", params: { sym: "postnet", data: "" }, match: "exact" },
        },
      ],
      aka: ["1D barcode modules", "EAN-8 module bits", "POSTNET barcode", "PLANET barcode", "一维条码模块串", "条码校验位"],
    },
    en: {
      what: "1D barcode module encoder computes check digits and binary `1/0` module strings for EAN-8, POSTNET, and PLANET barcodes (text output only; use core `barcodeGen` for PNG images).",
      principle: "`ean8` accepts 7 or 8 digits (validating the 8th if given), computes the alternating `3-1` modulo-$10$ check digit, and outputs the 67-module `101 + 4*L + 01010 + 4*R + 101` bitstring. `postnet` and `planet` compute the sum-of-digits modulo-$10$ check digit and wrap 5-bit 2-of-5 digit patterns in `1...1` frame bars.",
      usage: "Parameters: `sym` (`ean8` default, `postnet`, `planet`) and optional `data` (overrides main input).\n\n```text\n1234567\n```",
      tips: [
        "Note that this implementation emits the same 2-of-5 `POSTNET` pattern for both `postnet` and `planet` (in physical USPS specs PLANET uses inverted bar heights relative to POSTNET).",
        "Providing 8 digits to `ean8` verifies the trailing check digit and throws an error on mismatch.",
        "Sources: [dCode EAN-8](https://www.dcode.fr/code-barres-ean8) & [POSTNET](https://www.dcode.fr/code-barres-code-postnet).",
      ],
      formulas: [
        { tex: "c_{\\mathrm{EAN8}} = (10 - ((3(d_1+d_3+d_5+d_7) + (d_2+d_4+d_6)) \\bmod 10)) \\bmod 10", caption: "EAN-8 check digit formula" },
      ],
      examples: [
        {
          in: "1234567",
          param: "sym=ean8",
          out: "数据: 12345670\n校验位: 0\n模块数: 67\n模块串: 1010011001001001101111010100011010101001110101000010001001110010101",
          desc: "Computes check digit 0 and 67-bit EAN-8 module pattern (labels remain Chinese).",
          run: { dir: "run", params: { sym: "ean8", data: "" }, match: "exact" },
        },
        {
          in: "75001",
          param: "sym=postnet",
          out: "数据: 750017\n校验位: 7\n模块数: 32\n模块串: 11000101010110001100000011100011",
          desc: "Encodes ZIP 75001 in POSTNET with check digit 7.",
          run: { dir: "run", params: { sym: "postnet", data: "" }, match: "exact" },
        },
      ],
      aka: ["1D barcode modules", "EAN-8 bits", "POSTNET encoder", "PLANET barcode", "barcode check digit", "一维条码模块串"],
    },
  },
  "d4-fib-coding": {
    zh: {
      what: "斐波那契编码（Codage de Fibonacci / Zeckendorf）是一种通用的自同步变长前缀整数编码（Universal Code），利用 Zeckendorf 定理将任意正整数唯一分解为不含相邻项的斐波那契数之和，并在最高位后再追加一个 `1` 作为码字终止分隔符 `11`。",
      principle: "基于 Zeckendorf 表示（取 $F_2=1, F_3=2, F_4=3, F_5=5, F_6=8, \\dots$）：编码 `BigInt` 正整数 $n > 0$ 时从大到小贪心减去不超过余数的最大斐波那契数（保证分解比特中绝无相邻 `1`），由低位到高位排列并在末尾追加终止符 `1`，使得任何有效码字恰在末尾出现唯一一次 `11`。解码去除非 `0/1` 字符、要求以 `1` 结尾（长度 $\\ge 2$），截去末尾终止 `1` 后按位权累加 $F_{i+2}$。",
      usage: "无参数，支持双向转换：`encode` 输入正整数，`decode` 输入以 `11` 结尾的斐波那契码字。\n\n```text\n10\n```",
      tips: [
        "与二进制权值（最高位在左）相反，斐波那契编码**最低位在最左**（$F_2=1$），终止标记 `11` 在最右（如 $10 = 2 + 8 = F_3 + F_6$ 对应 `01001` 加终止 `1` 得 `010011`）。",
        "码字内部不会出现 `11`，仅末尾以 `11` 结束，因此具备天然自同步抗位错特性，单比特翻转最多影响相邻两个码字。",
        "来源：[dCode Codage de Fibonacci](https://www.dcode.fr/codage-fibonacci)。",
      ],
      formulas: [
        { tex: "n = \\sum_{i=0}^{k-1} b_i F_{i+2},\\qquad b_i b_{i+1} = 0,\\quad F_2=1, F_3=2", caption: "Zeckendorf 唯一斐波那契分解（编码在末尾附加终止位 1 构成 11）" },
      ],
      examples: [
        {
          in: "10",
          out: "010011",
          desc: "$10 = 2 + 8$ 对应低位起 `01001` 加终止位 `1`。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "010011",
          out: "10",
          desc: "截去末位终止 `1` 后求和 $F_3 + F_6 = 2 + 8 = 10$。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Fibonacci coding", "Codage de Fibonacci", "Zeckendorf coding", "斐波那契编码", "前缀自同步码", "11 terminator code"],
    },
    en: {
      what: "Fibonacci coding is a universal self-synchronizing prefix code based on Zeckendorf's theorem: every positive integer has a unique sum of non-adjacent Fibonacci numbers, terminated by an extra `1` bit so `11` marks the codeword end.",
      principle: "`encode` decomposes a positive `BigInt` greedily over $F_2=1, F_3=2, F_4=3, F_5=5, \\dots$ from LSB on the left to MSB on the right, then appends `'1'` to form a unique trailing `11`. `decode` strips non-`0/1` characters, drops the trailing terminator `1`, and sums $F_{i+2}$ for each `'1'` bit.",
      usage: "No parameters. Bidirectional (`encode` positive integer; `decode` `0/1` codeword ending in `1`).\n\n```text\n10\n```",
      tips: [
        "Bit order is **LSB-first** (leftmost bit represents $F_2 = 1$), opposite of standard positional binary.",
        "Because `11` never occurs inside a Zeckendorf representation, `11` acts as an unambiguous codeword delimiter.",
        "Source: [dCode Fibonacci Coding](https://www.dcode.fr/codage-fibonacci).",
      ],
      formulas: [
        { tex: "n = \\sum_{i=0}^{k-1} b_i F_{i+2},\\qquad b_i b_{i+1} = 0,\\quad F_2=1, F_3=2", caption: "Zeckendorf decomposition (codeword appends a final 1)" },
      ],
      examples: [
        {
          in: "10",
          out: "010011",
          desc: "10 = 2 + 8 encodes LSB-first as 01001 plus terminator 1.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "010011",
          out: "10",
          desc: "Decodes 010011 back to 10.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Fibonacci coding", "Codage de Fibonacci", "Zeckendorf representation", "universal prefix code", "self-synchronizing code", "斐波那契编码"],
    },
  },
  "d4-negafib-coding": {
    zh: {
      what: "负斐波那契编码（Codage de NegaFibonacci）将负索引斐波那契数列 $F_{-1}=1, F_{-2}=-1, F_{-3}=2, F_{-4}=-3, F_{-5}=5, F_{-6}=-8, \\dots$ 作为位权基底，不用正负号即可唯一表示任意正、负整数和零，且同样不存在相邻的两个 `1`。",
      principle: "基底递推满足 $F_{k} = F_{k-2} - F_{k-1}$（即 $1, -1, 2, -3, 5, -8, 13, \\dots$）。编码端 `0` 输出 `'0'`；非零 `BigInt` 通过带剪枝与记忆化的回溯搜索在长度 60 项以内寻找无相邻 `1` 的分解（高位在左、低位 $F_{-1}=1$ 在右，与正斐波那契方向相反），输入过大超出搜界显式报错。解码端检查不存在 `11` 后按最右为 $F_{-1}=1$ 向左求和。",
      usage: "无参数，支持双向：`encode` 输入任意可表示整数（正/负/0），`decode` 输入不含 `11` 的 `0/1` 位串。\n\n```text\n10\n```",
      tips: [
        "注意位序约定：**最右位（LSB）**对应 $F_{-1}=1$，向左依次为 $-1, 2, -3, 5, -8, 13\\dots$，因此 $10 = 13 + (-3)$ 编码为 `1001000`，而 `101010` 代表 $-8 + (-3) + (-1) = -12$。",
        "编码器序列预建上限为 60 项（最大覆盖约 $10^{12}$ 量级），超过界限会报错拒绝。",
        "来源：[dCode Codage de NegaFibonacci](https://www.dcode.fr/codage-negafibonacci)。",
      ],
      formulas: [
        { tex: "F_{-(k+1)} = (-1)^k F_{k+1},\\qquad n = \\sum_{i=0}^{m-1} b_i F_{-(i+1)},\\quad b_i b_{i+1}=0", caption: "负斐波那契基底与无相邻 1 的唯一有符号整数表示" },
      ],
      examples: [
        {
          in: "10",
          out: "1001000",
          desc: "分解 $10 = 13 + (-3)$，最右位对应 $F_{-1}=1$。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "1001000",
          out: "10",
          desc: "按负斐波那契权值求和还原 `10`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["NegaFibonacci coding", "Codage de NegaFibonacci", "负斐波那契编码", "负基斐波那契", "signed Fibonacci representation", "no adjacent 1s"],
    },
    en: {
      what: "NegaFibonacci coding uses negatively indexed Fibonacci weights ($1, -1, 2, -3, 5, -8, \\dots$) to uniquely represent positive, negative, and zero integers without a sign bit and with no adjacent `1`s.",
      principle: "Weights follow $s_0=1, s_1=-1, s_i = s_{i-2} - s_{i-1}$ (precomputed up to 60 terms). `encode` maps `0` to `'0'` and uses bounded memoized backtracking to find a non-adjacent subset summing to `n`, placing MSB on the left and $F_{-1}=1$ on the right. `decode` rejects any `11` substring and sums weights right-to-left.",
      usage: "No parameters. Bidirectional (`encode` signed integer; `decode` `0/1` string without `11`).\n\n```text\n10\n```",
      tips: [
        "Unlike `d4-fib-coding`, NegaFibonacci output is **MSB-first** (rightmost bit has weight $+1$), and has no terminator bit.",
        "Encoding precomputes 60 sequence terms (covering up to ~$10^{12}$); larger inputs fail explicitly.",
        "Source: [dCode NegaFibonacci Coding](https://www.dcode.fr/codage-negafibonacci).",
      ],
      formulas: [
        { tex: "F_{-(k+1)} = (-1)^k F_{k+1},\\qquad n = \\sum_{i=0}^{m-1} b_i F_{-(i+1)},\\quad b_i b_{i+1}=0", caption: "NegaFibonacci basis and unique signed representation" },
      ],
      examples: [
        {
          in: "10",
          out: "1001000",
          desc: "10 = 13 + (-3), encoded MSB-first.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "1001000",
          out: "10",
          desc: "Decodes 1001000 back to 10.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["NegaFibonacci coding", "Codage de NegaFibonacci", "signed Fibonacci code", "negative Fibonacci base", "Zeckendorf signed", "负斐波那契编码"],
    },
  },
  "e3-keyrecover": {
    zh: {
      what: "列移位密钥恢复（Clé de Transposition）针对经典列换位密码（Columnar Transposition）在未知密钥情况下枚举密钥长度 $L \\in [2, \\text{maxlen}]$ 的所有列读取顺序，结合已知明文片段（crib）、可选自定义词表与英语双字母频率自动恢复最可能的列顺序和明文。",
      principle: "提取主框纯字母密文（长度 $4..240$），枚举 $L = 2..8$ 的全部 $L!$ 种列排列（单个 $L$ 排列数上限 $200000$，总运行超时保护 15 秒；`maxlen` 不可超 8）。对每个排列按列长度均分反解出候选明文，按三项加权打分：若命中 `crib` 直接加 $10^6 + 1000|\\text{crib}|$ 分；若在 `===` 后提供了每行一词的词表，运行 DP 词表覆盖评分并乘 `100`；否则或在此基础上叠加内置 40 个英语高频 bigram（`th`, `he`, `in`, ...）频率分。",
      usage: "主框填密文（若需词表辅助打分，在单独一行 `===` 后每行附一个候选词）。参数 `crib` 填已知明文片段（可选），`maxlen` 填最大尝试列数（整数 `2..8`，默认 `8`）。\n\n```text\nEORHLODLWL\ncrib=WORLD, maxlen=4\n```",
      tips: [
        "输出给出的列读取顺序从 `0` 起算（如 `[1 0 2]` 表示先读第 1 列、再第 0 列、再第 2 列，任何字母序相同的密钥词如 `KEY`、`CBA`、`DAC` 等价对应同一列序）。",
        "枚举量随 $L!$ 爆炸（$8! = 40320$），长密文加 `maxlen=8` 可能触发 15 秒保护；知晓大概宽度或有 `crib` 时建议把 `maxlen` 调小以提速。",
        "来源：[dCode Clé de Transposition](https://www.dcode.fr/cle-transposition)。",
      ],
      formulas: [
        { tex: "\\sum_{L=2}^{\\text{maxlen}} L! \\le \\sum_{L=2}^{8} L! = 46232", caption: "列数 2..8 范围内全排列搜索空间上界" },
      ],
      examples: [
        {
          in: "EORHLODLWL",
          param: "crib=WORLD, maxlen=4",
          out: "密文 10 字母；最佳列数 3，列读取顺序 [1 0 2]\n命中 crib「WORLD」\n明文：HELLOWORLD\n（列序从 0 起；任何同字母序的密钥词都给出同一顺序）",
          desc: "利用 crib `WORLD` 在列数 2..4 中恢复 3 列密钥 `[1 0 2]` 与明文 `HELLOWORLD`。",
          run: { dir: "run", params: { crib: "WORLD", maxlen: "4" }, match: "exact" },
        },
      ],
      aka: ["Transposition key recovery", "Clé de Transposition", "列移位密钥恢复", "列换位爆破", "columnar transposition attack", "crib key recovery"],
    },
    en: {
      what: "Columnar transposition key recovery brute-forces all column-reading permutations of key length $L \\in [2, \\text{maxlen}]$ ($\\text{maxlen} \\le 8$) and ranks candidate plaintexts using an optional crib, optional custom wordlist, and English bigram frequencies.",
      principle: "Strips non-letters from ciphertext (4..240 letters) and iterates over all $L!$ column orders for $2 \\le L \\le \\text{maxlen}$ (guarded by 200k permutations/length and a 15-second timeout). Scores each decryption by: crib bonus ($10^6 + 1000|\\text{crib}|$), optional DP word coverage (`100 * chars_covered`) from lines after `===`, and top-40 English bigram scores.",
      usage: "Enter ciphertext (optionally followed by `===` and one dictionary word per line). Parameters: `crib` (optional known plaintext substring) and `maxlen` (`2..8`, default `8`).\n\n```text\nEORHLODLWL\ncrib=WORLD, maxlen=4\n```",
      tips: [
        "Returned column order is 0-based (`[1 0 2]` means column 1 was read first, then 0, then 2); all keywords sharing the same relative rank order are equivalent.",
        "Pure transposition only—non-letter characters and padding rules must match standard incomplete-columnar layout.",
        "Source: [dCode Transposition Key](https://www.dcode.fr/cle-transposition).",
      ],
      formulas: [
        { tex: "\\sum_{L=2}^{\\text{maxlen}} L! \\le \\sum_{L=2}^{8} L! = 46232", caption: "Total column-order permutations searched up to length 8" },
      ],
      examples: [
        {
          in: "EORHLODLWL",
          param: "crib=WORLD, maxlen=4",
          out: "密文 10 字母；最佳列数 3，列读取顺序 [1 0 2]\n命中 crib「WORLD」\n明文：HELLOWORLD\n（列序从 0 起；任何同字母序的密钥词都给出同一顺序）",
          desc: "Recovers key order [1 0 2] and plaintext HELLOWORLD using crib WORLD (report remains Chinese).",
          run: { dir: "run", params: { crib: "WORLD", maxlen: "4" }, match: "exact" },
        },
      ],
      aka: ["Transposition key recovery", "Clé de Transposition", "columnar transposition solver", "key length permutation", "crib transposition attack", "列移位密钥恢复"],
    },
  },
  "e3-mrz": {
    zh: {
      what: "MRZ 身份证/护照解析（ICAO Doc 9303）解析并校验国际旅行证件机读区（Machine Readable Zone），支持 TD1（3×30 字符身份证/欧盟新卡）、TD2（2×36 字符证件）与 TD3（2×44 字符护照）三种版式。",
      principle: "严格允许 `A-Z`、`0-9` 与填充符 `<`（支持单行 90/72/88 连续字符自动拆行）。按 ICAO 9303 规范提取签发国、国籍、姓氏/名字（`<<` 分隔）、证件号、出生日期、性别、有效期及可选个人号，并按模 10 加权循环权重 `7, 3, 1`（`<` 取 0，`0-9` 取数值，`A-Z` 取 `10..35`）逐项核对证件号、日期、个人号及全局复合校验位（Composite Check Digit），输出每项 `✓` 或错误 `✗` 期望值。",
      usage: "无参数。粘贴 2 行或 3 行标准 MRZ 文本（或连续无空格整行 72/88/90 字符）。\n\n```text\nP<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10\n```",
      tips: [
        "本工具仅解析标准 ICAO 机读区文本并核验校验位，不读取卡面可视化版式或 NFC/RFID 芯片（BAC/PACE）数据。",
        "两位年份推断按当前年份两位（出生年 `<= nowYY` 计 2000+，有效期 `< 70` 计 2000+）推算；跨世纪百年老人或超远期证件需自行核对世纪前缀。",
        "来源：[dCode Carte d'Identité Européenne](https://www.dcode.fr/carte-identite-europenne) 与 [Carte d'Identité Française](https://www.dcode.fr/carte-identite-francaise)。",
      ],
      formulas: [
        { tex: "d = \\left(\\sum_{i=0}^{k-1} v(c_i) \\cdot w_{i \\bmod 3}\\right) \\bmod 10,\\qquad w = (7, 3, 1)", caption: "ICAO Doc 9303 机读区加权模 10 校验位算法" },
      ],
      examples: [
        {
          in: "P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10",
          out: "MRZ 版式：TD3（2×44 护照）\n证件类型：P<\n签发/国家：UTO / UTO\n姓名：ERIKSSON, ANNA MARIA\n证件号：L898902C3\n出生日期：1974-08-12\n性别：F（女）\n有效期至：2012-04-15\n个人号：ZE184226B\n证件号：6 ✓\n出生日期：2 ✓\n有效期：9 ✓\n个人号：1 ✓\n复合校验位：0 ✓\n校验：全部通过",
          desc: "解析 ICAO 官方 TD3 样本（Utopia 护照）并验证全部 5 个校验位。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["MRZ parser", "Carte d'Identité EU", "ICAO 9303", "护照机读区解析", "TD1 TD2 TD3 MRZ", "passport check digit"],
    },
    en: {
      what: "MRZ passport & ID parser decodes and verifies Machine Readable Zones per ICAO Doc 9303 across TD1 (3×30 ID cards), TD2 (2×36), and TD3 (2×44 passports).",
      principle: "Validates `[A-Z0-9<]` characters (auto-splitting unbroken 90/72/88-char lines), extracts document type, issuing state, nationality, surname/given names (`<<` delimiter), document number, DOB, sex, expiry, and optional personal number, and verifies every field check digit plus the composite check digit using repeating weights `(7, 3, 1)` modulo $10$ (`< = 0`, `0-9`, `A-Z = 10..35`).",
      usage: "No parameters. Paste 2 or 3 MRZ lines (or a single 72/88/90-character string).\n\n```text\nP<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10\n```",
      tips: [
        "Decodes MRZ text and check digits only; visual card zones and RFID/NFC chip data are outside scope.",
        "Two-digit year century inference pivots on current UTC year for birthdates and `< 70` for expiry dates.",
        "Sources: [dCode European ID](https://www.dcode.fr/carte-identite-europenne) & [French ID](https://www.dcode.fr/carte-identite-francaise).",
      ],
      formulas: [
        { tex: "d = \\left(\\sum_{i=0}^{k-1} v(c_i) \\cdot w_{i \\bmod 3}\\right) \\bmod 10,\\qquad w = (7, 3, 1)", caption: "ICAO Doc 9303 weighted mod-10 check digit" },
      ],
      examples: [
        {
          in: "P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10",
          out: "MRZ 版式：TD3（2×44 护照）\n证件类型：P<\n签发/国家：UTO / UTO\n姓名：ERIKSSON, ANNA MARIA\n证件号：L898902C3\n出生日期：1974-08-12\n性别：F（女）\n有效期至：2012-04-15\n个人号：ZE184226B\n证件号：6 ✓\n出生日期：2 ✓\n有效期：9 ✓\n个人号：1 ✓\n复合校验位：0 ✓\n校验：全部通过",
          desc: "Parses the official ICAO TD3 test passport and passes all 5 check digits (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["MRZ parser", "Carte d'Identité EU", "ICAO Doc 9303", "TD1 TD2 TD3", "passport MRZ check", "机读区解析"],
    },
  },
  "e3-guitar": {
    zh: {
      what: "吉他和弦指板（Notation des Accords de Guitare）根据和弦名称推导出音程构成音，并纯算法搜索标准调弦（`E A D G B e`）在 `0..12` 品内可弹奏的按弦指法，按人体工学评分输出前 3 个最佳指法与 ASCII 六线指板图。",
      principle: "解析根音、升降号（`#`/`b`）与 18 种和弦性质（`maj`, `m`, `7`, `maj7`, `m7`, `dim`, `dim7`, `aug`, `sus2`, `sus4`, `6`, `m6`, `9`, `m9`, `maj9`, `add9`, `7sus4`, `m7b5`），计算出半音集合。在 6 根空弦 MIDI 音高 `[40, 45, 50, 55, 59, 64]` 与 `0..12` 品及闷弦 `x` 之间回溯搜索（要求至少 3 根弦发声、跨度 $\\le 4$ 品、至少覆盖 3 个不同音高类），依据发声弦数、品位跨度、最低音是否为根音（+100）、空弦数、低把位偏好及内部闷弦惩罚进行排序，输出前 3 个指法。",
      usage: "无参数。输入一个或多个和弦名（空格或逗号分隔，一次最多 20 个，如 `C Am G7 F#m7b5`）。\n\n```text\nC\n```",
      tips: [
        "指法由纯约束搜索与打分算法实时生成，不依赖预设和弦图数据库，因此有时会出现罕见的高把位或特定手指伸展变体。",
        "仅支持标准六弦 `EADGBE` 调弦，不支持变调夹（Capo）或降 D（Drop D）等特殊调弦，也不解析斜杠低音和弦（如 `C/G`）。",
        "来源：[dCode Notation des Accords de Guitare](https://www.dcode.fr/notation-accords-guitare)。",
      ],
      examples: [
        {
          in: "C",
          out: "C (C E G)  指法 x32010  品位 0..3\nE |--x--\nA |--3--\nD |--2--\nG |--0--\nB |--1--\ne |--0--\n\nC (C E G)  指法 x32013  品位 0..3\nE |--x--\nA |--3--\nD |--2--\nG |--0--\nB |--1--\ne |--3--\n\nC (C E G)  指法 x3201x  品位 0..3\nE |--x--\nA |--3--\nD |--2--\nG |--0--\nB |--1--\ne |--x--",
          desc: "为 `C` 大三和弦搜索出标准开放把位 `x32010` 等前 3 种指法。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Guitar chords", "Accords de Guitare", "吉他和弦指板", "EADGBE指法搜索", "ASCII六线图", "chord voicing finder"],
    },
    en: {
      what: "Guitar chord fingerboard derives chord tones from chord symbols and algorithmically searches playable standard-tuning (`E A D G B e`) voicings across frets `0..12`, returning the top 3 ranked ASCII fretboard diagrams.",
      principle: "Supports 18 chord qualities (`maj`, `m`, `7`, `maj7`, `m7`, `dim`, `dim7`, `aug`, `sus2`, `sus4`, `6`, `m6`, `9`, `m9`, `maj9`, `add9`, `7sus4`, `m7b5`). Searches combinations across MIDI open strings `[40, 45, 50, 55, 59, 64]` with fret span $\\le 4$, $\\ge 3$ sounding strings, and $\\ge 3$ pitch classes, ranking by root-in-bass (+100), span, open strings, low fret preference, and interior mute penalties.",
      usage: "No parameters. Enter up to 20 chord names separated by spaces or commas (e.g. `C Am G7 F#m7b5`).\n\n```text\nC\n```",
      tips: [
        "Voicings are computed algorithmically rather than looked up in a fixed chord chart database.",
        "Assumes standard `EADGBE` tuning; slash-bass chords (e.g. `C/G`) and alternate tunings are unsupported.",
        "Source: [dCode Guitar Chords](https://www.dcode.fr/notation-accords-guitare).",
      ],
      examples: [
        {
          in: "C",
          out: "C (C E G)  指法 x32010  品位 0..3\nE |--x--\nA |--3--\nD |--2--\nG |--0--\nB |--1--\ne |--0--\n\nC (C E G)  指法 x32013  品位 0..3\nE |--x--\nA |--3--\nD |--2--\nG |--0--\nB |--1--\ne |--3--\n\nC (C E G)  指法 x3201x  品位 0..3\nE |--x--\nA |--3--\nD |--2--\nG |--0--\nB |--1--\ne |--x--",
          desc: "Finds open C major voicings including x32010 (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Guitar chord diagrams", "Accords de Guitare", "EADGBE voicings", "ASCII guitar tab", "chord fingering search", "吉他和弦指板"],
    },
  },
  "e3-staff": {
    zh: {
      what: "文本五线谱 / ABC 记谱（Partition / Portée）把英美音名或法语唱名（如 `C4`、`F#5`、`do4`、`A4/8`）转换为 MIDI 音高编号、标准 ABC 音乐记谱文本以及高音谱号 ASCII 五线谱视图。",
      principle: "正则解析 `([A-Ga-g]|do|re|mi|fa|sol|la|si|ré)([#b]?)(-?\\d)(?:/(1|2|4|8|16))?`（每次最多 200 个音符）：必须明确写出八度数字与可选时值分母（默认 4 分音符）。计算 MIDI 号 $12(\\text{octave}+1)+\\text{pc}$，生成 `M:4/4 L:1/4 K:C` 的 ABC 记谱（高八度用小写加 `'`，低八度加大写加 `,`），并按自然音阶步长绘制包含高音谱号五条基准线（`E4, G4, B4, D5, F5`，对应内部步号 `30, 32, 34, 36, 38`）的文本五线谱。",
      usage: "无参数。输入空白、逗号或分号分隔的带八度音符序列（如 `C4 D4 E4 F4` 或 `do4/8 mi4/8 sol4`）。\n\n```text\nC4 D4 E4 F4\n```",
      tips: [
        "每个音符都必须携带八度数字（如 `C4`、`do4`），不带八度的裸音名 `C` 或 `do` 会解析失败。",
        "ASCII 五线谱按音名字母纵向定线/间位置（不区分 `#`/`b` 变音符号绘在谱表上），具体升降音高请看首行音名与 ABC 记谱行（`^` 表示升号）。",
        "来源：[dCode Partition / Portée de Musique](https://www.dcode.fr/partition-musique)。",
      ],
      formulas: [
        { tex: "m = 12(\\mathrm{octave} + 1) + \\mathrm{pc},\\qquad \\text{diatonic step} = 7\\cdot\\mathrm{octave} + d_{\\mathrm{letter}}", caption: "MIDI 半音编号与五线谱自然音级纵坐标" },
      ],
      examples: [
        {
          in: "C4 D4 E4 F4",
          out: "音符：C4(60) D4(62) E4(64) F4(65)\nABC：\nX:1\nT:Note sequence\nM:4/4\nL:1/4\nK:C\nC D E F|\nASCII 五线谱：\n40  |    \n39  |    \n38 =|----\n37  |    \n36 =|----\n35  |    \n34 =|----\n33  |    \n32 =|----\n31  |   F\n30 =|--E-\n29  | D  \n28  |C   \n27  |    \n26  |    ",
          desc: "输出 MIDI 号、ABC 曲谱文本与高音谱号 ASCII 五线谱。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Musical staff", "Partition Portée", "ABC notation", "文本五线谱", "ASCII五线谱", "note sequence to ABC"],
    },
    en: {
      what: "Text musical staff & ABC notation converts pitch-octave tokens (`C4`, `F#5`, `do4`, `A4/8`) into MIDI note numbers, standard ABC notation, and an ASCII treble-clef staff diagram.",
      principle: "Parses up to 200 tokens matching `([A-Ga-g]|do|re|mi|fa|sol|la|si|ré)([#b]?)(-?\\d)(?:/(1|2|4|8|16))?` (octave is mandatory; duration defaults to quarter note `4`). Emits `M:4/4 L:1/4 K:C` ABC text and renders diatonic staff lines `E4, G4, B4, D5, F5` (`steps 30, 32, 34, 36, 38`).",
      usage: "No parameters. Enter space-, comma-, or semicolon-separated note tokens with explicit octaves.\n\n```text\nC4 D4 E4 F4\n```",
      tips: [
        "Every token must include an octave integer (e.g., `C4`, `do4`); bare `C` or `do` throws a parse error.",
        "The ASCII staff plots diatonic letter steps only; check the ABC line (`^` sharps) and MIDI list for exact chromatic pitch.",
        "Source: [dCode Musical Staff](https://www.dcode.fr/partition-musique).",
      ],
      formulas: [
        { tex: "m = 12(\\mathrm{octave} + 1) + \\mathrm{pc},\\qquad \\mathrm{step} = 7\\cdot\\mathrm{octave} + d_{\\mathrm{letter}}", caption: "MIDI pitch and diatonic staff vertical coordinate" },
      ],
      examples: [
        {
          in: "C4 D4 E4 F4",
          out: "音符：C4(60) D4(62) E4(64) F4(65)\nABC：\nX:1\nT:Note sequence\nM:4/4\nL:1/4\nK:C\nC D E F|\nASCII 五线谱：\n40  |    \n39  |    \n38 =|----\n37  |    \n36 =|----\n35  |    \n34 =|----\n33  |    \n32 =|----\n31  |   F\n30 =|--E-\n29  | D  \n28  |C   \n27  |    \n26  |    ",
          desc: "Generates MIDI numbers, ABC notation, and ASCII treble staff (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Musical staff", "Partition Portée", "ABC notation converter", "ASCII treble clef", "solfege to ABC", "文本五线谱"],
    },
  },
  "e4-code93": {
    zh: {
      what: "Code 93 条码（含 Full ASCII）是由 Intermec 于 1982 年设计的紧凑型一维条码，相比 Code 39 密度更高且通过双校验字符（`C` 与 `K` 模 47）和四个移位前缀（`($)`, `(%)`, `(/)`, `(+)`）支持全部 128 个 ASCII 字符。",
      principle: "48 个码字表（0–42 为基础字符 `0-9 A-Z - . SP $ / + %`，43–46 为四个控制前缀，47 为起止符 `*`），每个码字由 9 个条/空模块构成（`1` 条 `0` 空）。编码支持 ASCII `0..127`（上限 4000 符号），计算校验符 `C` 与 `K`（注：**代码实现 `c93Check` 对 `C` 与 `K` 均使用 1..20 循环权重模 47**，而非部分标准文本中对 `K` 采用 1..15 权重上限），末尾加 1 位终止条 `1` 输出 `0/1` 模块串。解码自动验证起止符与 `C`/`K` 校验并展开扩展前缀。",
      usage: "无参数，支持双向：`encode` 输入 ASCII 文本生成校验位与 `0/1` 模块串，`decode` 粘贴 `0/1` 模块串验证并还原文本。\n\n```text\nCODE93\n```",
      tips: [
        "请注意本实现的细节差异：标准 AIM Code 93 规范中校验 `C` 权重上限为 20、校验 `K` 权重上限为 15；而当前 `c93Check` 对 `C` 和 `K` 都使用了 `1..20` 循环权重，在数据符号数 $> 14$ 时生成的 `K` 校验符会与外部 15 上限扫描器不同。",
        "编码字符集覆盖全 ASCII 0–127，非 ASCII 字符（如中文）会报错。",
        "来源：[dCode Code Barres 93](https://www.dcode.fr/code-barres-code-93)。",
      ],
      formulas: [
        { tex: "C = \\left(\\sum_{i=1}^{n} v_{n-i} \\cdot (1 + ((i-1) \\bmod 20))\\right) \\bmod 47", caption: "Code 93 校验字符 C 的模 47 加权和（本实现 K 亦采用同函数）" },
      ],
      examples: [
        {
          in: "CODE93",
          out: "校验C: P\n校验K: V\n模块数: 91\n模块串: 1010111101101000101001011001100101001100100101000010101010000101000101101100110101010111101",
          desc: "编码 `CODE93`（6 符号 + C + K + 2 起止符 = 90 模块 + 1 终止条 = 91 模块）。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "1010111101101000101001011001100101001100100101000010101010000101000101101100110101010111101",
          out: "CODE93",
          desc: "验证起止符与 C/K 校验后解码还原 `CODE93`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Code 93", "Code Barres 93", "Full ASCII Code 93", "Code93条码", "C K mod 47", "9-module barcode"],
    },
    en: {
      what: "Code 93 (with Full ASCII) is a high-density 1D barcode introduced by Intermec in 1982, encoding all 128 ASCII characters using 9-module codewords, four shift prefixes (`($)`, `(%)`, `(/)`, `(+)`), and two modulo-$47$ check characters (`C` and `K`).",
      principle: "Maps ASCII `0..127` to 1- or 2-symbol sequences over values `0..46` (max 4,000 symbols), computes check characters `C` and `K` ($\\bmod 47$), wraps in start/stop `*` (value 47), and appends a final termination bar `'1'`. Note: `c93Check` applies `1..20` weight cycling to **both** `C` and `K` (whereas AIM standard caps `K` weights at 15 for payloads > 14 symbols). `decode` verifies framing and both check digits.",
      usage: "No parameters. `encode` converts ASCII `0..127` to `0/1` modules; `decode` verifies and decodes `0/1` module strings.\n\n```text\nCODE93\n```",
      tips: [
        "Implementation caveat: `K` uses the same `1..20` weight cycle as `C`, so payloads longer than 14 symbols differ from AIM scanners that cap `K` weights at 15.",
        "Non-ASCII characters outside `0..127` raise an error.",
        "Source: [dCode Code 93](https://www.dcode.fr/code-barres-code-93).",
      ],
      formulas: [
        { tex: "C = \\left(\\sum_{i=1}^{n} v_{n-i} \\cdot (1 + ((i-1) \\bmod 20))\\right) \\bmod 47", caption: "Mod-47 weighted checksum (used for both C and K in this implementation)" },
      ],
      examples: [
        {
          in: "CODE93",
          out: "校验C: P\n校验K: V\n模块数: 91\n模块串: 1010111101101000101001011001100101001100100101000010101010000101000101101100110101010111101",
          desc: "Encodes CODE93 with check digits P and V into 91 modules (labels remain Chinese).",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: "1010111101101000101001011001100101001100100101000010101010000101000101101100110101010111101",
          out: "CODE93",
          desc: "Verifies C/K checksums and decodes back to CODE93.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Code 93", "Code Barres 93", "Full ASCII barcode", "mod 47 check digits", "9-module bar code", "Code93条码"],
    },
  },
  "e4-codabar": {
    zh: {
      what: "Codabar 条码是由 Pitney Bowes 于 1972 年研发的离散型自校验一维条码，常见于图书馆藏书号、血站采血袋与快递单据，支持数字 `0–9`、六个符号 `- $ : / . +` 与起止符 `A/B/C/D`。",
      principle: "每个字符由 7 个交替的条-空元素（4 条 3 空）组成，编码为 `1`（窄）与 `2`（宽）的 7 位宽度串。`encode` 自动识别文本首尾是否自带 `A/B/C/D` 起止符（否则采用参数 `start` 与 `stop`），输出 7 元宽度串以及按窄=1、宽=3、字符间隔=`0` 展开的 `0/1` 模块串。`decode` 解析以 `A..D` 起止的 7 位 `1/2` 宽度串并还原数据主体（不含起止符）。",
      usage: "参数 `start`（默认 `A`）与 `stop`（默认 `B`），仅在输入文本首尾未自带 `A/B/C/D` 时生效。`encode` 输入数据如 `12345`；`decode` 输入宽度串如 `A111122...B`。\n\n```text\n12345\n```",
      tips: [
        "注意：`decode` 的输入格式是**含 `A/B/C/D` 起止符的 7 位 `1/2` 宽度串**（而非 `0/1` 模块串），且解码输出会自动剥离起止符只保留数据字符。",
        "Codabar 字符集支持 `-`、`$`、`:`、`/`、`.`、`+` 六个符号，但不支持普通英文字母作为数据字符。",
        "来源：[dCode Code Barres Codabar](https://www.dcode.fr/code-barres-codabar)。",
      ],
      examples: [
        {
          in: "12345",
          param: "start=A, stop=B",
          out: "起始: A\n终止: B\n宽度串: A11112211112112221111111211212111121B\n模块串: 1011100010001010101110001010100010111011100010101010111010001011101010001010001000101110",
          desc: "编码 `12345` 并附加起止符 `A` 与 `B`。",
          run: { dir: "encode", params: { start: "A", stop: "B" }, match: "exact" },
        },
        {
          in: "A11112211112112221111111211212111121B",
          out: "12345",
          desc: "解码 7 元素宽度串还原数据主体 `12345`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Codabar", "Code Barres Codabar", "NW-7 barcode", "USD-4", "7-element width barcode", "Codabar条码"],
    },
    en: {
      what: "Codabar is a discrete, self-checking 1D barcode developed in 1972 (used in libraries, blood banks, and shipping slips) encoding `0–9`, `- $ : / . +`, and `A/B/C/D` start/stop delimiters.",
      principle: "Each character maps to a 7-element bar/space width pattern of `1` (narrow) and `2` (wide). `encode` uses leading/trailing `A..D` if present or falls back to `start`/`stop` parameters, emitting both the `1/2` width string and a `0/1` module string (wide=3, inter-character gap=0). `decode` reads `A..D`-framed 7-digit width strings and strips the start/stop delimiters.",
      usage: "Parameters: `start` (`A` default) and `stop` (`B` default), applied when omitted in input. `decode` takes the `A...B` width string.\n\n```text\n12345\n```",
      tips: [
        "`decode` parses `1/2` width strings framed by `A..D` (not `0/1` module bitstrings) and returns the payload without start/stop characters.",
        "Letters `A–D` are allowed only as start/stop symbols, not inside the payload; supported punctuation is `-`, `$`, `:`, `/`, `.`, `+`.",
        "Source: [dCode Codabar](https://www.dcode.fr/code-barres-codabar).",
      ],
      examples: [
        {
          in: "12345",
          param: "start=A, stop=B",
          out: "起始: A\n终止: B\n宽度串: A11112211112112221111111211212111121B\n模块串: 1011100010001010101110001010100010111011100010101010111010001011101010001010001000101110",
          desc: "Encodes 12345 with A/B delimiters (labels remain Chinese).",
          run: { dir: "encode", params: { start: "A", stop: "B" }, match: "exact" },
        },
        {
          in: "A11112211112112221111111211212111121B",
          out: "12345",
          desc: "Decodes the width string back to 12345.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["Codabar", "Code Barres Codabar", "NW-7", "library barcode", "7-element width code", "Codabar条码"],
    },
  },
  "e4-postal-fr": {
    zh: {
      what: "法国邮政 4 态条码（Code Barres Postal Français / La Poste 荧光分拣条码）是印在法国信封底部用于自动化分拣的 2-of-6 编码：每位十进制数字由 4 根长竖线 `|` 与 2 个短点 `.` 组成，且整串**按从右向左顺序**排列。",
      principle: "编码端校验 `1..40` 位纯十进制数字（自动忽略空白），将数字序列**倒序**（右起读码）后把每位映射到固定的 6 符号 4-竖-2-点组（如 `0 → ..||||`, `1 → .|.|||`, `7 → ||..||`），按组以空格分隔输出。解码端去除空白、要求长度为 6 的倍数且每组恰含 4 个 `|` 与 2 个 `.`，查逆表后再次倒序还原原始邮编数字。",
      usage: "无参数。`encode` 输入 1..40 位数字（如 5 位法国邮编 `75001`）；`decode` 输入由 `.` 与 `|` 构成的 6 字符分组。\n\n```text\n75001\n```",
      tips: [
        "特别注意该条码**从右向左**排列各位数字：例如 `75001` 的首组 `.|.|||` 对应最末位 `1`，末组 `||..||` 对应首位 `7`。",
        "总共恰好存在 $\\binom{6}{2} = 15$ 种 4-竖-2-点组合，其中前 10 种对应数字 `0..9`。",
        "来源：[dCode Code Barres Postal Français](https://www.dcode.fr/code-barres-postal-francais)。",
      ],
      formulas: [
        { tex: "\\binom{6}{4} = 15 \\ge 10", caption: "每组 6 位置中 4 根竖线与 2 个点的组合空间" },
      ],
      examples: [
        {
          in: "75001",
          out: ".|.||| ..|||| ..|||| |.|.|| ||..||",
          desc: "按从右向左顺序编码巴黎邮编 `75001`。",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: ".|.||| ..|||| ..|||| |.|.|| ||..||",
          out: "75001",
          desc: "验证每组 4 竖 2 点并逆序还原 `75001`。",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["French postal barcode", "Code Barres Postal Français", "法国邮政条码", "La Poste barcode", "4竖2点条码", "orange fluorescent barcode"],
    },
    en: {
      what: "French postal barcode (La Poste routing code) encodes `1..40` decimal digits using 6-bar groups of four tall bars (`|`) and two short dots (`.`) written in **right-to-left** digit order.",
      principle: "`encode` strips spaces, validates `1..40` digits, reverses the digit string, and maps each digit to its 6-symbol 4-of-6 pattern (`0=..||||`, `1=.|.|||`, …, `9=|||..|`). `decode` strips spaces, checks each 6-char group has exactly four `|` and two `.`, maps back, and reverses the result.",
      usage: "No parameters. `encode` accepts `1..40` digits; `decode` accepts `.` and `|` groups.\n\n```text\n75001\n```",
      tips: [
        "Digits are ordered **right-to-left**, so the leftmost 6-symbol group represents the rightmost digit (`1` in `75001`).",
        "Of $\\binom{6}{4} = 15$ possible 4-bar-2-dot patterns, 10 are assigned to digits `0–9`.",
        "Source: [dCode French Postal Barcode](https://www.dcode.fr/code-barres-postal-francais).",
      ],
      formulas: [
        { tex: "\\binom{6}{4} = 15 \\ge 10", caption: "Valid 4-bar, 2-dot combinations per 6-position digit" },
      ],
      examples: [
        {
          in: "75001",
          out: ".|.||| ..|||| ..|||| |.|.|| ||..||",
          desc: "Encodes 75001 right-to-left.",
          run: { dir: "encode", params: {}, match: "exact" },
        },
        {
          in: ".|.||| ..|||| ..|||| |.|.|| ||..||",
          out: "75001",
          desc: "Decodes back to 75001.",
          run: { dir: "decode", params: {}, match: "exact" },
        },
      ],
      aka: ["French postal barcode", "Code Barres Postal Français", "La Poste barcode", "4-bar 2-dot code", "right-to-left postal", "法国邮政条码"],
    },
  },
  "e4-geek": {
    zh: {
      what: "Geek Code 结构化解码器解析 1990 年代 Usenet/电子邮件签名流行极客自白编码（Robert Hayden 提出，v3.12 常见标头 `GCS`/`GIT`/`GAT` 等），识别各个兴趣与属性类别前缀、加减号或数值等级以及修饰标记。",
      principle: "去除 `-----BEGIN/END GEEK CODE BLOCK-----` 框线与 `Version:` 行后按空白拆分 token。识别标头（`GCS`, `GIT`, `GAT`, `GSS`, `GS`, `GE`, `GR`），随后按最长前缀匹配 35 个经典类别（如 `DI`, `PE`, `PGP`, `PS`, `tv`, `C`, `L`, `U`, `W`, `Y`, `a`, `d`, `e`, `r`, `y` 等），统计后缀中的数字或 `+`/`-` 个数并列出修饰标记 `@`、`$`、`?`、`*`、`!`。输出精炼结构化类别与等级，不复刻原站冗长自然语言段子文本。",
      usage: "无参数。直接粘贴完整 Geek Code 签名块或单行类别 token 列表。\n\n```text\nGCS d-- s:+ a22 C+++ UB++ PGP t+ 5? tv+ b+ DI+ D+ e* h! r-- y?\n```",
      tips: [
        "类别标签严格区分大小写（例如大写 `D` 为 Doom，小写 `d` 为 Dress 着装；`P` 为 Perl，`PGP` 为 PGP）。",
        "标头与跨类别斜杠组合（如 `s:+`）会按前缀类别匹配并提取其中出现的 `+`/`-`/数字等级，不做多值分别拆行。",
        "来源：[dCode Code Geek](https://www.dcode.fr/code-geek)。",
      ],
      examples: [
        {
          in: "GCS d-- s:+ a22 C+++ UB++ PGP t+ 5? tv+ b+ DI+ D+ e* h! r-- y?",
          out: "Geek Code token: 17，已识别: 17\nGCS → 标头/版本\nd-- → 着装 (Dress): -2\ns:+ → 体型 (Shape): +1\na22 → 年龄 (Age): 数值 22\nC+++ → 计算机 (Computers): +3\nUB++ → UNIX (UNIX): +2\nPGP → PGP (PGP): 0\nt+ → 星际迷航 (Star Trek): +1\n5? → 巴比伦 5 号 (Babylon 5): 0 [?]\ntv+ → 电视 (TV): +1\nb+ → 书籍 (Books): +1\nDI+ → 呆伯特 (Dilbert): +1\nD+ → 毁灭战士 (Doom): +1\ne* → 教育 (Education): 0 [*]\nh! → 住房 (Housing): 0 [!]\nr-- → 感情 (Relationships): -2\ny? → 性别（男） (Sex (Male)): 0 [?]",
          desc: "结构化识别 17 个 Geek Code 类别、等级与修饰符号。",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Geek Code", "Code Geek", "GCS block decoder", "Usenet Geek Code", "Geek Code结构化解码", "Robert Hayden Geek Code"],
    },
    en: {
      what: "Geek Code structured decoder parses 1990s Usenet/email signature blocks (Robert Hayden's Geek Code), identifying headers (`GCS`, `GIT`, etc.), 35 category prefixes, `+`/`-`/numeric ratings, and modifier symbols.",
      principle: "Strips `BEGIN/END GEEK CODE BLOCK` banners and `Version:` lines, splits whitespace tokens, recognizes headers (`GCS`, `GIT`, `GAT`, `GSS`, `GS`, `GE`, `GR`), longest-matches 35 case-sensitive category prefixes (`DI`, `PGP`, `tv`, `C`, `d`, `e`, `r`, `y`, etc.), and parses `+`/`-`/digit ratings plus `@`, `$`, `?`, `*`, `!` flags into concise structured lines.",
      usage: "No parameters. Paste a Geek Code block or token sequence.\n\n```text\nGCS d-- s:+ a22 C+++ UB++ PGP t+ 5? tv+ b+ DI+ D+ e* h! r-- y?\n```",
      tips: [
        "Category prefixes are strictly case-sensitive (`D` is Doom, `d` is Dress; `P` is Perl, `PGP` is PGP).",
        "Outputs structured category names and numeric/modifier ratings rather than humorous prose.",
        "Source: [dCode Geek Code](https://www.dcode.fr/code-geek).",
      ],
      examples: [
        {
          in: "GCS d-- s:+ a22 C+++ UB++ PGP t+ 5? tv+ b+ DI+ D+ e* h! r-- y?",
          out: "Geek Code token: 17，已识别: 17\nGCS → 标头/版本\nd-- → 着装 (Dress): -2\ns:+ → 体型 (Shape): +1\na22 → 年龄 (Age): 数值 22\nC+++ → 计算机 (Computers): +3\nUB++ → UNIX (UNIX): +2\nPGP → PGP (PGP): 0\nt+ → 星际迷航 (Star Trek): +1\n5? → 巴比伦 5 号 (Babylon 5): 0 [?]\ntv+ → 电视 (TV): +1\nb+ → 书籍 (Books): +1\nDI+ → 呆伯特 (Dilbert): +1\nD+ → 毁灭战士 (Doom): +1\ne* → 教育 (Education): 0 [*]\nh! → 住房 (Housing): 0 [!]\nr-- → 感情 (Relationships): -2\ny? → 性别（男） (Sex (Male)): 0 [?]",
          desc: "Decodes all 17 tokens into structured categories and ratings (labels remain Chinese).",
          run: { dir: "run", params: {}, match: "exact" },
        },
      ],
      aka: ["Geek Code", "Code Geek", "GCS decoder", "Usenet signature code", "Robert Hayden", "Geek Code解码"],
    },
  },
};
