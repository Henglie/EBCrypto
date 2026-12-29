#!/usr/bin/env node
/*
 * pack_gpl_source.mjs — Standalone GPL-2.0 Corresponding Source packager & verifier
 * for the EBCTFCodeBox Native Launcher (ebctf-launcher / Mongoose 7.23).
 *
 * Extracts ONLY the strict GPL-2.0 Corresponding Source build closure from the local
 * native launcher tree, produces a deterministic pure-English standalone source archive
 * that configures and builds offline with CMake without parent-repo dependencies, and
 * verifies license headers, vendored Mongoose hashes, and exclusion boundaries.
 *
 * Usage:
 *   node tools/pack_gpl_source.mjs pack [--out-dir <dir>] [--format zip|dir|both] [--root <repoRoot>]
 *   node tools/pack_gpl_source.mjs list [--root <repoRoot>]
 *   node tools/pack_gpl_source.mjs verify <zipOrDir> [--root <repoRoot>]
 *
 * Exit codes:
 *   0 = success / verification passed
 *   1 = verification failed
 *   2 = invalid arguments or missing source prerequisites
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync, inflateRawSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url));
let ROOT = resolve(HERE, "../..");

const NATIVE_DIR_NAME = "platforms/launcher-native";

// Fixed whitelist of root compliance / build files in the native launcher directory.
const ROOT_REQUIRED_FILES = [
  "COPYING",
  "LICENSE.mongoose",
  "THIRD_PARTY_NOTICES.md",
  "SBOM.md",
  "README.md",
  "CMakeLists.txt",
];

// Fixed whitelist of non-src files required for an offline cross-platform build + CTest harness.
const EXTRA_WHITELIST_FILES = [
  "resources/windows/launcher.rc",
  "resources/windows/launcher.ico",
  "third_party/mongoose/mongoose.c",
  "third_party/mongoose/mongoose.h",
  "third_party/mongoose/LICENSE",
  "tests/CMakeLists.txt",
  "tests/service_process_probe.c",
  "tests/static_http/resources.mjs",
  "tests/static_http/protocol.mjs",
  "docs/posix-runtime.md",
];

// Allowed file extensions inside src/** (strictly source/header/template files).
const ALLOWED_SRC_EXTS = new Set([".c", ".h", ".in"]);

// Hard-coded forbidden path segments or extensions inside the standalone GPL archive.
const FORBIDDEN_SEGMENTS = new Set(["build", "candidates", "desktop", ".git", "__pycache__"]);
const FORBIDDEN_FILENAMES = new Set(["CMakeLists.txt.orig", ".gitignore"]);
const FORBIDDEN_EXTS = new Set([".exe", ".obj", ".o", ".pdb", ".ilk", ".exp", ".lib", ".dll", ".orig", ".bak", ".pyc"]);

const toPosix = (p) => p.split(sep).join("/");

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function readAppVersion(repoRoot) {
  const verFile = join(repoRoot, "src", "core", "version.js");
  if (!existsSync(verFile)) {
    throw new Error(`Missing repository version file: ${verFile}`);
  }
  const text = readFileSync(verFile, "utf8");
  const m = text.match(/APP_VERSION\s*=\s*"([^"]+)"/);
  if (!m) {
    throw new Error(`Unable to parse APP_VERSION from ${verFile}`);
  }
  return m[1];
}

function parseExpectedMongooseHashes(nativeDir) {
  const noticesPath = join(nativeDir, "THIRD_PARTY_NOTICES.md");
  if (!existsSync(noticesPath)) {
    throw new Error(`Missing THIRD_PARTY_NOTICES.md: ${noticesPath}`);
  }
  const text = readFileSync(noticesPath, "utf8");
  const expected = {};
  for (const name of ["mongoose.c", "mongoose.h", "LICENSE"]) {
    const re = new RegExp(`^${name.replace(".", "\\.")}\\s+([0-9a-f]{64})\\s*$`, "mi");
    const m = text.match(re);
    if (!m) {
      throw new Error(`Expected SHA-256 for ${name} not found in THIRD_PARTY_NOTICES.md`);
    }
    expected[`third_party/mongoose/${name}`] = m[1].toLowerCase();
  }
  return expected;
}

function walkRelFiles(dir, base = dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, ent.name);
    if (ent.isDirectory()) walkRelFiles(full, base, out);
    else if (ent.isFile()) out.push(toPosix(relative(base, full)));
  }
  return out;
}

function assertCleanRelPath(relPath) {
  if (!/^[\x20-\x7e]+$/.test(relPath)) {
    throw new Error(`Non-ASCII path is forbidden in public GPL source archive: ${relPath}`);
  }
  if (relPath.startsWith("/") || relPath.includes("..") || relPath.includes("\\")) {
    throw new Error(`Unsafe archive path: ${relPath}`);
  }
  const parts = relPath.split("/");
  const baseName = parts[parts.length - 1];
  for (const seg of parts.slice(0, -1)) {
    if (FORBIDDEN_SEGMENTS.has(seg.toLowerCase())) {
      throw new Error(`Forbidden directory segment "${seg}" in archive path: ${relPath}`);
    }
  }
  if (FORBIDDEN_FILENAMES.has(baseName)) {
    throw new Error(`Forbidden filename in archive path: ${relPath}`);
  }
  const ext = extname(baseName).toLowerCase();
  if (FORBIDDEN_EXTS.has(ext) || /\.bak(-\d{8,12})?$/i.test(baseName)) {
    throw new Error(`Forbidden file extension in archive path: ${relPath}`);
  }
}

/**
 * Transform CMakeLists.txt for standalone Corresponding Source builds while keeping
 * full compatibility when placed back inside the monorepo:
 *  1) Check ../src/core/version.js first, then fall back to ./version.js or ./src/core/version.js.
 *  2) Guard add_subdirectory(tests) behind EBCTF_BUILD_TESTS (default ON) + existence check.
 */
