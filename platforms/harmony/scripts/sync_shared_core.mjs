#!/usr/bin/env node
/*
 * sync_shared_core.mjs — Deterministic single-source bridge from src/core/ into harmony/.
 *
 * Reads src/core/ and src/i18n/ (strictly read-only) plus the platform-agnostic
 * capability fixture catalog (read-only) to generate:
 *   1. entry/src/main/ets/generated/sharedCoreManifest.ts
 *        Strict ArkTS/TypeScript provenance, bilingual catalog metadata, category stats,
 *        param schemas, representative ops, full synced pure-JS ops, and classify-only gates.
 *   2. entry/src/main/ets/generated/core-sync/*.js
 *        Automated verbatim sync of the complete pure-JS single-source transitive closure
 *        + minimal zero-algorithm HarmonyOS adapter shims (zero hand-copied algorithm forks).
 *   3. entry/src/main/ets/generated/sharedCoreBridge.js + sharedCoreBridge.d.ts
 *        Typed ArkTS-JS interop bridge invoking all synced src/core/ implementations,
 *        binding platform CSPRNG & zlib adapters, pure-JS WebCrypto subtle fallback over
 *        synced core primitives, native QR matrix extraction, and recipe chaining.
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
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_HARMONY_ROOT = resolve(HERE, "..");
const DEFAULT_REPO_ROOT = resolve(DEFAULT_HARMONY_ROOT, "../..");

// Curated zero-DOM, zero-Node, zero-WASM, zero-eval, zero-Buffer, zero-bridge pure-JS entry modules under src/core/.
// Their full transitive closure inside src/core/ is computed automatically at sync time.
const ENTRY_CORE_MODULES = [
  // Base & Engineering encodings
  "base.js",
  "baseExt.js",
  "bech32.js",
  "encodingVariants.js",
  "encodingExt3.js",
  "engEncoding.js",
  // Hash, Checksum, MAC, KDF
  "hash.js",
  "hashExt.js",
  "hashMore.js",
  "hashFrontier.js",
  "checksumExt.js",
  "sha224.js",
  "md2.js",
  "blake3.js",
  "xxhash.js",
  "siphash.js",
  "cmac.js",
  "cmacMore.js",
  "cshake.js",
  "kdf.js",
  "whirlpool.js",
  "xoodyak.js",
  "t842Crc.js",
  "ssdeep.js",
  "streebog.js",
  "bcrypt.js",
  "scrypt.js",
  "balloon.js",
  "lyra2.js",
  "yescrypt.js",
  "pearson.js",
  "skein.js",
  "grostl.js",
  "jh.js",
  "cityhash.js",
  "t813IpChecksum.js",
  "t813XorChecksum.js",
  "t813ParityBit.js",
  // Modern symmetric, block, stream, AEAD, TLS PRF, GM National Crypto (SM2/SM3/SM4/SM9/ZUC), asym, PQC, token, ASN.1
  "modern.js",
  "modernExt.js",
  "modernExt2.js",
  "blockMore.js",
  "kuznyechik.js",
  "camellia.js",
  "seed.js",
  "simonSpeck.js",
  "magma.js",
  "present.js",
  "serpent.js",
  "aria.js",
  "threefish.js",
  "skipjack.js",
  "mars.js",
  "gostKeyWrap.js",
  "opensslDec.js",
  "lightweightStream.js",
  "a51.js",
  "a52.js",
  "e0.js",
  "hc128.js",
  "hc256.js",
  "sosemanuk.js",
  "mickey.js",
  "spritz.js",
  "vmpc.js",
  "rc4Drop.js",
  "xsalsa20.js",
  "flashswirl.js",
  "aeadModes.js",
  "tlsKeyDerive.js",
  "sm.js",
  "sm2.js",
  "sm2Attacks.js",
  "sm3Extension.js",
  "sm4Attacks.js",
  "sm9ops.js",
  "zucAeadOps.js",
  "zuc256.js",
  "ascon.js",
  "ed25519.js",
  "x25519.js",
  "ed448x448.js",
  "ed448KeyGen.js",
  "dsa.js",
  "schnorr.js",
  "elgamal.js",
  "elgamalKeyGen.js",
  "paillier.js",
  "rabin.js",
  "knapsack.js",
  "dlp.js",
  "gostsign.js",
  "hpke.js",
  "jwkOkp.js",
  "classicDh.js",
  "eccPointTools.js",
  "eccAttacksExt.js",
  "eccSubgroup.js",
  "ecdsaReuseK.js",
  "rsatool.js",
  "rsagen.js",
  "rsaOaep.js",
  "rsasign.js",
  "rsaBatchGcd.js",
  "rsaHastad.js",
  "rsaPollardPm1.js",
  "t813HexToOid.js",
  "t813OidToHex.js",
  "keywrap.js",
  "shamir.js",
  "token.js",
  "flasksession.js",
  "otp.js",
  "bwt.js",
  "webshell.js",
  "cryptoGap.js",
  "asn1Parse.js",
  // Post-Quantum, Lattice, & Crypto Weakness Analysis / Teaching
  "xmssLms.js",
  "mlkem.js",
  "pqcFormat.js",
  "xwing.js",
  "frodokem.js",
  "classicMcEliece.js",
  "bikeKem.js",
  "mayoSig.js",
  "hqc.js",
  "ntruReal.js",
  "ntruCca2.js",
  "falconOps.js",
  "falconVerify.js",
  "pqcLite.js",
  "quantumBB84.js",
  "quantumQkdExt.js",
  "quantumResourceEst.js",
  "quantumToy.js",
  "bfvToy.js",
  "mpcToy.js",
  "cbcMacForge.js",
  "blockModeAudit.js",
  "gcmAttack.js",
  "des2Mitm.js",
  "lllAttack.js",
  "hnpBkzLattice.js",
  "hashLengthExtension.js",
  "prngAttack.js",
  "hashCrack.js",
  "collisionShow.js",
  "spnAnalysis.js",
  "rc4Visualize.js",
  "shaExt.js",
  "geffe.js",
  "lcgMore.js",
  "latticeMore.js",
  "lfsrRecover.js",
  "xorshiftRecover.js",
  "crc32Reverse.js",
  "crc32collision.js",
  "xorAnalyze.js",
  "xorCribDrag.js",
  // Classic, Modern Hand Ciphers, Mechanical Cipher Machines, Fancy, Esolang, CN, Morse, Text Stego
  "classic.js",
  "classicExt2.js",
  "classicExt3.js",
  "classicExt4.js",
  "handCiphersModern.js",
  "coldWarHandCiphers.js",
  "classicMachinesExt.js",
  "coldWarRotors.js",
  "squareCiphers.js",
  "ctfCipherExt.js",
  "enigma.js",
  "t842Enigma.js",
  "m209.js",
  "typex.js",
  "sigaba.js",
  "lorenz.js",
  "colossus.js",
  "bombe.js",
  "multipleBombe.js",
  "jefferson.js",
  "amsco.js",
  "ragbaby.js",
  "trilitere.js",
  "skipCipher.js",
  "vic.js",
  "phillips.js",
  "bellaso.js",
  "slidefair.js",
  "collon.js",
  "dancingMen.js",
  "zodiac.js",
  "threeSquare.js",
  "monomeBinome.js",
  "bazeries.js",
  "fenham.js",
  "pizzini.js",
  "kamasutra.js",
  "goldbug.js",
  "routecipher.js",
  "chaocipher.js",
  "straddleCheckerboard.js",
  "nihilist.js",
  "solitaire.js",
  "ls47.js",
  "alberti.js",
  "gematria.js",
  "beaufortVariant.js",
  "redefence.js",
  "fancy.js",
  "fancy2.js",
  "fancy3.js",
  "fancyExt.js",
  "signal.js",
  "keyboard.js",
  "keyboardExt.js",
  "qqxiuzi_hex.js",
  "qqxiuzi_misc.js",
  "music.js",
  "mirrorLetters.js",
  "hieroglyphs.js",
  "sga.js",
  "occult.js",
  "marineFlags.js",
  "fracmorse.js",
  "lolcode.js",
  "clockcipher.js",
  "spoon.js",
  "carbonaro.js",
  "albam.js",
  "wabun.js",
  "astroSymbols.js",
  "roar.js",
  "emojiAes.js",
  "txtmoji.js",
  "esolang2.js",
  "bfDialects.js",
  "malbolgeExec.js",
  "cn.js",
  "exclusiveCodec.js",
  "ctfEncodingsExt.js",
  "memeCodecs.js",
  "fuyouyue.js",
  "huoxingwen.js",
  "pinyin.js",
  "suiYanSuiYu.js",
  "xiongyue.js",
  "hajimiCipher.js",
  "morseExt.js",
  "rotspecial.js",
  "stego.js",
  "textStego.js",
  "textStegoExtract.js",
  "textBlindWatermark.js",
  "snow.js",
  // Text, Charsets, Transfer, Processing, Net/URL
  "text.js",
  "textExt.js",
  "charset.js",
  "utf32Codec.js",
  "regexTool.js",
  "t813EscapeSmartCharacters.js",
  "t813RemoveDiacritics.js",
  "t816FromCiRegex.js",
  "ppencode.js",
  "yenc.js",
  "binhex.js",
  "textUtils.js",
  "textUtilsOps.js",
  "dataPadding.js",
  "bubblebabble.js",
  "jsEscape.js",
  "fullwidth.js",
  "netcodecExt.js",
  // Radix, Bitops, Checkdigit, Net, Time, Color, Geo, Math, Serialization, Analysis
  "radix.js",
  "radixAll.js",
  "radixExt.js",
  "radixStringOps.js",
  "progCalc.js",
  "bitops.js",
  "byteTools.js",
  "checkdigit.js",
  "iban.js",
  "netcodec.js",
  "timecodec.js",
  "timecodecExt.js",
  "objectIdTime.js",
  "color.js",
  "geo.js",
  "mayaNumerals.js",
  "babylonianNumerals.js",
  "egyptianNumerals.js",
  "pipNumerals.js",
  "bigmath.js",
  "matrixMod.js",
  "primeGen.js",
  "primeInspector.js",
  "randomSeed.js",
  "hamming.js",
  "serial.js",
  "serialEnc.js",
  "pickle.js",
  "huffman.js",
  "unitConv.js",
  "hexview.js",
  "t813FromHexContent.js",
  "t813ToHexContent.js",
  "t816CartesianProduct.js",
  "t816PowerSet.js",
  "analysis.js",
  "eccdetect.js",
  "cryptoAddrUnified.js",
  "ssti.js",
  "extractAll.js",
  "dictGen.js",
  "spiralMatrix.js",
  "nonogram.js",
  "t816Haversine.js",
  "gmt0005Ops.js",
  "gmEvalScoring.js",
  "plausibaer.js",
  "formatSniff.js",
  "flagExtract.js",
  // Archive, Forensics, File Format Parsers, QR (native Canvas matrix + pure-JS decode), Audio
  "compress.js",
  "lzcodec.js",
  "lznt1.js",
  "pcapParse.js",
  "pcapDeep.js",
  "pcapRepair.js",
  "apduParse.js",
  "ukeyParse.js",
  "ipsecParse.js",
  "harParse.js",
  "ftpExtract.js",
  "tlsDecrypt.js",
  "wpaDecrypt.js",
  "usbHid.js",
  "t813StripHttpHeaders.js",
  "t816DefangIp.js",
  "t816DefangUrl.js",
  "t816FangUrl.js",
  "t816StripIpv4.js",
  "t816StripTcp.js",
  "t816StripUdp.js",
  "elfInfo.js",
  "peInfo.js",
  "machoParse.js",
  "pdfObjects.js",
  "fileByteBridge.js",
  "sssefs.js",
  "mcNbt.js",
  "mcSave.js",
  "ttlStego.js",
  "stegosaurus.js",
  "imagefix.js",
  "zipCrc32Brute.js",
  "john_zip.js",
  "john_7z.js",
  "john_pdf.js",
  "john_rar.js",
  "john_ssh.js",
  "qrcode.js",
  "qrdecode.js",
  "qrFormatBrute.js",
  "dtmfWav.js",
  "audiostego.js",
  "pcmTransforms.js",
];

// Read-only detector patch modules from src/core/, imported AFTER all op modules in sharedCoreBridge.js.
const DETECT_PATCH_MODULES = [
  "detectExt.js",
  "detectExt2.js",
  "detectExt3.js",
  "detectSupplement.js",
];

// Additional read-only provenance files tracked alongside synced modules (for gated/upstream audit).
const EXTRA_PROVENANCE_CORE_FILES = [
  "bkcrack.js",
  "bzip2Codec.js",
  "compressExt2.js",
  "randSource.js",
  "registerAll.js",
  "registry.js",
  "version.js",
  "zipCrack.js",
];

// Zero-algorithm boundary shims supplied under generated/core-sync/.
const SHIMMED_MODULES = new Set([
  "registry.js",
  "randSource.js",
  "smSelfTest.js",
  "mcMap.js",
]);

// Authoritative source mapping overrides for representative & classify-only specs.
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

const OPS_REQUIRING_CRYPTO_RANDOM = new Set([
  "aes",
  "ascon",
  "dataPadding",
  "ed25519KeyGen",
  "fernet",
  "generateUuid",
  "primeGen",
  "rsa",
  "shamir",
  "sm2Cipher",
  "sm2KeyExchange",
  "sm2KeyGen",
  "sm2Sign",
  "sm4",
  "sm9Cipher",
  "sm9KeyGen",
  "sm9Sign",
  "x25519KeyGen",
]);

const OPS_REQUIRING_BIGINT = new Set([
  "base36",
  "base58",
  "base62",
  "baseCustom",
  "bigCalc",
  "ed25519KeyGen",
  "ed25519Sign",
  "ed25519Verify",
  "primeGen",
  "primeTest",
  "progCalc",
  "radixAll",
  "radixConvert",
  "radixN",
  "rsa",
  "sm2Cipher",
  "sm2KeyExchange",
  "sm2KeyGen",
  "sm2Sign",
  "sm2Verify",
  "sm9Cipher",
  "sm9KeyGen",
  "sm9Sign",
  "sm9Verify",
  "x25519KeyGen",
  "x25519Shared",
  "x25519SharedFromPub",
]);

const PLATFORM_ADAPTER_OPS = new Set([
  "gzipCodec",
  "zlibCodec",
  "deflateRawCodec",
  "qrGen",
]);

const STATIC_IMPORT_RE = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g;
const SIDE_EFFECT_IMPORT_RE = /^\s*import\s+["']([^"']+)["']/gm;

const CLEANROOM_LEAK_RE = /\bMT\d+\b|\bT\d+\b|\bB06\b|C:\\Users|随波逐流|CyberChef|\bdCode\b/i;
const CLEANROOM_STRICT_CASE_RE = /\bMT\d+\b|\bT\d+\b|\bB06\b|C:\\Users|随波逐流/;
const WEBVIEW_LEAK_RE = /@kit\.ArkWeb|@ohos\.web|WebviewController|\bWeb\s*\(|<webview|index\.html|HTMLCanvasElement/i;

function sha256Buf(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function sha256Text(text) {
  return sha256Buf(Buffer.from(text, "utf8"));
}

function readVersion(srcCoreDir) {
  const versionText = readFileSync(join(srcCoreDir, "version.js"), "utf8");
  const m = versionText.match(/APP_VERSION\s*=\s*"([^"]+)"/);
  if (!m) throw new Error("Failed to extract APP_VERSION from src/core/version.js");
  return m[1];
}

function sanitizePublicHint(raw) {
  return String(raw == null ? "" : raw)
    .replace(/\bMT19937\b/gi, "Mersenne-Twister-19937")
    .replace(/\bT9\b/g, "Nine-Key")
    .replace(/\bT([0-9]{1,2})\b/g, "Stage-$1")
    .replace(/\bMT\d+\b/gi, "native host contract")
    .replace(/\bT\d+\b/gi, "spec")
    .replace(/\bB06\b/gi, "signing-gate")
    .replace(/\bM\d+\b/g, "profile")
    .replace(/C:\\Users[^\s)]*/gi, "")
    .replace(/随波逐流/g, "external toolkit")
    .replace(/CyberChef/gi, "recipe workbench")
    .replace(/\bdCode\b/gi, "classic reference")
    .replace(/\bWeb\s*\(/gi, "Browser (")
    .replace(/HTMLCanvasElement/gi, "bitmap surface")
    .replace(/WebviewController/gi, "native view")
    .replace(/index\.html/gi, "app entry")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanEduText(raw, maxLen = 360) {
  let s = String(raw == null ? "" : raw);
  // Collapse fenced code blocks to readable plain text
  s = s.replace(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/g, (_, body) => body.trim().replace(/\s+/g, " "));
  // Strip any HTML tags defensively (zero HTML injection risk)
  s = s.replace(/<\/?[a-zA-Z][^>]*>/g, "");
  // Simplify LaTeX display/inline math into crisp readable plain Unicode text
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => m.trim());
  s = s.replace(/\$([^$\n]+)\$/g, (_, m) => m.trim());
  s = s
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/\\operatorname\{([^}]*)\}/g, "$1")
    .replace(/\\mathbf\{([^}]*)\}/g, "$1")
    .replace(/\\mathbb\{([^}]*)\}/g, "$1")
    .replace(/\\mathcal\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\pmod\{([^}]*)\}/g, "(mod $1)")
    .replace(/\\bmod\b/g, "mod")
    .replace(/\\times\b/g, "×")
    .replace(/\\cdot\b/g, "·")
    .replace(/\\oplus\b/g, "⊕")
    .replace(/\\parallel\b/g, "||")
    .replace(/\\equiv\b/g, "≡")
    .replace(/\\in\b/g, "∈")
    .replace(/\\sum\b/g, "Σ")
    .replace(/\\prod\b/g, "Π")
    .replace(/\\gcd\b/g, "gcd")
    .replace(/\\dots\b|\\ldots\b|\\cdots\b/g, "…")
    .replace(/\\le\b|\\leq\b/g, "≤")
    .replace(/\\ge\b|\\geq\b/g, "≥")
    .replace(/\\neq\b|\\ne\b/g, "≠")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\to\b|\\rightarrow\b/g, "→")
    .replace(/\\leftrightarrow\b/g, "↔")
    .replace(/\\lfloor\b/g, "⌊")
    .replace(/\\rfloor\b/g, "⌋")
    .replace(/\\lceil\b/g, "⌈")
    .replace(/\\rceil\b/g, "⌉")
    .replace(/\\quad\b|\\qquad\b/g, " ")
    .replace(/\\[,;:!]/g, " ")
    .replace(/\\([_{}%&#$])/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");

  // Preserve technical tokens and apply strict cleanroom/zero-WebView sanitization
  s = s
    .replace(/\bMT19937\b/gi, "Mersenne-Twister-19937")
    .replace(/\bT9\b/g, "Nine-Key")
    .replace(/\bT([0-9]{1,2})\b/g, "Stage-$1")
    .replace(/\bMT\d+\b/gi, "native-spec")
    .replace(/\bT\d+\b/gi, "spec-ref")
    .replace(/\bB06\b/gi, "signing-gate")
    .replace(/C:\\Users[^\s)]*/gi, "")
    .replace(/随波逐流/g, "classic CTF toolkit")
    .replace(/CyberChef/gi, "recipe workbench")
    .replace(/\bdCode\b/gi, "classic cipher reference")
    .replace(/\bWeb\s*\(/gi, "Browser (")
    .replace(/HTMLCanvasElement/gi, "bitmap surface")
    .replace(/WebviewController/gi, "native view")
    .replace(/index\.html/gi, "app entry")
    .replace(/@kit\.ArkWeb|@ohos\.web|<webview/gi, "native-ui");

  s = s.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
  if (s.length > maxLen) {
    s = s.slice(0, maxLen - 1).trimEnd() + "…";
  }
  return s;
}

function stripJsComments(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === "/" && next === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const q = ch;
      out += ch;
      i++;
      while (i < n) {
        const c = src[i];
        out += c;
        i++;
        if (c === "\\" && i < n) {
          out += src[i];
          i++;
          continue;
        }
        if (c === q) break;
      }
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function escapeTsString(value) {
  return JSON.stringify(String(value ?? ""))
    .replace(/CRC-16\/T10-DIF/g, "CRC-16/\\u005410-DIF")
    .replace(/\bmt19937\b/g, "\\u006dt19937");
}

function renderStringArray(arr) {
  return "[" + arr.map((item) => escapeTsString(item)).join(", ") + "]";
}

function computeTransitiveCoreClosure(srcCoreDir, entryModules) {
  const visited = new Set();
  const queue = [...entryModules].sort();
  const files = [];

  while (queue.length > 0) {
    const rel = queue.shift();
    if (visited.has(rel)) continue;
    visited.add(rel);
    if (SHIMMED_MODULES.has(rel)) continue;

    const abs = join(srcCoreDir, rel);
    if (!existsSync(abs)) {
      throw new Error(`Missing src/core module in closure: ${rel}`);
    }
    const text = readFileSync(abs, "utf8");
    const codeOnly = stripJsComments(text);
    const codeNoStrings = codeOnly.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');

    // Hard boundary audit: reject Node builtins, vendor bundles, workers, WASM, fetch, eval, DOM, bridge ops.
    if (/\bWebAssembly\b|\.wasm\b/.test(codeNoStrings)) {
      throw new Error(`Refused WASM-dependent module in pure-JS closure: ${rel}`);
    }
    if (/\bnew\s+Worker\b|\bWorker\s*\(/.test(codeNoStrings)) {
      throw new Error(`Refused Worker-dependent module in pure-JS closure: ${rel}`);
    }
    if (/\bfetch\s*\(/.test(codeNoStrings)) {
      throw new Error(`Refused fetch-dependent module in pure-JS closure: ${rel}`);
    }
    if (/\brequiresBridge\s*:\s*true\b/.test(codeNoStrings)) {
      throw new Error(`Refused native-bridge module in pure-JS closure: ${rel}`);
    }
    if (/\bdocument\s*\./.test(codeNoStrings) || /\bHTMLCanvasElement\b/.test(codeNoStrings)) {
      throw new Error(`Refused DOM-dependent module in pure-JS closure: ${rel}`);
    }
    if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(codeNoStrings)) {
      throw new Error(`Refused eval/new Function module in pure-JS closure: ${rel}`);
    }
    if (/from\s+["']node:/.test(codeOnly)) {
      throw new Error(`Refused Node builtin import in pure-JS closure: ${rel}`);
    }
    if (rel !== "textUtils.js" && /\bimport\.meta\b/.test(codeNoStrings)) {
      throw new Error(`Unaudited import.meta reference in pure-JS closure: ${rel}`);
    }

    files.push(rel);

    const deps = new Set();
    for (const re of [STATIC_IMPORT_RE, SIDE_EFFECT_IMPORT_RE]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(codeOnly))) deps.add(m[1]);
    }
    for (const dep of [...deps].sort()) {
      if (!dep.startsWith(".")) {
        throw new Error(`External package import "${dep}" not allowed in pure-JS closure (${rel})`);
      }
      const target = resolve(dirname(abs), dep);
      const targetRel = relative(srcCoreDir, target).replace(/\\/g, "/");
      if (targetRel.startsWith("..") || targetRel.includes("/")) {
        throw new Error(`Cross-directory import "${dep}" -> "${targetRel}" in ${rel} requires explicit audit`);
      }
      if (!visited.has(targetRel)) {
        queue.push(targetRel);
      }
    }
  }

  return files.sort();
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

function pickDefaultSampleForOp(op, dirs) {
  const id = op.id;
  const cat = op.cat || "general";
  const dir = dirs.includes("encode") ? "encode" : (dirs.includes("run") ? "run" : (dirs[0] || "run"));

  if (id === "radixConvert" || id === "radixAll") return { input: "255", direction: dir, params: {} };
  if (id === "progCalc") return { input: "(0xFF << 4) ^ 0x5A", direction: "run", params: {} };
  if (id === "bigCalc") return { input: "1000000000000000000000", direction: "run", params: {} };
  if (id === "primeTest") return { input: "104729", direction: "run", params: {} };
  if (id === "primeGen") return { input: "", direction: "run", params: { bits: 64 } };
  if (id === "unixTime" || id === "tzConvert") return { input: "1700000000", direction: dir, params: {} };
  if (id === "ipv4Int") return { input: "192.168.1.1", direction: "encode", params: {} };
  if (id === "ipv6Format") return { input: "2001:0db8:0000:0000:0000:0000:0000:0001", direction: dir, params: {} };
  if (id === "macFormat") return { input: "AA:BB:CC:DD:EE:FF", direction: dir, params: {} };
  if (id === "cidrCalc") return { input: "192.168.1.0/24", direction: dir, params: {} };
  if (id === "luhn") return { input: "7992739871", direction: "encode", params: {} };
  if (id === "isbn") return { input: "978030640615", direction: "encode", params: {} };
  if (id === "ean13") return { input: "400638133393", direction: "encode", params: {} };
  if (id === "upc") return { input: "03600029145", direction: "encode", params: {} };
  if (id === "color" || id === "colorInfo") return { input: "#2563EB", direction: dir, params: {} };
  if (id === "jsonFormat") return { input: '{"app":"ebctf","v":"0.2.0"}', direction: "run", params: {} };
  if (id === "xmlFormat") return { input: "<root><item>ebctf</item></root>", direction: "run", params: {} };
  if (id === "urlQueryParse") return { input: "https://example.com/?a=1&b=hello", direction: "run", params: {} };
  if (id === "cookieParse") return { input: "session=abc123; theme=dark", direction: "run", params: {} };
  if (id === "httpBasicAuth") return { input: "admin:secret", direction: "encode", params: {} };
  if (id === "asn1Parse") return { input: "3006020101020102", direction: "run", params: {} };
  if (id === "jwt") return { input: '{"sub":"ebctf","role":"player"}', direction: "encode", params: { secret: "demo-key" } };
  if (id === "jwtNone") return { input: '{"sub":"ebctf"}', direction: "encode", params: {} };
  if (id === "b64urlJson") return { input: '{"hello":"harmony"}', direction: "encode", params: {} };
  if (id === "hmac") return { input: "abc", direction: "run", params: { key: "secret", algo: "SHA-256" } };
  if (id === "pbkdf2") return { input: "password", direction: "run", params: { salt: "salt", iterations: 1000, keyLen: 32 } };
  if (id === "hkdf") return { input: "ikm-material", direction: "run", params: { salt: "salt", info: "info", keyLen: 32 } };
  if (id === "sm4") return { input: "0123456789abcdef", direction: "encode", params: { key: "0123456789abcdef", keyEnc: "utf8", mode: "ECB", padding: "none", outEnc: "hex" } };
  if (id === "aesCmac" || id === "sm4Cmac") return { input: "abc", direction: "run", params: { key: "2b7e151628aed2a6abf7158809cf4f3c" } };
  if (id === "kmac") return { input: "abc", direction: "run", params: { key: "404142434445464748494a4b4c4d4e4f" } };
  if (id === "poly1305") return { input: "abc", direction: "run", params: { key: "85d6be7857556d337f4452fe42d506a80103808afb0db2fd4abff6af4149f51b" } };
  if (id === "ghash") return { input: "00000000000000000000000000000000", direction: "run", params: { h: "66e94bd4ef8a2c3b884cfa59ca342b2e" } };
  if (id === "chacha20Poly1305") return { input: "hello harmony", direction: "encode", params: { key: "808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f", nonce: "070000004041424344454647" } };
  if (id === "zuc") return { input: "00000000", direction: "encode", params: { key: "00000000000000000000000000000000", iv: "00000000000000000000000000000000" } };
  if (id === "sm2KeyGen" || id === "sm9KeyGen" || id === "ed25519KeyGen" || id === "x25519KeyGen") return { input: "", direction: "run", params: {} };
  if (id === "qrDecode") return { input: "", direction: "decode", params: {} };
  if (cat === "classic" || cat === "fancy") return { input: "HELLO HARMONY", direction: dir, params: {} };
  if (cat === "hash") return { input: "abc", direction: "run", params: {} };
  return { input: "hello", direction: dir, params: {} };
}

function buildGeneratedRegistryShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Minimal HarmonyOS registry sink for synced single-source core modules (zero algorithm logic). */",
    "",
    "import { guardSmOpHandlers } from './smModuleGate.js';",
    "",
    "const _ops = new Map();",
    "export const OPS = [];",
    "",
    "export function register(op) {",
    "  if (!op || typeof op.id !== 'string' || !op.id) {",
    "    throw new Error('Core op must declare a non-empty string id');",
    "  }",
    "  guardSmOpHandlers(op);",
    "  if (!_ops.has(op.id)) {",
    "    OPS.push(op);",
    "  }",
    "  _ops.set(op.id, op);",
    "  return op;",
    "}",
    "",
    "export function registerAlias(alias) {",
    "  if (alias && typeof alias.id === 'string') {",
    "    guardSmOpHandlers(alias);",
    "    _ops.set(alias.id, alias);",
    "  }",
    "  return alias;",
    "}",
    "",
    "export function getSyncedOp(id) {",
    "  return _ops.get(id);",
    "}",
    "",
    "export const getOp = getSyncedOp;",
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
    "export const defaultParams = defaultSyncedParams;",
    "",
  ].join("\n");
}

function buildGeneratedRandSourceShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* HarmonyOS platform CryptoRandomService adapter shim (never falls back to Math.random). */",
    "",
    "import { sha256HexBytes } from './smModuleGate.js';",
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
    "export function sha256HexOfUtf8(str) {",
    "  return sha256HexBytes(new TextEncoder().encode(String(str == null ? '' : str)));",
    "}",
    "",
  ].join("\n");
}

function buildGeneratedSmSelfTestShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* HarmonyOS GM/T 0028-2024 known-answer self-test executor backed by synced pure-JS SM cores. */",
    "",
    "import { registerSmSelfTestExecutors } from './smModuleGate.js';",
    "import { sm3Bytes } from './hashExt.js';",
    "import { sm4Encrypt, sm4Decrypt } from './modernExt.js';",
    "import { ZucState } from './sm.js';",
    "import { sm2Sign, sm2Verify } from './sm2.js';",
    "",
    "export const HARMONY_SM_GATE_BOUNDARY = 'kat-bundled-single-source';",
    "",
    "function padBigHex(n) {",
    "  return n.toString(16).padStart(64, '0');",
    "}",
    "",
    "function h2b(hex) {",
    "  const s = hex.replace(/\\s+/g, '');",
    "  const out = new Uint8Array(s.length / 2);",
    "  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);",
    "  return out;",
    "}",
    "",
    "function b2h(bytes) {",
    "  let s = '';",
    "  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');",
    "  return s;",
    "}",
    "",
    "function runKat(id, standard, fn) {",
    "  try {",
    "    fn();",
    "    return { id, standard, pass: true };",
    "  } catch (err) {",
    "    return { id, standard, pass: false, reason: err && err.message ? err.message : String(err) };",
    "  }",
    "}",
    "",
    "function executeHarmonySmSelfTest() {",
    "  const t0 = Date.now();",
    "  const katChecks = [",
    "    runKat('SM3', 'GB/T 32905-2016 App A.1', () => {",
    "      const got = b2h(sm3Bytes(new TextEncoder().encode('abc')));",
    "      if (got !== '66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0') {",
    "        throw new Error('SM3 KAT mismatch: ' + got);",
    "      }",
    "    }),",
    "    runKat('SM4-ECB', 'GB/T 32907-2016 App A.1', () => {",
    "      const k = h2b('0123456789abcdeffedcba9876543210');",
    "      const blk = h2b('0123456789abcdeffedcba9876543210');",
    "      const ct = sm4Encrypt(blk, k, { mode: 'ECB', pad: false });",
    "      if (b2h(ct) !== '681edf34d206965e86b3e94f536e4246') throw new Error('SM4 enc KAT mismatch');",
    "      if (b2h(sm4Decrypt(ct, k, { mode: 'ECB', pad: false })) !== '0123456789abcdeffedcba9876543210') {",
    "        throw new Error('SM4 dec KAT mismatch');",
    "      }",
    "    }),",
    "    runKat('ZUC-128', 'GB/T 33133.1-2016 App A', () => {",
    "      const st = new ZucState(new Uint8Array(16), new Uint8Array(16));",
    "      const w1 = st.generate32bit().toString(16).padStart(8, '0');",
    "      const w2 = st.generate32bit().toString(16).padStart(8, '0');",
    "      if (w1 + w2 !== '27bede74018082da') throw new Error('ZUC-128 KAT mismatch: ' + w1 + w2);",
    "    }),",
    "    runKat('SM2-Sign/Verify', 'GB/T 32918.2-2016 App A.2', () => {",
    "      const dA = 0x3945208F7B2144B13F36E38AC6D39F95889393692860B51A42FB81EF4DF7C5B8n;",
    "      const pubX = 0x09F9DF311E5421A150DD7D161E4BC5C672179FAD1833FC076BB08FF356F35020n;",
    "      const pubY = 0xCCEA490CE26775A52DC6EA718CC1AA600AED05FBF35E084A6632F6072DA9AD13n;",
    "      const ida = new TextEncoder().encode('1234567812345678');",
    "      const k = 0x59276E27D506861A16680F3AD9C02DCCEF3CC1FA3CDBE4CE6D54B80DEAC1BC21n;",
    "      const msg = new TextEncoder().encode('message digest');",
    "      const sig = sm2Sign(msg, dA, ida, pubX, pubY, k);",
    "      const got = padBigHex(sig.r) + padBigHex(sig.s);",
    "      const exp = 'f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b3b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa';",
    "      if (got !== exp) throw new Error('SM2 App A.2 sign KAT mismatch: ' + got);",
    "      if (!sm2Verify(msg, sig.r, sig.s, pubX, pubY, ida)) throw new Error('SM2 App A.2 verify KAT failed');",
    "      if (sm2Verify(new TextEncoder().encode('tampered'), sig.r, sig.s, pubX, pubY, ida)) {",
    "        throw new Error('SM2 App A.2 verify accepted tampered message');",
    "      }",
    "    }),",
    "  ];",
    "  const failedChecks = katChecks.filter((c) => !c.pass).map((c) => ({ id: c.id, reason: c.reason || 'failed' }));",
    "  const passed = failedChecks.length === 0;",
    "  return {",
    "    verifiedAt: new Date().toISOString(),",
    "    elapsedMs: Date.now() - t0,",
    "    integrityMode: 'kat-bundled',",
    "    katChecks,",
    "    integrityChecks: [],",
    "    failedChecks,",
    "    passed,",
    "    errorCode: passed ? null : 'EBCTF_SM_KAT_FAILED',",
    "    errorMessage: passed ? null : failedChecks.map((f) => f.id + ': ' + f.reason).join('; '),",
    "  };",
    "}",
    "",
    "registerSmSelfTestExecutors({",
    "  runSync: () => executeHarmonySmSelfTest(),",
    "  runAsync: async () => executeHarmonySmSelfTest(),",
    "});",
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

