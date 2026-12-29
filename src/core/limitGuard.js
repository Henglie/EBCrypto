/*
 * limitGuard.js — 资源软阈值确认 / 硬上限守卫（零依赖、零隐式全局，主线程与 Worker 共用）。
 *
 * 约定：
 * - actual <= soft：直接放行，正常小文件零行为变化。
 * - params._allowLimitOverride：调用方已确认，放宽到 hard；actual > hard 仍拒绝。
 * - 调用方通过 withLimitContext(params, fn, { confirmLimit }) 或宿主启动时
 *   setLimitConfirmHandler(fn) 显式注入确认回调；确认放行，取消或异常均 fail-closed 抛 LIMIT_CANCEL_CODE。
 * - 无确认回调（Worker / Node / 无头）：抛 LIMIT_CONFIRM_CODE，err.meta 携带完整阈值信息，
 *   由 opRunClient 在主线程补弹窗并用同一 runId 带 _allowLimitOverride 重试。
 */
export const LIMIT_CONFIRM_CODE = "EBCTF_LIMIT_CONFIRM";
export const LIMIT_HARD_CODE = "EBCTF_LIMIT_HARD";
export const LIMIT_CANCEL_CODE = "EBCTF_LIMIT_CANCEL";
export const EXEC_BUDGET_CODE = "EBCTF_EXEC_BUDGET";

let _allowAllLimits = false;
let _limitMessageBuilder = null;
let _limitCtx = null;
let _limitConfirmHandler = null;

/** 读取当前调用作用域内的限额上下文（替代全局隐式变量）。 */
export function getLimitContext() {
  return _limitCtx;
}

/** 由宿主显式注册默认软阈值确认回调（传 null 清除）。 */
export function setLimitConfirmHandler(fn) {
  _limitConfirmHandler = typeof fn === "function" ? fn : null;
}

/** 批处理等显式场景：本次全部允许超限（仍受硬上限约束）。 */
export function setAllowAllLimits(bool) {
  _allowAllLimits = !!bool;
}

export function resetAllowAllLimits() {
  _allowAllLimits = false;
}

/**
 * 注册 i18n 消息构造器。fn(info) 返回字符串则优先使用，返回空值回退内置中文。
 * info = { kind:"confirm"|"notice"|"hard", scope, actual, soft, hard, label, unit }
 */
export function setLimitMessageBuilder(fn) {
  _limitMessageBuilder = (typeof fn === "function") ? fn : null;
}

function limitError(code, message, extra) {
  const err = new Error(message);
  err.code = code;
  if (extra) Object.assign(err, extra);
  return err;
}

function buildMessage(kind, info) {
  if (_limitMessageBuilder) {
    try {
      const built = _limitMessageBuilder({ kind, ...info });
      if (typeof built === "string" && built.trim()) return built;
    } catch { /* builder 异常回退内置中文 */ }
  }
  const { label: name, actual: a, soft: s, hard: h, unit: u } = info;
  if (kind === "hard") return `${name}：实际 ${a}${u}，超过硬上限 ${h}${u}，已拒绝。`;
  if (kind === "notice") {
    return `${name}：实际 ${a}${u}，超过软阈值 ${s}${u}；确认后可放宽到硬上限 ${h}${u}。继续可能占用大量内存/时间。`;
  }
  return `${name}：实际 ${a}${u}，超过安全软阈值 ${s}${u}。\n` +
    `继续可能占用大量内存/时间，是否继续？\n（硬上限 ${h}${u}）`;
}

export function checkLimit({ scope, actual, soft, hard, params, label, unit } = {}) {
  const a = Number(actual);
  const s = Number(soft);
  const h = Number(hard);
  const name = label || scope || "资源";
  const u = unit || "";
  const info = { scope, actual: a, soft: s, hard: h, label: name, unit: u };
  // 阈值配置/实际值异常时 fail-closed，避免尺寸溢出成 NaN 后静默绕过限制。
  if (!Number.isFinite(a) || !Number.isFinite(s) || !Number.isFinite(h)) {
    throw limitError(LIMIT_HARD_CODE, `${name}：资源用量或阈值无法确定，已拒绝。`, { meta: { ...info } });
  }
  // 先判硬上限：soft > hard 的配置错误也不能让 a 越过 hard。
  if (a > h) {
    throw limitError(LIMIT_HARD_CODE, buildMessage("hard", info), { meta: { ...info } });
  }
  if (a <= s) return;

  const ctx = _limitCtx;
  const allowOverride = !!((params && params._allowLimitOverride) ||
    (ctx && ctx._allowLimitOverride) || _allowAllLimits);
  if (allowOverride) return;

  const hasLocalConfirm = !!(ctx && Object.prototype.hasOwnProperty.call(ctx, "confirmLimit"));
  const confirmFn = hasLocalConfirm ? ctx.confirmLimit : _limitConfirmHandler;
  if (typeof confirmFn === "function") {
    let ok = false;
    try {
      ok = !!confirmFn(buildMessage("confirm", info), info);
    } catch {
      ok = false;
    }
    if (ok) {
      // 让同一次 op 内后续嵌套解码/解压检查也视为已确认；withLimitContext 结束时还原 ctx。
      _limitCtx = { ...(ctx || {}), _allowLimitOverride: true };
      return;
    }
    throw limitError(LIMIT_CANCEL_CODE, `${name}：用户取消。`, { cancelled: true });
  }
  const metaMessage = buildMessage("notice", info);
  const err = limitError(LIMIT_CONFIRM_CODE, metaMessage, { meta: { ...info, message: metaMessage } });
  throw err;
}

