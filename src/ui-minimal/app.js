/*
 * src/ui-minimal/app.js — Ultra-Minimal Native UI Thin Adapter Orchestrator.
 * Imports EXCLUSIVELY from ../engine/ and intra-ui-minimal modules (zero src/ui/*, zero src/core/*, zero themes/fonts).
 */
import {
  engine,
  controllers,
  h,
  L,
  appState,
  applyReduceMotion,
  routeVisible,
  PRESENTATION_CHANGE,
} from './dom.js';
import { initTopbar, syncTopbarText, initSideNav, rebuildSideNav, syncActiveNavLink } from './shell.js';
import { renderHomeView } from './views/homeView.js';
import { renderOpView } from './views/opView.js';
import { renderRecipeView } from './views/recipeView.js';
import { renderGmView } from './views/gmView.js';
import {
  renderInspectView,
  renderCodeImageView,
  renderQuickConvView,
  renderAllOpsView,
  renderPluginsView,
  renderToolsView,
  renderAboutView,
} from './views/domainViews.js';

let _routeGen = 0;

async function handleRoute() {
  const gen = ++_routeGen;
  const host = document.getElementById('minWorkspace');
  if (!host) return;
  appState.disposeView?.();
  appState.disposeView = null;

  const r = controllers.navigation.getState().route;
  appState.route = r;
  syncTopbarText();
  syncActiveNavLink();

  try {
    if (!routeVisible(r.view, engine.getOp(r.opId))) {
      host.replaceChildren(h('p', { role: 'status', 'data-feature-hidden': '' },
        L('此功能已被“屏蔽CTF相关功能”隐藏，可在扩展中恢复。', 'This feature is hidden. Restore it in Extensions.'), ' ',
        h('a', { href: '#/plugins' }, L('扩展', 'Extensions'))));
      return;
    }
    if (r.view === 'home') renderHomeView(host);
    else if (r.view === 'op') await renderOpView(host, r.opId, r.query);
    else if (r.view === 'recipe') await renderRecipeView(host, 'recipe');
    else if (r.view === 'nodes') await renderRecipeView(host, 'nodes');
    else if (r.view === 'gm') await renderGmView(host, 'gm');
    else if (r.view === 'audit') await renderGmView(host, 'audit');
    else if (r.view === 'gmeval') await renderGmView(host, 'eval');
    else if (r.view === 'inspect') renderInspectView(host);
    else if (r.view === 'codeimg') renderCodeImageView(host);
    else if (r.view === 'quickconv') renderQuickConvView(host);
    else if (r.view === 'all') renderAllOpsView(host);
    else if (r.view === 'plugins') renderPluginsView(host);
    else if (r.view === 'tools') await renderToolsView(host);
    else if (r.view === 'about') renderAboutView(host);
    else {
      host.replaceChildren(
        h('h1', null, L('未找到页面', 'Route Not Found')),
        h('p', null, h('a', { href: '#/home' }, L('返回首页', 'Back to Home'))),
      );
    }
  } catch (err) {
    if (gen !== _routeGen) return;
    host.replaceChildren(h('h1', null, L('渲染异常', 'Render Error')), h('pre', null, String(err?.stack || err)));
  }
}

function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (!typing && e.key === '/')) {
      e.preventDefault();
      const s = document.getElementById('minSearch');
      if (s) { s.focus(); s.select(); }
    }
  });
}

async function boot() {
  applyReduceMotion();
  try { await engine.i18n.initLocale(); } catch { /* ignore */ }
  document.documentElement.lang = engine.i18n.getLocale();
  document.documentElement.dir = engine.i18n.getDir();
  appState.routeRefresh = handleRoute;

  initTopbar();
  initSideNav();
  initShortcuts();

  controllers.navigation.subscribe(() => { handleRoute(); });
  window.addEventListener(PRESENTATION_CHANGE, () => {
    rebuildSideNav(true);
    if (appState.route.view !== 'plugins') handleRoute();
  });

  await handleRoute();
  engine.init?.().then((info) => {
    if (!info) return;
    appState.initInfo = info;
    syncTopbarText();
  }).catch(() => {});
}

boot().catch((err) => {
  const host = document.getElementById('minWorkspace');
  if (host) host.replaceChildren(h('h1', null, 'Bootstrap Failed'), h('pre', null, String(err?.stack || err)));
});
