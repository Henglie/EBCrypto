/*
 * customImplWorker.js — 自定义算法执行端（module Worker）。
 *
 * 沙箱目标（恒烈 2026-10-22 口径）：隔离 DOM / 存储 / 派生线程，保留网络能力。
 * 程序的「零外发」指程序自身不主动外发；用户自定义代码可以用 JS 原生网络函数
 * 外发用户自己要发的数据（本机前端，用户授权）。后端不代用户外发。
 *
 * 死循环由主线程 terminate 硬杀（见 customImplClient.js 的看门狗）。
 */
import { runCustomImpl, buildHelpers } from "./customImpl.js";
import { createOrigHelper } from "./customImplOrig.js";
import { setRandConfig, installServerPool, randomBytes as randSourceBytes } from "./randSource.js";

// 先抓住自己要用的引用，再动手抹能力（顺序不能反）。
// 非 Worker 环境（node 扫描脚本 import 本文件时）直接空转，别抛错污染全库扫描。
const inWorker = typeof self !== "undefined" && typeof self.postMessage === "function";
const post = inWorker ? self.postMessage.bind(self) : () => {};

/*
 * 抹除清单。三道防线：
 * ① 遍历完整原型链（DedicatedWorkerGlobalScope.prototype → WorkerGlobalScope.prototype → ...），
 *    把每层原型上的危险属性用 configurable:false 覆盖为 undefined；
 * ② 在 self 实例本身用 configurable:false 覆盖为 undefined，阻断 `delete self.indexedDB` 逃逸；
 * ③ 同步封锁 `navigator.storage`（OPFS）与 `navigator.locks`（Web Locks）及其原型链。
 * postMessage / onmessage 不动（Worker 自身通信要用），它们在用户代码里由词法遮蔽挡住。
 */
// 网络能力（fetch/XHR/WebSocket/EventSource/importScripts/Request/Response/...）刻意保留：
// 用户自定义代码可主动外发（用户授权），见文件头。存储与派生线程仍隔离。
const BANNED = [
  "caches", "indexedDB", "localStorage", "sessionStorage", "cookieStore",
  "Worker", "SharedWorker", "BroadcastChannel", "MessageChannel", "MessagePort",
  "eval",
];

const BANNED_NAVIGATOR = ["storage", "locks"];

function stripFromChain(target, name) {
  const protos = [];
  for (let p = Object.getPrototypeOf(target); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
    protos.push(p);
  }
  let allLocked = true;
  for (const p of protos) {
    if (!Object.prototype.hasOwnProperty.call(p, name)) continue;
    try {
      Object.defineProperty(p, name, {
        value: undefined,
        writable: false,
        configurable: false,
        enumerable: false,
      });
    } catch {
      allLocked = false;
    }
    const pd = Object.getOwnPropertyDescriptor(p, name);
    if (!pd || pd.configurable !== false || pd.value !== undefined || pd.get !== undefined) {
      allLocked = false;
    }
  }
  try {
    Object.defineProperty(target, name, {
      value: undefined,
      writable: false,
      configurable: false,
      enumerable: false,
    });
  } catch {
    allLocked = false;
  }
  const td = Object.getOwnPropertyDescriptor(target, name);
  if (!td || td.configurable !== false || td.value !== undefined || td.get !== undefined) {
    allLocked = false;
  }
  try {
    if (target[name] !== undefined) allLocked = false;
  } catch {
    allLocked = false;
  }
  for (const p of protos) {
    if (Object.prototype.hasOwnProperty.call(p, name)) {
      try {
        if (p[name] !== undefined) allLocked = false;
      } catch {
        allLocked = false;
      }
    }
  }
  return allLocked;
}

export function hardenWorkerScope(scope) {
  const outStripped = [];
  const outKept = [];
  if (!scope || (typeof scope !== "object" && typeof scope !== "function")) {
    return { stripped: outStripped, kept: outKept };
  }
  for (const name of BANNED) {
    if (!(name in scope)) continue;
    if (stripFromChain(scope, name)) outStripped.push(name);
    else outKept.push(name);
  }
  const nav = scope.navigator;
  if (nav && typeof nav === "object") {
    for (const prop of BANNED_NAVIGATOR) {
      if (!(prop in nav)) continue;
      if (stripFromChain(nav, prop)) outStripped.push(`navigator.${prop}`);
      else outKept.push(`navigator.${prop}`);
    }
  }
  return { stripped: outStripped, kept: outKept };
}

const stripped = [];
const kept = [];
if (inWorker) {
  const hardened = hardenWorkerScope(self);
  stripped.push(...hardened.stripped);
  kept.push(...hardened.kept);

  self.onmessage = async (e) => {
    const m = e.data || {};
    if (m.type === "ping") {
      // 环境自述：主线程据此在 UI 上如实标注沙箱强度（哪些能力没抹掉）
      post({ type: "pong", runId: m.runId, stripped, kept });
      return;
    }
    if (m.type !== "run") return;
    // 增强随机性：主线程把档位配置 + 服务器预取池快照一并送来 → 本 realm 复现同一随机源，
    // 于是 H.randBytes 跟随所选档位，而**沙箱隔离与超时硬杀都不受影响**。
    // randSpec 缺失（system 档）→ 用默认 helpers（本 realm 系统档，与 system 档等价）。
    const origHelper = m.opId
      ? createOrigHelper({ opId: m.opId, dir: m.dir, input: m.input, params: m.params || {}, rawBytes: m.rawBytes || null })
      : undefined;
    let helpers = null;
    if (m.randSpec) {
      try {
        setRandConfig({
          mode: m.randSpec.mode,
          seed: m.randSpec.seed,
          mouse: m.randSpec.mouse,
          mouseOn: m.randSpec.mouseOn,
        });
        installServerPool(m.randSpec.serverPool || null);
        helpers = buildHelpers((n) => randSourceBytes(n), origHelper);
      } catch (e) {
        // 配置失败绝不静默：显式回传错误（不回落系统档）。
        post({ type: "error", runId: m.runId, message: "随机源配置失败：" + ((e && e.message) || String(e)), line: null, phase: "config" });
        return;
      }
    } else if (origHelper) {
      helpers = buildHelpers(null, origHelper);
    }
    const res = await runCustomImpl({
      code: m.code,
      dir: m.dir,
      input: m.input,
      params: m.params || {},
      rawBytes: m.rawBytes || null,
      helpers,
    });
    if (res.ok) {
      post({ type: "final", runId: m.runId, out: res.out });
    } else {
      post({ type: "error", runId: m.runId, message: res.error, line: res.line ?? null, phase: res.phase || null, reason: res.reason || null });
    }
  };
}

export { stripped as strippedGlobals, kept as keptGlobals };
