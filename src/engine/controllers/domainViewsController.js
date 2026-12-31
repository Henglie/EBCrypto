/*
 * src/engine/controllers/domainViewsController.js — Headless controllers for Routes #8-#14
 * (#/inspect, #/codeimg, #/quickconv, #/all, #/plugins, #/tools, #/about)
 * plus Tier C zero-style canvas viewport state cores (ImageCanvasViewport, HexGridView, SymbolGridPad, NodeGraphCanvas).
 */
import { operationVisible, categoryVisible } from '../presentationPreferences.js';

export function createInspectController({ engine }) {
  return {
    route: 'inspect',
    async analyzeText(text) {
      return engine.inspectCharacters(String(text ?? ''));
    },
    async loadHexView() { return engine.views.inspect.loadHexview(); },
    async loadUnicodeNames() { return engine.views.inspect.loadUnicodeNames(); },
    async loadConfusables() { return engine.views.inspect.loadConfusables(); },
    setPendingFiles: (files) => engine.views.inspect.setPendingFiles(files),
    takePendingFiles: () => engine.views.inspect.takePendingFiles(),
  };
}

export function createCodeImageController({ engine }) {
  let manifestCache = null;
  return {
    route: 'codeimg',
    async loadManifest() {
      if (manifestCache) return manifestCache;
      if (typeof fetch !== 'function') return { images: [] };
      const r = await fetch('public/codeimages/codeImageManifest.json', { cache: 'force-cache' });
      if (!r.ok) return { images: [] };
      manifestCache = await r.json();
      return manifestCache;
    },
    async loadModel() { return engine.views.codeImg.loadModel(); },
    async loadLayout() { return engine.views.codeImg.loadLayout(); },
    async loadRecognize() { return engine.views.codeImg.loadRecognize(); },
  };
}

export function createQuickConvController({ engine }) {
  return {
    route: 'quickconv',
    convertNumber(value, fromRadix = 10) {
      return engine.quickConvert(String(value ?? ''), fromRadix);
    },
    async loadProgCalc() { return engine.views.quickConv.loadProgCalc(); },
    async loadUnitTables() { return engine.views.quickConv.loadUnitTables(); },
    async loadDateCalc() { return engine.views.quickConv.loadDateCalc(); },
    async loadMoneyAmount() { return engine.views.quickConv.loadMoneyAmount(); },
  };
}

export function createAllOpsController({ engine }) {
  return {
    route: 'all',
    listSections(query = '') {
      const q = String(query || '').trim();
      if (q) {
        const hits = engine.searchOps(q, { limit: 0 }).filter((h) => operationVisible(h.op || engine.getOp(h.id)));
        return [{ id: 'search', name: q, ops: hits.map((h) => h.op || engine.getOp(h.id)).filter(Boolean) }];
      }
      return engine.getCatalogTree()
        .filter((c) => categoryVisible(c.id))
        .map((c) => ({ ...c, ops: (c.ops || []).filter((op) => operationVisible(op)) }))
        .filter((c) => c.ops.length > 0);
    },
  };
}

export function createPluginsController({ engine }) {
  return {
    route: 'plugins',
    async loadHost() { return engine.plugins.loadHost?.() || import('../../plugin/pluginHost.js'); },
    async loadOfflinePacks() { return engine.plugins.loadOfflinePacks?.() || import('../../core/offlinePacks.js'); },
    async loadMcpRuntime() { return engine.plugins.loadMcpRuntime?.() || import('../../core/mcpRuntimeClient.js'); },
  };
}

export function createLocalToolsController({ engine }) {
  return {
    route: 'tools',
    async probeBridge() { return engine.env.bridgeHealth(); },
    async loadCatalog() { return engine.views.special.loadLocalToolCatalog(); },
    async loadTokenizer() { return engine.views.special.loadLocalTokenizer(); },
    async loadTokenizerPresets() { return engine.views.special.loadTokenizerPresets(); },
  };
}

