#!/usr/bin/env node
/*
 * mcp/cli.mjs — 文件友好的本地 CLI（与 MCP 同一能力面）。
 *
 * MCP 是字符串协议；图片/pcap/zip/pyc/exe 这类二进制通过 --file / stdin 进入，
 * 产物用 --out 落盘。内部全部复用 callMcpTool，不复制任何算法。
 *
 * 用法：
 *   node mcp/cli.mjs list [--cat base] [--keyword base64] [--unsafe]
 *   node mcp/cli.mjs schema --op base64
 *   node mcp/cli.mjs detect --input SGVsbG8=
 *   node mcp/cli.mjs magic --input SGVsbG8= [--crib flag] [--depth 3]
 *   node mcp/cli.mjs run --op pngSizeRecover --file out.png --out ./out
 *   node mcp/cli.mjs run --op base64 --input SGVsbG8= --direction decode
 *   node mcp/cli.mjs run --op someOp --input ... --allow-over-limit
 *   node mcp/cli.mjs read --file pcap.pcap [--max-bytes 65536] [--encoding auto]
 *
 * 参数：--param key=value（可重复）；--json 输出原始 MCP JSON。
 *      --timeout <ms> 单次调用总超时（默认 30s；0=不限时；也可设 EBCTF_MCP_CALL_TIMEOUT_MS）。
 * 退出码：0 成功；1 工具返回 isError；2 用法错误。
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join } from "node:path";

const BRIDGE_URL = new URL("../src/plugin/mcpBridge.js", import.meta.url);
const VERSION_URL = new URL("../src/core/version.js", import.meta.url);
const REGISTER_ALL_URL = new URL("../src/core/registerAll.js", import.meta.url);
const STUBS_URL = new URL("../src/core/opStubs.js", import.meta.url);
const LAZY_CORE_URL = new URL("../src/core/lazyCore.js", import.meta.url);
const REGISTRY_URL = new URL("../src/core/registry.js", import.meta.url);
const I18N_URL = new URL("../src/i18n/index.js", import.meta.url);
const ROOT_URL = new URL("..", import.meta.url);

// Inline lightweight worker entry: avoids double-loading the full registry in both
// main thread and worker, and uses opStubs + ensureOp for single-op / bounded queries.
const CLI_WORKER_SOURCE = `
const { parentPort, workerData } = require("node:worker_threads");
const { readFile } = require("node:fs/promises");
const { resolve, sep } = require("node:path");
const { fileURLToPath, pathToFileURL } = require("node:url");

const HIDDEN_OP_IDS = new Set(["cryptoTryAll"]);
const UNSAFE_OP_IDS = new Set(["jsfuck", "jjencode"]);
const FULL_REGISTRY_OPS = new Set([
  "flagExtract",
  "sigVerify",
  "generateAllHashes",
  "sm4GcmForgery",
  "sm4CbcBitflip",
  "sm4EcbCodebook",
  "sm4CtrNonceReuse",
  "sm4EcbSwap",
  "stegoFileScan",
  "chinesecode",
]);
const EXTRA_ALIAS_TARGETS = Object.freeze({
  sm2Encrypt: "sm2Cipher",
  sm2Decrypt: "sm2Cipher",
  sm9Encrypt: "sm9Cipher",
  sm9Decrypt: "sm9Cipher",
  paillierEncrypt: "paillierCipher",
  paillierDecrypt: "paillierCipher",
});

let bridgeMod = null;
let lazyCoreMod = null;
let registryMod = null;
let stubsLoaded = false;
let allCoreLoaded = false;
let addonsLoaded = false;

function post(msg) {
  try {
    parentPort.postMessage(msg);
  } catch (e) {
    try {
      parentPort.postMessage({
        type: "error",
        jobId: msg && msg.jobId,
        message: "worker 结果无法序列化：" + (e && e.message ? e.message : String(e)),
        code: "EBCTF_MCP_SERIALIZE",
      });
    } catch { /* ignore */ }
  }
}

async function ensureBridge() {
  if (!bridgeMod) bridgeMod = await import(workerData.bridgeUrl);
  return bridgeMod;
}

async function ensureRegistry() {
  if (!registryMod) registryMod = await import(workerData.registryUrl);
  return registryMod;
}

