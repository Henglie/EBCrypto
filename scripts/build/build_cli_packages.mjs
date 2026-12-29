#!/usr/bin/env node
/*
 * build_cli_packages.mjs — EBCrypto CLI cross-platform release packaging recipe.
 *
 * Scope & Tiers:
 *   Tier A (Script distribution, Node.js >= 22 required):
 *     ebcrypto-cli-<version>-win32-node22.zip
 *     ebcrypto-cli-<version>-linux-node22.tar.gz
 *     ebcrypto-cli-<version>-darwin-node22.tar.gz
 *   Tier B (Standalone runtime-free single-file evaluation):
 *     Evaluated objectively via `assess-sea` (never falsely claimed as runtime-free).
 *
 * Subcommands:
 *   node build_cli_packages.mjs build [--root <dir>] [--out-dir <dir>] [--targets win32,linux,darwin]
 *   node build_cli_packages.mjs verify [--root <dir>] [--out-dir <dir>] [--targets win32,linux,darwin]
 *   node build_cli_packages.mjs list [--root <dir>] [--target win32|linux|darwin]
 *   node build_cli_packages.mjs assess-sea [--root <dir>] [--probe-sea --probe-dir <dir>] [--probe-runtime] [--json]
 *
 * Exit codes: 0 = pass, 1 = verification/assertion failure, 2 = usage/environment error.
 */

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync, gunzipSync, gzipSync, inflateRawSync } from "node:zlib";

const SUPPORTED_TARGETS = Object.freeze(["win32", "linux", "darwin"]);
const PACKAGE_TIER = "script-node22";
const PACKAGE_SUFFIX = "node22";
const MIN_NODE_MAJOR = 22;
const RECOMMENDED_NODE = "26.5.1+ / 24.18.1+ / 22.23.2+";

// Fixed deterministic timestamps for byte-reproducible archives (2026-01-01T00:00:00Z).
const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
const FIXED_UNIX_MTIME = 0;

// ==================== Strict Whitelist Specification ====================

const MCP_RUNTIME_FILES = Object.freeze([
  "mcp/cli.mjs",
  "mcp/server.mjs",
  "mcp/ebctf-core-adapter.mjs",
  "mcp/http-server.mjs",
  "mcp/http-policy.mjs",
  "mcp/http-tool-adapter.mjs",
]);

const PLUGIN_RUNTIME_FILES = Object.freeze([
  "src/plugin/mcpBridge.js",
]);

const I18N_RUNTIME_FILES = Object.freeze([
  "src/i18n/index.js",
  "src/i18n/zh.js",
  "src/i18n/desc_supplement_zh.js",
  "src/i18n/en.js",
  "src/i18n/desc_supplement_en.js",
  "src/i18n/paramDict.en.js",
]);

const PUBLIC_RUNTIME_FILES = Object.freeze([
  "public/models/bytestat.dat",
  "public/models/bytestat.meta.json",
  "public/licenses/miracl-curve-parameters.txt",
]);

const WHITELIST_DIRS = Object.freeze([
  { dir: "src/core", exclude: isExcludedCorePath },
  { dir: "src/vendor", exclude: isExcludedVendorPath },
  { dir: "addons", exclude: isExcludedAddonPath },
  { dir: "public/data/cn", exclude: isCommonJunk },
  { dir: "public/wasm", exclude: isCommonJunk },
]);

function isCommonJunk(rel) {
  const parts = rel.split("/");
  if (parts.includes("__pycache__") || parts.includes(".git")) return true;
  if (/\.(?:pyc|pyo|d\.ts|js\.map|orig)$/i.test(rel)) return true;
  if (/\.bak(?:-\d{8,12})?$/i.test(rel)) return true;
  if (/(?:^|\/)(?:\.DS_Store|Thumbs\.db)$/i.test(rel)) return true;
  return false;
}

function isExcludedCorePath(rel) {
  if (isCommonJunk(rel)) return true;
  if (rel === "src/core/edu" || rel.startsWith("src/core/edu/")) return true;
  if (rel === "src/core/edu-en" || rel.startsWith("src/core/edu-en/")) return true;
  return false;
}

function isExcludedVendorPath(rel) {
  if (isCommonJunk(rel)) return true;
  if (rel === "src/vendor/codemirror.bundle.js") return true;
  return false;
}

function isExcludedAddonPath(rel) {
  if (isCommonJunk(rel)) return true;
  if (/(?:^|\/)AGENT_[^/]+\.md$/i.test(rel)) return true;
  if (/(?:^|\/)report-[^/]+\.md$/i.test(rel)) return true;
  if (rel.includes("/tests/") || rel.endsWith("/tests")) return true;
  return false;
}

// ==================== Secondary Forbidden Assertions ====================

const FORBIDDEN_PREFIXES = Object.freeze([
  "授权/",
  "工具/",
  "资料/",
  "platforms/",
  "harmony/",
  "原生启动器/",
  "Windows独立版/",
  "public/license-verifier/",
  "public/fonts/",
  "public/codeimages/",
  "public/vendor/",
  "docs/",
  "tools/",
  "scripts/",
  "runtime/",
  "skills/",
  "src/ui/",
  "src/ui-kit/",
  "src/ui-minimal/",
  "src/nodeview/",
  "src/engine/",
  "src/core/edu/",
  "src/core/edu-en/",
  "src/i18n/locales/",
]);

const FORBIDDEN_EXACT_NAMES = new Set([
  "license.bin",
  "private_key.enc",
  "keygen.mjs",
  "sign.mjs",
  "encrypt_key.mjs",
  "Start-Windows.exe",
  "Start-Linux.sh",
  "Start-macOS.command",
  "launcher-linux",
  "launcher-macos",
  "codemirror.bundle.js",
]);

