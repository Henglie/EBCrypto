/*
 * edu-mayo-fndsa.en.js — English edu cards for MAYO-1 (NIST Additional Signatures Round 3 candidate)
 * and FIPS 206 (FN-DSA) Draft Alignment operations.
 * Pure data module, no imports or side effects.
 */
export default {
  mayoKeyGen: {
    what: "Generates a MAYO-1 (NIST Additional Signatures Round 3 candidate, Spec v1.1) multivariate quadratic key pair: a `1420 B` compact public key `cpk` and a `24 B` compact secret key `csk`.",
    principle:
      "MAYO (Beullens et al.) is an Unbalanced Oil and Vinegar (UOV) post-quantum signature scheme that advanced to Round 3 in NIST IR 8610 (May 2026).\n\n" +
      "Classical UOV requires oil dimension $o \\ge m$, yielding tens of kilobytes of public keys. MAYO-1 shrinks the oil space over $\\mathbb{F}_{16} = \\mathbb{F}_2[x]/(x^4+x+1)$ to $o = 8$ (with $n = 86, m = 78, v = n - o = 78, k = 10$) and uses a whipping multiplier $k = 10$ to obtain $k \\cdot o = 80 \\ge m$ unknowns during signing, compressing `cpk` to `1420 B`.\n\n" +
      "Key generation (Spec v1.1 Algorithm 4):\n\n" +
      "1. Expand the `24 B` secret seed `seed_sk` via `SHAKE256` into `seed_pk` (`16 B`) and the row-major oil matrix $O \\in \\mathbb{F}_{16}^{78 \\times 8}$ (`312 B`).\n" +
      "2. Deterministically expand upper-triangular vinegar-vinegar matrices $\\{P_a^{(1)}\\}$ and cross matrices $\\{P_a^{(2)}\\}$ from `seed_pk` using `AES-128-CTR` (16-byte big-endian counter, zero IV).\n" +
      "3. Compute $P_a^{(3)} = \\mathrm{Upper}(O^\\top P_a^{(1)} O + O^\\top P_a^{(2)})$ in characteristic 2 so every $P_a$ vanishes identically on the oil subspace $\\mathcal{O} = \\operatorname{colspan}\\binom{O}{I_o}$, and serialize `cpk = seed_pk ‖ EncodeP3(P3)` (`1420 B`).",
    formulas: [
      {
        tex: "P_a^{(3)} = \\mathrm{Upper}\\!\\left(O^\\top P_a^{(1)} O + O^\\top P_a^{(2)}\\right) \\in \\mathbb{F}_{16}^{8 \\times 8}, \\quad a = 0, \\dots, 77",
        caption: "Characteristic-2 trapdoor condition making the base quadratic map vanish on $\\mathcal{O}$",
      },
      {
        tex: "|\\mathrm{cpk}| = 16 + \\binom{8+1}{2}\\cdot\\frac{78}{2} = 16 + 36\\times 39 = 1420\\text{ B}, \\quad |\\mathrm{csk}| = 24\\text{ B}",
        caption: "Exact MAYO-1 (Spec v1.1 Table 2.2) compact public and secret key byte sizes",
      },
    ],
    usage:
      "Leave `seed` empty to draw 24 bytes from the unified secure random source, or provide a 48-hex-character (24 B) seed for deterministic reproduction. Pass `cpk` (1420 B) to MAYO-1 Verify and `csk` (24 B) to MAYO-1 Sign.",
    examples: [
      {
        in: "",
        param: "seed=000102030405060708090a0b0c0d0e0f1011121314151617 (public test seed)",
        out: "714951231ff70f18f44ad30645433c0b",
        desc: "Deterministically derives `seed_pk` and a `1420 B` `cpk` from a public test seed (never use test seeds in production)",
      },
    ],
    tips: [
      "Spec check: in MAYO Spec v1.1 (Round 2/3), MAYO-1 uses $(n,m,o,k,q)=(86,78,8,10,16)$ yielding `cpk=1420 B`, `csk=24 B`, `sig=454 B` (Round 1 v1.0 used $n=66,m=64,o=8,k=9$ and `cpk=1168 B`).",
      "The extension polynomial $f_{78}(z) = z^{78} + z^2 + z + x^3 \\in \\mathbb{F}_{16}[z]$ is verified irreducible over $\\mathbb{F}_{16}$ and defines the public emulsifier matrices $E_\\ell$.",
      "Standardization status (2026-12 verified): MAYO-1 is an active NIST Additional Signatures Round 3 candidate (NOT a finalized FIPS standard; note that HAWK, which also initially advanced in May 2026 NIST IR 8610, was withdrawn on 2026-07-29 due to a key-recovery attack, leaving 8 active Round 3 candidates).",
      "Side-channel disclaimer: pure JavaScript lookup-table field arithmetic is NOT constant-time; intended for education, interoperability testing, and verification rather than hardened production signing.",
    ],
    aka: [
      "MAYO keygen", "MAYO-1 key generation", "MAYO CompactKeyGen", "MAYO key pair",
      "multivariate quadratic keygen", "Oil and Vinegar keygen", "Whipped UOV keygen", "NIST Round 3 MAYO",
      "NIST IR 8610 MAYO", "F16 oil space key", "MAYO cpk csk", "post-quantum multivariate key",
      "MQ signature keygen", "MAYO Spec v1.1 keygen",
    ],
  },

  mayoSign: {
    what: "Signs a message with MAYO-1 (Spec v1.1 Algorithm 8): expands the `24 B` compact secret key `csk` into oil matrix $O$ and linear maps $L_a$, solves the whipped $\\mathbb{F}_{16}$ linear system $A x = y$, and outputs a `454 B` signature.",
    principle:
      "MAYO-1 hashes the message into a `32 B` digest $M_{\\mathrm{digest}} = \\mathrm{SHAKE256}(M, 32)$, mixes `24 B` randomness $R$ (via `randSource.js`) and `seed_sk` to derive a hedged `24 B` `salt`, and derives the target vector $t \\in \\mathbb{F}_{16}^{78}$.\n\n" +
      "After expanding $L_a = (P_a^{(1)} + (P_a^{(1)})^\\top) O + P_a^{(2)} \\in \\mathbb{F}_{16}^{78 \\times 8}$, the signer loops over $\\mathrm{ctr} = 0, \\dots, 255$:\n\n" +
      "1. Derive $k = 10$ vinegar vectors $v_0, \\dots, v_9 \\in \\mathbb{F}_{16}^{78}$ and uniform shift $r \\in \\mathbb{F}_{16}^{80}$ from `SHAKE256(M_digest ‖ salt ‖ seed_sk ‖ ctr)`.\n" +
      "2. Set $s_i = (v_i + O x_i) \\parallel x_i$. Because $P_a$ vanishes on the oil subspace $\\mathcal{O}$, all quadratic oil terms cancel identically, reducing $P^*(s) = t$ to a $78 \\times 80$ linear system $A x = y$ over $\\mathbb{F}_{16}$.\n" +
      "3. Run `SampleSolution(A, y, r)` (row echelon form + back-substitution over $\\mathbb{F}_{16}$). Full rank succeeds with probability $\\approx 1 - 16^{-3} \\approx 99.976\\%$ per trial, outputting `EncodeVec(s_0 ‖ ... ‖ s_9)` (`430 B`) `‖ salt` (`24 B`) = `454 B`.",
    formulas: [
      {
        tex: "L_a = \\left(P_a^{(1)} + (P_a^{(1)})^\\top\\right) O + P_a^{(2)} \\in \\mathbb{F}_{16}^{78 \\times 8}, \\quad s_i = \\begin{pmatrix} v_i + O x_i \\\\ x_i \\end{pmatrix}",
        caption: "Expanded secret linear layer $L_a$ and vinegar-plus-oil signature blocks",
      },
      {
        tex: "A x = y \\pmod{\\mathbb{F}_{16}}, \\quad \\mathrm{sig} = \\mathrm{EncodeVec}(s_0 \\mathbin{\\|} \\dots \\mathbin{\\|} s_9)\\,(430\\text{ B}) \\mathbin{\\|} \\mathrm{salt}\\,(24\\text{ B}) = 454\\text{ B}",
        caption: "$78 \\times 80$ linear solve over $\\mathbb{F}_{16}$ and canonical 454-byte signature serialization",
      },
    ],
    usage:
      "Enter the message in the main input (text or raw bytes view), paste the `24 B` `csk` hex, and optionally fix `rnd` (`24 B` hex) for deterministic reproducibility (leave blank to use the unified secure random source).",
    examples: [
      {
        in: "MAYO-1 NIST Round 3 test",
        param: "csk=000102030405060708090a0b0c0d0e0f1011121314151617, rnd=a0a1...b7",
        out: "4e715357e1b52e2f4dee7d882c2920e0",
        desc: "Solves the full-rank system on trial 1 (`ctr=0`) with public test key & fixed `R`, emitting a 454 B signature",
      },
    ],
    tips: [
      "Wire order is `EncodeVec(s) ‖ salt` (430 B vector nibbles followed by 24 B salt), with even indices in low nibbles and odd indices in high nibbles.",
      "Deriving `salt = SHAKE256(M_digest ‖ R ‖ seed_sk)` hedges against weak randomness.",
      "Any single-bit change to `s`, `salt`, or the message breaks $P^*(s) = t$ during verification.",
      "Side-channel boundary: this pure-JS Gaussian elimination uses data-dependent branching and table lookups and is NOT constant-time; do not use for production secret-key signing.",
    ],
    aka: [
      "MAYO sign", "MAYO-1 sign", "MAYO signature", "multivariate quadratic sign",
      "Oil and Vinegar sign", "Whipped UOV sign", "F16 Gaussian elimination sign", "NIST Round 3 sign",
      "MQ signature", "SampleSolution F16", "454-byte PQC signature", "post-quantum multivariate sign",
      "MAYO hedged signing", "MAYO Spec v1.1 sign",
    ],
  },

  mayoVerify: {
    what: "Verifies a MAYO-1 (Spec v1.1 Algorithm 9) signature by expanding the `1420 B` compact public key `cpk` via `AES-128-CTR`, evaluating the whipped quadratic map $P^*(s)$ over $\\mathbb{F}_{16}$, and checking $P^*(s) = t$.",
    principle:
      "Verification is completely deterministic and requires only `cpk`, the message, and `sig`:\n\n" +
      "1. Enforce exact sizes (`cpk = 1420 B`, `sig = 454 B`), unpack $s_0, \\dots, s_9 \\in \\mathbb{F}_{16}^{86}$ from `sig[0:430]`, and extract `salt = sig[430:454]`.\n" +
      "2. Recompute $M_{\\mathrm{digest}} = \\mathrm{SHAKE256}(M, 32)$ and $t = \\mathrm{DecodeVec}(78, \\mathrm{SHAKE256}(M_{\\mathrm{digest}} \\mathbin{\\|} \\mathrm{salt}, 39))$.\n" +
      "3. Expand $P_a^{(1)}, P_a^{(2)}$ via `AES-128-CTR(seed_pk)` and combine with $P_a^{(3)}$ from `cpk` to form all 78 upper-triangular $86 \\times 86$ quadratic forms $P_a$.\n" +
      "4. Iterate $i = 0 \\dots 9$ and $j = 9$ down to $i$ ($\\ell = 0 \\dots 54$), multiplying $P(s_i)$ (for $i=j$) or polar form $P'(s_i, s_j) = s_i^\\top (P + P^\\top) s_j$ (for $i<j$) by emulsifier $E_\\ell$ (multiplication by $z^\\ell$ in $\\mathbb{F}_{16}[z]/(z^{78}+z^2+z+x^3)$), and verify $P^*(s) = t$.",
    formulas: [
      {
        tex: "P^*(s) = \\sum_{i=0}^{k-1} \\sum_{j=k-1}^{i} E_{\\ell(i,j)} \\cdot \\begin{cases} P(s_i), & i = j \\\\ P'(s_i, s_j), & i < j \\end{cases} \\stackrel{?}{=} t \\in \\mathbb{F}_{16}^{78}",
        caption: "Whipped quadratic map evaluation and target check in MAYO-1",
      },
      {
        tex: "E_\\ell(u) \\equiv z^\\ell \\cdot \\left(\\sum_{a=0}^{77} u_a z^a\\right) \\pmod{z^{78} + z^2 + z + x^3}",
        caption: "Equivalence between emulsifier matrices $E_\\ell$ and polynomial reduction modulo $f_{78}(z)$",
      },
    ],
    usage:
      "Provide the message in the main input, paste the `1420 B` `cpk` hex and `454 B` `sig` hex, and run. Reports target vector `t`, evaluated `P*(s)`, and exact match status.",
    examples: [
      {
        in: "MAYO-1 NIST Round 3 test",
        param: "cpk=71495123... (1420 B public test key), sig=4e715357... (454 B public test sig)",
        out: "✓ 合法（P*(s) == t）",
        desc: "All 78 $\\mathbb{F}_{16}$ coordinates match `t`; any 1-bit tamper on `sig`, `msg`, or `cpk` is rejected",
      },
    ],
    tips: [
      "Precomputing $U_j = P \\cdot s_j$ reduces all 55 quadratic/polar evaluations to fast linear dot products (~20 ms in pure JS).",
      "Malformed lengths (`cpk != 1420 B` or `sig != 454 B`) are rejected cleanly without silent truncation or zero-padding.",
      "Verification consumes zero randomness and can be cross-checked independently via explicit companion matrices $E_\\ell = C^\\ell$ in Python.",
      "MAYO-1 remains a NIST Round 3 candidate; ensure peers agree on Spec v1.1 ($n=86, m=78, o=8, k=10$) rather than Round 1 v1.0.",
    ],
    aka: [
      "MAYO verify", "MAYO-1 verify", "MAYO signature verification", "multivariate quadratic verify",
      "Oil and Vinegar verify", "Whipped UOV verify", "P*(s)=t verification", "NIST Round 3 verify",
      "MQ signature check", "MAYO public key verify", "F16 polynomial verification", "post-quantum multivariate verify",
      "MAYO Spec v1.1 verify", "MAYO verifier",
    ],
  },

  fndsaDraftSign: {
    what: "FIPS 206 (FN-DSA) draft-alignment signing reusing our verified Falcon v1.2 NTRU/FFT/ffSampling core, adding context string `ctx`, `HashFN-DSA` pre-hash OIDs, `hpk` public-key binding, and fixed-length padded containers (`666 B` / `1280 B`).",
    principle:
      "NIST FIPS 206 (FN-DSA) standardizes the Falcon lattice signature scheme. Relative to Falcon v1.2 (which feeds bare `nonce ‖ M` into `SHAKE256`), FIPS 206 draft alignment (following ML-DSA / FIPS 204 and Thomas Pornin's `c-fn-dsa` design) adds three protocol layers:\n\n" +
      "1. **Public-key binding (`hpk = SHAKE256(pk, 64)`)**: Automatically derives $h = g / f \\bmod (x^n+1, q)$ from the private key and prepends 64-byte `hpk` into `HashToPoint` for BUFF / SUF-CMA multi-user security.\n" +
      "2. **Domain separation & context string `ctx` ($0 \\le |\\mathrm{ctx}| \\le 255$ B)**: Pure mode uses `0x00 ‖ len(ctx) ‖ ctx ‖ M`; `HashFN-DSA` pre-hash mode uses `0x01 ‖ len(ctx) ‖ ctx ‖ OID_DER(11B) ‖ PH(M)` supporting `SHA-256`, `SHA-512`, `SHAKE128`, and `SHAKE256`.\n" +
      "3. **Fixed-length padded container**: `FN-DSA-512` emits exactly `666 B` (`0x39` + `40 B nonce` + `625 B` zero-padded Golomb-Rice stream); `FN-DSA-1024` emits exactly `1280 B` (`0x3A` + `40 B nonce` + `1239 B`), reporting both L2 norm and $\\|s_2\\|_\\infty$ vs the draft bound 840.",
    formulas: [
      {
        tex: "\\mathrm{Pure}:\\quad c = \\mathrm{HashToPoint}\\!\\left(\\mathrm{nonce} \\mathbin{\\|} \\mathrm{hpk}_{64} \\mathbin{\\|} \\texttt{0x00} \\mathbin{\\|} |\\mathrm{ctx}| \\mathbin{\\|} \\mathrm{ctx} \\mathbin{\\|} M\\right)",
        caption: "Pure-mode FIPS 206 draft `HashToPoint` transcript with `hpk` and `ctx`",
      },
      {
        tex: "\\mathrm{HashFN\\text{-}DSA}:\\quad c = \\mathrm{HashToPoint}\\!\\left(\\mathrm{nonce} \\mathbin{\\|} \\mathrm{hpk}_{64} \\mathbin{\\|} \\texttt{0x01} \\mathbin{\\|} |\\mathrm{ctx}| \\mathbin{\\|} \\mathrm{ctx} \\mathbin{\\|} \\mathrm{OID}_{\\mathrm{DER}} \\mathbin{\\|} \\mathrm{PH}(M)\\right)",
        caption: "`HashFN-DSA` pre-hash transcript binding the DER OID of the hash function",
      },
    ],
    usage:
      "Provide the message in the main input and an official Falcon private key (`0x59` 1281 B or `0x5A` 2305 B) from Falcon KeyGen. Pick `profile` (`fips206-draft` default), optional `ctx` (<=255 B), and `preHash`. Leave `nonce`/`seed` blank to draw from `randSource.js`.",
    examples: [
      {
        in: "FN-DSA FIPS 206 draft test",
        param: "profile=fips206-draft, ctx=ebctf-fips206-demo, preHash=SHA-256, test key + fixed nonce/seed",
        out: "3911111111111111111111111111111111111111111111111111111111111111111111111111111111e16ad5a884cd69",
        desc: "Produces an exact 666 B zero-padded `HashFN-DSA(SHA-256)` signature with ‖(s1,s2)‖² = 26,980,514 ≤ 34,034,726 and ‖s2‖∞ = 512 ≤ 840",
      },
    ],
    tips: [
      "Honest draft boundary: NIST FIPS 206 is NOT yet finalized and has no frozen ACVP KATs. To stay compatible with Falcon v1.2 keys, this module keeps big-endian key/Golomb-Rice packing and IEEE-754 FFT; anticipated breaking wire changes in final FIPS 206 (little-endian packing, bit-reversed NTT public keys, fixed-point integer FFT) remain clearly separated.",
      "Profiles are strictly isolated: `falcon-v1.2` explicitly rejects non-empty `ctx` and `preHash != none` to prevent silent downgrade.",
      "UTF-8 `ctx` longer than 255 bytes is explicitly rejected.",
      "Pure JS floating-point FFT signing is NOT constant-time; use only for learning, draft evaluation, and testing.",
    ],
    aka: [
      "FN-DSA sign", "FIPS 206 sign", "FN-DSA draft sign", "HashFN-DSA sign",
      "Falcon FIPS 206", "FN-DSA-512 sign", "FN-DSA-1024 sign", "Falcon pre-hash sign",
      "FN-DSA context string", "Falcon ctx domain separation", "BUFF Falcon sign", "FIPS 206 pre-hash",
      "lattice signature FN-DSA", "post-quantum FN-DSA sign",
    ],
  },

  fndsaDraftVerify: {
    what: "FIPS 206 (FN-DSA) draft-alignment verification: strictly enforces `0x39`/`0x3A` headers, exact `666 B`/`1280 B` zero-padded containers, and domain-separated transcripts (`hpk`, `ctx`, `HashFN-DSA` OIDs) atop the verified Falcon lattice verifier.",
    principle:
      "Verification enforces strict container checks before evaluating the NTRU lattice relation:\n\n" +
      "1. Parse the `897 B` (`0x09`) or `1793 B` (`0x0A`) public key $h \\in R_q$ ($q = 12289$), rejecting any 14-bit coefficient $\\ge q$.\n" +
      "2. In `fips206-draft` and `domain-prefix` profiles, reject non-`0x30 + logn` headers (such as CT `0x59` or NIST R3 `0x29`) and any signature length other than exact `666 B` / `1280 B`.\n" +
      "3. Reconstruct the exact `HashToPoint` payload using `profile`, `ctx`, `preHash` (11 B DER OID), and `hpk = SHAKE256(pk, 64)`, decompress $s_2$ (rejecting `-0` and any non-zero trailing padding bits/bytes), recover centered $s_1 = c - s_2 h \\bmod (x^n+1, q)$, and verify $\\|(s_1, s_2)\\|_2^2 \\le \\lfloor \\beta^2 \\rfloor$.",
    formulas: [
      {
        tex: "s_1 \\equiv c - s_2 \\cdot h \\pmod{x^n + 1, 12289}, \\quad \\|(s_1, s_2)\\|_2^2 = \\sum_{i=0}^{n-1}(s_{1,i}^2 + s_{2,i}^2) \\le \\lfloor \\beta^2 \\rfloor",
        caption: "FN-DSA / Falcon verification equation and L2 norm acceptance bound",
      },
      {
        tex: "|\\mathrm{sig}_{512}| = 666\\text{ B}\\;(\\texttt{0x39}), \\quad |\\mathrm{sig}_{1024}| = 1280\\text{ B}\\;(\\texttt{0x3A})",
        caption: "Strict fixed-length zero-padded signature lengths enforced in draft profiles",
      },
    ],
    usage:
      "Enter the message in the main input, paste `publicKey` and `signature`, and select the exact `profile`, `ctx`, and `preHash` used during signing. Separates container/header/length errors from lattice norm rejections.",
    examples: [
      {
        in: "FN-DSA FIPS 206 draft test",
        param: "profile=fips206-draft, ctx=ebctf-fips206-demo, preHash=SHA-256, matching pk + 666 B sig",
        out: "✓ 有效",
        desc: "Changing `ctx`, `preHash`, 1 bit of `sig`/`msg`, or stripping zero-padding causes immediate rejection",
      },
    ],
    tips: [
      "Under `fips206-draft`, unpadded Falcon v1.2 variable-length signatures or mismatched `ctx`/`preHash` are rejected immediately.",
      "Switch `profile` to `falcon-v1.2` (or use Falcon Verify) when verifying legacy unpadded or NIST Round-3 signed-message Falcon v1.2 signatures.",
      "Verification is fully deterministic and consumes zero random bytes.",
      "Draft notice: reflects FIPS 206 draft domain separation, pre-hash OIDs, and padded container rules over Falcon v1.2 keys; final FIPS 206 ACVP compliance awaits NIST finalization.",
    ],
    aka: [
      "FN-DSA verify", "FIPS 206 verify", "FN-DSA draft verify", "HashFN-DSA verify",
      "Falcon FIPS 206 verification", "FN-DSA-512 verify", "FN-DSA-1024 verify", "Falcon pre-hash verify",
      "FN-DSA context verify", "FIPS 206 signature check", "FN-DSA fixed-length verify", "BUFF Falcon verify",
      "lattice signature verify FN-DSA", "post-quantum FN-DSA verify",
    ],
  },

  fndsaDraftInspect: {
    what: "Inspects Falcon v1.2 and FIPS 206 (FN-DSA) draft public keys, private keys, and signatures: header bits, container lengths, zero-padding compliance, Golomb-Rice stats, `‖s2‖∞` vs 840, and `hpk` hash.",
    principle:
      "Falcon v1.2 and FIPS 206 draft blobs identify their type in the high nibble and degree `logn` (`9` for $n=512$, `10` for $n=1024$) in the low nibble of the header byte:\n\n" +
      "- `0x09` / `0x0A`: Public keys (`897 B` / `1793 B`), also reporting `hpk = SHAKE256(pk, 64)`.\n" +
      "- `0x39` / `0x3A`: Compressed signatures (`1 B header ‖ 40 B nonce ‖ Golomb-Rice stream`), checking exact `666 B` / `1280 B` fixed length, zero trailing bits/bytes, `-0` prohibition, and $\\|s_2\\|_\\infty \\le 840$.\n" +
      "- `0x59` / `0x5A`: Disambiguates official 3-part private keys (`1281 B` / `2305 B`) from legacy Falcon v1.2 CT uncompressed 12-bit signatures (`809 B` / `1577 B`).\n" +
      "- 2-byte big-endian length prefix with trailing `0x29`/`0x2A`: Detects legacy NIST Round-3 API `signed-message` envelopes.",
    formulas: [
      {
        tex: "\\mathrm{header} = \\texttt{0cc1}\\,nnnn_2 \\implies \\texttt{0x39}\\;(512,\\,666\\text{ B}), \\quad \\texttt{0x3A}\\;(1024,\\,1280\\text{ B})",
        caption: "Compressed signature header bit layout and fixed padded sizes",
      },
      {
        tex: "\\|s_2\\|_\\infty = \\max_{0 \\le i < n} |s_{2,i}| \\le 840 \\quad (\\text{FIPS 206 draft infinity-norm bound})",
        caption: "Decoded $s_2$ infinity-norm check against Yang Yu's draft bound",
      },
    ],
    usage:
      "Paste any Falcon / FN-DSA public key, private key, or signature (hex or base64, matching `inputEnc`) into the main input to inspect its header, padding, `hpk`, and FIPS 206 draft deltas.",
    examples: [
      {
        in: "09... (897 B Falcon-512 public key hex)",
        param: "inputEnc=hex",
        out: "publicKey",
        desc: "Identifies `0x09` public key, computes `hpk = SHAKE256(pk, 64)`, and lists Falcon v1.2 vs FIPS 206 draft differences",
      },
    ],
    tips: [
      "Useful in CTF or protocol debugging to distinguish unpadded Falcon v1.2 signatures, fixed 666/1280 B draft containers, CT signatures, and NIST Round-3 signed-message blobs.",
      "Any non-zero trailing padding bit or byte after the Golomb-Rice stream is flagged as a canonical-encoding violation.",
      "For official private keys (`0x59`/`0x5A`), computes the paired public key's `hpk` locally; never paste production keys into untrusted environments.",
      "Explicitly summarizes remaining FIPS 206 draft vs Falcon v1.2 wire-level differences so draft artifacts are never mistaken for finalized FIPS 206.",
    ],
    aka: [
      "FN-DSA inspector", "FIPS 206 header check", "Falcon signature inspector", "FN-DSA draft inspect",
      "Falcon header parser", "0x39 0x3A check", "FN-DSA 666 1280 check", "Golomb-Rice parser",
      "Falcon hpk hash", "FIPS 206 draft differences", "FN-DSA infinity norm 840", "Falcon CT vs padded",
      "NIST R3 signed-message parser", "post-quantum signature inspector",
    ],
  },
};
