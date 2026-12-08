/*
 * src/ui-minimal/app.js — Ultra-Minimal Native UI Orchestrator (100% parity with index.html / src/main.js).
 *
 * STRICT ARCHITECTURAL CONTRACT:
 * - Zero src/ui/*, zero src/ui-kit/*, zero direct src/core/*, zero custom fonts, zero themes.
 * - Zero usage history persistence (agent.md §7.1 no-history redline).
 * - All 14 routes + query parameters + redirects (#/op/hexView -> #/inspect, #/references -> #/all,
 *   #/exhaust -> #/home, #/gmhub -> #/gm) + PWA Service Worker registration.
 */
import { engine, el, L, appState, navigate } from "./lib/ctx.js";
import { initTopbar, syncTopbarText, syncFullUiLink } from "./shell/topbar.js";
import { initSideNav, renderSideNav } from "./shell/sideNav.js";
import { renderHomeView } from "./views/homeView.js";
import { renderOpView } from "./views/opView.js";
import { renderRecipeView } from "./views/recipeView.js";
import { renderNodeGraphView } from "./views/nodeGraphView.js";
import { renderGmView } from "./views/gmView.js";
import { renderInspectView } from "./views/inspectView.js";
import { renderQuickConvView } from "./views/quickConvView.js";
import { renderCodeImageView } from "./views/codeImageView.js";
import { renderAllOpsView, renderPluginsView, renderLocalToolsView, renderAboutView } from "./views/secondaryViews.js";

function parseHash() {
  const raw = location.hash || "#/home";
  const [pathPart, queryPart] = raw.split("?");
  const query = new URLSearchParams(queryPart || "");
  const clean = pathPart.replace(/^#/, "") || "/home";

  if (clean === "/" || clean === "/home" || clean === "/exhaust") {
    return { view: "home", opId: null, query };
  }
  if (clean.startsWith("/op/")) {
    const id = decodeURIComponent(clean.slice(4));
    return { view: "op", opId: id, query };
  }
  if (clean === "/recipe") return { view: "recipe", opId: null, query };
  if (clean === "/nodes") return { view: "nodes", opId: null, query };
  if (clean === "/gm" || clean === "/gmhub") return { view: "gm", opId: null, query };
  if (clean === "/audit") return { view: "audit", opId: null, query };
  if (clean === "/gmeval") return { view: "gmeval", opId: null, query };
  if (clean === "/inspect") return { view: "inspect", opId: null, query };
  if (clean === "/codeimg") return { view: "codeimg", opId: null, query };
  if (clean === "/quickconv") return { view: "quickconv", opId: null, query };
  if (clean === "/all" || clean === "/references") return { view: "all", opId: null, query };
  if (clean === "/plugins") return { view: "plugins", opId: null, query };
  if (clean === "/tools") return { view: "tools", opId: null, query };
  if (clean === "/about") return { view: "about", opId: null, query };
  return { view: "unknown", opId: clean, query };
}

let _routeGen = 0;

async function handleRoute() {
  const gen = ++_routeGen;
  const host = document.getElementById("minWorkspace");
  if (!host) return;

  const r = parseHash();
  appState.route = r;
  syncTopbarText();
  syncFullUiLink();
  renderSideNav();

  try {
    if (r.view === "home") {
      renderHomeView(host, r.query);
    } else if (r.view === "op") {
      await renderOpView(host, r.opId, r.query);
    } else if (r.view === "recipe") {
      await renderRecipeView(host, r.query);
    } else if (r.view === "nodes") {
      await renderNodeGraphView(host, { embedded: false });
    } else if (r.view === "gm") {
      await renderGmView(host, r.query);
    } else if (r.view === "audit") {
      await renderGmView(host, r.query, "audit");
    } else if (r.view === "gmeval") {
      await renderGmView(host, r.query, "eval");
    } else if (r.view === "inspect") {
      await renderInspectView(host);
    } else if (r.view === "codeimg") {
      await renderCodeImageView(host);
    } else if (r.view === "quickconv") {
      await renderQuickConvView(host);
    } else if (r.view === "all") {
      renderAllOpsView(host);
    } else if (r.view === "plugins") {
      await renderPluginsView(host);
    } else if (r.view === "tools") {
      await renderLocalToolsView(host);
    } else if (r.view === "about") {
      await renderAboutView(host);
    } else {
      host.replaceChildren(
        el("h1", null, L("未找到页面", "Route Not Found")),
        el("p", null, L(`未知路由：${r.opId}`, `Unknown route: ${r.opId}`)),
        el("p", null, el("a", { href: "#/home" }, L("返回首页 · 一把梭", "Back to Home"))),
      );
    }
  } catch (e) {
    if (gen !== _routeGen) return;
    host.replaceChildren(
      el("h1", null, L("页面渲染异常", "View Render Error")),
      el("pre", null, String(e?.stack || e?.message || e)),
      el("p", null, el("a", { href: "#/home" }, L("返回首页", "Back to Home"))),
    );
  }
}

function initGlobalShortcuts() {
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      const s = document.getElementById("minSearch");
      if (s) { s.focus(); s.select(); }
    } else if (!isTyping && e.key === "/") {
      e.preventDefault();
      const s = document.getElementById("minSearch");
      if (s) { s.focus(); s.select(); }
    }
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* ignore in restricted context */ });
  });
}

async function boot() {
  const initInfo = await engine.init();
  appState.initInfo = initInfo;
  appState.routeRefresh = handleRoute;

  document.documentElement.lang = engine.i18n.getLocale();
  document.documentElement.dir = engine.i18n.getDir();

  initTopbar();
  initSideNav();
  initGlobalShortcuts();
  registerServiceWorker();

  // Restore previously enabled local plugins (matching index.html restorePlugins)
  try {
    const ph = await engine.views.extraPlugins.loadHost();
    if (typeof ph.restoreEnabled === "function") await ph.restoreEnabled();
    renderSideNav();
  } catch { /* non-fatal */ }

  window.addEventListener("hashchange", handleRoute);
  await handleRoute();

  // Idle background preload
  if (typeof engine.preloadIdle === "function") {
    try { engine.preloadIdle(); } catch { /* ignore */ }
  }
}

boot().catch((e) => {
  const host = document.getElementById("minWorkspace");
  if (host) {
    host.replaceChildren(
      el("h1", null, "Bootstrap Failed"),
      el("pre", null, String(e?.stack || e?.message || e)),
    );
  }
});
