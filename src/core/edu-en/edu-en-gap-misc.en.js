/*
 * edu-en-gap-misc.en.js — English educational cards for all 61 remaining
 * operations across fancy, filefmt, image, archive, data, cn, analysis,
 * stegoText, stegoFile, forensic, and audio categories.
 * Pure data module: no imports, no side effects.
 */
export default {
  pawnshop: {
    what: "Pawnshop Cipher encodes each character's decimal UTF-16 code unit digits using classic Chinese pawnshop ledger characters whose protruding vertical strokes count from 0 to 9.",
    principle:
      "Traditional Chinese pawnshop bookkeeping disguised prices using characters with an unambiguous count of strokes extending outside enclosed boxes, mapping digits 0 through 9 to specific stroke patterns (0 = fully enclosed box characters, 1 = single top protrusion, 2 = vertical piercing stroke, up to 9 = stacked horizontal bars).\n\n" +
      "On `encode`, each character's decimal code point (`char.charCodeAt(0)`) is mapped digit-by-digit into representative ledger characters separated by spaces. On `decode`, each space-separated group is converted back to decimal digits and decoded via `String.fromCharCode`.",
    usage:
      "Select `encode` to convert text into space-separated pawnshop characters, or `decode` to recover text from pawnshop tokens (separated by whitespace). No parameters are required.",
    examples: [
      {
        in: "0123",
        param: "dir=encode",
        out: "工井 工圭 果目 果由",
        desc: "Encodes ASCII characters `'0'`..`'3'` (codes `48`..`51`) into pawnshop digit groups",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "工井 工圭 果目 果由",
        param: "dir=decode",
        out: "0123",
        desc: "Decodes pawnshop character groups back to ASCII `'0123'`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Multiple Chinese characters map to the same digit (for instance several 6-stroke variants all equal `6`), so decoding is many-to-one.",
      "Space separation marks character code boundaries; unspaced inputs decode as a single multi-digit code point.",
      "If decoded values look like letters (`65..90`, `97..122`), check whether ASCII decimal codes were used.",
    ],
    aka: [
      "Pawnshop cipher", "Dangpu cipher", "Chinese pawnshop code", "ledger stroke cipher",
      "protruding stroke cipher", "Chinese digit substitution", "pawnshop encoding", "Dangpu mima",
      "Chinese CTF cipher", "stroke-count digits",
    ],
  },

  shzyhxjzg: {
    what: "Core Socialist Values Encoding maps arbitrary UTF-8 text into sequences of the 12 classic two-character Chinese civic terms via variable-prefix base-12 encoding.",
    principle:
      "Input text is first converted into uppercase UTF-8 hexadecimal nibbles (`0..9, A..F`). Each nibble is represented in a 12-symbol system where values `0..9` map directly to the first 10 two-character tokens (indices `0..9`), while values `10..15` (`A..F`) emit a prefix token (`10` or `11`) followed by `(nibble - 10)` or `(nibble - 6)` (similar to `duo` variable-length prefixing).\n\n" +
      "Decoding reverses the token lookup (`2` characters per token), resolves `10`/`11` prefixes back to nibbles `A..F`, reconstructs the UTF-8 byte array, and decodes UTF-8 text.",
    usage:
      "Select `encode` to transform text into Chinese civic value phrases, or `decode` to recover the original UTF-8 text. No parameters are needed.",
    examples: [
      {
        in: "hi",
        param: "dir=encode",
        out: "公正爱国公正敬业",
        desc: "Encodes `'hi'` (`0x68 0x69`) into the corresponding Core Socialist Values tokens",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "公正爱国公正敬业",
        param: "dir=decode",
        out: "hi",
        desc: "Decodes the token sequence back into `'hi'`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Recognizing any subset of the 12 two-character civic value terms immediately identifies this encoding.",
      "Encoding is strictly deterministic and lossless for arbitrary UTF-8 strings.",
      "Whitespace between tokens is ignored during decoding.",
    ],
    aka: [
      "Core Socialist Values encoding", "SHZYHXJZG", "12 Chinese civic values cipher", "Chinese values codec",
      "base-12 Chinese cipher", "duo hex Chinese cipher", "socialist values decoder", "Chinese CTF text encoding",
      "hex-to-values encoding", "Values cipher",
    ],
  },

  chinaStroke: {
    what: "Chinese Stroke Cipher encodes each character's decimal Unicode code point digit $d \\in [0, 9]$ into a Chinese character having exactly $d + 1$ brush strokes.",
    principle:
      "On `encode`, the plaintext is converted into space-separated decimal Unicode code points (`ch.codePointAt(0)`). Each decimal digit $d$ is replaced by a randomly chosen Chinese character from a 3,471-character stroke table whose stroke count equals $d + 1$ (since 0 strokes cannot form a character, `1..10` strokes map to digits `0..9`).\n\n" +
      "On `decode`, each character is looked up in the stroke dictionary to recover digit `strokes - 1`, preserving spaces as code-point boundaries, and each decimal group is converted back with `String.fromCodePoint`.",
    formulas: [
      {
        tex: "d = \\mathrm{strokes}(c) - 1 \\in \\{0, 1, \\dots, 9\\}, \\quad \\mathrm{codepoint} = \\mathrm{int}(\\mathrm{digits}_i)",
        caption: "Stroke count to decimal digit mapping for Unicode code-point reconstruction",
      },
    ],
    usage:
      "Select `encode` to generate a random stroke-equivalent Chinese character sequence from text, or `decode` to recover the original text deterministically from space-delimited stroke-encoded words.",
    examples: [
      {
        in: "二乙已 十乙独 爿乡 俳苦 又乙仅 几也幻 丌乙一勹币",
        param: "dir=decode",
        out: "fl ag{中",
        desc: "Decodes stroke-count groups (`strokes - 1`) into decimal Unicode code points",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Because `encode` chooses randomly among characters sharing the same stroke count, re-encoding the same plaintext produces visually different but functionally identical ciphertexts.",
      "Spaces between Chinese character groups separate individual Unicode code points; keep them intact when copying.",
      "Characters outside the 3,471-character stroke table pass through unchanged.",
    ],
    aka: [
      "Chinese stroke cipher", "stroke count encoding", "Hanzi stroke cipher", "chinafont cipher",
      "strokes minus one cipher", "Unicode codepoint strokes", "Chinese character stroke code", "bi hua mima",
      "stroke-based decimal cipher", "Chinese CTF stroke decoder",
    ],
  },

  suiyue: {
    what: "Suiyue Cipher is a passphrase-authenticated encryption scheme combining PBKDF2-HMAC-SHA256, HKDF, AES-CTR, and ChaCha20-Poly1305, rendered as water-radical Chinese characters.",
    principle:
      "Plaintext is compressed with `deflate`, encrypted with AES-256-CTR (using an 8-byte random nonce), and wrapped with ChaCha20-Poly1305 AEAD (12-byte random nonce + 16-byte authentication tag).\n\n" +
      "Both 32-byte keys are derived from a 16-byte random salt and passphrase via 500,000-iteration PBKDF2-HMAC-SHA256 followed by HKDF-Extract/Expand (`\"AES-CTR\"` and `\"ChaCha20\"`). The binary payload `salt || nonce || ct || tag` is Base64-encoded and mapped character-by-character to Chinese characters bearing the three-dot water radical (`U+6C35`) (or kept as Base64 when `rawBase64` is enabled).",
    formulas: [
      {
        tex: "K_{\\mathrm{AES}}, K_{\\mathrm{ChaCha}} = \\mathrm{HKDF}\\bigl(\\mathrm{PBKDF2}_{500000}(\\mathrm{pwd}, \\mathrm{salt})\\bigr)",
        caption: "Two-stage key derivation for Suiyue double-layer AEAD encryption",
      },
    ],
    usage:
      "Select `encode` or `decode` and enter `password` (leaving `password` blank uses the built-in default hex key). Toggle `rawBase64` to output/expect standard Base64 instead of water-radical Chinese characters.",
    examples: [
      {
        in: "涔潬湔湚涔澹滵汷濗濴汥濔涃渔湚瀫洝溽渔淋泽汽瀌湂湂溃湋滍溽汦涫漑渔漋泑汮渔涃汤汮潬汤汽滦濈汷洛泽溢涃涷瀹濔灡澻洧涔湋涃溽瀹洴浡泑濈汁瀌洴汤瀣汤潇洦泳洧浡洦涷灡汈洴溿涔泳泄洦泄漙浡洴淃潬溕泄溕漛",
        param: "dir=decode, password=demo",
        out: "flag{suiyue}",
        desc: "Decrypts and authenticates a Suiyue water-radical ciphertext under passphrase `demo`",
        run: { dir: "decode", params: { password: "demo", rawBase64: false }, match: "exact" },
      },
    ],
    tips: [
      "A dense block of water-radical Chinese characters almost always points to Suiyue (distinct from other Chinese text encodings).",
      "If decryption fails with an authentication error, verify whether the challenge used an empty password (built-in default) or a custom passphrase.",
      "Do not confuse Suiyue (water-radical AEAD ciphertext) with unrelated meme encodings.",
    ],
    aka: [
      "Suiyue cipher", "water radical cipher", "Suiyue AEAD", "Chinese water-radical encryption",
      "PBKDF2 ChaCha20 AES-CTR cipher", "Suiyue decrypt", "Suiyue encrypt", "Chinese AEAD steganography",
      "Base64 to Hanzi AEAD", "Suiyue passphrase cipher",
    ],
  },

  mirrorLetters: {
    what: "Mirror Letters swaps Latin letters and paired brackets with horizontally flipped Unicode lookalike glyphs (such as `a` to `ɒ`, `E` to `Ǝ`, and `b` to `d`) to create mirror-writing text.",
    principle:
      "Each character is mapped through a one-to-one lookup table built from Unicode reversed/turned characters (`Ǝ`, `Ɔ`, `Я`, `ɒ`, `ɘ`, `ɿ`, `ʞ`, etc.), geometric mirror pairs (`b`/`d`, `p`/`q`), symmetric invariants (`A`, `H`, `I`, `M`, `O`, `T`, `U`, `V`, `W`, `X`, `Y`, `l`, `o`, `v`, `w`, `x`), and five mirrored punctuation pairs (`()`, `[]`, `{}`, `<>`, `/\\`).\n\n" +
      "Digits and unmapped symbols remain unchanged, and `encode` and `decode` are strict inverses.",
    usage:
      "Select `encode` to convert normal text into mirrored Unicode glyphs or `decode` to restore mirrored text back to standard Latin letters. No parameters are required.",
    examples: [
      {
        in: "Hello World",
        param: "dir=encode",
        out: "Hɘllo Woɿlb",
        desc: "Mirrors Latin letters horizontally while keeping symmetric `H`, `l`, `o`, `W` unchanged",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "Hɘllo Woɿlb",
        param: "dir=decode",
        out: "Hello World",
        desc: "Restores horizontally mirrored Unicode glyphs back to ASCII",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Notice this is horizontal left-right mirroring (like Leonardo da Vinci's mirror script), not 180-degree upside-down flip text.",
      "If a mirrored challenge string also reads backward right-to-left, combine `mirrorLetters` with `reverse`.",
      "Digits `0-9` have no Unicode horizontal mirror counterparts and stay unchanged.",
    ],
    aka: [
      "Mirror letters", "mirror writing", "horizontally flipped text", "Unicode mirror cipher",
      "specular writing", "reversed glyph substitution", "da Vinci mirror script", "mirror text decoder",
      "backwards glyphs", "Unicode lookalike mirror",
    ],
  },

  hieroglyphs: {
    what: "Egyptian Hieroglyphs (Manuel de Codage) maps Latin letters to and from Egyptian uniliteral hieroglyph Unicode characters (`U+13000..U+1342F`) using the standard 20-letter encoding alphabet.",
    principle:
      "In the Egyptological Manuel de Codage (MdC) uniliteral subset, 20 Latin letters (`A, B, D, F, G, H, I, K, L, M, N, P, Q, R, S, T, W, X, Y, Z`) map 1-to-1 to single-consonant hieroglyphs (for example `A -> 𓄿`, `S -> 𓋴`, `N -> 𓈖`).\n\n" +
      "Following standard uniliteral conventions, letters `C, E, J, O, U, V` have no uniliteral glyph and raise an explicit error on `encode`; `decode` accepts 30 glyphs (including standard MdC variants) and normalizes output to uppercase.",
    usage:
      "Select `encode` to convert supported A-Z text into Egyptian hieroglyphs, or `decode` to translate uniliteral hieroglyphs back into uppercase Latin letters. Non-letter punctuation and spaces pass through unchanged.",
    examples: [
      {
        in: "SPHINX",
        param: "dir=encode",
        out: "𓋴𓊪𓉔𓇋𓈖𓐍",
        desc: "Encodes `SPHINX` into six Egyptian uniliteral hieroglyphs",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "𓄿𓈖𓎡𓉔",
        param: "dir=decode",
        out: "ANKH",
        desc: "Decodes the four hieroglyphs for `ANKH` back to uppercase Latin letters",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Letters `C, E, J, O, U, V` cannot be encoded under strict MdC uniliteral rules; avoid them or substitute phonetic equivalents manually.",
      "Variant glyphs such as `𓏭`/`𓇌` (`Y`) and `𓋴`/`𓈙` (`S`) are handled transparently during decoding.",
      "Non-letter characters and braces (such as `{...}`) pass through untouched.",
    ],
    aka: [
      "Egyptian hieroglyphs", "Manuel de Codage", "MdC uniliterals", "hieroglyph cipher",
      "Gardiner uniliteral signs", "ancient Egyptian substitution", "hieroglyphic decoder", "U+13000 hieroglyphs",
      "Egyptology alphabet", "hieroglyphs to text",
    ],
  },

  sga: {
    what: "Standard Galactic Alphabet (SGA) translates A-Z Latin letters to and from the 26-symbol Unicode adaptation popularized by Commander Keen, Quake 4, and Minecraft's enchanting table.",
    principle:
      "Originating in the 1990 game Commander Keen, SGA is a simple monoalphabetic substitution of 26 alien symbols for `A-Z` (digits `0-9` are not translated). Because SGA has no official Unicode block, this codec uses the widespread community Unicode representation (`A -> ᔑ`, `B -> ʖ`, `C -> ᓵ`, ..., `U -> ℸ̣`, `X -> ∴̇`, `Z -> ||`).\n\n" +
      "Characters that collide with literal SGA symbols (`!`, `|`, `/`, etc.) are backslash-escaped on `encode`, and `decode` tolerates bare `ℸ`/`∴` lacking combining dots.",
    usage:
      "Select `encode` to convert A-Z letters into SGA Unicode tokens or `decode` to restore SGA text to uppercase Latin letters. No parameters are required.",
    examples: [
      {
        in: "FLAG",
        param: "dir=encode",
        out: "⎓ꖎᔑ⊣",
        desc: "Encodes `FLAG` into Standard Galactic Alphabet symbols",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "⎓ꖎᔑ⊣",
        param: "dir=decode",
        out: "FLAG",
        desc: "Decodes SGA symbols back to uppercase `FLAG`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "If copy-pasting SGA text from web pages strips combining marks on `U` (`ℸ̣`) or `X` (`∴̇`), `decode` still recognizes bare `ℸ` and `∴`.",
      "Digits `0-9` are never translated by SGA and remain literal.",
      "In Minecraft CTFs, enchantment table screenshots or Unicode strings starting with `ᔑʖᓵ` are classic SGA clues.",
    ],
    aka: [
      "Standard Galactic Alphabet", "SGA cipher", "Minecraft enchanting table", "Commander Keen alphabet",
      "galactic cipher", "alien alphabet Minecraft", "SGA Unicode decoder", "enchantment table letters",
      "Quake 4 SGA", "galactic substitution",
    ],
  },

  occult: {
    what: "Occult Alphabets implements four historical Renaissance cipher alphabets: Theban (Trithemius 1518), Lunaire (Leandro Katz 1978), Celestial, and Malachim (Agrippa 1531).",
    principle:
      "The four modes capture the exact structural mappings of each alphabet: " +
      "`theban` is the 24-symbol Witches' alphabet merging `J -> I` and `V/W -> U`; " +
      "`lunaire` is the 27-slot moon-phase alphabet normalizing Spanish `Ñ -> N`; " +
      "`celestial` and `malachim` use Agrippa's Hebrew-derived transliteration (`A -> א`, `B -> ב`, `C/G -> ג`, `I/J/Y -> י`, `F/U/V/W -> ו`, etc.), where `X` has no mapping and errors, while decoding maps `ג -> C`, `ו -> F`, `י -> I` due to 22-to-26 many-to-one collapse.",
    usage:
      "Choose `alphabet` (`theban`, `lunaire`, `celestial`, or `malachim`) and run `encode` or `decode` on your text.",
    examples: [
      {
        in: "CELESTIAL",
        param: "dir=encode, alphabet=celestial",
        out: "גהלהשתיאל",
        desc: "Transliterates `CELESTIAL` into its 9 Hebrew-backed Celestial symbols",
        run: { dir: "encode", params: { alphabet: "celestial" }, match: "exact" },
      },
      {
        in: "גהלהשתיאל",
        param: "dir=decode, alphabet=celestial",
        out: "CELESTIAL",
        desc: "Decodes the Celestial Hebrew transliteration back to `CELESTIAL`",
        run: { dir: "decode", params: { alphabet: "celestial" }, match: "exact" },
      },
    ],
    tips: [
      "Because 22 Hebrew letters cover 25 Latin letters in `celestial`/`malachim`, `G` collapses into `C`, `V/W/U` into `F`, and `J/Y` into `I` on decode.",
      "Note that Hebrew letters render right-to-left in browsers even though the underlying character array is in logical left-to-right order.",
      "Theban (`theban`) is widely used in Wicca and mystery-themed puzzles, where graphical runes merge `I/J` and `U/V/W`.",
    ],
    aka: [
      "Occult alphabets", "Theban alphabet", "Celestial alphabet", "Malachim alphabet",
      "Lunaire alphabet", "Witches alphabet", "Agrippa cipher", "Trithemius Theban",
      "angelic script cipher", "Honorius runes",
    ],
  },

  marineFlags: {
    what: "International Maritime Signal Flags encodes and decodes A-Z letters and 0-9 digits under International Code of Signals (ICS) text conventions, including 1st..4th substitute (repeater) flags `k/l/m/n`.",
    principle:
      "Because a ship carries a single set of signal flags, repeating a letter or digit within the same whitespace-delimited hoist group uses substitute (repeater) flags: `k`, `l`, `m`, and `n` repeat the 1st, 2nd, 3rd, and 4th flag in that group (for example `SOS` encodes to `SOk`).\n\n" +
      "When `substitute` is enabled, `encode` replaces repeated flags in positions `0..3` with lowercase `k/l/m/n`, and `decode` expands them back (case-sensitively distinguishing lowercase repeaters `k/l/m/n` from uppercase flags `K/L/M/N`).",
    usage:
      "Toggle `substitute` (`true` by default for ICS repeater flags) and select `encode` or `decode` on space-separated flag groups.",
    examples: [
      {
        in: "SOS",
        param: "dir=encode, substitute=true",
        out: "SOk",
        desc: "Replaces the repeated `S` in `SOS` with first-substitute repeater token `k`",
        run: { dir: "encode", params: { substitute: true }, match: "exact" },
      },
      {
        in: "SOk",
        param: "dir=decode, substitute=true",
        out: "SOS",
        desc: "Expands first-substitute token `k` back to `S`, recovering `SOS`",
        run: { dir: "decode", params: { substitute: true }, match: "exact" },
      },
    ],
    tips: [
      "Repeater tokens are strictly lowercase (`k/l/m/n`); uppercase `K/L/M/N` always represent the literal letters.",
      "Each space-delimited token resets the hoist group index back to 0.",
      "Disable `substitute` if your challenge uses raw letter flags without repeaters.",
    ],
    aka: [
      "Maritime signal flags", "ICS flag code", "nautical flags cipher", "repeater flags",
      "substitute flags k l m n", "international code of signals", "naval signal flags", "ship flag code",
      "ICS cipher", "maritime alphabet",
    ],
  },

  backslashCipher: {
    what: "Backslash Cipher encodes A-Z letters into fixed-length space-separated tokens composed of `|`, `/`, and `\\` characters.",
    principle:
      "Each lowercase letter `a..z` maps deterministically to a 3-character token drawn from `{|, /, \\}` (for example `f -> |/\\`, `l -> /|\\`, `a -> |||`, `g -> |\\|`). Unmapped characters pass through unchanged and tokens are joined by spaces.\n\n" +
      "Decoding splits on spaces and reverses the fixed token table.",
    usage:
      "Select `encode` to turn text into `|/\\` tokens, or `decode` on space-separated tokens to restore lowercase text. No parameters are needed.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "|/\\ /|\\ ||| |\\|",
        desc: "Encodes `flag` into four space-separated backslash/pipe triplets",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "|/\\ /|\\ ||| |\\|",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes the four backslash tokens back to `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Watch shell or JSON escaping when pasting ciphertexts containing backslashes (`\\`).",
      "Unlike `fiveNeedle` (5-char tokens) or `slashPipe` (mixed 1..3-char tokens), `backslashCipher` uses uniform 3-symbol `{|, /, \\}` triplets.",
      "Input letters are lowercased before lookup.",
    ],
    aka: [
      "Backslash cipher", "pipe slash backslash code", "3-char slash cipher", "backslash substitution",
      "vertical bar slash code", "fancy slash encoding", "slash triplet cipher", "CTF backslash code",
      "backslash alphabet", "symbolic substitution cipher",
    ],
  },

  slashPipe: {
    what: "Slash and Pipe Cipher maps A-Z letters into variable-length tokens built from `/`, `\\`, and `|` characters.",
    principle:
      "Using a fixed 26-entry lookup table (`a -> |`, `f -> ||\\`, `g -> |||`, `l -> |\\/`, etc.), `encode` lowercases input text, maps each letter to its `/` and `|` pattern, and joins tokens with single spaces. `decode` reverses the token table back to lowercase letters.",
    usage:
      "Select `encode` to produce slash-and-pipe ciphertext or `decode` to recover plaintext from space-delimited tokens.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "||\\ |\\/ | |||",
        desc: "Encodes `flag` into slash-and-pipe tokens",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "||\\ |\\/ | |||",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes slash-and-pipe tokens back to `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Notice `a` encodes to single-character `|`, differentiating `slashPipe` from `backslashCipher` (all 3-char tokens) and `fiveNeedle` (all 5-char tokens).",
      "Keep single spaces between tokens when decoding.",
      "Unmapped punctuation and digits remain literal.",
    ],
    aka: [
      "Slash and Pipe cipher", "slashPipe", "pipe and slash encoding", "slash pipe substitution",
      "vertical bar cipher", "line symbol cipher", "slash token decoder", "CTF pipe cipher",
      "diagonal bar code", "slash pipe alphabet",
    ],
  },

  abaddonCipher: {
    what: "Abaddon Cipher substitutes letters `a-z` and space with 3-symbol triplets over the character set `{¥, µ, þ}`.",
    principle:
      "With 3 symbols per position and 3 positions ($3^3 = 27$), Abaddon assigns a unique ternary triplet of `¥` (Yen), `µ` (Micro), and `þ` (Thorn) to each of the 26 lowercase Latin letters plus space.\n\n" +
      "Tokens are separated by spaces on `encode` and looked up cleanly on `decode`.",
    usage:
      "Select `encode` to map letters and spaces into `{¥, µ, þ}` triplets, or `decode` to convert space-separated triplets back into lowercase text.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "µµ¥ µ¥¥ ¥¥µ µþþ",
        desc: "Encodes `flag` into four `{¥, µ, þ}` Abaddon triplets",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "µµ¥ µ¥¥ ¥¥µ µþþ",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes Abaddon triplets back into `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Any string built exclusively from `¥`, `µ`, and `þ` in 3-character groups is immediately recognizable as Abaddon.",
      "Watch UTF-8 vs Latin-1 encoding when copying `µ` (`U+00B5`) and `þ` (`U+00FE`) from challenge files.",
      "All 26 letters and space (` `) are covered by the 27 ternary combinations.",
    ],
    aka: [
      "Abaddon cipher", "Yen Micro Thorn cipher", "ternary symbol cipher", "Abaddon decoder",
      "abaddon encoding", "mu yen thorn code", "3-symbol esoteric cipher", "Abaddon substitution",
      "27-entry ternary cipher", "CTF Abaddon code",
    ],
  },

  fiveNeedle: {
    what: "Five-Needle Telegraph Cipher encodes a 20-letter subset into 5-character visual patterns of `/`, `\\`, and `|` representing Cooke and Wheatstone five-needle telegraph deflections.",
    principle:
      "Inspired by the 1837 Cooke and Wheatstone five-needle electric telegraph—where two of five magnetic needles deflected left (`/`), right (`\\`), or stayed vertical (`|`) to point to a letter on a diamond grid—this fixed-table cipher maps 20 supported letters to 5-character tokens.\n\n" +
      "Tokens are space-delimited on `encode` and decoded back via the inverse lookup table.",
    usage:
      "Select `encode` to generate 5-needle deflection tokens or `decode` to recover letters from space-delimited 5-character tokens.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "|/|\\| |||/\\ /|||\\ ||/|\\",
        desc: "Encodes `flag` into four 5-needle telegraph tokens",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "|/|\\| |||/\\ /|||\\ ||/|\\",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes 5-needle telegraph tokens back to `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Every valid Five-Needle token has length 5 and consists of `|`, `/`, and `\\` (with vertical bars for neutral needles).",
      "Historical 5-needle telegraphs omitted letters such as `C, J, Q, U, X, Z`; unsupported characters remain literal.",
      "Reference: Cooke and Wheatstone 1837 Five-Needle Telegraph.",
    ],
    aka: [
      "Five-Needle Telegraph", "Cooke and Wheatstone telegraph", "5-needle cipher", "needle deflection code",
      "historical telegraph cipher", "five needle decoder", "Victorian telegraph alphabet", "diamond grid telegraph",
      "five bar telegraph code", "fiveNeedle",
    ],
  },

  hodorCipher: {
    what: "Hodor Language Cipher encodes 44 characters (letters, digits, and common punctuation) into distinct capitalization and punctuation variations of the word `Hodor`.",
    principle:
      "Each supported character in a 44-entry dictionary maps to a unique `Hodor` token distinguished by case (`HODOR`, `Hodor`, `hodor`, `HoDoR`, etc.) and trailing punctuation (`!`, `?`, `.`, `,`, `!?`), separated by spaces.\n\n" +
      "Decoding splits tokens on spaces and matches each exact capitalization/punctuation pattern back to its original character.",
    usage:
      "Select `encode` to convert text into Hodor-style tokens or `decode` to recover plaintext from space-separated Hodor variations.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "HODOR! Hodor!? HODOR hodor!",
        desc: "Encodes `flag` into four distinct capitalization/punctuation `Hodor` tokens",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "HODOR! Hodor!? HODOR hodor!",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes case-sensitive `Hodor` tokens back to `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Case and punctuation are significant: never normalize case before running `decode`.",
      "Supports 44 characters (26 letters, 10 digits, and punctuation); uppercase letters are lowercased during encoding.",
      "If you see repetitive `Hodor`/`HODOR!`/`hodor!?` text in a CTF, feed it directly here.",
    ],
    aka: [
      "Hodor cipher", "Hodor language", "Hodor encoding", "Game of Thrones cipher",
      "Hodor substitution", "Hodor text decoder", "meme cipher Hodor", "case-variant Hodor",
      "44-char Hodor table", "Hodor!? code",
    ],
  },

  numberPadLines: {
    what: "NumberPadLines encodes 36 alphanumeric characters (`a-z`, `0-9`) as sequences of keypad digit coordinates traced across a standard 1-to-9 numeric keypad.",
    principle:
      "Each lowercase letter or digit corresponds to a multi-digit string tracing a geometric path on a 3x3 numeric keypad (`1..9`), separated by spaces on `encode` and decoded via exact table lookup on `decode`.",
    usage:
      "Select `encode` to turn alphanumeric text into space-delimited keypad digit paths, or `decode` to restore the text from digit groups.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "314547 179 7295 317965",
        desc: "Encodes `flag` into four numeric keypad path sequences",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "314547 179 7295 317965",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes keypad path digit sequences back to `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Unlike multi-tap phone keypads (`222`), `numberPadLines` traces stroke paths using digits `1-9` (e.g. `l` is `179`, an L-shape from top-left `1` down to `7` and right to `9`).",
      "Check `179` (`l`) or `314547` (`f`) when distinguishing this from phone keypad or mobile-9key encodings.",
      "Uppercase letters are lowercased automatically on `encode`.",
    ],
    aka: [
      "NumberPadLines", "keypad stroke cipher", "numeric keypad paths", "3x3 keypad glyph cipher",
      "phone pad line cipher", "numpad letter shapes", "digit path encoding", "numberPadLines decoder",
      "keypad visual cipher", "1-9 stroke code",
    ],
  },

  quadoo: {
    what: "Quadoo (Square Braille) is a tactile writing system devised by Alexander Fakoó in 2008 as a handwriting alternative to Moon type, forming characters from the 6 segments of a square (2 horizontal, 2 vertical, 2 diagonals).",
    principle:
      "Each Quadoo glyph resembles its Latin letter contour inside a square frame for tactile slate writing. As a compatible linear text carrier, this tool maps 55 characters (`A–Z`, `0–9`, space/newline, and punctuation) to numeric **segment-index** strings built from digits `1..6` (for example `a -> 25`, `b -> 1235`). Space and newline share `0` and decode to space.\n\n**Notation note**: The source FAQ sometimes describes strokes using the 4 square corners (`1..4`, e.g. `A` as `3-2-4`), whereas this codec's text carrier numbers the 6 segments themselves (`1..6`).",
    usage:
      "Select `encode` to generate space-delimited `1..6` segment tokens or `decode` to convert tokens—or original Quadoo glyph clicks—back to plaintext.",
    examples: [
      {
        in: "flag",
        param: "dir=encode",
        out: "14 34 25 16",
        desc: "Encodes `flag` into four Quadoo numeric dot tokens",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "14 34 25 16",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes Quadoo tokens back to `flag`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Tokens use digits `1..6` (2-digit or multi-digit codes); note it differs from standard 6-dot Braille bitmasks (`braille`).",
      "Preserves spaces as token separators; ensure single spaces separate codes on decode.",
      "Covers 55 characters including letters, digits, and common CTF punctuation.",
    ],
    aka: [
      "Quadoo cipher", "Quadoo encoding", "Quadoo dot code", "numeric Braille dots",
      "55-char Quadoo table", "Quadoo decoder", "dot-position cipher", "Quadoo substitution",
      "compact numeric glyph code", "CTF Quadoo",
    ],
  },

  baguaCodec: {
    what: "Bagua Codec encodes and decodes UTF-8 bytes or Unicode code points using the 8 Taoist Bagua trigrams in three representations: trigram symbols (`☰-☷`), single-character names, and 3-bit trigram words.",
    principle:
      "The 8 Bagua trigrams encode 3-bit octal digits `0..7`: `encode` outputs all three Bagua representations simultaneously (trigram symbols, single Hanzi names from octal UTF-8 bytes, and 9-bit / three-trigram Unicode code-point names).\n\n" +
      "On `decode`, `variant=auto` decodes trigram symbols (`☰-☷`) or octal Hanzi trigram names back to UTF-8 bytes, while `variant=3` decodes three-trigram-per-character Unicode code-point names.",
    usage:
      "Select `encode` to view all three Bagua encodings of your input, or `decode` with `variant` set to `auto` (for symbols or byte-octal Hanzi) or `3` (for 3-trigram-per-char code-point names).",
    examples: [
      {
        in: "☱☰☴☱☴☱☰☶☰☰☶☱☱☶☳☱☴☱☱☵☴☱☵☴",
        param: "dir=decode, variant=auto",
        out: "Da01sall",
        desc: "Decodes a 24-symbol Bagua trigram string (`3` trigrams per UTF-8 byte) back to `Da01sall`",
        run: { dir: "decode", params: { variant: "auto" }, match: "exact" },
      },
      {
        in: "Hi",
        param: "dir=encode",
        out: "☱☱☰☱☵☱",
        desc: "Encodes `'Hi'` into Bagua trigram symbols alongside its two Hanzi trigram variants",
        run: { dir: "encode", params: {}, match: "contains" },
      },
    ],
    tips: [
      "Standard trigram symbols (`☰`, `☱`, `☲`, `☳`, `☴`, `☵`, `☶`, `☷`) are Unicode Miscellaneous Symbols (`U+2630..U+2637`), three trigrams per byte.",
      "If decoding Hanzi trigram names returns garbled output under `auto`, switch `variant` to `3`.",
      "Do not confuse 8-trigram (`baguaCodec`) with 64-hexagram I Ching (`eightdiagram`, Base64 mapped to 64 hexagrams).",
    ],
    aka: [
      "Bagua codec", "Eight Trigrams encoding", "Bagua symbols cipher", "octal trigram encoding",
      "I Ching trigrams cipher", "U+2630 Bagua", "Bagua variant 3", "Chinese trigram cipher",
      "3-bit Bagua decoder", "Bagua UTF-8 encoding",
    ],
  },

  trollScript: {
    what: "TrollScript is an esoteric Brainfuck derivative whose programs begin with `tro`, end with `ll.`, and encode all 8 BF instructions as 3-character combinations of `o` and `l`.",
    principle:
      "TrollScript maps the 8 Brainfuck commands onto all $2^3 = 8$ triplets of `{o, l}`: `ooo` (`>`), `ool` (`<`), `olo` (`+`), `oll` (`-`), `loo` (`.`), `lol` (`,`), `llo` (`[`), and `lll` (`]`), wrapped inside `tro ... ll.`.\n\n" +
      "On `encode`, text is compiled into a compact `tro...ll.` Brainfuck printer program; on `decode`, the triplets are translated to Brainfuck and executed (capped at 5,000,000 steps) to capture printed output.",
    usage:
      "Select `encode` to generate a TrollScript program that prints the input text, or `decode` to execute a `tro...ll.` program and recover its output.",
    examples: [
      {
        in: "Hi",
        param: "dir=encode",
        out: "troolooloolooloolooloololloooooloolooloolooloolooloolooloolooololllllooooloololoooooolooloolooloolooloolooloolollooooolooloolooloolooloolool",
        desc: "Compiles `Hi` into a TrollScript Brainfuck program starting with `tro` and ending with `ll.`",
        run: { dir: "encode", params: {}, match: "contains" },
      },
      {
        in: "troolooloolooloolooloololloooooloolooloolooloolooloolooloolooololllllooooloololoooooolooloolooloolooloolooloololloooooloolooloolooloolooloolooloolooloolooolollllloooollollolllooll.",
        param: "dir=decode",
        out: "Hi",
        desc: "Executes the compiled TrollScript program to print `Hi`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Any text starting with `tro`, ending with `ll.`, and containing only `o` and `l` in between is TrollScript.",
      "Execution stops at 5,000,000 VM steps to prevent infinite loops from hanging the browser.",
      "TrollScript is strictly equivalent to Brainfuck modulo the 3-letter instruction encoding.",
    ],
    aka: [
      "TrollScript", "TrollScript esolang", "Brainfuck o l dialect", "tro ll. cipher",
      "esoteric programming language TrollScript", "BF triplet encoding", "ooo ool olo interpreter",
      "TrollScript compiler", "TrollScript decoder", "Brainfuck variant",
    ],
  },

  asciiSum: {
    what: "ASCII Prefix Sum encodes text as a strictly increasing sequence of cumulative ASCII/Unicode code point totals starting from `0`, and decodes by taking adjacent differences.",
    principle:
      "Starting with $S_0 = 0$, each character $c_i$ increments the running sum by its code point: $S_i = S_{i-1} + \\mathrm{ord}(c_i)$. For example, `'H'` (72) and `'e'` (101) produce `0 72 173`.\n\n" +
      "Decoding parses the space-separated integers and computes consecutive differences $\\mathrm{ord}(c_i) = S_i - S_{i-1}$, converting each positive difference back via `String.fromCodePoint`.",
    formulas: [
      {
        tex: "S_0 = 0, \\quad S_i = S_{i-1} + \\mathrm{ord}(c_i), \\quad c_i = \\mathrm{chr}(S_i - S_{i-1})",
        caption: "Prefix-sum encoding and first-difference decoding over character code points",
      },
    ],
    usage:
      "Select `encode` to turn text into a cumulative sum sequence starting with `0`, or `decode` to recover the original string from a monotonically increasing integer sequence.",
    examples: [
      {
        in: "Hello",
        param: "dir=encode",
        out: "0 72 173 281 389 500",
        desc: "Accumulates `H`(72), `e`(101), `l`(108), `l`(108), `o`(111) into prefix sums",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "0 72 173 281 389 500",
        param: "dir=decode",
        out: "Hello",
        desc: "Takes consecutive differences `(72, 101, 108, 108, 111)` to recover `Hello`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "A strictly increasing integer list beginning with `0` where consecutive gaps lie in `32..126` is a classic ASCII Prefix Sum fingerprint.",
      "Unlike XOR chains, adjacent differences are plain subtraction (`S[i] - S[i-1]`).",
      "Non-ASCII characters are supported via full Unicode code points (`<= 0x10FFFF`).",
    ],
    aka: [
      "ASCII prefix sum", "cumulative ASCII encoding", "running sum cipher", "adjacent difference cipher",
      "asciiSum", "increasing integer cipher", "cumulative codepoint sum", "prefix sum decoder",
      "difference encoding ASCII", "CTF cumulative ASCII",
    ],
  },

  xorNumberAdd: {
    what: "Position-Incrementing XOR Brute-Forcer decrypts or transforms a string by XORing the $k$-th character with $(k + i)$ across all offsets $i \\in [0, \\mathrm{number}]$.",
    principle:
      "For each candidate base offset $i = 0, 1, \\dots, N$ (default $N = 256$), every character at 0-based index $k$ is transformed as $c'_k = \\mathrm{ord}(c_k) \\oplus (k + i)$.\n\n" +
      "This captures the common CTF pattern where a loop XORs string bytes with an incrementing counter (`key + idx`) rather than a constant byte.",
    formulas: [
      {
        tex: "c'_k = \\mathrm{ord}(c_k) \\oplus (k + i), \\quad i = 0, 1, \\dots, N",
        caption: "Position-dependent incrementing XOR sweep across offset i",
      },
    ],
    usage:
      "Enter the ciphertext string in the main input and set upper bound `number` (default `256`), then run to inspect all `i: result` candidates.",
    examples: [
      {
        in: "ABC",
        param: "number=2",
        out: "0:\tACA\n1:\t@@@\n2:\tCAG",
        desc: "Evaluates position-incrementing XOR for offsets `i = 0, 1, 2` on `ABC`",
        run: { dir: "run", params: { number: 2 }, match: "contains" },
      },
    ],
    tips: [
      "If single-byte XOR brute force produces garbled text whose characters drift progressively worse at higher indices, test incrementing XOR (`xorNumberAdd`).",
      "Note that `(k + i)` is not masked mod 256 in the JavaScript bitwise XOR (`^`), which uses 32-bit signed ints on code points.",
      "Look for `flag{` or `ctf{` in the output lines.",
    ],
    aka: [
      "incrementing XOR brute force", "position XOR cipher", "XOR k plus i", "counter XOR attack",
      "xorNumberAdd", "linearly increasing XOR", "CTF incrementing XOR", "index-offset XOR",
      "rolling counter XOR", "brute force XOR+index",
    ],
  },
  plausibaer: {
    what: "Coordinate Formula Solver (Plausibär) enumerates unknown digit variables in coordinate templates, evaluates arithmetic formulas, and outputs valid geographic coordinates.",
    principle: "Single-letter symbols other than `N`, `S`, `E`, and `W` are extracted as variables. Candidate values (`x=1,2,5`) and dependency formulas using `+`, `-`, `*`, `/`, `%`, and parentheses are evaluated safely without `eval`. Combinations are filtered to valid degree-minute bounds ($0 \\le \\text{lat} \\le 90$, $0 \\le \\text{lon} \\le 180$, minutes $< 60$).",
    usage: "Enter a coordinate string such as `N 48 1x.234 E 008 3y.567` in Input, specify variable candidates in `candidates` (e.g. `x=2,3;y=1,2`), optionally supply derived `formulas`, and cap search size with `limit`.",
    examples: [
      {
        desc: "Solve two unknown coordinate digits",
        in: "N 48 1x.234 E 008 3y.567",
        param: "candidates='x=2,3;y=1,2', limit=100",
        out: "N 48 12.234 E 008 31.567",
        run: { dir: "run", params: { candidates: "x=2,3;y=1,2", formulas: "", limit: 100 }, match: "contains" },
      },
    ],
    tips: [
      "Keep search bounds tight via `limit` (default `20000`) when multiple variables have wide ranges.",
      "Derived formulas run before coordinate parsing, allowing mystery-cache checksums to constrain variables.",
    ],
    aka: [
      "Plausibär",
      "Plausibaer",
      "coordinate solver",
      "geocaching coordinate puzzle",
      "latitude longitude formula solver",
      "mystery cache coordinate tool",
      "waypoint variable enumerator",
      "DMS formula evaluator",
      "coordinate variable brute force",
      "geographic template solver",
    ],
  },
  geffeGenerate: {
    what: "Geffe Generator combines three linear-feedback shift registers (LFSRs) using nonlinear multiplexer logic to produce a binary keystream.",
    principle: "LFSR2 acts as a selector bit $y_t$ choosing between LFSR1 bit $x_t$ and LFSR3 bit $w_t$: $z_t = (x_t \\land y_t) \\oplus ((\\neg y_t) \\land w_t)$. Although the combined period is the product of the three component periods, the output correlates with $x_t$ and $w_t$ with probability $3/4$.",
    usage: "Configure tap positions (`lfsr1Taps`, `lfsr2Taps`, `lfsr3Taps`), binary initial states (`lfsr1Init`, `lfsr2Init`, `lfsr3Init`), and bit `length` to generate the keystream and inspect its properties.",
    formulas: [
      { label: "Combining function", tex: "z_t = (x_t \\land y_t) \\oplus ((\\neg y_t) \\land w_t)" },
      { label: "Correlation bias", tex: "P(z_t = x_t) = P(z_t = w_t) = \\frac{3}{4}" },
    ],
    examples: [
      {
        desc: "Generate 64 keystream bits from default LFSR parameters",
        in: "",
        param: "lfsr1Taps='1,4', lfsr2Taps='2,5', lfsr3Taps='1,6', length=64",
        out: "keystream: 0000111110100010101111010100100001011010111011111111000111000010",
        run: { dir: "run", params: { lfsr1Taps: "1,4", lfsr2Taps: "2,5", lfsr3Taps: "1,6", lfsr1Init: "0001", lfsr2Init: "00001", lfsr3Init: "000001", length: 64 }, match: "contains" },
      },
    ],
    tips: [
      "This classic stream-cipher model illustrates why nonlinear combiners must be correlation-immune.",
      "Pair output bitstreams directly with Geffe Correlation Attack to recover component initial fills.",
    ],
    aka: [
      "Geffe generator",
      "Geffe keystream",
      "three LFSR combiner",
      "nonlinear multiplexer LFSR",
      "stream cipher combiner",
      "LFSR multiplexer generator",
      "Geffe stream cipher",
      "correlation biased generator",
      "binary sequence generator",
      "combining function LFSR",
    ],
  },
  geffeAttack: {
    what: "Geffe Correlation Attack recovers the secret initial states of a Geffe generator independently from an observed keystream.",
    principle: "Instead of searching $2^{n_1+n_2+n_3}$ states jointly, the attacker enumerates all $2^{n_1}-1$ nonzero states of LFSR1 and measures agreement with keystream $z_t$. The true LFSR1 seed matches roughly $75\\%$ ($3/4$) of bits while wrong seeds match near $50\\%$. After recovering LFSR1 and LFSR3 in $O(2^{n_1} + 2^{n_3})$, LFSR2 is solved from positions where $x_t \\neq w_t$ (or brute-forced if `bruteL2` is enabled).",
    usage: "Paste the binary keystream into Input, enter the known tap polynomials (`lfsr1Taps`, `lfsr2Taps`, `lfsr3Taps`), and optionally enable `bruteL2` to solve all three initial registers.",
    formulas: [
      { label: "Divide-and-conquer complexity", tex: "O(2^{n_1} + 2^{n_3}) \\ll O(2^{n_1 + n_2 + n_3})" },
    ],
    examples: [
      {
        desc: "Recover LFSR1, LFSR2, and LFSR3 states from 200 keystream bits",
        in: "00001111101000101011110101001000010110101110111111110001110000100010111101100101110110101111010010001100000111110101000100010100101100110010110101110110011010000110100010110101101100010100101000100111",
        param: "lfsr1Taps='1,4', lfsr2Taps='2,5', lfsr3Taps='1,6', bruteL2=true",
        out: "0.7500",
        run: { dir: "run", params: { lfsr1Taps: "1,4", lfsr2Taps: "2,5", lfsr3Taps: "1,6", bruteL2: true }, match: "contains" },
      },
    ],
    tips: [
      "Longer keystreams separate the $75\\%$ true peak cleanly from $50\\%$ random fluctuations.",
      "Siegenthaler's correlation attack generalizes this technique to arbitrary nonlinear Boolean combiners.",
    ],
    aka: [
      "Geffe correlation attack",
      "Siegenthaler attack",
      "LFSR correlation attack",
      "Geffe cryptanalysis",
      "stream cipher correlation recovery",
      "LFSR initial state recovery",
      "divide and conquer LFSR attack",
      "three quarter bias attack",
      "keystream correlation solver",
      "Geffe cipher breaker",
    ],
  },
  cloakify: {
    what: "Cloakify Wordlist Steganography Decoder recovers hidden text or files disguised as ordinary words from a custom substitution wordlist.",
    principle: "Cloakify Base64-encodes a secret payload and maps each of the 65 Base64 symbols (`A-Z`, `a-z`, `0-9`, `+`, `/`, `=`) to one line of a cipher wordlist. Decoding strips empty lines, maps each token back to its Base64 character index, repairs padding if truncated, and Base64-decodes the payload.",
    usage: "Paste the disguised lines into Input and supply the 65-line cipher wordlist (one token per line) in `wordlist`.",
    examples: [
      {
        desc: "Recover hidden text using a 65-entry wordlist",
        in: "w00\nw32\nw10\nw64",
        param: "wordlist (65 tokens w00..w64)",
        out: "hi",
        run: {
          dir: "run",
          params: {
            wordlist: Array.from({ length: 65 }, (_, i) => "w" + String(i).padStart(2, "0")).join("\n"),
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Wait to strip non-wordlist punctuation or headers if the text was embedded into prose.",
      "Wordlist order must match the exact 64 Base64 alphabet characters followed by `=` padding on line 65.",
    ],
    aka: [
      "Cloakify",
      "Cloakify decode",
      "wordlist steganography",
      "Base64 word substitution",
      "cipher wordlist decoder",
      "CloakifyFactory",
      "text stego wordlist",
      "Base64 disguise decoder",
      "token-to-Base64 steganography",
      "dictionary stego extraction",
    ],
  },
  ttiDecode: {
    what: "TTI Steganography Decoder extracts hidden bytes encoded in sequences of four quantized pixel intensity values.",
    principle: "In standard TTI steganography, intensity values `63`, `127`, `191`, and `255` represent 2-bit symbols `00`, `01`, `10`, and `11`. Eight values form 16 bits (2 bytes). If a stream uses four distinct non-standard numbers, the decoder sorts them ascending and maps them to `00..11` automatically.",
    usage: "Paste whitespace- or comma-separated numeric intensity values into Input and run to recover the embedded ASCII/UTF-8 text.",
    examples: [
      {
        desc: "Decode standard 63/127/191/255 stream",
        in: "127 191 191 63 127 191 127 127",
        param: "(default standard/auto 4-level mapping)",
        out: "he",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "Trailing incomplete bits (not divisible by 8) are reported and discarded cleanly.",
      "Look for RGB pixel dumps containing only four repeated intensity levels in image steganalysis.",
    ],
    aka: [
      "TTI decode",
      "TTI steganography",
      "four-level pixel stego",
      "63 127 191 255 decoder",
      "2-bit pixel value steganography",
      "quantized intensity stego",
      "TTI pixel stream decoder",
      "text from intensity list",
      "four-value channel stego",
      "TTI hidden message extraction",
    ],
  },
  zeroWidthLib: {
    what: "Zero-Width Library (`zero-width-lib`) embeds and extracts hidden text inside visible carrier text using six invisible Unicode zero-width characters.",
    principle: "Each hidden Unicode code point is converted to base-5 digits (`0`–`4`), which are mapped to `U+200E`, `U+200F`, `U+200C`, `U+200D`, and `U+FEFF`, with `U+200B` acting as the character separator. During encoding, the invisible sequence is injected immediately after the carrier's first visible character.",
    usage: "For Encode (`dir='encode'`), enter visible carrier text in Input and the secret payload in `hidden`. For Decode (`dir='decode'`), paste the stego string into Input.",
    examples: [
      {
        desc: "Encode secret 'hi' inside carrier 'ab'",
        in: "ab",
        param: "dir='encode', hidden='hi'",
        out: "a\ufeff\u200e\ufeff\u200b\ufeff\u200f\u200eb",
        run: { dir: "encode", params: { hidden: "hi" }, match: "exact" },
      },
      {
        desc: "Extract secret from zero-width-lib carrier",
        in: "a\ufeff\u200e\ufeff\u200b\ufeff\u200f\u200eb",
        param: "dir='decode'",
        out: "hi",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Notice the 6-character alphabet (`U+200E`, `U+200F`, `U+200C`, `U+200D`, `U+FEFF`, `U+200B`) differs from 2-char/3-char zero-width schemes.",
      "Rich-text editors or chat apps sometimes normalize `U+FEFF` (BOM) and break extraction.",
    ],
    aka: [
      "zero-width-lib",
      "zero width steganography",
      "invisible Unicode cipher",
      "quinary zero width encoding",
      "U+200B U+200E steganography",
      "BOM zero-width hiding",
      "hidden Unicode watermark",
      "invisible text embedding",
      "zero-width-lib decoder",
      "Unicode base-5 zero width",
    ],
  },
  lsbImage: {
    what: "LSB Image Steganography embeds and extracts hidden messages in the least significant bits of PNG/image pixel channels.",
    principle: "Each RGB(A) channel holds an 8-bit integer `0..255`. Replacing the lowest 1–4 bits changes color intensity by at most $\\pm 1$ for 1-bit depth, making changes imperceptible. This implementation prepends a 32-bit length header followed by payload bits packed MSB-first across the selected `channels` (`RGB`, `RGBA`, `R`, `G`, `B`, `A`).",
    usage: "Upload or pass raw PNG bytes, choose `channels` and `bitDepth` (`1`–`4`), enter `message` when encoding, or run Decode to extract the hidden UTF-8 payload.",
    examples: [
      {
        desc: "Extract 1-bit RGB LSB payload from PNG bytes",
        in: "PNG bytes (6x6 image with RGB LSB payload)",
        param: "dir='decode', channels='RGB', bitDepth=1",
        out: "hi",
        run: {
          dir: "decode",
          inputHex: "89504e470d0a1a0a0000000d4948445200000006000000060806000000e0ccef48000000a149444154780101960069ff00000040ff000042ff000042ff000044ff000044ff000046ff00000046ff000048ff000048ff00004aff01004aff01014cff0001004cff00004fff01004fff000051ff000051ff000052ff00000053ff000054ff000055ff000056ff000057ff000058ff00000059ff00005aff000030ff000031ff000032ff000033ff00000034ff000035ff000036ff000037ff000038ff000039ff4b392dc9273e42b70000000049454e44ae426082",
          params: { channels: "RGB", bitDepth: 1 },
          match: "exact",
        },
      },
    ],
    tips: [
      "Never re-save LSB stego PNGs as lossy JPEG; DCT quantization destroys least significant pixel bits.",
      "If Decode yields garbage, try single channels (`R`, `G`, `B`) or raw bitplane slicing without a 32-bit length header.",
    ],
    aka: [
      "LSB steganography",
      "pixel LSB",
      "PNG LSB extract",
      "least significant bit image",
      "RGB channel steganography",
      "image bit hiding",
      "LSB encode decode",
      "lossless pixel stego",
      "RGBA bitplane steganography",
      "StegSolve LSB",
    ],
  },
  jsteg: {
    what: "JSteg JPEG Steganography embeds and reveals hidden payloads in the least significant bits of quantized JPEG DCT coefficients.",
    principle: "Following the classic `jsteg` specification, quantized AC/DC DCT coefficients with value `0`, `1`, or `-1` are skipped to avoid noticeable distortion or ambiguity, while coefficients with $|c| \\ge 2$ have their LSB replaced. A length-and-step bit-packed header stores the payload bit count before payload bits.",
    usage: "Supply a JPEG file in binary input: enter `message` in Encode mode to produce a JSteg-compatible JPEG, or run Decode mode to extract the embedded payload.",
    examples: [
      {
        desc: "Reveal hidden payload from a JSteg-encoded JPEG",
        in: "JPEG bytes (baseline 8x64 with modified DCT LSBs)",
        param: "dir='decode'",
        out: "hi",
        run: {
          dir: "decode",
          inputHex: "ffd8ffdb00430001010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101ffc0000b080040000801011100ffc4002700010000000000000000000000000000000010010100000000000000000000000000000002ffda0008010100003f0055d5d5dd5dd517775557577745d5d55dd5ddd157755755555455555555555515555555555545555d5dd5d559577555555554ffd9",
          params: {},
          match: "contains",
        },
      },
    ],
    tips: [
      "Output is wire-compatible with the classic `jsteg` CLI (`jsteg reveal`).",
      "Because JSteg modifies pairs of quantized values unevenly (`2 <-> 3`), chi-square steganalysis detects heavy payloads.",
    ],
    aka: [
      "jsteg",
      "JSteg JPEG steganography",
      "DCT LSB steganography",
      "JPEG coefficient stego",
      "jsteg reveal",
      "jsteg hide",
      "frequency domain JPEG stego",
      "quantized DCT LSB",
      "JPEG stego encode decode",
      "classic JSteg tool",
    ],
  },
  pngHeight: {
    what: "PNG Height Modifier patches the 4-byte height field inside a PNG's `IHDR` chunk and automatically recomputes the `IHDR` CRC32.",
    principle: "In PNG (`89 50 4E 47 0D 0A 1A 0A`), the `IHDR` chunk stores big-endian width at byte offset `16` and height at offset `20`, followed by a 4-byte CRC32 over `IHDR` type plus 13 payload bytes. Shrinking the declared height hides lower image scanlines without deleting compressed `IDAT` data; restoring or increasing `height` brings back the hidden region.",
    usage: "Supply a PNG file (bytes or base64) and set the target `height` in pixels. Leaving `height=0` inspects current IHDR dimensions without editing.",
    examples: [
      {
        desc: "Update PNG IHDR height from 2px to 4px and fix CRC32",
        in: "5x2 PNG bytes",
        param: "height=4",
        out: "iVBORw0KGgoAAAANSUhEUgAAAAUAAAAECAYAAABGM/VAAAAANUlEQVR4AQEqANX/AAAAQf8AAEL/AABD/wAARP8AAEX/AAAARv8AAEf/AABI/wAASf8AAEr/",
        run: {
          dir: "run",
          inputHex: "89504e470d0a1a0a0000000d4948445200000005000000020806000000906a165d00000035494441547801012a00d5ff00000041ff000042ff000043ff000044ff000045ff00000046ff000047ff000048ff000049ff00004afff8b80caef7fc92620000000049454e44ae426082",
          params: { height: 4 },
          match: "contains",
        },
      },
    ],
    tips: [
      "If you do not know the original height, inspect the `IHDR` CRC32 mismatch in a PNG CRC bruteforcer or increase height until decoding succeeds.",
      "Do not pass a truncated PNG through a canvas re-encoder, which strips raw `IDAT` bytes.",
    ],
    aka: [
      "PNG height",
      "PNG IHDR height patch",
      "modify PNG height",
      "cropped PNG recovery",
      "IHDR CRC32 repair",
      "hidden PNG bottom rows",
      "PNG dimension editor",
      "PNG chunk height fix",
      "CTF PNG height stego",
      "IHDR height modifier",
    ],
  },
  exifExtract: {
    what: "EXIF Extractor parses TIFF-structured IFD metadata tags embedded inside JPEG `APP1` (`Exif\\0\\0`) segments.",
    principle: "JPEG stores camera, software, comment, and GPS tags inside `0xFFE1` (`APP1`) headers starting with `Exif\\0\\0`, followed by a big-endian (`MM`) or little-endian (`II`) TIFF header and linked Image File Directories (IFD0, ExifIFD, GPSIFD).",
    usage: "Pass a raw JPEG file or base64/hex bytes to dump all readable EXIF IFD tags, values, and GPS coordinates.",
    examples: [
      {
        desc: "Extract Make tag from minimal JPEG APP1 EXIF segment",
        in: "JPEG with Exif IFD0 Make='Canon'",
        param: "(no parameters)",
        out: "[IFD0] Make: Canon",
        run: {
          dir: "run",
          inputHex: "ffd8ffe100284578696600004d4d002a000000080001010f0002000000060000001a0000000043616e6f6e00ffd9",
          params: {},
          match: "exact",
        },
      },
    ],
    tips: [
      "Flags often hide in `ImageDescription`, `UserComment`, `Artist`, `Copyright`, or thumbnail IFDs.",
      "Unlike image resizing, this byte-level parser preserves raw metadata segments intact.",
    ],
    aka: [
      "EXIF extract",
      "EXIF viewer",
      "JPEG metadata",
      "APP1 Exif parser",
      "TIFF IFD reader",
      "camera metadata extractor",
      "JPEG GPS tag extractor",
      "ExifTool JS",
      "image metadata dump",
      "JPEG UserComment finder",
    ],
  },
  imageMerge: {
    what: "Image Merge tiles multiple PNG/image inputs horizontally, vertically, or in a factored 2D grid into a single composite PNG.",
    principle: "Horizontal (`x`) sums widths and takes maximum height; vertical (`y`) takes maximum width and sums heights; square grid (`grid`) factors image count $n$ into `(cols, rows)` and steps each tile by max width and max height.",
    usage: "Paste multiple base64/data-URL images separated by newlines (or upload images in the UI), select layout `mode` (`x`, `y`, or `grid`), and run to merge them.",
    examples: [
      {
        desc: "Merge two 5x2 PNGs horizontally into a 10x2 PNG",
        in: "iVBORw0KGgoAAAANSUhEUgAAAAUAAAACCAYAAACQahZdAAAANUlEQVR4AQEqANX/AAAAZv8AAGz/AABh/wAAZ/8AAHv/AAAAdP8AAGX/AABz/wAAdP8AAH3/GEsOSX2MeIUAAAAASUVORK5CYII=\niVBORw0KGgoAAAANSUhEUgAAAAUAAAACCAYAAACQahZdAAAANUlEQVR4AQEqANX/AAAAZv8AAGz/AABh/wAAZ/8AAHv/AAAAdP8AAGX/AABz/wAAdP8AAH3/GEsOSX2MeIUAAAAASUVORK5CYII=",
        param: "mode='x'",
        out: "10x2",
        run: {
          dir: "run",
          params: { mode: "x" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Useful for reassembling QR code slices, split puzzle tiles, or frame-by-frame sprite sheets.",
      "Square grid mode also outputs the transposed grid when `cols != rows`.",
    ],
    aka: [
      "image merge",
      "combine images",
      "horizontal image stitch",
      "vertical image stitch",
      "grid image montage",
      "PNG tile assembler",
      "sprite sheet merger",
      "split QR tile joiner",
      "multi-image collage PNG",
      "composite PNG generator",
    ],
  },
  novelInImage: {
    what: "Novel In Image encodes arbitrary text into RGB pixels of a lossless PNG (one pixel per character) and decodes such PNGs back to text.",
    principle: "For each character code point $c$ (up to `0xFFFF`), pixel channels are set to `R = 0`, `G = c >> 8`, `B = c & 0xFF`, terminated by a solid black pixel `(0, 0, 0)`. Width can be specified manually or chosen near $\\lceil \\sqrt{N} \\rceil$. Decoding reads pixels left-to-right, top-to-bottom until `(0, 0, 0)`.",
    usage: "Choose `dir='enc'` with text input and optional `width`, or `dir='dec'` with a base64/data-URL PNG to recover the hidden text.",
    examples: [
      {
        desc: "Encode 'flag{test}' into a 5x2 PNG",
        in: "flag{test}",
        param: "dir='enc', width=5",
        out: "5x2",
        run: { dir: "run", params: { dir: "enc", width: 5 }, match: "contains" },
      },
      {
        desc: "Decode 'flag{test}' from its 5x2 PNG",
        in: "iVBORw0KGgoAAAANSUhEUgAAAAUAAAACCAYAAACQahZdAAAANUlEQVR4AQEqANX/AAAAZv8AAGz/AABh/wAAZ/8AAHv/AAAAdP8AAGX/AABz/wAAdP8AAH3/GEsOSX2MeIUAAAAASUVORK5CYII=",
        param: "dir='dec'",
        out: "flag{test}",
        run: { dir: "run", params: { dir: "dec" }, match: "exact" },
      },
    ],
    tips: [
      "Works for BMP/UTF-16 characters including CJK, because both `G` and `B` store 16 bits per pixel.",
      "Always distribute output as lossless PNG; JPEG compression corrupts `(G<<8)+B` values.",
    ],
    aka: [
      "Novel_In_Image",
      "text to pixel PNG",
      "pixel codepoint stego",
      "RGB character encoding",
      "G B channel text image",
      "novel image decoder",
      "1 pixel per character PNG",
      "CTF pixel text converter",
      "UTF-16 pixel encoding",
      "image text serializer",
    ],
  },
  nearestExtract: {
    what: "Nearest-Neighbor Stego Extract downsamples an image by integer-step nearest-neighbor sampling to reveal a smaller image hidden at regular pixel strides.",
    principle: "When a small image is enlarged via nearest-neighbor scaling or interleaved every $N$ pixels inside a large cover, sampling at index $\\lfloor i \\cdot s + s / 2 \\rfloor$ (where $s = W_{\\text{src}} / W_{\\text{dst}}$) recovers the embedded sub-image cleanly without interpolation blur.",
    usage: "Provide a base64/data-URL PNG and set `scale` (e.g. `50`, `25`, `0.1`, or `10%`). Leave `scale` blank to batch-extract presets from 10% to 50%.",
    formulas: [
      { label: "Sampling coordinate", tex: "x_{\\text{src}} = \\left\\lfloor i \\cdot s + \\frac{s}{2} \\right\\rfloor, \\quad s = \\frac{W_{\\text{src}}}{W_{\\text{dst}}}" },
    ],
    examples: [
      {
        desc: "Downsample a 2x2 PNG by 50% using nearest-neighbor",
        in: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAHUlEQVR4AQESAO3/AAAAQf8AAEL/AAAAQ/8AAET/JrMFB3R1uDsAAAAASUVORK5CYII=",
        param: "scale='50'",
        out: "50% → 1x1",
        run: { dir: "run", params: { scale: "50" }, match: "contains" },
      },
    ],
    tips: [
      "Matches Python PIL `Image.resize(..., Image.NEAREST)` coordinate centering.",
      "Look for suspiciously sharp, periodic pixel grids in large PNG challenges before testing scale factors.",
    ],
    aka: [
      "nearest neighbor extract",
      "NEAREST resize stego",
      "pixel stride image extraction",
      "PIL NEAREST downsampler",
      "hidden sub-image extractor",
      "periodic pixel steganography",
      "image scale stego recovery",
      "nearest neighbor steganography",
      "grid sampled image attack",
      "downsample stego reveal",
    ],
  },
  ocr: {
    what: "OCR Text Recognition extracts editable English and/or Simplified Chinese text locally from images using an in-browser Tesseract WebAssembly engine.",
    principle: "Powered by `tesseract.js`, the image is converted to grayscale/binary form, segmented into text lines via layout analysis, and decoded through LSTM neural sequence models (`eng` / `chi_sim`). All inference runs client-side in Web Workers without uploading images.",
    usage: "Load an image (PNG, JPG, BMP, PBM) in the browser workspace, choose `lang` (`eng`, `chi_sim`, or `eng+chi_sim`), `oem`, and `showConfidence`, then run OCR. Requires the offline OCR pack or network access to fetch traineddata.",
    examples: [
      {
        desc: "Recognize English text from a PNG screenshot in browser mode",
        in: "(PNG/JPG image containing printed English text)",
        param: "lang='eng', oem='LSTM only', showConfidence=true",
        out: "CTF{example_flag} (confidence: 96%)",
      },
    ],
    tips: [
      "Requires a browser Web Worker environment and the `ocr` language assets (`eng.traineddata` / `chi_sim.traineddata`).",
      "Crop or upscale small/low-contrast captcha text before running OCR to improve line segmentation.",
    ],
    aka: [
      "OCR",
      "optical character recognition",
      "tesseract.js",
      "image to text",
      "WASM OCR",
      "English Chinese OCR",
      "screenshot text extractor",
      "offline browser OCR",
      "LSTM text recognition",
      "PNG text reader",
    ],
  },
  dataToImage: {
    what: "Data To Image renders text tables of pixel coordinates, RGB/RGBA channels, or grayscale intensity lists directly into a downloadable PNG.",
    principle: "Numeric tokens are parsed line by line (ignoring brackets and `,`, `;`, `|`, tab delimiters). Two-column integer rows with span $> 1$ are plotted as $(x, y)$ coordinates; 3/4-column rows become RGB/RGBA pixels (`0..255` or normalized `0..1`); 1-column rows become grayscale pixels. Missing dimensions default to a factor pair or square root.",
    usage: "Paste numeric pixel or coordinate rows into Input, optionally specify `kind` (`auto`, `coords`, `channels`, `gray`), `width`, `channels`, `scale`, or `invertY`, and run to render a PNG.",
    examples: [
      {
        desc: "Render four RGB rows as a 2x2 PNG image",
        in: "255,0,0\n0,255,0\n0,0,255\n255,255,255",
        param: "kind='channels', width=2, channels=3",
        out: "2 × 2",
        run: { dir: "run", params: { kind: "channels", width: 2, channels: 3 }, match: "contains" },
      },
    ],
    tips: [
      "Set `connect=true` and `invertY=true` when plotting pen/mouse coordinates exported in Cartesian coordinates.",
      "If image stripes appear slanted, try divisor widths of the total pixel count.",
    ],
    aka: [
      "data to image",
      "RGB list to PNG",
      "coordinates to image",
      "gnuplot CTF point plotter",
      "pixel dump renderer",
      "text matrix to PNG",
      "RGBA text to picture",
      "mouse trace plotter",
      "numeric pixel visualizer",
      "CSV pixels to PNG",
    ],
  },
  gifTiming: {
    what: "GIF Frame Timing Steganography extracts frame delay values from Graphic Control Extension (GCE) blocks and decodes them as ASCII bytes or binary bits.",
    principle: "Each animated GIF frame may carry a GCE block (`21 F9 04 <packed> <delay_lo> <delay_hi> <trans> 00`) storing display duration in hundredths of a second (`10 ms` units). Collecting these delays across frames yields either direct ASCII codes (`mode='ascii'`) or binary bits thresholded around `threshold` (`mode='binary'`).",
    usage: "Provide a GIF (centiseconds) or APNG (milliseconds) file, choose `mode` (`ascii`, `binary`, or raw `num`), and adjust `threshold` for binary classification when delays represent `0` and `1`.",
    examples: [
      {
        desc: "Extract ASCII characters 'Hi' from 2 GIF frame delays (72, 105)",
        in: "GIF89a bytes with delays 72 (H) and 105 (i)",
        param: "mode='ascii'",
        out: "Hi",
        run: {
          dir: "run",
          inputHex: "47494638396101000100800000000000ffffff21f90400480000002c000000000100010000020244010021f90400690000002c00000000010001000002024401003b",
          params: { mode: "ascii" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Two distinct short/long delays (e.g., `10` cs and `20` cs) usually indicate binary encoding (`mode='binary'`).",
      "Inspect the raw delay sequence first with `list` if ASCII decoding gives non-printable characters.",
    ],
    aka: [
      "APNG frame delay",
      "GIF timing steganography",
      "GIF frame delay extract",
      "GIF GCE delay decoder",
      "21 F9 04 block parser",
      "GIF centisecond stego",
      "animated GIF timing attack",
      "GIF frame duration secret",
      "GIF binary delay decoder",
      "GIF delay to ASCII",
      "GIF metadata timing",
    ],
  },
  jpgSizeRecover: {
    what: "JPEG Size Recovery reconstructs the true pixel height (or width) of a cropped baseline JPEG by counting entropy-coded MCUs in the scan stream.",
    principle: "Unlike PNG `IHDR`, JPEG `SOF0` (`0xFFC0`) segments have no CRC, so lowering declared height truncates the visible bottom region. Because baseline entropy scanning decodes Minimum Coded Units (each $8 h_{\\max} \\times 8 v_{\\max}$ pixels) sequentially using the image's `DHT` Huffman tables, counting total MCUs recovers the true height as $\\lceil \\text{MCUs} / \\text{cols} \\rceil \\times 8 v_{\\max}$.",
    usage: "Supply a JPEG file in binary input. Keep `mode='auto'` to infer real height from MCU count, or pick manual patching (`manual`) with explicit `width` and `height`.",
    formulas: [
      { label: "Recovered height", tex: "H_{\\text{real}} = \\left\\lceil \\frac{N_{\\text{MCU}}}{\\lceil W / (8 h_{\\max}) \\rceil} \\right\\rceil \\times 8 v_{\\max}" },
    ],
    examples: [
      {
        desc: "Recover true 32px height of a JPEG whose SOF0 header declares 8px",
        in: "Baseline 8x8 declared JPEG containing 4 MCUs",
        param: "mode='auto'",
        out: "32",
        run: {
          dir: "run",
          inputHex: "ffd8ffdb00430001010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101ffc0000b080008000801011100ffc40026000100000000000000000000000000000000100100000000000000000000000000000000ffda0008010100003f0000ffd9",
          params: { mode: "auto" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Recovered height is rounded up to the nearest MCU multiple, so trailing padding rows are normal.",
      "For progressive JPEGs (`SOF2`), use manual width/height probing when auto MCU counting is inapplicable.",
    ],
    aka: [
      "JPEG height recovery",
      "JPEG size fix",
      "SOF0 height patch",
      "cropped JPEG unhide",
      "JPEG MCU counter",
      "baseline JPEG dimension repair",
      "FFC0 height modifier",
      "CTF JPEG height stego",
      "JPEG Huffman MCU scan",
      "recover hidden JPEG bottom",
    ],
  },
  lznt1: {
    what: "LZNT1 Decompressor decodes Windows LZNT1 (`RtlCompressBuffer`) streams used in NTFS compression, Windows registry hives, and memory forensics.",
    principle: "An LZNT1 stream consists of chunks holding up to 4096 uncompressed bytes, each prefixed by a 2-byte little-endian header: low 12 bits store `chunkSize - 1`, bits `12..14` carry signature `0b011`, and bit `15` marks compressed (`1`, typically `0xBxxx`) vs uncompressed (`0`, `0x3xxx`). Compressed chunks alternate flag bytes with literals and dynamic bit-width `(offset, length)` backreferences where offset bits widen as decompressed position grows.",
    usage: "Provide raw binary bytes or hex/base64 compressed payload (`inputEnc='auto'`) and run to decompress all chunks until `0x0000` or EOF.",
    examples: [
      {
        desc: "Decompress LZNT1 RLE-encoded stream for 100 'A' bytes",
        in: "03b002416000",
        param: "inputEnc='hex'",
        out: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        run: { dir: "run", inputHex: "03b002416000", params: { inputEnc: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Look for initial chunk headers starting with `0xB` (compressed) or `0x3` (uncompressed) in little-endian (`.. b.` / `.. 3.`).",
      "A `0x0000` 2-byte chunk header terminates the LZNT1 stream.",
    ],
    aka: [
      "LZNT1",
      "LZNT1 decompress",
      "RtlCompressBuffer",
      "RtlDecompressBuffer",
      "NTFS compression",
      "Windows LZ77 format",
      "WIM LZNT1",
      "hiberfil LZNT1",
      "0xB0xx chunk decompression",
      "MS-XCA LZNT1",
    ],
  },
  lzma: {
    what: "LZMA Compress / Decompress handles standalone `.lzma` containers and raw LZMA1 streams using high-ratio dictionary matching and range coding.",
    principle: "LZMA combines LZ77 sliding-dictionary matching (supporting large windows up to megabytes) with context-sensitive range coding over literals, lengths, and distances. A `.lzma` header stores a 5-byte property block (`lc`/`lp`/`pb` + little-endian 32-bit dictionary size) and an 8-byte uncompressed size (`0xFF...FF` if streaming), whereas raw LZMA1 omits this 13-byte header and requires `props` and `size` manually.",
    usage: "Select `dir='encode'` or `dir='decode'`, choose `format` (`auto`, `lzma`, or `raw`), specify input/output encodings (`inputEnc`, `outEnc`), and supply `props`/`size` when working with headerless raw streams.",
    examples: [
      {
        desc: "Compress 'hello' into a standalone .lzma Base64 stream",
        in: "hello",
        param: "dir='encode', format='lzma', outEnc='base64'",
        out: "XQAQAAAFAAAAAAAAAAA0GUnujdeAAA==",
        run: { dir: "run", params: { dir: "encode", format: "lzma", outEnc: "base64" }, match: "exact" },
      },
      {
        desc: "Decompress Base64 .lzma stream back to UTF-8 text",
        in: "XQAQAAAFAAAAAAAAAAA0GUnujdeAAA==",
        param: "dir='decode', format='lzma', inputEnc='base64', outEnc='utf8'",
        out: "hello",
        run: { dir: "run", params: { dir: "decode", format: "lzma", inputEnc: "base64", outEnc: "utf8" }, match: "exact" },
      },
    ],
    tips: [
      "Header bytes `5D 00 00 ...` (`XQAA...` in Base64) are a hallmark of `.lzma` with default `lc=3, lp=0, pb=2` (`0x5D = (2*5 + 0)*9 + 3`).",
      "If `.lzma` declares `0xFFFFFFFFFFFFFFFF` unknown size, decompression stops via the end-of-payload marker.",
    ],
    aka: [
      "LZMA",
      "LZMA compress",
      "LZMA decompress",
      "LZMA1 stream",
      "5D 00 00 header",
      "range coded LZ77",
      "Lempel-Ziv-Markov chain",
      "standalone lzma container",
      "7z LZMA decoder",
      "raw LZMA props size",
    ],
  },
  tar: {
    what: "Tar Create / List / Extract builds, inspects, and extracts POSIX `ustar` tar archives completely in memory.",
    principle: "A tar archive packs entries as 512-byte header blocks followed by data padded to 512-byte sectors and terminated by two zero blocks. Each header stores path, mode, size (octal), mtime, typeflag, `ustar` magic, and a 512-byte header checksum; paths exceeding 100 bytes use `ustar` prefix, PAX (`x`) extended headers, or GNU `././@LongLink` headers. Extraction rejects traversal entries (`../`, leading `/`, or drive letters).",
    usage: "Set `dir` to `list`, `extract`, or `create`. For `create`, provide JSON entry descriptors in `entries` (e.g. `[{\"name\":\"a.txt\",\"data\":\"hello\"}]`) and choose `outEnc`.",
    examples: [
      {
        desc: "Create a Base64-encoded tar archive containing a.txt",
        in: "",
        param: "dir='create', entries='[{\"name\":\"a.txt\",\"data\":\"hello\"}]', outEnc='base64'",
        out: "YS50eHQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        run: { dir: "run", params: { dir: "create", entries: "[{\"name\":\"a.txt\",\"data\":\"hello\"}]", outEnc: "base64" }, match: "contains" },
      },
    ],
    tips: [
      "POSIX `ustar` headers place the string `ustar` at byte offset `257`.",
      "Always inspect `list` before extracting untrusted CTF archives to catch suspicious symlinks or nested archives.",
    ],
    aka: [
      "tar archive",
      "ustar parser",
      "tar extract",
      "tar create",
      "tar list",
      "POSIX tape archive",
      "512-byte header block",
      "PAX extended header",
      "GNU tar longname",
      "in-memory untar",
    ],
  },
  zipRepair: {
    what: "ZIP Pseudo-Encryption Repair clears fake encryption flags (`bit 0`) in ZIP Central Directory and Local File Headers without altering compressed data.",
    principle: "ZIP pseudo-encryption sets general-purpose bit flag `0x0001` at `LFH + 6` and `CDH + 8` while storing unencrypted deflate/stored payloads. Extractors prompt for a password because of the flag. This tool walks `EOCD -> CD -> LFH` by exact offsets and clears `0x0001` cleanly, avoiding accidental edits inside compressed deflate streams.",
    usage: "Supply a pseudo-encrypted ZIP (including polyglot image+ZIP payloads) in binary input. Leave `clearStrong=false` unless testing recovery on unusual flag bits.",
    examples: [
      {
        desc: "Clear pseudo-encryption flags on a 128-byte ZIP archive",
        in: "Pseudo-encrypted ZIP bytes (128 bytes)",
        param: "clearStrong=false",
        out: "CDH 0x0001→0x0000",
        run: {
          dir: "run",
          inputHex: "504b030414000100000000488759d8bd3f7d0e0000000e00000008000000666c61672e747874666c61677b7a69705f746573747d504b01021e0314000100000000488759d8bd3f7d0e0000000e000000080000000000000000000000000000000000666c61672e747874504b0506000000000100010036000000340000000000",
          params: { clearStrong: false },
          match: "contains",
        },
      },
    ],
    tips: [
      "If extraction still reports CRC errors or bad passwords after clearing bit 0, the entry uses real ZipCrypto or AES encryption.",
      "Compare `CDH + 8` and `LFH + 6` bit flags manually when auditing malformed polyglot ZIPs.",
    ],
    aka: [
      "ZIP pseudo-encryption fix",
      "ZIP fake password repair",
      "clear ZIP encrypted flag",
      "ZIP bit 0 repair",
      "ZipCenOp equivalent",
      "CDH LFH flag fixer",
      "CTF ZIP unprotect",
      "ZIP general purpose bit flag",
      "EOCD ZIP flag repair",
      "pseudo encrypted archive fix",
    ],
  },
  zipPseudoEncrypt: {
    what: "ZIP Pseudo-Encrypt Set applies fake encryption flags (`0x0001`) to ZIP Local File Headers and Central Directory Headers without encrypting payloads.",
    principle: "Setting general-purpose bit flag `bit 0` (`0x0001`) at `LFH + 6` and `CDH + 8` causes standard unzip utilities to report password protection even though file payloads remain unencrypted Stored or Deflated streams.",
    usage: "Pass a standard ZIP file in binary input and run with no extra options to generate and download the pseudo-encrypted ZIP.",
    examples: [
      {
        desc: "Set bit 0 pseudo-encryption flag across LFH and CDH",
        in: "Plain ZIP bytes (128 bytes)",
        param: "(no parameters)",
        out: "CDH 0x0000→0x0001",
        run: {
          dir: "run",
          inputHex: "504b030414000000000000488759d8bd3f7d0e0000000e00000008000000666c61672e747874666c61677b7a69705f746573747d504b01021e0314000000000000488759d8bd3f7d0e0000000e000000080000000000000000000000000000000000666c61672e747874504b0506000000000100010036000000340000000000",
          params: {},
          match: "contains",
        },
      },
    ],
    tips: [
      "Intended for challenge authoring and testing forensic archive repair pipelines.",
      "Always pair with ZIP Pseudo-Encryption Repair to verify round-trip reversibility.",
    ],
    aka: [
      "ZIP pseudo-encrypt",
      "set ZIP flag bit 0",
      "fake ZIP password generator",
      "ZIP challenge builder",
      "CDH LFH encryption flag setter",
      "pseudo-encrypted ZIP maker",
      "CTF ZIP pseudo encryption",
      "PK header flag modifier",
      "unencrypted password prompt ZIP",
      "ZIP flag obfuscator",
    ],
  },
  zipCreate: {
    what: "ZIP Create packages input data into a valid single-entry ZIP archive with configurable filename, compression method, optional ZipCrypto password, pseudo-encryption, and archive comment.",
    principle: "Constructs Local File Header (`PK\\x03\\x04`), Central Directory Header (`PK\\x01\\x02`), and End of Central Directory (`PK\\x05\\x06`) with IEEE 802.3 CRC32 computed directly from plaintext bytes. Supports `Stored` (method 0) and fixed-Huffman `Deflated` (method 8), plus optional ZipCrypto stream cipher or pseudo-encryption.",
    usage: "Enter payload text/bytes in Input, set `filename`, `method` (`Deflated` or `Stored`), `protection` (`auto`, `plain`, `pseudo`, `zipcrypto`), optional `password`, and `comment`.",
    examples: [
      {
        desc: "Create a plain Stored ZIP containing flag.txt",
        in: "flag{zip_test}",
        param: "filename='flag.txt', method='Stored', protection='plain'",
        out: "UEsDBBQAAAAAAABIh1nYvT99DgAAAA4AAAAIAAAAZmxhZy50eHRmbGFne3ppcF90ZXN0fVBLAQIeAxQAAAAAAABIh1nYvT99DgAAAA4AAAAIAAAAAAAAAAAAAAAAAAAAAABmbGFnLnR4dFBLBQYAAAAAAQABADYAAAA0AAAAAAA=",
        run: { dir: "run", params: { filename: "flag.txt", method: "Stored", protection: "plain" }, match: "contains" },
      },
    ],
    tips: [
      "Leave `method='Stored'` when building tiny archives intended for CRC32 known-plaintext experiments.",
      "Setting `protection='auto'` applies ZipCrypto when `password` is non-empty and plain otherwise.",
    ],
    aka: [
      "ZIP create",
      "single-file ZIP builder",
      "ZipCrypto archive generator",
      "Stored ZIP maker",
      "Deflated ZIP packer",
      "CTF ZIP author tool",
      "in-memory ZIP creator",
      "PKZIP generator",
      "ZIP comment injector",
      "CRC32 ZIP packer",
    ],
  },
  htmlCommentExtract: {
    what: "HTML Comment Extractor scans HTML/XML source code and extracts all `<!-- ... -->` comment blocks for web forensics and reconnaissance.",
    principle: "Following the HTML tokenizer rules, opening `<!--` runs until the first closing `-->` (or `--!>`), without nesting inner `<!--` tokens. Extended modes also capture conditional comments or strip surrounding markers while optionally filtering by minimum length `minLen` and printing byte offsets.",
    usage: "Paste HTML source into Input, select `mode` (`standard`, etc.), set minimum character length `minLen`, and toggle `showOffset` if source line/byte positions are needed.",
    examples: [
      {
        desc: "Extract an HTML comment containing a secret token",
        in: "<div><!-- secret=flag{ok} --></div>",
        param: "mode='standard', minLen=1, showOffset=false",
        out: "secret=flag{ok}",
        run: { dir: "run", params: { mode: "standard", minLen: 1, showOffset: false }, match: "contains" },
      },
    ],
    tips: [
      "Check extracted HTML comments for forgotten API routes, developer credentials, internal IPs, or commented-out flags.",
      "Increase `minLen` to ignore short layout divider comments like `<!-- end -->`.",
    ],
    aka: [
      "HTML comment extract",
      "HTML <!-- --> finder",
      "web source comment scanner",
      "HTML recon comments",
      "DOM comment extractor",
      "SGML comment parser",
      "view-source comment scraper",
      "CTF web comment dump",
      "XML comment extractor",
      "markup comment finder",
    ],
  },
  fileHeaderRepair: {
    what: "File Header Detect & Repair identifies true file formats via signature matching, repairs corrupted or truncated leading magic bytes, and validates container structure.",
    principle: "Compares leading bytes against known signatures (PNG `89 50 4E 47 0D 0A 1A 0A`, JPEG `FF D8 FF`, ZIP `50 4B 03 04`, RIFF/WAV/WEBP, PDF, ELF, etc.) and also tests prefix alignment to distinguish overwritten bytes from missing leading bytes. Only damaged header offsets are patched, leaving payload sections untouched.",
    usage: "Upload or pass damaged binary bytes, set `mode` (`detect` or `repair`), leave `format='auto'` (or specify target format explicitly), and run to inspect diffs and download the repaired file.",
    examples: [
      {
        desc: "Repair two zeroed leading bytes of a PNG signature",
        in: "PNG bytes starting with 00 00 4E 47 ...",
        param: "mode='repair', format='png'",
        out: "89 50 4e 47",
        run: {
          dir: "run",
          inputHex: "00004e470d0a1a0a0000000d4948445200000002000000010806000000f4227f8a00000014494441547801010900f6ff00000041ff000042ff080d0282b1a0d3580000000049454e44ae426082",
          params: { mode: "repair", format: "png" },
          match: "contains",
        },
      },
    ],
    tips: [
      "If the first $k$ bytes were deleted rather than overwritten, choose or inspect prepend-repair diagnostics so offsets stay aligned.",
      "Works hand in hand with PNG Height Modifier and ZIP Pseudo-Encryption Repair in forensic triage.",
    ],
    aka: [
      "file header repair",
      "magic number fixer",
      "corrupted PNG header fix",
      "file signature recovery",
      "broken magic bytes repair",
      "hex header detector",
      "CTF forensic header fix",
      "truncated file header prepend",
      "MIME magic sniffer",
      "binary file signature repair",
    ],
  },
  fileByteBridge: {
    what: "File <-> Byte Bridge converts between files/text and Python `b'\\xNN'` byte literals, binary/octal/hex streams, and Base64 across nine unified modes.",
    principle: "Text-to-bytes encodes UTF-8 and formats printable ASCII literally while escaping control bytes and high bytes (`>= 0x80`) as `\\xNN` in Python `repr(bytes)` style. Reverse parsing supports `\\xNN`, octal escapes, and `\\uNNNN` inside quotes; binary file modes convert uploaded files directly to hex/Base64/bytes literals and back.",
    usage: "Pick `mode` (`textToBytes`, `bytesToText`, `fileToBytes`, `fileToHex`, `fileToBase64`, `base64ToFile`, `hexToFile`, etc.), set `encoding`, and run.",
    examples: [
      {
        desc: "Convert text 'Hi' into Python bytes literal b'Hi'",
        in: "Hi",
        param: "mode='textToBytes', encoding='utf-8'",
        out: "b'Hi'",
        run: { dir: "run", params: { mode: "textToBytes", encoding: "utf-8" }, match: "contains" },
      },
    ],
    tips: [
      "Ideal for copying binary blobs cleanly between Python exploit scripts and browser forensic tools.",
      "Set `ext` when converting Base64 or hex back into a downloadable file with the desired extension.",
    ],
    aka: [
      "file byte bridge",
      "Python bytes literal converter",
      "file to hex",
      "hex to file",
      "file to Base64",
      "Base64 to file",
      "b'\\\\xNN' encoder decoder",
      "raw bytes Python repr",
      "binary stream converter",
      "file encoding bridge",
    ],
  },
  stringsExtract: {
    what: "Strings Extractor scans arbitrary binary blobs for contiguous runs of printable ASCII or UTF-16LE characters, mirroring Unix `strings`.",
    principle: "ASCII mode extracts maximal contiguous sequences of printable bytes (`0x20`–`0x7E`), discarding runs shorter than `minLen`. UTF-16LE mode matches printable ASCII byte + `0x00` pairs at arbitrary byte alignment (common in Windows PE binaries), and `both` merges ASCII and UTF-16LE findings in offset order.",
    usage: "Supply binary data or text, choose `minLen` (default `4`), `encoding` (`ascii`, `utf16le`, `both`), optional `showOffset`, `unique`, or `sort`, and run.",
    examples: [
      {
        desc: "Extract printable strings of length >= 4 from mixed NUL-delimited bytes",
        in: "AB\x00hello\x00world!",
        param: "minLen=4, encoding='ascii', ccMode=true",
        out: "hello\nworld!",
        run: { dir: "run", params: { minLen: 4, encoding: "ascii", ccMode: true }, match: "exact" },
      },
    ],
    tips: [
      "Enable `utf16le` or `both` when analyzing Windows executables, .NET assemblies, or NTFS artifacts.",
      "Use `showOffset=true` to locate hardcoded strings or keys inside large firmware dumps.",
    ],
    aka: [
      "strings",
      "binary strings extract",
      "ASCII strings finder",
      "UTF-16LE strings",
      "reverse engineering strings",
      "Sysinternals strings equivalent",
      "printable byte scanner",
      "ELF PE strings dump",
      "firmware strings extractor",
      "CTF binary strings",
    ],
  },
  pdfObjects: {
    what: "PDF Object Parser inspects PDF indirect objects (`obj ... endobj`), header attributes, and automatically decompresses `FlateDecode` streams.",
    principle: "Locates the `%PDF-` signature within the first 1024 bytes, scans indirect object blocks matching `<num> <gen> obj ... endobj`, extracts dictionary metadata (`/Type`, `/Subtype`, `/Filter`), and inflates zlib/deflate streams tagged `/FlateDecode` to expose hidden text operators or embedded data.",
    usage: "Provide a PDF file in binary input (`inputEnc='auto'`) and keep `decodeFlate=true` to inspect both the object table and decompressed stream contents.",
    examples: [
      {
        desc: "Parse object table and decompress FlateDecode stream from a 145-byte PDF",
        in: "Minimal PDF-1.4 bytes with FlateDecode stream",
        param: "decodeFlate=true",
        out: "hello stream",
        run: {
          dir: "run",
          inputHex: "255044462d312e340a312030206f626a0a3c3c202f54797065202f436174616c6f67203e3e0a656e646f626a0a322030206f626a0a3c3c202f4c656e677468203233202f46696c746572202f466c6174654465636f6465203e3e0a73747265616d0a7801010c00f3ff68656c6c6f2073747265616d1ebb04c10a656e6473747265616d0a656e646f626a0a2525454f460a",
          params: { decodeFlate: true },
          match: "contains",
        },
      },
    ],
    tips: [
      "CTF flags frequently hide in uncompressed or `FlateDecode` object streams (`/ObjStm`, `/Contents`, `/EmbeddedFile`) or incremental updates.",
      "Uncheck `decodeFlate` if you only want the structural object map without dumping large binary image streams.",
    ],
    aka: [
      "PDF objects",
      "PDF FlateDecode",
      "pdf-parser equivalent",
      "PDF stream extractor",
      "indirect obj parser",
      "PDF forensics",
      "inflate PDF stream",
      "PDF Catalog Inspector",
      "embedded PDF data finder",
      "PDF zlib decoder",
    ],
  },
  ooxmlMeta: {
    what: "OOXML Metadata Extractor extracts author, title, revision, and custom property fields from `.docx`, `.xlsx`, and `.pptx` containers.",
    principle: "Office Open XML documents are standard ZIP archives. Following `EOCD -> CD -> LFH`, this tool extracts `docProps/core.xml`, `docProps/app.xml`, and `docProps/custom.xml`, decompresses deflate entries, and parses XML metadata properties.",
    usage: "Supply a `.docx`, `.xlsx`, or `.pptx` file (or hex/Base64 ZIP bytes) to dump all discovered `docProps` metadata key-value pairs.",
    examples: [
      {
        desc: "Extract Dublin Core title and creator from docProps/core.xml inside an OOXML ZIP",
        in: "Minimal OOXML ZIP bytes containing docProps/core.xml",
        param: "inputEnc='auto'",
        out: "core:title: Test title",
        run: {
          dir: "run",
          inputHex: "504b030414000000000000488759b2769f36640000006400000011000000646f6350726f70732f636f72652e786d6c3c63703a636f726550726f706572746965733e3c64633a7469746c653e54657374207469746c653c2f64633a7469746c653e3c64633a63726561746f723e416c6963653c2f64633a63726561746f723e3c2f63703a636f726550726f706572746965733e504b01021e0314000000000000488759b2769f366400000064000000110000000000000000000000000000000000646f6350726f70732f636f72652e786d6c504b050600000000010001003f000000930000000000",
          params: { inputEnc: "auto" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Author names, company strings, editing times, and custom properties in `docProps/custom.xml` often hold OSINT or CTF clues.",
      "Also inspect `word/comments.xml` or embedded media via ZIP tools if `docProps` shows nothing unusual.",
    ],
    aka: [
      "OOXML metadata",
      "docx metadata extractor",
      "xlsx metadata",
      "pptx docProps parser",
      "Office Open XML forensics",
      "docProps core.xml",
      "Office author inspector",
      "document properties extractor",
      "ZIP OOXML metadata",
      "docx OSINT tool",
    ],
  },
  apkManifest: {
    what: "APK Manifest Parser extracts `AndroidManifest.xml` from APK/ZIP archives and decodes Android binary AXML into readable package metadata, permissions, and components.",
    principle: "Locates `AndroidManifest.xml` inside the APK ZIP container. Plaintext XML is parsed directly; compiled binary AXML (`0x00080003`) decodes the UTF-8/UTF-16 string pool, XML namespace stacks, `START_ELEMENT` records, and typed `Res_value` attributes into readable XML and structured component summaries.",
    usage: "Pass an `.apk` file (or extracted binary `AndroidManifest.xml` / ZIP bytes) to inspect package ID, SDK versions, permissions, activities, services, receivers, and exported flags.",
    examples: [
      {
        desc: "Decode package name from binary AXML AndroidManifest.xml inside an APK ZIP",
        in: "Minimal APK ZIP bytes with binary AXML",
        param: "inputEnc='auto'",
        out: "package: com.example.app",
        run: {
          dir: "run",
          inputHex: "504b030414000000000000488759335fe262900000009000000013000000416e64726f69644d616e69666573742e786d6c030008009000000001001c00500000000300000000000000000100002800000000000000000000000b0000001500000008086d616e69666573740007077061636b616765000f0f636f6d2e6578616d706c652e6170700000020110003800000001000000ffffffffffffffff00000000140014000100000000000000ffffffff01000000020000000800000302000000504b01021e0314000000000000488759335fe2629000000090000000130000000000000000000000000000000000416e64726f69644d616e69666573742e786d6c504b0506000000000100010041000000c10000000000",
          params: { inputEnc: "auto" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Check `exported=\"true\"` activities/providers and custom permissions during Android reverse-engineering triage.",
      "Binary AXML integers pointing into `0x7f......` refer to compiled `resources.arsc` resource IDs.",
    ],
    aka: [
      "APK manifest",
      "AXML parser",
      "AndroidManifest.xml decoder",
      "binary XML Android",
      "APK metadata inspector",
      "Android package parser",
      "aapt dump xmltree equivalent",
      "Android permissions viewer",
      "APK reverse triage",
      "AXML string pool decoder",
    ],
  },
  elfInfo: {
    what: "ELF Executable Info parses ELF32/ELF64 headers, Program Headers (`PT_INTERP`, `PT_DYNAMIC`), and dynamic library dependencies (`DT_NEEDED`).",
    principle: "Verifies magic `\\x7fELF`, reads `EI_CLASS` (32/64-bit) and `EI_DATA` (little/big endian), extracts `e_type` (`ET_EXEC`, `ET_DYN`), `e_machine`, `e_entry`, program/section counts, and resolves virtual addresses through `PT_LOAD` segments to display the dynamic linker path and `DT_NEEDED` shared libraries.",
    usage: "Upload or pass an ELF binary, shared library (`.so`), or core file (`inputEnc='auto'`) to inspect architecture, bitness, PIE/non-PIE type, entry point, and linked libraries.",
    examples: [
      {
        desc: "Inspect minimal 64-bit x86-64 ELF executable header (entry 0x401000)",
        in: "ELF64 x86-64 minimal header bytes",
        param: "inputEnc='auto'",
        out: "0x401000",
        run: {
          dir: "run",
          inputHex: "7f454c4602010100000000000000000002003e000100000000104000000000000000000000000000000000000000000000000000400038000000400000000000",
          params: { inputEnc: "auto" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Note that modern PIE executables report `e_type = ET_DYN` (shared object type) alongside a `PT_INTERP` interpreter.",
      "Always check architecture and endianness before loading shellcode or disassembly blocks.",
    ],
    aka: [
      "ELF info",
      "readelf header",
      "ELF64 ELF32 parser",
      "Linux binary triage",
      "DT_NEEDED inspector",
      "PT_INTERP reader",
      "PIE executable check",
      "e_entry e_machine viewer",
      "shared object header info",
      "reverse ELF metadata",
    ],
  },
  peInfo: {
    what: "PE Executable Info parses Windows `MZ`/`PE` headers, COFF machine type, Optional Header (`PE32`/`PE32+`), subsystem, entry RVA, and section counts.",
    principle: "Validates `MZ` (`0x5A4D`), follows `e_lfanew` at `0x3C` to `PE\\0\\0`, reads COFF `Machine` and `Characteristics` (`IMAGE_FILE_DLL = 0x2000`), and inspects the Optional Header magic (`0x10B` for 32-bit `PE32`, `0x20B` for 64-bit `PE32+`) to report `ImageBase`, `AddressOfEntryPoint`, and `Subsystem`.",
    usage: "Supply a `.exe`, `.dll`, or `.sys` file in binary input (`inputEnc='auto'`) to view architecture, bitness, module type, entry RVA, and section metadata.",
    examples: [
      {
        desc: "Parse minimal 32-bit x86 Windows console PE header (entry RVA 0x2000)",
        in: "Minimal 512-byte PE32 binary",
        param: "inputEnc='auto'",
        out: "0x2000",
        run: {
          dir: "run",
          inputHex: "4d5a000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000504500004c010100000000000000000000000000e0000f010b0100000000000000000000000000000020000000000000000000000000400000100000000200000000000000000000000000000000000000000000000200000000000003000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
          params: { inputEnc: "auto" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Remember `AddressOfEntryPoint` is an RVA relative to `ImageBase`, not a raw file offset.",
      "Unusual section names (such as `UPX0`) or very high section entropy suggest packing.",
    ],
    aka: [
      "PE info",
      "MZ PE parser",
      "Windows EXE DLL header",
      "PE32 PE32+ inspector",
      "e_lfanew header dump",
      "COFF header viewer",
      "AddressOfEntryPoint RVA",
      "Windows binary triage",
      "OptionalHeader subsystem",
      "reverse PE metadata",
    ],
  },
  cborEncode: {
    what: "CBOR Encode serializes JSON values into RFC 8949 Concise Binary Object Representation (`hex` or `Base64`).",
    principle: "Every CBOR data item begins with a 1-byte initial header combining a 3-bit major type (`0` unsigned int, `1` negative int, `2` byte string, `3` text string, `4` array, `5` map, `7` float/simple) and a 5-bit additional info field (`0..23` inline, `24..27` for 1/2/4/8-byte argument).",
    usage: "Enter valid JSON in Input, choose `outEnc` (`hex` or `base64`), and run to serialize into CBOR.",
    examples: [
      {
        desc: "Encode {\"a\":1} into CBOR hex",
        in: "{\"a\":1}",
        param: "outEnc='hex'",
        out: "a1616101",
        run: { dir: "run", params: { outEnc: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "CBOR is a binary encoding (like JSON/MsgPack), not cryptographic protection; pair with CBOR Decode to inspect payloads.",
      "Widely used in FIDO2/WebAuthn (`COSE`), IoT CoAP messages, and signed telemetry tokens (`CWT`).",
    ],
    aka: [
      "CBOR encode",
      "RFC 8949 serializer",
      "JSON to CBOR",
      "Concise Binary Object Representation",
      "WebAuthn COSE CBOR",
      "compact binary JSON",
      "CBOR major type encoder",
      "CWT binary encoding",
      "IoT CoAP serialization",
      "hex CBOR generator",
    ],
  },
  msgpackEncode: {
    what: "MessagePack Encode serializes JSON values into compact binary MessagePack (`hex` or `Base64`).",
    principle: "MessagePack uses compact type-tagged format bytes: small non-negative integers `0..127` fit in a single byte (`0x00..0x7F`), negative integers `-32..-1` use `0xE0..0xFF`, short strings/arrays/maps pack lengths inline (`0xA0|n`, `0x90|n`, `0x80|n`), and IEEE 754 floats/doubles use `0xCA`/`0xCB`.",
    usage: "Paste JSON text into Input, select `outEnc` (`hex` or `base64`), and run to produce MessagePack bytes.",
    examples: [
      {
        desc: "Encode {\"a\":1} into MessagePack hex",
        in: "{\"a\":1}",
        param: "outEnc='hex'",
        out: "81a16101",
        run: { dir: "run", params: { outEnc: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Notice `0x81` (`fixmap` size 1) + `0xA1` (`fixstr` len 1) + `'a'` + `0x01` (`fixint` 1) produces just 4 bytes.",
      "Often encountered in Redis Lua RPC, game protocols, and telemetry RPC payloads.",
    ],
    aka: [
      "MessagePack encode",
      "MsgPack serializer",
      "JSON to MessagePack",
      "binary JSON MsgPack",
      "fixmap fixstr encoder",
      "compact RPC serialization",
      "MsgPack hex generator",
      "Redis MsgPack payload",
      "MessagePack wire format",
      "binary object encoder",
    ],
  },
  bsonSerialize: {
    what: "BSON Serialize converts a JSON object into MongoDB's little-endian Binary JSON (`BSON`) document format.",
    principle: "A BSON document starts with a 4-byte little-endian `int32` total byte length, followed by typed elements (`0x0A` null, `0x08` bool, `0x02` UTF-8 string with length+NUL, `0x10` int32, `0x12` int64, `0x01` double, `0x03`/`0x04` subdocument/array) each carrying a NUL-terminated C-string key, and ends with a `0x00` byte.",
    usage: "Enter a JSON object (root must be an object/array) in Input, choose `outEnc` (`hex` or `base64`), and run to serialize.",
    examples: [
      {
        desc: "Serialize {\"a\":1} into a 12-byte BSON document",
        in: "{\"a\":1}",
        param: "outEnc='hex'",
        out: "0c0000001061000100000000",
        run: { dir: "run", params: { outEnc: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Unlike CBOR/MsgPack, BSON includes explicit field lengths so MongoDB engines can skip fields without parsing every subvalue.",
      "Root BSON documents are always dictionaries/maps rather than bare scalars.",
    ],
    aka: [
      "BSON serialize",
      "Binary JSON",
      "MongoDB BSON encoder",
      "JSON to BSON",
      "BSON wire document",
      "little-endian BSON builder",
      "BSON hex generator",
      "MongoDB document format",
      "typed binary JSON",
      "BSON payload encoder",
    ],
  },
  phpSerializeGenerate: {
    what: "PHP Serialize Generate converts JSON values into PHP `serialize()` representation strings.",
    principle: "PHP `serialize()` emits ASCII type tags: `N;` for `null`, `b:1;` / `b:0;` for booleans, `i:<n>;` for integers, `d:<x>;` for floats, `s:<byteLen>:\"...\";` for UTF-8 strings (counting exact UTF-8 bytes), and `a:<count>:{k;v;...}` for indexed or associative arrays.",
    usage: "Enter JSON text in Input and run to generate the equivalent PHP `serialize()` payload.",
    examples: [
      {
        desc: "Convert {\"a\":1} into a PHP serialized associative array",
        in: "{\"a\":1}",
        param: "(no parameters)",
        out: "a:1:{s:1:\"a\";i:1;}",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "String length prefixes count raw UTF-8 bytes rather than character count; multi-byte characters expand `s:<len>`.",
      "For PHP object injection testing (`O:ClassName:props:{...}`), inspect output structure before adapting class names.",
    ],
    aka: [
      "PHP serialize",
      "JSON to PHP serialize",
      "PHP object string generator",
      "PHP session payload builder",
      "PHP unserialize input",
      "a:N s:N i:N serializer",
      "PHP array serialization",
      "CTF PHP pop chain helper",
      "PHP data serializer",
      "serialize() formatter",
    ],
  },
  protobufEncode: {
    what: "Protobuf Encode serializes JSON objects into Google Protocol Buffers binary wire format using a simplified `.proto` field definition.",
    principle: "Each encoded field starts with a base-128 varint tag $T = (\\text{fieldNumber} \\ll 3) \\mid \\text{wireType}$. Wire type `0` encodes varints (`int32`/`uint64`/`bool`/`sint32` ZigZag), wire type `1` encodes 64-bit fixed/double, wire type `2` writes varint byte length followed by UTF-8 strings or embedded bytes/messages, and wire type `5` writes 32-bit fixed/float.",
    usage: "Enter a JSON object in Input, provide field definitions in `schema` (e.g. `message Foo { int32 a = 1; }` or `1: int32 a`), select `outEnc` (`hex` or `base64`), and run.",
    formulas: [
      { label: "Protobuf field tag", tex: "\\text{tag} = (\\text{field\\_number} \\times 8) + \\text{wire\\_type}" },
    ],
    examples: [
      {
        desc: "Encode {a: 150} using int32 field #1 into Protobuf wire hex",
        in: "{\"a\":150}",
        param: "schema='message Foo { int32 a = 1; }', outEnc='hex'",
        out: "089601",
        run: { dir: "run", params: { schema: "message Foo { int32 a = 1; }", outEnc: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Classic Google documentation example: field `1` varint value `150` encodes to `08 96 01` (`0x96 = 0x80 | 0x16`, `0x01 << 7 = 128`, `128 + 22 = 150`).",
      "Zero/false default fields are omitted in proto3 wire conventions unless explicitly populated.",
    ],
    aka: [
      "Protobuf encode",
      "Protocol Buffers wire format",
      "JSON to Protobuf",
      "varint tag encoder",
      "gRPC binary payload",
      "proto3 wire serializer",
      "ZigZag sint32 encoder",
      "protobuf hex generator",
      "08 96 01 varint example",
      "schema-driven binary encoder",
    ],
  },
  unitConv: {
    what: "Unit Converter translates values across CTF- and reverse-engineering-relevant domains: data sizes (SI vs IEC), bit/byte rates, time durations, timestamp epochs, frequencies, and angles.",
    principle: "Data-size conversion displays both SI decimal prefixes ($1\\text{ KB} = 10^3\\text{ B}$, BIPM) and IEC binary prefixes ($1\\text{ KiB} = 2^{10}\\text{ B}$, IEC 80000-13) side by side using exact `BigInt` arithmetic for integer byte counts. Timestamp mode bridges Unix (`1970`), Windows FILETIME (`1601`), Apple Cocoa (`2001`), and Excel epochs.",
    usage: "Enter a value with unit (such as `1 GiB`, `100 Mbps`, `1700000000`, `2.4 GHz`, or `180 deg`), adjust `tsEpoch` if disambiguating bare timestamps, and run.",
    formulas: [
      { label: "SI vs IEC prefix ratio", tex: "1\\text{ GiB} = 2^{30}\\text{ B} = 1{,}073{,}741{,}824\\text{ B} \\neq 10^9\\text{ B} = 1\\text{ GB}" },
    ],
    examples: [
      {
        desc: "Convert 1 GiB into exact bytes plus SI and IEC tables",
        in: "1 GiB",
        param: "tsEpoch='auto'",
        out: "1073741824 B",
        run: { dir: "run", params: { tsEpoch: "auto" }, match: "contains" },
      },
    ],
    tips: [
      "Notice network rates (`Mbps`, bits/s) differ by a factor of `8` from transfer speeds (`MB/s` or `MiB/s`).",
      "Set `tsEpoch` explicitly when inspecting 18-digit Windows FILETIME values or Apple CoreData timestamps.",
    ],
    aka: [
      "unit converter",
      "SI vs IEC bytes",
      "GiB to bytes",
      "KiB MiB converter",
      "bitrate to byte rate",
      "Windows FILETIME timestamp",
      "frequency wavelength period",
      "degrees radians converter",
      "CTF unit conversion",
      "BigInt byte calculator",
    ],
  },
  foremostCarve: {
    what: "File Carver (Foremost JS) scans raw disk images, traffic dumps, and concatenated polyglot binaries for known header/footer signatures and carves embedded files.",
    principle: "Matches format magic signatures (`FF D8 FF` ... `FF D9` for JPEG, `89 50 4E 47` ... `IEND` for PNG, `50 4B 03 04` ... `50 4B 05 06` EOCD for ZIP, `GIF87a`/`GIF89a` ... `3B`, `%PDF-` ... `%%EOF`), slices contiguous spans above `minSize`, deduplicates byte-identical artifacts, and emits downloadable files.",
    usage: "Provide raw binary input, list target `formats` (`jpg,png,zip,gif,pdf`), set `minSize` in bytes to filter noise, and run to carve embedded payloads.",
    examples: [
      {
        desc: "Carve a 22-byte embedded JPEG signature span",
        in: "Raw binary bytes containing FF D8 FF ... FF D9",
        param: "formats='jpg', minSize=8",
        out: "carve_",
        run: {
          dir: "run",
          inputHex: "ffd8ffe000104a46494600010100000100010000ffd9",
          params: { formats: "jpg", minSize: 8 },
          match: "contains",
        },
      },
    ],
    tips: [
      "Equivalent to classic forensic `foremost` / `binwalk` header-footer carving directly inside the browser.",
      "Carved ZIP files with trailing data or damaged central directories can be passed directly into ZIP Pseudo-Encryption Repair.",
    ],
    aka: [
      "file carving",
      "Foremost JS",
      "binwalk carve equivalent",
      "polyglot file splitter",
      "magic header footer carver",
      "disk image file extractor",
      "embedded PNG JPEG carver",
      "forensic trailer carve",
      "ZIP polyglot extractor",
      "raw dump file recovery",
    ],
  },
  trafficReadable: {
    what: "Traffic Readable Analyzer parses `pcap` and `pcapng` captures into human-readable summaries of USB HID keystrokes/mouse tracks, HTTP/DNS/TLS/MQTT sessions, and automatic flag matches.",
    principle: "Identifies `libpcap` (`0xA1B2C3D4` / `0xD4C3B2A1` / nanosecond variants) and `pcapng` (`SHB`/`IDB`/`EPB` blocks), dispatches by `linkType` (Ethernet `1`, USB `189`/`220`/`249`), translates USB HID keyboard scancodes (respecting Shift/CapsLock/Backspace) or mouse deltas, reconstructs TCP streams and HTTP/DNS/TLS summaries, and scans decoded output for flag patterns.",
    usage: "Supply a `.pcap` or `.pcapng` capture in binary input, adjust USB keyboard options (`backspace`, `capsInitial`) or PNG trace scaling (`pngMaxSide`), and run.",
    examples: [
      {
        desc: "Summarize a little-endian pcap packet containing UDP DNS traffic",
        in: "Minimal 79-byte libpcap Ethernet/IPv4/UDP packet",
        param: "backspace=true, capsInitial=false",
        out: "10.0.0.1",
        run: {
          dir: "run",
          inputHex: "d4c3b2a1020004000000000000000000ffff00000100000000f1536500000000370000003700000000112233445566778899aabb08004500002900010000401100000a0000010a0000021234003500150000666c61677b706361705f6f6b7d",
          params: { backspace: true, capsInitial: false },
          match: "contains",
        },
      },
    ],
    tips: [
      "Great first-pass triage for CTF USB keyboard/mouse challenges and HTTP/DNS exfiltration captures.",
      "Toggle `backspace=false` if an attacker intentionally typed misleading characters and erased them.",
    ],
    aka: [
      "traffic readable",
      "pcap analyzer",
      "pcapng parser",
      "USB HID keyboard pcap",
      "USB mouse trajectory pcap",
      "Wireshark capture summary",
      "DNS HTTP TCP stream extract",
      "MQTT packet analyzer",
      "CTF network forensics",
      "pcap flag scanner",
    ],
  },
  morseWav: {
    what: "Morse WAV Codec synthesizes clean raised-cosine Morse audio WAV files from text (`Encode`) and demodulates Morse recordings back into text with diagnostic telemetry (`Decode`).",
    principle: "Encoding generates sinusoidal beeps at `freq` Hz (`sr` sample rate) with `rampMs` raised-cosine click-suppression envelopes using standard `1:3:7` dot/dash/word timing. Decoding computes 5 ms RMS energy envelopes, runs adaptive bimodal thresholding, classifies dot/dash/gap durations against inferred WPM unit duration, and reports SNR and timing confidence.",
    usage: "Use Encode (`dir='encode'`) with plaintext and tone settings (`wpm`, `freq`, `sr`) to create a WAV, or supply a WAV recording to Decode (`dir='decode'`) to extract the Morse string and plaintext.",
    examples: [
      {
        desc: "Synthesize Morse audio WAV for 'SOS' (800 Hz, 8000 Hz sample rate)",
        in: "SOS",
        param: "dir='encode', freq=800, sr=8000",
        out: "UklGRuSKAABXQVZF",
        run: { dir: "encode", params: { freq: 800, sr: 8000 }, match: "contains" },
      },
    ],
    tips: [
      "Decode supports 8/16/24/32-bit PCM, IEEE float 32/64, and mu-law WAV files across arbitrary sample rates.",
      "If auto-WPM fails on noisy or clipped audio, set explicit `unit` (ms) or `wpm` and inspect the diagnostic block.",
    ],
    aka: [
      "Morse WAV",
      "audio Morse decoder",
      "Morse tone generator",
      "CW audio demodulator",
      "WAV RMS envelope Morse",
      "CTF audio Morse code",
      "dit dah WAV encoder",
      "adaptive threshold Morse",
      "radio Morse audio decode",
      "morse2text WAV",
    ],
  },

  gifSizeRecover: {
    what: "GIF headers carry no checksum, so edited dimensions look perfectly normal — but the LZW-decoded pixel count cannot lie: it must equal frame width × height.",
    principle:
      "Both the logical screen descriptor and the image descriptor store plain width/height fields with no CRC (unlike PNG's IHDR).\n\n" +
      "The criterion comes from the pixel stream itself: the LZW-decoded pixel total n is a physical constraint that must equal `frame width × frame height`. Any mismatch means the declared size is untrustworthy (the author edited the header, or extra pixels were stuffed into the stream).\n\n" +
      "**Why detect-only instead of auto-fix**: the true dimensions do not necessarily satisfy `n % width === 0`. Measured on misc36, LZW decodes 243000 pixels while the true size is 940×250 (235000) — the surplus is trailing padding. Among the divisors of 243000, 972×250 divides evenly but renders visibly distorted. So auto mode only lists candidates and explicitly states that the list is not guaranteed to contain the true answer.\n\n" +
      "Frame states are tallied in five buckets: skipped (declared size over the probe cap) / decode failure / truncated (missing EOD) / verified match / verified mismatch. A decode failure is not a match — when no frame could be verified the report says \"unverified\" rather than \"passed\".",
    usage: "Upload a GIF. Auto mode validates the pixel count and lists divisor candidates. Switch to manual mode to force width/height (0 = leave unchanged), which writes back both the logical screen descriptor and the first frame's image descriptor. When the true size is not among the divisor candidates, tick batch export and fill the range-brute-force bounds to enumerate that region directly.",
    examples: [
      { in: "misc36.gif (declares 900×150)", out: "LZW decodes 243000 pixels ≠ 135000 → reports tampered dimensions, lists 77 divisor candidates", desc: "The true 940×250 is not among them; use range brute force or manual mode" },
      { in: "width=940, height=250", param: "mode=manual", out: "writes a 940×250 repaired file with a clearly readable flag", desc: "manual path — both the logical screen and the frame descriptor must be rewritten" },
      { in: "corrupt GIF whose LZW uses an invalid code", out: "reports \"LZW pixel count unknown (unverified)\" instead of \"no tampering found\"", desc: "a decode failure is not a match; unverified frames are excluded from the conclusion" },
    ],
    tips: [
      "The true size is often absent from the divisor candidates (trailing padding). Fill the range-brute-force bounds to enumerate directly; leaving a bound empty reuses the declared value.",
      "Header fields alone cannot reveal GIF dimension tampering (no checksum) — you must decode LZW and count pixels. That is what separates this op from gifFrames / gifComment / gifTiming.",
      "Both the logical screen descriptor and the first frame's image descriptor must be rewritten; changing only the logical screen leaves most decoders cropping by the frame descriptor.",
      "Multi-frame GIFs only validate per-frame pixel counts; inter-frame disposal/transparent compositing semantics are not handled.",
    ],
    aka: [
      "gif size recover", "gif dimension check", "gif dimension fix", "gif lzw pixel count",
      "gif width recover", "gif height recover", "gif size tampering", "gif stego size",
      "gif header no checksum", "gif hidden content", "gif size bruteforce", "gif range bruteforce",
      "lzw pixel count check", "gif dimensions fix", "gif frame size check",
    ],
  },
};
