/*
 * edu-xmss-lms.en.js — English edu cards for XMSS (RFC 8391) and LMS/HSS (RFC 8554).
 * Pure data, no imports or side effects.
 */
export default {
  xmssKeyGen: {
    what: "Generates an XMSS (RFC 8391) key pair: a 1024-leaf Merkle tree (XMSS-SHA2_10_256) with a 64-byte public key (root ‖ PUB_SEED) and three 32-byte secret seeds.",
    principle:
      "XMSS combines WOTS+ one-time signatures with a binary Merkle tree. Each leaf derives 67 chains of 15 iterations via SHA-256 with bitmasks, compressed through an L-tree into a leaf hash.\n\n" +
      "Merging all 1024 leaves via RAND_HASH yields the public root. PUB_SEED is public and provides domain separation across hash calls.",
    usage: "Leave SK_SEED, SK_PRF, and PUB_SEED empty for random generation, or supply fixed 32B KAT seeds. Outputs root, 64B/68B pk, and seeds.",
    examples: [
      { in: "(no input)", param: "Fixed KAT seeds", out: "root = B901B8D9332FE458…BB6DB84\npk  = B901B8D9…‖04562AD3…", desc: "Byte-identical to the official reference KAT" },
    ],
    tips: [
      "The compact 3×32B secret key signs up to $2^{h} = 1024$ messages.",
      "Do not swap SK_SEED (secret) and PUB_SEED (public bitmask seed).",
      "Supports both raw 64B pk and 68B OID-prefixed pk (0x00000001).",
      "Security status (2026-12 verified): XMSS (RFC 8391 / NIST SP 800-208) relies strictly on SHA-2 hash assumptions, remains unbroken at standardized parameters, and is completely immune to structured-lattice quantum bounds and non-standardized lattice/rank-metric breaks (e.g., HAWK). Production focus is monotonic state persistence and side-channel/fault hardening.",
    ],
    aka: ["XMSS keygen", "XMSS key generation", "RFC 8391 keygen", "XMSS-SHA2_10_256 key", "XMSS Merkle tree key", "hash-based signature keygen", "XMSS public key", "WOTS+ tree key", "post-quantum XMSS key", "XMSS root calculation", "stateful signature key", "XMSS key pair"],
  },
  xmssSign: {
    what: "Signs a message with XMSS: produces a 2500-byte signature = 4B index ‖ 32B randomness r ‖ 2144B WOTS+ signature ‖ 320B authentication path.",
    principle:
      "Deterministically derives $r = \\mathrm{PRF}(SK_{\\mathrm{PRF}}, \\mathrm{toByte}(idx,32))$, hashes $M' = H_{\\mathrm{msg}}(r \\| root \\| \\mathrm{toByte}(idx,32) \\| M)$, signs $M'$ with leaf $idx$'s WOTS+ key, and appends the 10-node authentication path.",
    usage: "Enter message (text/hex), seeds/root from keygen, and leaf index (0..1023).",
    examples: [
      { in: "(33-byte KAT message in hex)", param: "KAT seeds + root, idx=0", out: "Sig = 00000000‖404DFF9B…‖(WOTS+ 2144B)‖(auth 320B)", desc: "Matches official KAT byte-for-byte" },
    ],
    tips: [
      "CRITICAL: never reuse the same index for two distinct messages — WOTS+ reuse immediately compromises security.",
      "Production signers must persist the incremented index to non-volatile storage before releasing the signature.",
      "The leading 4 bytes encode the index; 2500B is the hallmark size of XMSS-SHA2_10_256.",
      "Security boundary (2026-12 verified): standardized XMSS parameters remain unbroken; in addition to strict state persistence, production implementations require constant-time and fault-resistant PRF and WOTS+ chain execution.",
    ],
    aka: ["XMSS sign", "XMSS signature", "RFC 8391 sign", "XMSS-SHA2_10_256 sign", "WOTS+ signature", "Merkle tree sign", "hash-based sign", "post-quantum XMSS sign", "stateful hash signature", "XMSS one-time signature", "XMSS authentication path", "L-tree signature"],
  },
  xmssVerify: {
    what: "Verifies an XMSS signature from the 64B/68B public key, message, and 2500B signature by reconstructing the Merkle root.",
    principle:
      "Reads index from the signature header, recomputes $M'$, completes each WOTS+ chain forward to recover the candidate WOTS+ public key, compresses via L-tree, and walks the authentication path to compare against root.",
    usage: "Enter message, public key (64B or 68B), and 2500B signature hex.",
    examples: [
      { in: "KAT message + KAT signature", param: "pk=B901B8D9…‖04562AD3…", out: "✓ Valid (WOTS+ → L-tree → Merkle path verified)", desc: "Any 1-byte modification fails" },
    ],
    tips: [
      "Verification takes ~1150 hash calls and does not need the private seeds.",
      "Verification alone cannot detect whether a sender reused an index across two separate messages.",
      "Check message encoding (text vs hex) and pk OID prefix if verification fails.",
      "Security status (2026-12 verified): XMSS hash-based verification remains unbroken at standardized parameters and unaffected by structured-lattice asymptotic quantum bounds.",
    ],
    aka: ["XMSS verify", "XMSS signature verification", "RFC 8391 verify", "XMSS check", "WOTS+ verify", "Merkle tree verify", "hash-based verify", "post-quantum verify", "XMSS root recomputation", "authentication path verify", "stateful signature verify", "XMSS pkFromSig"],
  },
  lmsSign: {
    what: "Signs with single-level LMS (RFC 8554) or two-level HSS: LM-OTS hash chains inside Merkle trees, with hierarchical trees reducing keygen cost.",
    principle:
      "LM-OTS derives secret elements deterministically from SEED and I and evaluates Winternitz hash chains with checksum. LMS combines leaves using domain-separated hashes (D_LEAF/D_INTR).\n\n" +
      "HSS stacks a top-level tree signing child tree public keys, cutting tree-generation work from $2^{h_1+h_2}$ to $2^{h_1}+2^{h_2}$.",
    usage: "Select single or two-level mode, h/w parameters, SEED/I/q/C values; reproduces RFC 8554 Appendix F Test Case 2.",
    examples: [
      { in: "The enumeration in the Constitution… (TC2 message)", param: "TC2 seeds/I/q/C", out: "HSS pk 60B + 3860B signature matching RFC 8554 TC2", desc: "RFC 8554 Appendix F Test Case 2" },
    ],
    tips: [
      "LMS signatures self-describe via embedded typecodes and leaf index q.",
      "w=8 yields shorter signatures (p=34) with 255-step chains; w=4 yields larger signatures with shorter chains.",
      "CRITICAL: never reuse q — LM-OTS one-time key reuse leaks private chain elements.",
      "Security status (2026-12 verified): LMS/HSS (RFC 8554 / NIST SP 800-208) relies strictly on hash assumptions, remains unbroken at standardized parameters, and is immune to structured-lattice quantum bounds and non-standardized candidate breaks. Production signers require atomic monotonic state updates plus constant-time/fault-hardened LM-OTS execution.",
    ],
    aka: ["LMS sign", "HSS sign", "RFC 8554 sign", "HSS hierarchical signature", "LM-OTS sign", "Leighton-Micali signature", "LMS hash signature", "hash-based signature LMS", "post-quantum LMS", "multi-level Merkle signature", "SP 800-208 LMS", "LMS signing tool"],
  },
  lmsVerify: {
    what: "Verifies an LMS or HSS signature by recovering the LM-OTS key candidate and walking the domain-separated Merkle path(s) to the public root K.",
    principle:
      "Completes each element by $2^{w} - 1 - a_i$ hash steps, hashes via D_LEAF/D_INTR up to the root, and (for HSS) chains verification from the top public key down through each child public key to the message.",
    usage: "Enter message, 60B HSS (or 56B LMS) public key, and signature hex.",
    examples: [
      { in: "The powers not delegated to the United States… (TC1 message)", param: "TC1 60B HSS pk + 2644B sig, format=HSS", out: "✓ Valid (recomputed root matches K)", desc: "RFC 8554 Appendix F Test Case 1" },
    ],
    tips: [
      "Fast verification makes LMS/HSS well suited for firmware and secure-boot verification.",
      "Check typecodes, pk/sig byte lengths, and message encoding when debugging failures.",
      "Verification cannot detect whether two signatures reused the same q.",
      "Security status (2026-12 verified): LMS/HSS relies purely on standardized hash primitives and remains unbroken, complementing lattice schemes (ML-DSA / FN-DSA) in crypto-agile architectures.",
    ],
    aka: ["LMS verify", "HSS verify", "RFC 8554 verify", "LM-OTS verify", "Leighton-Micali verify", "LMS signature check", "hash-based verify LMS", "post-quantum verify LMS", "HSS chain verify", "Merkle tree verify LMS", "LMS signature verification", "SP 800-208 verify"],
  },
};
