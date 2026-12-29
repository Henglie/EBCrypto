export default {
  pemDer: {
    what: "PEM ↔ DER bidirectional converter (RFC 7468): encode wraps raw/hex/base64 DER bytes into 64-column PEM blocks with chosen BEGIN/END labels; decode strips PEM framing with RFC 7468 §6 lenient cleanup into DER hex/hexdump and a downloadable `.der` file.",
    principle:
      "RFC 7468 textual PEM encoding wraps binary ASN.1 DER bytes in 64-character Base64 lines delimited by `-----BEGIN <LABEL>-----` and `-----END <LABEL>-----`:\n\n" +
      "- **Encode (DER → PEM)**: accepts raw file bytes, hex, or Base64, emits RFC 7468 §5.2 PEM with standard or custom labels, and adds a non-blocking hint if the top-level ASN.1 tag is not `0x30` SEQUENCE.\n" +
      "- **Decode (PEM → DER)**: removes whitespace, colon header lines, and extra `EC PARAMETERS` blocks, outputting DER hex or 16-byte hexdump plus canonical Base64 and a `.der` artifact.",
    formulas: [
      {
        tex: "\\mathrm{PEM}(L, B) = \\texttt{-----BEGIN }L\\texttt{-----}\\;\\Vert\\;\\mathrm{wrap}_{64}(\\mathrm{Base64}(B))\\;\\Vert\\;\\texttt{-----END }L\\texttt{-----}",
        caption: "RFC 7468 §5.2 PEM textual armor over binary DER bytes",
      },
    ],
    usage:
      "Switch direction in this single entry:\n" +
      "- **Encode (DER → PEM)**: supply DER bytes/hex/Base64 and pick `label` (or `customLabel`);\n" +
      "- **Decode (PEM → DER)**: supply PEM text or a UTF-8 PEM file and choose `output` (`hex` or `dump`);\n" +
      "- Legacy links `#/op/hexToPem` and `#/op/pemToHex` remain 100% compatible via aliases.",
    examples: [
      {
        in: "3005020101020102",
        param: "dir=encode, label=PUBLIC KEY",
        out: "-----BEGIN PUBLIC KEY-----",
        desc: "Encode raw DER hex into a standard PEM block",
        run: { dir: "encode", params: { label: "PUBLIC KEY", customLabel: "" }, match: "contains" },
      },
      {
        in: "-----BEGIN PUBLIC KEY-----\nMAUCAQECAQI=\n-----END PUBLIC KEY-----",
        param: "dir=decode, output=hex",
        out: "3005020101020102",
        desc: "Decode PEM framing back to DER hex",
        run: { dir: "decode", params: { output: "hex" }, match: "contains" },
      },
    ],
    tips: [
      "This op handles only PEM/DER framing; use `PEM ↔ JWK` or `ASN.1 DER/BER Parser` to inspect inner key or certificate structures.",
      "Malformed DER is still framed during encode with an advisory note so corrupted CTF samples can be wrapped for testing.",
      "Private-key artifacts stay strictly in memory for manual download.",
    ],
    aka: [
      "PEM ↔ DER", "PEM to DER", "DER to PEM", "PEM to hex", "hex to PEM",
      "pemToHex", "hexToPem", "pemDer", "RFC 7468", "ASN.1 DER PEM",
      "Base64 PEM", "PEM codec", "DER codec", "PEM 转 DER", "DER 转 PEM",
    ],
  },
  pemJwk: {
    what: "PEM ↔ JWK bidirectional key converter (RFC 7517 / RFC 7518): encode turns RSA/EC PEM public or private keys into unpadded base64url JWK JSON; decode reconstructs PKCS#1/PKCS#8/SEC 1/SPKI PEM blocks and `.pem` files from JWK JSON.",
    principle:
      "JSON Web Keys (RFC 7517 / RFC 7518 §6) serialize RSA (`n,e[,d,p,q,dp,dq,qi]`) and EC (`crv,x,y[,d]` over `P-256`, `P-384`, `P-521`, `secp256k1`) integer fields in unpadded base64url (RFC 4648 §5):\n\n" +
      "- **Encode (PEM → JWK)**: parses PKCS#1, PKCS#8, SEC 1, and SPKI PEM blocks, derives missing public EC points via $Q = d \\cdot G$, runs integrity checks, and outputs JWK JSON + `.jwk`.\n" +
      "- **Decode (JWK → PEM)**: rebuilds DER structures and outputs PKCS#1 + PKCS#8 (RSA private, deriving missing CRT `dp`/`dq`/`qi` automatically), SEC 1 + PKCS#8 (EC private), or SPKI (public) PEM artifacts.",
    formulas: [
      {
        tex: "d_p = d \\bmod (p-1), \\quad d_q = d \\bmod (q-1), \\quad q_i = q^{-1} \\bmod p, \\qquad Q = d \\cdot G",
        caption: "Automatic RSA-CRT parameter derivation and EC public-key consistency check",
      },
    ],
    usage:
      "No extra parameters required—switch direction in this single entry:\n" +
      "- **Encode (PEM → JWK)**: paste an RSA or EC PEM key to export JWK JSON and `.jwk`;\n" +
      "- **Decode (JWK → PEM)**: paste RSA or EC JWK JSON to export PEM blocks and `.pem`;\n" +
      "- Legacy links `#/op/pemToJwk` and `#/op/jwkToPem` remain 100% compatible via aliases.",
    examples: [
      {
        in: "{\"kty\":\"RSA\",\"n\":\"AL0\",\"e\":\"AQAB\"}",
        param: "dir=decode",
        out: "-----BEGIN PUBLIC KEY-----",
        desc: "Decode RSA public JWK into SPKI PEM",
        run: { dir: "decode", params: {}, match: "contains" },
      },
      {
        in: "-----BEGIN PUBLIC KEY-----\nMB0wDQYJKoZIhvcNAQEBBQADDAAwCQICAL0CAwEAAQ==\n-----END PUBLIC KEY-----",
        param: "dir=encode",
        out: "\"kty\": \"RSA\"",
        desc: "Encode RSA SPKI PEM public key into JWK JSON",
        run: { dir: "encode", params: {}, match: "contains" },
      },
    ],
    tips: [
      "RSA private JWK → PEM requires prime factors `p` and `q` (RFC 7518 §6.3.2); `(n, e, d)` alone cannot build PKCS#1/PKCS#8 without factoring.",
      "For Ed25519 / X25519 OKP JWKs, use `jwkOkpImport` / `jwkOkpExport`.",
      "Hex dumps of modulus `n` and curve coordinates `(x, y)` are printed for cross-checking against `openssl -text`.",
    ],
    aka: [
      "PEM ↔ JWK", "PEM to JWK", "JWK to PEM", "pemToJwk", "jwkToPem", "pemJwk",
      "RSA JWK", "EC JWK", "RFC 7517", "RFC 7518", "JWT key converter",
      "PKCS8 to JWK", "JWK to PKCS8", "PEM 转 JWK", "JWK 转 PEM",
    ],
  },
  pemToHex: {
    what: "Extract the original bytes from a PEM block. Hex and hexdump are display formats; the DER file contains the payload bytes.",
    principle: "RFC 7468 defines the labeled textual enclosure and Base64 body. This tool removes whitespace and colon-bearing header lines, skips EC PARAMETERS blocks, and extracts the first remaining block. It does not validate the DER structure. The Base64 parser also accepts unpadded and URL-safe input as compatibility extensions; generated Base64 uses the RFC 4648 standard alphabet.",
    usage: "Paste PEM text or import a UTF-8 PEM file. Raw file bytes take precedence over text; invalid UTF-8 is rejected. Pass the DER file bytes unchanged to DER to PEM and choose the original label. The explanatory report is not inverse-operation input.",
    examples: [
      { in: "-----BEGIN PUBLIC KEY-----\nMAMCAQE=\n-----END PUBLIC KEY-----", out: "DER file bytes: 30 03 02 01 01", desc: "Envelope-only example: SEQUENCE containing INTEGER 1, not a usable public key." },
    ],
    tips: ["The label is retained in the report and filename, not encoded inside arbitrary DER bytes.", "Use a key or certificate parser to validate the extracted structure.", "Whitespace normalization does not recover missing Base64 data."],
    aka: ["PEM to DER", "PEM to hex", "PEM decode", "PEM extract", "DER bytes", "PEM parser", "RFC 7468", "Base64 PEM", "PEM hexdump", "certificate to hex", "pemToHex"],
  },
  hexToPem: {
    what: "Wrap raw DER bytes, hex text or Base64 text in a labeled PEM enclosure with 64-character Base64 lines.",
    principle: "RFC 7468 section 2 requires generators to wrap Base64 at 64 characters except the last line. Raw bytes bypass text encoding selection. Text auto mode prefers an even-length all-hex string; choose Base64 explicitly for ambiguous text. The chosen label does not change the payload. DER parsing is advisory: this operation can wrap arbitrary nonempty bytes.",
    usage: "Paste hex/Base64 or import a DER file, then choose the correct label. Raw bytes take precedence over text and input encoding; empty bytes are rejected. Pass the PEM file bytes unchanged to PEM to DER or an OpenSSL-based tool. The explanatory report is not inverse-operation input.",
    examples: [
      { in: "3003020101", param: "input=hex, label=PUBLIC KEY", out: "-----BEGIN PUBLIC KEY-----\nMAMCAQE=\n-----END PUBLIC KEY-----", desc: "Envelope-only example, not a valid SubjectPublicKeyInfo." },
    ],
    tips: ["A mismatched label may cause downstream libraries to reject the file.", "Base64 uses the RFC 4648 standard alphabet and padding.", "Preserve raw binary bytes rather than converting through UTF-8 text."],
    aka: ["DER to PEM", "hex to PEM", "PEM encode", "PEM wrap", "PEM generator", "DER Base64", "RFC 7468", "64 column PEM", "binary to PEM", "Base64 to PEM", "hexToPem"],
  },
};