function adaptStandaloneCMakeLists(rawText) {
  const normalized = rawText.replace(/\r\n/g, "\n");

  const versionBlockRe =
    /file\(READ "\$\{CMAKE_CURRENT_SOURCE_DIR\}\/(?:\.\.\/){1,2}src\/core\/version\.js" EBCTF_VERSION_JS_CONTENT\)\nstring\(REGEX MATCH [^\n]+\nif\(NOT _m\)\n[^\n]+\nendif\(\)\nset\(EBCTF_APP_VERSION "\$\{CMAKE_MATCH_1\}"\)\nmessage\(STATUS [^\n]+\)/;

  if (!versionBlockRe.test(normalized)) {
    throw new Error("CMakeLists.txt version-injection block did not match expected pattern; refusing to generate broken standalone CMakeLists.txt");
  }

  const versionReplacement = [
    'if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/../../src/core/version.js")',
    '  set(EBCTF_VERSION_JS_PATH "${CMAKE_CURRENT_SOURCE_DIR}/../../src/core/version.js")',
    'elseif(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/../src/core/version.js")',
    '  set(EBCTF_VERSION_JS_PATH "${CMAKE_CURRENT_SOURCE_DIR}/../src/core/version.js")',
    'elseif(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/version.js")',
    '  set(EBCTF_VERSION_JS_PATH "${CMAKE_CURRENT_SOURCE_DIR}/version.js")',
    'elseif(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/src/core/version.js")',
    '  set(EBCTF_VERSION_JS_PATH "${CMAKE_CURRENT_SOURCE_DIR}/src/core/version.js")',
    "else()",
    '  message(FATAL_ERROR "Missing version.js (checked ../../src/core/version.js, ../src/core/version.js, ./version.js, and ./src/core/version.js)")',
    "endif()",
    'file(READ "${EBCTF_VERSION_JS_PATH}" EBCTF_VERSION_JS_CONTENT)',
    'string(REGEX MATCH "APP_VERSION[ \\t]*=[ \\t]*\\"([^\\"]+)\\"" _m "${EBCTF_VERSION_JS_CONTENT}")',
    "if(NOT _m)",
    '  message(FATAL_ERROR "Failed to extract APP_VERSION from ${EBCTF_VERSION_JS_PATH}")',
    "endif()",
    'set(EBCTF_APP_VERSION "${CMAKE_MATCH_1}")',
    'message(STATUS "EBCTF_APP_VERSION (${EBCTF_VERSION_JS_PATH}): ${EBCTF_APP_VERSION}")',
  ].join("\n");

  let out = normalized.replace(versionBlockRe, versionReplacement);

  const testsBlockRe = /enable_testing\(\)\nadd_subdirectory\(tests\)\s*$/;
  if (!testsBlockRe.test(out)) {
    throw new Error("CMakeLists.txt tests block did not match expected pattern; refusing to generate broken standalone CMakeLists.txt");
  }

  const testsReplacement = [
    'option(EBCTF_BUILD_TESTS "Build launcher test targets and register CTest entries" ON)',
    'if(EBCTF_BUILD_TESTS AND EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/tests/CMakeLists.txt")',
    "  enable_testing()",
    "  add_subdirectory(tests)",
    "endif()",
    "",
  ].join("\n");

  out = out.replace(testsBlockRe, testsReplacement);
  return Buffer.from(out, "utf8");
}

function makeStandaloneVersionStub(version) {
  return Buffer.from(
    [
      "/*",
      " * Standalone GPL-2.0 Corresponding Source version stub.",
      " * Mirrors APP_VERSION from the corresponding release build.",
      " */",
      `export const APP_VERSION = "${version}";`,
      "",
    ].join("\n"),
    "utf8",
  );
}

/**
 * Collect and validate all files that belong in the standalone GPL-2.0 source archive.
 * Returns { version, topDir, entries: [{ rel, archivePath, data, sha256, bytes }] }.
 */
function buildSourceClosure(repoRoot) {
  const version = readAppVersion(repoRoot);
  const nativeDir = join(repoRoot, NATIVE_DIR_NAME);
  if (!existsSync(nativeDir)) {
    throw new Error(`Native launcher source directory not found: ${nativeDir}`);
  }

  const expectedMongoose = parseExpectedMongooseHashes(nativeDir);
  const topDir = `ebcrypto-native-launcher-${version}-src`;
  const entryMap = new Map();

  const addEntry = (rel, data) => {
    assertCleanRelPath(rel);
    if (entryMap.has(rel)) {
      throw new Error(`Duplicate archive entry: ${rel}`);
    }
    entryMap.set(rel, {
      rel,
      archivePath: `${topDir}/${rel}`,
      data,
      bytes: data.length,
      sha256: sha256(data),
    });
  };

  // 1. Root compliance/build files + any additional README*.md
  const rootFiles = new Set(ROOT_REQUIRED_FILES);
  for (const ent of readdirSync(nativeDir, { withFileTypes: true })) {
    if (ent.isFile() && /^README.*\.md$/i.test(ent.name)) {
      rootFiles.add(ent.name);
    }
  }
  for (const rel of [...rootFiles].sort()) {
    const abs = join(nativeDir, rel);
    if (!existsSync(abs)) {
      throw new Error(`Missing required GPL source file: ${NATIVE_DIR_NAME}/${rel}`);
    }
    const raw = readFileSync(abs);
    if (rel === "CMakeLists.txt") {
      addEntry(rel, adaptStandaloneCMakeLists(raw.toString("utf8")));
    } else {
      addEntry(rel, raw);
    }
  }

  // 2. Generated standalone version stub (checked by adapted CMakeLists.txt when outside monorepo)
  addEntry("version.js", makeStandaloneVersionStub(version));

  // 3. All C/H/template sources under src/** (strictly validated for extension & SPDX GPL-2.0-only)
  const srcRoot = join(nativeDir, "src");
  if (!existsSync(srcRoot)) {
    throw new Error(`Missing native launcher src/ directory: ${srcRoot}`);
  }
  const srcFiles = walkRelFiles(srcRoot).sort();
  if (srcFiles.length === 0) {
    throw new Error("Native launcher src/ directory is empty");
  }
  for (const sub of srcFiles) {
    const rel = `src/${sub}`;
    const ext = extname(sub).toLowerCase();
    if (!ALLOWED_SRC_EXTS.has(ext)) {
      throw new Error(`Unexpected non-source file inside ${NATIVE_DIR_NAME}/src: ${rel}`);
    }
    const buf = readFileSync(join(srcRoot, sub));
    const txt = buf.toString("utf8");
    if (!txt.includes("SPDX-License-Identifier: GPL-2.0-only")) {
      throw new Error(`Missing SPDX-License-Identifier: GPL-2.0-only header in ${rel}`);
    }
    addEntry(rel, buf);
  }

  // 4. Extra whitelisted build/compliance/test files
  for (const rel of EXTRA_WHITELIST_FILES) {
    const abs = join(nativeDir, ...rel.split("/"));
    if (!existsSync(abs)) {
      throw new Error(`Missing required whitelisted file: ${NATIVE_DIR_NAME}/${rel}`);
    }
    addEntry(rel, readFileSync(abs));
  }

  // 5. Fail-closed compliance assertions on Mongoose hashes & license copy parity
  for (const [rel, expectedHash] of Object.entries(expectedMongoose)) {
    const item = entryMap.get(rel);
    if (!item) {
      throw new Error(`Missing vendored Mongoose file in closure: ${rel}`);
    }
    if (item.sha256 !== expectedHash) {
      throw new Error(
        `Vendored Mongoose hash mismatch for ${rel}: expected ${expectedHash}, got ${item.sha256}`,
      );
    }
  }
  const licRoot = entryMap.get("LICENSE.mongoose");
  const licVendor = entryMap.get("third_party/mongoose/LICENSE");
  if (!licRoot || !licVendor || licRoot.sha256 !== licVendor.sha256) {
    throw new Error("LICENSE.mongoose does not match third_party/mongoose/LICENSE");
  }

  const entries = [...entryMap.values()].sort((a, b) =>
    a.archivePath < b.archivePath ? -1 : a.archivePath > b.archivePath ? 1 : 0,
  );
  return { version, topDir, entries };
}

// ==================== Deterministic Pure-Node ZIP Writer & Reader ====================
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

// Fixed deterministic DOS timestamp: 2026-12-09 00:00:00
const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 9;

function buildDeterministicZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const item of entries) {
    const nameBuf = Buffer.from(item.archivePath, "utf8");
    const raw = item.data;
    const checksum = crc32(raw);
    const deflated = deflateRawSync(raw, { level: 6 });
    const useDeflate = deflated.length < raw.length;
    const compMethod = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : raw;

    // Local File Header (30 bytes + name)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed: 2.0
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lfh.writeUInt16LE(compMethod, 8);
    lfh.writeUInt16LE(FIXED_DOS_TIME, 10);
    lfh.writeUInt16LE(FIXED_DOS_DATE, 12);
    lfh.writeUInt32LE(checksum, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28); // extra len

    localParts.push(lfh, nameBuf, payload);

    // Central Directory Header (46 bytes + name)
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(0x0314, 4); // version made by: Unix / 2.0
    cdh.writeUInt16LE(20, 6); // version needed
    cdh.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cdh.writeUInt16LE(compMethod, 10);
    cdh.writeUInt16LE(FIXED_DOS_TIME, 12);
    cdh.writeUInt16LE(FIXED_DOS_DATE, 14);
    cdh.writeUInt32LE(checksum, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30); // extra len
    cdh.writeUInt16LE(0, 32); // comment len
    cdh.writeUInt16LE(0, 34); // disk start
    cdh.writeUInt16LE(0, 36); // internal attrs
    cdh.writeUInt32LE((0o100644 << 16) >>> 0, 38); // Unix rw-r--r--
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4); // disk num
  eocd.writeUInt16LE(0, 6); // cd start disk
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment len

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function readZipEntries(zipBuf) {
  let eocdOff = -1;
  const minOff = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minOff; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOff = i;
      break;
    }
  }
  if (eocdOff < 0) throw new Error("Invalid ZIP archive: End of Central Directory signature not found");

  const entryCount = zipBuf.readUInt16LE(eocdOff + 10);
  const cdSize = zipBuf.readUInt32LE(eocdOff + 12);
  const cdOff = zipBuf.readUInt32LE(eocdOff + 16);
  if (cdOff + cdSize > eocdOff) {
    throw new Error("Invalid ZIP archive: Central Directory out of bounds");
  }

  const out = new Map();
  let pos = cdOff;
  for (let idx = 0; idx < entryCount; idx++) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error(`Invalid ZIP Central Directory header at offset ${pos}`);
    }
    const method = zipBuf.readUInt16LE(pos + 10);
    const expectedCrc = zipBuf.readUInt32LE(pos + 16);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const rawSize = zipBuf.readUInt32LE(pos + 24);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const lfhOff = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith("/")) continue; // skip explicit directory records
    if (zipBuf.readUInt32LE(lfhOff) !== 0x04034b50) {
      throw new Error(`Invalid ZIP Local File Header for ${name}`);
    }
    const lfhNameLen = zipBuf.readUInt16LE(lfhOff + 26);
    const lfhExtraLen = zipBuf.readUInt16LE(lfhOff + 28);
    const dataStart = lfhOff + 30 + lfhNameLen + lfhExtraLen;
    const compSlice = zipBuf.subarray(dataStart, dataStart + compSize);
    let raw;
    if (method === 0) raw = Buffer.from(compSlice);
    else if (method === 8) raw = inflateRawSync(compSlice);
    else throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);

    if (raw.length !== rawSize) {
      throw new Error(`Size mismatch for ${name}: expected ${rawSize}, got ${raw.length}`);
    }
    if (crc32(raw) !== expectedCrc) {
      throw new Error(`CRC-32 mismatch for ${name}`);
    }
    out.set(name, raw);
  }
  return out;
}

