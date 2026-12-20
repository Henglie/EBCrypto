/*
 * src/ui-minimal/shell/sideNav.js — 1:1 mirror of src/ui/sideNav.js.
 *
 * Includes:
 * - Collapse/expand rail toggle (ebctf_nav_collapsed) + draggable resizer (180–480px, dblclick reset)
 * - Exact pinned Top 6 routes (#/home, #/recipe, #/gm, #/inspect, #/codeimg, #/quickconv)
 * - Favorites section right before `base` category (ZERO recentOps history per agent.md §7.1!)
 * - Collapsible categories with lazy <ul> population on <details> toggle, family groupings (`FamilyName ×N`),
 *   stegSolve 1st in stegoFile, #/audit inside crypto, #/gmeval inside analysis, EXE / Python / Ref badges,
 *   plugin section header, quick-add `+` button when on #/recipe or #/nodes, and O(1) incremental active sync.
 */
import {
  engine,
  el,
  L,
  tKey,
  STORAGE_KEYS,
  getFavorites,
  toggleFavorite,
  appState,
  visibleCatalog, operationVisible, routeVisible,
} from "../lib/ctx.js";

const _openCats = new Set(["fav"]);

let _built = false;
let _lastSig = "";
let _lastFavKey = "";
let _lastHasRecipeAdd = false;
let _pinnedLinks = new Map();
let _catRecords = new Map();
let _favRecord = null;
const _activeLinks = new Set();

function applyNavCollapsed(collapsed) {
  const layout = document.getElementById("minLayout");
  if (!layout) return;
  layout.setAttribute("data-nav-collapsed", collapsed ? "1" : "0");
  try { localStorage.setItem(STORAGE_KEYS.navCollapsed, collapsed ? "1" : "0"); } catch { /* ignore */ }
}

function isNavCollapsed() {
  try { return localStorage.getItem(STORAGE_KEYS.navCollapsed) === "1"; } catch { return false; }
}

export function initSideNavResizer() {
  const layout = document.getElementById("minLayout");
  const resizer = document.getElementById("minNavResizer");
  if (!layout || !resizer) return;

  try {
    const saved = Number(localStorage.getItem(STORAGE_KEYS.navWidth));
    if (saved >= 180 && saved <= 480) {
      layout.style.setProperty("--min-nav-w", `${saved}px`);
    }
  } catch { /* ignore */ }

  let dragging = false;
  resizer.addEventListener("pointerdown", (e) => {
    if (isNavCollapsed()) return;
    dragging = true;
    resizer.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  resizer.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const isRtl = document.documentElement.dir === "rtl";
    const w = Math.max(180, Math.min(480, Math.round(isRtl ? window.innerWidth - e.clientX : e.clientX)));
    layout.style.setProperty("--min-nav-w", `${w}px`);
    try { localStorage.setItem(STORAGE_KEYS.navWidth, String(w)); } catch { /* ignore */ }
  });
  const endDrag = () => { dragging = false; };
  resizer.addEventListener("pointerup", endDrag);
  resizer.addEventListener("pointercancel", endDrag);
  resizer.addEventListener("dblclick", () => {
    layout.style.removeProperty("--min-nav-w");
    try { localStorage.removeItem(STORAGE_KEYS.navWidth); } catch { /* ignore */ }
  });
  resizer.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const cur = parseInt(getComputedStyle(layout).getPropertyValue("--min-nav-w"), 10) || 264;
    const next = Math.max(180, Math.min(480, cur + (e.key === "ArrowRight" ? 16 : -16)));
    layout.style.setProperty("--min-nav-w", `${next}px`);
    try { localStorage.setItem(STORAGE_KEYS.navWidth, String(next)); } catch { /* ignore */ }
  });
}

