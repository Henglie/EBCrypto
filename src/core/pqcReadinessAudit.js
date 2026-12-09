/*
 * pqcReadinessAudit.js — Offline Post-Quantum Cryptography (PQC) Readiness Auditor
 * (CycloneDX 1.6 CBOM / PEM X.509 Certs, CSRs & Keys / Plain Algorithm Inventory).
 *
 * Standards & Authoritative References:
 *   - ECMA-424 (1st Ed., June 2024) / OWASP CycloneDX v1.6 Cryptography Bill of Materials (CBOM)
 *   - NSA Commercial National Security Algorithm Suite 2.0 (CNSA 2.0, Sept 2022 & FAQ 2024/2025):
 *       Preferred PQC/symmetric suite: ML-KEM-1024 (FIPS 203), ML-DSA-87 (FIPS 204),
 *       LMS (RFC 8554 / SP 800-208), XMSS (RFC 8391 / SP 800-208), AES-256 (FIPS 197),
 *       SHA-384 / SHA-512 (FIPS 180-4); Milestones: 2025 / 2027 / 2030 / 2033.
 *   - NIST IR 8547 (Final, Oct 2026) — Transition to Post-Quantum Cryptography Standards:
 *       2030 deprecation of 112-bit & legacy quantum-vulnerable public-key schemes;
 *       2035 disallowance of all Shor-vulnerable RSA / ECC / EdDSA / XDH / DH / DSA.
 *   - NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA), SP 800-208 (LMS/XMSS),
 *     SP 800-57 Part 1 Rev. 5 (classical security strength table), SP 800-131A Rev. 3.
 *   - NIST PQC Backup KEM selection (HQC, Mar 2025); ISO/IEC 18033-2 (FrodoKEM);
 *     RFC 10024 (TLS 1.3 Hybrid ML-KEM); GB/T 32918 (SM2), GB/T 32905 (SM3),
 *     GB/T 32907 (SM4), GB/T 38635 (SM9).
 *   - ITU-T X.509 / RFC 5280, PKCS#10 / RFC 2986, RFC 7468, RFC 9881, RFC 9935.
 *
 * Architectural & Security Boundaries:
 *   - 100% pure JavaScript, zero DOM/UI/network/randomness dependencies.
 *   - Strictly offline and deterministic (zero Math.random, zero wall-clock nondeterminism).
 *   - Private keys (PKCS#8 PEM) are inspected for algorithm metadata only; key material
 *     is never echoed into reports, JSON outputs, or exported CBOM documents.
 */

import { register } from "./registry.js";
import { parseAsn1Input, parseAsn1Der, lookupOid } from "./asn1Parse.js";

const TE = new TextEncoder();

export const PQC_AUDIT_LIMITS = Object.freeze({
  maxInputChars: 2 * 1024 * 1024, // 2 MiB text ceiling
  maxItems: 500,                  // max audited algorithm findings per run
  minTargetYear: 2025,
  maxTargetYear: 2045,
});

export const PQC_STANDARDS_INFO = Object.freeze({
  cbomSpec: "CycloneDX 1.6 (ECMA-424)",
  cnsa2: "NSA CNSA 2.0 (Milestones: 2025 / 2027 / 2030 / 2033)",
  nist8547: "NIST IR 8547 (Final, Oct 2026: Deprecate 2030 / Disallow 2035)",
  accelerated2027: "Dec 2026 ONCD/NSA/CISA Joint Advisory & H1 2027 Accelerated PQC Transition",
});

// ============================================================
// Cryptographic Algorithm Readiness Knowledge Base
// ============================================================

function makeEntry(spec) {
  return Object.freeze({
    canonicalId: spec.canonicalId,
    displayName: spec.displayName || spec.canonicalId,
    family: spec.family,
    primitive: spec.primitive,
    oid: spec.oid || null,
    keyBits: spec.keyBits ?? null,
    parameterSet: spec.parameterSet || null,
    curve: spec.curve || null,
    classicalBits: spec.classicalBits,
    quantumBits: spec.quantumBits,
    nistLevel: spec.nistLevel ?? 0,
    quantumCategory: spec.quantumCategory, // SHOR_VULNERABLE | GROVER_ONLY | PQC_STANDARD | PQC_HYBRID | PQC_BACKUP | CLASSICALLY_BROKEN
    quantumThreat: spec.quantumThreat,
    cnsa2Status: spec.cnsa2Status,         // COMPLIANT | COMPLIANT_HYBRID | PQC_BELOW_CNSA2_FLOOR | SYMMETRIC_BELOW_CNSA2_FLOOR | NON_COMPLIANT_PHASEOUT | DISALLOWED_NOW
    cnsa2Deadline: spec.cnsa2Deadline,
    cnsa2Notes: spec.cnsa2Notes,
    nist8547Status: spec.nist8547Status,   // APPROVED_PQC | APPROVED_HYBRID | BACKUP_OR_NON_FIPS_PQC | APPROVED_SYMMETRIC | NON_FIPS_QUANTUM_SAFE | DEPRECATE_2030_DISALLOW_2035 | DISALLOW_2035 | DISALLOWED_NOW
    nist8547DeprecateYear: spec.nist8547DeprecateYear ?? null,
    nist8547DisallowYear: spec.nist8547DisallowYear ?? null,
    nist8547Notes: spec.nist8547Notes,
    baseRisk: spec.baseRisk,               // CRITICAL | HIGH | MEDIUM | LOW | SAFE
    recommendedReplacement: spec.recommendedReplacement,
    standardRef: spec.standardRef,
  });
}

