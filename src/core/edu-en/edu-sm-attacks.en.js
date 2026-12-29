const c1 = "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a011aa1c7617e415694b8339acabe65f78358eb279b2124fbe50cfcadb55037254ac673c75e0dc0c38bdd4e09ad3050579";
const c2 = "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0d33fdeff7a244f5476bd7305f1be365bbd73c2b3fdfc1c0dcb1eac15d92849c7a1653265f58f116683cfeb9bc5185025";
const pub = c1.slice(0, 130);
const sig = { r1: "7a50ef8fcace56ee4a737aa160915c4d19df461dddbcb8096e5c4ec6a51bbbed", s1: "c2d788371a98d488dac642af4fb751d8e5143c5c32e7a9269c8dcca5e747632d", e1: "478c4163abb4d5d4eada765af65792b889fc3a5deb56ac27fd02093d71cf4726", k: "1" };
const samples = "|bd59335a26cd7f44a26b6722d27f00c6|41a5e0e86fc0211a93147052abb92ffa\n|bc58325b27cc7e45a36a6623d37e01c7|60981ad27d555fe21e877262a1bd2a44\n|bf5b315824cf7d46a0696520d07d02c4|03de149c4aeadceb88327432bfb12486";
export default {
  sm2KnownPlaintext: {
    what: "Known-plaintext recovery when SM2 encryption reuses its ephemeral scalar $k$ under the same recipient public key; a single normal plaintext/ciphertext pair does not break SM2.",
    principle: "GB/T 32918.4 encryption computes $C_1 = [k]G$ and $C_2 = M \\oplus S$, where the keystream $S = \\mathrm{KDF}(x_2 \\parallel y_2)$ is derived from the shared point $(x_2, y_2) = [k]P$. Reusing both $k$ and the recipient public key $P$ reproduces the exact same keystream $S$:\n\n1. Recover the covered keystream bytes from the known pair via $S = C_{2,1} \\oplus M_1$.\n2. Cancel $S$ against the target ciphertext to recover $M_2 = C_{2,2} \\oplus C_{2,1} \\oplus M_1$.\n\nMatching $C_1$ confirms the reused ephemeral point only; it does not prove recipient-key equality or verify the $C_3$ digest.",
    usage: "Fill the two peer ciphertext slots with hex strings:\n\n- **`ct1` (target ciphertext slot)**: full SM2 ciphertext or raw `C2` hex to recover.\n- **`ct2` (known ciphertext slot)**: ciphertext hex paired with the known plaintext (mirrors legacy parameter `knownCipher`).\n- **Key parameters**: set `cipherFormat` to `full` (verifies matching `C1`) or `c2` (`C2`-only; skips `C1` check so same key/$k$ must be known externally), supply the known text in `known` with `knownEncoding` (`text`/`hex`) and starting byte `offset` (default `0`).\n- **Layout options**: set `order1`/`order2` (`c1c3c2` or `c1c2c3`) independently and `c1Encoding` (`04` for 65-byte prefixed or `xy` for 64-byte raw).\n\nOnly covered bytes are recovered and offered for binary download; each input is capped at `1 MiB`.",
    examples: [{ in: c2, param: `knownCipher=${c1}; known=known plaintext!; offset=0; other defaults`, out: "UTF-8: flag{sm2_reuse!}", desc: "Independent gmssl fixture; d=k=1 for demonstration only", run: {dir: "run", params: {knownCipher: c1, known: "known plaintext!", offset: 0}, match: "contains"} },
      { in: "d87dc23dee4a1dc8d1df41f6c9083a28b2eeecbfe284b39c35fb102e243e473c819dc0e98b33", param: "cipherFormat=c2; knownCipher=e974cf39fa4541dd928300e690552e02e1bfe8b4a3aaeac939b2767f24605605d79094ffad371c637fc4912f1fd06a1a8e2fccdf1ee9b4ab9f2ac0cdc199; known=Welcome to the Hefei High-Tech Zone Cybersecurity Competition.", out: "UTF-8: flag{b9573ad184b67abaf02dd24c61c9c16e}", desc: "User-provided challenge; 62 known bytes recover a 38-byte target. No C3 was supplied, so authentication is not claimed", run: {dir: "run", params: {cipherFormat: "c2", knownCipher: "e974cf39fa4541dd928300e690552e02e1bfe8b4a3aaeac939b2767f24605605d79094ffad371c637fc4912f1fd06a1a8e2fccdf1ee9b4ab9f2ac0cdc199", known: "Welcome to the Hefei High-Tech Zone Cybersecurity Competition."}, match: "contains"} }],
    formulas: [
      { tex: "C_1 = [k]G,\\quad C_2 = M \\oplus \\mathrm{KDF}(x_2 \\parallel y_2)", caption: "GB/T 32918.4 encryption: ephemeral point C1 and the XOR-masked C2 (section 7.2.1)" },
      { tex: "S = \\mathrm{KDF}(x_2 \\parallel y_2)", caption: "Same recipient key and reused k give the same ephemeral point (x2,y2), hence the same keystream S" },
      { tex: "M_2 = C_{2,2} \\oplus C_{2,1} \\oplus M_1", caption: "With k reused the keystream cancels; a known M1 recovers the target M2" },
    ],
    tips: ["No private key recovery or C3 verification. A short known fragment yields partial output at the selected byte offset.", "Only raw sm2p256v1 ciphertext, no automatic DER/compressed-point guessing. Source: https://www.ietf.org/archive/id/draft-shen-sm2-ecdsa-02.txt section 7.2.1 (historical draft, not an RFC)."],
    aka: ["SM2 known-plaintext attack", "SM2 KPA", "SM2 encryption nonce reuse", "SM2 repeated C1", "SM2 keystream reuse", "SM2 C2 XOR recovery", "SM2 plaintext fragment recovery", "SM2 repeated ephemeral key", "SM2 known message recovery", "SM2 ciphertext reuse analysis"],
  },
  sm2NonceRecover: {
    what: "Recover an SM2 signing private key $d$ from a leaked nonce $k$, reused nonce, affine nonce relation, or cross-user shared nonce.",
    principle: "GB/T 32918.2 signing satisfies $s(1+d) \\equiv k - rd \\pmod n$ (solved via modular multiplicative inverses modulo $n$, never ordinary division):\n\n- **Leaked $k$ (`known`)**: $d = (k - s)(r + s)^{-1} \\bmod n$.\n- **Reused $k$ (`reuse`)**: subtracting two signatures eliminates $k$, giving $d = (s_2 - s_1)(r_1 + s_1 - r_2 - s_2)^{-1} \\bmod n$.\n- **Affine relation (`related`)**: when $k_2 = a k_1 + b$, $d = (s_2 - a s_1 - b)\\bigl(a(r_1 + s_1) - r_2 - s_2\\bigr)^{-1} \\bmod n$.\n- **Cross-user shared $k$ (`cross`)**: recover $k = \\bigl(s_1(1 + d_1) + r_1 d_1\\bigr) \\bmod n$ from the known key $d_1$, then solve for the second user's key $d_2$.\n\nRecovered scalars are verified against $r = (e + x([k]G)) \\bmod n$ and every supplied signing equation, with optional `publicKey` cross-checking.",
    usage: "This operation uses a no-primary-input layout (`io: \"none\"`): choose `mode` and fill the hex integer fields directly in the parameter panel (optional `0x` prefix):\n\n- **`known`**: supply `r1`, `s1`, `e1`, and the leaked `k`.\n- **`reuse`**: supply both signature tuples `r1`/`s1`/`e1` and `r2`/`s2`/`e2`.\n- **`related`**: supply both signatures plus affine coefficients `a` and `b` ($k_2 = a k_1 + b$).\n- **`cross`**: supply `d1` and both users' signatures (leave `e` blank to compute from the message).\n\nEach digest must be the full $e = \\mathrm{SM3}(Z_A \\parallel M)$; programmatic callers may still pass the legacy single JSON object. Non-invertible denominators or failed checks are rejected explicitly.",
    examples: [{ in: "", param: "mode=known; r1/s1/e1 below, k=1 (main input left empty)", out: "d = 0000000000000000000000000000000000000000000000000000000000000001", desc: "gmssl signature of known plaintext!, ID=1234567812345678, demonstration k=1", run: {dir: "run", params: {mode: "known", r1: sig.r1, s1: sig.s1, e1: sig.e1, k: sig.k}, match: "contains"} }],
    formulas: [
      { tex: "s(1+d) \\equiv k - rd \\pmod n", caption: "SM2 signing equation (GB/T 32918.2, draft-shen section 5.2.1)" },
      { tex: "d = (k - s)(r + s)^{-1} \\bmod n", caption: "Known k: rearrange the signing equation and multiply by the modular inverse (r + s)^(-1) mod n" },
      { tex: "d = (s_2 - s_1)(r_1 + s_1 - r_2 - s_2)^{-1} \\bmod n", caption: "Reused k across two signatures: subtract to eliminate k and apply modular inverse mod n" },
      { tex: "d = (s_2 - a s_1 - b)\\bigl(a(r_1 + s_1) - r_2 - s_2\\bigr)^{-1} \\bmod n", caption: "Related nonces k2 = a·k1 + b: eliminate k1 and apply modular inverse mod n" },
      { tex: "r = (e + x([k]G)) \\bmod n", caption: "Recompute the ephemeral point with the recovered k and check r and the signing equation" },
    ],
    tips: ["Reused SM2 k does not imply equal r. Do not apply the ECDSA repeated-r formula. Uses sm2p256v1 and split r/s integers, not DER signatures.", "The supplied digest is checked algebraically; message and ZA binding remains external. Source: draft-shen-sm2-ecdsa-02 section 5.2.1; formulas follow by rearranging the equation."],
    aka: ["SM2 signing nonce attack", "SM2 nonce reuse", "SM2 leaked k", "SM2 private key recovery", "SM2 repeated signing nonce", "SM2 related nonce", "SM2 affine nonce", "SM2 signing key extraction", "SM2 known nonce recovery", "SM2 signature equation attack"],
  },
  sm2LeakedK: {
    what: "Decrypt SM2 ciphertext using a leaked ephemeral scalar $k$ and the recipient public key $P$, with full $C_3$ digest verification.",
    principle: "Without needing the recipient's long-term private key, decryption proceeds in three verified steps:\n\n1. Check $[k]G \\stackrel{?}{=} C_1$ to confirm the leaked scalar matches the ciphertext's ephemeral point.\n2. Compute $(x_2, y_2) = [k]P$, derive $S = \\mathrm{KDF}(x_2 \\parallel y_2)$, and recover $M = C_2 \\oplus S$.\n3. Verify $\\mathrm{SM3}(x_2 \\parallel M \\parallel y_2) \\stackrel{?}{=} C_3$.\n\nUnlike known-plaintext XOR recovery, this path authenticates the complete ciphertext digest.",
    usage: "Enter the full SM2 ciphertext hex in the input box and configure the parameters:\n\n- **`k`**: leaked ephemeral scalar in hex (marked sensitive).\n- **`publicKey`**: recipient public key in hex (`04||x||y` 65 bytes or `x||y` 64 bytes).\n- **`order`** / **`c1Encoding`**: ciphertext component order (default `c1c3c2`) and `C1` encoding (default `04` prefix).\n\nOutputs full recovered bytes, valid `UTF-8` text when decodable, and a binary download.",
    examples: [{ in: c2, param: `k=1; publicKey=${pub}; other defaults`, out: "UTF-8: flag{sm2_reuse!}", desc: "Deterministic d=k=1 fixture with C1 and C3 checks", run: {dir: "run", params: {k: "1", publicKey: pub}, match: "contains"} }],
    formulas: [
      { tex: "C_1 \\stackrel{?}{=} [k]G", caption: "First check the supplied k reproduces the ephemeral point C1" },
      { tex: "S = \\mathrm{KDF}\\big(x([k]P)\\,\\parallel\\,y([k]P)\\big),\\quad M = C_2 \\oplus S", caption: "Derive the keystream from [k]P and XOR C2 to recover the plaintext" },
      { tex: "C_3 \\stackrel{?}{=} \\mathrm{SM3}(x_2 \\parallel M \\parallel y_2)", caption: "Verify the SM3 digest to authenticate the complete ciphertext" },
    ],
    tips: ["The encryption nonce is not the recipient's long-term private key; recovering plaintext does not extract that key.", "Incorrect k/key/C3 and invalid curve points are rejected. Source: draft-shen-sm2-ecdsa-02 sections 7.2.1 and 7.3.1."],
    aka: ["SM2 leaked encryption nonce", "SM2 known k decryption", "SM2 ephemeral scalar leak", "SM2 encryption k compromise", "SM2 public key nonce decryption", "SM2 C3 verified recovery", "SM2 ephemeral key disclosure", "SM2 encryption randomness leak", "SM2 ciphertext recovery with k", "SM2 nonce compromise decryption"],
  },
  sm3LengthExtension: {
    "what": "SM3 Merkle–Damgård length extension: continue hashing from a full digest to authenticate an appended suffix in a vulnerable prefix-MAC construction.",
    "principle": "The complete 256-bit SM3 digest exposes the eight 32-bit chaining words after the original message and its padding have been processed. Let $M$ be the original message, $g$ its padding and $A$ the appended data. Given $h=\\mathrm{SM3}(M)$ and the original total byte length, continue from $h$ over $A$ followed by new final padding to obtain $\\mathrm{SM3}(M\\parallel g\\parallel A)$. The state already includes the old padding $g$; do not feed $g$ into the continuation again.",
    "usage": "Enter the appended data in the main input. Supply the original full 64-hex digest in `digest` and the original total byte length, including any secret prefix, as decimal text in `originalLength` (default `0`). Append encoding is UTF-8 or hex, default UTF-8, with a 1 MiB limit. The result contains the new digest and a `suffix` file containing the old padding followed by the appended data. Append that file unchanged to the known public message. The new final length field must count the old padding too.",
    "examples": [
      {
        "in": "d",
        "param": "digest=66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0; originalLength=3",
        "out": "newHash: 631665d64651d487cb4a1efd330705bf5151b3e0db48691b62681d0758784e0f",
        "desc": "Original message abc; independently checked with OpenSSL SM3",
        "run": {
          "dir": "run",
          "params": {
            "digest": "66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0",
            "originalLength": "3"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "h=\\mathrm{SM3}(M),\\quad g=\\mathrm{pad}(|M|)",
        "caption": "h is the chaining state after M and its original padding g; lengths here are bytes."
      },
      {
        "tex": "\\mathrm{pad}(L)=\\mathtt{80}\\parallel\\mathtt{00}^{k}\\parallel\\operatorname{BE64}(8L),\\quad k=(55-L)\\bmod 64",
        "caption": "Padding for byte-aligned input: k is in 0–63, and the length field contains the bit length."
      },
      {
        "tex": "g^{\\prime}=\\mathrm{pad}(|M|+|g|+|A|)",
        "caption": "New final padding uses the length of M, its old padding, and the appended data together."
      },
      {
        "tex": "h^{\\prime}=\\mathrm{CF}^{*}(h,A\\parallel g^{\\prime})=\\mathrm{SM3}(M\\parallel g\\parallel A)",
        "caption": "CF* iterates over 512-bit blocks. Continuing from h must not process g a second time."
      }
    ],
    "tips": [
      "This applies to incorrect `SM3(secret || message)` prefix MACs, not HMAC-SM3. It is neither collision nor preimage recovery.",
      "The original total length must be correct. Basis: historical public draft draft-sca-cfrg-sm3-02, sections 5.2 and 5.3; it is not an RFC."
    ],
    "aka": [
      "SM3 length extension",
      "SM3 prefix MAC attack",
      "SM3 glue padding",
      "SM3 state continuation",
      "SM3 hash continuation",
      "SM3 secret-prefix attack",
      "SM3 padding append",
      "SM3 MAC suffix forgery",
      "SM3 Merkle-Damgard extension",
      "SM3 digest continuation"
    ]
  },

  sm4CtrReuse: {
    what: "Recover covered plaintext from SM4-CTR / SM4-OFB ciphertexts that reuse the same key $k$, initial `IV`/counter, and stream position.",
    principle: "Both CTR and OFB XOR plaintext with a block-cipher keystream $S$ via $C = P \\oplus S$:\n\n1. A known plaintext/ciphertext pair reveals the reused keystream $S = C_1 \\oplus P_1$.\n2. XORing $S$ against the target ciphertext recovers $P_2 = C_2 \\oplus S = C_2 \\oplus C_1 \\oplus P_1$.\n\nNo SM4 key is needed, but identical key, initial IV/counter, and stream alignment must be established externally.",
    usage: "Enter raw ciphertext hex (without `IV` or authentication tag) into the two peer ciphertext slots:\n\n- **`ct1` (target ciphertext slot)**: raw target ciphertext hex to recover.\n- **`ct2` (known ciphertext slot)**: raw ciphertext hex paired with the known plaintext (mirrors legacy parameter `cipher1`).\n- **`known`** / **`offset`**: known plaintext fragment in hex and its starting byte offset (default `0`).\n\nOutputs covered bytes, `partial` status, and a binary download (max `1 MiB` per input).",
    examples: [{ in: "01000302", param: "cipher1=00010203; known=61626364; offset=0", out: "Hex: 60636265", desc: "Algebraic example under the identical-keystream assumption", run: {dir: "run", params: {cipher1: "00010203", known: "61626364", offset: 0}, match: "contains"} }],
    formulas: [
      { tex: "C = P \\oplus S", caption: "Stream mode: ciphertext is plaintext XOR keystream S (NIST SP 800-38A)" },
      { tex: "S = C_1 \\oplus P_1", caption: "One known plaintext/ciphertext pair reveals the keystream at the reused position" },
      { tex: "P_2 = C_2 \\oplus S = C_2 \\oplus C_1 \\oplus P_1", caption: "With key/IV/stream position reused, recover the target plaintext" },
    ],
    tips: ["Not for CBC/ECB; no MAC verification or SM4 key extraction.", "Different counter/IV starts or incorrect offsets invalidate recovery. Source: NIST SP 800-38A CTR/OFB equations."],
    aka: ["SM4 CTR reuse", "SM4 OFB reuse", "SM4 nonce reuse", "SM4 keystream reuse", "SM4 known-plaintext attack", "SM4 counter reuse", "SM4 repeated IV", "SM4 stream recovery", "SM4 two-time pad", "SM4 ciphertext XOR recovery"],
  },
  zucNonceReuse: {
    what: "Recover a plaintext fragment when two ZUC ciphertexts reuse the same `key + IV` and keystream starting position.",
    principle: "ZUC (GB/T 33133.1) generates 32-bit keystream words $Z_i = \\mathrm{ZUC}(k, \\mathrm{IV})_i$ and XORs them with plaintext. When two streams share the same `(k, IV)`, the keystream cancels to yield $P_2 = C_2 \\oplus C_1 \\oplus P_1$. This analyzes keystream-reuse misuse and does not recover the ZUC key or invert its internal LFSR state.",
    usage: "Enter raw ciphertext hex (without MAC, aligned to the same stream start) into the two peer slots:\n\n- **`ct1` (target ciphertext slot)**: raw target ciphertext hex to recover.\n- **`ct2` (known ciphertext slot)**: raw ciphertext hex matching the known plaintext (mirrors legacy parameter `cipher1`).\n- **`known`** / **`offset`**: known plaintext fragment in hex and byte offset (default `0`).\n\nOnly bytes covered by `known` are recovered and offered as a binary download.",
    examples: [{ in: "01000302", param: "cipher1=00010203; known=61626364", out: "Hex: 60636265", desc: "Algebraic repeated-keystream example", run: {dir: "run", params: {cipher1: "00010203", known: "61626364"}, match: "contains"} }],
    formulas: [
      { tex: "Z_i = \\mathrm{ZUC}(k, IV)_i", caption: "ZUC generates keystream words from key and IV (GB/T 33133.1)" },
      { tex: "P_2 = C_2 \\oplus C_1 \\oplus P_1", caption: "With the same key and IV reused, a known plaintext recovers the other side" },
    ],
    tips: ["Same key with a different IV is insufficient. EEA3 COUNT/BEARER/DIRECTION contribute to the IV and must match.", "Source: GB/T 33133.1 ZUC keystream construction. This is misuse analysis, not a break of ZUC itself."],
    aka: ["ZUC nonce reuse", "ZUC IV reuse", "ZUC keystream reuse", "ZUC known plaintext", "ZUC two-time pad", "ZUC keystream recovery", "ZUC repeated key and IV", "ZUC plaintext recovery", "ZUC ciphertext XOR", "EEA3 repeated keystream"],
  },
  sm4CbcBitflip: {
    "what": "Construct a chosen equal-length plaintext change in unauthenticated SM4-CBC by flipping IV or preceding ciphertext bytes.",
    "principle": "CBC decryption is $P_i=D_k(C_i)\\oplus C_{i-1}$, with $C_0=IV$. XOR the difference between equal-length known and desired plaintext fragments into the corresponding bytes of the previous block. Changing the IV affects only the first plaintext block. Changing ciphertext block $C_{i-1}$ changes the target $P_i$ as intended but also changes $P_{i-1}$ unpredictably, because decryption receives the modified block $C_{i-1}^{\\prime}$.",
    "usage": "Input hex `IV || ciphertext`: a 16-byte IV followed by complete ciphertext blocks. Supply nonempty equal-length hex fragments in `known` and `desired`, and an absolute plaintext byte `offset` (default `0`). A replacement cannot cross a 16-byte block boundary. Output includes the modified IV and ciphertext, plus the potentially damaged preceding plaintext block index, starting at `0`.",
    "examples": [
      {
        "in": "00000000000000000000000000000000681edf34d206965e86b3e94f536e4246",
        "param": "known=01; desired=00; offset=0",
        "out": "IV||ciphertext: 01000000000000000000000000000000681edf34d206965e86b3e94f536e4246",
        "desc": "Official SM4 block vector with zero IV; first IV byte changes 00 to 01, rest unchanged",
        "run": {
          "dir": "run",
          "params": {
            "known": "01",
            "desired": "00",
            "offset": 0
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "P_i=D_k(C_i)\\oplus C_{i-1},\\quad C_0=IV",
        "caption": "CBC decryption, from NIST SP 800-38A section 6.2."
      },
      {
        "tex": "C_{i-1}^{\\prime}=C_{i-1}\\oplus P_i\\oplus P_i^{\\prime}",
        "caption": "The difference is zero outside the selected fragment; modifying the previous block gives the desired target change."
      },
      {
        "tex": "P_{i-1}^{\\prime}=D_k(C_{i-1}^{\\prime})\\oplus C_{i-2},\\quad i\\ge 2",
        "caption": "The modified block is the cipher input C′, not the earlier XOR term. This plaintext block changes unpredictably."
      }
    ],
    "tips": [
      "This describes unauthenticated CBC malleability. It does not bypass a correct MAC or AEAD check or guarantee valid application format or padding.",
      "Changing the IV causes no preceding plaintext-block damage. Changing an actual ciphertext block requires accounting for that damage. Basis: NIST SP 800-38A section 6.2 and Appendix D."
    ],
    "aka": [
      "SM4 CBC bit flipping",
      "SM4 IV modification",
      "SM4 CBC malleability",
      "SM4 targeted plaintext change",
      "SM4 CBC forgery",
      "SM4 preceding-block XOR",
      "SM4 unauthenticated CBC attack",
      "SM4 known plaintext modification",
      "SM4 CBC IV attack",
      "SM4 ciphertext manipulation"
    ]
  },

  sm4EcbCodebook: {
    what: "Build a block codebook from known 16-byte plaintext/ciphertext blocks under one SM4-ECB key and look up matching blocks in a target ciphertext.",
    principle: "ECB encrypts each 16-byte block deterministically and independently as $C_i = E_k(P_i)$ without an IV or chaining. Equal plaintext blocks under the same key always produce equal ciphertext blocks, allowing direct reverse lookup $P_i = \\mathrm{codebook}^{-1}(C_i)$. Unmatched blocks stay `UNKNOWN`, and conflicting known pairs are rejected.",
    usage: "Enter nonempty block-aligned target ciphertext hex (a multiple of 16 bytes / 32 hex chars) in the input box, and supply one known pair per line in `pairs` (up to `4096` rows):\n\n```text\nplaintextHex|ciphertextHex\n0123456789abcdeffedcba9876543210|681edf34d206965e86b3e94f536e4246\n```\n\nOutputs per-block hex or `UNKNOWN`; a binary download preserving original padding is emitted only when every block is recovered.",
    examples: [{ in: "681edf34d206965e86b3e94f536e4246", param: "pairs=0123456789abcdeffedcba9876543210|681edf34d206965e86b3e94f536e4246", out: "0: 0123456789abcdeffedcba9876543210", desc: "Official GB/T 32907 block vector", run: {dir: "run", params: {pairs: "0123456789abcdeffedcba9876543210|681edf34d206965e86b3e94f536e4246"}, match: "contains"} }],
    formulas: [
      { tex: "C_i = E_k(P_i)", caption: "ECB encrypts each 16-byte block independently; equal plaintext blocks give equal ciphertext blocks under one key" },
      { tex: "P_i = \\mathrm{codebook}^{-1}(C_i)", caption: "After building a codebook from known pairs, look up each target ciphertext block" },
    ],
    tips: ["Different keys, wrong block alignment, CBC and CTR invalidate this lookup. Partial plaintext knowledge does not determine a whole block.", "No online chosen-plaintext oracle or key recovery. Source: NIST SP 800-38A ECB."],
    aka: ["SM4 ECB codebook", "SM4 known block recovery", "SM4 block dictionary", "SM4 ECB known plaintext", "SM4 repeated block identification", "SM4 plaintext block lookup", "SM4 deterministic block leak", "SM4 ECB pattern leak", "SM4 ciphertext block mapping", "SM4 codebook attack"],
  },
  sm4GcmForgery: {
    what: "Recover the GHASH subkey $H$ and authentication mask over $\\mathrm{GF}(2^{128})$, then forge valid tags when SM4-GCM repeats a `key + nonce` (Forbidden Attack).",
    principle: "A GCM authentication tag satisfies $T = E_k(J_0) \\oplus \\mathrm{GHASH}_H(A, C)$ regardless of whether the underlying block cipher is AES or SM4:\n\n1. XORing two samples that share `(key, nonce)` cancels the mask $E_k(J_0)$, yielding $T_1 \\oplus T_2 = \\mathrm{GHASH}_H(A_1, C_1) \\oplus \\mathrm{GHASH}_H(A_2, C_2)$.\n2. Solving the resulting univariate polynomial over $\\mathrm{GF}(2^{128})$ yields candidate roots for $H$.\n3. Filtering against all supplied samples narrows candidates and recovers $E_k(J_0)$; multiple surviving candidates are reported separately rather than claimed unique.",
    usage: "Enter samples in the input box or the `samples` parameter, one per line (at least `2` samples, `3` recommended; full `16`-byte tags only; max `32` samples / `64 KiB` and degree `256` per sample):\n\n```text\naadHex|ctHex|tagHex\n|bd59335a26cd7f44a26b6722d27f00c6|41a5e0e86fc0211a93147052abb92ffa\n```\n\n`aadHex` may be empty. Provide `newAad` (optional) and `newCt` hex to compute forged tags for every surviving candidate $H$.",
    examples: [{ in: samples, param: "newCt=db35523d5dab1036c50e037da11234e7ee; empty newAad/samples", out: "5ba2ff5ecca5a2b463e2914d481b4cda", desc: "Independent OpenSSL SM4-GCM generation and authentication", run: {dir: "run", params: {samples: "|bd59335a26cd7f44a26b6722d27f00c6|41a5e0e86fc0211a93147052abb92ffa\n|bc58325b27cc7e45a36a6623d37e01c7|60981ad27d555fe21e877262a1bd2a44\n|bf5b315824cf7d46a0696520d07d02c4|03de149c4aeadceb88327432bfb12486", newCt: "db35523d5dab1036c50e037da11234e7ee"}, match: "contains"} }],
    formulas: [
      { tex: "T = E_k(J_0) \\oplus \\mathrm{GHASH}_H(A,C)", caption: "The GCM tag is the E_k(J0) mask XOR GHASH, independent of the block cipher" },
      { tex: "T_1 \\oplus T_2 = \\mathrm{GHASH}_H(A_1,C_1) \\oplus \\mathrm{GHASH}_H(A_2,C_2)", caption: "With a reused key/nonce the masks cancel, eliminating E_k(J0)" },
      { tex: "H = \\mathrm{root}_{\\mathrm{GF}(2^{128})}(\\, \\Delta T \\oplus \\Delta\\mathrm{GHASH}(H)\\, )", caption: "Solve for the GHASH subkey H over GF(2^128), then filter candidates against all samples" },
    ],
    tips: ["A different key/nonce invalidates the forgery. H is a GHASH subkey, not the SM4 key. Truncated tags are unsupported.", "Sources: RFC 8998 section 3.5.1, SP 800-38D, and Joux's 2006 forbidden attack."],
    aka: ["SM4 GCM nonce reuse", "SM4 GCM forbidden attack", "SM4 GCM authentication forgery", "SM4 GHASH subkey recovery", "SM4 GCM tag forgery", "SM4 authentication mask recovery", "SM4 Joux attack", "SM4 GCM H recovery", "SM4 repeated nonce analysis", "SM4 GHASH polynomial attack"],
  },
};
