/*
 * src/ui-minimal/app.js — Ultra-Minimal Native UI Orchestrator (100% parity with index.html / src/main.js).
 *
 * STRICT ARCHITECTURAL CONTRACT:
 * - Zero src/ui/*, zero src/ui-kit/*, zero direct src/core/*, zero custom fonts, zero themes.
 * - Zero usage history persistence (agent.md §7.1 no-history redline).
 * - All 14 routes + query parameters + redirects (#/op/hexView -> #/inspect, #/references -> #/all,
 *   #/exhaust -> #/home, #/gmhub -> #/gm) + PWA Service Worker registration.
 */
import { engine, el, L, appState, applyReduceMotion, routeVisible, PRESENTATION_CHANGE } from "./lib/ctx.js";
import { initTopbar, syncTopbarText } from "./shell/topbar.js";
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

  if (clean === "/" || clean === "/home" || clean === "/exhaust" || clean === "/smart") {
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
  if (r.view !== "recipe" && r.view !== "nodes") {
    appState.recipeQuickAdd = null;
  }
  syncTopbarText();
  renderSideNav();

  try {
    if (!routeVisible(r.view, engine.getOp(r.opId))) {
      host.replaceChildren(el('p', { role: 'status', 'data-feature-hidden': '' },
        L('此功能已被“屏蔽CTF相关功能”隐藏，可在扩展中恢复。', 'This feature is hidden. Restore it in Extensions.'), ' ',
        el('a', { href: '#/plugins' }, L('扩展', 'Extensions'))));
      return;
    }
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

let swRefreshPending = false;

function showSwUpdateBanner(reg, waitingWorker) {
  const banner = document.getElementById("minSwUpdateBanner");
  const btn = document.getElementById("minSwUpdateBtn");
  const dismiss = document.getElementById("minSwUpdateDismiss");
  const txt = document.getElementById("minSwUpdateText");
  if (!banner || !btn) return;
  if (txt) txt.textContent = L("检测到新版本已就绪，点击立即刷新更新", "A new version is ready. Click to reload and update.");
  btn.textContent = L("立即刷新更新", "Reload & Update");
  banner.hidden = false;
  btn.onclick = () => {
    const waiting = reg.waiting || waitingWorker;
    if (!waiting) return;
    swRefreshPending = true;
    banner.hidden = true;
    try { waiting.postMessage("SKIP_WAITING"); } catch { swRefreshPending = false; }
  };
  if (dismiss) dismiss.onclick = () => { banner.hidden = true; };
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  let reloading = false;
  // 仅用户主动点击更新按钮时走 SKIP_WAITING -> controllerchange -> reload，绝不因首次 clients.claim() 自动刷新。
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!swRefreshPending || reloading) return;
    swRefreshPending = false;
    reloading = true;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" }).then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) showSwUpdateBanner(reg, reg.waiting);
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            showSwUpdateBanner(reg, nw);
          }
        });
      });
    }).catch(() => { /* ignore in restricted context */ });
  });
}

async function restorePluginsAsync() {
  try {
    const ph = await engine.plugins.loadHost();
    let pluginRefreshQueued = false;
    const onChange = () => {
      if (pluginRefreshQueued) return;
      pluginRefreshQueued = true;
      queueMicrotask(() => {
        pluginRefreshQueued = false;
        renderSideNav({ force: true });
        if (typeof engine.warmupSearchIndex === "function") engine.warmupSearchIndex();
        if (appState.route.view === "all") {
          handleRoute();
          return;
        }
        if (appState.route.view === "op" && appState.route.opId) {
          const curOp = engine.getOp(engine.canonicalOpId(appState.route.opId));
          const host = document.getElementById("minWorkspace");
          if (curOp && host && !host.querySelector(".min-op-workbench, .min-op-header")) {
            handleRoute();
          }
        }
      });
    };
    if (typeof ph.onPluginsChange === "function") {
      ph.onPluginsChange(onChange);
    }
    const builtins = {};
    try {
      builtins["hello-cipher"] = await engine.plugins.loadHelloCipher();
    } catch { /* optional */ }
    if (typeof ph.restoreEnabled === "function") {
      await ph.restoreEnabled(builtins);
    }
    if (typeof engine.warmupSearchIndex === "function") engine.warmupSearchIndex();
  } catch { /* non-fatal */ }
}

async function boot() {
  applyReduceMotion();
  if (typeof globalThis !== "undefined") {
    globalThis.__ebctfT = engine.i18n.t;
  }
  try {
    await engine.i18n.initLocale();
  } catch { /* ignore */ }

  const fallbackLicense = engine.env.OPENSOURCE_LICENSE;
  appState.initInfo = {
    version: engine.version,
    locale: engine.i18n.getLocale(),
    dir: engine.i18n.getDir(),
    license: fallbackLicense,
    branding: engine.env.resolveLicenseBranding(fallbackLicense),
    appName: engine.env.displayAppName(engine.i18n.getLocale(), fallbackLicense),
    opCount: engine.OPS.length,
    categoryCount: engine.CATEGORIES.length,
  };
  appState.routeRefresh = handleRoute;

  document.documentElement.lang = engine.i18n.getLocale();
  document.documentElement.dir = engine.i18n.getDir();

  initTopbar();
  initSideNav();
  initGlobalShortcuts();
  registerServiceWorker();

  // Render the visible route immediately without waiting on license I/O or plugin restoration.
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener(PRESENTATION_CHANGE, () => {
    renderSideNav({ force: true });
    document.getElementById('minSearch')?.dispatchEvent(new Event('input', { bubbles: true }));
    if (appState.route.view !== 'plugins') handleRoute();
  });
  window.addEventListener('storage', event => {
    if (['ebcrypto-hide-ctf', 'ebcrypto-node-view-enabled', null].includes(event.key)) {
      window.dispatchEvent(new Event(PRESENTATION_CHANGE));
      if (appState.route.view === 'plugins') handleRoute();
    }
  });
  await handleRoute();

  // Asynchronous license verification & engine metadata completion (never blocks first paint).
  engine.init().then((initInfo) => {
    if (!initInfo) return;
    appState.initInfo = initInfo;
    syncTopbarText();
    renderSideNav();
    if (appState.route.view === "about") {
      handleRoute();
    }
  }).catch(() => { /* keep open-source fallback */ });

  // Restore previously enabled local plugins and start idle preload after initial load completes.
  const startBackgroundWork = () => {
    restorePluginsAsync();
    if (typeof engine.warmupSearchIndex === "function") {
      engine.warmupSearchIndex();
      if (engine.edu && typeof engine.edu.ready === "function") {
        engine.edu.ready().then(() => engine.warmupSearchIndex()).catch(() => {});
      }
    }
    if (typeof engine.preloadIdle === "function") {
      try { engine.preloadIdle(); } catch { /* ignore */ }
    }
  };
  if (document.readyState === "complete") {
    setTimeout(startBackgroundWork, 0);
  } else {
    window.addEventListener("load", startBackgroundWork, { once: true });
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
