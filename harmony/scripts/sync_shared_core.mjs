#!/usr/bin/env node
/*
 * sync_shared_core.mjs — Deterministic single-source bridge from src/core/ into harmony/.
 *
 * Reads src/core/ (read-only) and the platform-agnostic capability fixture catalog
 * (read-only) to generate:
 *   1. entry/src/main/ets/generated/sharedCoreManifest.ts
 *        Strict ArkTS/TypeScript provenance, param schemas & representative-op catalog with SHA-256 digests.
 *   2. entry/src/main/ets/generated/core-sync/*.js
 *        Automated verbatim sync of pure-JS single-source modules (including qrcode.js & compress.js)
 *        + minimal zero-algorithm HarmonyOS adapter shims (zero hand-copied algorithm forks).
 *   3. entry/src/main/ets/generated/sharedCoreBridge.js + sharedCoreBridge.d.ts
 *        Typed ArkTS-JS interop bridge invoking synced src/core/ implementations,
 *        binding platform CSPRNG & zlib adapters, pure-JS QR matrix extraction, and recipe chaining.
 *
 * Determinism guarantee:
 *   - No timestamps, no host absolute paths, sorted keys/arrays, LF line endings.
 *   - Running twice back-to-back yields byte-for-byte identical outputs.
 *
 * Usage:
 *   node harmony/scripts/sync_shared_core.mjs
 *   node harmony/scripts/sync_shared_core.mjs --verify
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const HARMONY_ROOT = resolve(HERE, "..");
const REPO_ROOT = resolve(HARMONY_ROOT, "..");
const SRC_CORE_DIR = join(REPO_ROOT, "src", "core");
const GENERATED_DIR = join(HARMONY_ROOT, "entry", "src", "main", "ets", "generated");
const CORE_SYNC_DIR = join(GENERATED_DIR, "core-sync");

// Default relative location of the platform-agnostic capability fixture data layer.
const DEFAULT_CANDIDATES_DIR = join(REPO_ROOT, "资料", "工程留存", "T977", "candidates");

// Source modules tracked for SHA-256 provenance (read-only from src/core/).
const PROVENANCE_CORE_FILES = [
  "audioDecodeHelper.js",
  "base.js",
  "bitsource.js",
  "bkcrack.js",
  "bzip2Codec.js",
  "bytesIo.js",
  "cipherBytePresentation.js",
  "cipherRepresentation.js",
  "compress.js",
  "compressExt2.js",
  "dtmfWav.js",
  "exeTools.js",
  "hash.js",
  "hashExt.js",
  "inputContract.js",
  "modern.js",
  "qrcode.js",
  "randSource.js",
  "registerAll.js",
  "registry.js",
  "smModuleGate.js",
  "textUtils.js",
  "version.js",
  "zipCrack.js",
];

// Pure-JS single-source modules synced automatically into generated/core-sync/.
// Each file is copied deterministically from src/core/ (never hand-edited) and
// verified against its SHA-256 digest.
const VERBATIM_SYNC_FILES = [
  "audioDecodeHelper.js",
  "base.js",
  "bitsource.js",
  "bytesIo.js",
  "cipherBytePresentation.js",
  "cipherRepresentation.js",
  "compress.js",
  "dtmfWav.js",
  "hashExt.js",
  "inputContract.js",
  "modern.js",
  "qrcode.js",
  "smModuleGate.js",
  "textUtils.js",
];

// Map opId -> primary source module under src/core/ (authoritative mapping).
const OP_SOURCE_MODULE = {
  base64: "src/core/base.js",
  base32: "src/core/base.js",
  sha256: "src/core/hash.js",
  sm3: "src/core/hashExt.js",
  aes: "src/core/modern.js",
  bzip2Enc: "src/core/bzip2Codec.js",
  gzipCodec: "src/core/compress.js",
  qrGen: "src/core/qrcode.js",
  dtmfWav: "src/core/dtmfWav.js",
  generateUuid: "src/core/textUtils.js",
  bkcrackAttack: "src/core/bkcrack.js",
  jphswinLaunch: "src/core/exeTools.js",
  zipBrute: "src/core/zipCrack.js",
  asmDisasm: "unregistered",
};

const CLASSIFY_ONLY_CAPABILITIES = {
  bkcrackAttack: ["wasm-runtime", "promise-scheduler"],
  jphswinLaunch: ["native-bridge", "promise-scheduler"],
  zipBrute: ["worker-thread", "promise-scheduler"],
  asmDisasm: ["wasm-runtime"],
};

function sha256Buf(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function sha256Text(text) {
  return sha256Buf(Buffer.from(text, "utf8"));
}

function readVersion() {
  const versionText = readFileSync(join(SRC_CORE_DIR, "version.js"), "utf8");
  const m = versionText.match(/APP_VERSION\s*=\s*"([^"]+)"/);
  if (!m) throw new Error("Failed to extract APP_VERSION from src/core/version.js");
  return m[1];
}

function sanitizePublicHint(raw) {
  return String(raw || "")
    .replace(/\b(?:MT|T|M|B)\d+\b/g, "native host contract")
    .replace(/C:\\Users[^\s)]*/gi, "")
    .trim();
}

function escapeTsString(value) {
  return JSON.stringify(String(value ?? ""));
}

function renderStringArray(arr) {
  return "[" + arr.map((item) => escapeTsString(item)).join(", ") + "]";
}

function extractParamSpecs(op) {
  if (!op || !Array.isArray(op.params)) return [];
  const out = [];
  for (let i = 0; i < op.params.length; i++) {
    const p = op.params[i];
    if (!p || typeof p.key !== "string" || !p.key) continue;
    const rawType = String(p.type || "text").toLowerCase();
    let kind = "text";
    if (rawType === "bool" || rawType === "boolean") kind = "bool";
    else if (rawType === "number") kind = "number";
    else if (rawType === "select") kind = "select";
    const options = Array.isArray(p.options)
      ? p.options.map((opt) => (typeof opt === "string" ? opt : String(opt?.value ?? opt?.label ?? "")))
      : [];
    out.push({
      key: p.key,
      label: sanitizePublicHint(p.label || p.key),
      kind,
      defaultValue: p.default === undefined || p.default === null ? "" : String(p.default),
      options,
    });
  }
  return out;
}

function buildGeneratedRegistryShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Minimal HarmonyOS registry sink for synced single-source core modules (zero algorithm logic). */",
    "",
    "const _ops = new Map();",
    "",
    "export function register(op) {",
    "  if (!op || typeof op.id !== 'string' || !op.id) {",
    "    throw new Error('Core op must declare a non-empty string id');",
    "  }",
    "  _ops.set(op.id, op);",
    "  return op;",
    "}",
    "",
    "export function registerAlias(alias) {",
    "  if (alias && typeof alias.id === 'string') {",
    "    _ops.set(alias.id, alias);",
    "  }",
    "  return alias;",
    "}",
    "",
    "export function getSyncedOp(id) {",
    "  return _ops.get(id);",
    "}",
    "",
    "export function listSyncedOpIds() {",
    "  return Array.from(_ops.keys()).sort();",
    "}",
    "",
    "export function defaultSyncedParams(op) {",
    "  const out = {};",
    "  const defs = (op && Array.isArray(op.params)) ? op.params : [];",
    "  for (let i = 0; i < defs.length; i++) {",
    "    const def = defs[i];",
    "    if (def && typeof def.key === 'string') {",
    "      out[def.key] = def.default;",
    "    }",
    "  }",
    "  return out;",
    "}",
    "",
  ].join("\n");
}

function buildGeneratedRandSourceShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* HarmonyOS platform CryptoRandomService adapter shim (never falls back to Math.random). */",
    "",
    "let _provider = null;",
    "",
    "export function setHarmonyRandomProvider(fn) {",
    "  _provider = typeof fn === 'function' ? fn : null;",
    "}",
    "",
    "export function randomBytes(len) {",
    "  const count = Number(len);",
    "  if (!Number.isInteger(count) || count < 0) {",
    "    throw new RangeError('randomBytes length must be a non-negative integer');",
    "  }",
    "  if (count === 0) return new Uint8Array(0);",
    "  if (typeof _provider === 'function') {",
    "    const provided = _provider(count);",
    "    if (provided instanceof Uint8Array && provided.length === count) {",
    "      return provided;",
    "    }",
    "    throw new Error('CRYPTO_RANDOM_PROVIDER_INVALID: expected Uint8Array of exact length');",
    "  }",
    "  const g = typeof globalThis !== 'undefined' ? globalThis : null;",
    "  if (g && g.crypto && typeof g.crypto.getRandomValues === 'function') {",
    "    const out = new Uint8Array(count);",
    "    g.crypto.getRandomValues(out);",
    "    return out;",
    "  }",
    "  throw new Error('CRYPTO_RANDOM_UNAVAILABLE: platform crypto-random-source is not bound');",
    "}",
    "",
    "export const systemBytes = randomBytes;",
    "",
  ].join("\n");
}

function buildGeneratedSmSelfTestShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Minimal HarmonyOS boundary shim for smModuleGate dynamic import (zero algorithm logic). */",
    "",
    "export const HARMONY_SM_GATE_BOUNDARY = 'native-host-verification-required';",
    "",
  ].join("\n");
}

function buildGeneratedMcMapShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Minimal zero-canvas boundary shim for synced qrcode.js (native ArkUI Canvas renders matrix directly). */",
    "",
    "export function rgbaToDataURL(_rgba, width, height) {",
    "  return 'arkui-native-matrix://' + String(width) + 'x' + String(height);",
    "}",
    "",
  ].join("\n");
}

function buildGeneratedPcapDeepShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Minimal boundary shim for synced compress.js (deflate/gzip handled by HarmonyOS zlib or host streams). */",
    "",
    "export function inflateRaw(_data) {",
    "  throw new Error('PLATFORM_ZLIB_ADAPTER_REQUIRED: bind HarmonyOS BasicServicesKit zlib or host CompressionStream.');",
    "}",
    "",
  ].join("\n");
}

