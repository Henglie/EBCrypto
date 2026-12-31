import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAPP = path.resolve(HERE, "..");
const REPO = path.resolve(MAPP, "../..");
const CORE = path.join(REPO, "src", "core");
const OUT = path.join(MAPP, "src", "generated");

const ALLOWED_CATS = new Set([
  "base", "text", "classic", "fancy", "esolang", "hash", "radix", "analysis",
  "data", "block", "stream", "modern", "cn", "stegoText", "crypto",
]);

const STUB_DEPS = new Set(["randServer.js", "smSelfTest.js"]);
// smModuleGate.js is a mandatory dependency of registry.js and only performs a
// guarded lazy `import("./smSelfTest.js")` when self-test runs; allow it so
// registry.js does not cascade-reject every pure-JS module down to ops: 0.
const ALLOWED_DYNAMIC_IMPORT_FILES = new Set(["smModuleGate.js"]);

const FORBIDDEN = [
  [/new\s+Worker\b/, "Worker"],
  [/typeof\s+Worker\b/, "Worker"],
  [/SharedArrayBuffer/, "SharedArrayBuffer"],
  [/WebAssembly/, "WebAssembly"],
  [/new\s+Function\b/, "new Function"],
  [/\beval\s*\(/, "eval"],
  [/\bfetch\s*\(/, "fetch"],
  [/\bindexedDB\s*\./, "indexedDB"],
  [/\blocalStorage\s*\./, "localStorage"],
  [/\bnavigator\s*\./, "navigator"],
  [/getContext\s*\(/, "canvas getContext"],
  [/OffscreenCanvas/, "OffscreenCanvas"],
  [/createImageBitmap/, "createImageBitmap"],
  [/createElement\s*\(\s*["']canvas["']/, "canvas element"],
  [/XMLHttpRequest/, "XMLHttpRequest"],
];

function maskSource(src) {
  let out = "";
  let i = 0;
  let mode = null;
  let quote = "";
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (mode === "line") {
      if (c === "\n") { mode = null; out += c; } else out += " ";
      i++;
      continue;
    }
    if (mode === "block") {
      if (c === "*" && n === "/") { mode = null; out += "  "; i += 2; }
      else { out += c === "\n" ? "\n" : " "; i++; }
      continue;
    }
    if (mode === "str") {
      if (c === "\\") { out += "  "; i += 2; continue; }
      if (c === quote) { mode = null; out += " "; i++; continue; }
      out += c === "\n" ? "\n" : " ";
      i++;
      continue;
    }
    if (c === "/" && n === "/") { mode = "line"; out += "  "; i += 2; continue; }
    if (c === "/" && n === "*") { mode = "block"; out += "  "; i += 2; continue; }
    if (c === '"' || c === "'" || c === "`") { mode = "str"; quote = c; out += " "; i++; continue; }
    out += c;
    i++;
  }
  return out;
}

const STATIC_IMPORT_RE = /(?:^|[;\s])(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g;

function staticImports(src) {
  const out = [];
  let m;
  while ((m = STATIC_IMPORT_RE.exec(src))) out.push(m[1]);
  return out;
}

function resolveSpec(fromFile, spec) {
  if (!spec.startsWith(".")) return null;
  let p = path.resolve(path.dirname(fromFile), spec);
  if (!existsSync(p) && existsSync(p + ".js")) p += ".js";
  if (!existsSync(p)) return null;
  if (STUB_DEPS.has(path.basename(p))) return null;
  return p;
}

function rel(p) {
  return path.relative(CORE, p).split(path.sep).join("/");
}

async function main() {
  const registerAll = await readFile(path.join(CORE, "registerAll.js"), "utf8");
  const entries = staticImports(registerAll).map((s) => resolveSpec(path.join(CORE, "registerAll.js"), s)).filter(Boolean);

  const sources = new Map();
  const bad = new Map();
  const queue = [];
  for (const file of entries) queue.push(file);
  while (queue.length) {
    const file = queue.pop();
    if (sources.has(file)) continue;
    let src;
    try { src = await readFile(file, "utf8"); } catch { bad.set(file, "unreadable"); continue; }
    sources.set(file, src);
    const masked = maskSource(src);
    let reason = null;
    if (/\bimport\s*\(/.test(masked) && !ALLOWED_DYNAMIC_IMPORT_FILES.has(path.basename(file))) {
      reason = "dynamic import";
    }
    if (!reason) {
      for (const [re, label] of FORBIDDEN) {
        if (re.test(masked)) { reason = label; break; }
      }
    }
    if (reason) bad.set(file, reason);
    for (const spec of staticImports(src)) {
      const dep = resolveSpec(file, spec);
      if (dep) queue.push(dep);
      else if (!spec.startsWith(".")) { reason = "bare import " + spec; bad.set(file, reason); }
    }
  }

  const memo = new Map();
  const root = path.join(CORE, "registerAll.js");
  function isGood(file, stack = new Set()) {
    if (memo.has(file)) return memo.get(file);
    if (stack.has(file)) return true;
    stack.add(file);
    let good = !bad.has(file);
    if (good) {
      for (const spec of staticImports(sources.get(file) || "")) {
        const dep = resolveSpec(file, spec);
        if (dep && !isGood(dep, stack)) { good = false; break; }
      }
    }
    stack.delete(file);
    memo.set(file, good);
    return good;
  }

  const selectedEntries = entries.filter((f) => isGood(f));
  const registry = await import(pathToFileURL(path.join(CORE, "registry.js")).href);
  for (const file of selectedEntries) {
    try {
      await import(pathToFileURL(file).href);
    } catch (e) {
      bad.set(file, "import failed: " + (e && e.message ? e.message : String(e)));
    }
  }

  const byFile = new Map();
  for (const op of registry.OPS) {
    if (!op.sourceFile) continue;
    let file;
    try { file = fileURLToPath(op.sourceFile); } catch { continue; }
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file).push(op);
  }

  const selectedFiles = new Set(
    [...sources.keys()].filter((f) => isGood(f) && !String(bad.get(f) || "").startsWith("import failed"))
  );
  for (const f of selectedEntries) if (!bad.has(f)) selectedFiles.add(f);
  const ops = [];
  const fileStats = [];
  for (const [file, list] of byFile) {
    if (!selectedFiles.has(file)) continue;
    const kept = list.filter((op) => ALLOWED_CATS.has(op.cat) && !op.requiresBridge);
    if (!kept.length) continue;
    fileStats.push({ file: rel(file), ops: kept.length, bytes: (sources.get(file) || "").length });
    for (const op of kept) ops.push({ op, file });
  }
  ops.sort((a, b) => a.file.localeCompare(b.file) || String(a.op.id).localeCompare(String(b.op.id)));

  let edu = {};
  try {
    const eduMod = await import(pathToFileURL(path.join(CORE, "eduContent.js")).href);
    edu = eduMod.default || {};
  } catch (e) {
    console.warn("edu load failed:", e && e.message);
  }

  const pickParam = (p) => ({
    key: p.key,
    label: p.label ?? p.key,
    type: p.type || "text",
    default: p.default,
    ...(p.options ? { options: p.options } : {}),
    ...(p.placeholder ? { placeholder: p.placeholder } : {}),
    ...(p.sensitive ? { sensitive: true } : {}),
    ...(p.min !== undefined ? { min: p.min } : {}),
    ...(p.max !== undefined ? { max: p.max } : {}),
    ...(p.step !== undefined ? { step: p.step } : {}),
  });

  const catalog = ops.map(({ op }) => {
    const e = edu[op.id] || null;
    const entry = {
      id: op.id,
      cat: op.cat,
      name: op.name || op.id,
      desc: op.desc || "",
      dir: op.encode || op.decode ? "both" : "run",
      ...(op.encode ? { canEncode: true } : {}),
      ...(op.decode ? { canDecode: true } : {}),
      ...(op.run ? { canRun: true } : {}),
      params: Array.isArray(op.params) ? op.params.map(pickParam) : [],
      ...(op.fields ? { fields: op.fields.map(pickParam) } : {}),
      ...(op.fieldsJoin ? { fieldsJoin: op.fieldsJoin } : {}),
      ...(op.io ? { io: op.io } : {}),
      ...(op.acceptsBytes ? { acceptsBytes: true } : {}),
      ...(op.textTransit ? { textTransit: true } : {}),
      ...(op.family ? { family: op.family } : {}),
      ...(op.familyLabel ? { familyLabel: op.familyLabel } : {}),
      ...(e && Array.isArray(e.aka) && e.aka.length ? { aliases: e.aka } : {}),
      ...(e ? {
        edu: {
          ...(e.what ? { what: e.what } : {}),
          ...(e.principle ? { principle: e.principle } : {}),
          ...(e.usage ? { usage: e.usage } : {}),
          ...(Array.isArray(e.examples) && e.examples.length ? { examples: e.examples.slice(0, 3) } : {}),
          ...(Array.isArray(e.tips) && e.tips.length ? { tips: e.tips.slice(0, 4) } : {}),
        },
      } : {}),
    };
    return entry;
  });

  const catCounts = {};
  for (const op of catalog) catCounts[op.cat] = (catCounts[op.cat] || 0) + 1;

  const catNames = {
    base: "Base", text: "文本/传输", classic: "古典密码", fancy: "花式/CTF",
    esolang: "深奥语言", hash: "哈希/校验", radix: "进制/字符集", analysis: "分析/爆破",
    data: "数据/序列化", block: "现代密码·分组", stream: "现代密码·流",
    modern: "现代密码·其他", cn: "中文/本土", stegoText: "文本隐写", crypto: "密码攻击",
  };
  const cats = Object.keys(catCounts).map((id) => ({ id, name: catNames[id] || id, count: catCounts[id] }));

  await mkdir(OUT, { recursive: true });
  const imports = selectedEntries
    .filter((f) => !bad.has(f))
    .map((f) => {
      const spec = path.relative(OUT, f).split(path.sep).join("/");
      return `import ${JSON.stringify(spec.startsWith(".") ? spec : "./" + spec)};`;
    })
    .join("\n");
  await writeFile(path.join(OUT, "registerSelected.js"),
    `/* generated by build/select.mjs - do not edit */\n${imports}\n`);

  await writeFile(path.join(OUT, "catalog.js"),
    `/* generated by build/select.mjs - do not edit */\nexport const CATS = ${JSON.stringify(cats)};\nexport const CATALOG = ${JSON.stringify(catalog)};\n`);

  const totalBytes = catalog.reduce((n, op) => n + JSON.stringify(op).length, 0);
  await writeFile(path.join(MAPP, "build", "selection-report.json"), JSON.stringify({
    selectedEntries: selectedEntries.map(rel),
    badModules: [...bad.entries()].map(([f, r]) => ({ file: rel(f), reason: r })),
    ops: catalog.length,
  }, null, 2));
  console.log(JSON.stringify({
    entries: entries.length,
    selectedEntries: selectedEntries.length,
    ops: catalog.length,
    cats: catCounts,
    catalogBytes: totalBytes,
    badModules: [...bad.entries()].map(([f, r]) => ({ file: rel(f), reason: r })).slice(0, 40),
    topFiles: fileStats.sort((a, b) => b.bytes - a.bytes).slice(0, 15),
  }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
