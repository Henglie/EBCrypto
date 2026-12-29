/*
 * pqcProtocolRfcs.js — Post-Quantum Cryptography Protocol Wire Formats, Key/Signature
 * Encapsulation, and Validators across 8 Current IETF PQC RFCs + OpenSSH PQ Hybrid KEX.
 *
 * Standards & Authoritative References:
 *   1. RFC 9881 (October 2025): Internet X.509 Public Key Infrastructure -- Algorithm Identifiers
 *      for the Module-Lattice-Based Digital Signature Algorithm (ML-DSA) [NIST FIPS 204].
 *      OIDs: 2.16.840.1.101.3.4.3.{17,18,19}; SPKI & PKCS#8 OneAsymmetricKey (seed/expandedKey/both).
 *   2. RFC 9909 (December 2025): Internet X.509 Public Key Infrastructure -- Algorithm Identifiers
 *      for the Stateless Hash-Based Digital Signature Algorithm (SLH-DSA) [NIST FIPS 205].
 *      OIDs: 2.16.840.1.101.3.4.3.{20..31}; SPKI (2n B) & PKCS#8 raw OCTET STRING (4n B).
 *   3. RFC 9935 (March 2026): Internet X.509 Public Key Infrastructure - Algorithm Identifiers
 *      for the Module-Lattice-Based Key-Encapsulation Mechanism (ML-KEM) [NIST FIPS 203].
 *      OIDs: 2.16.840.1.101.3.4.4.{1,2,3}; SPKI & PKCS#8 OneAsymmetricKey (seed/expandedKey/both).
 *   4. RFC 9882 (October 2025): Use of the ML-DSA Signature Algorithm in the Cryptographic
 *      Message Syntax (CMS) [SignedData / SignerInfo / AlgorithmIdentifier / digest pairing].
 *   5. RFC 9936 (March 2026): Use of ML-KEM in the Cryptographic Message Syntax (CMS),
 *      building on RFC 9629 (August 2024): Using KEM Algorithms in CMS.
 *      Authoritative id-ori-kem OID: 1.2.840.113549.1.9.16.13.3 (RFC 9629 §4).
 *      (Note: 1.2.840.113549.1.9.16.3.18 is RFC 8103 id-alg-AEADChaCha20Poly1305 for content
 *      encryption, NOT id-ori-kem.)
 *   6. RFC 10082 (November 2026): Composite Module-Lattice-Based Digital Signature Algorithm
 *      (ML-DSA) for Use in the Cryptographic Message Syntax (CMS), companion to
 *      RFC 10073 (November 2026): Composite ML-DSA for Use in X.509 PKI.
 *      OIDs: 1.3.6.1.5.5.7.6.{37..54}; domain prefix "CompositeAlgorithmSignatures2025".
 *      Plus OpenSSH PQ Hybrid KEX wire framing:
 *      - RFC 10042 (August 2026): mlkem768x25519-sha256, mlkem768nistp256-sha256, mlkem1024nistp384-sha384
 *      - RFC 9941 (April 2026): sntrup761x25519-sha512 (@openssh.com)
 *   7. RFC 10024 (August 2026): Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms
 *      for TLS 1.3 [SecP256r1MLKEM768 (0x11EB), X25519MLKEM768 (0x11EC), SecP384r1MLKEM1024 (0x11ED)]
 *      and RFC 8446 §4.2.8 KeyShareEntry / KeyShareClientHello / KeyShareServerHello wire framing.
 *   8. RFC 9964 (May 2026): ML-DSA for JSON Object Signing and Encryption (JOSE) and CBOR Object
 *      Signing and Encryption (COSE) [AKP kty="AKP"/7, alg="ML-DSA-{44,65,87}"/-48/-49/-50,
 *      pub=-1, priv=-2 (32-byte seed ONLY), RFC 7638 JWK Thumbprint, JWS & COSE_Sign1].
 *
 * Architectural contract:
 *   - 100% pure JavaScript, zero UI / DOM / network / randomness dependencies.
 *   - Deterministic ASN.1 DER (ITU-T X.690), canonical CBOR (RFC 8949), TLS/SSH wire codecs.
 *   - All core parsers, validators, and builders are exported for standalone extraction.
 */

import { register } from "./registry.js";
import { mlkemKeyGenBytes } from "./mlkem.js";
import { mldsaKeyGenBytes, mldsaVerifyBytes } from "./mldsa.js";
import { slhdsaKeyGenBytes } from "./slhdsa.js";
import { sha256 } from "./lib/nobleGroups/hashes/sha2.js";

// ============================================================
// 0. Byte, Hex, Base64 / Base64url, PEM & Constant-Time Helpers
// ============================================================

const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const ENC = new TextEncoder();
const DEC_UTF8 = new TextDecoder("utf-8", { fatal: true });
const B64_STD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const B64_STD_IDX = new Int8Array(128).fill(-1);
const B64_URL_IDX = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) {
  B64_STD_IDX[B64_STD.charCodeAt(i)] = i;
  B64_URL_IDX[B64_URL.charCodeAt(i)] = i;
}

function bytesToHex(bytes) {
  const out = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = HEX2[bytes[i]];
  return out.join("");
}

function hexToBytesStrict(input, label = "hex") {
  if (input instanceof Uint8Array) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const s = String(input == null ? "" : input).trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!s) throw new Error(`${label} cannot be empty`);
  if (!/^[0-9a-fA-F]+$/.test(s)) throw new Error(`${label} contains non-hex characters`);
  if (s.length % 2 !== 0) throw new Error(`${label} hex length must be even (got ${s.length})`);
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function looksHex(text) {
  const s = String(text == null ? "" : text).trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  return s.length >= 2 && s.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(s);
}

function concatBytes(...parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function bytesToBase64(bytes, urlSafe = false) {
  const alpha = urlSafe ? B64_URL : B64_STD;
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const trip = (b0 << 16) | (b1 << 8) | b2;
    out += alpha[(trip >>> 18) & 63];
    out += alpha[(trip >>> 12) & 63];
    if (has1) out += alpha[(trip >>> 6) & 63];
    else if (!urlSafe) out += "=";
    if (has2) out += alpha[trip & 63];
    else if (!urlSafe) out += "=";
  }
  return out;
}

function base64ToBytesStrict(text, { urlSafe = false, allowPadding = !urlSafe } = {}) {
  const s = urlSafe ? String(text == null ? "" : text) : String(text == null ? "" : text).replace(/\s+/g, "");
  if (s.length === 0) return new Uint8Array(0);
  if (urlSafe && /[+/\s]/.test(s)) {
    throw new Error("base64url contains illegal standard-base64 or whitespace characters");
  }
  if (!allowPadding && s.includes("=")) {
    throw new Error("base64url must not contain '=' padding characters (RFC 7515 / RFC 9964)");
  }
  if (!urlSafe) {
    if (s.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) {
      throw new Error("Invalid standard Base64 encoding");
    }
  } else {
    if (s.length % 4 === 1 || !/^[A-Za-z0-9_-]*$/.test(s)) {
      throw new Error("Invalid Base64url encoding");
    }
  }
  const clean = s.replace(/=+$/, "");
  const pad = (4 - (clean.length % 4)) % 4;
  if (pad === 3) throw new Error("Invalid Base64/Base64url length");
  const idx = urlSafe ? B64_URL_IDX : B64_STD_IDX;
  const outLen = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(outLen);
  let pos = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const c2 = i + 2 < clean.length ? clean.charCodeAt(i + 2) : -1;
    const c3 = i + 3 < clean.length ? clean.charCodeAt(i + 3) : -1;
    const v0 = c0 < 128 ? idx[c0] : -1;
    const v1 = c1 < 128 ? idx[c1] : -1;
    const v2 = c2 === -1 ? 0 : (c2 < 128 ? idx[c2] : -1);
    const v3 = c3 === -1 ? 0 : (c3 < 128 ? idx[c3] : -1);
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) throw new Error("Invalid Base64 alphabet character");
    // Reject non-zero trailing canonical bits per RFC 4648 §3.5
    if (c2 === -1 && (v1 & 0x0f) !== 0) throw new Error("Non-canonical Base64 trailing bits");
    if (c2 !== -1 && c3 === -1 && (v2 & 0x03) !== 0) throw new Error("Non-canonical Base64 trailing bits");
    const trip = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[pos++] = (trip >>> 16) & 0xff;
    if (c2 !== -1) out[pos++] = (trip >>> 8) & 0xff;
    if (c3 !== -1) out[pos++] = trip & 0xff;
  }
  return out;
}