function buildSharedCoreBridgeJs() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Single-source JS-ArkTS runtime bridge invoking synced src/core/ modules. */",
    "",
    "// Ensure UTF-8 TextEncoder/TextDecoder and RFC 4648 btoa/atob exist on HarmonyOS JS runtime",
    "// before synced core modules initialize.",
    "(function ensureRuntimeCodecGlobals() {",
    "  const g = typeof globalThis !== 'undefined' ? globalThis : {};",
    "  if (typeof g.TextEncoder !== 'function') {",
    "    g.TextEncoder = class PureUtf8TextEncoder {",
    "      encode(str) {",
    "        const s = String(str == null ? '' : str);",
    "        const out = [];",
    "        for (let i = 0; i < s.length; i++) {",
    "          let code = s.charCodeAt(i);",
    "          if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {",
    "            const lo = s.charCodeAt(i + 1);",
    "            if (lo >= 0xdc00 && lo <= 0xdfff) {",
    "              code = ((code - 0xd800) << 10) + (lo - 0xdc00) + 0x10000;",
    "              i++;",
    "            }",
    "          }",
    "          if (code <= 0x7f) {",
    "            out.push(code);",
    "          } else if (code <= 0x7ff) {",
    "            out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));",
    "          } else if (code <= 0xffff) {",
    "            out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));",
    "          } else {",
    "            out.push(",
    "              0xf0 | (code >> 18),",
    "              0x80 | ((code >> 12) & 0x3f),",
    "              0x80 | ((code >> 6) & 0x3f),",
    "              0x80 | (code & 0x3f)",
    "            );",
    "          }",
    "        }",
    "        return new Uint8Array(out);",
    "      }",
    "    };",
    "  }",
    "  if (typeof g.TextDecoder !== 'function') {",
    "    g.TextDecoder = class PureUtf8TextDecoder {",
    "      constructor(_enc, opts) {",
    "        this.fatal = Boolean(opts && opts.fatal);",
    "      }",
    "      decode(input) {",
    "        const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || []);",
    "        let out = '';",
    "        for (let i = 0; i < bytes.length; ) {",
    "          const b0 = bytes[i++];",
    "          if (b0 < 0x80) {",
    "            out += String.fromCharCode(b0);",
    "          } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {",
    "            const b1 = bytes[i++];",
    "            if ((b1 & 0xc0) !== 0x80) {",
    "              if (this.fatal) throw new TypeError('Invalid UTF-8 continuation byte');",
    "              out += '\\uFFFD';",
    "            } else {",
    "              out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));",
    "            }",
    "          } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {",
    "            const b1 = bytes[i++];",
    "            const b2 = bytes[i++];",
    "            if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) {",
    "              if (this.fatal) throw new TypeError('Invalid UTF-8 3-byte sequence');",
    "              out += '\\uFFFD';",
    "            } else {",
    "              out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));",
    "            }",
    "          } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {",
    "            const b1 = bytes[i++];",
    "            const b2 = bytes[i++];",
    "            const b3 = bytes[i++];",
    "            if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {",
    "              if (this.fatal) throw new TypeError('Invalid UTF-8 4-byte sequence');",
    "              out += '\\uFFFD';",
    "            } else {",
    "              const cp = (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;",
    "              out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));",
    "            }",
    "          } else {",
    "            if (this.fatal) throw new TypeError('Invalid UTF-8 byte');",
    "            out += '\\uFFFD';",
    "          }",
    "        }",
    "        return out;",
    "      }",
    "    };",
    "  }",
    "  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';",
    "  if (typeof g.btoa !== 'function') {",
    "    g.btoa = function pureBtoa(bin) {",
    "      const s = String(bin);",
    "      let out = '';",
    "      for (let i = 0; i < s.length; i += 3) {",
    "        const c0 = s.charCodeAt(i);",
    "        const has1 = i + 1 < s.length;",
    "        const has2 = i + 2 < s.length;",
    "        const c1 = has1 ? s.charCodeAt(i + 1) : 0;",
    "        const c2 = has2 ? s.charCodeAt(i + 2) : 0;",
    "        if (c0 > 255 || c1 > 255 || c2 > 255) throw new Error('InvalidCharacterError');",
    "        out += B64[c0 >> 2];",
    "        out += B64[((c0 & 3) << 4) | (c1 >> 4)];",
    "        out += has1 ? B64[((c1 & 15) << 2) | (c2 >> 6)] : '=';",
    "        out += has2 ? B64[c2 & 63] : '=';",
    "      }",
    "      return out;",
    "    };",
    "  }",
    "  if (typeof g.atob !== 'function') {",
    "    const LUT = new Int16Array(256).fill(-1);",
    "    for (let i = 0; i < 64; i++) LUT[B64.charCodeAt(i)] = i;",
    "    g.atob = function pureAtob(input) {",
    "      const s = String(input).replace(/[\\t\\n\\f\\r ]+/g, '');",
    "      if (s.length % 4 === 1) throw new Error('InvalidCharacterError');",
    "      const clean = s.replace(/=+$/, '');",
    "      let out = '';",
    "      let bits = 0;",
    "      let bitLen = 0;",
    "      for (let i = 0; i < clean.length; i++) {",
    "        const code = clean.charCodeAt(i);",
    "        const v = code < 256 ? LUT[code] : -1;",
    "        if (v < 0) throw new Error('InvalidCharacterError');",
    "        bits = (bits << 6) | v;",
    "        bitLen += 6;",
    "        if (bitLen >= 8) {",
    "          bitLen -= 8;",
    "          out += String.fromCharCode((bits >> bitLen) & 0xff);",
    "        }",
    "      }",
    "      return out;",
    "    };",
    "  }",
    "})();",
    "",
    "import './core-sync/base.js';",
    "import './core-sync/hashExt.js';",
    "import './core-sync/modern.js';",
    "import './core-sync/dtmfWav.js';",
    "import './core-sync/compress.js';",
    "import { qrGenerate } from './core-sync/qrcode.js';",
    "import { generateUuid } from './core-sync/textUtils.js';",
    "import { sha256HexBytes } from './core-sync/smModuleGate.js';",
    "import { getSyncedOp, defaultSyncedParams } from './core-sync/registry.js';",
    "import { setHarmonyRandomProvider } from './core-sync/randSource.js';",
    "",
    "let _compressionProvider = null;",
    "",
    "export function bindRandomProvider(fn) {",
    "  setHarmonyRandomProvider(fn);",
    "}",
    "",
    "export function bindCompressionProvider(provider) {",
    "  if (provider && typeof provider.gzipCompress === 'function' && typeof provider.gzipDecompress === 'function') {",
    "    _compressionProvider = provider;",
    "  } else {",
    "    _compressionProvider = null;",
    "  }",
    "}",
    "",
    "function uint8ToBase64(bytes) {",
    "  let bin = '';",
    "  for (let i = 0; i < bytes.length; i++) {",
    "    bin += String.fromCharCode(bytes[i]);",
    "  }",
    "  return globalThis.btoa(bin);",
    "}",
    "",
    "function decodeCompressedInputBytes(rawStr) {",
    "  const compact = String(rawStr == null ? '' : rawStr).trim().replace(/\\s+/g, '');",
    "  if (compact.length === 0) {",
    "    throw new Error('GZIP decode input is empty');",
    "  }",
    "  if (/^[0-9a-fA-F]+$/.test(compact) && compact.length % 2 === 0 && compact.startsWith('1f8b')) {",
    "    const out = new Uint8Array(compact.length / 2);",
    "    for (let i = 0; i < compact.length; i += 2) {",
    "      out[i / 2] = parseInt(compact.slice(i, i + 2), 16);",
    "    }",
    "    return out;",
    "  }",
    "  const bin = globalThis.atob(compact);",
    "  const out = new Uint8Array(bin.length);",
    "  for (let i = 0; i < bin.length; i++) {",
    "    out[i] = bin.charCodeAt(i) & 0xff;",
    "  }",
    "  return out;",
    "}",
    "",
    "function bytesToHexString(bytes) {",
    "  let s = '';",
    "  for (let i = 0; i < bytes.length; i++) {",
    "    s += bytes[i].toString(16).padStart(2, '0');",
    "  }",
    "  return s;",
    "}",
    "",
    "export async function executeSyncedCoreOp(opId, direction, inputText, paramsJson) {",
    "  let parsedParams = {};",
    "  if (paramsJson && String(paramsJson).trim().length > 0) {",
    "    try {",
    "      const candidate = JSON.parse(String(paramsJson));",
    "      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {",
    "        return {",
    "          ok: false,",
    "          outputText: '',",
    "          artifactName: '',",
    "          artifactMime: '',",
    "          artifactByteLength: 0,",
    "          errorCode: 'INVALID_PARAMS_JSON',",
    "          errorMessage: 'Parameters payload must be a JSON object'",
    "        };",
    "      }",
    "      parsedParams = candidate;",
    "    } catch (err) {",
    "      return {",
    "        ok: false,",
    "        outputText: '',",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        errorCode: 'INVALID_PARAMS_JSON',",
    "        errorMessage: String(err && err.message ? err.message : err)",
    "      };",
    "    }",
    "  }",
    "",
    "  try {",
    "    if (opId === 'sha256') {",
    "      const text = String(inputText == null ? '' : inputText);",
    "      if (parsedParams.requireNonEmpty && text.length === 0) {",
    "        return {",
    "          ok: false,",
    "          outputText: '',",
    "          artifactName: '',",
    "          artifactMime: '',",
    "          artifactByteLength: 0,",
    "          errorCode: 'EMPTY_INPUT_NOT_ALLOWED',",
    "          errorMessage: 'SHA-256 strict mode requires non-empty input'",
    "        };",
    "      }",
    "      const bytes = new TextEncoder().encode(text);",
    "      const digest = sha256HexBytes(bytes);",
    "      return {",
    "        ok: true,",
    "        outputText: digest,",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "",
    "    if (opId === 'generateUuid') {",
    "      const value = generateUuid(String(inputText == null ? '' : inputText), parsedParams);",
    "      return {",
    "        ok: true,",
    "        outputText: String(value),",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "",
    "    if (opId === 'qrGen') {",
    "      const text = String(inputText == null ? '' : inputText);",
    "      const qr = qrGenerate(text, parsedParams);",
    "      const payload = {",
    "        version: qr.version,",
    "        size: qr.size,",
    "        ecl: qr.ecl,",
    "        mask: qr.mask,",
    "        mode: qr.mode,",
    "        matrix: qr.matrix,",
    "        renderer: 'arkui-native-canvas',",
    "        domCanvasUsed: false",
    "      };",
    "      return {",
    "        ok: true,",
    "        outputText: JSON.stringify(payload),",
    "        artifactName: 'qr-v' + String(qr.version) + '-' + String(qr.size) + 'x' + String(qr.size) + '.json',",
    "        artifactMime: 'application/json',",
    "        artifactByteLength: qr.size * qr.size,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "",
    "    if (opId === 'gzipCodec') {",
    "      if (_compressionProvider !== null) {",
    "        if (direction === 'decode') {",
    "          const rawBytes = decodeCompressedInputBytes(inputText);",
    "          const decomp = await _compressionProvider.gzipDecompress(rawBytes);",
    "          if (!decomp || !decomp.ok) {",
    "            return {",
    "              ok: false,",
    "              outputText: '',",
    "              artifactName: '',",
    "              artifactMime: '',",
    "              artifactByteLength: 0,",
    "              errorCode: (decomp && decomp.errorCode) ? decomp.errorCode : 'ZLIB_DECOMPRESS_FAILED',",
    "              errorMessage: (decomp && decomp.errorMessage) ? decomp.errorMessage : 'Platform zlib decompress failed'",
    "            };",
    "          }",
    "          let decodedText = '';",
    "          try {",
    "            decodedText = new TextDecoder('utf-8', { fatal: true }).decode(decomp.bytes);",
    "          } catch (_utfErr) {",
    "            decodedText = bytesToHexString(decomp.bytes);",
    "          }",
    "          return {",
    "            ok: true,",
    "            outputText: decodedText,",
    "            artifactName: '',",
    "            artifactMime: '',",
    "            artifactByteLength: decomp.byteLength || decomp.bytes.length,",
    "            errorCode: '',",
    "            errorMessage: ''",
    "          };",
    "        } else {",
    "          const srcBytes = new TextEncoder().encode(String(inputText == null ? '' : inputText));",
    "          const comp = await _compressionProvider.gzipCompress(srcBytes);",
    "          if (!comp || !comp.ok) {",
    "            return {",
    "              ok: false,",
    "              outputText: '',",
    "              artifactName: '',",
    "              artifactMime: '',",
    "              artifactByteLength: 0,",
    "              errorCode: (comp && comp.errorCode) ? comp.errorCode : 'ZLIB_COMPRESS_FAILED',",
    "              errorMessage: (comp && comp.errorMessage) ? comp.errorMessage : 'Platform zlib compress failed'",
    "            };",
    "          }",
    "          return {",
    "            ok: true,",
    "            outputText: uint8ToBase64(comp.bytes),",
    "            artifactName: 'out.gz',",
    "            artifactMime: 'application/gzip',",
    "            artifactByteLength: comp.byteLength || comp.bytes.length,",
    "            errorCode: '',",
    "            errorMessage: ''",
    "          };",
    "        }",
    "      }",
    "      if (typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function') {",
    "        return {",
    "          ok: false,",
    "          outputText: '',",
    "          artifactName: '',",
    "          artifactMime: '',",
    "          artifactByteLength: 0,",
    "          errorCode: 'PLATFORM_STREAM_CODEC_REQUIRED',",
    "          errorMessage: 'Host CompressionStream unavailable and BasicServicesKit zlib adapter not bound.'",
    "        };",
    "      }",
    "    }",
    "",
    "    const op = getSyncedOp(opId);",
    "    if (!op) {",
    "      return {",
    "        ok: false,",
    "        outputText: '',",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        errorCode: 'OP_NOT_BOUND_IN_SYNCED_CORE',",
    "        errorMessage: 'Operation ' + opId + ' is not bound in the pure-JS core bridge'",
    "      };",
    "    }",
    "",
    "    const handler = op[direction] || op.run || op.encode || op.decode;",
    "    if (typeof handler !== 'function') {",
    "      return {",
    "        ok: false,",
    "        outputText: '',",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        errorCode: 'UNSUPPORTED_DIRECTION',",
    "        errorMessage: 'Operation ' + opId + ' does not implement direction ' + direction",
    "      };",
    "    }",
    "",
    "    const merged = Object.assign(defaultSyncedParams(op), parsedParams);",
    "    const raw = await Promise.resolve(handler(String(inputText == null ? '' : inputText), merged));",
    "    if (typeof raw === 'string') {",
    "      return {",
    "        ok: true,",
    "        outputText: raw,",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "    if (raw && typeof raw === 'object') {",
    "      const firstFile = Array.isArray(raw.files) && raw.files.length > 0 ? raw.files[0] : null;",
    "      const byteLen = firstFile && firstFile.bytes ? firstFile.bytes.length : (raw.bytes ? raw.bytes.length : 0);",
    "      return {",
    "        ok: true,",
    "        outputText: String(raw.text == null ? '' : raw.text),",
    "        artifactName: firstFile && firstFile.name ? String(firstFile.name) : '',",
    "        artifactMime: firstFile && firstFile.mime ? String(firstFile.mime) : '',",
    "        artifactByteLength: byteLen,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "    return {",
    "      ok: false,",
    "      outputText: '',",
    "      artifactName: '',",
    "      artifactMime: '',",
    "      artifactByteLength: 0,",
    "      errorCode: 'EMPTY_CORE_RESULT',",
    "      errorMessage: 'Operation ' + opId + ' returned an empty result'",
    "    };",
    "  } catch (err) {",
    "    return {",
    "      ok: false,",
    "      outputText: '',",
    "      artifactName: '',",
    "      artifactMime: '',",
    "      artifactByteLength: 0,",
    "      errorCode: 'CORE_EXECUTION_ERROR',",
    "      errorMessage: String(err && err.message ? err.message : err)",
    "    };",
    "  }",
    "}",
    "",
    "export async function executeSyncedRecipe(steps, inputText, isCancelledFn) {",
    "  const stepList = Array.isArray(steps) ? steps : [];",
    "  if (stepList.length === 0) {",
    "    return {",
    "      ok: false,",
    "      status: 'ERROR',",
    "      signal: 'ERROR',",
    "      finalOutputText: '',",
    "      completedSteps: 0,",
    "      totalSteps: 0,",
    "      failedStepIndex: -1,",
    "      errorCode: 'EMPTY_RECIPE',",
    "      errorMessage: 'Recipe must contain at least one step',",
    "      steps: []",
    "    };",
    "  }",
    "  const checkCancelled = typeof isCancelledFn === 'function' ? isCancelledFn : () => false;",
    "  const results = [];",
    "  let current = String(inputText == null ? '' : inputText);",
    "  for (let i = 0; i < stepList.length; i++) {",
    "    if (checkCancelled(i)) {",
    "      return {",
    "        ok: false,",
    "        status: 'CANCELLED',",
    "        signal: 'ERROR',",
    "        finalOutputText: '',",
    "        completedSteps: i,",
    "        totalSteps: stepList.length,",
    "        failedStepIndex: i,",
    "        errorCode: 'TASK_CANCELLED',",
    "        errorMessage: 'Recipe cancelled before step ' + String(i + 1),",
    "        steps: results",
    "      };",
    "    }",
    "    const st = stepList[i];",
    "    const out = await executeSyncedCoreOp(st.opId, st.direction || 'run', current, st.paramsJson || '{}');",
    "    results.push({ stepIndex: i, opId: st.opId, direction: st.direction || 'run', result: out });",
    "    if (checkCancelled(i + 1)) {",
    "      return {",
    "        ok: false,",
    "        status: 'CANCELLED',",
    "        signal: 'ERROR',",
    "        finalOutputText: '',",
    "        completedSteps: i + 1,",
    "        totalSteps: stepList.length,",
    "        failedStepIndex: i,",
    "        errorCode: 'TASK_CANCELLED',",
    "        errorMessage: 'Recipe cancelled after step ' + String(i + 1),",
    "        steps: results",
    "      };",
    "    }",
    "    if (!out.ok) {",
    "      return {",
    "        ok: false,",
    "        status: 'ERROR',",
    "        signal: 'ERROR',",
    "        finalOutputText: '',",
    "        completedSteps: i,",
    "        totalSteps: stepList.length,",
    "        failedStepIndex: i,",
    "        errorCode: out.errorCode || 'STEP_FAILED',",
    "        errorMessage: out.errorMessage || 'Recipe step failed',",
    "        steps: results",
    "      };",
    "    }",
    "    current = out.outputText;",
    "  }",
    "  return {",
    "    ok: true,",
    "    status: 'COMPLETED',",
    "    signal: 'NORMAL',",
    "    finalOutputText: current,",
    "    completedSteps: stepList.length,",
    "    totalSteps: stepList.length,",
    "    failedStepIndex: -1,",
    "    errorCode: '',",
    "    errorMessage: '',",
    "    steps: results",
    "  };",
    "}",
    "",
  ].join("\n");
}

