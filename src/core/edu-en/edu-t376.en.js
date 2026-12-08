/*
 * Partial English edu shard for ML-DSA (FIPS 204) and SLH-DSA (FIPS 205).
 * Pure data, no imports or side effects.
 */
export default {
  mldsaKeyGen: {
    what: "ML-DSA key generation: NIST FIPS 204 (post-quantum signature derived from CRYSTALS-Dilithium) for ML-DSA-44/65/87, with optional fixed seed ξ.",
    principle:
      "ML-DSA (Module-Lattice-Based Digital Signature Algorithm) is NIST FIPS 204 (finalized 2024), derived from CRYSTALS-Dilithium and based on Module-LWE / Module-SIS over structured lattices.\n\n" +
      "Key generation expands seed ξ via SHAKE/SHA-3 (FIPS 204 §6.1) to derive $\\rho$ (public matrix seed), $K$ (signing randomness key), $tr$ (public-key hash), and secret vectors $s_1, s_2, t_0$. Public key pk = $\\rho \\| t_1$; private key sk = $\\rho \\| K \\| tr \\| s_1 \\| s_2 \\| t_0$.\n\n" +
      "ML-DSA-44/65/87 correspond to NIST security categories 2/3/5. Pure JS generation runs in milliseconds; ξ can be fixed for testing or left blank for random generation.",
    usage: "Choose parameter set (44/65/87) and optionally enter a 32-byte hex seed ξ (leave empty for random). Outputs pk and sk hex (downloadable).",
    examples: [
      { in: "(empty input)", param: "set=44, zeta=00112233…eeff (32B fixed)", out: "Set: ML-DSA-44 (k=4,l=4,η=2,τ=39,γ1=2^17,γ2=(q-1)/88,ω=80,β=78) / pk (1312 B) = 07414384…1917 / sk (2560 B) = 07414384…4fc0 / seed ξ = 00112233…eeff", desc: "Reproducible output for a fixed seed" },
    ],
    tips: [
      "Key sizes identify the set: ML-DSA-44 pk=1312B / sk=2560B / sig=2420B; 65 pk=1952B; 87 is largest.",
      "ML-DSA is deployed alongside classical signatures for post-quantum authentication.",
      "Security status (2026-12 verified): standardized ML-DSA-44/65/87 (FIPS 204) remain unbroken. The 2026 Lean-4-formalized $n^{O(\\log n)}$ structured-lattice quantum algorithm is purely asymptotic (over $2^{1000}$ quantum ops at practical sizes, no classical speedup); practical breaks targeted non-standardized candidates (such as withdrawn HAWK) or toy instances.",
      "Deployment guidance: consider classical + PQC hybrid signatures where transition policies require, and use constant-time, masked production implementations to protect secret vectors $s_1, s_2$ from timing/EM/ML-assisted side channels. Always use a CSPRNG for ξ in production.",
    ],
    aka: ["ml-dsa", "ml-dsa keygen", "mldsa keygen", "dilithium", "crystals-dilithium", "ml-dsa-44", "fips 204", "post-quantum signature", "pqc signature", "lattice signature keygen", "module lattice signature", "ml-dsa key pair", "ml-dsa-65", "ml-dsa-87"],
  },
  mldsaSign: {
    what: "ML-DSA signing: private key sk + message + context ctx → signature σ via hedged or deterministic Fiat-Shamir with aborts.",
    principle:
      "ML-DSA signs with Fiat-Shamir with aborts (FIPS 204 §5.3): hash the message to challenge c, compute candidate $z$ using $s_1, s_2$, and reject/retry if $\\|z\\|_\\infty$ or hint constraints fail. Challenge hash c̃ (32/48/64 B for 44/65/87) binds the proof.\n\n" +
      "Randomness mode: hedged (default, recommended in §5.4 against side channels) or deterministic rnd=0 (reproducible for KAT testing). Outputs rejection count, c̃, and hint count.\n\n" +
      "In addition to pure ML-DSA (Algorithm 2, `0x00 || |ctx| || ctx || M`), the optional `preHash` parameter implements FIPS 204 §5.4 Algorithm 4 (**HashML-DSA**):\n\n" +
      "$$M' = \\mathtt{01} \\mathbin{\\|} \\mathrm{I2OSP}(|\\mathrm{ctx}|, 1) \\mathbin{\\|} \\mathrm{ctx} \\mathbin{\\|} \\mathrm{OID}_{\\mathrm{DER}} \\mathbin{\\|} \\mathrm{PH}(M),$$\n\n" +
      "supporting `SHA-256` (32 B), `SHA-512` (64 B), `SHAKE128` (32 B), and `SHAKE256` (64 B) with exact 11-byte DER OIDs. Domain separation (`0x00` vs `0x01`) prevents cross-mode verification between pure and pre-hashed signatures.",
    usage: "Provide message (text/hex), private key sk (hex), optional context ctx (0–255 B), parameter set, optional `preHash` (`none` default for pure mode), and randomness mode (hedged or deterministic).",
    examples: [
      { in: "sample", param: "set=44, sk=(keygen output), rndMode=det", out: "Message M: 6 B (UTF-8) / rnd: 0000…0000 (deterministic) / Rejections: 3 (Fiat–Shamir with aborts) / Signature σ (2420 B) = …", desc: "Deterministic ACVP-style run" },
    ],
    tips: [
      "Signature sizes: 44 = 2420B, 65 = 3309B, 87 = 4627B.",
      "Rejection count reflects how many sampling rounds were needed before norm/hint bounds passed.",
      "ctx must match byte-for-byte (including empty vs non-empty) during verification.",
      "Security boundary: standardized FIPS 204 parameter sets remain unbroken, but production rejection sampling and polynomial arithmetic must be strictly constant-time and masked to avoid side-channel leakage of $s_1, s_2$ or masking vector $y$. Prefer hedged mode in production; pure JS here is for reference and testing.",
    ],
    aka: ["ml-dsa sign", "mldsa sign", "dilithium sign", "post-quantum signing", "fips 204 sign", "ml-dsa-44 sign", "lattice signing", "pqc sign", "fiat-shamir signature", "dilithium signature", "ml-dsa signing tool", "crystals-dilithium sign", "HashML-DSA", "HashML-DSA sign", "FIPS 204 Algorithm 4"],
  },
  mldsaVerify: {
    what: "ML-DSA verification: checks pk + message + signature σ (strict sigDecode, ‖z‖∞ and hint bounds, and c̃ recomputation).",
    principle:
      "ML-DSA verification (FIPS 204 §5.5) decodes σ, checks $\\|z\\|_\\infty < \\gamma_1 - \\beta$ and hint count ≤ ω, and recomputes challenge c̃ to compare byte-for-byte with the signature.\n\n" +
      "The parameter set must match the key and signature sizes. Reports length check, hint count, ‖z‖∞ bound, and explicit pass/fail reason.",
    usage: "Provide message, public key pk (hex), signature σ (hex), context ctx, matching parameter set, and matching `preHash` (`none` for pure ML-DSA or `SHA-256`/`SHA-512`/`SHAKE128`/`SHAKE256` for HashML-DSA Algorithm 5).",
    examples: [
      { in: "sample + ML-DSA-44 signature", param: "set=44, pk=(keygen output), sig=(sign output)", out: "Length: 2420/2420 B ✓ / hints: 65 / ‖z‖∞ = 130835 (limit γ1−β = 130994) / Verdict: ✓ Valid — c̃ matches", desc: "Real verification output" },
      { in: "Same signature with message sample2", param: "Same pk/set", out: "Verdict: ✗ Invalid — c̃ mismatch", desc: "Rejects tampered message" },
    ],
    tips: [
      "Distinguish signature length mismatch (wrong parameter set) from c̃ mismatch (message, ctx, or signature modified).",
      "A valid signature proves integrity under pk; key authenticity still relies on certificates or trust anchors.",
      "Always enforce full structural checks (sigDecode, norm bound, hint bound, and c̃ match).",
      "Security status (2026-12 verified): standardized FIPS 204 ML-DSA-44/65/87 remain unbroken and unaffected by 2026 asymptotic quantum bounds or non-standardized candidate breaks (such as HAWK).",
    ],
    aka: ["ml-dsa verify", "mldsa verify", "dilithium verify", "post-quantum verify", "fips 204 verify", "ml-dsa signature verification", "lattice verify", "pqc verify", "mldsa verification", "ml-dsa verify signature", "crystals-dilithium verify", "ml-dsa check", "HashML-DSA verify", "FIPS 204 Algorithm 5"],
  },
  slhdsaKeyGen: {
    what: "SLH-DSA key generation: NIST FIPS 205 (stateless hash-based signature derived from SPHINCS+) for SHA2-128s/128f/192s/256s with optional 3n-byte seed.",
    principle:
      "SLH-DSA (Stateless Hash-Based Digital Signature Algorithm, NIST FIPS 205, 2024) is a pure hash-tree signature scheme rather than a lattice scheme (unlike XMSS/LMS, SLH-DSA is stateless).\n\n" +
      "It combines WOTS+ chains (w=16, §8), FORS few-time trees (§9), and a hypertree of XMSS subtrees (§10.1) instantiated with SHA-2. Key generation expands a 3n-byte seed (SK.seed ‖ SK.PRF ‖ PK.seed) and builds the top-level $2^{\\text{treeHeight}}$ WOTS leaves.\n\n" +
      "Public keys are compact (2n = 32–64 B) and private keys are 4n = 64–128 B (SK.seed ‖ SK.PRF ‖ PK.seed ‖ PK.root, expanded from the 3n = 48–96 B seed). Variant 128f signs fast with 17088B signatures, while 128s produces smaller 7856B signatures.",
    usage: "Select parameter set (128f is fastest for interactive demos) and optional 3n-byte hex seed (leave empty for random). Outputs pk and sk hex.",
    examples: [
      { in: "(empty input)", param: "set=128f, seed=001122…eeff (48B fixed)", out: "Set: SLH-DSA-SHA2-128f (n=16,h=66,d=22,FORS_H=6,FORS_T=33) / pk (32 B) = 00112233…df49 / sk (64 B) = 00112233…df49", desc: "Reproducible for fixed 3n-byte seed" },
    ],
    tips: [
      "SLH-DSA has tiny public keys (32/48/64B) and large signatures (7.8KB–29KB), the opposite profile of ML-DSA.",
      "128s/192s/256s keygen and signing take seconds; use 128f for quick tests.",
      "Security status (2026-12 verified): SLH-DSA (FIPS 205) relies solely on SHA-2/SHAKE hash assumptions, remains completely unbroken at standardized parameters, and is immune to structured-lattice quantum bounds and algebraic lattice breaks (e.g., HAWK) — making it an essential crypto-agility backup alongside hybrid or composite transitions with Ed25519/ECDSA.",
      "Production guidance: enforce constant-time PRF handling and fault-injection countermeasures during signing.",
    ],
    aka: ["slh-dsa", "slh-dsa keygen", "slhdsa keygen", "sphincs+", "sphincs plus", "slh-dsa-128s", "slh-dsa-128f", "fips 205", "post-quantum hash signature", "hash-based signature", "stateless hash signature", "slh-dsa key generation", "sphincs+ keygen", "slh-dsa keypair"],
  },
  slhdsaSign: {
    what: "SLH-DSA signing: private key sk + message + context ctx → signature σ across FORS and the WOTS+ hypertree.",
    principle:
      "SLH-DSA signing (FIPS 205 §10.2, Alg 19/22) builds the domain-separated message $M' = \\texttt{0x00} \\| |\\mathrm{ctx}| \\| \\mathrm{ctx} \\| M$, computes $R = \\mathrm{PRF}_{\\mathrm{msg}}(\\mathrm{SK.prf},\\, \\mathrm{opt\\_rand},\\, M')$ (with $\\mathrm{opt\\_rand} = \\mathrm{PK.seed}$ in deterministic mode or random $n$ bytes in hedged mode; truncated HMAC for SHA2 sets and SHAKE256 for SHAKE sets), selects FORS leaves, and signs through the d-layer XMSS hypertree.\n\n" +
      "Output σ = R ‖ FORS signature ‖ hypertree WOTS+ signatures and auth paths (17088B for 128f). Verified against FIPS 205 ACVP test vectors.",
    usage: "Enter message (text/hex), private key sk (hex), context ctx, parameter set, and hedged or deterministic mode. Use 128f for quick demos.",
    examples: [
      { in: "sample", param: "set=128f, sk=(keygen output), rndMode=det", out: "Signature σ (17088 B = R16 + FORS3696 + 22×(WOTS560+auth48)) = 34176 hex chars…", desc: "Deterministic ACVP-compatible signing" },
    ],
    tips: [
      "128f signs quickly with larger signatures; 128s/192s/256s produce smaller signatures at higher CPU cost.",
      "Domain-separation context ctx (≤255B) must match verification byte-for-byte.",
      "Security boundary: standardized FIPS 205 parameter sets remain unbroken; in production prefer hedged signing and protect WOTS+/PRF execution against fault-injection and timing/power side channels (faults on WOTS+ chains can expose intermediate values).",
    ],
    aka: ["slh-dsa sign", "slhdsa sign", "sphincs+ sign", "post-quantum hash sign", "fips 205 sign", "slh-dsa-128f sign", "hash signature generation", "stateless signature", "slhdsa signing", "sphincs plus sign", "slh-dsa signing tool", "sphincs+ signature"],
  },
  slhdsaVerify: {
    what: "SLH-DSA verification: checks pk + message + signature σ by recomputing the FORS and hypertree root against pk.",
    principle:
      "SLH-DSA verification (FIPS 205 §10.2, Alg 20/24) checks exact signature length, extracts R, reconstructs FORS and each hypertree layer using pure hash-chain evaluation, and compares the computed top root to pk.\n\n" +
      "Verification relies strictly on hash functions (SHA-2/SHAKE) with no lattice assumptions.",
    usage: "Provide message, public key pk (hex), signature σ (hex), context ctx, matching parameter set, and matching `preHash` (`none` for pure SLH-DSA or `SHA-256`/`SHA-512`/`SHAKE128`/`SHAKE256` for HashSLH-DSA Algorithm 25).",
    examples: [
      { in: "sample + SLH-DSA-128f signature", param: "set=128f, pk=(keygen output), sig=(sign output)", out: "Length: 17088/17088 B ✓ / Verdict: ✓ Valid — recomputed root matches public key", desc: "Real verification output" },
      { in: "Same signature with message sample2", param: "Same pk/set", out: "Verdict: ✗ Invalid — root mismatch", desc: "Rejects modified messages" },
    ],
    tips: [
      "Length mismatches usually mean the parameter set does not match the signature (e.g., 128f=17088B vs 128s=7856B).",
      "Verification relies purely on hash-tree recomputation and is completely independent of lattice hardness.",
      "Security status (2026-12 verified): standardized FIPS 205 SLH-DSA parameter sets remain unbroken and unaffected by structured-lattice theoretical bounds or non-standardized candidate breaks, serving as a conservative post-quantum backup alongside ML-DSA.",
    ],
    aka: ["slh-dsa verify", "slhdsa verify", "sphincs+ verify", "post-quantum hash verify", "fips 205 verify", "slh-dsa-128f verify", "hash signature verify", "stateless verify", "slhdsa verification", "slh-dsa verify signature", "sphincs plus verify", "slh-dsa check"],
  },
};
