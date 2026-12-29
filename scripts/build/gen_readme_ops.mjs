import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const src = join(root, "src");
const core = join(src, "core");
const main = join(src, "main.js");
const readmePath = join(root, "README.md");
const { OPS, CATEGORIES } = await import(pathToFileURL(join(core, "registry.js")).href);

function importsOf(code) {
  const specs = new Set();
  for (const re of [/\bfrom\s*["']([^"']+)["']/g, /\bimport\s*["']([^"']+)["']/g]) {
    let match;
    while ((match = re.exec(code))) specs.add(match[1]);
  }
  return [...specs].filter((spec) => spec.startsWith("./") || spec.startsWith("../"));
}

function resolveImport(from, spec) {
  const path = resolve(dirname(from), spec);
  if (existsSync(path) && statSync(path).isFile()) return path.endsWith(".js") ? path : null;
  return !path.endsWith(".js") && existsSync(path + ".js") ? path + ".js" : null;
}

const seen = new Set([main]);
const stack = [main];
const closure = [];
while (stack.length) {
  const file = stack.pop();
  let code;
  try { code = readFileSync(file, "utf8"); } catch { continue; }
  if (file.startsWith(core + sep)) closure.push(file);
  for (const spec of importsOf(code)) {
    const target = resolveImport(file, spec);
    if (target && !seen.has(target)) {
      seen.add(target);
      stack.push(target);
    }
  }
}

for (const file of closure.sort()) await import(pathToFileURL(file).href);
// T622 后 main.js 不再静态 import 全部算法；registerAll 才是全量 barrel。
// 必须再导入它，否则 README 清单会读到 lazyTables 的 stub（只有 id/cat/name，desc 为空）。
await import(pathToFileURL(join(core, "registerAll.js")).href);

const clean = (value) => String(value || "")
  .replaceAll("|", "\\|")
  .replace(/\s+/g, " ")
  .trim();
const categories = CATEGORIES.filter((cat) => cat.id !== "home");
const lines = ["## 编解码全清单", ""];
for (const cat of categories) {
  const names = OPS.filter((op) => op.cat === cat.id).map((op) => clean(op.name || op.id));
  lines.push(`### ${clean(cat.name)}`, "");
  for (let i = 0; i < names.length; i += 40) {
    const chunk = names.slice(i, i + 40);
    lines.push(chunk.join("、") + (i + 40 < names.length ? "、" : "。"));
  }
  lines.push("");
}

let readme = readFileSync(readmePath, "utf8");
const start = readme.indexOf("## 编解码全清单");
const end = readme.indexOf("## 插件与 AI 接入", start);
if (start < 0 || end < 0) throw new Error("README 清单边界不存在");
readme = readme.slice(0, start) + lines.join("\n") + "\n" + readme.slice(end);
writeFileSync(readmePath, readme);
console.log(`README.md: ${OPS.length} ops`);
