import { tNv, getOp, opNameOf, paramLabel } from '../core.js';
import { writeClipboardText } from '../../ui/clipboard.js';
import { el, button } from './dom.js';
import { hexOf } from '../core/exec.js';
import { enterSurface } from '../../ui/expressiveMotion.js';
import { derivePorts } from '../core/ports.js';

function nodeDisplayName(opId) {
  if (!opId) return '';
  if (String(opId).startsWith('@')) return tNv('nv.work.' + String(opId).slice(1));
  const op = getOp(opId);
  return op ? opNameOf(op) : String(opId);
}

function portDisplayName(node, portName) {
  if (!portName) return '';
  if (portName.startsWith('param:')) {
    const key = portName.slice(6);
    const op = node && !String(node.opId).startsWith('@') ? getOp(node.opId) : null;
    const def = op?.params?.find(p => p.key === key);
    return def ? paramLabel(def) : key;
  }
  if (portName.startsWith('part:')) return `${tNv('nv.port.in')} ${Number(portName.slice(5)) + 1}`;
  const key = 'nv.port.' + portName;
  const localized = tNv(key);
  return localized === key ? portName : localized;
}

function formatErrorLine(error, graph) {
  if (error?.code === 'E_REQUIRED_PORT_UNCONNECTED' && error.detail?.node) {
    const node = graph?.nodes?.find(n => n.id === error.detail.node);
    const name = nodeDisplayName(node?.opId || error.detail.node);
    const port = portDisplayName(node, error.detail.port || 'in');
    return tNv('nv.work.errUnconnected', name, error.detail.node, port);
  }
  return error?.message || String(error || '');
}

function bytesToBase64(bytes) {
  let raw = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    raw += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(raw);
}

function tryDecodeUtf8(bytes) {
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) };
  } catch {
    return { ok: false, text: '' };
  }
}