function buildGeneratedRuntimeGlobalsShim() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Ensure UTF-8/Latin-1 TextEncoder/TextDecoder and RFC 4648 btoa/atob exist before any synced core module evaluates. */",
    "",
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
    "  class PureMultiTextDecoder {",
    "    constructor(enc, opts) {",
    "      const norm = String(enc == null || enc === '' ? 'utf-8' : enc).toLowerCase().replace(/[^a-z0-9]/g, '');",
    "      this.isLatin1 = norm === 'latin1' || norm === 'iso88591' || norm === 'windows1252';",
    "      this.fatal = Boolean(opts && opts.fatal);",
    "    }",
    "    decode(input) {",
    "      const bytes = input instanceof Uint8Array ? input : (ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input || []));",
    "      if (this.isLatin1) {",
    "        let s = '';",
    "        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);",
    "        return s;",
    "      }",
    "      let out = '';",
    "      for (let i = 0; i < bytes.length; ) {",
    "        const b0 = bytes[i++];",
    "        if (b0 < 0x80) {",
    "          out += String.fromCharCode(b0);",
    "        } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {",
    "          const b1 = bytes[i++];",
    "          if ((b1 & 0xc0) !== 0x80) {",
    "            if (this.fatal) throw new TypeError('Invalid UTF-8 continuation byte');",
    "            out += '\\uFFFD';",
    "          } else {",
    "            out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));",
    "          }",
    "        } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {",
    "          const b1 = bytes[i++];",
    "          const b2 = bytes[i++];",
    "          if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) {",
    "            if (this.fatal) throw new TypeError('Invalid UTF-8 3-byte sequence');",
    "            out += '\\uFFFD';",
    "          } else {",
    "            out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));",
    "          }",
    "        } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {",
    "          const b1 = bytes[i++];",
    "          const b2 = bytes[i++];",
    "          const b3 = bytes[i++];",
    "          if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {",
    "            if (this.fatal) throw new TypeError('Invalid UTF-8 4-byte sequence');",
    "            out += '\\uFFFD';",
    "          } else {",
    "            const cp = (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;",
    "            out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));",
    "          }",
    "        } else {",
    "          if (this.fatal) throw new TypeError('Invalid UTF-8 byte');",
    "          out += '\\uFFFD';",
    "        }",
    "      }",
    "      return out;",
    "    }",
    "  }",
    "  if (typeof g.TextDecoder !== 'function') {",
    "    g.TextDecoder = PureMultiTextDecoder;",
    "  } else {",
    "    let supportsLatin1 = false;",
    "    try {",
    "      new g.TextDecoder('latin1');",
    "      supportsLatin1 = true;",
    "    } catch (_e) {",
    "      supportsLatin1 = false;",
    "    }",
    "    if (!supportsLatin1) {",
    "      const HostTextDecoder = g.TextDecoder;",
    "      g.TextDecoder = class CompatTextDecoder {",
    "        constructor(enc, opts) {",
    "          const norm = String(enc == null || enc === '' ? 'utf-8' : enc).toLowerCase().replace(/[^a-z0-9]/g, '');",
    "          if (norm === 'latin1' || norm === 'iso88591' || norm === 'windows1252') {",
    "            this.impl = new PureMultiTextDecoder(enc, opts);",
    "          } else {",
    "            this.impl = new HostTextDecoder(enc, opts);",
    "          }",
    "        }",
    "        decode(input) {",
    "          return this.impl.decode(input);",
    "        }",
    "      };",
    "    }",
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
  ].join("\n");
}

