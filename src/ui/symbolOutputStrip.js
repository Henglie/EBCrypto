import { findSymbolDefinition, resolveOutputSymbols } from '../core/symbolInputController.js';
import { createSymbolPicture } from './symbolKeyboard.js';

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

function loadLocalImage(src, assetBase) {
  const url = new URL(src, assetBase);
  if (url.origin !== new URL(assetBase).origin) {
    return Promise.reject(new TypeError('Symbol images must use local assets'));
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load symbol asset: ' + src));
    img.src = url.href;
  });
}

/**
 * Stitches resolved pictorial output items onto an offscreen Canvas 100% offline.
 * Handles standalone PNGs, cropped sprite-sheet regions (e.g. Samurai chart),
 * glyph-text tiles, word spaces, line breaks, and raw passthrough text.
 */
export async function renderSymbolsToCanvas(items, {
  assetBase = document.baseURI,
  scale = 2,
  padding = 16,
  gap = 6,
  rowGap = 12,
  spaceWidth = 24,
  maxRowWidth = 760,
  bgColor = '#ffffff',
} = {}) {
  const uniqueSrcs = new Set();
  for (const item of items) {
    if (item.kind === 'symbol' && item.symbol?.src) uniqueSrcs.add(item.symbol.src);
  }
  const imgMap = new Map();
  await Promise.all([...uniqueSrcs].map(async (src) => {
    const img = await loadLocalImage(src, assetBase);
    imgMap.set(src, img);
  }));

  // Measure and lay out into rows
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const GLYPH_FONT = '22px "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", system-ui, sans-serif';
  const RAW_FONT = '16px ui-monospace, "Cascadia Code", Consolas, monospace';

  const rows = [[]];
  let curWidth = 0;

  const pushNewRow = () => {
    rows.push([]);
    curWidth = 0;
  };

  for (const item of items) {
    if (item.kind === 'newline') {
      pushNewRow();
      continue;
    }
    let cell;
    if (item.kind === 'space') {
      cell = { kind: 'space', w: spaceWidth, h: 36 };
    } else if (item.kind === 'raw') {
      mCtx.font = RAW_FONT;
      const w = Math.max(12, Math.ceil(mCtx.measureText(item.text).width) + 8);
      cell = { kind: 'raw', text: item.text, w, h: 36 };
    } else {
      const sym = item.symbol;
      if (sym?.src && imgMap.has(sym.src)) {
        const img = imgMap.get(sym.src);
        if (Array.isArray(sym.region) && sym.region.length === 4) {
          const [sx, sy, sw, sh] = sym.region;
          cell = { kind: 'sprite', img, sx, sy, sw, sh, w: sw, h: sh };
        } else {
          const w = sym.width || img.naturalWidth || 36;
          const h = sym.height || img.naturalHeight || 36;
          cell = { kind: 'image', img, w, h };
        }
      } else {
        const text = sym?.glyphText || sym?.token || sym?.letter || '?';
        mCtx.font = GLYPH_FONT;
        const tw = Math.ceil(mCtx.measureText(text).width);
        cell = { kind: 'glyph', text, w: Math.max(38, tw + 16), h: 40 };
      }
    }

    const activeRow = rows[rows.length - 1];
    const addW = activeRow.length ? gap + cell.w : cell.w;
    if (activeRow.length && curWidth + addW > maxRowWidth) {
      pushNewRow();
    }
    const targetRow = rows[rows.length - 1];
    curWidth += targetRow.length ? gap + cell.w : cell.w;
    targetRow.push(cell);
  }

  const rowMetrics = rows.map(row => {
    const w = row.reduce((acc, c, idx) => acc + c.w + (idx ? gap : 0), 0);
    const h = row.reduce((acc, c) => Math.max(acc, c.h), 36);
    return { row, w, h };
  });

  const contentW = Math.max(120, ...rowMetrics.map(r => r.w));
  const contentH = rowMetrics.reduce((acc, r, idx) => acc + r.h + (idx ? rowGap : 0), 0);
  const width = contentW + padding * 2;
  const height = contentH + padding * 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Clean opaque white canvas background so exported PNG is readable on dark & light viewers
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  let y = padding;
  for (const { row, h } of rowMetrics) {
    let x = padding;
    for (const cell of row) {
      const cy = y + Math.round((h - cell.h) / 2);
      if (cell.kind === 'sprite') {
        ctx.drawImage(cell.img, cell.sx, cell.sy, cell.sw, cell.sh, x, cy, cell.w, cell.h);
      } else if (cell.kind === 'image') {
        ctx.drawImage(cell.img, x, cy, cell.w, cell.h);
      } else if (cell.kind === 'glyph') {
        ctx.fillStyle = '#faf6f5';
        ctx.strokeStyle = '#d8c2bd';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x + 0.5, cy + 0.5, cell.w - 1, cell.h - 1, 6);
        else ctx.rect(x + 0.5, cy + 0.5, cell.w - 1, cell.h - 1);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#231918';
        ctx.font = GLYPH_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cell.text, x + cell.w / 2, cy + cell.h / 2 + 1);
      } else if (cell.kind === 'raw') {
        ctx.fillStyle = '#534340';
        ctx.font = RAW_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cell.text, x + cell.w / 2, y + h / 2);
      }
      x += cell.w + gap;
    }
    y += h + rowGap;
  }

  return { canvas, width, height };
}