const ALLOWED_ROOT_MARKDOWN = new Set(["README.md", "THIRD-PARTY-NOTICE.md"]);

const FORBIDDEN_PATTERNS = Object.freeze([
  /^license\.bin(?:\s|$)/i,
  /(?:^|\/)license\.bin(?:\s|$)/i,
  /(?:^|\/)AGENT_[^/]+\.md$/i,
  /(?:^|\/)report-[^/]+\.md$/i,
  /(?:^|\/)__pycache__(?:\/|$)/,
  /\.(?:pyc|pyo|d\.ts|js\.map|orig)$/i,
  /\.bak(?:-\d{8,12})?$/i,
  /\/tests\//,
]);

// Mandatory runtime & compliance files that must exist in every built package.
const REQUIRED_COMMON_ENTRIES = Object.freeze([
  "LICENSE",
  "THIRD-PARTY-NOTICE.md",
  "README.md",
  "MANIFEST.json",
  "mcp/cli.mjs",
  "mcp/server.mjs",
  "mcp/ebctf-core-adapter.mjs",
  "src/plugin/mcpBridge.js",
  "src/core/version.js",
  "src/core/registerAll.js",
  "src/core/registry.js",
  "src/i18n/index.js",
  "addons/official.json",
  "addons/dcode-extras-2026-10/index.js",
  "src/core/lib/noble/LICENSE.txt",
  "src/vendor/LICENSE-openpgpjs.txt",
  "src/vendor/LICENSE-GPL-3.0.txt",
  "src/vendor/LICENSE-js-yaml.txt",
  "public/wasm/steghide/COPYING.txt",
  "public/wasm/vendor/asm/COPYING.txt",
  "public/wasm/License.txt",
  "public/wasm/unRarLicense.txt",
  "public/wasm/bkcrack.license.txt",
  "public/wasm/outguess/NOTICE.txt",
  "public/wasm/zxing/LICENSE",
  "public/licenses/miracl-curve-parameters.txt",
]);

// ==================== Helpers ====================

const toPosix = (p) => p.split(sep).join("/");

function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function findRepoRoot(explicitRoot) {
  if (explicitRoot) {
    const r = resolve(explicitRoot);
    if (!existsSync(join(r, "mcp/cli.mjs")) || !existsSync(join(r, "src/core/version.js"))) {
      throw new Error(`Invalid repository root (missing mcp/cli.mjs or src/core/version.js): ${r}`);
    }
    return r;
  }
  let cur = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(cur, "mcp/cli.mjs")) && existsSync(join(cur, "src/core/version.js"))) {
      return cur;
    }
    const parent = dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  throw new Error("Could not auto-detect repository root; pass --root <path>.");
}

function readAppVersion(root) {
  const src = readFileSync(join(root, "src/core/version.js"), "utf8");
  const m = src.match(/APP_VERSION\s*=\s*"([^"]+)"/);
  if (!m) throw new Error("Unable to parse APP_VERSION from src/core/version.js");
  return m[1];
}

function walkDirFiles(root, relDir, excludeFn) {
  const out = [];
  const start = join(root, relDir);
  if (!existsSync(start)) throw new Error(`Required directory missing: ${relDir}`);
  function walk(dir) {
    const dirents = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    );
    for (const d of dirents) {
      const full = join(dir, d.name);
      const rel = toPosix(relative(root, full));
      if (excludeFn(rel)) continue;
      if (d.isDirectory()) walk(full);
      else if (d.isFile()) out.push(rel);
    }
  }
  walk(start);
  return out;
}

function checkForbiddenPath(rel) {
  for (const prefix of FORBIDDEN_PREFIXES) {
    const bare = prefix.slice(0, -1);
    if (rel === bare || rel.startsWith(prefix)) {
      return `forbidden prefix "${prefix}"`;
    }
  }
  const base = rel.split("/").pop();
  if (!rel.includes("/") && /\.md$/i.test(base) && !ALLOWED_ROOT_MARKDOWN.has(base)) {
    return `unlisted root markdown "${base}"`;
  }
  if (FORBIDDEN_EXACT_NAMES.has(base)) {
    return `forbidden filename "${base}"`;
  }
  for (const re of FORBIDDEN_PATTERNS) {
    if (re.test(rel)) return `forbidden pattern ${re}`;
  }
  return null;
}

function assertCleanEntries(entries, target) {
  const seen = new Set();
  for (const item of entries) {
    if (seen.has(item.relPath)) {
      throw new Error(`[${target}] Duplicate archive entry: ${item.relPath}`);
    }
    seen.add(item.relPath);
    const reason = checkForbiddenPath(item.relPath);
    if (reason) {
      throw new Error(`[${target}] Forbidden entry detected (${reason}): ${item.relPath}`);
    }
    if (target === "win32" && item.relPath === "bin/ebcrypto.sh") {
      throw new Error(`[${target}] Unexpected POSIX wrapper in win32 package`);
    }
    if (target !== "win32" && item.relPath === "bin/ebcrypto.cmd") {
      throw new Error(`[${target}] Unexpected Windows wrapper in ${target} package`);
    }
  }
  const wrapper = target === "win32" ? "bin/ebcrypto.cmd" : "bin/ebcrypto.sh";
  for (const req of [...REQUIRED_COMMON_ENTRIES, wrapper]) {
    if (!seen.has(req)) {
      throw new Error(`[${target}] Missing required package entry: ${req}`);
    }
  }
}