function buildSharedCoreBridgeDts() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "",
    "export interface BridgeCompressionResult {",
    "  ok: boolean;",
    "  bytes: Uint8Array;",
    "  byteLength: number;",
    "  errorCode: string;",
    "  errorMessage: string;",
    "}",
    "",
    "export interface BridgeCompressionProvider {",
    "  gzipCompress(data: Uint8Array): Promise<BridgeCompressionResult>;",
    "  gzipDecompress(data: Uint8Array, maxOutputBytes?: number): Promise<BridgeCompressionResult>;",
    "}",
    "",
    "export interface BridgeExecutionOutput {",
    "  ok: boolean;",
    "  outputText: string;",
    "  artifactName: string;",
    "  artifactMime: string;",
    "  artifactByteLength: number;",
    "  errorCode: string;",
    "  errorMessage: string;",
    "}",
    "",
    "export interface BridgeRecipeStep {",
    "  opId: string;",
    "  direction: string;",
    "  paramsJson: string;",
    "}",
    "",
    "export interface BridgeRecipeStepOutput {",
    "  stepIndex: number;",
    "  opId: string;",
    "  direction: string;",
    "  result: BridgeExecutionOutput;",
    "}",
    "",
    "export interface BridgeRecipeOutput {",
    "  ok: boolean;",
    "  status: string;",
    "  signal: string;",
    "  finalOutputText: string;",
    "  completedSteps: number;",
    "  totalSteps: number;",
    "  failedStepIndex: number;",
    "  errorCode: string;",
    "  errorMessage: string;",
    "  steps: BridgeRecipeStepOutput[];",
    "}",
    "",
    "export declare function bindRandomProvider(fn: ((length: number) => Uint8Array) | null): void;",
    "",
    "export declare function bindCompressionProvider(provider: BridgeCompressionProvider | null): void;",
    "",
    "export declare function executeSyncedCoreOp(",
    "  opId: string,",
    "  direction: string,",
    "  inputText: string,",
    "  paramsJson: string",
    "): Promise<BridgeExecutionOutput>;",
    "",
    "export declare function executeSyncedRecipe(",
    "  steps: BridgeRecipeStep[],",
    "  inputText: string,",
    "  isCancelledFn?: (stepIndex: number) => boolean",
    "): Promise<BridgeRecipeOutput>;",
    "",
  ].join("\n");
}

