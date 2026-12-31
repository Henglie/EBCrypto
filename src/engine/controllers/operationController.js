/*
 * src/engine/controllers/operationController.js — Headless Route #2 (#/op/<id>) Operation Workbench controller.
 * Unifies op spec loading, direction/param state, progressive disclosure, Live Bake, I/O coding,
 * explicit/Worker execution, sanitized reports, and recipe handoff without any DOM dependency.
 */
import { createWorkbenchController, createExecutionPreference } from '../workbenchController.js';
import {
  isAdvancedParameter,
  nonDefaultParameters,
  stageOperationRecipe,
  createDisclosurePreference,
} from '../workbenchPresentation.js';

export function createOperationController({ engine, platform, drafts = null }) {
  const executionPref = createExecutionPreference(platform);
  const educationPref = createDisclosurePreference(platform);
  const listeners = new Set();

  let liveBake = null;
  let runSeq = 0;
  let state = {
    opId: null,
    spec: null,
    dir: 'encode',
    params: {},
    defaults: {},
    input: '',
    fields: {},
    file: null,
    io: { inputView: 'text', inputCharset: 'utf-8', outputView: 'text', outputCharset: 'utf-8', bitOrder: 'msb', keepBom: false },
    output: '',
    files: [],
    warnings: [],
    status: 'idle',
    executionState: 'idle',
    error: null,
    elapsedMs: 0,
    advancedConfigured: false,
  };

  const emit = () => {
    const snap = getState();
    for (const fn of listeners) fn(snap);
  };

  function getState() {
    return {
      ...state,
      params: { ...state.params },
      fields: { ...state.fields },
      io: { ...state.io },
      files: [...state.files],
      warnings: [...state.warnings],
    };
  }

  function syncAdvancedFlag() {
    const ioNonDefault = state.io.inputView !== 'text' || state.io.outputView !== 'text'
      || state.io.inputCharset !== 'utf-8' || state.io.outputCharset !== 'utf-8'
      || state.io.bitOrder !== 'msb' || state.io.keepBom;
    state.advancedConfigured = ioNonDefault || nonDefaultParameters(state.params, state.defaults);
  }

  async function open(opId, { dir = null, input = null } = {}) {
    liveBake?.dispose();
    runSeq++;
    await engine.ensureOp(opId);
    const op = engine.getOp(opId);
    if (!op) {
      state = { ...state, opId, spec: null, status: 'error', error: `Unknown operation: ${opId}` };
      emit();
      return { ok: false, error: state.error };
    }
    const spec = engine.getOpViewSpec(op);
    const chosenDir = (dir && spec.directions.some((d) => d.direction === dir))
      ? dir
      : (spec.defaultDir || spec.directions[0]?.direction || 'run');
    const defaults = { ...spec.defaultParams };
    const params = { ...defaults };

    let restoredInput = input !== null ? String(input) : '';
    if (drafts && input === null) {
      const saved = await drafts.loadDraft(`op:${spec.id}`);
      if (saved && typeof saved.input === 'string') restoredInput = saved.input;
      if (saved?.params && typeof saved.params === 'object') Object.assign(params, saved.params);
    }

    state = {
      opId: spec.id,
      spec,
      dir: chosenDir,
      params,
      defaults,
      input: restoredInput,
      fields: {},
      file: null,
      io: { inputView: 'text', inputCharset: 'utf-8', outputView: 'text', outputCharset: 'utf-8', bitOrder: 'msb', keepBom: false },
      output: '',
      files: [],
      warnings: [],
      status: 'idle',
      executionState: 'idle',
      error: null,
      elapsedMs: 0,
      advancedConfigured: false,
    };
    syncAdvancedFlag();

    liveBake = createWorkbenchController({
      automatic: executionPref.get(),
      isCurrent: () => state.opId === spec.id,
      getContext: () => ({
        operation: {
          ...spec,
          autoRun: op.autoRun !== false,
          explicitRun: spec.isExplicitRun,
          lazyRun: spec.isLazyRun,
          requiresWorker: op.requiresWorker,
          usesRandom: spec.usesRandom || spec.externalRand,
          hasInput: spec.ioMode !== 'none' || Object.keys(state.fields).length > 0,
        },
        inputUnits: Math.max(state.input.length, state.file?.bytes?.length || 0),
        customImplementation: false,
        requiresConsent: spec.id === 'certRevocationCheck' && Boolean(state.params.online),
      }),
      invalidate: () => { runSeq++; engine.cancelOpRun?.(); },
      run: () => run({ automatic: true }),
      onState: ({ status }) => { state.executionState = status; emit(); },
      onError: (err) => { state.status = 'error'; state.error = String(err?.message || err); emit(); },
    });

    emit();
    return { ok: true, spec, partition: partitionParameters(op, spec.params || []) };
  }

  function partitionParameters(op, paramsList) {
    const primary = [];
    const advanced = [];
    for (const p of paramsList) {
      if (isAdvancedParameter(op, p)) advanced.push(p);
      else primary.push(p);
    }
    return { primary, advanced };
  }

  function setDirection(dir) {
    if (!state.spec?.directions.some((d) => d.direction === dir)) return false;
    state.dir = dir;
    liveBake?.changed();
    emit();
    return true;
  }

  function setParam(key, value) {
    state.params[key] = value;
    syncAdvancedFlag();
    liveBake?.changed();
    emit();
  }

  function resetParams() {
    state.params = { ...state.defaults };
    syncAdvancedFlag();
    liveBake?.changed();
    emit();
  }

  function setInput(text) {
    state.input = String(text ?? '');
    state.file = null;
    if (drafts && state.opId) {
      drafts.saveDraft(`op:${state.opId}`, { opId: state.opId, input: state.input, params: state.params }).catch(() => {});
    }
    liveBake?.changed();
    emit();
  }

  function setFile(bytes, name = '') {
    if (!bytes) {
      state.file = null;
    } else {
      const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      state.input = '';
      state.file = { bytes: buf, name: String(name || 'upload.bin') };
    }
    liveBake?.changed();
    emit();
  }

  function setField(key, value) {
    state.fields[key] = String(value ?? '');
    liveBake?.changed();
    emit();
  }

  function setIo(patch) {
    state.io = { ...state.io, ...patch };
    syncAdvancedFlag();
    liveBake?.changed();
    emit();
  }

  async function run({ automatic = false } = {}) {
    if (!state.opId) return { ok: false, error: 'No operation selected' };
    const seq = ++runSeq;
    state.status = 'running';
    state.error = null;
    emit();
    const t0 = Date.now();
    try {
      const res = await engine.executeOp(state.opId, {
        dir: state.dir,
        input: state.input,
        rawBytes: state.file?.bytes || null,
        fileName: state.file?.name || '',
        params: { ...state.params },
        fields: Object.keys(state.fields).length ? { ...state.fields } : null,
        ...state.io,
        confirmNetwork: (req) => platform.consent.network(req),
        confirmLimit: (msg) => platform.consent.mainThread(msg),
        confirmCustomMainThread: (msg) => platform.consent.mainThread(msg),
      });
      if (seq !== runSeq) return { ok: false, cancelled: true };
      state.elapsedMs = Date.now() - t0;
      if (res.ok) {
        state.status = 'success';
        state.output = String(res.text ?? '');
        state.files = Array.isArray(res.files) ? res.files : [];
        state.warnings = Array.isArray(res.warnings) ? res.warnings : [];
        state.error = null;
      } else {
        state.status = 'error';
        state.error = String(res.error || 'Execution failed');
      }
      emit();
      return res;
    } catch (err) {
      if (seq !== runSeq) return { ok: false, cancelled: true };
      state.status = 'error';
      state.error = String(err?.message || err);
      state.elapsedMs = Date.now() - t0;
      emit();
      return { ok: false, error: state.error };
    }
  }

  function chainOutputToInput() {
    if (!state.output) return false;
    state.input = state.output;
    state.file = null;
    liveBake?.changed();
    emit();
    return true;
  }

  function sendToRecipe() {
    const op = engine.getOp(state.opId);
    return stageOperationRecipe({
      op,
      dir: state.dir,
      params: state.params,
      input: state.input,
      fields: Object.keys(state.fields).length ? state.fields : null,
      rawBytes: state.file?.bytes || null,
      fileName: state.file?.name || '',
      inputView: state.io.inputView,
    });
  }

  function buildReport() {
    if (!state.opId) return null;
    return engine.buildOpReport({
      opId: state.opId,
      dir: state.dir,
      input: state.input,
      fileName: state.file?.name || '',
      params: state.params,
      result: { ok: state.status === 'success', text: state.output, error: state.error, elapsedMs: state.elapsedMs },
    });
  }

  return {
    route: 'op',
    executionPref,
    educationPref,
    getState,
    open,
    setDirection,
    setParam,
    resetParams,
    setInput,
    setFile,
    setField,
    setIo,
    run,
    chainOutputToInput,
    sendToRecipe,
    buildReport,
    cancel: () => { runSeq++; engine.cancelOpRun?.(); },
    subscribe(fn) {
      listeners.add(fn);
      fn(getState());
      return () => listeners.delete(fn);
    },
    dispose() {
      liveBake?.dispose();
      liveBake = null;
      listeners.clear();
    },
  };
}
