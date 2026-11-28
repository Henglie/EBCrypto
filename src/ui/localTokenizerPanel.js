import { detectLocalTokenizers } from '../core/localTokenizerClient.js';
import { runControlAction } from './controlFeedback.js';
import { t } from '../i18n/index.js';
import { TOKENIZER_PRESETS } from '../core/tokenizerPresets.js';

/** Explicit local inspection. No detection, imports or downloads on app startup. */
export function localTokenizerPanel({ controls, apply, read }) {
  const root = document.createElement('div'); root.className = 'local-tokenizer-panel';
  const button = document.createElement('button'); button.type = 'button'; button.className = 'act-btn tokenizer-detect'; button.textContent = t('ui.tokenizer.detect');
  const status = document.createElement('p'); status.className = 'local-tokenizer-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.textContent = t('ui.tokenizer.note');
  const select = document.createElement('select'); select.className = 'local-tokenizer-models'; select.setAttribute('aria-label', t('ui.tokenizer.available')); select.hidden = true;
  const preset = document.createElement('select'); preset.className = 'local-tokenizer-presets'; preset.setAttribute('aria-label', t('ui.tokenizer.presets'));
  preset.append(new Option(t('ui.tokenizer.choosePreset'), ''));
  TOKENIZER_PRESETS.forEach((row, index) => preset.append(new Option(row.label, String(index))));
  const link = document.createElement('a'); link.href = '#/tools'; link.textContent = t('ui.tokenizer.environment'); link.className = 'act-btn';
  root.append(preset, button, link, select, status);
  let rows = [], generation = 0;
  const change = (key, value) => {
    const control = controls(key); if (!control) return;
    control.value = value;
    control.dispatchEvent(new Event(control.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    apply?.(key, value);
  };
  for (const key of ['source', 'model', 'revision']) {
    const control = controls(key);
    control?.addEventListener(control.tagName === 'SELECT' ? 'change' : 'input', () => { preset.value = ''; select.value = ''; });
  }
  button.addEventListener('click', () => {
    const token = ++generation, selected = read?.() || {};
    void runControlAction(button, async () => {
      const result = await detectLocalTokenizers({ pythonId: selected.pythonId || '', source: selected.source || 'huggingface', refresh: true });
      if (!root.isConnected || token !== generation) return false;
      const python = controls('pythonId');
      if (python) {
        const previous = python.value; python.replaceChildren(new Option(t('op.modelTokenizer.python.auto'), ''));
        for (const item of result.interpreters || []) python.append(new Option(`${item.version} · ${item.path}`, item.id));
        python.value = [...python.options].some(o => o.value === previous) ? previous : '';
      }
      rows = result.models || []; select.replaceChildren(new Option(t('ui.tokenizer.choose'), ''));
      rows.forEach((item, index) => {
        const missing = item.cachePresent === false || item.dependencyInstalled === false;
        select.append(new Option(item.label + (missing ? ' · ' + t('ui.tokenizer.missing') : ''), String(index)));
      });
      select.hidden = false;
      return (result.libraries || []).map(lib => `${lib.name}: ${lib.installed ? lib.version : t('ui.tokenizer.missing')}`).join(' · ');
    }, { status, notify: () => {}, pending: t('ui.tokenizer.detecting'), success: result => result, failure: error => error.message });
  });
  select.addEventListener('change', () => {
    if (select.value === '') return;
    const row = rows[Number(select.value)]; if (!row) return;
    const selectedIndex = select.value;
    change('source', row.source); change('model', row.model); change('revision', row.revision || '');
    select.value = selectedIndex;
  });
  preset.addEventListener('change', () => {
    if (preset.value === '') return;
    const row = TOKENIZER_PRESETS[Number(preset.value)]; if (!row) return;
    const selectedIndex = preset.value;
    change('source', row.source); change('model', row.model); change('revision', '');
    preset.value = selectedIndex;
    status.textContent = t('ui.tokenizer.presetNote');
  });
  return root;
}
