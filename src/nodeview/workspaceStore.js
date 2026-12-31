import { cloneGraph, findSensitiveValues } from './core/graph.js';
import { encodeValues, decodeValues } from './core/values.js';
import { resolveOp } from './core/runtime.js';
import { filterParams, isSensitiveParamKey, SECRET_INPUT_OPS, sanitizeRecipeData } from '../core/secretPolicy.js';

const DB_NAME = 'ebcrypto-node-workspaces', PREFIX = 'ebcrypto-node-journal:';
export const workspaceWriterId = String(globalThis.performance?.timeOrigin || Date.now());
function safeOrigin(origin) {
  if (!origin?.flow) return null;
  const sensitiveKeysByOp = Object.fromEntries((origin.flow.nodes || []).map(n => [n.opId, (resolveOp(n.opId)?.params || []).filter(p => p.sensitive).map(p => p.key)]));
  const clean = sanitizeRecipeData(origin.flow, { sensitiveKeysByOp }).value;
  // Exact in-memory provenance is useful; a saved origin must not duplicate input or secret-bearing bytes.
  delete clean.input; delete clean.ioIn; delete clean.rawBytes; delete clean.fileBytes;
  return { flow: clean, semantic: null };
}
export const WORKSPACE_FORMAT = 'ebcrypto-node-workspace';
export const validWorkspaceId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
export function workspaceIdFromHash(hash = globalThis.location?.hash || '') {
  const params = new URLSearchParams(hash.split('?').slice(1).join('?'));
  const id = params.get('id');
  const shared = params.get('graph');
  return validWorkspaceId(id) ? id : shared && /^[a-f0-9]{8}$/.test(shared.split('.').at(-1)) ? 'shared-' + shared.split('.').at(-1) : 'default';
}

/** Secrets on promoted ports also taint their upstream sources. Computed outputs are never persisted. */
export function sanitizeWorkspaceGraph(graph, { includeInput = true, includeSecrets = false } = {}) {
  const value = cloneGraph(graph), stripped = [], secretSources = new Set();
  const byId = new Map(value.nodes.map(n => [n.id, n]));
  const incoming = new Map(value.nodes.map(n => [n.id, []]));
  for (const edge of value.edges) incoming.get(edge.to.node)?.push(edge.from.node);
  const taint = id => {
    if (secretSources.has(id)) return;
    secretSources.add(id);
    for (const source of incoming.get(id) || []) taint(source);
  };
  if (!includeSecrets) {
    for (const edge of value.edges) {
      const target = byId.get(edge?.to?.node), op = resolveOp(target?.opId);
      const toPort = String(edge?.to?.port || '');
      const fromNode = edge?.from?.node;
      const keys = (op?.params || []).filter(p => p.sensitive).map(p => p.key);
      if (toPort.startsWith('param:') && isSensitiveParamKey(target?.opId, toPort.slice(6), keys)) taint(fromNode);
      if (toPort.startsWith('field:') && (SECRET_INPUT_OPS.includes(target?.opId) || isSensitiveParamKey(target?.opId, toPort.slice(6), keys))) {
        taint(fromNode);
      }
      if (SECRET_INPUT_OPS.includes(target?.opId)) taint(edge.from.node);
    }
    for (const hit of findSensitiveValues(value)) if (hit.hasValue) stripped.push(hit.path);
    for (const node of value.nodes) {
      const op = resolveOp(node.opId), keys = (op?.params || []).filter(p => p.sensitive).map(p => p.key);
      const res = filterParams(node.opId, node.params, keys);
      node.params = res.value;
      for (const sk of res.stripped || []) stripped.push(`${node.id}.params.${sk}`);
      // 同时清洗多字段槽位 node.params.fields（如 jwkOkpImport / PEM 私钥槽位）
      if (node.params.fields && typeof node.params.fields === 'object') {
        const nextFields = { ...node.params.fields };
        for (const [fk, fv] of Object.entries(nextFields)) {
          if (fv != null && fv !== '' && (SECRET_INPUT_OPS.includes(node.opId) || isSensitiveParamKey(node.opId, fk, keys))) {
            stripped.push(`${node.id}.params.fields.${fk}`);
            nextFields[fk] = '';
          }
        }
        node.params.fields = nextFields;
      }
      if (node.params.sensitive === true && ['@input', '@const'].includes(node.opId)) taint(node.id);
      if (SECRET_INPUT_OPS.includes(node.opId)) taint(node.id);
    }
    for (const node of value.nodes) {
      if (secretSources.has(node.id)) {
        // Derived secrets may also be embedded in the parameters of an upstream adapter.
        for (const key of Object.keys(node.params)) if (!['kind','mode','format','count','separator','index','path','sensitive'].includes(key)) {
          if (node.params[key] != null && node.params[key] !== '') stripped.push(`${node.id}.params.${key}`);
          node.params[key] = '';
        }
      }
    }
  }
  for (const node of value.nodes) if (['@input','@const'].includes(node.opId) && !includeInput) {
    if (node.params.value != null && node.params.value !== '') stripped.push(`${node.id}.params.value`);
    delete node.params.value;
  }
  return { graph: value, stripped: [...new Set(stripped)] };
}

