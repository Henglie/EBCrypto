import {
  availableSymbols,
  supportsSpaceInput,
  spaceButtonLabel,
  serializeSymbolSequence,
  serializeEncodeSequence,
} from '../engine/domains/symbolAdapter.js';

export function createSymbolPicture(symbol, assetBase = document.baseURI) {
  if (!symbol) {
    const fallback = document.createElement('span');
    fallback.className = 'symbol-keyboard-glyph';
    fallback.textContent = '?';
    return fallback;
  }
  if (!symbol.src && symbol.glyphText) {
    const glyph = document.createElement('span');
    glyph.className = 'symbol-keyboard-glyph';
    glyph.textContent = symbol.glyphText;
    return glyph;
  }
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  img.loading = 'lazy';
  const url = new URL(symbol.src, assetBase);
  if (url.origin !== new URL(assetBase).origin) {
    throw new TypeError('Symbol images must use selected local assets');
  }
  img.src = url.href;
  if (symbol.region) {
    const [x, y, width, height] = symbol.region;
    const crop = document.createElement('span');
    crop.className = 'symbol-keyboard-crop';
    crop.style.width = width + 'px';
    crop.style.height = height + 'px';
    img.style.width = symbol.width + 'px';
    img.style.height = symbol.height + 'px';
    img.style.maxWidth = 'none';
    img.style.position = 'absolute';
    img.style.left = -x + 'px';
    img.style.top = -y + 'px';
    crop.append(img);
    return crop;
  }
  if (symbol.width) img.width = symbol.width;
  if (symbol.height) img.height = symbol.height;
  return img;
}

function keyCaptionText(definition, symbol) {
  if (definition.opId === 'dancingMen') return symbol.letter || '—';
  if (definition.opId === 'dcode-extras-2026-10/num-cistercian') return symbol.letter || '—';
  return symbol.subLabel || symbol.letter || '—';
}

function serializeForDir(definition, direction, sequence, params) {
  if (!sequence.length) return '';
  return direction === 'encode'
    ? serializeEncodeSequence(definition, sequence, params)
    : serializeSymbolSequence(definition, sequence, params);
}

/**
 * Renders the visual symbol keyboard, interactive token tray, and collapsible
 * read-only carrier preview. Pure UI view; caller owns execution and state.
 */