const RAW_CATALOG = [
  // ---- Broken / Legacy Classical Algorithms (Disallowed Now) ----
  {
    canonicalId: "RSA-512",
    family: "RSA",
    primitive: "pke",
    oid: "1.2.840.113549.1.1.1",
    keyBits: 512,
    parameterSet: "512",
    classicalBits: 56,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Classically factored (GNFS) + Shor polynomial-time break",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Classically broken; immediately prohibited under CNSA 1.0/2.0.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2010,
    nist8547DisallowYear: 2013,
    nist8547Notes: "Disallowed under SP 800-131A and NIST IR 8547.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-KEM-1024 / X25519MLKEM768 (KEM) or ML-DSA-87 / ML-DSA-65 (signatures)",
    standardRef: "PKCS#1 / RFC 8017; NIST SP 800-131A Rev. 3",
  },
  {
    canonicalId: "RSA-1024",
    family: "RSA",
    primitive: "pke",
    oid: "1.2.840.113549.1.1.1",
    keyBits: 1024,
    parameterSet: "1024",
    classicalBits: 80,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Insufficient classical security (80-bit) + Shor polynomial-time break",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Prohibited since CNSA 1.0; immediately replace with CNSA 2.0 PQC.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2010,
    nist8547DisallowYear: 2013,
    nist8547Notes: "80-bit classical security disallowed by NIST SP 800-131A and IR 8547.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-KEM-1024 / ML-KEM-768 (KEM) or ML-DSA-87 / ML-DSA-65 (signatures)",
    standardRef: "PKCS#1 / RFC 8017; NIST SP 800-131A Rev. 3",
  },
  {
    canonicalId: "RSA-2048",
    family: "RSA",
    primitive: "pke",
    oid: "1.2.840.113549.1.1.1",
    keyBits: 2048,
    parameterSet: "2048",
    classicalBits: 112,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor's algorithm (<1M noisy physical qubits under Gidney 2025; HNDL exposure)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (exclusive web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Below even CNSA 1.0 3072-bit floor; not allowed for new NSS acquisitions after 2027.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): 112-bit RSA deprecated after 2030 and disallowed after 2035.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "X25519MLKEM768 -> ML-KEM-768/1024 (KEM); ML-DSA-65/87 or LMS/XMSS (signatures)",
    standardRef: "RFC 8017; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "RSA-3072",
    family: "RSA",
    primitive: "pke",
    oid: "1.2.840.113549.1.1.1",
    keyBits: 3072,
    parameterSet: "3072",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor's algorithm (polynomial-time factoring; HNDL exposure)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2027 (new NSS) / 2030 (web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Legacy CNSA 1.0 minimum; must transition to ML-KEM-1024 / ML-DSA-87 by 2030–2033.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): transition away by 2030; all RSA disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "X25519MLKEM768 / SecP384r1MLKEM1024 -> ML-KEM-768/1024 (KEM); ML-DSA-65/87 (signatures)",
    standardRef: "RFC 8017; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "RSA-4096",
    family: "RSA",
    primitive: "pke",
    oid: "1.2.840.113549.1.1.1",
    keyBits: 4096,
    parameterSet: "4096",
    classicalBits: 152,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor's algorithm (polynomial-time factoring; larger modulus does not resist CRQC)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2027 (new NSS) / 2030 (web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Larger classical RSA key sizes still fall to Shor's algorithm; replace with ML-KEM-1024 / ML-DSA-87.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all RSA key lengths disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "SecP384r1MLKEM1024 -> ML-KEM-1024 (KEM); ML-DSA-87 / SLH-DSA-256 (signatures)",
    standardRef: "RFC 8017; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },

  // ---- Elliptic Curve Cryptography (ECDSA / ECDH / EdDSA / XDH / SM2 / SM9) ----
  {
    canonicalId: "ECDSA-P192",
    family: "ECC",
    primitive: "signature",
    oid: "1.2.840.10045.3.1.1",
    keyBits: 192,
    parameterSet: "secp192r1",
    curve: "secp192r1",
    classicalBits: 96,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Insufficient classical security (96-bit) + Shor ECDLP break",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Below 112-bit minimum; prohibited immediately.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2015,
    nist8547DisallowYear: 2020,
    nist8547Notes: "P-192 disallowed by NIST SP 800-131A and NIST IR 8547.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-DSA-65 / ML-DSA-87 (FIPS 204)",
    standardRef: "FIPS 186-5; NIST SP 800-131A Rev. 3",
  },
  {
    canonicalId: "ECDSA-P224",
    family: "ECC",
    primitive: "signature",
    oid: "1.3.132.0.33",
    keyBits: 224,
    parameterSet: "secp224r1",
    curve: "secp224r1",
    classicalBits: 112,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (<500K physical qubits; 112-bit classical floor)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (exclusive) / 2033 (all NSS)",
    cnsa2Notes: "Not permitted in CNSA 1.0 or CNSA 2.0.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): 112-bit ECC deprecated 2030, disallowed 2035.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-DSA-65 / ML-DSA-87 (FIPS 204)",
    standardRef: "FIPS 186-5; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ECDSA-P256",
    displayName: "ECDSA P-256 (secp256r1)",
    family: "ECC",
    primitive: "signature",
    oid: "1.2.840.10045.3.1.7",
    keyBits: 256,
    parameterSet: "secp256r1",
    curve: "secp256r1",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (<500K noisy physical qubits, <=1,200 logical qubits, minutes under Google 2026)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2027 (new NSS) / 2030 (web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable; CNSA 2.0 mandates ML-DSA-87 (or LMS/XMSS for software/firmware signing).",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): transition planning through 2030; disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-65 (NIST general) / ML-DSA-87 (CNSA 2.0) / SLH-DSA-SHA2-128s",
    standardRef: "FIPS 186-5; RFC 5480; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "ECDH-P256",
    displayName: "ECDH P-256 (secp256r1)",
    family: "ECC",
    primitive: "key-agree",
    oid: "1.2.840.10045.3.1.7",
    keyBits: 256,
    parameterSet: "secp256r1",
    curve: "secp256r1",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (<500K physical qubits; immediate HNDL exposure for stored traffic)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2027 (new NSS) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Key agreement is directly exposed to Harvest-Now-Decrypt-Later; migrate to ML-KEM-1024.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): prioritize hybrid KEM immediately; pure ECDH disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "SecP256r1MLKEM768 or X25519MLKEM768 (RFC 10024 hybrid) -> ML-KEM-768 / ML-KEM-1024",
    standardRef: "NIST SP 800-56A Rev. 3; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "ECDSA-P384",
    displayName: "ECDSA P-384 (secp384r1)",
    family: "ECC",
    primitive: "signature",
    oid: "1.3.132.0.34",
    keyBits: 384,
    parameterSet: "secp384r1",
    curve: "secp384r1",
    classicalBits: 192,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (polynomial-time on CRQC)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2027 (new NSS) / 2030 (web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Legacy CNSA 1.0 algorithm; phase out in favor of ML-DSA-87 / LMS / XMSS.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all classical ECDSA disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-87 (FIPS 204, CNSA 2.0) or ML-DSA-65 / SLH-DSA-192",
    standardRef: "FIPS 186-5; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "ECDH-P384",
    displayName: "ECDH P-384 (secp384r1)",
    family: "ECC",
    primitive: "key-agree",
    oid: "1.3.132.0.34",
    keyBits: 384,
    parameterSet: "secp384r1",
    curve: "secp384r1",
    classicalBits: 192,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (HNDL exposure on long-lived confidentiality traffic)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2027 (new NSS) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Legacy CNSA 1.0 key establishment; replace with ML-KEM-1024 (or SecP384r1MLKEM1024 in transition).",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all classical ECDH disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "SecP384r1MLKEM1024 (RFC 10024 hybrid) -> ML-KEM-1024 (FIPS 203)",
    standardRef: "NIST SP 800-56A Rev. 3; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "ECDSA-P521",
    displayName: "ECDSA P-521 (secp521r1)",
    family: "ECC",
    primitive: "signature",
    oid: "1.3.132.0.35",
    keyBits: 521,
    parameterSet: "secp521r1",
    curve: "secp521r1",
    classicalBits: 256,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (polynomial-time break regardless of 521-bit prime)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable despite 256-bit classical strength; migrate to ML-DSA-87.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all classical ECDSA disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-87 (FIPS 204) / SLH-DSA-256 (FIPS 205)",
    standardRef: "FIPS 186-5; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ECDH-P521",
    displayName: "ECDH P-521 (secp521r1)",
    family: "ECC",
    primitive: "key-agree",
    oid: "1.3.132.0.35",
    keyBits: 521,
    parameterSet: "secp521r1",
    curve: "secp521r1",
    classicalBits: 256,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (HNDL exposure; larger curve only adds modest polynomial factor)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable; transition to ML-KEM-1024.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): classical ECDH disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-KEM-1024 (FIPS 203) or SecP384r1MLKEM1024 (hybrid)",
    standardRef: "NIST SP 800-56A Rev. 3; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ECDSA-secp256k1",
    displayName: "ECDSA secp256k1",
    family: "ECC",
    primitive: "signature",
    oid: "1.3.132.0.10",
    keyBits: 256,
    parameterSet: "secp256k1",
    curve: "secp256k1",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP (<500K noisy physical qubits under Google 2026; exposed public keys at immediate CRQC risk)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (exclusive) / 2033 (all NSS)",
    cnsa2Notes: "Non-CNSA curve and Shor-vulnerable; replace with ML-DSA-87 / ML-DSA-65.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "Non-FIPS curve; Shor-vulnerable ECC disallowed after 2035 under NIST IR 8547.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-65 / ML-DSA-87 (FIPS 204) or SLH-DSA (FIPS 205)",
    standardRef: "SEC 2 v2; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "Ed25519",
    family: "EdDSA",
    primitive: "signature",
    oid: "1.3.101.112",
    keyBits: 255,
    parameterSet: "Ed25519",
    curve: "Edwards25519",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on Curve25519 (<500K physical qubits, minutes under Google 2026)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net, signing) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable; CNSA 2.0 mandates ML-DSA-87 / LMS / XMSS.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): EdDSA disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-65 / ML-DSA-87 (FIPS 204) or SLH-DSA-SHA2-128s (FIPS 205)",
    standardRef: "RFC 8032; RFC 8410; FIPS 186-5; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "Ed448",
    family: "EdDSA",
    primitive: "signature",
    oid: "1.3.101.113",
    keyBits: 448,
    parameterSet: "Ed448",
    curve: "Edwards448",
    classicalBits: 224,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on Curve448 (polynomial-time on CRQC)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (exclusive) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable; migrate to ML-DSA-87.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all EdDSA disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-87 (FIPS 204) or SLH-DSA-256 (FIPS 205)",
    standardRef: "RFC 8032; FIPS 186-5; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "X25519",
    family: "XDH",
    primitive: "key-agree",
    oid: "1.3.101.110",
    keyBits: 255,
    parameterSet: "X25519",
    curve: "Curve25519",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on Curve25519 (<500K physical qubits; active HNDL target in TLS/SSH)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Key agreement vulnerable to HNDL; migrate to ML-KEM-1024 (or X25519MLKEM768 for commercial TLS transition).",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): deploy hybrid X25519MLKEM768 now; pure X25519 disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "X25519MLKEM768 (RFC 10024 hybrid) -> ML-KEM-768 (NIST) / ML-KEM-1024 (CNSA 2.0)",
    standardRef: "RFC 7748; RFC 8410; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "X448",
    family: "XDH",
    primitive: "key-agree",
    oid: "1.3.101.111",
    keyBits: 448,
    parameterSet: "X448",
    curve: "Curve448",
    classicalBits: 224,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on Curve448 (HNDL exposure)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (exclusive) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable; migrate to ML-KEM-1024.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): classical XDH disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "SecP384r1MLKEM1024 (hybrid) -> ML-KEM-1024 (FIPS 203)",
    standardRef: "RFC 7748; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "SM2",
    displayName: "SM2 (sm2p256v1)",
    family: "SM2",
    primitive: "signature",
    oid: "1.2.156.10197.1.301",
    keyBits: 256,
    parameterSet: "sm2p256v1",
    curve: "sm2p256v1",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on 256-bit prime curve (<500K noisy physical qubits under Google 2026; HNDL exposure for SM2 PKE/KE)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025–2033 (non-CNSA & Shor-vulnerable)",
    cnsa2Notes: "Chinese national ECC standard (GB/T 32918); Shor-vulnerable with same CRQC exposure as P-256.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "Outside NIST FIPS scope, but mathematically identical 256-bit ECDLP Shor exposure; plan PQC/hybrid transition before 2030–2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "Hybrid PQC+SM2 during transition -> ML-DSA-65/87 (signatures) / ML-KEM-768/1024 (KEM) or future OSCCA PQC standards",
    standardRef: "GB/T 32918-2016; GM/T 0009-2023; ISO/IEC 14888-3",
  },
  {
    canonicalId: "SM9",
    displayName: "SM9 (BN256 Pairing IBC)",
    family: "SM9",
    primitive: "pke",
    oid: "1.2.156.10197.1.302",
    keyBits: 256,
    parameterSet: "BN256",
    curve: "SM9-BN256",
    classicalBits: 100,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP / pairing discrete-log break + classical Kim-Barbulescu exTNFS reduction (~100-bit)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "Immediate planning / 2030–2033 phase-out",
    cnsa2Notes: "Pairing-based IBC is Shor-vulnerable and lacks CNSA 2.0 approval.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "Shor-vulnerable elliptic-curve pairing scheme; requires PQC transition.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-KEM-768/1024 (FIPS 203) + ML-DSA-65/87 (FIPS 204) / future lattice-based IBC",
    standardRef: "GB/T 38635-2020; ISO/IEC 14888-3",
  },
  {
    canonicalId: "BrainpoolP256r1",
    family: "ECC",
    primitive: "signature",
    oid: "1.3.36.3.3.2.8.1.1.7",
    keyBits: 256,
    parameterSet: "brainpoolP256r1",
    curve: "brainpoolP256r1",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on 256-bit prime curve",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2030 / 2033",
    cnsa2Notes: "Shor-vulnerable classical ECC.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "Classical ECC disallowed after 2035 under NIST IR 8547.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-65/87 (signatures) or ML-KEM-768/1024 / FrodoKEM-976 (BSI/EU guidance)",
    standardRef: "RFC 5639; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "BrainpoolP384r1",
    family: "ECC",
    primitive: "signature",
    oid: "1.3.36.3.3.2.8.1.1.11",
    keyBits: 384,
    parameterSet: "brainpoolP384r1",
    curve: "brainpoolP384r1",
    classicalBits: 192,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor ECDLP on 384-bit prime curve",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2030 / 2033",
    cnsa2Notes: "Shor-vulnerable classical ECC.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "Classical ECC disallowed after 2035 under NIST IR 8547.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-87 (signatures) or ML-KEM-1024 / FrodoKEM-976/1344",
    standardRef: "RFC 5639; NIST IR 8547 (Final, Oct 2026)",
  },

  // ---- Classical FFC DSA & Diffie-Hellman ----
  {
    canonicalId: "DSA-1024",
    family: "DSA",
    primitive: "signature",
    oid: "1.2.840.10040.4.1",
    keyBits: 1024,
    parameterSet: "1024",
    classicalBits: 80,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Classically weak (80-bit) + Shor FFC discrete log break",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "DSA is prohibited across FIPS 186-5 and CNSA 2.0.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2010,
    nist8547DisallowYear: 2013,
    nist8547Notes: "Disallowed under FIPS 186-5 and NIST IR 8547.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-DSA-65 / ML-DSA-87 (FIPS 204)",
    standardRef: "FIPS 186-4 (deprecated in FIPS 186-5)",
  },
  {
    canonicalId: "DSA-2048",
    family: "DSA",
    primitive: "signature",
    oid: "1.2.840.10040.4.1",
    keyBits: 2048,
    parameterSet: "2048",
    classicalBits: 112,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor FFC discrete logarithm + FIPS 186-5 removal of DSA generation",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (DSA removed from FIPS 186-5)",
    cnsa2Notes: "DSA is not approved in CNSA 2.0 or FIPS 186-5 for new signatures.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2023,
    nist8547DisallowYear: 2030,
    nist8547Notes: "FIPS 186-5 restricts DSA to legacy verification only; NIST IR 8547 disallows all FFC signatures.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "ML-DSA-65 / ML-DSA-87 (FIPS 204)",
    standardRef: "FIPS 186-5; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "DSA-3072",
    family: "DSA",
    primitive: "signature",
    oid: "1.2.840.10040.4.1",
    keyBits: 3072,
    parameterSet: "3072",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor FFC discrete logarithm + FIPS 186-5 removal of DSA generation",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (DSA removed from FIPS 186-5)",
    cnsa2Notes: "DSA is excluded from CNSA 2.0.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2023,
    nist8547DisallowYear: 2035,
    nist8547Notes: "FIPS 186-5 legacy verification only; disallowed under NIST IR 8547.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-DSA-87 / ML-DSA-65 (FIPS 204)",
    standardRef: "FIPS 186-5; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "DH-1024",
    family: "DH",
    primitive: "key-agree",
    oid: "1.2.840.113549.1.3.1",
    keyBits: 1024,
    parameterSet: "1024",
    classicalBits: 80,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Classically vulnerable (Logjam / precomputed NFS) + Shor DLP",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "1024-bit DH is classically insecure and immediately banned.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2010,
    nist8547DisallowYear: 2013,
    nist8547Notes: "Disallowed under SP 800-131A and NIST IR 8547.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "X25519MLKEM768 -> ML-KEM-768 / ML-KEM-1024 (FIPS 203)",
    standardRef: "RFC 7919; NIST SP 800-56A Rev. 3",
  },
  {
    canonicalId: "DH-2048",
    family: "DH",
    primitive: "key-agree",
    oid: "1.2.840.113549.1.3.1",
    keyBits: 2048,
    parameterSet: "2048",
    classicalBits: 112,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor FFC discrete logarithm (Ekerå 2021; immediate HNDL exposure)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable key agreement; below CNSA 1.0 3072-bit floor and banned by CNSA 2.0.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): 112-bit FFC DH deprecated 2030, disallowed 2035.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "X25519MLKEM768 (RFC 10024 hybrid) -> ML-KEM-768 / ML-KEM-1024 (FIPS 203)",
    standardRef: "RFC 7919; NIST SP 800-56A Rev. 3; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "DH-3072",
    family: "DH",
    primitive: "key-agree",
    oid: "1.2.840.113549.1.3.1",
    keyBits: 3072,
    parameterSet: "3072",
    classicalBits: 128,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor FFC discrete logarithm (HNDL exposure)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Legacy CNSA 1.0 minimum; transition to ML-KEM-1024.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all classical FFC DH disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "SecP384r1MLKEM1024 (hybrid) -> ML-KEM-1024 (FIPS 203)",
    standardRef: "RFC 7919; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "DH-4096",
    family: "DH",
    primitive: "key-agree",
    oid: "1.2.840.113549.1.3.1",
    keyBits: 4096,
    parameterSet: "4096",
    classicalBits: 152,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: "SHOR_VULNERABLE",
    quantumThreat: "Shor FFC discrete logarithm (HNDL exposure)",
    cnsa2Status: "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: "2025 (prefer PQC) / 2030 (web, cloud, net) / 2033 (all NSS)",
    cnsa2Notes: "Shor-vulnerable; transition to ML-KEM-1024.",
    nist8547Status: "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: 2035,
    nist8547Notes: "NIST IR 8547 Final (Oct 2026): all classical FFC DH disallowed after 2035.",
    baseRisk: "HIGH",
    recommendedReplacement: "ML-KEM-1024 (FIPS 203)",
    standardRef: "RFC 7919; NIST IR 8547 (Final, Oct 2026)",
  },

  // ---- Symmetric Ciphers ----
  {
    canonicalId: "DES",
    family: "DES",
    primitive: "block-cipher",
    oid: "1.3.14.3.2.7",
    keyBits: 56,
    parameterSet: "56",
    classicalBits: 56,
    quantumBits: 28,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Classically broken by brute force (56-bit key) + Grover 28-bit",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Obsolete and broken.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 1999,
    nist8547DisallowYear: 2005,
    nist8547Notes: "Withdrawn FIPS 46-3; immediately disallowed.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "AES-256-GCM (CNSA 2.0 / FIPS 197 + SP 800-38D)",
    standardRef: "FIPS 46-3 (withdrawn)",
  },
  {
    canonicalId: "3DES",
    displayName: "3DES / TDEA",
    family: "3DES",
    primitive: "block-cipher",
    oid: "1.2.840.113549.3.7",
    keyBits: 168,
    parameterSet: "168",
    classicalBits: 112,
    quantumBits: 56,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Sweet32 64-bit block birthday attack + deprecated by NIST SP 800-131A",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Disallowed since 2023 under NIST SP 800-131A.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2017,
    nist8547DisallowYear: 2023,
    nist8547Notes: "Disallowed after 2023 (SP 800-131A Rev. 2/3).",
    baseRisk: "CRITICAL",
    recommendedReplacement: "AES-256-GCM (FIPS 197)",
    standardRef: "NIST SP 800-67 Rev. 2 (deprecated/disallowed)",
  },
  {
    canonicalId: "RC4",
    family: "RC4",
    primitive: "stream-cipher",
    oid: "1.2.840.113549.3.4",
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 56,
    quantumBits: 28,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Severe classical keystream biases (RFC 7465 prohibited in TLS)",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Prohibited stream cipher.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2013,
    nist8547DisallowYear: 2015,
    nist8547Notes: "Prohibited by RFC 7465 and NIST.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "AES-256-GCM or ChaCha20-Poly1305",
    standardRef: "RFC 7465 (prohibited)",
  },
  {
    canonicalId: "AES-128",
    family: "AES",
    primitive: "block-cipher",
    oid: "2.16.840.1.101.3.4.1.6",
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 128,
    quantumBits: 64,
    nistLevel: 1,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover quadratic speedup (64-bit asymptotic; ~2^98–2^122 DW-cost under MAXDEPTH 2^64/2^40, NIST Level 1)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (CNSA 2.0 mandates AES-256)",
    cnsa2Notes: "Not broken by Shor, but CNSA 2.0 explicitly mandates AES-256 (not AES-128) for NSS.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Remains FIPS 197 approved under NIST IR 8547 (defines NIST PQC Security Category 1); upgrade to AES-256 for high-assurance/CNSA 2.0.",
    baseRisk: "MEDIUM",
    recommendedReplacement: "AES-256 (for CNSA 2.0 / 128-bit quantum security margin); AES-128 remains NIST Level 1 acceptable",
    standardRef: "FIPS 197; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "AES-192",
    family: "AES",
    primitive: "block-cipher",
    oid: "2.16.840.1.101.3.4.1.26",
    keyBits: 192,
    parameterSet: "192",
    classicalBits: 192,
    quantumBits: 96,
    nistLevel: 3,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover quadratic speedup (96-bit asymptotic; NIST Level 3)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (CNSA 2.0 mandates AES-256)",
    cnsa2Notes: "Strong Grover margin, though CNSA 2.0 standardizes exclusively on AES-256.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 197 approved (defines NIST PQC Security Category 3).",
    baseRisk: "LOW",
    recommendedReplacement: "AES-256 (if strict CNSA 2.0 compliance is required); otherwise retain AES-192",
    standardRef: "FIPS 197; NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  },
  {
    canonicalId: "AES-256",
    family: "AES",
    primitive: "block-cipher",
    oid: "2.16.840.1.101.3.4.1.46",
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 256,
    quantumBits: 128,
    nistLevel: 5,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover quadratic speedup only (128-bit quantum security; ~2^196 DW-cost at MAXDEPTH 2^96)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant)",
    cnsa2Notes: "Approved CNSA 2.0 symmetric cipher (FIPS 197; use AEAD mode such as GCM).",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 197 approved (defines NIST PQC Security Category 5).",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain AES-256 with authenticated encryption mode such as AES-256-GCM)",
    standardRef: "FIPS 197; NSA CNSA 2.0; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ChaCha20-Poly1305",
    family: "ChaCha20",
    primitive: "ae",
    oid: null,
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 256,
    quantumBits: 128,
    nistLevel: 5,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover quadratic speedup only (256-bit key -> 128-bit quantum security)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "N/A for commercial TLS; CNSA 2.0 requires AES-256",
    cnsa2Notes: "Quantum-safe 256-bit AEAD, but not a FIPS/CNSA 2.0 approved algorithm.",
    nist8547Status: "NON_FIPS_QUANTUM_SAFE",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "IETF RFC 8439 quantum-safe AEAD (non-FIPS; use AES-256-GCM where FIPS/CNSA 2.0 is required).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for commercial TLS/SSH, or use AES-256-GCM for FIPS/CNSA 2.0 compliance",
    standardRef: "RFC 8439",
  },
  {
    canonicalId: "SM4-128",
    displayName: "SM4 (128-bit)",
    family: "SM4",
    primitive: "block-cipher",
    oid: "1.2.156.10197.1.104",
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 128,
    quantumBits: 64,
    nistLevel: 1,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover quadratic speedup (64-bit asymptotic; high MAXDEPTH DW-cost comparable to AES-128)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Non-CNSA (OSCCA standard); 128-bit key",
    cnsa2Notes: "Not Shor-vulnerable; 128-bit key gives 64-bit Grover bound (CNSA 2.0 specifies AES-256).",
    nist8547Status: "NON_FIPS_QUANTUM_SAFE",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "GB/T 32907 / ISO/IEC 18033-3 symmetric cipher (not Shor-vulnerable; consider 256-bit symmetric for long-term post-quantum margin).",
    baseRisk: "MEDIUM",
    recommendedReplacement: "Use SM4-GCM (RFC 8998) for GM compliance, or AES-256-GCM for 128-bit quantum key margin / CNSA 2.0",
    standardRef: "GB/T 32907-2016; ISO/IEC 18033-3; RFC 8998",
  },

  // ---- Cryptographic Hashes ----
  {
    canonicalId: "MD5",
    family: "MD5",
    primitive: "hash",
    oid: "1.2.840.113549.2.5",
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 18,
    quantumBits: 18,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Trivial classical chosen-prefix collisions (seconds on commodity hardware)",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Cryptographically broken.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2008,
    nist8547DisallowYear: 2010,
    nist8547Notes: "Broken and disallowed for all cryptographic security uses.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "SHA-384 / SHA-512 (CNSA 2.0) or SHA-256 / SHA3-256 / SM3",
    standardRef: "RFC 6151 (deprecated/broken)",
  },
  {
    canonicalId: "SHA-1",
    family: "SHA-1",
    primitive: "hash",
    oid: "1.3.14.3.2.26",
    keyBits: 160,
    parameterSet: "160",
    classicalBits: 63,
    quantumBits: 53,
    nistLevel: 0,
    quantumCategory: "CLASSICALLY_BROKEN",
    quantumThreat: "Practical classical chosen-prefix collisions (SHAttered / SHA-mbles, <2^64)",
    cnsa2Status: "DISALLOWED_NOW",
    cnsa2Deadline: "Immediate (already disallowed)",
    cnsa2Notes: "Disallowed for signatures and certificates; migrate immediately to SHA-384/SHA-512.",
    nist8547Status: "DISALLOWED_NOW",
    nist8547DeprecateYear: 2011,
    nist8547DisallowYear: 2030,
    nist8547Notes: "Already disallowed for digital signatures; NIST finalizes full SHA-1 withdrawal by Dec 2030.",
    baseRisk: "CRITICAL",
    recommendedReplacement: "SHA-384 / SHA-512 (CNSA 2.0) or SHA-256 / SHA3-256",
    standardRef: "FIPS 180-4; NIST SP 800-131A Rev. 3",
  },
  {
    canonicalId: "SHA-224",
    family: "SHA-2",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.4",
    keyBits: 224,
    parameterSet: "224",
    classicalBits: 112,
    quantumBits: 75,
    nistLevel: 0,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "112-bit classical collision / 112-bit Grover preimage (75-bit BHT collision)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 (upgrade to SHA-384/SHA-512 for CNSA 2.0)",
    cnsa2Notes: "Below CNSA 2.0 floor (SHA-384/SHA-512).",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: 2030,
    nist8547DisallowYear: null,
    nist8547Notes: "112-bit collision strength; prefer SHA-256/SHA-384/SHA-512 for new deployments.",
    baseRisk: "MEDIUM",
    recommendedReplacement: "SHA-384 / SHA-512 (CNSA 2.0) or SHA-256",
    standardRef: "FIPS 180-4",
  },
  {
    canonicalId: "SHA-256",
    family: "SHA-2",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.1",
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 2,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 128-bit (~2^207 DW-cost at MAXDEPTH 2^96); BHT collision ~85-bit requires infeasible qRAM",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (CNSA 2.0 mandates SHA-384 or SHA-512)",
    cnsa2Notes: "Quantum-safe for commercial NIST Level 1–2 uses, but CNSA 2.0 explicitly mandates SHA-384 or SHA-512.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 180-4 approved under NIST IR 8547 (defines NIST PQC Security Category 2 collision baseline).",
    baseRisk: "MEDIUM",
    recommendedReplacement: "SHA-384 or SHA-512 (if CNSA 2.0 compliance is required); otherwise retain SHA-256",
    standardRef: "FIPS 180-4; NSA CNSA 2.0; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "SHA-384",
    family: "SHA-2",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.2",
    keyBits: 384,
    parameterSet: "384",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 4,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 192-bit / BHT collision 128-bit (quantum-safe)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant)",
    cnsa2Notes: "Approved CNSA 2.0 cryptographic hash function.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 180-4 approved under NIST IR 8547 (Category 4 collision baseline).",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain SHA-384)",
    standardRef: "FIPS 180-4; NSA CNSA 2.0",
  },
  {
    canonicalId: "SHA-512",
    family: "SHA-2",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.3",
    keyBits: 512,
    parameterSet: "512",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 256-bit / BHT collision ~170-bit (quantum-safe)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant)",
    cnsa2Notes: "Approved CNSA 2.0 cryptographic hash function.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 180-4 approved under NIST IR 8547.",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain SHA-512)",
    standardRef: "FIPS 180-4; NSA CNSA 2.0",
  },
  {
    canonicalId: "SHA3-256",
    family: "SHA-3",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.8",
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 2,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 128-bit (sponge construction, quantum-safe)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "CNSA 2.0 specifies SHA-384 / SHA-512",
    cnsa2Notes: "FIPS 202 approved, though CNSA 2.0 specifically lists SHA-384 and SHA-512.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 202 approved under NIST IR 8547.",
    baseRisk: "LOW",
    recommendedReplacement: "SHA-384 / SHA-512 (if CNSA 2.0 is required); otherwise retain SHA3-256",
    standardRef: "FIPS 202",
  },
  {
    canonicalId: "SHA3-384",
    family: "SHA-3",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.9",
    keyBits: 384,
    parameterSet: "384",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 4,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 192-bit (quantum-safe)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "CNSA 2.0 specifies SHA-384 / SHA-512 (SHA-2 family)",
    cnsa2Notes: "High post-quantum strength; CNSA 2.0 specifically enumerates SHA-2 (SHA-384/SHA-512).",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 202 approved under NIST IR 8547.",
    baseRisk: "LOW",
    recommendedReplacement: "SHA-384 / SHA-512 for strict CNSA 2.0; otherwise retain SHA3-384",
    standardRef: "FIPS 202",
  },
  {
    canonicalId: "SHA3-512",
    family: "SHA-3",
    primitive: "hash",
    oid: "2.16.840.1.101.3.4.2.10",
    keyBits: 512,
    parameterSet: "512",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 256-bit (quantum-safe)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "CNSA 2.0 specifies SHA-384 / SHA-512 (SHA-2 family)",
    cnsa2Notes: "High post-quantum strength; CNSA 2.0 specifically enumerates SHA-2 (SHA-384/SHA-512).",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 202 approved under NIST IR 8547.",
    baseRisk: "LOW",
    recommendedReplacement: "SHA-512 for strict CNSA 2.0; otherwise retain SHA3-512",
    standardRef: "FIPS 202",
  },
  {
    canonicalId: "SHAKE128",
    family: "SHA-3",
    primitive: "xof",
    oid: "2.16.840.1.101.3.4.2.11",
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage / sponge capacity 256-bit (used internally by FIPS 203/204/205)",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Approved inside FIPS 203/204; standalone CNSA 2.0 hashes use SHA-384/512",
    cnsa2Notes: "Permitted as internal XOF inside ML-KEM/ML-DSA; standalone CNSA 2.0 hashing uses SHA-384/512.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 202 approved XOF.",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for FIPS 202/203/204; use SHAKE256 or SHA-384/512 for Category 5 margin",
    standardRef: "FIPS 202",
  },
  {
    canonicalId: "SHAKE256",
    family: "SHA-3",
    primitive: "xof",
    oid: "2.16.840.1.101.3.4.2.12",
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 256,
    quantumBits: 128,
    nistLevel: 5,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "512-bit sponge capacity; 256-bit classical / >=128-bit quantum security",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (Approved inside FIPS 203/204 CNSA 2.0 algorithms)",
    cnsa2Notes: "Used internally by ML-KEM-1024 and ML-DSA-87; standalone CNSA 2.0 hashing uses SHA-384/512.",
    nist8547Status: "APPROVED_SYMMETRIC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "FIPS 202 approved XOF (Category 5 margin).",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain SHAKE256)",
    standardRef: "FIPS 202",
  },
  {
    canonicalId: "SM3",
    family: "SM3",
    primitive: "hash",
    oid: "1.2.156.10197.1.401",
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 2,
    quantumCategory: "GROVER_ONLY",
    quantumThreat: "Grover preimage 128-bit (~2^208 DW-cost at MAXDEPTH 2^96); not vulnerable to Shor",
    cnsa2Status: "SYMMETRIC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Non-CNSA (OSCCA standard); 256-bit digest",
    cnsa2Notes: "Chinese national 256-bit hash (GB/T 32905 / ISO/IEC 10118-3); quantum-safe preimage, outside CNSA 2.0.",
    nist8547Status: "NON_FIPS_QUANTUM_SAFE",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Quantum-resistant 256-bit hash (non-FIPS; use SHA-384/SHA-512 where CNSA 2.0 is required).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain SM3 for GM compliance; use SHA-384 / SHA-512 for CNSA 2.0 compliance",
    standardRef: "GB/T 32905-2016; ISO/IEC 10118-3",
  },

  // ---- Post-Quantum Key Encapsulation Mechanisms (FIPS 203, HQC, FrodoKEM, Hybrids) ----
  {
    canonicalId: "ML-KEM-512",
    family: "ML-KEM",
    primitive: "kem",
    oid: "2.16.840.1.101.3.4.4.1",
    keyBits: 512,
    parameterSet: "512",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Module-LWE; NIST Security Category 1)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (upgrade to ML-KEM-1024 for NSS / CNSA 2.0)",
    cnsa2Notes: "NIST FIPS 203 approved PQC, but below CNSA 2.0's Category 5 ML-KEM-1024 floor.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 203 and NIST IR 8547 (Category 1; NIST recommends ML-KEM-768 as general default).",
    baseRisk: "LOW",
    recommendedReplacement: "ML-KEM-768 (NIST general default) or ML-KEM-1024 (CNSA 2.0)",
    standardRef: "NIST FIPS 203 (Aug 2024); RFC 9935; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ML-KEM-768",
    family: "ML-KEM",
    primitive: "kem",
    oid: "2.16.840.1.101.3.4.4.2",
    keyBits: 768,
    parameterSet: "768",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Module-LWE; NIST Security Category 3)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (CNSA 2.0 mandates ML-KEM-1024 for NSS)",
    cnsa2Notes: "NIST FIPS 203 recommended commercial default; for strict CNSA 2.0 / NSS use ML-KEM-1024.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "NIST FIPS 203 primary recommended parameter set under NIST IR 8547 (Category 3).",
    baseRisk: "LOW",
    recommendedReplacement: "None for NIST commercial use; upgrade to ML-KEM-1024 for CNSA 2.0 / NSS",
    standardRef: "NIST FIPS 203 (Aug 2024); RFC 9935; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ML-KEM-1024",
    family: "ML-KEM",
    primitive: "kem",
    oid: "2.16.840.1.101.3.4.4.3",
    keyBits: 1024,
    parameterSet: "1024",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Module-LWE; NIST Security Category 5)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant)",
    cnsa2Notes: "CNSA 2.0 approved key establishment algorithm (Category 5).",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 203 and NIST IR 8547 (Category 5).",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain ML-KEM-1024)",
    standardRef: "NIST FIPS 203 (Aug 2024); RFC 9935; NSA CNSA 2.0",
  },
  {
    canonicalId: "X25519MLKEM768",
    family: "Hybrid-KEM",
    primitive: "kem",
    oid: null,
    keyBits: 768,
    parameterSet: "X25519MLKEM768",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_HYBRID",
    quantumThreat: "Quantum-resistant hybrid (X25519 + ML-KEM-768; secure if either holds)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Transitional commercial hybrid (CNSA 2.0 requires ML-KEM-1024)",
    cnsa2Notes: "IETF RFC 10024 TLS 1.3 default hybrid KEM; mitigates HNDL immediately, though CNSA 2.0 requires pure ML-KEM-1024.",
    nist8547Status: "APPROVED_HYBRID",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved transitional hybrid KEM (NIST SP 800-227 / RFC 10024) under NIST IR 8547.",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for TLS 1.3 transition; use ML-KEM-1024 (or SecP384r1MLKEM1024) for CNSA 2.0",
    standardRef: "RFC 10024; NIST FIPS 203; NIST SP 800-227",
  },
  {
    canonicalId: "SecP256r1MLKEM768",
    family: "Hybrid-KEM",
    primitive: "kem",
    oid: null,
    keyBits: 768,
    parameterSet: "SecP256r1MLKEM768",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_HYBRID",
    quantumThreat: "Quantum-resistant hybrid (P-256 + ML-KEM-768; FIPS-aligned hybrid)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Transitional hybrid (CNSA 2.0 requires ML-KEM-1024)",
    cnsa2Notes: "Mitigates HNDL with FIPS-approved primitives; CNSA 2.0 requires ML-KEM-1024.",
    nist8547Status: "APPROVED_HYBRID",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved FIPS-compatible hybrid KEM (RFC 10024 / NIST SP 800-227).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for NIST FIPS transition; upgrade to ML-KEM-1024 for CNSA 2.0",
    standardRef: "RFC 10024; NIST FIPS 203; NIST SP 800-227",
  },
  {
    canonicalId: "SecP384r1MLKEM1024",
    family: "Hybrid-KEM",
    primitive: "kem",
    oid: null,
    keyBits: 1024,
    parameterSet: "SecP384r1MLKEM1024",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_HYBRID",
    quantumThreat: "Quantum-resistant hybrid (P-384 + ML-KEM-1024; Category 5)",
    cnsa2Status: "COMPLIANT_HYBRID",
    cnsa2Deadline: "Transitional hybrid (pure ML-KEM-1024 preferred by CNSA 2.0)",
    cnsa2Notes: "Includes CNSA 2.0 ML-KEM-1024 alongside P-384; NSA recommends pure ML-KEM-1024 when interoperability permits.",
    nist8547Status: "APPROVED_HYBRID",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved Category 5 hybrid KEM (RFC 10024 / NIST SP 800-227).",
    baseRisk: "SAFE",
    recommendedReplacement: "Retain during transition; optionally drop P-384 component to pure ML-KEM-1024 post-2030",
    standardRef: "RFC 10024; NIST FIPS 203; NSA CNSA 2.0",
  },
  {
    canonicalId: "X-Wing",
    family: "Hybrid-KEM",
    primitive: "kem",
    oid: null,
    keyBits: 768,
    parameterSet: "X-Wing",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_HYBRID",
    quantumThreat: "Quantum-resistant hybrid KEM (X25519 + ML-KEM-768 with SHA3-256 combiner)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Non-CNSA hybrid (CNSA 2.0 requires ML-KEM-1024)",
    cnsa2Notes: "IETF CFRG hybrid KEM draft; strong HNDL protection, outside CNSA 2.0.",
    nist8547Status: "APPROVED_HYBRID",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Quantum-resistant hybrid KEM (draft-connolly-cfrg-xwing-kem; NIST SP 800-227 aligned).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for non-NSS applications; use ML-KEM-1024 for CNSA 2.0",
    standardRef: "draft-connolly-cfrg-xwing-kem; NIST FIPS 203",
  },
  {
    canonicalId: "HQC-128",
    family: "HQC",
    primitive: "kem",
    oid: null,
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Quasi-cyclic code-based KEM; non-lattice diversity, Category 1)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 specifies ML-KEM-1024)",
    cnsa2Notes: "NIST selected HQC (Mar 2025) as code-based backup KEM; not currently in CNSA 2.0.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Selected by NIST (Mar 2025) for standardization as code-based backup KEM (draft FIPS 207).",
    baseRisk: "LOW",
    recommendedReplacement: "Await final FIPS 207 or pair with ML-KEM-768/1024 for immediate FIPS/CNSA 2.0 compliance",
    standardRef: "NIST PQC Round 4 Selection (Mar 2025, HQC)",
  },
  {
    canonicalId: "HQC-192",
    family: "HQC",
    primitive: "kem",
    oid: null,
    keyBits: 192,
    parameterSet: "192",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Code-based KEM; Category 3)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 specifies ML-KEM-1024)",
    cnsa2Notes: "Code-based backup KEM; await final FIPS standardization for federal use.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "NIST-selected backup KEM (Mar 2025, Category 3).",
    baseRisk: "LOW",
    recommendedReplacement: "Pair with ML-KEM-768/1024 until final FIPS publication",
    standardRef: "NIST PQC Round 4 Selection (Mar 2025, HQC)",
  },
  {
    canonicalId: "HQC-256",
    family: "HQC",
    primitive: "kem",
    oid: null,
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Code-based KEM; Category 5)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 specifies ML-KEM-1024)",
    cnsa2Notes: "Category 5 code-based backup KEM; outside CNSA 2.0 list.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "NIST-selected backup KEM (Mar 2025, Category 5).",
    baseRisk: "LOW",
    recommendedReplacement: "Use ML-KEM-1024 for immediate FIPS/CNSA 2.0 compliance; HQC-256 for non-lattice backup",
    standardRef: "NIST PQC Round 4 Selection (Mar 2025, HQC)",
  },
  {
    canonicalId: "FrodoKEM-640",
    family: "FrodoKEM",
    primitive: "kem",
    oid: null,
    keyBits: 640,
    parameterSet: "640",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Conservative unstructured Plain-LWE; Category 1)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (ISO/BSI/ANSSI conservative option)",
    cnsa2Notes: "Recommended by German BSI and French ANSSI / ISO/IEC 18033-2, not in NIST FIPS or CNSA 2.0.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "ISO/IEC 18033-2 conservative Plain-LWE KEM (non-FIPS).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for BSI/ISO deployments; use ML-KEM-768/1024 for NIST FIPS / CNSA 2.0",
    standardRef: "ISO/IEC 18033-2; BSI TR-02102-1",
  },
  {
    canonicalId: "FrodoKEM-976",
    family: "FrodoKEM",
    primitive: "kem",
    oid: null,
    keyBits: 976,
    parameterSet: "976",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Conservative unstructured Plain-LWE; Category 3)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (ISO/BSI/ANSSI conservative option)",
    cnsa2Notes: "Strong unstructured LWE margin (BSI/ANSSI/ISO); not in CNSA 2.0.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "ISO/IEC 18033-2 conservative Plain-LWE KEM (non-FIPS).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for BSI/ISO deployments; use ML-KEM-1024 for CNSA 2.0",
    standardRef: "ISO/IEC 18033-2; BSI TR-02102-1",
  },
  {
    canonicalId: "FrodoKEM-1344",
    family: "FrodoKEM",
    primitive: "kem",
    oid: null,
    keyBits: 1344,
    parameterSet: "1344",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Conservative unstructured Plain-LWE; Category 5)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (ISO/BSI/ANSSI conservative option)",
    cnsa2Notes: "Category 5 Plain-LWE conservative KEM; not in CNSA 2.0.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "ISO/IEC 18033-2 conservative Plain-LWE KEM (non-FIPS).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for BSI/ISO deployments; use ML-KEM-1024 for CNSA 2.0",
    standardRef: "ISO/IEC 18033-2; BSI TR-02102-1",
  },

  // ---- Post-Quantum Digital Signatures (FIPS 204, FIPS 205, SP 800-208, FN-DSA) ----
  {
    canonicalId: "ML-DSA-44",
    family: "ML-DSA",
    primitive: "signature",
    oid: "2.16.840.1.101.3.4.3.17",
    keyBits: 44,
    parameterSet: "44",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 2,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Module-LWE / Module-SIS; NIST Security Category 2)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (CNSA 2.0 mandates ML-DSA-87 for NSS)",
    cnsa2Notes: "NIST FIPS 204 approved PQC, below CNSA 2.0's Category 5 ML-DSA-87 floor.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 204 and NIST IR 8547 (Category 2).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for NIST commercial use, or upgrade to ML-DSA-87 for CNSA 2.0 / NSS",
    standardRef: "NIST FIPS 204 (Aug 2024); RFC 9881; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ML-DSA-65",
    family: "ML-DSA",
    primitive: "signature",
    oid: "2.16.840.1.101.3.4.3.18",
    keyBits: 65,
    parameterSet: "65",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Module-LWE / Module-SIS; NIST Security Category 3)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "2030 / 2033 (CNSA 2.0 mandates ML-DSA-87 for NSS)",
    cnsa2Notes: "NIST FIPS 204 general-purpose default; CNSA 2.0 requires ML-DSA-87.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 204 and NIST IR 8547 (Category 3).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for NIST commercial use; upgrade to ML-DSA-87 for CNSA 2.0 / NSS",
    standardRef: "NIST FIPS 204 (Aug 2024); RFC 9881; NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "ML-DSA-87",
    family: "ML-DSA",
    primitive: "signature",
    oid: "2.16.840.1.101.3.4.3.19",
    keyBits: 87,
    parameterSet: "87",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Module-LWE / Module-SIS; NIST Security Category 5)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant)",
    cnsa2Notes: "CNSA 2.0 approved general digital signature algorithm (Category 5).",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 204 and NIST IR 8547 (Category 5).",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain ML-DSA-87)",
    standardRef: "NIST FIPS 204 (Aug 2024); RFC 9881; NSA CNSA 2.0",
  },
  {
    canonicalId: "SLH-DSA-128",
    displayName: "SLH-DSA (128s/128f, FIPS 205)",
    family: "SLH-DSA",
    primitive: "signature",
    oid: "2.16.840.1.101.3.4.3.20",
    keyBits: 128,
    parameterSet: "128",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Stateless hash-based signatures; relies solely on hash security, Category 1)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 uses ML-DSA-87 or stateful LMS/XMSS)",
    cnsa2Notes: "NIST FIPS 205 approved stateless hash-based signature; CNSA 2.0 specifies ML-DSA-87 / LMS / XMSS.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 205 and NIST IR 8547 (Category 1).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for conservative NIST use; use ML-DSA-87 or LMS/XMSS for CNSA 2.0",
    standardRef: "NIST FIPS 205 (Aug 2024); NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "SLH-DSA-192",
    displayName: "SLH-DSA (192s/192f, FIPS 205)",
    family: "SLH-DSA",
    primitive: "signature",
    oid: "2.16.840.1.101.3.4.3.22",
    keyBits: 192,
    parameterSet: "192",
    classicalBits: 192,
    quantumBits: 192,
    nistLevel: 3,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Stateless hash-based signatures; Category 3)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 uses ML-DSA-87 or LMS/XMSS)",
    cnsa2Notes: "NIST FIPS 205 approved (Category 3); not on CNSA 2.0 suite list.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 205 and NIST IR 8547 (Category 3).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for NIST conservative signing; use ML-DSA-87 or LMS/XMSS for CNSA 2.0",
    standardRef: "NIST FIPS 205 (Aug 2024); NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "SLH-DSA-256",
    displayName: "SLH-DSA (256s/256f, FIPS 205)",
    family: "SLH-DSA",
    primitive: "signature",
    oid: "2.16.840.1.101.3.4.3.24",
    keyBits: 256,
    parameterSet: "256",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Stateless hash-based signatures; Category 5)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 uses ML-DSA-87 or LMS/XMSS)",
    cnsa2Notes: "Category 5 stateless hash-based signature (FIPS 205); outside CNSA 2.0 suite.",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST FIPS 205 and NIST IR 8547 (Category 5).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain for NIST Category 5 conservative signing; use ML-DSA-87 or LMS/XMSS for CNSA 2.0",
    standardRef: "NIST FIPS 205 (Aug 2024); NIST IR 8547 (Final, Oct 2026)",
  },
  {
    canonicalId: "LMS",
    displayName: "LMS / HSS (SP 800-208)",
    family: "LMS",
    primitive: "signature",
    oid: "1.2.840.113549.1.9.16.3.17",
    keyBits: 256,
    parameterSet: "LMS-SHA256",
    classicalBits: 256,
    quantumBits: 128,
    nistLevel: 5,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Stateful hash-based Merkle signature; strict one-time leaf state management required)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant — preferred 2025, exclusive 2030 for SW/FW signing)",
    cnsa2Notes: "CNSA 2.0 approved for software and firmware signing (ensure HSM-enforced state monotonicity).",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST SP 800-208 and NIST IR 8547 for controlled stateful signing.",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain LMS/HSS with hardware-backed state protection; use ML-DSA-87 for stateless signing)",
    standardRef: "RFC 8554; RFC 8708; NIST SP 800-208; NSA CNSA 2.0",
  },
  {
    canonicalId: "XMSS",
    displayName: "XMSS / XMSS^MT (SP 800-208)",
    family: "XMSS",
    primitive: "signature",
    oid: "1.3.6.1.5.5.7.6.34",
    keyBits: 256,
    parameterSet: "XMSS-SHA2_256",
    classicalBits: 256,
    quantumBits: 128,
    nistLevel: 5,
    quantumCategory: "PQC_STANDARD",
    quantumThreat: "Quantum-resistant (Stateful hash-based Merkle signature; strict leaf-index state required)",
    cnsa2Status: "COMPLIANT",
    cnsa2Deadline: "N/A (CNSA 2.0 Compliant — preferred 2025, exclusive 2030 for SW/FW signing)",
    cnsa2Notes: "CNSA 2.0 approved for software and firmware signing (enforce non-reusable OTS index in HSM).",
    nist8547Status: "APPROVED_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Approved under NIST SP 800-208 and NIST IR 8547 for controlled stateful signing.",
    baseRisk: "SAFE",
    recommendedReplacement: "None (retain XMSS/XMSS^MT with HSM state enforcement; use ML-DSA-87 for stateless signing)",
    standardRef: "RFC 8391; NIST SP 800-208; NSA CNSA 2.0",
  },
  {
    canonicalId: "FN-DSA-512",
    displayName: "FN-DSA-512 (Falcon-512)",
    family: "FN-DSA",
    primitive: "signature",
    oid: null,
    keyBits: 512,
    parameterSet: "512",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (NTRU lattice signature; compact signatures, Category 1)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 mandates ML-DSA-87)",
    cnsa2Notes: "Draft FIPS 206 compact lattice signature; not on CNSA 2.0 suite.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Selected by NIST for FIPS 206 standardization (Category 1).",
    baseRisk: "LOW",
    recommendedReplacement: "Use ML-DSA-65/87 until final FIPS 206 is published",
    standardRef: "NIST Draft FIPS 206 (FN-DSA / Falcon)",
  },
  {
    canonicalId: "FN-DSA-1024",
    displayName: "FN-DSA-1024 (Falcon-1024)",
    family: "FN-DSA",
    primitive: "signature",
    oid: null,
    keyBits: 1024,
    parameterSet: "1024",
    classicalBits: 256,
    quantumBits: 256,
    nistLevel: 5,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (NTRU lattice signature; Category 5)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (CNSA 2.0 mandates ML-DSA-87)",
    cnsa2Notes: "Draft FIPS 206 Category 5 compact signature; not on CNSA 2.0 suite.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Selected by NIST for FIPS 206 standardization (Category 5).",
    baseRisk: "LOW",
    recommendedReplacement: "Use ML-DSA-87 for immediate FIPS/CNSA 2.0 compliance",
    standardRef: "NIST Draft FIPS 206 (FN-DSA / Falcon)",
  },
  {
    canonicalId: "Classic-McEliece",
    displayName: "Classic McEliece (Code-Based KEM)",
    family: "Classic-McEliece",
    primitive: "kem",
    oid: null,
    keyBits: 348864,
    parameterSet: "mceliece348864",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Binary Goppa code-based KEM; decades of cryptanalysis, non-lattice diversity)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (ISO/IEC 18033-2 / BSI conservative non-lattice KEM)",
    cnsa2Notes: "Conservative code-based KEM standardized in ISO/IEC 18033-2 and recommended by BSI/ANSSI; outside CNSA 2.0.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "ISO/IEC 18033-2 conservative code-based KEM (non-FIPS; strong mathematical-family diversity hedge).",
    baseRisk: "LOW",
    recommendedReplacement: "Retain as non-lattice backup or pair with ML-KEM-768/1024 for FIPS/CNSA 2.0 compliance",
    standardRef: "ISO/IEC 18033-2; BSI TR-02102-1",
  },
  {
    canonicalId: "BIKE",
    displayName: "BIKE (QC-MDPC Code-Based KEM)",
    family: "BIKE",
    primitive: "kem",
    oid: null,
    keyBits: 128,
    parameterSet: "BIKE-L1",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Quasi-cyclic MDPC code-based KEM; non-lattice diversity)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (NIST Round 4 candidate; HQC selected as primary code-based backup)",
    cnsa2Notes: "Non-lattice code-based KEM; NIST selected HQC (Mar 2025) over BIKE for FIPS backup standardization.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Non-FIPS code-based KEM; prefer FIPS 203 ML-KEM or NIST-selected HQC for new deployments.",
    baseRisk: "LOW",
    recommendedReplacement: "ML-KEM-768/1024 (FIPS 203) or HQC-128/192/256 (NIST-selected code-based backup)",
    standardRef: "NIST PQC Round 4 Candidate (BIKE)",
  },
  {
    canonicalId: "MAYO-1",
    displayName: "MAYO (Multivariate Oil-and-Vinegar Signature)",
    family: "MAYO",
    primitive: "signature",
    oid: null,
    keyBits: 128,
    parameterSet: "MAYO-1",
    classicalBits: 128,
    quantumBits: 128,
    nistLevel: 1,
    quantumCategory: "PQC_BACKUP",
    quantumThreat: "Quantum-resistant (Multivariate quadratic MQ/UOV signature; non-lattice signature diversity)",
    cnsa2Status: "PQC_BELOW_CNSA2_FLOOR",
    cnsa2Deadline: "Not in CNSA 2.0 (NIST Additional Signatures Round 2 candidate)",
    cnsa2Notes: "Compact multivariate signature providing non-lattice diversity; still in NIST standardization evaluation.",
    nist8547Status: "BACKUP_OR_NON_FIPS_PQC",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "NIST Additional PQC Signatures Round 2 candidate (non-FIPS; monitor standardization progress).",
    baseRisk: "LOW",
    recommendedReplacement: "Use ML-DSA-65/87 (FIPS 204) or SLH-DSA (FIPS 205) for production FIPS compliance",
    standardRef: "NIST Additional PQC Digital Signatures Round 2 (MAYO)",
  },
];