function setCarrierLabel(outputTextarea, active, locale = 'zh') {
  if (!outputTextarea) return;
  const frame = outputTextarea.closest('.io-editor-frame');
  const title = frame?.querySelector('.io-pane-title');
  const titleEl = title?.querySelector('.io-count-label') || title;
  if (active) {
    outputTextarea.dataset.symbolCarrier = 'true';
    if (titleEl) {
      if (titleEl.dataset.origPaneTitle === undefined) {
        titleEl.dataset.origPaneTitle = titleEl.textContent || '';
      }
      titleEl.textContent = locale === 'en' ? 'Compatible Text Carrier' : '兼容文本载体';
    }
  } else {
    delete outputTextarea.dataset.symbolCarrier;
    if (titleEl && titleEl.dataset.origPaneTitle !== undefined) {
      titleEl.textContent = titleEl.dataset.origPaneTitle;
      delete titleEl.dataset.origPaneTitle;
    }
  }
}

export function clearSymbolOutputStrip(container, outputTextarea = null) {
  if (container) {
    for (const node of container.querySelectorAll(':scope > .symbol-output-strip')) {
      node.remove();
    }
  }
  setCarrierLabel(outputTextarea, false);
}

/**
 * Renders the visual symbol output strip inside `container` (e.g. `#ioOutMedia`)
 * with offline Canvas PNG export and clipboard image copy.
 */