async function ensureStubsAndLazy() {
  if (!stubsLoaded) {
    await import(workerData.stubsUrl);
    stubsLoaded = true;
  }
  if (!lazyCoreMod) lazyCoreMod = await import(workerData.lazyCoreUrl);
  const reg = await ensureRegistry();
  return { lazy: lazyCoreMod, reg };
}

async function ensureOfficialAddons() {
  if (addonsLoaded || process.env.EBCTF_MCP_OFFICIAL_ADDONS !== "1") return;
  addonsLoaded = true;
  const reg = await ensureRegistry();
  const i18n = await import(workerData.i18nUrl);
  const rootDir = resolve(fileURLToPath(workerData.rootUrl));
  const addonsRoot = resolve(rootDir, "addons");
  const officialFile = resolve(addonsRoot, "official.json");
  const raw = JSON.parse(await readFile(officialFile, "utf8"));
  const entries = Array.isArray(raw && raw.plugins) ? raw.plugins : [];
  for (const item of entries) {
    if (!item || typeof item.id !== "string" || typeof item.url !== "string") continue;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(item.url)) continue;
    const target = resolve(rootDir, item.url);
    if (!target.startsWith(addonsRoot + sep)) continue;
    const mod = await import(pathToFileURL(target).href);
    const setup = typeof mod.default === "function" ? mod.default : (typeof mod.setup === "function" ? mod.setup : null);
    const manifest = mod.manifest;
    if (!setup || !manifest || manifest.id !== item.id) continue;
    const pid = manifest.id;
    const nsCheck = (id) => {
      if (typeof id !== "string" || !id.startsWith(pid + "/")) {
        throw new Error("Official addon " + pid + " invalid namespaced id: " + id);
      }
    };
    const ctx = {
      plugin: Object.freeze({ id: pid, name: manifest.name || pid, version: manifest.version || "0.0.0" }),
      registerOp(op) {
        if (!op || typeof op !== "object") throw new Error("registerOp requires op object");
        nsCheck(op.id);
        op.__plugin = pid;
        reg.register(op);
        return op;
      },
      addCategory(cat) {
        if (!cat || typeof cat.id !== "string") throw new Error("addCategory requires {id,name}");
        nsCheck(cat.id);
        reg.addCategory(cat);
        return cat;
      },
      addMessages(dicts) {
        if (dicts && typeof dicts === "object") i18n.mergeDict(dicts);
      },
      registerDecoder(c) { return c; },
      registerAiProvider(p) { return p; },
      registerCustomImpl(p) { return p; },
      listOps() { return reg.OPS.map((o) => ({ id: o.id, cat: o.cat, name: o.name })); },
      getOp(id) { return reg.getOp(id); },
      getLocale() { return "zh"; },
      onLocaleChange() { return () => {}; },
      storage: { get: () => null, set: () => {}, remove: () => {} },
      toast() {},
      log(...args) {
        if (process.env.EBCTF_DEBUG === "1") {
          process.stderr.write("[addon:" + pid + "] " + args.map(String).join(" ") + "\\n");
        }
      },
    };
    await setup(ctx);
  }
}

async function ensureAllCore() {
  if (!allCoreLoaded) {
    await import(workerData.registerAllUrl);
    allCoreLoaded = true;
    stubsLoaded = true;
  }
  if (process.env.EBCTF_MCP_OFFICIAL_ADDONS === "1") {
    await ensureOfficialAddons();
  }
}

