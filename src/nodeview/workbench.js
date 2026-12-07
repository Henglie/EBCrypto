import * as registry from '../core/registry.js';
import { getLocale } from '../i18n/index.js';
import { listPlugins, exportConfig, onPluginsChange } from '../plugin/pluginHost.js';
import { writeClipboardText } from '../ui/clipboard.js';
import { icon } from '../ui/icons.js';
import { configureRegistry, createNode, emptyGraph, normalizeGraph, validateGraph, importGraphJSON, exportGraphJSON, shareGraph, parseShare } from './core/index.js';
import { loadGraphOps, loadNodeOp } from './core/loader.js';
import { decodeValues } from './core/values.js';
import { initNodeView, setNodeLang, getNodeLang, tNv, opNameOf, paramLabel, invalidateSearchIndex } from './core.js';
import { createCanvas } from './ui/canvas.js';
import { createLibrary } from './ui/library.js';
import { createWorkspaceInspector, sourceName } from './ui/workspaceInspector.js';
import { createOutputPanel } from './ui/outputPanel.js';
import { el, button } from './ui/dom.js';
import { derivePorts } from './core/ports.js';
import { createGraphRunner } from './workerClient.js';
import { createWorkspaceStore, workspaceIdFromHash, sanitizeWorkspaceGraph, WORKSPACE_FORMAT, workspaceWriterId } from './workspaceStore.js';
import { flowToGraph, graphToFlow } from './flowBridge.js';

configureRegistry(registry);
const snapshots = new WeakMap();
let sideIdSeq = 0;
let styles;
function ensureStyles() {
  if (!styles) styles = Promise.all(['nodeview.css','nodeview-ui.css','workbench.css'].map(file => new Promise((resolve, reject) => {
    const url = new URL(file, import.meta.url).href;
    let link = [...document.querySelectorAll('link[rel=stylesheet]')].find(n => n.href === url);
    if (link?.sheet) { resolve(); return; }
    if (link && link.dataset.nvLoading !== 'true') { link.remove(); link = null; }
    const fresh = !link;
    if (fresh) { link = el('link', { rel: 'stylesheet', href: url }); link.dataset.nvLoading = 'true'; }
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', () => { link.remove(); reject(new Error('Stylesheet unavailable: ' + file)); }, { once: true });
    if (fresh) document.head.append(link);
  }))).catch(error => { styles = null; throw error; });
  return styles;
}
function pluginSources() {
  const config = exportConfig(), result = {};
  for (const plugin of listPlugins()) {
    const source = config.sources[plugin.id] || (plugin.id === 'dcode-extras-2026-10' ? new URL('../../addons/dcode-extras-2026-10/index.js', import.meta.url).href : null);
    if (!source) continue;
    const url = new URL(source, new URL('../plugin/', import.meta.url));
    if (url.origin === location.origin) result[plugin.id] = url.href;
  }
  return result;
}

