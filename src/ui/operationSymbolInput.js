import {
  createSymbolInputController,
  findSymbolDefinition,
  paramsSignature,
} from '../core/symbolInputController.js';
import { createSymbolKeyboard } from './symbolKeyboard.js';

function ensureSymbolKeyboardStylesheet() {
  if (typeof document === 'undefined') return;
  if (!document.querySelector('link[data-symbol-keyboard-style]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./symbolKeyboard.css', import.meta.url).href;
    link.dataset.symbolKeyboardStyle = '';
    document.head.append(link);
  }
}

/**
 * Mounts separated Visual Symbol Input / Text Input beside an existing textarea.
 * - Cleanly isolates Decode and Encode buffers so switching directions never leaks ciphertext into plaintext.
 * - Supports visual click input in BOTH Decode and Encode directions.
 * - Hides the raw textarea in Visual mode to prevent split-brain double-edit confusion.
 * - Triggers `onAutoConvert` immediately on visual edits so output updates live.
 */
export function attachOperationSymbolInput({
  container,
  input,
  opId,
  getParams,
  getDirection,
  locale = 'zh',
  assetBase = document.baseURI,
  onEdit,
  onAutoConvert,
}) {
  const definition = findSymbolDefinition(opId);
  if (!definition) return null;
  ensureSymbolKeyboardStylesheet();

  const en = locale === 'en';
  const readParams = () => ({ ...(getParams?.() || {}) });
  const readDir = () => (getDirection?.() === 'encode' ? 'encode' : 'decode');

  const ctrl = createSymbolInputController({
    definition,
    initialDirection: readDir(),
    initialParams: readParams(),
    initialText: input.value || '',
  });

  let disposed = false;
  let writing = false;
  let lastWritten = input.value || '';
  let hideHints = false;
  let view = null;
  let viewKey = '';

  const mount = document.createElement('div');
  mount.className = 'operation-symbol-input';
  container.prepend(mount);

  // Segmented mode bar (图片点选 | 文本输入) + right-side context/sync button
  const modeBar = document.createElement('div');
  modeBar.className = 'symbol-mode-bar';

  const modeSeg = document.createElement('div');
  modeSeg.className = 'dir-seg symbol-mode-seg';
  modeSeg.setAttribute('role', 'tablist');
  modeSeg.setAttribute('aria-label', en ? 'Input mode' : '输入方式');

  const btnVisual = document.createElement('button');
  btnVisual.type = 'button';
  btnVisual.setAttribute('role', 'tab');
  btnVisual.dataset.mode = 'visual';
  btnVisual.textContent = en ? 'Visual Symbols' : '图片点选';

  const btnText = document.createElement('button');
  btnText.type = 'button';
  btnText.setAttribute('role', 'tab');
  btnText.dataset.mode = 'text';
  btnText.textContent = en ? 'Text Input' : '文本输入';

  modeSeg.append(btnVisual, btnText);

  const modeMeta = document.createElement('div');
  modeMeta.className = 'symbol-mode-meta';

  const syncBtn = document.createElement('button');
  syncBtn.type = 'button';
  syncBtn.className = 'symbol-sync-btn';
  syncBtn.dataset.action = 'sync-to-visual';
  syncBtn.textContent = en ? 'Sync to Visual' : '同步到图片点选';

  const modeBadge = document.createElement('span');
  modeBadge.className = 'symbol-mode-badge';

  modeMeta.append(syncBtn, modeBadge);
  modeBar.append(modeSeg, modeMeta);

  const notice = document.createElement('p');
  notice.className = 'symbol-mode-notice';
  notice.hidden = true;
  notice.setAttribute('role', 'status');

  const keyboardHost = document.createElement('div');
  keyboardHost.className = 'symbol-keyboard-host';

  mount.append(modeBar, notice, keyboardHost);

  function showNotice(msg = '') {
    notice.textContent = msg;
    notice.hidden = !msg;
  }

  function writeInput(text, { triggerConvert = false, notifyEdit = true } = {}) {
    const val = String(text ?? '');
    const changed = input.value !== val;
    writing = true;
    input.value = val;
    lastWritten = val;
    try {
      if (changed) input.dispatchEvent(new Event('input', { bubbles: true }));
      if (notifyEdit) onEdit?.();
      if (triggerConvert) onAutoConvert?.();
    } finally {
      writing = false;
    }
  }

  function syncModeBarAndVisibility(snap) {
    const isVisual = snap.mode === 'visual';
    btnVisual.classList.toggle('on', isVisual);
    btnVisual.setAttribute('aria-selected', String(isVisual));
    btnText.classList.toggle('on', !isVisual);
    btnText.setAttribute('aria-selected', String(!isVisual));

    mount.classList.toggle('operation-symbol-input--visual', isVisual);
    mount.classList.toggle('operation-symbol-input--text', !isVisual);

    // Clean separation: hide raw textarea in Visual mode; hide keyboard in Text mode.
    input.hidden = isVisual;
    keyboardHost.hidden = !isVisual;

    const hasText = Boolean(snap.text && snap.text.trim());
    syncBtn.hidden = isVisual || !hasText;
    modeBadge.hidden = !isVisual;
    if (isVisual) {
      modeBadge.textContent = snap.direction === 'encode'
        ? (en ? 'Encode · click plaintext symbols' : '编码 · 点选明文图符')
        : (en ? 'Decode · click cipher symbols' : '解码 · 点选密文图符');
    }
  }

  function ensureKeyboardView(snap) {
    const nextKey = `${snap.direction}|${paramsSignature(snap.params)}`;
    if (view && viewKey === nextKey) {
      view.setSequence(snap.sequence, { silent: true, carrierText: snap.text });
      return;
    }
    view?.destroy();
    viewKey = nextKey;
    view = createSymbolKeyboard({
      definition,
      params: snap.params,
      direction: snap.direction,
      locale,
      assetBase,
      hideHints,
      onHideHintsChange(nextVal) {
        hideHints = Boolean(nextVal);
      },
      onAction(act) {
        if (disposed) return;
        const params = readParams();
        let next;
        if (act.type === 'append') next = ctrl.appendSymbol(act.symbolId, params);
        else if (act.type === 'space') next = ctrl.appendSpace(params);
        else if (act.type === 'remove') next = ctrl.removeAt(act.index, params);
        else if (act.type === 'undo') next = ctrl.undo(params);
        else if (act.type === 'clear') next = ctrl.clear(params);
        else return;
        showNotice('');
        view?.setSequence(next.sequence, { silent: true, carrierText: next.text });
        syncModeBarAndVisibility(next);
        writeInput(next.text, { triggerConvert: true, notifyEdit: true });
      },
    });
    keyboardHost.replaceChildren(view.root);
    view.setSequence(snap.sequence, { silent: true, carrierText: snap.text });
  }

  function render(snap) {
    if (disposed) return;
    syncModeBarAndVisibility(snap);
    if (snap.mode === 'visual') {
      ensureKeyboardView(snap);
    }
  }

  function switchMode(targetMode) {
    if (disposed) return;
    const params = readParams();
    if (!writing && input.value !== lastWritten) {
      ctrl.setText(input.value, params);
      lastWritten = input.value;
    }
    const snap = ctrl.setMode(targetMode, params, { sync: true });
    if (targetMode === 'visual' && snap.parseResult && snap.text.trim()) {
      const pr = snap.parseResult;
      if (pr.matchedCount === 0) {
        showNotice(en
          ? 'Current text could not be mapped to visual tiles. Click tiles to compose or switch back to Text Input.'
          : '当前文本未能自动映射为图符，可直接点选新图符或切回「文本输入」编辑。');
      } else if (pr.unmatched.length > 0) {
        showNotice(en
          ? `Synced ${pr.matchedCount} symbols (${pr.unmatched.length} unrecognized tokens skipped).`
          : `已同步 ${pr.matchedCount} 个图符（跳过 ${pr.unmatched.length} 处未识别文本）。`);
      } else {
        showNotice('');
      }
    } else {
      showNotice('');
    }
    render(snap);
    if (targetMode === 'text') {
      input.focus?.({ preventScroll: true });
    }
  }

  btnVisual.addEventListener('click', () => switchMode('visual'));
  btnText.addEventListener('click', () => switchMode('text'));

  syncBtn.addEventListener('click', () => {
    if (disposed) return;
    const params = readParams();
    ctrl.setText(input.value, params);
    lastWritten = input.value;
    const snap = ctrl.syncTextToVisual(params);
    const pr = snap.parseResult;
    if (pr && pr.matchedCount === 0) {
      showNotice(en
        ? 'No recognized symbols found in text.'
        : '文本中未找到可映射的图符。');
    } else if (pr && pr.unmatched.length > 0) {
      showNotice(en
        ? `Synced ${pr.matchedCount} symbols (${pr.unmatched.length} unrecognized skipped).`
        : `已同步 ${pr.matchedCount} 个图符（${pr.unmatched.length} 处未识别已略过）。`);
    } else {
      showNotice('');
    }
    render(snap);
    if (pr && pr.matchedCount > 0) {
      writeInput(snap.text, { triggerConvert: true, notifyEdit: true });
    }
  });

  function onManualInput() {
    if (writing || disposed) return;
    const params = readParams();
    const snap = ctrl.setText(input.value, params);
    lastWritten = input.value;
    showNotice('');
    syncModeBarAndVisibility(snap);
    if (snap.mode === 'visual') {
      view?.setSequence(snap.sequence, { silent: true, carrierText: snap.text });
    }
  }

  function applyDirection(nextDir) {
    if (disposed) return ctrl.getState();
    const params = readParams();
    if (!writing && input.value !== lastWritten) {
      ctrl.setText(input.value, params);
      lastWritten = input.value;
    }
    const prevState = ctrl.getState();
    const snap = ctrl.setDirection(nextDir, params);
    showNotice('');
    if (snap.changed) {
      // Swap textarea to the target direction's isolated buffer (never leaks decode tokens into encode!).
      writing = true;
      input.value = snap.text;
      lastWritten = snap.text;
      writing = false;
    } else if (snap.paramsChanged && snap.mode === 'visual' && snap.text !== prevState.text) {
      writeInput(snap.text, { triggerConvert: false, notifyEdit: true });
    }
    render(snap);
    return snap;
  }

  function refresh() {
    if (disposed) return;
    const params = readParams();
    const dir = readDir();
    const before = ctrl.getState();

    // Handle external programmatic writes (e.g. draft restore) only when direction hasn't just flipped.
    if (dir === before.direction && !writing && input.value !== lastWritten) {
      ctrl.setText(input.value, params);
      lastWritten = input.value;
    }

    if (dir !== before.direction) {
      applyDirection(dir);
      return;
    }

    const updated = ctrl.updateParams(params);
    render(updated);
    if (updated.changed && updated.mode === 'visual' && updated.sequence.length > 0 && updated.text !== input.value) {
      writeInput(updated.text, { triggerConvert: true, notifyEdit: true });
    }
  }

  function reset() {
    if (disposed) return;
    const params = readParams();
    const val = input.value || '';
    lastWritten = val;
    showNotice('');
    if (!val.trim()) {
      const snap = ctrl.clear(params);
      render(snap);
      return;
    }
    const currentMode = ctrl.getState().mode;
    const snap = ctrl.setText(val, params, { syncSequence: currentMode === 'visual' });
    if (currentMode === 'visual' && snap.parseResult && (!snap.parseResult.exact || snap.parseResult.matchedCount === 0)) {
      const switched = ctrl.setMode('text', params, { sync: false });
      render(switched);
      return;
    }
    render(snap);
  }

  function transferOutput(targetDir, outputText) {
    if (disposed) return null;
    const params = readParams();
    const snap = ctrl.transferFromOutput(targetDir, outputText, params);
    showNotice('');
    writeInput(snap.text, { triggerConvert: false, notifyEdit: true });
    render(snap);
    return snap;
  }

  input.addEventListener('input', onManualInput);
  render(ctrl.getState());

  const api = {
    refresh,
    reset,
    setDirection: applyDirection,
    transferOutput,
    setMode: switchMode,
    getInputValue: () => ctrl.getInputValue(),
    getState: () => ctrl.getState(),
    getController: () => ctrl,
    destroy() {
      disposed = true;
      input.hidden = false;
      input.removeEventListener('input', onManualInput);
      view?.destroy();
      mount.remove();
      if (input.__symbolInput === api) delete input.__symbolInput;
    },
  };
  input.__symbolInput = api;
  return api;
}
