/*
 * edu-pki-cms-rfc3161.en.js — Educational cards for RFC 3161, X.509 compliance/issuance/replacement, and CMS/PKCS#7.
 */

const TS_REQ_HEX = "30490201013031300d06096086480165030402010500042089a222db47ff7279d51147535404e196c1e70cd21f119139ec27c4990281900406042a030401020819d83174851fa4530101ff";
const TS_RESP_SM2_B64 = "MIID8zADAgEAMIID6gYJKoZIhvcNAQcCoIID2zCCA9cCAQMxDjAMBggqgRzPVQGDEQUAMHcGCyqGSIb3DQEJEAEEoGgEZjBkAgEBBgoqgRzPVQYBBAIBMDAwDAYIKoEcz1UBgxEFAAQg+s1U6UMUclrLrKir1tfHsvm1oqmdt+GeXbF6A82B2pICAxAgMBgPMjAyNjEyMDUxMjAwMDBaMAMCAQEBAf8CA0JCQqCCAa4wggGqMIIBT6ADAgECAhQ7MpdVu+Dreo4pYz6qRSmZCgqASDAKBggqgRzPVQGDdTAoMRkwFwYDVQQDDBBFQkNyeXB0byBTTTIgVFNBMQswCQYDVQQGEwJDTjAeFw0yNjEyMDUwOTE4MDlaFw0yNzEyMDUwOTE4MDlaMCgxGTAXBgNVBAMMEEVCQ3J5cHRvIFNNMiBUU0ExCzAJBgNVBAYTAkNOMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEa2d3Xi3X7TQfRoLa9JkdGoJ657w27+5dwd606qApwa+tBcU24u4FZJB9aNw2V527s4jRJNf3ZPSDorMjtwx2YaNXMFUwDAYDVR0TAQH/BAIwADAOBgNVHQ8BAf8EBAMCB4AwFgYDVR0lAQH/BAwwCgYIKwYBBQUHAwgwHQYDVR0OBBYEFARAJOB7bqOsuitQq3yy68d/vG5YMAoGCCqBHM9VAYN1A0kAMEYCIQDmKVBgG4MWhXwMbiGskKWT+dL0Ko5+xgJKoVwWjgg82AIhAIo9YAHy9aBw12zHISRR1HGwh7/71GA0VUlzQ3eTFs/KMYIBlTCCAZECAQEwQDAoMRkwFwYDVQQDDBBFQkNyeXB0byBTTTIgVFNBMQswCQYDVQQGEwJDTgIUOzKXVbvg63qOKWM+qkUpmQoKgEgwDAYIKoEcz1UBgxEFAKCB5jAaBgkqhkiG9w0BCQMxDQYLKoZIhvcNAQkQAQQwHAYJKoZIhvcNAQkFMQ8XDTI2MTIwNTA5MTgxMFowLwYJKoZIhvcNAQkEMSIEIG2X1XaTuF29sSwdhpDgwYs9C+GkFPBpHZes5qMHiPy1MHkGCSqGSIb3DQEJDzFsMGowCwYJYIZIAWUDBAEqMAsGCWCGSAFlAwQBFjALBglghkgBZQMEAQIwCgYIKoZIhvcNAwcwDgYIKoZIhvcNAwICAgCAMA0GCCqGSIb3DQMCAgFAMAcGBSsOAwIHMA0GCCqGSIb3DQMCAgEoMAoGCCqBHM9VAYN1BEcwRQIgRw7I+I9fEFZia4aLryna5BSMKfcFMV+Ey7CNQ638N/ICIQClaWSSIJVq3B+cHY/Xr1MUoGNEzUwF2zWIUDQDpNUW2Q==";
const TS_MSG = "EBCrypto RFC 3161 & GM/T 0033 timestamp interop payload\n";

