/* Shared disclosure preference and transient recipe handoff. No persistence of input. */
import { normalizeInput, legacyInvocation } from '../core/inputContract.js';
let pendingRecipe = null;

// Explicit presentation decisions; undeclared parameters remain visible.
const advancedParameters = Object.freeze({
  base64: Object.freeze(['removeNonAlphabet', 'strictMode', 'dict', 'showOffsets', 'offsetAlphabet', 'offsetShowVariable', 'offsetInputFormat']),
});
export function isAdvancedParameter(op, parameter) {
  return parameter.presentation === 'advanced' || Boolean(advancedParameters[op.id]?.includes(parameter.key));
}

export function stageOperationRecipe({ op, dir, params = {}, input = '', fields = null, rawBytes = null, fileName = '', inputView = 'text' }) {
  if (!op || op.referenceOnly || op.requiresBridge) throw new Error('Operation cannot be sent to a recipe');
  if (!['encode', 'decode', 'run'].includes(dir) || typeof op[dir] !== 'function') throw new Error('Unsupported operation direction');
  // The route payload stays only in module memory. Existing recipe storage applies secretPolicy.
  const prepared = fields && Object.keys(fields).length ? legacyInvocation(op, normalizeInput(op, {
    opId: op.id, direction: dir, params, fields, input: '', inputKind: 'text',
  })) : { input: String(input), params: structuredClone(params) };
  const consumesBytes = op.acceptsBytes === true && !(op.textTransit && dir === 'decode');
  const bytes = consumesBytes ? rawBytes ?? prepared.params.rawBytes : null;
  const copiedParams = { ...prepared.params };
  delete copiedParams.rawBytes; delete copiedParams.rawFileName;
  // Recipe editors merge operation defaults. Keep the declared legacy B mirror
  // consistent so its empty default cannot conflict with the structured channel.
  if (op.id === 'diffTool' && copiedParams.fields?.B) {
    const slot = copiedParams.fields.B;
    copiedParams.textB = slot.kind === 'text' ? slot.value : null;
  }
  pendingRecipe = {
    opId: op.id, dir, params: copiedParams, input: prepared.input, inputView,
    file: bytes ? { bytes: new Uint8Array(bytes), name: fileName || prepared.params.rawFileName || 'input.bin' } : null,
  };
  return { route: '#/recipe', opId: op.id };
}

export function takeOperationRecipe() {
  const payload = pendingRecipe;
  pendingRecipe = null;
  return payload;
}

export function createDisclosurePreference(platform) {
  let expanded = false, revision = 0;
  let writes = Promise.resolve();
  const listeners = new Set();
  const emit = () => { for (const fn of listeners) fn(expanded); };
  const ready = Promise.resolve().then(() => platform.storage.read('preferences', 'workbench.educationExpanded')).then(value => {
    if (!revision && typeof value === 'boolean') { expanded = value; emit(); }
  }).catch(() => {});
  return {
    ready, get: () => expanded,
    set(value) {
      if (typeof value !== 'boolean') throw new TypeError('Education expansion preference must be boolean');
      revision++; expanded = value; emit();
      const write = writes.then(() => platform.storage.write('preferences', 'workbench.educationExpanded', value));
      writes = write.catch(() => {});
      return write;
    },
    subscribe(fn) { listeners.add(fn); fn(expanded); return () => listeners.delete(fn); },
  };
}

export function nonDefaultParameters(params, defaults) {
  return Object.keys(params).some(key => !['rawBytes', 'rawFileName'].includes(key) && JSON.stringify(params[key]) !== JSON.stringify(defaults[key]));
}
