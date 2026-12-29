/*
 * edu-xwing-family.en.js — English edu cards for X-Wing hybrid KEM (X25519 + ML-KEM-768).
 * Pure data, no imports or side effects.
 */
export default {
  xwingKeyGen: {
    what: "Generates an X-Wing hybrid KEM key pair: a single 32-byte seed sk and a 1216-byte public key pk = ML-KEM-768 pk (1184B) ‖ X25519 pk (32B), combining post-quantum and classical ECDH security.",
    principle:
      "X-Wing (draft-connolly-cfrg-xwing-kem) is a hybrid KEM pairing X25519 and ML-KEM-768 so security holds if either component stays secure.\n\n" +
      "Key generation expands the single 32-byte seed sk with SHAKE256(sk, 96) into three slices: [0:32] and [32:64] as ML-KEM-768 seeds (d, z), and [64:96] as the X25519 scalar. Concatenating both public keys produces the 1216-byte pk.\n\n" +
      "Deriving both keys from one 32-byte seed preserves compact secret storage and guarantees MAL-BIND-K-PK key binding.",
    usage: "Enter an optional 32-byte hex seed sk (64 hex chars, leave empty for random) or use appendix test vector #1 seed 7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26. Outputs 32B sk and 1216B pk.",
    examples: [
      { in: "(no input, run directly)", param: "seed=7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26", out: "sk = 7f9c2ba4… (32B)\npk = e2236b35… (1216B, Appendix C Vector #1)", desc: "Matches the draft Appendix C vector #1 byte-for-byte" },
    ],
    tips: [
      "sk is a 32-byte seed, not a concatenation of X25519 and ML-KEM expanded private keys.",
      "Order matters: ML-KEM-768 pk (1184B) comes first, X25519 pk (32B) second; ct likewise puts ML-KEM ct (1088B) before X25519 ephemeral pk (32B).",
      "1216 = 1184 + 32 and 1120 = 1088 + 32 identify X-Wing blobs quickly.",
      "OID is 1.3.6.1.4.1.62253.25722 (id-XWing) and HPKE KEM ID is 0x647a.",
      "Security status & deployment (2026-12 verified): X-Wing exemplifies the hybrid deployment pattern (X25519 + ML-KEM-768) recommended to counter Harvest-Now-Decrypt-Later (HNDL) threats. Both X25519 and standardized ML-KEM-768 (FIPS 203) remain unbroken at standardized parameters (2026 $n^{O(\\log n)}$ structured-lattice quantum bounds are purely asymptotic with galactic constants). Production code must use constant-time, masked implementations for X25519, SHAKE256 expansion, and ML-KEM.",
    ],
    aka: ["X-Wing keygen", "X-Wing key generation", "XWing GenerateKeyPair", "X-Wing hybrid keygen", "X-Wing key pair", "hybrid KEM keygen", "X25519 ML-KEM-768 keygen", "PQC hybrid keygen", "post-quantum hybrid key", "draft-connolly-cfrg-xwing-kem keygen", "X-Wing seed expansion", "X-Wing public key"],
  },
  xwingEncaps: {
    what: "Encapsulates under X-Wing public key pk (1216B) to produce shared secret ss (32B) and ciphertext ct (1120B) via a domain-separated SHA3-256 combiner.",
    principle:
      "Encapsulation (draft §5.4) computes X25519 ephemeral keypair and shared secret ss_X, runs ML-KEM-768.Encaps to obtain (ss_M, ct_M), and combines:\n\n" +
      "ss = SHA3-256(ss_M ‖ ss_X ‖ ct_X ‖ pk_X ‖ XWingLabel)\n\n" +
      "where XWingLabel = 5c2e2f2f5e5c (6 bytes). Ciphertext ct = ct_M ‖ ct_X (1120B). Security holds as long as SHA3-256 and at least one of X25519 or ML-KEM-768 remains secure.",
    usage: "Enter the 1216B pk hex and leave eseed empty for random (or supply 64B hex eseed to reproduce Appendix C vectors). Outputs ct and ss.",
    examples: [
      { in: "pk = e2236b35… (Appendix C Vector #1 1216B pk)", param: "eseed=3cb1eea988004b93… (64B vector)", out: "ct = b83aa828… (1120B)\nss = d2df0522128f09dd8e2c92b1e905c793d8f57a54c3da25861f10bf4ca613e384", desc: "Byte-exact reproduction of draft-connolly-cfrg-xwing-kem Appendix C Vector #1" },
    ],
    tips: [
      "Combiner order is ss_M first, ss_X second — swapping them breaks vector interoperability.",
      "Label 5c2e2f2f5e5c decodes to ASCII \\./ /^\\.",
      "Omitting ct_M from the combiner relies specifically on ML-KEM-768's FO transform properties.",
      "The trailing 32 bytes of the 1120B ct are the ephemeral X25519 public key.",
      "Security status (2026-12 verified): standardized ML-KEM-768 (FIPS 203) and X25519 remain unbroken; hybrid encapsulation protects against HNDL and requires constant-time scalar multiplication and ML-KEM encapsulation in production.",
    ],
    aka: ["X-Wing encaps", "X-Wing encapsulate", "XWing Encapsulate", "X-Wing encrypt", "X-Wing key encapsulation", "hybrid encapsulation", "X25519 ML-KEM-768 encapsulation", "PQC hybrid encaps", "X-Wing HPKE encap", "X-Wing combiner", "X-Wing shared secret", "draft-connolly-cfrg-xwing-kem encapsulation"],
  },
  xwingDecaps: {
    what: "Decapsulates ciphertext ct (1120B) with X-Wing 32-byte seed sk to recover the 32-byte shared secret ss.",
    principle:
      "Decapsulation (draft §5.5) re-expands sk into the ML-KEM-768 and X25519 private keys, splits ct = ct_M (1088B) ‖ ct_X (32B), computes ss_M and ss_X, and runs the SHA3-256 combiner with recomputed pk_X.\n\n" +
      "Any tampering with ct_M or ct_X causes the combiner output to diverge unpredictably from the sender's ss.",
    usage: "Enter ciphertext ct (1120B hex) and 32B private seed sk (hex). Outputs the 32B shared secret ss.",
    examples: [
      { in: "ct = b83aa828… (Appendix C Vector #1 1120B ct)", param: "sk=7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26", out: "ss = d2df0522128f09dd8e2c92b1e905c793d8f57a54c3da25861f10bf4ca613e384 (matches encaps ✓)", desc: "End-to-end vector #1 verification" },
    ],
    tips: [
      "sk is always the 32-byte seed, never a 2400B ML-KEM dk.",
      "Re-expanding from sk trades minor CPU time for strong key/ciphertext binding (MAL-BIND-K-PK/CT).",
      "Decapsulation errors manifest as mismatched 32B secrets rather than explicit exceptions.",
      "X-Wing is registered for HPKE (0x647a) and widely adopted for hybrid PQC migration.",
      "Security boundary (2026-12 verified): X25519, ML-KEM-768 (FIPS 203), and SHA3-256 remain unbroken at standardized parameters; production decapsulation MUST use constant-time, masked X25519 and ML-KEM FO implicit-rejection implementations against timing and ML-assisted side channels.",
    ],
    aka: ["X-Wing decaps", "X-Wing decapsulate", "XWing Decapsulate", "X-Wing decrypt", "X-Wing key decapsulation", "hybrid decapsulation", "X25519 ML-KEM-768 decapsulation", "PQC hybrid decaps", "X-Wing HPKE decap", "X-Wing secret recovery", "draft-connolly-cfrg-xwing-kem decapsulation", "X-Wing seed expand"],
  },
};
