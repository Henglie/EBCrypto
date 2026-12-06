/*
 * edu-asn1-parse.en.js — English edu shard for asn1Parse.
 * Contract: pure data export default object, zero imports, zero side effects; aka >= 15; all examples runnable.
 */
export default {
  asn1Parse: {
    what: "Standalone general-purpose ASN.1 / DER parser (ITU-T X.690 02/2021): decodes X.509 certificates, PKCS#1/#7/#8/#10/#12, GM digital envelopes, electronic seals, OCSP, and TSA tokens into an indented TLV tree, machine-readable JSON AST, or compliance summary.",
    principle:
      "ASN.1 (Abstract Syntax Notation One) defines abstract protocol structures, while DER (Distinguished Encoding Rules, ITU-T X.690 / ISO/IEC 8825-1) guarantees a canonical binary serialization required for cryptographic signing and hashing.\n\nEvery element consists of Tag, Length, and Value (TLV):\n- **Tag**: the top 2 bits encode the class (Universal, Application, Context-Specific, Private), bit 5 distinguishes Primitive vs. Constructed, and the low 5 bits hold the tag number (or `0x1F` followed by base-128 high-tag octets).\n- **Length**: `< 0x80` encodes short definite length; `> 0x80` gives the big-endian byte count of the length integer; BER permits indefinite length `0x80 ... 0x00 0x00` for constructed values, whereas strict DER (X.690 §10.1) requires minimal definite lengths.\n- **OID & INTEGER**: `OBJECT IDENTIFIER` combines its first two arcs as $40 X + Y$ and encodes remaining arcs in base-128 VLQ; `INTEGER` uses minimal two's-complement big-endian octets (positive integers with MSB 1 prepend a single `0x00`). The parser also optionally expands DER structures encapsulated inside `OCTET STRING` and `BIT STRING` nodes.",
    formulas: [
      { tex: "\\text{TLV} = \\underbrace{\\text{Tag}}_{1\\text{--}k\\text{ B}} \\;\\|\\; \\underbrace{\\text{Length}}_{1\\text{--}m\\text{ B}} \\;\\|\\; \\underbrace{\\text{Value}}_{L\\text{ B}}", caption: "ITU-T X.690 Tag-Length-Value frame layout" },
      { tex: "v_0 = 40 \\cdot a_0 + a_1, \\qquad a_k = \\sum_{i=0}^{r-1} (b_i \\bmod 128)\\cdot 128^{r-1-i}", caption: "OBJECT IDENTIFIER first-arc packing and base-128 VLQ decoding" },
    ],
    usage:
      "Paste PEM (including multi-block chains), Hex, or Base64, or drop `.der` / `.cer` / `.crt` / `.pem` / `.p7b` / `.crl` / `.csr` / `.key` files:\n- `inputFormat`: `auto` detection or explicit `pem`, `hex`, `base64`, `raw`;\n- `outputFormat`: `tree` (offsets, `hl+l`, OID meanings, and DER warnings aligned with `openssl asn1parse`), `json` (strict AST), or `summary` (totals, OID inventory, DER compliance verdict);\n- `strictDer`: rejects BER indefinite length, non-minimal length/integer encodings, non-canonical booleans, and trailing bytes;\n- `expandNested`: enabled by default to inspect DER trees embedded inside `OCTET STRING` or `BIT STRING`.",
    examples: [
      {
        in: "301306072a8648ce3d020106082a811ccf5501822d",
        param: "inputFormat=hex, outputFormat=tree",
        out: "sm2p256v1",
        desc: "Decode SM2 AlgorithmIdentifier (id-ecPublicKey + sm2p256v1 OID 1.2.156.10197.1.301)",
        run: {
          dir: "run",
          params: {
            inputFormat: "hex",
            outputFormat: "tree",
            strictDer: false,
            expandNested: true,
            startIndex: 0,
          },
          match: "contains",
        },
      },
      {
        in: "3045022100f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b30220b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa",
        param: "inputFormat=hex, outputFormat=tree, strictDer=true",
        out: "DER: COMPLIANT",
        desc: "Strict DER validation of an SM2 signature SEQUENCE{ INTEGER r, INTEGER s }",
        run: {
          dir: "run",
          params: {
            inputFormat: "hex",
            outputFormat: "tree",
            strictDer: true,
            expandNested: true,
            startIndex: 0,
          },
          match: "contains",
        },
      },
      {
        in: "302a300f0603551d130101ff040530030101ff30170603551d0e0410040e0102030405060708090a0b0c0d0e",
        param: "inputFormat=hex, outputFormat=summary, expandNested=true",
        out: "basicConstraints",
        desc: "Expand DER extensions nested inside OCTET STRING and summarize OIDs",
        run: {
          dir: "run",
          params: {
            inputFormat: "hex",
            outputFormat: "summary",
            strictDer: false,
            expandNested: true,
            startIndex: 0,
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Enable `expandNested` to inspect X.509 extension payloads and SPKI keys, and toggle `strictDer` to catch BER indefinite lengths or non-minimal DER encodings.",
      "Parsing runs 100% locally in memory with zero network transfer; still handle exported ASTs of private keys with care.",
      "Built-in hard safety budgets cap inputs at 2 MiB, nesting depth 32, and 10,000 TLV nodes to prevent malformed-input freezes.",
    ],
    aka: [
      "ASN.1", "ASN.1 Parser", "DER Parser", "BER Parser", "TLV Parser", "X.690",
      "ISO 8825-1", "ASN.1 TLV", "DER TLV", "ASN.1 Decoder", "DER Decoder",
      "PEM ASN.1", "OID Decoder", "Abstract Syntax Notation One",
      "openssl asn1parse", "asn1parse", "X.509 DER Tree", "GM OID Lookup",
    ],
  },
};
