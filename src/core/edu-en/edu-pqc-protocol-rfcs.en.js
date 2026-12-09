/*
 * edu-pqc-protocol-rfcs.en.js — English edu shard for Post-Quantum Protocol Wire Formats & Key/Signature
 * Encapsulation across 8 current IETF PQC RFCs + OpenSSH PQ Hybrid KEX.
 * Pure data module, zero imports, zero side effects; aka >= 12 non-Han per op; all examples runnable.
 */

const RFC9909_SLH128S_PEM =
  "-----BEGIN PRIVATE KEY-----\n" +
  "MFICAQAwCwYJYIZIAWUDBAMUBECiJjvKRYYINlIxYASVI9YhZ3+tkNUetgZ6Mn4N\n" +
  "HmSlASuBCex3fKpOHwJMz8+Ul9mRgFCSgPQlavKwevgCibSU\n" +
  "-----END PRIVATE KEY-----";

const RFC9936_KEMRI512_HEX =
  "a4820370060b2a864886f70d0109100d033082035f0201008008aabbccdd11223344300b060960864801650304040104820300" +
  "11".repeat(768) +
  "300d060b2a864886f70d010910031c020110a0060404aabbccdd300b06096086480165030401050418" +
  "22".repeat(24);

const RFC9882_CMS_MLDSA44_HEX =
  "308209e206092a864886f70d010702a08209d3308209cf020103310d300b0609608648016503040203301406092a864886f70d010701a007040568656c6c6f318209a33082099f02010380080102030405060708300b0609608648016503040203300b060960864801650304031104820974" +
  "ab".repeat(2420);

const RFC10082_CMS_COMP44_HEX =
  "30820a2106092a864886f70d010702a0820a1230820a0e020103310d300b0609608648016503040203301406092a864886f70d010701a007040568656c6c6f318209e2308209de02010380080102030405060708300b0609608648016503040203300a06082b06010505070627048209b4" +
  "ab".repeat(2420) +
  "cd".repeat(64);

const RFC10024_TLS_X25519MLKEM768_SRV_HEX = "11ec0460" + "33".repeat(1088) + "44".repeat(32);
const RFC9941_SSH_SNTRUP761_INIT_HEX = "1e000004a6" + "55".repeat(1158) + "66".repeat(32);