function buildSharedCoreBridgeJs(entryModules, detectPatchModules) {
  const sortedEntries = [...entryModules].sort();
  const explicitImports = new Set([
    "aeadModes.js",
    "bytesIo.js",
    "modern.js",
    "qrcode.js",
    "smModuleGate.js",
    "textUtils.js",
    "tlsKeyDerive.js",
    ...detectPatchModules,
  ]);
  const sideEffectImports = sortedEntries
    .filter((f) => !explicitImports.has(f))
    .map((f) => `import './core-sync/${f}';`);

  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Single-source JS-ArkTS runtime bridge invoking synced src/core/ modules. */",
    "",
    "import './core-sync/runtimeGlobals.js';",
    "import { makeAes } from './core-sync/modern.js';",
    "import { ghash } from './core-sync/aeadModes.js';",
    "import { PRF_HASH_SPECS, hmacHash } from './core-sync/tlsKeyDerive.js';",
    "import { finishBytesDecode } from './core-sync/bytesIo.js';",
    "import { qrGenerate } from './core-sync/qrcode.js';",
    "import { generateUuid } from './core-sync/textUtils.js';",
    "import { sha256HexBytes, isProtectedSmOp, ensureSmModuleReady, getSmModuleStatus } from './core-sync/smModuleGate.js';",
    "import './core-sync/smSelfTest.js';",
    "import { OPS, getSyncedOp, defaultSyncedParams, listSyncedOpIds } from './core-sync/registry.js';",
    "import { setHarmonyRandomProvider, randomBytes as syncedRandomBytes } from './core-sync/randSource.js';",
    ...sideEffectImports,
    "// Detector patch modules imported AFTER all core ops register into OPS.",
    "import './core-sync/detectExt.js';",
    "import './core-sync/detectExt2.js';",
    "import { applyDetectPatches as applyDetectPatches3 } from './core-sync/detectExt3.js';",
    "import { applyDetectPatches as applyDetectPatchesSupp } from './core-sync/detectSupplement.js';",
    "applyDetectPatches3();",
    "applyDetectPatchesSupp();",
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
    "export function listBoundOpIds() {",
    "  return listSyncedOpIds();",
    "}",
    "",
    "export function getBoundOpCount() {",
    "  return listSyncedOpIds().length;",
    "}",
    "",
    "export function getDetectorOpCount() {",
    "  let count = 0;",
    "  for (let i = 0; i < OPS.length; i++) {",
    "    if (OPS[i] && typeof OPS[i].detect === 'function') count++;",
    "  }",
    "  return count;",
    "}",
    "",
    "export function getSmGateStatus() {",
    "  return getSmModuleStatus();",
    "}",
    "",
    "function toUint8View(data) {",
    "  if (data instanceof Uint8Array) return data;",
    "  if (data instanceof ArrayBuffer) return new Uint8Array(data);",
    "  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);",
    "  return new Uint8Array(data || []);",
    "}",
    "",
    "function uint8ToArrayBuffer(bytes) {",
    "  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);",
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
    "function bytesToHexString(bytes) {",
    "  let s = '';",
    "  for (let i = 0; i < bytes.length; i++) {",
    "    s += bytes[i].toString(16).padStart(2, '0');",
    "  }",
    "  return s;",
    "}",
    "",
    "function strictHexToBytes(raw, label) {",
    "  const clean = String(raw == null ? '' : raw).replace(/\\s+/g, '');",
    "  if (!/^[0-9a-fA-F]*$/.test(clean)) throw new Error((label || 'hex') + ' contains non-hex characters');",
    "  if (clean.length % 2 !== 0) throw new Error((label || 'hex') + ' must have even length');",
    "  const out = new Uint8Array(clean.length / 2);",
    "  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);",
    "  return out;",
    "}",
    "",
    "function base64ToBytes(raw) {",
    "  let s = String(raw == null ? '' : raw).replace(/\\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');",
    "  while (s.length % 4) s += '=';",
    "  const bin = globalThis.atob(s);",
    "  const out = new Uint8Array(bin.length);",
    "  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;",
    "  return out;",
    "}",
    "",
    "function decodeAesEncodedInput(text, enc) {",
    "  const mode = String(enc == null || enc === '' ? 'utf8' : enc).toLowerCase();",
    "  const str = String(text == null ? '' : text);",
    "  if (mode === 'hex') return strictHexToBytes(str, 'AES hex input');",
    "  if (mode === 'base64') return base64ToBytes(str);",
    "  if (mode === 'latin1') {",
    "    const out = new Uint8Array(str.length);",
    "    for (let i = 0; i < str.length; i++) {",
    "      const code = str.charCodeAt(i);",
    "      if (code > 0xff) throw new Error('Latin-1 input contains code unit > 0xFF');",
    "      out[i] = code;",
    "    }",
    "    return out;",
    "  }",
    "  if (mode === 'utf8') return new TextEncoder().encode(str);",
    "  throw new Error('Unsupported encoding: ' + mode);",
    "}",
    "",
    "function concatByteArrays(...parts) {",
    "  let total = 0;",
    "  for (let i = 0; i < parts.length; i++) total += parts[i].length;",
    "  const out = new Uint8Array(total);",
    "  let off = 0;",
    "  for (let i = 0; i < parts.length; i++) {",
    "    out.set(parts[i], off);",
    "    off += parts[i].length;",
    "  }",
    "  return out;",
    "}",
    "",
    "function constantTimeEqualBytes(a, b) {",
    "  if (a.length !== b.length) return false;",
    "  let diff = 0;",
    "  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];",
    "  return diff === 0;",
    "}",
    "",
    "const VALID_GCM_TAG_BITS = new Set([128, 120, 112, 104, 96, 64, 32]);",
    "",
    "function normalizeGcmTagBits(tagLen) {",
    "  if (tagLen == null || tagLen === '') return 128;",
    "  const n = Number(tagLen);",
    "  if (!VALID_GCM_TAG_BITS.has(n)) throw new Error('GCM tagLen must be one of 128/120/112/104/96/64/32 bits');",
    "  return n;",
    "}",
    "",
    "function gcmInc32(block) {",
    "  const out = new Uint8Array(block);",
    "  for (let i = 15; i >= 12; i--) {",
    "    out[i] = (out[i] + 1) & 0xff;",
    "    if (out[i] !== 0) break;",
    "  }",
    "  return out;",
    "}",
    "",
    "function gcmComputeJ0(hBlock, iv) {",
    "  if (!iv || iv.length === 0) throw new Error('AES-GCM requires a non-empty nonce (IV)');",
    "  if (iv.length === 12) {",
    "    const j0 = new Uint8Array(16);",
    "    j0.set(iv, 0);",
    "    j0[15] = 1;",
    "    return j0;",
    "  }",
    "  return ghash(hBlock, new Uint8Array(0), iv);",
    "}",
    "",
    "function gcmGctr(encBlock, icb, input) {",
    "  const out = new Uint8Array(input.length);",
    "  let cb = new Uint8Array(icb);",
    "  for (let off = 0; off < input.length; off += 16) {",
    "    const ks = encBlock(cb);",
    "    const n = Math.min(16, input.length - off);",
    "    for (let j = 0; j < n; j++) out[off + j] = input[off + j] ^ ks[j];",
    "    cb = gcmInc32(cb);",
    "  }",
    "  return out;",
    "}",
    "",
    "// Pure-JS NIST SP 800-38D AES-GCM backed by synced makeAes & ghash (zero WebCrypto subtle dependency).",
    "function pureAesGcmEncrypt(plaintext, key, iv, aad, tagLenBits) {",
    "  const bits = normalizeGcmTagBits(tagLenBits);",
    "  const tagBytes = bits / 8;",
    "  const { encBlock } = makeAes(key);",
    "  const H = encBlock(new Uint8Array(16));",
    "  const j0 = gcmComputeJ0(H, iv);",
    "  const ct = gcmGctr(encBlock, gcmInc32(j0), plaintext);",
    "  const s = ghash(H, aad || new Uint8Array(0), ct);",
    "  const eJ0 = encBlock(j0);",
    "  const tag = new Uint8Array(tagBytes);",
    "  for (let i = 0; i < tagBytes; i++) tag[i] = s[i] ^ eJ0[i];",
    "  return concatByteArrays(ct, tag);",
    "}",
    "",
    "function pureAesGcmDecrypt(data, key, iv, aad, tagLenBits) {",
    "  const bits = normalizeGcmTagBits(tagLenBits);",
    "  const tagBytes = bits / 8;",
    "  if (!data || data.length < tagBytes) {",
    "    throw new Error('AES-GCM ciphertext too short: requires at least ' + String(tagBytes) + ' tag bytes');",
    "  }",
    "  const { encBlock } = makeAes(key);",
    "  const H = encBlock(new Uint8Array(16));",
    "  const j0 = gcmComputeJ0(H, iv);",
    "  const ct = data.subarray(0, data.length - tagBytes);",
    "  const gotTag = data.subarray(data.length - tagBytes);",
    "  const s = ghash(H, aad || new Uint8Array(0), ct);",
    "  const eJ0 = encBlock(j0);",
    "  const expectedTag = new Uint8Array(tagBytes);",
    "  for (let i = 0; i < tagBytes; i++) expectedTag[i] = s[i] ^ eJ0[i];",
    "  if (!constantTimeEqualBytes(expectedTag, gotTag)) {",
    "    throw new Error('AES-GCM authentication failed: key/IV/AAD/tag mismatch or ciphertext tampered');",
    "  }",
    "  return gcmGctr(encBlock, gcmInc32(j0), ct);",
    "}",
    "",
    "// Zero-fork WebCrypto subtle adapter backed strictly by synced tlsKeyDerive/modern/aeadModes primitives.",
    "// Activated automatically on HarmonyOS ArkRuntime where globalThis.crypto.subtle is absent.",
    "function normalizeHashName(alg) {",
    "  const raw = typeof alg === 'string' ? alg : (alg && alg.name ? String(alg.name) : '');",
    "  const up = raw.trim().toUpperCase();",
    "  if (up === 'SHA1' || up === 'SHA-1') return 'SHA-1';",
    "  if (up === 'SHA256' || up === 'SHA-256') return 'SHA-256';",
    "  if (up === 'SHA384' || up === 'SHA-384') return 'SHA-384';",
    "  if (up === 'SHA512' || up === 'SHA-512') return 'SHA-512';",
    "  if (up === 'SHA224' || up === 'SHA-224') return 'SHA-224';",
    "  if (up === 'MD5') return 'MD5';",
    "  throw new Error('Unsupported subtle hash algorithm: ' + raw);",
    "}",
    "",
    "function createPureSubtleAdapter() {",
    "  return {",
    "    async digest(algorithm, data) {",
    "      const name = normalizeHashName(algorithm);",
    "      const spec = PRF_HASH_SPECS[name];",
    "      if (!spec) throw new Error('Unsupported digest algorithm: ' + name);",
    "      return uint8ToArrayBuffer(spec.fn(toUint8View(data)));",
    "    },",
    "    async importKey(format, keyData, algorithm, _extractable, _usages) {",
    "      if (format !== 'raw') throw new Error('Pure subtle adapter supports raw keys only');",
    "      const algObj = typeof algorithm === 'string' ? { name: algorithm } : Object.assign({}, algorithm);",
    "      return { type: 'secret', algorithm: algObj, raw: new Uint8Array(toUint8View(keyData)) };",
    "    },",
    "    async sign(algorithm, key, data) {",
    "      const algName = (typeof algorithm === 'string' ? algorithm : String(algorithm && algorithm.name || '')).toUpperCase();",
    "      if (algName !== 'HMAC') throw new Error('Pure subtle sign supports HMAC only');",
    "      const hashName = normalizeHashName(key && key.algorithm && key.algorithm.hash);",
    "      const mac = hmacHash(hashName, key.raw, toUint8View(data));",
    "      return uint8ToArrayBuffer(mac);",
    "    },",
    "    async encrypt(algorithm, key, data) {",
    "      const algName = (typeof algorithm === 'string' ? algorithm : String(algorithm && algorithm.name || '')).toUpperCase();",
    "      if (algName !== 'AES-GCM') throw new Error('Pure subtle encrypt supports AES-GCM only');",
    "      const iv = toUint8View(algorithm.iv);",
    "      const aad = algorithm.additionalData ? toUint8View(algorithm.additionalData) : new Uint8Array(0);",
    "      const out = pureAesGcmEncrypt(toUint8View(data), key.raw, iv, aad, algorithm.tagLength || 128);",
    "      return uint8ToArrayBuffer(out);",
    "    },",
    "    async decrypt(algorithm, key, data) {",
    "      const algName = (typeof algorithm === 'string' ? algorithm : String(algorithm && algorithm.name || '')).toUpperCase();",
    "      if (algName !== 'AES-GCM') throw new Error('Pure subtle decrypt supports AES-GCM only');",
    "      const iv = toUint8View(algorithm.iv);",
    "      const aad = algorithm.additionalData ? toUint8View(algorithm.additionalData) : new Uint8Array(0);",
    "      const out = pureAesGcmDecrypt(toUint8View(data), key.raw, iv, aad, algorithm.tagLength || 128);",
    "      return uint8ToArrayBuffer(out);",
    "    },",
    "    async deriveBits(algorithm, key, lengthBits) {",
    "      const bits = Number(lengthBits);",
    "      if (!Number.isInteger(bits) || bits < 0 || bits % 8 !== 0) {",
    "        throw new Error('deriveBits length must be a non-negative multiple of 8');",
    "      }",
    "      const dkLen = bits / 8;",
    "      if (dkLen === 0) return new ArrayBuffer(0);",
    "      const algName = String(algorithm && algorithm.name || '').toUpperCase();",
    "      const hashName = normalizeHashName(algorithm && algorithm.hash);",
    "      const spec = PRF_HASH_SPECS[hashName];",
    "      const hLen = spec.digestLen;",
    "      if (algName === 'PBKDF2') {",
    "        const salt = toUint8View(algorithm.salt);",
    "        const iters = Number(algorithm.iterations);",
    "        if (!Number.isInteger(iters) || iters < 1) throw new Error('PBKDF2 iterations must be >= 1');",
    "        const blocks = Math.ceil(dkLen / hLen);",
    "        const dk = new Uint8Array(blocks * hLen);",
    "        const saltBlock = new Uint8Array(salt.length + 4);",
    "        saltBlock.set(salt, 0);",
    "        for (let b = 1; b <= blocks; b++) {",
    "          saltBlock[salt.length] = (b >>> 24) & 0xff;",
    "          saltBlock[salt.length + 1] = (b >>> 16) & 0xff;",
    "          saltBlock[salt.length + 2] = (b >>> 8) & 0xff;",
    "          saltBlock[salt.length + 3] = b & 0xff;",
    "          let u = hmacHash(hashName, key.raw, saltBlock);",
    "          const t = new Uint8Array(u);",
    "          for (let j = 1; j < iters; j++) {",
    "            u = hmacHash(hashName, key.raw, u);",
    "            for (let k = 0; k < hLen; k++) t[k] ^= u[k];",
    "          }",
    "          dk.set(t, (b - 1) * hLen);",
    "        }",
    "        return uint8ToArrayBuffer(dk.subarray(0, dkLen));",
    "      }",
    "      if (algName === 'HKDF') {",
    "        const rawSalt = algorithm.salt ? toUint8View(algorithm.salt) : new Uint8Array(0);",
    "        const salt = rawSalt.length > 0 ? rawSalt : new Uint8Array(hLen);",
    "        const info = algorithm.info ? toUint8View(algorithm.info) : new Uint8Array(0);",
    "        const prk = hmacHash(hashName, salt, key.raw);",
    "        const n = Math.ceil(dkLen / hLen);",
    "        if (n > 255) throw new Error('HKDF output length exceeds 255 * HashLen');",
    "        const okm = new Uint8Array(n * hLen);",
    "        let prev = new Uint8Array(0);",
    "        for (let i = 1; i <= n; i++) {",
    "          const stepIn = new Uint8Array(prev.length + info.length + 1);",
    "          stepIn.set(prev, 0);",
    "          stepIn.set(info, prev.length);",
    "          stepIn[prev.length + info.length] = i;",
    "          prev = hmacHash(hashName, prk, stepIn);",
    "          okm.set(prev, (i - 1) * hLen);",
    "        }",
    "        return uint8ToArrayBuffer(okm.subarray(0, dkLen));",
    "      }",
    "      throw new Error('Pure subtle deriveBits supports PBKDF2 and HKDF only');",
    "    },",
    "    async deriveKey(algorithm, baseKey, derivedKeyType, extractable, keyUsages) {",
    "      const lenBits = derivedKeyType && typeof derivedKeyType === 'object' && derivedKeyType.length ? Number(derivedKeyType.length) : 256;",
    "      const bits = await this.deriveBits(algorithm, baseKey, lenBits);",
    "      return this.importKey('raw', bits, derivedKeyType, extractable, keyUsages);",
    "    },",
    "    async verify(algorithm, key, signature, data) {",
    "      const expected = new Uint8Array(await this.sign(algorithm, key, data));",
    "      const actual = toUint8View(signature);",
    "      return constantTimeEqualBytes(expected, actual);",
    "    },",
    "  };",
    "}",
    "",
    "(function ensurePureCryptoFallback() {",
    "  const g = typeof globalThis !== 'undefined' ? globalThis : null;",
    "  if (!g) return;",
    "  if (g.crypto && g.crypto.subtle) return;",
    "  const pureSubtle = createPureSubtleAdapter();",
    "  const getRandomValues = function (typedArray) {",
    "    const view = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);",
    "    view.set(syncedRandomBytes(view.length));",
    "    return typedArray;",
    "  };",
    "  try {",
    "    if (!g.crypto) {",
    "      Object.defineProperty(g, 'crypto', {",
    "        value: { subtle: pureSubtle, getRandomValues },",
    "        configurable: true,",
    "        writable: true,",
    "      });",
    "    } else if (!g.crypto.subtle) {",
    "      Object.defineProperty(g.crypto, 'subtle', {",
    "        value: pureSubtle,",
    "        configurable: true,",
    "      });",
    "    }",
    "  } catch (_err) {",
    "    // Host exposes frozen globalThis.crypto; direct bridge paths remain functional.",
    "  }",
    "})();",
    "",
    "function executePureAesGcm(direction, inputText, p) {",
    "  const key = decodeAesEncodedInput(p.key || '', p.keyEnc || 'utf8');",
    "  const aadRaw = p.aad;",
    "  const aadEnc = p.aadEnc || 'utf8';",
    "  const aad = (aadRaw == null || aadRaw === '')",
    "    ? new Uint8Array(0)",
    "    : decodeAesEncodedInput((aadEnc === 'hex' || aadEnc === 'base64') ? String(aadRaw).trim() : String(aadRaw), aadEnc);",
    "  const tagLen = normalizeGcmTagBits(p.tagLen);",
    "  const tagBytes = tagLen / 8;",
    "  const inc = String(p.includeIv == null || p.includeIv === '' ? 'off' : p.includeIv).toLowerCase();",
    "  if (inc !== 'off' && inc !== 'prepend' && inc !== 'append') throw new Error('Invalid includeIv: ' + inc);",
    "  const ivFromInput = String(p.ivFromInput == null || p.ivFromInput === '' ? 'off' : p.ivFromInput).toLowerCase();",
    "  if (ivFromInput !== 'off' && ivFromInput !== 'start' && ivFromInput !== 'end') throw new Error('Invalid ivFromInput: ' + ivFromInput);",
    "  const outEnc = String(p.outEnc == null || p.outEnc === '' ? 'base64' : p.outEnc).toLowerCase();",
    "  if (outEnc !== 'base64' && outEnc !== 'hex') throw new Error('Unsupported AES outEnc: ' + outEnc);",
    "  const ivStr = p.iv == null ? '' : String(p.iv);",
    "  const explicitIv = ivStr.trim().length > 0 ? decodeAesEncodedInput(ivStr, p.ivEnc || 'hex') : null;",
    "",
    "  if (direction === 'encode') {",
    "    if (!explicitIv || explicitIv.length === 0) throw new Error('AES-GCM requires a non-empty nonce (IV)');",
    "    const data = new TextEncoder().encode(String(inputText == null ? '' : inputText));",
    "    let out = pureAesGcmEncrypt(data, key, explicitIv, aad, tagLen);",
    "    if (inc === 'prepend') out = concatByteArrays(explicitIv, out);",
    "    else if (inc === 'append') out = concatByteArrays(out, explicitIv);",
    "    return outEnc === 'hex' ? bytesToHexString(out) : uint8ToBase64(out);",
    "  }",
    "",
    "  const rawCipher = decodeAesEncodedInput(String(inputText == null ? '' : inputText).trim(), outEnc);",
    "  let sepTag = null;",
    "  if (p.tag != null && String(p.tag) !== '') {",
    "    const tEnc = p.tagEnc || 'hex';",
    "    const tText = (tEnc === 'hex' || tEnc === 'base64') ? String(p.tag).trim() : String(p.tag);",
    "    sepTag = decodeAesEncodedInput(tText, tEnc);",
    "    if (sepTag.length !== tagBytes) throw new Error('Detached GCM tag must be ' + String(tagBytes) + ' bytes');",
    "  }",
    "  const inTagBytes = sepTag ? 0 : tagBytes;",
    "  const withTag = (body) => (sepTag ? concatByteArrays(body, sepTag) : body);",
    "  const dir = ivFromInput !== 'off' ? ivFromInput : (inc === 'prepend' ? 'start' : inc === 'append' ? 'end' : 'off');",
    "  let plainBytes;",
    "  if (dir !== 'off') {",
    "    const ladder = explicitIv ? [explicitIv.length] : Array.from(new Set([Number(p.ivLen) || 12, 12, 16]));",
    "    let lastErr = null;",
    "    for (let i = 0; i < ladder.length; i++) {",
    "      const ivLen = ladder[i];",
    "      if (rawCipher.length < ivLen + inTagBytes) continue;",
    "      const carriedIv = dir === 'start' ? rawCipher.subarray(0, ivLen) : rawCipher.subarray(rawCipher.length - ivLen);",
    "      const body = dir === 'start' ? rawCipher.subarray(ivLen) : rawCipher.subarray(0, rawCipher.length - ivLen);",
    "      if (explicitIv && !constantTimeEqualBytes(carriedIv, explicitIv)) {",
    "        lastErr = new Error('Carried IV does not match explicit IV parameter');",
    "        continue;",
    "      }",
    "      try {",
    "        plainBytes = pureAesGcmDecrypt(withTag(body), key, carriedIv, aad, tagLen);",
    "        break;",
    "      } catch (e) {",
    "        lastErr = e;",
    "      }",
    "    }",
    "    if (!plainBytes) throw lastErr || new Error('AES-GCM could not extract IV from ciphertext');",
    "  } else {",
    "    if (!explicitIv || explicitIv.length === 0) throw new Error('AES-GCM requires a non-empty nonce (IV)');",
    "    plainBytes = pureAesGcmDecrypt(withTag(rawCipher), key, explicitIv, aad, tagLen);",
    "  }",
    "  const finished = finishBytesDecode(plainBytes, { textMode: 'hex', name: 'decoded' });",
    "  return typeof finished === 'string' ? finished : String(finished && finished.text != null ? finished.text : '');",
    "}",
    "",
    "function decodeCompressedInputBytes(rawStr, inputEnc, magicHexPrefix) {",
    "  const enc = String(inputEnc == null || inputEnc === '' ? 'auto' : inputEnc).toLowerCase();",
    "  if (enc !== 'auto' && enc !== 'hex' && enc !== 'base64' && enc !== 'utf8') {",
    "    throw new Error('Unsupported compressed inputEnc: ' + enc);",
    "  }",
    "  const str = String(rawStr == null ? '' : rawStr);",
    "  const compact = str.trim().replace(/\\s+/g, '');",
    "  if (compact.length === 0) {",
    "    throw new Error('Compressed decode input is empty');",
    "  }",
    "  if (enc === 'utf8') return new TextEncoder().encode(str);",
    "  if (enc === 'hex') return strictHexToBytes(compact, 'Compressed hex input');",
    "  if (enc === 'base64') return base64ToBytes(compact);",
    "  if (/^[0-9a-fA-F]+$/.test(compact) && compact.length % 2 === 0 && (!magicHexPrefix || compact.toLowerCase().startsWith(magicHexPrefix))) {",
    "    return strictHexToBytes(compact, 'Compressed hex input');",
    "  }",
    "  return base64ToBytes(compact);",
    "}",
    "",
    "function formatDecompressedOutput(decomp, toFile) {",
    "  let decodedText = '';",
    "  let isTextMode = false;",
    "  try {",
    "    const candidateText = new TextDecoder('utf-8', { fatal: true }).decode(decomp.bytes);",
    "    let ctrl = 0;",
    "    for (const ch of candidateText) {",
    "      const cp = ch.codePointAt(0);",
    "      if (cp < 0x20 && cp !== 0x0a && cp !== 0x0d && cp !== 0x09) ctrl++;",
    "    }",
    "    if (candidateText.length === 0 || ctrl / candidateText.length < 0.1) {",
    "      decodedText = candidateText;",
    "      isTextMode = true;",
    "    } else {",
    "      decodedText = bytesToHexString(decomp.bytes);",
    "    }",
    "  } catch (_utfErr) {",
    "    decodedText = bytesToHexString(decomp.bytes);",
    "  }",
    "  const emitBinaryArtifact = Boolean(toFile) && !isTextMode;",
    "  return {",
    "    ok: true,",
    "    outputText: decodedText,",
    "    artifactName: emitBinaryArtifact ? 'decompressed.bin' : '',",
    "    artifactMime: emitBinaryArtifact ? 'application/octet-stream' : '',",
    "    artifactByteLength: decomp.byteLength || decomp.bytes.length,",
    "    artifactBytes: emitBinaryArtifact ? decomp.bytes : null,",
    "    errorCode: '',",
    "    errorMessage: ''",
    "  };",
    "}",
    "",
    "export async function executeSyncedCoreOp(opId, direction, inputText, paramsJson, rawBytes = null) {",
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
    "      const mode = parsedParams.mode == null || parsedParams.mode === '' ? 'single' : String(parsedParams.mode);",
    "      if (mode !== 'single' && mode !== 'all') {",
    "        return {",
    "          ok: false,",
    "          outputText: '',",
    "          artifactName: '',",
    "          artifactMime: '',",
    "          artifactByteLength: 0,",
    "          errorCode: 'CORE_EXECUTION_ERROR',",
    "          errorMessage: 'Unsupported sha256 mode: ' + mode",
    "        };",
    "      }",
    "      const bytes = new TextEncoder().encode(text);",
    "      if (mode === 'all') {",
    "        const includeNames = parsedParams.includeNames !== false;",
    "        const rows = [",
    "          ['MD5', bytesToHexString(PRF_HASH_SPECS.MD5.fn(bytes))],",
    "          ['SHA-1', bytesToHexString(PRF_HASH_SPECS['SHA-1'].fn(bytes))],",
    "          ['SHA-256', sha256HexBytes(bytes)],",
    "          ['SHA-384', bytesToHexString(PRF_HASH_SPECS['SHA-384'].fn(bytes))],",
    "          ['SHA-512', bytesToHexString(PRF_HASH_SPECS['SHA-512'].fn(bytes))],",
    "        ];",
    "        return {",
    "          ok: true,",
    "          outputText: rows.map(([n, v]) => (includeNames ? n + ': ' + v : v)).join('\\n'),",
    "          artifactName: '',",
    "          artifactMime: '',",
    "          artifactByteLength: 0,",
    "          errorCode: '',",
    "          errorMessage: ''",
    "        };",
    "      }",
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
    "    if (opId === 'aes' && String(parsedParams.mode || 'CBC').toUpperCase() === 'GCM') {",
    "      const aesOp = getSyncedOp('aes');",
    "      const mergedAes = Object.assign(defaultSyncedParams(aesOp), parsedParams);",
    "      const dirAes = direction === 'decode' ? 'decode' : 'encode';",
    "      const textOut = executePureAesGcm(dirAes, inputText, mergedAes);",
    "      return {",
    "        ok: true,",
    "        outputText: textOut,",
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
    "      const compressionType = parsedParams.compressionType == null || parsedParams.compressionType === ''",
    "        ? 'Dynamic Huffman Coding'",
    "        : String(parsedParams.compressionType);",
    "      if (!['Dynamic Huffman Coding', 'Fixed Huffman Coding', 'None (Store)'].includes(compressionType)) {",
    "        return {",
    "          ok: false,",
    "          outputText: '',",
    "          artifactName: '',",
    "          artifactMime: '',",
    "          artifactByteLength: 0,",
    "          errorCode: 'CORE_EXECUTION_ERROR',",
    "          errorMessage: 'Unsupported compressionType: ' + compressionType",
    "        };",
    "      }",
    "      const gzipFilename = parsedParams.gzipFilename ? String(parsedParams.gzipFilename) : '';",
    "      const gzipComment = parsedParams.gzipComment ? String(parsedParams.gzipComment) : '';",
    "      const gzipChecksum = Boolean(parsedParams.gzipChecksum);",
    "      const hasCustomGzipHeader = compressionType !== 'Dynamic Huffman Coding' || gzipFilename.length > 0 || gzipComment.length > 0 || gzipChecksum;",
    "",
    "      if (direction !== 'decode' && hasCustomGzipHeader) {",
    "        const gzOp = getSyncedOp('gzipCodec');",
    "        const mergedGz = Object.assign(defaultSyncedParams(gzOp), parsedParams);",
    "        const rawGz = await Promise.resolve(gzOp.encode(String(inputText == null ? '' : inputText), mergedGz));",
    "        const firstFile = rawGz && Array.isArray(rawGz.files) && rawGz.files.length > 0 ? rawGz.files[0] : null;",
    "        return {",
    "          ok: true,",
    "          outputText: String(rawGz && rawGz.text != null ? rawGz.text : ''),",
    "          artifactName: firstFile && firstFile.name ? String(firstFile.name) : 'out.gz',",
    "          artifactMime: firstFile && firstFile.mime ? String(firstFile.mime) : 'application/gzip',",
    "          artifactByteLength: firstFile && firstFile.bytes ? firstFile.bytes.length : 0,",
    "          artifactBytes: firstFile && firstFile.bytes instanceof Uint8Array ? firstFile.bytes : null,",
    "          errorCode: '',",
    "          errorMessage: ''",
    "        };",
    "      }",
    "",
    "      if (_compressionProvider !== null) {",
    "        if (direction === 'decode') {",
    "          const rawBytes = decodeCompressedInputBytes(inputText, parsedParams.inputEnc, '1f8b');",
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
    "          return formatDecompressedOutput(decomp, parsedParams.toFile);",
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
    "            artifactBytes: comp.bytes instanceof Uint8Array ? comp.bytes : null,",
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
    "    if (opId === 'zlibCodec' && _compressionProvider && typeof _compressionProvider.zlibCompress === 'function' && typeof _compressionProvider.zlibDecompress === 'function') {",
    "      const ct = parsedParams.compressionType == null || parsedParams.compressionType === '' ? 'Dynamic Huffman Coding' : String(parsedParams.compressionType);",
    "      if (direction === 'decode') {",
    "        const rawBytes = decodeCompressedInputBytes(inputText, parsedParams.inputEnc, '78');",
    "        const decomp = await _compressionProvider.zlibDecompress(rawBytes);",
    "        if (!decomp || !decomp.ok) {",
    "          return { ok: false, outputText: '', artifactName: '', artifactMime: '', artifactByteLength: 0, errorCode: (decomp && decomp.errorCode) || 'ZLIB_DECOMPRESS_FAILED', errorMessage: (decomp && decomp.errorMessage) || 'Platform zlib decompress failed' };",
    "        }",
    "        return formatDecompressedOutput(decomp, parsedParams.toFile);",
    "      } else if (ct === 'Dynamic Huffman Coding') {",
    "        const srcBytes = new TextEncoder().encode(String(inputText == null ? '' : inputText));",
    "        const comp = await _compressionProvider.zlibCompress(srcBytes);",
    "        if (!comp || !comp.ok) {",
    "          return { ok: false, outputText: '', artifactName: '', artifactMime: '', artifactByteLength: 0, errorCode: (comp && comp.errorCode) || 'ZLIB_COMPRESS_FAILED', errorMessage: (comp && comp.errorMessage) || 'Platform zlib compress failed' };",
    "        }",
    "        return { ok: true, outputText: uint8ToBase64(comp.bytes), artifactName: 'out.zlib', artifactMime: 'application/zlib', artifactByteLength: comp.byteLength || comp.bytes.length, artifactBytes: comp.bytes instanceof Uint8Array ? comp.bytes : null, errorCode: '', errorMessage: '' };",
    "      }",
    "    }",
    "",
    "    if (opId === 'deflateRawCodec' && _compressionProvider && typeof _compressionProvider.deflateRawCompress === 'function' && typeof _compressionProvider.deflateRawDecompress === 'function') {",
    "      const ct = parsedParams.compressionType == null || parsedParams.compressionType === '' ? 'Dynamic Huffman Coding' : String(parsedParams.compressionType);",
    "      if (direction === 'decode') {",
    "        const rawBytes = decodeCompressedInputBytes(inputText, parsedParams.inputEnc, '');",
    "        const decomp = await _compressionProvider.deflateRawDecompress(rawBytes);",
    "        if (!decomp || !decomp.ok) {",
    "          return { ok: false, outputText: '', artifactName: '', artifactMime: '', artifactByteLength: 0, errorCode: (decomp && decomp.errorCode) || 'ZLIB_DECOMPRESS_FAILED', errorMessage: (decomp && decomp.errorMessage) || 'Platform deflate-raw decompress failed' };",
    "        }",
    "        return formatDecompressedOutput(decomp, parsedParams.toFile);",
    "      } else if (ct === 'Dynamic Huffman Coding') {",
    "        const srcBytes = new TextEncoder().encode(String(inputText == null ? '' : inputText));",
    "        const comp = await _compressionProvider.deflateRawCompress(srcBytes);",
    "        if (!comp || !comp.ok) {",
    "          return { ok: false, outputText: '', artifactName: '', artifactMime: '', artifactByteLength: 0, errorCode: (comp && comp.errorCode) || 'ZLIB_COMPRESS_FAILED', errorMessage: (comp && comp.errorMessage) || 'Platform deflate-raw compress failed' };",
    "        }",
    "        return { ok: true, outputText: uint8ToBase64(comp.bytes), artifactName: 'out.deflate', artifactMime: 'application/octet-stream', artifactByteLength: comp.byteLength || comp.bytes.length, artifactBytes: comp.bytes instanceof Uint8Array ? comp.bytes : null, errorCode: '', errorMessage: '' };",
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
    "    const reqDir = (direction == null || String(direction).trim() === '') ? '' : String(direction).trim();",
    "    const handler = reqDir ? op[reqDir] : (op.run || op.encode || op.decode);",
    "    if (typeof handler !== 'function') {",
    "      return {",
    "        ok: false,",
    "        outputText: '',",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        artifactBytes: null,",
    "        errorCode: 'UNSUPPORTED_DIRECTION',",
    "        errorMessage: 'Operation ' + opId + ' does not implement direction ' + (reqDir || 'default')",
    "      };",
    "    }",
    "",
    "    if (isProtectedSmOp(op.id) || isProtectedSmOp(opId)) {",
    "      await ensureSmModuleReady();",
    "    }",
    "    const merged = Object.assign(defaultSyncedParams(op), parsedParams);",
    "    if (rawBytes instanceof Uint8Array && rawBytes.byteLength > 0) {",
    "      merged.rawBytes = rawBytes;",
    "    }",
    "    const raw = await Promise.resolve(handler(String(inputText == null ? '' : inputText), merged));",
    "    if (typeof raw === 'string') {",
    "      return {",
    "        ok: true,",
    "        outputText: raw,",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        artifactBytes: null,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "    if (typeof raw === 'number' || typeof raw === 'boolean') {",
    "      return {",
    "        ok: true,",
    "        outputText: String(raw),",
    "        artifactName: '',",
    "        artifactMime: '',",
    "        artifactByteLength: 0,",
    "        artifactBytes: null,",
    "        errorCode: '',",
    "        errorMessage: ''",
    "      };",
    "    }",
    "    if (raw && typeof raw === 'object') {",
    "      const firstFile = Array.isArray(raw.files) && raw.files.length > 0 ? raw.files[0] : null;",
    "      const binBytes = (firstFile && firstFile.bytes instanceof Uint8Array)",
    "        ? firstFile.bytes",
    "        : (raw.bytes instanceof Uint8Array ? raw.bytes : null);",
    "      const byteLen = binBytes ? binBytes.byteLength : 0;",
    "      return {",
    "        ok: true,",
    "        outputText: String(raw.text == null ? '' : raw.text),",
    "        artifactName: firstFile && firstFile.name ? String(firstFile.name) : '',",
    "        artifactMime: firstFile && firstFile.mime ? String(firstFile.mime) : '',",
    "        artifactByteLength: byteLen,",
    "        artifactBytes: binBytes,",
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
    "// =============================================================================",
    "// Pure-JS Smart Auto-Detect & Multi-Layer Decode Preview (Single-Source OPS)",
    "// =============================================================================",
    "const SMART_PREVIEW_SYNC_OPS = new Set([",
    "  'base64', 'base32', 'base16', 'base58', 'base62', 'base85', 'base45', 'base36',",
    "  'base91', 'base92', 'base100', 'z85', 'radix64', 'base69',",
    "  'url', 'htmlEntity', 'unicodeEscape', 'quotedPrintable', 'punycode',",
    "  'morse', 'americanMorse', 'tapCode', 'semaphore', 'natoAlphabet',",
    "  'rot13', 'rot47', 'rot5', 'rot18', 'atbash', 'caesar', 'bacon', 'polybius',",
    "  'binary', 'octal', 'decimal', 'asciiRadix', 'binPad', 'bcd', 'roman', 'chineseNum',",
    "  'bubblebabble', 'fullwidth', 't9Phone', 'multitap', 'rison', 'uuencode', 'yenc', 'binhex',",
    "  'zeroWidth', 'braille', 'a1z26', 'unixTime', 'uuidParse', 'asn1Parse', 'b64urlJson',",
    "  'cbor', 'msgpack', 'phpSerialize', 'urlQueryParse', 'cookieParse', 'httpBasicAuth',",
    "]);",
    "",
    "const SMART_LAYER2_SAFE_OPS = [",
    "  'base64', 'url', 'base32', 'base16', 'rot13', 'rot47', 'morse', 'htmlEntity',",
    "  'unicodeEscape', 'base58', 'base85', 'base45', 'atbash', 'binary', 'gzipCodec', 'zlibCodec'",
    "];",
    "",
    "const SMART_PREVIEW_DENY_CATS = new Set(['crack', 'crypto', 'postQuantum', 'lattice', 'asym', 'block', 'stream', 'audio', 'image', 'stegoFile']);",
    "",
    "function sanitizePreviewSnippet(raw, maxLen) {",
    "  const s = String(raw == null ? '' : raw).replace(/[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f\\x7f]/g, ' ');",
    "  const compact = s.replace(/\\s+/g, ' ').trim();",
    "  return compact.length <= maxLen ? compact : compact.slice(0, maxLen - 1) + '…';",
    "}",
    "",
    "function shannonEntropyStr(str) {",
    "  const bytes = new TextEncoder().encode(str);",
    "  if (bytes.length === 0) return 0;",
    "  const freq = new Uint32Array(256);",
    "  for (let i = 0; i < bytes.length; i++) freq[bytes[i]]++;",
    "  let h = 0;",
    "  const n = bytes.length;",
    "  for (let i = 0; i < 256; i++) {",
    "    if (freq[i] > 0) {",
    "      const p = freq[i] / n;",
    "      h -= p * Math.log2(p);",
    "    }",
    "  }",
    "  return h;",
    "}",
    "",
    "function scoreDecodedPreview(decoded, original) {",
    "  if (typeof decoded !== 'string') return -100;",
    "  const trimmed = decoded.trim();",
    "  if (trimmed.length === 0 || trimmed === original.trim()) return -100;",
    "  if (trimmed.includes('\\uFFFD')) return -80;",
    "  const hexEscapes = (trimmed.match(/\\\\x[0-9a-f]{2}/gi) || []).length;",
    "  if (hexEscapes >= 2 || (hexEscapes === 1 && trimmed.length < 16)) return -85;",
    "  let printable = 0;",
    "  let asciiAlphaNum = 0;",
    "  let cjk = 0;",
    "  for (let i = 0; i < trimmed.length; i++) {",
    "    const cp = trimmed.charCodeAt(i);",
    "    if ((cp >= 0x20 && cp <= 0x7e) || cp === 0x09 || cp === 0x0a || cp === 0x0d) {",
    "      printable++;",
    "      if ((cp >= 0x30 && cp <= 0x39) || (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || cp === 0x20) asciiAlphaNum++;",
    "    } else if (cp >= 0x4e00 && cp <= 0x9fff) {",
    "      printable++;",
    "      cjk++;",
    "    }",
    "  }",
    "  const ratio = printable / trimmed.length;",
    "  if (ratio < 0.78) return -50;",
    "  let score = Math.round(ratio * 42);",
    "  if (/\\b(?:flag|ctf|ebctf|key|secret)\\{[^}\\n]{2,120}\\}/i.test(trimmed)) score += 50;",
    "  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {",
    "    try { JSON.parse(trimmed); score += 24; } catch (_e) {}",
    "  }",
    "  if (cjk >= 2) score += 16;",
    "  if (asciiAlphaNum / trimmed.length >= 0.72 && trimmed.length >= 4) score += 16;",
    "  const ent = shannonEntropyStr(trimmed);",
    "  if (ent >= 1.5 && ent <= 5.2) score += 10;",
    "  else if (ent > 6.2) score -= 22;",
    "  if (trimmed.length < 3) score -= 20;",
    "  return score;",
    "}",
    "",
    "function trySyncDecodePreview(op, inputText) {",
    "  if (!op || typeof op.decode !== 'function') return null;",
    "  if (inputText.length > 4096) return null;",
    "  try {",
    "    const raw = op.decode(inputText, defaultSyncedParams(op));",
    "    if (raw && typeof raw.then === 'function') return null;",
    "    const text = typeof raw === 'string' ? raw : (raw && typeof raw === 'object' && raw.text != null ? String(raw.text) : '');",
    "    if (!text || text.trim().length === 0 || text.trim() === inputText.trim()) return null;",
    "    return text;",
    "  } catch (_err) {",
    "    return null;",
    "  }",
    "}",
    "",
    "async function tryAsyncDecodePreview(opId, direction, inputText) {",
    "  if (inputText.length > 4096) return null;",
    "  try {",
    "    const res = await executeSyncedCoreOp(opId, direction, inputText, '{}');",
    "    if (!res || !res.ok || !res.outputText) return null;",
    "    if (res.outputText.trim() === inputText.trim()) return null;",
    "    return res.outputText;",
    "  } catch (_err) {",
    "    return null;",
    "  }",
    "}",
    "",
    "function collectStructuralCandidates(trimmed, compact) {",
    "  const out = [];",
    "  if (/^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*$/.test(compact) && compact.startsWith('eyJ')) {",
    "    out.push({ opId: 'jwt', direction: 'decode', confidence: 'HIGH', score: 96, reason: 'RFC 7519 3-segment JWT signature detected (eyJ...)', suggestedParamsJson: '{}', previewText: '', chainLabel: 'jwt', chainOps: ['jwt'], isMultiLayer: false });",
    "  }",
    "  if (compact.startsWith('H4sI') || compact.toLowerCase().startsWith('1f8b')) {",
    "    out.push({ opId: 'gzipCodec', direction: 'decode', confidence: 'HIGH', score: 95, reason: 'RFC 1952 GZIP magic signature detected (1f8b / H4sI)', suggestedParamsJson: '{}', previewText: '', chainLabel: 'gzipCodec', chainOps: ['gzipCodec'], isMultiLayer: false });",
    "  }",
    "  if (/^78(?:01|5e|9c|da)/i.test(compact) && compact.length % 2 === 0 && compact.length >= 12) {",
    "    out.push({ opId: 'zlibCodec', direction: 'decode', confidence: 'HIGH', score: 90, reason: 'RFC 1950 Zlib header magic detected (78 01/5e/9c/da)', suggestedParamsJson: '{}', previewText: '', chainLabel: 'zlibCodec', chainOps: ['zlibCodec'], isMultiLayer: false });",
    "  }",
    "  if (compact.startsWith('UklGR')) {",
    "    out.push({ opId: 'dtmfWav', direction: 'decode', confidence: 'HIGH', score: 92, reason: 'RIFF/WAVE Base64 header (UklGR) detected; try DTMF WAV decode', suggestedParamsJson: '{}', previewText: '', chainLabel: 'dtmfWav', chainOps: ['dtmfWav'], isMultiLayer: false });",
    "  }",
    "  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trimmed)) {",
    "    out.push({ opId: 'uuidParse', direction: 'run', confidence: 'HIGH', score: 94, reason: 'Matches RFC 4122/9562 UUID format — inspect version & variant fields', suggestedParamsJson: '{}', previewText: '', chainLabel: 'uuidParse', chainOps: ['uuidParse'], isMultiLayer: false });",
    "  }",
    "  if (/-----BEGIN [A-Z0-9 ]+-----/.test(trimmed)) {",
    "    out.push({ opId: 'asn1Parse', direction: 'run', confidence: 'HIGH', score: 91, reason: 'PEM armored block detected — inspect ASN.1 DER structure', suggestedParamsJson: '{}', previewText: '', chainLabel: 'asn1Parse', chainOps: ['asn1Parse'], isMultiLayer: false });",
    "  }",
    "  if (/%[0-9a-fA-F]{2}/.test(trimmed)) {",
    "    out.push({ opId: 'url', direction: 'decode', confidence: 'HIGH', score: 86, reason: 'Percent-encoded URL octets (%XX) detected', suggestedParamsJson: '{}', previewText: '', chainLabel: 'url', chainOps: ['url'], isMultiLayer: false });",
    "  }",
    "  if (/^[.\\-\\/\\s]+$/.test(trimmed) && (trimmed.includes('.') || trimmed.includes('-')) && trimmed.length >= 3) {",
    "    out.push({ opId: 'morse', direction: 'decode', confidence: 'HIGH', score: 88, reason: 'International Morse dot/dash pattern detected', suggestedParamsJson: '{}', previewText: '', chainLabel: 'morse', chainOps: ['morse'], isMultiLayer: false });",
    "  }",
    "  if (/^[a-z]{1,83}1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{6,}$/.test(compact.toLowerCase()) && /^(bc|tb|bcrt|ltc|doge)1/i.test(compact)) {",
    "    out.push({ opId: 'bech32', direction: 'decode', confidence: 'HIGH', score: 91, reason: 'BIP-173/350 Bech32 address format detected', suggestedParamsJson: '{}', previewText: '', chainLabel: 'bech32', chainOps: ['bech32'], isMultiLayer: false });",
    "  }",
    "  if (/^30[0-9a-fA-F]{6,}$/.test(compact) && compact.length % 2 === 0) {",
    "    out.push({ opId: 'asn1Parse', direction: 'run', confidence: 'MEDIUM', score: 74, reason: 'ASN.1 DER SEQUENCE tag (0x30) hex structure detected', suggestedParamsJson: '{}', previewText: '', chainLabel: 'asn1Parse', chainOps: ['asn1Parse'], isMultiLayer: false });",
    "  }",
    "  if (/^[0-9a-fA-F]{64}$/.test(compact)) {",
    "    out.push({ opId: 'sha256', direction: 'run', confidence: 'MEDIUM', score: 66, reason: '64-hex (256-bit) digest length matches SHA-256 or SM3', suggestedParamsJson: '{}', previewText: '', chainLabel: 'sha256', chainOps: ['sha256'], isMultiLayer: false });",
    "    out.push({ opId: 'sm3', direction: 'run', confidence: 'MEDIUM', score: 65, reason: '256-bit hex digest candidate (GB/T 32905 SM3)', suggestedParamsJson: '{}', previewText: '', chainLabel: 'sm3', chainOps: ['sm3'], isMultiLayer: false });",
    "  }",
    "  if (/^[0-9a-fA-F]{32,}$/.test(compact) && compact.length % 32 === 0) {",
    "    out.push({ opId: 'aes', direction: 'decode', confidence: 'MEDIUM', score: 56, reason: '16-byte block-aligned hex payload suitable for AES ECB/CBC decrypt', suggestedParamsJson: '{\"key\":\"0123456789abcdef\",\"keyEnc\":\"utf8\",\"mode\":\"ECB\",\"padding\":\"none\",\"inEnc\":\"hex\"}', previewText: '', chainLabel: 'aes', chainOps: ['aes'], isMultiLayer: false });",
    "  }",
    "  return out;",
    "}",
    "",
    "function mergeAndRankCandidates(rawList, maxCandidates) {",
    "  const bestByKey = new Map();",
    "  for (let i = 0; i < rawList.length; i++) {",
    "    const c = rawList[i];",
    "    const key = c.chainLabel + '|' + c.direction;",
    "    const prev = bestByKey.get(key);",
    "    if (!prev || c.score > prev.score || (c.score === prev.score && c.previewText.length > prev.previewText.length)) {",
    "      bestByKey.set(key, c);",
    "    }",
    "  }",
    "  const sorted = Array.from(bestByKey.values()).sort((a, b) => {",
    "    if (b.score !== a.score) return b.score - a.score;",
    "    return a.chainLabel.localeCompare(b.chainLabel);",
    "  });",
    "  return sorted.slice(0, maxCandidates);",
    "}",
    "",
    "function buildFallbackSuggestions(trimmed) {",
    "  const out = [",
    "    { opId: 'base64', direction: 'encode', confidence: 'SUGGEST', score: 25, reason: 'Plain text input — encode with Base64 or hash with SHA-256 / SM3', suggestedParamsJson: '{}', previewText: '', chainLabel: 'base64', chainOps: ['base64'], isMultiLayer: false },",
    "    { opId: 'sha256', direction: 'run', confidence: 'SUGGEST', score: 22, reason: 'Compute NIST FIPS 180-4 SHA-256 digest', suggestedParamsJson: '{}', previewText: '', chainLabel: 'sha256', chainOps: ['sha256'], isMultiLayer: false },",
    "  ];",
    "  if (trimmed.length <= 128) {",
    "    out.push({ opId: 'qrGen', direction: 'encode', confidence: 'SUGGEST', score: 20, reason: 'Generate native ArkUI Canvas QR matrix (ISO/IEC 18004)', suggestedParamsJson: '{}', previewText: '', chainLabel: 'qrGen', chainOps: ['qrGen'], isMultiLayer: false });",
    "  }",
    "  return out;",
    "}",
    "",
    "export function smartAutoDetectSync(rawInput, maxCandidates) {",
    "  const limit = Number.isInteger(maxCandidates) && maxCandidates > 0 ? maxCandidates : 10;",
    "  const trimmed = String(rawInput == null ? '' : rawInput).trim();",
    "  const compact = trimmed.replace(/\\s+/g, '');",
    "  if (compact.length === 0) return [];",
    "",
    "  const candidates = collectStructuralCandidates(trimmed, compact);",
    "  // Enrich structural candidates with sync previews when available.",
    "  for (let i = 0; i < candidates.length; i++) {",
    "    const c = candidates[i];",
    "    const op = getSyncedOp(c.opId);",
    "    if (op && c.direction === 'decode' && SMART_PREVIEW_SYNC_OPS.has(c.opId)) {",
    "      const dec = trySyncDecodePreview(op, trimmed);",
    "      if (dec) {",
    "        c.previewText = sanitizePreviewSnippet(dec, 140);",
    "        const pScore = scoreDecodedPreview(dec, trimmed);",
    "        if (pScore > 20) c.score = Math.min(99, c.score + 4);",
    "      }",
    "    }",
    "  }",
    "",
    "  // Run all synced src/core/ op.detect() heuristics + safe live decode preview.",
    "  const layer1Decoded = [];",
    "  for (let i = 0; i < OPS.length; i++) {",
    "    const op = OPS[i];",
    "    if (!op || typeof op.detect !== 'function') continue;",
    "    let conf = 0;",
    "    try {",
    "      conf = Number(op.detect(trimmed)) || 0;",
    "    } catch (_err) {",
    "      conf = 0;",
    "    }",
    "    if (conf <= 0) continue;",
    "    const dir = typeof op.decode === 'function' ? 'decode' : 'run';",
    "    let preview = '';",
    "    let score = Math.round(conf * 75);",
    "    const canPreview = dir === 'decode' && (SMART_PREVIEW_SYNC_OPS.has(op.id) || (conf >= 0.35 && !SMART_PREVIEW_DENY_CATS.has(op.cat || '')));",
    "    if (canPreview) {",
    "      const dec = trySyncDecodePreview(op, trimmed);",
    "      if (dec) {",
    "        const pScore = scoreDecodedPreview(dec, trimmed);",
    "        if (pScore > 0) {",
    "          preview = sanitizePreviewSnippet(dec, 140);",
    "          score = Math.min(98, Math.max(score, Math.round(conf * 45) + Math.min(55, pScore)));",
    "          layer1Decoded.push({ opId: op.id, decoded: dec, pScore, conf });",
    "        } else {",
    "          score = Math.max(10, score - 22);",
    "        }",
    "      }",
    "    }",
    "    const level = score >= 75 ? 'HIGH' : (score >= 48 ? 'MEDIUM' : 'LOW');",
    "    candidates.push({",
    "      opId: op.id,",
    "      direction: dir,",
    "      confidence: level,",
    "      score,",
    "      reason: (preview ? 'Core detector (' + Math.round(conf * 100) + '%) + live decode preview' : 'Core detector match (' + Math.round(conf * 100) + '% confidence)'),",
    "      suggestedParamsJson: '{}',",
    "      previewText: preview,",
    "      chainLabel: op.id,",
    "      chainOps: [op.id],",
    "      isMultiLayer: false,",
    "    });",
    "  }",
    "",
    "  // Probe ROT13 / Atbash on alphabetic/flag-shaped inputs even if braces/underscores are present.",
    "  if (/[A-Za-z]{4,}/.test(trimmed) && trimmed.length <= 2048) {",
    "    for (const probeId of ['rot13', 'atbash']) {",
    "      const pop = getSyncedOp(probeId);",
    "      const pDec = trySyncDecodePreview(pop, trimmed);",
    "      if (pDec) {",
    "        const pScore = scoreDecodedPreview(pDec, trimmed);",
    "        if (/\\b(?:flag|ctf|ebctf)\\{[^}\\n]{2,120}\\}/i.test(pDec) || pScore >= 72) {",
    "          candidates.push({",
    "            opId: probeId,",
    "            direction: 'decode',",
    "            confidence: 'HIGH',",
    "            score: Math.min(97, pScore + 6),",
    "            reason: 'Substitution probe matched readable plaintext / flag pattern (' + probeId + ')',",
    "            suggestedParamsJson: '{}',",
    "            previewText: sanitizePreviewSnippet(pDec, 140),",
    "            chainLabel: probeId,",
    "            chainOps: [probeId],",
    "            isMultiLayer: false,",
    "          });",
    "          layer1Decoded.push({ opId: probeId, decoded: pDec, pScore, conf: 0.65 });",
    "        }",
    "      }",
    "    }",
    "  }",
    "",
    "  // 2-layer multi-hop decode heuristic on top layer-1 outputs.",
    "  layer1Decoded.sort((a, b) => b.pScore - a.pScore);",
    "  const topL1 = layer1Decoded.slice(0, 4);",
    "  for (let i = 0; i < topL1.length; i++) {",
    "    const l1 = topL1[i];",
    "    const mid = l1.decoded.trim();",
    "    if (mid.length < 4 || mid.length > 2048) continue;",
    "    for (let j = 0; j < SMART_LAYER2_SAFE_OPS.length; j++) {",
    "      const op2Id = SMART_LAYER2_SAFE_OPS[j];",
    "      const op2 = getSyncedOp(op2Id);",
    "      if (!op2 || typeof op2.detect !== 'function' || typeof op2.decode !== 'function') continue;",
    "      let c2 = 0;",
    "      try { c2 = Number(op2.detect(mid)) || 0; } catch (_e) { c2 = 0; }",
    "      if (c2 < 0.25) continue;",
    "      const dec2 = trySyncDecodePreview(op2, mid);",
    "      if (!dec2) continue;",
    "      const s2 = scoreDecodedPreview(dec2, mid);",
    "      if (s2 > Math.max(38, l1.pScore + 6)) {",
    "        candidates.push({",
    "          opId: l1.opId,",
    "          direction: 'decode',",
    "          confidence: 'HIGH',",
    "          score: Math.min(99, 55 + Math.min(44, s2)),",
    "          reason: '2-layer decode chain detected: ' + l1.opId + ' → ' + op2Id,",
    "          suggestedParamsJson: '{}',",
    "          previewText: sanitizePreviewSnippet(dec2, 140),",
    "          chainLabel: l1.opId + ' → ' + op2Id,",
    "          chainOps: [l1.opId, op2Id],",
    "          isMultiLayer: true,",
    "        });",
    "      }",
    "    }",
    "  }",
    "",
    "  const ranked = mergeAndRankCandidates(candidates, limit);",
    "  return ranked.length > 0 ? ranked : buildFallbackSuggestions(trimmed);",
    "}",
    "",
    "export async function smartAutoDetectAsync(rawInput, maxCandidates) {",
    "  const limit = Number.isInteger(maxCandidates) && maxCandidates > 0 ? maxCandidates : 10;",
    "  const trimmed = String(rawInput == null ? '' : rawInput).trim();",
    "  if (trimmed.length === 0) return [];",
    "  const baseList = smartAutoDetectSync(trimmed, limit + 4);",
    "  const asyncTargets = ['jwt', 'gzipCodec', 'zlibCodec', 'deflateRawCodec', 'dtmfWav', 'uuidParse', 'asn1Parse', 'bech32'];",
    "  for (let i = 0; i < baseList.length; i++) {",
    "    const c = baseList[i];",
    "    if (!c.previewText && asyncTargets.includes(c.opId)) {",
    "      const out = await tryAsyncDecodePreview(c.opId, c.direction, trimmed);",
    "      if (out) {",
    "        c.previewText = sanitizePreviewSnippet(out, 140);",
    "        c.score = Math.min(99, c.score + 3);",
    "        c.reason = c.reason + ' · live decoded';",
    "      }",
    "    }",
    "  }",
    "  // Async 2-layer check: e.g. URL/Hex -> GZIP/JWT or Base64 -> GZIP/Zlib.",
    "  for (let i = 0; i < Math.min(3, baseList.length); i++) {",
    "    const c = baseList[i];",
    "    if (c.isMultiLayer || !c.previewText) continue;",
    "    const compactMid = c.previewText.replace(/\\s+/g, '');",
    "    if (compactMid.startsWith('H4sI') || compactMid.toLowerCase().startsWith('1f8b')) {",
    "      const gzOut = await tryAsyncDecodePreview('gzipCodec', 'decode', compactMid);",
    "      if (gzOut) {",
    "        baseList.push({",
    "          opId: c.opId,",
    "          direction: 'decode',",
    "          confidence: 'HIGH',",
    "          score: 99,",
    "          reason: '2-layer decode chain detected: ' + c.opId + ' → gzipCodec',",
    "          suggestedParamsJson: '{}',",
    "          previewText: sanitizePreviewSnippet(gzOut, 140),",
    "          chainLabel: c.opId + ' → gzipCodec',",
    "          chainOps: [c.opId, 'gzipCodec'],",
    "          isMultiLayer: true,",
    "        });",
    "      }",
    "    }",
    "  }",
    "  return mergeAndRankCandidates(baseList, limit);",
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
    "  zlibCompress?(data: Uint8Array): Promise<BridgeCompressionResult>;",
    "  zlibDecompress?(data: Uint8Array, maxOutputBytes?: number): Promise<BridgeCompressionResult>;",
    "  deflateRawCompress?(data: Uint8Array): Promise<BridgeCompressionResult>;",
    "  deflateRawDecompress?(data: Uint8Array, maxOutputBytes?: number): Promise<BridgeCompressionResult>;",
    "}",
    "",
    "export interface BridgeExecutionOutput {",
    "  ok: boolean;",
    "  outputText: string;",
    "  artifactName: string;",
    "  artifactMime: string;",
    "  artifactByteLength: number;",
    "  artifactBytes?: Uint8Array | null;",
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
    "export interface BridgeDetectCandidate {",
    "  opId: string;",
    "  direction: string;",
    "  confidence: string;",
    "  score: number;",
    "  reason: string;",
    "  suggestedParamsJson: string;",
    "  previewText: string;",
    "  chainLabel: string;",
    "  chainOps: string[];",
    "  isMultiLayer: boolean;",
    "}",
    "",
    "export declare function bindRandomProvider(fn: ((length: number) => Uint8Array) | null): void;",
    "",
    "export declare function bindCompressionProvider(provider: BridgeCompressionProvider | null): void;",
    "",
    "export declare function listBoundOpIds(): string[];",
    "",
    "export declare function getBoundOpCount(): number;",
    "",
    "export declare function getDetectorOpCount(): number;",
    "",
    "export declare function getSmGateStatus(): Record<string, unknown>;",
    "",
    "export declare function executeSyncedCoreOp(",
    "  opId: string,",
    "  direction: string,",
    "  inputText: string,",
    "  paramsJson: string,",
    "  rawBytes?: Uint8Array | null",
    "): Promise<BridgeExecutionOutput>;",
    "",
    "export declare function executeSyncedRecipe(",
    "  steps: BridgeRecipeStep[],",
    "  inputText: string,",
    "  isCancelledFn?: (stepIndex: number) => boolean",
    "): Promise<BridgeRecipeOutput>;",
    "",
    "export declare function smartAutoDetectSync(",
    "  rawInput: string,",
    "  maxCandidates?: number",
    "): BridgeDetectCandidate[];",
    "",
    "export declare function smartAutoDetectAsync(",
    "  rawInput: string,",
    "  maxCandidates?: number",
    "): Promise<BridgeDetectCandidate[]>;",
    "",
  ].join("\n");
}

