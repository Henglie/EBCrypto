/*
 * edu-matrix-keyconv-sm9ext.en.js — English EDU shard for matrixModCalc / eccPointCompress / keyFormatConvert / sm9KeyEncaps / sm9KeyExchange.
 * Contract: pure data export, zero imports/side effects, aka >= 12, runnable examples parity with Chinese shard.
 */
export default {
  matrixModCalc: {
    what: "Exact arbitrary-precision BigInt matrix arithmetic over modular rings Z/mZ (prime or composite moduli), integers Z, and the binary field GF(2): multiply, add, subtract, determinant, inverse, RREF, transpose, and matrix power.",
    principle: "Linear algebra in cryptography and coding theory (Hill ciphers, linear error-correcting codes, LFSR state transitions, and lattice basis calculations) requires exact integer arithmetic that IEEE-754 doubles corrupt above $2^{53}$, as well as composite-modulus support such as $\\mathbb{Z}/26\\mathbb{Z}$ where pivots may share factors with $m$.\n\nThis operation selects an exact method per algebraic domain:\n- **Modular $\\mathbb{Z}/m\\mathbb{Z}$**: performs unimodular $SL_n(\\mathbb{Z})$ Bézout row elimination (via extended GCD multipliers with determinant $+1$) to upper-triangularize $A$ without modular pivot inversion, yielding exact $\\det(A) \\bmod m$. The inverse $A^{-1} \\bmod m$ exists if and only if $\\gcd(\\det(A), m) = 1$, after which all diagonal pivots are guaranteed invertible.\n- **Integers $\\mathbb{Z}$ / Rationals $\\mathbb{Q}$**: uses fraction-free Bareiss elimination for integer determinants; an integer inverse $A^{-1} \\in M_n(\\mathbb{Z})$ exists only for unimodular matrices ($|\\det(A)| = 1$), while `rref` computes exact reduced BigInt rationals over $\\mathbb{Q}$.\n- **Binary field $\\mathrm{GF}(2)$**: operates over $\\mathbb{F}_2$ using bitwise XOR addition/elimination.",
    formulas: [
      { tex: "A^{-1} \\bmod m \\text{ exists} \\iff \\gcd(\\det(A), m) = 1, \\quad \\det \\begin{pmatrix} u & v \\\\ -b/g & a/g \\end{pmatrix} = 1", caption: "Composite-modulus invertibility criterion and unimodular Bézout row step" },
      { tex: "A^k \\equiv \\prod_{b_i = 1} A^{2^i} \\pmod{m}, \\quad A^{-k} \\equiv (A^{-1})^k \\pmod{m}", caption: "Binary exponentiation and negative power via modular/integer inverse" },
    ],
    usage: "Enter matrix A in the main input (`[[1,2],[3,4]]`, MATLAB `[1 2; 3 4]`, or newline/semicolon-separated rows with decimal or `0x` hex BigInts). For `mul`, `add`, or `sub`, enter matrix B in `matrixB`. Choose `domain` (`mod`, `int`, or `gf2`), set `modulus >= 2` for `mod`, and set integer `exponent` for `pow`.",
    examples: [
      {
        in: "[[2, 3], [3, 2]]",
        param: "op=inv, domain=mod, modulus=6",
        out: "[[2, 3], [3, 2]]",
        desc: "Composite modulus m=6 where all entries are zero-divisors yet det ≡ 1 (mod 6); SL_n(Z) elimination finds A⁻¹",
        run: {
          dir: "run",
          params: { op: "inv", domain: "mod", modulus: "6", matrixB: "", exponent: "2", outputFormat: "report" },
          match: "contains",
        },
      },
      {
        in: "[[1, 1], [0, 1]]",
        param: "op=mul, domain=gf2, B=[[1, 0], [1, 1]]",
        out: "[[0, 1], [1, 1]]",
        desc: "Matrix multiplication over GF(2) using modulo-2 XOR arithmetic",
        run: {
          dir: "run",
          params: { op: "mul", domain: "gf2", modulus: "2", matrixB: "[[1, 0], [1, 1]]", exponent: "2", outputFormat: "report" },
          match: "contains",
        },
      },
      {
        in: "[[1, 1], [1, 0]]",
        param: "op=pow, domain=int, exponent=10",
        out: "[[89, 55], [55, 34]]",
        desc: "Exact BigInt binary matrix exponentiation computing Fibonacci Q^10",
        run: {
          dir: "run",
          params: { op: "pow", domain: "int", modulus: "257", matrixB: "", exponent: "10", outputFormat: "report" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Under composite moduli like $m=6$ or $m=26$, columns consisting only of zero divisors ($2, 3, 4$) can still span an invertible matrix as long as $\\gcd(\\det(A), m) = 1$.",
      "The custom bracket parser avoids `JSON.parse`, preserving exact `BigInt` precision beyond 53-bit IEEE-754 integers.",
      "Over $\\mathbb{Z}$, only unimodular matrices with $\\det(A) = \\pm 1$ have integer inverses; use `rref` for rational solutions.",
    ],
    aka: [
      "Modular Matrix Calculator", "Matrix Inverse Modulo m", "Matrix Determinant BigInt",
      "Composite Modulus Matrix Inverse", "GF(2) Matrix Algebra", "Row Reduced Echelon Form",
      "RREF Calculator", "Matrix Power Mod m", "Hill Cipher Matrix Solver",
      "SLn(Z) Unimodular Reduction", "Bareiss Determinant", "Exact Integer Matrix", "matrixModCalc",
    ],
  },

  eccPointCompress: {
    what: "SEC 1 v2.0 bidirectional elliptic curve point compression (02/03‖x) and Tonelli-Shanks decompression (04‖x‖y) across SM2 (sm2p256v1), NIST P-192/224/256/384/521, secp256k1, and Brainpool P256r1/P384r1/P512r1.",
    principle: "On a prime-field Weierstrass curve $E(\\mathbb{F}_p): y^2 \\equiv x^3 + ax + b \\pmod p$, each valid $x$ corresponds to at most two opposite $y$ values, $y$ and $p - y$. Since odd primes $p$ make one even and one odd, storing only $x$ plus the parity prefix byte (`0x02` for even $y$, `0x03` for odd $y$) halves the point encoding size.\n\nCompression (`encode`) verifies $0 \\le x, y < p$, the curve equation, and $[n]P = \\mathcal{O}$. Decompression (`decode`) handles both the $p \\equiv 3 \\pmod 4$ fast path and full **Tonelli-Shanks** square roots for general odd primes such as NIST P-224 ($p \\equiv 1 \\pmod 4$), strictly rejecting out-of-range $x \\ge p$ or non-quadratic-residue inputs.",
    formulas: [
      { tex: "y^2 \\equiv x^3 + a x + b \\pmod{p}, \\qquad \\text{prefix} = \\mathtt{0x02} + (y \\bmod 2)", caption: "SEC 1 v2.0 compressed point parity encoding" },
      { tex: "\\left(\\frac{x^3+ax+b}{p}\\right) = 1 \\implies y^2 \\equiv x^3+ax+b \\pmod p \\;(\\text{Tonelli-Shanks})", caption: "Legendre quadratic-residue verification and modular square root congruence" },
    ],
    usage: "Select the named curve in `curve`. In `encode` direction, provide uncompressed `04||x||y`, raw `x||y`, or comma-separated `x,y` to obtain canonical `02/03||x`. In `decode` direction, provide compressed `02/03||x` to recover `04||x||y`. Default `outputFormat=\"hex\"` returns the canonical hex string ready for roundtrips; `report` and `json` show full coordinates.",
    examples: [
      {
        in: "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0",
        param: "encode, curve=sm2p256v1, outputFormat=hex",
        out: "0232c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7",
        desc: "Compress GB/T 32918.5 sm2p256v1 base point G to 33-byte 02||x",
        run: {
          dir: "encode",
          params: { curve: "sm2p256v1", outputFormat: "hex" },
          match: "exact",
        },
      },
      {
        in: "02b70e0cbd6bb4bf7f321390b94a03c1d356c21122343280d6115c1d21",
        param: "decode, curve=p224, outputFormat=hex",
        out: "04b70e0cbd6bb4bf7f321390b94a03c1d356c21122343280d6115c1d21bd376388b5f723fb4c22dfe6cd4375a05a07476444d5819985007e34",
        desc: "Decompress NIST P-224 base point G via Tonelli-Shanks (p ≡ 1 (mod 4))",
        run: {
          dir: "decode",
          params: { curve: "p224", outputFormat: "hex" },
          match: "exact",
        },
      },
    ],
    tips: [
      "NIST P-521 coordinates require 66 bytes (`ceil(521/8)`), making compressed points 67 bytes and uncompressed `04||x||y` points 133 bytes.",
      "Decompression rejects any compressed x whose cubic RHS is a quadratic non-residue mod p, protecting against invalid-curve points.",
    ],
    aka: [
      "ECC Point Compression", "EC Point Decompression", "SEC 1 Point Codec",
      "Tonelli-Shanks Curve Decompress", "SM2 Public Key Compression", "NIST P-224 Decompress",
      "secp256k1 Point Compression", "Brainpool Point Compression", "02 03 04 Point Converter",
      "EC Public Key Validator", "Weierstrass Point Codec", "eccPointCompress",
    ],
  },

  keyFormatConvert: {
    what: "Auto-detecting asymmetric key converter across PEM, DER (hex/Base64/bytes), JWK JSON (RFC 7517), and Raw hex for RSA, SM2, P-256/384/521, secp256k1, Ed25519, and X25519.",
    principle: "Cryptographic toolchains represent the same asymmetric key across multiple encodings:\n- **PEM (RFC 7468)** and **DER (ITU-T X.690 ASN.1)**: `PUBLIC KEY` (SPKI, RFC 5280), `PRIVATE KEY` (PKCS#8, RFC 5208 / RFC 5958), `RSA PRIVATE/PUBLIC KEY` (PKCS#1, RFC 8017), `EC PRIVATE KEY` (SEC 1, RFC 5915), and X.509 `CERTIFICATE` public-key extraction.\n- **JWK (RFC 7517 / RFC 7518 / RFC 8037)**: unpadded Base64url JSON parameters (`n/e/d/p/q/dp/dq/qi` for RSA, `crv/x/y/d` for EC, `crv/x/d` for OKP).\n- **Raw Hex**: SEC 1 public points (`04||x||y`, `02/03||x`) or scalars for EC/SM2, and 32-byte keys (or 64-byte `seed||pub`) for Ed25519/X25519.\n\nEach conversion checks structural integrity and keypair consistency ($p \\cdot q = n$, $[d]G = (x,y)$, Ed25519 derived public key match) and emits OpenSSL-compatible ASN.1 encodings.",
    formulas: [
      { tex: "\\text{SPKI} = \\text{SEQ}\\{\\text{AlgId}(\\text{oid}, \\text{curve}),\\; \\text{BIT STRING}(K_{\\text{pub}})\\}", caption: "SubjectPublicKeyInfo and PKCS#8 container layout" },
      { tex: "\\text{Base64url}(v) = \\mathrm{Base64}_{\\text{url}}(v)\\text{ without }\\mathtt{=}", caption: "RFC 7517 / RFC 7518 JWK coordinate encoding" },
    ],
    usage: "Paste or drop a PEM block, DER hex/Base64/bytes, JWK JSON, X.509 certificate, or raw hex key, then pick `targetFormat`. Optionally override `keyStructure` (`pkcs8`, `pkcs1`, `sec1`, or `spki` to derive the public key from a private key). When importing unlabelled raw hex scalars or 32-byte OKP keys, specify `ecCurve` and `rawKeyKind`. Private-key conversions automatically mark output `sensitive: true`.",
    examples: [
      {
        in: "302a300506032b6570032100d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
        param: "targetFormat=pem, keyStructure=auto",
        out: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\n-----END PUBLIC KEY-----",
        desc: "Convert an RFC 8032 Ed25519 SPKI DER hex public key into standard PEM PUBLIC KEY",
        run: {
          dir: "run",
          params: { targetFormat: "pem", keyStructure: "auto", ecCurve: "auto", rawKeyKind: "auto", outputMode: "value" },
          match: "exact",
        },
      },
      {
        in: "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0",
        param: "targetFormat=jwk, ecCurve=sm2p256v1",
        out: "\"crv\": \"SM2\"",
        desc: "Convert a 65-byte uncompressed SM2 point into a JWK JSON object",
        run: {
          dir: "run",
          params: { targetFormat: "jwk", keyStructure: "auto", ecCurve: "sm2p256v1", rawKeyKind: "auto", outputMode: "value" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Ed25519 and X25519 private seeds and public keys are both 32 bytes; always set `rawKeyKind` to `public` or `private` when converting bare 32-byte OKP hex.",
      "Use `keyStructure=\"spki\"` on any private key input to extract and re-encode its public key safely across PEM/DER/JWK/raw formats.",
    ],
    aka: [
      "Key Format Converter", "PEM to DER", "PEM to JWK", "JWK to PEM", "RFC 7517 Converter",
      "PKCS8 to PKCS1", "SEC1 to PKCS8", "SM2 Key Converter", "Ed25519 Key Format",
      "X25519 JWK Converter", "OpenSSL Key Interop", "X509 SPKI Extractor", "keyFormatConvert",
    ],
  },

  sm9KeyEncaps: {
    what: "GM/T 0044.4-2016 §6 & GM/T 0044.5-2016 SM9 identity-based Key Encapsulation Mechanism (KEM): encapsulate a session key K and G1 ciphertext C from recipient ID_B and master public key Ppub_e, and decapsulate with de_B.",
    principle: "SM9 KEM allows a sender to establish a shared secret key $K$ of arbitrary positive byte length $klen$ to recipient $ID_B$ using only $ID_B$ and the KGC master encryption public key $P_{pub\\text{-}e} \\in \\mathbb{G}_1$:\n- **Encapsulate (`encode`)**: computes $Q_B = [H_1(ID_B \\parallel h_{id}, N)]P_1 + P_{pub\\text{-}e} \\in \\mathbb{G}_1$, draws $r \\in [1, N-1]$ via `randSource.randomBytes`, evaluates $C = [r]Q_B$ and $w = e(P_{pub\\text{-}e}, P_2)^r \\in \\mathbb{G}_T$, and derives $K = \\mathrm{KDF}(C \\parallel w \\parallel ID_B, klen)$ using SM3.\n- **Decapsulate (`decode`)**: recipient B validates $C \\in \\mathbb{G}_1 \\setminus \\{\\mathcal{O}\\}$ (field range, curve equation $y^2=x^3+5$, and subgroup check $[N]C = \\mathcal{O}$), computes $w' = e(C, de_B)$, and recovers $K' = \\mathrm{KDF}(C \\parallel w' \\parallel ID_B, klen)$.",
    formulas: [
      { tex: "Q_B = [H_1(ID_B \\parallel h_{id}, N)]P_1 + P_{pub\\text{-}e}, \\quad C = [r]Q_B, \\quad w = e(P_{pub\\text{-}e}, P_2)^r", caption: "GM/T 0044.4-2016 §6.1 SM9 KEM encapsulation" },
      { tex: "w' = e(C, de_B) = e([r]Q_B, [k_e t_1^{-1}]P_2) = w, \\quad K = \\mathrm{KDF}(C \\parallel w \\parallel ID_B, klen)", caption: "R-ate bilinear pairing identity and SM3 KDF" },
    ],
    usage: "In `encode` mode, supply `masterPub` (G1 `Ppub_e`), recipient `uid`, `hid` (default `03`), and `klen` in bytes; leave `fixedR` blank for CSPRNG sampling via `randSource.randomBytes`, or supply a fixed scalar for KAT reproduction. In `decode` mode, pass ciphertext `C` (65B `04||x||y` or 64B `x||y`) as main input and recipient `userPriv` (`de_B` G2 point) to recover `K'`. Private keys and output keys are marked `sensitive: true`.",
    examples: [
      {
        in: "",
        param: "encode, GM/T 0044.5 KEM vector (uid=Bob, klen=32)",
        out: "K (32B)  = 4ff5cf86d2ad40c8f4bac98d76abdbde0c0e2f0a829d3f911ef5b2bce0695480",
        desc: "GM/T 0044.5-2016 KEM official test vector (byte-exact C and K)",
        run: {
          dir: "encode",
          params: {
            masterPub: "04787ed7b8a51f3ab84e0a66003f32da5c720b17eca7137d39abc66e3c80a892ff769de61791e5adc4b9ff85a31354900b202871279a8c49dc3f220f644c57a7b1",
            uid: "Bob",
            hid: "03",
            klen: 32,
            fixedR: "000074015f8489c01ef4270456f9e6475bfb602bde7f33fd482ab4e3684a6722",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "041edee2c3f465914491de44cefb2cb434ab02c308d9dc5e2067b4fed5aaac8a0f1c9b4c435eca35ab83bb734174c0f78fde81a53374aff3b3602bbc5e37be9a4c",
        param: "decode, GM/T 0044.5 KEM vector de_B",
        out: "解封装密钥 K' (32B) = 4ff5cf86d2ad40c8f4bac98d76abdbde0c0e2f0a829d3f911ef5b2bce0695480",
        desc: "Decapsulate ciphertext C with Bob's de_B to recover identical key K'",
        run: {
          dir: "decode",
          params: {
            uid: "Bob",
            klen: 32,
            userPriv: "0494736acd2c8c8796cc4785e938301a139a059d3537b6414140b2d31eecf41683115bae85f5d8bc6c3dbd9e5342979acccf3c2f4f28420b1cb4f8c0b59a19b1587aa5e47570da7600cd760a0cf7beaf71c447f3844753fe74fa7ba92ca7d3b55f27538a62e7f7bfb51dce08704796d94c9d56734f119ea44732b50e31cdeb75c1",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "In SM9 KDF, `C` enters as the 64-byte `x||y` serialization (no `04` compression indicator), whereas wire transport commonly prefixes `04`; both 64B and 65B inputs are accepted.",
      "Subgroup validation `[N]C = O` prevents small-subgroup or invalid-curve fault injection on decapsulation.",
    ],
    aka: [
      "SM9 Key Encapsulation", "SM9 KEM", "GM/T 0044.4 KEM", "GM/T 0044.5 KEM",
      "GB/T 38635.4 Key Encapsulation", "SM9 Key Decapsulation", "SM9 WrapKey UnwrapKey",
      "Identity-Based KEM", "BN256 SM9 KEM", "Chinese Standard SM9 KEM",
      "SM9 Session Key Encapsulation", "sm9KeyEncaps",
    ],
  },

  sm9KeyExchange: {
    what: "GM/T 0044.3-2016 §6.1 & GM/T 0044.5-2016 SM9 two-party identity-based key exchange protocol computing R_A, R_B, pairing values g_1/g_2/g_3, shared key SK, and mutual confirmation tags S_B/S_1/S_A/S_2.",
    principle: "Initiator A ($ID_A, de_A$) and Responder B ($ID_B, de_B$) run an authenticated pairing-based key agreement over BN256:\n1. A samples $r_A \\in [1, N-1]$ and computes $R_A = [r_A]Q_B$;\n2. B validates $R_A \\in \\mathbb{G}_1$, samples $r_B \\in [1, N-1]$, computes $R_B = [r_B]Q_A$, $g_1 = e(R_A, de_B)$, $g_2 = e(P_{pub\\text{-}e}, P_2)^{r_B}$, $g_3 = g_1^{r_B}$, derives $SK_B$, and optionally computes confirmation hash $S_B$ (`0x82`);\n3. A validates $R_B \\in \\mathbb{G}_1$, computes $g_1', g_2', g_3'$, verifies $S_1 = S_B$, derives $SK_A = SK_B$, and sends $S_A$ (`0x83`) for B to verify $S_2 = S_A$.\n\nWhen `fixedRA`/`fixedRB` are omitted, ephemeral scalars are sampled via `randSource.randomBytes`.",
    formulas: [
      { tex: "g_1 = e(R_A, de_B) = e(P_{pub\\text{-}e}, P_2)^{r_A}, \\quad g_2 = e(P_{pub\\text{-}e}, P_2)^{r_B} = e(R_B, de_A), \\quad g_3 = e(P_{pub\\text{-}e}, P_2)^{r_A r_B}", caption: "Bilinear GT agreement invariants across initiator A and responder B" },
      { tex: "SK = \\mathrm{KDF}(ID_A \\parallel ID_B \\parallel R_A \\parallel R_B \\parallel g_1 \\parallel g_2 \\parallel g_3, klen)", caption: "GM/T 0044.3-2016 session key derivation and key-confirmation hashes S_B/S_1, S_A/S_2" },
    ],
    usage: "Enter `masterPub`, `privA`, `privB`, `idA`, `idB`, and session key length `klen` in bytes. Leave `fixedRA` and `fixedRB` empty to sample fresh ephemeral scalars via `randSource.randomBytes`, or provide 32-byte scalars to reproduce standard test vectors. Enable `confirm` to check mutual hashes $S_B/S_1/S_A/S_2$.",
    examples: [
      {
        in: "",
        param: "GM/T 0044.5 Key Exchange vector (Alice↔Bob, klen=16, mutual confirmation)",
        out: "协商密钥 SK (16B) = 68b20d3077ea6e2b825315836fdbc633",
        desc: "GM/T 0044.5-2016 Key Exchange official test vector (byte-exact SK and S_B/S_A)",
        run: {
          dir: "run",
          params: {
            masterPub: "049174542668e8f14ab273c0945c3690c66e5dd09678b86f734c4350567ed0628354e598c6bf749a3dacc9fffedd9db6866c50457cfc7aa2a4ad65c3168ff74210",
            privA: "044c5ec9c8ca8deba238cc3e500458f5147911f2251a4bd0aa903bb5f8d5fd23b40360dbbdd69a05730775bb3f8ad799cc571dcb883d417b8d239302bd90097c6b21f05a64f659287400f2d20272329f2a80eb60767c9ff9d23ce8046af5c950d068afffd503c768a765731f62fc3cb7b7705456d40830e868cc17a7f951855678",
            privB: "04713e27fb1c09a61a0862654578d4a6450e1493efec23db0f7c428b99ddfddde80d9c3b422aebb8abfc847d8aab1348b6f96f103dcedcd7a5dc9071036706af2283f7ced774b11e44d56fd48137e97ac751bdf497e442dcfead9411998293a4d9011d5e966fedb249e02f1a539e362c42cd9e70d0ce83f33de494583f6dd04276",
            idA: "Alice",
            idB: "Bob",
            hid: "03",
            klen: 16,
            fixedRA: "005879dd1d51e175946f23b1b41e93ba31c584ae59a426ec1046a4d03b06c8",
            fixedRB: "00018b98c44bef9f8537fb7d071b2c928b3bc65bd3d69e1eee213564905634fe",
            confirm: true,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "The published standard PDF prints `hid=02` in the narrative line of A1/B1 as a known erratum, while the immediately following `H1` digests and keys (`...0014`, `...2716`) actually use `hid=03`.",
      "Always validate received ephemeral points $R_A, R_B \\in \\mathbb{G}_1 \\setminus \\{\\mathcal{O}\\}$ before pairing.",
    ],
    aka: [
      "SM9 Key Exchange", "SM9 Key Agreement", "GM/T 0044.3 Key Exchange",
      "GM/T 0044.5 Key Exchange", "GB/T 38635.3 Key Exchange", "SM9 Authenticated KEP",
      "SM9 Key Confirmation S1 S2", "Two-Party SM9 Key Exchange", "BN256 Pairing Key Exchange",
      "Identity-Based Key Agreement", "SM9 KEX", "sm9KeyExchange",
    ],
  },
};
