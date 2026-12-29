import { createInspector } from './inspector.js';
import { tNv, getOp, opNameOf } from '../core.js';
import { allowedDirectionsOf } from '../core/runtime.js';
import { operationActionLabelKey } from '../../core/operationMetadata.js';
import { t } from '../../i18n/index.js';
import { el, button, labeled } from './dom.js';
import { enterSurface } from '../../ui/expressiveMotion.js';

export const sourceName = id => tNv('nv.work.' + id.replace('@', ''));
export function helperSpec(node) {
  const select = (key, values, fallback) => ({ key, type: 'select', label: tNv('nv.work.' + key), default: fallback,
    options: values.map(value => ({ value, label: tNv('nv.work.' + value) })) });
  const params = node.opId === '@codec' ? [select('mode', ['utf8-to-bytes','bytes-to-utf8','hex-to-bytes','bytes-to-hex','base64-to-bytes','bytes-to-base64'], 'utf8-to-bytes')]
    : node.opId === '@file' ? [{ key: 'name', type: 'text', label: tNv('nv.work.fileName'), default: '' }, { key: 'index', type: 'number', label: tNv('nv.work.fileIndex'), min: 0, default: 0 }]
    : node.opId === '@join' ? [select('kind', ['text','bytes'], 'text'), { key: 'count', type: 'number', label: tNv('nv.work.parts'), min: 2, max: 32, default: 2 }, { key: 'separator', type: 'text', label: tNv('nv.work.separator'), default: '' }]
    : node.opId === '@select' ? [{ key: 'path', type: 'text', label: tNv('nv.work.jsonPath'), default: '', placeholder: '/publicKey' }]
    : node.opId === '@output' ? [select('format', ['text','hex','base64','download'], 'text')] : [];
  return { id: node.opId, name: sourceName(node.opId), params };
}

