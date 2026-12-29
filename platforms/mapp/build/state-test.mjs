import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const PORT = 5176;
const URL = "http://127.0.0.1:" + PORT + "/";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(URL); if (r.ok) return; } catch {}
    await wait(150);
  }
  throw new Error("server timeout");
}

const results = [];
const pass = (n, d = "") => results.push({ ok: true, n, d });
const fail = (n, d) => results.push({ ok: false, n, d });

async function main() {
  const server = spawn(process.execPath, [path.join(HERE, "dev-server.mjs")], {
    cwd: ROOT, env: { ...process.env, PORT: String(PORT), MAPP_DIST: path.join(ROOT, "dist", "dev") }, stdio: "ignore",
  });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto(URL + "#/op/base64", { waitUntil: "networkidle" });
    await page.waitForSelector(".op-page");
    await page.click(".op-head-line .fav-btn");
    if (await page.locator(".op-head-line .fav-btn.on").count()) pass("favorite toggle");
    else fail("favorite toggle", "star not on");

    await page.fill(".io-input", "aGVsbG8=");
    await wait(650);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector(".op-page");
    const restored = await page.inputValue(".io-input");
    if (restored === "aGVsbG8=") pass("draft restore", restored);
    else fail("draft restore", restored);
    if (await page.locator(".op-head-line .fav-btn.on").count()) pass("favorite persists");
    else fail("favorite persists", "star lost after reload");

    await page.goto(URL + "#/op/caesar", { waitUntil: "networkidle" });
    await page.waitForSelector(".op-page");
    const shift = page.locator(".field", { hasText: "位移量" }).locator("input");
    await shift.fill("7");
    await shift.dispatchEvent("change");
    await page.fill(".io-input", "khoor");
    await wait(750);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector(".op-page");
    const shift2 = await page.locator(".field", { hasText: "位移量" }).locator("input").inputValue();
    if (shift2 === "7") pass("param persists", shift2);
    else fail("param persists", shift2);
    const draft2 = await page.inputValue(".io-input");
    if (draft2 === "khoor") pass("op draft persists", draft2);
    else fail("op draft persists", draft2);

    await page.click('.tabbar button[data-route="mine"]');
    await page.waitForSelector(".about-card");
    const mine = await page.textContent("#view");
    if (mine.includes("Base64")) pass("favorite listed in mine");
    else fail("favorite listed in mine", mine.slice(0, 80));

    if (errors.length) fail("pageerror", errors.join(" | "));
    else pass("pageerror 0");

    const light = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    await light.goto(URL, { waitUntil: "networkidle" });
    await light.waitForSelector(".hero-title");
    const mode = await light.evaluate(() => document.documentElement.dataset.theme);
    if (mode === "light") pass("light theme");
    else fail("light theme", mode);
    await light.close();
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  const bad = results.filter((r) => !r.ok);
  for (const r of results) console.log((r.ok ? "PASS " : "FAIL ") + r.n + (r.d ? " :: " + r.d : ""));
  console.log("\n" + (results.length - bad.length) + " PASS / " + bad.length + " FAIL");
  if (bad.length) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
