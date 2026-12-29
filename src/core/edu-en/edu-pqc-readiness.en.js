/*
 * edu-pqc-readiness.en.js — English edu shard for pqcReadinessAudit.
 * Contract: pure data export default object, zero imports, zero side effects; aka >= 15; all examples runnable.
 */
export default {
  pqcReadinessAudit: {
    what: "Offline Post-Quantum Cryptography (PQC) readiness and CBOM compliance auditor: parses CycloneDX 1.6 CBOM JSON, PEM X.509 certificates / PKCS#10 CSRs / SPKI public keys, and plain algorithm inventories against NSA CNSA 2.0 (2025/2027/2030/2033), NIST IR 8547 (Final, Oct 2026: deprecate 2030 / disallow 2035), and the Dec 2026 accelerated transition baseline, producing risk verdicts, crypto-agility / mathematical-family diversity diagnostics, Markdown reports, and enriched CycloneDX 1.6 CBOM exports.",
    principle:
      "Cryptographic discovery and inventory is the mandatory foundation for any post-quantum transition. Classical public-key schemes (RSA, ECDSA, ECDH, EdDSA, XDH, DH, DSA, SM2, SM9) rely on integer factorization or discrete logarithms and collapse to zero quantum security ($b_{\\mathrm{q}} = 0$) under **Shor's algorithm** on a Cryptographically Relevant Quantum Computer (CRQC). Symmetric ciphers and hashes face only **Grover's quadratic speedup** ($b_{\\mathrm{q}} = k / 2$ asymptotically, and much higher practical $DW$-cost under depth limits).\n\n" +
      "This auditor performs deterministic offline policy evaluation against four authoritative baselines and late-2026 guidance:\n" +
      "- **ECMA-424 / CycloneDX 1.6 CBOM**: extracts `cryptoProperties` (`algorithmProperties`, `certificateProperties`, `protocolProperties`, `relatedCryptoMaterialProperties`), links certificate validity windows via `bom-ref`, and exports deterministic CycloneDX 1.6 CBOM JSON annotated with compliance and mathematical-family properties.\n" +
      "- **NSA CNSA 2.0**: specifies the National Security System (NSS) quantum-resistant suite—`ML-KEM-1024` (FIPS 203), `ML-DSA-87` (FIPS 204), `LMS` / `XMSS` (SP 800-208), `AES-256` (FIPS 197), and `SHA-384` / `SHA-512` (FIPS 180-4)—with 2025 (prefer), 2027 (new acquisitions), 2030 (exclusive web/cloud/networking/software-firmware signing), and 2033 (full NSS exclusivity) milestones.\n" +
      "- **NIST IR 8547 (Final, Oct 2026)**: deprecates 112-bit public-key algorithms (`RSA-2048`, `DH-2048`, `DSA-2048`) after **2030** and disallows all Shor-vulnerable RSA, ECC, EdDSA, XDH, DH, and DSA algorithms after **2035**, approving FIPS 203/204/205 PQC standards and RFC 10024 hybrid KEMs (`X25519MLKEM768`, `SecP256r1MLKEM768`, `SecP384r1MLKEM1024`).\n" +
      "- **Dec 2026 Accelerated Transition & Crypto-Agility**: Following the Dec 2026 U.S. ONCD/NSA/CISA joint advisory on frontier AI-assisted cryptanalysis uncovering non-public weaknesses in classical public-key mathematics (notably ECC and factoring), no public exploit or factored RSA-2048 key exists today, yet major operators accelerated PQC migration targets to **H1 2027**. Meanwhile, although late-Nov 2026 quasi-polynomial quantum algorithms for structured lattices remain strictly theoretical ('galactic' $>2^{1000}$ quantum ops, leaving FIPS 203/204 practically secure), the auditor evaluates **mathematical-family diversity** and flags structured-lattice-only deployments with fallback recommendations across code-based (`HQC` / `Classic McEliece`), hash-based (`SLH-DSA` / `LMS` / `XMSS`), and unstructured-lattice (`FrodoKEM`) families.",
    formulas: [
      {
        tex: "b_{\\mathrm{q}}(\\text{RSA/ECC/DH/SM2}) = 0, \\qquad b_{\\mathrm{q}}(\\text{Symmetric}_k) = \\frac{k}{2}",
        caption: "Asymptotic quantum security bits under Shor (asymmetric) vs. Grover (symmetric)",
      },
      {
        tex: "S_{\\mathrm{ready}} = \\mathrm{round}\\!\\left(\\frac{1}{N}\\sum_{i=1}^{N} w(r_i)\\right), \\quad w \\in \\{100, 85, 60, 20, 0, 30\\}",
        caption: "Deterministic 0-100 readiness score weighted across SAFE / LOW / MEDIUM / HIGH / CRITICAL / UNKNOWN findings",
      },
    ],
    usage:
      "Paste a **CycloneDX 1.6 CBOM JSON** document, one or more **PEM X.509 certificates / CSRs / SPKI public keys**, or a line/comma-separated **algorithm inventory / TLS cipher suite list**:\n" +
      "- `inputFormat`: `auto` detection (default) or explicit `cbom`, `pem`, or `list`;\n" +
      "- `profile`: `both` (joint CNSA 2.0 + NIST IR 8547 audit), `cnsa2` (strict Category-5 CNSA 2.0 floor), `nist8547` (commercial/federal NIST IR 8547 baseline), or `accelerated2027` (Dec 2026 ONCD/NSA/CISA + H1 2027 accelerated baseline escalating all standalone classical public-key assets to `CRITICAL` at `targetYear >= 2027`);\n" +
      "- `targetYear`: compliance target year (`2025`–`2045`, default `2030`) for urgency escalation and certificate expiration checks;\n" +
      "- `outputFormat`: primary view as `markdown` audit report, `cbom` (CycloneDX 1.6 JSON export), or `json` (full structured findings), with both `.md` and `.cdx.json` downloadable artifacts.",
    examples: [
      {
        in: "Gateway TLS: RSA-2048\nAuth Signing: ECDSA P-256\nStorage Cipher: AES-128\nPQ KEM Pilot: ML-KEM-1024\nFirmware Sign: LMS",
        param: "inputFormat=list, profile=both, targetYear=2030, outputFormat=markdown",
        out: "CRITICAL_REMEDIATION_REQUIRED",
        desc: "Audit a mixed algorithm inventory containing Shor-vulnerable, Grover-only, and CNSA 2.0 PQC assets",
        run: {
          dir: "run",
          params: {
            inputFormat: "list",
            profile: "both",
            targetYear: 2030,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "{\"bomFormat\":\"CycloneDX\",\"specVersion\":\"1.6\",\"components\":[{\"type\":\"cryptographic-asset\",\"bom-ref\":\"kem-1\",\"name\":\"ML-KEM-1024\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"oid\":\"2.16.840.1.101.3.4.4.3\",\"algorithmProperties\":{\"primitive\":\"kem\",\"parameterSetIdentifier\":\"1024\"}}},{\"type\":\"cryptographic-asset\",\"bom-ref\":\"sig-1\",\"name\":\"ML-DSA-87\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"oid\":\"2.16.840.1.101.3.4.3.19\",\"algorithmProperties\":{\"primitive\":\"signature\",\"parameterSetIdentifier\":\"87\"}}},{\"type\":\"cryptographic-asset\",\"bom-ref\":\"aes-1\",\"name\":\"AES-256-GCM\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"algorithmProperties\":{\"primitive\":\"ae\",\"parameterSetIdentifier\":\"256\"}}},{\"type\":\"cryptographic-asset\",\"bom-ref\":\"hash-1\",\"name\":\"SHA-384\",\"cryptoProperties\":{\"assetType\":\"algorithm\",\"algorithmProperties\":{\"primitive\":\"hash\",\"parameterSetIdentifier\":\"384\"}}}]}",
        param: "inputFormat=cbom, profile=cnsa2, targetYear=2030, outputFormat=cbom",
        out: "\"pqc:overallVerdict\",\n        \"value\": \"READY\"",
        desc: "Audit a fully CNSA 2.0 compliant CycloneDX 1.6 CBOM and export enriched CycloneDX 1.6 JSON",
        run: {
          dir: "run",
          params: {
            inputFormat: "cbom",
            profile: "cnsa2",
            targetYear: 2030,
            outputFormat: "cbom",
          },
          match: "contains",
        },
      },
      {
        in: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAGb9ECWmEzf6FQbrBZ9w7lshQhqowtrbLDFw4rXAxZuE=\n-----END PUBLIC KEY-----",
        param: "inputFormat=pem, profile=both, targetYear=2030, outputFormat=markdown",
        out: "`Ed25519`",
        desc: "Parse an RFC 8410 Ed25519 SPKI PEM public key offline and flag Shor exposure with ML-DSA replacements",
        run: {
          dir: "run",
          params: {
            inputFormat: "pem",
            profile: "both",
            targetYear: 2030,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "TLS KEM: ML-KEM-768\nApp Sign: ML-DSA-65\nBackup KEM: HQC-192\nRoot Sign: SLH-DSA-256\nBulk: AES-256-GCM",
        param: "inputFormat=list, profile=accelerated2027, targetYear=2027, outputFormat=markdown",
        out: "MULTI_FAMILY_RESILIENT",
        desc: "Evaluate a multi-family PQC stack (structured-lattice + code-based + hash-based) under the Dec 2026 accelerated baseline",
        run: {
          dir: "run",
          params: {
            inputFormat: "list",
            profile: "accelerated2027",
            targetYear: 2027,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Distinguish CNSA 2.0 from NIST commercial guidance: `ML-KEM-768`, `ML-DSA-65`, `AES-128`, and `SHA-256` are approved under NIST IR 8547, whereas CNSA 2.0 mandates `ML-KEM-1024`, `ML-DSA-87`, `LMS`/`XMSS`, `AES-256`, and `SHA-384`/`SHA-512`.",
      "A `SINGLE_FAMILY_STRUCTURED_LATTICE` crypto-agility notice does not mean FIPS 203/204 are practically broken; it recommends maintaining protocol-level fallback agility to `HQC` / `Classic McEliece` (code-based), `SLH-DSA` / `LMS` / `XMSS` (hash-based), or `FrodoKEM` (unstructured lattice).",
      "If an unencrypted PKCS#8 `PRIVATE KEY` PEM is pasted, only its ASN.1 `AlgorithmIdentifier` metadata is inspected in memory; private key bytes are strictly omitted from reports and CBOM exports.",
      "Classical X.509 certificates whose `notAfter` date extends into or beyond 2027 (under `accelerated2027`), 2030, or 2035 automatically trigger deadline-overrun warnings.",
      "Chinese national `SM2` and `SM9` share classical ECC/pairing Shor vulnerability and require post-quantum migration planning, while `SM3` and `SM4` are not affected by Shor's algorithm.",
    ],
    aka: [
      "PQC Readiness Audit",
      "CBOM Auditor",
      "CycloneDX 1.6 CBOM",
      "Cryptography Bill of Materials",
      "NSA CNSA 2.0",
      "CNSA 2.0 Compliance",
      "NIST IR 8547",
      "Post-Quantum Transition",
      "Quantum Readiness Assessment",
      "PQC Migration Planner",
      "X.509 PQC Audit",
      "Certificate Quantum Audit",
      "CBOM Parser",
      "CBOM Exporter",
      "ECMA-424 CBOM",
      "Quantum-Safe Compliance",
      "PQC Inventory",
      "ML-KEM ML-DSA Readiness",
    ],
  },
};
