// Edu content shard: block cipher mode falsification audit & misuse toolkits (blockModeAudit / cbcMacForge / keystreamReuse). Pure data, no import, no side effects.
const auditEcbRep = "025eb4a43cdfaa4713810ac5a8fd7822025eb4a43cdfaa4713810ac5a8fd7822a82679f39b30ef738000b5421e005672";
const cbcMacSm4A = "user=alice&role=guest";
const cbcMacSm4MacA = "5c461933342abaa1fedc05f81080a8ea";
const cbcMacSm4B = "admin=true&transfer=999999";
const ksCt1 = "a0a1a2a3a4a5a6a7a8a9aaabacadaeaf2bc685e530d42ca896d3e613eed6d82784faba77928277f42e319e94965d5082fa";
const ksPt1 = "XXADERuser=alice&role=guest&note=ok";
const ksCt2 = "oKGio6SlpqeoqaqrrK2ur4dNK8aF5SPLKL3Qwf4I6NKTCoTwuTmQg031P3SfjYdKCIns";

export default {
  blockModeAudit: {
    what: "Block cipher mode falsification audit: eliminates impossible candidates among ECB, CBC, CFB, OFB, CTR, GCM, XTS, CCM, and OCB via length alignment, internal block repeats, cross-sample correlation, injective bipartite pairing, and controlled perturbation error-propagation differentials, while flagging misuse risks and companion ops.",
    principle:
      "Every elimination rule is grounded in algebraic invariants rather than ad-hoc heuristics:\n\n" +
      "① **Structural & Length Checks (`single` / `multi_independent`)**: Unstealed `ECB`/`CBC` require block-aligned lengths $|C| \\equiv 0 \\pmod b$; `XTS`, `GCM`, `CCM`, and `OCB` are defined only for 128-bit blocks ($b=16$) and require minimum block or $t$-byte AEAD tag overhead ($|C|-|P|=t$). Repeated $b$-byte blocks directly hit deterministic `ECB` (or same-tweak `XTS`) and eliminate randomized or chained modes.\n\n" +
      "② **Cross-Sample & Bipartite Matching (`multi_same_mode` / `one_to_one_pairing`)**: Identical plaintexts yielding distinct ciphertexts under the same key falsify `ECB`; post-divergence identical blocks at the same offset falsify `CBC`/`CFB`; cross-offset repeats eliminate everything except `ECB`. `one_to_one_pairing` solves exact bipartite reachability over Hall constraints to narrow per-sample forced modes.\n\n" +
      "③ **Controlled Perturbation (`perturbation_experiment`)**: Given same-key, same-IV pairs with controlled plaintext delta $\\Delta P_j$ in block $j$: exact XOR linearity $\\Delta C = \\Delta P$ with $|C|=|P|$ hits `CTR`/`OFB` (eliminating `ECB`/`CBC`/`XTS` and `CFB` when trailing blocks exist); $\\Delta C_{\\text{body}}=\\Delta P$ plus $|C|-|P|=t, \\Delta T\\ne 0$ hits `GCM`/`CCM`; linear block $j$ followed by avalanche hits `CFB`; localized avalanche only in block $j$ hits `ECB`/`XTS` (or `OCB` when accompanied by tag delta $\\Delta T\\ne 0$); avalanche propagating across all subsequent blocks hits `CBC`.",
    usage:
      "Paste a single ciphertext, multiple line-separated ciphertexts, or structured JSON into the main input. Select `relation` (5 types), `blockSize` (16 or 8 bytes), `inputEnc`, and `tagLength`. For perturbation or plaintext-length checks, provide line-aligned plaintexts in `plaintexts` and select `plaintextEnc`. Optionally restrict `selectedModes` or switch `outputFormat` to JSON.",
    examples: [
      {
        in: auditEcbRep,
        param: "relation=single; blockSize=16; outputFormat=report",
        out: "ECB  [HIT]",
        desc: "OpenSSL SM4-ECB sample with repeated blocks: hits ECB and eliminates CBC/CFB/OFB/CTR/GCM/CCM/OCB",
        run: { dir: "run", params: { relation: "single", blockSize: "16", outputFormat: "report" }, match: "contains" },
      },
    ],
    formulas: [
      { tex: "\\Delta C_j = \\Delta P_j,\\quad \\Delta C_{i>j} = 0", caption: "CTR / OFB / detached GCM·CCM body: bit-level XOR linearity without error propagation (NIST SP 800-38A/C/D)" },
      { tex: "\\Delta C_j = \\Delta P_j,\\quad \\Delta C_{i>j} \\ne \\Delta P_{i>j}", caption: "Full-block CFB (e.g. CFB-128): XOR-linear first perturbed block followed by avalanche propagation" },
      { tex: "\\Delta C_{i<j}=0,\\quad \\Delta C_j \\ne \\Delta P_j,\\quad \\Delta C_{i>j} \\ne 0", caption: "CBC mode: avalanche in block j propagating across all subsequent ciphertext blocks" },
      { tex: "|C| - |P| = t \\in \\{4,6,8,10,12,13,14,15,16\\},\\quad \\Delta T \\ne 0", caption: "AEAD tag overhead and tag sensitivity to plaintext changes (SP 800-38C/D, RFC 7253)" },
    ],
    tips: [
      "Use at least 3 blocks and perturb an interior block during `perturbation_experiment` so prefix preservation, block-j linearity/avalanche, and post-block propagation are all observable.",
      "Standards: NIST SP 800-38A (ECB/CBC/CFB/OFB/CTR), SP 800-38C (CCM), SP 800-38D (GCM), SP 800-38E (XTS), RFC 7253 (OCB3), and GB/T 17964-2021.",
    ],
    aka: [
      "block mode audit", "block cipher mode identification", "mode falsification engine", "ECB CBC CTR distinguish",
      "error propagation analysis", "perturbation differential", "ciphertext mode detection", "SP 800-38A audit",
      "AEAD tag analysis", "XTS OCB CCM audit", "one to one mode pairing", "cryptographic mode elimination",
    ],
  },

  cbcMacForge: {
    what: "Unisolated variable-length CBC-MAC concatenation forgery: given message A, MAC(A), and target message B, constructs M* = pad(A) || (B_0 ⊕ MAC(A)) || B_1..B_k such that CBC-MAC(M*) equals CBC-MAC(B) without knowing the secret key; includes optional real-cipher key verification.",
    principle:
      "Textbook CBC-MAC (ISO/IEC 9797-1 MAC Algorithm 1, IV=0) chains $Y_i = E_K(Y_{i-1} \\oplus M_i)$ and outputs $T = Y_{n-1}$.\n\n" +
      "Without length-prefix framing, independent key separation (e.g. EMAC), or CMAC subkey blinding (RFC 4493), feeding $\\mathrm{pad}(A)$ advances the CBC state to $\\mathrm{MAC}(A)$. XORing $B_0$ with $\\mathrm{MAC}(A)$ cancels that chaining value at the encryption input: $\\mathrm{MAC}(A) \\oplus (B_0 \\oplus \\mathrm{MAC}(A)) = B_0$. Every subsequent block $B_1\\dots B_{s-1}$ then transitions identically to computing $\\mathrm{CBC\\text{-}MAC}(B)$ alone.\n\n" +
      "Note: If the verifier applies PKCS#7 padding on raw input and $|B| < b$ (only 1 padded block in $B$), the XORed splice sits in the final block and breaks padding bytes. Whenever $\\mathrm{pad}(B)$ spans $\\ge 2$ blocks ($|B| \\ge b$) or `NoPadding` is used, the unpadded $M^*$ re-pads identically to $M^*_{\\text{padded}}$.",
    usage:
      "Supply message A in the main input (UTF-8/Hex/Base64), known `macA` (Hex/Base64), and target `msgB`, choosing cipher (`SM4`, `AES-128/192/256`, `DES`, `3DES`) and deterministic padding (`pkcs7`, `none`, `bit`, `ansix923`, `zero`). Supplying optional `testKey` invokes the live block cipher cores to verify `CBC-MAC(M*) === CBC-MAC(B)`.",
    examples: [
      {
        in: cbcMacSm4A,
        param: `cipher=SM4; padding=pkcs7; macA=${cbcMacSm4MacA}; msgB=${cbcMacSm4B}`,
        out: "CBC-MAC(B): true",
        desc: "Keyless SM4 CBC-MAC splice forgery yielding an exact unpadded M* matching MAC(B)",
        run: {
          dir: "run",
          params: { cipher: "SM4", padding: "pkcs7", macA: cbcMacSm4MacA, msgB: cbcMacSm4B },
          match: "contains",
        },
      },
    ],
    formulas: [
      { tex: "Y_0 = E_K(M_0),\\quad Y_i = E_K(Y_{i-1} \\oplus M_i),\\quad \\mathrm{MAC}(M) = Y_{n-1}", caption: "CBC-MAC chaining state recurrence (IV = 0^b, ISO/IEC 9797-1 MAC1)" },
      { tex: "M^* = \\mathrm{pad}(A) \\parallel (B_0 \\oplus \\mathrm{MAC}(A)) \\parallel B_1 \\parallel \\cdots \\parallel B_{s-1}", caption: "Concatenation splice cancelling the intermediate CBC chaining value" },
      { tex: "E_K\\big(\\mathrm{MAC}(A) \\oplus (B_0 \\oplus \\mathrm{MAC}(A))\\big) = E_K(B_0) \\implies \\mathrm{MAC}(M^*) = \\mathrm{MAC}(B)", caption: "Algebraic cancellation proving CBC-MAC(M*) equals MAC(B)" },
    ],
    tips: [
      "Mitigation: use CMAC (RFC 4493 / NIST SP 800-38B subkey XOR), HMAC, or standard AEAD (GCM/CCM) instead of raw variable-length CBC-MAC.",
      "References: ISO/IEC 9797-1 MAC Algorithm 1, NIST SP 800-38B (CMAC), GB/T 17964-2021, and GB/T 32907-2016.",
    ],
    aka: [
      "CBC-MAC forgery", "CBC-MAC length extension", "CBC-MAC concatenation attack", "variable-length CBC-MAC",
      "SM4 CBC-MAC forgery", "AES CBC-MAC splice", "DES CBC-MAC attack", "ISO 9797-1 MAC1 flaw",
      "CBC chaining splice", "unpadded CBC-MAC forgery", "CBC-MAC extension", "CMAC vs CBC-MAC",
    ],
  },

  keystreamReuse: {
    what: "Unified stream / CTR / OFB keystream reuse & bit-flip toolkit: supports 4-offset keystream recovery decryption (`recover_decrypt`), targeted plaintext tampering (`tamper`), and multi-ciphertext simultaneous crib propagation (`multi_crib`).",
    principle:
      "CTR, OFB, and synchronous stream ciphers encrypt via bytewise XOR: $C = P \\oplus S$.\n\n" +
      "① **Four-Offset Recovery (`recover_decrypt`)**: When ciphertexts carry IV headers or misaligned prefixes, recover $KS[i] = C_1[o_{C1}+i] \\oplus P_1[o_{P1}+i]$ and decrypt $P_2[k] = C_2[o_{C2}+k] \\oplus KS[o_{KS}+k]$ with strict bounds verification.\n\n" +
      "② **Stream Tampering (`tamper`)**: Without authentication, $C^* = KS \\oplus P_{\\text{target}} = C \\oplus P_{\\text{known}} \\oplus P_{\\text{target}}$ replaces targeted fields in-place or across reused streams.\n\n" +
      "③ **Multi-Ciphertext Crib Propagation (`multi_crib`)**: Given a crib at `(cribLine, cribOffset)`, extracts the keystream slice and applies it across every ciphertext simultaneously, reporting aligned ASCII, hex, and printable ratios.",
    usage:
      "Choose mode: `recover_decrypt` takes `ct1`, `pt1`, `ct2` (falls back to main input) and 4 zero-based byte offsets; `tamper` takes `ct1`, `pt1`, `targetPt` (plus optional `ct2`); `multi_crib` reads multiline Hex/Base64 ciphertexts from main input with `crib`, `cribLine`, and `cribOffset`.",
    examples: [
      {
        in: ksCt2,
        param: `mode=recover_decrypt; ct1=${ksCt1}; pt1=${ksPt1}; ct1Offset=16; pt1Offset=2; ct2Offset=22; ksOffset=4`,
        out: "UTF-8: flag{stream_offset_recovered}",
        desc: "AES-128-CTR with 16B IV headers and shifted plaintext prefix aligned via all 4 offsets",
        run: {
          dir: "run",
          params: {
            mode: "recover_decrypt",
            ct1: ksCt1,
            pt1: ksPt1,
            ct1Offset: 16,
            pt1Offset: 2,
            ct2Offset: 22,
            ksOffset: 4,
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      { tex: "KS[i] = C_1[o_{C1}+i] \\oplus P_1[o_{P1}+i]", caption: "Offset-aligned keystream recovery (NIST SP 800-38A CTR/OFB)" },
      { tex: "P_2[k] = C_2[o_{C2}+k] \\oplus KS[o_{KS}+k]", caption: "Offset-aligned target ciphertext decryption" },
      { tex: "C^*[w+k] = KS[o_{KS}+k] \\oplus P_{\\text{target}}[k]", caption: "Targeted stream bit-flipping without MAC verification" },
    ],
    tips: [
      "All offsets (`ct1Offset`, `pt1Offset`, `ct2Offset`, `ksOffset`, `cribLine`, `cribOffset`) are 0-based integers with strict out-of-bounds rejection.",
      "For AEAD modes (GCM/CCM/ChaCha20-Poly1305), payload tampering alone will still fail tag verification unless tags are forged separately. Standards: NIST SP 800-38A §§6.4–6.5, GB/T 17964-2021.",
    ],
    aka: [
      "keystream reuse", "many-time pad", "two-time pad", "CTR nonce reuse",
      "OFB keystream recovery", "stream cipher bit-flip", "CTR tamper", "multi-ciphertext crib",
      "crib propagation", "offset keystream XOR", "reused nonce attack", "NIST SP 800-38A misuse",
    ],
  },
};
