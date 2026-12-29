/* Renderer-independent route parsing and view ownership. */
export const APPLICATION_ROUTES = Object.freeze(['home', 'op', 'recipe', 'nodes', 'gm', 'audit', 'gmeval', 'inspect', 'codeimg', 'quickconv', 'all', 'plugins', 'tools', 'about']);
const aliases = Object.freeze({ '': 'home', smart: 'home', exhaust: 'home', gmhub: 'gm', references: 'all' });

export function parseApplicationRoute(hash = '') {
  const raw = String(hash).replace(/^#/, '');
  const split = raw.indexOf('?');
  const path = (split < 0 ? raw : raw.slice(0, split)).replace(/^\//, '');
  const query = new URLSearchParams(split < 0 ? '' : raw.slice(split + 1));
  if (path.startsWith('op/')) {
    let opId;
    try { opId = decodeURIComponent(path.slice(3)); }
    catch { return { view: 'unknown', opId: path.slice(3), query }; }
    if (opId === 'hexView') return { view: 'inspect', opId: null, query };
    return { view: opId ? 'op' : 'unknown', opId, query };
  }
  const view = aliases[path] || path;
  return { view: APPLICATION_ROUTES.includes(view) && view !== 'op' ? view : 'unknown', opId: null, query };
}

export function createViewOwnership() {
  let revision = 0, dispose = null;
  return {
    begin() {
      revision++;
      const previous = dispose; dispose = null; previous?.();
      const current = revision;
      return {
        isCurrent: () => revision === current,
        own(fn) { if (revision === current) dispose = fn; else fn?.(); },
      };
    },
    dispose() { revision++; const previous = dispose; dispose = null; previous?.(); },
  };
}
