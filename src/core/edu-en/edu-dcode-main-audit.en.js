// Encyclopedic provenance, dialect boundary, and Markdown/KaTeX fixes across core operations (EN).
export default {
  "a1z26": {
    "usage": "Parameter `delimiter` (default `Auto`, supporting Space/Comma/Semi-colon/Colon/Line feed/CRLF). Bidirectional `encode`/`decode`. Encoding maps `A`–`Z` to `1`–`26` without emitting `0` for spaces, and decoding outputs lowercase letters; do not confuse with in-word position pairs such as `C1 O2 D3 E4`.",
    "tips": [
      "The most basic letter-to-number rank encoding, frequently used as an intermediate numeric layer in multi-stage puzzles.",
      "This codec uses 1-based `A=1..Z=26` and omits spaces rather than encoding them as `0`; if `0` appears in ciphertext, check for `0=space` or 0-based `A=0..Z=25` variants.",
      "Case is not preserved (decoding yields lowercase), and this differs from letter-position pairs (`C1 O2 D3 E4`)."
    ]
  },
  "aaencode": {
    "what": "**AAEncode**: a kaomoji (Japanese emoticon) JavaScript obfuscator released by **Yosuke Hasegawa** in `2009` that turns arbitrary JS into executable emoticon expressions.",
    "principle": "AAEncode declares valid Unicode identifiers styled as kaomoji (`ﾟωﾟﾉ`, `ﾟΘﾟ`, `ﾟｰﾟ`, `o^_^o`, `c^_^o`) to synthesize digits `0`–`15` and assemble `constructor` (`Function`) from coerced JS strings. Each payload character is encoded as an octal/hex escape built from those emoticon digits and invoked via `Function(...)(...)`.\n\nThis tool decodes AAEncode statically by parsing the emoticon escape tokens rather than executing untrusted JS payloads.",
    "usage": "No parameters. `encode` converts text/JS into executable AAEncode kaomoji script; `decode` statically recovers the underlying text without evaluating arbitrary payload code."
  },
  "adfgvx": {
    "tips": [
      "The 6×6 square holds 36 symbols (26 letters + 10 digits) indexed by the six Morse-distinct markers `A/D/F/G/V/X`.",
      "**Implementation divergence**: this codec **deduplicates repeated letters** in the transposition keyword (e.g., `BATTLE` becomes 5-column `BATLE`), whereas historical WWI German practice and some web tools retain duplicate letters ranked left-to-right (6 columns). Expect different outputs whenever the keyword contains repeated letters.",
      "Famously broken by French cryptanalyst Georges Painvin in June 1918."
    ]
  },
  "adfgx": {
    "principle": "1. **Fractionation**: 25 letters (`J` merged into `I`) fill a `5×5` keyed square with row/column labels `A, D, F, G, X`, expanding each plaintext letter into two label letters.\n2. **Columnar transposition**: the marker stream is transposed by column according to the keyword.\n\nThe five letters `A/D/F/G/X` were chosen for maximally distinct Morse patterns; in June 1918 Germany expanded it to 6×6 `ADFGVX`. **Implementation divergence**: this codec deduplicates repeated letters in `key` (default `BATTLE` uses 5-column `BATLE`), whereas historical German practice retained repeated letters ranked left-to-right."
  },
  "amsco": {
    "usage": "Two parameters: `key` (letters only, stably sorted ascending to fix column read order) and `cut` (comma-separated cell capacities such as `1,2`, default `1,2`). Only `A`–`Z` are retained and output is uppercase.",
    "tips": [
      "Recognition: the ciphertext is a pure permutation of plaintext letters (identical index of coincidence), but column lengths vary because cells alternate between single letters and digraphs.",
      "`cut` is the most common mismatch: both `1,2` (monograph first) and `2,1` (digraph first) are standard and yield different ciphertexts.",
      "AMSCO takes its name from 19th-century author **A. M. Scott** and is a standard classical transposition in the American Cryptogram Association (ACA) canon.",
      "Duplicate key letters are ordered stably left-to-right.",
      "Security: pure transposition preserves letter frequencies and falls quickly under known-plaintext or short keys — for history and CTF study only."
    ],
    "aka": [
      "AMSCO",
      "amsco cipher",
      "amsco transposition",
      "incomplete columnar transposition",
      "alternating column shift",
      "1-2 transposition",
      "A. M. Scott cipher",
      "digraph columnar transposition",
      "alternating monograph digraph transposition",
      "ACA AMSCO cipher",
      "anti-diagonal cell transposition",
      "irregular columnar cipher"
    ]
  },
  "asciiRadix": {
    "what": "**ASCII Radix Codec**: grounded in **ASA X3.4-1963 / ANSI X3.4-1967 (ISO/IEC 646)** (128 7-bit codes, 95 printable) and UTF-8 bytes, converting text bidirectionally to fixed-width binary, octal, decimal, or hexadecimal.",
    "principle": "Input text is encoded as UTF-8 bytes $b \\in [0, 255]$ and formatted in radix $r \\in \\{2, 8, 10, 16\\}$ with minimum fixed width $\\lceil \\log_r 256 \\rceil$ digits (`8` for binary, `3` for octal/decimal, `2` for hex; optional 7-bit ASCII via `bits=7`). Optional `invert`, `bitReverse`, `signed` (`-128..127`), and Unicode `charcodeMode` (`base 2..36`) transformations are supported.",
    "usage": "Choose `base` (`2`/`8`/`10`/`16`), `bits` (`8`/`7`, or custom `byteLength`), and `delimiter` (`Auto` by default). Optional switches cover `invert`, `bitReverse`, `signed` decimal (`-128..127`), `compat` (no leading zeros), and `charcodeMode` (Unicode code points in base `2`–`36`)."
  },
  "bacon": {
    "usage": "Parameters: `version` selects `26` (default, distinct 26-letter Complete table) or `24` (Bacon's 1605 original merging `I=J` and `U=V`, shown in the reference chart); `translation` supports `a/b`, `0/1`, `A/B`, `Case`, and `A-M/N-Z first letter`; `keepExtra` preserves non-letters and `invert` swaps the two symbols."
  },
  "barcodeGen": {
    "principle": "Built on `bwip-js` (JS port of BWIPP) raw module geometry to render lossless PNGs across 8 standardized symbologies:\n\n1. **Code 128** (Computer Identics `1981`, **ISO/IEC 15417**): automatic A/B/C code-set switching with 11-module symbols and modulo-`103` check digit.\n2. **Code 39** (Intermec `1974`, **ISO/IEC 16388**): 43 data characters plus `*` start/stop, 3 wide and 6 narrow elements per character.\n3. **EAN-13 / UPC-A / ITF-14** (**ISO/IEC 15420 / GS1**): numeric retail/logistics codes with automatic weighted modulo-`10` check digit.\n4. **DataMatrix** (**ISO/IEC 16022**, ECC 200 Reed–Solomon), **PDF417** (Symbol Technologies `1991`, **ISO/IEC 15438**), and **Aztec** (Andrew Longacre Jr. & Robert Hussey `1995`, **ISO/IEC 24778**, concentric bullseye finder).\n\nGenerated PNGs include standard quiet zones (`10`–`11` modules for 1D, `2` for DataMatrix)."
  },
  "base100": {
    "principle": "Designed by **Adam Niederer** in `2016` (stylized `Base💯`), mapping every byte $b \\in [0, 255]$ linearly to Unicode code point $\\text{cp} = \\text{U+1F3F7} + b$ across the 256-emoji range `U+1F3F7`–`U+1F4F6`.\n\nEach byte becomes one Unicode code point (`4` bytes in UTF-8, a `4\\times` byte expansion); it is not base-100 positional arithmetic and provides no checksum, compression, or encryption."
  },
  "base32": {
    "what": "**Base32** (**RFC 4648**, `2006`, superseding RFC 3548): encodes arbitrary bytes into `32` unambiguous characters (`A`–`Z` and `2`–`7` by default), with built-in `rfc4648`, `hex` (Base32hex), `crockford`, and `zbase32` variants.",
    "principle": "Every `5` bytes (`40` bits) are divided into `8` groups of `5` bits indexing a 32-character alphabet:\n\n$$5\\text{ bytes} \\times 8\\text{ bits} = 40\\text{ bits} = 8 \\times 5\\text{ bits}$$\n\nShort tails are zero-padded and completed with `=` to a multiple of `8` characters (size expansion $8/5 = 1.6\\times$). `hex` implements RFC 4648 §7 (`0-9A-V` sort-preserving); `crockford` and `zbase32` omit `=` padding.",
    "usage": "Parameters: `variant` (`rfc4648` default, `hex`, `crockford`, `zbase32`), `padding` (`=` toggle for `rfc4648`/`hex`), `removeNonAlphabet` (strip non-alphabet chars on decode), and optional 32-char custom `dict`."
  },
  "base36": {
    "principle": "Treats UTF-8 input bytes as a big-endian unsigned integer $N = \\sum_{i=0}^{n-1} b_i \\cdot 256^{n-1-i}$ and converts it to radix $36$ over `0-9a-z` (preserving leading `0x00` bytes as leading `0`).\n\n**Direction disclosure**: this codec converts **byte strings ↔ base-36 text** (e.g., `Hi` → `eax`), whereas arithmetic web calculators often treat an alphanumeric word as a base-36 numeral and convert it to decimal (`B36` → `14370`) — the opposite convention.",
    "aka": [
      "base 36",
      "b36",
      "radix36",
      "alphanumeric base",
      "base thirty-six",
      "base36 encoding",
      "base36 decoding",
      "base36 bytes",
      "hexatrigesimal",
      "0-9a-z encoding",
      "big-integer base36"
    ]
  },
  "base45": {
    "what": "**Base45** (**RFC 9285**, P. Fältström, F. Ljunggren, D. van Gulik, `2022`): compact binary-to-text encoding tailored to the 45-character **QR Code Alphanumeric Mode** (famously deployed in EU Digital COVID Certificates).",
    "aka": [
      "base 45",
      "b45",
      "rfc9285",
      "RFC 9285",
      "radix45",
      "base45 encoding",
      "base45 decoding",
      "QR alphanumeric encoding",
      "EU DCC encoding",
      "Health Pass base45",
      "base forty-five"
    ]
  },
  "base58": {
    "what": "**Base58**: popularized by **Satoshi Nakamoto** (`2008`–`2009`) for Bitcoin, omitting confusable `0`/`O`/`I`/`l` from alphanumerics; plain Base58 has no checksum (unlike `Base58Check`).",
    "principle": "Interprets the full byte array $B = (b_0, \\dots, b_{n-1})$ as a big-endian unsigned integer:\n\n$$N = \\sum_{i=0}^{n-1} b_i \\cdot 256^{n-1-i}$$\n\nRepeated division by `58` emits symbols from the selected 58-char alphabet, and each leading `0x00` byte is preserved as symbol index `0` (`1` in Bitcoin). Bitcoin, Flickr, and Ripple use distinct symbol orderings.",
    "usage": "Select `alphabet` (`bitcoin`, `flickr`, `ripple`, or `custom` with 58 unique characters in `dict`), and optionally enable `removeNonAlphabet` on decode. For double-SHA-256 checksummed addresses/WIF keys, use `base58check`.",
    "aka": [
      "Base58",
      "base 58",
      "b58",
      "Bitcoin Base58",
      "Flickr Base58",
      "Ripple Base58",
      "base58 encoding",
      "base58 decoding",
      "radix58",
      "big-endian base58",
      "no-checksum base58"
    ]
  },
  "base62": {
    "principle": "Treats the byte sequence as a big-endian unsigned integer $N$ and repeatedly takes remainders modulo `62`, preserving leading `0x00` bytes as alphabet index `0` (`0`) for lossless round-trips. Its theoretical size ratio is:\n\n$$\\frac{\\log 256}{\\log 62} = \\frac{8}{\\log_2 62} \\approx 1.343$$\n\n**Alphabet-order caveat**: Base62 has no single RFC; default here is `0-9A-Za-z`, whereas some tools order digits/lowercase/uppercase differently (`0-9a-zA-Z` or `A-Za-z0-9`). Use `dict` to match external vectors."
  },
  "base64": {
    "what": "**Base64** (**RFC 4648**, `2006`, tracing back to PEM RFC 1421 and MIME RFC 2045): encodes every 3 binary bytes into 4 printable ASCII characters (`A-Za-z0-9+/`) for email, Data URLs, PEM, and JWT — encoding, not encryption.",
    "principle": "Splits input bytes into `3`-byte (`24`-bit) blocks and maps four `6`-bit values (`0`–`63`) through a 64-symbol table (exact expansion ratio $4/3 \\approx 1.333$). Trailing `1`- or `2`-byte remainders are zero-bit padded and terminated with `==` or `=` (RFC 4648 §4).\n\nThe **URL-safe** variant (RFC 4648 §5) replaces `+`/`/` with `-`/`_`, and protocols like JWT often omit `=` padding.",
    "usage": "Defaults to RFC 4648 standard alphabet with `=` padding. Toggle `urlsafe` (`+/`→`-_`), disable `padding` for JWTs, use `strictMode` or `removeNonAlphabet` on decode, customize `dict`, or enable `showOffsets` to inspect all 3 byte-alignment static substrings.",
    "aka": [
      "Base64",
      "base 64",
      "b64",
      "RFC 4648 Base64",
      "standard base64",
      "Base64 URL-safe",
      "Base64 padding",
      "MIME Base64",
      "PEM encoding",
      "base64 encode",
      "base64 decode",
      "radix64"
    ]
  },
  "base65536": {
    "what": "**Base65536** (**Sam Hughes / qntm**, `2015`, v2 spec): packs `2` binary bytes into `1` safe Unicode code point ($2^{16} = 65536$), originally designed for code-point-limited text channels.",
    "principle": "Each 16-bit byte pair $v \\in [0, 65535]$ maps to a vetted Unicode code point (spanning `U+3400`–`U+285FF`, avoiding whitespace, control, and combining marks). An odd trailing byte maps to a dedicated 256-code-point tail block (`U+1500`–`U+15FF`).\n\nThis codec implements the **v2** alphabet (incompatible with legacy v1). Each code point takes `3`–`4` bytes in UTF-8, and supplementary-plane characters (`> U+FFFF`) must not be split across UTF-16 surrogate halves."
  },
  "base85": {
    "what": "**Base85 / Ascii85**: originated with **Paul E. Rutter's** `btoa` (`1984`) and popularized by **Adobe PostScript/PDF**, packing every `4` bytes into `5` printable characters (`25%` overhead), alongside **ZeroMQ Z85** (Pieter Hintjens, `2013`) and **RFC 1924** (`1996`).",
    "usage": "Parameters: `alphabet` selects `Standard` (Adobe Ascii85 `!`–`u`), `Z85` (ZeroMQ), or `IPv6` (RFC 1924); `customAlphabet` overrides with any 85 unique characters; `includeDelimiter` / `compat` toggle `<~ ~>` delimiters; `allZeroGroupChar` configures the all-zero 4-byte shortcut (default `z`); `removeNonAlphabet` strips non-alphabet characters on decode."
  },
  "base91": {
    "what": "**basE91**: a high-density binary-to-text encoding designed by **Joachim Henke** in `2005` using `91` printable ASCII characters, averaging `~22.9%` overhead (denser than Base64's `33.3%` and Base85's `25%`).",
    "principle": "Because $91^2 = 8281 > 2^{13} = 8192$, basE91 consumes a dynamic `13`- or `14`-bit window: if the low 13 bits satisfy $v > 88$, `13` bits are consumed; otherwise $v + 8192 \\le 8280 < 91^2$, so `14` bits are consumed. Each step emits two base-91 digits ($v \\bmod 91$ then $\\lfloor v / 91 \\rfloor$), giving an expansion ratio between $\\frac{16}{14} \\approx 1.143$ and $\\frac{16}{13} \\approx 1.231$ (`~22.9%` average overhead). The default alphabet omits `-`, `\\`, and `'`.",
    "aka": [
      "base 91",
      "basE91",
      "Base91",
      "basE91 encoding",
      "b91",
      "base91 encode",
      "base91 decode",
      "high-density encoding",
      "Joachim Henke base91",
      "radix91",
      "variable 13-14 bit encoding",
      "base ninety-one"
    ]
  },
  "base92": {
    "what": "**Base92**: a high-density binary-to-text encoding introduced by **Nathan Thelen** in `2010`, using `91` printable ASCII characters for 13-bit blocks and `~` exclusively for the empty string.",
    "principle": "Concatenates bytes into a bitstream and cuts `13`-bit chunks ($0..8191 < 91^2 = 8281$), encoding each full chunk as two base-91 characters ($\\lfloor v/91 \\rfloor$ then $v \\bmod 91$, expansion $16/13 \\approx 1.231$).\n\nTrailing partial chunks follow two rules:\n- `1`–`6` trailing bits: right-padded with zeros to `6` bits and emitted as `1` character;\n- `7`–`12` trailing bits: right-padded with zeros to `13` bits and emitted as `2` characters (e.g., 8-bit `A` encodes to 2-char `8q`).\n\nEmpty input is represented by `~`.",
    "aka": [
      "base 92",
      "b92",
      "radix92",
      "base ninety-two",
      "Base92 encoding",
      "Base92 decoding",
      "Nathan Thelen base92",
      "13-bit base91 encoding",
      "tilde empty base92",
      "high-density printable encoding",
      "b92 codec"
    ]
  },
  "baudot": {
    "principle": "With only `5` bits ($2^5 = 32$ states), Baudot switches between **Letters (`LTRS`)** and **Figures (`FIGS`)** planes; in **ITA2** (refined by Donald Murray in `1901` and standardized by CCITT in `1932`), switching uses `LTRS = 11111` and `FIGS = 11011`.\n\n**Scope & bit-order note**: this codec implements MSB-first `ita2` and `ita1` tables; historical telegraphy also includes French/UK Baudot, US-TTY, Russian MTK-2, and LSB-first wire orderings."
  },
  "bazeries": {
    "principle": "A single positive integer key $N$ (e.g., `81257`, no zeros) drives both transposition and dual-square letter substitution (**note: it substitutes letters across two squares rather than emitting numeric coordinates**):\n\n1. **Build two 5×5 squares** (25 letters, `I`/`J` merged): standard square $S_1$ is filled **vertically by columns** (`A B C D E` in col 1, `F G H I K` in col 2, …); keyed square $S_2$ spells out $N$ in English words here (`81257` → `EIGHTY ONE THOUSAND TWO HUNDRED FIFTY SEVEN`, whereas Bazeries's 1901 French original spells numbers in French such as `23` → `VINGT-TROIS`), deduplicates its letters, appends the remaining alphabet, and fills **horizontally by rows**.\n2. **Group reversal + same-cell lookup**: split plaintext into groups whose lengths cycle through the digits of $N$, reverse each group, locate each letter at $(r, c)$ in $S_1$, and output $E(p) = S_2[r, c]$.\n\nDecryption maps $S_2 \\to S_1$ and reverses each digit group.",
    "tips": [
      "Bazeries pairs digit-group reversal with dual 5×5 square letter-to-letter substitution — it does not output numeric Polybius coordinates.",
      "**Language divergence**: this implementation spells $N$ in English, whereas Bazeries's 1901 French original uses French words (`VINGT-TROIS`), yielding a different $S_2$ square for the same numeric key."
    ]
  },
  "bcd": {
    "what": "**BCD (Binary-Coded Decimal)**: decimal digit encoding dating back to `1950s` IBM mainframes and still used in RTCs and financial hardware, encoding each decimal digit as `4` bits across standard 8421 and 6 alternative schemes (`Excess-3`, `7421`, `2421`, `84-2-1`, etc.).",
    "principle": "Standard **8421 BCD** encodes each decimal digit $d \\in [0, 9]$ as a 4-bit nibble (`0000`–`1001`), avoiding binary rounding issues on decimal quantities. **Packed BCD** stores two digits per byte, with unused nibbles `0xA`–`0xF` reserved for signs in mainframe/IBM formats (`C`/`F` positive/unsigned, `D` negative).\n\nSwitching to `mode=cc` supports 7 schemes: `8 4 2 1`, `7 4 2 1`, `4 2 2 1`, `2 4 2 1` (Aiken), `8 4 -2 -1`, `Excess-3` (self-complementing $+3$), and `IBM 8 4 2 1`.",
    "usage": "Default `legacy` mode maps decimal digits to/from compact BCD hex; enable `compat` for space-separated 4-bit binary nibbles (`1234` → `0001 0010 0011 0100`). Set `mode=cc` to configure `scheme`, `packed`, `signed`, and `ioFormat` (`Nibbles`/`Bytes`/`Raw`)."
  },
  "beaufortVariant": {
    "aka": [
      "variant beaufort",
      "beaufort variant cipher",
      "german variant beaufort",
      "variante de beaufort",
      "variante allemande de beaufort",
      "plaintext minus key cipher",
      "non-reciprocal beaufort",
      "beaufort third form",
      "variant beaufort cipher",
      "inverse vigenere cipher",
      "polyalphabetic subtraction cipher",
      "beaufort german variant"
    ]
  },
  "bellaso": {
    "tips": [
      "Unlike Vigenère, this Bellaso reconstruction advances `keyword` per **word** rather than per letter, so every individual word preserves monoalphabetic letter patterns (e.g., isomorphic words like `ABCBA` retain matching repeat positions).",
      "**Historical variant disclosure**: Bellaso's 1553 treatise (*La cifra del Sig. Giovan Battista Bellaso*) described reciprocal table systems including 11-table per-letter forms; this tool implements the dual-key (`genkey` + per-word `keyword`) reciprocal half-swap reconstruction.",
      "If your plaintext contains `J`, `K`, `U`, `W`, `Y`, or `Z`, switch `alphabet` from `20` (classical Italian) to `26`."
    ]
  },
  "bifid": {
    "tips": [
      "**Important boundary**: at `period=1`, each letter's `(row, col)` immediately re-pairs with itself, reducing Bifid to the **identity map (ciphertext equals plaintext, no encryption)** — not numeric Polybius; use `period >= 2` for real diffusion.",
      "`I` and `J` share one cell and must be disambiguated from context; this codec uses standard Row-Column order (not Column-Row).",
      "Because fractionation splits each letter across two output positions, Bifid resists simple monoalphabetic frequency analysis."
    ]
  },
  "bin2img": {
    "what": "**Binary to Image (`0/1` Bits → PNG)**: renders a `0`/`1` bit stream into a black-and-white pixel matrix PNG at a chosen row width to expose hidden text, QR matrices, or pixel art (one-way `bits -> image` only).",
    "tips": [
      "Factor the total bit count to find candidate widths (especially QR dimensions like `21`, `25`, `29`, `33`) when the graphic looks skewed.",
      "If the output looks inverted, toggle `invert` (`0=black, 1=white`).",
      "**Scope disclosure**: this tool only renders `0`/`1` bitstrings into a PNG; it does not perform reverse image-to-binary luma thresholding ($Y = 0.2989R + 0.5870G + 0.1140B$)."
    ],
    "aka": [
      "bits to image",
      "binary image",
      "bin2img",
      "binary to image",
      "bitstream to PNG",
      "01 to image",
      "binary pixel matrix",
      "monochrome bitmap render",
      "bit matrix PNG",
      "binary pixel art",
      "data visualization bitmap"
    ]
  },
  "binaryComplement": {
    "what": "**Sign-Magnitude / Ones' / Two's Complement**: computes the signed binary representations of a decimal integer across adaptive 8/16/32-bit widths (two's complement was popularized by **John von Neumann's** `1945` EDVAC report).",
    "principle": "For width $n \\in \\{8, 16, 32\\}$:\n- **Sign-magnitude**: sign bit (`0` positive, `1` negative) + unsigned magnitude;\n- **Ones' complement**: invert magnitude bits for negatives;\n- **Two's complement**: ones' complement $+ 1$ for negatives, unifying hardware addition with exact value\n\n$$V = -b_{n-1} 2^{n-1} + \\sum_{i=0}^{n-2} b_i 2^i$$\n\n**Scope disclosure**: this tool converts decimal integers into signed binary codes — it is **not** a generic bitstream bitwise NOT / bit-flip tool (for bytewise bit-flip, use `asciiRadix` with `invert=true` or `xor` with `0xFF`)."
  },
  "bitReverse": {
    "what": "**Bit Reversal**: mirror-reverses bits within each chosen block width (8-bit byte, 16-bit word, 32-bit dword, or the entire bitstream), mapping bit $i \\leftrightarrow W - 1 - i$; strictly self-inverse.",
    "principle": "Within each $W$-bit block (`byte`: $W=8$, `word16`: $W=16$, `dword32`: $W=32$, `whole`: full stream), bit $i$ swaps with bit $W - 1 - i$. Text is encoded as UTF-8 bytes, bit-reversed, and output as Hex; decoding applies the identical self-inverse reversal.",
    "usage": "Parameter `period` selects reversal granularity: `byte` (default, 8-bit), `word16`, `dword32`, or `whole` (entire bitstream). `encode` converts text → Hex; `decode` converts Hex → text."
  },
  "bitRotate": {
    "principle": "For each 8-bit byte $b \\in [0, 255]$, circular left rotation by $n \\in [1, 7]$ bits is\n\n$$\\mathrm{ROL}_8(b, n) = \\bigl((b \\ll n) \\mid (b \\gg (8 - n))\\bigr) \\bmod 256$$\n\nwith $\\mathrm{ROR}_8(b, n) = \\mathrm{ROL}_8(b, 8 - n)$ lossless and reversible; enabling `carryThrough` chains shifted-out bits across byte boundaries. Non-circular `shiftLeft` and `shiftRight` (`logical` or `arithmetic` sign-extending) are also available (**lossy**, not reversible).\n\n**Granularity note**: operations act on 8-bit bytes (or the whole stream via `carryThrough`), not arbitrary non-byte-aligned $B$-bit blocks.",
    "usage": "Parameters: `opMode` (`rotate` default, `shiftLeft`, `shiftRight`), `dir` (`left`/`right` for `rotate`), `bits` (`1`–`7`), `carryThrough` (carry bits across bytes), and `shiftType` (`logical`/`arithmetic` for right shift). `encode` outputs Hex; `decode` reverses rotation."
  },
  "blub": {
    "what": "**Blub!**: a fish-themed esoteric programming language created by **Frank Buss** in `2003` (an Ook!-style twin of **Urban Müller's** `1993` Brainfuck), pairing `Blub.`, `Blub?`, and `Blub!` to represent Brainfuck's 8 commands.",
    "tips": [
      "A screen full of `Blub.` `Blub?` `Blub!` pairs identifies Blub! (token count is always even).",
      "**Parser note**: this codec expects explicit `Blub.` / `Blub?` / `Blub!` tokens; if a puzzle strips `Blub` leaving only `. ? !`, restore the `Blub` prefix before decoding."
    ]
  },
  "bookCipher": {
    "what": "**Book Cipher**: tracing back to **Aeneas Tacticus** (4th c. BCE) and popularized by the `1885` **Beale Ciphers** (keyed on the 1776 U.S. Declaration of Independence), replacing each plaintext word with its position in a shared reference text.",
    "tips": [
      "A long passage paired with small integers (or `line.word` pairs) in a puzzle strongly suggests a book cipher — the passage itself is usually the shared key text.",
      "Under `next`, repeated words yield increasing indices; identical repeated numbers indicate `first`.",
      "**Scope disclosure**: this tool implements 1-coordinate (`word`) and 2-coordinate (`line-word`) whole-word lookups; it does not directly handle 3/4-tuple `(page, line, word, letter)` layouts or Beale's first-letter-of-word variant."
    ]
  },
  "brainfuck": {
    "what": "**Brainfuck**: a minimalist Turing-complete esoteric programming language created by **Urban Müller** in `1993` (designed to achieve the smallest Amiga compiler at ~`240` bytes) with only `8` single-character commands.",
    "principle": "Operates like a Turing machine on a `30000`-cell tape of wrapping 8-bit unsigned bytes (`0`–`255`) using 8 commands:\n\n- `>` / `<`: move pointer right / left;\n- `+` / `-`: increment / decrement current cell;\n- `.` / `,`: output / input current cell byte;\n- `[` / `]`: jump past matching `]` if cell is `0` / jump back to matching `[` if non-zero.\n\nAll other characters are ignored as comments."
  },
  "bwt": {
    "what": "**Burrows–Wheeler Transform (BWT)**: a reversible block-sorting transform published by **Michael Burrows** and **David Wheeler** in `1994` (DEC SRC Research Report 124), forming the preprocessing core of `bzip2` (reversible, not encryption).",
    "principle": "Forms all $n$ cyclic rotations of the input string, sorts them lexicographically, emits the **last column** $L$, and records the 0-based row index `primary` of the original string. Clustering identical contexts (e.g., `banana` → `nnbaaa`) boosts downstream MTF + RLE compression; inversion recovers the original string in $n$ steps via **LF-mapping**.\n\n**Sentinel ordering disclosure**: with `eofSentinel=true`, the appended `$` sorts strictly below every character as a virtual EOF marker (making `primary` implicit), unlike implementations that sort `$` at ASCII code `36`."
  },
  "byteSwap": {
    "what": "**Byte Swap (Big-Endian ↔ Little-Endian)**: reverses byte order inside 2/4/8-byte (or custom-width) words; the term *endianness* was coined by **Danny Cohen** in `1980` (IEN 137, referencing Jonathan Swift's *Gulliver's Travels*).",
    "principle": "For an $n$-byte integer $N = \\sum_{i=0}^{n-1} b_i \\cdot 256^i$, big-endian stores $b_{n-1}, \\dots, b_0$ (MSB first) while little-endian stores $b_0, \\dots, b_{n-1}$ (LSB first). Byte swapping reverses byte positions within each word ($0 \\leftrightarrow w-1$) while leaving the 8 bits inside each byte untouched (see `bitReverse` for bit reversal).",
    "usage": "Parameters: `mode` (`text` default, `hex`, or `raw`), `group` (`2`/`4`/`8` bytes, overridden when `wordLength > 0`), and `padIncomplete` (zero-pad short trailing word). Strictly self-inverse for matching word widths."
  },
  "caesar": {
    "usage": "Parameters: `shift` (default `3`; `shift=1` is the historical Augustus cipher / `ROT1`, `shift=13` is self-inverse `ROT13`); `mode` selects `standard`, `progInc` (progressive increasing), or `progDec` (progressive decreasing) with `step` and `advanceOn` (`all`/`alpha`); `charset` switches between `alpha` (26 letters) and `ascii`."
  },
  "cardanGrille": {
    "principle": "The mask is an arbitrary-length string of `X` (solid) and `_` (hole):\n\n- **`fill` mode**: plaintext fills holes sequentially (padded with `padChar`, default `X`, if shorter than the hole count); solid cells receive seeded random uppercase letters or a cycled `filler`.\n- **`hide` mode (Cardinal Richelieu form)**: plaintext fills holes while `coverText` fills solid cells in order, yielding natural-looking cover prose.\n\nDecryption overlays the mask onto equal-length ciphertext and extracts only hole positions.",
    "tips": [
      "Ciphertext length must equal mask length for exact cell-by-cell alignment.",
      "In `hide` mode, plausible cover text mimics ordinary correspondence (historically associated with Cardinal Richelieu).",
      "Unlike Fleissner's 4-rotation turning grille (`turningGrille`), a Cardan grille never rotates."
    ]
  },
  "chineseNum": {
    "what": "**Chinese Numeral (Digit-by-Digit)**: one-to-one digit substitution between Arabic `0`–`9` and Chinese `零一二三四五六七八九` (`2024 ↔ 二零二四`) — **not** positional Chinese reading with multipliers (`十/百/千/万/亿`).",
    "principle": "Traditional Chinese numerals (attested since Shang oracle bones) use a decimal-multiplicative system combining `0`–`9` with power-of-10 multipliers (`十` 10, `百` 100, `千` 1000, `万` $10^4$, `亿` $10^8$, grouped by myriads of 4 digits) plus anti-fraud financial forms (`壹贰叁…`).\n\n**Scope disclosure**: this codec performs **digit-by-digit symbol substitution only** (`0`–`9` ↔ `零`–`九`, `-` ↔ `负`), so `21` encodes to `二一` rather than `二十一`; decoding accepts `零` only and rejects `〇`, positional multipliers, and financial numerals."
  },
  "chuckUnary": {
    "what": "**Chuck Norris Unary Code**: the all-zeros run-length encoding popularized by the `2012` **CodinGame** \"Chuck Norris\" puzzle, encoding an entire bitstream using only `0` and spaces.",
    "usage": "Parameter `width` defaults to `7`-bit ASCII (CodinGame original, `0`–`127`); switch to `8` (`0`–`255`) if 7-bit fails. Out-of-range characters or symbols other than `0` and whitespace raise explicit errors.",
    "tips": [
      "Fingerprint: only `0`s and spaces with an even number of groups (odd groups are strictly `0` for bit `1` or `00` for bit `0`).",
      "Total decoded bit count must be a multiple of `width`; if 7-bit fails, retry with 8-bit.",
      "Variants occasionally substitute another character for `0`; normalize that character back to `0` before decoding."
    ]
  },
  "collon": {
    "what": "**Collon Cipher**: attributed to early 20th-century French cryptography (**Émile Collon**), a `5×5` fractionating border-coordinate substitution encoding each letter via its row-start and column-bottom letters and grouping them in series of length $N$.",
    "tips": [
      "Strongest fingerprint: even-length ciphertext using at most `9` distinct letters overall (`5` left-column letters and `5` bottom-row letters sharing the bottom-left corner).",
      "Within every $2N$-character block, the first $N$ letters come strictly from the left column and the last $N$ from the bottom row, letting you deduce $N$.",
      "**Orientation disclosure**: while Collon can be defined with `8` combinations of (row-start/row-end × col-top/col-bottom × output order), this codec implements only the canonical default (`row-start` then `col-bottom`).",
      "Check which letter is omitted from the 5×5 grid (`J`, `W`, or `Q`) if decoding throws an out-of-grid error."
    ]
  },
  "colorInfo": {
    "what": "**Color Info**: based on **W3C CSS Color Module / X11** (`24`-bit sRGB `#RRGGBB` / `#RGB` shorthand and `147` CSS3/SVG named colors), converting any color input simultaneously into Hex, integer, 24-bit binary, HSL, HSV, CMYK, and nearest CSS name."
  },
  "columnar": {
    "principle": "Sorting the $m$ letters of the keyword stably left-to-right defines a column permutation $\\pi$. Plaintext fills an $m$-column grid row by row and is read column by column in order $\\pi$.\n\n**Implementation disclosure**: this codec performs **incomplete columnar transposition** without trailing `X` padding (e.g., `COLUMNS` with key `COL` produces `CUSLNOM`, not `CUSLNXOMX`), using fixed row-in / column-out order. Single-letter frequencies remain unchanged."
  },
  "countingRods": {
    "tips": [
      "Do not confuse Chinese counting rods with the Western Scout Stick cipher (sometimes called *code chinois* / Samurai code, which counts vowel/consonant strokes) — completely unrelated.",
      "Recognition: only `𝍠`–`𝍱` (`U+1D360`–`U+1D371`) and `〇` (`U+3007`); the leading digit's orientation reveals the parity of the digit count.",
      "Song-era texts show slight shape variants for 4/5/9; Unicode 5.0 standardizes the canonical forms. Reference: https://en.wikipedia.org/wiki/Counting_rods ."
    ]
  },
  "crc16": {
    "what": "**CRC-16/IBM-3740 (CCITT-FALSE)**: a 16-bit cyclic redundancy check parameter set grounded in **W. Wesley Peterson's** `1961` error-detection theory — not a cryptographic hash.",
    "principle": "CRC treats the input bitstring as a polynomial over $\\mathrm{GF}(2)$ and takes the remainder modulo the degree-16 generator:\n\n$$G(x) = x^{16} + x^{12} + x^5 + 1 \\quad (\\texttt{0x1021})$$\n\n```text\npoly=0x1021\ninit=0xffff\nrefin=false\nrefout=false\nxorout=0x0000\n```\n\n**Variant scope**: this op fixes `CRC-16/IBM-3740 (CCITT-FALSE)`; for `MODBUS`, `ARC (IBM)`, `XMODEM`, `KERMIT`, or `X-25`, switch to the corresponding CRC-16 slot."
  },
  "crc32": {
    "what": "**CRC-32/ISO-HDLC (IEEE 802.3)**: the 32-bit cyclic redundancy check (based on **W. Wesley Peterson**, `1961`) standardized across Ethernet, ZIP, PNG, and Gzip — for accidental error detection, not cryptographic integrity.",
    "principle": "CRC-32 performs modulo-2 polynomial division over $\\mathrm{GF}(2)$ using the degree-32 generator (normal `0x04C11DB7`, reflected `0xEDB88320`):\n\n$$G(x) = x^{32} + x^{26} + x^{23} + x^{22} + x^{16} + x^{12} + x^{11} + x^{10} + x^8 + x^7 + x^5 + x^4 + x^2 + x + 1$$\n\n```text\npoly=0x04c11db7\ninit=0xffffffff\nrefin=true\nrefout=true\nxorout=0xffffffff\n```"
  },
  "deadfish": {
    "what": "**Deadfish** is a minimalist, non-Turing-complete esoteric programming language created by **Jonathan Todd Skinner**. It operates on a single accumulator initialized to `0` using four commands—`i` (increment), `d` (decrement), `s` (square), and `o` (output)—resetting the accumulator to `0` whenever it reaches `-1` or `256`.",
    "principle": "The interpreter tracks one integer accumulator $x$ (starting at `0`) and ignores unrecognized characters:\n- `i`: $x \\leftarrow x + 1$\n- `d`: $x \\leftarrow x - 1$\n- `s`: $x \\leftarrow x^2$\n- `o`: emit $x$\n\nAfter every instruction (including `s`, so $16^2 = 256 \\to 0$), if $x = -1$ or $x = 256$, $x$ resets to `0`. Supports four command dialects (`idso`, `xkcd` = `x/d/k/c`, `numbered` = `1/2/3/4`, `helper` = `+/-/²/=`) and bidirectional `encode`/`decode`.",
    "usage": "Bidirectional `decode` (execute program) / `encode` (generate Deadfish code from text). Parameters:\n- `variant`: `idso` (default), `xkcd`, `numbered`, or `helper`;\n- `output`: `numbers` (values + ASCII preview, default), `ascii` (characters), or `a1z26` (`1..26` letters).",
    "examples": [
      {
        "in": "iiisdo",
        "param": "decode, variant=idso, output=numbers",
        "out": "8\n(chars: ·)",
        "desc": "0 -> +3=3 -> 3^2=9 -> -1=8 -> output 8",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "idso",
            "output": "numbers"
          },
          "match": "exact"
        }
      },
      {
        "in": "iiiiiiiiisdddddddddoiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiio",
        "param": "decode, variant=idso, output=ascii",
        "out": "Hi",
        "desc": "9^2 - 9 = 72 ('H'), then +33 = 105 ('i') -> ASCII Hi",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "idso",
            "output": "ascii"
          },
          "match": "exact"
        }
      },
      {
        "in": "HI",
        "param": "encode, variant=idso, output=ascii",
        "out": "iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiioio",
        "desc": "Encode ASCII text HI into standard idso commands",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "idso",
            "output": "ascii"
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Long streams of only `i/d/s/o` (or `x/d/k/c`) strongly signal Deadfish; if numeric output falls in `65..122`, switch `output` to `ascii`.",
      "Reset triggers strictly at `-1` and `256`—NOT modulo 256 (for example, $17^2 = 289$ stays `289`, whereas $16^2 = 256$ resets to `0`).",
      "Deadfish has no loops, branches, or memory array (non-Turing-complete); execution is bounded at `1,000,000` steps."
    ],
    "aka": [
      "Deadfish",
      "Deadfish language",
      "Deadfish esolang",
      "Deadfish accumulator",
      "idso language",
      "idso cipher",
      "xkcd Deadfish",
      "Deadfish interpreter",
      "Jonathan Todd Skinner Deadfish",
      "four-command esolang"
    ]
  },
  "decabit": {
    "what": "**Decabit** is a 10-pulse constant-weight ripple-control (*Rundsteuerung*) telemetry code created by **Zellweger AG** (Uster, Switzerland, `1960s–1970s`) for switching street lights and electricity tariffs over AC power lines, widely repurposed in puzzles as a `+/-` encoding for ASCII `0–126`.",
    "principle": "Each codeword consists of 10 pulses (`+` or `-`). Choosing balanced 5-of-10 patterns yields $\\binom{10}{5} = 252$ combinations, providing `126` noise-resistant balanced codewords for values `0–125` (plus `++++++++++` for `126`).\n\n`encode` maps each character with code point `0–126` to its 10-symbol `+/-` group (ignoring code `127` and above); `decode` extracts `+`/`-` symbols in 10-character chunks and looks up either ASCII characters or decimal numbers.",
    "usage": "Bidirectional `encode`/`decode`. Parameter `asNumber` (boolean, default `false`, **decode-only**):\n- `encode`: always emits space-separated 10-char `+/-` pulse words for ASCII `0–126`;\n- `decode` (`asNumber=false`): decodes pulses to ASCII characters;\n- `decode` (`asNumber=true`): decodes pulses to space-separated decimal integers `0–126`.",
    "examples": [
      {
        "in": "HI",
        "param": "encode",
        "out": "--+-+-+++- +----++++-",
        "desc": "Encode HI (ASCII 72, 73) to 10-pulse Decabit groups",
        "run": {
          "dir": "encode",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "--+-+-+++- +----++++-",
        "param": "decode, asNumber=false",
        "out": "HI",
        "desc": "Decode Decabit pulses back to ASCII text",
        "run": {
          "dir": "decode",
          "params": {
            "asNumber": false
          },
          "match": "exact"
        }
      },
      {
        "in": "--+-+-+++- +----++++-",
        "param": "decode, asNumber=true",
        "out": "72 73 ",
        "desc": "Decode Decabit pulses as numeric code points (72, 73)",
        "run": {
          "dir": "decode",
          "params": {
            "asNumber": true
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Fingerprint: ciphertext consists solely of `+` and `-`, total symbol count is a multiple of `10`, and almost every 10-char block has exactly five `+` and five `-` (only `126` uses `++++++++++`).",
      "Covers code points `0..126` (ASCII `127` DEL and non-ASCII characters are skipped); if a puzzle writes Decabit using `1`/`0`, map `1 -> +` and `0 -> -` before decoding."
    ],
    "aka": [
      "Decabit",
      "Decabit pulse code",
      "Zellweger Decabit",
      "10-bit pulse code",
      "ripple control code",
      "Rundsteuerung code",
      "5-of-10 constant-weight code",
      "+/- pulse encoding",
      "Zellweger telemetry code",
      "10-pulse powerline code"
    ]
  },
  "deflateRawCodec": {
    "what": "**Raw Deflate (RFC 1951)**: the headerless lossless compression bitstream created by **Phil Katz** for PKZIP 2.0 (`1993`) and specified by **L. Peter Deutsch** in **RFC 1951** (`1996`), combining LZ77 (`1977`) back-references with Huffman coding (`1952`) without zlib (RFC 1950) or gzip (RFC 1952) wrappers.",
    "usage": "Bidirectional `encode` (compress) / `decode` (inflate). Parameters:\n- `inputEnc`: `utf8`, `hex`, or `base64`;\n- `compressionType` (encode): `Dynamic Huffman Coding` (default), `Fixed Huffman Coding`, or `None (Store)`;\n- `toFile`: when `true`, emit output as a downloadable file.",
    "examples": [
      {
        "in": "cb48cdc9c957c8409000",
        "param": "decode, inputEnc=hex",
        "out": "hello hello hello",
        "desc": "Inflate a hex-encoded raw DEFLATE bitstream",
        "run": {
          "dir": "decode",
          "params": {
            "inputEnc": "hex"
          },
          "match": "exact"
        }
      },
      {
        "in": "hello hello hello",
        "param": "encode, inputEnc=utf8, Dynamic Huffman",
        "out": "y0jNyclXyECQAA==",
        "desc": "Compress UTF-8 text into Base64 raw DEFLATE",
        "run": {
          "dir": "encode",
          "params": {
            "inputEnc": "utf8",
            "compressionType": "Dynamic Huffman Coding"
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Raw DEFLATE carries **no magic header or checksum trailer**—unlike zlib (`78 9C` + Adler-32, RFC 1950) and gzip (`1F 8B` + CRC-32, RFC 1952). Commonly found inside ZIP member payloads and WebSocket `permessage-deflate`.",
      "If your hex stream starts with `78 01 / 78 9C / 78 DA`, use **Zlib**; if it starts with `1F 8B`, use **Gzip**."
    ],
    "aka": [
      "Raw Deflate",
      "Deflate Raw",
      "RFC 1951",
      "raw inflate",
      "headerless deflate",
      "LZ77 Huffman compression",
      "ZIP deflate payload",
      "deflate bitstream",
      "PKZIP deflate",
      "permessage-deflate"
    ]
  },
  "doubleTrans": {
    "what": "**Double Columnar Transposition**: applies two incomplete columnar transpositions in sequence using independent keywords (`key1`, `key2`). Widely deployed in WWI (German **ÜBCHI**), WWII (British **SOE** / US **OSS**), and the Cold War Soviet **VIC** cipher, it resists simple single-pass anagramming far better than single columnar transposition.",
    "examples": [
      {
        "in": "ATTACKATDAWN",
        "param": "encode, key1=ZEBRA, key2=STRIPE",
        "out": "AWTATKTDCNAA",
        "desc": "Two-pass columnar transposition with ZEBRA then STRIPE",
        "run": {
          "dir": "encode",
          "params": {
            "key1": "ZEBRA",
            "key2": "STRIPE"
          },
          "match": "exact"
        }
      },
      {
        "in": "AWTATKTDCNAA",
        "param": "decode, key1=ZEBRA, key2=STRIPE",
        "out": "ATTACKATDAWN",
        "desc": "Decrypt in reverse key order (STRIPE then ZEBRA)",
        "run": {
          "dir": "decode",
          "params": {
            "key1": "ZEBRA",
            "key2": "STRIPE"
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Letter frequencies and Index of Coincidence match the plaintext identically—a signature of pure transposition; coprime key lengths break up periodic column patterns.",
      "**Implementation details**: repeated key letters are **kept** and ranked stably left-to-right (e.g., `BATTLE` uses `6` columns). `encode` strips non-letters, whereas **`decode` does NOT strip spaces** (remove spaces from ciphertext before decoding to avoid shifted column lengths). Performs columnar-then-columnar only (no row-transposition mode)."
    ],
    "aka": [
      "Double Transposition",
      "Double Columnar Transposition",
      "two-pass columnar cipher",
      "UBCHI cipher",
      "SOE double transposition",
      "OSS transposition cipher",
      "double key transposition",
      "incomplete double columnar",
      "classical double transposition",
      "VIC transposition layer"
    ]
  },
  "dtmf": {
    "what": "**DTMF Frequency Lookup (Dual-Tone Multi-Frequency)**: telephony touch-tone signaling invented at Bell Laboratories, launched by AT&T on November 18, `1963`, and standardized in **ITU-T Q.23**. This op is a **one-way key-to-frequency lookup**: given keypad symbols (`0–9`, `*`, `#`, `A–D`), it outputs each key's low+high tone pair.",
    "principle": "DTMF arranges 16 keys in a $4 \\times 4$ grid pairing one low-group frequency $f_L \\in \\{697, 770, 852, 941\\}\\,\\text{Hz}$ with one high-group frequency $f_H \\in \\{1209, 1336, 1477, 1633\\}\\,\\text{Hz}$ (column 4 `A–D` originated in military Autovon priority signaling):\n\n```text\n           1209 Hz   1336 Hz   1477 Hz   1633 Hz\n697 Hz  |    1         2         3         A\n770 Hz  |    4         5         6         B\n852 Hz  |    7         8         9         C\n941 Hz  |    *         0         #         D\n```\n\nNon-harmonic spacing (~21/19 ratio) minimizes false triggers from human speech. This op scans valid keypad characters and emits `key → f_L Hz + f_H Hz` per line.",
    "usage": "No parameters; one-way `run` (**keypad keys -> frequency pairs**). Enter any string containing `0–9`, `*`, `#`, `A–D` (case-insensitive; other characters are ignored).\n\n```text\nInput: 123*#\nOutput:\n1 → 697 Hz + 1209 Hz\n2 → 697 Hz + 1336 Hz\n3 → 697 Hz + 1477 Hz\n* → 941 Hz + 1209 Hz\n# → 941 Hz + 1477 Hz\n```",
    "examples": [
      {
        "in": "123*#",
        "param": "run",
        "out": "1 → 697 Hz + 1209 Hz\n2 → 697 Hz + 1336 Hz\n3 → 697 Hz + 1477 Hz\n* → 941 Hz + 1209 Hz\n# → 941 Hz + 1477 Hz",
        "desc": "Look up DTMF tone frequency pairs for keys 123*#",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "1A*#",
        "param": "run",
        "out": "1 → 697 Hz + 1209 Hz\nA → 697 Hz + 1633 Hz\n* → 941 Hz + 1209 Hz\n# → 941 Hz + 1477 Hz",
        "desc": "Include extended 4th-column key A (1633 Hz)",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "**Direction & scope note**: this op performs **keypad key -> frequency pair** lookup only—it does NOT parse frequency-pair text like `697+1209` back into keys or process WAV files. For DTMF WAV synthesis and audio decoding, use the **`dtmfWav`** op.",
      "In audio CTF challenges, inspect the spectrogram for two simultaneous horizontal bands per beep and match them against the 4x4 matrix above."
    ],
    "aka": [
      "DTMF",
      "Dual-Tone Multi-Frequency",
      "Touch-Tone",
      "ITU-T Q.23",
      "DTMF frequency table",
      "phone dial tones",
      "telephone keypad tones",
      "dual-tone frequencies",
      "Autovon A B C D tones",
      "keypad tone lookup"
    ]
  },
  "ean13": {
    "what": "**EAN-13 Check Digit (GS1 GTIN-13 / ISBN-13, ISO/IEC 15420)**: adopted in `1976–1977` as a 13-digit international superset of George Laurer's `1973` 12-digit UPC-A barcode, using the exact alternating 1/3-weight Mod-10 check digit also adopted by **ISBN-13** (ISO 2108:2005). Computes the 13th check digit or validates a 13-digit code.",
    "usage": "No parameters; bidirectional `encode`/`decode` (non-digits such as hyphens are stripped automatically):\n- `encode`: enter the first `12` digits to compute **only the single 13th check digit** (e.g., `978030640615` -> `7`);\n- `decode`: enter all `13` digits to verify the check digit and report the expected digit if invalid.",
    "examples": [
      {
        "in": "978030640615",
        "param": "encode",
        "out": "7",
        "desc": "Classic ISBN-13/EAN-13 check digit calculation (full code 9780306406157)",
        "run": {
          "dir": "encode",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "9780306406157",
        "param": "decode",
        "out": "合法（EAN-13 模 10 校验通过）",
        "desc": "Validate a complete 13-digit EAN-13 / ISBN-13 code",
        "run": {
          "dir": "decode",
          "params": {},
          "match": "exact"
        }
      },
      {
        "in": "690123456789",
        "param": "encode",
        "out": "2",
        "desc": "Weighted sum 128 -> Mod-10 check digit is 2",
        "run": {
          "dir": "encode",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "**Scope note**: this op performs **Mod-10 check-digit calculation and verification only**—it does not encode or decode 95-module optical 1D bar bitstrings (`L/G/R` left-side parity patterns); use a dedicated 1D barcode generator for optical bars.",
      "The 1/3-weight Mod-10 check detects all single-digit errors and every adjacent transposition except pairs differing by `5` (since $(1-3)\\cdot 5 \\equiv 0 \\pmod{10}$)."
    ],
    "aka": [
      "EAN-13",
      "EAN13",
      "GTIN-13",
      "GS1 GTIN-13",
      "ISBN-13 check digit",
      "European Article Number",
      "EAN-13 validator",
      "Mod-10 barcode check",
      "ISO/IEC 15420",
      "13-digit barcode checksum"
    ]
  },
  "ebcdic": {
    "what": "**EBCDIC (Extended Binary Coded Decimal Interchange Code)**: an 8-bit character encoding introduced by **IBM** in `1963`–`1964` for **System/360** mainframes (evolving from 6-bit punched-card BCDIC) and still encountered on z/OS, AS/400, and legacy financial systems.",
    "usage": "Parameters: `codepage` supports built-in `cp1047` (default, includes `[]{}^~\\`) and `cp037`; `format` selects `hex`, `latin1`, or `auto`. Bidirectional `encode`/`decode`; unrepresentable characters raise an explicit error, and regional EBCDIC code pages beyond `cp037`/`cp1047` are not included."
  },
  "elias": {
    "what": "**Elias Gamma / Delta coding**: two universal prefix-free binary codes introduced by **Peter Elias** in `1975` (*IEEE Transactions on Information Theory*) for self-delimiting representation of arbitrary positive integers $x \\ge 1$."
  },
  "enigma": {
    "what": "**Enigma Machine (Wehrmacht Enigma I)**: the electromechanical rotor cipher patented by **Arthur Scherbius** in `1918` and used extensively by Germany in WWII (first broken by Poland's Marian Rejewski in `1932` and systematically exploited at Bletchley Park by Alan Turing's team); this op models the 3-rotor **Enigma I** (`I`–`V`, reflectors `B`/`C`).",
    "usage": "Parameters: `rotors` (left→right 3 rotors from `I`–`V`, default `I II III`), `reflector` (`B` or `C`), `ring` (Ringstellung, e.g. `AAA`), `position` (initial window `AAA`), and `plugboard` (Steckerbrett pairs e.g. `AB CD EF`). Reciprocal; non-letters pass through.\n\n**Model scope**: implements standard 3-rotor Wehrmacht **Enigma I** only (does not include 4-rotor Kriegsmarine M4, dual-notch rotors `VI`–`VIII`, `UKW-A`, or thin reflectors)."
  },
  "entropy": {
    "what": "**Shannon Entropy**: introduced by **Claude E. Shannon** in *A Mathematical Theory of Communication* (`1948`), measuring per-symbol information uncertainty in bits to distinguish plaintext, encodings, compression, and ciphertext."
  },
  "exifExtract": {
    "what": "**EXIF Extractor**: following **JEIDA / CIPA DC-008** (first issued as Exif 1.0 in `1995`), performs read-only parsing of TIFF-structured IFD metadata tags embedded inside JPEG `APP1` (`Exif\\0\\0`) segments.",
    "usage": "Pass a raw JPEG file or base64/hex bytes to dump readable EXIF IFD tags and GPS coordinates.\n\n**Scope note**: read-only JPEG `APP1` EXIF extraction only — it does not strip metadata or parse XMP/IPTC XML packets."
  },
  "filetime": {
    "what": "**Windows FILETIME**: the 64-bit 100-nanosecond timestamp introduced with **Windows NT** (`1993`) across NTFS `$MFT`, Registry hives, Event Logs, and Active Directory."
  },
  "foursquare": {
    "usage": "Enter two complete 25-letter key squares `key1` (top-right) and `key2` (bottom-left, each omitting `J`). Bidirectional `encode`/`decode`; odd-length plaintext is padded with `X`.\n\n**Scope note**: follows Delastelle's canonical 2-key design (top-left and bottom-right stay standard, and `key1`/`key2` must be full 25-letter strings rather than auto-expanded short keywords)."
  },
  "freqAnalysis": {
    "what": "**Frequency Analysis (n-gram)**: rooted in 9th-century scholar **Al-Kindi's** *Manuscript on Deciphering Cryptographic Messages*, tallying monogram, digram, and trigram frequencies with an ASCII bar chart.",
    "usage": "Enter ciphertext, select `mode` (`all`, `mono`, `di`, or `tri`), and set `top` (default `20`). Outputs counts, percentages, and an ASCII bar chart."
  },
  "gcd": {
    "what": "**GCD & LCM Calculator**: computes the greatest common divisor and least common multiple of multiple integers via **Euclid's algorithm** (*Elements*, Book VII, c. `300` BCE).",
    "principle": "Iteratively applies the Euclidean algorithm $\\gcd(a, b) = \\gcd(b, a \\bmod b)$ and derives LCM via $\\gcd(a, b) \\cdot \\operatorname{lcm}(a, b) = |a \\cdot b|$, folding left across all supplied integers."
  },
  "geoHash": {
    "what": "**Geohash**: a hierarchical spatial grid encoding invented and placed into the public domain by **Gustavo Niemeyer** in `2008`, packing latitude/longitude into a compact Base32 string.",
    "principle": "Bisects longitude `[-180, 180]` and latitude `[-90, 90]` recursively (`1` upper half, `0` lower half), interleaving **even bits = longitude, odd bits = latitude** (Z-order / Morton curve), then maps every `5` bits via `0123456789bcdefghjkmnpqrstuvwxyz` (omitting `a/i/l/o`).\n\nDecoding returns the cell center; note that points separated by a major meridian/equator boundary can be physically adjacent despite sharing no prefix."
  },
  "geoUtm": {
    "what": "**UTM (Universal Transverse Mercator)**: metric grid projection developed by the **U.S. Army Corps of Engineers** in the `1940s` and grounded in **WGS84** (`1984`), dividing `80°S`–`84°N` into `60` six-degree longitudinal zones (`50S 448709 4416831`).",
    "principle": "Uses the **WGS84** ellipsoid ($a = 6378137\\text{ m}$) and Transverse Mercator projection (central meridian scale factor $k_0 = 0.9996$, Snyder/USGS equations): `zone = floor((lon + 180) / 6) + 1` (`1`–`60`), latitude bands `C`–`X` skipping `I`/`O` (`8°` each, `X` spans `12°`).\n\nCentral meridian easting adds `500000 m` and southern-hemisphere northing adds `10000000 m` to prevent negatives; polar regions beyond `80°S`–`84°N` belong to UPS rather than UTM."
  },
  "goldbug": {
    "what": "**The Gold-Bug Cipher**: Captain Kidd's monoalphabetic symbol substitution from **Edgar Allan Poe's** `1843` short story *The Gold-Bug*.",
    "principle": "Defaults to the widely used 26-letter teaching table (`A5 B2 C- D† E8 F1 G3 H4 I6 J, K7 L0 M9 N* O‡ P. Q$ R( S) T; U? V¶ W] X¢ Y: Z[`), a strict 1-to-1 monoalphabetic substitution.\n\n**Historical note**: Poe's original `1843` cryptogram actually used only `20` distinct letters; the remaining letters are completions added by later cryptographic references. `alphabet=legacy` preserves this tool's older custom table and is not interchangeable with `poe`."
  },
  "graycode": {
    "what": "**Gray Code (Reflected Binary Code)**: patented by Bell Labs physicist **Frank Gray** (filed `1947`, granted `1953`, US 2,632,058) so consecutive integers differ in only one bit; supports `text`, `num`, and `bytes` modes.",
    "principle": "For an unsigned integer $B$, its reflected binary Gray code is $G = B \\oplus (B \\gg 1)$ ($g_0 = b_0$, $g_i = b_i \\oplus b_{i-1}$), inverted sequentially via $b_i = g_i \\oplus b_{i-1}$. Adjacent integers have Hamming distance `1`, preventing transient glitches in rotary encoders and hardware counters. Supports whole-stream `text`, integer `num` (optional zero-padded `bits`), and per-byte `bytes` modes.",
    "usage": "Parameters: `mode` (`text` default for UTF-8 stream, `num` for integers with optional `bits` width, `bytes` for independent per-byte transform). Bidirectional `encode`/`decode`."
  },
  "gzipCodec": {
    "what": "**Gzip Codec (RFC 1952)**: created by **Jean-loup Gailly** and **Mark Adler** (`1992`, standardized in **RFC 1952**, `1996`), wrapping a **DEFLATE (RFC 1951)** stream with a `1F 8B` header and CRC-32 trailer.",
    "principle": "**DEFLATE (RFC 1951)** is the raw LZ77 + Huffman algorithm; **zlib (RFC 1950)** wraps DEFLATE with a 2-byte header and 4-byte Adler-32; **gzip (RFC 1952)** wraps DEFLATE with a `10+`-byte header (`1F 8B`, method `08`, optional `FNAME`/`FCOMMENT`/`FHCRC`) and an `8`-byte trailer (`CRC-32` + original size $\\bmod 2^{32}$).",
    "usage": "Parameters: `inputEnc` (`auto`/`hex`/`base64`/`utf8`), `toFile`, `compressionType` (`Dynamic Huffman Coding`, `Fixed Huffman Coding`, `None (Store)`), plus optional gzip header fields `gzipFilename` (FNAME), `gzipComment` (FCOMMENT), and `gzipChecksum` (FHCRC)."
  },
  "hammingCode": {
    "what": "**Hamming Code**: single-error-correcting (SEC) linear block code invented by **Richard W. Hamming** at Bell Labs in `1950` (*Bell System Technical Journal*), placing even-parity bits at power-of-two positions to locate and repair 1-bit errors.",
    "tips": [
      "Classic `(7,4)` adds 3 parity bits per 4 data bits; `(15,11)` adds 4 parity bits per 11 data bits.",
      "A zero syndrome means no detected error; a nonzero syndrome equals the 1-based index of the single flipped bit.",
      "**Scope boundary**: implements standard SEC Hamming codes (`(7,4)`, `(15,11)`, …), not extended SECDED variants (`(8,4)`, `(16,11)`) with an extra overall parity bit; two errors in one block will be miscorrected."
    ]
  },
  "hammingDistance": {
    "what": "**Hamming Distance**: named after **Richard W. Hamming** (`1950`), here comparing two texts at the **UTF-8 bit level** (with an explicit `+8` bits/byte unequal-length tail penalty, distinct from character-position Hamming distance)."
  },
  "hashTypeIdentify": {
    "tips": [
      "32 hex suggests NTLM (`MD4(UTF-16LE)`) in Windows forensics and MD5 in web apps; 64 hex could be SHA-256, SHA3-256, BLAKE2s, or SM3.",
      "**Identification boundary**: distinct hash families share identical digest widths, so length/charset matching is probabilistic rather than conclusive; cryptographic hashes are one-way and cannot be mathematically \"decrypted\".",
      "Slow password hashes (`$2b$` bcrypt, Argon2) require dedicated KDF cracking modes rather than fast hash wordlists."
    ]
  },
  "hexdump": {
    "what": "**Hexdump**: the classic three-column byte view (`offset: hex + ASCII`) central to reverse engineering and digital forensics. `encode` reproduces standard `xxd` output byte-for-byte, and `decode` restores raw data from `xxd`, `hexdump -C`, and other standard dump layouts."
  },
  "hill": {
    "usage": "Parameters: `key` as a letter or digit string whose length is a perfect square ($\\ge 4$, e.g., `9` letters for `3×3` matrix `GYBNQKURP`); optional custom `alphabet` (blank = 26 uppercase letters); `padding` (`x` default, or `repeat` last character)."
  },
  "hmac": {
    "what": "**HMAC (Hash-based Message Authentication Code, RFC 2104 / FIPS 198-1)**: introduced by **Mihir Bellare, Ran Canetti, and Hugo Krawczyk** (`1996`), combining a shared secret key with a cryptographic hash to authenticate both integrity and origin."
  },
  "homophonic": {
    "what": "**Homophonic Substitution**: documented as early as `1401` (Duke of Mantua) and famed through Louis XIV's Great Cipher and the `1969` Zodiac Z408, assigning multiple ciphertext symbols per plaintext letter to flatten single-letter frequency peaks.",
    "tips": [
      "In `digits2` mode, digits in plaintext collide with `00`–`99` ciphertext symbols and raise an explicit error.",
      "Cracking relies on pattern-word and n-gram analysis rather than raw single-letter counts.",
      "Under `freq` distribution, `E` receives ~`12` homophones vs `1` for `Z`, derived deterministically from `key` via FNV-1a + mulberry32."
    ]
  },
  "htmlCommentExtract": {
    "principle": "In `standard` mode (WHATWG HTML Living Standard §§13.2.4–13.2.5), opening `<!--` closes at the first `-->` or `--!>` without nesting, handles abrupt empty comments (`<!-->`, `<!--->`), and emits unclosed comments at EOF. In non-standard `nested` mode, depth counting matches nested `<!-- ... -->` pairs written manually in CTF sources.",
    "usage": "Paste HTML source, select `mode` (`standard` or `nested`), set `minLen` (default `1`), and optionally toggle `showOffset`. **Scope note**: extracts HTML `<!-- ... -->` comments only — not JS (`//`, `/* */`) or CSS (`/* */`) comments."
  },
  "icAnalysis": {
    "what": "**Index of Coincidence (IC) Analysis**: introduced by **William F. Friedman** in `1922` (*The Index of Coincidence and Its Applications in Cryptography*), measuring both overall IC and grouped IC across candidate periods to estimate polyalphabetic key lengths.",
    "usage": "Paste ciphertext and set `maxKeyLen` (default `16`) to inspect overall IC alongside average column IC for $L = 1..\\text{maxKeyLen}$. English/monoalphabetic text sits near `0.0667`; random/polyalphabetic text approaches $1/26 \\approx 0.0385$."
  },
  "imageBasic": {
    "usage": "Upload an image (or pick `solid` to generate a solid-color PNG), then choose `op` (`invert`, `flipH`, `flipV`, `channelR`, `channelG`, `channelB`, `bitplane` with `channel`/`bit`, or `solid` with `solidW/H/R/G/B`).\n\n**Scope note**: channel separation covers additive **RGB** channels and bit-planes only (not CMYK or HSL/HSV separation)."
  },
  "imageGray": {
    "usage": "Drop an image and select `mode`: `gray` (256-level ITU-R BT.601 grayscale), `binary` (with `threshold` `0`–`255`), or `sepia` (warm sepia tone). Grayscale uses **ITU-R BT.601** ($0.299R + 0.587G + 0.114B$), distinct from HDTV **BT.709** ($0.2126R + 0.7152G + 0.0722B$)."
  },
  "imageThumb": {
    "tips": [
      "Run this op whenever a challenge hints at an embedded preview, EXIF thumbnail, or a redacted main image whose preview remained unredacted.",
      "JFIF APP0 thumbnails are raw RGB pixels and are re-encoded to PNG automatically for direct viewing.",
      "Files without IFD1/APP0/eXIf thumbnails explicitly report \"not found\" instead of returning the main image; thumbnails appended to file trailers require carving tools."
    ]
  },
  "ipv4Int": {
    "what": "**IPv4 ↔ 32-bit Integer**: grounded in **RFC 791** (`1981`), converting offline between dotted-decimal IPv4 (`192.168.1.1`) and 32-bit unsigned integers (pure local conversion, no online DNS or GeoIP queries).",
    "usage": "Enter dotted IPv4 or an integer (decimal, `0x` hex, leading-`0` octal, `0b` binary). Choose `format` (`dec`/`hex`/`oct`/`bin`) and toggle `compat` to omit `0x`/`0b`/leading-`0` prefixes."
  },
  "ipv6Format": {
    "what": "**IPv6 Address Formatter**: following **RFC 8200** (formerly RFC 2460) 128-bit IPv6 and **RFC 5952** (`2010`) canonical text representation, converting offline between compressed and fully expanded forms plus transition-address inspection.",
    "usage": "`encode` produces RFC 5952 canonical compressed notation; `decode` expands to all 8 four-digit groups (supporting embedded IPv4 such as `::ffff:1.2.3.4`). Optional parameters: `report`, `transitionMode` (inspect IPv6 transition addresses), `ignoreRanges`, and `removeHeaders`. Offline only (no DNS/GeoIP)."
  },
  "isbn": {
    "what": "**ISBN Check-Digit Validator (ISO 2108)**: descending from Gordon Foster's `1966` SBN (`1970` ISBN-10; expanded to 13-digit ISBN-13 on `2007-01-01`), automatically validating or computing modulo-11 (ISBN-10) and modulo-10 (ISBN-13) check digits offline (no online catalog lookup).",
    "principle": "- **ISBN-10 (mod 11)**: weights $10, 9, \\dots, 2$ on the first 9 digits, with check digit $d_{10}$ (`X` for `10`) satisfying\n\n$$\\sum_{i=1}^{9} (11 - i)\\,d_i + d_{10} \\equiv 0 \\pmod{11}$$\n\n- **ISBN-13 (mod 10, EAN-13)**: alternates weights `1` and `3` over the first 12 digits (`978`/`979` prefix) so $d_{13} = (10 - (S \\bmod 10)) \\bmod 10$."
  },
  "jefferson": {
    "what": "**Jefferson Disk (Bazeries Cylinder)**: invented by **Thomas Jefferson** around `1795` (independently reinvented by **Étienne Bazeries** in `1891` and fielded as the 25-disk US Army **M-94**, `1922`–`1942`), mounting scrambled-alphabet wheels on a common spindle.",
    "tips": [
      "Recognition: references to wheels, disks, cylinder, or M-94 alongside scrambled 26-letter alphabets and a disk-order key.",
      "When `offset` is unknown, test offsets `1`–`25` and scan for readable plaintext.",
      "Every disk must be a valid 26-letter permutation of `A`–`Z`; malformed disks raise an explicit error.",
      "The historic US Army **M-94** (`1922`–`1942`) used 25 aluminum disks (wheel 17 begins `ARMYOFTHEUS`); this tool defaults to the classic 10-disk set and accepts custom disk stacks.",
      "Security: classical mechanical cipher for history and puzzle study only."
    ],
    "aka": [
      "Jefferson disk",
      "Jefferson cipher",
      "Bazeries cylinder",
      "wheel cipher",
      "jefferson cylinder",
      "cylinder cipher",
      "Jefferson wheel",
      "disk cipher",
      "Thomas Jefferson cipher",
      "M-94 cylinder",
      "rotating wheel cipher",
      "Jefferson wheel cipher"
    ]
  },
  "jsfuck": {
    "what": "**JSFuck**: formalized by **Martin Kleppe (`@aemkei`)** in `2012` (building on Yosuke Hasegawa's `2009`–`2010` non-alphanumeric JS work), compiling arbitrary strings or JavaScript using only six characters: `[`, `]`, `(`, `)`, `!`, and `+`."
  },
  "kasiskiTest": {
    "what": "**Kasiski Examination**: published by Prussian officer **Friedrich Wilhelm Kasiski** in `1863` (independently discovered earlier by **Charles Babbage** in the `1840s`–`1850s`), finding repeated ciphertext fragments and factoring their spacing to deduce polyalphabetic key length.",
    "principle": "In a periodic polyalphabetic cipher of period $L$, identical plaintext n-grams encrypted under the same key phase produce identical ciphertext fragments at distances $\\Delta_1, \\Delta_2, \\dots$, so the true key length $L$ frequently divides their greatest common divisor:\n\n$$L \\mid \\gcd(\\Delta_1, \\Delta_2, \\dots)$$",
    "usage": "Paste ciphertext, configure `minLen` (minimum repeated n-gram length, default `3`) and `maxKeyLen` (default `20`), and review the repeated-fragment spacings and top candidate divisors."
  },
  "kenny": {
    "what": "**Kenny Speak**: inspired by Kenny McCormick's muffled speech in *South Park* (`1997`, Trey Parker & Matt Stone), encoding `A`–`Z` as 3-letter triples over `m`/`p`/`f` ($3^3 = 27$ combinations).",
    "principle": "Directly equivalent to 3-digit base-3 (`M=0`, `P=1`, `F=2`):\n\n$$v = 9 d_1 + 3 d_2 + d_3, \\quad A{=}000(\\texttt{MMM}),\\ B{=}001(\\texttt{MMP}),\\ \\ldots,\\ Z{=}221(\\texttt{FFP})$$\n\nThe 27th triple `222` (`FFF`) is unassigned in the classic 26-letter table — this tool defaults (`spaceMode=fff`) to encoding spaces as `FFF`; switch to `spaceMode=strict` to reject `FFF`.",
    "tips": [
      "A string of only `m`/`p`/`f` whose length is a multiple of 3 is a strong Kenny Speak signature.",
      "Mathematically isomorphic to Bacon's cipher (3-digit ternary vs 5-bit binary).",
      "`FFF` maps to space by default; switch `spaceMode` to `strict` to match 26-letter-only tables."
    ]
  },
  "keyboardShift": {
    "what": "**Keyboard Shift Cipher**: based on the physical US **QWERTY** layout (originating with **Christopher Latham Sholes**, `1873`), shifting each key left or right within its keyboard row.",
    "principle": "Treats each horizontal US QWERTY row cyclically and shifts keys by `shift` in `direction` (`right` or `left`, e.g., `hello` right-1 → `jraap`).\n\n**Scope note**: uses US **QWERTY** horizontal row shifts only (no AZERTY/QWERTZ/Dvorak layouts and no vertical or diagonal shifts)."
  },
  "keyboardSurround": {
    "what": "**Keyboard Surround & Coordinates**: bidirectional US QWERTY spatial codec supporting both **surrounding-key clusters** (`surround`) and **3-row QWERTY coordinates** (`coord`).",
    "principle": "Two bidirectional modes on a US QWERTY layout:\n\n1. **`surround`**: encodes each letter as its surrounding physical keys (e.g., `H -> TNBYGJU`, `E -> W4DR3S`) and decodes a cluster back to its enclosed center key.\n2. **`coord`**: numbers the 3 letter rows (`1=QWERTYUIOP`, `2=ASDFGHJKL`, `3=ZXCVBNM`) 1-based (`E=13`, `H=26`, `L=28`, `O=19`).\n\n**Coordinate-origin disclosure**: full 6-row keyboard tools (including function/number rows) assign `A=32`, whereas this op's `coord` mode counts only the 3 letter rows (`A=21`).",
    "usage": "Parameter `mode`: `surround` (default) or `coord`. Bidirectional `encode`/`decode`.",
    "tips": [
      "Clusters like `W4DR3S` (`E`) or `TNBYGJU` (`H`) physically surround one center key on US QWERTY.",
      "`coord` counts the 3 letter rows (`Q=11`, `A=21`, `Z=31`); adjust row numbers by 1–2 if a puzzle uses a 6-row full-keyboard grid (`A=32`)."
    ]
  },
  "keyCode": {
    "what": "**JavaScript Keyboard `keyCode` Lookup**: grounded in legacy DOM `KeyboardEvent.keyCode` and Windows Virtual-Key (`VK_*`) tables (now deprecated in favor of `key`/`code`), translating numeric key-code lists into key labels and characters.",
    "principle": "In legacy `keydown`/`keyup` events, `48`–`57` (`0`–`9`) and `65`–`90` (`A`–`Z`) match ASCII, while control/function keys follow Windows virtual key codes (`8=Backspace`, `9=Tab`, `13=Enter`, `27=Escape`, `32=Space`, `112`–`123=F1`–`F12`).\n\n**Scope note**: one-way `run` decoder only (numeric key codes → key/character descriptions)."
  },
  "layoutMap": {
    "what": "**Keyboard Layout Map**: remaps physical US QWERTY key positions bidirectionally against **Dvorak** (August Dvorak & William Dealey, `1936`) or **Colemak** (Shai Coleman, `2006`).",
    "principle": "Typing with QWERTY muscle memory while another layout is active produces a fixed physical-key substitution (e.g., `hello` → `d.nnr` on Dvorak).\n\n**Layout scope**: supports `QWERTY ↔ Dvorak` and `QWERTY ↔ Colemak` only (does not include AZERTY, QWERTZ, or BÉPO)."
  },
  "leetSpeak": {
    "principle": "Originated on `1980s` BBS forums (`elite` → `leet` → `1337`) as an informal homoglyph substitution. Encoding applies a deterministic single-character table (`A->4`, `E->3`, `I/L->1`, `O->0`, `S->5`, `T->7`), and decoding maps digits back to canonical letters.\n\n**Variant scope**: covers canonical single-character substitutions only; multi-character ASCII-art leetspeak (such as `|\\/|` for `M` or `|)` for `D`) is not expanded or parsed."
  },
  "levenshtein": {
    "what": "**Levenshtein Edit Distance**: introduced by **Vladimir I. Levenshtein** in `1965`, computing the minimum insertion, deletion, and substitution cost to transform A into B (standard Levenshtein only — adjacent transpositions as in Damerau–Levenshtein cost two edits rather than one)."
  },
  "lolcode": {
    "what": "**LOLCODE Character Shift (CTF Encoding)**: a segmented ASCII character-shift cipher borrowing the name of **Adam Lindsay's** `2007` esoteric language **LOLCODE** (**important**: this op is **not** an interpreter for `HAI ... VISIBLE ... KTHXBYE` LOLCODE programs).",
    "principle": "Decoding computes `num = ord(c) - 3`, adds `+5` if `num > 69` else `+2`, and takes `chr(num)`; encoding inverts this map. Because the map is non-bijective, plaintext `H`/`I`/`J` have no ciphertext image and raise an error.\n\n**Scope disclosure**: the real **LOLCODE** language (Adam Lindsay, `2007`) is a meme programming language (`HAI`, `I HAS A`, `VISIBLE`, `KTHXBYE`); this op implements only the CTF ASCII-shift encoding of the same name and does not execute LOLCODE source code."
  },
  "luhn": {
    "what": "**Luhn Check-Digit Algorithm (Mod-10 / Luhn mod N)**: invented by IBM engineer **Hans Peter Luhn** in `1954` (patent **US2950048A**, granted `1960`; standardized in ISO/IEC 7812 for payment cards and IMEIs), detecting transcription errors without providing secrecy or authenticity."
  },
  "lzw": {
    "what": "**LZW (Lempel–Ziv–Welch)**: lossless dictionary compression published by **Terry A. Welch** in `1984` (*IEEE Computer*) building on **Abraham Lempel** and **Jacob Ziv's** `1978` LZ78 algorithm, powering GIF, TIFF 6.0 (MSB-first + early change), UNIX `compress`, and PDF `LZWDecode`."
  },
  "malbolge": {
    "what": "**Malbolge Load-Form Validator**: named after the eighth circle of hell in Dante's *Inferno* and created by **Ben Olmstead** in `1998` (a $3^{10}=59049$-cell ternary self-modifying VM whose first \"Hello, World!\" was only found in `2000` via Lisp beam search); validates load-form character rules **without** executing programs."
  },
  "md4": {
    "what": "**MD4 (Message-Digest Algorithm 4, RFC 1320)**: a 128-bit (32-hex) cryptographic hash designed by **Ronald L. Rivest** in `1990` (RFC 1186; updated `1992` RFC 1320); thoroughly broken for collision resistance yet still present in Windows **NTLM** password hashes.",
    "principle": "MD4 uses the Merkle–Damgård construction over 512-bit (16 × 32-bit little-endian word) blocks with `0x80` + zero + 64-bit little-endian bit-length padding. Four 32-bit state registers $(A, B, C, D)$ undergo `3` rounds (`48` steps total) of modular $2^{32}$ operations:\n\n$$a \\leftarrow (a + f(b, c, d) + X[k] + K_r) \\bmod 2^{32} \\lll s$$\n\nCollision attacks (including Hans Dobbertin `1996` and Wang et al. `2004`) find collisions practically instantaneously; Windows NTLM is defined as $\\mathrm{NTLM}(p) = \\operatorname{MD4}(\\operatorname{UTF16LE}(p))$."
  },
  "morbit": {
    "what": "**Morbit Cipher**: a 20th-century classical fractionated Morse cipher from the American Cryptogram Association (*The Cryptogram*) canon, pairing Morse symbols (`.` / `-` / `/`) into $3^2 = 9$ digrams substituted by digits `1`–`9` via a 9-letter key.",
    "principle": "Standard ordering of the 9 Morse symbol pairs (`.` dot, `-` dash, `/` separator):\n\n`..`(1) `.-`(2) `./`(3) `-.`(4) `--`(5) `-/`(6) `/.`(7) `/-`(8) `//`(9)\n\nStably sorting the 9-character key assigns each position a rank in `1`–`9` (e.g., `MORSECODE` → `568931724`). Plaintext becomes Morse (`/` between letters, `//` between words; padded with one trailing `/` if odd length), split into pairs, and replaced by key ranks.",
    "usage": "Key `key` must be exactly `9` characters (default `MORSECODE`; duplicate letters are ranked stably left-to-right). Bidirectional `encode`/`decode`.",
    "tips": [
      "Ciphertext contains only digits `1`–`9` and never `0` — the fastest visual tell separating Morbit from Pollux.",
      "The keyless permutation space is only $9! = 362880$, easily pruned by illegal Morse patterns such as `///`.",
      "Wrong key lengths or unsupported non-Morse characters raise explicit errors."
    ]
  },
  "musicNotation": {
    "what": "**Music Notation Converter**: converts single pitches bidirectionally across Scientific Pitch Notation (`C4`, `D#4`), **MIDI 1.0** numbers (`1983` MMA standard, `C4 = 60`), numbered **Jianpu** (19th-c. Galin–Paris–Chevé), and **Solfeggio** (11th-c. Guido of Arezzo `Do-Re-Mi`).",
    "usage": "Parameters: `from` (`auto`/`noteName`/`midi`/`jianpu`/`solfeggio`, default `auto`), `to` (default `midi`), `key` (default `C`), and `preferFlat` (default `false`).\n\n**Scope note**: converts one pitch at a time (e.g., `C4`, `60`), not multi-note melody sequences; covers English noteName, MIDI, Jianpu, and Solfeggio only (excludes German `H`, Indian Svara, Japanese Iroha, and Gongchepu)."
  },
  "natoAlphabet": {
    "what": "**NATO Phonetic Alphabet (ICAO Spelling Alphabet, standardized 1956)**: maps `A`–`Z` and digits to internationally standardized radio code words (`Alpha`, `Bravo`, `Charlie`, …, `Zulu`).",
    "tips": [
      "Sequences of words like `Alpha`, `Sierra`, `Kilo`, `Whiskey`, `Zulu` signal NATO phonetic spelling.",
      "**Spelling note**: official ICAO `1956` orthography uses `Alfa` and `Juliett`, whereas this codec outputs English `Alpha`, `Juliet`, and `Niner` on encode (verified live on `AJ9`).",
      "Frequently combined with Morse code or audio forensics in CTF challenges."
    ]
  },
  "nihilistCipher": {
    "principle": "1. Build a `5×5` keyed Polybius square from `keyword` (`I`/`J` merged, rows and columns numbered `1`–`5`).\n2. Convert plaintext and `key` letters to two-digit `(row, col)` numbers $P_i, K_j \\in [11, 55]$.\n3. Add term by term as ordinary integers (no modular reduction):\n\n$$C_i = P_i + K_{i \\bmod L}$$\n\nCiphertext integers span `22`–`110` (three digits possible, e.g., `55 + 51 = 106`); decryption subtracts $K_{i \\bmod L}$ and looks up `(row, col)`.\n\n**Scope note**: uses fixed Row-Column order and `I=J` merging (not `V/W` omission or Column-Row coordinates)."
  },
  "manchester": {
    "what": "**Manchester Encoding**: a self-clocking biphase line code introduced by **G. E. Thomas** in `1949` and standardized in **IEEE 802.3 (10BASE-T Ethernet)**, encoding every bit as a mid-period transition.",
    "principle": "Each bit occupies two half-bit intervals with a guaranteed mid-bit transition (equivalent to XORing the data stream with a clock square wave, doubling the raw bit length):\n\n- **IEEE (`ieee`, IEEE 802.3 / 802.4, default)**: `0` → high-to-low (`10`), `1` → low-to-high (`01`);\n- **G. E. Thomas (`thomas`, 1949 original)**: opposite polarity, `0` → low-to-high (`01`), `1` → high-to-low (`10`)."
  },
  "ntlm": {
    "what": "**NTLM (NT Hash)**: the legacy Windows password digest introduced by **Microsoft** in **Windows NT 3.1** (`1993`) to replace the DES-based LAN Manager (LM) hash, defined as unsalted **MD4** (Ronald Rivest, `1990`, RFC 1320) over the UTF-16LE password bytes.",
    "usage": "Enter a plaintext password to compute its 32-character uppercase hexadecimal NT hash (one-way `run`, no parameters). This op only computes hashes forward—use `hashDictCrack` for dictionary cracking, and note that raw NT hashes differ from Net-NTLMv1/v2 network challenge-response handshakes."
  },
  "ook": {
    "what": "**Ook! esoteric language**: created by **David Morgan-Mar** (`2001`, inspired by Terry Pratchett's *Discworld* Librarian), rewriting all 8 instructions of Urban Müller's **Brainfuck** (`1993`) into pairs of `Ook.`, `Ook?`, and `Ook!`.",
    "principle": "Each pair of `Ook.`/`Ook?`/`Ook!` tokens maps one-to-one onto a Brainfuck instruction (requiring an even token count):\n\n```text\nOok. Ook. -> +   Ook! Ook! -> -\nOok. Ook? -> >   Ook? Ook. -> <\nOok! Ook? -> [   Ook? Ook! -> ]\nOok! Ook. -> .   Ook. Ook! -> ,\n```\n\nTape cells, pointer motion, loops, and I/O semantics are strictly isomorphic to Brainfuck.",
    "usage": "No parameters, bidirectional `encode`/`decode`: `encode` synthesizes an Ook! program that prints the input text; `decode` executes standard `Ook.`/`Ook?`/`Ook!` code and returns stdout (odd token counts error). **Scope note**: requires full `Ook.`/`Ook?`/`Ook!` tokens rather than stripped `.`/`?`/`!` ternary shorthand."
  },
  "pbkdf2": {
    "what": "**PBKDF2 (Password-Based Key Derivation Function 2)**: defined by **RSA Laboratories** (Burt Kaliski) in **PKCS #5 v2.0** (`1999`) and standardized in **IETF RFC 2898** (`2000`) and **RFC 8018** (`2017`), stretching a password and salt via iterated HMAC into a key of chosen byte length.",
    "usage": "Enter the UTF-8 password and configure `salt`, `saltFormat` (`utf8`/`hex`/`base64`), `iterations` (default `1000`), `keyLen` (bytes, default `32`), and `hash` (`SHA-1`/`SHA-256`/`SHA-384`/`SHA-512`). One-way `run` outputs the raw hexadecimal derived key—it does not wrap/parse Passlib or Django PHC strings and cannot invert hashes."
  },
  "phillips": {
    "what": "**Phillips cipher**: an early-20th-century periodic polyalphabetic substitution attributed to **Alexander R. Phillips** and popularized by the American Cryptogram Association (ACA), evolving a `5×5` keyed square through 8 row-shifted grids and stepping down-right within each active square."
  },
  "pngChunkList": {
    "what": "**PNG Chunk Inspector**: parses every chunk (`IHDR`, `PLTE`, `tEXt`, `zTXt`, `iTXt`, `IDAT`, `IEND`, and private chunks) per the **PNG** specification (`1996`, RFC 2083 / ISO/IEC 15948:2004), reporting byte offsets, lengths, CRC-32 checks, metadata, and trailing data after `IEND`.",
    "usage": "Upload a PNG file and run (`run`) to inspect the full chunk list, decompressed text chunks, and trailing bytes. Enable `exportRaw` and specify comma-separated indices or chunk types in `selectedChunks` to export raw chunk / `PLTE` / index-stream payloads."
  },
  "pollux": {
    "what": "**Pollux cipher**: a Morse-based homophonic fractionation cipher popularized in the American Cryptogram Association (ACA) journal *The Cryptogram* and named after the star Pollux ($\\beta$ Geminorum), hiding Morse dots, dashes, and separators inside three disjoint symbol pools.",
    "principle": "Three disjoint symbol sets define the standard 10-digit partition:\n\n- dot `.` → `0,4,7`\n- dash `-` → `1,5,8`\n- separator → `2,3,6,9`\n\nOn `encode`, plaintext becomes Morse code (single separator between letters; double separator between words under `sepPolicy=double` for lossless round-trip, or `single` for compact compatibility), and each Morse element picks a symbol from its pool via `roundrobin` or seeded `random`.\n\nOn `decode`, each symbol maps back to dot, dash, or separator solely by set membership.",
    "usage": "Parameters: `mapSpec` (three comma-separated disjoint pools, default `047,158,2369`; alphanumeric extensions such as `0378AEFMOPQXYZ,145BCGJNRTW,269DHIKLSUV` also work), `sepPolicy` (`double`/`single`), `selection` (`roundrobin`/`random`), and `seed`. Bidirectional `encode`/`decode`; requires the 3-set partition (no automatic blind MCMC cracker).",
    "tips": [
      "All-digit ciphertext with an even spread across 0–9 is a classic Pollux indicator.",
      "The three symbol pools must be strictly disjoint—overlapping symbols raise an explicit error.",
      "Under `sepPolicy=single`, word boundaries are not distinguishable from letter gaps on decode, though letters remain intact."
    ]
  },
  "polybius": {
    "usage": "Parameter `table` accepts any 25-letter square (default `ABCDEFGHIKLMNOPQRSTUVWXYZ`, merging `I`/`J`). Bidirectional `encode`/`decode`; non-letters pass through. Row/column coordinates are fixed to digits `1`–`5` (for letter coordinates such as `ADFGX`, see `adfgx`)."
  },
  "porta": {
    "what": "**Porta cipher**: a strictly reciprocal polyalphabetic substitution published by Italian polymath **Giambattista della Porta** in *De Furtivis Literarum Notis* (`1563`)—originally `11` tableaux for the 22-letter Italian alphabet (no `J/K/U/W`), standardized today to `13` tableaux over `A`–`Z`.",
    "principle": "Adjacent key letters share each tableau (`A/B` → $k=0$, `C/D` → $k=1$, …, `Y/Z` → $k=12$), pairing `A`–`M` with a cyclically shifted `N`–`Z`:\n\n$$E_k(x) = \\begin{cases} 13 + (x + k) \\bmod 13, & 0 \\le x < 13 \\\\ (x - 13 - k + 13) \\bmod 13, & 13 \\le x < 26 \\end{cases}$$\n\nBecause $E_k(E_k(x)) = x$, encryption and decryption are identical and no letter encrypts to itself. **Variant disclosure**: this op shifts `N`–`Z` **left** (`C/D` pairs `A↔O`), whereas the ACA/classical modern table shifts **right** (`13 + (x - k) mod 13`, `C/D` pairs `A↔Z`). Both are valid reciprocal 13-tableau Porta ciphers with mirrored tableau indices $k \\leftrightarrow (13-k) \\bmod 13$.",
    "usage": "Enter an alphabetic `key` (default `FORTIFICATION`); non-letters pass through unchanged and `encode` = `decode`. To interoperate with right-shifted ACA Porta tables, mirror each key letter's tableau index $k$ to $(13 - k) \\bmod 13$."
  },
  "primeFactor": {
    "what": "**Prime Factorization**: decomposes any integer $N > 1$ into its unique product of prime powers guaranteed by the Fundamental Theorem of Arithmetic (Euclid's *Elements*, c. 300 BCE; proved rigorously by Carl Friedrich Gauss, `1801`), e.g. $360 = 2^{3} \\times 3^{2} \\times 5$.",
    "usage": "No parameters. Paste a non-negative integer and `run` to print its prime-power factorization using `BigInt`. **Scope note**: uses trial division, ideal for small/medium integers or numbers with small factors; for large RSA semiprimes switch to `rsaPollard` or `rsaFermat`."
  },
  "punycode": {
    "what": "**Punycode (RFC 3492)**: designed by **Adam M. Costello** (`2003`, IETF RFC 3492; used in IDNA2003 and IDNA2008 RFC 5890–5894) to encode Internationalized Domain Names (IDNs) into pure ASCII `xn--` DNS labels via the Bootstring algorithm."
  },
  "qrGen": {
    "what": "**QR Code Generator (Quick Response Code)**: invented by **Masahiro Hara** and **Denso Wave** (`1994`, standardized in **ISO/IEC 18004**); this pure-JS encoder produces the `0`/`1` module matrix JSON (`1` = dark, `0` = light) and rendered preview for structural inspection and `qrDecode` round-trips.",
    "usage": "Enter plaintext and configure `ecl` (error-correction level `L`/`M`/`Q`/`H`, default `M`), `version` (`0` = automatic), `mask` (`-1` = automatic optimal mask `0`–`7`), and `scale` (default `6`). Encoding mode (numeric/alphanumeric/byte) is selected automatically; run `encode` to output matrix JSON."
  },
  "ragbaby": {
    "what": "**Ragbaby cipher**: a progressive-shift polyalphabetic substitution introduced by ACA member **SHERLAC** in the July/August `1955` issue of *The Cryptogram*, advancing the shift both by word number and by character position within each word.",
    "usage": "Parameters: `keyword` builds the deduplicated keyed alphabet (blank = plain order); `alphabet` chooses `24` (traditional, merging `I/J` and `W/X`) or `26` (lossless); `startShift` sets the first word's initial shift (default `1`); `letterStep` sets the per-letter increment within each word (default `1`). Bidirectional `encode`/`decode`; spaces advance the word counter while intra-word punctuation does not reset it.",
    "tips": [
      "Recognition: word lengths and spaces survive intact, yet identical plaintext letters encrypt differently across positions.",
      "Short 1- and 2-letter words (A, I, OF, TO) combined with the known progressive shift schedule provide the classic ACA entry point.",
      "In 24-letter mode `J→I` and `X→W` normalize input; select `alphabet=26` when exact round-trip preservation is needed.",
      "ACA mnemonic (defaults): $\\text{shift}(w, p) = w + p - 1$ with 1-based word index $w$ and in-word position $p$.",
      "Security boundary: shifts depend solely on word structure with no independent keystream—for CTF and classical cryptology study only."
    ],
    "aka": [
      "Ragbaby",
      "ragbaby cipher",
      "progressive shift cipher",
      "incremental shift cipher",
      "word-position shift cipher",
      "ACA Ragbaby",
      "24-letter Ragbaby",
      "keyword alphabet progressive shift",
      "SHERLAC cipher",
      "progressive polyalphabetic cipher",
      "word-indexed substitution",
      "ragbaby substitution"
    ]
  },
  "rc4": {
    "what": "**RC4 (Rivest Cipher 4 / ARCFOUR)**: a byte-oriented stream cipher designed by **Ronald L. Rivest** at RSA Data Security in `1987` (leaked anonymously in `1994`), formerly deployed in WEP and early TLS before formal prohibition by **IETF RFC 7465** (`2015`). Self-inverse via XOR."
  },
  "redefence": {
    "what": "**Redefence cipher**: a keyed Rail Fence transposition introduced by ACA member **RED E. RASER** in *The Cryptogram* (`1952`, formally named *Redefence* in `1965`), writing plaintext along an $N$-rail zigzag wave and reading rails out in a key-permuted order."
  },
  "regexTool": {
    "what": "**Regular Expression Extract / Replace**: formalized by **Stephen Cole Kleene** (`1951`–`1956`) and brought into Unix text tools by **Ken Thompson** (`1968`). This op exposes native JS `RegExp` safely for chainable `extract` (with built-in presets and capture groups) and `replace` (`$1`–`$9`, `$&`, `$$`), enforcing a pre-compilation structural whitelist to prevent catastrophic backtracking (ReDoS).",
    "usage": "**extract mode** (default): choose a built-in `preset` (`emails`, `urls`, `domains`, `ipv4`, `ipv6`, `mac`, `dates`, `filepath`, `hashes`, `flag`, `keyValue`) or `custom` with `pattern` and `flags`; pick `group` (`0` whole match, `1..n`, or `all` tab-joined), `dedupe`, `firstOnly`, and `sep` (accepts `\\n`/`\\t`).\n\n**replace mode**: configure `findMode` (`regex`/`extended`/`simple`), `replaceMode` (`literal`/`extended`), and `replacement`; `$1..$9`, `$&` (whole match), and `$$` (literal `$`) expand in regex replacement, while out-of-range group numbers or unsupported `$0`, <code class=\"edu-code\">$&#96;</code>, or trailing lone `$` are **kept verbatim**.\n\n**Bounds**: pattern ≤ 256 chars, input ≤ 100000 chars, max 5000 hits; empty patterns, invalid syntax, and zero matches explicitly error so recipe pipelines never hide upstream failures.",
    "tips": [
      "For flags prefer `flag\\{[^}]+\\}` over `flag\\{.*\\}`: `.*` does not cross newlines without the `s` flag.",
      "To keep only the first hit, use the explicit `firstOnly` option rather than dropping `g`.",
      "If a pattern is rejected as a dangerous nested quantifier, split variable-length inner loops (`*`/`+`) into steps; fixed-length inner groups like `{2}` are allowed, and conservative false positives like `(abc|abd)+` can be rewritten explicitly.",
      "Zero-match errors are deliberate so silent passthrough cannot mask an upstream decoding failure in a chain.",
      "Write `$$` for a literal `$` in replacements; `$0`, <code class=\"edu-code\">$&#96;</code>, and `$&#39;` are kept verbatim rather than invoking JS `String.replace` prefix/suffix macros.",
      "Everything executes strictly locally with no network upload, `eval`, or dynamic code."
    ]
  },
  "rle": {
    "what": "**RLE (Run-Length Encoding)**: a classic lossless compression scheme formalized in the 1960s and deployed in **ITU-T T.4/T.6** fax (`1980`), Apple **PackBits** (`1984`), **PCX** (`1985`), Windows **BMP**, and **bzip2**, replacing contiguous runs of identical symbols with a run length plus the symbol.",
    "principle": "Three dialects are supported:\n\n- Count-first (`countFirst`, default): `4A3B` = `AAAABBB`.\n- Char-first (`charFirst`): `A4B3` = `AAAABBB` (omitted counts of 1 accepted on decode).\n- Packed (`packed`): hex pairs of `(count, value)` bytes, e.g. `02410342` = `AABBB` (count `1`–`255`).\n\nText dialects support variable-length (`var`, e.g. `12W`) or fixed $N$-digit (`fixed`, e.g. `04A`) counts. Because variable-width counts become ambiguous when the payload itself contains digits (`121`), numeric payloads require fixed-width or packed mode. Compression ratio $\\frac{L_{\\text{orig}} - L_{\\text{coded}}}{L_{\\text{orig}}}$ turns negative on non-repetitive data.",
    "usage": "Parameters: `fmt` (`countFirst`/`charFirst`/`packed`), `countMode` (`var`/`fixed`), `fixedDigits` (`1`–`4`, default `2`; longer runs split automatically, e.g. `99A`), and `inputEnc` (`auto`/`hex`/`base64` for packed decode). **Scope note**: does not implement symbol-free binary run lists (e.g. `000111 -> 3,3`) or automatic dialect brute-forcing.",
    "tips": [
      "Alternating small digits and letters strongly suggests text RLE; digit-only payloads require fixed-width or packed dialects.",
      "Packed mode emits binary-safe `(count, value)` byte pairs in hex, echoing PCX/BMP run encoding.",
      "RLE never transforms the underlying symbol alphabet—character diversity remains directly visible."
    ]
  },
  "roman": {
    "what": "**Roman Numerals**: the ancient non-positional numeral system derived from Etruscan tally marks in 1st-millennium BCE Rome (with standardized subtractive notation from late antiquity), representing integers `1`–`3999` with `I`, `V`, `X`, `L`, `C`, `D`, and `M`.",
    "usage": "No parameters, bidirectional `encode`/`decode` between integers `1`–`3999` and standard Roman numerals. **Scope note**: does not support zero, Vinculum overlines above `3999`, archaic apostrophus symbols (`ↀ`/`ↁ`/`ↂ`), or multi-token calendar date conversion."
  },
  "rot8000": {
    "what": "**ROT8000**: a Unicode Basic Multilingual Plane (BMP) rotation cipher created by **Daniel Temkin** (`rottytooth/rot8000`, `2016`) as a Unicode analog of `ROT13`, rotating a `63,404`-entry valid BMP table by half its length (self-inverse), with an optional `31753` flat-shift compatibility mode.",
    "principle": "Two offset modes are implemented:\n\n1. **Standard table rotation (`offset=8000`)**: builds the ordered list of `63,404` valid BMP code points (excluding C0/C1 controls, whitespace separators, and surrogates `U+D800`–`U+DFFF`) and applies the reciprocal half-turn $f(i) = (i + 31702) \\bmod 63404$ (due to 51 skipped code points in between, `A` `U+0041` maps to `籊` `U+7C4A`, a code-point delta of $+31753$).\n2. **Flat-shift compatibility (`offset=31753`)**: adds $+31753$ on `encode` and subtracts $-31753$ on `decode` for all non-space characters (**not** self-inverse).\n\nSpaces, control characters, and supplementary-plane characters (including most emoji) pass through unchanged in standard mode.",
    "usage": "Parameter `offset`: `auto` (default: encodes with standard `8000`, decodes by scoring both `8000` and `31753` for readability), `8000` (strictly reciprocal BMP table rotation), or `31753` (non-reciprocal $\\pm 31753$ shift)."
  },
  "rotSpecial": {
    "what": "**ROT-N (Arbitrary Rotation)**: the parameterized generalization of Julius Caesar's shift cipher (c. 58 BCE) and the `ROT13`/`ROT18`/`ROT47` family, rotating characters cyclically by any integer `shift` over a selectable alphabet.",
    "usage": "Parameters: integer `shift` (default `13`; `encode` adds $+N$, `decode` subtracts $-N$) and `alphabet` (`letters` mod 26, `alnum` rotating letters mod 26 and digits mod 10 **independently** rather than as a 36-char table, or `ascii94` over `0x21..0x7E` mod 94). Out-of-alphabet characters pass through; for automatic shift cracking use `caesarBrute`."
  },
  "rsa": {
    "what": "**Textbook RSA Encrypt / Decrypt**: the public-key cryptosystem published by **Ron Rivest**, **Adi Shamir**, and **Leonard Adleman** (MIT, `1977`/`1978`; independently discovered in secret by **Clifford Cocks** at GCHQ in `1973`). Computes unpadded modular exponentiation $c = m^e \\bmod n$ and $m = c^d \\bmod n$ with `BigInt`.",
    "usage": "Parameters: `n`, `e` (default `65537`), `d`, optional primes `p` and `q` (when `d` is blank on `decode`, $d = e^{-1} \\bmod (p-1)(q-1)$ is derived automatically), plus `dataEnc` and `outEnc` (`dec`/`hex`/`base64`/`utf8`). **Scope note**: raw textbook RSA without OAEP/PSS padding and without PEM/DER key parsing."
  },
  "rsaModpow": {
    "what": "**Fast Modular Exponentiation (`powmod`)**: computes $\\mathrm{base}^{\\mathrm{exp}} \\bmod m$ in $O(\\log \\mathrm{exp})$ multiplications via binary square-and-multiply (traceable to Pingala c. 200 BCE and Al-Kashi `1427`, within Gauss's `1801` modular arithmetic), underpinning Diffie-Hellman (`1976`) and RSA (`1977`).",
    "usage": "Fill `base`, `exp`, and `mod` (decimal `BigInt` integers) and `run` to compute $\\mathrm{base}^{\\mathrm{exp}} \\bmod \\mathrm{mod}$. **Scope note**: forward modular exponentiation only—does not solve discrete logarithms or modular roots."
  },
  "scytale": {
    "what": "**Scytale Cipher**: the ancient Spartan transposition device (5th century BCE, recorded by **Plutarch** in *Life of Lysander* and Aulus Gellius in *Attic Nights*), winding a leather/parchment strip helically around a cylinder of fixed diameter—mathematically equivalent to rectangular row-write / column-read transposition.",
    "principle": "With $C$ columns and $R = \\lceil L / C \\rceil$ rows, `encode` writes text across rows into an $R \\times C$ grid (padding incomplete final rows with `|` by default, or `_` in compatibility mode) and reads down columns. The key may specify either column count (`keyMode=column`) or characters per column (`keyMode=perCol`).\n\nBy default `decode` preserves every grid cell rather than stripping trailing padding characters, because ciphertext alone cannot distinguish genuine trailing delimiters from padding.",
    "usage": "Parameters: positive integer `column` (default `2`), `keyMode` (`column` or `perCol`), plus three compatibility options: **padding character** (`|` default or `_`), **strip non-alphanumerics before encoding** (default `false`), and **trim trailing padding on decode** (default `false`). Non-default `_` padding and pre-stripping require `keyMode=column`; grid cap is 1,000,000 cells.",
    "tips": [
      "Pure transposition preserves letter frequencies and index of coincidence; try divisors of the ciphertext length when the cylinder size is unknown.",
      "Enable `_` padding, pre-stripping, and trailing-padding trimming when interoperating with classic strip-and-pad Scytale conventions.",
      "Keep trailing-trim disabled whenever genuine plaintext may end with `|` or `_`."
    ]
  },
  "sha1": {
    "what": "**SHA-1 (Secure Hash Algorithm 1)**: a `160`-bit (`40`-hex) cryptographic hash designed by the **NSA** and published by **NIST** in **FIPS PUB 180-1** (`1995`, revising `1993` SHA-0; now FIPS 180-4). Practical collision resistance was broken in `2017` (**SHAttered**).",
    "principle": "SHA-1 pads input into `512`-bit blocks and applies Merkle–Damgård iterative compression for `80` rounds (`rounds=80`), expanding 16 big-endian 32-bit words into 80 words with a 1-bit left rotation (absent in SHA-0):\n\n$$W_t = (W_{t-3} \\oplus W_{t-8} \\oplus W_{t-14} \\oplus W_{t-16}) \\lll 1 \\quad (16 \\le t \\le 79)$$\n\nEach round updates state $(a,b,c,d,e)$ modulo $2^{32}$ using $T = (a \\lll 5) + f_t(b,c,d) + e + K_t + W_t \\pmod{2^{32}}$.",
    "usage": "Enter UTF-8 text and `run` to compute the `40`-hex (`160`-bit) digest. Parameter `rounds` defaults to standard `80` (FIPS 180-4); reduced round counts are for educational cryptanalysis only. Forward-only hash—use `hashDictCrack` for dictionary lookup.",
    "tips": [
      "SHA-1 collisions are practical (`SHAttered`, 2017; chosen-prefix `SHA-mbles`, 2020)—do not use SHA-1 for new digital signatures or integrity checks.",
      "Fast unsalted hashes must not be used directly for password storage (use `Argon2`, `scrypt`, or `PBKDF2`).",
      "A 40-hex digest is not uniquely SHA-1: `RIPEMD-160`, `HAS-160`, and `SHA-0` share the same 160-bit length."
    ],
    "aka": [
      "SHA-1",
      "SHA1",
      "sha-1 hash",
      "FIPS 180-1",
      "FIPS 180-4 SHA-1",
      "160-bit hash",
      "Secure Hash Algorithm 1",
      "sha1sum",
      "git commit hash",
      "40-hex digest",
      "SHA-1 digest",
      "Merkle-Damgard 160"
    ]
  },
  "sha256": {
    "what": "**SHA-256 (SHA-2 Family)**: a `256`-bit (`64`-hex) cryptographic hash function designed by the **NSA** and standardized by **NIST** in **FIPS PUB 180-2** (`2001`–`2002`, now **FIPS 180-4**), widely deployed in TLS, code signing, and file integrity verification.",
    "principle": "SHA-256 pads messages into `512`-bit blocks and executes `64` Merkle–Damgård compression rounds over eight 32-bit state words modulo $2^{32}$:\n\n$$T_1 = h + \\Sigma_1(e) + \\operatorname{Ch}(e,f,g) + K_t + W_t \\pmod{2^{32}}, \\qquad T_2 = \\Sigma_0(a) + \\operatorname{Maj}(a,b,c) \\pmod{2^{32}}$$\n\nRound constants $K_t$ are the fractional parts of cube roots of the first 64 primes; initial values $H_0..H_7$ come from square roots of the first 8 primes.",
    "usage": "Enter UTF-8 text and `run` to compute the `64`-hex digest. Set `mode` to `single` (SHA-256 only, default) or `all` (multi-algorithm digest summary: MD5/SHA-1/SHA-256/SHA-384/SHA-512), and toggle `includeNames` to include or omit algorithm labels.",
    "tips": [
      "A 64-hex digest could also be `SM3`, `SHA3-256`, `Keccak-256`, or `BLAKE2s-256`—cross-check known vectors or challenge context.",
      "Raw Merkle–Damgård constructions like `SHA-256(secret || message)` are vulnerable to length-extension attacks (see `shaLengthExtend`); use `HMAC-SHA256` for MACs.",
      "Do not store user passwords with unsalted SHA-256; use slow/memory-hard KDFs (`Argon2`, `scrypt`, `PBKDF2`)."
    ],
    "aka": [
      "SHA-256",
      "SHA256",
      "SHA-2 256",
      "FIPS 180-2",
      "FIPS 180-4 SHA-256",
      "256-bit hash",
      "Secure Hash Algorithm 256",
      "sha256sum",
      "64-hex digest",
      "SHA-256 digest",
      "SHA2-256",
      "NIST SHA-256"
    ]
  },
  "sha512": {
    "what": "**SHA-512 (SHA-2 Family)**: a `512`-bit (`128`-hex) 64-bit-word cryptographic hash function designed by the **NSA** and standardized by **NIST** in **FIPS PUB 180-2** (`2001`–`2002`, now **FIPS 180-4**), often outperforming SHA-256 on 64-bit CPUs.",
    "principle": "SHA-512 pads the message with a 128-bit big-endian length field into `1024`-bit blocks (sixteen 64-bit words) and executes `80` rounds of 64-bit modular arithmetic updating eight 64-bit state registers $(a..h)$:\n\n$$H^{(i)}_j = (H^{(i-1)}_j + \\mathrm{state}_j) \\bmod 2^{64} \\quad (j=0,\\dots,7)$$\n\nUnlike `SHA-384` (which uses distinct initial values and truncates to 384 bits), SHA-512 outputs all eight 64-bit registers.",
    "usage": "No parameters. Enter UTF-8 text and `run` to compute the `128`-character lowercase hexadecimal `512`-bit digest. Forward-only hash; cannot be inverted directly.",
    "tips": [
      "A 128-hex digest can also come from `Whirlpool`, `BLAKE2b-512`, or `SHA3-512`—verify against test vectors or algorithm headers.",
      "Plain `SHA-512(secret || message)` is susceptible to Merkle–Damgård length extension; prefer `HMAC-SHA512` or `SHA-512/256`.",
      "For password hashing use dedicated slow/memory-hard KDFs rather than raw SHA-512."
    ],
    "aka": [
      "SHA-512",
      "SHA512",
      "SHA-2 512",
      "FIPS 180-2 SHA-512",
      "FIPS 180-4 SHA-512",
      "512-bit hash",
      "Secure Hash Algorithm 512",
      "sha512sum",
      "128-hex digest",
      "SHA-512 digest",
      "SHA2-512",
      "NIST SHA-512"
    ]
  },
  "simplesub": {
    "usage": "Parameter `subMode` offers two modes: `table` (default) takes a 26-distinct-letter permutation `key` (default `AJPCZWRLFBDKOTYUQGENHXMIVS`) while preserving case; `bytes` maps arbitrary parallel `plaintext` → `ciphertext` character strings with optional `ignoreCase`. Bidirectional `encode`/`decode`; requires a known key (use dedicated cryptogram/frequency tools for blind cracking)."
  },
  "skipCipher": {
    "usage": "Parameters: `skip` (stride $s$, must satisfy $\\gcd(s, N) = 1$), `start` (0-based starting index, default `0`), and `chars` (`alnum` keeps only letters and digits; `all` keeps spaces and punctuation too). Bidirectional `encode`/`decode`; keep `chars` identical across both directions because it changes $N$ and coprimality.",
    "tips": [
      "Recognition: pure transposition preserving exact letter frequencies and index of coincidence, with regularly interleaved letters.",
      "Non-coprime strides raise a hard error rather than silently dropping uncovered positions.",
      "Switching `chars` between `alnum` and `all` alters $N$ and coprimality—test both if a stride is rejected.",
      "Security boundary: at most $N \\cdot \\varphi(N)$ key states, trivially broken by crib or stride enumeration; for CTF and education only."
    ],
    "aka": [
      "Skip cipher",
      "skip transposition",
      "jump cipher",
      "fixed stride transposition",
      "equidistant reading",
      "chiffre par saut",
      "saut cipher",
      "stride cipher",
      "decimation cipher",
      "step transposition",
      "coprime stride cipher",
      "periodic skip cipher"
    ]
  },
  "solitaire": {
    "what": "**Solitaire (Pontifex) Playing-Card Stream Cipher**: a pencil-and-paper stream cipher designed by **Bruce Schneier** (`1999`) for **Neal Stephenson**'s novel *Cryptonomicon*, using a `54`-card deck (52 suited cards plus Jokers A and B) as a keystream generator.",
    "usage": "Optional alphabetic `key` passphrase keys the initial deck from standard sorted order `1..52, A, B` (blank uses the unkeyed ordered deck). Bidirectional `encode`/`decode` over letters only. **Scope note**: does not accept an arbitrary custom 54-card permutation string directly."
  },
  "spectrogram": {
    "what": "**Audio Spectrogram (STFT)**: descending from the **Bell Labs** sound spectrograph (`1940s`, Ralph Potter's *Visible Speech*, `1946`) and **Cooley–Tukey FFT** (`1965`), this offline tool renders WAV PCM audio into a PNG spectrogram to expose text or images painted into the frequency domain.",
    "usage": "Drop a WAV file (or paste hex/base64/dataURL) and configure `fftSize` (`256`/`512`/`1024`/`2048`), `channel` (`0` = left), `dbFloor` (default `80` dB), and `previewMinutes` (`0` = full file). Read-only analysis outputting a PNG dataURL; **scope note**: parses PCM WAV only (not MP3/OGG/FLAC) with a linear frequency axis."
  },
  "spoon": {
    "what": "**Spoon esoteric language**: created by **Steven Goodwin** (`1998`), encoding the 8 instructions of Urban Müller's **Brainfuck** (`1993`) with a Huffman-style binary prefix code so programs become compact `0`/`1` bitstreams.",
    "usage": "No parameters, bidirectional `encode`/`decode`: `encode` converts Brainfuck source into Spoon bits; `decode` strips non-`0`/`1` characters and greedily restores Brainfuck source (silently consuming Debug `00101110`, while `EXIT` `00101111` is not implemented). **Scope note**: syntax transpiler only—chain into `brainfuck` to execute."
  },
  "tapCode": {
    "usage": "Parameters: `merge` (`ij` default merging `I/J`, or `kc` historic POW `K→C`) and `compat` (concatenate digit pairs without spaces, e.g. `2315313134`). Bidirectional `encode`/`decode`. **Format scope**: encodes and decodes 2-digit `1`–`5` coordinates rather than dot-group strings (`. .... . ...`)."
  },
  "threeSquare": {
    "what": "**Three-Square Cipher**: a classical homophonic polygraphic substitution in the multi-square Polybius tradition descending from **Félix-Marie Delastelle** (`1902`), using three keyed `5×5` grids to expand every plaintext digraph (2 letters) into a ciphertext trigraph (3 letters, +50% length).",
    "usage": "Parameters: `key1`, `key2`, `key3` (default `ONE`, `TWO`, `THREE`), 25-letter reduction `alphabet` (`noz` drops `Z`, `ij` merges `I`/`J`, `noq` drops `Q`), and deterministic homophone selector `pick` (`rotate` cycles by group index mod 5; `top` takes index 0—replacing true randomness for reproducible testing). Output order is fixed to `1-3-2` (square 1, intersection square 3, square 2), and odd-length plaintext pads with `X`."
  },
  "trifid": {
    "usage": "Enter the full `27`-distinct-character cube alphabet in `key` (default `ABCDEFGHIJKLMNOPQRSTUVWXYZ.`; short keywords are not auto-expanded) and block `period` (default `5`). Bidirectional `encode`/`decode`."
  },
  "trilitere": {
    "what": "**Trilitère (Triliteral Cipher)**: the ternary counterpart to **Francis Bacon**'s `1605` biliteral cipher—with Renaissance variants recorded by Cardano (`1550`), Vigenère (`1586`), Wilkins (`1641`), and Friderici (`1685`)—mapping `26` letters plus space onto the $3^3 = 27$ three-symbol trigrams.",
    "usage": "Parameters: `variant` chooses `base3` (`space = CCC`, default) or `base3space` (`space = AAA`); `symbols` sets the three distinct characters (default `ABC`, e.g. `123` or `012`). Encode drops non-`A-Z`/non-space characters; decode accepts optional whitespace between trigrams (e.g. `ABA AAC BBC`), requires a multiple-of-3 symbol count, and raises explicit errors on invalid characters.",
    "tips": [
      "Recognition: exactly three distinct symbols (letters, digits, or three typographic styles) in roughly balanced counts, total length divisible by 3.",
      "Like Bacon's cipher, trigrams can be steganographically hidden across three typefaces or formatting styles.",
      "Scope note: only the two strictly bijective base-3 tables (`base3` and `base3space`) are implemented; historical Friderici, Cardano, Vigenère, and Wilkins tables are intentionally omitted due to conflicting printings with repeated trigrams.",
      "Security boundary: monoalphabetic trigram substitution, vulnerable to standard frequency analysis—for CTF and study only."
    ],
    "aka": [
      "Trilitère",
      "triliteral cipher",
      "ternary cipher",
      "trigram substitution",
      "abc trigram code",
      "ternary alphabet",
      "triliteral substitution",
      "Bacon ternary variant",
      "base-3 letter cipher",
      "chiffre trilitere",
      "trifid alphabet",
      "3-symbol substitution"
    ]
  },
  "twinHex": {
    "tips": [
      "Ciphertext length is always a multiple of 3 using lowercase `0-9a-z` and right-padding spaces; preserve spaces verbatim before decoding.",
      "Despite the name \"Twin-Hex\", indices (`0..9215`) are encoded in **base-36**, not hexadecimal.",
      "Because odd-length plaintexts pad with a space and no original length is stored, `\"a\"` and `\"a \"` encode identically and decode with the trailing space preserved."
    ]
  },
  "twosquare": {
    "what": "**Two-Square Cipher (Double Playfair)**: a reciprocal digraphic substitution extending **Charles Wheatstone**'s `1854` Playfair cipher to two keyed `5×5` squares (used operationally in WWI/WWII military field systems such as the German *Doppelkastenschlüssel*).",
    "principle": "Two keyed `5×5` squares are arranged either `vertical` (top/bottom) or `horizontal` (left/right). Locate $a$ in square 1 at $(r_1, c_1)$ and $b$ in square 2 at $(r_2, c_2)$:\n\n- **Vertical**: if $c_1 = c_2$, output $(a, b)$ **unchanged**; otherwise output $S_1[r_1][c_2],\\, S_2[r_2][c_1]$.\n- **Horizontal**: if $r_1 = r_2$, output $(a, b)$ **unchanged**; otherwise output $S_1[r_2][c_1],\\, S_2[r_1][c_2]$.\n\nBecause opposite-corner lookup is symmetric, `encode` and `decode` are identical. **Dialect disclosure**: follows the Wikipedia/ACA unchanged same-column/same-row rule (some implementations swap $(b, a)$ instead), supports `ij` and `noq` alphabets only (not omit-W/omit-Z), and pads odd-length inputs with `X`.",
    "usage": "Set `key1`, `key2`, `orientation` (`vertical` default or `horizontal`), and `alphabet` (`ij` or `noq`). Strictly reciprocal; check same-line handling and omitted-letter conventions when interoperating with external ciphertexts."
  },
  "unicodeEscape": {
    "what": "**Unicode Escape**: converts text to and from source-code **Unicode** (Unicode Consortium, `1991`) escape syntaxes—`\\uXXXX` (plus ES6 `\\u{X}` on decode), legacy `%uXXXX`, `U+XXXX`, and HTML hex numeric references `&#xXXXX;` (`fmt=hex`).",
    "principle": "Each character is formatted from its Unicode code point using `padding` (4–8) hex digits. In `uXXXX` and `%u` modes, supplementary characters above `U+FFFF` (such as emoji) are split into UTF-16 surrogate pairs (`😀` → `\\uD83D\\uDE00`), whereas `U+` and `hex` (`&#xXXXX;`) emit the full scalar code point directly. On `decode`, valid surrogate pairs are recombined while lone surrogates remain untouched.",
    "usage": "Choose `encode` or `decode`. On `encode`, select `fmt` (`uXXXX`, `%u`, `U+`, or `hex` which outputs `&#xXXXX;`), `encodeAll` (`true` escapes every character; `false` leaves printable ASCII `0x20`–`0x7E` verbatim while escaping controls and non-ASCII), `padding` (`4`–`8`, default `4`), and `upperHex` (default `true`). Decode automatically handles all four syntaxes plus ES6 `\\u{X}`."
  },
  "unixTime": {
    "what": "**Unix Timestamp ↔ ISO 8601**: bidirectional conversion between **POSIX / Unix** epoch time (established at Bell Labs by Ken Thompson & Dennis Ritchie, `1971`, epoch `1970-01-01T00:00:00Z`) and **ISO 8601** (`1988`) / **RFC 3339** strings across seconds, milliseconds, microseconds, and nanoseconds.",
    "principle": "Measured from `1970-01-01T00:00:00Z` (negative values supported for pre-1970 dates) at scales `sec` ($1$), `ms` ($10^3$), `us` ($10^6$), and `ns` ($10^9$).\n\n**Auto-detection boundary**: on `decode`, `unit=auto` checks $|t| < 10^{10}$ (`sec`), $|t| < 10^{13}$ (`ms`), and treats everything larger as **microseconds (`us`)**—it does **not** auto-detect 19-digit nanoseconds (select `unit=ns` explicitly or it will decode to year ~52000). On `encode`, `auto` defaults to `sec`.",
    "usage": "Parameters: `unit` (`auto`, `sec`, `ms`, `us`, `ns`), `treatAsUTC` (interpret timezone-less input strings as UTC when `true`, or local timezone when `false`), and `showParsed` (append a human-readable UTC timestamp in parentheses on `encode`). Decode always emits ISO 8601 UTC (`Z`); for arbitrary timezone offsets use `tzConvert` (no IANA city-zone database built in)."
  },
  "url": {
    "what": "**URL Percent-Encoding**: defined in **IETF RFC 1738** (`1994`) and standardized in **RFC 3986 §2.1** (`2005`), encoding non-unreserved UTF-8 bytes inside URIs as `%XX` triplets (with `+` for space in `application/x-www-form-urlencoded` queries).",
    "usage": "Choose `encode` or `decode`. On `encode`, `mode` selects: `standard` (default, `encodeURIComponent` keeping `A-Za-z0-9_.!~*'()-`), `full` (additionally percent-encodes `! * ' ( )` to match the strict RFC 3986 unreserved set `A-Za-z0-9_.~-`—ASCII letters and digits remain unencoded), or `plus` (`full` plus `%20` → `+`). Decode restores both `%XX` and `+` spaces."
  },
  "uuencode": {
    "what": "**UUencode (Unix-to-Unix Encoding)**: written by **Mary Ann Horton** for **4.0BSD** (`1980`, later standardized in **POSIX.1**) to carry binary files over 7-bit Unix mail and Usenet prior to Base64.",
    "usage": "Select `decode` to unpack either a full `begin ... end` block or bare data lines (accepting both space `0x20` and backtick <code class=\"edu-code\">&#96;</code> for zero). On `encode`, `compat=false` (default) wraps output in `begin 644 - ... end` using space `0x20` for zero 6-bit groups, while `compat=true` emits bare data lines only and replaces every space with backtick <code class=\"edu-code\">&#96;</code> (`0x60`) to survive whitespace trimming."
  },
  "varint": {
    "what": "**VarInt (ULEB128 / Protobuf ZigZag)**: variable-length integer coding combining **DWARF**'s Little-Endian Base-128 (**ULEB128**, `1992`–`1993`) with **Google Protocol Buffers** (`2008`) **ZigZag** signed encoding, powered by arbitrary-precision `BigInt`.",
    "principle": "Unsigned mode (`signed=false`) implements standard **ULEB128**: low-order 7-bit groups are packed little-endian with bit 7 as the continuation flag (`1` = more bytes follow, `0` = final byte).\n\nSigned mode (`signed=true`) applies **Protobuf ZigZag** ($n \\ge 0 \\mapsto 2n,\\; n < 0 \\mapsto -2n-1$, sending `0→0, -1→1, 1→2, -2→3`) before ULEB128.\n\n**Dialect disclosure**: signed mode implements **Protobuf `sint32`/`sint64` ZigZag**, **not** DWARF/WebAssembly two's-complement **SLEB128** (where `-1` encodes as `7f` instead of `01`).",
    "usage": "Toggle `signed` (`false` = ULEB128, rejects negatives; `true` = Protobuf ZigZag + ULEB128). Encode takes a decimal integer and outputs hex bytes; decode takes hex bytes with the matching `signed` flag. Do not use ZigZag mode to decode DWARF/WASM two's-complement SLEB128 negative integers."
  },
  "verhoeff": {
    "what": "**Verhoeff Check-Digit Algorithm**: invented by Dutch mathematician **Jacobus Verhoeff** in his `1969` PhD thesis (*Error Detecting Decimal Codes*), using the non-abelian dihedral group $D_5$ to catch 100% of single-digit errors and 100% of adjacent transpositions (including `09↔90`, which Luhn misses).",
    "usage": "Select `mode`: `validate` (checks string and prints expected check digit), `generate` (appends check digit as clean digits), or `strip` (validates and removes check digit). Ignores spaces/hyphens; does not implement single-missing-digit recovery."
  },
  "wabun": {
    "what": "**Wabun Code (Japanese Morse / 和文モールス符号)**: developed in Meiji-era Japan during the `1870s` (following the `1869` arrival of Western telegraphy) to transmit Japanese kana syllables in dot-dash Morse signals.",
    "usage": "No parameters, bidirectional `encode`/`decode`: `encode` converts hiragana or katakana (normalizing via NFD so dakuten/handakuten become separate marks) into space-separated dot-dash codes (` / ` between words); `decode` restores katakana with NFC voiced composition. **Input boundary**: accepts Japanese kana directly—Latin romaji strings (e.g. `DE-KO-DE`) are not auto-transliterated."
  },
  "whitespace": {
    "what": "**Whitespace**: an esoteric stack-machine programming language created by **Edwin Brady** and **Chris Morris** at the University of Durham (`April 1, 2003`), where only `Space` (`S`), `Tab` (`T`), and `LF` (`N`) are syntactic tokens while all visible characters act as comments (distinct from `SNOW` whitespace steganography)."
  },
  "x509Parse": {
    "what": "**X.509 Certificate Parser**: parses PEM or DER-hex public-key certificates per **ITU-T X.509** (`1988`, v3 `1996`) and **IETF RFC 5280** (`2008`), extracting version, serial number, issuer/subject DNs, validity window, public key parameters, extensions, and signature fields.",
    "usage": "Paste a PEM or DER-hex certificate and configure `output` (`report` default, `publicKeyPem`, or `publicKeyDerHex`), `bundleMode` (summarize multi-certificate PEM bundles), and optional `at` reference timestamp for expiry checks. **Scope note**: structural parser only—does not cryptographically verify signatures or CA trust chains."
  },
  "xor": {
    "what": "**XOR Repeating-Key Cipher**: built on the Boolean exclusive-OR operator (**George Boole**, `1854`; applied to teleprinter encryption by **Gilbert Vernam**, `1917`), supporting standard self-inverse repeating-key XOR as well as differential, cascade, and null-preserving modes.",
    "usage": "Parameters: `key`, `keyEnc` (`utf8`/`hex`/`base64`/`latin1`), `scheme` (`Standard` default, `Input differential`, `Output differential`, or `Cascade`), and `nullPreserving` (leaves `0x00` bytes and bytes equal to the key byte unchanged, common in shellcode/malware obfuscation). Input/output byte views control message formatting while `outEnc` stays valid for recipes/scripts."
  },
  "zipBrute": {
    "what": "**ZIP Weak-Password Brute Force (ZipCrypto)**: tests passwords against legacy PKWARE **ZipCrypto** archives (designed by **Phil Katz**, `1989`; known-plaintext cryptanalysis published by Biham & Kocher, `1994`) using built-in/custom wordlists and numeric masks up to 6 digits. Verifies the 12-byte header only without extracting files.",
    "tips": [
      "Frequent CTF misc scenario: check weak numeric PINs or small custom dictionaries quickly in-browser; for large keyspaces extract hashes with `zip2john` and run offline GPU crackers (`hashcat -m 17200..17230` or John the Ripper).",
      "Supports legacy PKWARE ZipCrypto only; WinZip AES-encrypted ZIP archives are out of scope.",
      "6 digits = 1,000,000 candidates (hard browser cap to avoid freezing the UI).",
      "If you possess at least 12 bytes of known plaintext for any file inside a ZipCrypto archive, use the toolbox's `bkcrack` op to recover the internal keys directly.",
      "Checking only the 12-byte encryption header carries a theoretical $1/256$ false-positive rate—always confirm hits by extracting the archive."
    ]
  },
  "zipCommentExtract": {
    "what": "**ZIP Comment Extractor**: read-only parser following **Phil Katz**'s `1989` **PKWARE ZIP** specification (`APPNOTE.TXT` §4.3.16 and §4.3.7) to recover both the EOCD archive comment and every per-entry central-directory comment (`unzip -z` omits entry comments), automatically correcting relative offsets in concatenated image+ZIP polyglots (does not edit archives or parse ZIP64).",
    "aka": [
      "zip comment",
      "zip comment extract",
      "zip archive comment",
      "EOCD comment",
      "central directory comment",
      "zip entry comment",
      "zip notes",
      "zip metadata",
      "zip comment reader",
      "APPNOTE comment",
      "unzip -z comment",
      "zip file comment"
    ]
  },
  "zlibCodec": {
    "what": "**Zlib Compress / Decompress (RFC 1950)**: lightweight lossless stream wrapper designed by **Jean-loup Gailly** and **Mark Adler** (`1995`, standardized in **IETF RFC 1950**, `1996`), framing RFC 1951 **DEFLATE** data with a 2-byte header and a 4-byte **Adler-32** checksum trailer (used in PNG `IDAT`, Git objects, and network protocols).",
    "usage": "Parameters: `inputEnc` (`auto`/`hex`/`base64`/`utf8`), `toFile` (export binary output as file), and `compressionType` (`Dynamic Huffman Coding` default, `Fixed Huffman Coding`, or `None (Store)`). Bidirectional `encode`/`decode`; use `deflate` for headerless raw DEFLATE or `gzip` for `1F 8B` GZIP streams."
  }
};
