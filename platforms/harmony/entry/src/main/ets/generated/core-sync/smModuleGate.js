/*
 * smModuleGate.js — 限定商密计算模块软件级自检、完整性校验与错误状态机门禁。
 *
 * 标准依据：
 *   - GM/T 0028-2024《密码模块安全要求》§7.2.3（密码边界）、§7.2.4.3 / §7.11.4（错误状态与有限状态机）、
 *     §7.5（软件安全）、§7.10.1–§7.10.3（上电/按需已知答案自检与软件完整性测试）。
 *
 * 诚实信任边界声明：
 *   本模块在纯前端/本地静态文件环境中提供软件逻辑层的 KAT 自检、模块文件 SHA-256 完整性核对与
 *   故障阻断状态机（uninitialized → testing → ready / error）。因清单与源码位于同一可修改目录，
 *   本机制不构成外部硬件信任根、不可替代操作系统进程隔离/宿主代码签名，亦不宣称已通过 GM/T 0028
 *   任何安全级别认证或 GM/T 0039 机构检测。Service Worker REV 亦不作为核准完整性依据。
 *
 * 零外部重依赖：不含 UI/DOM/重算法模块静态 import，不影响非商密页面冷启动；
 * 无任何生产期禁用/绕过参数；同步/异步返回形态保持各商密服务原合同不变。
 */

export const PROTECTED_SM_OPS = Object.freeze(new Set([
  "sm3",
  "sm4",
  "sm4Cmac",
  "zuc",
  "zucEea3",
  "zucEia3",
  "zuc256",
  "zuc256Mac",
  "zucGxm",
  "zucMur",
  "sm2KeyGen",
  "sm2Cipher",
  "sm2Sign",
  "sm2CoopSign",
  "sm2ZeCalc",
  "sm2Verify",
  "sm2KeyExchange",
  "sm2Encrypt",
  "sm2Decrypt",
  "sm9KeyGen",
  "sm9Sign",
  "sm9Verify",
  "sm9Cipher",
  "sm9Encrypt",
  "sm9Decrypt",
  "sm9KeyEncaps",
  "sm9KeyExchange",
]));

export const SM_TRUST_BOUNDARY =
  "Software logical self-test & SHA-256 module integrity boundary (GM/T 0028-2024 §§7.2.3/7.5/7.10). " +
  "Because manifest and scripts reside in the same modifiable directory, this does NOT establish an external " +
  "hardware/host root of trust, OS isolation, constant-time/side-channel proof, or formal GM/T 0028/0039 certification.";

export class SmModuleError extends Error {
  constructor(code, message, meta = {}) {
    super(message);
    this.name = "SmModuleError";
    this.code = code;
    this.meta = meta;
  }
}

export function isProtectedSmOp(opId) {
  return typeof opId === "string" && PROTECTED_SM_OPS.has(opId);
}

// ============================================================
// 纯 JS FIPS 180-4 SHA-256（同步，零外部依赖，浏览器/Worker/Node 同源）
// ============================================================
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256HexBytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const len = bytes.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = ((len + 9 + 63) & ~63);
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(paddedLen - 8, bitLenHi, false);
  dv.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const out = [h0, h1, h2, h3, h4, h5, h6, h7];
  return out.map((x) => x.toString(16).padStart(8, "0")).join("");
}

// ============================================================
// 每 Realm 有限状态机：uninitialized -> testing -> ready | error
// ============================================================
let _state = "uninitialized";
let _epoch = 0;
let _inflight = null;
let _lastError = null;
let _lastReport = null;
let _syncRunner = null;
let _asyncRunner = null;

function makeStatusSnapshot() {
  if (_lastReport) return { ..._lastReport, state: _state, epoch: _epoch };
  return {
    state: _state,
    epoch: _epoch,
    verifiedAt: null,
    elapsedMs: null,
    integrityMode: null,
    katChecks: [],
    integrityChecks: [],
    failedChecks: [],
    errorCode: _lastError ? _lastError.code : null,
    errorMessage: _lastError ? _lastError.message : null,
    protectedOps: Array.from(PROTECTED_SM_OPS),
    trustBoundary: SM_TRUST_BOUNDARY,
  };
}

