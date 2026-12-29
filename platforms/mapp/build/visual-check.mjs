import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const OUT = path.resolve(ROOT, "..", "资料", "工程留存", "L0.1.15", "mapp-shots");
const PORT = 5175;
const URL = "http://127.0.0.1:" + PORT + "/";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(URL); if (r.ok) return; } catch {}
    await wait(150);
  }
  throw new Error("server timeout");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = spawn(process.execPath, [path.join(HERE, "dev-server.mjs")], {
    cwd: ROOT, env: { ...process.env, PORT: String(PORT), MAPP_DIST: path.join(ROOT, "dist", "dev") }, stdio: "ignore",
  });
  let browser;
  const metrics = [];
  try {
    await waitForServer();
    browser = await chromium.launch({ channel: "msedge", headless: true });
    for (const [name, width, height] of [["mobile", 390, 844], ["desktop", 1440, 900]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(URL, { waitUntil: "networkidle" });
      await page.waitForSelector(".hero-title");
      await page.screenshot({ path: path.join(OUT, name + "-home.png"), fullPage: false });
      metrics.push({ view: name + "-home", overflow: await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) });

      await page.click('.tabbar button[data-route="ops"]');
      await page.waitForSelector(".cat-grid");
      await page.screenshot({ path: path.join(OUT, name + "-ops.png") });

      await page.fill(".search-input", "base64");
      await page.waitForSelector(".op-card");
      await page.click(".op-card");
      await page.waitForSelector(".op-page");
      await page.screenshot({ path: path.join(OUT, name + "-op.png") });
      metrics.push({ view: name + "-op", overflow: await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) });

      await page.click('.tabbar button[data-route="recipe"]');
      await page.waitForSelector(".recipe-card");
      await page.screenshot({ path: path.join(OUT, name + "-recipe.png") });

      await page.click('.tabbar button[data-route="mine"]');
      await page.waitForSelector(".about-card");
      await page.screenshot({ path: path.join(OUT, name + "-mine.png") });
      await page.close();
    }
    console.log(JSON.stringify({ out: OUT, metrics }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