const RFC9964_JWK44_PUB =
  "unH59k4RuutY-pxvu24U5h8YZD2rSVtHU5qRZsoBmBMcRPgmu9VuNOVdteXi1zNIXjnqJg_GAAxepLqA00Vc3lO0bzRIKu39VFD8Lhuk8l0V-cFEJC-zm7UihxiQMMUEmOFxe3x1ixkKZ0jqmqP3rKryx8tSbtcXyfea64QhT6XNje2SoMP6FViBDxLHBQo2dwjRls0k5a-XSQSu2OTOiHLoaWsLe8pQ5FLNfTDqmkrawDEdZyxr3oSWJAsHQxRjcIiVzZuvwxYy1zl2STiP2vy_fTBaPemkleynQzqPg7oPCyXEE8bjnJbrfWkbNNN8438e6tHPIX4l7zTuzz98YPhLjt_d6EBdT4MldsYe-Y4KLyjaGHcAlTkk9oa5RhRwW89T0z_t1DSO3dvfKLUGXh8gd1BD6Fz5MfgpF5NjoafnQEqDjsAAhrCXY4b-Y3yYJEdX4_dp3dRGdHG_rWcPmgX4JG7lCnser4f8QGnDriqiAzJYEXeS8LzUngg_0bx0lqv_KcyU5IaLISFO0xZSU5mmEPvdSoDnyAcV8pV44qhLtAvd29n0ehG259oRihtljTWeiu9V60a1N2tbZVl5mEqSK-6_xZvNYA1TCdzNctvweH24unV7U3wer9XA9Q6kvJWDVJ4oKaQsKMrCSMlteBJMRxWbGK7ddUq6F7GdQw-3j2M-qdJvVKm9UPjY9rc1lPgol25-oJxTu7nxGlbJUH-4m5pevAN6NyZ6lfhbjWTKlxkrEKZvQXs_Yf6cpXEwpI_ZJeriq1UC1XHIpRkDwdOY9MH3an4RdDl2r9vGl_IwlKPNdh_5aF3jLgn7PCit1FNJAwC8fIncAXgAlgcXIpRXdfJk4bBiO89GGccSyDh2EgXYdpG3XvNgGWy7npuSoNTE7WIyblAk13UQuO4sdCbMIuriCdyfE73mvwj15xgb07RZRQtFGlFTmnFcIdZ90zDrWXDbANntv7KCKwNvoTuv64bY3HiGbj-NQ-U9eMylWVpvr4hrXcES8c9K3PqHWADZC0iIOvlzFv4VBoc_wVflcOrL_SIoaNFCNBAZZq-2v5lAgpJTqVOtqJ_HVraoSfcKy5g45p-qULunXj6Jwq21fobQiKubBKKOZwcJFyJD7F4ACKXOrz-HIvSHMCWW_9dVrRuCpJw0s0aVFbRqopDNhu446nqb4_EDYQM1tTHMozPd_jKxRRD0sH75X8ZoToxFSpLBDbtdWcenxj-zBf6IGWfZnmaetjKEBYJWC7QDQx1A91pJVJCEgieCkoIfTqkeQuePpIyu48g2FG3P1zjRF-kumhUTfSjo5qS0YiZQy0E1BMs6M11EvuxXRsHClLHoy5nLYI2Sj4zjVjYyxSHyPRPGGo9hwB34yWxzYNtPPGiqXS_dNCpi_zRZwRY4lCGrQ-hYTEWIK1Dm5OlttvC4_eiQ1dv63NiGkLRJ5kJA3bICN0fzCDY-MBqnd1cWn8YVBijVkgtaoascjL9EywDgJdeHnXK0eeOvUxHHhXJVkNqcibn8O4RQdpVU60TSA-uiu675ytIjcBHC6kTv8A8pmkj_4oypPd-F92YIJC741swkYQoeIHj8rE-ThcMUkF7KqC5VORbZTRp8HsZSqgiJcIPaouuxd1-8Rxrid3fXkE6p8bkrysPYoxWEJgh7ZFsRCPDWX-yTeJwFN0PKFP1j0F6YtlLfK5wv-c4F8ZQHA_-yc_gODicy7KmWDZgbTP07e7gEWzw4MFRrndjbDQ";

const RFC9964_JWK44_JSON = JSON.stringify({
  kid: "T4xl70S7MT6Zeq6r9V9fPJGVn76wfnXJ21-gyo0Gu6o",
  kty: "AKP",
  alg: "ML-DSA-44",
  pub: RFC9964_JWK44_PUB,
  priv: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
});

