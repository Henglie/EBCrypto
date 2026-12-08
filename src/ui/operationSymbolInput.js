import catalog from '../core/symbolInputCatalog.js';
import { availableSymbols, serializeSymbolSequence } from '../core/symbolInputAdapter.js';
import { createSymbolKeyboard } from './symbolKeyboard.js';

/** Mount beside an existing text editor. A manual edit remains authoritative.
 * Only a sequence wholly entered through the image keyboard is reserialized
 * when its own variant/order changes. No input value is persisted here. */
export function attachOperationSymbolInput({ container, input, opId, getParams, getDirection, locale = 'zh', assetBase = document.baseURI, onEdit }) {
  const definition = catalog.find(item => item.opId === opId);
  if (!definition) return null;
  let disposed = false, view = null, previousParams = null, sequence = [], prefix = input.value || '', owned = false, writing = false, lastWritten = input.value || '';
  const mount = document.createElement('div'); mount.className = 'operation-symbol-input'; container.prepend(mount);
  if (!document.querySelector('link[data-symbol-keyboard-style]')) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('./symbolKeyboard.css', import.meta.url).href; link.dataset.symbolKeyboardStyle = ''; document.head.append(link);
  }
  function valueOf(params, selected) { return serializeSymbolSequence(definition, selected, params); }
  function updateInput(text) {
    writing = true; input.value = text; lastWritten = text;
    try { input.dispatchEvent(new Event('input', { bubbles: true })); onEdit?.(); }
    finally { writing = false; }
  }
  function resetAfterManualEdit() {
    if (writing || disposed) return;
    prefix = input.value || ''; lastWritten = prefix; sequence = []; owned = false;
    view?.setSequence([], { silent: true });
  }
  function refresh() {
    if (disposed) return;
    if (!writing && input.value !== lastWritten) resetAfterManualEdit();
    mount.hidden = getDirection() === 'encode';
    const params = { ...getParams() };
    const signature = JSON.stringify([params.variant, params.order, params.flags, params.alphabet, params.form, params.substitute, params.mode, params.mapping, params.font, params.set]);
    if (previousParams?.signature === signature && view) {
      if (owned && !mount.hidden) { const next = valueOf(params, sequence); if (next !== input.value) updateInput(next); }
      return;
    }
    const oldIndex = new Map(availableSymbols(definition, previousParams?.params || params).map(s => [s.id, s]));
    const nextSymbols = availableSymbols(definition, params);
    const hasVariantPalettes = Boolean(definition.alphabets || (definition.variantParam && definition.variants));
    const remapped = sequence.map(id => {
      if (id === '@space') return id;
      const old = oldIndex.get(id);
      const next = definition.variantIdentity === "glyph" && !hasVariantPalettes
        ? nextSymbols.find(s => s.id === id && !s.disabled)
        : nextSymbols.find(s => s.letter === old?.letter && !!s.flagged === !!old?.flagged && !s.disabled);
      return next?.id || null;
    });
    if (remapped.some(id => id === null)) {
      // For example complete F cannot become an original-story glyph. Keep the
      // user's existing text and show no stale image sequence under this mode.
      prefix = input.value || ''; sequence = []; owned = false;
    } else sequence = remapped;
    view?.destroy();
    view = createSymbolKeyboard({ definition, params, locale, assetBase, onChange(change) {
      if (disposed || getDirection() === 'encode') return;
      // Clipboard, draft restoration and other programmatic writes need not
      // dispatch an input event. Preserve the latest editor value before
      // applying this new action; do not revive the preceding image sequence.
      const externallyChanged = !writing && input.value !== lastWritten;
      if (externallyChanged) {
        prefix = input.value || '';
        sequence = change.action === 'append' ? change.sequence.slice(-1) : [];
        owned = false;
        view.setSequence(sequence, { silent: true });
      } else sequence = [...change.sequence];
      if (change.action === 'clear') { prefix = ''; owned = true; }
      const suffix = valueOf(params, sequence);
      const separator = prefix && suffix ? ' ' : '';
      updateInput(prefix + separator + suffix);
      owned = prefix === '';
    } });
    mount.replaceChildren(view.root); view.setSequence(sequence, { silent: true });
    if (owned && previousParams && !mount.hidden) updateInput(valueOf(params, sequence));
    previousParams = { signature, params };
  }
  input.addEventListener('input', resetAfterManualEdit);
  refresh();
  const controller = { refresh, reset: resetAfterManualEdit, destroy() { disposed = true; input.removeEventListener('input', resetAfterManualEdit); view?.destroy(); mount.remove(); sequence = []; prefix = ''; if (input.__symbolInput === controller) delete input.__symbolInput; } };
  input.__symbolInput = controller;
  return controller;
}