function validateWrapperContent(target, relPath, buf) {
  if (relPath === "bin/ebcrypto.cmd") {
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] > 0x7f) {
        throw new Error(`[${target}] bin/ebcrypto.cmd contains non-ASCII byte 0x${buf[i].toString(16)} at offset ${i}`);
      }
    }
    const text = buf.toString("ascii");
    if (!text.includes("Node.js")) {
      throw new Error(`[${target}] bin/ebcrypto.cmd must explicitly state Node.js requirement`);
    }
    if (/runtime-free|without\s+Node/i.test(text)) {
      throw new Error(`[${target}] bin/ebcrypto.cmd must not claim runtime-free execution`);
    }
  } else if (relPath === "bin/ebcrypto.sh") {
    if (buf.includes(0x0d)) {
      throw new Error(`[${target}] bin/ebcrypto.sh contains CR (CRLF); POSIX wrapper must be LF-only`);
    }
    const text = buf.toString("utf8");
    if (!text.startsWith("#!/bin/sh\n")) {
      throw new Error(`[${target}] bin/ebcrypto.sh must start with #!/bin/sh`);
    }
    const codeLines = text.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
    if (/\breadlink\s+-f\b/.test(codeLines)) {
      throw new Error(`[${target}] bin/ebcrypto.sh must not use GNU-only 'readlink -f'`);
    }
    if (!text.includes("Node.js")) {
      throw new Error(`[${target}] bin/ebcrypto.sh must explicitly state Node.js requirement`);
    }
  }
}

function generateCliReadme(version, target) {
  const pkgName = `ebcrypto-cli-${version}-${target}-${PACKAGE_SUFFIX}`;
  const isWin = target === "win32";
  const wrapper = isWin ? "bin\\ebcrypto.cmd" : "bin/ebcrypto.sh";
  const platformLabel = target === "win32" ? "Windows" : target === "linux" ? "Linux" : "macOS";

  const installNote = isWin
    ? [
        "1. Extract the `.zip` archive to a local directory (spaces and Unicode paths are supported).",
        "2. Ensure Node.js >= 22 is available on `PATH`, or set `EBCTF_NODE` to the full path of `node.exe`.",
        "3. Run `bin\\ebcrypto.cmd version --json` or add the `bin` folder to `PATH`.",
        "4. Note on `cmd.exe` quoting: arguments containing `%VAR%` or embedded quotes are transformed by `cmd.exe` before reaching the script; use `--stdin` or `--file` for arbitrary binary/special-character payloads.",
      ].join("\n")
    : [
        "1. Extract the `.tar.gz` archive (`tar -xzf " + pkgName + ".tar.gz`).",
        "2. Ensure Node.js >= 22 is available on `PATH`, or set `EBCTF_NODE` to the full path of the `node` binary.",
        "3. Run `./bin/ebcrypto.sh version --json`, or create a symlink in a `PATH` directory (e.g. `ln -s /path/to/" + pkgName + "/bin/ebcrypto.sh /usr/local/bin/ebcrypto`).",
        "4. `bin/ebcrypto.sh` uses POSIX `/bin/sh` with LF line endings and resolves symlinks without GNU-only `readlink -f`.",
      ].join("\n");

  return [
    `# EBCrypto CLI v${version} (${platformLabel} · Script Distribution)`,
    "",
    `Package: \`${pkgName}\``,
    `Tier: **Script distribution (requires Node.js >= ${MIN_NODE_MAJOR})** — this package is **not** a standalone runtime-free binary.`,
    "",
    "## Runtime Requirements",
    "",
    `- **Required**: Node.js >= ${MIN_NODE_MAJOR}.0.0 (security-patched release ${RECOMMENDED_NODE} recommended).`,
    "- **Offline & Local**: Zero external npm dependencies, zero telemetry, zero outbound network calls.",
    "- **Optional Node override**: Set `EBCTF_NODE` to specify an explicit `node` executable path.",
    "",
    "## Installation",
    "",
    installNote,
    "",
    "## Commands",
    "",
    "```text",
    `${wrapper} version [--json]          # Also supports -v / --version`,
    `${wrapper} list [--cat <cat>] [--keyword <kw>] [--offset N] [--limit N] [--compact] [--unsafe]`,
    `${wrapper} schema --op <opId>`,
    `${wrapper} detect --input <text> | --file <path>`,
    `${wrapper} magic --input <text> | --file <path> [--crib <text>] [--depth 3] [--intensive]`,
    `${wrapper} run --op <opId> [--input <text> | --file <path> | --stdin]`,
    "        [--direction encode|decode|run] [--param key=value ...] [--out <dir>] [--base64] [--allow-over-limit]",
    `${wrapper} read --file <path> [--max-bytes N] [--encoding auto|utf8|hex|base64]`,
    "```",
    "",
    "### Global Flags & Contracts",
    "",
    "- `--json`: Emit raw machine-readable JSON on `stdout` (zero log/warning pollution on `stdout`).",
    "- `--with-addons`: Opt-in to bundled official algorithm addons (+493 ops on top of the main catalog; disabled by default).",
    "- `--unsafe`: Enable JS-evaluating decoders (`jsfuck`, `jjencode`) for the current invocation only (disabled by default).",
    "- `--out <dir>`: Save binary outputs (>128 KB requires `--out`) and large text outputs losslessly to `<dir>`.",
    "- `--timeout <ms>`: Per-call timeout in milliseconds (default `30000`; `0` disables timeout).",
    "- **Exit codes**: `0` = success, `1` = tool/runtime error (`isError`), `2` = CLI usage or Node version/missing-runtime error.",
    "",
    "## Licensing & Third-Party Notices",
    "",
    "- EBCrypto CLI and core algorithm source code are licensed under **Apache License 2.0** (see `LICENSE`).",
    "- Third-party components (including LGPL-3.0-or-later OpenPGP.js and optional GPL/LGPL/MIT/BSD/ISC WASM & JS modules) and their corresponding source-code notices are listed in `THIRD-PARTY-NOTICE.md`, with upstream license texts bundled alongside each component.",
    "- This CLI package omits the GPL-2.0-only desktop GUI launchers and non-commercial UI font packs.",
    "",
  ].join("\n");
}