async function prepareForTool(name, args) {
  if (name === "ebctf_read_file") {
    return ensureBridge();
  }
  if (name === "ebctf_op_schema" || name === "ebctf_run_op") {
    const opId = args && typeof args.opId === "string" ? args.opId : "";
    if (FULL_REGISTRY_OPS.has(opId)) {
      await ensureAllCore();
      return ensureBridge();
    }
    const { lazy, reg } = await ensureStubsAndLazy();
    if (opId) {
      const targetId = EXTRA_ALIAS_TARGETS[opId] || reg.canonicalOpId(opId);
      await lazy.ensureOp(targetId);
      if (!reg.getOp(opId) && process.env.EBCTF_MCP_OFFICIAL_ADDONS === "1") {
        await ensureOfficialAddons();
      }
    }
    return ensureBridge();
  }
  if (name === "ebctf_list_ops") {
    const kw = (args && args.keyword ? String(args.keyword) : "").toLowerCase();
    const cat = (args && args.cat ? String(args.cat) : "").trim();
    const offset = args && Number.isSafeInteger(args.offset) && args.offset >= 0 ? args.offset : 0;
    const hasLimit = args && Number.isSafeInteger(args.limit) && args.limit > 0;
    const bounded = Boolean(kw || cat || (hasLimit && args.limit <= 100));
    if (bounded) {
      const { lazy, reg } = await ensureStubsAndLazy();
      if (process.env.EBCTF_MCP_OFFICIAL_ADDONS === "1") {
        await ensureOfficialAddons();
      }
      const allowUnsafe = process.env.EBCTF_MCP_UNSAFE === "1";
      const matched = reg.OPS.filter((o) => {
        if (!o || HIDDEN_OP_IDS.has(o.id)) return false;
        if (!allowUnsafe && UNSAFE_OP_IDS.has(o.id)) return false;
        if (cat && o.cat !== cat) return false;
        if (kw && !o.id.toLowerCase().includes(kw) && !(o.name || "").toLowerCase().includes(kw) && !o.cat.includes(kw)) return false;
        return true;
      });
      const slice = hasLimit ? matched.slice(offset, offset + args.limit) : matched.slice(offset);
      if (slice.length <= 120) {
        await Promise.all(slice.map((o) => lazy.ensureOp(o.id)));
        return ensureBridge();
      }
    }
    await ensureAllCore();
    return ensureBridge();
  }
  await ensureAllCore();
  return ensureBridge();
}