export const PQC_ALGORITHM_CATALOG = Object.freeze(
  Object.fromEntries(RAW_CATALOG.map((item) => [item.canonicalId, makeEntry(item)]))
);

// ============================================================
// OID -> Algorithm Mapping (PKI / PQC / GM / Hash / Symmetric)
// ============================================================

export const PQC_OID_MAP = Object.freeze({
  // RSA keys & signatures
  "1.2.840.113549.1.1.1": { family: "RSA", role: "key" },
  "1.2.840.113549.1.1.2": { family: "RSA", role: "signature", hash: "MD2", brokenHash: "MD5" },
  "1.2.840.113549.1.1.4": { family: "RSA", role: "signature", hash: "MD5" },
  "1.2.840.113549.1.1.5": { family: "RSA", role: "signature", hash: "SHA-1" },
  "1.2.840.113549.1.1.7": { family: "RSA", role: "pke", label: "RSAES-OAEP" },
  "1.2.840.113549.1.1.10": { family: "RSA", role: "signature", label: "RSASSA-PSS" },
  "1.2.840.113549.1.1.11": { family: "RSA", role: "signature", hash: "SHA-256" },
  "1.2.840.113549.1.1.12": { family: "RSA", role: "signature", hash: "SHA-384" },
  "1.2.840.113549.1.1.13": { family: "RSA", role: "signature", hash: "SHA-512" },
  "1.2.840.113549.1.1.14": { family: "RSA", role: "signature", hash: "SHA-224" },
  // DSA & DH
  "1.2.840.10040.4.1": { family: "DSA", role: "key" },
  "1.2.840.10040.4.3": { family: "DSA", role: "signature", hash: "SHA-1" },
  "2.16.840.1.101.3.4.3.1": { family: "DSA", role: "signature", hash: "SHA-224" },
  "2.16.840.1.101.3.4.3.2": { family: "DSA", role: "signature", hash: "SHA-256" },
  "1.2.840.113549.1.3.1": { family: "DH", role: "key-agree" },
  "1.2.840.10046.2.1": { family: "DH", role: "key-agree" },
  // ECC keys, curves & signatures
  "1.2.840.10045.2.1": { family: "ECC", role: "key" },
  "1.2.840.10045.3.1.1": { canonicalId: "ECDSA-P192", curve: "secp192r1" },
  "1.3.132.0.33": { canonicalId: "ECDSA-P224", curve: "secp224r1" },
  "1.2.840.10045.3.1.7": { canonicalId: "ECDSA-P256", curve: "secp256r1" },
  "1.3.132.0.34": { canonicalId: "ECDSA-P384", curve: "secp384r1" },
  "1.3.132.0.35": { canonicalId: "ECDSA-P521", curve: "secp521r1" },
  "1.3.132.0.10": { canonicalId: "ECDSA-secp256k1", curve: "secp256k1" },
  "1.3.36.3.3.2.8.1.1.7": { canonicalId: "BrainpoolP256r1", curve: "brainpoolP256r1" },
  "1.3.36.3.3.2.8.1.1.11": { canonicalId: "BrainpoolP384r1", curve: "brainpoolP384r1" },
  "1.2.840.10045.4.1": { family: "ECDSA", role: "signature", hash: "SHA-1" },
  "1.2.840.10045.4.3.1": { family: "ECDSA", role: "signature", hash: "SHA-224" },
  "1.2.840.10045.4.3.2": { family: "ECDSA", role: "signature", hash: "SHA-256" },
  "1.2.840.10045.4.3.3": { family: "ECDSA", role: "signature", hash: "SHA-384" },
  "1.2.840.10045.4.3.4": { family: "ECDSA", role: "signature", hash: "SHA-512" },
  // EdDSA / XDH (RFC 8410)
  "1.3.101.110": { canonicalId: "X25519" },
  "1.3.101.111": { canonicalId: "X448" },
  "1.3.101.112": { canonicalId: "Ed25519" },
  "1.3.101.113": { canonicalId: "Ed448" },
  // Chinese Commercial Cryptography (OSCCA / GM)
  "1.2.156.10197.1.301": { canonicalId: "SM2" },
  "1.2.156.10197.1.301.1": { canonicalId: "SM2" },
  "1.2.156.10197.1.301.2": { canonicalId: "SM2" },
  "1.2.156.10197.1.301.3": { canonicalId: "SM2" },
  "1.2.156.10197.1.501": { canonicalId: "SM2", role: "signature", hash: "SM3" },
  "1.2.156.10197.1.502": { canonicalId: "SM2", role: "signature", hash: "SHA-1" },
  "1.2.156.10197.1.503": { canonicalId: "SM2", role: "signature", hash: "SHA-256" },
  "1.2.156.10197.1.504": { family: "RSA", role: "signature", hash: "SM3" },
  "1.2.156.10197.1.302": { canonicalId: "SM9" },
  "1.2.156.10197.1.505": { canonicalId: "SM9", role: "signature", hash: "SM3" },
  "1.2.156.10197.1.104": { canonicalId: "SM4-128" },
  "1.2.156.10197.1.104.1": { canonicalId: "SM4-128" },
  "1.2.156.10197.1.104.2": { canonicalId: "SM4-128" },
  "1.2.156.10197.1.104.7": { canonicalId: "SM4-128" },
  "1.2.156.10197.1.104.8": { canonicalId: "SM4-128" },
  "1.2.156.10197.1.104.9": { canonicalId: "SM4-128" },
  "1.2.156.10197.1.401": { canonicalId: "SM3" },
  // NIST FIPS 203 ML-KEM
  "2.16.840.1.101.3.4.4.1": { canonicalId: "ML-KEM-512" },
  "2.16.840.1.101.3.4.4.2": { canonicalId: "ML-KEM-768" },
  "2.16.840.1.101.3.4.4.3": { canonicalId: "ML-KEM-1024" },
  // NIST FIPS 204 ML-DSA (+ HashML-DSA)
  "2.16.840.1.101.3.4.3.17": { canonicalId: "ML-DSA-44" },
  "2.16.840.1.101.3.4.3.18": { canonicalId: "ML-DSA-65" },
  "2.16.840.1.101.3.4.3.19": { canonicalId: "ML-DSA-87" },
  "2.16.840.1.101.3.4.3.32": { canonicalId: "ML-DSA-44" },
  "2.16.840.1.101.3.4.3.33": { canonicalId: "ML-DSA-65" },
  "2.16.840.1.101.3.4.3.34": { canonicalId: "ML-DSA-87" },
  // NIST FIPS 205 SLH-DSA (12 parameter sets)
  "2.16.840.1.101.3.4.3.20": { canonicalId: "SLH-DSA-128" },
  "2.16.840.1.101.3.4.3.21": { canonicalId: "SLH-DSA-128" },
  "2.16.840.1.101.3.4.3.22": { canonicalId: "SLH-DSA-192" },
  "2.16.840.1.101.3.4.3.23": { canonicalId: "SLH-DSA-192" },
  "2.16.840.1.101.3.4.3.24": { canonicalId: "SLH-DSA-256" },
  "2.16.840.1.101.3.4.3.25": { canonicalId: "SLH-DSA-256" },
  "2.16.840.1.101.3.4.3.26": { canonicalId: "SLH-DSA-128" },
  "2.16.840.1.101.3.4.3.27": { canonicalId: "SLH-DSA-128" },
  "2.16.840.1.101.3.4.3.28": { canonicalId: "SLH-DSA-192" },
  "2.16.840.1.101.3.4.3.29": { canonicalId: "SLH-DSA-192" },
  "2.16.840.1.101.3.4.3.30": { canonicalId: "SLH-DSA-256" },
  "2.16.840.1.101.3.4.3.31": { canonicalId: "SLH-DSA-256" },
  // Stateful Hash-Based Signatures (SP 800-208 / RFC 8708 / RFC 9802)
  "1.2.840.113549.1.9.16.3.17": { canonicalId: "LMS" },
  "1.3.6.1.5.5.7.6.34": { canonicalId: "XMSS" },
  "1.3.6.1.5.5.7.6.35": { canonicalId: "XMSS" },
  // Symmetric & Hashes
  "1.3.14.3.2.7": { canonicalId: "DES" },
  "1.2.840.113549.3.7": { canonicalId: "3DES" },
  "1.2.840.113549.3.4": { canonicalId: "RC4" },
  "2.16.840.1.101.3.4.1.1": { canonicalId: "AES-128" },
  "2.16.840.1.101.3.4.1.2": { canonicalId: "AES-128" },
  "2.16.840.1.101.3.4.1.6": { canonicalId: "AES-128" },
  "2.16.840.1.101.3.4.1.7": { canonicalId: "AES-128" },
  "2.16.840.1.101.3.4.1.21": { canonicalId: "AES-192" },
  "2.16.840.1.101.3.4.1.22": { canonicalId: "AES-192" },
  "2.16.840.1.101.3.4.1.26": { canonicalId: "AES-192" },
  "2.16.840.1.101.3.4.1.27": { canonicalId: "AES-192" },
  "2.16.840.1.101.3.4.1.41": { canonicalId: "AES-256" },
  "2.16.840.1.101.3.4.1.42": { canonicalId: "AES-256" },
  "2.16.840.1.101.3.4.1.46": { canonicalId: "AES-256" },
  "2.16.840.1.101.3.4.1.47": { canonicalId: "AES-256" },
  "1.2.840.113549.2.5": { canonicalId: "MD5" },
  "1.3.14.3.2.26": { canonicalId: "SHA-1" },
  "2.16.840.1.101.3.4.2.1": { canonicalId: "SHA-256" },
  "2.16.840.1.101.3.4.2.2": { canonicalId: "SHA-384" },
  "2.16.840.1.101.3.4.2.3": { canonicalId: "SHA-512" },
  "2.16.840.1.101.3.4.2.4": { canonicalId: "SHA-224" },
  "2.16.840.1.101.3.4.2.8": { canonicalId: "SHA3-256" },
  "2.16.840.1.101.3.4.2.9": { canonicalId: "SHA3-384" },
  "2.16.840.1.101.3.4.2.10": { canonicalId: "SHA3-512" },
  "2.16.840.1.101.3.4.2.11": { canonicalId: "SHAKE128" },
  "2.16.840.1.101.3.4.2.12": { canonicalId: "SHAKE256" },
});

