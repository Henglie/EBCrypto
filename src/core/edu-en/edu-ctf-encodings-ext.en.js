/*
 * edu-ctf-encodings-ext.en.js — English edu card shard for extended CTF & classical/phonetic encodings
 * (jother / rrencode / shadowCipher / bopomofo).
 * Pure data shard: zero dependencies, no side effects.
 */
export default {
  jother: {
    what:
      "Jother is an esoteric JavaScript coercion encoding that represents arbitrary strings or executable scripts using strictly **8 characters**: `!`, `+`, `[`, `]`, `(`, `)`, `{`, and `}`. Compared with 6-character JSFuck (`[]()!+`), adding the empty object literal `{}` allows `({}+[])` to yield `\"[object Object]\"` directly, dramatically shortening expressions for `o`, `b`, `j`, `c`, `O`, `[`, `]`, and space.",
    principle:
      "Jother exploits ECMA-262 implicit type conversions (`ToPrimitive`, `ToNumber`, `ToString`) and bracket property indexing to synthesize every character from minimal primitives:\n\n" +
      "- **Seed strings**: `![]+[]` yields `\"false\"`, `!![]+[]` yields `\"true\"`, `[][[]]+[]` yields `\"undefined\"`, `+[![]]+[]` yields `\"NaN\"`, and `({}+[])` yields `\"[object Object]\"`.\n" +
      "- **Integer indices**: `+[]` produces $0$, `+!+[]` produces $1$, repeated `!+[]` sums build digits $0 \\le d \\le 9$, and string concatenation coerced with unary `+` constructs arbitrary integers $n$.\n" +
      "- **Constructors and arbitrary code units**: Once `c,o,n,s,t,r,u` assemble `\"constructor\"`, `([]+[])[\"constructor\"]` (`String`) plus base-$r$ `Number.prototype.toString(r)` ($17 \\le r \\le 36$) supply the remaining lowercase letters, and `String[\"fromCharCode\"](c)` covers all BMP code units $c \\in [0, 65535]$.\n\n" +
      "**Zero-`eval` Safe Decoding**: This tool **never** invokes `eval()` or `new Function()`. Decoding runs a deterministic recursive-descent static AST evaluator with hard step and depth budgets that interprets only pure literal coercions and whitelisted read-only methods; `Function(code)()` script wrappers are safely unwrapped to reveal their source string without executing arbitrary code.",
    usage:
      "- **Encode**: Supply any ASCII or UTF-16 text (up to `4,096` UTF-16 code units). Set `mode` to `string` (default, evaluates directly to the original string) or `script` (wraps the payload in a `Function(expr)()` harness).\n" +
      "- **Decode**: Paste an expression composed solely of `!+[](){}` and whitespace (compatible with both Jother and common JSFuck subsets) to statically recover the decoded string or unwrapped script body.",
    examples: [
      {
        in: "ab",
        param: "mode=string",
        out: "(![]+[])[+!+[]]+({}+[])[!+[]+!+[]]",
        desc: "Shows `{}` in action: `(![]+[])[+!+[]]` extracts `'a'` from `\"false\"[1]` and `({}+[])[!+[]+!+[]]` extracts `'b'` from `\"[object Object]\"[2]`",
        run: { dir: "encode", params: { mode: "string" } },
      },
      {
        in: "(![]+[])[+[]]+(![]+[])[+!+[]]+(![]+[])[!+[]+!+[]]+(![]+[])[!+[]+!+[]+!+[]]+(![]+[])[!+[]+!+[]+!+[]+!+[]]",
        param: "mode=string",
        out: "false",
        desc: "Zero-eval static AST decoding of `(![]+[])[0..4]` back into `\"false\"`",
        run: { dir: "decode", params: { mode: "string" } },
      },
    ],
    formulas: [
      {
        tex: "\\Sigma_{\\text{Jother}} = \\{\\,!,\\; +,\\; [,\\; ],\\; (,\\; ),\\; \\{,\\; \\}\\,\\}, \\quad |\\Sigma_{\\text{Jother}}| = 8",
        caption: "The 8-character Jother alphabet, extending 6-character JSFuck with `{` and `}`",
      },
      {
        tex: "\\mathrm{encode}(c) = \\mathrm{String}[\\text{\"fromCharCode\"}](c), \\quad c \\in [0,\\, 2^{16}-1]",
        caption: "General UTF-16 code-unit fallback via `String.fromCharCode`",
      },
    ],
    tips: [
      "Quick identification: payloads using strictly `[]()!+` are 6-char JSFuck, whereas payloads that also contain `{` and `}` (especially `({}+[])`) are 8-char Jother.",
      "Never paste untrusted Jother CTF payloads straight into a browser console; this decoder inspects the AST statically with zero `eval` so malicious scripts cannot run.",
      "Expressions relying on host-specific DOM globals (`window`, `document`) outside pure ECMA-262 coercion are rejected cleanly or surfaced as unwrapped source text rather than executed.",
    ],
    aka: [
      "Jother", "Jother Encoding", "8-char JS Encoding", "Eight-Character JS",
      "!+[](){} Encoding", "JavaScript Symbol Obfuscation", "Object Coercion JS",
      "JSFuck Variant", "Non-Alphanumeric JavaScript", "Esoteric JS Codec",
      "Jother Decoder", "Static Jother AST", "tcatfly Jother", "JS 8-Symbol Codec",
    ],
  },

  rrencode: {
    what:
      "rrencode is a classic esoteric Ruby obfuscation encoding originally introduced by Yuichi Yoshida (analogous to Perl's `ppencode`) that transforms arbitrary text or scripts into pure non-alphanumeric Ruby symbol expressions, paired here with a Ruby reserved-keyword nibble variant. Decoding uses a pure-JavaScript static evaluator with zero external interpreter execution.",
    principle:
      "- **Non-alphanumeric symbol mode (`symbol`)**: Exploits Ruby's built-in input line-number global `$.` (guaranteed integer $0$ before reading) and bitwise complement negation `-~_` yielding $-(\\sim 0) = 1$, then constructs all 8 powers of two $2^0 \\dots 2^7$ via left shifts `<<` into underscore-only locals (`_` through `_________`). Each UTF-8 byte $b \\in [0, 255]$ is rebuilt by bitwise OR, appended to `$_` via `$_ << (...)`, and written to stdout with `$> << $_` using zero ASCII letters `[A-Za-z]` or digits `[0-9]`.\n" +
      "- **Reserved-keyword mode (`keyword`)**: Maps the 16 nibble values $0\\text{x}0 \\dots 0\\text{xF}$ bijectively onto 16 distinct Ruby reserved keywords (`and`, `or`, `not`, `nil`, `true`, `false`, `self`, `if`, `then`, `else`, `elsif`, `case`, `when`, `for`, `in`, `do`), encoding each UTF-8 byte as two keywords inside `begin ... end`.\n\n" +
      "**Zero-Execution Safe Decoder**: Decoding statically evaluates the integer/bitwise AST and byte buffer in pure JS without invoking `eval` or launching a Ruby subprocess.",
    usage:
      "- Select `variant`: `symbol` (default, non-alphanumeric Ruby statements) or `keyword` (Ruby reserved-keyword nibble stream).\n" +
      "- **Encode**: Enter any UTF-8 text (up to `65,536` bytes) to generate the corresponding rrencode representation.\n" +
      "- **Decode**: Paste symbol-mode statements or keyword-mode tokens to reconstruct the exact original UTF-8 text.",
    examples: [
      {
        in: "Hi",
        param: "variant=symbol",
        out: "_=$.;__=-~_;___=__+__;____=___<<__;_____=____<<__;______=_____<<__;_______=______<<__;________=_______<<__;_________=________<<__;$_=\"\";$_<<(_____|________);$_<<(__|_____|_______|________);$><<$_",
        desc: "Zero-alphanumeric Ruby symbol output: `'H' = 72 = 8 | 64`, `'i' = 105 = 1 | 8 | 32 | 64`, valid across Ruby 1.8 through 3.x",
        run: { dir: "encode", params: { variant: "symbol" } },
      },
      {
        in: "begin true nil false true true self end",
        param: "variant=keyword",
        out: "CTF",
        desc: "Ruby reserved-keyword decoding: 6 keywords decode to bytes `0x43 0x54 0x46` (`CTF`)",
        run: { dir: "decode", params: { variant: "keyword" } },
      },
    ],
    formulas: [
      {
        tex: "-(\\sim 0) = 1, \\quad b = \\sum_{k=0}^{7} b_k \\cdot 2^k = \\bigvee_{\\{k \\mid b_k = 1\\}} (1 \\ll k), \\quad b \\in [0, 255]",
        caption: "Digit-free byte reconstruction in `symbol` mode using `$. = 0`, `-~_`, shifts, and bitwise OR",
      },
      {
        tex: "b = 16 \\cdot h + l, \\quad h = \\lfloor b / 16 \\rfloor \\in [0,15], \\; l = b \\bmod 16 \\in [0,15]",
        caption: "4-bit nibble split mapped bijectively onto 16 Ruby reserved keywords in `keyword` mode",
      },
    ],
    tips: [
      "Spotting rrencode in CTFs: blocks packed with Ruby globals (`$.`, `$_`, `$=`, `$>`) and bitwise operators with zero letters or digits point to Ruby `rrencode`; pure Perl keyword prose points to `ppencode`.",
      "Legacy Ruby 1.8 payloads relying on deprecated `$=` or regex match globals `$~`/`$&` should be inspected by replacing their execution sink (`eval` → `puts`) inside an isolated sandbox rather than run directly.",
      "This encoder avoids deprecated Ruby 1.8-only globals (`$=`) so its `symbol` output remains valid across modern Ruby 2.x and 3.x as well as Ruby 1.8/1.9.",
    ],
    aka: [
      "rrencode", "Ruby Symbol Encoding", "Non-Alphanumeric Ruby",
      "Ruby Obfuscation", "Yuichi Yoshida rrencode", "Ruby ppencode",
      "Ruby Keyword Encoding", "Ruby Reserved Words Codec", "rrencode.rb",
      "Ruby Jail Encoding", "Esoteric Ruby Codec", "Symbol-Only Ruby",
      "CTF Ruby Encoding", "Ruby Punctuation Code",
    ],
  },

  shadowCipher: {
    what:
      "The Shadow Cipher (also called The Shadow's Code) comes from Maxwell Grant's (Walter B. Gibson) 1934 pulp novelette *The Chain of Death*, later popularized in Chapter 7 of Martin Gardner's *Codes, Ciphers and Secret Writing* (1972). **Disambiguation**: This is Maxwell Grant's 1934 directional-rotation cipher, completely distinct from the fictional Babylon 5 Shadow alien alphabet.",
    principle:
      "The cipher achieves polyalphabetic-like visual variation by pairing geometric base glyphs with four clock-pointer orientation markers:\n\n" +
      "- **Six 4-orientation cyclic groups (24 letters)**: Twenty-four letters divide into 6 geometric base forms (`1`–`6`), each taking 4 orthogonal orientations $d \\in \\{0:\\uparrow,\\; 1:\\rightarrow,\\; 2:\\downarrow,\\; 3:\\leftarrow\\}$: `1={A,B,C,D}`, `2={G,H,I,J}`, `3={K,L,M,N}`, `4={O,P,Q,R}`, `5={S,T,U,V}`, `6={W,X,Y,Z}`.\n" +
      "- **Two rotation-invariant symmetric glyphs (`E` and `F`)**: In the original design, `E` and `F` have 4-fold rotational symmetry and therefore remain identical under $0^\\circ, 90^\\circ, 180^\\circ, 270^\\circ$ page rotations, represented here as `0○`/`0E` (`E`) and `0●`/`0F` (`F`).\n" +
      "- **Four orientation control pointers**: Inserting `@↑`/`@1` ($0^\\circ$), `@→`/`@2` ($90^\\circ$ CW), `@↓`/`@3` ($180^\\circ$), or `@←`/`@4` ($270^\\circ$ CW) anywhere in the stream emits no plaintext letter; instead it updates the active rotation state $r \\in \\mathbb{Z}_4$ for all subsequent symbols.\n\n" +
      "**Notation Note**: Because the 1934 hand-drawn circular stroke figures have no Unicode code points, this implementation encodes the exact $\\mathbb{Z}_4$ group rotation algebra and inline pointer state machine using canonical arrow (`1↑..6←`) and ASCII (`1U..6L`) tokens.",
    usage:
      "- Choose `format`: `arrow` (default, `1↑..6←`, `0○`/`0●`, `@↑..@←`) or `ascii` (`1U..6L`, `0E`/`0F`, `@1..@4`). Decoding accepts both notations interchangeably.\n" +
      "- Choose initial `orientation` (`up`, `right`, `down`, `left`). Non-upright encoding prepends the matching `@` pointer; decoding tracks inline `@` pointers anywhere in the ciphertext.\n" +
      "- Spaces are encoded as `/`; letters `A–Z` (case-folded to uppercase) plus basic digits and punctuation are supported.",
    examples: [
      {
        in: "SHADOW",
        param: "format=arrow, orientation=up",
        out: "5↑ 2→ 1↑ 1← 4↑ 6↑",
        desc: "Upright ($0^\\circ$) arrow notation encoding: `S=5↑`, `H=2→`, `A=1↑`, `D=1←`, `O=4↑`, `W=6↑`",
        run: { dir: "encode", params: { format: "arrow", orientation: "up" } },
      },
      {
        in: "1↑ @→ 1↓ @↓ 1↑ 0○ 0●",
        param: "orientation=up",
        out: "ABCEF",
        desc: "Inline pointer rotation decoding: `1↑` ($r=0$) → `A`; `@→` sets $r=1$ so `1↓` rotates back $90^\\circ$ to `B`; `@↓` sets $r=2$ so `1↑` rotates $180^\\circ$ to `C`; symmetric `0○`/`0●` remain `E`/`F`",
        run: { dir: "decode", params: { orientation: "up" } },
      },
    ],
    formulas: [
      {
        tex: "d_{\\text{eff}} = (d + r) \\bmod 4, \\quad d = (d_{\\text{eff}} - r + 4) \\bmod 4, \\quad r \\in \\{0, 1, 2, 3\\}",
        caption: "Cyclic orientation shift over $\\mathbb{Z}_4$ for the 24 asymmetric letters",
      },
      {
        tex: "\\forall r \\in \\mathbb{Z}_4:\\quad \\rho_r(\\text{E}) = \\text{E}, \\quad \\rho_r(\\text{F}) = \\text{F}",
        caption: "Rotational invariance of symmetric glyphs `E` and `F`",
      },
    ],
    tips: [
      "When transcribing an illustrated Shadow Cipher puzzle from an image, record each glyph as `<group><direction>` and every clock-pointer indicator as `@↑/@→/@↓/@←` so the decoder tracks every orientation switch automatically.",
      "Do not confuse this with Babylon 5's Shadow alien script, Pigpen, or Semaphore: Maxwell Grant's Shadow Cipher is characterized by zero-width orientation pointer tokens interspersed through the message and invariant `E`/`F` glyphs.",
      "If a specific puzzle variant treats consecutive orientation pointers as relative cumulative turns rather than absolute headings, resolve each marker to its net heading `@↑/@→/@↓/@←` before decoding.",
    ],
    aka: [
      "Shadow Cipher", "The Shadow's Code", "Chain of Death Cipher",
      "Maxwell Grant Cipher", "Walter Gibson Cipher", "Martin Gardner Shadow Cipher",
      "Directional Rotation Cipher", "Four-Orientation Cipher", "Challinor Cipher",
      "Shadow Code 1934", "Pulp Shadow Cipher", "Rotating Symbol Cipher",
      "Arrow Stroke Cipher", "Z4 Rotation Cipher",
    ],
  },

  bopomofo: {
    what:
      "Bopomofo (Zhuyin Fuhao, Unicode block `U+3105–U+312F`, standard CNS 11643) is the standard phonetic transcription system used in Taiwan for Mandarin Chinese, consisting of 37 phonetic symbols and 4 tone marks. This tool provides lossless bidirectional conversion for both **Bopomofo ↔ Hanyu Pinyin (ISO 7098)** and **Bopomofo ↔ Daqian QWERTY keyboard mapping (`1qaz2wsx...`)**.",
    principle:
      "- **37-Symbol Phonological Structure**: Comprises 21 initials (`ㄅ`–`ㄙ`), 3 medials (`ㄧ`, `ㄨ`, `ㄩ`), and 13 finals (`ㄚ`–`ㄦ`). First tone is unmarked; tones 2 (`ˊ`), 3 (`ˇ`), and 4 (`ˋ`) follow the syllable, while neutral tone (`˙`) appears either before the syllable (Taiwan MOE typography, `˙ㄉㄜ`) or after it (keyboard order, `ㄉㄜ˙`) — both positions are accepted on decode.\n" +
      "- **ISO 7098 Pinyin Orthography**: Implements all official Mandarin spelling rules, including apical vowels (`ㄓ..ㄙ` ↔ `zhi..si`), umlaut elision after `j/q/x` (`ju/qu/xu/jue/juan/jun` vs retained `lü/nü`), zero-initial `y`/`w` glides (`yi/wu/yu/yong`), and contracted finals (`iu`, `ui`, `un`, `ong`, `iong`).\n" +
      "- **Daqian 41-Key Bijection**: Standard Taiwan QWERTY layout maps vertical key columns left-to-right onto all 37 Bopomofo symbols plus 4 tone keys (`6=ˊ`, `3=ˇ`, `4=ˋ`, `7=˙`), explaining famous keyboard-layout passwords such as `ji32k7au4a83` (`ㄨㄛˇㄉㄜ˙ㄇㄧˋㄇㄚˇ`, \"my password\") and `su3cl3` (`ㄋㄧˇㄏㄠˇ`).",
    usage:
      "- Select `mode`: `pinyin` (default; encode: Pinyin → Bopomofo, decode: Bopomofo → Pinyin) or `daqian` (encode: Daqian QWERTY keys → Bopomofo, decode: Bopomofo → Daqian keys).\n" +
      "- Select `toneStyle` (applies to `pinyin` decoding): `number` (`ni3`), `diacritic` (`nǐ`), or `none` (`ni`). Encoding accepts numbered tones, tone diacritics, and `v` for `ü`.\n" +
      "- Contiguous unspaced Bopomofo strings (such as `ㄋㄧˇㄏㄠˇ`) are segmented automatically along initial-medial-final-tone syllable boundaries.",
    examples: [
      {
        in: "ni3 hao3",
        param: "mode=pinyin",
        out: "ㄋㄧˇ ㄏㄠˇ",
        desc: "Encode numbered Hanyu Pinyin into standard Bopomofo (also accepts tone diacritics and `v` for `ü`)",
        run: { dir: "encode", params: { mode: "pinyin" } },
      },
      {
        in: "ㄓㄨㄥ ㄍㄨㄛˊ",
        param: "mode=pinyin, toneStyle=diacritic",
        out: "zhōng guó",
        desc: "Decode Bopomofo into ISO 7098 Pinyin with tone diacritics (unmarked syllables default to Tone 1)",
        run: { dir: "decode", params: { mode: "pinyin", toneStyle: "diacritic" } },
      },
      {
        in: "ji32k7au4a83",
        param: "mode=daqian",
        out: "ㄨㄛˇㄉㄜ˙ㄇㄧˋㄇㄚˇ",
        desc: "Classic Daqian keyboard cipher: `ji32k7au4a83` maps key-for-key to `ㄨㄛˇ ㄉㄜ˙ ㄇㄧˋ ㄇㄚˇ` (wǒ de mì mǎ)",
        run: { dir: "encode", params: { mode: "daqian" } },
      },
    ],
    formulas: [
      {
        tex: "|\\Sigma_{\\text{Bopomofo}}| = 21_{\\text{initial}} + 3_{\\text{medial}} + 13_{\\text{final}} = 37, \\quad |K_{\\text{Daqian}}| = 37 + 4_{\\text{tone}} = 41",
        caption: "37-glyph Bopomofo inventory and 41-key Daqian QWERTY bijection",
      },
    ],
    tips: [
      "CTF keyboard-layout giveaway: gibberish mixing letters, digits `1–0` (especially tone keys `3`, `4`, `6`, `7`), and punctuation `; , . / -` (like `su3cl3` or `ji32k7au4a83`) is often Daqian Bopomofo typed in English mode.",
      "Chain `bopomofo(encode, mode=daqian)` into `bopomofo(decode, mode=pinyin)` to turn raw Daqian keystrokes directly into readable Mandarin Pinyin (`su3cl3` → `ㄋㄧˇㄏㄠˇ` → `ni3 hao3`).",
      "First tone is entered with Space on a physical Daqian keyboard; preserving or restoring syllable spaces helps disambiguate unmarked Tone 1 runs.",
    ],
    aka: [
      "Bopomofo", "Zhuyin", "Zhuyin Fuhao", "Taiwan Phonetic Symbols",
      "Mandarin Phonetic Symbols", "CNS 11643", "Daqian Keyboard",
      "Daqian Layout", "Zhuyin to Pinyin", "Pinyin to Zhuyin",
      "1qaz2wsx", "ji32k7au4a83", "Taiwanese Keyboard Cipher",
      "Unicode U+3105", "Bopomofo Codec",
    ],
  },
};