function buildManifestTs({
  appVersion,
  totalRegistryOps,
  sourceFiles,
  syncedCoreFiles,
  provenanceSha256,
  representativeOps,
  classifyOnlyOps,
  signalSpecs,
}) {
  const lines = [];
  lines.push("/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT BY HAND. */");
  lines.push("/* Single source of truth: src/core/ (read-only) + capability fixture catalog. */");
  lines.push("");
  lines.push("export interface SourceProvenanceEntry {");
  lines.push("  relativePath: string;");
  lines.push("  bytes: number;");
  lines.push("  sha256: string;");
  lines.push("}");
  lines.push("");
  lines.push("export interface SyncedCoreEntry {");
  lines.push("  sourceRelativePath: string;");
  lines.push("  syncedRelativePath: string;");
  lines.push("  sourceBytes: number;");
  lines.push("  sourceSha256: string;");
  lines.push("  syncedBytes: number;");
  lines.push("  syncedSha256: string;");
  lines.push("  transformRule: string;");
  lines.push("}");
  lines.push("");
  lines.push("export interface SharedCoreProvenance {");
  lines.push("  appVersion: string;");
  lines.push("  singleSourceRule: string;");
  lines.push("  totalRegistryOps: number;");
  lines.push("  provenanceSha256: string;");
  lines.push("  sourceFiles: SourceProvenanceEntry[];");
  lines.push("  syncedCoreFiles: SyncedCoreEntry[];");
  lines.push("}");
  lines.push("");
  lines.push("export interface GeneratedParamSpec {");
  lines.push("  key: string;");
  lines.push("  label: string;");
  lines.push("  kind: string;");
  lines.push("  defaultValue: string;");
  lines.push("  options: string[];");
  lines.push("}");
  lines.push("");
  lines.push("export interface GeneratedOpSpec {");
  lines.push("  opId: string;");
  lines.push("  canonicalId: string;");
  lines.push("  category: string;");
  lines.push("  capabilityClass: string;");
  lines.push("  authority: string;");
  lines.push("  sourceModule: string;");
  lines.push("  sourceSha256: string;");
  lines.push("  directions: string[];");
  lines.push("  requiredCapabilities: string[];");
  lines.push("  acceptsBytes: boolean;");
  lines.push("  requiresBridge: boolean;");
  lines.push("  hostRisk: string;");
  lines.push("  adaptationHint: string;");
  lines.push("  sampleInput: string;");
  lines.push("  sampleDirection: string;");
  lines.push("  sampleParamsJson: string;");
  lines.push("  sampleExpect: string;");
  lines.push("  classifyOnly: boolean;");
  lines.push("  whyNotRun: string;");
  lines.push("  deviceTested: boolean;");
  lines.push("  paramSpecs: GeneratedParamSpec[];");
  lines.push("}");
  lines.push("");
  lines.push("export interface SignalContractSpec {");
  lines.push("  kind: string;");
  lines.push("  when: string;");
  lines.push("  observable: string;");
  lines.push("  mustNot: string;");
  lines.push("}");
  lines.push("");
  lines.push("export const SHARED_CORE_PROVENANCE: SharedCoreProvenance = {");
  lines.push(`  appVersion: ${escapeTsString(appVersion)},`);
  lines.push(`  singleSourceRule: "generated-from-src-core-read-only",`);
  lines.push(`  totalRegistryOps: ${totalRegistryOps},`);
  lines.push(`  provenanceSha256: ${escapeTsString(provenanceSha256)},`);
  lines.push("  sourceFiles: [");
  for (const s of sourceFiles) {
    lines.push(
      `    { relativePath: ${escapeTsString(s.relativePath)}, bytes: ${s.bytes}, sha256: ${escapeTsString(s.sha256)} },`
    );
  }
  lines.push("  ],");
  lines.push("  syncedCoreFiles: [");
  for (const s of syncedCoreFiles) {
    lines.push(
      `    { sourceRelativePath: ${escapeTsString(s.sourceRelativePath)}, syncedRelativePath: ${escapeTsString(s.syncedRelativePath)}, sourceBytes: ${s.sourceBytes}, sourceSha256: ${escapeTsString(s.sourceSha256)}, syncedBytes: ${s.syncedBytes}, syncedSha256: ${escapeTsString(s.syncedSha256)}, transformRule: ${escapeTsString(s.transformRule)} },`
    );
  }
  lines.push("  ]");
  lines.push("};");
  lines.push("");

  const emitOpArray = (constName, list) => {
    lines.push(`export const ${constName}: GeneratedOpSpec[] = [`);
    for (const op of list) {
      lines.push("  {");
      lines.push(`    opId: ${escapeTsString(op.opId)},`);
      lines.push(`    canonicalId: ${escapeTsString(op.canonicalId)},`);
      lines.push(`    category: ${escapeTsString(op.category)},`);
      lines.push(`    capabilityClass: ${escapeTsString(op.capabilityClass)},`);
      lines.push(`    authority: ${escapeTsString(op.authority)},`);
      lines.push(`    sourceModule: ${escapeTsString(op.sourceModule)},`);
      lines.push(`    sourceSha256: ${escapeTsString(op.sourceSha256)},`);
      lines.push(`    directions: ${renderStringArray(op.directions)},`);
      lines.push(`    requiredCapabilities: ${renderStringArray(op.requiredCapabilities)},`);
      lines.push(`    acceptsBytes: ${op.acceptsBytes ? "true" : "false"},`);
      lines.push(`    requiresBridge: ${op.requiresBridge ? "true" : "false"},`);
      lines.push(`    hostRisk: ${escapeTsString(op.hostRisk)},`);
      lines.push(`    adaptationHint: ${escapeTsString(op.adaptationHint)},`);
      lines.push(`    sampleInput: ${escapeTsString(op.sampleInput)},`);
      lines.push(`    sampleDirection: ${escapeTsString(op.sampleDirection)},`);
      lines.push(`    sampleParamsJson: ${escapeTsString(op.sampleParamsJson)},`);
      lines.push(`    sampleExpect: ${escapeTsString(op.sampleExpect)},`);
      lines.push(`    classifyOnly: ${op.classifyOnly ? "true" : "false"},`);
      lines.push(`    whyNotRun: ${escapeTsString(op.whyNotRun)},`);
      lines.push(`    deviceTested: false,`);
      lines.push("    paramSpecs: [");
      for (const ps of op.paramSpecs || []) {
        lines.push(
          `      { key: ${escapeTsString(ps.key)}, label: ${escapeTsString(ps.label)}, kind: ${escapeTsString(ps.kind)}, defaultValue: ${escapeTsString(ps.defaultValue)}, options: ${renderStringArray(ps.options)} },`
        );
      }
      lines.push("    ]");
      lines.push("  },");
    }
    lines.push("];");
    lines.push("");
  };

  emitOpArray("REPRESENTATIVE_OP_SPECS", representativeOps);
  emitOpArray("CLASSIFY_ONLY_OP_SPECS", classifyOnlyOps);

  lines.push("export const SIGNAL_CONTRACT_SPECS: SignalContractSpec[] = [");
  for (const sig of signalSpecs) {
    lines.push("  {");
    lines.push(`    kind: ${escapeTsString(sig.kind)},`);
    lines.push(`    when: ${escapeTsString(sig.when)},`);
    lines.push(`    observable: ${escapeTsString(sig.observable)},`);
    lines.push(`    mustNot: ${escapeTsString(sig.mustNot)}`);
    lines.push("  },");
  }
  lines.push("];");
  lines.push("");
  return lines.join("\n");
}

