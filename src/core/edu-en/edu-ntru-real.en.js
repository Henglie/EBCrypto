/*
 * edu-ntru-real.en.js — English edu cards for EESS/NTRUEncrypt real-parameter operations.
 * Pure data, no imports or side effects.
 */
export default {
  ntruKeyGen: {
    what: "Generates real-parameter NTRU key pairs: public key h (degree 401–659) and private sparse ternary product-form polynomial F over $\\mathbb{Z}[x]/(x^N-1)$.",
    principle:
      "Operates in the cyclic convolution ring $R = \\mathbb{Z}[x]/(x^N-1)$ with $q=2048, p=3$.\n\n" +
      "Product-form private keys construct $f = 1 + p \\cdot F_1 \\cdot F_2 + p \\cdot F_3$ from sparse ternary polynomials so $f \\equiv 1 \\pmod p$ without modular inversion mod p during decryption.\n\n" +
      "Public key $h = p \\cdot g \\cdot f_q \\bmod q$ uses mod-2 inversion lifted to $2^{11}$ via Hensel lifting.",
    usage: "Select an EESS parameter set (default ees401ep2) and optional seed hex (empty for CSPRNG). Outputs public key h and private key hex.",
    examples: [
      { in: "(no input)", param: "set=ees401ep2, empty seed", out: "Set: ees401ep2 (N=401, q=2048, p=3)\nPublic key h (552 B, hex): a401…\nPrivate key (304 B, hex): 0201…", desc: "Reproducible when fixed seed is supplied" },
    ],
    tips: [
      "Product-form ($1+p(F_1 F_2 + F_3)$) and standard-form ($1+pF$) sets are both supported; do not mix up ees401ep1 and ees401ep2.",
      "Private key stores only the F components because decryption does not need g or fq.",
      "Incompatible with the pedagogical ntruToy ($n=8, q=257$).",
      "Security status & boundary (2026-12 verified): EESS/IEEE 1363.1 NTRU is a legacy parameter family rather than a finalized NIST standard; for production post-quantum KEM, use standardized ML-KEM (FIPS 203) or hybrid X-Wing (X25519 + ML-KEM-768) — both remain unbroken at standardized parameters (2026 $n^{O(\\log n)}$ theoretical quantum bounds require fault-tolerant quantum computers at astronomical dimensions) — with constant-time, masked implementations.",
    ],
    aka: ["NTRU keygen", "NTRU key generation", "NTRUEncrypt keygen", "EESS NTRU keygen", "ees401ep2 key", "NTRU product-form key", "NTRU key pair", "lattice NTRU key", "post-quantum NTRU key", "NTRU real parameters keygen", "IEEE 1363.1 NTRU key", "NTRU key pair generation"],
  },
  ntruEncrypt: {
    what: "Encrypts short UTF-8 plaintext under real-parameter NTRU public key h as $e = (r \\cdot h + m) \\bmod q$.",
    principle:
      "Prepends random padding b and length, encodes 3 bits per 2 ternary coefficients into m (IEEE P1363.1 §9.2.2), samples blinding polynomial r, and outputs $e = (r \\cdot h + m) \\bmod q$.",
    usage: "Enter UTF-8 plaintext (≤60 bytes for ees401ep2), public key h hex, and matching parameter set.",
    examples: [
      { in: "flag{ntru_is_fun}", param: "set=ees401ep2 + pk hex", out: "Set: ees401ep2 (N=401, q=2048)\nCiphertext e (552 B, hex): 03a9…", desc: "Fresh random b and r yield distinct ciphertexts" },
    ],
    tips: [
      "Plaintext limit is small (~60B); practical encryption uses a KEM to wrap a symmetric AES key.",
      "The leading tag byte identifies the parameter set; decryption rejects mismatched tags.",
      "Core EESS v3.1 PKE is passively secure only (no full SVES MGF mask or re-encryption check — malleable); do not use as a production library.",
      "Migration note (2026-12 verified): use standardized ML-KEM (FIPS 203) or hybrid X-Wing with constant-time/masked implementations in production.",
    ],
    aka: ["NTRU encrypt", "NTRUEncrypt", "NTRU public key encryption", "EESS NTRU encrypt", "lattice encrypt NTRU", "post-quantum NTRU encrypt", "ees659ep1 encrypt", "NTRU encryption tool", "NTRU real parameter encrypt", "NTRU Encrypt", "IEEE 1363.1 encrypt", "NTRU PKE encrypt"],
  },
  ntruDecrypt: {
    what: "Decrypts real-parameter NTRU ciphertext e using private key f via convolution, centering into $(-q/2, q/2]$, and reduction mod 3.",
    principle:
      "Computes $a = f \\cdot e \\bmod q$ (satisfying $a \\equiv p \\cdot r \\cdot g + f \\cdot m \\pmod q$), centers coefficients into $(-q/2, q/2]$, reduces mod 3 to eliminate the p-scaled noise, and decodes the SVES ternary stream.",
    usage: "Supply private key hex, ciphertext hex, and matching parameter set.",
    examples: [
      { in: "Ciphertext hex (552 B)", param: "set=ees401ep2 + sk hex", out: "Set: ees401ep2\nPlaintext (14 B):\nflag{ntru_is_fun}", desc: "Tampered coefficients trigger invalid padding or corrupted bytes" },
    ],
    tips: [
      "Check tag byte, private key completeness, and exact ciphertext byte length (552B for N=401) if decryption fails.",
      "Core PKE lacks integrity checking (ciphertext malleability); production CCA2 security requires an FO-style transform.",
      "Security & side-channel boundary (2026-12 verified): the 2026 $n^{O(\\log n)}$ quantum result is purely asymptotic for fault-tolerant quantum computers at astronomical dimensions; production deployments should use standardized ML-KEM (FIPS 203) with constant-time, masked implementations.",
    ],
    aka: ["NTRU decrypt", "NTRUEncrypt decrypt", "NTRU private key decrypt", "EESS NTRU decrypt", "lattice decrypt NTRU", "post-quantum NTRU decrypt", "NTRU ciphertext recovery", "NTRU Decrypt", "NTRU real parameter decrypt", "NTRU decryption tool", "IEEE 1363.1 decrypt", "NTRU PKE decrypt"],
  },
  ntru: {
    what: "Unified real-parameter EESS NTRU: encode direction encrypts under public key h ($e = (r \\cdot h + m) \\bmod q$); decode direction decrypts via convolution, centering, and mod 3.",
    principle:
      "Encryption maps padded plaintext into ternary coefficients m and masks with $(r \\cdot h) \\bmod q$. Decryption computes $a = f \\cdot e \\bmod q$, centers coefficients into $(-q/2, q/2]$, reduces mod 3 ($f \\equiv 1 \\pmod p$ removes $p \\cdot r \\cdot g$), and inverts the 3-bit-to-2-trit encoding.",
    usage: "Select encode (encrypt with pk) or decode (decrypt with sk) and matching parameter set (ees401ep2 default). Legacy IDs ntruEncrypt/ntruDecrypt map automatically.",
    examples: [
      { in: "flag{ntru_is_fun}", param: "Encode: set=ees401ep2 + pk hex", out: "Set: ees401ep2\nCiphertext e (552 B, hex): 03a9…", desc: "Randomized encryption" },
      { in: "Ciphertext hex (552 B)", param: "Decode: set=ees401ep2 + sk hex", out: "Plaintext (14 B):\nflag{ntru_is_fun}", desc: "Round-trips with encode" },
    ],
    tips: [
      "Core EESS v3.1 PKE is malleable (no integrity check); for teaching/CTF and legacy study only, not a production library.",
      "Parameter tag mismatch rejects wrong sets immediately.",
      "Security status & migration (2026-12 verified): for production PQC key encapsulation, deploy unbroken NIST-standardized ML-KEM (FIPS 203) or hybrid X-Wing (X25519 + ML-KEM-768) using constant-time, masked implementations.",
    ],
    aka: ["NTRU encrypt/decrypt", "NTRUEncrypt", "NTRU public key cipher", "EESS NTRU", "lattice cipher NTRU", "post-quantum NTRU", "NTRU Encrypt", "NTRU Decrypt", "ees401ep2", "NTRU real parameters", "NTRU bidirectional", "IEEE 1363.1 NTRU", "NTRU PKE"],
  },
};
