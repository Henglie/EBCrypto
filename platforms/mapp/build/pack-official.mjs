import { spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir, rm, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const WEB = path.join(ROOT, "dist", "web");
const OUT = path.join(ROOT, "dist", "official");
const PKG = path.join(ROOT, "dist", "package");
const GUIDE = process.env.MAPP_GUIDE;

if (!GUIDE) {
  console.error("请设置 MAPP_GUIDE 指向 linux-do/mapp-developer-guide 本地目录");
  process.exit(2);
}

const pack = path.join(GUIDE, "sdk", "pack.mjs");
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const r = spawnSync("npx", ["-y", "bun", pack, path.join(WEB, "manifest.json"), WEB, OUT], {
  stdio: "inherit",
  shell: true,
  cwd: ROOT,
});
if (r.status !== 0) process.exit(r.status || 1);

await mkdir(PKG, { recursive: true });
const custom = path.join(PKG, "app.zip");
try { await copyFile(custom, path.join(PKG, "app-custom.zip")); } catch {}
await copyFile(path.join(OUT, "app.zip"), custom);
try { await copyFile(path.join(OUT, "package.json"), path.join(PKG, "package.json")); } catch {}
const meta = JSON.parse(await readFile(path.join(OUT, "package.json"), "utf8").catch(() => "{}"));
await writeFile(path.join(PKG, "official.json"), JSON.stringify(meta, null, 2) + "\n");
console.log("official app.zip → " + custom);