// ==================== Subcommands ====================
function cmdList() {
  const { entries } = buildSourceClosure(ROOT);
  console.log(JSON.stringify(entries.map((e) => e.archivePath)));
  return 0;
}

function cmdPack(outDirOpt, format) {
  const { version, topDir, entries } = buildSourceClosure(ROOT);
  const outDir = outDirOpt ? resolve(outDirOpt) : join(dirname(ROOT), "_gpl_source_out");
  mkdirSync(outDir, { recursive: true });

  const totalRaw = entries.reduce((sum, e) => sum + e.bytes, 0);
  const result = {
    version,
    topDir,
    fileCount: entries.length,
    uncompressedBytes: totalRaw,
  };

  if (format === "zip" || format === "both") {
    const zipName = `ebcrypto-native-launcher-${version}-gpl2-src.zip`;
    const zipPath = join(outDir, zipName);
    const zipBuf = buildDeterministicZip(entries);
    const zipHash = sha256(zipBuf);
    writeFileSync(zipPath, zipBuf);
    writeFileSync(`${zipPath}.sha256`, `${zipHash}  ${zipName}\n`, "utf8");
    result.zipPath = zipPath;
    result.zipBytes = zipBuf.length;
    result.zipSha256 = zipHash;
    console.log(`ZIP  → ${zipPath} (${zipBuf.length} B, sha256=${zipHash})`);
  }

  if (format === "dir" || format === "both") {
    const stageRoot = join(outDir, topDir);
    if (existsSync(stageRoot)) {
      console.error(`× Target directory already exists (refusing to overwrite): ${stageRoot}`);
      return 2;
    }
    for (const item of entries) {
      const dest = join(stageRoot, ...item.rel.split("/"));
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, item.data);
    }
    result.dirPath = stageRoot;
    console.log(`DIR  → ${stageRoot} (${entries.length} files, ${totalRaw} B)`);
  }

  console.log(`GPL-2.0 Corresponding Source ready: ${entries.length} files, ${totalRaw} B uncompressed (version ${version})`);
  return 0;
}