const CAT_SHORT = Object.freeze({
  base: "Bs",
  text: "Tx",
  textProcessing: "Tp",
  fancy: "Fn",
  esolang: "Es",
  cn: "中",
  classic: "Cl",
  block: "Bk",
  stream: "St",
  asym: "As",
  zeroKnowledge: "ZK",
  lattice: "Lt",
  postQuantum: "PQ",
  modern: "Md",
  hash: "Hs",
  radix: "Rx",
  analysis: "An",
  crypto: "Cr",
  archive: "Ar",
  crack: "Ck",
  forensic: "Fr",
  filefmt: "Ff",
  data: "Dt",
  image: "Im",
  audio: "Au",
  stegoText: "ST",
  stegoFile: "SF",
  teaching: "Ed",
});

function shortCatBadge(cat) {
  if (CAT_SHORT[cat.id]) return CAT_SHORT[cat.id];
  const chars = [...String(cat.name || cat.id || "?")];
  return chars.slice(0, 2).join("");
}

function makeDragProps(opId) {
  return {
    draggable: "true",
    ondragstart: (e) => {
      try {
        e.dataTransfer?.setData("text/ebctf-op", opId);
        e.dataTransfer?.setData("text/plain", opId);
      } catch { /* ignore */ }
    },
  };
}

function hasRecipeQuickAdd() {
  return typeof appState.recipeQuickAdd === "function";
}

function triggerRecipeQuickAdd(opId) {
  if (typeof appState.recipeQuickAdd === "function") {
    appState.recipeQuickAdd(opId);
  }
}

function skeletonSignature(tree, collapsed) {
  const parts = new Array(tree.length);
  for (let i = 0; i < tree.length; i++) {
    const c = tree[i];
    parts[i] = `${c.id}:${c.count}:${c.entries.length}`;
  }
  return `${engine.i18n.getLocale()}|${collapsed ? 1 : 0}|${parts.join(",")}`;
}

function validFavoriteIds() {
  return getFavorites().filter((id) => operationVisible(engine.getOp(id)));
}

function populateFavoritesList(favRec, favIds, showRecipeAdd) {
  favRec.opLinks.clear();
  const ul = favRec.ul || el("ul");
  const frag = document.createDocumentFragment();
  if (!favIds.length) {
    frag.append(el("li", null, el("small", null, L("暂无收藏", "No favorites yet"))));
  } else {
    for (const id of favIds) {
      const op = engine.getOp(id);
      if (!op) continue;
      const link = el("a", {
        href: "#/op/" + encodeURIComponent(id),
        ...makeDragProps(id),
      }, engine.opName(op));
      favRec.opLinks.set(id, link);
      const li = el("li", null,
        link,
        el("button", {
          type: "button",
          title: L("取消收藏", "Remove favorite"),
          onclick: () => { toggleFavorite(id); renderSideNav(); },
        }, "×"),
      );
      if (showRecipeAdd && !op.referenceOnly) {
        li.append(el("button", {
          type: "button",
          title: L("加入配方", "Add"),
          onclick: () => triggerRecipeQuickAdd(id),
        }, "+"));
      }
      frag.append(li);
    }
  }
  ul.replaceChildren(frag);
  if (!favRec.ul) {
    favRec.ul = ul;
    favRec.det.append(ul);
  }
  favRec.populated = true;
  favRec.recipeMode = showRecipeAdd;
}

function syncFavoritesSection(favIds, showRecipeAdd) {
  if (!_favRecord) return;
  const titleText = `${tKey("ui.nav.favorites", "收藏", "Favorites")} (${favIds.length})`;
  _favRecord.summary.setAttribute("title", titleText);
  _favRecord.countEl.textContent = `(${favIds.length})`;
  if (favIds.length === 0 && !_favRecord.det.open) {
    _favRecord.det.open = false;
  }
  if (_favRecord.det.open || _favRecord.populated) {
    populateFavoritesList(_favRecord, favIds, showRecipeAdd);
  }
}

