/*
 * edu-fancy-rest.en.js — English edu shard: fancy family completion.
 * Covers 53 fancy-category ops: morse/bacon/railFence/caesar/rot13/rot5/rot18/rot47/atbash/a1z26/dna/keyboard/brainfuck/ook/cetacean/yygq/braille/eightdiagram/whitespace/pigpen/keyboardShift/malbolge/aaencode/baudot/type7/decabit/scytale/keyCode/shiftKey/keyword9/keyboardSurround/qweAbc/layoutMap/t9Phone/multitap/kbdFullCoord/stenoLetter/arrowKey/americanMorse/cnTelegraphMorse/tapCode/semaphore/dtmf/morseRhythm/manchester/diffManchester/nrzi/miller/fourB5B/pwmPpm/musicNotation/musicInfo/fracmorse.
 * Sample values were obtained by actually running the operations. Pure data export — no imports, no side effects, no register.
 */
export default {
  morse: {
    what: "International Morse code: developed from Samuel Morse and Alfred Vail's 1830s–1840s telegraph code (later standardized via Gerke 1848 and ITU), representing letters, digits, and punctuation with dots (`·`) and dashes (`−`).",
    principle: "International Morse assigns shorter codes to frequent letters (`E=.`, `T=-`). Standard timing defines a dot as 1 unit, a dash as 3 units, intra-character gaps as 1 unit, letter gaps as 3 units (space), and word gaps as 7 units (`/`).\n\nDo not confuse International Morse with original 1844 American Morse (`americanMorse`, which uses long dashes and internal spaces) or Japanese kana Wabun Morse (`wabun`).",
    usage: "No parameters. Bidirectional encode/decode; direction is detected automatically from the input text.",
    examples: [{ in: "SOS", param: {}, out: "... --- ...", desc: "Morse for the distress signal SOS: three short, three long, three short." }],
    formulas: [{ tex: "\\text{Morse}(c) \\in \\{\\cdot, -\\}^{+}", caption: "Each character maps to a sequence of dots and dashes." }],
    tips: ["A dot is 1 time unit, a dash is 3 time units.", "Letter gap is 3 units, word gap is 7 units.", "SOS is the most recognizable distress code."],
    aka: ["国际摩尔斯电码", "Morse code", "摩斯电码", "摩尔斯电码", "摩斯密码", "Morse", "莫尔斯电码", "点划码", "电报码", "SOS", "point dash", "国际电码"]
  },
  bacon: {
    what: "Bacon's cipher: a biliteral steganographic substitution devised by **Francis Bacon** in *The Advancement of Learning* (1605) and detailed in *De Augmentis Scientiarum* (1623), encoding each letter as a 5-symbol `a`/`b` string.",
    principle: "Each letter index is converted to 5-bit binary with `0 -> a` and `1 -> b` ($2^5 = 32$ patterns):\n\n- **26-letter (`version=26`, Complete)**: distinguishes all 26 letters (`A=aaaaa` through `Z=bbabb`).\n- **24-letter (`version=24`, Standard, Bacon's original)**: merges `I`/`J` and `U`/`V` following Renaissance Latin typography.\n\nHistorically Bacon concealed the `a`/`b` stream in normal printed text using two slightly different typefaces (such as roman vs italic).",
    usage: "Parameter `version`: `26` (default, distinct 26-letter table) or `24` (traditional `I/J` and `U/V` merged). Bidirectional `encode`/`decode`.",
    examples: [{ in: "HELLO", param: { version: 26 }, out: "aabbb aabaa ababb ababb abbba", desc: "26-letter Bacon: H=aabbb, E=aabaa, L=ababb, O=abbba." }],
    formulas: [{ tex: "\\text{Bacon}(c) = \\text{bin}_5(\\text{idx}(c))", caption: "Letter index to 5-bit binary, 0→a, 1→b." }],
    tips: ["The 26-letter variant (Complete) distinguishes all 26 letters.", "The 24-letter variant (Standard) has 24 groups (I/J and U/V merged).", "Can be hidden inside any difference between two typefaces."],
    aka: ["培根密码", "Bacon cipher", "培根加密", "Baconian cipher", "Bacon's cipher", "培根隐写", "双字母隐写", "abab编码", "Francis Bacon", "弗朗西斯培根", "字体隐写", "biliteral cipher"]
  },
  railFence: {
    what: "Rail Fence (Zigzag) cipher: a classic geometric transposition used as early as the American Civil War, reordering characters across `rails` rows in either `w` (zigzag) or `z` (traditional columnar) mode.",
    principle: "Both modes write plaintext into $r$ rails and read row by row, differing only in write path:\n\n- **`w` mode (zigzag)**: characters bounce along $0 \\to 1 \\to \\dots \\to r-1 \\to \\dots \\to 0$ with period $T = 2(r-1)$; an optional `offset` skips the first $\\text{offset}' = \\text{offset} \\bmod T$ cells of the wave.\n- **`z` mode (columnar fence)**: fills top-to-bottom per column so character $i$ lands on rail $i \\bmod r$, then reads rows.\n\nDecryption computes each rail's length from the same path, slices the ciphertext, and interleaves back.",
    usage: "Parameters: `rails` (default `2`, range `2..64`), `mode` (`w` zigzag default / `z` columnar), `offset` (`w`-mode only, `0..64`, default `0`). Bidirectional `encode`/`decode`.",
    examples: [
      { in: "HELLOWORLD", param: { rails: 3, mode: "w" }, out: "HOLELWRDLO", desc: "W mode, 3 rails: H/L/O on rail 1, E/L/W/R on rail 2, L/D on rail 3." },
      { in: "HELLOWORLD", param: { rails: 3, mode: "w", offset: 2 }, out: "LOELWRDHOL", desc: "W mode, 3 rails, offset 2: the path skips 2 cells before writing (CSDN offset example)." },
      { in: "HELLOWORLD", param: { rails: 3, mode: "z" }, out: "HLODEORLWL", desc: "Z mode, 3 rails: columns H/E/L, L/O/W, O/R/L, D, then read row by row." },
      { in: "HELLOWORLD", param: { rails: 2, mode: "w" }, out: "HLOOLELWRD", desc: "With 2 rails both modes coincide (odd/even split)." }
    ],
    formulas: [
      { tex: "T = 2(r-1)", caption: "W mode period T is set by the rail count r (bounce at top and bottom)." },
      { tex: "\\text{row}(i) = i \\bmod r", caption: "In Z mode character i lands on rail i mod r." },
      { tex: "\\text{offset}' = \\text{offset} \\bmod T", caption: "The W-mode offset is taken modulo T: offset=T equals 0." }
    ],
    tips: ["With rails=2, W and Z produce identical output; they diverge at 3 or more rails.", "What CTF write-ups call a W-type rail fence is W mode; the Baidu Baike definition of 栅栏密码 is Z mode.", "The offset belongs to W mode only: a non-zero offset in Z mode raises an explicit error instead of being ignored.", "The offset is modulo T=2(r−1), so offset=T equals 0.", "Rail count, mode and offset must all be agreed on with the receiver.", "Both modes only permute characters — the ciphertext uses exactly the plaintext's character set."],
    aka: ["栅栏密码", "Rail Fence cipher", "篱笆密码", "锯齿密码", "railfence", "rail fence", "zigzag cipher", "Z字形密码", "W型密码", "W型栅栏", "Z型栅栏", "传统栅栏", "普通栅栏", "分栏密码", "换位密码", "栏栅密码", "曲折密码"]
  },
  caesar: {
    what: "Caesar cipher: the classic monoalphabetic shift cipher recorded by Roman historian Suetonius (*Lives of the Caesars*), used by Julius Caesar in the 1st century BCE with a fixed shift of $n = 3$.",
    principle: "Mapping `A`–`Z` to $0..25$, each letter shifts cyclically modulo $26$ by `shift`: $E_n(x) = (x + n) \\bmod 26$, and decrypts via $D_n(y) = (y - n) \\bmod 26$. Case is preserved and non-letters pass through unchanged; with only `25` non-trivial keys, it falls immediately to brute force or frequency scoring.",
    usage: "Parameter `shift` (default `3`). Bidirectional `encode`/`decode`; setting `shift=13` gives self-inverse `ROT13`.",
    examples: [{ in: "HELLO", param: { shift: 3 }, out: "KHOOR", desc: "Shift 3: H→K, E→H, L→O, L→O, O→R." }],
    formulas: [{ tex: "E_n(x) = (x + n) \\bmod 26", caption: "Letter index x plus shift n, mod 26." }],
    tips: ["shift=13 is ROT13.", "Only 25 valid keys, so it's trivial to brute-force.", "Only letters are substituted; non-letters are unchanged."],
    aka: ["凯撒密码", "Caesar cipher", "恺撒密码", "Caesar shift", "移位密码", "shift cipher", "凯撒移位", "Caesar", "字母位移密码", "凯撒加密", "位移替换密码", "ROT-N"]
  },
  rot13: {
    what: "**ROT13** (Rotate by 13 places): the self-inverse Caesar shift by `13`, popularized on early 1980s `Usenet` groups (`net.jokes`) to obscure spoilers, punchlines, and puzzle hints.",
    principle: "Because the Latin alphabet has `26` letters, shifting by $13$ satisfies $E(E(x)) = (x + 13 + 13) \\bmod 26 = x$, making encryption and decryption identical (`A↔N, B↔O, …, M↔Z`). Digits and symbols remain unchanged.",
    usage: "No parameters; self-inverse. Applying `ROT13` a second time recovers the original text.",
    examples: [{ in: "HELLO", param: {}, out: "URYYB", desc: "H→U, E→R, L→Y, L→Y, O→B." }],
    formulas: [{ tex: "E(x) = (x + 13) \\bmod 26", caption: "Shift by 13, self-inverse: E(E(x))=x." }],
    tips: ["Self-inverse: run it again to recover the plaintext.", "Commonly used to hide spoilers and puzzle answers.", "Leaves digits and symbols untouched."],
    aka: ["ROT13", "回转13", "rot 13", "rot-13", "ROT-13", "旋转13", "位移13密码", "凯撒13", "rotate13", "自反凯撒", "ROT13解码", "字母表旋转13"]
  },
  rot5: {
    what: "**ROT5**: the digit-only counterpart to `ROT13`, applying a self-inverse cyclic shift of `5` to decimal digits `0`–`9`.",
    principle: "Each digit shifts modulo $10$ by $5$: $E(d) = (d + 5) \\bmod 10$ (`0↔5, 1↔6, 2↔7, 3↔8, 4↔9`). Since $5 + 5 \\equiv 0 \\pmod{10}$, running it twice restores the input; letters and punctuation pass through untouched.",
    usage: "No parameters; self-inverse on digits `0`–`9` only.",
    examples: [{ in: "12345", param: {}, out: "67890", desc: "1→6, 2→7, 3→8, 4→9, 5→0." }],
    formulas: [{ tex: "E(d) = (d + 5) \\bmod 10", caption: "Digit d plus 5 mod 10, self-inverse." }],
    tips: ["Self-inverse: run it again to recover the original.", "Only processes digit characters.", "Often combined with ROT13 to form ROT18."],
    aka: ["ROT5", "数字位移5", "rot 5", "rot-5", "ROT-5", "旋转5", "数字ROT", "digit rotate 5", "数字回转5", "0-9位移", "ROT5解码", "数字移位密码"]
  },
  rot18: {
    what: "**ROT18**: a self-inverse alphanumeric rotation combining `ROT13` on letters with `ROT5` on digits (named for $13 + 5 = 18$).",
    principle: "Letters transform via $(x + 13) \\bmod 26$ and digits via $(d + 5) \\bmod 10$, while symbols remain unchanged. Unlike the less common 36-character unified shift-by-18 definition, this codec uses the standard split `ROT13 + ROT5` involution.",
    usage: "No parameters; self-inverse. Letters and digits are transformed simultaneously.",
    examples: [{ in: "ABC123", param: {}, out: "NOP678", desc: "Letters ABC→NOP, digits 123→678." }],
    formulas: [{ tex: "E(c) = \\begin{cases} (c+13)\\bmod 26 & \\text{letter} \\\\ (c+5)\\bmod 10 & \\text{digit} \\end{cases}", caption: "Letters use ROT13, digits use ROT5." }],
    tips: ["Self-inverse: run it again to recover the original.", "It's the combination of ROT13 and ROT5.", "Has no effect on symbols."],
    aka: ["ROT18", "组合位移", "rot 18", "rot-18", "ROT-18", "ROT13+ROT5", "字母数字位移", "旋转18", "ROT18解码", "混合ROT", "字母数字混合位移", "ROT13加ROT5"]
  },
  rot47: {
    what: "**ROT47**: the printable-ASCII generalization of `ROT13`, rotating all `94` visible ASCII characters from `!` (`33`) through `~` (`126`) by `47` positions.",
    principle: "Because there are $94 = 2 \\times 47$ printable non-space ASCII characters, $E(x) = ((x - 33 + 47) \\bmod 94) + 33$ is strictly self-inverse (spaces `0x20` and newlines stay untouched). ROT47 outputs typically mix punctuation and letters (such as `w6==@`).",
    usage: "No parameters; self-inverse across all `94` printable ASCII characters (`33`–`126`).",
    examples: [{ in: "Hello", param: {}, out: "w6==@", desc: "H→w, e→6, l→=, l→=, o→@." }],
    formulas: [{ tex: "E(x) = ((x - 33 + 47) \\bmod 94) + 33", caption: "Shift by 47 within the printable ASCII range." }],
    tips: ["Self-inverse: run it again to recover the original.", "Covers all printable ASCII: letters, digits, and symbols.", "Stronger than ROT13 since it handles symbols too."],
    aka: ["ROT47", "ASCII位移47", "rot 47", "rot-47", "ROT-47", "旋转47", "可打印ASCII位移", "ASCII ROT", "ROT47解码", "94字符位移", "符号位移密码", "ASCII rotate 47"]
  },
  atbash: {
    what: "**Atbash cipher**: an ancient Hebrew mirror substitution used in the biblical *Book of Jeremiah* (e.g., *Sheshach* for *Babel*), named after the first and last pairs of the Hebrew alphabet (**Aleph–Taw / Beth–Shin**).",
    principle: "Reverses the alphabet end-to-end (`A↔Z, B↔Y, C↔X, …, M↔N`), equivalent to the keyless affine map $E(x) = (25 - x) \\bmod 26$. Since $25 - (25 - x) = x$, it is strictly self-inverse; case is preserved and non-letters pass through.",
    usage: "No parameters; self-inverse. Applying Atbash twice returns the original text.",
    examples: [{ in: "HELLO", param: {}, out: "SVOOL", desc: "H↔S, E↔V, L↔O, L↔O, O↔L." }],
    formulas: [{ tex: "E(x) = 25 - x", caption: "Mirror the letter index; self-inverse." }],
    tips: ["Self-inverse: run it again to restore the original.", "The original Hebrew-alphabet version works the same way.", "No key, so security is very low."],
    aka: ["埃特巴什密码", "Atbash cipher", "Atbash", "阿特巴希密码", "镜像密码", "字母表反转", "希伯来密码", "首尾对调密码", "atbash解码", "反字母表密码", "埃特巴什", "字母镜像替换"]
  },
  a1z26: {
    what: "**A1Z26** (Letter Number Cipher): the simplest alphabetic rank encoding, mapping `A`–`Z` directly to `1`–`26` (`A=1, B=2, …, Z=26`).",
    principle: "Given a letter's zero-based alphabet index $\\text{idx}(c) \\in [0, 25]$, encoding yields $E(c) = \\text{idx}(c) + 1 \\in [1, 26]$, space-separated to avoid multi-digit ambiguity. Frequently appears as an intermediate numeric layer in multi-stage CTF puzzles.",
    usage: "No parameters. Bidirectional `encode`/`decode` on space-, comma-, or hyphen-separated integers `1`–`26`.",
    examples: [{ in: "ABC", param: {}, out: "1 2 3", desc: "A=1, B=2, C=3.", run: { dir: "encode" } }],
    formulas: [{ tex: "E(c) = \\text{idx}(c) + 1", caption: "Letter index starting from 1." }],
    tips: ["The most basic letter encoding.", "Often serves as an intermediate step for other ciphers.", "Case handling must be agreed on."],
    aka: ["A1Z26", "字母序号编码", "a1z26", "A1Z26 cipher", "字母表位置", "letter number cipher", "字母编号", "A=1密码", "字母数字对应", "序号密码", "letter to number", "字母位置编码"]
  },
  dna: {
    what: "DNA encoding — converts letters into DNA triplet codons.",
    principle: "Converts a letter's index to binary, then maps it to a base-4 A/T/C/G triplet (similar to biological codons).",
    usage: "No parameters. Bidirectional encode/decode.",
    examples: [{ in: "AB", param: {}, out: "CGG CGT", desc: "A=CGG, B=CGT, DNA base triplets." }],
    formulas: [{ tex: "\\text{DNA}(c) = \\text{base}_4^3(\\text{idx}(c))", caption: "Letter index to a 3-digit base-4 value, mapped to ATCG." }],
    tips: ["Each letter corresponds to 3 bases.", "The base symbols can be customized.", "Inspired by the biological genetic code."],
    aka: ["DNA 密码", "DNA cipher", "DNA编码", "DNA encoding", "碱基编码", "ATCG编码", "DNA密码子", "基因密码", "核苷酸编码", "DNA codon", "碱基密码", "生物密码"]
  },
  keyboard: {
    what: "Keyboard coordinate encoding — row/column numbers on a 3-row QWERTY keyboard.",
    principle: "Following the standard 3-row QWERTY layout, each key maps to a (row.col) coordinate.",
    usage: "params: layout(qwerty3=three letter rows, two-digit; full4=four rows incl. digits, R.C dot-separated; default qwerty3). Bidirectional encode/decode.",
    examples: [{ in: "HI", param: {}, out: "26 18", desc: "H = row 2, col 6 = 26; I = row 1, col 8 = 18." }],
    formulas: [{ tex: "E(c) = (\\text{row}, \\text{col})", caption: "The key's row/column position on the keyboard." }],
    tips: ["Based on the standard QWERTY layout.", "Row numbers run 1-3 from top to bottom.", "Coordinates with no separator are written together."],
    aka: ["键盘加密", "键盘坐标", "Keyboard coordinate", "键盘密码", "QWERTY坐标", "键盘行列", "keyboard cipher", "键位坐标", "键盘位置编码", "行列键盘码", "keyboard coord", "三行键盘坐标", "键盘映射"]
  },
  brainfuck: {
    what: "Brainfuck — a minimalist imperative programming language.",
    principle: "Just 8 instructions + - > < . , [ ] operate on a one-dimensional byte array and a pointer. + increments the current cell, . outputs it.",
    usage: "Encode generates standard code; decode executes it. ReverseFuck dialect compatibility (esolangs.org: -<->+, ><-><, ]<->[, ,<->. — all four pairs mirrored) is enabled by default, including Magic calls without parameters; set swapRerun=false to keep the plain path. An orphan closing bracket triggers the mirrored swap plus bracket-structure validation within one five-million-step budget; verified against real CTF challenges such as NoobCTF 'WhatThe#' (21/21).",
    examples: [{ in: "Hi", param: {}, out: "++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++.+++++++++++++++++++++++++++++++++.", desc: "72 pluses output H; 33 more pluses output i." }],
    formulas: [{ tex: "\\text{cell} += 1\\ (\\text{on } +),\\ \\text{output}(\\text{cell})\\ (\\text{on } .)", caption: "+ increments the cell, . outputs the cell's current value." }],
    tips: ["8 instructions: + - > < . , [ ]", "30,000 wrapping 8-bit cells; output is decoded as UTF-8.", "Compatibility swaps -/+ , >/< , ]/[ and comma/dot. Commas on the swapped path are no-ops. This is not standard Brainfuck and cannot identify every bracket-free substituted program."],
    aka: ["Brainfuck", "BF 语言", "brainfuck", "BF", "脑残语言", "布莱恩福克", "b***fuck", "极简语言", "esoteric language", "深奥编程语言", "图灵完备语言", "八指令语言"]
  },
  ook: {
    what: "Ook! language — a Brainfuck variant using three-word instructions Ook./Ook?/Ook!",
    principle: "Pairs up Brainfuck's 8 instructions into the three symbol pairs Ook. / Ook? / Ook!, semantically equivalent.",
    usage: "No parameters. Bidirectional encode/decode.",
    examples: [{ in: "Hi", param: {}, out: "Ook. Ook. ... Ook!", desc: "The Ook! sequence is equivalent to a Brainfuck program." }],
    formulas: [{ tex: "\\text{Ook!} \\equiv \\text{Brainfuck}", caption: "Ook! instruction pairs correspond one-to-one with Brainfuck instructions." }],
    tips: ["Three symbols Ook./Ook?/Ook! paired two at a time.", "Fully equivalent to Brainfuck.", "A joke language in an ape-speech style."],
    aka: ["Ook!", "猩猩语", "Ook", "ook语言", "猿语", "红毛猩猩语", "Brainfuck变体", "Ook. Ook? Ook!", "orangutan language", "三字指令语言", "BF变体", "深奥语言Ook"]
  },
  cetacean: {
    what: "Cetacean (whale language) — represents binary using E/e.",
    principle: "0 and 1 are written as E and e respectively, expanding each character's 16-bit UTF-16 binary into an E/e sequence.",
    usage: "No parameters (0→E, 1→e); input text or an E/e string.",
    examples: [{ in: "Hi", param: {}, out: "EEEEEEEEEeEEeEEEEEEEEEEEEeeEeEEe", desc: "H=0x0048 (0000000001001000), i=0x0069 (0000000001101001), mapped via 0→E, 1→e." }],
    formulas: [{ tex: "E(b) = \\begin{cases} E & b=0 \\\\ e & b=1 \\end{cases}", caption: "Binary bit 0→E, 1→e (16 bits per character)." }],
    tips: ["0→E (uppercase), 1→e (lowercase), 16 bits per character.", "It's essentially a binary visualization.", "An encoding styled after whale calls."],
    aka: ["鲸语", "Cetacean", "cetacean", "鲸鱼语", "Whale language", "eE编码", "鲸语密码", "eeEE编码", "鲸鱼叫声编码", "Cetacean cipher", "二进制eE", "海豚语"]
  },
  yygq: {
    what: "yygq (passive-aggressive speak) — represents binary with catchphrases.",
    principle: "Uses the two catchphrases 「就这¿」 and 「不会吧？」 to represent 0 and 1, expanding a character's ASCII binary.",
    usage: "No parameters (就这¿ / 不会吧？); text input.",
    examples: [{ in: "Hi", param: {}, out: "就这¿就这¿不会吧？...", desc: "The ASCII binary of H/i expressed as a catchphrase sequence." }],
    formulas: [{ tex: "E(b) = \\begin{cases} \\text{不会吧？} & b=1 \\\\ \\text{就这\\char191} & b=0 \\end{cases}", caption: "Binary bit 1→不会吧？, 0→就这¿." }],
    tips: ["0→就这¿, 1→不会吧？", "An encoding derived from an internet meme.", "Essentially a colloquial wrapper around binary."],
    aka: ["嗷呜", "嗷呜啊", "兽语", "beast语", "阴阳怪气语", "yygq", "阴阳怪气", "阴阳怪气编码", "就这不会吧", "yygq编码", "阴阳语", "怪话编码", "网络梗编码", "口头禅二进制", "yin yang", "阴阳怪气密码"]
  },
  braille: {
    what: "Braille encoding (invented by Louis Braille, 1824): converts text to and from Unicode Braille Patterns (`U+2800–U+28FF`) using standard Braille ASCII (`nabcc`) or legacy `raw` mappings.",
    principle: "Standard literary Braille, devised by Louis Braille in France (1824–1829), uses a 6-dot cell in two vertical columns (dots `1, 2, 3` on the left; `4, 5, 6` on the right). Unicode `U+2800–U+28FF` adds bottom dots `7, 8` for 256 eight-dot patterns.\n\nIn this tool, `nabcc` uses standard 1-to-1 Braille ASCII (`A=⠁`, letters uppercased), `raw` preserves a legacy scrambled table (`A=⡱`), and `auto` encodes with `nabcc` while decoding both.\n\n**Representation note**: Literary Braille (such as UEB) uses prefix indicators like `⠼` (number sign) and `⠠` (capital sign) so `⠁` means `1` after `⠼`; `nabcc` here uses direct 1-to-1 cell mappings without prefix indicators.",
    usage: "params: mapping(auto/nabcc/raw, default auto). Bidirectional encode/decode.",
    examples: [
      { in: "AB", param: { mapping: "nabcc" }, out: "⠁⠃", desc: "Standard Braille ASCII: A=⠁ (dot 1), B=⠃ (dots 1-2)." },
      { in: "AB", param: { mapping: "raw" }, out: "⡱⡲", desc: "Legacy raw dictionary: A=⡱, B=⡲." }
    ],
    formulas: [{ tex: "E(c) = \\text{U+28}\\text{XX}", caption: "Maps into the U+2800-U+28FF braille block; the dot pattern comes from the mapping table." }],
    tips: ["auto encoding equals nabcc (standard Braille ASCII, letters uppercased).", "raw is the legacy scrambled dictionary (outputs like ⡱⡲) kept for old challenges.", "The U+2800–U+28FF block is a strong fingerprint.", "6-dot and 8-dot braille share the block; the mapping table is what distinguishes them."],
    aka: ["8 点盲文", "Braille", "盲文", "braille", "盲文编码", "盲人点字", "点字", "Braille cipher", "布莱叶盲文", "点阵盲文", "Unicode盲文", "六点盲文"]
  },
  eightdiagram: {
    what: "64-hexagram encoding — maps base64 onto the 64 hexagrams.",
    principle: "After base64-encoding the data, each 6 bits maps to one of the 64 hexagram characters (I Ching trigram/hexagram symbols).",
    usage: "No parameters (base64 → 64 hexagrams). Bidirectional encode/decode.",
    examples: [{ in: "AB", param: {}, out: "师解谦", desc: "AB, once base64-encoded, maps to the three hexagrams 师解谦." }],
    formulas: [{ tex: "E(c) = \\text{Hexagram}(\\text{bin}_6(c))", caption: "Each group of 6 bits maps to a hexagram." }],
    tips: ["Based on the 64 hexagrams of the I Ching.", "6 binary bits → 1 hexagram.", "An encoding with a strong cultural flavor."],
    aka: ["六十四卦", "八卦编码", "64卦", "易经编码", "卦象编码", "周易编码", "六十四卦密码", "hexagram", "八卦密码", "I Ching", "易经卦象", "卦爻编码"]
  },
  whitespace: {
    what: "Whitespace is a stack-machine programming language whose instruction tokens are spaces, tabs and line feeds. It is not SNOW or binary whitespace steganography.",
    principle: "Instructions combine a category prefix, opcode, and optional number or label. They cover stack operations, integer arithmetic, heap access, branches, subroutines and I/O. Numbers use sign plus binary digits; the language itself is not a bitwise text codec. Heap retrieval is TTT and termination is NNN (S=space, T=tab, N=line feed). Reference: https://esolangs.org/wiki/Whitespace .",
    usage: "Encode generates a program that prints the input; decode executes it. The stdin parameter supplies character/numeric input, with EOF represented by -1. Execution is capped at one million steps; integer magnitude is limited to 9007199254740991. Out-of-range integers, invalid instructions, stack underflow and missing termination produce errors.",
    examples: [{ in: "A", param: {}, out: "   \t     \t\n\t\n  \n\n\n", desc: "Push 65, output A, terminate with NNN. Preserve whitespace exactly." }],
    tips: ["Trimming or replacing whitespace corrupts programs.", "Includes copy/slide extensions; other interpreters may have different extension and EOF behavior.", "Division rounds toward negative infinity, with paired modulo."],
    aka: ["Whitespace", "Whitespace language", "Whitespace interpreter", "Whitespace stack machine", "Whitespace execution", "Whitespace stdin", "Whitespace heap", "Whitespace flow control", "space tab LF language", "Whitespace esolang", "Whitespace语言", "空白编程语言"]
  },
  pigpen: {
    what: "**Pigpen (Masonic) cipher**: a geometric substitution popular in 18th-century Freemason records (with 16th-century roots in Heinrich Cornelius Agrippa's *De Occulta Philosophia*), representing letters by grid fragments.",
    principle: "Classic Pigpen arranges 26 letters across two `3×3` tic-tac-toe grids and two `X` crosses (differentiated by a dot) and encodes each letter by its surrounding border lines.\n\nThis codec uses typed 3-zone grid tokens (`1A`–`3H`, 24 cells) for bidirectional text processing; pair it with the attached original Pigpen chart, symbol keyboard, or official addon `sym-pigpen` for the 9 dCode visual grid variants.",
    usage: "No parameters (3-zone grid tokens `1A`–`3H`). Bidirectional `encode`/`decode`.",
    examples: [{ in: "ABC", param: {}, out: "1A 1B 1C", desc: "A=1A, B=1B, C=1C, the first three cells of zone 1." }],
    formulas: [{ tex: "E(c) = (\\text{zone}, \\text{cell})", caption: "A letter's zone and cell number in the 3-zone grid." }],
    tips: ["3 zones with 8 cells each, 24 cells total.", "Tokens look like 1A, 2F, 3H.", "Derived from the Masonic pigpen cipher."],
    aka: ["猪圈密码", "Pigpen cipher", "pigpen", "共济会密码", "朱高密码", "栅格密码", "Freemason cipher", "Masonic cipher", "共济会暗号", "猪栏密码", "井字密码", "方格密码"]
  },
  keyboardShift: {
    what: "Keyboard shift — slides keys along the keyboard by a direction.",
    principle: "Slides each key left or right within its QWERTY keyboard row by the shift amount; direction sets which way.",
    usage: "params: shift(default 1), direction(right/left, default right). Bidirectional.",
    examples: [{ in: "hello", param: { shift: 1, direction: "right" }, out: "jraap", desc: "Each key shifts right by 1: h→j, e→r, l→a, l→a, o→p." }],
    formulas: [{ tex: "E(c) = \\text{kbd}[\\text{idx}(c) \\pm \\text{shift}]", caption: "Add/subtract shift to the key index to take the adjacent key." }],
    tips: ["shift controls the amount of movement.", "direction controls left vs. right.", "Only shifts within the same row, never across rows."],
    aka: ["键盘位移", "Keyboard shift", "键盘漂移", "keyboard shift", "键位平移", "键盘偏移", "键盘滑动密码", "keyboard drift", "键盘左右移", "键位偏移密码", "同行键位移", "keyboard offset"]
  },
  malbolge: {
    what: "Malbolge load-form validation: ignore whitespace, then check characters and position-dependent instruction values. No program execution.",
    principle: "Characters must be ASCII 33-126. At zero-based position i after removing whitespace, (character code+i)%94 must belong to {4,5,23,39,40,62,68,81}. Printable English or Base64 alone is not sufficient. Reference: https://esolangs.org/wiki/Malbolge .",
    usage: "Run returns a validation report, not program output. Empty input and more than 59049 effective characters are rejected.",
    examples: [{ in: "b b", param: {}, out: "Malbolge 装载形式校验通过：2 个有效指令字符，已跳过空白。\n仅验证 ASCII 33-126 和 (字符码+位置)%94 的合法指令集合；未执行程序，不能据此保证运行输出。", desc: "A two-character load-form example, not an execution result." }],
    formulas: [{ tex: "\\text{out} = \\text{detect}(\\text{input})", caption: "Detects a Malbolge program only, without executing it." }],
    tips: ["Passing validation does not guarantee termination or a flag.", "Spaces, tabs and line feeds do not count toward instruction positions.", "Separate variants such as Malbolge Unshackled are not supported."],
    aka: ["Malbolge 识别", "玛尔波格", "Malbolge", "malbolge", "地狱语言", "最难编程语言", "但丁地狱语言", "深奥语言Malbolge", "Malbolge识别", "玛尔波各", "esolang", "最难esolang"]
  },
  aaencode: {
    what: "aaencode — kaomoji (emoticon) JavaScript encoding.",
    principle: "Converts JS code into a sequence of kaomoji (emoticons) that a JS engine can still execute.",
    usage: "No parameters (kaomoji JS); input text or numbers.",
    examples: [{ in: "1", param: {}, out: "ﾟωﾟﾉ= /｀ｍ´）ﾉ ~┻━┻   //*´∇｀*/ ['_']; ...", desc: "The number 1 encoded as a kaomoji JS sequence." }],
    formulas: [{ tex: "E(\\text{code}) = \\text{kaomoji}(\\text{JS})", caption: "JS code characters replaced by kaomoji." }],
    tips: ["The output is still valid JS.", "Kaomoji are Japanese-style emoticons.", "A joke encoding in the same family as jjencode."],
    aka: ["颜文字编码", "aaencode", "AAencode", "颜文字JS", "kaomoji编码", "颜文字混淆", "JS颜文字", "aaencode解码", "颜文字加密", "japanese emoticon", "颜文字代码", "JSFuck同类"]
  },
  baudot: {
    what: "**Baudot code** (5-bit telegraph code): invented by French engineer **Émile Baudot** in 1870 and refined by Donald Murray into the international teleprinter standard **ITA2**.",
    principle: "Because `5` bits give only $2^5 = 32$ code points, Baudot splits characters across **Letters (`LTRS`)** and **Figures (`FIGS`)** shift modes controlled by dedicated shift codes. This codec supports both `ita2` (international Baudot–Murray) and historical `ita1`.",
    usage: "Parameter `variant`: `ita2` (default) or `ita1`. Bidirectional `encode`/`decode` between text and 5-bit binary codewords.",
    examples: [{ in: "HELLO", param: { variant: "ita2" }, out: "10100 00001 10010 10010 11000", desc: "ITA2 Baudot: H=10100, E=00001, L=10010, L=10010, O=11000." }],
    formulas: [{ tex: "E(c) = \\text{bin}_5(c)", caption: "Characters map to 5-bit binary." }],
    tips: ["ITA2 is the international telegraph standard.", "5 bits gives only 32 base codes.", "Needs Figure/Letter shift symbols."],
    aka: ["博多码", "Baudot code", "baudot", "博多电码", "五位电报码", "ITA2", "电传打字码", "Baudot-Murray", "国际电报字母表2", "5位码", "电报五单位码", "telex code"]
  },
  type7: {
    what: "Type7 encoding — a salted letter shift.",
    principle: "Shifts letters using the salt as a key; the salt ranges 0-52.",
    usage: "params: salt(0-52, default 0). Bidirectional encode/decode.",
    examples: [{ in: "test", param: { salt: 0 }, out: "0010161510", desc: "With salt=0, test encodes to 0010161510." }],
    formulas: [{ tex: "E(c, s) = f(\\text{idx}(c), s)", caption: "A function of the letter index and the salt s." }],
    tips: ["salt ranges 0-52.", "The salt is the key.", "Reversible in both directions."],
    aka: ["Type7", "带盐位移", "Cisco Type7", "type7", "Cisco密码", "思科Type7", "Cisco password 7", "思科口令7", "Vigenere变体", "Cisco IOS密码", "type 7", "路由器密码"]
  },
  decabit: {
    what: "Decabit — a 10-bit ternary encoding.",
    principle: "Each character is encoded as a 10-position + / - sequence; asNumber controls whether the numeric form is output.",
    usage: "params: asNumber(default false). Bidirectional encode/decode.",
    examples: [{ in: "AB", param: {}, out: "++-+++---- ++++--+---", desc: "A=++-+++----, B=++++--+---, each 10 bits." }],
    formulas: [{ tex: "E(c) = (b_i)_{i=1}^{10},\\ b_i \\in \\{+, -\\}", caption: "Characters map to a 10-position +/- sequence." }],
    tips: ["Fixed 10 positions per character.", "Used in power-line carrier communication.", "asNumber=true outputs the numeric form."],
    aka: ["Decabit", "十位码", "decabit", "Decabit脉冲码", "十位脉冲码", "电力线载波", "纹波控制", "ripple control", "10位码", "Decabit编码", "电力载波码", "脉冲编码Decabit"]
  },
  scytale: {
    what: "**Scytale (Skytale)**: an ancient Spartan military transposition cipher from the 5th–7th century BCE (described by Plutarch in *Life of Lysander*), made by wrapping a parchment strip helically around a baton of fixed diameter.",
    principle: "Plaintext is written across a matrix of width `column` (representing the rod's circumference) and read out orthogonally, performing a periodic stride transposition $c_k = p_{(k \\bmod r)\\cdot m + \\lfloor k/r \\rfloor}$. Trailing incomplete slots are padded with `|`; only a matching rod diameter (`column`) aligns the letters back.",
    usage: "Parameter `column` (rod circumference / column count, default `2`). Bidirectional `encode`/`decode`.",
    examples: [{ in: "HELLO", param: { column: 2 }, out: "HLOEL|", desc: "column=2: HLO first, EL after, with | as a trailing placeholder." }],
    formulas: [{ tex: "T = \\text{column}", caption: "The column width sets the transposition period." }],
    tips: ["column sets the rod's circumference.", "Shortfalls are padded with the placeholder |.", "One of the oldest transposition ciphers."],
    aka: ["圆柱密码", "斯巴达", "密码棒", "Scytale", "scytale", "天书密码棒", "斯巴达密码棒", "斯巴达棒", "绕棒密码", "cane cipher", "密码卷轴", "换位密码棒", "Skytale", "古希腊密码棒"]
  },
  keyCode: {
    what: "Key code recognition — converts key codes to characters.",
    principle: "Recognizes the character corresponding to a keyboard keyCode (ASCII / virtual key code).",
    usage: "run one-way.",
    examples: [{ in: "65", param: {}, out: "65 → A", desc: "Key code 65 corresponds to the uppercase letter A." }],
    formulas: [{ tex: "\\text{out} = \\text{char}(\\text{keyCode})", caption: "Key code maps to a character." }],
    tips: ["Input is a key-code number.", "65-90 are A-Z.", "Recognition only, not reversible."],
    aka: ["键码", "KeyCode", "keyCode", "JS keyCode", "键盘键码", "虚拟键码", "keyCode表", "ASCII键码", "键盘代码", "keycode", "JS键码表", "键值码"]
  },
  shiftKey: {
    what: "Shift-key mapping — switches to the upper-register character.",
    principle: "Maps a character to its shifted (upper-register) symbol based on the Shift key state (e.g. 1→!); self-inverse.",
    usage: "No parameters (self-inverse); applying it again restores the original.",
    examples: [{ in: "1", param: {}, out: "!", desc: "The shifted symbol of 1 is !." }],
    formulas: [{ tex: "E(c) = \\text{shift}(c)", caption: "Character maps to its Shift upper-register counterpart." }],
    tips: ["Self-inverse: run it again to restore the original.", "Only works for keys that have an upper-register symbol.", "1→!, 2→@, 3→#..."],
    aka: ["上档键映射", "ShiftKey", "shiftKey", "上档键符号", "Shift键", "上档符号", "shift symbol", "数字符号切换", "键盘上档", "Shift映射", "上档字符", "shift key map"]
  },
  keyword9: {
    what: "Phone 9-key four-format codec supporting two-digit, repeated multi-tap, digit+slash/pipe, and letter+length notations.",
    principle: "Following the standard telephone keypad (`2=ABC..9=WXYZ`), `decode` handles four unambiguous deterministic formats: two-digit (`21`), repeated multi-tap (`222`), digit+`\\|/` (`2\\`), and letter+length; `encode` supports the latter two. It does **not** perform dictionary-based T9 word prediction.",
    usage: "run one-way (T9 four modes).",
    examples: [{ in: "abc", param: {}, out: "T9九宫格模式识别", desc: "Recognizes the T9 keypad input mode corresponding to abc." }],
    formulas: [{ tex: "\\text{out} = \\text{T9}_\\text{mode}(\\text{input})", caption: "Four-mode T9 keypad recognition." }],
    tips: ["Supports four recognition modes.", "2=abc, 3=def, 4=ghi...", "Old-style mobile phone input method."],
    aka: ["九键", "九宫格输入法", "九键输入", "T9 九宫格", "keyword9", "T9九宫格", "九宫格识别", "T9识别", "手机九宫格", "T9 keyboard", "九宫格输入", "老年机输入", "T9 predictive", "九宫格密码", "手机键盘九宫格"]
  },
  keyboardSurround: {
    what: "Keyboard surrounding-key recognition — finds a key's neighbor set.",
    principle: "Finds the set of neighboring keys around a given key (up, down, left, right, and diagonals) on a QWERTY keyboard.",
    usage: "run one-way.",
    examples: [{ in: "q", param: {}, out: "识别: 包围键集合 结果: 1", desc: "Recognition result for the surrounding-key set of q." }],
    formulas: [{ tex: "\\text{out} = \\text{neighbors}(c)", caption: "The keyboard neighbor set of key c." }],
    tips: ["Considers eight-direction neighbors.", "Edge keys have fewer neighbors.", "Recognition only, not reversible."],
    aka: ["键盘包围键", "KeyboardSurround", "keyboardSurround", "键盘邻居键", "键盘周围键", "包围键", "键盘环绕", "邻键集合", "keyboard neighbors", "键盘八方向", "周围键识别", "键位邻居"]
  },
  qweAbc: {
    what: "qweAbc — multi-layout letter-mapping recognition.",
    principle: "Recognizes letter-position mappings across three keyboard layouts: qwerty/qwertz/azerty.",
    usage: "run one-way.",
    examples: [{ in: "abc", param: {}, out: "qwerty:kxv qwertz:kxv azerty:axv", desc: "The position mapping of abc under the three keyboard layouts." }],
    formulas: [{ tex: "\\text{out} = \\bigcup_{L} L(c)", caption: "The coordinates of letter c under multiple layouts L." }],
    tips: ["Covers qwerty/qwertz/azerty.", "Outputs coordinates for each layout.", "Recognition only, not reversible."],
    aka: ["多键盘映射", "qweAbc", "QWERTY转ABC", "qwe转abc", "键盘布局映射", "qwerty abc", "多布局映射", "qwertz azerty", "键盘位置识别", "qweabc", "布局字母映射", "键盘布局对应"]
  },
  layoutMap: {
    what: "Layout map — converts characters by keyboard layout.",
    principle: "Remaps QWERTY characters to the physical key positions of a target layout (dvorak/colemak).",
    usage: "params: layout(dvorak/colemak, default dvorak). Bidirectional encode/decode.",
    examples: [{ in: "hello", param: { layout: "dvorak" }, out: "d.nnr", desc: "hello maps to d.nnr under the dvorak key positions." }],
    formulas: [{ tex: "E(c) = \\text{layout}[\\text{qwerty}[c]]", caption: "The character at the corresponding key position in the target layout." }],
    tips: ["Supports dvorak/colemak.", "Keeps the physical key position, swaps the character.", "Useful for keyboard-layout learners."],
    aka: ["布局映射", "LayoutMap", "layoutMap", "键盘布局映射", "Dvorak", "Colemak", "德沃夏克布局", "键盘布局转换", "layout map", "布局重映射", "Dvorak Colemak", "键位布局转换"]
  },
  t9Phone: {
    what: "Phone 9-key keypad encoding supporting two-digit key+position (`twoDigit`, `a=21`) and ABC Multi-tap (`multitap`, `2=a, 22=b, 222=c`), distinct from dictionary-based predictive T9.",
    principle: "Uses the standard telephone keypad (`2=ABC, 3=DEF, 4=GHI, 5=JKL, 6=MNO, 7=PQRS, 8=TUV, 9=WXYZ`):\n\n1. **`twoDigit`**: each letter becomes two digits `(key, press-index)` (`a=21, b=22, ..., z=94`, space=`00`).\n2. **`multitap` (ABC SMS mode)**: repeat a key $k$ times (`2=a, 22=b, 222=c`), space-separated, `0` for space.\n\n**Distinction**: True **T9 (Text on 9 keys)**, introduced by Tegic Communications in 1995, presses each key only **once** per letter (e.g., `DCODE -> 32633`) and relies on a dictionary to resolve collisions. This codec implements deterministic `twoDigit` and `multitap` modes.",
    usage: "params: mode(twoDigit=fixed two digits a=21…z=94 / multitap=2=a 22=b 222=c; default twoDigit). Bidirectional encode/decode.",
    examples: [{ in: "ABC", param: {}, out: "212223", desc: "A=21, B=22, C=23 (the 1st/2nd/3rd position on the 2 key)." }],
    formulas: [{ tex: "E(c) = 10 \\cdot \\text{key}(c) + \\text{pos}(c)", caption: "Key number ×10 + press position." }],
    tips: ["a=21 ... z=94.", "2=abc, 3=def, 4=ghi, 5=jkl, 6=mno, 7=pqrs, 8=tuv, 9=wxyz.", "Distinct from multitap."],
    aka: ["九键", "九宫格输入法", "九键输入", "T9 手机码", "t9Phone", "手机九宫格T9", "T9电话编码", "手机键盘编码", "电话九宫格", "phone keypad", "T9 phone", "手机数字键编码", "九宫格数字码", "键号位序编码", "T9手机键盘"]
  },
  stenoLetter: {
    what: "Steno letters — Plover fingerspelling chord representation.",
    principle: "Based on Plover's fingerspelling chords (the official dictionary main.json entries A*=>{>}{&a} through STKPW*=>{>}{&z}), each letter maps to a single-stroke key chord; vowels e/i/u place the star first (*E/*EU/*U). This is the fingerspelling subset of the Plover chord system.",
    usage: "No parameters (Plover fingerspelling chords, space-separated; non-letter characters raise an error). Bidirectional encode/decode.",
    examples: [{ in: "ABC", param: {}, out: "A* PW* KR*", desc: "A=A* chord, B=PW* chord, C=KR* chord." }],
    formulas: [{ tex: "E(c) = \\text{chord}(c)", caption: "Letters map to Plover fingerspelling chords." }],
    tips: ["Based on Plover fingerspelling entries: 26 letters ↔ 26 chords, one-to-one.", "A chord is multiple keys pressed at once; the star key * is always pressed (vowels e/i/u put the star first).", "Used for stenotype fingerspelling input."],
    aka: ["速记和弦", "StenoLetter", "stenoLetter", "Steno速记字母", "Plover速记", "速记字母", "速录和弦", "steno chord", "速记键盘", "Plover chord", "速录机编码", "钢速记"]
  },
  arrowKey: {
    what: "Arrow-key encoding — converts WASD to arrow symbols.",
    principle: "Maps W/A/S/D (or U/D/L/R, or numbers) to the corresponding direction arrows ↑↓←→.",
    usage: "params: scheme(wasd/udlr/numeric, default wasd). Bidirectional encode/decode.",
    examples: [{ in: "WASD", param: { scheme: "wasd" }, out: "↑←↓→", desc: "W=↑, A=←, S=↓, D=→." }],
    formulas: [{ tex: "E(c) = \\text{arrow}(\\text{dir}(c))", caption: "Direction characters map to arrow symbols." }],
    tips: ["Supports three schemes: wasd/udlr/numeric.", "W=↑, A=←, S=↓, D=→.", "Common in game controls."],
    aka: ["方向键", "ArrowKey", "arrowKey", "方向键编码", "WASD编码", "箭头编码", "上下左右", "arrow key", "方向箭头", "WASD转箭头", "方向符号编码", "UDLR编码"]
  },
  americanMorse: {
    what: "**American (Railroad) Morse code**: the original 1844 telegraph code devised by Samuel Morse and Alfred Vail for the Baltimore–Washington landline, distinct from the later ITU International Morse standard.",
    principle: "Besides dots (`.`) and standard dashes (`-`), American Morse introduces **long dashes (`_`, e.g., `L`, `0`)** and **intra-character internal spaces** (e.g., `C = .. .`, `O = . .`, `R = . ..`). These spacing ambiguities led Friedrich Gerke (1848) to revise the code into today's International Morse.",
    usage: "No parameters. Bidirectional `encode`/`decode`; letters are separated by `/` to preserve internal spaces and long dashes `_`.",
    examples: [{ in: "HELLO", param: {}, out: ".... / . / _ / _ / . .", desc: "American Morse: H=...., E=., L=_, L=_, O=.. " }],
    formulas: [{ tex: "\\text{Morse}_{US}(c) \\in \\{\\cdot, -, \\_\\}^{+}", caption: "Contains three elements: dot, dash, and long dash." }],
    tips: ["Contains the long-dash _ element.", "Distinct from International Morse.", "Used on 19th-century American landline telegraph."],
    aka: ["美式摩尔斯", "American Morse", "美式摩斯码", "American Morse code", "美国摩尔斯", "大陆电报码", "Railroad Morse", "铁路摩尔斯", "美式电码", "Morse landline", "含长划摩尔斯", "美式莫尔斯"]
  },
  cnTelegraphMorse: {
    what: "Chinese telegraph Morse — 4-digit Chinese telegraph codes converted to Morse.",
    principle: "Each Chinese character corresponds to a 4-digit numeric telegraph code, and the digits are then converted to Morse code.",
    usage: "No parameters (4-digit Chinese telegraph codes). Bidirectional encode/decode.",
    examples: [{ in: "1234", param: {}, out: ".---- ..--- ...-- ....-", desc: "The Morse code for each of the digits 1-4." }],
    formulas: [{ tex: "E(c) = \\text{Morse}(\\text{telegraph}_4(c))", caption: "Chinese telegraph 4-digit code, then converted to Morse." }],
    tips: ["Chinese telegraph codes are 4 digits.", "Morse is then taken of the digits.", "Introduced to China by a Dane in 1871."],
    aka: ["中文电报摩尔斯", "CN Telegraph Morse", "中文电码摩尔斯", "中文电码", "汉字电报码", "中文商用电码", "Chinese telegraph code", "四位电码", "标准电码本", "汉字四码", "中文电报", "电码摩斯"]
  },
  tapCode: {
    what: "**Tap Code (Knock Code / Prison Cipher)**: a `5×5` Polybius wall-tapping code famously used by American POWs during the Vietnam War (introduced by Capt. Carlyle \"Smitty\" Harris in 1965) and earlier Russian political prisoners (depicted in Arthur Koestler's *Darkness at Noon*).",
    principle: "Letters occupy a `5×5` grid (25 cells) and are sent as row taps $r \\in [1,5]$, a brief pause, and column taps $k \\in [1,5]$ (e.g., `H = (2,3) -> 23`). Historic POW usage merged `C`/`K` (`merge=kc`), while classical Polybius merges `I`/`J` (`merge=ij`).",
    usage: "Parameter `merge`: `ij` (default, `I/J` merged) or `kc` (historic POW `K→C` merged). Bidirectional `encode`/`decode`.",
    examples: [{ in: "HELLO", param: { merge: "ij" }, out: "23 15 31 31 34", desc: "H=23, E=15, L=31, L=31, O=34 (I/J merged)." }],
    formulas: [{ tex: "E(c) = (r, k),\\ r,k \\in [1,5]", caption: "A letter's row/column coordinate in the 5x5 square." }],
    tips: ["I/J or K/C share one cell (depending on merge).", "Row and column are both 1-5.", "Originated from POW wall-tapping communication."],
    aka: ["敲击码", "TapCode", "Tap code", "监狱密码", "tapcode", "敲墙码", "敲击密码", "Knock code", "波利比奥斯敲击", "战俘密码", "Polybius tap", "5x5敲击码"]
  },
  semaphore: {
    what: "**Flag Semaphore**: a 19th-century maritime visual signaling system evolved from Claude Chappe's optical telegraph, where a signaler holds two handheld flags at 8 clock-like angles (`45°` increments).",
    principle: "Combining two distinct positions from the 8 directions (`Down`, `DownLeft`, `Left`, `UpLeft`, `Up`, `UpRight`, `Right`, `DownRight`) yields $\\binom{8}{2} = 28$ signals for the 26 letters plus numerals/cancel controls. This codec uses receiver-front-view direction pairs (e.g., `Down+UpRight`) alongside the original dCode chart and visual symbol keyboard.",
    usage: "No parameters. Bidirectional `encode`/`decode` using space-separated flag direction pairs.",
    examples: [{ in: "ABC", param: {}, out: "Down+UpRight Down+Right Down+DownRight", desc: "A=Down+UpRight, B=Down+Right, C=Down+DownRight." }],
    formulas: [{ tex: "E(c) = (d_1, d_2),\\ d_i \\in \\text{8 dir}", caption: "A combination of each flag's 8 directions." }],
    tips: ["8 directions: Up/Down/Left/Right and diagonals.", "Two-flag combinations represent letters.", "A traditional method of maritime communication."],
    aka: ["旗语", "Semaphore", "semaphore", "旗语编码", "旗语密码", "信号旗语", "flag semaphore", "手旗语", "航海旗语", "Semaphore flag", "双旗信号", "海军旗语"]
  },
  dtmf: {
    what: "DTMF (dual-tone multi-frequency) — row/column frequency-pair recognition.",
    principle: "Each key on a phone keypad is represented by two frequencies (a row frequency + a column frequency), e.g. 1=697Hz+1209Hz.",
    usage: "run one-way (row/column frequency pair).",
    examples: [{ in: "1", param: {}, out: "1 → 697 Hz + 1209 Hz", desc: "Key 1 is synthesized from 697Hz (row) and 1209Hz (column)." }],
    formulas: [{ tex: "f = f_{\\text{row}} + f_{\\text{col}}", caption: "Two overlaid frequencies identify the pressed key." }],
    tips: ["Row frequencies: 697/770/852/941 Hz.", "Column frequencies: 1209/1336/1477/1633 Hz.", "The principle behind telephone dial tones."],
    aka: ["双音多频", "DTMF", "dtmf", "DTMF双音多频", "电话拨号音", "Touch-Tone", "双音多频信号", "拨号音", "dual tone multi frequency", "按键音", "电话音识别", "DTMF频率"]
  },
  morseRhythm: {
    what: "Morse rhythm — normalized conversion between ·− and .-",
    principle: "Bidirectionally normalizes between ·− (bullet/em-dash) and .- (dot/hyphen) notations.",
    usage: "Bidirectional (·−↔.- normalization).",
    examples: [{ in: ".- .- -", param: {}, out: ".- .- -（encode） / ·− ·− −（decode）", desc: "Encode keeps the .- form; decode converts to ·−." }],
    formulas: [{ tex: "\\cdot \\leftrightarrow .,\\ - \\leftrightarrow -", caption: "Conversion between the two symbol systems." }],
    tips: ["encode: outputs the .- form.", "decode: outputs the ·− form.", "Symbol normalization only."],
    aka: ["摩尔斯节奏", "MorseRhythm", "morseRhythm", "摩斯节奏规范化", "摩尔斯符号规范化", "摩斯符号转换", "morse rhythm", "点划规范化", "摩斯格式化", "摩尔斯归一化", "Morse normalize", "摩斯节奏"]
  },
  manchester: {
    what: "Manchester encoding — each bit represented by a transition.",
    principle: "A transition occurs mid-bit-period: under the IEEE convention, 0 is high→low (10) and 1 is low→high (01); G.E. Thomas is the opposite.",
    usage: "params: inputFormat(auto/text/bits), convention(ieee/thomas, default ieee). Bidirectional.",
    examples: [{ in: "A", param: { inputFormat: "auto", convention: "ieee" }, out: "1001101010101001", desc: "A=01000001, IEEE Manchester uses 2 levels per bit (0→10, 1→01)." }],
    formulas: [{ tex: "E(b) = \\begin{cases} 10 & b=0\\ (\\text{IEEE}) \\\\ 01 & b=1\\ (\\text{IEEE}) \\end{cases}", caption: "Each bit maps to a half-bit transition (G.E. Thomas is the opposite)." }],
    tips: ["IEEE: 0→10, 1→01.", "Thomas: 0→01, 1→10.", "Every bit has a mid-period transition."],
    aka: ["曼彻斯特码", "Manchester", "manchester", "曼彻斯特编码", "Manchester encoding", "曼码", "曼彻斯特线路码", "曼彻斯特调制", "Manchester code", "相位编码", "以太网曼码", "IEEE曼彻斯特"]
  },
  diffManchester: {
    what: "Differential Manchester encoding — a transition represents 0.",
    principle: "A transition at the start of a bit means 0, no transition means 1, and there is always a mid-bit transition; initialLevel sets the starting point.",
    usage: "params: inputFormat, initialLevel(0/1, default 0). Bidirectional.",
    examples: [{ in: "A", param: { inputFormat: "auto", initialLevel: 0 }, out: "1001010101010110", desc: "A=01000001, differential Manchester with initialLevel=0." }],
    formulas: [{ tex: "E(b) = \\begin{cases} \\text{transition} & b=0 \\\\ \\text{no transition} & b=1 \\end{cases}", caption: "A transition-or-not at the bit start distinguishes 0/1." }],
    tips: ["Transition at bit start = 0, no transition = 1.", "There's always a mid-bit transition (clock).", "initialLevel sets the starting level."],
    aka: ["差分曼彻斯特", "Diff Manchester", "diffManchester", "差分曼彻斯特编码", "Differential Manchester", "差分曼码", "差分曼彻斯特码", "DM编码", "差分相位编码", "differential manchester encoding", "令牌环编码", "差曼码"]
  },
  nrzi: {
    what: "NRZI — Non-Return-to-Zero Inverted encoding.",
    principle: "Under the USB convention a 0 flips the level and a 1 holds it (Classic is the opposite); convention sets the flip rule and initialLevel sets the starting point.",
    usage: "params: inputFormat, convention(usb/classic, default usb), initialLevel. Bidirectional.",
    examples: [{ in: "A", param: { inputFormat: "auto", convention: "usb", initialLevel: 0 }, out: "11010100", desc: "A=01000001, USB-convention NRZI, initial 0 (0 flips, 1 holds)." }],
    formulas: [{ tex: "E(b) = \\begin{cases} \\text{flip} & b=0\\ (\\text{USB}) \\\\ \\text{hold} & b=1\\ (\\text{USB}) \\end{cases}", caption: "USB convention: 0 flips, 1 holds (Classic is the opposite)." }],
    tips: ["USB: 0 flips, 1 holds.", "The Classic convention is the opposite (1 flips, 0 holds).", "initialLevel sets the starting level."],
    aka: ["NRZI", "不归零反转", "nrzi", "NRZI编码", "Non-Return-to-Zero Inverted", "不归零翻转", "反向不归零", "NRZ-I", "USB编码", "反转不归零码", "NRZI line code", "不归零倒置"]
  },
  miller: {
    what: "Miller encoding — delay encoding.",
    principle: "A 1 transitions mid-bit, a 0 does not transition mid-bit, and consecutive 0s transition at the bit boundary; initialLevel sets the starting point.",
    usage: "params: inputFormat, initialLevel(default 0). Bidirectional.",
    examples: [{ in: "A", param: { inputFormat: "auto", initialLevel: 0 }, out: "0001110011001110", desc: "A=01000001, Miller code with initialLevel=0." }],
    formulas: [{ tex: "E(b) = \\begin{cases} \\text{mid-bit transition} & b=1 \\\\ \\text{no mid-bit transition} & b=0 \\end{cases}", caption: "1 transitions mid-bit; 0 depends on the previous bit to decide a boundary transition." }],
    tips: ["1 transitions mid-bit.", "Consecutive 0s transition at the boundary.", "Relatively bandwidth-efficient."],
    aka: ["Miller 码", "延迟编码", "miller", "密勒码", "Miller code", "Miller编码", "Delay encoding", "密勒编码", "MFM相关", "延迟调制", "Miller cipher", "密勒延迟码"]
  },
  fourB5B: {
    what: "4B/5B encoding — maps 4 bits to 5 bits.",
    principle: "Each 4 bits of data maps to a 5-bit codeword, ensuring enough transitions for clock recovery.",
    usage: "params: inputFormat. Bidirectional encode/decode.",
    examples: [{ in: "A", param: { inputFormat: "auto" }, out: "0101001001", desc: "A=01000001, each 4-bit group maps to 5 bits." }],
    formulas: [{ tex: "E(b_4) = \\text{table}(b_4) \\in \\{0,1\\}^5", caption: "4 bits of data look up a table to get 5 bits." }],
    tips: ["4 bits → 5 bits via table lookup.", "Guarantees codewords contain enough transitions.", "Used in 100-Mbit Ethernet."],
    aka: ["4B/5B", "四位五位码", "fourB5B", "4B5B编码", "4B/5B编码", "4B5B", "四比特五比特", "block coding", "百兆以太网编码", "4b5b line code", "四位映射五位", "FDDI编码"]
  },
  pwmPpm: {
    what: "PWM/PPM modulation encoding.",
    principle: "PWM (pulse-width modulation) represents bits by pulse width, PPM (pulse-position modulation) represents bits by pulse position; mode switches between them.",
    usage: "params: inputFormat, mode(pwm/ppm, default pwm). Bidirectional.",
    examples: [{ in: "A", param: { inputFormat: "auto", mode: "pwm" }, out: "101101010101010110", desc: "A=01000001, PWM-mode pulse-width encoding." }],
    formulas: [{ tex: "E(b) = \\begin{cases} \\text{wide/narrow pulse} & \\text{PWM} \\\\ \\text{pulse position} & \\text{PPM} \\end{cases}", caption: "PWM modulates width, PPM modulates position." }],
    tips: ["PWM: 1 wide pulse, 0 narrow pulse.", "PPM: pulse position represents the bit.", "mode switches between the two modulations."],
    aka: ["脉宽/脉位调制", "PWM/PPM", "pwmPpm", "PWM", "PPM", "脉宽调制", "脉位调制", "pulse width modulation", "pulse position modulation", "脉冲宽度调制", "脉冲位置调制", "PWM PPM编码"]
  },
  musicNotation: {
    what: "Music notation conversion — converts between note name / MIDI / jianpu / solfege.",
    principle: "Converts among multiple music notations (note/midi/jianpu/solfeggio); key sets the key signature and preferFlat prefers flats.",
    usage: "params: from(auto/note/midi/jianpu/solfeggio, default auto), to(same, default midi), key(default C), preferFlat(default false). Bidirectional.",
    examples: [{ in: "C4", param: { from: "auto", to: "midi", key: "C", preferFlat: false }, out: "60", desc: "Note name C4 converts to MIDI number 60." }],
    formulas: [{ tex: "\\text{MIDI}(n) = 12(\\text{oct}+1) + \\text{pc}(n)", caption: "MIDI = 12×(octave+1) + pitch class." }],
    tips: ["C4 = MIDI 60.", "Middle C is C4.", "preferFlat prefers flat-based notation."],
    aka: ["乐谱转换", "MusicNotation", "musicNotation", "音乐记号互转", "乐谱记法", "音名MIDI转换", "简谱唱名", "music notation", "音名转MIDI", "唱名转换", "十二平均律记法", "音符记法转换"]
  },
  musicInfo: {
    what: "Note information lookup — outputs note name / MIDI / jianpu / solfege / frequency.",
    principle: "For a given note, outputs its note name, MIDI number, jianpu, solfege and frequency (12-tone equal temperament). Chromatic notes outside the selected major scale still show their note name, MIDI number and frequency; the natural-scale jianpu and solfege fields explicitly indicate that no scale degree applies.",
    usage: "run one-way, params: key, preferFlat.",
    examples: [{ in: "60", param: { key: "C", preferFlat: false }, out: "输入类型: midi 音名: C4 MIDI: 60 简谱: 1 唱名: do 频率: 261.63Hz", desc: "All music-theory information for MIDI 60." }],
    formulas: [{ tex: "f = 440 \\cdot 2^{(n-69)/12}", caption: "MIDI number n corresponds to a frequency (A4=69=440Hz)." }],
    tips: ["A4=440Hz is the reference.", "MIDI 60 = C4 = 1 (do) = 261.63Hz.", "Outputs multiple dimensions of info at once."],
    aka: ["音符信息", "MusicInfo", "musicInfo", "音符全息信息", "音符频率查询", "音名频率", "note info", "音高信息", "MIDI音符信息", "音符属性", "乐理信息查询", "音符频率计算"]
  },
  fracmorse: {
    what: "**Fractionated Morse cipher**: a 20th-century classical fractionation cipher (popularized in the American Cryptogram Association's *The Cryptogram*) that converts plaintext into a 3-symbol `{., -, x}` Morse stream and substitutes every **3-symbol trigram** via a 26-letter keyed alphabet.",
    principle: "Encryption breaks single-letter boundaries in three steps (it does **not** permute by Morse length patterns):\n\n1. **Three-symbol Morse stream**: convert each character to International Morse (`.` and `-`), append a single `x` after each letter, and use `xx` between words.\n2. **Trigram fractionation**: pad the stream length to a multiple of `3` and split into 3-symbol trigrams. Because at most two `x`s ever appear consecutively, `xxx` never occurs, leaving exactly $3^3 - 1 = 26$ valid trigrams (`...`, `..-`, `..x`, …, `xx-`) in one-to-one bijection with `A`–`Z`.\n3. **Keyed substitution**: map each trigram to the corresponding letter of the 26-letter keyed alphabet (default `ROUNDTABLECFGHIJKMPQSVWXYZ`, or generated from a keyword).\n\nBecause trigrams straddle adjacent plaintext letter boundaries, monoalphabetic letter frequencies are diffused across multiple ciphertext characters.",
    usage: "Parameter `key`: a 26-letter permutation or any keyword (auto-deduplicated and completed with remaining `A`–`Z`, default `ROUNDTABLECFGHIJKMPQSVWXYZ`). Bidirectional `encode`/`decode`.",
    examples: [{ in: "HELLO", param: { key: "ROUNDTABLECFGHIJKMPQSVWXYZ" }, out: "RAQUNBI", desc: "HELLO → ....x.x.-..x.-..x---x → split into 3-symbol trigrams → RAQUNBI." }],
    formulas: [
      { tex: "|\\{\\cdot, -, \\mathrm{x}\\}^3 \\setminus \\{\\mathrm{xxx}\\}| = 3^3 - 1 = 26", caption: "Excluding xxx leaves exactly 26 trigrams matching the 26-letter alphabet." },
      { tex: "C_j = K\\bigl[\\operatorname{idx}(t_j)\\bigr],\\qquad t_j \\in \\{\\cdot, -, \\mathrm{x}\\}^3 \\setminus \\{\\mathrm{xxx}\\}", caption: "Each 3-symbol Morse trigram t_j maps through the 26-letter keyed alphabet K." }
    ],
    tips: [
      "Single `x` separates letters and `xx` separates words, so `xxx` never occurs and the remaining `26` trigrams map cleanly to `A`–`Z`.",
      "Accepts either a full 26-letter permutation or a keyword (e.g., `ROUNDTABLE` expands to `ROUNDTABLECFGHIJKMPQSVWXYZ`).",
      "Because trigrams cross letter boundaries, ciphertext length usually differs from plaintext length and repeated plaintext letters encrypt differently."
    ],
    aka: ["分式摩尔斯", "Fractional Morse", "fracmorse", "分数摩斯", "分式摩尔斯密码", "Fractionated Morse", "分组摩尔斯", "分数摩尔斯", "fractionated morse cipher", "摩斯置换密码", "分式摩斯码", "摩尔斯分数密码"]
  }
};
