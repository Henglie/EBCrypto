// English edu shard: analysis frequency analysis / classical-cipher auto-solvers — freqDist/entropy/wordFreq/hammingDistance/levenshtein/strContrast/icAnalysis/kasiskiTest/chiSquareAnalysis/subCipherSolver/vigenereAuto/hillKnownPlain/playfairCrack
export default {
  freqDist: {
    what: "Character frequency distribution: count how many times each character appears and its percentage, sorted high to low. The first step of any analysis.",
    principle:
      "Every frequency analysis starts with counting. In English plaintext e/t/a/o are common and space is the most common; monoalphabetic substitution only changes what letters look like, not their frequency, so the highest-frequency ciphertext letter is very likely the stand-in for e or space.",
    usage: "Paste text; outputs each character's count and percentage (descending). Pair it with subCipherSolver or manual substitution reasoning.",
    examples: [{ in: "aabbbc", out: "b×3(50%) a×2(33%) c×1(17%)" }],
    tips: ["The longer the ciphertext, the more trustworthy the frequencies; on short ciphertext of a few dozen characters, frequency analysis is basically unreliable."],
    aka: ["frequency distribution", "字符频率", "频率分布", "字频", "字符统计", "频率统计",
      "char frequency", "字母频率", "letter frequency", "频次统计", "字符计数", "character count"],
  },

  entropy: {
    what: "Shannon entropy: a quantitative measure of how random / how hard-to-compress a chunk of data is, in bits/character. Tells plaintext from encoding, encryption, or compressed data.",
    principle:
      "Entropy measures uncertainty. Uniformly random bytes have maximum entropy = 8 bit/byte; English text is about 4.0–4.5; encoded strings with only a few characters are lower.\n\n" +
      "Practical judgment: entropy near 8 → encrypted or compressed data (no pattern); entropy 4–5 → natural language or base64-like; very low entropy → highly repetitive encoding.",
    usage: "Paste data; outputs Shannon entropy (bit/char). Use it to tell 'is this ciphertext/an archive, or ordinary text'.",
    examples: [
      { in: "Random byte stream", out: "≈ 8.0 (high entropy, looks encrypted/compressed)" },
      { in: "English paragraph", out: "≈ 4.2 (medium entropy, natural language)" },
    ],
    formulas: [{ tex: "H = -\\sum_{i} p_i \\log_2 p_i", caption: "pᵢ is the probability of symbol i" }],
    tips: ["A high-entropy chunk that binwalk pulls out is often an encrypted block; boundaries where entropy jumps are often file/field delimiters."],
    aka: ["shannon entropy", "香农熵", "信息熵", "entropy", "熵", "熵值", "熵计算",
      "information entropy", "bit熵", "随机性检测", "熵分析", "shannon"],
  },

  wordFreq: {
    what: "Word frequency: tokenize by word (not by single character) and count, to see which words recur.",
    principle:
      "Split on whitespace/punctuation, then count each word's occurrences, sorted descending. High-frequency function words (the/of/and) corroborate language identification; an unusually frequent odd word may be a key, a marker, or a clue hidden in the text.",
    usage: "Paste text; outputs the word-frequency ranking (descending).",
    examples: [{ in: "the cat the dog the", out: "the×3 cat×1 dog×1" }],
    aka: ["word frequency", "词频", "词频统计", "单词频率", "词语统计", "词汇统计",
      "word count", "词计数", "单词计数", "词频排行", "高频词", "token frequency"],
  },

  hammingDistance: {
    "what": "Compare the UTF-8 bytes of two texts and count differing bits. Equal-length inputs use bitwise Hamming distance; unequal lengths use this tool’s explicit tail penalty.",
    "principle": "Encode A and B as UTF-8, XOR overlapping bytes, and count set bits. Each unmatched trailing byte adds 8, regardless of its value. This is a project extension to equal-length Hamming distance, not comparison after zero padding.",
    "usage": "1. Enter texts in the independent A and B fields, or import a UTF-8 text file into each. Each field preserves its own newlines; empty texts are accepted.\n2. Run to obtain the differing-bit count, UTF-8 byte lengths and normalized ratio.\n3. Legacy calls still accept two texts separated by a newline in the main input. Use A and B fields when both texts contain multiple lines.",
    "examples": [
      {
        "in": "this is a test\nwokka wokka!!!",
        "out": "汉明距离: 37 bits\n长度: 14 vs 14\n归一化: 0.3304",
        "desc": "Cryptopals Challenge 6 specifies the independent distance 37. The complete result currently retains Chinese field labels.",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "formulas": [
      {
        "tex": "d=\\sum_{i=1}^{\\min(m,n)}\\operatorname{popcount}(A_i\\oplus B_i)+8|m-n|",
        "caption": "m and n are UTF-8 byte lengths. The final term is this tool’s unequal-length extension."
      },
      {
        "tex": "r=\\frac{d}{8\\max(m,n)}",
        "caption": "The displayed ratio is the fraction of differing bits; two empty inputs give 0."
      }
    ],
    "tips": [
      "Repeating-key XOR length estimates are statistical candidates, not guaranteed keys. Cryptopals normalizes by byte block length; this page divides by bit length, giving a value eight times smaller.",
      "A visible character can occupy several UTF-8 bytes. Reference: Cryptopals Set 1 Challenge 6."
    ],
    "aka": [
      "hamming distance",
      "汉明距离",
      "海明距离",
      "hamming",
      "汉明",
      "比特距离",
      "bit distance",
      "异或距离",
      "xor距离",
      "汉明重量",
      "hamming weight",
      "popcount距离"
    ]
  },

  levenshtein: {
    "what": "Compute the minimum insertion, deletion and substitution cost to transform A into B. Unit costs give ordinary Levenshtein edit distance.",
    "principle": "The dynamic-programming state $D_{i,j}$ is the minimum cost to turn the first $i$ UTF-16 code units of A into the first $j$ units of B. The boundaries are $D_{i,0}=i c_d$ and $D_{0,j}=j c_i$; matching units cost zero to substitute. Comparison uses JavaScript UTF-16 code units, not Unicode code points or visible grapheme clusters.",
    "usage": "1. Enter A and B independently or import UTF-8 text files. Multiline text and explicitly empty inputs are preserved.\n2. Set `insCost`, `delCost` and `subCost` for insertion, deletion and substitution. Each defaults to `1` and accepts zero or a nonnegative finite decimal.\n3. The output includes distance, UTF-16 lengths and a derived similarity score. Legacy main-input calls retain `sampleDelimiter`; it does not split the named A and B fields again.",
    "examples": [
      {
        "in": "kitten\nsitting",
        "out": "编辑距离: 3\n长度: 6 vs 7\n相似度: 0.5714",
        "desc": "Replace k with s, replace e with i, and insert g, all at unit cost. Result field labels currently remain Chinese.",
        "run": {
          "dir": "run",
          "params": {
            "insCost": 1,
            "delCost": 1,
            "subCost": 1
          },
          "match": "exact"
        }
      }
    ],
    "formulas": [
      {
        "tex": "D_{i,j}=\\min\\left(D_{i-1,j}+c_d,\\ D_{i,j-1}+c_i,\\ D_{i-1,j-1}+c_s[A_i\\ne B_j]\\right)",
        "caption": "A → B recurrence: delete from the previous row; insert from the previous column."
      }
    ],
    "aka": [
      "levenshtein",
      "编辑距离",
      "edit distance",
      "莱文斯坦距离",
      "字符串相似度",
      "levenshtein distance",
      "最小编辑距离",
      "字符串距离",
      "模糊匹配",
      "相似度算法",
      "字符串比对",
      "序列相似度"
    ],
    "tips": [
      "An emoji may occupy two UTF-16 units. Combining sequences are not normalized automatically.",
      "Unit-cost distance is symmetric; different insertion and deletion costs need not be. The displayed similarity is a derived score, not a probability."
    ]
  },

  strContrast: {
    "what": "Align A and B by UTF-16 code unit and report the code-value difference and XOR at each position. ASCII is one supported subset.",
    "principle": "Each row computes $\\Delta_i=A_i-B_i$ and $X_i=A_i\\oplus B_i$. Subtraction is A minus B. A missing position is displayed as `∅` and contributes numeric `0`; a space is displayed as `␠`. Repeated differences can suggest a relationship but do not identify a cipher by themselves.",
    "usage": "1. Fill A and B separately or import UTF-8 text files. Empty strings, unequal lengths and multiple lines are accepted; newlines are data.\n2. Read the tab-separated table: position, A, B, `ASCII差` and `XOR`. The legacy `ASCII差` heading means UTF-16 code-value difference for non-ASCII text too.\n3. Legacy main-input calls retain newline-separated text. Use named fields for multiline values on both sides.",
    "examples": [
      {
        "in": "ABC\nBCD",
        "out": "位置\tA\tB\tASCII差\tXOR\n1\tA\tB\t-1\t0x03\n2\tB\tC\t-1\t0x01\n3\tC\tD\t-1\t0x07",
        "desc": "Differences are -1. XOR values are 0x03, 0x01 and 0x07; the complete output retains its current Chinese headings.",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "ASCII and ordinary BMP characters display per code unit. Non-BMP characters are split into surrogate-pair units, so a row is not necessarily a complete character.",
      "Use Hamming distance for UTF-8 bit differences, or edit distance for insertion, deletion and substitution costs."
    ],
    "aka": [
      "string contrast",
      "ascii 差值",
      "等长对比",
      "字符差值",
      "ascii 对比",
      "逐字符相减",
      "码值差",
      "差值序列",
      "char diff",
      "ascii diff",
      "字符串对比",
      "偏移检测"
    ],
    "formulas": [
      {
        "tex": "\\Delta_i=A_i-B_i,\\qquad X_i=A_i\\oplus B_i",
        "caption": "Values are UTF-16 units; the difference is not an alphabet shift modulo 26."
      }
    ]
  },

  icAnalysis: {
    what: "Index of coincidence, advanced version: not only the overall IC, but also grouped IC by different group lengths, estimating the Vigenère key length in one step.",
    principle:
      "For each candidate key length L, take every L-th character of the ciphertext as one column (L columns total), compute IC per column, then average. If L is the true key length (or a multiple), every column is a single Caesar → the average IC jumps back near the English value 0.066, forming a clear peak.",
    usage: "Paste ciphertext; outputs the overall IC plus a table of average IC per group length. The L whose IC is closest to 0.066 is the key-length candidate. Overall IC near 0.066 looks monoalphabetic/plaintext; near 0.038 looks polyalphabetic or random.",
    examples: [
      { in: "Vigenère ciphertext", out: "at L=6 average IC≈0.065 (peak) → key length is very likely 6" },
      { in: "English ciphertext", out: "overall IC ≈ 0.065 (leans monoalphabetic) or ≈ 0.041 (leans polyalphabetic)" },
    ],
    formulas: [{ tex: "IC = \\frac{\\sum_{i} n_i(n_i-1)}{N(N-1)}", caption: "nᵢ is the count of letter i, N is the total" }],
    tips: [
      "Consider both the peak L and its divisors (a peak at L=6 could really be 3 or 6). Once the length is fixed, hand it to vigenereAuto to recover the key.",
      "Reference values: English≈0.0667, French≈0.078, random≈0.0385. An overall IC well below 0.05 basically indicates a polyalphabetic cipher.",
    ],
    aka: ["ic analysis", "分组重合指数", "密钥长估计", "index of coincidence", "重合指数", "ic",
      "重合指数分析", "IC分析", "密钥长度估计", "coincidence index", "Kappa检验", "维吉尼亚密钥长"],
  },

  kasiskiTest: {
    what: "Kasiski examination: find repeated fragments in the ciphertext, measure the gaps between them, and the greatest common divisor of the gaps is often the Vigenère key length.",
    principle:
      "In Vigenère, if identical plaintext happens to be encrypted by the identical key fragment, it produces identical ciphertext fragments. The spacing between such repeats must be an integer multiple of the key length. Collect the gaps of all repeated n-grams and take the greatest common divisor (GCD) as the key-length candidate.",
    usage: "Paste ciphertext; the tool finds repeated 3–4 letter groups, computes the gaps, takes the GCD, and gives key-length candidates.",
    examples: [
      { in: "ciphertext with repeated n-grams", out: "gaps {9,6,15} → GCD=3 → key length is likely 3" },
    ],
    tips: ["Cross-validating with icAnalysis is more robust. Occasional coincidental repeats add noise, so look at the common factor of the majority of gaps."],
    aka: ["kasiski test", "kasiski 检验", "卡西斯基", "kasiski", "卡西斯基检验", "卡西斯基测试",
      "kasiski examination", "重复片段间隔", "密钥长度分析", "维吉尼亚破解", "n-gram间隔", "GCD密钥长"],
  },

  chiSquareAnalysis: {
    what: "Chi-square test, detailed version: gives a table comparing each ciphertext letter's observed count against its English expected count, not just a single overall score.",
    principle:
      "It expands the intermediate steps on top of chiSquare: it lists observed/expected/contribution values for each of the 26 letters. It computes the overall score and also makes clear which letters deviate most — helping manual inference of the substitution mapping.",
    usage: "Paste ciphertext; outputs a per-letter observed-vs-English-expected comparison table plus the total chi-square. Among the 26 Caesar shifts, pick the smallest score (the lower the chi-square, the more it looks like English plaintext).",
    examples: [
      { in: "English ciphertext", out: "per-letter comparison table + total χ²" },
      { in: "text at the correct shift", out: "minimum chi-square → correct solution", desc: "wrong shifts have a much larger chi-square" },
    ],
    formulas: [{ tex: "\\chi^2 = \\sum_{i} \\frac{(O_i - E_i)^2}{E_i}", caption: "Oᵢ observed count, Eᵢ expected count" }],
    tips: ["Chi-square + exhaustive 26 shifts = fully automatic Caesar breaking, faster than eyeballing frequencies."],
    aka: ["chi square analysis", "卡方详细", "卡方对照表", "chi square", "卡方检验", "卡方统计",
      "chi-squared", "卡方分析", "χ²检验", "chi2", "凯撒破解", "字母分布检验"],
  },

  subCipherSolver: {
    what: "Automatic monoalphabetic substitution solver: without a key, uses a hill-climbing algorithm to find the 26-letter substitution mapping and directly outputs the plaintext.",
    principle:
      "Treat the 'ciphertext letter → plaintext letter' mapping as a permutation to optimize. Score candidate plaintexts with English N-gram (mainly quadgram) log-probabilities, repeatedly try swapping two letters' mappings and keep the better one; after convergence, perturb the current best slightly and climb again (iterated local search) to cross local optima until the global best.",
    usage: "Paste a sufficiently long monoalphabetic substitution ciphertext (longer is more accurate); the tool hill-climbs automatically and outputs the recovered mapping and plaintext.",
    examples: [{ in: "a fairly long monoalphabetic substitution ciphertext", out: "recovered plaintext + 26-letter mapping table" }],
    tips: ["On too-short ciphertext (<100 characters) hill climbing easily gets stuck in local optima; run it several times and take the best result. Digits/symbols don't matter, it only solves the letters.", "Letters you have confirmed can be locked via the Known mapping parameter (e.g. XH=TH meaning X→T, H→H) to speed up convergence."],
    aka: ["substitution solver", "单表替换求解", "爬山破解", "单表替换破解", "substitution cracker",
      "hill climbing", "爬山算法", "模拟退火破解", "quadgram", "四元组打分", "自动替换求解", "monoalphabetic solver"],
  },

  vigenereAuto: {
    what: "Fully automatic Vigenère breaking: goes all the way from ciphertext to plaintext, with no need for you to supply the key or the key length.",
    principle:
      "A three-step pipeline: ① estimate key length L with IC/Kasiski; ② split the ciphertext into L columns, each column being a Caesar, and find the best shift per column with chi-square → assemble the key; ③ decrypt with the recovered key. The whole process is based on English statistics.",
    usage: "Paste Vigenère ciphertext (English, sufficiently long); one click outputs the estimated key, key length, and decrypted plaintext.",
    examples: [{ in: "English Vigenère ciphertext", out: "key=LEMON + plaintext", desc: "auto length estimation + per-column chi-square" }],
    tips: ["Longer ciphertext is more accurate. If the result looks half-readable, the key length may have been estimated as a divisor/multiple of the true value; adjust L manually and decrypt again."],
    aka: ["vigenere auto", "维吉尼亚自动破解", "vigenere 破解", "维吉尼亚全自动", "vigenere crack",
      "vigenere solver", "维吉尼亚爆破", "多表替换破解", "自动求密钥", "维吉尼亚攻击", "vigenere breaker", "无密钥破解"],
  },

  hillKnownPlain: {
    what: "Hill cipher known-plaintext attack: with a piece of plaintext and its corresponding ciphertext, you can solve for the key matrix used to encrypt.",
    principle:
      "Hill takes plaintext in groups of n letters as vectors and multiplies by key matrix K (mod 26) to get ciphertext: $C = KP \\bmod 26$. With enough plaintext-ciphertext pairs assembled into matrices P and C, then $K = C P^{-1} \\bmod 26$ — this requires P to be invertible mod 26 (its determinant coprime with 26).",
    usage: "Enter the plaintext and corresponding ciphertext (long enough to build an invertible P), choose the block order n, and the tool solves for the key matrix K.",
    examples: [
      { in: "known plaintext + ciphertext", param: "n=2", out: "2×2 key matrix K", desc: "requires P invertible mod 26" },
    ],
    formulas: [{ tex: "K = C\\,P^{-1} \\bmod 26", caption: "recover the key matrix from plaintext-ciphertext pairs" }],
    tips: ["The P assembled from the chosen plaintext blocks must be invertible ($\\gcd(\\det P, 26) = 1$); if not invertible, swap in a few other plaintext groups and retry."],
    aka: ["hill known plaintext", "hill 已知明文", "希尔密码攻击", "希尔已知明文", "hill攻击",
      "known plaintext attack", "已知明文攻击", "hill密钥矩阵求解", "矩阵密码破解", "希尔密码破解", "求密钥矩阵", "hill cipher attack"],
  },

  playfairCrack: {
    what: "Playfair hill-climbing solver: uses simulated annealing to automatically search for the 5×5 key square and recover the plaintext.",
    principle:
      "Playfair encrypts by digram (bigram) rules using a 5×5 letter square. The solver treats the square as the object to optimize, scores with English quadgrams, applies random perturbations (row/column swaps, whole-row/column swaps, square transpose), accepts better solutions via simulated annealing, and gradually approaches the true square.",
    usage: "Paste Playfair ciphertext (longer is more stable); the tool anneals/hill-climbs and outputs the recovered square and plaintext.",
    examples: [{ in: "a fairly long Playfair ciphertext", out: "5×5 square + plaintext" }],
    tips: ["On short ciphertext the result is unstable; run it several times. Note Playfair merges I/J and inserts padding letters into the plaintext, so the recovered text carries these traces."],
    aka: ["playfair crack", "playfair 爬山", "playfair 破解", "playfair破解", "普莱费尔破解",
      "playfair solver", "playfair爬山", "模拟退火", "双字母密码破解", "5x5方阵破解", "playfair cracker", "普莱费尔爬山"],
  },
};