function derToPem(label, der) {
  const b64 = bytesToBase64(der, false);
  const lines = [];
  for (let i = 0; i < b64.length; i += 64) lines.push(b64.slice(i, i + 64));
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

function parsePemBlock(text) {
  const m = /-----BEGIN ([A-Z0-9 _-]+)-----([\s\S]*?)-----END \1-----/.exec(String(text || ""));
  if (!m) throw new Error("Invalid PEM block: missing matching BEGIN/END armor");
  const label = m[1].trim().toUpperCase();
  const der = base64ToBytesStrict(m[2], { urlSafe: false, allowPadding: true });
  if (!der.length) throw new Error(`PEM block "${label}" is empty`);
  return { label, der };
}

function resolveBinaryInput(input, rawBytes = null, label = "input") {
  if (rawBytes instanceof Uint8Array && rawBytes.length > 0) {
    const head = new TextDecoder("latin1").decode(rawBytes.subarray(0, Math.min(rawBytes.length, 64)));
    if (/-----BEGIN [A-Z0-9 _-]+-----/.test(head)) {
      const pem = parsePemBlock(new TextDecoder("utf-8", { fatal: false }).decode(rawBytes));
      return { bytes: pem.der, pemLabel: pem.label, encoding: "pem" };
    }
    return { bytes: rawBytes, pemLabel: null, encoding: "raw" };
  }
  if (input instanceof Uint8Array) return { bytes: input, pemLabel: null, encoding: "raw" };
  const s = String(input == null ? "" : input).trim();
  if (!s) throw new Error(`${label} is empty`);
  if (s.includes("-----BEGIN ")) {
    const pem = parsePemBlock(s);
    return { bytes: pem.der, pemLabel: pem.label, encoding: "pem" };
  }
  if (looksHex(s)) return { bytes: hexToBytesStrict(s, label), pemLabel: null, encoding: "hex" };
  return { bytes: base64ToBytesStrict(s, { urlSafe: false, allowPadding: true }), pemLabel: null, encoding: "base64" };
}

function u16BE(v) {
  if (!Number.isInteger(v) || v < 0 || v > 0xffff) throw new Error(`uint16 out of range: ${v}`);
  return new Uint8Array([(v >>> 8) & 0xff, v & 0xff]);
}

function u32BE(v) {
  if (!Number.isInteger(v) || v < 0 || v > 0xffffffff) throw new Error(`uint32 out of range: ${v}`);
  return new Uint8Array([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
}

function readU16BE(buf, off) {
  return (buf[off] << 8) | buf[off + 1];
}

function readU32BE(buf, off) {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

// ============================================================
// 1. Strict ASN.1 DER Codec (ITU-T X.690 §8 / §10)
// ============================================================

function derError(msg) {
  const err = new Error(`ASN.1 DER error: ${msg}`);
  err.code = "DER_ERROR";
  return err;
}

export function encodeDerLength(len) {
  if (!Number.isInteger(len) || len < 0) throw derError(`negative length: ${len}`);
  if (len < 0x80) return new Uint8Array([len]);
  const octets = [];
  let v = len;
  while (v > 0) {
    octets.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return new Uint8Array([0x80 | octets.length, ...octets]);
}

export function encodeDerTlv(tag, content) {
  const body = content instanceof Uint8Array ? content : new Uint8Array(content);
  const lenB = encodeDerLength(body.length);
  const out = new Uint8Array(1 + lenB.length + body.length);
  out[0] = tag;
  out.set(lenB, 1);
  out.set(body, 1 + lenB.length);
  return out;
}

export function encodeDerSeq(...children) {
  return encodeDerTlv(0x30, concatBytes(...children));
}

export function encodeDerSet(...children) {
  // X.690 §11.6: DER SET OF elements sorted by lexicographical order of encoded octets
  const sorted = [...children].sort((a, b) => {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return a.length - b.length;
  });
  return encodeDerTlv(0x31, concatBytes(...sorted));
}

export function encodeDerInteger(value) {
  const n = BigInt(value);
  if (n < 0n) throw derError("negative DER INTEGER not used in PQC protocol structures");
  if (n === 0n) return new Uint8Array([0x02, 0x01, 0x00]);
  const bytes = [];
  let v = n;
  while (v > 0n) {
    bytes.unshift(Number(v & 0xffn));
    v >>= 8n;
  }
  if (bytes[0] & 0x80) bytes.unshift(0x00);
  return encodeDerTlv(0x02, new Uint8Array(bytes));
}

export function encodeDerOctetString(bytes) {
  return encodeDerTlv(0x04, bytes);
}

export function encodeDerBitString(bytes, unusedBits = 0) {
  if (unusedBits < 0 || unusedBits > 7) throw derError(`invalid BIT STRING unusedBits=${unusedBits}`);
  const body = new Uint8Array(bytes.length + 1);
  body[0] = unusedBits;
  body.set(bytes, 1);
  return encodeDerTlv(0x03, body);
}

export function encodeDerOid(oidStr) {
  const parts = String(oidStr || "").trim().split(".").map((x) => {
    if (!/^\d+$/.test(x)) throw derError(`invalid OID arc "${x}" in "${oidStr}"`);
    return BigInt(x);
  });
  if (parts.length < 2) throw derError(`OID must have at least 2 arcs: "${oidStr}"`);
  if (parts[0] > 2n || (parts[0] < 2n && parts[1] >= 40n)) {
    throw derError(`invalid initial OID arcs: "${oidStr}"`);
  }
  const subs = [parts[0] * 40n + parts[1], ...parts.slice(2)];
  const out = [];
  for (const sub of subs) {
    if (sub === 0n) {
      out.push(0);
      continue;
    }
    const enc = [];
    let v = sub;
    while (v > 0n) {
      enc.unshift(Number(v & 0x7fn));
      v >>= 7n;
    }
    for (let i = 0; i < enc.length - 1; i++) enc[i] |= 0x80;
    out.push(...enc);
  }
  return encodeDerTlv(0x06, new Uint8Array(out));
}

export function encodeDerAlgIdNoParams(oidStr) {
  return encodeDerSeq(encodeDerOid(oidStr));
}

export function readDerTlv(buf, off, end) {
  if (off >= end) throw derError(`truncated TLV at offset ${off}`);
  const start = off;
  const tag = buf[off++];
  if ((tag & 0x1f) === 0x1f) throw derError(`high-tag form unsupported at offset ${start}`);
  if (off >= end) throw derError(`truncated length at offset ${start}`);
  const lenByte = buf[off++];
  let len;
  if ((lenByte & 0x80) === 0) {
    len = lenByte;
  } else {
    const n = lenByte & 0x7f;
    if (n === 0) throw derError(`indefinite length (0x80) forbidden in strict DER at offset ${start}`);
    if (n > 4) throw derError(`length field exceeds 4 bytes (${n}) at offset ${start}`);
    if (off + n > end) throw derError(`truncated multi-byte length at offset ${start}`);
    if (buf[off] === 0x00) throw derError(`non-minimal DER length (leading 0x00) at offset ${start}`);
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[off++];
    if (len < 0x80) throw derError(`non-minimal DER long-form length (${len} < 128) at offset ${start}`);
  }
  if (off + len > end) throw derError(`TLV length ${len} overruns boundary (${end - off} remaining) at offset ${start}`);
  return {
    tag,
    offset: start,
    start: off,
    end: off + len,
    next: off + len,
    value: buf.subarray(off, off + len),
    raw: buf.subarray(start, off + len),
  };
}

export function decodeDerOid(bytes) {
  if (!bytes || bytes.length === 0) throw derError("empty OID value");
  const subs = [];
  let v = 0n;
  let count = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (count === 0 && b === 0x80) throw derError("non-minimal OID subidentifier (leading 0x80)");
    v = (v << 7n) | BigInt(b & 0x7f);
    count++;
    if (count > 16) throw derError("OID subidentifier exceeds safe width");
    if ((b & 0x80) === 0) {
      subs.push(v);
      v = 0n;
      count = 0;
    }
  }
  if (count !== 0) throw derError("truncated OID base-128 VLQ");
  const first = subs[0];
  let a0, a1;
  if (first < 40n) { a0 = 0n; a1 = first; }
  else if (first < 80n) { a0 = 1n; a1 = first - 40n; }
  else { a0 = 2n; a1 = first - 80n; }
  return [a0.toString(), a1.toString(), ...subs.slice(1).map((x) => x.toString())].join(".");
}

export function decodeDerNonNegativeInt(bytes) {
  if (!bytes || bytes.length === 0) throw derError("empty INTEGER");
  if (bytes[0] & 0x80) throw derError("unexpected negative INTEGER");
  if (bytes.length >= 2 && bytes[0] === 0x00 && (bytes[1] & 0x80) === 0) {
    throw derError("non-minimal DER INTEGER (redundant leading 0x00)");
  }
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}

function readDerAlgId(buf, tlv, { requireAbsentParams = false, context = "AlgorithmIdentifier" } = {}) {
  if (tlv.tag !== 0x30) throw derError(`${context} must be SEQUENCE`);
  const oidTlv = readDerTlv(buf, tlv.start, tlv.end);
  if (oidTlv.tag !== 0x06) throw derError(`${context} first element must be OBJECT IDENTIFIER`);
  const oid = decodeDerOid(oidTlv.value);
  let hasParams = false;
  let paramsTlv = null;
  if (oidTlv.next < tlv.end) {
    hasParams = true;
    paramsTlv = readDerTlv(buf, oidTlv.next, tlv.end);
    if (paramsTlv.next !== tlv.end) throw derError(`${context} contains trailing elements after parameters`);
  }
  if (requireAbsentParams && hasParams) {
    const pDesc = paramsTlv.tag === 0x05 && paramsTlv.value.length === 0 ? "NULL (05 00)" : `tag 0x${HEX2[paramsTlv.tag]}`;
    throw derError(`${context} (${oid}) parameters MUST be absent, found ${pDesc}`);
  }
  return { oid, hasParams, paramsTlv, raw: tlv.raw };
}

// ============================================================
// 2. Authoritative IETF RFC Registries (OIDs, CodePoints, Lengths)
// ============================================================

export const PQC_PROTOCOL_RFCS = Object.freeze({
  RFC9881: Object.freeze({ number: 9881, date: "2025-10", title: "Internet X.509 Public Key Infrastructure -- Algorithm Identifiers for the Module-Lattice-Based Digital Signature Algorithm (ML-DSA)" }),
  RFC9882: Object.freeze({ number: 9882, date: "2025-10", title: "Use of the ML-DSA Signature Algorithm in the Cryptographic Message Syntax (CMS)" }),
  RFC9909: Object.freeze({ number: 9909, date: "2025-12", title: "Internet X.509 Public Key Infrastructure -- Algorithm Identifiers for the Stateless Hash-Based Digital Signature Algorithm (SLH-DSA)" }),
  RFC9935: Object.freeze({ number: 9935, date: "2026-03", title: "Internet X.509 Public Key Infrastructure - Algorithm Identifiers for the Module-Lattice-Based Key-Encapsulation Mechanism (ML-KEM)" }),
  RFC9936: Object.freeze({ number: 9936, date: "2026-03", title: "Use of ML-KEM in the Cryptographic Message Syntax (CMS)" }),
  RFC9629: Object.freeze({ number: 9629, date: "2024-08", title: "Using Key Encapsulation Mechanism (KEM) Algorithms in the Cryptographic Message Syntax (CMS)" }),
  RFC9941: Object.freeze({ number: 9941, date: "2026-04", title: "Secure Shell (SSH) Key Exchange Method Using Hybrid Streamlined NTRU Prime sntrup761 and X25519 with SHA-512: sntrup761x25519-sha512" }),
  RFC9964: Object.freeze({ number: 9964, date: "2026-05", title: "ML-DSA for JSON Object Signing and Encryption (JOSE) and CBOR Object Signing and Encryption (COSE)" }),
  RFC10024: Object.freeze({ number: 10024, date: "2026-08", title: "Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3" }),
  RFC10042: Object.freeze({ number: 10042, date: "2026-08", title: "Post-Quantum/Traditional Hybrid Key Exchange with the Module-Lattice-Based Key-Encapsulation Mechanism for Use in SSH" }),
  RFC10073: Object.freeze({ number: 10073, date: "2026-11", title: "Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for Use in X.509 Public Key Infrastructure" }),
  RFC10082: Object.freeze({ number: 10082, date: "2026-11", title: "Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for Use in the Cryptographic Message Syntax (CMS)" }),
});

// RFC 9881 — ML-DSA (FIPS 204)
export const RFC9881_MLDSA_SPECS = Object.freeze([
  Object.freeze({ alg: "ML-DSA-44", set: "44", oidName: "id-ml-dsa-44", oid: "2.16.840.1.101.3.4.3.17", rfc: "RFC 9881", fips: "FIPS 204", pkLen: 1312, skLen: 2560, seedLen: 32, sigLen: 2420, coseAlg: -48, nistLevel: 2 }),
  Object.freeze({ alg: "ML-DSA-65", set: "65", oidName: "id-ml-dsa-65", oid: "2.16.840.1.101.3.4.3.18", rfc: "RFC 9881", fips: "FIPS 204", pkLen: 1952, skLen: 4032, seedLen: 32, sigLen: 3309, coseAlg: -49, nistLevel: 3 }),
  Object.freeze({ alg: "ML-DSA-87", set: "87", oidName: "id-ml-dsa-87", oid: "2.16.840.1.101.3.4.3.19", rfc: "RFC 9881", fips: "FIPS 204", pkLen: 2592, skLen: 4896, seedLen: 32, sigLen: 4627, coseAlg: -50, nistLevel: 5 }),
]);

// RFC 9909 — SLH-DSA all 12 OIDs (FIPS 205 Table 2)
export const RFC9909_SLHDSA_SPECS = Object.freeze([
  Object.freeze({ alg: "SLH-DSA-SHA2-128s",  set: "SHA2-128s",  oidName: "id-slh-dsa-sha2-128s",  oid: "2.16.840.1.101.3.4.3.20", rfc: "RFC 9909", fips: "FIPS 205", n: 16, pkLen: 32, skLen: 64,  sigLen: 7856 }),
  Object.freeze({ alg: "SLH-DSA-SHA2-128f",  set: "SHA2-128f",  oidName: "id-slh-dsa-sha2-128f",  oid: "2.16.840.1.101.3.4.3.21", rfc: "RFC 9909", fips: "FIPS 205", n: 16, pkLen: 32, skLen: 64,  sigLen: 17088 }),
  Object.freeze({ alg: "SLH-DSA-SHA2-192s",  set: "SHA2-192s",  oidName: "id-slh-dsa-sha2-192s",  oid: "2.16.840.1.101.3.4.3.22", rfc: "RFC 9909", fips: "FIPS 205", n: 24, pkLen: 48, skLen: 96,  sigLen: 16224 }),
  Object.freeze({ alg: "SLH-DSA-SHA2-192f",  set: "SHA2-192f",  oidName: "id-slh-dsa-sha2-192f",  oid: "2.16.840.1.101.3.4.3.23", rfc: "RFC 9909", fips: "FIPS 205", n: 24, pkLen: 48, skLen: 96,  sigLen: 35664 }),
  Object.freeze({ alg: "SLH-DSA-SHA2-256s",  set: "SHA2-256s",  oidName: "id-slh-dsa-sha2-256s",  oid: "2.16.840.1.101.3.4.3.24", rfc: "RFC 9909", fips: "FIPS 205", n: 32, pkLen: 64, skLen: 128, sigLen: 29792 }),
  Object.freeze({ alg: "SLH-DSA-SHA2-256f",  set: "SHA2-256f",  oidName: "id-slh-dsa-sha2-256f",  oid: "2.16.840.1.101.3.4.3.25", rfc: "RFC 9909", fips: "FIPS 205", n: 32, pkLen: 64, skLen: 128, sigLen: 49856 }),
  Object.freeze({ alg: "SLH-DSA-SHAKE-128s", set: "SHAKE-128s", oidName: "id-slh-dsa-shake-128s", oid: "2.16.840.1.101.3.4.3.26", rfc: "RFC 9909", fips: "FIPS 205", n: 16, pkLen: 32, skLen: 64,  sigLen: 7856 }),
  Object.freeze({ alg: "SLH-DSA-SHAKE-128f", set: "SHAKE-128f", oidName: "id-slh-dsa-shake-128f", oid: "2.16.840.1.101.3.4.3.27", rfc: "RFC 9909", fips: "FIPS 205", n: 16, pkLen: 32, skLen: 64,  sigLen: 17088 }),
  Object.freeze({ alg: "SLH-DSA-SHAKE-192s", set: "SHAKE-192s", oidName: "id-slh-dsa-shake-192s", oid: "2.16.840.1.101.3.4.3.28", rfc: "RFC 9909", fips: "FIPS 205", n: 24, pkLen: 48, skLen: 96,  sigLen: 16224 }),
  Object.freeze({ alg: "SLH-DSA-SHAKE-192f", set: "SHAKE-192f", oidName: "id-slh-dsa-shake-192f", oid: "2.16.840.1.101.3.4.3.29", rfc: "RFC 9909", fips: "FIPS 205", n: 24, pkLen: 48, skLen: 96,  sigLen: 35664 }),
  Object.freeze({ alg: "SLH-DSA-SHAKE-256s", set: "SHAKE-256s", oidName: "id-slh-dsa-shake-256s", oid: "2.16.840.1.101.3.4.3.30", rfc: "RFC 9909", fips: "FIPS 205", n: 32, pkLen: 64, skLen: 128, sigLen: 29792 }),
  Object.freeze({ alg: "SLH-DSA-SHAKE-256f", set: "SHAKE-256f", oidName: "id-slh-dsa-shake-256f", oid: "2.16.840.1.101.3.4.3.31", rfc: "RFC 9909", fips: "FIPS 205", n: 32, pkLen: 64, skLen: 128, sigLen: 49856 }),
]);

// RFC 9935 — ML-KEM (FIPS 203)
export const RFC9935_MLKEM_SPECS = Object.freeze([
  Object.freeze({ alg: "ML-KEM-512",  set: "512",  oidName: "id-alg-ml-kem-512",  oid: "2.16.840.1.101.3.4.4.1", rfc: "RFC 9935", fips: "FIPS 203", pkLen: 800,  skLen: 1632, seedLen: 64, ctLen: 768,  minKekBytes: 16 }),
  Object.freeze({ alg: "ML-KEM-768",  set: "768",  oidName: "id-alg-ml-kem-768",  oid: "2.16.840.1.101.3.4.4.2", rfc: "RFC 9935", fips: "FIPS 203", pkLen: 1184, skLen: 2400, seedLen: 64, ctLen: 1088, minKekBytes: 32 }),
  Object.freeze({ alg: "ML-KEM-1024", set: "1024", oidName: "id-alg-ml-kem-1024", oid: "2.16.840.1.101.3.4.4.3", rfc: "RFC 9935", fips: "FIPS 203", pkLen: 1568, skLen: 3168, seedLen: 64, ctLen: 1568, minKekBytes: 32 }),
]);

// CMS & Digest / KDF / Key-Wrap Authoritative OIDs
export const CMS_OIDS = Object.freeze({
  idData: "1.2.840.113549.1.7.1",
  idSignedData: "1.2.840.113549.1.7.2",
  idEnvelopedData: "1.2.840.113549.1.7.3",
  idAuthEnvelopedData: "1.2.840.113549.1.9.16.1.23",
  idOriKem: "1.2.840.113549.1.9.16.13.3", // RFC 9629 §4 / RFC 9936
  idAlgAeadChaCha20Poly1305: "1.2.840.113549.1.9.16.3.18", // RFC 8103 (NOT id-ori-kem!)
  idAlgHkdfWithSha256: "1.2.840.113549.1.9.16.3.28", // RFC 8619 / RFC 9936 MUST
  idAlgHkdfWithSha384: "1.2.840.113549.1.9.16.3.29",
  idAlgHkdfWithSha512: "1.2.840.113549.1.9.16.3.30",
  idKmac128: "2.16.840.1.101.3.4.2.19",
  idKmac256: "2.16.840.1.101.3.4.2.20",
  idAes128Wrap: "2.16.840.1.101.3.4.1.5",
  idAes192Wrap: "2.16.840.1.101.3.4.1.25",
  idAes256Wrap: "2.16.840.1.101.3.4.1.45",
  idAes128WrapPad: "2.16.840.1.101.3.4.1.8",
  idAes192WrapPad: "2.16.840.1.101.3.4.1.28",
  idAes256WrapPad: "2.16.840.1.101.3.4.1.48",
  idAes128Cbc: "2.16.840.1.101.3.4.1.2",
  idAes128Gcm: "2.16.840.1.101.3.4.1.6",
  idAes256Cbc: "2.16.840.1.101.3.4.1.42",
  idAes256Gcm: "2.16.840.1.101.3.4.1.46",
  idSha256: "2.16.840.1.101.3.4.2.1",
  idSha384: "2.16.840.1.101.3.4.2.2",
  idSha512: "2.16.840.1.101.3.4.2.3",
  idSha3_256: "2.16.840.1.101.3.4.2.8",
  idSha3_384: "2.16.840.1.101.3.4.2.9",
  idSha3_512: "2.16.840.1.101.3.4.2.10",
  idShake128: "2.16.840.1.101.3.4.2.11",
  idShake256: "2.16.840.1.101.3.4.2.12",
  idMd5: "1.2.840.113549.2.5",
  idSha1: "1.3.14.3.2.26",
  idContentType: "1.2.840.113549.1.9.3",
  idMessageDigest: "1.2.840.113549.1.9.4",
  idModCompositeMldsaCms2026: "1.2.840.113549.1.9.16.0.88", // RFC 10082 ASN.1 module OID
});

const DIGEST_INFO = Object.freeze({
  [CMS_OIDS.idSha256]: { name: "SHA-256", oidName: "id-sha256", bits: 256, collisionBits: 128 },
  [CMS_OIDS.idSha384]: { name: "SHA-384", oidName: "id-sha384", bits: 384, collisionBits: 192 },
  [CMS_OIDS.idSha512]: { name: "SHA-512", oidName: "id-sha512", bits: 512, collisionBits: 256 },
  [CMS_OIDS.idSha3_256]: { name: "SHA3-256", oidName: "id-sha3-256", bits: 256, collisionBits: 128 },
  [CMS_OIDS.idSha3_384]: { name: "SHA3-384", oidName: "id-sha3-384", bits: 384, collisionBits: 192 },
  [CMS_OIDS.idSha3_512]: { name: "SHA3-512", oidName: "id-sha3-512", bits: 512, collisionBits: 256 },
  [CMS_OIDS.idShake128]: { name: "SHAKE128", oidName: "id-shake128", bits: 256, collisionBits: 128 },
  [CMS_OIDS.idShake256]: { name: "SHAKE256", oidName: "id-shake256", bits: 512, collisionBits: 256 },
  [CMS_OIDS.idSha1]: { name: "SHA-1 (deprecated)", oidName: "id-sha1", bits: 160, collisionBits: 63, weak: true },
  [CMS_OIDS.idMd5]: { name: "MD5 (broken)", oidName: "md5", bits: 128, collisionBits: 18, weak: true },
});

const KDF_INFO = Object.freeze({
  [CMS_OIDS.idAlgHkdfWithSha256]: { name: "HKDF-SHA-256", oidName: "id-alg-hkdf-with-sha256", rfc: "RFC 8619 / RFC 9936", paramsMustBeAbsent: true },
  [CMS_OIDS.idAlgHkdfWithSha384]: { name: "HKDF-SHA-384", oidName: "id-alg-hkdf-with-sha384", rfc: "RFC 8619", paramsMustBeAbsent: true },
  [CMS_OIDS.idAlgHkdfWithSha512]: { name: "HKDF-SHA-512", oidName: "id-alg-hkdf-with-sha512", rfc: "RFC 8619", paramsMustBeAbsent: true },
  [CMS_OIDS.idKmac128]: { name: "KMAC128", oidName: "id-kmac128", rfc: "NIST SP 800-185", paramsMustBeAbsent: false },
  [CMS_OIDS.idKmac256]: { name: "KMAC256", oidName: "id-kmac256", rfc: "NIST SP 800-185", paramsMustBeAbsent: false },
});

const WRAP_INFO = Object.freeze({
  [CMS_OIDS.idAes128Wrap]: { name: "AES-128-WRAP", oidName: "id-aes128-wrap", kekBytes: 16, minWrapped: 24, blockAligned: 8, paramsMustBeAbsent: true },
  [CMS_OIDS.idAes192Wrap]: { name: "AES-192-WRAP", oidName: "id-aes192-wrap", kekBytes: 24, minWrapped: 24, blockAligned: 8, paramsMustBeAbsent: true },
  [CMS_OIDS.idAes256Wrap]: { name: "AES-256-WRAP", oidName: "id-aes256-wrap", kekBytes: 32, minWrapped: 24, blockAligned: 8, paramsMustBeAbsent: true },
  [CMS_OIDS.idAes128WrapPad]: { name: "AES-128-WRAP-PAD", oidName: "id-aes128-wrap-pad", kekBytes: 16, minWrapped: 16, blockAligned: 8, paramsMustBeAbsent: true },
  [CMS_OIDS.idAes192WrapPad]: { name: "AES-192-WRAP-PAD", oidName: "id-aes192-wrap-pad", kekBytes: 24, minWrapped: 16, blockAligned: 8, paramsMustBeAbsent: true },
  [CMS_OIDS.idAes256WrapPad]: { name: "AES-256-WRAP-PAD", oidName: "id-aes256-wrap-pad", kekBytes: 32, minWrapped: 16, blockAligned: 8, paramsMustBeAbsent: true },
});

const CONTENT_ENC_INFO = Object.freeze({
  [CMS_OIDS.idAes128Cbc]: { name: "AES-128-CBC", rfc: "RFC 3565" },
  [CMS_OIDS.idAes128Gcm]: { name: "AES-128-GCM", rfc: "RFC 5084" },
  [CMS_OIDS.idAes256Cbc]: { name: "AES-256-CBC", rfc: "RFC 3565" },
  [CMS_OIDS.idAes256Gcm]: { name: "AES-256-GCM", rfc: "RFC 5084" },
  [CMS_OIDS.idAlgAeadChaCha20Poly1305]: { name: "AEAD-ChaCha20-Poly1305", rfc: "RFC 8103" },
});

// RFC 10073 & RFC 10082 — All 18 Composite ML-DSA IANA PKIX OIDs (1.3.6.1.5.5.7.6.37..54)
export const COMPOSITE_MLDSA_DOMAIN_PREFIX = "CompositeAlgorithmSignatures2025";

export const RFC10082_COMPOSITE_SPECS = Object.freeze([
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.37", oidName: "id-MLDSA44-RSA2048-PSS-SHA256",       mldsa: "ML-DSA-44", trad: "RSA2048-PSS",           tradKind: "rsa",   tradSigLen: 256, tradPkKind: "der",    digestOid: CMS_OIDS.idSha256,   digestName: "SHA-256" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.38", oidName: "id-MLDSA44-RSA2048-PKCS15-SHA256",    mldsa: "ML-DSA-44", trad: "RSA2048-PKCS15",        tradKind: "rsa",   tradSigLen: 256, tradPkKind: "der",    digestOid: CMS_OIDS.idSha256,   digestName: "SHA-256" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.39", oidName: "id-MLDSA44-Ed25519-SHA512",           mldsa: "ML-DSA-44", trad: "Ed25519",               tradKind: "ed",    tradSigLen: 64,  tradPkLen: 32,        digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.40", oidName: "id-MLDSA44-ECDSA-P256-SHA256",        mldsa: "ML-DSA-44", trad: "ECDSA-P256",            tradKind: "ecdsa", tradSigLen: null, tradPkLen: 65,       digestOid: CMS_OIDS.idSha256,   digestName: "SHA-256" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.41", oidName: "id-MLDSA65-RSA3072-PSS-SHA512",       mldsa: "ML-DSA-65", trad: "RSA3072-PSS",           tradKind: "rsa",   tradSigLen: 384, tradPkKind: "der",    digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.42", oidName: "id-MLDSA65-RSA3072-PKCS15-SHA512",    mldsa: "ML-DSA-65", trad: "RSA3072-PKCS15",        tradKind: "rsa",   tradSigLen: 384, tradPkKind: "der",    digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.43", oidName: "id-MLDSA65-RSA4096-PSS-SHA512",       mldsa: "ML-DSA-65", trad: "RSA4096-PSS",           tradKind: "rsa",   tradSigLen: 512, tradPkKind: "der",    digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.44", oidName: "id-MLDSA65-RSA4096-PKCS15-SHA512",    mldsa: "ML-DSA-65", trad: "RSA4096-PKCS15",        tradKind: "rsa",   tradSigLen: 512, tradPkKind: "der",    digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.45", oidName: "id-MLDSA65-ECDSA-P256-SHA512",        mldsa: "ML-DSA-65", trad: "ECDSA-P256",            tradKind: "ecdsa", tradSigLen: null, tradPkLen: 65,       digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.46", oidName: "id-MLDSA65-ECDSA-P384-SHA512",        mldsa: "ML-DSA-65", trad: "ECDSA-P384",            tradKind: "ecdsa", tradSigLen: null, tradPkLen: 97,       digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.47", oidName: "id-MLDSA65-ECDSA-brainpoolP256r1-SHA512", mldsa: "ML-DSA-65", trad: "ECDSA-brainpoolP256r1", tradKind: "ecdsa", tradSigLen: null, tradPkLen: 65, digestOid: CMS_OIDS.idSha512, digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.48", oidName: "id-MLDSA65-Ed25519-SHA512",           mldsa: "ML-DSA-65", trad: "Ed25519",               tradKind: "ed",    tradSigLen: 64,  tradPkLen: 32,        digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.49", oidName: "id-MLDSA87-ECDSA-P384-SHA512",        mldsa: "ML-DSA-87", trad: "ECDSA-P384",            tradKind: "ecdsa", tradSigLen: null, tradPkLen: 97,       digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.50", oidName: "id-MLDSA87-ECDSA-brainpoolP384r1-SHA512", mldsa: "ML-DSA-87", trad: "ECDSA-brainpoolP384r1", tradKind: "ecdsa", tradSigLen: null, tradPkLen: 97, digestOid: CMS_OIDS.idSha512, digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.51", oidName: "id-MLDSA87-Ed448-SHAKE256",           mldsa: "ML-DSA-87", trad: "Ed448",                 tradKind: "ed",    tradSigLen: 114, tradPkLen: 57,        digestOid: CMS_OIDS.idShake256, digestName: "SHAKE256" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.52", oidName: "id-MLDSA87-RSA3072-PSS-SHA512",       mldsa: "ML-DSA-87", trad: "RSA3072-PSS",           tradKind: "rsa",   tradSigLen: 384, tradPkKind: "der",    digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.53", oidName: "id-MLDSA87-RSA4096-PSS-SHA512",       mldsa: "ML-DSA-87", trad: "RSA4096-PSS",           tradKind: "rsa",   tradSigLen: 512, tradPkKind: "der",    digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
  Object.freeze({ oid: "1.3.6.1.5.5.7.6.54", oidName: "id-MLDSA87-ECDSA-P521-SHA512",        mldsa: "ML-DSA-87", trad: "ECDSA-P521",            tradKind: "ecdsa", tradSigLen: null, tradPkLen: 133,      digestOid: CMS_OIDS.idSha512,   digestName: "SHA-512" }),
]);

// RFC 10024 — TLS 1.3 Hybrid KEM Groups
export const RFC10024_TLS_GROUPS = Object.freeze({
  0x11eb: Object.freeze({
    codepoint: 0x11eb, codepointHex: "0x11EB", name: "SecP256r1MLKEM768", rfc: "RFC 10024",
    mlkemFirst: false, mlkemAlg: "ML-KEM-768", ecAlg: "SecP256r1",
    mlkemEkLen: 1184, mlkemCtLen: 1088, ecPubLen: 65, ecPrefix: 0x04,
    clientShareLen: 1249, serverShareLen: 1153, sharedSecretLen: 64,
    order: "SecP256r1 || ML-KEM-768",
  }),
  0x11ec: Object.freeze({
    codepoint: 0x11ec, codepointHex: "0x11EC", name: "X25519MLKEM768", rfc: "RFC 10024",
    mlkemFirst: true, mlkemAlg: "ML-KEM-768", ecAlg: "X25519",
    mlkemEkLen: 1184, mlkemCtLen: 1088, ecPubLen: 32, ecPrefix: null,
    clientShareLen: 1216, serverShareLen: 1120, sharedSecretLen: 64,
    order: "ML-KEM-768 || X25519",
  }),
  0x11ed: Object.freeze({
    codepoint: 0x11ed, codepointHex: "0x11ED", name: "SecP384r1MLKEM1024", rfc: "RFC 10024",
    mlkemFirst: false, mlkemAlg: "ML-KEM-1024", ecAlg: "SecP384r1",
    mlkemEkLen: 1568, mlkemCtLen: 1568, ecPubLen: 97, ecPrefix: 0x04,
    clientShareLen: 1665, serverShareLen: 1665, sharedSecretLen: 80,
    order: "SecP384r1 || ML-KEM-1024",
  }),
});

// OpenSSH PQ Hybrid KEX — RFC 10042 (ML-KEM) & RFC 9941 (sntrup761)
// Note: In RFC 10042 & RFC 9941, the PQ component ALWAYS comes FIRST (PQ || Classical).
export const OPENSSH_PQ_KEX_METHODS = Object.freeze({
  "mlkem768x25519-sha256": Object.freeze({
    method: "mlkem768x25519-sha256", rfc: "RFC 10042", hash: "SHA-256",
    pqAlg: "ML-KEM-768", pqIsMlkem: true, ecAlg: "X25519", ecPrefix: null,
    pqClientLen: 1184, pqServerLen: 1088, ecLen: 32,
    clientLen: 1216, serverLen: 1120,
    initMsgType: 30, replyMsgType: 31, initMsgName: "SSH_MSG_KEX_HYBRID_INIT", replyMsgName: "SSH_MSG_KEX_HYBRID_REPLY",
    order: "ML-KEM-768 || X25519",
  }),
  "mlkem768nistp256-sha256": Object.freeze({
    method: "mlkem768nistp256-sha256", rfc: "RFC 10042", hash: "SHA-256",
    pqAlg: "ML-KEM-768", pqIsMlkem: true, ecAlg: "NIST P-256", ecPrefix: 0x04,
    pqClientLen: 1184, pqServerLen: 1088, ecLen: 65,
    clientLen: 1249, serverLen: 1153,
    initMsgType: 30, replyMsgType: 31, initMsgName: "SSH_MSG_KEX_HYBRID_INIT", replyMsgName: "SSH_MSG_KEX_HYBRID_REPLY",
    order: "ML-KEM-768 || NIST P-256",
  }),
  "mlkem1024nistp384-sha384": Object.freeze({
    method: "mlkem1024nistp384-sha384", rfc: "RFC 10042", hash: "SHA-384",
    pqAlg: "ML-KEM-1024", pqIsMlkem: true, ecAlg: "NIST P-384", ecPrefix: 0x04,
    pqClientLen: 1568, pqServerLen: 1568, ecLen: 97,
    clientLen: 1665, serverLen: 1665,
    initMsgType: 30, replyMsgType: 31, initMsgName: "SSH_MSG_KEX_HYBRID_INIT", replyMsgName: "SSH_MSG_KEX_HYBRID_REPLY",
    order: "ML-KEM-1024 || NIST P-384",
  }),
  "sntrup761x25519-sha512": Object.freeze({
    method: "sntrup761x25519-sha512", rfc: "RFC 9941", hash: "SHA-512",
    pqAlg: "sntrup761", pqIsMlkem: false, ecAlg: "X25519", ecPrefix: null,
    pqClientLen: 1158, pqServerLen: 1039, ecLen: 32,
    clientLen: 1190, serverLen: 1071,
    initMsgType: 30, replyMsgType: 31, initMsgName: "SSH_MSG_KEX_ECDH_INIT", replyMsgName: "SSH_MSG_KEX_ECDH_REPLY",
    order: "sntrup761 || X25519",
  }),
});

// Lookup Indexes
const MLDSA_BY_OID = new Map(RFC9881_MLDSA_SPECS.map((s) => [s.oid, s]));
const MLDSA_BY_ALG = new Map(RFC9881_MLDSA_SPECS.map((s) => [s.alg.toLowerCase(), s]));
const MLDSA_BY_COSE = new Map(RFC9881_MLDSA_SPECS.map((s) => [s.coseAlg, s]));
const SLHDSA_BY_OID = new Map(RFC9909_SLHDSA_SPECS.map((s) => [s.oid, s]));
const SLHDSA_BY_ALG = new Map(RFC9909_SLHDSA_SPECS.map((s) => [s.alg.toLowerCase(), s]));
const MLKEM_BY_OID = new Map(RFC9935_MLKEM_SPECS.map((s) => [s.oid, s]));
const MLKEM_BY_ALG = new Map(RFC9935_MLKEM_SPECS.map((s) => [s.alg.toLowerCase(), s]));
const COMPOSITE_BY_OID = new Map(RFC10082_COMPOSITE_SPECS.map((s) => [s.oid, s]));
const COMPOSITE_BY_NAME = new Map(RFC10082_COMPOSITE_SPECS.map((s) => [s.oidName.toLowerCase(), s]));

function lookupX509SpecByAlg(algName) {
  const k = String(algName || "").trim().toLowerCase();
  return MLDSA_BY_ALG.get(k) || SLHDSA_BY_ALG.get(k) || MLKEM_BY_ALG.get(k) || COMPOSITE_BY_NAME.get(k) || null;
}

function lookupX509SpecByOid(oid) {
  return MLDSA_BY_OID.get(oid) || SLHDSA_BY_OID.get(oid) || MLKEM_BY_OID.get(oid) || COMPOSITE_BY_OID.get(oid) || null;
}

// FIPS 203 §7.2 ML-KEM encapsulation key modulus validation (all 12-bit coefficients < 3329)
function assertValidMlkemEkModulus(ekBytes, expectedLen) {
  if (ekBytes.length !== expectedLen) {
    throw new Error(`ML-KEM encapsulation key length mismatch: expected ${expectedLen} B, got ${ekBytes.length} B`);
  }
  const polyBytes = expectedLen - 32;
  for (let off = 0; off < polyBytes; off += 3) {
    const b0 = ekBytes[off];
    const b1 = ekBytes[off + 1];
    const b2 = ekBytes[off + 2];
    const c0 = b0 | ((b1 & 0x0f) << 8);
    const c1 = (b1 >> 4) | (b2 << 4);
    if (c0 >= 3329 || c1 >= 3329) {
      throw new Error(`FIPS 203 §7.2 ML-KEM encapsulation key modulus check failed (12-bit coefficient >= 3329 at byte ${off})`);
    }
  }
}

// ============================================================
// 3. RFC 9881 (ML-DSA), RFC 9909 (SLH-DSA), RFC 9935 (ML-KEM),
//    and RFC 10073 (Composite ML-DSA) X.509 SPKI & PKCS#8 Codec
// ============================================================

function encodeSpkiCommon(oid, rawPk) {
  const der = encodeDerSeq(encodeDerAlgIdNoParams(oid), encodeDerBitString(rawPk, 0));
  return { der, pem: derToPem("PUBLIC KEY", der) };
}

function encodePkcs8Common(oid, privateKeyPayload, { version = 0, publicKey = null } = {}) {
  const fields = [
    encodeDerInteger(publicKey ? 1 : version),
    encodeDerAlgIdNoParams(oid),
    encodeDerOctetString(privateKeyPayload),
  ];
  if (publicKey) {
    // RFC 5958 OneAsymmetricKey: publicKey [1] IMPLICIT BIT STRING (tag 0x81)
    const bs = new Uint8Array(publicKey.length + 1);
    bs[0] = 0x00;
    bs.set(publicKey, 1);
    fields.push(encodeDerTlv(0x81, bs));
  }
  const der = encodeDerSeq(...fields);
  return { der, pem: derToPem("PRIVATE KEY", der) };
}

// ---- 3.1 RFC 9881 (ML-DSA) ----

export function encodeMlDsaSpkiDer(alg, pkInput) {
  const spec = MLDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9881 ML-DSA algorithm: ${alg}`);
  const pk = hexToBytesStrict(pkInput, `${spec.alg} public key`);
  if (pk.length !== spec.pkLen) {
    throw new Error(`${spec.alg} public key must be ${spec.pkLen} B, got ${pk.length} B`);
  }
  return { ...encodeSpkiCommon(spec.oid, pk), spec, rawPk: pk };
}

export function encodeMlDsaPkcs8Der(alg, { seed = null, expanded = null, form = "seed", includePublicKey = false } = {}) {
  const spec = MLDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9881 ML-DSA algorithm: ${alg}`);
  const seedB = seed != null ? hexToBytesStrict(seed, `${spec.alg} seed`) : null;
  let expB = expanded != null ? hexToBytesStrict(expanded, `${spec.alg} expandedKey`) : null;
  let derivedPk = null;

  if (seedB) {
    if (seedB.length !== spec.seedLen) throw new Error(`${spec.alg} seed must be ${spec.seedLen} B, got ${seedB.length} B`);
    const kg = mldsaKeyGenBytes(spec.set, seedB);
    derivedPk = kg.pk;
    if (expB) {
      if (expB.length !== spec.skLen) throw new Error(`${spec.alg} expandedKey must be ${spec.skLen} B, got ${expB.length} B`);
      if (!bytesEqual(kg.sk, expB)) throw new Error(`${spec.alg} seed and expandedKey are inconsistent (RFC 9881 §6)`);
    } else if (form === "expanded" || form === "both") {
      expB = kg.sk;
    }
  } else if (expB) {
    if (expB.length !== spec.skLen) throw new Error(`${spec.alg} expandedKey must be ${spec.skLen} B, got ${expB.length} B`);
    if (form === "seed" || form === "both") {
      throw new Error(`${spec.alg} form="${form}" requires 32-byte seed (cannot recover seed from expandedKey)`);
    }
  } else {
    throw new Error(`${spec.alg} PKCS#8 encoding requires seed or expandedKey`);
  }

  let inner;
  if (form === "seed") inner = encodeDerTlv(0x80, seedB); // [0] IMPLICIT OCTET STRING (SIZE 32)
  else if (form === "expanded") inner = encodeDerOctetString(expB); // OCTET STRING (SIZE skLen)
  else if (form === "both") inner = encodeDerSeq(encodeDerOctetString(seedB), encodeDerOctetString(expB));
  else throw new Error(`Unknown RFC 9881 private key form: ${form} (expected seed | expanded | both)`);

  const pubOpt = includePublicKey && derivedPk ? derivedPk : null;
  return { ...encodePkcs8Common(spec.oid, inner, { publicKey: pubOpt }), spec, form, seed: seedB, expanded: expB, derivedPk };
}

// ---- 3.2 RFC 9909 (SLH-DSA all 12 OIDs) ----

export function encodeSlhDsaSpkiDer(alg, pkInput) {
  const spec = SLHDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9909 SLH-DSA algorithm: ${alg}`);
  const pk = hexToBytesStrict(pkInput, `${spec.alg} public key`);
  if (pk.length !== spec.pkLen) {
    throw new Error(`${spec.alg} public key must be ${spec.pkLen} B (2n, n=${spec.n}), got ${pk.length} B`);
  }
  return { ...encodeSpkiCommon(spec.oid, pk), spec, rawPk: pk };
}

export function encodeSlhDsaPkcs8Der(alg, skOrSeedInput, { includePublicKey = false, verifyRoot = false } = {}) {
  const spec = SLHDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9909 SLH-DSA algorithm: ${alg}`);
  const inp = hexToBytesStrict(skOrSeedInput, `${spec.alg} private key or 3n seed`);
  let sk;
  if (inp.length === 3 * spec.n) {
    // Derive full 4n-byte FIPS 205 private key from 3n-byte seed (SK.seed || SK.prf || PK.seed)
    const kg = slhdsaKeyGenBytes(spec.set, bytesToHex(inp));
    sk = kg.sk;
  } else if (inp.length === spec.skLen) {
    sk = inp;
    if (verifyRoot) {
      const kg = slhdsaKeyGenBytes(spec.set, bytesToHex(sk.subarray(0, 3 * spec.n)));
      if (!bytesEqual(kg.pk, sk.subarray(2 * spec.n, 4 * spec.n))) {
        throw new Error(`RFC 9909 ${spec.alg} PK.root does not match SK.seed||SK.prf||PK.seed`);
      }
    }
  } else {
    throw new Error(`${spec.alg} private key must be ${spec.skLen} B (4n) or ${3 * spec.n} B (3n seed), got ${inp.length} B`);
  }
  const derivedPk = sk.subarray(2 * spec.n, 4 * spec.n); // PK.seed || PK.root
  // RFC 9909 §5 / Appendix C.2: raw 4n bytes directly inside OneAsymmetricKey.privateKey OCTET STRING
  return {
    ...encodePkcs8Common(spec.oid, sk, { publicKey: includePublicKey ? derivedPk : null }),
    spec,
    rawSk: sk,
    derivedPk,
  };
}

// ---- 3.3 RFC 9935 (ML-KEM) ----

export function encodeMlKemSpkiDer(alg, ekInput) {
  const spec = MLKEM_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9935 ML-KEM algorithm: ${alg}`);
  const ek = hexToBytesStrict(ekInput, `${spec.alg} encapsulation key`);
  assertValidMlkemEkModulus(ek, spec.pkLen);
  return { ...encodeSpkiCommon(spec.oid, ek), spec, rawPk: ek };
}

export function encodeMlKemPkcs8Der(alg, { seed = null, expanded = null, form = "seed", includePublicKey = false } = {}) {
  const spec = MLKEM_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9935 ML-KEM algorithm: ${alg}`);
  const seedB = seed != null ? hexToBytesStrict(seed, `${spec.alg} seed`) : null;
  let expB = expanded != null ? hexToBytesStrict(expanded, `${spec.alg} expandedKey`) : null;
  let derivedPk = null;

  if (seedB) {
    if (seedB.length !== spec.seedLen) throw new Error(`${spec.alg} seed must be ${spec.seedLen} B (d||z), got ${seedB.length} B`);
    const kg = mlkemKeyGenBytes(spec.set, bytesToHex(seedB.subarray(0, 32)), bytesToHex(seedB.subarray(32, 64)));
    derivedPk = kg.ek;
    if (expB) {
      if (expB.length !== spec.skLen) throw new Error(`${spec.alg} expandedKey must be ${spec.skLen} B, got ${expB.length} B`);
      if (!bytesEqual(kg.dk, expB)) throw new Error(`${spec.alg} seed and expandedKey are inconsistent (RFC 9935 §6)`);
    } else if (form === "expanded" || form === "both") {
      expB = kg.dk;
    }
  } else if (expB) {
    if (expB.length !== spec.skLen) throw new Error(`${spec.alg} expandedKey must be ${spec.skLen} B, got ${expB.length} B`);
    if (form === "seed" || form === "both") {
      throw new Error(`${spec.alg} form="${form}" requires 64-byte seed d||z`);
    }
  } else {
    throw new Error(`${spec.alg} PKCS#8 encoding requires seed or expandedKey`);
  }

  let inner;
  if (form === "seed") inner = encodeDerTlv(0x80, seedB); // [0] IMPLICIT OCTET STRING (SIZE 64)
  else if (form === "expanded") inner = encodeDerOctetString(expB); // OCTET STRING (SIZE skLen)
  else if (form === "both") inner = encodeDerSeq(encodeDerOctetString(seedB), encodeDerOctetString(expB));
  else throw new Error(`Unknown RFC 9935 private key form: ${form} (expected seed | expanded | both)`);

  const pubOpt = includePublicKey && derivedPk ? derivedPk : null;
  return { ...encodePkcs8Common(spec.oid, inner, { publicKey: pubOpt }), spec, form, seed: seedB, expanded: expB, derivedPk };
}

// ---- 3.4 RFC 10073 (Composite ML-DSA X.509 SPKI & PKCS#8) ----

function validateCompositeTradPk(compSpec, tradPk) {
  if (compSpec.tradPkLen != null) {
    if (tradPk.length !== compSpec.tradPkLen) {
      throw new Error(`${compSpec.oidName} traditional public key (${compSpec.trad}) must be ${compSpec.tradPkLen} B, got ${tradPk.length} B`);
    }
    if (compSpec.tradKind === "ecdsa" && tradPk[0] !== 0x04) {
      throw new Error(`${compSpec.oidName} ECDSA public key must be uncompressed X9.62 point starting with 0x04`);
    }
  } else if (compSpec.tradPkKind === "der") {
    // DER RSAPublicKey ::= SEQUENCE { modulus INTEGER, publicExponent INTEGER }
    const seq = readDerTlv(tradPk, 0, tradPk.length);
    if (seq.tag !== 0x30 || seq.next !== tradPk.length) {
      throw derError(`${compSpec.oidName} RSA traditional public key must be a single DER RSAPublicKey SEQUENCE`);
    }
    const modTlv = readDerTlv(tradPk, seq.start, seq.end);
    const expTlv = readDerTlv(tradPk, modTlv.next, seq.end);
    if (modTlv.tag !== 0x02 || expTlv.tag !== 0x02 || expTlv.next !== seq.end) {
      throw derError(`${compSpec.oidName} RSAPublicKey must contain exactly { modulus INTEGER, publicExponent INTEGER }`);
    }
  }
}

export function encodeCompositeMlDsaSpkiDer(algOrOid, mldsaPkInput, tradPkInput) {
  const compSpec = COMPOSITE_BY_OID.get(algOrOid) || COMPOSITE_BY_NAME.get(String(algOrOid || "").trim().toLowerCase());
  if (!compSpec) throw new Error(`Unknown RFC 10073/10082 Composite ML-DSA algorithm: ${algOrOid}`);
  const mlSpec = MLDSA_BY_ALG.get(compSpec.mldsa.toLowerCase());
  const mlPk = hexToBytesStrict(mldsaPkInput, `${compSpec.oidName} ML-DSA public key`);
  const tradPk = hexToBytesStrict(tradPkInput, `${compSpec.oidName} traditional public key`);
  if (mlPk.length !== mlSpec.pkLen) {
    throw new Error(`${compSpec.oidName} ML-DSA pk must be ${mlSpec.pkLen} B, got ${mlPk.length} B`);
  }
  validateCompositeTradPk(compSpec, tradPk);
  const combined = concatBytes(mlPk, tradPk);
  return { ...encodeSpkiCommon(compSpec.oid, combined), spec: compSpec, mldsaSpec: mlSpec, mldsaPk: mlPk, tradPk };
}

export function encodeCompositeMlDsaPkcs8Der(algOrOid, mldsaSeedInput, tradSkInput) {
  const compSpec = COMPOSITE_BY_OID.get(algOrOid) || COMPOSITE_BY_NAME.get(String(algOrOid || "").trim().toLowerCase());
  if (!compSpec) throw new Error(`Unknown RFC 10073/10082 Composite ML-DSA algorithm: ${algOrOid}`);
  const mlSeed = hexToBytesStrict(mldsaSeedInput, `${compSpec.oidName} ML-DSA 32-byte seed`);
  const tradSk = hexToBytesStrict(tradSkInput, `${compSpec.oidName} traditional private key`);
  if (mlSeed.length !== 32) {
    throw new Error(`${compSpec.oidName} ML-DSA seed in Composite PrivateKey must be 32 B, got ${mlSeed.length} B`);
  }
  if (tradSk.length === 0) throw new Error(`${compSpec.oidName} traditional private key cannot be empty`);
  const combined = concatBytes(mlSeed, tradSk);
  return { ...encodePkcs8Common(compSpec.oid, combined), spec: compSpec, mldsaSeed: mlSeed, tradSk };
}

// ---- 3.5 Unified Strict X.509 SPKI & PKCS#8 Parser (RFC 9881 / 9909 / 9935 / 10073) ----

export function parsePqcX509Key(input, { rawBytes = null, verifyConsistency = true, verifySlhDsaRoot = false } = {}) {
  const { bytes: der, pemLabel, encoding } = resolveBinaryInput(input, rawBytes, "X.509/PKCS#8 PQC key");
  const outer = readDerTlv(der, 0, der.length);
  if (outer.tag !== 0x30) throw derError("Top-level key container must be ASN.1 SEQUENCE");
  if (outer.next !== der.length) throw derError(`Trailing bytes (${der.length - outer.next} B) after top-level SEQUENCE`);

  const first = readDerTlv(der, outer.start, outer.end);

  // Branch A: SubjectPublicKeyInfo ::= SEQUENCE { AlgorithmIdentifier, BIT STRING }
  if (first.tag === 0x30) {
    if (pemLabel && pemLabel !== "PUBLIC KEY") {
      throw new Error(`PEM label "${pemLabel}" mismatches SubjectPublicKeyInfo structure`);
    }
    const algId = readDerAlgId(der, first, { requireAbsentParams: true, context: "SPKI AlgorithmIdentifier" });
    const bitTlv = readDerTlv(der, first.next, outer.end);
    if (bitTlv.tag !== 0x03) throw derError("SPKI second field must be BIT STRING");
    if (bitTlv.next !== outer.end) throw derError("Unexpected trailing field in SPKI SEQUENCE");
    if (bitTlv.value.length < 2) throw derError("SPKI BIT STRING is empty");
    if (bitTlv.value[0] !== 0x00) throw derError(`SPKI BIT STRING unused bits must be 0, got ${bitTlv.value[0]}`);
    const payload = bitTlv.value.subarray(1);

    if (MLDSA_BY_OID.has(algId.oid)) {
      const spec = MLDSA_BY_OID.get(algId.oid);
      if (payload.length !== spec.pkLen) {
        throw new Error(`RFC 9881 ${spec.alg} SPKI length mismatch: expected ${spec.pkLen} B, got ${payload.length} B`);
      }
      return {
        container: "SPKI", rfc: "RFC 9881", scheme: "ML-DSA", alg: spec.alg, oid: spec.oid, oidName: spec.oidName,
        sourceEncoding: encoding, derBytes: der.length, pkLen: payload.length, rawPkHex: bytesToHex(payload),
        pem: derToPem("PUBLIC KEY", der),
      };
    }

    if (SLHDSA_BY_OID.has(algId.oid)) {
      const spec = SLHDSA_BY_OID.get(algId.oid);
      if (payload.length !== spec.pkLen) {
        throw new Error(`RFC 9909 ${spec.alg} SPKI length mismatch: expected ${spec.pkLen} B, got ${payload.length} B`);
      }
      return {
        container: "SPKI", rfc: "RFC 9909", scheme: "SLH-DSA", alg: spec.alg, oid: spec.oid, oidName: spec.oidName,
        sourceEncoding: encoding, derBytes: der.length, n: spec.n, pkLen: payload.length,
        pkSeedHex: bytesToHex(payload.subarray(0, spec.n)),
        pkRootHex: bytesToHex(payload.subarray(spec.n, 2 * spec.n)),
        rawPkHex: bytesToHex(payload),
        pem: derToPem("PUBLIC KEY", der),
      };
    }

    if (MLKEM_BY_OID.has(algId.oid)) {
      const spec = MLKEM_BY_OID.get(algId.oid);
      assertValidMlkemEkModulus(payload, spec.pkLen);
      return {
        container: "SPKI", rfc: "RFC 9935", scheme: "ML-KEM", alg: spec.alg, oid: spec.oid, oidName: spec.oidName,
        sourceEncoding: encoding, derBytes: der.length, pkLen: payload.length, modulusValid: true,
        rawPkHex: bytesToHex(payload),
        pem: derToPem("PUBLIC KEY", der),
      };
    }

    if (COMPOSITE_BY_OID.has(algId.oid)) {
      const compSpec = COMPOSITE_BY_OID.get(algId.oid);
      const mlSpec = MLDSA_BY_ALG.get(compSpec.mldsa.toLowerCase());
      if (payload.length <= mlSpec.pkLen) {
        throw new Error(`RFC 10073 ${compSpec.oidName} SPKI too short (${payload.length} B <= ML-DSA pk ${mlSpec.pkLen} B)`);
      }
      const mlPk = payload.subarray(0, mlSpec.pkLen);
      const tradPk = payload.subarray(mlSpec.pkLen);
      validateCompositeTradPk(compSpec, tradPk);
      return {
        container: "SPKI", rfc: "RFC 10073", scheme: "Composite-ML-DSA", alg: compSpec.oidName, oid: compSpec.oid, oidName: compSpec.oidName,
        mldsaAlg: compSpec.mldsa, tradAlg: compSpec.trad, digestOid: compSpec.digestOid, digestName: compSpec.digestName,
        sourceEncoding: encoding, derBytes: der.length, pkLen: payload.length,
        mldsaPkLen: mlPk.length, tradPkLen: tradPk.length,
        mldsaPkHex: bytesToHex(mlPk), tradPkHex: bytesToHex(tradPk),
        pem: derToPem("PUBLIC KEY", der),
      };
    }

    throw new Error(`Unsupported PQC SPKI OID: ${algId.oid}`);
  }

  // Branch B: OneAsymmetricKey / PKCS#8 ::= SEQUENCE { version INTEGER, alg AlgorithmIdentifier, privateKey OCTET STRING, ... }
  if (first.tag === 0x02) {
    if (pemLabel && pemLabel !== "PRIVATE KEY") {
      throw new Error(`PEM label "${pemLabel}" mismatches PKCS#8 OneAsymmetricKey structure`);
    }
    const version = Number(decodeDerNonNegativeInt(first.value));
    if (version !== 0 && version !== 1) {
      throw derError(`OneAsymmetricKey version must be 0 (v1) or 1 (v2), got ${version}`);
    }
    const algTlv = readDerTlv(der, first.next, outer.end);
    const algId = readDerAlgId(der, algTlv, { requireAbsentParams: true, context: "PKCS#8 privateKeyAlgorithm" });
    const pkOctetTlv = readDerTlv(der, algTlv.next, outer.end);
    if (pkOctetTlv.tag !== 0x04) throw derError("PKCS#8 third field must be privateKey OCTET STRING");

    // Optional attributes [0] (0xA0) and publicKey [1] (0x81) per RFC 5958
    let off = pkOctetTlv.next;
    let optPublicKey = null;
    while (off < outer.end) {
      const extra = readDerTlv(der, off, outer.end);
      if (extra.tag === 0xa0) {
        // attributes [0] IMPLICIT Attributes
      } else if (extra.tag === 0x81) {
        if (version < 1) throw derError("OneAsymmetricKey publicKey [1] requires version=1 (RFC 5958)");
        if (extra.value.length < 2 || extra.value[0] !== 0x00) throw derError("Invalid OneAsymmetricKey publicKey [1] BIT STRING");
        optPublicKey = extra.value.subarray(1);
      } else {
        throw derError(`Unexpected trailing PKCS#8 field tag 0x${HEX2[extra.tag]}`);
      }
      off = extra.next;
    }

    const innerBuf = pkOctetTlv.value;

    // ML-DSA (RFC 9881) & ML-KEM (RFC 9935): inner CHOICE { seed [0], expandedKey OCTET STRING, both SEQUENCE }
    if (MLDSA_BY_OID.has(algId.oid) || MLKEM_BY_OID.has(algId.oid)) {
      const isMlDsa = MLDSA_BY_OID.has(algId.oid);
      const spec = isMlDsa ? MLDSA_BY_OID.get(algId.oid) : MLKEM_BY_OID.get(algId.oid);
      const choice = readDerTlv(innerBuf, 0, innerBuf.length);
      if (choice.next !== innerBuf.length) {
        throw derError(`${spec.alg} PrivateKey CHOICE has trailing bytes (${innerBuf.length - choice.next} B)`);
      }

      let privForm, seedBytes = null, expandedBytes = null, consistencyChecked = false;
      if (choice.tag === 0x80) {
        privForm = "seed";
        if (choice.value.length !== spec.seedLen) {
          throw new Error(`${spec.alg} seed [0] must be ${spec.seedLen} B, got ${choice.value.length} B`);
        }
        seedBytes = choice.value;
      } else if (choice.tag === 0x04) {
        privForm = "expanded";
        if (choice.value.length !== spec.skLen) {
          throw new Error(`${spec.alg} expandedKey must be ${spec.skLen} B, got ${choice.value.length} B`);
        }
        expandedBytes = choice.value;
      } else if (choice.tag === 0x30) {
        privForm = "both";
        const sTlv = readDerTlv(innerBuf, choice.start, choice.end);
        const eTlv = readDerTlv(innerBuf, sTlv.next, choice.end);
        if (sTlv.tag !== 0x04 || eTlv.tag !== 0x04 || eTlv.next !== choice.end) {
          throw derError(`${spec.alg} both SEQUENCE must be { OCTET STRING seed, OCTET STRING expandedKey }`);
        }
        if (sTlv.value.length !== spec.seedLen) {
          throw new Error(`${spec.alg} both.seed must be ${spec.seedLen} B, got ${sTlv.value.length} B`);
        }
        if (eTlv.value.length !== spec.skLen) {
          throw new Error(`${spec.alg} both.expandedKey must be ${spec.skLen} B, got ${eTlv.value.length} B`);
        }
        seedBytes = sTlv.value;
        expandedBytes = eTlv.value;
      } else {
        throw derError(`Invalid ${spec.alg} PrivateKey CHOICE tag 0x${HEX2[choice.tag]} (expected 0x80 seed | 0x04 expandedKey | 0x30 both)`);
      }

      let derivedPk = null;
      if (verifyConsistency && seedBytes) {
        if (isMlDsa) {
          const kg = mldsaKeyGenBytes(spec.set, seedBytes);
          derivedPk = kg.pk;
          if (expandedBytes && !bytesEqual(kg.sk, expandedBytes)) {
            throw new Error(`RFC 9881 §6 ${spec.alg} seed/expandedKey consistency check FAILED`);
          }
          consistencyChecked = !!expandedBytes;
        } else {
          const kg = mlkemKeyGenBytes(spec.set, bytesToHex(seedBytes.subarray(0, 32)), bytesToHex(seedBytes.subarray(32, 64)));
          derivedPk = kg.ek;
          if (expandedBytes && !bytesEqual(kg.dk, expandedBytes)) {
            throw new Error(`RFC 9935 §6 ${spec.alg} seed/expandedKey consistency check FAILED`);
          }
          consistencyChecked = !!expandedBytes;
        }
        if (optPublicKey && !bytesEqual(optPublicKey, derivedPk)) {
          throw new Error(`${spec.alg} OneAsymmetricKey publicKey [1] does not match seed-derived public key`);
        }
      }

      return {
        container: "PKCS#8", rfc: spec.rfc, scheme: isMlDsa ? "ML-DSA" : "ML-KEM",
        alg: spec.alg, oid: spec.oid, oidName: spec.oidName, version, privForm,
        sourceEncoding: encoding, derBytes: der.length,
        seedLen: seedBytes ? seedBytes.length : null,
        expandedLen: expandedBytes ? expandedBytes.length : null,
        consistencyChecked,
        seedHex: seedBytes ? bytesToHex(seedBytes) : null,
        expandedHex: expandedBytes ? bytesToHex(expandedBytes) : null,
        derivedPkHex: derivedPk ? bytesToHex(derivedPk) : (optPublicKey ? bytesToHex(optPublicKey) : null),
        pem: derToPem("PRIVATE KEY", der),
      };
    }

    // SLH-DSA (RFC 9909): raw 4n bytes directly in OCTET STRING (NO inner CHOICE)
    if (SLHDSA_BY_OID.has(algId.oid)) {
      const spec = SLHDSA_BY_OID.get(algId.oid);
      if (innerBuf.length !== spec.skLen) {
        throw new Error(`RFC 9909 ${spec.alg} PKCS#8 privateKey must be ${spec.skLen} B (4n, raw FIPS 205), got ${innerBuf.length} B`);
      }
      const n = spec.n;
      const pkFromSk = innerBuf.subarray(2 * n, 4 * n);
      if (optPublicKey && !bytesEqual(optPublicKey, pkFromSk)) {
        throw new Error(`RFC 9909 ${spec.alg} OneAsymmetricKey publicKey [1] mismatches embedded PK.seed||PK.root`);
      }
      let rootVerified = false;
      if (verifySlhDsaRoot) {
        const kg = slhdsaKeyGenBytes(spec.set, bytesToHex(innerBuf.subarray(0, 3 * n)));
        if (!bytesEqual(kg.pk, pkFromSk)) {
          throw new Error(`RFC 9909 ${spec.alg} FIPS 205 PK.root consistency check FAILED`);
        }
        rootVerified = true;
      }
      return {
        container: "PKCS#8", rfc: "RFC 9909", scheme: "SLH-DSA",
        alg: spec.alg, oid: spec.oid, oidName: spec.oidName, version, privForm: "raw-4n",
        sourceEncoding: encoding, derBytes: der.length, n, skLen: innerBuf.length,
        rootVerified,
        skSeedHex: bytesToHex(innerBuf.subarray(0, n)),
        skPrfHex: bytesToHex(innerBuf.subarray(n, 2 * n)),
        pkSeedHex: bytesToHex(innerBuf.subarray(2 * n, 3 * n)),
        pkRootHex: bytesToHex(innerBuf.subarray(3 * n, 4 * n)),
        derivedPkHex: bytesToHex(pkFromSk),
        rawSkHex: bytesToHex(innerBuf),
        pem: derToPem("PRIVATE KEY", der),
      };
    }

    // Composite ML-DSA (RFC 10073): mldsaSeed (32 B) || tradSK
    if (COMPOSITE_BY_OID.has(algId.oid)) {
      const compSpec = COMPOSITE_BY_OID.get(algId.oid);
      if (innerBuf.length <= 32) {
        throw new Error(`RFC 10073 ${compSpec.oidName} PKCS#8 privateKey too short (${innerBuf.length} B <= 32 B ML-DSA seed)`);
      }
      const mldsaSeed = innerBuf.subarray(0, 32);
      const tradSk = innerBuf.subarray(32);
      return {
        container: "PKCS#8", rfc: "RFC 10073", scheme: "Composite-ML-DSA",
        alg: compSpec.oidName, oid: compSpec.oid, oidName: compSpec.oidName,
        mldsaAlg: compSpec.mldsa, tradAlg: compSpec.trad, version, privForm: "seed+tradSK",
        sourceEncoding: encoding, derBytes: der.length,
        mldsaSeedLen: 32, tradSkLen: tradSk.length,
        mldsaSeedHex: bytesToHex(mldsaSeed), tradSkHex: bytesToHex(tradSk),
        pem: derToPem("PRIVATE KEY", der),
      };
    }

    throw new Error(`Unsupported PQC PKCS#8 OID: ${algId.oid}`);
  }

  throw derError(`Unrecognized top-level key element tag 0x${HEX2[first.tag]} (expected SPKI SEQUENCE 0x30 or PKCS#8 INTEGER 0x02)`);
}

// ============================================================
// 4. CMS PQC Parsers, Validators & Builders
//    - RFC 9882 (ML-DSA SignedData / SignerInfo)
//    - RFC 9936 + RFC 9629 (ML-KEM KEMRecipientInfo & CMSORIforKEMOtherInfo)
//    - RFC 10082 (Composite ML-DSA SignedData / SignerInfo)
// ============================================================

function parseCmsSignerId(buf, tlv) {
  if (tlv.tag === 0x30) {
    // IssuerAndSerialNumber ::= SEQUENCE { issuer Name, serialNumber INTEGER }
    const issuer = readDerTlv(buf, tlv.start, tlv.end);
    const serial = readDerTlv(buf, issuer.next, tlv.end);
    if (issuer.tag !== 0x30 || serial.tag !== 0x02 || serial.next !== tlv.end) {
      throw derError("Invalid CMS IssuerAndSerialNumber");
    }
    return { kind: "issuerAndSerialNumber", expectedVersion: 1, serialHex: bytesToHex(serial.value) };
  }
  if (tlv.tag === 0x80) {
    // subjectKeyIdentifier [0] IMPLICIT OCTET STRING
    if (tlv.value.length === 0) throw derError("Empty CMS SubjectKeyIdentifier");
    return { kind: "subjectKeyIdentifier", expectedVersion: 3, skiHex: bytesToHex(tlv.value) };
  }
  throw derError(`Invalid CMS SignerIdentifier/RecipientIdentifier tag 0x${HEX2[tlv.tag]}`);
}

function validateCompositeTradSignature(compSpec, tradSig) {
  if (compSpec.tradSigLen != null) {
    if (tradSig.length !== compSpec.tradSigLen) {
      throw new Error(`RFC 10082 ${compSpec.oidName} traditional signature (${compSpec.trad}) must be ${compSpec.tradSigLen} B, got ${tradSig.length} B`);
    }
    return { kind: compSpec.tradKind, byteLength: tradSig.length, valid: true };
  }
  if (compSpec.tradKind === "ecdsa") {
    // Ecdsa-Sig-Value ::= SEQUENCE { r INTEGER, s INTEGER }
    const seq = readDerTlv(tradSig, 0, tradSig.length);
    if (seq.tag !== 0x30 || seq.next !== tradSig.length) {
      throw derError(`RFC 10082 ${compSpec.oidName} ECDSA signature component must be DER SEQUENCE { r, s }`);
    }
    const rTlv = readDerTlv(tradSig, seq.start, seq.end);
    const sTlv = readDerTlv(tradSig, rTlv.next, seq.end);
    if (rTlv.tag !== 0x02 || sTlv.tag !== 0x02 || sTlv.next !== seq.end) {
      throw derError(`RFC 10082 ${compSpec.oidName} ECDSA signature must contain exactly two INTEGERs`);
    }
    const rVal = decodeDerNonNegativeInt(rTlv.value);
    const sVal = decodeDerNonNegativeInt(sTlv.value);
    if (rVal <= 0n || sVal <= 0n) throw derError("ECDSA signature r and s must be positive integers");
    return { kind: "ecdsa-der", byteLength: tradSig.length, rBytes: rTlv.value.length, sBytes: sTlv.value.length, valid: true };
  }
  throw new Error(`Unsupported traditional signature kind: ${compSpec.tradKind}`);
}

function parseCmsSignerInfoTlv(buf, siTlv, signedDataDigestOids = null, { strictInterop = false } = {}) {
  if (siTlv.tag !== 0x30) throw derError("CMS SignerInfo must be SEQUENCE");
  const verTlv = readDerTlv(buf, siTlv.start, siTlv.end);
  if (verTlv.tag !== 0x02) throw derError("SignerInfo missing version INTEGER");
  const version = Number(decodeDerNonNegativeInt(verTlv.value));

  const sidTlv = readDerTlv(buf, verTlv.next, siTlv.end);
  const sid = parseCmsSignerId(buf, sidTlv);
  if (version !== sid.expectedVersion) {
    throw derError(`SignerInfo version=${version} mismatches sid=${sid.kind} (RFC 5652 §5.3 requires version=${sid.expectedVersion})`);
  }

  const digTlv = readDerTlv(buf, sidTlv.next, siTlv.end);
  const digAlg = readDerAlgId(buf, digTlv, { requireAbsentParams: false, context: "SignerInfo digestAlgorithm" });
  const digInfo = DIGEST_INFO[digAlg.oid] || null;

  let cur = digTlv.next;
  let hasSignedAttrs = false;
  let signedAttrsRaw = null;
  if (cur < siTlv.end && buf[cur] === 0xa0) {
    const saTlv = readDerTlv(buf, cur, siTlv.end);
    hasSignedAttrs = true;
    signedAttrsRaw = saTlv.raw;
    cur = saTlv.next;
  }

  const sigAlgTlv = readDerTlv(buf, cur, siTlv.end);
  const sigAlg = readDerAlgId(buf, sigAlgTlv, { requireAbsentParams: true, context: "SignerInfo signatureAlgorithm" });
  const sigValTlv = readDerTlv(buf, sigAlgTlv.next, siTlv.end);
  if (sigValTlv.tag !== 0x04) throw derError("SignerInfo signature must be OCTET STRING");
  cur = sigValTlv.next;

  let hasUnsignedAttrs = false;
  if (cur < siTlv.end) {
    const uaTlv = readDerTlv(buf, cur, siTlv.end);
    if (uaTlv.tag !== 0xa1) throw derError(`Unexpected trailing SignerInfo field tag 0x${HEX2[uaTlv.tag]}`);
    hasUnsignedAttrs = true;
    cur = uaTlv.next;
  }
  if (cur !== siTlv.end) throw derError("Trailing bytes in SignerInfo SEQUENCE");

  const warnings = [];
  if (signedDataDigestOids && !signedDataDigestOids.has(digAlg.oid)) {
    warnings.push(`SignerInfo digestAlgorithm ${digAlg.oid} is absent from SignedData.digestAlgorithms`);
  }

  // Case 1: RFC 9882 Pure ML-DSA SignerInfo
  if (MLDSA_BY_OID.has(sigAlg.oid)) {
    const spec = MLDSA_BY_OID.get(sigAlg.oid);
    if (sigValTlv.value.length !== spec.sigLen) {
      throw new Error(`RFC 9882 ${spec.alg} signature length mismatch: expected ${spec.sigLen} B, got ${sigValTlv.value.length} B`);
    }
    const minCollBits = spec.set === "44" ? 128 : spec.set === "65" ? 192 : 256;
    if (hasSignedAttrs) {
      if (!digInfo || digInfo.weak) {
        throw new Error(`RFC 9882 prohibits weak/unknown digestAlgorithm ${digAlg.oid} with signedAttrs`);
      }
      if (digInfo.collisionBits < minCollBits) {
        throw new Error(`RFC 9882 ${spec.alg} requires >=${minCollBits}-bit collision resistance for signedAttrs digest, got ${digInfo.name} (${digInfo.collisionBits}-bit)`);
      }
    } else {
      if (digAlg.oid !== CMS_OIDS.idSha512) {
        const msg = `RFC 9882 §3: without signedAttrs, sender MUST set digestAlgorithm=id-sha512 for interop (found ${digAlg.oid}); verifier ignores it`;
        if (strictInterop) throw new Error(msg);
        warnings.push(msg);
      }
    }
    return {
      rfc: "RFC 9882",
      scheme: "ML-DSA",
      alg: spec.alg,
      signatureOid: spec.oid,
      signatureOidName: spec.oidName,
      version,
      sid,
      digestOid: digAlg.oid,
      digestName: digInfo ? digInfo.name : digAlg.oid,
      digestHasParams: digAlg.hasParams,
      hasSignedAttrs,
      hasUnsignedAttrs,
      signedAttrsLen: signedAttrsRaw ? signedAttrsRaw.length : 0,
      signatureLen: sigValTlv.value.length,
      expectedSignatureLen: spec.sigLen,
      signatureHexPrefix: bytesToHex(sigValTlv.value.subarray(0, 32)),
      warnings,
      valid: true,
    };
  }

  // Case 2: RFC 10082 Composite ML-DSA SignerInfo
  if (COMPOSITE_BY_OID.has(sigAlg.oid)) {
    const compSpec = COMPOSITE_BY_OID.get(sigAlg.oid);
    const mlSpec = MLDSA_BY_ALG.get(compSpec.mldsa.toLowerCase());
    if (digAlg.hasParams) {
      throw derError(`RFC 10082 §3.4 requires SignerInfo digestAlgorithm (${digAlg.oid}) parameters to be absent`);
    }
    if (digAlg.oid !== compSpec.digestOid) {
      throw new Error(`RFC 10082 Table 1 digest mismatch for ${compSpec.oidName}: expected ${compSpec.digestName} (${compSpec.digestOid}), got ${digAlg.oid}`);
    }
    if (sigValTlv.value.length <= mlSpec.sigLen) {
      throw new Error(`RFC 10082 ${compSpec.oidName} signature too short (${sigValTlv.value.length} B <= ML-DSA sig ${mlSpec.sigLen} B)`);
    }
    const mldsaSig = sigValTlv.value.subarray(0, mlSpec.sigLen);
    const tradSig = sigValTlv.value.subarray(mlSpec.sigLen);
    const tradCheck = validateCompositeTradSignature(compSpec, tradSig);
    return {
      rfc: "RFC 10082",
      scheme: "Composite-ML-DSA",
      alg: compSpec.oidName,
      signatureOid: compSpec.oid,
      signatureOidName: compSpec.oidName,
      mldsaAlg: compSpec.mldsa,
      tradAlg: compSpec.trad,
      domainPrefix: COMPOSITE_MLDSA_DOMAIN_PREFIX,
      version,
      sid,
      digestOid: digAlg.oid,
      digestName: compSpec.digestName,
      hasSignedAttrs,
      hasUnsignedAttrs,
      signatureLen: sigValTlv.value.length,
      mldsaSigLen: mldsaSig.length,
      tradSigLen: tradSig.length,
      tradSigCheck: tradCheck,
      warnings,
      valid: true,
    };
  }

  throw new Error(`SignerInfo signatureAlgorithm OID ${sigAlg.oid} is neither RFC 9882 ML-DSA nor RFC 10082 Composite ML-DSA`);
}

export function parseCmsPqcSignedData(input, { rawBytes = null, strictInterop = false } = {}) {
  const { bytes: der, encoding } = resolveBinaryInput(input, rawBytes, "CMS SignedData/SignerInfo");
  const outer = readDerTlv(der, 0, der.length);
  if (outer.tag !== 0x30 || outer.next !== der.length) {
    throw derError("CMS SignedData input must be a single top-level DER SEQUENCE");
  }
  const first = readDerTlv(der, outer.start, outer.end);

  // Accept ContentInfo wrapping id-signedData, raw SignedData, or standalone SignerInfo
  let sdBuf = der;
  let sdTlv = outer;
  let wrappedInContentInfo = false;

  if (first.tag === 0x06) {
    const contentType = decodeDerOid(first.value);
    if (contentType !== CMS_OIDS.idSignedData) {
      throw new Error(`CMS ContentInfo contentType is ${contentType}, expected id-signedData (${CMS_OIDS.idSignedData})`);
    }
    const explicit0 = readDerTlv(der, first.next, outer.end);
    if (explicit0.tag !== 0xa0 || explicit0.next !== outer.end) {
      throw derError("CMS ContentInfo missing [0] EXPLICIT SignedData");
    }
    sdTlv = readDerTlv(der, explicit0.start, explicit0.end);
    if (sdTlv.tag !== 0x30 || sdTlv.next !== explicit0.end) {
      throw derError("CMS ContentInfo [0] content must be SignedData SEQUENCE");
    }
    wrappedInContentInfo = true;
  } else if (first.tag === 0x02) {
    // Disambiguate SignedData (second element is SET 0x31) vs standalone SignerInfo (second element is SEQUENCE 0x30 or [0] 0x80)
    const second = readDerTlv(der, first.next, outer.end);
    if (second.tag === 0x30 || second.tag === 0x80) {
      const si = parseCmsSignerInfoTlv(der, outer, null, { strictInterop });
      return {
        structure: "SignerInfo",
        rfc: si.rfc,
        sourceEncoding: encoding,
        derBytes: der.length,
        wrappedInContentInfo: false,
        signerInfos: [si],
        valid: true,
      };
    }
  } else {
    throw derError(`Unexpected CMS SignedData first element tag 0x${HEX2[first.tag]}`);
  }

  // Parse SignedData ::= SEQUENCE { version, digestAlgorithms, encapContentInfo, [0] certs?, [1] crls?, signerInfos }
  const sdVerTlv = readDerTlv(sdBuf, sdTlv.start, sdTlv.end);
  if (sdVerTlv.tag !== 0x02) throw derError("SignedData missing version INTEGER");
  const sdVersion = Number(decodeDerNonNegativeInt(sdVerTlv.value));

  const digSetTlv = readDerTlv(sdBuf, sdVerTlv.next, sdTlv.end);
  if (digSetTlv.tag !== 0x31) throw derError("SignedData missing digestAlgorithms SET OF");
  const digestAlgorithms = [];
  const digestOidSet = new Set();
  for (let p = digSetTlv.start; p < digSetTlv.end;) {
    const aTlv = readDerTlv(sdBuf, p, digSetTlv.end);
    const alg = readDerAlgId(sdBuf, aTlv, { requireAbsentParams: false, context: "SignedData digestAlgorithms item" });
    digestAlgorithms.push({ oid: alg.oid, name: DIGEST_INFO[alg.oid]?.name || alg.oid, hasParams: alg.hasParams });
    digestOidSet.add(alg.oid);
    p = aTlv.next;
  }

  const eciTlv = readDerTlv(sdBuf, digSetTlv.next, sdTlv.end);
  if (eciTlv.tag !== 0x30) throw derError("SignedData missing encapContentInfo SEQUENCE");
  const eContentTypeTlv = readDerTlv(sdBuf, eciTlv.start, eciTlv.end);
  if (eContentTypeTlv.tag !== 0x06) throw derError("EncapsulatedContentInfo missing eContentType OID");
  const eContentType = decodeDerOid(eContentTypeTlv.value);
  let detached = true;
  let eContentLen = 0;
  if (eContentTypeTlv.next < eciTlv.end) {
    const ec0 = readDerTlv(sdBuf, eContentTypeTlv.next, eciTlv.end);
    if (ec0.tag !== 0xa0 || ec0.next !== eciTlv.end) throw derError("EncapsulatedContentInfo eContent must be [0] EXPLICIT");
    const ecOct = readDerTlv(sdBuf, ec0.start, ec0.end);
    if (ecOct.tag !== 0x04 || ecOct.next !== ec0.end) throw derError("EncapsulatedContentInfo eContent must wrap OCTET STRING");
    detached = false;
    eContentLen = ecOct.value.length;
  }

  let cur = eciTlv.next;
  let hasCertificates = false;
  let hasCrls = false;
  if (cur < sdTlv.end && sdBuf[cur] === 0xa0) {
    const certsTlv = readDerTlv(sdBuf, cur, sdTlv.end);
    hasCertificates = true;
    cur = certsTlv.next;
  }
  if (cur < sdTlv.end && sdBuf[cur] === 0xa1) {
    const crlsTlv = readDerTlv(sdBuf, cur, sdTlv.end);
    hasCrls = true;
    cur = crlsTlv.next;
  }

  const siSetTlv = readDerTlv(sdBuf, cur, sdTlv.end);
  if (siSetTlv.tag !== 0x31 || siSetTlv.next !== sdTlv.end) {
    throw derError("SignedData missing signerInfos SET OF");
  }
  const signerInfos = [];
  for (let p = siSetTlv.start; p < siSetTlv.end;) {
    const siTlv = readDerTlv(sdBuf, p, siSetTlv.end);
    signerInfos.push(parseCmsSignerInfoTlv(sdBuf, siTlv, digestOidSet, { strictInterop }));
    p = siTlv.next;
  }
  if (!signerInfos.length) throw new Error("CMS SignedData contains zero SignerInfo entries");

  const rfcs = [...new Set(signerInfos.map((s) => s.rfc))];
  return {
    structure: "SignedData",
    rfc: rfcs.join(" / "),
    sourceEncoding: encoding,
    derBytes: der.length,
    wrappedInContentInfo,
    version: sdVersion,
    eContentType,
    detached,
    eContentLen,
    hasCertificates,
    hasCrls,
    digestAlgorithms,
    signerInfos,
    valid: true,
  };
}

export function buildCmsMlDsaSignedData({
  alg = "ML-DSA-44",
  signature,
  content = null,
  digestOid = CMS_OIDS.idSha512,
  ski = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]),
  includeSignedAttrs = false,
} = {}) {
  const mlSpec = MLDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  const compSpec = COMPOSITE_BY_OID.get(alg) || COMPOSITE_BY_NAME.get(String(alg || "").trim().toLowerCase());
  if (!mlSpec && !compSpec) throw new Error(`Unknown ML-DSA / Composite ML-DSA algorithm for CMS SignedData: ${alg}`);

  const sigBytes = hexToBytesStrict(signature, "CMS signature");
  let sigAlgOid;
  let useDigestOid = digestOid;

  if (mlSpec) {
    if (sigBytes.length !== mlSpec.sigLen) {
      throw new Error(`RFC 9882 ${mlSpec.alg} signature must be ${mlSpec.sigLen} B, got ${sigBytes.length} B`);
    }
    sigAlgOid = mlSpec.oid;
    if (!includeSignedAttrs && !useDigestOid) useDigestOid = CMS_OIDS.idSha512;
  } else {
    const innerMl = MLDSA_BY_ALG.get(compSpec.mldsa.toLowerCase());
    if (sigBytes.length <= innerMl.sigLen) {
      throw new Error(`RFC 10082 ${compSpec.oidName} composite signature too short`);
    }
    validateCompositeTradSignature(compSpec, sigBytes.subarray(innerMl.sigLen));
    sigAlgOid = compSpec.oid;
    useDigestOid = compSpec.digestOid;
  }

  const skiBytes = ski instanceof Uint8Array ? ski : hexToBytesStrict(ski, "SKI");
  const digAlgDer = encodeDerAlgIdNoParams(useDigestOid);
  const sigAlgDer = encodeDerAlgIdNoParams(sigAlgOid);

  const eciParts = [encodeDerOid(CMS_OIDS.idData)];
  const contentBytes = content == null ? null : (content instanceof Uint8Array ? content : ENC.encode(String(content)));
  if (contentBytes) {
    eciParts.push(encodeDerTlv(0xa0, encodeDerOctetString(contentBytes)));
  }

  const siParts = [
    encodeDerInteger(3), // version 3 for subjectKeyIdentifier [0]
    encodeDerTlv(0x80, skiBytes),
    digAlgDer,
  ];
  if (includeSignedAttrs) {
    const attrContentType = encodeDerSeq(encodeDerOid(CMS_OIDS.idContentType), encodeDerSet(encodeDerOid(CMS_OIDS.idData)));
    const mdBytes = sha256(contentBytes || new Uint8Array(0));
    const attrMd = encodeDerSeq(encodeDerOid(CMS_OIDS.idMessageDigest), encodeDerSet(encodeDerOctetString(mdBytes)));
    const saSet = encodeDerSet(attrContentType, attrMd);
    // Replace SET tag 0x31 with [0] IMPLICIT tag 0xA0
    const saImplicit = new Uint8Array(saSet);
    saImplicit[0] = 0xa0;
    siParts.push(saImplicit);
  }
  siParts.push(sigAlgDer, encodeDerOctetString(sigBytes));
  const signerInfo = encodeDerSeq(...siParts);

  const signedData = encodeDerSeq(
    encodeDerInteger(3),
    encodeDerSet(digAlgDer),
    encodeDerSeq(...eciParts),
    encodeDerSet(signerInfo)
  );
  const contentInfo = encodeDerSeq(encodeDerOid(CMS_OIDS.idSignedData), encodeDerTlv(0xa0, signedData));
  return { der: contentInfo, pem: derToPem("CMS", contentInfo), rfc: mlSpec ? "RFC 9882" : "RFC 10082", oid: sigAlgOid };
}