export function createSymbolKeyboard({
  definition,
  params = {},
  direction = 'decode',
  locale = 'zh',
  assetBase = document.baseURI,
  hideHints = false,
  onHideHintsChange,
  onAction,
  onChange,
}) {
  const en = locale === 'en';
  const isEncode = direction === 'encode';
  const root = document.createElement('section');
  root.className = 'symbol-keyboard';
  if (hideHints && !isEncode) root.classList.add('symbol-keyboard--hide-hints');
  root.setAttribute('aria-label', en ? 'Original symbol keyboard' : '原始图符键盘');

  // Top bar: concise guide + optional hide-hints toggle in decode mode
  const head = document.createElement('div');
  head.className = 'symbol-keyboard-head';
  const guide = document.createElement('p');
  guide.className = 'symbol-keyboard-note';
  guide.textContent = isEncode
    ? (en ? 'Click symbols to compose plaintext and encode live. Click any chip above to remove it.' : '点选图符拼出明文并即时编码；点击上方已选图符可单独删除。')
    : (en ? 'Click source symbols to compose ciphertext and decode live. Click any chip above to remove it.' : '点选原图拼出密文并即时解码；点击上方已选图符可单独删除。');
  head.append(guide);

  let hideChk = null;
  if (!isEncode) {
    const toggle = document.createElement('label');
    toggle.className = 'symbol-keyboard-toggle';
    hideChk = document.createElement('input');
    hideChk.type = 'checkbox';
    hideChk.checked = Boolean(hideHints);
    hideChk.addEventListener('change', () => {
      root.classList.toggle('symbol-keyboard--hide-hints', hideChk.checked);
      onHideHintsChange?.(hideChk.checked);
    });
    const span = document.createElement('span');
    span.textContent = en ? 'Hide letter hints' : '隐藏字母提示';
    toggle.append(hideChk, span);
    head.append(toggle);
  }
  root.append(head);

  // Interactive visual token tray
  const tray = document.createElement('div');
  tray.className = 'symbol-keyboard-tray';
  tray.setAttribute('aria-live', 'polite');
  tray.setAttribute('aria-label', en ? 'Selected symbol sequence' : '已选图符序列');
  root.append(tray);

  // Action toolbar (space/place separator, undo, clear)
  const tools = document.createElement('div');
  tools.className = 'symbol-keyboard-tools';
  const canSpace = supportsSpaceInput(definition, params, direction);
  const spLabel = spaceButtonLabel(definition, locale);
  const spaceBtn = document.createElement('button');
  spaceBtn.type = 'button';
  spaceBtn.className = 'symbol-keyboard-tool';
  spaceBtn.dataset.action = 'space';
  spaceBtn.textContent = spLabel;
  spaceBtn.disabled = !canSpace;

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'symbol-keyboard-tool';
  undoBtn.dataset.action = 'undo';
  undoBtn.textContent = en ? 'Undo last' : '撤回一项';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'symbol-keyboard-tool';
  clearBtn.dataset.action = 'clear';
  clearBtn.textContent = en ? 'Clear' : '清空';

  tools.append(spaceBtn, undoBtn, clearBtn);
  root.append(tools);

  // Symbol palette (grouped if definition.groups is present)
  const symbols = availableSymbols(definition, params, direction);
  const index = new Map(symbols.map(s => [s.id, s]));
  const palette = document.createElement('div');
  palette.className = 'symbol-keyboard-palette';

  function buildKeyButton(symbol) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'symbol-keyboard-key';
    if (symbol.flagged) button.classList.add('symbol-keyboard-key--flagged');
    button.dataset.symbol = symbol.id;
    const baseText = keyCaptionText(definition, symbol);
    const label = baseText && baseText !== '—'
      ? baseText + (symbol.flagged ? (en ? ' · word end' : ' · 词尾带旗') : '')
      : (en ? 'Unassigned or unsupported symbol' : '未分配或未适配图符');
    button.setAttribute('aria-label', label);
    button.title = label;
    button.disabled = Boolean(symbol.disabled);
    button.append(createSymbolPicture(symbol, assetBase));
    if (symbol.flagged) {
      const badge = document.createElement('span');
      badge.className = 'symbol-keyboard-flag-badge';
      badge.textContent = en ? 'Flag' : '词尾旗';
      button.append(badge);
    }
    const caption = document.createElement('span');
    caption.className = 'symbol-keyboard-caption';
    caption.textContent = baseText;
    button.append(caption);
    button.addEventListener('click', () => {
      if (disposed || button.disabled) return;
      if (onAction) onAction({ type: 'append', symbolId: symbol.id });
      else apply([...sequence, symbol.id], 'append');
    });
    return button;
  }

  if (Array.isArray(definition.groups) && definition.groups.length > 0) {
    for (const grp of definition.groups) {
      const groupSyms = symbols.filter(s => s.group === grp.id);
      if (!groupSyms.length) continue;
      const section = document.createElement('div');
      section.className = 'symbol-keyboard-group';
      section.dataset.group = grp.id;
      const titleEl = document.createElement('div');
      titleEl.className = 'symbol-keyboard-group-title';
      let titleText = en ? (grp.labelEn || grp.label) : grp.label;
      if (definition.opId === 'dancingMen' && grp.id === 'flagged' && params.flags === 'noflag') {
        titleText += en ? ' (disabled in no-flag mode)' : '（当前无旗标档已禁用）';
      }
      titleEl.textContent = titleText;
      const grid = document.createElement('div');
      grid.className = 'symbol-keyboard-grid';
      for (const s of groupSyms) grid.append(buildKeyButton(s));
      section.append(titleEl, grid);
      palette.append(section);
    }
    const ungrouped = symbols.filter(s => !s.group);
    if (ungrouped.length) {
      const grid = document.createElement('div');
      grid.className = 'symbol-keyboard-grid';
      for (const s of ungrouped) grid.append(buildKeyButton(s));
      palette.append(grid);
    }
  } else {
    const grid = document.createElement('div');
    grid.className = 'symbol-keyboard-grid';
    for (const s of symbols) grid.append(buildKeyButton(s));
    palette.append(grid);
  }
  root.append(palette);

  // Collapsible read-only carrier drawer (keeps legacy text carrier accessible without double-edit confusion)
  const carrierDetails = document.createElement('details');
  carrierDetails.className = 'symbol-keyboard-carrier';
  const carrierSummary = document.createElement('summary');
  carrierSummary.className = 'symbol-keyboard-carrier-summary';
  const carrierTitle = document.createElement('span');
  carrierTitle.textContent = isEncode
    ? (en ? 'Plaintext buffer preview' : '当前明文文本预览')
    : (en ? 'Compatible text carrier' : '兼容文本载体');
  const carrierMeta = document.createElement('span');
  carrierMeta.className = 'symbol-keyboard-carrier-meta';
  const copyCarrierBtn = document.createElement('button');
  copyCarrierBtn.type = 'button';
  copyCarrierBtn.className = 'symbol-keyboard-carrier-copy';
  copyCarrierBtn.dataset.action = 'copy-carrier';
  copyCarrierBtn.textContent = en ? 'Copy' : '复制';
  let carrierText = '';
  let copyTimer = null;
  copyCarrierBtn.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!carrierText) return;
    try {
      await navigator.clipboard?.writeText(carrierText);
      copyCarrierBtn.textContent = en ? 'Copied' : '已复制';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        if (!disposed) copyCarrierBtn.textContent = en ? 'Copy' : '复制';
      }, 1400);
    } catch {
      copyCarrierBtn.textContent = en ? 'Copy failed' : '复制失败';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        if (!disposed) copyCarrierBtn.textContent = en ? 'Copy' : '复制';
      }, 1400);
    }
  });
  carrierSummary.append(carrierTitle, carrierMeta, copyCarrierBtn);
  const carrierBody = document.createElement('div');
  carrierBody.className = 'symbol-keyboard-carrier-body';
  const carrierCode = document.createElement('pre');
  carrierCode.className = 'symbol-keyboard-carrier-code';
  carrierBody.append(carrierCode);
  const warningText = en ? definition.legacyWarningEn : definition.legacyWarning;
  if (warningText) {
    const warn = document.createElement('p');
    warn.className = 'symbol-keyboard-carrier-warn';
    warn.textContent = warningText;
    carrierBody.append(warn);
  }
  carrierDetails.append(carrierSummary, carrierBody);
  root.append(carrierDetails);

  // Source attribution
  if (definition.source?.url) {
    const credit = document.createElement('p');
    credit.className = 'symbol-keyboard-credit';
    credit.append(en
      ? (definition.renderMode === 'glyph-text' ? 'Source reference: ' : 'Original images: ')
      : (definition.renderMode === 'glyph-text' ? '符号表来源：' : '原图：'));
    const link = document.createElement('a');
    link.href = definition.source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'dCode.fr · CC-BY';
    credit.append(link);
    root.append(credit);
  }

  let sequence = [];
  let disposed = false;

  function updateCarrierDisplay(text) {
    carrierText = String(text ?? '');
    carrierCode.textContent = carrierText || (en ? '(empty)' : '（空）');
    carrierMeta.textContent = carrierText
      ? `${[...carrierText].length} ${en ? 'chars' : '字符'}`
      : (en ? 'empty' : '空');
    copyCarrierBtn.disabled = !carrierText;
  }

  function redrawTray() {
    tray.replaceChildren();
    undoBtn.disabled = sequence.length === 0;
    clearBtn.disabled = sequence.length === 0;
    if (!sequence.length) {
      const empty = document.createElement('span');
      empty.className = 'symbol-keyboard-empty';
      empty.textContent = en ? 'Click symbols below to build sequence' : '尚未点选图符 — 点击下方图符开始输入';
      tray.append(empty);
      return;
    }
    sequence.forEach((id, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'symbol-keyboard-chip';
      chip.dataset.index = String(idx);
      const delHint = en ? 'Click to remove' : '点击删除此项';
      if (id === '@space') {
        chip.classList.add('symbol-keyboard-chip--space');
        const sp = document.createElement('span');
        sp.className = 'symbol-keyboard-space';
        sp.textContent = definition.opId === 'babylonianNumerals' ? '×60' : '␣';
        chip.append(sp);
        chip.title = `${spLabel} · ${delHint}`;
        chip.setAttribute('aria-label', `${spLabel} (${delHint})`);
      } else {
        const sym = index.get(id);
        chip.append(createSymbolPicture(sym, assetBase));
        const name = sym ? keyCaptionText(definition, sym) : id;
        chip.title = `${name} · ${delHint}`;
        chip.setAttribute('aria-label', `${name} (${delHint})`);
      }
      const del = document.createElement('span');
      del.className = 'symbol-keyboard-chip-del';
      del.setAttribute('aria-hidden', 'true');
      del.textContent = '×';
      chip.append(del);
      chip.addEventListener('click', () => {
        if (disposed) return;
        if (onAction) onAction({ type: 'remove', index: idx });
        else apply(sequence.slice(0, idx).concat(sequence.slice(idx + 1)), 'remove');
      });
      tray.append(chip);
    });
  }

  function apply(next, action = 'replace', silent = false) {
    if (disposed) return;
    const text = serializeForDir(definition, direction, next, params);
    sequence = next.slice();
    redrawTray();
    updateCarrierDisplay(text);
    if (!silent) {
      onChange?.({ text, sequence: Object.freeze(sequence.slice()), opId: definition.opId, action });
    }
  }

  spaceBtn.addEventListener('click', () => {
    if (disposed || spaceBtn.disabled) return;
    if (onAction) onAction({ type: 'space' });
    else apply([...sequence, '@space'], 'append');
  });
  undoBtn.addEventListener('click', () => {
    if (disposed || undoBtn.disabled) return;
    if (onAction) onAction({ type: 'undo' });
    else apply(sequence.slice(0, -1), 'undo');
  });
  clearBtn.addEventListener('click', () => {
    if (disposed || clearBtn.disabled) return;
    if (onAction) onAction({ type: 'clear' });
    else apply([], 'clear');
  });

  redrawTray();
  updateCarrierDisplay('');

  return {
    root,
    setSequence(values, { silent = false, carrierText: explicitCarrier } = {}) {
      if (disposed) return;
      sequence = Array.isArray(values) ? values.slice() : [];
      redrawTray();
      const text = explicitCarrier !== undefined
        ? explicitCarrier
        : serializeForDir(definition, direction, sequence, params);
      updateCarrierDisplay(text);
      if (!silent) {
        onChange?.({ text, sequence: Object.freeze(sequence.slice()), opId: definition.opId, action: 'replace' });
      }
    },
    setCarrierText(text) {
      if (!disposed) updateCarrierDisplay(text);
    },
    setHideHints(val) {
      if (disposed) return;
      const next = Boolean(val);
      root.classList.toggle('symbol-keyboard--hide-hints', next && !isEncode);
      if (hideChk) hideChk.checked = next;
    },
    getSequence: () => sequence.slice(),
    clear() {
      if (onAction) onAction({ type: 'clear' });
      else apply([], 'clear');
    },
    destroy() {
      disposed = true;
      clearTimeout(copyTimer);
      root.remove();
      sequence = [];
    },
  };
}