export default {
  pqcX509KeyRfc: {
    what: "Strict ASN.1 DER encoder, parser, and compliance validator for X.509 `SubjectPublicKeyInfo` and PKCS#8 `OneAsymmetricKey` containers under RFC 9881 (ML-DSA), RFC 9909 (all 12 SLH-DSA OIDs), RFC 9935 (ML-KEM), and RFC 10073 (all 18 Composite ML-DSA OIDs).",
    principle:
      "Interoperable PKI deployment of NIST post-quantum algorithms requires strict adherence to IETF LAMPS OIDs, absent `AlgorithmIdentifier` parameters, and canonical private-key inner encodings:\n\n" +
      "- **RFC 9881 (Oct 2025, ML-DSA / FIPS 204)**: assigns `2.16.840.1.101.3.4.3.17..19` (`ML-DSA-44/65/87`) with `AlgorithmIdentifier.parameters` **absent** (never `NULL`). Inside PKCS#8 `privateKey OCTET STRING`, the `CHOICE` supports `seed [0] IMPLICIT` (tag `0x80`, 32-byte $\\xi$), `expandedKey` (tag `0x04`, 2560/4032/4896 B), or `both SEQUENCE { seed, expandedKey }` (tag `0x30`, with mandatory FIPS 204 consistency checking).\n" +
      "- **RFC 9909 (Dec 2025, SLH-DSA / FIPS 205)**: assigns all 12 pure OIDs `2.16.840.1.101.3.4.3.20..31` (SHA2 and SHAKE variants of `128s/128f/192s/192f/256s/256f`). Public keys hold $2n$ bytes ($\\mathrm{PK.seed} \\parallel \\mathrm{PK.root}$), while PKCS#8 `privateKey OCTET STRING` stores the **raw $4n$-byte FIPS 205 secret key directly** ($\\mathrm{SK.seed} \\parallel \\mathrm{SK.prf} \\parallel \\mathrm{PK.seed} \\parallel \\mathrm{PK.root}$) with no inner `CHOICE` wrapper.\n" +
      "- **RFC 9935 (Mar 2026, ML-KEM / FIPS 203)**: assigns `2.16.840.1.101.3.4.4.1..3` (`ML-KEM-512/768/1024`), validates the FIPS 203 §7.2 encapsulation-key modulus bound ($c_i < 3329$ for every 12-bit coefficient), and uses the same `CHOICE` layout with a 64-byte `seed [0]` ($d \\parallel z$).\n" +
      "- **RFC 10073 (Nov 2026, Composite ML-DSA)**: assigns 18 hybrid OIDs (`1.3.6.1.5.5.7.6.37..54`), serializing SPKI as $\\mathrm{mldsaPK} \\parallel \\mathrm{tradPK}$ and PKCS#8 as 32-byte $\\mathrm{mldsaSeed} \\parallel \\mathrm{tradSK}$.",
    formulas: [
      {
        tex: "\\mathrm{SPKI} = \\mathrm{SEQ}\\{\\mathrm{SEQ}\\{\\mathrm{OID}\\},\\; \\mathrm{BIT\\,STRING}(0\\mathrm{x}00 \\parallel \\mathrm{pk})\\},\\quad \\mathrm{params} = \\varnothing",
        caption: "Parameter-free SubjectPublicKeyInfo DER layout across RFC 9881, 9909, 9935, and 10073",
      },
      {
        tex: "\\mathrm{SLH\\text{-}DSA}:\\; |\\mathrm{pk}| = 2n,\\; |\\mathrm{sk}| = 4n,\\quad n \\in \\{16, 24, 32\\};\\qquad \\mathrm{ML\\text{-}KEM\\,ek}:\\; \\forall i,\\; c_i < q = 3329",
        caption: "RFC 9909 SLH-DSA raw key sizes and RFC 9935 ML-KEM encapsulation key modulus bound",
      },
    ],
    usage:
      "- `action`: `parse` (default) decodes PEM/DER/Hex/Base64 SPKI or PKCS#8 and verifies strict DER and parameter absence; `encodeSpki` and `encodePkcs8` wrap raw hex keys or seeds into canonical PEM + DER.\n" +
      "- `algorithm`: required when encoding (`ML-DSA`, `SLH-DSA`, `ML-KEM`); leave `auto` when parsing to identify solely by verified OID.\n" +
      "- `privForm`: ML-DSA / ML-KEM PKCS#8 inner `CHOICE` form — `seed` (`[0] IMPLICIT`, recommended by RFC 9881/9935), `expanded`, or `both`.\n" +
      "- `verifyConsistency`: enabled by default to re-derive and verify `both` keys and optional `[1] publicKey` fields.",
    examples: [
      {
        in: RFC9909_SLH128S_PEM,
        param: "action=parse, algorithm=auto",
        out: "SLH-DSA-SHA2-128s",
        desc: "Parse the official RFC 9909 Appendix C.2 `SLH-DSA-SHA2-128s` PKCS#8 PEM vector (`2.16.840.1.101.3.4.3.20`, 64 B raw key)",
        run: { dir: "run", params: { action: "parse", algorithm: "auto", privForm: "seed", verifyConsistency: true }, match: "contains" },
      },
      {
        in: "00".repeat(32),
        param: "action=encodePkcs8, algorithm=ML-DSA-44, privForm=seed",
        out: "3034020100300b060960864801650304031104228020",
        desc: "Encode a 32-byte zero test seed into RFC 9881 `ML-DSA-44` `seed [0]` (tag `0x80`) PKCS#8 DER/PEM (54 B, byte-exact with OpenSSL 3.6.1)",
        run: { dir: "run", params: { action: "encodePkcs8", algorithm: "ML-DSA-44", privForm: "seed", verifyConsistency: true }, match: "contains" },
      },
      {
        in: "00".repeat(64),
        param: "action=encodePkcs8, algorithm=ML-KEM-768, privForm=seed",
        out: "3054020100300b060960864801650304040204428040",
        desc: "Encode a 64-byte test seed into RFC 9935 `ML-KEM-768` `seed [0]` PKCS#8 DER/PEM (86 B)",
        run: { dir: "run", params: { action: "encodePkcs8", algorithm: "ML-KEM-768", privForm: "seed", verifyConsistency: true }, match: "contains" },
      },
    ],
    tips: [
      "RFC 9881, 9909, 9935, and 10073 forbid encoding `NULL` (`05 00`) in `AlgorithmIdentifier.parameters`; any trailing parameter triggers a strict rejection.",
      "SLH-DSA (RFC 9909) stores raw $4n$ bytes directly inside PKCS#8 `OCTET STRING` without a `CHOICE` tag, and encoding also accepts a $3n$-byte seed to derive `PK.root` automatically.",
      "All parsing and key formatting run 100% locally with zero network egress and no randomness calls.",
    ],
    aka: [
      "RFC 9881", "RFC 9909", "RFC 9935", "RFC 10073",
      "ML-DSA X.509 OID", "SLH-DSA X.509 OID", "ML-KEM PKIX OID", "Composite ML-DSA X.509",
      "PQC SPKI PKCS#8", "OneAsymmetricKey PQC", "ML-DSA seed expanded both", "SLH-DSA PKCS#8 DER",
      "Post-Quantum PKIX Key Codec", "PQC ASN.1 DER Key",
    ],
  },

  pqcCmsRfc: {
    what: "Parser and compliance validator for post-quantum Cryptographic Message Syntax (CMS) structures: RFC 9882 (ML-DSA `SignedData`/`SignerInfo`), RFC 9936 + RFC 9629 (ML-KEM `KEMRecipientInfo` & `CMSORIforKEMOtherInfo`), and RFC 10082 (Composite ML-DSA CMS `SignerInfo`).",
    principle:
      "Three companion IETF standards govern post-quantum signatures and key encapsulation inside CMS and S/MIME:\n\n" +
      "- **RFC 9882 (Oct 2025, ML-DSA in CMS)**: pure ML-DSA signs content or DER-encoded `signedAttrs` directly. `signatureAlgorithm` carries `2.16.840.1.101.3.4.3.17..19` with absent parameters and exact signature lengths ($2420 / 3309 / 4627$ B). With `signedAttrs`, `digestAlgorithm` collision resistance must meet the parameter set tier (ML-DSA-44 $\\ge 128$ bits, ML-DSA-65 $\\ge 192$ bits, ML-DSA-87 $\\ge 256$ bits; MD5 and SHA-1 are rejected). Without `signedAttrs`, senders set `id-sha512` (`2.16.840.1.101.3.4.2.3`) for interop while verifiers ignore it.\n" +
      "- **RFC 9936 (Mar 2026, ML-KEM in CMS) & RFC 9629 (Aug 2024)**: uses CMS `OtherRecipientInfo` (`[4]`, tag `0xA4`) with authoritative `oriType` = **`id-ori-kem`** (**`1.2.840.113549.1.9.16.13.3`**; note that `1.2.840.113549.1.9.16.3.18` is RFC 8103 `id-alg-AEADChaCha20Poly1305` for content encryption, NOT `id-ori-kem`). Validates `version = 0`, ML-KEM OID with absent parameters, exact `kemct` length ($768/1088/1568$ B), `kdf` (e.g., `id-alg-hkdf-with-sha256` `1.2.840.113549.1.9.16.3.28` with absent parameters), `kekLength` aligned to AES Key Wrap (`16`/`24`/`32` B), and exports the canonical `CMSORIforKEMOtherInfo` DER used as HKDF `info`.\n" +
      "- **RFC 10082 (Nov 2026, Composite ML-DSA in CMS)**: validates all 18 RFC 10073 OIDs (`1.3.6.1.5.5.7.6.37..54`), enforces exact Table 1 pre-hash `digestAlgorithm` (`SHA-256`, `SHA-512`, or `SHAKE256`, parameters absent), and splits `signature` into $\\mathrm{mldsaSig} \\parallel \\mathrm{tradSig}$ with traditional signature checks.",
    formulas: [
      {
        tex: "\\mathrm{KEMRecipientInfo} = \\mathrm{SEQ}\\{0,\\; \\mathrm{rid},\\; \\mathrm{kem},\\; \\mathrm{kemct},\\; \\mathrm{kdf},\\; L_{\\mathrm{KEK}},\\; [0]\\,\\mathrm{ukm}^?,\\; \\mathrm{wrap},\\; \\mathrm{encKey}\\}",
        caption: "RFC 9629 / RFC 9936 CMS KEMRecipientInfo ASN.1 definition",
      },
      {
        tex: "\\mathrm{KEK} = \\mathrm{HKDF\\text{-}Expand}(\\mathrm{HKDF\\text{-}Extract}(\\varepsilon,\\; \\mathrm{ss}_{\\mathrm{ML\\text{-}KEM}}),\\; \\mathrm{DER}(\\mathrm{CMSORIforKEMOtherInfo}),\\; L_{\\mathrm{KEK}})",
        caption: "RFC 9936 KEK derivation binding wrap algorithm, kekLength, and optional ukm",
      },
    ],
    usage:
      "- `mode`: `auto` (default) detects `SignedData`/`SignerInfo` vs `EnvelopedData`/`OtherRecipientInfo`/`KEMRecipientInfo`, or lock explicitly to `signedData` or `kemRecipientInfo`.\n" +
      "- `strictInterop`: rejects RFC 9882 `SignerInfo` without `signedAttrs` when `digestAlgorithm` is not `id-sha512` (otherwise emits a compliance warning).\n" +
      "- Accepts PEM, DER hex, Base64, or raw binary `.p7s` / `.p7m` / `.der` files.",
    examples: [
      {
        in: RFC9936_KEMRI512_HEX,
        param: "mode=kemRecipientInfo",
        out: "1.2.840.113549.1.9.16.13.3",
        desc: "Parse an RFC 9936 / RFC 9629 `ML-KEM-512` `OtherRecipientInfo(KEMRecipientInfo)` and emit `CMSORIforKEMOtherInfo` DER",
        run: { dir: "run", params: { mode: "kemRecipientInfo", strictInterop: false }, match: "contains" },
      },
      {
        in: RFC9882_CMS_MLDSA44_HEX,
        param: "mode=signedData",
        out: "ML-DSA-44",
        desc: "Parse and validate an RFC 9882 `CMS SignedData` (`ML-DSA-44`, 2420 B signature, `id-sha512` interop digest)",
        run: { dir: "run", params: { mode: "signedData", strictInterop: true }, match: "contains" },
      },
      {
        in: RFC10082_CMS_COMP44_HEX,
        param: "mode=signedData",
        out: "id-MLDSA44-Ed25519-SHA512",
        desc: "Parse and validate an RFC 10082 Composite ML-DSA `CMS SignedData` (`1.3.6.1.5.5.7.6.39`, `2420 B ML-DSA-44 || 64 B Ed25519`)",
        run: { dir: "run", params: { mode: "signedData", strictInterop: false }, match: "contains" },
      },
    ],
    tips: [
      "The authoritative RFC 9629 §4 OID for `id-ori-kem` is `1.2.840.113549.1.9.16.13.3`; if `1.2.840.113549.1.9.16.3.18` (RFC 8103 ChaCha20-Poly1305) is misplaced as `oriType`, this validator explicitly identifies and rejects the mismatch.",
      "RFC 9936 requires at least a 32-byte KEK (such as `id-aes256-wrap`) for `ML-KEM-768` and `ML-KEM-1024`; undersized `kekLength` values are rejected.",
      "This operation performs wire-format structural and policy validation; full X.509 trust-anchor chain verification is out of scope.",
    ],
    aka: [
      "RFC 9882", "RFC 9936", "RFC 9629", "RFC 10082",
      "CMS ML-DSA", "CMS KEMRecipientInfo", "id-ori-kem", "CMSORIforKEMOtherInfo",
      "Composite ML-DSA CMS", "S/MIME PQC", "CMS SignedData ML-DSA", "CMS EnvelopedData ML-KEM",
      "Post-Quantum CMS Validator", "CMS EnvelopedData KEM",
    ],
  },

  pqcTlsSshWireRfc: {
    what: "Wire-format parser and validator for TLS 1.3 post-quantum hybrid `KeyShare` structures (RFC 10024) and OpenSSH post-quantum hybrid KEX packets (RFC 10042 ML-KEM hybrids and RFC 9941 `sntrup761x25519-sha512`).",
    principle:
      "Both TLS 1.3 and OpenSSH transmit hybrid key-exchange shares via fixed-length concatenation, but **their concatenation order differs critically across NIST curves**:\n\n" +
      "- **TLS 1.3 (RFC 10024, Aug 2026 + RFC 8446 §4.2.8)**: each `KeyShareEntry` is `uint16 group || uint16 len || key_exchange`, optionally wrapped in `KeyShareClientHello` (`uint16 list_len || entries`) or TLS extension `0x0033` (`key_share`).\n" +
      "  - `X25519MLKEM768` (`0x11EC`): **ML-KEM-768 first**, X25519 second (client $1184 + 32 = 1216$ B, server $1088 + 32 = 1120$ B).\n" +
      "  - `SecP256r1MLKEM768` (`0x11EB`): **SecP256r1 first** (65 B `0x04` uncompressed point), ML-KEM-768 second (client $65 + 1184 = 1249$ B, server $65 + 1088 = 1153$ B).\n" +
      "  - `SecP384r1MLKEM1024` (`0x11ED`): **SecP384r1 first** (97 B `0x04` uncompressed point), ML-KEM-1024 second (client and server both $97 + 1568 = 1665$ B).\n" +
      "- **OpenSSH PQ Hybrid KEX (RFC 10042, Aug 2026; RFC 9941, Apr 2026)**: uses SSH message numbers `30` (`INIT`) and `31` (`REPLY`) with big-endian 4-byte SSH `string` framing, and **always places the post-quantum component first**:\n" +
      "  - `mlkem768x25519-sha256`: $1184 + 32 = 1216$ B / $1088 + 32 = 1120$ B;\n" +
      "  - `mlkem768nistp256-sha256`: $1184 + 65 = 1249$ B / $1088 + 65 = 1153$ B (**reversed** relative to TLS `SecP256r1MLKEM768`);\n" +
      "  - `mlkem1024nistp384-sha384`: $1568 + 97 = 1665$ B / $1568 + 97 = 1665$ B (**reversed** relative to TLS `SecP384r1MLKEM1024`);\n" +
      "  - `sntrup761x25519-sha512` (RFC 9941): $1158 + 32 = 1190$ B / $1039 + 32 = 1071$ B.",
    formulas: [
      {
        tex: "\\mathrm{KeyShareEntry} = \\mathrm{uint16}(\\mathrm{group}) \\parallel \\mathrm{uint16}(L) \\parallel \\mathrm{key\\_exchange}[L],\\quad \\mathrm{group} \\in \\{\\mathrm{0x11EB},\\mathrm{0x11EC},\\mathrm{0x11ED}\\}",
        caption: "RFC 8446 / RFC 10024 TLS 1.3 hybrid KeyShareEntry wire framing",
      },
      {
        tex: "\\mathrm{SSH\\;C\\_INIT} = \\mathrm{C\\_PK}_2\\;(\\mathrm{PQ}) \\parallel \\mathrm{C\\_PK}_1\\;(\\mathrm{EC}),\\qquad \\mathrm{SSH\\;S\\_REPLY} = \\mathrm{S\\_CT}_2\\;(\\mathrm{PQ}) \\parallel \\mathrm{S\\_PK}_1\\;(\\mathrm{EC})",
        caption: "RFC 10042 / RFC 9941 OpenSSH hybrid KEX payload concatenation (PQ always first)",
      },
    ],
    usage:
      "- `protocol`: select `tls13` (RFC 10024) or `openssh` (RFC 10042 / RFC 9941).\n" +
      "- `framing` (TLS 1.3): `auto` detects bare `KeyShareEntry`, `KeyShareClientHello`, or full `0x0033` TLS extension bytes.\n" +
      "- `sshMethod` (OpenSSH): `auto` identifies the method by exact `C_INIT`/`S_REPLY` byte length, or choose one of the 4 methods explicitly.\n" +
      "- Automatically checks FIPS 203 §7.2 ML-KEM client encapsulation key modulus ($c_i < 3329$) and NIST uncompressed EC point prefix (`0x04`).",
    examples: [
      {
        in: RFC10024_TLS_X25519MLKEM768_SRV_HEX,
        param: "protocol=tls13, framing=entry",
        out: "X25519MLKEM768 (0x11EC)",
        desc: "Parse an RFC 10024 TLS 1.3 `X25519MLKEM768` (`0x11EC`) server `KeyShareEntry` (`1088 B ML-KEM-768 ct || 32 B X25519`)",
        run: { dir: "run", params: { protocol: "tls13", framing: "entry", sshMethod: "auto" }, match: "contains" },
      },
      {
        in: RFC9941_SSH_SNTRUP761_INIT_HEX,
        param: "protocol=openssh, sshMethod=sntrup761x25519-sha512",
        out: "sntrup761x25519-sha512",
        desc: "Parse an RFC 9941 OpenSSH `SSH_MSG_KEX_ECDH_INIT` (30) packet (`1158 B sntrup761 pk || 32 B X25519`)",
        run: { dir: "run", params: { protocol: "openssh", framing: "auto", sshMethod: "sntrup761x25519-sha512" }, match: "contains" },
      },
    ],
    tips: [
      "Watch out for byte order across protocols: TLS 1.3 `SecP256r1MLKEM768` puts **P-256 first**, whereas OpenSSH RFC 10042 `mlkem768nistp256-sha256` puts **ML-KEM-768 first**.",
      "For `SecP384r1MLKEM1024`, client and server key shares are both 1665 B; include the `ClientHello` or `key_share` extension framing whenever available to disambiguate role.",
      "To perform actual RFC 10024 cryptographic encapsulation/decapsulation, use `tlsHybridKemKeyGen`, `tlsHybridKemEncaps`, and `tlsHybridKemDecaps`.",
    ],
    aka: [
      "RFC 10024", "RFC 10042", "RFC 9941", "X25519MLKEM768",
      "SecP256r1MLKEM768", "SecP384r1MLKEM1024", "0x11EC", "0x11EB",
      "mlkem768x25519-sha256", "sntrup761x25519-sha512", "TLS 1.3 KeyShare PQC", "OpenSSH PQ KEX",
      "SSH_MSG_KEX_HYBRID_INIT", "PQ Hybrid KEX Wire Parser",
    ],
  },

  pqcJoseCoseRfc: {
    what: "RFC 9964 (May 2026) validator, parser, and bidirectional converter for ML-DSA-44/65/87 in JOSE (`kty=\"AKP\"` JWK, RFC 7638 Thumbprint, JWS Compact / Protected Header) and COSE (canonical CBOR `COSE_Key` `kty=7` and `COSE_Sign1` Tag 18).",
    principle:
      "RFC 9964 introduces the algorithm-bound **AKP (Algorithm Key Pair)** key type across both JOSE and COSE for NIST FIPS 204 ML-DSA:\n\n" +
      "- **JOSE JWK**: mandates `\"kty\": \"AKP\"`, case-sensitive `\"alg\"` in `{\"ML-DSA-44\", \"ML-DSA-65\", \"ML-DSA-87\"}`, and unpadded base64url `\"pub\"` ($1312 / 1952 / 2592$ B). When `\"priv\"` is present, **RFC 9964 strictly mandates the 32-byte seed $\\xi$ only** (expanded FIPS 204 secret keys of 2560/4032/4896 B are rejected) and keypair derivation consistency is verified via `ML-DSA.KeyGen`.\n" +
      "- **RFC 7638 / RFC 9964 §6 JWK Thumbprint**: computes $\\mathrm{Base64url}(\\mathrm{SHA\\text{-}256}(\\cdot))$ over the whitespace-free lexicographically ordered canonical JSON `{\"alg\":\"...\",\"kty\":\"AKP\",\"pub\":\"...\"}`.\n" +
      "- **COSE_Key (RFC 9052 + RFC 9964, deterministic CBOR map)**: maps `1` (`kty`) $= 7$ (`AKP`), `3` (`alg`) $\\in \\{-48, -49, -50\\}$ (`ML-DSA-44/65/87`), `-1` (`pub`) as a byte string, and `-2` (`priv`) strictly as a 32-byte seed byte string.\n" +
      "- **JWS & `COSE_Sign1`**: enforces strict unpadded base64url (and RFC 7797 `\"crit\": [\"b64\"]` whenever `\"b64\": false`), CBOR Tag `18` 4-element framing, exact signature lengths ($2420 / 3309 / 4627$ B), and optional live FIPS 204 cryptographic verification over JWS Signing Input or COSE `Sig_structure`.",
    formulas: [
      {
        tex: "\\mathrm{Thumbprint}_{\\mathrm{AKP}} = \\mathrm{Base64url}\\!\\left(\\mathrm{SHA\\text{-}256}\\!\\left(\\text{{\"alg\":}a\\text{,\"kty\":\"AKP\",\"pub\":}p\\text{\\}}}\\right)\\right)",
        caption: "RFC 9964 §6 / RFC 7638 AKP JWK Thumbprint canonical formula",
      },
      {
        tex: "\\mathrm{COSE\\_Key}:\\; \\{1 \\mapsto 7,\\; 3 \\mapsto -48/-49/-50,\\; -1 \\mapsto \\mathrm{pk},\\; -2 \\mapsto \\xi_{32\\mathrm{B}}\\},\\quad \\mathrm{Sig\\_structure} = [\\text{\"Signature1\"},\\; h_p,\\; \\mathrm{aad},\\; m]",
        caption: "RFC 9964 COSE_Key integer labels and RFC 9052 COSE_Sign1 signing payload",
      },
    ],
    usage:
      "- `mode`: `auto` detects JWK JSON, JWS Compact / Protected Header, CBOR `COSE_Key`, or `COSE_Sign1`; select `jwkToCose` or `coseToJwk` for lossless conversion between JOSE JWK and canonical CBOR `COSE_Key`.\n" +
      "- `verifyPubHex`: optional raw 1312/1952/2592 B public key hex to cryptographically verify JWS Compact or `COSE_Sign1` signatures via FIPS 204 ML-DSA.",
    examples: [
      {
        in: RFC9964_JWK44_JSON,
        param: "mode=jwk",
        out: "T4xl70S7MT6Zeq6r9V9fPJGVn76wfnXJ21-gyo0Gu6o",
        desc: "Validate the official RFC 9964 all-zeros `ML-DSA-44` JWK (`kty=\"AKP\"`), verify seed-to-pub derivation, and reproduce its JWK Thumbprint",
        run: { dir: "run", params: { mode: "jwk", verifyPubHex: "" }, match: "contains" },
      },
      {
        in: "{\"alg\":\"ML-DSA-65\",\"typ\":\"JWT\"}",
        param: "mode=jws",
        out: "ML-DSA-65",
        desc: "Validate an RFC 9964 JWS Protected Header (`ML-DSA-65`, expected signature length 3309 B)",
        run: { dir: "run", params: { mode: "jws", verifyPubHex: "" }, match: "contains" },
      },
      {
        in: RFC9964_JWK44_JSON,
        param: "mode=jwkToCose",
        out: "a5010702582b",
        desc: "Convert the RFC 9964 `ML-DSA-44` JWK losslessly into deterministic CBOR `COSE_Key` (`kty=7`, `alg=-48`)",
        run: { dir: "run", params: { mode: "jwkToCose", verifyPubHex: "" }, match: "contains" },
      },
    ],
    tips: [
      "RFC 9964 prohibits placing expanded FIPS 204 private keys (2560/4032/4896 B) into JWK `priv` or COSE_Key `-2`; only the 32-byte seed is permitted.",
      "Base64url fields in JWK and JWS must omit `=` padding, reject `+`/`/` characters, and have zero trailing canonical bits (RFC 4648 §3.5).",
      "Using RFC 7797 unencoded payloads (`\"b64\": false`) without listing `\"b64\"` in `\"crit\"` is strictly rejected.",
    ],
    aka: [
      "RFC 9964", "JOSE ML-DSA", "COSE ML-DSA", "AKP JWK",
      "kty AKP", "COSE_Key kty 7", "COSE alg -48 -49 -50", "JWS ML-DSA-44",
      "COSE_Sign1 ML-DSA", "JWK Thumbprint AKP", "JWT Post-Quantum", "CBOR PQC Key",
      "ML-DSA JWK to COSE", "Post-Quantum JOSE COSE",
    ],
  },
};