export function createAboutController({ engine }) {
  return {
    route: 'about',
    getSummary() {
      return {
        version: engine.version,
        appName: engine.env.displayAppName(),
        founder: engine.env.FOUNDER_CONTRIBUTOR,
        contributors: engine.env.OTHER_CONTRIBUTORS,
        operationCount: engine.OPS.length,
        categoryCount: engine.CATEGORIES.length,
        openSourceLicense: engine.env.OPENSOURCE_LICENSE,
      };
    },
  };
}

/* ============ Tier C Zero-Style Domain Canvas State Cores ============ */

export function createImageCanvasCore({ width = 0, height = 0 } = {}) {
  let state = { width, height, zoom: 1, panX: 0, panY: 0, plane: 'normal', frameIndex: 0 };
  return {
    role: 'ImageCanvasViewport',
    getState: () => ({ ...state }),
    setDimensions(w, h) { state.width = Math.max(0, Number(w) || 0); state.height = Math.max(0, Number(h) || 0); return this.getState(); },
    setZoom(z) { state.zoom = Math.max(0.1, Math.min(32, Number(z) || 1)); return this.getState(); },
    panBy(dx, dy) { state.panX += Number(dx) || 0; state.panY += Number(dy) || 0; return this.getState(); },
    setPlane(plane) { state.plane = String(plane || 'normal'); return this.getState(); },
    setFrame(idx) { state.frameIndex = Math.max(0, Math.floor(Number(idx) || 0)); return this.getState(); },
    reset() { state = { ...state, zoom: 1, panX: 0, panY: 0 }; return this.getState(); },
  };
}

export function createHexGridCore(bytes = new Uint8Array(0), { bytesPerRow = 16 } = {}) {
  let data = bytes instanceof Uint8Array ? bytes : new Uint8Array(0);
  let rowSize = Math.max(4, Math.min(64, Number(bytesPerRow) || 16));
  let selection = { start: -1, end: -1 };
  return {
    role: 'HexGridView',
    setBytes(next) { data = next instanceof Uint8Array ? next : new Uint8Array(0); selection = { start: -1, end: -1 }; },
    setBytesPerRow(n) { rowSize = Math.max(4, Math.min(64, Number(n) || 16)); },
    select(start, end = start) { selection = { start: Math.max(-1, start), end: Math.max(-1, end) }; },
    rowCount: () => Math.ceil(data.length / rowSize),
    sliceRows(startRow, count = 32) {
      const rows = [];
      const total = Math.ceil(data.length / rowSize);
      const from = Math.max(0, startRow);
      const to = Math.min(total, from + count);
      for (let r = from; r < to; r++) {
        const offset = r * rowSize;
        const slice = data.subarray(offset, Math.min(data.length, offset + rowSize));
        rows.push({
          offset,
          hex: [...slice].map((b) => b.toString(16).padStart(2, '0')).join(' '),
          ascii: [...slice].map((b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.')).join(''),
        });
      }
      return rows;
    },
    getState: () => ({ byteLength: data.length, bytesPerRow: rowSize, selection: { ...selection } }),
  };
}

export function createSymbolPadCore({ separator = ' ' } = {}) {
  let sequence = [];
  return {
    role: 'SymbolGridPad',
    append(token) { sequence.push(String(token)); return this.serialize(); },
    backspace() { sequence.pop(); return this.serialize(); },
    clear() { sequence = []; return ''; },
    tokens: () => [...sequence],
    serialize: () => sequence.join(separator),
  };
}

export function createNodeGraphCore() {
  let nodes = [];
  let edges = [];
  return {
    role: 'NodeGraphCanvas',
    addNode(node) {
      const entry = { id: node.id || `n-${nodes.length + 1}`, opId: node.opId, x: Number(node.x) || 0, y: Number(node.y) || 0, params: { ...(node.params || {}) } };
      nodes.push(entry);
      return entry;
    },
    connect(fromId, toId) {
      if (fromId === toId) return false;
      if (edges.some((e) => e.from === fromId && e.to === toId)) return false;
      edges.push({ from: fromId, to: toId });
      return true;
    },
    removeNode(id) {
      nodes = nodes.filter((n) => n.id !== id);
      edges = edges.filter((e) => e.from !== id && e.to !== id);
    },
    snapshot: () => ({ nodes: structuredClone(nodes), edges: structuredClone(edges) }),
  };
}