export function createWorkspaceInspector(host, node, { graph, update, remove, toggleDisabled, collapse, error } = {}) {
  let disposed = false;
  host.replaceChildren();
  if (!node) {
    host.append(el('p', { class: 'nv-empty', text: tNv('nv.work.selectNode') }));
    enterSurface(host, 5, { duration: 155 });
    return { destroy() {} };
  }
  const op = node.opId.startsWith('@') ? helperSpec(node) : getOp(node.opId);
  const header = el('div', { class: 'nv-detail-head' },
    el('h3', { class: 'nv-detail-title', text: node.opId.startsWith('@') ? sourceName(node.opId) : opNameOf(op) }),
    el('span', { class: 'nv-detail-id', text: '#' + node.id }));
  host.append(header);
  const actions = el('div', { class: 'nv-detail-actions' });
  if (!['@input','@const','@note','@output'].includes(node.opId)) {
    const dis = button('disable', node.disabled ? 'nv.work.enableShort' : 'nv.work.disableShort', 'block', toggleDisabled);
    dis.title = dis.ariaLabel = tNv(node.disabled ? 'nv.work.enable' : 'nv.work.disable');
    if (node.disabled) dis.setAttribute('aria-pressed', 'true');
    actions.append(dis);
  }
  if (node.opId !== '@note') {
    const col = button('collapse', node.collapsed ? 'nv.work.expandShort' : 'nv.work.collapseShort', node.collapsed ? 'unfold_more' : 'unfold_less', collapse);
    col.title = col.ariaLabel = tNv('nv.work.collapseNode');
    actions.append(col);
  }
  const del = button('remove-node', 'nv.work.deleteShort', 'delete', remove);
  del.classList.add('nv-danger-btn');
  del.title = del.ariaLabel = tNv('nv.work.delete');
  actions.append(del);
  host.append(actions);
  if (node.opId === '@note') {
    const note = el('textarea', { class: 'nv-textarea', 'data-nv': 'note-value', rows: 7 }); note.value = node.note || '';
    note.addEventListener('input', () => update({ note: note.value })); host.append(labeled('nv.work.note', note));
    enterSurface(host, 6, { duration: 165 });
    return { destroy() { disposed = true; } };
  }
  if (node.opId === '@input' || node.opId === '@const') {
    const kind = el('select', { class: 'nv-select', 'data-nv': 'source-kind' });
    for (const value of node.opId === '@input' ? ['text','hex','base64','file'] : ['text','hex','base64']) kind.append(el('option', { value, text: tNv('nv.work.' + (value === 'file' ? 'localFile' : value)) }));
    kind.value = node.params.kind || 'text';
    const content = el('div', { class: 'nv-source-content' });
    let current = { ...node.params }, fileSequence = 0;
    const secret = el('input', { type: 'checkbox', 'data-nv': 'source-sensitive' }); secret.checked = !!current.sensitive;
    secret.addEventListener('change', () => { current = { ...current, sensitive: secret.checked }; update({ params: current }); });
    function renderSource(animate = false) {
      content.replaceChildren();
      if (kind.value === 'file') {
        const file = el('input', { type: 'file', 'data-nv': 'source-file' });
        const description = el('p', { class: 'nv-muted', text: current.value?.name ? `${current.value.name} · ${current.value.bytes?.length || 0} B` : tNv('nv.work.chooseFile') });
        file.addEventListener('change', async () => {
          const selected = file.files?.[0]; if (!selected) return;
          const sequence = ++fileSequence;
          try {
            const bytes = new Uint8Array(await selected.arrayBuffer());
            if (disposed || kind.value !== 'file' || sequence !== fileSequence) return;
            current = { ...current, kind: 'file', value: { name: selected.name, mime: selected.type, bytes } };
            update({ params: current }); description.textContent = `${selected.name} · ${bytes.length} B`;
          } catch (e) { error(e); }
        });
        content.append(labeled('nv.work.chooseFile', file), description);
      } else {
        const input = el('textarea', { class: 'nv-textarea', 'data-nv': 'source-value', rows: 7, spellcheck: false });
        input.value = typeof current.value === 'string' ? current.value : '';
        input.addEventListener('input', () => { current = { ...current, kind: kind.value, value: input.value }; update({ params: current }); });
        content.append(labeled('nv.work.value', input));
      }
      if (animate) enterSurface(content, 5, { duration: 155 });
    }
    kind.addEventListener('change', () => { fileSequence++; current = { ...current, kind: kind.value, value: typeof current.value === 'string' && kind.value !== 'file' ? current.value : '' }; update({ params: current }); renderSource(true); });
    host.append(labeled('nv.work.kind', kind), el('label', { class: 'nv-secret-toggle' }, secret, tNv('nv.work.secretInput')), content); renderSource(false);
    enterSurface(host, 6, { duration: 165 });
    return { destroy() { disposed = true; } };
  }
  if (!op) { host.append(el('p', { role: 'alert', text: tNv('nv.work.unavailable') })); return { destroy() {} }; }
  const directions = allowedDirectionsOf(op);
  if (directions.length > 1) {
    const direction = el('select', { class: 'nv-select', 'data-nv': 'direction' });
    for (const value of directions) {
      const key = operationActionLabelKey(op, value, node.params);
      direction.append(el('option', { value, text: key ? t(key) : tNv('nv.card.' + value) }));
    }
    direction.value = node.direction;
    direction.addEventListener('change', () => update({ direction: direction.value })); host.append(labeled('nv.card.direction', direction));
  }
  const promoted = [...new Set([...(node.promoted || []), ...graph.edges.filter(e => e.to.node === node.id && e.to.port.startsWith('param:')).map(e => e.to.port.slice(6))])];
  const inspector = createInspector(op, {
    values: node.params, promoted,
    hideHeader: true,
    contextKey: () => `${node.id}/${node.direction}`,
    onChange: params => update({ params }),
    onPromote: keys => update({ promoted: keys }),
  });
  if (node.opId.startsWith('@')) inspector.el.querySelectorAll('[data-nv=insp-promote]').forEach(control => control.remove());
  for (const edge of graph.edges.filter(e => e.to.node === node.id && e.to.port.startsWith('param:'))) {
    const key = edge.to.port.slice(6);
    const row = [...inspector.el.querySelectorAll('[data-nv=insp-param]')].find(r => r.dataset.key === key);
    if (row) {
      row.querySelectorAll('input,textarea,select,button').forEach(control => { control.disabled = true; });
      row.append(el('small', { class: 'nv-muted', text: tNv('nv.work.connected', edge.from.node) }));
    }
  }
  host.append(inspector.el);
  enterSurface(host, 6, { duration: 165 });
  return { ...inspector, destroy() { disposed = true; } };
}
