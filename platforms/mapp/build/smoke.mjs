import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const PORT = 5173;
const URL = "http://127.0.0.1:" + PORT + "/";

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch {}
    await wait(150);
  }
  throw new Error("dev server 启动超时");
}

async function launch() {
  const errors = [];
  for (const channel of ["msedge", "chrome"]) {
    try {
      const browser = await chromium.launch({ channel, headless: true });
      return { browser, channel };
    } catch (e) {
      errors.push(channel + ": " + e.message.split("\n")[0]);
    }
  }
  throw new Error("无法启动浏览器：\n" + errors.join("\n"));
}

const results = [];
function ok(name, detail = "") { results.push({ name, ok: true, detail }); }
function fail(name, detail) { results.push({ name, ok: false, detail }); }

async function main() {
  const server = spawn(process.execPath, [path.join(HERE, "dev-server.mjs")], { cwd: ROOT, stdio: "ignore" });
  try {
    await waitForServer();
    const { browser, channel } = await launch();
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const pageErrors = [];
    const consoleErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

    await page.goto(URL, { waitUntil: "networkidle" });
    await page.waitForSelector(".hero-title", { timeout: 15000 });
    ok("home renders", await page.textContent(".hero-title"));

    const iconOk = await page.waitForFunction(() => {
      const img = document.querySelector("#brandMark img");
      return !!(img && img.complete && img.naturalWidth > 0);
    }, null, { timeout: 5000 }).then(() => true).catch(() => false);
    if (iconOk) ok("brand icon"); else fail("brand icon", "图标未加载");

    await page.fill(".home-input", "ZmxhZ3toZWxsb19saW51eGRvfQ==");
    await page.click(".studio .btn.primary");
    await page.waitForSelector(".result-card", { timeout: 20000 });
    const resultText = await page.textContent(".result-card .result-text");
    if (resultText.includes("flag{hello_linuxdo}")) ok("one-key decode", resultText.slice(0, 40));
    else fail("one-key decode", resultText.slice(0, 80));

    await page.click('.tabbar button[data-route="ops"]');
    await page.waitForSelector(".search-input");
    await page.fill(".search-input", "base64");
    await page.waitForSelector(".op-card");
    await page.click(".op-card");
    await page.waitForSelector(".op-page");
    await page.fill(".io-input", "aGVsbG8=");
    await page.click(".op-io .btn.primary");
    await page.waitForFunction(() => document.querySelector(".io-output")?.textContent?.includes("hello"), null, { timeout: 20000 });
    ok("op workbench", (await page.textContent(".io-output")).slice(0, 30));

    await page.click('.tabbar button[data-route="recipe"]');
    await page.waitForSelector(".recipe-card");
    await page.fill(".recipe-input-card .io-input", "aGVsbG8=");
    await page.click(".recipe-card .btn.primary");
    await page.waitForFunction(() => document.querySelector(".recipe-output-card .io-output")?.textContent?.length > 0, null, { timeout: 20000 });
    ok("recipe run", (await page.textContent(".recipe-output-card .io-output")).slice(0, 30));

    await page.click('.tabbar button[data-route="mine"]');
    await page.waitForSelector(".about-card");
    const about = await page.textContent(".about-card");
    if (about.includes("L0.1.15")) ok("mine version");
    else fail("mine version", about.slice(0, 80));

    if (pageErrors.length) fail("pageerror", pageErrors.join(" | "));
    else ok("pageerror 0");
    if (consoleErrors.length) fail("console error", consoleErrors.slice(0, 3).join(" | "));
    else ok("console error 0");

    await browser.close();
    ok("browser", channel);
  } finally {
    server.kill();
  }

  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log((r.ok ? "PASS " : "FAIL ") + r.name + (r.detail ? " :: " + r.detail : ""));
  console.log("\n" + (results.length - failed.length) + " PASS / " + failed.length + " FAIL");
  if (failed.length) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
