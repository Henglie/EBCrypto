#!/usr/bin/env node
/*
 * gen_sm_integrity.mjs — 生成限定商密模块软件完整性 SHA-256 清单。
 *
 * 输出：src/core/smIntegrityManifest.generated.js（确定性、二次幂等、纯 LF）。
 * 覆盖全部受保护商密核心源码（不含清单自身，避免循环哈希）。
 * 修改下列任一文件后必须重跑本脚本并二次确认幂等，随后再跑 tools/gen_sw_assets.mjs。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(dirname(HERE));
const CORE_DIR = join(ROOT, "src", "core");
const OUT_FILE = join(CORE_DIR, "smIntegrityManifest.generated.js");

const PROTECTED_FILES = [
  "smModuleGate.js",
  "smSelfTest.js",
  "hashExt.js",
  "modernExt.js",
  "cmac.js",
  "sm.js",
  "zuc256.js",
  "zucAead.js",
  "zucAeadOps.js",
  "sm2.js",
  "sm2CoopAndZe.js",
  "pairing.js",
  "sm9ops.js",
  "sm9Ext.js",
];

const files = PROTECTED_FILES.map((rel) => {
  const buf = readFileSync(join(CORE_DIR, rel));
  const sha256 = createHash("sha256").update(buf).digest("hex");
  return { path: rel, bytes: buf.length, sha256 };
});

const content = [
  "/*",
  " * smIntegrityManifest.generated.js — 自动生成，勿手改（node tools/gen_sm_integrity.mjs）。",
  " * 用于 GM/T 0028-2024 软件逻辑层受保护商密模块文件 SHA-256 完整性核对。",
  " */",
  "export const SM_INTEGRITY_MANIFEST = Object.freeze({",
  "  version: 1,",
  '  algorithm: "SHA-256",',
  "  files: Object.freeze([",
  ...files.map((f) => `    Object.freeze({ path: ${JSON.stringify(f.path)}, bytes: ${f.bytes}, sha256: ${JSON.stringify(f.sha256)} }),`),
  "  ]),",
  "});",
  "",
].join("\n");

writeFileSync(OUT_FILE, content, "utf8");
const manifestSha = createHash("sha256").update(Buffer.from(content, "utf8")).digest("hex");
console.log(JSON.stringify({
  verdict: "GENERATED",
  out: "src/core/smIntegrityManifest.generated.js",
  protectedFiles: files.length,
  manifestSha256: manifestSha,
}));
