/*
 * edu-hajimi-cipher.en.js — English edu card shard for hajimiCipher.
 * Pure data shard: zero dependencies, no side effects. Schema follows eduContent.en.js.
 */
export default {
  hajimiCipher: {
    what:
      "Hajimi Cipher (哈基密文 / 哈基密语加密器) — unlike the UTF-16 ternary obfuscator hajimiCode (哈基米三进制), this is a genuine modern cryptographic cipher: v2 combines RFC 8439 ChaCha20-Poly1305 authenticated encryption (AEAD), automatic RFC 1950 zlib compression, a 256-character CJK single-byte alphabet, and X25519 + Ed25519 authenticated key exchange (哈基密钥), while maintaining backward compatibility with v1 seeded-Base64 哈吉米语.\n\n" +
      "**Clean-Room Implementation Notice: This Hajimi Cipher module is a 100% independent Apache-2.0 clean-room implementation written from scratch with zero copied GPL code; all cryptographic primitives and randomness come from this project's own core modules, matching only the public wire format for interoperability.**",
    principle:
      "**v2 End-to-End Authenticated Encryption (AEAD)**: Uses RFC 8439 ChaCha20-Poly1305 with a 256-bit (32-byte) symmetric key $K$ and a fresh 96-bit (12-byte) random nonce $N$ per message to encrypt optionally compressed plaintext $M^*$ while generating a 128-bit (16-byte) Poly1305 authentication tag. Compression uses RFC 1950 zlib: under the automatic strategy it is enabled only when the compressed stream is strictly shorter, setting the prefix to `哈基密密语` when compressed or `哈基密语` when uncompressed so the decoder detects inflation automatically. The binary packet `nonce(12B) || ciphertext || tag(16B)` is mapped one byte per character through a fixed 256-character high-frequency CJK alphabet ($2^8 = 256$ distinct glyphs) and interleaved with 7 decorative phrases such as `哈基米`, `库路曼波`, and `南北绿豆`. Because the prefix glyphs and all 7 decorative phrases are strictly disjoint from the 256-byte alphabet, decoding simply strips whitespace, prefixes, and decorations to recover the exact byte stream losslessly.\n\n" +
      "**v2 Authenticated Key Exchange (哈基密钥)**: Establishes a 32-byte (256-bit) shared symmetric key over an untrusted channel via Curve25519 X25519 (RFC 7748 ECDH) without pre-sharing a password. To prevent man-in-the-middle substitution of ephemeral public keys, each party also holds an Ed25519 (RFC 8032) identity keypair and signs its own X25519 public key with a detached signature $\\sigma$. The public triple `[dhPubHex, dhSigHex, edPubHex]` is JSON-serialized, compressed with RFC 1950 zlib, mapped through the 256-character CJK alphabet, and prefixed with `哈基密钥`; the peer verifies the Ed25519 signature first and only then performs the X25519 scalar multiplication to derive the identical 32-byte shared secret.\n\n" +
      "**v1 Seeded-Base64 Compatibility (哈吉米语)**: Supports legacy v1 text by initializing a linear congruential generator (LCG) state from the seed (defaulting to `哈基米` when blank) via a polynomial hash, then stepping modulus $m = 233280$ with $h_{t+1} = (9301\\, h_t + 49297) \\bmod 233280$ to drive a Fisher-Yates shuffle of a 64-character Hajimi alphabet. UTF-8 bytes are encoded with that shuffled custom Base64 alphabet (padded with `哩`), and when decoration is enabled, sliced into 4–7 character chunks wrapped on both sides with 9 decorative phrases and terminated by Chinese punctuation `，；？。`. Decoding automatically handles both decorated phrases and raw Base64 streams, preserving the classic single-character special case `哈` decoding to `哈气！`.\n\n" +
      "**Fundamental Difference from Ternary Hajimi Code**: `hajimiCode` (哈基米三进制) merely represents each UTF-16 code unit in base 3 over the three characters `哈/基/米` with a simple cyclic shift — pure obfuscation with no authentication tag and no real cryptographic strength. By contrast, `hajimiCipher` v2 builds on standard ChaCha20-Poly1305 AEAD and X25519 + Ed25519 primitives, providing semantic security via random nonces and strict tamper resistance via Poly1305 verification.",
    usage:
      "`aead` mode (default, v2 authenticated encryption/decryption): Enter plaintext to encrypt and supply `key` as either a 64-hex-character (32-byte) raw key or a text passphrase. `keyFormat` controls key parsing (`auto` uses a 64-hex string directly and derives any other passphrase via SHA-256 to 32 bytes; `hex` strictly requires 64 hex chars; `passphrase` always derives via SHA-256). `compress` sets the RFC 1950 zlib strategy (`auto` compresses only if shorter, `on` forces zlib, `off` disables compression). To decrypt, paste ciphertext beginning with `哈基密语` or `哈基密密语` with the same `key`; the prefix determines decompression automatically and decorations/whitespace are ignored.\n\n" +
      "`codec` mode (v2 256-character CJK raw byte mapping): Performs no encryption or authentication; it applies optional zlib (`compress`) to UTF-8 text and maps bytes one-to-one against the 256-character CJK alphabet. `decorate` toggles between `on` (prefix + 7 decorative phrases) and `off` (pure 256-character payload stream).\n\n" +
      "`keyExchange` mode (v2 X25519 + Ed25519 authenticated key exchange): Encode generates a signed identity bundle; decode verifies a peer's bundle and derives the shared key. Complete Alice <-> Bob handshake workflow:\n" +
      "1. Alice runs Generate Key Pair in `keyExchange` mode (leave `key` blank for random keys, or supply a 64-hex private key to reproduce), keeps her X25519 / Ed25519 private keys local, and sends her public `哈基密钥...` bundle to Bob.\n" +
      "2. Bob likewise generates his keypair in `keyExchange` mode and sends his public `哈基密钥...` bundle back to Alice.\n" +
      "3. Each party switches to decode (verify): paste the peer's `哈基密钥...` (invite URLs with `invite=` and raw 3-element JSON triples are also accepted) and enter their own 64-hex X25519 private key in `key` (leave blank to verify signature only). The tool checks the peer's Ed25519 signature first and outputs the matching 64-hex (32-byte) shared secret.\n" +
      "4. Copy that 64-hex shared key into the `key` field of `aead` mode (`keyFormat` set to `auto` or `hex`) to encrypt and decrypt messages end to end.\n\n" +
      "`base64v1` mode (legacy v1 哈吉米语): Uses `key` as the LCG seed (default `哈基米`). Toggle `decorate` (`on` / `off`) when encoding to wrap or omit the 9 decorative phrase groups and Chinese punctuation; decoding accepts both decorated and bare streams automatically.",
    examples: [
      {
        in: "哈基密语哦吗吉利别存午校反校手及送丹总南北绿豆单队非子才几七非反仁其年大椰奶龙给了九止全道南北绿豆",
        param: "mode=aead, key=000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f, keyFormat=hex",
        out: "Hi",
        desc: "v2 AEAD decryption with a 64-hex raw key: the 哈基密语 prefix indicates uncompressed payload (12B random nonce + 2B ciphertext + 16B Poly1305 tag = 30 mapped CJK glyphs); re-encrypting yields different ciphertext each time due to fresh random nonces",
        run: {
          dir: "decode",
          params: {
            mode: "aead",
            key: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
            keyFormat: "hex",
          },
        },
      },
      {
        in: "哈基密密语阿西噶压户方匀方窗快胖南北绿豆九公弋下牙园手劝了床勿队阿西噶压劝队更存关很孔屯见又近厅全仆阿西噶压柜跟公好财同火大最太氏八也哈基米",
        param: "mode=aead, key=hajimi-demo-pass, keyFormat=passphrase",
        out: "hajimi_hajimi_hajimi_hajimi",
        desc: "v2 AEAD compressed decryption with a SHA-256-derived passphrase key: repetitive plaintext triggered RFC 1950 zlib auto-compression, switching the prefix to 哈基密密语 so decryption inflates automatically",
        run: {
          dir: "decode",
          params: {
            mode: "aead",
            key: "hajimi-demo-pass",
            keyFormat: "passphrase",
          },
        },
      },
      {
        in: "Hi",
        param: "mode=codec, compress=off, decorate=off",
        out: "冈月",
        desc: "256-character CJK single-byte mapping: `H` (0x48 = 72) maps to 冈 and `i` (0x69 = 105) maps to 月 — strictly 1 byte per glyph, lossless and reversible without a key",
        run: {
          dir: "encode",
          params: {
            mode: "codec",
            compress: "off",
            decorate: "off",
          },
        },
      },
      {
        in: "Hi",
        param: "mode=base64v1, decorate=off",
        out: "哒奶找哩",
        desc: "v1 哈吉米语 raw Base64 encoding: default seed 哈基米 drives the LCG Fisher-Yates shuffle of the 64-character alphabet, padded to a 4-char group with 哩",
        run: {
          dir: "encode",
          params: {
            mode: "base64v1",
            key: "",
            decorate: "off",
          },
        },
      },
      {
        in: "哈",
        param: "mode=base64v1",
        out: "哈气！",
        desc: "Classic v1 哈吉米语 decode special case: decoding the single character 哈 returns 哈气！",
        run: {
          dir: "decode",
          params: {
            mode: "base64v1",
            key: "",
          },
        },
      },
    ],
    formulas: [
      {
        tex: "P = \\mathrm{Nonce}_{12} \\parallel E_{\\mathrm{ChaCha20}}(K, N, M^*) \\parallel \\mathrm{Tag}_{16}",
        caption: "v2 AEAD packet layout: 12-byte random nonce + ChaCha20 ciphertext (M* is raw or zlib-compressed plaintext) + 16-byte Poly1305 authentication tag",
      },
      {
        tex: "K = \\mathrm{X25519}(a, B) = \\mathrm{X25519}(b, A), \\quad \\sigma = \\mathrm{Sign}_{\\mathrm{Ed25519}}(sk_{\\mathrm{id}}, A)",
        caption: "Authenticated key exchange: X25519 derives the 32-byte shared key K while Ed25519 signs the ephemeral public key A against tampering",
      },
      {
        tex: "h_{t+1} = (9301\\, h_t + 49297) \\bmod 233280",
        caption: "v1 LCG recurrence used to drive the Fisher-Yates shuffle of the 64-character Base64 alphabet",
      },
    ],
    tips: [
      "Fast recognition vs ternary hajimiCode: text starting with 哈基密语 (uncompressed AEAD), 哈基密密语 (zlib-compressed AEAD), or 哈基密钥 (X25519+Ed25519 public bundle) and mixing common CJK glyphs with phrases like 库路曼波 / 南北绿豆 belongs to hajimiCipher; a string built solely from the 3 characters 哈/基/米 whose length is a multiple of 3 is the keyless ternary obfuscator hajimiCode.",
      "Strict Poly1305 tamper rejection: v2 aead decryption verifies the 16-byte Poly1305 tag before releasing any plaintext. Altering or dropping even a single payload glyph — or supplying a wrong key — fails authentication immediately instead of emitting garbled bytes; if the key is right, check for truncated copies.",
      "Nonce uniqueness and disjoint alphabets: every v2 encryption draws a fresh 96-bit random nonce (space $2^{96}$), so encrypting the same plaintext twice yields completely different ciphertexts. Prefix characters and all 7 decorative phrases are strictly disjoint from the 256-byte CJK alphabet, so adding or removing decorations, whitespace, or line breaks never breaks decoding — only modifying payload glyphs does.",
      "Authenticate identity keys during handshake: Ed25519 signatures in keyExchange prevent silent tampering with the X25519 public key in transit, but to defeat an active MITM replacing the entire 哈基密钥 triple, verify your peer's edPubHex over a trusted out-of-band channel and never send private keys.",
      "Security boundary between v1 and v2: legacy base64v1 relies on a small LCG of modulus $233280$ to shuffle a 64-character table with no authentication tag, leaving seeded outputs vulnerable to seed brute-force and substitution analysis. Always prefer v2 aead with a high-entropy 64-hex key or keyExchange-derived secret for real confidentiality (passphrases use a single SHA-256 pass, so avoid weak passwords).",
    ],
    aka: [
      "哈基密文", "哈基密语", "哈基密密语", "哈基密钥",
      "哈基密语加密器", "哈基米真加密", "哈吉米语", "曼波加密",
      "哈基米 ChaCha20", "哈基米 X25519", "哈基米认证加密", "hajimiCipher",
      "Hajimi Cipher", "Hajimi AEAD", "Hajimi Whisper", "Hajimi Secret",
      "HaJimi ChaCha20-Poly1305", "HaJimi Base64 v1",
    ],
  },
};
