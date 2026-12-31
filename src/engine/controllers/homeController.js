/*
 * src/engine/controllers/homeController.js — Headless Route #1 (#/home) One-Key Smart Decode controller.
 * Zero DOM; supports text/file decode, literal/regex target matching, key/crib, strength profiles & cancel.
 */
export function createHomeController({ engine, platform }) {
  const listeners = new Set();
  let runSeq = 0;
  let state = {
    input: '',
    file: null,
    key: '',
    targets: [],
    strength: 'default',
    status: 'idle',
    candidates: [],
    error: null,
    elapsedMs: 0,
  };

  const emit = () => {
    const snap = getState();
    for (const fn of listeners) fn(snap);
  };

  function getState() {
    return { ...state, candidates: [...state.candidates], targets: [...state.targets] };
  }

  function setInput(text) {
    state.input = String(text ?? '');
    state.file = null;
    emit();
  }

  function setFile(file) {
    state.file = file || null;
    emit();
  }

  function setKey(key) {
    state.key = String(key ?? '');
    emit();
  }

  function setTargets(targets) {
    state.targets = Array.isArray(targets) ? targets.filter(Boolean) : [];
    emit();
  }

  function setStrength(level) {
    state.strength = String(level || 'default');
    emit();
  }

  function cancel() {
    runSeq++;
    try { engine.smart?.cancelMagic?.(); } catch { /* ignore */ }
    if (state.status === 'running') {
      state.status = 'cancelled';
      emit();
    }
  }

  function clear() {
    cancel();
    state = { ...state, input: '', file: null, candidates: [], error: null, status: 'idle', elapsedMs: 0 };
    emit();
  }

  async function runDecode(opts = {}) {
    const seq = ++runSeq;
    const text = opts.input !== undefined ? String(opts.input) : state.input;
    const key = opts.key !== undefined ? String(opts.key) : state.key;
    if (!text.trim() && !state.file) {
      state = { ...state, status: 'idle', candidates: [], error: null, elapsedMs: 0 };
      emit();
      return { ok: true, candidates: [] };
    }
    state = { ...state, status: 'running', error: null };
    emit();
    const t0 = Date.now();
    try {
      const decodeInput = state.file && !text.trim()
        ? (state.file.hexPreview || '')
        : text;
      const result = await engine.smart.magicDecode(decodeInput, {
        key: key || undefined,
        targets: state.targets,
        strength: opts.strength || state.strength,
        maxDepth: opts.maxDepth ?? 2,
        timeBudget: opts.timeBudget ?? 4000,
      });
      if (seq !== runSeq) return { ok: false, cancelled: true, candidates: [] };
      const candidates = Array.isArray(result) ? result : (result?.candidates || []);
      state = {
        ...state,
        status: 'done',
        candidates,
        error: null,
        elapsedMs: Date.now() - t0,
      };
      emit();
      return { ok: true, candidates, elapsedMs: state.elapsedMs };
    } catch (err) {
      if (seq !== runSeq) return { ok: false, cancelled: true, candidates: [] };
      state = {
        ...state,
        status: 'error',
        error: String(err?.message || err),
        elapsedMs: Date.now() - t0,
      };
      emit();
      return { ok: false, error: state.error, candidates: [] };
    }
  }

  return {
    route: 'home',
    getState,
    setInput,
    setFile,
    setKey,
    setTargets,
    setStrength,
    runDecode,
    cancel,
    clear,
    subscribe(fn) {
      listeners.add(fn);
      fn(getState());
      return () => listeners.delete(fn);
    },
    dispose() {
      cancel();
      listeners.clear();
    },
  };
}