export function createOutputPanel(host, { notify = () => {} } = {}) {
  const urls = new Set();
  function revoke() { for (const url of urls) URL.revokeObjectURL(url); urls.clear(); }
  function download(bytes, name, mime = 'application/octet-stream') {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime })); urls.add(url);
    const link = el('a', { href: url, download: name || 'output.bin' }); host.append(link); link.click(); link.remove();
  }
  function render(result, graph, selectedId) {
    revoke(); host.replaceChildren();
    if (!result) {
      host.append(el('p', { class: 'nv-empty', text: tNv('nv.work.noResult') }));
      enterSurface(host, 5, { duration: 155 });
      return;
    }
    if (result.errors?.length) {
      const errors = el('div', { class: 'nv-errors', role: 'alert' });
      for (const error of result.errors) errors.append(el('p', { text: formatErrorLine(error, graph) }));
      host.append(errors);
    }
    const records = Object.values(result.nodes || {}), usable = records.filter(record => result.outputs?.has(record.id));
    const picker = el('select', { class: 'nv-select nv-result-picker', 'data-nv': 'result-node', 'aria-label': tNv('nv.work.resultNode') });
    for (const record of usable) picker.append(el('option', { value: record.id, text: `${nodeDisplayName(record.opId)} (#${record.id})` }));
    if (!usable.length) { enterSurface(host, 6, { duration: 165 }); return; }
    picker.value = usable.some(r => r.id === selectedId) ? selectedId : (graph.nodes.find(n => n.opId === '@output' && result.outputs.has(n.id))?.id || usable.at(-1).id);
    const portPicker = el('select', { class: 'nv-select', 'data-nv': 'result-port', 'aria-label': paramLabel({ labelKey: 'ui.output.port' }) });
    const content = el('div', { class: 'nv-result-content' }); host.append(picker, portPicker, content);
    function show(animate = false) {
      revoke(); content.replaceChildren();
      const record = result.nodes[picker.value], produced = result.outputs.get(picker.value);
      const selectedNode = graph.nodes.find(n => n.id === picker.value);
      const table = derivePorts(selectedNode?.opId, { direction: selectedNode?.direction, params: selectedNode?.params });
      if (portPicker.dataset.node !== picker.value) {
        portPicker.replaceChildren(...Object.keys(produced || {}).filter(key => key !== 'files' && produced[key]).map(key => {
          const port = table?.outputs.find(p => p.name === key);
          return el('option', { value: key, text: port?.labelKey ? paramLabel(port) : key === 'out' ? tNv('nv.port.out') : port?.label || key });
        }));
        portPicker.dataset.node = picker.value;
      }
      const value = produced?.[portPicker.value];
      if (!value) return;
      const node = graph.nodes.find(n => n.id === picker.value), format = node?.opId === '@output' ? (node.params.format || 'text') : null;
      const rawBytes = value.type === 'bytes' ? value.bytes : new TextEncoder().encode(String(value.text ?? ''));
      let display = '';
      let formatNote = '';
      if (format === 'hex') {
        display = hexOf(rawBytes);
      } else if (format === 'base64') {
        display = bytesToBase64(rawBytes);
      } else if (format === 'text' && value.type === 'bytes') {
        const decoded = tryDecodeUtf8(value.bytes);
        if (decoded.ok) display = decoded.text;
        else { display = hexOf(value.bytes); formatNote = tNv('nv.work.nonUtf8HexHint'); }
      } else {
        display = value.type === 'bytes' ? hexOf(value.bytes) : String(value.text ?? '');
      }
      const metaText = `${tNv('nv.work.status.' + record.status)} · ${record.ms} ms${record.cached ? ' · ' + tNv('nv.work.cached') : ''}${formatNote ? ' · ' + formatNote : ''}`;
      content.append(el('p', { class: 'nv-result-meta nv-muted', text: metaText }));
      const out = el('textarea', { class: 'nv-result-text', readonly: true, 'data-nv': 'result-text', 'aria-label': tNv('nv.card.output'), rows: 8 });
      out.value = display.slice(0, 16000); content.append(out);
      if (display.length > 16000) content.append(button('full-output', 'nv.card.viewFull', 'unfold_more', () => { out.value = display; }));
      const downloadName = value.type === 'bytes'
        ? (produced.files?.files?.[0]?.name || value.files?.[0]?.name || 'output.bin')
        : 'output.txt';
      const downloadBytesPayload = value.type === 'bytes' ? value.bytes : new TextEncoder().encode(display);
      const actions = el('div', { class: 'nv-detail-actions' },
        button('copy-output', 'nv.work.copyOutput', 'content_copy', async () => { try { await writeClipboardText(display); notify(tNv('nv.work.copied')); } catch (e) { notify(e.message); } }),
        button('download-output', 'nv.work.download', 'download', () => download(downloadBytesPayload, downloadName)));
      content.append(actions);
      const existingFiles = produced.files?.files || value.files || [];
      const files = existingFiles.length
        ? existingFiles
        : (format === 'download' ? [{ name: downloadName, mime: value.type === 'bytes' ? 'application/octet-stream' : 'text/plain; charset=utf-8', bytes: rawBytes }] : []);
      for (const [index, file] of files.entries()) {
        const card = el('div', { class: 'nv-artifact', 'data-nv': 'artifact' }, el('span', { text: `${file.name} · ${file.bytes.length} B` }));
        const downloadFile = button('download-file', 'nv.work.download', 'download', () => download(file.bytes, file.name, file.mime));
        downloadFile.dataset.fileIndex = index; card.append(downloadFile);
        if (/^image\/(png|jpeg|gif|webp|bmp)$/.test(file.mime) && file.bytes.length < 4 * 1024 * 1024) {
          const url = URL.createObjectURL(new Blob([file.bytes], { type: file.mime })); urls.add(url);
          card.append(el('img', { src: url, alt: file.name, class: 'nv-artifact-image' }));
        }
        content.append(card);
      }
      if (animate) enterSurface(content, 5, { duration: 155 });
    }
    picker.addEventListener('change', () => show(true));
    portPicker.addEventListener('change', () => show(true)); show(false);
    enterSurface(host, 6, { duration: 165 });
  }
  return { render, download, destroy() { revoke(); host.replaceChildren(); } };
}