function cmdVerify(targetPath) {
  const abs = resolve(targetPath);
  if (!existsSync(abs)) {
    console.error(`× Target not found: ${abs}`);
    return 2;
  }

  const expected = buildSourceClosure(ROOT);
  const expectedMap = new Map(expected.entries.map((e) => [e.archivePath, e]));

  let actualMap;
  const st = statSync(abs);
  if (st.isFile()) {
    actualMap = readZipEntries(readFileSync(abs));
  } else if (st.isDirectory()) {
    actualMap = new Map();
    for (const rel of walkRelFiles(abs)) {
      const key = rel.startsWith(`${expected.topDir}/`) ? rel : `${expected.topDir}/${rel}`;
      actualMap.set(key, readFileSync(join(abs, ...rel.split("/"))));
    }
  } else {
    console.error(`× Unsupported target type: ${abs}`);
    return 2;
  }

  const missing = [];
  const extra = [];
  const hashMismatch = [];
  const policyErrors = [];

  for (const [k, exp] of expectedMap.entries()) {
    if (!actualMap.has(k)) {
      missing.push(k);
      continue;
    }
    const gotBuf = actualMap.get(k);
    if (sha256(gotBuf) !== exp.sha256) {
      hashMismatch.push(k);
    }
  }
  for (const k of actualMap.keys()) {
    try {
      assertCleanRelPath(k);
    } catch (e) {
      policyErrors.push(e.message);
    }
    if (!expectedMap.has(k)) extra.push(k);
  }

  // Verify standalone CMakeLists.txt & version.js contract
  const cmakeKey = `${expected.topDir}/CMakeLists.txt`;
  const verKey = `${expected.topDir}/version.js`;
  const cmakeText = actualMap.get(cmakeKey)?.toString("utf8") || "";
  const verText = actualMap.get(verKey)?.toString("utf8") || "";
  if (!cmakeText.includes('EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/version.js"')) {
    policyErrors.push("CMakeLists.txt missing standalone ./version.js fallback");
  }
  if (!cmakeText.includes("EBCTF_BUILD_TESTS")) {
    policyErrors.push("CMakeLists.txt missing EBCTF_BUILD_TESTS option guard");
  }
  if (!verText.includes(`APP_VERSION = "${expected.version}"`)) {
    policyErrors.push(`version.js does not declare APP_VERSION = "${expected.version}"`);
  }

  const failed = missing.length > 0 || extra.length > 0 || hashMismatch.length > 0 || policyErrors.length > 0;
  console.log(`verify ${abs}`);
  console.log(
    `files=${actualMap.size}/${expectedMap.size}, missing=${missing.length}, extra=${extra.length}, hashMismatch=${hashMismatch.length}, policyErrors=${policyErrors.length}`,
  );
  if (missing.length) console.log("  missing:", missing.slice(0, 20).join(", "));
  if (extra.length) console.log("  extra:", extra.slice(0, 20).join(", "));
  if (hashMismatch.length) console.log("  hashMismatch:", hashMismatch.slice(0, 20).join(", "));
  if (policyErrors.length) console.log("  policyErrors:", policyErrors.join(" | "));

  return failed ? 1 : 0;
}