// ---- 4.2 RFC 9936 + RFC 9629 CMS KEMRecipientInfo & CMSORIforKEMOtherInfo ----

export function buildCmsOriForKemOtherInfo({ wrapOid = CMS_OIDS.idAes256Wrap, kekLength = 32, ukm = null } = {}) {
  if (!Number.isInteger(kekLength) || kekLength < 1 || kekLength > 65535) {
    throw new Error(`RFC 9629 kekLength must be integer in [1, 65535], got ${kekLength}`);
  }
  const wrapInfo = WRAP_INFO[wrapOid];
  if (wrapInfo && kekLength !== wrapInfo.kekBytes) {
    throw new Error(`kekLength=${kekLength} mismatches ${wrapInfo.name} expected ${wrapInfo.kekBytes} B`);
  }
  const parts = [encodeDerAlgIdNoParams(wrapOid), encodeDerInteger(kekLength)];
  if (ukm != null) {
    const ukmBytes = ukm instanceof Uint8Array ? ukm : hexToBytesStrict(ukm, "ukm");
    parts.push(encodeDerTlv(0xa0, encodeDerOctetString(ukmBytes))); // ukm [0] EXPLICIT UserKeyingMaterial
  }
  return encodeDerSeq(...parts);
}

export function buildCmsMlKemRecipientInfo({
  alg = "ML-KEM-768",
  kemct,
  kdfOid = CMS_OIDS.idAlgHkdfWithSha256,
  wrapOid = null,
  kekLength = null,
  ukm = null,
  encryptedKey,
  ski = new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd, 0x11, 0x22, 0x33, 0x44]),
  wrapEnvelopedData = false,
  contentEncOid = CMS_OIDS.idAes256Cbc,
  encryptedContent = new Uint8Array(16),
} = {}) {
  const spec = MLKEM_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`Unknown RFC 9936 ML-KEM algorithm: ${alg}`);
  const ctBytes = hexToBytesStrict(kemct, `${spec.alg} kemct`);
  if (ctBytes.length !== spec.ctLen) {
    throw new Error(`RFC 9936 ${spec.alg} kemct must be ${spec.ctLen} B, got ${ctBytes.length} B`);
  }
  const useWrapOid = wrapOid || (spec.set === "512" ? CMS_OIDS.idAes128Wrap : CMS_OIDS.idAes256Wrap);
  const wrapInfo = WRAP_INFO[useWrapOid];
  const useKekLen = kekLength != null ? kekLength : (wrapInfo ? wrapInfo.kekBytes : spec.minKekBytes);
  if (useKekLen < spec.minKekBytes) {
    throw new Error(`RFC 9936 ${spec.alg} requires kekLength >= ${spec.minKekBytes} B, got ${useKekLen} B`);
  }
  if (wrapInfo && useKekLen !== wrapInfo.kekBytes) {
    throw new Error(`kekLength=${useKekLen} mismatches ${wrapInfo.name} (${wrapInfo.kekBytes} B)`);
  }
  const encKeyBytes = hexToBytesStrict(encryptedKey, "encryptedKey");
  if (wrapInfo && (encKeyBytes.length < wrapInfo.minWrapped || encKeyBytes.length % wrapInfo.blockAligned !== 0)) {
    throw new Error(`${wrapInfo.name} encryptedKey must be >= ${wrapInfo.minWrapped} B and multiple of ${wrapInfo.blockAligned} B (got ${encKeyBytes.length} B)`);
  }
  const skiBytes = ski instanceof Uint8Array ? ski : hexToBytesStrict(ski, "rid SKI");
  const ukmBytes = ukm != null ? (ukm instanceof Uint8Array ? ukm : hexToBytesStrict(ukm, "ukm")) : null;

  const kemriParts = [
    encodeDerInteger(0), // version ALWAYS 0 (RFC 9629 §5)
    encodeDerTlv(0x80, skiBytes), // rid [0] IMPLICIT SubjectKeyIdentifier
    encodeDerAlgIdNoParams(spec.oid),
    encodeDerOctetString(ctBytes),
    encodeDerAlgIdNoParams(kdfOid),
    encodeDerInteger(useKekLen),
  ];
  if (ukmBytes) kemriParts.push(encodeDerTlv(0xa0, encodeDerOctetString(ukmBytes)));
  kemriParts.push(encodeDerAlgIdNoParams(useWrapOid), encodeDerOctetString(encKeyBytes));
  const kemRecipientInfo = encodeDerSeq(...kemriParts);
  const otherInfoDer = buildCmsOriForKemOtherInfo({ wrapOid: useWrapOid, kekLength: useKekLen, ukm: ukmBytes });

  // OtherRecipientInfo ::= SEQUENCE { oriType OBJECT IDENTIFIER, oriValue ANY }
  // Inside RecipientInfo CHOICE: ori [4] IMPLICIT OtherRecipientInfo (tag 0xA4)
  const oriContent = concatBytes(encodeDerOid(CMS_OIDS.idOriKem), kemRecipientInfo);
  const oriImplicit = encodeDerTlv(0xa4, oriContent);

  if (!wrapEnvelopedData) {
    return {
      der: oriImplicit,
      kemRecipientInfoDer: kemRecipientInfo,
      otherInfoDer,
      oriType: CMS_OIDS.idOriKem,
      pem: derToPem("CMS", oriImplicit),
    };
  }

  // EnvelopedData (RFC 5652 §6.1): version=3 (or 4 with ori), recipientInfos, encryptedContentInfo
  const eciAlg = contentEncOid === CMS_OIDS.idAes256Cbc || contentEncOid === CMS_OIDS.idAes128Cbc
    ? encodeDerSeq(encodeDerOid(contentEncOid), encodeDerOctetString(new Uint8Array(16))) // 16B IV
    : encodeDerAlgIdNoParams(contentEncOid);
  const encContent = encryptedContent instanceof Uint8Array ? encryptedContent : hexToBytesStrict(encryptedContent, "encryptedContent");
  const encContentInfo = encodeDerSeq(
    encodeDerOid(CMS_OIDS.idData),
    eciAlg,
    encodeDerTlv(0x80, encContent) // [0] IMPLICIT OCTET STRING
  );
  const envData = encodeDerSeq(
    encodeDerInteger(3), // RFC 5652 §6.1: version=3 when RecipientInfo uses ori
    encodeDerSet(oriImplicit),
    encContentInfo
  );
  const contentInfo = encodeDerSeq(encodeDerOid(CMS_OIDS.idEnvelopedData), encodeDerTlv(0xa0, envData));
  return {
    der: contentInfo,
    kemRecipientInfoDer: kemRecipientInfo,
    otherInfoDer,
    oriType: CMS_OIDS.idOriKem,
    pem: derToPem("CMS", contentInfo),
  };
}