parentPort.on("message", (msg) => {
  if (!msg || msg.type !== "call") return;
  (async () => {
    const bridge = await prepareForTool(msg.name, msg.args);
    return bridge.callMcpTool(msg.name, msg.args, { deadline: false });
  })().then(
    (result) => post({ type: "result", jobId: msg.jobId, result }),
    (e) => post({
      type: "error",
      jobId: msg.jobId,
      message: e && e.message ? e.message : String(e),
      code: e && typeof e.code === "string" ? e.code : undefined,
      meta: e && e.meta !== undefined ? e.meta : undefined,
      cancelled: !!(e && e.cancelled),
    })
  );
});
post({ type: "ready" });
`;

function workerError(message, code = "EBCTF_MCP_WORKER_ERROR") {
  const err = new Error(message);
  err.code = code;
  err.retryable = true;
  return err;
}

function createCliWorkerRunner({ Worker, resolveCallTimeoutMs, makeTimeoutError, makeCancelledError, env = process.env }) {
  let worker = null;
  let ready = false;
  let broken = false;
  let closed = false;
  let current = null;
  let seq = 0;
  const queue = [];
  const terminating = new Set();

  function cleanupJob(job) {
    if (job.timer !== null) {
      clearTimeout(job.timer);
      job.timer = null;
    }
    if (job.signal && job.onAbort) {
      job.signal.removeEventListener("abort", job.onAbort);
      job.onAbort = null;
    }
  }

  function settle(job, fn, value) {
    if (job.settled) return;
    job.settled = true;
    cleanupJob(job);
    fn(value);
  }

  function killWorker() {
    const w = worker;
    worker = null;
    ready = false;
    if (!w) return;
    try { if (w.stdout) { w.stdout.removeAllListeners(); w.stdout.destroy(); } } catch { /* ignore */ }
    try { if (w.stderr) { w.stderr.removeAllListeners(); w.stderr.destroy(); } } catch { /* ignore */ }
    try { w.removeAllListeners(); } catch { /* ignore */ }
    try {
      const stopped = w.terminate();
      terminating.add(stopped);
      stopped.finally(() => terminating.delete(stopped));
    } catch { /* ignore */ }
  }

  function failAll(err) {
    for (const job of queue.splice(0)) settle(job, job.reject, err);
    if (current) {
      const job = current;
      current = null;
      settle(job, job.reject, err);
    }
  }

  function ensureWorker() {
    if (worker) return worker;
    if (broken || closed) return null;
    let w;
    try {
      w = new Worker(CLI_WORKER_SOURCE, {
        eval: true,
        workerData: {
          bridgeUrl: BRIDGE_URL.href,
          registerAllUrl: REGISTER_ALL_URL.href,
          stubsUrl: STUBS_URL.href,
          lazyCoreUrl: LAZY_CORE_URL.href,
          registryUrl: REGISTRY_URL.href,
          i18nUrl: I18N_URL.href,
          rootUrl: ROOT_URL.href,
        },
        env,
        stdout: true,
        stderr: true,
      });
    } catch (e) {
      broken = true;
      process.stderr.write(`[ebctf] MCP worker 启动失败：${e && e.message ? e.message : e}\n`);
      return null;
    }
    worker = w;
    ready = false;
    try { if (w.stdout) w.stdout.resume(); } catch { /* ignore */ }
    if (w.stderr) w.stderr.on("data", (chunk) => {
      try { process.stderr.write(chunk); } catch { /* ignore */ }
    });
    w.on("message", (msg) => onWorkerMessage(w, msg));
    w.on("error", (e) => onWorkerFailure(w, e));
    w.on("exit", (code) => onWorkerExit(w, code));
    return w;
  }

  function dispatch(job) {
    try {
      worker.postMessage({ type: "call", jobId: job.id, name: job.name, args: job.args });
    } catch (e) {
      current = null;
      settle(job, job.reject, workerError(`MCP worker 投递失败：${e && e.message ? e.message : e}`));
      pump();
    }
  }

  function pump() {
    if (closed || broken || current) return;
    while (queue.length && queue[0].settled) queue.shift();
    if (!queue.length) return;
    if (!ensureWorker()) {
      const err = workerError("MCP worker 不可用（无法启动隔离线程）", "EBCTF_MCP_WORKER_UNAVAILABLE");
      broken = true;
      failAll(err);
      return;
    }
    current = queue.shift();
    if (ready) dispatch(current);
  }

  function onWorkerMessage(w, msg) {
    if (w !== worker || !msg || typeof msg !== "object") return;
    if (msg.type === "ready") {
      ready = true;
      if (current) dispatch(current);
      return;
    }
    if (msg.type === "result" || msg.type === "error") {
      const job = current;
      if (!job || job.id !== msg.jobId) return;
      current = null;
      if (msg.type === "result") {
        settle(job, job.resolve, msg.result);
      } else {
        const err = new Error(msg.message || "MCP worker 调用失败");
        if (msg.code) err.code = msg.code;
        if (msg.meta !== undefined) err.meta = msg.meta;
        if (msg.cancelled) err.cancelled = true;
        settle(job, job.reject, err);
      }
      pump();
      return;
    }
    if (msg.type === "fatal") {
      broken = true;
      killWorker();
      failAll(workerError(`MCP worker 初始化失败：${msg.message || "unknown"}`));
    }
  }

  function onWorkerFailure(w, e) {
    if (w !== worker) return;
    const job = current;
    current = null;
    killWorker();
    if (job) settle(job, job.reject, workerError(`MCP worker 异常：${e && e.message ? e.message : e}`));
    pump();
  }

  function onWorkerExit(w, code) {
    if (w !== worker) return;
    const job = current;
    current = null;
    killWorker();
    if (job) settle(job, job.reject, workerError(`MCP worker 提前退出（code=${code}）`));
    pump();
  }

  function onJobTimeout(job, timeoutMs) {
    if (job.settled) return;
    if (current === job) {
      current = null;
      settle(job, job.reject, makeTimeoutError(timeoutMs, job.name));
      killWorker();
      pump();
      return;
    }
    const idx = queue.indexOf(job);
    if (idx >= 0) queue.splice(idx, 1);
    settle(job, job.reject, makeTimeoutError(timeoutMs, job.name));
  }

  function onJobAbort(job) {
    if (job.settled) return;
    if (current === job) {
      current = null;
      settle(job, job.reject, makeCancelledError(job.name));
      killWorker();
      pump();
      return;
    }
    const idx = queue.indexOf(job);
    if (idx >= 0) queue.splice(idx, 1);
    settle(job, job.reject, makeCancelledError(job.name));
  }

  function run(name, args, opts = {}) {
    const timeoutMs = resolveCallTimeoutMs(opts.timeoutMs);
    const signal = opts.signal;
    return new Promise((resolvePromise, rejectPromise) => {
      if (closed) return rejectPromise(makeCancelledError(name, "MCP server 已关闭"));
      if (signal && signal.aborted) return rejectPromise(makeCancelledError(name));
      const job = {
        id: ++seq,
        name,
        args,
        resolve: resolvePromise,
        reject: rejectPromise,
        timeoutMs,
        timer: null,
        signal,
        onAbort: null,
        settled: false,
      };
      if (timeoutMs > 0) {
        job.timer = setTimeout(() => onJobTimeout(job, timeoutMs), timeoutMs);
      }
      if (signal) {
        job.onAbort = () => onJobAbort(job);
        signal.addEventListener("abort", job.onAbort, { once: true });
      }
      queue.push(job);
      pump();
    });
  }

  function close() {
    if (closed) return Promise.allSettled([...terminating]);
    closed = true;
    failAll(makeCancelledError(null, "MCP server 已关闭"));
    killWorker();
    return Promise.allSettled([...terminating]);
  }

  return { run, close };
}

function usage() {
  const text = `EBCrypto / 码小妹 CLI（与 MCP 同一能力面；需要 Node.js）

