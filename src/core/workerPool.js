// workerPool.js — CSP-safe static module Worker 池 + 爆破并行化
//
// 严格 CSP 兼容设计（零 `new Function`、零 `blob:` Worker URL、零外发）：
// - 内置并行任务（`xorRange` / `caesarRange`）通过同源静态模块 Worker `./brutePoolWorker.js` 真正并发调度；
// - 任意调用方自定义函数 `bruteParallel(taskGen, taskFn)` 不再反序列化 `new Function`，
//   而是按批微任务让出主线程安全执行（纯函数零 eval、严格 CSP 下永不崩溃）；
// - 使用单调递增 `_nextTaskId` 与全局共享队列调度，彻底消除 `Math.random()` 碰撞与全忙压入 `pool[0]` 串行化缺陷。

let _workerPool = null;
let _nextTaskId = 1;
const _pendingQueue = [];

const LOCAL_HANDLERS = {
  xorRange(bytes, range) {
    const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const start = Math.max(0, Math.min(256, Number(range?.start) || 0));
    const end = Math.max(start, Math.min(256, Number(range?.end) || 0));
    const printableOnly = Boolean(range?.printableOnly);
    const td = new TextDecoder("utf-8", { fatal: false });
    const lines = [];
    for (let k = start; k < end; k++) {
      const out = new Uint8Array(buf.length);
      for (let i = 0; i < buf.length; i++) out[i] = buf[i] ^ k;
      const s = td.decode(out);
      if (printableOnly) {
        let printable = 0;
        for (let i = 0; i < s.length; i++) {
          const c = s.charCodeAt(i);
          if (c >= 0x20 && c <= 0x7e) printable++;
        }
        if (printable < s.length * 0.8) continue;
      }
      lines.push(`0x${k.toString(16).padStart(2, "0")} (${k}): ${s}`);
    }
    return lines.join("\n");
  },
  caesarRange(text, range) {
    const s = String(text ?? "");
    const start = Math.max(1, Math.min(26, Number(range?.start) || 1));
    const end = Math.max(start, Math.min(26, Number(range?.end) || 1));
    const lines = [];
    for (let shift = start; shift < end; shift++) {
      const out = s.replace(/[a-z]/gi, (c) => {
        const base = c <= "Z" ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
      });
      lines.push(`shift ${shift}: ${out}`);
    }
    return lines.join("\n");
  },
};

function getPoolSize() {
  if (typeof navigator !== "undefined" && navigator.hardwareConcurrency) {
    return Math.max(1, Math.min(8, navigator.hardwareConcurrency));
  }
  return 4;
}

function canUseModuleWorker() {
  return typeof Worker === "function" && typeof import.meta?.url === "string";
}

function createPool(size) {
  const workerUrl = new URL("./brutePoolWorker.js", import.meta.url);
  const workers = [];
  for (let i = 0; i < size; i++) {
    const w = new Worker(workerUrl, { type: "module" });
    const slot = { worker: w, busy: false, inflight: null };
    w.addEventListener("message", (e) => {
      const active = slot.inflight;
      if (!active || e.data?.taskId !== active.taskId) return;
      slot.inflight = null;
      slot.busy = false;
      if (e.data.ok) active.resolve(e.data.result);
      else active.reject(new Error(e.data.error || "Worker execution failed"));
      drainQueue();
    });
    w.addEventListener("error", (err) => {
      const active = slot.inflight;
      slot.inflight = null;
      slot.busy = false;
      if (active) active.reject(new Error(err?.message || "Worker error"));
      drainQueue();
    });
    workers.push(slot);
  }
  return workers;
}

function getPool() {
  if (_workerPool) return _workerPool;
  if (!canUseModuleWorker()) return null;
  try {
    _workerPool = createPool(getPoolSize());
    return _workerPool;
  } catch {
    return null;
  }
}

function drainQueue() {
  if (!_workerPool || !_pendingQueue.length) return;
  for (const slot of _workerPool) {
    if (!_pendingQueue.length) break;
    if (slot.busy) continue;
    const job = _pendingQueue.shift();
    slot.busy = true;
    slot.inflight = job;
    slot.worker.postMessage({
      taskId: job.taskId,
      handler: job.handler,
      input: job.input,
      key: job.key,
    });
  }
}