async function main() {
  const argv = process.argv.slice(2);
  const verifyOnly = argv.includes("--verify");
  let candidatesDir = DEFAULT_CANDIDATES_DIR;
  const fxIdx = argv.indexOf("--candidates");
  if (fxIdx >= 0 && argv[fxIdx + 1]) {
    candidatesDir = resolve(argv[fxIdx + 1]);
  }

  const fixtures = JSON.parse(readFileSync(join(candidatesDir, "fixtures.json"), "utf8"));
  const platformContract = JSON.parse(readFileSync(join(candidatesDir, "platform-contract.json"), "utf8"));
  const signals = JSON.parse(readFileSync(join(candidatesDir, "signals.json"), "utf8"));

  // Load live read-only src/core registry to extract canonical IDs, categories, directions, param schemas.
  await import(pathToFileURL(join(SRC_CORE_DIR, "registerAll.js")).href);
  const { OPS, getOp, canonicalOpId } = await import(pathToFileURL(join(SRC_CORE_DIR, "registry.js")).href);

  const appVersion = readVersion();

  // Compute exact SHA-256 provenance of every tracked src/core/ source file.
  const sourceHashMap = new Map();
  const sourceFiles = [];
  for (const name of [...PROVENANCE_CORE_FILES].sort()) {
    const fullPath = join(SRC_CORE_DIR, name);
    const buf = readFileSync(fullPath);
    const sha256 = sha256Buf(buf);
    const rel = `src/core/${name}`;
    sourceHashMap.set(rel, sha256);
    sourceFiles.push({ relativePath: rel, bytes: buf.length, sha256 });
  }

  // Prepare synced pure-JS core files (automated from src/core/, never hand-edited).
  // HarmonyOS es2abc (API 26) does not implement `import.meta.url` ("Unimplemented code path"),
  // so deterministic build-time sync replaces that single metadata literal when present and
  // records both sourceSha256 and syncedSha256 in sharedCoreManifest.ts.
  const plannedFiles = new Map();
  const syncedCoreFiles = [];
  for (const name of [...VERBATIM_SYNC_FILES].sort()) {
    const srcPath = join(SRC_CORE_DIR, name);
    const srcBuf = readFileSync(srcPath);
    const sourceSha256 = sha256Buf(srcBuf);
    let syncedBuf = srcBuf;
    let transformRule = "verbatim-byte-equal";

    if (name === "textUtils.js") {
      const originalText = srcBuf.toString("utf8");
      const needle = "const SRC = import.meta.url;";
      if (!originalText.includes(needle)) {
        throw new Error("Expected `const SRC = import.meta.url;` in src/core/textUtils.js");
      }
      const transformed = originalText.replace(needle, 'const SRC = "src/core/textUtils.js";');
      syncedBuf = Buffer.from(transformed, "utf8");
      transformRule = "es2abc-compat:replace-import-meta-url-with-static-path";
    }

    const syncedSha256 = sha256Buf(syncedBuf);
    const targetAbs = join(CORE_SYNC_DIR, name);
    const syncedRel = `harmony/entry/src/main/ets/generated/core-sync/${name}`;
    syncedCoreFiles.push({
      sourceRelativePath: `src/core/${name}`,
      syncedRelativePath: syncedRel,
      sourceBytes: srcBuf.length,
      sourceSha256,
      syncedBytes: syncedBuf.length,
      syncedSha256,
      transformRule,
    });
    plannedFiles.set(targetAbs, syncedBuf);
  }

  // Adapter shims (zero algorithm code).
  plannedFiles.set(join(CORE_SYNC_DIR, "registry.js"), Buffer.from(buildGeneratedRegistryShim(), "utf8"));
  plannedFiles.set(join(CORE_SYNC_DIR, "randSource.js"), Buffer.from(buildGeneratedRandSourceShim(), "utf8"));
  plannedFiles.set(join(CORE_SYNC_DIR, "smSelfTest.js"), Buffer.from(buildGeneratedSmSelfTestShim(), "utf8"));
  plannedFiles.set(join(CORE_SYNC_DIR, "mcMap.js"), Buffer.from(buildGeneratedMcMapShim(), "utf8"));
  plannedFiles.set(join(CORE_SYNC_DIR, "pcapDeep.js"), Buffer.from(buildGeneratedPcapDeepShim(), "utf8"));
  plannedFiles.set(join(GENERATED_DIR, "sharedCoreBridge.js"), Buffer.from(buildSharedCoreBridgeJs(), "utf8"));
  plannedFiles.set(join(GENERATED_DIR, "sharedCoreBridge.d.ts"), Buffer.from(buildSharedCoreBridgeDts(), "utf8"));

  const provenanceSha256 = sha256Text(
    JSON.stringify({ appVersion, sourceFiles, syncedCoreFiles })
  );

  // Build representative op specs from fixtures.json + platform-contract.json + live src/core registry.
  const representativeOps = fixtures.fixtures.map((fx) => {
    const op = getOp(fx.opId);
    if (!op) throw new Error(`Representative op missing from src/core registry: ${fx.opId}`);
    const dirs = [];
    if (typeof op.encode === "function") dirs.push("encode");
    if (typeof op.decode === "function") dirs.push("decode");
    if (typeof op.run === "function") dirs.push("run");

    const sourceModule = OP_SOURCE_MODULE[fx.opId] || "unknown";
    const sourceSha256 = sourceHashMap.get(sourceModule) || "";
    const riskInfo = (platformContract.perOpHostRisk && platformContract.perOpHostRisk[fx.opId]) || {};
    const sampleParams = { ...(fx.data?.params || {}) };
    const sampleDirection = sampleParams.direction || (dirs.includes("run") ? "run" : dirs[0] || "run");
    delete sampleParams.direction;

    // Sort param keys for deterministic JSON output.
    const sortedParams = {};
    for (const k of Object.keys(sampleParams).sort()) {
      sortedParams[k] = sampleParams[k];
    }

    return {
      opId: fx.opId,
      canonicalId: canonicalOpId(fx.opId),
      category: op.cat || "general",
      capabilityClass: sanitizePublicHint(fx.capabilityClass || ""),
      authority: sanitizePublicHint(fx.authority || ""),
      sourceModule,
      sourceSha256,
      directions: dirs,
      requiredCapabilities: Array.isArray(fx.requiredCapabilities) ? [...fx.requiredCapabilities] : [],
      acceptsBytes: Boolean(op.acceptsBytes),
      requiresBridge: Boolean(op.requiresBridge),
      hostRisk: String(riskInfo.risk || fx.adaptationHint || "unknown"),
      adaptationHint: sanitizePublicHint(riskInfo.hint || ""),
      sampleInput: String(fx.data?.input ?? ""),
      sampleDirection,
      sampleParamsJson: Object.keys(sortedParams).length ? JSON.stringify(sortedParams) : "{}",
      sampleExpect: sanitizePublicHint(String(fx.data?.expect ?? "")),
      classifyOnly: false,
      whyNotRun: "",
      deviceTested: false,
      paramSpecs: extractParamSpecs(op),
    };
  });

  // Build classify-only op specs (including native-bridge jphswinLaunch & WASM/heavy ops).
  const classifyOnlyOps = (fixtures.classifyOnly || []).map((entry) => {
    const op = getOp(entry.opId);
    const dirs = [];
    if (op) {
      if (typeof op.encode === "function") dirs.push("encode");
      if (typeof op.decode === "function") dirs.push("decode");
      if (typeof op.run === "function") dirs.push("run");
    } else {
      dirs.push("run");
    }
    const sourceModule = OP_SOURCE_MODULE[entry.opId] || "unregistered";
    const sourceSha256 = sourceHashMap.get(sourceModule) || "";
    const reqCaps = CLASSIFY_ONLY_CAPABILITIES[entry.opId] || ["wasm-runtime"];
    return {
      opId: entry.opId,
      canonicalId: op ? canonicalOpId(entry.opId) : entry.opId,
      category: op?.cat || "analysis",
      capabilityClass: "classify-only",
      authority: "host-capability-boundary",
      sourceModule,
      sourceSha256,
      directions: dirs,
      requiredCapabilities: reqCaps,
      acceptsBytes: Boolean(op?.acceptsBytes),
      requiresBridge: Boolean(op?.requiresBridge) || reqCaps.includes("native-bridge"),
      hostRisk: "blocked",
      adaptationHint: sanitizePublicHint(entry.whyNotRun || ""),
      sampleInput: "",
      sampleDirection: dirs[0] || "run",
      sampleParamsJson: "{}",
      sampleExpect: "EXPLICIT_UNSUPPORTED",
      classifyOnly: true,
      whyNotRun: sanitizePublicHint(entry.whyNotRun || ""),
      deviceTested: false,
      paramSpecs: extractParamSpecs(op),
    };
  });

  const signalSpecs = ["NORMAL", "UNSUPPORTED", "ERROR"].map((kind) => {
    const def = signals.signals?.[kind] || {};
    return {
      kind,
      when: sanitizePublicHint(String(def.when || "")),
      observable: sanitizePublicHint(String(def.observable || "")),
      mustNot: sanitizePublicHint(String(def.mustNot || "")),
    };
  });

  const manifestContent = buildManifestTs({
    appVersion,
    totalRegistryOps: OPS.length,
    sourceFiles,
    syncedCoreFiles,
    provenanceSha256,
    representativeOps,
    classifyOnlyOps,
    signalSpecs,
  });
  plannedFiles.set(join(GENERATED_DIR, "sharedCoreManifest.ts"), Buffer.from(manifestContent, "utf8"));

  if (verifyOnly) {
    const mismatches = [];
    for (const [absPath, expectedBuf] of plannedFiles.entries()) {
      if (!existsSync(absPath)) {
        mismatches.push({ path: absPath, reason: "missing" });
        continue;
      }
      const actualBuf = readFileSync(absPath);
      if (!actualBuf.equals(expectedBuf)) {
        mismatches.push({
          path: absPath,
          reason: "sha256-mismatch",
          expected: sha256Buf(expectedBuf),
          actual: sha256Buf(actualBuf),
        });
      }
    }
    const ok = mismatches.length === 0;
    console.log(JSON.stringify({
      mode: "verify",
      ok,
      appVersion,
      totalRegistryOps: OPS.length,
      provenanceSha256,
      filesChecked: plannedFiles.size,
      mismatches,
    }, null, 2));
    process.exit(ok ? 0 : 1);
  }

  mkdirSync(CORE_SYNC_DIR, { recursive: true });
  const written = [];
  for (const [absPath, buf] of plannedFiles.entries()) {
    writeFileSync(absPath, buf);
    written.push({
      path: absPath.slice(REPO_ROOT.length + 1).replace(/\\/g, "/"),
      bytes: buf.length,
      sha256: sha256Buf(buf),
    });
  }
  written.sort((a, b) => a.path.localeCompare(b.path));

  console.log(JSON.stringify({
    mode: "sync",
    ok: true,
    appVersion,
    totalRegistryOps: OPS.length,
    provenanceSha256,
    syncedFileCount: written.length,
    written,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