命令：
  list     列 op          [--cat <分类>] [--keyword <词>] [--offset N] [--limit N] [--compact] [--unsafe]
  schema   查 op 参数      --op <opId>
  detect   编码识别        --input <文本> | --file <路径>
  magic    一键解码        --input <文本> | --file <路径> [--crib <片段>] [--depth 3] [--intensive]
  run      跑 op           --op <opId> [--input <文本> | --file <路径> | --stdin]
                          [--direction encode|decode|run] [--param k=v ...]
                          [--out <目录>] [--base64] [--allow-over-limit]
                          产物 >128KB 时必须给 --out，否则显式报错（不静默丢内容）
                          带 --out 时文本结果同时写入 <目录>/result.txt
  read     读本地文件      --file <路径> [--max-bytes N] [--encoding auto|utf8|hex|base64]
  version  显示版本        [--json]（亦支持 -v / --version）

全局：--json（原始 MCP JSON 输出）
      --with-addons（按需加载随包官方扩展 493 项算子；默认关闭以保持主库计数）
      --timeout <ms>（单次调用总超时，默认 30s；0=不限时）
入口：bin/ebcrypto.cmd（Windows）；sh bin/ebcrypto.sh（POSIX）。二者是包装脚本，仍需 Node。
服务：node mcp/server.mjs --http [--config ebcrypto.config.json]；默认 stdio 入口保留。
`;
  process.stderr.write(text);
}

function parseArgs(argv) {
  const out = { _: [], params: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const key = a.slice(2);
    if (key === "json" || key === "unsafe" || key === "intensive" || key === "base64" || key === "stdin" || key === "allow-over-limit" || key === "compact" || key === "with-addons") {
      out[key] = true;
      continue;
    }
    const val = argv[++i];
    if (val == null) throw new Error(`参数 --${key} 缺少值`);
    if (key === "param") {
      const eq = val.indexOf("=");
      if (eq < 0) throw new Error(`--param 需要 key=value：${val}`);
      const k = val.slice(0, eq);
      let v = val.slice(eq + 1);
      // --param 是字符串协议，类型由 op schema 决定（避免 key=123 被强转成数字后
      // 让文本参数 op 崩溃，也保证与 stdio/HTTP 入口行为一致）。
      out.params[k] = v;
    } else {
      out[key] = val;
    }
  }
  return out;
}

async function sourceInput(args, text = false) {
  if (args.stdin) {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    return Buffer.concat(chunks).toString(text ? "utf8" : "base64");
  }
  if (args.file) return (await readFile(resolve(args.file))).toString(text ? "utf8" : "base64");
  if (args.input != null) return args.input;
  return "";
}

function printResult(r) {
  if (r && Array.isArray(r.content)) {
    for (const c of r.content) if (c && c.type === "text") process.stdout.write(c.text + "\n");
  } else {
    process.stdout.write(JSON.stringify(r, null, 2) + "\n");
  }
  if (r && r.isError) process.exitCode = 1;
}

/*
 * --out 时把同一条文本结果落到 <out>/result.txt。
 * - 内容 = 标准输出中的 text 片段（多段用 "\n" 连接），UTF-8 无 BOM，末尾不额外补换行。
 * - 不带 --out 的行为不变；--json 保持纯 JSON 输出，不落盘（避免破坏机器可读契约）。
 * - 执行失败（含文本超限报错）不落盘，避免留下一份被截断却看似完整的结果文件。
 */
async function persistTextResult(r, outDir) {
  const parts = (r && Array.isArray(r.content) ? r.content : [])
    .filter((c) => c && c.type === "text")
    .map((c) => String(c.text ?? ""));
  if (!parts.length || (r && r.isError)) return;
  const dir = resolve(outDir);
  const file = join(dir, "result.txt");
  // 若 mcpBridge 已因超长输出把完整全文落盘至 textPath，绝不用 4 KiB 预览 JSON 覆盖毁掉完整文件。
  if (parts.length === 1 && parts[0].trimStart().startsWith("{")) {
    try {
      const parsed = JSON.parse(parts[0]);
      if (parsed && parsed.textOmitted === true && typeof parsed.textPath === "string") {
        process.stderr.write(`[--out] 完整文本结果已由桥接写入 ${parsed.textPath}\n`);
        return;
      }
    } catch { /* 普通文本，继续落盘 */ }
  }
  await mkdir(dir, { recursive: true });
  await writeFile(file, parts.join("\n"), "utf8");
  process.stderr.write(`[--out] 文本结果已写入 ${file}\n`);
}

async function readAppVersion() {
  try {
    const src = await readFile(VERSION_URL, "utf8");
    const m = src.match(/export\s+const\s+APP_VERSION\s*=\s*["']([^"']+)["']/);
    if (m) return m[1];
  } catch { /* fallback to dynamic import */ }
  const { APP_VERSION } = await import(VERSION_URL.href);
  return APP_VERSION;
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv.shift();
  // 空调用属用法错误，按惯例 exit 2；显式 -h/--help 或 -v/--version/version 是主动查询，保持 exit 0。
  if (!cmd) { usage(); process.exitCode = 2; return; }
  if (cmd === "-h" || cmd === "--help") { usage(); return; }
  if (cmd === "-v" || cmd === "--version" || cmd === "version") {
    const appVersion = await readAppVersion();
    const wantJson = argv.includes("--json");
    if (wantJson) {
      process.stdout.write(JSON.stringify({ name: "ebcrypto", version: appVersion, node: process.versions.node, platform: process.platform, arch: process.arch }, null, 2) + "\n");
    } else {
      process.stdout.write(`EBCrypto CLI v${appVersion} (Node ${process.versions.node})\n`);
    }
    return;
  }
  let args;
  try { args = parseArgs(argv); } catch (e) { process.stderr.write(String(e.message) + "\n"); usage(); process.exitCode = 2; return; }

  // --unsafe 恢复旧能力：只在当前 CLI 进程内设置宿主 env，mcpBridge 仍不认请求参数 allowUnsafe。
  if (args.unsafe) process.env.EBCTF_MCP_UNSAFE = "1";
  // --with-addons 按需加载随包官方扩展（仅当前 CLI 子进程，默认关闭）。
  if (args["with-addons"]) process.env.EBCTF_MCP_OFFICIAL_ADDONS = "1";
  if (args.timeout !== undefined && (!/^\d+$/.test(args.timeout) || !Number.isSafeInteger(Number(args.timeout)) || Number(args.timeout) > 2147483647)) {
    process.stderr.write("--timeout must be an integer in 0..2147483647\n");
    process.exitCode = 2;
    return;
  }

  let tool, payload;
  if (cmd === "list") {
    tool = "ebctf_list_ops";
    payload = { cat: args.cat, keyword: args.keyword, includeUnsafe: !!args.unsafe };
    if (args.compact) payload.compact = true;
    if (args.offset !== undefined) {
      if (!/^\d+$/.test(args.offset) || !Number.isSafeInteger(Number(args.offset))) {
        process.stderr.write("--offset must be a non-negative integer\n");
        process.exitCode = 2;
        return;
      }
      payload.offset = Number(args.offset);
    }
    if (args.limit !== undefined) {
      if (!/^\d+$/.test(args.limit) || Number(args.limit) < 1 || !Number.isSafeInteger(Number(args.limit))) {
        process.stderr.write("--limit must be a positive integer\n");
        process.exitCode = 2;
        return;
      }
      payload.limit = Number(args.limit);
    }
  } else if (cmd === "schema") {
    if (!args.op) { usage(); process.exitCode = 2; return; }
    tool = "ebctf_op_schema";
    payload = { opId: args.op, includeUnsafe: !!args.unsafe };
  } else if (cmd === "detect") {
    tool = "ebctf_detect";
    payload = { input: await sourceInput(args, true) };
  } else if (cmd === "magic") {
    tool = "ebctf_magic_decode";
    payload = { input: await sourceInput(args, true), crib: args.crib };
    if (args.intensive) payload.intensive = true;
    if (args.depth) payload.maxDepth = Number(args.depth);
  } else if (cmd === "run") {
    if (!args.op) { usage(); process.exitCode = 2; return; }
    tool = "ebctf_run_op";
    payload = {
      opId: args.op,
      direction: args.direction,
      params: args.params,
      allowUnsafe: !!args.unsafe,
      allowOverLimit: !!args["allow-over-limit"],
      // undefined = 走 MCP 默认：≤128KB 且无 --out 时内联；>128KB 必须 --out。
      includeBase64: args.base64 ? true : (args.out ? false : undefined),
    };
    if (args.file) payload.filePath = resolve(args.file);
    else if (args.stdin) payload.fileBase64 = await sourceInput(args);
    else payload.input = args.input == null ? "" : String(args.input);
    if (args.out) payload.outputDir = resolve(args.out);
  } else if (cmd === "read") {
    if (!args.file) { usage(); process.exitCode = 2; return; }
    tool = "ebctf_read_file";
    payload = { path: resolve(args.file), maxBytes: args["max-bytes"] ? Number(args["max-bytes"]) : undefined, encoding: args.encoding };
  } else {
    process.stderr.write(`未知命令：${cmd}\n`);
    usage();
    process.exitCode = 2;
    return;
  }

  const [{ Worker }, { resolveCallTimeoutMs, makeTimeoutError, makeCancelledError, timeoutToolResult }] = await Promise.all([
    import("node:worker_threads"),
    import(BRIDGE_URL.href),
  ]);

  let r;
  const runner = createCliWorkerRunner({ Worker, resolveCallTimeoutMs, makeTimeoutError, makeCancelledError });
  const controller = new AbortController();
  const interrupt = () => { process.exitCode = 130; controller.abort(); };
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  try {
    // 真正执行前按 ebctf_op_schema 的 param.type 一次性校验并转型（复用同一 worker，不新起进程），
    // 与 GUI 表单和 MCP 客户端保持同一套类型语义；非法布尔或非有限数值立即以退出码 2 拒绝。
    if (cmd === "run" && payload && payload.params && Object.keys(payload.params).length) {
      let schema = null;
      try {
        const sres = await runner.run(
          "ebctf_op_schema",
          { opId: payload.opId, includeUnsafe: !!args.unsafe },
          { timeoutMs: resolveCallTimeoutMs(args.timeout) }
        );
        if (sres && !sres.isError) {
          schema = JSON.parse(sres.content?.[0]?.text ?? "{}");
        }
      } catch {
        // schema 取不到时保持字符串：宁可让 op 自己兜底，也不要猜类型。
      }
      if (schema && Array.isArray(schema.params)) {
        const types = new Map(schema.params.map((p) => [p.key, p.type]));
        for (const [k, v] of Object.entries(payload.params)) {
          const t = types.get(k);
          if (t === "number") {
            const raw = typeof v === "string" ? v.trim() : String(v);
            const num = Number(raw);
            if (raw === "" || !Number.isFinite(num)) {
              process.stderr.write(`参数 --param ${k}=${v} 必须是有限数值\n`);
              process.exitCode = 2;
              return;
            }
            payload.params[k] = num;
          } else if (t === "bool" || t === "boolean") {
            if (typeof v === "boolean") {
              payload.params[k] = v;
            } else {
              const raw = String(v).trim().toLowerCase();
              if (raw === "true" || raw === "1") payload.params[k] = true;
              else if (raw === "false" || raw === "0") payload.params[k] = false;
              else {
                process.stderr.write(`参数 --param ${k}=${v} 必须是布尔值（true/false/1/0）\n`);
                process.exitCode = 2;
                return;
              }
            }
          } else {
            payload.params[k] = typeof v === "string" ? v : String(v);
          }
        }
      }
    }
    r = await runner.run(tool, payload, { timeoutMs: resolveCallTimeoutMs(args.timeout), signal: controller.signal });
  } catch (e) {
    if (e && e.code === "EBCTF_TIMEOUT") r = timeoutToolResult(e);
    else if (e && e.code === "EBCTF_CANCELLED") return;
    else throw e;
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", interrupt);
    await runner.close();
  }
  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + "\n");
  else {
    printResult(r);
    if (cmd === "run" && args.out) await persistTextResult(r, args.out);
  }
  if (r && r.isError) process.exitCode = 1;
}

try {
  await main();
} catch (e) {
  process.stderr.write(`cli: ${e && e.message ? e.message : e}\n`);
  process.exitCode = 1;
}
