/*
 * src/engine/controllers/recipeController.js — Headless Route #3 (#/recipe) & Route #4 (#/nodes) controller.
 * Manages linear recipe pipelines, presets, undo/redo, secretPolicy-safe export, and headless Node Graph execution.
 */
import { takeOperationRecipe } from '../workbenchPresentation.js';

export function createRecipeController({ engine, platform }) {
  const listeners = new Set();
  let steps = [];
  let input = '';
  let output = '';
  let stepOutputs = [];
  let status = 'idle';
  let error = null;
  let mode = 'flow'; // 'flow' | 'nodes'
  const undoStack = [];
  const redoStack = [];

  const emit = () => {
    const snap = getState();
    for (const fn of listeners) fn(snap);
  };

  function pushUndo() {
    undoStack.push(structuredClone(steps));
    if (undoStack.length > 50) undoStack.shift();
    redoStack.length = 0;
  }

  function getState() {
    return {
      mode,
      steps: structuredClone(steps),
      input,
      output,
      stepOutputs: [...stepOutputs],
      status,
      error,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
    };
  }

  function setMode(nextMode) {
    mode = nextMode === 'nodes' ? 'nodes' : 'flow';
    emit();
  }

  function setInput(text) {
    input = String(text ?? '');
    emit();
  }

  async function addStep(opId, { dir = null, params = null } = {}) {
    await engine.ensureOp(opId);
    const op = engine.getOp(opId);
    if (!op) return { ok: false, error: `Unknown op: ${opId}` };
    const spec = engine.getOpViewSpec(op);
    pushUndo();
    const step = {
      id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      opId: spec.id,
      dir: dir || spec.defaultDir || 'encode',
      params: { ...spec.defaultParams, ...(params || {}) },
      enabled: true,
    };
    steps.push(step);
    emit();
    return { ok: true, step };
  }

  function removeStep(index) {
    if (index < 0 || index >= steps.length) return false;
    pushUndo();
    steps.splice(index, 1);
    emit();
    return true;
  }

  function moveStep(fromIndex, toIndex) {
    if (fromIndex < 0 || fromIndex >= steps.length || toIndex < 0 || toIndex >= steps.length) return false;
    pushUndo();
    const [item] = steps.splice(fromIndex, 1);
    steps.splice(toIndex, 0, item);
    emit();
    return true;
  }

  function clearSteps() {
    if (!steps.length) return;
    pushUndo();
    steps = [];
    output = '';
    stepOutputs = [];
    status = 'idle';
    error = null;
    emit();
  }

  function undo() {
    if (!undoStack.length) return false;
    redoStack.push(structuredClone(steps));
    steps = undoStack.pop();
    emit();
    return true;
  }

  function redo() {
    if (!redoStack.length) return false;
    undoStack.push(structuredClone(steps));
    steps = redoStack.pop();
    emit();
    return true;
  }

  async function consumePendingHandoff() {
    const payload = takeOperationRecipe();
    if (!payload) return null;
    pushUndo();
    steps = [{
      id: `step-${Date.now()}`,
      opId: payload.opId,
      dir: payload.dir,
      params: payload.params || {},
      enabled: true,
    }];
    input = String(payload.input || '');
    emit();
    return payload;
  }

  async function bake() {
    status = 'running';
    error = null;
    emit();
    try {
      const active = steps.filter((s) => s.enabled !== false);
      const res = await engine.runRecipeSteps(active, input);
      output = String(res.finalOutput ?? res.output ?? res.text ?? '');
      stepOutputs = Array.isArray(res.steps) ? res.steps : (Array.isArray(res.trace) ? res.trace : []);
      status = res.ok === false ? 'error' : 'success';
      error = res.ok === false ? String(res.error || 'Recipe failed') : null;
      emit();
      return { ok: status === 'success', output, stepOutputs, error };
    } catch (err) {
      status = 'error';
      error = String(err?.message || err);
      emit();
      return { ok: false, error };
    }
  }

  function exportJson({ includeInput = false } = {}) {
    const safeSteps = steps.map((s) => {
      const op = engine.getOp(s.opId);
      const sensitiveKeys = Array.isArray(op?.params)
        ? op.params.filter((p) => p && p.sensitive && p.key).map((p) => p.key)
        : [];
      return {
        opId: s.opId,
        dir: s.dir,
        enabled: s.enabled !== false,
        params: engine.secret.filterParams(s.opId, s.params || {}, sensitiveKeys).value,
      };
    });
    const hasSecretOp = safeSteps.some((s) => engine.secret.isResultSecretOp(s.opId, engine.getOp(s.opId)));
    const payload = { version: 1, steps: safeSteps };
    if (includeInput && !hasSecretOp) payload.input = input;
    return JSON.stringify(payload, null, 2);
  }

  async function loadNodeGraphCore() {
    return engine.nodeview.loadGraphCore();
  }

  return {
    routes: ['recipe', 'nodes'],
    getState,
    setMode,
    setInput,
    addStep,
    removeStep,
    moveStep,
    clearSteps,
    undo,
    redo,
    consumePendingHandoff,
    bake,
    exportJson,
    loadNodeGraphCore,
    subscribe(fn) {
      listeners.add(fn);
      fn(getState());
      return () => listeners.delete(fn);
    },
    dispose() {
      listeners.clear();
    },
  };
}