function parseKemRecipientInfoTlv(buf, kriTlv) {
  if (kriTlv.tag !== 0x30) throw derError("KEMRecipientInfo must be SEQUENCE");
  const verTlv = readDerTlv(buf, kriTlv.start, kriTlv.end);
  if (verTlv.tag !== 0x02) throw derError("KEMRecipientInfo missing version INTEGER");
  const version = Number(decodeDerNonNegativeInt(verTlv.value));
  if (version !== 0) throw new Error(`RFC 9629 §5 KEMRecipientInfo version MUST be 0, got ${version}`);

  const ridTlv = readDerTlv(buf, verTlv.next, kriTlv.end);
  const rid = parseCmsSignerId(buf, ridTlv);

  const kemTlv = readDerTlv(buf, ridTlv.next, kriTlv.end);
  const kemAlg = readDerAlgId(buf, kemTlv, { requireAbsentParams: true, context: "KEMRecipientInfo.kem" });
  const mlKemSpec = MLKEM_BY_OID.get(kemAlg.oid);
  if (!mlKemSpec) throw new Error(`RFC 9936 expects ML-KEM OID (2.16.840.1.101.3.4.4.1..3), got ${kemAlg.oid}`);

  const ctTlv = readDerTlv(buf, kemTlv.next, kriTlv.end);
  if (ctTlv.tag !== 0x04) throw derError("KEMRecipientInfo.kemct must be OCTET STRING");
  if (ctTlv.value.length !== mlKemSpec.ctLen) {
    throw new Error(`RFC 9936 ${mlKemSpec.alg} kemct length mismatch: expected ${mlKemSpec.ctLen} B, got ${ctTlv.value.length} B`);
  }

  const kdfTlv = readDerTlv(buf, ctTlv.next, kriTlv.end);
  const kdfAlg = readDerAlgId(buf, kdfTlv, { requireAbsentParams: false, context: "KEMRecipientInfo.kdf" });
  const kdfInfo = KDF_INFO[kdfAlg.oid] || null;
  if (kdfInfo && kdfInfo.paramsMustBeAbsent && kdfAlg.hasParams) {
    throw derError(`RFC 8619 / RFC 9936 ${kdfInfo.name} (${kdfAlg.oid}) parameters MUST be absent`);
  }

  const kekLenTlv = readDerTlv(buf, kdfTlv.next, kriTlv.end);
  if (kekLenTlv.tag !== 0x02) throw derError("KEMRecipientInfo.kekLength must be INTEGER");
  const kekLength = Number(decodeDerNonNegativeInt(kekLenTlv.value));
  if (kekLength < 1 || kekLength > 65535) {
    throw new Error(`RFC 9629 KEMRecipientInfo.kekLength out of range [1, 65535]: ${kekLength}`);
  }

  let cur = kekLenTlv.next;
  let ukmBytes = null;
  if (cur < kriTlv.end && buf[cur] === 0xa0) {
    const ukmWrap = readDerTlv(buf, cur, kriTlv.end);
    const ukmOct = readDerTlv(buf, ukmWrap.start, ukmWrap.end);
    if (ukmOct.tag !== 0x04 || ukmOct.next !== ukmWrap.end) {
      throw derError("KEMRecipientInfo.ukm must be [0] EXPLICIT OCTET STRING");
    }
    ukmBytes = ukmOct.value;
    cur = ukmWrap.next;
  }

  const wrapTlv = readDerTlv(buf, cur, kriTlv.end);
  const wrapAlg = readDerAlgId(buf, wrapTlv, { requireAbsentParams: false, context: "KEMRecipientInfo.wrap" });
  const wrapInfo = WRAP_INFO[wrapAlg.oid] || null;
  if (wrapInfo && wrapInfo.paramsMustBeAbsent && wrapAlg.hasParams) {
    throw derError(`RFC 3565 / RFC 9936 ${wrapInfo.name} parameters MUST be absent`);
  }
  if (wrapInfo && kekLength !== wrapInfo.kekBytes) {
    throw new Error(`KEMRecipientInfo kekLength=${kekLength} mismatches ${wrapInfo.name} key size (${wrapInfo.kekBytes} B)`);
  }
  if (kekLength < mlKemSpec.minKekBytes) {
    throw new Error(`RFC 9936 ${mlKemSpec.alg} requires kekLength >= ${mlKemSpec.minKekBytes} B, got ${kekLength} B`);
  }

  const encKeyTlv = readDerTlv(buf, wrapTlv.next, kriTlv.end);
  if (encKeyTlv.tag !== 0x04 || encKeyTlv.next !== kriTlv.end) {
    throw derError("KEMRecipientInfo.encryptedKey must be final OCTET STRING");
  }
  if (encKeyTlv.value.length === 0) throw derError("KEMRecipientInfo.encryptedKey cannot be empty");
  if (wrapInfo && (encKeyTlv.value.length < wrapInfo.minWrapped || encKeyTlv.value.length % wrapInfo.blockAligned !== 0)) {
    throw new Error(`${wrapInfo.name} encryptedKey length ${encKeyTlv.value.length} B invalid (must be >= ${wrapInfo.minWrapped} B and multiple of ${wrapInfo.blockAligned} B)`);
  }

  // Reconstruct canonical CMSORIforKEMOtherInfo DER for HKDF info binding
  const otherInfoDer = encodeDerSeq(
    wrapTlv.raw,
    encodeDerInteger(kekLength),
    ...(ukmBytes ? [encodeDerTlv(0xa0, encodeDerOctetString(ukmBytes))] : [])
  );

  return {
    rfc: "RFC 9936 / RFC 9629",
    version,
    rid,
    kemAlg: mlKemSpec.alg,
    kemOid: mlKemSpec.oid,
    kemOidName: mlKemSpec.oidName,
    kemctLen: ctTlv.value.length,
    expectedKemctLen: mlKemSpec.ctLen,
    kdfOid: kdfAlg.oid,
    kdfName: kdfInfo ? kdfInfo.name : kdfAlg.oid,
    kekLength,
    hasUkm: !!ukmBytes,
    ukmHex: ukmBytes ? bytesToHex(ukmBytes) : null,
    wrapOid: wrapAlg.oid,
    wrapName: wrapInfo ? wrapInfo.name : wrapAlg.oid,
    encryptedKeyLen: encKeyTlv.value.length,
    cmsOriForKemOtherInfoHex: bytesToHex(otherInfoDer),
    valid: true,
  };
}

