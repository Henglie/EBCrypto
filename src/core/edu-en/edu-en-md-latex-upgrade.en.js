/*
 * edu-en-md-latex-upgrade.en.js — Full English EDU Markdown & KaTeX compliance upgrade shard.
 *
 * Pure data, zero imports, zero side effects. Overrides only specified prose fields
 * (what/principle/usage/tips/formulas) while preserving existing examples and aka via shallow merge.
 */

export default {
  // ===== Batch 1: analysis / archive / asym =====
  alternatingCaps: {
    what: "Alternating Caps (`sPoNgEbOb` case): transforms alphabetic characters into alternating upper- and lower-case lettering while leaving digits and punctuation untouched.",
    principle: "Each ASCII letter is mapped to upper or lower case according to the parity of its index $i \\bmod 2$. Because the transformation alters letter case only, normalizing the string with lowercase/uppercase conversion completely removes the styling.",
    usage: "Enter text in the main input to emit the alternating-case variant; no extra parameters are required.",
    tips: [
      "When a challenge wraps a hint or clue in erratic mocking case, normalize case first before checking for real ciphers.",
    ],
  },

  babaiCvp: {
    what: "Babai Nearest-Plane Algorithm (`CVP`): finds an approximate closest lattice vector to a target vector $\\mathbf{t}$ after running `LLL` basis reduction, achieving an approximation factor within $2^{n/2}$.",
    principle: "First applies `LLL` reduction and exact rational Gram–Schmidt orthogonalization to obtain orthogonal vectors $\\{\\mathbf{b}_i^*\\}$:\n\n1. Initialize the residual $\\mathbf{r} = \\mathbf{t}$.\n2. Iterate backwards from the last basis vector, computing $c_i = \\operatorname{round}(\\langle \\mathbf{r}, \\mathbf{b}_i^* \\rangle / \\langle \\mathbf{b}_i^*, \\mathbf{b}_i^* \\rangle)$.\n3. Update $\\mathbf{r} \\leftarrow \\mathbf{r} - c_i \\mathbf{b}_i$ using the original reduced basis vector and return $\\mathbf{v} = \\mathbf{t} - \\mathbf{r}$.\n\nProjection uses $\\mathbf{b}_i^*$ while subtraction uses $\\mathbf{b}_i$; the output is a polynomial-time CVP approximation, not a global optimum guarantee.",
    usage: "Provide space-separated integer basis rows and the target vector `t` in their respective fields; outputs the nearest lattice point, integer coefficients, and Euclidean residual.",
    tips: [
      "A linearly dependent input basis is rejected explicitly.",
      "Inspect the residual norm $\\|\\mathbf{r}\\|_2$ to evaluate approximation quality in knapsack or HNP lattice attacks.",
    ],
  },

  batchFreqMatrix: {
    what: "Batch Multi-File Frequency Matrix: computes per-file character/byte counts, relative percentages, Shannon entropy, and invisible-character counts across multiple files in one pass, with one-click `Top-1` character concatenation.",
    principle: "When clues are split across dozens of sibling files (e.g., each file contributing one character via its highest-frequency symbol), inspecting files individually is slow:\n\n1. **Unified Statistics**: For each file $F_k$ of length $N_k$ over the chosen alphabet (`alpha`, printable `ASCII`, or raw `256` bytes), computes exact symbol counts $c_{k,s}$, shares $f_{k,s} = c_{k,s} / N_k$, byte entropy $H_k$, and zero-width/control counts.\n2. **Sortable Top-K Matrix**: Arranges files as rows and metrics as columns, sortable by filename, `Top-1` count, `Top-1` share, length, or entropy.\n3. **Top-Rank Concatenation**: Joins the `Top-1` (or chosen rank) symbol across the sorted rows while preserving raw counts so near-ties remain visible.",
    usage: "Drop multiple files (or paste multi-section text), configure alphabet (`alpha` / `ascii` / `bytes`), case folding, and sort order, then run to inspect the matrix and copy the concatenated candidate string.",
    tips: [
      "If filename ordering produces noise, re-sort by `Top-1` count or percentage share—many challenges encode character order directly in frequency magnitude.",
      "Check the zero-width column as well; files with secondary `U+200B`/`U+200C` stego show non-zero counts immediately.",
    ],
  },

  chiSquareAnalysis: {
    what: "Detailed Chi-Squared Letter Analysis: displays a full per-letter table comparing observed ciphertext counts against expected English frequencies along with each letter's $\\chi^2$ contribution.",
    principle: "Expands the scalar `chiSquare` statistic into all `26` alphabetic terms:\n\n$$\\chi^2 = \\sum_{i=1}^{26} \\frac{(O_i - E_i)^2}{E_i}, \\qquad E_i = N \\cdot p_i$$\n\nLower total $\\chi^2$ indicates closer fit to English prose, while inspecting individual outliers helps guide manual monoalphabetic substitution.",
    usage: "Paste ciphertext into the main input (non-letters are ignored); outputs the per-letter `Observed / Expected / Contribution` table and total $\\chi^2$ score.",
    tips: [
      "Scoring all `26` shifts of a Caesar cipher by minimum $\\chi^2$ automates breaking far faster than visual inspection.",
      "Samples shorter than `30` letters have high variance; inspect the top few low-score candidates manually.",
    ],
  },

  crc32Reverse: {
    what: "CRC-32 Reverse Patch & Collision Solver: given a target IEEE `CRC-32` value, analytically computes a `4`-byte patch (or `6`-byte readable collision string) in $O(1)$ table lookups without brute force.",
    principle: "Exploits the linear invertibility of reflected `CRC-32` (polynomial `0xEDB88320`, LSB-first):\n\n1. **Forward Table**: Builds the standard `256`-entry table `table[i]`.\n2. **Reverse Table**: Indexes every byte $j$ by its unique top byte `table[j] >>> 24 == m`, making each backward byte step deterministic.\n3. **4-Step Inversion**: Starting from the target CRC register, walks `4` reverse steps (`reg = (reg ^ table[j]) << 8`) to recover `4` exact patch bytes and validates forward.\n4. **Existence**: Because both the CRC space and `4`-byte patch space have size $2^{32}$, every `32`-bit target has an average of `1` exact `4`-byte solution.\n\nOptional printable-prefix mode enumerates `2`-character prefixes in a chosen charset and checks whether the resulting `4`-byte patch also lies within that charset.",
    usage: "Enter the target `CRC-32` (`1`–`8` hex digits, optional `0x` prefix) and choose an optional prefix charset (`ascii` / `alnum` / `digits` / `hex`). Outputs both the raw `4`-byte `hex` patch and printable `6`-byte collisions.",
    tips: [
      "Unlike `crc32Collision` (brute-force DFS for arbitrary short lengths), this analytic solver runs instantaneously but fixes the patch width at `4` bytes (or `6` with prefix).",
      "`CRC-32` is linear over $\\mathrm{GF}(2)$ and trivially forgeable—never treat it as a cryptographic integrity check.",
    ],
  },

  debruijn: {
    what: "De Bruijn Cyclic Pattern Generator & Offset Finder: creates a sequence in which every length-$n$ substring appears at most once, pinpointing exact stack-overflow return-address offsets in one run.",
    principle: "In an order-$n$ De Bruijn sequence over alphabet size $k$, every $n$-character window is globally unique (maximum cyclic length $k^n$). Feeding the pattern into a vulnerable buffer and reading the overwritten register value (`EIP`/`RIP`) maps uniquely back to its byte offset.",
    usage: "Generate a cyclic pattern of desired length for overflow testing, then paste the captured crash register bytes (or `0x` hex value) in lookup mode to recover the exact byte offset.",
    tips: [
      "Equivalent to `pwntools` `cyclic` / `cyclic_find`; on little-endian architectures convert the hex register value to little-endian bytes before lookup.",
    ],
  },

  entropy: {
    what: "Shannon Entropy Calculator: quantifies the randomness and compressibility of text or binary data in `bits/symbol`, helping distinguish plaintext, encodings, and encrypted or compressed payloads.",
    principle: "Computes $H = -\\sum_i p_i \\log_2 p_i$ over observed symbol frequencies:\n\n- Near `8.0 bit/byte`: uniformly distributed—typical of modern encryption or compressed archives (`ZIP`/`gzip`).\n- Around `4.0`–`5.5 bit/byte`: natural language prose or printable encodings (`Base64`/`Hex`).\n- Below `3.0 bit/byte`: sparse, repetitive, or small-alphabet encodings.",
    usage: "Paste text or upload a file to measure its Shannon entropy, total length, and unique symbol count.",
    tips: [
      "Sudden jumps to `~7.9 bit/byte` inside a binary dump often mark the exact boundary of an embedded encrypted or compressed payload.",
    ],
  },

  extractHashes: {
    what: "Hex Hash Extractor: scans messy logs, source code, or database dumps with regular expressions to pull out fixed-length hexadecimal hash candidates (`32`–`128` hex digits).",
    principle: "Matches word-bounded contiguous hex strings of standard digest lengths (`32` = MD5/NTLM, `40` = SHA-1, `56` = SHA-224, `64` = SHA-256/SM3, `96` = SHA-384, `128` = SHA-512/Whirlpool), deduplicating them for downstream identification or cracking.",
    usage: "Paste raw logs, configs, or dump text into the main input; outputs every extracted hex digest candidate.",
    tips: [
      "Pair this immediately with `hashTypeIdentify` and `hashDictCrack` during forensics triage.",
    ],
  },

  freqAnalysis: {
    what: "N-Gram Frequency Analysis: counts monogram, bigram, and trigram frequencies in ciphertext and draws an ASCII bar chart—the primary starting point for breaking classical substitution ciphers.",
    principle: "English exhibits a stable statistical fingerprint: `E` (~`12.7%`), `T`, `A`, `O`, `I`, `N` dominate monograms; `TH`, `HE`, `IN` dominate bigrams; `THE`, `AND`, `ING` dominate trigrams. Monoalphabetic substitution preserves these proportions, whereas polyalphabetic ciphers flatten the distribution toward uniform $1/26 \\approx 3.85\\%$.",
    usage: "Paste ciphertext, pick mode (`all` / `mono` / `bi` / `tri`) and `top-N`, then inspect ranked counts, percentages, and ASCII bars.",
    tips: [
      "Cross-check top monograms against frequent bigrams (`TH`/`HE`) before guessing substitutions; samples under `100` letters have high variance.",
      "A flat monogram distribution near `3.8%` strongly points to polyalphabetic encryption (try `icAnalysis` or `vigenereAuto`).",
    ],
  },

  freqDist: {
    what: "Character Frequency Distribution: tallies exact occurrences and percentage shares of every character in the input, sorted from most to least frequent.",
    principle: "Counts all distinct characters over the input string of length $N$ and computes $f_c = \\mathrm{count}(c) / N$. In English text spaces and `e`/`t`/`a`/`o` lead the distribution, making character tallies the first diagnostic step for substitution or encoding identification.",
    usage: "Paste text into the main input to view the descending character frequency table; pair with `subCipherSolver` for automated monoalphabetic cracking.",
    tips: [
      "Inspecting the unique character count immediately narrows down encodings (`2` = binary, `16` = hex, `32` = Base32, `64` = Base64).",
    ],
  },

  getAllCasings: {
    what: "All-Casings Permutation Generator: enumerates every upper/lower-case combination of an alphabetic string for case-insensitive password or `flag` brute-forcing.",
    principle: "For a string containing $n$ alphabetic characters (non-letters stay fixed), takes the Cartesian product of `{upper, lower}` at every letter position, generating $2^n$ strings. Capped at $n \\le 20$ letters ($2^{20} = 1{,}048{,}576$) to keep browser execution responsive.",
    usage: "Enter a word or short token in the main input; outputs all $2^n$ casing variants one per line.",
    tips: [
      "Inputs exceeding `20` letters are blocked to prevent combinatorial explosion; fix known character cases and split longer tokens if needed.",
    ],
  },

  hammingDistance: {
    what: "Bitwise Hamming Distance: compares the `UTF-8` byte sequences of two inputs and counts differing bits, using an explicit `8`-bit-per-byte tail penalty for unequal lengths.",
    principle: "Encodes inputs `A` and `B` as `UTF-8`, XORs overlapping byte positions, and sums set bits via $\\sum \\operatorname{popcount}(a_i \\oplus b_i)$. Each unmatched trailing byte adds `8` differing bits (a tool convention rather than zero-padded comparison).",
    usage: "1. Enter texts in the separate `A` and `B` fields (or upload `UTF-8` files); newlines and empty inputs are preserved.\n2. Run to view total differing bits, both byte lengths, and the normalized ratio.\n3. Legacy newline-split main input remains supported when neither text is multiline.",
    tips: [
      "In repeating-key `XOR` key-length estimation (Cryptopals Set 1 Challenge 6), Cryptopals normalizes by byte block length whereas this page divides by bit length (an `8×` scale factor).",
      "Multi-byte `UTF-8` characters (CJK or emoji) span `3`–`4` bytes rather than `1`.",
    ],
  },

  hillKnownPlain: {
    what: "Hill Cipher Known-Plaintext Attack: recovers the secret $n \\times n$ encryption matrix $K$ directly over $\\mathbb{Z}_{26}$ from matched plaintext-ciphertext pairs.",
    principle: "A Hill cipher of order $n$ encrypts letter-vector blocks via $C \\equiv K P \\pmod{26}$. Assembling $n$ linearly independent plaintext blocks and their corresponding ciphertext blocks into $n \\times n$ matrices $P$ and $C$ recovers the key matrix whenever $\\gcd(\\det P, 26) = 1$:\n\n$$K = C P^{-1} \\bmod 26$$",
    usage: "Supply known plaintext and matching ciphertext (at least $n^2$ letters) and choose block order `n` (e.g., `2` or `3`); outputs key matrix `K` and its modular inverse.",
    tips: [
      "If $P$ is singular modulo `26` ($\\det P$ divisible by `2` or `13`), shift to another set of plaintext-ciphertext blocks and retry.",
      "Watch row-vector ($C = PK$) vs column-vector ($C = KP$) conventions—if the recovered matrix fails, try its transpose.",
    ],
  },

  hnpRecover: {
    what: "Bounded ECDSA Shared-Offset Nonce Recovery (`HNP` Teaching Tool): recovers a small shared unknown offset $x$ and private key $d$ when signatures use nonces $k_i = t_i + x$ with known $t_i$.",
    principle: "Enumerates $0 \\le x < \\mathrm{xBound}$: for each candidate $x$, computes $k_1 = t_1 + x$, solves the first ECDSA equation $s_1 k_1 \\equiv h_1 + r_1 d \\pmod n$ for $d$, and verifies all remaining signature equations $(h_i, r_i, s_i, t_i)$. This is bounded enumeration rather than a general lattice HNP solver.",
    usage: "Provide at least three `h r s t` rows (space-separated) and group order `n` (blank defaults to the `secp256k1` group order, not its field prime). Outputs recovered `x` and candidate private key `d` in `hex`.",
    tips: [
      "Requires all nonces to share the **same** small offset $x$; independent per-signature biases require lattice HNP reduction (`lllAttack` / `babaiCvp`).",
    ],
  },

  icAnalysis: {
    what: "Index of Coincidence (`IC`) Key-Length Analyzer: computes both overall ciphertext `IC` and grouped column `IC` across candidate key lengths `L` to pinpoint Vigenère and polyalphabetic periods.",
    principle: "The index of coincidence $\\mathrm{IC} = \\frac{\\sum f_i(f_i - 1)}{N(N - 1)}$ measures the probability that two random letters match. Slicing ciphertext into $L$ columns yields single-Caesar columns when $L$ divides or equals the true key length, causing average column `IC` to spike toward English (`~0.0667`) instead of random (`~0.0385`).",
    usage: "Paste ciphertext into the main input to view overall `IC` and the per-period average `IC` table. Overall `IC` near `0.066` suggests monoalphabetic substitution; below `0.05` indicates polyalphabetic or random text.",
    tips: [
      "Inspect divisors of any strong peak (a peak at `L=6` often means true key length `3` or `6`), then pass the period to `vigenereAuto`.",
    ],
  },

  kasiskiTest: {
    what: "Kasiski Examination: detects repeated ciphertext $n$-grams and computes the greatest common divisors (`GCD`) of their spacings to estimate polyalphabetic key lengths.",
    principle: "In Vigenère-family ciphers, identical plaintext fragments encrypted under the same key alignment emit identical ciphertext fragments separated by an integer multiple of the key length $L$. Taking the `GCD` across frequent repeat spacings isolates candidate periods.",
    usage: "Paste ciphertext into the main input; outputs repeated `3`–`4` letter fragments, spacing distances, and ranked key-length candidates.",
    tips: [
      "Always cross-check Kasiski candidates against `icAnalysis`—accidental coincidental repeats can introduce spurious factors.",
    ],
  },

  lfsrRecover: {
    what: "LFSR Sequence Recovery (Berlekamp–Massey): recovers the minimal feedback polynomial, stage length $L$, tap positions, and initial state from a `0`/`1` bitstream over $\\mathrm{GF}(2)$, with optional forward prediction.",
    principle: "An $L$-stage LFSR with connection polynomial $c(x) = 1 + c_1 x + \\cdots + c_L x^L$ satisfies $s_n = \\bigoplus_{i=1}^{L} c_i s_{n-i}$. Berlekamp–Massey tracks the per-bit discrepancy $d = s_n \\oplus \\bigoplus_i c_i s_{n-i}$, updating $c(x)$ from a saved backup polynomial whenever $d = 1$ and raising $L$ only when necessary. If $L \\approx N/2$, the stream is likely not a pure linear LFSR.",
    usage: "Enter a `0`/`1` bitstream (spaces, newlines, and commas ignored). `analyze` prints `L`, feedback polynomial, taps, initial state, and reproduction check; `predict` extrapolates `predictN` additional bits.",
    tips: [
      "At least $2L$ consecutive output bits are required to uniquely determine an $L$-stage LFSR.",
      "A failed reproduction check indicates nonlinear filtering or irregular clocking rather than a plain LFSR.",
    ],
  },

  playfairCrack: {
    what: "Playfair Automated Simulated-Annealing Solver: automatically searches for the `5×5` key square and decrypts Playfair ciphertext without knowing the keyword.",
    principle: "Treats the `25`-letter Playfair key square as an optimization state scored by English quadgram log-probabilities. Iterative moves (letter swaps, row/column swaps, reversals, transposes) are accepted via simulated annealing to escape local maxima and converge on the true key square.",
    usage: "Paste Playfair ciphertext (longer samples converge far more reliably); outputs the recovered `5×5` grid and decrypted plaintext.",
    tips: [
      "Short ciphertexts may settle in local optima—re-run a few times to compare scores.",
      "Recovered plaintext retains Playfair `I/J` merging and inserted filler `X` letters.",
    ],
  },

  shaLengthExtend: {
    what: "SHA-1 / SHA-256 Length Extension Attack: exploits the Merkle–Damgård structure to forge $H(\\mathrm{secret} \\parallel \\mathrm{msg} \\parallel \\mathrm{pad} \\parallel \\mathrm{append})$ given only $H(\\mathrm{secret} \\parallel \\mathrm{msg})$ and the original length, without knowing `secret`.",
    principle: "Merkle–Damgård hashes expose their full internal chaining state as the final digest. Initializing the compression function with the known digest and continuing with `append` plus victim-view padding matching the extended length reproduces $H(\\mathrm{secret} \\parallel \\mathrm{msg} \\parallel \\mathrm{pad}(\\mathrm{origLen}) \\parallel \\mathrm{append})$ identically.",
    usage: "Select `SHA-256` or `SHA-1` and enter `origHash origByteLen appendText` (space-separated) to compute the forged digest and required padding payload.",
    tips: [
      "Requires knowing (or guessing/iterating) the total byte length of `secret || msg`. For MD5 use `hashLengthExtension`.",
      "Defend against length extension by using `HMAC`, `SHA-3`, or `BLAKE2/3` rather than `H(secret || msg)`.",
    ],
  },

  spiralMatrix: {
    what: "Spiral Matrix Reader & Writer: extracts hidden text arranged in a clockwise or counterclockwise spiral inside an $N \\times M$ character grid, or writes plaintext into a spiral matrix.",
    principle: "Generates exact spiral traversal coordinates over a `rows × cols` matrix—clockwise starting top-left (`right → down → left → up`) or counterclockwise (`down → right → up → left`), shrinking inward layer by layer.",
    usage: "`decode` accepts a multi-line grid (or a single string with explicit column width `cols`) and direction (`clockwise`/`counterclockwise`); `encode` packs plaintext into a spiral (`cols=0` picks an approximately square matrix).",
    tips: [
      "Traversal starts at the top-left cell (standard CTF convention); if output looks scrambled, toggle direction or check `cols`.",
    ],
  },

  subCipherSolver: {
    what: "Automated Monoalphabetic Substitution Solver: breaks arbitrary `26`-letter substitution ciphers without a key using iterated hill climbing and English quadgram scoring.",
    principle: "Optimizes the ciphertext-to-plaintext permutation by scoring candidate plaintexts with English quadgram log-likelihoods, repeatedly proposing two-letter swaps and applying random restarts to escape local optima.",
    usage: "Paste ciphertext (longer inputs yield higher accuracy); optionally pin confirmed letters via the `Known mapping` parameter (e.g., `XH=TH` fixes `X→T, H→H`). Outputs recovered alphabet and plaintext.",
    tips: [
      "Ciphertexts under `100` letters may need several runs or a few pinned crib mappings to lock onto the exact solution.",
    ],
  },

  truncLcgRecover: {
    what: "Truncated LCG Seed Recovery: recovers the full internal state and initial seed of a `32`-bit LCG $x_{n+1} = (a x_n + c) \\bmod 2^{32}$ when only the top $k$ bits of consecutive outputs are observed.",
    principle: "Reconstructs candidate full states as $x_1 = (h_1 \\ll (32 - k)) \\mid \\mathrm{low}$ across all $2^{32-k}$ unknown low-bit values, stepping forward to match subsequent truncated outputs. Upon matching, backtracks one step using the modular inverse:\n\n$$x_0 = (x_1 - c) \\cdot a^{-1} \\bmod 2^{32}$$\n\nPractical in-browser when unknown low bits $\\le 24$.",
    usage: "Enter space-separated consecutive truncated outputs; configure `a`, `c` (default Numerical Recipes `1664525` / `1013904223`), and known top bit count `k` (default `24`). Outputs matching candidate seeds.",
    tips: [
      "Multiplier `a` must be odd so $a^{-1} \\bmod 2^{32}$ exists for backtracking; supply extra outputs to eliminate false-positive candidates.",
    ],
  },

  vigenereAuto: {
    what: "Fully Automated Vigenère Cracker: recovers key length, keyword, and plaintext from English Vigenère ciphertext in one click without prior key knowledge.",
    principle: "Executes a three-stage statistical pipeline:\n\n1. Estimates candidate key lengths $L$ via `IC` and Kasiski spacing.\n2. Splits ciphertext into $L$ cosets and solves each Caesar shift by minimizing English $\\chi^2$ score.\n3. Assembles the keyword and decrypts the full ciphertext.",
    usage: "Paste sufficiently long English Vigenère ciphertext; outputs estimated key length, recovered key, and plaintext.",
    tips: [
      "If half the text looks readable and half looks garbled, the estimated period may be a divisor or multiple of the true key length—re-check `icAnalysis` and override `L`.",
    ],
  },

  wordFreq: {
    what: "Word Frequency Counter: tokenizes text on whitespace and punctuation and ranks every distinct word by occurrence count.",
    principle: "Splits input text into word tokens and tallies counts in descending order. Common English function words (`the`, `of`, `and`) confirm plaintext language, while anomalous high-frequency tokens often expose keys, delimiters, or hidden markers.",
    usage: "Paste text into the main input to view the descending word-frequency ranking.",
    tips: [
      "Use `freqDist` or `freqAnalysis` when spaces have been stripped and character-level statistics are needed instead.",
    ],
  },

  xorNumberAdd: {
    what: "Position-Incrementing XOR Brute-Forcer: transforms each character at 0-based index $k$ via $\\mathrm{ord}(c_k) \\oplus (k + i)$ across all candidate base offsets $i \\in [0, N]$.",
    principle: "Sweeps $i = 0, 1, \\dots, N$ (default `256`) and evaluates $c'_k = \\mathrm{ord}(c_k) \\oplus (k + i)$ per character. Captures the classic reverse-engineering pattern where a loop XORs bytes against a rolling counter (`key + idx`) rather than a fixed byte.",
    usage: "Paste the ciphertext string and set upper bound `number` (default `256`) to inspect every `i: candidate` line.",
    tips: [
      "If single-byte XOR yields text that degrades progressively with position, try `xorNumberAdd`.",
      "Note that `(k + i)` is applied directly with JavaScript bitwise `^` without an explicit $\\bmod 256$ mask.",
    ],
  },

  xorshiftRecover: {
    what: "xorshift PRNG State Recovery: reconstructs the internal state of Marsaglia `xorshift32`, `xorshift64`, or `xorshift128` generators from observed outputs and predicts future values.",
    principle: "George Marsaglia's `xorshift` generators (2003) consist solely of invertible shift-XOR operations:\n\n- `xorshift32`: $x \\leftarrow x \\oplus (x \\ll 13)$, $x \\leftarrow x \\oplus (x \\gg 17)$, $x \\leftarrow x \\oplus (x \\ll 5)$.\n- `xorshift64`: $x \\leftarrow x \\oplus (x \\ll 13)$, $x \\leftarrow x \\oplus (x \\gg 7)$, $x \\leftarrow x \\oplus (x \\ll 17)$.\n- `xorshift128` (`[x, y, z, w]`): $t = x \\oplus (x \\ll 11)$, shift $(x, y, z) \\leftarrow (y, z, w)$, $w = (w \\oplus (w \\gg 19)) \\oplus (t \\oplus (t \\gg 8))$.\n\nEvery `x ^= x << k` or `x ^= x >> k` step is bijective and directly invertible bit-segment by bit-segment; for `xorshift128`, any `4` consecutive outputs directly constitute the full `4`-word state.",
    usage: "Enter observed outputs separated by spaces/commas/semicolons, choose `variant` (`xorshift32`/`64`/`128`), `radix` (`dec`/`hex`), and prediction `count` (default `5`, max `1000`).",
    tips: [
      "`xorshift32`/`64` need only `1` output (extra outputs verify consistency); `xorshift128` requires `4` consecutive outputs.",
    ],
  },

  deflateRawCodec: {
    what: "Raw DEFLATE Compress / Decompress: handles headerless `DEFLATE` streams (`RFC 1951`) lacking `zlib` or `gzip` headers, as stored inside `ZIP` entries and custom binary containers.",
    principle: "DEFLATE combines `LZ77` sliding-window back-references with static or dynamic Huffman coding. Raw deflate omits both the `2`-byte `zlib` header (`0x78 ...`) and the `10`-byte `gzip` header (`0x1F 0x8B ...`) plus trailer checksum.",
    usage: "Select `decode` to inflate a bare DEFLATE byte stream (hex/Base64/file) or `encode` to produce a headerless DEFLATE stream.",
    tips: [
      "If binary data looks compressed (high entropy) but lacks `1F 8B` (`gzip`) and `78 9C` (`zlib`) headers, test raw DEFLATE.",
    ],
  },

  sevenZipExtract: {
    what: "7z Archive Extractor (`WASM`): extracts `.7z` archives (LZMA/LZMA2, including AES-256 password-protected archives) completely offline in the browser via `7z-wasm`.",
    principle: "Executes native 7-Zip extraction logic compiled to WebAssembly (`7zz.js` + `7zz.wasm`) directly inside the local browser memory space with zero server upload.",
    usage: "Drop a `.7z` archive into the input (fill `password` if encrypted) and run to list and download all extracted files locally.",
    tips: [
      "CTF misc attachments often rename `.7z` files (magic `37 7A BC AF 27 1C`) with fake extensions—check file headers before giving up.",
    ],
  },

  eccPointCompress: {
    what: "SEC 1 v2.0 Elliptic Curve Point Compression & Decompression: converts bidirectionally between compressed (`02/03||x`) and uncompressed (`04||x||y`) points across `sm2p256v1`, NIST `P-192`/`224`/`256`/`384`/`521`, `secp256k1`, and Brainpool curves.",
    principle: "On a prime-field Weierstrass curve $E(\\mathbb{F}_p): y^2 \\equiv x^3 + ax + b \\pmod p$, each valid $x$ yields two opposite $y$-coordinates ($y$ and $p - y$) of opposite parity. Storing $x$ with parity byte `0x02` (even $y$) or `0x03` (odd $y$) halves point size.\n\nCompression checks $0 \\le x, y < p$, the curve equation, and $[n]P = \\mathcal{O}$. Decompression supports both the $p \\equiv 3 \\pmod 4$ fast path and general **Tonelli–Shanks** modular square roots (required for NIST `P-224` where $p \\equiv 1 \\pmod 4$), rejecting any $x$ whose cubic right-hand side is a quadratic non-residue modulo $p$.",
    usage: "Pick `curve`: `encode` accepts `04||x||y`, raw `x||y`, or `x,y` and outputs `02/03||x`; `decode` expands `02/03||x` to `04||x||y`. Default `outputFormat=\"hex\"` emits canonical hex (`report`/`json` show full coordinates).",
    tips: [
      "NIST `P-521` coordinates span `66` bytes ($\\lceil 521 / 8 \\rceil$), giving `67`-byte compressed and `133`-byte uncompressed points.",
      "Decompression strictly rejects non-quadratic-residue $x$ values modulo $p$, blocking invalid-curve point injection.",
    ],
  },

  ecdsaSigConvert: {
    what: "ECDSA Signature Format Converter: converts signature pairs $(r, s)$ between `r;s` text, ASN.1 `DER`, and fixed-width `Base64url`; Brainpool options set integer byte widths only (not new JOSE algorithm IDs).",
    principle: "Represents the same integer pair $(r, s)$ as `r;s`, ASN.1 `SEQUENCE { INTEGER r, INTEGER s }`, or `Base64url` of $\\mathrm{I2OSP}(r, L) \\parallel \\mathrm{I2OSP}(s, L)$ where $L = \\lceil \\mathrm{bitlen}(n) / 8 \\rceil$. Performs encoding conversion only and does not verify signatures.",
    usage: "Select `from`, `to`, and `curve` (Brainpool curves use `20`/`24`/`28`/`32`/`40`/`48`/`64`-byte widths). The legacy `jose` token denotes fixed-width `Base64url` encoding without claiming JWA/JWK Brainpool registration.",
    tips: [
      "A leading `0x00` in DER marks a positive `INTEGER` when its MSB is `1`—it is not message padding.",
      "Fixed-width $r \\parallel s$ differs from Ethereum recovery format $r \\parallel s \\parallel v$.",
    ],
  },

  hexToOid: {
    what: "Hex to ASN.1 OID Decoder: converts raw `OBJECT IDENTIFIER` content bytes (excluding the `0x06` tag and length bytes) into dotted-decimal notation such as `1.2.840.113549`.",
    principle: "Per ITU-T X.690 §8.19, the first two arcs pack into $40X + Y$ ($X \\in \\{0, 1, 2\\}$) while later arcs encode individually as `base-128` varints (high bit `1` indicates continuation). Decoding splits the first varint $n$ as $0.n$ ($n < 40$), $1.(n - 40)$ ($40 \\le n < 80$), or $2.(n - 80)$ ($n \\ge 80$).",
    usage: "Paste hex content bytes (spaces, colons, commas, dashes, and `0x` accepted) without the leading `06 <len>` TLV header. Outputs dotted-decimal OID.",
    tips: [
      "Strip the leading `06` tag and length byte from ASN.1 dumps like `06 0d 2a 86 48 ...` before pasting.",
      "Uses `BigInt` accumulation so subidentifiers exceeding $2^{53}$ never lose precision; round-trip check with `oidToHex`.",
    ],
  },

  hexToPem: {
    what: "DER / Hex / Base64 to PEM Encoder: wraps raw binary DER bytes, hex text, or Base64 text inside a standard RFC 7468 labeled `PEM` enclosure with `64`-character lines.",
    principle: "Follows RFC 7468 §2: Base64-encodes the payload using the RFC 4648 standard alphabet with `=` padding, wraps lines at `64` characters, and frames them with `-----BEGIN <LABEL>-----` / `-----END <LABEL>-----`. DER inspection is advisory—any non-empty byte sequence can be wrapped.",
    usage: "Upload a `.der` file or paste hex/Base64 text (`auto` prefers even-length all-hex strings; choose `Base64` explicitly for ambiguous text) and select the matching `PEM` label.",
    tips: [
      "A wrong label (e.g., `RSA PRIVATE KEY` vs `PRIVATE KEY`) causes OpenSSL and parsers to reject an otherwise valid DER payload.",
    ],
  },

  hpkeOpen: {
    what: "HPKE Decryption (`Base` mode, RFC 9180 `Open`): re-derives `shared_secret` from the sender's ephemeral `enc` and recipient private key `skR`, replays `KeySchedule`, and authenticates/decrypts via `ChaCha20-Poly1305`.",
    principle: "Implements suite `DHKEM(X25519) + HKDF-SHA256 + ChaCha20-Poly1305`:\n\n1. **Decap (§4.1)**: Computes $\\mathrm{dh} = \\mathrm{X25519}(\\mathrm{sk}_R, \\mathrm{enc})$ and $\\mathrm{kem\\_context} = \\mathrm{enc} \\parallel \\mathrm{pk}_R$, then derives `shared_secret` via `LabeledExtract(\"eae_prk\")` and `LabeledExpand(\"shared_secret\")`.\n2. **KeySchedule & AEAD**: Replays `mode=0` with `info` to derive `(key, base_nonce)` and decrypts `ct` under `aad`.\n3. **Uniform Error**: Any mismatch in key, `enc`, `info`, `aad`, ciphertext, or tag emits one generic decryption failure, denying oracle leakage.",
    usage: "Supply `enc` (`32 B hex`), `ct` (`hex` including the trailing `16`-byte tag), recipient `skR` (`32 B hex`), and matching `info`/`aad` (may be empty). Outputs plaintext in both `hex` and `UTF-8`.",
    tips: [
      "Covers single-packet `seq=0` decryption; in multi-packet streams only the first ciphertext uses `base_nonce` directly while subsequent packets XOR an incrementing sequence number.",
      "If both `skE` and `skR` are given in a challenge, fix `skE` in the encrypt op to pinpoint which parameter disagrees.",
    ],
  },

  knapsack: {
    what: "Merkle–Hellman Knapsack Cryptosystem (1978): historic trapdoor public-key cipher built on superincreasing sequences, famously broken by Shamir (1984) and LLL lattice reduction.",
    principle: "Private key comprises a superincreasing vector $w = (w_1, \\dots, w_n)$ ($w_i > \\sum_{j < i} w_j$), modulus $q > \\sum w_i$, and coprime multiplier $r$ ($\\gcd(r, q) = 1$). Public key is $\\beta_i = (w_i r) \\bmod q$.\n\n- **Encrypt**: Sums $c = \\sum m_i \\beta_i$ per $n$-bit block.\n- **Decrypt**: Computes $c' = (c r^{-1}) \\bmod q = \\sum m_i w_i < q$ and greedily subtracts from $w_n$ down to $w_1$ to recover every bit.\n- **Weakness**: Whenever density $d = n / \\log_2(\\max \\beta_i) < 0.9408$, `lllAttack` breaks it without the private key.",
    usage: "Pick key source (`demo`, `gen` with size `n`, or `manual` `w`/`q`/`r`/`β`). `encode` outputs comma-separated decimal blocks; `decode` uses `w`/`q`/`r` to recover plaintext.",
    tips: [
      "A nonzero remainder after greedy subtraction means the ciphertext and private trapdoor `(w, q, r)` do not match.",
    ],
  },

  kzgCommit: {
    what: "EIP-4844 Blob KZG Commitment & Versioned Hash: computes the constant `48`-byte KZG commitment and `32`-byte `blob_versioned_hash` (`0x01 || SHA-256(C)[1..31]`) for a `131072`-byte blob, with optional self-verified opening proof.",
    principle: "- **Bit-Reversed Evaluation Order**: Each of the `4096` `32`-byte chunks represents $f(\\omega_i)$ in `12`-bit bit-reversal order (`brp`, matching `c-kzg`); natural ordering yields an invalid commitment.\n- **Lagrange MSM**: Computes $C = \\sum_{i=0}^{4095} f(\\omega_i) \\cdot [L_i(\\tau)]G_1$ directly in Lagrange form via Pippenger bucket acceleration (`~0.3`–`0.5 s`).\n- **Versioned Hash**: $\\mathrm{vh} = \\mathtt{0x01} \\parallel \\mathrm{SHA256}(C)[1..31]$.\n- **Optional Proof**: Derives $z$ via Fiat–Shamir, computes $y = f(z)$ via barycentric interpolation and quotient $q(\\omega_i) = (f(\\omega_i) - y)(\\omega_i - z)^{-1} \\in \\mathbb{F}_r$ (with L'Hôpital handling when $z = \\omega_k$), outputting $\\pi$ byte-identical to `c-kzg`.",
    usage: "Paste `131072`-byte blob `hex` (`262144` hex chars, `0x`/whitespace allowed); every `32`-byte chunk must be strictly `< r`. Tick proof generation to append `proof`/`z`/`y` and auto-verify.",
    tips: [
      "The versioned hash hashes the `48`-byte commitment `C`, never the raw `131072`-byte blob; cross-verify generated proofs in `kzgVerify` (`blob` mode).",
    ],
  },

  kzgVerify: {
    what: "KZG Polynomial Commitment Opening Verification (EIP-4844): checks in $O(1)$ pairing time whether commitment $C$ (`48 B`) opens to $y$ at $z$ with proof $\\pi$ (`48 B`) over `BLS12-381`.",
    principle: "Given commitment $C = [f(s)]G_1$ and quotient proof $\\pi = [q(s)]G_1$ where $q(X) = (f(X) - y) / (X - z)$, the verifier checks one bilinear pairing identity using mainnet trusted-setup $G_2$ constants:\n\n$$e(C - [y]G_1,\\, [1]_2) = e(\\pi,\\, [s]_2 - [z]_2)$$\n\n- **Point at Infinity**: For constant/zero polynomials, $\\pi = \\mathcal{O}$ (`0xc000...00`) yields $G_T$ identity `1` and legitimately passes.\n- **Commitment Comparison**: **Pedersen** ($rH + \\sum m_i G_i$) is perfectly hiding and additively homomorphic without constant-size opening; **Feldman** ($([a_0]G, \\dots, [a_d]G)$, or $g^{a_j}$ multiplicatively) scales linearly in $O(d)$; **KZG** achieves constant `48 B` commitments and $O(1)$ arbitrary-point openings at the cost of a trusted setup.",
    usage: "Choose **Manual Quadruple** (`commitment`, `z`, `y`, `proof` hex; $z, y < r$) or **Blob Sidecar** (paste `262144`-char blob `hex` + `commitment` + `proof`, deriving `z`/`y` via Fiat–Shamir domain `FSBLOBVERIFY_V1_` modulo $r$). Outputs `PASS`/`FAIL`.",
    tips: [
      "Do not confuse with `BLS` signatures: both use `BLS12-381`, but KZG commitments/proofs are `48 B` `G1` points whereas BLS signatures are `96 B` `G2` points.",
      "Values $z, y \\ge r$ are rejected explicitly rather than reduced silently.",
    ],
  },

  pemToHex: {
    what: "PEM to Raw DER / Hex Extractor: strips RFC 7468 armor headers and extracts the underlying binary payload bytes as `DER` download, `hex`, or `hexdump`.",
    principle: "Removes whitespace and colon-prefixed legacy headers, skips optional `EC PARAMETERS` blocks, and decodes the first remaining Base64 body (tolerating unpadded and URL-safe Base64 inputs). Does not validate internal ASN.1 structure.",
    usage: "Paste `PEM` text or upload a `UTF-8` PEM file; pass the resulting raw `.der` file bytes unchanged to `hexToPem` or OpenSSL tools.",
    tips: [
      "The PEM label is preserved in the report and filename only—it is not encoded inside raw DER bytes.",
    ],
  },

  pgpSign: {
    what: "OpenPGP Sign (`RFC 4880`): creates ASCII-armored `clear` (readable signed message) or `detached` (`.sig` signature-only) OpenPGP digital signatures.",
    principle: "In `clear` mode (`-----BEGIN PGP SIGNED MESSAGE-----`), plaintext remains readable under a `Hash:` header followed by a `PGP SIGNATURE` block. In `detached` mode (`-----BEGIN PGP SIGNATURE-----`), only the cryptographic signature packet is emitted (defaulting to `SHA-512` via `openpgp.js`).",
    usage: "Enter the message in the main input, paste your armored private key in `privKey` (plus `passphrase` if encrypted), select `mode` (`clear` or `detached`), and run.",
    tips: [
      "Signing guarantees authenticity and integrity, not confidentiality—`clear` mode leaves plaintext visible.",
      "To verify a detached signature in `pgpVerify`, supply the original message in the main input and the detached block in `signedOrSig`.",
    ],
  },

  rabin: {
    what: "Rabin Cryptosystem (1979): public-key encryption provably as hard as integer factorization; encryption is a single modular square $c = m^2 \\bmod n$, while decryption yields four candidate roots disambiguated via a magic suffix.",
    principle: "Choose Blum primes $p \\equiv q \\equiv 3 \\pmod 4$ and set $n = p q$. Encryption computes $c = m^2 \\bmod n$. Decryption computes modular square roots $m_p = c^{(p+1)/4} \\bmod p$ and $m_q = c^{(q+1)/4} \\bmod q$ and combines them via CRT into four roots $\\{\\pm m_1, \\pm m_2\\} \\pmod n$. In `text` mode, `0xAB 0xCD` is appended before encryption so decryption uniquely selects the valid plaintext root.",
    usage: "Select `text` (auto `0xAB 0xCD` disambiguation) or `int` (raw integer, lists candidate roots); set primes `p`, `q` (defaults are Mersenne Blum primes $2^{31} - 1$ and $2^{61} - 1$). `encode` encrypts, `decode` decrypts.",
    tips: [
      "Four candidate roots are inherent to quadratic residues modulo a composite—in CTFs with `c = m^2 mod n` and given `p, q`, check all four roots for readable ASCII.",
    ],
  },

  rsa: {
    what: "Textbook RSA Modular Exponentiation: computes raw unpadded encryption $c = m^e \\bmod n$ and decryption $m = c^d \\bmod n$ directly on arbitrary-precision integers.",
    principle: "With primes $p, q$, modulus $n = p q$, totient $\\varphi(n) = (p - 1)(q - 1)$, and $d = e^{-1} \\bmod \\varphi(n)$, computes pure `BigInt` modular exponentiation without PKCS padding. Real-world deployments require `OAEP` (encryption) or `PSS` (signatures).",
    usage: "`encode`: enter decimal plaintext `m` with `n` and `e`. `decode`: enter decimal ciphertext `c` with `n` and `d`.",
    tips: [
      "For weak parameters use `rsaSmallE`, `rsaWiener`, `rsaFermat`, or `rsaPollard`; for padded payloads use `rsaOaepEnc`/`rsaOaepDec` or `rsaSign`/`rsaVerify`.",
      "Deployment warning: exposing a raw unpadded RSA decryption/signing oracle enables offline attacks (such as `eNFS`) without factoring `n`—always enforce `OAEP`/`PSS` in production.",
    ],
  },

  rsaEgcd: {
    what: "Extended Euclidean Algorithm (`extgcd`): computes $\\gcd(a, b)$ together with Bézout integers $(x, y)$ satisfying $a x + b y = \\gcd(a, b)$.",
    principle: "Back-substitutes division quotients along the Euclidean remainder chain to express the greatest common divisor as a linear combination of $a$ and $b$. Whenever $\\gcd(a, b) = 1$, $x \\bmod b$ gives the modular multiplicative inverse of $a$ modulo $b$.",
    usage: "Enter decimal big integers `a` and `b`; outputs `gcd`, `x`, and `y`.",
    tips: [
      "Used directly in RSA common-modulus attacks to solve $a e_1 + b e_2 = 1$ before computing $c_1^a c_2^b \\bmod n$.",
    ],
  },

  rsaModinv: {
    what: "Modular Multiplicative Inverse: finds the unique integer $x \\in [0, m - 1]$ satisfying $a x \\equiv 1 \\pmod m$, essential for deriving RSA private keys $d$ and solving linear congruences.",
    principle: "The inverse exists if and only if $\\gcd(a, m) = 1$. Uses the extended Euclidean algorithm to solve $a x + m y = 1$ and reduces $x$ into $[0, m - 1]$. Taking the inverse twice is an involution (`inv(inv(a)) == a`).",
    usage: "Enter decimal big integers `a` and `m`; `encode` and `decode` are mutual inverses.",
    tips: [
      "Computing RSA private key `d` is simply finding $e^{-1} \\bmod \\varphi(n)$; if no inverse exists, $\\gcd(a, m) > 1$ (which may itself reveal a factor of $m$).",
    ],
  },

  rsaModpow: {
    what: "Big-Integer Fast Modular Exponentiation: efficiently evaluates $\\mathrm{base}^{\\mathrm{exp}} \\bmod m$ for cryptographic-sized exponents via binary square-and-multiply.",
    principle: "Scans the binary bits of `exp`, squaring the accumulator modulo `m` at every bit and multiplying by `base` whenever a bit is `1`. Runs in $O(\\log \\mathrm{exp})$ modular multiplications while keeping every intermediate value strictly below `m`.",
    usage: "Fill `base`, `exp`, and `mod` (decimal big integers) to compute $\\mathrm{base}^{\\mathrm{exp}} \\bmod m$.",
    tips: [
      "Once `p, q, e` are known, run `rsaParams` to obtain `d`, then plug `(c, d, n)` here to recover plaintext `m`.",
    ],
  },

  rsaOaepDec: {
    what: "RSA-OAEP Decryption (`RFC 8017 §7.1.2`): performs private-key modular exponentiation to recover `EM`, reverses `EME-OAEP` `MGF1` masking, verifies `lHash` and the `0x01` separator, and recovers plaintext.",
    principle: "1. **RSADP**: Computes $\\mathrm{EM} = C^d \\bmod n$ zero-padded to modulus width $k$ bytes.\n2. **EME-OAEP Decode**: Recovers $\\mathrm{seed} = \\mathrm{maskedSeed} \\oplus \\mathrm{MGF1}(\\mathrm{maskedDB})$ and $\\mathrm{DB} = \\mathrm{maskedDB} \\oplus \\mathrm{MGF1}(\\mathrm{seed})$, verifying leading `0x00`, empty-label digest `lHash`, zero padding, and `0x01` delimiter before `M`.\n3. **Uniform Error**: All padding/label/leading-byte failures emit a single generic error per RFC 8017 & Manger (2001) to prevent byte-by-byte oracle attacks.",
    usage: "Paste fixed-width `k`-byte ciphertext `hex`, provide private key as `PEM` (`PKCS#8`/`PKCS#1`) or decimal `(n, e, d)`, and select matching hash (`SHA-1`/`SHA-256`). Outputs both `hex` and `UTF-8` plaintext views.",
    tips: [
      "If decryption fails, verify: hash algorithm (`SHA-1` vs `SHA-256`) → untruncated `hex` width → matching key pair → whether ciphertext actually uses `PKCS#1 v1.5` instead of `OAEP`.",
    ],
  },

  rsaParams: {
    what: "RSA Key Parameter Calculator: derives modulus $n$, Euler totient $\\varphi(n)$, private exponent $d$, and CRT acceleration components `dp`, `dq`, `qinv` from primes `p`, `q` and public exponent `e`.",
    principle: "Computes the complete RSA private parameter set directly from $(p, q, e)$:\n\n$$n = p q, \\quad \\varphi(n) = (p - 1)(q - 1), \\quad d = e^{-1} \\bmod \\varphi(n)$$\n$$d_p = d \\bmod (p - 1), \\quad d_q = d \\bmod (q - 1), \\quad q_{\\mathrm{inv}} = q^{-1} \\bmod p$$",
    usage: "Enter `p` and `q` (newline- or comma-separated) and `e` (commonly `65537`); outputs all derived parameters.",
    tips: [
      "Requires $\\gcd(e, \\varphi(n)) = 1$; once `d` is computed, jump straight to `rsaModpow` to decrypt ciphertext `c`.",
    ],
  },

  // ===== Batch 2: asym / audio / base / block =====
  rsaSign: {
    what: "RSA Digital Signatures (`RFC 8017`): signs messages using either `RSASSA-PKCS#1 v1.5` (deterministic) or `RSASSA-PSS` (randomized salted), accepting decimal `(n, d)` or `PKCS#1`/`PKCS#8 PEM` private keys.",
    principle: "- **PKCS#1 v1.5**: Wraps the hash inside ASN.1 `DigestInfo`, constructs `EM = 00 01 FF...FF 00 DigestInfo`, and computes deterministic $s = \\mathrm{EM}^d \\bmod n$.\n- **PSS**: Mixes a random salt (default `sLen = hLen`, configurable `0`/`16`/`20`/`32`/`max`) via `MGF1` into `EM` ending in `0xBC`, then computes $s = \\mathrm{EM}^d \\bmod n$.",
    usage: "Enter the message, select key input form (`decimal`, `PKCS#1 PEM`, or `PKCS#8 PEM`), signature scheme, hash, and salt length. Outputs signature `hex`, decimal, and full `EM` block.",
    tips: [
      "`512`-bit moduli cannot fit `SHA-256` PSS with full salt (`emLen < hLen + sLen + 2`)—use a larger modulus or shorter salt.",
      "Standard padded `v1.5`/`PSS` signing avoids the raw-oracle `eNFS` forgery risk; never expose raw unpadded RSA signing interfaces.",
    ],
  },

  sigVerify: {
    what: "Unified Signature Verification Router: auto-detects `JWT/JWS`, `OpenPGP`, `OpenSSH SSHSIG`, `X.509` chains, or `CMS/PKCS#7 SignedData`, dispatches to the matching verifier, and reports a normalized verdict.",
    principle: "**Dispatch order**: `JWT/JWS` (`3` base64url segments; `5`-segment JWE rejected) → `PGP` armor → `SSHSIG` armor/binary → `X.509` PEM/DER → `CMS/PKCS#7` DER.\n\nRoutes strictly to `jwtVerify`, `pgpVerify`, `x509Verify`, `cmsVerify`, or `sshsigVerify` without reimplementing crypto. Missing key/content/anchor yields `UNVERIFIED`—a valid signature without a trust anchor is never misreported as trusted.",
    usage: "Paste the token, signature, certificate chain, or CMS structure into the main input and supply protocol-specific parameters (`key`/`secret`, detached `content`, `anchor`, or `namespace`). Outputs a unified header plus the sub-verifier's full report.",
    tips: [
      "Detached `PGP`/`CMS` data and the `SSHSIG` message go in the `content` parameter; `SSHSIG` `namespace` defaults to `file`.",
      "Without an explicit `X.509` trust anchor, a valid chain honestly reports `UNVERIFIED`/`UNTRUSTED`.",
    ],
  },

  sm2KeyGen: {
    what: "SM2 Elliptic Curve Key Pair Generator (`sm2p256v1`, GB/T 32918.5-2017): generates a `256`-bit private scalar $d \\in [1, n - 2]$ and public point $P = [d]G$ usable for both signing and encryption.",
    principle: "Unlike generic curves (`[1, n - 1]`), SM2 signing computes $(1 + d)^{-1} \\bmod n$, which has no inverse at $d = n - 1$; hence GB/T 32918.2 restricts signing private keys to $d \\in [1, n - 2]$ (and $d \\neq 0$ avoids the point at infinity). Outputs raw coordinates plus `04||x||y` uncompressed and `02/03||x` compressed encodings.",
    usage: "No main input required; click run to generate `d` (`64 hex`), `(X, Y)`, and downloadable hex key files.",
    tips: [
      "Uses the system CSPRNG by default; never reuse a signing nonce `k` across two SM2 signatures.",
    ],
  },

  sm2Sign: {
    what: "SM2 Digital Signature (`GB/T 32918.2-2016`): signs a message with private key $d \\in [1, n - 2]$, binding signer identity `ID_A` and public key via pre-computed digest $Z_A$.",
    principle: "Computes $Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel ID_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A)$ and $e = \\mathrm{SM3}(Z_A \\parallel M)$, where $\\mathrm{ENTL}_A$ is the `16`-bit big-endian bit length of `UTF-8`-encoded `ID_A` (max `8191` bytes). Produces raw `64`-byte signature $r \\parallel s$ (not ASN.1 DER).",
    usage: "Enter the message and private scalar `d` (`64 hex`); `ID_A` defaults to `1234567812345678`. Public coordinates `(X, Y)` are derived automatically from `d` if omitted (both paths always include `Z_A`).",
    tips: [
      "Omitting `(X, Y)` does **not** switch to raw-message signing; `Z_A` is always computed per standard.",
      "Reusing or leaking signing nonce `k` immediately exposes private key `d` (`sm2NonceRecover` / `sm2LeakedK`).",
    ],
  },

  sm2ZeCalc: {
    what: "SM2 Pre-Computed User Hash & Digest Calculator (`GB/T 32918.2-2016`): computes $Z_A$ and final message digest $e = \\mathrm{SM3}(Z_A \\parallel M)$ from any supported SM2 public key or X.509 certificate.",
    principle: "Binds curve parameters $(a, b, x_G, y_G)$, signer coordinates $(x_A, y_A)$, and user identifier $ID_A$ (prefixed by `16`-bit big-endian bit length $\\mathrm{ENTL}_A$, max `8191` bytes) into $Z_A$, then evaluates $e = \\mathrm{SM3}(Z_A \\parallel M)$ to isolate signature domains across identities.",
    usage: "Pass `pubkey` as `04||x||y`, compressed `02/03||x`, raw `64`-byte `x||y`, `Base64`, `SPKI PEM`, or `X.509 PEM/DER`; set `userId` (default `1234567812345678`, optional `hex`) and main message `M`. Outputs `Z_A` and `e` in hex/Base64.",
    tips: [
      "An empty `userId` (`\"\"`) sets `ENTL_A = 0x0000` and still hashes curve parameters and public coordinates into `Z_A`.",
      "Most OpenSSL/gateway SM2 verification mismatches come from differing `ID_A` defaults (`1234567812345678` vs `\"\"`)—align `Z_A` and `e` here first.",
    ],
  },

  sshKeyParse: {
    what: "OpenSSH Private Key Parser (`openssh-key-v1`): parses encrypted or unencrypted `-----BEGIN OPENSSH PRIVATE KEY-----` files (`ssh-ed25519`, `ssh-rsa`, `ecdsa-sha2-nistp256/384/521`), emitting structure reports, `SHA256:` fingerprints, `authorized_keys` lines, and standard `PKCS#8`/`SPKI PEM` exports.",
    principle: "- **Container (`PROTOCOL.key`)**: Starts with `15`-byte magic `openssh-key-v1\\0`, SSH wire fields (`ciphername`, `kdfname`, `kdfoptions`, public keys), and padded private section starting with `uint32 checkint × 2` (matching checkints verify the passphrase).\n- **KDF (`bcrypt_pbkdf`)**: Pre-hashes password and salt with `SHA-512`, runs $r$ rounds of `bcrypt_hash` (magic `OxychromaticBlowfishSwatDynamite`) per `32`-byte block with XOR accumulation and strided scattering to derive `48` bytes (`32 B` AES-256 key + `16 B` IV).\n- **PEM & Fingerprint**: Computes RSA CRT exponents $d_P = d \\bmod (p - 1)$ and $d_Q = d \\bmod (q - 1)$ for `PKCS#8`; computes `SHA256:` + `Base64(SHA-256(pubBlob))` matching `ssh-keygen -l`.",
    usage: "Paste the full `OpenSSH` private key (or raw Base64) and supply `passphrase` if encrypted. All decryption and PEM generation run strictly in local memory.",
    tips: [
      "Supports `aes256-ctr`, `aes256-cbc`, and `none` with `kdfname=bcrypt`; legacy `BEGIN RSA PRIVATE KEY` files with `Proc-Type` headers are classic PEM, not `openssh-key-v1`.",
      "Wrong passphrases fail explicitly on `checkint` or `1,2,3,...` padding checks instead of emitting corrupted PEM.",
    ],
  },

  x509Parse: {
    what: "X.509 Certificate Inspector (`RFC 5280`): decodes `PEM` or `DER` certificates into structured fields—version, serial number, issuer/subject DN, validity window, `SPKI` public key, extensions, and signature.",
    principle: "Parses the ASN.1 `DER` sequence `{ tbsCertificate, signatureAlgorithm, signatureValue }`, formats Issuer/Subject DNs in encoding order plus RFC 4514 strings, expands `RSA`/`EC` public keys and `SKID`/`AKI`/`BasicConstraints` extensions with OID labels, and flags outer vs inner `AlgorithmIdentifier` mismatches (RFC 5280 §4.1.2.3).",
    usage: "Paste a `PEM` certificate or `DER` hex and optionally fix the reference timestamp for expiry checks; cross-check against `openssl x509 -text`.",
    tips: [
      "CTF certificate puzzles frequently stash flags inside custom OID extensions, `SAN` entries, hex serial numbers, or `UTCTime` timestamps.",
    ],
  },

  x509Verify: {
    what: "X.509 Certificate Chain Verifier (`RFC 5280` / `GM/T 0015`): offline validates certificate chain signatures, validity periods, CA constraints, optional offline `CRL` revocations, and explicit trust-anchor pinning—keeping integrity (`PASS`) strictly separate from trust (`ANCHORED`).",
    principle: "- **Exact `tbsCertificate` Slicing**: Verifies signatures against the original raw `DER` slice rather than re-encoded AST nodes, and canonicalizes X.501 DNs across `PrintableString`/`UTF8String`.\n- **Supported Primitives**: `RSA PKCS#1 v1.5` ($s^e \\bmod n = \\mathrm{EM}$, `SHA-256/384/512`), `ECDSA` (`P-256/384/521`, verifying $R = [u_1]G + [u_2]Q$ and $R_x \\bmod n = r$), `Ed25519` (`PureEdDSA`), and `SM2-with-SM3` (OID `1.2.156.10197.1.501`).\n- **Path Validation**: Auto-selects leaf → builds `issuer=subject` chain with `AKI/SKI` tie-breaking → checks signatures, terminal self-signature, dates, `CA:TRUE`, `keyCertSign`, `pathLenConstraint`, critical extensions, optional signed `CRL` revocation, and trust anchor match.",
    usage: "Paste a multi-cert `PEM` chain (any order) or upload a single `DER`. Optional params: `Trust anchor` (PEM or `64 hex` SHA-256 fingerprint), `Verification time` (ISO 8601 or epoch), `Leaf index`, `Offline CRL` (PEM/DER), and `SM2 Signer ID` (default `auto`).",
    tips: [
      "`PASS + UNTRUSTED` with no anchor supplied is honest expected behavior: the tool embeds no system root store and makes no network requests.",
      "Error codes give exact triage: `CHAIN_BROKEN` → missing intermediate; `CA_CONSTRAINT` → check `BasicConstraints`/`KeyUsage`; `UNKNOWN_ALGORITHM` → `SHA-1`/`RSA-PSS`/`DSA`/`Ed448` are explicitly rejected.",
    ],
  },

  pcmTransforms: {
    what: "PCM Waveform Transforms: five pointwise sample-domain operations on integer PCM `WAV` files (`8`/`16`/`24`/`32`-bit)—channel difference, first-order delta, inversion, time reversal, and threshold bitstream.",
    principle: "All transforms operate in centered signed sample arithmetic with fixed-point bit-depth wrapping (matching NumPy):\n\n1. **Channel Difference** `L - R`: wide subtraction exported as `32`-bit mono `WAV` with saturation count.\n2. **First-Order Delta** $d_n = x_n - x_{n-1}$: suppresses low-frequency carrier energy to expose sharp edits.\n3. **Waveform Inversion** $-x$: two's-complement negation (involution; mixing cancels identical backing tracks).\n4. **Time Reversal**: reverses each channel independently for backmasking challenges.\n5. **Threshold Bitstream**: records `1` when $x_n > T$ (or per-window max) else `0`, packed `LSB-first` with run-length stats.",
    usage: "Drop a `WAV` file (or paste `Base64`/`hex`), pick a transform and threshold, and download the resulting `WAV` or packed bitstream. IEEE float and compressed audio are rejected explicitly.",
    tips: [
      "Convert `MP3`/`FLAC`/`OGG` to uncompressed integer PCM `WAV` before running; near-zero `L - R` confirms identical stereo channels.",
    ],
  },

  spectrogram: {
    what: "Audio Spectrogram (`STFT`): renders a `WAV` audio file into a time-frequency `PNG` image offline so hidden visual text or flags painted in the frequency domain appear immediately.",
    principle: "Applies standard short-time Fourier transform (`STFT`):\n\n1. Extracts mono PCM samples and slides a `Hann`-windowed frame of length `fftSize` (`hop = fftSize / 2`).\n2. Computes radix-2 Cooley–Tukey `FFT` magnitudes up to Nyquist (`fftSize / 2` bins).\n3. Converts magnitudes to decibels $20 \\log_{10}(A)$, normalizes against `dbFloor`, maps to the `magma` palette, and encodes a native `PNG` (`x` = time, `y` = frequency).",
    usage: "Drop a `WAV` (or paste `hex`/`Base64`/`dataURL`), configure `fftSize` (default `1024`), channel, and `dbFloor`, and inspect the rendered spectrogram `PNG`.",
    tips: [
      "Raise `dbFloor` (narrow dynamic range) to boost faint text contrast; increase `fftSize` for sharper vertical frequency detail.",
    ],
  },

  sstv: {
    what: "SSTV Slow-Scan Television Codec (`Martin M1` / `Robot36`): demodulates `SSTV` audio recordings (`WAV`) offline into `PNG` images, and encodes `RGB` images into `pySSTV`-compatible `WAV` files.",
    principle: "SSTV encodes pixel luminance/chroma as audio tones in `1500`–`2300 Hz` framed by `1200 Hz` line-sync pulses and a `300 ms` leader + `VIS` mode header (`7`-bit ID + odd parity):\n\n1. Quadrature baseband down-conversion, `Hamming` low-pass FIR, and polyphase decimation ($\\le 11025\\,\\mathrm{Hz}$).\n2. Phase-difference FM discriminator with `5`-point median despiking.\n3. `VIS` decode (`1100`/`1300 Hz`) with parity & stop-bit checks, plus per-line $\\pm 15\\,\\mathrm{ms}$ sync re-tracking and EMA clock-ratio $\\rho$ adaptation ($\\pm 2\\%$ drift tolerance).\n4. Tone-to-pixel mapping $(f - 1500) / 800 \\times 255$ (`G, B, R` for `Martin M1`; `BT.601` `Y` + alternating `Cr`/`Cb` for `Robot36`).",
    usage: "`decode`: drop integer PCM `WAV` (`8`–`32`-bit, `6k`–`384k Hz`) for auto-detected `PNG` + sync diagnostics. `encode`: supply exact `RGB hex` (`320×256` or `320×240`) to synthesize `WAV`. Unsupported `Scottie`/`PD` modes fail explicitly.",
    tips: [
      "Diagonal slanting indicates clock-rate skew—inspect the diagnostic clock ratio $\\rho$ against `1.0`.",
    ],
  },

  sstvIdent: {
    what: "SSTV Mode Identifier: detects the `1200 Hz` sync leader and `VIS` tone header in amateur-radio audio to identify which `SSTV` standard (`Robot`, `Scottie`, `Martin`, `PD`) the recording uses.",
    principle: "Locates the `1900 Hz` leader tone, `1200 Hz` break, and `8`-bit `VIS` tone stream (`1100 Hz` = `1`, `1300 Hz` = `0`, with even/odd parity check) to label the transmission mode without performing full image demodulation.",
    usage: "Upload `SSTV` audio to detect its `VIS` header and mode label; for `Martin M1` / `Robot36` full decoding, proceed to `sstv`.",
    tips: [
      "If the identified mode is `Scottie` or `PD`, demodulate with dedicated desktop decoders such as `RX-SSTV` or `QSSTV`.",
    ],
  },

  base100: {
    what: "Base100 Emoji Byte Encoding (Adam Niederer): maps each input byte `0x00..0xFF` one-to-one to a single Unicode emoji code point in `U+1F3F7..U+1F4F6`.",
    principle: "Despite its name, Base100 is not base-100 radix conversion—it is a fixed Unicode code-point shift:\n\n$$\\mathrm{codePoint}(b) = \\mathtt{0x1F3F7} + b, \\qquad b \\in [0, 255]$$\n\nEach original byte expands to one `4`-byte `UTF-8` emoji (`4×` size expansion) with no checksum, compression, or cryptographic secrecy.",
    usage: "Choose `encode` to turn text into a continuous emoji sequence, or `decode` to recover original bytes from Base100 emojis.",
    tips: [
      "Distinguish from `Ecoji` (which encodes every `5` bytes as `4` emojis from a `1024`-emoji table) by checking whether all code points fall in `U+1F3F7..U+1F4F6`.",
    ],
  },

  base2048: {
    what: "Base2048 (`qntm`): compact binary-to-Unicode encoding packing `11` bits per character using `2048` normalization-safe Unicode symbols—built for character-counted messaging channels.",
    principle: "Splits the byte stream into `11`-bit groups ($2^{11} = 2048$) mapped onto a curated table of Unicode letters/symbols safe under NFC/NFD normalization, with a separate `8`-bit tail alphabet (`256` symbols) whenever the final group has fewer than `11` bits. Distinct from `Base65536` (`16` bits/char).",
    usage: "Select `encode` to pack text/bytes into Base2048 Unicode characters or `decode` to unpack back to original bytes.",
    tips: [
      "Achieves roughly `1.375` bytes per character—ideal for platforms enforcing strict character counts rather than UTF-8 byte budgets.",
    ],
  },

  base32steg: {
    what: "Base32 Padding-Bit Steganography: hides secret bits inside the unused trailing zero bits before `=` padding characters in multi-line `Base32` strings.",
    principle: "When a `Base32` line encodes a byte count not divisible by `5`, the final data character before `=` padding contains `1`–`4` unused low bits that standard decoders ignore (`====` on a `2`-byte carrier holds `4` hidden bits). Decoding collects those spare bits across lines and reassembles the hidden byte stream.",
    usage: "`encode` generates deterministic `2`-byte carrier lines embedding your secret message; `decode` pastes multi-line padded `Base32` text to extract hidden bits (not the visible carrier plaintext).",
    tips: [
      "Watch for suspiciously padded multi-line Base32 blobs whose ordinary Base32 decode looks like harmless cover words.",
    ],
  },

  base58: {
    what: "Bitcoin Base58 Encoding: compact alphanumeric encoding omitting visually ambiguous characters `0`, `O`, `I`, and `l`, widely used for cryptocurrency keys and human-transcribed IDs.",
    principle: "Treats the input byte array as an unsigned big-endian integer, repeatedly divides by `58`, and maps remainders onto `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`. Each leading `0x00` byte is preserved as a leading `'1'`. Unlike `base58check`, plain Base58 appends no checksum.",
    usage: "Select `encode` or `decode` on text/bytes using the Bitcoin alphabet; no extra parameters are required.",
    tips: [
      "An alphanumeric string completely missing `0`, `O`, `I`, and `l` (often starting with `1` or `3`) is a classic Base58 indicator.",
    ],
  },

  base58check: {
    what: "Base58Check Encoding: appends a `4`-byte double `SHA-256` checksum to a payload before `Base58` encoding, catching transcription typos in cryptocurrency addresses and WIF keys.",
    principle: "Computes $\\mathrm{checksum} = \\mathrm{SHA256}(\\mathrm{SHA256}(P))[0..3]$ and encodes $P \\parallel \\mathrm{checksum}$ in Bitcoin `Base58`. Decoding strips and verifies the trailing `4` bytes against a recomputed double hash. This op does not auto-prepend a version byte—include it in the payload when needed.",
    usage: "Select `encode` to append the checksum and Base58-encode, or `decode` to validate the `4`-byte checksum and recover the payload.",
    tips: [
      "A checksum detects accidental typos only; it carries no secret key and does not authenticate origin.",
    ],
  },

  base62: {
    what: "Base62 Encoding: encodes binary data purely into `[0-9A-Za-z]` without punctuation or `=` padding, popular for short URLs and compact database IDs.",
    principle: "Interprets the input bytes as a big-endian unsigned integer and performs repeated division by `62`, indexing remainders through the `62`-character alphanumeric alphabet (customizable).",
    usage: "Select `encode` or `decode` with the default or custom `62`-character alphabet.",
    tips: [
      "Variable-length pure alphanumeric strings lacking `+`, `/`, and `=` often turn out to be `Base62` or `Base58`.",
    ],
  },

  base64: {
    what: "Base64 Encoding (`RFC 4648`): the universal binary-to-text encoding mapping every `3` bytes (`24` bits) into `4` printable ASCII characters from a `64`-symbol alphabet with `=` padding.",
    principle: "Splits input `UTF-8` or raw bytes into `6`-bit indices $v \\in [0, 63]$ mapped via `A-Z` (`0`–`25`), `a-z` (`26`–`51`), `0-9` (`52`–`61`), and `+`/`/` (`62`/`63`). When the final block has `1` or `2` bytes, low bits are zero-padded to a `6`-bit boundary and `==` or `=` is appended so output length is a multiple of `4` (~`33%` expansion).",
    usage: "Choose `encode` or `decode`; toggle standard vs URL-safe (`-`/`_`) alphabet and optional `=` padding as needed.",
    tips: [
      "For custom-shuffled alphabets use `base64dict`; for multi-line hidden padding bits use `base64steg`. Base64 is an encoding, never encryption.",
    ],
  },

  base64decompress: {
    what: "Base64 + zlib Compound Codec: encodes `UTF-8` text by compressing with `zlib` followed by `Base64`, and decodes Base64-wrapped `zlib` blobs (`eJx...`) in one step.",
    principle: "Chains `UTF-8 → zlib (RFC 1950) → Base64` on `encode` and reverses `Base64 → zlib inflate → UTF-8` on `decode`. Because valid `zlib` encoders may choose different compression levels/Huffman trees, compare decompressed plaintexts rather than raw compressed strings.",
    usage: "Paste a `Base64`-encoded `zlib` string (commonly starting with `eJx` or `eJw`) in `decode` mode, or plain text in `encode` mode.",
    tips: [
      "A Base64 string beginning with `eJx`, `eJw`, or `eJz` decodes to header byte `0x78`—almost always `zlib`-compressed data. For `gzip` (`H4sI...`) or raw deflate use their dedicated ops.",
    ],
  },

  base64dict: {
    what: "Custom-Alphabet Base64 (`base64dict`): performs standard `6`-bit Base64 packing using a user-supplied `64`-character substitution alphabet instead of `A-Za-z0-9+/`.",
    principle: "Preserves exact RFC 4648 `24-bit → 4×6-bit` grouping and `=` padding, but looks up every `6`-bit index in the custom `64`-character key string. Decoding requires the exact same character ordering (not a Caesar shift).",
    usage: "Supply the `64`-character alphabet parameter (defaults to standard Base64) and run `encode` or `decode`.",
    tips: [
      "A classic reverse-engineering trick embeds a permuted `64`-byte Base64 table inside a binary's `.rodata` section—extract that string and paste it directly as the alphabet here.",
    ],
  },

  base64steg: {
    what: "Base64 Padding-Bit Steganography: conceals hidden binary data inside the unused trailing bits before `=` (`2` bits) and `==` (`4` bits) padding across multi-line `Base64` text.",
    principle: "Standard `Base64` sets unused padding bits to `0`, and compliant decoders ignore them. Each line ending in `==` can secretly store `4` bits and each line ending in `=` can store `2` bits without altering the visible decoded cover text. `decode` strips and concatenates those spare bits across all lines.",
    usage: "`encode` embeds your secret message into deterministic multi-line Base64 carriers; `decode` pastes multi-line Base64 text to extract the hidden payload.",
    tips: [
      "Whenever a CTF gives a file full of short Base64 lines ending in `=` or `==` that decode to mundane dictionary words, immediately run `base64steg`.",
    ],
  },

  base65536: {
    what: "Base65536 (`qntm` v2): ultra-dense binary-to-Unicode encoding packing `2` full bytes (`16` bits) into every single Unicode code point, plus a dedicated `256`-symbol odd-byte tail block.",
    principle: "Maps each `16`-bit pair ($2^{16} = 65536$) to a safe Unicode character from the `v2` repertoire (spanning BMP and supplementary CJK/hieroglyphic planes) and encodes a trailing single byte via a separate `256`-character tail range. Supplementary code points must be iterated by Unicode code point, not split into `UTF-16` surrogates.",
    usage: "Select `encode` to pack text/bytes into Base65536 characters or `decode` to unpack back to original bytes.",
    tips: [
      "Looks like dense esoteric CJK/ancient script characters (`驨ꍬ...`) roughly half the character length of the input—distinct from `Base2048` (`11` bits/char).",
    ],
  },

  base85ipv6: {
    what: "RFC 1924 IPv6 Base85 Encoding: encodes a `16`-byte (`128`-bit) IPv6 address as a single big-endian integer in base `85` using the RFC 1924 alphabet (distinct from `Z85` and `Ascii85`).",
    principle: "Per RFC 1924 §5, treats all `16` bytes as one `128`-bit unsigned integer and repeatedly divides by `85` rather than `4`-byte chunking (since $85^5 \\neq 2^{32}$, chunked and whole-integer forms are not equivalent). Uses `0-9A-Za-z!#$%&()*+-;<=>?@^_`{|}~` with minimal digits (`20` chars for a full `128`-bit address); decoding also accepts legacy `5`-char chunked streams.",
    usage: "`encode` requires exactly `16` bytes (e.g., `16`-char text or `32`-hex bytes); `decode` recovers the `16`-byte value. Custom `85`-char alphabets are supported.",
    tips: [
      "Exactly `20` printable characters from the RFC 1924 alphabet strongly indicates RFC 1924 Base85 (originally published as an April Fools' RFC, yet well-defined).",
    ],
  },

  base91: {
    what: "basE91 Encoding: high-density binary-to-ASCII encoding utilizing `91` printable characters (`14`–`23%` overhead—more compact than `Base64` and `Base85`).",
    principle: "Consumes variable `13`- or `14`-bit windows from the input bitstream (taking `13` bits if the value exceeds `88`, else `14` bits) and encodes each value as two characters via quotient and remainder modulo `91`.",
    usage: "Choose `encode` or `decode` with the standard or custom `91`-character alphabet.",
    tips: [
      "Mixed letters, digits, and heavy punctuation that fail `Base64`/`Base85` decoding often decode cleanly as `basE91`.",
    ],
  },

  baseCustom: {
    what: "Custom-Alphabet Base Encoding: performs `Base64`-style bit packing (or arbitrary-base radix conversion) over a user-supplied custom symbol alphabet.",
    principle: "Uses the user-defined alphabet string to map bit groups (`6` bits per character for a `64`-char alphabet, adjusting automatically for other alphabet lengths) in place of the standard RFC 4648 table.",
    usage: "Provide the custom alphabet in the parameter field and select `encode` or `decode`.",
    tips: [
      "Ideal for CTF challenges that shuffle, reverse, or rotate the Base64/Base32 alphabet without changing the underlying bit packing.",
    ],
  },

  crockford32: {
    what: "Crockford Base32 (2002): human-friendly `Base32` excluding confusable letters `I`, `L`, `O`, and `U`, tolerating `i/l→1` and `o→0` on decode with an optional modulo-`37` check symbol.",
    principle: "Maps `5`-bit chunks over `0123456789ABCDEFGHJKMNPQRSTVWXYZ` with no `=` padding (hyphens ignored, case-insensitive). When the optional check symbol is enabled, computes $N \\bmod 37$ over the big-endian integer value of all input bytes, encoding `32`–`36` as `*`, `~`, `$`, `=`, `U`.",
    usage: "Plain Base32 by default; enable the check-symbol toggle on both sides to catch single-symbol typos and adjacent transpositions.",
    tips: [
      "Seeing a trailing `U`, `*`, `~`, `$`, or `=` indicates the $\\bmod 37$ check symbol is active (with check disabled, `U` is rejected).",
    ],
  },

  dxBase64: {
    what: "DXBase64 Compound Encoding: combines raw `DEFLATE` compression, a random-salt repeating `XOR` mask, and a `CRC-16` integrity check wrapped in `Base64`.",
    principle: "Compresses input with raw `DEFLATE`, generates a random salt to mask the bytes via repeating `XOR`, appends a `CRC-16` checksum, and Base64-encodes the framed packet. Because the salt is embedded in the output with no secret key, DXBase64 is an obfuscated encoding—not authenticated encryption—and fresh runs emit different literal strings.",
    usage: "Select `decode` to unpack a DXBase64 string and verify its `CRC-16`, or `encode` to generate a freshly salted DXBase64 string.",
    tips: [
      "Two encodings of identical plaintext will differ due to the random salt, yet both decode back identically.",
    ],
  },

  ecoji: {
    what: "Ecoji v1 Emoji Encoding (Keith Turner): packs every `5` bytes (`40` bits) into `4` emoji symbols from a `1024`-emoji alphabet (`10` bits each), with dedicated tail padding.",
    principle: "Splits input into `40`-bit blocks and extracts four `10`-bit indices ($2^{10} = 1024$) mapped to curated Unicode emojis; partial `1`–`4` byte tails use dedicated padding emojis (`☕` / `1`-`4` byte markers). Distinct from `Base100` (which uses one emoji per byte) and targets Ecoji `v1` specifically.",
    usage: "Select `encode` to produce an Ecoji `v1` emoji string or `decode` to recover the original bytes.",
    tips: [
      "Ecoji strings always have lengths divisible by `4` emojis and frequently end with coffee-cup padding emojis (`☕`).",
    ],
  },

  multilineBase64: {
    what: "Multiline Wrapped Base64 (`MIME` style): wraps standard `Base64` output at fixed line lengths (`lineLen=76` by default) and strips line breaks cleanly during decoding.",
    principle: "Applies standard RFC 4648 `Base64` encoding and inserts newline separators every `lineLen` characters (`76` for MIME / `64` for PEM). Does not perform zlib decompression or padding-bit steganography extraction.",
    usage: "Set `lineLen` (default `76`) and run `encode` to emit wrapped lines or `decode` to unwrap and decode multiline Base64.",
    tips: [
      "Use `base64steg` instead if you suspect hidden bits inside multi-line `=` / `==` padding.",
    ],
  },

  radix64: {
    what: "Crypt-Style Radix-64 Encoding: `6`-bit packing using the `./A-Za-z0-9` alphabet without `=` padding (distinct from standard `Base64` and full Unix `crypt`/OpenPGP armor).",
    principle: "Packs `6`-bit values into the `64`-character set `./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz` (or `./A-Za-z0-9` ordering per implementation) with no trailing `=` padding characters.",
    usage: "Select `encode` or `decode` to convert between bytes and unpadded `./A-Za-z0-9` strings.",
    tips: [
      "When a `64`-symbol string contains `.` and `/` instead of `+` and `/` and lacks `=` padding, check `radix64`.",
    ],
  },

  aes: {
    what: "AES (Advanced Encryption Standard, FIPS 197): the modern symmetric block cipher standard—`128`-bit (`16`-byte) blocks, `128`/`192`/`256`-bit keys, supporting `ECB`/`CBC`/`CFB`/`OFB`/`CTR`/`GCM`.",
    principle: "Transforms each `16`-byte state matrix through `10`/`12`/`14` SPN rounds (for `128`/`192`/`256`-bit keys): `SubBytes` (nonlinear $\\mathrm{GF}(2^8)$ S-box), `ShiftRows`, `MixColumns` ($\\mathrm{GF}(2^8)$ matrix multiply, omitted in final round), and `AddRoundKey`. `ECB` leaks identical plaintext blocks; `CBC`/`CFB`/`OFB`/`CTR` chain with an `IV`/`Nonce`; `GCM` provides native WebCrypto AEAD authentication.",
    usage: "Enter plaintext (`encode`) or ciphertext (`decode`), select mode, key (`16`/`24`/`32` bytes), key/ciphertext encoding, and `IV` (not used in `ECB`).",
    tips: [
      "Repeated `16`-byte blocks in ciphertext reveal `ECB` mode (classic ECB penguin); in `CBC`, a wrong `IV` corrupts only the first plaintext block.",
    ],
  },

  aria: {
    what: "ARIA Block Cipher (Korean standard KS X 1213 / RFC 5794): `128`-bit block cipher with `128`/`192`/`256`-bit keys and `12`/`14`/`16`-round involutional SPN structure.",
    principle: "Each round applies round-key XOR, alternating substitution layers `SL1`/`SL2` (using four `8`-bit S-boxes `SB1`–`SB4`), and involutional diffusion layer $A$ (each byte is the XOR of `7` input bytes, satisfying $A(A(x)) = x$), followed by a final key-add layer. Key schedule pads the key to `256` bits as $K_L \\parallel K_R$, runs `3` Feistel rounds with constants from $1/\\pi$, and derives $ek_1 \\dots ek_{17}$ via rotations. Verified against all three RFC 5794 Appendix A vectors.",
    usage: "Supply `key` in `hex` (`32`/`48`/`64` chars select `12`/`14`/`16` rounds) and `16`-byte-multiple `hex` input (`ECB`, no auto-padding). `encode` encrypts, `decode` decrypts.",
    tips: [
      "Because diffusion layer $A$ is an involution, decryption reuses the exact encryption round function with re-ordered and $A$-transformed round keys.",
    ],
  },

  camellia: {
    what: "Camellia Block Cipher (NTT / Mitsubishi, RFC 3713): `128`-bit Feistel cipher with `128`/`192`/`256`-bit keys (`18`/`24` rounds), endorsed by EU NESSIE, Japan CRYPTREC, and TLS.",
    principle: "Executes `18` (`128`-bit key) or `24` (`192`/`256`-bit key) Feistel rounds, inserting nonlinear `FL`/`FLINV` layers every `6` rounds to break structural symmetry. The `F` function XORs the `64`-bit half with a subkey, applies four rotation-derived S-boxes ($S_2[x] = S_1[x] \\lll 1$, $S_3[x] = S_1[x] \\lll 7$, $S_4[x] = S_1[x \\lll 1]$), and applies linear `P`-mixing. Verified against all three RFC 3713 Appendix C vectors.",
    usage: "Provide `32`/`48`/`64`-char `hex` `key` and `16`-byte-multiple `hex` blocks (`ECB`, no auto-padding); `encode` encrypts, `decode` decrypts.",
    tips: [
      "Inserting `FL`/`FLINV` every `6` rounds is the unmistakable structural signature of `Camellia` in reverse-engineering challenges.",
    ],
  },

  cast5: {
    what: "CAST-128 / CAST5 (`RFC 2144`): classical `64`-bit Feistel block cipher with variable `5`–`16` byte keys (`12` rounds for $\\le 80$ bits, `16` rounds for $> 80$ bits), once the default symmetric cipher of early PGP.",
    principle: "Splits each `64`-bit block into two `32`-bit halves across `12` or `16` Feistel rounds cycling through three distinct round-function types (`Type 1/2/3`) that combine modular addition/subtraction, XOR, key-dependent rotation, and four `256×32`-bit S-boxes (`4` more S-boxes drive key expansion).",
    usage: "Select mode (`ECB`/`CBC`), supply a `5`–`16` byte key and encodings, then run `encode` or `decode`.",
    tips: [
      "Has an `8`-byte block like `DES`; do not confuse with `CAST-256` (`128`-bit block AES candidate).",
    ],
  },

  des: {
    what: "DES (Data Encryption Standard, FIPS 46, 1977): classic `64`-bit Feistel block cipher with a `56`-bit effective key—obsolete for production security yet ubiquitous in legacy analysis and CTFs.",
    principle: "Permutes each `64`-bit block via `IP`, splits into $(L_0, R_0)$, and runs `16` Feistel rounds $L_n = R_{n-1},\\; R_n = L_{n-1} \\oplus F(R_{n-1}, K_n)$ (where $F$ expands `32→48` bits, XORs the `48`-bit subkey, passes `8` S-boxes `48→32`, and permutes via `P`), finishing with $\\mathrm{IP}^{-1}$. Every `8`th key bit is ignored parity, leaving `56` effective key bits.",
    usage: "Enter plaintext/ciphertext, pick mode (`ECB`/`CBC`/`CFB`/`OFB`/`CTR`), `8`-byte key, encodings, and `8`-byte `IV` (non-`ECB`).",
    tips: [
      "`DES` and `3DES` produce `8`-byte-multiple ciphertexts (vs `16` for `AES`); watch for famous weak/semi-weak keys (all-`00` or all-`FF`).",
    ],
  },

  des2Mitm: {
    what: "2DES Meet-in-the-Middle (`MITM`) Attack: breaks double encryption $C = \\mathrm{DES}_{k_2}(\\mathrm{DES}_{k_1}(P))$ in $2 \\cdot 2^b$ work instead of $2^{2b}$, recovering constrained `(k1, k2)` key pairs.",
    principle: "Enumerates all $2^b$ candidates for $k_1$ into a forward hash table `DES(k1, P) -> k1`, then tests each $k_2$ by looking up $\\mathrm{DES}_{k_2}^{-1}(C)$ and cross-verifying full forward encryption $C' = \\mathrm{DES}_{k_2}(\\mathrm{DES}_{k_1}(P))$. Because DES ignores each byte's LSB parity bit, recovered keys may be parity-equivalent variants (e.g., `0x619F` and `0x609E`).",
    usage: "Enter `plaintextHex ciphertextHex` (space-separated, `8` bytes each) and set per-half bit width `keyBits` (default `16`, max `20`, big-endian packed into `8` bytes). Outputs all matching key pairs.",
    tips: [
      "MITM proves why `2DES` offers barely `1` extra bit over single `DES`, motivating `3DES`.",
    ],
  },

  des3: {
    what: "3DES / Triple DES (`TDEA`): strengthens `DES` via Encrypt-Decrypt-Encrypt (`EDE`) with `2` (`16` bytes, `112`-bit) or `3` (`24` bytes, `168`-bit) keys while keeping `64`-bit (`8`-byte) blocks.",
    principle: "Encrypts as $C = E_{K_3}(D_{K_2}(E_{K_1}(P)))$ and decrypts symmetrically as $P = D_{K_1}(E_{K_2}(D_{K_3}(C)))$. Two-key mode (`16` bytes) sets $K_3 = K_1$; setting $K_1 = K_2 = K_3$ provides backwards compatibility with single `DES`.",
    usage: "Enter plaintext/ciphertext, select mode, `16`- or `24`-byte key, and encodings.",
    tips: [
      "Still suffers from `64`-bit block birthday collisions (`Sweet32` after ~$2^{32}$ blocks / `32 GB`), so it is superseded by `AES`.",
    ],
  },

  idea: {
    what: "IDEA (International Data Encryption Algorithm, Lai & Massey 1991): core cipher of 1990s `PGP`, using `64`-bit blocks, `128`-bit keys, and `8.5` rounds mixing three algebraically incompatible group operations.",
    principle: "Splits each `64`-bit block into four `16`-bit sub-blocks and interleaves bitwise XOR ($\\oplus$), addition modulo $2^{16}$, and multiplication modulo $2^{16} + 1 = 65537$ (encoding `0x0000` as $2^{16}$). Because no distributive law links the three groups, differential and linear simplifications are blocked. Decryption reuses the same structure with reversed additive/multiplicative inverse subkeys.",
    usage: "Provide a `16`-byte key, choose mode (`ECB`/`CBC`), and run `encode` or `decode`.",
    tips: [
      "Spotting multiplication modulo `65537` (`0x10001`) with `0` treated as `65536` in disassembled code immediately identifies `IDEA`.",
    ],
  },

  magma: {
    what: "Magma (`GOST R 34.12-2015`, formerly `GOST 28147-89`): Russian national `64`-bit block cipher with a `256`-bit key and `32`-round Feistel network using the `id-tc26-gost-28147-param-Z` S-boxes.",
    principle: "Splits the `64`-bit block into two `32`-bit halves $(a_1, a_0)$ with round function $g[k](a) = t((a + k) \\bmod 2^{32}) \\lll 11$, where $t$ passes each of `8` nibbles through its own `4`-bit S-box. The `256`-bit key splits into `8` words $K_1 \\dots K_8$: rounds `1`–`24` cycle $K_1 \\dots K_8$ three times, and rounds `25`–`32` reverse $K_8 \\dots K_1$. Self-checks `t(0xfdb97531) = 0x2a196f34` on load.",
    usage: "Provide a `256`-bit `hex` key (`64` hex chars) and `8`-byte-multiple (`16 hex`) plaintext/ciphertext (`ECB`, no auto-padding); `encode` encrypts, `decode` decrypts.",
    tips: [
      "`64`-char hex keys paired with `8`-byte blocks point to `Magma` (whereas `16`-byte blocks with `64`-char hex keys point to its sister cipher `kuznyechik`).",
    ],
  },

  mars: {
    what: "MARS Block Cipher (IBM, 1998 AES Finalist): `128`-bit block cipher supporting `128`/`192`/`256`-bit keys across `32` heterogeneous rounds combining Feistel and SPN layers.",
    principle: "Executes three stages: `8` rounds of forward unkeyed mixing (`F_MIX` with `S0`/`S1` lookups), `16` rounds of keyed cryptographic core (`CORE` with `32`-bit multiply-rotate, data-dependent rotations, and S-box lookups; `8` forward + `8` backward), and `8` rounds of backward mixing (`B_MIX`). Key schedule expands a `15`-word buffer into `40` words and fixes odd multiplication subkeys. Passes all Crypto++ `marsval.dat` vectors.",
    usage: "Select `keyBits` (`128`/`192`/`256`), enter matching `hex` `key` (`32`/`48`/`64` chars), and input `16`-byte-multiple `hex` blocks.",
    tips: [
      "Keep all five AES finalists (`Rijndael`/`AES`, `MARS`, `RC6`, `Serpent`, `Twofish`) on hand for crypto history challenges.",
    ],
  },

  present: {
    what: "PRESENT Ultra-Lightweight Block Cipher (`ISO/IEC 29192-2`, Bogdanov et al. 2007): `64`-bit block, `80`/`128`-bit key, `31`-round SPN engineered for sub-`1000`-GE RFID and IoT hardware.",
    principle: "Runs `31` SPN rounds plus a `32`nd post-whitening key XOR: `addRoundKey`, `sBoxLayer` (`16` parallel `4`-bit S-boxes `{C,5,6,B,9,0,A,D,3,E,F,8,4,7,1,2}`), and bit permutation `pLayer` ($P(i) = 16 i \\bmod 63$ for $0 \\le i \\le 62$, $P(63) = 63$). Key schedule extracts the top `64` bits of the `80`/`128`-bit register, rotates left by `61` bits, applies S-box to the top nibble, and XORs the round counter.",
    usage: "Choose `80` (`20 hex`) or `128` (`32 hex`) key size and supply `8`-byte-multiple (`16 hex`) blocks in `ECB` mode; `encode` encrypts, `decode` decrypts.",
    tips: [
      "Self-check vector: `PRESENT-80` all-zero key + all-zero plaintext encrypts to `5579c1387b228445`.",
    ],
  },

  seed: {
    what: "SEED Block Cipher (Korean KISA Standard, `RFC 4269`): `128`-bit block, `128`-bit key, `16`-round Feistel cipher widely deployed in Korean finance and TLS suites.",
    principle: "Round function `F` splits the `64`-bit right half into `(R0, R1)`, XORs subkeys `(Ki0, Ki1)`, and cross-mixes through three layers of function `G` (two `8×8` S-boxes `S0`/`S1` plus byte masks `0xFC`/`0xF3`/`0xCF`/`0x3F`) with modulo-$2^{32}$ additions. Key schedule rotates $K_0 \\parallel K_1$ right `8` bits after odd rounds and $K_2 \\parallel K_3$ left `8` bits after even rounds with golden-ratio constants `KC1..KC16` (`0x9E3779B9`). Verified against RFC 4269 Appendix B.",
    usage: "Enter `128`-bit `hex` `key` (`32` chars) and `16`-byte-multiple `hex` blocks (`ECB`, no auto-padding); `encode` encrypts, `decode` decrypts.",
    tips: [
      "RFC 4009 had an S-box documentation typo fixed in RFC 4269; the cipher itself did not change.",
    ],
  },

  serpent: {
    what: "Serpent Block Cipher (Anderson, Biham & Knudsen): AES competition runner-up—`128`-bit block, `128`/`192`/`256`-bit keys, and `32` conservative SPN rounds using `8` bit-sliced `4×4` S-boxes.",
    principle: "Each of rounds `1`–`31` XORs a `128`-bit round key, applies one of `8` bit-sliced `4×4` S-boxes (`S0`–`S7` cyclically), and applies a linear mixing layer (rotations `13`/`3`/`1`/`7`/`5`/`22` + XOR); round `32` replaces linear mixing with a final key XOR. Key schedule pads to `256` bits, expands `132` words via $w_i = \\mathrm{rol}(w_{i-8} \\oplus w_{i-5} \\oplus w_{i-3} \\oplus w_{i-1} \\oplus \\mathtt{0x9E3779B9} \\oplus (i - 8),\\, 11)$, and transforms through S-boxes into `33` round keys. Passes all `514` NESSIE vectors.",
    usage: "Enter `32`/`48`/`64`-char `hex` `key` and `16`-byte-multiple `hex` blocks (`ECB`, little-endian NESSIE word order); `encode` encrypts, `decode` decrypts.",
    tips: [
      "Note NESSIE byte/word ordering conventions when cross-checking with external Python/C libraries.",
    ],
  },

  skipjack: {
    what: "Skipjack Block Cipher (NSA, declassified 1998): `64`-bit block, `80`-bit key, `32`-round unbalanced Feistel cipher originally built for Clipper and Fortezza hardware chips.",
    principle: "Alternates `8×Rule A → 8×Rule B → 8×Rule A → 8×Rule B` over four `16`-bit words `(w1, w2, w3, w4)`, centered on a `4`-round key-dependent Feistel permutation $G_k$ rotating through `10` key bytes ($4k \\bmod 10$) into a `256`-entry `F`-table. Decryption reverses the rules with inverse permutation $G_k^{-1}$. Passes all NIST SP 800-17 Table 6 vectors.",
    usage: "Supply fixed `80`-bit `hex` `key` (`20` chars) and `8`-byte-multiple (`16 hex`) blocks in `ECB` mode; `encode` encrypts, `decode` decrypts.",
    tips: [
      "A `64`-bit block paired with an `80`-bit (`20 hex`) key points directly to `Skipjack` or `PRESENT-80`.",
    ],
  },

  // ===== Batch 3: block / classic / cn / crack / crypto =====
  threefish: {
    what: "Threefish Tweakable Block Cipher (Schneier et al., 2010): the underlying primitive of the `Skein` SHA-3 finalist—supporting `256`/`512`/`1024`-bit blocks (with matching key width), `72`/`80` ARX rounds, and a `128`-bit `tweak`.",
    principle: "Uses pure ARX operations without S-boxes: each round pairs state words for `MIX` ($y_0 = x_0 + x_1$, $y_1 = (x_1 \\lll R) \\oplus y_0$) followed by a word permutation, injecting a subkey every `4` rounds. Subkey $s$ combines cyclic key words $K[(s + j) \\bmod (N_w + 1)]$ (where $K_{N_w} = \\mathtt{0x1BD11BDAA9FC1A22} \\oplus K_0 \\oplus \\cdots \\oplus K_{N_w - 1}$), extended tweak ($T_2 = T_0 \\oplus T_1$), and round counter $s$.",
    usage: "Select `size` (`256`/`512`/`1024`), enter matching-width `key` `hex` (`64`/`128`/`256` chars), `128`-bit `tweak` (`32 hex`, default zeros), and whole-block `hex` input (`ECB`).",
    tips: [
      "A zero tweak degenerates to a standard block cipher; changing `tweak` isolates keystreams across block positions or hash domains.",
    ],
  },

  twofish: {
    what: "Twofish Block Cipher (Bruce Schneier et al., 1998 AES Finalist): `128`-bit block, `128`/`192`/`256`-bit key, `16`-round Feistel cipher characterized by key-dependent S-boxes.",
    principle: "Splits each `128`-bit block into two `64`-bit halves across `16` Feistel rounds. Each round applies key-dependent S-boxes (derived via the Reed–Solomon `RS` matrix and `MDS` matrix), mixes via Pseudo-Hadamard Transform (`PHT`), and XORs into the opposite half.",
    usage: "Choose mode (`ECB`/`CBC`), supply a `16`/`24`/`32`-byte key and encodings, then run `encode` or `decode`.",
    tips: [
      "Shares `AES`'s `16`-byte block size (`ECB`/`CBC` ciphertexts are multiples of `16` bytes) but derives fresh S-boxes from every key.",
    ],
  },

  amsco: {
    what: "AMSCO Incomplete Columnar Transposition (A. M. Scott, 19th century): fills plaintext row-by-row into a grid whose cells alternate between `1` and `2` letters, then reads columns in alphabetical key order.",
    principle: "Grid width equals key length $L$, and cell capacity along anti-diagonal $d = r + c$ is $\\mathrm{cut}[d \\bmod |\\mathrm{cut}|]$ (e.g., `1,2` produces row patterns `1 2 1`, `2 1 2`, `1 2 1` for width `3`). Columns are read top-to-bottom in ascending key-letter order (stable ties). Decryption reconstructs exact cell capacities from length before refilling columns.",
    usage: "Set `key` (letters only) and comma-separated `cut` sequence (default `1,2`). Keeps uppercase `A-Z` only; defaults match the classic worked example.",
    tips: [
      "Pure transposition preserves English letter frequencies and `IC`, but digraph cells make column lengths uneven; test both `1,2` and `2,1` when `cut` is unknown.",
    ],
  },

  chaocipher: {
    what: "Chaocipher Dynamic Two-Disk Cipher (John Byrne, invented 1918, revealed 2010): permutes both `26`-letter left (ciphertext) and right (plaintext) wheels by zenith/nadir rules after every character.",
    principle: "Index `0` is zenith and `13` is nadir. For each letter `p` at index `idx` on the right wheel:\n\n1. Output left-wheel letter at `idx` as ciphertext `c`.\n2. Rotate left wheel so `idx → 0`, extract index `1`, shift `2..13` left, and insert at `13`.\n3. Rotate right wheel so `idx → 0`, shift left `1` more step, extract index `2`, shift `3..13` left, and insert at `13`.\n\nDynamic self-mutation causes identical plaintext letters to map differently at every position.",
    usage: "Enter left and right `26`-letter alphabets (defaults are Byrne's exhibit disks `HXUCZVAMDSLKPEFJRIGTWOBNYQ` / `PTLNBQDEOYSFAVZKGJRIHWXUMC`); processes `A-Z`, passing non-letters through.",
    tips: [
      "A single skipped or mistyped ciphertext letter desynchronizes both wheels for the remainder of the message.",
    ],
  },

  doubleTrans: {
    what: "Double Columnar Transposition: applies two sequential columnar transpositions with independent keywords, thwarting single-pass column-length statistics—widely used in WWI and WWII.",
    principle: "1. Strips non-letters (`A-Z`), writes plaintext row-wise into a grid of width $|K_1|$, and reads columns by sorted $K_1$ letters (stable ties).\n2. Repeats the exact same columnar transposition with keyword $K_2$.\n\nDecryption inverts $K_2$ first, then $K_1$, using unique column lengths determined by ciphertext length modulo each key width.",
    usage: "Provide two keywords (defaults `BATTLE` and `FIELD`); `encode` and `decode` are exact inverses over pure letter streams.",
    tips: [
      "Using identical keywords weakens security substantially; verify single-layer column ordering with `columnar` first if needed.",
    ],
  },

  foursquarekw: {
    what: "Keyword Four-Square Cipher (Félix Delastelle): a Playfair-family digraph cipher using two standard plaintext `5×5` squares and two keyword-generated ciphertext squares.",
    principle: "Arranges four `5×5` grids in a `2×2` block: top-left and bottom-right hold standard alphabets; top-right (`keyword1`) and bottom-left (`keyword2`) hold keyed alphabets. For digraph `(a, b)` at `(r1, c1)` in top-left and `(r2, c2)` in bottom-right, outputs `topRight[r1][c2]` and `bottomLeft[r2][c1]`. Odd plaintexts pad with `X`.",
    usage: "Enter `keyword1`, `keyword2`, and the `25`-letter convention (`merge I/J` or `omit Q`; Wikipedia's worked example uses `omit Q`). Bidirectional `encode`/`decode`.",
    tips: [
      "Using two independent cipher squares eliminates Playfair's symmetry, preventing trivial digraph reversals.",
    ],
  },

  gematria: {
    what: "Gematria Numeric Cipher: maps letters to numeric values across `English Ordinal`, `Pythagorean` digital root, `×6`, `Reverse Ordinal`, `Hebrew Mispar Hechrachi`, and `Greek Isopsephy` tables.",
    principle: "Emits reversible per-letter number sequences with optional word totals ($\\Sigma$):\n\n- `English Ordinal`: `A=1..Z=26` (`Reverse`: `A=26..Z=1`; `×6`: `A=6..Z=156`).\n- `Pythagorean`: `1..9` digital root cycle (many-to-one, so decoding emits candidate sets like `(a|j|s)`).\n- `Hebrew` (`א=1..ת=400`) & `Greek` (`α=1..ω=800`).",
    usage: "Pick the system and optional sum suffix `Σ`; `encode` emits space-separated letter numbers (`/` between words), `decode` maps numbers back to letters.",
    tips: [
      "Digital-root systems are inherently non-injective—use context to pick from `(a|j|s)` candidate groups.",
    ],
  },

  graycode: {
    what: "Gray Code Text Codec: converts `UTF-8` bytes into a continuous bitstream and applies the reflected binary Gray transform where adjacent integer values differ by exactly `1` bit.",
    principle: "Encodes bit sequence $b_0 b_1 \\dots b_{n-1}$ by copying $g_0 = b_0$ and computing $g_i = b_i \\oplus b_{i-1}$ for $i \\ge 1$; decoding reverses sequentially via $b_0 = g_0,\\; b_i = g_i \\oplus b_{i-1}$ and packs `8`-bit chunks back into `UTF-8`.",
    usage: "`encode` outputs a `0`/`1` Gray-code string; `decode` ignores non-`0`/`1` separators and restores original text.",
    tips: [
      "If an `8`-bit-aligned binary string decodes to unreadable gibberish as plain ASCII, test one layer of Gray-code decoding.",
    ],
  },

  jefferson: {
    what: "Jefferson Disk / Bazeries Cylinder (1795): aligns plaintext along a stack of scrambled `26`-letter wheels ordered by a secret key, then reads another row at fixed `offset` as ciphertext.",
    principle: "Each disk holds a full permutation of `A-Z` mounted in the key sequence. Aligning plaintext letter $p_i$ on row `0` fixes every row; reading offset $o$ yields $c_i = \\mathrm{disk}_i[(\\mathrm{idx}_i(p_i) + o) \\bmod 26]$. Messages longer than the wheel count wrap into blocks automatically. Fixing `offset` as a parameter guarantees strict bidirectional reversibility (historically the recipient scanned all `25` rows by eye).",
    usage: "Configure `key` (`1`-based comma-separated wheel order), `disks` (one `26`-letter permutation per line; defaults to the Wikipedia `10`-disk example), and signed `offset`. Uppercase `A-Z` only.",
    tips: [
      "If `offset` is unknown, test `1`–`25` to spot the single readable row; the U.S. Army `M-94` (`25` aluminum disks) directly inherited this design.",
    ],
  },

  kryha: {
    what: "Kryha Mechanical Stepping-Disk Cipher (`Standard` / `Liliput`, Alexander von Kryha 1924): spring-driven concentric `26`-letter rings where an irregular multi-sector gear advances the inner cipher wheel.",
    principle: "Outer ring holds plaintext tabs, inner revolving ring holds ciphertext tabs. After each letter, the control gear rotates the inner ring by the next sector increment: early `Standard` machines used `17` sectors with effective step table `[7,6,7,5,6,7,6,8,6,10,5,6,5,7,6,5,9]` (raw tooth counts `+4`), summing to $\\sum s_j = 111 \\equiv 7 \\pmod{26}$. Because $\\gcd(111, 26) = 1$, the polyalphabetic period is $17 \\times 26 = 442$ (up to $52 \\times 26 = 1352$ on later `52`-stop adjustable screw wheels).",
    usage: "Configure `outer`/`inner` `26`-letter rings, comma-separated `sectors` (`1..25`), `startShift` (`0..25`), `startSector` (`1`-based), and `stepBefore`. Non-letters pass through without stepping.",
    tips: [
      "William Friedman's team famously broke a `1,135`-letter Kryha challenge by hand in `2` hours `41` minutes by exploiting the constant per-revolution progressive shift modulo `26`.",
      "Pocket-sized `Liliput` and desktop `Standard` machines interoperate identically under matching rings and sector schedules.",
    ],
  },

  lc4: {
    what: "LC4 (ElsieFour, Alan Kaminsky 2017, ePrint `2017/339`): modern hand-computable `AEAD` cipher using a `6×6` tile board and moving marker to provide both confidentiality and integrity, parent of `7×7` `LS47`.",
    principle: "Uses the `36`-symbol alphabet `#_23456789abcdefghijklmnopqrstuvwxyz` (omitting `0`/`1`), where each symbol $c$ has inherent coordinates $(r_{\\mathrm{ix}}(c), c_{\\mathrm{ix}}(c)) = (\\lfloor \\mathrm{val}(c)/6 \\rfloor, \\mathrm{val}(c) \\bmod 6)$.\n\nAt each character, read marker tile $M$ for offset $(r_m, c_m)$, compute ciphertext tile $x = S[(r_p + r_m) \\bmod 6,\\, (c_p + c_m) \\bmod 6]$ (subtracting on decrypt), right-shift plaintext row $r_p$ (carrying marker and adjusting $c_c$ modulo `6` if $r_c = r_p$), down-shift ciphertext column $c_c$ (carrying marker), and advance the marker by $x$'s inherent coordinates. Appending a `#`-prefixed tag authenticates the whole message via state avalanche.",
    usage: "Select `keyMode` (`raw` `36`-char board or `passphrase`), `nonceMode` (`separate` warm-up matching Appendix A or `inline` encrypted prefix), and optional `signature` tag (e.g., `#rubberduck`).",
    tips: [
      "Watch two subtle implementation traps: the marker rides along whenever its row/column shifts, and when $r_c = r_p$, column index $c_c$ increments modulo `6` before the column shift.",
    ],
  },

  m138a: {
    what: "M-138-A Sliding Strip Cipher (`CSP-845` / `CSP-1088`, U.S. Military 1935–1960s): flat interchangeable paper-strip successor to the `M-94` cylinder, built with all `25` authentic Alphabet Set No. `488` strips (`B1..Z25`).",
    principle: "Each paper strip prints a `26`-letter mixed alphabet twice (`52` chars) so aligning plaintext letter $i$ at column `0` exposes `25` shifted ciphertext columns $d \\in [1, 25]$. Encryption locates plaintext letter $i$ on strip `order[i mod m]` and reads right by `offset` $d$ modulo `26`; decryption shifts left by $d$.",
    usage: "Set `order` (unique comma-separated `1..N` indices or `B1..Z25`), `offset` (`1..25`, default `5`), `strips` (defaults to official Set `488`; accepts custom `26`/`52`-letter sets of `30+` strips), and `group5` formatting.",
    tips: [
      "Official Strip `17` (`R17`) contains a historical easter egg opening with `ARMYOFTHEUS` (`ARMYOFTHEUSZJXDPCWGQIBKLNV`).",
    ],
  },

  nema: {
    what: "NEMA (`Neue Maschine` Model 45 / `T-D`, Switzerland 1945–1992): ten-wheel electromechanical cipher machine replacing Swiss Enigma-K with four contact wheels, a movable reflector `UKW`, and five dedicated drive wheels.",
    principle: "Decouples electrical scrambling from mechanical stepping across `10` wheels (`UKW`, four `drive-contact` pairs `S1-C1`..`S4-C4`, and red entry wheel `ETW`). Stepping happens before lamp closure: drive discs sense notches at $+16 \\pmod{26}$ (`N0` at $+17 \\pmod{26}$ gating secondary bar `T2`), electrical wheels step backwards (`A → Z → Y`) with exact period $26^3 = 17576$. Signal bounces through `UKW`, making NEMA strictly reciprocal with zero fixed points.",
    usage: "Pick `model` (`war` `22/1` with wheels `A-F` and discs `12-15/17/18`, or `training` `23/2` with `16/19/20/21`), enter four `<drive>-<contact>` pairs in `rotors`, and enter the `10`-letter starting `key`. Encryption and decryption are identical.",
    tips: [
      "War (`K-Mob`) and Training (`Schulmaschine`) versions share `ETW`, `UKW`, and contact wheels `A-D`, differing in extra wheels `E`/`F` and notch discs.",
    ],
  },

  nihilistCipher: {
    what: "Nihilist Cipher (1880s Russian Narodnaya Volya): converts both plaintext and repeating keyword into two-digit `5×5` Polybius coordinates and adds them position-wise without carry.",
    principle: "1. Builds a keyed `5×5` Polybius square (`I`/`J` merged) mapping each letter to `11`–`55`.\n2. Maps plaintext and repeating encryption key into coordinate pairs.\n3. Outputs integer sums $c_i = p_i + k_{i \\bmod L}$ (yielding numbers in `22`–`110`, including three-digit sums like `55 + 51 = 106`). Decryption subtracts $k_{i \\bmod L}$ and looks up the grid.",
    usage: "Provide both `square keyword` and `encryption key`; `encode` emits space-separated numbers, `decode` accepts space/comma-separated numbers (`J` maps to `I`).",
    tips: [
      "A number stream ranging roughly `22`–`110` accompanied by two keywords is the textbook signature of `Nihilist`.",
    ],
  },

  pizzini: {
    what: "Pizzini Numeric Cipher: a fixed monoalphabetic letter-to-number substitution mapping `A..Z` sequentially onto the numbers `4..29`.",
    principle: "Replaces `A=4, B=5, ..., Z=29` (shifting `A1Z26` by `+3`). Encoding converts uppercase letters into digits; decoding splits and looks up valid codes in `4..29`.",
    usage: "`encode` converts `A-Z` letters into a numeric string; `decode` recovers letters from a `4..29` numeric string.",
    tips: [
      "A numeric sequence bounded between `4` and `29` (with no `1`, `2`, `3`) immediately points to `Pizzini` rather than `A1Z26`.",
    ],
  },

  railFence: {
    what: "Rail Fence (Zigzag) Transposition: classic geometric cipher dating to the American Civil War that distributes characters across `rails` rows in either `w` (zigzag) or `z` (columnar) pattern.",
    principle: "Writes characters across $r$ rails and reads row by row:\n\n- **`w` mode (zigzag)**: bounces $0 \\to 1 \\to \\dots \\to r - 1 \\to \\dots \\to 0$ with wave period $T = 2(r - 1)$ and optional initial `offset` modulo $T$.\n- **`z` mode (columnar)**: fills columns top-to-bottom so index $i$ goes to rail $i \\bmod r$ (no offset permitted).\n\nDecryption computes exact rail lengths from the path and re-interleaves characters losslessly.",
    usage: "Parameters: `rails` (`2..64`, default `2`), `mode` (`w` zigzag or `z` columnar), and `offset` (`w`-mode only, `0..64`, default `0`). Bidirectional.",
    tips: [
      "`w` and `z` modes match when `rails = 2` and diverge for `rails ≥ 3`; passing a nonzero `offset` in `z` mode raises an explicit error.",
    ],
  },

  rotSpecial: {
    what: "Arbitrary-Shift ROT Cipher: generalized cyclic Caesar rotation supporting any shift `N` across pure letters (`ROT13`), alphanumerics (`ROT18`), or `94` printable ASCII characters (`ROT47`).",
    principle: "Rotates each in-alphabet character by $(\\mathrm{idx} + \\mathrm{shift}) \\bmod n$ (`decode` applies $-\\mathrm{shift}$):\n\n- `letters` (default): `A-Z` and `a-z` independently modulo `26` (`shift=13` is `ROT13`).\n- `alnum`: letters modulo `26` and digits `0-9` modulo `10`.\n- `ascii94`: all printable ASCII `0x21..0x7E` modulo `94` (`shift=47` is `ROT47`).",
    usage: "Set `shift` (default `13`) and `alphabet` (`letters` / `alnum` / `ascii94`); `encode` shifts forward and `decode` reverses automatically.",
    tips: [
      "If punctuation and digits are scrambled alongside letters, switch straight to `ascii94` and test `shift=47` or enumerate shifts.",
    ],
  },

  routeCipher: {
    what: "Route Transposition Cipher: writes text row-by-row into a `cols`-wide matrix and reads out columns along a `snake` (boustrophedon) or `vertical` path without modifying any character.",
    principle: "Fills `grid[r][c] = text[r * cols + c]`, then traverses columns either top-to-bottom uniformly (`vertical`) or alternating down/up on even/odd columns (`snake`). Preserves spaces, punctuation, and Unicode characters for `100%` lossless round-trips.",
    usage: "Set column count `cols` (default `5`) and `route` (`snake` or `vertical`); `encode` and `decode` are exact inverses.",
    tips: [
      "When character frequencies match plaintext exactly and hints mention a matrix, columns, or snake path, enumerate `cols` values dividing (or near) the length.",
    ],
  },

  rs44: {
    what: "Rasterschlüssel 44 (`RS44`, Walter Fricke 1944): WWII German Wehrmacht perforated `24×25` (`600`-cell) manual stencil transposition with `10` open cells per row, variable start cell, and dynamic start column.",
    principle: "Per the March 1944 OKW manual:\n\n1. A `24×25` stencil contains `10` open white cells (`.`) and `15` blocked cells (`#`) per row (`240`-letter single-grid capacity), labeled by `aa..ee` digraphs and daily column numbers `1..25`.\n2. Write plaintext left-to-right into open cells starting at `(startRow, startCol)`, wrapping back to row `1`.\n3. Read filled cells top-to-bottom by column numbers cycling from `readStart` $N$ ($N, N + 1, \\dots, 25, 1, \\dots, N - 1$); historically $N$ was derived from the digit sums of message minutes and letter count.",
    usage: "Parameters: `stencil` (`.`/`#` grid, customizable), `colOrder` (`1..N` permutation), `startRow`/`startCol` (digits or `aa..ee`), `readStart`, and optional `minutes` (`0..59`) for authentic OKW derivation. Emits `5`-letter groups.",
    tips: [
      "Varying both start cell and start column forced Bletchley Park to need ~`40`-letter cribs and up to two weeks per daily sheet; paste challenge-specific templates into `stencil`.",
    ],
  },

  scytale: {
    what: "Spartan Scytale Transposition (5th–7th century BCE): ancient Greek baton cipher wrapping a leather strip around a rod of fixed diameter; implemented as rectangular row-write / column-read transposition.",
    principle: "Historically documented by Plutarch (*Life of Lysander*), wrapping the strip around an identical rod realigns the message. Mathematically writes rows into a rectangle and reads columns, keeping `|` cell padding:\n\n- `keyMode = column`: `column` sets the number of columns (rod circumference).\n- `keyMode = perCol`: `column` sets characters per column (row count).\n\nDecoding preserves every grid cell rather than stripping real trailing `|` characters, because ciphertext carries no original-length metadata.",
    usage: "Set positive safe integer `column` (default `2`) and `keyMode` (`column` or `perCol`). Padded ciphertext length must be divisible by the key; non-empty grid limit is `1,000,000` cells.",
    tips: [
      "When rod width is unknown, test integer divisors of the ciphertext length as `column`.",
    ],
  },

  secom: {
    what: "SECOM Cold-War Manual Cipher: VIC-family pencil-and-paper cipher deriving all keys from one `20+`-letter passphrase via modulo-`10` chain addition, paired with an `ESTONIA` three-blank checkerboard and double (standard + disrupted) transposition.",
    principle: "Per Dirk Rijmenants's specification:\n\n1. Splits the first `20` passphrase letters into two `10`-letter halves, ranks each (`1..9, 0`) into $E_1, E_2$, adds them modulo `10` (no carries) for a `10`-digit seed, and expands `50` digits (`5×10`) via lagged-Fibonacci modulo-`10` chain addition.\n2. Ranks row `5` ($1 < \\dots < 9 < 0$) for checkerboard header $S$, forms column key $(E_2 + S) \\bmod 10$ to read the `50`-digit keystream, and scans row `5` right-to-left summing distinct digits $> 9$ to slice transposition widths $w_1, w_2$ and keys $K_1, K_2$.\n3. Encodes `A-Z`, `0-9`, and space (`*`) on the `ESTONIA` three-blank checkerboard, then applies standard ($K_1$) and triangular disrupted ($K_2$) columnar transpositions.",
    usage: "Enter `phrase` ($\\ge 20$ ASCII letters; defaults to `MAKE NEW FRIENDS BUT KEEP THE OLD`) and `mnemonic` (`7` distinct letters; default `ESTONIA`). Emits `5`-digit groups with lossless round-trip of letters, digits, and spaces.",
    tips: [
      "Unlike `VIC`, `SECOM` needs no date, personal number, or `5`-digit indicator group, and directly encodes digits/spaces without triplicate escaping.",
    ],
  },

  skipCipher: {
    what: "Skip Cipher (`Chiffre par saut`): fixed-stride modular transposition reading every $s$-th character cyclically around a length-$N$ string until every position is visited once.",
    principle: "Visits positions $(i + j \\cdot s) \\bmod N$ for $j = 0, \\dots, N - 1$. The mapping is a bijection if and only if $\\gcd(s, N) = 1$; otherwise positions repeat and characters are dropped (e.g., `SKIP` with stride `2` gives `SISI`). This tool strictly rejects non-coprime strides.",
    usage: "Set `skip` stride $s$ (coprime with filtered length $N$), `0`-based `start` index $i$, and `chars` filter (`alnum` or `all`). Keep `chars` identical across `encode` and `decode`.",
    tips: [
      "If a stride is rejected for sharing a factor with $N$, check whether toggling `chars` between `alnum` and `all` changes $N$ to become coprime.",
    ],
  },

  solitaire: {
    what: "Solitaire Playing-Card Stream Cipher (`Pontifex`, Bruce Schneier 1999): manual stream cipher designed for Neal Stephenson's *Cryptonomicon* generating a `1..26` keystream from a `54`-card deck.",
    principle: "Cards `1..52` plus Joker `A` (`53`) and Joker `B` (`54`) evolve before each keystream letter in four steps: move `A` down `1`, move `B` down `2`, triple-cut around both jokers, and count-cut by the bottom card value. The `(topCard + 1)`-th card value (skipping jokers) modulo `26` adds to plaintext modulo `26` on encrypt and subtracts on decrypt.",
    usage: "Optionally supply `keyword` to key-shuffle the initial deck (blank uses ordered deck); processes letters only (`encode`/`decode`).",
    tips: [
      "A fixed keyword produces an identical deterministic keystream—match exact starting alignment when checking vectors.",
    ],
  },

  straddleCheckerboard: {
    what: "Straddling Checkerboard: classic espionage variable-length digit substitution encoding `8` frequent letters as single digits and remaining characters as two-digit prefixed codes—self-delimiting without spaces.",
    principle: "A `3×10` grid places `8` frequent letters (default `ATONESIR`) on row `0` leaving two blank prefix columns (default `2` and `6`), which label rows `2` and `6` (`10` symbols each). Single digits other than `2`/`6` decode directly to row `0`; encountering `2` or `6` consumes the next digit as a column index, mirroring Huffman prefix coding.",
    usage: "Configure top-row letters (`ATONESIR`), two blank prefix digits (`2`/`6`), and `20` lower-row symbols; `encode` outputs a continuous digit stream and `decode` self-delimits back to text.",
    tips: [
      "Historically paired with a one-time pad (`OTP`) or double transposition (`VIC`/`SECOM`) after compressing plaintext into digits.",
    ],
  },

  threeSquare: {
    what: "Three-Square Cipher: polygraphic cipher using three `5×5` keyed squares to encipher every plaintext digraph (`2` letters) into a ciphertext trigraph (`3` letters, `50%` expansion).",
    principle: "Locates $(P_1, P_2)$ at $(r_1, c_1)$ in $S_1$ and $(r_2, c_2)$ in $S_2$, sets middle ciphertext letter $B = S_3[r_1][c_2]$, chooses any $A$ in column $c_1$ of $S_1$, and chooses any $C$ in row $r_2$ of $S_2$. Decryption recovers $P_1 = S_1[r_B][c_A]$ and $P_2 = S_2[r_C][c_B]$ uniquely regardless of which homophones $A, C$ were chosen.",
    usage: "Enter `key1`, `key2`, `key3` (defaults `ONE`/`TWO`/`THREE`), `alphabet` (`noz`, `ij`, or `noq`), and homophone selector `pick` (`rotate` cycles by block index $\\bmod 5$; `top` picks `0`). Odd plaintexts pad with `X`; ciphertext length must divide `3`.",
    tips: [
      "Always emits a `3`-multiple ciphertext length with at most `25` distinct letters and flat `IC`, distinguishing it from `2→2` Four-Square and Two-Square.",
    ],
  },

  trilitere: {
    what: "Trilitère Cipher: ternary sibling of Bacon's cipher replacing every letter (and space) with a `3`-symbol trigram over three symbols (default `A`/`B`/`C`, $3^3 = 27$).",
    principle: "Counts `0..26` in base `3` (`A=0, B=1, C=2`): `base3` maps `A=AAA .. Z=CCB` and space `= CCC`; `base3space` shifts by one so space `= AAA` and `A=AAB .. Z=CCC`. Any `3` distinct symbols (such as `012` or `123`) can substitute for `ABC`.",
    usage: "Pick `variant` (`base3` or `base3space`) and `symbols` (default `ABC`). Decoding accepts whitespace between trigrams and strictly requires total symbol count divisible by `3`.",
    tips: [
      "Like Bacon's cipher, trigrams are often hidden typographically across three font styles; structurally isomorphic to `Kenny` speak.",
    ],
  },

  twosquare: {
    what: "Two-Square Cipher (Double Playfair): reciprocal digraph substitution over two `5×5` keyword squares arranged horizontally or vertically.",
    principle: "Builds two `5×5` squares (`I/J` merged or `Q` omitted). In vertical layout, locates `a` in top square `(r1, c1)` and `b` in bottom square `(r2, c2)`: same column passes through unchanged, otherwise swaps columns to `top[r1][c2]` and `bottom[r2][c1]` (horizontal layout swaps rows instead). Symmetric geometry makes encryption and decryption identical.",
    usage: "Enter `keyword1`, `keyword2`, orientation (`vertical`/`horizontal`), and `25`-letter rule; odd plaintexts pad with `X`. Reciprocal (`encode == decode`).",
    tips: [
      "Same-column (vertical) or same-row (horizontal) pairs remaining unchanged is a signature property of Two-Square.",
    ],
  },

  yuanYin: {
    what: "Vowel-Group Numeric Cipher (`YuanYin`): maps the `5` vowels `a/e/i/o/u` to single digits `1..5` and each consonant to a two-digit code combining its preceding vowel group and offset (`b=11 .. z=55`).",
    principle: "Assigns `a=1, e=2, i=3, o=4, u=5`, then numbers consonants following each vowel as two digits (`b=11, c=12, d=13`, `f=21, g=22, h=23`, ..., `z=55`). Delimited tokens map cleanly one-to-one in both directions.",
    usage: "Paste space-, comma-, or dot-delimited `1`- and `2`-digit numbers in `decode`, or text in `encode` (configurable delimiter, default space).",
    tips: [
      "A stream of `1`- and `2`-digit tokens whose leading digits only ever lie in `1..5` strongly suggests the vowel cipher.",
    ],
  },

  baiJiaXing: {
    what: "Hundred Family Surnames Encoding (`BaiJiaXing`): replaces each of the `64` standard `Base64` characters with a classic Chinese surname (`赵`, `钱`, `孙`, `李`, ...).",
    principle: "First applies standard `Base64` to the input bytes, then substitutes each Base64 character one-to-one via a fixed `64`-surname lookup table (plus padding markers). Decoding maps surnames back to Base64 and decodes.",
    usage: "Paste a string of Chinese surnames in `decode` to recover plaintext, or enter text in `encode`.",
    tips: [
      "A dense sequence of common surnames forming no coherent names is almost certainly `Base64` disguised with `baiJiaXing`.",
    ],
  },

  countingRods: {
    what: "Ancient Chinese Counting Rods (`U+1D360..U+1D371`): decimal positional numeral system alternating vertical (`𝍠–𝍨`) and horizontal (`𝍩–𝍱`) rod digits with `〇` (`U+3007`) for zero.",
    principle: "Following *Sunzi Suanjing* (\"one is vertical, ten is horizontal\"), odd right-to-left places (units, hundreds, ...) use vertical forms `U+1D360..U+1D368` and even places (tens, thousands, ...) use horizontal forms `U+1D369..U+1D371` so adjacent digits never blur on a counting board (e.g., `231 → 𝍡𝍫𝍠`, `5089 → 𝍭〇𝍰𝍨`).",
    usage: "Enter space-separated non-negative decimal integers to `encode`, or paste counting-rod numerals to `decode` (accepts either orientation at any position and `〇` for zero).",
    tips: [
      "Unrelated to European Scouting's `scoutStick` (`code-chinois`), which is a vowel/consonant stick cipher for Latin letters.",
    ],
  },

  foyu: {
    what: "Buddha-Speak Encoding (`keyfc` / `TudouCode V1`): wraps `UTF-16LE` plaintext inside fixed-key `AES-256-CBC` and maps ciphertext bytes onto a `128`-character Buddhist-sutra alphabet prefixed with `佛曰：`.",
    principle: "Encodes input as `UTF-16LE` with `PKCS#7` padding, encrypts with a publicly hardcoded `AES-256-CBC` key, and maps byte values `0..127` to `128` sutra characters while prefixing high-bit bytes (`128..255`) with randomized marker characters. Because the key is public, it provides obfuscation only, not real secrecy.",
    usage: "Enter text to `encode` or paste ciphertext starting with `佛曰：` to `decode` (`V2` format is unsupported; randomized markers cause literal outputs to vary per run).",
    tips: [
      "Empty input produces only the prefix `佛曰：`, which decoding rejects; legacy non-AES Base64-sutra variants are a separate scheme.",
    ],
  },

  hajimiCode: {
    what: "Hajimi Ternary Obfuscator (`哈基米加密`): encodes each `UTF-16` code unit as `6`/`9`/`12` base-`3` digits over `哈`/`基`/`米` with a `3`-character randomized shift header—obfuscation, not cryptographic encryption.",
    principle: "Pads each `UTF-16` code unit (`0..65535`) to `6`, `9`, or `12` ternary digits (bucket `0`/`1`/`2`), picks a random shift $s \\in [0, 8]$ (plus optional key `charCode` decimal digits), right-rotates the ternary digits, and prepends header `[floor(s/3), s mod 3, (bucket + s) mod 3]`, producing `9`/`12`/`15` symbols per character.",
    usage: "Paste the `哈`/`基`/`米` string in `decode` (leave key blank first, or supply the challenge key; any `3`-character custom alphabet works). Every `encode` run emits a different string due to the random shift.",
    tips: [
      "A string made exclusively of `3` symbols whose length is divisible by `3` is the hallmark of `hajimiCode`; there is no checksum, so check whether decoded output is readable text.",
    ],
  },

  huoxingwen: {
    what: "Martian Text (`Huoxingwen` / 火星文): early Chinese internet stylization substituting common simplified characters with visually similar rare, traditional, or phonetic lookalike characters.",
    principle: "Maps simplified/traditional characters across built-in lookup tables of several thousand lookalike glyphs. Because multiple simplified characters can collide onto the same stylized glyph, decoding is best-effort rather than strictly lossless.",
    usage: "`encode` converts standard Chinese into Martian text; `decode` maps recognizable Martian glyphs back to simplified Chinese, leaving unmapped characters untouched.",
    tips: [
      "Expect minor character drift on decode where multiple source characters share a single lookalike glyph.",
    ],
  },

  jianfan: {
    what: "Simplified ↔ Traditional Chinese Converter (`JianFan`): performs character-by-character conversion between Simplified and Traditional Chinese across ~`2800` common characters.",
    principle: "Applies a fixed one-to-one mapping table between simplified and traditional Unicode code points; ASCII, punctuation, and unlisted rare characters pass through unchanged.",
    usage: "`encode` converts Simplified → Traditional; `decode` converts Traditional → Simplified.",
    tips: [
      "Does not perform phrase-level disambiguation for one-to-many pairs (e.g., `后/後` or `里/裡`), mapping deterministically via the table entry.",
    ],
  },

  makkaPakka: {
    what: "Makka Pakka Encoding: maps each character onto playful *In the Night Garden* Chinese catchphrases (`玛卡巴卡`, `阿巴雅卡`, ...) delimited by the character `轰`.",
    principle: "Substitutes supported characters with fixed onomatopoeic Chinese phrases each ending in `轰`. Decoding splits on `轰` and performs greedy longest-phrase lookup to restore characters (unsupported symbols are dropped on encode).",
    usage: "Paste a `轰`-delimited Makka Pakka string in `decode`, or plain text in `encode`.",
    tips: [
      "Repeated occurrences of `轰` act as exact character-token boundaries.",
    ],
  },

  stemBranch: {
    what: "Sexagenary Stem-Branch Encoding (`天干地支`): uses the `60` traditional Chinese Heavenly Stem + Earthly Branch pairs (`甲子` .. `癸亥`) as a base-`60` big-integer alphabet.",
    principle: "Combines the `10` Heavenly Stems and `12` Earthly Branches into `60` unique two-character tokens. Treats input `UTF-8` bytes as one big-endian integer and converts to base `60`, emitting an even number of Chinese characters.",
    usage: "Paste an even-length stem-branch string (e.g., `己巳壬申辛酉`) in `decode`, or enter text in `encode`.",
    tips: [
      "Always an even character count made strictly of valid stem+branch pairs (`甲子`, `乙丑`, ...); fundamentally identical to `Base58`/`Base62` with radix `60`.",
    ],
  },

  xiongyue: {
    what: "XiongYue Bear-Speak (`熊曰`): compresses `UTF-8` text with raw `DEFLATE`, packs it via `Base91`, maps values `0..90` to `91` Chinese bear-speak characters, reverses the string, and prepends `熊曰：呕`.",
    principle: "Pipeline: `UTF-8 → raw DEFLATE → Base91 (13/14-bit packing) → 91-char dictionary → reverse → prepend \"熊曰：呕\"`. Decoding reverses every stage cleanly and interoperates with Python implementations despite minor deflate-level byte differences.",
    usage: "`encode` produces a `熊曰：呕...` string; `decode` strips the header and recovers the original text.",
    tips: [
      "The marker `呕` immediately after `熊曰：` is required—omitting it triggers a missing-header error.",
    ],
  },

  zakoCode: {
    what: "Zako Code (Open-Source Base8): converts the full `UTF-8` byte sequence as one big integer into base `8` over the `8`-symbol alphabet `可/是/杂/鱼/哦/🥵/♥/~` (distinct from the closed-source keyed `AES-GCM` official site).",
    principle: "Packs big-endian bytes into $N = \\sum b_i \\cdot 256^{n-1-i}$, repeatedly divides by `8` mapping remainders $r \\in [0, 7]$ through the `8`-character table, and reverses; decoding reverses via Horner accumulation $N \\leftarrow 8N + v_i$. Because it uses whole-string big-integer arithmetic, leading `0x00` bytes are not preserved.",
    usage: "`encode` outputs an `8`-symbol Zako string; `decode` restores `UTF-8` text and flags any out-of-alphabet character explicitly. Use the official keyed op if a challenge provides a password.",
    tips: [
      "Differs from `ohou` (fixed `3` chars/byte Base7) and from the keyed `AES-256-GCM` official variant.",
    ],
  },

  crc32Collision: {
    what: "CRC-32 Short-Plaintext Collision Brute-Forcer: exhaustively searches short strings ($\\le 5$ bytes) matching a target IEEE/ZIP `CRC-32` checksum using table-driven incremental DFS.",
    principle: "Uses reflected `CRC-32/ISO-HDLC` (`0xEDB88320`, `init=xorOut=0xFFFFFFFF`) and maintains the running CRC register along the DFS tree (~`8×` faster than recomputing prefixes). Printable ASCII requires $95^4 \\approx 8.15 \\times 10^7$ checks at `4` bytes and is hard-capped at `5` bytes in-browser.",
    usage: "Enter target `CRC-32` (`0x414fa339` or `414fa339`), choose charset (`ascii` / `alnum` / `digits`) and max length (default `4`, cap `5`), and run.",
    tips: [
      "For arbitrary `4`-byte non-printable patches use instant `crc32Reverse`; for `6+` byte cracking use offline `hashcat` or C.",
    ],
  },

  zipBrute: {
    what: "ZIP `ZipCrypto` Weak-Password Verifier: rapidly tests built-in dictionaries, custom wordlists, or short numeric masks against legacy PKWARE `ZipCrypto` encryption headers.",
    principle: "`ZipCrypto` prepends a `12`-byte encryption header whose final `1`–`2` check bytes validate a password in microseconds **without decrypting the archive payload**. Supports numeric masks up to `6` digits (`10^6` tries); does not support `WinZip AES` or `bkcrack` known-plaintext attacks.",
    usage: "Drop a `ZIP` file (or paste `hex`/`Base64`), select `numeric` (default `4`, cap `6`), built-in wordlist, or custom wordlist (one per line), and run to find candidate passwords.",
    tips: [
      "Single-byte header checks carry a $1/256$ false-positive rate—always confirm by extracting the archive; for large wordlists extract hashes with `zip2john` and run `hashcat`/`John`.",
    ],
  },

  zipCrc32Brute: {
    what: "ZIP Stored-Entry CRC-32 Content Brute-Forcer: recovers tiny `method=0` (Stored) ZIP entry contents ($\\le 6$ bytes) directly from their known `CRC-32` without cracking the archive password.",
    principle: "Runs incremental DFS over reflected `CRC-32/ISO-HDLC` (`0xEDB88320`) across the chosen charset up to length `6` (aborting search spaces exceeding $10^9$ candidates to protect browser responsiveness).",
    usage: "Supply target `CRC-32` (`0x3610a686` or `3610a686`), select charset (`lower`/`upper`/`digits`/`alnum`/`printable`/`custom`) and min/max length (`≤ 6`), and run.",
    tips: [
      "Classic CTF misc shortcut: tiny `4`–`6` byte encrypted ZIP entries can be recovered purely from their central-directory `CRC-32` and uncompressed size.",
    ],
  },

  eccWeaknessAudit: {
    what: "Unified SM2 & NIST/SECG Elliptic-Curve Weakness Auditor: auto-extracts public keys, recommends applicable attacks live, and executes `8` curve-verified private-key, nonce, and ciphertext recovery vectors.",
    principle: "Supports `sm2p256v1`, NIST `P-224`/`256`/`384`/`521`, and `secp256k1` from compressed `02/03`, uncompressed `04`, raw $x \\parallel y$, `Base64`, `SPKI PEM`, or `X.509 PEM/DER` inputs, verifying every recovered scalar $d$, share $d_2$, nonce $k$, or plaintext via $[d]G$ or `SM3 C3`.\n\nCovers `ECDSA`/`SM2` nonce reuse (`rrss_d`, including automatic `low-s` sign-flip trials for $s \\le n/2$ and SM2 check $r_1 - e_1 \\equiv r_2 - e_2 \\pmod n$), r-omitted SM2 fixed-`k` (`eess_d`), affine nonces $k_2 = a k_1 + b$ (`linear_k_d`), known-`k` (`rsk_d`), known-`d` (`rsd_k`), two-party SM2 collaborative signing (`k3=k2`, `rsd1_d2`), and ASN.1/raw SM2 ciphertext inspection with bounded weak-`k` search.",
    usage: "Fill parameters directly or paste JSON, `PEM`, `X.509`, or SM2 ciphertext into the main input. `curve=auto` infers the curve; `mode=recommend` previews readiness without searching; `mode=auto` executes applicable vectors (`maxKRange=100000` default cap).",
    tips: [
      "Never apply ECDSA's $r_1 = r_2$ check to SM2—SM2 nonce reuse satisfies $r_1 - e_1 \\equiv r_2 - e_2 \\pmod n$ instead.",
      "For `ECDSA`, automatic $\\pm s_1, \\pm s_2$ testing handles `low-s` normalization and validates uniqueness via $[k]G_x \\equiv r \\pmod n$.",
    ],
  },

  ecdsaReuseK: {
    what: "ECDSA Nonce Reuse Attack: recovers the shared nonce $k$ and private key $d$ from two ECDSA signatures with identical $r$ across `secp256k1`, `secp256r1` (`P-256`), or custom curves.",
    principle: "From $s_1 \\equiv k^{-1}(z_1 + r d) \\pmod n$ and $s_2 \\equiv k^{-1}(z_2 + r d) \\pmod n$, subtracting eliminates $r d$:\n\n$$k = (z_1 - z_2)(s_1 - s_2)^{-1} \\bmod n, \\qquad d = (s_1 k - z_1) r^{-1} \\bmod n$$\n\nEvaluates all four $\\pm s_1, \\pm s_2$ sign combinations to handle `low-s` normalization; supplying `(Qx, Qy)` automatically checks $[d]G = Q$ to pick the exact private key.",
    usage: "Select curve (`secp256k1` / `secp256r1` / `custom`) and enter shared `r`, `s1`, `s2`, and message hash integers `z1`, `z2` (decimal or `0x` hex), plus optional `Qx`/`Qy`.",
    tips: [
      "Identical `r` values across two distinct messages prove nonce reuse—the exact vulnerability that broke the PlayStation 3 firmware key.",
    ],
  },

  hashDictCrack: {
    what: "Weak-Password Hash Dictionary Checker: demonstrates dictionary cracking against `MD5`, `SHA-1`, `SHA-256`, `NTLM`, and `SM3` using built-in weak passwords, short digits, or calendar dates.",
    principle: "Generates candidate plaintexts (top `300` weak passwords, digits $0 \\sim 10^N - 1$, or `1970`–`2030` dates) and hashes them via synchronous JS (`MD5`/`NTLM`/`SM3`) or WebCrypto (`SHA-1`/`SHA-256`) with a `2`-million-attempt browser guard.",
    usage: "Paste the target hex digest, select algorithm (`auto` picks `32→MD5`, `40→SHA-1`, `64→SHA-256`; choose `NTLM` or `SM3` explicitly), dictionary source, and digit limit.",
    tips: [
      "Both `NTLM` (`32 hex`) and `SM3` (`64 hex`) share lengths with `MD5`/`SHA-256` and must be selected explicitly.",
    ],
  },

  hmacKeyBrute: {
    what: "HMAC Weak-Key Dictionary Checker: brute-forces a dictionary of common passwords and short numbers against a known `(message, HMAC)` pair—tailored for weak `JWT HS256` secrets.",
    principle: "Evaluates `HMAC(candidateKey, message)` across built-in common passwords and digits using `SHA-1`, `SHA-256`, `SHA-384`, `SHA-512`, or `SM3` (RFC 2104 `64`-byte `ipad`/`opad`) until the output matches the target digest.",
    usage: "Enter the message (for JWTs, `base64url(header).base64url(payload)`), target HMAC, and hash algorithm.",
    tips: [
      "Once a weak `JWT HS256` secret is recovered, you can immediately forge valid admin tokens.",
    ],
  },

  // ===== Batch 4: crypto / data / esolang / fancy =====
  lllAttack: {
    what: "LLL Lattice Basis Reduction (`Lenstra–Lenstra–Lovász`): exact `BigInt` rational LLL solver featuring built-in Merkle–Hellman low-density knapsack cracking and general integer-matrix short-vector reduction.",
    principle: "Implements Cohen Algorithm `2.6.3` with exact rational Gram–Schmidt arithmetic (zero floating-point drift), alternating size reduction ($|\\mu_{i,j}| \\le 1/2$) and Lovász swaps to produce a short basis vector within $2^{(n-1)/2} \\lambda_1$.\n\n- **Knapsack (`CJLOSS`)**: Encodes $\\sum m_i \\beta_i = c$ into an $(n + 1) \\times (n + 1)$ lattice; whenever density $d = n / \\log_2(\\max \\beta_i) < 0.9408$, LLL recovers a $\\pm 1$ short vector exposing all `0`/`1` plaintext bits.",
    usage: "`knapsack` mode takes comma-separated public weights `β` and ciphertext `c` (multi-block supported); `general` mode takes an integer matrix (newline/semicolon rows, space/comma columns) and parameter `δ` (`3/4` or `0.99`).",
    tips: [
      "Try raising `δ` to `0.99` if default `3/4` misses a borderline lattice vector; general mode handles HNP and small-root Coppersmith lattices as well.",
    ],
  },

  prngAttack: {
    what: "PRNG State & Parameter Recovery (`LCG` + `MT19937`): recovers unknown `LCG` modulus/multiplier/increment from consecutive outputs, or untempers `624` consecutive `32`-bit `MT19937` (Python `random`) outputs to predict all future values.",
    principle: "- **LCG** ($x_{n+1} = (a x_n + c) \\bmod m$): forms differences $t_n = x_{n+1} - x_n$ and determinants $u_n = t_{n+2} t_n - t_{n+1}^2 \\equiv 0 \\pmod m$, recovers $m = \\gcd(|u_0|, |u_1|, \\dots)$ ($\\ge 5$ outputs recommended), then computes $a = t_1 t_0^{-1} \\bmod m$ and $c = (x_1 - a x_0) \\bmod m$.\n- **MT19937**: inverts the `4`-step bit-shift/mask `temper` transform (`11`/`7`/`15`/`18`) on `624` outputs to rebuild the exact internal `624`-word state and runs `twist` to predict output `625+`.",
    usage: "Choose `lcg` (one integer per line, optional known `m`) or `mt19937` (exactly `624` consecutive `32`-bit outputs); outputs recovered parameters/state, validation, and predictions.",
    tips: [
      "Common LCG moduli include $2^{31}$ (`glibc`), $2^{32}$, $2^{48}$, and $2^{64}$; if the difference `GCD` is a multiple/divisor of the true modulus, supply `m` explicitly.",
    ],
  },

  rsaBatchGcd: {
    what: "RSA Batch Common-Factor Factorization (`Batch GCD`): computes pairwise GCDs across multiple RSA moduli $N_i$ to simultaneously factor any pair sharing a prime factor due to weak entropy.",
    principle: "When two distinct moduli $N_i = p q_1$ and $N_j = p q_2$ accidentally reuse prime $p$, one Euclidean call immediately factors both: $p = \\gcd(N_i, N_j) > 1,\\; q_1 = N_i / p,\\; q_2 = N_j / p$. Performs exact $O(k^2)$ pairwise GCDs suited for CTF key batches.",
    usage: "Paste at least `2` decimal RSA moduli `N` (newline- or comma-separated); outputs every factorable pair along with `p`, `q1`, `q2` and product verification.",
    tips: [
      "Feed recovered `(p, q)` directly into `rsaParams` to derive private exponent `d`.",
    ],
  },

  rsaBonehDurfee: {
    what: "RSA Boneh–Durfee Small-Private-Key Bound Checker: extends Wiener's $d < N^{0.25}$ threshold up to $d < N^{0.292}$ via Coppersmith-style bivariate lattice reduction.",
    principle: "Rewrites $e d = 1 + k \\varphi(N)$ as a bivariate modular polynomial $f(x, y) \\equiv 0 \\pmod e$ whose small roots are recoverable via `LLL` whenever $d < N^{1 - 1/\\sqrt{2}} \\approx N^{0.292}$ without factoring $N$. This op checks whether your parameters fall inside the attackable bound and documents the lattice construction (full high-dimensional solving runs in SageMath).",
    usage: "Enter `e`, `N`, and optional bit-length bound for `d` to check $d < N^{0.292}$ feasibility.",
    tips: [
      "Always run `rsaWiener` first; if Wiener fails yet `e` is nearly as large as `N`, the key likely sits in the Boneh–Durfee zone $[N^{0.25}, N^{0.292}]$.",
    ],
  },

  rsaDpDqLeak: {
    what: "RSA `dp` / `dq` CRT-Leak Attack: directly extracts prime factor $p$ and full private key $d$ without factoring $n$ whenever CRT exponent $d_p = d \\bmod (p - 1)$ leaks.",
    principle: "Because $e \\cdot d_p \\equiv 1 \\pmod{p - 1}$, Fermat's little theorem implies $p \\mid (g^{e \\cdot d_p} - g)$ for any base $g$ (e.g., `2`), yielding $p = \\gcd((g^{e \\cdot d_p} \\bmod n) - g,\\, n)$ with overwhelming probability, followed by $q = n / p$ and $d = e^{-1} \\bmod \\varphi(n)$.",
    usage: "Enter `e`, `n`, `dp` (and optional `dq` for cross-checking); outputs `p`, `q`, and full private key `d`.",
    tips: [
      "Look for leaked `dp`/`dmp1` or `dq`/`dmq1` CRT components; when `e` is small you can also enumerate $1 \\le k < e$ in $e \\cdot d_p - 1 = k(p - 1)$.",
    ],
  },

  rsaLsbOracle: {
    what: "RSA LSB Parity Oracle Attack: recovers an entire plaintext bit-by-bit in $\\lceil \\log_2 n \\rceil$ queries whenever a server leaks only the least significant bit (parity) of decrypted ciphertexts.",
    principle: "Exploits RSA multiplicative homomorphism: querying $c \\cdot (2^k)^e \\bmod n$ decrypts $2^k m \\bmod n$. Because $n$ is odd, wrapping past $n$ flips parity from even to odd, halving the valid interval for $m$ on every query until $m$ is uniquely pinned.",
    usage: "Provide `n`, `e`, and ciphertext `c` (plus optional `m` for local simulation); demonstrates exact rational bisection recovery of plaintext.",
    tips: [
      "Use exact rational arithmetic—never floating-point—for interval bounds to avoid rounding errors in the last few bytes.",
    ],
  },

  rsaPollard: {
    what: "Pollard's Rho Factorization: probabilistic cycle-finding factorization that splits composite integers containing small-to-medium prime factors far faster than trial division.",
    principle: "Iterates $x_{i+1} = (x_i^2 + c) \\bmod n$ with Floyd's tortoise-and-hare cycle detection; upon finding $x_i \\equiv x_j \\pmod p$, computes $\\gcd(|x_i - x_j|, n)$ to extract nontrivial factor $p$ in expected $O(p^{1/2})$ steps.",
    usage: "Enter composite decimal integer `n` in the main input to extract prime factors.",
    tips: [
      "If both factors are large and close together, switch to `rsaFermat`; if `p - 1` is smooth, try `rsaPollardPm1`.",
    ],
  },

  rsaPollardPm1: {
    what: "Pollard $p - 1$ Smoothness Factorization: rapidly factors RSA modulus $N$ whenever some prime factor $p$ has a $B$-smooth $p - 1$ (all prime-power factors of $p - 1$ are $\\le B$).",
    principle: "Sets $M = \\prod_{q \\le B} q^{\\lfloor \\log_q B \\rfloor}$ so $(p - 1) \\mid M$. By Fermat's little theorem $a^M \\equiv 1 \\pmod p$, making $\\gcd(a^M - 1, N)$ reveal $p$. If $\\gcd = 1$, raise $B$; if $\\gcd = N$, lower $B$ or change base $a$.",
    usage: "Enter modulus `N` (newline- or comma-separated), base `a` (default `2`), and smoothness bound `B` (e.g., `1000`/`10000`).",
    tips: [
      "Choosing strong primes (large factors in both $p - 1$ and $p + 1$) defends against $p - 1$ and $p + 1$ attacks.",
    ],
  },

  bsonParse: {
    what: "BSON Binary Document Parser: decodes MongoDB's binary JSON wire format (`BSON`) into structured fields with explicit type annotations (`ObjectId`, `UTC Date`, `int32`/`int64`, binary, nested docs).",
    principle: "Reads the `4`-byte little-endian document length, iterates `typeByte + CStringKey + typedValue` elements (`0x02` string, `0x07` `12`-byte ObjectId, `0x09` timestamp, `0x10` int32, `0x12` int64), and validates the terminating `0x00` byte.",
    usage: "Paste `BSON` bytes as `hex` or `Base64` to view the decoded document tree and field types.",
    tips: [
      "A `4`-byte little-endian total length at offset `0` paired with a trailing `0x00` byte is the quickest signature of `BSON` in dumps.",
    ],
  },

  btcAddressIdent: {
    what: "Bitcoin Address Classifier & Checksum Validator: identifies `P2PKH` (`1...`), `P2SH` (`3...`), `SegWit` (`bc1q...`), and `Taproot` (`bc1p...`) addresses, determining network and checksum validity.",
    principle: "Validates legacy `1`/`3` addresses via `Base58Check` (`4`-byte double-`SHA-256` checksum) and modern `bc1` addresses via `Bech32`/`Bech32m` BCH checksums, distinguishing mainnet from testnet prefixes.",
    usage: "Paste a Bitcoin address to inspect its script type, network (`mainnet`/`testnet`), and checksum verdict.",
    tips: [
      "A failing checksum usually indicates either a transcription typo or a challenge that modified characters intentionally.",
    ],
  },

  cborParse: {
    what: "CBOR Binary Parser (`RFC 8949`): decodes Concise Binary Object Representation payloads widely used in `WebAuthn`/`FIDO2`, `COSE` keys, and IoT protocols.",
    principle: "Splits each item's leading byte into a `3`-bit major type (`0` uint, `1` nint, `2` bytes, `3` text, `4` array, `5` map, `6` semantic tag, `7` simple/float) and `5`-bit length/additional info, supporting indefinite-length `0xFF` break streams and IEEE half-precision floats.",
    usage: "Paste `CBOR` data as `hex` or `Base64` to expand the full decoded structure including tags and floats.",
    tips: [
      "`WebAuthn` attestation objects and `COSE_Key` structures are almost always `CBOR` maps (major type `5`, `0xA0..0xBF`).",
    ],
  },

  diffTool: {
    what: "Byte & Line Diff Comparator: compares two inputs byte-by-byte or line-by-line to pinpoint exact inserted, deleted, or modified regions—indispensable for \"spot the hidden diff\" CTF challenges.",
    principle: "Uses fast pointwise scanning for equal-length inputs and Longest Common Subsequence (`LCS`) alignment for unequal lengths to isolate exact mismatch offsets and payloads.",
    usage: "Paste the two inputs according to the field separator and pick `byte` or `line` comparison mode.",
    tips: [
      "When a challenge hands over two nearly identical files or images, diffing their raw bytes frequently reveals the hidden flag directly.",
    ],
  },

  ethAddressIdent: {
    what: "Ethereum Address & `EIP-55` Checksum Validator: validates `0x`-prefixed `40`-hex-char Ethereum addresses and computes/checks their `Keccak-256` mixed-case `EIP-55` checksum.",
    principle: "Hashes the lowercase `40`-char hex address (without `0x`) with `Keccak-256` (not `SHA3-256`): each alphabetic hex digit `a..f` is uppercased iff the corresponding nibble of the hash is $\\ge 8$. Any single-character typo breaks the casing checksum.",
    usage: "Paste an `0x` Ethereum address to validate `EIP-55` and obtain its canonical checksummed form.",
    tips: [
      "All-lowercase or all-uppercase addresses are syntactically valid but carry no checksum protection; note `EIP-55` specifically uses original `Keccak-256`, not NIST `SHA3-256`.",
    ],
  },

  hexRange: {
    what: "Hex Byte-Range Inspector: slices `[start, end)` bytes from a payload and simultaneously renders them as `hex`, `decimal`, `octal`, `binary`, `ASCII`, and `UTF-8`.",
    principle: "Extracts the half-open byte window `[start, end)` and interprets the exact same raw bytes across integer radixes and text encodings so binary headers and numeric fields can be cross-checked at a glance.",
    usage: "Set `start` and `end` byte offsets on your input payload to slice and inspect the multi-format interpretation.",
    tips: [
      "Use `hexDump` first to locate suspicious header offsets, then zoom in on exact fields with `hexRange`.",
    ],
  },

  hexStats: {
    what: "Byte Frequency & Entropy Profiler: tallies all `256` byte values (`0x00..0xFF`), reports printable ASCII ratio, Shannon entropy, and `Top-N` bytes to classify unknown binary blobs instantly.",
    principle: "Bins bytes into `256` buckets and groups them into printable (`0x20..0x7E`), control, and high-bit (`0x80..0xFF`) shares alongside entropy $H = -\\sum p_i \\log_2 p_i$. Flat distributions near `8.0` indicate encryption/compression; dominant spikes expose padding or single-byte `XOR` keys.",
    usage: "Paste text/hex or upload a file to view the `256`-byte profile, printable ratio, entropy, and `Top-N` frequent bytes.",
    tips: [
      "In single-byte `XOR` ciphertexts of null-padded binaries, the single most frequent ciphertext byte is almost always the `XOR` key itself.",
    ],
  },

  msgpackParse: {
    what: "MessagePack Binary Parser: decodes compact `MessagePack` binary serialization streams (common in caches, RPC frames, and game saves) into readable JSON-like trees.",
    principle: "Reads each format prefix byte (`0x00..0x7F` fixint, `0x80..0x8F` fixmap, `0x90..0x9F` fixarray, `0xA0..0xBF` fixstr, plus `nil`/`bool`/`float`/`bin`/`ext` tags) to recursively reconstruct the typed object graph.",
    usage: "Paste `MessagePack` payload as `hex` or `Base64` to view the decoded structure.",
    tips: [
      "Compact binary blobs dense with `0x8?`, `0x9?`, and `0xA?` type bytes often decode cleanly as `MessagePack` (distinct code table from `CBOR`).",
    ],
  },

  protobufParse: {
    what: "Schemaless Protocol Buffers (`Protobuf`) Wire Parser: dissects raw Google Protobuf binary frames without a `.proto` definition, exposing field numbers, wire types, values, and nested messages.",
    principle: "Decodes each key varint as `(fieldNumber << 3) | wireType` across wire types `0` (`varint`), `1` (`64-bit fixed`), `2` (`length-delimited` string/bytes/submessage), and `5` (`32-bit fixed`), recursively probing valid length-delimited fields as nested submessages.",
    usage: "Paste `Protobuf` wire bytes as `hex` or `Base64` to inspect all decoded field numbers, wire types, and nested interpretations.",
    tips: [
      "gRPC captures and serialized mobile app blobs frequently use Protobuf; check `varint` (`ZigZag` vs unsigned) if negative numbers appear huge.",
    ],
  },

  braincopter: {
    what: "Braincopter PNG Esoteric Language: embeds `Brainfuck` instructions subtly inside a color `PNG` by encoding each command in the per-pixel modular combination $(-2R + 3G + B) \\bmod 11$.",
    principle: "Computes $f = (-2R + 3G + B) \\bmod 11 \\in [0, 10]$ per pixel: `0..7` map to `> < + - . , [ ]`, while `8..10` act as `NOP`/stop (encoding adjusts only the blue channel by at most `±5`, invisible to the eye). An optional `allowGap` toggle resumes past `bftools` NOP runs on decode.",
    usage: "`encode` writes `Brainfuck` source into `braincopter.png` (default `64×48`, base `#804020`); `decode` reads a `PNG` or data URL (`exec` disabled by default).",
    tips: [
      "Always keep carrier images in lossless `PNG`—any `JPEG` recompression destroys the modulo-`11` pixel invariants.",
    ],
  },

  brainfuck: {
    what: "Brainfuck Minimalist Language Codec & Interpreter (Urban Müller, 1993): generates and executes the iconic `8`-instruction tape machine (`+ - > < . , [ ]`), with automatic `ReverseFuck` mirrored-dialect compatibility.",
    principle: "Operates a `30,000`-cell wrapping `8`-bit byte tape via `>`/`<` (move pointer), `+`/`-` (inc/dec cell), `.`/`,` (I/O), and `[`/`]` (loop while nonzero), decoding output as `UTF-8`. By default (`swapRerun=true`), orphan `]` brackets trigger `ReverseFuck` mirroring (`-↔+`, `>↔<`, `]↔[`, `,↔.`) under a `5`-million-step budget.",
    usage: "`encode` compiles text into Brainfuck code; `decode` executes code (set `swapRerun=false` for strict standard mode).",
    tips: [
      "Source beginning with `]` instead of `+`/`[` usually indicates the `ReverseFuck` mirrored dialect.",
    ],
  },

  brainloller: {
    what: "Brainloller Color-Grid Language: encodes `Brainfuck` instructions as exact solid RGB pixel colors walked along a serpentine path inside a `PNG` image (`bftools` palette).",
    principle: "Follows the `bftools` fixed color palette along a snaking left-to-right / right-to-left path where black pixels mark start/turn controls and firebrick marks program termination.",
    usage: "`encode` renders Brainfuck text to `brainloller.png` (default width `16`, min `4`); `decode` extracts Brainfuck text from a `PNG` or data URL (`exec` off by default).",
    tips: [
      "Palettes vary across third-party Brainloller generators—images using non-`bftools` color tables are not interchangeable.",
    ],
  },

  malbolge: {
    what: "Malbolge Load-Form Validator (Static Check): strips whitespace and verifies that every character satisfies Malbolge's position-dependent instruction legality rule without executing the program.",
    principle: "Valid characters must lie in printable `ASCII 33..126` and satisfy $(c + i) \\bmod 94 \\in \\{4, 5, 23, 39, 40, 62, 68, 81\\}$ at zero-based non-whitespace index $i$ (`max 59049` chars). Ordinary English or Base64 text fails this constraint almost immediately.",
    usage: "Run on suspect source text to obtain a load-validation report; to execute validated programs, use `malbolgeExec`.",
    tips: [
      "Spaces, tabs, and newlines are skipped when counting position `i`; passing load validation does not guarantee termination.",
    ],
  },

  malbolgeExec: {
    what: "Malbolge Ternary VM Interpreter: executes `Malbolge` source programs (Ben Olmstead, 1998) and also provides `normalize` (position-independent `oji*p</v`) and `assemble` conversion modes.",
    principle: "Simulates the $3^{10} = 59049$-word (`10`-trit) ternary machine with registers `A`/`C`/`D`: fetches $v = (\\mathrm{mem}[C] + C) \\bmod 94$ via `xlat1` (`i`, `<`, `/`, `*`, `j`, `p` crazy op, `o`, `v` halt), then self-encrypts `mem[C]` via `xlat2` and increments `C` and `D` modulo `59049`. Verified byte-for-byte against `malbolge-vm` on all `7` official samples.",
    usage: "Paste printable `ASCII 33..126` Malbolge source, choose `run` (supply `stdin` if `/` is used; default `1,000,000`-step guard), `normalize`, or `assemble`.",
    tips: [
      "Hitting the step guard indicates either missing `stdin` or a non-halting program; validate raw text first with `malbolge`.",
    ],
  },

  pietExec: {
    what: "Piet Graphical Language Interpreter (`npiet`-compatible): executes colorful abstract color-block programs from either a text color-token grid or a non-interlaced `PNG` image.",
    principle: "Uses `18` chromatic codels (`6` hues × `3` lightnesses) plus black (wall) and white (slide). Tracks direction pointer `DP` and codel chooser `CC` from the top-left; crossing between adjacent color blocks decodes `(Δhue, Δlightness)` into stack/arithmetic/IO opcodes (`push` pushes exited block area). Supports `8`/`16`-bit RGB/RGBA/gray and `1`/`2`/`4`/`8`-bit palette PNGs (`Adam7` interlacing unsupported; `1`-million-step cap).",
    usage: "Enter a rectangular token grid (`R`/`Y`/`G`/`C`/`B`/`M` with `l`/`d` prefix, `K`/`W`, or `6`-digit hex) or upload a `PNG`, then run for output and execution trace.",
    tips: [
      "Instructions come solely from **relative** hue/lightness steps between adjacent blocks, never from absolute colors alone.",
    ],
  },

  pietIdent: {
    what: "Piet Esoteric Language Identifier: recognizes Piet references, color palettes, and pixel-art indicators and explains how Piet's `18`-color codel transitions encode instructions.",
    principle: "Summarizes the `6`-hue × `3`-lightness + black/white codel model where relative hue/lightness deltas drive stack operations; actual execution requires pixel data.",
    usage: "Paste suspicious filenames, palette hex values, or challenge hints to get Piet triage guidance; run actual PNG images directly in `pietExec`.",
    tips: [
      "A tiny colorful mosaic PNG resembling a Mondrian painting is almost always a `Piet` program—drop it straight into `pietExec`.",
    ],
  },

  whitespace: {
    what: "Whitespace Stack-Machine Language Codec & Interpreter: encodes and executes programs written exclusively with `Space` (`S`), `Tab` (`T`), and `Line Feed` (`N`)—distinct from `SNOW` trailing-whitespace stego.",
    principle: "Combines IMP category prefixes (`S` stack, `TS` arithmetic, `TT` heap, `N` flow, `TN` I/O), opcodes, and sign-magnitude binary parameters (`TTT` retrieves heap, `NNN` halts). Execution caps at `1,000,000` steps with safe integer bounds (`±9007199254740991`) and floor division/modulo.",
    usage: "`encode` emits a Whitespace program printing your input text; `decode` executes Whitespace source (`stdin` optional, `EOF = -1`).",
    tips: [
      "Never run auto-formatters or trailing-space trimmers on Whitespace source—deleting spaces or tabs destroys instructions immediately.",
    ],
  },

  aaencode: {
    what: "aaencode Kaomoji JavaScript Encoding (Yosuke Hasegawa): turns arbitrary JavaScript or text into executable Japanese emoticon (`kaomoji`) expressions like `ﾟωﾟﾉ= /｀ｍ´）ﾉ ~┻━┻`.",
    principle: "Exploits JavaScript type coercion and Unicode identifiers to assemble character codes into a self-invoking `Function` constructor. Decoding extracts the encoded string statically without unsafe `eval`.",
    usage: "No extra parameters; `encode` emits kaomoji JS and `decode` statically restores the underlying script or text.",
    tips: [
      "Belongs to the same symbolic JS obfuscation family as `jjencode` and `jsfuck`.",
    ],
  },

  alienAlphabet: {
    what: "Alien Alphabet (`unicode` & `Futurama AL2`): supports both the popular sci-fi Unicode letter swap (`⏃⏚☊⎅...`) and *Futurama*'s `AL2` self-modifying ciphertext-autokey cipher.",
    principle: "- **`unicode` mode**: monoalphabetic swap mapping `A..Z` to Miscellaneous Technical (`U+2300`) and APL glyphs (`A=⏃`, `L=⌰`, `Z=⋉`).\n- **`futurama2` mode (`AL2`)**: assigns `A=0..Z=25` and shifts each plaintext letter by the previous ciphertext letter: $C_1 = P_1,\\; C_i = (P_i + C_{i-1}) \\bmod 26$ (so any repeated adjacent ciphertext symbol always decodes the second to `A`).",
    usage: "Select `unicode` or `futurama2` and run `encode` or `decode`.",
    tips: [
      "Angular futuristic glyphs like `⏃⌰⟟⟒⋏` decode directly in default `unicode` mode.",
    ],
  },

  arrowKey: {
    what: "Arrow-Key Direction Encoding: maps directional key schemes (`WASD`, `UDLR`, or numpad `8246`) bidirectionally to Unicode arrows `↑`, `↓`, `←`, `→`.",
    principle: "Performs deterministic `4`-way character substitution (`wasd`: `W↔↑, A↔←, S↔↓, D↔→`; `udlr`: `U↔↑, D↔↓, L↔←, R↔→`; `numeric`: `8↔↑, 2↔↓, 4↔←, 6↔→`).",
    usage: "Select `scheme` (`wasd` default, `udlr`, or `numeric`) for bidirectional `encode`/`decode`.",
    tips: [
      "Handy for converting visual arrow paths from CTF maze puzzles into script-friendly `WASD`/`UDLR` moves.",
    ],
  },

  astroSymbols: {
    what: "Astronomical & Zodiac Symbol Codec: maps English planetary (`SUN → ☉`, `MARS → ♂`, ...) and zodiac (`ARIES → ♈` .. `PISCES → ♓`) names bidirectionally to standard Unicode symbols.",
    principle: "Grounded in official Unicode Character Database names (`U+2609` `SUN`, `U+2648..U+2653` zodiac signs; noting `U+2640`/`U+2642` double as `FEMALE`/`MALE` and `VENUS`/`MARS`). Rejects unknown words, abbreviations (`MER`), and cross-set symbols explicitly while accepting historical glyph aliases (`☀`/`☼`, `⛢`/`♅`) on decode.",
    usage: "Select the active set (`planetary` or `zodiac`) before running `encode` (names → glyphs) or `decode` (glyphs → uppercase names).",
    tips: [
      "If decoding raises a cross-set error, toggle between `planetary` and `zodiac`.",
    ],
  },

  cetacean: {
    what: "Cetacean Whale-Speak Encoding: visualizes binary text as a stream of uppercase `E` (`0`) and lowercase `e` (`1`) across `16`-bit `UTF-16` code units.",
    principle: "Expands each character's `16`-bit `UTF-16` code unit to binary and substitutes `0 → E` and `1 → e`; decoding groups `E`/`e` into `16`-bit integers to reconstruct characters.",
    usage: "No extra parameters; `encode` produces an `E`/`e` string and `decode` recovers original text.",
    tips: [
      "A ciphertext containing exclusively `E` and `e` whose length divides `16` is instantly identifiable as `Cetacean`.",
    ],
  },

  cnTelegraphMorse: {
    what: "Chinese Standard Telegraph Morse Code: chains `4`-digit Chinese Commercial Telegraph Codes with `5`-symbol International Morse digits for bidirectional Chinese ↔ Morse conversion.",
    principle: "Maps each Chinese character to its `4`-digit numeric telegraph code (originating in 1871) and encodes each digit as `5`-element Morse code; decoding converts Morse digits back to `4`-digit groups and looks up the Chinese character.",
    usage: "No extra parameters; `encode` converts Chinese text to digit-Morse and `decode` reverses back to Chinese.",
    tips: [
      "Four-digit groups in `0001..9999` recovered from numeric Morse are classic Chinese commercial telegraph codes.",
    ],
  },

  decabit: {
    what: "Decabit `10`-Bit Power-Line Encoding: encodes characters as fixed `10`-symbol `+`/`-` pulse sequences (or optional numeric representations) derived from ripple-control power-line communications.",
    principle: "Maps each character via a `10`-position bipolar `+`/`-` table engineered for DC balance over noisy power-line carriers; enabling `asNumber` outputs the integer code representation.",
    usage: "Toggle `asNumber` (default `false`) for bidirectional `encode`/`decode`.",
    tips: [
      "Groups of exactly `10` `+`/`-` symbols point directly to `Decabit`.",
    ],
  },

  diffManchester: {
    what: "Differential Manchester Line Coding (`IEEE 802.5`): self-clocking polarity-independent baseband code using a guaranteed mid-bit transition and a bit-start transition exclusively for `0`.",
    principle: "Starting from `initialLevel` (`0` or `1`), each bit spans two half-periods: `0` flips level at the bit boundary and again at mid-bit; `1` holds level across the bit boundary and flips at mid-bit. Immunity to wire polarity inversion comes from comparing adjacent levels.",
    usage: "Configure `inputFormat` (`auto`/`text`/`bits`) and `initialLevel` (`0` default or `1`) for bidirectional `encode`/`decode`.",
    tips: [
      "Unlike plain `manchester`, swapping all `0`s and `1`s in the waveform still decodes identically after the first bit.",
    ],
  },

  dna: {
    what: "DNA Codon Triplet Encoding: maps letters and characters onto `3`-base genetic codons composed of `A`, `T`, `C`, and `G` ($4^3 = 64$ codons).",
    principle: "Uses `4` nucleotide symbols (`A`/`T`/`C`/`G`) in fixed `3`-character base-`4` triplets to encode alphanumeric characters via a fixed codon lookup table.",
    usage: "No extra parameters; `encode` outputs `ATCG` triplets and `decode` restores text.",
    tips: [
      "Strings of `A`/`T`/`C`/`G` divisible by `3` suggest DNA codons; strings divisible by `4` may instead be `2`-bit/base raw `Base4` bytes.",
    ],
  },

  dtmf: {
    what: "DTMF Dual-Tone Multi-Frequency Recognizer: maps telephone keypad `(rowFreq, colFreq)` tone pairs back to dialed keys `0`–`9`, `A`–`D`, `*`, and `#`.",
    principle: "Standard `4×4` touch-tone keypads pair one low row frequency (`697`/`770`/`852`/`941 Hz`) with one high column frequency (`1209`/`1336`/`1477`/`1633 Hz`), e.g., `1 = 697 + 1209 Hz`, chosen to avoid harmonic interference.",
    usage: "One-way `run`: enter measured frequency pairs (e.g., `697+1209 770+1336`) to recover the dialed key sequence.",
    tips: [
      "Read pairs of horizontal lines in `spectrogram` around `700–950 Hz` and `1200–1650 Hz`, then paste them here to recover dialed numbers.",
    ],
  },

  eightdiagram: {
    what: "64-Hexagram (`I Ching`) Encoding: substitutes `Base64`'s `64` symbols with the `64` Unicode *I Ching* hexagrams (`U+4DC0..U+4DFF`, `䷀..䷿`).",
    principle: "Since six yin/yang lines yield $2^6 = 64$ hexagrams, encodes input bytes in `6`-bit Base64 chunks and maps each `0..63` index directly onto a Unicode hexagram character.",
    usage: "No extra parameters; bidirectional `encode`/`decode` between text and `䷀..䷿` hexagram strings.",
    tips: [
      "If a text uses only the `8` trigrams (`☰..☷`) instead of `64` hexagrams, it is a `3`-bit octal mapping rather than `eightdiagram`.",
    ],
  },

  fourB5B: {
    what: "4B/5B Line Coding (`100BASE-TX` / `FDDI`): maps every `4`-bit data nibble to a `5`-bit codeword guaranteed to contain enough transitions for reliable clock recovery.",
    principle: "Selects `16` of the `32` possible `5`-bit patterns for nibbles `0x0..0xF` such that no valid concatenated stream ever has more than `3` consecutive zeros (every codeword contains at least two `1`s), reserving remaining `5`-bit codes for framing controls.",
    usage: "Set `inputFormat` (`auto`/`text`/`bits`) for bidirectional `encode`/`decode`.",
    tips: [
      "Often cascaded with `NRZI` (`nrzi`) in Ethernet and optical fiber captures—decode `NRZI` first, then `fourB5B`.",
    ],
  },

  futhark: {
    what: "Germanic Runic Futhark (`U+16A0..U+16FF`): transliterates between Latin letters and `Elder Futhark` (`24` runes, 2nd century) or Viking-Age `Younger Futhark` (`16` runes).",
    principle: "- **Elder (`24` runes)**: `ᚠᚢᚦᚨᚱᚲ...`, merging `C/K/Q → ᚲ`, `V/W → ᚹ`, `J/Y → ᛃ`, `X → ᚲᛊ`, and digraphs `TH → ᚦ`, `NG → ᛜ`.\n- **Younger (`16` runes)**: heavier historical sound mergers (`E/I → ᛁ`, `G/K → ᚴ`, `D/T → ᛏ`, `P/B → ᛒ`, `V/W/Y → ᚢ`); decode accepts Elder variants `ᛋ`/`ᛝ` and Younger short-twig forms.",
    usage: "Select `elder` or `younger` and toggle `TH`/`NG` digraphs; because sound mergers are historically lossy, expect `K`/`I`/`T` canonical outputs on decode.",
    tips: [
      "Count unique runes to distinguish variants: up to `24` runes indicates `Elder Futhark`, while `16` or fewer (especially `ᛦ`) indicates `Younger Futhark`.",
    ],
  },

  kenny: {
    what: "Kenny Speak (*South Park*): base-`3` trigram substitution mapping each letter to a `3`-character syllable over `m`, `p`, and `f` ($3^3 = 27$).",
    principle: "Assigns `M=0, P=1, F=2` and encodes each letter index as $v = 9 d_1 + 3 d_2 + d_3$ (`A=MMM`, `B=MMP`, ..., `Z=FFP`). Unassigned `222` (`FFF`) maps to space by default, with a `strict` toggle rejecting `FFF`.",
    usage: "`encode` turns English letters into `m`/`p`/`f` triples; `decode` ignores case/whitespace and requires a multiple of `3` symbols.",
    tips: [
      "Structurally identical to `trilitere` with symbols `MPF` instead of `ABC`.",
    ],
  },

  keyboard: {
    what: "QWERTY Keyboard Coordinate Encoding: maps letters to `(row, col)` numeric coordinates on a standard US QWERTY keyboard.",
    principle: "Supports two layouts:\n\n- `qwerty3` (default): `3` letter rows (`1=QWERTYUIOP`, `2=ASDFGHJKL`, `3=ZXCVBNM`) written as concatenated `2`-digit tokens.\n- `full4`: `4` rows including the top number row written as dot-separated `R.C` coordinates.",
    usage: "Select `layout` (`qwerty3` or `full4`) for bidirectional `encode`/`decode`.",
    tips: [
      "Two-digit groups starting exclusively with `1`, `2`, or `3` are classic `qwerty3` coordinates.",
    ],
  },

  keyboardShift: {
    what: "QWERTY Same-Row Keyboard Shift: slides each character left or right by `shift` keys along its physical QWERTY keyboard row without crossing rows.",
    principle: "Shifts characters horizontally within `qwertyuiop`, `asdfghjkl`, or `zxcvbnm` according to `direction` (`right` or `left`) and step count `shift`.",
    usage: "Set `shift` (default `1`) and `direction` (`right`/`left`) for bidirectional `encode`/`decode`.",
    tips: [
      "Looks like mistyped text with fingers offset by one key (e.g., `hello → jr;;p`)—try `shift=1` left/right first.",
    ],
  },

  keyboardSurround: {
    what: "QWERTY Surrounding-Key Recognizer: identifies the central target key surrounded by a cluster of neighboring QWERTY keys (or lists a key's up-to-`8` physical neighbors).",
    principle: "Uses the staggered 2D physical adjacency graph of a standard US QWERTY keyboard to find the common center enclosed by surrounding ring letters (e.g., `qweadzxc → s`).",
    usage: "One-way `run`: paste space-separated surrounding-key clusters or a single key to inspect its center/neighbor set.",
    tips: [
      "When a CTF presents short `4`–`8` letter groups that trace empty rings on a QWERTY keyboard, each ring's center letter spells the flag.",
    ],
  },

  keyCode: {
    what: "Keyboard Virtual `keyCode` Recognizer: decodes numeric ASCII / DOM virtual key codes (`65..90` = `A..Z`, `48..57` = `0..9`, etc.) back into their key characters.",
    principle: "Maps legacy browser `event.keyCode` and Windows virtual-key integers to printable characters and named control keys (`32` Space, `13` Enter, `189` `-`, `190` `.`).",
    usage: "One-way `run`: enter space- or comma-separated decimal key codes to recover the typed key sequence.",
    tips: [
      "Keylogger or frontend JS capture logs full of `65..90` and `186..192` integers decode directly here.",
    ],
  },

  layoutMap: {
    what: "Keyboard Layout Remapper (`QWERTY ↔ Dvorak / Colemak`): converts text typed on one physical keyboard layout as if interpreted by another layout.",
    principle: "Preserves physical key coordinates while swapping keycap legends between `QWERTY` and `Dvorak` or `Colemak` (e.g., home row `ASDF` in QWERTY becomes `AOEU` in Dvorak).",
    usage: "Select target `layout` (`dvorak` default or `colemak`); `encode` maps `QWERTY → target`, `decode` reverses back to `QWERTY`.",
    tips: [
      "Ciphertext containing punctuation like `, . ; '` embedded mid-word with normal English letter frequencies is a prime `Dvorak` giveaway.",
    ],
  },

  manchester: {
    what: "Manchester Baseband Encoding (`10BASE-T` / RFID): self-clocking line code encoding every bit via a guaranteed mid-bit transition under `IEEE 802.3` or `G.E. Thomas` polarity.",
    principle: "Expands each bit into a `2`-symbol half-period pair (`01` or `10`; `00` and `11` are illegal within a bit):\n\n- **IEEE 802.3** (default): `0 → 10` (falling edge), `1 → 01` (rising edge).\n- **G.E. Thomas**: `0 → 01` (rising edge), `1 → 10` (falling edge).",
    usage: "Configure `inputFormat` (`auto`/`text`/`bits`) and `convention` (`ieee` or `thomas`) for bidirectional `encode`/`decode`.",
    tips: [
      "If decoded bits look bit-inverted under `ieee`, switch `convention` to `thomas`.",
    ],
  },


  miller: {
    what: "Miller Delay Line Coding: bandwidth-efficient baseband modulation used in RFID and magnetic storage that encodes `1` via mid-bit transitions and consecutive `0`s via boundary transitions.",
    principle: "Starting from `initialLevel` (`0` or `1`), each bit spans two half-periods:\n\n- `1`: transitions at mid-bit (no transition at the start boundary).\n- `0` following `1`: holds steady across the entire bit.\n- `0` following `0`: transitions at the bit boundary between the two `0`s.",
    usage: "Set `inputFormat` (`auto`/`text`/`bits`) and `initialLevel` (`0` default) for bidirectional `encode`/`decode`.",
    tips: [
      "Produces at most one transition per bit while capping consecutive identical half-bits at `4`, saving bandwidth over `manchester`.",
    ],
  },

  morseRhythm: {
    what: "Morse Rhythm Normalizer: bidirectionally converts between typographic bullet/em-dash Morse (`·−`) and standard ASCII dot/hyphen Morse (`. -`).",
    principle: "Performs pure symbol normalization mapping Unicode middle dots (`·`) and minus/em-dashes (`−`/`—`) to ASCII `.` and `-` on `encode`, and back to typographic `·−` on `decode`.",
    usage: "No parameters; `encode` normalizes to `.-` and `decode` emits `·−`.",
    tips: [
      "Run this before `morse` when a challenge copies stylized Unicode dots or dashes that break plain ASCII Morse parsers.",
    ],
  },

  musicInfo: {
    what: "Musical Note Reference Lookup: resolves a pitch simultaneously into note name, `MIDI` number, numbered notation (`jianpu`), solfège, and `12`-tone equal-temperament frequency.",
    principle: "Anchored at standard concert pitch $A_4 = 440\\,\\mathrm{Hz}$ (`MIDI 69`), computes frequency via $f(m) = 440 \\cdot 2^{(m - 69)/12}$ (e.g., `C4 = MIDI 60 = 261.63 Hz`). Chromatic pitches outside the chosen major `key` retain exact note/MIDI/frequency values while reporting no natural scale degree.",
    usage: "One-way `run`: configure `key` and `preferFlat`, then enter a note, MIDI number, jianpu degree, or solfège syllable.",
    tips: [
      "Useful for verifying pitch tables in CTF audio/sheet-music puzzles before decoding note streams with `musicNotation`.",
    ],
  },

  musicNotation: {
    what: "Music Notation Converter: converts pitch sequences bidirectionally among letter notes (`C4`), `MIDI` integers (`60`), `jianpu` (`1..7`), and `solfeggio` (`do..ti`).",
    principle: "Maps every token through canonical `12`-TET semitone MIDI indices relative to the configured major `key` (default `C`), honoring `preferFlat` when spelling accidentals (`Db` vs `C#`).",
    usage: "Set `from` (`auto`/`note`/`midi`/`jianpu`/`solfeggio`), `to` (default `midi`), `key` (default `C`), and `preferFlat` (default `false`).",
    tips: [
      "Middle `C` is `C4 = MIDI 60`; when numbers cluster in `48..84`, try `from=midi` to read the melody.",
    ],
  },

  nrzi: {
    what: "NRZI (Non-Return-to-Zero Inverted) Line Coding: differential baseband encoding used in `USB`, `100BASE-FX`, and magnetic media where one bit value flips level and the other holds.",
    principle: "Starting from `initialLevel`:\n\n- **`usb` convention** (default): `0` flips signal polarity, `1` holds level.\n- **`classic` convention**: `1` flips signal polarity, `0` holds level.",
    usage: "Set `inputFormat`, `convention` (`usb` or `classic`), and `initialLevel` for bidirectional `encode`/`decode`.",
    tips: [
      "Often paired with `fourB5B` on optical links; if decoded bits look inverted, toggle `convention` between `usb` and `classic`.",
    ],
  },

  ook: {
    what: "Ook! Esoteric Language (David Morgan-Mar): an orangutan-themed `Brainfuck` isomorphism written exclusively with paired `Ook.`, `Ook?`, and `Ook!` tokens.",
    principle: "Maps Brainfuck's `8` instructions bijectively onto pairs of `Ook.`/`Ook?`/`Ook!` (`Ook. Ook?` = `>`, `Ook? Ook.` = `<`, `Ook. Ook.` = `+`, `Ook! Ook!` = `-`, `Ook! Ook.` = `.`, `Ook. Ook!` = `,`, `Ook! Ook?` = `[`, `Ook? Ook!` = `]`), executing the exact same tape semantics.",
    usage: "No extra parameters; bidirectional `encode`/`decode` between text and `Ook!` code.",
    tips: [
      "Also check `shortOok` if a challenge compresses `Ook.`/`Ook?`/`Ook!` into bare `.`/`?`/`!` punctuation.",
    ],
  },

  pwmPpm: {
    what: "PWM / PPM Pulse Modulation Codec: encodes binary streams via pulse-width modulation (`PWM`) or pulse-position modulation (`PPM`) baseband timing.",
    principle: "- **`pwm` mode**: represents `1` as a wide high pulse and `0` as a narrow pulse within fixed symbol slots.\n- **`ppm` mode**: keeps pulse width constant and shifts the pulse's time slot position to indicate `0` vs `1`.",
    usage: "Select `inputFormat` and `mode` (`pwm` default or `ppm`) for bidirectional `encode`/`decode`.",
    tips: [
      "Infrared remote protocols (`NEC`/`RC5`) and RF keyfob captures frequently use `PWM` or `PPM` bursts.",
    ],
  },

  qweAbc: {
    what: "Multi-Layout Keyboard Coordinate Recognizer: maps letters simultaneously across `QWERTY`, `QWERTZ`, and `AZERTY` physical key positions.",
    principle: "Compares each input letter against the three primary Latin keyboard layouts (`qwerty`, German `qwertz`, and French `azerty`) to reveal row/column coordinates and cross-layout substitutions.",
    usage: "One-way `run`: enter ciphertext letters to inspect their key coordinates across all three layouts.",
    tips: [
      "European CTF challenges occasionally build keyboard puzzles on `AZERTY` (swapped `A/Q`, `Z/W`, `M`) or `QWERTZ` (`Y/Z`).",
    ],
  },

  roar: {
    what: "Roar 4-Character Beast-Speak Codec (`嗷呜啊~`): encodes each character's `4`-digit Unicode hex code point via a position-shifted base-`4` codec framed by a fixed prefix and suffix (distinct from `2`-token `yygq`).",
    principle: "Given a `4`-character distinct `codec` (default `嗷呜啊~`):\n\n1. Expand each plaintext character to `4` uppercase Unicode hex digits (`'A' → 0041`).\n2. At hex index $s$, compute shifted nibble $n = (n_0 + s) \\bmod 16$ and emit `codec[floor(n/4)] + codec[n % 4]`.\n3. Wrap with prefix `codec[3]+codec[1]+codec[0]` and suffix `codec[2]`; decoding reverses using the last suffix occurrence.",
    usage: "Enter text or beast-speak ciphertext and optionally customize the `4`-character distinct `codec` (default `嗷呜啊~`) for bidirectional `encode`/`decode`.",
    tips: [
      "Unlike `yygq` (`2`-phrase binary wrapper), `roar` always uses exactly `4` distinct characters and natively preserves Chinese without UTF-8 byte expansion.",
      "Extra leading chatter before the `codec[3]+codec[1]+codec[0]` prefix does not break decoding.",
    ],
  },

  rot8000: {
    what: "ROT8000 Full-Unicode Reciprocal Rotation: extends `ROT13`/`ROT47` across the entire valid visible Unicode space (including CJK) by rotating half the alphabet size.",
    principle: "Numbers `63,404` valid printable Unicode code points in a contiguous index table and shifts each character by exactly half the period: $y = (x + 31702) \\bmod 63404$, leaving spaces untouched so encryption and decryption are identical involutions.",
    usage: "No parameters; run once to transform and run a second time on the output to restore the original.",
    tips: [
      "Pure ASCII plaintext turned into dense, seemingly random CJK/rare Unicode glyphs is a classic `ROT8000` signature.",
    ],
  },

  semaphore: {
    what: "Flag Semaphore Alphabet (`A`–`Z`): visual maritime signaling using two handheld flags positioned at eight compass angles around the signaler.",
    principle: "Displays the receiver's front-view reference chart and maps `A`–`Z` glyph selections to legacy compatibility direction tokens (note that historical direction labels in the legacy token set do not all match physical poses verbatim, so rely on the visual source chart).",
    usage: "Select `A`–`Z` flag poses from the front-view image keyboard to encode/decode letters (numeric shifts, control signals, and rear-view poses are unsupported).",
    tips: [
      "Do not confuse arm-angle `Flag Semaphore` with rectangular `International Code of Signals` nautical flags (`marineFlags`).",
    ],
  },

  shiftKey: {
    what: "US Keyboard Shift-Register Toggle: swaps keys bidirectionally between their unshifted and `Shift`-held symbols (`1 ↔ !`, `2 ↔ @`, `; ↔ :`, etc.).",
    principle: "Applies a self-inverse bijection over US QWERTY dual-legend keys (`1↔!`, `2↔@`, `3↔#`, `4↔$`, `5↔%`, `6↔^`, `7↔&`, `8↔*`, `9↔(`, `0↔)`, `-↔_`, `=↔+`, etc.), leaving single-symbol keys unchanged.",
    usage: "No parameters (self-inverse); apply once to toggle Shift register and again to restore.",
    tips: [
      "Strings filled with `!@#$%^&*()` representing hidden numbers (`1234567890`) decode cleanly here.",
    ],
  },

  stenoLetter: {
    what: "Plover Stenotype Fingerspelling Chords: bijectively maps `A`–`Z` letters to single-stroke Plover dictionary fingerspelling chords (`A*` through `STKPW*`).",
    principle: "Uses official Plover `main.json` fingerspelling entries (`A* => {>}{&a}` through `STKPW* => {>}{&z}`), where every chord depresses the star key `*` (placed before vowels `*E`, `*EU`, `*U`).",
    usage: "No extra parameters; bidirectional `encode`/`decode` using space-separated chords (non-letters raise an error).",
    tips: [
      "All-caps clusters containing `*` and stenotype left/right consonants (`STKPW*`, `TKPW*`, `HR*`) identify Plover fingerspelling.",
    ],
  },

  twinHex: {
    what: "Twin-Hex Pair Encoding: packs pairs of printable ASCII characters (`32..127`) into fixed `3`-character `Base36` indices over a `96×96` lookup grid.",
    principle: "For character codes $x, y \\in [32, 127]$, computes index $I = (x - 32) \\cdot 96 + (y - 32) \\in [0, 9215]$, converts $I$ to `Base36`, and right-pads with spaces to `3` characters (odd-length input pads one trailing space, which decoding preserves verbatim).",
    usage: "Encode ASCII `32..127` or decode fixed `3`-char `Base36` tokens—preserve all trailing and internal spaces in the ciphertext.",
    tips: [
      "Despite the name, `Twin-Hex` outputs `Base36` (`0–9, a–z`), not hexadecimal.",
      "Single-character `a` and two-character `a ` encode identically because no length header is stored.",
    ],
  },

  type7: {
    what: "Type7 Salted Letter Shift: applies a salted alphabetic shift keyed by a numeric `salt` in `0..52`.",
    principle: "Offsets input letters deterministically using `salt` (`0..52`) as the key index, supporting full bidirectional recovery with the matching salt.",
    usage: "Set `salt` (`0`–`52`, default `0`) for bidirectional `encode`/`decode`.",
    tips: [
      "Distinct from Cisco `Type 7` Vigenère password obfuscation (`ciscoType7`); this op performs a `0..52` salted alphabetic shift.",
    ],
  },

  wingdings: {
    what: "Wingdings & Zapf Dingbats Symbol Codec (`W1`/`W2`/`W3`/`Zapf`): maps printable ASCII `0x20..0x7E` to either legacy Private-Use Area (`U+F020..U+F0FF`) or modern Unicode symbol code points.",
    principle: "Supports `4` classic symbol fonts (`wingdings1`, `wingdings2`, `wingdings3`, `zapf`) in two code-point modes:\n\n- **`pua` mode**: computes $\\mathrm{cp} = \\mathrm{ord}(c) + \\mathrm{0xF000}$ (strict 1:1 round-trip matching legacy Word documents; requires font installed to display glyphs).\n- **`unicode` mode**: maps ASCII to standard Unicode glyphs (`J → ☺ U+263A`, `Q → ✈`, `N → ☠`, `M → 💣`) visible across modern fonts.",
    usage: "Select font (`wingdings1`/`wingdings2`/`wingdings3`/`zapf`) and mode (`unicode` or `pua`) for bidirectional `encode`/`decode`.",
    tips: [
      "In `wingdings2` `unicode` mode, font-level duplicate glyphs (`T`/`W` and `S`/`X`) decode to the first canonical letter.",
      "The lone `J` in legacy Outlook plain-text emails is a converted Wingdings smiley (`☺`).",
    ],
  },

  yunying: {
    what: "Yunying (`01248`) Additive-Weight Cipher: classic CTF digit cipher using `0` as a letter separator and additive sums of `1`/`2`/`4`/`8` to encode `A=1..Z=26`.",
    principle: "Splits ciphertext on `0` delimiters; each group sums its digits from $\\{1, 2, 4, 8\\}$ to obtain a letter index $v \\in [1, 26]$ mapped to `A`–`Z` (e.g., `8882` $\\rightarrow 8+8+8+2 = 26 =$ `Z`). Encoding greedily decomposes each letter index into descending `8`/`4`/`2`/`1` weights separated by `0`.",
    usage: "Paste a `01248` string to `decode`, or enter `A`–`Z` text to `encode`; invalid digits or segment sums outside `1..26` error explicitly.",
    tips: [
      "Digits `1`/`2`/`4`/`8` are repeatable additive weights, **not** binary bits (`882 = 18 = R`).",
      "`0` acts strictly as a delimiter—consecutive zeros produce no empty letters.",
    ],
  },

  yygq: {
    what: "YYGQ Meme Binary Wrapper (`就这¿` / `不会吧？`): encodes text binary using two Chinese internet catchphrases representing `0` and `1`.",
    principle: "Expands each character's ASCII/UTF-8 bits and substitutes `0 → 就这¿` and `1 → 不会吧？`, reversing by mapping phrases back to bits.",
    usage: "No parameters; `encode` wraps text into catchphrases and `decode` recovers the original text.",
    tips: [
      "Distinct from `4`-character `roar` (`嗷呜啊~`): `yygq` always alternates strictly between two phrases.",
    ],
  },

  adsTool: {
    what: "NTFS Alternate Data Stream (`ADS`) ZIP Carrier Tool: detects, extracts, adds, and removes Windows `host:stream` hidden streams stored inside `ZIP` archives.",
    principle: "Parses `PKWARE` ZIP extra field `0x000A` (NTFS) Tag `0x0001` timestamps plus UTF-16 `{streamName, streamSize}` metadata and locates matching `Info-ZIP` `host:stream` central-directory entries (stored or deflated). Supports read-only `detect`/`extract` and full archive rewrite for `add`/`delete`.",
    usage: "Upload or paste a `ZIP` (`Base64`), choose `detect`, `extract`, `delete` (accepts `*` for all), or `add` with `host:stream` target and stream payload.",
    tips: [
      "Browsers cannot read raw host NTFS ADS directly from dragged files, so CTF challenges transport ADS inside Windows-compressed `ZIP` containers.",
      "Always run `detect` first on suspicious archives—a colon in an entry name (`file.txt:flag`) signals an ADS payload.",
    ],
  },

  kzgBlobParse: {
    what: "EIP-4844 KZG Blob / Versioned Hash / Commitment Parser: read-only structural inspector for `131,072`-byte blobs, `32`-byte `0x01`-prefixed versioned hashes, and `48`-byte compressed `G1` KZG commitments.",
    principle: "Auto-identifies three EIP-4844 hex formats without loading the trusted setup:\n\n1. **Blob (`262,144` hex = `131,072 B`)**: splits into `4,096` `32`-byte `BLS12-381` scalar field elements and verifies every element $< r$ (`0x73eda753...00000001`).\n2. **Versioned Hash (`64` hex = `32 B`)**: checks leading version byte `0x01` (KZG) + `31`-byte truncated `SHA-256(commitment)` payload; non-`0x01` bytes are explicitly flagged as unknown.\n3. **KZG Commitment (`96` hex = `48 B`)**: validates compressed `G1` point/subgroup encoding (`0xc0` = point at infinity).",
    usage: "Paste a `262,144`-hex blob, one or more whitespace-separated `64`-hex versioned hashes, or a `96`-hex commitment for instant structural verification.",
    tips: [
      "Versioned hashes are one-way truncated `SHA-256` fingerprints of the commitment—never invertible back to the blob.",
      "Pair with `kzgBlobCommit` and `kzgVerify` when you also need to compute commitments or verify proofs.",
    ],
  },

  machoParse: {
    what: "Mach-O Executable & Universal Fat Binary Parser: inspects macOS/iOS `Mach-O` (`32`/`64`-bit) headers, Universal (`fat`) architecture tables, segments, sections, UUIDs, entry points, and linked dylibs.",
    principle: "Handles both single-architecture (`0xfeedfacf` `64`-bit / `0xfeedface` `32`-bit little-endian) and Universal fat binaries (`0xcafebabe` big-endian header with `20`-byte `fat_arch` entries aligned to $2^{\\mathrm{align}}$). Walks all `ncmds` load commands (`LC_SEGMENT_64` `0x19` segments `__TEXT`/`__DATA`/`__LINKEDIT`, `LC_MAIN` `0x80000028`, `LC_UUID`, `LC_LOAD_DYLIB`, `LC_BUILD_VERSION`) by `cmdsize` without failing on newer Apple commands.",
    usage: "Drop any `Mach-O` or Universal binary to inspect architecture slices, `cputype` (`0x01000007` = `x86_64`, `0x0100000C` = `arm64`), and exact `__cstring`/`__objc_*` section file offsets.",
    tips: [
      "Fat headers are big-endian while slice bodies are little-endian; `0xcafebabe` is shared with Java `.class` files, which fail fat `nfat_arch` validation.",
      "Use the reported `__cstring` and `__objc_methname` offsets with `hexDump` or `strings` to extract embedded strings precisely.",
    ],
  },

  ftpExtract: {
    what: "PCAP FTP Object Extractor: dissects plaintext `FTP` control connections (port `21`), pairs `PORT`/`PASV`/`EPSV` data channels, and exports transferred file payloads with `SHA-256` digests.",
    principle: "Reassembles both directions of the `FTP` control channel to parse `USER`/`PASS`/`TYPE`/`RETR`/`STOR` commands alongside active (`PORT`), passive (`227 PASV`), and extended-passive (`229 EPSV`) announcements. Positionally pairs announcements with `5`-tuple data streams, zero-filling any packet loss (`0x00`) with explicit gap ranges.",
    usage: "Upload a `pcap` (or paste `hex`/`Base64`); leave export transfer number blank to list sessions and credentials, then enter a transfer index to download raw bytes.",
    tips: [
      "`FTPS` (FTP over TLS) encrypts the control channel and is explicitly rejected; `TYPE A` exports raw captured bytes without synthetic newline rewrites.",
      "Captured `USER`/`PASS` credentials appear directly in the transfer summary.",
    ],
  },

  mcLevelDat: {
    what: "Minecraft Java `level.dat` Parser: decompresses `gzip`-wrapped `NBT` world metadata to display world seed, spawn coordinates, `GameRules`, version, and suspicious CTF anomalies.",
    principle: "Decompresses `gzip` (`1f 8b`) via `DecompressionStream` and parses big-endian `NBT` tags (`0..12`, `BigInt` for `Long`/`LongArray`, `UTF-8` strings). Extracts `Data.LevelName`, `DataVersion`, `WorldGenSettings.seed` / legacy `RandomSeed`, `SpawnX/Y/Z`, and `GameRules`, flagging printable-ASCII coordinates or custom rules.",
    usage: "Upload `level.dat` (`hex`/`Base64`/file) and optionally enable full `NBT` tree dump.",
    tips: [
      "World seeds, spawn coordinates, and custom `GameRules` are top CTF flag hiding spots; combine with `mcNbtView` and `mcTextExtract`.",
    ],
  },

  mcMapRender: {
    what: "Minecraft `map_#.dat` PNG Renderer: decodes `128×128` `NBT` `data.colors` map-item palettes into lossless `PNG` images to reveal QR codes or pixel art hidden in saves.",
    principle: "Decompresses `gzip` `NBT` and reads the `16,384`-byte `data.colors` array, decoding each byte into `baseColorId = byte >> 2` (`0..61`, `0` transparent) and `shade = byte & 3` (multipliers `180/220/255/135` over `255`). Maps RGBA pixels via the built-in `MapColor` table (out-of-range indices highlighted in magenta) and encodes a pure-JS `PNG`.",
    usage: "Upload `map_#.dat`, pick an integer `scale`, and download the full-resolution `PNG` (inline preview is thumbnail-capped at `256px`).",
    tips: [
      "Always download the full-resolution `PNG` before passing rendered maps to `qrScanImage` or pixel forensics tools.",
    ],
  },

  mcTextExtract: {
    what: "Minecraft World Text-Intel Extractor: scans `Anvil` region files (`region/*.mca`) or `.dat`/`.nbt` files for signs, written books, command blocks, custom names, and item lore with automatic flag detection.",
    principle: "Parses `Anvil` `MCA` `4 KiB` location + `4 KiB` timestamp headers and per-chunk `zlib`/`gzip`/raw `NBT` trees, targeting `Text1`–`4`, `1.20+` `front_text`/`back_text.messages`, book `pages`/`title`/`author`, `Command`, `CustomName`, `display.Name`/`Lore`, and `1.20.5+` `components`. Applies `flag{...}` regex matching plus automatic `Base64` re-scanning.",
    usage: "Upload `.mca`, `.dat`, or `.nbt`, select file type, and optionally enable all-`TAG_String` fallback scanning or a custom flag regex.",
    tips: [
      "Start every Minecraft forensics challenge here—signs, command blocks, and written books account for most hidden flags.",
    ],
  },

  oleExtract: {
    what: "Static OLE2 / CFB Container & VBA Macro Extractor: parses Microsoft Compound File Binary (`.doc`/`.xls`/`.ppt`/`.msi`/`vbaProject.bin`) directory trees and decompresses embedded `VBA` source statically.",
    principle: "Parses the `512`-byte CFB header (`v3 = 512 B` / `v4 = 4096 B` sectors), `FAT`/`DIFAT`, `64`-byte `MiniFAT` streams below the `4096 B` cutoff, and `128`-byte UTF-16LE red-black directory entries. When `VBA/dir` is present, decompresses every macro module per `MS-OVBA` using the project code page—strictly static and read-only.",
    usage: "Upload an `OLE2` file to inspect Root `CLSID`, directory tree, per-stream sizes/`SHA-256`, downloadable streams, and extracted `VBA` macro source.",
    tips: [
      "Office 2007+ `.docx`/`.xlsx`/`.pptx` are `ZIP` archives—unzip them first, then feed extracted `vbaProject.bin` here.",
      "Read-only static extraction guarantees macros are never executed.",
    ],
  },

  pcapFieldExtract: {
    what: "PCAP Header-Field Extractor & Filter: pulls covert-channel fields (`ip.id`, `ip.ttl`, `tcp.urgptr`, `tcp.seq`, `dns.qry.name`, `dns.txt`, `icmp.seq`) into tables, `TSV`, or bare line-by-line values.",
    principle: "Dissects `Ethernet`/`IP`/`TCP`/`UDP`/`ICMP`/`DNS` headers per packet:\n\n- **`ip.id`** (`IP` bytes `5–6`) & **`ip.ttl`** (`IP` byte `9`): frequent carriers for `2`-byte chunks or outlier-TTL bitstreams.\n- **`tcp.urgptr`** (`TCP` bytes `19–20`, RFC 9293) & **`dns.qry.name` / `dns.txt`** (RFC 1035): classic tunnel and stego channels.\n- Supports `AND`-combined `src:`, `dst:`, and `port=` direction filters.",
    usage: "Upload a `pcap`, specify comma-separated `fields` plus optional protocol/direction filters, and pick `table`, `tsv`, or headerless `values` output.",
    tips: [
      "Use `values` format to paste `ip.ttl` or `ip.id` streams directly into downstream binary/hex decoders.",
      "A misspelled field name produces an empty column; verify exact names like `ip.ttl` and `tcp.urgptr`.",
    ],
  },

  pcapIcmpPayload: {
    what: "PCAP ICMP Echo Payload Extractor: collects `ICMP` ping packets, sorts payloads by `(id, seq)`, and reassembles exfiltrated `ping`-tunnel data.",
    principle: "Parses `RFC 792` `ICMP` packets (`8`-byte header: `type`, `code`, `checksum`, `id`, `seq`), filters by `all`, Echo Request (`type=8`), or Echo Reply (`type=0`), and concatenates post-header payloads ordered by `(id, seq)`.",
    usage: "Upload `pcap`/`pcapng`, select packet-type filter (`type=8` or `type=0` avoids request/reply duplication), and set `previewBytes`.",
    tips: [
      "Filtering to requests only (`type=8`) prevents every exfiltrated chunk from appearing twice in echo replies.",
    ],
  },

  pcapParse: {
    what: "PCAP / PCAPNG Layered Packet Dissector: parses `libpcap` (`0xa1b2c3d4`) and `pcapng` (`SHB`/`IDB`/`EPB`) captures across link, `IPv4`/`IPv6`, `TCP`/`UDP`/`ICMP`, `HTTP`, and `DNS` layers.",
    principle: "Auto-detects container byte order (`libpcap` magic vs `pcapng` section header), dissects `Ethernet`/`Linux SLL`/`Loopback` frames into big-endian `IPv4` (RFC 791) / `IPv6` (RFC 8200), `TCP` (RFC 793) / `UDP` (RFC 768) / `ICMP` (RFC 792), and summarizes detected `HTTP`/`DNS` traffic purely in-browser.",
    usage: "Upload `pcap`/`pcapng`, adjust `maxPackets`, and select summary-only or detailed protocol + payload inspection.",
    tips: [
      "Use `pcapParse` as your first triage pass, then pivot to `pcapTcpReassemble`, `pcapHttpExtract`, or `pcapDnsTunnel`.",
    ],
  },

  pcapTcpReassemble: {
    what: "PCAP TCP Stream Reassembler: groups segments by undirected `5`-tuple, handles `32`-bit sequence wraparound and retransmissions, and reconstructs bidirectional TCP byte streams.",
    principle: "Per `RFC 793`, anchors each flow direction (`a → b` / `b → a`) at `SYN seq + 1` (or lowest observed `seq`), maps segments via modular `32`-bit offset arithmetic, and deduplicates retransmissions (`first write wins`) into contiguous text or hex streams.",
    usage: "Upload `pcap`/`pcapng`; leave `flowIndex` blank to list all TCP flows, then specify a `flowIndex` to dump that stream (tune `previewBytes`/`maxFlows`).",
    tips: [
      "Ideal when a flag is fragmented across multiple out-of-order TCP segments; for HTTP payloads follow up with `pcapHttpExtract`.",
    ],
  },

  stripUdp: {
    what: "Strip UDP Header: removes the fixed `8`-byte `RFC 768` UDP header (`srcPort`, `dstPort`, `length`, `checksum`) and outputs the raw datagram payload.",
    principle: "Because UDP has no variable-length options header, payload always begins at byte offset `8`. Validates length $\\ge 8$ bytes and returns bytes `[8..]` intact without truncating trailing capture padding.",
    usage: "No parameters; supply raw UDP datagram bytes (prefer the byte view) to obtain a Latin-1 byte string.",
    tips: [
      "Strip outer `Ethernet` and `IPv4`/`IPv6` headers first—this op expects a bare UDP datagram.",
    ],
  },

  tlsDecrypt: {
    what: "TLS 1.2 Known-Key Traffic Decryptor (`AES-128-GCM`): combines a packet capture with an `SSLKEYLOGFILE` (`CLIENT_RANDOM`) to decrypt client/server application records offline.",
    principle: "Matches handshake `Client Random` against `CLIENT_RANDOM <64hex> <96hex>` master secrets, runs `TLS 1.2` `PRF-SHA256(\"key expansion\")` to derive write keys/IVs, and decrypts `AES-128-GCM` (`0xc02b`, `0xc02f`, `0x009c`) records using $\\mathrm{nonce} = \\mathrm{salt} \\| \\mathrm{explicit}$ and $\\mathrm{AAD} = \\mathrm{seq} \\| \\mathrm{type} \\| \\mathrm{version} \\| \\mathrm{len}$. Accounts for the encrypted `Finished` (`type 22`) consuming sequence `0`.",
    usage: "Upload a `pcap` and paste `SSLKEYLOGFILE` lines into `keylog` (`CLIENT_RANDOM <clientRandomHex> <masterSecretHex>`) to export both directions' plaintext + `SHA-256`.",
    tips: [
      "Mismatched `CLIENT_RANDOM` fails at handshake matching rather than outputting garbage; `CBC`, `SHA-384 PRF`, and `ChaCha20-Poly1305` are explicitly unsupported.",
    ],
  },

  usbKeyboard: {
    what: "USB Keyboard HID Capture Decoder: translates `8`-byte Wireshark `USB` interrupt keyboard reports back into typed characters with `Shift` modifier handling.",
    principle: "Decodes each `8`-byte `USB HID 1.21` boot-keyboard report: byte `0` is the modifier bitmask (`bit0=LCtrl`, `bit1=LShift`, `bit2=LAlt`, `bit3=LGUI`, `bit5=RShift`), byte `1` is reserved, and bytes `2..7` carry up to `6` simultaneous HID usage IDs (`0x04..0x1D` = `a..z`, `0x1E..0x27` = `1..0`).",
    usage: "Paste `8`-byte hex HID leftover capture lines extracted from Wireshark (`tshark -T fields -e usb.capdata` / `usbhid.data`) and run.",
    tips: [
      "Held `Shift` bits automatically convert letters to uppercase and digits to shifted symbols (`1 → !`).",
    ],
  },

  usbMouse: {
    what: "USB Mouse HID Capture Decoder: parses `4`-byte `USB` boot-mouse reports into button clicks and cumulative `(X, Y)` cursor paths.",
    principle: "Decodes each `4`-byte HID boot-mouse packet: byte `0` holds button bits (`bit0=Left`, `bit1=Right`, `bit2=Middle`), bytes `1` and `2` hold signed `8`-bit relative displacements $\\Delta x, \\Delta y \\in [-128, 127]$, and byte `3` holds scroll wheel delta. Accumulating $(x_t, y_t) = (x_{t-1} + \\Delta x_t, y_{t-1} + \\Delta y_t)$ reconstructs drawn paths.",
    usage: "Paste `4`-byte hex mouse leftover capture lines from Wireshark to output per-frame button state and cumulative coordinates.",
    tips: [
      "Filter coordinates where the left button (`bit0 = 1`) is pressed when plotting CTF mouse-drawing challenges.",
    ],
  },

  wpaDecrypt: {
    what: "WPA2 4-Way Handshake Verifier & `CCMP` Decryptor: parses `802.11`/radiotap captures, derives `PMK`/`PTK` from known `SSID` + passphrase, verifies `EAPOL` `MIC`, and rebuilds a decrypted Ethernet `pcap`.",
    principle: "1. Computes $\\mathrm{PMK} = \\mathrm{PBKDF2\\text{-}HMAC\\text{-}SHA1}(\\mathrm{passphrase}, \\mathrm{SSID}, 4096)$ and `802.11i` `PRF-SHA1` `PTK` over the `76`-byte concatenation $\\min/\\max(\\mathrm{ANonce}, \\mathrm{SNonce}) \\| \\min/\\max(\\mathrm{AP\\_MAC}, \\mathrm{STA\\_MAC})$.\n2. Verifies handshake `M2`/`M3`/`M4` `HMAC-SHA1-128` `MIC` under `KCK` (sole passphrase verdict).\n3. Decrypts `AES-CCMP` (`AES-CCM`, `M=8, L=2`) data frames with packet number `PN` and emits a linktype-`1` Ethernet `pcap`.",
    usage: "Upload a wireless `pcap`, enter `SSID` and known passphrase, and set CCMP mode (`auto` / `forced` / `handshake-only`).",
    tips: [
      "The rebuilt linktype-`1` Ethernet `pcap` plugs straight into `pcapParse`, `pcapTcpReassemble`, and `pcapHttpExtract`.",
      "`WPA3/SAE` and `TKIP` are explicitly rejected; use offline tools for large wordlist cracking.",
    ],
  },

  balloon: {
    what: "Balloon Memory-Hard Password KDF (Boneh, Corrigan-Gibbs, Schechter, 2016): derives a `32`-byte key using a `SHA-256` random-access memory buffer whose access pattern depends on the `salt`.",
    principle: "Seeds a buffer of `sCost` `32`-byte blocks (default `1024 ≈ 32 KB`) from `password + salt`, then executes `tCost` mixing rounds:\n\n- **Expand/Chain**: sequentially hashes each block with its predecessor.\n- **Salt-driven Random Mix**: mixes `delta` (default `3`) pseudo-random previous blocks indexed deterministically from `salt`, neutralizing GPU/ASIC parallelism while resisting cache-timing leaks.",
    usage: "Enter `password`, `salt`, `sCost` (blocks, default `1024`; try `32` for fast CTF tests), `tCost` (rounds, default `3`), and `delta` (default `3`) to obtain the hex derived key.",
    tips: [
      "Salt-driven memory indexing distinguishes `Balloon` from data-dependent `Argon2d`.",
      "Output is fixed at `32` bytes (`SHA-256` digest width).",
    ],
  },

  blake2b: {
    what: "BLAKE2b High-Speed Cryptographic Hash (`RFC 7693`): `64`-bit-optimized modern hash producing up to `512`-bit (`64`-byte) digests faster than `SHA-256` and `SHA-512`.",
    principle: "Descended from SHA-3 finalist `BLAKE`, applies `12` rounds of `ChaCha`-style `64`-bit ARX quarter-rounds (`G` function) over a `16`-word state. Supports configurable digest lengths (`1..64` bytes) and keyed MAC operation without length-extension vulnerability.",
    usage: "One-way `run`: enter input data to generate the lowercase hex `BLAKE2b` digest (default `512`-bit = `128` hex chars).",
    tips: [
      "Choose `blake2b` for `64`-bit platforms and `512`-bit digests; choose `blake2s` for `32`-bit platforms and `256`-bit digests.",
    ],
  },

  blake3: {
    what: "BLAKE3 Tree-Mode Cryptographic Hash & XOF (2020): combines a `7`-round `BLAKE2` ARX core with a `Bao` left-balanced binary Merkle tree for unlimited extendable output (`XOF`).",
    principle: "Splits input into `1024`-byte chunks (`16 × 64`-byte blocks) compressed via `7` rounds of `8` ARX `G`-functions (`4` column + `4` diagonal) with `SHA-256` IV and domain flags (`CHUNK_START`, `CHUNK_END`, `PARENT`, `ROOT`). Parent nodes merge child chaining values in $O(\\text{chunks})$ parallel work, while the root counter streams arbitrary `outLen` bytes.",
    usage: "Enter UTF-8 text or hex and set `outLen` (default `32` bytes, max `4096`) to output hex and `Base64` digests (passes all `10` official vectors).",
    tips: [
      "Unlike `BLAKE2`, changing `outLen` in `BLAKE3` extends the same `XOF` prefix stream—it does **not** alter earlier bytes.",
      "Tree chunking makes `BLAKE3` incompatible with `BLAKE2s`/`BLAKE2b` on inputs beyond a single block.",
    ],
  },

  crcChecksum: {
    what: "CRC Parameterized Checksum Engine: computes cyclic redundancy checks across `171` standard named presets (`3`–`82` bits via `BigInt`) plus fully custom parameter models.",
    principle: "Divides the message bit polynomial $M(x)$ over $\\mathrm{GF}(2)$ by generator polynomial $G(x)$ of degree $w$ and outputs the remainder adjusted by `init`, `refIn`, `refOut`, and `xorOut`. Two models sharing the same `poly` yield completely different results if any reflection or XOR parameter differs.",
    usage: "Select a preset `Algorithm` (default `CRC-32/ISO-HDLC`) or `Custom` (`width`/`poly`/`init`/`refIn`/`refOut`/`xorOut`) with `inputMode` (`auto`/`text`/`hex`) to emit lowercase hex without `0x`.",
    tips: [
      "CRC is linear and non-cryptographic—anyone can forge or collide it (`crc32` collision / polynomial reversal).",
      "Non-multiple-of-`8` widths are left-zero-padded; verify exact model aliases like `/ARC`, `/MODBUS`, and `/XMODEM`.",
    ],
  },

  fletcher: {
    what: "Fletcher-16 / Fletcher-32 Dual-Accumulator Checksum: fast position-sensitive error-detection checksum selectable between `16`-bit and `32`-bit widths.",
    principle: "Maintains two running sums `sum1` and `sum2` (`sum1` accumulates data units, `sum2` accumulates `sum1`), detecting byte swaps:\n\n- **Fletcher-16**: `8`-bit bytes reduced $\\bmod 255$, packing `(sum2 << 8) | sum1`.\n- **Fletcher-32**: little-endian `16`-bit words (zero-padding an odd trailing byte) reduced $\\bmod 65535$, packing `(sum2 << 16) | sum1`.",
    usage: "One-way `run`: enter data and choose `16` or `32` bit width to compute the hex Fletcher checksum.",
    tips: [
      "Similar to `Adler-32` (`\\bmod 65521`), except `Fletcher` uses $2^k - 1$ moduli (`255` and `65535`) for fast ones'-complement reduction.",
    ],
  },

  generateAllChecksums: {
    what: "Batch Checksum Scanner: computes all `171` named `CRC` models plus `Fletcher-8/16/32/64` and `Adler-32` in one multi-line report for rapid checksum identification.",
    principle: "Evaluates every built-in `CRC` preset alongside `Fletcher` and `Adler-32` in deterministic canonical order so unknown protocol checksums can be matched against known inputs immediately.",
    usage: "Filter by `Length` (`All` or specific bit width), toggle `Include names`, set `inputMode`, then switch to `crcChecksum` for targeted verification.",
    tips: [
      "Filter by bit width (`16`/`32`) first to keep the output compact when matching a known checksum length.",
    ],
  },

  generateAllHashes: {
    what: "Batch Digest Scanner: computes `44` standard cryptographic and fuzzy digests (`MD2`/`MD4`/`MD5`/`MD6`, `SHA` family, `Whirlpool` variants, `GOST`, `SSDEEP`/`CTPH`, etc.) in one report.",
    principle: "Runs all `44` built-in hash functions in deterministic order with optional output-width filtering to identify unknown digests against candidate plaintexts.",
    usage: "Select `Length` (`All` or target bit width) and toggle `Include names`; switch to the individual hash op for fine-grained parameter control.",
    tips: [
      "`SSDEEP` and `CTPH` are fuzzy signatures—never compare them for exact string equality.",
      "Check exact variant names (`Whirlpool` vs `Whirlpool-T` vs `Whirlpool-0`) rather than digest length alone.",
    ],
  },

  ghash: {
    what: "AES-GCM `GHASH` Authenticator Core: evaluates the $\\mathrm{GF}(2^{128})$ polynomial hash over associated data (`AAD`) and ciphertext with hash subkey `H`.",
    principle: "With hash subkey $H = E_K(0^{128})$, zero-pads `AAD` and ciphertext to `16`-byte blocks and iterates $Y_i = (Y_{i-1} \\oplus X_i) \\cdot H$ in $\\mathrm{GF}(2^{128})$ (modulo $x^{128} + x^7 + x^2 + x + 1$), finally absorbing the `128`-bit bit-length block $\\mathrm{len}(A) \\| \\mathrm{len}(C)$. The full GCM tag is $T = \\mathrm{GHASH} \\oplus E_K(J_0)$.",
    usage: "Supply `H` (`16`-byte hex), optional `aad` (hex), and ciphertext (hex) as main input to output the `16`-byte `GHASH` hex value.",
    tips: [
      "`H` is $E_K(0^{128})$, **not** the raw AES key `K`; `GHASH` alone does not include the final $\\oplus E_K(J_0)$ mask.",
      "For nonce-reuse tag forgery attacks, see `aesGcm` / `sm4GcmForgery`.",
    ],
  },

  grostl: {
    what: "Grøstl Wide-Pipe Cryptographic Hash (`NIST SHA-3` Finalist, 2010): builds `256`- and `512`-bit digests from two parallel AES-inspired permutations `P` and `Q` over a double-width state.",
    principle: "Uses a `512`-bit state for `Grøstl-256` and `1024`-bit state for `Grøstl-512` (`8×8` / `8×16` byte matrices) with parallel compression:\n\n$$H_i = P(H_{i-1} \\oplus M_i) \\oplus Q(M_i) \\oplus H_{i-1}$$\n\nEach round executes AES-style `SubBytes`, row shifts, and MDS column mixing with bitwise-complement round constants for `P` (`0x00..0x70`) and `Q` (`0xff..0x8f`), finishing with truncated output transform $P(H) \\oplus H$.",
    usage: "Choose `Grøstl-256` or `Grøstl-512` and `inputMode` (`text`/`hex`) to compute the lowercase hex digest.",
    tips: [
      "The final $P(H) \\oplus H$ truncation prevents length-extension attacks.",
    ],
  },

  hkdf: {
    what: "HKDF (`RFC 5869`) Extract-and-Expand Key Derivation Function: distills high-entropy input keying material (`IKM`) into a `PRK` and expands it into context-bound subkeys.",
    principle: "Executes two `HMAC`-based stages via native `WebCrypto` `subtle.deriveBits`:\n\n- **Extract**: $\\mathrm{PRK} = \\mathrm{HMAC}(\\mathrm{salt}, \\mathrm{IKM})$ (defaults to all-zero salt when empty).\n- **Expand**: iteratively generates $T(i) = \\mathrm{HMAC}(\\mathrm{PRK}, T(i-1) \\| \\mathrm{info} \\| i)$ with $T(0) = \\varepsilon$ and truncates $T(1) \\| T(2) \\| \\cdots$ to `keyLen` bytes.",
    usage: "Enter `IKM` (`ikmFormat`: `utf8`/`hex`/`base64`), optional `salt`/`saltFormat`, optional `info`/`infoFormat`, `keyLen` (default `32`), and `hash` to output hex.",
    tips: [
      "Use `HKDF` on high-entropy secrets (e.g., `ECDH` shared secrets)—for weak human passwords, use `PBKDF2`, `scrypt`, or `Argon2` instead.",
      "Changing `info` cleanly domain-separates encryption, IV, and MAC keys from the same `PRK`.",
    ],
  },

  ipChecksum: {
    what: "Internet `RFC 1071` One's-Complement `16`-Bit Checksum: sums big-endian `16`-bit words with end-around carry and complements the result, used in `IPv4`, `TCP`, and `UDP` headers.",
    principle: "Groups input bytes into big-endian `16`-bit words (zero-padding an odd trailing byte on the right), accumulates $S$ by folding every carry above bit `15` back into the low `16` bits, and returns bitwise complement $c = \\overline{S}$ (`0xFFFF` for empty input). Summing data together with its valid checksum always yields `0xFFFF`.",
    usage: "No parameters; supply raw bytes (or UTF-8 text) covering the exact header/pseudo-header region to compute the lowercase hex checksum.",
    tips: [
      "For `TCP`/`UDP` verification, prepend the `IPv4`/`IPv6` pseudo-header and zero the checksum field before invoking this op.",
    ],
  },

  jh: {
    what: "JH Bitsliced Cryptographic Hash (`NIST SHA-3` Finalist, Hongjun Wu, 2010): iterates a `42`-round `1024`-bit bitslice bijection `E8` to produce `224`/`256`/`384`/`512`-bit digests.",
    principle: "XORs each `512`-bit message block into the left half of the `1024`-bit state, applies `42`-round permutation `E8` (`6` rounds of bitsliced `4`-bit S-boxes `S0`/`S1` selected by round constants + MDS linear layer + `SWAP{1..32}`, plus `1` row-swap round per `7`-round cycle), then XORs the message block into the right half and truncates the final state.",
    usage: "Select variant (`JH-224`/`256`/`384`/`512`) and `inputMode` (`text`/`hex`) to generate the lowercase hex digest.",
    tips: [
      "Its bitslice gate design makes `JH` unusually fast on SIMD CPUs; consider it when a non-SHA `224`–`512`-bit digest appears in crypto CTFs.",
    ],
  },

  lyra2: {
    what: "Lyra2 Memory-Hard Password KDF (`PHC` Finalist): uses a `768`-bit `BLAKE2b` sponge to populate and randomly walk a state-dependent memory matrix.",
    principle: "Pads password, `salt`, and `basil` parameter block (`pad10*1`) into a `768`-bit (`12`-word) `BLAKE2b` sponge (`12`-round full / `1`-round reduced `G`), fills an `mCost × nCols` memory matrix, then runs alternating odd/even **Wandering** rounds reading state-dependent matrix positions before squeezing `kLen` little-endian bytes.",
    usage: "Enter password plus `salt`, `tCost` (rounds, default `2`), `mCost` (rows $\\ge 2$, default `4`), `nCols` (default `256`), and `kLen` (default `32`) to obtain hex output.",
    tips: [
      "Every parameter (`kLen`, lengths, `tCost`, `mCost`, `nCols`) is absorbed in the `basil` header—changing any single option alters the entire digest.",
    ],
  },

  md4: {
    what: "MD4 `128`-Bit Cryptographic Digest (Ron Rivest, 1990): legacy `32`-hex hash broken for collisions yet still critical in forensics as the core of Windows `NTLM` password hashes.",
    principle: "Splits padded data into `512`-bit blocks and compresses a `128`-bit (`4×32`-bit) state across `3` rounds (`48` steps) of bitwise nonlinear mixing and rotations. One-way and irreversible.",
    usage: "One-way `run`: enter text or hex to compute the `32`-char lowercase hex `MD4` digest.",
    tips: [
      "In Windows `SAM`/Active Directory forensics, `NTLM = MD4(UTF-16LE(password))`—check `NTLM` whenever `32`-hex hashes accompany Windows dumps.",
      "Collision-broken since 1995; never use `MD4` for modern security integrity.",
    ],
  },

  murmur3_32: {
    what: "MurmurHash3 (`x86` `32`-Bit) Non-Cryptographic Hash: high-speed, high-dispersion `32`-bit hash widely used in hash tables, Bloom filters, and binary protocol signatures.",
    principle: "Mixes `4`-byte little-endian blocks via multiply-rotate-multiply (`c1 = 0xcc9e2d51`, `c2 = 0x1b873593`), folds trailing `1..3` bytes, XORs byte length, and applies a final `3`-step `fmix32` XOR-shift-multiply avalanche finalizer (default `seed = 0`).",
    usage: "One-way `run`: enter input data (and seed if configured) to output the `8`-char hex `MurmurHash3-32` digest.",
    tips: [
      "Non-cryptographic and seed-sensitive—always verify the exact `seed` used by a reverse-engineering target.",
    ],
  },

  parityBit: {
    what: "Binary Parity Bit Codec (`even` / `odd`): appends or prepends a single check bit so each bit group contains an even or odd total number of `1`s.",
    principle: "- **Even parity**: adds `0` if popcount is even, `1` if odd.\n- **Odd parity**: adds `1` if popcount is even, `0` if odd.\n- Detects any odd number of bit flips (misses even flips and cannot correct errors). `decode` strips the bit at the configured `position` without rejecting parity mismatches.",
    usage: "Choose `even`/`odd`, `position` (`start`/`end`), optional block `delimiter`, and `encode`/`decode` over `0`/`1` bitstrings.",
    tips: [
      "Serial framing `8E1`/`8O1` denotes `8` data bits + even/odd parity + `1` stop bit (`8N1` has no parity).",
    ],
  },

  pbkdf2: {
    what: "PBKDF2 (`RFC 2898` / `RFC 8018`) Password Key Derivation Function: iteratively stretches a password and `salt` via `HMAC` to slow offline brute-force attacks.",
    principle: "Computes derived key blocks via `WebCrypto` `subtle.deriveBits`:\n\n$$\\mathrm{DK} = \\mathrm{Trunc}_{\\mathrm{dkLen}}(T_1 \\| T_2 \\| \\cdots), \\quad T_i = U_1 \\oplus U_2 \\oplus \\cdots \\oplus U_c$$\n\nwhere $U_1 = \\mathrm{PRF}(P, S \\| \\mathrm{INT}_{32\\mathrm{BE}}(i))$ and $U_k = \\mathrm{PRF}(P, U_{k-1})$ using `HMAC-SHA-1/256/384/512`.",
    usage: "Enter UTF-8 password, `salt`/`saltFormat` (`utf8`/`hex`/`base64`), `iterations` (default `1000`), `keyLen` (default `32`), and `hash` to output hex.",
    tips: [
      "Real systems use `100,000+` iterations, whereas CTF challenges often specify small iteration counts (`100`–`4096`) for quick verification.",
    ],
  },

  pearson: {
    what: "Pearson `8`-Bit Lookup-Table Hash (Peter K. Pearson, CACM 1990): ultra-lightweight non-cryptographic hash iterating $h \\leftarrow T[h \\oplus c]$ over a `256`-byte permutation table.",
    principle: "Initializes $h = 0$ and updates $h = T[h \\oplus c]$ per input byte $c$ using the canonical `256`-entry permutation table $T$. Multi-byte outputs (`1..32` bytes) re-run for byte index $j$ with virtual first byte $(\\mathrm{msg}[0] + j) \\bmod 256$ (or $j$ for empty input).",
    usage: "Enter UTF-8 text or hex bytes and choose output length (`1..32` bytes, default `8`) to inspect hex and decimal outputs.",
    tips: [
      "Not cryptographically secure—trivial to collide because the `8`-bit state and table `T` are public; outputs depend critically on the exact permutation table.",
    ],
  },

  poseidon: {
    what: "Poseidon Prime-Field ZK Hash (`USENIX Security 2021`): arithmetic-circuit-friendly `HADES` sponge operating over prime fields $\\mathbb{F}_p$ (`BN254` / `BLS12-381`) rather than bitstrings.",
    principle: "Applies `R_F/2` full rounds → `R_P` partial rounds → `R_F/2` full rounds to a $t$-element state vector:\n\n1. **ARK**: adds Grain-LFSR-derived round constants.\n2. **S-box**: applies $x^5$ (valid because $\\gcd(5, p-1) = 1$) to all $t$ elements in full rounds and only `state[0]` in partial rounds.\n3. **MDS Mix**: multiplies by the $t \\times t$ Cauchy MDS matrix $M_{i,j} = (x_i + y_j)^{-1} \\in \\mathbb{F}_p$.\n\nShips both `circomlib/IAIK` (`BN254 t=2/3/5/6`, `t=3` has `R_P=57`) and `HorizenLabs` reference (`BN254 t=3 R_P=56`, `BLS12-381 t=2/3`) constant flavors—**not interchangeable**.",
    usage: "Enter `1..t-1` field elements ($0 \\le x < p$, decimal or hex), select constant flavor and padding mode, and output either the first element or full state (`dec`/`hex`).",
    tips: [
      "Always check whether a `circom`/`snarkjs` challenge uses `circomlib` (`R_P=57` at `t=3`) or `HorizenLabs` (`R_P=56`) constants before comparing hashes.",
      "Completely unrelated to bit-level `SHA-3`—strings must be packed into field elements first.",
    ],
  },

  poseidon2: {
    what: "Poseidon2 Prime-Field ZK Hash (`CRYPTO 2023`): next-generation ZK hash (`Plonky3` / `RISC Zero` / `zkSync`) splitting the linear layer into cheap external (`M_E`) and sparse internal (`M_I`) matrices.",
    principle: "Improves on original `Poseidon` with an initial $M_E$ multiply followed by $R_F/2$ external rounds (`full ARK → x^5 → M_E`), $R_P$ internal rounds (`state[0] ARK → x^5 → M_I`), and $R_F/2$ external rounds:\n\n- **`M_E`**: lightweight circulant/M4 matrix.\n- **`M_I`**: diagonal + all-ones sparse matrix reducing partial-round multiplications to linear sums.\n- Ships verbatim official instances for `BN254 t=3` (`d=5, R_F=8, R_P=56`) and `BLS12-381 t=2/3/4` (`R_P=56`).",
    usage: "Select curve/width instance, padding convention (`tail zeros` compress-style or `leading initial state`), and decimal/hex formats for `0..t` field elements.",
    tips: [
      "`Poseidon2` constants share nothing with original `Poseidon` even at identical `(R_F, R_P)`—confirm algorithm version first.",
    ],
  },

  scrypt: {
    what: "scrypt Memory-Hard Password KDF (`RFC 7914`, Colin Percival): defends against GPU/ASIC brute-force via `PBKDF2-HMAC-SHA256`, `Salsa20/8` `BlockMix`, and sequential-then-random `ROMix` memory lookups.",
    principle: "1. Expands $B = \\mathrm{PBKDF2\\text{-}HMAC\\text{-}SHA256}(P, S, 1, p \\cdot 128 r)$.\n2. Runs `ROMix(B_i, N)` per parallel lane: builds lookup table $V[i] = X$ for $i = 0..N-1$ via `BlockMix` (`Salsa20/8`), then mixes $j = \\mathrm{Integerify}(X) \\bmod N$, $X = \\mathrm{BlockMix}(X \\oplus V[j])$ over $\\approx 128 r N$ bytes.\n3. Finalizes $\\mathrm{DK} = \\mathrm{PBKDF2\\text{-}HMAC\\text{-}SHA256}(P, B, 1, \\mathrm{dkLen})$.",
    usage: "Enter password (`UTF-8`/`hex`/`Base64`), `salt`, power-of-two `N`, `r` (typically `8`), `p` (typically `1`), and `dkLen` (default `32`).",
    tips: [
      "Doubling `N` doubles both memory ($128 r N$ bytes) and CPU cost—start small (`N=1024`) when testing pipelines.",
    ],
  },

  sha0: {
    what: "SHA-0 (`FIPS 180`, 1993): obsolete `160`-bit (`40`-hex) precursor to `SHA-1` withdrawn shortly after publication due to a missing message-schedule rotation.",
    principle: "Compresses `512`-bit blocks across `80` rounds over five `32`-bit words like `SHA-1`, except message expansion omits the `1`-bit left rotation: $W_t = W_{t-3} \\oplus W_{t-8} \\oplus W_{t-14} \\oplus W_{t-16}$.",
    usage: "One-way `run`: enter text (or set `inputType=hex`) to compute the `40`-char hex `SHA-0` digest.",
    tips: [
      "Visually identical in length (`40` hex) to `SHA-1` and `RIPEMD-160`; cryptographically broken and only encountered in legacy protocols or crypto-history CTFs.",
    ],
  },

  sha1: {
    what: "SHA-1 (`FIPS 180-4`): classic `160`-bit (`40`-hex) Merkle–Damgård message digest—deprecated for collision resistance since the 2017 `SHAttered` practical collision.",
    principle: "Pads input to `512`-bit blocks, expands `16` words to `80` via $W_t = \\mathrm{ROTL}_1(W_{t-3} \\oplus W_{t-8} \\oplus W_{t-14} \\oplus W_{t-16})$, and mixes five `32`-bit state registers through `80` rounds.",
    usage: "One-way `run`: enter input data to generate the `40`-char lowercase hex `SHA-1` digest.",
    tips: [
      "Still common in Git object hashes, `HMAC-SHA1`/`TOTP`, and CTF forensics, though unsuitable for new collision-resistant signatures.",
    ],
  },

  sha2: {
    what: "SHA-2 Unified Family (`FIPS 180-4`): computes all six standard `SHA-2` digests—`SHA-512`, `SHA-384`, `SHA-256`, `SHA-224`, `SHA-512/256`, and `SHA-512/224`—with configurable round counts.",
    principle: "Iterates Merkle–Damgård compression over `512`-bit blocks (`32`-bit words, `64` rounds for `224`/`256`) or `1024`-bit blocks (`64`-bit words, `80` rounds for `384`/`512`/`512-256`/`512-224`). `SHA-224`, `SHA-384`, `SHA-512/256`, and `SHA-512/224` use **distinct initial values (`IV`)**, never plain truncations of `SHA-256`/`SHA-512`.",
    usage: "Select `Size` and keep standard `rounds256 = 64` / `rounds512 = 160` (change rounds only for custom reduced-round research) to emit lowercase hex.",
    tips: [
      "Pure-JS implementation matches official `FIPS 180-4` vectors including `SHA-224` and `SHA-512/256` omitted by WebCrypto.",
    ],
  },

  sha256: {
    what: "SHA-256 (`FIPS 180-4`): the ubiquitous `256`-bit (`64`-hex) cryptographic hash function used across TLS, Bitcoin, code signing, and CTF challenges.",
    principle: "Pads data with `0x80`, zeros, and `64`-bit big-endian bit length into `512`-bit blocks, running `64` rounds of bitwise `Ch`/`Maj` and $\\Sigma_0$/$\\Sigma_1$ rotations with prime-cube-root constants over eight `32`-bit registers.",
    usage: "One-way `run`: enter text or bytes to compute the `64`-char lowercase hex `SHA-256` digest.",
    tips: [
      "Vulnerable to length-extension attacks when misused as `SHA256(key || msg)`—use `HMAC-SHA256` (`hmac`) for authentication.",
      "Cannot be distinguished by length alone from `SM3`, `SHA3-256`, `Keccak-256`, or `BLAKE3`.",
    ],
  },

  sha384: {
    what: "SHA-384 (`FIPS 180-4`): `384`-bit (`96`-hex) `SHA-2` digest built on the `64`-bit `SHA-512` compression engine with an independent initial value.",
    principle: "Processes `1024`-bit blocks through `80` `64`-bit rounds initialized from the `9th..16th` prime square-root IVs (distinct from `SHA-512`) and outputs the first six `64`-bit state words, naturally thwarting naive length-extension against the `128`-bit truncated state.",
    usage: "One-way `run`: enter input data to emit the `96`-char lowercase hex `SHA-384` digest.",
    tips: [
      "`SHA-384` is **not** the first `96` hex characters of `SHA-512` because its `IV` differs completely.",
    ],
  },

  sha512: {
    what: "SHA-512 (`FIPS 180-4`): `512`-bit (`128`-hex) `SHA-2` digest optimized for `64`-bit architectures (`80` rounds over `1024`-bit message blocks).",
    principle: "Pads input with `0x80`, zeros, and a `128`-bit big-endian bit-length field into `1024`-bit blocks, updating eight `64`-bit state words over `80` compression rounds.",
    usage: "One-way `run`: enter input data to generate the `128`-char lowercase hex `SHA-512` digest.",
    tips: [
      "On `64`-bit CPUs `SHA-512` often outperforms `SHA-256` per byte; do not confuse `128`-hex output with `Whirlpool`, `BLAKE2b`, or `SHA3-512`.",
    ],
  },

  skein: {
    what: "Skein Cryptographic Hash (`NIST SHA-3` Finalist, Ferguson/Lucks/Schneier, 2010): fastest SHA-3 finalist built on the `Threefish` tweakable block cipher in Unique Block Iteration (`UBI`) mode.",
    principle: "Feeds each message block $M_i$ through `Threefish` keyed by the previous chaining value $X_{i-1}$ with tweak $[T_0, T_1]$ (byte counter + `CFG`/`MSG`/`OUT` block-type and `FIRST`/`FINAL` flags) in Matyas–Meyer–Oseas mode:\n\n$$X_i = \\mathrm{Threefish}_{X_{i-1},\\,T_0,T_1}(M_i) \\oplus M_i$$\n\nSupports `256`/`512`/`1024`-bit internal states and `224`–`1024`-bit outputs.",
    usage: "Pick a `state-output` variant (e.g., `Skein-512-512`) and `inputMode` (`text`/`hex`) to compute the hex digest.",
    tips: [
      "`Threefish` is the underlying tweakable cipher while `Skein` is the `UBI` hash wrapper—distinct from `Whirlpool`'s Miyaguchi–Preneel AES-like core.",
    ],
  },

  sm3: {
    what: "SM3 Chinese National Cryptographic Hash (`GB/T 32905-2016` / `GM/T 0004-2012`): China's `256`-bit (`64`-hex) commercial cryptographic digest corresponding to `SHA-256`.",
    principle: "Pads messages to `512`-bit blocks (big-endian `64`-bit length), expands `16` words into `68` `W` and `64` `W'` words via `P1` permutations, and compresses eight `32`-bit registers across `64` rounds using `FF`/`GG` boolean functions and `T_j` constants (`0x79cc4519` for $j < 16$, `0x7a879d8a` for $j \\ge 16$).",
    usage: "One-way `run`: enter text or bytes to generate the `64`-char lowercase hex `SM3` digest.",
    tips: [
      "When a challenge references Chinese commercial crypto (`SM2`/`SM4`/`GM`), check `SM3` alongside `SHA-256` for any `64`-hex digest.",
    ],
  },

  ssdeep: {
    what: "SSDEEP Context-Triggered Piecewise Hash (`CTPH`, Kornblum 2006): generates and compares fuzzy similarity signatures (`blocksize:hash1:hash2`) for malware and document clustering.",
    principle: "Slides an Adler-style rolling hash across the input to trigger chunk boundaries dynamically, hashes each piece into a `Base64` character, and encodes `blocksize:hash1:hash2`. Comparison scores compatible block sizes from `0` (unrelated) to `100` (near-identical).",
    usage: "In `generate` mode, pass text/file in `A`; in `compare` mode, supply signatures in `A` and `B` (or two lines in `A`).",
    tips: [
      "Fuzzy similarity scores indicate structural overlap, **never** cryptographic integrity or exact identity.",
    ],
  },

  streebog: {
    what: "Streebog (`GOST R 34.11-2012` / `RFC 6986`): Russian federal standard `512`-bit (`256`-bit variant) cryptographic hash using a `12`-round `512`-bit Miyaguchi–Preneel block cipher.",
    principle: "Compresses `512`-bit blocks right-to-left via $g_N(h, m) = E_{\\mathrm{LPS}(h \\oplus N)}(m) \\oplus h \\oplus m$, where each of `12` rounds applies:\n\n1. `S`: `256`-entry byte S-box $\\pi$.\n2. `P`: `8×8` byte matrix transpose.\n3. `L`: `64`-bit $\\mathrm{GF}(2)$ linear matrix multiplication.\n\nFinalizes with two extra compressions over bit counter $N$ and modular block checksum $\\Sigma$; `256`-bit uses a distinct IV and takes the high `256` bits (passes all `RFC 6986 §10` vectors).",
    usage: "Enter `text` or `hex` and select `len = 512` (`128` hex) or `256` (`64` hex).",
    tips: [
      "Frequently encountered in Russian CTFs and `GOST` / `Kuznyechik` crypto suites.",
    ],
  },

  verhoeff: {
    what: "Verhoeff Dihedral-Group Check Digit ($D_5$): decimal check-digit algorithm catching `100%` of single-digit typos and `100%` of adjacent transpositions (used in India's `Aadhaar` and German VAT IDs).",
    principle: "Combines three fixed lookup tables—the non-commutative $10 \\times 10$ Cayley table $d$ of $D_5$, the `8`-cycle position permutation $p[i \\bmod 8]$, and group inverse $\\mathrm{inv}$—processing digits **right-to-left** via $c \\leftarrow d[c][p[i \\bmod 8][n_i]]$. Valid numbers end at $c = 0$; generating appends placeholder `0` and emits $\\mathrm{inv}[c]$ (`236 → 2363`).",
    usage: "Select `validate` (checks string and prints expected digit), `generate` (appends check digit), or `strip` (validates and removes check digit); spaces/hyphens are ignored.",
    tips: [
      "Unlike `Luhn` (which misses `09 ↔ 90` swaps), `Verhoeff` catches every adjacent digit swap.",
      "Always iterate **right-to-left**—left-to-right evaluation breaks every vector.",
    ],
  },

  whirlpool: {
    what: "Whirlpool `512`-Bit Cryptographic Hash (`ISO/IEC 10118-3:2004`, Barreto & Rijmen): Miyaguchi–Preneel compression built on a dedicated `10`-round `512`-bit AES-like cipher `W`.",
    principle: "Updates the `8×8` byte state via $H_i = W_{H_{i-1}}(m_i) \\oplus m_i \\oplus H_{i-1}$, where each round $\\rho[k] = \\sigma[k] \\circ \\theta \\circ \\pi \\circ \\gamma$ applies:\n\n- **`\\gamma` (`SubBytes`)**: `8`-bit S-box built from `4`-bit mini-boxes $E, E^{-1}, R$.\n- **`\\pi` (`ShiftColumns`)**: rotates column $j$ downward by $j$.\n- **`\\theta` (`MixRows`)**: multiplies rows by circulant matrix `cir(1,1,4,1,8,5,2,9)` in $\\mathrm{GF}(2^8)$.\n- **`\\sigma` (`AddRoundKey`)**: XORs `K^r`.\n\nPads with `0x80`, zeros to $\\equiv 32 \\pmod{64}$, and a `256`-bit big-endian bit length (all `8` ISO test vectors verified).",
    usage: "No parameters; enter UTF-8 text or hex bytes to compute the fixed `128`-char hex `Whirlpool` digest.",
    tips: [
      "To test historical `Whirlpool-0`/`Whirlpool-T` or non-standard round counts, use `whirlpoolHash`.",
    ],
  },

  whirlpoolHash: {
    what: "Whirlpool Multi-Variant Hash (`Whirlpool` / `Whirlpool-T` / `Whirlpool-0`): computes `512`-bit (`128`-hex) `ISO/IEC 10118-3` digests across standard and historical S-box/round variants.",
    principle: "Implements Miyaguchi–Preneel compression over the `8×8` `512`-bit `W` cipher across all three historical iterations (`Whirlpool-0` 2000, `Whirlpool-T` 2001, standardized `Whirlpool` 2003) with configurable `rounds` (standard `10`).",
    usage: "Select `Variant` (default `Whirlpool`) and `rounds` (default `10`) to emit `128` lowercase hex characters.",
    tips: [
      "Always verify whether a legacy reference vector targets standard `Whirlpool` or historical `Whirlpool-0`/`Whirlpool-T`.",
    ],
  },

  xoodyakHash: {
    what: "Xoodyak-Hash (`NIST LWC` Finalist): `32`-byte (`64`-hex) lightweight hash wrapping the `12`-round `384`-bit `Xoodoo` permutation in single-color `Cyclist` sponge mode.",
    principle: "- **`Xoodoo[12]`**: transforms a `3 × 4 × 32`-bit state through $\\theta$ (column parity $P = A_0 + A_1 + A_2$, $E = P \\lll (1,5) + P \\lll (1,14)$), $\\rho_{\\mathrm{west}}$, $\\iota$ (`12` round constants `0x058..0x012`), $\\chi$ ($A_y \\mathrel{+}= \\lnot A_{y+1} \\cdot A_{y+2}$), and $\\rho_{\\mathrm{east}}$.\n- **`Cyclist` hash mode**: absorbs `16`-byte blocks (`Rhash = 16`, frame `0x01`, initial color `0x01`) and squeezes `16 + 16 = 32` bytes (byte-exact against official NIST `genKAT`).",
    usage: "One-way `run`: enter text or hex bytes to generate the fixed `64`-char hex `Xoodyak-Hash` digest.",
    tips: [
      "Unrelated to `SHA3-256` (`Keccak-f[1600]`) or `Ascon-Hash`; match the empty-string KAT `ea152f2b...` when validating custom implementations.",
    ],
  },

  xorChecksum: {
    what: "Column-Wise XOR Block Checksum (`LRC`): splits data into fixed `k`-byte blocks and XORs every column across blocks to produce a `k`-byte hex check value.",
    principle: "For block width $k$, computes output byte $i$ as $\\bigoplus_j b_{j,i}$ (zero-padding a short final block). At $k = 1$, reduces to the classic single-byte Longitudinal Redundancy Check (`LRC`) used in serial/embedded framing.",
    usage: "Set block size `k` (default `4`, positive integer) and enter text or bytes to emit `k` lowercase hex bytes with no delimiter.",
    tips: [
      "Because $x \\oplus x = 0$, two identical bit flips in the same column cancel out—never treat `XOR` checksums as cryptographic.",
    ],
  },

  yescrypt: {
    what: "yescrypt Hardened Password KDF (Solar Designer, Openwall): Linux `crypt(3)` memory-hard KDF strengthening `scrypt` with `pwxform` `12 KB` S-box mixing, memory wrapping, and a `SCRAM` tail.",
    principle: "Supports three modes via `flags`: `scrypt-compatible` (`flags=0`, exact `RFC 7914`), `worm` (`flags=1`), and default `rw` (pre-hashes with `HMAC(\"yescrypt\")`, runs `pwxform` S-box lookups inside `smix`, and finishes with a side-channel-resistant `SCRAM` `SHA-256` pass). Memory scales as $128 \\cdot N \\cdot r$ bytes (`N` power of `2`).",
    usage: "Enter password, `salt`, `mode` (`rw`/`worm`/`scrypt`), `N` (default `2048 ≈ 32 MB`; use `4..64` for fast CTF checks), `r` (`8`), `p` (`1`), `t` (`0`), and `dkLen`.",
    tips: [
      "Keep `N` small when prototyping in the browser (`N=4` matches Openwall's `0cd5af76eb241df8...` vector).",
      "For `p > 1`, `PBKDF2` block counters are big-endian per `RFC 2898`.",
    ],
  },

  barcodeGen: {
    what: "Multi-Symbology Barcode Generator (`8` Formats): renders `Code128`, `EAN-13`, `UPC-A`, `Code39`, `ITF-14`, `DataMatrix`, `PDF417`, and `Aztec` PNGs with quiet zones via `bwip-js`.",
    principle: "Computes exact symbology geometry and draws a lossless `PNG` with compliant quiet zones (`10`–`11` modules for `1D`, `2` modules for `DataMatrix`):\n\n- **`Code128`**: auto-switches code sets `A`/`B`/`C` with a $\\bmod 103$ check codeword.\n- **`EAN-13`/`UPC-A`/`ITF-14`**: computes or verifies the $\\bmod 10$ check digit.\n- **`DataMatrix`/`PDF417`/`Aztec`**: encodes arbitrary UTF-8/Chinese text with `Reed-Solomon` (`ECC 200`) error correction.",
    usage: "Enter text and select symbology (`auto` or explicit format; `Code128` takes printable ASCII, `Code39` takes `0-9 A-Z` and `- . space $ / + %`) to download the PNG and inspect module/check-digit details.",
    tips: [
      "Missing quiet zones or blurry scaling are the top causes of barcode scan failures; use `DataMatrix` for non-ASCII/Chinese text.",
    ],
  },

  barcodeIdentify: {
    what: "Barcode Symbology & Check-Digit Triage: inspects a digit string or `2D` matrix to identify `QR`/`Aztec`/`DataMatrix` vs `EAN`/`UPC`/`ISBN`/`Code39` and validate check digits.",
    principle: "Distinguishes `2D` codes by finder-pattern geometry and `1D` product codes by length, allowed character set, start/stop sentinels, and check rules ($\\bmod 10$ for `EAN-13`/`UPC-A`/`ISBN-13`, $\\bmod 11$ for `ISBN-10`).",
    usage: "Paste a barcode digit string or `0/1` matrix to see candidate symbologies and check-digit verdicts.",
    tips: [
      "Run this first on unknown numeric codes or matrices, then pivot to `qrDecode`, `ean13`, or `barcodeGen`.",
    ],
  },

  bin2img: {
    what: "Binary Bitstream to Dot-Matrix PNG Renderer: reshapes a `0`/`1` bitstring into a black-and-white `PNG` to reveal hidden text, flags, or QR codes.",
    principle: "Wraps the `0`/`1` sequence row-by-row at the chosen `width` (auto-picking an approximate square $\\lfloor \\sqrt{L} \\rfloor$ when blank), mapping `1` to black and `0` to white (invertible) with integer pixel scaling $N \\times N$.",
    usage: "Paste the `0`/`1` string, optionally set `width`, `scale`, and `invert`, and download or inspect the rendered `PNG`.",
    tips: [
      "Factor the total bit count $L$ and test divisor widths (`21`, `25`, `29` for QR versions, or rectangular banner widths) until patterns align.",
    ],
  },

  bitplaneSlicing: {
    what: "Image Bit-Plane Slicer: isolates any single bit (`0 = LSB` through `7 = MSB`) of an `R`/`G`/`B`/gray channel into a high-contrast black-and-white image.",
    principle: "For every pixel channel byte $v \\in [0, 255]$, extracts $(v \\gg k) \\mathbin{\\&} 1$ (`0` → white, `1` → black). Upper bits (`bit 7..4`) carry visual structure, whereas `bit 0` (`LSB`) and `bit 1` expose embedded `LSB` steganography patterns.",
    usage: "Upload an image and select channel (`R`/`G`/`B`/`Gray`) and bit index (`0..7`) to render that bit-plane.",
    tips: [
      "Inspect `bit 0` and `bit 1` across every RGB channel first—hidden QR codes and flags frequently hide in a single color plane.",
    ],
  },

  bmpPalette: {
    what: "Indexed BMP Palette Steganalysis: inspects `1`/`4`/`8`-bit `BMP` color tables (`B, G, R, A` entries) for `LSB`, ordering, difference, and unused-index hidden payloads.",
    principle: "Parses the `BMP` header and `4`-byte `BGRA` palette table, running four read-only extraction heuristics:\n\n1. **Palette LSB** across configurable `lsbChannels` (`bgr` default, `MSB`/`LSB` bit order).\n2. **Luminance index-order anomalies** detecting scrambled palette indices.\n3. **Adjacent-entry delta LSB**.\n4. **Unused palette entries** never referenced by any pixel, flagging `flag{...}`/`ctf{...}` hits.",
    usage: "Upload a `BMP` (or paste `hex`/`Base64`), tune `lsbChannels` (`bgr` default) and dump limit to review ASCII previews and flag matches.",
    tips: [
      "If pixels use only a few palette entries, check unused entries and palette `LSB` first; remember `BMP` stores bytes as `B, G, R, A`.",
    ],
  },

  gifCompose: {
    what: "Animated GIF89a Composer: builds an animated `GIF` from multiple frames with custom per-frame delay (`ms`) and loop count—the exact inverse of `gifFrames`.",
    principle: "Pure-JS `GIF89a` encoder: builds an exact global color table (or median-cut quantizes $>256$ colors via `RGB555` nearest match), attaches `Graphic Control Extension` delays in centiseconds ($\\lfloor \\mathrm{ms}/10 \\rfloor$), compresses index streams with `12`-bit `LZW` (`CLEAR` reset at `4096`), and writes a `NETSCAPE2.0` loop extension.",
    usage: "Upload the first frame and paste additional `Base64`/data-URL frames (`>= 2` total), configure per-frame delay (`ms`) and loop count (`0` = infinite), and download the `GIF`.",
    tips: [
      "`GIF` delays quantize to `10 ms` centiseconds and browsers clamp `<20 ms` to `100 ms`; line art and QR frames stay lossless under `256` colors.",
    ],
  },

  gifFrames: {
    what: "GIF Animated Frame Extractor: decodes an animated `GIF` into individual composited `PNG` frames packaged with timing metadata (`frames.txt`) inside a single `ZIP`.",
    principle: "Performs `LZW` decompression, local/global palette lookup, sub-frame offsets, transparency, and disposal compositing, streaming each frame straight to `PNG` within strict safety caps (`4096` frames, `32 MiB` input, `4,194,304 px` canvas, `128 MiB` ZIP).",
    usage: "Upload a `GIF` and set `maxFrames` (`0` for all frames, or `N` for an explicit prefix) to download the `ZIP` containing `frame_*.png` and `frames.txt`.",
    tips: [
      "Inspect `frames.txt` alongside the images—CTF challenges frequently encode Morse or binary in per-frame delay intervals.",
      "Starting a new extraction cancels any running GIF job cleanly without returning a partial archive.",
    ],
  },

  iccStrip: {
    what: "ICC Color-Profile Stripper: locates and removes embedded `ICC` profiles (`PNG` `iCCP` chunks / `JPEG` `APP2` `ICC_PROFILE` segments) to produce a clean image.",
    principle: "Parses container segments to excise `iCCP` (PNG) or `APP2` `ICC_PROFILE` (JPEG) blocks—which can be tens of kilobytes and are occasionally stuffed with hidden payloads or broken rendering curves—returning clean `Base64` output.",
    usage: "Upload a `PNG` or `JPEG` to obtain the `ICC`-stripped image (`Base64`); inspect raw `ICC` chunks with `pngChunkList`/`jpegAppList` first if stego is suspected.",
    tips: [
      "An unusually large `iCCP` or `APP2` block is a prime stego signal—extract it before stripping.",
    ],
  },

  imageBasic: {
    what: "Image Basic Transform Kit: one-click color inversion, mirroring/flipping, RGB channel isolation, and bit-plane inspection for initial misc image triage.",
    principle: "Applies reversible pixel transforms: inversion computes $255 - v$, flip permutes `(x, y)` coordinates, channel split isolates `R`, `G`, or `B`, and bit-plane slicing reveals low-order bits.",
    usage: "Upload an image and select the transform (`invert` / `flip` / `channel` / `bit-plane`) to check for concealed layers.",
    tips: [
      "Run inversion and single-channel splits early on every image CTF—low-contrast watermarks often pop out immediately.",
    ],
  },

  imageCompress: {
    what: "Image Re-Encoder & Quality Compressor: converts images to `JPEG`, `WebP`, or lossless `PNG` with adjustable quality (`0–100`) and optional max-width downscaling.",
    principle: "`JPEG`/`WebP` discard high-frequency `8×8` DCT coefficients per `quality`, whereas `PNG` uses lossless filtering + `zlib` (ignoring `quality`). Optional `maxWidth` downscales via nearest-neighbor center mapping $\\mathrm{src} = \\lfloor (\\mathrm{dst} + 0.5) \\cdot W_{\\mathrm{src}} / W_{\\mathrm{dst}} \\rfloor$ without upscaling small images.",
    usage: "Upload an image (`Base64`/file), pick `format`, `quality` (`0–100`), and optional `maxWidth` to preview and download.",
    tips: [
      "Never save a stego carrier with lossy `JPEG`/`WebP` if you need exact pixel values—choose `PNG`.",
    ],
  },

  imageDiff: {
    what: "Dual-Image Pixel Comparator (`XOR` / `Diff` / `Add` / `AND` / `OR`): combines two images pixel-by-pixel to expose subtle hidden differences or split visual-cryptography layers.",
    principle: "Aligns Image `A` and Image `B` at `(0, 0)` across their overlapping rectangle and computes channel-wise `XOR`, absolute difference, `Add`, `AND`, or `OR`—canceling identical backgrounds to isolate hidden text or flags.",
    usage: "Load Image `A` and Image `B` in their dedicated input slots (file, `Base64`, or data URL) and select the pixel operator.",
    tips: [
      "Try `XOR` first when given two visually identical images (e.g., cover vs stego) or two noisy visual-crypto shares.",
    ],
  },

  imageFrosted: {
    what: "Frosted-Glass Box Blur Filter: applies a fast separable `(2r+1) × (2r+1)` low-pass box blur across an image.",
    principle: "Replaces each pixel with the mean of its $(2r+1) \\times (2r+1)$ neighborhood using two $O(1)$-per-pixel sliding-window passes (horizontal then vertical, clamping windows at edges); two passes approximate a Gaussian blur.",
    usage: "Upload an image and set blur `radius` (`1`–`20`, default `4`) to preview and download.",
    tips: [
      "Subtracting a blurred low-pass copy from the original via `imageDiff` isolates high-frequency hidden overlays.",
    ],
  },

  imageSketch: {
    what: "Pencil Sketch & Sobel Edge Converter: transforms an image into either a color-dodge pencil sketch (`dodge`) or a high-contrast `Sobel` gradient outline (`edge`).",
    principle: "- **`dodge` mode**: converts to grayscale $g$, blurs inverted $255 - g$ into $b$, and blends $\\mathrm{out} = \\min(255, g \\cdot 255 / (255 - b))$.\n- **`edge` mode**: convolves with `3×3` `Sobel` kernels $(G_x, G_y)$ and renders dark strokes proportional to magnitude $\\sqrt{G_x^2 + G_y^2}$.",
    usage: "Upload an image, choose `dodge` (with blur `radius` `1–40`) or `edge`, and download the result.",
    tips: [
      "`edge` mode frequently makes faint translucent watermarks or text boundaries jump out cleanly.",
    ],
  },

  imageToText: {
    what: "Image-to-ASCII Art Converter: downsamples image luminance cells into monospace characters (or raw `0`/`1` bit art) mapped from a density ramp.",
    principle: "Tiles the image into `columns` cells with `2:1` vertical aspect compensation, averages Rec.601 luminance $L = 0.299R + 0.587G + 0.114B$, and selects ramp index $\\lfloor L / 256 \\cdot n \\rfloor$ (optional `invert` for light backgrounds).",
    usage: "Upload an image, set `columns` (`20–400`, default `80`), `charset` (including `01` bits), and `invert` to generate copyable text.",
    tips: [
      "Always view output in a monospace font; the `01` charset outputs a raw bitstream suitable for follow-up bit ops.",
    ],
  },

  jpegAppList: {
    what: "JPEG Marker & `APPn` Segment Inspector: walks `0xFF` JPEG markers (`SOI`, `APP0`–`APP15`, `DQT`, `DHT`, `SOF`, `COM`, `SOS`, `EOI`) and reports hidden comments or appended tail data.",
    principle: "Parses big-endian `2`-byte marker IDs and payload lengths across the entire `JPEG` stream, identifying `JFIF` (`APP0`), `EXIF` (`APP1`), `ICC_PROFILE` (`APP2`), `COM` comments, and trailing bytes past `EOI` (`0xFFD9`).",
    usage: "Upload a `JPEG` file to inspect every marker offset, size, type, and metadata summary.",
    tips: [
      "Check `COM` comments, `APP1` `EXIF`, and trailing bytes after `EOI` (`FFD9`)—three classic JPEG CTF hiding places.",
    ],
  },

  pngChunkList: {
    what: "PNG Chunk Structure & Metadata Inspector: parses the `8`-byte `PNG` signature and lists every chunk (`IHDR`, `PLTE`, `tEXt`/`zTXt`/`iTXt`, `IDAT`, `IEND`) with sizes, CRCs, and text values.",
    principle: "Walks `[4B length][4B type][data][4B CRC32]` records from byte `8` through `IEND`, reporting dimensions/bit-depth from `IHDR`, decoding textual metadata chunks, and flagging unexpected, duplicated, or post-`IEND` trailing chunks.",
    usage: "Upload a `PNG` file to review the complete chunk table, text chunks, and structural anomalies.",
    tips: [
      "Trailing bytes after `IEND` often contain an appended `ZIP` or second image; mismatched `IHDR` CRC points directly to `pngSizeRecover`.",
    ],
  },

  pngSizeRecover: {
    what: "PNG `IHDR` Width/Height CRC32 Brute-Force Recovery: detects tampered `PNG` dimensions and recovers the true width and height by matching the stored `IHDR` `CRC32`.",
    principle: "`IHDR` encodes `4`-byte big-endian `width`, `4`-byte `height`, and `5` format bytes followed by IEEE `802.3` `CRC32` (`0xEDB88320`). Keeping the `5` format bytes fixed, the tool brute-forces height first ($O(N)$, `1..8192`, solving `90%` of cropped-height CTFs in milliseconds), then width, then `(width, height)` pairs until the computed `CRC32` matches.",
    usage: "Paste the `PNG` file as `Base64` to check `IHDR` CRC validity, recover true dimensions, and obtain the repaired `PNG` (`Base64`).",
    tips: [
      "Search ceiling is `8192 px`; if an author also recalculated the `IHDR` CRC after cropping, manually patch height upward in hex instead.",
    ],
  },

  qrDecode: {
    what: "QR `0/1` Matrix Decoder: decodes a `0`/`1` QR module matrix back into plaintext through orientation detection, format parsing, unmasking, and `Reed-Solomon` error correction.",
    principle: "Locates the three corner finder patterns, parses `BCH(15,5)` format metadata (error-correction level `L`/`M`/`Q`/`H` and mask `0..7`), extracts zigzag codewords from bottom-right, XORs out the mask, runs `Reed-Solomon` error correction, and decodes `Numeric`/`Alphanumeric`/`Byte` segments.",
    usage: "Paste a QR `0`/`1` matrix (ASCII art or `qrGen` JSON) to recover the encoded text.",
    tips: [
      "For raw photos/screenshots instead of a `0`/`1` matrix, use `qrScanImage`; if the format strip is damaged, use `qrFormatBrute`.",
    ],
  },


  qrFormatBrute: {
    what: "QR Format-Strip Brute-Forcer: enumerates all `32` legal `(ECL, mask)` combinations when a QR code's `15`-module format strip is scribbled over, occluded, or corrupted.",
    principle: "QR format info encodes `2` error-correction bits + `3` mask bits via `BCH(15, 5)` (generator `0x537`) XORed with `0x5412`, leaving only $2^5 = 32$ legal states. For every candidate `(ECL, mask)`, unmasks, deinterleaves, runs `Reed-Solomon` decoding, and ranks decodable candidates by RS error count (`0` errors = highest confidence).",
    usage: "Paste the QR `0`/`1` matrix (`qrGen` JSON or ASCII art) to inspect every valid decoded candidate and its plaintext.",
    tips: [
      "Use when standard decoding fails on format info; if all `32` candidates fail, the data region itself exceeds RS error-correction capacity.",
    ],
  },

  qrGen: {
    what: "QR `0/1` Matrix Generator: pure-JS QR encoder outputting structured `0`/`1` module matrix JSON (`1 = dark`, `0 = light`) for inspection, steganography authoring, or pipeline testing.",
    principle: "Encodes input under `Numeric`/`Alphanumeric`/`Byte` mode, appends `Reed-Solomon` error-correction codewords for level `L`/`M`/`Q`/`H`, places finder/timing patterns and zigzag data bits, and selects the lowest-penalty XOR mask (`0..7`).",
    usage: "Enter text and select encoding mode and error-correction level (`L`/`M`/`Q`/`H`) to emit matrix JSON verifiable with `qrDecode`.",
    tips: [
      "Higher error-correction level `H` (`~30%` recovery) produces a larger matrix but survives heavier occlusion in CTF image challenges.",
    ],
  },

  qrScanImage: {
    what: "QR Photo & Damaged-Image Scanner: full end-to-end visual QR decoder supporting angled photos, inverted polarity, erased finder patterns, and occluded regions.",
    principle: "Runs an `8`-second bounded pipeline across three binarizers (`Otsu`, local mean, fixed threshold × both polarities):\n\n1. **Finder & Grid**: detects `1:1:3:1:1` concentric finder squares (scale-invariant) and builds an affine/alignment transform onto the $4V + 17$ module grid.\n2. **No-Finder Fallback**: when finder patterns are erased, infers grid pitch from image geometry, tries all `8` dihedral $D_4$ orientations and `32` `(ECL, mask)` pairs, and enforces exact codeword re-encoding.\n3. **Occlusion Erasures**: marks mid-gray/colored overlays as known `Reed-Solomon` erasure positions ($e + 2v \\le \\mathrm{nsym}$).",
    usage: "Upload any `PNG` (pure-JS decoded) or `JPEG`/`GIF`/`BMP`/`WebP`, set `budgetMs` (default `8000`), and enable `report` for stage-by-stage diagnostics on hard failures.",
    tips: [
      "Erased finder patterns lose only geometric reference, not payload data—enable `report` when a scan fails to distinguish insufficient finders from beyond-RS-capacity damage.",
      "Runs `100%` locally with zero uploads; handles single QR codes (`1D` barcodes use `barcodeIdentify`).",
    ],
  },

  splitChannels: {
    what: "RGBA Image Channel Splitter: separates an image into four grayscale `PNG` files (`channel_R.png`, `channel_G.png`, `channel_B.png`, `channel_A.png`) for isolated visual steganalysis.",
    principle: "Replicates each channel component into an opaque grayscale pixel (`(r,r,r,255)`, `(g,g,g,255)`, `(b,b,b,255)`, `(a,a,a,255)`) without modifying pixel values or dimensions.",
    usage: "Upload a `PNG`/`BMP` image to inspect and download all four grayscale channel `PNG`s.",
    tips: [
      "Never ignore `channel_A.png`—semi-transparent alpha watermarks frequently vanish against solid viewer backgrounds.",
    ],
  },

  spriteSheet: {
    what: "Sprite Sheet ↔ Frame Sequence Converter: losslessly slices a regular `cols × rows` sprite sheet into numbered frames or packs equal-size frames back into a grid sheet.",
    principle: "Assumes row-major game-engine layout (`Unity`/`Godot`/`Cocos`) with frame size $\\mathrm{fw} = W / \\mathrm{cols}$, $\\mathrm{fh} = H / \\mathrm{rows}$, copying exact pixel rectangles $(c \\cdot \\mathrm{fw}, r \\cdot \\mathrm{fh})$ with zero resampling (rejects non-divisible sheet dimensions explicitly).",
    usage: "- **Slice**: upload a sprite sheet and enter `cols` and `rows` to download `frame_000` onward.\n- **Merge**: switch to `frames → sheet`, load frame `0`, paste extra `Base64`/data-URL frames one per line, and set frames per row.",
    tips: [
      "When a CTF hides a flag in a single sprite animation frame, slicing reveals it far faster than zooming across the full sheet.",
    ],
  },

  falconKeyGen: {
    what: "Falcon / FN-DSA Key Pair Generator (`Falcon-512` / `Falcon-1024`): generates NTRU-lattice post-quantum signature keys where $h = g \\cdot f^{-1} \\bmod (x^n + 1,\\, 12289)$.",
    principle: "Samples short Gaussian polynomials `(f, g)` passing norm and Berd bounds, solves the NTRU equation $f G - g F = q$ ($q = 12289$), and computes public key $h = g \\cdot f^{-1} \\bmod (x^n + 1,\\, q)$ in $\\mathbb{Z}_q[x]/(x^n + 1)$. Encodes private key via `trim_i8` and public key as a `14`-bit coefficient stream.",
    usage: "Choose `Falcon-512` or `Falcon-1024` and optionally enter a `48`-byte hex seed for reproducible KAT generation (blank draws CSPRNG randomness) to export hex and key files.",
    tips: [
      "Security status (2026-12 verified): standardized `Falcon-512`/`1024` (planned `FN-DSA` / `FIPS 206`) remain unbroken; the 2026 asymptotic $n^{O(\\log n)}$ structured-lattice quantum bound is purely galactic and the withdrawn `HAWK` break does not affect Falcon.",
      "Side-channel warning: production FFT and Gaussian sampling require constant-time, masked implementations; pure JS here is for KAT verification and education.",
    ],
  },

  falconPkParse: {
    what: "Falcon / FN-DSA Public-Key Parser (`Spec §3.11.4`): decodes an `897`-byte (`Falcon-512`) or `1793`-byte (`Falcon-1024`) public key into parameter set, $h$ coefficients, and `SHA-256` fingerprint.",
    principle: "Parses header byte `0000 nnnn` (`0x09` $\\rightarrow n=512$, `0x0A` $\\rightarrow n=1024$) followed by $n$ packed MSB-first `14`-bit coefficients of $h \\in \\mathbb{Z}_q[x]/(x^n + 1)$ ($q = 12289$), strictly verifying exact byte length ($1 + \\lceil 14n/8 \\rceil$) and every coefficient $< 12289$.",
    usage: "Paste a Falcon public key as `hex` (`1794`/`3586` chars) or `Base64` to inspect $N$, $q$, all $h$ coefficients, and key fingerprint.",
    tips: [
      "Because `14` bits encode up to `16383`, any coefficient $\\ge 12289$ immediately signals key corruption or tampering.",
      "Security status (2026-12 verified): standardized `Falcon-512`/`1024` (`FIPS 206` track) remain cryptographically unbroken.",
    ],
  },

  falconSign: {
    what: "Falcon / FN-DSA Lattice Signature Generator: produces a verifiable `0x39`/`0x3A`-prefixed signature carrying a `40`-byte nonce and compressed `s2` polynomial.",
    principle: "Hashes $c = \\mathrm{HashToPoint}(\\mathrm{nonce} \\| \\mathrm{msg})$, uses `ffSampling` over the FFT/LDL tree to find a short NTRU lattice vector $(s_1, s_2)$ satisfying $s_1 + s_2 h \\equiv c \\pmod{x^n + 1,\\, q}$ with $\\|(s_1, s_2)\\|^2 \\le \\lfloor \\beta^2 \\rfloor$ (`34034726` for `512`, `70265242` for `1024`), and encodes `0x39/0x3A || nonce || comp(s2)`.",
    usage: "Enter UTF-8/hex message, official `3`-part (`0x59`/`0x5A`) or `4`-part private key, and optional fixed `40`-byte nonce / `48`-byte seed (leave blank for random) to output signature hex and `.sig`.",
    tips: [
      "Security boundary (2026-12 verified): standardized Falcon remains unbroken, but non-constant-time Gaussian sampling or floating-point signing can leak `(f, g, F, G)` via timing/side-channel attacks; production signers require hardened constant-time code.",
    ],
  },

  mldsaKeyGen: {
    what: "ML-DSA (`FIPS 204` / CRYSTALS-Dilithium) Post-Quantum Signature Key Generator: creates `ML-DSA-44`, `ML-DSA-65`, or `ML-DSA-87` key pairs with optional deterministic `32`-byte seed $\\xi$.",
    principle: "Expands seed $\\xi$ via `SHAKE`/`SHA-3` (`FIPS 204 §6.1`) into public matrix seed $\\rho$, signing key $K$, public-key hash $tr$, and secret vectors $(s_1, s_2, t_0)$, outputting $\\mathrm{pk} = \\rho \\| t_1$ and $\\mathrm{sk} = \\rho \\| K \\| tr \\| s_1 \\| s_2 \\| t_0$ for NIST security categories `2`/`3`/`5`.",
    usage: "Select parameter set (`44`/`65`/`87`) and optional `32`-byte hex seed $\\xi$ (blank for CSPRNG) to export `pk`/`sk` hex and files.",
    tips: [
      "Public key fingerprints: `ML-DSA-44` `pk=1312 B` (`sk=2560 B`, `sig=2420 B`); `65` `pk=1952 B`; `87` `pk=2592 B`.",
      "Security status (2026-12 verified): standardized `FIPS 204` `ML-DSA-44/65/87` remain unbroken (2026 asymptotic $n^{O(\\log n)}$ quantum bounds are galactic); use constant-time/masked implementations and CSPRNG $\\xi$ in production.",
    ],
  },

  mlkemDecaps: {
    what: "ML-KEM (`FIPS 203` / Kyber) Decapsulation: recovers the `32`-byte shared secret `SS` from private key `dk` and ciphertext `ct`, applying implicit rejection on tampering.",
    principle: "Decrypts $m'$, re-encrypts via the `Fujisaki–Okamoto` transform to compare with `ct`, and returns genuine `SS` on exact match; on mismatch returns pseudorandom $\\bar{K} = J(z \\| c)$ without throwing to block chosen-ciphertext (`CCA`) decryption oracles.",
    usage: "Enter private key `dk` (hex), ciphertext `ct` (hex), and matching parameter set (`512`/`768`/`1024`).",
    tips: [
      "Receiving a different `32`-byte `SS` (instead of an error) on a corrupted `ct` is intentional `FIPS 203` implicit rejection.",
      "Security boundary: standardized `FIPS 203` remains unbroken; production decapsulation MUST run constant-time and masked against timing/power/EM side channels.",
    ],
  },

  mlkemEncaps: {
    what: "ML-KEM (`FIPS 203` / Kyber) Encapsulation: generates ciphertext `ct` and a `32`-byte uniform shared secret `SS` from a recipient's encapsulation key `ek`.",
    principle: "Validates `ek` modulus/type rules, draws `32`-byte randomness $m$, executes `K-PKE.Encrypt` to produce `ct`, and derives `SS` from $(m, H(\\mathrm{ek}))$ for symmetric AEAD keying.",
    usage: "Enter public key `ek` (hex), select the matching parameter set (`512`/`768`/`1024`), and optionally supply fixed `32`-byte hex randomness `m` for KAT reproduction.",
    tips: [
      "In hybrid deployments (e.g., `X-Wing = X25519 + ML-KEM-768`), always pass `SS` through a domain-separated KDF alongside the classical ECDH secret.",
      "Fixed `m` is strictly for KAT checks—production encapsulation requires fresh CSPRNG randomness and constant-time routines.",
    ],
  },

  mlkemKeyGen: {
    what: "ML-KEM (`FIPS 203` / CRYSTALS-Kyber) Key Pair Generator: produces `ML-KEM-512`, `768`, or `1024` encapsulation/decapsulation keys (`ek`, `dk`) with optional deterministic seeds `(d, z)`.",
    principle: "Built on Module-LWE (`NIST` categories `1`/`3`/`5`): derives `K-PKE` keys `(ek, dk_PKE)` from `32`-byte seed $d$ and packages $\\mathrm{dk} = \\mathrm{dk}_{\\mathrm{PKE}} \\| \\mathrm{ek} \\| H(\\mathrm{ek}) \\| z$ to support `Fujisaki–Okamoto` implicit rejection.",
    usage: "Choose `512`/`768`/`1024` and optionally enter `32`-byte hex seeds `d` and `z` (blank for CSPRNG) to export `ek` and `dk`.",
    tips: [
      "Key size fingerprints: `512` `ek=800 B`; `768` `ek=1184 B, dk=2400 B, ct=1088 B`; `1024` `ek=1568 B`.",
      "Security status (2026-12 verified): standardized `FIPS 203` `ML-KEM-512/768/1024` remain unbroken; prefer hybrid deployment (`X-Wing`) and constant-time/masked implementations in production.",
    ],
  },

  ntru: {
    what: "EESS Real-Parameter NTRU Encrypt / Decrypt: encrypts plaintext under public key $h$ via $e = (r \\cdot h + m) \\bmod q$ (`encode`) and decrypts via convolution, centering, and $\\bmod 3$ (`decode`).",
    principle: "Encodes padded bytes into ternary polynomial $m$ and computes $e = (r \\cdot h + m) \\bmod q$. Decryption evaluates $a = f \\cdot e \\bmod q$, centers coefficients into $(-q/2, q/2]$, reduces $\\bmod 3$ (canceling $p \\cdot r \\cdot g$ since $f \\equiv 1 \\pmod p$), and decodes `2` trits back to `3` bits.",
    usage: "Select `encode` (with `pk`) or `decode` (with `sk`) and matching EESS parameter set (`ees401ep2` default; legacy IDs `ntruEncrypt`/`ntruDecrypt` map automatically).",
    tips: [
      "Core `EESS v3.1` PKE lacks CCA integrity checks (malleable)—for educational/CTF use only; deploy `FIPS 203` `ML-KEM` or hybrid `X-Wing` in production.",
    ],
  },

  ntruKeyGen: {
    what: "EESS Real-Parameter NTRU Key Pair Generator: creates degree `401`–`659` public polynomial $h$ and sparse ternary private polynomial $F$ over $\\mathbb{Z}[x]/(x^N - 1)$.",
    principle: "Operates in $R = \\mathbb{Z}[x]/(x^N - 1)$ with $q = 2048, p = 3$: constructs product-form $f = 1 + p(F_1 F_2 + F_3)$ (or standard $1 + p F$) so $f \\equiv 1 \\pmod p$ automatically, lifts $f^{-1} \\bmod 2$ to $f_q \\bmod 2^{11}$ via Hensel lifting, and publishes $h = p \\cdot g \\cdot f_q \\bmod q$.",
    usage: "Select an EESS parameter set (`ees401ep2` default) and optional hex seed (blank for CSPRNG) to output `h` and compact private `F` hex.",
    tips: [
      "Do not mix `ees401ep1` (standard form) and `ees401ep2` (product form), or confuse real EESS NTRU with pedagogical `ntruToy` (`n=8, q=257`).",
      "Security status (2026-12 verified): EESS/`IEEE 1363.1` NTRU is legacy—use unbroken standardized `ML-KEM` (`FIPS 203`) or `X-Wing` in production.",
    ],
  },

  byteArith: {
    what: "Per-Byte Modular Arithmetic (`add` / `sub` / `mul` $\\bmod 256$): simple bytewise obfuscation layer frequently seen in CTF reverse engineering.",
    principle: "Transforms each byte $b \\in [0, 255]$ with key $k$: `add` $b' = (b + k) \\bmod 256$, `sub` $b' = (b - k) \\bmod 256$, or `mul` $b' = (b \\cdot k) \\bmod 256$. Multiplication is invertible only when $\\gcd(k, 256) = 1$ (odd $k$), using $k^{-1} \\bmod 256$.",
    usage: "Choose `op` (`add`/`sub`/`mul`) and `key` (`0`–`255`); `encode` maps text → hex and `decode` restores text from hex.",
    tips: [
      "Even multipliers in `mul` mode discard the top bit permanently and cannot be inverted.",
      "Often layered with single-byte `XOR` in crackmes—peel operations in exact reverse order.",
    ],
  },

  dlp: {
    what: "Discrete Logarithm Solver (`BSGS` / `Pollard's Rho`): solves $g^x \\equiv h \\pmod p$ in $O(\\sqrt{n})$ time over finite multiplicative subgroups.",
    principle: "- **BSGS (Baby-Step Giant-Step)**: sets $m = \\lceil \\sqrt{n} \\rceil$, tabulates $g^j$ (`0..m-1`), and probes $h (g^{-m})^i$ to recover exact minimal $x = i m + j$ in $O(\\sqrt{n})$ time and memory.\n- **Pollard's Rho**: uses a `3`-way additive random walk with Floyd cycle detection in $O(1)$ space (best when subgroup order `n` is prime).",
    usage: "Provide `g`, `h` (blank reads main input), `p`, optional subgroup `order` (default $p - 1$), `method` (`bsgs`/`rho`), and step cap.",
    tips: [
      "Supplying the true small subgroup `order` dramatically shrinks runtime; for smooth orders combine with `Pohlig–Hellman`.",
    ],
  },

  jwsSign: {
    what: "JWS Compact Token Signer (`RFC 7515`): builds `header.payload.signature` tokens using `HS256`/`HS384`/`HS512`, `RS256`, or `ES256`.",
    principle: "Signs unpadded `base64url(header).base64url(payload)` using `HMAC` (`HS*`), `RSASSA-PKCS1-v1_5` with `SHA-256` `ASN.1` `DigestInfo` (`RS256`), or `64`-byte raw `JOSE` `r || s` `ECDSA` `P-256` (`ES256`). Extra headers cannot override the selected `alg`.",
    usage: "Enter payload text and matching key (`HS` passphrase, `2`-line RSA `n`/`d`, or `P-256` private JWK) to output and download `token.jws`.",
    tips: [
      "`JWS` guarantees integrity/authenticity only—payloads remain readable `Base64url` plaintext.",
    ],
  },

  jwsVerify: {
    what: "JWS Compact Token Verifier (`RFC 7515`): decodes `header.payload.signature` and verifies `HS256`/`384`/`512`, `RS256`, or `ES256` signatures.",
    principle: "Recomputes `HMAC` tags (`HS*`), validates full `EMSA-PKCS1-v1_5` structure (`RS256` with public `n`/`e`), or passes raw `64`-byte `r || s` signatures to `WebCrypto` `P-256` verification (`ES256`). Always displays decoded claims alongside the cryptographic verdict.",
    usage: "Paste the complete `JWS` token plus `HS` key, `2`-line RSA `n`/`e`, or `P-256` public JWK.",
    tips: [
      "Always inspect the verification verdict separately—decoded header/payload JSON is shown even when the signature fails.",
    ],
  },

  pasetoV4Sign: {
    what: "PASETO `v4.public` Asymmetric Token Signer: signs payloads with a `64`-byte `Ed25519` (`seed || pk`) key using `PAE` pre-authentication encoding.",
    principle: "Formats `v4.public.base64url(payload || sig)[.base64url(footer)]` and signs `PAE([\"v4.public.\", payload, footer, implicit])` (encoding element count and byte lengths as `64`-bit little-endian integers) via the `32`-byte `Ed25519` seed after checking public-key half consistency.",
    usage: "Enter payload text (JSON compacted automatically; non-JSON preserved), `skHex` (`64` bytes), optional `footer`, and optional `implicit` assertion.",
    tips: [
      "`v4.public` authenticates but never encrypts payload or footer; `v4.local` symmetric encryption is outside this op's scope.",
    ],
  },

  pasetoV4Verify: {
    what: "PASETO `v4.public` Signature Verifier: validates `v4.public.*` tokens against a `32`-byte `Ed25519` public key (`pkHex`) and optional implicit assertion.",
    principle: "Splits the `base64url`-decoded third segment into `payload` and trailing `64`-byte `Ed25519` signature, reconstructs little-endian `PAE([\"v4.public.\", payload, footer, implicit])`, and returns the signature verdict plus decoded payload and footer.",
    usage: "Paste the `v4.public` token, `pkHex` (`32` bytes), and the exact `implicit` assertion used at signing.",
    tips: [
      "Footer bytes (including whitespace) are authenticated verbatim—altering a single space invalidates the token.",
    ],
  },

  shamir: {
    what: "Shamir's Secret Sharing (`(k, n)` over $\\mathrm{GF}(2^8)$): splits a secret into `n` `xx:hex` shares where any `k` shares reconstruct it exactly and `k - 1` reveal zero information.",
    principle: "For each secret byte $s$, samples a random degree-$(k - 1)$ polynomial $f(x) = s + a_1 x + \\cdots + a_{k-1} x^{k-1}$ over AES field $\\mathrm{GF}(2^8)$ (modulus `0x11B`, CSPRNG coefficients) and evaluates `(x, f(x))` at $x = 1..n$. `decode` applies `Lagrange` interpolation over $\\mathrm{GF}(2^8)$ at $x = 0$ to recover $s = f(0)$.",
    usage: "- **`encode`**: enter secret, set `n` (`2..255`) and threshold `k` ($2 \\le k \\le n$) to emit `xx:hex` share lines.\n- **`decode`**: paste at least `k` equal-length `xx:hex` lines (`#` comments ignored).",
    tips: [
      "The header comment `# shamir k=... n=...` is skipped automatically on decode, so you can paste share outputs directly.",
    ],
  },

  totp: {
    what: "TOTP Time-Based One-Time Password (`RFC 6238`): derives `6`- or `8`-digit authenticator codes (`Google Authenticator` / `2FA`) from a shared secret and Unix time step.",
    principle: "Computes time counter $C = \\lfloor T / P \\rfloor$ (default period $P = 30\\,\\mathrm{s}$) and executes `HOTP` (`HMAC-SHA1/256/512` + `4`-byte dynamic truncation modulo $10^d$). Setting `time = 0` uses current clock time; non-zero `time` reproduces deterministic historical codes.",
    usage: "Enter secret key (`Base32` default, or `hex`/`utf8`), `period` (`30`), Unix `time` (`0` = now), `digits` (`6` or `8`), and HMAC `hash`.",
    tips: [
      "`RFC 6238` official test vectors use `digits = 8`, whereas consumer `otpauth://` apps default to `digits = 6` and `30 s`.",
    ],
  },

  xoodyakAead: {
    what: "Xoodyak-AEAD (`NIST LWC` Finalist): `128`-bit authenticated encryption in `Cyclist` keyed mode using a `16`-byte key, `16`-byte nonce, optional `AAD`, and fixed `16`-byte tag.",
    principle: "Uses `Xoodoo[12]` with `Cyclist` two-color domain separation (`0x02` key, `0x03`/`0x00` `AAD` at `Rkin = 44 B`, `0x80` crypt at `Rkout = 24 B`, `0x40` tag squeeze):\n\n1. Absorbs $K \\| \\mathrm{nonce} \\| \\mathrm{enc}_8(16)$ and `AAD`.\n2. Encrypts/decrypts `24`-byte blocks via $O_i = I_i \\oplus Y_i$, always absorbing the **plaintext** block into state.\n3. Squeezes `16`-byte tag (verified strictly before releasing plaintext; passes all `1089` NIST `genKAT` vectors).",
    usage: "Supply `16`-byte hex `key`, `16`-byte unique `nonce`, optional `aad`, and plaintext (`encode` outputs `ct || tag` hex; `decode` verifies tag before returning plaintext).",
    tips: [
      "`Xoodyak` uses a `16`-byte nonce (not `12` bytes like `AES-GCM`) and never auto-generates random nonces—never reuse `(key, nonce)`.",
    ],
  },

  hqc: {
    what: "HQC Post-Quantum Code-Based KEM (`NIST Round-4` Selected, `FIPS 207` track): encapsulates (`encode`) to `c = u || v || salt` + `32 B` `SS` and decapsulates (`decode`) with implicit rejection.",
    principle: "Encodes $m$ under concatenated Reed–Muller/Reed–Solomon codes via salted `Fujisaki–Okamoto` $(K, \\theta) = G(H(\\mathrm{ek}) \\| m \\| \\mathrm{salt})$ into noisy syndrome `(u, v)`. Decapsulation decodes with `dk`, re-encrypts to validate, and silently emits pseudorandom $\\bar{K}$ on mismatch across `HQC-128/192/256`.",
    usage: "Select `encode` (with `ek`) or `decode` (with `dk`) and matching parameter set (`128`/`192`/`256`; legacy IDs `hqcEncrypt`/`hqcDecrypt` map automatically).",
    tips: [
      "Security status (2026-12 verified): standardized `HQC-128/192/256` (`FIPS 207` track) remain unbroken and immune to structured-lattice bounds and rank-metric breaks (`LOCKER`/`ROLLO-I`); deploy with ECDH hybrids and constant-time/masked implementations.",
    ],
  },

  hqcKeyGen: {
    what: "HQC (`Hamming Quasi-Cyclic`) Key Pair Generator: creates `HQC-128`/`192`/`256` public key `ek` and compact seed-based private key `dk`.",
    principle: "Grounded in Quasi-Cyclic Syndrome Decoding (`QCSD`) over $\\mathrm{GF}(2)[X]/(X^n - 1)$ ($n = 17669/35851/57637$, weight $\\omega = 66/100/131$): expands a `32`-byte master seed via `SHAKE256` into sparse secret vectors `(x, y)` and publishes $s = x + h \\cdot y$.",
    usage: "Select `HQC-128`/`192`/`256` and optional `32`-byte hex seed (blank for CSPRNG) to export `ek`, `dk`, and downloadable key files.",
    tips: [
      "`ek` size fingerprints: `HQC-128 = 2241 B`, `HQC-192 = 4514 B`, `HQC-256 = 7237 B` (`dk = 2321 / 4602 / 7333 B`).",
      "Security status (2026-12 verified): NIST-selected `HQC` (`2025-03`) provides code-based mathematical diversity alongside `ML-KEM`.",
    ],
  },

  lmsSign: {
    what: "LMS / Two-Level HSS Stateful Hash-Based Signer (`RFC 8554` / `SP 800-208`): signs messages using `LM-OTS` Winternitz hash chains embedded in single- or two-level Merkle trees.",
    principle: "Derives `LM-OTS` secret chains deterministically from `(SEED, I)` with Winternitz width `w` and checksum, builds Merkle leaves via domain-separated `D_LEAF`/`D_INTR` hashes, and in two-level `HSS` signs child roots from a top tree (cutting tree work from $2^{h_1 + h_2}$ to $2^{h_1} + 2^{h_2}$).",
    usage: "Choose single-level `LMS` or two-level `HSS`, set `h`/`w` and `SEED`/`I`/`q`/`C` (reproduces `RFC 8554` Appendix F Test Case 2).",
    tips: [
      "**CRITICAL**: never reuse leaf index `q`—reusing an `LM-OTS` key immediately compromises secret chain values.",
      "Security status (2026-12 verified): `LMS`/`HSS` relies strictly on standardized hash assumptions and remains unbroken; production signers require atomic monotonic state persistence.",
    ],
  },

  lmsVerify: {
    what: "LMS / HSS Hash-Based Signature Verifier (`RFC 8554`): recovers the candidate `LM-OTS` public key and walks domain-separated Merkle path(s) to root `K`.",
    principle: "Advances each Winternitz chain by $2^w - 1 - a_i$ hash steps, hashes up through `D_LEAF`/`D_INTR` authentication nodes, and for `HSS` chains verification from the top-level root through each child tree key down to the message.",
    usage: "Enter message, `56`-byte `LMS` (or `60`-byte `HSS`) public key, and signature hex.",
    tips: [
      "Fast hash-only verification suits firmware/secure-boot checks; note verification alone cannot detect whether a sender reused leaf `q`.",
    ],
  },

  xmssKeyGen: {
    what: "XMSS Stateful Hash-Based Key Generator (`RFC 8391` `XMSS-SHA2_10_256`): builds a `1024`-leaf Merkle tree yielding a `64`/`68`-byte public key (`root || PUB_SEED`) and three `32`-byte seeds.",
    principle: "Generates `1024` `WOTS+` leaves (`67` chains × `15` `SHA-256` bitmasked steps each compressed via `L-tree`) and folds them via `RAND_HASH` with public domain-separation seed `PUB_SEED` into the Merkle `root`.",
    usage: "Leave `SK_SEED`, `SK_PRF`, and `PUB_SEED` empty for random keys or supply fixed `32`-byte KAT seeds to export `root`, `64 B`/`68 B` (`0x00000001` OID) `pk`, and seeds.",
    tips: [
      "Do not swap secret `SK_SEED` with public `PUB_SEED`; each key pair signs at most $2^{10} = 1024$ messages.",
      "Security status (2026-12 verified): `XMSS` (`RFC 8391` / `SP 800-208`) relies purely on `SHA-2` and remains unbroken.",
    ],
  },

  xmssSign: {
    what: "XMSS Stateful Hash-Based Signer (`XMSS-SHA2_10_256`): emits a `2500`-byte signature (`4 B index || 32 B r || 2144 B WOTS+ || 320 B auth path`).",
    principle: "Computes deterministic randomness $r = \\mathrm{PRF}(\\mathrm{SK}_{\\mathrm{PRF}}, \\mathrm{toByte}(\\mathrm{idx}, 32))$, hashes $M' = H_{\\mathrm{msg}}(r \\| \\mathrm{root} \\| \\mathrm{toByte}(\\mathrm{idx}, 32) \\| M)$, signs $M'$ with leaf `idx`'s `WOTS+` key, and appends the `10`-node Merkle authentication path.",
    usage: "Provide message (`text`/`hex`), keygen seeds/`root`, and leaf `index` (`0..1023`).",
    tips: [
      "**CRITICAL**: never reuse the same leaf `index` for two distinct messages—production signers must atomically persist incremented state before emitting signatures.",
    ],
  },

  xmssVerify: {
    what: "XMSS Signature Verifier (`XMSS-SHA2_10_256`): reconstructs the candidate Merkle root from a `64`/`68`-byte public key, message, and `2500`-byte signature.",
    principle: "Parses `index` and `r`, recomputes $M'$, completes all `67` `WOTS+` chains forward, compresses through `L-tree`, and walks the `10`-node authentication path (`~1150` hashes total) to match `root`.",
    usage: "Enter message (`text`/`hex`), `64 B` or `68 B` OID-prefixed public key, and `2500 B` signature hex.",
    tips: [
      "Check message encoding (`text` vs `hex`) and `4`-byte OID prefix (`0x00000001`) first if valid signatures fail.",
    ],
  },

  xwingDecaps: {
    what: "X-Wing Hybrid Post-Quantum KEM Decapsulation (`ML-KEM-768 + X25519`): recovers the `32`-byte shared secret `ss` from `1120`-byte ciphertext `ct` and `32`-byte seed `sk`.",
    principle: "Re-expands `sk` via `SHAKE256` into `ML-KEM-768` and `X25519` secret keys (`draft §5.5`), splits `ct = ct_M (1088 B) || ct_X (32 B)`, derives `ss_M` and `ss_X`, and combines them via `SHA3-256` with `ct_X`, `pk_X`, and `XWingLabel`.",
    usage: "Enter `1120`-byte ciphertext `ct` (hex) and `32`-byte private seed `sk` (hex) to derive the `32`-byte shared secret `ss`.",
    tips: [
      "`sk` is always the `32`-byte seed—never a `2400`-byte expanded `ML-KEM` `dk`; tampered ciphertexts produce mismatched secrets silently.",
      "Security boundary (2026-12 verified): `X25519`, `ML-KEM-768`, and `SHA3-256` remain unbroken; production decapsulation requires constant-time, masked implementations.",
    ],
  },

  xwingEncaps: {
    what: "X-Wing Hybrid Post-Quantum KEM Encapsulation (`ML-KEM-768 + X25519`): turns a `1216`-byte `pk` into `1120`-byte `ct` and `32`-byte `ss` via a domain-separated `SHA3-256` combiner.",
    principle: "Generates an ephemeral `X25519` secret `ss_X`/`ct_X`, runs `ML-KEM-768.Encaps` for `(ss_M, ct_M)`, and computes:\n\n$$\\mathrm{ss} = \\mathrm{SHA3\\text{-}256}(\\mathrm{ss}_M \\| \\mathrm{ss}_X \\| \\mathrm{ct}_X \\| \\mathrm{pk}_X \\| \\mathtt{5c2e2f2f5e5c})$$\n\nwith `ct = ct_M || ct_X` (`1088 + 32 = 1120 B`), remaining secure if either `X25519` or `ML-KEM-768` holds.",
    usage: "Enter `1216`-byte `pk` hex and leave `eseed` empty for random (or supply `64`-byte hex `eseed` for Appendix C vectors).",
    tips: [
      "Combiner order is strictly `ss_M` then `ss_X`, followed by `ct_X`, `pk_X`, and ASCII label `\\./ /^\\` (`5c2e2f2f5e5c`).",
    ],
  },

  xwingKeyGen: {
    what: "X-Wing Hybrid KEM Key Pair Generator (`HPKE 0x647a`): derives a compact `32`-byte seed `sk` and `1216`-byte hybrid public key `pk = ML-KEM-768 pk (1184 B) || X25519 pk (32 B)`.",
    principle: "Expands `sk` with `SHAKE256(sk, 96)` into `ML-KEM-768` seeds `(d, z)` (`[0:32]`, `[32:64]`) and `X25519` scalar (`[64:96]`), guaranteeing strong `MAL-BIND-K-PK` key binding in a single `32`-byte secret.",
    usage: "Supply optional `32`-byte hex seed `sk` (blank for CSPRNG; Appendix vector `#1` starts `7f9c2ba4...`) to emit `32 B` `sk` and `1216 B` `pk`.",
    tips: [
      "Size fingerprints `pk = 1216 B` (`1184 + 32`) and `ct = 1120 B` (`1088 + 32`) immediately identify `X-Wing` (`OID 1.3.6.1.4.1.62253.25722`).",
      "Security status (2026-12 verified): recommended hybrid pattern against Harvest-Now-Decrypt-Later (`HNDL`) using constant-time, masked production code.",
    ],
  },

  asciiRadix: {
    what: "Fixed-Width ASCII / UTF-8 Radix Converter (`bin` / `oct` / `dec` / `hex`): represents every UTF-8 byte as fixed-width digits in base `2`, `8`, `10`, or `16`.",
    principle: "Converts text to `UTF-8` bytes and formats each byte to canonical width (`8` bits for binary, `3` digits for octal/decimal, `2` digits for hex) separated by spaces; decoding splits on whitespace or slices delimiter-free streams by fixed width.",
    usage: "Choose `radix` (`2`/`8`/`10`/`16`) for bidirectional `encode` (text → digits) and `decode` (digits → text).",
    tips: [
      "Space-separated `8`-bit `0/1` groups or `3`-digit `032..126` runs decode straight here; for unspaced mixed-width digits try `separationAscii`.",
    ],
  },

  binaryComplement: {
    what: "Bidirectional Signed Integer Binary Representations (`Sign-Magnitude` / `Ones'` / `Two's Complement`, `2–64` bits): `encode` converts a signed decimal integer into all three binary codes; `decode` interprets a `0`/`1` bitstring under all three conventions.",
    principle: "For bit width $n$, unsigned value $R$, and $(n-1)$-bit magnitude $M$, non-negative numbers share identical bits across all three encodings; when `MSB = 1`:\n\n- **Sign-magnitude**: value $-M$ (range $[-(2^{n-1}-1), 2^{n-1}-1]$, has `-0`).\n- **Ones' complement**: inverted magnitude bits, value $-((2^{n-1}-1) - M)$ (has `-0`).\n- **Two's complement**: ones' complement plus `1`, value $R - 2^n$ (MSB carries weight $-2^{n-1}$, range $[-2^{n-1}, 2^{n-1}-1]$, unique `0`).",
    usage: "Set `bits = 0` for auto width (`8`/`16`/`32`/`64` on `encode`, input bitstring length on `decode`) or specify `2–64` explicitly: `encode` accepts a signed decimal integer; `decode` accepts a `0`/`1` bitstring (spaces allowed). Legacy `complementToDec` remains a decode-direction alias.",
    tips: [
      "The extreme minimum $-2^{n-1}$ (e.g., `-128` = `10000000` in 8-bit) exists only in two's complement; sign-magnitude and ones' complement explicitly report out-of-range.",
      "Match bit width to the problem: `1000` is `-8` as 4-bit two's complement, but `+8` when zero-extended to 8 bits.",
    ],
  },

  bitPlaneExtract: {
    what: "Byte-Stream Bit-Plane Extractor: pulls bit `k` (`0 = LSB` through `7 = MSB`) from every byte in a stream and concatenates them into a binary bitstring.",
    principle: "Evaluates $(b_i \\gg k) \\mathbin{\\&} 1$ across all input bytes (or dumps all `8` bit planes `0..7` at once); because `7` of `8` bits per byte are discarded, extraction is strictly one-way.",
    usage: "Select target bit plane (`0..7` or `all`) to inspect extracted bitstrings.",
    tips: [
      "Pure `7`-bit ASCII streams always yield all zeros on bit plane `7` (`MSB`); non-zero `MSB` bits reveal either UTF-8 or hidden MSB-bit steganography.",
    ],
  },

  byteReverse: {
    what: "Whole-Stream Byte Reverser (`File-Reverse`): flips an entire byte stream end-to-end (`b[0] ↔ b[n-1]`) to recover files written backward in forensics CTFs.",
    principle: "Applies a self-inverse global byte reversal across the complete buffer—distinct from `byteSwap`, which swaps within fixed `2`/`4`/`8`-byte words.",
    usage: "Use `Hex` mode (self-inverse, best for binary files) or `Text` mode (UTF-8 bytes reversed → hex).",
    tips: [
      "If a file ends with reversed magic bytes (e.g., `474e5089` for `PNG` `89504e47` or `04034b50` reversed for `ZIP`), run `byteReverse` immediately.",
    ],
  },

  collatz: {
    what: "Collatz (`3n + 1` / Hailstone) Sequence Generator: iterates $n \\mapsto n/2$ (even) and $n \\mapsto 3n + 1$ (odd) down to `1`, reporting full trajectory, stopping time, and peak.",
    principle: "Evaluates $T(n) = n/2$ if $n \\equiv 0 \\pmod 2$ else $3n + 1$ until reaching `1`—the famous unproven Collatz conjecture.",
    usage: "One-way `run`: enter a positive integer to compute the complete sequence, total steps, and peak value.",
    tips: [
      "CTF math puzzles occasionally hide ASCII values in Collatz stopping times or sequence peaks.",
    ],
  },

  complementToDec: {
    what: "Binary Complement to Decimal Decoder: interprets a `0`/`1` bitstring simultaneously under `Sign-Magnitude`, `Ones' Complement`, and `Two's Complement` conventions.",
    principle: "For bit width $n$, unsigned value $R$, and $(n-1)$-bit magnitude $M$ (when `MSB = 1`):\n\n- **Sign-magnitude**: $-M$ (supports `-0`).\n- **Ones' complement**: $-((2^{n-1} - 1) - M)$ (supports `-0`).\n- **Two's complement**: $R - 2^n$ (range $[-2^{n-1}, 2^{n-1} - 1]$).\n\nWhen `MSB = 0`, all three interpretations equal $R$.",
    usage: "Paste a `0`/`1` bitstring and set `width` (`0` = string length, or `8`/`16`/`32`/`64`; shorter width than string errors explicitly) to compare all three values.",
    tips: [
      "When a binary challenge omits the signed convention, try `two's complement` first—it matches `C`/`Java`/assembly defaults.",
    ],
  },

  ean13: {
    what: "EAN-13 / ISBN-13 Barcode Check-Digit Codec: computes the `13`th check digit from a `12`-digit body (`encode`) or verifies a `13`-digit barcode (`decode`).",
    principle: "Sums the first `12` digits left-to-right with alternating weights `1` (odd positions) and `3` (even positions): $c = (10 - (\\sum w_i d_i \\bmod 10)) \\bmod 10$.",
    usage: "`encode` takes `12` digits and outputs the check digit; `decode` validates a `13`-digit `EAN-13`/`ISBN-13`.",
    tips: [
      "`EAN-13` weights start `1, 3, 1, 3...`, the exact opposite of `UPC-A` (`3, 1, 3, 1...`).",
    ],
  },

  gcd: {
    what: "Multi-Integer `GCD` & `LCM` Calculator: computes the greatest common divisor and least common multiple across two or more arbitrary-precision integers.",
    principle: "Iterates Euclid's algorithm $\\gcd(a, b) = \\gcd(b, a \\bmod b)$ pairwise across all inputs and computes $\\mathrm{lcm}(a, b) = |a \\cdot b| / \\gcd(a, b)$.",
    usage: "One-way `run`: paste space- or comma-separated integers to obtain both `GCD` and `LCM`.",
    tips: [
      "Essential for `RSA` batch-GCD shared-prime checks ($\\gcd(n_1, n_2) > 1$) and `Vigenère` Kasiski key-length period detection.",
    ],
  },

  luhn: {
    what: "Luhn (`Mod-10`) Check-Digit Codec: computes or verifies the trailing check digit used on payment cards, `IMEI` numbers, and ID codes.",
    principle: "Traversing right-to-left, doubles every second digit left of the check digit (subtracting `9` whenever $2d > 9$) and sums all digits; valid numbers satisfy $\\mathrm{sum} \\equiv 0 \\pmod{10}$.",
    usage: "`encode` computes the check digit for a partial body; `decode` checks a full number and suggests the expected check digit on mismatch.",
    tips: [
      "Catches single-digit typos and most adjacent swaps except `09 ↔ 90` (for full transposition coverage see `verhoeff`); purely an error check, not anti-forgery.",
    ],
  },

  pipNumerals: {
    what: "Dice & Domino Pip Numeral Codec: maps digits `1`–`6` to Unicode die faces (`⚀..⚅`) or digit pairs (`0`–`6`) to horizontal/vertical domino tiles (`🀱..🁫`).",
    principle: "Uses official Unicode `DIE FACE-1..6` (`U+2680..U+2685`) and `28` `DOMINO TILE HORIZONTAL/VERTICAL` (`U+1F031..`) code points. Strictly rejects `0`/`7`–`9` in `dice` mode and odd lengths, out-of-range digits, back tiles, or orientation mismatches in `domino` mode while passing separators through.",
    usage: "Choose `dice` (`1`–`6`) or `domino` (`0`–`6` pairs, `horizontal`/`vertical`) for bidirectional `encode`/`decode`.",
    tips: [
      "Each domino tile encodes two digits (`0..6`), doubling density over single-digit dice faces (`1..6`, no zero).",
    ],
  },

  primeFactor: {
    what: "BigInt Prime Factorization: decomposes a non-negative integer into prime powers (e.g., $360 = 2^3 \\times 3^2 \\times 5$).",
    principle: "Runs `BigInt` trial division from `2` upward until $d^2 > n$, collecting duplicate prime factors into compact exponent form.",
    usage: "One-way `run`: enter a non-negative integer to print its prime factorization.",
    tips: [
      "Best for numbers with small-to-medium prime factors; for large `RSA` semiprimes switch to `rsaPollard` or `rsaFermat`.",
    ],
  },

  primeGen: {
    what: "Cryptographic Large Prime Generator (`Miller–Rabin` + CSPRNG): generates probable primes from `2` to `1024` bits using `crypto.getRandomValues`.",
    principle: "Generates random odd `k`-bit candidates with top and bottom bits set to `1` and tests primality via `Miller–Rabin` ($n - 1 = d \\cdot 2^r$) using the first `13` prime witnesses (`2..41`—deterministic for $n < 3.3 \\times 10^{24}$, error $< 4^{-13}$ above), stepping by `+2` until prime.",
    usage: "Set `bits` (`2`–`1024`) and `count` (main input ignored) to output decimal primes one per line.",
    tips: [
      "Backed by `crypto.getRandomValues` (never `Math.random`), suitable for authoring `RSA`/`ElGamal` CTF challenges.",
    ],
  },


  randBeacon: {
    what: "Public Randomness Beacon Verifier (`drand` / `NIST 2.0`): offline cryptographic verification of threshold `BLS12-381` / `RSA-4096` beacon signatures and hash chains.",
    principle: "Proves tamper-evident public randomness without trusting a third party:\n\n- **`drand`**: verifies `BLS12-381` signature $\\sigma$ over $\\mathrm{SHA\\text{-}256}(\\sigma_{\\mathrm{prev}} \\| \\mathrm{round})$ against the built-in mainnet group key and checks $\\mathrm{randomness} = \\mathrm{SHA\\text{-}256}(\\sigma)$.\n- **`NIST Beacon 2.0`**: verifies `RSA-4096` `PKCS#1 v1.5 / SHA-512` pulse signature and chained `SHA-512` output links.",
    usage: "Select `drand` or `NIST`, paste a record JSON object/array (supply X.509/PEM public key for NIST RSA checks), and run offline verification (`Fetch` contacts endpoints only when explicitly enabled).",
    tips: [
      "Public beacon values are globally visible—**never** use them as secret keys (`NIST` explicitly forbids it).",
    ],
  },

  randomSecure: {
    what: "Enhanced Random Security Control Panel: inspects or switches the active random source (`System`, `Mixed`, `Fully custom`, `Self-configured server`) and generates `hex`/`Base64` random bytes.",
    principle: "Routes randomness through one auditable layer with zero silent fallbacks:\n\n- **`System`**: raw `crypto.getRandomValues`.\n- **`Mixed`**: combines `32` bytes fresh system entropy (`IKM`) + `SHA-256(userInput)` (`salt`) via `HKDF-SHA-256` (strictly additive hardening).\n- **`Fully custom`**: deterministic reproducible output from user input alone.\n- **`Server`**: draws from an explicitly warmed-up user-configured pool (`1024 B` cap; errors explicitly if empty).",
    usage: "Choose `Follow global` (read-only status) or select a mode, set byte count (`0`–`4096`, default `16`) and format (`hex`/`base64`), and run.",
    tips: [
      "Use `Fully custom` only for reproducible CTF demos; always stay on `System` or `Mixed` for real cryptographic keys.",
      "Integer batch draws consume `7` bytes per draw (`max 146` integers per `1024 B` server pool) and error cleanly without partial output on exhaustion.",
    ],
  },

  randomSeed: {
    what: "CSPRNG Random Seed Generator: generates cryptographically secure random bytes via `crypto.getRandomValues` formatted as `hex` or `Base64`.",
    principle: "Calls the platform CSPRNG (`crypto.getRandomValues`, never predictable `Math.random`) to fill a byte buffer of the requested size for keys, `IV`s, salts, or nonces.",
    usage: "Set byte length (`1`–`4096`) and format (`hex`/`base64`); main input text is ignored.",
    tips: [
      "Standard key/nonce sizes: `12 B` (`96`-bit GCM nonce), `16 B` (`128`-bit key/IV), `32 B` (`256`-bit key).",
    ],
  },

  separationAscii: {
    what: "Delimiter-Free ASCII Digit Splitter: greedily segments an unbroken string of digits across bases `10`, `16`, `8`, and `2` into printable ASCII (`32..126`) characters.",
    principle: "Scans left-to-right accumulating digits until the parsed value enters printable ASCII `[32, 126]`, outputting only radixes that partition the entire string cleanly with no leftover digits.",
    usage: "One-way `run`: paste a space-free string of digits (e.g., `10210897103`) to view valid splits across decimal, hex, octal, and binary.",
    tips: [
      "Ideal when a challenge strips spaces from decimal/octal ASCII codes; check all returned radixes if greedy boundaries are ambiguous.",
    ],
  },

  splitHex: {
    what: "Hex Byte / Halfword / Word Grouper (`2` / `4` / `8` Chars): strips whitespace and displays a hex string simultaneously grouped by `1`-byte, `2`-byte, and `4`-byte boundaries.",
    principle: "Removes whitespace and inserts spaces every `2` (`uint8`), `4` (`uint16`), and `8` (`uint32`) hex nibbles to expose underlying ASCII bytes, UTF-16 units, or `32`-bit words.",
    usage: "One-way `run`: paste any continuous hex dump to view all three groupings at once.",
    tips: [
      "Scan the `4`- and `8`-char groupings for repeating endian patterns (`0000` padding or `32`-bit constants) before decoding.",
    ],
  },

  standardCode: {
    what: "Multi-Charset Hex Encoder / Mojibake Comparator: decodes a hex byte string simultaneously across `UTF-8`, `UTF-16`, `GBK`, `Big5`, `Shift-JIS`, etc. to pinpoint the right character encoding.",
    principle: "Runs browser `TextDecoder` over every candidate charset and flags outputs containing replacement character `U+FFFD`; in text-to-hex mode encodes `UTF-8` directly while marking unsupported browser encoders explicitly.",
    usage: "Paste garbled hex bytes (or text) to compare candidate decodings side-by-side.",
    tips: [
      "For Chinese mojibake CTFs, pick the charset that produces clean readable text with zero `U+FFFD` replacement glyphs.",
    ],
  },

  upc: {
    what: "UPC-A `12`-Digit Barcode Check-Digit Codec: computes the `12`th check digit from an `11`-digit body (`encode`) or verifies a `12`-digit North American `UPC-A` code (`decode`).",
    principle: "Weights the first `11` digits left-to-right by `3` (odd positions) and `1` (even positions), choosing check digit $c = (10 - (\\sum w_i d_i \\bmod 10)) \\bmod 10$ (equivalent to `EAN-13` with a leading `0`).",
    usage: "`encode` computes the check digit from `11` digits; `decode` checks a full `12`-digit `UPC-A`.",
    tips: [
      "Prepending `0` converts any `UPC-A` into an identical `EAN-13`—remember `UPC` starts with weight `3`, whereas `EAN-13` starts with weight `1`.",
    ],
  },

  uuidParse: {
    what: "UUID Structure & Timestamp Parser (`RFC 4122` / `RFC 9562`): dissects `128`-bit `8-4-4-4-12` UUIDs to reveal version, variant, `v1` Gregorian timestamp + `MAC`, and `v7` Unix milliseconds.",
    principle: "Reads version from the high nibble of `time_hi_and_version` (13th hex char) and variant from `clock_seq_hi`:\n\n- **`v1`**: `60`-bit `100 ns` timestamp since `1582-10-15` + `48`-bit node `MAC` address.\n- **`v3`/`v5`**: `MD5`/`SHA-1` hash of namespace + name.\n- **`v4`**: random bits.\n- **`v7`**: leading `48`-bit Unix epoch milliseconds.",
    usage: "One-way `run`: paste any UUID (with or without hyphens) to inspect decoded fields.",
    tips: [
      "`UUID v1` leaks exact generation timestamps and host `MAC` addresses—a frequent CTF web/forensics side-channel.",
    ],
  },

  varint: {
    what: "VarInt (`ULEB128` / `ZigZag` Signed) Codec: encodes and decodes `Protobuf`/`WebAssembly` variable-length integers with arbitrary-precision `BigInt` support.",
    principle: "- **Unsigned `ULEB128`**: emits `7` payload bits per byte little-endian with MSB `1` = more bytes follow, `0` = final byte.\n- **Signed `ZigZag`**: maps $n \\ge 0 \\mapsto 2n$, $n < 0 \\mapsto -2n - 1$ (`0 → 0, -1 → 1, 1 → 2, -2 → 3...`) before `ULEB128` so small negative numbers stay compact.",
    usage: "`encode` converts decimal integers to hex bytes (toggle `ZigZag` signed); `decode` converts hex back using the matching signed toggle.",
    tips: [
      "Negative integers require `ZigZag` enabled; decoding with the wrong signed setting halves or flips recovered values.",
    ],
  },

  arnoldCat: {
    what: "Arnold Cat Map Pixel Scrambler & Restorer (Square & Generalized $M \\times N$): applies or inverts the periodic determinant-`1` cat-map permutation, with `row-first` and `per-channel` alignment.",
    principle: "Permutes pixel coordinates via determinant-`1` matrix $\\begin{pmatrix} 1 & a \\\\ b & ab + 1 \\end{pmatrix}$:\n\n- **Square $N \\times N$**: $(x', y') = (x + a y,\\; b x + (ab + 1) y) \\bmod N$ (periodic with period $T$).\n- **Generalized $M \\times N$**: factored into two bijective shears $x' = (x + a y) \\bmod W$, $y' = (y + b x') \\bmod H$.\n- Supports `Row-first` (matching Python `img[row][col]` scripts without swapping `a`/`b`) and independent RGB `Per-channel` mode.",
    usage: "Upload any square or rectangular image, enter `a`, `b`, and iteration count `times`, and run `encode` (scramble) or `decode` (exact inverse).",
    tips: [
      "If a Python-scrambled image stays garbled on decode, enable `Row-first` (and `Per-channel` if RGB channels were scrambled separately).",
      "Unknown parameters on a square image? Use `arnoldCatBrute` to scan grids automatically.",
    ],
  },

  arnoldCatBrute: {
    what: "Arnold Cat Map Parameter Grid Brute-Forcer: exhaustively tests `(a, b, iterations)` inverse combinations on a square image and tiles thumbnails into a visual contact sheet.",
    principle: "Applies inverse matrix $M^{-1} = \\begin{pmatrix} ab + 1 & -a \\\\ -b & 1 \\end{pmatrix} \\pmod N$ across configured ranges (`default a:1..3, b:1..3, times:1..5 = 45` combos, cap `2000`), optionally scanning both `column-first` and `row-first` (`r`-suffixed labels).",
    usage: "Upload a square scrambled image, configure `a`/`b`/`times` ranges (enable `Enumerate row-first` for Python-generated challenges), and spot the clear tile in the output grid.",
    tips: [
      "Scan the default range first (`a=b=1` is the classic cat map); look for tiles with clean edges or readable shapes, then refine with `arnoldCat`.",
    ],
  },

  audioLsb: {
    what: "WAV PCM Audio `LSB` Extractor: reads the lowest `N` bits from every PCM audio sample (`8`/`16`/`24`/`32`-bit) and reconstructs hidden text or binary streams.",
    principle: "Perturbing the least-significant bits of integer PCM samples is inaudible to humans yet carries `N` bits per sample per selected channel. Reads samples sequentially and packs extracted bits `8` per byte into hex and ASCII previews.",
    usage: "Upload a `WAV` file and configure bit depth, channels, and bits per sample (`check wavHeader` first if unsure).",
    tips: [
      "Run `wavHeader` first to confirm exact bit depth and channel count—wrong settings yield random noise.",
    ],
  },

  audioLsbEmbed: {
    what: "WAV PCM Audio `LSB` Embedder: writes a text or binary payload into the least-significant bits of PCM samples to author lossless audio-stego challenges.",
    principle: "Mirrors `audioLsb`'s exact frame → selected channels → `N` lowest bits (MSB-first) layout with capacity $\\mathrm{frames} \\times \\mathrm{channels} \\times \\mathrm{bitsPerSample}$, raising an explicit error if capacity is exceeded.",
    usage: "Upload a cover `WAV` (or raw PCM), enter text or `hex`/`Base64` payload, choose bits per sample and channels, and download the stego `WAV`.",
    tips: [
      "Uses this toolbox's clean PCM `LSB` layout (compatible with `audioLsb`, not `steghide` or `SilentEye`).",
    ],
  },

  dctWatermark: {
    what: "DCT `8×8` QIM Blind Watermark: embeds and extracts text directly inside an image's `2D DCT-II` mid-frequency domain without requiring the original cover image.",
    principle: "Computes `8×8` `DCT-II` blocks and applies Quantization Index Modulation (`QIM`) with step `Q`: adjusts $q = \\mathrm{round}(F / Q)$ parity to embed each bit redundantly across `4` mid-frequency coefficients ($u + v = 5$) with a `32`-bit length header, extracting via majority vote $b = \\mathrm{round}(F' / Q) \\bmod 2$.",
    usage: "`encode` embeds text into a cover image (`PNG`); `decode` extracts text from the watermarked image alone using the exact same `Q` (`16–40`) and color channel (`B` default).",
    tips: [
      "Extraction requires matching `Q` and channel; distinct from `DWT-DCT-SVD` (`dwtSvdWatermark`).",
    ],
  },

  dwtSvdWatermark: {
    what: "DWT-DCT-SVD Blind Watermark (`blind_watermark` compatible): extracts text from a single watermarked image via `1`-level Haar `DWT`, `4×4` `DCT-II`, and `SVD` singular-value quantization.",
    principle: "Decomposes the image with a Haar wavelet, tiles the robust low-frequency `cA` sub-band into `4×4` `DCT-II` blocks, permutes intra-block coefficients via `MT19937` (`password_img`), and quantizes the leading singular value `s[0]` onto step `d1` (default `36`: bit `0` at $(k + 1/4) d_1$, bit `1` at $(k + 3/4) d_1$; optional `s[1]` at `d2 = 20`) with a `32`-bit big-endian length header. Note: `password_img` permutes coefficients rather than encrypting—the scheme provides robustness, not confidentiality.",
    usage: "`encode` embeds text into a cover image; `decode` extracts from a single image (supply `wmBits` when interoperating with external `blind_watermark` scripts; match `password`, `d1`, `d2`).",
    tips: [
      "Single image + blind-watermark hint → try `dwtSvdWatermark` first; two images (cover + watermarked) → try dual-image FFT blind watermark.",
      "Built-in Jacobi `SVD` matches `numpy.linalg.svd` within `1e-13`.",
    ],
  },

  f5stego: {
    what: "F5 JPEG DCT Matrix-Encoding Steganography (`f5stegojs` compatible): embeds and extracts hidden payloads inside JPEG luminance (`Y`) AC DCT coefficients with matrix encoding.",
    principle: "Entropy-decodes JPEG `Y` DCT coefficients (skipping DC), permutes non-zero coefficients with an RC4-variant PRNG keyed by `key`, and applies $(1, 2^k - 1, k)$ matrix encoding XORed with keystream $\\gamma$ (decrementing coefficient magnitudes toward zero—shrinkage—and wrapping payloads with a `2`/`3`-byte length header).",
    usage: "`decode`: upload a JPEG and enter `key` (`keyFormat`: integer list like `1,2,3,4,5,6,7`, passphrase, or hex); `encode`: upload cover JPEG + `key` + message (`k = 0` auto-selects optimal $k$).",
    tips: [
      "Interoperates with `f5stegojs` (note original Java F5 derives its PRNG seed differently); never recompress or rescale a stego JPEG.",
    ],
  },

  gifshuffle: {
    what: "GifShuffle `2.0` Palette-Permutation Steganography (Matthew Kwan compatible): hides data in the ordering of a GIF's global color table while keeping every rendered pixel identical.",
    principle: "Maps a message (optional Huffman compression + `ICE` `64`-bit `1`-bit CFB encryption using low `7` bits per password char) with a leading sentinel `1` to factorial-base permutation index $m \\in [0, n! - 1]$ over `n` unique colors (capacity $\\approx \\lfloor \\log_2(n!) \\rfloor$ bits, up to `210` bytes for `256` unique colors) and remaps all frame indices so visual output is byte-for-byte pixel-identical.",
    usage: "`encode`: upload a GIF with a global color table, enter message and optional passphrase/compression; `decode`: upload the stego GIF with identical passphrase/flags.",
    tips: [
      "Capacity depends strictly on **unique colors** in the global palette (GIFs with only local palettes or `<= 1` color are rejected explicitly).",
      "Cross-verified against upstream `gifshuffle 2.0` across `80` randomized rounds.",
    ],
  },

  jphswinLaunch: {
    what: "JPHSwin Local GUI Launcher (`jphide` / `jpseek`): triggers the local Windows `JPHSwin.exe` bridge utility for password-protected JPEG DCT steganography.",
    principle: "Allan Latham's `JPHS` embeds payloads into JPEG DCT coefficients (`jphide`) and extracts them with `jpseek`. This op calls the local bridge `/api/launch` endpoint only; file selection and passphrase entry happen directly inside `JPHSwin.exe`.",
    usage: "Windows only with `python bridge.py` running; click run to open `JPHSwin.exe`, then perform `Open jpeg → Hide/Seek` manually.",
    tips: [
      "When `stegdetect` flags `jphide(*)`, launch `JPHSwin` and run `Seek` with candidate passwords (JPEG carriers only).",
    ],
  },

  mirageTank: {
    what: "Mirage Tank (`光影坦克`) Dual-Background PNG Codec: blends two images into one semi-transparent `RGBA` `PNG` that shows one picture on white backgrounds and another on black.",
    principle: "Solves alpha-compositing equations $C_{\\mathrm{white}} = \\alpha F + (1 - \\alpha) \\cdot 255$ and $C_{\\mathrm{black}} = \\alpha F$ to obtain:\n\n$$\\alpha = 1 - \\frac{C_{\\mathrm{white}} - C_{\\mathrm{black}}}{255}, \\qquad F = \\frac{C_{\\mathrm{black}}}{\\alpha}$$\n\nGrayscale mode is algebraically exact when the surface image is brighter than the hidden image ($C_{\\mathrm{white}} \\ge C_{\\mathrm{black}}$); color mode chooses $\\alpha$ from the maximum channel difference.",
    usage: "`encode`: load surface image (white view) in main input and hidden image (black view) in parameter slot; `decode`: upload any mirage `PNG` to render both white- and black-background views directly.",
    tips: [
      "A washed-out semi-transparent `PNG` is a classic Mirage Tank signal—always send as original lossless file so chat apps don't flatten alpha into JPEG.",
    ],
  },

  openpuffLaunch: {
    what: "OpenPuff Local GUI Launcher: starts the local Windows `OpenPuff.exe` multi-carrier, three-layer-password steganography suite.",
    principle: "Cosimo Oliboni's `OpenPuff` distributes encrypted payloads across multiple carriers (`BMP`/`JPG`/`PNG`/`MP3`/`WAV`/`MP4`/`PDF`/`SWF`) with three independent password layers and optional decoys. Calls `/api/launch` on the local bridge without passing inputs automatically.",
    usage: "Windows only with `python bridge.py` running; click run to open `OpenPuff.exe` and configure carriers and three-layer passwords manually.",
    tips: [
      "Challenges supplying multiple same-format carriers plus three passwords (or hinting carrier order) point directly to `OpenPuff`.",
    ],
  },

  oursecretLaunch: {
    what: "OurSecret Local GUI Launcher: launches local `OurSecret.exe` for extracting proprietary password-protected image/audio steganography payloads.",
    principle: "`OurSecret` encrypts and embeds files using a proprietary format (`*.ourse` or carrier wrappers) that cannot be reproduced by standard open stego tools. Calls local bridge `/api/launch` to spin up the desktop GUI.",
    usage: "Windows only with `python bridge.py` running; launch the window, select the carrier file, enter the passphrase, and click `Unhide`/`Hide`.",
    tips: [
      "Check EXIF comments, filenames, or challenge text for the `OurSecret` passphrase when all standard LSB/DCT tools return nothing.",
    ],
  },

  outguess: {
    what: "OutGuess `0.4` Steganography (`WASM` / CLI-exact `-d/-k/-r`): embeds and extracts payloads in `JPEG` quantized DCT LSBs or `PPM`/`PGM` (`P2`/`P3`/`P5`/`P6`) pixel bits with statistical foiling.",
    principle: "Derives an `MD5` + `ARC4` pseudorandom bit-selection stream from the passphrase:\n\n- **JPEG**: modifies LSBs of non-zero quantized DCT coefficients directly in the coefficient domain and re-Huffman-encodes (default quality `75`, tunable `75–100` via `-p`).\n- **Statistical foiling (`-F+` default)**: adjusts spare coefficients post-embedding to preserve histogram statistics.\n- **Golay `(23, 12, 7)` ECC (`-e`)**: corrects up to `3` bit errors at half capacity (must match on both sides).\n- **No MAC**: wrong passphrases can still emit plausible-looking garbage—judge by content.",
    usage: "`encode`: upload JPEG/PNM carrier, enter non-empty message + passphrase; `decode`: upload stego file with matching passphrase and `-e` flag (dispatched by magic bytes).",
    tips: [
      "Windows `CRLF` headers in `PPM`/`PGM` files fail upstream's single-`LF` header requirement; empty payloads and truncated outputs are explicitly guarded.",
      "Does not cover second-dataset `-K/-D/-E` or legacy `0.13`/`0.2` formats.",
    ],
  },

  pixelJihad: {
    what: "PixelJihad Password-Scattered `LSB` Steganography: hides bits in pseudorandomly scattered pixel LSBs seeded by `SHA-256(password)`, with optional `AES-CCM` encryption.",
    principle: "Hashes the password with `SHA-256` to drive a PRNG selecting non-sequential pixel coordinates across the image (defeating sequential LSB dumps), optionally encrypting the payload with `AES-CCM` before embedding.",
    usage: "`encode` embeds a message with a password (and optional AES key); `decode` recovers it using the identical password.",
    tips: [
      "When sequential `StegSolve` LSB planes look like pure noise yet the challenge gives a password, try `pixelJihad`.",
    ],
  },

  steghide: {
    what: "steghide `0.5.1` Local `WASM` Codec: offline passphrase-protected steganography for `JPEG` (DCT coefficients) and `WAV` (sample bits) with encryption and optional compression.",
    principle: "Optionally compresses and encrypts the payload using a passphrase-derived key, then distributes bits pseudo-randomly across JPEG quantized DCT coefficients or WAV PCM samples (graph-theoretic pair swapping preserves first-order sample statistics). Carries no standalone MAC.",
    usage: "`encode`: upload a `JPEG`/`WAV` carrier, enter message + passphrase; `decode`: upload the stego file with the same passphrase.",
    tips: [
      "Supports `JPEG` and `WAV` exclusively (`PNG`/`BMP` are rejected explicitly); runs `100%` offline via local `WASM`.",
    ],
  },

  stegosaurus: {
    what: "Stegosaurus `.pyc` Bytecode Stego Detector (Static Only): identifies Python version (`2.0`–`3.13`), unmarshals code objects safely, scans string constants, and detects `co_lnotab` LSB stego.",
    principle: "Parses the `.pyc` magic header and recursively unmarshals code objects without ever executing bytecode:\n\n1. Scans constant-pool strings (plus raw strings fallback) against flag regexes.\n2. Inspects `co_lnotab` (`Python < 3.10`) line-increment tables for anomalous offsets.\n3. Extracts `co_lnotab` LSB bitstreams in both `LSB` and `MSB` byte orders (explicitly noting `Python 3.10+` `PEP 626` `co_linetable` incompatibility).",
    usage: "Upload a `.pyc` file (`hex`/`Base64`/file) and configure bit order (`LSB`/`MSB`) and minimum string length.",
    tips: [
      "Check extracted string constants first, then toggle `LSB`/`MSB` byte order on `co_lnotab` anomalies if no flag appears.",
    ],
  },

  stegSolve: {
    what: "StegSolve All-in-One Image Steganalysis Workbench: combines `42` channel/bit-plane transforms, customizable `LSB` Data Extract, `GIF` Frame Browser, `13`-mode Image Combiner, and Stereogram Solver.",
    principle: "Runs locally in-browser across five interactive modules:\n\n- **42 Channel/Bit-Plane Transforms**: rapid visual cycling over RGB/Alpha planes, XOR, grayscale, and inversion.\n- **Data Extract**: extracts raw hex/ASCII/UTF-8 by exact channel, bit plane, `MSB`/`LSB` order, row/column scan, and offset.\n- **Frame Browser / Image Combiner (`13` ops) / Stereogram Solver**: handles animated GIFs, dual-image diffs, and SIRDS depth maps.",
    usage: "Open `StegSolve`, drop a `PNG`/`BMP`/`JPEG`/`GIF`, cycle visual planes first, then extract exact bytes in `Data Extract` or compare two images in `Image Combiner`.",
    tips: [
      "`JPEG` pixel LSBs do not survive lossy compression—switch to `f5stego`, `outguess`, or `steghide` for JPEG stego.",
    ],
  },

  stereogramSolver: {
    what: "Autostereogram (`SIRDS` / Magic-Eye) Depth-Map Solver: subtracts an image from a horizontally shifted copy of itself to expose hidden `3D` text and silhouettes.",
    principle: "Computes $\\mathrm{diff}(x, y) = \\mathrm{clip}(\\mathrm{img}(x, y) - \\mathrm{img}((x - \\mathrm{offset}) \\bmod w,\\; y),\\; 0,\\; 255)$ across candidate horizontal offsets in $[-w/2, w/2]$; pixels matching the local horizontal repetition period drop to black, revealing depth contours even on random-dot fields.",
    usage: "Upload a stereogram; leave `offset` blank for auto-scan thumbnail tiling (default `-32..32` step `2`), then zoom in on the sharpest offset.",
    tips: [
      "If no clear text appears in the default scan, widen the offset range and drop step size to `1`.",
    ],
  },

  tomatoScramble: {
    what: "Tomato Image Scramble (`小番茄图片混淆`): lossless pixel-permutation codec using a generalized Hilbert (`Gilbert`) space-filling curve shifted by the golden ratio.",
    principle: "1. Traces a `Gilbert` generalized Hilbert curve visiting every pixel of an arbitrary $W \\times H$ rectangle once.\n2. Circularly shifts RGBA pixels by $\\mathrm{offset} = \\mathrm{round}((\\sqrt{5} - 1)/2 \\cdot W \\cdot H)$: $\\mathrm{dst}[\\mathrm{curve}[(i + \\mathrm{offset}) \\bmod n]] = \\mathrm{src}[\\mathrm{curve}[i]]$. Decoding applies the exact inverse shift.",
    usage: "Upload an image for `encode` (lossless `PNG`, algorithm-identical to online/desktop versions) or `decode` (leave `offset = 0` for the standard golden-ratio default).",
    tips: [
      "Distinct from `arnoldCat` (`2D` linear matrix scramble): `tomatoScramble` leaves faint snaking color bands along edges and breaks if the image was cropped or resized.",
    ],
  },

  acrostic: {
    what: "Acrostic Text Steganography: hides or extracts a secret message placed at the `head`, `tail`, or `mid` character of each line, sentence, or word of cover text.",
    principle: "Splits cover text into `line`, `sentence`, or `word` units and embeds one secret character per unit at the selected anchor (`head`/`tail`/`mid`), auto-appending placeholder lines if cover units fall short; `decode` collects the anchor character from each unit.",
    usage: "Provide cover text, choose unit mode (`line`/`sentence`/`word`) and anchor (`head`/`tail`/`mid`), and use identical settings to `decode`.",
    tips: [
      "Acrostics carry zero statistical fingerprint (`detect = 0`)—always inspect first/last letters manually when a CTF poem or paragraph reads awkwardly.",
    ],
  },

  caseBitStego: {
    what: "Letter-Case Binary Steganography: encodes UTF-8 bitstreams into ordinary English cover text by setting letter case (`UPPER = 1`, `lower = 0`) with a `32`-bit length header.",
    principle: "Prepends a `32`-bit byte-length prefix to the UTF-8 payload bits and rewrites the case of sequential ASCII letters in the cover (`uppercase = 1`, `lowercase = 0`, skipping digits/punctuation/spaces). Decoding is self-contained via the `32`-bit length header.",
    usage: "`encode` requires cover text with at least `32 + 8 * byteLen` letters; `decode` extracts the message directly with no extra parameters.",
    tips: [
      "Notice strange `mIxEd CaSe` English prose or source code comments? Feed it straight to `caseBitStego` decode.",
    ],
  },

  emojiSubst: {
    what: "Emoji Base64 Substitution Steganography (`emoji-aes` substitution layer): maps the `65` Base64 symbols (`A–Z`, `a–z`, `0–9`, `+`, `/`, `=`) one-to-one onto rotated emojis.",
    principle: "Encodes bytes as standard `Base64` and replaces each symbol through a `65`-emoji alphabet shifted by `rotation` (substitution layer only—no `AES` encryption).",
    usage: "`encode` maps text to emojis with a chosen `rotation`; `decode` reverses using the matching `rotation`.",
    tips: [
      "If decoded output looks like `Salted__...` (`OpenSSL` prefix), the challenge used full `emoji-aes`—pass the recovered Base64 ciphertext to `aes` next.",
    ],
  },

  everyN: {
    what: "Every-`N`th Character Steganography: interleaves one secret character after every `N - 1` cover characters so every `N`th character spells the hidden message.",
    principle: "For spacing $N \\ge 2$ (`N = 1` auto-clamps to `2`), inserts secret character $m_k$ at index $k N - 1$ inside the cover (requiring cover length $\\ge (N - 1) \\cdot |m|$); decoding slices indices `N-1, 2N-1, ...`.",
    usage: "Supply cover text and stride `N` (default `3`) for `encode`, and the exact same `N` for `decode`.",
    tips: [
      "Try small strides (`N = 2..10`) when suspicious characters appear rhythmically throughout a benign paragraph.",
    ],
  },

  nthChar: {
    what: "Nth-Character Per-Unit Steganography: generalized acrostic placing secret characters at the `N`th character of each `line`, `sentence`, or `word`.",
    principle: "Splits cover text by `sep` (`line`/`sentence`/`word`) and embeds/extracts position `N` (1-based) of every unit (`N = 1` equals classic `acrostic`), adding placeholders if the cover is too short.",
    usage: "Set `N` (default `1`) and `sep` (`line`/`sentence`/`word`) symmetrically for `encode` and `decode`.",
    tips: [
      "Use `word` mode for English paragraphs and `line` mode for poems or log files.",
    ],
  },

  snow: {
    what: "SNOW Trailing-Whitespace Steganography (Matthew Kwan): hides payloads in trailing spaces and `TAB`s at the end of lines—completely unrelated to the `Whitespace` language.",
    principle: "Marks payload start with a `TAB`, then encodes reversed `3`-bit groups as `0`–`7` space runs separated by `TAB`s aligned to `8`-column stops, with optional Huffman compression and `ICE` `1`-bit CFB passphrase encryption.",
    usage: "Enter secret message in main input, cover text in `text`, optional `password`, compression toggle, and `lineLength` (default `80`); preserve all trailing spaces/tabs when decoding.",
    tips: [
      "Never open a `SNOW` file in an editor with 'trim trailing whitespace' enabled—it wipes the payload completely.",
    ],
  },

  tadpole: {
    what: "Tadpole Text Steganography (`U+06D6..U+06EC`): wraps encoded plaintext plus an integrity checksum inside dense clusters of Arabic Quranic annotation marks resembling tiny tadpoles.",
    principle: "Encodes plaintext (supporting standard and Base64 dual formats) with a trailing checksum into `U+06D6..U+06EC` combining marks; decoding strips markers, checks integrity, and recovers plaintext.",
    usage: "`encode` wraps plaintext in tadpole marks; `decode` verifies the checksum and restores original text.",
    tips: [
      "Dense clusters of tiny floating Arabic diacritics (`ۖۗۘۙۚ...`) indicate `tadpole`; checksum mismatch means copy/paste dropped combining marks.",
    ],
  },

  wordSpacingBits: {
    what: "Inter-Word Space-Count Steganography: encodes binary bits in the number of spaces between English words (`1 space = 0`, `2 spaces = 1`) with a `32`-bit length prefix.",
    principle: "Prepends a `32`-bit byte-length header to UTF-8 payload bits and adjusts sequential inter-word gaps to `1` space (`0`) or `2` spaces (`1`) (requiring $\\ge 32 + 8 \\cdot \\mathrm{len}$ word gaps). Decoding reads gap widths self-contained.",
    usage: "`encode` hides text inside space-separated English cover text; `decode` requires no parameters.",
    tips: [
      "Double spaces between words blend into proportional web fonts yet stand out clearly in monospace editors or `charInspect`.",
    ],
  },

  zeroWidth: {
    what: "Zero-Width Unicode Steganography (Kei Misawa Radix-`N` & `zwsp-steg-js` Presets): hides UTF-16 text or raw binary inside invisible zero-width Unicode characters.",
    principle: "Converts `UTF-16` code units into fixed-width base-`N` digits over a `2`–`36`-symbol invisible alphabet (default `U+200C`/`U+200D`/`U+202C`/`U+FEFF`, `8` symbols per code unit; also supports `zwsp3`/`zwspFull5` presets and raw binary mode) inserted deterministically into cover text.",
    usage: "Enter secret in main input and visible carrier in `cover` (optional `customChars` overrides preset; `allowNonInvisible` permits visible alphabets); keep alphabet order identical on `decode`.",
    tips: [
      "Zero-width payloads increase string length without changing visual appearance—inspect suspicious copy-pasted text with `charInspect` first.",
    ],
  },

  zwTags: {
    what: "Unicode Tags Plane Smuggling (`U+E0000..U+E007F`): hides invisible ASCII/UTF-8 text inside deprecated Plane-14 Unicode Tag code points.",
    principle: "Maps each ASCII byte $b \\in [0x00, 0x7F]$ to code point $\\mathrm{U+E0000} + b$, producing characters that modern renderers hide completely while preserving them across copy/paste.",
    usage: "`encode` maps text to invisible Plane-14 tag characters; `decode` subtracts `0xE0000` to recover plaintext.",
    tips: [
      "Frequently used in invisible prompt-injection smuggling and CTF text forensics—pair with `charInspect` to spot `U+E00xx` runs.",
    ],
  },

  zwVarSel: {
    what: "Unicode Variation Selector Steganography (Paul Butler, 2024): attaches an entire arbitrary-length byte stream invisibly after a single emoji or character using `256` variation selectors.",
    principle: "Combines the `16` BMP variation selectors (`U+FE00..U+FE0F`) and `240` supplementary selectors (`U+E0100..U+E01EF`) into an exact `256`-value byte bijection (`0x00..0xFF`) appended directly onto a carrier glyph.",
    usage: "`encode` appends secret bytes as variation selectors onto a carrier character; `decode` strips and reconstructs the hidden bytes.",
    tips: [
      "A lone emoji whose UTF-8 byte length is dozens or hundreds of bytes is the unmistakable signature of `zwVarSel`.",
    ],
  },

  a51: {
    what: "A5/1 GSM Stream Cipher (Briceno/Goldberg/Wagner, 1998): `64`-bit-key cellular voice cipher combining three irregularly clocked LFSRs (`19`, `22`, and `23` bits) with a `22`-bit frame number.",
    principle: "Uses majority clocking on bits `8`, `10`, and `10` of `R1` (`19`-bit), `R2` (`22`-bit), and `R3` (`23`-bit). Key setup clears all registers, force-clocks `64` key bits (`Kc`, LSB-first) + `22` frame bits, then majority-clocks `100` warm-up cycles. Encryption is self-inverse $C = P \\oplus K$.",
    usage: "Enter `key` (`16` hex = `64` bits) and `frame` (`0..4194303`, decimal or `0x`-hex); `encode` outputs hex ciphertext and `decode` restores plaintext.",
    tips: [
      "Cryptographically broken in real time since the 2000s, yet still a classic stream-cipher reversing and keystream-matching CTF target.",
    ],
  },

  a52: {
    what: "A5/2 GSM Export Stream Cipher: deliberately weakened `4`-LFSR export variant of `A5/1` (`64`-bit `Kc` + `22`-bit `frame`) with an extra `17`-bit clocking register `R4`.",
    principle: "Majority-votes bits `10`, `3`, and `7` of `17`-bit `R4` to irregularly clock `R1`/`R2`/`R3` (`19`/`22`/`23` bits), combining top bits with nonlinear pairwise majority masks from internal taps (lagging one warm-up cycle after `Kc` + `frame` loading).",
    usage: "Supply `key` (`16` hex = `64` bits; official baseline `00FCFFFFFFFFFFFF`) and `frame` (`22`-bit, default `0x21`) for symmetric `encode`/`decode`.",
    tips: [
      "If a GSM challenge gives `128`-bit hex `Kc`, `A5/2` uses only the first `64` bits (`16` hex chars); broken instantaneously in practice.",
    ],
  },

  e0: {
    what: "Bluetooth `E0` Stream Cipher: `128`-bit legacy Bluetooth link cipher combining `4` LFSRs (`25`/`31`/`33`/`39` bits) through a `2`-bit nonlinear summing state machine.",
    principle: "Preloads `208` bits derived from `128`-bit `Kc`, `48`-bit `BD_ADDR`, and `26`-bit `CLK`, warms up `39` cycles, reloads the LFSRs with `128` output bits, and emits keystream bits $z = x_1 \\oplus x_2 \\oplus x_3 \\oplus x_4 \\oplus (\\mathrm{ct} \\mathbin{\\&} 1)$ via the `T1`/`T2` state machine.",
    usage: "Provide `key` (`32` hex `Kc`), `addr` (`12` hex `BD_ADDR`), and `clk` (low `26`-bit clock, decimal or `0x`) for symmetric `encode`/`decode`.",
    tips: [
      "All three of `Kc`, `BD_ADDR`, and `26`-bit `CLK` are mandatory—passing a full `32`-bit clock breaks synchronization.",
    ],
  },

  grainV1: {
    what: "Grain v1 Stream Cipher (`eSTREAM` Hardware Finalist): ultra-compact `80`-bit key + `64`-bit IV cipher pairing an `80`-bit `LFSR`, an `80`-bit `NFSR`, and nonlinear filter `h`.",
    principle: "Loads key and IV, idles `160` warm-up clocks feeding output back into both registers, and emits `1` keystream bit per cycle for $C = P \\oplus K$. Uses the `Trivium-Grain` web-tool LSB-first byte packing convention (differs from official `eSTREAM` KAT bit order, byte-identical to that web library).",
    usage: "Enter `key` (`20` hex = `80` bits) and `IV` (`16` hex = `64` bits) for self-inverse `encode`/`decode`.",
    tips: [
      "Distinguish `Grain v1` (`80`-bit key + `64`-bit IV) from `Trivium` (`80`-bit key + `80`-bit IV).",
    ],
  },

  hc128: {
    what: "HC-128 Software Stream Cipher (`eSTREAM` Finalist, Wu Hongjun): high-speed `128`-bit key/IV cipher driven by two `512 × 32`-bit cross-updating lookup tables `P` and `Q`.",
    principle: "Expands `128`-bit `key` + `128`-bit `IV` into tables `P` and `Q`, warms up `1024` steps, then alternately updates `P[j]` using `h1(x)` lookups in `Q` (indexing bytes `0` and `2`, summing $\\bmod 2^{32}$) and `Q[j]` via `h2(x)` in `P`, emitting `32`-bit keystream words for $C = P \\oplus K$.",
    usage: "Set `key` (`32` hex) and `iv` (`32` hex, default all zeros—official keystream starts `8200157344f7f6f8...`) for symmetric `encode`/`decode`.",
    tips: [
      "`HC-128` takes a `128`-bit key only; for `256`-bit keys switch to `hc256`.",
    ],
  },

  mickey: {
    what: "MICKEY-128 `2.0` Hardware Stream Cipher (`eSTREAM` Finalist, Babbage & Dodd): mutual irregular clocking over two `160`-bit registers `R` and `S`.",
    principle: "Outputs $R[0] \\oplus S[0]$ each cycle and computes cross-coupled control bits $\\mathrm{Control}_R = S[54] \\oplus R[106]$ and $\\mathrm{Control}_S = S[106] \\oplus R[53]$ to switch `CLOCK_R` and `CLOCK_S` feedback taps. Loads `0..128`-bit IV (MSB-first) + `128`-bit key, preclocks `160` blank steps, and packs `8` bits MSB-first per keystream byte for $C = P \\oplus K$.",
    usage: "Supply `key` (`32` hex, official vector `123456789abcdef00123456789abcdef`) and `iv` (`0..32` hex, default `21436587`) for symmetric `encode`/`decode`.",
    tips: [
      "Do not confuse `MICKEY-128 2.0` (`128`-bit key, `0..128`-bit IV) with `80`-bit `MICKEY 2.0`; verify against keystream prefix `a7b8c1f63dcafbef...`.",
    ],
  },

  sosemanuk: {
    what: "Sosemanuk Stream Cipher (`eSTREAM` Software Finalist, 2008): combines a `10`-word LFSR, a `2`-word FSM, and `Serpent` S-boxes for top software throughput.",
    principle: "Expands `128`–`256`-bit key via truncated `Serpent` key schedule (`100` subkeys), initializes the `10 × 32`-bit LFSR and `2`-word FSM (`r1`, `r2`) using rounds `12`/`18`/`24` of `Serpent`, and steps $r_2 = \\mathrm{ROTL}_7((r_1 \\cdot \\mathtt{0x54655307}) \\bmod 2^{32})$ alongside `Serpent S2` to emit `80` keystream bytes per `20`-step batch.",
    usage: "Enter `key` (`32`–`64` hex) and `iv` (`32` hex) for symmetric `encode`/`decode`.",
    tips: [
      "Spotting constant `0x54655307` (`'T','e','S',0x07`) in a reverse-engineering binary almost uniquely identifies `Sosemanuk`.",
    ],
  },

  spritz: {
    what: "Spritz Stream Cipher (Ron Rivest & Jacob Schuldt, 2014): sponge-inspired successor to `RC4` adding `whip`/`crush` shuffling to eliminate early keystream biases.",
    principle: "Maintains a `256`-byte permutation `S` and pointers `(i, j, k, w, z, a)`. Absorbing key nibbles invokes `whip(512) → crush() → whip(512) → crush() → whip(512)` (conditional swaps `S[v]` vs `S[255-v]`), and `drip()` outputs $z = S[(j + S[(i + S[(z + k) \\bmod 256]) \\bmod 256]) \\bmod 256]$ for $C = P \\oplus K$. Matches the final 2014-10-27 paper (`key=\"ABC\"` → `779a8e01f9e9cbc0...`).",
    usage: "Enter `key` hex of any length (default `414243` = `\"ABC\"`) for self-inverse `encode`/`decode`.",
    tips: [
      "Older pre-paper `spritz.c` code omits pointer `a` during absorption and produces incompatible keystreams—this op matches the final paper.",
    ],
  },

  trivium: {
    what: "Trivium Stream Cipher (`eSTREAM` Hardware Finalist): minimalist `288`-bit three-register nonlinear shift register taking an `80`-bit key and `80`-bit IV.",
    principle: "Loads `80`-bit key, `80`-bit IV, and three trailing `1` bits into a `288`-bit cyclic register, executes `1152` (`4 × 288`) warm-up rounds, and emits `1` keystream bit per round for $C = P \\oplus K$. Follows the `Trivium-Grain` web-tool MSB-first convention (compatible with that web library rather than official `eSTREAM` KAT byte-reversal).",
    usage: "Supply `key` (`20` hex = `80` bits) and `IV` (`20` hex = `80` bits) for symmetric `encode`/`decode`.",
    tips: [
      "Recognizable by `80`-bit key + `80`-bit IV + `288`-bit state + `1152` warm-up rounds.",
    ],
  },

  vmpc: {
    what: "VMPC (`Variably Modified Permutation Composition`, Bartosz Zoltak, 2004): `RC4`-family stream cipher outputting triple-nested lookups through an evolving `256`-byte permutation `P`.",
    principle: "Initializes `P` via `768`-round `KSA` passes (`basic`: `Key → IV`; `full`: `Key → IV → Key`), then per byte updates $s = P[(s + P[n]) \\bmod 256]$, emits $z = P[(P[P[s]] + 1) \\bmod 256]$, swaps $P[n] \\leftrightarrow P[s]$, and increments $n = (n + 1) \\bmod 256$ for $C = P \\oplus K$.",
    usage: "Provide `key` (`1`–`64` bytes hex), `iv` (`1`–`64` bytes hex), and `mode` (`basic` default or `full`) for symmetric `encode`/`decode`.",
    tips: [
      "`basic` (`Key → IV`) and `full` (`Key → IV → Key`) generate completely different keystreams—toggle `mode` first if decryption fails.",
    ],
  },

  zuc: {
    what: "ZUC Chinese National Stream Cipher (`GB/T 33133.1-2016` / `GM/T 0001-2012`): `3GPP LTE` (`EEA3`/`EIA3`) `128`-bit keystream generator.",
    principle: "Initializes a `16`-stage LFSR over prime field $\\mathrm{GF}(2^{31} - 1)$ with `128`-bit `key` + `128`-bit `IV`, extracts four `32`-bit words (`W0..W3`) via bit reorganization each cycle, and runs nonlinear function `F` (`S0`/`S1` S-boxes + `L1`/`L2` linear transforms) to output `32`-bit keystream words for $C = P \\oplus K$.",
    usage: "Supply exact `16`-byte hex `key` and `16`-byte hex `IV` plus I/O encodings for self-inverse `encode`/`decode`.",
    tips: [
      "Ciphertext length equals plaintext length with no block padding; for reused-IV keystream recovery see `zucNonceReuse`.",
    ],
  },

  bfvToy: {
    what: "BFV Somewhat-Homomorphic Encryption Teaching Toy (Fan–Vercauteren, 2012): demonstrates encrypted addition and multiplication over $R_q = \\mathbb{Z}_q[x]/(x^n + 1)$ alongside a live **noise budget ledger**.",
    principle: "Encodes plaintext $m \\pmod t$ as ciphertext $(c_0, c_1)$ satisfying $c_0 + c_1 s \\equiv \\Delta m + e \\pmod q$ ($\\Delta = \\lfloor q/t \\rfloor$, ternary secret $s$). Homomorphic addition adds noises linearly, while tensor multiplication scales by $t/q$ and grows noise rapidly (3 components, no relinearization). Decryption holds iff $\\|e\\|_\\infty < \\Delta / 2$—overflow triggers explicit failure (`✗ explicit failure, no garbage`). Tiny parameters ($n \\le 16, q \\le 2^{32}, t \\le 2^{16}$) are for classroom visualization only.",
    usage: "Run `demo` for the full encrypt → add → multiply trace, or single steps (`encrypt`/`decrypt`/`add`/`mul` with `;`-separated `ctA`/`ctB` hex and matching `seed`).",
    tips: [
      "Watch $\\|e\\|_\\infty$ against $\\Delta / 2$ to see why real FHE needs modulus switching and bootstrapping; toy $n \\le 16$ instances are trivially breakable and non-interoperable.",
    ],
  },

  birthdayCollision: {
    what: "Truncated `SHA-256` Birthday Collision Demo: demonstrates the $O(2^{b/2})$ birthday paradox by finding two distinct inputs sharing their leftmost `b` hash bits (`8`–`40` bits).",
    principle: "By the birthday bound, a collision among uniform $b$-bit hashes occurs with probability $\\approx 1/2$ after $n \\approx 1.18 \\cdot 2^{b/2}$ trials. Evaluates `SHA-256` over `x0, x1, ...` up to `500,000` trials and reports the colliding pair or explicit bound exhaustion.",
    usage: "Set truncation width `b` (default `24` bits, colliding in `~4,000` tries) and run to compare observed attempts against $2^{b/2}$.",
    tips: [
      "Illustrates why `64`-bit hashes break in $2^{32}$ work and secure digests require at least `256` bits (`128`-bit collision resistance).",
    ],
  },

  eccSubgroupAttack: {
    what: "ECDH Missing-Point-Validation Attack Lab (Local Teaching Loop): demonstrates both `X25519` small-subgroup leakage (`RFC 7748 §6.8.1`) and Weierstrass invalid-curve `CRT` key recovery (Biehl–Durmus–Lucks 2000).",
    principle: "- **`X25519` Small-Subgroup Mode ($p = 2^{255} - 19, A = 486662$)**: dynamically verifies all `5` low-order $u$-coordinates via doubling chains (filtering `6` bogus candidates at runtime), intersects oracle constraints ($d \\bmod 4$ for even scalars, $d \\equiv \\pm r \\pmod 8$ for odd scalars—`2`-bit x-only cap), and proves `RFC 7748` clamping + all-zero check eliminates the leak.\n- **Invalid-Curve Mode ($y^2 = x^3 + 2x + 2 \\pmod{1000003}$)**: exploits $b$-independent Weierstrass addition formulas across smooth-order curves $y^2 = x^3 + ax + b'$ to collect $d \\bmod \\ell$ and reconstruct the full scalar via `CRT`.",
    usage: "Select `X25519` mode (empty or `64`-hex scalar) or `Invalid curve` mode (decimal scalar `< 1000003`, default `123456`) to inspect constraints, CRT recovery, and clamping defense.",
    tips: [
      "Defense for both modes: validate peer points on-curve/in-subgroup, clamp scalars (`RFC 7748 §5`), and abort on all-zero shared secrets (`§6.8.1`).",
    ],
  },

  gcmForbidden: {
    what: "AES-GCM Nonce-Reuse & Joux Forbidden Attack Demo: recovers CTR keystream and solves the $\\mathrm{GF}(2^{128})$ `GHASH` polynomial for hash subkey `H` to forge valid GCM tags under a reused nonce.",
    principle: "Under `SP 800-38D`, $T = \\mathrm{GHASH}_H(A, C) \\oplus E_K(J_0)$. Two samples sharing `(key, nonce)` cancel $E_K(J_0)$, giving polynomial $q(H) = S_1(H) \\oplus S_2(H) \\oplus T_1 \\oplus T_2 = 0$ over $\\mathrm{GF}(2^{128})$. Root-finding extracts $\\gcd(q(X), X^{2^{128}} \\oplus X)$ and splits roots via deterministic trace maps $\\mathrm{Tr}(\\alpha X)$, recovering `H` and mask $E_K(J_0)$ (`>= 3` samples filter false roots) to forge $T' = \\mathrm{GHASH}_H(A', C') \\oplus \\mathrm{mask}$.",
    usage: "Paste `>= 2` (prefer `>= 3`) same-nonce lines formatted as:\n\n```text\naadHex|ctHex|tagHex\n```\n\nChoose `H-recovery` (with optional forgery `aad`/`ct`) or `keystream` mode (with known plaintext hex).",
    tips: [
      "Remember `SP 800-38D`'s reflected $\\mathrm{GF}(2^{128})$ bit order (`1` is `0x8000...00`, not `0x01`); forged tags work strictly under the reused nonce.",
      "For `SM4-GCM` nonce reuse see `sm4GcmForgery`; for `ChaCha20-Poly1305` see `aeadNonceReuse`.",
    ],
  },

  mpcToy: {
    what: "Secure Multi-Party Computation (`MPC`) Teaching Toy: simulates `3`-party additive sharing with a **Beaver (1991) multiplication triple** (`beaver`) and a `1`-of-`2` Oblivious Transfer flow (`ot`).",
    principle: "- **`beaver` mode (over $p = 2^{31} - 1$)**: splits $a_1 + a_2 + a_3 \\equiv a \\pmod p$, pre-shares random triple $(x, y, z = xy)$, reveals only masked differences $d = a - x$ and $e = b - y$, and sums local shares $w_i = z_i + d y_i + e x_i$ (+ $de$ on one party) to reconstruct $a \\cdot b \\pmod p$ with zero online multiplications.\n- **`ot` mode**: illustrates blinding/opening flow with a deterministic PRF (no cryptographic trapdoor—educational flow only, no malicious-security MACs).",
    usage: "Choose `beaver` (`a`, `b`, `seed`) or `ot` (`a` choice bit `0`/`1`, `b` message base, `seed`) to inspect per-party shares and self-check.",
    tips: [
      "Semi-honest teaching demo only—real malicious-security `MPC` (`SPDZ`) adds information-theoretic MACs over every share.",
    ],
  },

  quantumToy: {
    what: "Grover & Shor Quantum Statevector Teaching Demo: simulates `n`-qubit `Grover` amplitude amplification (`n = 2..5`) and `Shor` order-finding for `N = 15` or `21`.",
    principle: "- **`grover` mode**: tracks exact amplitudes over $N = 2^n$ states ($\\theta = \\arcsin(1/\\sqrt{N})$, hit probability $\\sin^2((2k + 1)\\theta)$, optimal $k_{\\mathrm{opt}} = \\mathrm{round}(\\pi / (4\\theta) - 1/2)$) so over-rotation past $k_{\\mathrm{opt}}$ is directly visible.\n- **`shor` mode (`N = 15` or `21`)**: applies modular-exponentiation permutation + `DFT` + continued fractions to find even period $r$ with $a^{r/2} \\not\\equiv -1 \\pmod N$ and factors $\\gcd(a^{r/2} \\pm 1, N)$ (statevector skeleton, not a gate-level circuit).",
    usage: "In `grover`, pick `n` (`2..5`), `target`, and optional `iters` (`0..32`); in `shor`, set `target` to `15` or `21` to inspect convergents and complexity bounds.",
    tips: [
      "Real quantum Grover uses $O(\\sqrt{N})$ oracle queries, whereas this classical simulator updates all $O(N)$ amplitudes per round and caps $n \\le 5$ to prevent exponential blow-up.",
    ],
  },

  rainbowQuery: {
    what: "Local Weak-Password Hash Lookup Table: tests a target digest against a built-in common-password lookup table in $O(1)$ time (`MD5`, `NTLM`, `SHA` family, and on-the-fly `SM3`).",
    principle: "Demonstrates precomputed digest lookup (`plaintext → hash`) using compact prebuilt `MD5`/`NTLM` tables plus live small-dictionary checks for `SHA`/`SM3`. A miss indicates only that the plaintext is outside this small local dictionary—never that no preimage exists.",
    usage: "Paste a target hex digest and choose the hash algorithm (select `SM3` explicitly; `Auto` prefers `SHA-256` for `64`-hex digests).",
    tips: [
      "Great for instant weak-password hits; for larger wordlists or keyed hashes pivot to `hmacKeyBrute` or external dictionary crackers.",
    ],
  },

  randu: {
    what: "IBM `RANDU` Weak LCG Cautionary Demo: generates outputs of the infamous flawed linear congruential generator $x_{n+1} = 65539 x_n \\bmod 2^{31}$.",
    principle: "Because $65539 = 2^{16} + 3$ satisfies $x_{n+2} - 6 x_{n+1} + 9 x_n \\equiv 0 \\pmod{2^{31}}$, every consecutive 3D tuple $(x_n, x_{n+1}, x_{n+2})$ collapses onto just `15` parallel hyperplanes, making it trivially predictable.",
    usage: "Enter an odd initial `seed` and output `count` to generate and inspect the `RANDU` sequence.",
    tips: [
      "Seeing constant `65539` (`0x10003`) in a crypto challenge immediately signals a breakable weak LCG (see `truncLcgRecover` and `prngAttack`).",
    ],
  },

  binhex: {
    what: "BinHex `4.0` Macintosh Binary-to-ASCII Codec (Yves Lempereur): combines `RLE90` compression, a custom `64`-char `6`-bit alphabet, and triple `CRC-16-CCITT` checksums.",
    principle: "Wraps Mac data/resource forks between `:` delimiters after `(This file must be converted with BinHex 4.0)` using `RLE90` (`<c> 0x90 <n>`, literal `0x90 0x00`), big-endian metadata, `CRC-16-CCITT` (`0x1021`, `init 0`, matching `binascii.crc_hqx`), and the `64`-char alphabet (omitting `7, O, W, g, n, o`):\n\n```text\n!\"#$%&'()*+,-012345689@ABCDEFGHIJKLMNPQRSTUVXYZ[`abcdefhijklmpqr\n```",
    usage: "`encode` packages UTF-8 text into a `TEXT`/`CTFB` BinHex document (`filename` default `file.txt`); `decode` skips header noise and verifies all three CRCs.",
    tips: [
      "The banner `(This file must be converted with BinHex 4.0)` and leading/trailing colons `:` uniquely identify `BinHex 4.0`.",
    ],
  },

  fullwidth: {
    what: "Fullwidth ↔ Halfwidth ASCII Codec: bijectively shifts printable ASCII `0x21..0x7E` to fullwidth Unicode `U+FF01..U+FF5E` (plus space `0x20 ↔ U+3000`).",
    principle: "Applies exact offset $\\mathrm{cp}' = \\mathrm{cp} + \\mathrm{0xFEE0}$ for printable ASCII `0x21..0x7E` and maps `0x20 ↔ U+3000` (ideographic space), leaving CJK and non-ASCII glyphs untouched.",
    usage: "No extra parameters; `encode` widens halfwidth ASCII to fullwidth and `decode` restores normal halfwidth text.",
    tips: [
      "Wide, evenly spaced Latin letters and digits (`ｆｌａｇ｛...｝`) with wide `U+3000` spaces decode immediately here.",
    ],
  },

  gb18030: {
    what: "GB18030-2022 Strict Codec (`WHATWG` Standard): strict variable-length (`1`/`2`/`4`-byte) Chinese national-standard encoder/decoder covering all of Unicode without silent fallbacks.",
    principle: "Maps four byte regions via official `WHATWG` `index-gb18030` + `ranges` tables:\n\n1. `0x00..0x7F` (`ASCII`) and `0x80` (`€` `U+20AC`).\n2. `2`-byte (`0x81..0xFE`, `0x40..0xFE` excl. `0x7F`): pointer $p = (b_1 - \\mathrm{0x81}) \\cdot 190 + (b_2 - \\mathrm{0x40}) - [b_2 > \\mathrm{0x7F}]$.\n3. `4`-byte (`0x81..0xFE`, `0x30..0x39`, `0x81..0xFE`, `0x30..0x39`): covers rare CJK and emoji (`U+20000 → 95328236`, `😀 → 9439FC36`).\n\nRejects invalid byte offsets and `U+E5E5` explicitly rather than substituting `U+FFFD` or `UTF-8`.",
    usage: "`encode` emits strict `GB18030` hex bytes; `decode` parses hex bytes and pinpoints exact failing byte offsets on malformed sequences.",
    tips: [
      "A lead byte `0x81..0xFE` followed by `0x30..0x39` distinguishes `GB18030` `4`-byte sequences immediately from `GBK` (whose trail bytes are `>= 0x40`).",
      "Minor legacy entries (`0xA3A0`, `U+E7C7`) follow `WHATWG` browser tables rather than CPython's older mapping.",
    ],
  },

  jsEscape: {
    what: "Legacy JavaScript `escape()` / `unescape()` Codec: pre-RFC-2396 encoding preserving `@ * _ + - . /`, escaping ASCII as `%XX`, and encoding non-ASCII as UTF-16 `%uXXXX`.",
    principle: "Leaves ASCII alphanumerics and `@ * _ + - . /` untouched, formats other bytes `< 0x80` as `%XX`, and writes characters $\\ge \\mathrm{U+0080}$ as `%uXXXX` UTF-16 code units (splitting emoji into surrogate pairs)—distinct from UTF-8 `encodeURIComponent` (`中`: `%u4E2D` vs `%E4%B8%AD`).",
    usage: "No parameters; `encode` emits legacy `%XX`/`%uXXXX` strings and `decode` restores original text (including reassembled surrogate pairs).",
    tips: [
      "Seeing lowercase `%u` followed by `4` hex digits (`%u4E2D`) immediately identifies legacy JS `escape()` rather than standard URL percent-encoding.",
    ],
  },

  modelTokenizer: {
    what: "Local Model Tokenizer Codec (`Python · local bridge`): encodes text into integer token IDs and decodes ID arrays using locally installed `Transformers`, `Tokenizers`, `SentencePiece`, or `tiktoken` vocabularies.",
    principle: "Applies the chosen backend's exact `BPE`, `WordPiece`, `Unigram`, or byte-level tokenization rules strictly against local cached files (no remote code execution, no automatic downloads, no bundled weights). Note that normalizing tokenizers or partial byte tokens may not round-trip arbitrary strings losslessly.",
    usage: "Inspect local Python environments, pick a cached model directory, `tokenizer.json`, `.model`, or `tiktoken` encoding, and run `encode` (text → JSON ID array) or `decode` (IDs → text). Caps: `64 KiB` text, `65,536` IDs, `1 MiB` JSON, `32 MiB` vocab.",
    tips: [
      "Special-token strings are rejected by default unless explicitly configured; missing local vocabularies error cleanly without touching the network.",
    ],
  },

  yenc: {
    what: "yEnc `1.3` Usenet Binary-to-Text Codec (Jürgen Helbing, 2002): compact `~2%`-overhead encoding shifting every byte by `+42 (mod 256)` with `=` critical-character escaping.",
    principle: "Maps each byte $b$ to $E = (b + 42) \\bmod 256$, escaping critical control bytes (`0x00`, `0x0A`, `0x0D`, `0x3D`, plus line-leading `0x09`/`0x20`/`0x2E`) as `=` followed by $(E + 64) \\bmod 256$ with `CRLF` line wrapping. Decoding reverses $(c - 64 - 42) \\bmod 256$ on `=` pairs and auto-skips `=ybegin`/`=ypart`/`=yend` headers.",
    usage: "`encode` wraps UTF-8 bytes at configurable `lineWidth` (default `128`); `decode` strips `=y*` headers and recovers exact `0..255` bytes.",
    tips: [
      "Look for `=ybegin` / `=yend` framing in Usenet `.nzb` or NNTP traffic captures; escaping breaks pure `ROT42` symmetry so always use `decode`.",
    ],
  },

  utf32: {
    what: "UTF-32 Strict Fixed-Width Unicode Codec (`UCS-4`, `LE` / `BE` + `BOM`): encodes every Unicode code point into an exact `4`-byte word for $O(1)$ indexing.",
    principle: "Emits each code point $c \\in [0, \\mathrm{0x10FFFF}]$ as `4` bytes (`LE` low-byte-first, `BE` high-byte-first) with optional `BOM` (`FF FE 00 00` for `LE`, `00 00 FE FF` for `BE`). Strictly rejects non-multiple-of-`4` byte lengths, UTF-16 surrogates (`U+D800..U+DFFF`), and values $> \\mathrm{U+10FFFF}$ without silent `U+FFFD` substitution.",
    usage: "`encode` outputs `4`-byte-per-character hex with `LE`/`BE` and optional `BOM`; `decode` honors and strips any leading `BOM` automatically.",
    tips: [
      "Do not confuse `FF FE 00 00` (`UTF-32 LE`) with `FF FE` (`UTF-16 LE`)—check bytes `3..4` for `00 00` and verify total length is a multiple of `4`.",
      "Surrogate-range decode errors (`D800..DFFF`) indicate the stream is actually `UTF-16`, not `UTF-32`.",
    ],
  },
};