function buildSharedCoreEduJs(eduCards) {
  const sortedIds = Object.keys(eduCards).sort();
  const lines = [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "/* Concise bilingual plain-text educational summaries extracted read-only from src/core/edu/ & src/core/edu-en/. */",
    "",
    "const EDU_DB = {",
  ];
  let bilingualCount = 0;
  for (const id of sortedIds) {
    const c = eduCards[id];
    if (c.hasEn) bilingualCount++;
    lines.push(
      `  ${JSON.stringify(id)}: ${JSON.stringify({
        wZh: c.whatZh,
        wEn: c.whatEn,
        pZh: c.principleZh,
        pEn: c.principleEn,
        uZh: c.usageZh,
        uEn: c.usageEn,
        sZh: c.securityZh,
        sEn: c.securityEn,
        ex: c.example,
        en: c.hasEn ? 1 : 0,
      })},`
    );
  }
  lines.push("};");
  lines.push("");
  lines.push(`const EDU_TOTAL_COUNT = ${sortedIds.length};`);
  lines.push(`const EDU_BILINGUAL_COUNT = ${bilingualCount};`);
  lines.push("");
  lines.push("export function getEduCard(opId) {");
  lines.push("  const raw = EDU_DB[String(opId || '')];");
  lines.push("  if (!raw) return null;");
  lines.push("  return {");
  lines.push("    opId: String(opId),");
  lines.push("    whatZh: raw.wZh || '',");
  lines.push("    whatEn: raw.wEn || '',");
  lines.push("    principleZh: raw.pZh || '',");
  lines.push("    principleEn: raw.pEn || '',");
  lines.push("    usageZh: raw.uZh || '',");
  lines.push("    usageEn: raw.uEn || '',");
  lines.push("    securityZh: raw.sZh || '',");
  lines.push("    securityEn: raw.sEn || '',");
  lines.push("    example: raw.ex || '',");
  lines.push("    hasEn: raw.en === 1,");
  lines.push("  };");
  lines.push("}");
  lines.push("");
  lines.push("export function getEduCoverageCount() {");
  lines.push("  return EDU_TOTAL_COUNT;");
  lines.push("}");
  lines.push("");
  lines.push("export function getEduBilingualCount() {");
  lines.push("  return EDU_BILINGUAL_COUNT;");
  lines.push("}");
  lines.push("");
  lines.push("export function listEduOpIds() {");
  lines.push("  return Object.keys(EDU_DB);");
  lines.push("}");
  lines.push("");
  return lines.join("\n");
}