function parseOtherRecipientInfoTlv(buf, oriTlv) {
  if (oriTlv.tag !== 0xa4 && oriTlv.tag !== 0x30) {
    throw derError(`OtherRecipientInfo must be [4] IMPLICIT (0xA4) or SEQUENCE (0x30), got 0x${HEX2[oriTlv.tag]}`);
  }
  const typeTlv = readDerTlv(buf, oriTlv.start, oriTlv.end);
  if (typeTlv.tag !== 0x06) throw derError("OtherRecipientInfo missing oriType OID");
  const oriType = decodeDerOid(typeTlv.value);
  if (oriType === CMS_OIDS.idAlgAeadChaCha20Poly1305) {
    throw new Error(`Invalid oriType ${oriType}: this OID is id-alg-AEADChaCha20Poly1305 (RFC 8103), NOT id-ori-kem (RFC 9629 id-ori-kem is ${CMS_OIDS.idOriKem})`);
  }
  if (oriType !== CMS_OIDS.idOriKem) {
    throw new Error(`Unsupported OtherRecipientInfo oriType ${oriType}: expected RFC 9629 id-ori-kem (${CMS_OIDS.idOriKem})`);
  }
  const valTlv = readDerTlv(buf, typeTlv.next, oriTlv.end);
  if (valTlv.next !== oriTlv.end) throw derError("Trailing bytes after OtherRecipientInfo.oriValue");
  return { oriType, oriTypeName: "id-ori-kem", kemRecipientInfo: parseKemRecipientInfoTlv(buf, valTlv) };
}

