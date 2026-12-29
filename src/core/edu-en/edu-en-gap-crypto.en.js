/*
 * edu-en-gap-crypto.en.js — English educational cards covering base, hash,
 * block, stream, modern, and crypto operations (34 entries).
 * Pure data module: no imports, no side effects.
 */
export default {
  base16: {
    what: "Base16 (hexadecimal) represents each byte as two symbols from the 16-character alphabet `0-9` and `A-F` (RFC 4648 Section 8). It is the standard human-readable dump format for raw binary data.",
    principle:
      "Each 8-bit byte is split into its high 4-bit nibble ($b \\gg 4$) and low 4-bit nibble ($b \\mathbin{\\&} \\mathrm{0x0F}$). Every nibble maps to one base-16 digit, so $n$ bytes always expand to $2n$ hexadecimal characters.\n\n" +
      "Because two characters map to exactly one byte, valid hexadecimal streams have even symbol count once delimiters such as spaces, colons, `0x`, or `\\x` prefixes are stripped.",
    formulas: [
      {
        tex: "b = 16 \\cdot h_{\\mathrm{hi}} + h_{\\mathrm{lo}}, \\quad h_{\\mathrm{hi}}, h_{\\mathrm{lo}} \\in \\{0, 1, \\dots, 15\\}",
        caption: "Byte decomposition into high and low 4-bit hexadecimal nibbles",
      },
    ],
    usage:
      "Choose `encode` to convert UTF-8 text or raw bytes into hexadecimal, or `decode` to parse hexadecimal back into bytes and text. Control output formatting with `upper`, `space`, `encodeDelimiter`, `bytesPerLine`, and custom 16-char `dict`; control decoding separator handling with `delimiter` (default `Auto`, supporting spaces, colons, `0x`, `\\x`, percent, and line breaks).",
    examples: [
      {
        in: "48656c6c6f",
        param: "dir=decode, delimiter=Auto",
        out: "Hello",
        desc: "Decodes contiguous lowercase hexadecimal bytes into ASCII text",
        run: { dir: "decode", params: { delimiter: "Auto" }, match: "exact" },
      },
      {
        in: "Hello",
        param: "dir=encode, upper=true, space=false",
        out: "48656C6C6F",
        desc: "Encodes ASCII text into uppercase hexadecimal without separators",
        run: { dir: "encode", params: { upper: true, space: false }, match: "exact" },
      },
    ],
    tips: [
      "An even-length string restricted to `0-9` and `a-f`/`A-F` is almost always hexadecimal.",
      "Inspect leading magic bytes before assuming text: `504b` is ZIP/OOXML, `89504e47` is PNG, and `ffd8ff` is JPEG.",
      "Base16 is a pure representation encoding, not encryption; custom 16-symbol alphabets can be decoded via `dict`.",
    ],
    aka: [
      "Base16", "Base 16", "hexadecimal", "hex encoding", "hex decoding",
      "RFC 4648 Base16", "hex string", "hex to ascii", "ascii to hex",
      "byte hex dump", "nibble encoding", "radix 16",
    ],
  },

  base85b: {
    what: "Base85(b) implements the RFC 1924 / Python `base64.b85encode` variant of Base85 over arbitrary byte lengths using an 85-character printable alphabet without `<~ ~>` wrappers or `z` zero-compression.",
    principle:
      "Input bytes are grouped into 4-byte big-endian unsigned 32-bit integers $w \\in [0, 2^{32}-1]$ and expressed in base 85 as 5 characters because $85^5 = 4\\,437\\,053\\,125 > 2^{32}$.\n\n" +
      "When the final input block has $r \\in \\{1, 2, 3\\}$ bytes, it is right-padded with $4 - r$ zero bytes, encoded to 5 digits, and truncated by $4 - r$ characters (yielding 2, 3, or 4 tail symbols). Decoding pads an incomplete 5-character tail with `~` (digit 84), reconstructs the 32-bit integer, and discards the extra trailing bytes.",
    formulas: [
      {
        tex: "w = \\sum_{i=0}^{4} d_i \\cdot 85^{4-i}, \\quad 0 \\le d_i < 85, \\quad 85^5 > 2^{32}",
        caption: "Four-byte unsigned integer packed into five base-85 digits",
      },
    ],
    usage:
      "Use `decode` to recover UTF-8 text from RFC 1924 / Python `b85` strings (whitespace is ignored). Optionally supply a custom 85-character substitution alphabet in `dict` (leave blank for the standard RFC 1924 table `0-9A-Za-z!#$%&()*+-;<=>?@^_`{|}~`).",
    examples: [
      {
        in: "VqtS-I5h",
        param: "dir=decode (RFC 1924 default alphabet)",
        out: "base85",
        desc: "Decodes the Python `base64.b85encode(b'base85')` vector (6 bytes with a 3-char tail)",
        run: { dir: "decode", params: { dict: "" }, match: "exact" },
      },
      {
        in: "W^7?+dtx{>eE",
        param: "dir=decode (RFC 1924 default alphabet)",
        out: "flag{b85}",
        desc: "Decodes a 9-byte string with a 2-character tail group",
        run: { dir: "decode", params: { dict: "" }, match: "exact" },
      },
    ],
    tips: [
      "Unlike Adobe Ascii85, RFC 1924 / Python `b85` uses no `<~ ~>` delimiters and does not collapse all-zero blocks into `z`.",
      "Tail blocks of 2, 3, or 4 characters are normal for inputs whose byte length is not a multiple of 4.",
      "The alphabet contains shell metacharacters such as `!`, `$`, `&`, and backtick; quote strings carefully when copying to a terminal.",
    ],
    aka: [
      "Base85(b)", "base85b", "RFC 1924 Base85", "Python b85", "b85encode",
      "b85decode", "IPv6 Base85 alphabet", "arbitrary-length RFC 1924", "radix 85 b85",
      "Python base64 b85", "unwrapped Base85", "b85 decoder",
    ],
  },

  md5: {
    what: "MD5 (Message-Digest Algorithm 5, RFC 1321) is a classic 128-bit cryptographic hash function that maps arbitrary data to a 32-character hexadecimal digest.",
    principle:
      "MD5 follows the Merkle-Damgard iterative construction over 512-bit (64-byte) message blocks. After appending a `0x80` bit, zero padding, and the 64-bit little-endian message bit length, each block drives 64 rounds grouped into four 16-round passes with nonlinear bitwise functions $F, G, H, I$, sine-derived constants, and modular $2^{32}$ additions updating four 32-bit state words $(A, B, C, D)$.\n\n" +
      "Hashing is strictly one-way; recovering an unknown preimage requires dictionary or brute-force guessing rather than mathematical inversion. Collision attacks against MD5 have been practical since 2004, so it is no longer collision-resistant.",
    formulas: [
      {
        tex: "\\mathrm{MD5}: \\{0,1\\}^* \\to \\{0,1\\}^{128}",
        caption: "Arbitrary-length input compressed to a fixed 128-bit (32 hex) digest",
      },
    ],
    usage:
      "Enter text or load raw file bytes to compute the 32-character lowercase hexadecimal MD5 digest (one-way `run`, no parameters). To reverse weak passwords from a known MD5 digest in CTF challenges, use `hashDictCrack` or `rainbowQuery`.",
    examples: [
      {
        in: "admin",
        param: "no parameters",
        out: "21232f297a57a5a743894a0e4a801fc3",
        desc: "Standard 32-hex MD5 digest of `admin`",
        run: { dir: "run", params: {}, match: "exact" },
      },
      {
        in: "abc",
        param: "no parameters",
        out: "900150983cd24fb0d6963f7d28e17f72",
        desc: "RFC 1321 Section A.5 official test vector for `abc`",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "A 32-hex digest is most often MD5 (or NTLM in Windows contexts); 40 hex suggests SHA-1 and 64 hex suggests SHA-256.",
      "Do not use MD5 for digital signatures, TLS certificates, or collision-sensitive integrity checks; fast hashes are also unsuitable for password storage.",
      "Standard reference: IETF RFC 1321 (R. Rivest, 1992). MD6 is a separate SHA-3 candidate, not a drop-in MD5 upgrade.",
    ],
    aka: [
      "MD5", "Message Digest 5", "RFC 1321", "MD-5", "MD5 hash",
      "MD5 checksum", "MD5 digest", "128-bit hash", "32-hex hash",
      "Rivest MD5", "Merkle-Damgard MD5", "MD5 fingerprint",
    ],
  },

  hmac: {
    what: "HMAC (Hash-based Message Authentication Code, RFC 2104 / FIPS 198-1) combines a secret key with a cryptographic hash function to verify both data integrity and authenticity.",
    principle:
      "HMAC wraps the underlying hash $H$ in two nested passes using fixed outer and inner pad bytes (`opad` = `0x5c` repeated to block size $B$, `ipad` = `0x36` repeated to $B$). The secret key $K$ is normalized to $K'$ of length $B$ by hashing if $|K| > B$ or zero-padding on the right if $|K| < B$.\n\n" +
      "Because the outer hash compresses the inner digest, HMAC resists Merkle-Damgard length-extension attacks even when instantiated with SHA-1 or SHA-256. It is the signing mechanism behind JWT `HS256`/`HS384`/`HS512` and AWS/API request signatures.",
    formulas: [
      {
        tex: "\\mathrm{HMAC}_H(K, m) = H\\bigl((K' \\oplus \\mathrm{opad}) \\mathbin{\\|} H((K' \\oplus \\mathrm{ipad}) \\mathbin{\\|} m)\\bigr)",
        caption: "RFC 2104 nested keyed-hash construction with block-sized key K'",
      },
    ],
    usage:
      "Enter the message text (or raw bytes), set the shared secret in `key`, and choose the underlying hash in `algo` (`MD5`, `SHA-1`, `SHA-256`, `SHA-384`, or `SHA-512`). Output is lowercase hexadecimal.",
    examples: [
      {
        in: "hello",
        param: "key=secret, algo=SHA-256",
        out: "88aab3ede8d3adf94d26ab90d3bafd4a2083070c3bcce9c014ee04a443847c0b",
        desc: "HMAC-SHA256 authentication tag for `hello` under key `secret`",
        run: { dir: "run", params: { key: "secret", algo: "SHA-256" }, match: "exact" },
      },
      {
        in: "what do ya want for nothing?",
        param: "key=Jefe, algo=MD5",
        out: "750c783e6ab0b503eaa86e310a5db738",
        desc: "RFC 2202 Section 2 Test Case 2 official HMAC-MD5 vector",
        run: { dir: "run", params: { key: "Jefe", algo: "MD5" }, match: "exact" },
      },
    ],
    tips: [
      "HMAC is symmetric: any party holding `key` can both generate and verify tags, so it does not provide non-repudiation like digital signatures.",
      "In CTF JWT challenges signed with weak `HS256` secrets, pass the header.payload and signature to `hmacKeyBrute` or `jwtCrack`.",
      "Always compare authentication tags in constant time in server implementations to prevent timing side-channel leaks. References: RFC 2104, RFC 2202, FIPS 198-1.",
    ],
    aka: [
      "HMAC", "Hash-based MAC", "RFC 2104", "FIPS 198-1", "keyed hash",
      "HMAC-SHA256", "HMAC-SHA512", "HMAC-SHA1", "HMAC-MD5",
      "message authentication code", "RFC 2202", "symmetric MAC",
    ],
  },

  ntlm: {
    what: "NTLM (NT Hash) is the legacy Windows password digest defined as the MD4 hash of the UTF-16LE encoded password, frequently encountered in SAM dumps, Active Directory forensics, and Pass-the-Hash scenarios.",
    principle:
      "The input password string is first encoded into 16-bit little-endian code units (UTF-16LE, so ASCII `'a'` becomes bytes `61 00`). That byte sequence is hashed directly with unsalted MD4 to produce a 128-bit (32-hex) digest.\n\n" +
      "Because there is no salt and MD4 is extremely fast on GPUs, NTLM hashes are highly vulnerable to offline dictionary attacks, rainbow tables, and Pass-the-Hash lateral movement.",
    formulas: [
      {
        tex: "\\mathrm{NT\\text{-}Hash}(P) = \\mathrm{MD4}(\\mathrm{UTF16LE}(P))",
        caption: "Windows NT password hash definition (unsalted MD4 over UTF-16LE)",
      },
    ],
    usage:
      "Enter a plaintext password to compute its 32-character uppercase hexadecimal NT hash (one-way `run`, no parameters). To crack an unknown NT hash against wordlists, switch to `hashDictCrack`.",
    examples: [
      {
        in: "password",
        param: "no parameters",
        out: "8846F7EAEE8FB117AD06BDD830B7586C",
        desc: "Canonical Windows NT hash of `password`",
        run: { dir: "run", params: {}, match: "exact" },
      },
      {
        in: "",
        param: "no parameters (empty password)",
        out: "31D6CFE0D16AE931B73C59D7E0C089C0",
        desc: "Well-known empty-password NT hash (often seen on blank or disabled accounts)",
        run: { dir: "run", params: {}, match: "exact" },
      },
    ],
    tips: [
      "Both MD5 and NTLM produce 32 hexadecimal characters; if the challenge involves Windows, SAM, NTDS.dit, or SMB, test NTLM first.",
      "The empty-string NTLM hash `31D6CFE0D16AE931B73C59D7E0C089C0` is a classic forensic marker in Windows credential dumps.",
      "Distinguish raw NT hashes (static 32 hex) from Net-NTLMv1/v2 challenge-response captures found in PCAP files.",
    ],
    aka: [
      "NTLM", "NT Hash", "NTLM hash", "Windows password hash", "MD4 UTF-16LE",
      "SAM hash", "NTDS hash", "Pass-the-Hash digest", "MS-NLMP NT hash",
      "Windows NT digest", "NTLM calculator", "unsalted MD4 password hash",
    ],
  },

  md6: {
    what: "MD6 is Ronald Rivest's 2008 Merkle-tree cryptographic hash proposal for the NIST SHA-3 competition, offering configurable digest widths from 128 to 512 bits, optional keying, and tree-height control.",
    principle:
      "Instead of a purely sequential chain, MD6 organizes message chunks into a 4-to-1 Merkle hash tree up to height $L$ (falling back to sequential mode beyond level $L$), enabling parallel hashing across multi-core hardware.\n\n" +
      "Each compression call operates on an 89-word state of 64-bit words (15 constants $Q$, 8 key words $K$, 2 control words $U, V$, and 64 data words) over $r = 40 + \\lfloor d / 4 \\rfloor$ rounds by default ($r = 104$ for $d = 256$), producing a 16-word (1024-bit) chaining output truncated at the root to $d$ bits.",
    formulas: [
      {
        tex: "r_{\\mathrm{default}}(d) = 40 + \\lfloor d / 4 \\rfloor, \\quad d \\in \\{128, 160, \\dots, 512\\}",
        caption: "Default MD6 compression round count as a function of digest bit length d",
      },
    ],
    usage:
      "Enter text or hex input (controlled by `inputType`), choose digest width `bits` (`128` through `512`, default `256`), tree depth cap `levels` (default `64` for full tree mode, `0` for purely sequential mode), and optional `key` string (empty means unkeyed).",
    examples: [
      {
        in: "abc",
        param: "bits=256, levels=64, key='', inputType=text",
        out: "230637d4e6845cf0d092b558e87625f03881dd53a7439da34cf3b94ed0d8b2c5",
        desc: "Unkeyed MD6-256 digest of `abc`",
        run: { dir: "run", params: { bits: 256, levels: 64, key: "", inputType: "text" }, match: "exact" },
      },
      {
        in: "",
        param: "bits=256, levels=64, key='', inputType=text",
        out: "bca38b24a804aa37d821d31af00f5598230122c5bbfc4c4ad5ed40e4258f04ca",
        desc: "MD6-256 empty-message digest",
        run: { dir: "run", params: { bits: 256, levels: 64, key: "", inputType: "text" }, match: "exact" },
      },
    ],
    tips: [
      "MD6 was withdrawn from the NIST SHA-3 competition in 2009; it is neither standardized SHA-3 (Keccak) nor a backward-compatible MD5 replacement.",
      "Changing `levels` alters the tree topology for multi-block inputs and yields a completely different root hash.",
      "Reference: R. L. Rivest et al., The MD6 Hash Function: A Proposal to NIST for SHA-3 (2008).",
    ],
    aka: [
      "MD6", "MD6 hash", "MD6-256", "MD6-512", "MD6-128",
      "Rivest MD6", "Merkle tree hash", "NIST SHA-3 candidate MD6", "parallel tree hash",
      "Message Digest 6", "MD6 digest", "keyed MD6",
    ],
  },

  snefru: {
    what: "Snefru is Ralph Merkle's 1990 cryptographic hash function (Xerox PARC), historically significant as an early Davies-Meyer-style block-permutation hash and as a benchmark for differential cryptanalysis.",
    principle:
      "Snefru partitions the padded message into 384-bit (for 128-bit output) or 256-bit (for 256-bit output) chunks, concatenates each chunk with the current chaining value to form a 512-bit (16-word) state, and passes it through a reversible lookup-table permutation $E$ built from 8 large S-boxes over `rounds` passes (2, 4, or 8 passes; Snefru-2.5a defaults to 8 passes).\n\n" +
      "The chaining value is updated by XORing the top words of the permuted state with the previous state, followed by a final length block. Differential attacks by Biham and Shamir broke 2-pass and 4-pass Snefru early on, relegating it to historical study and CTF archaeology.",
    formulas: [
      {
        tex: "H_{i+1} = H_i \\oplus \\mathrm{trunc}_d\\bigl(E_r(H_i \\mathbin{\\|} M_i)\\bigr)",
        caption: "Snefru compression step XORing the previous chaining state with the r-pass permutation",
      },
    ],
    usage:
      "Enter text or hex (via `inputType`), pick digest width `size` (`256` default or `128`), and select pass count `rounds` (`8`, `4`, or `2`). Output is lowercase hexadecimal.",
    examples: [
      {
        in: "abc",
        param: "size=256, rounds=8, inputType=text",
        out: "7d033205647a2af3dc8339f6cb25643c33ebc622d32979c4b612b02c4903031b",
        desc: "Snefru-256 with 8 passes on `abc`",
        run: { dir: "run", params: { size: 256, rounds: "8", inputType: "text" }, match: "exact" },
      },
      {
        in: "abc",
        param: "size=128, rounds=4, inputType=text",
        out: "b6029a546373f33217be9515800c5e15",
        desc: "Snefru-128 with 4 passes on `abc`",
        run: { dir: "run", params: { size: 128, rounds: "4", inputType: "text" }, match: "exact" },
      },
    ],
    tips: [
      "Snefru-256 produces 64 hex characters like SHA-256, but differs completely on test vectors such as `abc`.",
      "Both `size` (128 vs 256) and `rounds` (2/4/8) change the digest; verify the target pass count (Snefru-2 vs Snefru-4 vs Snefru-8) when reproducing vectors.",
      "Historical note: Snefru is cryptographically broken and must never be used in production security.",
    ],
    aka: [
      "Snefru", "Snefru hash", "Snefru-2.5a", "Snefru-128", "Snefru-256",
      "Snefru-8", "Snefru-4", "Ralph Merkle hash", "Xerox hash function",
      "Merkle Snefru", "1990 cryptographic hash", "Snefru digest",
    ],
  },

  has160: {
    what: "HAS-160 is a 160-bit cryptographic hash function standardized by South Korea's KISA (TTAS.KO-12.0011/R2) for use with the KCDSA digital signature algorithm.",
    principle:
      "Modeled after the MD4/SHA-1 family, HAS-160 pads messages identically to SHA-1 (except using a 64-bit little-endian bit length) and processes 512-bit blocks across 80 steps divided into four 20-step rounds updating five 32-bit state registers $(A, B, C, D, E)$.\n\n" +
      "Unlike SHA-1's linear recurrence message schedule, HAS-160 derives four extra message words per 20-step round by XORing subsets of the 16 input words and indexes them through fixed per-round permutation tables with variable left rotations.",
    formulas: [
      {
        tex: "\\mathrm{HAS\\text{-}160}: \\{0,1\\}^* \\to \\{0,1\\}^{160}",
        caption: "Korean national 160-bit (40 hex) message digest standardized for KCDSA",
      },
    ],
    usage:
      "Provide input in UTF-8 text or hexadecimal (selected via `inputType`) to compute the 40-character lowercase hexadecimal digest.",
    examples: [
      {
        in: "abc",
        param: "inputType=text",
        out: "975e810488cf2a3d49838478124afce4b1c78804",
        desc: "Standard HAS-160 test vector for `abc`",
        run: { dir: "run", params: { inputType: "text" }, match: "exact" },
      },
      {
        in: "",
        param: "inputType=text (empty string)",
        out: "307964ef34151d37c8047adec7ab50f4ff89762d",
        desc: "Standard HAS-160 test vector for the empty message",
        run: { dir: "run", params: { inputType: "text" }, match: "exact" },
      },
    ],
    tips: [
      "Among 160-bit hashes (SHA-1, RIPEMD-160, SHA-0, HAS-160), suspect HAS-160 whenever Korean standards such as KISA, SEED, ARIA, or KCDSA appear.",
      "HAS-160 is not interoperable with SHA-1 despite sharing a 160-bit digest size and 80-step structure.",
      "Standard reference: TTAS.KO-12.0011/R2 (Telecommunications Technology Association, Korea).",
    ],
    aka: [
      "HAS-160", "HAS160", "HAS 160", "KISA hash", "KCDSA hash",
      "TTAS.KO-12.0011", "Korean hash standard", "160-bit Korean digest", "HAS-160 digest",
      "Korea Information Security Agency hash", "KCDSA digest", "HAS160 checksum",
    ],
  },

  gostHash: {
    what: "GOST R 34.11-94 (RFC 5831) is the legacy 1994 Russian national 256-bit hash standard built around the GOST 28147-89 block cipher with selectable S-box parameter sets.",
    principle:
      "Unlike standalone ARX hashes, GOST R 34.11-94 derives four 256-bit keys from the chaining state $H$ and 256-bit message block $M$, encrypts four 64-bit slices of $H$ in parallel using the GOST 28147-89 block cipher (32-round Feistel with configurable 4-bit S-boxes), and mixes the result with a 61-step LFSR-like $\\psi$ shuffling transformation.\n\n" +
      "Because GOST 28147-89 leaves S-boxes parameterized, the resulting hash depends completely on the chosen parameter set (`D-TEST`/`test` for RFC test vectors vs `D-A`/`cryptopro` for deployed Russian PKI systems).",
    formulas: [
      {
        tex: "H_{i+1} = \\psi^{61}\\Bigl(H_i \\oplus \\psi\\bigl(M_i \\oplus \\psi^{12}(S_i)\\bigr)\\Bigr)",
        caption: "GOST R 34.11-94 step function combining cipher output S_i with the psi shuffle",
      },
    ],
    usage:
      "Choose an S-box parameter set in `sbox` (default `D-TEST`, with `test`, `cryptopro`, `D-A`, `D-SC`, and `E-*` legacy tables available) and input encoding in `inputType` (`text` or `hex`). Outputs a 64-character lowercase hexadecimal digest.",
    examples: [
      {
        in: "",
        param: "sbox=D-TEST, inputType=text",
        out: "ce85b99cc46752fffee35cab9a7b0278abb4c2d2055cff685af4912c49490f8d",
        desc: "RFC 5831 / GOST R 34.11-94 empty-message digest under `D-TEST` S-box",
        run: { dir: "run", params: { sbox: "D-TEST", inputType: "text" }, match: "exact" },
      },
      {
        in: "abc",
        param: "sbox=cryptopro, inputType=text",
        out: "b285056dbf18d7392d7677369524dd14747459ed8143997e163b2986f92fd42c",
        desc: "GOST R 34.11-94 digest of `abc` under the CryptoPro parameter set",
        run: { dir: "run", params: { sbox: "cryptopro", inputType: "text" }, match: "exact" },
      },
    ],
    tips: [
      "If your GOST-94 digest does not match a reference vector, check `sbox` first: `D-TEST`/`test` and `cryptopro`/`D-A` yield completely different outputs.",
      "Do not confuse GOST R 34.11-94 with its 2012 successor Streebog (GOST R 34.11-2012), which is an unrelated design.",
      "Standard references: GOST R 34.11-94 and IETF RFC 5831.",
    ],
    aka: [
      "GOST R 34.11-94", "GOST 34.11-94", "GOST-94", "GOST94", "GOST Hash",
      "RFC 5831", "GOST 28147-89 hash", "CryptoPro GOST hash", "id-GostR3411-94-TestParamSet",
      "Russian 1994 hash", "legacy GOST digest", "GOST R 34.11",
    ],
  },

  argon2: {
    what: "Argon2 (RFC 9106) is the winner of the 2015 Password Hashing Competition: a memory-hard password hashing and key derivation function (KDF) supporting `argon2d`, `argon2i`, and hybrid `argon2id` modes plus PHC string verification.",
    principle:
      "Argon2 fills a large matrix of $m$ 1-KiB memory blocks organized across $p$ parallel lanes and iterates over the matrix $t$ times using the Blake2b-derived compression function $G$, forcing attackers on GPUs or ASICs to commit substantial RAM bandwidth per password guess.\n\n" +
      "Three variants trade off side-channel resistance against time-memory trade-off resistance: `argon2d` uses data-dependent indexing (maximum GPU resistance), `argon2i` uses data-independent indexing (side-channel safe), and `argon2id` (recommended default) runs data-independent addressing on the first half of the first pass and data-dependent addressing thereafter.",
    formulas: [
      {
        tex: "\\mathrm{Tag} = \\mathrm{Argon2}_{\\mathrm{type}}(P, S, t, m, p, L;\\, K, X)",
        caption: "Argon2 key derivation parameterized by time t, memory m (KiB), parallelism p, and tag length L",
      },
    ],
    usage:
      "Set `mode` to `derive` to hash a password or `compare` to verify a password against an existing PHC string in `encodedHash`. Select `type` (`argon2id`, `argon2i`, `argon2d`), `inputType` and `saltType` (`text` or `hex`), `salt`, cost parameters `t` (iterations), `m` (memory in KiB, capped at 64 MiB for browser safety), `p` (lanes), `tagLen` (bytes), `outputFormat` (`hex`, `encoded`, or `raw`), plus optional hex `secret` and associated data `ad`.",
    examples: [
      {
        in: "password",
        param: "mode=derive, type=argon2id, t=2, m=256, p=1, tagLen=32, salt=somesalt12345678, outputFormat=hex",
        out: "8110e1165eb0e1114ee37d5ff017573ba0084b8366b4108db44749954b8d9871",
        desc: "Cross-verified Argon2id raw hex digest matching reference implementations",
        run: {
          dir: "run",
          params: { mode: "derive", type: "argon2id", inputType: "text", salt: "somesalt12345678", saltType: "text", t: 2, m: 256, p: 1, tagLen: 32, outputFormat: "hex" },
          match: "exact",
        },
      },
      {
        in: "password",
        param: "mode=derive, type=argon2id, t=2, m=256, p=1, tagLen=32, salt=somesalt12345678, outputFormat=encoded",
        out: "$argon2id$v=19$m=256,t=2,p=1$c29tZXNhbHQxMjM0NTY3OA$gRDhFl6w4RFO431f8BdXO6AIS4NmtBCNtEdJlUuNmHE",
        desc: "PHC string format output encoding version 19 (`0x13`), cost parameters, base64 salt, and tag",
        run: {
          dir: "run",
          params: { mode: "derive", type: "argon2id", inputType: "text", salt: "somesalt12345678", saltType: "text", t: 2, m: 256, p: 1, tagLen: 32, outputFormat: "encoded" },
          match: "exact",
        },
      },
    ],
    tips: [
      "A PHC hash like `$argon2id$v=19$m=65536,t=2,p=1$<salt>$<hash>` carries its own variant, parameters, and unpadded Base64 salt; paste it into `encodedHash` with `mode=compare` to test candidate passwords.",
      "Version `v=19` (`0x13`) is the RFC 9106 standard version; `argon2d`, `argon2i`, and `argon2id` produce distinct digests for identical inputs.",
      "Always use a unique salt of at least 16 bytes in production; RFC 9106 recommends `argon2id` as the default password-hashing profile.",
    ],
    aka: [
      "Argon2", "Argon2id", "Argon2i", "Argon2d", "RFC 9106",
      "Password Hashing Competition", "PHC winner", "memory-hard KDF", "Argon2 KDF",
      "Argon2 password hash", "Argon2 PHC string", "Argon2 verify",
    ],
  },

  tiger: {
    what: "Tiger (and Tiger2) is a 192-bit cryptographic hash function designed by Ross Anderson and Eli Biham in 1996 for 64-bit architectures, widely used in Tiger Tree Hash (TTH) P2P file verification.",
    principle:
      "Tiger processes 512-bit blocks loaded as eight 64-bit little-endian words to update three 64-bit state registers $(a, b, c)$. Each block executes three passes (with multipliers 5, 7, and 9) of 8 rounds each, combining four 256-entry 64-bit S-boxes, XOR, modular $2^{64}$ addition/subtraction, and a key schedule between passes.\n\n" +
      "Original Tiger pads the message with byte `0x01` followed by zero bytes and the 64-bit little-endian bit length; Tiger2 changes only the padding marker byte from `0x01` to `0x80` to align with MD5 and SHA conventions.",
    formulas: [
      {
        tex: "\\mathrm{Tiger}: \\{0,1\\}^* \\to \\{0,1\\}^{192} \\quad (3 \\times 64\\text{-bit state words})",
        caption: "192-bit (48 hex) digest produced from three 64-bit registers",
      },
    ],
    usage:
      "Enter UTF-8 text or hexadecimal (via `inputType`) and pick `variant` (`tiger` for original `0x01` padding or `tiger2` for `0x80` padding) to obtain the 48-character lowercase hexadecimal digest.",
    examples: [
      {
        in: "",
        param: "variant=tiger, inputType=text",
        out: "3293ac630c13f0245f92bbb1766e16167a4e58492dde73f3",
        desc: "NESSIE official empty-message vector for original Tiger (`0x01` padding)",
        run: { dir: "run", params: { variant: "tiger", inputType: "text" }, match: "exact" },
      },
      {
        in: "",
        param: "variant=tiger2, inputType=text",
        out: "4441be75f6018773c206c22745374b924aa8313fef919f41",
        desc: "Official empty-message vector for Tiger2 (`0x80` padding)",
        run: { dir: "run", params: { variant: "tiger2", inputType: "text" }, match: "exact" },
      },
    ],
    tips: [
      "A 48-hex (192-bit) digest in a P2P, eMule, DC++, or Magnet-link challenge strongly points to Tiger or Tiger Tree Hash (TTH).",
      "Tiger and Tiger2 yield completely different hashes for every message due to the `0x01` vs `0x80` padding byte.",
      "Some legacy tools (such as older libgcrypt builds) printed each 64-bit word in reversed byte order; if a 48-hex vector mismatches, test 8-byte word reversal.",
    ],
    aka: [
      "Tiger", "Tiger hash", "Tiger/192", "Tiger-192", "Tiger192",
      "Tiger2", "Tiger Tree Hash", "TTH", "Anderson Biham hash",
      "192-bit hash", "48-hex digest", "ED2K Tiger hash",
    ],
  },

  kupyna: {
    what: "Kupyna (DSTU 7564:2014) is the Ukrainian national cryptographic hash standard supporting 256-, 384-, and 512-bit digests via an AES-like wide-pipe double-permutation construction.",
    principle:
      "Related to the SHA-3 finalist Grostl, Kupyna maintains an internal state twice as wide as its output: 512 bits (10 rounds) for Kupyna-256 and 1024 bits (14 rounds) for Kupyna-384/512. Each round applies two parallel permutations $P$ ($T^\\oplus$, XORing round constants) and $Q$ ($T^+$, adding round constants modulo $2^{64}$ per column), both using four S-boxes, ShiftBytes, and MDS MixColumns over $\\mathrm{GF}(2^8)$ defined by $x^8+x^4+x^3+x^2+1$.\n\n" +
      "Each message block compresses via $H' = P(H \\oplus M) \\oplus Q(M) \\oplus H$, and finalization outputs the truncated tail of $P(H) \\oplus H$, preventing classic Merkle-Damgard length-extension attacks.",
    formulas: [
      {
        tex: "H_{i+1} = P(H_i \\oplus M_i) \\oplus Q(M_i) \\oplus H_i, \\quad \\mathrm{Digest} = \\mathrm{trunc}_d\\bigl(P(H_t) \\oplus H_t\\bigr)",
        caption: "Kupyna wide-pipe compression function and final output transformation",
      },
    ],
    usage:
      "Select digest width `bits` (`256`, `384`, or `512`) and `inputType` (`text` or `hex`), then run to get 64, 96, or 128 lowercase hexadecimal characters.",
    examples: [
      {
        in: "",
        param: "bits=256, inputType=text",
        out: "cd5101d1ccdf0d1d1f4ada56e888cd724ca1a0838a3521e7131d4fb78d0f5eb6",
        desc: "DSTU 7564:2014 reference empty-string digest for Kupyna-256",
        run: { dir: "run", params: { bits: "256", inputType: "text" }, match: "exact" },
      },
      {
        in: "The quick brown fox jumps over the lazy dog",
        param: "bits=256, inputType=text",
        out: "996899f2d7422ceaf552475036b2dc120607eff538abf2b8dff471a98a4740c6",
        desc: "Kupyna-256 standard pangram test vector",
        run: { dir: "run", params: { bits: "256", inputType: "text" }, match: "exact" },
      },
    ],
    tips: [
      "Suspect Kupyna when encountering Ukrainian cryptographic references (`DSTU 7564:2014`, Kalyna cipher) alongside 64/96/128-hex digests.",
      "Kupyna-384 and Kupyna-512 share the 1024-bit state but initialize with different IVs (encoding the state size, not the output length), so the 384-bit digest equals the last 96 hex chars of Kupyna-512.",
      "Because of its wide-pipe final transformation $P(H) \\oplus H$, Kupyna is immune to standard length-extension attacks.",
    ],
    aka: [
      "Kupyna", "DSTU 7564", "DSTU 7564:2014", "Kupyna-256", "Kupyna-384",
      "Kupyna-512", "Ukrainian hash standard", "Kupyna hash", "Grostl-like hash",
      "Kalyna companion hash", "wide-pipe hash Kupyna", "DSTU hash",
    ],
  },

  kmac: {
    what: "KMAC (Keccak Message Authentication Code, NIST SP 800-185) is a native keyed MAC and PRF built directly on the cSHAKE128/cSHAKE256 sponge with built-in domain separation and arbitrary output length.",
    principle:
      "Unlike HMAC, which wraps Merkle-Damgard hashes in two nested passes to prevent length extension, Keccak's sponge construction is natively immune to length extension. KMAC encodes the function name `\"KMAC\"` and caller customization string $S$ via `cSHAKE`, absorbs `bytepad(encode_string(K), rate)` followed by the message $X$ and `right_encode(L)` (output bit length), and squeezes $L$ bits.\n\n" +
      "`KMAC128` runs over `cSHAKE128` (168-byte rate, 128-bit security) and `KMAC256` runs over `cSHAKE256` (136-byte rate, 256-bit security); changing the customization string $S$ cleanly domain-separates tags across protocols.",
    formulas: [
      {
        tex: "\\mathrm{KMAC}(K, X, L, S) = \\mathrm{cSHAKE}\\bigl(\\mathrm{bytepad}(\\mathrm{enc}(K), r) \\mathbin{\\|} X \\mathbin{\\|} \\mathrm{right\\_encode}(L),\\, L,\\, \\text{\"KMAC\"},\\, S\\bigr)",
        caption: "NIST SP 800-185 KMAC sponge invocation with explicit output-length encoding",
      },
    ],
    usage:
      "Select security strength `bits` (`128` or `256`), supply hexadecimal key `key`, optional UTF-8 domain string `customization`, desired output byte count `outLen` (default `32`), and input message (hex or UTF-8 text). Outputs a structured report containing the hexadecimal KMAC tag.",
    examples: [
      {
        in: "000102",
        param: "bits=128, key=404142434445464748494a4b4c4d4e4f, customization='My Tagged Application', outLen=32",
        out: "f227963f3cc6e696de257e5b42ca46a0c65f4073992eff24d24277e32f8b2f77",
        desc: "NIST SP 800-185 KMAC128 sample key with customization string and 32-byte tag",
        run: {
          dir: "run",
          params: { bits: "128", key: "404142434445464748494a4b4c4d4e4f", customization: "My Tagged Application", outLen: 32 },
          match: "contains",
        },
      },
      {
        in: "0001020304",
        param: "bits=256, key=4041...5e5f (32 B), customization='', outLen=64",
        out: "99b190fd2f7a730b20528dc1890fa4d8d361ffd738195b3e8801991808e2bffe7f7e60a159f2eebf7b21a05a6e6672c5bf7401b18b88f06857f709310a92bbf4",
        desc: "KMAC256 producing a 64-byte tag with empty customization string",
        run: {
          dir: "run",
          params: {
            bits: "256",
            key: "404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f",
            customization: "",
            outLen: 64,
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "The `128` and `256` designations specify security strength, not fixed output length; `outLen` is independently configurable.",
      "Every single character of `customization` alters domain separation; an exact match is mandatory when reproducing NIST or protocol vectors.",
      "Standard reference: NIST SP 800-185 Section 4 (SHA-3 Derived Functions).",
    ],
    aka: [
      "KMAC", "KMAC128", "KMAC256", "Keccak MAC", "NIST SP 800-185",
      "cSHAKE MAC", "SHA-3 MAC", "keyed Keccak", "domain-separated MAC",
      "Keccak PRF", "sponge MAC", "SP 800-185 KMAC",
    ],
  },

  cmacExt: {
    what: "Generic CMAC (OMAC1, NIST SP 800-38B / ISO/IEC 9797-1) computes block-cipher message authentication codes using selectable underlying ciphers: Camellia, SEED, Twofish, RC6 (128-bit blocks) or IDEA, Blowfish, CAST-128, Triple-DES (64-bit blocks).",
    principle:
      "CMAC turns any $b$-bit block cipher $E_K$ into a variable-length MAC by deriving two subkeys $(K_1, K_2)$ from $L = E_K(0^b)$ via left-shift doubling in $\\mathrm{GF}(2^b)$, XORing the irreducible constant $R_b = \\mathrm{0x87}$ for 128-bit blocks or $R_b = \\mathrm{0x1B}$ for 64-bit blocks when the MSB overflows.\n\n" +
      "Complete final blocks are XORed with $K_1$; incomplete or empty final blocks are padded with `10*` bits and XORed with $K_2$ before the final CBC-MAC encryption step, eliminating classic CBC-MAC length-extension vulnerabilities.",
    formulas: [
      {
        tex: "K_1 = (L \\ll 1) \\oplus (\\mathrm{msb}(L) \\cdot R_b), \\quad R_{128} = \\mathrm{0x87}, \\; R_{64} = \\mathrm{0x1B}",
        caption: "CMAC subkey doubling in GF(2^b) for 128-bit and 64-bit block ciphers",
      },
    ],
    usage:
      "Choose the underlying cipher in `alg` (`camellia`, `seed`, `twofish`, `rc6`, `idea`, `blowfish`, `cast5`, or `des3`), choose key encoding `keyEnc` (`hex`, `UTF8`, `Latin1`, or `Base64`), supply a cipher-valid `key`, and provide the message as hex or text. Outputs a structured report containing the 16-byte (128-bit cipher) or 8-byte (64-bit cipher) hexadecimal tag.",
    examples: [
      {
        in: "6bc1bee22e409f96e93d7e117393172a",
        param: "alg=camellia, keyEnc=hex, key=0123456789abcdeffedcba9876543210",
        out: "dac259b031262650346baa4c2dede130",
        desc: "128-bit CMAC-Camellia tag over a single 16-byte block",
        run: {
          dir: "run",
          params: { alg: "camellia", keyEnc: "hex", key: "0123456789abcdeffedcba9876543210" },
          match: "contains",
        },
      },
      {
        in: "6bc1bee22e409f96",
        param: "alg=des3, keyEnc=hex, key=0123456789abcdef23456789abcdef01456789abcdef0123",
        out: "200e2192f1277ea4",
        desc: "64-bit CMAC-3DES tag using `Rb=0x1B` subkey derivation",
        run: {
          dir: "run",
          params: { alg: "des3", keyEnc: "hex", key: "0123456789abcdef23456789abcdef01456789abcdef0123" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Always verify block size: 128-bit ciphers (`camellia`/`seed`/`twofish`/`rc6`) use $R_b = \\mathrm{0x87}$ and emit 16-byte tags, while 64-bit ciphers (`idea`/`blowfish`/`cast5`/`des3`) use $R_b = \\mathrm{0x1B}$ and emit 8-byte tags.",
      "CMAC authenticates integrity under a shared key; it does not encrypt plaintext or provide public-key non-repudiation.",
      "Standards: NIST SP 800-38B and ISO/IEC 9797-1 MAC Algorithm 5 (OMAC1).",
    ],
    aka: [
      "Generic CMAC", "CMAC extended", "OMAC1", "CMAC-Camellia", "CMAC-SEED",
      "CMAC-Twofish", "CMAC-RC6", "CMAC-3DES", "CMAC-Blowfish",
      "CMAC-IDEA", "CMAC-CAST5", "ISO/IEC 9797-1 CMAC",
    ],
  },

  asconHash: {
    what: "Ascon-Hash256 (NIST SP 800-232 Section 5.1) is the standardized 256-bit lightweight cryptographic hash function based on the 320-bit Ascon sponge permutation.",
    principle:
      "Ascon-Hash256 initializes its 320-bit state with the SP 800-232 standard IV (`0x0000080100cc0002`, little-endian word order), applies 12 rounds of the substitution-permutation $p^{12}$, absorbs message data in 64-bit (8-byte) rate blocks with `0x01` domain padding and $p^{12}$ between blocks, and squeezes four 64-bit blocks to emit a 256-bit digest.\n\n" +
      "Designed for constrained IoT and embedded hardware, it achieves 128-bit collision and 256-bit preimage resistance with a tiny 40-byte state footprint.",
    formulas: [
      {
        tex: "\\mathrm{Ascon\\text{-}Hash256}: \\{0,1\\}^* \\to \\{0,1\\}^{256}, \\quad r = 64\\text{ bit}, \\; c = 256\\text{ bit}",
        caption: "Ascon-Hash256 sponge parameters (320-bit state: 64-bit rate and 256-bit capacity)",
      },
    ],
    usage:
      "Enter text or load raw file bytes to compute the Ascon-Hash256 digest (one-way `run`, no parameters). Output includes both 64-character hexadecimal and Base64 representations.",
    examples: [
      {
        in: "The quick brown fox jumps over the lazy dog",
        param: "no parameters",
        out: "23414503bf4bde7ad0e85aec94c22ae2d7cd807996b537f9564fc2974053f139",
        desc: "NIST SP 800-232 Ascon-Hash256 pangram digest",
        run: { dir: "run", params: {}, match: "contains" },
      },
      {
        in: "",
        param: "no parameters (empty input)",
        out: "0b3be5850f2f6b98caf29f8fdea89b64a1fa70aa249b8f839bd53baa304d92b2",
        desc: "NIST SP 800-232 Ascon-Hash256 empty-message vector",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "NIST SP 800-232 Ascon-Hash256 uses little-endian byte order and updated IVs; its digests do NOT match pre-standard Ascon-Hash v1.2.",
      "Do not construct a MAC by hashing `key || message`; use `ascon` (Ascon-AEAD128) or `kmac` for keyed authentication.",
      "Standard reference: NIST SP 800-232 (Ascon-Based Lightweight Cryptography Standards, 2025).",
    ],
    aka: [
      "Ascon-Hash256", "Ascon-Hash", "Ascon hash", "NIST SP 800-232 hash", "NIST LWC hash",
      "lightweight hash", "Ascon sponge hash", "Ascon 256-bit digest", "SP 800-232 Section 5.1",
      "Ascon cryptographic hash", "320-bit sponge hash", "IoT lightweight digest",
    ],
  },

  kuznyechik: {
    what: "Kuznyechik (Grasshopper, GOST R 34.12-2015 / RFC 7801) is the Russian federal 128-bit block cipher with a 256-bit key and 10-round LSX substitution-permutation network, supporting GOST R 34.13-2015 modes.",
    principle:
      "Each of the 9 full encryption rounds applies key addition $X[K_i]$, a 256-byte nonlinear S-box $S$ ($\\pi'$), and a linear MDS diffusion layer $L = R^{16}$ built over $\\mathrm{GF}(2^8)$ with irreducible polynomial $x^8 + x^7 + x^6 + x + 1$, followed by a final whitening XOR $X[K_{10}]$.\n\n" +
      "Round keys $K_1, \\dots, K_{10}$ are derived from the 256-bit master key $(K_1, K_2)$ via an 8-step Feistel network per pair using 32 distinct round constants $C_j = L(\\mathrm{Vec}_{128}(j))$ for $j = 1, \\dots, 32$.",
    formulas: [
      {
        tex: "b = X[K_{10}] \\circ L \\circ S \\circ X[K_9] \\circ \\cdots \\circ L \\circ S \\circ X[K_1](a)",
        caption: "Kuznyechik 10-round SPN encryption (9 full LSX rounds plus final key XOR)",
      },
      {
        tex: "l(a_{15}, \\dots, a_0) = \\bigoplus_{i=0}^{15} c_i \\cdot a_i \\pmod{x^8 + x^7 + x^6 + x + 1}",
        caption: "Linear functional l iterated 16 times to form the MDS diffusion layer L",
      },
    ],
    usage:
      "Provide hex plaintext (`encode`) or hex ciphertext (`decode`), a 64-hex (256-bit) `key` (defaults to the RFC 7801 test key), mode `mode` (`ECB`, `CBC`, `CFB`, `OFB`, or `CTR`), optional `iv`, block `padding` (`none`, `pkcs7`, `zero`, `bit`, `iso10126`, `ansix923`), and `keyMeshing` (`NO` or `CP` per RFC 4357).",
    examples: [
      {
        in: "1122334455667700ffeeddccbbaa9988",
        param: "dir=encode, mode=ECB, padding=none, default RFC 7801 key",
        out: "7f679d90bebc24305a468d42b9d4edcd",
        desc: "Official GOST R 34.12-2015 Appendix A.1 / RFC 7801 Section 5.5 single-block test vector",
        run: { dir: "encode", params: { mode: "ECB", padding: "none" }, match: "exact" },
      },
      {
        in: "7f679d90bebc24305a468d42b9d4edcd",
        param: "dir=decode, mode=ECB, padding=none, default RFC 7801 key",
        out: "1122334455667700ffeeddccbbaa9988",
        desc: "Exact single-block decryption round trip of the RFC 7801 test vector",
        run: { dir: "decode", params: { mode: "ECB", padding: "none" }, match: "exact" },
      },
    ],
    tips: [
      "Distinguish Russia's two GOST R 34.12-2015 block ciphers by block size: Kuznyechik uses 128-bit blocks (32 hex), while Magma uses 64-bit blocks (16 hex).",
      "When implementing Kuznyechik by hand, advance the key-schedule constants continuously from $C_1$ through $C_{32}$ rather than repeating $C_1 \\dots C_8$.",
      "ECB mode leaks identical plaintext blocks; for real protocols use authenticated modes. References: GOST R 34.12-2015, GOST R 34.13-2015, RFC 7801.",
    ],
    aka: [
      "Kuznyechik", "Kuznechik", "Grasshopper cipher", "GOST R 34.12-2015", "GOST 34.12",
      "RFC 7801", "Russian 128-bit block cipher", "GOST SPN cipher", "LSX block cipher",
      "GOST R 34.13-2015", "Kuznyechik encrypt", "Kuznyechik decrypt",
    ],
  },

  noekeon: {
    what: "NOEKEON is a lightweight 128-bit block cipher with a 128-bit key designed by Daemen, Peeters, Van Assche, and Rijmen (NESSIE 2000 submission) using 16 bitsliced involution-friendly rounds.",
    principle:
      "NOEKEON operates on four 32-bit state words $(a_0, a_1, a_2, a_3)$ through 16 rounds plus an output transformation. Each round consists of a round-constant XOR, a linear diffusion step $\\theta$ that mixes the working key directly into the state, cyclic shifts $\\pi_1$, a 4-bit bitsliced nonlinear S-box layer $\\gamma$, and inverse shifts $\\pi_2$.\n\n" +
      "In direct-key mode, decryption reuses nearly the exact same round function with reversed round constants and $\\theta$ applied once to the key, making NOEKEON exceptionally compact in hardware.",
    formulas: [
      {
        tex: "\\mathrm{Round}(a, k, c) = \\pi_2 \\circ \\gamma \\circ \\pi_1 \\circ \\theta(k, a \\oplus c)",
        caption: "NOEKEON round composition (theta linear mixing, shift pi_1, 4-bit S-box gamma, shift pi_2)",
      },
    ],
    usage:
      "Select `mode` (`ECB` or `CBC`), provide a 16-byte (32-hex) `key`, and supply hexadecimal input whose byte length is a multiple of 16 (no automatic padding). For `CBC`, also fill the 16-byte hexadecimal `iv`.",
    examples: [
      {
        in: "00112233445566778899aabbccddeeff",
        param: "dir=encode, mode=ECB, key=2b7e151628aed2a6abf7158809cf4f3c",
        out: "55280d0df35fc6238346f28b29d73f60",
        desc: "Single-block NOEKEON-ECB encryption verified against Botan KAT vectors",
        run: { dir: "encode", params: { mode: "ECB", key: "2b7e151628aed2a6abf7158809cf4f3c" }, match: "exact" },
      },
      {
        in: "55280d0df35fc6238346f28b29d73f60",
        param: "dir=decode, mode=ECB, key=2b7e151628aed2a6abf7158809cf4f3c",
        out: "00112233445566778899aabbccddeeff",
        desc: "Decryption round trip recovering the exact 128-bit plaintext block",
        run: { dir: "decode", params: { mode: "ECB", key: "2b7e151628aed2a6abf7158809cf4f3c" }, match: "exact" },
      },
    ],
    tips: [
      "NOEKEON uses fixed 128-bit blocks and 128-bit keys without automatic padding; pad non-block-aligned plaintexts externally (e.g., PKCS#7).",
      "Direct-key NOEKEON has related-key vulnerabilities noted during NESSIE evaluation; indirect-key mode encrypts the key first, whereas standard Botan/NESSIE direct vectors use direct mode.",
      "Reference: J. Daemen et al., Nessie Proposal: NOEKEON (2000).",
    ],
    aka: [
      "NOEKEON", "Noekeon cipher", "NESSIE NOEKEON", "128-bit lightweight cipher", "Daemen NOEKEON",
      "bitsliced block cipher", "Noekeon ECB", "Noekeon CBC", "Noekeon encrypt",
      "Noekeon decrypt", "direct-key NOEKEON", "NESSIE 2000 cipher",
    ],
  },

  shacal2: {
    what: "SHACAL-2 is a NESSIE-selected 256-bit block cipher with variable keys up to 512 bits, constructed directly by repurposing the SHA-256 compression function as a reversible 64-round cipher.",
    principle:
      "Designed by Helena Handschuh and David Naccache, SHACAL-2 places the 256-bit plaintext block into the eight 32-bit state registers $(A, \\dots, H)$ of SHA-256 and loads the 128-to-512-bit secret key (zero-padded to 512 bits) into the SHA-256 message schedule $W_0 \\dots W_{63}$.\n\n" +
      "Because each SHA-256 round updates only $A$ and $E$ via modular $2^{32}$ additions while shifting the remaining registers, omitting the Davies-Meyer feed-forward makes all 64 rounds cleanly invertible in reverse order using modular subtraction.",
    formulas: [
      {
        tex: "\\text{Block size} = 256\\text{ bits (32 B)}, \\quad \\text{Key size} \\in [128, 512]\\text{ bits}, \\quad 64\\text{ rounds}",
        caption: "SHACAL-2 geometry derived from the SHA-256 compression core",
      },
    ],
    usage:
      "Choose `mode` (`ECB` or `CBC`), provide a 16-to-64-byte (32-to-128-hex) `key`, and supply hexadecimal input whose byte length is a multiple of 32 bytes (256-bit blocks, no automatic padding). In `CBC` mode, supply a 32-byte (64-hex) `iv`.",
    examples: [
      {
        in: "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff",
        param: "dir=encode, mode=ECB, key=000102...1e1f (256-bit key)",
        out: "59f0d37c7dbed6e9724fe20099e54b6dea5a753128547c4f0f9977b21c05fa26",
        desc: "256-bit single-block SHACAL-2 encryption verified against Botan KAT vectors",
        run: {
          dir: "encode",
          params: { mode: "ECB", key: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f" },
          match: "exact",
        },
      },
      {
        in: "59f0d37c7dbed6e9724fe20099e54b6dea5a753128547c4f0f9977b21c05fa26",
        param: "dir=decode, mode=ECB, key=000102...1e1f (256-bit key)",
        out: "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff",
        desc: "256-bit single-block decryption round trip",
        run: {
          dir: "decode",
          params: { mode: "ECB", key: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f" },
          match: "exact",
        },
      },
    ],
    tips: [
      "The 32-byte (256-bit) block size is SHACAL-2's signature; 16-byte inputs will fail block alignment checks.",
      "SHACAL-2 is a symmetric cipher, not a hash: although it shares round constants and $\\Sigma_0, \\Sigma_1, \\mathrm{Ch}, \\mathrm{Maj}$ with SHA-256, it omits feed-forward so encryption is invertible.",
      "Selected for the NESSIE portfolio in 2003 (H. Handschuh & D. Naccache).",
    ],
    aka: [
      "SHACAL-2", "SHACAL2", "NESSIE SHACAL-2", "256-bit block cipher", "SHA-256 block cipher",
      "Handschuh Naccache cipher", "SHACAL-2 ECB", "SHACAL-2 CBC", "SHACAL-2 encrypt",
      "SHACAL-2 decrypt", "512-bit key cipher", "NESSIE portfolio cipher",
    ],
  },

  cast6: {
    what: "CAST-256 (CAST6, RFC 2612) is a 128-bit block cipher supporting 128-, 192-, and 256-bit keys via a 12-quad-round (48-subround) generalized Feistel network submitted to the AES competition.",
    principle:
      "Designed by Carlisle Adams and Stafford Tavares as the 128-bit successor to 64-bit CAST-128 (CAST5), CAST-256 splits the block into four 32-bit words $(A, B, C, D)$ and runs 6 forward quad-rounds followed by 6 reverse quad-rounds.\n\n" +
      "Each subround applies one of three CAST round functions ($f_1, f_2, f_3$) combining modular addition, subtraction, XOR, variable 5-bit key-dependent rotation, and four bent-function-derived $8 \\times 32$ S-boxes. The key schedule reuses the same quad-round structure to produce masking keys $K_m$ and rotation keys $K_r$.",
    formulas: [
      {
        tex: "12\\text{ quad-rounds} = 6\\text{ forward } Q + 6\\text{ reverse } \\bar{Q} = 48\\text{ subrounds}",
        caption: "CAST-256 symmetric forward/reverse quad-round structure (RFC 2612)",
      },
    ],
    usage:
      "Select `mode` (`ECB` or `CBC`), provide an exact 16-, 24-, or 32-byte hexadecimal `key`, and supply hexadecimal input aligned to 16-byte blocks (no automatic padding). In `CBC` mode, supply a 16-byte hexadecimal `iv`.",
    examples: [
      {
        in: "00112233445566778899aabbccddeeff",
        param: "dir=encode, mode=ECB, key=2342bb9efa85742c0c8fcef38d0bf98b (128-bit RFC 2612 key)",
        out: "a2639d8b98644300a2db90266da27634",
        desc: "Single-block CAST-256 ECB encryption under the RFC 2612 128-bit key",
        run: { dir: "encode", params: { mode: "ECB", key: "2342bb9efa85742c0c8fcef38d0bf98b" }, match: "exact" },
      },
      {
        in: "a2639d8b98644300a2db90266da27634",
        param: "dir=decode, mode=ECB, key=2342bb9efa85742c0c8fcef38d0bf98b",
        out: "00112233445566778899aabbccddeeff",
        desc: "Exact CAST-256 ECB decryption round trip",
        run: { dir: "decode", params: { mode: "ECB", key: "2342bb9efa85742c0c8fcef38d0bf98b" }, match: "exact" },
      },
    ],
    tips: [
      "Do not confuse CAST-128 (`cast5`, 64-bit block) with CAST-256 (`cast6`, 128-bit block); the number refers to maximum key size in bits, not block size.",
      "Keys must be exactly 16, 24, or 32 bytes; short keys are not zero-padded silently.",
      "Standard reference: IETF RFC 2612 (The CAST-256 Encryption Algorithm, 1999).",
    ],
    aka: [
      "CAST-256", "CAST6", "CAST256", "RFC 2612", "CAST-256 block cipher",
      "AES candidate CAST6", "Adams Tavares cipher", "CAST6 ECB", "CAST6 CBC",
      "CAST-256 encrypt", "CAST-256 decrypt", "quad-round Feistel cipher",
    ],
  },

  aesCmac: {
    what: "AES-CMAC (RFC 4493 / NIST SP 800-38B) generates a 128-bit (16-byte) message authentication code using AES as the underlying block cipher, widely deployed in embedded, IoT, BLE, and payment protocols.",
    principle:
      "First compute $L = \\mathrm{AES}_K(0^{128})$ and derive two 128-bit subkeys $K_1, K_2$ by doubling $L$ in $\\mathrm{GF}(2^{128})$ modulo $x^{128} + x^7 + x^2 + x + 1$ (constant $R_b = \\mathrm{0x87}$).\n\n" +
      "Message blocks are chained with zero-IV CBC-MAC. If the message is non-empty and a multiple of 16 bytes, the final block is XORed with $K_1$; otherwise it is padded with `0x80` and zero bytes to 16 bytes and XORed with $K_2$ before the final AES encryption.",
    formulas: [
      {
        tex: "L = \\mathrm{AES}_K(0^{128}), \\quad K_1 = \\mathrm{dbl}(L), \\quad K_2 = \\mathrm{dbl}(K_1), \\quad R_b = \\mathrm{0x87}",
        caption: "AES-CMAC subkey derivation over GF(2^128) (RFC 4493 Section 2.3)",
      },
    ],
    usage:
      "Select `keyEnc` (`hex`, `UTF8`, `Latin1`, or `Base64`), supply a 16/24/32-byte AES `key` (defaults to the RFC 4493 test key `2b7e1516...4f3c`), and provide the message as hex or text. Outputs a structured report containing the 16-byte hexadecimal authentication tag.",
    examples: [
      {
        in: "6bc1bee22e409f96e93d7e117393172a",
        param: "keyEnc=hex, key=2b7e151628aed2a6abf7158809cf4f3c",
        out: "070a16b46b4d4144f79bdd9dd04a287c",
        desc: "RFC 4493 Section 4 Example 2 (16-byte complete block)",
        run: {
          dir: "run",
          params: { keyEnc: "hex", key: "2b7e151628aed2a6abf7158809cf4f3c" },
          match: "contains",
        },
      },
      {
        in: "",
        param: "keyEnc=hex, key=2b7e151628aed2a6abf7158809cf4f3c (empty message)",
        out: "bb1d6929e95937287fa37d129b756746",
        desc: "RFC 4493 Section 4 Example 1 (0-byte message padded with `0x80` and XORed with K2)",
        run: {
          dir: "run",
          params: { keyEnc: "hex", key: "2b7e151628aed2a6abf7158809cf4f3c" },
          match: "contains",
        },
      },
    ],
    tips: [
      "AES-CMAC always emits a 16-byte (32-hex) tag regardless of whether AES-128, AES-192, or AES-256 is used.",
      "CMAC fixes classic CBC-MAC's variable-length forgery flaw by separating complete and padded final blocks with $K_1$ and $K_2$.",
      "Standard references: IETF RFC 4493 and NIST SP 800-38B.",
    ],
    aka: [
      "AES-CMAC", "AES CMAC", "RFC 4493", "NIST SP 800-38B", "OMAC1 AES",
      "AES-128-CMAC", "CBC-MAC CMAC", "AES message authentication code", "CMAC tag",
      "BLE AES-CMAC", "AES MAC", "cipher-based MAC",
    ],
  },

  sm4Cmac: {
    what: "SM4-CMAC computes a 128-bit (16-byte) message authentication code by instantiating the CMAC (NIST SP 800-38B / ISO/IEC 9797-1) construction with the Chinese national block cipher SM4 (GB/T 32907-2016).",
    principle:
      "SM4-CMAC follows the exact 128-bit CMAC algorithm: compute $L = \\mathrm{SM4}_K(0^{128})$, derive subkeys $K_1, K_2$ via $\\mathrm{GF}(2^{128})$ doubling with constant $R_b = \\mathrm{0x87}$, chain message blocks in CBC mode, and mask the final block with $K_1$ (complete block) or `10*`-pad and mask with $K_2$ (incomplete or empty block).\n\n" +
      "Replacing AES with SM4's 32-round unbalanced Feistel network keeps all structural security properties of CMAC while meeting Chinese cryptographic compliance requirements.",
    formulas: [
      {
        tex: "L = \\mathrm{SM4}_K(0^{128}), \\quad T = \\mathrm{CMAC}_{\\mathrm{SM4}}(K, M) \\in \\{0,1\\}^{128}",
        caption: "SM4-CMAC 128-bit authentication tag construction",
      },
    ],
    usage:
      "Supply a 16-byte (32-hex) SM4 `key` (defaults to the GB/T 32907-2016 Appendix A test key `0123456789abcdeffedcba9876543210`) and enter the message in hex or UTF-8 text. Outputs a structured report containing the 16-byte hexadecimal MAC.",
    examples: [
      {
        in: "0123456789abcdeffedcba9876543210",
        param: "key=0123456789abcdeffedcba9876543210 (GB/T 32907 test key and block)",
        out: "492950917932f9852dd47d1ba1aeb534",
        desc: "SM4-CMAC tag computed over the standard 16-byte SM4 test block",
        run: {
          dir: "run",
          params: { key: "0123456789abcdeffedcba9876543210" },
          match: "contains",
        },
      },
      {
        in: "",
        param: "key=0123456789abcdeffedcba9876543210 (empty message)",
        out: "29e154322e5c7bd8ee6a25ba549b24bc",
        desc: "SM4-CMAC tag for an empty message (padded with `0x80` and XORed with K2)",
        run: {
          dir: "run",
          params: { key: "0123456789abcdeffedcba9876543210" },
          match: "contains",
        },
      },
    ],
    tips: [
      "SM4-CMAC and AES-CMAC share the exact same CMAC framing (`Rb = 0x87`), differing only in the underlying 128-bit block cipher.",
      "The default key `0123456789abcdeffedcba9876543210` is the canonical GB/T 32907 test key and is handy for verifying cross-implementation parity.",
      "Standards: GB/T 32907-2016 (SM4), NIST SP 800-38B, and ISO/IEC 9797-1.",
    ],
    aka: [
      "SM4-CMAC", "SM4 CMAC", "SM4 MAC", "OMAC1 SM4", "GB/T 32907 CMAC",
      "Chinese national CMAC", "GM SM4 MAC", "SM4 authentication tag", "ISO 9797-1 SM4",
      "SM4 CBC-MAC", "128-bit SM4 MAC", "SM4 integrity tag",
    ],
  },

  aesKeyWrap: {
    what: "AES Key Wrap (RFC 3394 / AES-KW) and AES Key Wrap with Padding (RFC 5649 / AES-KWP / NIST SP 800-38F) deterministically wrap and authenticate cryptographic key material under a Key Encryption Key (KEK).",
    principle:
      "RFC 3394 splits an $8n$-byte key payload ($n \\ge 2$) into 64-bit registers $R_1, \\dots, R_n$ alongside a 64-bit integrity register initialized to `AIV = 0xA6A6A6A6A6A6A6A6`. Over $6n$ steps ($t = 1 \\dots 6n$), each pair $(A, R_i)$ is encrypted with AES under the KEK, setting $A \\gets \\mathrm{MSB}_{64}(B) \\oplus t$ and $R_i \\gets \\mathrm{LSB}_{64}(B)$.\n\n" +
      "RFC 5649 generalizes this to arbitrary byte lengths ($1$ to $2^{32}$ bytes) by using `AIV = 0xA65959A6 || MLI` (32-bit big-endian message length) and right-padding with zero bytes to an 8-byte boundary (using a single AES-ECB block if the padded payload is 8 bytes). Unwrapping verifies the AIV, length bounds, and zero padding strictly.",
    formulas: [
      {
        tex: "B = \\mathrm{AES}_{\\mathrm{KEK}}(A \\mathbin{\\|} R_i), \\quad A \\gets \\mathrm{MSB}_{64}(B) \\oplus t, \\quad R_i \\gets \\mathrm{LSB}_{64}(B) \\quad (t = 1, \\dots, 6n)",
        caption: "RFC 3394 Section 2.2.1 six-pass AES key-wrapping loop",
      },
    ],
    usage:
      "Set `mode` (`wrap` or `unwrap`), `std` (`3394` for 8-byte-multiple key data or `5649` for arbitrary lengths), `kek` (16/24/32-byte KEK encoded per `keyEnc`), optional custom 8-byte `iv` (`ivEnc`), `inEnc`/`outEnc` (`Hex` or `Raw`), and `wireMode` (`report` for a full diagnostic report or `cc` for compact raw hex output).",
    examples: [
      {
        in: "00112233445566778899aabbccddeeff",
        param: "wireMode=cc, mode=wrap, std=3394, kek=000102030405060708090a0b0c0d0e0f",
        out: "1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5",
        desc: "RFC 3394 Section 4.1 official test vector (128-bit KEK wrapping 128-bit key data)",
        run: {
          dir: "run",
          params: { wireMode: "cc", mode: "wrap", std: "3394", kek: "000102030405060708090a0b0c0d0e0f" },
          match: "exact",
        },
      },
      {
        in: "c37b7e6492584340bed12207808941155068f738",
        param: "wireMode=cc, mode=wrap, std=5649, kek=5840df6e29b02af1ab493b705bf16ea1ae8338f4dcc176a8",
        out: "138bdeaa9b8fa7fc61f97742e72248ee5ae6ae5360d1ae6a5f54f373fa543b6a",
        desc: "RFC 5649 Section 6 official test vector (192-bit KEK wrapping 20-byte non-aligned key data)",
        run: {
          dir: "run",
          params: { wireMode: "cc", mode: "wrap", std: "5649", kek: "5840df6e29b02af1ab493b705bf16ea1ae8338f4dcc176a8" },
          match: "exact",
        },
      },
    ],
    tips: [
      "Wrapped ciphertext is always 8 bytes longer than plaintext in RFC 3394, and 8 to 15 bytes longer in RFC 5649.",
      "An integrity failure on `unwrap` proves either the KEK is wrong, the standard (`3394` vs `5649`) mismatches, or the wrapped ciphertext was tampered with.",
      "Common in PKCS#11, JWE (`A128KW`/`A256KW`), cloud KMS key import, and Android Keystore forensics. Standards: RFC 3394, RFC 5649, NIST SP 800-38F.",
    ],
    aka: [
      "AES Key Wrap", "AES-KW", "AES-KWP", "RFC 3394", "RFC 5649",
      "NIST SP 800-38F", "Key Wrap with Padding", "KEK wrap", "key wrapping",
      "AES unwrap", "JWE A128KW", "PKCS#11 key wrap",
    ],
  },

  rc4Drop: {
    what: "RC4-drop[n] and CipherSaber-2 are hardened legacy variants of the RC4 stream cipher: RC4-drop discards the biased initial keystream bytes, while CipherSaber-2 prepends a 10-byte IV and repeats KSA mixing.",
    principle:
      "Standard RC4 suffers from strong statistical biases in its opening keystream bytes. **RC4-drop[n]** runs the PRGA for $n$ steps (typically $n = 768$ per SANS or $n = 1536$ per RFC 4345) and discards those bytes before XORing the stream with plaintext.\n\n" +
      "**CipherSaber-2** instead appends a 10-byte nonce/IV directly onto the user key ($K' = K \\mathbin{\\|} \\mathrm{IV}$), repeats the Key-Scheduling Algorithm $r$ times ($r \\ge 20$ recommended; $r = 1$ yields CipherSaber-1), and prepends the 10-byte IV to the ciphertext.",
    formulas: [
      {
        tex: "Z = \\mathrm{PRGA}_{\\text{drop } n}\\bigl(\\mathrm{KSA}^{(r)}(K \\mathbin{\\|} \\mathrm{IV})\\bigr), \\quad C_i = P_i \\oplus Z_i",
        caption: "Hardened RC4 keystream generation with repeated KSA rounds r and drop offset n",
      },
    ],
    usage:
      "Select `mode` (`drop` or `cipherSaber2`), supply `key` (`keyEnc`), plaintext/ciphertext encoding (`inEnc`, `outEnc`), and either `drop` (discarded keystream bytes, default `768`) in `drop` mode or 10-byte `iv` (`ivEnc`) and `ksaRounds` (default `20`) in `cipherSaber2` mode. In `cipherSaber2` decode mode, the 10-byte IV is read automatically from the start of the ciphertext.",
    examples: [
      {
        in: "00000000000000000000000000000000",
        param: "dir=encode, mode=drop, key=0102030405 (hex), inEnc=hex, drop=768, outEnc=hex",
        out: "eb62638d4f0ba1fe9fca20e05bf8ff2b",
        desc: "RFC 6229 40-bit key test vector at keystream offset 768 (16 zero bytes reveal raw keystream)",
        run: {
          dir: "encode",
          params: { mode: "drop", key: "0102030405", keyEnc: "hex", inEnc: "hex", drop: 768, outEnc: "hex" },
          match: "exact",
        },
      },
      {
        in: "This is a test of CipherSaber-2.",
        param: "dir=encode, mode=cipherSaber2, key=asdfg, iv=ba9ab4cffb7700e618e3 (hex), ksaRounds=10, outEnc=hex",
        out: "ba9ab4cffb7700e618e382e8fcc5ab9813b1abc436ba7d5cdea1a31fb72fb5763c44cfc2ac77afee19ad",
        desc: "Official CipherSaber-2 reference vector (`cstest.cs2`, first 10 bytes are the prepended IV)",
        run: {
          dir: "encode",
          params: { mode: "cipherSaber2", key: "asdfg", keyEnc: "utf8", iv: "ba9ab4cffb7700e618e3", ivEnc: "hex", ksaRounds: 10, outEnc: "hex" },
          match: "exact",
        },
      },
    ],
    tips: [
      "A ciphertext prefixed with 10 seemingly random bytes in a retro crypto challenge often indicates CipherSaber-1 (`ksaRounds=1`) or CipherSaber-2 (`ksaRounds=20`).",
      "Encryption and decryption are identical XOR operations; in `cipherSaber2`, `encode` prepends the explicit 10-byte `iv` while `decode` strips it.",
      "RC4 and all its patched variants are deprecated for modern protocols (RFC 7465); use AES-GCM or ChaCha20-Poly1305 for new systems. Reference: RFC 6229.",
    ],
    aka: [
      "RC4-drop", "RC4-drop768", "RC4-drop1536", "RC4-drop[n]", "CipherSaber",
      "CipherSaber-2", "CipherSaber-1", "CS2 cipher", "RFC 6229",
      "RC4 bias mitigation", "RC4 keystream offset", "ARC4-drop",
    ],
  },

  xsalsa20: {
    what: "XSalsa20 is Daniel J. Bernstein's extended-nonce variant of Salsa20 that expands the nonce from 8 bytes (64 bits) to 24 bytes (192 bits) via HSalsa20 subkey derivation, making random nonces safe at scale.",
    principle:
      "XSalsa20 runs in two stages:\n\n" +
      "1. **HSalsa20 Subkey Derivation**: Loads the 32-byte key, the first 16 bytes of the 24-byte nonce, and the constant `\"expand 32-byte k\"` into a 16-word state, executes 20 rounds (or 12/8 rounds if configured), omits the Salsa20 feed-forward addition, and extracts words 0, 5, 10, 15, 6, 7, 8, and 9 as a 32-byte subkey $k'$.\n" +
      "2. **Salsa20 Stream Encryption**: Encrypts or decrypts by XORing the message with the standard Salsa20 keystream generated from subkey $k'$, the remaining 8 nonce bytes, and a 64-bit block counter.\n\n" +
      "Omitting feed-forward in HSalsa20 is essential; adding the initial state back would break interoperability with NaCl and libsodium.",
    formulas: [
      {
        tex: "k' = \\mathrm{HSalsa20}_{k}\\bigl(\\mathrm{nonce}[0..15]\\bigr), \\quad C_i = P_i \\oplus \\mathrm{Salsa20}_{k'}\\bigl(\\mathrm{nonce}[16..23],\\, \\mathrm{ctr}\\bigr)_i",
        caption: "Two-step XSalsa20 construction: HSalsa20 subkey derivation followed by Salsa20 keystream XOR",
      },
    ],
    usage:
      "Provide a strict 32-byte `key` (`keyEnc`), a 24-byte `nonce` (`nonceEnc`, `nonceType`), input/output encodings (`inEnc`, `outEnc`), starting 64-bit block `counter` (default `0`), and `rounds` (`20` default, or `12`/`8`). `encode` and `decode` are involutive XOR operations.",
    examples: [
      {
        in: "0000000000000000000000000000000000000000000000000000000000000000",
        param: "dir=encode, key=1b27...8389 (hex), nonce=6969...0b37 (hex), inEnc=hex, counter=0, rounds=20, outEnc=hex",
        out: "eea6a7251c1e72916d11c2cb214d3c252539121d8e234e652d651fa4c8cff880",
        desc: "Official libsodium `stream3` test vector (first 32 keystream bytes via zero-block encryption)",
        run: {
          dir: "encode",
          params: {
            key: "1b27556473e985d462cd51197a9a46c76009549eac6474f206c4ee0844f68389",
            keyEnc: "hex",
            nonce: "69696ee955b62b73cd62bda875fc73d68219e0036b7a0b37",
            nonceEnc: "hex",
            inEnc: "hex",
            counter: 0,
            rounds: "20",
            outEnc: "hex",
          },
          match: "exact",
        },
      },
      {
        in: "86c3cb49733e0ae20c7db1aa137d",
        param: "dir=decode, same 32-byte key and 24-byte nonce, outEnc=hex",
        out: "hello xsalsa20",
        desc: "Decrypts hexadecimal XSalsa20 ciphertext back into UTF-8 plaintext",
        run: {
          dir: "decode",
          params: {
            key: "1b27556473e985d462cd51197a9a46c76009549eac6474f206c4ee0844f68389",
            keyEnc: "hex",
            nonce: "69696ee955b62b73cd62bda875fc73d68219e0036b7a0b37",
            nonceEnc: "hex",
            inEnc: "utf8",
            counter: 0,
            rounds: "20",
            outEnc: "hex",
          },
          match: "exact",
        },
      },
    ],
    tips: [
      "A 32-byte key paired with a 24-byte nonce identifies XSalsa20 (or XChaCha20), whereas standard Salsa20 uses an 8-byte nonce.",
      "Never reuse a `(key, nonce)` pair under XSalsa20: XORing two ciphertexts cancels the keystream and exposes the XOR of plaintexts.",
      "XSalsa20 alone offers confidentiality without integrity; NaCl/libsodium `crypto_secretbox` pairs it with Poly1305 for AEAD.",
    ],
    aka: [
      "XSalsa20", "HSalsa20", "XSalsa20/20", "NaCl crypto_stream_xsalsa20", "libsodium XSalsa20",
      "192-bit nonce Salsa20", "24-byte nonce Salsa20", "Bernstein XSalsa20", "secretbox cipher",
      "extended nonce Salsa20", "XSalsa20 stream cipher", "XSalsa20 keystream",
    ],
  },

  jwtSign: {
    what: "JWT Sign constructs and signs a three-part RFC 7519 JSON Web Token (`header.payload.signature`) supporting HMAC (`HS256`/`HS384`/`HS512`), RSA (`RS256`/`RS384`/`RS512`), ECDSA (`ES256`/`ES384`/`ES512`), and unsigned `None` tokens.",
    principle:
      "A compact JWS-format JWT encodes the header JSON (`{\"alg\":...,\"typ\":\"JWT\"}`) and payload claims JSON using unpadded Base64url (RFC 4648 Section 5), joins them with `.`, and signs the exact ASCII signing input `base64url(header) + \".\" + base64url(payload)`.\n\n" +
      "`HS*` computes HMAC-SHA2, `RS*` applies RSASSA-PKCS1-v1_5, and `ES*` outputs fixed-width raw `r || s` ECDSA signatures (RFC 7515 / RFC 7518) with deterministic RFC 6979 nonces. The payload is only Base64url-encoded, never encrypted.",
    formulas: [
      {
        tex: "\\mathrm{JWT} = \\mathrm{b64u}(H) \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} \\mathrm{b64u}(P) \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} \\mathrm{b64u}\\bigl(\\mathrm{Sign}_K(\\mathrm{b64u}(H) \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} \\mathrm{b64u}(P))\\bigr)",
        caption: "RFC 7515/7519 compact JSON Web Token signing structure",
      },
    ],
    usage:
      "Enter a valid JSON payload in the main input, select `alg`, and supply the matching key parameter: `secret` for `HS256`/`HS384`/`HS512`; `rsaPem` or `(rsaN, rsaD)` for `RS256`/`RS384`/`RS512`; `ecPriv` for `ES256`/`ES384`/`ES512`; or leave keys empty for `None`. Optionally set header `kid`.",
    examples: [
      {
        in: '{"sub":"1234567890","name":"John Doe","admin":true,"iat":1516239022}',
        param: "alg=HS256, secret=secret",
        out: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.39jkN-bckg4fbZQEb0xHIxzYL9qI_g4c4WyzEYNHZok",
        desc: "Signs a classic `HS256` JWT payload with secret `secret`",
        run: {
          dir: "run",
          params: { alg: "HS256", secret: "secret" },
          match: "contains",
        },
      },
      {
        in: '{"sub":"guest","role":"admin","iat":1700000000}',
        param: "alg=None (unsigned token for testing alg=none handling)",
        out: "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJndWVzdCIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTcwMDAwMDAwMH0.",
        desc: "Issues an unsigned `alg=none` JWT with an empty third segment",
        run: {
          dir: "run",
          params: { alg: "None" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Modifying any claim in the payload (such as changing `admin` to `true`) invalidates the existing signature; you must re-sign with the server's key or exploit an algorithm confusion flaw.",
      "Classic CTF JWT attacks include `alg=none` bypasses, `RS256`-to-`HS256` public-key confusion, `kid` path traversal, and weak HMAC secret cracking (`jwtCrack`).",
      "Never store secrets in JWT claims unless wrapped in JWE; anyone can Base64url-decode the payload. Standards: RFC 7515, RFC 7518, RFC 7519.",
    ],
    aka: [
      "JWT Sign", "JWT generator", "JSON Web Token sign", "JWT encode", "JWS sign",
      "HS256 sign", "RS256 sign", "ES256 sign", "RFC 7519",
      "RFC 7515", "JWT token forge", "JWT signer",
    ],
  },

  jwtVerify: {
    what: "JWT Verify parses a compact three-part JSON Web Token, decodes its header and payload JSON, and cryptographically verifies the signature against the provided HMAC, RSA, or ECDSA key.",
    principle:
      "Verification splits the token into three Base64url segments, parses `header.alg`, reconstructs the exact ASCII signing input `header_b64u.payload_b64u`, and verifies the decoded signature bytes using the algorithm-specific check (constant-time HMAC comparison for `HS*`, PKCS#1 v1.5 verification for `RS*`, or JOSE `r || s` ECDSA verification for `ES*`).\n\n" +
      "Structural defects (wrong segment count, malformed Base64url, unsupported `alg`, bad signature length) and cryptographic mismatches are reported explicitly with expected vs actual values.",
    formulas: [
      {
        tex: "\\mathrm{Verify}_K\\bigl(\\mathrm{b64u}(H) \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} \\mathrm{b64u}(P),\\; \\sigma\\bigr) \\in \\{\\text{valid},\\, \\text{invalid}\\}",
        caption: "Signature check over the raw Base64url-encoded header and payload",
      },
    ],
    usage:
      "Paste the full compact JWT into the primary input and fill the key matching `header.alg`: `secret` for `HS*`, `rsaPem` or `(rsaN, rsaE)` for `RS*`, or uncompressed/PEM public key `ecPub` for `ES*`.",
    examples: [
      {
        in: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.39jkN-bckg4fbZQEb0xHIxzYL9qI_g4c4WyzEYNHZok",
        param: "secret=secret",
        out: "alg = HS256",
        desc: "Decodes and verifies a valid `HS256` JWT against the matching shared secret",
        run: {
          dir: "run",
          params: { secret: "secret" },
          match: "contains",
        },
      },
      {
        in: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.39jkN-bckg4fbZQEb0xHIxzYL9qI_g4c4WyzEYNHZok",
        param: "secret=wrong-secret",
        out: "e8d016da",
        desc: "Detects signature mismatch under a wrong secret and displays the recomputed HMAC",
        run: {
          dir: "run",
          params: { secret: "wrong-secret" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Always inspect decoded claims (`exp`, `nbf`, `iss`, `aud`, `role`) in addition to the signature; signature verification alone does not enforce application-level authorization logic.",
      "Never trust `header.alg` blindly in server code: pin the allowed verification algorithm to prevent `alg=none` and `RS256`-to-`HS256` confusion.",
      "If you do not know the HMAC secret in a CTF web challenge, try `jwtCrack` to brute-force common secrets.",
    ],
    aka: [
      "JWT Verify", "JWT decoder", "JWT validator", "JSON Web Token verify", "JWS verify",
      "verify JWT signature", "JWT inspector", "JWT checker", "HS256 verify",
      "RS256 verify", "ES256 verify", "RFC 7519 verify",
    ],
  },

  flaskSessionDecode: {
    what: "Flask Session Decode unpacks Flask `itsdangerous` session cookies (`payload.timestamp.signature`) into readable JSON and UTC issue timestamps, with optional HMAC signature verification.",
    principle:
      "Flask's default client-side cookie session uses `itsdangerous.URLSafeTimedSerializer`. The payload is compact JSON encoded in Base64url—optionally zlib-compressed, signaled by a leading `.` before the first segment—followed by a Base64url big-endian Unix timestamp and a Base64url HMAC signature.\n\n" +
      "Crucially, Flask session cookies are signed but NOT encrypted: anyone possessing the cookie can read all stored claims without knowing `SECRET_KEY`.",
    formulas: [
      {
        tex: "\\mathrm{Cookie} = [\\text{\".\"}] \\mathbin{\\|} \\mathrm{b64u}(\\mathrm{payload}) \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} \\mathrm{b64u}(\\mathrm{ts}) \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} \\mathrm{b64u}(\\mathrm{MAC})",
        caption: "Flask itsdangerous URLSafeTimedSerializer cookie wire layout",
      },
    ],
    usage:
      "Paste the full Flask session cookie into the primary input. Leave `secret` blank to decode claims and timestamp without verification, or supply `secret` along with `salt` (default `cookie-session`), `derivation` (`hmac`, `django-concat`, `concat`, `none`), and `digest` (`SHA1`, `SHA256`, `none`) to verify the signature.",
    examples: [
      {
        in: "eyJmbGFnIjoiZmxhZ3tmbDRza19kM20wfSIsInVzZXIiOiJhZG1pbiJ9.aLakAA.-eMcv6ln3KYX8efsyiC8XQlAH84",
        param: "secret=ctf-secret, salt=cookie-session, derivation=hmac, digest=SHA1",
        out: "2025-09-02T08:00:00.000Z",
        desc: "Decodes the JSON payload, restores timestamp 1756800000 UTC, and verifies the HMAC signature",
        run: {
          dir: "run",
          params: { secret: "ctf-secret", salt: "cookie-session", derivation: "hmac", digest: "SHA1" },
          match: "contains",
        },
      },
      {
        in: "eyJmbGFnIjoiZmxhZ3tmbDRza19kM20wfSIsInVzZXIiOiJhZG1pbiJ9.aLakAA.-eMcv6ln3KYX8efsyiC8XQlAH84",
        param: "secret='' (decode without key)",
        out: '"flag": "flag{fl4sk_d3m0}"',
        desc: "Reads the plaintext JSON claims without supplying `SECRET_KEY`",
        run: {
          dir: "run",
          params: { secret: "" },
          match: "contains",
        },
      },
    ],
    tips: [
      "A leading dot (`.eJw...`) means the payload segment was zlib-compressed before Base64url encoding; this tool decompresses it automatically.",
      "Always inspect Flask session cookies first in web CTFs—flags, usernames, and role flags are often visible in plaintext.",
      "Once you recover `SECRET_KEY` (via config leak, SSTI, or wordlist brute force), switch to `flaskSessionSign` to forge a modified session.",
    ],
    aka: [
      "Flask Session Decode", "Flask cookie decoder", "itsdangerous decode", "URLSafeTimedSerializer decode", "Flask session parser",
      "Flask session reader", "decode Flask cookie", "Python Flask session", "Werkzeug session decode",
      "Flask cookie inspector", "signed cookie decode", "Flask session JSON",
    ],
  },

  flaskSessionSign: {
    what: "Flask Session Sign constructs and signs a valid Flask `itsdangerous` session cookie from a JSON payload and `SECRET_KEY`, supporting v1/v2 serialization, zlib compression, and custom timestamps.",
    principle:
      "The payload JSON is serialized compactly (`v2` preserves key order like `itsdangerous` 2.x; `v1` sorts keys per legacy Flask TaggedJSON), optionally zlib-compressed (prepending `.`), and Base64url-encoded alongside a big-endian Unix epoch timestamp.\n\n" +
      "A signing key is derived from `secret` and `salt` (default `cookie-session`) using `derivation` (default `hmac` with `SHA1`), and the final segment is the Base64url HMAC over `payload_part + \".\" + ts_part`.",
    formulas: [
      {
        tex: "K_{\\mathrm{sig}} = \\mathrm{HMAC}_{\\mathrm{digest}}(\\mathrm{secret},\\, \\mathrm{salt}), \\quad \\sigma = \\mathrm{HMAC}_{\\mathrm{digest}}(K_{\\mathrm{sig}},\\, P \\mathbin{\\|} \\text{\".\"} \\mathbin{\\|} T)",
        caption: "Default Flask key derivation (`derivation=hmac`) and timed cookie signature",
      },
    ],
    usage:
      "Enter the payload JSON as primary input and provide `secret`. Tune `salt` (default `cookie-session`), `derivation` (`hmac`, `django-concat`, `concat`, `none`), `digest` (`SHA1`, `SHA256`, `none`), `fmt` (`v2` or `v1`), `compress` (`auto`, `never`, `always`), and optional Unix epoch seconds `ts` (blank uses current time).",
    examples: [
      {
        in: '{"flag":"flag{fl4sk_d3m0}","user":"admin"}',
        param: "secret=ctf-secret, ts=1756800000, salt=cookie-session, derivation=hmac, digest=SHA1, fmt=v2",
        out: "eyJmbGFnIjoiZmxhZ3tmbDRza19kM20wfSIsInVzZXIiOiJhZG1pbiJ9.aLakAA.-eMcv6ln3KYX8efsyiC8XQlAH84",
        desc: "Reproduces the exact signed Flask cookie matching `flaskSessionDecode` and `flaskSessionVerify`",
        run: {
          dir: "run",
          params: { secret: "ctf-secret", ts: "1756800000", salt: "cookie-session", derivation: "hmac", digest: "SHA1", fmt: "v2", compress: "auto" },
          match: "contains",
        },
      },
    ],
    tips: [
      "When forging admin cookies in older Flask (< 2.3) targets, switch `fmt` to `v1` if `v2` fails validation due to key-order or TaggedJSON differences.",
      "Leave `ts` blank when minting live cookies for servers enforcing `PERMANENT_SESSION_LIFETIME` / `max_age`; fix `ts` only for deterministic vector testing.",
      "Changing any of `salt`, `derivation`, or `digest` changes the derived signing key completely.",
    ],
    aka: [
      "Flask Session Sign", "Flask cookie forge", "Flask session generator", "itsdangerous sign", "forge Flask cookie",
      "Flask session cookie manager", "URLSafeTimedSerializer sign", "Python Flask cookie sign", "Flask admin session",
      "Flask session encoder", "create Flask cookie", "HMAC Flask session",
    ],
  },

  flaskSessionVerify: {
    what: "Flask Session Verify checks a Flask `itsdangerous` session cookie's HMAC signature in constant time and optionally enforces a `maxAge` expiration window against the embedded timestamp.",
    principle:
      "The verifier splits the cookie into its signed value (`payload.timestamp`) and signature segment, derives the signing key from `secret`, `salt`, `derivation`, and `digest`, recomputes the Base64url MAC, and performs a constant-time equality check against the supplied signature.\n\n" +
      "When `maxAge` (in seconds) is provided, it also compares the decoded Unix timestamp against the current clock to report whether the cookie is still fresh or expired.",
    formulas: [
      {
        tex: "\\mathrm{Valid} \\iff \\bigl(\\sigma_{\\mathrm{calc}} = \\sigma_{\\mathrm{cookie}}\\bigr) \\land \\bigl(\\mathrm{now} - \\mathrm{ts} \\le \\mathrm{maxAge}\\bigr)",
        caption: "Combined cryptographic authenticity and timed expiration validation",
      },
    ],
    usage:
      "Paste the complete Flask session cookie into the primary input, supply `secret`, adjust `salt`, `derivation`, and `digest` if the target overrides Flask defaults, and optionally set `maxAge` (seconds) to check expiry.",
    examples: [
      {
        in: "eyJmbGFnIjoiZmxhZ3tmbDRza19kM20wfSIsInVzZXIiOiJhZG1pbiJ9.aLakAA.-eMcv6ln3KYX8efsyiC8XQlAH84",
        param: "secret=ctf-secret, maxAge=''",
        out: "-eMcv6ln3KYX8efsyiC8XQlAH84",
        desc: "Confirms signature validity with matching expected and actual MAC values",
        run: {
          dir: "run",
          params: { secret: "ctf-secret", salt: "cookie-session", derivation: "hmac", digest: "SHA1", maxAge: "" },
          match: "contains",
        },
      },
      {
        in: "eyJmbGFnIjoiZmxhZ3tmbDRza19kM20wfSIsInVzZXIiOiJhZG1pbiJ9.aLakAA.-eMcv6ln3KYX8efsyiC8XQlAH84",
        param: "secret=ctf-secret, maxAge=3600",
        out: "maxAge=3600s",
        desc: "Validates signature while flagging expiration when the cookie age exceeds `maxAge`",
        run: {
          dir: "run",
          params: { secret: "ctf-secret", salt: "cookie-session", derivation: "hmac", digest: "SHA1", maxAge: "3600" },
          match: "contains",
        },
      },
    ],
    tips: [
      "If verification fails despite a known secret, double-check `salt`, `derivation`, and `digest` against the target Flask/itsdangerous configuration.",
      "Compare the reported expected vs actual signatures side by side to diagnose encoding or key mismatches quickly.",
      "Constant-time MAC comparison prevents timing side channels that would otherwise leak valid signature prefixes byte by byte.",
    ],
    aka: [
      "Flask Session Verify", "Flask cookie verify", "itsdangerous verify", "Flask signature check", "URLSafeTimedSerializer verify",
      "validate Flask cookie", "Flask session checker", "Flask maxAge check", "Flask HMAC verify",
      "Python session verify", "verify Flask token", "Flask cookie validator",
    ],
  },

  ascon: {
    what: "Ascon-AEAD128 (NIST SP 800-232) is the standardized lightweight authenticated encryption with associated data (AEAD) cipher, providing both confidentiality and 128-bit integrity protection in a single sponge pass.",
    principle:
      "Winner of the CAESAR competition (lightweight portfolio) and the NIST Lightweight Cryptography (LWC) project, Ascon-AEAD128 operates on a 320-bit state (five 64-bit little-endian words) initialized with the SP 800-232 IV (`0x00001000808c0001`), a 128-bit key, and a 128-bit nonce.\n\n" +
      "Initialization and finalization run 12 rounds ($p^{12}$), while associated data and plaintext/ciphertext are processed at a 128-bit rate using 8 rounds ($p^8$). Finalization re-mixes the key and emits a 16-byte authentication tag appended to the ciphertext; decryption verifies the tag before releasing plaintext.",
    formulas: [
      {
        tex: "(C, T) = \\mathrm{Ascon\\text{-}AEAD128}_{K, N}(A, P), \\quad |K| = |N| = |T| = 128\\text{ bits}",
        caption: "Ascon-AEAD128 authenticated encryption binding associated data A and plaintext P",
      },
    ],
    usage:
      "Select `mode` (`encrypt` or `decrypt`), supply 16-byte `key` (`keyEnc`) and 16-byte `nonce` (`nonceEnc`), optional associated data `aad` (`aadMode`: `text` or `hex`), `tagLen` (default `16`), and input/output encodings (`inEnc`, `outEnc`). Encryption outputs `ciphertext || tag` hex (plus a downloadable binary artifact); decryption expects `ciphertext || tag` and rejects any modified bit.",
    examples: [
      {
        in: "ascon",
        param: "mode=encrypt, key=000102...0e0f, nonce=101112...1e1f, aad=ascon",
        out: "8d47855a81814432bbec572fe1d419f561d6633385",
        desc: "Encrypts `ascon` with AAD `ascon`, producing 5 bytes of ciphertext plus a 16-byte tag (21 bytes total)",
        run: {
          dir: "run",
          params: {
            mode: "encrypt",
            keyEnc: "Hex",
            key: "000102030405060708090a0b0c0d0e0f",
            nonceEnc: "Hex",
            nonce: "101112131415161718191a1b1c1d1e1f",
            aadMode: "text",
            aad: "ascon",
            tagLen: 16,
          },
          match: "exact",
        },
      },
      {
        in: "8d47855a81814432bbec572fe1d419f561d6633385",
        param: "mode=decrypt, same key/nonce/aad",
        out: "ascon",
        desc: "Verifies the 16-byte tag and recovers the exact plaintext `ascon`",
        run: {
          dir: "run",
          params: {
            mode: "decrypt",
            keyEnc: "Hex",
            key: "000102030405060708090a0b0c0d0e0f",
            nonceEnc: "Hex",
            nonce: "101112131415161718191a1b1c1d1e1f",
            aadMode: "text",
            aad: "ascon",
            tagLen: 16,
          },
          match: "exact",
        },
      },
    ],
    tips: [
      "This implementation follows final NIST SP 800-232 (2025, IV `0x00001000808c0001`, little-endian), which is NOT wire-compatible with older Ascon-128 v1.2 vectors.",
      "Never reuse a `(key, nonce)` pair: nonce reuse breaks both confidentiality (keystream reuse) and tag authenticity.",
      "Changing even a single byte of `aad`, `nonce`, `key`, ciphertext, or tag causes decryption to abort cleanly.",
    ],
    aka: [
      "Ascon", "Ascon-AEAD128", "NIST SP 800-232", "NIST LWC", "Ascon AEAD",
      "lightweight AEAD", "CAESAR winner Ascon", "Ascon encrypt", "Ascon decrypt",
      "SP 800-232 AEAD128", "sponge AEAD", "IoT authenticated encryption",
    ],
  },

  rsaSmallE: {
    what: "RSA Small Exponent Attack recovers an unpadded plaintext integer $m$ by taking the exact integer $e$-th root of ciphertext $c$ (or $c + kn$) when the public exponent $e$ is tiny and $m^e$ barely wraps the modulus $n$.",
    principle:
      "In textbook RSA without OAEP/PKCS#1 padding, $c = m^e \\bmod n$. Whenever $m^e < n$, modular reduction never occurs, so $c = m^e$ holds over the integers and $m = \\sqrt[e]{c}$ is recovered instantly via binary-search integer root extraction without factoring $n$.\n\n" +
      "Even when $m^e$ exceeds $n$ by a small multiple $k$, testing whether $c + k \\cdot n$ is a perfect $e$-th power for $k = 0, 1, 2, \\dots$ recovers $m$ quickly.",
    formulas: [
      {
        tex: "m = \\sqrt[e]{c + k \\cdot n}, \\quad k = 0, 1, 2, \\dots",
        caption: "Exact integer e-th root recovery when $m^e < n$ ($k = 0$) or wraps slightly",
      },
    ],
    usage:
      "Enter the decimal ciphertext $c$ as primary input, set the small public exponent `e` (commonly `3`, `5`, or `7`), and optionally supply decimal modulus `n` to enable $c + kn$ wraparound search when $m^e > n$.",
    examples: [
      {
        in: "274625",
        param: "e=3, n='' (unwrapped cube)",
        out: "m = 65",
        desc: "Takes the exact cube root of $274625 = 65^3$ to recover `m = 65` (`'A'`)",
        run: { dir: "run", params: { e: "3", n: "" }, match: "contains" },
      },
      {
        in: "1000000",
        param: "e=3, n=''",
        out: "m = 100",
        desc: "Recovers `m = 100` from exact integer cube $100^3 = 1\\,000\\,000$",
        run: { dir: "run", params: { e: "3", n: "" }, match: "contains" },
      },
    ],
    tips: [
      "Seeing `e = 3` (or `e = 5`) with a short flag and no OAEP padding is the primary cue for small-exponent root extraction.",
      "If the same message is sent under $e$ distinct moduli, use Hastad's Broadcast Attack (CRT + $e$-th root) instead.",
      "In real deployments, randomized padding such as RSA-OAEP (RFC 8017) prevents $m^e < n$ completely.",
    ],
    aka: [
      "RSA small e", "low public exponent attack", "cube root attack", "small exponent RSA", "e=3 attack",
      "unpadded RSA root", "integer root RSA", "low exponent attack", "textbook RSA small e",
      "m^e < n attack", "RSA e-th root", "Hastad prerequisite attack",
    ],
  },

  rsaCommonModulus: {
    what: "RSA Common Modulus Attack recovers a plaintext integer $m$ directly from two ciphertexts encrypting the same message under the same modulus $n$ and two coprime public exponents $e_1, e_2$, without factoring $n$.",
    principle:
      "Given $c_1 \\equiv m^{e_1} \\pmod n$ and $c_2 \\equiv m^{e_2} \\pmod n$ with $\\gcd(e_1, e_2) = 1$, the extended Euclidean algorithm yields integers $(a, b)$ satisfying Bezout's identity $a e_1 + b e_2 = 1$.\n\n" +
      "Combining the ciphertexts modulo $n$ directly recovers $m \\equiv c_1^a c_2^b \\equiv m^{a e_1 + b e_2} = m \\pmod n$. Whichever exponent $a$ or $b$ is negative is handled via modular inversion of the corresponding ciphertext modulo $n$.",
    formulas: [
      {
        tex: "a e_1 + b e_2 = 1 \\implies m \\equiv c_1^a \\cdot c_2^b \\pmod n",
        caption: "Bezout identity combination recovering plaintext m without the private key",
      },
    ],
    usage:
      "Fill shared modulus `n`, coprime exponents `e1` and `e2`, and ciphertexts `c1` and `c2` (via the dedicated `c1`/`c2` fields or parameters). Both ciphertexts must encrypt the exact same integer $m$ under the same $n$.",
    examples: [
      {
        in: "",
        param: "n=3233, e1=17, e2=7, c1=2790, c2=1317",
        out: "m = 65",
        desc: "Applies Bezout coefficients $a = -2, b = 5$ ($-2\\cdot 17 + 5\\cdot 7 = 1$) to recover `m = 65`",
        run: {
          dir: "run",
          params: { n: "3233", e1: "17", e2: "7", c1: "2790", c2: "1317" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Whenever two RSA ciphertexts in a challenge share the exact same modulus `n` with different exponents `e1` and `e2`, test Common Modulus immediately.",
      "If $\\gcd(e_1, e_2) = g > 1$, the Bezout combination yields $m^g \\bmod n$, which may still fall to integer $g$-th root extraction if $m^g < n$.",
      "Never share an RSA modulus $n = pq$ across distinct key pairs: anyone knowing one $(e, d)$ pair can factor $n$ and break all other users. Reference: Handbook of Applied Cryptography Section 8.2.2(vi).",
    ],
    aka: [
      "RSA common modulus", "common modulus attack", "shared modulus RSA", "Bezout RSA attack", "extended Euclidean RSA",
      "same-n different-e attack", "dual ciphertext RSA", "coprime exponent attack", "Simmons common modulus",
      "HAC 8.2.2 common modulus", "RSA common n", "multi-exponent RSA recovery",
    ],
  },

  rsaWiener: {
    what: "Wiener's Attack recovers a dangerously small RSA private exponent $d$ in polynomial time using the continued-fraction expansion of $e/n$, factoring $n$ as a byproduct without general factoring.",
    principle:
      "Because $ed = 1 + k\\varphi(n)$ and $\\varphi(n) = n - (p + q) + 1 \\approx n$, dividing by $d\\varphi(n)$ yields $|e/n - k/d| < 1/(2d^2)$ whenever $d < \\frac{1}{3} n^{1/4}$.\n\n" +
      "By Legendre's theorem on continued fractions, $k/d$ must appear among the convergents of $e/n$. For each convergent $k_i / d_i$, the candidate $\\varphi(n) = (e d_i - 1)/k_i$ produces a quadratic equation $x^2 - (n - \\varphi(n) + 1)x + n = 0$ whose integer roots reveal $(p, q)$ immediately.",
    formulas: [
      {
        tex: "d < \\frac{1}{3}\\,n^{1/4} \\implies \\left|\\frac{e}{n} - \\frac{k}{d}\\right| < \\frac{1}{2d^2}",
        caption: "Wiener's bound guaranteeing k/d appears as a convergent of e/n",
      },
    ],
    usage:
      "Supply the large decimal public exponent `e` and decimal modulus `n` in the parameter fields (primary input is unused). The tool expands $e/n$, tests each convergent, and prints the recovered private exponent $d$, primes $p, q$, and $\\varphi(n)$.",
    examples: [
      {
        in: "",
        param: "e=60084029, n=100160063",
        out: "d = 5",
        desc: "Recovers small private exponent `d = 5` and factors `n = 10007 * 10009` via continued fractions",
        run: {
          dir: "run",
          params: { e: "60084029", n: "100160063" },
          match: "contains",
        },
      },
    ],
    tips: [
      "An unusually huge public exponent $e$ (nearly the same bit length as $n$) is the classic fingerprint of a small private exponent $d$ vulnerable to Wiener's attack.",
      "Beyond Wiener's $n^{0.25}$ threshold, Boneh-Durfee lattice attacks extend weak-d recovery up to $d < n^{0.292}$.",
      "Reference: M. J. Wiener, Cryptanalysis of Short RSA Secret Exponents, IEEE Trans. Information Theory (1990).",
    ],
    aka: [
      "Wiener's attack", "RSA Wiener attack", "continued fraction RSA attack", "small d attack", "low private exponent attack",
      "short secret exponent RSA", "convergents RSA", "Wiener 1990", "huge e RSA vulnerability",
      "RSA continued fraction", "recover RSA d", "small decryption exponent",
    ],
  },

  rsaFermat: {
    what: "Fermat's Factorization Attack rapidly factors an RSA modulus $n = pq$ whenever its two prime factors $p$ and $q$ are close to each other by expressing $n$ as a difference of squares.",
    principle:
      "Every odd composite $n = pq$ can be written as $n = a^2 - b^2 = (a - b)(a + b)$ where $a = (p + q)/2$ and $b = |p - q|/2$.\n\n" +
      "Starting from $a = \\lceil \\sqrt{n} \\rceil$, the algorithm increments $a$ and checks whether $a^2 - n$ is a perfect square $b^2$. The number of iterations scales roughly as $(p - q)^2 / (8 \\sqrt{n})$, so nearly equal primes (e.g., `next_prime(p)`) factor in just a handful of steps.",
    formulas: [
      {
        tex: "n = a^2 - b^2 = (a - b)(a + b), \\quad a = \\frac{p + q}{2}, \\; b = \\frac{|p - q|}{2}",
        caption: "Fermat difference-of-squares representation of an odd composite modulus",
      },
    ],
    usage:
      "Enter the decimal RSA modulus $n$ as primary input and set the iteration budget `maxIter` (default `100000`). When successful, outputs $p$, $q$, iteration count, and $|p - q|$.",
    examples: [
      {
        in: "100160063",
        param: "maxIter=100000",
        out: "p = 10007",
        desc: "Factors $n = 10007 \\times 10009$ (`|p - q| = 2`) on the very first iteration",
        run: { dir: "run", params: { maxIter: 100000 }, match: "contains" },
      },
      {
        in: "5959",
        param: "maxIter=1000",
        out: "p = 59",
        desc: "Factors $5959 = 59 \\times 101$ (`a = 80, b = 21`)",
        run: { dir: "run", params: { maxIter: 1000 }, match: "contains" },
      },
    ],
    tips: [
      "Suspect Fermat factorization whenever RSA keygen picks $q = \\mathrm{next\\_prime}(p)$ or shares high-order bits between $p$ and $q$.",
      "If $p$ and $q$ are close to a small ratio $k p \\approx q$, generalized Lehman/Fermat factoring on $k n$ applies.",
      "Proper RSA key generation draws $p$ and $q$ independently and checks $|p - q| > 2^{n_{\\text{bits}}/2 - 100}$ (FIPS 186-5).",
    ],
    aka: [
      "Fermat factorization", "RSA Fermat attack", "close primes RSA", "difference of squares factoring", "Fermat's method",
      "near-square RSA modulus", "adjacent prime attack", "next_prime RSA weakness", "Fermat factoring",
      "RSA close p q", "factor close primes", "Fermat prime split",
    ],
  },
};
