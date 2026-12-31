/*
 * src/engine/controllers/navigationController.js — Headless route, catalog, favorites & search controller.
 * Zero DOM, zero window/localStorage hardcoding; operates solely via engine + PlatformAdapter.
 */
import { APPLICATION_ROUTES, parseApplicationRoute, createViewOwnership } from '../applicationController.js';
import { categoryVisible, operationVisible, routeVisible } from '../presentationPreferences.js';

const FAVORITES_KEY = 'navigation.favorites';

export function createNavigationController({ engine, platform }) {
  const ownership = createViewOwnership();
  const listeners = new Set();
  let currentRoute = parseApplicationRoute(platform.route.read());
  let favorites = new Set();
  let searchQuery = '';

  const emit = () => {
    const snap = getState();
    for (const fn of listeners) fn(snap);
  };

  const ready = Promise.resolve()
    .then(() => platform.storage.read('preferences', FAVORITES_KEY))
    .then((saved) => {
      if (Array.isArray(saved)) favorites = new Set(saved.filter((x) => typeof x === 'string'));
      emit();
    })
    .catch(() => {});

  const stopRoute = platform.route.subscribe((nextHash) => {
    currentRoute = parseApplicationRoute(nextHash);
    emit();
  });

  function getState() {
    return {
      route: currentRoute,
      routes: APPLICATION_ROUTES,
      favorites: [...favorites],
      searchQuery,
    };
  }

  function navigate(hash) {
    const parsed = parseApplicationRoute(hash);
    const opId = parsed.view === 'op' && parsed.opId
      ? (engine.canonicalOpId ? engine.canonicalOpId(parsed.opId) : parsed.opId)
      : '';
    const op = opId ? engine.getOp(opId) : null;
    if (parsed.view !== 'unknown' && !routeVisible(parsed.view, op)) {
      return { ok: false, reason: 'route-masked', route: parsed };
    }
    platform.route.navigate(hash);
    currentRoute = parseApplicationRoute(platform.route.read());
    emit();
    return { ok: true, route: currentRoute };
  }

  function getCatalog() {
    const raw = engine.getCatalogTree();
    return raw
      .filter((c) => categoryVisible(c.id))
      .map((c) => ({
        ...c,
        ops: (c.ops || []).filter((op) => operationVisible(op)),
      }))
      .filter((c) => c.ops.length > 0);
  }

  function search(query, { limit = 40 } = {}) {
    searchQuery = String(query || '');
    const hits = engine.searchOps(searchQuery, { limit: 0 });
    const visible = hits.filter((h) => operationVisible(h.op || engine.getOp(h.id)));
    return limit > 0 ? visible.slice(0, limit) : visible;
  }

  async function toggleFavorite(opId) {
    const id = engine.canonicalOpId ? engine.canonicalOpId(opId) : String(opId || '');
    if (!id) return false;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    await platform.storage.write('preferences', FAVORITES_KEY, [...favorites]);
    emit();
    return favorites.has(id);
  }

  function isFavorite(opId) {
    const id = engine.canonicalOpId ? engine.canonicalOpId(opId) : String(opId || '');
    return favorites.has(id);
  }

  return {
    ready,
    getState,
    navigate,
    getCatalog,
    search,
    toggleFavorite,
    isFavorite,
    beginView: () => ownership.begin(),
    subscribe(fn) {
      listeners.add(fn);
      fn(getState());
      return () => listeners.delete(fn);
    },
    dispose() {
      stopRoute?.();
      ownership.dispose();
      listeners.clear();
    },
  };
}
