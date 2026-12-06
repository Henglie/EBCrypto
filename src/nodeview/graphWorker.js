import * as registry from '../core/registry.js';
import { configureRegistry } from './core/runtime.js';
import { executeGraph, createMemoryCache } from './core/exec.js';
import { loadGraphOps } from './core/loader.js';

configureRegistry(registry);
const cache = createMemoryCache(500), pending = new Map();
let sequence = 0;
self.onmessage = async ({ data }) => {
  if (data.type === 'invoked') {
    const promise = pending.get(data.id);
    if (!promise) return;
    pending.delete(data.id);
    if (data.error) promise.reject(Object.assign(new Error(data.error.message), data.error)); else promise.resolve(data.result);
    return;
  }
  if (data.type !== 'run') return;
  const { runId, graph, inputs, sources } = data;
  try {
    await loadGraphOps(graph, sources);
    const result = await executeGraph(graph, {
      registry, inputs, cache,
      onNode: record => self.postMessage({ type: 'node', runId, record }),
      runNode(node, context) {
        return new Promise((resolve, reject) => {
          const id = ++sequence; pending.set(id, { resolve, reject });
          const { input, params, direction, fields } = context;
          self.postMessage({ type: 'invoke', runId, id, node, context: { input, params, direction, fields } });
        });
      },
    });
    self.postMessage({ type: 'result', runId, result });
  } catch (error) {
    self.postMessage({ type: 'error', runId, error: { code: error.code || 'E_GRAPH_EXECUTION', message: error.message || String(error) } });
  }
};