// ==================== CLI Entry ====================
function usage() {
  console.log(`Usage:
  node tools/pack_gpl_source.mjs pack [--out-dir <dir>] [--format zip|dir|both] [--root <repoRoot>]
  node tools/pack_gpl_source.mjs list [--root <repoRoot>]
  node tools/pack_gpl_source.mjs verify <zipOrDir> [--root <repoRoot>]`);
}

const argv = process.argv.slice(2);
const cmd = argv[0];
let outDir = null;
let format = "zip";
let rootOverride = null;
const rest = [];

for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--out-dir" || a.startsWith("--out-dir=")) {
    outDir = a.includes("=") ? a.slice("--out-dir=".length) : argv[++i];
    if (!outDir || outDir.startsWith("--")) { usage(); process.exit(2); }
  } else if (a === "--format" || a.startsWith("--format=")) {
    format = a.includes("=") ? a.slice("--format=".length) : argv[++i];
    if (!["zip", "dir", "both"].includes(format)) {
      console.error(`× Unsupported --format: ${format} (expected zip|dir|both)`);
      process.exit(2);
    }
  } else if (a === "--root" || a.startsWith("--root=")) {
    rootOverride = a.includes("=") ? a.slice("--root=".length) : argv[++i];
    if (!rootOverride || rootOverride.startsWith("--")) { usage(); process.exit(2); }
  } else if (a === "--help" || a === "-h") {
    usage();
    process.exit(0);
  } else if (a.startsWith("--")) {
    console.error(`× Unknown option: ${a}`);
    usage();
    process.exit(2);
  } else {
    rest.push(a);
  }
}

if (rootOverride) ROOT = resolve(rootOverride);

try {
  let code = 2;
  if (cmd === "pack" && rest.length === 0) code = cmdPack(outDir, format);
  else if (cmd === "list" && rest.length === 0) code = cmdList();
  else if (cmd === "verify" && rest.length === 1) code = cmdVerify(rest[0]);
  else { usage(); code = 2; }
  process.exit(code);
} catch (err) {
  console.error(`× ${err?.message || err}`);
  process.exit(2);
}