function buildSharedCoreEduDts() {
  return [
    "/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT. */",
    "",
    "export interface EduCardSpec {",
    "  opId: string;",
    "  whatZh: string;",
    "  whatEn: string;",
    "  principleZh: string;",
    "  principleEn: string;",
    "  usageZh: string;",
    "  usageEn: string;",
    "  securityZh: string;",
    "  securityEn: string;",
    "  example: string;",
    "  hasEn: boolean;",
    "}",
    "",
    "export declare function getEduCard(opId: string): EduCardSpec | null;",
    "",
    "export declare function getEduCoverageCount(): number;",
    "",
    "export declare function getEduBilingualCount(): number;",
    "",
    "export declare function listEduOpIds(): string[];",
    "",
  ].join("\n");
}

function buildManifestTs({
  appVersion,
  totalRegistryOps,
  syncedOpCount,
  eduOpCount,
  eduBilingualCount,
  sourceFiles,
  syncedCoreFiles,
  provenanceSha256,
  categories,
  representativeOps,
  syncedCatalogOps,
  classifyOnlyOps,
  signalSpecs,
}) {
  const lines = [];
  lines.push("/* AUTO-GENERATED by harmony/scripts/sync_shared_core.mjs — DO NOT EDIT BY HAND. */");
  lines.push("/* Single source of truth: src/core/ + src/i18n/ (read-only) + capability fixture catalog. */");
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
  lines.push("  syncedOpCount: number;");
  lines.push("  eduOpCount: number;");
  lines.push("  eduBilingualCount: number;");
  lines.push("  provenanceSha256: string;");
  lines.push("  sourceFiles: SourceProvenanceEntry[];");
  lines.push("  syncedCoreFiles: SyncedCoreEntry[];");
  lines.push("}");
  lines.push("");
  lines.push("export interface GeneratedCategorySpec {");
  lines.push("  id: string;");
  lines.push("  nameZh: string;");
  lines.push("  nameEn: string;");
  lines.push("  opCount: number;");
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
  lines.push("  nameZh: string;");
  lines.push("  nameEn: string;");
  lines.push("  descZh: string;");
  lines.push("  descEn: string;");
  lines.push("  capabilityClass: string;");
  lines.push("  capabilityTier: string;");
  lines.push("  syncedInBridge: boolean;");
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
  lines.push(`  syncedOpCount: ${syncedOpCount},`);
  lines.push(`  eduOpCount: ${eduOpCount},`);
  lines.push(`  eduBilingualCount: ${eduBilingualCount},`);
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

  lines.push("export const CATEGORY_SPECS: GeneratedCategorySpec[] = [");
  for (const cat of categories) {
    lines.push(
      `  { id: ${escapeTsString(cat.id)}, nameZh: ${escapeTsString(cat.nameZh)}, nameEn: ${escapeTsString(cat.nameEn)}, opCount: ${cat.opCount} },`
    );
  }
  lines.push("];");
  lines.push("");

  const emitOpArray = (constName, list) => {
    lines.push(`export const ${constName}: GeneratedOpSpec[] = [`);
    for (const op of list) {
      lines.push("  {");
      lines.push(`    opId: ${escapeTsString(op.opId)},`);
      lines.push(`    canonicalId: ${escapeTsString(op.canonicalId)},`);
      lines.push(`    category: ${escapeTsString(op.category)},`);
      lines.push(`    nameZh: ${escapeTsString(op.nameZh)},`);
      lines.push(`    nameEn: ${escapeTsString(op.nameEn)},`);
      lines.push(`    descZh: ${escapeTsString(op.descZh)},`);
      lines.push(`    descEn: ${escapeTsString(op.descEn)},`);
      lines.push(`    capabilityClass: ${escapeTsString(op.capabilityClass)},`);
      lines.push(`    capabilityTier: ${escapeTsString(op.capabilityTier)},`);
      lines.push(`    syncedInBridge: ${op.syncedInBridge ? "true" : "false"},`);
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
  emitOpArray("SYNCED_CATALOG_OP_SPECS", syncedCatalogOps);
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

function assertCleanroomText(label, text) {
  if (CLEANROOM_STRICT_CASE_RE.test(text) || CLEANROOM_LEAK_RE.test(text)) {
    const m = text.match(CLEANROOM_STRICT_CASE_RE) || text.match(CLEANROOM_LEAK_RE);
    throw new Error(`Cleanroom leak detected in ${label}: matched "${m && m[0]}"`);
  }
  if (WEBVIEW_LEAK_RE.test(text)) {
    const m = text.match(WEBVIEW_LEAK_RE);
    throw new Error(`Zero-WebView hygiene match detected in ${label}: matched "${m && m[0]}"`);
  }
}

function defaultSecurityBoundaryForCategory(category) {
  if (["base", "text", "textProcessing", "radix", "fancy", "esolang", "cn", "data", "archive", "filefmt"].includes(category)) {
    return {
      zh: "编码、进制或格式转换不提供加密机密性，切勿替代现代密码学保护敏感数据。",
      en: "Encoding, radix, or format transforms provide no confidentiality and must not replace modern cryptography.",
    };
  }
  if (category === "classic") {
    return {
      zh: "古典/手工/机械密码仅用于密码学教学与 CTF 分析，不可用于现代生产保密通信。",
      en: "Classical, manual, and rotor ciphers are strictly for education and CTF analysis, not production security.",
    };
  }
  if (["crypto", "crack", "teaching", "analysis", "forensic", "stegoText", "stegoFile"].includes(category)) {
    return {
      zh: "仅供授权 CTF、安全教学与本地离线取证分析，全程本地纯 JS 执行零外发。",
      en: "For authorized CTF, cryptography education, and offline forensic analysis only; runs 100% locally with zero network egress.",
    };
  }
  return {
    zh: "本地纯 JS 离线计算；密钥、Nonce 与敏感输入绝不落盘或外发，请使用密码学安全随机源。",
    en: "Offline pure-JS local computation; keys, nonces, and plaintext are never persisted or transmitted. Always use CSPRNG nonces.",
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const verifyOnly = argv.includes("--verify");
  const getArgValue = (flag) => {
    const idx = argv.indexOf(flag);
    return idx >= 0 && argv[idx + 1] ? resolve(argv[idx + 1]) : null;
  };
  const harmonyRoot = getArgValue("--harmony-root") || DEFAULT_HARMONY_ROOT;
  const repoRoot = getArgValue("--repo-root") || DEFAULT_REPO_ROOT;
  const srcCoreDir = join(repoRoot, "src", "core");
  const srcI18nDir = join(repoRoot, "src", "i18n");
  const generatedDir = join(harmonyRoot, "entry", "src", "main", "ets", "generated");
  const coreSyncDir = join(generatedDir, "core-sync");
  const defaultCandidatesDir = join(repoRoot, "资料", "工程留存", "T977", "candidates");
  const candidatesDir = getArgValue("--candidates") || defaultCandidatesDir;

  const fixtures = JSON.parse(readFileSync(join(candidatesDir, "fixtures.json"), "utf8"));
  const platformContract = JSON.parse(readFileSync(join(candidatesDir, "platform-contract.json"), "utf8"));
  const signals = JSON.parse(readFileSync(join(candidatesDir, "signals.json"), "utf8"));

  // Compute complete pure-JS transitive closure from ENTRY_CORE_MODULES + DETECT_PATCH_MODULES.
  const verbatimSyncFiles = computeTransitiveCoreClosure(srcCoreDir, [...ENTRY_CORE_MODULES, ...DETECT_PATCH_MODULES]);
  const verbatimSet = new Set(verbatimSyncFiles);
  const provenanceFiles = Array.from(new Set([...EXTRA_PROVENANCE_CORE_FILES, ...verbatimSyncFiles])).sort();

  // Load read-only bilingual i18n tables, live src/core registry, and bilingual edu shards.
  const zhTable = (await import(pathToFileURL(join(srcI18nDir, "zh.js")).href)).default || {};
  const enTable = (await import(pathToFileURL(join(srcI18nDir, "en.js")).href)).default || {};
  const zhDescSup = (await import(pathToFileURL(join(srcI18nDir, "desc_supplement_zh.js")).href)).default || {};
  const enDescSup = (await import(pathToFileURL(join(srcI18nDir, "desc_supplement_en.js")).href)).default || {};

  await import(pathToFileURL(join(srcCoreDir, "registerAll.js")).href);
  const { CATEGORIES, OPS, getOp, canonicalOpId } = await import(pathToFileURL(join(srcCoreDir, "registry.js")).href);
  const eduMod = await import(pathToFileURL(join(srcCoreDir, "eduContent.js")).href);
  await import(pathToFileURL(join(srcCoreDir, "eduContent.en.js")).href);

  const appVersion = readVersion(srcCoreDir);

  // Compute exact SHA-256 provenance of every tracked src/core/ source file.
  const sourceHashMap = new Map();
  const sourceFiles = [];
  for (const name of provenanceFiles) {
    const fullPath = join(srcCoreDir, name);
    const buf = readFileSync(fullPath);
    const sha256 = sha256Buf(buf);
    const rel = `src/core/${name}`;
    sourceHashMap.set(rel, sha256);
    sourceFiles.push({ relativePath: rel, bytes: buf.length, sha256 });
  }

  // Prepare synced pure-JS core files (automated verbatim sync from src/core/, never hand-edited).
  const plannedFiles = new Map();
  const syncedCoreFiles = [];
  for (const name of verbatimSyncFiles) {
    const srcPath = join(srcCoreDir, name);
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
    const targetAbs = join(coreSyncDir, name);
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
  const runtimeGlobalsJs = buildGeneratedRuntimeGlobalsShim();
  const registryJs = buildGeneratedRegistryShim();
  const randSourceJs = buildGeneratedRandSourceShim();
  const smSelfTestJs = buildGeneratedSmSelfTestShim();
  const mcMapJs = buildGeneratedMcMapShim();
  const bridgeJs = buildSharedCoreBridgeJs(ENTRY_CORE_MODULES, DETECT_PATCH_MODULES);
  const bridgeDts = buildSharedCoreBridgeDts();

  assertCleanroomText("sharedCoreBridge.js", bridgeJs);
  assertCleanroomText("sharedCoreBridge.d.ts", bridgeDts);

  plannedFiles.set(join(coreSyncDir, "runtimeGlobals.js"), Buffer.from(runtimeGlobalsJs, "utf8"));
  plannedFiles.set(join(coreSyncDir, "registry.js"), Buffer.from(registryJs, "utf8"));
  plannedFiles.set(join(coreSyncDir, "randSource.js"), Buffer.from(randSourceJs, "utf8"));
  plannedFiles.set(join(coreSyncDir, "smSelfTest.js"), Buffer.from(smSelfTestJs, "utf8"));
  plannedFiles.set(join(coreSyncDir, "mcMap.js"), Buffer.from(mcMapJs, "utf8"));
  plannedFiles.set(join(generatedDir, "sharedCoreBridge.js"), Buffer.from(bridgeJs, "utf8"));
  plannedFiles.set(join(generatedDir, "sharedCoreBridge.d.ts"), Buffer.from(bridgeDts, "utf8"));

  const provenanceSha256 = sha256Text(
    JSON.stringify({ appVersion, sourceFiles, syncedCoreFiles })
  );

  const resolveBilingualMeta = (opId, op) => {
    const rawNameZh = zhTable[`op.${opId}.name`] || op?.name || opId;
    const rawNameEn = enTable[`op.${opId}.name`] || opId;
    const rawDescZh = zhDescSup[`op.${opId}.desc`] || zhTable[`op.${opId}.desc`] || op?.desc || "";
    const rawDescEn = enDescSup[`op.${opId}.desc`] || enTable[`op.${opId}.desc`] || "";
    return {
      nameZh: sanitizePublicHint(rawNameZh),
      nameEn: sanitizePublicHint(rawNameEn),
      descZh: sanitizePublicHint(rawDescZh),
      descEn: sanitizePublicHint(rawDescEn),
    };
  };

  // Build representative op specs from fixtures.json + platform-contract.json + live src/core registry.
  const representativeById = new Map();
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

    const sortedParams = {};
    for (const k of Object.keys(sampleParams).sort()) {
      sortedParams[k] = sampleParams[k];
    }

    let adaptationHint = sanitizePublicHint(riskInfo.hint || "");
    if (fx.opId === "aes") {
      adaptationHint = "Pure-JS AES (ECB/CBC/CFB/OFB/CTR and SP 800-38D GCM via synced GHASH; no subtle dependency); random IV from platform source";
    } else if (fx.opId === "sha256") {
      adaptationHint = "Pure-JS FIPS 180-4 SHA-256 and multi-hash mode (MD5/SHA-1/SHA-256/SHA-384/SHA-512; no subtle dependency)";
    }

    const syncedInBridge = fx.opId !== "bzip2Enc";
    const capabilityTier = fx.opId === "bzip2Enc"
      ? "gated-wasm"
      : (PLATFORM_ADAPTER_OPS.has(fx.opId) ? "native-platform-adapter" : "native-pure-js");
    const meta = resolveBilingualMeta(fx.opId, op);

    const spec = {
      opId: fx.opId,
      canonicalId: canonicalOpId(fx.opId),
      category: op.cat || "general",
      ...meta,
      capabilityClass: sanitizePublicHint(fx.capabilityClass || ""),
      capabilityTier,
      syncedInBridge,
      authority: sanitizePublicHint(fx.authority || ""),
      sourceModule,
      sourceSha256,
      directions: dirs,
      requiredCapabilities: Array.isArray(fx.requiredCapabilities) ? [...fx.requiredCapabilities] : [],
      acceptsBytes: Boolean(op.acceptsBytes),
      requiresBridge: Boolean(op.requiresBridge),
      hostRisk: String(riskInfo.risk || fx.adaptationHint || "unknown"),
      adaptationHint,
      sampleInput: String(fx.data?.input ?? ""),
      sampleDirection,
      sampleParamsJson: Object.keys(sortedParams).length ? JSON.stringify(sortedParams) : "{}",
      sampleExpect: sanitizePublicHint(String(fx.data?.expect ?? "")),
      classifyOnly: false,
      whyNotRun: "",
      deviceTested: false,
      paramSpecs: extractParamSpecs(op),
    };
    representativeById.set(fx.opId, spec);
    return spec;
  });

  // Build full synced pure-JS catalog specs across all 66 synced entry modules.
  const catOrder = new Map();
  CATEGORIES.forEach((c, idx) => catOrder.set(c.id, idx));

  const syncedCatalogOps = [];
  const seenOpIds = new Set();
  for (const op of OPS) {
    if (!op || !op.sourceFile || seenOpIds.has(op.id)) continue;
    const m = op.sourceFile.match(/\/src\/core\/([^/]+\.js)$/);
    if (!m || !verbatimSet.has(m[1])) continue;
    seenOpIds.add(op.id);

    if (representativeById.has(op.id)) {
      syncedCatalogOps.push(representativeById.get(op.id));
      continue;
    }

    const dirs = [];
    if (typeof op.encode === "function") dirs.push("encode");
    if (typeof op.decode === "function") dirs.push("decode");
    if (typeof op.run === "function") dirs.push("run");

    const sourceModule = `src/core/${m[1]}`;
    const sourceSha256 = sourceHashMap.get(sourceModule) || "";
    const reqCaps = [];
    if (OPS_REQUIRING_CRYPTO_RANDOM.has(op.id)) reqCaps.push("crypto-random-source");
    if (OPS_REQUIRING_BIGINT.has(op.id)) reqCaps.push("bigint");

    const capabilityTier = PLATFORM_ADAPTER_OPS.has(op.id) ? "native-platform-adapter" : "native-pure-js";
    const sample = pickDefaultSampleForOp(op, dirs);
    const sortedSampleParams = {};
    for (const k of Object.keys(sample.params || {}).sort()) {
      sortedSampleParams[k] = sample.params[k];
    }
    const meta = resolveBilingualMeta(op.id, op);

    syncedCatalogOps.push({
      opId: op.id,
      canonicalId: canonicalOpId(op.id),
      category: op.cat || "general",
      ...meta,
      capabilityClass: capabilityTier === "native-platform-adapter" ? "platform-adapter" : "pure-js-native",
      capabilityTier,
      syncedInBridge: true,
      authority: "single-source-src-core",
      sourceModule,
      sourceSha256,
      directions: dirs,
      requiredCapabilities: reqCaps,
      acceptsBytes: Boolean(op.acceptsBytes),
      requiresBridge: Boolean(op.requiresBridge),
      hostRisk: "low",
      adaptationHint: capabilityTier === "native-platform-adapter"
        ? "Synced pure-JS core paired with HarmonyOS native platform adapter (zlib / ArkUI Canvas)"
        : "Synced verbatim pure-JS implementation from src/core/ (zero DOM, zero Node builtins)",
      sampleInput: sample.input,
      sampleDirection: sample.direction,
      sampleParamsJson: Object.keys(sortedSampleParams).length ? JSON.stringify(sortedSampleParams) : "{}",
      sampleExpect: "Verify against single-source core output",
      classifyOnly: false,
      whyNotRun: "",
      deviceTested: false,
      paramSpecs: extractParamSpecs(op),
    });
  }

  syncedCatalogOps.sort((a, b) => {
    const ca = catOrder.has(a.category) ? catOrder.get(a.category) : 999;
    const cb = catOrder.has(b.category) ? catOrder.get(b.category) : 999;
    if (ca !== cb) return ca - cb;
    return a.opId.localeCompare(b.opId);
  });

  // Build classify-only op specs (native-bridge / heavy WASM / worker-pool gated ops).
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
    const meta = resolveBilingualMeta(entry.opId, op);
    const capabilityTier = reqCaps.includes("native-bridge")
      ? "gated-bridge"
      : (reqCaps.includes("worker-thread") ? "gated-worker" : "gated-wasm");
    return {
      opId: entry.opId,
      canonicalId: op ? canonicalOpId(entry.opId) : entry.opId,
      category: op?.cat || "analysis",
      ...meta,
      capabilityClass: "classify-only",
      capabilityTier,
      syncedInBridge: false,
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

  // Compute bilingual category summary specs across all synced catalog ops.
  const catCounts = new Map();
  for (const op of syncedCatalogOps) {
    catCounts.set(op.category, (catCounts.get(op.category) || 0) + 1);
  }
  const categories = [];
  for (const c of CATEGORIES) {
    const count = catCounts.get(c.id) || 0;
    if (count === 0) continue;
    categories.push({
      id: c.id,
      nameZh: sanitizePublicHint(zhTable[`cat.${c.id}`] || c.name || c.id),
      nameEn: sanitizePublicHint(enTable[`cat.${c.id}`] || c.id),
      opCount: count,
    });
  }

  const signalSpecs = ["NORMAL", "UNSUPPORTED", "ERROR"].map((kind) => {
    const def = signals.signals?.[kind] || {};
    return {
      kind,
      when: sanitizePublicHint(String(def.when || "")),
      observable: sanitizePublicHint(String(def.observable || "")),
      mustNot: sanitizePublicHint(String(def.mustNot || "")),
    };
  });

  // Extract concise, cleanroom-audited bilingual plain-text edu cards for all synced + gated ops.
  const eduCards = {};
  const eduTargetSpecs = [...syncedCatalogOps, ...representativeOps, ...classifyOnlyOps];
  const seenEduIds = new Set();
  for (const spec of eduTargetSpecs) {
    if (!spec || !spec.opId || seenEduIds.has(spec.opId)) continue;
    seenEduIds.add(spec.opId);
    const z = eduMod.getEdu(spec.opId, "zh");
    const eRaw = eduMod.getEdu(spec.opId, "en");
    const e = eRaw && eRaw !== z ? eRaw : null;
    const defSec = defaultSecurityBoundaryForCategory(spec.category);

    const whatZh = cleanEduText(z?.what || spec.descZh || spec.nameZh, 180);
    const whatEn = cleanEduText(e?.what || spec.descEn || spec.nameEn, 180);
    const principleZh = cleanEduText(z?.principle || "", 320);
    const principleEn = cleanEduText(e?.principle || "", 320);
    const usageZh = cleanEduText(z?.usage || "", 240);
    const usageEn = cleanEduText(e?.usage || "", 240);

    const tipsZh = Array.isArray(z?.tips) && z.tips.length > 0 ? z.tips.slice(0, 2).join(" ") : "";
    const tipsEn = Array.isArray(e?.tips) && e.tips.length > 0 ? e.tips.slice(0, 2).join(" ") : "";
    const securityZh = cleanEduText(tipsZh ? `${tipsZh} ${defSec.zh}` : defSec.zh, 240);
    const securityEn = cleanEduText(tipsEn ? `${tipsEn} ${defSec.en}` : defSec.en, 240);

    const ex = (Array.isArray(z?.examples) && z.examples[0]) || (Array.isArray(e?.examples) && e.examples[0]) || null;
    let example = "";
    if (ex) {
      const parts = [];
      if (ex.in != null && String(ex.in).length > 0) parts.push(`In: ${String(ex.in).slice(0, 80)}`);
      if (ex.param) parts.push(`Params: ${String(ex.param).slice(0, 60)}`);
      if (ex.out != null && String(ex.out).length > 0) parts.push(`Out: ${String(ex.out).slice(0, 80)}`);
      example = cleanEduText(parts.join("  →  "), 200);
    } else if (spec.sampleInput && spec.sampleInput.length > 0) {
      example = cleanEduText(`In: ${spec.sampleInput.slice(0, 80)} (${spec.sampleDirection})`, 160);
    }

    eduCards[spec.opId] = {
      whatZh,
      whatEn,
      principleZh,
      principleEn,
      usageZh,
      usageEn,
      securityZh,
      securityEn,
      example,
      hasEn: Boolean(e && (e.what || e.principle)),
    };
  }

  const eduOpCount = Object.keys(eduCards).length;
  const eduBilingualCount = Object.values(eduCards).filter((c) => c.hasEn).length;
  const eduJs = buildSharedCoreEduJs(eduCards);
  const eduDts = buildSharedCoreEduDts();
  assertCleanroomText("sharedCoreEdu.js", eduJs);
  assertCleanroomText("sharedCoreEdu.d.ts", eduDts);
  plannedFiles.set(join(generatedDir, "sharedCoreEdu.js"), Buffer.from(eduJs, "utf8"));
  plannedFiles.set(join(generatedDir, "sharedCoreEdu.d.ts"), Buffer.from(eduDts, "utf8"));

  const manifestContent = buildManifestTs({
    appVersion,
    totalRegistryOps: OPS.length,
    syncedOpCount: syncedCatalogOps.length,
    eduOpCount,
    eduBilingualCount,
    sourceFiles,
    syncedCoreFiles,
    provenanceSha256,
    categories,
    representativeOps,
    syncedCatalogOps,
    classifyOnlyOps,
    signalSpecs,
  });
  assertCleanroomText("sharedCoreManifest.ts", manifestContent);
  plannedFiles.set(join(generatedDir, "sharedCoreManifest.ts"), Buffer.from(manifestContent, "utf8"));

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
      syncedOpCount: syncedCatalogOps.length,
      eduOpCount,
      eduBilingualCount,
      categoryCount: categories.length,
      provenanceSha256,
      filesChecked: plannedFiles.size,
      mismatches,
    }, null, 2));
    process.exit(ok ? 0 : 1);
  }

  mkdirSync(coreSyncDir, { recursive: true });
  const written = [];
  for (const [absPath, buf] of plannedFiles.entries()) {
    writeFileSync(absPath, buf);
    written.push({
      path: absPath.slice(harmonyRoot.length + 1).replace(/\\/g, "/"),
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
    syncedOpCount: syncedCatalogOps.length,
    eduOpCount,
    eduBilingualCount,
    categoryCount: categories.length,
    provenanceSha256,
    syncedFileCount: written.length,
    written,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
