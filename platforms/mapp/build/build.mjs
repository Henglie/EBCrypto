import { readFile, writeFile, mkdir, rm, copyFile, cp } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { createZip } from "./zip.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const DEV = process.argv.includes("--dev");
const DIST = path.join(ROOT, "dist", DEV ? "dev" : "web");
const PKG = path.join(ROOT, "dist", "package");

const APP_VERSION = process.env.MINI_APP_VERSION || "0.1.15";
const APP_ID = process.env.MINI_APP_ID || "00000000-0000-7000-8000-000000000000";
const UUID7 = /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

if (!SEMVER.test(APP_VERSION)) throw new Error("MINI_APP_VERSION 必须是 x.y.z：" + APP_VERSION);
if (!UUID7.test(APP_ID)) throw new Error("MINI_APP_ID 必须是 UUIDv7：" + APP_ID);

const shim = path.join(ROOT, "src", "shims", "randServer.js");
const smSelfTestShim = path.join(ROOT, "src", "shims", "smSelfTest.js");

const shimPlugin = {
  name: "mapp-shims",
  setup(build) {
    build.onResolve({ filter: /randServer\.js$/ }, () => ({ path: shim }));
    build.onResolve({ filter: /smSelfTest\.js$/ }, () => ({ path: smSelfTestShim }));
  },
};

async function buildJs() {
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, "src", "app.js")],
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    minify: true,
    sourcemap: false,
    legalComments: "none",
    charset: "utf8",
    write: false,
    define: {
      __MAPP_DEV__: DEV ? "true" : "false",
      "import.meta.url": '"mapp://source"',
    },
    plugins: [shimPlugin],
    logLevel: "silent",
  });
  return result.outputFiles[0].text;
}

async function buildCss() {
  const src = await readFile(path.join(ROOT, "src", "styles", "app.css"), "utf8");
  const result = await esbuild.transform(src, { loader: "css", minify: true, legalComments: "none" });
  return result.code;
}

function checkBundle(js, css) {
  const problems = [];
  if (js.includes("</script")) problems.push("app.js 含 </script");
  if (css.includes("</style")) problems.push("app.css 含 </style");
  if (Buffer.byteLength(js) > 8 * 1024 * 1024) problems.push("app.js 超过 8 MiB");
  for (const [re, label] of [
    [/new Worker\b/, "new Worker"],
    [/SharedArrayBuffer/, "SharedArrayBuffer"],
  ]) {
    const m = re.exec(js);
    if (m) problems.push("bundle 含禁用模式：" + label + " @" + m.index);
  }
  return problems;
}

function manifestText() {
  return JSON.stringify({
    format: 1,
    id: APP_ID,
    version: APP_VERSION,
    entry: "index.html",
    script: "app.js",
    style: "app.css",
    name: "恒烈 CTF 编码工具箱 · L 站版",
    permissions: ["theme.read", "storage.read", "storage.write", "clipboard.read", "clipboard.write"],
    assets: ["icons/app-icon-192.png"],
  }, null, 2) + "\n";
}

function devHtml() {
  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>恒烈 CTF 编码工具箱 · L0.1.15 本地预览</title>
<link rel="stylesheet" href="app.css" />
</head>
<body>
<div id="mapp" data-theme="dark">
  <header class="appbar">
    <div class="brand">
      <span class="brand-mark" id="brandMark" aria-hidden="true">恒</span>
      <div class="brand-text">
        <span class="brand-title">恒烈 CTF 编码工具箱</span>
        <span class="brand-sub">Linux.do 微应用 · 本地预览</span>
      </div>
    </div>
    <span class="ver-pill">L0.1.15</span>
  </header>
  <main id="view" class="view" tabindex="-1"></main>
  <nav class="tabbar" aria-label="主导航">
    <button type="button" data-route="home"><span>解码</span></button>
    <button type="button" data-route="ops"><span>算法</span></button>
    <button type="button" data-route="recipe"><span>配方</span></button>
    <button type="button" data-route="mine"><span>我的</span></button>
  </nav>
  <div id="overlay-root"></div>
  <div id="toast-root" role="status" aria-live="polite" aria-atomic="true"></div>
</div>
<script src="app.js"></script>
</body>
</html>
`;
}

async function main() {
  const js = await buildJs();
  const css = await buildCss();
  const problems = checkBundle(js, css);
  if (problems.length) throw new Error(problems.join("\n"));

  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  await writeFile(path.join(DIST, "app.js"), js);
  await writeFile(path.join(DIST, "app.css"), css);
  await cp(path.join(ROOT, "public", "icons"), path.join(DIST, "icons"), { recursive: true });

  if (DEV) {
    await writeFile(path.join(DIST, "index.html"), devHtml());
    console.log(JSON.stringify({ mode: "dev", dir: DIST, js: Buffer.byteLength(js), css: Buffer.byteLength(css) }, null, 2));
    return;
  }

  const fragment = await readFile(path.join(ROOT, "public", "index.html"), "utf8");
  const strings = await readFile(path.join(ROOT, "public", "strings.json"), "utf8");
  const manifest = manifestText();
  await writeFile(path.join(DIST, "index.html"), fragment);
  await writeFile(path.join(DIST, "strings.json"), strings);
  await writeFile(path.join(DIST, "manifest.json"), manifest);

  const files = ["manifest.json", "index.html", "app.js", "app.css", "strings.json", "icons/app-icon-192.png"];
  const sizes = {};
  let total = 0;
  for (const f of files) {
    const b = await readFile(path.join(DIST, f));
    sizes[f] = b.length;
    total += b.length;
  }
  if (total > 32 * 1024 * 1024) throw new Error("解压总量超过 32 MiB");
  if (sizes["app.js"] > 8 * 1024 * 1024) throw new Error("app.js 超过 8 MiB");

  await rm(PKG, { recursive: true, force: true });
  await mkdir(PKG, { recursive: true });
  const zip = createZip(DIST, path.join(PKG, "app.zip"));
  const meta = {
    manifest: JSON.parse(manifest),
    zip_sha256: zip.sha256,
    zip_size: zip.size,
    built_at: new Date().toISOString(),
  };
  await writeFile(path.join(PKG, "package.json"), JSON.stringify(meta, null, 2) + "\n");
  await copyFile(path.join(DIST, "manifest.json"), path.join(PKG, "manifest.json"));

  console.log(JSON.stringify({
    mode: "prod",
    version: APP_VERSION,
    appId: APP_ID,
    placeholderId: APP_ID === "00000000-0000-7000-8000-000000000000",
    dir: DIST,
    package: path.join(PKG, "app.zip"),
    entries: zip.entries,
    zipBytes: zip.size,
    zipSha256: zip.sha256.toUpperCase(),
    uncompressedBytes: total,
    sizes,
  }, null, 2));
}

main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
