/*
 * src/ui-minimal/shell/sideNav.js — 1:1 mirror of src/ui/sideNav.js.
 *
 * Includes:
 * - Collapse/expand rail toggle (ebctf_nav_collapsed) + draggable resizer (180–480px, dblclick reset)
 * - Exact pinned Top 6 routes (#/home, #/recipe, #/gm, #/inspect, #/codeimg, #/quickconv)
 * - Favorites section right before `base` category (ZERO recentOps history per agent.md §7.1!)
 * - 28 collapsible categories with 87 family groupings (`FamilyName ×N`), stegSolve 1st in stegoFile,
 *   #/audit inside crypto, #/gmeval inside analysis, EXE / Python / Ref badges, plugin section header,
 *   and quick-add `+` button when on #/recipe or #/nodes.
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
} from "../lib/ctx.js";

const _openCats = new Set(["fav"]);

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

export function renderSideNav() {
  const nav = document.getElementById("minSidenav");
  if (!nav) return;

  const collapsed = isNavCollapsed();
  applyNavCollapsed(collapsed);

  const curView = appState.route.view;
  const curOpId = appState.route.opId;
  const activeOp = curView === "op" && curOpId ? engine.getOp(curOpId) : null;
  if (activeOp) _openCats.add(activeOp.cat);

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
          renderSideNav();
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
    const isCur = curView === p.view || (p.view === "recipe" && curView === "nodes");
    pinnedWrap.append(
      el("a", {
        class: "min-nav-link",
        href: p.href,
        title: p.label,
        "aria-current": isCur ? "page" : null,
      },
        el("span", { class: "min-nav-short" }, collapsed ? `[${p.short}]` : ""),
        el("span", { class: "min-nav-label" }, p.label),
      ),
    );
  }
  frag.append(pinnedWrap, el("hr", { class: "min-nav-sep" }));

  // 3. Categories + Favorites right before `base` (exact src/ui/sideNav.js placement)
  const tree = engine.getCatalogTree();
  let pluginHeaderAdded = false;
  let favInserted = false;
  const recipeAdd = typeof appState.recipeQuickAdd === "function" ? appState.recipeQuickAdd : null;

  const buildFavoritesDetails = () => {
    const favIds = getFavorites().filter((id) => engine.getOp(id));
    const det = el("details", {
      id: "minNavFavs",
      open: _openCats.has("fav") && favIds.length > 0,
      ontoggle: (e) => {
        if (e.currentTarget.open) _openCats.add("fav");
        else _openCats.delete("fav");
      },
    });
    det.append(
      el("summary", null,
        el("span", { class: "min-nav-label" }, "★ " + tKey("ui.nav.favorites", "收藏", "Favorites")),
        el("span", { class: "min-nav-count" }, `(${favIds.length})`),
      ),
    );
    const ul = el("ul");
    if (!favIds.length) {
      ul.append(el("li", null, el("small", null, L("暂无收藏", "No favorites yet"))));
    } else {
      for (const id of favIds) {
        const op = engine.getOp(id);
        const li = el("li", null,
          el("a", {
            href: "#/op/" + encodeURIComponent(id),
            "aria-current": curView === "op" && curOpId === id ? "page" : null,
          }, engine.opName(op)),
          el("button", {
            type: "button",
            title: L("取消收藏", "Remove favorite"),
            onclick: () => { toggleFavorite(id); renderSideNav(); },
          }, "×"),
        );
        if (recipeAdd && !op.referenceOnly) {
          li.append(el("button", { type: "button", title: L("加入配方", "Add"), onclick: () => recipeAdd(id) }, "+"));
        }
        ul.append(li);
      }
    }
    det.append(ul);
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

    const det = el("details", {
      "data-cat": cat.id,
      open: _openCats.has(cat.id),
      ontoggle: (e) => {
        if (e.currentTarget.open) _openCats.add(cat.id);
        else _openCats.delete(cat.id);
      },
    });
    det.append(
      el("summary", { title: cat.name },
        el("span", { class: "min-nav-label" }, cat.name),
        el("span", { class: "min-nav-count" }, `(${cat.count})`),
      ),
    );

    const ul = el("ul");

    // Special domain shortcuts mirroring src/ui/sideNav.js
    if (cat.id === "crypto") {
      ul.append(
        el("li", null,
          el("a", {
            href: "#/audit",
            "aria-current": curView === "audit" ? "page" : null,
          }, L("● 智能弱点诊断（RSA / ECC / 分组）", "● Smart Weakness Audit")),
        ),
      );
    }
    if (cat.id === "analysis") {
      ul.append(
        el("li", null,
          el("a", {
            href: "#/gmeval",
            "aria-current": curView === "gmeval" ? "page" : null,
          }, L("● 密评量化评估", "● GM Quantitative Eval")),
        ),
      );
    }

    for (const entry of cat.entries) {
      if (entry.kind === "family") {
        const isFamActive = activeOp && activeOp.family === entry.family;
        const li = el("li", null,
          el("a", {
            href: "#/op/" + encodeURIComponent(entry.defaultOpId),
            "aria-current": isFamActive ? "page" : null,
            title: entry.members.map((m) => m.name).join(" / "),
          }, `${entry.name} ×${entry.count}`),
        );
        if (recipeAdd) {
          li.append(el("button", { type: "button", title: L("加入配方", "Add"), onclick: () => recipeAdd(entry.defaultOpId) }, "+"));
        }
        ul.append(li);
      } else {
        const badge = entry.requiresBridge
          ? " [EXE]"
          : entry.scope === "local-python"
            ? " [Python]"
            : entry.referenceOnly
              ? " [Ref]"
              : "";
        const li = el("li", null,
          el("a", {
            href: "#/op/" + encodeURIComponent(entry.id),
            "aria-current": curView === "op" && curOpId === entry.id ? "page" : null,
          }, entry.name + badge),
        );
        if (recipeAdd && !entry.referenceOnly) {
          li.append(el("button", { type: "button", title: L("加入配方", "Add"), onclick: () => recipeAdd(entry.id) }, "+"));
        }
        ul.append(li);
      }
    }

    det.append(ul);
    frag.append(det);
  }

  if (!favInserted) frag.append(buildFavoritesDetails());
  nav.replaceChildren(frag);
}

export function initSideNav() {
  initSideNavResizer();
  appState.navRefresh = renderSideNav;
  renderSideNav();
}