// ============================================================
// Dynamic Algorithm Resolver (Names, OIDs, Key Sizes, Suites)
// ============================================================

function estimateRsaClassicalBits(bits) {
  if (bits < 768) return 56;
  if (bits < 1536) return 80;
  if (bits < 2560) return 112;
  if (bits < 3840) return 128;
  if (bits < 7680) return 152;
  if (bits < 15360) return 192;
  return 256;
}

function makeDynamicPublicKeyEntry(family, bits) {
  const b = Math.round(bits);
  const exactId = `${family}-${b}`;
  if (PQC_ALGORITHM_CATALOG[exactId]) return PQC_ALGORITHM_CATALOG[exactId];
  const classicalBits = estimateRsaClassicalBits(b);
  const brokenNow = b < 2048 || family === "DSA";
  return makeEntry({
    canonicalId: exactId,
    family,
    primitive: family === "DH" ? "key-agree" : family === "DSA" ? "signature" : "pke",
    oid: family === "RSA" ? "1.2.840.113549.1.1.1" : family === "DH" ? "1.2.840.113549.1.3.1" : "1.2.840.10040.4.1",
    keyBits: b,
    parameterSet: String(b),
    classicalBits,
    quantumBits: 0,
    nistLevel: 0,
    quantumCategory: b < 2048 ? "CLASSICALLY_BROKEN" : "SHOR_VULNERABLE",
    quantumThreat: b < 2048
      ? `Insufficient classical modulus (${b}-bit) + Shor polynomial-time break`
      : `Shor's algorithm (polynomial-time break for ${family}-${b})`,
    cnsa2Status: brokenNow ? "DISALLOWED_NOW" : "NON_COMPLIANT_PHASEOUT",
    cnsa2Deadline: brokenNow ? "Immediate (already disallowed)" : "2025 (prefer PQC) / 2030 (exclusive) / 2033 (all NSS)",
    cnsa2Notes: brokenNow
      ? `${exactId} is below CNSA minimum or disallowed.`
      : `${exactId} is Shor-vulnerable; replace with CNSA 2.0 PQC.`,
    nist8547Status: b < 2048 ? "DISALLOWED_NOW" : "DEPRECATE_2030_DISALLOW_2035",
    nist8547DeprecateYear: b < 2048 ? 2013 : 2030,
    nist8547DisallowYear: b < 2048 ? 2013 : 2035,
    nist8547Notes: b < 2048
      ? `Disallowed under NIST SP 800-131A and NIST IR 8547 (<2048-bit).`
      : `NIST IR 8547 Final (Oct 2026): all Shor-vulnerable ${family} disallowed after 2035.`,
    baseRisk: b <= 2048 ? "CRITICAL" : "HIGH",
    recommendedReplacement: family === "DH"
      ? "X25519MLKEM768 -> ML-KEM-768 / ML-KEM-1024 (FIPS 203)"
      : "ML-DSA-65 / ML-DSA-87 (signatures) or ML-KEM-768 / ML-KEM-1024 (KEM)",
    standardRef: "NIST IR 8547 (Final, Oct 2026); NSA CNSA 2.0",
  });
}

function makeUnknownEntry(rawName, oid = null) {
  return makeEntry({
    canonicalId: rawName || oid || "UNKNOWN",
    displayName: rawName || oid || "Unknown Algorithm",
    family: "Unknown",
    primitive: "other",
    oid,
    keyBits: null,
    parameterSet: null,
    classicalBits: null,
    quantumBits: null,
    nistLevel: null,
    quantumCategory: "UNKNOWN",
    quantumThreat: "Unrecognized algorithm or parameter set; manual cryptographic review required",
    cnsa2Status: "MANUAL_REVIEW",
    cnsa2Deadline: "Manual review required",
    cnsa2Notes: "Algorithm not found in built-in CNSA 2.0 / NIST IR 8547 catalog.",
    nist8547Status: "MANUAL_REVIEW",
    nist8547DeprecateYear: null,
    nist8547DisallowYear: null,
    nist8547Notes: "Verify algorithm OID, parameter size, and standard status manually.",
    baseRisk: "UNKNOWN",
    recommendedReplacement: "Identify underlying primitive; map to ML-KEM-768/1024, ML-DSA-65/87, AES-256, or SHA-384/512",
    standardRef: "Manual verification required",
  });
}

/**
 * Resolve an arbitrary algorithm token, OID, or key-size hint into one or more catalog entries.
 * Returns an array of `{ entry, notes[] }` (multiple entries when parsing compound TLS cipher suites
 * or signature+hash OIDs like `sha256WithRSAEncryption`).
 */