function populateCategoryList(rec, showRecipeAdd) {
  if (rec.populated && rec.recipeMode === showRecipeAdd) return;
  for (const link of rec.opLinks.values()) _activeLinks.delete(link);
  for (const link of rec.famLinks.values()) _activeLinks.delete(link);
  for (const link of rec.specialLinks.values()) _activeLinks.delete(link);
  rec.opLinks.clear();
  rec.famLinks.clear();
  rec.specialLinks.clear();

  const cat = rec.cat;
  const ul = rec.ul || el("ul");
  const frag = document.createDocumentFragment();

  // Special domain shortcuts mirroring src/ui/sideNav.js
  if (cat.id === "crypto") {
    const auditLink = el("a", {
      href: "#/audit",
    }, L("● 智能弱点诊断（RSA / ECC / 分组）", "● Smart Weakness Audit"));
    rec.specialLinks.set("audit", auditLink);
    frag.append(el("li", null, auditLink));
  }
  if (cat.id === "analysis") {
    const gmEvalLink = el("a", {
      href: "#/gmeval",
    }, L("● 密评量化评估", "● GM Quantitative Eval"));
    rec.specialLinks.set("gmeval", gmEvalLink);
    frag.append(el("li", null, gmEvalLink));
  }

  for (const entry of cat.entries) {
    if (entry.kind === "family") {
      const link = el("a", {
        href: "#/op/" + encodeURIComponent(entry.defaultOpId),
        title: entry.members.map((m) => m.name).join(" / "),
        ...makeDragProps(entry.defaultOpId),
      }, `${entry.name} ×${entry.count}`);
      rec.famLinks.set(entry.family, link);
      const li = el("li", null, link);
      if (showRecipeAdd) {
        li.append(el("button", {
          type: "button",
          title: L("加入配方", "Add"),
          onclick: () => triggerRecipeQuickAdd(entry.defaultOpId),
        }, "+"));
      }
      frag.append(li);
    } else {
      const badge = entry.requiresBridge
        ? " [EXE]"
        : entry.scope === "local-python"
          ? " [Python]"
          : entry.referenceOnly
            ? " [Ref]"
            : "";
      const link = el("a", {
        href: "#/op/" + encodeURIComponent(entry.id),
        ...makeDragProps(entry.id),
      }, entry.name + badge);
      rec.opLinks.set(entry.id, link);
      const li = el("li", null, link);
      if (showRecipeAdd && !entry.referenceOnly) {
        li.append(el("button", {
          type: "button",
          title: L("加入配方", "Add"),
          onclick: () => triggerRecipeQuickAdd(entry.id),
        }, "+"));
      }
      frag.append(li);
    }
  }

  ul.replaceChildren(frag);
  if (!rec.ul) {
    rec.ul = ul;
    rec.det.append(ul);
  }
  rec.populated = true;
  rec.recipeMode = showRecipeAdd;
}

function syncActiveHighlights() {
  const curView = appState.route.view;
  const curOpId = appState.route.opId;
  const activeOp = curView === "op" && curOpId ? engine.getOp(curOpId) : null;
  const nextActive = new Set();

  for (const [view, link] of _pinnedLinks) {
    if (curView === view || (view === "recipe" && curView === "nodes")) {
      nextActive.add(link);
    }
  }

  if (curView === "op" && curOpId) {
    if (_favRecord && _favRecord.populated) {
      const favLink = _favRecord.opLinks.get(curOpId);
      if (favLink) nextActive.add(favLink);
    }
    if (activeOp) {
      const catRec = _catRecords.get(activeOp.cat);
      if (catRec && catRec.populated) {
        const directLink = catRec.opLinks.get(curOpId) || catRec.opLinks.get(activeOp.id);
        if (directLink) nextActive.add(directLink);
        if (activeOp.family) {
          const famLink = catRec.famLinks.get(activeOp.family);
          if (famLink) nextActive.add(famLink);
        }
      }
    }
  } else if (curView === "audit") {
    const rec = _catRecords.get("crypto");
    const link = rec && rec.populated ? rec.specialLinks.get("audit") : null;
    if (link) nextActive.add(link);
  } else if (curView === "gmeval") {
    const rec = _catRecords.get("analysis");
    const link = rec && rec.populated ? rec.specialLinks.get("gmeval") : null;
    if (link) nextActive.add(link);
  }

  for (const prev of _activeLinks) {
    if (!nextActive.has(prev)) {
      prev.removeAttribute("aria-current");
      _activeLinks.delete(prev);
    }
  }
  for (const next of nextActive) {
    if (!_activeLinks.has(next)) {
      next.setAttribute("aria-current", "page");
      _activeLinks.add(next);
    }
  }
}