function collectPackageEntries(root, version, target) {
  const rawEntries = [];
  const addFile = (srcRel, destRel = srcRel, mode = 0o644) => {
    const full = join(root, srcRel);
    if (!existsSync(full)) {
      throw new Error(`[${target}] Whitelisted source file missing: ${srcRel}`);
    }
    const data = readFileSync(full);
    validateWrapperContent(target, destRel, data);
    rawEntries.push({ relPath: destRel, mode, data, sourceRel: srcRel });
  };

  // Root license & notices
  addFile("LICENSE", "LICENSE", 0o644);
  addFile("public/THIRD-PARTY-NOTICE.md", "THIRD-PARTY-NOTICE.md", 0o644);

  // Target-specific CLI wrapper
  if (target === "win32") {
    addFile("bin/ebcrypto.cmd", "bin/ebcrypto.cmd", 0o644);
  } else {
    addFile("bin/ebcrypto.sh", "bin/ebcrypto.sh", 0o755);
  }

  // Whitelisted explicit runtime files
  for (const rel of [...MCP_RUNTIME_FILES, ...PLUGIN_RUNTIME_FILES, ...I18N_RUNTIME_FILES, ...PUBLIC_RUNTIME_FILES]) {
    addFile(rel, rel, 0o644);
  }

  // Whitelisted runtime directories
  for (const spec of WHITELIST_DIRS) {
    const files = walkDirFiles(root, spec.dir, spec.exclude);
    for (const rel of files) {
      addFile(rel, rel, 0o644);
    }
  }

  // Generated clean-room CLI README
  const readmeBuf = Buffer.from(generateCliReadme(version, target), "utf8");
  rawEntries.push({ relPath: "README.md", mode: 0o644, data: readmeBuf, sourceRel: null });

  // Sort deterministically before building MANIFEST.json
  rawEntries.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));

  const pkgName = `ebcrypto-cli-${version}-${target}-${PACKAGE_SUFFIX}`;
  const manifestObj = {
    name: pkgName,
    version,
    target,
    tier: PACKAGE_TIER,
    standaloneRuntimeFree: false,
    runtimeRequirement: `Node.js >= ${MIN_NODE_MAJOR} (recommended ${RECOMMENDED_NODE})`,
    entrypoint: target === "win32" ? "bin/ebcrypto.cmd" : "bin/ebcrypto.sh",
    primaryLicense: "Apache-2.0",
    thirdPartyNotice: "THIRD-PARTY-NOTICE.md",
    fileCount: rawEntries.length + 1,
    files: rawEntries.map((e) => ({
      path: e.relPath,
      bytes: e.data.length,
      mode: e.mode.toString(8).padStart(4, "0"),
      sha256: sha256Hex(e.data),
    })),
  };
  const manifestBuf = Buffer.from(JSON.stringify(manifestObj, null, 2) + "\n", "utf8");
  rawEntries.push({ relPath: "MANIFEST.json", mode: 0o644, data: manifestBuf, sourceRel: null });
  rawEntries.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));

  assertCleanEntries(rawEntries, target);
  return { pkgName, entries: rawEntries };
}

// ==================== Deterministic ZIP Writer & Reader ====================