// 提交单个内置处理器任务（CSP-safe，无 eval / 无 Blob URL）
function submitTask(handlerOrFn, input, key) {
  if (typeof handlerOrFn === "function") {
    return Promise.resolve().then(() => handlerOrFn(input, key));
  }
  const handler = String(handlerOrFn || "");
  if (!Object.prototype.hasOwnProperty.call(LOCAL_HANDLERS, handler)) {
    return Promise.reject(new Error(`Unsupported workerPool handler: ${handler}`));
  }
  const pool = getPool();
  if (!pool) {
    return Promise.resolve().then(() => LOCAL_HANDLERS[handler](input, key));
  }
  return new Promise((resolve, reject) => {
    const taskId = _nextTaskId++;
    _pendingQueue.push({ taskId, handler, input, key, resolve, reject });
    drainQueue();
  });
}

// ============ bruteParallel：并发任务拉取调度 ============
async function bruteParallel(taskGen, taskFnOrHandler, options = {}) {
  const poolSize = Math.max(1, Number(options.poolSize) || getPoolSize());
  const maxTasks = Math.max(1, Number(options.maxTasks) || 1000);
  const results = [];
  let taskIdx = 0;
  let exhausted = false;

  const runNext = async () => {
    while (!exhausted && taskIdx < maxTasks) {
      const idx = taskIdx++;
      const task = taskGen(idx);
      if (!task) { exhausted = true; return; }
      const r = await submitTask(taskFnOrHandler, task.input, task.key);
      results.push({ key: task.key, result: r });
    }
  };

  const lanes = [];
  for (let i = 0; i < poolSize; i++) lanes.push(runNext());
  await Promise.all(lanes);
  return results;
}

// ============ xorBruteParallel：XOR 256 key 并行爆破 ============
async function xorBruteParallel(text, options = {}) {
  const bytes = new TextEncoder().encode(String(text ?? ""));
  const printableOnly = Boolean(options.printableOnly);
  const poolSize = getPoolSize();
  const segmentSize = Math.ceil(256 / poolSize);

  const taskGen = (i) => {
    if (i >= poolSize) return null;
    const start = i * segmentSize;
    const end = Math.min(256, start + segmentSize);
    return { input: bytes, key: { start, end, printableOnly } };
  };

  const results = await bruteParallel(taskGen, "xorRange", { poolSize });
  results.sort((a, b) => a.key.start - b.key.start);
  return results.map((r) => r.result).filter(Boolean).join("\n");
}

// ============ caesarBruteParallel：凯撒 25 位移并行爆破 ============
async function caesarBruteParallel(text, options = {}) {
  const poolSize = getPoolSize();
  const segmentSize = Math.ceil(25 / poolSize);

  const taskGen = (i) => {
    if (i >= poolSize) return null;
    const start = i * segmentSize + 1;
    const end = Math.min(26, start + segmentSize);
    return { input: String(text ?? ""), key: { start, end } };
  };

  const results = await bruteParallel(taskGen, "caesarRange", { poolSize });
  results.sort((a, b) => a.key.start - b.key.start);
  return results.map((r) => r.result).filter(Boolean).join("\n");
}

// ============ 终止 Worker 池（清理资源） ============
function terminatePool() {
  const pool = _workerPool;
  _workerPool = null;
  while (_pendingQueue.length) {
    const job = _pendingQueue.shift();
    job.reject(new Error("Worker pool terminated"));
  }
  if (pool) {
    for (const slot of pool) {
      if (slot.inflight) {
        slot.inflight.reject(new Error("Worker pool terminated"));
        slot.inflight = null;
      }
      try { slot.worker.terminate(); } catch { /* 已停止 */ }
    }
  }
}

export {
  bruteParallel,
  xorBruteParallel,
  caesarBruteParallel,
  submitTask,
  terminatePool,
  getPoolSize,
};