const P256_CERT_PEM = [
  "-----BEGIN CERTIFICATE-----",
  "MIIBpzCCAU2gAwIBAgIUbI7Qzm33rVswGEpxKa4BNpWCIfwwCgYIKoZIzj0EAwIw",
  "ITESMBAGA1UEAwwJUDI1NiBUZXN0MQswCQYDVQQGEwJDTjAeFw0yNjEyMDUwOTE4",
  "MDhaFw0yNzEyMDUwOTE4MDhaMCExEjAQBgNVBAMMCVAyNTYgVGVzdDELMAkGA1UE",
  "BhMCQ04wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAT3+I6UgnQIdN3cqlHb8FuM",
  "Rk1Mhj/80OsFtsIMJMrhK7LDgM1DN6Z16XqZ315nJng7ngh4mSblLF84KleWuv46",
  "o2MwYTAPBgNVHRMBAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBBjAdBgNVHQ4EFgQU",
  "7IOUCrbHXSLZ8PcwgzmFGsvYb80wHwYDVR0jBBgwFoAU7IOUCrbHXSLZ8PcwgzmF",
  "GsvYb80wCgYIKoZIzj0EAwIDSAAwRQIhAKchW0ceYtAhvFjvHu6zuluU2a69cXXO",
  "/xI+fSciOFHnAiAMEHX3ahw1UNmhKqEq3VdlHoDFwXwaKoBzeFQo2aWCaQ==",
  "-----END CERTIFICATE-----",
].join("\n");

const BAD_CA_PEM = [
  "-----BEGIN CERTIFICATE-----",
  "MIIDJDCCAgygAwIBAgIUfK4e8dJ6vggA0G/RarBVMOFTvrowDQYJKoZIhvcNAQEL",
  "BQAwKjEbMBkGA1UEAwwSQmFkQ0FOb0tleUNlcnRTaWduMQswCQYDVQQGEwJDTjAe",
  "Fw0yNjEyMDUwOTE4MDlaFw0yNzEyMDUwOTE4MDlaMCoxGzAZBgNVBAMMEkJhZENB",
  "Tm9LZXlDZXJ0U2lnbjELMAkGA1UEBhMCQ04wggEiMA0GCSqGSIb3DQEBAQUAA4IB",
  "DwAwggEKAoIBAQCqCBXXh88p7Ob0yPdvkXOnoUJWtzqcPI/mjJ6VZdYpmXE505AK",
  "xYgoJGfpzrRw2kJSDgXV2MvAiyFCB7OfFWoHwSOAfXI44YxiPDO9jEiMJkq960Ne",
  "60H8uI9E+j29FFSVQLSUWldkpCtlM5WSW5ZSi7iBxaARc/BiyAN/Wcipt1JAdfiS",
  "fc+UjVLOtgLX4qZiIRs9SDbwvd/wtQxMmQ/MQo9P+28SQpm3niZk0voqONKlVz5y",
  "x9sVGU/TZLCvypHu0wNcwpk6KXOfIQSFkOx6a9IaE1aUDjXdYnZdHVx9i3eIMDuR",
  "l1oW7zV1QyYdUfpHK6kD6fBPgsxu501bm40jAgMBAAGjQjBAMA8GA1UdEwEB/wQF",
  "MAMBAf8wDgYDVR0PAQH/BAQDAgeAMB0GA1UdDgQWBBSf+CrCMTrL2lqzMg7ngVc/",
  "0SnINDANBgkqhkiG9w0BAQsFAAOCAQEAZWT6+J5wWQiTgW3wdlM9UvWy/kfGA4a/",
  "IiHxMBHo5cMXYbfq76HhpbfaRYyhvSeQA0MOiIJcRamxW3eTKs+y9tFXLdFDpzX2",
  "ThU5iJqCJIfN4iZOyJRyVwAXW6nplJAyXm4DNhYUVCMh3981TohoAgX9NUeFxWb7",
  "lGblCWAVDZtEvvonWrxPSLxic3OBq6AdHsv3YmGTO5Hp9b0itfp7JxL7cvc6aqY1",
  "v0MF9BPY2m9+QqagiT+8XNfsYcLbu5xEl4a3HP0xD37Hqmv5BLB2tuLV+F/syBLQ",
  "cl+iRrkUGzqNJ9gmUKxUqdz7bbFEc+07T9Y4wqarDy/MVuI+Uz8w+w==",
  "-----END CERTIFICATE-----",
].join("\n");