export async function mountNodeView(host, options = {}) {
  const { signal } = options;
  if (signal?.aborted) return null;
  // The host's legacy language hint must never change the application's locale.
  const lang = getLocale() || options.lang || 'zh';
  await Promise.all([initNodeView(lang), ensureStyles()]);
  await setNodeLang(lang);
  if (signal?.aborted) return null;
  const workspaceId = options.workspaceId || workspaceIdFromHash(), store = createWorkspaceStore(workspaceId);
  let record = null, storageError = null;
  try { record = await store.read(); } catch (error) { storageError = error; }
  const snapshotRevision = options.graph && snapshots.get(options.graph);
  let initial = options.graph && !(snapshotRevision != null && record?.revision > snapshotRevision && record.writerId !== workspaceWriterId) ? options.graph : record?.graph;
  let origin = options.flowOrigin || record?.flowOrigin || null;
  const share = new URLSearchParams(location.hash.split('?')[1] || '').get('graph');
  if (share) {
    if (share.length > 128000) throw new Error(tNv('nv.work.shareTooLarge'));
    let parsed = parseShare(share, { checkRequired: false });
    if (parsed.graph) { await loadGraphOps(parsed.graph, pluginSources()); parsed = parseShare(share, { checkRequired: false }); }
    if (!parsed.ok) throw new Error(parsed.errors.map(e => e.message).join('\n'));
    initial = parsed.graph;
  }
  if ((!initial || options.preferFlow) && options.flow?.nodes) {
    const converted = await flowToGraph(options.flow, { sources: pluginSources() });
    if (!converted.ok) throw new Error(converted.reason);
    initial = converted.graph; origin = converted.origin;
  }
  initial ||= emptyGraph();
  await loadGraphOps(initial, pluginSources());
  if (signal?.aborted) return null;
  const normalized = normalizeGraph(initial).graph;
  const structural = validateGraph(normalized, { checkRequired: false });
  if (!structural.ok) throw new Error(structural.errors.map(e => `${e.path}: ${e.message}`).join('\n'));

  let canvas, library, inspector, selectedId = null, lastResult = null, destroyed = false, epoch = 0;
  let saveTimer, dirty = false, conflict = false, version = 0, searchRequest = null, lastSavedVersion = 0;
  const runner = createGraphRunner({ sources: pluginSources });
  const isEn = () => getNodeLang() === 'en';
  const chromeLabel = (zh, en) => (isEn() ? en : zh);
  const root = el('section', { class: 'nv-app nv-workbench', 'aria-label': tNv('nv.work.title'), 'data-panel': 'canvas', 'data-inspector': 'collapsed' });
  const bar = el('div', { class: 'nv-toolbar', role: 'toolbar', 'aria-label': tNv('nv.work.actions') });
  const status = el('span', { class: 'nv-status', role: 'status', 'aria-live': 'polite' });
  const footer = el('div', { class: 'nv-footer' }, status);
  let errorPinned = false;
  const notify = (message, { preserveError = false } = {}) => {
    if (destroyed) return;
    if (preserveError && errorPinned) return;
    errorPinned = false;
    status.dataset.state = '';
    footer.dataset.state = '';
    status.setAttribute('role', 'status');
    status.textContent = message || '';
    footer.hidden = !message;
  };
  const showError = error => {
    if (destroyed) return;
    errorPinned = true;
    const msg = error?.message || String(error);
    status.dataset.state = 'error';
    footer.dataset.state = 'error';
    status.setAttribute('role', 'alert');
    status.textContent = msg;
    footer.hidden = false;
  };
  const guard = fn => async event => { try { await fn(event); } catch (error) { showError(error); } };
  const runButton = button('run', 'nv.work.run', 'play_arrow', guard(() => run()));
  const cancelButton = button('cancel', 'nv.work.cancel', 'stop', () => cancel());
  cancelButton.disabled = true;
  cancelButton.hidden = true;
  const undo = button('undo', 'nv.work.undo', 'undo', () => canvas.undo());
  const redo = button('redo', 'nv.work.redo', 'redo', () => canvas.redo());
  const addInputBtn = button('add-input', 'nv.work.input', 'input', guard(() => addNode('@input')));
  const addOutputBtn = button('add-output', 'nv.work.output', 'output', guard(() => addNode('@output')));
  const specialLabel = chromeLabel('辅助节点', 'Special');
  const add = el('select', { class: 'nv-select nv-add-select', 'data-nv': 'add-special', 'aria-label': specialLabel, title: specialLabel }, el('option', { value: '', text: specialLabel }));
  for (const id of ['@input','@output','@const','@codec','@file','@join','@select','@note']) add.append(el('option', { value: id, text: sourceName(id) }));
  add.addEventListener('change', guard(async () => { const id = add.value; add.value = ''; if (id) await addNode(id); }));
  const more = el('select', { class: 'nv-select nv-more', 'data-nv': 'actions', 'aria-label': tNv('nv.work.more'), title: tNv('nv.work.more') });
  const actionNames = ['save','import','export','share','layout','fit','clone','copy','paste','delete','group','clear','reload'];
  more.append(el('option', { value: '', text: tNv('nv.work.more') }));
  for (const action of actionNames) more.append(el('option', { value: action, text: tNv('nv.work.' + action) }));
  more.addEventListener('change', guard(async () => { const action = more.value; more.value = ''; await act(action); }));

  const TOOLBAR_COLLAPSE_KEY = 'ebctf-nv-toolbar-collapsed';
  const readToolbarCollapsed = () => {
    try {
      const saved = sessionStorage.getItem(TOOLBAR_COLLAPSE_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch { /* ignore */ }
    return typeof window !== 'undefined' && window.innerWidth < 720;
  };
  let toolbarCollapsed = readToolbarCollapsed();
  const toggleToolbarIcon = el('span', { class: 'msym', 'aria-hidden': 'true' });
  const toggleToolbarBtn = el('button', {
    type: 'button',
    class: 'nv-tool-btn nv-toolbar-toggle',
    'data-nv-act': 'toggle-toolbar',
    'aria-expanded': String(!toolbarCollapsed),
    onclick: () => setToolbarCollapsed(!toolbarCollapsed, true),
  }, toggleToolbarIcon);
  function setToolbarCollapsed(collapsed, persist = false) {
    toolbarCollapsed = Boolean(collapsed);
    bar.classList.toggle('is-collapsed', toolbarCollapsed);
    toggleToolbarBtn.setAttribute('aria-expanded', String(!toolbarCollapsed));
    const lbl = toolbarCollapsed
      ? chromeLabel('展开工具栏', 'Expand toolbar')
      : chromeLabel('收起工具栏', 'Collapse toolbar');
    toggleToolbarBtn.title = lbl;
    toggleToolbarBtn.setAttribute('aria-label', lbl);
    toggleToolbarIcon.innerHTML = icon(toolbarCollapsed ? 'chevron_right' : 'chevron_left');
    if (persist) {
      try { sessionStorage.setItem(TOOLBAR_COLLAPSE_KEY, toolbarCollapsed ? '1' : '0'); } catch { /* ignore */ }
    }
  }
  const sep = () => el('span', { class: 'nv-toolbar-sep', 'aria-hidden': 'true' });
  const secondaryGroup = el('div', { class: 'nv-toolbar-secondary' },
    sep(), undo, redo, sep(), addInputBtn, addOutputBtn, add, more);
  bar.append(runButton, cancelButton, secondaryGroup, toggleToolbarBtn);
  setToolbarCollapsed(toolbarCollapsed, false);

  const tabs = el('div', { class: 'nv-mobile-tabs', role: 'tablist', 'aria-label': tNv('nv.work.panels') });
  for (const panel of ['canvas','inspector']) tabs.append(el('button', { type: 'button', role: 'tab', 'data-nv-panel': panel,
    'aria-selected': panel === 'canvas', onclick: () => { setPanel(panel); setInspectorOpen(panel === 'inspector'); }, text: tNv('nv.work.' + panel) }));
  const canvasHost = el('div', { class: 'nv-canvas-host' }), inspHost = el('div', { class: 'nv-insp-host', role: 'tabpanel' });
  const outHost = el('div', { class: 'nv-out-host', role: 'tabpanel', hidden: true });
  const outDot = el('span', { class: 'nv-tab-dot', hidden: true, 'aria-hidden': 'true' });
  const sideTabs = el('div', { class: 'nv-side-tabs', role: 'tablist', 'aria-label': tNv('nv.work.sideTabs') });
  const paramsTabBtn = el('button', { type: 'button', role: 'tab', class: 'nv-side-tab', 'data-nv-side-tab': 'params', 'aria-selected': 'true', onclick: () => setSideTab('params') },
    el('span', { text: tNv('nv.work.tabParams') }));
  const outputTabBtn = el('button', { type: 'button', role: 'tab', class: 'nv-side-tab', 'data-nv-side-tab': 'output', 'aria-selected': 'false', onclick: () => setSideTab('output') },
    el('span', { text: tNv('nv.work.tabOutput') }), outDot);
  sideTabs.append(paramsTabBtn, outputTabBtn);
  const sideId = `nv-side-${++sideIdSeq}`;
  const sideHead = el('div', { class: 'nv-side-head' }, sideTabs);
  const side = el('aside', { class: 'nv-side is-collapsed', id: sideId, 'data-side-tab': 'params' }, sideHead, inspHost, outHost);

  let inspectorOpen = false;
  const inspToggleIcon = el('span', { class: 'msym', 'aria-hidden': 'true' });
  const inspToggleLabel = el('span', { class: 'nv-insp-toggle-label', text: tNv('nv.insp.title') });
  const inspToggleDot = el('span', { class: 'nv-tab-dot nv-insp-toggle-dot', hidden: true, 'aria-hidden': 'true' });
  const inspectorToggleBtn = el('button', {
    type: 'button',
    class: 'nv-insp-toggle',
    'data-nv-act': 'toggle-inspector',
    'aria-controls': sideId,
    'aria-expanded': 'false',
    onclick: () => setInspectorOpen(!inspectorOpen),
  }, inspToggleIcon, inspToggleLabel, inspToggleDot);
  function setInspectorOpen(open) {
    inspectorOpen = Boolean(open);
    side.classList.toggle('is-collapsed', !inspectorOpen);
    side.inert = !inspectorOpen;
    root.dataset.inspector = inspectorOpen ? 'open' : 'collapsed';
    inspectorToggleBtn.setAttribute('aria-expanded', String(inspectorOpen));
    const lbl = inspectorOpen
      ? chromeLabel('收起检查器', 'Collapse inspector')
      : chromeLabel('展开检查器', 'Open inspector');
    inspectorToggleBtn.title = lbl;
    inspectorToggleBtn.setAttribute('aria-label', lbl);
    inspToggleIcon.innerHTML = icon(inspectorOpen ? 'chevron_right' : 'tune');
  }
  setInspectorOpen(false);

  const warning = el('div', { class: 'nv-conflict', hidden: true }, el('span', { text: tNv('nv.work.conflict') }),
    button('reload', 'nv.work.reload', 'refresh', guard(() => reload())), button('save-copy', 'nv.work.export', 'download', guard(() => exportFile())));
  const cols = el('div', { class: 'nv-cols' }, canvasHost, bar, inspectorToggleBtn, side, warning, footer);
  root.append(tabs, cols); host.append(root);
  const output = createOutputPanel(outHost, { notify });
  let sideTab = 'params';
  function setSideTab(tab) {
    sideTab = tab === 'output' ? 'output' : 'params';
    side.dataset.sideTab = sideTab;
    inspHost.hidden = sideTab !== 'params';
    outHost.hidden = sideTab !== 'output';
    paramsTabBtn.setAttribute('aria-selected', String(sideTab === 'params'));
    outputTabBtn.setAttribute('aria-selected', String(sideTab === 'output'));
  }
  function setOutputBadge(state) {
    if (!state) {
      outDot.hidden = true; delete outDot.dataset.state;
      inspToggleDot.hidden = true; delete inspToggleDot.dataset.state;
      return;
    }
    outDot.hidden = false; outDot.dataset.state = state;
    inspToggleDot.hidden = false; inspToggleDot.dataset.state = state;
  }
  function setPanel(panel) { root.dataset.panel = panel; tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.nvPanel === panel))); }
  function ports(node) {
    const table = derivePorts(node.opId, { params: node.params, direction: node.direction });
    if (!table) return { title: node.opId, ports: [] };
    const op = table.special ? null : registry.getOp(node.opId);
    const promoted = new Set(node.promoted || []);
    for (const edge of canvas?.graph.edges || initial.edges || []) if (edge.to.node === node.id && edge.to.port.startsWith('param:')) promoted.add(edge.to.port.slice(6));
    const paramPortLabel = key => {
      const def = op?.params?.find(d => d.key === key);
      return def ? paramLabel(def) : key;
    };
    const fieldPortLabel = key => {
      const def = op?.fields?.find(f => f.key === key);
      return def?.label || key;
    };
    const convert = (p, dir) => ({ id: p.name, dir, type: p.accepts[0], accepts: p.accepts,
      label: p.kind === 'param' ? paramPortLabel(p.paramKey)
        : p.kind === 'field' ? fieldPortLabel(p.fieldKey)
        : p.labelKey ? paramLabel(p)
        : p.name.startsWith('part:') ? `${tNv('nv.port.in')} ${Number(p.name.slice(5)) + 1}`
        : tNv('nv.port.' + p.name), required: p.required });
    return { title: table.special ? sourceName(node.opId) : opNameOf(op), ports: [
      ...table.inputs.filter(p => p.kind !== 'param' || promoted.has(p.paramKey)).map(p => convert(p, 'in')),
      ...table.outputs.map(p => convert(p, 'out')),
    ] };
  }
  canvas = createCanvas(canvasHost, { graph: normalized, portProvider: ports, locale: getNodeLang(), rtl: document.documentElement.dir === 'rtl',
    onEvent(type, detail) {
      if (!canvas || destroyed) return;
      if (type === 'selection-change') {
        const ids = canvas.getSelection();
        selectedId = ids.length === 1 ? ids[0] : null;
        renderInspector();
        output.render(lastResult, canvas.getGraph(), selectedId);
        if (!lastResult && sideTab === 'output') setSideTab('params');
        if (selectedId) setInspectorOpen(true);
      }
      if (type === 'graph-change') {
        cancel(false); lastResult = null; version++; dirty = true;
        setOutputBadge(null);
        output.render(null, canvas.getGraph(), selectedId);
        if (sideTab === 'output') setSideTab('params');
        undo.disabled = !canvas.canUndo(); redo.disabled = !canvas.canRedo();
        if (['undo','redo','set-graph','connect','reconnect','remove','toggle-disabled'].includes(detail.reason)) renderInspector();
        clearTimeout(saveTimer); if (!conflict) saveTimer = setTimeout(() => save({ auto: true }).catch(showError), 250);
        notify(tNv('nv.work.unsaved'));
        options.onChange?.(getGraph());
      }
      if (type === 'viewport-change') { dirty = true; version++; clearTimeout(saveTimer); saveTimer = setTimeout(() => save({ auto: true }).catch(showError), 300); }
      if (type === 'request-node-search') { openQuickConnect(detail); }
    } });

  // 按需浮层快捷接驳（仅拉线松手到空白处或画布按 N 触发；日常选算法完全复用左侧主菜单 #sidenav 与顶栏搜索）
  let quickPop = null;
  function closeQuickConnect({ focusCanvas = false } = {}) {
    searchRequest = null;
    if (quickPop) {
      quickPop.hidden = true;
      document.removeEventListener('pointerdown', onQuickOutside, true);
    }
    library?.setPortFilter(null);
    if (focusCanvas && !destroyed) canvas.focusCanvas();
  }
  function onQuickOutside(event) {
    if (quickPop && !quickPop.hidden && !quickPop.contains(event.target)) closeQuickConnect();
  }
  function ensureQuickConnect() {
    if (!quickPop) {
      quickPop = el('div', { class: 'nv-quick-connect', role: 'dialog', 'aria-label': tNv('nv.work.quickConnect'), hidden: true });
      library = createLibrary({ compact: true, onAdd: guard(op => addNode(op.id)) });
      library.el.addEventListener('nv-close', () => closeQuickConnect({ focusCanvas: true }));
      quickPop.append(library.el);
      root.append(quickPop);
    }
    return quickPop;
  }
  function openQuickConnect(detail) {
    searchRequest = detail;
    const pop = ensureQuickConnect();
    library.setQuery('');
    library.setPortFilter(detail?.from?.dir === 'out' ? detail.from.type : null);
    pop.hidden = false;
    const hostRect = canvas.viewportEl ? canvas.viewportEl.getBoundingClientRect() : canvasHost.getBoundingClientRect();
    let sx = hostRect.left + hostRect.width / 2;
    let sy = hostRect.top + hostRect.height / 2;
    if (detail?.at && typeof canvas.worldToScreen === 'function') {
      const pt = canvas.worldToScreen(detail.at);
      sx = hostRect.left + pt.x;
      sy = hostRect.top + pt.y;
    }
    const pr = pop.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    pop.style.left = Math.max(8, Math.min(sx + 10, vw - pr.width - 8)) + 'px';
    pop.style.top = Math.max(8, Math.min(sy + 10, vh - pr.height - 8)) + 'px';
    document.addEventListener('pointerdown', onQuickOutside, true);
    library.focus();
  }

  // 复用主菜单：支持从左侧 #sidenav / 顶栏搜索拖入画布（含家族选档菜单）、双击与悬停「+」直接添加
  const OP_MIME = 'application/x-ebctf-op';
  const FAM_MIME = 'application/x-ebctf-family';
  let famMenu = null;
  function closeFamilyMenu() {
    if (famMenu) { famMenu.remove(); famMenu = null; }
    document.removeEventListener('pointerdown', onFamOutside, true);
    document.removeEventListener('keydown', onFamKey, true);
  }
  function onFamOutside(e) { if (famMenu && !famMenu.contains(e.target)) closeFamilyMenu(); }
  function onFamKey(e) { if (e.key === 'Escape') closeFamilyMenu(); }
  function clientToWorld(clientX, clientY) {
    const vp = canvas.viewportEl || canvasHost;
    const r = vp.getBoundingClientRect();
    if (typeof canvas.screenToWorld === 'function') {
      const pt = canvas.screenToWorld({ x: clientX - r.left, y: clientY - r.top });
      return { x: Math.round(pt.x), y: Math.round(pt.y) };
    }
    return { x: Math.round(clientX - r.left), y: Math.round(clientY - r.top) };
  }
  function pickFamily(familyId, clientX, clientY, opts = {}) {
    closeFamilyMenu();
    const members = registry.OPS.filter(o => o.family === familyId && !o.referenceOnly && !o.requiresBridge);
    if (!members.length) { notify(tNv('nv.work.cannotAdd')); return false; }
    const at = opts.at || (Number.isFinite(opts.clientX) && Number.isFinite(opts.clientY) ? clientToWorld(opts.clientX, opts.clientY) : null);
    const menu = el('div', { class: 'fam-pick-menu', role: 'menu' },
      el('div', { class: 'fam-pick-head', text: tNv('nv.work.chooseFamily') }),
      ...members.map(m => el('button', {
        class: 'fam-pick-item', type: 'button',
        onclick: ev => { ev.stopPropagation(); closeFamilyMenu(); void guard(() => addNode(m.id, at ? { at } : {}))(); },
      },
        el('span', { class: 'fam-pick-name', text: opNameOf(m) }),
        el('span', { class: 'fam-pick-cat', text: m.id }),
      )),
    );
    document.body.append(menu);
    const r = menu.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    menu.style.left = Math.max(8, Math.min(Number.isFinite(clientX) ? clientX : vw / 2 - r.width / 2, vw - r.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(Number.isFinite(clientY) ? clientY : vh / 2 - r.height / 2, vh - r.height - 8)) + 'px';
    famMenu = menu;
    document.addEventListener('pointerdown', onFamOutside, true);
    document.addEventListener('keydown', onFamKey, true);
    return true;
  }
  const dtHasPaletteMime = dt => {
    try {
      const types = Array.from(dt?.types || []);
      return types.includes(OP_MIME) || types.includes(FAM_MIME);
    } catch { return false; }
  };
  canvasHost.addEventListener('dragover', event => {
    if (!dtHasPaletteMime(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    canvasHost.classList.add('nv-drop-active');
  });
  canvasHost.addEventListener('dragleave', event => {
    if (event.relatedTarget && canvasHost.contains(event.relatedTarget)) return;
    canvasHost.classList.remove('nv-drop-active');
  });
  canvasHost.addEventListener('drop', guard(async event => {
    if (!dtHasPaletteMime(event.dataTransfer)) return;
    event.preventDefault();
    canvasHost.classList.remove('nv-drop-active');
    const at = clientToWorld(event.clientX, event.clientY);
    let famId = '';
    try { famId = event.dataTransfer.getData(FAM_MIME) || ''; } catch { /* ignore */ }
    if (famId) { pickFamily(famId, event.clientX, event.clientY, { at }); return; }
    const opId = event.dataTransfer.getData(OP_MIME);
    if (opId) await addNode(opId, { at });
  }));

  function getGraph() { const graph = canvas.getGraph(); snapshots.set(graph, store.revision); return graph; }
  function renderInspector() {
    inspector?.destroy?.();
    const graph = canvas.getGraph(), node = graph.nodes.find(n => n.id === selectedId);
    if (!node && graph.groups.some(g => g.id === selectedId)) {
      inspHost.replaceChildren(); const group = graph.groups.find(g => g.id === selectedId);
      const input = el('input', { class: 'nv-input', 'aria-label': tNv('nv.work.groupTitle') }); input.value = group.title;
      input.addEventListener('input', () => canvas.editGraph(g => { g.groups.find(x => x.id === group.id).title = input.value; }, 'group-title'));
      inspHost.append(input, button('remove-group','nv.work.delete','delete', () => canvas.deleteSelection())); return;
    }
    inspector = createWorkspaceInspector(inspHost, node, { graph, error: showError,
      update: changes => canvas.updateNode(node.id, changes), remove: () => canvas.removeIds([node.id]),
      toggleDisabled: () => canvas.toggleDisabled(node.id), collapse: () => canvas.toggleCollapse(node.id),
    });
  }
  async function addNode(opId, opts = {}) {
    if (!String(opId || '').startsWith('@')) {
      const stub = registry.getOp(opId);
      if (stub?.requiresBridge) { notify(tNv('nv.work.cannotAddExternal')); return null; }
      if (stub?.referenceOnly) { notify(tNv('nv.work.cannotAdd')); return null; }
    }
    await loadNodeOp(opId, pluginSources()); if (destroyed) return null;
    const request = searchRequest;
    const params = opId === '@input' || opId === '@const' ? { kind: 'text', value: '' } : {};
    const count = canvas.graph.nodes.length;
    let pos = opts?.at || null;
    if (!pos && Number.isFinite(opts?.clientX) && Number.isFinite(opts?.clientY)) {
      pos = clientToWorld(opts.clientX, opts.clientY);
    }
    if (!pos && request?.at) pos = { x: request.at.x, y: request.at.y };
    if (!pos) {
      const vpW = canvas.viewportEl?.clientWidth || 720;
      const cols = Math.max(2, Math.min(3, Math.floor(Math.max(480, vpW - 48) / 248)));
      pos = { x: 36 + (count % cols) * 244, y: 68 + Math.floor(count / cols) * 144 };
    }
    const node = createNode({ opId, params, x: pos.x, y: pos.y });
    const id = canvas.addNode(node, { focus: true });
    if (request?.from) {
      const table = derivePorts(opId, { params, direction: node.direction });
      const port = request.from.dir === 'out' ? table.inputs.find(p => p.kind !== 'param' && p.accepts.includes(request.from.type)) : table.outputs.find(p => p.accepts.includes(request.from.type));
      if (port) canvas.connect(request.from.dir === 'out' ? { node: request.from.node, port: request.from.port } : { node: id, port: port.name },
        request.from.dir === 'out' ? { node: id, port: port.name } : { node: request.from.node, port: request.from.port });
      else notify(tNv('nv.lib.noInput'));
    }
    closeQuickConnect(); setPanel('canvas'); return id;
  }
  root._nvPaletteTarget = {
    addOp(opId, opts) { return guard(() => addNode(opId, opts))(); },
    pickFamily(familyId, clientX, clientY, opts) { return pickFamily(familyId, clientX, clientY, opts); },
    containsPoint(clientX, clientY) {
      const r = canvasHost.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
    },
    setDropActive(active) { canvasHost.classList.toggle('nv-drop-active', Boolean(active)); },
  };
  function cancel(announce = true) {
    epoch++;
    if (runner.getStats().running) {
      runner.cancel();
      for (const node of canvas?.graph.nodes || []) if (canvas._nodeEls.get(node.id)?.dataset.status === 'running') canvas.setNodeState(node.id, { status: 'idle', label: tNv('nv.work.cancelled') });
    }
    runButton.disabled = false; cancelButton.disabled = true; cancelButton.hidden = true; if (announce) notify(tNv('nv.work.cancelled'));
  }
  async function run() {
    cancel(false); const generation = epoch, graph = getGraph();
    const validation = validateGraph(graph);
    if (!validation.ok) {
      lastResult = { nodes: {}, errors: validation.errors };
      output.render(lastResult, graph, selectedId);
      setOutputBadge('error');
      setSideTab('output');
      setInspectorOpen(true);
      setPanel('inspector');
      notify(tNv('nv.work.invalid'));
      return lastResult;
    }
    runButton.disabled = true; cancelButton.disabled = false; cancelButton.hidden = false; notify(tNv('nv.work.running'));
    try {
      const result = await runner.run(graph, { nodeTimeoutMs: options.nodeTimeoutMs || 30000, onNode: record => {
        if (destroyed || epoch !== generation) return;
        canvas.setNodeState(record.id, { ...record, label: tNv('nv.work.status.' + record.status) });
        notify(`${record.id} · ${tNv('nv.work.status.' + record.status)}`);
      } });
      if (destroyed || epoch !== generation) return null;
      lastResult = result;
      output.render(result, graph, selectedId);
      setOutputBadge(result.cancelled ? null : (result.ok ? 'ok' : 'error'));
      setSideTab('output');
      setInspectorOpen(true);
      setPanel('inspector');
      notify(tNv(result.cancelled ? 'nv.work.cancelled' : result.ok ? 'nv.work.complete' : 'nv.work.failed', result.elapsedMs || 0));
      return result;
    } finally { if (!destroyed && epoch === generation) { runButton.disabled = false; cancelButton.disabled = true; cancelButton.hidden = true; } }
  }
  async function save({ auto = false } = {}) {
    clearTimeout(saveTimer);
    if (conflict) throw new Error(tNv('nv.work.conflict'));
    const current = version;
    try {
      const saved = await store.write(getGraph(), { flowOrigin: origin });
      lastSavedVersion = current; if (version === current) dirty = false;
      notify(tNv(saved.stripped.length ? 'nv.work.savedRedacted' : 'nv.work.saved', saved.stripped.length), { preserveError: auto });
      return saved;
    } catch (error) {
      if (error.code === 'WORKSPACE_CONFLICT') { conflict = true; warning.hidden = false; }
      throw error;
    }
  }
  async function reload({ external = false } = {}) {
    const startedVersion = version;
    const saved = await store.read(); if (!saved?.graph) return;
    await loadGraphOps(saved.graph, pluginSources());
    if (destroyed) return;
    if (external && (dirty || version !== startedVersion)) { conflict = true; warning.hidden = false; clearTimeout(saveTimer); return; }
    conflict = false; warning.hidden = true; origin = saved.flowOrigin;
    canvas.setGraph(saved.graph, { record: true }); dirty = false; clearTimeout(saveTimer); notify(tNv('nv.work.restored'));
  }
  function looksLikeNodeGraph(object) {
    if (!object || typeof object !== 'object' || Array.isArray(object)) return false;
    if (object.schemaVersion != null || 'groups' in object || 'viewport' in object || 'legacyDraftTag' in object) return true;
    const nodes = Array.isArray(object.nodes) ? object.nodes : [];
    if (nodes.some(n => n && typeof n === 'object' && ('direction' in n || 'x' in n || 'y' in n || 'collapsed' in n || String(n.opId || '').startsWith('@')))) return true;
    if (Array.isArray(object.edges)) {
      if (object.edges.some(e => e && (typeof e.from === 'object' || typeof e.to === 'object'))) return true;
      const hasRecipeMarker = 'v' in object || 'input' in object || 'inputKind' in object || 'ioIn' in object || 'fileBytes' in object || 'rawBytes' in object || nodes.some(n => n && typeof n === 'object' && 'dir' in n);
      if (!hasRecipeMarker) return true;
    }
    return false;
  }
  async function importData(data) {
    const object = typeof data === 'string' ? decodeValues(JSON.parse(data)) : data;
    let graph;
    if (object && typeof object === 'object' && object.format === WORKSPACE_FORMAT) { if (object.version !== 1) throw new Error('Unsupported workspace version'); graph = object.graph; origin = object.flowOrigin || null; }
    else if (looksLikeNodeGraph(object)) graph = object;
    else {
      const converted = await flowToGraph(object, { sources: pluginSources() });
      if (!converted.ok) throw new Error(converted.reason); graph = converted.graph; origin = converted.origin;
    }
    await loadGraphOps(graph, pluginSources());
    const parsed = importGraphJSON(graph, { checkRequired: false });
    if (!parsed.ok) throw new Error(parsed.errors.map(e => `${e.code ? `[${e.code}] ` : ''}${e.path}: ${e.message}`).join('\n'));
    if (destroyed) return;
    canvas.setGraph(parsed.graph, { record: true }); canvas.fitView(); renderInspector();
  }
  async function exportFile() {
    const clean = sanitizeWorkspaceGraph(getGraph());
    const result = exportGraphJSON(clean.graph, { checkRequired: false, pretty: true });
    if (!result.ok) throw new Error(result.errors.map(e => e.message).join('\n'));
    output.download(new TextEncoder().encode(result.json), `${workspaceId}.nodes.json`, 'application/json');
    notify(tNv('nv.work.exported', clean.stripped.length + result.stripped.length));
  }
  const importInput = el('input', { type: 'file', accept: '.json,application/json', hidden: true, 'data-nv': 'import-file' });
  importInput.addEventListener('change', guard(async () => { const file = importInput.files[0]; if (!file) return; if (file.size > 32 * 1024 * 1024) throw new Error(tNv('nv.work.importTooLarge')); await importData(await file.text()); importInput.value = ''; })); root.append(importInput);
  async function act(action) {
    if (action === 'save') return save();
    if (action === 'import') return importInput.click();
    if (action === 'export') return exportFile();
    if (action === 'share') {
      const clean = sanitizeWorkspaceGraph(getGraph(), { includeInput: false });
      const result = shareGraph(clean.graph, { checkRequired: false });
      if (!result.ok) throw new Error(result.errors.map(e => e.message).join('\n'));
      if (result.share.length > 12000) throw new Error(tNv('nv.work.shareTooLarge'));
      const url = new URL(location.href); url.hash = '#/nodes?graph=' + encodeURIComponent(result.share);
      await writeClipboardText(url.href); notify(tNv('nv.work.shared')); return;
    }
    if (action === 'layout') return canvas.autoLayout();
    if (action === 'fit') return canvas.fitView();
    if (action === 'clone') return canvas.duplicateSelection();
    if (action === 'copy') return canvas.copySelection();
    if (action === 'paste') return canvas.paste();
    if (action === 'delete') return canvas.deleteSelection();
    if (action === 'group') return canvas.addGroup(tNv('nv.work.group'));
    if (action === 'clear') { origin = null; canvas.setGraph(emptyGraph(), { record: true }); return; }
    if (action === 'reload') return reload();
  }
  function keydown(event) {
    if (event.isComposing) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key === 'Enter') { event.preventDefault(); guard(() => run())(); }
    if (mod && event.key.toLowerCase() === 's') { event.preventDefault(); guard(() => save())(); }
    if (event.key === 'Escape' && runner.getStats().running) { event.preventDefault(); cancel(); }
  }
  root.addEventListener('keydown', keydown);
  const pagehide = () => { if (dirty && !conflict) store.flushJournal(getGraph(), { flowOrigin: origin }); };
  window.addEventListener('pagehide', pagehide);
  const offStore = store.subscribe(async () => {
    if (destroyed) return;
    if (dirty) { conflict = true; warning.hidden = false; clearTimeout(saveTimer); return; }
    try { await reload({ external: true }); } catch (error) { showError(error); }
  });
  const offPlugins = onPluginsChange(() => { cancel(false); runner.clearCache(); invalidateSearchIndex(); library?.rerender(); });
  function destroy() {
    if (destroyed) return;
    if (dirty && !conflict) { pagehide(); void save().catch(() => {}); }
    destroyed = true; epoch++; clearTimeout(saveTimer);
    closeQuickConnect(); closeFamilyMenu(); delete root._nvPaletteTarget;
    signal?.removeEventListener('abort', destroy); window.removeEventListener('pagehide', pagehide); root.removeEventListener('keydown', keydown);
    offStore(); offPlugins(); inspector?.destroy?.(); library?.destroy?.(); quickPop?.remove(); runner.destroy(); output.destroy(); canvas.destroy(); root.remove();
  }
  signal?.addEventListener('abort', destroy, { once: true });
  renderInspector(); output.render(null, normalized); undo.disabled = true; redo.disabled = true;
  notify(storageError ? tNv('nv.work.storageUnavailable') : record?.graph ? tNv('nv.work.restored') : tNv('nv.work.ready'));
  return { root, destroy, getGraph, setGraph: graph => canvas.setGraph(graph, { record: true }), run, cancel, save, importData,
    toFlow: () => graphToFlow(getGraph(), origin), getWorkspaceId: () => workspaceId,
    api: { canvas, getLibrary: () => library, openQuickConnect, closeQuickConnect, getInspector: () => inspector, runner, act, addNode, derivePorts: ports, getResult: () => lastResult,
      setInspectorOpen, setToolbarCollapsed,
      getState: () => ({ dirty, conflict, version, lastSavedVersion, inspectorOpen, toolbarCollapsed }) } };
}

export default mountNodeView;
