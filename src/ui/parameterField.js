import { icon } from './icons.js';
import { runControlAction } from './controlFeedback.js';

let clearEpoch = 0;
if (typeof window !== 'undefined') {
  for (const name of ['ebctf:workspace-clear', 'hashchange', 'popstate']) window.addEventListener(name, () => { clearEpoch++; });
  // A user editing another parameter or direction invalidates pending reads,
  // even if they then switch back to the original value.
  for (const name of ['input', 'change']) document.addEventListener(name, event => {
    if (event.target.closest?.('.op-params, .recipe-node-params, .recipe-node-dir')) clearEpoch++;
  }, true);
  document.addEventListener('click', event => { if (event.target.closest?.('#dirSeg, .recipe-dir')) clearEpoch++; }, true);
}

/** Editor-local tools. The caller owns format parsing and context identity.
 * No algorithm, locale table or persistence dependency belongs here. */
export function attachParameterField(input, { container = input.parentElement, expand = true, file = null,
  parseFile, openEditor, getContext = () => null, apply, text = key => key, title = '' } = {}) {
  if (!input || !container) return;
  if (input.placeholder && !input.title) input.title = input.placeholder;
  const multiline = input.tagName === 'TEXTAREA';
  if (input.__parameterField) return input.__parameterField;
  const editor = document.createElement('div'); editor.className = 'param-editor' + (multiline ? ' param-editor-multiline' : '');
  const secret = input.type === 'password' || input.classList.contains('is-masked');
  if (secret) input.autocomplete = 'off';
  const controls = document.createElement('div'); controls.className = 'param-editor-actions';
  const directLabel = container.parentElement;
  container.before(editor); editor.append(container);
  container.classList.add('param-editor-source');
  for (const accessory of container.querySelectorAll('.secret-eye-btn, :scope > .exp-btn')) controls.append(accessory);
  editor.append(controls);
  const status = document.createElement('span'); status.className = 'param-import-status';
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
  let revision = 0, loadSequence = 0;
  input.addEventListener('input', () => { revision++; loadSequence++; status.textContent = ''; delete status.dataset.state; });
  input.addEventListener('change', () => { revision++; loadSequence++; });
  const capture = () => ({ revision, sequence: loadSequence, epoch: clearEpoch, context: getContext(), value: input.value });
  const current = token => input.isConnected && token.revision === revision && token.sequence === loadSequence
    && token.epoch === clearEpoch && token.context === getContext() && token.value === input.value;
  const commit = (value, { raw = false } = {}) => {
    // Probe native normalization before touching the live value. Textareas use
    // LF; text imports report that conversion, raw-byte imports must reject it.
    const probe = input.cloneNode(false); probe.value = value;
    const normalized = probe.value !== value;
    if (normalized && (raw || !multiline || probe.value !== value.replace(/\r\n?/g, '\n'))) {
      throw Object.assign(new Error('PARAM_FILE_NORMALIZATION'), { code: 'PARAM_FILE_NORMALIZATION' });
    }
    input.value = probe.value;
    revision++; loadSequence++;
    if (apply) apply(input.value);
    else input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { normalized };
  };
  const button = (glyph, key) => {
    const node = document.createElement('button'); node.type = 'button'; node.className = 'param-editor-btn';
    node.title = node.ariaLabel = text(key);
    const mark = document.createElement('span'); mark.dataset.controlIcon = ''; mark.setAttribute('aria-hidden', 'true'); mark.innerHTML = icon(glyph);
    node.append(mark); controls.append(node); return node;
  };
  let mode = null;
  if (file?.rawEncodingParam) {
    mode = document.createElement('select'); mode.className = 'param-import-mode'; mode.ariaLabel = text('mode');
    for (const value of ['text', 'raw']) { const option = document.createElement('option'); option.value = value; option.textContent = text(value); mode.append(option); }
    mode.addEventListener('change', () => { loadSequence++; });
  }
  if (file) {
    const pick = button('upload', 'pick'); pick.dataset.paramFile = '';
    const chooser = document.createElement('input'); chooser.type = 'file'; chooser.hidden = true;
    // Extensions are only picker hints. The shared parser validates the bytes.
    chooser.accept = file.format === 'json' ? '.json,application/json' : file.format === 'pem' ? '.pem,.pub,.key,.crt,text/plain' : '';
    editor.append(chooser);
    pick.addEventListener('click', () => chooser.click());
    const read = async files => {
      if (!files?.length || pick.disabled) return;
      const selectedMode = mode?.value || 'text';
      loadSequence++; const token = capture();
      return runControlAction(pick, async () => {
        const invalid = code => { throw Object.assign(new Error(code), { code }); };
        if (files.length !== 1) invalid('PARAM_FILE_COUNT');
        const selected = files[0];
        if (selected.size > file.maxBytes) invalid('PARAM_FILE_SIZE');
        let bytes;
        try { bytes = await selected.arrayBuffer(); } catch { if (!current(token)) return false; invalid('PARAM_FILE_READ'); }
        if (!current(token)) return false;
        const value = parseFile(new Uint8Array(bytes), { mode: selectedMode, multiline });
        if (!current(token)) return false;
        return commit(value, { raw: selectedMode === 'raw' });
      }, { pending: text('reading'), success: result => text(result.normalized ? 'normalized' : 'loaded'),
        failure: error => current(token) ? text(error.code || 'PARAM_FILE_READ') : '', status, notify: () => {} });
    };
    chooser.addEventListener('change', () => { const files = [...chooser.files]; chooser.value = ''; read(files); });
    const hasFile = event => Array.from(event.dataTransfer?.types || []).includes('Files');
    editor.addEventListener('dragover', event => { if (!hasFile(event)) return; event.preventDefault(); event.stopPropagation(); editor.classList.add('dragover'); });
    editor.addEventListener('dragleave', event => { if (!editor.contains(event.relatedTarget)) editor.classList.remove('dragover'); });
    editor.addEventListener('drop', event => { if (!hasFile(event)) return; event.preventDefault(); event.stopPropagation(); editor.classList.remove('dragover'); read([...event.dataTransfer.files]); });
  }
  if (expand && typeof openEditor === 'function') {
    // File actions precede visibility; expansion stays at the far right.
    for (const eye of controls.querySelectorAll('.secret-eye-btn')) controls.append(eye);
    const open = button('open_in_full', 'expand'); open.dataset.paramExpand = '';
    open.addEventListener('click', () => {
      const token = capture();
      openEditor(input.value, value => {
        if (!current(token)) return;
        if (!multiline && /[\r\n]/.test(value)) { status.textContent = text('PARAM_FILE_SINGLE_LINE'); status.dataset.state = 'error'; return false; }
        try { commit(value); } catch (error) { status.textContent = text(error.code); return false; }
      }, { modalTitle: title, cancelLabel: text('cancel'), saveLabel: text('save'), closeOnClear: true,
        masked: input.type === 'password' || input.classList.contains('is-masked'), revealLabel: text('reveal'), hideLabel: text('hide'),
        invalidLabel: text('PARAM_FILE_SINGLE_LINE') });
    });
  }
  if (file || expand) {
    const footer = document.createElement('div'); footer.className = 'param-import-footer';
    if (mode) footer.append(mode);
    footer.append(status); editor.after(footer);
  }
  editor.style.setProperty('--param-actions', String(controls.children.length));
  // The wrapper is presentation only; the original labeled input remains.
  directLabel?.classList.add('has-param-editor');
  return input.__parameterField = { editor, invalidate() { revision++; loadSequence++; }, current, capture };
}
