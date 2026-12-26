/* Shared, renderer-independent automatic execution lifecycle. */
export const WORKBENCH_EXECUTION = Object.freeze({ debounceMs: 150, maxInputUnits: 128 * 1024, slowMs: 100 });

export function automaticExecutionPolicy(context = {}) {
  const op = context.operation;
  if (!op) return { allowed: false, reason: "missing-operation" };
  if (context.automatic === false) return { allowed: false, reason: "manual-mode" };
  if (context.requiresConsent) return { allowed: false, reason: "explicit-consent" };
  if (op.referenceOnly || op.requiresBridge || op.scope) return { allowed: false, reason: "host-operation" };
  if (op.autoRun === false || op.explicitRun || op.lazyRun || op.requiresWorker) return { allowed: false, reason: "explicit-operation" };
  if (op.usesRandom || context.customImplementation) return { allowed: false, reason: "explicit-implementation" };
  if (op.hasInput === false) return { allowed: false, reason: "no-input" };
  if (context.slow || op.slow) return { allowed: false, reason: "slow-operation" };
  if (!Number.isSafeInteger(context.inputUnits) || context.inputUnits < 0 || context.inputUnits > WORKBENCH_EXECUTION.maxInputUnits) {
    return { allowed: false, reason: "input-budget" };
  }
  return { allowed: true, reason: null };
}

export function createExecutionPreference(platform, { onError = () => {} } = {}) {
  let automatic = true, revision = 0;
  let writes = Promise.resolve();
  const listeners = new Set();
  const notify = () => { for (const fn of listeners) fn(automatic); };
  const ready = Promise.resolve().then(() => platform.storage.read("preferences", "workbench.autoRun")).then(value => {
    if (revision === 0 && typeof value === "boolean") { automatic = value; notify(); }
    return automatic;
  }).catch(error => { onError(error); return automatic; });
  return {
    ready,
    get: () => automatic,
    set(value) {
      if (typeof value !== "boolean") throw new TypeError("Automatic execution preference must be boolean");
      revision++;
      automatic = value;
      notify();
      writes = writes.then(() => platform.storage.write("preferences", "workbench.autoRun", value)).catch(onError);
      return writes;
    },
    subscribe(fn) { listeners.add(fn); fn(automatic); return () => listeners.delete(fn); },
  };
}

export function createWorkbenchController(options) {
  const clock = options.clock || { setTimeout: (fn, delay) => setTimeout(fn, delay), clearTimeout: id => clearTimeout(id), now: () => performance.now() };
  let timer = null, revision = 0, disposed = false, composing = false, slow = false;
  let automatic = options.automatic !== false;
  let state = Object.freeze({ status: "idle", reason: null, revision });
  const owned = () => !disposed && (options.isCurrent ? options.isCurrent() : true);
  const publish = (status, reason = null) => {
    state = Object.freeze({ status, reason, revision });
    options.onState?.(state);
  };
  const invalidate = () => {
    revision++;
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    options.invalidate?.();
  };
  const policy = () => automaticExecutionPolicy({ ...options.getContext(), automatic, slow });
  function changed() {
    if (!owned()) return;
    invalidate();
    if (composing) { publish("composing"); return; }
    const decision = policy();
    if (!decision.allowed) { publish("manual", decision.reason); return; }
    const ticket = revision;
    publish("scheduled");
    timer = clock.setTimeout(async () => {
      if (!owned() || ticket !== revision) return;
      timer = null;
      const latest = policy();
      if (!latest.allowed) { publish("manual", latest.reason); return; }
      publish("running");
      const started = clock.now();
      try {
        await options.run();
        if (!owned() || ticket !== revision) return;
        slow = clock.now() - started > WORKBENCH_EXECUTION.slowMs;
        publish(slow ? "manual" : "idle", slow ? "slow-operation" : null);
      } catch (error) {
        if (!owned() || ticket !== revision) return;
        publish("error");
        options.onError?.(error);
      }
    }, WORKBENCH_EXECUTION.debounceMs);
  }
  return {
    changed,
    flush() { if (!owned()) return; invalidate(); publish("idle"); },
    cancel() { if (disposed) return; invalidate(); publish("cancelled"); },
    compositionStart() { if (!owned()) return; composing = true; invalidate(); publish("composing"); },
    compositionEnd() { if (!owned()) return; composing = false; changed(); },
    setAutomatic(value) {
      if (disposed || automatic === Boolean(value)) return;
      automatic = Boolean(value);
      invalidate();
      publish(automatic ? "idle" : "manual", automatic ? null : "manual-mode");
    },
    dispose() { if (disposed) return; disposed = true; invalidate(); publish("disposed"); },
    getState: () => state,
  };
}