export function getSmModuleStatus() {
  return makeStatusSnapshot();
}

/** 仅由 smSelfTest.js 在加载时登记受控自检执行器（不对外暴露禁用口）。 */
export function registerSmSelfTestExecutors({ runSync, runAsync }) {
  if (typeof runSync === "function") _syncRunner = runSync;
  if (typeof runAsync === "function") _asyncRunner = runAsync;
}

function makeAbortError() {
  const err = new SmModuleError(
    "EBCTF_SM_SELFTEST_ABORTED",
    "SM module self-test was aborted before completion",
    { state: _state, epoch: _epoch }
  );
  return err;
}

function commitResult(runEpoch, report) {
  // 迟到旧消息保护：若已进入更新 epoch，严格忽略旧结果，绝不覆盖新状态
  if (runEpoch !== _epoch) {
    return { stale: true, report: makeStatusSnapshot() };
  }
  _lastReport = { ...report, epoch: runEpoch, protectedOps: Array.from(PROTECTED_SM_OPS), trustBoundary: SM_TRUST_BOUNDARY };
  if (report.passed) {
    _state = "ready";
    _lastError = null;
  } else {
    _state = "error";
    const code = report.errorCode || "EBCTF_SM_SELFTEST_FAILED";
    const summary = (report.failedChecks || []).map((f) => `${f.id}: ${f.reason}`).join("; ") || "Unknown SM self-test failure";
    _lastError = new SmModuleError(code, `SM module blocked [${code}]: ${summary}`, {
      state: "error",
      epoch: runEpoch,
      failedChecks: report.failedChecks || [],
    });
  }
  return { stale: false, report: makeStatusSnapshot() };
}

function commitException(runEpoch, err) {
  if (runEpoch !== _epoch) {
    return _lastError || new SmModuleError("EBCTF_SM_SELFTEST_STALE", "Stale SM self-test failure ignored", { epoch: _epoch });
  }
  const code = (err && err.code && String(err.code).startsWith("EBCTF_SM_"))
    ? err.code
    : "EBCTF_SM_SELFTEST_FAILED";
  const msg = (err && err.message) ? err.message : String(err);
  _state = "error";
  _lastError = new SmModuleError(code, `SM module blocked [${code}]: ${msg}`, {
    state: "error",
    epoch: runEpoch,
    failedChecks: [{ id: "selfTestLoadOrExec", reason: msg }],
  });
  _lastReport = {
    state: "error",
    epoch: runEpoch,
    verifiedAt: new Date().toISOString(),
    elapsedMs: 0,
    integrityMode: "error",
    katChecks: [],
    integrityChecks: [],
    failedChecks: [{ id: "selfTestLoadOrExec", reason: msg }],
    passed: false,
    errorCode: code,
    errorMessage: _lastError.message,
    protectedOps: Array.from(PROTECTED_SM_OPS),
    trustBoundary: SM_TRUST_BOUNDARY,
  };
  return _lastError;
}

function raceAbort(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(makeAbortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(makeAbortError());
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => { signal.removeEventListener("abort", onAbort); resolve(v); },
      (e) => { signal.removeEventListener("abort", onAbort); reject(e); }
    );
  });
}

/**
 * 异步确保商密模块完成全部 KAT + 完整性校验并进入 ready 状态。
 * - 默认单飞复用进行中的 testing，并发不重跑；
 * - retest=true 推进新 epoch（旧在途结果返回时因 epoch 不符被丢弃）；
 * - 失败后进入 error 状态，显式 retest 成功前持续阻断全部受保护商密服务。
 */