function buildSkeleton(nav, tree, collapsed, favIds, showRecipeAdd) {
  _pinnedLinks = new Map();
  _catRecords = new Map();
  _favRecord = null;
  _activeLinks.clear();

  const frag = document.createDocumentFragment();

  // 1. Rail collapse toggle
  frag.append(
    el("div", { class: "min-nav-toggle-row" },
      el("button", {
        type: "button",
        title: collapsed ? L("展开侧栏", "Expand sidebar") : L("收起侧栏", "Collapse sidebar"),
        "aria-expanded": String(!collapsed),
        onclick: () => {
          applyNavCollapsed(!isNavCollapsed());
          renderSideNav({ force: true });
        },
      }, collapsed ? "→" : "← " + L("收起", "Collapse")),
    ),
  );

  // 2. Pinned Top 6 Routes (1:1 identical order to src/ui/sideNav.js)
  const pinned = [
    { view: "home", href: "#/home", short: "H", label: tKey("cat.home", "首页 · 一把梭", "Home · Auto") },
    { view: "recipe", href: "#/recipe", short: "R", label: tKey("ui.nav.recipe", "配方链", "Recipe") },
    { view: "gm", href: "#/gm", short: "GM", label: tKey("ui.nav.gm", "国密合规", "GM Compliance") },
    { view: "inspect", href: "#/inspect", short: "I", label: tKey("ui.nav.inspect", "字符显示器", "Inspector") },
    { view: "codeimg", href: "#/codeimg", short: "C", label: tKey("ui.nav.codeimg", "编码图鉴", "Code Images") },
    { view: "quickconv", href: "#/quickconv", short: "Q", label: tKey("ui.nav.quickconv", "快速换算", "Quick Convert") },
  ];
  const pinnedWrap = el("div", { class: "min-nav-pinned" });
  for (const p of pinned) {
    if (!routeVisible(p.view)) continue;
    const link = el("a", {
      class: "min-nav-link",
      href: p.href,
      title: p.label,
    },
      el("span", { class: "min-nav-short" }, collapsed ? `[${p.short}]` : ""),
      el("span", { class: "min-nav-label" }, p.label),
    );
    _pinnedLinks.set(p.view, link);
    pinnedWrap.append(link);
  }
  frag.append(pinnedWrap, el("hr", { class: "min-nav-sep" }));

  // 3. Categories + Favorites right before `base` (exact src/ui/sideNav.js placement)
  let pluginHeaderAdded = false;
  let favInserted = false;

  const buildFavoritesDetails = () => {
    const isOpen = _openCats.has("fav") && favIds.length > 0;
    const countEl = el("span", { class: "min-nav-count" }, `(${favIds.length})`);
    const summary = el("summary", {
      title: `${tKey("ui.nav.favorites", "收藏", "Favorites")} (${favIds.length})`,
      onclick: (e) => {
        if (isNavCollapsed()) {
          e.preventDefault();
          _openCats.add("fav");
          applyNavCollapsed(false);
          renderSideNav({ force: true });
        }
      },
    },
      el("span", { class: "min-nav-short", "aria-hidden": "true" }, "★"),
      el("span", { class: "min-nav-label" }, "★ " + tKey("ui.nav.favorites", "收藏", "Favorites")),
      countEl,
    );
    const det = el("details", {
      id: "minNavFavs",
      open: isOpen,
      ontoggle: (e) => {
        if (e.currentTarget.open) {
          _openCats.add("fav");
          if (_favRecord) {
            const ids = validFavoriteIds();
            populateFavoritesList(_favRecord, ids, hasRecipeQuickAdd());
            syncActiveHighlights();
          }
        } else {
          _openCats.delete("fav");
        }
      },
    }, summary);
    _favRecord = {
      det,
      summary,
      countEl,
      ul: null,
      populated: false,
      recipeMode: showRecipeAdd,
      opLinks: new Map(),
    };
    if (isOpen) {
      populateFavoritesList(_favRecord, favIds, showRecipeAdd);
    }
    return det;
  };

  for (const cat of tree) {
    if (cat.plugin && !pluginHeaderAdded) {
      pluginHeaderAdded = true;
      frag.append(el("hr", { class: "min-nav-sep" }));
      frag.append(el("div", { class: "min-nav-plugin-title" }, tKey("ui.nav.extSection", "扩展算法", "Extensions")));
    }
    if (!favInserted && cat.id === "base") {
      favInserted = true;
      frag.append(buildFavoritesDetails());
    }

    const isOpen = _openCats.has(cat.id);
    const rec = {
      cat,
      det: null,
      ul: null,
      populated: false,
      recipeMode: showRecipeAdd,
      opLinks: new Map(),
      famLinks: new Map(),
      specialLinks: new Map(),
    };
    const det = el("details", {
      "data-cat": cat.id,
      open: isOpen,
      ontoggle: (e) => {
        if (e.currentTarget.open) {
          _openCats.add(cat.id);
          populateCategoryList(rec, hasRecipeQuickAdd());
          syncActiveHighlights();
        } else {
          _openCats.delete(cat.id);
        }
      },
    },
      el("summary", {
        title: `${cat.name} (${cat.count})`,
        onclick: (e) => {
          if (isNavCollapsed()) {
            e.preventDefault();
            _openCats.add(cat.id);
            applyNavCollapsed(false);
            renderSideNav({ force: true });
          }
        },
      },
        el("span", { class: "min-nav-short", "aria-hidden": "true" }, shortCatBadge(cat)),
        el("span", { class: "min-nav-label" }, cat.name),
        el("span", { class: "min-nav-count" }, `(${cat.count})`),
      ),
    );
    rec.det = det;
    _catRecords.set(cat.id, rec);
    if (isOpen) {
      populateCategoryList(rec, showRecipeAdd);
    }
    frag.append(det);
  }

  if (!favInserted) frag.append(buildFavoritesDetails());
  nav.replaceChildren(frag);
  _built = true;
}

