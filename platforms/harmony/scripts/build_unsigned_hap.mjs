#!/usr/bin/env node
/*
 * build_unsigned_hap.mjs — Offline unsigned HAP build driver for HarmonyOS Stage-model module.
 *
 * DevEco Studio hvigor enforces ASCII-only project paths (error 00306003). When the
 * repository resides under a path containing non-ASCII characters, this helper stages
 * the verified harmony/ tree into an ASCII-only build directory before invoking hvigorw.
 *
 * Produces an UNSIGNED debug HAP only (enableSignTask=false). Signing and real-device
 * installation require valid HarmonyOS signing profiles and certificates configured
 * outside source control.
 */

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const HARMONY_ROOT = resolve(HERE, "..");

const ASCII_PATH_RE = /^[A-Za-z0-9_.\-() @:\\/]+$/;

function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function main() {
  const argv = process.argv.slice(2);
  let devecoHome = process.env.DEVECO_STUDIO_HOME || "C:\\Program Files\\Huawei\\DevEco Studio";
  let stageDir = join(tmpdir(), "ebctf-codebox-harmony-build");

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--deveco" && argv[i + 1]) devecoHome = argv[++i];
    else if (argv[i] === "--stage-dir" && argv[i + 1]) stageDir = resolve(argv[++i]);
  }

  const hvigorBat = join(devecoHome, "tools", "hvigor", "bin", "hvigorw.bat");
  const devecoNodeDir = join(devecoHome, "tools", "node");
  const devecoOhpmDir = join(devecoHome, "tools", "ohpm", "bin");
  const devecoHvigorDir = join(devecoHome, "tools", "hvigor", "bin");
  const devecoSdkDir = join(devecoHome, "sdk");

  if (!existsSync(hvigorBat)) {
    console.log(JSON.stringify({
      ok: false,
      status: "BLOCKED",
      reason: `hvigorw.bat not found under ${devecoHome}`,
    }, null, 2));
    process.exit(1);
  }

  // Verify single-source shared core provenance first.
  const verifyRun = spawnSync(process.execPath, [join(HERE, "sync_shared_core.mjs"), "--verify"], {
    encoding: "utf8",
  });
  if (verifyRun.status !== 0) {
    console.log(JSON.stringify({
      ok: false,
      status: "FAILED",
      reason: "sync_shared_core.mjs --verify failed; run sync_shared_core.mjs first",
      stdout: verifyRun.stdout,
      stderr: verifyRun.stderr,
    }, null, 2));
    process.exit(1);
  }

  const needsAsciiStage = !ASCII_PATH_RE.test(HARMONY_ROOT);
  const buildRoot = needsAsciiStage ? stageDir : HARMONY_ROOT;

  if (needsAsciiStage) {
    if (!ASCII_PATH_RE.test(buildRoot)) {
      console.log(JSON.stringify({
        ok: false,
        status: "BLOCKED",
        reason: `Stage directory must be ASCII-only for hvigor: ${buildRoot}`,
      }, null, 2));
      process.exit(1);
    }
    mkdirSync(buildRoot, { recursive: true });
    for (const item of ["AppScope", "entry", "hvigor", "build-profile.json5", "hvigorfile.ts", "oh-package.json5"]) {
      const src = join(HARMONY_ROOT, item);
      if (existsSync(src)) {
        cpSync(src, join(buildRoot, item), { recursive: true, force: true });
      }
    }
  }

  const env = {
    ...process.env,
    DEVECO_SDK_HOME: devecoSdkDir,
    NODE_HOME: devecoNodeDir,
    PATH: `${devecoNodeDir};${devecoOhpmDir};${devecoHvigorDir};${process.env.PATH || ""}`,
  };

  const hvigorArgs = [
    "/c",
    hvigorBat,
    "assembleHap",
    "--mode",
    "module",
    "-p",
    "module=entry@default",
    "-p",
    "product=default",
    "-p",
    "buildMode=debug",
    "--no-daemon",
  ];

  const buildRun = spawnSync("cmd.exe", hvigorArgs, {
    cwd: buildRoot,
    env,
    encoding: "utf8",
  });

  const combinedOutput = `${buildRun.stdout || ""}\n${buildRun.stderr || ""}`;
  const arktsWarnings = combinedOutput
    .split(/\r?\n/)
    .filter((line) => /\bWARN\b/i.test(line) && (/ArkTS|ets\/|\.ets:/i.test(line)))
    .map((line) => line.trim());

  const hapPath = join(buildRoot, "entry", "build", "default", "outputs", "default", "entry-default-unsigned.hap");
  const hapExists = existsSync(hapPath);
  const result = {
    ok: buildRun.status === 0 && hapExists,
    signed: false,
    deviceTested: false,
    usedAsciiStaging: needsAsciiStage,
    buildRoot,
    command: `hvigorw.bat assembleHap --mode module -p module=entry@default -p product=default -p buildMode=debug --no-daemon`,
    exitCode: buildRun.status,
    arktsWarningCount: arktsWarnings.length,
    arktsWarnings,
    artifact: hapExists ? {
      path: hapPath,
      bytes: statSync(hapPath).size,
      sha256: sha256File(hapPath),
    } : null,
    stdoutTail: (buildRun.stdout || "").split(/\r?\n/).slice(-35).join("\n"),
    stderrTail: (buildRun.stderr || "").split(/\r?\n/).slice(-20).join("\n"),
  };

  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}

main();
