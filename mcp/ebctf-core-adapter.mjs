/*
 * ebctf-core-adapter.mjs — Node 侧统一入口。
 *
 * 加载全量注册表（registerAll.js，Worker/Node 共用的副作用注册 barrel）后，
 * 转发到浏览器同款 callMcpTool —— core 是纯函数、Node 可跑，绝不重写解码逻辑（单一事实源）。
 *
 * 零外发红线：本适配只在本地进程内 import + dispatch，无任何网络出口。
 */
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import "../src/core/registerAll.js"; // 副作用注册：Worker/Node 共用主注册表
import { register, addCategory, getOp, OPS } from "../src/core/registry.js";
import { mergeDict } from "../src/i18n/index.js";

/**
 * 可选加载随包官方扩展（仅在宿主显式设 EBCTF_MCP_OFFICIAL_ADDONS=1 时启用，默认关闭）。
 * 严守零外发与 stdout 洁净：仅读项目内 addons/official.json 声明的本地路径，日志不写 stdout。
 */
async function loadOfficialAddonsIfEnabled() {
  if (process.env.EBCTF_MCP_OFFICIAL_ADDONS !== "1") return;
  const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const addonsRoot = resolve(rootDir, "addons");
  const officialFile = resolve(addonsRoot, "official.json");
  const raw = JSON.parse(await readFile(officialFile, "utf8"));
  const entries = Array.isArray(raw?.plugins) ? raw.plugins : [];
  for (const item of entries) {
    if (!item || typeof item.id !== "string" || typeof item.url !== "string") continue;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(item.url)) continue; // 拒绝远端或协议 URL
    const target = resolve(rootDir, item.url);
    if (!target.startsWith(addonsRoot + sep)) continue; // 拒绝目录穿越
    const mod = await import(pathToFileURL(target).href);
    const setup = typeof mod.default === "function" ? mod.default : (typeof mod.setup === "function" ? mod.setup : null);
    const manifest = mod.manifest;
    if (!setup || !manifest || manifest.id !== item.id) continue;
    const pid = manifest.id;
    const nsCheck = (id) => {
      if (typeof id !== "string" || !id.startsWith(pid + "/")) {
        throw new Error(`Official addon ${pid} invalid namespaced id: ${id}`);
      }
    };
    const ctx = {
      plugin: Object.freeze({ id: pid, name: manifest.name || pid, version: manifest.version || "0.0.0" }),
      registerOp(op) {
        if (!op || typeof op !== "object") throw new Error("registerOp requires op object");
        nsCheck(op.id);
        op.__plugin = pid;
        register(op);
        return op;
      },
      addCategory(cat) {
        if (!cat || typeof cat.id !== "string") throw new Error("addCategory requires {id,name}");
        nsCheck(cat.id);
        addCategory(cat);
        return cat;
      },
      addMessages(dicts) {
        if (dicts && typeof dicts === "object") mergeDict(dicts);
      },
      registerDecoder(c) { return c; },
      registerAiProvider(p) { return p; },
      registerCustomImpl(p) { return p; },
      listOps() { return OPS.map((o) => ({ id: o.id, cat: o.cat, name: o.name })); },
      getOp(id) { return getOp(id); },
      getLocale() { return "zh"; },
      onLocaleChange() { return () => {}; },
      storage: { get: () => null, set: () => {}, remove: () => {} },
      toast() {},
      log(...args) {
        if (process.env.EBCTF_DEBUG === "1") {
          process.stderr.write(`[addon:${pid}] ${args.map(String).join(" ")}\n`);
        }
      },
    };
    await setup(ctx);
  }
}

await loadOfficialAddonsIfEnabled();

export { callMcpTool, MCP_TOOLS, exportManifest, listMcpResources, readMcpResourceContents } from "../src/plugin/mcpBridge.js";