export function renderSideNav(opts = {}) {
  const nav = document.getElementById("minSidenav");
  if (!nav) return;

  const collapsed = isNavCollapsed();
  applyNavCollapsed(collapsed);

  const curView = appState.route.view;
  const curOpId = appState.route.opId;
  const activeOp = curView === "op" && curOpId ? engine.getOp(curOpId) : null;
  if (activeOp) _openCats.add(activeOp.cat);

  const tree = visibleCatalog();
  const sig = skeletonSignature(tree, collapsed);
  const favIds = validFavoriteIds();
  const favKey = favIds.join(",");
  const showRecipeAdd = hasRecipeQuickAdd();

  if (!_built || !nav.firstChild || sig !== _lastSig || opts.force) {
    buildSkeleton(nav, tree, collapsed, favIds, showRecipeAdd);
    _lastSig = sig;
    _lastFavKey = favKey;
    _lastHasRecipeAdd = showRecipeAdd;
    syncActiveHighlights();
    return;
  }

  // Incremental fast path: keep existing DOM intact and update only changed regions.
  if (activeOp) {
    const rec = _catRecords.get(activeOp.cat);
    if (rec) {
      populateCategoryList(rec, showRecipeAdd);
      if (!rec.det.open) rec.det.open = true;
    }
  }

  if (showRecipeAdd !== _lastHasRecipeAdd) {
    _lastHasRecipeAdd = showRecipeAdd;
    for (const rec of _catRecords.values()) {
      if (rec.populated) {
        if (rec.det.open) {
          populateCategoryList(rec, showRecipeAdd);
        } else {
          rec.populated = false;
        }
      }
    }
    syncFavoritesSection(favIds, showRecipeAdd);
    _lastFavKey = favKey;
  } else if (favKey !== _lastFavKey) {
    _lastFavKey = favKey;
    syncFavoritesSection(favIds, showRecipeAdd);
  }

  syncActiveHighlights();
}

export function initSideNav() {
  initSideNavResizer();
  appState.navRefresh = renderSideNav;
  renderSideNav();
}