function buildDeterministicZip(prefixDir, entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const fullName = `${prefixDir}/${entry.relPath}`;
    const nameBuf = Buffer.from(fullName, "utf8");
    const raw = entry.data;
    const checksum = crc32(raw) >>> 0;
    const compressed = raw.length > 0 ? deflateRawSync(raw, { level: 6 }) : Buffer.alloc(0);
    const useDeflate = raw.length > 0 && compressed.length < raw.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? compressed : raw;

    // Local File Header (30 bytes)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed: 2.0
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(FIXED_DOS_TIME, 10);
    lfh.writeUInt16LE(FIXED_DOS_DATE, 12);
    lfh.writeUInt32LE(checksum, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, payload);

    // Central Directory Header (46 bytes)
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE((3 << 8) | 20, 4); // Unix + PKZIP 2.0
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(FIXED_DOS_TIME, 12);
    cdh.writeUInt16LE(FIXED_DOS_DATE, 14);
    cdh.writeUInt32LE(checksum, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(((0o100000 | entry.mode) << 16) >>> 0, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += 30 + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function readZipEntries(zipBuf) {
  let eocdPos = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) throw new Error("Invalid ZIP: EOCD record not found");
  const totalEntries = zipBuf.readUInt16LE(eocdPos + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdPos + 16);
  const out = [];
  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error(`Invalid ZIP central directory signature at offset ${pos}`);
    }
    const method = zipBuf.readUInt16LE(pos + 10);
    const expectedCrc = zipBuf.readUInt32LE(pos + 16);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const uncompSize = zipBuf.readUInt32LE(pos + 24);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const extAttrs = zipBuf.readUInt32LE(pos + 38);
    const lfhOffset = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    if (zipBuf.readUInt32LE(lfhOffset) !== 0x04034b50) {
      throw new Error(`Invalid ZIP local header at offset ${lfhOffset}`);
    }
    const lNameLen = zipBuf.readUInt16LE(lfhOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(lfhOffset + 28);
    const dataStart = lfhOffset + 30 + lNameLen + lExtraLen;
    const compData = zipBuf.subarray(dataStart, dataStart + compSize);
    const data = method === 0 ? Buffer.from(compData) : method === 8 ? inflateRawSync(compData) : null;
    if (!data) throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
    if (data.length !== uncompSize) {
      throw new Error(`ZIP uncompressed size mismatch for ${name}`);
    }
    if ((crc32(data) >>> 0) !== expectedCrc) {
      throw new Error(`ZIP CRC-32 mismatch for ${name}`);
    }
    out.push({ name, mode: (extAttrs >>> 16) & 0o777, data });
  }
  return out;
}

// ==================== Deterministic TAR.GZ Writer & Reader ====================

function encodeOctal(value, width) {
  const s = value.toString(8).padStart(width - 1, "0");
  return Buffer.from(s + "\0", "ascii");
}

function buildTarHeader({ name, prefix = "", mode, size, typeflag = "0" }) {
  const hdr = Buffer.alloc(512, 0);
  Buffer.from(name, "utf8").copy(hdr, 0, 0, 100);
  encodeOctal(mode, 8).copy(hdr, 100);
  encodeOctal(0, 8).copy(hdr, 108); // uid
  encodeOctal(0, 8).copy(hdr, 116); // gid
  encodeOctal(size, 12).copy(hdr, 124);
  encodeOctal(FIXED_UNIX_MTIME, 12).copy(hdr, 136);
  hdr.fill(0x20, 148, 156); // checksum placeholder
  hdr.write(typeflag, 156, 1, "ascii");
  hdr.write("ustar\0", 257, 6, "ascii");
  hdr.write("00", 263, 2, "ascii");
  hdr.write("root", 265, 4, "ascii");
  hdr.write("root", 297, 4, "ascii");
  encodeOctal(0, 8).copy(hdr, 329);
  encodeOctal(0, 8).copy(hdr, 337);
  if (prefix) Buffer.from(prefix, "utf8").copy(hdr, 345, 0, 155);

  let sum = 0;
  for (let i = 0; i < 512; i++) sum += hdr[i];
  const chk = sum.toString(8).padStart(6, "0");
  hdr.write(chk, 148, 6, "ascii");
  hdr[154] = 0;
  hdr[155] = 0x20;
  return hdr;
}

function splitUstarPath(fullPath) {
  const bytes = Buffer.from(fullPath, "utf8");
  const isAscii = bytes.length === fullPath.length;
  if (isAscii && bytes.length <= 100) {
    return { name: fullPath, prefix: "", needPax: false };
  }
  if (isAscii && bytes.length <= 255) {
    let idx = fullPath.lastIndexOf("/");
    while (idx > 0) {
      const prefix = fullPath.slice(0, idx);
      const name = fullPath.slice(idx + 1);
      if (prefix.length <= 155 && name.length <= 100 && name.length > 0) {
        return { name, prefix, needPax: false };
      }
      idx = fullPath.lastIndexOf("/", idx - 1);
    }
  }
  return { name: fullPath.slice(-99), prefix: "", needPax: true };
}

function buildPaxRecord(key, value) {
  const body = ` ${key}=${value}\n`;
  let len = Buffer.byteLength(body, "utf8") + 1;
  while (true) {
    const candidate = `${len}${body}`;
    const actual = Buffer.byteLength(candidate, "utf8");
    if (actual === len) return Buffer.from(candidate, "utf8");
    len = actual;
  }
}

function padTarBlock(buf) {
  const rem = buf.length % 512;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(512 - rem, 0)]);
}

function buildDeterministicTarGz(prefixDir, entries) {
  const chunks = [];
  for (const entry of entries) {
    const fullName = `${prefixDir}/${entry.relPath}`;
    const { name, prefix, needPax } = splitUstarPath(fullName);
    if (needPax) {
      const paxData = buildPaxRecord("path", fullName);
      chunks.push(
        buildTarHeader({
          name: `PaxHeaders/${name.slice(0, 80)}`,
          mode: 0o644,
          size: paxData.length,
          typeflag: "x",
        }),
        padTarBlock(paxData)
      );
    }
    chunks.push(
      buildTarHeader({
        name,
        prefix,
        mode: entry.mode,
        size: entry.data.length,
        typeflag: "0",
      }),
      padTarBlock(entry.data)
    );
  }
  chunks.push(Buffer.alloc(1024, 0)); // EOF two zero blocks
  const tarBuf = Buffer.concat(chunks);
  const gzBuf = gzipSync(tarBuf, { level: 6 });
  // Normalize gzip header MTIME (bytes 4..7) and OS byte (byte 9 = Unix) for cross-OS determinism.
  gzBuf[4] = 0;
  gzBuf[5] = 0;
  gzBuf[6] = 0;
  gzBuf[7] = 0;
  gzBuf[9] = 3;
  return gzBuf;
}

function readTarGzEntries(gzBuf) {
  const tarBuf = gunzipSync(gzBuf);
  const out = [];
  let pos = 0;
  let paxPath = null;
  while (pos + 512 <= tarBuf.length) {
    const hdr = tarBuf.subarray(pos, pos + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (hdr[i] !== 0) { allZero = false; break; }
    }
    if (allZero) break;

    const rawName = hdr.subarray(0, 100).toString("utf8").replace(/\0.*$/, "");
    const rawPrefix = hdr.subarray(345, 500).toString("utf8").replace(/\0.*$/, "");
    const modeStr = hdr.subarray(100, 108).toString("ascii").replace(/\0.*$/, "").trim();
    const sizeStr = hdr.subarray(124, 136).toString("ascii").replace(/\0.*$/, "").trim();
    const typeflag = String.fromCharCode(hdr[156]);
    const mode = parseInt(modeStr || "0", 8);
    const size = parseInt(sizeStr || "0", 8);
    pos += 512;

    const data = Buffer.from(tarBuf.subarray(pos, pos + size));
    pos += Math.ceil(size / 512) * 512;

    if (typeflag === "x") {
      const txt = data.toString("utf8");
      const m = txt.match(/^\d+\s+path=(.*)\n/m);
      paxPath = m ? m[1] : null;
      continue;
    }
    const name = paxPath || (rawPrefix ? `${rawPrefix}/${rawName}` : rawName);
    paxPath = null;
    if (typeflag === "0" || typeflag === "\0") {
      out.push({ name, mode, data });
    }
  }
  return out;
}