export function parseCmsKemRecipientInfo(input, { rawBytes = null } = {}) {
  const { bytes: der, encoding } = resolveBinaryInput(input, rawBytes, "CMS KEMRecipientInfo / EnvelopedData");
  const outer = readDerTlv(der, 0, der.length);
  if (outer.next !== der.length) throw derError("Trailing bytes after top-level DER TLV");

  // Case A: [4] IMPLICIT OtherRecipientInfo directly
  if (outer.tag === 0xa4) {
    const ori = parseOtherRecipientInfoTlv(der, outer);
    return {
      structure: "OtherRecipientInfo(KEMRecipientInfo)",
      rfc: "RFC 9936 / RFC 9629",
      sourceEncoding: encoding,
      derBytes: der.length,
      oriType: ori.oriType,
      recipients: [ori.kemRecipientInfo],
      valid: true,
    };
  }

  if (outer.tag !== 0x30) throw derError(`Expected SEQUENCE (0x30) or [4] IMPLICIT (0xA4), got 0x${HEX2[outer.tag]}`);
  const first = readDerTlv(der, outer.start, outer.end);

  // Case B: Raw OtherRecipientInfo SEQUENCE { id-ori-kem, KEMRecipientInfo }
  if (first.tag === 0x06) {
    const oid = decodeDerOid(first.value);
    if (oid === CMS_OIDS.idOriKem || oid === CMS_OIDS.idAlgAeadChaCha20Poly1305) {
      const ori = parseOtherRecipientInfoTlv(der, outer);
      return {
        structure: "OtherRecipientInfo(KEMRecipientInfo)",
        rfc: "RFC 9936 / RFC 9629",
        sourceEncoding: encoding,
        derBytes: der.length,
        oriType: ori.oriType,
        recipients: [ori.kemRecipientInfo],
        valid: true,
      };
    }
    // Case C: ContentInfo wrapping EnvelopedData (1.2.840.113549.1.7.3) or AuthEnvelopedData (.1.23)
    if (oid === CMS_OIDS.idEnvelopedData || oid === CMS_OIDS.idAuthEnvelopedData) {
      const explicit0 = readDerTlv(der, first.next, outer.end);
      if (explicit0.tag !== 0xa0 || explicit0.next !== outer.end) {
        throw derError("CMS EnvelopedData ContentInfo missing [0] EXPLICIT content");
      }
      const envTlv = readDerTlv(der, explicit0.start, explicit0.end);
      if (envTlv.tag !== 0x30 || envTlv.next !== explicit0.end) {
        throw derError("CMS EnvelopedData must be SEQUENCE");
      }
      const verTlv = readDerTlv(der, envTlv.start, envTlv.end);
      if (verTlv.tag !== 0x02) throw derError("EnvelopedData missing version INTEGER");
      const envVersion = Number(decodeDerNonNegativeInt(verTlv.value));
      let cur = verTlv.next;
      // optional originatorInfo [0]
      if (cur < envTlv.end && der[cur] === 0xa0) {
        cur = readDerTlv(der, cur, envTlv.end).next;
      }
      const recSetTlv = readDerTlv(der, cur, envTlv.end);
      if (recSetTlv.tag !== 0x31) throw derError("EnvelopedData missing recipientInfos SET OF");
      const recipients = [];
      for (let p = recSetTlv.start; p < recSetTlv.end;) {
        const rTlv = readDerTlv(der, p, recSetTlv.end);
        if (rTlv.tag === 0xa4) {
          const ori = parseOtherRecipientInfoTlv(der, rTlv);
          recipients.push(ori.kemRecipientInfo);
        }
        p = rTlv.next;
      }
      if (!recipients.length) throw new Error("CMS EnvelopedData contains no KEMRecipientInfo ([4] id-ori-kem) entries");

      // Parse encryptedContentInfo for contentEncryptionAlgorithm info (including RFC 8103 ChaCha20-Poly1305)
      const eciTlv = readDerTlv(der, recSetTlv.next, envTlv.end);
      let contentEncOid = null;
      let contentEncName = null;
      if (eciTlv.tag === 0x30) {
        const ctOidTlv = readDerTlv(der, eciTlv.start, eciTlv.end);
        const ceaTlv = readDerTlv(der, ctOidTlv.next, eciTlv.end);
        const cea = readDerAlgId(der, ceaTlv, { requireAbsentParams: false, context: "contentEncryptionAlgorithm" });
        contentEncOid = cea.oid;
        contentEncName = CONTENT_ENC_INFO[cea.oid]?.name || cea.oid;
      }

      return {
        structure: oid === CMS_OIDS.idAuthEnvelopedData ? "AuthEnvelopedData" : "EnvelopedData",
        rfc: "RFC 9936 / RFC 9629",
        sourceEncoding: encoding,
        derBytes: der.length,
        contentTypeOid: oid,
        version: envVersion,
        oriType: CMS_OIDS.idOriKem,
        contentEncryptionOid: contentEncOid,
        contentEncryptionName: contentEncName,
        recipients,
        valid: true,
      };
    }
    throw new Error(`Unexpected CMS OID ${oid} for KEMRecipientInfo parser`);
  }

  // Case D: Standalone KEMRecipientInfo SEQUENCE { version=0, rid, kem, ... }
  if (first.tag === 0x02) {
    const kri = parseKemRecipientInfoTlv(der, outer);
    return {
      structure: "KEMRecipientInfo",
      rfc: "RFC 9936 / RFC 9629",
      sourceEncoding: encoding,
      derBytes: der.length,
      oriType: CMS_OIDS.idOriKem,
      recipients: [kri],
      valid: true,
    };
  }

  throw derError(`Unrecognized CMS KEMRecipientInfo structure (first tag 0x${HEX2[first.tag]})`);
}

// ============================================================
// 5. RFC 10024 TLS 1.3 Hybrid KEM KeyShare & OpenSSH PQ Hybrid KEX
//    (RFC 10042 ML-KEM + RFC 9941 sntrup761x25519) Wire Parsers & Builders
// ============================================================

function lookupTlsGroup(groupOrCode) {
  if (typeof groupOrCode === "number" && RFC10024_TLS_GROUPS[groupOrCode]) return RFC10024_TLS_GROUPS[groupOrCode];
  const s = String(groupOrCode || "").trim().toLowerCase();
  if (s === "x25519mlkem768" || s === "0x11ec" || s === "4588") return RFC10024_TLS_GROUPS[0x11ec];
  if (s === "secp256r1mlkem768" || s === "0x11eb" || s === "4587") return RFC10024_TLS_GROUPS[0x11eb];
  if (s === "secp384r1mlkem1024" || s === "0x11ed" || s === "4589") return RFC10024_TLS_GROUPS[0x11ed];
  throw new Error(`Unknown RFC 10024 TLS 1.3 Hybrid NamedGroup: ${groupOrCode} (expected X25519MLKEM768 / SecP256r1MLKEM768 / SecP384r1MLKEM1024)`);
}

function splitAndValidateTlsHybridPayload(group, role, payload) {
  const isClient = role === "client";
  const expectedTotal = isClient ? group.clientShareLen : group.serverShareLen;
  if (payload.length !== expectedTotal) {
    throw new Error(`RFC 10024 ${group.name} (${group.codepointHex}) ${role} key_exchange must be ${expectedTotal} B, got ${payload.length} B`);
  }
  const mlLen = isClient ? group.mlkemEkLen : group.mlkemCtLen;
  const mlPart = group.mlkemFirst ? payload.subarray(0, mlLen) : payload.subarray(group.ecPubLen);
  const ecPart = group.mlkemFirst ? payload.subarray(mlLen) : payload.subarray(0, group.ecPubLen);

  if (isClient) assertValidMlkemEkModulus(mlPart, group.mlkemEkLen);
  if (group.ecPrefix != null && ecPart[0] !== group.ecPrefix) {
    throw new Error(`RFC 10024 ${group.name} ${group.ecAlg} point must start with 0x04 uncompressed prefix, got 0x${HEX2[ecPart[0]]}`);
  }
  return {
    mlkemComponent: mlPart,
    ecComponent: ecPart,
    mlkemLabel: isClient ? `${group.mlkemAlg} ek` : `${group.mlkemAlg} ct`,
    ecLabel: `${group.ecAlg} ${isClient ? "client_pk" : "server_pk"}`,
  };
}

export function buildTlsHybridKeyShare({ group = "X25519MLKEM768", role = "client", mlkemBytes, ecBytes, framing = "entry" } = {}) {
  const g = lookupTlsGroup(group);
  if (role !== "client" && role !== "server") throw new Error(`Invalid TLS KeyShare role: ${role}`);
  const mlB = hexToBytesStrict(mlkemBytes, `${g.mlkemAlg} bytes`);
  const ecB = hexToBytesStrict(ecBytes, `${g.ecAlg} bytes`);
  const payload = g.mlkemFirst ? concatBytes(mlB, ecB) : concatBytes(ecB, mlB);
  splitAndValidateTlsHybridPayload(g, role, payload);

  const entry = concatBytes(u16BE(g.codepoint), u16BE(payload.length), payload);
  let wire;
  if (framing === "entry" || framing === "serverHello") {
    wire = entry;
  } else if (framing === "clientHello") {
    wire = concatBytes(u16BE(entry.length), entry);
  } else if (framing === "extension") {
    const body = role === "client" ? concatBytes(u16BE(entry.length), entry) : entry;
    wire = concatBytes(u16BE(0x0033), u16BE(body.length), body); // extension_type = key_share (51 = 0x0033)
  } else {
    throw new Error(`Unknown TLS KeyShare framing: ${framing} (expected entry | clientHello | serverHello | extension)`);
  }
  return { wire, hex: bytesToHex(wire), group: g.name, codepoint: g.codepointHex, role, framing, keyExchangeLen: payload.length };
}

export function parseTlsHybridKeyShare(input, { rawBytes = null, framing = "auto" } = {}) {
  const { bytes: buf, encoding } = resolveBinaryInput(input, rawBytes, "TLS 1.3 KeyShare");
  if (buf.length < 4) throw new Error(`TLS KeyShare wire input too short (${buf.length} B)`);

  let mode = framing;
  let off = 0;
  let extType = null;

  if (mode === "auto") {
    const w0 = readU16BE(buf, 0);
    const w1 = readU16BE(buf, 2);
    if (w0 === 0x0033 && w1 + 4 === buf.length) {
      mode = "extension";
    } else if (RFC10024_TLS_GROUPS[w0] && w1 + 4 === buf.length) {
      mode = "entry";
    } else if (w0 + 2 === buf.length && buf.length >= 6 && RFC10024_TLS_GROUPS[readU16BE(buf, 2)]) {
      mode = "clientHello";
    } else {
      throw new Error(`Cannot identify RFC 10024 TLS 1.3 KeyShare framing (header 0x${HEX2[buf[0]]}${HEX2[buf[1]]} 0x${HEX2[buf[2]]}${HEX2[buf[3]]}, ${buf.length} B)`);
    }
  }

  let body = buf;
  if (mode === "extension") {
    extType = readU16BE(buf, 0);
    if (extType !== 0x0033) throw new Error(`Expected TLS key_share extension_type 0x0033, got 0x${extType.toString(16).padStart(4, "0")}`);
    const extLen = readU16BE(buf, 2);
    if (extLen + 4 !== buf.length) throw new Error(`TLS key_share extension length mismatch: header=${extLen}, actual=${buf.length - 4}`);
    body = buf.subarray(4);
    if (body.length >= 6 && readU16BE(body, 0) + 2 === body.length && !RFC10024_TLS_GROUPS[readU16BE(body, 0)]) {
      mode = "extension:clientHello";
      body = body.subarray(2);
    } else {
      mode = "extension:serverHello";
    }
  } else if (mode === "clientHello") {
    const listLen = readU16BE(buf, 0);
    if (listLen + 2 !== buf.length) throw new Error(`KeyShareClientHello client_shares length mismatch: header=${listLen}, actual=${buf.length - 2}`);
    body = buf.subarray(2);
  }

  const entries = [];
  off = 0;
  while (off < body.length) {
    if (off + 4 > body.length) throw new Error(`Truncated KeyShareEntry header at offset ${off}`);
    const codepoint = readU16BE(body, off);
    const keyExLen = readU16BE(body, off + 2);
    off += 4;
    if (off + keyExLen > body.length) {
      throw new Error(`Truncated KeyShareEntry payload: need ${keyExLen} B, remaining ${body.length - off} B`);
    }
    const g = RFC10024_TLS_GROUPS[codepoint];
    if (!g) throw new Error(`Unsupported TLS NamedGroup 0x${codepoint.toString(16).padStart(4, "0")} (not RFC 10024 hybrid group)`);
    const payload = body.subarray(off, off + keyExLen);
    off += keyExLen;

    let role;
    if (g.clientShareLen === g.serverShareLen) {
      // SecP384r1MLKEM1024 has equal 1665 B client/server length: disambiguate via framing or FIPS 203 ek modulus check
      if (mode.includes("clientHello")) role = "client";
      else if (mode.includes("serverHello")) role = "server";
      else {
        try {
          assertValidMlkemEkModulus(payload.subarray(g.ecPubLen), g.mlkemEkLen);
          role = "client";
        } catch {
          role = "server";
        }
      }
    } else if (keyExLen === g.clientShareLen) {
      role = "client";
    } else if (keyExLen === g.serverShareLen) {
      role = "server";
    } else {
      throw new Error(`RFC 10024 ${g.name} (${g.codepointHex}) key_exchange length ${keyExLen} B invalid (expected client=${g.clientShareLen} B or server=${g.serverShareLen} B)`);
    }

    const parts = splitAndValidateTlsHybridPayload(g, role, payload);
    entries.push({
      group: g.name,
      codepoint: g.codepointHex,
      order: g.order,
      role,
      keyExchangeLen: keyExLen,
      sharedSecretLen: g.sharedSecretLen,
      mlkemLabel: parts.mlkemLabel,
      mlkemLen: parts.mlkemComponent.length,
      mlkemHexPrefix: bytesToHex(parts.mlkemComponent.subarray(0, 16)),
      ecLabel: parts.ecLabel,
      ecLen: parts.ecComponent.length,
      ecHex: bytesToHex(parts.ecComponent),
    });
  }
  if (!entries.length) throw new Error("Empty TLS KeyShare entry list");
  if ((mode === "entry" || mode === "serverHello" || mode === "extension:serverHello") && entries.length !== 1) {
    throw new Error(`TLS ${mode} must contain exactly 1 KeyShareEntry, got ${entries.length}`);
  }

  return {
    protocol: "TLS 1.3",
    rfc: "RFC 10024",
    framing: mode,
    extensionType: extType != null ? "0x0033" : null,
    sourceEncoding: encoding,
    totalBytes: buf.length,
    entries,
    valid: true,
  };
}

// ---- 5.2 OpenSSH PQ Hybrid KEX Wire Parser & Builder (RFC 10042 & RFC 9941) ----

function lookupSshKexMethod(methodName) {
  const k = String(methodName || "").trim().toLowerCase().replace(/@openssh\.com$/, "");
  const spec = OPENSSH_PQ_KEX_METHODS[k];
  if (!spec) {
    throw new Error(`Unknown OpenSSH PQ KEX method: ${methodName} (expected ${Object.keys(OPENSSH_PQ_KEX_METHODS).join(" | ")})`);
  }
  return spec;
}

function encodeSshString(bytes) {
  return concatBytes(u32BE(bytes.length), bytes);
}

function readSshString(buf, off, label) {
  if (off + 4 > buf.length) throw new Error(`Truncated SSH string length for ${label} at offset ${off}`);
  const len = readU32BE(buf, off);
  off += 4;
  if (off + len > buf.length) throw new Error(`Truncated SSH string payload for ${label}: need ${len} B, remaining ${buf.length - off} B`);
  return { value: buf.subarray(off, off + len), next: off + len };
}

export function buildOpenSshPqKexPacket({
  method = "mlkem768x25519-sha256",
  role = "client",
  pqBytes,
  ecBytes,
  hostKey = new Uint8Array([0x00, 0x00, 0x00, 0x0b, ...ENC.encode("ssh-ed25519"), 0x00, 0x00, 0x00, 0x20, ...new Uint8Array(32).fill(0x55)]),
  exchangeSig = new Uint8Array([0x00, 0x00, 0x00, 0x0b, ...ENC.encode("ssh-ed25519"), 0x00, 0x00, 0x00, 0x40, ...new Uint8Array(64).fill(0xaa)]),
} = {}) {
  const spec = lookupSshKexMethod(method);
  const pqB = hexToBytesStrict(pqBytes, `${spec.pqAlg} component`);
  const ecB = hexToBytesStrict(ecBytes, `${spec.ecAlg} component`);
  const isClient = role === "client";
  if (role !== "client" && role !== "server") throw new Error(`Invalid SSH KEX role: ${role}`);

  const expectedPq = isClient ? spec.pqClientLen : spec.pqServerLen;
  if (pqB.length !== expectedPq) {
    throw new Error(`${spec.method} ${role} ${spec.pqAlg} component must be ${expectedPq} B, got ${pqB.length} B`);
  }
  if (ecB.length !== spec.ecLen) {
    throw new Error(`${spec.method} ${role} ${spec.ecAlg} component must be ${spec.ecLen} B, got ${ecB.length} B`);
  }
  if (isClient && spec.pqIsMlkem) assertValidMlkemEkModulus(pqB, spec.pqClientLen);
  if (spec.ecPrefix != null && ecB[0] !== spec.ecPrefix) {
    throw new Error(`${spec.method} ${spec.ecAlg} point must start with 0x04 uncompressed prefix`);
  }

  const combined = concatBytes(pqB, ecB); // PQ ALWAYS FIRST in RFC 10042 & RFC 9941
  let packet;
  if (isClient) {
    packet = concatBytes(new Uint8Array([spec.initMsgType]), encodeSshString(combined));
  } else {
    const ks = hostKey instanceof Uint8Array ? hostKey : hexToBytesStrict(hostKey, "K_S");
    const sig = exchangeSig instanceof Uint8Array ? exchangeSig : hexToBytesStrict(exchangeSig, "signature");
    packet = concatBytes(
      new Uint8Array([spec.replyMsgType]),
      encodeSshString(ks),
      encodeSshString(combined),
      encodeSshString(sig)
    );
  }
  return {
    wire: packet,
    hex: bytesToHex(packet),
    method: spec.method,
    rfc: spec.rfc,
    msgType: isClient ? spec.initMsgType : spec.replyMsgType,
    msgName: isClient ? spec.initMsgName : spec.replyMsgName,
    combinedLen: combined.length,
  };
}

export function parseOpenSshPqKexPacket(input, { method = "auto", rawBytes = null } = {}) {
  const { bytes: buf, encoding } = resolveBinaryInput(input, rawBytes, "OpenSSH PQ KEX packet");
  if (buf.length < 5) throw new Error(`SSH KEX packet too short (${buf.length} B)`);
  const msgType = buf[0];
  if (msgType !== 30 && msgType !== 31) {
    throw new Error(`Invalid OpenSSH PQ KEX message number ${msgType} (expected 30 INIT or 31 REPLY)`);
  }
  const isClient = msgType === 30;
  let kexBlob, hostKeyLen = null, sigLen = null;

  if (isClient) {
    const s = readSshString(buf, 1, "C_INIT / Q_C");
    if (s.next !== buf.length) throw new Error(`Trailing bytes (${buf.length - s.next} B) after SSH INIT payload`);
    kexBlob = s.value;
  } else {
    const ks = readSshString(buf, 1, "K_S");
    const rep = readSshString(buf, ks.next, "S_REPLY / Q_S");
    const sig = readSshString(buf, rep.next, "exchange_hash_signature");
    if (sig.next !== buf.length) throw new Error(`Trailing bytes (${buf.length - sig.next} B) after SSH REPLY packet`);
    hostKeyLen = ks.value.length;
    kexBlob = rep.value;
    sigLen = sig.value.length;
  }

  let spec;
  if (method && method !== "auto") {
    spec = lookupSshKexMethod(method);
  } else {
    const matches = Object.values(OPENSSH_PQ_KEX_METHODS).filter((m) => (isClient ? m.clientLen : m.serverLen) === kexBlob.length);
    if (matches.length !== 1) {
      throw new Error(`Cannot uniquely identify OpenSSH PQ KEX method from ${isClient ? "INIT" : "REPLY"} length ${kexBlob.length} B`);
    }
    spec = matches[0];
  }

  const expectedLen = isClient ? spec.clientLen : spec.serverLen;
  if (kexBlob.length !== expectedLen) {
    throw new Error(`${spec.method} ${isClient ? "INIT" : "REPLY"} payload must be ${expectedLen} B, got ${kexBlob.length} B`);
  }
  const pqLen = isClient ? spec.pqClientLen : spec.pqServerLen;
  const pqPart = kexBlob.subarray(0, pqLen);
  const ecPart = kexBlob.subarray(pqLen);

  if (isClient && spec.pqIsMlkem) assertValidMlkemEkModulus(pqPart, spec.pqClientLen);
  if (spec.ecPrefix != null && ecPart[0] !== spec.ecPrefix) {
    throw new Error(`${spec.method} ${spec.ecAlg} point must start with 0x04 uncompressed prefix, got 0x${HEX2[ecPart[0]]}`);
  }

  return {
    protocol: "OpenSSH",
    rfc: spec.rfc,
    method: spec.method,
    hash: spec.hash,
    order: spec.order,
    role: isClient ? "client" : "server",
    msgType,
    msgName: isClient ? spec.initMsgName : spec.replyMsgName,
    sourceEncoding: encoding,
    totalBytes: buf.length,
    payloadLen: kexBlob.length,
    pqAlg: spec.pqAlg,
    pqLen: pqPart.length,
    pqHexPrefix: bytesToHex(pqPart.subarray(0, 16)),
    ecAlg: spec.ecAlg,
    ecLen: ecPart.length,
    ecHex: bytesToHex(ecPart),
    hostKeyLen,
    sigLen,
    valid: true,
  };
}

// ============================================================
// 6. Strict Canonical CBOR Codec (RFC 8949) for RFC 9964 COSE
// ============================================================

