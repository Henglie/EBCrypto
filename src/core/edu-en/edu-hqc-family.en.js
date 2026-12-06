/*
 * edu-hqc-family.en.js — English edu cards for HQC (post-quantum code-based KEM).
 * Pure data, no imports or side effects.
 */
export default {
  hqcKeyGen: {
    what: "Generates HQC (Hamming Quasi-Cyclic) post-quantum KEM key pairs: public key ek (seed + vector s) and private key dk (ek + seed_dk + σ + master seed).",
    principle:
      "HQC is a code-based KEM whose security reduces to the Quasi-Cyclic Syndrome Decoding (QCSD) problem. The private key consists of two sparse vectors (x,y) of fixed weight ω over $\\mathrm{GF}(2)[X]/(X^n-1)$, and public vector $s = x + h \\cdot y$.\n\n" +
      "Key generation is driven by a 32-byte master seed via SHAKE256, deriving (seed_dk, seed_ek, σ) so dk stores compact seeds rather than expanded vectors.\n\n" +
      "Parameter sets HQC-128/192/256 use n=17669/35851/57637 and ω=66/100/131. In March 2025 NIST selected HQC as the second standardized KEM (FIPS 207 track) alongside ML-KEM.",
    usage: "Select HQC-128/192/256 and optionally enter a 32-byte hex seed for KAT reproduction (leave blank for CSPRNG). Outputs ek, dk, and downloadable key files.",
    examples: [
      { in: "(empty input)", param: "set=HQC-128, random seed", out: "Public key ek (2241 B hex)\nPrivate key dk (2321 B hex)\nseed_kem (32 B)", desc: "Deterministic when fixed seed is supplied (SHAKE256(seed‖0x00) PRNG)" },
    ],
    tips: [
      "dk stores seeds rather than expanded x,y — the 32-byte seed_kem regenerates everything.",
      "Parameter fingerprints by ek size: HQC-128 = 2241 B, HQC-192 = 4514 B, HQC-256 = 7237 B.",
      "Security status (2026-12 verified): HQC (NIST selected 2025-03, FIPS 207 track) relies on quasi-cyclic binary codes (QCSD), not structured lattices — completely unaffected by structured-lattice quantum bounds or non-standardized rank-metric/Module-LIP candidate breaks (e.g., LOCKER/ROLLO-I, HAWK). Standardized HQC-128/192/256 remain unbroken.",
      "Deployment guidance: provides mathematical diversity alongside ML-KEM for crypto-agility; deploy with classical ECDH hybrids during migration and use constant-time, masked production implementations.",
    ],
    aka: ["HQC keygen", "HQC key generation", "HQC key pair", "HQC post-quantum key", "HQC KEM key", "quasi-cyclic keygen", "code-based keygen", "post-quantum keygen", "HQC-128 key", "HQC-256 key", "QCSD key", "NIST HQC key", "Hamming quasi-cyclic key", "HQC encapsulation key"],
  },
  hqcEncrypt: {
    what: "HQC KEM encapsulation (encrypt direction): encapsulates plaintext m (≤k bytes, zero-padded) under ek into ciphertext $c = u \\| v \\| \\mathrm{salt}$ and a 32-byte shared secret SS.",
    principle:
      "Three steps (HQC-PKE.Encrypt + salted FO transform): derive fixed-weight vectors (r2, e, r1) from θ and compute $u = r_1 + h \\cdot r_2$; encode m with concatenated $\\mathrm{RS}(n_1,k)$ over $\\mathrm{GF}(2^8)$ and duplicated $\\mathrm{RM}(1,7)$, masking with $\\mathrm{Truncate}(s \\cdot r_2 + e)$ to get $v$; derive $(K, \\theta) = G(H(ek) \\| m \\| \\mathrm{salt})$ for SS = K.\n\n" +
      "Decapsulation recovers m via error-correcting decoding of $v - u \\cdot y$ and verifies via FO re-encryption (implicit rejection).",
    usage: "Enter plaintext (≤16/24/32 bytes for HQC-128/192/256), public key ek hex, and optional salt for reproducibility. Outputs ciphertext c and 32-byte SS.",
    examples: [
      { in: "flag{hqctest}", param: "set=HQC-128, ek=(keygen output)", out: "Ciphertext c (4433 B hex)\nShared secret SS (32 B hex)", desc: "12-byte plaintext right-padded with zeros to k=16 bytes" },
    ],
    tips: [
      "HQC is a KEM with a fixed k-byte message limit (16/24/32 bytes); use SS with AES-CTR or ChaCha20 for longer data.",
      "Ciphertext layout is u‖v‖salt, ending with a 16-byte (32 hex chars) salt.",
      "Both encapsulator and decapsulator derive the identical 32-byte SS.",
      "Security boundary (2026-12 verified): standardized HQC-128/192/256 remain unbroken; production encapsulation must implement fixed-weight sampling and polynomial arithmetic in constant time with masking against side channels.",
    ],
    aka: ["HQC encrypt", "HQC encapsulation", "HQC encaps", "HQC KEM encrypt", "post-quantum KEM encaps", "code-based encryption", "HQC public key encrypt", "HQC-128 encrypt", "quasi-cyclic encryption", "RMRS encoding encrypt", "NIST HQC encaps", "post-quantum encryption", "HQC shared secret", "HQC ciphertext"],
  },
  hqcDecrypt: {
    what: "HQC KEM decapsulation (decrypt direction): recovers m and 32-byte SS from ciphertext c using dk, returning pseudorandom K̄ on tampering (implicit rejection).",
    principle:
      "Decapsulation computes $v - \\mathrm{Truncate}(u \\cdot y) = \\mathrm{C.Encode}(m) + e'$, then decodes inner duplicated RM(1,7) via fast Hadamard transform and outer shortened Reed-Solomon via Berlekamp-Massey + Chien + Forney over $\\mathrm{GF}(2^8)$.\n\n" +
      "Re-encrypting the recovered m' verifies exact match against c; mismatch triggers implicit rejection $SS = J(H(ek) \\| \\sigma \\| c)$.",
    usage: "Enter ciphertext c hex (u‖v‖salt), private key dk hex, and parameter set. Outputs 32-byte SS and recovered plaintext.",
    examples: [
      { in: "Ciphertext c hex", param: "set=HQC-128, dk=(matching private key)", out: "Shared secret SS (32 B)\nPlaintext m (k bytes hex)\nPlaintext (utf-8)", desc: "Recovers flag{hqctest} and identical SS" },
    ],
    tips: [
      "Implicit rejection returns a pseudorandom SS rather than throwing on tampered ciphertext; check the implicit-rejection notice.",
      "dk lengths are 2321/4602/7333 bytes depending on parameter set.",
      "Controlled noise within the RMRS decoding radius still decodes cleanly.",
      "Side-channel warning (2026-12 verified): HQC-128/192/256 are unbroken cryptographically and unaffected by lattice theory papers, but production RMRS decoding, FO re-encryption, and implicit rejection MUST be constant-time and masked to prevent timing/decryption-failure side channels. Pure JS here is for education and KAT checks.",
    ],
    aka: ["HQC decrypt", "HQC decapsulation", "HQC decaps", "HQC KEM decrypt", "post-quantum decapsulation", "code-based decryption", "HQC private key decrypt", "HQC-128 decrypt", "quasi-cyclic decoding", "RMRS decoding", "Berlekamp-Massey decode", "Hadamard decode", "implicit rejection decrypt", "NIST HQC decaps"],
  },
  hqc: {
    what: "Unified HQC KEM (NIST Round-4 selected code-based KEM): encode direction encapsulates to c=u‖v‖salt + 32B SS; decode direction decapsulates to SS + plaintext with implicit rejection.",
    principle:
      "Encapsulation encodes m (≤k bytes) with salted FO transform $(K, \\theta) = G(H(ek) \\| m \\| \\mathrm{salt})$ into $u$ and masked codeword $v$, giving $c = u \\| v \\| \\mathrm{salt}$ and $SS = K$.\n\n" +
      "Decapsulation decodes the noisy codeword with dk, re-encrypts to check integrity, and emits pseudorandom K̄ on mismatch (implicit rejection) across HQC-128/192/256.",
    usage: "Select encode (encapsulate with ek) or decode (decapsulate with dk) and matching parameter set (128/192/256). Legacy IDs hqcEncrypt/hqcDecrypt map automatically.",
    examples: [
      { in: "flag{hqc_is_fun}", param: "Encode: set=128 + ek", out: "Ciphertext c (u‖v‖salt) + SS (32B hex)", desc: "Random salt varies ciphertext each run" },
      { in: "Ciphertext c (hex)", param: "Decode: set=128 + dk", out: "SS (32B) + plaintext", desc: "Bit flips trigger implicit rejection" },
    ],
    tips: [
      "Implicit rejection returns a pseudorandom SS silently when c is modified or dk mismatches.",
      "Noise within the concatenated RM/RS decoding radius still recovers m cleanly.",
      "dk sizes are 2321/4602/7333 bytes for 128/192/256.",
      "Security status & deployment (2026-12 verified): standardized HQC-128/192/256 (FIPS 207 track) remain unbroken and are immune to structured-lattice theoretical bounds and non-standardized candidate breaks (HAWK, LOCKER/ROLLO-I); pair with classical ECDH hybrids during transition and require constant-time, masked implementations in production.",
    ],
    aka: ["HQC encrypt/decrypt", "HQC encaps/decaps", "HQC KEM", "post-quantum KEM", "code-based cryptography", "HQC-128", "HQC-192", "HQC-256", "NIST Round-4 KEM", "implicit rejection", "quasi-cyclic code KEM", "HQC bidirectional", "NIST HQC", "HQC cipher"],
  },
};