const ENC_SM4_B64 = "MH8GCSqGSIb3DQEHBqByMHACAQAwawYJKoZIhvcNAQcBMBwGCCqBHM9VAWgCBBC30obMEXjtg/K+3i0STUtagEApvxjJtg+YQcOgFvPka0q7Fs/2/kyLrsgEkSAcJgUvNLyuCtaqlxY+3soNBoi8sqfixk/BL10cEz1KsU7ERXCC";

export default {
  timestampTokenParse: {
    what: "Offline RFC 3161 and GM/T 0033-2014 Time-Stamp Protocol (TSQ / TSR / TimeStampToken / TSTInfo) parser and cryptographic verifier.",
    principle:
      "Trusted timestamping proves that data existed at a given UTC time using RSA, ECDSA, or SM2-with-SM3 signatures:\n\n" +
      "- **TimeStampReq (TSQ)**: carries version `v1`, `MessageImprint(hashAlgorithm, hashedMessage)`, optional `reqPolicy`, replay-protection `nonce`, `certReq`, and extensions.\n" +
      "- **TimeStampResp (TSR)**: pairs `PKIStatusInfo` (`status`, `statusString`, RFC 3161 `failInfo` bits) with an optional `timeStampToken` (CMS `SignedData` encapsulating `id-ct-TSTInfo`, OID `1.2.840.113549.1.9.16.1.4`).\n" +
      "- **Verification**: reuses the CMS SignedData verifier over `TSTInfo` and `signedAttrs` (RSA PKCS#1 v1.5, ECDSA, and SM2-with-SM3), inspects the TSA certificate's `id-kp-timeStamping` EKU, and checks `MessageImprint` against optional original data.",
    usage: "Paste or drop a `.tsq` / `.tsr` file (DER, PEM, Base64, or Hex). Provide `data` to verify the digest against `MessageImprint`, and provide `tsaCert` if certificates are not embedded.",
    examples: [
      {
        in: TS_REQ_HEX,
        param: "data=<original>; dataEnc=utf8; verifySig=true",
        out: "MATCH ✓ (SHA-256",
        desc: "Parse an OpenSSL RFC 3161 SHA-256 TimeStampReq and verify MessageImprint",
        run: { dir: "run", params: { data: TS_MSG, dataEnc: "utf8", verifySig: true }, match: "contains" },
      },
      {
        in: TS_RESP_SM2_B64,
        param: "data=<original>; verifySig=true",
        out: "总体结论        : PASS",
        desc: "Parse and verify a GM/T 0033-2014 SM2-with-SM3 TimeStampResp with TSTInfo signature and SM3 imprint check",
        run: { dir: "run", params: { data: TS_MSG, dataEnc: "utf8", verifySig: true }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{MessageImprint} = \\bigl(\\mathrm{HashAlgOID},\\; H(\\mathrm{Data})\\bigr)",
        caption: "RFC 3161 §2.4.1 / GM/T 0033-2014 message digest binding",
      },
      {
        tex: "\\mathrm{TimeStampToken} = \\mathrm{ContentInfo}\\bigl(\\mathrm{id\\text{-}signedData},\\; \\mathrm{Sign}_{\\mathrm{TSA}}(\\mathrm{DER}(\\mathrm{TSTInfo}))\\bigr)",
        caption: "CMS SignedData encapsulation over DER-encoded TSTInfo",
      },
    ],
    tips: [
      "Per RFC 3161 §2.3, TSA signing certificates must include `id-kp-timeStamping` (`1.3.6.1.5.5.7.3.8`) in ExtendedKeyUsage.",
      "Rejected responses (`status >= 2`) omit `timeStampToken`; the parser surfaces `statusString` and `failInfo` flags cleanly without throwing.",
    ],
    aka: [
      "RFC 3161",
      "GM/T 0033-2014",
      "Timestamp parser",
      "TimeStampReq",
      "TimeStampResp",
      "TimeStampToken",
      "TSTInfo",
      "TSQ parser",
      "TSR verifier",
      "MessageImprint",
      "PKIStatusInfo",
      "TSA signature",
      "timestampTokenParse",
    ],
  },

  certComplianceCheck: {
    what: "Structured X.509 certificate compliance auditor against RFC 5280 and GM/T 0015-2021 (PASS / WARN / FAIL).",
    principle:
      "Evaluates nine standards-based controls for every target certificate:\n\n" +
      "- **Version & Serial**: enforces X.509 `v3` and positive DER serial numbers of at most 20 bytes (RFC 5280 §4.1.2.2).\n" +
      "- **Signature & Key Strength**: verifies outer/inner `signatureAlgorithm` equality, fails deprecated MD2/MD4/MD5/SHA-1 signatures, recognizes `sm2-with-SM3` (`1.2.156.10197.1.501`) and `Ed25519`, and checks RSA $\\ge 2048$ bits, SM2 `sm2p256v1`, and ECDSA curves $\\ge 256$ bits (rejecting P-192/P-224).\n" +
      "- **Extensions & Chain**: audits validity windows at optional `at`, `BasicConstraints` vs `KeyUsage` consistency (failing CAs missing `keyCertSign` or leaves asserting `keyCertSign`), `SKI`/`AKI`, `SAN`/`CRLDP`/`AIA`, and optional cryptographic chain verification.",
    usage: "Paste or drop a PEM/DER X.509 certificate, optionally specify `at` for historical/future validity evaluation and `issuerChain` for parent signature checks.",
    examples: [
      {
        in: P256_CERT_PEM,
        param: "profile=auto; at=2026-12-06T00:00:00Z",
        out: "PASS",
        desc: "Audit a compliant self-signed ECDSA P-256 v3 CA certificate",
        run: { dir: "run", params: { profile: "auto", at: "2026-12-06T00:00:00Z" }, match: "contains" },
      },
      {
        in: BAD_CA_PEM,
        param: "profile=auto; at=2026-12-06T00:00:00Z",
        out: "FAIL",
        desc: "Detect BasicConstraints CA=TRUE missing keyCertSign in KeyUsage",
        run: { dir: "run", params: { profile: "auto", at: "2026-12-06T00:00:00Z" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\text{Serial} \\in \\mathbb{Z}^+,\\quad 1 \\le |\\mathrm{DER}(\\mathrm{Serial})| \\le 20,\\quad \\mathrm{RSA\\ bits} \\ge 2048,\\quad \\mathrm{EC\\ bits} \\ge 256",
        caption: "RFC 5280 serial bounds and baseline key-strength thresholds",
      },
      {
        tex: "\\mathrm{BC}.cA = \\mathrm{true} \\implies \\mathrm{BC}.\\mathrm{critical} = \\mathrm{true} \\land \\mathrm{keyCertSign} \\in \\mathrm{KeyUsage}",
        caption: "RFC 5280 §4.2.1.9 / §4.2.1.3 CA role consistency rule",
      },
    ],
    tips: [
      "Server leaf certificates (`rfc5280_server` or `serverAuth` EKU) require a non-empty `SubjectAltName` (`2.5.29.17`); Subject CN alone fails modern baseline checks.",
      "Self-signed roots may omit `AKI`, but if both `SKI` and `AKI` are present on a self-issued cert their `keyIdentifier` bytes must match.",
    ],
    aka: [
      "Certificate compliance",
      "X.509 linter",
      "RFC 5280 audit",
      "GM/T 0015 compliance",
      "BasicConstraints check",
      "KeyUsage check",
      "keyCertSign audit",
      "Weak RSA-1024 audit",
      "SHA-1 deprecation check",
      "SAN CRLDP AIA audit",
      "Certificate checklist",
      "certComplianceCheck",
    ],
  },

  certIssue: {
    what: "X.509 v3 certificate issuer, PKCS#10 CSR generator, and PKCS#12 (.p12) exporter supporting SM2, ECDSA P-256/P-384, RSA-2048, and Ed25519.",
    principle:
      "Every keypair, positive random serial (16 bytes with cleared sign bit), signing nonce $k$, and PKCS#12 salt/IV is sampled exclusively through `randSource.randomBytes`:\n\n" +
      "- **PKCS#10 CSR (`mode=\"csr\"`)**: encodes `CertificationRequestInfo` with optional `extensionRequest` SAN and signs with the entity key.\n" +
      "- **X.509 v3 Certificates (`mode=\"sign_cert\"`)**: issues self-signed CA roots or CA-signed leaf/intermediate certificates directly from subject inputs or after verifying CSR proof-of-possession, populating `BasicConstraints`, `KeyUsage`, `ExtKeyUsage`, SHA-1 `SKI`, `AKI`, `SAN`, `CRLDP`, and `AIA`. Optional `.p12` export uses PBES2 (PBKDF2-HMAC-SHA256 $\\times 2048$ + AES-256-CBC) with RFC 7292 HMAC-SHA256 `macData`.",
    usage: "Use `mode=\"csr\"` for PKCS#10 requests or `mode=\"sign_cert\"` for self-signed CA or CA-signed certificates; enable `exportPfx` with a passphrase to download a `.p12` bundle.",
    examples: [
      {
        in: "",
        param: "mode=csr; alg=sm2; subject=/CN=demo.ebcrypto.local/O=EBCrypto/C=CN",
        out: "-----BEGIN CERTIFICATE REQUEST-----",
        desc: "Generate an SM2 keypair and signed PKCS#10 CSR",
        run: { dir: "run", params: { mode: "csr", alg: "sm2", subject: "/CN=demo.ebcrypto.local/O=EBCrypto/C=CN" }, match: "contains" },
      },
      {
        in: "",
        param: "mode=sign_cert; alg=ed25519; isCa=true; subject=/CN=DemoEd25519CA/C=CN",
        out: "-----BEGIN CERTIFICATE-----",
        desc: "Issue a self-signed Ed25519 X.509 v3 CA root certificate",
        run: { dir: "run", params: { mode: "sign_cert", alg: "ed25519", isCa: true, subject: "/CN=DemoEd25519CA/C=CN" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{SKI} = \\mathrm{SHA1}(\\mathrm{SubjectPublicKeyBits}),\\qquad \\mathrm{AKI}.\\mathrm{keyId} = \\mathrm{SKI}_{\\mathrm{Issuer}}",
        caption: "RFC 5280 method-1 Subject and Authority Key Identifiers",
      },
      {
        tex: "\\mathrm{Cert} = \\mathrm{DER}(\\mathrm{tbsCertificate}) \\parallel \\mathrm{SigAlg} \\parallel \\mathrm{Sign}_{d_{\\mathrm{CA}}}(\\mathrm{DER}(\\mathrm{tbsCertificate}))",
        caption: "X.509 v3 TBS signature structure with PBES2+HMAC-SHA256 PKCS#12 packaging",
      },
    ],
    tips: [
      "SM2 signing defaults to empty `sm2Id` for OpenSSL 3 interoperability; supply `1234567812345678` when targeting strict GM/T 0009 endpoints.",
      "Private keys, passphrases, and `.p12` outputs carry `sensitive: true` and are stripped from persisted drafts automatically.",
    ],
    aka: [
      "X.509 certificate issuer",
      "CSR generator",
      "PKCS#10 generator",
      "PKCS#12 export",
      "PFX builder",
      "Self-signed CA",
      "SM2 certificate issue",
      "Ed25519 certificate",
      "ECDSA P-256 certificate",
      "RSA-2048 certificate",
      "CA signer",
      "certIssue",
    ],
  },

  certReplace: {
    what: "X.509 certificate public-key replacement, single-certificate re-signing, and full leaf+intermediate+root chain key rotation.",
    principle:
      "Rebuilds TBS structures while preserving subject DNs, validity windows, and business extensions:\n\n" +
      "- **`replace_pubkey`**: swaps a leaf certificate's `SubjectPublicKeyInfo` using supplied keys or freshly generated keys via `randSource`, and re-signs with a supplied or generated CA.\n" +
      "- **`resign_single`**: keeps the original public key intact while re-signing with a new CA key.\n" +
      "- **`replace_chain`**: rotates keys from Root down to Intermediate and Leaf and re-signs every link consistently.\n" +
      "- **`skiAkiMode`**: `auto` recomputes SHA-1 SKI and aligns every AKI with the signing issuer's SKI; `preserve` copies original SKI/AKI extension bytes verbatim.",
    usage: "Paste the target PEM certificate or complete PEM chain into the main input, select `mode` and `skiAkiMode`, and download the updated chain and generated private keys.",
    examples: [
      {
        in: P256_CERT_PEM,
        param: "mode=replace_pubkey; alg=sm2; skiAkiMode=auto",
        out: "skiAkiMode=auto",
        desc: "Swap SPKI to a fresh SM2 keypair and recompute SKI/AKI",
        run: { dir: "run", params: { mode: "replace_pubkey", alg: "sm2", skiAkiMode: "auto" }, match: "contains" },
      },
      {
        in: P256_CERT_PEM,
        param: "mode=replace_pubkey; alg=p256; skiAkiMode=preserve",
        out: "skiAkiMode=preserve",
        desc: "Swap SPKI to a new P-256 keypair while preserving original SKI/AKI bytes",
        run: { dir: "run", params: { mode: "replace_pubkey", alg: "p256", skiAkiMode: "preserve" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{TBS}' = \\mathrm{Update}(\\mathrm{TBS},\\, \\mathrm{SPKI}',\\, \\mathrm{Issuer}_{\\mathrm{CA}'},\\, \\mathrm{SKI/AKI}),\\qquad \\mathrm{Cert}' = (\\mathrm{TBS}',\\, \\mathrm{Alg}_{\\mathrm{CA}'},\\, \\mathrm{Sign}_{d_{\\mathrm{CA}'}}(\\mathrm{TBS}'))",
        caption: "TBS field replacement and CA re-signing transition",
      },
    ],
    tips: [
      "Use `skiAkiMode=\"auto\"` for operational chains so SKI and AKI track rotated keys; use `preserve` only when exact byte-preservation of legacy identifier extensions is required.",
    ],
    aka: [
      "Certificate key swap",
      "Replace SPKI",
      "Certificate re-sign",
      "Chain key rotation",
      "replace_pubkey",
      "resign_single",
      "replace_chain",
      "SKI AKI mode",
      "Preserve SKI AKI",
      "Auto SKI AKI",
      "X.509 chain re-sign",
      "certReplace",
    ],
  },

  cmsSignEnvelope: {
    what: "Standards-compliant RFC 5652 and GM/T 0010-2012 CMS / PKCS#7 builder, decryptor, and ASN.1 inspector.",
    principle:
      "Constructs, decrypts, and inspects all four primary CMS / PKCS#7 content types:\n\n" +
      "- **`SignedData` (`sign`)**: attached or detached signatures over DER-sorted `signedAttrs` (`contentType`, `signingTime`, `messageDigest`) for RSA-SHA256, ECDSA P-256/P-384, and SM2-with-SM3.\n" +
      "- **`EnvelopedData` (`envelope`)**: encrypts content with AES-128/256-CBC or SM4-CBC using `randSource`-generated CEK/IV and transports the CEK via RSAES-PKCS1-v1_5, RSAES-OAEP (SHA-256), or SM2 ASN.1 DER `SM2Cipher`.\n" +
      "- **`SignedAndEnvelopedData` (`sign_and_envelope`)**: builds RFC 5652 nested `EnvelopedData(SignedData)` (OpenSSL-compatible) or GM/T 0010 / RFC 2315 single-layer `SignedAndEnvelopedData`.\n" +
      "- **`EncryptedData` / `decrypt_envelope` / `parse`**: symmetric CMS encryption, full envelope decryption with automatic inner signature verification, and deep ASN.1 inspection.",
    usage: "Place plaintext in the main input for `sign` / `envelope` / `sign_and_envelope` / `encrypted_data`, or place a CMS PEM/Base64/DER container in the main input for `decrypt_envelope` / `parse`.",
    examples: [
      {
        in: TS_MSG,
        param: "mode=encrypted_data; cipher=sm4-cbc; symKeyHex=00112233445566778899aabbccddeeff",
        out: "-----BEGIN CMS-----",
        desc: "Build a GM/T 0010 SM4-CBC CMS EncryptedData container",
        run: { dir: "run", params: { mode: "encrypted_data", cipher: "sm4-cbc", symKeyHex: "00112233445566778899aabbccddeeff", outFormat: "pem" }, match: "contains" },
      },
      {
        in: ENC_SM4_B64,
        param: "mode=decrypt_envelope; symKeyHex=00112233445566778899aabbccddeeff",
        out: "EBCrypto CMS RFC 5652 & GM/T 0010 interop test data",
        desc: "Decrypt an OpenSSL-generated SM4-CBC CMS EncryptedData container",
        run: { dir: "run", params: { mode: "decrypt_envelope", symKeyHex: "00112233445566778899aabbccddeeff" }, match: "contains" },
      },
      {
        in: ENC_SM4_B64,
        param: "mode=parse",
        out: "\"contentType\": \"1.2.840.113549.1.7.6\"",
        desc: "Inspect CMS EncryptedData ASN.1 fields and OIDs",
        run: { dir: "run", params: { mode: "parse" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\mathrm{EnvelopedData}:\\quad C_{\\mathrm{key}} = \\mathrm{Enc}_{PK_{\\mathrm{recip}}}(\\mathrm{CEK}),\\quad C_{\\mathrm{msg}} = \\mathrm{CBC}_{\\mathrm{CEK},\\mathrm{IV}}(\\mathrm{PKCS7}(M))",
        caption: "Hybrid CMS envelope combining RSA-PKCS1/OAEP or SM2 key transport with AES/SM4-CBC",
      },
      {
        tex: "\\mathrm{SM2Cipher} = \\mathrm{DER}\\;\\mathrm{SEQUENCE}\\{X\\in\\mathbb{Z},\\; Y\\in\\mathbb{Z},\\; C_3=\\mathrm{SM3}(x_2\\parallel M\\parallel y_2),\\; C_2=M\\oplus\\mathrm{KDF}(x_2\\parallel y_2)\\}",
        caption: "GM/T 0009 / GM/T 0010 ASN.1 DER SM2 key-transport ciphertext",
      },
    ],
    tips: [
      "When interoperating with `openssl cms` on binary payloads or nested `SignedData`, always pass `-binary` to avoid CRLF canonicalization mismatch.",
      "CMS `SignedAttrs` MUST be DER-sorted lexicographically as a `SET OF Attribute` prior to hashing and signing.",
    ],
    aka: [
      "CMS builder",
      "PKCS#7 builder",
      "Digital envelope",
      "SignedData builder",
      "EnvelopedData",
      "SignedAndEnvelopedData",
      "EncryptedData",
      "SM2 CMS envelope",
      "SM4-CBC CMS",
      "RSA-OAEP CMS",
      "GM/T 0010-2012",
      "RFC 5652",
      "cmsSignEnvelope",
    ],
  },
};