function encodeCborHead(major, n) {
  const hi = (major & 0x07) << 5;
  if (n < 24) return new Uint8Array([hi | n]);
  if (n <= 0xff) return new Uint8Array([hi | 24, n]);
  if (n <= 0xffff) return new Uint8Array([hi | 25, (n >>> 8) & 0xff, n & 0xff]);
  if (n <= 0xffffffff) return new Uint8Array([hi | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
  throw new Error(`CBOR integer exceeds uint32 budget: ${n}`);
}

export function cborEncode(val) {
  if (val === null) return new Uint8Array([0xf6]);
  if (val === false) return new Uint8Array([0xf4]);
  if (val === true) return new Uint8Array([0xf5]);
  if (typeof val === "number") {
    if (!Number.isInteger(val)) throw new Error("CBOR encoder supports integers only");
    if (val >= 0) return encodeCborHead(0, val);
    return encodeCborHead(1, -1 - val);
  }
  if (val instanceof Uint8Array) {
    return concatBytes(encodeCborHead(2, val.length), val);
  }
  if (typeof val === "string") {
    const b = ENC.encode(val);
    return concatBytes(encodeCborHead(3, b.length), b);
  }
  if (Array.isArray(val)) {
    return concatBytes(encodeCborHead(4, val.length), ...val.map((x) => cborEncode(x)));
  }
  if (val && typeof val === "object" && val.__cborTag != null) {
    return concatBytes(encodeCborHead(6, val.__cborTag), cborEncode(val.value));
  }
  if (val instanceof Map) {
    // RFC 8949 §4.2.1 deterministic map key order: bytewise lexicographical order of encoded keys
    const encodedEntries = [];
    for (const [k, v] of val.entries()) {
      encodedEntries.push([cborEncode(k), cborEncode(v)]);
    }
    encodedEntries.sort((a, b) => {
      const n = Math.min(a[0].length, b[0].length);
      for (let i = 0; i < n; i++) if (a[0][i] !== b[0][i]) return a[0][i] - b[0][i];
      return a[0].length - b[0].length;
    });
    return concatBytes(encodeCborHead(5, encodedEntries.length), ...encodedEntries.flat());
  }
  throw new Error(`Unsupported CBOR value type: ${typeof val}`);
}

export function cborDecode(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : hexToBytesStrict(bytes, "CBOR");
  let off = 0;

  function readArg(ai) {
    if (ai < 24) return ai;
    if (ai === 24) {
      if (off + 1 > buf.length) throw new Error("Truncated CBOR 1-byte argument");
      const v = buf[off++];
      if (v < 24) throw new Error("Non-canonical CBOR 1-byte argument");
      return v;
    }
    if (ai === 25) {
      if (off + 2 > buf.length) throw new Error("Truncated CBOR 2-byte argument");
      const v = readU16BE(buf, off);
      off += 2;
      if (v <= 0xff) throw new Error("Non-canonical CBOR 2-byte argument");
      return v;
    }
    if (ai === 26) {
      if (off + 4 > buf.length) throw new Error("Truncated CBOR 4-byte argument");
      const v = readU32BE(buf, off);
      off += 4;
      if (v <= 0xffff) throw new Error("Non-canonical CBOR 4-byte argument");
      return v;
    }
    throw new Error(`Unsupported CBOR additional info ${ai} (indefinite length or >32-bit forbidden)`);
  }

  function decodeOne(depth) {
    if (depth > 16) throw new Error("CBOR nesting depth limit exceeded");
    if (off >= buf.length) throw new Error(`Truncated CBOR item at offset ${off}`);
    const ib = buf[off++];
    const major = ib >>> 5;
    const ai = ib & 0x1f;

    if (major === 0) return readArg(ai);
    if (major === 1) return -1 - readArg(ai);
    if (major === 2) {
      const len = readArg(ai);
      if (off + len > buf.length) throw new Error("Truncated CBOR byte string");
      const v = buf.subarray(off, off + len);
      off += len;
      return v;
    }
    if (major === 3) {
      const len = readArg(ai);
      if (off + len > buf.length) throw new Error("Truncated CBOR text string");
      const v = DEC_UTF8.decode(buf.subarray(off, off + len));
      off += len;
      return v;
    }
    if (major === 4) {
      const len = readArg(ai);
      const arr = new Array(len);
      for (let i = 0; i < len; i++) arr[i] = decodeOne(depth + 1);
      return arr;
    }
    if (major === 5) {
      const len = readArg(ai);
      const map = new Map();
      for (let i = 0; i < len; i++) {
        const k = decodeOne(depth + 1);
        if (map.has(k)) throw new Error(`Duplicate CBOR map key: ${String(k)}`);
        map.set(k, decodeOne(depth + 1));
      }
      return map;
    }
    if (major === 6) {
      const tag = readArg(ai);
      return { __cborTag: tag, value: decodeOne(depth + 1) };
    }
    if (major === 7) {
      if (ai === 20) return false;
      if (ai === 21) return true;
      if (ai === 22) return null;
      throw new Error(`Unsupported CBOR simple/float value ai=${ai}`);
    }
    throw new Error(`Invalid CBOR major type ${major}`);
  }

  const result = decodeOne(0);
  if (off !== buf.length) throw new Error(`Trailing bytes (${buf.length - off} B) after CBOR object`);
  return result;
}

// ============================================================
// 7. RFC 9964 — JOSE (JWK / JWS) & COSE (COSE_Key / COSE_Sign1)
//    ML-DSA Codec & Validator
// ============================================================

export const RFC9964_COSE_KTY_AKP = 7;

export function computeAkpJwkThumbprint(alg, pubB64u) {
  // RFC 7638 §3.3 + RFC 9964 §6: lexicographically sorted required members: alg, kty, pub
  const canonical = JSON.stringify({ alg, kty: "AKP", pub: pubB64u });
  return bytesToBase64(sha256(ENC.encode(canonical)), true);
}

export function buildMlDsaJwk({ alg = "ML-DSA-44", pub = null, priv = null, kid = null, useThumbprintKid = true } = {}) {
  const spec = MLDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`RFC 9964 unsupported ML-DSA alg: ${alg} (expected ML-DSA-44 | ML-DSA-65 | ML-DSA-87)`);

  let privBytes = null;
  let pubBytes = null;
  if (priv != null) {
    privBytes = hexToBytesStrict(priv, "RFC 9964 priv seed");
    if (privBytes.length !== 32) {
      throw new Error(`RFC 9964 requires AKP priv to be the 32-byte seed ONLY (expanded key forbidden), got ${privBytes.length} B`);
    }
    const kg = mldsaKeyGenBytes(spec.set, privBytes);
    pubBytes = kg.pk;
  }
  if (pub != null) {
    const suppliedPub = hexToBytesStrict(pub, "RFC 9964 pub");
    if (suppliedPub.length !== spec.pkLen) {
      throw new Error(`RFC 9964 ${spec.alg} pub must be ${spec.pkLen} B, got ${suppliedPub.length} B`);
    }
    if (pubBytes && !bytesEqual(pubBytes, suppliedPub)) {
      throw new Error(`RFC 9964 ${spec.alg} priv seed does not derive supplied pub`);
    }
    pubBytes = suppliedPub;
  }
  if (!pubBytes) throw new Error("RFC 9964 JWK requires pub or 32-byte priv seed");

  const pubB64u = bytesToBase64(pubBytes, true);
  const thumbprint = computeAkpJwkThumbprint(spec.alg, pubB64u);
  const jwk = {};
  if (kid != null) jwk.kid = String(kid);
  else if (useThumbprintKid) jwk.kid = thumbprint;
  jwk.kty = "AKP";
  jwk.alg = spec.alg;
  jwk.pub = pubB64u;
  if (privBytes) jwk.priv = bytesToBase64(privBytes, true);

  return { jwk, json: JSON.stringify(jwk, null, 2), thumbprint, spec, pubBytes, privBytes };
}

export function parseMlDsaJwk(input, { verifySeedConsistency = true } = {}) {
  const obj = typeof input === "string" ? JSON.parse(input) : input;
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("RFC 9964 JWK must be a JSON object");
  }
  if (obj.kty !== "AKP") {
    throw new Error(`RFC 9964 requires kty="AKP", got ${JSON.stringify(obj.kty)}`);
  }
  if (typeof obj.alg !== "string" || !MLDSA_BY_ALG.has(obj.alg.toLowerCase())) {
    throw new Error(`RFC 9964 requires alg in {ML-DSA-44, ML-DSA-65, ML-DSA-87}, got ${JSON.stringify(obj.alg)}`);
  }
  const spec = MLDSA_BY_ALG.get(obj.alg.toLowerCase());
  if (obj.alg !== spec.alg) {
    throw new Error(`RFC 9964 alg is case-sensitive: expected "${spec.alg}", got "${obj.alg}"`);
  }
  if (typeof obj.pub !== "string" || !obj.pub) {
    throw new Error("RFC 9964 AKP JWK requires non-empty base64url 'pub'");
  }
  const pubBytes = base64ToBytesStrict(obj.pub, { urlSafe: true, allowPadding: false });
  if (pubBytes.length !== spec.pkLen) {
    throw new Error(`RFC 9964 ${spec.alg} pub length mismatch: expected ${spec.pkLen} B, got ${pubBytes.length} B`);
  }

  let privBytes = null;
  let consistencyChecked = false;
  if (obj.priv !== undefined) {
    if (typeof obj.priv !== "string" || !obj.priv) throw new Error("RFC 9964 'priv' must be a non-empty base64url string");
    privBytes = base64ToBytesStrict(obj.priv, { urlSafe: true, allowPadding: false });
    if (privBytes.length !== 32) {
      throw new Error(`RFC 9964 forbids expanded private keys in JWK: 'priv' MUST be 32-byte seed, got ${privBytes.length} B`);
    }
    if (verifySeedConsistency) {
      const derived = mldsaKeyGenBytes(spec.set, privBytes);
      if (!bytesEqual(derived.pk, pubBytes)) {
        throw new Error(`RFC 9964 ${spec.alg} JWK consistency check FAILED: priv seed does not derive pub`);
      }
      consistencyChecked = true;
    }
  }

  const thumbprint = computeAkpJwkThumbprint(spec.alg, obj.pub);
  return {
    format: "JWK",
    rfc: "RFC 9964",
    kty: "AKP",
    alg: spec.alg,
    coseAlg: spec.coseAlg,
    kid: obj.kid ?? null,
    jwkThumbprint: thumbprint,
    pubLen: pubBytes.length,
    hasPriv: !!privBytes,
    privLen: privBytes ? privBytes.length : null,
    consistencyChecked,
    pubHex: bytesToHex(pubBytes),
    privHex: privBytes ? bytesToHex(privBytes) : null,
    valid: true,
  };
}

export function buildMlDsaCoseKey({ alg = "ML-DSA-44", pub = null, priv = null, kid = null } = {}) {
  const spec = MLDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`RFC 9964 unsupported ML-DSA alg for COSE_Key: ${alg}`);
  const jwkRes = buildMlDsaJwk({ alg: spec.alg, pub, priv, useThumbprintKid: false });

  const map = new Map();
  map.set(1, RFC9964_COSE_KTY_AKP); // kty = 7 (AKP)
  if (kid != null) {
    map.set(2, kid instanceof Uint8Array ? kid : ENC.encode(String(kid)));
  }
  map.set(3, spec.coseAlg); // alg = -48 / -49 / -50
  map.set(-1, jwkRes.pubBytes); // pub
  if (jwkRes.privBytes) map.set(-2, jwkRes.privBytes); // priv (32-byte seed ONLY)

  const cbor = cborEncode(map);
  return { cbor, hex: bytesToHex(cbor), spec, jwkThumbprint: jwkRes.thumbprint };
}

export function parseMlDsaCoseKey(input, { rawBytes = null, verifySeedConsistency = true } = {}) {
  const { bytes: buf, encoding } = resolveBinaryInput(input, rawBytes, "RFC 9964 COSE_Key CBOR");
  const map = cborDecode(buf);
  if (!(map instanceof Map)) throw new Error("RFC 9964 COSE_Key must be a CBOR map");
  const kty = map.get(1);
  if (kty !== RFC9964_COSE_KTY_AKP) {
    throw new Error(`RFC 9964 COSE_Key requires kty(1)=7 (AKP), got ${String(kty)}`);
  }
  const algId = map.get(3);
  const spec = MLDSA_BY_COSE.get(algId);
  if (!spec) {
    throw new Error(`RFC 9964 COSE_Key requires alg(3) in {-48, -49, -50}, got ${String(algId)}`);
  }
  const pub = map.get(-1);
  if (!(pub instanceof Uint8Array)) throw new Error("RFC 9964 COSE_Key requires pub(-1) as CBOR byte string");
  if (pub.length !== spec.pkLen) {
    throw new Error(`RFC 9964 COSE_Key ${spec.alg} pub(-1) must be ${spec.pkLen} B, got ${pub.length} B`);
  }

  let priv = null;
  let consistencyChecked = false;
  if (map.has(-2)) {
    priv = map.get(-2);
    if (!(priv instanceof Uint8Array)) throw new Error("RFC 9964 COSE_Key priv(-2) must be CBOR byte string");
    if (priv.length !== 32) {
      throw new Error(`RFC 9964 COSE_Key priv(-2) MUST be 32-byte seed ONLY (expanded key forbidden), got ${priv.length} B`);
    }
    if (verifySeedConsistency) {
      const derived = mldsaKeyGenBytes(spec.set, priv);
      if (!bytesEqual(derived.pk, pub)) {
        throw new Error(`RFC 9964 COSE_Key ${spec.alg} consistency check FAILED: priv(-2) seed does not derive pub(-1)`);
      }
      consistencyChecked = true;
    }
  }

  const kid = map.get(2);
  if (kid !== undefined && !(kid instanceof Uint8Array)) {
    throw new Error("RFC 9052 COSE_Key kid(2) must be a CBOR byte string");
  }
  const pubB64u = bytesToBase64(pub, true);
  const thumbprint = computeAkpJwkThumbprint(spec.alg, pubB64u);

  return {
    format: "COSE_Key",
    rfc: "RFC 9964",
    sourceEncoding: encoding,
    cborBytes: buf.length,
    kty: 7,
    ktyName: "AKP",
    alg: spec.alg,
    coseAlg: spec.coseAlg,
    kidHex: kid ? bytesToHex(kid) : null,
    jwkThumbprint: thumbprint,
    pubLen: pub.length,
    hasPriv: !!priv,
    privLen: priv ? priv.length : null,
    consistencyChecked,
    pubHex: bytesToHex(pub),
    privHex: priv ? bytesToHex(priv) : null,
    valid: true,
  };
}

export function convertMlDsaJwkToCoseKey(jwkInput) {
  const parsed = parseMlDsaJwk(jwkInput, { verifySeedConsistency: true });
  return buildMlDsaCoseKey({
    alg: parsed.alg,
    pub: parsed.pubHex,
    priv: parsed.privHex,
    kid: parsed.kid != null ? ENC.encode(parsed.kid) : null,
  });
}

export function convertMlDsaCoseKeyToJwk(coseInput) {
  const parsed = parseMlDsaCoseKey(coseInput, { verifySeedConsistency: true });
  return buildMlDsaJwk({
    alg: parsed.alg,
    pub: parsed.pubHex,
    priv: parsed.privHex,
    useThumbprintKid: true,
  });
}

export function parseMlDsaJws(compactOrHeader, { verifyPubHex = null } = {}) {
  const s = String(compactOrHeader == null ? "" : compactOrHeader).trim();
  if (!s) throw new Error("RFC 9964 JWS input is empty");

  // Support either full JWS Compact Serialization (3 dot-separated segments) or JSON protected header
  if (s.startsWith("{")) {
    const hdr = JSON.parse(s);
    if (!hdr || typeof hdr !== "object" || Array.isArray(hdr)) throw new Error("JWS Protected Header must be a JSON object");
    const spec = typeof hdr.alg === "string" ? MLDSA_BY_ALG.get(hdr.alg.toLowerCase()) : null;
    if (!spec || hdr.alg !== spec.alg) {
      throw new Error(`RFC 9964 JWS Protected Header requires alg in {ML-DSA-44, ML-DSA-65, ML-DSA-87}, got ${JSON.stringify(hdr.alg)}`);
    }
    if (hdr.b64 === false && (!Array.isArray(hdr.crit) || !hdr.crit.includes("b64"))) {
      throw new Error('RFC 7797: JWS header with "b64": false MUST include "b64" in "crit"');
    }
    return {
      format: "JWS_ProtectedHeader",
      rfc: "RFC 9964",
      alg: spec.alg,
      expectedSigLen: spec.sigLen,
      header: hdr,
      valid: true,
    };
  }

  const parts = s.split(".");
  if (parts.length !== 3) {
    throw new Error(`JWS Compact Serialization must have 3 dot-separated segments, got ${parts.length}`);
  }
  const [hdrB64, payB64, sigB64] = parts;
  if (!hdrB64 || !sigB64) throw new Error("JWS Protected Header and Signature segments must be non-empty");

  const hdrBytes = base64ToBytesStrict(hdrB64, { urlSafe: true, allowPadding: false });
  const header = JSON.parse(DEC_UTF8.decode(hdrBytes));
  if (!header || typeof header !== "object" || Array.isArray(header)) {
    throw new Error("JWS Protected Header must decode to a JSON object");
  }
  const spec = typeof header.alg === "string" ? MLDSA_BY_ALG.get(header.alg.toLowerCase()) : null;
  if (!spec || header.alg !== spec.alg) {
    throw new Error(`RFC 9964 JWS alg must be ML-DSA-44/65/87, got ${JSON.stringify(header.alg)}`);
  }
  if (header.b64 === false && (!Array.isArray(header.crit) || !header.crit.includes("b64"))) {
    throw new Error('RFC 7797: JWS header with "b64": false MUST include "b64" in "crit"');
  }
  const payloadBytes = header.b64 === false
    ? ENC.encode(payB64)
    : base64ToBytesStrict(payB64, { urlSafe: true, allowPadding: false });
  const sigBytes = base64ToBytesStrict(sigB64, { urlSafe: true, allowPadding: false });
  if (sigBytes.length !== spec.sigLen) {
    throw new Error(`RFC 9964 ${spec.alg} JWS signature length mismatch: expected ${spec.sigLen} B, got ${sigBytes.length} B`);
  }

  let signatureVerified = null;
  if (verifyPubHex) {
    const signingInput = ENC.encode(`${hdrB64}.${payB64}`);
    const pkBytes = hexToBytesStrict(verifyPubHex, "verifyPubHex");
    if (pkBytes.length !== spec.pkLen) throw new Error(`Public key length must be ${spec.pkLen} B for ${spec.alg}`);
    const vr = mldsaVerifyBytes(spec.set, bytesToHex(pkBytes), signingInput, new Uint8Array(0), bytesToHex(sigBytes));
    signatureVerified = !!(vr && vr.valid === true);
    if (!signatureVerified) {
      throw new Error(`RFC 9964 ${spec.alg} JWS cryptographic signature verification FAILED${vr && vr.reason ? `: ${vr.reason}` : ""}`);
    }
  }

  return {
    format: "JWS_Compact",
    rfc: "RFC 9964",
    alg: spec.alg,
    header,
    payloadLen: payloadBytes.length,
    signatureLen: sigBytes.length,
    expectedSigLen: spec.sigLen,
    signatureVerified,
    valid: true,
  };
}

export function buildMlDsaCoseSign1({ alg = "ML-DSA-44", payload = new Uint8Array(0), signature, kid = null, tagged = true } = {}) {
  const spec = MLDSA_BY_ALG.get(String(alg || "").trim().toLowerCase());
  if (!spec) throw new Error(`RFC 9964 unsupported ML-DSA alg for COSE_Sign1: ${alg}`);
  const sigBytes = hexToBytesStrict(signature, `${spec.alg} signature`);
  if (sigBytes.length !== spec.sigLen) {
    throw new Error(`RFC 9964 ${spec.alg} COSE_Sign1 signature must be ${spec.sigLen} B, got ${sigBytes.length} B`);
  }
  const protMap = new Map([[1, spec.coseAlg]]);
  const protBstr = cborEncode(protMap);
  const unprotMap = new Map();
  if (kid != null) unprotMap.set(4, kid instanceof Uint8Array ? kid : ENC.encode(String(kid)));
  const payBstr = payload === null ? null : (payload instanceof Uint8Array ? payload : ENC.encode(String(payload)));

  const arr = [protBstr, unprotMap, payBstr, sigBytes];
  const cbor = cborEncode(tagged ? { __cborTag: 18, value: arr } : arr);
  // RFC 9052 §4.4 Sig_structure = ["Signature1", body_protected, external_aad, payload]
  const sigStructure = cborEncode(["Signature1", protBstr, new Uint8Array(0), payBstr || new Uint8Array(0)]);
  return { cbor, hex: bytesToHex(cbor), sigStructure, spec };
}

export function parseMlDsaCoseSign1(input, { rawBytes = null, verifyPubHex = null, externalAad = new Uint8Array(0) } = {}) {
  const { bytes: buf, encoding } = resolveBinaryInput(input, rawBytes, "RFC 9964 COSE_Sign1 CBOR");
  let item = cborDecode(buf);
  let tagged18 = false;
  if (item && typeof item === "object" && !Array.isArray(item) && item.__cborTag != null) {
    if (item.__cborTag !== 18) throw new Error(`Expected CBOR tag 18 (COSE_Sign1), got tag ${item.__cborTag}`);
    tagged18 = true;
    item = item.value;
  }
  if (!Array.isArray(item) || item.length !== 4) {
    throw new Error("COSE_Sign1 must be a 4-element CBOR array [protected, unprotected, payload, signature]");
  }
  const [protBstr, unprotMap, payload, signature] = item;
  if (!(protBstr instanceof Uint8Array) || protBstr.length === 0) {
    throw new Error("RFC 9964 COSE_Sign1 requires non-empty protected header bstr containing alg");
  }
  if (!(unprotMap instanceof Map)) throw new Error("COSE_Sign1 unprotected header must be a CBOR map");
  if (payload !== null && !(payload instanceof Uint8Array)) {
    throw new Error("COSE_Sign1 payload must be a CBOR byte string or null");
  }
  if (!(signature instanceof Uint8Array)) throw new Error("COSE_Sign1 signature must be a CBOR byte string");

  const protMap = cborDecode(protBstr);
  if (!(protMap instanceof Map)) throw new Error("COSE_Sign1 protected header must decode to a CBOR map");
  const algId = protMap.get(1);
  const spec = MLDSA_BY_COSE.get(algId);
  if (!spec) {
    throw new Error(`RFC 9964 COSE_Sign1 requires protected alg(1) in {-48, -49, -50}, got ${String(algId)}`);
  }
  if (signature.length !== spec.sigLen) {
    throw new Error(`RFC 9964 ${spec.alg} COSE_Sign1 signature length mismatch: expected ${spec.sigLen} B, got ${signature.length} B`);
  }

  const sigStructure = cborEncode(["Signature1", protBstr, externalAad, payload || new Uint8Array(0)]);
  let signatureVerified = null;
  if (verifyPubHex) {
    if (payload === null) throw new Error("Cannot verify detached COSE_Sign1 with null payload");
    const pkBytes = hexToBytesStrict(verifyPubHex, "verifyPubHex");
    if (pkBytes.length !== spec.pkLen) throw new Error(`Public key length must be ${spec.pkLen} B for ${spec.alg}`);
    const vr = mldsaVerifyBytes(spec.set, bytesToHex(pkBytes), sigStructure, new Uint8Array(0), bytesToHex(signature));
    signatureVerified = !!(vr && vr.valid === true);
    if (!signatureVerified) {
      throw new Error(`RFC 9964 ${spec.alg} COSE_Sign1 cryptographic signature verification FAILED${vr && vr.reason ? `: ${vr.reason}` : ""}`);
    }
  }

  return {
    format: "COSE_Sign1",
    rfc: "RFC 9964",
    sourceEncoding: encoding,
    cborBytes: buf.length,
    tagged18,
    alg: spec.alg,
    coseAlg: spec.coseAlg,
    detached: payload === null,
    payloadLen: payload ? payload.length : 0,
    signatureLen: signature.length,
    expectedSigLen: spec.sigLen,
    sigStructureLen: sigStructure.length,
    signatureVerified,
    valid: true,
  };
}

// ============================================================
// 8. Operation Registrations (metadataVersion: 1, zero DOM/UI)
// ============================================================

const X509_ACTION_OPTIONS = [
  { value: "parse", label: "解析并合规校验 (PEM / DER)", labelKey: "op.pqcX509KeyRfc.param.action.parse" },
  { value: "encodeSpki", label: "编码 SPKI 公钥 (Raw → PEM/DER)", labelKey: "op.pqcX509KeyRfc.param.action.encodeSpki" },
  { value: "encodePkcs8", label: "编码 PKCS#8 私钥 (Seed/SK → PEM/DER)", labelKey: "op.pqcX509KeyRfc.param.action.encodePkcs8" },
];