export function renderSymbolOutputStrip({
  container,
  opId,
  direction = 'encode',
  outputText = '',
  params = {},
  plaintextInput = '',
  locale = 'zh',
  assetBase = document.baseURI,
  outputTextarea = null,
  forceVisual = false,
} = {}) {
  clearSymbolOutputStrip(container, outputTextarea);
  if (!container || !opId) return null;
  const definition = findSymbolDefinition(opId);
  if (!definition) return null;

  const isVisualDir = forceVisual || direction === 'encode' || direction === 'run';
  if (!isVisualDir || !String(outputText ?? '').trim()) return null;

  const resolved = resolveOutputSymbols(definition, outputText, params, plaintextInput);
  if (!resolved.hasVisuals) return null;

  ensureSymbolKeyboardStylesheet();
  const en = locale === 'en';
  const strip = document.createElement('section');
  strip.className = 'symbol-output-strip';
  strip.setAttribute('aria-label', en ? 'Original symbol output' : '原始图符输出');

  const header = document.createElement('div');
  header.className = 'symbol-output-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'symbol-output-title-wrap';
  const title = document.createElement('strong');
  title.className = 'symbol-output-title';
  title.textContent = en ? 'Original Symbol Output' : '原始图符输出';
  const count = document.createElement('span');
  count.className = 'symbol-output-count';
  count.textContent = en ? `${resolved.symbolCount} symbols` : `${resolved.symbolCount} 个图符`;
  titleWrap.append(title, count);

  const actions = document.createElement('div');
  actions.className = 'symbol-output-actions';

  const statusEl = document.createElement('span');
  statusEl.className = 'symbol-output-status';
  statusEl.setAttribute('aria-live', 'polite');

  let statusTimer = null;
  const setStatus = (msg) => {
    statusEl.textContent = msg;
    clearTimeout(statusTimer);
    if (msg) {
      statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 2400);
    }
  };

  const exportBtn = document.createElement('button');
  exportBtn.type = 'button';
  exportBtn.className = 'symbol-output-btn';
  exportBtn.dataset.action = 'export-png';
  exportBtn.textContent = en ? 'Export PNG' : '导出 PNG';
  exportBtn.addEventListener('click', async () => {
    exportBtn.disabled = true;
    try {
      const { canvas } = await renderSymbolsToCanvas(resolved.items, { assetBase });
      const blob = await new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${String(opId).replace(/[^a-zA-Z0-9_-]+/g, '_')}-symbols.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(en ? 'PNG exported' : '已导出 PNG');
    } catch {
      setStatus(en ? 'PNG export failed' : '导出 PNG 失败');
    } finally {
      exportBtn.disabled = false;
    }
  });

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'symbol-output-btn';
  copyBtn.dataset.action = 'copy-png';
  copyBtn.textContent = en ? 'Copy Image' : '复制图片';
  copyBtn.addEventListener('click', async () => {
    copyBtn.disabled = true;
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        throw new Error('Clipboard image API unavailable');
      }
      const { canvas } = await renderSymbolsToCanvas(resolved.items, { assetBase });
      const blob = await new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setStatus(en ? 'Image copied' : '已复制图片');
    } catch {
      setStatus(en ? 'Image copy unavailable; use Export PNG' : '当前环境不支持复制图片，请用导出 PNG');
    } finally {
      copyBtn.disabled = false;
    }
  });

  actions.append(statusEl, exportBtn, copyBtn);
  header.append(titleWrap, actions);

  const stage = document.createElement('div');
  stage.className = 'symbol-output-visual';
  for (const item of resolved.items) {
    if (item.kind === 'newline') {
      const br = document.createElement('span');
      br.className = 'symbol-output-break';
      br.setAttribute('aria-hidden', 'true');
      stage.append(br);
    } else if (item.kind === 'space') {
      const sp = document.createElement('span');
      sp.className = 'symbol-output-space';
      sp.setAttribute('aria-hidden', 'true');
      stage.append(sp);
    } else if (item.kind === 'raw') {
      const raw = document.createElement('span');
      raw.className = 'symbol-output-raw';
      raw.textContent = item.text;
      stage.append(raw);
    } else if (item.kind === 'symbol') {
      const tile = document.createElement('span');
      tile.className = 'symbol-output-tile';
      const label = [item.symbol.letter, item.symbol.token].filter(Boolean).join(' · ');
      if (label) tile.title = label;
      tile.append(createSymbolPicture(item.symbol, assetBase));
      stage.append(tile);
    }
  }

  const note = document.createElement('p');
  note.className = 'symbol-output-note';
  note.textContent = en
    ? 'The text box keeps the compatible text carrier for copying, chaining, or swapping back to decode.'
    : '文本框内同步保留兼容文本载体（可用于复制、配方链传递或点 ⇅ 输出→输入 回填解码）。';

  strip.append(header, stage, note);
  container.prepend(strip);
  setCarrierLabel(outputTextarea, true, locale);

  return {
    element: strip,
    resolved,
    destroy() {
      clearTimeout(statusTimer);
      clearSymbolOutputStrip(container, outputTextarea);
    },
  };
}
