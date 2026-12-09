// English edu shard: classic first 8 (gronsfeld/beaufort/autokey/porta/playfair/nihilist/columnar/trifid). Pure data, no import, no side effects.
export default {
  gronsfeld: {
    what: "**Gronsfeld cipher**: a 17th-century polyalphabetic shift cipher attributed to Count **Johannes Franz von Gronsfeld**, serving as the decimal-digit-key counterpart to Vigenère.",
    principle:
      "A numeric key string (e.g., `31415`) repeats cyclically over the plaintext. Letter $i$ shifts via $c_i = (x_i + k_{i \\bmod L}) \\bmod 26$, where $k_j \\in \\{0,\\dots,9\\}$ and $L$ is the key length.\n\n" +
      "Historically popular because digit keys were easier to memorize and needed only a 10-row tableau, though restricting shifts to `0`–`9` reduces entropy relative to full-alphabet Vigenère.",
    usage: "Enter a numeric key (e.g. `31415`). Bidirectional `encode`/`decode`; non-letters pass through unchanged.",
    examples: [
      { in: "HELLO", param: "key=31415", out: "KFPMT", desc: "H+3=K, E+1=F, L+4=P, L+1=M, O+5=T" },
    ],
    formulas: [
      { tex: "c_i = (x_i + k_{i \\bmod L}) \\bmod 26", caption: "k is the key digit, L is the key length" },
    ],
    tips: ["A polyalphabetic shift cipher whose key is digits (not a word) is Gronsfeld.", "Each shift can only be 0-9, slightly weaker than Vigenère, and easier to brute-force with a short key."],
    aka: ["gronsfeld", "格朗斯菲尔德", "数字密钥维吉尼亚", "Gronsfeld", "格龙斯菲尔德", "gronsfeld cipher",
      "数字维吉尼亚", "数字密钥密码", "Gronsfeld cipher", "格朗斯菲尔德密码", "数字键维吉尼亚", "10进制维吉尼亚",
      "numeric-key Vigenère", "digit key cipher", "decimal Vigenère"],
  },

  beaufort: {
    what: "**Beaufort cipher**: a reciprocal polyalphabetic substitution named after Royal Navy hydrographer **Sir Francis Beaufort** (published 1857, also creator of the Beaufort wind scale).",
    principle:
      "Each letter is computed as key minus plaintext: $c_i = (k_{i \\bmod L} - x_i) \\bmod 26$.\n\n" +
      "Because subtraction satisfies the involution $(k - c) \\equiv k - (k - x) \\equiv x \\pmod{26}$, encryption and decryption are identical. Do not confuse Beaufort with Vigenère decryption (ciphertext minus key) or Variant Beaufort (plaintext minus key).",
    usage: "Enter an alphabetic key (e.g., `KEY`). Reciprocal (`encode` and `decode` are the same operation); only letters are processed.",
    examples: [
      { in: "HELLO", param: "key=KEY", out: "DANZQ", desc: "K-H, E-E, Y-L… key minus plaintext, letter by letter" },
    ],
    formulas: [
      { tex: "c_i = (k_{i \\bmod L} - x_i) \\bmod 26", caption: "Reciprocal: run it again on the ciphertext to recover plaintext" },
    ],
    tips: ["Reciprocal: if unsure of direction, just run it once — if it reads, you're done.", "Don't confuse it with Vigenère: Vigenère adds/subtracts, Beaufort is always 'key minus letter'."],
    aka: ["beaufort", "博福特", "自反维吉尼亚", "Beaufort", "波弗特", "beaufort cipher",
      "Beaufort cipher", "博福特密码", "波弗特密码", "对合密码", "密钥减明文", "reciprocal cipher"],
  },

  autokey: {
    what: "**Autokey cipher**: conceived by **Girolamo Cardano** (1550) and made reliably invertible by **Blaise de Vigenère** (*Traicté des chiffres*, 1586), appending the plaintext itself to a short primer keyword to eliminate repeating key periods.",
    principle:
      "The running keystream is `keyword || plaintext` (e.g., keyword `KEY` and plaintext `HELLO` produce keystream `KEYHE`), encrypted via $c_i = (x_i + \\text{stream}_i) \\bmod 26$.\n\n" +
      "Because the keystream is non-periodic, Kasiski examination and index-of-coincidence period tests fail; decryption must proceed sequentially, feeding each recovered plaintext letter back into the keystream.",
    usage: "Enter the primer `keyword` (e.g., `KEY`). Bidirectional `encode`/`decode`; only letters are processed.",
    examples: [
      { in: "HELLO", param: "keyword=KEY", out: "RIJSS", desc: "Keystream KEYHE: H+K, E+E, L+Y, L+H, O+E" },
    ],
    tips: ["It has no fixed key period, so Kasiski/IC are basically useless against it — cracking requires a different approach than plain Vigenère.", "Decryption must be sequential: each recovered plaintext character is appended to the keystream for the ones that follow."],
    aka: ["autokey", "自动密钥", "自密钥", "auto-key", "Autokey", "autokey cipher",
      "自动密钥密码", "自密钥密码", "Autokey cipher", "auto key", "维吉尼亚自动密钥", "明文自密钥"],
  },

  porta: {
    what: "**Porta cipher**: a 13-tableau reciprocal polyalphabetic substitution published by Italian polymath **Giambattista della Porta** in *De Furtivis Literarum Notis* (1563).",
    principle:
      "Pairs of key letters share each tableau (`A/B` share table `0`, `C/D` table `1`, …, `Y/Z` table `12`), indexed by $t = \\lfloor k_i / 2 \\rfloor$.\n\n" +
      "Each tableau pairs the first half of the alphabet (`A`–`M`) with a cyclically shifted second half (`N`–`Z`), making the cipher strictly reciprocal (`encode = decode`) with no letter ever encrypting to itself.",
    usage: "Enter an alphabetic key (e.g., `KEY`). Reciprocal operation; only letters are processed.",
    examples: [
      { in: "HELLO", param: "key=KEY", out: "ZTXQM", desc: "Substitute each character using the table chosen by K/E/Y" },
    ],
    tips: ["Reciprocal: the same key run twice returns the original, so if unsure of direction just run it again.", "Key letters share tables in pairs (A=B, C=D…), so A and B have the same effect in a key."],
    aka: ["porta", "波尔塔", "自反多表", "Porta", "波塔", "porta cipher",
      "Porta cipher", "波尔塔密码", "波塔密码", "della Porta", "自反多表替换", "对合多表密码"],
  },

  playfair: {
    what: "**Playfair cipher**: the first practical digraph substitution cipher, invented by British physicist **Charles Wheatstone** in 1854 and promoted by **Lord Lyon Playfair**, used as a tactical field cipher in the Boer War and both World Wars.",
    principle:
      "A deduplicated keyword fills a `5×5` square (`I`/`J` merged) followed by the remaining letters. Plaintext is paired into digraphs, inserting `X` between repeated letters in a pair and padding an odd tail with `X`.\n\n" +
      "Each pair $(r_1, c_1), (r_2, c_2)$ transforms by three rules: same row shifts right ($\\bmod 5$), same column shifts down ($\\bmod 5$), and distinct row/column takes the rectangle corners $(r_1, c_2)$ and $(r_2, c_1)$. Decryption shifts left/up.",
    usage: "Enter `keyword` (e.g., `MONARCHY`). Bidirectional `encode`/`decode`; `J` is merged into `I`.",
    examples: [
      { in: "HELLO", param: "keyword=MONARCHY", out: "CFSUPM", desc: "LL is split into LX/LO to form even pairs" },
    ],
    tips: ["A ciphertext of even length with no consecutive identical letters (when no letter is left alone) is a Playfair signature.", "J is usually merged into I; the extra X's you often see when decrypting are separator/padding leftovers."],
    aka: ["playfair", "普莱费尔", "双字母密码", "5x5方阵", "Playfair", "playfair cipher",
      "普莱费尔密码", "Playfair cipher", "双字母替换", "bigram cipher", "Wheatstone", "5x5棋盘密码"],
  },

  nihilist: {
    what: "**Nihilist cipher**: a keyed Polybius coordinate cipher used by Russian Nihilists in the 1880s for underground correspondence against the Tsarist regime.",
    principle:
      "A deduplicated keyword seeds a `5×5` square (`I`/`J` merged), mapping each letter to its two-digit `1`–`5` coordinate $10r + c$.\n\n" +
      "This entry implements the keyed Polybius coordinate layer (letters ↔ two-digit pairs); the full historic Nihilist system adds a second numeric key sequence on top of these coordinates.",
    usage: "Enter `keyword` (e.g., `KEY`). Bidirectional `encode`/`decode` between letters and two-digit `1`–`5` coordinate strings.",
    examples: [
      { in: "HELLO", param: "keyword=KEY", out: "2512323235", desc: "Each letter is a 2-digit coordinate per the keyed square" },
    ],
    tips: ["A string of digit pairs where every digit is 1-5, with a square that seems keyword-scrambled, points to Nihilist / keyed Polybius.", "The square is scrambled by the keyword — without it the coordinates won't line up."],
    aka: ["nihilist", "虚无党", "虚无主义者密码", "键控polybius", "Nihilist", "nihilist cipher",
      "虚无党密码", "Nihilist cipher", "虚无主义密码", "俄国虚无党密码", "键控波利比奥斯", "数字叠加密码"],
  },

  columnar: {
    what: "**Columnar Transposition**: a classic keyed transposition widely used in military communications from the late 19th century through WWI/WWII (and as the second stage of `ADFGVX` and Double Transposition).",
    principle:
      "Sorting the $m$ letters of the keyword alphabetically (breaking ties left-to-right) defines a column read permutation $\\pi$. Plaintext fills an $m$-column grid row by row and is read out column by column in order $\\pi$.\n\n" +
      "Because letters are only permuted, single-letter frequencies match the plaintext language; cryptanalysis focuses on column-width estimation and anagramming bigrams across adjacent columns.",
    usage: "Enter a keyword (e.g., `ZEBRA`). Bidirectional `encode`/`decode`; only letters are processed.",
    examples: [
      { in: "HELLOWORLD", param: "key=ZEBRA", out: "ODLREOLLHW", desc: "Read columns in ZEBRA's sorted order A→B→E→R→Z" },
    ],
    tips: ["When the letters are unchanged but the order is scrambled, suspect the transposition family first (columnar/rail fence).", "The key decides the column read order; key length = number of columns, and it's cleanest when ciphertext length is a whole multiple of the columns."],
    aka: ["列移位", "columnar transposition", "列换位", "列置换", "列移位密码", "columnar cipher",
      "列换位密码", "列置换密码", "换位密码", "transposition cipher", "密钥列换位", "栅栏类换位"],
  },

  trifid: {
    what: "**Trifid cipher**: a 3D fractionating cipher invented by French cryptographer **Félix-Marie Delastelle** (1901, published in *Traité Élémentaire de Cryptographie*, 1902) using a `3×3×3` cube.",
    principle:
      "A `27`-character alphabet (26 letters plus one filler such as `.`) fills three `3×3` layers, giving each letter a 3D coordinate $(l, r, c) \\in \\{1,2,3\\}^3$.\n\n" +
      "Within each `period`-letter block, all layer coordinates, row coordinates, and column coordinates are written on three lines, then read off in triples to look up ciphertext letters — diffusing each plaintext letter across up to three ciphertext positions.",
    usage: "Enter the `27`-character key alphabet (e.g. `ABCDEFGHIJKLMNOPQRSTUVWXYZ.`) and block `period` (default `5`). Bidirectional `encode`/`decode`.",
    examples: [
      { in: "HELLO", param: "key=ABCDEFGHIJKLMNOPQRSTUVWXYZ. period=5", out: "BOJN.", desc: "Standard A-Z + period, 27-character table" },
    ],
    tips: ["The key must be exactly 27 characters (26 letters + 1 padding symbol, commonly a period).", "It's the 3D generalization of Bifid: Bifid uses 5×5 2D coordinates, Trifid uses 3×3×3 3D coordinates."],
    aka: ["trifid", "三分密码", "三维分置", "德拉斯泰尔三分", "Trifid", "trifid cipher",
      "Trifid cipher", "德拉斯泰尔", "Delastelle", "三维坐标密码", "3x3x3密码", "Bifid三维版"],
  },
};