// ==================== Commands ====================

function cmdList(root, target) {
  const version = readAppVersion(root);
  const { pkgName, entries } = collectPackageEntries(root, version, target);
  const payload = {
    package: pkgName,
    version,
    target,
    tier: PACKAGE_TIER,
    count: entries.length,
    totalBytes: entries.reduce((s, e) => s + e.data.length, 0),
    files: entries.map((e) => ({
      path: e.relPath,
      bytes: e.data.length,
      mode: e.mode.toString(8).padStart(4, "0"),
    })),
  };
  process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  return 0;
}

function cmdBuild(root, outDir, targets) {
  const version = readAppVersion(root);
  const absOut = resolve(outDir);
  mkdirSync(absOut, { recursive: true });

  const built = [];
  for (const target of targets) {
    const { pkgName, entries } = collectPackageEntries(root, version, target);
    const isWin = target === "win32";
    const ext = isWin ? ".zip" : ".tar.gz";
    const fileName = `${pkgName}${ext}`;
    const archiveBuf = isWin
      ? buildDeterministicZip(pkgName, entries)
      : buildDeterministicTarGz(pkgName, entries);
    const outPath = join(absOut, fileName);
    writeFileSync(outPath, archiveBuf);

    const rawBytes = entries.reduce((s, e) => s + e.data.length, 0);
    built.push({
      target,
      packageName: pkgName,
      fileName,
      format: isWin ? "zip" : "tar.gz",
      tier: PACKAGE_TIER,
      standaloneRuntimeFree: false,
      runtimeRequirement: `Node.js >= ${MIN_NODE_MAJOR}`,
      entrypoint: isWin ? "bin/ebcrypto.cmd" : "bin/ebcrypto.sh",
      entrypointMode: isWin ? "0644" : "0755",
      fileCount: entries.length,
      rawBytes,
      archiveBytes: archiveBuf.length,
      sha256: sha256Hex(archiveBuf),
    });
  }

  const shaLines = built
    .slice()
    .sort((a, b) => (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0))
    .map((b) => `${b.sha256}  ${b.fileName}`);
  writeFileSync(join(absOut, "SHA256SUMS.txt"), shaLines.join("\n") + "\n", "utf8");

  const manifest = {
    schemaVersion: 1,
    version,
    tier: PACKAGE_TIER,
    standaloneRuntimeFree: false,
    runtimeRequirement: `Node.js >= ${MIN_NODE_MAJOR} (recommended ${RECOMMENDED_NODE})`,
    primaryLicense: "Apache-2.0",
    thirdPartyNotice: "THIRD-PARTY-NOTICE.md",
    packages: built,
  };
  writeFileSync(join(absOut, "build-manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

  process.stdout.write(JSON.stringify(manifest, null, 2) + "\n");
  return 0;
}

function cmdVerify(root, outDir, targets) {
  const version = readAppVersion(root);
  const absOut = resolve(outDir);
  const sumsFile = join(absOut, "SHA256SUMS.txt");
  const manifestFile = join(absOut, "build-manifest.json");
  if (!existsSync(sumsFile) || !existsSync(manifestFile)) {
    process.stderr.write(`Missing SHA256SUMS.txt or build-manifest.json in ${absOut}\n`);
    return 1;
  }

  const recordedSums = new Map();
  for (const line of readFileSync(sumsFile, "utf8").trim().split(/\r?\n/)) {
    const m = line.match(/^([0-9a-f]{64})\s\s(.+)$/);
    if (!m) {
      process.stderr.write(`Malformed SHA256SUMS line: ${line}\n`);
      return 1;
    }
    recordedSums.set(m[2], m[1]);
  }
  const buildManifest = JSON.parse(readFileSync(manifestFile, "utf8"));
  const results = [];
  let failed = false;

  for (const target of targets) {
    const { pkgName, entries: expected } = collectPackageEntries(root, version, target);
    const isWin = target === "win32";
    const fileName = `${pkgName}${isWin ? ".zip" : ".tar.gz"}`;
    const filePath = join(absOut, fileName);
    const errors = [];

    if (!existsSync(filePath)) {
      errors.push(`Archive missing: ${fileName}`);
    } else {
      const archiveBuf = readFileSync(filePath);
      const actualSha = sha256Hex(archiveBuf);
      if (recordedSums.get(fileName) !== actualSha) {
        errors.push(`SHA256SUMS mismatch for ${fileName}`);
      }
      const mRec = (buildManifest.packages || []).find((p) => p.fileName === fileName);
      if (!mRec || mRec.sha256 !== actualSha) {
        errors.push(`build-manifest.json SHA256 mismatch for ${fileName}`);
      }

      const archived = isWin ? readZipEntries(archiveBuf) : readTarGzEntries(archiveBuf);
      const prefix = `${pkgName}/`;
      const actualMap = new Map();
      for (const item of archived) {
        if (!item.name.startsWith(prefix)) {
          errors.push(`Entry outside root prefix ${prefix}: ${item.name}`);
          continue;
        }
        const rel = item.name.slice(prefix.length);
        const forbid = checkForbiddenPath(rel);
        if (forbid) errors.push(`Forbidden entry in archive (${forbid}): ${rel}`);
        actualMap.set(rel, item);
      }

      const expectedMap = new Map(expected.map((e) => [e.relPath, e]));
      for (const [rel, exp] of expectedMap) {
        const act = actualMap.get(rel);
        if (!act) {
          errors.push(`Missing whitelisted entry: ${rel}`);
          continue;
        }
        if (sha256Hex(act.data) !== sha256Hex(exp.data)) {
          errors.push(`Content hash mismatch for entry: ${rel}`);
        }
        if (!isWin && rel === "bin/ebcrypto.sh" && (act.mode & 0o777) !== 0o755) {
          errors.push(`bin/ebcrypto.sh mode is ${(act.mode & 0o777).toString(8)}, expected 755`);
        }
        try {
          validateWrapperContent(target, rel, act.data);
        } catch (e) {
          errors.push(String(e.message));
        }
      }
      for (const rel of actualMap.keys()) {
        if (!expectedMap.has(rel)) {
          errors.push(`Extra non-whitelisted entry: ${rel}`);
        }
      }

      // Cross-check internal MANIFEST.json hashes
      const mfEntry = actualMap.get("MANIFEST.json");
      if (!mfEntry) {
        errors.push("Missing internal MANIFEST.json");
      } else {
        const mf = JSON.parse(mfEntry.data.toString("utf8"));
        if (mf.version !== version || mf.target !== target || mf.standaloneRuntimeFree !== false) {
          errors.push("Internal MANIFEST.json metadata mismatch");
        }
        for (const rec of mf.files || []) {
          const act = actualMap.get(rec.path);
          if (!act || sha256Hex(act.data) !== rec.sha256) {
            errors.push(`Internal MANIFEST.json hash mismatch: ${rec.path}`);
          }
        }
      }

      results.push({
        target,
        fileName,
        sha256: actualSha,
        archiveBytes: archiveBuf.length,
        entryCount: archived.length,
        status: errors.length === 0 ? "PASS" : "FAIL",
        errors,
      });
    }
    if (errors.length > 0) failed = true;
  }

  process.stdout.write(JSON.stringify({ verdict: failed ? "FAIL" : "PASS", version, results }, null, 2) + "\n");
  return failed ? 1 : 0;
}

function cmdAssessSea(root, { probeSea = false, probeRuntime = false, probeDir = null } = {}) {
  const version = readAppVersion(root);
  const regSrc = readFileSync(join(root, "src/core/registerAll.js"), "utf8");
  const staticCoreImports = regSrc.split(/\r?\n/).filter((l) => l.startsWith("import ")).length;

  let lazyModuleCount = 0;
  const lazyPath = join(root, "src/core/lazyTables.generated.js");
  if (existsSync(lazyPath)) {
    const lazySrc = readFileSync(lazyPath, "utf8");
    const refs = lazySrc.match(/["']\.\/[^"']+\.js["']/g) || [];
    lazyModuleCount = new Set(refs).size;
  }

  const countDynamicImports = (relDir, excludeFn) => {
    let count = 0;
    let files = 0;
    for (const rel of walkDirFiles(root, relDir, excludeFn)) {
      if (!/\.[cm]?js$/.test(rel)) continue;
      const src = readFileSync(join(root, rel), "utf8");
      const m = src.match(/\bimport\s*\(/g);
      if (m) {
        count += m.length;
        files++;
      }
    }
    return { dynamicImports: count, files };
  };

  const coreDyn = countDynamicImports("src/core", isExcludedCorePath);
  const addonDyn = countDynamicImports("addons", isExcludedAddonPath);
  const mcpDyn = {
    dynamicImports: MCP_RUNTIME_FILES.reduce((sum, rel) => {
      const m = readFileSync(join(root, rel), "utf8").match(/\bimport\s*\(/g);
      return sum + (m ? m.length : 0);
    }, 0),
    files: MCP_RUNTIME_FILES.length,
  };

  const serverSrc = readFileSync(join(root, "mcp/server.mjs"), "utf8");
  const usesEvalWorkerDynamicImport =
    serverSrc.includes("eval: true") && serverSrc.includes("import(workerData.adapterUrl)");
  const adapterSrc = readFileSync(join(root, "mcp/ebctf-core-adapter.mjs"), "utf8");
  const usesExternalAddonDynamicImport =
    adapterSrc.includes("official.json") && adapterSrc.includes("import(pathToFileURL(target).href)");

  const nodeHelp = spawnSync(process.execPath, ["--help"], { encoding: "utf8" });
  const helpText = `${nodeHelp.stdout || ""}\n${nodeHelp.stderr || ""}`;
  const hasSeaConfigFlag = helpText.includes("--experimental-sea-config");
  const hasBuildSeaFlag = helpText.includes("--build-sea");

  const probes = {};
  if (probeSea) {
    if (!probeDir) throw new Error("--probe-sea requires --probe-dir <dir>");
    const absProbe = resolve(probeDir);
    mkdirSync(absProbe, { recursive: true });

    const blobCfg = join(absProbe, "sea-blob-probe.json");
    const blobOut = join(absProbe, "cli-probe.blob");
    writeFileSync(
      blobCfg,
      JSON.stringify(
        {
          main: join(root, "mcp/cli.mjs"),
          mainFormat: "module",
          output: blobOut,
          disableExperimentalSEAWarning: true,
        },
        null,
        2
      )
    );
    const pBlob = spawnSync(process.execPath, ["--experimental-sea-config", blobCfg], {
      encoding: "utf8",
      windowsHide: true,
    });
    probes.experimentalSeaConfigBlob = {
      exitCode: pBlob.status,
      blobGenerated: existsSync(blobOut),
      blobBytes: existsSync(blobOut) ? statSync(blobOut).size : 0,
      note: "Embeds only mcp/cli.mjs script bytes; does not bundle imported ESM/addon modules.",
    };

    if (probeRuntime && hasBuildSeaFlag) {
      for (const fmt of ["commonjs", "module"]) {
        const exeOut = join(absProbe, `sea-probe-${fmt}${process.platform === "win32" ? ".exe" : ""}`);
        const cfgPath = join(absProbe, `build-sea-${fmt}.json`);
        writeFileSync(
          cfgPath,
          JSON.stringify(
            {
              main: join(root, "mcp/cli.mjs"),
              mainFormat: fmt,
              output: exeOut,
              disableExperimentalSEAWarning: true,
            },
            null,
            2
          )
        );
        const bRes = spawnSync(process.execPath, ["--build-sea", cfgPath], {
          encoding: "utf8",
          windowsHide: true,
        });
        let runResult = null;
        if (bRes.status === 0 && existsSync(exeOut)) {
          const r = spawnSync(exeOut, ["version"], { encoding: "utf8", windowsHide: true });
          runResult = {
            exitCode: r.status,
            stdout: (r.stdout || "").trim().slice(0, 200),
            stderrFirstLines: (r.stderr || "").trim().split(/\r?\n/).slice(0, 12).join("\n"),
          };
        }
        probes[`buildSea_${fmt}`] = {
          buildExitCode: bRes.status,
          exeBytes: existsSync(exeOut) ? statSync(exeOut).size : 0,
          runResult,
        };
      }
    }
  }

  const assessment = {
    version,
    host: {
      node: process.versions.node,
      platform: process.platform,
      arch: process.arch,
      hasExperimentalSeaConfigFlag: hasSeaConfigFlag,
      hasBuildSeaFlag,
    },
    architectureFacts: {
      coreStaticImports: staticCoreImports,
      lazyTableAlgorithmModules: lazyModuleCount,
      coreDynamicImports: coreDyn,
      addonDynamicImports: addonDyn,
      mcpDynamicImports: mcpDyn,
      usesEvalWorkerDynamicImport,
      usesExternalAddonDynamicImport,
      diskRelativeRuntimeAssets: [
        "public/data/cn/*.tsv",
        "public/models/bytestat.{dat,meta.json}",
        "public/wasm/**",
        "addons/dcode-extras-2026-10/data/lexicon-*.txt",
      ],
    },
    verdict: {
      tierA_script_node22: "build_feasible",
      tierB_single_file_sea: "blocked_esm_dynamic_import",
      tierB_portable_node_bundle: "build_feasible",
      summary:
        "Node.js SEA embedder rejects non-builtin dynamic import() (ERR_UNKNOWN_BUILTIN_MODULE) and cannot bundle relative ESM trees, eval Worker dynamic imports, external addons, or disk-relative WASM/data assets into a single executable. Ship Tier A (Node >= 22 script packages) or optionally assemble a multi-file portable Node bundle on target-OS CI.",
    },
    ...(probeSea ? { probes } : {}),
  };

  process.stdout.write(JSON.stringify(assessment, null, 2) + "\n");
  return 0;
}

// ==================== CLI Entrypoint ====================

function usage() {
  process.stderr.write(
    [
      "Usage:",
      "  node build_cli_packages.mjs build [--root <dir>] [--out-dir <dir>] [--targets win32,linux,darwin]",
      "  node build_cli_packages.mjs verify [--root <dir>] [--out-dir <dir>] [--targets win32,linux,darwin]",
      "  node build_cli_packages.mjs list [--root <dir>] [--target win32|linux|darwin]",
      "  node build_cli_packages.mjs assess-sea [--root <dir>] [--probe-sea --probe-dir <dir>] [--probe-runtime] [--json]",
    ].join("\n") + "\n"
  );
}

function parseCliArgs(argv) {
  const cmd = argv[0];
  const opts = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json" || a === "--probe-sea" || a === "--probe-runtime") {
      opts[a.slice(2)] = true;
    } else if (a.startsWith("--")) {
      const val = argv[++i];
      if (val == null) throw new Error(`Missing value for ${a}`);
      opts[a.slice(2)] = val;
    } else {
      throw new Error(`Unexpected positional argument: ${a}`);
    }
  }
  return { cmd, opts };
}

function parseTargets(raw) {
  if (!raw) return [...SUPPORTED_TARGETS];
  const list = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length) throw new Error("--targets must not be empty");
  for (const t of list) {
    if (!SUPPORTED_TARGETS.includes(t)) {
      throw new Error(`Unsupported target "${t}"; supported: ${SUPPORTED_TARGETS.join(", ")}`);
    }
  }
  return [...new Set(list)];
}

try {
  const argv = process.argv.slice(2);
  if (!argv.length || argv[0] === "-h" || argv[0] === "--help") {
    usage();
    process.exit(argv.length ? 0 : 2);
  }
  const { cmd, opts } = parseCliArgs(argv);
  const root = findRepoRoot(opts.root);

  let code = 2;
  if (cmd === "list") {
    const target = opts.target || "win32";
    if (!SUPPORTED_TARGETS.includes(target)) {
      throw new Error(`Unsupported target "${target}"`);
    }
    code = cmdList(root, target);
  } else if (cmd === "build") {
    const outDir = opts["out-dir"] || join(root, "dist/cli-packages");
    const targets = parseTargets(opts.targets);
    code = cmdBuild(root, outDir, targets);
  } else if (cmd === "verify") {
    const outDir = opts["out-dir"] || join(root, "dist/cli-packages");
    const targets = parseTargets(opts.targets);
    code = cmdVerify(root, outDir, targets);
  } else if (cmd === "assess-sea") {
    code = cmdAssessSea(root, {
      probeSea: !!opts["probe-sea"],
      probeRuntime: !!opts["probe-runtime"],
      probeDir: opts["probe-dir"] || null,
    });
  } else {
    throw new Error(`Unknown subcommand: ${cmd}`);
  }
  process.exit(code);
} catch (err) {
  process.stderr.write(`build_cli_packages: ${err && err.message ? err.message : err}\n`);
  process.exit(2);
}
