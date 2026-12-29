import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, writeFile, mkdir, rm, copyFile, cp } from "node:fs/promises";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const PORT = 5174;
const URL = "http://127.0.0.1:" + PORT + "/";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(URL); if (r.ok) return; } catch {}
    await wait(150);
  }
  throw new Error("prod server 启动超时");
}

const initSdk = () => {
  const listeners = new Set();
  const theme = () => ({
    mode: "dark", background: "#141110", text: "#f2e6e2", accent: "#8f3d33",
    border: "#59443f", locale: "zh-CN", reducedMotion: false,
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  window.miniApp = {
    ready: Promise.resolve(),
    permissions: { has: () => true, list: () => ["theme.read", "storage.read", "storage.write", "clipboard.read", "clipboard.write"] },
    lifecycle: { ready: async () => {} },
    theme: { get: async () => theme(), onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } },
    localStorage: {
      getItem: async (k) => window.localStorage.getItem(k),
      setItem: async (k, v) => window.localStorage.setItem(k, String(v)),
      removeItem: async (k) => window.localStorage.removeItem(k),
      clear: async () => window.localStorage.clear(),
    },
    clipboard: {
      readText: async () => window.__clipboard || "",
      writeText: async (t) => { window.__clipboard = String(t); },
    },
    assets: {
      readBytes: async (p) => new Uint8Array(await (await fetch(p)).arrayBuffer()),
    },
  };
};

async function main() {
  const web = path.join(ROOT, "dist", "web");
  const testDir = path.join(ROOT, "dist", "prod-test");
  await rm(testDir, { recursive: true, force: true });
  await mkdir(testDir, { recursive: true });
  await copyFile(path.join(web, "app.js"), path.join(testDir, "app.js"));
  await copyFile(path.join(web, "app.css"), path.join(testDir, "app.css"));
  await cp(path.join(web, "icons"), path.join(testDir, "icons"), { recursive: true });
  const frag = await readFile(path.join(web, "index.html"), "utf8");
  await writeFile(path.join(testDir, "index.html"), `<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><link rel="stylesheet" href="app.css" /></head><body>
${frag}
<script src="app.js"></script>
</body></html>
`);

  const server = spawn(process.execPath, [path.join(HERE, "dev-server.mjs")], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), MAPP_DIST: testDir },
    stdio: "ignore",
  });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(initSdk);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(URL, { waitUntil: "networkidle" });
    try {
      await page.waitForSelector(".hero-title", { timeout: 15000 });
      await page.waitForFunction(() => {
        const img = document.querySelector("#brandMark img");
        return !!(img && img.complete && img.naturalWidth > 0);
      }, null, { timeout: 8000 });
    } catch (e) {
      console.error("pageErrors:", errors);
      console.error("view:", await page.locator("#view").innerHTML().catch(() => "(none)"));
      throw e;
    }
    await page.fill(".home-input", "ZmxhZ3twcm9kX3Nka30=");
    await page.click(".studio .btn.primary");
    await page.waitForSelector(".result-card", { timeout: 20000 });
    const text = await page.textContent(".result-card .result-text");
    if (!text.includes("flag{prod_sdk}")) throw new Error("生产包一键解码失败：" + text.slice(0, 80));

    await page.click('.tabbar button[data-route="ops"]');
    await page.waitForSelector(".search-input");
    await page.fill(".search-input", "md5");
    await page.waitForSelector(".op-card");
    await page.click(".op-card");
    await page.waitForSelector(".op-page");
    await page.fill(".io-input", "abc");
    await page.click(".op-io .btn.primary");
    await page.waitForFunction(() => document.querySelector(".io-output")?.textContent?.length === 32, null, { timeout: 20000 });
    await page.click(".io-actions .btn.ghost.small");
    const clip = await page.evaluate(() => window.__clipboard || "");
    if (clip.length !== 32) throw new Error("SDK 剪贴板复制失败：" + clip.slice(0, 40));

    if (errors.length) throw new Error("运行错误：" + errors.slice(0, 3).join(" | "));
    console.log("PASS 生产包（真实 SDK 路径）· home/op/md5/clipboard");
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