const X509_ALG_OPTIONS = [
  { value: "auto", label: "自动（按 DER OID 识别）", labelKey: "op.pqcX509KeyRfc.param.algorithm.auto" },
  ...RFC9881_MLDSA_SPECS.map((s) => ({ value: s.alg, label: `${s.alg} (${s.rfc} · ${s.oid})` })),
  ...RFC9909_SLHDSA_SPECS.map((s) => ({ value: s.alg, label: `${s.alg} (${s.rfc} · ${s.oid})` })),
  ...RFC9935_MLKEM_SPECS.map((s) => ({ value: s.alg, label: `${s.alg} (${s.rfc} · ${s.oid})` })),
];

const PRIV_FORM_OPTIONS = [
  { value: "seed", label: "seed [0] IMPLICIT (RFC 9881/9935 推荐)", labelKey: "op.pqcX509KeyRfc.param.privForm.seed" },
  { value: "expanded", label: "expandedKey OCTET STRING", labelKey: "op.pqcX509KeyRfc.param.privForm.expanded" },
  { value: "both", label: "both SEQUENCE { seed, expandedKey }", labelKey: "op.pqcX509KeyRfc.param.privForm.both" },
];

register({
  id: "pqcX509KeyRfc",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "convert" },
  tags: ["domain:post-quantum", "scope:format", "purpose:compliance", "data:bytes"],
  family: "pqcProtocolRfc",
  familyLabel: "x509Key",
  acceptsBytes: true,
  cat: "postQuantum",
  name: "PQC X.509/PKCS#8 密钥编解码 (RFC 9881/9909/9935/10073)",
  desc: "严格按 RFC 9881 (ML-DSA)、RFC 9909 (SLH-DSA 全 12 档)、RFC 9935 (ML-KEM) 与 RFC 10073 (Composite ML-DSA 全 18 OID) 解析、校验并编码 SubjectPublicKeyInfo 与 PKCS#8 OneAsymmetricKey（支持 seed [0]/expandedKey/both 与派生一致性检验）",
  params: [
    { key: "action", label: "操作模式", labelKey: "op.pqcX509KeyRfc.param.action", type: "select", default: "parse", options: X509_ACTION_OPTIONS },
    { key: "algorithm", label: "PQC 算法（编码时指定）", labelKey: "op.pqcX509KeyRfc.param.algorithm", type: "select", default: "auto", options: X509_ALG_OPTIONS },
    { key: "privForm", label: "ML-DSA/ML-KEM 私钥形态", labelKey: "op.pqcX509KeyRfc.param.privForm", type: "select", default: "seed", options: PRIV_FORM_OPTIONS },
    { key: "verifyConsistency", label: "校验证书/种子派生一致性", labelKey: "op.pqcX509KeyRfc.param.verifyConsistency", type: "bool", default: true },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "结构化解析/编码 JSON", labelKey: "op.pqcX509KeyRfc.port.summary" },
      { key: "pem", source: "json", path: ["pem"], format: "text", optional: true, label: "PEM 容器", labelKey: "op.pqcX509KeyRfc.port.pem" },
      { key: "derHex", source: "json", path: ["derHex"], format: "text", optional: true, label: "DER (hex)", labelKey: "op.pqcX509KeyRfc.port.derHex" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.pqcX509KeyRfc.port.status" },
    ],
  },
  run: (text, p = {}) => {
    const action = p.action || "parse";
    const raw = p.rawBytes instanceof Uint8Array ? p.rawBytes : null;
    if (action === "parse") {
      const r = parsePqcX509Key(text, { rawBytes: raw, verifyConsistency: p.verifyConsistency !== false });
      const lines = [
        `标准: ${r.rfc} · ${r.container} (${r.scheme})`,
        `算法: ${r.alg} (${r.oidName})`,
        `OID: ${r.oid} (AlgorithmIdentifier parameters=absent ✓)`,
        `DER 长度: ${r.derBytes} B`,
      ];
      if (r.privForm) lines.push(`私钥形态: ${r.privForm}${r.consistencyChecked ? " (种子↔展开私钥一致性校验 ✓)" : ""}`);
      if (r.pkLen) lines.push(`公钥长度: ${r.pkLen} B`);
      if (r.skLen) lines.push(`私钥长度: ${r.skLen} B`);
      if (r.seedHex) lines.push(`Seed (${r.seedLen} B): ${r.seedHex}`);
      if (r.derivedPkHex) lines.push(`公钥 (hex 前缀): ${r.derivedPkHex.slice(0, 64)}${r.derivedPkHex.length > 64 ? "..." : ""}`);
      return { status: "ok", text: lines.join("\n"), json: r };
    }
    const spec = lookupX509SpecByAlg(p.algorithm);
    if (!spec) throw new Error(`编码模式请指定具体算法（当前: ${p.algorithm}）`);
    let enc;
    if (action === "encodeSpki") {
      if (MLDSA_BY_OID.has(spec.oid)) enc = encodeMlDsaSpkiDer(spec.alg, text);
      else if (SLHDSA_BY_OID.has(spec.oid)) enc = encodeSlhDsaSpkiDer(spec.alg, text);
      else if (MLKEM_BY_OID.has(spec.oid)) enc = encodeMlKemSpkiDer(spec.alg, text);
      else throw new Error(`Composite SPKI 编码请调用导出函数 encodeCompositeMlDsaSpkiDer`);
    } else {
      const form = p.privForm || "seed";
      if (MLDSA_BY_OID.has(spec.oid)) {
        const b = hexToBytesStrict(text, spec.alg);
        enc = b.length === spec.seedLen
          ? encodeMlDsaPkcs8Der(spec.alg, { seed: b, form })
          : encodeMlDsaPkcs8Der(spec.alg, { expanded: b, form: "expanded" });
      } else if (SLHDSA_BY_OID.has(spec.oid)) {
        enc = encodeSlhDsaPkcs8Der(spec.alg, text);
      } else if (MLKEM_BY_OID.has(spec.oid)) {
        const b = hexToBytesStrict(text, spec.alg);
        enc = b.length === spec.seedLen
          ? encodeMlKemPkcs8Der(spec.alg, { seed: b, form })
          : encodeMlKemPkcs8Der(spec.alg, { expanded: b, form: "expanded" });
      } else {
        throw new Error(`Composite PKCS#8 编码请调用导出函数 encodeCompositeMlDsaPkcs8Der`);
      }
    }
    const derHex = bytesToHex(enc.der);
    return {
      status: "ok",
      text: [`标准: ${spec.rfc} · ${spec.alg} (${spec.oid})`, `DER 长度: ${enc.der.length} B`, "", enc.pem, "", `DER (hex):`, derHex].join("\n"),
      json: { rfc: spec.rfc, alg: spec.alg, oid: spec.oid, derBytes: enc.der.length, pem: enc.pem, derHex },
    };
  },
});

const CMS_MODE_OPTIONS = [
  { value: "auto", label: "自动识别 (SignedData / KEMRecipientInfo)", labelKey: "op.pqcCmsRfc.param.mode.auto" },
  { value: "signedData", label: "CMS SignedData / SignerInfo (RFC 9882 / 10082)", labelKey: "op.pqcCmsRfc.param.mode.signedData" },
  { value: "kemRecipientInfo", label: "CMS KEMRecipientInfo / EnvelopedData (RFC 9936 / 9629)", labelKey: "op.pqcCmsRfc.param.mode.kemRecipientInfo" },
];

register({
  id: "pqcCmsRfc",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:post-quantum", "scope:format", "purpose:compliance", "data:bytes"],
  family: "pqcProtocolRfc",
  familyLabel: "cms",
  acceptsBytes: true,
  cat: "postQuantum",
  name: "PQC CMS 线格式解析与校验 (RFC 9882/9936/10082)",
  desc: "解析并校验 CMS SignedData 中的 ML-DSA SignerInfo (RFC 9882)、Composite ML-DSA SignerInfo (RFC 10082 全 18 OID) 以及 CMS EnvelopedData / OtherRecipientInfo (id-ori-kem 1.2.840.113549.1.9.16.13.3) 中的 ML-KEM KEMRecipientInfo (RFC 9936 / RFC 9629) 与 CMSORIforKEMOtherInfo",
  params: [
    { key: "mode", label: "CMS 结构类型", labelKey: "op.pqcCmsRfc.param.mode", type: "select", default: "auto", options: CMS_MODE_OPTIONS },
    { key: "strictInterop", label: "严格互操作校验（无 signedAttrs 必为 SHA-512）", labelKey: "op.pqcCmsRfc.param.strictInterop", type: "bool", default: false },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "CMS 解析校验摘要 JSON", labelKey: "op.pqcCmsRfc.port.summary" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.pqcCmsRfc.port.status" },
    ],
  },
  run: (text, p = {}) => {
    const mode = p.mode || "auto";
    const raw = p.rawBytes instanceof Uint8Array ? p.rawBytes : null;
    const strictInterop = p.strictInterop === true;
    let r;
    if (mode === "signedData") {
      r = parseCmsPqcSignedData(text, { rawBytes: raw, strictInterop });
    } else if (mode === "kemRecipientInfo") {
      r = parseCmsKemRecipientInfo(text, { rawBytes: raw });
    } else {
      try {
        r = parseCmsPqcSignedData(text, { rawBytes: raw, strictInterop });
      } catch (e1) {
        try {
          r = parseCmsKemRecipientInfo(text, { rawBytes: raw });
        } catch (e2) {
          throw new Error(`CMS PQC auto parse failed — SignedData: ${e1.message} | KEMRecipientInfo: ${e2.message}`);
        }
      }
    }
    const lines = [`结构: CMS ${r.structure} (${r.rfc})`, `DER 长度: ${r.derBytes} B`, `合规校验: PASS ✓`];
    if (r.signerInfos) {
      for (const [i, si] of r.signerInfos.entries()) {
        lines.push(`SignerInfo[${i}]: ${si.alg} (${si.signatureOid}), digest=${si.digestName}, sig=${si.signatureLen} B, signedAttrs=${si.hasSignedAttrs}`);
        for (const w of si.warnings) lines.push(`  ⚠ ${w}`);
      }
    }
    if (r.recipients) {
      lines.push(`oriType: ${r.oriType} (id-ori-kem)`);
      if (r.contentEncryptionOid) lines.push(`内容加密算法: ${r.contentEncryptionName} (${r.contentEncryptionOid})`);
      for (const [i, rec] of r.recipients.entries()) {
        lines.push(`KEMRecipientInfo[${i}]: ${rec.kemAlg} (${rec.kemOid}), kemct=${rec.kemctLen} B, kdf=${rec.kdfName}, wrap=${rec.wrapName}, kekLength=${rec.kekLength} B, ukm=${rec.hasUkm}`);
        lines.push(`  CMSORIforKEMOtherInfo (DER hex): ${rec.cmsOriForKemOtherInfoHex}`);
      }
    }
    return { status: "ok", text: lines.join("\n"), json: r };
  },
});

const WIRE_PROTOCOL_OPTIONS = [
  { value: "tls13", label: "TLS 1.3 KeyShare (RFC 10024)", labelKey: "op.pqcTlsSshWireRfc.param.protocol.tls13" },
  { value: "openssh", label: "OpenSSH PQ Hybrid KEX (RFC 10042 / 9941)", labelKey: "op.pqcTlsSshWireRfc.param.protocol.openssh" },
];

const TLS_FRAMING_OPTIONS = [
  { value: "auto", label: "自动识别 (Extension / ClientHello / Entry)", labelKey: "op.pqcTlsSshWireRfc.param.framing.auto" },
  { value: "entry", label: "KeyShareEntry (group+len+payload)", labelKey: "op.pqcTlsSshWireRfc.param.framing.entry" },
  { value: "clientHello", label: "KeyShareClientHello", labelKey: "op.pqcTlsSshWireRfc.param.framing.clientHello" },
  { value: "extension", label: "TLS Extension 0x0033 (key_share)", labelKey: "op.pqcTlsSshWireRfc.param.framing.extension" },
];

const SSH_METHOD_OPTIONS = [
  { value: "auto", label: "自动（按长度识别）", labelKey: "op.pqcTlsSshWireRfc.param.sshMethod.auto" },
  { value: "mlkem768x25519-sha256", label: "mlkem768x25519-sha256 (RFC 10042)" },
  { value: "mlkem768nistp256-sha256", label: "mlkem768nistp256-sha256 (RFC 10042)" },
  { value: "mlkem1024nistp384-sha384", label: "mlkem1024nistp384-sha384 (RFC 10042)" },
  { value: "sntrup761x25519-sha512", label: "sntrup761x25519-sha512 (RFC 9941)" },
];

register({
  id: "pqcTlsSshWireRfc",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:post-quantum", "domain:networking", "scope:hybrid", "scope:format", "data:bytes"],
  family: "pqcProtocolRfc",
  familyLabel: "tlsSshWire",
  acceptsBytes: true,
  cat: "postQuantum",
  name: "TLS 1.3 (RFC 10024) 与 OpenSSH (RFC 10042/9941) 混合 KEX 线格式解析",
  desc: "解析并校验 TLS 1.3 RFC 10024 KeyShare 线结构（X25519MLKEM768 0x11EC / SecP256r1MLKEM768 0x11EB / SecP384r1MLKEM1024 0x11ED）与 OpenSSH 混合 KEX 报文（RFC 10042 mlkem768x25519-sha256 等与 RFC 9941 sntrup761x25519-sha512），含 ML-KEM 模数与非压缩点前缀校验",
  params: [
    { key: "protocol", label: "协议类型", labelKey: "op.pqcTlsSshWireRfc.param.protocol", type: "select", default: "tls13", options: WIRE_PROTOCOL_OPTIONS },
    { key: "framing", label: "TLS KeyShare 帧形态", labelKey: "op.pqcTlsSshWireRfc.param.framing", type: "select", default: "auto", options: TLS_FRAMING_OPTIONS },
    { key: "sshMethod", label: "OpenSSH KEX 算法", labelKey: "op.pqcTlsSshWireRfc.param.sshMethod", type: "select", default: "auto", options: SSH_METHOD_OPTIONS },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "线格式解析摘要 JSON", labelKey: "op.pqcTlsSshWireRfc.port.summary" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.pqcTlsSshWireRfc.port.status" },
    ],
  },
  run: (text, p = {}) => {
    const raw = p.rawBytes instanceof Uint8Array ? p.rawBytes : null;
    if ((p.protocol || "tls13") === "openssh") {
      const r = parseOpenSshPqKexPacket(text, { method: p.sshMethod || "auto", rawBytes: raw });
      const lines = [
        `协议: ${r.protocol} (${r.rfc})`,
        `方法: ${r.method} (顺序: ${r.order})`,
        `消息: ${r.msgName} (${r.msgType}) · 角色: ${r.role}`,
        `载荷长度: ${r.payloadLen} B = ${r.pqAlg} (${r.pqLen} B) || ${r.ecAlg} (${r.ecLen} B)`,
        `经典分量 (${r.ecAlg}): ${r.ecHex}`,
        `PQ 分量前缀: ${r.pqHexPrefix}...`,
      ];
      return { status: "ok", text: lines.join("\n"), json: r };
    }
    const r = parseTlsHybridKeyShare(text, { rawBytes: raw, framing: p.framing || "auto" });
    const lines = [`协议: ${r.protocol} (${r.rfc})`, `帧形态: ${r.framing}${r.extensionType ? ` (ext=${r.extensionType})` : ""}`, `总字节数: ${r.totalBytes} B`];
    for (const [i, e] of r.entries.entries()) {
      lines.push(`Entry[${i}]: ${e.group} (${e.codepoint}) · ${e.role} · 顺序: ${e.order}`);
      lines.push(`  key_exchange=${e.keyExchangeLen} B (${e.mlkemLabel}=${e.mlkemLen} B, ${e.ecLabel}=${e.ecLen} B, ss=${e.sharedSecretLen} B)`);
      lines.push(`  EC 分量: ${e.ecHex}`);
    }
    return { status: "ok", text: lines.join("\n"), json: r };
  },
});

const JOSE_COSE_MODE_OPTIONS = [
  { value: "auto", label: "自动识别 (JWK / JWS / COSE_Key / COSE_Sign1)", labelKey: "op.pqcJoseCoseRfc.param.mode.auto" },
  { value: "jwk", label: "JWK (kty=AKP) 解析与 Thumbprint", labelKey: "op.pqcJoseCoseRfc.param.mode.jwk" },
  { value: "jws", label: "JWS Compact / Protected Header 校验", labelKey: "op.pqcJoseCoseRfc.param.mode.jws" },
  { value: "coseKey", label: "COSE_Key (CBOR kty=7) 解析校验", labelKey: "op.pqcJoseCoseRfc.param.mode.coseKey" },
  { value: "coseSign1", label: "COSE_Sign1 (CBOR Tag 18) 解析校验", labelKey: "op.pqcJoseCoseRfc.param.mode.coseSign1" },
  { value: "jwkToCose", label: "JWK → COSE_Key (CBOR hex)", labelKey: "op.pqcJoseCoseRfc.param.mode.jwkToCose" },
  { value: "coseToJwk", label: "COSE_Key (CBOR) → JWK JSON", labelKey: "op.pqcJoseCoseRfc.param.mode.coseToJwk" },
];

register({
  id: "pqcJoseCoseRfc",
  metadataVersion: 1,
  actionKind: "transform",
  actionVerbs: { run: "convert" },
  tags: ["domain:post-quantum", "scope:format", "purpose:compliance", "data:token"],
  family: "pqcProtocolRfc",
  familyLabel: "joseCose",
  acceptsBytes: true,
  cat: "postQuantum",
  name: "JOSE / COSE ML-DSA 密钥与签名校验转换 (RFC 9964)",
  desc: "按 RFC 9964 解析、校验并互转 ML-DSA-44/65/87 的 JOSE JWK (kty=\"AKP\"，含 RFC 7638 Thumbprint)、JWS Compact/Protected Header、COSE_Key (kty=7, alg=-48/-49/-50, pub=-1, priv=-2 仅 32B 种子) 与 COSE_Sign1 (CBOR Tag 18)",
  params: [
    { key: "mode", label: "处理模式", labelKey: "op.pqcJoseCoseRfc.param.mode", type: "select", default: "auto", options: JOSE_COSE_MODE_OPTIONS },
    { key: "verifyPubHex", label: "可选验签公钥 (hex，用于 JWS/COSE_Sign1 真验签)", labelKey: "op.pqcJoseCoseRfc.param.verifyPubHex", type: "text", default: "", placeholder: "留空仅做结构与长度合规校验" },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "JOSE/COSE 结构摘要 JSON", labelKey: "op.pqcJoseCoseRfc.port.summary" },
      { key: "converted", source: "json", path: ["converted"], format: "text", optional: true, label: "转换产物 (JWK JSON 或 COSE CBOR hex)", labelKey: "op.pqcJoseCoseRfc.port.converted" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.pqcJoseCoseRfc.port.status" },
    ],
  },
  run: (text, p = {}) => {
    const mode = p.mode || "auto";
    const raw = p.rawBytes instanceof Uint8Array ? p.rawBytes : null;
    const verifyPubHex = p.verifyPubHex && String(p.verifyPubHex).trim() ? String(p.verifyPubHex).trim() : null;

    if (mode === "jwkToCose") {
      const c = convertMlDsaJwkToCoseKey(text);
      return {
        status: "ok",
        text: [`RFC 9964 JWK → COSE_Key (${c.spec.alg}, coseAlg=${c.spec.coseAlg})`, `JWK Thumbprint: ${c.jwkThumbprint}`, `COSE_Key CBOR (${c.cbor.length} B hex):`, c.hex].join("\n"),
        json: { rfc: "RFC 9964", alg: c.spec.alg, coseAlg: c.spec.coseAlg, jwkThumbprint: c.jwkThumbprint, cborBytes: c.cbor.length, converted: c.hex },
      };
    }
    if (mode === "coseToJwk") {
      const j = convertMlDsaCoseKeyToJwk(raw || text);
      return {
        status: "ok",
        text: [`RFC 9964 COSE_Key → JWK (${j.spec.alg})`, `JWK Thumbprint: ${j.thumbprint}`, "", j.json].join("\n"),
        json: { rfc: "RFC 9964", alg: j.spec.alg, jwkThumbprint: j.thumbprint, jwk: j.jwk, converted: j.json },
      };
    }

    let r;
    if (mode === "jwk") r = parseMlDsaJwk(text);
    else if (mode === "jws") r = parseMlDsaJws(text, { verifyPubHex });
    else if (mode === "coseKey") r = parseMlDsaCoseKey(text, { rawBytes: raw });
    else if (mode === "coseSign1") r = parseMlDsaCoseSign1(text, { rawBytes: raw, verifyPubHex });
    else {
      const trimmed = String(text || "").trim();
      if (!raw && trimmed.startsWith("{")) {
        const obj = JSON.parse(trimmed);
        r = obj.kty !== undefined ? parseMlDsaJwk(obj) : parseMlDsaJws(trimmed, { verifyPubHex });
      } else if (!raw && trimmed.split(".").length === 3 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+$/.test(trimmed)) {
        r = parseMlDsaJws(trimmed, { verifyPubHex });
      } else {
        try {
          r = parseMlDsaCoseKey(text, { rawBytes: raw });
        } catch {
          r = parseMlDsaCoseSign1(text, { rawBytes: raw, verifyPubHex });
        }
      }
    }

    const lines = [`标准: ${r.rfc} · 格式: ${r.format}`, `算法: ${r.alg}${r.coseAlg != null ? ` (COSE alg=${r.coseAlg})` : ""}`];
    if (r.jwkThumbprint) lines.push(`RFC 7638 JWK Thumbprint: ${r.jwkThumbprint}`);
    if (r.pubLen != null) lines.push(`公钥 pub: ${r.pubLen} B${r.hasPriv ? ` · 私钥种子 priv: ${r.privLen} B (一致性校验 ✓)` : ""}`);
    if (r.signatureLen != null) lines.push(`签名长度: ${r.signatureLen} B (期望 ${r.expectedSigLen} B ✓)${r.signatureVerified === true ? " · FIPS 204 验签通过 ✓" : ""}`);
    return { status: "ok", text: lines.join("\n"), json: r };
  },
});
