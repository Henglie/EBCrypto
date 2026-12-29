// The UI owns both workers, so cancel/timeout can interrupt synchronous operations.
// Scheduling and hashing stay off the UI thread. A timed-out node does not stop sibling branches.
export function createGraphRunner({ sources = () => ({}) } = {}) {
  let scheduler = null, computer = null, active = null, sequence = 0, timer = null, disposed = false;
  const stopComputer = () => { clearTimeout(timer); timer = null; computer?.terminate(); computer = null; };
  const stop = () => { stopComputer(); scheduler?.terminate(); scheduler = null; };
  function finish(result, error) {
    const current = active; active = null;
    clearTimeout(timer); timer = null;
    if (error) current?.reject(error); else current?.resolve(result);
  }
  function cancel() {
    stop();
    if (active) finish({ ok: false, cancelled: true, reason: 'cancelled', nodes: {}, outputs: new Map(), stats: {} });
  }
  function ensureScheduler() {
    if (scheduler) return;
    scheduler = new Worker(new URL('./graphWorker.js', import.meta.url), { type: 'module' });
    scheduler.onerror = event => { const error = new Error(event.message || 'Graph worker failed'); stop(); finish(null, error); };
    scheduler.onmessage = ({ data }) => {
      if (!active || data.runId !== active.id) return;
      if (data.type === 'node') { active.onNode?.(data.record); return; }
      if (data.type === 'result') { finish(data.result); return; }
      if (data.type === 'error') { finish(null, Object.assign(new Error(data.error.message), data.error)); return; }
      if (data.type !== 'invoke') return;
      const invocation = data.id, runId = active.id;
      const reply = message => {
        if (!active || active.id !== runId) return;
        clearTimeout(timer); timer = null;
        scheduler.postMessage({ type: 'invoked', id: invocation, ...message });
      };
      if (!computer) computer = new Worker(new URL('./operationWorker.js', import.meta.url), { type: 'module' });
      computer.onmessage = ({ data: response }) => { if (response.id === invocation) reply(response); };
      computer.onerror = event => { stopComputer(); reply({ error: { code: 'E_WORKER', message: event.message || 'Operation worker failed' } }); };
      timer = setTimeout(() => {
        stopComputer(); reply({ error: { code: 'E_NODE_TIMEOUT', message: `Operation exceeded ${active.timeout} ms` } });
      }, active.timeout);
      computer.postMessage({ id: invocation, node: data.node, context: data.context, sources: active.sources });
    };
  }
  return {
    run(graph, { inputs, onNode, nodeTimeoutMs = 30000 } = {}) {
      if (disposed) return Promise.reject(new Error('Graph runner is disposed'));
      if (active) cancel();
      return new Promise((resolve, reject) => {
        active = { id: ++sequence, resolve, reject, onNode, sources: sources(), timeout: Math.min(300000, Math.max(100, Number(nodeTimeoutMs) || 30000)) };
        try { ensureScheduler(); scheduler.postMessage({ type: 'run', runId: active.id, graph, inputs, sources: active.sources }); }
        catch (error) { stop(); finish(null, error); }
      });
    },
    cancel,
    clearCache() { if (active) cancel(); else stop(); },
    destroy() { cancel(); disposed = true; },
    getStats() { return { workers: Number(!!scheduler) + Number(!!computer), running: !!active }; },
  };
}
