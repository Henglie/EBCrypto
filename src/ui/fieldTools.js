import { uiServices } from "../engine/uiServices.js";
import { attachEditorToolbar } from './editorToolbar.js';
import { openExpandModal } from './expandableInput.js';
import { icon } from './icons.js';
import { bytesToHex, b64ToBytes } from '../engine/domains/io.js';
import { parseProductDataUrl } from '../engine/domains/io.js';
import { checkLimit, isLimitError } from '../engine/domains/io.js';

export function attachFieldTools(area, label, { getEpoch = () => 0, acceptsBytes = false, getFileImport = () => acceptsBytes ? 'legacy' : 'text' } = {}) {
  const t = key => uiServices.t?.(key) || key;
  const changed = () => area.dispatchEvent(new Event('input', { bubbles: true }));
  // 手动编辑后框内文本才是事实，载入文件留下的真字节随即作废。
  area.addEventListener('input', () => { area._loadSeq = (area._loadSeq || 0) + 1; if (!area._settingBytes) { delete area._rawBytes; delete area._rawFileName; delete area._rawFileMime; } });
  const toolbar = attachEditorToolbar(area, { onChange: changed, exportName: `${area.id}.txt` });
  toolbar.classList.add('io-field-tools');
  const [, clear, ...secondary] = [...toolbar.children];
  const button = (glyph, key, action) => {
    const node = document.createElement('button'); node.type = 'button'; node.className = 'et-btn';
    node.title = node.ariaLabel = t(key); node.innerHTML = icon(glyph); node.addEventListener('click', action);
    return node;
  };
  const file = document.createElement('input'); file.type = 'file'; file.hidden = true;
  const paste = button('content_paste', 'ui.op.paste', async () => {
    const epoch = getEpoch(), seq = area._loadSeq = (area._loadSeq || 0) + 1;
    try {
      const text = await navigator.clipboard.readText();
      if (epoch !== getEpoch() || seq !== area._loadSeq || !area.isConnected) return;
      area.value = text; changed();
    } catch { if (epoch === getEpoch() && seq === area._loadSeq && area.isConnected) uiServices.toast?.(t('ui.toast.clipFail')); }
  });
  async function read(fileValue) {
    if (!fileValue) return;
    const epoch = getEpoch(), seq = area._loadSeq = (area._loadSeq || 0) + 1;
    try {
      const policy = getFileImport();
      const bytes = await fileValue.arrayBuffer();
      if (epoch !== getEpoch() || seq !== area._loadSeq || !area.isConnected) return;
      let text = null;
      try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
      catch (error) { if (policy === 'text' || (!acceptsBytes && policy === 'legacy')) throw error; }
      const raw = new Uint8Array(bytes);
      let useBytes = policy === 'bytes' || (policy === 'legacy' && text === null);
      if (policy === 'image') {
        const validImage = async value => {
          let image;
          try {
            image = await createImageBitmap(new Blob([value]));
            checkLimit({ scope: 'stegoImage.canvasPixels', actual: image.width * image.height, soft: 16 * 1024 * 1024, hard: 64 * 1024 * 1024, params: {}, label: 'Image pixels', unit: ' pixels' });
            return true;
          } catch (error) { if (isLimitError(error)) throw error; return false; }
          finally { image?.close(); }
        };
        useBytes = await validImage(raw);
        if (!useBytes) {
          let encoded = null;
          if (text !== null) try {
            const source = text.trim(), hex = source.replace(/\s+/g, '');
            encoded = /^[0-9a-f]+$/i.test(hex) && hex.length >= 8 && hex.length % 2 === 0
              ? Uint8Array.from(hex.match(/../g), part => parseInt(part, 16))
              : source.startsWith('data:') ? parseProductDataUrl(source).bytes : b64ToBytes(source.replace(/\s+/g, ''));
          } catch {}
          if (!encoded || !await validImage(encoded)) throw new Error('Invalid image file or encoded image text / 图像或图像编码文本无效');
        }
      }
      if (epoch !== getEpoch() || seq !== area._loadSeq || !area.isConnected) return;
      if (!useBytes) { if (text === null) throw new Error('Invalid UTF-8 / UTF-8 文本无效'); area.value = text; changed(); return; }
      // Preserve bytes even for a UTF-8 file. Text/hex here is only its editor display.
      area._settingBytes = true;
      try { area.value = text !== null ? text : bytesToHex(raw); area._rawBytes = raw; area._rawFileName = fileValue.name; area._rawFileMime = fileValue.type || 'application/octet-stream'; changed(); }
      finally { area._settingBytes = false; }
    } catch (error) { if (epoch === getEpoch() && seq === area._loadSeq && area.isConnected) uiServices.toast?.(error.message); }
    finally { file.value = ''; }
  }
  file.addEventListener('change', () => read(file.files?.[0]));
  area.addEventListener('dragover', event => event.preventDefault());
  area.addEventListener('drop', event => { event.preventDefault(); event.stopPropagation(); read(event.dataTransfer?.files?.[0]); });
  const more = document.createElement('details'); more.className = 'io-tools-more';
  const summary = document.createElement('summary'); summary.className = 'et-btn';
  summary.title = summary.ariaLabel = t('ui.topbar.more'); summary.innerHTML = icon('expand_more');
  const extra = document.createElement('div'); extra.className = 'io-tools-extra'; extra.append(...secondary);
  more.append(summary, extra);
  more.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); more.open = false; summary.focus(); } });
  extra.addEventListener('click', () => { more.open = false; summary.focus({ preventScroll: true }); });
  const expand = button('open_in_full', 'ui.expand.title', () => {
    const epoch = getEpoch(), seq = area._loadSeq || 0;
    openExpandModal(area.value, value => {
      if (epoch !== getEpoch() || seq !== (area._loadSeq || 0) || !area.isConnected) return;
      if (value === area.value) return;
      area.value = value; changed();
    }, { modalTitle: label, cancelLabel: t('ui.expand.cancel'), saveLabel: t('ui.expand.save'), closeOnClear: true });
  });
  toolbar.replaceChildren(paste, clear, button('cloud_upload', 'ui.op.pickFile', () => file.click()), expand, more, file);
  return toolbar;
}
