// English edu shard: Modern Hand / Pencil-and-Paper Ciphers (LC4 / ElsieFour, Gromark, Mirdek, DIANA, CipherSaber).
// Pure data, no imports, no side effects.
export default {
  lc4: {
    what: "LC4 (ElsieFour) is a modern hand-computable authenticated encryption (AEAD) cipher designed by Alan Kaminsky in 2017 (IACR ePrint 2017/339). Using only a 6×6 tile grid and a moving marker, it provides both confidentiality and integrity protection and serves as the direct parent of the 7×7 LS47 cipher.",
    principle:
      "LC4 blends modern stream-cipher state mutation (inspired by RC4), 2D grid lookup (inspired by Playfair), and plaintext/ciphertext-driven authentication into a compact 36-tile board:\n\n" +
      "1. **Alphabet & Inherent Coordinates**: Uses the 36-character alphabet `#_23456789abcdefghijklmnopqrstuvwxyz` (indexed 0–35, omitting visually ambiguous `0` and `1`; `_` serves as space and `#` introduces authentication signatures). Every character $c$ carries inherent tile coordinates $(r_{\\text{ix}}(c), c_{\\text{ix}}(c)) = (\\lfloor \\text{val}(c) \\cdot 6^{-1} \\rfloor, \\text{val}(c) \\bmod 6)$. The secret key is a random permutation of all 36 symbols laid out as a 6×6 grid $S$, with the marker starting at $(0, 0)$.\n\n" +
      "2. **Per-Character Step & State Update**: Read the tile under the marker $M = S[m_i, m_j]$ and its inherent offsets $(r_m, c_m)$. To encrypt plaintext symbol $p$ at $(r_p, c_p)$, locate ciphertext coordinate $r_c = (r_p + r_m) \\bmod 6$, $c_c = (c_p + c_m) \\bmod 6$, and output $x = S[r_c, c_c]$ (decryption subtracts $(r_m, c_m) \\bmod 6$). Then perform three mandatory state updates:\n" +
      "- Shift row $r_p$ right by 1 tile (wrapping around). If $m_i = r_p$, shift marker right $m_j \\leftarrow (m_j + 1) \\bmod 6$. If $r_c = r_p$, update $c_c \\leftarrow (c_c + 1) \\bmod 6$ so the column shift tracks ciphertext tile $x$;\n" +
      "- Shift column $c_c$ down by 1 tile (wrapping around). If $m_j = c_c$, shift marker down $m_i \\leftarrow (m_i + 1) \\bmod 6$;\n" +
      "- Advance the marker by ciphertext tile $x$'s inherent offsets: $m_i \\leftarrow (m_i + r_{\\text{ix}}(x)) \\bmod 6$, $m_j \\leftarrow (m_j + c_{\\text{ix}}(x)) \\bmod 6$.\n\n" +
      "3. **Nonce & AEAD Authentication**: Because grid mutation depends on both plaintext and ciphertext, any single-character tamper avalanches across all remaining characters. Prepending a unique nonce (fed separately or encrypted inline as a prefix) randomizes each session, while appending a `#`-prefixed signature (such as `#rubberduck`) enables strict tag verification upon decryption.\n\n" +
      "4. **Taxonomy Note (Why Categorized under Classic Ciphers)**: Historically and conceptually, LC4, LS47, Solitaire, and Mirdek belong to the **Modern Hand / Pencil-and-Paper Cipher** lineage—bringing modern stream-state, nonce, and AEAD concepts into human-executable form. Grouping LC4 under `classic` keeps the entire hand-cipher family (`lc4`, `ls47`, `solitaire`, `vic`, `chaocipher`) unified and easy to discover side by side.",
    usage:
      "Select `keyMode`: `raw` accepts an exact 36-character permutation of the LC4 alphabet (defaulting to Kaminsky's 2017/339 Appendix A key), while `passphrase` deterministically derives a 6×6 permutation via row/column rotations. Choose `nonceMode`: `separate` warms up the state with the nonce without emitting it (matching Appendix A), whereas `inline` encrypts the nonce as a prefix (auto-generating 6 CSPRNG characters when left empty). Providing `signature` (e.g. `#rubberduck`) appends the tag on encrypt and strictly rejects tampered ciphertexts on decrypt.",
    examples: [
      {
        in: "im_about_to_put_the_hammer_down",
        param: "keyMode=raw, key=xv7ydq#opaj_39rzut8b45wcsgehmiknf26l, nonceMode=separate, nonce=solwbf, signature=#rubberduck",
        out: "i2zqpilr2yqgptltrzx2_9fzlmbo3y8_9pyssx8nf2",
        desc: "Alan Kaminsky 2017/339 Appendix A official test vector (separate nonce + #rubberduck signature)",
      },
      {
        in: "im_about_to_put_the_hammer_down",
        param: "keyMode=raw, key=xv7ydq#opaj_39rzut8b45wcsgehmiknf26l, nonceMode=inline, nonce=solwbf, signature=#rubberduck",
        out: "5e7#jei2zqpilr2yqgptltrzx2_9fzlmbo3y8_9pyssx8nf2",
        desc: "Inline encrypted-nonce prefix mode (leading 6 chars 5e7#je are the encrypted nonce solwbf)",
      },
      {
        in: "meet_at_2345",
        param: "keyMode=passphrase, key=secret_passphrase, nonceMode=separate, nonce=abc234, signature=#ok",
        out: "t#zgabxhslz2szi",
        desc: "Passphrase-derived 6×6 grid encryption with authentication signature",
      },
    ],
    formulas: [
      {
        tex: "r_c = (r_p + r_m) \\bmod 6,\\quad c_c = (c_p + c_m) \\bmod 6",
        caption: "LC4 ciphertext tile coordinates obtained by adding plaintext and marker-tile offsets modulo 6",
      },
      {
        tex: "m_i' = (m_i + r_{\\text{ix}}(x)) \\bmod 6,\\quad m_j' = (m_j + c_{\\text{ix}}(x)) \\bmod 6",
        caption: "Post-shift marker update using the inherent coordinates of ciphertext symbol x",
      },
    ],
    tips: [
      "The 36-character LC4 alphabet excludes digits `0` and `1` (using `#` and `_` at indices 0 and 1); spaces in plaintext automatically map to `_`.",
      "Two subtle edge cases make or break LC4 implementations: the marker must move with any shifted row or column it occupies, and when plaintext and ciphertext share the same row ($r_c = r_p$), the ciphertext column $c_c$ increments mod 6 before the column shift.",
      "Compared with its 7×7 descendant LS47 (49 characters including digits `0–9` and extra punctuation), LC4 keeps a smaller 6×6 manual board with explicit nonce and `#` signature authentication.",
      "Security boundary: LC4 is designed for low-tech human communication and education; for computer systems, always use standard modern AEAD such as AES-GCM or ChaCha20-Poly1305.",
    ],
    aka: [
      "LC4",
      "ElsieFour",
      "ElsieFour cipher",
      "LC4 cipher",
      "Alan Kaminsky LC4",
      "IACR 2017/339",
      "Modern Hand Cipher",
      "Pencil and Paper AEAD",
      "Low-Tech Authenticated Encryption",
      "6x6 Tile Cipher",
      "LC4 authenticated cipher",
      "LS47 parent cipher",
      "LC4 密码",
      "现代手工认证密码",
    ],
  },

  gromark: {
    what: "Gromark (Gronsfeld with Mixed Alphabet and Running Key) is an American Cryptogram Association (ACA) hand cipher published by Hall ('DUMBO') in 1969, combining a lagged-Fibonacci decimal running key with a K2M columnar-transposed mixed alphabet.",
    principle:
      "Gromark strengthens the classic Gronsfeld cipher (a decimal-shift Vigenère variant) with a long-period non-repeating digit stream and a keyed transposition alphabet:\n\n" +
      "1. **K2M Mixed Ciphertext Alphabet**: Deduplicate the keyword (preserving first occurrences) to obtain width $W$, write the remaining unused letters of A–Z row by row beneath it, and read columns off vertically in ascending alphabetical order of the keyword letters to build the 26-letter ciphertext alphabet $T[0..25]$.\n\n" +
      "2. **Lagged-Fibonacci Running Key**: Starting from a 5-digit primer $k_0, k_1, k_2, k_3, k_4$, generate each subsequent digit via carryless base-10 chain addition: $k_i = (k_{i-5} + k_{i-4}) \\bmod 10$ (generalized for primer length $L \\ge 2$).\n\n" +
      "3. **Substitution & ACA Framing**: Each plaintext letter $p_i \\in \\{0..25\\}$ encrypts to $c_i = T[(p_i + k_i) \\bmod 26]$; decryption locates $c_i$ in $T$ and subtracts $k_i \\bmod 26$. Standard ACA framing prepends the 5-digit primer, groups ciphertext into 5-letter blocks, and appends the final running-key digit as a check digit.",
    usage:
      "Set `keyword` for the K2M alphabet (empty falls back to standard A–Z), `primer` (standard 5 digits, e.g. `23452`), and `format` (`groups`, `aca`, or `raw`). On decode, ACA-formatted input automatically extracts the leading primer and strictly verifies the trailing check digit.",
    examples: [
      {
        in: "thereareuptotensubstitutesperletter",
        param: "keyword=ENIGMA, primer=23452, format=raw",
        out: "NFYCKBTIJCNWZYCACJNAYNLQPWWSTWPJQFL",
        desc: "Official ACA Gromark test vector (K2M alphabet AJRXEBKSYGFPVIDOUMHQWNCLTZ)",
      },
      {
        in: "thereareuptotensubstitutesperletter",
        param: "keyword=ENIGMA, primer=23452, format=aca",
        out: "23452 NFYCK BTIJC NWZYC ACJNA YNLQP WWSTW PJQFL 6",
        desc: "Standard ACA framed output with leading primer 23452 and trailing check digit 6",
      },
    ],
    formulas: [
      {
        tex: "k_i = (k_{i-5} + k_{i-4}) \\bmod 10 \\quad (i \\ge 5)",
        caption: "Lagged-Fibonacci (chain-addition) decimal running-key recurrence from a 5-digit primer",
      },
      {
        tex: "c_i = T\\big[(p_i + k_i) \\bmod 26\\big],\\quad p_i = \\big(T^{-1}(c_i) - k_i + 26\\big) \\bmod 26",
        caption: "Encryption and decryption over the K2M mixed ciphertext alphabet T",
      },
    ],
    tips: [
      "Ciphertexts framed as `<5 digits> <5-letter groups> <1 check digit>` are an immediate signature of ACA Gromark.",
      "Because shifts are restricted to decimal digits 0–9, each plaintext letter has at most 10 possible ciphertext substitutes—precisely the hint encoded in the classic ACA example sentence.",
      "Any modification to the trailing ACA check digit is explicitly flagged during decryption to catch transcription errors or primer mismatches.",
    ],
    aka: [
      "Gromark",
      "Gromark cipher",
      "ACA Gromark",
      "Gronsfeld Mixed Alphabet Running Key",
      "Hall 1969 cipher",
      "DUMBO ACA cipher",
      "K2M Mixed Alphabet",
      "Lagged Fibonacci Cipher",
      "Chain Addition Cipher",
      "Five-Digit Primer Cipher",
      "Gromark 密码",
      "链加混合表密码",
    ],
  },

  mirdek: {
    what: "Mirdek is a 52-card manual stream cipher designed by British cryptographer Paul Crowley in 1999 as an experimental successor to Bruce Schneier's Solitaire (Pontifex), eliminating jokers and removing Solitaire's output bias.",
    principle:
      "Mirdek splits a standard 52-card deck (no jokers) into two 26-card halves—each encoding the full alphabet A–Z (black Ace–King = A–M / 1–13, red Ace–King = N–Z / 14–26)—and tracks three piles: a face-up Left pile in hand, a face-down Right pile on the table, and a face-up Discard pile:\n\n" +
      "1. **Initial Setup & IV**: The Left pile starts sorted `A–Z`; the Right pile holds a 26-letter permutation defined by a 25-letter IV (uniquely completed with the 26th missing letter); Discard starts empty.\n\n" +
      "2. **Two Core Deck Primitives**:\n" +
      "- **Counted Cut**: Turn the top card of the face-down Right pile face-up onto Discard (swapping piles first if Right is empty), read its value $v \\in \\{1..26\\}$, and move the top $v$ cards of Left to the bottom of Left.\n" +
      "- **Letter Search**: Deal cards from the top of Left alternately into two table piles until the target card appears; stack the pile containing the matched card on top of the other pile and tuck both underneath the remaining Left pile.\n\n" +
      "3. **Keying, Mixing & Cryptographic Step**:\n" +
      "- **Keying**: For each passphrase letter, perform a Counted Cut followed by a Letter Search for that letter.\n" +
      "- **Mixing**: Tuck remaining Right cards under Discard to form the new Left pile, place Left face-down as the new Right pile, then flip every card from Right onto Discard and perform a Letter Search for each card.\n" +
      "- **Encrypt / Decrypt**: Perform a Counted Cut. To encrypt plaintext letter $p$, run a Letter Search for $p$ and output the letter corresponding to the count $n \\in \\{1..26\\}$ of dealt cards; to decrypt ciphertext letter $c$ (value $n$), deal $n$ cards alternately—the $n$-th dealt card is the plaintext letter, and reassembly keeps both decks perfectly synchronized.",
    usage:
      "Provide an alphabetic `key` (optional) and A–Z plaintext (spaces ignored). Leave `iv` empty on encrypt to shuffle a fresh 26-card permutation via unbiased CSPRNG Fisher-Yates and prepend its 25-letter IV (`includeIv=true`), or supply an explicit 25/26-letter permutation to reproduce published vectors. Decode strips the leading 25-letter IV automatically when `includeIv=true`.",
    examples: [
      {
        in: "PLAIN TEXTX",
        param: "key=KEYPHRASE, iv=IPDZO WKGST VARME QYBCF JNHUL, includeIv=true, group5=true",
        out: "IPDZO WKGST VARME QYBCF JNHUL OYNYG IMYOE",
        desc: "Paul Crowley official ciphergoth.org/crypto/mirdek/example.html test vector",
      },
      {
        in: "IPDZO WKGST VARME QYBCF JNHUL OYNYG IMYOE",
        param: "key=KEYPHRASE, includeIv=true (decrypt)",
        out: "PLAINTEXTX",
        desc: "Extracts the leading 25-letter IV (completing missing X) and recovers exact plaintext",
      },
    ],
    formulas: [
      {
        tex: "c_i = \\operatorname{chr}\\big(\\operatorname{idx}_{L}(p_i) + 1\\big),\\quad p_i = L\\big[\\operatorname{val}(c_i) - 1\\big]",
        caption: "Mirdek outputs the 1-based position of plaintext letter p in the Left deck after a counted cut, then updates Left via alternating deal",
      },
    ],
    tips: [
      "Mirdek drops the jokers from Solitaire and embeds a 25-letter per-message IV (the 26th letter is uniquely determined), making ciphertexts 25 letters longer than plaintexts.",
      "Unlike pure keystream addition in Solitaire, Mirdek feeds each plaintext letter directly into the deck permutation via the alternating-pile Letter Search.",
      "Security boundary: Paul Crowley publicly documented that Mirdek is very weak against chosen-plaintext attacks; use it strictly for historical study, card-cipher exploration, and CTF challenges.",
    ],
    aka: [
      "Mirdek",
      "Mirdek cipher",
      "Paul Crowley Mirdek",
      "ciphergoth Mirdek",
      "52-Card Hand Cipher",
      "Playing Card Stream Cipher",
      "Solitaire Alternative",
      "Two-Pile Card Cipher",
      "Alternating Deal Cipher",
      "Counted Cut Card Cipher",
      "Mirdek 扑克牌密码",
      "手工扑克流密码",
    ],
  },

  diana: {
    what: "DIANA is a Vietnam-era U.S. Army Special Forces (MACV-SOG) manual One-Time Pad (OTP) cipher using a public, doubly reciprocal trigraph table for error-resistant field HF Morse communications.",
    principle:
      "Standard Vigenère addition tables force field operators to distinguish encryption (addition) from decryption (subtraction). DIANA eliminates mode confusion with a **self-reciprocal trigraph table**:\n\n" +
      "1. **Reciprocal Modulo-26 Identity**: Mapping A–Z to $0..25$, every valid plaintext letter $P$, one-time pad letter $K$, and ciphertext letter $C$ satisfies the fully symmetric congruence:\n" +
      "$$P + K + C \\equiv 25 \\pmod{26} \\iff C = (25 - P - K) \\bmod 26$$\n\n" +
      "2. **Full Triplet Symmetry**: Because $P$, $K$, and $C$ are interchangeable, encryption and decryption use the exact same operation, and any two letters of a trigraph uniquely yield the third. Operators memorized landmark trigrams such as `AAZ` ($0+0+25=25$), `BAY` ($1+0+24=25$), and `FGO` ($5+6+14=25$) for rapid mental verification.\n\n" +
      "3. **Information-Theoretic Security Conditions**: The DIANA trigraph card is completely public; perfect secrecy holds if and only if the pad $K$ is truly random, at least as long as the message, and never reused. Reusing any pad segment permits immediate depth analysis via $C_1 - C_2 \\equiv P_2 - P_1 \\pmod{26}$.",
    usage:
      "Enter the A–Z one-time pad string in `key` (spaces ignored) and the message in the input box. The default `strict` key mode enforces true OTP length (raising an error if `key` is shorter than the message); `repeat` is available only for educational/CTF demonstrations. Encrypt formats output in classic 5-letter military Morse groups by default, and decode recovers continuous plaintext.",
    examples: [
      {
        in: "MEET AT DAWN",
        param: "key=VAXPM IPIXU, keyMode=strict, grouping=group5",
        out: "SVYRN YHRGS",
        desc: "Classic DIANA encryption: M(12)+V(21)→S(18), E(4)+A(0)→V(21), grouped in 5-letter blocks",
      },
      {
        in: "SVYRN YHRGS",
        param: "key=VAXPM IPIXU, keyMode=strict (decrypt)",
        out: "MEETATDAWN",
        desc: "Identical reciprocal transform restores the exact original message",
      },
      {
        in: "ABF",
        param: "key=AAG, keyMode=strict, grouping=none",
        out: "ZYO",
        desc: "Canonical DIANA trigraph verification: AAZ, BAY, and FGO all sum to 25 (mod 26)",
      },
    ],
    formulas: [
      {
        tex: "C = (25 - P - K) \\bmod 26,\\quad P = (25 - C - K) \\bmod 26",
        caption: "DIANA doubly reciprocal trigraph relation (A=0..Z=25, equivalently P + K + C ≡ 25 mod 26)",
      },
    ],
    tips: [
      "Unlike Beaufort ($C = (K - P) \\bmod 26$), which is reciprocal in $P$ and $C$ only, DIANA's $25 - P - K$ is completely symmetric across all three letters ($P$, $K$, $C$), reducing to Atbash when $K = A$.",
      "CTF clues referencing Vietnam-era Special Forces, MACV-SOG, trigraph tables, or trigrams like `AAZ` / `FGO` / `BAY` point directly to DIANA.",
      "Never reuse an OTP key in real communications; the `repeat` option exists solely for analyzing classical misuse or CTF variants.",
    ],
    aka: [
      "DIANA",
      "DIANA cipher",
      "DIANA cryptosystem",
      "DIANA OTP",
      "DIANA Trigraph",
      "Reciprocal OTP",
      "Special Forces Trigraph Cipher",
      "MACV-SOG Cipher",
      "Vietnam OTP Cipher",
      "Self-Reciprocal One-Time Pad",
      "DIANA 密码",
      "互逆三字母 OTP",
    ],
  },

  ciphersaber: {
    what: "CipherSaber-1 (1998) and CipherSaber-2 (2000), designed by Arnold Reinhold, are minimalist human-memorable RC4-based stream cipher protocols simple enough to code from memory in roughly a dozen lines.",
    principle:
      "CipherSaber wraps raw RC4 in a minimal, self-contained randomized message framing designed for independent from-memory implementation:\n\n" +
      "1. **10-Byte Prepended Random IV**: Every encryption generates a fresh 10-byte initialization vector $\\text{IV}$, concatenates it after the user key to form $K' = K \\Vert \\text{IV}$, and prepends those 10 raw IV bytes directly to the ciphertext. Decryption reads the first 10 bytes as the IV and decrypts the remaining payload.\n\n" +
      "2. **Repeated RC4 KSA (CS1 vs CS2)**: Initialize $S[i] = i$ ($i = 0..255$) and $j = 0$, then run the RC4 Key-Scheduling Algorithm loop $N$ consecutive times (keeping $j$ across rounds):\n" +
      "$$j \\leftarrow (j + S[i] + K'[i \\bmod |K'|]) \\bmod 256,\\quad \\operatorname{swap}(S[i], S[j])$$\n" +
      "CipherSaber-1 uses $N = 1$ (with a 246-byte user key limit so $|K'| \\le 256$). After Fluhrer-Mantin-Shamir and related analyses exposed early-state biases in single-pass RC4 KSA, CipherSaber-2 introduced $N$-round KSA mixing (recommending $N = 20$ or higher).\n\n" +
      "3. **PRGA Stream XOR**: Standard RC4 PRGA generates keystream bytes XORed with the plaintext ($C_k = P_k \\oplus Z_k$), supporting both UTF-8 text and arbitrary binary payloads losslessly.",
    usage:
      "Choose `version`: `cs2` (recommended default $N=20$), `cs1` ($N=1$), or `custom` (arbitrary $N$, e.g. $N=10$ for `cstest2.cs2`). Supply the passphrase `key` and ciphertext encoding (`hex`, `base64`, or `latin1`). Leave `ivHex` empty on encrypt to draw a fresh 10-byte CSPRNG IV automatically, or enter 20 hex characters to reproduce official test vectors. Decode reads the 10-byte IV directly from the ciphertext header.",
    examples: [
      {
        in: "This is a test of CipherSaber.",
        param: "version=cs1, key=asdfg, ivHex=6f6d0babf3aa67190315, outFormat=hex",
        out: "6f6d0babf3aa6719031530edb677ca74e0089dd0e7b8854356bb1448e37cdbefe7f3a84f4f5fb3fd",
        desc: "Arnold Reinhold official CipherSaber-1 test vector (cstest1.cs1, N=1)",
      },
      {
        in: "This is a test of CipherSaber-2.",
        param: "version=custom, rounds=10, key=asdfg, ivHex=ba9ab4cffb7700e618e3, outFormat=hex",
        out: "ba9ab4cffb7700e618e382e8fcc5ab9813b1abc436ba7d5cdea1a31fb72fb5763c44cfc2ac77afee19ad",
        desc: "Arnold Reinhold official CipherSaber-2 test vector (cstest2.cs2, N=10)",
      },
      {
        in: "Al Dakota guts",
        param: "version=cs2, key=Al, outFormat=latin1 (decrypt, N=20)",
        out: "held",
        desc: "Adam Back memorable CipherSaber-2 vector (N=20; leading 10 bytes 'Al Dakota ' form the IV)",
      },
    ],
    formulas: [
      {
        tex: "K' = K \\Vert \\text{IV}_{10},\\quad C = \\text{IV}_{10} \\Vert \\big(P \\oplus \\operatorname{PRGA}(\\operatorname{KSA}^{N}(K'))\\big)",
        caption: "CipherSaber-1 (N=1) and CipherSaber-2 (recommended N=20) framing and stream encryption",
      },
    ],
    tips: [
      "CipherSaber shares the low-tech, human-memorable ethos of pencil-and-paper ciphers—originally created during the 1990s crypto export debates so anyone could implement strong encryption from memory.",
      "CipherSaber provides no message authentication (no MAC/AEAD) and relies on RC4 (deprecated by RFC 7465); use it for historical study, forensics, and CTF tasks rather than modern production secrecy.",
      "When encountering `.cs1` or `.cs2` blobs or RC4-like ciphertexts exactly 10 bytes longer than expected plaintext, test CipherSaber-1 ($N=1$) and CipherSaber-2 ($N=20$ or $N=10$).",
    ],
    aka: [
      "CipherSaber",
      "CipherSaber-1",
      "CipherSaber-2",
      "CS1",
      "CS2",
      "Arnold Reinhold CipherSaber",
      "Minimalist RC4",
      "Memorable Stream Cipher",
      "cstest1.cs1",
      "cstest2.cs2",
      "Multi-Round KSA RC4",
      "CipherSaber 极简流密码",
      "密码军刀",
    ],
  },
};