/**
 * 在 op 调用期间设置资源确认上下文，结束后恢复。用于主线程直接执行、批量、
 * 穷举回退和 Worker 入口，避免上下文泄漏到下一次无关操作。
 * 第三参数 host 可显式传入 { confirmLimit }（含 null，用于抑制默认回调避免二次弹窗）。
 */
export async function withLimitContext(params, fn, host) {
  const prev = _limitCtx;
  const next = { _allowLimitOverride: !!(params && params._allowLimitOverride) };
  if (host && typeof host === "object" && Object.prototype.hasOwnProperty.call(host, "confirmLimit")) {
    next.confirmLimit = typeof host.confirmLimit === "function" ? host.confirmLimit : null;
  } else if (prev && Object.prototype.hasOwnProperty.call(prev, "confirmLimit")) {
    next.confirmLimit = prev.confirmLimit;
  }
  _limitCtx = next;
  try {
    return await fn();
  } finally {
    _limitCtx = prev;
  }
}

export function isLimitConfirmError(e) {
  return !!e && e.code === LIMIT_CONFIRM_CODE;
}

export function isLimitHardError(e) {
  return !!e && e.code === LIMIT_HARD_CODE;
}

export function isLimitCancelError(e) {
  return !!e && (e.code === LIMIT_CANCEL_CODE || e.cancelled === true);
}

export function isExecBudgetError(e) {
  return !!e && e.code === EXEC_BUDGET_CODE;
}

export function isLimitError(e) {
  return isLimitConfirmError(e) || isLimitHardError(e) || isLimitCancelError(e);
}

/** 合并参数并带上 _allowLimitOverride（用于已确认后的内部递归/重试）。 */
export function withLimit(p, p2) {
  const a = p && typeof p === "object" ? p : {};
  const b = p2 && typeof p2 === "object" ? p2 : {};
  return { ...a, ...b, _allowLimitOverride: !!(a._allowLimitOverride || b._allowLimitOverride) };
}

function defaultNowMs() {
  return (typeof performance !== "undefined" && typeof performance.now === "function")
    ? performance.now()
    : Date.now();
}

/**
 * 共享执行预算守卫（步数上限 + 墙钟超时，零依赖）。
 * 通过 checkEvery 摊销时钟读取，在高频热循环中保持极低开销。
 *
 * @param {object} [opts]
 * @param {number} [opts.maxSteps] 最大步数（未传则仅受墙钟限制）
 * @param {number} [opts.maxWallMs=3000] 默认墙钟上限（毫秒），自动受 hardMaxWallMs 截顶
 * @param {number} [opts.hardMaxWallMs=10000] 墙钟硬上限（毫秒）
 * @param {number} [opts.checkEvery=256] 每隔多少步读取一次墙钟
 * @param {string} [opts.label="execution"] 提示前缀标签
 * @param {() => number} [opts.now] 可选时钟函数（默认 performance.now / Date.now）
 * @returns {{ tick: (delta?: number) => boolean, elapsedMs: () => number, steps: () => number, exceeded: () => boolean, reason: () => string }}
 */
export function createExecutionBudget({
  maxSteps,
  maxWallMs = 3000,
  hardMaxWallMs = 10000,
  checkEvery = 256,
  label = "execution",
  now,
} = {}) {
  const clock = typeof now === "function" ? now : defaultNowMs;
  const startMs = clock();

  const hardRaw = Number(hardMaxWallMs);
  const hardWall = Number.isFinite(hardRaw) && hardRaw > 0 ? hardRaw : 10000;

  const wallRaw = Number(maxWallMs);
  const wallLimit = (!Number.isNaN(wallRaw) && wallRaw > 0)
    ? Math.min(wallRaw, hardWall)
    : Math.min(3000, hardWall);

  let stepLimit;
  if (maxSteps === undefined || maxSteps === null) {
    stepLimit = Infinity;
  } else {
    const sRaw = Number(maxSteps);
    if (sRaw === Infinity) stepLimit = Infinity;
    else if (Number.isFinite(sRaw)) stepLimit = Math.max(0, Math.floor(sRaw));
    else stepLimit = 0; // fail-closed on NaN
  }

  const strideRaw = Number(checkEvery);
  const stride = Number.isFinite(strideRaw) && strideRaw >= 1 ? Math.floor(strideRaw) : 256;
  const name = String(label || "execution");

  let stepCount = 0;
  let nextCheck = stride;
  let hit = false;
  let hitReason = "";

  return {
    tick(delta = 1) {
      if (hit) return false;
      const inc = delta === 1
        ? 1
        : (Number.isFinite(Number(delta)) && Number(delta) > 0 ? Math.floor(Number(delta)) : 1);
      stepCount += inc;
      if (stepCount > stepLimit) {
        hit = true;
        hitReason = `${name}: 超过步数上限 ${stepLimit}，可能死循环 (step budget exceeded)`;
        return false;
      }
      nextCheck -= inc;
      if (nextCheck <= 0) {
        nextCheck = stride;
        const elapsed = Math.max(0, clock() - startMs);
        if (elapsed >= wallLimit) {
          hit = true;
          hitReason = `${name}: 超过执行时间上限 ${Math.round(wallLimit)} ms（已耗时 ${Math.round(elapsed)} ms，${stepCount} 步，可能死循环 / wall-clock timeout）`;
          return false;
        }
      }
      return true;
    },
    elapsedMs() {
      return Math.max(0, clock() - startMs);
    },
    steps() {
      return stepCount;
    },
    exceeded() {
      return hit;
    },
    reason() {
      return hitReason;
    },
  };
}