let openPromise;
function openDatabase() {
  if (!openPromise) openPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('IndexedDB is unavailable')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('workspaces', { keyPath: 'id' });
    request.onsuccess = () => { const db = request.result; db.onversionchange = () => { db.close(); openPromise = null; }; resolve(db); };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Workspace database upgrade is blocked by another tab'));
  }).catch(error => { openPromise = null; throw error; });
  return openPromise;
}
function readJournal(id) {
  try { const data = localStorage.getItem(PREFIX + id); return data ? decodeValues(JSON.parse(data)) : null; } catch { return null; }
}
export function createWorkspaceStore(id = 'default') {
  if (!validWorkspaceId(id)) throw new Error('Invalid workspace id');
  let revision = null, writing = Promise.resolve();
  async function read() {
    const journal = readJournal(id), db = await openDatabase();
    const stored = await new Promise((resolve, reject) => {
      const request = db.transaction('workspaces').objectStore('workspaces').get(id);
      request.onsuccess = () => resolve(request.result || null); request.onerror = () => reject(request.error);
    });
    const result = journal?.graph && (!stored || journal.revision > stored.revision) ? journal : stored;
    revision = result?.revision ?? 0;
    return result;
  }
  function write(graph, metadata = {}) {
    writing = writing.catch(() => {}).then(async () => {
      const clean = sanitizeWorkspaceGraph(graph);
      const db = await openDatabase();
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction('workspaces', 'readwrite'), store = tx.objectStore('workspaces');
        let next, error;
        const request = store.get(id);
        request.onsuccess = () => {
          const current = request.result, journal = readJournal(id);
          const latest = Math.max(current?.revision || 0, journal?.revision || 0);
          if (revision != null && latest !== revision) {
            error = Object.assign(new Error('Workspace changed in another tab'), { code: 'WORKSPACE_CONFLICT' }); tx.abort(); return;
          }
          next = { format: WORKSPACE_FORMAT, version: 1, id, revision: latest + 1, writerId: workspaceWriterId, updatedAt: Date.now(), graph: clean.graph,
            name: metadata.name || id, stripped: clean.stripped, flowOrigin: safeOrigin(metadata.flowOrigin) };
          store.put(next);
        };
        tx.oncomplete = () => resolve(next);
        tx.onabort = tx.onerror = () => reject(error || tx.error || new Error('Workspace save failed'));
      });
      revision = record.revision;
      // Journal is only a small synchronous recovery record. Larger files stay in IndexedDB.
      const json = JSON.stringify(encodeValues(record));
      try { localStorage.setItem(PREFIX + id, json.length <= 262144 ? json : JSON.stringify({ revision, stored: true })); }
      catch { /* IndexedDB transaction above succeeded; journal is optional. */ }
      return record;
    });
    return writing;
  }
  function flushJournal(graph, metadata = {}) {
    const clean = sanitizeWorkspaceGraph(graph);
    const previous = readJournal(id);
    if (revision == null || (previous && previous.revision !== revision)) return false;
    const record = { format: WORKSPACE_FORMAT, version: 1, id, revision: revision + 1, writerId: workspaceWriterId, updatedAt: Date.now(), graph: clean.graph,
      name: metadata.name || id, stripped: clean.stripped, flowOrigin: safeOrigin(metadata.flowOrigin) };
    const json = JSON.stringify(encodeValues(record));
    if (json.length > 262144) return false;
    try { localStorage.setItem(PREFIX + id, json); revision = record.revision; return true; } catch { return false; }
  }
  return { id, read, write, flushJournal, get revision() { return revision; },
    subscribe(callback) {
      const listener = event => { if (event.key === PREFIX + id) callback(); };
      window.addEventListener('storage', listener); return () => window.removeEventListener('storage', listener);
    } };
}
