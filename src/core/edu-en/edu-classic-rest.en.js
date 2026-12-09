/*
 * edu-classic-rest.en.js — English edu shard, classic cipher completion.
 *
 * Covers 11 classic ops:
 * vigenere / hill / affine / bifid / polybius / adfgvx
 * otp / multiplicative / keywordcipher / simplesub / runningkey
 *
 * Pure data export, no import / no side effects / no register.
 */
export default {
  vigenere: {
    what: "Vigenère Cipher: classic repeating-key polyalphabetic substitution first published by Giovan Battista Bellaso in 1553 and later misattributed in the 19th century to French diplomat Blaise de Vigenère (*Traicté des chiffres*, 1586), long dubbed *le chiffre indéchiffrable*.",
    principle: "Extends the alphabetic key cyclically to the plaintext length. Each letter adds its `A=0..Z=25` index to the key letter modulo $26$ via $C_i = (P_i + K_{i \\bmod m}) \\bmod 26$ (decryption subtracts modulo $26$). Visually on the attached `26×26` **Tabula Recta**, this corresponds to intersecting the plaintext column with the key-letter row.",
    usage: "Enter plaintext and `key` (default `KEY`); cycles the key and adds/subtracts modulo $26$ automatically. Case is preserved and non-letters pass through unchanged.",
    examples: [
      { in: "HELLO", param: { key: "KEY" }, out: "RIJVS", desc: "H+K=R, E+E=I, L+Y=J, L+K=V ((11+10) mod 26 = 21), O+E=S" },
      { in: "RIJVS", param: { key: "KEY" }, out: "HELLO", desc: "Decryption is the inverse of encryption" }
    ],
    formulas: [
      { tex: "C_i = (P_i + K_{i \\bmod m}) \\bmod 26", caption: "Encrypt: plaintext letter + key letter mod 26" },
      { tex: "P_i = (C_i - K_{i \\bmod m} + 26) \\bmod 26", caption: "Decrypt: ciphertext letter - key letter mod 26" }
    ],
    tips: [
      "The longer the key the more secure; when the key length equals the plaintext length it degenerates into a one-time pad (OTP)",
      "The Kasiski test and index of coincidence can recover the key length, then per-column frequency analysis follows",
      "Case is preserved; non-letters pass through without consuming the keystream"
    ],
    aka: ["Vigenère", "维吉尼亚", "多表替换", "le chiffre indéchiffrable", "Vigenere", "维吉尼亚密码",
      "维热纳尔", "polyalphabetic", "多表代换", "Vigenere cipher", "维吉尼亚加密", "不可破译密码", "表格密码"]
  },

  hill: {
    what: "**Hill Cipher**: a polygraphic linear-algebra substitution cipher invented by mathematician **Lester S. Hill** (*American Mathematical Monthly*, 1929), encrypting letter blocks via modular matrix multiplication.",
    principle: "Plaintext letters are grouped into $n$-dimensional vectors $\\mathbf{P}$ and multiplied by an $n \\times n$ key matrix $\\mathbf{K}$ modulo $m$ (default $m = 26$): $\\mathbf{C} = (\\mathbf{K} \\cdot \\mathbf{P}) \\bmod m$. Decryption multiplies by $\\mathbf{K}^{-1} \\bmod m$, which exists iff $\\gcd(\\det(\\mathbf{K}), m) = 1$. Custom alphabets (such as 29-character CTF tables) are supported by setting the modulus to the alphabet length.",
    usage: "Supply `key` as a letter or digit string whose length is a perfect square ($\\ge 4$, e.g. `9` letters for `3×3` matrix `GYBNQKURP`); short tails are padded with `X`. Optional `alphabet` overrides default 26 uppercase letters (case-sensitive).",
    examples: [
      { in: "HELLO", param: { key: "GYBNQKURP" }, out: "TFJJZX", desc: "3×3 matrix [[6,24,1],[13,16,10],[20,17,15]]; HELLO is padded with X to HELLOX and encrypted in two groups" },
      { in: "TFJJZX", param: { key: "GYBNQKURP" }, out: "HELLOX", desc: "Decrypt with the inverse matrix; the trailing X is padding" }
    ],
    formulas: [
      { tex: "\\mathbf{C} = (\\mathbf{K} \\cdot \\mathbf{P}) \\bmod 26", caption: "Encrypt: key matrix × plaintext vector mod 26" },
      { tex: "\\mathbf{P} = (\\mathbf{K}^{-1} \\cdot \\mathbf{C}) \\bmod 26", caption: "Decrypt: inverse matrix × ciphertext vector mod 26" },
      { tex: "\\gcd(\\det(\\mathbf{K}), 26) = 1", caption: "Invertibility: determinant coprime with 26" }
    ],
    tips: [
      "The key matrix must be invertible modulo 26 (determinant coprime with 26), otherwise decryption is impossible",
      "A known-plaintext attack can solve for the key matrix with linear algebra",
      "The default key GYBNQKURP is the classic 3×3 teaching matrix"
    ],
    aka: ["Hill", "希尔", "矩阵密码", "希尔密码", "Hill cipher", "Hill Cipher",
      "线性代数密码", "矩阵加密", "希尔加密", "多字母替换", "Lester Hill", "模26矩阵",
      "自定义字母表", "29字母表", "字母表希尔", "yunser hill", "hill 自定义"]
  },

  affine: {
    what: "**Affine Cipher**: a monoalphabetic substitution combining multiplication and Caesar shift via the linear congruence $y = (ax + b) \\bmod 26$.",
    principle: "Encryption maps each letter index $x \\in [0, 25]$ to $y = (a \\cdot x + b) \\bmod 26$. Decryption uses the modular inverse $a^{-1}$ modulo $26$: $x = a^{-1}(y - b) \\bmod 26$. Invertibility requires $\\gcd(a, 26) = 1$, leaving only `12` valid multipliers ($a \\in \\{1,3,5,7,9,11,15,17,19,21,23,25\\}$) and a total key space of $12 \\times 26 = 312$.",
    usage: "Parameters: `a` (multiplier, default `5`, coprime with `26`) and `b` (shift, default `8`). Bidirectional `encode`/`decode`; case is preserved and non-letters pass through.",
    examples: [
      { in: "HELLO", param: { a: 5, b: 8 }, out: "RCLLA", desc: "H(7): 5×7+8=43%26=17=R; E(4):28%26=2=C; L(11):63%26=11=L" },
      { in: "RCLLA", param: { a: 5, b: 8 }, out: "HELLO", desc: "a⁻¹=21 (5×21=105≡1 (mod 26)), x=21×(y-8) mod 26" }
    ],
    formulas: [
      { tex: "y = (a \\cdot x + b) \\bmod 26", caption: "Encrypt" },
      { tex: "x = a^{-1} \\cdot (y - b) \\bmod 26", caption: "Decrypt (a⁻¹ is the multiplicative inverse of a mod 26)" },
      { tex: "\\gcd(a, 26) = 1", caption: "Invertibility: a coprime with 26" }
    ],
    tips: [
      "When a=1 it degenerates into a Caesar shift; when b=0 it degenerates into a multiplicative cipher",
      "a has only 12 valid values (odd numbers coprime with 26, excluding multiples of 13)",
      "The key space is tiny (12×26=312), easily brute-forced"
    ],
    aka: ["Affine", "仿射", "ax+b", "仿射密码", "Affine cipher", "Affine Cipher",
      "仿射加密", "线性同余密码", "乘法移位密码", "y=ax+b", "仿射变换密码", "affine cipher"]
  },

  bifid: {
    what: "**Bifid cipher**: a fractionating cipher invented by French cryptographer **Félix-Marie Delastelle** (1901, *Traité Élémentaire de Cryptographie*, 1902), diffusing letters by splitting and recombining Polybius square coordinates.",
    principle: "Maps each letter through a `5×5` Polybius square (`I`/`J` merged) into coordinates $(r_i, c_i)$. Within each `period`-letter block (default `5`), all row coordinates $r_1 r_2 \\dots$ are concatenated with all column coordinates $c_1 c_2 \\dots$, then re-paired into ciphertext letters — diffusing each plaintext letter across two positions.",
    usage: "Uses default `5×5` square (no `J`) and `period=5`. Bidirectional `encode`/`decode`; letters only.",
    examples: [
      { in: "HELLO", param: {}, out: "FNNVD", desc: "HELLO→coordinates(23,15,31,31,34)→rows 21333 cols 35114→re-pair (21,33,33,51,14)→FNNVD" }
    ],
    formulas: [
      { tex: "\\text{row}_i, \\text{col}_i = \\text{divmod}(\\text{idx}_i, 5)", caption: "Letter → row-column coordinates" },
      { tex: "\\text{recombine}: (r_1 r_2 \\cdots c_1 c_2 \\cdots) \\to \\text{new pairs}", caption: "Within each block, concatenate row coordinates + column coordinates, then re-pair" }
    ],
    tips: [
      "The larger the period the stronger the confusion; period=1 degenerates into a plain Polybius",
      "I and J merge into the same cell, and must be disambiguated by context when decrypting",
      "It is a fractionation cipher, more resistant to frequency analysis than monoalphabetic ones"
    ],
    aka: ["Bifid", "德尔斯特勒", "分块替换", "双分密码", "Bifid cipher", "Bifid Cipher",
      "德拉斯泰尔", "Delastelle", "二分密码", "坐标重组密码", "fractionation", "波利比奥斯变体"]
  },

  polybius: {
    what: "**Polybius Square**: an ancient Greek `5×5` coordinate encoding invented by historian **Polybius** (c. 150 BCE, *Histories*, Book X) for long-distance torch telegraphy, forming the foundation of `ADFGX`, `Bifid`, and `Tap Code`.",
    principle: "Arranges the 26 letters into a `5×5` square (traditionally merging `I`/`J`) indexed `1`–`5` by row and column. Encryption maps each letter to its two-digit coordinate $\\text{row} \\parallel \\text{col}$ (`H=(2,3) -> 23`), and decryption maps every two digits back to a letter.",
    usage: "Default `5×5` square (`ABCDE / FGHIK / …`, no `J`) with digits `12345`. Bidirectional `encode`/`decode`; non-letters pass through.",
    examples: [
      { in: "HELLO", param: {}, out: "2315313134", desc: "H=(2,3)→23, E=(1,5)→15, L=(3,1)→31, L→31, O=(3,4)→34" },
      { in: "2315313134", param: {}, out: "HELLO", desc: "Every two digits restore one letter" }
    ],
    formulas: [
      { tex: "\\text{code} = 5 \\cdot (\\text{row}-1) + (\\text{col}-1)", caption: "Letter index → square position" },
      { tex: "\\text{ciphertext} = \\text{row} \\| \\text{col}", caption: "Row and column concatenated into a two-digit number" }
    ],
    tips: [
      "I and J share a cell (5×5=25 cells hold 26 letters)",
      "It is one of the oldest ciphers, and the basis for ADFGX/Bifid and others",
      "A keyword can scramble the square order to strengthen security"
    ],
    aka: ["Polybius", "波利比奥斯", "棋盘密码", "Polybius Square", "波利比奥斯方阵", "波利比乌斯",
      "波利比奥斯棋盘", "Polybius square", "5x5方阵", "坐标密码", "方阵密码", "棋盘格密码"]
  },

  adfgvx: {
    what: "**ADFGVX cipher**: a June 1918 WWI German field cipher expanded from `ADFGX` by **Fritz Nebel** into a `6×6` alphanumeric square + columnar transposition, famously broken by French cryptanalyst **Georges Painvin**.",
    principle: "Fills a `6×6` square with `A`–`Z` and `0`–`9` (`36` symbols) labeled by the six Morse-distinct letters `A, D, F, G, V, X`:\n\n1. **Fractionation**: each character becomes two row-column marker letters.\n2. **Columnar transposition**: the marker stream is transposed by the keyword (default `BATTLE`, deduplicated to `BATLE`).",
    usage: "Default 36-char square `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789`, markers `ADFGVX`, and columnar key `BATTLE`. Bidirectional `encode`/`decode`.",
    examples: [
      { in: "HELLO", param: {}, out: "DDDXDFVFAX", desc: "Step 1: H=DD E=AV L=DX L=DX O=FF → DDAVDXDXFF; Step 2: columnar transposition with BATTLE (BATLE) → DDDXDFVFAX" }
    ],
    formulas: [
      { tex: "\\text{row} = \\text{ADFGVX}[\\lfloor i/6 \\rfloor], \\quad \\text{col} = \\text{ADFGVX}[i \\bmod 6]", caption: "Step 1: row-column markers of character i in the 6×6 square" },
      { tex: "\\text{ciphertext} = \\text{columnar}(\\text{marker sequence}, K)", caption: "Step 2: columnar transposition with key K yields the final ciphertext" }
    ],
    tips: [
      "The 6×6 square holds 36 characters (26 letters + 10 digits), hence the 6 marker letters ADFGVX",
      "The full ADFGVX consists of square substitution + columnar transposition; this tool implements both steps",
      "It was broken by the French cryptanalyst Painvin during WWI, a milestone in cipher history"
    ],
    aka: ["ADFGVX", "ADFGX", "一战德军密码", "Painvin", "ADFGVX密码", "ADFGVX cipher",
      "6x6方阵密码", "德军字段密码", "Nebel", "字段密码", "方阵加列移位", "一战密码"]
  },

  otp: {
    what: "**One-Time Pad (OTP)**: first described by **Frank Miller** (1882), formalized by **Gilbert Vernam** (1917) and **Joseph Mauborgne**, and proven by **Claude Shannon** (1949) to achieve information-theoretic **perfect secrecy**.",
    principle: "This entry implements the classical alphabetic modulo-$26$ OTP: $C_i = (P_i + K_i) \\bmod 26$ and $P_i = (C_i - K_i + 26) \\bmod 26$. When the key is **truly random, at least as long as the message, and never reused**, ciphertext and plaintext are statistically independent ($I(P; C) = 0$).",
    usage: "Parameter `key` (default `SECRETKEY`) must contain letters and be at least as long as the plaintext letters (short keys error). Bidirectional `encode`/`decode`; for bytewise XOR OTP see `xor`.",
    examples: [
      { in: "HELLO", param: { key: "SECRETKEY" }, out: "ZINCS", desc: "H+S=Z, E+E=I→(4+4)%26=8=I... add mod 26 letter by letter" },
      { in: "ZINCS", param: { key: "SECRETKEY" }, out: "HELLO", desc: "Subtract mod 26 to restore" }
    ],
    formulas: [
      { tex: "C_i = (P_i + K_i) \\bmod 26", caption: "Encrypt: add mod 26 letter by letter" },
      { tex: "P_i = (C_i - K_i + 26) \\bmod 26", caption: "Decrypt: subtract mod 26 letter by letter" }
    ],
    tips: [
      "The three conditions for perfect secrecy: the key is truly random, equal in length, and never reused — all are required",
      "Key reuse (two-time pad) is a fatal leak, vulnerable to a differencing attack",
      "This tool is the alphabet modulo-$26$ version, distinct from bytewise XOR OTP (see `xor` in modern ciphers)"
    ],
    aka: ["One-Time Pad", "OTP", "一次一密", "Vernam", "完美保密", "一次性密码本",
      "one time pad", "维尔南密码", "Vernam cipher", "perfect secrecy", "密钥本", "香农保密"]
  },

  keywordcipher: {
    what: "**Keyword Cipher**: a classic monoalphabetic substitution that derives a 26-letter cipher alphabet from a memorable keyword.",
    principle: "Deduplicate `keyword` to start the cipher alphabet $\\mathrm{Beta}$, then append all remaining unused letters of `A`–`Z` in order. Encryption performs $C = \\mathrm{Beta}[P]$ and decryption performs $P = \\mathrm{Beta}^{-1}[C]$; because the map is monoalphabetic, letter frequencies remain exposed.",
    usage: "Parameter `key` defaults to `KEYWORD`. Bidirectional `encode`/`decode`; case is preserved and non-letters pass through.",
    examples: [
      { in: "HELLO", param: { key: "KEYWORD" }, out: "AOGGJ", desc: "Beta=KEYWORDABCFGHIJLMNPQSTUVXZ; H→Beta[7]=A, E→Beta[4]=O, L→Beta[11]=G, O→Beta[14]=J" },
      { in: "AOGGJ", param: { key: "KEYWORD" }, out: "HELLO", desc: "Reverse lookup to restore" }
    ],
    formulas: [
      { tex: "\\text{Beta} = \\text{dedup}(\\text{keyword}) + (\\text{AZ} \\setminus \\text{keyword})", caption: "Substitution table construction" },
      { tex: "C = \\text{Beta}[P], \\quad P = \\text{Beta}^{-1}[C]", caption: "Encrypt/decrypt by table lookup" }
    ],
    tips: [
      "Leading with the deduplicated keyword is the key step (e.g. the second E in SECRET is removed, leaving SECRT)",
      "It is essentially a keyed monoalphabetic substitution, breakable by frequency analysis",
      "Its keyword usage differs from Playfair/Bifid (there the keyword builds a square)"
    ],
    aka: ["Keyword", "关键字密码", "keyword cipher", "Keyword cipher", "关键词密码", "密钥词密码",
      "关键字替换", "keyword substitution", "关键字单表", "keyed alphabet", "键控字母表", "关键字加密"]
  },

  simplesub: {
    what: "**Simple (Monoalphabetic) Substitution**: direct substitution using an explicit 26-letter permutation table — the classic cipher first broken systematically via frequency analysis by 9th-century Arab polymath **Al-Kindi**.",
    principle: "The key $K$ is any permutation of `A`–`Z`; encryption outputs $C = K[P]$ and decryption applies $P = K^{-1}[C]$. Despite a huge key space of $26! \\approx 4.03 \\times 10^{26}$, preserving 1-to-1 letter frequencies makes it easily solvable via statistical and pattern analysis.",
    usage: "Parameter `key` must be 26 distinct letters (default `AJPCZWRLFBDKOTYUQGENHXMIVS`). Bidirectional `encode`/`decode`; case is preserved.",
    examples: [
      { in: "HELLO", param: { key: "AJPCZWRLFBDKOTYUQGENHXMIVS" }, out: "LZKKY", desc: "H(7)→key[7]=L, E(4)→key[4]=Z, L(11)→key[11]=K, O(14)→key[14]=Y" },
      { in: "LZKKY", param: { key: "AJPCZWRLFBDKOTYUQGENHXMIVS" }, out: "HELLO", desc: "Reverse: L is at key position 7→H" }
    ],
    formulas: [
      { tex: "C = K[P], \\quad P = K^{-1}[C]", caption: "K is a 26-letter permutation table; encrypt/decrypt are mutually inverse lookups" }
    ],
    tips: [
      "The key space is $26! \\approx 4 \\times 10^{26}$, infeasible to brute-force but trivial for frequency analysis",
      "English frequency analysis (E/T/A/O/I…) is a classic cryptography introductory exercise",
      "The key must be 26 distinct letters (a permutation of A-Z), otherwise it errors"
    ],
    aka: ["Simple Substitution", "简单替换", "monoalphabetic", "单表替换", "简单替换密码", "单字母替换",
      "substitution cipher", "替换密码", "单表代换", "monoalphabetic substitution", "字母置换密码", "26字母置换"]
  },

  runningkey: {
    what: "**Running Key Cipher**: a polyalphabetic Vigenère variant using a long non-repeating text passage (such as a book page) instead of a short repeating keyword.",
    principle: "Applies the same modulo-$26$ addition/subtraction as Vigenère ($C_i = (P_i + K_i) \\bmod 26$, $P_i = (C_i - K_i + 26) \\bmod 26$) while advancing through a long prose key (cycling only if exhausted). Although Kasiski period attacks fail, natural-language redundancy in both plaintext and key still allows crib dragging.",
    usage: "Parameter `key` defaults to `THEQUICKBROWNFOX`. Bidirectional `encode`/`decode`; case is preserved and non-letters pass through.",
    examples: [
      { in: "HELLO", param: { key: "THEQUICKBROWNFOX" }, out: "ALPBI", desc: "H+T=A, E+H=L, L+E=P, L+Q=B, O+U=I (add mod 26)" },
      { in: "ALPBI", param: { key: "THEQUICKBROWNFOX" }, out: "HELLO", desc: "Subtract mod 26 to restore" }
    ],
    formulas: [
      { tex: "C_i = (P_i + K_i) \\bmod 26", caption: "Encrypt (K_i is the i-th letter of the long text, not cycled until exhausted)" },
      { tex: "P_i = (C_i - K_i + 26) \\bmod 26", caption: "Decrypt" }
    ],
    tips: [
      "The longer the key text the more secure; ideally a one-time random text (degenerating into OTP)",
      "If the key text has patterns (like repeated phrases), it can still be attacked by index of coincidence",
      "It is equivalent to the vigenere algorithm, differing only in key source and length strategy"
    ],
    aka: ["Running Key", "滚动密钥", "running key cipher", "Running key", "滚动密钥密码", "流动密钥",
      "长密钥维吉尼亚", "running key", "文本密钥密码", "书本密钥", "长文本密钥", "维吉尼亚变体"]
  }
};
