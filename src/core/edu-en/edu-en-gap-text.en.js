/*
 * edu-en-gap-text.en.js — English educational cards covering text encoding
 * and text-processing operations (58 entries: 27 text + 31 textProcessing).
 * Pure data module: no imports, no side effects.
 */
export default {
  url: {
    what: "URL Percent-Encoding (RFC 3986) represents unsafe or non-ASCII UTF-8 bytes inside URIs as `%XX` hexadecimal triplets, and decodes percent-encoded strings (plus `+` spaces) back to readable text.",
    principle:
      "Characters outside the unreserved ASCII set (`A-Z`, `a-z`, `0-9`, `-`, `_`, `.`, `~`) are encoded into UTF-8 bytes, and each byte $b$ is formatted as `%` followed by two hexadecimal digits.\n\n" +
      "In HTML form queries (`application/x-www-form-urlencoded`), space (`0x20`) is frequently encoded as `+` instead of `%20`; `decode` restores both `%XX` sequences and `+` spaces.",
    formulas: [
      {
        tex: "b \\in [0, 255] \\mapsto \\text{\"\\%\"} \\mathbin{\\|} \\mathrm{hex}_2(b)",
        caption: "RFC 3986 byte-level percent-encoding mapping",
      },
    ],
    usage:
      "Choose `encode` or `decode`. On `encode`, select `mode`: `standard` preserves unreserved URI characters (`encodeURIComponent` style), `full` percent-encodes every byte including ASCII letters and digits (useful for WAF bypass testing), and `plus` encodes spaces as `+`.",
    examples: [
      {
        in: "flag%7Bh3ll0%7D",
        param: "dir=decode, mode=standard",
        out: "flag{h3ll0}",
        desc: "Decodes `%7B` and `%7D` back into curly braces",
        run: { dir: "decode", params: { mode: "standard" }, match: "exact" },
      },
      {
        in: "flag{h3ll0}",
        param: "dir=encode, mode=standard",
        out: "flag%7Bh3ll0%7D",
        desc: "Percent-encodes braces while preserving unreserved ASCII letters and digits",
        run: { dir: "encode", params: { mode: "standard" }, match: "exact" },
      },
    ],
    tips: [
      "Seeing `%25` (an encoded `%` sign) is the classic hallmark of double URL encoding—decode twice.",
      "High-frequency web CTF clues: `%7B` is `{`, `%7D` is `}`, `%20` is space, `%2F` is `/`, and `%00` is a NUL byte.",
      "Standard reference: IETF RFC 3986 Section 2.1.",
    ],
    aka: [
      "URL encoding", "URL decode", "percent encoding", "urlencode", "urldecode",
      "RFC 3986 encoding", "URI encoding", "percent-encoded string", "%XX encoding",
      "form urlencoded", "encodeURIComponent", "web query encoding",
    ],
  },

  htmlEntity: {
    what: "HTML Entity Codec encodes reserved markup characters (`<`, `>`, `&`, quotes) into named or numeric HTML character references and decodes named, decimal (`&#60;`), and hexadecimal (`&#x3C;`) entities back to Unicode text.",
    principle:
      "HTML defines three character reference forms: named entities such as `&lt;`, `&gt;`, `&amp;`, `&quot;`; decimal numeric references `&#d;` encoding a Unicode code point in base 10; and hexadecimal references `&#xH;` encoding a code point in base 16.\n\n" +
      "Because numeric character references can address any Unicode code point, entire ASCII payloads or CTF flags are frequently obfuscated as unbroken sequences of `&#...;` tokens.",
    usage:
      "No parameters. Select `decode` to expand named, decimal, and hex HTML entities back into literal characters, or `encode` to escape HTML-significant characters safely.",
    examples: [
      {
        in: "&lt;script&gt;",
        param: "dir=decode",
        out: "<script>",
        desc: "Restores named HTML entities `&lt;` and `&gt;` to angle brackets",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "<script>",
        param: "dir=encode",
        out: "&lt;script&gt;",
        desc: "Escapes angle brackets into safe named HTML entities",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Strings packed with `&#102;&#108;&#97;&#103;` or `&#x66;&#x6c;` are decimal or hex HTML entities hiding plain ASCII.",
      "In XSS auditing, remember HTML entity decoding happens during HTML parsing before attribute script execution, but not inside raw `<script>` text nodes.",
      "Unlike `stripHtmlTags`, this operator converts entity references without removing markup tags.",
    ],
    aka: [
      "HTML entities", "HTML entity encode", "HTML entity decode", "character references", "HTML escape",
      "HTML unescape", "numeric HTML entity", "named HTML entity", "XML character entities",
      "&lt; &gt; decoder", "XSS entity decode", "SGML character entity",
    ],
  },

  unicodeEscape: {
    what: "Unicode Escape converts text to and from source-code Unicode code-point escape formats (`\\uXXXX`, `%uXXXX`, `U+XXXX`, and hex code-point notation) commonly found in JavaScript, JSON, Python, and obfuscated payloads.",
    principle:
      "Each character is converted to its Unicode scalar value (or UTF-16 code unit for Basic Multilingual Plane characters U+0000 to U+FFFF) rendered as zero-padded hexadecimal digits prefixed by `\\u`, `%u`, `U+`, or bare hex.\n\n" +
      "Unlike byte-level `\\xXX` escapes (`jsHex`), `\\uXXXX` encodes 16-bit code units or full code points rather than individual UTF-8 bytes.",
    usage:
      "Choose `encode` or `decode`. On `encode`, select format `fmt` (`uXXXX`, `%u`, `U+`, or `hex`), toggle `encodeAll` (`true` escapes every character including ASCII; `false` escapes only non-ASCII), adjust minimum hex digit `padding` (default `4`), and toggle `upperHex` (default `true`).",
    examples: [
      {
        in: "\\u0066\\u006c\\u0061\\u0067",
        param: "dir=decode",
        out: "flag",
        desc: "Decodes JavaScript/JSON `\\uXXXX` escape sequences back to ASCII text",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "flag",
        param: "dir=encode, fmt=uXXXX, encodeAll=true, padding=4, upperHex=true",
        out: "\\u0066\\u006C\\u0061\\u0067",
        desc: "Encodes every character into 4-digit uppercase `\\uXXXX` escapes",
        run: { dir: "encode", params: { fmt: "uXXXX", encodeAll: true, padding: 4, upperHex: true }, match: "exact" },
      },
    ],
    tips: [
      "Distinguish `\\u0066` (Unicode code point, 4 hex digits) from `\\x66` (raw byte escape, 2 hex digits; handled by `jsHex`).",
      "Legacy IIS/JavaScript `%uXXXX` escapes are frequently used in older WAF bypasses and shellcode strings.",
      "JSON strings require `\\uXXXX` for control characters and use surrogate pairs (`\\uD83D\\uDE00`) for emoji above U+FFFF.",
    ],
    aka: [
      "Unicode escape", "Unicode unescape", "\\uXXXX decode", "JSON unicode escape", "JavaScript unicode escape",
      "U+XXXX converter", "%uXXXX IIS escape", "code point escape", "UTF-16 escape",
      "unicode string escape", "unicodeEscape", "backslash u decode",
    ],
  },

  quotedPrintable: {
    what: "Quoted-Printable (RFC 2045 Section 6.7) is a MIME email transfer encoding that leaves printable 7-bit ASCII untouched while encoding non-ASCII or special bytes as `=XX` hexadecimal escapes with `=` soft line breaks.",
    principle:
      "Printable ASCII bytes (`0x21` through `0x7E`, excluding `=`) pass through unchanged so English mail remains readable. Every other byte—including multi-byte UTF-8 sequences and literal `=` (`=3D`)—is emitted as `=` plus two uppercase hex digits.\n\n" +
      "Lines exceeding 76 characters are wrapped with a trailing `=` soft line break, which decoding removes to rejoin split lines seamlessly.",
    formulas: [
      {
        tex: "b \\notin \\text{safe ASCII} \\implies \\text{\"=\"} \\mathbin{\\|} \\mathrm{hex}_2(b), \\quad \\text{\"=\"} \\mapsto \\text{\"=3D\"}",
        caption: "RFC 2045 Quoted-Printable byte-escaping rule",
      },
    ],
    usage:
      "No parameters. Paste MIME email bodies containing `=XX` sequences and run `decode` to restore UTF-8 text or bytes; run `encode` to convert text into Quoted-Printable format.",
    examples: [
      {
        in: "=E4=BD=A0=E5=A5=BD",
        param: "dir=decode",
        out: "你好",
        desc: "Decodes UTF-8 bytes escaped as `=XX` back to the two-character greeting",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "Hi = 100%",
        param: "dir=encode",
        out: "Hi =3D 100%",
        desc: "Escapes the literal equals sign as `=3D` while leaving safe ASCII intact",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Quoted-Printable looks like URL encoding (`%XX`) but uses `=` instead of `%` and appears routinely in `.eml`, `.mht`, and SMTP traffic captures.",
      "A lone `=` at the end of a line is a soft line break, not data; deleting newlines carelessly before decoding can corrupt `=XX` tokens.",
      "Standard reference: IETF RFC 2045 Section 6.7 (MIME Part One).",
    ],
    aka: [
      "Quoted-Printable", "QP encoding", "QP decode", "MIME Quoted-Printable", "RFC 2045 QP",
      "=XX email encoding", "soft line break encoding", "SMTP QP decode", "EML quoted printable",
      "=3D decoder", "MIME transfer encoding", "quotedPrintable",
    ],
  },

  uuencode: {
    what: "UUencode (Unix-to-Unix Encoding) is the classic pre-Base64 binary-to-text format used in early Unix mail and Usenet, framing lines between `begin <mode> <filename>` and `end` with 6-bit ASCII-offset characters.",
    principle:
      "Like Base64, UUencode packs every 3 input bytes (24 bits) into four 6-bit values $v \\in [0, 63]$. Instead of an alphanumeric lookup table, each 6-bit value is shifted directly by adding `32` (`0x20`) into printable ASCII characters from space (`0x20`) to underscore (`0x5F`), with zero commonly written as backtick (`` ` ``, `0x60`) to avoid trailing-space stripping.\n\n" +
      "Each data line begins with a length character encoding how many raw bytes (up to 45) that line carries (also shifted by `+32`), terminates with a zero-length line (space or backtick), and closes with `end`.",
    formulas: [
      {
        tex: "\\mathrm{char}(v) = \\mathrm{ASCII}(v + 32), \\quad v \\in \\{0, \\dots, 63\\} \\; (0 \\mapsto \\text{backtick } 96)",
        caption: "UUencode 6-bit value to printable ASCII offset mapping",
      },
    ],
    usage:
      "Select `decode` and paste the complete `begin ... end` block (or raw body lines) to recover the original data, or `encode` to wrap input bytes in a standard `begin 644 - ... end` block. Toggle `compat` if legacy zero-as-space compatibility is needed.",
    examples: [
      {
        in: "begin 644 a.txt\n#0V%T\n`\nend",
        param: "dir=decode, compat=false",
        out: "Cat",
        desc: "Leading `#` (ASCII $35 = 32 + 3$) declares 3 raw bytes decoding to `Cat`",
        run: { dir: "decode", params: { compat: false }, match: "exact" },
      },
      {
        in: "Cat",
        param: "dir=encode, compat=false",
        out: "begin 644 -\n#0V%T\n`\nend\n",
        desc: "Encodes `Cat` into a framed UUencode block with length prefix `#`",
        run: { dir: "encode", params: { compat: false }, match: "exact" },
      },
    ],
    tips: [
      "A block starting with `begin 644 <name>`, ending with `end`, and filled with punctuation-heavy ASCII codes `32..95` (many starting with `M` for 45 bytes) is UUencode.",
      "If a `begin...end` block contains only `+-0-9A-Za-z` with no punctuation like `#`, `%`, or `$`, try `xxencode` instead.",
      "Beware of copy-paste editors trimming trailing spaces on UUencode lines; modern encoders substitute backtick (`` ` ``) for `0` to prevent corruption.",
    ],
    aka: [
      "UUencode", "UUdecode", "Unix-to-Unix encoding", "uuenc", "uudec",
      "uue format", "begin 644 end", "Usenet binary encoding", "POSIX uuencode",
      "M-line encoding", "legacy Unix attachment", "uuencode decoder",
    ],
  },

  xxencode: {
    what: "XXencode is the alphanumeric-safe sibling of UUencode that keeps the exact `begin ... end` line framing and 6-bit grouping while replacing punctuation with the safe 64-character alphabet `+-0-9A-Za-z`.",
    principle:
      "Designed to survive EBCDIC gateways and mail relays that mangled UUencode's spaces and punctuation, XXencode splits every 3 bytes into four 6-bit indices $v \\in [0, 63]$ and indexes the fixed alphabet `+-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz`.\n\n" +
      "Every line begins with the alphabet character at index equal to the raw byte count on that line (`h` = index 45 for full 45-byte lines, `+` = index 0 for the terminating zero-byte line), enclosed in `begin <mode> <file>` and `end`.",
    usage:
      "Select `decode` to unwrap a `begin ... end` XXencode payload or `encode` to format text/bytes into XXencode lines. The optional `compat` flag adjusts legacy compatibility handling.",
    examples: [
      {
        in: "begin 644 a\n0G4Y+\n+\nend",
        param: "dir=decode, compat=false",
        out: "Hi",
        desc: "Leading `0` (alphabet index 2) marks 2 raw bytes decoding to `Hi`",
        run: { dir: "decode", params: { compat: false }, match: "exact" },
      },
      {
        in: "Hi",
        param: "dir=encode, compat=false",
        out: "begin 644 -\n0G4Y+\n+\nend\n",
        desc: "Encodes `Hi` with XXencode alphanumeric-only body and `+` terminator",
        run: { dir: "encode", params: { compat: false }, match: "exact" },
      },
    ],
    tips: [
      "Quick visual distinction: full 45-byte lines start with `M` in UUencode versus `h` in XXencode, and XXencode ends with a `+` line before `end`.",
      "XXencode and UUencode share identical `begin 644` headers; if one produces garbage, switch directly to the other.",
      "XXencode is a transport representation, not encryption.",
    ],
    aka: [
      "XXencode", "XXdecode", "xxenc", "xxdec", "xxe format",
      "alphanumeric UUencode", "EBCDIC-safe uuencode", "begin 644 xxencode", "h-line encoding",
      "64-char +-0-9A-Za-z encoding", "xxencoding", "xxencode decoder",
    ],
  },

  jsfuck: {
    what: "JSFuck is an esoteric JavaScript encoding that compiles arbitrary strings or executable JavaScript using only six punctuation characters: `[`, `]`, `(`, `)`, `!`, and `+`.",
    principle:
      "JSFuck exploits JavaScript's loose type coercion rules to bootstrap primitives: `![]` yields `false`, `!![]` yields `true`, `+[]` yields `0`, `+!+[]` yields `1`, and `[]+[]` yields `\"\"`. Indexing coerced strings such as `(![]+[])[+[]]` (`\"f\"`) builds letters and eventually `Function` constructor calls.\n\n" +
      "This tool encodes arbitrary text into pure 6-character JSFuck expressions and decodes JSFuck safely without executing untrusted global side effects.",
    usage:
      "No parameters. Select `encode` to turn text into a 6-character JSFuck expression, or `decode` to evaluate and recover the underlying string or script payload from obfuscated JSFuck.",
    examples: [
      {
        in: "(+[])",
        param: "dir=decode",
        out: "0",
        desc: "Evaluates unary `+[]` coercion back to numeric `0`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "0",
        param: "dir=encode",
        out: "[+[]]+[]",
        desc: "Encodes character `0` into pure 6-symbol JSFuck string coercion",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "A giant wall of JavaScript containing exclusively `[]()!+` is immediately recognizable as JSFuck (whereas `$_` symbols indicate JJEncode and Japanese kaomoji indicate AAEncode).",
      "Encoded payloads expand drastically (hundreds to thousands of characters per input character), so avoid feeding megabytes of text into `encode`.",
      "In web CTFs, JSFuck is commonly used to bypass alphanumeric WAF filters in XSS challenges.",
    ],
    aka: [
      "JSFuck", "JS Fuck", "6-character JavaScript", "[]()!+ encoding", "esoteric JS encoding",
      "JavaScript obfuscation", "JSFuck decoder", "JSFuck encoder", "alphanumeric-free JS",
      "symbol-only JavaScript", "XSS JSFuck", "jsfuck deobfuscator",
    ],
  },

  utf7: {
    what: "UTF-7 (RFC 2152) encodes Unicode text into pure 7-bit ASCII by leaving safe ASCII characters literal and wrapping modified-Base64 encoded UTF-16BE sequences inside `+...-` shift delimiters.",
    principle:
      "Originally created for 7-bit SMTP mail transport, UTF-7 outputs directly-encoded ASCII characters as themselves while escaping any non-ASCII or unsafe character into UTF-16BE bytes encoded with unpadded modified Base64 framed by `+` (shift in) and `-` (shift out).\n\n" +
      "A literal `+` is written as `+-`. Because angle brackets `<` and `>` can be hidden as `+ADw-` and `+AD4-`, UTF-7 became a classic legacy browser XSS filter-bypass vector.",
    usage:
      "No parameters. Use `decode` to expand `+...-` modified-Base64 UTF-16BE runs back into Unicode text, or `encode` to produce 7-bit ASCII UTF-7 output.",
    examples: [
      {
        in: "+ZeVnLIqe-",
        param: "dir=decode",
        out: "日本語",
        desc: "Decodes the RFC 2152 UTF-16BE modified-Base64 block into three CJK characters",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "Hi £",
        param: "dir=encode",
        out: "Hi +AKM-",
        desc: "Keeps ASCII `Hi ` literal and shifts U+00A3 (`£`) into `+AKM-`",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Segments wrapped in `+` and `-` interspersed with ordinary English text (like `+ADw-script+AD4-`) are the unmistakable signature of UTF-7.",
      "In legacy web security, `+ADw-script+AD4-alert(1)+ADw-/script+AD4-` bypassed naive `<script>` filters whenever pages lacked an explicit `charset=utf-8` header.",
      "Standard reference: IETF RFC 2152 (A Mail-Safe Transformation Format of Unicode).",
    ],
    aka: [
      "UTF-7", "UTF7", "RFC 2152", "7-bit Unicode", "modified Base64 UTF-7",
      "UTF-7 XSS", "+ADw- decoder", "mail-safe Unicode", "UTF-7 decode",
      "UTF-7 encode", "IMAP UTF-7 related", "shift-delimited Unicode",
    ],
  },

  punycode: {
    what: "Punycode (RFC 3492) converts Internationalized Domain Names (IDNs) containing non-ASCII Unicode labels into pure ASCII DNS labels prefixed with `xn--` using the Bootstring algorithm, and decodes `xn--` domains back to Unicode.",
    principle:
      "For each dot-separated DNS label containing non-ASCII characters, Punycode copies all basic ASCII characters first (followed by `-` if any exist), then encodes the remaining Unicode code points as sorted delta-encoded variable-length base-36 integers governed by an adaptive bias parameter (Bootstring).\n\n" +
      "The resulting ASCII label receives the ACE prefix `xn--`; purely ASCII labels (such as `.com`) remain untouched.",
    usage:
      "No parameters. Paste a domain containing `xn--` labels and run `decode` to reveal its Unicode characters, or enter a Unicode domain and run `encode` to produce its ASCII DNS-compatible form.",
    examples: [
      {
        in: "xn--fsq.com",
        param: "dir=decode",
        out: "例.com",
        desc: "Decodes the ACE-prefixed label `xn--fsq` while keeping ASCII `.com` intact",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "例.com",
        param: "dir=encode",
        out: "xn--fsq.com",
        desc: "Encodes the Unicode hostname into its RFC 3492 `xn--` ASCII form",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Any hostname segment beginning with `xn--` is an IDN Punycode label—always decode it during phishing and network forensics to spot IDN homograph lookalike domains (e.g., Cyrillic `а` impersonating Latin `a`).",
      "Punycode operates independently on each `.`-delimited label; standard ASCII subdomains are never prefixed with `xn--`.",
      "Standard references: IETF RFC 3492 (Punycode) and RFC 5890–5894 (IDNA2008).",
    ],
    aka: [
      "Punycode", "RFC 3492", "IDN", "Internationalized Domain Name", "xn-- decoder",
      "xn-- encoder", "Bootstring encoding", "IDNA ACE label", "Unicode domain converter",
      "homograph domain decode", "DNS xn--", "punycode converter",
    ],
  },

  jsHex: {
    what: "Hex Escape (`\\xXX`) encodes bytes into backslash-x hexadecimal string escapes used in JavaScript, C, Python, and PHP literals, and decodes `\\xXX` byte sequences back into UTF-8 text.",
    principle:
      "Each 8-bit byte $b$ becomes `\\x` followed by two hexadecimal digits. Because this encoding is strictly byte-oriented (unlike 16-bit code-unit `\\uXXXX` escapes), a 3-byte UTF-8 character expands into three consecutive `\\xXX` tokens.\n\n" +
      "Decoding parses every `\\xHH` byte sequence and reassembles the full UTF-8 byte stream into readable text.",
    usage:
      "Choose `encode` or `decode`. On `encode`, select `mode`: `nonascii` escapes only non-printable / non-ASCII bytes while leaving printable ASCII intact, whereas `all` escapes every single byte into `\\xXX` form.",
    examples: [
      {
        in: "\\x48\\x69",
        param: "dir=decode",
        out: "Hi",
        desc: "Decodes two byte-level hex escapes into ASCII `Hi`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "flag",
        param: "dir=encode, mode=all",
        out: "\\x66\\x6c\\x61\\x67",
        desc: "Escapes every ASCII byte of `flag` into `\\xXX` literal syntax",
        run: { dir: "encode", params: { mode: "all" }, match: "exact" },
      },
    ],
    tips: [
      "Do not confuse `\\xXX` (2 hex digits per raw byte) with `\\uXXXX` (4 hex digits per Unicode code unit, handled by `unicodeEscape`).",
      "Common in obfuscated PHP webshells, Python byte strings (`b'\\x...'`), and shellcode snippets.",
      "Use `mode=all` when generating compact fully escaped string literals for exploit payloads.",
    ],
    aka: [
      "\\x escape", "hex string escape", "JS hex escape", "C hex escape", "PHP hex escape",
      "Python \\x decode", "backslash x escape", "byte hex literal", "\\xXX decoder",
      "\\xXX encoder", "jsHex", "shellcode hex string",
    ],
  },

  hexReverse: {
    what: "Hex Nibble Swap reverses the high and low hexadecimal digits inside every 2-character byte pair (transforming `1a2b` into `a1b2`), a self-inverse involution occasionally used as lightweight byte obfuscation.",
    principle:
      "Given a hexadecimal string grouped into consecutive byte pairs $(h_0 h_1)(h_2 h_3)\\dots$, each pair swaps its high nibble and low nibble: $(h_0 h_1) \\mapsto (h_1 h_0)$, equivalent to rotating every byte by 4 bits.\n\n" +
      "Because swapping two digits twice restores the original pair, `encode` and `decode` are mathematically identical involutions.",
    formulas: [
      {
        tex: "b' = ((b \\mathbin{\\&} \\mathrm{0x0F}) \\ll 4) \\mid (b \\gg 4)",
        caption: "4-bit intra-byte nibble swap equivalent to swapping each hex digit pair",
      },
    ],
    usage:
      "No parameters; `encode` and `decode` perform the exact same nibble swap. Paste a hexadecimal string to swap each 2-character pair, then feed the output into `base16` if you want to decode the repaired bytes as text.",
    examples: [
      {
        in: "1a2b",
        param: "dir=encode (swap each 2-hex pair)",
        out: "a1b2",
        desc: "Swaps `1a` -> `a1` and `2b` -> `b2`",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "66c61676",
        param: "dir=decode (involutive swap restoring ASCII hex for `flag`)",
        out: "666c6167",
        desc: "Repairs nibble-swapped hex back to `666c6167` (`flag`)",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "If an even-length hex string decodes to unreadable gibberish whose low nibbles cluster in `3..7` (where ASCII high nibbles normally live), try `hexReverse` before Base16 decoding.",
      "Remember that `hexReverse` swaps nibbles *within* each byte, unlike reversing byte endianness (`1a2b` -> `2b1a`).",
      "Applying `hexReverse` twice always returns the exact starting hex string.",
    ],
    aka: [
      "Hex Reverse", "nibble swap", "hex nibble swap", "swap hex digits", "byte nibble reverse",
      "4-bit rotate byte", "half-byte swap", "intra-byte hex flip", "hexReverse",
      "swap high low nibble", "hex pair reverse", "nibble flip",
    ],
  },

  leetSpeak: {
    what: "Leet Speak (`1337`) substitutes English letters with visually similar digits and symbols (`A->4`, `E->3`, `I->1`, `O->0`, `S->5`, `T->7`) and maps common leetspeak spellings back to standard letters.",
    principle:
      "Leetspeak originated on early BBS and hacker forums as an informal homoglyph substitution replacing letters with numerals and ASCII shapes (`leet` -> `1337`).\n\n" +
      "Encoding applies a deterministic letter-to-symbol table; decoding maps digits back to their canonical letters. Because a single digit can informally stand for multiple letters (such as `1` for `i` or `l`), decoding selects the primary table mapping.",
    usage:
      "No parameters. Run `encode` to convert plain English text into classic `1337` notation, or `decode` to normalize digit-substituted words back into readable letters.",
    examples: [
      {
        in: "leet",
        param: "dir=encode",
        out: "1337",
        desc: "Classic leetspeak transformation (`l->1`, `e->3`, `t->7`)",
        run: { dir: "encode", params: {}, match: "exact" },
      },
      {
        in: "h4ck3r",
        param: "dir=decode",
        out: "hacker",
        desc: "Restores `4->a` and `3->e` back into `hacker`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "CTF flags and password-mutation wordlists routinely mix digits and letters (`p455w0rd`, `fl4g{...}`) using leetspeak substitutions.",
      "Because `1` may represent `l` or `i` and `0` may represent `o` or a real numeral, verify decoded words against context.",
      "Not a cryptographic cipher—purely a homoglyphic character replacement.",
    ],
    aka: [
      "Leet Speak", "1337", "1337speak", "leetspeak", "l33t",
      "eleet", "hacker speak", "number letter substitution", "leet decoder",
      "leet encoder", "leet translator", "1337 converter",
    ],
  },

  netbios: {
    what: "NetBIOS First-Level Name Encoding (RFC 1001 Section 14.1) encodes each byte of a NetBIOS/SMB service name into a pair of uppercase letters in `A-P` by adding `'A'` (`0x41`) to each 4-bit nibble.",
    principle:
      "Each 8-bit byte $b$ is split into its high nibble $h = b \\gg 4$ and low nibble $l = b \\mathbin{\\&} \\mathrm{0x0F}$ (both in $0 \\dots 15$). Adding `0x41` (`'A'`) maps each nibble into the 16-letter range `A` through `P`.\n\n" +
      "Every input byte expands into exactly two `A-P` letters—equivalent to Base16 using the shifted alphabet `ABCDEFGHIJKLMNOP`—which is why raw NetBIOS network captures display long strings like `CKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`.",
    formulas: [
      {
        tex: "b \\mapsto \\bigl(\\mathrm{chr}(65 + (b \\gg 4)),\\; \\mathrm{chr}(65 + (b \\mathbin{\\&} \\mathrm{0x0F}))\\bigr)",
        caption: "RFC 1001 First-Level Encoding nibble-to-A..P character mapping",
      },
    ],
    usage:
      "No parameters. Run `decode` on an even-length string of `A-P` uppercase letters to recover the original bytes/text, or `encode` to produce RFC 1001 first-level encoded NetBIOS strings.",
    examples: [
      {
        in: "FEEC",
        param: "dir=decode",
        out: "TB",
        desc: "Decodes `FE` -> `0x54` (`T`) and `EC` -> `0x42` (`B`)",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "Cat",
        param: "dir=encode",
        out: "EDGBHE",
        desc: "Encodes `C` (`0x43` -> `ED`), `a` (`0x61` -> `GB`), `t` (`0x74` -> `HE`)",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "An even-length string containing strictly letters `A` through `P` (16 symbols) is almost always NetBIOS first-level encoding (or custom nibble-to-`A..P` Base16).",
      "In Wireshark NBNS/SMB packet captures, 32-character `A-P` strings represent 16-byte space-padded (`CA` = `0x20`) NetBIOS names plus a 1-byte service-type suffix.",
      "Standard reference: IETF RFC 1001 Section 14.1 (NetBIOS First-Level Encoding).",
    ],
    aka: [
      "NetBIOS encoding", "NetBIOS name encoding", "RFC 1001 L1 encoding", "First-Level Encoding", "A-P nibble encoding",
      "SMB name decode", "NBNS name decode", "NetBIOS decode", "NetBIOS encode",
      "half-byte plus A", "CKAAAA decoder", "Windows NetBIOS name",
    ],
  },

  caretMdecode: {
    what: "Caret and Meta Notation (`^X` / `M-X`, as printed by `cat -v`) represents non-printable ASCII control bytes and high-bit bytes (`0x80`–`0xFF`) in readable ASCII, and decodes them back to raw bytes.",
    principle:
      "Caret notation maps control bytes `0x00`–`0x1F` to `^` plus the character shifted up by `0x40` (`^@` = NUL `0x00`, `^I` = TAB `0x09`, `^M` = CR `0x0D`, `^[` = ESC `0x1B`), with `^?` representing DEL (`0x7F`).\n\n" +
      "Meta notation prefixes bytes with bit 7 set (`>= 0x80`) by `M-`, masking off `0x80` and encoding the low 7 bits recursively—so `0x8D` becomes `M-^M`.",
    formulas: [
      {
        tex: "\\text{\"\\^{}\"}c \\leftrightarrow c \\oplus \\mathrm{0x40} \\; (0 \\le b \\le 31), \\quad \\text{\"M-\"}x \\leftrightarrow x \\mid \\mathrm{0x80}",
        caption: "UNIX cat -v caret control-code and Meta high-bit encoding rules",
      },
    ],
    usage:
      "No parameters. Run `decode` to turn `^M`, `^I`, `^[`, or `M-` sequences back into raw control/binary bytes, or `encode` to render raw control and high-bit bytes visibly.",
    examples: [
      {
        in: "^M",
        param: "dir=decode",
        out: "\r",
        desc: "Decodes `^M` (Ctrl+M) into raw carriage return byte `0x0D` (`\\r`)",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "\r",
        param: "dir=encode",
        out: "^M",
        desc: "Encodes carriage return `0x0D` into visible UNIX caret notation `^M`",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Seeing `^M` at line endings in Linux logs indicates Windows CRLF (`\\r\\n`) line breaks viewed with `cat -v` or `vi`.",
      "`^[` is ESC (`0x1B`), the opening byte of ANSI terminal escape sequences.",
      "Do not confuse `M-` Meta notation with MIME Quoted-Printable or `\\xXX` escapes.",
    ],
    aka: [
      "Caret notation", "Meta notation", "cat -v decode", "^X control notation", "M-X notation",
      "Ctrl+M ^M", "UNIX control notation", "visible control chars", "caretMdecode",
      "caret escape", "terminal caret decode", "ASCII caret notation",
    ],
  },

  natoAlphabet: {
    what: "NATO Phonetic Alphabet (ICAO Spelling Alphabet) maps the 26 English letters `A-Z` to standardized international radio code words (`Alpha`, `Bravo`, `Charlie`, ..., `Zulu`) and decodes word sequences back to letters.",
    principle:
      "Standardized by ICAO and NATO for clear voice transmission over noisy radio channels, each Latin letter corresponds to an unambiguous phonetic codeword (`A -> Alpha`, `F -> Foxtrot`, `L -> Lima`, `G -> Golf`).\n\n" +
      "Encoding replaces each letter with its codeword; decoding resolves known NATO words (and phonetic digits where present) back into their letters.",
    usage:
      "No parameters. Run `decode` on space-separated phonetic words to extract the underlying string, or `encode` to spell out text in NATO radio words.",
    examples: [
      {
        in: "Foxtrot Lima Alpha Golf",
        param: "dir=decode",
        out: "FLAG",
        desc: "Decodes four NATO phonetic codewords into `FLAG`",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "HI",
        param: "dir=encode",
        out: "Hotel India",
        desc: "Spells `HI` using standardized ICAO/NATO radio codewords",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "A sequence of seemingly random English nouns like `Alpha`, `Sierra`, `Kilo`, `Whiskey`, `Zulu` is almost certainly NATO phonetic spelling—read the initials.",
      "Official ICAO spelling uses `Alfa` and `Juliett` for non-English pronunciation clarity, while `Alpha` and `Juliet` are widely accepted aliases.",
      "Frequently paired with Morse code or audio forensics in CTF misc challenges.",
    ],
    aka: [
      "NATO phonetic alphabet", "ICAO spelling alphabet", "Alpha Bravo Charlie", "radio phonetic alphabet", "military spelling alphabet",
      "phonetic word decoder", "NATO codewords", "aviation alphabet", "ITU phonetic alphabet",
      "natoAlphabet", "Foxtrot Lima Alpha Golf", "voice spelling code",
    ],
  },

  gbCharset: {
    what: "Chinese GB Charset Family encodes and decodes text across China's backward-compatible national character standards: `gb2312` (core simplified), `gbk` (extended simplified/traditional), and `gb18030` (full Unicode coverage).",
    principle:
      "All three standards keep 7-bit ASCII single-byte (`0x00`–`0x7F`) and encode Chinese characters using multi-byte sequences with high lead bytes (`0x81`–`0xFE`), forming a strict superset hierarchy $\\mathrm{GB2312} \\subset \\mathrm{GBK} \\subset \\mathrm{GB18030}$.\n\n" +
      "GB2312 and GBK use 2-byte sequences for Han characters; GB18030 adds 4-byte sequences (`lead 0x81..0xFE`, `0x30..0x39`, `0x81..0xFE`, `0x30..0x39`) to map every Unicode scalar value losslessly.",
    usage:
      "Select `charset` (`gbk`, `gb2312`, or `gb18030`) and byte representation `format` (`hex`, `latin1`, or `auto`). Use `decode` to turn hexadecimal or Latin-1 bytes into readable text, or `encode` to obtain lowercase hex bytes.",
    examples: [
      {
        in: "C4E3BAC3",
        param: "dir=decode, charset=gbk, format=hex",
        out: "你好",
        desc: "Decodes four GBK hex bytes (`C4 E3 BA C3`) into two Han characters",
        run: { dir: "decode", params: { charset: "gbk", format: "hex" }, match: "exact" },
      },
      {
        in: "中文",
        param: "dir=encode, charset=gbk, format=hex",
        out: "d6d0cec4",
        desc: "Encodes two Han characters into 4-byte GBK hexadecimal",
        run: { dir: "encode", params: { charset: "gbk", format: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Unlike UTF-8 (which uses 3 bytes per common CJK character), GB2312/GBK uses 2 bytes per character with lead bytes in `0x81..0xFE`.",
      "Windows Simplified Chinese systems default to CP936 (GBK); garbled text from legacy Windows archives or ZIP filenames often recovers cleanly here.",
      "For repairing already-garbled text caused by GBK/UTF-8 confusion, see `mojibakeFix`.",
    ],
    aka: [
      "GBK", "GB2312", "GB18030", "CP936", "Chinese GB charset",
      "GBK hex decode", "GBK hex encode", "GB2312 charset", "GB18030 codec",
      "Windows 936 encoding", "Simplified Chinese encoding", "gbCharset",
    ],
  },

  gb2312QuWei: {
    what: "GB2312 QuWei (Zone-Position) Code represents each GB2312 character as four decimal digits—a 2-digit zone (`01`–`94`) and a 2-digit position (`01`–`94`)—directly offset by `0xA0` from raw GB2312 bytes.",
    principle:
      "GB2312 organizes its 6,763 Chinese characters and symbols into a $94 \\times 94$ matrix indexed by zone $Q \\in [1, 94]$ and position $W \\in [1, 94]$ (Han characters begin at zone 16, position 01). Adding `0xA0` (`160`) to each coordinate produces the exact EUC-CN / GB2312 high and low bytes.\n\n" +
      "ASCII characters pass through directly; when `sep=none` encounters a run of 4 or more ASCII digits that could collide with 4-digit QuWei codes, the encoder switches safely to newline separation so decoding stays lossless.",
    formulas: [
      {
        tex: "b_{\\mathrm{hi}} = Q + \\mathrm{0xA0}, \\quad b_{\\mathrm{lo}} = W + \\mathrm{0xA0} \\quad (1 \\le Q, W \\le 94)",
        caption: "Exact relationship between GB2312 QuWei coordinates and GB2312 byte pairs",
      },
    ],
    usage:
      "Choose group separator `sep` (`none`, `space`, or `newline`). Run `decode` on 4-digit QuWei codes to recover text, or `encode` to map GB2312 characters into 4-digit decimal coordinates.",
    examples: [
      {
        in: "1601",
        param: "dir=decode, sep=none",
        out: "啊",
        desc: "Zone 16, Position 01 is the very first Han character in GB2312",
        run: { dir: "decode", params: { sep: "none" }, match: "exact" },
      },
      {
        in: "中",
        param: "dir=encode, sep=none",
        out: "5448",
        desc: "Maps to Zone 54, Position 48 (`54 + 160 = 0xD6`, `48 + 160 = 0xD0`)",
        run: { dir: "encode", params: { sep: "none" }, match: "exact" },
      },
    ],
    tips: [
      "A stream of 4-digit decimal numbers whose pairs both fall strictly within `01..94` (especially `16..87` for the first two digits) is a strong GB2312 QuWei fingerprint.",
      "Do not confuse QuWei code (each pair in `01..94`, 94x94 grid) with Chinese Standard Telegraph Code (4-digit sequential `0001..9999`).",
      "Adding `0xA0` (`160`) to both halves of `5448` yields `0xD6D0`, matching `gbCharset` immediately.",
    ],
    aka: [
      "GB2312 QuWei", "QuWei code", "zone-position code", "GB2312 location code", "94x94 GB2312 grid",
      "QuWei decoder", "QuWei encoder", "Chinese zone code", "EUC-CN offset code",
      "gb2312QuWei", "4-digit GB2312 code", "GB2312 row-cell code",
    ],
  },

  big5: {
    what: "Big5 (CP950) is the classic double-byte character encoding for Traditional Chinese used widely in Taiwan, Hong Kong, and legacy East Asian software.",
    principle:
      "ASCII bytes (`0x00`–`0x7F`) pass through as single bytes, while Traditional Chinese characters use 2-byte sequences with lead byte in `0x81`–`0xFE` and trail byte in `0x40`–`0x7E` or `0xA1`–`0xFE`.\n\n" +
      "Because Big5 trail bytes overlap ASCII characters such as `\\` (`0x5C`) and `|` (`0x7C`), improper string escaping on Big5 text can produce classic quote-escaping bugs and encoding-confusion vulnerabilities.",
    usage:
      "Select byte `format` (`hex`, `latin1`, or `auto`). Use `decode` to turn Big5 hex or raw Latin-1 bytes into Traditional Chinese text, or `encode` to convert text into lowercase Big5 hex bytes.",
    examples: [
      {
        in: "繁體",
        param: "dir=encode, format=hex",
        out: "c163c5e9",
        desc: "Encodes two Traditional Chinese characters into 4-byte Big5 hex",
        run: { dir: "encode", params: { format: "hex" }, match: "exact" },
      },
      {
        in: "B0EAA672",
        param: "dir=decode, format=hex",
        out: "國字",
        desc: "Decodes Big5 hex bytes (`B0 EA A6 72`) back into Traditional Chinese",
        run: { dir: "decode", params: { format: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Big5 and GBK are both 2-byte encodings but have incompatible code tables; if GBK produces nonsense on Traditional Chinese data, switch to Big5.",
      "Watch out for the famous Big5 `0x5C` trailing-byte quirk (characters whose second byte is ASCII backslash) in web SQLi/escaping challenges.",
      "Windows code page 950 (`CP950`) is Microsoft's widely deployed Big5 superset.",
    ],
    aka: [
      "Big5", "Big-5", "Big Five", "CP950", "Windows-950",
      "Traditional Chinese encoding", "Taiwan charset", "Hong Kong Big5", "Big5 hex decode",
      "Big5 hex encode", "Big5-HKSCS related", "double-byte Big5",
    ],
  },

  shiftJis: {
    what: "Shift-JIS (CP932 / Windows-31J) is the classic Japanese character encoding combining single-byte ASCII and half-width Katakana with double-byte Hiragana, Katakana, and Kanji.",
    principle:
      "Named because it shifts JIS X 0208 two-byte sequences into unused lead-byte ranges (`0x81`–`0x9F` and `0xE0`–`0xFC`) around single-byte half-width Katakana (`0xA1`–`0xDF`), Shift-JIS preserves 7-bit ASCII compatibility.\n\n" +
      "Similar to Big5, trail bytes span `0x40`–`0x7E` and `0x80`–`0xFC`, meaning backslash (`0x5C`, displayed as yen in JIS) can appear as the second byte of a multi-byte character.",
    usage:
      "Select byte `format` (`hex`, `latin1`, or `auto`). Run `decode` on Shift-JIS hex/bytes to recover Japanese text, or `encode` to produce lowercase Shift-JIS hexadecimal.",
    examples: [
      {
        in: "あ",
        param: "dir=encode, format=hex",
        out: "82a0",
        desc: "Encodes Hiragana `a` into its classic 2-byte Shift-JIS sequence `82a0`",
        run: { dir: "encode", params: { format: "hex" }, match: "exact" },
      },
      {
        in: "83458343",
        param: "dir=decode, format=hex",
        out: "ウイ",
        desc: "Decodes two double-byte Katakana sequences (`83 45`, `83 43`)",
        run: { dir: "decode", params: { format: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Frequent lead bytes `0x82` (Hiragana/full-width alphanumerics) and `0x83` (Katakana) in a hex dump are immediate Shift-JIS indicators.",
      "Very common in Japanese game archives, Windows `.zip` filename forensics, and legacy software dumps.",
      "Microsoft's CP932 / Windows-31J extends Shift-JIS with NEC/IBM vendor characters.",
    ],
    aka: [
      "Shift-JIS", "Shift_JIS", "SJIS", "CP932", "Windows-31J",
      "MS932", "Japanese charset", "JIS X 0208 Shift-JIS", "Shift-JIS decode",
      "Shift-JIS encode", "shiftJis", "Japanese ZIP encoding",
    ],
  },

  eucKr: {
    what: "EUC-KR (and Microsoft superset CP949 / UHC) is the traditional Korean double-byte character encoding covering ASCII, KS X 1001 Hangul syllables, and Hanja.",
    principle:
      "Built on Extended Unix Code (EUC), EUC-KR preserves single-byte 7-bit ASCII (`0x00`–`0x7F`) and encodes Korean Hangul and Hanja characters as two high-bit bytes (`0xA1`–`0xFE` in strict EUC-KR; expanded lead/trail ranges in CP949/UHC).\n\n" +
      "Unlike Shift-JIS or Big5, strict EUC-KR keeps all multi-byte values $\\ge \\mathrm{0xA1}$ so ASCII punctuation never collides with trail bytes.",
    usage:
      "Select byte `format` (`hex`, `latin1`, or `auto`). Run `decode` to convert EUC-KR/CP949 bytes into Korean text, or `encode` to produce lowercase hexadecimal bytes.",
    examples: [
      {
        in: "안녕",
        param: "dir=encode, format=hex",
        out: "bec8b3e7",
        desc: "Encodes two Hangul syllables into 4-byte EUC-KR hex (`be c8 b3 e7`)",
        run: { dir: "encode", params: { format: "hex" }, match: "exact" },
      },
      {
        in: "C7D1B1DB",
        param: "dir=decode, format=hex",
        out: "한글",
        desc: "Decodes EUC-KR hex bytes back into Hangul",
        run: { dir: "decode", params: { format: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Double-byte pairs with lead bytes concentrated in `0xB0..0xC8` in Korean documents or legacy servers strongly suggest EUC-KR / CP949.",
      "WHATWG `TextDecoder('euc-kr')` maps to the Unified Hangul Code (CP949) superset, covering all 11,172 modern Hangul syllables.",
      "Standard references: KS X 1001 (formerly KS C 5601) and Windows-949.",
    ],
    aka: [
      "EUC-KR", "EUCKR", "CP949", "Windows-949", "KS C 5601",
      "KS X 1001", "Unified Hangul Code", "UHC encoding", "Korean charset",
      "Hangul EUC-KR", "EUC-KR decode", "EUC-KR encode",
    ],
  },

  latinCharset: {
    what: "Single-Byte Latin & Windows Code Pages encode and decode text across 14 classic 8-bit character sets including ISO-8859-1 through ISO-8859-15 and Windows-1250 through Windows-1257.",
    principle:
      "Every single-byte code page agrees with ASCII on `0x00`–`0x7F` and assigns the upper 128 byte values (`0x80`–`0xFF`) to regional letters (Western/Central European accents, Cyrillic in ISO-8859-5/CP1251, Greek, Hebrew, Arabic, Turkish, Baltic).\n\n" +
      "Crucially, ISO-8859-1 leaves `0x80`–`0x9F` as C1 control codes, whereas Windows-1252 populates that range with printable symbols such as `€` (`0x80`) and smart quotes—a frequent source of cross-platform encoding mismatches.",
    usage:
      "Pick the exact `charset` (`iso-8859-1`, `iso-8859-2`, `iso-8859-5`, `iso-8859-6`, `iso-8859-7`, `iso-8859-8`, `iso-8859-9`, `iso-8859-15`, `windows-1250`, `windows-1251`, `windows-1252`, `windows-1253`, `windows-1254`, `windows-1257`) and `format` (`hex`, `latin1`, or `auto`).",
    examples: [
      {
        in: "E9",
        param: "dir=decode, charset=iso-8859-1, format=hex",
        out: "é",
        desc: "Byte `0xE9` decodes to Latin small letter e with acute under ISO-8859-1",
        run: { dir: "decode", params: { charset: "iso-8859-1", format: "hex" }, match: "exact" },
      },
      {
        in: "80",
        param: "dir=decode, charset=windows-1252, format=hex",
        out: "€",
        desc: "Byte `0x80` maps to the Euro sign in Windows-1252 (unlike ISO-8859-1)",
        run: { dir: "decode", params: { charset: "windows-1252", format: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Because every byte `0x00..0xFF` maps 1-to-1 to Unicode U+0000..U+00FF in ISO-8859-1 (Latin-1), Latin-1 never throws decoding errors—making it a lossless binary bridge and a frequent cause of UTF-8 mojibake.",
      "WHATWG HTML treats `iso-8859-1` labels as `windows-1252` in browsers, but raw binary protocols distinguish `0x80..0x9F` strictly.",
      "Use `windows-1251` or `iso-8859-5` for legacy Cyrillic forensics.",
    ],
    aka: [
      "ISO-8859-1", "Latin-1", "Windows-1252", "CP1252", "ISO-8859-15",
      "Windows-1251", "single-byte charset", "Western European encoding", "ANSI code page",
      "ISO-8859 family", "latinCharset", "8-bit codepage codec",
    ],
  },

  utf16: {
    what: "UTF-16 Codec encodes and decodes Unicode text as 16-bit big-endian (`UTF-16BE`) or little-endian (`UTF-16LE`) code units with optional Byte Order Mark (BOM) support, matching Windows internals, Java, and JavaScript strings.",
    principle:
      "Characters in the Basic Multilingual Plane (U+0000 to U+FFFF) occupy one 2-byte code unit, while supplementary characters (U+10000 to U+10FFFF, such as emoji) split into a 4-byte UTF-16 surrogate pair (`0xD800..0xDBFF` high + `0xDC00..0xDFFF` low).\n\n" +
      "Byte order reverses the two bytes of each 16-bit unit: ASCII `'H'` (`0x0048`) serializes as `00 48` in `BE` and `48 00` in `LE`. An optional leading BOM (`FE FF` for BE, `FF FE` for LE) explicitly announces endianness.",
    formulas: [
      {
        tex: "\\mathrm{BOM}_{\\mathrm{BE}} = \\mathrm{FE\\,FF}, \\quad \\mathrm{BOM}_{\\mathrm{LE}} = \\mathrm{FF\\,FE}",
        caption: "UTF-16 Byte Order Marks distinguishing big-endian and little-endian streams",
      },
    ],
    usage:
      "Configure `endian` (`BE` or `LE`), `bom` (`true` prepends BOM on `encode`; `decode` auto-detects BOM when present), and byte `format` (`hex`, `latin1`, or `auto`).",
    examples: [
      {
        in: "00480049",
        param: "dir=decode, endian=BE, format=hex",
        out: "HI",
        desc: "Decodes big-endian UTF-16BE hex (`00 48 00 49`) into `HI`",
        run: { dir: "decode", params: { endian: "BE", bom: true, format: "hex" }, match: "exact" },
      },
      {
        in: "HI",
        param: "dir=encode, endian=BE, bom=false, format=hex",
        out: "00480049",
        desc: "Encodes `HI` to raw big-endian UTF-16 hex without a BOM prefix",
        run: { dir: "encode", params: { endian: "BE", bom: false, format: "hex" }, match: "exact" },
      },
    ],
    tips: [
      "Hex dumps of ASCII strings with alternating `00` bytes (`48 00 69 00` or `00 48 00 69`) are the classic UTF-16LE / UTF-16BE fingerprint.",
      "Windows APIs (`wchar_t`), PE binary resources, PowerShell `-EncodedCommand` Base64 payloads, and NTLM hashing all use `UTF-16LE`.",
      "Standard reference: Unicode Standard / IETF RFC 2781.",
    ],
    aka: [
      "UTF-16", "UTF-16LE", "UTF-16BE", "UCS-2", "Unicode 16-bit",
      "Windows wide string", "PowerShell UTF-16LE", "BOM FEFF FFFE", "UTF-16 hex decode",
      "UTF-16 hex encode", "RFC 2781", "surrogate pair encoding",
    ],
  },

  mojibakeFix: {
    what: "Mojibake Fix repairs garbled text caused by decoding bytes under the wrong character set (e.g., UTF-8 bytes misread as Windows-1252, Latin-1, or GBK) by re-encoding with the mistaken charset and re-decoding with the true one.",
    principle:
      "Mojibake occurs when byte sequence $B = \\mathrm{Enc}_{\\mathrm{right}}(T)$ is erroneously interpreted as $M = \\mathrm{Dec}_{\\mathrm{wrong}}(B)$. Provided $\\mathrm{Dec}_{\\mathrm{wrong}}$ did not destroy byte information via irreversible replacement characters (`U+FFFD`), computing $\\mathrm{Dec}_{\\mathrm{right}}(\\mathrm{Enc}_{\\mathrm{wrong}}(M))$ restores the exact original text $T$.\n\n" +
      "Nine high-frequency cross-charset presets (UTF-8 vs CP1252/Latin-1/GBK, GBK vs Latin-1/UTF-8/Big5, Shift-JIS/EUC-KR vs Latin-1) plus custom `(wrong, right)` pairs cover the vast majority of real-world encoding corruption.",
    formulas: [
      {
        tex: "T_{\\mathrm{fixed}} = \\mathrm{Dec}_{\\mathrm{right}}\\bigl(\\mathrm{Enc}_{\\mathrm{wrong}}(M)\\bigr)",
        caption: "Inverse re-encoding pipeline recovering original text T from mojibake M",
      },
    ],
    usage:
      "Select a mismatch `preset` (e.g., `utf8_as_cp1252`, `utf8_as_latin1`, `utf8_as_gbk`, `gbk_as_latin1`, `gbk_as_utf8`, `big5_as_gbk`, `gbk_as_big5`, `shiftjis_as_latin1`, `euckr_as_latin1`, or `custom` using explicit `wrong` and `right` charset names). `decode` repairs mojibake; `encode` simulates the same corruption in reverse.",
    examples: [
      {
        in: "ä½ å¥½",
        param: "dir=decode, preset=utf8_as_latin1",
        out: "你好",
        desc: "Recovers UTF-8 text that was erroneously decoded as ISO-8859-1 (Latin-1)",
        run: { dir: "decode", params: { preset: "utf8_as_latin1" }, match: "exact" },
      },
      {
        in: "你好",
        param: "dir=encode, preset=utf8_as_latin1",
        out: "ä½ å¥½",
        desc: "Simulates the UTF-8-as-Latin-1 mojibake corruption deterministically",
        run: { dir: "encode", params: { preset: "utf8_as_latin1" }, match: "exact" },
      },
    ],
    tips: [
      "Text filled with `Ã`, `©`, `â€`, or `ä½` almost always indicates UTF-8 bytes misread as Windows-1252 or ISO-8859-1 (`utf8_as_cp1252` / `utf8_as_latin1`).",
      "Once invalid bytes have already been overwritten by `U+FFFD` replacement characters (`EF BF BD`), byte information is permanently lost and cannot be recovered losslessly.",
      "Double-encoded UTF-8 (UTF-8 decoded as Latin-1 and saved again as UTF-8) can be fixed cleanly by running `utf8_as_latin1` once.",
    ],
    aka: [
      "Mojibake Fix", "garbled text repair", "encoding mismatch fix", "UTF-8 Latin-1 fix", "GBK UTF-8 fix",
      "charset repair", "ftfy equivalent", "double UTF-8 decode", "corrupted encoding fix",
      "mojibake decoder", "mojibakeFix", "broken charset recovery",
    ],
  },

  httpBasicAuth: {
    what: "HTTP Basic Auth (RFC 7617) encodes `username:password` credentials into `Basic <base64>` HTTP `Authorization` header values and decodes captured `Basic` headers back to plaintext credentials.",
    principle:
      "RFC 7617 formats HTTP Basic credentials by concatenating `username`, a single colon `:`, and `password`, Base64-encoding the resulting UTF-8 bytes, and prefixing `Basic `.\n\n" +
      "Because Base64 provides zero confidentiality, anyone intercepting unencrypted HTTP traffic or server logs containing `Authorization: Basic ...` immediately recovers the plaintext password. Only the first colon splits username and password, so passwords may legally contain colons.",
    usage:
      "No parameters. In `decode`, paste either a full `Basic <base64>` token (or bare Base64) to extract `username:password`; in `encode`, enter `username:password` to emit `Basic <base64>`.",
    examples: [
      {
        in: "Basic YWRtaW46MTIzNA==",
        param: "dir=decode",
        out: "admin:1234",
        desc: "Strips the `Basic ` prefix and Base64-decodes the plaintext credentials",
        run: { dir: "decode", params: {}, match: "exact" },
      },
      {
        in: "user:secret",
        param: "dir=encode",
        out: "Basic dXNlcjpzZWNyZXQ=",
        desc: "Builds the RFC 7617 `Authorization` header value from `user:secret`",
        run: { dir: "encode", params: {}, match: "exact" },
      },
    ],
    tips: [
      "In PCAP/HTTP traffic forensics, spotting `Authorization: Basic` is an instant credential recovery win—Base64 is never encryption.",
      "A bare Base64 string in a challenge that decodes to two words separated by `:` is very likely an HTTP Basic credential.",
      "Standard reference: IETF RFC 7617 (The 'Basic' HTTP Authentication Scheme).",
    ],
    aka: [
      "HTTP Basic Auth", "Authorization Basic", "RFC 7617", "Basic auth decode", "Basic auth encode",
      "user:pass Base64", "HTTP credentials decoder", "Basic header parser", "httpBasicAuth",
      "Base64 basic auth", "HTTP authentication header", "Basic scheme",
    ],
  },

  dataUriParse: {
    what: "Data URI Parser & Builder (RFC 2397) dissects inline `data:[<mediatype>][;base64],<data>` URIs into MIME type, encoding, byte length, and decoded payload, or builds new `data:` URIs from text or bytes.",
    principle:
      "RFC 2397 embeds small resources directly inside URLs, HTML `src`, or CSS `url(...)` attributes using the syntax `data:[mediatype][;charset=...][;base64],<payload>`.\n\n" +
      "When `;base64` is present, the payload after the comma is Base64-encoded binary or text; when absent, the payload is URL percent-encoded ASCII/UTF-8 text (defaulting to `text/plain;charset=US-ASCII`).",
    usage:
      "In `decode`, paste any `data:` URI to inspect its MIME type, encoding, byte size, and decoded content. In `encode`, enter content and configure `mime` (default `text/plain`) and `base64` (`true` for `;base64,` encoding or `false` for URL percent-encoding).",
    examples: [
      {
        in: "data:text/plain;base64,SGVsbG8=",
        param: "dir=decode",
        out: "Hello",
        desc: "Extracts MIME `text/plain`, `base64` encoding, length 5, and payload `Hello`",
        run: { dir: "decode", params: {}, match: "contains" },
      },
      {
        in: "Hi",
        param: "dir=encode, mime=text/plain, base64=true",
        out: "data:text/plain;base64,SGk=",
        desc: "Constructs a Base64-encoded RFC 2397 `data:` URI",
        run: { dir: "encode", params: { mime: "text/plain", base64: true }, match: "exact" },
      },
    ],
    tips: [
      "Embedded `data:image/png;base64,...` or `data:application/octet-stream;base64,...` strings in HTML/SVG CTF files often hide embedded flags or images—decode and inspect the raw payload.",
      "Without `;base64`, characters after the comma are percent-encoded, not Base64.",
      "Standard reference: IETF RFC 2397 (The 'data' URL scheme).",
    ],
    aka: [
      "Data URI", "Data URL", "RFC 2397", "data: scheme", "inline Base64 URI",
      "data URI parser", "data URI builder", "data:image/png;base64", "embedded data URL",
      "dataUriParse", "inline resource URI", "parse data URL",
    ],
  },

  cobs: {
    what: "COBS (Consistent Overhead Byte Stuffing) is a framing algorithm that eliminates every `0x00` byte from an arbitrary payload with minimal bounded overhead (at most 1 byte per 254 bytes) so `0x00` can act unambiguously as a packet delimiter.",
    principle:
      "Before each run of up to 254 non-zero bytes, COBS writes a single non-zero code byte $c = k + 1$ ($1 \\le c \\le 255$) indicating the distance to the next `0x00` byte (or end of frame). When 254 consecutive non-zero bytes occur (`c = 0xFF`), no implicit zero is inserted after them.\n\n" +
      "Decoding walks each code byte $c$, copies the next $c - 1$ literal bytes, and emits a `0x00` byte unless $c = 255$ or the stream ends. An optional trailing `0x00` frame delimiter is stripped cleanly on decode.",
    formulas: [
      {
        tex: "\\text{Overhead}(n) \\le \\left\\lceil \\frac{n}{254} \\right\\rceil + 1 \\text{ bytes (0x00 never appears in body)}",
        caption: "Consistent Overhead Byte Stuffing bounded packet expansion",
      },
    ],
    usage:
      "Select `dir` (`encode` or `decode`). Input is auto-detected as raw bytes (when dropped as a file), hexadecimal, Base64, or UTF-8 text. `encode` outputs Base64 of the zero-free COBS frame bytes; `decode` returns UTF-8 text when valid and NUL-free, or lowercase hexadecimal when decoded bytes contain `0x00` or binary data.",
    examples: [
      {
        in: "00 11 00",
        param: "dir=encode (input hex `00 11 00` -> COBS bytes `01 02 11 01` -> Base64)",
        out: "AQIRAQ==",
        desc: "Wikipedia standard COBS example encoded to zero-free bytes `01 02 11 01` (Base64 `AQIRAQ==`)",
        run: { dir: "run", params: { dir: "encode" }, match: "exact" },
      },
      {
        in: "01 02 11 01",
        param: "dir=decode (COBS hex bytes -> decoded hex containing NUL bytes)",
        out: "001100",
        desc: "Decodes the COBS frame `01 02 11 01` back into raw bytes `00 11 00`",
        run: { dir: "run", params: { dir: "decode" }, match: "exact" },
      },
    ],
    tips: [
      "COBS is pure packet framing for UART/serial/BLE/embedded links, not encryption or compression.",
      "A binary protocol dump split by `0x00` bytes where each chunk starts with a small offset byte pointing to the next implicit zero is classic COBS framing.",
      "Reference: S. Cheshire & M. Baker, Consistent Overhead Byte Stuffing, IEEE/ACM Transactions on Networking (1999).",
    ],
    aka: [
      "COBS", "Consistent Overhead Byte Stuffing", "zero-free framing", "serial packet framing", "UART COBS",
      "byte stuffing", "COBS encode", "COBS decode", "Cheshire Baker COBS",
      "0x00 delimiter framing", "embedded packet framing", "COBS frame codec",
    ],
  },

  xmlMinify: {
    what: "XML Minify compacts XML documents by stripping inter-tag indentation, line breaks, redundant `xmlns` whitespace, and optionally XML comments (`<!-- ... -->`) while preserving inner element text.",
    principle:
      "Based on `vkbeautify`'s `xmlmin` transformation, the minifier optionally strips `<!-- ... -->` comment blocks, collapses repeated whitespace ahead of `xmlns` declarations, and removes whitespace sitting strictly between closing `>` and opening `<` tag boundaries.\n\n" +
      "Because whitespace inside text nodes (such as `<a>  x  </a>`) is left untouched, compacting XML reduces payload size without altering normal text values.",
    usage:
      "Paste XML text into the primary input and toggle `preserveComments` (`false` removes XML comments by default; `true` keeps them intact).",
    examples: [
      {
        in: "<a>\n  <b>1</b>\n</a>",
        param: "preserveComments=false",
        out: "<a><b>1</b></a>",
        desc: "Strips indentation and line breaks between tags to emit compact single-line XML",
        run: { dir: "run", params: { preserveComments: false }, match: "exact" },
      },
      {
        in: "<a><!-- note -->\n  <b>1</b>\n</a>",
        param: "preserveComments=true",
        out: "<a><!-- note --><b>1</b></a>",
        desc: "Compacts inter-tag whitespace while retaining the XML comment block",
        run: { dir: "run", params: { preserveComments: true }, match: "exact" },
      },
    ],
    tips: [
      "Inner element whitespace (like spaces inside `<a>  x  </a>`) is intentionally preserved.",
      "Avoid minifying XML that is already covered by an XML-DSig digital signature—even whitespace changes break canonical digest verification.",
      "To pretty-print or convert XML to JSON/YAML/CSV, use `dataConvert`.",
    ],
    aka: [
      "XML Minify", "minify XML", "compact XML", "XML compressor", "strip XML whitespace",
      "XML one-liner", "vkbeautify xmlmin", "XML minifier", "remove XML comments",
      "xmlMinify", "XML whitespace strip", "tight XML format",
    ],
  },

  mixHexOctBin: {
    what: "Mixed Radix Decoder parses sequences of mixed-base integer tokens prefixed with `0x` (hex), `0b` (binary), `0o` (octal), or `0d` (decimal) in a single pass and assembles their decoded ASCII/Unicode characters.",
    principle:
      "Each whitespace-separated token is inspected for its radix prefix—`0x` (base 16), `0b` (base 2), `0o` (base 8), or `0d` (base 10)—converted to its integer code point, and printed both per-token and concatenated as the final string.\n\n" +
      "This saves manual splitting in CTF misc challenges that alternate radices character-by-character across a flag.",
    usage:
      "No parameters (one-way `run`). Paste space-separated tokens with explicit `0x`, `0b`, `0o`, or `0d` prefixes to decode every token and see the assembled string.",
    examples: [
      {
        in: "0x66 0b1101100 0o141 0d103",
        param: "no parameters",
        out: "flag",
        desc: "Decodes hex `0x66` (`f`), binary `0b1101100` (`l`), octal `0o141` (`a`), and decimal `0d103` (`g`) into `flag`",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "Tokens mixing `0x`, `0b`, `0o`, and `0d` prefixes on one line are an immediate CTF mixed-radix puzzle clue.",
      "Always separate tokens with whitespace so each prefix is parsed unambiguously.",
      "For single-radix byte streams without prefixes, use `asciiRadix` or `base16`.",
    ],
    aka: [
      "Mixed Radix Decoder", "mixed base decode", "0x 0b 0o 0d decoder", "hex bin oct dec mix", "prefixed radix parser",
      "multi-radix ASCII", "mixed integer string decode", "mixHexOctBin", "base prefix decode",
      "mixed hex octal binary", "CTF mixed radix", "radix prefix to text",
    ],
  },

  asciiControl: {
    what: "ASCII Control Character Lookup translates between C0 control-code abbreviations (`NUL`, `SOH`, `TAB`, `LF`, `CR`, `ESC`, `DEL`), numeric values (`0`–`31`, `127`), and Unicode Control Pictures (`U+2400`–`U+2421`).",
    principle:
      "ASCII allocates codes `0x00` through `0x1F` (C0 controls) plus `0x7F` (`DEL`) to non-printable device and protocol control functions rather than visible glyphs. Unicode mirrors them as visible Control Pictures (`␀` through `␟`, plus `␡`).\n\n" +
      "This lookup maps abbreviations, decimal/hex values, and raw control bytes into human-readable descriptions so binary protocol frames and terminal dumps are easy to audit.",
    usage:
      "Select `mode` (`name` to resolve abbreviations or values with full info, or `char` to map raw control characters/symbols) and enter control names like `CR`, `LF`, `ESC`, or control values.",
    examples: [
      {
        in: "CR",
        param: "mode=name",
        out: "13",
        desc: "Resolves Carriage Return (`CR`) to decimal `13` (`0x0D`) and symbol `␍`",
        run: { dir: "run", params: { mode: "name" }, match: "contains" },
      },
      {
        in: "ESC",
        param: "mode=name",
        out: "27",
        desc: "Resolves Escape (`ESC`) to decimal `27` (`0x1B`) and symbol `␛`",
        run: { dir: "run", params: { mode: "name" }, match: "contains" },
      },
    ],
    tips: [
      "High-frequency control bytes to memorize: `0x00` = NUL, `0x09` = HT (Tab), `0x0A` = LF (`\\n`), `0x0D` = CR (`\\r`), `0x1B` = ESC, `0x7F` = DEL.",
      "To convert `cat -v` caret notation like `^M` or `^[` into raw bytes, use `caretMdecode`.",
      "Useful alongside hex dumps when analyzing serial frames, SMTP/Telnet captures, and binary file delimiters.",
    ],
    aka: [
      "ASCII control characters", "C0 controls", "control code lookup", "NUL SOH STX", "CR LF ESC",
      "Unicode control pictures", "non-printable ASCII", "ASCII 0-31 table", "asciiControl",
      "DEL 127 lookup", "control byte decoder", "ASCII control names",
    ],
  },

  urlQueryParse: {
    what: "URL Query & URI Parser splits a URL query string (`?k=v&k=v`) or full URI into individual percent-decoded key-value pairs (treating `+` as space per `application/x-www-form-urlencoded`).",
    principle:
      "In `query` mode, the parser strips everything up to `?` (if a full URL is pasted), splits on `&`, separates each `key=value` at the first `=`, converts `+` to space, and applies UTF-8 percent-decoding to both key and value—preserving repeated keys on separate lines.\n\n" +
      "In `uri` mode, it parses the full URI structure (scheme, authority, path, query, fragment) so complex redirect or SSRF URLs can be audited cleanly.",
    usage:
      "Select `mode` (`query` for key-value extraction or `uri` for full URL component breakdown) and paste either a raw query string or an entire URL.",
    examples: [
      {
        in: "?name=%E4%BD%A0&id=1",
        param: "mode=query",
        out: "name = 你\nid = 1",
        desc: "Splits query pairs and UTF-8 percent-decodes `%E4%BD%A0` cleanly",
        run: { dir: "run", params: { mode: "query" }, match: "exact" },
      },
      {
        in: "https://a.com/x?q=a+b&p=2",
        param: "mode=query",
        out: "q = a b\np = 2",
        desc: "Extracts the query segment from a full URL and converts `+` into space",
        run: { dir: "run", params: { mode: "query" }, match: "exact" },
      },
    ],
    tips: [
      "Duplicate parameter names are listed individually—critical when auditing HTTP Parameter Pollution (HPP) bugs where proxies and backends pick different occurrences.",
      "Extracted values often contain nested Base64, JWTs, or serialized JSON; pipe them straight into the matching decoder.",
      "Switch `mode` to `uri` to spot subtle SSRF tricks involving `@` userinfo or `#` fragments.",
    ],
    aka: [
      "URL Query Parse", "query string parser", "querystring decode", "GET parameter parser", "URI parser",
      "urlencoded parser", "parse URL params", "HTTP query decoder", "urlQueryParse",
      "split query parameters", "URL parameter extractor", "form query parser",
    ],
  },

  cookieParse: {
    what: "HTTP Cookie Parser extracts `name=value` pairs from browser `Cookie:` request headers and dissects `Set-Cookie:` response headers into cookie name, value, and security attributes (`HttpOnly`, `Secure`, `SameSite`, `Path`, `Domain`, `Expires`).",
    principle:
      "HTTP `Cookie` request headers carry semicolon-separated `name=value` entries sent by the client (RFC 6265), whereas server `Set-Cookie` response headers place the primary `name=value` pair first followed by semicolon-delimited directives controlling scope and script access.\n\n" +
      "This tool auto-detects `Cookie:` versus `Set-Cookie:` prefixes and prints a clean structured breakdown.",
    usage:
      "No parameters (one-way `run`). Paste an entire `Cookie:` or `Set-Cookie:` header line (with or without the header name) to parse keys, values, and attributes.",
    examples: [
      {
        in: "Cookie: sid=abc; theme=dark",
        param: "no parameters (request Cookie header)",
        out: "sid = abc\ntheme = dark",
        desc: "Splits a multi-value `Cookie:` request header into clean key-value lines",
        run: { dir: "run", params: {}, match: "exact" },
      },
      {
        in: "Set-Cookie: token=xyz; HttpOnly; Path=/",
        param: "no parameters (response Set-Cookie header)",
        out: "HttpOnly",
        desc: "Extracts cookie name `token`, value `xyz`, and attributes `HttpOnly` and `Path: /`",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "Audit `HttpOnly` (blocks JavaScript `document.cookie` XSS theft), `Secure` (HTTPS-only), and `SameSite` (`Strict`/`Lax`/`None` CSRF posture) on every `Set-Cookie` header.",
      "Session cookie values frequently wrap JWTs, Flask `itsdangerous` tokens, PHP serialized data, or Base64—inspect the extracted value next.",
      "Standard reference: IETF RFC 6265 (HTTP State Management Mechanism).",
    ],
    aka: [
      "Cookie Parser", "HTTP Cookie parse", "Set-Cookie parser", "RFC 6265 parser", "cookie attributes",
      "HttpOnly SameSite parser", "parse browser cookies", "session cookie inspector", "cookieParse",
      "HTTP header cookie", "Set-Cookie decoder", "cookie key value split",
    ],
  },

  magnetParse: {
    what: "Magnet URI Parser dissects BitTorrent `magnet:?` links into their BitTorrent Info-Hash (`xt=urn:btih:...`), URL-decoded display name (`dn`), tracker URLs (`tr`), and exact file length (`xl`).",
    principle:
      "A Magnet URI encodes torrent metadata as query parameters: `xt` (exact topic) carries the content identifier—usually a 40-hex SHA-1 or 32-char Base32 BitTorrent info-hash (`urn:btih:`) or v2 `urn:btmh:` hash—while `dn` names the resource, `tr` lists announce trackers (repeatable), and `xl` gives exact byte length.\n\n" +
      "The parser percent-decodes every field and isolates the info-hash and tracker list cleanly.",
    usage:
      "No parameters (one-way `run`). Paste any `magnet:?...` URI to extract the BTIH hash, display name, tracker endpoints, and additional parameters.",
    examples: [
      {
        in: "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567&dn=file.iso&tr=udp://t.co",
        param: "no parameters",
        out: "0123456789abcdef0123456789abcdef01234567",
        desc: "Extracts the 40-hex BTIH info-hash, display name `file.iso`, and UDP tracker",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "In BitTorrent v1, the `urn:btih:` value is the SHA-1 hash of the torrent's bencoded `info` dictionary—either 40 hex chars or 32 Base32 chars (representing the exact same 20 bytes).",
      "Useful in OSINT and digital forensics when extracting torrent identifiers and tracker domains from browser histories or chat logs.",
      "Percent-encoded filenames in `dn` are automatically URL-decoded for readability.",
    ],
    aka: [
      "Magnet Parse", "Magnet URI parser", "magnet link decoder", "BTIH extractor", "BitTorrent info-hash",
      "urn:btih parser", "torrent magnet parser", "magnet tracker extractor", "magnetParse",
      "parse magnet link", "BEP 9 magnet", "torrent hash parser",
    ],
  },

  textSort: {
    what: "Sort splits text by a chosen delimiter and sorts the resulting segments alphabetically (case-sensitive or insensitive), numerically (decimal or hex), by IPv4 address, or by string length, with optional reversal.",
    principle:
      "After splitting on `delim`, items are ordered by the selected comparator: code-point lexicographical order, case-folded alphabetical order, numeric natural-chunk comparison (so `a2` sorts before `a10`), hexadecimal integer value, 32-bit unsigned IPv4 value, or character length.\n\n" +
      "Setting `reverse=true` reverses the final sorted sequence before rejoining with the original delimiter.",
    usage:
      "Choose `delim` (`Line feed`, `CRLF`, `Space`, `Comma`, `Semi-colon`, `Colon`, or `Nothing (separate chars)`), comparator `order` (`Alphabetical (case sensitive)`, `Alphabetical (case insensitive)`, `IP address`, `Numeric`, `Numeric (hexadecimal)`, or `Length`), and optional `reverse`.",
    examples: [
      {
        in: "banana\napple\ncherry",
        param: "delim=Line feed, order=Alphabetical (case sensitive), reverse=false",
        out: "apple\nbanana\ncherry",
        desc: "Sorts newline-delimited words in ascending lexicographical order",
        run: {
          dir: "run",
          params: { delim: "Line feed", order: "Alphabetical (case sensitive)", reverse: false },
          match: "exact",
        },
      },
      {
        in: "10\n2\n1",
        param: "delim=Line feed, order=Numeric, reverse=false",
        out: "1\n2\n10",
        desc: "Sorts numerically (`2` before `10`) rather than lexicographically (`10` before `2`)",
        run: {
          dir: "run",
          params: { delim: "Line feed", order: "Numeric", reverse: false },
          match: "exact",
        },
      },
    ],
    tips: [
      "Case-sensitive alphabetical sort compares UTF-16 code units, so uppercase `A-Z` (`65..90`) sort before lowercase `a-z` (`97..122`).",
      "Combine `textSort` with `textUnique` to normalize wordlists, log extracts, and IP lists cleanly.",
      "IPv4 sorting expects bare dotted-quad addresses (e.g., `192.168.1.10`) without port suffixes.",
    ],
    aka: [
      "Sort", "sort lines", "text sort", "alphabetical sort", "numeric sort",
      "IP address sort", "sort by length", "hex numeric sort", "reverse sort",
      "textSort", "order lines", "natural sort",
    ],
  },

  textUnique: {
    what: "Unique removes duplicate entries from delimited text while preserving first-occurrence order, or optionally counts how many times each unique item appears (similar to `uniq -c`).",
    principle:
      "The input is split on `delim`. In standard deduplication mode (`count=false`), a hash set tracks seen items and emits each distinct value only upon its first appearance.\n\n" +
      "In frequency mode (`count=true`), occurrences are tallied per distinct token and emitted as `<count> <value>` lines.",
    usage:
      "Select `delim` (`Line feed`, `CRLF`, `Space`, `Comma`, `Semi-colon`, `Colon`, or `Nothing (separate chars)`) and toggle `count` (`false` for deduplicated output, `true` for frequency counts).",
    examples: [
      {
        in: "a\nb\na\nc\nb",
        param: "delim=Line feed, count=false",
        out: "a\nb\nc",
        desc: "Deduplicates lines while preserving first-seen order",
        run: { dir: "run", params: { delim: "Line feed", count: false }, match: "exact" },
      },
      {
        in: "a\nb\na",
        param: "delim=Line feed, count=true",
        out: "2 a\n1 b",
        desc: "Counts occurrences of each unique line (`uniq -c` style)",
        run: { dir: "run", params: { delim: "Line feed", count: true }, match: "exact" },
      },
    ],
    tips: [
      "Unlike Unix `uniq`, which only collapses *adjacent* duplicates, `textUnique` removes duplicates globally across the whole input without requiring prior sorting.",
      "In `count=true` mode, numeric-looking keys may reorder according to JavaScript object-property iteration order; pipe into `textSort` if you want sorted frequency rankings.",
      "Use `delim=Nothing (separate chars)` with `count=true` for a quick character-inventory histogram.",
    ],
    aka: [
      "Unique", "deduplicate lines", "remove duplicates", "uniq -c", "distinct lines",
      "dedupe text", "line frequency count", "textUnique", "unique items",
      "strip duplicate lines", "count unique lines", "set deduplication",
    ],
  },

  textSplit: {
    what: "Split & Join breaks text apart on a literal (escape-aware) split delimiter and reassembles the pieces with a new join delimiter—a fast, deterministic delimiter converter.",
    principle:
      "Both `splitDelim` and `joinDelim` interpret escape sequences such as `\\n`, `\\r`, `\\t`, and `\\xHH`. The string is split cleanly via `String.prototype.split(splitDelim)` and recombined via `Array.prototype.join(joinDelim)`.\n\n" +
      "Passing an empty `splitDelim` splits between every character, allowing quick character-by-character spacing or insertion.",
    usage:
      "Enter the source separator in `splitDelim` (default `,`) and target separator in `joinDelim` (default `\\n`). Escape sequences like `\\n`, `\\t`, and `\\x20` are expanded automatically.",
    examples: [
      {
        in: "a,b,c",
        param: "splitDelim=',', joinDelim='\\n'",
        out: "a\nb\nc",
        desc: "Converts comma-separated tokens into newline-separated lines",
        run: { dir: "run", params: { splitDelim: ",", joinDelim: "\\n" }, match: "exact" },
      },
      {
        in: "a1b1c",
        param: "splitDelim='1', joinDelim='-'",
        out: "a-b-c",
        desc: "Replaces literal delimiter `1` with `-`",
        run: { dir: "run", params: { splitDelim: "1", joinDelim: "-" }, match: "exact" },
      },
    ],
    tips: [
      "Because `textSplit` performs literal delimiter matching (not regex), characters like `.`, `+`, or `|` never need regex escaping.",
      "For regular-expression splitting, capture groups, or pattern replacement, use `regexTool` instead.",
      "Setting `splitDelim=''` and `joinDelim=' '` separates every single character with spaces.",
    ],
    aka: [
      "Split", "Split and Join", "delimiter converter", "replace delimiter", "comma to newline",
      "textSplit", "split join text", "change separator", "CSV to lines",
      "lines to CSV", "rejoin text", "delimiter swap",
    ],
  },

  textHead: {
    what: "Head extracts the first $N$ delimited items (defaulting to the first 10 lines, like POSIX `head -n`), or drops the last $|N|$ items when $N$ is negative.",
    principle:
      "After splitting the input on `delim` into $M$ items indexed $1 \\dots M$, positive `number` retains items $1 \\dots \\min(N, M)$, while negative `number` retains items $1 \\dots \\max(0, M + N)$ (trimming $|N|$ entries from the end) before rejoining with `delim`.",
    usage:
      "Select `delim` (default `Line feed`) and set integer `number` (default `10`; positive keeps first $N$, negative strips last $|N|$).",
    examples: [
      {
        in: "1\n2\n3\n4\n5",
        param: "delim=Line feed, number=2",
        out: "1\n2",
        desc: "Keeps the first 2 lines",
        run: { dir: "run", params: { delim: "Line feed", number: 2 }, match: "exact" },
      },
      {
        in: "1\n2\n3\n4\n5",
        param: "delim=Line feed, number=-2",
        out: "1\n2\n3",
        desc: "Negative count drops the final 2 lines (`head -n -2` semantics)",
        run: { dir: "run", params: { delim: "Line feed", number: -2 }, match: "exact" },
      },
    ],
    tips: [
      "Chain `textHead` with `textTail` to slice an arbitrary middle range of lines cleanly.",
      "Switch `delim` to `Comma`, `Space`, or `Nothing (separate chars)` to take the first $N$ fields or characters.",
      "Matches GNU `head -n` behavior for both positive and negative counts.",
    ],
    aka: [
      "Head", "head -n", "first N lines", "take first lines", "top N items",
      "textHead", "drop last N lines", "prefix slice text", "first N tokens",
      "head lines", "trim tail lines", "slice beginning",
    ],
  },

  textTail: {
    what: "Tail extracts the last $N$ delimited items (defaulting to the last 10 lines, like POSIX `tail -n`), or skips the first $|N|$ items when $N$ is negative.",
    principle:
      "After splitting the input on `delim` into $M$ items, positive `number` retains the final $\\min(N, M)$ items, whereas negative `number` drops the leading $|N|$ items (retaining everything from index $|N| + 1$ through $M$) and rejoins with `delim`.",
    usage:
      "Select `delim` (default `Line feed`) and set integer `number` (default `10`; positive keeps last $N$, negative skips first $|N|$).",
    examples: [
      {
        in: "1\n2\n3\n4\n5",
        param: "delim=Line feed, number=2",
        out: "4\n5",
        desc: "Keeps the last 2 lines",
        run: { dir: "run", params: { delim: "Line feed", number: 2 }, match: "exact" },
      },
      {
        in: "1\n2\n3\n4\n5",
        param: "delim=Line feed, number=-2",
        out: "3\n4\n5",
        desc: "Negative count skips the first 2 lines and keeps the remainder",
        run: { dir: "run", params: { delim: "Line feed", number: -2 }, match: "exact" },
      },
    ],
    tips: [
      "Using a negative `number` (e.g., `-1`) is a convenient one-step way to strip CSV or log header lines.",
      "If `number` exceeds the total item count, the entire input is returned untouched.",
      "Combine `textTail` and `textHead` to extract exact line windows from large logs.",
    ],
    aka: [
      "Tail", "tail -n", "last N lines", "bottom N lines", "skip first N lines",
      "textTail", "strip header lines", "suffix slice text", "last N tokens",
      "tail lines", "end of file lines", "slice end",
    ],
  },

  takeNthBytes: {
    what: "Take Nth Bytes extracts every `every`-th byte starting at zero-based offset `start`, operating directly on raw byte sequences with optional per-line reset.",
    principle:
      "Scanning byte indices $i = 0, 1, \\dots, L - 1$, a byte is collected whenever $i - \\mathrm{offset} \\ge \\mathrm{start}$ and $(i - \\mathrm{start} - \\mathrm{offset}) \\bmod \\mathrm{every} = 0$. When `eachLine=true`, `offset` resets after every `0x0A` newline byte so each line is sampled independently.\n\n" +
      "This is the exact complement of `dropNthBytes`, ideal for de-interleaving multi-channel streams or reversing stride-based steganography.",
    formulas: [
      {
        tex: "\\text{keep } b_i \\iff i \\ge s \\;\\land\\; (i - s) \\bmod n = 0",
        caption: "Zero-based byte stride sampling predicate with start s and stride n",
      },
    ],
    usage:
      "Set positive integer stride `every` (default `4`), non-negative `start` index (default `0`), and toggle `eachLine` (`false` scans the full stream; `true` resets per line). Accepts raw dropped file bytes or UTF-8 text.",
    examples: [
      {
        in: "ABCDEFGH",
        param: "every=2, start=0, eachLine=false",
        out: "ACEG",
        desc: "Samples even-indexed bytes (`0, 2, 4, 6`) from `ABCDEFGH`",
        run: { dir: "run", params: { every: 2, start: 0, eachLine: false }, match: "exact" },
      },
      {
        in: "ABCDEFGH",
        param: "every=3, start=1, eachLine=false",
        out: "BEH",
        desc: "Samples every 3rd byte starting at offset 1 (`1, 4, 7`)",
        run: { dir: "run", params: { every: 3, start: 1, eachLine: false }, match: "exact" },
      },
    ],
    tips: [
      "Stride sampling operates on **bytes**, not Unicode characters—multi-byte UTF-8 characters will be sliced at byte boundaries.",
      "Useful in forensics for extracting a single RGB channel from raw uncompressed pixel buffers (`every=3`, `start=0/1/2`) or separating interleaved streams.",
      "Invalid parameters (`every <= 0` or `start < 0`) throw an explicit error.",
    ],
    aka: [
      "Take Nth Bytes", "every Nth byte", "byte stride sampling", "extract every N bytes", "de-interleave bytes",
      "byte decimation", "stride byte extract", "takeNthBytes", "sample bytes",
      "nth byte filter", "step byte extraction", "periodic byte pick",
    ],
  },

  dropBytes: {
    what: "Drop Bytes removes a contiguous slice of `length` bytes starting at byte index `start` (supporting negative offsets from the end), either once over the whole stream or independently on every line.",
    principle:
      "Negative `start` counts backward from the byte length $L$ ($\\mathrm{start} \\gets L + \\mathrm{start}$), and negative `length` shifts the deletion window leftward before slicing out $[\\mathrm{start}, \\mathrm{start} + \\mathrm{length})$ and concatenating the prefix and suffix byte slices.\n\n" +
      "When `eachLine=true`, the byte deletion runs independently on each newline-delimited record while preserving line breaks.",
    usage:
      "Set `start` (default `0`, negative counts from the end), `length` (default `5`), and `eachLine` (`false` for whole payload, `true` per line). Accepts raw binary files or text.",
    examples: [
      {
        in: "ABCDEFGH",
        param: "start=2, length=3, eachLine=false",
        out: "ABFGH",
        desc: "Removes 3 bytes (`CDE`) starting at index 2",
        run: { dir: "run", params: { start: 2, length: 3, eachLine: false }, match: "exact" },
      },
      {
        in: "ABCDEFGH",
        param: "start=-2, length=2, eachLine=false",
        out: "ABCDEF",
        desc: "Strips the final 2 trailing bytes (`GH`) using a negative start offset",
        run: { dir: "run", params: { start: -2, length: 2, eachLine: false }, match: "exact" },
      },
    ],
    tips: [
      "Fast way to strip fixed-size file headers (`start=0, length=N`) or trailers (`start=-N, length=N`) in binary/forensics pipelines.",
      "Counts raw UTF-8 bytes rather than character glyphs; keep that in mind when slicing non-ASCII strings.",
      "For periodic stride deletion (removing every Nth byte), use `dropNthBytes`.",
    ],
    aka: [
      "Drop Bytes", "remove bytes", "strip header bytes", "trim trailer bytes", "delete byte range",
      "byte slice remove", "cut bytes", "dropBytes", "truncate file header",
      "remove byte range", "byte substring delete", "strip N bytes",
    ],
  },

  dropNthBytes: {
    what: "Drop Nth Bytes deletes every `every`-th byte beginning at offset `start` while keeping all remaining bytes intact—the exact complement of `takeNthBytes`.",
    principle:
      "Iterating across byte indices $i = 0, 1, \\dots, L - 1$, each byte is dropped if and only if $i - \\mathrm{offset} \\ge \\mathrm{start}$ and $(i - \\mathrm{start} - \\mathrm{offset}) \\bmod \\mathrm{every} = 0$, and retained otherwise. Enabling `eachLine=true` resets `offset` at each newline.\n\n" +
      "Frequently used to strip periodic padding, parity bytes, or alpha channels (`every=4, start=3`) from raw byte streams.",
    formulas: [
      {
        tex: "\\text{keep } b_i \\iff (i < s) \\;\\lor\\; (i - s) \\bmod n \\ne 0",
        caption: "Zero-based periodic byte deletion predicate complementary to takeNthBytes",
      },
    ],
    usage:
      "Configure positive integer stride `every` (default `4`), non-negative `start` index (default `0`), and optional per-line reset `eachLine`. Accepts raw binary files or text.",
    examples: [
      {
        in: "ABCDEFGH",
        param: "every=2, start=0, eachLine=false",
        out: "BDFH",
        desc: "Deletes even-indexed bytes (`0, 2, 4, 6`) and keeps `BDFH`",
        run: { dir: "run", params: { every: 2, start: 0, eachLine: false }, match: "exact" },
      },
      {
        in: "ABCDEFGH",
        param: "every=3, start=1, eachLine=false",
        out: "ACDFG",
        desc: "Drops indices `1, 4, 7` (`B, E, H`) and retains the rest",
        run: { dir: "run", params: { every: 3, start: 1, eachLine: false }, match: "exact" },
      },
    ],
    tips: [
      "Running `takeNthBytes` and `dropNthBytes` with the same `(every, start)` partitions every byte of the input into two complementary streams.",
      "Handy for removing injected junk bytes (e.g., dummy byte inserted every 4th position) or stripping RGBA alpha bytes (`every=4, start=3`).",
      "Invalid `every <= 0` or `start < 0` throws an explicit parameter error.",
    ],
    aka: [
      "Drop Nth Bytes", "remove every Nth byte", "skip every Nth byte", "stride byte delete", "periodic byte strip",
      "strip padding bytes", "delete Nth byte", "dropNthBytes", "drop periodic bytes",
      "remove stride bytes", "filter out Nth byte", "RGBA alpha strip",
    ],
  },

  removeWhitespace: {
    what: "Remove Whitespace strips selectable ASCII whitespace characters—spaces (`0x20`), carriage returns (`\\r`), line feeds (`\\n`), tabs (`\\t`), form feeds (`\\f`), and optionally full stops (`.`)—anywhere in the text.",
    principle:
      "Each enabled boolean flag triggers a global removal pass over its corresponding character class (`/ /g`, `/\\r/g`, `/\\n/g`, `/\\t/g`, `/\\f/g`, `/\\./g`), compacting multi-line or spaced dumps into a single unbroken string.\n\n" +
      "Unlike trim helpers that only touch leading/trailing whitespace, this strips every occurrence throughout the input.",
    usage:
      "Toggle the individual checkboxes `spaces`, `cr`, `lf`, `tabs`, `ff` (all `true` by default), and `fullStops` (`false` by default) to control exactly which characters are deleted.",
    examples: [
      {
        in: "a b\nc\td",
        param: "spaces=true, cr=true, lf=true, tabs=true, ff=true, fullStops=false",
        out: "abcd",
        desc: "Removes space, newline, and tab characters across the whole string",
        run: {
          dir: "run",
          params: { spaces: true, cr: true, lf: true, tabs: true, ff: true, fullStops: false },
          match: "exact",
        },
      },
      {
        in: "1.2.3",
        param: "fullStops=true",
        out: "123",
        desc: "Also strips full-stop period characters when `fullStops=true`",
        run: {
          dir: "run",
          params: { spaces: true, cr: true, lf: true, tabs: true, ff: true, fullStops: true },
          match: "exact",
        },
      },
    ],
    tips: [
      "Essential preprocessing step before feeding formatted hex dumps, Base64 blocks, or ciphertext groups into strict parsers.",
      "Targets standard ASCII whitespace only; Unicode spaces such as U+00A0 (NBSP) or U+3000 (full-width space) remain untouched.",
      "Turn off `lf` and `cr` when you want to collapse horizontal spaces/tabs while preserving line boundaries.",
    ],
    aka: [
      "Remove Whitespace", "strip whitespace", "delete spaces", "compact text", "remove newlines",
      "remove tabs", "remove full stops", "whitespace cleaner", "removeWhitespace",
      "strip spaces and newlines", "collapse whitespace", "clean hex spaces",
    ],
  },

  removeNullBytes: {
    what: "Remove Null Bytes strips every `0x00` (`NUL`) byte from raw binary inputs or strings, commonly used to clean UTF-16LE ASCII dumps, C-string padding, and carved binary strings.",
    principle:
      "The byte stream is scanned sequentially and filtered to retain only bytes $b \\ne \\mathrm{0x00}$. For `acceptsBytes` file/hex inputs, filtering happens directly on raw `Uint8Array` bytes before decoding back to UTF-8 text.\n\n" +
      "Be cautious with fixed-offset binary formats: deleting `0x00` bytes shifts all downstream offsets.",
    usage:
      "No parameters (one-way `run`). Drop a binary file, pass raw bytes, or paste text containing NUL bytes to strip every `0x00` byte cleanly.",
    examples: [
      {
        in: "61 00 62 00 63",
        param: "raw bytes `61 00 62 00 63` (a\\x00b\\x00c)",
        out: "abc",
        desc: "Strips interleaved `0x00` bytes from raw byte input to recover `abc`",
        run: { dir: "run", inputHex: "6100620063", match: "exact" },
      },
    ],
    tips: [
      "Quickly exposes ASCII text stored inside naive UTF-16LE buffers (`46 00 4C 00 41 00 47 00` -> `FLAG`), though `utf16` is preferable when non-ASCII characters exist.",
      "Always preserve a copy of the original file before removing `0x00` bytes from structured binaries like PE, ELF, or PNG files.",
      "In C/PHP forensics, injected `0x00` null bytes often act as string-truncation payloads or padding.",
    ],
    aka: [
      "Remove Null Bytes", "strip NUL bytes", "remove 0x00", "delete zero bytes", "null byte cleaner",
      "strip null padding", "removeNullBytes", "remove NUL", "clean 00 bytes",
      "zero byte remover", "binary null strip", "remove ASCII NUL",
    ],
  },

  removeAnsiEscapeCodes: {
    what: "Remove ANSI Escape Codes strips terminal CSI escape sequences (such as SGR color codes `\\x1b[31m`, bold/reset codes, and cursor controls) to turn colored CLI output into clean plain text.",
    principle:
      "ANSI/VT100 Control Sequence Introducer (CSI) commands follow ECMA-48 syntax: `ESC` (`0x1B`) + `[` + parameter bytes (`0x30`–`0x3F`) + intermediate bytes (`0x20`–`0x2F`) + final command byte (`0x40`–`0x7E`).\n\n" +
      "Removing all matching CSI sequences leaves only the visible terminal text intact.",
    usage:
      "No parameters (one-way `run`). Paste raw terminal logs, `script` captures, or colored CLI output containing `0x1B[` sequences to produce clean plain text.",
    examples: [
      {
        in: "\x1b[31mERROR\x1b[0m ok",
        param: "no parameters (ESC[31m red + ESC[0m reset)",
        out: "ERROR ok",
        desc: "Strips ANSI red color and reset sequences, leaving clean `ERROR ok`",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Because `ESC` (`0x1B`) is invisible in many text editors, logs may look like broken `[31m` fragments when copied—pasting the raw bytes preserves `0x1B` so this tool removes them cleanly.",
      "Covers standard CSI sequences (`ESC [ ...`); OSC hyperlinks (`ESC ] ... BEL`) are a distinct escape family.",
      "Reference: ECMA-48 / ISO/IEC 6429 Control Functions for Coded Character Sets.",
    ],
    aka: [
      "Remove ANSI Escape Codes", "strip ANSI colors", "clean terminal output", "VT100 escape remover", "ECMA-48 CSI strip",
      "remove color codes", "ANSI code cleaner", "removeAnsiEscapeCodes", "strip SGR codes",
      "decolorize log", "terminal log cleaner", "remove ESC[ codes",
    ],
  },

  addLineNumbers: {
    what: "Add Line Numbers prefixes every newline-delimited line with a right-aligned 1-based line number (plus optional `offset`) followed by a single space, matching `cat -n` / `nl` formatting.",
    principle:
      "The input is split on `\\n`. Line numbers run from `1 + offset` to `N + offset`, left-padded with spaces to the digit width of the largest line number so columns stay aligned, then joined as `<num> <line>`.",
    usage:
      "Set integer `offset` (default `0`, starting line numbering at `1`; setting `offset=10` starts numbering at `11`). Pair with `removeLineNumbers` to invert cleanly.",
    examples: [
      {
        in: "a\nb",
        param: "offset=0",
        out: "1 a\n2 b",
        desc: "Prepends 1-based line numbers separated by a single space",
        run: { dir: "run", params: { offset: 0 }, match: "exact" },
      },
      {
        in: "a\nb",
        param: "offset=10",
        out: "11 a\n12 b",
        desc: "Shifts starting line numbers upward by `offset=10`",
        run: { dir: "run", params: { offset: 10 }, match: "exact" },
      },
    ],
    tips: [
      "Useful when preparing code excerpts, disassembly snippets, or CTF writeup samples for discussion.",
      "Line numbers are aligned automatically to the maximum digit width so multi-digit files stay tidy.",
      "Invert cleanly at any time using `removeLineNumbers`.",
    ],
    aka: [
      "Add Line Numbers", "number lines", "cat -n", "nl lines", "prepend line numbers",
      "line numbering", "addLineNumbers", "annotate line numbers", "line counter prefix",
      "index lines", "code line numbers", "sequential line prefix",
    ],
  },

  removeLineNumbers: {
    what: "Remove Line Numbers strips leading line-number prefixes (such as `1 `, `10: `, `3. `, `4| `, `5) `) from every line, acting as the inverse of `addLineNumbers` and cleaning copy-pasted code listings.",
    principle:
      "Each line is matched at the start for optional leading whitespace (0 to 5 spaces), one or more ASCII digits, and an immediate separator character (space, `:`, `|`, `,`, `-`, `.`, `)`, or `]`), stripping only that prefix while leaving digits inside the line body untouched.",
    usage:
      "No parameters (one-way `run`). Paste numbered source code, log extracts, or output from `addLineNumbers` to recover bare lines.",
    examples: [
      {
        in: "1 a\n2 b",
        param: "no parameters",
        out: "a\nb",
        desc: "Reverses `addLineNumbers` output back to clean lines",
        run: { dir: "run", params: {}, match: "exact" },
      },
      {
        in: "10:hello",
        param: "no parameters",
        out: "hello",
        desc: "Strips the colon-delimited line prefix (`10:`) common in `grep -n` output",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "A leading number without a recognized delimiter (e.g., `123abc`) is left untouched to avoid corrupting real data.",
      "Great for cleaning code copied from web pastebins, PDFs, or `grep -n` search results.",
      "Only removes the single leading numbering token on each line.",
    ],
    aka: [
      "Remove Line Numbers", "strip line numbers", "unnumber lines", "clean grep -n", "delete line numbers",
      "remove numbering", "removeLineNumbers", "strip code line numbers", "clean pastebin lines",
      "drop line prefix numbers", "un-nl", "line number stripper",
    ],
  },

  padLines: {
    what: "Pad Lines prepends (`Start`) or appends (`End`) a specified number of fill characters (`char`) to every newline-delimited line, helpful for fixed-width formatting, alignment, and payload framing.",
    principle:
      "The text is split on `\\n`, escape sequences in `char` (such as `\\t`) are expanded, and each line is extended by `length` additional characters using `padStart(line.length + length, char)` or `padEnd(line.length + length, char)`.\n\n" +
      "Note that `length` specifies **how many characters to add** to each line, not a fixed target column width.",
    usage:
      "Select `position` (`Start` or `End`), integer `length` (number of pad characters added per line, default `5`), and pad string `char` (default space `' '`, escape-aware).",
    examples: [
      {
        in: "a\nbb",
        param: "position=Start, length=3, char='0'",
        out: "000a\n000bb",
        desc: "Prepends three `'0'` characters to the start of every line",
        run: { dir: "run", params: { position: "Start", length: 3, char: "0" }, match: "exact" },
      },
      {
        in: "a\nbb",
        param: "position=End, length=2, char='-'",
        out: "a--\nbb--",
        desc: "Appends two `'-'` characters to the end of every line",
        run: { dir: "run", params: { position: "End", length: 2, char: "-" }, match: "exact" },
      },
    ],
    tips: [
      "Remember `length` adds `length` extra characters to *each* line (`'a'` becomes length 4 and `'bb'` becomes length 5 when `length=3`), matching CyberChef's Pad Lines behavior.",
      "Supports escape sequences like `\\t` in `char` for bulk indentation.",
      "Handy for prefixing every line with quotes, comment markers (`#`), or hex prefixes.",
    ],
    aka: [
      "Pad Lines", "line padding", "prefix every line", "suffix every line", "indent lines",
      "padStart lines", "padEnd lines", "padLines", "add prefix to lines",
      "append chars per line", "align text lines", "line pad tool",
    ],
  },

  toUpperCase: {
    what: "To Upper Case converts text to uppercase either globally (`All`) or selectively at the opening letter of every `Word`, `Sentence`, or `Paragraph`.",
    principle:
      "`All` applies Unicode `String.prototype.toUpperCase()` across the entire input. Scoped modes match the initial word character of each word, sentence boundary, or paragraph boundary and uppercase only that character while preserving the rest of the text.",
    usage:
      "Select `scope` (`All`, `Word`, `Sentence`, or `Paragraph`) and enter text.",
    examples: [
      {
        in: "hello world",
        param: "scope=All",
        out: "HELLO WORLD",
        desc: "Uppercases every letter in the string",
        run: { dir: "run", params: { scope: "All" }, match: "exact" },
      },
      {
        in: "hello world. bye",
        param: "scope=Word",
        out: "Hello World. Bye",
        desc: "Capitalizes the first letter of every word",
        run: { dir: "run", params: { scope: "Word" }, match: "exact" },
      },
    ],
    tips: [
      "`scope=Word` capitalizes every word uniformly (it does not apply English editorial title-case exceptions for words like `of` or `the`).",
      "Useful for normalizing Base32, hex strings, or classical ciphertext before decryption.",
      "Use `toLowerCase` for lowercasing or `swapCase` to invert case letter-by-letter.",
    ],
    aka: [
      "To Upper Case", "uppercase", "ALL CAPS", "capitalize words", "sentence case",
      "toUpperCase", "upper case converter", "capitalize first letter", "text uppercase",
      "word capitalization", "paragraph capitalization", "uppercase transform",
    ],
  },

  toLowerCase: {
    what: "To Lower Case converts every uppercase letter in the text to lowercase using standard Unicode case mapping while leaving digits, punctuation, and symbols unchanged.",
    principle:
      "Invokes JavaScript's Unicode-compliant `String.prototype.toLowerCase()`, mapping Latin, Greek, Cyrillic, and accented uppercase code points to their canonical lowercase equivalents.",
    usage:
      "No parameters (one-way `run`). Paste text to normalize it to lowercase.",
    examples: [
      {
        in: "Hello WORLD 123",
        param: "no parameters",
        out: "hello world 123",
        desc: "Converts all uppercase letters to lowercase while preserving digits and spaces",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Standard preprocessing step before case-insensitive hash comparisons, hex normalization, or frequency analysis.",
      "Non-letter characters and whitespace pass through completely unaltered.",
      "Locale-specific casing quirks (such as Turkish dotted/dotless `I`) follow ECMAScript default Unicode rules.",
    ],
    aka: [
      "To Lower Case", "lowercase", "downcase", "toLowerCase", "text lowercase",
      "convert to lower", "normalize case", "lowercase string", "lower case tool",
      "all lowercase", "hex lowercase", "case fold lower",
    ],
  },

  swapCase: {
    what: "Swap Case inverts the letter case of every alphabetic character—turning uppercase into lowercase and lowercase into uppercase—while leaving non-alphabetic characters untouched.",
    principle:
      "Each character $c$ is tested individually: if `c.toUpperCase() === c`, it is mapped to `c.toLowerCase()`; otherwise it is mapped to `c.toUpperCase()`. Because inverting twice restores every character, Swap Case is self-inverse.",
    usage:
      "No parameters (one-way `run`). Paste mixed-case text to flip the case of every letter.",
    examples: [
      {
        in: "Hello World",
        param: "no parameters",
        out: "hELLO wORLD",
        desc: "Flips uppercase `H, W` to lowercase and lowercase letters to uppercase",
        run: { dir: "run", params: {}, match: "exact" },
      },
      {
        in: "AbC123",
        param: "no parameters",
        out: "aBc123",
        desc: "Swaps letter cases while leaving digits `123` unchanged",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Applying `swapCase` twice is an exact involution returning the original string.",
      "Handy when correcting Caps Lock mistakes or inverting binary case-bit steganography polarity.",
      "To enumerate all $2^n$ case permutations of a short word, use `getAllCasings`.",
    ],
    aka: [
      "Swap Case", "toggle case", "invert case", "flip case", "reverse letter case",
      "swapCase", "case flip tool", "case inverter", "Caps Lock fix",
      "alternate case flip", "letter case toggle", "swap upper lower",
    ],
  },

  toCamelCase: {
    what: "To Camel Case converts arbitrary text or identifiers into `camelCase` (lowercase leading word, capitalized subsequent words, no separators) following Lodash `camelCase` tokenization, with optional code-aware `smart` mode.",
    principle:
      "Following Lodash's `words()` rules, diacritics are deburred (`é -> e`), apostrophes are stripped, and word boundaries are detected across spaces, underscores, hyphens, and acronym/case transitions (e.g., `HTTPServer` -> `httpServer`).\n\n" +
      "Enabling `smart=true` scans source code contextually so identifiers are converted while string literals stay intact.",
    usage:
      "Enter text or source code and optionally toggle `smart` (`false` converts the entire string as one identifier; `true` converts code identifiers selectively).",
    examples: [
      {
        in: "hello world_foo-bar",
        param: "smart=false",
        out: "helloWorldFooBar",
        desc: "Merges space-, underscore-, and hyphen-separated words into `camelCase`",
        run: { dir: "run", params: { smart: false }, match: "exact" },
      },
      {
        in: "HTTPServer",
        param: "smart=false",
        out: "httpServer",
        desc: "Splits acronym boundaries cleanly per Lodash `camelCase` semantics",
        run: { dir: "run", params: { smart: false }, match: "exact" },
      },
    ],
    tips: [
      "Matches `lodash.camelCase` behavior, including acronym boundary detection (`XMLHttpRequest` -> `xmlHttpRequest`).",
      "Enable `smart=true` when refactoring JSON keys or code snippets without mangling quoted text.",
      "See `toSnakeCase` and `toKebabCase` for the companion naming-convention transforms.",
    ],
    aka: [
      "To Camel Case", "camelCase", "lowerCamelCase", "lodash camelCase", "camel case converter",
      "snake to camel", "kebab to camel", "toCamelCase", "camelizer",
      "identifier camelCase", "JS naming case", "camelCase transform",
    ],
  },

  toSnakeCase: {
    what: "To Snake Case converts strings or identifiers into lowercase `snake_case` joined by underscores (`_`) using Lodash `snakeCase` word segmentation, with an optional code-aware `smart` mode.",
    principle:
      "Input is deburred and split into words across punctuation, whitespace, and camel/acronym case transitions (`XMLHttpRequest` -> `xml`, `http`, `request`), lowercased, and joined with `_`.\n\n" +
      "When `smart=true`, conversion targets identifier tokens while leaving quoted string literals untouched.",
    usage:
      "Enter text or code and toggle `smart` (`false` converts the entire input; `true` applies context-aware identifier rewriting).",
    examples: [
      {
        in: "helloWorld Foo",
        param: "smart=false",
        out: "hello_world_foo",
        desc: "Splits camelCase and whitespace boundaries into `snake_case`",
        run: { dir: "run", params: { smart: false }, match: "exact" },
      },
      {
        in: "XMLHttpRequest",
        param: "smart=false",
        out: "xml_http_request",
        desc: "Handles consecutive uppercase acronyms cleanly",
        run: { dir: "run", params: { smart: false }, match: "exact" },
      },
    ],
    tips: [
      "Standard naming convention for Python variables, Rust identifiers, SQL column names, and environment constants (pair with `toUpperCase` for `SCREAMING_SNAKE_CASE`).",
      "Accented Latin characters are normalized via Lodash-compatible deburring.",
      "Use `smart=true` when refactoring source code snippets directly.",
    ],
    aka: [
      "To Snake Case", "snake_case", "underscore case", "lodash snakeCase", "camel to snake",
      "toSnakeCase", "Python naming case", "SQL snake case", "underscore separator",
      "snake case converter", "identifier snake_case", "snakeCase transform",
    ],
  },

  toKebabCase: {
    what: "To Kebab Case converts strings or identifiers into lowercase hyphen-separated `kebab-case` (slug style) using Lodash `kebabCase` word segmentation, with an optional code-aware `smart` mode.",
    principle:
      "Using the same Lodash `words()` tokenizer and deburring pipeline as `toCamelCase` and `toSnakeCase`, words are extracted across spaces, underscores, and camel/acronym boundaries, lowercased, and joined with `-`.",
    usage:
      "Enter text or code and toggle `smart` (`false` converts the entire string; `true` rewrites code identifiers while sparing string literals).",
    examples: [
      {
        in: "helloWorld Foo",
        param: "smart=false",
        out: "hello-world-foo",
        desc: "Converts mixed camelCase and spaces into `kebab-case`",
        run: { dir: "run", params: { smart: false }, match: "exact" },
      },
      {
        in: "UserName",
        param: "smart=false",
        out: "user-name",
        desc: "Converts PascalCase identifier into hyphenated `kebab-case`",
        run: { dir: "run", params: { smart: false }, match: "exact" },
      },
    ],
    tips: [
      "Standard format for CSS class names, HTML custom elements, CLI flags, and URL slugs.",
      "Identical word boundaries to `toSnakeCase`, differing only in `-` versus `_`.",
      "Enable `smart=true` to batch-convert identifiers inside CSS or code blocks safely.",
    ],
    aka: [
      "To Kebab Case", "kebab-case", "dash case", "hyphen case", "URL slug case",
      "lodash kebabCase", "camel to kebab", "toKebabCase", "CSS class case",
      "spinal case", "kebab case converter", "hyphenated lowercase",
    ],
  },

  countOccurrences: {
    what: "Count Occurrences counts how many times a literal string, escape-expanded sequence (`\\n`, `\\t`, `\\xHH`), or regular expression matches inside the input text.",
    principle:
      "`Simple string` counts non-overlapping literal occurrences via `input.split(search).length - 1`. `Extended (\\n, \\t, \\x...)` first expands backslash escape sequences before literal splitting. `Regex` compiles a global case-insensitive regular expression (`gi`) and counts all matches, returning `0` safely if the pattern is empty or malformed.",
    usage:
      "Select `mode` (`Simple string`, `Extended (\\n, \\t, \\x...)`, or `Regex`) and enter the pattern in `search`.",
    examples: [
      {
        in: "abcabcABC",
        param: "mode=Regex, search=abc",
        out: "3",
        desc: "Regex mode matches case-insensitively (`gi`), counting all 3 occurrences",
        run: { dir: "run", params: { mode: "Regex", search: "abc" }, match: "exact" },
      },
      {
        in: "a,b,c",
        param: "mode=Simple string, search=','",
        out: "2",
        desc: "Counts exact literal commas without interpreting regex metacharacters",
        run: { dir: "run", params: { mode: "Simple string", search: "," }, match: "exact" },
      },
    ],
    tips: [
      "Remember `Regex` mode applies the `i` (case-insensitive) flag automatically; switch to `Simple string` when you need exact case-sensitive literal counting.",
      "Use `Extended` mode to count invisible characters such as newlines (`\\n`), tabs (`\\t`), or specific hex bytes (`\\x00`).",
      "To extract or replace matches rather than count them, use `regexTool`.",
    ],
    aka: [
      "Count Occurrences", "occurrence count", "count matches", "substring counter", "regex match count",
      "string frequency", "countOccurrences", "count substring", "pattern count",
      "character count match", "find count", "match counter",
    ],
  },

  expandAlphabetRange: {
    what: "Expand Alphabet Range expands shorthand character ranges such as `a-z`, `A-Z`, or `0-9` into their full consecutive Unicode character sequence, with optional separator `delim` and `\\-` escaping.",
    principle:
      "Scanning left to right by Unicode code point (supporting supplementary surrogate pairs), whenever `X-Y` appears without a backslash escape, the tool emits every code point from `codePoint(X)` through `codePoint(Y)` inclusive.\n\n" +
      "An escaped `\\-` emits a literal hyphen, and standalone characters outside ranges pass through verbatim before joining with `delim`.",
    usage:
      "Enter a compact range specification (e.g., `a-z0-9` or `A-F`) and optionally set join delimiter `delim` (default empty string).",
    examples: [
      {
        in: "a-c",
        param: "delim=''",
        out: "abc",
        desc: "Expands inclusive lowercase range `a-c` into `abc`",
        run: { dir: "run", params: { delim: "" }, match: "exact" },
      },
      {
        in: "0-3A",
        param: "delim=','",
        out: "0,1,2,3,A",
        desc: "Expands `0-3`, keeps trailing `A`, and joins every character with commas",
        run: { dir: "run", params: { delim: "," }, match: "exact" },
      },
    ],
    tips: [
      "Handy for generating custom Base64/Base58/substitution alphabets (`A-Za-z0-9+/`) in one click.",
      "Escape a literal hyphen as `\\-` (e.g., `a\\-c` outputs `a-c`) so it is not treated as a range operator.",
      "Endpoints are expanded strictly by Unicode code-point order, including both endpoints.",
    ],
    aka: [
      "Expand Alphabet Range", "alphabet range expand", "a-z generator", "character range expander", "Unicode range expand",
      "expandAlphabetRange", "char sequence generator", "custom alphabet builder", "range to chars",
      "ASCII range expand", "expand charset", "character class expand",
    ],
  },

  textWrap: {
    what: "Wrap hard-wraps long lines of text into fixed-width chunks by inserting a newline every `width` characters (default `64`, matching PEM/Base64 line width).",
    principle:
      "Applies fixed-width chunking (`.{1,width}`) across the input and joins chunks with `\\n`. Unlike prose word-wrapping, it breaks strictly by character count without hunting for whitespace boundaries, preserving exact character payloads for encoded blocks.\n\n" +
      "Width must be an integer between `1` and `65536`; empty input returns an empty string.",
    usage:
      "Set integer line `width` (`1` to `65536`, default `64`) and enter the string to fold.",
    examples: [
      {
        in: "1234567",
        param: "width=3",
        out: "123\n456\n7",
        desc: "Folds a 7-character string into 3-character lines",
        run: { dir: "run", params: { width: 3 }, match: "exact" },
      },
      {
        in: "abcdef",
        param: "width=4",
        out: "abcd\nef",
        desc: "Wraps every 4 characters regardless of word boundaries",
        run: { dir: "run", params: { width: 4 }, match: "exact" },
      },
    ],
    tips: [
      "Use `width=64` to format raw Base64 into PEM certificate/key body lines, or `width=76` for MIME RFC 2045 Base64 blocks.",
      "To unwrap folded lines back into one contiguous string, use `removeWhitespace` with `lf=true` and `cr=true`.",
      "Values outside `1..65536` or non-integers raise an explicit validation error.",
    ],
    aka: [
      "Wrap", "hard wrap", "line fold", "textWrap", "fold text",
      "64-column Base64 wrap", "PEM line wrap", "fixed width wrap", "insert newlines every N",
      "wrap lines", "character wrap", "column wrap",
    ],
  },

  htmlToText: {
    what: "HTML to Text acts as a recipe-compatibility identity converter that passes an HTML string through unchanged as plain text without stripping tags, matching CyberChef's HTML-to-string type bridge.",
    principle:
      "In recipe engines that distinguish rich `html` display values from plain `string` values, `HTML To Text` converts the type annotation without rewriting markup bytes. Because this toolbox already operates uniformly on text strings, `htmlToText` is an exact identity transform.\n\n" +
      "If you actually want to delete HTML markup tags and keep only visible text, use `stripHtmlTags` instead.",
    usage:
      "No parameters (one-way `run`). Passes input text through verbatim for CyberChef recipe parity.",
    examples: [
      {
        in: "<b>hi</b>",
        param: "no parameters (type-bridge passthrough)",
        out: "<b>hi</b>",
        desc: "Preserves the raw HTML string verbatim without stripping tags",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Do not confuse `htmlToText` (CyberChef type-bridge passthrough) with `stripHtmlTags` (actually removes `<...>` markup tags).",
      "Useful when importing or reproducing multi-step CyberChef recipes that insert `HTML To Text` between HTML-producing and text-consuming steps.",
      "To decode `&lt;` / `&#60;` entities after stripping tags, follow up with `htmlEntity`.",
    ],
    aka: [
      "HTML To Text", "HTML to string", "CyberChef HTML To Text", "html2text passthrough", "htmlToText",
      "HTML type bridge", "HTML string cast", "raw HTML passthrough", "HTML recipe adapter",
      "plain string HTML", "HTML identity op", "HTML text convert",
    ],
  },

  stripHtmlTags: {
    what: "Strip HTML Tags removes HTML/XML markup tags (`<...>`)—along with `<script>` and `<style>` blocks—leaving clean readable text, with optional indentation and blank-line cleanup.",
    principle:
      "First strips `<script>...</script>` and `<style>...</style>` blocks, then iteratively removes `<...>` tag patterns until fixed-point stability so nested or broken tag fragments cannot survive single-pass stripping.\n\n" +
      "Optional post-processing trims leading line indentation (`removeIndentation`) and collapses redundant blank lines (`removeLineBreaks`).",
    usage:
      "Toggle `removeIndentation` (default `true`) and `removeLineBreaks` (default `true`) and paste HTML markup to extract plain inner text.",
    examples: [
      {
        in: "<p>Hello <b>world</b></p>",
        param: "removeIndentation=true, removeLineBreaks=true",
        out: "Hello world",
        desc: "Strips `<p>` and `<b>` tags while keeping inner text intact",
        run: { dir: "run", params: { removeIndentation: true, removeLineBreaks: true }, match: "exact" },
      },
      {
        in: "<div>\n  <span>x</span>\n</div>",
        param: "removeIndentation=true, removeLineBreaks=true",
        out: "x\n",
        desc: "Removes nested tags, leading indentation, and redundant blank lines",
        run: { dir: "run", params: { removeIndentation: true, removeLineBreaks: true }, match: "exact" },
      },
    ],
    tips: [
      "HTML character entities like `&amp;` or `&#102;` are not decoded automatically; pipe the output into `htmlEntity` if entities remain.",
      "Stripping tags is for text extraction and forensics—never rely on simple regex tag stripping as a server-side XSS sanitizer.",
      "Both `<script>` and `<style>` blocks are stripped together with their inner code.",
    ],
    aka: [
      "Strip HTML Tags", "remove HTML tags", "HTML tag remover", "clean HTML to text", "strip tags",
      "extract text from HTML", "stripHtmlTags", "HTML cleaner", "remove markup tags",
      "scrape plain text", "delete HTML tags", "untag HTML",
    ],
  },

  fileTree: {
    what: "File Tree renders a flat list of file paths into an indented ASCII directory hierarchy (`|---` and `|   ` branches) for instant structural visualization of archives, web directories, and forensic listings.",
    principle:
      "Input paths are split on `entryDelim`, deduplicated, sorted alphabetically, and split into path components using `fileDelim` (ignoring empty leading slashes). Shared ancestor directories are emitted once, and deeper nodes receive repeated `|   ` indentation followed by a `|---` branch connector.",
    usage:
      "Set path separator `fileDelim` (default `/` for Unix/URLs; switch to `\\` for Windows paths) and list separator `entryDelim` (default `Line feed`).",
    examples: [
      {
        in: "a/b/c\na/b/d\na/e",
        param: "fileDelim='/', entryDelim=Line feed",
        out: "a\n|---b\n|   |---c\n|   |---d\n|---e",
        desc: "Groups shared prefixes (`a/b/`) into a clean ASCII directory tree",
        run: { dir: "run", params: { fileDelim: "/", entryDelim: "Line feed" }, match: "exact" },
      },
    ],
    tips: [
      "Great for turning `find`, `zipinfo`, `tar -tf`, or S3 bucket listings into readable hierarchy diagrams for reports and writeups.",
      "Switch `fileDelim` to `\\` when visualizing Windows directory dumps.",
      "Entries are deduplicated and sorted alphabetically before rendering.",
    ],
    aka: [
      "File Tree", "directory tree", "ASCII folder tree", "path list to tree", "tree view generator",
      "fileTree", "render directory hierarchy", "folder hierarchy ASCII", "tar list to tree",
      "path tree formatter", "directory visualizer", "ASCII tree view",
    ],
  },
};
