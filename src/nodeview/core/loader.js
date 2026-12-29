import { getOp, canonicalOpId } from '../../core/registry.js';
import { OP_FILE_MAP } from '../../core/lazyTables.generated.js';

const plugins = new Map();
export async function loadNodeOp(id, sources = {}) {
  if (id.startsWith('@')) return null;
  let op = getOp(id);
  if (op && !op.__stub) return op;
  const module = OP_FILE_MAP[canonicalOpId(id)];
  if (module) await import(new URL(module, new URL('../../core/', import.meta.url)).href);
  else {
    const pluginId = id.split('/')[0], source = sources[pluginId];
    if (source) {
      const url = new URL(source, import.meta.url);
      if (url.origin !== new URL(import.meta.url).origin) throw new Error('Remote extensions require their own execution permission');
      if (!plugins.has(pluginId)) plugins.set(pluginId, (async () => {
        const { activate, isEnabled } = await import('../../plugin/pluginHost.js');
        if (!isEnabled(pluginId)) await activate(await import(url.href));
      })().catch(error => { plugins.delete(pluginId); throw error; }));
      await plugins.get(pluginId);
    }
  }
  op = getOp(id);
  if (!op || op.__stub) throw new Error('Operation unavailable: ' + id);
  return op;
}
export async function loadGraphOps(graph, sources = {}) {
  const ids = [...new Set((graph?.nodes || []).map(n => n.opId).filter(id => typeof id === 'string' && !id.startsWith('@')))];
  // Bounded module concurrency; a large imported graph must not flood the server.
  for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(id => loadNodeOp(id, sources)));
}