export function resolveAlgorithmDescriptor(rawToken, hints = {}) {
  const token = String(rawToken || "").trim();
  const oid = hints.oid ? String(hints.oid).trim() : null;
  const keyBitsHint = Number.isFinite(Number(hints.keyBits)) && Number(hints.keyBits) > 0
    ? Math.round(Number(hints.keyBits))
    : null;
  const primitiveHint = String(hints.primitive || "").toLowerCase();
  const curveHint = String(hints.curve || "").trim();

  // 1. Direct OID lookup
  const oidCandidate = oid || (/^\d+(?:\.\d+){2,}$/.test(token) ? token : null);
  if (oidCandidate && PQC_OID_MAP[oidCandidate]) {
    const m = PQC_OID_MAP[oidCandidate];
    if (m.canonicalId && PQC_ALGORITHM_CATALOG[m.canonicalId]) {
      let id = m.canonicalId;
      if (primitiveHint === "key-agree" && id.startsWith("ECDSA-P")) {
        id = id.replace("ECDSA-", "ECDH-");
      }
      const out = [{ entry: PQC_ALGORITHM_CATALOG[id], notes: [] }];
      if (m.hash && PQC_ALGORITHM_CATALOG[m.hash] && hints.includeHashComponent) {
        out.push({ entry: PQC_ALGORITHM_CATALOG[m.hash], notes: [`Hash component of ${token || oidCandidate}`] });
      }
      return out;
    }
    if (m.family === "RSA" || m.family === "DSA" || m.family === "DH") {
      const bits = keyBitsHint || (m.family === "RSA" ? 2048 : m.family === "DH" ? 2048 : 2048);
      const notes = keyBitsHint ? [] : [`Key size not specified in ${token || oidCandidate}; evaluated at ${bits}-bit baseline`];
      const out = [{ entry: makeDynamicPublicKeyEntry(m.family, bits), notes }];
      if (m.hash && PQC_ALGORITHM_CATALOG[m.hash] && hints.includeHashComponent) {
        out.push({ entry: PQC_ALGORITHM_CATALOG[m.hash], notes: [`Digest component of ${token || oidCandidate}`] });
      }
      return out;
    }
    if (m.family === "ECDSA" || m.family === "ECC") {
      const curveResolved = curveHint ? resolveAlgorithmDescriptor(curveHint, { primitive: primitiveHint }) : null;
      if (curveResolved && curveResolved[0]?.entry?.family !== "Unknown") {
        const out = [...curveResolved];
        if (m.hash && PQC_ALGORITHM_CATALOG[m.hash] && hints.includeHashComponent) {
          out.push({ entry: PQC_ALGORITHM_CATALOG[m.hash], notes: [`Digest component of ${token || oidCandidate}`] });
        }
        return out;
      }
      const inferredId = m.hash === "SHA-384" ? "ECDSA-P384" : m.hash === "SHA-512" ? "ECDSA-P521" : "ECDSA-P256";
      const out = [{
        entry: PQC_ALGORITHM_CATALOG[inferredId],
        notes: [`Curve not explicit in OID ${oidCandidate}; mapped by digest strength to ${inferredId}`],
      }];
      if (m.hash && PQC_ALGORITHM_CATALOG[m.hash] && hints.includeHashComponent) {
        out.push({ entry: PQC_ALGORITHM_CATALOG[m.hash], notes: [`Digest component of ${token || oidCandidate}`] });
      }
      return out;
    }
  }

  // 2. TLS Cipher Suite expansion (e.g. TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256 or TLS_AES_256_GCM_SHA384)
  if (/^TLS_[A-Z0-9_]+$/i.test(token)) {
    const up = token.toUpperCase();
    const parts = [];
    if (up.includes("X25519MLKEM768")) parts.push({ entry: PQC_ALGORITHM_CATALOG["X25519MLKEM768"], notes: [`From suite ${token}`] });
    else if (up.includes("ECDHE")) parts.push({ entry: PQC_ALGORITHM_CATALOG["ECDH-P256"], notes: [`Ephemeral ECDHE key exchange in ${token}`] });
    else if (up.includes("DHE")) parts.push({ entry: PQC_ALGORITHM_CATALOG["DH-2048"], notes: [`Ephemeral FFDHE key exchange in ${token}`] });
    if (up.includes("_RSA_") || up.startsWith("TLS_RSA_")) parts.push({ entry: PQC_ALGORITHM_CATALOG["RSA-2048"], notes: [`RSA auth/key-transport in ${token}`] });
    if (up.includes("_ECDSA_")) parts.push({ entry: PQC_ALGORITHM_CATALOG["ECDSA-P256"], notes: [`ECDSA auth in ${token}`] });
    if (up.includes("AES_256")) parts.push({ entry: PQC_ALGORITHM_CATALOG["AES-256"], notes: [`Cipher in ${token}`] });
    else if (up.includes("AES_192")) parts.push({ entry: PQC_ALGORITHM_CATALOG["AES-192"], notes: [`Cipher in ${token}`] });
    else if (up.includes("AES_128")) parts.push({ entry: PQC_ALGORITHM_CATALOG["AES-128"], notes: [`Cipher in ${token}`] });
    else if (up.includes("CHACHA20")) parts.push({ entry: PQC_ALGORITHM_CATALOG["ChaCha20-Poly1305"], notes: [`Cipher in ${token}`] });
    else if (up.includes("SM4")) parts.push({ entry: PQC_ALGORITHM_CATALOG["SM4-128"], notes: [`Cipher in ${token}`] });
    else if (up.includes("3DES")) parts.push({ entry: PQC_ALGORITHM_CATALOG["3DES"], notes: [`Cipher in ${token}`] });
    else if (up.includes("RC4")) parts.push({ entry: PQC_ALGORITHM_CATALOG["RC4"], notes: [`Cipher in ${token}`] });
    if (up.endsWith("_SHA512")) parts.push({ entry: PQC_ALGORITHM_CATALOG["SHA-512"], notes: [`PRF/MAC hash in ${token}`] });
    else if (up.endsWith("_SHA384")) parts.push({ entry: PQC_ALGORITHM_CATALOG["SHA-384"], notes: [`PRF/MAC hash in ${token}`] });
    else if (up.endsWith("_SHA256")) parts.push({ entry: PQC_ALGORITHM_CATALOG["SHA-256"], notes: [`PRF/MAC hash in ${token}`] });
    else if (up.endsWith("_SM3")) parts.push({ entry: PQC_ALGORITHM_CATALOG["SM3"], notes: [`PRF/MAC hash in ${token}`] });
    else if (up.endsWith("_SHA")) parts.push({ entry: PQC_ALGORITHM_CATALOG["SHA-1"], notes: [`MAC hash in ${token}`] });
    if (parts.length) return parts;
  }

  // 3. Normalize textual algorithm names (including CycloneDX parameterSetIdentifier / curve)
  const combined = [token, hints.parameterSet || "", curveHint].filter(Boolean).join(" ").trim();
  const norm = combined.toLowerCase().replace(/[\s_]+/g, "-").replace(/--+/g, "-");
  const compact = norm.replace(/[^a-z0-9]/g, "");

  // Hybrid KEMs
  if (compact.includes("x25519mlkem768")) return [{ entry: PQC_ALGORITHM_CATALOG["X25519MLKEM768"], notes: [] }];
  if (compact.includes("x25519kyber768")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["X25519MLKEM768"], notes: ["Legacy Kyber768 draft identifier; upgrade wire format to RFC 10024 X25519MLKEM768"] }];
  }
  if (compact.includes("secp256r1mlkem768") || compact.includes("p256mlkem768")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["SecP256r1MLKEM768"], notes: [] }];
  }
  if (compact.includes("secp384r1mlkem1024") || compact.includes("p384mlkem1024")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["SecP384r1MLKEM1024"], notes: [] }];
  }
  if (compact === "xwing" || compact.includes("xwingkem")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["X-Wing"], notes: [] }];
  }

  // ML-KEM / Kyber
  if (compact.includes("mlkem") || compact.includes("kyber")) {
    const isDraft = compact.includes("kyber");
    const draftNote = isDraft ? ["Legacy draft name 'Kyber'; ensure final FIPS 203 ML-KEM encoding"] : [];
    if (compact.includes("1024")) return [{ entry: PQC_ALGORITHM_CATALOG["ML-KEM-1024"], notes: draftNote }];
    if (compact.includes("768")) return [{ entry: PQC_ALGORITHM_CATALOG["ML-KEM-768"], notes: draftNote }];
    if (compact.includes("512")) return [{ entry: PQC_ALGORITHM_CATALOG["ML-KEM-512"], notes: draftNote }];
    return [{ entry: PQC_ALGORITHM_CATALOG["ML-KEM-768"], notes: [...draftNote, "Parameter set omitted; evaluated at ML-KEM-768 default"] }];
  }

  // ML-DSA / Dilithium
  if (compact.includes("mldsa") || compact.includes("dilithium")) {
    const isDraft = compact.includes("dilithium");
    const draftNote = isDraft ? ["Legacy draft name 'Dilithium'; ensure final FIPS 204 ML-DSA encoding"] : [];
    if (compact.includes("87") || compact.includes("dilithium5")) return [{ entry: PQC_ALGORITHM_CATALOG["ML-DSA-87"], notes: draftNote }];
    if (compact.includes("65") || compact.includes("dilithium3")) return [{ entry: PQC_ALGORITHM_CATALOG["ML-DSA-65"], notes: draftNote }];
    if (compact.includes("44") || compact.includes("dilithium2")) return [{ entry: PQC_ALGORITHM_CATALOG["ML-DSA-44"], notes: draftNote }];
    return [{ entry: PQC_ALGORITHM_CATALOG["ML-DSA-65"], notes: [...draftNote, "Parameter set omitted; evaluated at ML-DSA-65 default"] }];
  }

  // SLH-DSA / SPHINCS+
  if (compact.includes("slhdsa") || compact.includes("sphincs")) {
    const isDraft = compact.includes("sphincs");
    const draftNote = isDraft ? ["Legacy name 'SPHINCS+'; ensure final FIPS 205 SLH-DSA encoding"] : [];
    if (compact.includes("256")) return [{ entry: PQC_ALGORITHM_CATALOG["SLH-DSA-256"], notes: draftNote }];
    if (compact.includes("192")) return [{ entry: PQC_ALGORITHM_CATALOG["SLH-DSA-192"], notes: draftNote }];
    return [{ entry: PQC_ALGORITHM_CATALOG["SLH-DSA-128"], notes: draftNote }];
  }

  // FN-DSA / Falcon
  if (compact.includes("fndsa") || compact.includes("falcon")) {
    if (compact.includes("1024")) return [{ entry: PQC_ALGORITHM_CATALOG["FN-DSA-1024"], notes: [] }];
    return [{ entry: PQC_ALGORITHM_CATALOG["FN-DSA-512"], notes: [] }];
  }

  // LMS / HSS & XMSS
  if (compact.startsWith("lms") || compact.includes("hsslms") || compact === "hss") {
    return [{ entry: PQC_ALGORITHM_CATALOG["LMS"], notes: [] }];
  }
  if (compact.includes("xmss")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["XMSS"], notes: [] }];
  }

  // HQC
  if (compact.includes("hqc")) {
    if (compact.includes("256")) return [{ entry: PQC_ALGORITHM_CATALOG["HQC-256"], notes: [] }];
    if (compact.includes("192")) return [{ entry: PQC_ALGORITHM_CATALOG["HQC-192"], notes: [] }];
    return [{ entry: PQC_ALGORITHM_CATALOG["HQC-128"], notes: [] }];
  }

  // FrodoKEM
  if (compact.includes("frodo")) {
    if (compact.includes("1344")) return [{ entry: PQC_ALGORITHM_CATALOG["FrodoKEM-1344"], notes: [] }];
    if (compact.includes("976")) return [{ entry: PQC_ALGORITHM_CATALOG["FrodoKEM-976"], notes: [] }];
    return [{ entry: PQC_ALGORITHM_CATALOG["FrodoKEM-640"], notes: [] }];
  }

  // Classic McEliece, BIKE, MAYO (additional non-lattice PQC diversity families)
  if (compact.includes("mceliece") || compact.includes("classicmceliece")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["Classic-McEliece"], notes: [] }];
  }
  if (/^bike(?:l?[135])?$/.test(compact) || compact.includes("bikekem")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["BIKE"], notes: [] }];
  }
  if (/^mayo[1235]?$/.test(compact) || compact.includes("mayosig")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["MAYO-1"], notes: [] }];
  }

  // EdDSA / XDH
  if (compact.includes("ed25519")) return [{ entry: PQC_ALGORITHM_CATALOG["Ed25519"], notes: [] }];
  if (compact.includes("ed448")) return [{ entry: PQC_ALGORITHM_CATALOG["Ed448"], notes: [] }];
  if (compact.includes("x25519") || compact.includes("curve25519")) return [{ entry: PQC_ALGORITHM_CATALOG["X25519"], notes: [] }];
  if (compact.includes("x448") || compact.includes("curve448")) return [{ entry: PQC_ALGORITHM_CATALOG["X448"], notes: [] }];

  // Chinese GM algorithms
  if (compact.includes("sm2")) {
    const out = [{ entry: PQC_ALGORITHM_CATALOG["SM2"], notes: [] }];
    if (compact.includes("sm3") && hints.includeHashComponent) {
      out.push({ entry: PQC_ALGORITHM_CATALOG["SM3"], notes: ["Digest component of SM2-with-SM3"] });
    }
    return out;
  }
  if (compact.includes("sm9")) return [{ entry: PQC_ALGORITHM_CATALOG["SM9"], notes: [] }];
  if (compact.includes("sm4")) return [{ entry: PQC_ALGORITHM_CATALOG["SM4-128"], notes: [] }];
  if (compact.includes("sm3")) return [{ entry: PQC_ALGORITHM_CATALOG["SM3"], notes: [] }];

  // ECC / ECDSA / ECDH curves
  const isKeyAgree = compact.includes("ecdh") || primitiveHint === "key-agree";
  if (compact.includes("secp256k1")) return [{ entry: PQC_ALGORITHM_CATALOG["ECDSA-secp256k1"], notes: [] }];
  if (compact.includes("brainpoolp384") || compact.includes("brainpool384")) return [{ entry: PQC_ALGORITHM_CATALOG["BrainpoolP384r1"], notes: [] }];
  if (compact.includes("brainpoolp256") || compact.includes("brainpool256")) return [{ entry: PQC_ALGORITHM_CATALOG["BrainpoolP256r1"], notes: [] }];
  if (compact.includes("p521") || compact.includes("secp521") || compact.includes("nistp521")) {
    return [{ entry: PQC_ALGORITHM_CATALOG[isKeyAgree ? "ECDH-P521" : "ECDSA-P521"], notes: [] }];
  }
  if (compact.includes("p384") || compact.includes("secp384") || compact.includes("nistp384")) {
    return [{ entry: PQC_ALGORITHM_CATALOG[isKeyAgree ? "ECDH-P384" : "ECDSA-P384"], notes: [] }];
  }
  if (compact.includes("p256") || compact.includes("secp256r1") || compact.includes("prime256v1") || compact.includes("nistp256")) {
    return [{ entry: PQC_ALGORITHM_CATALOG[isKeyAgree ? "ECDH-P256" : "ECDSA-P256"], notes: [] }];
  }
  if (compact.includes("p224") || compact.includes("secp224")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["ECDSA-P224"], notes: [] }];
  }
  if (compact.includes("p192") || compact.includes("secp192") || compact.includes("prime192")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["ECDSA-P192"], notes: [] }];
  }
  if (compact.includes("ecdsa")) {
    const out = [{
      entry: PQC_ALGORITHM_CATALOG[compact.includes("384") ? "ECDSA-P384" : compact.includes("512") ? "ECDSA-P521" : "ECDSA-P256"],
      notes: ["ECDSA curve inferred from descriptor"],
    }];
    if (compact.includes("sha1")) out.push({ entry: PQC_ALGORITHM_CATALOG["SHA-1"], notes: ["Digest component"] });
    return out;
  }
  if (compact.includes("ecdh")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["ECDH-P256"], notes: ["Curve omitted; evaluated at P-256 baseline"] }];
  }

  // RSA (including sha256WithRSAEncryption, RSA-PSS, RSA-OAEP, RSA-2048, etc.)
  if (compact.includes("rsa")) {
    const bitMatch = norm.match(/\b(512|768|1024|1536|2048|3072|4096|6144|7680|8192|15360)\b/)
      || compact.match(/rsa(\d{3,5})/);
    const bits = bitMatch ? Number(bitMatch[1]) : (keyBitsHint || 2048);
    const notes = (bitMatch || keyBitsHint) ? [] : ["RSA key size omitted; evaluated at RSA-2048 baseline"];
    const out = [{ entry: makeDynamicPublicKeyEntry("RSA", bits), notes }];
    if (compact.includes("md5")) out.push({ entry: PQC_ALGORITHM_CATALOG["MD5"], notes: ["Digest component"] });
    else if (compact.includes("sha1")) out.push({ entry: PQC_ALGORITHM_CATALOG["SHA-1"], notes: ["Digest component"] });
    return out;
  }

  // DSA & DH (must come after ECDSA / ML-DSA / SLH-DSA / FN-DSA / ECDH)
  if (/\bdsa\b/.test(norm) || /^dsa\d/.test(compact) || compact.startsWith("dsawith")) {
    const bitMatch = norm.match(/\b(1024|2048|3072|4096)\b/) || compact.match(/dsa(\d{4})/);
    const bits = bitMatch ? Number(bitMatch[1]) : (keyBitsHint || 2048);
    return [{ entry: makeDynamicPublicKeyEntry("DSA", bits), notes: bitMatch || keyBitsHint ? [] : ["DSA size omitted; evaluated at DSA-2048 baseline"] }];
  }
  if (/\b(ff)?dhe?\b/.test(norm) || /^(ff)?dhe?\d/.test(compact) || compact.includes("diffiehellman")) {
    const bitMatch = norm.match(/\b(1024|2048|3072|4096|6144|8192)\b/) || compact.match(/dhe?(\d{4})/);
    const bits = bitMatch ? Number(bitMatch[1]) : (keyBitsHint || 2048);
    return [{ entry: makeDynamicPublicKeyEntry("DH", bits), notes: bitMatch || keyBitsHint ? [] : ["DH group size omitted; evaluated at DH-2048 baseline"] }];
  }

  // Symmetric ciphers
  if (compact.includes("aes")) {
    if (compact.includes("256") || keyBitsHint === 256) return [{ entry: PQC_ALGORITHM_CATALOG["AES-256"], notes: [] }];
    if (compact.includes("192") || keyBitsHint === 192) return [{ entry: PQC_ALGORITHM_CATALOG["AES-192"], notes: [] }];
    if (compact.includes("128") || keyBitsHint === 128) return [{ entry: PQC_ALGORITHM_CATALOG["AES-128"], notes: [] }];
    return [{ entry: PQC_ALGORITHM_CATALOG["AES-128"], notes: ["AES key size omitted; evaluated conservatively at AES-128"] }];
  }
  if (compact.includes("chacha20")) return [{ entry: PQC_ALGORITHM_CATALOG["ChaCha20-Poly1305"], notes: [] }];
  if (compact.includes("3des") || compact.includes("tripledes") || compact.includes("tdea") || compact.includes("desede")) {
    return [{ entry: PQC_ALGORITHM_CATALOG["3DES"], notes: [] }];
  }
  if (compact === "des" || /^des(ecb|cbc|cfb|ofb)/.test(compact)) {
    return [{ entry: PQC_ALGORITHM_CATALOG["DES"], notes: [] }];
  }
  if (compact.includes("rc4") || compact.includes("arcfour")) return [{ entry: PQC_ALGORITHM_CATALOG["RC4"], notes: [] }];

  // Hashes & XOFs
  if (compact.includes("shake256")) return [{ entry: PQC_ALGORITHM_CATALOG["SHAKE256"], notes: [] }];
  if (compact.includes("shake128")) return [{ entry: PQC_ALGORITHM_CATALOG["SHAKE128"], notes: [] }];
  if (compact.includes("sha3512")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA3-512"], notes: [] }];
  if (compact.includes("sha3384")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA3-384"], notes: [] }];
  if (compact.includes("sha3256")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA3-256"], notes: [] }];
  if (compact.includes("sha512") || compact.includes("sha2512")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA-512"], notes: [] }];
  if (compact.includes("sha384") || compact.includes("sha2384")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA-384"], notes: [] }];
  if (compact.includes("sha256") || compact.includes("sha2256")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA-256"], notes: [] }];
  if (compact.includes("sha224")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA-224"], notes: [] }];
  if (compact.includes("sha1")) return [{ entry: PQC_ALGORITHM_CATALOG["SHA-1"], notes: [] }];
  if (compact.includes("md5")) return [{ entry: PQC_ALGORITHM_CATALOG["MD5"], notes: [] }];

  return [{ entry: makeUnknownEntry(token || oidCandidate, oidCandidate), notes: ["Unrecognized cryptographic algorithm"] }];
}

// ============================================================
// Input Parsers: CycloneDX 1.6 CBOM, PEM X.509/CSR/SPKI, Plain List
// ============================================================

function formatAsn1Dn(nameSeq) {
  if (!nameSeq || !Array.isArray(nameSeq.children)) return null;
  const parts = [];
  for (const rdn of nameSeq.children) {
    if (!rdn.children) continue;
    for (const atv of rdn.children) {
      if (!atv.children || atv.children.length < 2) continue;
      const oid = atv.children[0].oid;
      const val = atv.children[1].decoded?.value;
      if (oid && val != null) {
        const info = lookupOid(oid);
        const label = info?.short || oid;
        parts.push(`${label}=${val}`);
      }
    }
  }
  return parts.length ? parts.join(", ") : null;
}

function extractSpkiDetails(spkiNode) {
  if (!spkiNode || spkiNode.tagNumber !== 0x10 || !Array.isArray(spkiNode.children) || spkiNode.children.length < 2) {
    throw new Error("Invalid SubjectPublicKeyInfo ASN.1 structure (expected SEQUENCE { AlgorithmIdentifier, BIT STRING })");
  }
  const algSeq = spkiNode.children[0];
  const bitNode = spkiNode.children[1];
  if (!algSeq || algSeq.tagNumber !== 0x10 || !Array.isArray(algSeq.children) || !algSeq.children.length || !algSeq.children[0].oid) {
    throw new Error("Invalid SPKI AlgorithmIdentifier (missing algorithm OID)");
  }
  if (!bitNode || bitNode.tagNumber !== 0x03) {
    throw new Error("Invalid SPKI subjectPublicKey (expected BIT STRING)");
  }

  const algOid = algSeq.children[0].oid;
  const paramNode = algSeq.children[1] || null;
  const oidInfo = lookupOid(algOid);
  const label = oidInfo?.short || algOid;
  let keyBits = null;
  let curveOid = null;
  let curveName = null;

  if (algOid === "1.2.840.113549.1.1.1") {
    // RSA SPKI -> inner RSAPublicKey SEQUENCE { modulus INTEGER, publicExponent INTEGER }
    let rsaSeq = bitNode.encapsulated?.[0] || null;
    if (!rsaSeq && bitNode.valueHex && bitNode.valueHex.length > 4) {
      const innerHex = bitNode.valueHex.slice(2); // skip unused-bits octet
      const u8 = new Uint8Array(innerHex.length / 2);
      for (let i = 0; i < u8.length; i++) u8[i] = parseInt(innerHex.slice(i * 2, i * 2 + 2), 16);
      const parsedInner = parseAsn1Der(u8, { strictDer: false, expandNested: false });
      rsaSeq = parsedInner.roots[0] || null;
    }
    if (rsaSeq && rsaSeq.tagNumber === 0x10 && rsaSeq.children?.[0]?.tagNumber === 0x02) {
      keyBits = rsaSeq.children[0].decoded?.bitLength || null;
    }
  } else if (algOid === "1.2.840.10045.2.1") {
    // ECC SPKI -> AlgorithmIdentifier param is namedCurve OID
    if (paramNode && paramNode.tagNumber === 0x06 && paramNode.oid) {
      curveOid = paramNode.oid;
      const cInfo = lookupOid(curveOid);
      curveName = cInfo?.short || curveOid;
    }
  } else if (algOid === "1.2.840.10040.4.1" || algOid === "1.2.840.113549.1.3.1" || algOid === "1.2.840.10046.2.1") {
    // DSA or DH parameters: SEQUENCE { p INTEGER, ... }
    if (paramNode && paramNode.tagNumber === 0x10 && paramNode.children?.[0]?.tagNumber === 0x02) {
      keyBits = paramNode.children[0].decoded?.bitLength || null;
    }
  }

  return { algOid, label, keyBits, curveOid, curveName };
}

function extractSigAlgDetails(algSeq) {
  if (!algSeq || algSeq.tagNumber !== 0x10 || !Array.isArray(algSeq.children) || !algSeq.children.length || !algSeq.children[0].oid) {
    return null;
  }
  const oid = algSeq.children[0].oid;
  const info = lookupOid(oid);
  let pssHashOid = null;
  // RSASSA-PSS parameters: SEQUENCE { [0] hashAlgorithm AlgorithmIdentifier { OID } ... }
  if (oid === "1.2.840.113549.1.1.10" && algSeq.children[1]?.children) {
    for (const ch of algSeq.children[1].children) {
      if (ch.tagClass === 2 && ch.tagNumber === 0 && ch.children?.[0]?.children?.[0]?.oid) {
        pssHashOid = ch.children[0].children[0].oid;
      }
    }
  }
  return { oid, label: info?.short || oid, pssHashOid };
}

function parsePemAssets(inputText) {
  const asn1 = parseAsn1Input(inputText, { inputFormat: "pem", strictDer: false, expandNested: true });
  const rawAssets = [];
  const certRecords = [];
  const warnings = [];

  for (const blk of asn1.blocks) {
    const label = String(blk.pemLabel || "DER").toUpperCase().trim();
    const root = blk.roots[0];
    if (!root || root.tagNumber !== 0x10 || !Array.isArray(root.children)) {
      throw new Error(`PEM block #${blk.index + 1} (${label}) root is not an ASN.1 SEQUENCE`);
    }

    if (label === "CERTIFICATE" || label === "X509 CERTIFICATE" || label === "TRUSTED CERTIFICATE") {
      if (root.children.length < 3 || root.children[0].tagNumber !== 0x10 || !Array.isArray(root.children[0].children)) {
        throw new Error(`PEM block #${blk.index + 1} (${label}) is not a valid X.509 Certificate SEQUENCE`);
      }
      const tbs = root.children[0];
      let idx = 0;
      if (tbs.children[0]?.tagClass === 2 && tbs.children[0]?.tagNumber === 0) idx = 1; // [0] EXPLICIT version
      if (tbs.children.length < idx + 6) {
        throw new Error(`PEM block #${blk.index + 1} tbsCertificate has too few fields`);
      }
      const tbsSigAlgNode = tbs.children[idx + 1];
      const issuerNode = tbs.children[idx + 2];
      const validityNode = tbs.children[idx + 3];
      const subjectNode = tbs.children[idx + 4];
      const spkiNode = tbs.children[idx + 5];
      const outerSigAlgNode = root.children[1];

      const subject = formatAsn1Dn(subjectNode) || `cert-${blk.index + 1}`;
      const issuer = formatAsn1Dn(issuerNode) || "Unknown Issuer";
      const notBefore = validityNode?.children?.[0]?.decoded?.iso || null;
      const notAfter = validityNode?.children?.[1]?.decoded?.iso || null;

      const spki = extractSpkiDetails(spkiNode);
      const sigAlg = extractSigAlgDetails(outerSigAlgNode) || extractSigAlgDetails(tbsSigAlgNode);

      const certRef = `cert-${blk.index + 1}`;
      certRecords.push({
        bomRef: certRef,
        subject,
        issuer,
        notBefore,
        notAfter,
        spkiOid: spki.curveOid || spki.algOid,
        sigOid: sigAlg?.oid || null,
      });

      // Public Key finding
      rawAssets.push({
        sourceType: "x509-certificate-pubkey",
        assetName: `${subject} [Public Key]`,
        bomRef: `${certRef}-pubkey`,
        parentRef: certRef,
        token: spki.curveName || spki.label,
        oid: spki.curveOid || spki.algOid,
        keyBits: spki.keyBits,
        curve: spki.curveName,
        certNotAfter: notAfter,
        extraNotes: [
          `X.509 Certificate Subject: ${subject}`,
          `Issuer: ${issuer}`,
          ...(notAfter ? [`Valid until: ${notAfter}`] : []),
        ],
      });

      // Signature Algorithm finding
      if (sigAlg) {
        const sigKeyBits = sigAlg.oid.startsWith("1.2.840.113549.1.1.") ? spki.keyBits : null;
        rawAssets.push({
          sourceType: "x509-certificate-signature",
          assetName: `${subject} [Signature Algorithm]`,
          bomRef: `${certRef}-sig`,
          parentRef: certRef,
          token: sigAlg.label,
          oid: sigAlg.oid,
          keyBits: sigKeyBits,
          includeHashComponent: true,
          certNotAfter: notAfter,
          extraNotes: [
            `Certificate outer signatureAlgorithm OID: ${sigAlg.oid}`,
            ...(sigAlg.pssHashOid ? [`RSASSA-PSS hash OID: ${sigAlg.pssHashOid}`] : []),
          ],
        });
        if (sigAlg.pssHashOid) {
          const pssInfo = lookupOid(sigAlg.pssHashOid);
          rawAssets.push({
            sourceType: "x509-certificate-pss-hash",
            assetName: `${subject} [RSASSA-PSS Hash]`,
            bomRef: `${certRef}-pss-hash`,
            parentRef: certRef,
            token: pssInfo?.short || sigAlg.pssHashOid,
            oid: sigAlg.pssHashOid,
            extraNotes: ["Digest algorithm inside RSASSA-PSS parameters"],
          });
        }
      }
    } else if (label === "CERTIFICATE REQUEST" || label === "NEW CERTIFICATE REQUEST") {
      // PKCS#10 CertificationRequest ::= SEQUENCE { certificationRequestInfo, signatureAlgorithm, signature }
      if (root.children.length < 3 || root.children[0].tagNumber !== 0x10 || !Array.isArray(root.children[0].children)) {
        throw new Error(`PEM block #${blk.index + 1} (${label}) is not a valid PKCS#10 CSR`);
      }
      const cri = root.children[0];
      if (cri.children.length < 3) {
        throw new Error(`PEM block #${blk.index + 1} CertificationRequestInfo has too few fields`);
      }
      const subject = formatAsn1Dn(cri.children[1]) || `csr-${blk.index + 1}`;
      const spki = extractSpkiDetails(cri.children[2]);
      const sigAlg = extractSigAlgDetails(root.children[1]);

      rawAssets.push({
        sourceType: "pkcs10-csr-pubkey",
        assetName: `${subject} [CSR Public Key]`,
        bomRef: `csr-${blk.index + 1}-pubkey`,
        token: spki.curveName || spki.label,
        oid: spki.curveOid || spki.algOid,
        keyBits: spki.keyBits,
        curve: spki.curveName,
        extraNotes: [`PKCS#10 CSR Subject: ${subject}`],
      });
      if (sigAlg) {
        rawAssets.push({
          sourceType: "pkcs10-csr-signature",
          assetName: `${subject} [CSR Signature]`,
          bomRef: `csr-${blk.index + 1}-sig`,
          token: sigAlg.label,
          oid: sigAlg.oid,
          keyBits: sigAlg.oid.startsWith("1.2.840.113549.1.1.") ? spki.keyBits : null,
          includeHashComponent: true,
          extraNotes: [`PKCS#10 CSR signatureAlgorithm OID: ${sigAlg.oid}`],
        });
      }
    } else if (label === "PUBLIC KEY") {
      const spki = extractSpkiDetails(root);
      rawAssets.push({
        sourceType: "spki-public-key",
        assetName: `SPKI Public Key #${blk.index + 1}`,
        bomRef: `spki-${blk.index + 1}`,
        token: spki.curveName || spki.label,
        oid: spki.curveOid || spki.algOid,
        keyBits: spki.keyBits,
        curve: spki.curveName,
        extraNotes: [`SPKI AlgorithmIdentifier OID: ${spki.algOid}`],
      });
    } else if (label === "RSA PUBLIC KEY") {
      if (root.children.length < 2 || root.children[0].tagNumber !== 0x02) {
        throw new Error(`PEM block #${blk.index + 1} is not a valid PKCS#1 RSAPublicKey`);
      }
      const bits = root.children[0].decoded?.bitLength || 2048;
      rawAssets.push({
        sourceType: "pkcs1-rsa-pubkey",
        assetName: `PKCS#1 RSA Public Key #${blk.index + 1}`,
        bomRef: `rsa-pub-${blk.index + 1}`,
        token: `RSA-${bits}`,
        oid: "1.2.840.113549.1.1.1",
        keyBits: bits,
        extraNotes: [`PKCS#1 RSA modulus bit length: ${bits}`],
      });
    } else if (label === "PRIVATE KEY") {
      // PKCS#8 OneAsymmetricKey: inspect ONLY AlgorithmIdentifier; NEVER output secret material
      if (root.children.length < 3 || root.children[1].tagNumber !== 0x10) {
        throw new Error(`PEM block #${blk.index + 1} is not a valid PKCS#8 PrivateKeyInfo`);
      }
      const algSeq = root.children[1];
      const algOid = algSeq.children?.[0]?.oid;
      const paramOid = algSeq.children?.[1]?.oid || null;
      let keyBits = null;
      if (algOid === "1.2.840.113549.1.1.1" && root.children[2]?.encapsulated?.[0]?.children?.[1]?.tagNumber === 0x02) {
        keyBits = root.children[2].encapsulated[0].children[1].decoded?.bitLength || null;
      }
      warnings.push({
        code: "PRIVATE_KEY_REDACTED",
        message: `PEM block #${blk.index + 1} (PRIVATE KEY): inspected AlgorithmIdentifier metadata in-memory only; private key bytes are strictly omitted from output.`,
      });
      const info = lookupOid(paramOid || algOid);
      rawAssets.push({
        sourceType: "pkcs8-private-key-meta",
        assetName: `PKCS#8 Key Metadata #${blk.index + 1} (Redacted)`,
        bomRef: `pkcs8-${blk.index + 1}`,
        token: info?.short || paramOid || algOid || "UNKNOWN",
        oid: paramOid || algOid,
        keyBits,
        extraNotes: ["Private key material omitted for security; audited algorithm metadata only"],
      });
    } else if (label === "ENCRYPTED PRIVATE KEY") {
      throw new Error("Encrypted PKCS#8 PRIVATE KEY detected: decrypt externally or provide the public certificate / SPKI public key / CBOM instead.");
    } else {
      throw new Error(`Unsupported PEM block type '-----BEGIN ${label}-----'; supported types: CERTIFICATE, CERTIFICATE REQUEST, PUBLIC KEY, RSA PUBLIC KEY, PRIVATE KEY`);
    }
  }

  return { detectedFormat: "pem", rawAssets, certRecords, warnings };
}

function collectCbomComponents(list, out = []) {
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    out.push(item);
    if (Array.isArray(item.components)) collectCbomComponents(item.components, out);
  }
  return out;
}

function parseCbomJson(inputText) {
  let doc;
  try {
    doc = JSON.parse(inputText);
  } catch (err) {
    throw new Error(`Invalid JSON / CycloneDX CBOM input: ${err.message}`);
  }
  if (!doc || typeof doc !== "object") {
    throw new Error("CycloneDX CBOM input must be a JSON object or component array");
  }

  let components;
  let bomMetadata = null;
  if (Array.isArray(doc)) {
    components = collectCbomComponents(doc);
  } else if (Array.isArray(doc.components)) {
    if (doc.bomFormat && String(doc.bomFormat) !== "CycloneDX") {
      throw new Error(`Unsupported bomFormat '${doc.bomFormat}'; expected 'CycloneDX'`);
    }
    components = collectCbomComponents(doc.components);
    bomMetadata = {
      bomFormat: doc.bomFormat || "CycloneDX",
      specVersion: doc.specVersion || "1.6",
      serialNumber: doc.serialNumber || null,
    };
  } else {
    throw new Error("CycloneDX CBOM JSON is missing a 'components' array");
  }

  if (!components.length) {
    throw new Error("CycloneDX CBOM 'components' array is empty");
  }

  const byRef = new Map();
  for (const c of components) {
    if (typeof c["bom-ref"] === "string" && c["bom-ref"]) byRef.set(c["bom-ref"], c);
  }

  const rawAssets = [];
  const certRecords = [];
  const warnings = [];
  let idx = 0;

  for (const comp of components) {
    idx++;
    const cp = comp.cryptoProperties && typeof comp.cryptoProperties === "object" ? comp.cryptoProperties : null;
    const isCrypto = comp.type === "cryptographic-asset" || cp !== null;
    if (!isCrypto) continue;

    const assetType = String(cp?.assetType || "algorithm").toLowerCase();
    const bomRef = comp["bom-ref"] || `cbom-asset-${idx}`;
    const name = String(comp.name || bomRef).trim();

    if (assetType === "algorithm") {
      const ap = cp?.algorithmProperties || {};
      const oid = cp?.oid || null;
      const paramSet = ap.parameterSetIdentifier != null ? String(ap.parameterSetIdentifier) : null;
      const keyBitsMatch = paramSet && /^\d+$/.test(paramSet) ? Number(paramSet) : null;
      rawAssets.push({
        sourceType: "cbom-algorithm",
        assetName: name,
        bomRef,
        token: name,
        oid,
        keyBits: keyBitsMatch,
        parameterSet: paramSet,
        curve: ap.curve || null,
        primitive: ap.primitive || null,
        includeHashComponent: false,
        extraNotes: [
          ...(ap.mode ? [`Mode: ${ap.mode}`] : []),
          ...(ap.padding ? [`Padding: ${ap.padding}`] : []),
          ...(ap.executionEnvironment ? [`Env: ${ap.executionEnvironment}`] : []),
        ],
      });
    } else if (assetType === "certificate") {
      const certP = cp?.certificateProperties || {};
      certRecords.push({
        bomRef,
        subject: certP.subjectName || name,
        issuer: certP.issuerName || "Unknown",
        notBefore: certP.notValidBefore || null,
        notAfter: certP.notValidAfter || null,
        signatureAlgorithmRef: certP.signatureAlgorithmRef || null,
        subjectPublicKeyRef: certP.subjectPublicKeyRef || null,
      });
      // If certificate does not link to separate algorithm components, audit inline if name looks algorithmic
      if (!certP.signatureAlgorithmRef && !certP.subjectPublicKeyRef && cp?.oid) {
        rawAssets.push({
          sourceType: "cbom-certificate",
          assetName: name,
          bomRef,
          token: name,
          oid: cp.oid,
          certNotAfter: certP.notValidAfter || null,
          extraNotes: [
            ...(certP.subjectName ? [`Subject: ${certP.subjectName}`] : []),
            ...(certP.notValidAfter ? [`Valid until: ${certP.notValidAfter}`] : []),
          ],
        });
      }
    } else if (assetType === "protocol") {
      const pp = cp?.protocolProperties || {};
      const suites = Array.isArray(pp.cipherSuites) ? pp.cipherSuites : [];
      for (let sIdx = 0; sIdx < suites.length; sIdx++) {
        const suite = suites[sIdx];
        const sName = typeof suite === "string" ? suite : String(suite?.name || "");
        if (sName) {
          rawAssets.push({
            sourceType: "cbom-protocol-suite",
            assetName: `${name} / ${sName}`,
            bomRef: `${bomRef}-suite-${sIdx + 1}`,
            token: sName,
            extraNotes: [`Protocol: ${pp.type || "tls"} ${pp.version || ""}`.trim()],
          });
        }
      }
    } else if (assetType === "related-crypto-material") {
      const rcm = cp?.relatedCryptoMaterialProperties || {};
      // If it references an already-audited algorithmRef, attach key size metadata if helpful, else emit standalone
      if (rcm.algorithmRef && byRef.has(rcm.algorithmRef)) {
        const refAlg = byRef.get(rcm.algorithmRef);
        const existing = rawAssets.find((a) => a.bomRef === rcm.algorithmRef);
        if (existing && !existing.keyBits && Number.isFinite(Number(rcm.size))) {
          existing.keyBits = Number(rcm.size);
        } else if (!existing) {
          rawAssets.push({
            sourceType: "cbom-key-material",
            assetName: name,
            bomRef,
            token: refAlg.name || name,
            oid: refAlg.cryptoProperties?.oid || cp?.oid || null,
            keyBits: Number.isFinite(Number(rcm.size)) ? Number(rcm.size) : null,
            extraNotes: [`Key material type: ${rcm.type || "key"}`],
          });
        }
      } else {
        rawAssets.push({
          sourceType: "cbom-key-material",
          assetName: name,
          bomRef,
          token: name,
          oid: cp?.oid || null,
          keyBits: Number.isFinite(Number(rcm.size)) ? Number(rcm.size) : null,
          extraNotes: [`Key material type: ${rcm.type || "key"}`],
        });
      }
    }
  }

  // Attach certificate validity deadlines to linked algorithm assets
  for (const cert of certRecords) {
    if (!cert.notAfter) continue;
    for (const ref of [cert.signatureAlgorithmRef, cert.subjectPublicKeyRef]) {
      if (!ref) continue;
      const target = rawAssets.find((a) => a.bomRef === ref);
      if (target && !target.certNotAfter) {
        target.certNotAfter = cert.notAfter;
        target.extraNotes.push(`Referenced by certificate '${cert.subject}' (valid until ${cert.notAfter})`);
      }
    }
  }

  if (!rawAssets.length) {
    throw new Error("No cryptographic-asset components with algorithms or cipher suites found in CycloneDX CBOM");
  }

  return { detectedFormat: "cbom", bomMetadata, rawAssets, certRecords, warnings };
}

function parseInventoryList(inputText) {
  const lines = String(inputText || "").replace(/\r\n/g, "\n").split("\n");
  const rawAssets = [];
  let lineNo = 0;

  for (const rawLine of lines) {
    lineNo++;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) continue;

    // Support semicolon or comma separated single-line lists when no label prefix exists
    const isLabelled = /^[^,;:]+[:=]\s*.+$/.test(trimmed);
    const segments = !isLabelled && /[;,]/.test(trimmed)
      ? trimmed.split(/[;,]+/).map((s) => s.trim()).filter(Boolean)
      : [trimmed];

    for (const seg of segments) {
      let assetName = null;
      let token = seg;
      const colonMatch = /^([^:=]{1,64})[:=]\s*(.+)$/.exec(seg);
      if (colonMatch) {
        assetName = colonMatch[1].trim();
        token = colonMatch[2].trim();
      }
      if (!token) continue;
      rawAssets.push({
        sourceType: "inventory-list",
        assetName: assetName || token,
        bomRef: `inv-${rawAssets.length + 1}`,
        token,
        oid: /^\d+(?:\.\d+){2,}$/.test(token) ? token : null,
        extraNotes: [`Line ${lineNo}`],
      });
    }
  }

  if (!rawAssets.length) {
    throw new Error("Algorithm inventory list is empty (provide algorithm names, OIDs, PEM blocks, or CycloneDX 1.6 CBOM JSON)");
  }

  return { detectedFormat: "list", rawAssets, certRecords: [], warnings: [] };
}

// ============================================================
// Mathematical-Family Diversity & Crypto-Agility Classifier
// ============================================================

export function classifyMathFamily(entryOrFinding) {
  const fam = String(entryOrFinding?.family || "");
  if (fam === "ML-KEM" || fam === "ML-DSA" || fam === "FN-DSA") return "structured-lattice";
  if (fam === "Hybrid-KEM") return "hybrid-lattice";
  if (fam === "FrodoKEM") return "unstructured-lattice";
  if (fam === "HQC" || fam === "Classic-McEliece" || fam === "BIKE") return "code-based";
  if (fam === "SLH-DSA" || fam === "LMS" || fam === "XMSS") return "hash-based";
  if (fam === "MAYO") return "multivariate";
  if (fam === "ECC" || fam === "ECDSA" || fam === "ECDH" || fam === "EdDSA" || fam === "XDH" || fam === "SM2" || fam === "SM9") {
    return "classical-ecc";
  }
  if (fam === "RSA" || fam === "DH" || fam === "DSA") return "classical-factoring-dlp";
  if (
    fam === "AES" || fam === "ChaCha20" || fam === "SM4" ||
    fam === "SHA-2" || fam === "SHA-3" || fam === "SM3" ||
    fam === "DES" || fam === "3DES" || fam === "RC4" || fam === "MD5" || fam === "SHA-1"
  ) {
    return "symmetric-hash";
  }
  return "unknown";
}

export function evaluateCryptoAgility(findings) {
  const familyCounts = {};
  const pqcAssumptionBases = new Set();
  const pqcFamiliesPresent = new Set();
  let hasHybridTransition = false;
  let shorExposedCount = 0;
  let classicallyBrokenPublicKeyCount = 0;
  let pqcTotal = 0;

  for (const f of findings) {
    const mf = f.mathFamily || classifyMathFamily(f);
    familyCounts[mf] = (familyCounts[mf] || 0) + 1;
    if (f.quantumCategory === "SHOR_VULNERABLE") shorExposedCount++;
    if (f.quantumCategory === "CLASSICALLY_BROKEN" && (mf === "classical-ecc" || mf === "classical-factoring-dlp")) {
      classicallyBrokenPublicKeyCount++;
    }
    if (f.quantumCategory === "PQC_STANDARD" || f.quantumCategory === "PQC_HYBRID" || f.quantumCategory === "PQC_BACKUP") {
      pqcTotal++;
      pqcFamiliesPresent.add(mf);
      if (mf === "hybrid-lattice") {
        hasHybridTransition = true;
        pqcAssumptionBases.add("structured-lattice");
      } else {
        pqcAssumptionBases.add(mf);
      }
    }
  }

  const pqcFamilyList = [...pqcFamiliesPresent].sort();
  const assumptionList = [...pqcAssumptionBases].sort();
  const distinctPqcFamilyCount = assumptionList.length;
  const structuredLatticeOnlyPqc =
    pqcTotal > 0 && distinctPqcFamilyCount === 1 && assumptionList[0] === "structured-lattice";

  let rating;
  let advisoryNote;
  const recommendedBackupFamilies = [];

  if (shorExposedCount > 0 || classicallyBrokenPublicKeyCount > 0) {
    rating = hasHybridTransition ? "HYBRID_TRANSITION_WITH_CLASSICAL_RESIDUE" : "CLASSICAL_EXPOSED";
    recommendedBackupFamilies.push(
      "hybrid-lattice (X25519MLKEM768 / SecP384r1MLKEM1024 for immediate TLS/KEM transition)",
      "code-based (HQC / Classic McEliece for non-lattice KEM backup)",
      "hash-based (SLH-DSA / LMS / XMSS for non-lattice signatures)"
    );
    advisoryNote =
      "Inventory still contains standalone classical public-key assets (RSA/ECC/DH/SM2). Following the Dec 2026 ONCD/NSA/CISA joint advisory on frontier AI-assisted cryptanalysis compressing warning windows (despite no public exploit), prioritize H1 2027 migration to hybrid/PQC KEMs and PQC signatures while preserving crypto-agility.";
  } else if (pqcTotal === 0) {
    rating = "SYMMETRIC_OR_LEGACY_ONLY";
    advisoryNote =
      "No asymmetric PQC assets detected in this inventory (symmetric/hash or unknown primitives only). Maintain 256-bit symmetric keys (AES-256) and SHA-384/512 for CNSA 2.0 margin.";
  } else if (distinctPqcFamilyCount >= 2) {
    rating = "MULTI_FAMILY_RESILIENT";
    advisoryNote =
      `PQC deployment spans ${distinctPqcFamilyCount} independent hard-problem families (${assumptionList.join(", ")}), providing strong crypto-agility against single-family mathematical breakthroughs.`;
  } else if (structuredLatticeOnlyPqc) {
    rating = "SINGLE_FAMILY_STRUCTURED_LATTICE";
    recommendedBackupFamilies.push(
      "code-based (HQC-128/192/256 or Classic McEliece for KEM diversity)",
      "hash-based (SLH-DSA FIPS 205 or LMS/XMSS SP 800-208 for signature diversity)",
      "unstructured-lattice (FrodoKEM ISO/IEC 18033-2 for conservative Plain-LWE diversity)"
    );
    advisoryNote =
      "All PQC/hybrid assets rely exclusively on structured lattices (Module-LWE/Module-SIS/NTRU). While NIST FIPS 203/204 remain practically secure (late-2026 quasi-polynomial quantum structured-lattice papers remain theoretical/galactic >2^1000 ops), plan crypto-agile fallback to code-based (HQC), hash-based (SLH-DSA/LMS/XMSS), or unstructured-lattice (FrodoKEM) schemes.";
  } else {
    rating = "SINGLE_FAMILY_PQC";
    recommendedBackupFamilies.push(
      "structured-lattice (ML-KEM / ML-DSA FIPS 203/204 for mainstream interoperability)",
      "hash-based (SLH-DSA / LMS / XMSS) or code-based (HQC) secondary family"
    );
    advisoryNote =
      `All PQC assets rely on a single mathematical assumption (${assumptionList[0]}). Keep protocol-level crypto-agility so a second independent family can be activated if needed.`;
  }

  return {
    rating,
    distinctPqcFamilyCount,
    pqcAssumptionBases: assumptionList,
    pqcFamiliesPresent: pqcFamilyList,
    structuredLatticeOnlyPqc,
    hasHybridTransition,
    familyCounts,
    recommendedBackupFamilies,
    advisoryNote,
  };
}

// ============================================================
// Profile Evaluation & Scoring
// ============================================================

function evaluateFinding(rawAsset, entry, resolutionNotes, options) {
  const { profile, targetYear } = options;
  const notes = [...(rawAsset.extraNotes || []), ...(resolutionNotes || [])];
  const flags = [];
  const mathFamily = classifyMathFamily(entry);

  // Determine effective risk under chosen profile
  let effectiveRisk = entry.baseRisk;
  if (profile === "cnsa2") {
    if (entry.cnsa2Status === "COMPLIANT" || entry.cnsa2Status === "COMPLIANT_HYBRID") effectiveRisk = "SAFE";
    else if (entry.cnsa2Status === "PQC_BELOW_CNSA2_FLOOR" || entry.cnsa2Status === "SYMMETRIC_BELOW_CNSA2_FLOOR") effectiveRisk = "MEDIUM";
    else if (entry.cnsa2Status === "DISALLOWED_NOW") effectiveRisk = "CRITICAL";
    else if (entry.cnsa2Status === "NON_COMPLIANT_PHASEOUT") effectiveRisk = targetYear >= 2030 ? "CRITICAL" : "HIGH";
  } else if (profile === "nist8547") {
    if (entry.nist8547Status === "APPROVED_PQC" || entry.nist8547Status === "APPROVED_SYMMETRIC") {
      effectiveRisk = entry.nist8547DeprecateYear && targetYear >= entry.nist8547DeprecateYear ? "MEDIUM" : "SAFE";
    } else if (entry.nist8547Status === "APPROVED_HYBRID" || entry.nist8547Status === "BACKUP_OR_NON_FIPS_PQC" || entry.nist8547Status === "NON_FIPS_QUANTUM_SAFE") {
      effectiveRisk = "LOW";
    } else if (entry.nist8547Status === "DISALLOWED_NOW") {
      effectiveRisk = "CRITICAL";
    } else if (entry.nist8547Status === "DEPRECATE_2030_DISALLOW_2035" || entry.nist8547Status === "DISALLOW_2035") {
      effectiveRisk = targetYear >= 2035 || (entry.classicalBits != null && entry.classicalBits <= 112 && targetYear >= 2030)
        ? "CRITICAL"
        : "HIGH";
    }
  } else if (profile === "accelerated2027") {
    // Dec 2026 ONCD/NSA/CISA joint advisory & industry H1 2027 accelerated PQC transition
    if (entry.quantumCategory === "CLASSICALLY_BROKEN") {
      effectiveRisk = "CRITICAL";
    } else if (entry.quantumCategory === "SHOR_VULNERABLE") {
      effectiveRisk = targetYear >= 2027 ? "CRITICAL" : "HIGH";
      flags.push("ACCELERATED_2027_H1_PRIORITY");
      notes.push(
        "Dec 2026 ONCD/NSA/CISA advisory & H1 2027 accelerated migration: no public exploit exists today, but frontier AI-assisted cryptanalysis on classical public-key math (notably ECC/factoring) compresses transition lead time; prioritize immediate hybrid/PQC rollout."
      );
    } else if (entry.quantumCategory === "PQC_STANDARD" || entry.quantumCategory === "PQC_HYBRID") {
      effectiveRisk = "SAFE";
    } else if (entry.quantumCategory === "PQC_BACKUP") {
      effectiveRisk = "LOW";
    } else if (entry.quantumCategory === "GROVER_ONLY") {
      effectiveRisk = entry.cnsa2Status === "COMPLIANT" ? "SAFE" : "LOW";
    }
  } else {
    // "both": reflect highest urgency across CNSA 2.0 & NIST IR 8547
    if (entry.quantumCategory === "SHOR_VULNERABLE" && targetYear >= 2035) {
      effectiveRisk = "CRITICAL";
    }
  }

  // Check certificate expiration vs 2027 (accelerated) / 2030 / 2035 deadlines
  if (rawAsset.certNotAfter && entry.quantumCategory === "SHOR_VULNERABLE") {
    const expYear = Number(String(rawAsset.certNotAfter).slice(0, 4));
    if (Number.isFinite(expYear)) {
      if (expYear >= 2035) {
        flags.push("CERT_OUTLIVES_2035_DISALLOW");
        notes.push(`Certificate validity (${rawAsset.certNotAfter}) extends into/past NIST IR 8547 2035 disallowance and CNSA 2.0 2033 cutoff.`);
        effectiveRisk = "CRITICAL";
      } else if (expYear >= 2030) {
        flags.push("CERT_OUTLIVES_2030_DEPRECATE");
        notes.push(`Certificate validity (${rawAsset.certNotAfter}) extends into/past 2030 CNSA 2.0 / NIST IR 8547 deprecation milestone.`);
      } else if (profile === "accelerated2027" && expYear >= 2027) {
        flags.push("CERT_OUTLIVES_2027_ACCELERATED");
        notes.push(`Certificate validity (${rawAsset.certNotAfter}) extends into/past the Dec 2026 accelerated H1 2027 PQC transition milestone.`);
      }
    }
  }

  const cnsa2Pass = entry.cnsa2Status === "COMPLIANT" || entry.cnsa2Status === "COMPLIANT_HYBRID";
  const nist8547Pass =
    entry.nist8547Status === "APPROVED_PQC" ||
    entry.nist8547Status === "APPROVED_HYBRID" ||
    entry.nist8547Status === "APPROVED_SYMMETRIC";

  return {
    bomRef: rawAsset.bomRef,
    assetName: rawAsset.assetName,
    sourceType: rawAsset.sourceType,
    inputToken: rawAsset.token,
    canonicalId: entry.canonicalId,
    displayName: entry.displayName,
    family: entry.family,
    mathFamily,
    primitive: entry.primitive,
    oid: rawAsset.oid || entry.oid,
    keyBits: rawAsset.keyBits || entry.keyBits,
    curve: rawAsset.curve || entry.curve,
    classicalBits: entry.classicalBits,
    quantumBits: entry.quantumBits,
    nistLevel: entry.nistLevel,
    quantumCategory: entry.quantumCategory,
    quantumThreat: entry.quantumThreat,
    cnsa2Status: entry.cnsa2Status,
    cnsa2Pass,
    cnsa2Deadline: entry.cnsa2Deadline,
    cnsa2Notes: entry.cnsa2Notes,
    nist8547Status: entry.nist8547Status,
    nist8547Pass,
    nist8547DeprecateYear: entry.nist8547DeprecateYear,
    nist8547DisallowYear: entry.nist8547DisallowYear,
    nist8547Notes: entry.nist8547Notes,
    riskLevel: effectiveRisk,
    recommendedReplacement: entry.recommendedReplacement,
    standardRef: entry.standardRef,
    flags,
    notes,
  };
}

// ============================================================
// CycloneDX 1.6 CBOM Generator (Deterministic)
// ============================================================

export function buildCycloneDxCbom(auditResult) {
  const components = [];
  const dependencies = [];

  for (const cert of auditResult.certificates || []) {
    const props = [
      { name: "pqc:auditProfile", value: auditResult.profile },
    ];
    if (cert.notAfter) props.push({ name: "pqc:notValidAfter", value: cert.notAfter });
    components.push({
      type: "cryptographic-asset",
      "bom-ref": cert.bomRef,
      name: cert.subject,
      cryptoProperties: {
        assetType: "certificate",
        certificateProperties: {
          subjectName: cert.subject,
          issuerName: cert.issuer,
          ...(cert.notBefore ? { notValidBefore: cert.notBefore } : {}),
          ...(cert.notAfter ? { notValidAfter: cert.notAfter } : {}),
          ...(cert.signatureAlgorithmRef ? { signatureAlgorithmRef: cert.signatureAlgorithmRef } : {}),
          ...(cert.subjectPublicKeyRef ? { subjectPublicKeyRef: cert.subjectPublicKeyRef } : {}),
        },
      },
      properties: props,
    });
  }

  for (let i = 0; i < auditResult.findings.length; i++) {
    const f = auditResult.findings[i];
    const bomRef = f.bomRef || `alg-${i + 1}`;
    const algProps = {
      primitive: f.primitive || "other",
    };
    if (f.keyBits != null) algProps.parameterSetIdentifier = String(f.keyBits);
    if (f.curve) algProps.curve = f.curve;
    if (f.classicalBits != null) algProps.classicalSecurityLevel = f.classicalBits;
    if (f.nistLevel != null) algProps.nistQuantumSecurityLevel = f.nistLevel;

    components.push({
      type: "cryptographic-asset",
      "bom-ref": bomRef,
      name: f.canonicalId,
      description: f.assetName !== f.canonicalId ? f.assetName : f.displayName,
      cryptoProperties: {
        assetType: "algorithm",
        ...(f.oid ? { oid: f.oid } : {}),
        algorithmProperties: algProps,
      },
      properties: [
        { name: "pqc:sourceType", value: f.sourceType },
        { name: "pqc:mathFamily", value: f.mathFamily || classifyMathFamily(f) },
        { name: "pqc:quantumCategory", value: f.quantumCategory },
        { name: "pqc:quantumSecurityBits", value: f.quantumBits == null ? "unknown" : String(f.quantumBits) },
        { name: "pqc:riskLevel", value: f.riskLevel },
        { name: "pqc:cnsa2Status", value: f.cnsa2Status },
        { name: "pqc:cnsa2Deadline", value: f.cnsa2Deadline },
        { name: "pqc:nistIr8547Status", value: f.nist8547Status },
        ...(f.nist8547DeprecateYear ? [{ name: "pqc:nistIr8547DeprecateYear", value: String(f.nist8547DeprecateYear) }] : []),
        ...(f.nist8547DisallowYear ? [{ name: "pqc:nistIr8547DisallowYear", value: String(f.nist8547DisallowYear) }] : []),
        { name: "pqc:recommendedReplacement", value: f.recommendedReplacement },
      ],
    });
    dependencies.push({ ref: bomRef, dependsOn: [] });
  }

  return {
    $schema: "http://cyclonedx.org/schema/bom-1.6.schema.json",
    bomFormat: "CycloneDX",
    specVersion: "1.6",
    version: 1,
    metadata: {
      tools: {
        components: [
          {
            type: "application",
            name: "pqcReadinessAudit",
            version: "1.0.0",
            description: "Offline CBOM / X.509 / Inventory PQC Readiness Auditor (NSA CNSA 2.0 & NIST IR 8547 Final)",
          },
        ],
      },
      properties: [
        { name: "pqc:profile", value: auditResult.profile },
        { name: "pqc:targetYear", value: String(auditResult.targetYear) },
        { name: "pqc:overallVerdict", value: auditResult.summary.overallVerdict },
        { name: "pqc:readinessScore", value: String(auditResult.summary.readinessScore) },
        { name: "pqc:cnsa2ReadinessPct", value: String(auditResult.summary.cnsa2ReadinessPct) },
        { name: "pqc:nist8547ReadinessPct", value: String(auditResult.summary.nist8547ReadinessPct) },
        ...(auditResult.summary.cryptoAgility
          ? [
              { name: "pqc:cryptoAgilityRating", value: auditResult.summary.cryptoAgility.rating },
              {
                name: "pqc:pqcMathFamilies",
                value: auditResult.summary.cryptoAgility.pqcAssumptionBases.join(",") || "none",
              },
            ]
          : []),
      ],
    },
    components,
    dependencies,
  };
}

// ============================================================
// Markdown Report Formatter
// ============================================================

export function formatPqcAuditMarkdown(result) {
  const s = result.summary;
  const lines = [];
  lines.push("# Post-Quantum Cryptography (PQC) Readiness Audit Report");
  lines.push("");
  lines.push(`- **Input Format**: \`${result.inputFormat}\``);
  lines.push(`- **Audit Profile**: \`${result.profile}\` (Target Year: \`${result.targetYear}\`)`);
  lines.push(`- **Standards**: ${PQC_STANDARDS_INFO.cnsa2} | ${PQC_STANDARDS_INFO.nist8547} | ${PQC_STANDARDS_INFO.cbomSpec}`);
  lines.push(`- **Overall Verdict**: **\`${s.overallVerdict}\`** (Readiness Score: **${s.readinessScore}/100**)`);
  lines.push(`- **Compliance Rates**: CNSA 2.0 = **${s.cnsa2ReadinessPct}%** (${s.cnsa2CompliantCount}/${s.totalFindings}) | NIST IR 8547 = **${s.nist8547ReadinessPct}%** (${s.nist8547CompliantCount}/${s.totalFindings})`);
  lines.push("");
  lines.push("## Executive Summary");
  lines.push("");
  lines.push("| Metric | Count |");
  lines.push("| --- | ---: |");
  lines.push(`| Total Audited Cryptographic Findings | ${s.totalFindings} |`);
  lines.push(`| CRITICAL Risk | ${s.riskCounts.CRITICAL} |`);
  lines.push(`| HIGH Risk | ${s.riskCounts.HIGH} |`);
  lines.push(`| MEDIUM Risk | ${s.riskCounts.MEDIUM} |`);
  lines.push(`| LOW Risk | ${s.riskCounts.LOW} |`);
  lines.push(`| SAFE (Fully Quantum-Ready) | ${s.riskCounts.SAFE} |`);
  lines.push(`| UNKNOWN (Manual Review) | ${s.riskCounts.UNKNOWN} |`);
  lines.push(`| Shor-Vulnerable Public-Key Assets | ${s.shorVulnerableCount} |`);
  lines.push(`| Classically Broken / Disallowed Now | ${s.classicallyBrokenCount} |`);
  lines.push(`| Grover-Only (Symmetric / Hash) | ${s.groverOnlyCount} |`);
  lines.push(`| Post-Quantum / Hybrid Assets | ${s.pqcOrHybridCount} |`);
  lines.push("");

  if (result.warnings.length) {
    lines.push("## Audit Warnings");
    lines.push("");
    for (const w of result.warnings) {
      lines.push(`- **[${w.code}]** ${w.message}`);
    }
    lines.push("");
  }

  lines.push("## Cryptographic Asset Findings");
  lines.push("");
  lines.push("| # | Asset | Algorithm | Classical / Quantum Bits | Risk | CNSA 2.0 Status | NIST IR 8547 (Oct 2026) | Recommended Replacement |");
  lines.push("| ---: | --- | --- | :---: | :---: | --- | --- | --- |");
  for (let i = 0; i < result.findings.length; i++) {
    const f = result.findings[i];
    const bitsStr = f.classicalBits == null ? "Unknown" : `${f.classicalBits} / ${f.quantumBits}`;
    const cnsaCell = `${f.cnsa2Status}`;
    const nistCell = f.nist8547DisallowYear
      ? `${f.nist8547Status} (Dep ${f.nist8547DeprecateYear || "-"} / Dis ${f.nist8547DisallowYear})`
      : f.nist8547Status;
    const esc = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    lines.push(`| ${i + 1} | ${esc(f.assetName)} | \`${esc(f.canonicalId)}\` | ${bitsStr} | **${f.riskLevel}** | \`${esc(cnsaCell)}\` | \`${esc(nistCell)}\` | ${esc(f.recommendedReplacement)} |`);
  }
  lines.push("");

  lines.push("## Migration Priority Roadmap");
  lines.push("");
  const p0 = result.findings.filter((f) => f.riskLevel === "CRITICAL");
  const p1 = result.findings.filter((f) => f.riskLevel === "HIGH");
  const p2 = result.findings.filter((f) => f.riskLevel === "MEDIUM" || f.riskLevel === "UNKNOWN");
  lines.push(`- **P0 Immediate Remediation (${p0.length})**: ${p0.length ? [...new Set(p0.map((f) => f.canonicalId))].join(", ") : "None"}`);
  lines.push(`- **P1 HNDL & 2030/2035 PQC Transition (${p1.length})**: ${p1.length ? [...new Set(p1.map((f) => f.canonicalId))].join(", ") : "None"}`);
  lines.push(`- **P2 CNSA 2.0 Floor Alignment / Manual Review (${p2.length})**: ${p2.length ? [...new Set(p2.map((f) => f.canonicalId))].join(", ") : "None"}`);
  lines.push("");

  if (s.cryptoAgility) {
    const ca = s.cryptoAgility;
    lines.push("## Crypto-Agility & Mathematical-Family Diversity (Dec 2026 Advisory)");
    lines.push("");
    lines.push(`- **Crypto-Agility Rating**: **\`${ca.rating}\`**`);
    lines.push(`- **Independent PQC Hard-Problem Families Present (${ca.distinctPqcFamilyCount})**: ${ca.pqcAssumptionBases.length ? ca.pqcAssumptionBases.map((x) => `\`${x}\``).join(", ") : "None"}`);
    if (ca.structuredLatticeOnlyPqc) {
      lines.push("- **Concentration Notice**: Active PQC assets rely exclusively on structured lattices (`ML-KEM` / `ML-DSA` / `FN-DSA` / lattice hybrids).");
    }
    if (ca.recommendedBackupFamilies.length) {
      lines.push(`- **Recommended Diversity / Fallback Targets**: ${ca.recommendedBackupFamilies.join("; ")}`);
    }
    lines.push(`- **Assessment**: ${ca.advisoryNote}`);
    lines.push("");
  }

  lines.push("### Key Regulatory & Industry Deadlines");
  lines.push("- **2025**: NSA CNSA 2.0 prefers LMS/XMSS for software/firmware signing and ML-KEM-1024/ML-DSA-87 for web/cloud/networking.");
  lines.push("- **2027 H1 (Dec 2026 Accelerated)**: Following Dec 2026 ONCD/NSA/CISA joint advisories on frontier AI-assisted classical cryptanalysis research, major cloud/infrastructure operators accelerated PQC migration targets to H1 2027 (no public exploit today, but transition windows compressed).");
  lines.push("- **2027**: NSA CNSA 2.0 mandates all new NSS acquisitions support CNSA 2.0 and OS vendors prefer CNSA 2.0.");
  lines.push("- **2030**: NIST IR 8547 Final (Oct 2026) deprecates 112-bit public-key algorithms (RSA-2048, DH-2048, DSA-2048); CNSA 2.0 requires exclusive PQC for web, cloud, networking, and software/firmware signing.");
  lines.push("- **2033**: NSA CNSA 2.0 requires exclusive PQC across all NSS (including OS and niche/custom equipment).");
  lines.push("- **2035**: NIST IR 8547 Final (Oct 2026) disallows all Shor-vulnerable RSA, ECC, EdDSA, XDH, DH, and DSA algorithms.");

  return lines.join("\n");
}

// ============================================================
// Main Pure Audit Entrypoint
// ============================================================

export function auditPqcReadiness(input, options = {}) {
  const text = String(input == null ? "" : input);
  if (!text.trim()) {
    throw new Error("Input is empty: provide a CycloneDX 1.6 CBOM JSON, PEM certificate/CSR/public key, or plain algorithm inventory list");
  }
  if (text.length > PQC_AUDIT_LIMITS.maxInputChars) {
    throw new Error(`Input length (${text.length} chars) exceeds safety limit (${PQC_AUDIT_LIMITS.maxInputChars} chars)`);
  }

  const inputFormat = String(options.inputFormat || "auto").toLowerCase();
  if (!["auto", "cbom", "pem", "list"].includes(inputFormat)) {
    throw new Error(`Unsupported inputFormat '${inputFormat}' (expected auto | cbom | pem | list)`);
  }

  const profile = String(options.profile || "both").toLowerCase();
  if (!["both", "cnsa2", "nist8547", "accelerated2027"].includes(profile)) {
    throw new Error(`Unsupported profile '${profile}' (expected both | cnsa2 | nist8547 | accelerated2027)`);
  }

  const targetYearRaw = options.targetYear != null && options.targetYear !== "" ? Number(options.targetYear) : 2030;
  if (!Number.isInteger(targetYearRaw) || targetYearRaw < PQC_AUDIT_LIMITS.minTargetYear || targetYearRaw > PQC_AUDIT_LIMITS.maxTargetYear) {
    throw new Error(`targetYear must be an integer between ${PQC_AUDIT_LIMITS.minTargetYear} and ${PQC_AUDIT_LIMITS.maxTargetYear} (got ${options.targetYear})`);
  }
  const targetYear = targetYearRaw;

  const trimmed = text.trim();
  let parsed;
  if (inputFormat === "cbom") {
    parsed = parseCbomJson(trimmed);
  } else if (inputFormat === "pem") {
    parsed = parsePemAssets(trimmed);
  } else if (inputFormat === "list") {
    parsed = parseInventoryList(trimmed);
  } else {
    // auto detection
    if (/-----BEGIN\s+[A-Z0-9 ._-]+-----/.test(trimmed)) {
      parsed = parsePemAssets(trimmed);
    } else if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      parsed = parseCbomJson(trimmed);
    } else {
      parsed = parseInventoryList(trimmed);
    }
  }

  const findings = [];
  for (const asset of parsed.rawAssets) {
    const resolvedList = resolveAlgorithmDescriptor(asset.token, {
      oid: asset.oid,
      keyBits: asset.keyBits,
      parameterSet: asset.parameterSet,
      curve: asset.curve,
      primitive: asset.primitive,
      includeHashComponent: asset.includeHashComponent,
    });
    for (let rIdx = 0; rIdx < resolvedList.length; rIdx++) {
      if (findings.length >= PQC_AUDIT_LIMITS.maxItems) {
        throw new Error(`Audited findings exceed safety limit (${PQC_AUDIT_LIMITS.maxItems} items)`);
      }
      const { entry, notes } = resolvedList[rIdx];
      const derivedAsset = rIdx === 0
        ? asset
        : {
            ...asset,
            bomRef: `${asset.bomRef}-part-${rIdx + 1}`,
            assetName: `${asset.assetName} [${entry.canonicalId}]`,
            oid: entry.oid,
            keyBits: entry.keyBits,
          };
      findings.push(evaluateFinding(derivedAsset, entry, notes, { profile, targetYear }));
    }
  }

  const riskCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, SAFE: 0, UNKNOWN: 0 };
  const riskWeights = { SAFE: 100, LOW: 85, MEDIUM: 60, HIGH: 20, CRITICAL: 0, UNKNOWN: 30 };

  let shorVulnerableCount = 0;
  let classicallyBrokenCount = 0;
  let groverOnlyCount = 0;
  let pqcOrHybridCount = 0;
  let unknownCount = 0;
  let cnsa2CompliantCount = 0;
  let nist8547CompliantCount = 0;
  let weightedSum = 0;

  for (const f of findings) {
    riskCounts[f.riskLevel] = (riskCounts[f.riskLevel] || 0) + 1;
    weightedSum += riskWeights[f.riskLevel] ?? 30;
    if (f.quantumCategory === "SHOR_VULNERABLE") shorVulnerableCount++;
    else if (f.quantumCategory === "CLASSICALLY_BROKEN") classicallyBrokenCount++;
    else if (f.quantumCategory === "GROVER_ONLY") groverOnlyCount++;
    else if (f.quantumCategory === "PQC_STANDARD" || f.quantumCategory === "PQC_HYBRID" || f.quantumCategory === "PQC_BACKUP") pqcOrHybridCount++;
    else unknownCount++;
    if (f.cnsa2Pass) cnsa2CompliantCount++;
    if (f.nist8547Pass) nist8547CompliantCount++;
  }

  const totalFindings = findings.length;
  const readinessScore = totalFindings > 0 ? Math.round(weightedSum / totalFindings) : 0;
  const cnsa2ReadinessPct = totalFindings > 0 ? Math.round((cnsa2CompliantCount / totalFindings) * 100) : 0;
  const nist8547ReadinessPct = totalFindings > 0 ? Math.round((nist8547CompliantCount / totalFindings) * 100) : 0;

  let overallVerdict;
  if (riskCounts.CRITICAL > 0) overallVerdict = "CRITICAL_REMEDIATION_REQUIRED";
  else if (riskCounts.HIGH > 0 || shorVulnerableCount > 0) overallVerdict = "ACTION_REQUIRED";
  else if (riskCounts.MEDIUM > 0 || riskCounts.UNKNOWN > 0 || (profile === "cnsa2" && cnsa2CompliantCount < totalFindings)) {
    overallVerdict = "TRANSITION_IN_PROGRESS";
  } else {
    overallVerdict = "READY";
  }

  const cryptoAgility = evaluateCryptoAgility(findings);

  const result = {
    schemaVersion: 1,
    standards: PQC_STANDARDS_INFO,
    inputFormat: parsed.detectedFormat,
    profile,
    targetYear,
    summary: {
      totalFindings,
      overallVerdict,
      readinessScore,
      cnsa2CompliantCount,
      cnsa2ReadinessPct,
      nist8547CompliantCount,
      nist8547ReadinessPct,
      shorVulnerableCount,
      classicallyBrokenCount,
      groverOnlyCount,
      pqcOrHybridCount,
      unknownCount,
      riskCounts,
      cryptoAgility,
    },
    certificates: parsed.certRecords || [],
    warnings: parsed.warnings || [],
    findings,
  };

  result.cbom = buildCycloneDxCbom(result);
  result.markdownReport = formatPqcAuditMarkdown(result);
  return result;
}

export function pqcReadinessAuditRun(text, p = {}) {
  const outFmt = String(p?.outputFormat || "markdown").toLowerCase();
  if (!["markdown", "cbom", "json"].includes(outFmt)) {
    throw new Error(`Unsupported outputFormat '${outFmt}' (expected markdown | cbom | json)`);
  }

  const result = auditPqcReadiness(text, {
    inputFormat: p?.inputFormat || "auto",
    profile: p?.profile || "both",
    targetYear: p?.targetYear != null ? p.targetYear : 2030,
  });

  const cbomText = JSON.stringify(result.cbom, null, 2);
  let outputText;
  if (outFmt === "cbom") outputText = cbomText;
  else if (outFmt === "json") outputText = JSON.stringify(result, null, 2);
  else outputText = result.markdownReport;

  return {
    status: "ok",
    text: outputText,
    json: result,
    files: [
      {
        name: "pqc_readiness_report.md",
        mime: "text/markdown; charset=utf-8",
        bytes: TE.encode(result.markdownReport + "\n"),
      },
      {
        name: "pqc_readiness_cbom_1.6.cdx.json",
        mime: "application/vnd.cyclonedx+json; charset=utf-8",
        bytes: TE.encode(cbomText + "\n"),
      },
    ],
  };
}

// ============================================================
// Operation Registration
// ============================================================

register({
  id: "pqcReadinessAudit",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "analyze" },
  tags: ["domain:post-quantum", "domain:cryptography", "purpose:compliance", "purpose:analysis", "data:structured"],
  cat: "postQuantum",
  name: "PQC 迁移就绪度与 CBOM 合规审计",
  desc: "纯离线解析 CycloneDX 1.6 CBOM JSON、PEM X.509 证书/CSR/公钥与算法清单，按 NSA CNSA 2.0（2025/2027/2030/2033）、NIST IR 8547（Final, Oct 2026：2030 弃用 / 2035 禁用）与 2026-12 加速迁移基线映射经典/量子安全位、风险等级与密码敏捷度/数学家族多样性，并导出 Markdown 报告与 CycloneDX 1.6 CBOM JSON",
  params: [
    {
      key: "inputFormat",
      label: "输入格式",
      labelKey: "op.pqcReadinessAudit.param.inputFormat",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别（CBOM JSON / PEM / 算法清单）", labelKey: "op.pqcReadinessAudit.inputFormat.auto" },
        { value: "cbom", label: "CycloneDX 1.6 CBOM JSON", labelKey: "op.pqcReadinessAudit.inputFormat.cbom" },
        { value: "pem", label: "PEM 证书 / CSR / 公钥（支持多块）", labelKey: "op.pqcReadinessAudit.inputFormat.pem" },
        { value: "list", label: "纯文本算法清单 / TLS 套件列表", labelKey: "op.pqcReadinessAudit.inputFormat.list" },
      ],
    },
    {
      key: "profile",
      label: "合规基线",
      labelKey: "op.pqcReadinessAudit.param.profile",
      type: "select",
      default: "both",
      options: [
        { value: "both", label: "双标准联合审计（NSA CNSA 2.0 + NIST IR 8547）", labelKey: "op.pqcReadinessAudit.profile.both" },
        { value: "cnsa2", label: "NSA CNSA 2.0 严格基线（ML-KEM-1024 / ML-DSA-87 / AES-256 / SHA-384+）", labelKey: "op.pqcReadinessAudit.profile.cnsa2" },
        { value: "nist8547", label: "NIST IR 8547 (Final, Oct 2026) 商用基线", labelKey: "op.pqcReadinessAudit.profile.nist8547" },
        { value: "accelerated2027", label: "2026-12 加速迁移基线（ONCD/NSA/CISA 联合通报 + 2027 H1 优先）", labelKey: "op.pqcReadinessAudit.profile.accelerated2027" },
      ],
    },
    {
      key: "targetYear",
      label: "目标合规年份（2025–2045）",
      labelKey: "op.pqcReadinessAudit.param.targetYear",
      type: "number",
      default: 2030,
    },
    {
      key: "outputFormat",
      label: "主输出格式",
      labelKey: "op.pqcReadinessAudit.param.outputFormat",
      type: "select",
      default: "markdown",
      options: [
        { value: "markdown", label: "结构化 Markdown 审计报告", labelKey: "op.pqcReadinessAudit.outputFormat.markdown" },
        { value: "cbom", label: "CycloneDX 1.6 CBOM JSON 导出", labelKey: "op.pqcReadinessAudit.outputFormat.cbom" },
        { value: "json", label: "完整可机读审计 JSON", labelKey: "op.pqcReadinessAudit.outputFormat.json" },
      ],
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "report", source: "json", path: ["markdownReport"], format: "text", label: "Markdown 审计报告", labelKey: "op.pqcReadinessAudit.port.report" },
      { key: "cbom", source: "json", path: ["cbom"], format: "json", label: "CycloneDX 1.6 CBOM", labelKey: "op.pqcReadinessAudit.port.cbom" },
      { key: "summary", source: "json", path: ["summary"], format: "json", label: "合规就绪度摘要 JSON", labelKey: "op.pqcReadinessAudit.port.summary" },
      { key: "audit", source: "json", format: "json", label: "完整审计结果 JSON", labelKey: "op.pqcReadinessAudit.port.audit" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.pqcReadinessAudit.port.status" },
    ],
  },
  run: pqcReadinessAuditRun,
});
