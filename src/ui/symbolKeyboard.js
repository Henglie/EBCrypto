import { availableSymbols, serializeSymbolSequence } from '../core/symbolInputAdapter.js';

/** The caller owns the selected operation and text editor. No persistence or
 * algorithm execution happens here; callbacks receive an immutable snapshot. */
export function createSymbolKeyboard({ definition, params = {}, locale = 'zh', assetBase = document.baseURI, onChange }) {
  const en = locale === 'en';
  const root = document.createElement('section'); root.className = 'symbol-keyboard';
  root.setAttribute('aria-label', en ? 'Original symbol images' : '原始图符键盘');
  const explanation = document.createElement('p'); explanation.className = 'symbol-keyboard-note';
  explanation.textContent = en ? 'Choose source images to fill the compatible text input. Unsupported letters and protocol signals are disabled.' : '点击原图填写兼容文本；当前算法不支持的字母和控制信号会禁用。';
  root.append(explanation);
  const boundary = document.createElement('p'); boundary.className = 'symbol-keyboard-note';
  boundary.textContent = en ? definition.legacyWarningEn : definition.legacyWarning; root.append(boundary);
  const preview = document.createElement('div'); preview.className = 'symbol-keyboard-preview';
  preview.setAttribute('aria-live', 'polite'); root.append(preview);
  const grid = document.createElement('div'); grid.className = 'symbol-keyboard-grid'; root.append(grid);
  const tools = document.createElement('div'); tools.className = 'symbol-keyboard-tools'; root.append(tools);
  const credit = document.createElement('p'); credit.className = 'symbol-keyboard-credit';
  if (definition.source?.url) {
    credit.append(en ? (definition.renderMode === 'glyph-text' ? 'Source reference: ' : 'Original images: ') : (definition.renderMode === 'glyph-text' ? '符号表来源：' : '原图：'));
    const link = document.createElement('a'); link.href = definition.source.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'dCode.fr · CC-BY'; credit.append(link);
    root.append(credit);
  }
  const symbols = availableSymbols(definition, params), index = new Map(symbols.map(s => [s.id, s]));
  let sequence = [], disposed = false;
  function picture(symbol) {
    if (!symbol.src && symbol.glyphText) {
      const glyph = document.createElement('span'); glyph.className = 'symbol-keyboard-glyph';
      glyph.textContent = symbol.glyphText;
      return glyph;
    }
    const img = document.createElement('img'); img.alt = ''; img.draggable = false; img.loading = 'lazy';
    const url = new URL(symbol.src, assetBase); if (url.origin !== new URL(assetBase).origin) throw new TypeError('Symbol images must use selected local assets');
    img.src = url.href;
    if (symbol.region) {
      const [x, y, width, height] = symbol.region;
      const crop = document.createElement('span'); crop.className = 'symbol-keyboard-crop';
      crop.style.width = width + 'px'; crop.style.height = height + 'px';
      img.style.width = symbol.width + 'px'; img.style.height = symbol.height + 'px'; img.style.maxWidth = 'none';
      img.style.position = 'absolute'; img.style.left = -x + 'px'; img.style.top = -y + 'px'; crop.append(img); return crop;
    }
    img.width = symbol.width; img.height = symbol.height; return img;
  }
  function redraw() {
    preview.replaceChildren();
    for (const id of sequence) {
      if (id === '@space') { const space = document.createElement('span'); space.className = 'symbol-keyboard-space'; space.textContent = '␣'; preview.append(space); }
      else preview.append(picture(index.get(id)));
    }
  }
  function apply(next, action = 'replace', silent = false) {
    if (disposed) return;
    const text = serializeSymbolSequence(definition, next, params);
    sequence = next.slice(); redraw();
    if (!silent) onChange?.({ text, sequence: Object.freeze(sequence.slice()), opId: definition.opId, action });
  }
  for (const symbol of symbols) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'symbol-keyboard-key'; button.dataset.symbol = symbol.id;
    const baseText = symbol.subLabel || symbol.letter || '';
    const label = baseText ? baseText + (symbol.flagged ? (en ? ' · word end' : ' · 词尾旗标') : '') : (en ? 'Unassigned or unsupported symbol' : '未分配或未适配图符');
    button.setAttribute('aria-label', label); button.title = label; button.disabled = symbol.disabled;
    button.append(picture(symbol)); const caption = document.createElement('span'); caption.textContent = baseText || '—'; button.append(caption);
    button.addEventListener('click', () => apply([...sequence, symbol.id], 'append')); grid.append(button);
  }
  for (const [action, label, fn] of [
    ['space', en ? 'Word space' : '词间空格', () => apply([...sequence, '@space'], 'append')],
    ['undo', en ? 'Remove last' : '撤回一项', () => apply(sequence.slice(0, -1), 'undo')],
    ['clear', en ? 'Clear' : '清空', () => apply([], 'clear')],
  ]) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.dataset.action = action;
    if (action === 'space' && !['scoutStick', 'dancingMen'].includes(definition.opId) && !definition.supportsSpace) button.disabled = true;
    button.addEventListener('click', fn); tools.append(button);
  }
  return { root, setSequence: (values, { silent = false } = {}) => apply(values, 'replace', silent), getSequence: () => sequence.slice(),
    clear: () => apply([]), destroy() { disposed = true; root.remove(); sequence = []; } };
}
