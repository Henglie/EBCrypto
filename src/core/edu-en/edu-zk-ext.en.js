// English edu shard: CDS94 Sigma AND/OR composition proof/verify and
// Bulletproofs single-value inner-product range proof/verify.
// Pure data, no imports, no side effects.
export default {
  "sigmaComposeProof": {
    "what": "**Sigma Composition Proof (AND / OR)** implements Cramer–Damgård–Schoenmakers (CRYPTO 1994) disjunctive (OR) and conjunctive (AND) proofs of discrete-logarithm knowledge via the Fiat–Shamir transform over `P256-SHA256` and `ristretto255-SHA512`. It exports separate public `statement.json` and `proof.json` artifacts without leaking secret scalars or which OR branch was known.",
    "principle": "Over a prime-order group $\\mathbb{G}$ of order $q$ with base generator $G$ and public keys $Y_1, Y_2 \\in \\mathbb{G} \\setminus \\{O\\}$, let the domain-separated challenge be $c = H_{\\text{scalar}}(\\text{profile}, G, Y_1, Y_2, T_1, T_2, \\text{context})$ derived via RFC 9380 `HashToScalar`:\n\n1. **OR Mode (1-of-2 Witness-Indistinguishable Proof)**: The prover holds only one secret scalar $x_b$ ($Y_b = x_b G$) and the peer public key $Y_{3-b}$. For the real branch, pick nonzero $k \\in [1, q-1]$ and compute $T_b = kG$. For the unknown branch, sample $(c_{\\text{sim}}, r_{\\text{sim}}) \\in \\mathbb{Z}_q^2$ and run the CDS94 simulator $T_{3-b} = r_{\\text{sim}} G + c_{\\text{sim}} Y_{3-b}$. After computing the master challenge $c$, set $c_b = (c - c_{\\text{sim}}) \\bmod q$ and $r_b = (k - c_b x_b) \\bmod q$, outputting $(T_1, T_2, c_1, c_2, r_1, r_2)$. Because simulated and real transcripts share identical distributions, the verifier learns nothing about which branch the prover knows.\n\n2. **AND Mode (Parallel Conjunction Proof)**: Holding both $x_1, x_2 \\in [1, q-1]$, the prover commits $T_1 = k_1 G$, $T_2 = k_2 G$, binds both to a single master challenge $c$, and outputs $r_1 = (k_1 - c x_1) \\bmod q$ and $r_2 = (k_2 - c x_2) \\bmod q$.\n\n3. **Security Boundaries**: `witness1`, `witness2`, and `nonceSeed` are marked `sensitive: true` and never persisted automatically. Leave `nonceSeed` blank in production to use the shared `randSource`. Discrete-log witness secrecy is not post-quantum under Shor's algorithm, and non-interactive soundness relies on the Random Oracle Model (ROM).",
    "usage": "Enter an optional UTF-8 public `context` (at most 4096 bytes) as primary input. Select `mode` (`or` or `and`) and `suite` (`P256-SHA256` uses 33-byte compressed SEC 1 points and 32-byte **big-endian** scalars; `ristretto255-SHA512` uses 32-byte canonical points and 32-byte **little-endian** scalars).\n\n- **OR mode**: provide **exactly one** witness (`witness1` with `publicKey2`, or `witness2` with `publicKey1`); supplying both witnesses is rejected.\n- **AND mode**: provide both `witness1` and `witness2`; any supplied `publicKey1`/`publicKey2` is checked for exact consistency.\n\n```text\nmode: or\nsuite: P256-SHA256\ncontext: lower-boundary\nwitness1: 0000000000000000000000000000000000000000000000000000000000000001\npublicKey2: 037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978\n```",
    "formulas": [
      {
        "tex": "T_{\\text{sim}} = r_{\\text{sim}} G + c_{\\text{sim}} Y_{\\text{sim}},\\quad c_{\\text{real}} = (c - c_{\\text{sim}}) \\bmod q,\\quad r_{\\text{real}} = (k - c_{\\text{real}} x_{\\text{real}}) \\bmod q",
        "caption": "CDS94 OR simulation on the unknown branch and real response on the witnessed branch"
      },
      {
        "tex": "c_1 + c_2 \\equiv H_{\\text{scalar}}(\\text{profile}, G, Y_1, Y_2, T_1, T_2, \\text{context}) \\pmod q",
        "caption": "Fiat–Shamir master challenge split binding both branches and context"
      }
    ],
    "examples": [
      {
        "in": "lower-boundary",
        "param": "mode=or, suite=P256-SHA256, witness1=00..01(32B BE), publicKey2=037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978, nonceSeed=01..01(32B)",
        "out": "CDS94-Sigma-OR-P256-SHA256-v1",
        "desc": "Generates a 1-of-2 P-256 OR proof using branch-1 scalar x1=1 and branch-2 public key Y2=2G without exporting x1 or branch index",
        "run": {
          "dir": "run",
          "params": {
            "mode": "or",
            "suite": "P256-SHA256",
            "witness1": "0000000000000000000000000000000000000000000000000000000000000001",
            "witness2": "",
            "publicKey1": "",
            "publicKey2": "037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978",
            "nonceSeed": "0101010101010101010101010101010101010101010101010101010101010101"
          },
          "match": "contains"
        }
      }
    ],
    "tips": [
      "Never reuse a fixed `nonceSeed` with real secrets; leaving it empty draws a fresh 32-byte seed from the shared random source with domain-separated expansion.",
      "P-256 scalars are 32-byte big-endian hex (33-byte compressed SEC 1 points), whereas ristretto255 scalars are 32-byte little-endian hex (32-byte canonical points).",
      "The `CDS94-Sigma-OR/AND-<suite>-v1` profiles specify an explicit domain-separated format and do not claim wire compatibility with arbitrary third-party formats.",
      "References: Cramer, Damgård, Schoenmakers (CRYPTO 1994); Damgård, On Σ-protocols (CPT 2010); RFC 9380."
    ],
    "aka": [
      "Sigma Composition Proof",
      "CDS94 Proof",
      "Sigma OR Proof",
      "Sigma AND Proof",
      "Witness Indistinguishable Proof",
      "Proof of Partial Knowledge",
      "Disjunctive Sigma NIZK",
      "Conjunctive Sigma NIZK",
      "1-of-2 Discrete Log Proof",
      "sigmaComposeProof",
      "CDS94 Fiat Shamir",
      "Sigma组合证明",
      "见证不可区分证明"
    ]
  },

  "sigmaComposeVerify": {
    "what": "**Verify Sigma Composition Proof (AND / OR)** independently checks a public `statement` and `proof` pair in separate input slots, verifying challenge splitting, curve group equations, and context binding with zero secret witness inputs.",
    "principle": "The verifier validates exact object schemas, `profile` consistency, canonical non-identity curve point encodings, and canonical scalar bounds, then recomputes the Fiat–Shamir challenge $c = H_{\\text{scalar}}(\\text{profile}, G, Y_1, Y_2, T_1, T_2, \\text{context})$:\n\n1. **OR Mode Verification**: Requires `proof` keys `(T1, T2, c1, c2, r1, r2)`, checks $(c_1 + c_2) \\bmod q \\stackrel{?}{=} c$, and verifies both symmetric equations $r_1 G + c_1 Y_1 \\stackrel{?}{=} T_1$ and $r_2 G + c_2 Y_2 \\stackrel{?}{=} T_2$. Verification reveals nothing about which branch holds the witness.\n\n2. **AND Mode Verification**: Requires `proof` keys `(T1, T2, r1, r2)` and verifies both $r_1 G + c Y_1 \\stackrel{?}{=} T_1$ and $r_2 G + c Y_2 \\stackrel{?}{=} T_2$ against the shared challenge $c$.\n\n3. **Strict Failure Contract**: Malformed JSON, unexpected fields, cross-mode mismatches, identity points, or non-canonical encodings throw an error; well-formed but mathematically invalid proofs return `{\"valid\":false,...}`.",
    "usage": "Import or paste `sigma-compose-statement.json` and `sigma-compose-proof.json` into the separate `statement` and `proof` slots (or paste the combined `{statement, proof}` JSON envelope into the primary input). Always confirm that `publicKey1`, `publicKey2`, and `context` match your intended statement.",
    "formulas": [
      {
        "tex": "(c_1 + c_2) \\bmod q \\stackrel{?}{=} c,\\quad r_1 G + c_1 Y_1 \\stackrel{?}{=} T_1,\\quad r_2 G + c_2 Y_2 \\stackrel{?}{=} T_2",
        "caption": "Three public verification checks for a CDS94 OR proof"
      },
      {
        "tex": "r_1 G + c Y_1 \\stackrel{?}{=} T_1 \\;\\wedge\\; r_2 G + c Y_2 \\stackrel{?}{=} T_2",
        "caption": "Parallel verification checks for a CDS94 AND proof"
      }
    ],
    "examples": [
      {
        "in": "{\"statement\":{\"profile\":\"CDS94-Sigma-OR-P256-SHA256-v1\",\"mode\":\"or\",\"suite\":\"P256-SHA256\",\"publicKey1\":\"036b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296\",\"publicKey2\":\"037cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978\",\"context\":\"lower-boundary\"},\"proof\":{\"T1\":\"03584272e9bede1434d3ce725820c5467d273aa4d62d358d928b9dc6500a9ab8a9\",\"T2\":\"028ec44655ad86d9d0c0da5ba27e6021750712dd30de0db9f4d473ef7690e77757\",\"c1\":\"8f3adbac2513f0af1ae3cd1726d88e857eb01869f46f9f4d6936cf86d25c7712\",\"c2\":\"596d68c987586b318177256f078eba11d62c961033093a35c5790980732987e9\",\"r1\":\"b80e63c8b7babe517826ee56d09195d618d6a8474984941dc713bbb251bd7669\",\"r2\":\"4c27daeaff75f35dcc9e76c82c2ae40997679ab4f5e8543b898f43319e714d1a\"}}",
        "param": "Dual-slot or JSON envelope input; no parameters",
        "out": "{\"valid\":true,\"profile\":\"CDS94-Sigma-OR-P256-SHA256-v1\",\"mode\":\"or\",\"suite\":\"P256-SHA256\"}",
        "desc": "Verifies a P-256 CDS94 OR proof using only public statement and proof data",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "An accepting OR verification never identifies which branch witness the prover holds; both branches are cryptographically indistinguishable.",
      "Modifying any byte of `c1`, `c2`, `r1`, `r2`, `publicKey1`, `publicKey2`, or `context` causes verification to return `valid:false`.",
      "Verification consumes zero randomness and requires no secrets; submitting an AND proof against an OR statement (or vice versa) throws immediately."
    ],
    "aka": [
      "Verify Sigma Composition Proof",
      "CDS94 Verifier",
      "Sigma OR Verify",
      "Sigma AND Verify",
      "Witness Indistinguishable Verify",
      "Disjunctive Proof Verification",
      "Conjunctive Proof Verification",
      "sigmaComposeVerify",
      "Verify Partial Knowledge",
      "CDS94 Check",
      "Sigma组合证明验证",
      "CDS94验证"
    ]
  },

  "bulletproofRangeProve": {
    "what": "**Bulletproofs Range Proof** is a transparent, clean-room Ristretto255 single-value inner-product range proof based on Bünz et al. (IEEE S&P 2018), under explicit profile `Bulletproofs-Ristretto255-SHA512-v1`. It proves that a Pedersen commitment $V = vB + \\gamma B_{\\text{blinding}}$ hides an integer $0 \\le v < 2^n$ ($n \\in \\{8, 16, 32, 64\\}$) with $O(\\log_2 n)$ proof size.",
    "principle": "The protocol reduces the range statement $v \\in [0, 2^n)$ into a single inner-product relation and compresses it recursively in $\\log_2 n$ halving rounds without any trusted setup:\n\n1. **Deterministic Orthogonal Generators & Bit Decomposition**: Derives nothing-up-my-sleeve generators $B_{\\text{blinding}}$ and $\\mathbf{G}, \\mathbf{H} \\in \\mathbb{G}^n$ via RFC 9380 `hash_to_ristretto255`. Decomposes $v$ into bits $\\mathbf{a}_L \\in \\{0,1\\}^n$ and $\\mathbf{a}_R = \\mathbf{a}_L - \\mathbf{1}^n$, expressing $0 \\le v < 2^n$ via $\\langle \\mathbf{a}_L, \\mathbf{2}^n \\rangle = v$, $\\mathbf{a}_L \\circ \\mathbf{a}_R = \\mathbf{0}$, and $\\mathbf{a}_L - \\mathbf{1} - \\mathbf{a}_R = \\mathbf{0}$.\n\n2. **Blinded Polynomial Commitments**: After committing to $(A, S)$, a rolling domain-separated SHA-512 Fiat–Shamir transcript yields challenges $(y, z)$. The prover forms linear vector polynomials $\\mathbf{l}(X) = (\\mathbf{a}_L - z\\mathbf{1}) + \\mathbf{s}_L X$, $\\mathbf{r}(X) = \\mathbf{y}^n \\circ (\\mathbf{a}_R + z\\mathbf{1} + \\mathbf{s}_R X) + z^2 \\mathbf{2}^n$ and quadratic polynomial $t(X) = \\langle \\mathbf{l}(X), \\mathbf{r}(X) \\rangle = t_0 + t_1 X + t_2 X^2$, commits $(T_1, T_2)$, and opens $(\\hat{t}, \\tau_x, \\mu)$ at challenge $x$.\n\n3. **Logarithmic Inner-Product Argument (IPA)**: Using challenge $w$ to set $Q = wB$, the prover executes $k = \\log_2 n$ halving rounds outputting cross-term points $(L_j, R_j)_{j=0}^{k-1}$ and final scalars $(a, b)$. Total payload is $4 + 2\\log_2 n$ points and $5$ scalars (672 bytes for $n=64$), exporting neither $v$ nor $\\gamma$.",
    "usage": "Place any optional UTF-8 public `context` (at most 4096 bytes) in the primary input—never put secret `value` there. In the sensitive parameters panel, pick `bitLength` (`8`, `16`, `32`, or `64`), enter secret integer `value` ($0 \\le v < 2^n$), and optionally specify `blinding` (32-byte little-endian hex; blank = secure random) or `nonceSeed` (32-byte hex for test reproduction; blank = secure random). Exports separate `bulletproof-range-statement.json` and `bulletproof-range-proof.json` files.\n\n```text\nbitLength: 8\nvalue: 1\nblinding: efcdab89674523e1acef0d7c3301000000000000000000000000000000000000\ncontext: bp8-val1\n```",
    "formulas": [
      {
        "tex": "V = v B + \\gamma B_{\\text{blinding}},\\qquad 0 \\le v < 2^n,\\quad n \\in \\{8, 16, 32, 64\\}",
        "caption": "Pedersen commitment to secret value v and target bit-width range"
      },
      {
        "tex": "t(x) = \\langle \\mathbf{l}(x), \\mathbf{r}(x) \\rangle,\\quad \\delta(y,z) = (z - z^2)\\langle \\mathbf{1}^n, \\mathbf{y}^n \\rangle - z^3\\langle \\mathbf{1}^n, \\mathbf{2}^n \\rangle",
        "caption": "Blinded inner-product polynomial and verifier-computable offset"
      },
      {
        "tex": "|\\pi| = (4 + 2\\log_2 n)\\cdot 32\\,\\text{B} + 5\\cdot 32\\,\\text{B} = O(\\log_2 n)",
        "caption": "Logarithmic Bulletproofs payload size (672 bytes for a 64-bit range)"
      }
    ],
    "examples": [
      {
        "in": "bp8-val1",
        "param": "bitLength=8, value=1, blinding=efcdab89674523e1acef0d7c3301000000000000000000000000000000000000, nonceSeed=a2..a2(32B)",
        "out": "ae97b875004c76513e991b0f4159f3c5cdb2e754ed8853cdf5986191d4bb2c25",
        "desc": "Produces an 8-bit commitment V and 3-round inner-product range proof for v=1 with deterministic test seed",
        "run": {
          "dir": "run",
          "params": {
            "bitLength": "8",
            "value": "1",
            "blinding": "efcdab89674523e1acef0d7c3301000000000000000000000000000000000000",
            "nonceSeed": "a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2"
          },
          "match": "contains"
        }
      }
    ],
    "tips": [
      "This clean-room profile (`Bulletproofs-Ristretto255-SHA512-v1`) uses a length-prefixed SHA-512 transcript and RFC 9380 generators; it does **not** claim wire compatibility with Dalek Rust Merlin/Strobe128 proofs.",
      "Transparent setup does not imply post-quantum security: Pedersen commitments are perfectly hiding, while binding and range soundness rely on the classical discrete-logarithm assumption.",
      "64-bit proving in pure JavaScript takes a few hundred milliseconds, so auto-run is disabled; click Run explicitly when ready.",
      "All secret parameters (`value`, `blinding`, `nonceSeed`) are flagged `sensitive: true` and never auto-cached. Reference: Bünz et al., IEEE S&P 2018 (ePrint 2017/1066)."
    ],
    "aka": [
      "Bulletproofs Range Proof",
      "Bulletproofs Prover",
      "Ristretto255 Bulletproofs",
      "Zero Knowledge Range Proof",
      "Inner Product Range Proof",
      "Pedersen Range Proof",
      "Confidential Transaction Proof",
      "Transparent Range Proof",
      "bulletproofRangeProve",
      "Logarithmic Range Proof",
      "IPA Range Proof",
      "Bulletproofs范围证明",
      "子弹证明"
    ]
  },

  "bulletproofRangeVerify": {
    "what": "**Verify Bulletproofs Range Proof** takes a public `statement` (Pedersen commitment $V$, bit width $n$, and `context`) and `proof` in separate slots, verifying via polynomial evaluation and a single expanded multi-scalar inner-product check that the hidden value lies in $[0, 2^n)$ without knowing $v$ or $\\gamma$.",
    "principle": "After checking `profile`, `bitLength` ($\\in \\{8, 16, 32, 64\\}$), exact $L/R$ length $\\log_2 n$, and canonical Ristretto255 point and scalar encodings, the verifier replays the SHA-512 transcript to reconstruct challenges $(y, z, x, w, u_0, \\dots, u_{k-1})$:\n\n1. **Polynomial Evaluation Check**: Computes $\\delta(y, z)$ and verifies the Pedersen linear relation:\n$$(\\hat{t} - \\delta(y, z)) B + \\tau_x B_{\\text{blinding}} - z^2 V - x T_1 - x^2 T_2 \\stackrel{?}{=} O$$\n\n2. **Single Multi-Scalar Inner-Product Verification**: Expands the $k = \\log_2 n$ halving challenges into $n$ generator weights $s_i = \\prod_{j=0}^{k-1} u_j^{b(i,j)}$ (with $s_i^{-1} = s_{n-1-i}$) and evaluates one combined Strauss–Shamir multi-scalar multiplication over all $4 + 2\\log_2 n + 2n$ points for fast verification:\n$$A + xS - \\mu B_{\\text{blinding}} + (\\hat{t} - ab)w B + \\sum_{j=0}^{k-1}(u_j^2 L_j + u_j^{-2} R_j) + \\sum_{i=0}^{n-1}(-z - a s_i)G_i + \\sum_{i=0}^{n-1}\\bigl(z + z^2 y^{-i}2^i - b s_i^{-1} y^{-i}\\bigr)H_i \\stackrel{?}{=} O$$",
    "usage": "Import or paste `bulletproof-range-statement.json` and `bulletproof-range-proof.json` into the separate `statement` and `proof` input slots (or paste the `{statement, proof}` JSON envelope into the primary input). Valid proofs return `{\"valid\":true,\"profile\":\"Bulletproofs-Ristretto255-SHA512-v1\",\"bitLength\":n}`.",
    "formulas": [
      {
        "tex": "\\hat{t} B + \\tau_x B_{\\text{blinding}} \\stackrel{?}{=} z^2 V + \\delta(y,z) B + x T_1 + x^2 T_2",
        "caption": "Polynomial evaluation consistency check (Bünz et al. 2018 eq. 65)"
      },
      {
        "tex": "s_i = \\prod_{j=0}^{\\log_2 n - 1} u_j^{b(i,j)},\\qquad s_i^{-1} = s_{n-1-i}",
        "caption": "O(n) expanded inner-product folding weights for single-MSM verification"
      }
    ],
    "examples": [
      {
        "in": "{\"statement\":{\"profile\":\"Bulletproofs-Ristretto255-SHA512-v1\",\"bitLength\":8,\"commitment\":\"ae97b875004c76513e991b0f4159f3c5cdb2e754ed8853cdf5986191d4bb2c25\",\"context\":\"bp8-val1\"},\"proof\":{\"A\":\"e807bf4495e5528dbc9898f6cd89bc47c4a370c2d467621db568f149b8c50207\",\"S\":\"961ff23376ddd6083db74d578bcb29b1284f4c6bc86a9508a9ab397b97acae24\",\"T1\":\"6e0cbe403f1adf4e62a4b8b4c663e4adf3e436e537002a30cc736e19da376307\",\"T2\":\"9af0a04cd2fb38c4aa8ab7e0dec5034894fb63a2fc8f0155ff06a4188426107c\",\"tau_x\":\"a77f5404c4a9dac537fa436c13bb6c73588aa353e4c406664498d38204ce600f\",\"mu\":\"b9eec6fe8e5fb5369938a3d60f74334aee2362788d30209ddec26695879d8c0f\",\"t_hat\":\"779cd79fb03896d24f8e10adbb5a892aee8b7b3463507d1152443af56390d20a\",\"L\":[\"da0aee5847ed453170eb52c7c7a3519acfd6413483d09808ae16f1b29901e50f\",\"5a911dbd597dd18706da34f8389f8f5b7cf1a79a03813be856710f3f40803d3b\",\"222df810a242e94c56f874ebfef4aebf00e9214c5590ddb2b76d71038714e10b\"],\"R\":[\"a25e591b6f2636704960ae6acb2787c9e98bf01ea27a57dc8d9ff26a8f87a650\",\"54ab2e53cc303df9ce1caf854e3137a26eb1826c87d265271b0533bafe97982d\",\"7c0d747bec09cb697f93c651ba2ff382877acee8546650b42a5101a8e9713f19\"],\"a\":\"b63de564be5057edbd686da933cd89d03b532acdeae5390f867a4cbcf0bc670e\",\"b\":\"0495ec8054c11507a3d81487ecc7157df344ff4f7ababcbc2d4ad9923648a409\"}}",
        "param": "Dual-slot or JSON envelope input; no parameters",
        "out": "{\"valid\":true,\"profile\":\"Bulletproofs-Ristretto255-SHA512-v1\",\"bitLength\":8}",
        "desc": "Independently verifies an 8-bit Bulletproofs range proof without secret value or blinding factor",
        "run": {
          "dir": "run",
          "params": {},
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Verification proves only that the hidden value in commitment $V$ lies in $[0, 2^n)$ under the stated context; applications must bind $V$ to their domain state.",
      "Tampering with any of $V, A, S, T_1, T_2, L_j, R_j, \\tau_x, \\mu, \\hat{t}, a, b$, or `context` returns `valid:false`; mismatched `bitLength` vs `L`/`R` length throws an error.",
      "Verifies only single-value `Bulletproofs-Ristretto255-SHA512-v1` proofs, not Dalek aggregated Merlin/Strobe128 binary proofs."
    ],
    "aka": [
      "Verify Bulletproofs Range Proof",
      "Bulletproofs Verifier",
      "Ristretto255 Range Verify",
      "Zero Knowledge Range Verify",
      "Inner Product Range Verifier",
      "Pedersen Range Verify",
      "Multi-Scalar Range Check",
      "bulletproofRangeVerify",
      "IPA Range Proof Verify",
      "Confidential Range Verifier",
      "Bulletproofs范围证明验证",
      "子弹证明验证"
    ]
  }
};