export async function ensureSmModuleReady({ retest = false, signal } = {}) {
  if (signal && signal.aborted) throw makeAbortError();
  if (!retest) {
    if (_state === "ready") return makeStatusSnapshot();
    if (_state === "error") throw _lastError;
    if (_state === "testing" && _inflight) {
      return raceAbort(_inflight, signal);
    }
  }

  const runEpoch = ++_epoch;
  _state = "testing";
  _lastError = null;

  const work = (async () => {
    try {
      if (!_asyncRunner) {
        await import("./smSelfTest.js");
      }
      if (typeof _asyncRunner !== "function") {
        throw new SmModuleError("EBCTF_SM_SELFTEST_FAILED", "SM self-test executor unavailable after module import");
      }
      const report = await _asyncRunner({ epoch: runEpoch });
      const { stale, report: snap } = commitResult(runEpoch, report);
      if (stale) {
        // 已被更新的 epoch 接管；若当前已是 ready 则放行，若 error 则抛当前错误
        if (_state === "ready") return makeStatusSnapshot();
        if (_state === "error" && _lastError) throw _lastError;
        return snap;
      }
      if (!report.passed) throw _lastError;
      return snap;
    } catch (err) {
      if (err instanceof SmModuleError && _state === "error" && runEpoch === _epoch) {
        throw err;
      }
      const mapped = commitException(runEpoch, err);
      throw mapped;
    } finally {
      if (runEpoch === _epoch) _inflight = null;
    }
  })();

  _inflight = work;
  return raceAbort(work, signal);
}

/** 显式重测入口（供用户/运维/诊断在故障恢复后解除 error 锁定）。 */
export async function retestSmModule(options = {}) {
  return ensureSmModuleReady({ ...options, retest: true });
}

/**
 * 同步边界门禁（包裹受保护商密 op 的 encode/decode/run，保持原同步返回形态不变）。
 */
export function assertSmModuleReadySync(opId) {
  if (_state === "ready") return;
  if (_state === "error") {
    throw _lastError || new SmModuleError("EBCTF_SM_SELFTEST_FAILED", `SM service ${opId} blocked in error state`);
  }
  if (_state === "testing") {
    throw new SmModuleError("EBCTF_SM_SELFTEST_IN_PROGRESS", `SM service ${opId} blocked while self-test is in progress`, {
      state: "testing",
      opId,
    });
  }

  // state === "uninitialized"
  if (typeof _syncRunner === "function") {
    const runEpoch = ++_epoch;
    _state = "testing";
    try {
      const report = _syncRunner({ epoch: runEpoch });
      commitResult(runEpoch, report);
      if (_state !== "ready") throw _lastError;
      return;
    } catch (err) {
      if (err instanceof SmModuleError && _state === "error" && runEpoch === _epoch) throw err;
      throw commitException(runEpoch, err);
    }
  }

  // 浏览器惰载未先走 ensureSmModuleReady 的裸同步调用：拒绝绕过并启动异步自检
  void ensureSmModuleReady().catch(() => {});
  throw new SmModuleError(
    "EBCTF_SM_SELFTEST_NOT_READY",
    `SM service ${opId} requires completed module self-test (call ensureSmModuleReady() first in async host)`,
    { state: _state, opId }
  );
}

/**
 * 在 registry.register / registerAlias 时统一包裹受保护商密 op 的执行入口。
 * 不改变原函数的同步返回类型与参数契约，也不影响非商密 op。
 */
export function guardSmOpHandlers(op) {
  if (!op || !isProtectedSmOp(op.id) || op.__smGuarded) return op;
  const opId = op.id;
  for (const dir of ["encode", "decode", "run"]) {
    const orig = op[dir];
    if (typeof orig !== "function") continue;
    op[dir] = function guardedSmHandler(...args) {
      assertSmModuleReadySync(opId);
      return orig.apply(this, args);
    };
  }
  op.__smGuarded = true;
  return op;
}
