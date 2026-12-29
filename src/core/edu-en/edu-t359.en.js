/*
 * English edu cards for RSA signing, elliptic curve point arithmetic, and ML-KEM (FIPS 203).
 *
 * Partial shard by design: the English layer only covers ops that have been translated;
 * anything missing falls back to Chinese automatically (see getEdu in eduContent.js).
 *
 * Pure data, no side effects. Export contract matches eduContent.js header.
 */
export default {
  rsaSign: {
    what: "RSA signing: RSASSA-PKCS#1 v1.5 and PSS modes (RFC 8017); the private key may be given as decimal (n,d) or PEM.",
    principle:
      "v1.5 is \"build the template, then exponentiate\": hash the message, wrap it in a DigestInfo, prefix 0001 + a run of FF + 00 to form EM, and the signature is $s = EM^d \\bmod n$ — deterministic, so the same key and message always give the same result.\n\n" +
      "PSS is \"salt, then hash again\": EM embeds a random salt and DB is produced through an MGF1 mask, with the same final exponentiation — a different salt each time means two signatures differ, which is by design, not a bug (it resists certain chosen-ciphertext attacks).\n\n" +
      "Three private-key forms are accepted: decimal n,d; PKCS#1 RSA PRIVATE KEY PEM; PKCS#8 PRIVATE KEY PEM. The PSS salt length defaults to hLen and can be set to 0/16/20/32/max.",
    usage: "Message + private key (pick a form), with signature mode / hash / salt length as needed. Outputs the signature in hex and decimal, plus the full EM intermediate values.",
    examples: [
      { in: "attack at dawn", param: "PKCS#1 v1.5, SHA-256, 1024-bit PKCS#8 PEM private key", out: "signature s (hex, 128 bytes) = 798e63c8301652200538d6be40351785558719724596f24c4260bdb614481ce4e6b92886b70ee196a3fb9afc183d5fd7411d9700b7cd5817b5bf2c6130cc3d05969c973af3dd5e20b5a3567fa5a868d056d80da29cce3d76c722f9f2ee036bedf6ba96b23428befda5e0a5f043773749cf7610a12162be589d91d983ac3d80ee", desc: "Deterministic: re-running before the key changes is byte-for-byte identical, and it can be cross-checked with openssl dgst -sha256 -sign" },
      { in: "same message, PSS mode", param: "PSS, SHA-256, sLen=hLen", out: "two runs produce different signatures (random salt) — expected", desc: "PSS randomness" },
    ],
    tips: [
      "A 512-bit modulus cannot run PSS with SHA-256 or stronger (emLen < hLen+sLen+2 fails immediately) — use a bigger key or a shorter salt.",
      "The classic CTF \"Bleichenbacher'06 signature forgery\" targets verifiers that do not check the FF padding length — the RSA Verify output shows why byte-for-byte comparison on the verifying side matters.",
      "Signing is not encryption: what is signed is the encoded hash block, not the plaintext itself; do not use a decryption op to recover EM and pass it off as a signature.",
      "Deployment warning: if a server exposes a raw unpadded RSA signing/decryption oracle (e.g. raw PKCS#11 operations on an HSM, or blind-signature protocols), the 2026 eNFS attack (Shea / Haller / Suhl / Heninger / Thomé) lets an attacker forge arbitrary signatures offline for a long time, without factoring the modulus. Regular signatures that correctly use PKCS#1 v1.5 / PSS padding do not expose such an oracle.",
    ],
    aka: ["rsa签名", "rsa sign", "rsassa", "rsassa-pkcs1-v1_5", "pkcs1 v1.5", "rsassa-pss", "pss签名", "rsa私钥签名", "sha256withrsa", "rsa sha256签名", "openssl dgst -sign", "rsa signature", "消息签名", "数字签名rsa", "rsa signing", "pkcs#1 v1.5 signature", "rsa-pss signature"],
  },
  eccCalc: {
    what: "Elliptic-curve point arithmetic: add, subtract, multiply and double. Includes 155 named parameter sets and coordinate models plus the ristretto255, decaf448, jq255s and jq255e prime-order groups, and custom prime fields. Aliases do not count twice; different coordinate models remain explicit.",
    principle: "On $y^2 \\equiv x^3 + ax + b \\pmod{p}$, adding two points takes the inverse of the third intersection of their line with the curve. Doubling uses the tangent. Scalar multiplication $k \\cdot P$ uses repeated doubling and addition. Negative $k$ multiplies the inverse point.\n\n" +
      "Binary curves use $y^2+xy=x^3+ax^2+b$ over a polynomial field. SEC 1 compression uses the low bit of $y \\cdot x^{-1} \\in \\mathbb{F}_{2^m}$ (zero when x is zero), not the prime-field y parity. New presets do not reduce scalars modulo the base-point order: an arbitrary point may lie outside that subgroup.\n\n" +
      "Parameters: SEC 2 v1/v2, RFC 5639 §§3–4, NIST SP 800-186, SafeCurves, Arkworks, MIRACL Core, GB/T 32918.5-2017 §3 and RFC 8998 §3.2.1. Historical and illustrative curves are for compatibility/research only; generic discrete-log strength for P-192 is about 96 bits, and `SafeCurves-Anomalous` ($n=p$) is completely insecure. This variable-time point calculator does not extend signing, key-agreement, G2, pairing or key-format support.",
    usage: "Choose `add`, `sub`, `mul` or `double`, P, Q and scalar k. Weierstrass/binary points accept SEC 1 hex. Edwards/Montgomery models use decimal or 0x affine `x,y`, not EdDSA/X25519 bytes. FourQ uses exact strings `[[\"0xReX\",\"0xImX\"],[\"0xReY\",\"0xImY\"]]`. Ristretto255/decaf448 use RFC 9496 canonical 32/56-byte hex. jq255s/jq255e use their own canonical 32-byte hex encoding (little-endian field value); no SEC 1 prefix, affine coordinates or do255 bytes. All support `G` and `O`. Custom prime fields use `p/a/b/Gx/Gy/n`.\n\n```text\ncurve=Pallas\nop=mul\nP=G\nk=17\n```",
    examples: [
      {"in":"","param":"curve=jq255s, op=mul, P=G, k=2","out":"8f98e9f272d01d4cf1b661debb86bd1acf0278a718d493da1296a7638b13bb10","desc":"2G on jq255s, independently reproduced with the author's Python and Go implementations.","run":{"dir":"run","params":{"curve":"jq255s","op":"mul","P":"G","k":"2"},"match":"contains"}},
      {"in":"","param":"curve=C13318, op=mul, P=G, k=2","out":"0478cb271ee27ce959e8aa3588943f246015f66434292dfbe1cd36384760c5a96a30f0533a94780044196584ce00322c07d139cf1cfafcfa6007772661131831aa","desc":"2G on C13318, computed independently with the pinned reference implementation.","run":{"dir":"run","params":{"curve":"C13318","op":"mul","P":"G","k":"2"},"match":"contains"}},
      {"in":"","param":"curve=GOLDILOCKS, op=mul, P=G, k=2","out":"0x49dcbc5c6c0cce2c1419a17226f929ea255a09cf4e0891c693fda4be70c74cc301b7bdf1515dd8ba21aee1798949e120e2ce42ac48ba7f30,0xd49077e4accde527164b33a5de021b979cb7c02f0457d845c90dc3227b8a5bc1c0d8f97ea1ca9472b5d444285d0d4f5b32e236f86de51839","desc":"2G on MIRACL pre-2023 GOLDILOCKS (equals 4G on RFC 8032 Edwards448), independently verified in Python.","run":{"dir":"run","params":{"curve":"GOLDILOCKS","op":"mul","P":"G","k":"2"},"match":"contains"}},
      { in: "P=G, k=2", param: "Scalar multiplication, secp256k1", out: "04c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee51ae168fea63dc339a3c58419466ceaeef7f632653266d0e1236431a950cfe52a", desc: "Uncompressed 2G" },
      {"in":"","param":"curve=secq256k1, op=mul, P=G, k=7","out":"04fe60ee504a86133e310f6effc6ae4d04284d73ddb661c946eebc77086a8551c1d34d28c6196fd290e0e25b4754f4b82ff03d037c6d06548962d3b67a4b452e38","run":{"dir":"run","params":{"curve":"secq256k1","op":"mul","P":"G","k":"7"},"match":"contains"},"desc":"7G on secq256k1, independently computed and checked byte for byte."},
    ],
    tips: [
      "P-192 and P-224 are for legacy compatibility and teaching. A point-arithmetic preset does not imply signing, key agreement or key-format support.",
      "jq255s and jq255e are prime-order quotient groups, not two additional ordinary affine models. Their Jacobi quartics are $e^2=-u^4+2u^2+1$ and $e^2=8u^4+1$. Representatives $(e,u)$ and $(-e,-u)$ denote the same element. Encoding selects even $e$ and writes $u$ as 32 little-endian bytes. Zero bytes represent the identity, permitted for this calculator but forbidden as an ECDH public key. Scalars, including negative integers, are reduced modulo the prime group order; the input limit is 4096 bits. [Pornin 2022, sections 5–6](https://doubleodd.group/doubleodd-jq.pdf) defines these encodings. This variable-time public calculator does not implement jq255 ECDH, Schnorr signatures or hash-to-curve; jq255 and older do255 encodings are not interchangeable.",
      "MIRACL research presets cover HIFIVE, C13318, C1665, MDC, Tweedledum/Tweedledee, GOLDILOCKS, BN254CX, FP256BN/FP512BN, BN462/BN158 and BLS12/24/48 public G1 arithmetic from the [pinned original tables](https://github.com/miracl/core/tree/a6df6733c1ad1ad0918306abd0c3983b4cd4a58c/javascript/src). `GOLDILOCKS` (alias `MIRACL-GOLDILOCKS`) preserves MIRACL's pre-2023 Goldilocks base point on $x^2+y^2 \\equiv 1 - 39081x^2y^2 \\pmod{p}$ with $G_{\\text{GOLDILOCKS}} = 2 \\cdot G_{\\text{Edwards448}}$ ($G_x \\equiv -\\sqrt{5}/3 \\pmod{p}$), kept distinct from RFC 8032 `Edwards448` (also active MIRACL `ED448`) and SafeCurves' paper generator ($G_y = 19$). The reported `h` is the full group cofactor; C1665 and BN158 are for historical research only. These presets do not add ECDSA, ECDH, G2 or pairing support.",
      "`SafeCurves-Anomalous` (alias `Anomalous`) is the SafeCurves illustrative 204-bit anomalous curve ($n = p$, trace $t = 1$): **COMPLETELY INSECURE** because Smart's / Semaev's / Satoh–Araki's $p$-adic additive transfer solves ECDLP in linear time. Included strictly for education and Smart-attack benchmarking — NEVER use for cryptography.",
      "secq256k1 exchanges the base and scalar fields of secp256k1. It is a separate research curve, not a SEC 2 standardized curve. Parameters come from a [pinned Arkworks revision](https://github.com/arkworks-rs/algebra/blob/722284bc16aaf3eae2c49a28840477745b37ac46/curves/secq256k1/src/curves/mod.rs); this tool provides public point arithmetic only.",
      "Includes SEC, Brainpool, NIST models, SM2/SM9, GOST, FRP, NUMS, Pasta, BN/BLS/BW/MNT G1, Jubjub/BabyJubjub/Bandersnatch, FourQ, Stark, MIRACL (including GOLDILOCKS), SafeCurves (including the insecure teaching curve Anomalous) and historical ANSI/WTLS/Oakley domains. Research and legacy presets are not protocol recommendations. G1 arithmetic does not imply G2, pairing or proof-system support.",
      "`Infinity` is the group identity, for example when adding a point to its inverse.",
    ],
    aka: ["ECC calculator", "elliptic curve calculator", "elliptic curve point arithmetic", "EC point addition", "EC point subtraction", "EC point doubling", "EC scalar multiplication", "multiply base point", "generator point calculation", "point at infinity", "secp256k1 point calculator", "jq255s", "jq255e", "Jacobi quartic", "double-odd group", "GOLDILOCKS", "MIRACL-GOLDILOCKS", "SafeCurves-Anomalous", "Anomalous"],
  },
  mlkemKeyGen: {
    what: "Generates ML-KEM (Module-Lattice-Based Key-Encapsulation Mechanism, FIPS 203) key pairs for ML-KEM-512/768/1024. Seeds d and z can be fixed for reproducible vectors.",
    principle:
      "ML-KEM evolved from CRYSTALS-Kyber and was standardized in NIST FIPS 203 (2024). Security is based on Module-LWE over structured lattices.\n\n" +
      "Key generation derives the PKE encapsulation key ek and decryption key dk_PKE from seed d, then forms dk = $dk_{\\mathrm{PKE}} \\| ek \\| H(ek) \\| z$ for the Fujisaki-Okamoto transform.\n\n" +
      "Parameter sets correspond to NIST security categories 1/3/5 (ML-KEM-512/768/1024, roughly AES-128/192/256). Pure JS implementation runs in milliseconds for ML-KEM-768.",
    usage: "Select the parameter set; supply optional 32-byte hex seeds d and z for reproducible teaching vectors (leave empty for random generation). Outputs ek, dk, and seed echo.",
    examples: [
      { in: "(empty input)", param: "ML-KEM-768, d=00112233…ccddeeff (32B), z=11223344…ddeeff11 (32B)", out: "Public key ek (1184 B): d245c5841315e9278481d41acd54081c1a15c2281c0c2a5e4d22524cf57dcb59… (reproducible for fixed seeds)", desc: "Byte-identical across runs when d and z are fixed" },
    ],
    tips: [
      "Key sizes act as fingerprints: 512 ek=800B; 768 ek=1184B / dk=2400B; 1024 ek=1568B (ct=1088B for 768).",
      "Chrome, OpenSSH, and Signal deploy hybrid X25519 + ML-KEM-768 key exchange against Harvest-Now-Decrypt-Later threats.",
      "Security status (2026-12 verified): standardized ML-KEM-512/768/1024 (FIPS 203) remain cryptographically unbroken. The 2026 Lean-4-formalized $n^{O(\\log n)}$ structured-lattice quantum bound is purely asymptotic with galactic constants (requiring far over $2^{1000}$ quantum operations on practical parameters and offering no classical speedup); practical breaks targeted non-standardized candidates (such as withdrawn HAWK) or reduced-dimension toy parameters.",
      "Deployment guidance: prefer hybrid deployment (e.g., X-Wing = X25519 + ML-KEM-768) and use constant-time, masked implementations in production to protect against timing, power/EM, and ML-assisted side channels. Fixed seeds are for testing only.",
    ],
    aka: ["ml-kem", "mlkem keygen", "ML-KEM key generation", "kyber", "crystals kyber", "kyber768", "ml-kem-768", "ml-kem-512", "ml-kem-1024", "fips 203", "post-quantum keygen", "post-quantum", "pqc", "module-lattice kem", "kem key generation", "ml-kem keypair"],
  },
  mlkemEncaps: {
    what: "ML-KEM encapsulation: takes a recipient encapsulation key ek and outputs ciphertext ct and a 32-byte shared secret SS.",
    principle:
      "Encapsulation derives randomness m, runs K-PKE.Encrypt to generate ciphertext ct, and computes SS via key derivation from m and H(ek).\n\n" +
      "Unlike public-key encryption of arbitrary messages, a KEM encapsulates a uniform shared secret suitable for symmetric AEAD keys.\n\n" +
      "Randomness m can be fixed (32-byte hex) for KAT reproduction or left empty for random generation; includes ek modulus/type checks.",
    usage: "Enter public key ek (hex), choose the matching parameter set, and optionally fix 32-byte hex randomness m. Outputs ct and SS.",
    examples: [
      { in: "d245c5841315e9278481d41acd54081c… (ML-KEM-768 ek from keygen)", param: "ML-KEM-768, m=0f1e2d3c…2e1f0 (32B)", out: "Ciphertext ct (1088 B): 1eeacd9f5c2b6488009701641700ba85061cfa22… / Shared secret SS (32 B): 468ec2590278fc19fe43183b1fa0426233639b2aecc69aa642445635dc4990ef", desc: "Matches ML-KEM decapsulation with the paired dk" },
    ],
    tips: [
      "Encapsulation and decapsulation must use the same parameter set; mismatched ek lengths fail modulus/type validation.",
      "Fixed m reproduces exact ct/SS for KAT verification; production callers must use fresh CSPRNG randomness.",
      "In hybrid mode (such as X-Wing = X25519 + ML-KEM-768), combine SS with the classical ECDH secret via a domain-separated KDF rather than using raw SS directly.",
      "Standardized FIPS 203 parameter sets remain unbroken; production encapsulation should use constant-time polynomial and sampling routines to prevent side-channel leakage of randomness m.",
    ],
    aka: ["ml-kem encaps", "mlkem encaps", "kyber encaps", "key encapsulation", "encapsulation", "kem encaps", "shared secret encapsulation", "post-quantum key exchange", "kem ct", "ML-KEM ciphertext", "kyber encrypt", "fips 203 encapsulation"],
  },
  mlkemDecaps: {
    what: "ML-KEM decapsulation: recovers the 32-byte shared secret SS from private key dk and ciphertext ct, using implicit rejection on tampered ciphertexts.",
    principle:
      "Decapsulation decrypts m', re-encrypts via the Fujisaki-Okamoto transform to compare against ct, and outputs the genuine SS on match. On mismatch it returns pseudorandom $\\bar{K} = J(z \\| c)$ without throwing an error (implicit rejection per FIPS 203).\n\n" +
      "Implicit rejection prevents chosen-ciphertext (CCA) decryption oracles by avoiding distinguishable failure messages.",
    usage: "Enter private key dk (hex), supply ciphertext ct (hex) in parameters, and select the parameter set.",
    examples: [
      { in: "473049972928207944d8fc6e0c1a3d1d… (ML-KEM-768 dk from keygen)", param: "ML-KEM-768, ct=1eeacd9f5c2b6488… (encaps output)", out: "Shared secret SS (32 B): 468ec2590278fc19fe43183b1fa0426233639b2aecc69aa642445635dc4990ef", desc: "Matches the encapsulator's SS byte-for-byte" },
      { in: "Same dk, last byte of ct tampered", param: "Same", out: "SS = b41de26076b009668133e97cb200fd90251a46bbe660198570b5b3d6f372a0dc + note: implicit rejection path (re-encryption mismatch, pseudorandom K̄)", desc: "Tampering returns pseudorandom K̄ instead of raising an error" },
    ],
    tips: [
      "If both sides' SS mismatch, verify ct truncation/tampering, parameter set, and full dk integrity ($dk_{\\mathrm{PKE}} \\| ek \\| H(ek) \\| z$).",
      "Always returning a 32-byte key on tampered ct is intentional implicit rejection to block CCA oracles.",
      "Security boundary: standardized FIPS 203 parameter sets remain unbroken, but production decapsulation (especially ciphertext comparison and implicit rejection) MUST be constant-time and masked against timing/power/EM/ML-assisted side channels. Pure JS here is diagnostic/educational.",
    ],
    aka: ["ml-kem decaps", "mlkem decaps", "kyber decaps", "decapsulation", "kem decaps", "shared secret recovery", "implicit rejection", "post-quantum decapsulation", "kyber decrypt", "fujisaki-okamoto", "fips 203 decapsulation", "ml-kem decrypt"],
  },
};
