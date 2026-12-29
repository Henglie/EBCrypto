/*
 * edu-sm2-coop-padding-guess.en.js — English edu shard for hashGuess, dataPadding, sm2ZeCalc, sm2CoopSign.
 * Contract: pure data export default object, zero imports, zero side effects; aka >= 12; all examples runnable.
 */
export default {
  hashGuess: {
    what: "Given a known plaintext and an unknown digest, compute 23 standard cryptographic hashes and checksums at once and highlight any exact match.",
    principle: "Cryptographic hash functions are one-way, so a digest alone cannot be inverted back to the plaintext. However, when you already hold a candidate plaintext $M$ and a target digest $H$, evaluating candidate functions $h_i(M)$ and comparing raw digest bytes identifies the exact algorithm.\n\nDigest length alone narrows candidates without identifying one uniquely: `SM3`, `SHA-256`, `SHA3-256`, `Keccak-256`, `SHA-512/256`, `BLAKE2s-256`, and `BLAKE3` all emit 256 bits (32 bytes), so domain separation and internal compression differences must be checked directly. This operation matches both case-insensitive hex and Base64 targets.",
    formulas: [
      { tex: "H_{\\text{target}} \\stackrel{?}{=} h_i(M), \\quad h_i \\in \\{\\text{MD5}, \\text{SM3}, \\text{SHA-1/2/3}, \\text{Keccak}, \\text{RIPEMD}, \\text{BLAKE2/3}, \\text{CRC32}, \\dots\\}", caption: "Known-plaintext digest matching" },
    ],
    usage: "Enter the known plaintext (or import raw file bytes) and pick `msgEnc` (`utf8`/`hex`/`base64`). Paste the unknown digest into `targetHash` (supports hex with optional `0x`/spaces/colons or Base64; `auto` checks valid encodings automatically). Exact hits are promoted under `[MATCH]`, followed by the full 23-algorithm comparison table (or structured JSON).",
    examples: [
      {
        in: "hello",
        param: "targetHash=2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824, targetEnc=auto",
        out: "★ MATCH  SHA-256 (256 bit / 32 B · FIPS 180-4) [匹配编码: hex]",
        desc: "Distinguishes SHA-256 among other 256-bit digest algorithms",
        run: {
          dir: "run",
          params: {
            targetHash: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
            msgEnc: "utf8",
            targetEnc: "auto",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "abc",
        param: "targetHash=Zsfw9GLu7dnR8tRr3BDk4kFnxIdc8veiKX2gK49LqOA=, targetEnc=base64",
        out: "★ MATCH  SM3 [国密] (256 bit / 32 B · GB/T 32905-2016) [匹配编码: base64]",
        desc: "Base64 target matches 256-bit SM3",
        run: {
          dir: "run",
          params: {
            targetHash: "Zsfw9GLu7dnR8tRr3BDk4kFnxIdc8veiKX2gK49LqOA=",
            msgEnc: "utf8",
            targetEnc: "base64",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "If a standard digest refuses to match, check for a trailing `\\n` or `\\r\\n`, leading whitespace, wrong input encoding, or a keyed `HMAC` / salted password hash.",
      "Ethereum uses legacy `Keccak-256` (`0x01` domain byte), which differs completely from `FIPS 202` `SHA3-256` (`0x06` domain byte).",
      "When you have an unknown digest or key without a candidate plaintext, inspect byte length in Quick Convert's 4-Way Encoding & Byte-Length Matcher tab.",
    ],
    aka: [
      "Hash Guesser", "Hash Identifier", "Known-Plaintext Hash Matcher", "Identify Hash Algorithm",
      "Compare Hash Digests", "SM3 vs SHA-256 Identifier", "SHA3 vs Keccak-256 Guesser",
      "BLAKE2s BLAKE2b BLAKE3 Matcher", "MD5 SHA-1 RIPEMD-160 CRC32", "Hash Finder",
      "Base64 Digest Identifier", "Multi-Hash Checker",
    ],
  },
  dataPadding: {
    what: "Pad arbitrary byte sequences to a block boundary (encode) or validate and strip padding bytes strictly (decode) for PKCS#7, ISO/IEC 7816-4, ISO 10126, ANSI X9.23, and Zero padding.",
    principle: "Block ciphers such as AES, SM4, and DES require input lengths to be exact multiples of block size $B$ (16 bytes for AES/SM4, 8 bytes for DES). Let $p = B - (|M| \\bmod B) \\in [1, B]$. Except for Zero padding on aligned inputs, reversible schemes always append a full $B$-byte pad block when $|M|$ is already a multiple of $B$ so the decoder remains unambiguous.\n\nScheme rules:\n- `PKCS#7` (RFC 5652): append $p$ bytes each equal to $p$.\n- `ISO/IEC 7816-4`: append `0x80` followed by $p-1$ `0x00` bytes.\n- `ISO 10126`: append $p-1$ random bytes (via `randSource.randomBytes`) followed by byte $p$.\n- `ANSI X9.23`: append $p-1$ `0x00` bytes followed by byte $p$.\n- `Zero`: append `0x00` bytes up to $B$ (lossy if plaintext legitimately ends with `0x00`).",
    formulas: [
      { tex: "p = B - (|M| \\bmod B) \\in \\{1, 2, \\dots, B\\}, \\quad B \\in [2, 255]", caption: "Pad byte count for arbitrary block sizes" },
      { tex: "\\text{PKCS\\#7}: \\; \\underbrace{p \\parallel p \\parallel \\cdots \\parallel p}_{p \\text{ bytes}}, \\qquad \\text{ISO/IEC 7816-4}: \\; \\mathtt{0x80} \\parallel \\underbrace{\\mathtt{0x00} \\cdots \\mathtt{0x00}}_{p-1}", caption: "Strict validated padding formats" },
    ],
    usage: "Select Encode to pad (`inEnc` -> `outEnc`) or Decode to strictly unpad (`outEnc` -> `inEnc`). `blockSize` accepts integers from `2` to `255` (default `16`). Decoding rejects non-multiple lengths, out-of-range pad counts, missing `0x80` markers, or tampered padding bytes instead of silently truncating.",
    examples: [
      {
        in: "hello",
        param: "Encode, scheme=pkcs7, blockSize=16, inEnc=utf8, outEnc=hex",
        out: "68656c6c6f0b0b0b0b0b0b0b0b0b0b0b",
        desc: "5-byte input padded to 16 bytes with eleven 0x0b bytes (PKCS#7)",
        run: {
          dir: "encode",
          params: { scheme: "pkcs7", blockSize: 16, inEnc: "utf8", outEnc: "hex" },
          match: "exact",
        },
      },
      {
        in: "68656c6c6f0b0b0b0b0b0b0b0b0b0b0b",
        param: "Decode, scheme=pkcs7, blockSize=16, inEnc=utf8, outEnc=hex",
        out: "hello",
        desc: "Strict PKCS#7 validation confirms every pad byte equals 0x0b",
        run: {
          dir: "decode",
          params: { scheme: "pkcs7", blockSize: 16, inEnc: "utf8", outEnc: "hex" },
          match: "exact",
        },
      },
      {
        in: "abc",
        param: "Encode, scheme=iso7816_4, blockSize=8, inEnc=utf8, outEnc=hex",
        out: "6162638000000000",
        desc: "8-byte ISO/IEC 7816-4 pad: 0x80 marker plus four 0x00 bytes",
        run: {
          dir: "encode",
          params: { scheme: "iso7816_4", blockSize: 8, inEnc: "utf8", outEnc: "hex" },
          match: "exact",
        },
      },
    ],
    tips: [
      "`PKCS#5` specifically denotes 8-byte blocks and is identical in layout to `PKCS#7` with `blockSize = 8`; AES and SM4 use `PKCS#7` (`blockSize = 16`).",
      "Padding oracle vulnerabilities arise when decryption exposes whether strict `PKCS#7` unpadding succeeded or failed.",
      "Zero padding is non-invertible when the original message is empty or ends in `0x00` bytes.",
    ],
    aka: [
      "Data Padding", "Block Padding", "PKCS#7", "PKCS#5", "RFC 5652 Padding",
      "ISO/IEC 7816-4 Padding", "ISO 10126 Padding", "ANSI X9.23 Padding",
      "Zero Padding", "Strict Unpad", "Block Boundary Pad", "AES SM4 Padding",
    ],
  },
  sm2ZeCalc: {
    what: "Compute the SM2 pre-computed user hash Z_A and message digest e = SM3(Z_A || M) per GB/T 32918.2-2016 from any supported SM2 public key or certificate.",
    principle: "Unlike plain ECDSA digests, SM2 binds the domain curve constants $(a, b, x_G, y_G)$, signer public coordinates $(x_A, y_A)$, and user identifier $ID_A$ into an intermediate digest $Z_A$ before hashing the message $M$ into $e = \\mathrm{SM3}(Z_A \\parallel M)$. $\\mathrm{ENTL}_A$ encodes the bit length of $ID_A$ as a 16-bit big-endian integer, capping byte-aligned IDs at $8191$ bytes.\n\nBinding $ID_A$ and $(x_A, y_A)$ prevents cross-key or cross-identity signature substitution even when the same raw message is signed.",
    formulas: [
      { tex: "Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel ID_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A)", caption: "GB/T 32918.2-2016 §5.5 identity-bound digest Z_A" },
      { tex: "e = \\mathrm{SM3}(Z_A \\parallel M)", caption: "256-bit digest passed to SM2 signature generation/verification" },
    ],
    usage: "Supply `pubkey` in `04||x||y`, compressed `02/03||x`, raw 64-byte `x||y`, Base64, SPKI PEM, or X.509 certificate PEM/DER format. `userId` defaults to the standard test string `1234567812345678` (or switch `userIdEnc` to `hex`). Put message `M` in the main input (`utf8`, `hex`, `base64`, or raw file bytes).",
    examples: [
      {
        in: "message digest",
        param: "pubkey=GB/T 32918.5 Annex A.2 public key, userId=1234567812345678",
        out: "Z_A (Hex)      : b2e14c5c79c6df5b85f4fe7ed8db7a262b9da7e07ccb0ea9f4747b8ccda8a4f3\nZ_A (Base64)   : suFMXHnG31uF9P5+2Nt6Jiudp+B8yw6p9HR7jM2opPM=\ne = SM3(ZA||M) : f0b43e94ba45accaace692ed534382eb17e6ab5a19ce7b31f4486fdfc0d28640",
        desc: "Byte-exact match against GB/T 32918.5-2017 Annex A.2 test vector",
        run: {
          dir: "run",
          params: {
            pubkey: "0409F9DF311E5421A150DD7D161E4BC5C672179FAD1833FC076BB08FF356F35020CCEA490CE26775A52DC6EA718CC1AA600AED05FBF35E084A6632F6072DA9AD13",
            userId: "1234567812345678",
            userIdEnc: "utf8",
            msgEnc: "utf8",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Most SM2 interoperability mismatches between client SDKs and gateways stem from `ID_A` (`1234567812345678` vs empty `\"\"` vs custom distid) or raw `SM3(M)` vs `SM3(Z_A||M)`; verify `Z_A` and `e` here first.",
      "Passing an empty `userId` (`\"\"`) produces `ENTL_A = 0x0000` and still hashes curve parameters and public coordinates into `Z_A`.",
      "X.509 certificates and SPKI keys must specify the `sm2p256v1` curve OID (`1.2.156.10197.1.301`) and a point on the curve.",
    ],
    aka: [
      "SM2 ZA Calculator", "SM2 e Digest", "GB/T 32918.2 ZA", "GB/T 32918.5 Annex A.2",
      "SM2 Precomputed Hash", "SM2 Identity Digest", "SM2 Public Key Extractor",
      "X.509 SM2 ZA", "SM2 SPKI ZA", "SM2 distid Hash", "ENTL_A SM3", "sm2ZeCalc",
    ],
  },
  sm2CoopSign: {
    what: "Execute two-party SM2 collaborative signing between client share d1 and server share d2 without reconstructing a single stored private key, automatically verifying every signature with sm2Verify.",
    principle: "Two-party threshold SM2 splits the effective signing key $d$ across client share $d_1 \\in [1, n-1]$ and server share $d_2 \\in [1, n-1]$. Under the default `inv_sign` convention ($1+d \\equiv d_1 d_2 \\pmod n$, so $d \\equiv d_1 d_2 - 1 \\pmod n$), shares publish $P_1=[d_1]G$, $P_2=[d_2]G$ and joint key $P = [d_1]P_2 - G = [d]G$. During signing, ephemeral points $Q_1=[k_1]G$, $Q_2=[k_2]G$, $Q=[k_3]Q_1 + Q_2$ establish $r=(e+x_Q)\\bmod n$, the server emits $(s_2, s_3)$ where $s_2 = d_2^{-1} k_3 \\bmod n$, $s_3 = d_2^{-1}(r + k_2) \\bmod n$, and the client completes $s = \\bigl(d_1^{-1}(k_1 s_2 + s_3) - r\\bigr) \\bmod n$.\n\nIf an implementation mistakenly sets $k_3 = k_2$, then $s_3 - s_2 \\equiv d_2^{-1} r \\pmod n$ directly leaks $d_2 = r(s_3 - s_2)^{-1} \\bmod n$. Missing shares/nonces default to `randSource.randomBytes`, and fixed scalars allow deterministic demonstrations including `k3 = k2` leakage.",
    formulas: [
      { tex: "P = [d_1 d_2]G - G = [d]G, \\quad d \\equiv d_1 d_2 - 1 \\pmod n", caption: "Joint public key relation under default inv_sign convention (or inverse-key mode inv_key)" },
      { tex: "s_2 \\equiv d_2^{-1} k_3, \\quad s_3 \\equiv d_2^{-1}(r + k_2), \\quad s \\equiv d_1^{-1}(k_1 s_2 + s_3) - r \\pmod n", caption: "Server intermediate responses and client signature assembly satisfying standard SM2 verification" },
    ],
    usage: "Enter message `M`, choose `inv_sign` (default, $1+d \\equiv d_1 d_2 \\pmod n$) or `inv_key` ($1+d \\equiv (d_1 d_2)^{-1} \\pmod n$), and leave `d1`, `d2`, `k1`, `k2`, `k3` blank to generate them via `randSource.randomBytes` (or enter fixed hex scalars). Every produced `(r, s)` is automatically verified via real `sm2Verify` against joint key `P`. Secret scalars are marked `sensitive: true` and excluded from automatic draft persistence.",
    examples: [
      {
        in: "hello sm2 coop",
        param: "protocolMode=inv_sign with fixed demo scalars d1/d2/k1/k2/k3",
        out: "r                : 91a455bebea865efa765c7922ac3ed4eeb106f5da6a28112dcfe7130e2a8681a\ns                : 6a261977b8dd34a8bf4cf2b196971f4f6148ac69b69399fe83e2424e18a061ff",
        desc: "Generates a valid two-party SM2 signature (r, s) verified by sm2Verify",
        run: {
          dir: "run",
          params: {
            protocolMode: "inv_sign",
            d1: "128b2fa8bd433c6c068c8d803dff79792a519a55171b1b650c23661d15897263",
            d2: "3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8",
            k1: "59276e27d506861a16680f3ad9c02dccef3cc1fa3cbae4ce6d54b80deac1bc21",
            k2: "6cb28d99385c175c94f94e934817663fc176d925dd72b727260dbaae1fb2f96f",
            k3: "7b3e9d9e0f235f8a22bc48a6b5f861d8388d82a9a7d6f5c4b3a2918071625344",
            userId: "1234567812345678",
            userIdEnc: "utf8",
            msgEnc: "utf8",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Keep the key-share convention consistent: `inv_sign` inverts `d1`/`d2` during signing (`d2^-1, d1^-1`), whereas `inv_key` inverts them in public shares (`P1=[d1^-1]G, P2=[d2^-1]G`).",
      "Setting `k3 = k2` demonstrates the classic collaborative fault/protocol flaw where `(P, r, s2, s3)` leaks `d2` directly via `r * (s3 - s2)^-1 mod n`.",
      "Degenerate shares satisfying $d_1 d_2 \\equiv 1 \\pmod n$ correspond to $d = 0$ and are explicitly rejected.",
    ],
    aka: [
      "Two-Party SM2 Collaborative Signing", "SM2 Threshold Signing", "SM2 Split-Key Signature",
      "SM2 Co-Signing", "Joint SM2 Signature", "SM2 d1 d2 k1 k2 k3",
      "Two-Party SM2 Protocol", "SM2 s2 s3", "k3=k2 Leakage Demo", "Multi-Party SM2 Sign",
      "Distributed SM2 Signing", "sm2CoopSign",
    ],
  },
};
