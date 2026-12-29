import * as registry from '../core/registry.js';
import { loadNodeOp } from './core/loader.js';
import { defaultRunNode } from './core/exec.js';

self.onmessage = async ({ data }) => {
  const { id, node, context, sources } = data;
  try {
    await loadNodeOp(node.opId, sources);
    const result = await defaultRunNode(node, { ...context, registry });
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: { code: error.code || 'E_OP_RESULT', message: error.message || String(error) } });
  }
};
